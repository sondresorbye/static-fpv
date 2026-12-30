// High Rise: the business quarter in the south of Tarn. An office tower of 27 floors, a tower crane, a car park, a bridge between two
// houses, ruined blocks, and the market hall with the two holes in its roofs. Built by hand from the same plates as the town (ruins.js).
// All of it is made the first time the mission starts and is kept, so that a checkpoint takes no time.
//
// The tower, in its own frame: x along the front, z out through the front towards the square, y from the lobby floor. Floors count from 0.
//   A square of 28 m with a closed core in the middle and 9.4 m of open floor all round it. 24 is the floor the squad is on.
// The market, in its own frame: z is the way the drone flies. A low loading deck under hall B leads into hall A. Hall A ends in a wall and
//   has a hole in its roof over z = 0. Hall B stands behind it, on top of the deck, with a hole in its roof over z = BACK.
import * as T from 'three';
import { Bld, PAT as K, shape, instead } from '../ruins.js';
import { rng, noise, Geo, crowd } from '../util.js';
export const FH = 3.8,
  N = 27,
  HALF = 14,
  CORE = 4.6,
  TOP = 24, // the squad's floor
  BAY = (HALF * 2) / 6,
  ROOF = 11, // both roofs of the market
  DECK = 4.2, // the floor of hall B
  BACK = -13.5, // hole B
  WIDE = 3.4; // half the holes in the roofs
const TS = 0.3,
  C1 = '#a19c90',
  C2 = '#8d897e',
  GLASS = ['#2b3b42', '#324650', '#263339', '#3a4d52'],
  JUNK = ['#8f8a7e', '#7f7a70', '#a29c8e', '#6b6359', '#b8b2a4'];
// in the way of whoever falls close along the front: x, floor, metres out. And the cradle: x, floor, z
export const LEDGE = [[-9.4, 21, 2.4], [0.4, 18, 2.6], [11.6, 12, 2.4], [6.8, 8, 2.8], [-9.4, 5, 2.6], [-8, 14, 2.2]],
  CRADLE = [7.4, 15, 16.6];
export const SITE = { x: -392, z: 585 };
const PLACE = { w: (x, y, z) => [x, y, z], yaw: 0 };
// the big holes in the slabs: x, slab, z, half sizes
export const HOLES = [
  [10, 25, -3, 3.3, 3.4], // from the squad's floor up to the next one
  [3.4, 24, 9.3, 3.1, 2.7], // and down to the one below, in front of the windows
  [-9.4, 25, -8.6, 3.1, 3.1],
  [-9.6, 24, -1.5, 2.9, 3],
  [-9, 26, 8.6, 3, 3],
];
// Bays round the floor. Side 0 front, 1 right, 2 back, 3 left, six bays each, from left to right along x or z. What stands in one:
// o nothing, g glass that holds, s a low wall and nothing over it, b boards
const OPEN = {
  22: ['gosggo', 'ggsogg', 'gogsgg', 'gsoggs'],
  23: ['oosgoo', 'gsoggs', 'sgogso', 'oogsoo'],
  24: ['soosoo', 'bbssbg', 'osgsoo', 'sogsoo'],
  25: ['oogoos', 'sogoos', 'oosgoo', 'osogoo'],
  26: ['soogso', 'gosoog', 'ogosso', 'goosog'],
};
// The lift shaft: open from the squad's floor to the lobby. A drone that tips over the edge always drifts forward, 10 to 20 m on the way
// down (test/tower/shaft.mjs). So the shaft opens that way: the front wall is gone from the floor below, and the floors in front of it are torn off
// further and further out. From the ninth floor down the front wall is torn out too: whoever drifts far comes out over the square, whoever does not goes
// down to the lobby.
export const SHAFT = { w: 4.3, back: -4.3, door: 2.6, top: 9 },
  front = (f) => (f > 22 ? CORE : f > 19 ? 9 : f > 16 ? 12 : HALF);
// what is stuck in the shaft: middle of the small lift, the hanging floor and the girder. Built by plunge() in towerfall.js, since what comes
// down behind the drone takes them with it
export const STUCK = { lift: [-2.5, 17 * FH + 0.6, -1.5], slab: [2.7, 11 * FH, 5.4], beam: [0, 6 * FH + 1, 1.2] };
// the doors into the shaft on floor f: side 2 is the back wall, 1 and 3 the sides
export function doors(f, s) {
  const y = f * FH;
  if (s === 2) return f === TOP ? [[-SHAFT.door, SHAFT.door, y, y + 3.2]] : f && f < TOP ? [[-3.3, -0.6, y, y + 2.8], [0.6, 3.3, y, y + 2.8]].slice(f % 3 === 1 ? 1 : 0, f % 3 === 2 ? 1 : 2) : [];
  if (s === 'l' || s === 'r') return f && f < 23 && (f % 2 === 0) === (s === 'l') && front(f) > 8 ? [[5.6, 7.8, y, y + 2.7]] : [];
  return s % 2 && f && f < 23 && (f + s) % 4 === 1 ? [[-1.8, 1.8, y, y + 2.9]] : [];
}
export class Kept extends Bld {
  constructor(W, o) {
    super(W, PLACE, o);
    this.cols = [];
    this.meshes = [];
    if (o.base !== undefined) this.y = o.base;
    this.far = 1e9;
    this.make(o);
    this.cut(W.ruinMat);
    this.sh = this.dt = this.things = null;
  }
  solid(x, y, z, w, h, d, yaw = 0) {
    const [a, , b] = this.w(x, 0, z),
      t = this.yaw + yaw,
      c = Math.cos(t),
      s = Math.sin(t),
      ex = (Math.abs(w * c) + Math.abs(d * s)) / 2 + 0.6,
      ez = (Math.abs(w * s) + Math.abs(d * c)) / 2 + 0.6;
    this.cols.push([{ x: a, z: b, y0: this.y + y, y1: this.y + y + h, hx: w / 2, hz: d / 2, c, s }, a - ex, a + ex, b - ez, b + ez]);
  }
  // what has been built since the last time becomes meshes of its own
  cut(mat, name) {
    for (const c of this.cols) if (!c.done) (c.done = 1), (c[0].part = name);
    const B = this.sh.constructor;
    for (const [k, shadow] of [['sh', true], ['dt', false]]) {
      if (!this[k].k) continue;
      const m = this[k].mesh(mat, shadow);
      m.geometry.keep = true;
      m.matrixAutoUpdate = false;
      m.part = name;
      this.meshes.push(m);
      this[k] = new B();
    }
  }
  slab(y, x0, x1, z0, z1, o = {}) {
    this.panel({ ax: 'y', c: y - (o.t || TS) / 2, u0: x0, u1: x1, v0: z0, v1: z1, t: o.t || TS, A: { col: o.a || '#8b897f', kind: o.ka ?? K.floor, ext: o.ext }, B: { col: o.b || '#a7a297', kind: o.kb ?? K.ceil }, E: C1, eao: 0.8, rim: 1, step: 4.7, ...o.p });
  }
}

