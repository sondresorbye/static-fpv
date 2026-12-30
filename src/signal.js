import { clamp, lerp, smooth } from './util.js';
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
// A jammer is a bubble. Everything about it is told as shares of its edge, so that a smaller one on a moving vehicle feels the same:
// at 1 the snow begins, from hard to core the picture is hard to fly on, inside core it is gone, inside hold the controls go too.
export const JAM = { edge: 220, hard: 0.6, core: 0.16, hold: 0.095, mast: 6.5 };
// metres from this jammer to the edge in the open. k: how well the drone stands up to it, from its build (parts.js, x.jam)
export const jamEdge = (u, k = 1) => (u.reach || JAM.edge) * Math.pow(k, 0.6);
// How much of the reach gets past what stands between: 1 high in the open, under a third behind a hill, half behind a house, a little less through trees.
export function jamPast(w, u, x, y, z) {
  const ay = u.y + JAM.mast,
    b = w.block(u.x, ay, u.z, x, y, z, clamp((Math.hypot(x - u.x, z - u.z) / 12) | 0, 6, 22));
  let s = 1 - 0.7 * smooth(-3.2, 1.6, b.m); // ground that nearly touches the line already takes some
  if (s > 0.5 && !w.sees(u.x, ay, u.z, x, y, z)) s = 0.5;
  // Close to the ground grass, folds and clutter eat it. That is what makes low worth it in a land as flat as this: at 4 m the bubble is a third smaller.
  return s * (1 - 0.25 * Math.min(1, b.w / 10)) * lerp(0.6, 1, smooth(2, 16, y - w.base(x, z)));
}
// The picture and the controls at a, the distance as a share of the edge. The first snow comes in one clear step.
export const jamPic = (a) => (a > 1 ? lerp(0.84, 1, clamp((a - 1) / 0.05, 0, 1)) : a > JAM.hard ? lerp(0.5, 0.84, (a - JAM.hard) / (1 - JAM.hard)) : lerp(0, 0.5, clamp((a - JAM.core) / (JAM.hard - JAM.core), 0, 1)));
export const jamHold = (a) => (a > 0.5 ? lerp(0.8, 1, clamp((a - 0.5) / 0.5, 0, 1)) : lerp(0, 0.8, clamp((a - JAM.hold) / (0.5 - JAM.hold), 0, 1)));
const STILL = 1.3; // seconds the noise takes to die after the jammer has
// Radio link as a game model: distance, terrain in the way and trees eat the margin. A jammer lies on top of that.
export class Link {
  constructor(world) {
    this.w = world;
    this.db = 0; // stronger or weaker radio, and how much jammers hurt, set by the build of the drone
    this.jamK = 1;
    this.wire = false; // true: an optical fiber instead of the radio. 'cut': and it is gone
    this.trace = new Trace();
    this.reset();
  }
  reset() {
    this.v = 1;
    this.c = 1;
    this.run = 0; // metres of fiber let out
    if (this.wire) this.wire = true;
    this.t = 0;
    this.fs = 0;
    this.fade = 0;
    this.loss = 0;
    this.jam = 0; // how much of the picture the jamming takes, 0 to 100
    this.press = 0; // the edge of the bubble divided by the distance: 1 at the edge, more inside
    this.from = null; // the jammer that is felt the most
    this.rssi = -40;
    this.hill = 0; // what stands in the way now, in dB
    this.wood = 0;
    this.age = 0; // seconds since this drone was sent
    this.goneAt = 0; // its age when the link went, and what took it
    this.goneBy = '';
    this.fell = false; // the link was gone long enough to stop the motors. It can come back while the drone falls, but it was still the link that took it
    this.end = null;
    this.trace.clear();
  }
  update(dt, p, base, jammers) {
    if (this.wire) {
      // through the glass: nothing in the air can touch it. It is all there or all gone, see fibre.js
      const on = this.wire !== 'cut';
      this.v = this.c = on ? 1 : 0;
      this.fs = on ? 0 : 2;
      this.jam = this.press = this.hill = this.wood = this.fade = 0;
      this.from = null;
      this.rssi = on ? -9 : -99;
      this.age += dt;
      return this.trace.add(this.v, dt);
    }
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
      for (const u of jammers) u.past = jamPast(w, u, p[0], p[1], p[2]);
    }
    let a = 0;
    this.from = null;
    for (const u of jammers) {
      if (!u.alive) u.still = Math.max(0, (u.still ?? 1) - dt / STILL); // the noise it left behind clears while somebody is there to see it
      const k = u.alive ? 1 : u.still * u.still,
        q = k && Math.min(12, (jamEdge(u, this.jamK) * (u.past ?? 1) * k) / Math.max(3, Math.hypot(p[0] - u.x, p[1] - u.y - JAM.mast, p[2] - u.z)));
      if (q > a) {
        a = q;
        this.from = u;
      }
    }
    this.press += (a - this.press) * Math.min(1, dt * 6);
    const at = 1 / Math.max(0.01, this.press),
      pic = jamPic(at),
      hold = jamHold(at);
    this.jam = 100 * (1 - pic);
    const mv = 66 + this.db - this.loss + this.fade,
      mc = 78 + this.db - this.loss + this.fade * 0.6;
    this.rssi = Math.round(-38 + this.db - this.loss * 0.95);
    this.v += (clamp(clamp(mv / 17, 0, 1) * pic + this.fade * 0.022 * Math.min(1, this.jam / 30) * pic, 0, 1) - this.v) * Math.min(1, dt * 14);
    this.c += (clamp(mc / 12, 0, 1) * hold - this.c) * Math.min(1, dt * 10);
    this.age += dt;
    if (this.c < 0.06 && !this.fs) {
      this.goneAt = this.age;
      this.goneBy = this.culprit();
    }
    this.fs = this.c < 0.06 ? this.fs + dt : 0;
    if (this.failsafe) this.fell = true;
    this.trace.add(clamp(mv / 60, 0, 1) * pic, dt);
  }
  // the biggest thing that eats the margin apart from the distance
  culprit() {
    if (this.press > 1 / JAM.core) return 'jam';
    const m = Math.max(this.hill, this.wood);
    return m < 8 ? 'far' : m === this.hill ? 'hill' : 'wood';
  }
  // The drone is gone, at mission time t. A drone that has lost the link falls and crashes: then it was the link that took it.
  cut(e, t) {
    const link = this.felled && e.why !== 'shot' && e.why !== 'reset';
    this.end = { ...e, why: link ? 'link' : e.why, by: link ? this.goneBy : 'far', t: link ? t - (this.age - this.goneAt) : t };
  }
  // For the report: the values of this flight and how it ended. end is null when the drone was still flying.
  flight() {
    const v = Array.from(this.trace.a.subarray(0, this.trace.n)),
      lost = !!this.end && this.end.why === 'link';
    if (lost) while (v.length > 1 && v[v.length - 1] < 0.02) v.pop(); // the curve stops where the picture did
    return { v, lost, end: this.end };
  }
  // the link is gone, or was when the motors stopped
  get felled() {
    return this.failsafe || this.fell;
  }
  get failsafe() {
    return this.fs > 0.9;
  }
}
