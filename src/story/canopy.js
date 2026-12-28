// 3. Under the Canopy. Midday in the woods, four to five minutes. The script is in docs/campaign.md. What people say is in lines.js
// (uc.). The ways and the brook are part of the map, see woodway.js. The id is older than the English text, saved games use it.
import * as T from 'three';
import { clamp, lerp, rng, Geo } from '../util.js';
import { TYPES } from '../units.js';
import { WAYS, BROOK, near } from '../woodway.js';
import { Driver, rr, R } from './stage.js';
import { bags, boxes } from './sets.js';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  EDGE = 45, // the ways go on for this many metres after the last trees
  E = new T.Euler(),
  V = new T.Vector3();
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
  make(h) {
    const c = '#4f5638',
      k = '#191817',
      m = '#6c6b64',
      s = '#2a2623';
    for (const z of [0.72, -0.68]) {
      h.at(0, 0.34, z);
      // tyre as a ring, spokes so that you see through it, a hub
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.2832;
        h.at(0, 0.34 + Math.cos(a) * 0.29, z + Math.sin(a) * 0.29, 0, a).box(0, 0, 0, z > 0 ? 0.085 : 0.12, 0.09, 0.15, k);
      }
      for (let i = 0; i < 4; i++) h.at(0, 0.34, z, 0, i * 0.785).box(0, 0, 0, 0.012, 0.5, 0.012, m);
      h.at(0, 0.34, z).cyl(0, 0, 0, 0.06, 0.16, m, 8, 'x').cyl(z > 0 ? -0.075 : 0.075, 0, 0, 0.12, 0.008, '#8d8b83', 10, 'x');
    }
    h.at(0, 0, 0);
    // fork, frame, engine
    for (const x of [-0.09, 0.09]) h.at(x, 0.72, 0.555, 0, -0.42).box(0, 0, 0, 0.045, 0.92, 0.05, x < 0 ? '#8d8b83' : '#7d7b74');
    h.at(0, 0.74, 0.7, 0, -0.12).box(0, 0, 0, 0.13, 0.03, 0.5, c); // front mudguard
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
    // bars, lamp, plate
    h.at(0, 1.1, 0.4).box(0, 0, 0, 0.74, 0.03, 0.03, k).box(-0.33, 0, -0.03, 0.12, 0.045, 0.05, s).box(0.33, 0, -0.03, 0.12, 0.045, 0.05, s);
    h.at(0, 0.98, 0.52, 0, -0.3).box(0, 0, 0, 0.2, 0.24, 0.07, c, 0.8).cyl(0, 0, 0.045, 0.07, 0.03, '#cfcab0', 10, 'z');
    // what he carries: a flat case on a strap over the back wheel, and a rolled blanket
    h.at(0.17, 0.72, -0.5).box(0, 0, 0, 0.1, 0.3, 0.38, '#6d5a3a').box(0.052, 0.06, 0, 0.01, 0.13, 0.34, '#594a30');
    h.at(0, 0.98, -0.66).cyl(0, 0, 0, 0.085, 0.42, '#6b6a4b', 8, 'x');
  },
};
// how hard it is, from the setting for how well they shoot
const level = (S) => ({ 0: 0.86, 0.5: 0.88, 2: 1.07 })[S.G.set.danger] ?? 1;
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
    for (const s of [3, 9, 16]) w = Math.min(w, Math.sqrt((this.grip || 9.5) / Math.max(0.004, Math.abs(wrap(this.dir(this.at + s + 3) - this.dir(this.at + s - 3))) / 6)) + s * 0.12);
    // he opens up when he hears it close, and takes less of a chance when he does not
    const k = q.dead ? 0.8 : d < 26 ? 1.05 : lerp(1, 0.76, clamp((d - 26) / 60, 0, 1));
    w *= k * level(S);
    if (this.brake > 0) w *= 0.4;
    return Math.max(5, w);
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
    if (this.look > 0) {
      this.look -= dt;
      if (this.look <= 0) {
        const e = dx * c - dz * s; // which side it is on
        if (cl > 5.5 && back < 17 && this.Q() < (this.brakes ?? 0.4) && this.air === undefined) {
          this.brake = 0.75;
          S.note('brakes');
        } else {
          const w = this.swerve * (0.65 + 0.35 * this.Q());
          this.to = (this.side || 0) > w * 0.4 ? -w : (this.side || 0) < -w * 0.4 ? w : (e > 0 ? -1 : 1) * w;
          this.toT = 0.9 + 0.7 * this.Q();
          S.note('swerves');
        }
        const [c0, c1] = this.rest || [1.1, 2];
        this.cool = c0 + (c1 - c0) * this.Q();
      }
    } else if (!q.dead && this.cool < 0 && d < 24 && back > -1 && cl > -2) this.look = (this.warn ?? 0.42) / level(S);
    this.toT = (this.toT || 0) - dt;
    if (this.toT < 0) this.to = 0;
    this.sideV = lerp(this.sideV || 0, clamp(((this.to || 0) - (this.side || 0)) * 3.4, -5.4, 5.4), Math.min(1, dt * 6));
    this.side = clamp((this.side || 0) + this.sideV * dt, -this.way.w + 0.6, this.way.w - 0.6);
  }
  move(dt) {
    const v = this.v;
    this.dt = dt;
    if (!this.man) return super.move(dt); // not finished being made
    if (this.cr) return this.slide(dt);
    if (!v.alive || !this.man.alive) return this.crash();
    if (!this.sit && dt) this.evade(dt);
    if (this.hop && this.at > this.hop - 0.4 && !this.hopped) {
      this.hopped = true;
      this.air = 4.4;
      this.S.note('jump');
    }
    const m = this.m,
      e = Math.min(1, dt * 7);
    m.tuck = lerp(m.tuck || 0, clamp((this.sp - 9) / 8, 0, 1) * (this.brake > 0 ? 0 : 1), e);
    m.back = lerp(m.back || 0, this.look > 0 ? 1 : 0, Math.min(1, dt * 11));
    this.du = 0; // the four wheels of a car do not throw dust here
    super.move(dt);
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
      F.emit(x, v.y + 0.2, z, rr(-0.5, 0.5) - s * 1.5, rr(0.4, 1.3), rr(-0.5, 0.5) - c * 1.5, 0.28, rr(1.3, 2.4), rr(1.1, 2.4), [0.36, 0.3, 0.21], [0.42, 0.37, 0.28], 0.26, { drag: 1.3, g: 0.04, wind: 0.6 });
      // earth and leaves off the back wheel
      if (hard || R() < 0.4) F.emit(x, v.y + 0.15, z, rr(-1.2, 1.2) - s * 3 + c * (this.bank || 0) * 4, rr(1.6, 4), rr(-1.2, 1.2) - c * 3 - s * (this.bank || 0) * 4, 0.05, 0.12, rr(0.5, 0.9), [0.12, 0.09, 0.05], [0.12, 0.09, 0.05], 1, { g: 9, drag: 0.6, fade: 0 });
    }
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
    v.x += Math.cos(v.yaw) * side;
    v.z -= Math.sin(v.yaw) * side;
    if (this.sp > 1) v.yaw += Math.atan2(this.sideV || 0, Math.max(4, this.sp));
    const w = dt && this.y0 !== undefined ? wrap(v.yaw - this.y0) / dt : 0;
    this.y0 = v.yaw;
    this.turn = lerp(this.turn || 0, w, Math.min(1, dt * 9));
    this.bank = this.sit ? 0.16 : clamp(-Math.atan((this.turn * this.sp) / 9.8) * 1.05, -0.88, 0.88);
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
    this.cr = { sp: this.sp, dir: v.yaw, roll: this.bank || 0, to: (this.bank || rr(-1, 1)) > 0 ? 1.45 : -1.45, spin: rr(2, 5) * (R() < 0.5 ? -1 : 1), up: hit ? rr(2.4, 3.8) : 0.6, t: 0 };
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
    v.yaw += w.spin * dt * clamp(w.sp / 9, 0, 1);
    w.up -= 9.8 * dt;
    v.y += w.up * dt;
    const g = this.h(v.x, v.z);
    if (v.y < g) (v.y = g), (w.up = Math.abs(w.up) > 1.5 ? -w.up * 0.3 : 0);
    w.roll += (w.to - w.roll) * Math.min(1, dt * 6);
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
    for (let i = 3; i < l.length - 8; i += k === 'path' ? 3 : 4) if (Q() < 0.75) add(l[i][0] + (Q() - 0.5) * 16, l[i][1] + (Q() - 0.5) * 16, 0.5 + Q() * 1.5, 7 + Q() * 4);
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
      fragmentShader: 'varying vec3 u; varying float d; void main(){ float a=1.-abs(u.x*2.-1.); a=a*a*(3.-2.*a)*smoothstep(0.,.12,u.y)*smoothstep(1.,.45,u.y); gl_FragColor=vec4(vec3(.17,.155,.1)*a*u.z*smoothstep(1.5,9.,d)*exp(-d*.011),1.); }',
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
          vec3 c=mix(vec3(.035,.042,.03),vec3(.32,.42,.44),f*.85+.06); c+=vec3(6.,5.5,4.4)*pow(max(0.,dot(reflect(-sun,q),v)),180.);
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
  for (const e of [-1.2, 1.2]) g.at(ALONG.x + c * e, top - 0.28, ALONG.z - n * e, SPAN.yaw).cyl(0, 0, 0, 0.17, 9.6, '#4e4032', 8, 'z');
  for (let i = -13; i <= 13; i++) g.at(ALONG.x + n * i * 0.34, top - 0.05, ALONG.z + c * i * 0.34, SPAN.yaw + (Q() - 0.5) * 0.05, 0, (Q() - 0.5) * 0.02).box((Q() - 0.5) * 0.14, 0, 0, 3.3, 0.07, 0.3, ['#7d6a4e', '#6c5a42', '#8a7758'][Math.abs(i) % 3]);
  s.solid(ALONG.x, top - 0.45, ALONG.z, 3.3, 0.45, 9.2, SPAN.yaw);
  // cut timber stacked by the logging track, where it is still our wood
  for (const [x, z, y] of [[-752, 640, 0.3], [-672, 590, -0.4]]) {
    const h = W.height(x, z);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) g.at(x + Math.cos(y) * (i - (4 - r) / 2) * 0.46, h + 0.22 + r * 0.4, z - Math.sin(y) * (i - (4 - r) / 2) * 0.46, y).cyl(0, 0, 0, 0.22, 5.4, r % 2 ? '#6a553c' : '#5c4a36', 8, 'z').cyl(0, 0, 0, 0.2, 5.42, '#b39a6c', 8, 'z');
    s.solid(x, h, z, 2.4, 1.2, 5.4, y);
  }
  s.mesh(g);
  water(S);
  shafts(S);
  S.floor = (x, z) => (onBridge(x, z) ? S.top : -999);
}
const NESTS = [
  // on the far bank, to the right of the track, looking back over the bridge
  { at: [SPAN.x + 13, SPAN.z - 24], to: [SPAN.x - 14, SPAN.z + 40] },
  // further in, on the other side of the next bend
  { at: [-728, 352], to: [-700, 420] },
];
function guns(S) {
  const s = S.stage,
    g = new Geo(),
    l = [],
    nest = (k) => {
      const [x, z] = k.at,
        yaw = Math.atan2(k.to[0] - x, k.to[1] - z),
        v = S.U.vehicle('nest', x, z, yaw);
      v.d = { ...v.d, range: 88, arc: 0.8 };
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
  if (S.m.away.includes(1)) {
    nest(NESTS[1]);
    man(-752, 344, -716, 396);
    bags(s, -754, 346.4, -749.6, 346.8, 3, g);
  }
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
  map: ['You let the rider with the map get home.', 'Leave him at the bridge, go around the guns, and take him on the other side.'],
  two: ['You let two of the riders get home.', 'He looks back, then he swerves. Hit him right after the swerve.'],
  hunter: ['The hunters took all your drones.', 'Stay low on the footpath and turn with it. They cannot.'],
  out: ['You ran out of drones.', 'Stay behind him until you have the shot.'],
};
// o: { at, cam: { on, offset, look } }, places as [x, y, z] or functions. until: when the camera is gone.
function fail(S, id, o = {}) {
  if (S.failing) return;
  S.failing = S.wait = true;
  S.live = false;
  S.marks = [];
  S.goal('');
  S.note('fail ' + id);
  const [text, hint] = WHY[id];
  if (S.fail) return S.fail(id, { text, hint, ...o });
  S.snd.music('hush');
  S.go(
    (function* () {
      const c = o.cam;
      let end = null;
      if (c) {
        end = S.shot({ len: 9, min: 9, fov: 0.62, from: [c.on.x + c.offset[0], c.on.y + c.offset[1], c.on.z + c.offset[2]], to: c.look });
        yield [() => !c.until || c.until(), 5];
      } else yield 0.5;
      S.G.vidHit = 1;
      S.failed = text;
    })(),
    true,
  );
}
// A camera on a stick at the end of the wood. He rides out of the trees, straight at it, and over it.
const leaving = (S, r) => {
  const W = S.G.world,
    p = r.c.getPointAt(Math.min(0.995, (r.at + 27) / r.len)),
    on = { x: p.x, y: W.height(p.x, p.z), z: p.z };
  return { at: on, cam: { on, offset: [0, 0.75, 0], look: () => [r.v.x, r.v.y + 1, r.v.z], until: () => Math.hypot(r.v.x - on.x, r.v.z - on.z) < 2.4 } };
};
// ---- the chase ----
const joss = (S) => S.mem.alive('lo', 'kroner');
// The next drone comes in behind him, along the way he rides, where it is straight enough to get started.
function behind(S, r, gap) {
  return () => {
    const g = gap(S.lostNow || 0),
      a = clamp(r.at - g, 3, r.len - 90);
    let b = null,
      bc = 1e9;
    for (let s = Math.max(3, a - 16); s <= a + 8; s += 4) {
      let k = 0;
      for (const e of [8, 16, 26]) k += Math.abs(wrap(r.dir(s + e) - r.dir(s)));
      k += Math.abs(s - a) * 0.012;
      if (k < bc) (bc = k), (b = s);
    }
    r.c.getPointAt(b / r.len, V);
    const x = V.x,
      z = V.z,
      p = r.c.getPointAt(Math.min(1, (b + 16) / r.len), V),
      yaw = Math.atan2(x - p.x, z - p.z);
    return { x, z, yaw, v: 16, h: 2.3 };
  };
}
// from now until he is stopped or gone. o.say: { close, half, edge, stop, gone }
function* chase(S, r, o) {
  const G = S.G;
  S.r = r;
  S.live = true;
  S.lostNow = 0;
  S.launch = behind(S, r, (n) => (n ? 40 + 9 * Math.min(4, n) : o.first || 50));
  S.G.obj = [[r.n === 3 || S.m.away.length ? 'He must not get out of the wood' : 'Stop him before the edge of the wood', () => (r.sit ? '' : Math.round(r.left) + ' m')]];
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
      if (!r.down && !hint && S.lostNow > 1 && S.m.told < 1) (hint = true), (S.m.told = 1), S.say('uc.back', { old: 5 });
    }
    lost = G.lost;
    if (r.down) {
      S.r = null;
      S.live = false;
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
      // the one with the map must not get home. Of the other two, one may
      if (r.n === 3 || S.m.away.length) {
        fail(S, r.n === 3 ? 'map' : 'two', leaving(S, r));
        yield () => false;
      }
      S.m.away.push(r.n);
      S.r = null;
      S.live = false;
      S.go(
        (function* () {
          yield 2.4;
          r.away();
        })(),
        true,
      );
      return false;
    }
  }
}
// a drone that is still in the air at the far end of the wood is no use: the next one takes over where it is needed
function relay(S) {
  const G = S.G;
  if (G.q.dead || G.lost || G.flown < 1) return;
  G.left++;
  G.obsOn = false;
  G.vidHit = 1;
  G.spawn();
  S.note('relay');
}
// what it costs. Returns true when it is over.
function* cost(S, n) {
  S.marks = [];
  S.goal('');
  S.snd.music('low');
  S.wait = true; // no new drone before it has been said
  S.say('uc.gone' + n, { now: 1, gap: 0.6 });
  S.say('uc.costs' + n);
  yield S.said;
  S.wait = false;
}

