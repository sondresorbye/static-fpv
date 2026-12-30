// THE OPENING of the game, a little over a minute. The night the line broke, seen through the last three drones of the pilot before you.
// It is a film in the sense of campaign.js: Last Light stands still while it runs (EVENING.jordet in clipplan.js), and it ends in the
// first picture of that mission, S.bed.eye(0), so nobody sees where the one stops and the other begins.
// Each scene: { len, open(), step(t, dt), shoot(camera, t), look(uniforms, t), pic(t), close() }. pic: how it is seen, see `pic` below.
//   map.js     where we are and who they are, 20 s
//   night.js   the night, 26 s
//   here       the title, and the bed of the pickup
// It may be left at any time with any key, any switch on the radio, or yes on the sticks, and then the mission begins.
import * as T from 'three';
import { clamp, smooth } from '../util.js';
import { letters, C } from '../brand.js';
import { Score } from '../music.js';
import { map } from './map.js';
import { night } from './night.js';
import { lamps } from './stage.js';
import { opening } from './film.js';
const $ = (s) => document.querySelector(s),
  mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k),
  UP = new T.Vector3(0, 1, 0),
  M = new T.Matrix4(),
  A = new T.Vector3(),
  B = new T.Vector3();
export class Intro {
  constructor(S, asked) {
    this.S = S;
    this.G = S.G;
    this.music = new Score(S.G); // what sounds when: CUES in music.js
    this.fov = 0.8;
    this.t = 0;
    this.i = -1;
    this.min = 0.4;
    this.keep = { left: S.G.left, sent: S.G.sent };
    // the finished film when it is here, else the one made in the game. That one comes by itself only once
    this.scenes = opening.scenes(this, asked, () => (asked || !S.mem.d.facts.intro ? [map(this), night(this), title(this), pickup(this)] : []));
  }
  get s() {
    return this.scenes[this.i];
  }
  // nothing of the game is seen: a finished film lies over it
  get covers() {
    return !!this.s && !!this.s.covers;
  }
  // the pause
  hold(on) {
    if (this.s && this.s.hold) this.s.hold(on);
  }
  // how the picture is taken: {mode 0 analog 2 clean, diag, curve, osd}, or nothing for a clean one
  get pic() {
    return this.s && this.s.pic ? this.s.pic(this.t) : null;
  }
  next() {
    if (this.s && this.s.close) this.s.close();
    this.i++;
    this.t = 0;
    if (!this.s) return (this.full = true), this.finish();
    this.todo = (this.s.cues || []).slice().sort((a, b) => a[0] - b[0]);
    this.s.open && this.s.open();
    this.sound = this.s.sound; // it starts with the next picture, for a scene may take a moment to build
    this.s.step && this.s.step(0, 0); // it may be drawn before the next step
  }
  update(dt) {
    const S = this.S;
    if (this.i < 0) {
      // the mission has already begun to say something
      S.q.length = 0;
      S.talk = 0;
      this.quiet();
      S.threads = [];
      S.view = this;
      S.goal('');
      S.place('');
      this.G.input.edge = {}; // the key that started the mission
      this.G.snd.film(true);
      this.next();
    }
    this.t += dt;
    const s = this.s;
    if (this.sound) this.music.play(this.sound), (this.sound = null);
    while (this.todo[0] && this.t >= this.todo[0][0]) this.todo.shift()[1]();
    s.step && s.step(this.t, dt);
    if (this.pressed()) (this.skipped = true), S.note('skipped'), this.finish();
    else if (s.over ? s.over(this.t) : this.t >= s.len) this.next();
  }
  // Any key, but not the ones for sound and screenshots, and Escape is the pause. Any switch on the radio, also one that comes as a channel.
  // The sticks: throttle down and roll right, held for a moment
  pressed() {
    const I = this.G.input,
      key = Object.keys(I.edge).some((k) => I.edge[k] && !/^(Escape|Mouse|Meta|Alt|Control|Shift|CapsLock|Audio|Media|Volume|Print|Unid|F\d)/.test(k));
    I.edge = {};
    if (key) return true;
    if (!I.hasRadio) return false;
    const c = I.cal,
      own = c ? ['r', 'p', 'y', 't'].map((k) => c[k] && c[k].i) : [],
      now = [...(I.buttons || []), ...(c ? (I.axes || []).filter((_, i) => !own.includes(i)) : [])],
      was = this.btn && this.btn.length === now.length ? this.btn : now;
    this.btn = was;
    if (now.some((v, i) => Math.abs(v - was[i]) > 0.5)) return true;
    if (!c || I.forceKeys) return false;
    const r = I.read(0),
      yes = r.t < 0.05 && r.r > 0.8 && Math.abs(r.p) < 0.6;
    if (Math.abs(r.r) < 0.35) this.mid = true;
    this.held = yes && this.mid ? (this.held || 0) + 1 / 60 : 0;
    return this.held > 0.3;
  }
  quiet() {
    const G = this.G;
    G.ops.radio.clear();
    G.msgs.length = 0;
    G.showMsgs();
  }
  say(id) {
    return () => this.S.say(id, { now: 1 });
  }
  shoot(c) {
    if (!this.s) return false;
    if (this.s.shoot) this.s.shoot(c, this.t);
    return true;
  }
  look(u) {
    if (this.s && this.s.look) this.s.look(u, this.t);
  }
  draw() {}
  // ---- the stage ----
  // Everything away, and a night (or a day) to build in
  clear() {
    const { S, G } = this;
    S.stage.strike();
    G.units.clear();
    G.fx.clear();
    G.scenery();
    S.stage.open();
    this.own = true;
  }
  // Last Light as it was before the film
  back() {
    if (!this.own) return;
    const { S, G } = this;
    this.own = false;
    G.units.clear();
    G.uav.wipe();
    G.fx.clear();
    G.scenery();
    S.film = null; // set() ends the film that runs, and this one goes on
    S.set(S.def.beats[0].id);
    S.film = S.view = this;
    $('#hud').classList.add('cut');
    G.threats.start();
    G.lost = null;
    S.nr = 0; // the number in chalk begins with 1 again
    G.left = this.keep.left + 1;
    G.sent = this.keep.sent - 1;
    G.spawn();
    G.warm();
  }
  // it is over: the mission begins, now
  finish() {
    if (this.over) return;
    const { S, G } = this;
    if (this.s && this.s.close) this.s.close();
    this.i = this.scenes.length;
    this.back();
    this.end();
    S.mem.d.facts.intro = 1;
    if (this.seen) S.mem.d.facts.film = 1; // the finished film, see film.js
    S.mem.save();
    G.t = 0;
    S.handed = this.full && this.scenes.at(-1).handed ? 1 : 0; // the last scene ended with the goggles on and ll.up said: the mission begins in the picture of the drone
    S.begin(S.beat.id, true);
    S.pump(0);
  }
  // away with it, whatever happens afterwards
  end() {
    if (this.over) return;
    this.over = true;
    if (this.s && this.s.close) this.s.close(); // he left in the middle of it
    this.i = this.scenes.length;
    if (this.full) this.S.stage.undo.push(() => this.music.stop(0.15)); // the last notes sound on into the mission
    else this.music.stop(0.15);
    this.card && this.card.remove();
    this.G.snd.mute(false);
    this.G.snd.film(false);
    this.S.q.length = 0;
    this.S.talk = 0;
    this.quiet();
    if (this.S.film === this) this.S.film = this.S.view = null;
    $('#hud').classList.remove('cut');
  }
}

