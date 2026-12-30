// 3. Under the Canopy. Midday in the woods, four to five minutes. The script is in docs/campaign.md. What people say is in lines.js
// (uc.). The ways and the brook are part of the map, see woodway.js. The id is older than the English text, saved games use it.
import { RedLight } from './redlight.js';
import * as T from 'three';
import { WOOD } from './clipplan.js';
import { clamp, lerp, rng, Geo } from '../util.js';
import { TYPES } from '../units.js';
import { WAYS, DASH, BROOK, near } from '../woodway.js';
import { Driver, rr, R } from './stage.js';
import { bags, boxes } from './sets.js';
import { Watch } from './watch.js';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  EDGE = 45, // the ways go on for this many metres after the last trees
  E = new T.Euler(),
  V = new T.Vector3(),
  HEAD = new T.Vector3(0, Math.cos(0.42), -Math.sin(0.42)); // the steering axis of the motorcycle
// ---- light ----
const NOON = { top: [0.05, 0.145, 0.41], hor: [0.44, 0.53, 0.6], air: [0.34, 0.42, 0.4], sun: [1, 0.94, 0.8], sky: [0.74, 0.88, 0.94], i: 5.6, h: 1.2, fog: 0.004, cov: 0, cum: 0.3, wisp: 0.4, cl: [0.4, 0.4], az: 0.5, el: 1.02, wind: 1.6, turb: 0.2, exp: 1.3, sat: 1.04 },
  F = {
    wood: { sun: [1, 0.94, 0.8], i: 5.6, sky: [0.74, 0.88, 0.94], h: 1.2, fog: [0.3, 0.36, 0.29], d: 0.0042, mist: 0.1, exp: 1.3, murk: 1e9, wind: 1.6, turb: 0.2 },
    quiet: { h: 1.0, i: 5, fog: [0.24, 0.31, 0.24], d: 0.0062, exp: 1.28, wind: 0.5, turb: 0.1 },
    hunted: { h: 1.05, i: 5.2, fog: [0.3, 0.32, 0.27], d: 0.005, exp: 1.25, wind: 2.4, turb: 0.3 },
  };

// ---- the motorcycle ----
// A tall, narrow enduro in field green. Wheels at +-0.7 m, the seat at 0.86 m. The man on it is an ordinary soldier in the pose 'ride'.
TYPES.moto = {
  hp: 22,
  name: 'Motorcycle',
  size: [1, 1.6, 2.2],
  pts: 120,
  boom: 0.4,
  ty: 1.1, // the steering head: what is on the other side of it is drawn around this point, see steer()
  tz: 0.4,
  make(h, t) {
    const c = '#4f5638',
      k = '#191817',
      m = '#6c6b64',
      s = '#2a2623';
    const wheel = (h, y, z, front) => {
      // tyre as a ring, spokes so that you see through it, a hub
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.2832;
        h.at(0, y + Math.cos(a) * 0.29, z + Math.sin(a) * 0.29, 0, a).box(0, 0, 0, front ? 0.085 : 0.12, 0.09, 0.15, k);
      }
      for (let i = 0; i < 4; i++) h.at(0, y, z, 0, i * 0.785).box(0, 0, 0, 0.012, 0.5, 0.012, m);
      h.at(0, y, z).cyl(0, 0, 0, 0.06, 0.16, m, 8, 'x').cyl(front ? -0.075 : 0.075, 0, 0, 0.12, 0.008, '#8d8b83', 10, 'x');
    };
    wheel(h, 0.34, -0.68, false);
    wheel(t, 0.34 - 1.1, 0.72 - 0.4, true);
    // fork, front mudguard, bars, lamp, plate: turn with the front wheel
    for (const x of [-0.09, 0.09]) t.at(x, 0.72 - 1.1, 0.555 - 0.4, 0, -0.42).box(0, 0, 0, 0.045, 0.92, 0.05, x < 0 ? '#8d8b83' : '#7d7b74');
    t.at(0, 0.74 - 1.1, 0.7 - 0.4, 0, -0.12).box(0, 0, 0, 0.13, 0.03, 0.5, c);
    t.at(0, 0, 0).box(0, 0, 0, 0.74, 0.03, 0.03, k).box(-0.33, 0, -0.03, 0.12, 0.045, 0.05, s).box(0.33, 0, -0.03, 0.12, 0.045, 0.05, s);
    t.at(0, 0.98 - 1.1, 0.52 - 0.4, 0, -0.3).box(0, 0, 0, 0.2, 0.24, 0.07, c, 0.8).cyl(0, 0, 0.045, 0.07, 0.03, '#cfcab0', 10, 'z');
    // frame, engine
    h.at(0, 0, 0)
      .box(0, 0.42, 0.04, 0.24, 0.3, 0.38, m)
      .box(0, 0.62, 0.08, 0.17, 0.2, 0.2, '#57564f')
      .box(0, 0.27, 0.05, 0.3, 0.05, 0.5, s);
    h.at(0, 0.4, -0.38, 0, 0.12).box(-0.09, 0, 0, 0.04, 0.05, 0.62, '#4b4a44').box(0.09, 0, 0, 0.04, 0.05, 0.62, '#4b4a44'); // swing arm
    h.at(0, 0.86, 0.2, 0, 0.18).box(0, 0, 0, 0.25, 0.22, 0.46, c, 0.72, 0.86); // tank
    h.at(0, 0.88, -0.28, 0, -0.05).box(0, 0, 0, 0.22, 0.09, 0.66, s, 0.86, 0.96); // seat
    h.at(0, 0.88, -0.72, 0, -0.22).box(0, 0, 0, 0.19, 0.035, 0.44, c); // rear mudguard
    h.at(0, 0, 0).box(0, 0.86, -0.93, 0.13, 0.05, 0.03, '#7a2018');
    h.at(-0.15, 0.58, -0.42, 0, 0.2).cyl(0, 0, 0, 0.05, 0.62, '#55524b', 8, 'z'); // exhaust
    // what he carries: a flat case on a strap over the back wheel, and a rolled blanket
    h.at(0.17, 0.72, -0.5).box(0, 0, 0, 0.1, 0.3, 0.38, '#6d5a3a').box(0.052, 0.06, 0, 0.01, 0.13, 0.34, '#594a30');
    h.at(0, 0.98, -0.66).cyl(0, 0, 0, 0.085, 0.42, '#6b6a4b', 8, 'x');
  },
};
// Glades with a machine gun and two rifles each. Together they see nearly everything over the crowns around the ways, and nothing that
// is under them. Found by measuring, see test/canopy.py. HIGH: metres over the ground, the crowns end at 9 to 13.
const POSTS = [[-714, 338], [-682, 618], [-746, 426], [-778, 610], [-674, 722], [-722, 290], [-546, 506], [-834, 650], [-570, 634], [-690, 402]].map((p) => {
    // faces the nearest way
    let b = [1e9];
    for (const k in WAYS) for (const [x, z] of WAYS[k].line) b[0] > Math.hypot(x - p[0], z - p[1]) && (b = [Math.hypot(x - p[0], z - p[1]), x, z]);
    return [...p, Math.atan2(b[1] - p[0], b[2] - p[1])];
  }),
  HIGH = 12;
// how hard it is, from the setting for how well they shoot
const low = (S) => S.G.set.danger < 1;
const level = (S) => ({ 0: 0.78, 0.5: 0.78, 2: 1.01 })[S.G.set.danger] ?? 1;
// How a motorcycle turns: he throws it over first, and it goes where it leans. LEAN rad at most, ROLL rad/s and SNAP rad/s2 how fast.
const LEAN = 0.86,
  ROLL = 3,
  SNAP = 26,
  STEP = 0.5; // m between the points of the line he really rides, see line()
