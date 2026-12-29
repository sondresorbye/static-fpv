// How the enemy's unmanned aircraft fly: forces, not paths. No rendering, so it can be tested in node (test/airmodel.mjs).
// A pilot (aircraft.js) only asks for a direction, a climb and a speed. What it gets depends on speed, bank and power, as for real ones.
// x east, z south, y up. A heading of 0 is towards +z and grows towards +x, like the vehicles in units.js.
export const RHO = 1.225,
  G = 9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Fixed wing. mass kg, S wing area m2, cl0 most lift it can make, cd0 and k the drag, power W at the propeller, pull N standing still,
// bank the steepest it banks (rad), snap: when it breaks away, which costs it speed, roll how fast (rad/s), rollT how long it takes to start and stop a roll, g the most it is built for.
export const WINGS = {
  scout: { mass: 3.4, S: 0.52, span: 2.6, clmax: 1.25, cd0: 0.05, k: 0.062, power: 275, pull: 17, bank: 0.96, snap: 1.2, roll: 1.9, rollT: 0.18, g: 3 },
  big: { mass: 17, S: 1.6, span: 5.6, clmax: 1.35, cd0: 0.045, k: 0.045, power: 1050, pull: 70, bank: 0.52, snap: 0.7, roll: 0.5, rollT: 0.45, g: 2.2 },
};
export class WingModel {
  constructor(id, x, y, z, yaw, v) {
    this.f = WINGS[id];
    this.p = [x, y, z];
    this.yaw = yaw; // where it flies through the air. The nose is there too, plus the angle of attack
    this.climb = 0;
    this.V = v; // speed through the air
    this.bank = 0; // above 0: the turn goes towards +x
    this.w = 0; // roll rate
    this.cl = 0.4;
    this.thr = 0.5;
    this.v = [Math.sin(yaw) * v, 0, Math.cos(yaw) * v]; // over the ground
    this.stalled = 0;
    this.lift = 1; // what damage has left of the wing, the engine and the drag it adds
    this.power = 1;
    this.rag = 1;
  }
  // slowest speed it can hold level flight at, with this many g
  stall(n = 1) {
    const f = this.f;
    return Math.sqrt((2 * n * f.mass * G) / (RHO * f.S * f.clmax * this.lift));
  }
  // radius of the tightest level turn at a speed: held back by the wing, by the bank and by the frame
  radius(V = this.V) {
    const n = Math.min((V / this.stall()) ** 2, 1 / Math.cos(this.f.bank), this.f.g);
    return n > 1.01 ? (V * V) / (G * Math.sqrt(n * n - 1)) : 1e9;
  }
  // o: {yaw, climb (rad), v (m/s), bank: at most, hard: breaks away, roll: asks for this bank itself}
  step(dt, o, wind = [0, 0, 0]) {
    const f = this.f,
      V = Math.max(4, this.V),
      q = 0.5 * RHO * V * V * f.S * this.lift,
      e = wrap(o.yaw - this.yaw),
      max = Math.min(o.hard ? f.snap : f.bank, o.bank ?? 9),
      want = o.roll !== undefined ? o.roll : clamp(Math.atan((V * e * 1.5) / G), -max, max);
    // the ailerons need time to start and stop the roll, and air over them
    const wr = clamp((want - this.bank) * 4.2, -f.roll, f.roll) * (o.hard ? 1.5 : 1) * clamp(V / 14, 0.4, 1.15);
    this.w += (wr - this.w) * Math.min(1, dt / f.rollT);
    this.bank += this.w * dt;
    // enough lift for the turn, and what the climb asks for
    const cb = Math.max(0.3, Math.cos(this.bank)),
      n = clamp((Math.cos(this.climb) + clamp((o.climb - this.climb) * 2.4, -1.1, 1.1) * clamp(V / 16, 0.4, 1.3)) / cb, -0.4, f.g),
      cl = clamp((n * f.mass * G) / q, -0.5, f.clmax);
    this.stalled = (n * f.mass * G) / q > f.clmax * 1.02 ? Math.min(1, this.stalled + dt * 3) : Math.max(0, this.stalled - dt * 3);
    this.cl += (cl - this.cl) * Math.min(1, dt / 0.13);
    const L = q * this.cl,
      D = 0.5 * RHO * V * V * f.S * (f.cd0 * this.rag + f.k * this.cl * this.cl + 0.12 * this.stalled),
      need = D + f.mass * G * Math.sin(this.climb) + f.mass * (o.v - V) * 1.4,
      most = this.power * Math.min(f.pull, f.power / V);
    this.thr += (clamp(need / Math.max(1, most), 0, 1) - this.thr) * Math.min(1, dt / 0.25);
    this.V = Math.max(3, V + ((this.thr * most - D) / f.mass - G * Math.sin(this.climb)) * dt);
    this.climb = clamp(this.climb + ((L * Math.cos(this.bank)) / f.mass - G * Math.cos(this.climb)) * (dt / V), -1.4, 1.2);
    this.yaw = wrap(this.yaw + ((L * Math.sin(this.bank)) / (f.mass * V * Math.max(0.2, Math.cos(this.climb)))) * dt);
    const c = Math.cos(this.climb) * this.V;
    this.v[0] = Math.sin(this.yaw) * c + wind[0];
    this.v[1] = Math.sin(this.climb) * this.V + wind[1];
    this.v[2] = Math.cos(this.yaw) * c + wind[2];
    for (let i = 0; i < 3; i++) this.p[i] += this.v[i] * dt;
    this.n = L / (f.mass * G);
    return this;
  }
  // angle between the way it flies and the nose
  get alpha() {
    return this.cl * 0.17 - 0.02;
  }
}

