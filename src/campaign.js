// The campaign: what a mission is made of, what is remembered, and the pages around it. How to write a mission: the lines below, with
// story/tur.js as a complete example. The script and the direction for all missions are in docs/campaign.md.
// Story runs one mission. A mission is a list of beats, a beat is a generator that says what happens and waits in between:
//   *run(S) { S.say('ll.gotyou'); yield 2; yield () => truck.gone; S.goal('Stop the truck'); ... }
// What people say is in lines.js, and is said by id. What stands on the screen is written here.
// yield number: wait that many seconds. yield () => bool: wait until true. yield [() => bool, 20]: the same, but at most 20 s; the
// value of the yield is true if it happened and false if the time ran out.
import * as T from 'three';
import { clamp } from './util.js';
import { store, YES } from './input.js';
import { headline, setHead } from './brand.js';
import './pickup.js';
import { TONE, Memory } from './story/crew.js';
import { LINES, SPEAKERS, textOf } from './lines.js';
import { deal, Stage } from './story/stage.js';
import { Sky } from './story/sky.js';
import { StorySound } from './story/sound.js';
import { TUR } from './story/tur.js';
import { DAGGRY } from './story/daggry.js';
import { BLOCK9 } from './story/block9.js';
import { CANOPY } from './story/canopy.js';
import { BLIND } from './story/blind.js';
import { WIRE } from './story/wire.js';
import { Failed, tail, chime } from './story/fail.js';
import { play } from './hitsound.js';
import { DEEDS } from './story/deeds.js';
import { Cue } from './story/xray.js';
import { Clip, hunted } from './story/clip.js';
import { BRIDGE } from './story/bridge.js';
import { TRAIN } from './story/train.js';
import { LASTBUS } from './story/lastbus.js';
import { SNOW } from './story/snow.js';
import { TOWER } from './story/tower.js';
import { FRONTLINE } from './story/frontline.js';
import { BLOOD } from './story/blood.js';
import { NIGHTDRIVE } from './story/nightdrive.js';
import { Photo } from './photo.js';
import { SHIP } from './story/ship.js';
const $ = (s, e = document) => e.querySelector(s);

export class Story {
  constructor(G, def) {
    this.G = G;
    this.def = def;
    this.c = G.camp;
    this.mem = this.c.mem;
    this.stage = this.c.stage;
    this.sky = this.c.sky;
    this.snd = this.c.snd;
    this.t = 0;
    this.m = {}; // what this run remembers. Copied at every checkpoint, so it must be plain data
    this.log = []; // [t, beat, what] for the test that measures how long nothing happens
    this.tries = 0;
    this.fails = {}; // how many times it has gone wrong, by reason
    this.failed = null; // the MISSION FAILED sequence, while it runs. See story/fail.js
    this.shut = 9;
    this.cp = null;
    this.over = false;
    this.id = def.id;
    this.zero();
  }
  // everything that belongs to the scene now on
  zero() {
    if (this.film) this.film.end();
    if (this.side) this.side.end();
    this.film = this.side = this.cue = this.due = null; // see story/clip.js
    $('#hud').classList.remove('cut');
    this.G.gaps.clear();
    this.threads = [];
    this.q = [];
    this.now = null;
    this.talk = 0;
    this.chat = 0;
    this.marks = [];
    this.view = null;
    this.next = null;
    this.held = null;
    this.launch = null;
    this.black = 0;
    this.safe = false; // true: this drone carries nothing that can go off
    this.bare = false; // the same for every drone of a part, and they are still counted
    this.onLost = this.onKill = null;
    this.gapMin = 0;
    this.wait = false;
    this.hush = false;
    this.G.obj = [];
    this.tilt = this.def.tilt;
    this.turn = 0;
  }
  note(what) {
    this.log.push([this.t, this.beat ? this.beat.id : '', what]);
  }
  get U() {
    return this.G.units;
  }

  // ---- beats ----
  begin(id, again) {
    const i = Math.max(0, this.def.beats.findIndex((b) => b.id === id)),
      b = (this.beat = this.def.beats[i]);
    this.i = i;
    this.cue = this.later = null;
    // a part without a checkpoint is reached again on every try: its clip is for the first time only
    this.due = !again && (b.cp || !this.tries) && this.def.clips && this.def.clips[b.id] ? b.id : null;
    this.pulse = null;
    this.threads = this.threads.filter((t) => t.keep);
    this.mute = false; // true: nothing at all about the drone, not even on the screen. fail() sets it too
    this.note('beat ' + b.id);
    this.cpT = this.t;
    if (b.cp && !again) {
      // the true state, and never fewer drones than the part can be done with
      const left = Math.max(b.drones || 0, this.G.left || 0);
      this.cp = { id: b.id, m: JSON.parse(JSON.stringify(this.m)), left, sum: sums(this.G) };
      this.tries = 0;
      this.mem.d.at = { id: this.def.id, beat: b.id, m: this.cp.m, left };
      this.mem.save();
      if (i && !b.still) this.c.reached((DEEDS[this.def.id] || {})[this.def.beats[i - 1].id] || b.name); // what was done, not where he is going. still: a quiet moment that no letters should break
    }
    if (b.drones) this.G.left = Math.max(b.drones, this.G.left || 0);
    if (b.run) this.go(b.run(this));
  }
  // Set the scene for a beat from nothing: at the start of a mission and when it is flown again from a checkpoint.
  set(id) {
    const b = (this.beat = this.def.beats.find((b) => b.id === id) || this.def.beats[0]);
    this.zero();
    deal(4711 + b.id.length * 31 + b.id.charCodeAt(0));
    this.stage.strike();
    this.stage.open();
    this.def.build(this, b.id);
    if (b.set) b.set(this);
  }
  // end this beat and go on, to the next one or to the one named
  jump(id) {
    this.next = id || (this.def.beats[this.i + 1] || {}).id || null;
    if (!this.next) this.over = true;
  }
  // A second line of events beside the beat. keep: it goes on when the beat is over.
  go(gen, keep) {
    const t = { g: gen, w: 0, keep, main: this.threads.every((q) => !q.main) && !keep };
    this.threads.push(t);
    return t;
  }
  stop(t) {
    this.threads = this.threads.filter((q) => q !== t);
  }
  pump(dt) {
    const lost = this.failed; // a part that ends with S.fail() does not lead on to the next one
    for (const t of this.threads.slice()) {
      if (!this.threads.includes(t)) continue;
      for (let k = 0; k < 20; k++) {
        let v = true;
        const w = t.w;
        if (typeof w === 'number') {
          if ((t.w -= dt) > 0) break;
        } else if (typeof w === 'function') {
          if (!w()) break;
        } else if (Array.isArray(w)) {
          v = !!w[0]();
          if (!v && (w[1] -= dt) > 0) break;
        }
        const r = t.g.next(v);
        if (r.done) {
          this.stop(t);
          if (t.main && !this.next && !this.failed) this.jump(r.value);
          break;
        }
        t.w = r.value ?? 0;
        if (typeof t.w === 'number') break;
      }
      if (this.next || this.over || this.failed !== lost) break;
    }
  }

