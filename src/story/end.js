// The Front Line, part 4: the end. It gets light, the relief comes walking, and the last drone is put down in the trench. There the nine
// stand as in the photograph (nine.js), those who are left. What is different from save to save is listed in docs/story.md.
import * as T from 'three';
import { clamp, Geo, smooth } from '../util.js';
import { places, HOW } from '../nine.js';
import { NineThings } from '../ninethings.js';
import { KNOWN, BARE, BEARD, HAIR } from '../soldier.js';
import { at, inYard, FACE } from '../yard.js';
import { CREW } from './crew.js';
import { whiteHouse } from './bridge.js';
import { field } from './duelend.js';
const MORNING = { sun: [1, 0.72, 0.46], i: 3.4, sky: [0.72, 0.8, 1], h: 0.72, fog: [0.23, 0.175, 0.145], d: 0.0017, mist: 0.05, exp: 1.25, murk: 1e9, wind: 1, turb: 0.06 },
  // before the sun is over the edge: the sky is bright and everybody in the trench is dark against it. The game has no faces for the nine,
  // so they are known by outline, by how they stand and by what they hold. Never light on a face here
  BEFORE = { ...MORNING, i: 0.22, h: 0.3, mist: 0, tint: [1.12, 1.02, 0.96] },
  DARK = { i: 0, h: 0.15, tint: [1.45, 1.2, 1.02], exp: 1.2 },
  ORDER = ['eik', 'lo', 'siv', 'myr', 'berg', 'rim', 'tinde', 'ask', 'vik'], // the way she reads them
  // what they have on their heads in the photograph. Pike and Joss wear their helmets there too
  HEAD = { ask: BARE | HAIR(2), myr: BARE | BEARD, rim: BARE | HAIR(1), tinde: 0, lo: 0, eik: BARE, siv: BARE | HAIR(3), vik: BARE | HAIR(2), berg: BARE | HAIR(3) },
  R = Math.PI / 180,
  BACK = 2.55, // m from the middle of the trench: where the front of the photograph is
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  ease = (a, b, t) => smooth(a, b, t),
  floor = (S, u, n) => {
    const [x, z] = at(u, n);
    return S.G.world.height(x, z);
  };

