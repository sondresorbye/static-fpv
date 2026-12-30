// The town bus: what it looks like, and the one who drives it. Where it goes is decided in follow.js
import * as T from 'three';
import { clamp, Geo } from '../util.js';
import { TYPES } from '../units.js';
import { coach, model } from '../armor.js';
import { Follow } from './follow.js';
import { CX, CZ, BUS } from './townmap.js';
const L = BUS.L / 2;
TYPES.bus = {
  hp: 1e6,
  name: 'The bus',
  size: [BUS.W, BUS.H, BUS.L],
  pts: 0,
  make: model((h) => coach(h, { L, front: BUS.front, base: BUS.base })),
};
// what is round you in there when it goes wrong: posts, the roof, seats
export function inside() {
  const g = new Geo().at(0, 0, 0),
    c = '#2b2a26';
  for (const s of [-1, 1]) for (const z of [-4.9, -3.7, -2.45, -1.2, 0.05, 1.3, 2.5, 3.7, 4.9]) g.box(s * 1.13, 1.9, z, 0.08, 1.1, 0.14, c);
  for (const s of [-1, 1]) g.box(s * 1.16, 0.95, 0, 0.06, 0.95, 10.1, '#5d6b62').box(s * 1.1, 2.55, 0, 0.12, 0.3, 10.1, c).box(s * 0.72, 2.3, 0, 0.03, 0.03, 9, '#9a9482');
  g.box(0, 2.86, 0, 2.1, 0.06, 10.1, '#6f6a58').box(0, 0.5, 0, 2.3, 0.06, 10.1, '#2a241d');
  for (const s of [-1, 1]) for (let z = -4; z < 3; z += 1.1) g.box(s * 0.78, 1, z, 0.75, 0.12, 0.45, '#5c2f26').box(s * 0.78, 1.35, z - 0.22, 0.75, 0.75, 0.08, '#5c2f26');
  g.box(0, 1.9, L - 0.2, 0.07, 1.1, 0.07, c).box(0, 1.35, L - 0.3, 2.2, 0.14, 0.4, c).box(0, 2.6, L - 0.3, 2.2, 0.3, 0.2, c);
  g.box(0, 0.88, L - 0.12, 2.3, 0.86, 0.06, '#3a3f3a').box(0, 2.79, L - 0.22, 2.2, 0.14, 0.3, c);
  g.cyl(0.55, 1.4, L - 0.75, 0.24, 0.04, '#141414', 14, 'y');
  return g;
}

