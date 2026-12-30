// The first half of Last Light: you sit in the back of Bram's pickup, and somebody is after you all the way home.
// Five parts, and each ends when the last of those in it is stopped: PARTS.jordet, pair, bikes, farm, heavy. The parts of tur.js call them.
// The pickup follows a curve. A hunter is steered like a car, after the pickup, and does what the one behind the wheel can see: he weaves,
// brakes for the banks, keeps off the trees, turns away when he hears the drone. Nothing here is drawn by lot in a way that decides who wins:
// how long the pickup lasts is the same every time (NUM), and stops for as long as they are busy with the drone.
import * as T from 'three';
import { Rider } from './canopy.js';
import { clamp, Geo } from '../util.js';
import { Driver, rr, R, lamps, far } from './stage.js';
import { Bed } from './bed.js';
import { JeepFront, closeShapes } from './closeup.js';
import { poles } from './sets.js';

export const START = [[-850, 1060], [-780, 1056], [-700, 1050], [-630, 1045], [-560, 1042.6], [-500, 1040], [-430, 1040], [-360, 1046], [-300, 1058], [-240, 1074], [-170, 1088], [-104, 1096], [-48, 1101], [2, 1104], [66, 1081], [103, 1065.3], [140, 1049.6], [166, 1038.4], [184, 1029], [204, 1018]],
  // round the house and the field east of it. He does not lead them home
  LOOP = [[215, 1006], [236, 1000], [270, 1004], [305, 1020], [335, 1048], [345, 1085], [328, 1120], [290, 1140], [250, 1134], [222, 1112], [208, 1085], [206, 1062], [207, 1046], [209, 1026]],
  TRACK = [...START, ...LOOP, ...LOOP, ...LOOP.slice(0, -1)];