// ---- the tower ----
class Tower extends Kept {
  make() {
    for (const [x, f, z, rx, rz] of HOLES) this.hole(x, f * FH - TS / 2, z, rx, 1.1, rz, { lit: 0.35, p: 3, n: 0.7 });
    // what earlier shells have done to it
    this.hole(-13, 25.4 * FH, 13, 4.4, 5, 3.6, { lit: 0.8 }).hole(14, 20.4 * FH, -4, 1.4, 5.4, 6, { lit: 0.4 }).hole(4, 15.5 * FH, 14.4, 4.4, 5, 1.6, { lit: 0.4 }).hole(-14.4, 11 * FH, 3, 1.6, 6.4, 5, { lit: 0.4 }).hole(11, N * FH, -11, 5, 2.4, 5);
    for (let f = 0; f < N; f++) {
      const r = this.room(f, -HALF, HALF, -HALF, HALF, {});
      for (let s = 0; s < 4; s++) for (let i = 0; i < 6; i++) if (this.kind(f, s, i) !== 'g') this.lamp(r, f, s, i);
      this.floor(f);
      if ([5, 11, 17, 22, 24].includes(f)) this.cut(this.W.ruinMat, f);
    }
    this.top();
    this.dress();
  }
  // darker in the middle than in the ruins of the town, and light along the edge
  ao(...a) {
    const [x, y, z] = a,
      f = Math.floor(y / FH + 0.02);
    if (Math.abs(x) < 4.5 && z > -4.5 && z < front(f) + 0.1 && y > 0.3 && y < 23.4 * FH) {
      // the shaft is black. A little comes out of the doors, and the rest from the tear at the bottom
      const v = y / FH - f,
        d = Math.max(...doors(f, 2).map((o) => (z < -3 ? 1 - Math.abs(x - (o[0] + o[1]) / 2) / 2.2 : 0)), doors(f, x > 0 ? 1 : 3).length ? 1 - Math.abs(z) / 2.4 : 0, doors(f, x > 0 ? 'l' : 'r').length ? 1 - Math.abs(z - 6.7) / 1.9 : 0, 0),
        low = Math.max(0, 1 - y / 36) ** 1.5 * (0.35 + (0.65 * (z + 5)) / 19),
        top = Math.max(0, 1 - (23.4 * FH - y) / 6) * 0.2;
      return Math.min(1, 0.035 + 0.3 * d * Math.max(0, 1 - v * 1.3) + 0.75 * low + top);
    }
    return Math.min(1, Math.max(0.3, (super.ao(...a) - 0.6) * 1.5 + 0.36));
  }
  kind(f, s, i) {
    if (!f) return i === 2 || i === 3 ? 'o' : 'g';
    const o = OPEN[f];
    if (!s && i > 0 && i < 5 && f < 22 && f >= SHAFT.top) return 'b'; // dark in front of the shaft
    if (o) return o[s][i];
    const k = noise(f * 1.7 + s * 5.3, i * 2.9 + 11);
    return k > 0.63 ? 'o' : k > 0.56 ? 's' : 'g';
  }
  // place along a side: u along it, n metres out from the middle
  at4(s, u, n) {
    return [[u, n], [n, u], [u, -n], [-n, u]][s];
  }
  lamp(r, f, s, i) {
    const [x, z] = this.at4(s, (i - 2.5) * BAY, HALF - 0.4),
      n = [[0, -1], [-1, 0], [0, 1], [1, 0]][s];
    this.light(r, x, f * FH + 1.8, z, n[0], n[1], 9, 0.8);
  }
  floor(f) {
    const y = f * FH,
      live = f >= 22,
      H = HALF - 0.3;
    // the slab: a ring round the core. The lobby is two floors high
    if (f !== 1)
      for (const [a, b, c, d] of [...(f && f < 23 ? [[-H, -CORE, CORE, H], [CORE, H, CORE, H], ...(front(f) < H ? [[-CORE, CORE, front(f), H]] : [])] : [[-H, H, CORE, H]]), [-H, H, -H, -CORE], [-H, -CORE, -CORE, CORE], [CORE, H, -CORE, CORE]])
        this.slab(y, a, b, c, d, { a: live ? '#77756c' : '#7c786e', p: { rebar: live, us: [-CORE, CORE], step: live ? 3.2 : 4.7 } });
    if (!f) this.box(0, -1.6, 0, HALF * 2, 2.6, HALF * 2, '#6d6a62', { shell: 1, solid: 1, ao: 0.7 });
    // the core
    for (const s of [0, 1, 2, 3]) {
      const zed = s % 2 === 0,
c0 = doors(f, s),
        inner = f < 23,
        col = live ? '#a5a394' : f > 11 && f < 15 ? '#4a453e' : f % 5 === 0 ? '#a8864c' : f % 5 === 2 ? '#7f8f86' : '#8f8b80';
      if (!s && f < 23) continue; // torn away
      this.panel({ ops: c0, O: '#5d584e', ax: zed ? 'z' : 'x', c: (s === 0 || s === 1 ? 1 : -1) * (CORE - 0.15), u0: -CORE, u1: CORE, v0: y, v1: y + FH - TS, t: 0.3, [s < 2 ? 'A' : 'B']: { col: live ? '#a5a394' : '#8f8b80', kind: K.paint, v0: y }, ...(inner && { [s < 2 ? 'B' : 'A']: { col, kind: K.paint, v0: y } }), whole: 1, step: inner ? 1.25 : 4.7 });
    }
    if (f && f < 23) {
      // the walls of the shaft in front of the core, and across it as long as there is floor there
      const F = Math.min(front(f), HALF - 0.6),
        dark = f > 11 && f < 15 ? '#4a453e' : f % 5 === 0 ? '#a8864c' : f % 5 === 2 ? '#7f8f86' : '#8f8b80',
        w = { t: 0.3, v0: y, v1: y + FH - TS, O: '#5d584e', whole: 1, step: 1.25, A: { col: dark, kind: K.paint, v0: y }, B: { col: dark, kind: K.paint, v0: y } };
      for (const q of ['l', 'r']) this.panel({ ...w, ax: 'x', c: (q === 'l' ? 1 : -1) * (CORE - 0.15), u0: CORE, u1: F, ops: doors(f, q) });
      if (front(f) < HALF) this.panel({ ...w, ax: 'z', c: F + 0.15, u0: -CORE, u1: CORE });
    }
    // columns, and what is between them
    for (let s = 0; s < 4; s++)
      for (let i = 0; i < 6; i++) {
        const u = (i - 2.5) * BAY,
          [px, pz] = this.at4(s, u - BAY / 2, HALF - 0.3),
          gone = this.dmg(px, y + 1.8, pz) < 0 || (s === 0 && i === 3 && f < SHAFT.top);
        if ((s === 0 || s === 1 ? 1 : i || s === 3 ? 1 : 0) && !gone && !(s === 3 && !i) && !(s === 1 && !i)) this.box(px, y + (FH - TS) / 2, pz, 0.6, FH - TS, 0.6, C1, { shell: 1, solid: 1, kind: K.plaster, ao: 0.8 });
        else if (gone && live) for (let k = 0; k < 4; k++) this.beam([px + this.rr(-0.2, 0.2), y, pz + this.rr(-0.2, 0.2)], [px + this.rr(-0.4, 0.4), y + this.rr(0.4, 1.3), pz + this.rr(-0.4, 0.4)], 0.03, '#4a3529');
        this.bay(f, s, u, this.kind(f, s, i), live);
      }
    const [qx, qz] = [HALF - 0.3, HALF - 0.3];
    if (this.dmg(qx, y + 1.8, qz) > 0) this.box(qx, y + (FH - TS) / 2, qz, 0.6, FH - TS, 0.6, C1, { shell: 1, solid: 1, kind: K.plaster, ao: 0.8 });
    if (live) this.furnish(f);
    if (f < 23) this.torn(f);
  }
  // the edges in the shaft, and what is stuck in it
  torn(f) {
    const y = f * FH,
      z = front(f);
    if (f && z < HALF - 0.3)
      for (let i = 0; i < 9; i++) {
        const u = this.rr(-4.2, 4.2),
          c = this.rr(0.3, 0.9);
        this.beam([u, y - 0.15, z + 0.1], [u + this.rr(-0.3, 0.3), y - this.rr(0.1, 1.1), z - this.rr(0.3, 0.9)], 0.035, '#5a3a29');
        if (i % 3 === 0) this.box(this.rr(-4, 4), y + c * 0.25, z + this.rr(0.5, 1.6), c * 1.5, c * 0.5, c, this.pick(JUNK), { yaw: this.R() * 6, nb: 1 });
      }
    if (!f) return;
    const G = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' },
      Q = { a: [0, 2, 1, 0.24], g: [0, 1, 1, 0.24], d: [0, 0, 1, 0.24], f: [-0.5, 1.5, 0.24, 1.2], b: [0.5, 1.5, 0.24, 1.2], e: [-0.5, 0.5, 0.24, 1.2], c: [0.5, 0.5, 0.24, 1.2] };
    for (const s of [-1, 1]) {
      const X = s * (CORE - 0.3);
      // rails with a bracket every half floor: the same distance all the way down
      for (const q of [-3.1, 3.1]) {
        this.box(X - s * 0.34, y + FH / 2, q, 0.16, FH, 0.2, '#8d8a80', { ao: 0.2, nb: 1 });
        for (const k of [0.25, 0.75]) this.box(X - s * 0.18, y + FH * k, q, 0.4, 0.14, 0.5, '#8d8a80', { ao: 0.3 });
      }
      // the number of the floor, as high as a man, where there is no door
      if (!doors(f, s > 0 ? 1 : 3).length)
        [...String(f)].forEach((n, i, l) => {
          const o = (i - (l.length - 1) / 2) * 1.6;
          for (const k of G[n]) this.box(X - s * 0.02, y + 0.85 + Q[k][1] * 0.85, s * (o + Q[k][0]), 0.03, Q[k][3] * 0.85, Q[k][2], '#d9d2bd', { ao: 0.5 });
        });
      // what sticks in from the walls: broken beams, pipes and ducts
      if ((f + (s > 0 ? 1 : 0)) % 2 === 0) {
        const l = this.rr(0.55, 1),
          z = this.rr(4.6, 5.2) - (f > 19 ? 0.4 : 0);
        this.box(X - (s * l) / 2, y + 3.05, z, l, 0.34, 0.34, '#6e3d2c', { solid: 1, kind: K.metal, ao: 0.22, roll: s * this.rr(0, 0.2) });
      }
      if (f % 3 === (s > 0 ? 0 : 1)) this.beam([X, y + 1.2, -1.9], [X - s * this.rr(0.5, 0.95), y + this.rr(0, 0.6), -1.7], 0.09, '#7c786c', 0, { ao: 0.25 });
      if (f % 4 === (s > 0 ? 0 : 2)) this.box(X - s * 0.08, y + 2.9, 1.95, 0.16, 0.24, 0.9, '#ffd9a0', { ao: 1, sh: 2.6 });
    }
    // cables in bundles down the back wall, and the counterweights that stopped where they were
    for (const x of [-0.45, -0.3, -0.12, 0.1, 0.3]) this.beam([x, y, SHAFT.back + 0.22], [x + 0.03, y + FH, SHAFT.back + 0.22], 0.045, '#4a4742', 0, { ao: 0.16 });
    if (f === 20 || f === 13 || f === 8) {
      const x = f === 13 ? 2.6 : -2.6;
      this.box(x, y + 1.6, SHAFT.back + 0.4, 1.9, 3.2, 0.6, '#5a5e5b', { solid: 1, kind: K.metal, ao: 0.25 });
      for (let i = 0; i < 6; i++) this.box(x, y + 0.3 + i * 0.52, SHAFT.back + 0.71, 1.7, 0.06, 0.04, '#c08a2c', { ao: 0.4 });
    }
    // cables along the walls
    if (f % 5 === 3) for (let i = 0; i < 4; i++) this.beam([this.rr(-3.9, 3.9), y + 3, -4], [this.rr(-3.9, 3.9), y - this.rr(5, 12), -3.8], 0.05, '#1b1917', 0, { ao: 0.2 });
  }
  bay(f, s, u, k, live) {
    const y = f * FH,
      w = BAY - 0.6,
      side = s % 2 === 1,
      [x, z] = this.at4(s, u, HALF - 0.16),
      [ox, oz] = this.at4(s, u, HALF + 0.1),
      put = (px, py, pz, a, h, d, c, o) => this.box(px, py, pz, side ? d : a, h, side ? a : d, c, o),
      frame = '#4b4e4c';
    if (this.dmg(x, y + 1.8, z) < 0 || (s === 0 && Math.abs(u) < 4 && f < SHAFT.top)) return;
    // the band in front of every slab, all the way up: this is what tells how fast you fall
    put(ox, y - 0.15, oz, BAY, 0.62, 0.22, f % 5 ? '#b3ad9f' : '#6d7d84', { shell: 1, solid: 1, ao: 1, kind: K.plaster });
    if (k === 'g') {
      const c = GLASS[Math.abs(Math.round(u * 3 + f * 7 + s)) % 4];
      put(x, y + 1.84, z, w, FH - 0.6, 0.08, c, { shell: 1, ao: 1, sh: 0.9 + this.R() * 0.5 });
      this.solid(x, y + 0.1, z, side ? 0.14 : w, FH - 0.4, side ? w : 0.14);
      const [mx, mz] = this.at4(s, u, HALF - 0.08);
      put(mx, y + 1.84, mz, 0.08, FH - 0.6, 0.1, frame, { shell: 1, ao: 1 });
      put(mx, y + 1.2, mz, w, 0.08, 0.1, frame, { shell: 1, ao: 1 });
    } else if (k === 's' || k === 'b') {
      put(x, y + 0.42, z, w, 0.84, 0.16, '#97938a', { shell: 1, solid: 1, kind: K.plaster });
      if (k === 'b') {
        for (let j = 0; j < 5; j++) put(x, y + 1.08 + j * 0.5, z, w, 0.42, 0.06, ['#7a5f42', '#6b5138', '#8a7253'][j % 3], { kind: K.plank, ao: 0.9, shell: 1 });
        this.solid(x, y + 0.84, z, side ? 0.12 : w, 2.5, side ? w : 0.12);
      }
    }
    if (k !== 'g' && live) {
      // what is left of the frame, along the edges and never in the way
      const e = this.at4(s, u - w / 2 + 0.05, HALF - 0.12),
        g = this.at4(s, u + w / 2 - 0.05, HALF - 0.12);
      put(e[0], y + 1.75, e[1], 0.08, FH - TS, 0.08, frame);
      put(g[0], y + 1.75, g[1], 0.08, FH - TS, 0.08, frame);
      const n = this.at4(s, u + this.rr(-1.4, 1.4), HALF - 0.7);
      this.scrap(n[0], y + 0.05, n[1], 3, 0.8, ['#8fb0b4', '#b8ccd0', '#6b8086']);
    }
  }
  furnish(f) {
    const y = f * FH,
      R = (this.R = rng(500 + f * 17)),
      free = (x, z) => this.dmg(x, y - 0.1, z) > 0.8 && Math.abs(x) < 13 && Math.abs(z) < 13 && !(Math.abs(x) < 5.2 && Math.abs(z) < 5.2),
      lane = (x, z) => Math.abs(z - 10.4) < 1.6 || (Math.abs(x - 7) < 1.5 && z > -9) || Math.abs(x + 9.4) < 1.2;
    // the ceiling: rails, tubes that hang by one end, and cables. All of it close under the slab
    const c = y + FH - TS;
    for (let i = 0; i < 26; i++) {
      const x = this.rr(-12.6, 12.6),
        z = this.rr(-12.6, 12.6);
      if (this.dmg(x, c + 0.1, z) < 0.6 || (Math.abs(x) < 5 && Math.abs(z) < 5)) continue;
      const l = this.rr(0.2, 0.75);
      this.beam([x, c, z], [x + this.rr(-0.1, 0.1), c - l, z + this.rr(-0.1, 0.1)], 0.025, '#1b1917');
      if (i % 3 === 0) this.box(x, c - 0.12, z, 1.3, 0.08, 0.3, '#c8c8c0', { yaw: i % 2 ? 0 : 1.57, roll: this.rr(-0.12, 0.12) });
    }
    for (const x of [-11, 11]) this.box(x, c - 0.22, 0, 0.5, 0.34, 20, '#8b8f8c', { kind: K.metal });
    // desks in pairs, most of them pushed about
    for (const [x, z] of [[-12, 4.2], [-6.6, -11.4], [-2.4, -11.6], [2, -11.4], [11.6, -10.6], [11.6, 11.8], [-6.8, 7], [0, 6.6], [-11.8, -5.4], [4.8, -7.6]]) {
      const a = x + this.rr(-0.4, 0.4),
        b = z + this.rr(-0.4, 0.4),
        w = this.rr(-0.35, 0.35);
      if (!free(a, b) || lane(a, b) || R() < 0.15 || (f === TOP && Math.abs(a) < 4 && b < -8)) continue;
      this.box(a, y + 0.72, b, 1.7, 0.05, 0.85, this.pick(['#b7ae9c', '#a39a88', '#8c7a5e']), { yaw: w });
      this.solid(a, y, b, 1.6, 0.76, 0.8, w);
      for (const e of [-0.75, 0.75]) this.box(a + e * Math.cos(w), y + 0.36, b - e * Math.sin(w), 0.05, 0.7, 0.75, '#6f6d66', { yaw: w });
      this.box(a + 0.2, y + 0.95, b, 0.55, 0.36, 0.05, '#1d2022', { yaw: w + this.rr(-0.5, 0.5), roll: R() < 0.3 ? 1.2 : 0 });
      if (R() < 0.7) this.box(a - 0.3, y + 0.45, b + 0.85, 0.5, 0.9, 0.5, '#3c4144', { yaw: R() * 6, roll: R() < 0.4 ? 1.4 : 0 });
    }
    // low screens, cabinets along the core
    for (const [x, z, w] of [[-5.1, 2, 1.57], [5.1, -2.4, 1.57], [-1.4, 5.1, 0], [2.6, -5.1, 0]]) if (free(x * 1.07, z * 1.07) && !(f === TOP && z < -5)) this.box(x, y + 0.7, z, 1.8, 1.4, 0.45, this.pick(['#6f7a78', '#8a867a', '#5f6a64']), { yaw: w, solid: 1, kind: K.metal });
    // paper and plaster on the floor
    for (let i = 0; i < 120; i++) {
      const x = this.rr(-13, 13),
        z = this.rr(-13, 13),
        k = this.rr(0.06, 0.3);
      if (!free(x, z)) continue;
      if (i % 3) this.box(x, y + 0.012, z, 0.22, 0.012, 0.3, '#d8d5c8', { yaw: R() * 6, nb: 1, ao: 0.9 });
      else this.box(x, y + k * 0.16, z, k * 1.8, k * 0.4, k, this.pick(JUNK), { yaw: R() * 6, pitch: this.rr(-0.3, 0.3), roll: this.rr(-0.3, 0.3), nb: 1 });
    }
    // slabs that hang down in the holes
    for (const [x, g, z, rx, rz] of HOLES)
      if (g === f + 1)
        for (const s of [-1, 1]) {
          const E = [x + s * (rx - 0.1), c - 1.3, z + this.rr(-1, 1)];
          this.beam([x + s * (rx + 0.5), c - 0.05, E[2]], E, 0.2, C2, 0, { w: 1.5, ao: 0.6 });
          for (let j = 0; j < 4; j++) this.beam([E[0], E[1], E[2] + this.rr(-0.7, 0.7)], [E[0] - s * 0.1, E[1] - this.rr(0.3, 0.8), E[2] + this.rr(-0.7, 0.7)], 0.024, '#4a3529');
        }
  }
  // What hangs off the front. It is what tells how fast one falls, and some of it has to be flown round
  dress() {
    const Z = HALF + 0.35,
      rag = ['#b9a27a', '#8c3f35', '#5f7f8a', '#c9c4b5', '#7a6a86'];
    // slabs that have been balconies: x, floor, how far out
    for (const [x, f, d] of LEDGE) {
      const y = f * FH;
      this.box(x, y - 0.2, HALF + d / 2, 4.2, 0.34, d, C1, { shell: 1, solid: 1, ao: 1, kind: K.plaster, roll: 0.03 });
      this.box(x, y + 0.9, HALF + d - 0.1, 4.2, 0.07, 0.07, '#4b4e4c', { shell: 1, ao: 1 });
      for (let i = 0; i < 6; i++) this.box(x - 2 + i * 0.8, y + 0.4, HALF + d - 0.1, 0.05, 1, 0.05, '#4b4e4c', { ao: 1 });
      for (const s of [-1, 1]) this.beam([x + s * 1.7, y - 0.3, HALF + d], [x + s * 1.9, y - this.rr(1, 2), HALF + d + 0.3], 0.03, '#4a3529', 0, { ao: 1 });
    }
    // the cradle of the window cleaners, on its two cables
    const [gx, gf, gz] = CRADLE,
      gy = gf * FH + 1;
    this.box(gx, gy, gz, 5.4, 0.2, 1.1, '#c08a2c', { shell: 1, ao: 1, roll: 0.09 });
    for (const s of [-1, 1]) this.box(gx, gy + 0.6, gz + s * 0.52, 5.4, 0.9, 0.06, '#c08a2c', { shell: 1, ao: 1, roll: 0.09, kind: K.metal });
    this.solid(gx, gy - 0.3, gz, 5.4, 1.5, 1.2);
    for (const s of [-1, 1]) this.beam([gx + s * 2.5, gy + 0.9, gz], [gx + s * 2.4, N * FH + 0.6, gz], 0.05, '#2b2a28', 0, { ao: 1 });
    // curtains out of the open bays, and cables that have come loose
    for (let f = 3; f < 24; f++)
      for (let s = 0; s < 4; s++)
        for (let i = 0; i < 6; i++) {
          const k = this.kind(f, s, i),
            u = (i - 2.5) * BAY,
            [x, z] = this.at4(s, u + this.rr(-1.3, 1.3), Z),
            side = s % 2;
          if (!s && Math.abs(u) < 6 && f < SHAFT.top + 3) continue; // nothing hangs in front of the tear
          if (k !== 'g' && this.R() < (s ? 0.3 : 0.6)) {
            const h = this.rr(1.8, 4.4),
              w = this.rr(0.7, 1.6);
            this.box(x, f * FH + 1.2 - h / 2, z, side ? 0.05 : w, h, side ? w : 0.05, this.pick(rag), { ao: 1, [side ? 'pitch' : 'roll']: this.rr(-0.1, 0.1), nb: 1 });
          }
          if (!s && this.R() < 0.14) this.beam([x, f * FH, z + 0.1], [x + this.rr(-1, 1), f * FH - this.rr(5, 15), z + this.rr(0.1, 0.5)], 0.05, '#23221f', 0, { ao: 1 });
        }
  }
  top() {
    const y = N * FH;
    this.slab(y, -HALF, HALF, -HALF, HALF, { a: '#5f5c56', ka: 0, ext: 1, p: { rebar: 1, step: 3 } });
    for (const s of [0, 1, 2, 3]) {
      const [x, z] = this.at4(s, 0, HALF - 0.15);
      this.panel({ ax: s % 2 ? 'x' : 'z', c: s % 2 ? x : z, u0: -HALF, u1: HALF, v0: y, v1: y + 1.1, t: 0.26, A: { col: '#a8a497', ext: 1, kind: K.plaster }, B: { col: '#a8a497', ext: 1, kind: K.plaster }, rim: 1, step: 3 });
    }
    this.box(-2, y + 1.7, -1, 8, 3.4, 7, '#8f8b80', { shell: 1, solid: 1, kind: K.plaster, ao: 1 });
    // the relay: a mast on the roof that can be seen from everywhere
    const m = [-2, y + 3.4, -1];
    for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) this.beam([m[0] + a, m[1], m[2] + b], [m[0] + a * 0.3, m[1] + 13, m[2] + b * 0.3], 0.09, '#8e3a2c', 0, { shell: 1, ao: 1 });
    for (let i = 0; i < 9; i++) {
      const w = 1 - i * 0.075;
      this.box(m[0], m[1] + 0.6 + i * 1.45, m[2], w, 0.06, w, i % 2 ? '#c9c4b8' : '#8e3a2c', { shell: 1, ao: 1 });
      this.beam([m[0] - w / 2, m[1] + 0.6 + i * 1.45, m[2] - w / 2], [m[0] + w / 2 - 0.05, m[1] + 2.05 + i * 1.45, m[2] - w / 2 + 0.04], 0.05, '#8e3a2c', 0, { shell: 1, ao: 1 });
    }
    this.solid(m[0], m[1], m[2], 0.9, 13, 0.9);
    this.cyl(m[0] + 0.7, m[1] + 9.5, m[2], 0.7, 0.3, '#c9c4b8', { axis: 'x', ao: 1 });
    this.box(6, y + 0.6, 6, 2.4, 1.2, 1.6, '#7f8583', { shell: 1, solid: 1, kind: K.metal, ao: 1 });
    this.box(7, y + 0.6, -6, 3, 1.2, 2, '#7f8583', { shell: 1, solid: 1, kind: K.metal, ao: 1 });
  }
}

