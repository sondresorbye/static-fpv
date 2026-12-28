import * as T from 'three';
import { clamp, lerp, rng, Geo, matte } from './util.js';
import { boxHit } from './world.js';
import { Soldiers } from './soldier.js';
import { standing } from './ruins.js';
import { eyeAt } from './danger.js';
const R = rng(99),
  rr = (a, b) => a + R() * (b - a);
// Invented vehicles. Forward is +z. Every number here is a game number.
const wheels = (g, xs, zs, r, w) => {
  for (const x of xs) for (const z of zs) g.cyl(x, r, z, r, w, '#1d1b19', 12, 'x').cyl(x * 1.02, r, z, r * 0.5, w, '#4b4a40', 8, 'x');
};
const tracks = (g, x, L, h, w) => {
  for (const s of [-1, 1]) {
    g.box(s * x, h * 0.52, 0, w, h * 0.72, L * 0.86, '#23211e', 1, 1.12).box(s * x, h * 0.95, 0, w * 1.12, 0.09, L * 1.02, '#4a4f38');
    for (let i = 0; i < 6; i++) g.cyl(s * x * 1.02, h * 0.36, (i / 5 - 0.5) * L * 0.72, h * 0.34, w * 1.06, '#3b3a32', 10, 'x');
  }
};
const TYPES = {
  tank: {
    hp: 100,
    name: 'Tank',
    size: [3.5, 2.5, 6.9],
    pts: 300,
    range: 190,
    gun: 3,
    make(h, t) {
      const c = '#515739',
        d = '#454b32';
      tracks(h, 1.42, 6.6, 1.15, 0.56);
      h.box(0, 1.0, 0, 2.2, 0.85, 6.4, c, 1, 0.94).box(0, 1.42, -0.5, 3.3, 0.22, 5.2, d).box(0, 1.28, 2.75, 3.1, 0.5, 1.3, c, 1, 0.15, 0, -0.5);
      h.box(0, 1.62, -2.3, 2.6, 0.22, 1.5, '#3a3f2b');
      for (const s of [-1, 1]) h.cyl(s * 0.9, 1.5, -3.35, 0.3, 1.2, '#5a5238', 10, 'x').box(s * 1.72, 0.95, 0.2, 0.06, 0.55, 4.6, '#3c402c');
      t.cyl(0, 0.36, 0, 1.45, 0.72, c, 12, 'y', 1.05)
        .box(0, 0.4, 0.85, 2.1, 0.62, 1.1, d, 0.8, 0.5)
        .box(0, 0.45, -1.35, 2.1, 0.5, 0.8, '#555033')
        .cyl(0.45, 0.85, -0.15, 0.36, 0.26, d, 10)
        .cyl(-0.5, 0.82, 0.05, 0.3, 0.2, d, 10);
      t.cyl(0, 0.42, 3.4, 0.1, 4.6, '#3e4330', 8, 'z').cyl(0, 0.42, 2.9, 0.16, 0.8, '#3e4330', 8, 'z');
      t.box(0.45, 1.12, 0.35, 0.1, 0.12, 1.2, '#22231d');
      for (const s of [-1, 1]) for (const z of [-1.4, 1.1]) t.box(s * 1.15, 1.35, z, 0.05, 1.25, 0.05, '#403c33');
      for (let i = 0; i < 9; i++) t.box((i - 4) * 0.33, 1.98, -0.15, 0.05, 0.05, 3.3, '#4a463b');
      for (let i = 0; i < 8; i++) t.box(0, 2.0, (i - 3.5) * 0.45 - 0.15, 2.8, 0.05, 0.05, '#4a463b');
    },
    ty: 1.5,
  },
  ifv: {
    hp: 58,
    name: 'Armored carrier',
    size: [3.0, 2.2, 6.4],
    pts: 200,
    range: 170,
    gun: 4,
    make(h, t) {
      const c = '#596041';
      tracks(h, 1.25, 6.0, 1.0, 0.44);
      h.box(0, 1.15, -0.3, 2.9, 0.85, 5.5, c, 0.9, 0.96).box(0, 1.05, 2.75, 2.7, 0.7, 1.5, c, 0.9, 0.1, 0, -0.6);
      h.box(0.5, 1.63, -2, 0.9, 0.1, 1.1, '#464c33').box(-0.5, 1.63, -2, 0.9, 0.1, 1.1, '#464c33');
      t.cyl(0, 0.28, 0, 0.85, 0.56, '#4c5337', 10, 'y', 0.6)
        .cyl(0, 0.32, 1.5, 0.05, 2.2, '#2f3225', 6, 'z')
        .box(0.3, 0.6, 0.1, 0.18, 0.14, 0.9, '#33362a');
    },
    ty: 1.58,
  },
  truck: {
    hp: 24,
    name: 'Supply truck',
    size: [2.6, 3.0, 7.6],
    pts: 120,
    make(h) {
      const c = '#5b6242';
      wheels(h, [-1.05, 1.05], [2.4, -1.2, -2.5], 0.56, 0.4);
      h.box(0, 0.95, 0, 1.1, 0.3, 7.2, '#2a2a26')
        .box(0, 1.75, 2.45, 2.35, 1.5, 1.7, c, 0.92, 0.86)
        .box(0, 1.25, 3.5, 2.1, 0.75, 0.7, c)
        .box(0, 2.05, 3.28, 2.0, 0.6, 0.1, '#15191b', 0.95)
        .box(1.17, 2.05, 2.5, 0.06, 0.5, 0.9, '#15191b')
        .box(-1.17, 2.05, 2.5, 0.06, 0.5, 0.9, '#15191b')
        .box(0, 1.35, -1.3, 2.5, 0.6, 4.6, '#4c5238')
        .box(0, 2.35, -1.3, 2.5, 1.45, 4.6, '#66694c', 0.84, 1);
      for (const s of [-0.8, 0.8]) h.box(s, 1.2, 3.88, 0.25, 0.2, 0.05, '#d9d5b8');
    },
  },
  uaz: {
    hp: 14,
    name: 'Jeep',
    size: [1.9, 1.9, 4.0],
    pts: 80,
    make(h) {
      const c = '#6a6c50';
      wheels(h, [-0.78, 0.78], [1.25, -1.2], 0.4, 0.28);
      h.box(0, 0.95, 0, 1.75, 0.6, 3.9, c)
        .box(0, 1.55, -0.55, 1.65, 0.75, 2.5, c, 0.9, 0.86)
        .box(0, 1.55, 0.72, 1.45, 0.5, 0.06, '#14181a')
        .box(0.82, 1.58, -0.5, 0.05, 0.42, 1.9, '#14181a')
        .box(-0.82, 1.58, -0.5, 0.05, 0.42, 1.9, '#14181a');
    },
  },
  jammer: {
    hp: 12, // thin boxes, cables and a mast: close is enough
    name: 'Jammer',
    size: [2.7, 3.3, 11.2],
    pts: 400,
    make(h, t) {
      const c = '#565c42';
      h.at(0, 0, 1.7); // the trailer behind it is half of its length
      wheels(h, [-1.05, 1.05], [2.4, -1.2, -2.5], 0.56, 0.4);
      h.box(0, 0.95, 0, 1.1, 0.3, 7.2, '#2a2a26')
        .box(0, 1.75, 2.45, 2.35, 1.5, 1.7, c, 0.92, 0.86)
        .box(0, 2.05, 3.28, 2.0, 0.6, 0.1, '#15191b')
        .box(0, 2.2, -1.3, 2.6, 2.1, 4.7, '#4f553d')
        .box(1.32, 2.2, -1.3, 0.05, 1.4, 1.2, '#393e2d')
        .box(0, 3.36, 0.55, 1.5, 0.22, 0.7, '#3b4030')
        .box(0, 3.3, -3.0, 2.2, 0.1, 1.1, '#3b4030');
      // the generator on its own trailer, with the exhaust that smokes, and the cable to it
      wheels(h, [-0.85, 0.85], [-6.1], 0.42, 0.26);
      h.box(0, 0.62, -5.0, 0.12, 0.1, 2.6, '#2a2a26')
        .box(0, 1.25, -6.1, 1.6, 1.15, 2.1, '#5f5f49', 0.96, 0.96)
        .box(0.81, 1.25, -6.1, 0.04, 0.75, 1.4, '#23241f')
        .box(-0.81, 1.25, -6.1, 0.04, 0.75, 1.4, '#23241f')
        .cyl(0.5, 2.05, -6.7, 0.07, 0.6, '#1f1e1b', 6)
        .cyl(-0.45, 1.5, -4.4, 0.05, 1.9, '#17181a', 5, 'z');
      // legs that hold it steady, and the mast: tall, pale and full of antennas, so that it is known from far away
      for (const s of [-1, 1]) for (const z of [0.7, -3.4]) h.box(s * 1.65, 0.75, z, 0.75, 0.12, 0.16, '#3a3f2e').box(s * 1.95, 0.4, z, 0.12, 0.8, 0.12, '#3a3f2e').box(s * 1.95, 0.04, z, 0.5, 0.08, 0.5, '#2a2a26');
      const P = '#8b8b80',
        W = '#d2d1c4';
      t.cyl(0, 1.7, 0, 0.17, 3.4, P, 8).cyl(0, 4.5, 0, 0.11, 2.6, W, 8).cyl(0, 6.6, 0, 0.07, 2.0, P, 8);
      for (const [y, l] of [[5.7, 3.8], [4.3, 3.0]]) {
        t.box(0, y, 0, l, 0.13, 0.13, P);
        for (const x of [-0.5, -0.17, 0.17, 0.5]) t.cyl(x * l, y + 0.75, 0, 0.075, 1.5, W, 6);
      }
      for (const [a, x, z] of [[0, 0, 0.36], [Math.PI, 0, -0.36], [Math.PI / 2, 0.36, 0], [-Math.PI / 2, -0.36, 0]]) t.at(x, 3.3, z, a).box(0, 0, 0, 0.62, 1.2, 0.12, W).box(0, 0, 0.07, 0.5, 1.05, 0.03, '#9a998c');
      t.at(0, 0, 0);
    },
    ty: 3.2,
    tz: -0.6,
  },
  gun: {
    hp: 34,
    name: 'Field gun',
    size: [2.6, 1.8, 6.5],
    pts: 150,
    make(h, t) {
      const c = '#4f5539';
      wheels(h, [-1.05, 1.05], [0], 0.62, 0.35);
      h.box(0, 0.75, 0, 1.7, 0.3, 0.9, c);
      for (const s of [-1, 1]) {
        h.at(0, 0, 0, s * 0.32)
          .box(s * 0.35, 0.35, -2.2, 0.18, 0.2, 4, c)
          .at(0, 0, 0);
      }
      h.box(0, 1.35, 0.35, 2.0, 1.1, 0.07, '#474d34');
      t.set(new T.Matrix4().makeRotationX(-0.42))
        .cyl(0, 0.2, 1.9, 0.12, 4.4, '#3e4330', 8, 'z')
        .cyl(0, 0.2, 4.1, 0.2, 0.5, '#33372a', 8, 'z')
        .box(0, 0.1, -0.5, 0.42, 0.5, 1.2, c);
    },
    ty: 1.1,
  },
  crates: {
    hp: 10,
    name: 'Ammo dump',
    size: [4.2, 1.7, 3.2],
    pts: 150,
    boom: 2.2,
    make(h) {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++)
          for (let k = 0; k < 3; k++)
            if (R() < 0.86 || !k) h.box((i - 1.5) * 1.02, 0.27 + k * 0.54, (j - 1) * 1.02, 0.96, 0.5, 0.94, R() > 0.5 ? '#5f5b3b' : '#6e6140');
      h.box(0.3, 1.72, 0.2, 3.4, 0.1, 2.4, '#4a5136', 0.9, 0.9);
    },
  },
};
export { TYPES };
let geoCache = {};
const mats = {};
function geom(type) {
  if (geoCache[type]) return geoCache[type];
  const h = new Geo().at(0, 0, 0),
    t = new Geo().at(0, 0, 0);
  TYPES[type].make(h, t);
  return (geoCache[type] = { h: h.build(), t: t.p.length ? t.build() : null });
}

