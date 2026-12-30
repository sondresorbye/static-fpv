// The small boats of Dead Water, the lifeboats and the harbour wall. They ride the real waves of sea.js.
import * as T from 'three';
import { Geo, clamp } from '../util.js';
import { Hull } from './hull.js';
import { rr } from './stage.js';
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
// our own: nine metres, wood and tar, a wheelhouse forward and a lit square of deck aft
export const PAD = { x: 0, y: 1.02, z: -1.9, w: 2.7, d: 3.6 };
export const ours = () =>
  kept('ours', () => {
    const g = G(),
      W = '#6b5a44',
      B = '#31424a';
    g.box(0, 0.2, -0.4, 3, 1.3, 7.4, B, 1.1, 1).box(0, 0.35, 4, 2.7, 1.2, 1.9, B, 0.55, 1, 0, 0.3);
    g.box(0, 0.92, 0, 3, 0.12, 8, W);
    for (const s of [-1, 1]) g.box(s * 1.62, 1.2, -0.2, 0.12, 0.6, 7.6, '#c9c2ac'), g.box(s * 1.1, 1.28, 4.2, 0.12, 0.5, 1.6, '#c9c2ac');
    g.box(0, 1.9, 2.3, 1.9, 1.9, 1.7, '#c9c2ac', 0.92, 0.95).box(0, 2.25, 3.17, 1.5, 0.6, 0.05, '#12181a').box(0, 2.9, 2.2, 2.2, 0.1, 2.1, B).box(0, 3.7, 1.9, 0.07, 1.6, 0.07, '#8d8f88');
    for (const s of [-1, 1]) g.box(s * 0.97, 2.2, 2.3, 0.05, 0.6, 1, '#12181a');
    // the square: orange tape on the boards, and rubber in the middle
    g.box(PAD.x, 1, PAD.z, PAD.w, 0.04, PAD.d, '#2c2f2e');
    for (const s of [-1, 1]) g.box(s * (PAD.w / 2 - 0.1), 1.03, PAD.z, 0.2, 0.04, PAD.d, '#ff7a1c'), g.box(0, 1.03, PAD.z + s * (PAD.d / 2 - 0.1), PAD.w, 0.04, 0.2, '#ff7a1c');
    g.box(0, 1.03, PAD.z, 0.9, 0.04, 0.16, '#ff7a1c').box(0, 1.03, PAD.z, 0.16, 0.04, 0.9, '#ff7a1c');
    return g;
  });
export const life = () =>
  kept('life', () => {
    const g = G();
    g.box(0, 0.4, 0, 2.6, 1.1, 6.4, '#d9641e', 1.05, 1.05).box(0, 1.4, -0.2, 2.4, 1, 5.4, '#e0702a', 0.7, 0.85).box(0, 1.5, 0, 2.52, 0.1, 5.5, '#e8e2d0');
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box(s * 1.08, 1.45, -1.8 + i * 1.1, 0.1, 0.3, 0.5, '#16191a');
    return g;
  });
// the wall of the harbour, with the way in between a red and a green light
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
