// The end of the train. The engine leaves the rails in the last curve, digs into the field below the bank, and wagon by wagon the rest
// comes after it and folds up. Where each of them ends is decided beforehand, how it gets there follows from its speed.
import * as T from 'three';
import { clamp, lerp } from '../util.js';
import { R, rr } from './stage.js';
const E = new T.Euler(0, 0, 0, 'YXZ'),
  // name: metres on along the tangent, metres out from the line, turned, on its side, seconds after the one in front of it
  REST = {
    pilot: [66, 7, 0.5, 0.5],
    engine: [54, 15, 0.42, 1.25],
    front: [42, 23, 1.5, -1.45],
    van1: [40, 8, -1.05, 0.5],
    van2: [27, 19, 0.75, 1.5],
    van3: [22, 8.5, -1.2, -0.35],
    crates: [13, 21, 1.35, -1.5],
    open: [9, 11, -0.85, 0.55],
    bare: [-6, 6, 0.5, 0.3],
  };
export class Wreck {
  constructor(tr) {
    this.tr = tr;
    this.S = tr.S;
    this.t = 0;
    this.v0 = tr.v = Math.max(13, tr.v);
    this.d = tr.head(tr.engine) + 3; // here they leave the rails
    const p = (this.p = tr.line.at(this.d, -2.1));
    this.to = (a, b) => [p.x + p.tx * a - p.tz * b, p.z + p.tz * a + p.tx * b];
    this.cars = tr.cars.filter((c) => !c.free);
    this.boom = 0;
    for (const c of this.cars) c.off0 = null;
  }
  // where the picture should look: the middle of what is falling
  get eye() {
    const c = this.tr.engine;
    return [c.x, c.y + 1, c.z];
  }
  leave(c) {
    const [a, b, y, r] = REST[c.name],
      [x, z] = this.to(a + rr(-1, 1), b + rr(-1, 1)),
      far = Math.hypot(x - c.x, z - c.z);
    const h = this.S.G.world.height(x, z),
      lie = Math.abs(r) > 0.9 ? 1.25 : 0.2; // half in the ground, on its side
    c.wr = { t: 0, x0: c.x, y0: c.y, z0: c.z, w0: c.yaw, x, y: h + lie - (c.name === 'engine' ? 0.5 : 0.1), z, w: c.yaw - y, r, T: clamp((2.6 * far) / Math.max(9, this.v0), 1.6, 5.2), hit: 0 };
    const F = this.S.G.fx;
    this.S.snd.noise(c.x, c.y, c.z, 420, 90, 1.7, 5, 'lowpass', 1, 70);
    this.S.snd.tone(c.x, c.y, c.z, rr(130, 220), rr(50, 80), 1.6, 1.6, 'sawtooth', 15, 60);
    for (let i = 0; i < 26; i++) F.emit(c.x + rr(-2, 2), c.y + 0.2, c.z + rr(-2, 2), Math.sin(c.yaw) * rr(4, 17) + rr(-4, 4), rr(1, 7), Math.cos(c.yaw) * rr(4, 17) + rr(-4, 4), 0.05, 0.02, rr(0.4, 1.3), [10, 5.5, 1.8], [4, 1, 0.2], 1, { add: 1, g: 9, fade: 0, wind: 0 });
  }
  step(dt) {
    this.t += dt;
    const tr = this.tr,
      F = this.S.G.fx,
      W = this.S.G.world;
    // those still on the rails push from behind
    this.v = Math.max(9, (this.v ?? this.v0) - 0.9 * dt);
    tr.s += this.v * dt;
    for (const c of tr.cars) {
      if (c.free) continue;
      if (!c.wr) {
        if (this.t < 0.02 && c !== tr.engine && c !== tr.pilot) continue;
        if (c === tr.engine || c === tr.pilot || tr.head(c) > this.d - 5) this.leave(c);
        continue;
      }
      const w = c.wr;
      w.t += dt;
      const u = clamp(w.t / w.T, 0, 1),
        k = 1 - (1 - u) ** 2.6,
        f = u * u * (3 - 2 * u);
      c.x = lerp(w.x0, w.x, k);
      c.z = lerp(w.z0, w.z, k);
      const g = W.height(c.x, c.z);
      // it falls off the bank, never through the ground
      c.y = Math.max(lerp(w.y0, w.y, Math.min(1, f * 1.5)), g + (u < 1 ? 0.1 : -0.6)) + Math.sin(Math.min(1, u * 2) * 3.14) * 0.5;
      if (u > 0.55) c.y = lerp(c.y, w.y, (u - 0.55) / 0.45);
      c.yaw = lerp(w.w0, w.w, f);
      c.o.position.set(c.x, c.y, c.z);
      c.o.quaternion.setFromEuler(E.set(Math.sin(f * 3.14) * 0.12, c.yaw, w.r * Math.min(1, f * 1.25) * (1 + 0.1 * Math.sin(f * 9) * (1 - f))));
      if (u < 1 && R() < dt * 55) {
        const q = 0.7 + 0.5 * R();
        F.emit(c.x + rr(-4, 4), g + 0.4, c.z + rr(-4, 4), (w.x - w.x0) * 0.1 + rr(-3, 3), rr(2, 8) * (1 - u), (w.z - w.z0) * 0.1 + rr(-3, 3), 1.2, rr(4, 7), rr(2.5, 5), [0.15 * q, 0.12 * q, 0.09 * q], [0.2 * q, 0.17 * q, 0.14 * q], 0.6, { drag: 1.2, wind: 0.6 });
        if (R() < 0.6) F.emit(c.x + rr(-3, 3), g + 0.3, c.z + rr(-3, 3), rr(-7, 7), rr(4, 12), rr(-7, 7), rr(0.1, 0.35), 0.1, rr(0.9, 1.8), [0.07, 0.055, 0.04], [0.07, 0.055, 0.04], 1, { g: 9.8, fade: 0, wind: 0 });
      }
      if (u >= 1 && !w.hit) (w.hit = 1), this.S.snd.noise(c.x, c.y, c.z, 160, 50, 0.9, 5, 'lowpass', 1, 70);
    }
    // then the load
    const B = this.boom,
      o = tr.open;
    if (this.t > 8.4 && B === 0) this.blow(o, 3.4), this.S.stage.fireball(o.x + 3, o.y + 2, o.z, 2.4);
    if (this.t > 9.0 && B === 1) this.blow(tr.crates, 2.2);
    if (this.t > 9.5 && B === 2) this.blow(tr.van2, 2.6);
    if (this.t > 10.3 && B === 3) this.blow(tr.van3, 2.4);
    if (this.t > 11.2 && B === 4) this.blow(tr.van1, 1.8);
    if (this.t > 12.4 && B === 5) this.blow(o, 2);
    for (const g of tr.guns) if (!g.car.free) g.place();
  }
  blow(c, k) {
    this.boom++;
    const S = this.S;
    S.G.fx.blast(c.x, c.y + 1.4, c.z, k, { metal: 1 });
    S.stage.fireball(c.x, c.y + 1.5, c.z, k * 0.75);
    S.stage.burn(c.x, c.z, 2.2, c.y + 0.8, 1e9, 14);
    S.snd.noise(c.x, c.y, c.z, 240, 35, 2.6, 9, 'lowpass', 1, 160);
    c.o.material = this.tr.st.burnt;
    if (c === this.tr.open) this.tr.load.visible = false;
    this.light = 1;
  }
  // everything where it ends, for one who does not want to see it
  rest() {
    for (let i = 0; i < 1100; i++) if (this.t < 13) this.step(1 / 60);
  }
}
