// Blood Run: the hospital on the west side of Tarn. Two wings with a yard between them: the ward wing (z = 0) on top of a closed ground floor, and the
// long wing (z = 26), which has fallen in on itself in the middle, so that one can fly from the wards down into the cellar. Built once from the same
// plates as the rest of Tarn (ruins.js) round the line in bloodplan.js, and kept. What moves is in bloodrun.js.
import * as T from 'three';
import { PAT as K } from '../ruins.js';
import { rng } from '../util.js';
import { Kept } from './towerhouse.js';
import { F1, F2, B, HOOK, GATES } from './bloodplan.js';
const TOPY = 11, // under the roof is TOPY - 0.3
  W = 6, // half the width of a wing
  WALL = '#e9ecdd', // the paint is white over green, the pattern makes the lower half of it
  TILE = '#e6ece4',
  MINT = '#9fbfae',
  STEEL = '#b9c0bd',
  FRAME = '#e4e2d6',
  OUT = '#c4bfae';
export const SITE = { x: -835, z: 1092 };
export const LAMPS = [
  // x, y, z, size, colour, strength. The ones that burn on batteries are warm, the theatre lamp is white
  [51.6, 9.55, 1.1, 0.5, [7, 7.4, 7.6], 1],
  [22.4, 10, -1.5, 0.26, [7, 4.8, 2.4], 1], // behind the door out of the ward
  [73, 9.9, B - 3.6, 0.26, [6, 3.6, 1.5], 1],
  [58.2, 10.1, B + 2.6, 0.22, [6, 3.6, 1.5], 1],
  [46, 10.25, B + 0.3, 0.24, [7, 4.6, 2.2], 1],
  [15, 6.2, B - 2.4, 0.2, [6, 3.4, 1.4], 1],
  [-3.4, 2.5, B + 3, 0.2, [6, 3.4, 1.4], 1],
  [-13.4, 2.8, B - 3.2, 0.2, [6, 3.4, 1.4], 1],
  [-23.4, 2.7, B - 3.1, 0.2, [6, 3.4, 1.4], 1],
  [-32, 2.72, B, 0.26, [7, 4.8, 2.4], 1],
  [22.6, 6.5, B + 2.7, 0.24, [7, 4.2, 1.8], 1], // seen through the burst wall, and past the lift
  [4.6, 2.7, B - 1.9, 0.22, [7, 4.2, 1.8], 1], // under the beam
];
export class Hospital extends Kept {
  room3(x0, x1, y0, y1, z0, z1, k = 0) {
    const r = { x0, x1, y0, y1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: y0, ops: [], k };
    (this.rooms ||= []).push(r);
    return r;
  }
  at(x, y, z) {
    for (const r of this.rooms || []) if (x > r.x0 - 0.05 && x < r.x1 + 0.05 && y > r.y0 - 0.35 && y < r.y1 + 0.1 && z > r.z0 - 0.1 && z < r.z1 + 0.1) return r;
    return null;
  }
  ao(x, y, z, ...n) {
    const r = this.at(x, y, z);
    return Math.min(1, Math.max(0.2, (super.ao(x, y, z, ...n) - 0.6) * 1.5 + (r ? 0.4 + r.k : 0.8)));
  }
  make() {
    this.damage();
    const wards = this.room3(0, 20, F2, TOPY, -W, W, 0.05),
      corr = this.room3(20, 42, F2, TOPY, -2.2, 2.2, 0.02),
      op = this.room3(42, 62, F2, TOPY, -W, W, 0.08),
      sun = this.room3(62, 78, F2, TOPY, -W, W, 0.12),
      b1 = this.room3(57, 78, F2, TOPY, B - W, B + W, 0.02),
      b2 = this.room3(38, 57, F2, TOPY, B - W, B + W, 0.04),
      fall = this.room3(25, 38, F1, TOPY, B - W, B + W, 0.2),
      lift = this.room3(16, 25, F1, F2, B - W, B + W, 0),
      shaft = this.room3(-2, 16, 0, F2, B - W, B + W, 0),
      c1 = this.room3(-22, -2, 0, F1, B - W, B + W, -0.02),
      c2 = this.room3(-50, -22, 0, F1, B - W, B + W, 0);
    this.R3 = { wards, corr, op, sun, b1, b2, fall, lift, shaft, c1, c2 };
    this.lights();
    this.shell();
    this.floors();
    this.walls();
    this.cut(this.W.ruinMat, 'house');
    this.fill();
    this.cut(this.W.ruinMat, 'things');
  }
  damage() {
    const h = (...a) => this.hole(...a);
    h(42, 9.1, -0.9, 1.0, 1.32, 1.3, { p: 3.2, n: 0.25, lit: 0.5 }); // from the corridor into the theatre
    h(78, 9.3, 0.2, 1.2, 1.75, 2.35, { p: 3, n: 0.5, lit: 1 }); // the gable
    h(38, 9, B - 0.4, 0.9, 1.6, 1.6, { p: 3.2, n: 0.3, lit: 0.9 });
    h(25, 5.4, B + 0.7, 0.9, 1.28, 1.28, { p: 3.2, n: 0.25, lit: 0.5 });
    h(-2, 1.65, B + 1.2, 0.9, 1.22, 1.22, { p: 3.2, n: 0.22, lit: 0.3 });
    // holes in the roof: daylight on the floor, at the openings
    h(7, TOPY, -3.6, 2.6, 0.9, 1.7, { n: 0.6, lit: 0.9 });
    h(66, TOPY, 3.2, 2.4, 0.9, 1.8, { n: 0.6, lit: 0.9 });
    h(70, TOPY, B + 3.4, 2.2, 0.9, 1.6, { n: 0.6, lit: 0.8 });
    h(52, TOPY, B - 3.4, 2, 0.9, 1.5, { n: 0.6, lit: 0.8 });
    h(20.5, F2, B + 2.6, 2, 0.8, 1.7, { n: 0.5, lit: 0.8 });
    h(-7, F1, B - 3.4, 1.8, 0.8, 1.4, { n: 0.5, lit: 0.7 });
    h(-41, F1, B + 3, 1.8, 0.8, 1.4, { n: 0.5, lit: 0.5 });
  }
  // windows along the sides. Bars and boards in them: light comes in, nobody goes out
  lights() {
    this.win = [];
    const row = (z, x0, x1, y, r, o = {}) => {
      const n = Math.floor((x1 - x0) / 3.3);
      for (let i = 0; i < n; i++) {
        const x = x0 + ((i + 0.5) * (x1 - x0)) / n,
          k = (i * 7 + Math.round(z)) % 5,
          open = k !== 1;
        this.win.push({ x, y, z, open, w: 1.5, h: o.h || 1.9, side: o.side });
        if (open) this.light(r, x, y, z + (z > (r.z0 + r.z1) / 2 ? -0.3 : 0.3), 0, z > (r.z0 + r.z1) / 2 ? -1 : 1, 2.9, o.k ?? 0.62);
      }
    };
    const { wards, op, sun, b1, b2, lift, shaft, c1, c2 } = this.R3;
    for (const s of [-W, W]) row(s, 0, 20, F2 + 1.9, wards), row(s, 42, 62, F2 + 1.9, op), row(s, 62, 78, F2 + 1.9, sun, { k: 0.8 });
    for (const s of [B - W, B + W]) {
      row(s, 57, 78, F2 + 1.9, b1);
      row(s, 38, 57, F2 + 1.9, b2);
      row(s, 16, 25, F1 + 1.9, lift);
      row(s, -2, 16, F1 + 1.9, shaft, { k: 0.8 });
      row(s, -22, -2, 2.3, c1, { h: 0.9, k: 0.3 });
      row(s, -50, -22, 2.3, c2, { h: 0.9, k: 0.25 });
    }
    // ends and lamps
    this.light(wards, 0, 9.2, 0, 1, 0, 5.5, 1);
    this.light(wards, 0, 9.2, -3.9, 1, 0, 5.5, 0.8);
    this.light(sun, 78, 9.2, 0.2, -1, 0, 12, 1);
    this.light(b1, 78, 9.1, B - 0.4, -1, 0, 7, 0.9);
    this.light(b2, 38.3, 9, B - 0.4, 1, 0, 7, 1);
    this.light(lift, 25, 5.4, B + 0.7, -1, 0, 6, 0.9);
    this.light(shaft, 16, 4.7, B - 0.6, -1, 0, 5, 0.6);
    this.corr = [];
    for (let x = 22.5; x < 41; x += 4.4) for (const s of [-1, 1]) if ((x * 10 + s) % 3 !== 0) this.corr.push([x, s]), this.light(this.R3.corr, x, F2 + 1.9, s * 2.1, 0, -s, 2.4, 0.5);
    for (const [x, y, z, , , k] of LAMPS) {
      const r = this.at(x, y, z);
      if (r) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.light(r, x, y, z, a, b, 1.5, 0.5 * k);
    }
  }
  sidewall(z, x0, x1, y0, y1, out, o = {}) {
    // out: 1 when outside is +z
    const ops = this.win.filter((w) => Math.abs(w.z - z) < 0.1 && w.x > x0 && w.x < x1 && w.y > y0 && w.y < y1),
      ext = { col: (u, v) => (v < 0.2 ? '#7f7c72' : Math.abs(v - y1 + 0.5) < 0.3 ? MINT : OUT), kind: K.plaster, ext: 1 },
      inn = { col: o.col || WALL, kind: o.kind ?? K.paint, v0: o.v0 ?? y0 };
    this.panel({ ax: 'z', c: z + out * 0.17, u0: x0, u1: x1, v0: y0 - (o.sink || 0), v1: y1, t: 0.34, ops: ops.map((w) => [w.x - w.w / 2, w.x + w.w / 2, w.y - w.h / 2, w.y + w.h / 2]), [out > 0 ? 'A' : 'B']: ext, [out > 0 ? 'B' : 'A']: inn, O: FRAME, rim: 1, step: 4, eao: 0.8 });
    for (const w of ops) {
      const s = z + out * 0.2;
      this.solid(w.x, w.y - w.h / 2, s, w.w, w.h, 0.16);
      if (w.open) {
        // the frame, and what is left of the panes
        this.box(w.x, w.y, s, 0.07, w.h, 0.08, FRAME, { ao: 0.9, nb: 1 });
        this.box(w.x, w.y + w.h * 0.18, s, w.w, 0.07, 0.08, FRAME, { ao: 0.9, nb: 1 });
        for (const e of [-0.36, 0.36]) this.box(w.x + e * w.w, w.y - w.h * 0.16, s, 0.03, w.h * 0.68, 0.03, '#2b2d2c', { ao: 0.9, nb: 1 });
      } else for (let i = 0; i < 4; i++) this.box(w.x + this.rr(-0.04, 0.04), w.y - w.h / 2 + ((i + 0.5) * w.h) / 4, s, w.w + 0.1, w.h / 4 - 0.03, 0.06, ['#7a5f42', '#6b5138', '#8a7253'][i % 3], { kind: K.plank, ao: 0.7, roll: this.rr(-0.04, 0.04), nb: 1 });
    }
  }
  shell() {
    const base = (x0, x1, z, y1) => this.box((x0 + x1) / 2, (y1 - 3.2) / 2, z, x1 - x0, y1 + 3.2, 2 * W + 0.68, OUT, { shell: 1, solid: 1, kind: K.plaster, ao: 0.9 });
    // under the wards: closed, with dead windows
    base(0, 78, 0, F2 - 0.32);
    base(38, 78, B, F2 - 0.32);
    for (const [x0, x1, z] of [[0, 78, -W - 0.36], [0, 78, W + 0.36], [38, 78, B - W - 0.36], [38, 78, B + W + 0.36]])
      for (let x = x0 + 2; x < x1 - 1; x += 3.3)
        for (const y of [1.9, 5.2]) {
          this.box(x, y, z, 1.5, 1.7, 0.08, this.pick(['#23292b', '#2b3336', '#6b5138', '#1b1d1d']), { ao: 1, nb: 1 });
          this.box(x, y - 0.95, z, 1.8, 0.12, 0.2, FRAME, { ao: 1, nb: 1 });
        }
    for (const z of [0, B]) this.box(39, -1.8, z, 78.6, 2.2, 2 * W + 1.1, '#77746b', { shell: 1, ao: 0.8 });
    this.box(-6, -1.75, B, 88.6, 3.3, 2 * W + 1.1, '#77746b', { shell: 1, solid: 1, ao: 0.8 });
    // the sides
    for (const s of [-1, 1]) {
      this.sidewall(s * W, 0, 20, F2 - 0.3, TOPY + 0.7, s, { v0: F2 });
      this.sidewall(s * W, 20, 42, F2 - 0.3, TOPY + 0.7, s, { v0: F2 });
      this.sidewall(s * W, 42, 62, F2 - 0.3, TOPY + 0.7, s, { col: TILE, kind: K.tile });
      this.sidewall(s * W, 62, 78, F2 - 0.3, TOPY + 0.7, s, { v0: F2 });
      const z = B + s * W;
      this.sidewall(z, 57, 78, F2 - 0.3, TOPY + 0.7, s, { v0: F2 });
      this.sidewall(z, 38, 57, F2 - 0.3, TOPY + 0.7, s, { v0: F2 });
      this.sidewall(z, 25, 38, F1 - 0.3, TOPY - 0.6, s, { v0: F1 });
      this.sidewall(z, 16, 25, F1 - 0.3, F2 + 0.9, s, { v0: F1 });
      this.sidewall(z, -2, 16, F1 - 0.6, F2 + 0.9, s, { v0: F1 });
      this.panel({ ax: 'z', c: z + s * 0.17, u0: -2, u1: 25, v0: -0.3, v1: F1 - 0.3, t: 0.34, [s > 0 ? 'A' : 'B']: { col: OUT, kind: K.plaster, ext: 1 }, [s > 0 ? 'B' : 'A']: { col: '#b9beb2', kind: K.paint, v0: 0 }, whole: 1, step: 4 });
      if (s > 0) this.sidewall(z, -50, -2, -0.3, F1 + 0.9, s, { col: '#c8cdc2', kind: K.paint, v0: 0 });
      else {
        // the door they carry the wounded out of: x -44.6 to -42.2
        this.sidewall(z, -42.2, -2, -0.3, F1 + 0.9, s, { col: '#c8cdc2', kind: K.paint, v0: 0 });
        this.sidewall(z, -50, -44.6, -0.3, F1 + 0.9, s, { col: '#c8cdc2', kind: K.paint, v0: 0 });
        this.panel({ ax: 'z', c: z - 0.17, u0: -44.6, u1: -42.2, v0: 2.5, v1: F1 + 0.9, t: 0.34, A: { col: WALL, kind: K.plaster }, B: { col: OUT, kind: K.plaster, ext: 1 }, whole: 1 });
        this.panel({ ax: 'z', c: z - 0.17, u0: -44.6, u1: -42.2, v0: -1, v1: 0, t: 0.34, A: { col: WALL }, B: { col: '#77746b', ext: 1 }, whole: 1 });
      }
    }
  }
  floors() {
    const f = (y, x0, x1, z, o = {}) => this.slab(y, x0, x1, z - W, z + W, { a: o.a || '#8f988c', b: o.b || '#dedfd2', ka: o.ka, ext: o.ext, p: { step: 3.4, rebar: o.bar ? 1 : 0, ...o.p } });
    f(F2, 0, 42, 0);
    f(F2, 42, 62, 0, { a: '#a9b7ae', ka: K.tile });
    f(F2, 62, 78, 0);
    f(F2, 38, 78, B);
    f(TOPY, 0, 78, 0, { a: '#6f6c64', ka: 0, ext: 1, bar: 1 });
    f(TOPY, 38, 78, B, { a: '#6f6c64', ka: 0, ext: 1, bar: 1 });
    f(F1, 15, 38, B, { bar: 1 });
    f(F2, -50, 25, B, { a: '#6f6c64', ka: 0, ext: 1, bar: 1 }); // the roof over the low part
    f(F1, -50, -2, B, { bar: 1 });
    f(0, -50, 25, B, { a: '#7f8a80', ka: K.tile });
    // the floor of the wards, and the roof over it, that have come down between them: they lie like two ramps
    this.beam([38.2, F2 - 0.15, B], [26.6, F1 + 0.35, B], 0.3, '#8a887e', 14, { w: 2 * W - 0.2, shell: 1, kind: K.floor, ao: 0.62 });
    this.beam([39, TOPY - 0.35, B + 1], [26, F2 + 1.15, B + 1], 0.3, '#a5a498', 14, { w: 2 * W - 2.4, shell: 1, kind: K.ceil, ao: 0.5 });
    for (let i = 0; i < 16; i++) {
      const u = i / 15,
        z = B - 4.7 + u * 10;
      this.beam([26, F2 + 1.1, z], [25.3 + this.rr(-0.4, 0.2), F2 + this.rr(0.2, 0.9), z + this.rr(-0.3, 0.3)], 0.035, '#4a3529', 0, { ao: 0.9 });
    }
  }
  // a wall across a wing, with openings [z0, z1, y0, y1]
  cross(x, z, y0, y1, ops, o = {}) {
    this.panel({ ax: 'x', c: x, u0: z - (o.half || W), u1: z + (o.half || W), v0: y0, v1: y1, t: o.t || 0.26, ops, A: { col: o.a || WALL, kind: o.ka ?? K.paint, v0: o.v0 ?? y0, ext: o.extA }, B: { col: o.b || o.a || WALL, kind: o.kb ?? o.ka ?? K.paint, v0: o.v0 ?? y0, ext: o.extB }, O: o.o || FRAME, E: '#80594a', ek: 6, rim: 1, step: 3 });
    for (const [a, b, c, d] of ops) {
      const t = (o.t || 0.26) + 0.1;
      for (const s of [a - 0.05, b + 0.05]) this.box(x, (c + d) / 2, s, t, d - c + 0.2, 0.1, o.o || FRAME, { shell: 1, ao: 0.9 });
      this.box(x, d + 0.05, (a + b) / 2, t, 0.1, b - a, o.o || FRAME, { shell: 1, ao: 0.9 });
    }
  }
  walls() {
    const f2 = F2 - 0.3,
      t2 = TOPY + 0.7,
      ex = { extB: 1, kb: K.plaster, b: OUT };
    // the west gable of the wards: the way in, a wide hole that is easier and further round, two windows that are shut
    this.hole(0, 9, -4.1, 0.8, 1.65, 1.5, { p: 3, n: 0.3, lit: 0.6 });
    this.cross(-0.1, 0, f2, t2, [[-1.25, 1.25, 8.05, 10.35], [2.9, 4.6, 8.1, 10.2]], { ...ex, t: 0.36, v0: F2 });
    for (let i = 0; i < 5; i++) this.box(-0.1, 8.3 + i * 0.42, 3.75, 0.07, 0.39, 1.8, ['#7a5f42', '#8a7253', '#6b5138'][i % 3], { kind: K.plank, ao: 0.9 });
    this.solid(-0.1, 8.1, 3.75, 0.2, 2.1, 1.7);
    this.cross(20, 0, f2, TOPY - 0.3, [[-1.55, 0.35, F2, 9.7]], { v0: F2, t: 0.22 });
    // the narrowest one on the way in: its frame is lit from the corridor behind it, and the light lies on the floor in front of it
    for (const z of [-1.62, 0.42]) this.box(19.84, F2 + 1.28, z, 0.05, 2.6, 0.15, '#fff1cf', { shell: 1, ao: 1, sh: 2.4 });
    this.box(19.84, 9.8, -0.6, 0.05, 0.15, 2.2, '#fff1cf', { shell: 1, ao: 1, sh: 2.4 });
    this.beam([19.8, F2 + 0.02, -0.6], [15.4, F2 + 0.02, -0.1], 0.02, '#ffe2a8', 0, { w: 1.7, shell: 1, ao: 1, sh: 1.25 });
    // the corridor: rooms on both sides that are shut, with panes of milky glass that the sun stands behind
    for (const s of [-1, 1]) {
      this.panel({ ax: 'z', c: s * 2.28, u0: 20, u1: 42, v0: f2, v1: TOPY - 0.3, t: 0.16, [s > 0 ? 'B' : 'A']: { col: WALL, kind: K.paint, v0: F2 }, whole: 1, step: 2.2 });
      for (const [x, e] of this.corr) if (e === s) {
        this.box(x, F2 + 1.95, s * 2.17, 1.7, 1.5, 0.05, '#eef0e2', { ao: 1, sh: 2.6 });
        this.box(x, F2 + 1.95, s * 2.13, 0.06, 1.5, 0.05, '#6f7a74', { ao: 0.6 });
        this.box(x, F2 + 1.18, s * 2.13, 1.84, 0.07, 0.08, '#6f7a74', { ao: 0.6 });
        this.box(x, F2 + 2.72, s * 2.13, 1.84, 0.07, 0.08, '#6f7a74', { ao: 0.6 });
      }
      this.box(31, F2 + 0.95, s * 2.12, 22, 0.12, 0.1, '#7f8f86', { ao: 0.6 }); // the rail along the wall
    }
    const tile = { ka: K.tile, a: TILE };
    this.cross(42, 0, f2, TOPY - 0.3, [], { ...tile, kb: K.paint, b: WALL, v0: F2, t: 0.3 });
    this.cross(62, 0, f2, TOPY - 0.3, [[-1.8, 0.6, 8.4, 10.2], [-4.9, -3.1, F2, 9.5]], { ...tile, ka: K.paint, a: WALL, kb: K.tile, b: TILE, v0: F2, o: '#6f8f80' });
    this.cross(78.1, 0, f2, t2, [], { extA: 1, ka: K.plaster, a: OUT, kb: K.paint, b: WALL, v0: F2, t: 0.36 });
    // the long wing
    this.cross(78.1, B, f2, t2, [[B - 1.6, B + 0.8, 7.9, 10.2]], { extA: 1, ka: K.plaster, a: OUT, kb: K.paint, b: WALL, v0: F2, t: 0.36 });
    this.cross(57, B, f2, TOPY - 0.3, [[B - 1.7, B + 0.5, F2, 9.75]], { v0: F2, t: 0.22 });
    this.cross(38.1, B, f2, TOPY - 0.3, [], { v0: F2, t: 0.26 });
    this.cross(25, B, F1 - 0.3, F2 - 0.3, [], { v0: F1, t: 0.3 });
    // the lifts: three doors in a wall of tiles, and the one that is open
    this.cross(16, B, F1 - 0.3, F2 - 0.3, [[B - 1.55, B + 0.35, F1, 5.9]], { ...tile, v0: F1, t: 0.3, o: STEEL });
    this.cross(15.4, B, 0, F1 - 0.3, [], { whole: 1, v0: 0, t: 0.3 });
    for (const z of [B - 4.2, B + 3]) this.box(16.2, F1 + 1.3, z, 0.1, 2.5, 1.9, STEEL, { kind: K.metal, ao: 0.7 }), this.box(16.27, F1 + 1.3, z, 0.04, 2.5, 0.05, '#3b413f', { ao: 0.6 });
    this.cross(-2, B, -0.1, F1 - 0.3, [], { v0: 0, t: 0.3 });
    this.panel({ ax: 'x', c: -2, u0: B - W, u1: B + W, v0: F1, v1: F2 - 0.3, t: 0.3, A: { col: WALL, kind: K.paint, v0: F1 }, whole: 1, step: 4 });
    this.cross(-22, B, -0.1, F1 - 0.3, [[B - 2.15, B - 0.25, 0, 2.5]], { v0: 0, t: 0.24, o: '#5b6b62' });
    this.panel({ ax: 'x', c: -50.1, u0: B - W, u1: B + W, v0: -0.3, v1: F1 + 0.9, t: 0.34, A: { col: '#c8cdc2', kind: K.paint, v0: 0 }, B: { col: OUT, kind: K.plaster, ext: 1 }, whole: 1, step: 4 });
    // the passage between the wings: the way the wounded do not go, and the gun car does
    this.panel({ ax: 'x', c: 1.6, u0: W + 0.34, u1: B - W - 0.34, v0: -2.5, v1: 7.6, t: 0.6, ops: [[11, 15, -2.5, 3.1]], A: { col: OUT, kind: K.plaster, ext: 1 }, B: { col: OUT, kind: K.plaster, ext: 1 }, O: '#8f8b81', rim: 1, step: 4 });
    this.box(1.6, 7.75, 13, 1, 0.3, 13.4, MINT, { shell: 1, ao: 1 });
    // the sign of the house: a white H on green, over the passage and on the gable
    this.sign(1.25, 5.2, 13, 1.9, -1);
    this.sign(-0.36, 10.9, 4.9, 1.1, -1);
  }
  sign(x, y, z, s, d) {
    this.box(x, y, z, 0.1, s, s, '#1f6b4b', { ao: 1, shell: 1 });
    for (const a of [-0.24, 0.24]) this.box(x + d * 0.07, y, z + a * s, 0.05, s * 0.66, s * 0.14, '#eef0e6', { ao: 1, shell: 1 });
    this.box(x + d * 0.07, y, z, 0.05, s * 0.14, s * 0.4, '#eef0e6', { ao: 1, shell: 1 });
  }