// drives it: leans into the bends, rides two wheels in one track, jumps, hears the drone and does something about it
class Rider extends Driver {
  constructor(S, n, way, o) {
    const v = S.U.vehicle('moto', way.pts[0][0], way.pts[0][1], 0),
      a = S.stage.man(way.pts[0][0], way.pts[0][1], { yaw: 0 });
    super(S.stage, v, way.pts, { sp: o.sp ?? 13, loose: true, acc: 5.2, dec: 9, bounce: 0.6, S, n, way, man: a, top: 16, swerve: 2, ...o });
    S.stage.drivers.push(this);
    this.want = () => this.pace();
    a.ride(v, 0, 0, 0, 'ride');
    a.m.dug = 0.4; // he is small and low. It takes a near one
    a.m.seat = v.o.quaternion;
    a.m.shotgun = 0;
    this.at = o.at || 0;
    this.Q = rng(n * 77 + 5); // what he does is the same each time, so that it can be learned
    this.y1 = undefined;
    this.move(0);
    v.off = !!o.off;
  }
  get m() {
    return this.man.m;
  }
  get left() {
    return Math.max(0, this.len - EDGE - this.at);
  }
  get down() {
    return !!this.cr;
  }
  // The way as two wheels take it: the corners are rounded, so that the bend grows and fades over a few metres. [x, z, heading, bend]
  line() {
    const n = Math.ceil(this.len / STEP) + 1,
      raw = [];
    for (let i = 0; i < n; i++) raw.push(this.c.getPointAt(Math.min(1, (i * STEP) / this.len)).clone());
    // rounded over w metres, wider where he throws it off the road
    const at = (i, a) => (i < 0 ? 2 * raw[0][a] - raw[-i][a] : i >= n ? 2 * raw[n - 1][a] - raw[2 * n - 2 - i][a] : raw[i][a]),
      round = (w) => {
        const K = [];
        for (let k = -32; k <= 32; k++) K.push(Math.exp(-0.5 * ((k * STEP) / w) ** 2));
        const sum = K.reduce((a, b) => a + b);
        return raw.map((_, i) => ['x', 'z'].map((a) => K.reduce((v, k, j) => v + k * at(i + j - 32, a), 0) / sum));
      },
      wide = this.cuts && round(6),
      l = round(2.6).map((p, i) => {
        if (!wide) return p;
        const u = clamp(1.6 - Math.min(...this.cuts.map((c) => Math.abs(i * STEP - c.from))) / 20, 0, 1),
          k = u * u * (3 - 2 * u);
        return p.map((v, a) => lerp(v, wide[i][a], k));
      }),
      dir = (i) => {
        const a = l[Math.max(0, i - 1)],
          b = l[Math.min(n - 1, i + 1)];
        return Math.atan2(b[0] - a[0], b[1] - a[1]);
      };
    l.forEach((p, i) => (p[2] = i ? l[i - 1][2] + wrap(dir(i) - l[i - 1][2]) : dir(0)));
    l.forEach((p, i) => (p[3] = (l[Math.min(n - 1, i + 2)][2] - l[Math.max(0, i - 2)][2]) / (4 * STEP)));
    return l;
  }
  on(s) {
    const L = (this.rail ||= this.line()),
      u = clamp(s / STEP, 0, L.length - 1.001),
      i = u | 0;
    return L[i].map((a, k) => lerp(a, L[i + 1][k], u - i));
  }
  // To the side of that line, and back. The lean comes first, and the bike follows it.
  sway(dt, to) {
    const n = Math.ceil(dt * 120) || 0,
      h = dt / n,
      top = 5.6 * level(this.S),
      grip = 9 * clamp(this.sp / 6, 0, 1);
    this.side ||= 0;
    this.sideV ||= 0;
    this.tip ||= 0;
    this.tipV ||= 0;
    for (let i = 0; i < n; i++) {
      const e = to - this.side,
        v = Math.sign(e) * Math.min(top, Math.abs(e) * 2.6, Math.sqrt(Math.abs(e) * 7)), // in time to straighten up again
        w = Math.atan(clamp((v - this.sideV) * 5, -grip, grip) / 9.8),
        r = clamp((w - this.tip) * 13, -ROLL, ROLL);
      this.tipV += clamp(r - this.tipV, -SNAP * h, SNAP * h);
      this.tip += this.tipV * h;
      this.sideA = Math.tan(this.tip) * 9.8;
      this.sideV += this.sideA * h;
      this.side += this.sideV * h;
    }
  }
  // the heading of the way s metres along it
  dir(s) {
    this.c.getTangentAt(clamp(s / this.len, 0, 0.9999), V);
    return Math.atan2(V.x, V.z);
  }
  pace() {
    if (this.sit) return 0;
    const S = this.S,
      q = S.G.q,
      d = Math.hypot(q.p[0] - this.v.x, q.p[2] - this.v.z);
    let w = this.top;
    // as fast as the next bends allow
    const u = this.cutAt();
    for (const s of u && this.at < u.from ? [2] : [3, 9, 16]) w = Math.min(w, Math.sqrt((u ? 15 : this.grip || 9.5) / Math.max(0.004, Math.abs(wrap(this.dir(this.at + s + 3) - this.dir(this.at + s - 3))) / 6)) + s * 0.12);
    // he opens up when he hears it close, and takes less of a chance when he does not
    const k = this.cuts ? 1 : q.dead ? 0.8 : d < 26 ? 1.05 : lerp(1, 0.76, clamp((d - 26) / 60, 0, 1));
    w *= k * level(S);
    if (this.brake > 0) w *= 0.4;
    // off the road between the trunks, and slowly over the edge when he comes back
    if (u) {
      const c = this.at < u.from ? 9.5 + (u.from - this.at) * 1.2 : this.at > u.to - 9 && this.at < u.to + 3 ? 7 : 12;
      w = this.at < u.from + 3 ? Math.max(9.5, Math.min(w, c)) : Math.min(w, c);
    }
    if (this.wade()) return 3;
    // no bridge any more: he sees it, and slows down for the bank
    if (this.floor && !S.span.up && this.at < SPAN.s - 5) w = Math.min(w, 2.4 + Math.sqrt(9 * (SPAN.s - 5 - this.at)));
    return Math.max(5, w);
  }
  // the place where he leaves the road, when he is there. The same every time.
  cutAt() {
    return this.cuts && this.cuts.find((c) => this.at > c.from - 22 && this.at < c.to + 11);
  }
  // through the brook on foot beside it, where the bridge was
  wade() {
    return !!this.floor && !this.S.span.up && this.at > SPAN.s - 5 && this.at < SPAN.s + 7;
  }
  // First he looks over his shoulder. Then he swerves, or brakes so that it goes past him.
  evade(dt) {
    const S = this.S,
      q = S.G.q,
      v = this.v,
      dx = q.p[0] - v.x,
      dz = q.p[2] - v.z,
      d = Math.hypot(dx, dz, q.p[1] - v.y),
      s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      back = -(dx * s + dz * c), // metres behind him
      cl = q.v[0] * s + q.v[2] * c - this.sp; // how fast it gains on him
    this.brake = (this.brake || 0) - dt;
    this.cool = (this.cool ?? 1.5) - dt;
    this.peek = false;
    const u = this.cutAt();
    if (u) {
      // first he looks back. Then he needs both eyes for the trunks, and for the road when he comes out on it
      this.peek = this.at < u.from - 4;
      if (this.at > u.from - 14) {
        this.look = this.toT = this.to = 0;
        this.cool = 0.1;
        return;
      }
    }
    if (this.look > 0) {
      this.look -= dt;
      if (this.look <= 0) {
        const e = dx * c - dz * s; // which side it is on
        if (cl > (d < 9 ? 2.5 : 5.5) && back < 17 && this.Q() < (this.brakes ?? 0.4) && this.air === undefined) {
          this.brake = 0.75;
          S.note('brakes');
        } else {
          const w = this.swerve * (0.65 + 0.35 * this.Q());
          this.to = (this.side || 0) > w * 0.4 ? -w : (this.side || 0) < -w * 0.4 ? w : (e > 0 ? -1 : 1) * w;
          this.toT = 1.15 + 0.7 * this.Q(); // it takes him a moment to throw it over
          S.note('swerves');
        }
        const [c0, c1] = this.rest || [1.1, 2];
        this.cool = (this.brake > 0 ? 0.75 : this.toT) + c0 + (c1 - c0) * this.Q(); // now he looks ahead again: this is the moment
      }
    } else if (!q.dead && this.cool < 0 && d < 18 && back > -1 && cl > -2) this.look = (this.warn ?? 0.42) / level(S);
    this.toT = (this.toT || 0) - dt;
    if (this.toT < 0) this.to = 0;
  }
  move(dt) {
    const v = this.v;
    this.dt = dt;
    if (!this.man) return super.move(dt); // not finished being made
    if (this.cr) return this.slide(dt);
    if (!v.alive || !this.man.alive) return this.crash();
    if (!this.sit && dt) this.wade() ? (this.to = 0) : this.evade(dt);
    this.sway(dt, this.to || 0);
    if (this.hop && this.at > this.hop - 0.4 && !this.hopped) {
      this.hopped = true;
      this.air = 4.4;
      this.S.note('jump');
    }
    const m = this.m,
      e = Math.min(1, dt * 7);
    const low = this.cuts && LOW.some((k) => Math.abs(k.at - 2 - this.at) < 7);
    m.tuck = lerp(m.tuck || 0, low ? 1 : clamp((this.sp - 9) / 8, 0, 0.45) * (this.brake > 0 ? 0 : 1), e);
    m.back = lerp(m.back || 0, this.look > 0 || this.peek ? 1 : 0, Math.min(1, dt * 11));
    this.du = 0; // the four wheels of a car do not throw dust here
    super.move(dt);
    if (dt && this.sp <= 0.4) this.set(); // the driver leaves one that stands still alone
    this.trail(dt);
  }
  trail(dt) {
    const v = this.v;
    if (this.brake > 0) this.S.sky.glow.add(v.x - Math.sin(v.yaw) * 0.96, v.y + 0.86, v.z - Math.cos(v.yaw) * 0.96, 0.32, [7, 0.7, 0.3], 0.4);
    if (this.air !== undefined || this.sp < 3) return;
    this.dd = (this.dd || 0) + dt * this.sp;
    const F = this.st.fx,
      s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      hard = this.brake > 0 || Math.abs(this.bank || 0) > 0.42;
    while (this.dd > 1.1) {
      this.dd -= 1.1;
      const x = v.x - s * 0.8,
        z = v.z - c * 0.8;
      F.emit(x, v.y + 0.2, z, rr(-0.5, 0.5) - s * 1.5, rr(0.4, 1.3), rr(-0.5, 0.5) - c * 1.5, 0.22, rr(0.9, 1.8), rr(0.8, 1.7), [0.27, 0.21, 0.13], [0.32, 0.26, 0.17], 0.17, { drag: 1.3, g: 0.04, wind: 0.6 });
      // earth and leaves off the back wheel
      if (hard || R() < 0.4) F.emit(x, v.y + 0.15, z, rr(-1.2, 1.2) - s * 3 + c * (this.bank || 0) * 4, rr(1.6, 4), rr(-1.2, 1.2) - c * 3 - s * (this.bank || 0) * 4, 0.05, 0.12, rr(0.5, 0.9), [0.12, 0.09, 0.05], [0.12, 0.09, 0.05], 1, { g: 9, drag: 0.6, fade: 0 });
    }
  }
  // turned around the steering head, which leans back
  steer(a) {
    this.fork = a;
    this.v.tur.quaternion.setFromAxisAngle(HEAD, a);
  }
  h(x, z) {
    const y = this.st.W.height(x, z);
    return this.floor ? Math.max(y, this.floor(x, z)) : y;
  }
  set() {
    const v = this.v,
      dt = this.dt || 0,
      side = this.side || 0,
      n = this.st.G.t;
    // to the side of the line it follows
    const [x, z, yaw, bend] = this.on(this.at),
      go = Math.max(4, this.sp);
    v.x = x + Math.cos(yaw) * side;
    v.z = z - Math.sin(yaw) * side;
    v.yaw = yaw + Math.atan2(this.sideV || 0, go);
    // The lean that holds the bend and the swerve together. The last step takes care of stopping and starting.
    const w = this.sit ? 0.16 : clamp(-Math.atan((bend * this.sp * this.sp + (this.sideA || 0)) / 9.8), -LEAN, LEAN);
    if (this.bank === undefined || !dt) this.bank ??= w;
    for (let t = dt; t > 1e-6; t -= 1 / 120) {
      const h = Math.min(t, 1 / 120);
      this.bankV = (this.bankV || 0) + clamp(clamp((w - this.bank) * 22, -ROLL * 1.3, ROLL * 1.3) - (this.bankV || 0), -SNAP * 2 * h, SNAP * 2 * h);
      this.bank += this.bankV * h;
    }
    // the front wheel: against the bend for a moment while he throws it over, then into it
    this.steer(clamp(Math.atan(1.4 * (bend + (this.sideA || 0) / (go * go))) + (this.bankV || 0) * 0.035, -0.5, 0.5));
    if (this.man) this.m.side = this.sit ? 0 : -this.bank / LEAN;
    const s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      A = this.h(v.x + s * 0.7, v.z + c * 0.7),
      B = this.h(v.x - s * 0.7, v.z - c * 0.7),
      g = Math.max((A + B) / 2, this.h(v.x, v.z) - 0.05),
      p = Math.atan2(A - B, 1.4);
    if (this.air !== undefined) {
      this.air -= 9.8 * dt;
      v.y += this.air * dt;
      this.px = lerp(this.px || 0, this.air * 0.055, Math.min(1, dt * 5));
      if (v.y <= g && this.air < 0) {
        this.air = undefined;
        this.dip = 0.1;
        this.st.dust(v.x, v.z, 5, 0.5);
        this.S.snd.thunk(v.x, v.y, v.z);
      }
    } else {
      v.y = v.y === undefined || !dt ? g : lerp(v.y, g, Math.min(1, dt * 22));
      this.px = lerp(this.px ?? p, p, Math.min(1, dt * 14));
    }
    const k = this.bounce * clamp(this.sp / 13, 0, 1.2) * (this.air === undefined ? 1 : 0);
    E.set(-this.px + this.dip * 1.6 + k * 0.022 * Math.sin(n * 21), v.yaw, this.bank + k * 0.012 * Math.sin(n * 13), 'YXZ');
    v.o.quaternion.setFromEuler(E);
    v.o.position.set(v.x, v.y + k * 0.025 * Math.sin(n * 27), v.z);
    const q = v.box;
    q.x = v.x;
    q.z = v.z;
    q.y0 = v.y;
    q.y1 = v.y + 1.6;
    q.c = c;
    q.s = s;
  }
  // The bike goes down on its side and slides, he goes on through the air. No fire to speak of: it is a small tank.
  crash() {
    const v = this.v,
      m = this.m,
      hit = !v.alive;
    this.cr = { sp: this.sp, dir: v.yaw, roll: this.bank || 0, to: (this.bank || rr(-1, 1)) > 0 ? 1.45 : -1.45, w: this.bankV || 0, turn: 0, spin: rr(2, 5) * (R() < 0.5 ? -1 : 1), up: hit ? rr(2.4, 3.8) : 0.6, t: 0 };
    v.alive = false;
    v.off = true;
    v.box.y1 = v.box.y0 + 0.7;
    for (const f of this.st.fx.fires) if (Math.hypot(f.x - v.x, f.z - v.z) < 1.5) (f.s = 0.42), (f.rate = 7), (f.life = 26), (this.cr.f = f);
    m.alive = false;
    m.seat = null;
    m.floor = undefined;
    this.man.on = null;
    this.fly = { x: Math.sin(v.yaw) * this.sp * 0.8 + rr(-1.5, 1.5), z: Math.cos(v.yaw) * this.sp * 0.8 + rr(-1.5, 1.5), y: hit ? 3.4 : 2 };
    m.y = v.y + 0.5;
    this.S.note('crash');
    this.S.snd.clank(v.x, v.y, v.z, 1);
  }
  slide(dt) {
    const w = this.cr,
      v = this.v,
      m = this.m,
      f = this.fly;
    if (f) {
      f.y -= 9.8 * dt;
      m.x += f.x * dt;
      m.z += f.z * dt;
      m.y += f.y * dt;
      const g = this.st.h(m.x, m.z);
      if (m.y < g) {
        m.y = g;
        f.y = 0;
        f.x *= Math.exp(-dt * 6);
        f.z *= Math.exp(-dt * 6);
        if (!f.hit) (f.hit = true), this.st.dust(m.x, m.z, 5, 0.5);
        if (Math.hypot(f.x, f.z) < 0.3) this.fly = null;
      }
    }
    if (w.still) return;
    w.t += dt;
    w.sp = Math.max(0, w.sp - 8.5 * dt);
    v.x += Math.sin(w.dir) * w.sp * dt;
    v.z += Math.cos(w.dir) * w.sp * dt;
    w.turn = lerp(w.turn, w.spin * clamp(w.sp / 9, 0, 1), Math.min(1, dt * 9));
    v.yaw += w.turn * dt;
    w.up -= 9.8 * dt;
    v.y += w.up * dt;
    const g = this.h(v.x, v.z);
    if (v.y < g) (v.y = g), (w.up = Math.abs(w.up) > 1.5 ? -w.up * 0.3 : 0);
    // over it goes, faster and faster, until it lies there
    for (let t = dt; t > 1e-6; t -= 1 / 120) {
      const h = Math.min(t, 1 / 120);
      w.w += clamp(clamp((w.to - w.roll) * 11, -7, 7) - w.w, -45 * h, 45 * h);
      w.roll += w.w * h;
    }
    E.set(w.up * 0.05, v.yaw, w.roll, 'YXZ');
    v.o.quaternion.setFromEuler(E);
    v.o.position.set(v.x, v.y + 0.16 * Math.abs(Math.sin(w.roll)), v.z);
    v.box.x = v.x;
    v.box.z = v.z;
    if (w.f) (w.f.x = v.x), (w.f.z = v.z), (w.f.y = v.y + 0.4);
    if (w.sp > 1.5 && R() < dt * 40) this.st.dirt(v.x, v.z, 0.7), this.st.dust(v.x, v.z, 1, 0.5);
    if (w.sp <= 0 && w.t > 1.5 && !this.fly) w.still = true;
  }
  // he is out of the wood, and gone
  away() {
    const U = this.S.U;
    this.v.remove();
    this.v.gone = this.m.gone = true;
    U.vehicles = U.vehicles.filter((v) => v !== this.v);
  }
}

