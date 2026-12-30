// The small boats of Dead Water, the lifeboats and the harbor wall. They ride the real waves of sea.js.
import * as T from 'three';
import { Geo, clamp, rng } from '../util.js';
import { Hull } from './hull.js';
import { rr, R } from './stage.js';
import { LEVEL } from './sea.js';
const G = () => new Geo().at(0, 0, 0);
let KEPT = {};
const kept = (id, f) => (KEPT[id] ||= Object.assign(f().build(), { keep: true }));
export class Boat extends Hull {
  // leap: it leaves the water at the top of a wave
  constructor(S, sea, geo, mat, x, z, o = {}) {
    super([6, 8]);
    this.S = S;
    this.sea = sea;
    this.x = x;
    this.z = z;
    this.yaw = 0;
    this.p = this.r = 0;
    this.leap = o.leap;
    this.len = o.len || 3.4;
    this.y = sea.h(x, z);
    this.m = new T.Mesh(geo, mat);
    this.m.castShadow = this.m.receiveShadow = true;
    this.o.add(this.m);
    S.stage.g.add(this.o);
    this.place(0);
  }
  place(dt) {
    const s = this.sea,
      c = Math.cos(this.yaw),
      n = Math.sin(this.yaw),
      l = this.len,
      a = s.h(this.x + n * l, this.z + c * l),
      b = s.h(this.x - n * l, this.z - c * l),
      d = s.h(this.x + c * 1.4, this.z - n * 1.4),
      e = s.h(this.x - c * 1.4, this.z + n * 1.4),
      h = (a + b) / 2,
      y0 = this.y,
      p0 = this.p,
      r0 = this.r;
    let p = -Math.atan2(a - b, l * 2),
      r = Math.atan2(d - e, 2.8) * 0.7,
      k = 5;
    if (this.leap && dt > 0) {
      this.fly = (this.fly ?? 0) - 9.81 * dt;
      this.y += this.fly * dt;
      if (this.y <= h) {
        if (this.fly < -3.5) this.slap = Math.min(1, -this.fly / 9);
        this.y = h;
        this.fly = clamp((h - (this.h0 ?? h)) / dt, -6, 7.5);
        k = 9;
      } else if (this.y > h + 0.35) (p = 0.1), (k = 1.4), (r = 0);
      this.h0 = h;
    } else this.y += dt ? (h - this.y) * Math.min(1, dt * 7) : h - this.y;
    const q = dt ? Math.min(1, dt * k) : 1;
    this.p += (p - this.p) * q;
    this.r += (r - this.r) * q;
    if (dt > 0) {
      this.vy = (this.y - y0) / dt;
      this.w.set((this.p - p0) / dt, 0, (this.r - r0) / dt);
    }
    this.o.position.set(this.x, this.y, this.z);
    this.o.rotation.set(this.p, this.yaw, this.r);
    this.o.updateMatrix();
  }
}
// Water that a boat throws: thin torn rags that lie low and are drawn out with the wind, and a little smoke of it over them. k: how hard
export function rags(fx, x, y, z, s, k) {
  // drops, drawn out along the way they fly
  for (let i = 0; i < 2; i++) fx.emit(x, y, z + rr(-0.5, 0.5), s * rr(2, 7) * k, rr(1, 4.5) * k, rr(-9, -1), 0.05, 0.02, rr(0.3, 0.7), [0.62, 0.66, 0.67], [0.42, 0.46, 0.48], 0.75, { shape: 5, g: 9, drag: 0.4, wind: 0.6, len: 0.035, fade: 0.01 });
  // and the sheet between them that the wind takes
  fx.emit(x, y, z, s * rr(1, 3.4) * k, rr(0.4, 1.7) * k, rr(-13, -6), 0.09, rr(0.28, 0.6), rr(0.4, 0.85), [0.5, 0.54, 0.55], [0.34, 0.38, 0.4], 0.3 + 0.2 * k, { shape: 2, g: 3.4, drag: 0.3, wind: 1, len: 0.13, tear: 0.95, fade: 0.02 });
}
// a fast cabin boat, grey, with crates under a net aft and a gun on the roof
export const fast = () =>
  kept('fast', () => {
    const g = G(),
      C = '#4a555b';
    g.box(0, 0.35, -0.6, 2.7, 1.1, 7.6, C, 1.08, 1).box(0, 0.5, 3.9, 2.5, 0.9, 1.9, C, 0.55, 1, 0, 0.25).box(0, 0.45, 5, 1.2, 0.6, 1.1, C, 0.3, 1, 0, 0.3);
    g.box(0, 0.98, 0, 2.8, 0.12, 8.6, '#2a3033').box(0, 1.7, 1.2, 2, 1.4, 2.6, '#59656b', 0.85, 0.8).box(0, 1.95, 2.35, 1.6, 0.6, 0.3, '#101618').box(0, 2.5, 0.9, 1.7, 0.1, 2, '#39434a');
    g.box(0, 2.85, 0.4, 0.5, 0.5, 0.5, '#33393a').box(0, 2.95, -0.5, 0.12, 0.12, 1.6, '#1a1c1c');
    for (const [x, z, k] of [[-0.6, -1.4, 0], [0.6, -1.4, 1], [-0.6, -2.6, 1], [0.6, -2.6, 0], [0, -2, 2]]) g.box(x, k > 1 ? 1.95 : 1.36, z, 1.1, 0.62, 1.1, ['#59623f', '#4f5a3a', '#5d5a3c'][k]);
    for (const x of [-0.6, 0.6]) g.box(x, 0.9, -4.6, 0.55, 1.1, 0.5, '#1d2224');
    return g;
  });
