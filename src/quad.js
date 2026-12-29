// Flight dynamics + flight controller. No rendering dependencies, so it can be tested in node.
// Body frame: x right, y up, z back (nose is -z). Motors: 0 rear right, 1 front right, 2 rear left, 3 front left (Betaflight order).
export const RHO = 1.225,
  G = 9.81,
  TAU = Math.PI * 2,
  DEG = Math.PI / 180;
export const VD = 24; // m/s where rotor drag has grown to twice its value at walking pace
// How much more air resistance the game has than the drones in FRAMES, which are set from typical figures for real ones (1).
// It was a setting, Low 0.7, Normal 1, High 1.4. The owner flew with High and liked it: 70 % of the way from Normal to High is
// right for the feel, so everybody has that and the setting is gone. All drag is multiplied by it, nothing else.
export const AIR = 1.28;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const FRAMES = {
  five: {
    name: '5" freestyle',
    mass: 0.72,
    arm: 0.0795,
    inertia: [0.0034, 0.0056, 0.0029],
    kv: 1700,
    R: 0.1,
    propD: 0.127,
    kT: 1.8e-6,
    kQ: 2.45e-8,
    J0: 1.1,
    Jr: 6.6e-6,
    cda: [0.0172, 0.0162, 0.0158],
    cells: 6,
    capacity: 1.85,
    cellR: 0.0021,
    ilim: 85,
    kH: 2.65e-5,
    pid: { r: [79, 21, 38, 103], p: [66, 22, 41, 132], y: [107, 27, 0, 184] },
    idle: 0.05,
    tilt: 30,
    radius: 0.13,
    level: 6,
    payload: 0,
  },
  strike: {
    name: '5" with light payload',
    mass: 0.95,
    arm: 0.0795,
    inertia: [0.0042, 0.0065, 0.0037],
    kv: 1700,
    R: 0.092,
    propD: 0.127,
    kT: 1.95e-6,
    kQ: 2.67e-8,
    J0: 1.1,
    Jr: 6.9e-6,
    cda: [0.023, 0.0178, 0.0204],
    cells: 6,
    capacity: 2.2,
    cellR: 0.0018,
    ilim: 90,
    kH: 2.65e-5,
    pid: { r: [108, 23, 52, 137], p: [91, 24, 55, 177], y: [129, 31, 0, 216] },
    idle: 0.05,
    tilt: 30,
    radius: 0.13,
    level: 6,
    payload: 0.7,
  },
  seven: {
    name: '7" with payload',
    mass: 2.1,
    arm: 0.112,
    inertia: [0.0155, 0.0222, 0.0127],
    kv: 1200,
    R: 0.07,
    propD: 0.178,
    kT: 5.4e-6,
    kQ: 7.75e-8,
    J0: 1.02,
    Jr: 2.4e-5,
    cda: [0.0385, 0.0306, 0.0336],
    cells: 6,
    capacity: 4.4,
    cellR: 0.002,
    ilim: 95,
    kH: 6.05e-5,
    pid: { r: [128, 18, 99, 141], p: [150, 15, 129, 141], y: [178, 35, 0, 178] },
    idle: 0.05,
    tilt: 30,
    radius: 0.18,
    level: 4.5,
    payload: 1,
  },
  // Carries four small grenades and comes home again. mass and inertia are without them, load is what each one adds.
  bomber: {
    name: 'Grenade drone, 7"',
    mass: 1.06,
    load: { n: 4, mass: 0.095, inertia: [0.0004, 0.0009, 0.0007] },
    hover: [0.215, 0.263],
    arm: 0.112,
    inertia: [0.0078, 0.0122, 0.0068],
    kv: 1200,
    R: 0.075,
    propD: 0.178,
    kT: 4.55e-6,
    kQ: 6.5e-8,
    J0: 1.05,
    Jr: 2.1e-5,
    cda: [0.0304, 0.0255, 0.0272],
    cells: 6,
    capacity: 3.4,
    cellR: 0.002,
    ilim: 90,
    kH: 5.05e-5,
    pid: { r: [99, 18, 70, 107], p: [103, 17, 81, 112], y: [143, 31, 0, 162] },
    idle: 0.05,
    tilt: 12,
    radius: 0.17,
    level: 5.5,
    payload: 0,
  },
};

