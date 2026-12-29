// The enemy's unmanned aircraft: what they look like, how they sound, how they are hit and how they come down. How they fly is in
// airmodel.js, what they want is decided by whoever owns them (story/blind.js). Nothing here knows about a mission.
//   const a = new Aircraft(G, 'scout', { x, y, z, yaw, v, to: group, glow });   each step: a.fly(dt, order); a.update(dt);
//   a.sweep(p0, p1, reach)  did a drone that went from p0 to p1 in this step touch it? Returns { zone, d, p } or null
//   a.strike(zone)          it is hit there. It breaks and falls by itself from then on. a.down is true when it lies on the ground
//   a.free()                away with it, and with its sound
import * as T from 'three';
import { clamp, rng, Geo, matte } from './util.js';
import { WingModel, RotorModel, Fall } from './airmodel.js';
const V = new T.Vector3(),
  A = new T.Vector3(),
  B = new T.Vector3(),
  Q = new T.Quaternion(),
  Y = new T.Quaternion(),
  E = new T.Euler(),
  UP = new T.Vector3(0, 1, 0);
let mat = null,
  disc = null;

// ---- models ----
// Nose towards +z, y up, metres. Parts that can come off are meshes of their own. Made up shapes, no real aircraft.
const GRAY = '#3a3f43',
  DARK = '#24282b',
  PALE = '#6d7274';