// Low, Normal, High
export const NUM = {
  jordet: { at: 0, life: [38, 29, 24], gap: [62, 9], dodge: [2.5, 4, 5], drones: [6, 5, 5] },
  pair: { at: 430, first: [7, 5, 4.6], every: [12, 6.8, 6], life: [90, 31, 27], dodge: [2.5, 4.3, 5], drones: [6, 5, 5] },
  bikes: { at: 500, first: [6, 3.5, 3], rest: [6, 4, 3.4], hit: [0.2, 0.34, 0.38], dodge: [1, 1.8, 2.4], drones: [7, 6, 5] },
  farm: { at: 850, life: [34, 19, 17], dodge: [2, 4.2, 4.8], drones: [6, 5, 4] },
  heavy: { at: 1120, first: [5, 4.2, 4], every: [7, 3.7, 3.3], dodge: [1, 2.3, 2.8], drones: [6, 5, 4] },
};
export const lv = (S) => (S.G.set.danger > 1 ? 2 : S.G.set.danger > 0.6 ? 1 : 0),
  num = (S, a) => (Array.isArray(a) && a.length === 3 ? a[lv(S)] : a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  V = new T.Vector3(),
  BANKS = [300, 610, 850], // metres along the track: low banks of earth between the fields
  BANK = [0.42, 1.5]; // how high, and half as wide
// where there is only so much room to the sides: from, to (metres along the track), right, left
const NARROW = [[268, 312, -2.4, 2.6], [664, 706, -8, 8], [962, 990, 16, 28], [990, 1040, 14.5, 18]];

// The track, metre by metre
export class Way {
  constructor(d) {
    this.len = d.len;
    this.p = [];
    for (let i = 0; i <= d.len; i++) {
      const u = Math.min(1, i / d.len);
      d.c.getPointAt(u, V);
      const e = [V.x, V.z];
      d.c.getTangentAt(Math.min(u, 0.9999), V);
      this.p.push([...e, V.x, V.z]);
    }
  }
  // l metres to the left of it
  at(s, l = 0) {
    const i = clamp(s, 0, this.p.length - 1.001),
      a = this.p[i | 0],
      b = this.p[(i | 0) + 1],
      k = i % 1,
      m = a.map((v, j) => v + (b[j] - v) * k),
      back = Math.min(0, s); // before the start it goes straight on backwards
    return [m[0] + m[3] * l + m[2] * back, m[1] - m[2] * l + m[3] * back, Math.atan2(m[2], m[3])];
  }
  near(x, z, s) {
    if (s < 1) return Math.min(1.01, (x - this.p[0][0]) * this.p[0][2] + (z - this.p[0][1]) * this.p[0][3]);
    let b = 1e9,
      n = s;
    for (let i = Math.max(0, (s | 0) - 5); i < Math.min(this.p.length, s + 6); i++) {
      const e = (this.p[i][0] - x) ** 2 + (this.p[i][1] - z) ** 2;
      if (e < b) (b = e), (n = i);
    }
    const p = this.p[n];
    return n + (x - p[0]) * p[2] + (z - p[1]) * p[3];
  }
  side(x, z, s) {
    const p = this.p[clamp(Math.round(s), 0, this.p.length - 1)];
    return (x - p[0]) * p[3] - (z - p[1]) * p[2];
  }
}

// ---- one who is after us ----
// o: gap(h) metres behind the pickup, side(h) metres to the left of the track, at, lat: where he begins. dodge: metres. top: m/s
class Hunter extends Driver {
  constructor(S, v, o) {
    super(S.stage, v, null, { bounce: 1.3, flip: o.side0 < 0 ? 1 : -1, ...o });
    S.stage.drivers.push(this);
    this.S = S;
    this.s = S.pd.at - o.from[0];
    const p = S.way.at(this.s, o.from[1]);
    [v.x, v.z] = p;
    v.yaw = p[2] - clamp(o.from[1] / 60, -0.7, 0.7);
    this.len = R() * 9; // only so that two of them do not shake alike
    this.sp = 17;
    this.d = 0; // how far he has pulled aside
    this.want1 = 0;
    this.ear = this.cool = this.scare = this.fear = 0;
    this.ph = R() * 6;
    this.floor = (x, z) => ground(S, x, z);
    this.up = true;
    v.y = undefined;
    v.place();
  }
  route() {
    return this;
  }
  move(dt) {
    const v = this.v,
      S = this.S;
    if (!this.up) return;
    if (this.wreck || !v.alive) return super.move(dt);
    if (!dt || this.st.held) return;
    if (this.hold && this.hold()) return void ((this.sp = 0), v.place());
    const W = S.way,
      q = S.G.q,
      T0 = S.t;
    this.s = W.near(v.x, v.z, this.s);
    this.listen(dt, q);
    // where he wants to be
    let side = this.side(this) + Math.sin(T0 * 0.9 + this.ph) * this.weave + this.d,
      top = this.top || 27;
    const to = this.s + 8 + this.sp * 0.42;
    for (const [a, b, l, r] of NARROW) if (to > a && this.s < b) side = clamp(side, this.wide ? l + 0.6 : l, r);
    if (this.keep) side = this.keep(side);
    // a pole in the way
    for (const p of S.poles || []) {
      const e = W.near(p.x, p.z, clamp(this.s + 10, 1, W.len));
      if (Math.abs(e - this.s - 10) > 12) continue;
      const l = W.side(p.x, p.z, e);
      if (Math.abs(l) < 30 && Math.abs(side - l) < 2.4) side = l + (side > l ? 2.4 : -2.4);
    }
    const g = this.gap(this),
      err = S.pd.at - g - this.s;
    let w = clamp(S.pd.sp + err * 0.75, 3, top);
    // he sees the bank late, and brakes
    for (const b of BANKS) if (b - this.s > -1 && b - this.s < 13) w = Math.min(w, this.heavy ? 14 : 10.5);
    if (this.fear > 0) w = Math.min(w, S.pd.sp * 0.62);
    if (v.hp < v.d.hp * 0.99) w = Math.min(w, S.pd.sp * 0.97);
    if (this.hard > 0) (w = Math.min(w, 5.5)), (this.hard -= dt);
    const a = clamp(w - this.sp, (this.hard > 0 ? -13 : -8) * dt, (this.push || 6.5) * dt);
    this.sp = Math.max(0, this.sp + a);
    this.dip += ((a / dt) * -0.011 - this.dip) * Math.min(1, dt * 6);
    const t = W.at(to, side),
      e = wrap(Math.atan2(t[0] - v.x, t[1] - v.z) - v.yaw),
      m = clamp((this.grip || 11) / Math.max(5, this.sp), 0, 1.5);
    this.tr = (this.tr || 0) + (clamp(e * 3.4, -m, m) - (this.tr || 0)) * Math.min(1, dt * 9);
    v.yaw += this.tr * dt;
    v.x += Math.sin(v.yaw) * this.sp * dt;
    v.z += Math.cos(v.yaw) * this.sp * dt;
    this.lean += (clamp(this.tr * this.sp * 0.013, -0.17, 0.17) - this.lean) * Math.min(1, dt * 5);
    v.place();
    this.lights ? this.lights() : lamps(S, v);
    this.dusty(dt);
    // grass and earth fly when he throws it round
    if (Math.abs(this.tr * this.sp) > 7 && R() < dt * 40) this.st.dust(v.x - Math.sin(v.yaw) * 1.6, v.z - Math.cos(v.yaw) * 1.6, 1, 0.55);
  }
  // He hears it when it comes close, and looks up. Then he throws the wheel over, or brakes. Not at once, and not twice in a row
  listen(dt, q) {
    const v = this.v,
      S = this.S;
    this.cool -= dt;
    this.fear = Math.max(0, this.fear - dt);
    this.scare = Math.max(0, this.scare - dt);
    if (this.cool < (this.quick ? 0.5 : 1.1)) this.want1 = 0;
    this.d += (this.want1 - this.d) * Math.min(1, dt * 3.4);
    if (q.dead || S.failed || S.G.ops.launch.ride) return void (this.close = null);
    const x = v.x - q.p[0],
      y = v.y + 1 - q.p[1],
      z = v.z - q.p[2],
      d = Math.hypot(x, y, z),
      c = d > 0.1 ? (x * (q.v[0] - Math.sin(v.yaw) * this.sp) + y * q.v[1] + z * (q.v[2] - Math.cos(v.yaw) * this.sp)) / d : 0; // m/s towards him
    const near = c > 5 && d < 70 && (d < 26 || d / c < 1.75);
    if (near) this.ear += dt;
    else if (d > 50) this.ear = 0;
    // the first ones that come at him get all he has: he throws it far out, then he stands on the brake, and it goes past
    if (this.shy > 0 && this.cool <= 0 && c > 5 && d < 48 && d > 6 && d / c < 1.9 && this.ear > 0.2) {
      this.shy--;
      this.hard = this.shy ? 0 : 0.9;
      this.cool = this.shy ? 1.7 : 2.4;
      const e = Math.sin(Math.atan2(-x, -z) - v.yaw);
      this.want1 = (e > 0 ? -1 : 1) * (this.shy ? 7 : 5);
      this.st.dust(v.x, v.z, 9, 0.8);
      S.snd.skid && S.snd.skid(v.x, v.y, v.z);
      return S.note('dodge hard');
    }
    if (near && this.ear > (this.slow || 0.3) && this.cool <= 0 && d > 7) {
      this.cool = this.quick ? rr(1.5, 1.9) : rr(2.3, 3);
      this.turns = (this.turns || 0) + 1;
      // away from the side it comes from. Every third time he stands on the brake
      const from = Math.sin(Math.atan2(-x, -z) - v.yaw);
      this.want1 = (Math.abs(from) > 0.2 ? -Math.sign(from) : this.turns % 2 ? 1 : -1) * this.dodge;
      if (this.turns % 3 === 0) this.fear = 0.8;
      S.note('dodge');
    }
    // so close that he felt it
    const n = this.close;
    this.close = d;
    if (n !== null && n !== undefined && n < 4.2 && d > n && !this.felt) {
      this.felt = S.G.sent;
      this.frighten(2.2);
      S.note('near miss');
    }
    if (d > 12) this.felt = 0;
  }
  frighten(t) {
    const v = this.v;
    this.scare = Math.max(this.scare, t);
    this.fear = Math.max(this.fear, t * 0.6);
    this.want1 = (R() < 0.5 ? -1 : 1) * 3;
    this.cool = Math.max(this.cool, 2.2);
    this.st.dust(v.x, v.z, 7, 0.7);
    this.S.snd.skid && this.S.snd.skid(v.x, v.y, v.z);
    this.S.snd.noise(v.x, v.y, v.z, 900, 420, 0.7, 0.6, 'bandpass', 2.5, 90);
  }
}
const ground = (S, x, z) => {
  let h = S.G.world.height(x, z);
  for (const b of S.banks || []) {
    const e = Math.abs((x - b.x) * b.tx + (z - b.z) * b.tz);
    if (e < BANK[1] && Math.abs((x - b.x) * b.tz - (z - b.z) * b.tx) < b.w) h += BANK[0] * (0.5 + 0.5 * Math.cos((e / BANK[1]) * Math.PI));
  }
  return h;
};
// a low bank with grass on it, across the way
function bank(S, s, w = 46) {
  const [x, z, a] = S.way.at(s),
    b = { x, z, tx: Math.sin(a), tz: Math.cos(a), w };
  (S.banks = S.banks || []).push(b);
  const P = [],
    C = [],
    N = 9,
    v = (i, j) => {
      const l = -w + i * 2,
        e = ((j / N) * 2 - 1) * (BANK[1] + 0.25),
        X = x + b.tz * l + b.tx * e,
        Z = z - b.tx * l + b.tz * e,
        u = clamp(1 - Math.abs(e) / BANK[1], 0, 1),
        k = Math.sin(i * 7.7 + j * 3.1) * 0.5 + 0.5;
      return [X, ground(S, X, Z) + (u ? 0.03 + 0.05 * k * u : -0.12), Z, [0.13 + 0.05 * k, 0.12 + 0.035 * k + 0.05 * u, 0.06 + 0.02 * k]];
    };
  for (let i = 0; i < w; i++)
    for (let j = 0; j < N; j++) {
      const q = [v(i, j), v(i, j + 1), v(i + 1, j + 1), v(i + 1, j)];
      for (const k of [0, 1, 2, 0, 2, 3]) P.push(q[k][0], q[k][1], q[k][2]), C.push(...q[k][3]);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  g.computeVertexNormals();
  if (g.attributes.normal.getY(4) < 0) {
    for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) [P[i + k], P[i + 3 + k]] = [P[i + 3 + k], P[i + k]];
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
  }
  S.stage.mesh(g, null, { shadow: false, mat: S.wet?.ground });
}

// a long ridge of earth beside the track, higher than a jeep. l: metres to the left of the track
function ridge(S, a, b, l) {
  const P = [],
    C = [],
    H = 2.7,
    W = 2.3,
    N = 8,
    n = Math.round((b - a) / 1.6),
    v = (i, j) => {
      const u = i / n,
        k = Math.sin(i * 5.3 + j * 2.9) * 0.5 + 0.5,
        e = (j / N) * 2 - 1,
        [x, z] = S.way.at(a + (b - a) * u, l + e * W),
        h = H * Math.min(1, Math.sin(Math.PI * u) * 2.2) * (1 - e * e) ** 0.7 * (0.88 + 0.12 * k);
      return [x, S.stage.h(x, z) - 0.1 + h, z, S.wet ? [0.085 + 0.05 * k, 0.076 + 0.042 * k, 0.056 + 0.03 * k] : [0.11 + 0.05 * k, 0.1 + 0.03 * k + 0.05 * (1 - e * e), 0.055 + 0.02 * k]];
    };
  for (let i = 0; i < n; i++)
    for (let j = 0; j < N; j++) {
      const q = [v(i, j), v(i, j + 1), v(i + 1, j + 1), v(i + 1, j)];
      for (const k of [0, 2, 1, 0, 3, 2]) P.push(q[k][0], q[k][1], q[k][2]), C.push(...q[k][3]);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  const up = () => (g.setAttribute('position', new T.Float32BufferAttribute(P, 3)), g.computeVertexNormals(), g.attributes.normal.getY(9 * N + 3) > 0);
  if (!up()) {
    for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) [P[i + k], P[i + 3 + k]] = [P[i + 3 + k], P[i + k]];
    up();
  }
  S.stage.mesh(g, null, { shadow: false, mat: S.wet?.ground });
  for (let e = a + 2.5; e < b - 1; e += 3) {
    const [x, z, y] = S.way.at(e, l);
    S.stage.solid(x, S.stage.h(x, z) - 0.2, z, 3.4, 1.4, 3.2, y);
    S.stage.solid(x, S.stage.h(x, z) + 1.2, z, 1.7, 1.25, 3.2, y);
  }
}
export const RIDGE = [78, 150, 6.2]; // the first jeep drives behind it, and cannot be hit from the front there

// What comes in the middle of the chase: made once, kept, and drawn once before take-off (stock), so that none of it is a new shape in flight
const HOLES = [
  // holes with bare metal round them, and glass that has gone white
  [[0.6, 1.44, -2.55], [-0.35, 1.22, -2.55], [0.1, 1.38, -2.55], [0.45, 1.5, -0.7], [-0.4, 1.42, -0.71], [0.05, 1.32, -0.72]],
  [[0.905, 1.1, -1.9], [-0.905, 0.95, -1.05], [0.905, 1.0, 1.0], [-0.62, 1.3, -0.73], [0.62, 1.5, -0.7], [-0.75, 1.3, -2.55]],
  [[-0.905, 1.0, 1.0], [0.965, 0.8, 0.5], [0.3, 1.1, -2.55], [-0.905, 1.12, -2.1], [-0.15, 1.05, -2.55]],
];
const hole = (n) => () => {
    const g = new Geo().at(0, 0, 0);
    for (const [x, y, z] of HOLES[n]) {
      const w = Math.abs(x) > 0.9 ? 0.02 : 0.08,
        d = Math.abs(x) > 0.9 ? 0.08 : 0.02;
      g.box(x, y, z, w, 0.07, d, '#8f8c80').box(x, y, z, w + 0.012 - (w > 0.05 ? 0.035 : 0), 0.045, d + 0.012 - (d > 0.05 ? 0.035 : 0), '#0d0d0c');
    }
    if (!n) g.box(0, 1.37, -0.725, 1.24, 0.33, 0.02, '#c9d2d0'); // the window behind his head
    return g;
  },
  MAKE = {
    tube: () => new Geo().at(0, 0, 0).cyl(0.24, 2.52, -0.35, 0.062, 1.25, '#4b5138', 10, 'z').cyl(0.24, 2.52, 0.36, 0.085, 0.3, '#5e6446', 10, 'z').cyl(0.24, 2.52, 0.58, 0.045, 0.2, '#3a3e2c', 8, 'z').cyl(0.24, 2.52, -1.02, 0.09, 0.14, '#33372a', 10, 'z').box(0.24, 2.4, -0.1, 0.04, 0.2, 0.06, '#26271f'),
    gun: () => new Geo().at(0, 0, 0).cyl(0, 1.75, -0.2, 0.05, 1.05, '#2f3129', 8).box(0, 2.34, -0.2, 0.16, 0.18, 0.55, '#2b2d26').cyl(0, 2.38, 0.5, 0.028, 0.95, '#1d1e1a', 8, 'z').box(0, 2.42, -0.02, 0.95, 0.62, 0.03, '#4d523c').box(0.2, 2.24, -0.2, 0.2, 0.2, 0.3, '#4a4a33'),
    bag: () => new Geo().at(0, 0, 0).box(0, 0, 0, 0.34, 0.16, 0.26, '#5c5138').box(0, 0.09, 0, 0.36, 0.03, 0.05, '#2c2a22').box(0, 0, 0.02, 0.06, 0.19, 0.28, '#2c2a22'),
    hole0: hole(0),
    hole1: hole(1),
    hole2: hole(2),
  },
  kept = {},
  shape = (k) => (kept[k] ||= Object.assign(MAKE[k]().build(), { keep: true }));
// one of each, never seen: warm.js finds them. The vehicles themselves are said to S.U.ready() in ours(), and the near front of the old jeep is not drawn
export function stock(S) {
  const o = new T.Group();
  for (const g of [...Object.keys(MAKE).map(shape), closeShapes()[1]]) o.add(new T.Mesh(g, S.stage.loc));
  o.visible = false;
  S.stage.g.add(o);
}

// ---- the pickup we sit in ----
// o: another road than the way home in Last Light (nightdrive.js): {track, narrow, banks: []}, and no ridge and no poles
export function ours(S, at, o = {}) {
  const s = S.stage,
    p = (S.pick = S.U.vehicle('pickup', ...(o.track || TRACK)[0], 1.57, { open: 1 }));
  p.own = 1;
  for (const t of ['moto', 'truck', 'ifv']) S.U.ready(t, t === 'truck'); // those who come later
  // a drone that goes off beside us takes some of it, and one that hits us takes all
  p.damage = (n) => {
    const own = () => S.fail('own', { at: p, cam: bedcam(S) });
    if (n > 34) own();
    else {
      S.aside('ll.wasme', 12);
      if (n > 8 && !S.harm.safe) S.harm.k + (n - 8) / 110 >= 1 ? own() : hurt(S, (n - 8) / 110, null);
    }
    return false;
  };
  S.harm = harm(S, p);
  S.pace = 16.5;
  S.swerve = S.jolt = 0;
  S.hunters = [];
  S.banks = [];
  S.pd = s.drive(p, o.track || TRACK, { sp: 16.5, want: () => S.pace, acc: 5, bounce: 1.25 });
  S.pd.floor = (x, z) => ground(S, x, z);
  S.way = new Way(S.pd);
  if (!o.track) for (const b of BANKS) bank(S, b);
  if (!o.track) ridge(S, ...RIDGE);
  S.pd.at = at;
  const set = p.place;
  let l = 0;
  p.place = () => {
    // he throws it about, and a tire that burns pulls him to the side. Not in the barn, and not between the trees
    const c = (o.narrow || NARROW).reduce((k, n) => Math.min(k, clamp(Math.max(n[0] - S.pd.at, S.pd.at - n[1]) / 14, 0, 1)), 1),
      w = (S.swerve + Math.sin(S.t * 0.8) * 1.2 + Math.sin(S.t * 2.1) * S.harm.sway * 1.3) * c;
    const d = (w - l) * 0.06;
    l += d;
    p.x += Math.cos(p.yaw) * l;
    p.z -= Math.sin(p.yaw) * l;
    p.yaw += clamp(d * 3.2, -0.3, 0.3) + S.jolt * 0.05 * Math.sin(S.t * 31);
    set();
    S.jolt *= 0.94;
  };
  S.pd.move(0);
  S.bed = new Bed(S);
  // the way home, the link and the distance are measured from where he sits
  S.G.base = { x: p.x, z: p.z, yaw: 0 };
  s.moves.push((dt) => {
    if (S.pick !== p || !S.riding) return S.pick !== p;
    if (S.G.ops.launch.ride || S.G.ops.launch.t < 1) S.bed.me.m.hide = !!S.view || S.ahead; // he bends down when it goes over his head
    else if (!S.failed) S.bed.me.m.hide = !!S.view;
    if (S.beat.id === 'bikes') S.pd.du -= dt * S.pd.sp * 0.65; // thin dust, or it hides them
    if (S.view || S.G.ops.launch.ride) S.pd.du = -4; // nothing between his eyes and those behind
    S.G.base = { ...S.G.base, x: p.x, z: p.z }; // a new one: this may be the place in the mission itself, which must stay
    return false;
  });
  S.riding = true;
  S.come = null;
  S.gate = null;
  S.ahead = false;
  S.G.m.live = 6;
  S.launch = () => {
    if (S.come) S.come();
    if (S.gate && S.pd.at > 974) S.gate.off = true; // too close to line up for the door: this one is free to go round
    S.ahead = S.gate && !S.gate.off; // it follows us: nose forward, up and over the cab
    S.bed.next((S.nr = ((S.nr || 0) % 8) + 1)); // eight of them in the back, and the next box after that
    return S.bed.launch(() => first(S));
  };
  if (!o.track) S.poles = poles(s, [[-128, 1083], [-88, 1087], [-47, 1090.5], [-8, 1092], [34, 1082], [70, 1068]]);
}
const alive = (S) => S.hunters.filter((h) => h.v.alive);
const first = (S) => {
  const l = alive(S);
  return l.length ? l[0].v : null;
};
export const bedcam = (S, u) => {
  const p = S.pick;
  if (S.bed) S.bed.me.m.hide = true; // it stands where his head is
  return { on: p, offset: [0.12, 2.25, -0.5], look: () => (u && u.alive ? [u.x, u.y + 1.35, u.z] : [p.x - Math.sin(p.yaw) * 12, p.y + 0.6, p.z - Math.cos(p.yaw) * 12]), shake: 0.06, fov: 0.62 };
};
// It takes k of what it can stand, 0 to 1. by: the hunter
export function hurt(S, k, by) {
  const h = S.harm;
  if (S.failed || S.over || h.safe) return;
  h.k += k;
  const say = h.lines || ['ll.glass', 'll.smoking', 'll.tire'];
  if (h.k > 0.26 && h.n < 1) h.to(1), S.say(say[0], { old: 3 });
  if (h.k > 0.52 && h.n < 2) h.to(2), S.say(say[1], { old: 3 });
  if (h.k > 0.76 && h.n < 3) h.to(3), S.say(say[2], { old: 3, now: 1 });
  if (h.k >= 1) lost(S, by);
}
// It goes, and we with it. The picture is from the camera on the bed
function lost(S, by) {
  const p = S.pick,
    u = by.v,
    G = S.G;
  S.pace = 10.5;
  S.pd.du = -1e9; // no dust between the camera and him
  by.last = true;
  S.fail(by.why, {
    at: p,
    live() {
      if (R() < 0.25) G.fx.emit(p.x - Math.sin(p.yaw) * 2.4 + rr(-0.8, 0.8), p.y + 1.2, p.z - Math.cos(p.yaw) * 2.4 + rr(-0.8, 0.8), rr(-1, 1), rr(1, 3), rr(-1, 1), 0.05, 0.05, rr(0.3, 0.7), [0.2, 0.16, 0.1], [0.2, 0.16, 0.1], 1, { g: 9, wind: 0 });
    },
    cam: bedcam(S, u),
  });
}
// The clock of one who fires all the time: the pickup lasts `life` seconds with him close
const wear = (S, h, life, from = 0) => {
  let t = 0;
  S.stage.moves.push((dt) => {
    if (!h.v.alive || S.failed) return true;
    if (h.scare > 0 || !S.fighting) return false;
    if ((t += dt) > from) hurt(S, dt / (life - from), h);
    return false;
  });
};

// ---- those who come ----
function jeep(S, o) {
  const v = S.U.vehicle('uaz', -900, 1060, 0),
    h = new Hunter(S, v, { weave: 1.6, ...o });
  h.why = o.why || 'jeep';
  h.man = S.stage.man(v.x, v.z, {});
  h.man.ride(v, 0, 0.95, -0.7, 'idle');
  if (!o.tube) {
    h.front = new JeepFront(S, v, h.man);
    h.front.g.remove(h.front.body); // the jeep itself holds up close now. The man behind the gun stays
  }
  S.hunters.push(h);
  return h;
}
// He fires at the pickup in bursts, and looks round for the drone now and then
function* gunner(S, h, o = {}) {
  const s = S.stage,
    m = h.man.m,
    v = h.v;
  let n = 0,
    turn = S.t + (o.turn || 6);
  yield o.wait || 0.4;
  while (h.man.alive && v.alive && S.pick.alive) {
    const p = S.pick,
      lens = S.failed && h.last,
      w = lens ? 0.55 : 1.3,
      q = S.G.q,
      on = h.man.on;
    if (!on) return;
    if (S.failed && !h.last) return;
    if (!S.failed && S.t > turn && !q.dead && !S.G.ops.launch.ride && S.G.flown > 1 && Math.hypot(q.p[0] - m.x, q.p[2] - m.z) < 70) {
      on.pose = 'aim';
      on.reach = 75;
      yield [() => S.failed, 2.2];
      turn = S.t + (o.rest || 2.6);
      continue;
    }
    on.pose = 'kneel';
    on.yaw = Math.atan2(p.x - m.x, p.z - m.z) - v.yaw;
    if (h.scare > 0 && !lens) {
      yield 0.2;
      continue;
    }
    m.tgt = { x: p.x, y: p.y, z: p.z };
    m.burst++;
    const y = p.y + (lens ? 2.1 : 1.1),
      c = h.front && h.front.g.visible ? h.front.fire() : null,
      a = on.yaw + v.yaw,
      f = c || [m.x + Math.sin(a) * 0.9, m.y + 1.5, m.z + Math.cos(a) * 0.9];
    s.shot(...f, p.x + rr(-w, w), y + rr(-w, w) * 0.6, p.z + rr(-w, w), 0);
    s.flash(...f, c && !h.men ? 0.24 : lens ? 0.55 : 0.32);
    if (R() < (lens ? 0.5 : S.view ? 0.5 : 0.14 + 0.3 * S.harm.k)) ping(S, S.view ? 3 : lens ? 9 : 4);
    yield ++n % (lens ? 9 : 5) ? (lens ? 0.075 : 0.1) : lens ? 0.16 : rr(0.35, 0.8);
  }
}
// a round in the bodywork
export function ping(S, n = 4) {
  const p = S.pick,
    a = Math.sin(p.yaw),
    b = Math.cos(p.yaw),
    x = rr(-0.9, 0.9),
    at = [p.x - a * 2.6 + b * x, p.y + rr(0.8, 1.5), p.z - b * 2.6 - a * x];
  S.G.threats.fx.sparks(...at, n);
  if (R() < 0.6) S.snd.noise(...at, rr(2600, 4200), rr(1100, 1900), 0.09, 0.5, 'bandpass', 5, 60);
}
// A rocket from the shoulder of the man in the jeep: a small fire and a white trail. hit: how much it takes, 0 is beside us
function rocket(S, h, hit) {
  const G = S.G,
    s = S.stage,
    v = h.v,
    p = S.pick,
    a = v.yaw,
    q = [v.x + Math.sin(a) * 0.9, v.y + 2.55, v.z + Math.cos(a) * 0.9],
    side = hit ? 0 : rr(0, 1) < 0.5 ? -1 : 1,
    D0 = Math.hypot(p.x - q[0], p.z - q[2]) || 1;
  let t = 0,
    sp = 30;
  for (let i = 0; i < 16; i++) G.fx.emit(q[0] - Math.sin(a), q[1], q[2] - Math.cos(a), -Math.sin(a) * rr(4, 12) + rr(-1, 1), rr(-0.5, 1.5), -Math.cos(a) * rr(4, 12) + rr(-1, 1), 0.3, rr(1.4, 2.6), rr(0.8, 1.8), [0.62, 0.58, 0.52], [0.4, 0.37, 0.34], 0.55, { drag: 2.4, wind: 0.8 });
  s.flash(q[0], q[1], q[2], 1.1);
  S.snd.noise(...q, 700, 240, 0.9, 1.1, 'lowpass', 0.8, 260);
  S.note('rocket');
  s.moves.push((dt) => {
    t += dt;
    sp = Math.min(62, sp + 60 * dt);
    const y = Math.sin(p.yaw),
      z = Math.cos(p.yaw),
      to = hit ? [p.x - y * 1.9, p.y + 1.1, p.z - z * 1.9] : [p.x + y * 7 + z * side * 5.5, 0, p.z + z * 7 - y * side * 5.5];
    if (!hit) to[1] = s.h(to[0], to[2]);
    const d = [to[0] - q[0], to[1] - q[1], to[2] - q[2]],
      D = Math.hypot(...d),
      m = Math.min(D, sp * dt);
    for (let i = 0; i < 3; i++) q[i] += (d[i] / (D || 1)) * m;
    // it wanders a little on the way
    const k = Math.sin(t * 23) * 0.5 * clamp(D / D0, 0, 1);
    const X = q[0] + z * k * 0.6,
      Y = q[1] + Math.cos(t * 19) * 0.3 * clamp(D / D0, 0, 1),
      Z = q[2] - y * k * 0.6;
    S.sky.glow.add(X, Y, Z, 0.5, [7, 4.4, 1.8], 0.7);
    G.fx.emit(X, Y, Z, rr(-0.4, 0.4), rr(0, 0.6), rr(-0.4, 0.4), 0.16, rr(0.7, 1.2), rr(1.3, 2.4), [0.7, 0.66, 0.6], [0.45, 0.42, 0.4], 0.5, { drag: 1.5, wind: 0.9 });
    if (D > sp * dt + 0.3 && t < 6) return false;
    G.fx.blast(q[0], q[1] + 0.3, q[2], hit ? 0.62 : 0.75);
    S.jolt = hit ? 3.4 : 1.6;
    if (hit && !S.failed) {
      ping(S, 26);
      hurt(S, hit, h);
    }
    return true;
  });
}

// ---- the parts ----
const mark = (S, label) =>
  S.mark(
    ...S.hunters.map((h, i) => () => h.v.alive && { u: h.v, label: Array.isArray(label) ? label[i] : label, side: first(S) === h.v ? 0 : 1, kind: 'goal' }),
    { u: S.pick, label: 'Your truck', own: true, side: 1, edge: 1 },
  );
// The pickup drives as fast as it can stand to, and no further than the part may take: end is metres along the track
const drive = (S, end, sec) => {
  const t0 = S.t;
  S.pace = 16;
  S.stage.moves.push(() => {
    if (S.failed || S.leg !== end) return true;
    const left = Math.max(1.5, sec - (S.t - t0));
    S.pace = clamp((end - S.pd.at) / left, 12.5, 17) * (S.harm.n > 2 ? 0.88 : 1);
    if (S.gate && !S.gate.off && S.pd.at < 1050) S.pace = 20; // well ahead of the drone, so that they do not meet in the door
    return false;
  });
  S.leg = end;
};
const all = (S) => () => !alive(S).length;
// after a part: what they were is counted, and the damage goes with us
function done(S, few) {
  S.G.m.live = 6;
  for (const h of S.hunters) h.v.old = true;
  if (!few) S.m.down = (S.m.down || 0) + S.hunters.length;
  S.m.harm = S.harm.n;
  S.hunters = [];
  S.fighting = false;
  S.harm.k = [0, 0.08, 0.16, 0.24][S.harm.n];
}
// The next ones come when the next drone gets its picture, and not while he still looks at the last hit. That is also when the pickup is
// put where this part begins, with static over the picture: so a part is the same whether he comes from the one before or from the checkpoint
function* ready(S, id, who) {
  S.G.left = num(S, NUM[id].drones);
  S.hunters = [];
  S.fighting = false;
  S.come = () => {
    S.come = null;
    S.pd.at = NUM[id].at;
    S.pd.sp = S.pace = 16;
    S.pick.y = undefined;
    S.pd.move(0);
    S.G.base = { ...S.G.base, x: S.pick.x, z: S.pick.z };
    who();
  };
  if (!S.G.q.dead && S.G.ops.launch.ride) S.come();
  yield () => !S.come;
}
const place = (S, id) => {
  ours(S, NUM[id].at);
  S.harm.to(S.m.harm || 0, true);
  S.harm.k = [0, 0.08, 0.16, 0.24][S.harm.n];
};
const up = (S) => () => !S.G.ops.launch.ride && !S.G.q.dead && S.G.ops.launch.t > 0.05;

export const PARTS = {
  // One, straight behind. He comes closer all the time, and at the end he is so close that he rams us
  jordet: {
    set(S) {
      place(S, 'jordet');
      one(S);
      S.bed.start = S.tries ? null : { spin: 0, t: 0 };
    },
    *run(S) {
      const N = NUM.jordet,
        h = S.hunters[0],
        G = S.G;
      G.left = num(S, N.drones);
      S.fighting = false;
      S.pace = 17;
      S.go(gunner(S, h, { wait: 0.3, turn: 13 }));
      S.go(shells(S));
      if (S.bed.start) {
        S.place('Last Light', 'Evening, day eleven. The fields west of the farm.');
        const cut = S.handed; // a film that ended with the goggles on and the first line said has set this, just before S.begin()
        S.handed = 0;
        if (!cut) S.say('ll.up', { now: 1 });
        yield* S.bed.intro(cut);
        S.say('ll.picture', { old: 3 });
      } else yield up(S);
      S.goal('Stop the jeep behind you');
      mark(S, 'Jeep');
      h.t0 = S.t;
      S.fighting = true;
      wear(S, h, num(S, N.life), 3);
      drive(S, 420, 27);
      S.go(ram(S, h));
      yield all(S);
      done(S);
      S.goal('');
      yield 0.5;
      return 'pair';
    },
  },
  // Two. The one on the right makes all the noise. The one on the left has a launcher, and that is what takes the truck
  pair: {
    set(S) {
      place(S, 'pair');
    },
    *run(S) {
      const N = NUM.pair,
        d = num(S, N.dodge);
      let r, l;
      yield* ready(S, 'pair', () => {
        r = jeep(S, { from: [56, -12], side0: -1, side: () => -8, gap: () => (S.failed ? 7 : 17 - 14 * clamp(S.harm.k * 1.6, 0, 1)), dodge: d, why: 'rifle' });
        l = jeep(S, { from: [66, 14], side0: 1, side: () => 9, gap: () => (S.failed ? 9 : 25), dodge: d, why: 'rocket', tube: 1 });
        S.hunters = [l, r];
        tube(S, l);
      });
      S.go(gunner(S, r, { wait: 0.5, turn: 9 }));
      S.goal('Stop both jeeps');
      mark(S, ['Launcher', 'Jeep']);
      S.say('ll.two', { now: 1 });
      drive(S, 890, 32);
      yield [up(S), 4];
      S.fighting = true;
      wear(S, r, num(S, N.life), 4);
      S.go(launcher(S, l));
      yield all(S);
      done(S);
      S.goal('');
      yield 0.5;
      return 'bikes';
    },
  },
  // Two motorcycles, one on each side, right up to the bed. They throw a charge into it, fall back, and come again
  bikes: {
    set(S) {
      place(S, 'bikes');
    },
    *run(S) {
      const N = NUM.bikes;
      let l;
      yield* ready(S, 'bikes', () => (l = [1, -1].map((e, i) => new Moto(S, e, { from: [44 + i * 9, e * 9], dodge: num(S, N.dodge) }))));
      S.G.m.live = 2.6; // here it has to be live close to us
      S.goal('Keep the motorcycles off the truck');
      mark(S, 'Motorcycle');
      S.say('ll.bikes', { now: 1 });
      drive(S, 940, 31);
      l.forEach((h, i) => S.go(rider(S, h, num(S, N.first) + i * 3.2)));
      yield [up(S), 4];
      S.fighting = true;
      yield all(S);
      done(S, true);
      S.goal('');
      yield 0.5;
      return 'farm';
    },
  },
  // Through the farm. The field round the barn is covered, so we go through, and a gun truck waits behind a wall on the other side: it
  // shows its side when it comes out, and then it is behind us
  farm: {
    set(S) {
      place(S, 'farm');
      wall(S);
    },
    *run(S) {
      const N = NUM.farm,
        B = S.G.world.ruins['Farm'],
        door = (id, u) => {
          const p = B.w(u, 1.9, 0);
          return { id, x: p[0], y: p[1], z: p[2], yaw: B.yaw - Math.PI / 2, w: 3.8, h: 3.7, kind: 'door' };
        };
      let h;
      yield* ready(S, 'farm', () => {
        h = guntruck(S, num(S, N.dodge));
        S.gate = S.gaps([door('in', -B.half), door('out', B.half)], { deny: { half: 110 }, line: '' });
      });
      S.goal('Follow your truck through the barn');
      S.mark(() => S.gate && !S.gate.done && !S.gate.passed && { x: door('in', -B.half).x, y: door('in', -B.half).y, z: door('in', -B.half).z, label: 'Barn' }, { u: S.pick, label: 'Your truck', own: true, side: 1, edge: 1 });
      S.say('ll.covered', { now: 1 });
      S.go(barn(S), true);
      drive(S, 1390, 34);
      yield () => S.pd.at > 940;
      S.say('ll.barn', { old: 3 });
      yield () => S.pd.at > WALL[0] - 14 || !h.v.alive;
      S.goal('Stop the gun truck');
      mark(S, 'Gun truck');
      if (h.v.alive) S.say('ll.gun', { now: 1 });
      S.go(gunner(S, h, { wait: 1.2, turn: 7, rest: 2 }));
      yield () => !h.hold() || !h.v.alive;
      if (S.gate && S.pd.at > 1075) S.gate.off = true;
      S.fighting = true;
      wear(S, h, num(S, N.life), 3);
      yield all(S);
      if (S.gate) S.gate.off = true;
      done(S);
      S.goal('');
      yield 0.5;
      return 'heavy';
    },
  },
  // The last one. Steel in front, thin at the back and on the sides, and a gun that takes the truck in a few rounds
  heavy: {
    set(S) {
      place(S, 'heavy');
    },
    *run(S) {
      const N = NUM.heavy;
      let h;
      yield* ready(S, 'heavy', () => (h = carrier(S, num(S, N.dodge))));
      S.goal('Stop the carrier: from the side or behind');
      mark(S, 'Carrier');
      S.say('ll.carrier', { now: 1 });
      S.say('ll.loop', { old: 6 });
      drive(S, Math.min(S.pd.at + 520, S.way.len - 40), 34);
      yield [up(S), 4];
      S.fighting = true;
      S.go(cannon(S, h));
      yield all(S);
      done(S);
      // nobody left. He takes the straight way home
      S.leg = 0;
      S.pace = S.harm.n > 2 ? 11 : 16;
      S.harm.safe = true;
      S.goal('');
      S.mark();
      S.wait = true;
      S.riding = false;
      S.m.krok = S.harm.n > 2 ? 1 : 0;
      S.fly && S.fly(); // the next one starts elsewhere, see kvern in tur.js
      yield 1.3;
      S.say(S.m.krok ? ['ll.hand'] : 'll.goodday', { old: 4 });
      if (S.m.krok) S.say('ll.coffee', { old: 7 });
      yield [S.said, 6];
      S.wait = false;
      return 'kvern';
    },
  },
};
function one(S) {
  const N = NUM.jordet,
    [a, b] = N.gap;
  S.hunters = [];
  return jeep(S, {
    from: [25, 3],
    side0: 1,
    side: (h) => (h.s > RIDGE[0] - 26 && h.s < RIDGE[1] - 6 ? RIDGE[2] + 3.9 : 0), // behind the ridge and out again
    gap: (h) => (S.failed ? 6.6 : h.t0 === undefined ? (S.bed.start && S.bed.start.t < 3.6 ? 24 : 58) : h.ram ? 5.2 : a + (b - a) * clamp((S.harm.k - (h.k0 ?? (h.k0 = S.harm.k))) * 1.15, 0, 1) ** 0.75),
    dodge: num(S, N.dodge),
    keep: (l) => (S.hunters[0] && S.hunters[0].s > RIDGE[0] - 12 && S.hunters[0].s < RIDGE[1] ? Math.max(l, RIDGE[2] + 3.9) : l), // not into the ridge
    weave: 3,
    quick: 1,
    shy: 2,
  });
}
// close to the end he drives into the back of us
function* ram(S, h) {
  while (h.v.alive) {
    yield () => !h.v.alive || (S.harm.k > 0.6 && h.scare <= 0);
    if (!h.v.alive) return;
    h.ram = true;
    yield [() => !h.v.alive || h.scare > 0 || S.pd.at - h.s < 6, 4];
    if (h.v.alive && S.pd.at - h.s < 7) {
      S.jolt = 3;
      S.swerve = 1.5;
      S.snd.clank(S.pick.x, S.pick.y + 1, S.pick.z, 1.6);
      ping(S, 16);
      S.note('ram');
    }
    h.ram = false;
    yield 1.2;
    S.swerve = 0;
    yield 2.6;
  }
}
// a tube on the shoulder of the man in the hatch
function tube(S, h) {
  h.tube = S.stage.mesh(shape('tube'), [0, 0, 0], { to: h.v.o });
  h.man.on.pose = 'idle';
}
function* launcher(S, h) {
  const N = NUM.pair;
  let n = 0;
  yield num(S, N.first) - 1.5;
  while (h.v.alive && !S.failed) {
    S.swerve = 0;
    // he aims, and a drone in his face spoils it
    let t = 1.5;
    while (t > 0) {
      yield 0.1;
      if (!h.v.alive) return;
      t = h.scare > 0 ? 1.5 : t - 0.1;
    }
    n++;
    rocket(S, h, n === 1 ? 0 : 0.5);
    S.swerve = n % 2 ? -3 : 3;
    yield 1.4;
    S.swerve = 0;
    yield num(S, N.every) - 2.9;
  }
}
// A truck with a gun on the bed, and three men who hold on
// what is left of a stone wall beyond the barn. metres along the track, from and to, and to the left of it
const WALL = [1052, 1066, 11];
function wall(S) {
  const g = new Geo().at(0, 0, 0),
    [x, z, a] = S.way.at((WALL[0] + WALL[1]) / 2, WALL[2]),
    L = WALL[1] - WALL[0],
    y = S.stage.h(x, z) - 0.4;
  let k = 7;
  const q = () => (k = (k * 48271) % 2147483647) / 2147483647;
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < L / 0.8; i++) {
      const u = (i + (j % 2) * 0.5) * 0.8 - L / 2,
        top = 5.6 + 1.4 * Math.sin(i * 0.9 + 1);
      if (j > top || Math.abs(u) > L / 2) continue;
      g.box(0.05 * (q() - 0.5), 0.22 + j * 0.44, u, 0.5 + 0.06 * q(), 0.43, 0.78, ['#6f675b', '#7b7263', '#665f55', '#837a69'][(q() * 4) | 0]);
    }
  S.stage.mesh(g, [x, y, z, a]);
  S.stage.solid(x, y, z, 0.55, 3, L, a);
}
function guntruck(S, dodge) {
  const v = S.U.vehicle('truck', 0, 1000, 0, { open: 1 }),
    s = S.stage,
    h = new Hunter(S, v, {
      from: [S.pd.at - WALL[0] - 5, WALL[2] + 3.4],
      side0: 1,
      weave: 1.2,
      wide: 1,
      grip: 11,
      push: 10,
      hold: () => S.pd.at < WALL[1] + 3,
      side: (h) => (h.s < WALL[1] + 1 ? WALL[2] + 3.4 : 3),
      gap: () => (S.failed ? 9 : 19 - 9 * S.harm.k),
      dodge,
    });
  h.why = 'gun';
  v.d = { ...v.d, name: 'Gun truck' }; // the same word on the card and in what she says
  h.man = s.man(v.x, v.z, {});
  h.man.ride(v, 0, 1.24, -1.0, 'kneel');
  s.mesh(shape('gun'), [0, 0, 0], { to: v.o });
  v.mount = 'gun';
  // the flash belongs at the end of that barrel
  h.front = {
    g: { visible: true },
    fire() {
      V.set(0, 2.38, 1.02).applyQuaternion(v.o.quaternion).add(v.o.position);
      return [V.x, V.y, V.z];
    },
  };
  h.men = [-0.62, 0.62].map((x, i) => s.man(v.x, v.z, {}).ride(v, x, 1.24, -2.1 - i * 0.7, 'sit', x > 0 ? -1.57 : 1.57));
  S.hunters.push(h);
  return h;
}
// Is there sky behind this point, from where the camera is? The ground is looked at in eleven places further on
function skyBehind(G, x, y, z) {
  const c = G.cam.position,
    d = Math.max(1, Math.hypot(x - c.x, z - c.z)),
    ux = (x - c.x) / d,
    uy = (y - c.y) / d,
    uz = (z - c.z) / d;
  for (let i = 0, r = 4; i < 11; i++, r *= 1.6) if (G.world.height(x + ux * r, z + uz * r) > y + uy * r) return false;
  return true;
}
// ---- the motorcycles ----
// A Hunter on two wheels: the machine, the way it falls and the man on it are those of Under the Canopy
class Moto extends Hunter {
  constructor(S, side, o) {
    const v = S.U.vehicle('moto', S.pick.x, S.pick.z, 0);
    super(S, v, { side0: side, weave: 0.35, grip: 15, top: 30, push: 9, bounce: 0.6, quick: 1, ...o });
    this.e = side;
    this.back = 30;
    this.why = 'bikes';
    const [x, z] = [v.x, v.z];
    this.man = S.stage.man(x, z, { yaw: 0 }).ride(v, 0, 0, 0, 'ride');
    this.m.dug = 0.4;
    this.m.seat = v.o.quaternion;
    this.m.shotgun = 0;
    this.bag = S.stage.mesh(shape('bag'), [0, -50, 0]);
    this.bag.visible = false;
    S.hunters.push(this);
  }
  get m() {
    return this.man.m;
  }
  h(x, z) {
    return this.floor(x, z);
  }
  // metres to the left of the track that we are now
  mid() {
    const S = this.S;
    return S.way.side(S.pick.x, S.pick.z, S.pd.at);
  }
  side() {
    return this.mid() + this.e * (this.back > 6 ? 5.5 : 3.3);
  }
  gap() {
    return this.S.failed ? 9 : this.back;
  }
  keep(side) {
    const m = this.mid();
    return m + this.e * Math.max(2.9, this.e * (side - m)); // never into us
  }
  lights() {
    const v = this.v;
    const g = this.S.sky.glow,
      k = far(this.S, [v.x, v.y + 1, v.z]),
      n = 0.2 + 0.8 * k;
    // each on its lamp as the machine leans
    const lamp = (h, f, ...o) => g.add(...V.set(0, h, f).applyAxisAngle(AHEAD, this.bank || 0).applyQuaternion(v.o.quaternion).add(v.o.position), ...o);
    // Against a pale sky the dark rider is what is seen: a small yellow lamp, and nothing that lights up the air in front of him.
    // Against wet earth it is the light: a wide one, as on a dry day. v.sky: how much of the first it is, see also look() in units.js
    if (this.S.wet) v.sky = (v.sky || 0) + ((skyBehind(this.S.G, v.x, v.y + 1, v.z) ? 1 : 0) - (v.sky || 0)) * 0.12;
    const b = this.S.wet ? 1 - v.sky : 1;
    lamp(1, 0.62, 0.42 * n * b + (0.13 + 0.12 * k) * (1 - b), [7 * n * b + 4 * (1 - b), 6 * n * b + 1.7 * (1 - b), 4.4 * n * b + 0.15 * (1 - b)], 0.5);
    if (k * b > 0.05) lamp(1, 0.64, 1.5 * n, [0.9 * k * k * b, 0.75 * k * k * b, 0.5 * k * k * b], 0.35);
    lamp(0.93, -0.96, 0.24, [6, 0.5, 0.25], 0.5); // and a red one behind, for the one who comes after them
  }
  move(dt) {
    const v = this.v;
    if (!this.man) return super.move(dt);
    if (this.cr) return Rider.prototype.slide.call(this, dt);
    if (!v.alive || !this.man.alive) return Rider.prototype.crash.call(this);
    this.du = -1; // the wheels of a car do not throw dust here
    super.move(dt);
    if (!dt) return;
    const w = clamp(-Math.atan(((this.tr || 0) * this.sp) / 9.8), -0.8, 0.8);
    this.bank = (this.bank || 0) + (w - (this.bank || 0)) * Math.min(1, dt * 7);
    v.o.quaternion.multiply(TIP.setFromAxisAngle(AHEAD, this.bank));
    this.m.side = -this.bank / 0.86;
    this.m.tuck = 0.35;
    Rider.prototype.trail.call(this, dt);
  }
}
const TIP = new T.Quaternion(),
  AHEAD = new T.Vector3(0, 0, 1);