// Throttle that holds each frame still, for the assisted mode and the launch. The grenade drone works its own out in carry().
export const HOVER = { five: 0.2, strike: 0.228, seven: 0.303, bomber: 0.263 };

export const DEFAULT_RATES = {
  five: { type: 'actual', roll: [70, 670, 0], pitch: [70, 670, 0], yaw: [70, 670, 0] },
  strike: { type: 'actual', roll: [70, 670, 0], pitch: [70, 670, 0], yaw: [70, 670, 0] },
  seven: { type: 'actual', roll: [70, 480, 0], pitch: [70, 480, 0], yaw: [70, 400, 0] },
  bomber: { type: 'actual', roll: [70, 670, 0], pitch: [70, 670, 0], yaw: [70, 670, 0] },
};
// Stick -1..1 to deg/s, the same formulas as Betaflight.
export function rateCurve(type, v, x) {
  const a = Math.abs(x);
  if (type === 'actual') {
    // center sensitivity, max rate, expo
    const e = a * (Math.pow(a, 5) * v[2] + a * (1 - v[2]));
    return x * v[0] + Math.sign(x) * Math.max(0, v[1] - v[0]) * e;
  }
  let rc = v[0],
    c = x; // betaflight: rc rate, super rate, expo
  if (v[2]) c = x * Math.pow(a, 3) * v[2] + x * (1 - v[2]);
  if (rc > 2) rc += 14.54 * (rc - 2);
  let r = 200 * rc * c;
  if (v[1]) r /= clamp(1 - Math.abs(c) * v[1], 0.01, 1);
  return clamp(r, -1998, 1998);
}
// Stick 0..1 to throttle, as Betaflight's thr_mid and thr_expo (0..1): flattest at mid, still 0 at the bottom and full at the top.
export function throttleCurve(mid, expo, x) {
  const d = x - mid,
    y = d > 0 ? 1 - mid : mid;
  return y > 0 ? clamp(mid + d * (1 - expo + (expo * d * d) / (y * y)), 0, 1) : clamp(x, 0, 1);
}
// Open circuit voltage per cell as a function of charge left.
const OCV = [3.0, 3.45, 3.62, 3.7, 3.75, 3.79, 3.84, 3.91, 3.99, 4.08, 4.19];
export function ocv(soc) {
  const s = clamp(soc, 0, 1) * 10,
    i = Math.min(9, s | 0);
  return OCV[i] + (OCV[i + 1] - OCV[i]) * (s - i);
}

const MR = [-1, -1, 1, 1],
  MP = [1, -1, 1, -1],
  MY = [-1, 1, 1, -1],
  SPIN = [-1, 1, 1, -1];
const PX = [1, 1, -1, -1],
  PZ = [1, -1, 1, -1];
let seed = 12345;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const gauss = () => rnd() + rnd() + rnd() + rnd() - 2; // sd about 0.58