  // ---- what people say ----
  // ids: a line in lines.js, or a list of them for one message. Messages wait for each other. o.now: cuts in, and what waited is
  // dropped. o.old: not said if it has waited longer than this.
  say(ids, o = {}) {
    if (o.now) this.q.length = 0;
    const e = { ids: [].concat(ids), t: 0, ...o };
    if (e.ids.every((i) => LINES[i])) this.q.push(e);
    else console.error('no such line: ' + e.ids);
    return e;
  }
  // a key pressed at the other end, and nothing said. who: a key in SPEAKERS
  key(who, sec, gap) {
    this.q.push({ key: who, t: 0, sec, gap });
  }
  // yield S.said: until everybody has finished talking
  get said() {
    return () => !this.q.length && this.talk <= 0;
  }
  // a line that only makes sense now and then: at most once every few seconds, and never on top of others
  aside(ids, gap = 9) {
    if (this.q.length || this.talk > 0 || this.t - (this.lastAside ?? -99) < gap) return false;
    this.lastAside = this.t;
    this.say(ids, { old: 1.5 });
    return true;
  }
  speak(dt) {
    // only the story itself is heard and read
    if ((this.mute || (this.def.one && this.talk > 0)) && this.G.msgs.some((m) => m.rank !== 3)) {
      this.G.msgs.splice(0, 99, ...this.G.msgs.filter((m) => m.rank === 3));
      this.G.showMsgs();
    }
    this.talk -= dt;
    for (const e of this.q) e.t += dt;
    this.q = this.q.filter((e) => !(e.old && e.t > e.old));
    const V = this.G.ops.radio.voice;
    // the observer finishes her sentence first, unless it is urgent
    if (this.talk > 0 || !this.q.length || (V.left > 0 && !this.q[0].now)) return;
    const e = this.q.shift();
    if (e.key) {
      this.talk = e.sec + e.gap;
      return this.G.ops.radio.key(SPEAKERS[e.key].name, e.sec + 1.1);
    }
    const by = LINES[e.ids[0]].by,
      text = textOf(e.ids),
      d = V.length(e.ids) || e.stay || clamp(0.75 + text.length / 16.5, 1.3, 5.4);
    this.talk = d + (e.gap ?? 0.25);
    this.G.ops.radio.say(e.ids, { rank: 3, wait: 0, hold: d, stay: this.def.brisk ? (V.length(e.ids) ? d + 0.3 : clamp(d + 1.1, Math.min(d, 3.4), 3)) : d + (this.def.one ? 0.2 : 1.1), tone: TONE[by] });
    this.note(SPEAKERS[by].name + ': ' + text);
  }
  // The operation layer talks too ("Miss. Three meters left."). Here it waits its turn. Returns whether it may speak.
  cast(rank) {
    if (rank > 2) return true;
    if (this.mute) return false;
    if (this.hush || this.talk > 0.4 || this.q.length || this.t - this.chat < 4.5) return false;
    this.chat = this.t;
    this.note('radio');
    return true;
  }

  // ---- what the pilot is told on the screen ----
  goal(text) {
    this.G.obj = text ? [[text, () => '']] : [];
  }
  // Where to go. A list of {u: unit} or {x, y, z}, with label. Both: a certain place on that unit. The first one is the main one, side: 1 is not.
  // kind: 'place' (the mission colour), 'goal' (an enemy who is the mission, red in a frame of that colour), 'foe' (any other enemy: only the pulse shows
  // him), 'own'. Left out it is worked out, see kindOf() in nav.js: a place without u, own with own, a goal when u is the main
  // one or has a name, otherwise a foe.
  mark(...l) {
    this.marks = l;
  }
  // Does the search drone's pulse go now: 'on', 'weak' (seldom, and only roughly where) or 'off'. A mission says it for each part, pulse:
  // { part: 'on' }, and a part can change it on the way with S.pulse. What is not listed is off.
  get scan() {
    if (this.over || this.failed || this.again || this.view || this.hush) return 'off';
    return this.pulse || (this.def.pulse || {})[this.beat && this.beat.id] || 'off';
  }
  // The pulse has found somebody. The first time in the campaign Odell says what the red marks are.
  found() {
    const F = this.mem.d.facts;
    if (!F.pulse && this.aside('uav.pulse', 0)) F.pulse = 1;
  }
  targets() {
    const o = [];
    for (const m of this.marks) {
      const e = typeof m === 'function' ? m() : m;
      if (!e) continue;
      if (e.u) {
        if (!e.u.alive || e.u.gone) continue;
        o.push({ x: e.x ?? e.u.x, y: e.y ?? e.u.y + (e.up ?? 2.4), z: e.z ?? e.u.z, pt: e.x !== undefined, label: e.label || '', main: !o.length && !e.side, own: e.own, u: e.u, kind: e.kind, mute: e.mute, edge: e.edge });
      } else o.push({ main: !o.length && !e.side, label: '', ...e });
    }
    return o;
  }
  // one short line about the controls, only for somebody who hesitates
  hint(text, sec = 6) {
    this.c.hint(text, sec);
  }
  place(a, b) {
    this.c.place(a, b);
  }
  // openings he has to go through, see gaps.js. Gone when the scene is set up again
  // An opening is only the way in. The air is heard along the frame, the same for the last as for the first, and there are no tones and no words: nothing may sound or look as if
  // something is done before the deed is. test/deeds.mjs
  gaps(list, o = {}) {
    return this.G.gaps.add(list, { pass: () => play(this.G.snd, 'slip'), ...o });
  }