// ---- those who are there ----
export class Nine {
  constructor(S) {
    this.S = S;
    this.t = 0;
    this.q = {};
    this.see = null; // what they look at: [x, y, z]
    const [x, z] = at(0, BACK);
    for (const p of places(S.mem, x, z, FACE)) {
      const a = S.stage.man(p.x, p.z, { own: 1, yaw: p.yaw, id: p.id }),
        q = (this.q[p.id] = { ...p, a, m: a.m, k: 0, nod: 9, how: JSON.parse(JSON.stringify(HOW[p.id])) });
      a.m.name = CREW[p.id].name;
      a.m.floor = a.m.y = S.stage.h(p.x, p.z);
      a.idle = (dt) => this.stand(q, dt);
    }
    this.dress();
    // what each of them carries. It hangs on them, so whoever is gone took it along
    this.things = new NineThings(S.stage.g, Object.fromEntries(Object.values(this.q).map((q) => [q.id, q.m])), { mat: S.stage.loc });
  }
  has(id) {
    return !!this.q[id];
  }
  get n() {
    return Object.keys(this.q).length;
  }
  stand(q, dt) {
    const m = q.m,
      A = m.A,
      base = HOW[q.id];
    m.pose = m.s = 'stand';
    m.yaw = q.yaw;
    q.nod += dt;
    if (!A) return;
    A.how = q.how;
    A.h = q.h;
    A.opt = KNOWN | HEAD[q.id];
    // the eyes follow the drone, each in his own time
    let up = 0,
      side = 0;
    if (this.see) {
      const dx = this.see[0] - m.x,
        dz = this.see[2] - m.z,
        eye = m.y + (base.hips[1] + 0.68) * q.h;
      side = clamp(wrap(Math.atan2(dx, dz) - q.yaw) / R, -52, 52);
      up = clamp(-Math.atan2(this.see[1] - eye, Math.hypot(dx, dz)) / R, -42, 34);
    }
    q.k += ((this.see ? 1 : 0) - q.k) * Math.min(1, dt * (0.9 + (q.id.length % 3) * 0.5));
    const h = base.head,
      s = base.spine || [0, 0, 0],
      n = q.nod < 1 ? Math.sin(q.nod * Math.PI) * 7 : 0;
    q.how.head = [h[0] + (up * 0.85 - s[0] * 0.6) * q.k + n, h[1] * (1 - q.k) + (side - s[1]) * 0.8 * q.k, h[2]];
    if (q.act) q.act(q, dt);
  }
  dress() {
    const S = this.S,
      g = new Geo(),
      [x0, z0] = at(0, BACK),
      c = Math.cos(FACE),
      s = Math.sin(FACE),
      // the same frame as the photograph: x to the right in it, z towards whoever looks
      put = (x, z, yaw = 0, y = 0) => {
        const X = x0 + x * c + z * s,
          Z = z0 - x * s + z * c;
        return g.at(X, S.stage.h(X, Z) + y, Z, FACE + yaw);
      },
      wood = '#6d5a3d',
      crate = (x, z, yaw, w, h, d, col) => {
        put(x, z, yaw).box(0, h / 2, 0, w, h, d, col, 0.9, 0.75);
        for (const e of [-1, 1]) g.box((e * w) / 2.6, h / 2, 0, 0.05, h + 0.02, d + 0.02, '#4c3f2b');
      };
    // duckboards, the crates they sit on, sandbags along the back
    for (let i = 0; i < 26; i++) put(-3.1 + i * 0.25, 2.3 + (i % 3) * 0.02, 0.02 * ((i % 5) - 2)).box(0, 0.045, 0, 0.17, 0.05, 1.7, i % 4 ? '#5b4c36' : wood, 0.9, 0.8);
    crate(-1.62, 0.83, 0.2, 0.62, 0.42, 0.42, '#54593a');
    crate(-0.22, 0.88, 0.03, 0.52, 0.37, 0.4, '#5d5434');
    for (let i = 0; i < 15; i++) put(-3.2 + i * 0.46, -1.45, 0.06 * ((i % 3) - 1)).box(0, 0.13, 0, 0.45, 0.24, 0.3, '#8c7f61', 0.86, 0.72), i % 5 !== 2 && g.box(0.2, 0.37, 0.02, 0.45, 0.23, 0.3, '#857859', 0.86, 0.72);
    // the ones who were left in Ostrey: a blanket each, folded, and nobody to use it
    const left = S.mem.d.facts.left || 0;
    if (left) crate(2.95, 0.15, -0.5, 0.75, 0.4, 0.5, '#5d5434');
    for (let i = 0; i < left; i++) put(2.95 + (i % 2 ? 0.17 : -0.17), 0.15, -0.5, 0.43 + (i >> 1) * 0.075).box(0, 0.03, 0, 0.32, 0.07, 0.42, i % 3 ? '#6c6a64' : '#59606a', 0.94, 0.9);
    S.stage.mesh(g);
    // Bram's food tin. Joss has it, and eats. Or it stands on the crate, closed
    if (!this.has('lo')) {
      const X = x0 + -0.22 * c + 0.88 * s,
        Z = z0 + 0.22 * s + 0.88 * c;
      S.stage.mesh(NineThings.lid(), [X, S.stage.h(X, Z) + 0.37 + 0.042, Z, FACE]);
    }
    if (this.has('lo')) this.eat();
    if (this.n === 9) this.owes();
  }
  // where a point in front of somebody is, in the world
  by(q, x, y, z) {
    const c = Math.cos(q.yaw),
      s = Math.sin(q.yaw);
    return [q.m.x + x * c + z * s, q.m.y + y, q.m.z - x * s + z * c];
  }
  eat() {
    let t = 1;
    this.q.lo.act = (q, dt) => {
      t += dt;
      const u = t % 5.2,
        k = ease(0.2, 0.9, u) * (1 - ease(1.7, 2.5, u)),
        H = q.how;
      H.right = [-0.075 + 0.05 * k, -0.17 + 0.27 * k, 0.36 - 0.15 * k];
      H.elbows = [0.3, 0.3 + 0.5 * k];
      H.head[0] += 9 * (1 - ease(2.4, 3.2, u) * (1 - ease(4.2, 5, u))) * 0.6;
    };
  }
  // All nine: Rafferty takes something out of his breast pocket. Nobody says a word about it
  owes() {
    const g = new Geo();
    g.box(0, 0, 0, 0.15, 0.004, 0.07, '#8d9a78').box(0.01, 0.005, 0.01, 0.15, 0.004, 0.07, '#a08f6d');
    const N = this.S.stage.mesh(g, [0, -50, 0]);
    let t = -1;
    this.pay = () => (t = 0);
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    this.q.rim.act = (q, dt) => {
      if (t < 0) return;
      t += dt;
      const pocket = ease(0, 0.9, t) * (1 - ease(1.7, 2.6, t)),
        give = ease(1.7, 2.6, t) * (1 - ease(4.2, 5.2, t));
      q.how.left = mix(mix(HOW.rim.left, [0.07, -0.02, 0.2], pocket), [0.36, -0.1, 0.27], give);
      q.how.head[1] += 24 * give;
      const p = t < 1.2 ? [0, -50, 0] : t < 3.6 ? this.by(q, 0.05 + 0.33 * ease(1.7, 2.6, t), 1.2, 0.27 + 0.05 * give) : this.by(this.q.tinde, -0.3 + 0.24 * ease(3.7, 4.7, t), 1.2 + 0.05 * ease(3.7, 4.7, t), 0.3);
      N.position.set(...(t > 4.9 ? [0, -50, 0] : p));
      N.rotation.y = q.yaw;
    };
    this.q.tinde.act = (q) => {
      if (t < 0) return;
      const k = ease(2.4, 3.3, t) * (1 - ease(3.7, 4.9, t));
      q.how.right = mix(HOW.tinde.right, [-0.3, -0.1, 0.3], k);
      q.how.head[0] += 12 * k;
      q.how.head[1] -= 22 * k;
    };
  }
  nod(id) {
    if (this.q[id]) this.q[id].nod = 0;
  }
}

