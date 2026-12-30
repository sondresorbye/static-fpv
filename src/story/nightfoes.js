// The Night Drive: what is after the truck. Small drones that have clamped themselves to it (Passenger), those that dive at it, and the
// relay that shows them the way. Nightjar itself is in nightjar.js.
import { clamp, Geo } from '../util.js';
import { rr, R } from './stage.js';
import { hurt, ping } from './pursuit.js';
import { BANK, out, inn } from './nightroad.js';
const len = (a) => Math.hypot(...a);

// a red light on something, seen through the dark. k: how strong
export const red = (S, x, y, z, k = 1) => {
  S.sky.glow.add(x, y, z, 0.07, [7 * k, 0.4 * k, 0.15 * k], 0.14);
  const q = S.G.cam.position,
    n = clamp((Math.hypot(x - q.x, y - q.y, z - q.z) - 3) / 13, 0.06, 1); // close up it is a small lamp, far away it has to be found
  S.sky.glow.add(x, y, z, 0.14 + 0.66 * n, [0.75 * k * n, 0.03 * k * n, 0.01 * k * n], 0.14);
};
export const model = (S, k = 1) => {
  const m = S.G.threats.fx.hunter.clone();
  m.visible = true;
  m.scale.setScalar(k);
  S.stage.g.add(m);
  return m;
};
// it falls, turning over, and the light goes out on the ground
export function tumble(S, m, p, v) {
  const w = [rr(-7, 7), rr(-7, 7), rr(-7, 7)];
  let t = 0;
  S.stage.moves.push((dt) => {
    t += dt;
    v[1] -= 9.8 * dt;
    for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
    const g = S.stage.h(p[0], p[2]) + 0.1;
    if (p[1] < g) {
      p[1] = g;
      if (Math.abs(v[1]) > 2) S.stage.dirt(p[0], p[2], 0.6), S.G.threats.fx.sparks(p[0], g + 0.1, p[2], 5);
      v = [v[0] * 0.6, Math.abs(v[1]) * 0.3, v[2] * 0.6];
      for (let i = 0; i < 3; i++) w[i] *= 0.5;
    }
    m.position.set(...p);
    m.rotation.x += w[0] * dt;
    m.rotation.y += w[1] * dt;
    m.rotation.z += w[2] * dt;
    if (t < 1.6) red(S, ...p, R() < 0.5 ? 1 : 0.2);
    return t > 6;
  });
}
// ---- 1. the passengers ----
// Where they can hold on: x, y, z on the truck, and which way is out
const SPOTS = [[0.25, 2.03, 0.35, 0, 1, 0], [1.2, 1.35, -1.5, 1, 0, 0], [-1.2, 1.35, -1.7, -1, 0, 0], [0.1, 1.42, -2.86, 0, 0, -1], [1.15, 1.45, 0.6, 1, 0, 0], [-1.15, 1.45, 0.5, -1, 0, 0]];
export class Passenger {
  // way: the places it sits in, one after another. It lets go when it has been pushed from the last one
  constructor(S, way) {
    this.S = S;
    this.way = way.slice();
    this.on = true;
    this.m = model(S, 1.15);
    this.u = { alive: true, x: 0, y: 0, z: 0 };
    this.k = 1; // 1: it sits. Less: on its way to the next place
    this.p = S.bed.at(...SPOTS[way[0]]);
    this.i = way.shift ? this.way.shift() : 0;
    this.cool = 0;
  }
  get spot() {
    return SPOTS[this.i];
  }
  update(dt) {
    if (!this.on) return;
    const S = this.S,
      q = S.G.q,
      a = S.bed.at(...this.spot),
      tv = S.bed.speed();
    this.cool -= dt;
    if (this.k < 1) {
      // over the truck in a small arc
      this.k = Math.min(1, this.k + dt / 0.85);
      const b = this.from,
        c = S.bed.at(...b),
        e = this.k * this.k * (3 - 2 * this.k);
      this.p = c.map((v, i) => v + (a[i] - v) * e);
      this.p[1] += Math.sin(Math.PI * this.k) * 1.5;
      if (this.k === 1) S.snd.clank(...this.p, 0.7);
    } else this.p = a;
    const n = this.spot;
    this.m.position.set(...this.p);
    this.m.quaternion.copy(S.pick.o.quaternion);
    if (this.k === 1) this.m.rotateZ(-n[3] * 1.45), this.m.rotateX(n[5] * -1.45);
    this.m.rotateY(Math.sin(S.t * 3 + this.i) * 0.06);
    [this.u.x, this.u.y, this.u.z] = this.p;
    red(S, ...this.p.map((v, i) => v + (i === 1 ? 0.16 : 0)), 0.45 + 0.55 * (Math.sin(S.t * 8 + this.i) > 0 ? 1 : 0));
    if (q.dead || S.failed || this.k < 1 || this.cool > 0 || S.G.ops.launch.ride || S.G.ops.launch.t < 0.6) return;
    const d = len(this.p.map((v, i) => v - q.p[i])),
      w = q.v.map((v, i) => v - tv[i]),
      sp = len(w);
    if (d > 0.62 || sp < 0.7) return;
    // touched. Only a push: the frame is not made for more, and nor is the truck
    if (sp > this.hard) {
      S.note('too hard ' + sp.toFixed(1));
      hurt(S, 0.1, { v: S.pick, why: 'shells' });
      return S.G.lose('crash');
    }
    this.cool = 0.5;
    this.hits = (this.hits || 0) + 1;
    S.G.snd.burst(0, 1, 2600, 0.07, 0.6);
    S.G.vidHit = Math.max(S.G.vidHit || 0, 0.35);
    S.G.threats.fx.sparks(...this.p, 6);
    for (let i = 0; i < 3; i++) q.v[i] += -w[i] * 0.55 + (i === 1 ? 0.4 : 0);
    if (this.way.length) {
      this.from = this.spot.slice(0, 3);
      this.i = this.way.shift();
      this.k = 0;
      S.note('jumped');
      this.jumped && this.jumped();
      return;
    }
    this.on = this.u.alive = false;
    S.note('off');
    tumble(S, this.m, this.p.slice(), tv.map((v, i) => v * 0.8 + w[i] * 0.4 + (i === 1 ? 2.2 : 0) + (i === 0 ? n[3] : i === 2 ? n[5] : 0) * 2));
  }
}
// Shells that walk in on the truck, because the passengers say where it is. Nearer each time, and in the end they hit
export function* shells(S, every, life, by) {
  const t0 = S.t;
  yield every * 0.5;
  while (!S.failed && by.on()) {
    const k = clamp((S.t - t0) / life, 0, 1),
      a = R() * 6.28,
      d = 26 - 19 * k,
      y = S.pick.yaw,
      lead = S.pd.sp * 0.9,
      x = S.pick.x + Math.sin(y) * lead + Math.cos(a) * d,
      z = S.pick.z + Math.cos(y) * lead + Math.sin(a) * d,
      n = S.stage.h(x, z);
    S.snd.noise(x, n + 6, z, 1900, 500, 0.8, 0.45, 'bandpass', 3, 150); // it is heard first
    yield 0.8;
    if (S.failed) return;
    S.G.fx.blast(x, n + 0.3, z, 0.8);
    S.jolt = 1.1 + k;
    S.note('shell');
    ping(S, 5);
    yield every * (1 - 0.35 * k);
  }
}
// ---- 2. those who dive, and the one who shows them the way ----
export class Divers {
  constructor(S, n) {
    this.S = S;
    this.l = Array.from({ length: n }, (_, i) => ({ m: model(S), a: (i / n) * 6.28, p: [S.pick.x, S.pick.y + 24, S.pick.z], v: [0, 0, 0], up: true }));
  }
  get up() {
    return this.l.filter((d) => d.up);
  }
  // one of them goes down at the truck
  send() {
    const d = this.up.find((d) => !d.dive);
    if (!d) return;
    d.dive = 1e-6;
    this.S.note('dive');
  }
  update(dt) {
    const S = this.S,
      p = S.pick;
    for (const d of this.l) {
      if (!d.up) continue;
      d.a += dt * 0.7;
      const o = d.p.slice();
      let to = [p.x + Math.cos(d.a) * 11, p.y + 17 + 2 * Math.sin(d.a * 2), p.z + Math.sin(d.a) * 11],
        k = 2.2;
      if (d.dive) {
        d.dive += dt;
        to = S.bed.at(0, 1.6, 0.4);
        k = 1 + d.dive * 4.4;
      }
      for (let i = 0; i < 3; i++) d.p[i] += (to[i] - d.p[i]) * Math.min(1, dt * k) + (i !== 1 ? (i ? Math.cos(p.yaw) : Math.sin(p.yaw)) * S.pd.sp * dt * 0.8 : 0);
      d.v = d.p.map((v, i) => (v - o[i]) / Math.max(dt, 1e-3));
      d.m.position.set(...d.p);
      d.m.rotation.set(d.dive ? 0.9 : 0.15, Math.atan2(-d.v[0], -d.v[2]), 0, 'YXZ');
      red(S, ...d.p, d.dive ? 1.3 : 0.8);
      if (d.dive && len(d.p.map((v, i) => v - to[i])) < 1.3) this.bang(d);
      const q = S.G.q;
      if (d.up && !q.dead && !S.failed && S.G.flown > 0.5 && len(d.p.map((v, i) => v - q.p[i])) < 0.5) {
        this.drop(d);
        S.G.lose('crash');
      }
    }
  }
  bang(d) {
    const S = this.S;
    d.up = false;
    d.m.visible = false;
    S.G.fx.blast(...d.p, 0.55);
    S.jolt = 3;
    if (S.failed) return;
    ping(S, 20);
    hurt(S, this.k, { v: { alive: false }, why: 'eyes' });
  }
  drop(d, calm) {
    d.up = false;
    d.m.visible = true;
    tumble(this.S, d.m, d.p.slice(), calm ? [d.v[0] * 0.8, 0, d.v[2] * 0.8] : d.v.slice());
  }
  fall() {
    for (const d of this.up) this.drop(d, true);
  }
}
// A truck with a mast. It has the light of its screens on inside, and a lamp on top that is only seen from behind the bank
export function relay(S, i) {
  const [x, z] = out(BANK.at[i] - 3, 40),
    s = S.stage,
    v = S.U.vehicle('truck', x, z, -1.1),
    y = s.h(x, z);
  v.place && v.place();
  v.hp = 14;
  v.d = { ...v.d, name: 'Relay truck' };
  const g = new Geo().at(0, 0, 0).box(0, 5.6, -2.2, 0.16, 6.4, 0.16, '#8b8b80');
  for (const [h, w] of [[8.4, 1.5], [7.6, 1.1], [6.7, 0.8]]) g.box(0, h, -2.2, w, 0.07, 0.07, '#a5a598');
  const m = s.mesh(g, [x, y, z, -1.1]);
  const men = [[-4, 3], [4.5, -2]].map(([a, b]) => s.man(x + a, z + b, { yaw: R() * 6 }));
  const R0 = { v, x, y, z, i, men, mast: m };
  s.moves.push(() => {
    if (!v.alive) return (m.rotation.z = Math.min(1.2, m.rotation.z + 0.02)) >= 1.2;
    red(S, x - Math.sin(-1.1) * 2.2, y + 8.9, z - Math.cos(1.1) * 2.2, Math.sin(S.t * 4) > 0 ? 1 : 0.25);
    S.sky.glow.add(x, y + 2, z, 2.6, [0.12, 0.3, 0.36], 0.3);
    return false;
  });
  return R0;
}
// Two machine guns on the bank. Whoever goes over it is seen against the sky
export class Guard {
  constructor(S) {
    this.S = S;
    this.t = 0;
    this.shot = 0;
    const s = S.stage;
    this.at = [540, 650, 760, 862].map((a) => ({ x: BANK.x, y: s.h(BANK.x, a) + BANK.h + 0.6, z: a }));
    const g = new Geo();
    for (const p of this.at) for (let k = 0; k < 2; k++) for (let i = -2; i < 3; i++) g.at(p.x + 0.9, p.y - 0.45 + k * 0.24, p.z + i * 0.62, -Math.PI / 2).box(0, 0, 0, 0.6, 0.24, 0.36, '#6d6550', 0.86, 0.72);
    s.mesh(g, null);
  }
  // 0 to 1: how far over the edge he is
  over(p) {
    const [a, d] = inn(p[0], p[2]);
    if (a < BANK.from || a > BANK.to) return d > -12 && d < 80 && a > BANK.from - 60 && a < BANK.to + 60 ? 1 : 0; // round the end of it
    return Math.abs(d) < 26 ? clamp((p[1] - this.S.stage.h(BANK.x, a) - BANK.h + 1.2) / 1.5, 0, 1) : 0;
  }
  update(dt) {
    const S = this.S,
      G = S.G,
      q = G.q;
    if (q.dead || S.failed || S.over || G.ops.launch.ride) return void (this.t = 0);
    const k = this.over(q.p);
    this.t = k ? this.t + dt * (0.5 + 0.5 * k) : Math.max(0, this.t - dt * 2);
    if (!this.t) return;
    if ((this.shot -= dt) < 0) {
      this.shot = 0.08;
      const g = this.at.reduce((a, b) => (Math.abs(b.z - q.p[2]) < Math.abs(a.z - q.p[2]) ? b : a)),
        w = Math.max(0.15, 2.6 - this.t * 4);
      S.stage.shot(g.x, g.y, g.z, q.p[0] + rr(-w, w), q.p[1] + rr(-w, w), q.p[2] + rr(-w, w), 0);
      S.stage.flash(g.x, g.y + 0.1, g.z, 0.5);
    }
    if (this.t > 0.2 && !this.told) (this.told = 1), S.hint('They see you over the bank. Stay below its edge.', 3);
    if (this.t > this.time) {
      this.t = 0;
      S.note('seen over the bank');
      G.lose('shot');
    }
  }
}