// our own: nine metres of wood and tar that has worked for a living. A wheelhouse forward, an arch with the radar, tyres along the sides, and a lit
// square of deck aft
export const PAD = { x: 0, y: 1.02, z: -1.9, w: 2.7, d: 3.6 };
export const ARCH = { x: 1.36, z: 1.12, y: 3.05 };
const HULLS = [
  [-4.15, 1.42, 1.2, 1.3],
  [-3, 1.62, 1.42, 1.3],
  [-1, 1.7, 1.5, 1.32],
  [1, 1.7, 1.46, 1.42],
  [2.6, 1.55, 1.12, 1.62],
  [3.9, 1.12, 0.6, 1.92],
  [4.8, 0.5, 0.18, 2.2],
  [5.15, 0.06, 0.03, 2.35],
]; // z, half the width at the rail and at the water, height of the rail
export const ours = () =>
  kept('ours', () => {
    const g = G(),
      R = rng(77),
      BLUE = '#22363f',
      CREAM = '#a9a595',
      TAR = '#14181a',
      RUSTY = ['#5e3a28', '#6d4630', '#4a2f22'];
    // planks: five strakes on each side, from the red bottom to the rail
    for (let i = 0; i < HULLS.length - 1; i++) {
      const A = HULLS[i],
        B = HULLS[i + 1],
        at = (q, t, s) => [s * (t < 0 ? q[2] * (1 + t * 0.7) : q[2] + (q[1] - q[2]) * Math.pow(t, 0.7)), t < 0 ? t * 0.7 : 0.1 + (q[3] - 0.1) * t, q[0]];
      for (const s of [-1, 1])
        for (let k = -1; k < 5; k++) {
          const t0 = k < 0 ? -0.8 : k / 5,
            t1 = k < 0 ? 0 : (k + 1) / 5,
            c = k < 0 ? '#5a231c' : k === 4 ? CREAM : BLUE,
            a = at(A, t0, s),
            b = at(B, t0, s),
            d = at(B, t1, s),
            e = at(A, t1, s),
            sh = 0.86 + R() * 0.26;
          s > 0 ? g.quad(b, a, e, d, c, sh) : g.quad(a, b, d, e, c, sh);
          // inside of the rail
          if (k > 2) s > 0 ? g.quad(a.map((v, n) => (n ? v : v - 0.09)), b.map((v, n) => (n ? v : v - 0.09)), d.map((v, n) => (n ? v : v - 0.09)), e.map((v, n) => (n ? v : v - 0.09)), CREAM, 0.7 * sh) : g.quad(b.map((v, n) => (n ? v : v + 0.09)), a.map((v, n) => (n ? v : v + 0.09)), e.map((v, n) => (n ? v : v + 0.09)), d.map((v, n) => (n ? v : v + 0.09)), CREAM, 0.7 * sh);
        }
      // the cap on the rail, and a rubbing strake
      const l = Math.hypot(B[0] - A[0], B[1] - A[1], B[3] - A[3]);
      for (const s of [-1, 1]) {
        g.at((s * (A[1] + B[1])) / 2, (A[3] + B[3]) / 2, (A[0] + B[0]) / 2, Math.atan2(s * (B[1] - A[1]), B[0] - A[0]), -Math.atan2(B[3] - A[3], B[0] - A[0])).box(-s * 0.04, 0.03, 0, 0.2, 0.07, l + 0.03, '#4b3626').box(s * 0.03, -0.42, 0, 0.09, 0.1, l + 0.03, '#2b211a');
        g.at(0, 0, 0);
      }
    }
    g.quad([-1.42, 1.3, -4.15], [-1.2, -0.3, -4.15], [1.2, -0.3, -4.15], [1.42, 1.3, -4.15], BLUE, 0.9);
    g.box(0, 1.33, -4.12, 2.9, 0.07, 0.2, '#4b3626');
    // the deck: planks with black between them, darker where it is walked on
    g.box(0, 0.9, 0, 3, 0.1, 8, '#1a1613');
    for (let i = 0; i < 13; i++) g.box((i - 6) * 0.235, 0.955, -0.05, 0.205, 0.05, 7.9, ['#5c4a36', '#51402f', '#665340'][(R() * 3) | 0]);
    g.quad([-1.05, 1.5, 3.2], [1.05, 1.5, 3.2], [0.2, 1.95, 4.75], [-0.2, 1.95, 4.75], '#51402f', 0.9);
    // the wheelhouse: leaning windows forward, a visor, a door that stands open, and rust from every screw
    g.box(0, 1.55, 2.3, 1.9, 1.25, 1.75, CREAM).box(0, 2.62, 2.3, 1.86, 0.16, 1.7, CREAM);
    for (const [x, z] of [[-0.88, 1.5], [0.88, 1.5], [-0.88, 3.08], [0.88, 3.08], [-0.3, 3.1], [0.3, 3.1], [-0.88, 2.3], [0.88, 2.3]]) g.box(x, 2.35, z, 0.12, 0.5, 0.12, CREAM);
    g.box(0, 2.35, 1.5, 1.8, 0.5, 0.1, CREAM).box(0, 2.76, 2.38, 2.3, 0.1, 2.3, BLUE).box(0, 2.72, 3.5, 2.2, 0.05, 0.3, BLUE);
    g.box(0.35, 1.7, 1.41, 0.72, 1.5, 0.05, '#0d0f0f').box(-0.1, 1.72, 1.12, 0.05, 1.5, 0.62, '#8d897b');
    for (let i = 0; i < 26; i++) {
      const l = 0.12 + R() * 0.55,
        a = i % 3;
      a ? g.box((a > 1 ? 1 : -1) * 0.955, 2.05 - R() * 0.3 - l / 2, 1.5 + R() * 1.6, 0.012, l, 0.03 + R() * 0.04, RUSTY[(R() * 3) | 0]) : g.box((R() - 0.5) * 1.8, 2.05 - R() * 0.3 - l / 2, 3.18, 0.03 + R() * 0.04, l, 0.012, RUSTY[(R() * 3) | 0]);
    }
    for (let i = 0; i < 24; i++) {
      const s = i % 2 ? 1 : -1,
        l = 0.2 + R() * 0.6;
      g.box(s * 1.735, 0.92 - l / 2, -3.2 + R() * 4.6, 0.03, l, 0.03 + R() * 0.05, RUSTY[(R() * 3) | 0]);
    }
    // on the roof: a raft in its drum, a searchlight, two whips
    g.cyl(-0.45, 3.02, 2.1, 0.23, 0.85, '#c9c7bd', 12, 'z').box(-0.45, 3.02, 2.1, 0.49, 0.05, 0.06, TAR).cyl(0.6, 2.98, 3.2, 0.14, 0.2, '#3a4142', 10, 'z').cyl(0.6, 2.98, 3.31, 0.12, 0.03, '#dfe6e2', 10, 'z');
    for (const [x, h] of [[-0.95, 2.4], [0.98, 1.7]]) g.box(x, 2.8 + h / 2, 1.6, 0.022, h, 0.022, '#c5c6bd');
    // the arch: two legs, a bridge between them, the radar in its flat box, lamps and the mast with the light one steers by
    for (const s of [-1, 1]) g.box(s * ARCH.x, 2, ARCH.z, 0.09, 2.1, 0.09, '#6d7371').box(s * (ARCH.x - 0.16), 2.92, ARCH.z, 0.4, 0.07, 0.09, '#6d7371').box(s * (ARCH.x - 0.02), 2.4, ARCH.z - 0.08, 0.14, 0.18, 0.1, s > 0 ? '#1f7d4c' : '#a3271c');
    g.box(0, 3, ARCH.z, 2.5, 0.09, 0.1, '#6d7371').cyl(0, 3.2, ARCH.z, 0.33, 0.2, '#c9c7bd', 14).cyl(0, 3.08, ARCH.z, 0.2, 0.08, '#6d7371', 10).box(0.62, 3.85, 1.6, 0.06, 2.2, 0.06, '#8d8f88').box(0.62, 4.3, 1.6, 0.5, 0.04, 0.04, '#8d8f88').cyl(0.62, 4.98, 1.6, 0.07, 0.14, '#ffdf9a', 8);
    // tyres on ropes along the sides, worn grey, none of them straight
    const ring = (x, y, z, r, w, c, n = 14, ax = 'x') => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832,
          b = ((i + 1) / n) * 6.2832,
          P = (t, q, e) => (ax === 'x' ? [x + e, y + Math.cos(t) * q, z + Math.sin(t) * q] : [x + Math.sin(t) * q, y + e, z + Math.cos(t) * q]);
        g.quad(P(a, r, w), P(b, r, w), P(b, r, -w), P(a, r, -w), c, 1);
        g.quad(P(a, r, -w), P(b, r, -w), P(b, r, w), P(a, r, w), c, 1);
        for (const e of [-w, w]) g.quad(P(a, r * 0.55, e), P(b, r * 0.55, e), P(b, r, e), P(a, r, e), c, 1.15), g.quad(P(a, r, e), P(b, r, e), P(b, r * 0.55, e), P(a, r * 0.55, e), c, 1.15);
        g.quad(P(a, r * 0.55, -w), P(b, r * 0.55, -w), P(b, r * 0.55, w), P(a, r * 0.55, w), '#060707', 1);
        g.quad(P(a, r * 0.55, w), P(b, r * 0.55, w), P(b, r * 0.55, -w), P(a, r * 0.55, -w), '#060707', 1);
      }
    };
    for (const s of [-1, 1])
      for (const [i, z] of [-3.1, -1.75, -0.2, 1.3].entries()) {
        const y = 0.72 + [0.05, -0.06, 0.02, 0.1][i];
        ring(s * 1.85, y, z, 0.36, 0.09, ['#25282a', '#2e3031', '#1f2223', '#2a2b2a'][i]);
        for (const e of [-1, 1]) g.at(s * 1.79, y + 0.46, z + e * 0.13, 0, e * 0.42, 0).box(0, 0, 0, 0.03, 0.46, 0.03, '#8b7a55').at(0, 0, 0);
      }
    // a rope along the rail in loops, a coil on the deck, and one that has come loose
    for (const s of [-1, 1])
      for (let k = 0; k < 4; k++)
        for (let i = 0; i < 6; i++) {
          const u = i / 6,
            v = (i + 1) / 6,
            Y = (t) => 1.2 - 0.24 * (1 - (2 * t - 1) ** 2),
            z0 = -3.6 + k * 1.15,
            a = z0 + u * 1.15,
            b = z0 + v * 1.15;
          g.at(s * 1.735, (Y(u) + Y(v)) / 2, (a + b) / 2, 0, -Math.atan2(Y(v) - Y(u), b - a)).box(0, 0, 0, 0.035, 0.035, Math.hypot(b - a, Y(v) - Y(u)) + 0.02, '#a08d62').at(0, 0, 0);
        }
    for (let k = 0; k < 4; k++) ring(-1.05, 1.02 + k * 0.05, 0.62, 0.3 - k * 0.012, 0.026, k % 2 ? '#9a875d' : '#87754f', 12, 'y');
    // cans, a crate for the drones, a bucket, a boathook on the roof
    g.box(-1.12, 1.2, 1.5, 0.2, 0.44, 0.36, '#6b2a20').box(-1.12, 1.2, 1.95, 0.2, 0.44, 0.36, '#4f5a3a').box(-1.12, 1.45, 1.5, 0.06, 0.05, 0.2, TAR).cyl(1.2, 1.12, 2.2, 0.14, 0.28, '#5d6566', 10);
    g.box(1.0, 2.86, 2.4, 0.04, 0.04, 2.6, '#7a6243');
    // the square: orange tape on the boards, worn at the corners, and rubber in the middle
    g.box(PAD.x, 0.995, PAD.z, PAD.w, 0.04, PAD.d, '#1d201f');
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const k = 0.8 + R() * 0.35,
          n = g.c.length;
        g.box(s * (PAD.w / 2 - 0.1), 1.02, PAD.z + ((i - 4) * PAD.d) / 9, 0.17 + R() * 0.03, 0.03, PAD.d / 9 - (R() < 0.2 ? 0.1 : 0), '#e8661a');
        if (i < 7) g.box(((i - 3) * PAD.w) / 7, 1.02, PAD.z + s * (PAD.d / 2 - 0.1), PAD.w / 7, 0.03, 0.17 + R() * 0.03, '#e8661a');
        for (let j = n; j < g.c.length; j++) g.c[j] *= k;
      }
    g.box(0, 1.02, PAD.z, 0.9, 0.03, 0.15, '#e8661a').box(0, 1.02, PAD.z, 0.15, 0.03, 0.9, '#e8661a');
    return g;
  });