// ---- those who come ----
// Two loose files on the farm road, and between them our people from the train, if there are any. They stop at the edge and look down.
const EASY = { hips: [0.02, 0.935, 0], spine: [4, 0, 0], head: [14, 0, 0], left: [0.24, -0.29, 0.06], right: [-0.24, -0.29, 0.06], elbows: [0.3, 0.3], foot: [0.13, 0, 0.1, 0, 12, 0], foot2: [-0.13, 0, 0.08, 0, -12, 0] };
class Relief {
  constructor(S) {
    this.S = S;
    this.l = [];
    const free = S.mem.d.facts.freed || 0,
      n = 12 + free;
    for (let i = 0; i < n; i++) {
      const ours = i >= 12,
        k = ours ? i - 12 : i,
        side = i % 2 ? 1 : -1,
        // where he ends: along the edge behind the nine. Those who come home stand in front
        u = ours ? (k - (free - 1) / 2) * 0.95 : side * (0.6 + (k >> 1) * 1.15),
        to = at(u, ours ? 5.7 : 6.9 + (k % 3) * 0.4),
        x = 21 + side * 1.7 + Math.sin(i * 5.3) * 0.5,
        z = ours ? 478 + k * 2.1 : 484 + (k >> 1) * 3.4 + (k % 2) * 1.3,
        a = S.stage.man(x, z, { own: 1, yaw: Math.PI });
      a.slow = 0.94 + (i % 4) * 0.03;
      a.rest = 'idle';
      a.path([[x + Math.sin(i) * 0.6, 462 + (i % 3)], to], 1.45, 'walk');
      a.face(...at(u * 0.4, 0));
      const how = JSON.parse(JSON.stringify(EASY));
      a.idle = () => {
        a.m.pose = a.m.s = ours ? 'stand' : 'idle';
        if (a.m.A) a.m.A.how = how;
      };
      this.l.push(a);
    }
  }
}

