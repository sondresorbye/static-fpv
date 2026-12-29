// A jeep with a gun on it, in The Last Bus. It drives at the bus along the bus's own road, stops where it has a clear shot, and fires until
// somebody takes it. Moving, it is the hardest to hit. Standing, it is already hurting him.
import { clamp, Geo } from '../util.js';
import { rr } from './stage.js';
import { CX, CZ } from './townmap.js';
import { level } from './busride.js';
const STEP = 0.25;
const GUN = () => new Geo().at(0, 0, 0).cyl(0, 2.2, -0.5, 0.05, 0.7, '#26282a', 8, 'y').box(0, 2.6, -0.3, 0.16, 0.2, 0.7, '#26282a').cyl(0, 2.63, 0.45, 0.035, 1.0, '#17191a', 8, 'z').box(0, 2.62, 0.02, 0.9, 0.62, 0.05, '#5a5d45', 0.94, 1).box(0.22, 2.5, -0.35, 0.22, 0.2, 0.3, '#4d5236');
export class GunTruck {
  // far: metres in front of the bus, along its road. Never past the end of what the road is now
  constructor(S, far) {
    this.S = S;
    const R = S.bus.f.rig;
    this.tr = R.tr;
    this.s = Math.min(R.s + far, R.tr.len - 1);
    this.sp = 0;
    this.max = level(S, 7.5, 9.5, 11.5);
    this.aim = 0;
    this.burst = 0;
    this.n = 0;
    const v = (this.v = S.U.vehicle('uaz', CX, CZ, 0));
    v.d = { ...v.d, name: 'Gun truck' };
    this.gun = S.stage.mesh(GUN(), [0, 0, 0, 0]);
    v.o.add(this.gun);
    this.rig = { pose: () => ({ yaw: this.v.yaw }) }; // as wreck() wants it
    v.update = (dt) => v.alive && !S.stage.held && this.step(dt);
    this.put();
    S.trucks.push(this);
    S.wrecks.push(this);
  }
  // metres to him along the road
  get left() {
    return this.s - this.S.bus.f.rig.s;
  }
  put() {
    const p = this.tr.p,
      at = (m) => p[clamp(Math.round(m / STEP), 0, p.length - 1)],
      a = at(this.s),
      b = at(this.s - 4),
      v = this.v,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      w = 0.7; // a little to its own right
    v.yaw = l < 1 ? v.yaw : Math.atan2(b[0] - a[0], b[1] - a[1]);
    v.x = CX + a[0] - ((b[1] - a[1]) / l) * w;
    v.z = CZ + a[1] + ((b[0] - a[0]) / l) * w;
    v.place();
    v.v = this.sp;
  }
  step(dt) {
    const S = this.S,
      B = S.bus,
      v = this.v,
      W = S.G.world;
    if ((this.t = (this.t || 0) - dt) < 0) (this.t = 0.3), (this.sees = W.sees(v.x, v.y + 2.6, v.z, B.v.x, B.v.y + 2, B.v.z));
    const d = this.left,
      stop = d < 26 || (this.sees && d < 38);
    this.sp += clamp((stop ? 0 : this.max) - this.sp, -9 * dt, 5 * dt);
    if (this.sp > 0.02) (this.s -= this.sp * dt), this.put();
    if (!this.sees || d > 60 || B.life <= 0) return void (this.aim = Math.max(0, this.aim - dt));
    this.aim += dt;
    const w = Math.atan2(B.v.x - v.x, B.v.z - v.z) - v.yaw;
    this.gun.rotation.y = Math.atan2(Math.sin(w), Math.cos(w));
    if (this.aim < level(S, 1.6, 1, 0.7) || (this.burst -= dt) > 0) return;
    this.burst = ++this.n % 7 ? 0.09 : level(S, 1.3, 0.9, 0.7);
    const a = v.yaw + this.gun.rotation.y,
      x = v.x + Math.sin(a) * 1,
      y = v.y + 2.63,
      z = v.z + Math.cos(a) * 1,
      t = B.at(rr(-1.1, 1.1), rr(0.6, 2.6), rr(-1, 5));
    S.stage.shot(x, y, z, ...t, false);
    S.stage.flash(x, y, z, 0.5);
    S.snd.cannon(x, y, z, 0.22);
    S.G.fx.strike?.(...t, 'metal');
    if (this.n % 3 === 0) S.G.threats.fx.sparks(...t);
    B.hurt(level(S, 0.005, 0.0085, 0.0115), 'truck');
  }
}
