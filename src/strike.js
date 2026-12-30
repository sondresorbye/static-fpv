// From the bang to the next drone: what the strike did, in the camera's own letters, and the static in between.
//   a strike:     own picture tears, the observer drone shows the result, static, the next drone's picture
//   a lost drone: static at once, with the reason, then the next drone's picture
// The verdict is read from what units.blast() and ops.tally() really did, and is corrected if something dies a moment later.
import { clamp } from './util.js';
import { play, hiss } from './hitsound.js';
const TEAR = 0.1, // seconds the own picture takes to go
  READ = 0.5, // the result can always be read for this long, nothing skips it
  SHOW = [0.95, 1.15], // the observer's picture: a man or a miss, a vehicle or several
  BLIND = 1.1, // and when no place has a clear view
  SNOW = 0.42,
  QUICK = 0.2, // the static when he is in a hurry
  LOST = 1.3, // static with the reason
  TUNE = 0.36, // how long the next picture takes to settle. Well inside the protected start, see launch.js
  NOTE = 1.5; // the line for a grenade
const WHY = { shot: 'SHOT DOWN', link: 'LINK LOST', crash: 'CRASHED', tree: 'CRASHED', batt: 'BATTERY EMPTY', reset: 'NEW DRONE' },
  TOOK = { nightjar: 'NIGHTJAR TOOK IT', hunter: 'A HUNTER DRONE TOOK IT' }, // it was no gun on the ground
  BY = { jam: 'JAMMED', hill: 'HIGH GROUND IN THE WAY', wood: 'TREES IN THE WAY', far: 'OUT OF RANGE', fibre: 'THE FIBER BROKE', cut: 'THE FIBER WAS CUT' };
// keys that do something else in flight, and so do not skip
const OTHER = /^(Escape|Key[CFLMPTV]|Digit|Numpad\d|Page|Shift|Control|Alt|Meta|Tab|CapsLock|F\d)/;
const CALM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const up = (s) => String(s).toUpperCase(),
  moves = (u) => (u.driver ? u.driver.sp : u.v) > 0.4;