// the light in the wheelhouse, seen through the panes, and the lamp over the deck
export const oursLit = () =>
  kept('oursLit', () => {
    const g = G(),
      put = (x, y, z, w, h, d, c, m) => {
        const n = g.c.length;
        g.box(x, y, z, w, h, d, c);
        for (let i = n; i < g.c.length; i++) g.c[i] *= m;
      };
    for (const s of [-1, 1]) {
      for (const z of [1.9, 2.7]) put(s * 0.86, 2.44, z, 0.02, 0.3, 0.66, '#ff9d3e', 0.62), put(s * 0.86, 2.19, z, 0.02, 0.2, 0.66, '#b8621c', 0.26);
      put(s * 0.59, 2.44, 3.09, 0.46, 0.3, 0.02, '#ff9d3e', 0.55);
      put(s * 0.59, 2.19, 3.09, 0.46, 0.2, 0.02, '#b8621c', 0.24);
    }
    put(0, 2.35, 3.09, 0.46, 0.5, 0.02, '#e08a34', 0.35);
    put(-0.05, 2.25, 3.105, 0.26, 0.2, 0.02, '#1a0f08', 1); // the wheel
    put(0.34, 2.2, 1.42, 0.5, 0.42, 0.04, '#d9822e', 0.3); // out through the door
    put(0, 2.9, ARCH.z - 0.09, 0.42, 0.08, 0.06, '#ffe2ac', 6);
    return g;
  });
