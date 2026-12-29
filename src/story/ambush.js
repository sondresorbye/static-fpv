// A team that waits for the bus in The Last Bus: one with a launcher, and riflemen who look for drones.
// They are hidden from the driver. You fly ahead of him, so you can see them first: that is the whole point of you.
import { clamp, Geo } from '../util.js';
import { rr } from './stage.js';
import { CX, CZ } from './townmap.js';
const TUBE = () => new Geo().at(0, 0, 0).cyl(0, 0, 0.1, 0.055, 1.15, '#3c4030', 10, 'z').cyl(0, 0, 0.82, 0.05, 0.34, '#4d5236', 10, 'z', 0.012).cyl(0, 0, -0.56, 0.055, 0.2, '#23241f', 10, 'z', 0.085).box(0, -0.13, 0.12, 0.04, 0.16, 0.06, '#1c1c1a').box(0.06, 0.08, 0.2, 0.05, 0.07, 0.16, '#1c1c1a');
const ROCKET = () => new Geo().at(0, 0, 0).cyl(0, 0, 0, 0.05, 0.5, '#4d5236', 8, 'z').cyl(0, 0, 0.35, 0.05, 0.25, '#3a3f2c', 8, 'z', 0.01);
export class Ambush {
  // at: [u, v] of the launcher, look: [u, v] he covers, men: riflemen. reach: metres to the bus. need: seconds he aims. rest: seconds to load
  constructor(S, o) {
    this.S = S;
    this.o = { reach: 36, need: 1.8, rest: 6, hurt: 0.4, air: 55, ...o };
    const yaw = Math.atan2(o.look[0] - o.at[0], o.look[1] - o.at[1]);
    const put = ([u, v], pose) => {
      const a = S.stage.man(CX + u, CZ + v, { yaw });
      a.rest = pose;
      return a;
    };
    this.a = put(o.at, 'kneel');
    this.men = [this.a, ...o.men.map((p) => put(p, 'kneel'))];
    for (const a of this.men.slice(1)) a.idle = (dt, drone) => S.beat.id === o.part && a.air(dt, drone, this.o.air);
    this.part = o.part;
    this.yaw = yaw;
    this.tube = S.stage.mesh(TUBE(), [0, 0, 0, yaw]);
    this.fly = S.stage.mesh(ROCKET(), [0, -50, 0, 0]);
    this.r = null;
    this.t = 0;
    this.aim = 0;
    this.seen = false; // by you
    this.put();
  }
  get alive() {
    return this.a.alive;
  }
  get left() {
    return this.men.filter((a) => a.alive).length;
  }
  // does he see a bus that stands there? [u, v]. Worked out once for each place
  covers(p) {
    const k = p.map(Math.round).join(),
      c = (this.cov ||= {}),
      m = this.a.m,
      W = this.S.G.world;
    return (c[k] ??= W.sees(m.x, m.y + 1.3, m.z, CX + p[0], W.height(CX + p[0], CZ + p[1]) + 1.6, CZ + p[1]));
  }
  put() {
    const m = this.a.m,
      s = Math.sin(m.yaw),
      c = Math.cos(m.yaw);
    this.tube.position.set(m.x - c * 0.2 + s * 0.1, m.y + 1.12, m.z + s * 0.2 + c * 0.1);
    this.tube.rotation.set(this.alive ? 0 : 1.2, m.yaw, 0, 'YXZ');
    if (!this.alive) this.tube.position.y = m.y + 0.12;
  }
  update(dt) {
    const S = this.S,
      G = S.G,
      B = S.bus,
      m = this.a.m;
    if (this.r) this.move(dt);
    if ((this.lt = (this.lt || 0) - dt) < 0) {
      this.lt = 0.2;
      const p = G.q.p;
      if (!this.seen && !G.q.dead && Math.hypot(p[0] - m.x, p[2] - m.z) < 48 && G.world.sees(...p, m.x, m.y + 1.2, m.z)) this.seen = true;
      this.sees = this.alive && Math.hypot(B.v.x - m.x, B.v.z - m.z) < this.o.reach + 5 && [4.8, 0].some((z) => G.world.sees(m.x, m.y + 1.3, m.z, ...B.at(0, 1.6, z)));
    }
    if (!this.alive) return this.fell || ((this.fell = 1), this.put());
    this.t -= dt;
    if (!this.sees || this.t > 0) return void (this.aim = Math.max(0, this.aim - dt));
    this.aim += dt;
    const w = Math.atan2(B.v.x - m.x, B.v.z - m.z) - m.yaw;
    m.yaw += clamp(Math.atan2(Math.sin(w), Math.cos(w)), -2 * dt, 2 * dt);
    this.put();
    if (this.aim < this.o.need) return;
    this.aim = 0;
    this.t = this.o.rest;
    this.shoot();
  }
  shoot() {
    const S = this.S,
      p = this.tube.position,
      b = S.bus.at(rr(-0.4, 0.4), 1.4, rr(1.5, 4.6)),
      d = Math.hypot(b[0] - p.x, b[1] - p.y, b[2] - p.z);
    this.r = { p: [p.x, p.y, p.z], u: [(b[0] - p.x) / d, (b[1] - p.y) / d, (b[2] - p.z) / d], left: d, sp: 34 };
    S.stage.flash(p.x, p.y, p.z, 1.6);
    S.snd.cannon(p.x, p.y, p.z, 0.8);
    // the back blast
    for (let i = 0; i < 12; i++) S.G.fx.emit(p.x, p.y, p.z, -this.r.u[0] * rr(3, 9), rr(0, 1.4), -this.r.u[2] * rr(3, 9), 0.3, rr(1.2, 2.4), rr(0.7, 1.5), [0.55, 0.5, 0.44], [0.42, 0.39, 0.35], 0.6, { drag: 3 });
  }
  move(dt) {
    const S = this.S,
      r = this.r;
    r.sp = Math.min(95, r.sp + 170 * dt);
    const d = Math.min(r.left, r.sp * dt);
    r.left -= d;
    for (let i = 0; i < 3; i++) r.p[i] += r.u[i] * d;
    this.fly.position.set(...r.p);
    this.fly.rotation.set(-Math.asin(r.u[1]), Math.atan2(r.u[0], r.u[2]), 0, 'YXZ');
    S.sky.glow.add(...r.p, 1.1, [5, 3, 1.2], 0.5);
    S.G.fx.emit(...r.p, 0, 0.3, 0, 0.18, 0.9, 0.9, [0.6, 0.56, 0.5], [0.45, 0.42, 0.38], 0.55, { drag: 2 });
    if (r.left > 0.01) return;
    this.r = null;
    this.fly.position.y = -50;
    // he may have got round the corner in the meantime
    const c = Math.cos(S.bus.v.yaw),
      s = Math.sin(S.bus.v.yaw),
      x = r.p[0] - S.bus.v.x,
      z = r.p[2] - S.bus.v.z;
    S.G.fx.blast(...r.p, 0.8, { metal: 1 });
    if (Math.abs(x * c - z * s) < 2 && Math.abs(x * s + z * c) < 6.2) S.bus.hurt(this.o.hurt, 'rocket');
  }
}