// An observer quadcopter. tilt: the most it leans, lag: how long it takes to lean over, top: m/s at full lean, up and down: m/s.
export const ROTORS = {
  eye: { mass: 2.3, tilt: 0.62, lag: 0.2, top: 20, up: 6.5, down: 4.5 },
};
export class RotorModel {
  constructor(id, x, y, z, yaw) {
    this.f = ROTORS[id];
    this.p = [x, y, z];
    this.v = [0, 0, 0];
    this.a = [0, 0]; // how far it leans, as acceleration along x and z
    this.yaw = yaw;
    this.wy = 0;
    this.load = 0.5; // how hard the motors work, for the sound
  }
  // to: wanted velocity over the ground. yaw: where the camera should point
  step(dt, to, yaw, wind = [0, 0, 0], turn = 1.6) {
    const f = this.f,
      most = G * Math.tan(f.tilt),
      drag = most / f.top; // at full lean the air holds it back exactly here
    let ax = (to[0] - this.v[0]) * 2.2 + (this.v[0] - wind[0]) * drag,
      az = (to[2] - this.v[2]) * 2.2 + (this.v[2] - wind[2]) * drag;
    const l = Math.hypot(ax, az);
    if (l > most) (ax *= most / l), (az *= most / l);
    const k = Math.min(1, dt / f.lag);
    this.a[0] += (ax - this.a[0]) * k;
    this.a[1] += (az - this.a[1]) * k;
    this.v[0] += (this.a[0] - (this.v[0] - wind[0]) * drag) * dt;
    this.v[2] += (this.a[1] - (this.v[2] - wind[2]) * drag) * dt;
    // leaning costs lift, so it climbs slower on the run
    const lean = Math.hypot(this.a[0], this.a[1]) / most,
      vy = clamp(to[1], -f.down, f.up * (1 - 0.45 * lean)),
      ay = clamp((vy - this.v[1]) * 2.6, -6, 6 * (1 - 0.3 * lean));
    this.v[1] += ay * dt;
    this.load += (clamp(0.5 + ay * 0.05 + lean * 0.3, 0.2, 1) - this.load) * Math.min(1, dt * 8);
    this.wy += (clamp(wrap(yaw - this.yaw) * 2.4, -turn, turn) - this.wy) * Math.min(1, dt * 5);
    this.yaw = wrap(this.yaw + this.wy * dt);
    for (let i = 0; i < 3; i++) this.p[i] += this.v[i] * dt;
    return this;
  }
}

// What is left of one after a hit. It falls with the air holding it back, turns with what is still on it, and lies where it lands.
// how: 'spin' a wing is gone, 'dive' nothing drives or steers it, 'tumble' it is in pieces.
export class Fall {
  constructor(p, v, how, side, span, rnd = Math.random) {
    this.p = p.slice();
    this.v = v.slice();
    this.how = how;
    this.side = side;
    this.t = 0;
    this.roll = 0; // turned since the hit, about its own length, its width and straight up
    this.pitch = 0;
    this.yaw = 0;
    this.w = how === 'spin' ? [side * 2, 0.2, side * 0.3] : how === 'dive' ? [side * 0.5, 0.35, side * 0.2] : [(rnd() - 0.5) * 9, 2 + rnd() * 5, (rnd() - 0.5) * 6];
    this.top = how === 'spin' ? 9.5 / Math.sqrt(span / 2.6) : how === 'dive' ? 1.1 : 9;
    this.term = how === 'dive' ? 46 : how === 'spin' ? 25 : 20; // m/s it ends up falling at
    this.down = false;
  }
  step(dt, ground) {
    if (this.down) return this;
    this.t += dt;
    const v = this.v,
      s = Math.hypot(v[0], v[1], v[2]) || 1,
      d = (G * s) / (this.term * this.term),
      w = this.w;
    if (this.how === 'spin') {
      // the wing that is left still lifts: it winds the wreck round and pulls it into a corkscrew
      w[0] += (this.side * this.top - w[0]) * dt * 1.5;
      w[2] += (this.side * 2.6 - w[2]) * dt * 1.2;
      this.pitch += (0.95 - this.pitch) * dt * 0.9;
      const a = this.t * 3.4;
      v[0] += Math.cos(a) * 7 * dt;
      v[2] += Math.sin(a) * 7 * dt * this.side;
    } else if (this.how === 'dive') this.pitch += (1.15 - this.pitch) * dt * 0.7;
    else this.pitch += w[1] * dt;
    this.roll += w[0] * dt;
    this.yaw += w[2] * dt;
    for (let i = 0; i < 3; i++) v[i] -= v[i] * d * dt;
    v[1] -= G * dt;
    for (let i = 0; i < 3; i++) this.p[i] += v[i] * dt;
    if (this.p[1] < ground) {
      this.p[1] = ground;
      this.hit = s;
      this.down = true;
    }
    return this;
  }
}
