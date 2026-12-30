// The Last Bus, part 3: Gate Road. The bus drives, and they send drones at it, each by another way in. Hit them in the air before they
// hit the bus. How they fly, break and fall is aircraft.js, as in Blind Them. Here is only which way they come.
//   front: along his street, straight at him     hall: low under the roof of the market hall, and out at him     back: down the street after him
//   roof: from the church tower, just over the roofs, and down     weave: under the wires, from side to side     dive: out of the sky
// The last two come together, by the last corner. One of those you have to take: as long as none is down, another one comes.
import { clamp } from '../util.js';
import { Aircraft, stock } from '../aircraft.js';
import { CX, CZ, STREETS } from './townmap.js';
import { aboard, mend, goal, level } from './busride.js';
import { rr } from './stage.js';
const STEP = 0.25,
  BIG = 1.45, // they carry a charge as heavy as yours twice over: larger than the ones that only look
  len = (a) => Math.hypot(...a);
// far: metres off when it is called. v: m/s, for Low, Normal and High
export const RAIDS = {
  front: { kind: 'eye', say: 'lb.d.front', far: 80, v: [7, 8.5, 11], h: 5.5 },
  hall: { kind: 'eye', say: 'lb.d.hall', far: 26, v: [7, 8.5, 11], h: 4.5 },
  roof: { kind: 'eye', say: 'lb.fpv2', far: 95, v: [9, 11, 14], over: 3.2, h: 4 },
  back: { kind: 'eye', say: 'lb.d.back', far: 80, v: [9.5, 11.5, 14.5], h: 4.2 },
  weave: { kind: 'eye', say: 'lb.d.again', far: 92, v: [8, 9.5, 13], h: 4.6, wide: 1.4 },
  dive: { kind: 'scout', far: 215, v: [14, 15.5, 19], up: 62 },
};
const WAVES = [['front'], ['hall'], ['roof'], ['back'], ['weave', 'dive']];
// what stands at [x, z]: the ground, or the roof on it
const top = (S, x, z) => {
  const y = S.stage.h(x, z);
  return Math.max(y, ...(S.G.world.solids.get(x, z) || []).filter((q) => Math.abs((x - q.x) * q.c - (z - q.z) * q.s) < q.hx + 1 && Math.abs((x - q.x) * q.s + (z - q.z) * q.c) < q.hz + 1).map((q) => q.y1));
};