function* rider(S, h, wait) {
  const N = NUM.bikes,
    ok = () => h.v.alive && h.man.alive && !S.failed;
  yield wait;
  while (ok()) {
    h.back = 0.9;
    yield () => !ok() || (Math.abs(S.pd.at - h.s - h.back) < 1.8 && h.scare <= 0);
    // beside the bed. He takes it out, and a drone close to him makes him think of something else
    let t = 1.3;
    while (ok() && t > 0 && h.scare <= 0) {
      h.m.back = 1;
      yield 0.1;
      t -= 0.1;
    }
    if (!ok()) return;
    h.m.back = 0;
    if (t <= 0) charge(S, h);
    h.back = 12;
    yield num(S, N.rest) + (t <= 0 ? 0 : -1.5);
  }
}
// It lies in the bed for a moment before it goes off
function charge(S, h) {
  const m = h.bag,
    p = S.pick,
    a = [h.v.x, h.v.y + 1.5, h.v.z];
  let t = 0;
  m.visible = true;
  S.note('thrown');
  S.stage.moves.push((dt) => {
    t += dt;
    const b = S.bed.at(-0.25 * h.e, 1.38, -2.2),
      k = Math.min(1, t / 0.55);
    m.position.set(...a.map((v, i) => v + (b[i] - v) * k));
    m.position.y += 1.3 * Math.sin(Math.PI * k);
    m.rotation.set(k * 5, p.yaw, 0);
    const [x, y, z] = m.position.toArray();
    S.sky.glow.add(x, y + 0.12, z, 0.3, [6, 3.4, 1], 0.5);
    S.G.fx.emit(x, y + 0.12, z, rr(-0.5, 0.5), rr(0.5, 1.6), rr(-0.5, 0.5), 0.06, 0.3, 0.5, [0.7, 0.68, 0.62], [0.5, 0.48, 0.45], 0.5, { drag: 1, wind: 0.8 });
    if (t < 1.15) return false;
    m.visible = false;
    S.G.fx.blast(x, y + 0.2, z, 0.5);
    S.jolt = 3.2;
    if (!S.failed) ping(S, 22), hurt(S, num(S, NUM.bikes.hit), h);
    return true;
  });
}
function carrier(S, dodge) {
  const v = S.U.vehicle('ifv', 0, 1000, 0),
    s = S.stage,
    h = new Hunter(S, v, { from: [74, 30], side0: 1, weave: 0.9, heavy: 1, grip: 8, bounce: 0.7, side: () => 1.5, gap: () => (S.failed ? 12 : 27 - 10 * S.harm.k), dodge, slow: 0.55 });
  h.why = 'cannon';
  const dmg = v.damage,
    range = [26, 36, 44][lv(S)];
  v.d = { ...v.d, range };
  v.damage = (n, p) => {
    const f = (p[0] - v.x) * Math.sin(v.yaw) + (p[2] - v.z) * Math.cos(v.yaw),
      r = Math.abs((p[0] - v.x) * Math.cos(v.yaw) - (p[2] - v.z) * Math.sin(v.yaw)),
      L = v.box.hz;
    // everything that meets it from ahead glances off. The sides behind the front wheels, the back half of the roof and the doors give
    if (n > 8 && (f > L * 0.6 || (f > -L * 0.05 && r < v.box.hx * 0.75))) {
      S.G.threats.fx.sparks(p[0], p[1], p[2], 34);
      S.snd.clank(p[0], p[1], p[2], 2);
      S.note('front');
      h.frighten(1.6);
      S.goal('Not the front. From the side or behind');
      S.say('ll.notfront', { old: 3 });
      return false;
    }
    return dmg.call(v, n > 26 ? 99 : n, p);
  };
  // the gun is on us, unless the drone is closer
  const up = v.update;
  v.update = (dt, drone) => {
    const r = v.tur ? v.tur.rotation.y : 0;
    up.call(v, dt, drone);
    if (!v.alive || !v.tur || (drone.active && Math.hypot(drone.p[0] - v.x, drone.p[1] - v.y, drone.p[2] - v.z) < range)) return;
    v.tur.rotation.y = r + clamp(wrap(Math.atan2(S.pick.x - v.x, S.pick.z - v.z) - v.yaw - r), -1.6 * dt, 1.6 * dt);
  };
  S.hunters.push(h);
  return h;
}
// Three rounds at a time. The first are in the ground beside us
function* cannon(S, h) {
  const N = NUM.heavy,
    s = S.stage,
    v = h.v,
    HIT = [0, 0.26, 0.26, 0.26, 0.3, 0.4, 0.5];
  let n = 0;
  yield num(S, N.first) - 1;
  while (v.alive && !S.failed) {
    let t = 1;
    while (t > 0) {
      yield 0.1;
      if (!v.alive) return;
      t = h.scare > 0 ? 1 : t - 0.1;
    }
    const hit = HIT[Math.min(n++, 6)];
    S.swerve = n % 2 ? 2.6 : -2.6;
    for (let i = 0; i < 3 && v.alive; i++) {
      const p = S.pick,
        a = Math.atan2(p.x - v.x, p.z - v.z),
        f = [v.x + Math.sin(a) * 2.6, v.y + 1.9, v.z + Math.cos(a) * 2.6],
        in1 = hit && i === 2,
        side = (i % 2 ? 1 : -1) * rr(2.4, 4),
        to = in1 ? [p.x, p.y + 1, p.z] : [p.x + Math.cos(p.yaw) * side + Math.sin(p.yaw) * rr(-3, 5), 0, p.z - Math.sin(p.yaw) * side + Math.cos(p.yaw) * rr(-3, 5)];
      if (!in1) to[1] = s.h(to[0], to[2]);
      s.flash(...f, 1);
      s.shot(...f, ...to, 0);
      S.snd.noise(...f, 420, 130, 0.3, 1.3, 'lowpass', 1, 260);
      yield 0.12;
      S.G.fx.blast(to[0], to[1] + 0.2, to[2], in1 ? 0.45 : 0.4);
      S.jolt = in1 ? 3 : 1;
      if (in1) ping(S, 22), hurt(S, hit, h);
      yield 0.16;
    }
    yield 1;
    S.swerve = 0;
    yield num(S, N.every) - 2.9;
  }
}
// mortar rounds round us, never close enough to take the drone
function* shells(S) {
  const G = S.G;
  yield 2.5;
  for (let i = 0; i < 8; i++) {
    const p = S.pick,
      a = Math.sin(p.yaw),
      b = Math.cos(p.yaw),
      f = rr(14, 34),
      e = (i % 2 ? 1 : -1) * rr(17, 30),
      x = p.x + a * f + b * e,
      z = p.z + b * f - a * e,
      q = G.q.p;
    if (Math.hypot(x - q[0], z - q[2]) > 28) G.fx.blast(x, G.world.height(x, z), z, rr(0.7, 1));
    yield rr(2, 3.4);
  }
}
// did the drone go through the barn after us?
function* barn(S) {
  const b = S.G.world.ruins['Farm'],
    c = Math.cos(b.yaw),
    n = Math.sin(b.yaw);
  let far = false;
  while (S.pd.at < 1300) {
    yield 0.05;
    const q = S.G.q;
    if (q.dead) continue;
    const x = q.p[0] - b.x,
      z = q.p[2] - b.z,
      u = x * c - z * n,
      v = x * n + z * c;
    if (Math.abs(v) < 5 && q.p[1] < b.w(0, 4.6, 0)[1]) {
      if (u < 0 && u > -14) far = true;
      if (far && u > 14.5 && u < 24) {
        S.m.barn = 1;
        S.note('barn');
        S.aside('ll.door', 1);
        return;
      }
    } else if (Math.abs(u) > 20) far = false;
  }
}
// What the pickup looks like as it goes: glass, smoke, a burning tire, and things that fall off it. k: 0 untouched to 1 gone.
function harm(S, p) {
  const F = S.G.fx,
    s = S.stage,
    h = { k: 0, n: 0, sway: 0, calm: false },
    // what is tied on behind and on the side, and goes first
    loose = [
      new Geo().at(0, 0, 0).cyl(0, 0, 0, 0.36, 0.2, '#1f1f1d', 18, 'z').cyl(0, 0, 0, 0.19, 0.22, '#6b6a5c', 14, 'z'),
      new Geo().at(0, 0, 0).box(0, 0, 0, 0.2, 0.5, 0.36, '#55603c').box(0, 0.27, 0.06, 0.06, 0.05, 0.12, '#33391f'),
      new Geo().at(0, 0, 0).box(0, 0, 0, 0.62, 0.3, 0.3, '#8a3d28').box(0, 0.17, 0, 0.3, 0.04, 0.04, '#26262a'),
    ].map((g, i) => s.mesh(g, [[0.42, 1.28, -2.72], [0.99, 1.25, -1.0], [-0.45, 1.24, -2.76]][i], { to: p.o }));
  h.to = (n, quiet) => {
    while (h.n < n) {
      s.mesh(shape('hole' + h.n), [0, 0, 0], { to: p.o });
      const m = loose[h.n];
      h.n++;
      if (quiet) {
        m.visible = false;
        continue;
      }
      fall(S, m);
      const a = Math.sin(p.yaw),
        b = Math.cos(p.yaw);
      for (let i = 0; i < 26; i++) F.emit(p.x - a * 0.7, p.y + 1.7, p.z - b * 0.7, rr(-3, 3) + a * 8, rr(0.5, 4), rr(-3, 3) + b * 8, 0.07, 0.03, rr(0.4, 0.9), [2.2, 2.3, 2.2], [0.8, 0.8, 0.8], 1, { g: 9, drag: 0.8, wind: 0 });
      S.snd.clank(p.x, p.y + 1, p.z, 1.3);
    }
  };
  let e = 0;
  s.moves.push((dt) => {
    if (!p.alive) return true;
    h.sway += ((h.n > 2 ? 0.7 : h.n > 1 ? 0.22 : 0) * clamp(S.pd.sp / 8, 0, 1) - h.sway) * Math.min(1, dt * 1.5);
    e += dt;
    if (h.n < 2 || e < 0.045) return false;
    e = 0;
    const a = Math.sin(p.yaw),
      b = Math.cos(p.yaw),
      at = (x, y, z) => [p.x + b * x + a * z, p.y + y, p.z - a * x + b * z],
      low = S.failed || S.view || S.G.ops.launch.ride, // a camera on the bed: it keeps to one side of it
      c = at(low ? 0.9 : rr(-0.5, 0.5), 1.35, 2.2);
    F.emit(...c, a * 3 + (low ? b * 2.5 : 0), rr(1.2, 2.4), b * 3 - (low ? a * 2.5 : 0), 0.35, rr(1.6, 2.8), rr(1.2, 2.6), [0.16, 0.15, 0.14], [0.3, 0.29, 0.28], low ? 0.22 : 0.5, { drag: 0.9, wind: 0.8 });
    if (h.n > 2) {
      const w = at(-0.95, 0.45, -1.55);
      F.emit(...w, a * 3, rr(1, 2.6), b * 3, 0.3, rr(0.5, 0.95), rr(0.18, 0.4), [6, 2.6, 0.6], [1.6, 0.35, 0.05], 0.9, { add: 0.9, drag: 1 });
      if (R() < 0.7) F.emit(...w, a * 2 - b * 0.6, rr(1.4, 2.8), b * 2 + a * 0.6, 0.4, rr(1.4, 2.6), rr(1.4, 2.6), [0.03, 0.028, 0.025], [0.1, 0.095, 0.09], 0.7, { drag: 0.8, wind: 0.8, g: -0.4 });
    }
    return false;
  });
  return h;
}
// It comes loose, hits the field and rolls
function fall(S, m) {
  const p = S.pick,
    s = S.stage;
  s.g.attach(m);
  const v = [Math.sin(p.yaw) * S.pd.sp * 0.7 + rr(-2, 2), rr(3, 5), Math.cos(p.yaw) * S.pd.sp * 0.7 + rr(-2, 2)],
    w = [rr(6, 12), rr(-4, 4), rr(-6, 6)];
  let t = 0;
  s.moves.push((dt) => {
    t += dt;
    const o = m.position;
    v[1] -= 9.81 * dt;
    o.x += v[0] * dt;
    o.y += v[1] * dt;
    o.z += v[2] * dt;
    m.rotation.x += w[0] * dt;
    m.rotation.y += w[1] * dt;
    m.rotation.z += w[2] * dt;
    const y = s.h(o.x, o.z) + 0.2;
    if (o.y < y) {
      o.y = y;
      if (v[1] < -2) s.dirt(o.x, o.z, 0.7);
      v[1] = Math.abs(v[1]) * 0.42;
      for (const i of [0, 2]) v[i] *= 0.7;
      for (let i = 0; i < 3; i++) w[i] *= 0.7;
    }
    return t > 5;
  });
}
