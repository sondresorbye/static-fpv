// The stage: people with a script, vehicles that follow a curve, things that are built for one scene and can fall down.
// Everything made here is gone after strike(), so a scene can be set up again in a moment.
import * as T from 'three';
import { clamp, lerp, rng, Geo, matte } from '../util.js';
import { Vehicle } from '../units.js';
import { FOOT } from '../danger.js';
import { LAMPS } from '../armor.js';
let dice = rng(4711);
export const deal = (n) => void (dice = rng(n)); // the same start each time a part is flown again
export const R = () => dice(),
  rr = (a, b) => a + R() * (b - a),
  pick = (l) => l[(R() * l.length) | 0];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  UP = new T.Vector3(0, 1, 0),
  OURS = [2.3, 2.5, 1.5],
  THEIRS = [3.4, 0.95, 0.16];
export class Stage {
  constructor(G) {
    this.G = G;
    this.W = G.world;
    this.U = G.units;
    this.fx = G.fx;
    this.mat = matte();
    this.loc = matte({ local: true });
    this.steel = matte({ local: true, steel: 1 }); // plates and tanks: { mat: stage.steel }
    this.burnt = matte({ color: 0x2e2a27 });
    this.clear();
    // every blast in the game is offered to the things on the stage
    G.fx.listeners.push((x, y, z, k) => this.on && this.blast(x, y, z, k));
  }
  clear() {
    this.g = null;
    this.cols = [];
    this.actors = [];
    this.drivers = [];
    this.props = [];
    this.moves = []; // things that change every step: fn(dt) returns true when it is over
    this.rounds = [];
    this.spray = null;
    this.undo = []; // what a scene has changed in the world, put back by strike()
    this.on = false;
  }
  open() {
    this.g = new T.Group();
    this.G.scene.add(this.g);
    this.on = true;
  }
  strike() {
    if (!this.g) return;
    for (const f of this.undo) f();
    this.G.scene.remove(this.g);
    this.g.traverse((o) => o.geometry && !o.geometry.keep && o.geometry.dispose());
    if (this.cols.length) {
      const s = new Set(this.cols);
      for (const a of this.W.solids.m.values()) for (let i = a.length - 1; i >= 0; i--) if (s.has(a[i])) a.splice(i, 1);
    }
    this.clear();
  }
  // ---- building ----
  // Something to bump into. y is the bottom.
  solid(x, y, z, w, h, d, yaw = 0) {
    const c = { x, z, y0: y, y1: y + h, hx: w / 2, hz: d / 2, c: Math.cos(yaw), s: Math.sin(yaw) };
    this.W.solids.add(c, x, z, Math.hypot(w, d) / 2 + 1);
    this.cols.push(c);
    return c;
  }
  drop(...cs) {
    for (const c of cs) c.y0 = c.y1 = -999; // stays in the lists, touches nothing
  }
  // geo: a Geo. at: position and heading, or nothing when it is already in world coordinates.
  mesh(geo, at, o = {}) {
    const m = new T.Mesh(geo.isBufferGeometry ? geo : geo.build(), o.mat || (at ? this.loc : this.mat));
    m.castShadow = o.shadow !== false;
    m.receiveShadow = true;
    if (at) {
      m.position.set(at[0], at[1], at[2]);
      m.rotation.order = 'YXZ';
      m.rotation.y = at[3] || 0;
    }
    (o.to || this.g).add(m);
    return m;
  }
  h(x, z) {
    return this.W.height(x, z);
  }
  // A thing that reacts to blasts. o: x, y, z, r (metres), need (blast size), hit(k, d)
  // held: { title, sub }, the words when it was hit and stands: hit() has set live again, or stands says so
  // name: what it is called when the pilot has hit it ("Fuel tank"). Without one it is scenery, and a strike on it alone is a miss.
  prop(o) {
    const p = { need: 0.5, live: true, ...o };
    this.props.push(p);
    return p;
  }
  blast(x, y, z, k) {
    for (const p of this.props) {
      if (!p.live) continue;
      const d = Math.hypot(p.x - x, (p.y ?? y) - y, p.z - z);
      if (d < p.r * Math.max(1, Math.sqrt(k)) && k >= p.need) {
        p.live = false;
        if (p.name) (this.G.ops.tv.prop = p.name), (this.G.ops.tv.wide = p.r);
        p.hit(k, d);
        if (p.name && p.held && (p.live || p.stands)) this.G.ops.tv.held = p.held; // it is still there
      }
    }
    for (const a of this.actors) a.shock(x, z, k);
  }
  // ---- people ----
  man(x, z, o = {}) {
    const m = this.U.man(x, z, o);
    if (o.yaw !== undefined) m.yaw = o.yaw;
    if (o.id) m.id = o.id;
    const a = new Actor(this, m);
    this.actors.push(a);
    return a;
  }
  // ---- vehicles ----
  drive(v, pts, o) {
    const d = new Driver(this, v, pts, o);
    this.drivers.push(d);
    return d;
  }
  // rounds between people on the ground. They never touch the drone: that is what threats.js is for.
  shot(x, y, z, tx, ty, tz, own) {
    const d = Math.hypot(tx - x, ty - y, tz - z) || 1;
    if (this.rounds.length < 46) this.rounds.push({ x, y, z, ux: (tx - x) / d, uy: (ty - y) / d, uz: (tz - z) / d, s: 0, m: d + rr(0, 40), c: own ? OURS : THEIRS });
    if ((this.shotT || 0) <= 0) {
      this.shotT = 0.035;
      this.U.shots.push([x, y, z]);
    }
  }
  flash(x, y, z, k = 0.4) {
    this.fx.emit(x, y, z, 0, 0, 0, 0.5 * k, 1.1 * k, 0.06, [9, 6, 2.4], [5, 2, 0.5], 1, { add: 1, fade: 0, wind: 0 });
  }
  dirt(x, z, k = 1) {
    const y = this.h(x, z);
    this.fx.emit(x, y + 0.1, z, rr(-0.5, 0.5), rr(1.5, 3.5) * k, rr(-0.5, 0.5), 0.2 * k, 1.1 * k, rr(0.4, 0.8), [0.17, 0.13, 0.09], [0.3, 0.25, 0.18], 0.7, { g: 4, drag: 1.5, fade: 0.02 });
  }
  update(dt) {
    this.shotT = (this.shotT || 0) - dt;
    this.moves = this.moves.filter((f) => !f(dt));
    const F = this.G.threats.fx;
    this.rounds = this.rounds.filter((b) => {
      b.s += 560 * dt;
      const e = Math.min(b.s, b.m),
        a = Math.max(0, e - 11);
      const c = this.G.cam.position,
        X = b.x + b.ux * e - c.x,
        Y = b.y + b.uy * e - c.y,
        Z = b.z + b.uz * e - c.z;
      if (X * X + Y * Y + Z * Z > (this.lens || 90)) F.streak(b.x + b.ux * e, b.y + b.uy * e, b.z + b.uz * e, b.x + b.ux * a, b.y + b.uy * a, b.z + b.uz * a, 0.022, 0.8, b.c, 1);
      if (b.s < b.m) return true;
      const x = b.x + b.ux * b.m,
        z = b.z + b.uz * b.m;
      if (R() < 0.4 && b.y + b.uy * b.m < this.h(x, z) + 2) this.dirt(x, z, 0.5);
      return false;
    });
    for (const d of this.drivers) d.after(dt);
  }