// Bram in his oilskins: 0 is his feet and he looks astern. One hand is on the leg of the arch. The other arm is a thing of its own, so it can wave
const Y = '#a67a18',
  DIM = '#6e4f10';
// a tube through rings [x, y, z, half the width, half the depth], round to the eye
function tube(g, rs, col, n = 16) {
  const at = (k, i) => {
    const [x, y, z, a, b] = rs[k],
      t = (i / n) * 6.2832;
    return [x + Math.cos(t) * a, y, z - Math.sin(t) * b];
  };
  for (let k = 0; k < rs.length - 1; k++)
    for (let i = 0; i < n; i++) {
      const s = g.n.length,
        c = Array.isArray(col) ? col[k] : col,
        f = 1 + 0.1 * Math.sin(i * 2.4 + k); // folds
      g.quad(at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i), c, f);
      const d = rs[k + 1][3] - rs[k][3],
        h = Math.hypot(rs[k + 1][0] - rs[k][0], rs[k + 1][1] - rs[k][1], rs[k + 1][2] - rs[k][2]) || 1;
      [i, i + 1, i + 1, i, i + 1, i].forEach((e, m) => {
        const t = (e / n) * 6.2832,
          v = [Math.cos(t), -d / h, -Math.sin(t)],
          l = Math.hypot(...v),
          M = g.m.elements;
        for (let q = 0; q < 3; q++) g.n[s + m * 3 + q] = (M[q] * v[0] + M[4 + q] * v[1] + M[8 + q] * v[2]) / l;
      });
    }
}
// an arm from a to b: a sleeve that is wide at the cuff, and a glove
function sleeve(g, a, b, r0, r1, col = Y) {
  const d = b.map((v, i) => v - a[i]),
    l = Math.hypot(...d);
  g.at(...a, Math.atan2(d[0], d[2]), Math.acos(d[1] / l));
  tube(g, [[0, 0, 0, r0, r0], [0, l * 0.5, 0, (r0 + r1) / 2, (r0 + r1) / 2], [0, l, 0, r1, r1]], col, 12);
  g.at(0, 0, 0);
}
const fist = (g, x, y, z) => tube(g, [[x, y - 0.07, z, 0.01, 0.01], [x, y - 0.045, z, 0.05, 0.045], [x, y + 0.03, z, 0.055, 0.05], [x, y + 0.075, z, 0.01, 0.01]], '#1c1d1b', 10);
export const bram = () =>
  kept('bram', () => {
    const g = G();
    for (const s of [-1, 1]) {
      // sea boots, set wide
      tube(g, [[s * 0.17, 0, -0.05, 0.065, 0.15], [s * 0.17, 0.08, -0.04, 0.065, 0.14], [s * 0.17, 0.13, 0, 0.06, 0.08], [s * 0.165, 0.38, 0.01, 0.075, 0.08]], '#20261f', 12);
      tube(g, [[s * 0.165, 0.34, 0.01, 0.095, 0.1], [s * 0.15, 0.6, 0, 0.095, 0.1], [s * 0.11, 0.86, 0.02, 0.11, 0.12]], DIM, 12);
    }
    // the coat: to the knees, belted, and he leans a little into the wind
    tube(g, [[0, 0.56, 0.03, 0.27, 0.2], [0, 0.6, 0.03, 0.265, 0.195], [0, 0.84, 0.02, 0.22, 0.165], [0, 0.98, 0.01, 0.2, 0.145], [0, 1.14, -0.01, 0.215, 0.15], [0, 1.32, -0.03, 0.235, 0.15], [0, 1.42, -0.035, 0.2, 0.125], [0, 1.49, -0.04, 0.1, 0.09]], [DIM, Y, Y, Y, Y, Y, Y]);
    tube(g, [[0, 0.95, 0.01, 0.206, 0.152], [0, 1, 0.01, 0.206, 0.152]], '#1d1a12');
    // a life vest over it, faded
    tube(g, [[0, 1.05, -0.01, 0.225, 0.175], [0, 1.09, -0.015, 0.24, 0.195], [0, 1.3, -0.03, 0.245, 0.19], [0, 1.37, -0.035, 0.2, 0.145]], ['#8d3a16', '#a5461b', '#8d3a16']);
    for (const s of [-1, 1]) g.box(s * 0.1, 1.2, -0.207, 0.035, 0.24, 0.02, '#b9b9ac');
    g.box(0, 1.14, -0.21, 0.3, 0.03, 0.015, '#1d1a12');
    // the head: a face in the shade of the hood, a grey beard
    tube(g, [[0, 1.47, -0.05, 0.05, 0.06], [0, 1.53, -0.07, 0.07, 0.085], [0, 1.6, -0.075, 0.075, 0.09], [0, 1.68, -0.07, 0.075, 0.09], [0, 1.74, -0.06, 0.05, 0.07]], ['#4a4640', '#5a564e', '#8a5f48', '#7d553f'], 14);
    g.box(0, 1.625, -0.165, 0.022, 0.05, 0.03, '#8f614a').box(-0.03, 1.65, -0.155, 0.03, 0.014, 0.02, '#14100c').box(0.03, 1.65, -0.155, 0.03, 0.014, 0.02, '#14100c');
    tube(g, [[0, 1.42, -0.03, 0.15, 0.12], [0, 1.5, -0.01, 0.125, 0.12], [0, 1.6, 0.012, 0.118, 0.118], [0, 1.7, 0.005, 0.115, 0.13], [0, 1.77, -0.02, 0.095, 0.13], [0, 1.815, -0.03, 0.05, 0.08], [0, 1.83, -0.03, 0.005, 0.01]], Y);
    g.box(0, 1.745, -0.155, 0.17, 0.022, 0.07, DIM);
    // the arm that holds on
    sleeve(g, [0.2, 1.36, -0.02], [0.37, 1.13, 0.03], 0.085, 0.07);
    sleeve(g, [0.37, 1.13, 0.03], [0.4, 1.36, 0.13], 0.07, 0.075);
    fist(g, 0.41, 1.41, 0.16);
    return g;
  });
