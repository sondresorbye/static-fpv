import * as T from 'three';
import { clamp, lerp, rng, Geo, matte } from './util.js';
import { boxHit } from './world.js';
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
    name: 'Stridsvogn',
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
    name: 'Panservogn',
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
    name: 'Forsyningsbil',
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
    name: 'Terrengbil',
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
    hp: 24,
    name: 'Støysender',
    size: [2.7, 3.3, 7.6],
    pts: 400,
    make(h, t) {
      const c = '#565c42';
      wheels(h, [-1.05, 1.05], [2.4, -1.2, -2.5], 0.56, 0.4);
      h.box(0, 0.95, 0, 1.1, 0.3, 7.2, '#2a2a26')
        .box(0, 1.75, 2.45, 2.35, 1.5, 1.7, c, 0.92, 0.86)
        .box(0, 2.05, 3.28, 2.0, 0.6, 0.1, '#15191b')
        .box(0, 2.2, -1.3, 2.6, 2.1, 4.7, '#4f553d')
        .box(1.32, 2.2, -1.3, 0.05, 1.4, 1.2, '#393e2d');
      t.cyl(0, 2.4, 0, 0.11, 4.8, '#74746a', 8).box(0, 4.9, 0, 2.7, 0.12, 0.12, '#74746a');
      for (const x of [-1.3, -0.45, 0.45, 1.3]) t.cyl(x, 5.5, 0, 0.09, 1.3, '#c9c8bc', 6);
      t.box(0, 4.1, 0.25, 0.9, 0.9, 0.14, '#b9b8ac').box(0.0, 3.0, -0.25, 0.7, 0.7, 0.12, '#b9b8ac');
    },
    ty: 3.2,
    tz: -2.3,
  },
  gun: {
    hp: 34,
    name: 'Feltkanon',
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
    name: 'Ammunisjonslager',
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
    if (this.path) {
      const p = this.path[this.pi];
      if (!p) {
        this.arrived = true;
        this.want = 0;
      } else {
        const dx = p[0] - this.x,
          dz = p[1] - this.z,
          d = Math.hypot(dx, dz);
        if (d < 5) this.pi++;
        let a = Math.atan2(dx, dz) - this.yaw;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        this.yaw += clamp(a, -0.9 * dt, 0.9 * dt);
        let want = this.want * (1 - Math.min(0.6, Math.abs(a)));
        for (const u of this.U.vehicles)
          if (u !== this && Math.abs(u.x - this.x) < 16 && Math.abs(u.z - this.z) < 16) {
            const fx = u.x - this.x,
              fz = u.z - this.z,
              f = fx * Math.sin(this.yaw) + fz * Math.cos(this.yaw),
              s = fx * Math.cos(this.yaw) - fz * Math.sin(this.yaw);
            if (f > 0 && f < 14 && Math.abs(s) < 3) {
              if (u.alive) want = Math.min(want, u.v * 0.8);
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
    if (this.type === 'jammer' && this.tur) this.tur.rotation.y += dt * 0.4;
    if (this.d.gun && drone && drone.active) {
      const dx = drone.p[0] - this.x,
        dy = drone.p[1] - this.y - 2,
        dz = drone.p[2] - this.z,
        d = Math.hypot(dx, dy, dz);
      if (d < this.d.range) {
        let a = Math.atan2(dx, dz) - this.yaw - this.tur.rotation.y;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        this.tur.rotation.y += clamp(a, -0.7 * dt, 0.7 * dt);
        this.fire -= dt;
        if (this.fire < 0 && Math.abs(a) < 0.2 && d < this.d.range * 0.8) {
          this.fire = (this.burst = (this.burst || 0) + 1) % 7 ? 0.11 : rr(0.8, 2.2);
          if (this.burst % 7 === 1) this.los = this.U.world.sees(this.x, this.y + 2.6, this.z, ...drone.p);
          if (this.los)
            this.U.shoot(
              this.x + Math.sin(this.yaw + this.tur.rotation.y),
              this.y + 2.5,
              this.z + Math.cos(this.yaw + this.tur.rotation.y),
              drone,
              d,
              1.8,
            );
        }
      } else this.tur.rotation.y *= 1 - dt * 0.4;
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

// ---- soldiers, one instanced mesh per pose ----
function soldierGeo(pose, own) {
  const g = new Geo(),
    C = own ? '#77734f' : '#5a5540',
    V = own ? '#5e6248' : '#46402f',
    S = '#9b7c63',
    H = own ? '#2f6fc4' : '#c23a2b',
    BAND = H,
    B = '#2c2620',
    r = pose === 'prone' || pose === 'down';
  if (r) g.set(new T.Matrix4().makeRotationX((Math.PI / 2) * (pose === 'down' ? -1 : 1)).setPosition(0, 0.18, -0.8));
  else g.at(0, 0, 0);
  const s = pose === 'runA' ? 1 : pose === 'runB' ? -1 : 0,
    crouch = pose === 'aim' ? 0.1 : 0;
  const leg = (x, k) => {
    g.box(x, 0.62 - crouch, k * 0.16, 0.17, 0.46, 0.2, C, 1, 1)
      .box(x, 0.24, k * 0.3 - (k < 0 ? 0.12 : 0), 0.15, 0.44, 0.17, C)
      .box(x, 0.05, k * 0.34 + 0.04, 0.14, 0.12, 0.28, B);
  };
  leg(0.11, s);
  leg(-0.11, -s);
  g.box(0, 1.14 - crouch, 0, 0.42, 0.62, 0.26, C, 1.05)
    .box(0, 1.17 - crouch, 0.02, 0.45, 0.42, 0.34, V)
    .box(0, 1.2 - crouch, -0.24, 0.34, 0.42, 0.2, '#575238')
    .box(0, 1.55 - crouch, 0.02, 0.2, 0.24, 0.22, S)
    .cyl(0, 1.68 - crouch, 0, 0.155, 0.17, H, 8, 'y', 0.1)
    .box(0, 1.33 - crouch, -0.02, 0.47, 0.13, 0.36, BAND);
  if (pose === 'aim')
    g.set(new T.Matrix4().makeRotationX(-0.6).setPosition(0, 1.3, 0.1))
      .box(0.2, 0, 0.24, 0.12, 0.12, 0.5, C)
      .box(-0.14, 0.02, 0.3, 0.12, 0.12, 0.56, C)
      .box(0.08, 0.1, 0.5, 0.05, 0.09, 0.85, '#1c1b19');
  else {
    g.box(0.27, 1.12, s * -0.14, 0.12, 0.52, 0.15, C)
      .box(-0.27, 1.12, s * 0.14, 0.12, 0.52, 0.15, C)
      .box(0.1, 1.05, 0.24, 0.62, 0.08, 0.06, '#1c1b19');
  }
  return g.build();
}
const POSES = ['idle', 'runA', 'runB', 'aim', 'prone', 'down'];
export class Units {
  constructor(scene, world, fx) {
    this.scene = scene;
    this.world = world;
    this.fx = fx;
    this.vehicles = [];
    this.men = [];
    this.hitChance = 1;
    this.range = 130;
    const m = matte({ local: true });
    this.im = {};
    for (const own of [0, 1])
      for (const p of POSES) {
        const o = new T.InstancedMesh(soldierGeo(p, own), m, 90);
        o.count = 0;
        o.castShadow = true;
        o.frustumCulled = false;
        scene.add(o);
        this.im[p + own] = o;
      }
    this.M = new T.Matrix4();
    this.Q = new T.Quaternion();
    this.V = new T.Vector3();
    this.Z = new T.Vector3(1, 1, 1);
    this.onhit = null;
    this.shots = [];
    this.near = 0; // shots that passed close since the game loop last looked
    this.va = [0, 0, 0];
    this.jink = 0;
    this.cross = 1;
  }
  clear() {
    this.vehicles.forEach((v) => v.remove());
    this.vehicles = [];
    this.men = [];
    this.range = 130;
  }
  vehicle(type, x, z, yaw, o) {
    const v = new Vehicle(this, type, x, z, yaw, o);
    this.vehicles.push(v);
    return v;
  }
  // o.goal: runs towards a point. o.roam: runs around its home. o.own: our side.
  man(x, z, o = {}) {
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
    };
    if (m.lead) {
      m.sp = m.lead.sp;
      m.dive = m.lead.dive + rr(-0.3, 0.3);
      m.off = [x - m.lead.x, z - m.lead.z];
    }
    this.men.push(m);
    return m;
  }
  enemies() {
    return this.men.filter((m) => m.alive && !m.own && !m.gone);
  }
  // How hard the drone is to follow: speed helps, turning hard helps, and so does staying close to the ground.
  track(dt, d) {
    if (!d.active) return;
    let s = 0;
    for (let i = 0; i < 3; i++) {
      this.va[i] += (d.v[i] - this.va[i]) * Math.min(1, dt * 1.6);
      s += (d.v[i] - this.va[i]) ** 2;
    }
    this.jink = Math.sqrt(s);
    this.low = clamp((d.p[1] - this.world.height(d.p[0], d.p[2])) / 12, 0.4, 1);
  }
  shoot(x, y, z, d, dist, k = 1) {
    const v = d.v,
      l = dist || 1,
      dx = (d.p[0] - x) / l,
      dy = (d.p[1] - y) / l,
      dz = (d.p[2] - z) / l,
      along = v[0] * dx + v[1] * dy + v[2] * dz,
      perp = Math.sqrt(Math.max(0, v[0] ** 2 + v[1] ** 2 + v[2] ** 2 - along * along)),
      sp = 0.02 * dist + perp * 0.05 + 0.15,
      ox = rr(-sp, sp),
      oy = rr(-sp, sp),
      oz = rr(-sp, sp);
    if ((this.sn = !this.sn)) this.fx.tracer(x, y, z, d.p[0] + ox, d.p[1] + oy, d.p[2] + oz);
    if (ox * ox + oy * oy + oz * oz < 0.8) this.near++;
    this.shots.push([x, y, z, dist]);
    const hard = 1 + (perp + 0.35 * Math.hypot(v[0], v[1], v[2]) + 0.8 * this.jink) / 6,
      p = (0.045 * k * this.hitChance * this.low * Math.pow(40 / Math.max(15, dist), 1.2)) / hard;
    if (R() < Math.min(0.25, p) && this.onhit) this.onhit();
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
  update(dt, drone) {
    this.track(dt, drone);
    for (const v of this.vehicles) v.update(dt, drone);
    const cnt = {};
    for (const p of POSES) cnt[p + 0] = cnt[p + 1] = 0;
    const w = this.world;
    this.crossfire(dt);
    const chargers = this.men.filter((m) => m.alive && m.goal && !m.gone);
    for (const m of this.men) {
      if (m.gone) continue;
      let pose = 'idle';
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
          m.sees = d < this.range + 40 && w.sees(m.x, m.y + 1.5, m.z, ...drone.p);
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
          m.y = w.height(m.x, m.z);
          m.ph += sp * dt * 0.62;
          return false;
        };
        const aim = () => {
          m.yaw = Math.atan2(dx, dz);
          m.fire = (m.fire || rr(0.3, 1)) - dt;
          if (m.fire < 0) {
            m.burst++;
            m.fire = m.burst % 4 ? 0.13 : rr(0.6, 1.8);
            this.shoot(m.x, m.y + 1.45, m.z, drone, d);
          }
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
          // always on the move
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
              const sh = d < this.range && m.sees && m.brave > 0.45;
              m.s = sh ? 'aim' : 'idle';
              m.t = sh ? rr(1.2, 3) : rr(0.2, 1.6);
            }
          } else {
            if (m.sees && d < this.range) aim();
            if (m.t < 0) {
              m.s = 'idle';
              m.t = 0;
            }
          }
        } else {
          if (d < this.range && m.sees) {
            if (m.s === 'idle' || m.s === 'walk') {
              m.s = m.brave > 0.42 ? 'aim' : d < 60 ? 'prone' : 'run';
              m.t = rr(2, 5);
              m.tx = m.hx + rr(-22, 22) * (m.trench ? 0.2 : 1);
              m.tz = m.hz + rr(-22, 22) * (m.trench ? 0.1 : 1);
            }
            if (m.s === 'aim') {
              aim();
              if (d < 16 && m.brave < 0.8) {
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
            m.tx = m.hx + rr(-9, 9);
            m.tz = m.hz + rr(-9, 9);
          }
          if ((m.s === 'run' || m.s === 'walk') && go(m.tx, m.tz, m.s === 'run' ? 4.6 : 1.3)) {
            m.s = m.s === 'run' ? 'prone' : 'idle';
            m.t = rr(3, 7);
          }
        }
        pose = m.s === 'charge' || m.s === 'dash' || m.s === 'run' || m.s === 'walk' ? (m.ph % 1 < 0.5 ? 'runA' : 'runB') : m.s;
      }
      const k = pose + m.own,
        o = this.im[k];
      if (cnt[k] < 90) {
        this.M.compose(this.V.set(m.x, m.y, m.z), this.Q.setFromAxisAngle(UP, m.yaw), this.Z);
        o.setMatrixAt(cnt[k]++, this.M);
      }
    }
    for (const k in cnt) {
      this.im[k].count = cnt[k];
      this.im[k].instanceMatrix.needsUpdate = true;
    }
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
  // An enemy soldier within reach of an armed drone.
  close(p, r) {
    for (const m of this.men) {
      if (!m.alive || m.own || m.gone) continue;
      const dx = p[0] - m.x,
        dz = p[2] - m.z,
        dy = p[1] - m.y - (m.s === 'prone' ? 0.3 : 1);
      if (dx * dx + dz * dz + dy * dy < r * r) return m;
    }
    return null;
  }
  // Payload detonation. Damage falls off with distance, and rear and roof hits count for more.
  blast(p, dir, direct, k = 1) {
    const res = { kills: [], hurt: null, men: 0, own: 0 };
    this.fx.blast(p[0], p[1], p[2], 1.05 * Math.sqrt(k));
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
      let n = (direct && direct.u === u ? 72 : 46 * (1 - d / 4.5)) * k;
      const zone = lz < -u.box.hz * 0.55 ? 'bakfra' : p[1] > u.box.y1 - 0.5 || dir[1] < -0.75 ? 'ovenfra' : lz > u.box.hz * 0.6 ? 'forfra' : 'siden';
      n *= { bakfra: 1.55, ovenfra: 1.4, siden: 1, forfra: 0.75 }[zone];
      if (u.damage(n, p)) res.kills.push(u);
      else if (direct && direct.u === u) res.hurt = u;
      if (direct && direct.u === u) res.zone = zone;
    }
    for (const m of this.men)
      if (m.alive && !m.gone && Math.hypot(m.x - p[0], m.y + 0.8 - p[1], m.z - p[2]) < 6) {
        m.alive = false;
        if (m.own) res.own++;
        else {
          m.by = 'drone';
          res.men++;
        }
      }
    return res;
  }
}