  // ---- fire and weight ----
  // Fuel: a ball of fire that rises and rolls over into black smoke. k 1 is a car, 3 a tank of twelve thousand litres.
  fireball(x, y, z, k = 1) {
    const F = this.fx,
      n = Math.round(15 + 9 * k);
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28,
        r = Math.sqrt(R()) * 1.5 * k,
        up = rr(3, 11) * Math.sqrt(k);
      F.emit(x + Math.cos(a) * r, y + rr(0, 1.6) * k, z + Math.sin(a) * r, Math.cos(a) * rr(1, 6) * k, up, Math.sin(a) * rr(1, 6) * k, 1.1 * k, rr(2.2, 3.7) * k, rr(0.7, 1.7), [6.5, 3.4, 0.9], [1.1, 0.24, 0.04], 0.85, { add: 0.8, drag: 1.5, g: -3, fade: 0.03 });
    }
    for (let i = 0; i < n * 0.9; i++) {
      const a = R() * 6.28,
        r = Math.sqrt(R()) * 1.7 * k;
      F.emit(x + Math.cos(a) * r, y + rr(1, 4) * k, z + Math.sin(a) * r, Math.cos(a) * rr(0.5, 3.5) * k, rr(4, 12) * Math.sqrt(k), Math.sin(a) * rr(0.5, 3.5) * k, 1.2 * k, rr(3.4, 5.6) * k, rr(4, 9), [0.03, 0.027, 0.024], [0.1, 0.095, 0.09], 0.85, { drag: 0.8, g: -0.9, wind: 0.8, fade: 0.12 });
    }
  }
  burn(x, z, s = 1, y, life = 1e9, rate = 9) {
    const f = { x, y: y ?? this.h(x, z) + 0.4, z, s, rate, life, t: 0 };
    this.fx.fires.push(f);
    return f;
  }
  dust(x, z, n = 12, k = 1, col = [0.42, 0.37, 0.3]) {
    this.fx.thin = n === 1 ? 0.08 : 0; // one at a time is from a wheel, see dusty()
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28,
        v = rr(2, 8) * k;
      this.fx.emit(x + Math.cos(a) * k, this.h(x, z) + 0.4, z + Math.sin(a) * k, Math.cos(a) * v, rr(0.6, 3) * k, Math.sin(a) * v, 0.9 * k, rr(2.6, 5) * k, rr(1.8, 4.5), col, col, 0.55, { drag: 1.6, g: 0.1, wind: 0.7 });
    }
    this.fx.thin = 0;
  }
}