export class Quad {
  drag = AIR; // only the tests change it: 1 is the plain physical model
  constructor(frame = 'five') {
    this.setFrame(frame);
  }
  setFrame(id, f = FRAMES[id], hk = 1) {
    this.id = id;
    this.f = this.f0 = f; // a build from the workshop has its own copy, see parts.js
    this.hk = hk;
    this.carry(f.load ? f.load.n : 0);
    this.rates = DEFAULT_RATES[id];
    this.reset(0, 0, 0, 0);
  }
  // Frames with a load: this drone now carries n pieces. It gets its own copy of the frame, so no other drone changes.
  carry(n) {
    const b = this.f0,
      l = b.load;
    if (!l) return;
    this.f = { ...b, mass: b.mass + n * l.mass, inertia: b.inertia.map((v, i) => v + n * l.inertia[i]) };
    this.hover = this.hk * (b.hover[0] + ((b.hover[1] - b.hover[0]) * n) / l.n); // for assist mode
  }
  reset(x, y, z, yaw) {
    this.p = [x, y, z];
    this.v = [0, 0, 0];
    this.q = [Math.cos(yaw / 2), 0, Math.sin(yaw / 2), 0];
    this.w = [0, 0, 0];
    this.om = [0, 0, 0, 0];
    this.eff = [1, 1, 1, 1];
    this.vrs = [0, 0, 0, 0];
    this.cmd = [0, 0, 0, 0];
    this.armed = false;
    this.dead = false;
    this.used = 0;
    this.mAh = 0;
    this.sagI = 0;
    this.vbat = this.f.cells * 4.19;
    this.amps = 0;
    this.gy = [0, 0, 0];
    this.gy2 = [0, 0, 0];
    this.dF = [0, 0, 0];
    this.dF2 = [0, 0, 0];
    this.I = [0, 0, 0];
    this.prev = [0, 0, 0];
    this.spS = [0, 0, 0];
    this.spS2 = [0, 0, 0];
    this.spP = [0, 0, 0];
    this.thrS = 0;
    this.thrL = 0;
    this.relax = [0, 0, 0];
    this.wash = 0;
    this.acc = 1;
    this.vib = 0;
    this.hit = 0;
    this.onGround = false;
    this.time = 0;
    this.gust = [0, 0, 0];
    this.motorLoad = 0;
  }
  get speed() {
    const v = this.v;
    return Math.hypot(v[0], v[1], v[2]);
  }
  rotate(x, y, z, o) {
    // body to world
    const [w, a, b, c] = this.q,
      tx = 2 * (b * z - c * y),
      ty = 2 * (c * x - a * z),
      tz = 2 * (a * y - b * x);
    o[0] = x + w * tx + b * tz - c * ty;
    o[1] = y + w * ty + c * tx - a * tz;
    o[2] = z + w * tz + a * ty - b * tx;
    return o;
  }
  // rc: {r,p,y,t, mode}. env: {wind:[x,y,z], turb, ground(x,z)|null, density}
  step(dt, rc, env) {
    const f = this.f,
      q = this.q,
      w = this.w,
      v = this.v,
      om = this.om;
    // rotation matrix
    const [qw, qx, qy, qz] = q;
    const r00 = 1 - 2 * (qy * qy + qz * qz),
      r01 = 2 * (qx * qy - qw * qz),
      r02 = 2 * (qx * qz + qw * qy),
      r10 = 2 * (qx * qy + qw * qz),
      r11 = 1 - 2 * (qx * qx + qz * qz),
      r12 = 2 * (qy * qz - qw * qx),
      r20 = 2 * (qx * qz - qw * qy),
      r21 = 2 * (qy * qz + qw * qx),
      r22 = 1 - 2 * (qx * qx + qy * qy);

    // ---- flight controller ----
    const cmd = this.cmd;
    if (this.armed) this.control(dt, rc, r10, r11, r12);
    else cmd[0] = cmd[1] = cmd[2] = cmd[3] = 0;

    // ---- air ----
    const g = this.gust,
      tb = env.turb,
      k = dt / 0.9;
    for (let i = 0; i < 3; i++) g[i] += -g[i] * k + tb * gauss() * Math.sqrt(k) * 2.2;
    const ax = v[0] - env.wind[0] - g[0],
      ay = v[1] - env.wind[1] - g[1] * 0.6,
      az = v[2] - env.wind[2] - g[2];
    const bx = r00 * ax + r10 * ay + r20 * az,
      by = r01 * ax + r11 * ay + r21 * az,
      bz = r02 * ax + r12 * ay + r22 * az;
    const sp = Math.sqrt(bx * bx + by * by + bz * bz),
      hd = -0.5 * RHO * this.drag,
      hl = hd * Math.sqrt(bx * bx + bz * bz);
    // Along the discs and through them are two separate flows (the cross flow principle). Along: the edge of the
    // frame. Through: the plate and the arms. Adding them as one speed made a level drone glide on.
    let fx = hl * f.cda[0] * bx,
      fy = hd * f.cda[1] * Math.abs(by) * by,
      fz = hl * f.cda[2] * bz;
    let tx = 0,
      ty = 0,
      tz = 0;

    // ---- rotors ----
    const Ke = 60 / (TAU * f.kv),
      A = (Math.PI * f.propD * f.propD) / 4,
      Rp = f.propD / 2,
      vb = this.vbat;
    let pack = 0,
      H = 0,
      wash = 0,
      load = 0;
    for (let i = 0; i < 4; i++) {
      const px = PX[i] * f.arm,
        pz = PZ[i] * f.arm,
        o = om[i];
      const cur = this.armed ? clamp((cmd[i] * vb - Ke * o) / f.R, -25, f.ilim) : clamp((-Ke * o) / (f.R * 6), -8, 0);
      const vax = by + (w[2] * px - w[0] * pz); // air speed through the disc, climbing is positive
      const vlx = bx + w[1] * pz,
        vlz = bz - w[1] * px,
        vlat = Math.sqrt(vlx * vlx + vlz * vlz);
      const n = Math.max(o / TAU, 5),
        J = vax / (n * f.propD);
      let ct = 1,
        cq = 1;
      const T0 = f.kT * o * o;
      if (J > 0) {
        ct = 1 - J / f.J0;
        cq = J < f.J0 ? 1 - 0.55 * (J / f.J0) * (J / f.J0) : Math.max(-0.5, 0.45 - 1.6 * (J / f.J0 - 1));
        // Faster than the prop can screw itself along, it brakes. More rpm must still mean less braking, or the controls
        // reverse when the throttle is cut at speed, so past 1.6 times zero thrust the curve continues as a straight line.
        const zt = (vax * TAU) / (f.propD * f.J0);
        if (o < 0.625 * zt) ct = o > 1 ? (0.25 * zt * o - 0.390625 * zt * zt) / (o * o) : 0;
      } else {
        const vh = Math.sqrt(T0 / (2 * RHO * A)) + 0.4,
          x = -vax / vh;
        ct = 1 + 0.12 * Math.min(x, 1.5);
        cq = 1 - 0.1 * Math.min(x, 1);
        const e = (x - 1.1) / 0.55,
          b = Math.exp(-e * e) * clamp(1.15 - vlat / (1.6 * vh), 0, 1); // vortex ring: own wake comes back up
        const lam = dt * 95;
        this.vrs[i] += -this.vrs[i] * lam + gauss() * Math.sqrt(2 * lam) * 1.72;
        ct -= b * (0.22 + 0.17 * this.vrs[i]);
        wash += b * 0.25;
      }
      if (o > 60) {
        const mu = vlat / (o * Rp);
        ct += Math.min(0.28, 1.7 * mu * mu);
      }
      if (env.ground) {
        // ground effect
        const hgt = Math.max(0.03, this.p[1] - env.groundY),
          rr = Rp / (4 * hgt);
        if (rr > 0.03) ct *= Math.min(1.35, 1 / (1 - Math.min(rr * rr * 2, 0.26)));
      }
      const T = T0 * ct * this.eff[i],
        Qa = f.kQ * o * o * cq * (0.4 + 0.6 * this.eff[i]);
      const Qm = Ke * cur,
        fr = o > 1 ? 0.0009 : 0;
      om[i] = Math.max(0, o + ((Qm - Qa - fr) / f.Jr) * dt);
      fy += T;
      tx += -pz * T;
      tz += px * T;
      ty += -SPIN[i] * Qm;
      H += SPIN[i] * f.Jr * o;
      // In-plane rotor drag: the disc throws the air it meets sideways down with it, more and more of it with speed.
      // It follows the rpm, so it stops a level drone and lets go when the throttle is cut.
      const kh = f.kH * o * (1 + vlat / VD) * this.drag;
      fx -= kh * vlx;
      fz -= kh * vlz;
      tx += kh * vlz * -0.012;
      tz += kh * vlx * 0.012; // blade flapping tips the disc back
      if (this.eff[i] < 0.98) {
        const ph = this.time * o,
          im = (1 - this.eff[i]) * o * o * 4e-7;
        fx += im * Math.cos(ph);
        fz += im * Math.sin(ph);
        tz += im * 0.01 * Math.cos(ph);
        tx += im * 0.01 * Math.sin(ph);
      }
      pack += cmd[i] * cur;
      load += cur;
    }
    this.wash += (wash - this.wash) * dt * 12;
    this.motorLoad += (load / 4 / f.ilim - this.motorLoad) * dt * 30;

    // ---- battery ----
    pack = Math.max(0, pack) + (f.aux || 1.3);
    this.amps += (pack - this.amps) * dt * 20;
    this.sagI += (pack - this.sagI) * dt * 1.2; // slow polarisation part
    this.used += (pack * dt) / 3600;
    const soc = 1 - this.used / f.capacity;
    const vt = f.cells * (ocv(soc) - f.cellR * (0.7 * pack + 0.5 * this.sagI));
    this.vbat += (Math.max(0, vt) - this.vbat) * Math.min(1, dt * 400);
    this.soc = soc;

    // ---- contact with the ground ----
    let cfx = 0,
      cfy = 0,
      cfz = 0;
    this.onGround = false;
    if (env.ground) {
      for (let i = 0; i < 6; i++) {
        const lx = i < 4 ? PX[i] * f.arm * 1.15 : 0,
          lz = i < 4 ? PZ[i] * f.arm * 1.15 : i === 4 ? -f.arm * 0.9 : 0,
          ly = i < 4 ? -0.02 : i === 4 ? 0.02 : 0.055;
        const wx = r00 * lx + r01 * ly + r02 * lz,
          wy = r10 * lx + r11 * ly + r12 * lz,
          wz = r20 * lx + r21 * ly + r22 * lz;
        const X = this.p[0] + wx,
          Y = this.p[1] + wy,
          Z = this.p[2] + wz,
          pen = env.ground(X, Z) - Y;
        if (pen <= 0) continue;
        this.onGround = true;
        const wwx = r00 * w[0] + r01 * w[1] + r02 * w[2],
          wwy = r10 * w[0] + r11 * w[1] + r12 * w[2],
          wwz = r20 * w[0] + r21 * w[1] + r22 * w[2];
        const cx = v[0] + wwy * wz - wwz * wy,
          cy = v[1] + wwz * wx - wwx * wz,
          cz = v[2] + wwx * wy - wwy * wx;
        const N = clamp(f.mass * (2600 * Math.min(pen, 0.12) - 34 * cy), 0, f.mass * 420),
          vt2 = Math.sqrt(cx * cx + cz * cz) + 0.05,
          mu = (0.62 * N) / vt2;
        const Fx = -mu * cx,
          Fz = -mu * cz;
        cfx += Fx;
        cfy += N;
        cfz += Fz;
        const Tx = wy * Fz - wz * N,
          Ty = wz * Fx - wx * Fz,
          Tz = wx * N - wy * Fx;
        tx += r00 * Tx + r10 * Ty + r20 * Tz;
        ty += r01 * Tx + r11 * Ty + r21 * Tz;
        tz += r02 * Tx + r12 * Ty + r22 * Tz;
        if (-cy > this.hit) this.hit = -cy;
      }
      if (this.onGround) {
        const d = 0.4 * dt;
        w[0] *= 1 - d * 8;
        w[1] *= 1 - d * 8;
        w[2] *= 1 - d * 8;
      }
    }

    // ---- integrate ----
    const m = f.mass,
      Fx = r00 * fx + r01 * fy + r02 * fz + cfx,
      Fy = r10 * fx + r11 * fy + r12 * fz + cfy,
      Fz = r20 * fx + r21 * fy + r22 * fz + cfz;
    this.acc = Math.sqrt(Fx * Fx + Fy * Fy + Fz * Fz) / m / G;
    v[0] += (Fx / m) * dt;
    v[1] += (Fy / m - G) * dt;
    v[2] += (Fz / m) * dt;
    this.p[0] += v[0] * dt;
    this.p[1] += v[1] * dt;
    this.p[2] += v[2] * dt;
    const [Ix, Iy, Iz] = f.inertia,
      da = 0.00002 + 0.000012 * sp;
    const lx = Ix * w[0],
      ly = Iy * w[1] + H,
      lz = Iz * w[2];
    w[0] += ((tx - (w[1] * lz - w[2] * ly) - da * w[0]) / Ix) * dt;
    w[1] += ((ty - (w[2] * lx - w[0] * lz) - da * w[1]) / Iy) * dt;
    w[2] += ((tz - (w[0] * ly - w[1] * lx) - da * w[2]) / Iz) * dt;
    const hx = (w[0] * dt) / 2,
      hy = (w[1] * dt) / 2,
      hz = (w[2] * dt) / 2;
    const nw = qw - qx * hx - qy * hy - qz * hz,
      nx = qx + qw * hx + qy * hz - qz * hy,
      ny = qy + qw * hy + qz * hx - qx * hz,
      nz = qz + qw * hz + qx * hy - qy * hx;
    const il = 1 / Math.sqrt(nw * nw + nx * nx + ny * ny + nz * nz);
    q[0] = nw * il;
    q[1] = nx * il;
    q[2] = ny * il;
    q[3] = nz * il;
    this.time += dt;
  }
  control(dt, rc, ux, uy, uz) {
    // (ux,uy,uz) is world up seen in the body frame
    const f = this.f,
      w = this.w,
      R2D = 1 / DEG,
      ra = this.rates,
      out = this._o || (this._o = [0, 0, 0]);
    const rate = [-w[2] * R2D, -w[0] * R2D, -w[1] * R2D];
    let thr = clamp(rc.t, 0, 1),
      sp0 = rateCurve(ra.type, ra.roll, rc.r),
      sp1 = rateCurve(ra.type, ra.pitch, rc.p),
      sp2 = rateCurve(ra.type, ra.yaw, rc.y);
    if (rc.mode !== 'acro') {
      // self levelling
      const roll = Math.atan2(-ux, uy) * R2D,
        pitch = Math.atan2(uz, Math.sqrt(ux * ux + uy * uy)) * R2D,
        lim = rc.mode === 'assist' ? 44 : 58, // assist: 38 until AIR came. 44 gives the same top speed, or he cannot catch a rider
        gl = f.level;
      sp0 = clamp((rc.r * lim - roll) * gl, -400, 400);
      sp1 = clamp((rc.p * lim - pitch) * gl, -400, 400);
      if (rc.mode === 'assist') {
        sp2 = rc.y * 130;
        const want = (rc.t - 0.5) * 16,
          e = want - this.v[1];
        this.vi = clamp((this.vi || 0) + e * dt * 0.09, -0.3, 0.4);
        thr = clamp((this.hover || 0.27) / Math.max(0.55, uy) + e * 0.07 + this.vi, 0.02, 0.95);
      }
    }
    this.thrS += (thr - this.thrS) * Math.min(1, dt * 260);
    this.thrL += (this.thrS - this.thrL) * dt * 22;
    const ag = 1 + Math.min(3, Math.abs(this.thrS - this.thrL) * 8);
    const s = [sp0, sp1, sp2],
      pid = [f.pid.r, f.pid.p, f.pid.y],
      kr = Math.min(1, dt * TAU * 45),
      kg = Math.min(1, dt * TAU * 260),
      kd = Math.min(1, dt * TAU * 95);
    const tpa = this.thrS > 0.35 ? 1 - (0.65 * (this.thrS - 0.35)) / 0.65 : 1;
    for (let i = 0; i < 3; i++) {
      this.spS[i] += (s[i] - this.spS[i]) * kr;
      this.spS2[i] += (this.spS[i] - this.spS2[i]) * kr;
      const set = this.spS2[i],
        ff = (set - this.spP[i]) / dt;
      this.spP[i] = set;
      this.gy[i] += (rate[i] + gauss() * 2.2 - this.gy[i]) * kg;
      this.gy2[i] += (this.gy[i] - this.gy2[i]) * Math.min(1, dt * TAU * 500);
      const gy = this.gy2[i],
        e = set - gy,
        d = (gy - this.prev[i]) / dt;
      this.prev[i] = gy;
      this.dF[i] += (d - this.dF[i]) * kd;
      this.dF2[i] += (this.dF[i] - this.dF2[i]) * kd;
      this.relax[i] += (set - this.relax[i]) * Math.min(1, dt * TAU * 15);
      const rx = Math.max(0, 1 - Math.abs(set - this.relax[i]) / 40);
      this.I[i] = clamp(this.I[i] + 0.244381 * pid[i][1] * e * dt * rx * ag, -400, 400);
      const lim = i < 2 ? 500 : 400;
      out[i] =
        clamp(
          0.032029 * pid[i][0] * e +
            this.I[i] -
            0.000529 * pid[i][2] * this.dF2[i] * tpa +
            0.00013754 * pid[i][3] * ff * (rc.mode === 'acro' ? 1 : 0),
          -lim,
          lim,
        ) / 1000;
    }
    let lo = 9,
      hi = -9;
    const c = this.cmd;
    for (let i = 0; i < 4; i++) {
      const m = out[0] * MR[i] + out[1] * MP[i] + out[2] * MY[i];
      c[i] = m;
      if (m < lo) lo = m;
      if (m > hi) hi = m;
    }
    let T = this.thrS;
    const rg = hi - lo;
    if (rg > 1) {
      for (let i = 0; i < 4; i++) c[i] /= rg;
      lo /= rg;
      hi /= rg;
    }
    T = clamp(T, -lo, 1 - hi); // airmode
    for (let i = 0; i < 4; i++) c[i] = f.idle + (1 - f.idle) * clamp(T + c[i], 0, 1);
  }
}