// ---- the market: the loop ----
const BZ = -7.6, // the front wall of hall B
  AZ = -5, // the back wall of hall A
  AE = 6.4, // the end wall of hall A
  D0 = -48, // the shutter at the far end of the deck
  HB = -23, // the back wall of hall B
  CR = -26.6, // the back wall of the corridor
  RB = -34.6, // the back wall of the last room
  AX = 6,
  BX = 8;
export const POST = [2.6, DECK, -31.4]; // the firing post
export const DOORS = { b: [5, HB], room: [-5, CR] };
const WHITE = '#d9d3c0',
  OCHRE = '#c79a45',
  BLUE = '#6f97a6';
class Market extends Kept {
  at4(s, u, n) {
    return [[u, n], [n, u], [u, -n], [-n, u]][s];
  }
  make() {
    const T1 = 0.4,
      brick = { col: '#8a5a45', kind: K.brick, ext: 1 },
      inn = (v0, col = '#b1a98f') => ({ col, kind: K.plaster, v0 }),
      shell = (ax, c, u0, u1, v0, v1, out, o = {}) => this.panel({ ax, c, u0, u1, v0, v1, t: T1, [out > 0 ? 'A' : 'B']: brick, [out > 0 ? 'B' : 'A']: inn(o.v ?? 0, o.col), E: '#80594a', ek: 6, O: '#6e6a62', rim: 1, step: 3.4, rebar: 0, ops: o.ops || [], ...o.p });
    this.hole(0, ROOF, 0, WIDE, 1.2, WIDE, { p: 4, n: 0.45, lit: 1.25 }).hole(0.3, ROOF, BACK, WIDE + 0.2, 1.2, WIDE + 0.2, { p: 4, n: 0.45, lit: 1.25 });
    for (const [f, a, b, c, d] of [[0, -AX, AX, D0, AZ], [1, -BX, BX, HB, BZ], [2, -BX, BX, CR, HB], [3, -BX, BX, RB, CR]]) this.room(f, a, b, c, d, {});
    // ---- the deck ----
    this.box(0, -1.45, (D0 + AE) / 2, AX * 2 + 1, 2.9, AE - D0 + 1, '#6d6a62', { shell: 1, solid: 1, ao: 0.6 });
    for (let z = D0; z < AE - 1; z += 5.44) this.slab(0.02, -AX, AX, z, Math.min(AE, z + 5.44), { a: '#6f6c64', t: 0.04, p: { ghost: 1, B: null, whole: 1 } });
    for (const s of [-1, 1]) {
      this.panel({ ax: 'x', c: s * (AX + 0.2), u0: D0, u1: AZ, v0: -0.4, v1: DECK - 0.6, t: T1, [s > 0 ? 'A' : 'B']: brick, [s > 0 ? 'B' : 'A']: { col: '#9b9787', kind: K.paint }, step: 4, whole: 1 });
      // vents high up with bars in them: light, and no way through
      for (let z = D0 + 6; z < AZ - 3; z += 8) this.glowbox(s * (AX + 0.01), 2.95, z, 0.06, 0.4, 1.7);
    }
    this.panel({ ax: 'z', c: D0, u0: -AX, u1: AX, v0: -0.4, v1: DECK - 0.6, t: 0.3, A: { col: '#59605e', kind: K.metal }, B: { col: '#59605e', kind: K.metal, ext: 1 }, whole: 1 });
    // its roof is the floor of hall B, and covers the gap between the houses too
    this.slab(DECK, -BX, BX, RB, BZ, { t: 0.6, a: '#7d7260', p: { whole: 1 } });
    this.slab(DECK - 0.05, -AX - 0.4, AX + 0.4, BZ, AZ, { t: 0.55, a: '#6f6c64', p: { whole: 1 } });
    this.slab(DECK, -AX - 0.4, AX + 0.4, D0, RB, { t: 0.6, a: '#6f6c64', ext: 1, p: { whole: 1 } });
    for (let z = D0 + 5; z < AZ - 2; z += 6.4)
      for (const s of [-1, 1]) {
        this.box(s * 4.3, 1.8, z, 0.5, 3.6, 0.5, '#b0ab9c', { shell: 1, solid: 1, kind: K.paint });
        this.box(s * 4.3, 0.6, z, 0.54, 0.5, 0.54, '#b8a23c', { ao: 0.7 });
      }
    for (const [x, z, c] of [[-5.1, -38, '#5d6a72'], [5.1, -30, '#7a5a46'], [-5.1, -20.5, '#6b6f58'], [5.1, -15.5, '#8a8577']]) this.car(x, z, c);
    this.scrap(0, 0.05, -26, 26, 4.6, JUNK, { sz: 4 });
    // a yellow line on the floor that leads to the light
    for (let z = D0 + 3; z < -1; z += 3) this.box(0, 0.05, z, 0.16, 0.012, 1.7, '#c9b04a', { ao: 1, nb: 1 });
    // ---- hall A ----
    shell('z', AZ + 0.2, -AX - 0.4, AX + 0.4, DECK - 0.6, ROOF, -1); // over the deck
    shell('z', AE + 0.2, -AX - 0.4, AX + 0.4, -0.4, ROOF, 1);
    for (const s of [-1, 1]) {
      shell('x', s * (AX + 0.2), AZ, AE, -0.4, ROOF, s);
      this.panel({ ax: 'x', c: s * (AX + 0.2), u0: BZ, u1: AZ, v0: DECK - 0.6, v1: DECK + 0.3, t: 0.3, A: brick, B: brick, rim: 1, whole: 1 });
    }
    this.slab(ROOF + 0.3, -AX - 0.4, AX + 0.4, AZ, AE + 0.4, { a: '#5f5c56', ka: 0, b: '#a39d8c', ext: 1, p: { rebar: 1, step: 2 } });
    // broken stalls and the slab that came down along the end wall
    this.heap(0, 4.6, 2.2, 1.3, '#857c6e', { y: 0, ao: 0.9 });
    for (const s of [-1, 1]) {
      this.box(s * 5, 0.5, -2.8, 1.4, 1, 1.6, '#7a5f42', { solid: 1, kind: K.plank });
      this.box(s * 5, 0.5, 2.6, 1.4, 1, 1.6, '#8a7253', { solid: 1, kind: K.plank });
      this.beam([s * 5.8, ROOF - 1.2, -4.6], [s * 5.8, ROOF - 1.2, 6], 0.24, '#5a5c58', 0, { shell: 1 });
    }
    this.sign(0, 7.4, AE - 0.05, 5.6, 1.6);
    // ---- hall B ----
    shell('z', BZ - 0.2, -BX - 0.4, BX + 0.4, DECK - 0.6, ROOF, 1, { v: DECK, col: WHITE });
    // each room has its own colour: the hall is whitewashed, the corridor is yellow, the last room is blue
    for (const s of [-1, 1]) {
      shell('x', s * (BX + 0.2), HB, BZ, DECK - 0.6, ROOF, s, { v: DECK, col: WHITE });
      shell('x', s * (BX + 0.2), CR, HB, DECK - 0.6, ROOF, s, { v: DECK, col: OCHRE });
      shell('x', s * (BX + 0.2), RB, CR, DECK - 0.6, ROOF, s, { v: DECK, col: BLUE });
    }
    shell('z', RB - 0.2, -BX - 0.4, BX + 0.4, DECK - 0.6, ROOF, -1, { v: DECK, col: BLUE });
    this.slab(ROOF + 0.3, -BX - 0.4, BX + 0.4, RB - 0.4, BZ, { a: '#6d4a3c', ka: 0, b: '#a39d8c', ext: 1, p: { rebar: 1, step: 2.4 } });
    // the wall at the back of the hall with its one door, the corridor, and the last room
    const [bx] = DOORS.b,
      [rx] = DOORS.room,
      wall = (c, x, v1, A, B) => this.panel({ ax: 'z', c: c, u0: -BX, u1: BX, v0: DECK, v1, t: 0.24, ops: [[x - 1.35, x + 1.35, DECK, DECK + 2.9]], A: inn(DECK, A), B: inn(DECK, B), E: '#80594a', ek: 6, O: '#5d584e', step: 3, whole: 1 });
    wall(HB, bx, ROOF, WHITE, OCHRE);
    wall(CR, rx, DECK + 3.6, OCHRE, BLUE);
    // light through both doors: a lit window stands straight across from each, and the frames are pale
    for (const [x, z] of [[bx, HB], [rx, CR]]) {
      for (const s of [-1, 1]) this.box(x + s * 1.44, DECK + 1.5, z, 0.18, 3, 0.36, '#c9bfa2', { shell: 1, ao: 0.9, sh: 1 });
      this.box(x, DECK + 3, z, 3.06, 0.2, 0.36, '#c9bfa2', { shell: 1, ao: 0.9, sh: 1 });
    }
    this.glowbox(bx, DECK + 1.9, CR + 0.16, 2.2, 1.5, 0.06);
    this.light(this.rf[1][0], bx, DECK + 1.5, HB + 0.3, 0, 1, 6, 1.1);
    this.light(this.rf[2][0], bx, DECK + 1.9, CR + 0.3, 0, 1, 7, 1.4);
    this.light(this.rf[2][0], rx, DECK + 2.6, CR + 0.4, 0, 1, 5, 1.1);
    // shelves along the hall, what is left of a shop
    for (const [x, z, n] of [[-7.35, -13, 3], [7.35, -17.2, 3], [-2.6, -22.4, 2]]) {
      const zed = n === 2;
      for (let k = 0; k < 4; k++) this.box(x, DECK + 0.25 + k * 0.62, z, zed ? 3 : 0.6, 0.06, zed ? 0.6 : 2.6, '#6f7a78', { kind: K.metal });
      for (let k = 0; k < 11; k++) this.box(x + (zed ? this.rr(-1.3, 1.3) : this.rr(-0.15, 0.15)), DECK + 0.42 + (k % 4) * 0.62, z + (zed ? 0 : this.rr(-1.1, 1.1)), 0.26, 0.3, 0.26, this.pick(['#8c3f35', '#b8a23c', '#5f7f8a', '#c9c4b5']), { nb: 1 });
      this.solid(x, DECK, z, zed ? 3 : 0.6, 2.2, zed ? 0.6 : 2.6);
    }
    this.slab(DECK + 3.9, -BX, BX, RB, HB, { a: '#6f6c64', p: { whole: 1 } });
    this.light(this.rf[2][0], bx, DECK + 1.4, HB, 0, -1, 9, 1.1);
    this.light(this.rf[3][0], rx, DECK + 1.4, CR, 0, -1, 6, 0.5);
    // two windows with bars in the last room, so that one can see what is in there
    for (const x of [-4.6, 0, 5.4]) {
      this.glowbox(x, DECK + 2.2, RB + 0.03, 1.8, 1, 0.06);
      this.light(this.rf[3][0], x, DECK + 2.2, RB, 0, 1, 3, 1);
    }
    // things in the hall, all along the walls
    for (const [x, z, w, h, d, c] of [[-7.2, -9.6, 1.2, 1.1, 2.2, '#7a5f42'], [-7.2, -17, 1.2, 1.1, 2.6, '#6b5138'], [7.2, -11, 1.2, 1.1, 2.8, '#7a5f42'], [-6.4, -21.9, 2.6, 2, 0.9, '#5f6a64']]) this.box(x, DECK + h / 2, z, w, h, d, c, { solid: 1, kind: K.plank });
    for (const s of [-1, 1]) for (const z of [-9, -14, -19]) this.box(s * 7.75, DECK + 3.4, z, 0.5, 6.7, 0.5, '#b0ab9c', { shell: 1, solid: 1, kind: K.plaster });
    this.scrap(0, DECK + 0.05, -14, 30, 5.5, JUNK, { sz: 1.2 });
    this.scrap(0, DECK + 0.05, -30, 18, 5.5, JUNK, { sz: 0.5 });
    this.box(-7.4, DECK + 0.9, -24.8, 0.8, 1.8, 2.4, '#6f7a78', { solid: 1, kind: K.metal });
    // The kerb the skylights stood in: pale concrete, knocked to pieces, with the bars bent up out of it
    const edge = (x, z, w) => {
      for (let k = 0; k < 4; k++)
        for (let u = -w - 0.4; u < w + 0.4; ) {
          const l = this.rr(0.5, 1.5),
            v = u + l / 2,
            n = w + 0.5,
            h = this.R() < 0.2 ? 0.08 : this.rr(0.26, 0.5),
            [a, b] = this.at4(k, v, n);
          if (this.dmg(x + a, ROOF + 0.1, z + b) > 0.1) this.box(x + a, ROOF + 0.3 + h / 2, z + b, k % 2 ? 0.45 : l - 0.05, h, k % 2 ? l - 0.05 : 0.45, this.pick(['#a39d8e', '#958f81', '#aea797']), { ao: 1, sh: 0.95, yaw: this.rr(-0.06, 0.06), roll: this.rr(-0.05, 0.05), kind: K.plaster });
          if (this.R() < 0.55) this.beam([x + a * 0.96, ROOF + 0.2, z + b * 0.96], [x + a * this.rr(0.72, 0.9), ROOF + this.rr(0.5, 1.3), z + b * this.rr(0.72, 0.9)], 0.035, '#5a3a29', 0, { ao: 1 });
          u += l;
        }
      for (let i = 0; i < 16; i++) {
        const a = this.R() * 6.28,
          q = w + this.rr(0.9, 2.2),
          k = this.rr(0.12, 0.4);
        if (Math.abs(Math.cos(a) * q) < 5.6) this.box(x + Math.cos(a) * q, ROOF + 0.33 + k * 0.2, z + Math.sin(a) * q, k * 1.7, k * 0.5, k, '#c2bba8', { ao: 1, nb: 1, yaw: a * 3, pitch: this.rr(-0.3, 0.3) });
      }
    };
    edge(0, 0, WIDE);
    edge(0.3, BACK, WIDE + 0.2);
    // The red cloth over the edge of the second one: an awning that has blown up there. It hangs into the hall too, so it is seen from both sides
    for (let i = 0; i < 5; i++) {
      const z = BACK - 2 + i * 0.95,
        h = 2.6 + (i % 3) * 0.7;
      this.box(0.3 + WIDE + 1.5, ROOF + 0.72 - (i % 2) * 0.05, z, 3, 0.05, 0.97, i % 2 ? '#c23a2a' : '#d9d2ba', { ao: 1, sh: 1.2, roll: 0.05 });
      this.box(0.3 + WIDE + 0.02, ROOF + 0.7 - h / 2, z, 0.05, h, 0.97, i % 2 ? '#c23a2a' : '#d9d2ba', { ao: 1, sh: 1.2, roll: 0.05 });
    }
  }
  room(f, x0, x1, z0, z1, o) {
    const r = { f, x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2, ops: [], ...o };
    this.rf[f] = [r];
    return r;
  }
  at(x, y, z) {
    const f = !this.rf[3] ? 9 : y < DECK - 0.7 || z > AZ - 0.3 ? 0 : z > HB ? 1 : z > CR ? 2 : 3;
    return this.rf[f] ? this.rf[f][0] : null;
  }
  ao(...a) {
    return Math.min(1, Math.max(0.24, (super.ao(...a) - 0.6) * 1.7 + 0.34));
  }
  glowbox(x, y, z, w, h, d) {
    this.box(x, y, z, w, h, d, '#dfe3dc', { ao: 1, sh: 1.5 });
    const long = d > w;
    for (let i = 0; i < 7; i++) this.box(x + (long ? 0 : ((i + 0.5) / 7 - 0.5) * w), y, z + (long ? ((i + 0.5) / 7 - 0.5) * d : 0), long ? 0.14 : 0.05, h, long ? 0.05 : 0.14, '#2b2a28', { ao: 0.6 });
  }
  car(x, z, c) {
    instead(this, () => {
      this.box(x, 0.62, z, 1.6, 0.6, 4, c, { ao: 0.5, kind: K.metal });
      this.box(x, 1.12, z - 0.2, 1.44, 0.5, 2, '#22282b', { ao: 0.5, tx: 0.86, tz: 0.7 });
      for (const a of [-0.7, 0.7]) for (const b of [-1.25, 1.25]) this.cyl(x + a, 0.3, z + b, 0.3, 0.2, '#1a1917', { axis: 'x', det: 1, seg: 10 });
    });
    shape(this, this.dt, x < 0 ? 'left' : 'sedan', x, 0.05, z, z % 2 ? 0 : Math.PI, c, 0, 0.1, 0.3, 0.9);
    this.solid(x, 0, z, 1.6, 1.35, 4);
  }
  sign(x, y, z, w, h) {
    this.box(x, y, z, w, h, 0.06, '#394f45', { ao: 1 });
    for (let i = 0; i < 6; i++) this.box(x - w / 2 + 0.7 + i * 0.85, y + (i % 2 ? 0.1 : -0.05), z - 0.05, 0.5, 0.8 - (i % 3) * 0.12, 0.03, '#d9d2ba', { ao: 1 });
  }
}