class Raid {
  constructor(M, id, last) {
    const S = (this.S = M.S),
      W = S.G.world,
      R = S.bus.f.rig,
      B = S.bus.v,
      r = (this.r = RAIDS[id]);
    this.M = M;
    this.id = id;
    this.last = last;
    this.v = level(S, ...r.v);
    this.s = 'come';
    this.st = 0;
    this.min = 99;
    this.round = 0;
    this.g = null;
    this.way = null; // a way of its own before it is on his road
    this.d = 99;
    let x, z, y, yaw;
    if (id === 'hall') {
      // from beyond the hall, in under the roof, and out by the square
      const h = STREETS.hall.pts,
        a = h[3],
        b = h[2],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        way = [[a[0] - ((b[0] - a[0]) / l) * r.far, a[1] - ((b[1] - a[1]) / l) * r.far], a, b, h[1], h[0]];
      this.way = [];
      for (let i = 0; i < 4; i++) {
        const [p, q] = [way[i], way[i + 1]],
          n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4);
        for (let k = i ? 1 : 0; k <= n; k++) this.way.push([CX + p[0] + ((q[0] - p[0]) * k) / n, CZ + p[1] + ((q[1] - p[1]) * k) / n, i > 0 ? 2.7 : 5]);
      }
      [x, z] = this.way.shift();
      y = top(S, x, z) + 5;
      yaw = Math.atan2(this.way[0][0] - x, this.way[0][1] - z);
    } else if (r.over) {
      const t = S.town.at.belfry,
        h = Math.atan2(t[0] - B.x, t[2] - B.z);
      x = B.x + Math.sin(h) * r.far;
      z = B.z + Math.cos(h) * r.far;
      if (Math.hypot(x - t[0], z - t[2]) < 8) (x += Math.cos(h) * 9), (z -= Math.sin(h) * 9);
      y = top(S, x, z) + 8;
      yaw = h + Math.PI;
    } else if (r.kind === 'eye') {
      this.m = id === 'back' ? -Math.min(r.far, R.s - 8) : Math.min(r.far, R.tr.len - R.s - 6);
      [x, z] = M.road(this.m);
      const [a, b] = M.road(this.m + (id === 'back' ? 8 : -8));
      yaw = Math.atan2(a - x, b - z);
      y = W.height(x, z) + r.h + (r.wide ? 12 : 2);
    } else {
      const h = B.yaw + 0.9;
      x = B.x + Math.sin(h) * r.far;
      z = B.z + Math.cos(h) * r.far;
      y = B.y + r.up;
      yaw = h + Math.PI;
    }
    const a = (this.a = new Aircraft(S.G, r.kind, { x, y, z, yaw, v: this.v, to: S.stage.g, glow: S.sky.glow, seed: 50 + M.n }));
    a.k *= BIG;
    a.g.scale.setScalar(a.k);
    S.note('raid ' + id);
  }
  update(dt) {
    const S = this.S,
      G = S.G,
      a = this.a,
      p = a.p;
    this.st += dt;
    this.fly(dt);
    a.update(dt);
    if (!a.alive) return;
    // the red lamp it carries, the smoke of its overloaded motors, and a note that climbs as it comes near him: found by eye and by ear
    const c = G.cam.position,
      d = Math.hypot(c.x - p[0], c.y - p[1], c.z - p[2]),
      k = 0.65 + 0.35 * Math.sin(this.st * 14);
    S.sky.glow.add(p[0], p[1] + 0.45, p[2], 0.16 + d * 0.02, [7 * k, 0.6 * k, 0.25 * k], 0.5);
    if ((this.sm = (this.sm || 0) - dt) < 0) (this.sm = 0.06), G.fx.emit(...p, rr(-0.3, 0.3), 0.5, rr(-0.3, 0.3), 0.35, 2, 2.2, [0.07, 0.065, 0.065], [0.2, 0.19, 0.19], 0.7, { drag: 2 });
    if ((this.bp = (this.bp || 0) - dt) < 0) {
      const n = clamp(1 - this.d / 90, 0, 1);
      this.bp = 0.42 - 0.3 * n;
      S.snd.tone(...p, 620 + 520 * n, 560 + 480 * n, 0.09, 0.07, 'sawtooth', 0, 45);
    }
    if (S.failed) return;
    if (!G.q.dead && G.flown > 0.4) this.touch();
    if (a.alive) this.arrive();
  }
  fly(dt) {
    const S = this.S,
      B = S.bus,
      W = S.G.world,
      M = this.M,
      a = this.a,
      p = a.p,
      r = this.r,
      c = B.at(0, 1.9, 1),
      d = (this.d = len(c.map((v, i) => v - p[i])));
    // the driver sees it come at him, and pulls the wheel
    if (d < 16 && this.s === 'in' && !this.saw) (this.saw = 1), B.swerve(p);
    if (r.kind === 'eye') {
      let to = c,
        slow = 1;
      if (this.way) {
        const q = this.way[0];
        to = [q[0], W.height(q[0], q[1]) + q[2], q[1]];
        if (Math.hypot(q[0] - p[0], q[1] - p[2]) < 3.5 && (this.way.shift(), !this.way.length)) {
          // out in his street: which way is he?
          this.way = null;
          const t = S.bus.f.rig,
            j = t.tr.end[t.route.findIndex(([s]) => s === STREETS.market) - 1];
          this.m = j - t.s;
        }
      } else if (r.over && this.s === 'come') {
        // over the roofs, as low as they let it, until it has him under it
        const x = c[0] - p[0],
          z = c[2] - p[2],
          l = Math.hypot(x, z) || 1;
        let y = -99;
        for (const e of [0, 3, 6, 10]) y = Math.max(y, top(S, p[0] + (x / l) * e, p[2] + (z / l) * e));
        to = [c[0], y + r.over, c[2]];
        if (l < 24 && [0, 0.33, 0.66].every((k) => !W.collide(p.map((v, i) => v + (c[i] - v) * k), [0, 0, 0], 0.6)) && W.sees(...p, ...c)) this.s = 'in';
        else if (l < 7) this.s = 'in';
        if (p[1] < y + 1.2) slow = 0.35;
      } else if (d > 17 && this.s === 'come') {
        // the next place on his road, closer to him
        const s = Math.sign(this.m) || 1;
        while (Math.abs(this.m) > 4 && Math.hypot(M.road(this.m)[0] - p[0], M.road(this.m)[1] - p[2]) < 9) this.m -= s;
        const q = M.road(this.m),
          n = M.road(this.m - s * 4),
          l = Math.hypot(n[0] - q[0], n[1] - q[1]) || 1,
          w = (r.wide || 0) * Math.sin(this.st * 2.3),
          // there is little road left by the last corner: it comes up over the houses there, looks, and then goes
          up = r.wide ? clamp(1 - this.st / 4.5, 0, 1) : 0;
        if (up) slow = 0.3;
        to = [q[0] - ((n[1] - q[1]) / l) * w, W.height(...q) + r.h + 13 * up + (r.wide ? Math.sin(this.st * 1.7) : 0), q[1] + ((n[0] - q[0]) / l) * w];
      } else this.s = 'in';
      const e = to.map((v, i) => v - p[i]),
        l = (this.s === 'in' ? len(e) : Math.hypot(e[0], e[2])) || 1,
        v = e.map((x) => (x / l) * this.v * slow);
      if (this.s !== 'in') v[1] = clamp(e[1] * 1.6, -5, 6);
      a.fly(dt, { v, yaw: Math.atan2(e[0], e[2]), turn: 3.2 });
      return;
    }
    // a wing: to a place over the street in front of him, and from there down on him
    const g = this.window(dt);
    let to = g.slice();
    if (this.s === 'come' && Math.hypot(g[0] - p[0], g[2] - p[2]) < 20) {
      this.s = 'in';
      this.st = 0;
      S.note('it dives');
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
      if ((this.wt = (this.wt || 0) - dt) < 0) (this.wt = 0.12), S.snd.tone(...p, 520 + this.st * 170, 560 + this.st * 170, 0.16, 0.06, 'sawtooth', 0, 45); // it howls on the way down
    }
    const x = to[0] - p[0],
      z = to[2] - p[2];
    a.fly(dt, { yaw: Math.atan2(x, z), climb: clamp(Math.atan2(to[1] - p[1], Math.hypot(x, z)), -1.25, 0.4), v: this.s === 'in' ? this.v * 1.3 : this.v, hard: this.s === 'in' });
  }
  // From where it can see all of him between the houses: there it turns in. Looked for again as he moves
  window(dt) {
    if (this.g && (this.gt -= dt) > 0) return this.g;
    this.gt = this.s === 'come' ? 0.7 : 9;
    const S = this.S,
      B = S.bus,
      W = S.G.world,
      p = this.a.p,
      R = 36,
      h = this.r.up,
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
      for (const e of [k - 3, k, k + 4, 0]) if (!W.sees(x, y, z, B.v.x + hx * e, B.v.y + 2.4, B.v.z + hz * e)) shut++;
      const c = shut * 8 + i * 0.6;
      if (c < m) (m = c), (best = [x, y, z]);
    }
    return (this.g = best);
  }
  // did you reach it in this step, or were you only close?
  touch() {
    const S = this.S,
      G = S.G,
      a = this.a,
      M = this.M,
      h = a.sweep(M.p0, G.q.p, level(S, 1.3, 0.7, 0.45) + G.q.f.radius * 0.6);
    if (h) {
      for (let i = 0; i < 3; i++) G.q.p[i] = h.p[i];
      S.stage.prop({ name: a.kind === 'eye' ? 'Attack drone' : 'Attack plane', x: h.p[0], y: h.p[1], z: h.p[2], r: 5, need: 0, hit() {} });
      G.lose('crash');
      G.left++; // the one that hits costs nothing: only what you waste is gone
      a.strike(h.zone);
      M.down++;
      if (this.last) M.won = true;
      S.note('raid down');
      G.fx.blast(...h.p, 1, { metal: 1 });
      const p = a.p;
      G.ops.tv.follow = () => [p[0], p[1], p[2], 9];
      if (M.w < 2) S.say('lb.d.hit', { now: 1 });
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
      on = Math.abs(x * c - z * s) < 2 && Math.abs(x * s + z * c) < 5.8 && p[1] < B.v.y + 3.6;
    if (!on && !W.collide(p, [0, 0, 0], 0.25) && p[1] > W.height(p[0], p[2]) + 0.3) return;
    S.note(on ? 'raid hit the bus' : 'raid hit a house');
    a.strike('body');
    S.G.fx.blast(...p, 1.2, { metal: 1 });
    S.G.snd.boom(S.G.threats.far(...p), 1);
    const far = Math.hypot(x, z);
    if (far < 16) B.jolt(p, on ? 1 : clamp(1.2 - far / 16, 0.2, 0.8));
    if (!on && far > 9) return;
    B.hurt(level(S, 0.2, 0.34, 0.36) * (on ? 1 : 0.4), 'fpv');
    if (B.life > 0) S.say('lb.fpvhit', { now: 1 });
  }
}

