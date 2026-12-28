import { clamp } from './util.js';
const N = 160,
  EVERY = 0.25;
// What the mission report draws: the margin of the video link over the whole flight of one drone, 0 where the picture goes. A fixed buffer. When it is full, two and
// two values become one and the pace is halved, so a long flight still fits from start to end and nothing is made on the way.
class Trace {
  constructor() {
    this.a = new Float32Array(N);
    this.clear();
  }
  clear() {
    this.n = this.sum = this.w = 0;
    this.every = EVERY;
  }
  add(v, dt) {
    this.sum += v * dt;
    if ((this.w += dt) < this.every) return;
    const a = this.a;
    a[this.n++] = this.sum / this.w;
    this.sum = this.w = 0;
    if (this.n < N) return;
    for (let i = 0; i < N / 2; i++) a[i] = (a[2 * i] + a[2 * i + 1]) / 2;
    this.n = N / 2;
    this.every *= 2;
  }
}
// Radio link as a game model: distance, terrain in the way, trees and jammers eat the margin.
export class Link {
  constructor(world) {
    this.w = world;
    this.db = 0; // stronger or weaker radio, and how much jammers hurt, set by the build of the drone
    this.jamK = 1;
    this.trace = new Trace();
    this.reset();
  }
  reset() {
    this.v = 1;
    this.c = 1;
    this.t = 0;
    this.fs = 0;
    this.fade = 0;
    this.loss = 0;
    this.jam = 0;
    this.rssi = -40;
    this.hill = 0; // what stands in the way now, in dB
    this.wood = 0;
    this.age = 0; // seconds since this drone was sent
    this.goneAt = 0; // its age when the link went, and what took it
    this.goneBy = '';
    this.end = null;
    this.trace.clear();
  }
  update(dt, p, base, jammers) {
    this.t -= dt;
    this.fade += -this.fade * dt * 3 + (Math.random() - 0.5) * Math.sqrt(dt) * 7;
    if (this.t < 0) {
      this.t = 0.07;
      const w = this.w,
        by = w.height(base.x, base.z) + 14,
        d = Math.max(4, Math.hypot(p[0] - base.x, p[1] - by, p[2] - base.z)),
        b = w.block(base.x, by, base.z, p[0], p[1], p[2]);
      this.d = d;
      const obst = b.m < -3 ? 0 : b.m < 0 ? (b.m + 3) * 2 : 6 + Math.min(27, b.m * 1.9);
      this.hill = obst;
      this.wood = b.w * 0.55;
      this.loss = 20 * Math.log10(d / 10) + obst + this.wood;
      let j = 0;
      for (const u of jammers) {
        if (!u.alive) continue;
        const e = Math.max(12, Math.hypot(p[0] - u.x, p[1] - u.y - 5, p[2] - u.z)),
          k = w.block(u.x, u.y + 5.5, u.z, p[0], p[1], p[2], 12),
          q = 24 - 22 * Math.log10(e / 25) - (k.m > 0 ? 5 + Math.min(18, k.m * 2.4) : 0);
        if (q > j) j = q;
      }
      this.jam = j * this.jamK;
    }
    const mv = 66 + this.db - this.loss - this.jam * 1.15 + this.fade,
      mc = 78 + this.db - this.loss - this.jam + this.fade * 0.6;
    this.rssi = Math.round(-38 + this.db - this.loss * 0.95);
    this.v += (clamp(mv / 17, 0, 1) - this.v) * Math.min(1, dt * 14);
    this.c += (clamp(mc / 12, 0, 1) - this.c) * Math.min(1, dt * 10);
    this.age += dt;
    if (this.c < 0.06 && !this.fs) {
      this.goneAt = this.age;
      this.goneBy = this.culprit();
    }
    this.fs = this.c < 0.06 ? this.fs + dt : 0;
    this.trace.add(clamp(mv / 60, 0, 1), dt);
  }
  // the biggest thing that eats the margin apart from the distance
  culprit() {
    const j = this.jam * 1.15,
      m = Math.max(j, this.hill, this.wood);
    return m < 8 ? 'far' : m === j ? 'jam' : m === this.hill ? 'hill' : 'wood';
  }
  // The drone is gone, at mission time t. A drone that has lost the link falls and crashes: then it was the link that took it.
  cut(e, t) {
    const link = this.failsafe && e.why !== 'shot' && e.why !== 'reset';
    this.end = { ...e, why: link ? 'link' : e.why, by: link ? this.goneBy : 'far', t: link ? t - (this.age - this.goneAt) : t };
  }
  // For the report: the values of this flight and how it ended. end is null when the drone was still flying.
  flight() {
    const v = Array.from(this.trace.a.subarray(0, this.trace.n)),
      lost = !!this.end && this.end.why === 'link';
    if (lost) while (v.length > 1 && v[v.length - 1] < 0.02) v.pop(); // the curve stops where the picture did
    return { v, lost, end: this.end };
  }
  get failsafe() {
    return this.fs > 0.9;
  }
}