// A wing from the root to the tip, with a real section: thick in front, thin behind. s: side, -1 or 1
function wing(g, s, o) {
  const N = 5,
    at = (i) => {
      const t = i / N,
        c = o.c0 + (o.c1 - o.c0) * t;
      return { x: s * (o.x0 + (o.x1 - o.x0) * t), y: o.y + o.up * t, z: o.z - o.back * t, c, h: c * 0.11 };
    },
    ring = (p) => [
      [p.x, p.y, p.z + p.c * 0.5],
      [p.x, p.y + p.h * 0.75, p.z + p.c * 0.2],
      [p.x, p.y + p.h * 0.4, p.z - p.c * 0.18],
      [p.x, p.y, p.z - p.c * 0.5],
      [p.x, p.y - p.h * 0.3, p.z + p.c * 0.18],
    ];
  for (let i = 0; i < N; i++) {
    const a = ring(at(i)),
      b = ring(at(i + 1)),
      col = i === N - 1 ? DARK : o.col || GRAY;
    for (let k = 0; k < 5; k++) {
      const n = (k + 1) % 5;
      s > 0 ? g.quad(a[k], a[n], b[n], b[k], col, k < 3 ? 1 : 0.8) : g.quad(a[k], b[k], b[n], a[n], col, k < 3 ? 1 : 0.8);
    }
  }
  const e = ring(at(N));
  for (let k = 1; k < 4; k++) s > 0 ? g.tri(e[0], e[k], e[k + 1], DARK) : g.tri(e[0], e[k + 1], e[k], DARK);
}
const MAKE = {
  // An observer quadcopter, a big one: 1.5 m from motor to motor (see scale), long legs and a camera ball that hangs under the nose
  eye() {
    const g = new Geo(),
      arm = [];
    g.box(0, 0, 0, 0.3, 0.13, 0.46, GRAY, 0.8, 0.86).box(0, 0.1, -0.03, 0.2, 0.08, 0.3, DARK, 0.8, 0.8).cyl(0, 0.19, -0.12, 0.035, 0.1, DARK, 8);
    for (const s of [-1, 1]) {
      g.at(s * 0.17, -0.2, 0, 0, 0, s * 0.3).box(0, 0, 0.12, 0.018, 0.34, 0.018, DARK).box(0, 0, -0.14, 0.018, 0.34, 0.018, DARK);
      g.at(s * 0.22, -0.37, -0.01).box(0, 0, 0, 0.022, 0.022, 0.46, DARK);
    }
    g.at(0, -0.11, 0.2).box(0, 0, 0, 0.05, 0.1, 0.05, DARK);
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const a = new Geo(),
        yaw = Math.atan2(x, z);
      a.at(0, 0, 0, yaw).box(0, 0.02, 0.32, 0.035, 0.03, 0.42, DARK);
      a.at(x * 0.4, 0.05, z * 0.4).cyl(0, 0, 0, 0.045, 0.09, PALE, 10).cyl(0, 0.06, 0, 0.014, 0.05, DARK, 6);
      arm.push({ n: 'arm', g: a, spin: [x * 0.4, 0.115, z * 0.4, 0.21, 'y'], at: [x * 0.4, 0.05, z * 0.4] });
    }
    const cam = new Geo();
    cam.cyl(0, 0, 0, 0.075, 0.13, DARK, 14, 'x').cyl(0, 0, 0.06, 0.042, 0.06, '#101316', 12, 'z');
    return { body: g, parts: arm, cam: { g: cam, at: [0, -0.2, 0.2] }, lens: [0, -0.2, 0.29] };
  },
  // A small scout plane: high wing, two booms, propeller behind, 2.6 m across
  scout() {
    const g = new Geo();
    g.cyl(0, 0, 0.28, 0.085, 0.72, GRAY, 10, 'z', 0.075).cyl(0, -0.005, 0.72, 0.075, 0.18, DARK, 10, 'z', 0.03).box(0, 0.09, 0.08, 0.13, 0.08, 0.42, GRAY, 0.8, 0.8).cyl(0, 0.02, -0.14, 0.07, 0.14, DARK, 10, 'z', 0.05);
    for (const s of [-1, 1]) g.box(s * 0.26, 0.11, -0.42, 0.028, 0.028, 0.98, DARK), g.at(s * 0.26, 0.23, -0.86, 0, 0, 0).box(0, 0, 0, 0.02, 0.24, 0.17, GRAY, 1, 0.7), g.at(0, 0, 0);
    g.box(0, 0.34, -0.86, 0.56, 0.018, 0.16, PALE);
    // the middle of the wing stays on the body
    g.box(0, 0.125, 0.06, 0.62, 0.035, 0.27, GRAY, 1, 0.75);
    const w = [-1, 1].map((s) => {
      const q = new Geo();
      wing(q, s, { x0: 0.3, x1: 1.3, y: 0.125, up: 0.05, z: 0.06, back: 0.06, c0: 0.27, c1: 0.16 });
      return { n: s > 0 ? 'left' : 'right', g: q, at: [s * 0.8, 0.14, 0.03] };
    });
    const cam = new Geo();
    cam.cyl(0, 0, 0, 0.055, 0.1, DARK, 12, 'x').cyl(0, 0, 0.045, 0.03, 0.04, '#101316', 10, 'z');
    return { body: g, parts: w, cam: { g: cam, at: [0, -0.11, 0.5] }, lens: [0, -0.11, 0.56], prop: [0, 0.03, -0.23, 0.17] };
  },
  // The one that directs the guns: 5.6 m across, straight wing, an engine that can be seen, tail like a V turned over
  big() {
    const g = new Geo();
    g.cyl(0, 0, 0.45, 0.19, 1.5, GRAY, 12, 'z', 0.18).cyl(0, 0, 1.36, 0.18, 0.34, GRAY, 12, 'z', 0.07).cyl(0, 0, -0.42, 0.19, 0.3, GRAY, 12, 'z', 0.14).box(0, 0.2, 0.2, 0.28, 0.14, 0.9, GRAY, 0.8, 0.8);
    for (const s of [-1, 1]) {
      g.box(s * 0.62, 0.24, -1.0, 0.05, 0.05, 2.2, DARK);
      g.at(s * 0.32, 0.55, -2.0, 0, 0, s * 0.75).box(0, 0, 0, 0.03, 0.86, 0.34, PALE, 1, 0.75);
      g.at(0, 0, 0);
    }
    g.box(0, 0.27, 0.15, 1.4, 0.07, 0.52, GRAY, 1, 0.75);
    const w = [-1, 1].map((s) => {
        const q = new Geo();
        wing(q, s, { x0: 0.68, x1: 2.8, y: 0.27, up: 0.12, z: 0.15, back: 0.12, c0: 0.52, c1: 0.27, col: GRAY });
        return { n: s > 0 ? 'left' : 'right', g: q, at: [s * 1.7, 0.31, 0.08] };
      }),
      m = new Geo();
    m.box(0, 0.05, -0.66, 0.26, 0.24, 0.24, '#2d2b28').box(0.18, 0.07, -0.64, 0.16, 0.13, 0.15, PALE).box(-0.18, 0.07, -0.64, 0.16, 0.13, 0.15, PALE).cyl(0.12, -0.12, -0.7, 0.03, 0.34, '#5b4a3a', 8, 'z');
    const cam = new Geo();
    cam.cyl(0, 0, 0, 0.13, 0.22, DARK, 14, 'x').cyl(0, 0, 0.11, 0.07, 0.08, '#101316', 12, 'z');
    return { body: g, parts: [...w, { n: 'engine', g: m, at: [0, 0.05, -0.66] }], cam: { g: cam, at: [0, -0.27, 1.05] }, lens: [0, -0.27, 1.2], prop: [0, 0.05, -0.84, 0.4] };
  },
};
// Where it can be hit: lines through it, and how thick they are. name: what the pilot reads when he has hit it
export const KINDS = {
  eye: { name: 'Spotter quad', make: MAKE.eye, span: 0.9, scale: 1.35, how: { arm: 'tumble', body: 'tumble' }, zones: [['arm', [-0.4, 0.05, -0.4], [0.4, 0.05, 0.4], 0.12], ['arm', [0.4, 0.05, -0.4], [-0.4, 0.05, 0.4], 0.12], ['body', [0, -0.2, 0.2], [0, 0.1, -0.1], 0.14]], hear: 130 },
  scout: { name: 'Scout plane', make: MAKE.scout, span: 2.6, scale: 1.35, how: { left: 'spin', right: 'spin', body: 'tumble', tail: 'dive' }, zones: [['left', [0.3, 0.13, 0.06], [1.3, 0.17, 0], 0.06], ['right', [-0.3, 0.13, 0.06], [-1.3, 0.17, 0], 0.06], ['body', [0, 0, -0.2], [0, 0, 0.8], 0.09], ['tail', [0, 0.2, -0.9], [0, 0.12, -0.3], 0.27]], hear: 190 },
  big: { name: 'Spotter plane', make: MAKE.big, span: 5.6, how: { left: 'spin', right: 'spin', body: 'dive', engine: 'dive', tail: 'dive' }, zones: [['left', [0.68, 0.27, 0.15], [2.8, 0.39, 0.03], 0.1], ['right', [-0.68, 0.27, 0.15], [-2.8, 0.39, 0.03], 0.1], ['engine', [0, 0, -0.95], [0, 0, -0.45], 0.5], ['body', [0, 0, -0.4], [0, 0, 1.5], 0.19], ['tail', [0, 0.55, -2.1], [0, 0.4, -1.25], 0.4]], hear: 420 },
};
const geos = {}; // built once for each kind, and kept
function shape(kind) {
  if (geos[kind]) return geos[kind];
  const m = KINDS[kind].make(),
    k = (g) => ((g = g.build()), (g.keep = true), g); // keep: the stage does not throw it away
  m.body = k(m.body);
  for (const p of m.parts) p.g = k(p.g);
  m.cam.g = k(m.cam.g);
  return (geos[kind] = m);
}
// One of each kind, never seen: so that warm.js has drawn them before take-off, and none of them is a jolt when it comes
export function stock(to) {
  const o = new T.Group();
  mat ||= matte({ local: true });
  for (const k of Object.keys(KINDS)) {
    const S = shape(k);
    for (const g of [S.body, S.cam.g, ...S.parts.map((p) => p.g)]) o.add(new T.Mesh(g, mat));
  }
  o.add(spinner(1, 'y'));
  o.visible = false;
  to.add(o);
}
// A propeller at speed is a thin gray disc with two darker sweeps in it
function spinner(r, axis) {
  if (!disc) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'),
      s = g.createConicGradient(0, 32, 32);
    for (let i = 0; i <= 4; i++) s.addColorStop(i / 4, i % 2 ? 'rgba(20,22,24,.1)' : 'rgba(20,22,24,.5)');
    g.fillStyle = s;
    g.beginPath();
    g.arc(32, 32, 31, 0, 7);
    g.fill();
    disc = { m: new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, side: T.DoubleSide }), g: new T.CircleGeometry(1, 20) };
    disc.g.keep = true;
  }
  const o = new T.Mesh(disc.g, disc.m);
  o.scale.setScalar(r);
  if (axis === 'y') o.rotation.x = -Math.PI / 2;
  return o;
}