// ---- the wood ----
const spot = (l, f) => {
  // first point on the line where f is true, in metres along it
  const c = new T.CatmullRomCurve3(l.map((p) => new T.Vector3(p[0], 0, p[1])), false, 'centripetal'),
    L = c.getLength();
  for (let s = 0; s < L; s += 0.5) {
    c.getPointAt(s / L, V);
    if (f(V.x, V.z)) {
      const x = V.x,
        z = V.z;
      c.getTangentAt(s / L, V);
      return { s, x, z, yaw: Math.atan2(V.x, V.z) };
    }
  }
  return null;
};
const over = (x, z) => near(BROOK, x, z)[0] < 0.5,
  FORD = spot(WAYS.path.pts, over), // where the footpath meets the brook
  SPAN = spot(WAYS.ride.pts, over), // and the bridge on the logging track
  ALONG = { x: SPAN.x + Math.sin(SPAN.yaw) * 1.1, z: SPAN.z + Math.cos(SPAN.yaw) * 1.1 };
const onBridge = (x, z) => {
  const dx = x - ALONG.x,
    dz = z - ALONG.z,
    f = dx * Math.sin(SPAN.yaw) + dz * Math.cos(SPAN.yaw),
    r = dx * Math.cos(SPAN.yaw) - dz * Math.sin(SPAN.yaw);
  return Math.abs(f) < 4.6 && Math.abs(r) < 1.7;
};
// shafts of sun through the crowns: crossed sheets of light along the direction of the sun. One draw call.
function shafts(S) {
  const W = S.G.world,
    Q = rng(303),
    p = [],
    u = [],
    d = S.sky.sun0,
    add = (x, z, r, h) => {
      const y = W.height(x, z) - 0.2,
        X = (d.x / d.y) * h,
        Z = (d.z / d.y) * h,
        a = Q() * 3.14,
        b = 0.5 + Q() * 0.5;
      for (const k of [0, 1.57]) {
        const cx = Math.cos(a + k) * r,
          cz = Math.sin(a + k) * r,
          v = [
            [x - cx, y, z - cz, 0, 0],
            [x + cx, y, z + cz, 1, 0],
            [x + cx * 0.6 + X, y + h, z + cz * 0.6 + Z, 1, 1],
            [x - cx * 0.6 + X, y + h, z - cz * 0.6 + Z, 0, 1],
          ];
        for (const i of [0, 1, 2, 0, 2, 3]) p.push(v[i][0], v[i][1], v[i][2]), u.push(v[i][3], v[i][4], b);
      }
    };
  for (const k in WAYS) {
    const l = WAYS[k].line;
    for (let i = 3; i < l.length - 8; i += k === 'path' ? 3 : 4) if (Q() < 0.75) add(l[i][0] + (Q() - 0.5) * 16, l[i][1] + (Q() - 0.5) * 16, 0.7 + Q() * 1.8, 8 + Q() * 4);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv3', new T.Float32BufferAttribute(u, 3));
  g.computeBoundingSphere();
  const o = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: 'attribute vec3 uv3; varying vec3 u; varying float d; void main(){ u=uv3; vec4 p=modelViewMatrix*vec4(position,1.); d=-p.z; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec3 u; varying float d; void main(){ float a=1.-abs(u.x*2.-1.); a=a*a*(3.-2.*a)*smoothstep(0.,.55,u.y)*smoothstep(1.,.6,u.y); gl_FragColor=vec4(vec3(.085,.075,.045)*a*u.z*smoothstep(1.5,9.,d)*exp(-d*.011),1.); }',
    }),
  );
  o.renderOrder = 5;
  S.stage.g.add(o);
}
function water(S) {
  const W = S.G.world,
    p = [],
    ix = [],
    n = BROOK.length;
  let y = 1e9;
  BROOK.forEach(([x, z], i) => {
    const a = BROOK[Math.max(0, i - 1)],
      b = BROOK[Math.min(n - 1, i + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      cx = (b[1] - a[1]) / l,
      cz = -(b[0] - a[0]) / l;
    y = Math.min(y, W.height(x, z) + 0.42);
    for (const e of [-2.3, 2.3]) p.push(x + cx * e, y, z + cz * e);
    if (i) ix.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const tm = { value: 0 },
    o = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        transparent: true,
        uniforms: { t: tm, sun: { value: S.sky.sun0 } },
        vertexShader: 'varying vec3 w; varying float d; void main(){ w=position; vec4 p=modelViewMatrix*vec4(position,1.); d=-p.z; gl_Position=projectionMatrix*p; }',
        // dark water with the sky in it at a low angle, small waves that run with the brook, and sparks of sun
        fragmentShader: `varying vec3 w; varying float d; uniform float t; uniform vec3 sun;
          float n(vec2 p){ return sin(p.x*3.1+sin(p.y*2.3+t*1.7)*1.3+t*2.)*sin(p.y*3.7-t*2.6+sin(p.x*1.9)); }
          void main(){ vec3 v=normalize(cameraPosition-w); float e=.05; vec2 p=w.xz; float a=n(p),b=n(p*2.3+4.);
          vec3 q=normalize(vec3((n(p+vec2(e,0.))-a)*.5+b*.05,1.,(n(p+vec2(0.,e))-a)*.5+b*.05)); float f=pow(1.-max(0.,dot(q,v)),3.);
          vec3 c=mix(vec3(.022,.027,.018),vec3(.2,.26,.25),f*.75); c+=vec3(6.,5.5,4.4)*pow(max(0.,dot(reflect(-sun,q),v)),180.);
          gl_FragColor=vec4(mix(c,vec3(.3,.36,.29),1.-exp(-d*.0042)),.82+.15*f); }`,
      }),
    );
  S.stage.g.add(o);
  S.stage.moves.push((dt) => ((tm.value += dt), false));
}
function scenery(S) {
  const s = S.stage,
    W = S.G.world,
    Q = rng(88),
    g = new Geo();
  // stones along the brook
  for (let i = 0; i < 110; i++) {
    const p = BROOK[(Q() * BROOK.length) | 0],
      a = Q() * 6.28,
      r = 1.1 + Q() * 1.7,
      x = p[0] + Math.cos(a) * r,
      z = p[1] + Math.sin(a) * r,
      k = 0.12 + Q() * Q() * 0.5;
    if (Math.hypot(x - FORD.x, z - FORD.z) < 3) continue;
    g.at(x, W.height(x, z) + k * 0.2, z, Q() * 6, Q() - 0.5, Q() - 0.5).box(0, 0, 0, k * 1.5, k, k * 1.2, ['#77766c', '#65655c', '#86847a', '#5a6048'][i % 4], 0.6, 0.62);
  }
  // the bridge: logs and planks
  const c = Math.cos(SPAN.yaw),
    n = Math.sin(SPAN.yaw),
    top = Math.max(W.height(ALONG.x + n * 4.4, ALONG.z + c * 4.4), W.height(ALONG.x - n * 4.4, ALONG.z - c * 4.4)) + 0.1;
  S.top = top;
  const B = new Geo();
  for (const e of [-1.2, 1.2]) B.at(ALONG.x + c * e, top - 0.28, ALONG.z - n * e, SPAN.yaw).cyl(0, 0, 0, 0.17, 9.6, '#4e4032', 8, 'z');
  for (let i = -13; i <= 13; i++) B.at(ALONG.x + n * i * 0.34, top - 0.05, ALONG.z + c * i * 0.34, SPAN.yaw + (Q() - 0.5) * 0.05, 0, (Q() - 0.5) * 0.02).box((Q() - 0.5) * 0.14, 0, 0, 3.3, 0.07, 0.3, ['#7d6a4e', '#6c5a42', '#8a7758'][Math.abs(i) % 3]);
  S.span = { up: true, mesh: s.mesh(B), box: s.solid(ALONG.x, top - 0.45, ALONG.z, 3.3, 0.45, 9.2, SPAN.yaw) };
  // cut timber stacked by the logging track, where it is still our wood
  for (const [x, z, y] of [[-752, 640, 0.3], [-672, 590, -0.4]]) {
    const h = W.height(x, z);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) g.at(x + Math.cos(y) * (i - (4 - r) / 2) * 0.46, h + 0.22 + r * 0.4, z - Math.sin(y) * (i - (4 - r) / 2) * 0.46, y).cyl(0, 0, 0, 0.22, 5.4, r % 2 ? '#6a553c' : '#5c4a36', 8, 'z').cyl(0, 0, 0, 0.2, 5.42, '#b39a6c', 8, 'z');
    s.solid(x, h, z, 2.4, 1.2, 5.4, y);
  }
  s.mesh(g);
  fallen(S, GAPS, 41);
  fallen(S, LOW, 43);
  water(S);
  shafts(S);
  S.floor = (x, z) => (S.span.up && onBridge(x, z) ? S.top : -999);
}
// metres from the nearest part of the bridge
const offSpan = (S, p) => {
  const dx = p[0] - ALONG.x,
    dz = p[2] - ALONG.z,
    f = dx * Math.sin(SPAN.yaw) + dz * Math.cos(SPAN.yaw),
    r = dx * Math.cos(SPAN.yaw) - dz * Math.sin(SPAN.yaw);
  return Math.hypot(Math.max(0, Math.abs(f) - 4.6), Math.max(0, Math.abs(r) - 1.65), p[1] - S.top);
};
// The bridge comes down: broken logs in the brook, and he has to walk the bike through.
function breakSpan(S) {
  const s = S.stage,
    g = new Geo(),
    Q = rng(12),
    c = Math.cos(SPAN.yaw),
    n = Math.sin(SPAN.yaw),
    b = S.G.world.height(ALONG.x, ALONG.z);
  S.span.up = false;
  S.span.mesh.visible = false;
  s.drop(S.span.box);
  for (const e of [-1, 1]) for (const k of [-1, 1]) g.at(ALONG.x + c * e * 1.3 + n * k * 2.5, b + 0.62, ALONG.z - n * e * 1.3 + c * k * 2.5, SPAN.yaw + e * k * 0.12, -k * 0.27).cyl(0, 0, 0, 0.17, 4.5, '#3d3227', 8, 'z');
  for (let i = 0; i < 20; i++) {
    const u = (Q() - 0.5) * 9,
      v = (Q() < 0.5 ? -1 : 1) * (0.9 + Q() * 2.6),
      x = ALONG.x + c * v + n * u,
      z = ALONG.z - n * v + c * u;
    g.at(x, S.G.world.height(x, z) + 0.12 + Q() * 0.3, z, Q() * 6, (Q() - 0.5) * 0.9, (Q() - 0.5) * 0.9).box(0, 0, 0, 1 + Q() * 1.8, 0.07, 0.28, ['#5d4e39', '#4a3e2f', '#2b2621'][i % 3]);
  }
  s.mesh(g);
  s.dust(ALONG.x, ALONG.z, 14, 1.1, [0.3, 0.3, 0.27]);
  S.note('bridge down');
}
const NESTS = [
  // on the far bank, to the right of the track, looking back over the bridge
  { at: [SPAN.x + 13, SPAN.z - 24], to: [SPAN.x - 14, SPAN.z + 40] },
];
function guns(S) {
  const s = S.stage,
    g = new Geo(),
    l = [],
    nest = (k) => {
      const [x, z] = k.at,
        yaw = Math.atan2(k.to[0] - x, k.to[1] - z),
        v = S.U.vehicle('nest', x, z, yaw);
      v.d = { ...v.d, range: 96, arc: 0.8 };
      v.crew = S.U.man(x - Math.sin(yaw) * 0.55, z - Math.cos(yaw) * 0.55, { nest: v });
      v.crew.yaw = yaw;
      l.push(v);
      return v;
    },
    man = (x, z, tx, tz, o = {}) => {
      const a = s.man(x, z, { yaw: Math.atan2(tx - x, tz - z) });
      a.rest = 'kneel';
      a.m.dug = 0.75;
      if (o.shot) a.m.shotgun = 1;
      a.idle = (dt, dr) => a.air(dt, dr, 70) || (a.m.pose = a.m.s = 'kneel');
      l.push(a);
    };
  nest(NESTS[0]);
  const X = SPAN.x,
    Z = SPAN.z;
  man(X - 7, Z - 17, X, Z + 30);
  man(X - 13, Z - 26, X, Z + 30);
  man(X + 8, Z - 38, X, Z + 30, { shot: 1 });
  bags(s, X - 9, Z - 15.4, X - 4.6, Z - 14.6, 3, g);
  bags(s, X - 15.5, Z - 24.4, X - 11, Z - 24.8, 3, g);
  boxes(s, [[X + 17, Z - 27, 0.4, 1, 0.45, 0.7, '#5f5b3b'], [X + 17.2, Z - 27, 0.7, 0.9, 0.4, 0.6, '#6e6140', 0.45]], g);
  s.mesh(g);
  S.guns = l;
}
// The map: streets, crosses, and a ring around one block. Drawn here, lies on the ground by the bag.
function chart() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 512;
  const g = c.getContext('2d'),
    Q = rng(9);
  g.fillStyle = '#d8ceb0';
  g.fillRect(0, 0, 768, 512);
  for (let i = 0; i < 500; i++) (g.fillStyle = `rgba(${Q() < 0.5 ? '120,100,60' : '255,250,230'},.05)`), g.fillRect(Q() * 768, Q() * 512, Q() * 90, Q() * 60);
  g.translate(384, 256);
  g.rotate(-0.05);
  g.strokeStyle = '#a7b8b4';
  g.lineWidth = 26;
  g.beginPath();
  g.moveTo(-420, 150);
  g.bezierCurveTo(-200, 60, -60, 230, 420, 120);
  g.stroke();
  let n = 0;
  const at = {};
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 6; i++) {
      const x = -330 + i * 112 + (j % 2) * 14,
        y = -214 + j * 84,
        w = 84 + Q() * 12,
        h = 50 + Q() * 12;
      if (j === 3 && i > 1 && i < 4) continue;
      n++;
      g.fillStyle = '#9a8f76';
      g.fillRect(x, y, w, h);
      g.fillStyle = '#d8ceb0';
      if (Q() < 0.6) g.fillRect(x + w * 0.3, y + h * 0.35, w * 0.4, h * 0.4);
      at[n] = [x + w / 2, y + h / 2];
      g.fillStyle = '#3a352b';
      g.font = '700 15px sans-serif';
      g.fillText(n, x + 5, y + 16);
    }
  g.strokeStyle = '#a3261b';
  g.lineCap = 'round';
  const x = (p, r) => {
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(p[0] - r, p[1] - r);
    g.lineTo(p[0] + r, p[1] + r + 2);
    g.moveTo(p[0] + r, p[1] - r + 1);
    g.lineTo(p[0] - r, p[1] + r);
    g.stroke();
  };
  for (const k of [2, 5, 7, 15, 17, 20]) x(at[k], 9);
  // number nine: ringed twice, with the way in drawn as an arrow
  g.lineWidth = 7;
  for (const r of [0, 7]) {
    g.beginPath();
    g.ellipse(at[9][0], at[9][1], 66 + r, 47 + r * 0.7, 0.1 + r * 0.02, r * 0.3, 6.1 + r * 0.1);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(-370, 206);
  g.quadraticCurveTo(-190, 130, at[9][0] - 30, at[9][1] + 62);
  g.stroke();
  g.beginPath();
  g.moveTo(at[9][0] - 62, at[9][1] + 66);
  g.lineTo(at[9][0] - 28, at[9][1] + 58);
  g.lineTo(at[9][0] - 34, at[9][1] + 92);
  g.stroke();
  g.font = 'italic 700 40px serif';
  g.fillStyle = '#a3261b';
  g.save();
  g.translate(at[9][0] + 84, at[9][1] - 20);
  g.rotate(-0.12);
  g.fillText('05:30', 0, 0);
  g.restore();
  g.font = '700 34px serif';
  g.fillStyle = '#3a352b';
  g.fillText('TARN', 236, 232);
  // folds
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (const a of [192, 384, 576]) (g.fillStyle = 'rgba(70,55,30,.22)'), g.fillRect(a, 0, 3, 512), (g.fillStyle = 'rgba(255,255,240,.25)'), g.fillRect(a + 3, 0, 3, 512);
  g.fillStyle = 'rgba(70,55,30,.2)';
  g.fillRect(0, 256, 768, 3);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// the bag comes off, and what was in it
function drop(S, x, z, yaw, map) {
  const s = S.stage,
    y = s.h(x, z),
    g = new Geo();
  g.at(0, 0.09, 0, 0, 0, 0.1).box(0, 0, 0, 0.4, 0.16, 0.32, '#6d5a3a', 0.9, 0.9).box(0.02, 0.09, 0.04, 0.36, 0.02, 0.3, '#594a30');
  g.at(-0.42, 0.02, 0.16, 0.7, 0, 0).box(0, 0, 0, 0.05, 0.012, 0.8, '#4a3d28');
  s.mesh(g, [x, y, z, yaw]);
  if (!map) return;
  const M = new T.PlaneGeometry(1.26, 0.84, 24, 10),
    p = M.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i),
      b = p.getY(i);
    p.setZ(i, 0.035 * Math.abs(Math.sin((a / 1.26) * 2 * Math.PI)) + 0.012 * Math.sin(b * 9 + a * 4) + (a > 0.5 ? (a - 0.5) * 0.5 : 0));
  }
  M.rotateX(-Math.PI / 2);
  M.computeVertexNormals();
  const m = new T.Mesh(M, new T.MeshLambertMaterial({ map: chart(), side: T.DoubleSide }));
  m.receiveShadow = true;
  m.position.set(x + Math.cos(yaw) * 0.75, s.h(x + Math.cos(yaw) * 0.75, z - Math.sin(yaw) * 0.75) + 0.05, z - Math.sin(yaw) * 0.75);
  m.rotation.y = yaw;
  s.g.add(m);
  return m;
}