// ---- everything round about, one mesh ----
class Quarter extends Kept {
  // an office block that is shut: the glass is boarded or black with soot, and nothing of it looks like a way in. skel: floors on top
  // that have lost their walls and stand open, half of them gone
  office(x, z, w, d, n, o = {}) {
    const h = 3.5,
      y0 = this.gy(x, z),
      H = n * h,
      col = o.col || '#9c988c',
      band = o.band || '#b3ad9f';
    this.box(x, y0 + H / 2 - 2, z, w, H + 4, d, col, { shell: 1, solid: 1, ao: 0.9, kind: K.plaster });
    for (let f = 0; f < n; f++) {
      const y = y0 + f * h + 1.9,
        c = this.pick(o.glass || GLASS);
      this.box(x, y, z, w + 0.1, 1.75, d + 0.1, c, { shell: 0, ao: 1, sh: 0.8 + this.R() * 0.5 });
      this.box(x, y - 1.35, z, w + 0.3, 0.7, d + 0.3, f % 4 ? band : col, { shell: 1, ao: 1, kind: K.plaster });
      // boards, curtains and soot in some of the windows
      for (let i = 0; i < (w + d) / 5; i++) {
        const s = (this.R() * 4) | 0,
          l = s % 2 ? d : w,
          u = this.rr(-l / 2 + 1.5, l / 2 - 1.5),
          [a, b] = [[u, d / 2 + 0.08], [w / 2 + 0.08, u], [u, -d / 2 - 0.08], [-w / 2 - 0.08, u]][s],
          g = this.rr(1.2, 2.6);
        this.box(x + a, y + 0.05, z + b, s % 2 ? 0.08 : g, 1.6, s % 2 ? g : 0.08, this.pick(['#7a5f42', '#8a7253', '#c2bba8', '#1d1c1a', '#8f8a7e']), { ao: 1, nb: 1 });
      }
    }
    for (const s of [0, 1, 2, 3]) {
      const l = s % 2 ? d : w,
        k = Math.round(l / 3.6);
      for (let i = 0; i <= k; i++) {
        const u = -l / 2 + (i / k) * l,
          [a, b] = [[u, d / 2 + 0.12], [w / 2 + 0.12, u], [u, -d / 2 - 0.12], [-w / 2 - 0.12, u]][s];
        this.box(x + a, y0 + H / 2, z + b, 0.42, H, 0.42, band, { shell: 1, ao: 1, kind: K.plaster });
      }
    }
    // the floors on top
    let a = w,
      b = d,
      cx = x,
      cz = z;
    for (let f = 0; f <= (o.skel || 0); f++) {
      const y = y0 + H + f * h;
      this.box(cx, y + 0.1, cz, a, 0.3, b, C2, { shell: 1, solid: 1, ao: 1, kind: K.plaster });
      if (f === (o.skel || 0)) break;
      const na = a * this.rr(0.68, 0.95),
        nb = b * this.rr(0.68, 0.95),
        nx = cx + ((a - na) / 2) * (o.lean ?? 1),
        nz = cz + ((b - nb) / 2) * (this.R() < 0.5 ? -1 : 1);
      for (const i of [-1, 0, 1]) for (const j of [-1, 1]) this.box(nx + (i * (na - 1)) / 2, y + h / 2, nz + (j * (nb - 1)) / 2, 0.5, h, 0.5, C1, { shell: 1, solid: 1, ao: 1, kind: K.plaster });
      for (let i = 0; i < 5; i++) {
        const p = cx - (a / 2) * (o.lean ?? 1),
          q = cz + this.rr(-b / 2, b / 2);
        this.beam([p, y + 0.1, q], [p + this.rr(-0.8, 0.8), y - this.rr(-1.2, 1.4), q + this.rr(-0.5, 0.5)], 0.05, '#4a3529', 0, { ao: 1 });
      }
      (a = na), (b = nb), (cx = nx), (cz = nz);
    }
    if (o.heap) this.heap(x + o.heap[0], z + o.heap[1], o.heap[2], o.heap[2] * 0.4, '#7d7466', { y: this.gy(x + o.heap[0], z + o.heap[1]) - 0.2, ao: 1 });
  }
  // a low house with a roof of tiles
  low(x, z, w, d, n, yaw, col) {
    const y = this.gy(x, z),
      h = n * 3;
    this.box(x, y + h / 2 - 1, z, w, h + 2, d, col, { shell: 1, solid: 1, ao: 0.95, yaw, kind: K.brick });
    this.box(x, y + h + 1.2, z, w + 0.7, 2.5, d + 0.7, this.pick(['#7a4a3a', '#6b4a40', '#5d5650']), { shell: 1, ao: 1, yaw, tz: 0.08 });
    for (let f = 0; f < n; f++) this.box(x, y + f * 3 + 1.7, z, w * 0.82, 1.2, d + 0.08, '#2a2c2c', { ao: 1, yaw });
    for (let i = 0; i < 4; i++) this.box(x + (i - 1.5) * w * 0.27 * Math.cos(yaw), y + h / 2, z - (i - 1.5) * w * 0.27 * Math.sin(yaw), w * 0.12, h, d + 0.14, col, { ao: 1, yaw });
  }
  // The frame of a house that never got finished: floors, columns and a shaft for the lifts. All of it stands open. One of them lies up here,
  // on the squad's floor, behind a wall with two windows
  frame() {
    const { x, z, w, d } = BARE;
    for (let f = 0; f <= TOP + 1; f++) this.box(x, f * FH - 0.15, z, w, 0.3, d, f % 2 ? C2 : C1, { shell: 1, solid: 1, ao: 0.85, kind: K.plaster });
    const y0 = this.gy(x, z) - 1,
      H = (TOP + 1) * FH - y0;
    for (const a of [-1, -0.34, 0.34, 1]) for (const b of [-1, -0.34, 0.34, 1]) this.box(x + a * (w / 2 - 0.5), y0 + H / 2, z + b * (d / 2 - 0.5), 0.6, H + 2.2, 0.6, C1, { shell: 1, solid: 1, ao: 0.8, kind: K.plaster });
    this.box(x - 4, y0 + H / 2, z - 3, 4.4, H + 3, 5, '#8f8b80', { shell: 1, solid: 1, ao: 0.75, kind: K.plaster });
    for (let i = 0; i < 16; i++) for (const s of [-1, 1]) this.beam([x + s * (w / 2 - 0.5), H + y0 + 1, z + (i / 15 - 0.5) * (d - 1)], [x + s * (w / 2 - 0.5) + this.rr(-0.3, 0.3), H + y0 + this.rr(1.6, 2.8), z + (i / 15 - 0.5) * (d - 1)], 0.05, '#4a3529', 0, { ao: 1 });
    // the wall with the two windows
    const wx = x + w / 2 - 0.2,
      y = TOP * FH,
      col = '#a5695a';
    let u = z - d / 2;
    for (const [a, b] of [...BARE.win.map((v) => [v - 1.8, v + 1.8]), [z + d / 2, 0]]) {
      this.box(wx, y + 1.75, (u + a) / 2, 0.3, 3.5, a - u, col, { shell: 1, solid: 1, ao: 0.9, kind: K.brick });
      if (b) {
        this.box(wx, y + 0.4, (a + b) / 2, 0.3, 0.8, b - a, col, { shell: 1, solid: 1, ao: 0.9, kind: K.brick });
        for (let i = 0; i < 3; i++) this.box(wx - 0.4, y + 0.95 + (i % 2) * 0.02, a + 0.5 + i * 1.2, 0.5, 0.26, 0.9, '#8a7d5e', { ao: 0.9 });
      }
      u = b;
    }
    // pallets, sacks and a plank on the other floors, and nets that flap from the edges
    for (let i = 0; i < 26; i++) {
      const f = 1 + ((this.R() * (TOP - 1)) | 0);
      this.box(x + w / 2 + 0.15, f * FH - 1.7, z + this.rr(-d / 2 + 2, d / 2 - 2), 0.05, 3.1, this.rr(1.5, 4), this.pick(['#4f6b57', '#6f7a5c', '#8f8a7e']), { ao: 1, nb: 1, pitch: this.rr(-0.06, 0.06) });
    }
  }
  // the chimney of the boiler house, red and white: what hangs down into the picture when one is on one's back over the market
  chimney(x, z) {
    const y = this.gy(x, z);
    for (let i = 0; i < 12; i++) this.cyl(x, y + 3.2 + i * 6.4, z, 3.1 - i * 0.12, 6.4, i % 2 ? '#d8d2c2' : '#b0402f', { shell: 1, ao: 1, seg: 14 });
    this.solid(x, y, z, 5, 77, 5);
    this.box(x + 10, y + 3, z + 10, 14, 9, 12, '#8a5a45', { shell: 1, solid: 1, ao: 1, kind: K.brick });
  }
  tram(x, z) {
    const y = this.gy(x, z);
    for (const s of [-0.75, 0.75]) this.rail(z + s);
    for (const [u, v, a, c] of [[0, 0, 0.02, '#a8483a'], [14.6, 0.7, 0.13, '#a8483a']]) {
      const X = x + u,
        Z = z + v;
      this.box(X, y + 0.55, Z, 12.6, 0.7, 2.3, '#2b2a28', { shell: 1, yaw: a, ao: 0.7 });
      this.box(X, y + 1.5, Z, 13.4, 1.3, 2.6, c, { shell: 1, yaw: a, ao: 1, kind: K.metal });
      this.box(X, y + 2.6, Z, 13.2, 1, 2.5, '#22282b', { shell: 1, yaw: a, ao: 1 });
      this.box(X, y + 3.3, Z, 13.4, 0.5, 2.6, '#d8d2c2', { shell: 1, yaw: a, ao: 1, kind: K.metal });
      for (let i = 0; i < 8; i++) this.box(X + (i - 3.5) * 1.75 * Math.cos(a), y + 2.6, Z - (i - 3.5) * 1.75 * Math.sin(a), 0.2, 1.05, 2.64, '#d8d2c2', { yaw: a, ao: 1 });
      this.solid(X, y, Z, 13.4, 3.6, 2.6, a);
    }
  }
  rail(z) {
    for (let x = -118; x < 126; x += 8) this.box(x + 4, (this.gy(x + 1, z) + this.gy(x + 7, z)) / 2 + 0.17, z, 8, 0.08, 0.12, '#5b5148', { ao: 1, nb: 1 });
  }
  outer() {
    // the rest of the quarter, from the square and outwards
    this.D = [];
    this.office(-98, 14, 22, 24, 13, { skel: 3, lean: -1, col: '#a39a88', heap: [16, 4, 6] });
    this.office(-94, 66, 24, 20, 9, { skel: 2, col: '#8f9488', band: '#a7a08c' });
    this.office(-44, -56, 26, 18, 14, { skel: 3, col: '#8d8a86', band: '#c2bba8' });
    this.cut(this.W.ruinMat, 'w');
    this.office(2, -62, 34, 16, 9, { skel: 1, lean: -1, col: '#a58a70', band: '#b8a88c', heap: [6, 13, 6] });
    this.office(102, -12, 22, 26, 13, { skel: 4, col: '#97a0a0', band: '#c9c4b5' });
    this.office(106, 34, 20, 20, 8, { skel: 2, lean: -1, col: '#a7a08c', heap: [-14, 3, 5] });
    this.chimney(54, 77);
    this.cut(this.W.ruinMat, 'e');
    this.office(-22, 108, 30, 18, 12, { skel: 3, col: '#9c988c', band: '#8a8274' });
    this.office(30, 112, 36, 18, 7, { skel: 2, lean: -1, col: '#a58a70', band: '#c2bba8' });
    this.office(-70, 104, 22, 20, 7, { skel: 1, col: '#8f9488' });
    for (const [x, z, w, d, n, a, c] of [[72, 108, 14, 9, 3, 0.1, '#a58a70'], [92, 110, 12, 9, 2, 0, '#b8a88c'], [112, 104, 13, 9, 3, 1.5, '#9a7a68'], [-112, 100, 13, 9, 2, 1.5, '#a39a88'], [-114, -20, 12, 9, 3, 1.57, '#a58a70'], [-116, -44, 14, 9, 2, 1.5, '#b8a88c'], [-84, -62, 13, 9, 3, 0, '#9a7a68'], [36, -66, 12, 9, 3, 0.05, '#a58a70'], [120, -48, 13, 9, 3, 1.57, '#b8a88c'], [-90, -36, 12, 9, 2, 0.1, '#a39a88'], [124, 62, 12, 9, 2, 1.5, '#a58a70']]) this.low(x, z, w, d, n, a, c);
    this.cut(this.W.ruinMat, 's');
    // the streets: wrecks along the kerbs, lamps, the tram that stopped, and lines on the asphalt
    this.tram(26, 58);
    for (let i = 0; i < 26; i++) {
      const [x, z, a] = i < 13 ? [-112 + i * 18.5 + this.rr(-4, 4), i % 2 ? 27.5 : 50.5, 1.57 + this.rr(-0.5, 0.5)] : [i % 2 ? -77 + this.rr(-2, 2) : 84 + this.rr(-2, 2), -56 + (i - 13) * 13 + this.rr(-3, 3), this.rr(-0.4, 0.4)];
      if (Math.abs(x) < 38 && z > 20) continue;
      const y = this.gy(x, z),
        c = this.pick(['#6b4230', '#59463a', '#4f4a44', '#5d6a72', '#7a5a46', '#8a8577']);
      this.box(x, y + 0.72, z, 1.8, 0.8, 4.2, c, { shell: 1, yaw: a, solid: 1, ao: 1, kind: K.metal });
      this.box(x, y + 1.3, z, 1.5, 0.5, 2, '#26221f', { yaw: a, ao: 1, tx: 0.84, tz: 0.7 });
    }
    for (let x = -108; x < 124; x += 19)
      for (const z of [24.6, 53]) {
        if (Math.abs(x) < 30) continue;
        const y = this.gy(x, z),
          s = z < 40 ? 1 : -1;
        this.cyl(x, y + 3.9, z, 0.09, 7.8, '#4b4e4c', { shell: 1, ao: 1, solid: 1, seg: 7 });
        this.beam([x, y + 7.7, z], [x, y + 8, z + s * 1.9], 0.09, '#4b4e4c', 0, { ao: 1 });
        this.box(x, y + 7.95, z + s * 2, 0.24, 0.12, 0.6, '#c9c4b5', { ao: 1 });
      }
    for (let x = -112; x < 128; x += 6) this.box(x, this.gy(x, 39) + 0.16, 39, 2.6, 0.02, 0.16, '#a7a294', { ao: 1, nb: 1 });
    for (const x of [-77, 84]) for (let z = -70; z < 20; z += 6) this.box(x, this.gy(x, z) + 0.16, z, 0.16, 0.02, 2.6, '#a7a294', { ao: 1, nb: 1 });
    for (const [x, z] of [[-60, 40], [64, 38]]) for (let i = 0; i < 7; i++) this.box(x, this.gy(x, z) + 0.16, z - 9 + i * 3, 3, 0.02, 1.2, '#a7a294', { ao: 1, nb: 1 });
  }
  make() {
    const [a, b] = [this.W, this];
    // a block with floors that stand open: what the war has left of the street
    const block = (x, z, w, d, n, o = {}) => {
      const h = 3.4,
        y0 = o.y ?? this.gy(x, z),
        L = [[w, 0, d / 2, 0], [w, 0, -d / 2, 0], [d, w / 2, 0, 1], [d, -w / 2, 0, 1]];
      this.D = [];
      for (const q of o.hit || []) this.hole(x + q[0], y0 + q[1], z + q[2], q[3], q[4], q[5], { lit: 0.6, n: 1.4 });
      for (let i = 0; i <= n; i++) this.slab(y0 + i * h + 0.1, x - w / 2 + 0.2, x + w / 2 - 0.2, z - d / 2 + 0.2, z + d / 2 - 0.2, { a: i === n ? '#5f5c56' : '#77736a', ka: 0, t: 0.25, ext: i === n, p: { step: 3.6 } });
      for (const [l, px, pz, ax] of L) {
        const m = Math.max(2, Math.round(l / 4)),
          ops = [];
        for (let f = 0; f < n; f++) for (let k = 0; k < m; k++) ops.push([(ax ? z : x) - l / 2 + ((k + 0.5) / m) * l - 0.8, (ax ? z : x) - l / 2 + ((k + 0.5) / m) * l + 0.8, y0 + f * h + 1, y0 + f * h + 2.7]);
        this.panel({ ax: ax ? 'x' : 'z', c: ax ? x + px : z + pz, u0: (ax ? z : x) - l / 2, u1: (ax ? z : x) + l / 2, v0: y0 - 2.5, v1: y0 + n * h + 0.8, t: 0.34, ops, A: { col: o.col || '#a39a88', kind: o.kind ?? K.plaster, ext: 1 }, B: { col: o.col || '#a39a88', kind: o.kind ?? K.plaster, ext: 1 }, E: '#80594a', O: '#4b463e', rim: 1, step: 5 });
      }
      this.solid(x, y0 - 3, z, w, 3.1, d);
      if (o.heap) this.heap(x + o.heap[0], z + o.heap[1], o.heap[2], o.heap[3], '#7d7466', { y: this.gy(x + o.heap[0], z + o.heap[1]) - 0.2, ao: 1 });
    };
    // Its frame is the tower's: the square is out along +z
    block(52, 8, 20, 22, 9, { col: '#9c988c', kind: K.panel, hit: [[-8, 28, 10, 8, 7, 7], [9, 12, 8, 3, 4, 4]], heap: [-4, 14, 5, 2.4] }); // the other end of the bridge
    block(-64, 58, 22, 16, 4, { col: '#a58a70', hit: [[6, 13, -6, 7, 5, 6]] }); // the gun on its roof looks over the market from one side
    block(72, 66, 22, 18, 5, { col: '#8f9488', hit: [[-7, 17, 6, 7, 5, 6]] }); // and from the other
    block(54, -34, 26, 16, 4, { col: '#a39a88', hit: [[-8, 13, 4, 8, 5, 8]] });
    // the bridge between the tower and the block, broken off in the middle
    const y = 8 * FH;
    for (const [p, q] of [[14.2, 25], [32.5, 42]]) {
      this.box((p + q) / 2, y, 6, q - p, 0.4, 4, C2, { shell: 1, solid: 1, ao: 1, kind: K.plaster });
      this.box((p + q) / 2, y + 3.1, 6, q - p, 0.3, 4.2, C1, { shell: 1, solid: 1, ao: 1, kind: K.plaster });
      for (const s of [-1, 1]) {
        for (let u = p + 0.4; u < q; u += 2.6) this.box(u, y + 1.6, 6 + s * 1.95, 0.16, 2.9, 0.16, '#5a5c58', { shell: 1, ao: 1 });
        this.box((p + q) / 2, y + 1.25, 6 + s * 1.95, q - p, 0.1, 0.1, '#5a5c58', { shell: 1, ao: 1 });
        this.solid((p + q) / 2, y, 6 + s * 1.95, q - p, 1.3, 0.16);
      }
    }
    for (let i = 0; i < 9; i++) this.beam([i < 5 ? 25 : 32.5, y + (i % 2) * 3, 4.4 + (i % 4)], [(i < 5 ? 25 : 32.5) + this.rr(-0.5, 1), y - this.rr(0.6, 2.2) + (i % 2) * 3, 4.4 + (i % 4)], 0.05, '#4a3529', 0, { ao: 1 });
    this.carpark(-40, 34);
    this.crane(-33, 17);
    this.street();
    this.frame();
    this.cut(this.W.ruinMat, 'q');
    this.outer();
  }
  // three open decks on columns. Empty but for a few wrecks
  carpark(x, z) {
    const y0 = this.gy(x, z) + 0.2,
      w = 24,
      d = 16;
    this.D = [];
    this.hole(x + 7, y0 + 6.2, z + 5, 5, 3, 5, { n: 1.2 });
    for (let f = 1; f < 4; f++) {
      this.slab(y0 + f * 3.1, x - w / 2, x + w / 2, z - d / 2, z + d / 2, { a: '#7f7c73', ka: 0, ext: 1, p: { step: 3, rebar: 1 } });
      for (const s of [-1, 1]) this.box(x, y0 + f * 3.1 + 0.45, z + s * (d / 2 - 0.1), w, 0.9, 0.2, '#a8a497', { shell: 1, solid: 1, ao: 1, kind: K.plaster });
    }
    for (let i = 0; i < 5; i++) for (const s of [-1, 0, 1]) this.box(x - w / 2 + 0.5 + (i * (w - 1)) / 4, y0 + 3.6, z + s * (d / 2 - 0.6), 0.5, 11.4, 0.5, '#b0ab9c', { shell: 1, solid: 1, ao: 0.8, kind: K.plaster });
    for (const [a, f, b, c] of [[-6, 1, -3, '#6b4230'], [3, 2, 3, '#5d6a72'], [-3, 3, 2, '#7a5a46']]) {
      this.box(x + a, y0 + f * 3.1 + 0.65, z + b, 1.7, 0.7, 4, c, { ao: 0.9, solid: 1, kind: K.metal });
      this.box(x + a, y0 + f * 3.1 + 1.2, z + b - 0.2, 1.5, 0.5, 2, '#22282b', { ao: 0.9, tx: 0.86, tz: 0.7 });
    }
  }
  // A tower crane, taller than the tower. The cabin is level with the squad's floor and looks straight in
  crane(x, z) {
    const y0 = this.gy(x, z),
      H = CRANE.y + 3.4,
      c = '#c08a2c',
      n = 26;
    this.box(x, y0 + 0.4, z, 5, 1.6, 5, '#8f8b81', { shell: 1, solid: 1, ao: 1 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) this.box(x + a * 0.95, (y0 + H) / 2, z + b * 0.95, 0.2, H - y0, 0.2, c, { shell: 1, ao: 1 });
    for (let i = 0; i < n; i++) {
      const y = y0 + 1.4 + ((H - y0 - 2) * i) / n,
        u = (H - y0 - 2) / n;
      for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
        this.beam([x + p[0] * 0.95, y, z + p[1] * 0.95], [x + q[0] * 0.95, y + u, z + q[1] * 0.95], 0.1, c, 0, { shell: 1, ao: 1 });
        this.beam([x + p[0] * 0.95, y, z + p[1] * 0.95], [x + q[0] * 0.95, y, z + q[1] * 0.95], 0.1, c, 0, { shell: 1, ao: 1 });
      }
    }
    this.solid(x, y0, z, 2, H - y0, 2);
    // the arm, out over the square, and the counterweight
    for (const s of [-1, 1]) this.box(x - 8, H + 0.2, z + s * 0.8, 50, 0.18, 0.18, c, { shell: 1, ao: 1 });
    this.box(x - 8, H + 1.7, z, 50, 0.18, 0.18, c, { shell: 1, ao: 1 });
    for (let u = -32; u < 16; u += 2)
      for (const s of [-1, 1]) this.beam([x + u, H + 0.2, z + s * 0.8], [x + u + 1, H + 1.7, z], 0.08, c, 0, { shell: 1, ao: 1 }), this.beam([x + u + 1, H + 1.7, z], [x + u + 2, H + 0.2, z + s * 0.8], 0.08, c, 0, { shell: 1, ao: 1 });
    this.solid(x - 8, H, z, 50, 1.9, 1.8);
    this.box(x + 14, H - 0.7, z, 4, 2.2, 1.8, '#8f8b81', { shell: 1, solid: 1, ao: 1 });
    this.beam([x, H + 6, z], [x - 26, H + 1.8, z], 0.08, '#3b3a36', 0, { shell: 1, ao: 1 });
    this.beam([x, H + 6, z], [x + 13, H + 1.8, z], 0.08, '#3b3a36', 0, { shell: 1, ao: 1 });
    for (const a of [-0.7, 0.7]) this.beam([x + a, H, z], [x, H + 6, z], 0.18, c, 0, { shell: 1, ao: 1 });
    this.beam([x - 24, H, z], [x - 24, H - 34, z], 0.06, '#3b3a36', 0, { shell: 1, ao: 1 });
    this.box(x - 24, H - 34.6, z, 0.7, 1.1, 0.7, c, { shell: 1, ao: 1, solid: 1 });
    // a gangway with a rail in front of the cabin, where a man can lie
    const [px, py, pz] = [CRANE.x, CRANE.y, CRANE.z];
    this.box(px, py - 0.1, pz, 3, 0.2, 2.4, '#5a5c58', { shell: 1, solid: 1, ao: 1 });
    this.box(px - 0.8, py + 1.1, pz + 1.9, 1.4, 2.2, 1.4, c, { shell: 1, solid: 1, ao: 1 });
    this.box(px + 1.45, py + 0.95, pz, 0.06, 0.06, 2.4, '#5a5c58', { ao: 1 });
    for (const s of [-1, 0, 1]) this.box(px + 1.45, py + 0.45, pz + s * 1.15, 0.06, 0.95, 0.06, '#5a5c58', { ao: 1 });
  }
  street() {
    this.D = [];
    // wrecks, kerbs and lamp posts on the square. Nothing over head height between the tower and the tank
    for (const [x, z, a, c] of [[-14, 30, 0.4, '#6b4230'], [24, 27, 2.2, '#59463a'], [31, 41, 1.2, '#4f4a44'], [-12, 62, 1.7, '#6b4230'], [15, 61, 0.2, '#5a4b3e']]) {
      const y = this.gy(x, z);
      this.box(x, y + 0.7, z, 1.8, 0.8, 4.2, c, { yaw: a, solid: 1, ao: 1, kind: K.metal, pitch: 0.04 });
      this.box(x, y + 1.3, z, 1.5, 0.5, 2, '#26221f', { yaw: a, ao: 1, tx: 0.84, tz: 0.7 });
    }
    for (const [x, z, k] of [[-22, 21, 1], [20, 19.5, 1], [-24, 56, 0], [38, 52, 1]]) {
      const y = this.gy(x, z);
      this.cyl(x, y + 3.6, z, 0.09, 7.6, '#4b4e4c', { ao: 1, solid: 1, seg: 8 });
      this.beam([x, y + 7.3, z], [x + (k ? 1.6 : 0.5), y + (k ? 7.5 : 5.6), z], 0.09, '#4b4e4c', 0, { ao: 1 });
    }
    // what has come off the tower already
    this.heap(-17, 12, 4, 1.6, '#8a8274', { y: this.gy(-17, 12) - 0.2, ao: 1 });
    this.heap(11, 18.6, 3.2, 0.9, '#8a8274', { y: this.gy(11, 18.6) - 0.2, ao: 1 });
    for (let i = 0; i < 260; i++) {
      const x = this.rr(-34, 34),
        z = this.rr(15, 60),
        k = this.rr(0.12, 0.75) * (z < 24 ? 1.3 : 0.8);
      this.box(x, this.gy(x, z) + k * 0.14, z, k * 1.8, k * 0.36, k, this.pick(JUNK), { yaw: this.R() * 6, pitch: this.rr(-0.25, 0.25), roll: this.rr(-0.25, 0.25), ao: 1, nb: 1 });
    }
  }
  ao() {
    return 0.8;
  }
}
// the house that never got finished: middle, size, and where its two windows are along z
export const BARE = { x: -58, z: 2, w: 22, d: 28, win: [3, 12.4] };
export const CRANE = { x: -31.2, y: TOP * FH + 1.2, z: 15 };

