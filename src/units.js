import * as T from 'three';
import { clamp, lerp, rng } from './util.js';
import { boxHit } from './world.js';
import { shapesOf, shapeHit, struck, NET } from './hitshape.js';
import { Soldiers } from './soldier.js';
import { Wits } from './wits.js';
import { standing } from './ruins.js';
import { eyeAt } from './danger.js';
import * as A from './armor.js';
import { Contact } from './contact.js';
const R = rng(99),
  rr = (a, b) => a + R() * (b - a);
// Invented vehicles. Forward is +z. Every number here is a game number.
// What they look like is in armor.js.
const TYPES = {
  tank: {
    hp: 100,
    name: 'Tank',
    size: [3.5, 2.5, 6.9],
    pts: 300,
    range: 190,
    gun: 3,
    make: A.model(A.tank),
    ty: 1.5,
  },
  ifv: {
    hp: 58,
    name: 'Armored carrier',
    size: [3.0, 2.2, 6.4],
    pts: 200,
    range: 170,
    gun: 4,
    make: A.model(A.ifv),
    ty: 1.58,
  },
  truck: {
    hp: 24,
    name: 'Supply truck',
    size: [2.6, 3.0, 7.6],
    pts: 120,
    make: A.model(A.truck),
  },
  uaz: {
    hp: 14,
    name: 'Jeep',
    size: [1.9, 1.9, 4.0],
    pts: 80,
    make: A.model(A.jeep),
  },
  jammer: {
    hp: 12, // thin boxes, cables and a mast: close is enough
    name: 'Jammer',
    size: [2.7, 3.3, 11.2],
    pts: 400,
    make: A.model(A.jammer),
    ty: 3.2,
    tz: -0.6,
  },
  gun: {
    hp: 34,
    name: 'Field gun',
    size: [2.6, 1.8, 6.5],
    pts: 150,
    make: A.model(A.gun),
    ty: 1.1,
  },
  crates: {
    hp: 10,
    name: 'Ammo dump',
    size: [4.2, 1.7, 3.2],
    pts: 150,
    boom: 2.2,
    make: A.model((h) => A.crates(h, (geoCache.pile ||= stack()))),
  },
};
// has it got another name in this mission than its type has?
export const renamed = (u) => !!(u && u.d && TYPES[u.type] && u.d.name !== TYPES[u.type].name);
export { TYPES };
// which boxes there are in the dump and in which colour. Asked for once, when the first dump is made: R is also used by what they do
function stack() {
  const L = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) if (R() < 0.86 || !k) L.push([i, j, k, R() > 0.5]);
  return L;
}
let geoCache = {};
const spare = []; // materials of vehicles that are gone, for the next mission
// open: the same vehicle with nothing on its bed, for those who sit or stand there (A.OPEN)
export const geom = (type, open) => (geoCache[open ? type + '+' : type] ||= open && A.OPEN[type] ? A.shapes(type + '+', { ...TYPES[type], make: A.model(A.OPEN[type]) }) : A.shapes(type, TYPES[type]));
// one of them in small steps, while the menu stands
export function* forming(type) {
  geoCache[type] ||= yield* A.shaping(type, TYPES[type]);
}
const NEAR = 36, // m, further away the simple shape is drawn
  LOW = 20; // and with Quality on Low