  // ---- what stands in it ----
  bed(x, y, z, yaw, o = {}) {
    const P = (a, b, c, w, h, d, col, q = {}) => {
      const s = Math.sin(yaw),
        k = Math.cos(yaw);
      this.box(x + a * k + c * s, y + b, z - a * s + c * k, w, h, d, col, { yaw, ...q });
    };
    if (o.up) {
      // on its end against the others: the steel net and the mattress slipping off it
      P(0, 1.02, 0, 0.92, 2.04, 0.08, '#7d8a84', { kind: K.metal });
      for (const a of [-0.46, 0.46]) P(a, 1.1, 0.1, 0.06, 2.2, 0.06, FRAME);
      P(0.03, 0.92, 0.2, 0.84, 1.7, 0.16, o.col || '#d5d3c4', { pitch: 0.07 });
      for (const e of [0.2, 2.1]) P(0, e, 0.2, 0.92, 0.05, 0.05, FRAME);
      return;
    }
    P(0, 0.52, 0, 0.92, 0.16, 1.96, o.col || '#dcdacb');
    P(0, 0.42, 0, 0.96, 0.06, 2.02, '#8b9791');
    P(0, 0.66, -0.76, 0.6, 0.12, 0.36, '#eeece0');
    if (o.rug) P(0, 0.63, 0.24, 0.98, 0.1, 1.42, o.rug), P(0.47, 0.42, 0.24, 0.05, 0.42, 1.42, o.rug);
    for (const e of [-1, 1]) {
      P(0, e < 0 ? 0.92 : 0.72, e * 1, 0.92, 0.05, 0.05, FRAME);
      for (const a of [-0.44, 0.44]) P(a, e < 0 ? 0.46 : 0.36, e * 1, 0.05, e < 0 ? 0.92 : 0.72, 0.05, FRAME);
      for (const a of [-0.2, 0, 0.2]) P(a, e < 0 ? 0.7 : 0.6, e * 1, 0.025, 0.4, 0.025, FRAME);
    }
    if (!o.soft) this.solid(x, y, z, 0.96, 0.72, 2, yaw);
  }
  // steel cabinets, wardrobes and beds on end, piled up right across: solid from the floor to the top
  pile(x, y, z0, z1, h, seed) {
    const R = rng(seed);
    this.solid(x, y, (z0 + z1) / 2, 0.7, h, z1 - z0);
    let z = z0;
    while (z < z1 - 0.2) {
      const w = Math.min(z1 - z, 0.8 + R() * 0.5),
        k = R();
      if (k < 0.45) this.bed(x - 0.1, y, z + w / 2, Math.PI / 2 * (R() < 0.5 ? 1 : -1), { up: 1 });
      else {
        const t = 1.2 + R() * 0.9;
        this.box(x, y + t / 2, z + w / 2, 0.55, t, w - 0.03, ['#8fa79a', '#c9cfc6', '#7f8d88'][(R() * 3) | 0], { kind: K.metal, roll: (R() - 0.5) * 0.06 });
        this.box(x - 0.29, y + t * 0.5, z + w / 2, 0.02, t * 0.9, 0.03, '#3d4543');
      }
      for (let q = 1.9 + R() * 0.3; q < h - 0.1; q += 0.45) this.box(x + (R() - 0.5) * 0.2, y + q, z + w / 2, 0.5, 0.42, w * (0.8 + R() * 0.3), ['#8a7253', '#c9cfc6', '#6b7d76', '#d5d3c4'][(R() * 4) | 0], { roll: (R() - 0.5) * 0.3, yaw: (R() - 0.5) * 0.4 });
      z += w;
    }
  }
  stand(x, y, z, bag = 1) {
    this.box(x, y + 1.05, z, 0.035, 2.1, 0.035, STEEL, { ao: 1 });
    this.box(x, y + 2.08, z, 0.04, 0.035, 0.42, STEEL, { ao: 1 });
    for (const a of [0, 1.05, 2.1]) this.box(x, y + 0.06, z, 0.6, 0.04, 0.04, '#5d6663', { yaw: a });
    if (bag) this.box(x, y + 1.86, z + 0.17, 0.06, 0.26, 0.15, '#dfe8e2', { ao: 1, sh: 1.2 });
  }
  trolley(x, y, z, yaw, o = {}) {
    this.box(x, y + 0.82, z, 0.62, 0.07, 1.9, STEEL, { yaw, kind: K.metal });
    this.box(x, y + 0.9, z, 0.56, 0.1, 1.8, o.col || '#5f8f7b', { yaw });
    this.box(x, y + 0.26, z, 0.5, 0.04, 1.5, '#8b9791', { yaw });
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const a of [-0.26, 0.26]) for (const b of [-0.8, 0.8]) this.box(x + a * c + b * s, y + 0.42, z - a * s + b * c, 0.04, 0.84, 0.04, STEEL, { yaw });
    this.solid(x, y, z, 0.66, 0.98, 1.9, yaw);
  }
  litter(x0, x1, y, z0, z1, n, seed) {
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = x0 + R() * (x1 - x0),
        z = z0 + R() * (z1 - z0),
        k = 0.06 + R() * 0.24;
      if (this.dmg(x, y - 0.1, z) < 0.3) continue;
      if (i % 5 < 2) this.box(x, y + 0.012, z, 0.22, 0.01, 0.3, '#eceade', { yaw: R() * 6, nb: 1, ao: 0.8 });
      else if (i % 5 === 2) this.box(x, y + 0.02, z, 0.35 + k, 0.02, 0.35, ['#b9cfc3', '#8fb0b4', '#d6dcd4'][i % 3], { yaw: R() * 6, nb: 1 });
      else this.box(x, y + k * 0.2, z, k * 1.9, k * 0.5, k, ['#b7b4a6', '#a19c8d', '#8a5f4c', '#cfd3c4'][i % 4], { yaw: R() * 6, pitch: (R() - 0.5) * 0.5, nb: 1 });
    }
  }
  // tubes along the ceiling and what hangs down from it. Close under it, except where it is in the way on purpose
  above(x0, x1, y, z, seed, half = W) {
    const R = rng(seed);
    for (const q of [-0.72, 0.68]) this.cyl((x0 + x1) / 2, y - 0.3, z + q * half, 0.11, x1 - x0 - 0.3, '#a7b2ac', { axis: 'x', det: 1, seg: 7, ao: 0.5 });
    for (let i = 0; i < (x1 - x0) * 0.8; i++) {
      const x = x0 + 0.5 + R() * (x1 - x0 - 1),
        c = z + (R() - 0.5) * half * 1.8,
        l = 0.15 + R() * 0.45;
      if (this.dmg(x, y, c) < 0.4) continue;
      this.beam([x, y, c], [x + (R() - 0.5) * 0.2, y - l, c + (R() - 0.5) * 0.2], 0.022, '#2b2d2c', 0, { ao: 0.6 });
      if (i % 4 === 0) this.box(x, y - 0.14, c, 1.3, 0.07, 0.26, '#e6e8e0', { yaw: i % 8 ? 0 : 1.57, roll: (R() - 0.5) * 0.3, ao: 0.7 });
    }
  }
  // The way down has to be found at speed. The hospital had a painted line on the floor that led to the cellar, and what still burns stands at
  // the openings: something to fly at, also when the picture is full of floor or ceiling
  lead() {
    const L = '#ff7a2a',
      pts = GATES.down.map((q) => q.at),
      z = (x) => {
        for (let i = 1; i < pts.length; i++) if (x >= pts[i][0]) return pts[i][2] + ((pts[i - 1][2] - pts[i][2]) * (x - pts[i][0])) / (pts[i - 1][0] - pts[i][0]);
        return B;
      },
      strip = (x0, x1, y0, y1) => {
        for (let x = x0; x > x1; x -= 1.5) {
          const e = Math.max(x1, x - 1.36),
            k = (a) => y0 + ((y1 - y0) * (x0 - a)) / (x0 - x1);
          this.beam([x, k(x), z(x)], [e, k(e), z(e)], 0.03, L, 0, { w: 0.34, shell: 1, ao: 1, sh: 1.7 });
        }
      };
    strip(37.8, 26.8, F2 + 0.02, F1 + 0.54);
    strip(26.4, 16.6, F1 + 0.03, F1 + 0.03);
    strip(15, -31.4, 0.03, 0.03);
    // the edges themselves: warning stripes on the lintel of the lift and on the beam, and a lit sign over the hole in the wall
    for (const [x, y, zz, w] of [[25.24, 6.86, B + 0.7, 2.6], [16.26, 6.06, B - 0.6, 2.1], [7.42, 3.5, B + 0.2, 2.7], [-1.78, 3.04, B + 1.2, 2.4]])
      for (let i = 0; i < 8; i++) this.box(x, y, zz + ((i + 0.5) / 8 - 0.5) * w, 0.05, 0.2, w / 8, i % 2 ? '#2a2620' : '#ffd23e', { shell: 1, ao: 1, sh: i % 2 ? 1 : 2.4 });
    for (const s of [-1, 1]) this.box(16.24, F1 + 1.25, B - 0.6 + s * 1.08, 0.05, 2.5, 0.14, '#fff1cf', { shell: 1, ao: 1, sh: 2.4 }), this.box(-21.8, 1.25, B - 1.2 + s * 1.05, 0.05, 2.5, 0.14, '#fff1cf', { shell: 1, ao: 1, sh: 2 });
  }
  fill() {
    const c2 = TOPY - 0.3,
      rugs = ['#7a8f86', '#8a6f5a', '#6f7f95', '#9a8f70'];
    // ---- the ward ----
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      const x = 2.4 + i * 2.9;
      if (Math.abs(x - 10.5) < 1.6 || (s < 0 && i === 0)) continue;
      this.bed(x, F2, s * 4.7, s > 0 ? Math.PI : 0, { rug: (i + s) % 3 ? 0 : rugs[i % 4] });
      if (i % 2) this.stand(x + 0.8, F2, s * 5.2);
      this.box(x - 0.85, F2 + 0.4, s * 5.5, 0.45, 0.8, 0.42, '#b9cfc3', { kind: K.metal });
    }
    this.pile(10.5, F2, -2.6, 0.25, 2.9, 3);
    this.pile(10.5, F2, 2.35, 5.95, 2.9, 4);
    this.pile(10.5, F2, -5.95, -5.3, 2.9, 5);
    this.box(10.5, F2 + 3.2, 0, 0.12, 0.6, 11.9, MINT, { solid: 1, shell: 1 }); // the beam the curtain rail hangs from
    // ---- the corridor ----
    this.pile(27.5, F2, -2.2, 0, 2.6, 6);
    this.trolley(24, F2, 1.65, 0.05);
    this.trolley(38.4, F2, 1.6, -0.06, { col: '#8a8f86' });
    this.box(31.4, F2 + 0.45, -1.75, 0.5, 0.9, 0.5, '#8fa79a', { solid: 1 });
    // the duct that has come down at one end, with the ceiling plates on it: under it
    this.box(35, 9.5, 0, 1, 1.3, 4.36, '#a9b1ad', { solid: 1, shell: 1, kind: K.metal, ao: 0.55 });
    this.box(34.46, 9.5, 0, 0.05, 1.36, 4.36, '#6f7a76', { ao: 0.6 });
    for (let i = 0; i < 7; i++) this.box(34.5 + this.rr(-0.5, 0.9), 10.25, -1.9 + i * 0.62, 1, 0.05, 0.58, '#dfe0d6', { roll: this.rr(-0.4, 0.4), pitch: this.rr(-0.3, 0.3) });
    for (let i = 0; i < 5; i++) this.beam([34.4, 8.86, -1.6 + i * 0.75], [34.3, 8.86 - this.rr(0.08, 0.22), -1.5 + i * 0.75], 0.03, '#c94f2e', 0, { ao: 1 });
    // ---- the theatre ----
    for (const [x, z] of [[46.8, -4.4], [57, 4.3], [57, -4.6]]) this.box(x, F2 + 0.45, z, 0.6, 0.9, 1.4, STEEL, { kind: K.metal, solid: 1 });
    // the pillar with tiles on it, and the big lamp on its arm: between them
    this.box(51.5, F2 + 1.75, -3.45, 0.9, 3.5, 0.9, TILE, { solid: 1, shell: 1, kind: K.tile });
    this.cyl(51.5, 9.86, 1.1, 1.02, 0.24, '#dfe4df', { axis: 'y', det: 1, seg: 18, ao: 1 });
    this.cyl(51.5, 9.72, 1.1, 0.9, 0.05, '#ffffff', { axis: 'y', det: 1, seg: 18, ao: 1, sh: 3 });
    this.beam([51.5, 9.95, 1.1], [51.5, c2, 1.5], 0.1, STEEL, 1, { ao: 1 });
    this.solid(51.5, 9.6, 1.1, 1.8, 0.4, 1.8);
    this.box(51.5, F2 + 0.85, 1.1, 0.7, 0.14, 2, '#4f7f6c');
    this.box(51.5, F2 + 0.4, 1.1, 0.34, 0.8, 0.5, STEEL, { kind: K.metal });
    this.solid(51.5, F2, 1.1, 0.8, 0.95, 2);
    this.stand(49.9, F2, 2.4);
    // ---- the day room ----
    for (const [x, z, a] of [[68, -3.4, 0.3], [71.5, 3.8, 1.2], [74, -4.4, 2]]) {
      this.box(x, F2 + 0.45, z, 0.9, 0.12, 0.9, '#8a7253', { yaw: a });
      this.box(x, F2 + 0.22, z, 0.1, 0.44, 0.1, '#5b4a36', { yaw: a });
      for (const s of [-1, 1]) this.box(x + s * 0.9 * Math.cos(a), F2 + 0.4, z - s * 0.9 * Math.sin(a), 0.5, 0.8, 0.5, ['#5f8f7b', '#a34f3c'][s > 0 ? 1 : 0], { yaw: a, tx: 0.95 });
    }
    // ---- the long wing, upstairs: folding screens across, a row of beds with people under blankets by the line ----
    this.pile(67, F2, B - 5.95, B - 0.5, 2.7, 9);
    this.pile(67, F2, B + 1.7, B + 3.3, 2.7, 10);
    this.box(67, F2 + 3.15, B, 0.12, 0.7, 11.9, MINT, { solid: 1, shell: 1 });
    for (const x of [61, 64.2, 70.6, 73.8]) this.bed(x, F2, B + 4.8, Math.PI, { rug: x > 63 && x < 72 ? 0 : rugs[1] });
    for (const x of [61, 64.2, 70.6]) this.bed(x, F2, B - 4.8, 0, {});
    for (const [i, x] of [42.6, 45.6, 48.6, 51.6].entries()) for (const s of [-1, 1]) this.bed(x, F2, B + s * 4.7, s > 0 ? Math.PI : 0, { rug: rugs[(i + (s > 0 ? 1 : 3)) % 4], head: 1 });
    // ---- where the floors have come down ----
    this.box(32, 7.3, B + 1.75, 1.1, 3.6, 2.6, '#8f8b80', { solid: 1, shell: 1, kind: K.plaster, roll: 0.05, yaw: 0.1 });
    this.box(32, 7.6, B - 3.4, 1.0, 4, 2.2, '#8f8b80', { solid: 1, shell: 1, kind: K.plaster, roll: -0.04, yaw: -0.12 });
    for (let i = 0; i < 12; i++) this.beam([32 + this.rr(-0.4, 0.4), 8.8, B - 2.4 + i * 0.32], [31.6 + this.rr(-0.6, 0.6), 9.2 + this.rr(-0.1, 0.4), B - 2.4 + i * 0.32], 0.03, '#4a3529', 0, { ao: 0.9 });
    this.bed(35.4, 6.35, B - 4.4, 0.5, { soft: 1 });
    this.bed(29.4, 4.4, B + 4.4, 2.2, { soft: 1, rug: rugs[2] });
    this.heap(28.4, B - 4.6, 2, 1.5, '#8f8a7e', { y: F1, ao: 0.7 });
    // the hall by the lifts
    for (const z of [B - 4.4, B + 4.6]) this.box(21, F1 + 0.42, z, 2.2, 0.1, 0.5, '#5f8f7b'), this.box(21, F1 + 0.2, z, 2, 0.4, 0.06, STEEL);
    // the shaft and the floor that is gone: the beam that is left
    this.box(7, 4.15, B, 0.7, 1.6, 11.9, '#8f8b80', { solid: 1, shell: 1, kind: K.plaster, ao: 0.6 });
    this.pile(7, 0, B - 5.95, B - 1.15, 3.3, 12);
    this.pile(7, 0, B + 1.55, B + 5.95, 3.3, 13);
    for (let i = 0; i < 12; i++) this.beam([7.3, 3.36, B - 1.5 + i * 0.3], [7.4 + this.rr(-0.2, 0.4), 3.36 - this.rr(0.05, 0.22), B - 1.5 + i * 0.3], 0.028, '#4a3529', 0, { ao: 0.9 });
    // ---- the cellar ----
    // pipes: some at the ceiling that have sunk, some along the floor
    for (const [y, r, z] of [[2.74, 0.22, '#b9a27a'], [2.83, 0.14, '#a7b2ac'], [0.42, 0.2, '#b9a27a'], [0.7, 0.13, '#8c3f35']])
      this.cyl(-12 + (y > 1.5 ? 0.1 : -0.05) + (r < 0.2 ? 0.4 : 0), y, B, r, 11.9, z, { axis: 'z', seg: 10, ao: 0.7, kind: K.metal });
    this.solid(-11.8, 2.5, B, 0.9, 0.7, 11.9);
    this.solid(-11.8, 0, B, 0.8, 0.86, 11.9);
    for (const s of [-1, 1]) this.box(-12, 1.6, B + s * 4, 1.6, 3.1, 3.4, '#7f8f86', { solid: 1, shell: 1, kind: K.metal, ao: 0.6 }), this.cyl(-10.9, 1.5, B + s * 3.4, 0.35, 0.08, '#dfe4df', { axis: 'x', det: 1, ao: 0.9 });
    // the iron door, off its lower hinge
    this.box(-22.9, 1.25, B - 2.5, 1.5, 2.4, 0.08, '#5b6b62', { kind: K.metal, yaw: 0.2, roll: 0.06 });
    this.solid(-22.9, 0, B - 2.5, 1.5, 2.4, 0.12, 0.2);
    for (const [x, z] of [[-6, B - 4.9], [-17, B + 4.7], [-26, B + 4.6], [-28.5, B - 4.8]]) for (let i = 0; i < 3; i++) this.box(x + this.rr(-0.2, 0.2), 0.3 + i * 0.52, z, 0.9, 0.5, 0.7, ['#8a7253', '#b9cfc3', '#c9c4b5'][i], { yaw: this.rr(-0.3, 0.3) });
    // Sabine's room: stretchers on the floor, more of them behind the line
    for (const [i, [x, z]] of [[-36.5, B - 4.4], [-39.3, B - 4.5], [-36.8, B + 4.3], [-39.6, B + 4.4], [-42.4, B + 4.3], [-45.2, B + 4.4]].entries()) {
      this.box(x, 0.12, z, 0.7, 0.1, 2, '#6f7a5c');
      this.box(x, 0.28, z + 0.1, 0.56, 0.26, 1.6, rugs[i % 4]);
      this.box(x, 0.3, z - 0.85, 0.4, 0.14, 0.3, '#eeece0');
    }
    this.solid(-48.6, 0, B, 1, 2, 5);
    for (let i = 0; i < 5; i++) this.box(-48.6 + (i % 2) * 0.1, 0.9, B - 2 + i, 0.3, 1.8, 0.95, '#d5d3c4', { roll: 0.08 }); // mattresses against the end wall
    this.lead();
    // ---- all over ----
    this.litter(0.5, 19.5, F2, -5.5, 5.5, 150, 21);
    this.litter(20.5, 41.5, F2, -2, 2, 100, 22);
    this.litter(42.5, 77.5, F2, -5.5, 5.5, 190, 23);
    this.litter(39, 77.5, F2, B - 5.5, B + 5.5, 200, 24);
    this.litter(16.5, 27, F1, B - 5.5, B + 5.5, 90, 25);
    this.litter(-49, 15, 0, B - 5.5, B + 5.5, 220, 26);
    this.above(0, 20, c2, 0, 31);
    this.above(20, 42, c2, 0, 32, 2.1);
    this.above(42, 62, c2, 0, 33);
    this.above(62, 78, c2, 0, 34);
    this.above(38, 57, c2, B, 35);
    this.above(57, 78, c2, B, 36);
    this.above(16, 25, F2 - 0.3, B, 37);
    this.above(-22, -3, F1 - 0.3, B, 38);
    this.above(-50, -22, F1 - 0.3, B, 39);
    // the stands of the two lines
    for (const h of Object.values(HOOK)) {
      const f = h.y > 5 ? F2 : 0;
      for (const s of [-1, 1]) this.stand(h.x, f, h.z + (s * h.w) / 2, 0), this.solid(h.x, f, h.z + (s * h.w) / 2, 0.08, 2.1, 0.08);
      this.box(h.x, h.top + 0.16, h.z, 0.24, 0.32, 11.8 - (h.z - B) * 2, h.y > 5 ? MINT : '#8f8b80', { shell: 1, ao: 0.7 });
      this.solid(h.x, h.top, B, 0.24, (h.y > 5 ? TOPY - 0.3 : F1 - 0.3) - h.top, 11.9);
      if (h.y > 5) this.box(h.x, h.top + 0.55, B, 0.16, 0.5, 11.9, '#c9c8bc', { shell: 1, ao: 0.5 });
    }
  }
}
// ---- everything round it: the chimney in the turn, the porter's lodge with the gun, walls, wrecks, the houses of Tarn behind ----
export const LODGE = { x: -34, z: -14, w: 4.4, d: 4.4, slit: [1.15, 0.64, 1.55] }; // width, height and middle of the slit over the ground
export class Yard extends Kept {
  ao() {
    return 1;
  }
  make() {
    const g = (x, z) => this.gy(x, z);
    // the boiler house and its chimney: what he flies round at the end of the wards
    this.box(83.5, g(83, 13) + 1.9, 13, 6, 5, 6.6, '#8a5a45', { shell: 1, solid: 1, kind: K.brick });
    this.box(83.5, g(83, 13) + 4.6, 13, 6.5, 0.4, 7.1, '#8f8b80', { shell: 1 });
    for (let i = 0; i < 7; i++) this.cyl(83, 3 + i * 3.4, 13, 1.35 - i * 0.05, 3.4, i === 5 ? '#d8d2c2' : '#8a5240', { shell: 1, seg: 14, kind: K.brick });
    this.solid(83, 0, 13, 2.4, 24, 2.4);
    this.lodge();
    this.cover();
    // the wall round the grounds, with the gate the wounded are carried to
    const y = (x, z) => g(x, z) + 0.9;
    for (let x = -62; x < 100; x += 6) {
      if (x > -51 && x < -40) continue;
      if ((x * 7) % 5 === 0 && x > 0) continue;
      this.box(x + 3, y(x + 3, -27), -27, 6, 2.6, 0.4, '#8a5a45', { shell: 1, solid: 1, kind: K.brick });
      this.box(x + 3, y(x + 3, -27) + 1.36, -27, 6.1, 0.14, 0.56, '#b3ad9f', { shell: 1 });
    }
    for (const x of [-50.4, -37.6]) this.box(x, y(x, -27) + 0.4, -27, 0.9, 3.4, 0.9, '#b3ad9f', { shell: 1, solid: 1, kind: K.plaster });
    // houses of Tarn, shut and burnt, all round. They end the view
    const R = (this.R = rng(77));
    for (const [x, z, w, d, n] of [[-88, -44, 16, 12, 4], [-66, -52, 14, 12, 3], [-20, -58, 20, 12, 4], [8, -54, 15, 12, 5], [34, -60, 18, 13, 3], [62, -55, 16, 12, 4], [96, -48, 18, 14, 5], [124, -18, 14, 18, 4], [128, 14, 14, 20, 5], [122, 46, 16, 16, 3], [90, 62, 18, 12, 4], [54, 66, 20, 12, 3], [18, 64, 16, 12, 5], [-16, 68, 18, 12, 4], [-52, 64, 16, 12, 3], [-90, 48, 14, 16, 4], [-96, 10, 14, 20, 3]]) this.town(x, z, w, d, n, R);
    // rubble along the long wing, where it has come down
    this.heap(30, 35.5, 4.6, 2.4, '#8f8a7e', { y: g(30, 35) - 0.2, ao: 1 });
    this.heap(31, 17, 3.6, 2, '#8f8a7e', { y: g(31, 17) - 0.2, ao: 1 });
    this.cut(this.W.ruinMat, 'yard');
  }
  town(x, z, w, d, n, R) {
    const y = this.gy(x, z),
      H = n * 3.3,
      col = ['#b0a68a', '#a5907c', '#9c988c', '#a8745c', '#8f9489'][(R() * 5) | 0];
    this.box(x, y + H / 2 - 1.5, z, w, H + 3, d, col, { shell: 1, solid: 1, kind: K.plaster });
    for (let f = 0; f < n; f++)
      for (const s of [0, 1, 2, 3]) {
        const l = s % 2 ? d : w,
          k = Math.floor(l / 3.2);
        for (let i = 0; i < k; i++) {
          const u = ((i + 0.5) / k - 0.5) * l,
            [a, b] = [[u, d / 2 + 0.03], [w / 2 + 0.03, u], [u, -d / 2 - 0.03], [-w / 2 - 0.03, u]][s];
          this.box(x + a, y + f * 3.3 + 1.8, z + b, s % 2 ? 0.06 : 1.2, 1.6, s % 2 ? 1.2 : 0.06, R() < 0.25 ? '#7a5f42' : R() < 0.3 ? '#4b5a5e' : '#1c1f20', { nb: 1 });
        }
      }
    // a roof that is half gone
    if (R() < 0.55) this.box(x, y + H + 1.3, z, w + 0.8, 2.7, d + 0.8, ['#7a4a3a', '#6b4a40', '#5d5650'][(R() * 3) | 0], { shell: 1, tz: 0.1, tx: 0.9 });
    else for (let i = 0; i < 6; i++) this.box(x + (R() - 0.5) * w * 0.8, y + H + 0.7, z + (R() - 0.5) * d * 0.8, 1 + R() * 3, 0.8 + R() * 2.4, 0.4, col, { yaw: R() < 0.5 ? 0 : 1.57, shell: 1, kind: K.brick });
  }
  lodge() {
    const { x, z, w, d, slit } = LODGE,
      y = this.gy(x, z),
      [sw, sh, sy] = slit,
      col = { col: '#1d4436', kind: K.plaster, ext: 1 },
      inn = { col: '#6f6a5e', kind: K.plaster },
      wall = (ax, c, out, ops) => this.panel({ ax, c, u0: (ax === 'x' ? z : x) - w / 2, u1: (ax === 'x' ? z : x) + w / 2, v0: y - 1.5, v1: y + 2.9, t: 0.4, ops, [out > 0 ? 'A' : 'B']: col, [out > 0 ? 'B' : 'A']: inn, O: '#8f8b81', rim: 1, step: 3 });
    // the slit that looks along the colonnade, and the one the gun stands in, towards the cellar door
    wall('x', x + w / 2, 1, [[z - sw / 2, z + sw / 2, y + sy - sh / 2, y + sy + sh / 2]]);
    wall('x', x - w / 2, -1, []);
    wall('z', z + d / 2, 1, [[x - 1, x + 1, y + 1, y + 1.7]]);
    // the slow way in: the window on the north side, wide open. He has to get over the fence and turn for it
    wall('z', z - d / 2, -1, [[x - 1.1, x + 1.1, y + 0.75, y + 2.45]]);
    for (const s of [-1, 1]) this.box(x + s * 1.2, y + 1.6, z - d / 2 - 0.22, 0.2, 1.9, 0.06, '#fffdf2', { ao: 1, sh: 2 });
    this.box(x, y + 2.56, z - d / 2 - 0.22, 2.6, 0.2, 0.06, '#fffdf2', { ao: 1, sh: 2 });
    this.box(x, y + 3.05, z, w + 1, 0.36, d + 1, '#e8e6da', { shell: 1, solid: 1, kind: K.plaster });
    this.box(x, y + 4, z, w + 0.6, 1.7, d + 0.6, '#a8452f', { shell: 1, solid: 1, tx: 0.35, tz: 0.35 });
    // a dark fence on both sides of it, so that the slit is the only light there
    for (const s of [-1, 1]) {
      const n = s > 0 ? 2.6 : 9;
      this.box(x + 1.2, this.gy(x, z + s * 5) + 1.1, z + s * (w / 2 + n / 2), 0.2, 2.9, n, '#263b33', { shell: 1, solid: 1, kind: K.plank });
    }
    this.box(x, y - 0.1, z, w, 0.2, d, '#5f5c56', { shell: 1 });
    // sandbags round it, never over the edge of the slits
    const R = rng(8);
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 8; i++) {
        const q = -w / 2 + (i + 0.5) * (w / 8) + (r % 2) * 0.2;
        this.box(x + w / 2 + 0.5, y + 0.13 + r * 0.24, z + q, 0.4, 0.25, 0.58, ['#8a7d5e', '#7d7152', '#93866a'][(i + r) % 3], { yaw: (R() - 0.5) * 0.12 });
        if (r < 3) this.box(x + q, y + 0.13 + r * 0.24, z + d / 2 + 0.5, 0.58, 0.25, 0.4, ['#8a7d5e', '#7d7152', '#93866a'][(i + r) % 3], { yaw: (R() - 0.5) * 0.12 });
      }
    this.solid(x + w / 2 + 0.5, y - 1, z, 0.5, 2, w);
    this.solid(x, y - 1, z + d / 2 + 0.5, w, 1.8, 0.5);
    // white paint round the slit from when it was a ticket window: it can be seen from the far end
    this.box(x + w / 2 + 0.22, y + sy + sh / 2 + 0.17, z, 0.06, 0.26, sw + 0.9, '#fffdf2', { ao: 1, sh: 2.2 });
    for (const s of [-1, 1]) this.box(x + w / 2 + 0.22, y + sy, z + s * (sw / 2 + 0.2), 0.06, sh + 0.1, 0.3, '#fffdf2', { ao: 1, sh: 2.2 });
  }
  // the covered way along the north side of the wards, and what stands in it: the line to the slit, see GATES.slit
  cover() {
    const z0 = -14,
      g = (x, z = z0) => this.gy(x, z),
      wall = (x, a, b, y0, y1, t, col, kind) => {
        this.box(x, g(x) + (y0 + y1) / 2, (a + b) / 2, t, y1 - y0, b - a, col, { shell: 1, solid: 1, kind });
      };
    for (let x = 2; x < 54; x += 4) {
      const y = g(x);
      for (const s of [-1.9, 1.9]) this.box(x, y + 1.5, z0 + s, 0.16, 3.6, 0.16, '#5b6b62', { shell: 1 }), this.solid(x, y - 0.5, z0 + s, 0.16, 3.8, 0.16);
      this.box(x, y + 3.2, z0, 0.12, 0.16, 4, '#5b6b62', { shell: 1 });
      if ((x / 2) % 3 !== 1) this.box(x + 2, y + 3.34, z0, 3.9, 0.06, 4.2, '#8b9791', { shell: 1, kind: K.metal, roll: this.rr(-0.04, 0.04) });
      this.solid(x + 2, y + 3.3, z0, 3.9, 0.1, 4.2);
    }
    // two ambulances across it, nose against nose, with a gap between them
    const [ax, , az] = GATES.slit[0].at;
    for (const s of [-1, 1]) {
      const y = g(ax),
        z = az + s * (1 + 2.6);
      this.box(ax, y + 1.35, z + s * 0.55, 2, 1.9, 4.1, '#dfe2d8', { shell: 1 });
      this.box(ax, y + 0.95, z - s * 2.02, 1.9, 1.1, 1.1, '#dfe2d8', { shell: 1 });
      this.box(ax, y + 1.75, z - s * 1.7, 1.7, 0.7, 0.5, '#232b2e', { shell: 1 });
      for (const e of [-1.02, 1.02]) this.box(ax + e, y + 1.2, z + s * 0.5, 0.04, 0.34, 4, '#1f6b4b', { shell: 1 }), this.box(ax + e, y + 1.75, z + s * 1, 0.05, 0.6, 0.6, '#1f6b4b', { shell: 1 });
      for (const e of [-0.85, 0.85]) for (const f of [-1.6, 1.5]) this.cyl(ax + e, y + 0.38, z + f, 0.38, 0.26, '#1b1b1a', { axis: 'x', det: 1, seg: 10 });
      this.solid(ax, y - 0.4, z, 2, 2.75, 5.2);
      this.box(ax, y + 2.36, z + s * 0.2, 0.3, 0.12, 0.9, '#3a5a7a', { shell: 1 });
    }
    // a minibus that has burned out, across the way. Both its doors are gone
    const [bx, by, bz] = GATES.slit[1].at,
      y = g(bx),
      r = '#6b4636';
    for (const s of [-1, 1]) {
      const z = bz + s * (0.95 + 0.95);
      this.box(bx, y + 1.25, z, 1.9, 1.9, 1.9, r, { shell: 1, kind: K.metal });
      for (const e of [-0.96, 0.96]) this.box(bx + e, y + 1.6, z, 0.03, 0.6, 1.3, '#171614', { shell: 1 }), this.box(bx + e, y + 1.45, bz + s * 0.99, 0.08, 1.6, 0.09, '#c9a66b', { shell: 1 });
      for (const e of [-0.75, 0.75]) this.cyl(bx + e, y + 0.32, z, 0.32, 0.22, '#171614', { axis: 'x', det: 1, seg: 9 });
      this.solid(bx, y - 0.4, z, 1.9, 2.7, 1.9);
    }
    this.box(bx, y + by + 0.75 + 0.12, bz, 1.9, 0.24, 1.94, r, { shell: 1, kind: K.metal });
    this.solid(bx, y + by + 0.75, bz, 1.9, 0.9, 1.9);
    this.box(bx, y + 0.55, bz, 1.9, 0.3, 1.94, '#4b3a30', { shell: 1, kind: K.metal });
    this.solid(bx, y - 0.4, bz, 1.9, 1.1, 1.9);
    // planks and bags across, with a man's door in them
    const [px, , pz] = GATES.slit[2].at;
    for (const [a, b] of [[-18.6, pz - 0.95], [pz + 0.95, -7]]) {
      this.solid(px, g(px) - 0.4, (a + b) / 2, 0.4, 3.7, b - a);
      for (let i = 0; i < 7; i++) this.box(px + this.rr(-0.03, 0.03), g(px) + 0.24 + i * 0.44, (a + b) / 2, 0.08, 0.41, b - a, ['#8a7253', '#7a5f42', '#99805c'][i % 3], { kind: K.plank, shell: 1 });
    }
    for (const s of [-1, 1]) this.box(px, g(px) + 1.5, pz + s * 1, 0.2, 3.2, 0.12, '#d9d2bc', { shell: 1 });
    // the garden wall, and the gate in it
    const [wx, wy, wz] = GATES.slit[3].at,
      wt = wy + 1.1;
    wall(wx, -27, wz - 0.95, -0.6, 3, 0.4, '#8a5a45', K.brick);
    wall(wx, wz + 0.95, -6.2, -0.6, 3, 0.4, '#8a5a45', K.brick);
    wall(wx, wz - 0.95, wz + 0.95, wt, 3.3, 0.44, '#b3ad9f', K.plaster);
    for (const s of [-1, 1]) this.box(wx, g(wx) + wt / 2, wz + s * 1.02, 0.5, wt, 0.16, '#ddd6c2', { shell: 1 });
    // a lamp behind him, so that the slit is a line of light
    this.box(LODGE.x - 1.9, g(LODGE.x) + 1.6, LODGE.z, 0.1, 1.3, 3, '#ffd08a', { shell: 1, sh: 5 });
  }
}
let made = null;
export const hospital = (W) => {
  if (made) return made;
  const h = new Hospital(W, { x: SITE.x, z: SITE.z, yaw: 0, w: 40, d: 40, fh: 3.8, seed: 91 });
  const y = new Yard(W, { x: SITE.x, z: SITE.z, yaw: 0, w: 1, d: 1, fh: 3.8, seed: 92, base: h.y });
  return (made = { h, y });
};
void T;