// ---- a person who follows a script ----
// Orders are put in a line and done one after another: a.go(x, z).face(p).pose('wave', 2).then(() => ...)
// When there is nothing left in the line, a.idle(dt, drone) runs, if it is set.
export class Actor {
  constructor(st, m) {
    this.st = st;
    this.m = m;
    this.q = [];
    this.rest = 'idle';
    this.idle = null;
    this.on = null; // rides on this vehicle
    this.T = {};
    m.act = this;
  }
  get alive() {
    return this.m.alive && !this.m.gone;
  }
  step(dt, drone) {
    const m = this.m;
    m.t -= dt;
    if (!m.alive) {
      m.pose = 'down';
      return;
    }
    if (this.on) return this.seat(dt, drone);
    const f = this.q[0];
    if (f) {
      if (f(dt, drone)) this.q.shift();
    } else if (this.st.U.wits.act(this, dt, drone));
    else if (this.idle) this.idle(dt, drone);
    else m.pose = m.s = this.rest;
    if (this.box) this.lift();
  }
  add(f) {
    this.q.push(f);
    return this;
  }
  stop() {
    this.q.length = 0;
    return this;
  }
  then(f) {
    return this.add(() => (f(this), true));
  }
  wait(w, pose) {
    let t = typeof w === 'number' ? w : 0;
    return this.add((dt) => {
      this.m.pose = this.m.s = pose || this.rest;
      return typeof w === 'function' ? w() : (t -= dt) <= 0;
    });
  }
  pose(p, t = 1e9) {
    return this.wait(t, p);
  }
  face(x, z) {
    return this.add(() => ((this.m.yaw = Math.atan2(x - this.m.x, z - this.m.z)), true));
  }
  // one step towards a point. Returns true when he is there.
  walk(x, z, sp, dt, pose = 'run') {
    const m = this.m,
      ex = x - m.x,
      ez = z - m.z,
      e = Math.hypot(ex, ez);
    if (e < 0.55) return true;
    m.yaw += clamp(wrap(Math.atan2(ex, ez) - m.yaw), -8 * dt, 8 * dt);
    // slower while he turns, so nobody runs in circles
    const k = sp * clamp(Math.cos(wrap(Math.atan2(ex, ez) - m.yaw)) + 0.25, 0.1, 1);
    m.x += (ex / e) * Math.min(e, k * dt);
    m.z += (ez / e) * Math.min(e, k * dt);
    m.y = m.floor ?? this.st.h(m.x, m.z);
    m.pose = m.s = pose;
    return false;
  }
  go(x, z, sp = 4.4, pose = 'run') {
    return this.add((dt) => this.walk(typeof x === 'function' ? x() : x, typeof z === 'function' ? z() : z, sp * (this.slow || 1), dt, pose));
  }
  path(pts, sp, pose) {
    for (const p of pts) this.go(p[0], p[1], sp, pose);
    return this;
  }
  // ---- riding ----
  // side, height and length on the vehicle. The bed of a truck is at 1.24 m.
  ride(v, x, y, z, pose = 'sit', yaw = 0) {
    this.on = { v, x, y, z, pose, yaw };
    this.seat(0, { active: false });
    return this;
  }
  seat(dt, drone) {
    const o = this.on,
      v = o.v,
      m = this.m;
    V.set(o.x, o.y, o.z).applyQuaternion(v.o.quaternion).add(v.o.position);
    m.x = V.x;
    m.y = V.y;
    m.z = V.z;
    m.floor = V.y;
    let a = v.yaw + o.yaw;
    m.pose = m.s = o.pose;
    if (o.pose === 'aim') {
      // stands on the bed and fires at the drone when it is behind or beside him
      if (drone.active && this.air(dt, drone, o.reach || 150)) return;
    }
    m.yaw = a;
  }
  off(side) {
    const o = this.on,
      m = this.m;
    if (!o) return this;
    this.on = null;
    m.floor = undefined;
    const s = side ?? (o.x < 0 ? -1 : 1),
      a = o.v.yaw,
      out = 2.6;
    const tx = m.x + Math.cos(a) * s * out,
      tz = m.z - Math.sin(a) * s * out,
      x0 = m.x,
      z0 = m.z,
      y0 = m.y;
    let t = 0;
    return this.add((dt) => {
      t += dt / 0.55;
      const k = Math.min(1, t);
      m.x = lerp(x0, tx, k);
      m.z = lerp(z0, tz, k);
      m.y = Math.max(this.st.h(m.x, m.z), y0 + 1.1 * k - 3.2 * k * k);
      m.pose = m.s = k < 0.7 ? 'run' : 'prone';
      return k >= 1;
    });
  }
  // ---- the drone ----
  // Fires at the drone if he can see it. Returns true while he is busy with that.
  air(dt, drone, near = 120) {
    const m = this.m,
      T = this.st.G.threats,
      reach = near * T.eye;
    if (!drone.active) return false;
    const dx = drone.p[0] - m.x,
      dy = drone.p[1] - m.y - 1.5,
      dz = drone.p[2] - m.z,
      d = Math.hypot(dx, dy, dz);
    m.n -= dt;
    if (m.n < 0) {
      m.n = rr(0.3, 0.6);
      m.sees = d < reach && T.clear(m.x, m.y + 1.5, m.z);
    }
    if (d > reach || !m.sees) return false;
    if (m.shotgun && T.shotgun(m, dt)) {
      m.pose = 'aim';
      return true;
    }
    m.tgt = null;
    m.pose = m.point > T.t && !this.on ? 'point' : 'aim';
    m.s = 'aim';
    m.yaw = Math.atan2(dx, dz);
    m.burst += T.engage(m, 'rifle', m.x + Math.sin(m.yaw) * 0.7, m.y + (m.trench ? 2.05 : 1.45), m.z + Math.cos(m.yaw) * 0.7, m.sees, dt) || 0;
    return true;
  }
  // a blast nearby: get down, if he is one of those who do
  shock(x, z, k) {
    const m = this.m;
    if (!m.alive || this.on) return;
    const d = Math.hypot(m.x - x, m.z - z);
    if (d < 14 + 7 * k) this.T.down = Math.max(this.T.down || 0, rr(0.7, 2.2) * (1 - d / (20 + 9 * k)) + 0.3);
  }
  // ---- fighting on the ground ----
  // Fires at t (another man) in bursts. own: which side. Returns the number of rounds this step.
  fire(t, dt, own, wide = 1.6) {
    const m = this.m,
      S = this.st;
    m.tgt = t;
    m.yaw = Math.atan2(t.x - m.x, t.z - m.z);
    m.f = (m.f ?? rr(0, 0.9)) - dt;
    if (m.f > 0) return 0;
    m.burst++;
    m.fb = (m.fb || 0) + 1;
    m.f = m.fb % 4 ? 0.11 : rr(0.6, 2.2);
    const y = m.y + (m.pose === 'prone' ? 0.35 : m.pose === 'kneel' ? 1.05 : m.trench ? 1.95 : 1.42),
      x = m.x + Math.sin(m.yaw) * 0.8,
      z = m.z + Math.cos(m.yaw) * 0.8;
    S.shot(x, y, z, t.x + rr(-wide, wide), t.y + rr(0.2, 1.7), t.z + rr(-wide, wide), own);
    if (m.fb % 2) S.flash(x, y, z, 0.3);
    return 1;
  }
  // Something in his arms. geo stays with him until put().
  hold(geo, put = 0.3) {
    this.box = this.st.mesh(geo, [this.m.x, this.m.y, this.m.z]);
    this.rest = 'carry';
    return this;
  }
  lift() {
    const m = this.m,
      a = m.A ? m.A.yaw : m.yaw;
    this.box.position.set(m.x + Math.sin(a) * 0.42, m.y + 1.02, m.z + Math.cos(a) * 0.42);
    this.box.rotation.y = a;
  }
  put() {
    return this.then(() => {
      if (!this.box) return;
      this.box.position.y = this.st.h(this.box.position.x, this.box.position.z) + 0.2;
      this.box = null;
      this.rest = 'idle';
    });
  }
  gone() {
    return this.then(() => (this.m.gone = true));
  }
}
const V = new T.Vector3();