export class Vehicle {
  constructor(U, type, x, z, yaw, o = {}) {
    this.U = U;
    this.type = type;
    this.d = TYPES[type];
    this.open = !!o.open;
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
    const g = geom(type, o.open);
    U.shelve(g);
    this.g = g;
    this.mat = spare.pop() || A.vehicleMat();
    this.u = this.mat.userData.u;
    this.u.uDead.value = 0;
    // no two alike: numbers, what it carries, a cage or not, how pale and dusty. From the place, so that no random number is spent on looks
    const id = Math.abs(Math.floor(Math.sin(x * 12.9 + z * 78.2 + U.vehicles.length * 3.7) * 43758));
    this.u.uV.value.set(id % 4, (id >> 2) % 4, ((id >> 4) % 9) / 4 - 1, 0);
    this.hull = new T.Mesh(g.near.h, this.mat);
    A.shaded(this.hull);
    this.hull.receiveShadow = true;
    this.o.add(this.hull);
    if (g.near.t) {
      this.tur = new T.Mesh(g.near.t, this.mat);
      A.shaded(this.tur);
      this.tur.receiveShadow = true;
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
  // What is seen and nothing else: near or far shape, wheels, steering and springs. Once per picture, dt since the last one.
  // The box, the matrix and the muzzle are left alone, all of this happens in the shader.
  look(cam, k, dt) {
    const u = this.u,
      L = (this.l ||= { x: this.x, z: this.z, yaw: this.yaw, a: 0, b: 0, st: 0, v: 0, p: 0, pv: 0, r: 0, rv: 0, h: 0 });
    if (this.hull.material !== this.mat) this.burn(!this.burnt); // others put on a burnt material of their own
    const away = Math.hypot(cam.x - this.o.position.x, cam.y - this.o.position.y, cam.z - this.o.position.z),
      near = away * k < (this.U.world.veg?.q?.lod < 1 ? LOW : NEAR),
      g = near ? this.g.near : this.g.far;
    if (this.hull.geometry !== g.h) {
      this.hull.geometry = g.h;
      if (this.tur) this.tur.geometry = g.t;
    }
    if (this.tur) {
      const t = this.tur,
        one = !near && this.whole(); // far away it is one call
      t.visible = !one;
      u.uV.value.w = one ? 1 : 0;
      u.uT.value.set(t.position.y, t.position.z, Math.sin(t.rotation.y), Math.cos(t.rotation.y));
    }
    u.uL.value.w = this.net && this.alive ? 1 : 0;
    const wet = A.PALE.value > 1 && !this.own && this.alive;
    // from in front their headlights are in his eyes, from behind the pale light holds until he is close (armor.js)
    const side = A.DAZE.value && this.type !== 'moto' ? (A.DAZE.value * ((cam.x - this.x) * Math.sin(this.yaw) + (cam.z - this.z) * Math.cos(this.yaw))) / Math.max(1, away) : 0,
      daze = clamp((side - 0.35) / 0.4, 0, 1),
      rear = clamp((-side - 0.35) / 0.4, 0, 1);
    u.uPale.value = wet && this.type !== 'nest' ? 1 + (A.PALE.value - 1) * Math.max(clamp((away - 8) / 22, 0.12, 1), rear) * (1 - daze) : 1;
    const back = !wet ? 0 : this.type === 'moto' ? this.sky || 0 : this.type === 'nest' ? 1 : 0;
    u.uBack.value.set(0.95 * back * clamp((away - 5) / 8, 0, 1), this.type === 'nest' ? 0.2 : 0.5); // see armor.js
    if (this.fresh !== undefined) u.uDead.value = 1 + 0.4 * Math.min(1, (this.U.clock - this.fresh) / 25); // the edges glow for a while
    const m = A.MAN[this.type];
    if (m) u.uM.value.set(m[0], m[1], m[2], this.alive ? 1 : 0);
    if (!this.alive || !dt) return;
    const dx = this.x - L.x,
      dz = this.z - L.z,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw),
      d = dx * s + dz * c,
      w = Math.atan2(Math.sin(this.yaw - L.yaw), Math.cos(this.yaw - L.yaw));
    L.x = this.x;
    L.z = this.z;
    L.yaw = this.yaw;
    if (Math.abs(d) > 3) return; // was moved, did not drive
    const half = this.d.size[0] * 0.4,
      v = d / dt;
    L.a += d - w * half;
    L.b += d + w * half;
    L.st += ((Math.abs(d) > 0.002 ? clamp(Math.atan((w / d) * this.d.size[2] * 0.52), -0.6, 0.6) : L.st) - L.st) * Math.min(1, dt * 7);
    u.uD.value.set(L.a, L.b, L.st, 0);
    // springs: down in front when he brakes, over to the outside in a bend, and a little from every bump
    if (this.sprung) {
      const n = Math.min(3, Math.ceil(dt * 60)),
        h = Math.min(dt, 0.05) / n,
        acc = clamp((v - L.v) / dt, -9, 9),
        go = Math.min(1, Math.abs(v) / 7),
        q = L.a + L.b,
        P = -acc * 0.0065 + go * 0.011 * (Math.sin(q * 0.83) + Math.sin(q * 0.37 + 2)),
        Q = clamp((-w / dt) * v * 0.009, -0.06, 0.06) + go * 0.01 * (Math.sin(q * 0.61 + 1) + Math.sin(q * 0.29));
      for (let i = 0; i < n; i++) {
        L.pv += ((P - L.p) * 90 - L.pv * 7) * h;
        L.p += L.pv * h;
        L.rv += ((Q - L.r) * 80 - L.rv * 6) * h;
        L.r += L.rv * h;
      }
      L.h = go * 0.012 * Math.sin(q * 1.1);
    } else L.p = L.r = L.h = 0; // the story drives this one and rocks it itself
    this.sprung = false;
    L.v = v;
    u.uL.value.set(L.p, L.r, L.h, u.uL.value.w);
  }
  // on: for the shadows
  simple(on) {
    const g = this.g,
      t = this.tur;
    if (on) {
      this.shapeWas = this.hull.geometry;
      this.hull.geometry = g.far.h;
      if (!t) return;
      const one = this.whole();
      this.shapeTur = t.visible;
      this.shapeOne = this.u.uV.value.w;
      t.geometry = g.far.t;
      t.visible = !one;
      this.u.uV.value.w = one ? 1 : 0;
    } else {
      this.hull.geometry = this.shapeWas;
      if (!t) return;
      t.geometry = this.shapeWas === g.far.h ? g.far.t : g.near.t;
      t.visible = this.shapeTur;
      this.u.uV.value.w = this.shapeOne;
    }
  }
  // A frame against drones over the turret (NET in hitshape.js). It is drawn with the turret, and only on those who have one
  fence() {
    if (this.plain) return this; // no shapes, so nothing would catch the drone: then it must not be seen either
    this.net = [];
    for (const h of this.u.uH.value) h.set(0, 0, 0, 0);
    return this;
  }
  tear(at) {
    if (this.net.length === NET.n) return void (this.net = null); // nothing is left to hold it up
    this.u.uH.value[this.net.length].set(at[0], at[1], at[2], NET.seen);
    this.net.push(at);
    this.u.uV.value.z = Math.max(-1.6, this.u.uV.value.z - 0.45);
  }
  // can hull and turret be one call? Not when it has been blown off, tips up and down or carries something
  whole() {
    const t = this.tur;
    return t.parent === this.o && !t.children.length && !t.rotation.x && !t.rotation.z;
  }
  // the same material and shapes, with one number changed: nothing new for the graphics card
  // old: has stood here for weeks and rusted
  burn(old) {
    if (!this.burnt) this.fresh = old ? undefined : this.U.clock;
    if (old) this.u.uDead.value = 2;
    else if (!this.burnt) this.u.uDead.value = 1;
    this.burnt = true;
    this.hull.material = this.mat;
    if (this.tur) this.tur.material = this.mat;
  }
  place() {
    this.sprung = true;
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
        // off the rear wheels, first one side and then the other, more and higher with speed
        const k = clamp(this.v / 12, 0.25, 1.2),
          e = (this.puffs = -(this.puffs || 1)) * this.d.size[0] * 0.4,
          b = this.d.size[2] * 0.38,
          s = Math.sin(this.yaw),
          c = Math.cos(this.yaw);
        this.U.fx.emit(
          this.x - s * b + c * e,
          this.y + 0.25,
          this.z - c * b - s * e,
          rr(-0.5, 0.5) - s * this.v * 0.12,
          0.35 + 0.6 * k,
          rr(-0.5, 0.5) - c * this.v * 0.12,
          0.5 + 0.4 * k,
          2.2 + 2.4 * k,
          1.8 + 1.4 * k,
          [0.33, 0.285, 0.21],
          [0.4, 0.355, 0.28],
          0.16 + 0.2 * k,
          { drag: 0.9, wind: 0.5 },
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
    this.burn();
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
    if (!this.burnt) spare.push(this.mat);
    this.U.scene.remove(this.o);
    if (this.tur) this.U.scene.remove(this.tur);
  }
}
const UP = new T.Vector3(0, 1, 0),
  EYE = new T.Vector3();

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
    this.wits = this.soldiers.wits = new Wits(this); // who has noticed the drone and what he does about it
    this.shots = [];
    this.cross = 1;
    // every shape a mission uses, near and far, and a burnt one: never seen, but drawn once before take-off (warm.js)
    this.shelf = new T.Group();
    scene.add(this.shelf);
    this.contact = new Contact(scene, world);
    this.clock = this.drawn = 0;
    const old = scene.onBeforeRender;
    scene.onBeforeRender = (r, s, cam, ...a) => {
      old.call(scene, r, s, cam, ...a);
      this.look(cam, r);
    };
  }
  // Shadows are always drawn from the simple shape, hull and turret in one call. What the picture shows has been picked already when the
  // shadows are drawn, so the shapes can be changed for that long.
  shade(r) {
    this.shades = r;
    const M = r.shadowMap,
      old = M.render;
    M.render = (...a) => {
      for (const v of this.vehicles) v.simple(true);
      old.apply(M, a);
      for (const v of this.vehicles) v.simple(false);
    };
  }
  // for one that comes in the middle of a flight. Say so before take-off
  ready(type, open) {
    this.shelve(geom(type, open));
  }
  shelve(g) {
    if (this.shelf.children.some((o) => o.geometry === g.near.h)) return;
    this.shelf.userData.m ||= A.vehicleMat();
    for (const q of [g.near.h, g.near.t, g.far.h, g.far.t])
      if (q) {
        const o = new T.Mesh(q, this.shelf.userData.m);
        o.visible = false;
        A.shaded(o);
        this.shelf.add(o);
      }
  }
  look(cam, r) {
    if (!cam.isPerspectiveCamera) return;
    if (r && r !== this.shades && r.shadowMap.render) this.shade(r);
    const dt = this.clock - this.drawn,
      k = Math.min(1, Math.tan((cam.fov * Math.PI) / 360) / 0.9);
    this.drawn = this.clock;
    EYE.setFromMatrixPosition(cam.matrixWorld);
    for (const v of this.vehicles) v.look(EYE, k, dt);
    this.contact.draw(this.vehicles, this.men, EYE);
  }
  // how far they notice the drone from the height it has now, see EYES in threats.js
  get eye() {
    return this.threats ? this.threats.eye : 1;
  }
  clear() {
    this.vehicles.forEach((v) => v.remove());
    this.vehicles = [];
    this.contact.clear();
    this.men = [];
    this.range = 130;
    this.wits.clear();
    this.ready('uaz'); // Blood Run starts with no vehicle at all, and its jeep comes in the middle of a flight
  }
  vehicle(type, x, z, yaw, o) {
    const v = new Vehicle(this, type, x, z, yaw, o);
    if (this.bigbox) v.plain = 1; // `bigbox: 1` in the def of a mission: all its vehicles are struck as the old box, and none has a frame
    this.vehicles.push(v);
    return v;
  }
  // o.goal: runs towards a point. o.own: our side.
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
    this.clock += dt;
    this.wits.update(dt, drone);
    for (const v of this.vehicles) v.update(dt, drone);
    const w = this.world;
    this.crossfire(dt);
    const range = this.range * this.eye;
    const chargers = this.men.filter((m) => m.alive && m.goal && !m.gone);
    for (const m of this.men) {
      if (m.gone) continue;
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
    this.wits.show(dt);
    this.soldiers.update(this.men, dt, drone);
  }
  // Returns the vehicle a sphere touches, if any.
  touch(p, v, r, not) {
    for (const u of this.vehicles) {
      if (u === not || Math.abs(p[0] - u.x) > 7 || Math.abs(p[2] - u.z) > 7) continue;
      // alive and in the list of hitshape.js: what one sees decides. zone: which side of it was struck
      const S = shapesOf(u),
        w = u.vel; // it drives, and what counts is how fast he is against it. Set by The Night Drive
      if (w) for (let i = 0; i < 3; i++) v[i] -= w[i];
      const h = S ? shapeHit(u, S, p, v, r) : boxHit(u.box, p, v, r); // a bounce changes v, so it is put back after
      if (w) for (let i = 0; i < 3; i++) v[i] += w[i];
      if (h > 0) return S ? { u, h, zone: struck.zone, at: struck.at, in: struck.in } : { u, h };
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
      const on = direct && direct.u === u;
      if (d > 4.5 && !on) continue;
      if (on && direct.zone === 'net') {
        // the frame took it: soot on the tank, and a hole for the next one
        u.tear(direct.at);
        this.threats?.fx.sparks(p[0], p[1], p[2], 30);
        if (!direct.in) {
          res.net = res.hurt = u;
          res.zone = 'net';
          continue;
        } // from inside, the tank is so near that it gets the splash, and that is what is told
      }
      // on the barrel: it goes off there, and the vehicle gets the splash, as from a near miss in front of it
      const full = on && direct.zone !== 'barrel' && direct.zone !== 'net';
      let n = (full ? 72 : 46 * Math.max(0, 1 - d / 4.5)) * k * (o.hard || 1);
      const zone = on && direct.zone && direct.zone !== 'net' ? (direct.zone === 'barrel' ? 'front' : direct.zone !== 'rear' && dir[1] < -0.75 ? 'top' : direct.zone) : lz < -u.box.hz * 0.55 ? 'rear' : p[1] > u.box.y1 - 0.5 || dir[1] < -0.75 ? 'top' : lz > u.box.hz * 0.6 ? 'front' : 'side';
      n *= { rear: 1.55, top: 1.4, side: 1, front: 0.75 }[zone];
      if (o.hurt) n *= o.hurt(u);
      u.struck = zone; // for a story with armour of its own
      if (u.own) n > 0 && u.damage(n, p) && (res.own += 2);
      else if (n > 0 && u.damage(n, p)) res.kills.push(u);
      else if (full || (n > u.d.hp * 0.25 && !res.hurt)) res.hurt = u; // struck, or badly hurt from close by
      if (on || res.hurt === u) res.zone = zone;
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