  // ---- the drones ----
  // where the next one comes from: {x, z, yaw, v, h} with h over the ground, or a function that gives it
  from() {
    const l = typeof this.launch === 'function' ? this.launch() : this.launch;
    if (!l) return null;
    if (l.exact) return { ...l }; // from inside a house: the mission knows that the way is open
    const W = this.G.world,
      f = { v: 16, h: 6, ...l },
      to = (a) => {
        const x = f.x + a * Math.cos(f.yaw),
          z = f.z - a * Math.sin(f.yaw);
        return [x, z, this.G.ops.launch.lane(x, z, f.yaw, f.v, f.h)];
      };
    // a few metres to the side if something is in the way
    let b = null;
    for (const a of [0, 4, -4, 8, -8, 13, -13, 20, -20]) {
      const [x, z, q] = to(a);
      if (q && (!b || q.cost + Math.abs(a) < b.c)) b = { x, z, y: q.y, c: q.cost + Math.abs(a) };
      if (b && b.c < 2) break;
    }
    return { x: b ? b.x : f.x, z: b ? b.z : f.z, y: b ? b.y : W.height(f.x, f.z) + f.h + 6, yaw: f.yaw, v: f.v };
  }
  // seconds from a loss to the next drone, at least. The picture takes its own time, see strike.js
  gap(L) {
    if (this.wait || this.over || this.failed) return 1e9;
    if (this.G.left <= 0) return 1e9;
    return Math.max(this.gapMin, 0.3);
  }
  // It is lost. id: a reason in def.fails: {text, hint, say}. o: what the picture shows, see story/fail.js: {at, cam: {on, offset, look}}.
  // Everything the mission was doing stops here. Called more than once, only the first one counts. Returns whether it did.
  fail(id, o = {}) {
    if (this.failed || this.again || this.over) return false;
    const G = this.G,
      F = (this.def.fails || {})[id] || {},
      n = (this.fails[id] = (this.fails[id] || 0) + 1),
      p = G.q.p.slice();
    this.note('fail ' + id);
    if (this.film) this.film.end();
    this.mute = true; // nobody talks about the drone while the picture dies
    this.threads = this.threads.filter((t) => t.keep);
    this.next = null;
    this.q.length = 0;
    this.talk = 0;
    this.goal('');
    this.marks = [];
    this.hint('');
    this.place('');
    this.view = null;
    $('#hud').classList.remove('cut');
    this.snd.music('hush');
    G.ops.radio.clear();
    G.ops.cut.stop();
    G.msgs.length = 0;
    G.showMsgs();
    // his drone is out of it, and none comes after it
    G.q.dead = true;
    G.q.armed = false;
    this.held = G.lost = { why: 'fail', t: 0, p, dir: [0, 0, 0], boom: false };
    this.failed = new Failed(this, { at: p, ...o, text: o.text || F.text || (LINES[id] ? textOf([id]) : 'The mission failed.'), id, hint: n > 1 || o.always ? o.hint || F.hint : '', say: o.say || F.say });
    return true;
  }
  // how fast the world moves: slower only while a failure is shown
  get rate() {
    return this.failed ? this.failed.rate : 1;
  }
  // Back to the checkpoint. Quick: the picture is gone for a moment, a voice says why, and you are flying.
  retry(line) {
    if (this.again || this.over) return;
    if (this.film) this.film.end(); // nothing else moves while it lasts, and it is not shown again
    this.due = null;
    this.again = { t: 0, line };
    this.note('retry');
  }
  rewind() {
    const G = this.G,
      c = this.cp || { id: this.def.beats[0].id, m: {} },
      a = this.again;
    this.again = null;
    if (this.failed) this.failed.end();
    this.failed = null;
    this.shut = 9;
    this.tries++;
    back(G, c.sum);
    G.ops.radio.clear();
    G.ops.cut.stop();
    G.ops.support.reset();
    G.ops.log.length = 0;
    G.msgs.length = 0;
    G.showMsgs();
    G.units.clear();
    G.uav.wipe();
    G.units.range = this.def.range || 120;
    G.fx.clear();
    G.scenery();
    this.m = JSON.parse(JSON.stringify(c.m));
    this.set(c.id);
    G.threats.start();
    G.left = c.left || 0;
    this.begin(c.id, true);
    this.pump(0);
    G.lost = null;
    G.obsOn = false;
    G.spawn();
    G.warm(); // what the part has built anew
    G.ops.tv.tune();
    if (a && a.line) this.q.unshift({ ids: [a.line], t: 0 });
  }

  // ---- where to go, see story/clip.js and story/xray.js ----
  // A clip from the observer drone. o: an entry. Full screen it stands still, in the corner it goes on.
  show(o) {
    if (o.corner && (hunted(this.G) || this.G.ops.cut.on || this.G.ops.launch.hold)) return void (this.later = { o, t: this.later && this.later.o === o ? this.later.t : this.t }); // when nothing is after him
    this.later = null;
    const f = o.film ? o.film(this) : new Clip(this, o);
    if (o.say) this.say(o.say, { old: 6 });
    if (o.corner) {
      if (this.side) this.side.end();
      this.side = f;
      return this.G.ops.cut.play(f);
    }
    this.film = this.view = f;
    $('#hud').classList.add('cut');
  }
  // the one that belongs to this part, as soon as there is a drone to fly afterwards
  offer() {
    const G = this.G;
    if (!this.due || this.film || this.failed || this.again || this.over || (this.view && !this.view.eyes) || G.lost || G.q.dead || G.ops.tv.busy) return; // eyes: the start of Last Light, which the opening goes before
    const c = this.def.clips[this.due],
      o = typeof c === 'function' ? c(this) : c;
    if (o === false) return; // not yet
    this.due = null;
    if (o) this.show(o);
  }
  // one step of it, instead of a step of the game
  play(dt) {
    const G = this.G;
    this.film.update(dt);
    const F = this.film; // it may be over now
    this.speak(dt);
    G.ops.radio.update(dt);
    G.ops.tv.update(dt);
    this.sky.update(dt);
    this.snd.update(dt, (F && F.engines) || []);
    this.sky.glow.end();
    G.camera(dt);
    if (F && F.motors) return G.snd.drone(F.motors, F.hiss, true); // the opening, see story/intro.js
    G.snd.drone(G.q, G.link, !G.obsOn && !G.q.dead); // his own again in the last moment before he flies
  }
  // the opening to use, lit up for a moment. h: the frame it is given in. Shown again when the part is, and when the way is another one
  lead(h, f) {
    this.cue = f ? new Cue(this, h, f) : null;
  }
  draw() {
    if (this.film) return this.film.draw();
    if (this.cue && !this.failed) this.cue.draw();
    if (this.side) this.side.draw();
  }