export class Raids {
  // waves: lists of what comes at the same time. open: () => may the last one come?
  constructor(S, waves, open) {
    this.S = S;
    this.waves = waves;
    this.open = open;
    this.w = 0; // waves that have come
    this.n = 0; // and drones
    this.down = 0; // hit by you
    this.won = false; // one of the last wave was
    this.up = []; // in the air
    this.gone = []; // on the way to the ground
    this.t = level(S, 5.5, 4.4, 3.6);
    this.on = true;
    this.p0 = S.G.q.p.slice();
  }
  get left() {
    return Math.max(this.up.length, this.waves.slice(this.w).flat().length + this.up.length);
  }
  get over() {
    return this.w >= this.waves.length && !this.up.length && this.won;
  }
  // the one that is nearest to him, or null
  get first() {
    return this.up.slice().sort((a, b) => a.d - b.d)[0] || null;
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
      l = this.waves[this.w++],
      last = this.w >= this.waves.length;
    for (const id of l) this.n++, this.up.push(new Raid(this, id, last));
    S.say(l.length > 1 ? 'lb.d.pair' : RAIDS[l[0]].say, { now: 1 });
    S.snd.tone(...S.bus.at(0, 1.4, 5), 392, 392, 0.5, 0.16, 'square', 0, 40); // he has seen it too, and leans on the horn
  }
  update(dt) {
    const S = this.S;
    for (const g of this.gone) g.update(dt);
    if (!this.up.length && this.on && !S.failed) {
      // none of the last ones was yours: it is not over
      if (this.w >= this.waves.length && !this.won) this.waves.push(['weave']), (this.t += 1.5);
      if (this.w < this.waves.length && (this.t -= dt) < 0 && (this.w < WAVES.length - 1 || this.open())) this.send();
    }
    for (const r of this.up) {
      r.update(dt);
      if (!r.a.alive) this.gone.push(r.a), (this.t = level(S, 4, 2.6, 1.8));
    }
    this.up = this.up.filter((r) => r.a.alive);
    this.p0 = S.G.q.p.slice();
  }
  // The next one of yours: behind him and over him, so that he is what you see first, with your nose towards what is coming
  from() {
    const S = this.S,
      B = S.bus.v,
      t = this.first,
      b = t && (t.a.p[0] - B.x) * Math.sin(B.yaw) + (t.a.p[2] - B.z) * Math.cos(B.yaw) < -4 ? -1 : 1;
    let l = null;
    for (const m of [-13, -11, -15, -9, -6, -1, 3]) {
      const a = this.road(m * b),
        e = this.road(m * b + 8 * b),
        yaw = Math.hypot(e[0] - a[0], e[1] - a[1]) < 2 ? B.yaw + (b > 0 ? Math.PI : 0) : Math.atan2(a[0] - e[0], a[1] - e[1]);
      for (const h of [4.9, 5.6, 12]) {
        const o = { x: a[0], z: a[1], yaw, v: 7, h };
        l ||= o;
        if (S.G.ops.launch.lane(o.x, o.z, o.yaw, o.v, h)) return o;
      }
    }
    return l;
  }
  free() {
    this.on = false;
    for (const g of [...this.gone, ...this.up.map((r) => r.a)]) g.free();
    this.gone = [];
    this.up = [];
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
    const t = top(S, p[0], p[2]),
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
    f.set([...r.route.slice(0, i + 1), ...(r.route[i][0] === STREETS.market ? [] : r.route[i][0] === STREETS.sqd ? [[STREETS.market, true]] : [[STREETS.sqd, true], [STREETS.market, true]]), [STREETS.south, true]]);
    const n = r.route.length,
      end = r.tr.end[n - 2] + 112, // the last corner before the gate
      R = (S.fpv = new Raids(S, WAVES.slice(), () => r.s > end - 50)),
      mark = (k) => () => {
        const u = R.up[k];
        return u && len(u.a.p.map((v, i) => v - G.q.p[i])) > 9 && { x: u.a.p[0], y: u.a.p[1], z: u.a.p[2], label: 'Enemy drone', kind: 'threat' };
      },
      pace = level(S, 3, 3.4, 3.8);
    f.goal = end;
    f.pace = pace;
    f.hold = false;
    if (S.hunter) (S.hunter.hold = 1e9), (S.hunter.mute = true);
    goal(S, 'Hit the drones before they hit the bus', ['Drones still to come', () => R.left], ['Wounded on board', () => aboard(S)]);
    S.mark(mark(0), mark(1), () => ({ u: B.v, label: 'Bus', own: true, up: 3.6, side: true }));
    S.go(rain(S, level(S, 9, 7, 6)));
    S.say('lb.d.go', { now: 1 });
    yield () => R.w >= WAVES.length - 1 && !R.up.length;
    f.pace = 8; // to the last corner, where the last two are waiting for him
    S.say('lb.road', { old: 6 });
    yield () => R.up.length;
    f.pace = pace;
    yield () => R.over;
    G.left = Math.max(G.left, 1);
    S.say('lb.d.clear', { old: 6 });
    S.note('at the last corner');
    f.pace = 9;
    yield [() => r.s > end - 0.6, 5];
    f.hold = true;
    mend(S);
    S.m.bus = B.save();
    yield 0.8;
  },
};