// ---- when it is lost ----
// Why, straight to the player, and what to do about it when it happens a second time in the same way.
const WHY = {
  r3: ['You let the rider with the map get home.', 'Bring the bridge down before he gets there. Then he has to walk.'],
  r1: ['You let the first rider get home.', 'He leaves the road in the same places every time. Stay on the road, and be there when he comes out.'],
  r2: ['You let the second rider get home.', 'Fly slowly while his engine is off. He hears you coming.'],
  hunter: ['The hunters took all your drones.', 'Go under the trees at speed, and straight on into their crew.'],
  crew: ['You ran out of drones. Their crew is still up.', 'Go in low, under their tarp. On top of it does nothing.'],
  gap: ['You missed the gap.', 'Line up early, and go under the fallen tree. Not over it, not around it.'],
  high: ['They shot your last drone down above the trees.', 'Stay under the crowns. The soldiers in the glades cannot see you down there.'],
  out: ['You ran out of drones.', 'Stay behind him until you have the shot.'],
};
// o: { at, cam: { on, offset, look } }, places as [x, y, z] or functions. until: when the camera is gone.
function fail(S, id, o = {}) {
  if (S.failing) return;
  S.failing = S.wait = true;
  S.live = false;
  S.marks = [];
  S.goal('');
  const [text, hint] = WHY[id];
  S.fail(id, { text, hint, bang: null, ...o }); // see story/fail.js
}
// What your own drone sees where it lies: the hunter comes down to look at it.
const wreckCam = (S, L) => {
  const A = S.G.threats.air,
    W = S.G.world;
  if (!A.h) return {};
  const h = A.h;
  // thrown on ahead, out of the smoke, onto the footpath, where nothing grows and the hunter can be seen
  let b = null,
    bc = 1e9;
  const P = WAYS.path.line;
  for (let i = 3; i < P.length - 3; i++)
    for (const e of [2, -2]) {
      const [x, z] = P[i],
        a = P[i + e],
        l = Math.hypot(a[0] - x, a[1] - z),
        dx = (a[0] - x) / l,
        dz = (a[1] - z) / l,
        c = Math.abs(Math.hypot(x - L.p[0], z - L.p[2]) - 9) + (GAPS.some((k) => Math.hypot(k.x - x - dx * 2, k.z - z - dz * 2) < 5) ? 9 : 0) + (dx * (x - L.p[0]) + dz * (z - L.p[2]) < 0 ? 6 : 0),
        y = W.height(x, z) + 0.3;
      if (c < bc && c < 40 && W.sees(x, y, z, x + dx * 4.2, y + 1.8, z + dz * 4.2)) (bc = c), (b = [x, y, z, dx, dz]);
    }
  if (!b) return {};
  const [x, y, z, fx, fz] = b,
    from = h.p.slice(),
    v0 = h.v.slice();
  let t = 0;
  // it shoots past, turns, and hangs in front of the lens
  h.led = (h, dt) => {
    t += dt;
    const k = clamp(t / 1.1, 0, 1),
      e = k * k * (3 - 2 * k),
      c = clamp((t - 1.1) / 0.7, 0, 1),
      to = [x + fx * lerp(4.2, 0.9, c * c), y + lerp(1.9, 0.35, c * c), z + fz * lerp(4.2, 0.9, c * c)];
    for (let i = 0; i < 3; i++) {
      const p = lerp(from[i], to[i], e);
      h.v[i] = dt ? (p - h.p[i]) / dt : v0[i];
      h.p[i] = p;
    }
  };
  return { hit: 1.8, cut: 0.05, cam: { on: { x, y, z, yaw: 0 }, offset: [0, 0, 0], fov: 0.8, shake: 0.004, look: () => h.p } };
};
// A camera on a stick at the end of the wood. He rides out of the trees, straight at it, and over it.
const leaving = (S, r) => {
  const W = S.G.world,
    p = r.c.getPointAt(Math.min(0.995, (r.at + 27) / r.len)),
    on = { x: p.x, y: W.height(p.x, p.z), z: p.z };
  return { at: on, hit: 24.6 / Math.max(6, r.sp), cut: 0.05, cam: { on, offset: [0, 0.75, 0], fov: 0.62, shake: 0.01, look: () => [r.v.x, r.v.y + 1, r.v.z], until: () => Math.hypot(r.v.x - on.x, r.v.z - on.z) < 2.4 } };
};
// the hunter flies into what lies across the path
function* into(S, h, k) {
  const A = S.G.threats.air;
  for (let t = 0; t < 1.5 && A.h === h && !h.led; t += 1 / 60) {
    const d = [k.x - h.p[0], k.y + k.h + 0.4 - h.p[1], k.z - h.p[2]],
      l = Math.hypot(...d) || 1;
    if (l < 1.6) break;
    for (let i = 0; i < 3; i++) h.v[i] = (d[i] / l) * 27;
    yield 0;
  }
  if (A.h !== h || h.led) return;
  A.bust();
  S.note('shaken');
}
// Out in the open it has room. It comes the straight way, and it is faster than you.
function pounce(S) {
  const A = S.G.threats.air,
    q = S.G.q;
  if (q.dead) return;
  if (!A.h) {
    const v = Math.max(4, q.speed);
    A.rise(q.p[0] - (q.v[0] / v) * 24, q.p[2] - (q.v[2] / v) * 24);
    A.h.p[1] = q.p[1] + 3;
  }
  const h = A.h,
    d = [0, 1, 2].map((i) => q.p[i] + q.v[i] * 0.05 - h.p[i]),
    l = Math.hypot(...d) || 1,
    w = q.speed + 15;
  h.s = 'ram';
  h.t = 0;
  h.tries = 0;
  for (let i = 0; i < 3; i++) h.v[i] = (d[i] / l) * w;
}
// ---- the chase ----
const joss = (S) => S.mem.alive('lo', 'kroner');
// The next drone comes in behind him, along the way he rides, where it is straight enough to get started. Never closer than the first
// one of this part did: a lost drone must not be a short cut.
function behind(S, r, gap) {
  let D = 0;
  return () => {
    const g = Math.max(D, gap(S.lostNow || 0)),
      a = Math.min(r.at - g, r.len - 90),
      dir = (s) => r.dir(Math.max(1, s));
    let b = a,
      bc = 1e9;
    for (let s = a; s >= a - 20; s -= 4) {
      let k = 0;
      for (const e of [8, 16, 26]) k += Math.abs(wrap(dir(s + e) - dir(s)));
      k += (a - s) * 0.012;
      if (k < bc) (bc = k), (b = s);
    }
    D ||= r.at - b;
    // the way goes on straight back from where it begins
    const pt = (s) => {
        const o = Math.min(0, s),
          w = dir(0), // before the point: it uses V too
          p = r.c.getPointAt(clamp(s / r.len, 0, 1), V);
        return [p.x + Math.sin(w) * o, p.z + Math.cos(w) * o];
      },
      [x, z] = pt(b),
      p = pt(b + 16);
    return { x, z, yaw: Math.atan2(x - p[0], z - p[1]), v: 16, h: 2.3 };
  };
}
// The same place on the road, for a rider who is somewhere between the trunks beside it: what a drone on the road is measured by
const ROAD = (() => {
  const c = new T.CatmullRomCurve3(WAYS.road.line.map((p) => new T.Vector3(p[0], 0, p[1])), false, 'centripetal'),
    at = (p) => spot(WAYS.road.pts, (x, z) => Math.hypot(x - p[0], z - p[1]) < 1.2).s;
  c.arcLengthDivisions = 1500;
  const len = c.getLength(),
    k = [[0, 0]];
  for (const u of DASH.cuts) k.push([u.from, at(u.a)], [u.to, at(u.b)]);
  k.push([k.at(-1)[0] + len - k.at(-1)[1], len]);
  return {
    c,
    len,
    k,
    dir(s) {
      c.getTangentAt(clamp(s / len, 0, 0.9999), V);
      return Math.atan2(V.x, V.z);
    },
    of(s) {
      const i = Math.max(1, k.findIndex((e) => e[0] >= s)),
        [a, b] = k[i - 1],
        [d, e] = k[i];
      return lerp(b, e, clamp((s - a) / (d - a), 0, 1));
    },
  };
})();
const onRoad = (r) => ({
  c: ROAD.c,
  len: ROAD.len,
  dir: ROAD.dir,
  get at() {
    return ROAD.of(r.at);
  },
});
// ---- the gaps on the footpath ----
// Three openings the path goes through, where trees have come down across it. The hunter cannot get through them. Outside them it
// has room, and there it takes you.
const GAPS = [
    { id: 'g1', s: 165, w: 4.2, h: 2.6 },
    { id: 'g2', s: 315, w: 3.4, h: 2.3, posts: 1 },
    { id: 'g3', s: 470, w: 3, h: 2.1 },
  ],
  onPath = (s) => {
    const l = WAYS.path.line;
    let a = 0;
    for (let i = 1; i < l.length; i++) {
      const d = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
      if (a + d >= s) {
        const k = (s - a) / d,
          p = l[Math.max(0, i - 3)],
          q = l[Math.min(l.length - 1, i + 2)];
        return { x: lerp(l[i - 1][0], l[i][0], k), z: lerp(l[i - 1][1], l[i][1], k), yaw: Math.atan2(q[0] - p[0], q[1] - p[1]) };
      }
      a += d;
    }
    return { x: l[l.length - 1][0], z: l[l.length - 1][1], yaw: 0 };
  };