  // ---- pictures from the observer drone ----
  // Only when there is no drone to fly. from, to: [x, y, z] or functions of the time. Any movement on the sticks ends it.
  shot(o) {
    this.view = { t: 0, len: 4, fov: 0.44, ...o };
    $('#hud').classList.add('cut'); // nothing but what is said
    this.sticks = null;
    return () => !this.view;
  }
  shoot(c, dt) {
    if (this.failed) return this.failed.shoot(c), true;
    if (this.film) return this.film.shoot(c);
    const v = this.view;
    if (!v || this.G.ops.tv.busy) return false; // first what the strike did
    v.t += dt;
    if (v.shoot) return v.shoot(c, dt); // somebody's own eyes, see story/bed.js
    const p = (a) => (typeof a === 'function' ? a(v.t) : a);
    c.position.set(...p(v.from));
    const y = this.G.world.height(c.position.x, c.position.z) + 1.2;
    if (c.position.y < y) c.position.y = y;
    const s = Math.max(0, (v.shake || 0) * Math.exp(-v.t * 0.7)),
      a = p(v.to);
    c.lookAt(a[0] + Math.sin(v.t * 41) * s, a[1] + Math.cos(v.t * 53) * s, a[2]);
    // a new push on the sticks, or a key, moves on
    const I = this.G.input,
      r = this.G.rc || {},
      n = [this.G.stick || 0, r.p || 0, r.y || 0];
    this.sticks = this.sticks || n;
    const key = ['Space', 'Enter'].some((k) => I.hitKey(k)) || n.some((q, i) => Math.abs(q - this.sticks[i]) > 0.55);
    if (v.t > v.len || (v.t > (v.min ?? 1) && key)) {
      this.skipped = v.t <= v.len;
      this.view = null;
      $('#hud').classList.remove('cut');
    }
    return true;
  }
  get diag() {
    return this.view ? this.view.fov : 0.44;
  }

  // ---- one step ----
  update(dt) {
    const G = this.G,
      hold = !this.failed && !!G.ops.launch.hold;
    this.shut += dt;
    if (this.failed) {
      const F = this.failed;
      F.update(dt / F.rate);
      if (F.home) return this.c.leave();
      if (F.go) {
        this.again = { t: 0, line: F.o.say };
        this.rewind();
        this.shut = 0;
        return;
      }
      this.stage.held = false;
      if (!F.full) this.pump(dt);
      this.sky.update(dt);
      this.stage.update(dt);
      if (this.def.tick) this.def.tick(this, dt);
      if (!F.full) this.snd.update(dt, G.units.vehicles);
      this.sky.glow.end();
      return;
    }
    this.stage.held = hold;
    if (!hold && !this.over) {
      this.t += dt;
      if (this.again) {
        this.again.t += dt;
        if (this.again.t > 0.75) return this.rewind();
      } else {
        // what happened in this step, once each
        if (G.lost !== this.held) {
          this.held = G.lost;
          if (G.lost) {
            this.note('lost ' + G.lost.why + ' ' + G.lost.p.map(Math.round));
            this.onLost && this.onLost(G.lost);
          }
        }
        if (G.left <= 0 && G.lost && G.lost.t > 1.6 && !this.wait && !this.next) this.fail('empty', this.def.noDrones ? this.def.noDrones(this) : {});
        this.pump(dt);
        if (this.next && !this.over) {
          const n = this.next;
          this.next = null;
          this.begin(n);
        }
      }
      this.speak(dt);
      if (this.cue) this.cue.update(dt);
      if (this.side) this.side.update(dt), this.side && hunted(G) && this.side.end();
      if (this.later && !G.lost && !G.q.dead) this.t - this.later.t > 8 ? (this.later = null) : this.show(this.later.o);
    }
    this.lens = this.tilt === undefined ? undefined : (this.lens ?? this.tilt) + clamp(this.tilt - (this.lens ?? this.tilt), -(this.turn || 7) * dt, (this.turn || 7) * dt); // turn: degrees in a second
    this.sky.update(dt);
    this.stage.update(dt);
    if (this.def.tick && !hold && !this.over) this.def.tick(this, dt);
    this.snd.update(dt, G.units.vehicles);
    this.sky.glow.end();
    this.offer();
  }
}

// ---- making a mission that main.js can run ----
export const story = (def) => ({
  name: def.name,
  sub: def.line,
  frame: 'strike',
  drones: 9,
  ops: true,
  story: true,
  first: def.beats[0].drones,
  own: true,
  range: def.range || 120,
  hit: def.hit,
  up: def.up, // the camera is tilted at least this much, see tilt() in main.js
  plan: def.plan, // who waits with a missile, see PLAN in threats.js
  away: def.away, // it lies on its own land or at sea, so the minimap shows nothing of the common map
  glide: 3,
  live: def.live, // metres from where the drone starts until the load is live, when it is not the usual
  grain: def.grain,
  glare: def.glare, // how much of the sun lies on the glass, 0 to 1
  trees: def.trees, // factors on where trees change model, see borders() in veg.js
  get tilt() {
    const s = window.G.story;
    return s ? s.lens : def.tilt;
  },
  brief: def.brief,
  info: def.info || ' ',
  base: def.base,
  calm: { x: def.base.x, z: def.base.z, r: 9000 }, // the war in the background is directed too
  uav: {},
  sortie: def.sortie, // the mission may choose the drone
  fleet: def.fleet, // and says which there are
  bigbox: def.bigbox, // 1: its vehicles are struck as one big box each, as before hitshape.js, and none has a frame (units.js)
  stake: (G) => (G.story && def.stake ? def.stake(G.story) : null),
  setup(G) {
    const S = (G.story = new Story(G, def)),
      f = G.camp.take(def.id);
    // a save from an older version may lack something the mission has begun to remember since
    S.m = { ...(def.start ? def.start(S) : {}), ...(f ? JSON.parse(JSON.stringify(f.m || {})) : {}) };
    const m0 = JSON.parse(JSON.stringify(S.m)),
      id = f ? f.beat : def.beats[0].id;
    G.left = (f && f.left) || 0;
    S.set(id);
    S.begin(id);
    if (f) S.due = null; // he has seen it
    S.pump(0); // so that the beat has said where the first drone comes from
    if (f) S.cp = { id, m: JSON.parse(JSON.stringify(m0)), left: f.left || 0 };
    if (S.cp) S.cp.sum = null; // nothing is counted yet
  },
  tick(G, dt) {
    G.uav.model.visible = false; // it is high up, and is not seen in the stories
    G.story.update(dt);
  },
  from: (G) => G.story.from(),
  cast: (rank) => (window.G.story ? window.G.story.cast(rank) : true),
  targets: (G) => G.story.targets(),
  // what is at stake, for those missions that say it. See src/stake.js
  check: (G) => (G.story.over ? 'win' : null),
  close(G) {
    if (!G.story) return;
    if (G.story.failed) G.story.failed.end();
    if (def.close) def.close(G.story);
    if (G.story.film) G.story.film.end();
    if (G.story.side) G.story.side.end();
    G.story.stage.strike();
    G.story.sky.stop();
    G.story.snd.music('off');
    G.story.snd.hush();
    G.camp.clear();
    G.story = null;
  },
});
// What the report and the career count. A new attempt starts from the numbers at the checkpoint, or the same men could be hit for ever.
const copy = (o) => JSON.parse(JSON.stringify(o)),
  sums = (G) => ({ score: G.score || 0, men: G.men || 0, hits: G.hits || 0, own: G.ownLost || 0, st: copy(G.ops.st), tally: copy(G.tally || {}) }),
  back = (G, s) => {
    if (!s) return G.ops.reset(), Object.assign(G, { score: 0, men: 0, hits: 0, ownLost: 0 }), void (G.tally && Object.assign(G.tally, { hit: 0, row: 0, best: 0, seen: 0, lit: false }));
    Object.assign(G, { score: s.score, men: s.men, hits: s.hits, ownLost: s.own });
    G.ops.st = copy(s.st);
    if (G.tally) Object.assign(G.tally, copy(s.tally));
  };