export const CANOPY = {
  id: 'kroner',
  name: 'Under the Canopy',
  line: 'Three motorcycles in the woods, and something hunting you.',
  brief: 'Day twelve, midday. Three motorcycles have been behind us since before the fog. They have drawn everything they saw, and now they are going home through the woods in the southwest. They do not shoot. They must not get out with what they know. One may get through, but never the last one.',
  base: { x: -690, z: 800, yaw: 0 },
  range: 70,
  hit: 0.8,
  grain: 0.6,
  tilt: 24,
  start: () => ({ away: [], stop: 0, wreck: null, told: 0 }),
  build(S) {
    S.G.base = this.base;
    S.sky.start(NOON, F.wood);
    S.snd.ambience({ birds: 0.35, wind: 0.35, muffle: 0.25 });
    S.r = null;
    S.guns = [];
    S.hunted = false;
    S.failed = null;
    S.failing = S.live = false;
    S.wait = false;
    S.lostNow = 0;
    scenery(S);
  },
  // what is at stake: how much of the wood he has left, and for a moment your own drone
  stake(S) {
    const r = S.r,
      q = S.G.q;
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
    const L = S.G.lost;
    // the last drone is gone, and it did not stop him
    if (S.live && !S.failing && S.G.left <= 0 && L && L.t > 1.1 && !(S.r && S.r.down)) {
      const r = S.r;
      fail(S, S.hunted ? 'hunter' : 'out', { at: r ? r.v : { x: L.p[0], y: L.p[1], z: L.p[2] } });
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
      id: 'veien',
      name: 'the forest road',
      cp: true,
      drones: 4,
      set(S) {
        S.first = new Rider(S, 1, WAYS.road, { at: 66, sp: 12, top: 14.5, swerve: 2.7, brakes: 0.35, rest: [1.3, 2.3], warn: 0.46 });
      },
      *run(S) {
        const r = S.first;
        S.snd.music('pulse');
        S.place('Under the Canopy', 'Day twelve, 12:20. The woods behind our own line.');
        S.go(
          (function* () {
            yield 0.4;
            S.say('uc.there');
            S.say('uc.hear');
            S.say('uc.three');
            yield S.said;
            yield 1.5;
            S.say('uc.shoot', { old: 6 });
            S.say('uc.draw', { old: 9 });
            S.say('uc.none', { old: 12 });
          })(),
        );
        const ok = yield* chase(S, r, { way: 'road', first: 48 });
        if (ok) {
          S.marks = [];
          S.goal('');
          S.snd.music('low');
          yield 1.1;
          S.say('uc.stop1', { now: 1 });
          yield S.said;
        } else yield* cost(S, 1);
        return 'motoren';
      },
    },
    {
      id: 'motoren',
      name: 'the one who sits still',
      cp: true,
      drones: 4,
      set(S) {
        S.sky.now = { ...S.sky.now, ...F.quiet };
      },
      *run(S) {
        const G = S.G,
          at = 178;
        S.snd.music('hush');
        S.snd.ambience({ birds: 1, wind: 0.2 });
        S.sky.to(F.quiet, 5);
        const r = new Rider(S, 2, WAYS.path, { at, sp: 0, sit: true, off: true, top: 12, grip: 9.5, swerve: 1.3, brakes: 0.45, rest: [1, 1.8], warn: 0.4, hop: FORD.s - 2.6 });
        S.r = r;
        S.live = true;
        r.m.back = 0.6;
        const slow = behind(S, r, () => 118);
        S.launch = () => ({ ...slow(), v: 11 });
        S.G.obj = [['Find him before he starts', () => '']];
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
        while (r.sit) {
          yield 0;
          if (r.down) break;
          const d = Math.hypot(G.q.p[0] - r.v.x, G.q.p[2] - r.v.z);
          if ((!G.q.dead && d < 29) || S.t - T0 > 27 || (G.lost && G.flown > 1 && S.t - T0 > 8)) {
            r.sit = false;
            r.v.off = false;
            r.sp = 2;
            r.cool = 1.2;
            S.note('starts');
          }
        }
        let ok = true;
        if (!r.down) {
          S.say(S.t - T0 > 26 ? 'uc.himself' : 'uc.starts', { now: 1 });
          S.snd.music('pulse');
          S.snd.ambience({ birds: 0.2 });
          S.sky.to(F.wood, 6);
        }
        ok = yield* chase(S, r, { way: 'path', first: 34, mid: [FORD.s - 72, () => S.say('uc.brook', { old: 3 })] });
        if (ok) {
          S.marks = [];
          S.goal('');
          S.snd.music('low');
          yield 1.1;
          S.say('uc.stop2.' + S.m.stop, { now: 1 });
          yield S.said;
        } else yield* cost(S, 2);
        return 'jegeren';
      },
    },
    {
      id: 'jegeren',
      name: 'the hunter',
      cp: true,
      drones: 3,
      set(S) {
        S.sky.now = { ...S.sky.now, ...F.hunted };
      },
      *run(S) {
        const G = S.G,
          A = G.threats.air,
          W = G.world,
          L = WAYS.path.line;
        S.snd.music('tense');
        S.snd.ambience({ birds: 0, wind: 0.6 });
        S.sky.to(F.hunted, 4);
        S.goal('');
        S.launch = () => ({ x: -590, z: 700, yaw: 0.35, v: 15, h: 2.4 });
        // the footpath ahead of you: that is where it cannot follow
        let i = 0;
        S.mark(() => {
          if (!S.hunted) return null;
          const p = G.q.p;
          let b = 1e9;
          for (let k = 0; k < L.length; k++) {
            const d = Math.hypot(L[k][0] - p[0], L[k][1] - p[2]);
            if (d < b) (b = d), (i = k);
          }
          const q = L[Math.min(L.length - 1, i + 11)];
          return { x: q[0], y: W.height(...q) + 1.6, z: q[1], label: 'The footpath' };
        });
        relay(S);
        yield () => G.flown > 0.8 && !G.q.dead;
        S.say('uc.up');
        S.live = S.hunted = true;
        S.shook = 0;
        G.obj = [['Shake it off between the trunks', () => (S.shook ? 'One left' : '')]];
        let died = 0,
          told = 0;
        // Two of them, one after the other. The first rises ahead of you, so that you see it. The next one is behind you.
        while (S.shook < 2) {
          yield () => !G.q.dead && G.flown > 1.6;
          const q = G.q,
            f = q.rotate(0, 0, -1, []),
            l = Math.hypot(f[0], f[2]) || 1,
            n = S.shook ? 1 : -1;
          A.rise(clamp(q.p[0] - (f[0] / l) * 62 * n - (f[2] / l) * 12, -860, -500), clamp(q.p[2] - (f[2] / l) * 62 * n + (f[0] / l) * 12, 230, 770));
          S.note('hunter');
          if (!told) (told = 1), S.say(['uc.barn', 'uc.path']);
          let min = 1e9;
          yield () => (A.h && (min = Math.min(min, A.h.d)), G.q.dead || !A.h);
          if (S.failing) yield () => false;
          if (G.q.dead) {
            if (++died === 1) S.say('uc.behind', { old: 4 });
          } else if (min < 32) {
            // it has been after you, and has not got you
            S.shook++;
            S.note('shaken');
            if (S.shook === 1) {
              S.say('uc.wide', { old: 3 });
              yield 2.2;
              S.say('uc.second');
            }
          } else yield 0.6; // it flew into a tree on its own. There are more where it came from
        }
        S.hunted = S.live = false;
        S.marks = [];
        S.goal('');
        S.say('uc.shaken', { now: 1 });
        yield S.said;
        return 'bekken';
      },
    },
    {
      id: 'bekken',
      name: 'the brook',
      cp: true,
      drones: 4,
      set(S) {
        guns(S);
      },
      *run(S) {
        const G = S.G;
        if (!S.guns.length) guns(S);
        S.sky.to(F.wood, 5);
        S.snd.ambience({ birds: 0.1, wind: 0.4 });
        S.snd.music('pulse');
        const r = new Rider(S, 3, WAYS.ride, { at: 74, sp: 13, top: 16.5, grip: 10.5, swerve: 1.9, brakes: 0.5, rest: [0.9, 1.6], warn: 0.36, floor: S.floor });
        S.launch = behind(S, r, () => 58);
        relay(S);
        S.say('uc.third');
        S.say('uc.friends');
        S.say('uc.round', { old: 14 });
        if (S.m.away.includes(1)) S.say('uc.more', { old: 16 });
        if (S.m.away.includes(2))
          S.go(
            (function* () {
              yield 15;
              S.say('uc.back2', { old: 5 });
              while (true) {
                yield () => !G.q.dead && G.flown > 3 && !G.threats.air.h;
                const f = G.q.rotate(0, 0, -1, []);
                G.threats.air.rise(clamp(G.q.p[0] - f[0] * 75, -860, -500), clamp(G.q.p[2] - f[2] * 75, 230, 770));
                yield 16;
              }
            })(),
          );
        yield* chase(S, r, { way: 'ride', first: 58, mid: [SPAN.s + 78, () => S.say('uc.alone', { old: 4 })] });
        S.marks = [];
        S.goal('');
        S.wait = true;
        S.snd.music('hush');
        yield 1.6;
        S.say('uc.stop3', { now: 1 });
        yield S.said;
        return 'kartet';
      },
    },
    {
      id: 'kartet',
      name: 'the map',
      *run(S) {
        const G = S.G,
          s = S.stage;
        S.wait = true;
        S.hush = true;
        S.marks = [];
        S.goal('');
        if (G.threats.air.h) G.threats.air.leave(false);
        const w = S.m.wreck || [-700, 560, 0],
          // beside the last one who fell, in a spot of sun
          a = w[2] + 1.9,
          x = w[0] + Math.sin(a) * 2.6,
          z = w[1] + Math.cos(a) * 2.6,
          m = drop(S, x, z, 0.35, true),
          p = m.position;
        S.snd.ambience({ birds: 0.8, wind: 0.3 });
        const e = (t, a, b) => {
          const k = clamp((t - a) / (b - a), 0, 1);
          return k * k * (3 - 2 * k);
        };
        const end = S.shot({
          len: 34,
          min: 5,
          fov: 0.5,
          from: (t) => {
            const k = e(t, 0.5, 10),
              h = lerp(7.5, 1.32, k),
              b = 0.35 + lerp(1.2, 0, k);
            return [p.x + Math.sin(b) * lerp(9, 0.42, k), p.y + h, p.z + Math.cos(b) * lerp(9, 0.42, k)];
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
    S.m.stop = { motoren: 1, jegeren: 2, bekken: 2 }[id] || 0;
  },
  // for the missions after this one. canopy: how many of the three were stopped, 3 or 2.
  // home: which one got home, 1 (they know where our guns are), 2 (he has seen how you fly) or 0
  finish(S, D) {
    D.facts.canopy = 3 - S.m.away.length;
    D.facts.home = S.m.away[0] || 0;
  },
  report(S) {
    const a = S.m.away,
      top = [
        [a.includes(1) ? 'The first got home. They know where our guns are' : 'The first was stopped on the forest road', a.includes(1)],
        [a.includes(2) ? 'The second got home. He has seen how you fly' : 'The second was stopped on the footpath', a.includes(2)],
        ['The third had a map of Tarn in his bag'],
      ];
    if (S.failed) return { text: S.failed };
    return { text: a.length ? 'Two of the three were stopped. One got home with what he had drawn.' : 'All three were stopped. Nobody got home with what they had drawn.', top };
  },
};