// ---- the title ----
// The sound is cut in the middle of everything. Then the name of the game, out of static, with one stroke
function title(F) {
  const { G, S } = F,
    ON = 1.15;
  let W;
  return {
    len: 4.4,
    open() {
      F.music.stop(0.002); // in the middle of a note
      G.snd.mute(true);
      F.quiet();
      F.back(); // under the black: this is where the next scene is built
      const c = (F.card = document.createElement('canvas'));
      c.id = 'h-title';
      c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;opacity:0;pointer-events:none';
      document.body.append(c);
      W = word(c);
    },
    cues: [
      [ON, () => (G.snd.mute(false), F.music.play('hit'))],
      [3.75, () => S.snd.noise(...G.cam.position, 4200, 2600, 0.12, 0.6, 'highpass', 0.6, 60)],
      [4.05, () => G.ops.radio.click()],
    ],
    look(u, t) {
      const on = t > ON && t < 3.85;
      u.dark.value = on ? 1 - 0.9 * Math.exp(-(t - ON) * 6) - 0.5 * smooth(3.7, 3.8, t) : 1;
      u.air.value.set(1, 0.4 * Math.exp(-(t - ON) * 5), 0, 0.4);
      F.card.style.opacity = on ? 1 : 0;
      if (on) W(Math.max(Math.exp(-(t - ON) * 4.2), smooth(3.6, 3.85, t)));
    },
    close() {
      F.card.remove();
    },
  };
}
// STATIC, in rows that slide. b: 0 it stands as in the logo, 1 it is torn to pieces
export function word(c) {
  const L = letters('STATIC'),
    P = new Path2D(L.d),
    off = document.createElement('canvas'),
    g = c.getContext('2d'),
    d = Math.min(2, devicePixelRatio || 1),
    w = (c.width = off.width = Math.round(innerWidth * d)),
    h = (c.height = off.height = Math.round(innerHeight * d)),
    k = (w * 0.5) / L.w,
    o = off.getContext('2d'),
    top = h / 2 - 350 * k;
  o.translate((w - L.w * k) / 2, top);
  o.scale(k, k);
  o.fillStyle = C.snow;
  o.fill(P);
  return (b) => {
    g.clearRect(0, 0, w, h);
    const r = 21 * k;
    for (let i = -1; i < 35; i++) {
      const y = top + i * r,
        u = (i * 21 - 392) / 168, // the zone of the logo
        z = u >= 0 && u < 1 ? 150 * (1 - u) ** 2.2 - 24 * Math.sin(u * Math.PI) : 0,
        s = b > 0.02 ? (Math.random() - 0.5) * 900 * b * b + (Math.random() < b * 0.4 ? (Math.random() - 0.5) * 1800 * b : 0) : 0;
      const a = z || b > 0.02 ? r * 0.17 : 0;
      if (Math.random() > b * 0.5) g.drawImage(off, 0, y + a, w, r - 2 * a + (a ? 0 : 1), (z + s) * k, y + a, w, r - 2 * a + (a ? 0 : 1));
    }
  };
}