export { tail };
export const STORIES = { tur: story(TUR), daggry: story(DAGGRY), kroner: story(CANOPY), blokk: story(BLOCK9), tower: story(TOWER), blind: story(BLIND), wire: story(WIRE), bro: story(BRIDGE), ship: story(SHIP), train: story(TRAIN), lastbus: story(LASTBUS), blood: story(BLOOD), nightdrive: story(NIGHTDRIVE), front: story(FRONTLINE), snow: story(SNOW) };

// all of them, in order. id: the mission. soon: not made yet. added: came into the row after people had saves, see open()
export const LIST = [
  { id: 'tur', name: 'Last Light', line: 'A pickup coming home over the fields, and somebody behind it.', sky: 'Low sun', cap: 'Day 11, evening', intro: 'Evening, day eleven. The mechanic is on his way home across the fields with the last drones in the back, and he is not alone.' },
  { id: 'daggry', name: 'Daybreak', line: 'They hear them before they see them.', sky: 'Fog', cap: 'Day 12, before sunrise', intro: 'Day twelve, half an hour before sunrise. Fog lies thick over the line, and the listening post has stopped answering.' },
  { id: 'kroner', name: 'Under the Canopy', line: 'Three motorcycles in the woods, and something hunting you.', sky: 'High sun', cap: 'Day 12, midday', intro: 'Midday, day twelve. Three motorcycles have been behind us since before the fog. They have drawn everything they saw, and they are on their way home through the woods.' },
  { id: 'blokk', name: 'Block 9', line: 'The squad is stuck on the fourth floor.', sky: 'Low sun', cap: 'Day 13, morning', intro: 'Morning, day thirteen. The squad slept in Block 9, and Block 9 was the one with the ring around it. The warning came too late to get out. At half past five the others came in through every door at once. Now they have the building, and Tully has one room on the fourth floor.' },
  { id: 'tower', name: 'High Rise', line: 'Twenty-four floors up, and they are shooting the legs off the house.', sky: 'High sun', cap: 'Day 13, late morning', intro: 'Late morning, day thirteen. The relief cannot hear them, so Tully has carried the radio up the tallest house in Tarn. It works from there. Now the others are in the house below, and on the floors around.' },
  { id: 'blind', name: 'Blind Them', line: 'They see everything we do. Take their eyes.', sky: 'High sun', cap: 'Day 13, early afternoon', intro: 'Early afternoon, day thirteen. Since this morning their guns have hit everything on the road with the first shell. Something up there is telling them where, and it is looking for the farm.' },
  { id: 'wire', name: 'The Long Wire', line: 'Every drone fell out of the sky. This one is on a wire.', sky: 'High sun', cap: 'Day 13, two o\'clock', intro: 'Day thirteen, two o\'clock. We took their eyes. An hour later every drone we have fell out of the sky at once, and the radio went with them. Bram has carried a wooden crate to the edge of the wood, and he will not say what is in it.' },
  { id: 'bro', name: 'The Bridge', line: 'Stop the first one and the last one.', sky: 'Storm', cap: 'Day 14, afternoon', intro: 'Day fourteen. The storm is in, and everything they have left is on its way across the old viaduct in one go. Odell can see the bridge from where she sits, and she knows it better than she says.' },
  { id: 'ship', name: 'Dead Water', line: 'A freighter in a storm. The openings move when she rolls.', sky: 'Storm', cap: 'Day 14, dusk', added: 1, intro: 'Dusk, day fourteen, and the storm is not done. They have no bridge now, so what they lost comes by sea. One freighter, two kilometres from the harbor, and everything loose on board moves when she rolls.' },
  { id: 'train', name: 'The Train', line: 'Ammunition for the attack, and it does not stop.', sky: 'Dusk', cap: 'Day 15, dusk', intro: 'Dusk, day fifteen. The river stopped their vehicles, so the shells for the attack come by rail. The train has left, and nothing else we have can keep up with it.' },
  { id: 'lastbus', name: 'The Last Bus', line: 'It drives by itself. You clear the road.', sky: 'Low sun', cap: 'Day 16, evening', intro: 'Day sixteen, evening. Ostrey falls tonight. One bus is still in there, with eleven wounded and Sabine. It drives by itself. You take out what is in its way.' },
  { id: 'blood', name: 'Blood Run', line: 'Four degrees when it leaves. At ten it is no use to anybody.', sky: 'Low sun', cap: 'Day 17, evening', added: 1, intro: 'Evening, day seventeen. The hospital in Tarn is surrounded, and Sabine is in the cellar with the ones who cannot be moved. Nobody gets in to her. A drone does.' },
  { id: 'nightdrive', name: 'The Night Drive', line: 'No lights, and somebody follows the sound.', sky: 'Night', cap: 'The night to day 18', added: 1, intro: 'The night to day eighteen. Bram drives the last batteries to the trench on a road that is not on the map, without lights, and you sit in the back.' },
  { id: 'front', name: 'The Front Line', line: 'The last night, and nine people in a trench dug for thirty.', sky: 'Night, then dawn', cap: 'The night to day 18', intro: 'The night to day eighteen. The relief is a few hours away, and the others know it. Everything they have left is coming tonight.' },
  { id: 'snow', name: 'Whiteout', line: 'You see nothing. Neither do they.', sky: 'Snow storm', cap: 'Three months later, winter', intro: 'Three months later. Winter. The drones that came at night were built in one place, and the squad has found it. A storm lies over the base today, and nobody flies in this.' },
];
const clock = (t) => ((t / 60) | 0) + ':' + String((t | 0) % 60).padStart(2, '0');

