// The last picture when the trench is lost: a camera on the wall of our own trench, looking the way they come from. One of ours fires beside
// it and goes down, they come over the edge, and a grenade rolls in under the lens. story/fail.js takes over from there, with static.
import * as T from 'three';
import { Geo, matte, clamp, lerp } from './util.js';
import { LANES, nodeZ } from './frontpos.js';
const HIT = 3.1,
  STEP = 0.62, // the ledge our people stand on when they fire
  OURS = [2.2, 1.5, 0.6],
  THEIRS = [0.7, 2.2, 0.8],
  rr = (a, b) => a + Math.random() * (b - a);
export class TrenchEnd {
  constructor(G, l) {
    this.G = G;
    const W = G.world;
    // the part of the trench with the lowest ground in front of it, so that they can be seen on the way in
    let b = null;
    for (let i = -7; i <= 7; i++) {
      const x = LANES[l].x + i * 5;
      let z = nodeZ(l, 0),
        lo = 9;
      for (let q = -8; q <= 8; q += 0.4) {
        const d = W.height(x, nodeZ(l, 0) + q) - W.base(x, nodeZ(l, 0) + q);
        if (d < lo - 0.02) (lo = d), (z = nodeZ(l, 0) + q);
      }
      let s = lo * 3;
      for (const [dx, dz] of [[-6, -10], [-3, -16], [-12, -24]]) s += Math.max(0, W.base(x + dx, z + dz) - W.base(x, z)) + (W.solids.get(x + dx, z + dz) ? 4 : 0) + (W.tree([x + dx, W.base(x + dx, z + dz) + 1, z + dz], 2) ? 4 : 0);
      if (!b || s < b.s) b = { x, z, s };
    }
    const { x, z } = b,
      y = (this.y = W.base(x, z)); // the ground beside the trench. The floor is 1.75 under it
    this.x = x;
    this.z = z;
    this.eye = { x: x + 0.7, y: y + 0.72, z: z + 0.75, yaw: 0 };
    this.to = [x - 2.6, y + 0.35, z - 7];
    this.dress();
    // nobody else in the picture so close
    for (const m of G.units.men) if (Math.hypot(m.x - x, m.z - z) < 26) m.hide = true;
    const man = (X, Z, own, act) => {
      const m = G.units.man(X, Z, { own });
      m.trench = false;
      m.pose = m.s = own ? 'aim' : 'run';
      m.yaw = own ? Math.PI : 0;
      m.act = { step: (dt) => act(m, dt) };
      return m;
    };
    const lip = z - 1.75,
      us = (m, dt, hx, dies) => {
        m.x = hx;
        m.y = y - 1.36 + STEP;
        if (this.t > dies) {
          if (m.alive) this.puff(m.x, m.y + 1.3, m.z);
          m.trench = true; // there is only room along the floor
          m.alive = false;
          // back off the ledge and down on the floor
          const k = clamp((this.t - dies) / 0.55, 0, 1);
          m.z = lerp(z - 0.5, z + 0.35, k);
          m.y -= STEP * k * k;
          return;
        }
        m.z = z - 0.5;
        this.shoot(m, dt, this.foe[(this.t * 0.9) & 1], OURS);
      };
    this.t = 0;
    this.mate = man(x - 0.72, z, true, (m, dt) => us(m, dt, x - 0.72, 1.45));
    this.far = man(x - 4.6, z, true, (m, dt) => us(m, dt, x - 4.6, 2.3));
    // each: where he starts, where he crosses the edge, when he is there, and whether he stops to fire first
    this.foe = [
      [-6, -17, -2.5, 2.0],
      [-1.5, -21, -0.6, 2.75],
      [-10, -20, -6, 2.5],
      [-7, -27, -3.6, 3.5],
      [2, -30, 0.8, 3.9],
    ].map(([ax, az, bx, at], i) =>
      man(x + ax, z + az, false, (m, dt) => {
        const k = this.t / at,
          X = lerp(x + ax, x + bx, k),
          Z = lerp(z + az, lip, k);
        if (i === 1 && this.t > 1.9 && this.t < 2.15) return void (m.pose = m.s = 'aim'); // he throws
        m.pose = m.s = 'run';
        m.sp = 5.5;
        m.yaw = Math.atan2(bx - ax, lip - z - az);
        m.x = X;
        m.z = Z;
        // up on the bags, then down on us
        const g = W.base(X, Math.min(Z, lip)),
          e = clamp((Z - lip) / 1.3, 0, 1);
        m.y = Z < lip ? g + 0.5 * clamp(1 - (lip - Z) / 1.1, 0, 1) : lerp(g + 0.5, y - 1.35, e * e);
        m.z = Math.min(Z, z - 0.25);
        if (Z > z + 0.4) m.pose = m.s = 'aim';
        if (i !== 1 && k < 0.85 && k > 0.2) this.shoot(m, dt, this.mate.alive ? this.mate : { x: x - 1, y: y - 0.6, z }, THEIRS, true);
      }),
    );
  }
  // sandbags along the edge, boards on the wall, the ledge, and a few things that lie there
  dress() {
    const { x, y, z } = this,
      g = new Geo(),
      B = ['#7c6f55', '#706449', '#675c43', '#857857'];
    let n = 0;
    const V = new T.Vector3();
    // a filled bag: round, a little flat, and pinched at the ends where it is tied
    const bag = (X, Y, Z, yaw, w = 0.64, h = 0.21, d = 0.36) => {
      const c = B[n++ % 4],
        U = [-1, -0.93, -0.72, -0.3, 0.3, 0.72, 0.93, 1],
        K = [0.18, 0.52, 0.86, 1, 1, 0.88, 0.5, 0.2],
        S = 12,
        sg = (v, e) => Math.sign(v) * Math.abs(v) ** e,
        P = (i, k) => {
          const a = (k / S) * 6.2832;
          return [(U[i] * w) / 2, (sg(Math.sin(a), 0.75) * h * K[i]) / 2, (sg(Math.cos(a), 0.75) * d * (0.35 + 0.65 * K[i])) / 2];
        };
      g.at(X, Y, Z, yaw, rr(-0.05, 0.05), rr(-0.06, 0.06));
      const R3 = new T.Matrix3().setFromMatrix4(g.m),
        N = (p) => V.set(p[0] * 0.9 * Math.abs(p[0] / w), p[1] * 4 * (d / h) * 0.7, p[2] * 2.2).applyMatrix3(R3).normalize();
      for (let i = 0; i < U.length - 1; i++)
        for (let k = 0; k < S; k++) {
          const q = [P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1)];
          for (const t of [[0, 1, 2], [0, 2, 3]]) {
            g.tri(q[t[0]], q[t[1]], q[t[2]], c, 0.92 + 0.1 * ((i * 7 + k * 3) % 3) * 0.5);
            t.forEach((v, e) => N(q[v]).toArray(g.n, g.n.length - 9 + e * 3));
          }
        }
    };
    // the middle of the trench here: it bends
    const W = this.G.world,
      mid = (X) => {
        let lo = 9,
          a = z,
          c = z;
        for (let q = -4; q <= 4; q += 0.2) {
          const e = W.height(X, z + q) - W.base(X, z + q);
          if (e < lo - 0.02) (lo = e), (a = c = z + q);
          else if (e < lo + 0.02) c = z + q;
        }
        return (a + c) / 2;
      };
    for (let i = -13; i < 11; i++) {
      const X = x + i * 0.63,
        Z = mid(X) - 1.45,
        a = -Math.atan2(mid(X + 0.5) - mid(X - 0.5), 1);
      for (let row = 0; row < 3; row++) if (row < 2 || (i + 40) % 5 !== 1) bag(X + (row & 1) * 0.31, W.base(X, Z) + 0.12 + row * 0.18, Z + row * 0.05 + rr(-0.03, 0.03), a + rr(-0.08, 0.08)); // gaps to fire through
      // the wall under them, and the ledge
      const w = 0.66 / Math.cos(a);
      g.at(X, y, Z + 0.42, a);
      for (let k = 0; k < 7; k++) g.box(0, -1.62 + k * 0.235, rr(-0.012, 0.012), w, 0.21, 0.05, (k + (i >> 2)) % 2 ? '#4f4130' : '#594b37');
      if (i % 2) g.box(0, -0.85, 0.06, 0.1, 1.75, 0.09, '#3d3123');
      g.at(X, y - 1.75, Z + 0.78, a).box(0, STEP / 2, 0, w, STEP, 0.66, '#4b3e2d').box(0, STEP + 0.02, 0, w, 0.04, 0.7, '#6b5b44');
    }
    // the bags the camera lies behind
    for (const i of [0, 1, 2]) bag(x + 0.45 + i * 0.6, y + 0.2 + rr(-0.02, 0.02), z - 0.2, rr(-0.12, 0.12));
    // a box of ammunition on the edge
    const Z = mid(x + 1.7) - 1.4;
    g.at(x + 1.7, W.base(x + 1.7, Z) + 0.6, Z, 0.3).box(0, 0.08, 0, 0.36, 0.17, 0.2, '#4c5238').box(0, 0.175, 0, 0.37, 0.02, 0.21, '#3d432d').box(0, 0.2, 0, 0.12, 0.02, 0.03, '#22241c');
    this.mesh = new T.Mesh(g.build(), matte());
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    const h = new Geo().at(0, 0, 0);
    h.cyl(0, 0, 0, 0.036, 0.075, '#3f4630', 10, 'y', 0.034).cyl(0, 0.05, 0, 0.02, 0.03, '#8a8468', 8).box(0.026, 0.035, 0, 0.012, 0.08, 0.018, '#9a9478');
    this.nade = new T.Mesh(h.build(), matte());
    this.nade.visible = false;
    this.nade.scale.setScalar(1.35);
    this.G.scene.add(this.mesh, this.nade);
  }
  shoot(m, dt, t, col, calm) {
    if (!t) return;
    const G = this.G;
    m.tgt = t;
    if (!calm) m.yaw = Math.atan2(t.x - m.x, t.z - m.z);
    m.fd = (m.fd ?? rr(0, 0.3)) - dt;
    if (m.fd > 0) return;
    m.burst++;
    m.fd = m.burst % 4 ? 0.1 : rr(0.25, 0.5);
    const a = Math.atan2(t.x - m.x, t.z - m.z),
      x = m.x + Math.sin(a) * 0.95,
      y = m.y + 1.4,
      z = m.z + Math.cos(a) * 0.95,
      d = Math.hypot(t.x - x, t.z - z) || 1,
      ux = (t.x - x) / d + rr(-0.05, 0.05),
      uz = (t.z - z) / d + rr(-0.05, 0.05),
      s = rr(2, d - 9); // a short piece of light somewhere on the way, never close to the lens
    if (m.burst % 2 && d > 12) G.threats.fx.streak(x + ux * (s + 2.2), y, z + uz * (s + 2.2), x + ux * s, y, z + uz * s, -0.008, 0.5, col, 0.8);
    G.fx.emit(x, y, z, 0, 0, 0, 0.13, 0.3, 0.05, [9, 6, 2.4], [5, 2, 0.5], 1, { add: 1, fade: 0, wind: 0 });
    G.units.shots.push([m.x, y, m.z]);
    // it strikes the bags in front of the lens
    if (calm && Math.random() < 0.5) this.puff(this.x + rr(-2.2, 0.8), this.y + rr(0.35, 0.6), this.z - 1.55);
  }
  puff(x, y, z) {
    this.G.fx.emit(x, y, z, rr(-0.4, 0.4), rr(0.6, 1.6), rr(0, 0.8), 0.05, 0.4, rr(0.25, 0.5), [0.3, 0.25, 0.17], [0.42, 0.36, 0.27], 0.6, { g: 3, drag: 2, fade: 0.02 });
  }
  live(dt, t) {
    const { x, y, z } = this,
      G = this.G,
      t0 = this.t,
      was = (a) => t0 < a && t >= a;
    this.t = t;
    if (was(0.5)) this.burst(-9, -13, 0.9);
    if (was(1.35)) this.burst(4.5, -9, 1);
    if (was(2.45)) this.burst(-13, -6, 0.9);
    // the grenade: over the edge, down on the bags right in front, and it rolls towards us
    const a = 2.1,
      n = this.nade;
    if (t > a && this.foe) {
      const k = (t - a) / 0.42,
        f = this.from || (this.from = { x: this.foe[1].x, y: this.foe[1].y + 1.6, z: this.foe[1].z }),
        to = { x: x + 0.95, y: y + 0.36, z: z - 0.26 };
      n.visible = true;
      if (k < 1) n.position.set(lerp(f.x, to.x, k), lerp(f.y, to.y, k) + 1.5 * k * (1 - k) * 2, lerp(f.z, to.z, k)), n.rotation.set(t * 17, 0, t * 11);
      else {
        const r = Math.min(1, (t - a - 0.42) / 0.5),
          e = 1 - (1 - r) * (1 - r);
        n.position.set(to.x - 0.2 * e, to.y + 0.12 * Math.abs(Math.sin(r * 9)) * (1 - r), to.z + 0.12 * e);
        n.rotation.set(1.5, 0.5, e * 9);
      }
      if (t0 < a + 0.42 && t >= a + 0.42) this.puff(to.x, to.y, to.z);
    }
  }
  burst(dx, dz, k) {
    const X = this.x + dx,
      Z = this.z + dz;
    this.G.fx.blast(X, this.G.world.height(X, Z), Z, k);
    this.jolt = this.t;
  }
  // what the MISSION FAILED sequence needs, see story/fail.js
  get film() {
    return {
      hit: HIT,
      at: [this.x, this.y, this.z],
      cam: { on: this.eye, offset: [0, 0, 0], look: () => [this.to[0], this.to[1] + (this.t - (this.jolt ?? -9) < 0.35 ? -0.25 : 0), this.to[2]], fov: 0.74, shake: 0.028 },
      live: (dt, t) => this.live(dt, t),
      bang: () => this.end(true),
    };
  }
  end(keep) {
    this.nade.visible = false;
    if (keep) return;
    for (const o of [this.mesh, this.nade]) {
      this.G.scene.remove(o);
      o.geometry.dispose();
    }
  }
}