// ---- the last picture from the last drone ----
// It lies in the trench and looks up at them. The world goes on, so this moves people itself. script(f) says what happens, as in a beat.
class Last {
  constructor(S, nine, carried) {
    this.S = S;
    this.G = S.G;
    this.nine = nine;
    this.t = 0;
    this.fov = 0.76;
    this.carried = carried;
    this.dark = carried ? 1 : 0;
    this.to = 0;
    const c = this.G.cam,
      [x, z] = at(0.66, -0.66),
      y = floor(S, 0.66, -0.66) + 0.17,
      [lx, lz] = at(0.24, 2.7);
    this.p0 = c.position.clone();
    this.q0 = c.quaternion.clone();
    const o = new T.PerspectiveCamera();
    o.position.set(x, y, z);
    o.up.set(Math.sin(FACE) * 0.02 + 0.035, 1, 0);
    o.lookAt(lx, y + 0.98, lz);
    this.p1 = o.position.clone();
    this.q1 = o.quaternion.clone();
    this.g = this.script();
    this.w = 0;
    S.sky.to(DARK, carried ? 0.1 : 1.6); // the lens gets used to the sky
    this.box = document.createElement('div');
    this.box.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:1';
    document.body.append(this.box);
    S.black = this.box; // close() takes it away
    this.btn = [];
    this.pressed();
    const q = this.G.q;
    q.armed = false;
    q.om.fill(0);
    q.v.fill(0);
    q.w.fill(0);
  }
  *script() {
    const S = this.S,
      N = this.nine,
      said = S.said;
    N.see = [this.p1.x, this.p1.y, this.p1.z];
    if (this.carried) yield 0.7;
    this.to = 0;
    yield 3.2;
    // from here on only the wind and the first birds. The silences are the point of this
    S.snd.music('off');
    yield 2;
    // the relief is up on the edge now, and nobody has turned round
    for (const id of ORDER) {
      const by = CREW[id].by;
      S.say('fr2.en.' + by, { gap: 0.1, stay: 0.8 });
      yield said;
      if (N.has(id)) {
        yield 0.85;
        N.nod(id);
        yield 0.25; // about 1.2 s from the name to the answer
        S.say(id === 'eik' ? 'fr2.en.here' : 'db.present.' + by, { gap: 0.1, stay: 0.7 });
        yield said;
        yield 0.75;
      } else yield 3; // nobody answers
      if (id === 'tinde' && N.pay) N.pay();
    }
    yield 0.9;
    if (N.has('eik')) {
      S.say('db.birds.n' + N.n);
      yield said;
      yield 1.6;
    }
    // Bram is dead: he fell at the end of the night drive, whatever was done. She says his name, waits as long as for the others, and goes on
    S.say('fr2.en.bram', { stay: 0.9 });
    yield said;
    yield 4.2;
    S.say('fr2.en.magpie', { stay: 0.9 });
    yield said;
    // nobody can answer this one for him
    this.pressed();
    let t = 0;
    const ask = this.t;
    yield () => {
      if (this.t - ask > 4 && !t) (t = 1), S.hint('<b>Any button</b>', 1e4);
      return this.pressed();
    };
    S.hint('');
    S.note('answered');
    this.G.ops.radio.click();
    S.snd.music('off');
    yield 0.9;
    this.to = 1;
    yield 1.3;
    if (S.mem.d.facts.bridge) {
      this.house();
      S.sky.to({ ...MORNING, tint: [1, 1, 1] }, 0.1); // and now the sun is up
      this.to = 0;
      yield 5.5;
      this.to = 1;
      yield 2.2;
    } else yield 1;
    // stays black until the report is there
    S.film = S.view = null;
    S.over = true;
  }
  // Her house, across the river. If nobody got over the bridge, somebody has a light on
  house() {
    const S = this.S,
      g = new Geo(),
      x = -262,
      z = 640,
      y = S.stage.h(x, z) - 0.2,
      a = 1.1;
    whiteHouse(g, x, y, z, a);
    S.stage.mesh(g);
    const c = Math.cos(a),
      s = Math.sin(a),
      w = (X, Y, Z) => [x + X * c + Z * s, y + Y, z - X * s + Z * c],
      river = new T.Mesh(new T.PlaneGeometry(420, 26), new T.MeshLambertMaterial({ color: 0x55616b, emissive: 0x141214 }));
    // the river, between her and the camera
    const m = w(0, 0, 44);
    let top = -99;
    for (let i = -12; i <= 12; i++) for (const e of [-10, 0, 10]) top = Math.max(top, S.stage.h(...((p) => [p[0], p[2]])(w(i * 5, 0, 44 + e))));
    river.rotation.order = 'YXZ';
    river.rotation.set(-Math.PI / 2, a, 0);
    river.position.set(m[0], top + 0.1, m[2]);
    S.stage.g.add(river);
    if (S.mem.d.facts.over === 0) this.window = w(1.6, 2.3, 3.5);
    const eye = w(14, 0, 88),
      look = w(-1, 3.4, 0);
    eye[1] = Math.max(top, S.stage.h(eye[0], eye[2])) + 5;
    this.cam = { eye, look };
    this.fov = 0.3;
  }
  update(dt) {
    const S = this.S,
      G = this.G;
    this.t += dt;
    for (let k = 0; k < 9 && this.g; k++) {
      if (typeof this.w === 'number') {
        if ((this.w -= dt) > 0) break;
      } else if (!this.w()) break;
      const r = this.g.next();
      if (r.done) {
        this.g = null;
        break;
      }
      this.w = r.value;
      if (typeof this.w === 'number') break;
    }
    this.dark += clamp(this.to - this.dark, -dt * 1.4, dt * 3);
    this.box.style.opacity = this.dark;
    G.units.update(dt, { active: false, p: G.q.p, v: G.q.v });
    S.stage.update(dt);
    if (this.window) {
      const c = G.cam.position,
        [x, y, z] = this.window,
        d = Math.hypot(x - c.x, y - c.y, z - c.z);
      S.sky.glow.add(x, y, z, 0.62, [2.1, 1.15, 0.4], 0.5);
      S.sky.glow.add(x, y, z, d * 0.02, [0.34, 0.17, 0.05], 0.2);
    }
  }
  shoot(c) {
    if (this.cam) {
      c.position.set(...this.cam.eye);
      c.lookAt(...this.cam.look);
      return true;
    }
    const k = this.carried ? 1 : ease(0, 1.7, this.t),
      // the wind of its own props is gone, and what is left is somebody's breath
      s = 0.0011 * Math.sin(this.t * 0.7);
    c.position.lerpVectors(this.p0, this.p1, k);
    c.quaternion.slerpQuaternions(this.q0, this.q1, k);
    c.rotateX(s);
    return true;
  }
  // any button on the radio, any key that does nothing else
  pressed() {
    const I = this.G.input,
      c = I.cal || {},
      safe = ['arm', 'load', 'pause'].map((k) => (c[k] && c[k].k === 'b' ? c[k].i : -1)),
      b = I.hasRadio ? I.buttons : [],
      was = this.btn;
    this.btn = b.slice();
    return b.some((q, i) => q && !was[i] && !safe.includes(i)) || !!I.yes || Object.keys(I.edge).some((k) => I.edge[k] && !/^(Escape|KeyP|KeyM|KeyF|F\d|Meta|Alt|Control|Shift)/.test(k));
  }
  look() {}
  draw() {}
  end() {
    if (this.S.film !== this) return;
    this.S.film = this.S.view = null;
    this.box.remove();
    this.S.hint('');
    document.querySelector('#hud').classList.remove('cut');
  }
}