export class Vehicle {
  constructor(U, type, x, z, yaw, o = {}) {
    if (!mats.live) {
      mats.live = matte({ local: true });
      mats.dead = matte({ local: true, color: 0x2e2a27 });
    }
    this.U = U;
    this.type = type;
    this.d = TYPES[type];
    this.hp = this.d.hp;
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.v = 0;
    this.want = o.speed || 0;
    this.path = o.path || null;
    this.pi = 0;
    this.reach = o.reach || 0; // a jammer: metres to the edge of its bubble, 0 is the usual (signal.js)
    this.alive = true;
    this.tag = o.tag;
    this.o = new T.Group();
    const g = geom(type);
    this.hull = new T.Mesh(g.h, mats.live);
    this.hull.castShadow = this.hull.receiveShadow = true;
    this.o.add(this.hull);
    if (g.t) {
      this.tur = new T.Mesh(g.t, mats.live);
      this.tur.castShadow = true;
      this.tur.position.set(0, this.d.ty, this.d.tz || 0);
      this.o.add(this.tur);
    }
    U.scene.add(this.o);
    this.box = { x, z, y0: 0, y1: 1, hx: this.d.size[0] / 2, hz: this.d.size[2] / 2, c: 1, s: 0 };
    this.n = new T.Vector3();
    this.q = new T.Quaternion();
    this.fire = R() * 2;
    this.dust = 0;
    this.place();
    this.sparkle = 0;
  }
  place() {
    const w = this.U.world,
      y = w.height(this.x, this.z);
    this.y = this.y === undefined ? y : lerp(this.y, y, 0.25);
    w.slope(this.x, this.z, this.n);
    this.sn = this.sn ? this.sn.lerp(this.n, 0.12).normalize() : this.n.clone();
    this.o.position.set(this.x, this.y, this.z);
    this.q.setFromUnitVectors(UP, this.sn);
    this.o.quaternion.setFromAxisAngle(UP, this.yaw).premultiply(this.q);
    const b = this.box;
    b.x = this.x;
    b.z = this.z;
    b.y0 = this.y;
    b.y1 = this.y + this.d.size[1];
    b.c = Math.cos(this.yaw);
    b.s = Math.sin(this.yaw);
  }
  update(dt, drone) {
    if (this.toss) {
      const t = this.toss;
      t.v[1] -= 9.8 * dt;
      for (let i = 0; i < 3; i++) t.p[i] += t.v[i] * dt;
      t.r += t.w * dt;
      const g = this.U.world.height(t.p[0], t.p[2]) + 0.3;
      this.tur.position.set(...t.p);
      this.tur.rotation.set(t.r, t.r * 0.6, 0);
      if (t.p[1] < g && t.v[1] < 0) {
        t.p[1] = g;
        this.tur.position.y = g;
        this.toss = null;
      }
    }
    if (!this.alive) return;
    this.flee(dt, drone);
    if (this.path) {
      const p = this.path[this.pi];
      if (!p) {
        this.arrived = true;
        this.want = 0;
        this.v = Math.max(0, this.v - 5 * dt);
      } else {
        const dx = p[0] - this.x,
          dz = p[1] - this.z,
          d = Math.hypot(dx, dz);
        if (d < 5) this.pi++;
        let a = Math.atan2(dx, dz) - this.yaw;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        this.yaw += clamp(a, -0.9 * dt, 0.9 * dt);
        let want = this.want * (this.run > 0 ? 1.65 : 1) * (1 - Math.min(0.6, Math.abs(a)));
        for (const u of this.U.vehicles)
          if (u !== this && Math.abs(u.x - this.x) < 16 && Math.abs(u.z - this.z) < 16) {
            const fx = u.x - this.x,
              fz = u.z - this.z,
              f = fx * Math.sin(this.yaw) + fz * Math.cos(this.yaw),
              s = fx * Math.cos(this.yaw) - fz * Math.sin(this.yaw);
            if (f > 0 && f < 14 && Math.abs(s) < 3) {
              const e = this.path[this.path.length - 1],
                t = u.arrived && u.path && u.path[u.path.length - 1];
              // parked where this one is going: the end of the queue is also there. Parked on the way to somewhere else: go round, like a wreck
              if (u.alive && t && Math.hypot(t[0] - e[0], t[1] - e[1]) < 5) this.pi = this.path.length;
              else if (u.alive && !t) want = Math.min(want, u.v * 0.8);
              else {
                this.yaw += (s > 0 ? -1 : 1) * 0.7 * dt;
                want = Math.min(want, 4.5);
              }
            }
          }
        this.v += clamp(want - this.v, -5 * dt, 1.8 * dt);
      }
    }
    if (this.v > 0.05) {
      this.x += Math.sin(this.yaw) * this.v * dt;
      this.z += Math.cos(this.yaw) * this.v * dt;
      this.place();
      this.dust += dt * this.v;
      if (this.dust > 2.2) {
        this.dust = 0;
        this.U.fx.emit(
          this.x - Math.sin(this.yaw) * 3,
          this.y + 0.4,
          this.z - Math.cos(this.yaw) * 3,
          rr(-0.5, 0.5),
          0.7,
          rr(-0.5, 0.5),
          0.8,
          3.4,
          2.6,
          [0.3, 0.26, 0.19],
          [0.36, 0.32, 0.25],
          0.3,
          { drag: 0.8 },
        );
      }
    }
    if (this.type === 'jammer') {
      // the mast is halfway down while it drives, and the generator smokes
      this.tur.rotation.y += dt * 0.4;
      this.tur.position.y += clamp(this.d.ty - (this.v > 0.3 ? 1.6 : 0) - this.tur.position.y, -dt * 0.8, dt * 0.8);
      if ((this.puff = (this.puff || 0) - dt) < 0) {
        this.puff = 0.22;
        const c = Math.cos(this.yaw),
          s = Math.sin(this.yaw);
        this.U.fx.emit(this.x + 0.5 * c - 5 * s, this.y + 2.5, this.z - 0.5 * s - 5 * c, rr(-0.2, 0.2), rr(1.4, 2), rr(-0.2, 0.2), 0.3, 2.1, 2.8, [0.1, 0.095, 0.09], [0.2, 0.2, 0.2], 0.42, { drag: 0.6, wind: 0.7 });
      }
    }
    if (this.crew && !this.crew.alive) return void ((this.alive = false), (this.quiet = this.crew.by !== 'drone')); // nobody left at the gun. quiet: not the player's doing
    if (this.d.gun && drone && drone.active && !this.own) {
      const dx = drone.p[0] - this.x,
        dy = drone.p[1] - this.y - 2,
        dz = drone.p[2] - this.z,
        d = Math.hypot(dx, dy, dz);
      const far = this.d.range * this.U.hear * this.U.eye;
      if (d < far) {
        let a = Math.atan2(dx, dz) - this.yaw - this.tur.rotation.y;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        const D = this.d,
          T = this.U.threats,
          w = D.rate || 0.7,
          up = Math.atan2(dy, Math.hypot(dx, dz)),
          top = D.arc ? D.ty + 0.05 : 2.5, // height of the muzzle
          b = this.yaw + this.tur.rotation.y;
        this.tur.rotation.y += clamp(a, -w * dt, w * dt);
        if (D.arc) {
          this.tur.rotation.y = clamp(this.tur.rotation.y, -D.arc, D.arc);
          // the barrel drops while the belt is changed
          const lift = this.gun && !this.gun.s && this.gun.t > 0.3 ? 0.35 : -clamp(up, -0.1, D.steep);
          this.tur.rotation.x += (lift - this.tur.rotation.x) * Math.min(1, dt * 7);
        }
        this.fire -= dt;
        if (this.fire < 0) {
          this.fire = 0.25;
          this.los = T.clear(this.x + Math.sin(b), this.y + top, this.z + Math.cos(b));
        }
        if (Math.abs(a) < 0.2 && d < far * 0.85 && up < (D.steep || 9))
          T.engage(this, D.wpn || 'cannon', this.x + Math.sin(b) * 1.3, this.y + top, this.z + Math.cos(b) * 1.3, this.los, dt);
      } else this.tur.rotation.y *= 1 - dt * 0.4;
    }
  }
  // The driver has seen the drone: he steps on it. Tanks and carriers throw out smoke once.
  flee(dt, drone) {
    this.run = (this.run || 0) - dt;
    this.eyes = (this.eyes ?? R()) - dt;
    if (this.eyes > 0 || this.own || !drone || !drone.active) return;
    this.eyes = 0.4;
    const T = this.U.threats,
      d = Math.hypot(drone.p[0] - this.x, drone.p[2] - this.z);
    if (!T || d > 105 * this.U.eye || !T.clear(this.x, this.y + 2.6, this.z)) return;
    this.run = 4;
    if (this.d.gun && this.type !== 'nest' && !this.smoked && d < 85) {
      this.smoked = 1;
      const a = Math.atan2(drone.p[0] - this.x, drone.p[2] - this.z);
      for (let i = 0; i < 16; i++) {
        const b = a + (i / 15 - 0.5) * 1.5,
          r = rr(5, 9);
        this.U.fx.emit(this.x + Math.sin(b) * r, this.y + rr(0.5, 2), this.z + Math.cos(b) * r, Math.sin(b) * 2, rr(0.3, 1.2), Math.cos(b) * 2, 1, rr(4, 6), rr(3.5, 6), [0.42, 0.43, 0.44], [0.55, 0.56, 0.57], 0.5, { drag: 1.2, wind: 0.6, fade: 0.1 });
      }
    }
  }
  damage(n, p) {
    if (!this.alive) return false;
    this.hp -= n;
    if (this.hp > 0) {
      if (this.want) this.want *= 0.65;
      return false;
    }
    this.alive = false;
    this.v = 0;
    this.hull.material = mats.dead;
    if (this.tur) this.tur.material = mats.dead;
    const F = this.U.fx,
      k = this.d.boom || (this.type === 'tank' ? 1.5 : 1.1);
    F.blast(this.x, this.y + 1, this.z, k, { metal: 1 });
    F.fires.push({ x: this.x, y: this.y + 1.2, z: this.z, s: this.type === 'crates' ? 1.5 : 1.15, rate: 16, life: 150, t: 0 });
    if (this.type === 'tank' && R() < 0.75) {
      this.o.updateMatrixWorld();
      this.U.scene.attach(this.tur);
      const q = this.tur.position;
      this.toss = { p: [q.x, q.y, q.z], v: [rr(-3, 3), rr(9, 14), rr(-3, 3)], r: 0, w: rr(-3, 3) };
    }
    if (this.type === 'crates') this.o.scale.y = 0.35;
    return true;
  }
  remove() {
    this.U.scene.remove(this.o);
    if (this.tur) this.U.scene.remove(this.tur);
  }
}
const UP = new T.Vector3(0, 1, 0);