// Attackers on foot. They run in bounds, drop, fire at those who hold the line, and go in.
// o: to: [x, z] where they want to go. mates(): who holds it. sp: speed. cover: seconds down between bounds. in(actor): he got there.
// far: metres from the goal where they first lie down. nerve: 0 to 1, how many of them turn on the drone.
export function attack(a, o) {
  const m = a.m,
    B = (a.B = { s: 'run', t: rr(1.5, 4), off: rr(0, 6), air: 0, n: 0 });
  a.idle = (dt, drone) => {
    const S = a.st;
    B.t -= dt;
    if (a.T.down > 0) {
      a.T.down -= dt;
      m.pose = m.s = 'prone';
      B.s = 'down';
      B.t = Math.max(B.t, 0.3);
      return;
    }
    const d = Math.hypot(o.to[0] - m.x, o.to[1] - m.z);
    if (B.air > 0) {
      B.air -= dt;
      if (a.air(dt, drone, (o.reach || 85) * FOOT.far)) return;
      B.air = 0;
    }
    B.look = (B.look || 0) - dt;
    if (B.look < 0 && drone.active) {
      B.look = rr(0.3, 0.6);
      const e = Math.hypot(drone.p[0] - m.x, drone.p[1] - m.y - 1, drone.p[2] - m.z);
      if (e > 60 || (B.rest = (B.rest || 0) - 0.45) < -4) (B.sp = 0), (B.rest = 0);
      if (e < (o.reach || 85) * FOOT.far * S.G.threats.eye && !B.sp && S.G.threats.clear(m.x, m.y + 1.5, m.z)) {
        B.sp = 1;
        if (m.brave < (o.nerve ?? 0.45) + FOOT.nerve) {
          B.air = rr(...FOOT.burst);
          m.sees = true; // he has just looked. Without this air() gave up at once, and he never fired
          m.n = 0.4;
          return;
        }
        if (e < 24 && m.brave > 0.8) {
          B.s = 'down';
          B.t = rr(0.8, 1.6);
        }
      }
    }
    if (B.s === 'down') {
      m.pose = m.s = B.kneel ? 'kneel' : 'prone';
      const t = B.tgt && B.tgt.alive ? B.tgt : (B.tgt = pickNear(o.mates(), m));
      if (t && Math.hypot(t.x - m.x, t.z - m.z) < 95) a.fire(t, dt, 0, 2.6);
      if (B.t < 0 && !(o.stop && o.stop())) {
        B.s = 'run';
        B.t = d < 16 ? 9 : rr(1.9, 3.8);
      }
      return;
    }
    const w = d > 12 ? Math.sin(m.z * 0.11 + B.off) * 3.2 : 0,
      k = Math.min(1, 12 / Math.max(1, d));
    if (d < 1.6 || (o.line && m.z > o.line(m.x) - 1)) return o.in && o.in(a);
    a.walk(m.x + (o.to[0] + w - m.x) * k, m.z + (o.to[1] - m.z) * k, (o.sp || 4.6) * (d < 16 ? 1.15 : 1), dt);
    if (B.t < 0 && d < (o.far || 80) && d > 13) {
      B.s = 'down';
      B.kneel = R() < 0.35;
      B.t = rr(...(o.cover || [1.1, 2.7]));
    }
  };
  return a;
}
const pickNear = (l, m) => {
  let b = null,
    bd = 1e9;
  for (const t of l) {
    if (!t.alive || t.gone) continue;
    const d = Math.hypot(t.x - m.x, t.z - m.z) + R() * 14;
    if (d < bd) {
      bd = d;
      b = t;
    }
  }
  return b;
};
export { pickNear };