// ---- in the back of the pickup ----
// The same eyes, hands and goggles as the mission has, see bed.js. The clock runs from -len to 0, where the mission takes over
function pickup(F) {
  const { G, S } = F,
    LEN = 11.4,
    q0 = new T.Quaternion(),
    q1 = new T.Quaternion();
  let B0, h, was;
  // the pickup, d metres before the place where the mission begins, and the jeep behind it
  const put = (t, dt) => {
    const rem = Math.max(0, LEN - t),
      p = S.pick,
      d = S.pd.at - 16.5 * rem,
      P = S.way.at(d),
      v = h.v;
    G.t = -rem;
    S.pd.sp = 16.5;
    [p.x, p.z] = P;
    p.yaw = P[2];
    p.place();
    S.pd.du = -4; // no dust between him and the one behind, as in the mission
    // he comes up from far behind
    const gap = Math.max(0, rem - 0.6) ** 1.2 * 5,
      side = 3.4 * Math.sin(rem * 0.9) * smooth(0, 2, rem),
      a = was.yaw;
    if (rem > 0) {
      v.x = was.x - Math.sin(a) * (16.5 * rem + gap) + Math.cos(a) * side;
      v.z = was.z - Math.cos(a) * (16.5 * rem + gap) - Math.sin(a) * side;
      v.yaw = a + 0.05 * Math.cos(rem * 0.9) * smooth(0, 2, rem);
      h.dusty && dt && ((h.sp = 18), h.dusty(dt));
    } else Object.assign(v, was);
    v.v = 18;
    v.place();
    lamps(S, v);
    if (h.man) h.man.step(dt, { active: false }); // the gunner rides with him
  };
  return {
    len: LEN,
    sound: 'pickup',
    open() {
      F.back();
      B0 = S.bed;
      h = S.hunters[0];
      was = { x: h.v.x, z: h.v.z, yaw: h.v.yaw, sp: h.sp };
      B0.me.m.hide = true;
      S.view = F;
      put(0, 0);
      for (let i = 0; i < 20; i++) S.pick.place(), h.v.place(); // it settles on its wheels
    },
    cues: [
      [3.2, F.say('in.hers')], // while he still has them in his hands. Then the field, and nobody says anything
      [8.6, F.say('in.now')],
    ],
    step(t, dt) {
      put(t, dt);
      G.units.soldiers.update(G.units.men, dt, { active: false });
      const r = G.ops.launch.ride && G.ops.launch.ride();
      if (r) (G.q.p = r.p.slice()), (G.q.q = r.q.slice());
      F.engines = [S.pick, h.v];
    },
    shoot(c, t) {
      const e = B0.eye(Math.min(0, t - LEN), { q: q0 }),
        // the goggles in his lap, the glass with the crack towards him, until he puts them down
        up = 1 - smooth(4.6, 5.7, t),
        H = mix([0.02, -0.52, -0.5], [0.0, -0.085, -0.33], up);
      F.fov = e.fov;
      c.position.set(...e.p);
      // where he looks: down at them, out over the field, at Bram's window behind him for a moment, and at the drone on the board
      const lap = B0.at(0.03, 1.72, -1.75),
        field = B0.at(-5, 1.6, -30),
        drone = B0.at(0.02, 1.45, -1.9);
      let a = mix(lap, field, smooth(4.7, 5.8, t));
      a = mix(a, drone, smooth(8.0, 8.8, t));
      q1.setFromRotationMatrix(M.lookAt(A.set(...e.p), B.set(...a), UP));
      q1.multiply(new T.Quaternion().setFromEuler(new T.Euler(0.008 * Math.sin(t * 11.3), 0.006 * Math.sin(t * 7.7), 0.014 * Math.sin(t * 5.3))));
      c.quaternion.copy(q1).slerp(q0, smooth(9.6, 10.9, t));
      B0.rig.visible = up > 0.01;
      B0.rig.position.copy(c.position);
      B0.rig.quaternion.copy(c.quaternion);
      B0.hands.position.set(H[0] + 0.004 * Math.sin(t * 2.1), H[1] + 0.005 * Math.sin(t * 5.1), H[2]);
      // he turns them a little, and the light runs along the crack
      B0.gog.rotation.x = 1.95 + 0.22 * Math.sin(t * 0.9);
      B0.hands.rotation.set(0.35 + 0.05 * Math.sin(t * 1.3), 0.1 * Math.sin(t * 0.8), 0.03 * Math.sin(t * 3.7));
      G.models[G.frame].visible = true;
    },
    look(u, t) {
      u.dark.value = Math.max(u.dark.value, 1 - smooth(0.05, 0.9, t));
      u.air.value.set(0, 0, 0, 0);
    },
    close() {
      S.view = null;
      G.models[G.frame].visible = false;
      if (B0) B0.rig.visible = false;
      put(LEN, 0);
      if (h) (h.sp = was.sp), (B0.me.m.hide = false);
    },
  };
}