// What comes down on the twenty-fourth floor while the last drone is in there, see towerfall.js. Every piece is a mesh of its own, built where it
// lies in the end. 'shut' lies there from the start.
class Fallen extends Kept {
  ao() {
    return 0.62;
  }
  // broken slabs in a heap: layers that lie askew, with bars out of the edges
  heapOf(x, y, z, w, h, d, n) {
    const t = h / n;
    for (let i = 0; i < n; i++) {
      const a = w - this.rr(0, 0.12) * w,
        b = d - this.rr(0, 0.12) * d,
        Y = y + t * (i + 0.5);
      this.box(x + this.rr(-0.15, 0.15), Y, z + this.rr(-0.15, 0.15), a, 0.27, b, this.pick([C1, C2, '#77756c']), { shell: 1, kind: i % 2 ? K.plaster : K.floor, roll: (this.rr(-0.5, 0.5) * t) / w, pitch: (this.rr(-0.6, 0.6) * t) / d, yaw: this.rr(-0.05, 0.05) });
      for (let k = 0; k < 10; k++) {
        const s = k % 4,
          u = this.rr(-0.48, 0.48),
          [p, q] = [[u * w, d / 2], [w / 2, u * d], [u * w, -d / 2], [-w / 2, u * d]][s],
          c = this.rr(0.25, 0.75);
        this.box(x + p * 0.96, Y - t * 0.3, z + q * 0.96, c * 1.3, c * 0.6, c, this.pick(JUNK), { yaw: this.R() * 6, pitch: this.rr(-0.5, 0.5), roll: this.rr(-0.5, 0.5), nb: 1 });
        if (k % 2) this.beam([x + p * 0.97, Y, z + q * 0.97], [x + p * 0.97 + (s % 2 ? (s - 2) * -0.6 : this.rr(-0.3, 0.3)), Y + this.rr(-0.4, 0.3), z + q * 0.97 + (s % 2 ? this.rr(-0.3, 0.3) : (1 - s) * 0.6)], 0.03, '#5a3a29');
      }
    }
  }
  // a floor that has come down on its edge in front of a window
  lean(x, y, z, l, side) {
    const H = FH - TS,
      put = (a, b, c, w, h, d, col, o) => (side ? this.box(x + c, y + b, z + a, d, h, w, col, { shell: 1, ...o, roll: -(o.tip || 0), pitch: o.roll || 0 }) : this.box(x + a, y + b, z + c, w, h, d, col, { shell: 1, ...o, pitch: o.tip || 0 }));
    put(0, H * 0.5, 0, l + 0.1, H * 1.02, 0.26, this.pick([C1, C2]), { tip: this.rr(0.12, 0.26), roll: this.rr(-0.07, 0.07), kind: K.ceil });
    put(this.rr(-0.6, 0.6), H * 0.33, 0.45, l * 0.72, H * 0.6, 0.24, '#77756c', { tip: this.rr(0.3, 0.5), roll: this.rr(-0.25, 0.25), kind: K.floor });
    for (let i = 0; i < 9; i++) {
      const c = this.rr(0.25, 0.8);
      put(this.rr(-0.5, 0.5) * l, c * 0.3, this.rr(0.5, 1.5), c * 1.4, c * 0.7, c, this.pick(JUNK), { tip: this.rr(-0.5, 0.5), roll: this.rr(-0.5, 0.5), nb: 1 });
    }
    for (let i = 0; i < 6; i++) {
      const u = this.rr(-0.5, 0.5) * l,
        a = [u, H * 0.95, 0.4],
        b = [u + this.rr(-0.4, 0.4), H * this.rr(0.55, 0.8), this.rr(0.7, 1.2)],
        q = (p) => (side ? [x + p[2], y + p[1], z + p[0]] : [x + p[0], y + p[1], z + p[2]]);
      this.beam(q(a), q(b), 0.03, '#5a3a29');
    }
  }
  make() {
    const Y = TOP * FH,
      H = FH - TS;
    for (let i = 0; i < 6; i++) this.lean(-11.6 + i * 4.64, Y, -13.1, 4.6, 0);
    for (const [z, w] of [[-11.3, 4.5], [-6.6, 4.7], [-2, 4.4]]) this.lean(-13.2, Y, z, w, 1);
    this.heapOf(9.2, Y, -5.9, 9.2, H, 1.6, 6);
    this.heapOf(0, Y, -5.2, 5.8, H, 1.1, 6); // the lift door
    this.box(-9.4, Y + H + 0.18, -8.6, 7, 0.3, 7, C2, { shell: 1, kind: K.ceil, roll: 0.02 });
    this.box(-9.6, Y - 0.02, -1.5, 6.4, 0.28, 6.7, '#77756c', { shell: 1, kind: K.floor, roll: 0.015 });
    this.cut(this.W.ruinMat, 'shut');
    for (const [i, d] of DROPS.entries()) this.heapOf(d.x, Y, d.z, d.w, d.h, d.d, d.h > 2 ? 7 : 3), this.cut(this.W.ruinMat, i);
    // the wall that goes the other way: bricks, and what hung on it
    this.box(-13.3, Y + H / 2, 2.45, 0.3, H, 4.5, '#8a5a45', { shell: 1, kind: K.brick, ao: 0.9 });
    this.box(-13.1, Y + 1.1, 3, 0.06, 0.9, 1.7, '#c9c4b5', { ao: 0.9 });
    this.box(-13.1, Y + 2.3, 1.4, 0.06, 0.7, 1.1, '#5f7f8a', { ao: 0.9 });
    this.cut(this.W.ruinMat, 'side');
  }
}
// how far along the way out each of them lies, place and size. The last one is the floors above, in front of the window he is on his way to
export const DROPS = [
  { s: 0.5, x: 8.4, z: -9.4, w: 5, d: 6.2, h: 1.5 },
  { s: 6, x: 3, z: -9.2, w: 5.2, d: 7, h: 1.5 },
  { s: 11.5, x: -2.6, z: -9.2, w: 5.2, d: 7, h: 1.5 },
  { s: 17.5, x: -9, z: -9.2, w: 6.6, d: 6.8, h: 1.5 },
  { s: 23.5, x: -9.2, z: -3.6, w: 7.6, d: 4.4, h: 1.5 },
  // these two fall in front of him, half across the way: a is how far he has come by then
  { a: 2.6, x: -1.4, z: -11.7, w: 4.4, d: 3.2, h: 2.2 },
  { a: 15, x: -11.9, z: -1.6, w: 2.8, d: 4.4, h: 2.2 },
  { s: 1e9, x: -9.2, z: 10, w: 8.8, d: 7.2, h: FH - TS - 0.1 },
];