// ---- a vehicle on a curve ----
// pts: [x, z] points. o: sp (m/s, number or function), acc, dec, bounce, loop. d.at is metres along the curve, d.sp the speed now.
export class Driver {
  constructor(st, v, pts, o = {}) {
    Object.assign(this, { st, v, acc: 3.4, dec: 7, bounce: 1, lean: 0, dip: 0, at: 0, sp: 0, want: 0 }, o);
    this.want = o.want ?? o.sp ?? 0;
    this.sp = typeof o.sp === 'function' ? 0 : o.sp || 0;
    this.route(pts, true);
    v.driver = this;
    v.path = null;
    const up = Vehicle.prototype.update;
    v.update = (dt, drone) => {
      if (v.driver === this) this.move(dt);
      v.v = 0; // the driver moves it, the vehicle only turns its gun
      up.call(v, dt, drone);
      v.v = this.sp;
    };
    v.place = this.set.bind(this);
    v.y = undefined;
    this.move(0);
  }
  // a new way from where it is now
  route(pts, first) {
    const v = this.v,
      P = first ? pts : [[v.x, v.z], ...pts],
      c = new T.CatmullRomCurve3(P.map((p) => new T.Vector3(p[0], 0, p[1])), false, 'centripetal');
    if (!first) {
      // leaves in the direction it already has
      const e = Math.hypot(P[1][0] - v.x, P[1][1] - v.z) * 0.28;
      P.splice(1, 0, [v.x + Math.sin(v.yaw) * e, v.z + Math.cos(v.yaw) * e]);
      c.points = P.map((p) => new T.Vector3(p[0], 0, p[1]));
    }
    c.arcLengthDivisions = 60 * P.length;
    this.c = c;
    this.len = c.getLength();
    this.at = 0;
    this.done = false;
    return this;
  }
  move(dt) {
    const v = this.v;
    if (this.wreck) return this.slide(dt);
    if (!v.alive) {
      this.wreck = { sp: this.sp, roll: 0, w: this.flip ? this.flip * clamp(this.sp / 9, 0, 1.4) : 0, up: 0, spin: rr(-0.7, 0.7) * clamp(this.sp / 12, 0, 1), f: this.st.fx.fires[this.st.fx.fires.length - 1], roof: 0 };
      return;
    }
    if (!this.st.held) {
      if (this.wary) this.st.U.wits.drive(this, v, dt, this.wary);
      const w = (typeof this.want === 'function' ? this.want(this) : this.want) * (v.hp < v.d.hp * 0.99 ? 0.7 : 1) * (this.rush ?? 1),
        left = this.len - this.at,
        stop = this.loose ? w : Math.min(w, Math.sqrt(2 * this.dec * 0.7 * Math.max(0, left - 0.3))),
        a = clamp(stop - this.sp, -this.dec * dt, this.acc * dt);
      this.sp = Math.max(0, this.sp + a);
      this.dip += ((dt ? a / dt : 0) * -0.011 - this.dip) * Math.min(1, dt * 6);
      this.at = Math.min(this.len, this.at + this.sp * dt);
      if (this.at >= this.len - 0.35 && !this.done) {
        this.done = true;
        if (!this.loose) this.sp = 0;
        this.end && this.end(this);
      }
    }
    const u = clamp(this.at / this.len, 0, 1);
    this.c.getPointAt(u, V);
    v.x = V.x;
    v.z = V.z;
    this.c.getTangentAt(Math.min(u, 0.9999), V);
    let y = Math.atan2(V.x, V.z);
    if (this.off) {
      // he has thrown it to the side, away from a drone
      const o = this.off,
        go = dt ? (o - (this.off0 ?? o)) / dt : 0;
      v.x += Math.cos(y) * o;
      v.z -= Math.sin(y) * o;
      y += Math.atan2(go, Math.max(4, this.sp));
      this.off0 = o;
    }
    const t = dt ? wrap(y - v.yaw) / dt : 0;
    v.yaw = y;
    this.lean += (clamp(t * this.sp * 0.013, -0.16, 0.16) - this.lean) * Math.min(1, dt * 5);
    if (this.sp > 0.4) v.place();
    else if (!dt || v.y === undefined) v.place();
    this.dusty(dt);
  }
  // dust from the wheels
  dusty(dt) {
    const v = this.v;
    this.st.spray?.wheels(v, this.sp, dt); // and water, where it has rained
    this.du = (this.du || 0) + dt * this.sp;
    if (this.du > 2.1 && this.sp > 3) {
      this.du = 0;
      const k = clamp(this.sp / 13, 0.4, 1.3),
        s = Math.sin(v.yaw),
        c = Math.cos(v.yaw),
        L = v.d.size[2] * 0.42;
      this.st.fx.thin = 0.08; // where it is wet this is hardly there: what is seen is the spray
      for (const e of [-0.8, 0.8])
        this.st.fx.emit(v.x - s * L + c * e, v.y + 0.35, v.z - c * L - s * e, rr(-0.6, 0.6) + s * 1.5, rr(0.5, 1.3), rr(-0.6, 0.6) + c * 1.5, 0.45, rr(1.7, 3.3) * k, rr(1.5, 3.2), this.dirt || [0.24, 0.18, 0.12], this.dirt || [0.3, 0.24, 0.17], (this.dirt ? 0.16 : 0.3) * k, { drag: 1.1, g: 0.05, wind: 0.9 });
      this.st.fx.thin = 0;
    }
  }
  // stands on its wheels: rests on two axles, leans in turns, nods when it brakes, shakes with the ground
  set() {
    const v = this.v,
      W = this.st.W,
      s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      a = v.d.size[2] * 0.36,
      b = v.d.size[0] * 0.42,
      h = (f, r) => {
        const x = v.x + s * f + c * r,
          z = v.z + c * f - s * r;
        return this.floor ? Math.max(W.height(x, z), this.floor(x, z)) : Math.max(W.height(x, z), W.base(x, z) - 0.35);
      },
      A = h(a, b),
      B = h(a, -b),
      C = h(-a, b),
      D = h(-a, -b),
      n = this.st.G.t,
      sh = this.bounce * clamp(this.sp / 14, 0, 1.2),
      y = (A + B + C + D) / 4 + sh * (0.05 * Math.sin(n * 17 + this.len) + 0.04 * Math.sin(n * 11.3)),
      p = Math.atan2((A + B - C - D) / 2, 2 * a),
      r = Math.atan2((A + C - B - D) / 2, 2 * b),
      k = v.y === undefined ? 1 : 0.3;
    v.y = v.y === undefined ? y : lerp(v.y, y, 0.4);
    this.px = lerp(this.px ?? 0, p, k);
    this.pz = lerp(this.pz ?? 0, r, k);
    E.set(-this.px + this.dip + sh * 0.014 * Math.sin(n * 13.7), v.yaw, this.pz + this.lean + sh * 0.012 * Math.sin(n * 9.1), 'YXZ');
    v.o.quaternion.setFromEuler(E);
    v.o.position.set(v.x, v.y, v.z);
    const q = v.box;
    q.x = v.x;
    q.z = v.z;
    q.y0 = v.y;
    q.y1 = v.y + v.d.size[1];
    q.c = c;
    q.s = s;
  }
  // what is left of it goes on for a while, and may roll over
  slide(dt) {
    const w = this.wreck,
      v = this.v;
    if (w.still) return;
    w.sp = Math.max(0, w.sp - 7.5 * dt);
    w.t = (w.t || 0) + dt;
    v.x += Math.sin(this.dir ?? (this.dir = v.yaw)) * w.sp * dt;
    v.z += Math.cos(this.dir) * w.sp * dt;
    v.yaw += w.spin * dt * w.sp * 0.25;
    if (w.w) {
      w.roll += w.w * dt * 2.6 * clamp(w.sp / 6 + 0.2, 0, 1);
      if (w.sp < 1.5) {
        // comes to rest on the nearest side
        const q = (Math.PI / 2) * Math.round(w.roll / (Math.PI / 2));
        w.roll += (q - w.roll) * Math.min(1, dt * 7);
      }
    }
    this.set();
    if (w.roll) {
      E.set(0, 0, w.roll, 'YXZ');
      Q.setFromEuler(E);
      v.o.quaternion.multiply(Q);
      const H = v.d.size[1],
        W = v.d.size[0] / 2,
        up = Math.abs(Math.sin(w.roll)) * W + Math.max(0, -Math.cos(w.roll)) * H;
      v.o.position.y = v.y + up;
    }
    if (w.f) {
      w.f.x = v.x;
      w.f.z = v.z;
      w.f.y = v.y + 1;
    }
    if (w.sp > 2 && R() < dt * 26) this.st.dust(v.x, v.z, 1, 0.8);
    if (w.sp <= 0 && w.t > 1.6) w.still = true;
  }
  after() {}
}
const E = new T.Euler(),
  Q = new T.Quaternion(),
  L = new T.Vector3();