export class Strike {
  constructor(G) {
    this.G = G;
    this.air = { n: 0, s: 0, roll: 0, k: 0.5 }; // noise, lost sync, roll, and what makes this time different from the last
    G.bus.on('kill', (e) => this.late(e));
    this.reset();
  }
  reset() {
    this.V = null;
    this.note = null;
    this.prop = this.held = null;
    this.tuneT = 99;
    this.view = null;
    this.cut();
  }
  cut() {
    if (this.h) this.h.stop();
    this.h = null;
  }
  noise(sec, o) {
    this.cut();
    this.h = hiss(this.G.snd, sec, o);
  }
  // ---- the verdict ----
  // just before the bang: what every vehicle can take now
  open() {
    this.prop = null;
    this.held = null; // what was hit, and stands: { title, sub }. From stage.js, or from the story that knows
    this.follow = null; // a story sets it when what was hit falls: the camera goes with it. Gives the same as seen()
    return new Map(this.G.units.vehicles.map((v) => [v, v.hp]));
  }
  // r: from units.blast(), after ops.tally(). L: {p, dir, why, boom}. hp: what every vehicle had before the bang.
  weigh(r, L, direct, hp) {
    const G = this.G,
      V = { p: L.p, men: r.men || 0, veh: (r.kills || []).slice(), own: r.own || 0, sub: '', what: '', n: 0, aim: null, u: null },
      mine = direct && direct.u && direct.u.own ? direct.u : null;
    V.who = (r.who || []).slice();
    if (V.own || mine) {
      V.hit = 'own';
      V.what = mine ? mine.type : 'man';
      V.n = V.own;
      V.u = mine;
    } else if (V.men || V.veh.length) V.hit = 'kill';
    else if (r.hurt) V.hit = 'hurt';
    else if (this.prop) V.hit = this.held ? 'hurt' : 'kill'; // the white card is only for what is finished
    V.thing = this.prop;
    V.held = this.held;
    V.wide = this.wide; // metres, how large the story says that thing is
    this.prop = this.held = null;
    if (r.hurt && !r.hurt.own) V.hurt = r.hurt;
    V.net = r.net || null; // it went off against the frame round this one
    if (!V.hit) {
      V.aim = G.ops.aim(L);
      // shot out of the air, or on the ground somewhere with nobody about: no strike at all
      if (L.why === 'shot' || !V.aim) V.hit = 'lost';
      else {
        V.hit = 'miss';
        const m = V.aim.m,
          s = hp && G.units.vehicles.find((v) => v.alive && !v.own && hp.get(v) > v.hp);
        V.what = m.d ? m.type : 'man';
        V.sub = s ? up(s.d.name) + ' LIGHTLY DAMAGED' : L.why === 'tree' ? 'HIT A TREE' : !m.d && m.dug < 1 && V.aim.gap < 6 ? 'DUG IN' : '';
      }
    }
    this.words(V);
    return V;
  }
  words(V) {
    if (V.held && V.hit === 'hurt' && !V.hurt) return void ((V.what = V.thing), (V.n = 1), (V.title = V.held.title), (V.sub = V.held.sub || ''));
    const n = V.veh.length,
      down = V.men ? V.men + ' DOWN' : '',
      still = (u) => (moves(u) ? 'STILL MOVING' : 'NOT DESTROYED');
    if (V.hit === 'kill' || V.hit === 'hurt') {
      V.what = n ? V.veh[0].type : V.men ? 'man' : V.hurt ? V.hurt.type : V.thing;
      V.n = n + V.men || 1;
      V.title = n ? (n > 1 ? n + ' VEHICLES' : up(V.veh[0].d.name)) + ' DESTROYED' : down || (V.hurt ? 'DAMAGED, ' + still(V.hurt) : up(V.thing) + ' HIT');
      if (V.net && !n && !V.men) V.title = 'HIT THE FRAME, ' + up(V.net.d.name) + ' NOT DAMAGED';
      else V.sub = [n ? down : '', V.net && V.net === V.hurt ? 'HIT THE FRAME' : V.hurt && V.hurt.alive ? up(V.hurt.d.name) + (n || down ? ' DAMAGED' : '') : ''].filter(Boolean).join(', ');
    } else if (V.hit === 'own') {
      V.title = 'OUR OWN';
      V.sub = [V.own ? V.own + ' OF OURS' : 'NOT DESTROYED', n ? n + (n > 1 ? ' VEHICLES' : ' VEHICLE') + ' DESTROYED' : '', down && 'ENEMY: ' + down].filter(Boolean).join(', ');
    } else if (V.hit === 'miss') V.title = 'MISS, ' + (V.aim.wall ? 'WALL IN BETWEEN' : `${V.aim.n} M ${V.aim.way.toUpperCase()}`);
  }
  // The drone is gone. Called once from lose(), after the points are given.
  judge(r, L, direct, hp) {
    if (L.why === 'fail') return (this.V = null); // his own blast lost the mission, and MISSION FAILED has the picture
    const G = this.G,
      V = this.weigh(L.boom ? r : {}, L, direct, hp);
    // a drone without a link falls and breaks, but it was the link that took it
    V.why = G.link.felled && /crash|tree|batt/.test(L.why) ? 'link' : L.why;
    if (!L.boom || (V.hit !== 'kill' && V.hit !== 'hurt' && V.hit !== 'own' && V.why === 'link')) V.hit = 'lost';
    V.L = L;
    V.t = V.read = V.s = 0;
    V.big = V.veh.length > 0 || V.men > 2;
    if (V.hit === 'lost') {
      V.what = V.why;
      V.n = 0;
      V.by = V.why === 'shot' ? L.by : null;
      V.title = TOOK[V.by] || WHY[V.why] || 'NO SIGNAL';
      V.sub = V.why === 'link' ? BY[G.link.goneBy || 'far'] : L.why === 'tree' ? 'HIT A TREE' : '';
      V.phase = 'snow';
      V.hold = V.why === 'reset' ? 0.55 : LOST;
      const o = G.story && G.story.def.verdict && G.story.def.verdict(G.story); // a story that has its own reason, or is in a hurry
      if (o) Object.assign(V, o);
      this.noise(V.hold + TUNE, { hard: 1 });
      if (V.why !== 'reset') play(G.snd, 'lost', 0, 0.02);
    } else {
      V.phase = 'tear';
      this.noise(0.16, { hard: 1 });
      this.seen(V);
    }
    this.V = V;
    this.k();
    this.note = null;
    this.send(V);
    return V;
  }
  send(V, o) {
    this.G.bus.emit('strike', { hit: V.hit, what: V.what, n: V.n, p: V.p, ...o });
  }
  // a new pattern: which way it slides and rolls is never the same twice in a row
  k() {
    const s = this.air.k < 0 ? 1 : -1;
    this.air.k = s * (0.35 + Math.random() * 0.65);
  }
  // what the observer looks at: [x, y, z, how many metres of it fill the height of the picture]
  seen(V) {
    if (this.follow) return (V.look = this.follow());
    const o = !V.only && this.G.story && this.G.story.def.look && this.G.story.def.look(this.G.story, V); // a story that knows better where to look. With .eye: from where, too
    if (o) return (V.look = o);
    const p = V.p,
      l = V.only || (V.hit === 'own' ? (V.u ? [V.u] : []) : V.veh.length ? V.veh : V.who.length ? V.who : V.hurt ? [V.hurt] : V.aim ? [V.aim.m] : []); // only: what the camera has a clear view of, see eye() in ops.js
    let x = p[0],
      y = p[1],
      z = p[2],
      size = 7;
    if (l.length) {
      const c = l.slice(0, 6),
        k = V.hit === 'miss' ? 0.5 : 0.85, // a miss shows both the crater and what was missed
        f = (a) => c.reduce((s, m) => s + m[a], 0) / c.length,
        X = f('x') - p[0],
        Z = f('z') - p[2],
        d = Math.hypot(X, Z),
        u = Math.min(1, 34 / (d || 1)); // it does not follow a truck all the way home
      x += X * k * u;
      z += Z * k * u;
      y += (f('y') + (c[0].d ? 1.1 : 0.7) - p[1]) * k * u;
      size = V.hit === 'miss' ? clamp(d * u * 0.95 + 5, 8, 26) : c[0].d ? 10.5 : 7;
    }
    V.look = [x, y - size * 0.09, z, size]; // a little above the middle, the words are under it
    return V.look;
  }
  // something more fell to the same bang: fire, or a load that went off
  late(e) {
    const V = this.V,
      L = this.G.lost;
    if (!V || !L || V.L !== L || !L.boom || V.hit === 'own' || /swarm|arty/.test(e.how) || !e.p || Math.hypot(e.p[0] - V.p[0], e.p[2] - V.p[2]) > 14) return;
    if (e.what === 'man') V.men += e.n;
    V.who.push(...(e.what === 'man' ? e.who || [] : []));
    V.veh.push(...(e.what === 'man' ? [] : (e.who || []).filter((u) => !V.veh.includes(u))));
    this.better(V);
  }
  better(V) {
    const was = V.hit;
    V.hit = 'kill';
    if (V.hurt && !V.hurt.alive) V.hurt = null;
    V.sub = '';
    this.words(V);
    V.read = Math.min(V.read, READ); // time to read the new words
    if (V.phase === 'snow') V.phase = 'watch';
    this.G.osd.k = 0;
    this.send(V, { late: true, was });
  }
  // ---- a grenade: the drone flies on, so there is only a short line under the sight ----
  drop(r, p, dir, direct, hp) {
    const V = this.weigh(r, { p, dir, why: 'drop', boom: true }, direct, hp);
    if (V.hit === 'lost') Object.assign(V, { hit: 'miss', title: 'MISS, NOBODY THERE' });
    const N = this.note;
    // two in quick succession: a hit is not wiped out by the miss that follows it
    if (!(N && N.t < 0.7 && N.V.hit !== 'miss' && V.hit === 'miss')) this.note = { V, t: 0 };
    if (V.hit === 'miss') play(this.G.snd, 'miss', 0, 0.03);
    if (V.hit === 'own') play(this.G.snd, 'own', 0, 0.03);
    this.send(V);
    return V;
  }
  // ---- time ----
  // R, or the switch for a new drone: as soon as the result has been readable
  hurry() {
    if (this.V) this.V.skip = true;
  }
  // Any button, any key that has no other use, or a new flick on a stick.
  input(c) {
    const V = this.V,
      G = this.G,
      I = G.input;
    if (!V || G.lost !== V.L) return;
    const cal = I.cal || {},
      safe = ['arm', 'load', 'pause'].map((k) => (cal[k] && cal[k].k === 'b' ? cal[k].i : -1)),
      b = I.hasRadio ? I.buttons : [],
      was = V.btn || b.slice();
    V.btn = b.slice();
    const n = I.count || 0,
      key = V.keys !== undefined && n !== V.keys && !OTHER.test(I.code || '');
    V.keys = n;
    let go = key || b.some((q, i) => q && !was[i] && !safe.includes(i));
    // from the middle and all the way out
    V.mid ||= {};
    for (const k of ['r', 'p', 'y']) {
      const v = Math.abs(c[k] || 0);
      if (c.keys || (k === 'r' && c.t < 0.05)) continue; // that is yes or no, see input.js
      if (v < 0.35) V.mid[k] = true;
      else if (v > 0.75 && V.mid[k]) {
        V.mid[k] = false;
        go = true;
      }
    }
    if (!go || V.read < READ) return;
    V.skip = true;
    if (key) I.edge[I.code] = 0; // or Space would disarm the next one
  }
  // The story has a picture of its own to show. It waits until the result has been read.
  get busy() {
    const V = this.V;
    return !!V && this.G.lost === V.L && V.read < READ;
  }
  tune() {
    this.tuneT = 0;
    this.k();
    this.noise(TUNE, { lock: 1 });
  }
  update(dt) {
    const G = this.G,
      L = G.lost,
      S = G.story;
    this.tuneT += dt;
    if (this.note && (this.note.t += dt) > NOTE) this.note = null;
    let V = this.V;
    if (V && V.L !== L) V = this.V = null;
    const view = (S && S.view && !S.view.eyes && !this.busy && S.view) || null;
    if (!!view !== !!this.view) {
      this.tune(); // to and from the story's own picture
      if (V) V.told = true; // the result has been read, and does not come back after a film
    }
    this.view = view;
    if (!V) return;
    V.t += dt;
    if (V.hit === 'hurt' && V.hurt && !V.hurt.alive) {
      V.veh.push(V.hurt);
      this.better(V);
    }
    const base = G.ops.wait(L),
      end = G.ops.final || G.state !== 'fly' || base > 1e8;
    if (V.phase === 'tear') {
      if (V.t < (G.ops.high ? TEAR : 0.35)) return;
      V.phase = 'watch';
    } else if (V.phase === 'watch') {
      V.read += dt;
      if (S && S.again && V.read > READ) return this.snow(V, 9);
      if (V.blind && V.read > BLIND) return this.snow(V, SNOW); // a wall is no picture: only long enough to read the words
      if (end) return;
      if (V.skip && V.read >= READ) {
        // he is off already, so the rest of the picture goes to the corner
        if (G.ops.fast && !S) G.ops.cut.start(L.at, V.look);
        this.snow(V, QUICK);
      } else if (V.read >= SHOW[+V.big] && V.t >= base - SNOW) this.snow(V, SNOW);
    } else if (V.hit === 'lost') {
      V.read += dt;
      if (!end && V.read >= READ && (V.skip || V.t >= Math.max(V.hold, base))) V.out = true;
    } else if ((V.s += dt) >= V.len && !end) V.out = true;
  }
  snow(V, len) {
    V.phase = 'snow';
    V.s = 0;
    V.len = len;
    this.k();
    this.noise(Math.min(len, 1.2) + TUNE);
  }
  // may the next drone come now?
  get out() {
    const V = this.V,
      L = this.G.lost;
    if (this.G.story ? this.G.story.failed : this.G.ops.stake.mute) return false; // MISSION FAILED: no new drone until he asks for it
    const A = this.G.input.ans;
    if (this.G.story && A.mid && A.was === 'no' && A.t > 0 && A.t < 1) return false; // he is on his way to say pause: the next drone waits for the answer
    return !V || V.L !== L || !!V.out || (L.t > 8 && this.G.ops.wait(L) < 1e8);
  }
  // ---- what the picture is like now ----
  // is the observer's picture on, and what is written on it
  get obs() {
    const V = this.V;
    return !!V && V.L === this.G.lost && V.hit !== 'lost' && V.phase !== 'tear';
  }
  get card() {
    const V = this.V;
    return V && V.L === this.G.lost && !this.view && !V.told && V.phase !== 'tear' && (V.hit === 'lost' || V.phase === 'watch' || V.s < 0.12) ? V : null;
  }
  // The observer's camera sees through some of the smoke: first the bang as it is, then what it left.
  get haze() {
    const l = this.V.look,
      at = this.G.lost && this.G.lost.at,
      near = l && at ? clamp((9 - Math.hypot(at.x - l[0], at.y - l[1], at.z - l[2])) / 3, 0, 1) : 0; // in the same room it stands in the smoke itself
    return 1 - (0.72 + 0.25 * near) * clamp((this.V.read - 0.15) / 0.35, 0, 1);
  }
  // half the diagonal of the observer's view, so that what matters fills the picture
  diag(cam) {
    const l = this.V && this.V.look;
    if (!l) return 0.44;
    const d = Math.hypot(cam.position.x - l[0], cam.position.y - l[1], cam.position.z - l[2]);
    return clamp(Math.atan(l[3] / (2 * Math.max(4, d) * this.G.post.u.dim.value.y)), 0.13, 0.6);
  }
  get now() {
    const A = this.air,
      V = this.V,
      T = this.tuneT,
      live = V && V.L === this.G.lost && !this.view;
    let n = 0,
      s = 0,
      r = 0;
    if (live && V.phase === 'tear') {
      n = 0.35 + 0.4 * clamp(V.t / TEAR, 0, 1);
      s = 1;
    } else if (live && V.phase === 'watch') n = 0.55 * Math.max(0, 1 - V.read / 0.1);
    else if (live && V.hit === 'lost') {
      // it hunts for the picture and does not find it
      n = 0.5 + 0.5 * clamp(V.t / 0.12, 0, 1);
      s = 1;
      r = V.t * 1.3;
    } else if (live && V.phase === 'snow') {
      // first the lines let go, then the picture rolls away, then there is nothing
      s = clamp(V.s / 0.1, 0, 1);
      n = clamp((V.s - 0.03) / 0.13, 0, 1);
      r = Math.max(0, V.s - 0.05) * 2.2;
    }
    if (T < TUNE && (!live || !V.t)) {
      // the next picture comes in: it rolls, catches, slips once more and stands still
      const x = T / TUNE;
      n = Math.max(n, (1 - x) ** 1.4 * (x > 0.55 && x < 0.7 ? 1.5 : 1));
      s = Math.max(s, x < 0.4 ? 1 : (1 - x) * (x > 0.55 && x < 0.7 ? 1.5 : 0.9));
      r = x < 0.45 ? (0.45 - x) * 1.5 : 0;
    }
    if (CALM) {
      // only a soft change from one picture to the next
      s = r = 0;
      n *= 0.9;
    }
    A.n = clamp(n, 0, 1);
    A.s = clamp(s, 0, 1);
    A.roll = r * Math.sign(A.k);
    return A;
  }
}
export { CALM };