export class Bus {
  constructor(S, o) {
    this.S = S;
    this.f = Follow.load(o.f);
    this.v = S.U.vehicle('bus', CX, CZ, 0);
    this.v.own = 1;
    this.v.quiet = true;
    this.life = o.life ?? 1;
    this.v.update = (dt) => this.step(dt);
    this.v.damage = (n) => {
      // it is not live for the first seconds: they send it off right over his roof. After that, twice is the end of him
      if (n > 6) this.hurt(S.G.flown < 5 ? 0.03 : S.fpv && S.fpv.on ? 0.08 : Math.min(0.25, n / 140), 'you'); // against what flies the splinters are few
      return false;
    };
    this.sw = [0, 0, 0]; // metres to the side of his line, the speed of it, and where he wants to be
    this.tilt = [0, 0, 0, 0]; // pitch and its speed, roll and its speed
    this.y = null;
    this.put(0);
  }
  save() {
    return { f: this.f.save(), life: this.life };
  }
  hurt(n, by) {
    this.life = Math.max(0, this.life - n);
    this.by = by;
    this.hitT = this.S.t;
  }
  // away from what comes from p
  swerve(p) {
    const x = (p[0] - this.v.x) * Math.cos(this.v.yaw) - (p[2] - this.v.z) * Math.sin(this.v.yaw);
    this.sw[2] = (x > 0 ? -1 : 1) * 1.15 * Math.min(1, Math.abs(this.f.sp) / 2.5);
  }
  // something has gone off at p: it rocks, and the windows on that side go. k: 1 for a hit
  jolt(p, k) {
    const S = this.S,
      x = (p[0] - this.v.x) * Math.cos(this.v.yaw) - (p[2] - this.v.z) * Math.sin(this.v.yaw),
      e = x > 0 ? 1 : -1;
    this.tilt[3] += -e * 1.5 * k;
    this.tilt[1] += 0.5 * k;
    for (let i = 0; i < 26 * k; i++) {
      const a = this.at(e * 1.2, 1.5 + Math.random() * 0.8, -4 + Math.random() * 8.5);
      S.G.fx.emit(...a, (a[0] - this.v.x) * (0.6 + Math.random() * 1.5), 1 + Math.random() * 2, (a[2] - this.v.z) * (0.3 + Math.random() * 0.8), 0.09, 0.05, 0.9 + Math.random() * 0.5, [0.75, 0.85, 0.9], [0.6, 0.7, 0.75], 0.9, { drag: 0.6, g: 9 });
    }
    S.snd.noise(...this.at(e, 2, 0), 5200, 3000, 0.45, 0.4 * k, 'highpass', 1, 40);
  }
  step(dt) {
    const f = this.f,
      s0 = f.sp;
    f.update(dt);
    this.acc = dt ? (f.sp - s0) / dt : 0;
    this.put(dt);
    this.lamps(dt);
    this.dust(dt);
  }
  // the street lies full of plaster and brick dust, and he throws it up
  dust(dt) {
    const v = Math.abs(this.f.sp);
    if (v < 2) return;
    for (this.du = (this.du || 0) + dt * v * 2.2; this.du > 1; this.du--) {
      const s = Math.random() < 0.5 ? -1 : 1,
        r = Math.random();
      this.S.G.fx.emit(...this.at(s * 1.05, 0.25, -3.4 - r), (r - 0.5) * 1.6, 0.5 + r * 0.7, (Math.random() - 0.5) * 1.6, 0.35, 1.5 + v * 0.13, 1.1 + r * 1.3, [0.52, 0.42, 0.31], [0.44, 0.36, 0.28], 0.13 + v * 0.017, { drag: 2 });
    }
  }
  // both axles on the ground, and the body moves on its springs
  put(dt) {
    const v = this.v,
      W = this.S.G.world,
      p = this.f.rig.pose(),
      yf = W.height(CX + p.f[0], CZ + p.f[1]),
      yb = W.height(CX + p.b[0], CZ + p.b[1]),
      c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      side = (e) => W.height(CX + p.u + c * e, CZ + p.v - s * e),
      roll = Math.atan2(side(1.1) - side(-1.1), 2.2),
      pitch = -Math.atan2(yf - yb, BUS.base),
      k = (BUS.L / 2 - BUS.front) / BUS.base,
      y = yf + (yb - yf) * k,
      turn = dt ? Math.atan2(Math.sin(p.yaw - v.yaw), Math.cos(p.yaw - v.yaw)) / dt : 0,
      t = this.tilt;
    // springs: it dips when he brakes, leans out of a curve, and rocks on the stones
    const bump = Math.sin(this.f.gone * 1.7) * 0.02 * Math.min(1, Math.abs(this.f.sp) / 4);
    t[1] += ((clamp(-(this.acc || 0) * 0.011, -0.04, 0.04) - t[0]) * 60 - t[1] * 7) * dt;
    t[0] += t[1] * dt;
    t[3] += ((clamp(turn * this.f.sp * 0.02, -0.06, 0.06) + bump * 0.6 - t[2]) * 50 - t[3] * 6) * dt;
    t[2] += t[3] * dt;
    // what he does when something comes at him: out to the side, and back
    const w = this.sw;
    w[1] += ((w[2] - w[0]) * 14 - w[1] * 5) * (dt || 0);
    w[0] += w[1] * (dt || 0);
    w[2] *= 1 - Math.min(1, (dt || 0) * 0.9);
    v.x = CX + p.u + c * w[0];
    v.z = CZ + p.v - s * w[0];
    v.yaw = p.yaw + clamp(w[1] * 0.09, -0.13, 0.13);
    v.v = Math.abs(this.f.sp);
    v.y = this.y = this.y === null || !dt ? y : this.y + (y - this.y) * Math.min(1, dt * 12);
    v.o.position.set(v.x, v.y, v.z);
    v.o.rotation.order = 'YXZ';
    v.o.rotation.set(pitch + t[0], v.yaw, roll + t[2]);
    const b = v.box;
    b.x = v.x;
    b.z = v.z;
    b.y0 = v.y;
    b.y1 = v.y + BUS.H;
    b.c = c;
    b.s = s;
  }
  // a point on it: right as the driver sees it is minus x
  at(x, y, z) {
    const c = Math.cos(this.v.yaw),
      s = Math.sin(this.v.yaw);
    return [this.v.x + x * c + z * s, this.v.y + y, this.v.z - x * s + z * c];
  }
  lamps(dt) {
    const S = this.S,
      G = S.sky.glow,
      st = this.f.state;
    this.lt = (this.lt || 0) + dt;
    if (S.failed) return; // the camera is in here
    // he flashes the headlamps when he cannot see you
    const call = st === 'lost' && this.lt % 1.6 < 0.5 && this.lt % 0.25 < 0.14;
    for (const x of [-0.88, 0.88]) {
      G.add(...this.at(x, 0.98, L + 0.12), call ? 1.2 : 0.3, call ? [4, 3.6, 2.6] : [0.7, 0.6, 0.4], 0.3);
      if (this.f.brake) G.add(...this.at(x, 0.98, -L - 0.1), 0.42, [1.6, 0.1, 0.05], 0.3);
      if (st === 'back') G.add(...this.at(x * 0.7, 0.98, -L - 0.1), 0.4, [1.1, 1.05, 0.9], 0.3);
    }
    // the lamps on the roof. They blink when he stands still
    if (this.f.sp || this.lt % 1 < 0.55) for (const z of [L - 0.6, -L + 0.4]) for (const x of [-0.8, 0.8]) G.add(...this.at(x, 3.12, z), 0.34, [2.2, 1.15, 0.2], 0.3);
    if (st === 'back' && this.lt % 1 < dt) S.snd.tone(...this.at(0, 1, -L), 1180, 1180, 0.32, 0.05, 'square');
  }
}