export const arm = () =>
  kept('arm', () => {
    const g = G(); // 0 is the shoulder
    sleeve(g, [0, 0, 0], [-0.2, 0.12, -0.12], 0.085, 0.07);
    sleeve(g, [-0.2, 0.12, -0.12], [-0.17, 0.38, -0.2], 0.07, 0.078);
    fist(g, -0.165, 0.44, -0.215);
    return g;
  });
export const life = () =>
  kept('life', () => {
    const g = G();
    g.box(0, 0.4, 0, 2.6, 1.1, 6.4, '#d9641e', 1.05, 1.05).box(0, 1.4, -0.2, 2.4, 1, 5.4, '#e0702a', 0.7, 0.85).box(0, 1.5, 0, 2.52, 0.1, 5.5, '#e8e2d0');
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box(s * 1.08, 1.45, -1.8 + i * 1.1, 0.1, 0.3, 0.5, '#16191a');
    return g;
  });
// the wall of the harbor, with the way in between a red and a green light
export function mole(S, mat, z) {
  const m = new T.Mesh(
    kept('mole', () => {
      const g = G();
      for (const s of [-1, 1]) {
        for (let i = 0; i < 34; i++) g.at(s * (22 + i * 7), -1 + rr(-0.6, 0.6), rr(-1.5, 1.5), rr(0, 3), rr(-0.3, 0.3), rr(-0.3, 0.3)).box(0, 0, 0, rr(6, 10), rr(8, 11), rr(8, 12), ['#4d5150', '#434746', '#585b58'][i % 3], 0.7, 0.7);
        g.at(0, 0, 0).box(s * 140, 5.2, 0, 240, 1.4, 5, '#6a6c67').box(s * 22, 9.5, 0, 2.4, 9, 2.4, s > 0 ? '#a33a2a' : '#2f7a55').box(s * 22, 14.4, 0, 1.6, 1, 1.6, '#d9d5c4');
      }
      return g;
    }),
    mat,
  );
  m.position.set(0, LEVEL, z);
  S.stage.g.add(m);
  return (t) => {
    const k = t % 3 < 1.2 ? 1 : 0.25;
    for (const s of [-1, 1]) S.sky.glow.add(s * 22, LEVEL + 14.6, z - 1, 1.6 + k, s > 0 ? [9 * k, 0.8 * k, 0.5 * k] : [0.6 * k, 8 * k, 3 * k], 0.7);
  };
}