export class Campaign {
  constructor(G) {
    this.G = G;
    G.camp = this;
    this.mem = new Memory();
    this.stage = new Stage(G);
    this.sky = new Sky(G);
    this.snd = new StorySound(G);
    this.photo = new Photo(this); // the nine
    const q = G.snd.quiet.bind(G.snd);
    G.snd.quiet = () => {
      q();
      this.snd.hush();
    };
    $('#hud').insertAdjacentHTML('beforeend', '<div id="h-cp" role="status"></div><div id="h-place"></div><div id="h-hint" hidden></div>');
    const R = $('#p-restart');
    R.insertAdjacentHTML('beforebegin', '<button id="p-cp" hidden>Back to the last checkpoint</button><button id="p-skip" hidden>Skip this part</button>');
    $('#p-cp').onclick = () => {
      G.resume();
      G.story ? G.story.rewind() : G.m.resume(G);
    };
    $('#p-skip').onclick = () => {
      G.resume();
      this.skip();
    };
    $('#d-again').insertAdjacentHTML('beforebegin', '<button class="go big" id="c-next" hidden></button>');
    $('#c-next').onclick = () => (this.back ? this.play(this.after, true) : this.photo.show(() => this.play(this.after), 'Next: ' + this.nameOf(this.after)));
    $('#b-start').insertAdjacentHTML('beforebegin', '<button id="b-cp" hidden></button>');
    $('#b-cp').onclick = () => {
      this.play(this.at.id, true);
    };
    $('#b-start').insertAdjacentHTML('afterend', '<button id="b-film" hidden>Watch the opening</button>');
    $('#b-film').onclick = () => {
      this.watch = true; // see EVENING in story/clipplan.js
      this.play('tur');
    };
    const st = $('[data-set=vol]').closest('label');
    st.insertAdjacentHTML('afterend', '<label class="f">Music<input type="range" min="0" max="100" data-set="music" data-unit="%"><output></output></label><label class="f">Effects volume<input type="range" min="0" max="100" data-set="fx" data-unit="%"><output></output></label>');
    G.bus.on('end', (e) => this.end(e.win));
    // for the test: things that count as something happening
    for (const k of ['nearmiss', 'kill', 'spawn', 'hurt', 'dodged']) G.bus.on(k, () => G.story && G.story.note(k));
    G.fx.listeners.push((x, y, z) => {
      const c = G.cam.position;
      if (G.story && Math.hypot(x - c.x, z - c.z) < 260) G.story.note('blast');
    });
  }
  // a mission is about to start: from the checkpoint, if that was asked for
  take(id) {
    const f = this.from;
    this.from = null;
    document.querySelector('#hud').classList.add('story');
    return f && f.id === id ? f : null;
  }
  // from the failure page to the menu
  leave() {
    setTimeout(() => this.G.story && this.G.toMenu(), 0);
  }
  // CHECKPOINT, in the camera's own letters
  reached(name) {
    const e = $('#h-cp');
    e.classList.remove('dim');
    this.G.nav && (this.G.nav.dim = false);
    e.innerHTML = 'CHECKPOINT' + (name ? `<i>${name.toUpperCase()}</i>` : '');
    e.classList.add('on');
    clearTimeout(this.ct);
    this.ct = setTimeout(() => e.classList.remove('on'), 3200);
    chime(this.G.snd);
  }
  clear() {
    $('#h-cp').classList.remove('on');
    document.querySelector('#hud').classList.remove('story', 'cut');
    this.hint('');
    this.place('');
  }
  hint(text, sec = 6) {
    const e = $('#h-hint');
    clearTimeout(this.ht);
    // with a radio in the hands the answer is given with the sticks, and no key is needed to go back
    if (text && this.G.input.hasRadio) text = text.replace(/<b>Enter<\/b>/, `<b>${YES}</b>:`).replace(/[,.] M switches back/, '');
    e.hidden = !text;
    e.innerHTML = text || '';
    if (text) this.ht = setTimeout(() => (e.hidden = true), sec * 1000);
  }
  place(a, b = '') {
    const e = $('#h-place');
    clearTimeout(this.pt);
    if (!a) return e.classList.remove('on');
    e.innerHTML = `<b>${headline(a)}</b>${b}`;
    e.classList.add('on');
    this.pt = setTimeout(() => e.classList.remove('on'), 4600);
  }
  skip() {
    const S = this.G.story;
    if (!S) return;
    // on to the next beat with a checkpoint, set up from nothing, with what a decent run would have given
    this.G.medals.skipped();
    const n = S.def.beats.slice(S.i + 1).find((b) => b.cp);
    if (!n) return S.jump();
    if (S.def.skip) S.def.skip(S, n.id);
    S.cp = { id: n.id, m: JSON.parse(JSON.stringify(S.m)), sum: sums(this.G) };
    S.mem.d.at = { id: S.id, beat: n.id, m: S.cp.m };
    S.mem.save();
    S.rewind();
    if (S.def.clips && S.def.clips[n.id]) S.due = n.id; // new to him, though he skipped the part before
    S.tries = 0;
  }