// built on the straightest place near s
for (const g of GAPS) {
  let b = 1e9,
    s0 = g.s;
  for (let s = g.s - 26; s <= g.s + 26; s += 3) {
    const k = Math.abs(wrap(onPath(s - 16).yaw - onPath(s).yaw)) + Math.abs(wrap(onPath(s - 8).yaw - onPath(s).yaw)) + Math.abs(s - g.s) * 0.004;
    if (k < b) (b = k), (s0 = s);
  }
  Object.assign(g, onPath(s0), { s: s0 });
}
// Beside the forest road he rides under trees that lie so low that he has to put his chin on the tank. Nothing that flies behind him at
// his height gets through there.
const LOW = DASH.cuts.flatMap((u, i) =>
  [i ? 11 : (u.to - u.from) * 0.5].map((m, j) => {
    const c = DASH.pts;
    let a = 0,
      n = 1;
    for (; n < c.length - 2; n++) if ((a += Math.hypot(c[n][0] - c[n - 1][0], c[n][1] - c[n - 1][1])) >= u.from + m) break;
    return { id: 'low' + i + j, at: a, x: c[n][0], z: c[n][1], yaw: Math.atan2(c[n + 1][0] - c[n - 1][0], c[n + 1][1] - c[n - 1][1]), w: 3.2, h: 2.1, thick: 1 };
  }),
);
// The two who send the hunters up. They stand on the footpath past the last fallen tree, with the next ones ready in their cases: the
// three gaps are the way to them, and hitting them is what ends it.
const CREW = (() => {
  const s = GAPS[2].s + 46;
  return { s, ...onPath(s) };
})();
// A second one stands in the last gap. It only looks at him, and then it goes: it could have taken him
function* another(S) {
  if (S.m.looked) return;
  S.m.looked = 1;
  const k = GAPS[2],
    y = S.G.world.height(k.x, k.z) + k.h * 0.5,
    a = onPath(k.s - 15),
    b = onPath(k.s - 11),
    f = [k.x - a.x, k.z - a.z];
  yield [() => S.G.q.dead && !S.G.ops.tv.busy, 4];
  S.red.show([k.x, y, k.z]);
  S.shot({ len: 24, min: 3, fov: 0.5, from: (t) => { const e = Math.min(1, t / 14); return [a.x + (b.x - a.x) * e, S.G.world.height(a.x, a.z) + 1.5, a.z + (b.z - a.z) * e]; }, to: () => [k.x, y + 0.1, k.z] });
  S.snd.music('hush');
  S.say('cn.another', { gap: 1.2 });
  S.say('cn.doing', { gap: 0.6 });
  S.say('cn.looking', { gap: 1.6 });
  yield [() => S.said() || !S.view, 14];
  S.red.go([f[0], 9, f[1]]);
  S.say('cn.motor', { gap: 1.4 });
  S.say('cn.name', { gap: 0.7 });
  yield [() => S.said() || !S.view, 14];
  S.view = null;
}
function launchers(S) {
  const s = S.stage,
    { x, z, yaw } = CREW,
    c = Math.cos(yaw),
    n = Math.sin(yaw),
    at = (a, f) => [x + c * a + n * f, z - n * a + c * f],
    y = s.h(x, z),
    box = [[-1.1, 0.5, 0.2, 0.9, 0.42, 0.6, '#59603f'], [-1.1, 0.5, 0.35, 0.8, 0.36, 0.55, '#525a3b', 0.42], [0.95, 0.9, -0.3, 0.9, 0.42, 0.6, '#616845'], [1.2, -0.7, 0.1, 0.5, 0.3, 0.4, '#3b3f36']],
    g = boxes(s, box.map(([a, f, t, ...o]) => [...at(a, f), yaw + t, ...o])),
    [mx, mz] = at(1.35, 0.1);
  // the mast they steer by, and the next drone on its case
  g.at(mx, y + 1.9, mz, yaw).cyl(0, 0, 0, 0.035, 3.8, '#2a2c29', 7).box(0, 1.75, 0, 0.5, 0.05, 0.05, '#2a2c29').box(0, 1.5, 0.06, 0.34, 0.34, 0.06, '#cfcab8');
  const [dx, dz] = at(0.95, 0.9);
  g.at(dx, y + 0.52, dz, yaw + 0.4).box(0, 0, 0, 0.16, 0.1, 0.26, '#23262a').box(0, 0.03, 0, 0.62, 0.025, 0.05, '#17191b').box(0, 0.03, 0, 0.05, 0.025, 0.62, '#17191b');
  // a low tarp over them, open at the two ends the path goes through. From above it takes the blast: he has to go in under it
  const roof = 2.25;
  for (const [a, f] of [[-1.75, -1.9], [1.75, -1.9], [-1.75, 1.9], [1.75, 1.9]]) {
    const [px, pz] = at(a, f);
    g.at(px, y + roof / 2, pz, yaw).cyl(0, 0, 0, 0.045, roof, '#4a3f30', 6);
  }
  for (const e of [-1, 1]) g.at(x + c * e * 0.92, y + roof + 0.17, z - n * e * 0.92, yaw, 0, -e * 0.16).box(0, 0, 0, 1.98, 0.05, 4.2, e < 0 ? '#4d5636' : '#48512f');
  s.solid(x, y + roof - 0.02, z, 3.7, 0.3, 4.2, yaw);
  s.mesh(g);
  S.ops = [[-0.3, 0.9, 'kneel'], [0.45, -0.1, 'call']].map(([a, f, rest]) => {
    const [px, pz] = at(a, f),
      e = s.man(px, pz, { yaw: yaw + Math.PI });
    e.rest = rest;
    return e;
  });
  return { x, y: y + 0.7, z };
}
function fallen(S, list, seed) {
  const W = S.G.world,
    st = S.stage,
    Q = rng(seed),
    bark = ['#5a4a39', '#4d3f31', '#66543f'];
  list.forEach((k, n) => {
    const g = new Geo(), // one each: they stand far apart, and only the near ones are drawn
      c = Math.cos(k.yaw),
      s = Math.sin(k.yaw),
      at = (a, f = 0) => [k.x + c * a + s * f, k.z - s * a + c * f],
      h = W.height(k.x, k.z),
      e = n % 2 ? -1 : 1,
      top = h + k.h + 0.42,
      H = k.w / 2;
    k.y = h;
    // the trunk that lies across: roots up on one side, and rising to where another tree caught it
    let px = -e * (H + 4.4),
      py = top - 0.3;
    for (let i = 0; i < 6; i++) {
      const len = [4.4, 2.6, 2.4, 2.4, 2.6, 3][i],
        t = [0.02, 0.05, 0.1, 0.13, 0.17, 0.24][i] + (Q() - 0.5) * 0.04,
        rr0 = 0.46 - i * 0.055,
        mx = px + (e * len) / 2,
        my = py + (Math.sin(t) * len) / 2 + (i === 0 ? 0.24 : 0.24),
        [x, z] = at(mx, (Q() - 0.5) * 0.12);
      g.at(x, my, z, k.yaw + (Q() - 0.5) * 0.05, 0, t * e).cyl(0, 0, 0, rr0, len + 0.25, i ? ['#c9c2b1', '#d6d0c1', '#bcb4a2'][i % 3] : '#8d8371', 10, 'x');
      for (let j = 0; j < 5; j++) g.at(x + Math.cos(k.yaw) * (Q() - 0.5) * len * 0.9, my, z - Math.sin(k.yaw) * (Q() - 0.5) * len * 0.9, k.yaw, 0, t * e).cyl(0, 0, 0, rr0 + 0.006, 0.05 + Q() * 0.1, '#2c2823', 10, 'x');
      // dead branches, more of them towards the crown
      for (let j = 0; j < 1 + i * 2; j++) {
        const u = mx + (Q() - 0.5) * len,
          [bx, bz] = at(u);
        g.at(bx, my + 0.6 + Q() * 0.5, bz, Q() * 6.28, (Q() - 0.5) * 1.5, (Q() - 0.5) * 1.5).cyl(0, 0, 0, 0.035 + Q() * 0.03, 1.4 + Q() * 1.8, bark[2], 5, 'y');
        // leaves that have not dried yet
        if (i > 2) for (let q = 0; q < 16; q++) g.at(bx + (Q() - 0.5) * 1.9, my + 0.5 + Q() * 1.7, bz + (Q() - 0.5) * 1.9, Q() * 6.28, Q() * 3, Q() * 3).box(0, 0, 0, 0.2 + Q() * 0.16, 0.012, 0.16 + Q() * 0.1, ['#5d7030', '#70803a', '#8a8a3e', '#4b5f2a'][(Q() * 4) | 0]);
      }
      px += e * len;
      py += Math.sin(t) * len;
    }
    st.solid(k.x, top - 0.4, k.z, 16, 0.85, 0.85, k.yaw);
    // its own crown came down with it: closed above the trunk too
    if (k.thick) {
      st.solid(k.x, top, k.z, 9, 2.1, 1.1, k.yaw);
      for (let i = 0; i < 60; i++) {
        const [bx, bz] = at((Q() - 0.5) * 9.4, (Q() - 0.5) * 1.7),
          y = top + 0.3 + Q() * 1.7;
        g.at(bx, y, bz, Q() * 6.28, (Q() - 0.5) * 1.9, (Q() - 0.5) * 1.9).box(0, 0, 0, 0.05 + Q() * 0.05, 1 + Q() * 1.4, 0.05, bark[i % 3]);
        for (let q = 0; q < 9; q++) g.at(bx + (Q() - 0.5) * 1.4, y + (Q() - 0.5) * 1.2, bz + (Q() - 0.5) * 1.2, Q() * 6.28, Q() * 3, Q() * 3).box(0, 0, 0, 0.2 + Q() * 0.18, 0.012, 0.16 + Q() * 0.12, ['#5d7030', '#66783a', '#7d7a3e', '#43552a'][(Q() * 4) | 0]);
      }
    }
    // what holds it up on each side: a standing trunk, and the root plate
    for (const d of [-1, 1]) {
      const [x, z] = at(d * (H + 0.36), 0.1),
        tall = d === e || k.posts;
      // a living tree with a little lean, or a broken one
      if (tall) for (let i = 0; i < 4; i++) g.at(x + Math.cos(k.yaw) * d * i * i * 0.05, h + 1.1 + i * 2.5, z - Math.sin(k.yaw) * d * i * i * 0.05, Q() * 3, 0, -d * Math.cos(k.yaw) * i * 0.03).cyl(0, 0, 0, 0.33 - i * 0.045, 2.7, bark[1], 10, 'y');
      else {
        g.at(x, h + k.h / 2 - 0.1, z, Q() * 3, 0.05, 0.04).cyl(0, 0, 0, 0.36, k.h + 0.5, bark[1], 10, 'y');
        for (let i = 0; i < 7; i++) g.at(x + (Q() - 0.5) * 0.4, h + k.h + 0.5 + Q() * 0.3, z + (Q() - 0.5) * 0.4, Q() * 3, (Q() - 0.5) * 0.3, (Q() - 0.5) * 0.3).box(0, 0, 0, 0.09, 0.8, 0.07, '#a58a5e');
      }
      st.solid(x, h - 0.5, z, 0.6, k.h + 1, 0.6, k.yaw);
      // branches and brush: closed to the sides
      for (let i = 0; i < 34; i++) {
        const a = d * (H + 0.7 + Q() * 5.4),
          [bx, bz] = at(a, (Q() - 0.5) * 2.2),
          y = W.height(bx, bz);
        g.at(bx, y + 0.2 + Q() * (k.h - 0.3), bz, Q() * 6.28, (Q() - 0.5) * 1.9, (Q() - 0.5) * 1.9).box(0, 0, 0, 0.05 + Q() * 0.09, 1.2 + Q() * 2.6, 0.05 + Q() * 0.08, bark[i % 3]);
        for (let q = 0; q < 7; q++) g.at(bx + (Q() - 0.5) * 1.3, y + 0.2 + Q() * (k.h - 0.2), bz + (Q() - 0.5) * 1.3, Q() * 6.28, Q() * 3, Q() * 3).box(0, 0, 0, 0.18 + Q() * 0.16, 0.012, 0.15 + Q() * 0.1, ['#5d7030', '#66783a', '#7d7a3e', '#43552a'][(Q() * 4) | 0]);
      }
      const [mx, mz] = at(d * (H + 3.6));
      st.solid(mx, h - 0.5, mz, 5.4, k.h + 0.6, 1.4, k.yaw);
    }
    // the root plate, stood on edge, with earth still in it
    const [rx, rz] = at(-e * (H + 4.7));
    for (let i = 0; i < 46; i++) {
      const w = Q() * 6.28,
        o = Math.sqrt(Q()) * 1.35;
      g.at(rx + Math.sin(k.yaw) * Math.cos(w) * o + (Q() - 0.5) * 0.3, h + 1.5 + Math.sin(w) * o, rz + Math.cos(k.yaw) * Math.cos(w) * o + (Q() - 0.5) * 0.3, Q() * 6, Q() * 3, Q() * 3).box(0, 0, 0, i % 3 ? 0.5 : 1.2, i % 3 ? 0.36 : 0.07, i % 3 ? 0.44 : 0.07, ['#6a5338', '#3d3125', '#4a3b2b'][i % 3], 0.6, 0.6);
    }
    S.logs.push([st.mesh(g), k.x, k.z]);
  });
}
// He is on his way to pass outside the opening. The hunter has seen it before he has: it comes down in front of him, and is there just
// after the line. If he turns back in time and gets through, it is the hunter that meets the birch.
function dive(S, row, dt) {
  const A = S.G.threats.air,
    q = S.G.q,
    g = row.next;
  if (q.dead || (!g && !row.doom)) return void (S.dive = null);
  let D = S.dive;
  const k = row.doom ? row.doom.gap : g,
    [a, u, f] = row.at(k, q.p),
    v = q.v[0] * k.fx + q.v[2] * k.fz,
    t = f < 0 ? -f / Math.max(v, 1) : 0,
    s = q.v[0] * k.rx + q.v[2] * k.rz,
    out = Math.max(Math.abs(a + s * t) - k.w / 2, Math.abs(u + q.v[1] * t) - k.h / 2);
  if (!D) {
    if (!row.doom && !(v > 3 && t < 0.75 && out > 0.7 + t)) return;
    // from ahead and above, on the open side
    const e = Math.sign(a + s * t) || 1,
      l = Math.max(3, Math.hypot(q.v[0], q.v[2])),
      dx = q.v[0] / l,
      dz = q.v[2] / l,
      n = l * 0.7 + 13;
    if (!A.h) A.rise(q.p[0], q.p[2]);
    const h = A.h;
    h.p = [q.p[0] + dx * n + k.rx * e * 5, q.p[1] + 6.5, q.p[2] + dz * n + k.rz * e * 5];
    h.v = [0, 0, 0];
    D = S.dive = { t: 0, left: Math.max(0.42, t + 0.22), h };
    h.led = (h, dt) => {
      if (!dt) return;
      D.left -= dt;
      const w = Math.min(1, dt / Math.max(dt, D.left));
      for (let i = 0; i < 3; i++) {
        const p = h.p[i] + (q.p[i] + q.v[i] * Math.max(0, D.left) - h.p[i]) * w;
        h.v[i] = (p - h.p[i]) / dt;
        h.p[i] = p;
      }
    };
    S.note('dive');
    S.G.snd.whoosh?.(0, 0.6);
  }
  if (row.doom) {
    if (D.left > 0) return;
    if (S.G.threats.L.never) return void (A.bust(), (S.dive = null)); // the setting says that nothing hits
    const T = S.G.threats;
    D.h.led = () => {}; // it gets away from it
    T.stat.hits++;
    T.stat.ram = (T.stat.ram || 0) + 1;
    S.note('taken');
    S.G.bus.emit('hurt', { part: 'frame', fatal: true, kind: 'hunter' });
    S.G.lose('shot');
    S.dive = null;
  } else if (D.left < t + 0.2) {
    D.left = t + 0.2;
    // he has found the opening after all
    if (out < 0.1 && t < 0.25) (D.h.led = null), (S.dive = null), S.go(into(S, D.h, { ...k, y: k.y - k.h / 2 }), true);
  }
}
// from now until he is stopped or gone. o.say: { close, half, edge, stop, gone }
function* chase(S, r, o) {
  const G = S.G;
  S.r = r;
  S.live = true;
  S.lostNow = 0;
  S.launch = o.launch;
  S.G.obj = [['Stop him before the edge of the wood', () => (r.sit ? '' : Math.round(r.left) + ' m')]];
  const end = WAYS[o.way].line.at(-15);
  S.mark({ u: r.v, up: 2.2, label: 'Rider ' + r.n }, () => r.left < 330 && { x: end[0], y: G.world.height(...end) + 5, z: end[1], label: 'Edge of the wood', side: 1 });
  let lost = G.lost,
    edge = false,
    hint = false,
    mid = false;
  while (true) {
    yield 0;
    if (G.lost && G.lost !== lost) {
      S.lostNow++;
      if (!r.down && !r.cuts && !hint && S.lostNow > 1 && S.m.told < 1) (hint = true), (S.m.told = 1), S.say('uc.back', { old: 5 });
    }
    lost = G.lost;
    if (r.down) {
      S.r = null;
      S.live = false;
      S.wait = true; // no more drones until the next part
      S.m.stop++;
      S.m.wreck = [r.v.x, r.v.z, r.v.yaw];
      S.note('stopped ' + r.n);
      return true;
    }
    if (!edge && r.left < 215) (edge = true), S.say('uc.edge' + r.n, { old: 4 }), S.snd.music('rise');
    if (!mid && o.mid && r.at > o.mid[0]) (mid = true), o.mid[1]();
    if (S.failing) yield () => false;
    if (r.left <= 0) {
      S.note('away ' + r.n);
      fail(S, 'r' + r.n, leaving(S, r));
      yield () => false;
    }
  }
}
// every part starts with the same number of drones, whatever happened before
function stock(S, n) {
  const G = S.G;
  G.left = S.stock = n + (level(S) < 0.9 ? 2 : 0);
}
// a drone that is still in the air at the far end of the wood is no use: the next one takes over where it is needed
function relay(S) {
  const G = S.G;
  if (S.fresh || G.q.dead || G.lost || G.flown < 1) return;
  G.left++;
  G.obsOn = false;
  G.vidHit = 1;
  G.spawn();
  S.note('relay');
}
export const CANOPY = {
  id: 'kroner',
  pulse: { road: 'weak', bridge: 'weak' }, // leaves in the way. Off while you look for the one who sits still, and while you are hunted
  gaps: GAPS,
  crew: CREW,
  clips: WOOD({ onPath, GAPS, CREW, SPAN, NEST: NESTS[0].at }),
  name: 'Under the Canopy',
  line: 'Three motorcycles in the woods, and something hunting you.',
  trees: [0.8, 0.85], // the most trees in view of any mission
  brief: 'Day twelve, midday. Three motorcycles have been behind us since before the fog. They have drawn everything they saw, and now they are going home through the woods in the southwest. They do not shoot. They must not get out with what they know. Not one of them.',
  base: { x: -690, z: 800, yaw: 0 },
  range: 70,
  hit: 0.8,
  grain: 0.6,
  tilt: 24,
  start: () => ({ stop: 0, wreck: null, told: 0 }),
  build(S) {
    S.red = new RedLight(S);
    S.G.base = this.base;
    S.sky.start(NOON, F.wood);
    S.snd.ambience({ birds: 0.35, wind: 0.35, muffle: 0.25 });
    S.r = null;
    S.logs = [];
    S.guns = [];
    S.fresh = true; // the part starts with a new drone anyway
    S.hunted = false;
    S.row = S.dive = null;
    S.G.world.veg.bare?.value.set(0, 0, -9);
    S.failing = S.live = S.warned = false;
    S.wait = false;
    S.lostNow = 0;
    scenery(S);
    S.watch = new Watch(S, POSTS, HIGH);
    S.watch.seen = () => {
      if (S.heights) return;
      S.heights = 1;
      // there is no time to let her finish what she was saying
      S.G.ops.radio.clear();
      S.talk = 0;
      S.say('uc.high', { now: 1 });
    };
    S.warn = (W) => S.watch.warn(W);
  },
  // what is at stake: how much of the wood he has left, and for a moment your own drone
  stake(S) {
    const r = S.r,
      q = S.G.q;
    if (r && r.sit && !r.down && r.n === 2) return { name: 'He hears you', hold: 1 - S.heard, trend: q.speed > 8.5 ? -1 : 0, near: 'Slow down', left: null };
    if (r && !r.down && !r.sit) {
      const d = Math.hypot(q.p[0] - r.v.x, q.p[2] - r.v.z);
      S.gain = lerp(S.gain ?? 0, q.dead ? -6 : clamp((S.dw ?? d) - d, -0.6, 0.6) * 60, 0.05);
      S.dw = d;
      return { name: 'Rider ' + r.n + ' of 3', hold: clamp(r.left / r.len, 0, 1), trend: clamp((S.gain - 3) / 9, -1, 1), near: Math.round(r.left) + ' m to the edge', left: r.left / Math.max(9, r.sp) };
    }
    const h = S.G.threats.air.h;
    if (h && S.hunted && !q.dead) return { name: 'The drone', hold: clamp(h.d / 60, 0, 1), trend: h.s === 'ram' ? -1 : 0, near: 'Hunter, ' + Math.round(Math.min(999, h.d)) + ' m', left: null };
    return null;
  },
  tick(S, dt) {
    const eye = S.G.cam.position;
    for (const [m, x, z] of S.logs) m.visible = Math.hypot(x - eye.x, z - eye.z) < 170; // further away the woods and the haze have them
    S.fresh = false;
    const L = S.G.lost;
    if (S.stock && !S.G.q.dead && !L) (S.G.left = S.stock - 1), (S.stock = 0); // one of them is in the air
    if (L && !L.seen) {
      L.seen = true;
      L.high = S.watch.took(L);
      const V = S.G.ops.tv.V; // the card, see strike.js
      if (L.high && V && V.L === L) V.sub = (L.why === 'shot' ? '' : 'HIT ') + 'ABOVE THE TREES';
      if (L.high && S.heights === 1) (S.heights = 2), S.say('uc.crowns', { old: 5 });
    }
    if (S.failing) S.watch.quiet();
    else S.watch.update(dt);
    if (L || S.watch.over) S.place(''); // the title does not lie over a picture from somewhere else
    if (S.row && S.hunted && !S.failing) dive(S, S.row, dt);
    if (S.hunted && !S.G.q.dead) {
      const A = S.G.threats.air;
      A.pace = Math.max(A.pace || 0, 19); // it does not wait for you
      // hang around in front of a gap, and it has you
      S.slow = S.G.q.speed < 9 && S.G.flown > 3 ? (S.slow || 0) + dt : 0;
      if (S.slow > 1.6 && !S.dive) pounce(S);
    }
    if (L && L.boom && !L.span && S.span) {
      L.span = 1;
      if (S.span.up && offSpan(S, L.p) < 1.9) breakSpan(S), S.say('uc.bridge', { old: 4 });
    }
    // the last drone is gone, and it did not stop him
    if (S.live && !S.failing && S.G.left <= 0 && L && L.t > 1.1 && !(S.r && S.r.down)) {
      const r = S.r;
      if (L.high) fail(S, 'high', { at: { x: L.p[0], y: L.p[1], z: L.p[2] } });
      else if (S.hunted && L.why === 'shot') fail(S, 'hunter', wreckCam(S, L));
      else fail(S, S.hunted ? 'crew' : 'out', { at: r ? r.v : { x: L.p[0], y: L.p[1], z: L.p[2] } });
    }
    // leaves in the air, so that you can feel how fast you fly
    const q = S.G.q;
    if (q.dead || (S.leaf = (S.leaf || 0) - dt * (1 + q.speed * 0.1)) > 0) return;
    S.leaf = 0.16;
    const f = S.G.cam.matrixWorld.elements,
      r = rr(6, 20),
      a = Math.atan2(-f[8], -f[10]) + rr(-0.7, 0.7),
      x = q.p[0] + Math.sin(a) * r,
      z = q.p[2] + Math.cos(a) * r,
      c = R() < 0.6 ? [0.3, 0.34, 0.12] : [0.5, 0.42, 0.18];
    S.G.fx.emit(x, S.G.world.base(x, z) + rr(1, 6), z, rr(-0.6, 0.6), rr(-0.9, -0.3), rr(-0.6, 0.6), 0.05, 0.05, rr(2, 3.5), c, c, 0.9, { drag: 0.4, wind: 0.5, fade: 0.1 });
  },
  beats: [
    {
      id: 'road',
      name: 'the forest road',
      cp: true,
      drones: 3,
      set(S) {
        S.first = new Rider(S, 1, DASH, { at: 66, sp: 12, top: 15.9, swerve: 3.4, brakes: 0.7, rest: [0.1, 0.3], warn: 0.3, cuts: DASH.cuts });
      },
      *run(S) {
        S.wait = false;
        stock(S, 3);
        const r = S.first;
        S.told = false;
        S.snd.music('pulse');
        S.place('Under the Canopy', 'Day twelve, 12:20. The woods behind our own line.');
        S.go(
          (function* () {
            yield 0.4;
            if (!S.told) S.say('uc.there'), S.say('uc.hear'), S.say('uc.three'); // or the clip has it
            yield S.said;
            yield 1.5;
            S.say('uc.shoot', { old: 6 });
            S.say('uc.draw', { old: 9 });
            S.say('uc.none', { old: 12 });
          })(),
        );
        // what Odell sees of it. The second time she has understood it
        S.go(
          (function* () {
            for (const [i, l] of [[0, 'uc.off'], [1, 'uc.on']]) {
              yield () => r.at > r.cuts[i][i ? 'to' : 'from'] + 2 || r.down;
              if (r.down) return;
              S.note(l);
              S.say(l, { now: 1 });
            }
          })(),
        );
        const p = onRoad(r);
        yield* chase(S, r, { way: 'road', launch: behind(S, p, () => 50) });
        S.marks = [];
        S.goal('');
        S.snd.music('low');
        yield 1.1;
        S.say('uc.stop1', { now: 1 });
        yield S.said;
        return 'still';
      },
    },
    {
      id: 'still',
      name: 'the one who sits still',
      cp: true,
      drones: 3,
      set(S) {
        S.sky.now = { ...S.sky.now, ...F.quiet };
      },
      *run(S) {
        S.wait = false;
        stock(S, 3);
        const G = S.G,
          at = 178;
        S.snd.music('hush');
        S.snd.ambience({ birds: 1, wind: 0.2 });
        S.sky.to(F.quiet, 5);
        const r = new Rider(S, 2, WAYS.path, { at, sp: 0, sit: true, off: true, top: 13.2, grip: 9.5, swerve: 1.5, brakes: 0.65, rest: [0.7, 1.1], warn: 0.38, hop: FORD.s - 2.6 });
        S.r = r;
        S.live = true;
        r.m.back = 0.6;
        const slow = behind(S, r, () => 150);
        S.launch = () => ({ ...slow(), v: r.sit ? 11 : 16 });
        S.heard = 0;
        S.G.obj = [['Find him without being heard. Fly slowly', () => (S.heard > 0.99 ? '' : 'he hears you: ' + Math.round(S.heard * 100) + ' %')]];
        relay(S);
        const o = { x: r.v.x + 9, z: r.v.z + 6 };
        S.mark(() => (Math.hypot(G.q.p[0] - r.v.x, G.q.p[2] - r.v.z) < 46 && !G.q.dead ? { u: r.v, up: 2, label: '' } : { x: o.x, y: G.world.height(o.x, o.z) + 2, z: o.z, r: 22, label: 'His engine stopped here', t: S.t % 2 }));
        // the hot engine
        S.go(
          (function* () {
            for (let g = 0.5; r.sit; g += 0.05) {
              S.snd.clank(r.v.x, r.v.y + 0.5, r.v.z, 0.16);
              yield g;
            }
          })(),
        );
        S.say('uc.still');
        S.say(joss(S) ? 'uc.ticks' : 'uc.ticks.o');
        const T0 = S.t;
        // He listens. Speed is noise, and it carries: under 8 m/s he hears nothing, at 15 he knows within two seconds.
        while (r.sit) {
          yield 0;
          if (r.down) break;
          const d = Math.hypot(G.q.p[0] - r.v.x, G.q.p[2] - r.v.z),
            n = G.q.dead ? 0 : clamp((G.q.speed - 8) / 9, 0, 1.4) * clamp((120 - d) / 45, 0, 1);
          S.heard = clamp(S.heard + (n * (level(S) < 0.9 ? 0.4 : 0.75) - (n ? 0 : 0.04)) * (1 / 60), 0, 1);
          r.m.back = clamp(S.heard * 2, 0, 1);
          if (S.heard > 0.3 && !S.warned) (S.warned = true), S.say('uc.slow', { now: 1 });
          if (S.heard >= 1 || S.t - T0 > 46 || (G.lost && G.lost.boom && Math.hypot(G.lost.p[0] - r.v.x, G.lost.p[2] - r.v.z) < 60)) {
            r.sit = false;
            r.v.off = false;
            r.sp = 2;
            r.cool = 1.2;
            S.note('starts');
          }
        }
        if (!r.down) {
          S.say(S.t - T0 > 45 ? 'uc.himself' : 'uc.starts', { now: 1 });
          S.snd.music('pulse');
          S.snd.ambience({ birds: 0.2 });
          S.sky.to(F.wood, 6);
        }
        // on Low a new drone comes in closer, and farther behind for each one that is lost
        yield* chase(S, r, { way: 'path', launch: low(S) ? behind(S, r, (n) => (n ? 40 + 9 * Math.min(4, n) : 34)) : S.launch, mid: [FORD.s - 72, () => S.say('uc.brook', { old: 3 })] });
        S.marks = [];
        S.goal('');
        S.snd.music('low');
        yield 1.1;
        S.say('uc.stop2', { now: 1 });
        yield S.said;
        return 'hunter';
      },
    },
    {
      id: 'hunter',
      name: 'the hunter',
      cp: true,
      drones: 2,
      set(S) {
        S.sky.now = { ...S.sky.now, ...F.hunted };
        S.crew = launchers(S);
      },
      *run(S) {
        S.wait = false;
        stock(S, 2);
        S.crew ||= launchers(S);
        const G = S.G,
          A = G.threats.air,
          W = G.world,
          L = WAYS.path.line;
        S.snd.music('tense');
        S.snd.ambience({ birds: 0, wind: 0.6 });
        S.sky.to(F.hunted, 4);
        S.goal('');
        S.shook = 0;
        // Every drone starts here and has all three gaps before it. A gap is not a checkpoint
        const RUN = GAPS[0].s - 126; // from here the first gap is right ahead and in the open. Closer in, the path bends away from it
        // Whoever has been through all three starts in front of the last one: what is left is the crew
        S.launch = () => {
          const at = S.shook > 2 ? GAPS[2].s - 62 : RUN,
            l = onPath(at),
            m = onPath(at + 18);
          return { x: l.x, z: l.z, yaw: Math.atan2(l.x - m.x, l.z - m.z), v: 14, h: 2.2 };
        };
        relay(S);
        yield () => G.flown > 0.8 && !G.q.dead;
        S.say('uc.up');
        S.live = S.hunted = true;
        G.obj = [[{ toString: () => (S.shook < 3 ? 'Get through to their launch crew' : 'Hit the launch crew') }, () => (S.shook < 3 ? `<br>Gaps ${S.shook} of 3. It cannot follow` : '')]];
        let won = false;
        S.stage.prop({
          name: 'Launch crew',
          x: S.crew.x,
          y: S.crew.y,
          z: S.crew.z,
          r: 1.6, // under the tarp, not on it
          hit() {
            won = true;
            S.live = false;
            S.note('crew');
            for (const e of S.ops) if (e.alive) (e.m.alive = false), (e.m.by = 'drone');
            if (A.h && !A.h.led) A.bust(); // nobody steers it any more
          },
        });
        S.mark(() => !won && { x: S.crew.x, y: S.crew.y + 2.9, z: S.crew.z, label: 'Launch crew', side: S.shook < 3 ? 1 : 0 });
        const row = (S.row = S.gaps(
          GAPS.map((k) => ({ id: k.id, x: k.x, y: k.y + k.h / 2, z: k.z, yaw: k.yaw + Math.PI, w: k.w, h: k.h, name: 'Gap' })),
          { line: '', deny: { by: () => {} }, miss: (g, L) => fail(S, 'gap', { ...wreckCam(S, L), say: 'uc.around' }) },
        ));
        let died = 0,
          told = 0,
          best = 0;
        S.go(
          (function* () {
            while (S.shook < 3) {
              yield () => row.passed !== S.shook;
              if (row.passed < S.shook) {
                S.shook = 0; // the drone is gone: from the start again
                continue;
              }
              const k = GAPS[S.shook++];
              S.note('gap ' + k.id);
              S.snd.whoosh?.(0, 0.5);
              // the one behind you does not get through
              const h = A.h;
              if (h && h.d < 60 && !h.led) S.go(into(S, h, k), true);
              if (S.shook <= best) continue;
              best = S.shook;
              if (S.shook === 1) S.say('uc.wide', { old: 3 }), S.say('uc.crew', { old: 8 });
              if (S.shook === 2) S.say('uc.last', { old: 3 });
              if (S.shook === 3) S.say('uc.crew2', { now: 1 });
            }
          })(),
        );
        const start = (n, e) => {
          const q = G.q,
            f = q.rotate(0, 0, -1, []),
            l = Math.hypot(f[0], f[2]) || 1;
          A.rise(clamp(q.p[0] - (f[0] / l) * n - (f[2] / l) * e, -860, -500), clamp(q.p[2] - (f[2] / l) * n + (f[0] / l) * e, 230, 770));
          S.note('hunter');
        };
        G.threats.air.pace = 20;
        while (!won) {
          yield () => won || (!G.q.dead && G.flown > 1.4 && !S.side); // not while he is shown the first gap
          if (won) break;
          // the first comes up beside you, so that you see it. The others from behind
          if (!A.h) start(...(told ? [44, died % 2 ? 14 : -14] : [-34, 22]));
          if (!told) (told = 1), S.say(['uc.barn', 'uc.gap']);
          yield () => won || G.q.dead || !A.h;
          if (S.failing) yield () => false;
          if (G.q.dead) {
            if (++died === 1 && G.lost.why === 'shot') S.say('uc.behind', { old: 4 });
            yield () => won || !G.q.dead;
          } else yield 1.1;
        }
        S.hunted = S.live = false;
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.snd.music('low');
        yield 1.2;
        yield* another(S);
        S.say('uc.shaken', { now: 1 });
        yield S.said;
        return 'bridge';
      },
    },
    {
      id: 'bridge',
      name: 'the brook',
      cp: true,
      drones: 3,
      set(S) {
        guns(S);
      },
      *run(S) {
        S.wait = false;
        stock(S, 3);
        const G = S.G;
        if (!S.guns.length) guns(S);
        S.sky.to(F.wood, 5);
        S.snd.ambience({ birds: 0.1, wind: 0.4 });
        S.snd.music('pulse');
        const r = new Rider(S, 3, WAYS.ride, { at: 60, sp: 0, sit: true, off: true, top: 16.5, grip: 10.5, swerve: 2.6, brakes: 0.6, rest: [0.6, 1], warn: 0.34, floor: S.floor });
        // He has not started yet. There is time to choose: the bridge, the gun, or a place on the other side.
        const early = behind({ lostNow: 0 }, { ...r, at: 168, len: r.len, c: r.c, dir: (s) => r.dir(s) }, () => 0),
          late = behind(S, r, () => (low(S) ? 58 : 108)); // as far from him as the first one was, closer on Low
        S.launch = () => (r.sit ? early() : late());
        S.r = r;
        S.live = true;
        const T0 = S.t,
          WAIT = 17;
        S.G.obj = [['Stop him at the bridge', () => (r.sit ? 'in ' + Math.max(0, Math.ceil(WAIT - S.t + T0)) + ' s' : '')]];
        S.mark(() => S.span.up && { x: ALONG.x, y: S.top + 1.6, z: ALONG.z, label: 'The bridge' });
        relay(S);
        S.say('uc.third');
        S.say('uc.friends');
        S.say('uc.round', { old: 14 });
        yield [() => r.down || (!G.q.dead && Math.hypot(G.q.p[0] - r.v.x, G.q.p[2] - r.v.z) < 45), WAIT]; // he does not sit and wait for you
        r.sit = false;
        r.v.off = false;
        S.note('starts');
        S.say('uc.coming', { old: 4 });
        yield* chase(S, r, { way: 'ride', launch: S.launch, mid: [SPAN.s + 78, () => S.say('uc.alone', { old: 4 })] });
        S.marks = [];
        S.goal('');
        S.wait = true;
        S.snd.music('hush');
        yield 1.6;
        S.say('uc.stop3', { now: 1 });
        yield S.said;
        return 'map';
      },
    },
    {
      id: 'map',
      name: 'the map',
      *run(S) {
        S.wait = false;
        const G = S.G,
          s = S.stage;
        S.wait = true;
        S.hush = true;
        S.marks = [];
        S.goal('');
        if (G.threats.air.h) G.threats.air.leave(false);
        // on the track beside him, where nothing grows, in a spot of sun
        const w = S.m.wreck || [-700, 560, 0],
          l = WAYS.ride.line,
          o = l.reduce((a, b) => (Math.abs(Math.hypot(b[0] - w[0], b[1] - w[1]) - 3.2) < Math.abs(Math.hypot(a[0] - w[0], a[1] - w[1]) - 3.2) ? b : a)),
          x = o[0],
          z = o[1],
          m = drop(S, x, z, 0.35, true),
          p = m.position;
        G.world.veg.bare?.value.set(p.x, p.z, 1.9);
        S.snd.ambience({ birds: 0.8, wind: 0.3 });
        const e = (t, a, b) => {
          const k = clamp((t - a) / (b - a), 0, 1);
          return k * k * (3 - 2 * k);
        };
        const end = S.shot({
          len: 34,
          min: 13, // the sticks are still moving after the chase, and this is what it was all for
          fov: 0.5,
          from: (t) => {
            const k = e(t, 0.5, 10),
              h = lerp(2.7, 1.32, k),
              b = 0.35 + lerp(1.2, 0, k);
            return [p.x + Math.sin(b) * lerp(3, 0.42, k), p.y + h, p.z + Math.cos(b) * lerp(3, 0.42, k)];
          },
          to: (t) => {
            const k = e(t, 11, 15),
              c = Math.cos(0.35),
              n = Math.sin(0.35),
              u = lerp(0, -0.22, k),
              v = lerp(0, -0.12, k);
            return [p.x + c * u + n * v, p.y, p.z - n * u + c * v];
          },
        });
        yield 1.4;
        S.say('uc.what', { gap: 1 });
        S.say('uc.map', { gap: 1.4 });
        S.say('uc.tarn', { gap: 0.6 });
        yield S.said;
        S.say('uc.ring', { gap: 0.7 });
        S.say('uc.which', { gap: 1.1 });
        S.say('uc.nine', { gap: 1.8 });
        S.say('uc.sleep', { gap: 1.6 });
        S.say('uc.stopthem', { gap: 1.2 });
        yield [() => S.said() || end(), 40];
        yield 1.2;
        S.over = true;
      },
    },
  ],
  skip(S, id) {
    S.m.stop = { still: 1, hunter: 2, bridge: 2, map: 3 }[id] || 0;
  },
  // for the missions after this one. canopy: riders stopped (always all three when the mission is done). drones: how many it took
  finish(S, D) {
    D.facts.canopy = 3;
    D.facts.canopyDrones = S.G.sent;
  },
  report(S) {
    return {
      text: 'All three were stopped. Nobody got home with what they had drawn.',
      top: [['The first had drawn our gun positions'], ['The second had seen how you fly'], ['The third had a map of Tarn in his bag']],
    };
  },
};