// 1 from 30 metres away, 0 right in front of it: how much a lamp shines around itself
export const far = (S, l) => clamp((Math.hypot(l[0] - S.G.cam.position.x, l[1] - S.G.cam.position.y, l[2] - S.G.cam.position.z) - 4) / 26, 0, 1);
// It is evening, and they drive with their lights on: two points to find against the sun
export function lamps(S, u) {
  const [w, h, f] = LAMPS[u.type] || [u.box.hx * 0.74, 1.04, u.box.hz + 0.06];
  for (const e of [-w, w]) {
    // on the vehicle as it stands, so that they stay in their places when it leans on a slope
    const l = L.set(e, h, f).applyQuaternion(u.o.quaternion).add(u.o.position).toArray();
    // full strength from 30 metres away. Close up it is a small lamp in daylight, and the one who drives is seen behind it
    const k = far(S, l),
      n = 0.28 + 0.72 * k;
    const w = S.wet ? 0.7 + 1.1 * k * k : 1; // wet air: a wider ring
    S.sky.glow.add(...l, 0.22 * n * (S.wet ? 1 + 0.4 * k : 1), [5 * n, 4.2 * n, 3 * n], 0.4);
    if (k > 0.05) S.sky.glow.add(...l, 0.8 * n * w, [0.3 * k * w, 0.24 * k * w, 0.15 * k * w], 0.3);
  }
}