  // ---- progress ----
  get at() {
    const a = this.mem.d.at;
    if (!a || !STORIES[a.id]) return null;
    // a part that is no checkpoint any more: the one it became a part of
    const beat = (PARTS[a.id].was || {})[a.beat] || a.beat;
    return STORIES_BEATS[a.id].includes(beat) ? { ...a, beat } : null;
  }
  open(i) {
    const m = LIST[i];
    if (this.mem.d.open || !i || this.mem.d.done[m.id] || this.mem.d.kept[m.id]) return true;
    const done = (l) => this.did(l.id),
      made = LIST.slice(0, i).filter((l) => !l.soon),
      p = made.pop(); // the one before that is made
    if (!p || done(p)) return true;
    // one that was added later is open for whoever has been past its place, and never shuts what the one before it had opened
    if (m.added && LIST.slice(i + 1).some((l) => l.id !== 'front' && done(l))) return true;
    return !!p.added && made.length > 0 && done(made[made.length - 1]);
  }
  // the old battle of The Front Line kept its own record: whoever has won that one, in an old save, has Whiteout open too
  did(id) {
    const f = this.G.career && this.G.career.r.per.front;
    return !!this.mem.d.done[id] || (id === 'front' && !!f && f.w > 0);
  }
  // In the menu: makes ready what the mission he is about to start needs more than the others, a step for each picture.
  // True as long as there was something to do, and then quiet.js waits
  prep(ui) {
    const id = ui.cur === 'brief' ? ui.mid : ui.cur === 'menu' && this.next?.id;
    if (id === 'tur') {
      const v = this.G.world.veg;
      if (v.bared || !v.farMesh) return false;
      v.prep(this.G.r);
      return true;
    }
    return !!PARTS[id]?.ready && !PARTS[id].ready(this.G);
  }
  // the first one that is made, open and not finished. When all that exist are done: the last.
  get next() {
    const a = this.at;
    if (a) return LIST.find((m) => m.id === a.id);
    return LIST.find((m, i) => !m.soon && !this.mem.d.done[m.id] && this.open(i)) || LIST.filter((m) => !m.soon).pop();
  }
  play(id, from) {
    window.ui.ready(id, () => {
      this.from = from ? this.at : null;
      this.G.start(id);
    });
  }
  end(win) {
    const S = this.G.story,
      D = this.mem.d;
    if (!S || !win) return;
    const o = D.done[S.id] || { n: 0 };
    D.done[S.id] = { n: o.n + 1, t: o.t ? Math.min(o.t, this.G.t) : this.G.t };
    D.at = null;
    S.def.finish && S.def.finish(S, D);
    this.mem.save();
  }

  get order() {
    return LIST.map((m) => m.id);
  }
  nameOf(id) {
    return (LIST.find((m) => m.id === id) || {}).name || '';
  }

