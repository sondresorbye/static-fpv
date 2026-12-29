// The Last Bus, part 3: Gate Road. The bus drives, and they send drones at it, one at a time, each from somewhere else. Hit them in the air
// before they hit the bus. How they fly, break and fall is aircraft.js, as in Blind Them. Here is only where they come from.
//   front: along his street, straight at him     back: the same from behind him, and faster
//   roof: over the houses, then down into the street in front of him     dive: high up, over him, and down     weave: along the street, from side to side
import { clamp } from '../util.js';
import { Aircraft, stock } from '../aircraft.js';
import { CX, CZ, STREETS, NODES } from './townmap.js';
import { aboard, mend, goal, level, world } from './busride.js';
import { rr } from './stage.js';
const STEP = 0.25,
  len = (a) => Math.hypot(...a);
// say: what Odell calls. far: metres off when she does. v: m/s, for Low, Normal and High
export const RAIDS = {
  front: { kind: 'eye', say: 'lb.d.front', far: 88, v: [7, 8.5, 11], h: 7 },
  back: { kind: 'eye', say: 'lb.d.back', far: 95, v: [10, 12.5, 15], h: 4.2 },
  roof: { kind: 'scout', say: 'lb.fpv2', far: 150, v: [14, 16, 19] },
  dive: { kind: 'scout', say: 'lb.d.high', far: 150, v: [14, 16, 19], up: 74 },
  weave: { kind: 'eye', say: 'lb.d.last', far: 110, v: [10, 12.5, 15], h: 5.2, wide: 2.1 },
};
export class Raids {
  constructor(S, list) {
    this.S = S;
    this.list = list;
    this.n = 0; // how many have come
    this.down = 0; // hit by you
    this.a = null;
    this.gone = []; // on the way to the ground
    this.t = level(S, 5.5, 4.4, 3.6);
    this.on = true;
    this.p0 = S.G.q.p.slice();
    this.min = 99;
  }
  get left() {
    return this.list.length - this.n + (this.a ? 1 : 0);
  }
  get live() {
    return this.a && this.a.alive;
  }
  // [x, z] on his road, m metres in front of his bumper
  road(m) {
    const R = this.S.bus.f.rig,
      p = R.tr.p,
      q = p[clamp(Math.round((R.s + m) / STEP), 0, p.length - 1)];
    return [CX + q[0], CZ + q[1]];
  }
  send() {
    const S = this.S,
      W = S.G.world,
      R = S.bus.f.rig,
      id = this.list[this.n++],
      r = (this.r = RAIDS[id]);
    this.id = id;
    this.back = id === 'back';
    this.v = level(S, ...r.v);
    this.s = 'come';
    this.st = 0;
    this.min = 99;
    this.round = 0;
    this.g = null;
    let x, z, y, yaw;
    if (r.kind === 'eye') {
      this.m = this.back ? -Math.min(r.far, R.s - 8) : Math.min(r.far, R.tr.len - R.s - 10);
      [x, z] = this.road(this.m);
      const [a, b] = this.road(this.m + (this.back ? 8 : -8));
      yaw = Math.atan2(a - x, b - z);
      y = W.height(x, z) + r.h + 2;
    } else {
      // from the side where the sky is open to him, across the houses
      const a = this.road(12),
        b = this.road(30),
        h = Math.atan2(b[0] - a[0], b[1] - a[1]) + (this.n % 2 ? 0.95 : -0.95);
      x = a[0] + Math.sin(h) * r.far;
      z = a[1] + Math.cos(h) * r.far;
      y = W.height(...a) + (r.up || 19);
      yaw = h + Math.PI;
    }
    this.a = new Aircraft(S.G, r.kind, { x, y, z, yaw, v: this.v, to: S.stage.g, glow: S.sky.glow, seed: 50 + this.n });
    S.note('raid ' + id);
    S.say(r.say, { now: 1 });
    S.snd.tone(...S.bus.at(0, 1.4, 5), 392, 392, 0.5, 0.16, 'square', 0, 40); // he has seen it too, and leans on the horn
  }
  update(dt) {
    const S = this.S,
      G = S.G,
      a = this.a;
    for (const g of this.gone) g.update(dt);
    if (!a) {
      if (this.on && !S.failed && this.n < this.list.length && (this.t -= dt) < 0) this.send();
      this.p0 = G.q.p.slice();
      return;
    }
    this.st += dt;
    this.fly(dt);
    a.update(dt);
    if (a.alive) {
      // the red lamp it carries: what you find it by between the houses
      const c = G.cam.position,
        d = Math.hypot(c.x - a.p[0], c.y - a.p[1], c.z - a.p[2]),
        k = 0.55 + 0.45 * Math.sin(this.st * 14);
      S.sky.glow.add(a.p[0], a.p[1] + 0.35, a.p[2], 0.3 + d * 0.011, [5.5 * k, 0.5 * k, 0.25 * k], 0.4);
    }
    if (!S.failed) {
      if (!G.q.dead && G.flown > 0.4) this.touch();
      if (a.alive) this.arrive();
    }
    if (!a.alive) {
      this.gone.push(a);
      this.a = null;
      this.t = level(S, 4, 2.6, 1.8);
    }
    this.p0 = G.q.p.slice();
  }
  fly(dt) {
    const S = this.S,
      B = S.bus,
      W = S.G.world,
      a = this.a,
      p = a.p,
      c = B.at(0, 1.9, 1),
      d = len(c.map((v, i) => v - p[i]));
    this.d = d;
    if (this.r.kind === 'eye') {
      // the next place on his road, closer to him
      const s = Math.sign(this.m);
      let to = c;
      if (d > 17 && this.s === 'come') {
        while (Math.abs(this.m) > 4 && Math.hypot(this.road(this.m)[0] - p[0], this.road(this.m)[1] - p[2]) < 9) this.m -= s;
        const q = this.road(this.m),
          n = this.road(this.m - s * 4),
          l = Math.hypot(n[0] - q[0], n[1] - q[1]) || 1,
          w = (this.r.wide || 0) * Math.sin(this.st * 2.3);
        to = [q[0] - ((n[1] - q[1]) / l) * w, W.height(...q) + this.r.h + (this.r.wide ? Math.sin(this.st * 1.7) : 0), q[1] + ((n[0] - q[0]) / l) * w];
      } else this.s = 'in';
      const r = to.map((v, i) => v - p[i]),
        l = len(r) || 1,
        v = r.map((x) => (x / l) * this.v);
      if (this.s !== 'in') v[1] = r[1] * 1.4;
      a.fly(dt, { v, yaw: Math.atan2(r[0], r[2]), turn: 3.2 });
      return;
    }
    // a wing: to a place over the street in front of him, and from there down on him
    const g = this.window(dt);
    let to = g.slice();
    if (this.s === 'come' && Math.hypot(g[0] - p[0], g[2] - p[2]) < (this.r.up ? 20 : 24)) {
      this.s = 'in';
      this.st = 0;
      if (this.r.up) S.note('it dives');
    }
    // a house in the way after all: up, and round again
    if (this.s === 'in' && d > 14 && this.st > 0.9 && this.round < 1) {
      const v = a.v,
        at = (t) => [p[0] + v[0] * t, p[1] + v[1] * t, p[2] + v[2] * t];
      this.bad = !W.sees(...p, c[0], c[1] + 0.8, c[2]) ? (this.bad || 0) + dt : 0;
      if (this.bad > 0.5 || [0.25, 0.5].some((t) => t * len(v) < d - 6 && W.collide(at(t), [0, 0, 0], 0.5))) (this.s = 'up'), this.round++, (this.st = this.bad = 0), S.note('raid comes round');
    }
    if (this.s === 'up') {
      if (this.st > 2.4) (this.s = 'come'), (this.g = null);
      return a.fly(dt, { yaw: a.yaw, climb: 0.6, v: this.v * 1.25 });
    }
    if (this.s === 'in') {
      const t = d / Math.max(8, a.fm.V),
        h = B.v.yaw,
        k = Math.max(0, B.f.sp) * t;
      to = [c[0] + Math.sin(h) * k, c[1], c[2] + Math.cos(h) * k];
      if (this.r.up && (this.wt = (this.wt || 0) - dt) < 0) (this.wt = 0.12), S.snd.tone(...p, 520 + this.st * 170, 560 + this.st * 170, 0.16, 0.05, 'sawtooth', 0, 45); // it howls on the way down
    }
    const x = to[0] - p[0],
      z = to[2] - p[2];
    a.fly(dt, { yaw: Math.atan2(x, z), climb: clamp(Math.atan2(to[1] - p[1], Math.hypot(x, z)), -1.25, 0.4), v: this.s === 'in' && this.r.up ? this.v * 1.3 : this.v, hard: this.s === 'in' });
  }
  // From where it can see all of him between the houses: there it turns in. Looked for again as he moves
  window(dt) {
    if (this.g && (this.gt -= dt) > 0) return this.g;
    this.gt = this.s === 'come' ? 0.7 : 9;
    const S = this.S,
      B = S.bus,
      W = S.G.world,
      p = this.a.p,
      R = this.r.up ? 44 : 50,
      h = this.r.up || 26 + this.round * 12,
      k = B.f.sp * 3.5,
      hx = Math.sin(B.v.yaw),
      hz = Math.cos(B.v.yaw),
      a0 = Math.atan2(p[0] - B.v.x, p[2] - B.v.z);
    let best = null,
      m = 1e9;
    for (let i = 0; i < 18; i++) {
      const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35,
        x = B.v.x + hx * k + Math.sin(a) * R,
        z = B.v.z + hz * k + Math.cos(a) * R,
        y = B.v.y + h;
      let shut = 0;
      for (const e of [k - 3, k, k + 4, 0]) for (const u of [0, 5]) if (!W.sees(x, y - (this.r.up ? 0 : u), z, B.v.x + hx * e, B.v.y + 2.4, B.v.z + hz * e)) shut++;
      const c = shut * 4 + i * 0.6;
      if (c < m) (m = c), (best = [x, y, z]);
    }
    return (this.g = best);
  }
  // did you reach it in this step, or were you only close?
  touch() {
    const S = this.S,
      G = S.G,
      a = this.a,
      h = a.sweep(this.p0, G.q.p, level(S, 1.5, 1.05, 0.75) + G.q.f.radius * 0.6);
    if (h) {
      for (let i = 0; i < 3; i++) G.q.p[i] = h.p[i];
      S.stage.prop({ name: a.kind === 'eye' ? 'Attack drone' : 'Attack plane', x: h.p[0], y: h.p[1], z: h.p[2], r: 5, need: 0, hit() {} });
      G.lose('crash');
      G.left++; // the one that hits costs nothing: only what you waste is gone
      a.strike(h.zone);
      this.down++;
      S.note('raid down');
      G.fx.blast(...h.p, 1, { metal: 1 });
      const p = a.p;
      G.ops.tv.follow = () => [p[0], p[1], p[2], 9];
      if (this.n < 2) S.say('lb.d.hit', { now: 1 });
      return;
    }
    const g = a.gap;
    if (g < this.min) this.min = g;
    else if (g > this.min + 2.5) {
      if (this.min < 6) {
        const T = G.threats,
          k = clamp(1 - this.min / 7, 0.2, 1),
          s = T.pan(...a.p);
        T.snd.whoosh(s, k);
        T.kick((s > 0 ? -1 : 1) * 0.5 * k, 1.6 * k);
        S.note('close ' + this.min.toFixed(1));
        S.aside('lb.d.miss', 25);
      }
      this.min = 99;
    }
  }
  arrive() {
    const S = this.S,
      B = S.bus,
      a = this.a,
      p = a.p,
      W = S.G.world,
      c = Math.cos(B.v.yaw),
      s = Math.sin(B.v.yaw),
      x = p[0] - B.v.x,
      z = p[2] - B.v.z,
      on = Math.abs(x * c - z * s) < 2.2 && Math.abs(x * s + z * c) < 6 && p[1] < B.v.y + 4;
    if (!on && !(this.s === 'in' && W.collide(p, [0, 0, 0], 0.2)) && p[1] > W.height(p[0], p[2]) + 0.3) return;
    S.note(on ? 'raid hit the bus' : 'raid hit a house');
    a.strike('body');
    S.G.fx.blast(...p, 1.2, { metal: 1 });
    if (!on && Math.hypot(x, z) > 9) return;
    B.hurt(level(S, 0.22, 0.28, 0.38) * (on ? 1 : 0.4), 'fpv');
    S.G.snd.boom(S.G.threats.far(...p), 1);
    if (B.life > 0) S.say('lb.fpvhit', { now: 1 });
  }
  // The next one of yours: over the roof of the bus, on its way towards what is coming, or the way he drives
  from() {
    const S = this.S,
      b = this.live && this.back ? -1 : 1;
    let l = null;
    for (const m of [-1, -5, 2, -9, 5, -13]) {
      const a = this.road(m),
        e = this.road(m + 7 * b),
        yaw = Math.hypot(e[0] - a[0], e[1] - a[1]) < 2 ? S.bus.v.yaw + Math.PI : Math.atan2(a[0] - e[0], a[1] - e[1]);
      for (const h of [5, 5.8, 12]) {
        const o = { x: a[0], z: a[1], yaw, v: 6, h };
        l ||= o;
        if (S.G.ops.launch.lane(o.x, o.z, o.yaw, o.v, h)) return o;
      }
    }
    return l;
  }
  free() {
    this.on = false;
    for (const g of [...this.gone, ...(this.a ? [this.a] : [])]) g.free();
    this.gone = [];
    this.a = null;
  }
}
// Shells that fall around him while he drives. They are aimed at the street, not at him, and only you can be in the way
export function* rain(S, every) {
  while (true) {
    yield every * rr(0.7, 1.3);
    const B = S.bus,
      s = Math.random() < 0.5 ? -1 : 1,
      p = B.at(s * rr(9, 15), 0, rr(6, 26));
    S.snd.tone(p[0], 30, p[2], 1500, 420, 0.9, 0.12, 'sine', 0, 60);
    yield 0.9;
    const y = S.stage.h(p[0], p[2]),
      l = S.G.world.solids.get(p[0], p[2]) || [],
      t = Math.max(y, ...l.filter((q) => Math.abs((p[0] - q.x) * q.c - (p[2] - q.z) * q.s) < q.hx && Math.abs((p[0] - q.x) * q.s + (p[2] - q.z) * q.c) < q.hz).map((q) => q.y1)),
      d = Math.hypot(S.G.q.p[0] - p[0], S.G.q.p[1] - t, S.G.q.p[2] - p[2]);
    S.G.fx.blast(p[0], t + 0.4, p[2], 1.4);
    S.G.snd.boom(S.G.threats.far(p[0], t, p[2]), 0.8);
    S.stage.dust(p[0], p[2], 14, 1.1);
    if (d < 5) S.G.threats.hurt({ x: p[0], z: p[2], n: 1 });
    B.tilt[3] += 0.25 * s; // it rocks him
  }
}
export { stock };
export const RAID = {
  id: 'hunter',
  name: 'Gate Road',
  cp: true,
  drones: 7,
  *run(S) {
    const B = S.bus,
      f = B.f,
      r = f.rig,
      G = S.G;
    mend(S);
    S.snd.music('rise');
    const i = r.leg;
    f.set([...r.route.slice(0, i + 1), ...(r.route[i][0] === STREETS.market ? [] : [[STREETS.market, true]]), [STREETS.south, true]]);
    const n = r.route.length,
      end = r.tr.end[n - 2] + 112, // the last corner before the gate
      R = (S.fpv = new Raids(S, ['front', 'roof', 'weave', 'back', 'dive']));
    f.goal = end;
    f.pace = level(S, 3, 3.4, 3.8);
    f.hold = false;
    if (S.hunter) (S.hunter.hold = 1e9), (S.hunter.mute = true);
    goal(S, 'Hit the drones before they hit the bus', ['Drones still to come', () => R.left], ['Wounded on board', () => aboard(S)]);
    S.mark(
      () => R.live && !(R.d < 0) && Math.hypot(...[0, 1, 2].map((k) => G.q.p[k] - R.a.p[k])) > 9 && { x: R.a.p[0], y: R.a.p[1], z: R.a.p[2], label: 'Enemy drone', kind: 'threat' },
      () => ({ u: B.v, label: 'Bus', own: true, up: 3.6, side: true }),
    );
    S.go(rain(S, level(S, 9, 7, 6)));
    S.say('lb.d.go', { now: 1 });
    yield () => R.n >= R.list.length && !R.a;
    G.left = Math.max(G.left, 1);
    S.say('lb.d.clear', { old: 6 });
    S.say('lb.road', { old: 8 });
    f.pace = 9;
    yield () => r.s > end - 0.6;
    S.note('at the last corner');
    f.hold = true;
    mend(S);
    S.m.bus = B.save();
    yield 0.8;
  },
};