// Asphalt laid over the ground, kerbs and joints painted in the colours of its corners
function paving(h) {
  const x0 = -130,
    x1 = 134,
    z0 = -78,
    z1 = 126,
    s = 3,
    nx = (x1 - x0) / s,
    nz = (z1 - z0) / s,
    P = [],
    C = [],
    I = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      // the outermost row stands under the one inside it: a kerb
      const e = Math.min(i, j, nx - i, nz - j),
        x = x0 + Math.max(1, Math.min(nx - 1, i)) * s,
        z = z0 + Math.max(1, Math.min(nz - 1, j)) * s,
        w = h.w(x, 0, z),
        road = (z > 26 && z < 52) || (z > -44 && z < -32) || (z > 82 && z < 95) || Math.abs(x + 77) < 6 || Math.abs(x - 84) < 6,
        k = (road ? 0.105 : 0.21) * (0.8 + 0.45 * noise(x * 0.21 + 3, z * 0.21));
      P.push(w[0], h.W.height(w[0], w[2]) + (e ? 0.14 : -0.5), w[2]);
      C.push(k, k * 0.97, k * 0.9);
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i,
        b = a + 1,
        c = a + nx + 1,
        d = c + 1;
      I.push(a, b, d, a, d, c);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(((nz >> 1) * (nx + 1) + nx) - (nx >> 1)) < 0) {
    for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
    g.setIndex(I);
    g.computeVertexNormals();
  }
  g.keep = true;
  return g;
}