const APPROACH = { x: 2, z: 356, yaw: Math.PI - 0.24, v: 9, h: 11 };
export const END = {
  id: 'end',
  name: 'the morning',
  cp: true,
  still: true,
  drones: 1,
  set(S) {
    field(S);
  },
  *run(S) {
    const G = S.G,
      again = S.tries > 0;
    G.left = 1;
    S.safe = true;
    S.hush = true;
    S.tilt = -6; // he looks down at where he is going
    S.wait = false;
    S.launch = APPROACH;
    S.sky.to(BEFORE, again ? 0.1 : 7);
    S.snd.ambience({ birds: 0.8, wind: 0.2, muffle: 0 });
    S.snd.music('dawn');
    G.threats.quiet = 1e9;
    const N = (S.nine = new Nine(S)),
      [mx, mz] = at(0, 0.2),
      my = floor(S, 0, 0.2);
    S.relief = new Relief(S);
    S.goal('Land in the trench');
    S.mark({ x: mx, y: my + 1.2, z: mz, label: 'Land here' });
    // nobody says anything if he breaks it. There is one more, there always is
    S.onLost = () => ((S.mute = true), S.retry());
    if (!again) {
      yield 1.2;
      S.say('fr2.en.road', { gap: 1.2 });
      if (N.has('eik')) S.say('fr2.en.land');
    }
    let on = 0,
      lie = 0,
      told = 0,
      t0 = S.t,
      t1 = S.t;
    yield () => {
      const q = G.q,
        dt = S.t - t1;
      t1 = S.t;
      if (q.dead || G.lost) return (on = lie = 0), false;
      N.see = q.p.slice();
      const [u, n] = inYard(q.p[0], q.p[2]),
        up = q.p[1] - G.world.height(q.p[0], q.p[2]);
      on = Math.abs(u) < 3.7 && n > -1 && n < 3.6 && up < 0.95 && q.speed < 4 ? on + dt : 0;
      // down somewhere near: one of them goes and gets it
      lie = up < 0.45 && q.speed < 0.5 && Math.hypot(u, n) < 40 ? lie + dt : 0;
      if (!told && S.t - t0 > 22) (told = 1), S.hint('Come in slowly over the edge and <b>let it down in front of them</b>', 7);
      return on > 0.15 || lie > 2.6;
    };
    S.note('landed ' + (on > 0.15 ? 'in the trench' : 'beside it'));
    S.onLost = null;
    S.wait = true;
    S.marks = [];
    S.goal('');
    S.hint('');
    const f = new Last(S, N, on <= 0.15);
    S.film = S.view = f;
    document.querySelector('#hud').classList.add('cut');
    yield 1e9;
  },
};