export class Aircraft {
  // o: x, y, z, yaw, v. to: the group it is drawn in. glow: something with add(x, y, z, size, color, k), see story/sky.js
  constructor(G, kind, o) {
    const K = (this.K = KINDS[kind]),
      S = shape(kind);
    mat ||= matte({ local: true });
    this.G = G;
    this.kind = kind;
    this.k = K.scale || 1;
    this.S = S;
    this.wing = kind !== 'eye';
    this.fm = this.wing ? new WingModel(kind, o.x, o.y, o.z, o.yaw, o.v || 18) : new RotorModel(kind, o.x, o.y, o.z, o.yaw);
    this.to = o.to || G.scene;
    this.glow = o.glow;
    this.R = rng(o.seed || 91);
    this.g = new T.Group();
    this.g.scale.setScalar(this.k);
    const mesh = (g) => {
      const m = new T.Mesh(g, mat);
      m.castShadow = false;
      return m;
    };
    this.g.add(mesh(S.body));
    this.parts = S.parts.map((p) => {
      const m = mesh(p.g);
      this.g.add(m);
      if (p.spin) {
        const d = spinner(p.spin[3], 'y');
        d.position.set(...p.spin);
        m.add(d);
        m.disc = d;
      }
      return { n: p.n, m, at: p.at, on: true };
    });
    this.cam = mesh(S.cam.g);
    this.cam.position.set(...S.cam.at);
    this.g.add(this.cam);
    if (S.prop) {
      this.prop = spinner(S.prop[3], 'z');
      this.prop.position.set(...S.prop);
      this.g.add(this.prop);
    }
    this.to.add(this.g);
    this.alive = true;
    this.down = false;
    this.hits = [];
    this.bits = []; // what has come off
    this.near = 99; // the closest the drone has been in this pass
    this.look = null; // [x, y, z] the camera under it points at
    this.t = 0;
    this.last = new T.Matrix4();
    this.pose();
    this.last.copy(this.inv);
  }
  get p() {
    return this.fm.p;
  }
  get v() {
    return this.fm.v;
  }
  get yaw() {
    return this.fm.yaw;
  }
  // order: for a plane { yaw, climb, v, bank }, for the quad { v: [x, y, z], yaw, turn }
  fly(dt, o) {
    this.t += dt;
    if (!this.alive) return;
    const W = this.G.world.wind;
    this.wing ? this.fm.step(dt, o, W) : this.fm.step(dt, o.v, o.yaw, W, o.turn);
  }
  pose() {
    const g = this.g,
      m = this.fm;
    g.position.set(...m.p);
    if (this.fall) {
      const f = this.fall;
      E.set(f.pitch, f.yaw0 + f.yaw, f.roll, 'YXZ');
      g.quaternion.setFromEuler(E);
    } else if (this.wing) {
      E.set(-(m.climb + m.alpha), m.yaw, -m.bank, 'YXZ');
      g.quaternion.setFromEuler(E);
    } else {
      // it leans the way it pushes itself
      V.set(m.a[0], 9.81, m.a[1]).normalize();
      Q.setFromUnitVectors(UP, V);
      g.quaternion.setFromAxisAngle(UP, m.yaw).premultiply(Q);
    }
    g.updateMatrixWorld(true);
    this.inv = (this.inv || new T.Matrix4()).copy(g.matrixWorld).invert();
  }
  // a point on it, in the world
  at(x, y, z, out = []) {
    V.set(x, y, z).applyMatrix4(this.g.matrixWorld);
    out[0] = V.x;
    out[1] = V.y;
    out[2] = V.z;
    return out;
  }
  // The camera in its nose: where it is. For the enemy's own picture
  get eye() {
    return this.at(...this.S.lens);
  }
  // Did a drone that moved from p0 to p1 touch it, while it moved itself? reach: metres outside its skin that still count
  sweep(p0, p1, reach) {
    reach /= this.k; // measured in the model's own size
    A.set(...p0).applyMatrix4(this.last);
    B.set(...p1).applyMatrix4(this.inv);
    let hit = null,
      min = 1e9;
    const n = Math.max(2, Math.ceil(A.distanceTo(B) / 0.12));
    if (Math.min(A.length(), B.length()) < 12)
      for (let i = 1; i <= n && !hit; i++) {
        V.lerpVectors(A, B, i / n);
        let best = 1e9,
          zone = '';
        for (const [z, a, b, r] of this.K.zones) {
          if (this.hits.includes(z) && z !== 'body') continue;
          const d = segment(V, a, b) - r;
          if (d < best) (best = d), (zone = z);
        }
        min = Math.min(min, best);
        if (best < reach) hit = { zone, d: best, p: [p0[0] + ((p1[0] - p0[0]) * i) / n, p0[1] + ((p1[1] - p0[1]) * i) / n, p0[2] + ((p1[2] - p0[2]) * i) / n] };
      }
    else min = Math.min(A.length(), B.length());
    this.gap = min * this.k;
    return hit;
  }
  // Hit there. soft: it goes on flying with the damage, for the big one
  strike(zone, soft) {
    this.hits.push(zone);
    if (soft && this.alive) {
      if (zone === 'engine') this.prop && (this.prop.visible = false);
      this.hurt = zone === 'left' ? 1.8 : zone === 'right' ? -1.8 : 0;
      this.smoke = 0;
      return;
    }
    if (!this.alive) return;
    const how = this.K.how[zone] || 'tumble',
      m = this.fm;
    this.alive = false;
    this.zone = zone;
    if (this.prop) this.prop.visible = zone !== 'tail' && zone !== 'body';
    // the part that was hit comes off. An observer drone loses the arm nearest to the blow
    const off = this.parts.filter((p) => p.on && (p.n === zone || (zone === 'body' && this.R() < 0.6)));
    for (const p of off.slice(0, zone === 'arm' ? 1 : 2)) this.shed(p);
    for (const p of this.parts) if (p.m.disc) p.m.disc.visible = p.on && this.R() < 0.5;
    const f = (this.fall = new Fall(m.p, m.v, how, zone === 'left' ? -1 : 1, this.K.span, this.R));
    f.yaw0 = m.yaw;
    f.roll = this.wing ? -m.bank : 0;
    f.pitch = this.wing ? -m.climb : 0;
    this.smoke = 0;
    this.say(0, 1, 0);
  }
  shed(p) {
    p.on = false;
    const m = p.m,
      w = this.at(...p.at),
      r = () => (this.R() - 0.5) * 2;
    this.g.remove(m);
    // turned around its own middle from now on
    const h = new T.Group();
    h.position.set(...w);
    h.quaternion.copy(this.g.quaternion);
    h.scale.copy(this.g.scale);
    m.position.set(-p.at[0], -p.at[1], -p.at[2]);
    h.add(m);
    this.to.add(h);
    this.bits.push({ h, v: [this.v[0] * 0.75 + r() * 3, this.v[1] + 3 + r() * 2, this.v[2] * 0.75 + r() * 3], w: [r() * 7, r() * 3, 6 + r() * 4], a: A.set(r(), r() * 0.4, r()).normalize().clone(), s: 8 + this.R() * 5, live: true });
  }
  update(dt) {
    const G = this.G,
      f = this.fall,
      W = G.world;
    this.last.copy(this.inv);
    if (f && !this.down) {
      const x = f.p[0],
        z = f.p[2];
      f.step(dt, W.height(x, z) + 0.12);
      for (let i = 0; i < 3; i++) this.fm.p[i] = f.p[i];
      this.burn(dt);
      if (f.down) {
        this.down = true;
        G.fx.blast(f.p[0], f.p[1] + 0.2, f.p[2], this.kind === 'big' ? 1.6 : 0.5);
        G.fx.fires.push((this.fire = { x: f.p[0], y: f.p[1] + 0.2, z: f.p[2], s: this.kind === 'big' ? 1.5 : 0.6, rate: 6, life: 1e9, t: 0 }));
        if (this.wing) f.pitch = Math.min(f.pitch, 0.5);
      }
    }
    for (const b of this.bits) {
      if (!b.live) continue;
      const p = b.h.position,
        s = Math.hypot(...b.v),
        k = 9.81 / (11 * 11); // a wing on its own flutters down slowly
      for (let i = 0; i < 3; i++) b.v[i] -= b.v[i] * s * k * dt;
      b.v[1] -= 9.81 * dt;
      p.x += b.v[0] * dt;
      p.y += b.v[1] * dt;
      p.z += b.v[2] * dt;
      b.h.quaternion.premultiply(Y.setFromAxisAngle(b.a, b.s * dt));
      const g = W.height(p.x, p.z) + 0.06;
      if (p.y < g) (p.y = g), (b.live = false);
    }
    if (this.down && !this.posed) (this.posed = true), this.pose();
    else if (!this.down) this.pose();
    if (this.look && this.alive) this.aim();
    if (this.prop) this.prop.rotation.z += dt * 37;
    for (const p of this.parts) if (p.m.disc) p.m.disc.rotation.z += dt * 31;
    if (this.alive && this.hits.length) this.burn(dt);
    if (this.alive) this.sound(), this.glint(), this.wing && this.exhaust(dt);
  }
  // its camera turns towards what it looks at
  aim() {
    V.set(...this.look).applyMatrix4(this.inv).sub(this.cam.position);
    E.set(-Math.atan2(V.y, Math.hypot(V.x, V.z)), Math.atan2(V.x, V.z), 0, 'YXZ');
    this.cam.quaternion.setFromEuler(E);
  }
  // Fire where it was hit, and a trail that shows the way it fell
  burn(dt) {
    this.smoke += dt * (!this.fall ? 30 : this.fall.t < 0.2 ? 90 : 46);
    const F = this.G.fx,
      p = this.fall ? this.fm.p : this.at(this.hurt || 0, 0.15, this.hurt ? 0 : -0.8, []), // still flying: from where it was hit
      v = this.fall ? this.fall.v : this.v,
      R = this.R,
      k = this.kind === 'big' ? 1.8 : 1;
    while (this.smoke > 1) {
      this.smoke--;
      const s = -R() / 46;
      F.emit(p[0] + v[0] * s, p[1] + v[1] * s, p[2] + v[2] * s, v[0] * 0.15 + (R() - 0.5), v[1] * 0.12 + R(), v[2] * 0.15 + (R() - 0.5), 0.25 * k, (1 + R() * 0.9) * k, 2.2 + R() * 2.2, [0.03, 0.028, 0.026], [0.14, 0.135, 0.13], 0.75, { drag: 1.6, wind: 0.8 });
      if (R() < 0.55) F.emit(p[0] + v[0] * s, p[1] + v[1] * s, p[2] + v[2] * s, v[0] * 0.55, v[1] * 0.5 + 0.6, v[2] * 0.55, 0.16 * k, 0.42 * k, 0.16 + R() * 0.2, [5.5, 2.4, 0.6], [1.6, 0.35, 0.05], 0.9, { add: 0.9, drag: 1.2, wind: 0, fade: 0 });
    }
  }
  // A small two stroke smokes a little, more when it works hard. A thin line behind it, that shows where it is and which way it went
  exhaust(dt) {
    const p = this.p,
      c = this.G.cam.position,
      v = this.v,
      R = this.R,
      big = this.kind === 'big' ? 1.7 : 1;
    if (Math.hypot(c.x - p[0], c.y - p[1], c.z - p[2]) > 420) return;
    this.puff = (this.puff || 0) + dt * 26;
    while (this.puff > 1) {
      this.puff--;
      const s = -0.05 - R() / 26,
        a = 0.3 + 0.3 * this.fm.thr;
      this.G.fx.emit(p[0] + v[0] * s, p[1] + v[1] * s, p[2] + v[2] * s, v[0] * 0.1, 0.1, v[2] * 0.1, 0.1 * big, (0.5 + R() * 0.35) * big, 1.5 + R(), [0.12, 0.125, 0.135], [0.24, 0.255, 0.28], a, { drag: 2, wind: 0.9 });
    }
  }
  // The sun in the skin of a wing or in the glass of the camera, for a moment, when the angles are right
  glint() {
    if (!this.glow) return;
    const c = this.G.cam.position,
      s = this.G.world.sunDir,
      e = this.g.matrixWorld.elements,
      p = this.p,
      d = Math.hypot(c.x - p[0], c.y - p[1], c.z - p[2]) || 1,
      hx = s.x + (c.x - p[0]) / d,
      hy = s.y + (c.y - p[1]) / d,
      hz = s.z + (c.z - p[2]) / d,
      h = Math.hypot(hx, hy, hz) || 1;
    // flat skin: the mirror angle has to be nearly right. Round glass: a small steady spark
    const n = Math.abs(hx * e[4] + hy * e[5] + hz * e[6]) / h / this.k,
      k = Math.max(n ** 26 * 1.2, this.wing ? 0 : 0.16 + 0.12 * Math.sin(this.t * 2.3)) * clamp(d / 40 - 0.6, 0, 1);
    if (k < 0.03 || (this.G.world.w.cov || 0) > 0.6) return;
    this.glow.add(p[0], p[1] + 0.1, p[2], 0.35 + d * 0.0075, [7 * k, 6.6 * k, 5.6 * k], 0.5);
  }
  // ---- sound ----
  sound() {
    const c = this.G.cam.position,
      q = this.G.q,
      p = this.p,
      d = Math.hypot(p[0] - c.x, p[1] - c.y, p[2] - c.z) || 1,
      own = q.dead || this.G.obsOn ? [0, 0, 0] : q.v,
      to = ((this.v[0] - own[0]) * (p[0] - c.x) + (this.v[1] - own[1]) * (p[1] - c.y) + (this.v[2] - own[2]) * (p[2] - c.z)) / d, // away from you
      load = this.wing ? 0.72 + 0.5 * this.fm.thr : 0.7 + 0.6 * this.fm.load;
    this.dop = 343 / (343 + clamp(to, -90, 90));
    this.say(clamp(1 - d / this.K.hear, 0, 1), load * this.dop, this.G.threats.pan(...p));
  }
  say(k, f, pan) {
    const s = this.G.snd;
    if (!s.on || (!this.o && k <= 0)) return;
    const X = s.x,
      t = X.currentTime;
    if (!this.o) {
      const g = X.createGain(),
        P = X.createStereoPanner(),
        w = X.createBiquadFilter(),
        N = { eye: [[96, 'sawtooth'], [97.7, 'sawtooth'], [193, 'triangle']], scout: [[148, 'sawtooth'], [297, 'square']], big: [[43, 'sawtooth'], [86.5, 'square'], [21.6, 'sawtooth']] }[this.kind];
      g.gain.value = 0;
      w.type = 'lowpass';
      w.Q.value = 0.9;
      w.connect(g).connect(P).connect(s.m);
      this.o = {
        g,
        P,
        w,
        l: N.map(([h, type], i) => {
          const o = X.createOscillator(),
            v = X.createGain();
          o.type = type;
          v.gain.value = i ? 0.4 : 1;
          o.connect(v).connect(w);
          o.start();
          return { o, h };
        }),
      };
    }
    const o = this.o;
    // far away only the low part is left, close by it is sharp
    o.g.gain.setTargetAtTime(k * k * (this.kind === 'big' ? 0.5 : 0.34), t, 0.06);
    o.w.frequency.setTargetAtTime(260 + 3200 * k * k, t, 0.06);
    o.P.pan.setTargetAtTime(clamp(pan, -1, 1) * 0.9, t, 0.05);
    for (const { o: a, h } of o.l) a.frequency.setTargetAtTime(h * f, t, 0.04);
  }
  hush() {
    this.say(0, 1, 0);
  }
  free() {
    if (this.o) for (const { o } of this.o.l) o.stop(this.G.snd.x.currentTime + 0.3);
    this.hush();
    this.o = null;
    this.to.remove(this.g);
    for (const b of this.bits) this.to.remove(b.h);
    if (this.fire) this.fire.life = 0;
    this.alive = false;
  }
}
function segment(p, a, b) {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    z = b[2] - a[2],
    t = clamp(((p.x - a[0]) * x + (p.y - a[1]) * y + (p.z - a[2]) * z) / (x * x + y * y + z * z), 0, 1);
  return Math.hypot(p.x - a[0] - x * t, p.y - a[1] - y * t, p.z - a[2] - z * t);
}