let made = null;
export const quarter = (W) => {
  if (made) return made;
  const t = new Tower(W, { x: SITE.x, z: SITE.z, yaw: Math.PI, w: 28, d: 28, fh: FH, seed: 41 }),
    [mx, , mz] = t.w(4, 0, 74), // across the square
    m = new Market(W, { x: mx, z: mz, yaw: Math.PI / 2, w: 16, d: 40, fh: FH, seed: 57 }),
    q = new Quarter(W, { x: SITE.x, z: SITE.z, yaw: Math.PI, w: 1, d: 1, fh: FH, seed: 63, base: t.y });
  const f = new Fallen(W, { x: SITE.x, z: SITE.z, yaw: Math.PI, w: 1, d: 1, fh: FH, seed: 77, base: t.y });
  return (made = { t, m, q, f, ground: paving(t) });
};
// puts a house on the stage. Returns what is needed to take it away again
export function raise(st, h) {
  const W = st.W,
    cs = h.cols.map(([c, ...b]) => {
      const q = { ...c };
      W.solids.addBox(q, ...b);
      st.cols.push(q);
      return q;
    });
  for (const m of h.meshes) {
    m.visible = true;
    m.position.set(0, 0, 0);
    m.quaternion.identity();
    m.updateMatrix();
    st.g.add(m);
  }
  return cs;
}