  // ---- pages ----
  menu(box, card) {
    const D = this.mem.d,
      n = this.next,
      at = this.at,
      begun = Object.keys(D.done).length || at;
    const state = (m, i) => (m.soon ? 'Coming' : D.done[m.id] ? this.G.medals.short(m.id, 1) : m === n ? (at ? 'In progress' : 'Next') : this.open(i) ? 'Open' : 'Locked');
    const old = LIST.some((m, i) => !m.soon && !this.open(i));
    box.innerHTML = `<div id="camp"><div class="now"><b>${headline(n.name)}</b><span>${at && n.id === at.id ? 'From ' + STORIES_NAMES[at.id][at.beat] + '.' : STORIES[n.id].brief}</span><button class="go" id="c-now">${begun ? 'Continue' : 'Start'}</button></div>
<p class="more up" aria-hidden="true"></p><ol>${LIST.map((m, i) => `<li class="${m === n ? 'next' : m.soon ? 'soon' : this.open(i) ? '' : 'lock'}"><button data-id="${m.id}" ${m.soon || !this.open(i) ? 'disabled' : ''}><i>${i + 1}</i><b>${m.name}</b><span>${m.line}</span><em>${state(m, i)}</em></button></li>`).join('')}</ol><p class="more down" aria-hidden="true"></p>
<div class="foot"><h3>Practice</h3><span><button id="c-nine">The nine</button>${old ? '<button id="c-open">Unlock all</button>' : ''}</span></div><div class="cols" id="c-free"></div></div>`;
    $('#c-now').onclick = () => this.play(n.id, !!at);
    this.title(n, at, begun);
    for (const b of box.querySelectorAll('li button')) b.onclick = () => window.ui.brief(b.dataset.id);
    // the fiber test is a tool, only for developer mode
    for (const id of ['free', 'course', ...(this.G.set.dev ? ['wiretest'] : [])]) $('#c-free').append(card(id));
    const l = $('#camp ol');
    l.onscroll = () => (this.more(), this.keep());
    // Tab, and whoever else chooses a row. Not the mouse, neither a press nor a move: the row must stay under the pointer
    l.addEventListener('focusin', (e) => this.pointing || l.matches(':active') || this.see(e.target.closest('li')));
    if (window.ResizeObserver && !this.size) (this.size = new ResizeObserver(() => this.look())).observe($('#menu'));
    $('#c-nine').onclick = () => this.photo.show();
    if (old)
      $('#c-open').onclick = () => {
        D.open = true;
        this.mem.save();
        this.menu(box, card);
        this.look();
      };
  }
  // The page with the missions is on the screen, or has got another size. When the list is longer than its place it is made a whole number of
  // rows high, with a line above and below for how many are hidden there, and the chosen one, or else the next, is put in the middle
  look() {
    const l = $('#camp ol');
    if (!l || !l.offsetParent) return;
    const c = $('#camp'),
      e = l.contains(document.activeElement) ? document.activeElement.parentElement : l.querySelector('.next');
    c.classList.remove('long');
    l.style.minHeight = l.style.maxHeight = '';
    if (l.scrollHeight > l.clientHeight + 1) {
      c.classList.add('long');
      const h = this.row(l);
      l.style.minHeight = l.style.maxHeight = Math.max(1, Math.floor((l.clientHeight + 0.5) / h)) * h + 'px';
      l.scrollTop = Math.round([...l.children].indexOf(e) - (l.clientHeight / h - 1) / 2) * h;
    }
    this.more();
  }
  // the pointer has moved onto b, and b is the chosen one now. The list stays where it is
  point(b) {
    this.pointing = true;
    b.focus({ preventScroll: true });
    this.pointing = false;
  }
  // the wheel has taken the chosen row out of the list: the nearest one that is seen is chosen instead, or none would be lit
  keep() {
    const l = $('#camp ol'),
      a = document.activeElement,
      b = l.getBoundingClientRect(),
      y = (q) => q.getBoundingClientRect(),
      seen = (q) => y(q).top > b.top - 2 && y(q).bottom < b.bottom + 2;
    if (!l.contains(a) || seen(a)) return;
    const q = [...l.querySelectorAll('button:not(:disabled)')].filter(seen).sort((c, d) => Math.abs(y(c).top - y(a).top) - Math.abs(y(d).top - y(a).top))[0];
    if (q) this.point(q);
  }
  row(l) {
    return l.firstElementChild.getBoundingClientRect().height;
  }
  // the row that is chosen is always whole, with one more on each side of it when there is room
  see(li) {
    const l = li.parentElement,
      h = this.row(l),
      i = [...l.children].indexOf(li),
      n = Math.round(l.clientHeight / h),
      side = n > 2 ? 1 : 0,
      at = Math.round(l.scrollTop / h);
    l.scrollTop = Math.min(Math.max(at, i + side + 1 - n), i - side) * h;
    this.more();
  }
  more() {
    const l = $('#camp ol'),
      h = this.row(l),
      up = Math.ceil(l.scrollTop / h - 0.1),
      down = Math.ceil((l.scrollHeight - l.clientHeight - l.scrollTop) / h - 0.1);
    for (const [q, n] of [['.up', up], ['.down', down]]) $('#camp .more' + q).textContent = n > 0 ? n + ' more' : '';
  }
  // Which of all there is to press on the page (all) an arrow may go to from a, d is -1 up, 1 down, 0 to a side. Up and down in the list: every
  // row before anything outside it. Else only a row that is seen, or from below the last one, for the end of the list can be all locked
  near(all, a, d) {
    const l = $('#camp ol');
    if (!l || !l.offsetParent) return all;
    const rows = all.filter((q) => l.contains(q)),
      i = rows.indexOf(a);
    if (i >= 0 && d) return rows[i + d] ? [rows[i + d]] : all.filter((q) => !l.contains(q));
    const b = l.getBoundingClientRect(),
      seen = rows.filter((q) => {
        const r = q.getBoundingClientRect();
        return r.top > b.top - 2 && r.bottom < b.bottom + 2;
      });
    if (d < 0 && !seen.length && a.closest('#camp .foot')) return rows.slice(-1);
    return all.filter((q) => !l.contains(q) || seen.includes(q));
  }
  // the arrow has gone from a to q. Out of the list at an end: the list goes to that end, so that locked ones are seen too
  went(a, q, d) {
    const l = $('#camp ol');
    if (!l || !l.offsetParent) return;
    if (l.contains(q)) this.see(q.parentElement);
    else if (d && l.contains(a)) {
      l.scrollTop = d > 0 ? l.scrollHeight : 0;
      this.more();
    }
  }
  // missions of the story that are done, the same in the menu and in the service record
  tallied() {
    return `${LIST.filter((m) => this.mem.d.done[m.id]).length} of ${LIST.length}`;
  }
  // The first page: one line about where the story is, and the way on. A mission that is not begun starts from its card.
  title(n, at, begun) {
    const G = this.G,
      up = (s) => s[0].toUpperCase() + s.slice(1),
      fresh = G.career.all().some((k) => G.career.unseen(k));
    $('#m-title').innerHTML = `<p>${n.intro}</p><ul class="mn">${[
      `<button class="on" id="c-go">${begun ? 'Continue' : 'Start'}: ${n.name}${at ? `<i>${up(STORIES_NAMES[at.id][at.beat])}</i>` : ''}</button>`,
      `<button id="m-ms">Missions<i>${this.tallied()}</i></button>`,
      '<button data-id="free">Free flight</button>',
      `<button id="m-sh"${fresh ? ' class="dot" title="New parts"' : ''}>Workshop</button>`,
      `<button id="m-sv">Service record<i>Level ${G.career.level}</i></button>`,
      '<button id="m-set">Settings</button>',
    ]
      .map((b) => `<li>${b}</li>`)
      .join('')}</ul>`;
    const on = (s, f) => ($('#m-title ' + s).onclick = f),
      ui = window.ui;
    on('#c-go', () => (at ? this.play(at.id, true) : ui.brief(n.id)));
    on('#m-ms', () => ui.turn('missions'));
    on('[data-id]', () => ui.brief('free'));
    on('#m-sh', () => G.pages.open());
    on('#m-sv', () => ui.show('service'));
    on('#m-set', () => ui.go('settings'));
  }
  // for the mission card. Null when it is not one of the stories
  facts(id) {
    const m = LIST.find((l) => l.id === id),
      d = this.mem.d.done[id];
    return STORIES[id] ? { sky: m.sky, cap: m.cap, drones: STORIES[id].first, best: this.G.medals.short(id) || (d ? clock(d.t) : '') } : null;
  }
  // the page before a mission
  brief(id) {
    const a = this.at,
      c = $('#b-cp');
    c.hidden = !(a && a.id === id);
    if (!c.hidden) c.textContent = 'Continue from checkpoint: ' + STORIES_NAMES[id][a.beat];
    c.classList.toggle('go', !c.hidden); // the one light button
    $('#b-start').classList.toggle('go', c.hidden);
    $('#b-start').textContent = c.hidden ? 'Start' : 'Start over';
    $('#b-film').hidden = id !== 'tur' || !this.mem.d.facts.intro || !c.hidden; // the first time it comes by itself, and it never costs him a checkpoint
  }
  paused() {
    const S = this.G.story;
    const m = this.G.m;
    $('#p-cp').hidden = !S && !(m && m.checkpoint && m.checkpoint());
    $('#p-skip').hidden = !(S && S.tries >= 2);
  }
  report() {
    const S = this.G.story,
      e = $('#debrief'),
      b = $('#c-next');
    e.classList.toggle('story', !!S);
    const i = S ? LIST.findIndex((m) => m.id === S.id) : 0,
      n = S && LIST.slice(i + 1).find((m) => !m.soon),
      on = !!S && !!(n || (S.failed && this.at)); // after the last mission there is only that one again
    b.hidden = !on;
    $('#d-again').classList.toggle('go', !on);
    $('#d-again').classList.toggle('big', !on);
    if (!S) return;
    const r = S.def.report ? S.def.report(S) : null;
    this.after = n ? n.id : S.id;
    b.innerHTML = n ? `Next: ${n.name} <kbd>Enter</kbd>` : '';
    this.back = !!(S.failed && this.at);
    if (this.back) {
      this.after = S.id;
      b.hidden = false;
      b.innerHTML = `From ${STORIES_NAMES[S.id][this.at.beat]} <kbd>Enter</kbd>`;
    }
    setHead($('#d-name'), S.def.name);
    if (r) {
      $('#d-why').textContent = r.text;
      $('#d-top').hidden = !r.top;
      if (r.top) $('#d-top').innerHTML = r.top.map((a) => `<li class="${a[1] ? 'bad' : ''}">${a[0]}</li>`).join('');
    }
  }
}
const DEFS = [TUR, DAGGRY, CANOPY, BLOCK9, TOWER, BLIND, WIRE, BLOOD, BRIDGE, SHIP, TRAIN, LASTBUS, NIGHTDRIVE, FRONTLINE, SNOW],
  PARTS = Object.fromEntries(DEFS.map((d) => [d.id, d])),
  STORIES_BEATS = Object.fromEntries(DEFS.map((d) => [d.id, d.beats.filter((b) => b.cp).map((b) => b.id)])),
  STORIES_NAMES = Object.fromEntries(DEFS.map((d) => [d.id, Object.fromEntries(d.beats.map((b) => [b.id, b.name || b.id]))]));
export { store, T };