export class Units {
  constructor(scene, world, fx) {
    this.scene = scene;
    this.world = world;
    this.fx = fx;
    this.vehicles = [];
    this.men = [];
    this.range = 130;
    this.hear = 1; // how far away the drone is heard, from the propellers it is built with
    this.threats = null; // everything that is fired at the drone, see threats.js
    this.soldiers = new Soldiers(scene, world); // drawing and animation, see soldier.js
    this.shots = [];
    this.cross = 1;
  }
  // how far they notice the drone from the height it has now, see EYES in threats.js
  get eye() {
    return this.threats ? this.threats.eye : 1;
  }
  clear() {
    this.vehicles.forEach((v) => v.remove());
    this.vehicles = [];
    this.men = [];
    this.range = 130;
    this.front = null; // the battle in front.js, when that mission runs
  }
  vehicle(type, x, z, yaw, o) {
    const v = new Vehicle(this, type, x, z, yaw, o);
    this.vehicles.push(v);
    return v;
  }
  // o.goal: runs towards a point. o.roam: runs around its home. o.own: our side.
  man(x, z, o = {}) {
    if (o.floor !== undefined) {
      const p = standing(this.world, this.men, x, z, o.floor, o.room);
      x = p.x;
      z = p.z;
      o = { ...o, room: p.room };
    }
    const m = {
      x,
      z,
      y: this.world.height(x, z),
      hx: x,
      hz: z,
      yaw: o.own ? Math.PI : R() * 6.28,
      s: o.goal ? 'charge' : 'idle',
      t: rr(0, 6),
      n: rr(0, 1),
      ph: R(),
      alive: true,
      brave: R(),
      trench: o.trench,
      sees: false,
      burst: 0,
      own: o.own ? 1 : 0,
      goal: o.goal,
      roam: o.roam,
      sp: rr(3.5, 4.3),
      dive: rr(4, 11),
      g: o.g,
      lead: o.lead,
      floor: o.floor, // stands on a floor inside a building, at this height
      room: o.room, // and stays within this many metres of where it was put
    };
    if (o.floor !== undefined) m.y = o.floor;
    if (m.lead) {
      m.sp = m.lead.sp;
      m.dive = m.lead.dive + rr(-0.3, 0.3);
      m.off = [x - m.lead.x, z - m.lead.z];
    }
    if (o.nest) m.nest = o.nest; // the gunner in a machine-gun nest
    this.men.push(m);
    this.threats?.recruit(m);
    return m;
  }
  enemies() {
    return this.men.filter((m) => m.alive && !m.own && !m.gone);
  }
  fireAt(m, t) {
    const y = m.y + 1.3;
    this.fx.tracer(m.x, y, m.z, t.x + rr(-1.5, 1.5), t.y + rr(0.2, 1.8), t.z + rr(-1.5, 1.5));
    this.shots.push([m.x, y, m.z]);
  }
  crossfire(dt) {
    // both trenches trade fire, so the front is easy to spot from the air
    this.cross -= dt;
    if (this.cross > 0) return;
    this.cross = rr(0.25, 1.1);
    const a = this.men.filter((m) => m.alive && m.trench && !m.gone);
    if (a.length < 4) return;
    const m = a[(R() * a.length) | 0],
      b = a.filter((q) => q.own !== m.own);
    if (!b.length || m.s !== 'idle') return;
    const t = b[(R() * b.length) | 0];
    m.yaw = Math.atan2(t.x - m.x, t.z - m.z);
    for (let i = 0; i < 3; i++) this.fx.tracer(m.x, m.y + 1.9, m.z, t.x + rr(-6, 6), t.y + rr(1, 5), t.z + rr(-4, 4));
    this.shots.push([m.x, m.y, m.z]);
  }
  // How far away this one starts to shoot at a drone h m over the ground, 0 for those who do not. The same numbers as they use themselves.
  reach(u, h) {
    if (!u.alive || u.own || u.gone || u.quiet || u.yields) return 0;
    return u.type ? (u.d.gun ? u.d.range * this.hear * eyeAt(h) : 0) : this.range * eyeAt(h);
  }
  update(dt, drone) {
    for (const v of this.vehicles) v.update(dt, drone);
    const w = this.world;
    if (!this.front) this.crossfire(dt);
    const range = this.range * this.eye;
    const chargers = this.men.filter((m) => m.alive && m.goal && !m.gone);
    for (const m of this.men) {
      if (m.gone) continue;
      if (m.squad && this.front) {
        this.front.man(m, dt, drone); // squads think for themselves
        continue;
      }
      if (m.act) {
        m.act.step(dt, drone); // follows a script, see story/stage.js
        continue;
      }
      let pose = 'idle'; // read by soldier.js
      m.t -= dt;
      if (!m.alive) pose = 'down';
      else if (m.own) {
        // our side keeps the enemy under fire and leaves the drone alone
        m.n -= dt;
        if (m.n < 0) {
          m.n = rr(0.8, 1.8);
          let b = null,
            bd = 190;
          for (const e of chargers) {
            const d = Math.hypot(e.x - m.x, e.z - m.z);
            if (d < bd) {
              bd = d;
              b = e;
            }
          }
          m.tgt = b;
        }
        if (m.tgt && m.tgt.alive) {
          pose = 'aim';
          m.yaw = Math.atan2(m.tgt.x - m.x, m.tgt.z - m.z);
          m.fire = (m.fire ?? rr(0, 3)) - dt;
          if (m.fire < 0) {
            m.burst++;
            m.fire = m.burst % 3 ? 0.14 : rr(1.6, 4);
            this.fireAt(m, m.tgt);
            if (R() < 0.0012) {
              m.tgt.alive = false;
              m.tgt.by = 'own';
            }
          }
        }
      } else {
        const dx = drone.p[0] - m.x,
          dy = drone.p[1] - m.y - 1.5,
          dz = drone.p[2] - m.z,
          d = drone.active ? Math.hypot(dx, dy, dz) : 999;
        m.n -= dt;
        if (m.n < 0) {
          m.n = rr(0.4, 0.8);
          m.sees = d < range + 20 && this.threats.clear(m.x, m.y + 1.5, m.z);
        }
        const T = this.threats;
        if (m.nest) {
          // stands behind his gun and turns with it
          const a = m.nest.yaw + m.nest.tur.rotation.y;
          m.yaw = a;
          m.x = m.nest.x - Math.sin(a) * 0.6;
          m.z = m.nest.z - Math.cos(a) * 0.6;
          m.pose = 'aim';
          continue;
        }
        if (T && (T.air.busy(m) || (m.shotgun && drone.active && T.shotgun(m, dt)))) {
          m.pose = 'aim';
          continue;
        }
        const go = (tx, tz, sp) => {
          const ex = tx - m.x,
            ez = tz - m.z,
            e = Math.hypot(ex, ez);
          if (e < 0.7) return true;
          let a = Math.atan2(ex, ez) - m.yaw;
          a = Math.atan2(Math.sin(a), Math.cos(a));
          m.yaw += clamp(a, -7 * dt, 7 * dt);
          m.x += Math.sin(m.yaw) * sp * dt;
          m.z += Math.cos(m.yaw) * sp * dt;
          m.y = m.floor ?? w.height(m.x, m.z);
          m.ph += sp * dt * 0.62;
          return false;
        };
        const aim = () => {
          m.yaw = Math.atan2(dx, dz);
          m.pt = m.point > T.t;
          m.burst += T.engage(m, 'rifle', m.x + Math.sin(m.yaw) * 0.7, m.y + (m.trench ? 2.05 : 1.45), m.z + Math.cos(m.yaw) * 0.7, m.sees, dt);
        };
        if (m.goal) {
          // running attack
          if (m.s === 'charge') {
            m.dive -= dt;
            const wv = Math.sin(m.z * 0.09 + (m.g || 0) * 2) * 5;
            if (go(m.goal[0] + wv, Math.min(m.goal[1], m.z + 14), m.sp) || m.z > m.goal[1] - 1) {
              m.gone = m.through = true;
              continue;
            }
            if (m.dive < 0) {
              // some of them use the stop to fire at a drone they can see
              m.s = m.sees && d < 90 && m.brave < 0.6 ? 'aim' : 'prone';
              m.t = m.s === 'aim' ? rr(1.6, 2.8) : rr(0.8, 1.9);
              m.dive = rr(6, 13);
            } else if (d < (m.brave > 0.25 && m.brave < 0.5 ? 75 : 34) && m.sees && !m.spook) {
              m.spook = 1;
              const r = m.brave;
              if (r < 0.25) {
                m.s = 'prone';
                m.t = 1.4;
              } else if (r < 0.5) {
                m.s = 'aim';
                m.t = 2.4;
              } else {
                m.s = 'dash';
                m.t = 1.5;
                m.tx = m.x + (dx > 0 ? -1 : 1) * 12;
                m.tz = m.z + 6;
              }
            }
          } else if (m.s === 'dash') {
            if (go(m.tx, m.tz, 5.6) || m.t < 0) m.s = 'charge';
          } else {
            if (m.s === 'aim' && m.sees) aim();
            if (m.t < 0) m.s = 'charge';
          }
          if (d > 60) m.spook = 0;
        } else if (m.roam) {
          // always on the move, but most of them stop and fire when they see it
          m.mad = (m.mad || 0) - dt;
          if (m.s !== 'aim' && m.mad < 0 && d < range && m.sees && m.brave > 0.25) {
            m.s = 'aim';
            m.t = rr(2.2, 4);
            m.mad = m.t + rr(1, 2);
          }
          if (m.s === 'idle') {
            if (m.t < 0 || (d < 45 && m.sees)) {
              m.s = 'run';
              const a = R() * 6.28,
                q = rr(6, m.roam);
              m.tx = m.hx + Math.cos(a) * q;
              m.tz = m.hz + Math.sin(a) * q;
              const L = m.lead;
              if (L && L.alive) {
                if (L.s !== 'run') {
                  m.s = 'idle';
                  m.t = 0.3;
                } else {
                  m.tx = L.tx + m.off[0];
                  m.tz = L.tz + m.off[1];
                }
              }
              if (m.s === 'run') m.t = rr(3, 8);
            }
          } else if (m.s === 'run') {
            if (go(m.tx, m.tz, d < 50 && m.sees ? 5.4 : 3.2) || m.t < -4) {
              const sh = d < range && m.sees && m.brave > 0.25;
              m.s = sh ? 'aim' : 'idle';
              m.t = sh ? rr(1.2, 3) : rr(0.2, 1.6);
            }
          } else {
            if (m.sees && d < range) aim();
            if (m.t < 0) {
              m.s = 'idle';
              m.t = 0;
            }
          }
        } else {
          if (d < range && m.sees) {
            // those who got down get up again and fire
            if (m.s === 'idle' || m.s === 'walk' || (m.s === 'prone' && m.t < 0)) {
              m.s = m.brave > 0.3 || d > 60 || m.s === 'prone' ? 'aim' : d < 30 ? 'prone' : 'run';
              m.t = rr(2, 5);
              m.tx = m.hx + rr(-22, 22) * (m.room ? m.room / 22 : m.trench ? 0.2 : 1);
              m.tz = m.hz + rr(-22, 22) * (m.room ? m.room / 22 : m.trench ? 0.1 : 1);
            }
            if (m.s === 'aim') {
              aim();
              if (d < 13 && m.brave < 0.6) {
                m.s = 'prone';
                m.t = 3;
              }
            }
          } else if (m.t < 0 && m.s !== 'idle') {
            m.s = 'idle';
            m.t = rr(3, 9);
          }
          if (m.s === 'idle' && m.t < 0 && !m.trench) {
            m.s = 'walk';
            m.t = rr(3, 7);
            m.tx = m.hx + rr(-9, 9) * (m.room ? m.room / 9 : 1);
            m.tz = m.hz + rr(-9, 9) * (m.room ? m.room / 9 : 1);
          }
          if ((m.s === 'run' || m.s === 'walk') && go(m.tx, m.tz, m.s === 'run' ? 4.6 : 1.3)) {
            m.s = m.s === 'run' ? 'prone' : 'idle';
            m.t = rr(3, 7);
          }
        }
        pose = m.s === 'charge' || m.s === 'dash' || m.s === 'run' || m.s === 'walk' ? 'run' : (m.s === 'aim' && m.pt) || (m.s === 'idle' && !m.own && m.point > this.threats?.t) ? 'point' : m.s;
        m.pt = false;
      }
      m.pose = pose;
    }
    this.soldiers.update(this.men, dt, drone);
  }
  // Returns the vehicle a sphere touches, if any.
  touch(p, v, r) {
    for (const u of this.vehicles) {
      if (Math.abs(p[0] - u.x) > 7 || Math.abs(p[2] - u.z) > 7) continue;
      const h = boxHit(u.box, p, v, r);
      if (h > 0) return { u, h };
    }
    return null;
  }
  // Indoors, walls and floors stop the fuse and the blast.
  covered(m, p) {
    if (m.floor === undefined) return false;
    for (const h of m.s === 'prone' ? [0.3] : [1.5, 0.9, 0.3]) if (this.world.sees(p[0], p[1], p[2], m.x, m.y + h, m.z)) return false;
    return true;
  }
  // An enemy soldier within reach of an armed drone.
  close(p, r) {
    for (const m of this.men) {
      if (!m.alive || m.own || m.gone) continue;
      const dx = p[0] - m.x,
        dz = p[2] - m.z,
        dy = p[1] - m.y - (m.s === 'prone' ? 0.3 : 1);
      if (dx * dx + dz * dz + dy * dy < r * r && !this.covered(m, p)) return m;
    }
    return null;
  }
  // Payload detonation. Damage falls off with distance, and rear and roof hits count for more.
  // What the load is good at: o.men = reach against soldiers in metres, o.hard = factor against vehicles. For grenades functions instead:
  // o.reach(man): how far away he is still hit. o.hurt(vehicle): factor on the damage.
  blast(p, dir, direct, k = 1, o = {}) {
    const res = { kills: [], hurt: null, men: 0, own: 0, who: [] };
    this.fx.blast(p[0], p[1], p[2], 1.05 * Math.sqrt(k));
    this.soldiers.blast(p);
    for (const u of this.vehicles) {
      if (!u.alive) continue;
      const dx = p[0] - u.x,
        dz = p[2] - u.z,
        lx = dx * u.box.c - dz * u.box.s,
        lz = dx * u.box.s + dz * u.box.c,
        ex = Math.max(0, Math.abs(lx) - u.box.hx),
        ez = Math.max(0, Math.abs(lz) - u.box.hz),
        ey = Math.max(0, p[1] - u.box.y1),
        d = Math.hypot(ex, ey, ez);
      if (d > 4.5) continue;
      let n = (direct && direct.u === u ? 72 : 46 * (1 - d / 4.5)) * k * (o.hard || 1);
      const zone = lz < -u.box.hz * 0.55 ? 'rear' : p[1] > u.box.y1 - 0.5 || dir[1] < -0.75 ? 'top' : lz > u.box.hz * 0.6 ? 'front' : 'side';
      n *= { rear: 1.55, top: 1.4, side: 1, front: 0.75 }[zone];
      if (o.hurt) n *= o.hurt(u);
      if (u.own) n > 0 && u.damage(n, p) && (res.own += 2);
      else if (n > 0 && u.damage(n, p)) res.kills.push(u);
      else if ((direct && direct.u === u) || (n > u.d.hp * 0.25 && !res.hurt)) res.hurt = u; // struck, or badly hurt from close by
      if ((direct && direct.u === u) || res.hurt === u) res.zone = zone;
    }
    for (const m of this.men)
      if (m.alive && !m.gone && Math.hypot(m.x - p[0], m.y + 0.8 - p[1], m.z - p[2]) < (o.reach ? o.reach(m) : o.men || 6) * (m.dug || 1) && // dug: how well he has dug himself in, 1 is not at all
         !this.covered(m, p)) {
        m.alive = false;
        if (m.own) res.own++;
        else {
          m.by = 'drone';
          res.men++;
          res.who.push(m);
        }
      }
    return res;
  }
}
