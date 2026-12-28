// The viaduct as it stands on day thirteen: stone arches, and two spans of steel over the hole in the middle. It is built for one
// mission, in the place of the ruin that is always there, and it can come down: first a pier, then an arch, then all of the middle.
// Everything that rests on the piers follows this.off, one number for each pier: how far it has sunk. So do the solids and floor().
import * as T from 'three';
import { VIADUCT } from '../ruins.js';
import { clamp, lerp, Geo, matte } from '../util.js';
import { R, rr, pick } from './stage.js';
export const X = VIADUCT.x,
  Z0 = VIADUCT.z0,
  Z1 = VIADUCT.z1,
  N = 11,
  L = (Z1 - Z0) / N,
  Z = (i) => Z0 + L * i,
  WATER = -21, // the river, out of its banks
  RAMP = 70; // metres of earth up to the north end
const STONE = ['#8f8577', '#857c6f', '#978d7e', '#7d766b', '#8a8274'],
  DARK = '#635d54',
  STEEL = '#59616a',
  RUST = '#6b4a38',
  WOOD = ['#5d4c3a', '#524334', '#665541', '#4a3d30'],
  SPRING = 7, // where an arch begins, under the road
  HALF = 1.3; // half the thickness of a pier
const bar = (g, a, b, w, c) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = Math.hypot(...d) || 1;
  return g.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(d[0], d[2]), -Math.asin(clamp(d[1] / l, -1, 1))).box(0, 0, 0, w, w, l, c);
};
const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  P = new T.Vector3(),
  S1 = new T.Vector3();

export class Bridge {
  // broken: what is gone already, [pier 4, pier 6, the stub in the middle] as 0 or 1, in the order they went in o.order
  constructor(S) {
    const st = (this.st = S.stage),
      W = (this.W = S.G.world);
    this.S = S;
    this.off = new Array(N + 1).fill(0);
    this.to = new Array(N + 1).fill(0);
    this.vel = new Array(N + 1).fill(0);
    this.top = Math.max(W.height(X, Z0), W.height(X, Z1)) + 3.2;
    this.cs = []; // solids that sink with the piers: [solid, node, share of the way to the next, y0, y1]
    this.span = {};
    this.down = false;
    this.hideOld();
    this.mat = matte({ color: 0xa9a69f });
    this.loc = matte({ local: true, color: 0xa9a69f });
    this.gy = [];
    for (let i = 0; i <= N; i++) this.gy[i] = Math.min(W.height(X - 3, Z(i)), W.height(X + 3, Z(i))) - 1;
    const g = new Geo();
    for (let i = 0; i <= N; i++) if (i < 4 || i > 6) this.pier(g, i, 0);
    for (let i = 0; i < N; i++) if (i < 3 || i > 6) this.stone(g, i, [X, this.top, Z(i)], true);
    this.ramps(g);
    this.body = st.mesh(g, null, { mat: this.mat });
    // the parts that can move
    for (const i of [3, 6]) {
      const d = new Geo(),
        a = new Geo();
      this.deck(d, i);
      this.arch(a, i);
      const t = new T.Group();
      st.g.add(t);
      st.mesh(d, [0, 0, 0], { to: t, mat: this.loc });
      this.span[i] = { o: t, arch: st.mesh(a, [0, 0, 0], { to: t, mat: this.loc }) };
    }
    for (const i of [4, 5]) {
      const d = new Geo();
      this.steel(d, i);
      const t = new T.Group();
      st.g.add(t);
      st.mesh(d, [0, 0, 0], { to: t, mat: this.loc });
      this.span[i] = { o: t };
    }
    this.piers = {};
    for (const i of [4, 6]) {
      const a = new Geo(),
        b = new Geo();
      this.pier(a, i, 0);
      this.pier(b, i, i === 4 ? 1 : -1);
      this.piers[i] = [st.mesh(a, null, { mat: this.mat }), st.mesh(b, null, { mat: this.mat })];
      this.piers[i][1].visible = false;
    }
    this.trestle();
    this.walls();
    this.rings();
    this.solids();
    this.bits = new Bits(this);
    this.place();
    st.moves.push((dt) => this.step(dt));
  }
  // the ruin that stands here on every other day
  hideOld() {
    const W = this.W,
      r = W.ruins.Viaduct,
      seen = new Set(),
      old = [];
    for (const a of W.solids.m.values())
      for (const c of a)
        if (!seen.has(c) && c.owner === 'Viaduct') {
          seen.add(c);
          old.push([c, c.y0, c.y1]);
          c.y0 = c.y1 = -999;
        }
    for (const m of r.o) m.visible = false;
    this.st.undo.push(() => {
      for (const [c, a, b] of old) (c.y0 = a), (c.y1 = b);
      for (const m of r.o) m.visible = true;
    });
  }
  // the height of the road at this place, or far below when it is not on the bridge
  floor(x, z) {
    if (Math.abs(x - X) > 3.7) return -99;
    if (z < Z0) return z < Z0 - RAMP - 4 ? -99 : this.top - (Z0 - z) * this.grade;
    if (z > Z1) return this.top - (z - Z1) * 0.12;
    const u = (z - Z0) / L,
      i = Math.min(N - 1, u | 0),
      s = this.span[i];
    if (s && s.gone) return -99;
    return this.top + lerp(this.off[i], this.off[i + 1], u - i);
  }

  // ---- stone and steel. A span is drawn from its northern pier: y 0 is the road, z 0 the middle of the pier ----
  tint() {
    return STONE[(R() * STONE.length) | 0];
  }
  // bite: 1 has lost its southern side at the height of the ring, -1 the northern
  pier(g, i, bite) {
    const y0 = this.gy[i],
      y1 = this.top - 1,
      z = Z(i),
      n = Math.max(1, Math.round((y1 - y0) / 1.15)),
      h = (y1 - y0) / n;
    g.at(X, 0, z);
    for (let k = 0; k < n; k++) {
      const y = y0 + h * (k + 0.5),
        t = (y1 - y) / 20,
        w = 5.4 + t * 0.9,
        d = 2 * HALF + t * 0.8,
        r = this.top - 9 - y;
      if (bite && Math.abs(r) < 4) {
        // what is left leans on its other half
        const e = 0.42 + 0.3 * Math.abs(r / 4) + rr(-0.08, 0.08);
        for (const s of [-1, 0, 1]) g.box((s * w) / 3, y, -bite * d * (0.5 - (e * (0.8 + 0.2 * Math.abs(s))) / 2), w / 3 + 0.02, h, d * e * (0.8 + 0.2 * Math.abs(s)), this.tint());
      } else for (const s of [-1, 1]) g.box((s * w) / 4 + (k % 2 ? 0.35 : -0.35) * 0.5, y, 0, w / 2 + (k % 2 ? -0.35 : 0.35) * s * 0.5, h - 0.05, d + (k % 2) * 0.05, this.tint());
      g.box(0, y, 0, bite && Math.abs(r) < 4 ? 0.1 : w - 0.12, h, bite && Math.abs(r) < 4 ? 0.1 : d - 0.1, DARK);
    }
    // a step at the foot, and the stones that split the current
    if (y0 < WATER + 1) {
      g.box(0, (y0 + WATER + 1.1) / 2, 0, 7.4, WATER + 1.1 - y0, 4.6, DARK);
      for (const s of [-1, 1]) g.at(X + s * 3.6, (y0 + WATER + 0.9) / 2, z, Math.PI / 4).box(0, 0, 0, 3.2, WATER + 0.9 - y0, 3.2, DARK);
    }
    g.at(X, 0, z).box(0, this.top - SPRING - 0.2, 0, 6.1, 0.4, 3.3, STONE[2]);
  }
  soffit(u) {
    return -SPRING + (SPRING - 1.55) * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
  }
  arch(g, i, o = [0, 0, 0]) {
    const n = 16,
      a = HALF,
      l = L - 2 * HALF;
    for (let k = 0; k < n; k++) {
      const u0 = k / n,
        u1 = (k + 1) / n,
        z0 = a + l * u0,
        z1 = a + l * u1,
        y0 = this.soffit(u0),
        y1 = this.soffit(u1),
        slab = (w, t, b, c) =>
          g.hexa([[-w, t(0), z1], [w, t(0), z1], [w, t(1), z0], [-w, t(1), z0], [-w, y1 + b, z1], [w, y1 + b, z1], [w, y0 + b, z0], [-w, y0 + b, z0]], c);
      g.at(...o);
      slab(2.7, () => -0.95, 0.02, this.tint());
      // the ring of cut stones along the edge
      slab(2.86, (s) => Math.min(-0.95, (s ? y0 : y1) + 0.75), 0, k % 2 ? STONE[2] : STONE[0]);
    }
  }
  deck(g, i, o = [0, 0, 0]) {
    const n = 6,
      d = L / n;
    g.at(...o);
    for (let k = 0; k < n; k++) g.box(0, -0.5, d * (k + 0.5), 6.4, 0.98, d - 0.03, this.tint()).box(0, -0.92, d * (k + 0.5), 6.9, 0.22, d - 0.02, STONE[2]);
    // a worn road, with two tracks of mud
    g.box(0, 0.012, L / 2, 5.6, 0.03, L, '#4a4640');
    for (const s of [-1, 1]) g.box(s * 1.15, 0.035, L / 2, 0.62, 0.02, L, '#39342c');
  }
  stone(g, i, o) {
    this.arch(g, i, o);
    this.deck(g, i, o);
  }
  steel(g, i) {
    const n = 8,
      d = L / n,
      H = -2.9;
    g.at(0, 0, 0);
    for (let z = 0.2; z < L; z += 0.47) g.box(rr(-0.06, 0.06), -0.06 + rr(-0.015, 0.015), z, 6.1, 0.12, 0.43, pick(WOOD));
    for (const s of [-1, 1]) g.box(s * 2.95, 0.14, L / 2, 0.22, 0.28, L, '#73604a').box(s * 1.05, -0.24, L / 2, 0.24, 0.26, L, STEEL);
    for (const s of [-1, 1]) {
      const x = s * 2.65;
      bar(g, [x, -0.35, 0], [x, -0.35, L], 0.26, STEEL);
      bar(g, [x, H, 0.4], [x, H, L - 0.4], 0.26, STEEL);
      for (let k = 0; k <= n; k++) {
        bar(g, [x, -0.35, clamp(k * d, 0.3, L - 0.3)], [x, H, clamp(k * d, 0.3, L - 0.3)], 0.17, STEEL);
        if (k < n) bar(g, [x, k % 2 ? H : -0.35, k * d], [x, k % 2 ? -0.35 : H, (k + 1) * d], 0.15, k % 3 ? STEEL : RUST);
        // a rail to hold on to
        bar(g, [s * 3.02, 0.2, clamp(k * d, 0.1, L - 0.1)], [s * 3.02, 1.05, clamp(k * d, 0.1, L - 0.1)], 0.07, RUST);
      }
      bar(g, [s * 3.02, 1.05, 0], [s * 3.02, 1.05, L], 0.06, RUST);
    }
    for (let k = 0; k <= n; k++) bar(g, [-2.65, H, clamp(k * d, 0.3, L - 0.3)], [2.65, H, clamp(k * d, 0.3, L - 0.3)], 0.15, STEEL).at(0, 0, 0);
    for (let k = 0; k < n; k++) bar(g, [k % 2 ? 2.65 : -2.65, H, k * d], [k % 2 ? -2.65 : 2.65, H, (k + 1) * d], 0.1, STEEL);
  }
  // what is left of pier 5, with a steel tower on it
  trestle() {
    const g = new Geo(),
      s = new Geo(),
      y = this.gy[5],
      t = (this.stub = this.top - 11.4),
      z = Z(5),
      n = Math.round((t - y) / 1.15);
    for (let k = 0; k < n; k++) g.at(X, y + ((t - y) * (k + 0.5)) / n, z).box(0, 0, 0, 6.4 - (k === n - 1 ? 0.7 : 0), (t - y) / n - 0.03, 3.4 - (k % 2) * 0.12, this.tint());
    g.at(X, (y + WATER + 0.8) / 2, z).box(0, 0, 0, 7.6, WATER + 0.8 - y, 4.8, DARK);
    this.stubM = this.st.mesh(g, null, { mat: this.mat });
    const h = 11.4 - 3.05,
      f = (x, z, k) => [x * lerp(1.15, 1, k), h * k, z * lerp(1.3, 1, k)];
    for (const [a, b] of [[-2.4, -1.1], [2.4, -1.1], [-2.4, 1.1], [2.4, 1.1]]) bar(s, f(a, b, 0), f(a, b, 1), 0.36, STEEL);
    for (let k = 0; k < 4; k++) {
      const u = k / 4,
        v = (k + 1) / 4;
      for (const b of [-1.1, 1.1]) bar(s, f(-2.4, b, u), f(2.4, b, v), 0.13, STEEL), bar(s, f(2.4, b, u), f(-2.4, b, v), 0.13, RUST), bar(s, f(-2.4, b, v), f(2.4, b, v), 0.18, STEEL);
      for (const a of [-2.4, 2.4]) bar(s, f(a, -1.1, u), f(a, 1.1, v), 0.12, STEEL), bar(s, f(a, -1.1, v), f(a, 1.1, v), 0.18, STEEL);
    }
    s.at(0, 0, 0).box(0, 0.1, 0, 6.2, 0.25, 3.2, '#4c4a46').box(0, h + 0.05, 0, 6, 0.3, 3, STEEL);
    this.tower = this.st.mesh(s, [X, t, z], { mat: this.loc });
  }
  ramps(g) {
    // earth up to the north end, a short slope at the south end, and the track over the field
    const st = this.st,
      W = this.W;
    this.grade = (this.top - W.height(X, Z0 - RAMP)) / RAMP;
    const Y = (z) => Math.max(this.top - (Z0 - z) * this.grade, W.height(X, z) + 0.05);
    for (let k = 0; k < 10; k++) {
      const a = Z0 - (RAMP * (k + 1)) / 10,
        b = Z0 - (RAMP * k) / 10 + (k ? 0 : 1),
        e = (z) => 4 + (Y(z) - Math.min(W.height(X - 7, z), W.height(X + 7, z)) + 1) * 1.25,
        q = (z) => Math.min(W.height(X - 8, z), W.height(X + 8, z)) - 1;
      g.at(X, 0, 0).hexa([[-4, Y(b), b], [4, Y(b), b], [4, Y(a), a], [-4, Y(a), a], [-e(b), q(b), b], [e(b), q(b), b], [e(a), q(a), a], [-e(a), q(a), a]], ['#5b4a35', '#54452f', '#5f5039'][k % 3]);
      g.quad([-2.6, Y(b) + 0.04, b], [2.6, Y(b) + 0.04, b], [2.6, Y(a) + 0.04, a], [-2.6, Y(a) + 0.04, a], '#3b342b');
      const h = (Y(a) + Y(b)) / 2;
      st.solid(X, q(a), (a + b) / 2, 8.6, h - q(a) - 0.15, b - a + 0.2);
    }
    g.at(X, 0, 0).hexa([[-3.4, this.top, Z1 + 14], [3.4, this.top, Z1 + 14], [3.4, this.top, Z1], [-3.4, this.top, Z1], [-5, this.top - 5, Z1 + 14], [5, this.top - 5, Z1 + 14], [6, this.top - 5, Z1], [-6, this.top - 5, Z1]], '#5b4a35');
    g.at(X, 0, 0).box(0, this.top + 0.02, Z1 + 7, 5.4, 0.04, 14, '#3b342b');
    st.solid(X, this.top - 5, Z1 + 7, 7.4, 4.95, 14);
    // stone at both ends, where the bridge meets the ground
    for (const [z, h] of [[Z0 - 1.2, 1], [Z1 + 1.2, -1]]) for (const s of [-1, 1]) g.at(X + s * 3.5, this.top - 1.2, z).box(0, 0, 0, 1.3, 5, 2.2, STONE[1]).box(0, 2.7, 0, 1.5, 0.35, 2.4, STONE[2]);
  }
  // a wall along both sides of the road, in short pieces that can be knocked out
  walls() {
    const n = (this.wn = 6),
      l = L / n;
    this.wall = [];
    for (let i = 0; i < N; i++) if (i !== 4 && i !== 5) for (const s of [-1, 1]) for (let k = 0; k < n; k++) this.wall.push({ i, s, u: (k + 0.5) / n, z: Z(i) + l * (k + 0.5), on: true });
    const g = new Geo().at(0, 0, 0);
    g.box(0, 0.42, 0, 0.32, 0.86, l - 0.04, STONE[1]).box(0, 0.9, 0, 0.44, 0.14, l - 0.02, STONE[2]);
    this.wm = new T.InstancedMesh(g.build(), this.loc, this.wall.length);
    this.wm.castShadow = this.wm.receiveShadow = true;
    this.wm.frustumCulled = false;
    this.st.g.add(this.wm);
  }
  // Three rings in white paint, a surveyor's marks. Two on the inside of the piers, one on the far side of the stub in the middle.
  rings() {
    const m = new T.MeshLambertMaterial({ color: 0xf2efe6, emissive: 0x6d6c66, transparent: true, side: T.DoubleSide });
    this.ring = [
      { x: X, y: this.top - 9, z: Z(4) + HALF + 0.42, yaw: 0 },
      { x: X, y: this.top - 9, z: Z(6) - HALF - 0.42, yaw: Math.PI },
      { x: X - 3.35, y: this.top - 12.9, z: Z(5), yaw: -Math.PI / 2 },
    ];
    this.ring.forEach((r, i) => {
      const k = i === 2 ? 0.86 : 1,
        o = new T.Mesh(new T.RingGeometry(1.12 * k, 1.5 * k, 40, 1), m),
        c = new T.Mesh(new T.RingGeometry(0, 0.24 * k, 16, 1), m);
      r.o = new T.Group();
      r.o.add(o, c);
      r.o.position.set(r.x, r.y, r.z);
      r.o.rotation.y = r.yaw;
      this.st.g.add(r.o);
      r.hp = 100;
      r.n = i;
      // a little in front of the wall, for the marker and for those who aim
      r.at = [r.x + Math.sin(r.yaw) * 0.3, r.y, r.z + Math.cos(r.yaw) * 0.3];
    });
  }
  solids() {
    const st = this.st,
      add = (node, u, x, y0, z, w, h, d) => {
        const c = st.solid(x, y0, z, w, h, d);
        this.cs.push({ c, i: node, u, y0: c.y0, y1: c.y1 });
        return c;
      },
      t = this.top;
    for (let i = 0; i <= N; i++) {
      const y = this.gy[i];
      if (i === 5) {
        this.stubC = st.solid(X, y, Z(5), 6.4, this.stub - y, 3.4);
        this.towerC = st.solid(X, this.stub, Z(5), 5.4, 8.4, 2.6);
      } else {
        const c = st.solid(X, y, Z(i), 5.8, t - 1 - y, 2 * HALF + 0.4);
        if (i === 4 || i === 6) this.piers[i].c = c;
      }
    }
    for (let i = 0; i < N; i++) {
      const steel = i === 4 || i === 5;
      for (let k = 0; k < 6; k++) {
        const u = (k + 0.5) / 6,
          z = Z(i) + L * u;
        add(i, u, X, t - (steel ? 0.4 : 1), z, 6.5, steel ? 0.38 : 0.98, L / 6 + 0.05);
        if (steel) for (const s of [-1, 1]) add(i, u, X + s * 2.65, t - 3, z, 0.3, 2.6, L / 6);
      }
      if (!steel)
        for (let k = 0; k < 8; k++) {
          const u = (k + 0.5) / 8,
            y = this.soffit(u + (u < 0.5 ? -0.02 : 0.02));
          const c = add(i, u, X, t + y, Z(i) + HALF + (L - 2 * HALF) * u, 5.6, -0.9 - y, (L - 2 * HALF) / 8);
          if (this.span[i]) (this.span[i].ac ||= []).push(c);
        }
    }
    for (const w of this.wall) w.c = add(w.i, w.u, X + w.s * 3.05, t, w.z, 0.4, 0.95, L / this.wn);
  }
  // everything to where the piers are now
  place() {
    const o = this.off;
    for (const i in this.span) {
      const s = this.span[i],
        k = +i;
      if (s.gone) continue;
      s.o.position.set(X, this.top + o[k], Z(k));
      s.o.rotation.x = -Math.atan2(o[k + 1] - o[k], L);
      s.o.rotation.z = s.roll || 0;
    }
    this.wall.forEach((w, n) => {
      const y = this.top + lerp(o[w.i], o[w.i + 1], w.u);
      E.set(-Math.atan2(o[w.i + 1] - o[w.i], L), 0, 0);
      M.compose(P.set(X + w.s * 3.05, y, w.z), Q.setFromEuler(E), S1.setScalar(w.on ? 1 : 0.0001));
      this.wm.setMatrixAt(n, M);
    });
    this.wm.instanceMatrix.needsUpdate = true;
    for (const e of this.cs) {
      if (e.c.y1 < -900) continue;
      const d = lerp(o[e.i], o[e.i + 1], e.u);
      e.c.y0 = e.y0 + d;
      e.c.y1 = e.y1 + d;
    }
    this.tower.position.y = this.stub + o[5];
  }
  // a piece of the wall goes over the side
  knock(z, s, k = 5) {
    for (const w of this.wall)
      if (w.on && w.s === s && Math.abs(w.z - z) < k) {
        w.on = false;
        this.st.drop(w.c);
        const y = this.floor(X, w.z);
        for (let j = 0; j < 3; j++) this.bits.add(X + s * 3.1, y + 0.3 + 0.2 * j, w.z + (j - 1) * 1.4, 0.35, 0.6, 1.4, 0, 1, { v: [s * rr(1, 3), rr(0, 1.5), rr(-1, 1)] });
      }
    this.place();
  }

  // ---- how it breaks ----
  get broken() {
    return this.ring.filter((r) => r.hp <= 0).length;
  }
  // n: which ring. quick: it was gone before this scene began
  break(n, quick) {
    const r = this.ring[n],
      S = this.S,
      st = this.st;
    r.hp = 0;
    r.o.visible = false;
    const k = this.broken,
      node = [4, 6, 5][n];
    this.to[node] = [-0.95, -0.95, -1.25][n];
    if (n < 2) {
      this.piers[node][0].visible = false;
      this.piers[node][1].visible = true;
    } else this.tower.rotation.z = 0.045;
    if (k === 2) this.dropArch(n === 0 ? 3 : 6, quick);
    if (quick) {
      this.off = this.to.slice();
      return this.place();
    }
    // stone out of the side of it, down into the river
    const q = r.at,
      out = [Math.sin(r.yaw), Math.cos(r.yaw)];
    for (let i = 0; i < 15; i++) {
      const s = rr(0.6, 1.7);
      this.bits.add(q[0] + (n < 2 ? rr(-2.4, 2.4) : rr(0, 1.4)), q[1] + rr(-3.4, 3.4) * (n < 2 ? 1 : 0.4), q[2] + (n < 2 ? -out[1] * rr(0, 0.9) : rr(-1.4, 1.4)), s, s * 0.7, s, 0, rr(0, 0.35), { v: [out[0] * rr(2, 6) + rr(-1, 1), rr(-1, 2.5), out[1] * rr(2, 6)] });
    }
    this.plume(q[0] + out[0] * 2, q[1], q[2] + out[1] * 2, 26, 1.5);
    // dust shakes loose all along the edge
    for (let i = 0; i < 26; i++) {
      const z = Z(3) + rr(0, 4 * L),
        s = i % 2 ? 1 : -1;
      this.S.G.fx.emit(X + s * 3.2, this.top - 1, z, s * rr(0, 1), -rr(0.5, 3), rr(-0.5, 0.5), 0.5, rr(1.8, 3.4), rr(1.6, 3), [0.34, 0.32, 0.29], [0.3, 0.29, 0.27], 0.4, { g: 2, drag: 1.2, wind: 0.6 });
    }
    S.snd.creak(X, this.top - 3, Z(5), 1.5);
    this.groan(1);
  }
  groan(k) {
    const s = this.S.snd,
      p = [X, this.top - 4, Z(5)];
    s.noise(...p, 260, 42, 2.6, 3.2 * k, 'lowpass', 0.8, 150);
    s.noise(...p, 900, 200, 1.5, 1.2 * k, 'lowpass', 0.7, 120, 0.12);
    s.tone(...p, 64, 27, 2.2, 1.9 * k, 'sine', 0, 150);
  }
  dropArch(i, quick) {
    const s = this.span[i];
    if (!s.arch.visible) return;
    s.arch.visible = false;
    this.st.drop(...s.ac);
    const y0 = this.top + this.off[i];
    for (let k = 0; k < 14; k++) {
      const u = (k + 0.5) / 14,
        y = this.soffit(u),
        h = Math.min(3, -0.95 - y);
      for (const e of [-1, 1]) this.bits.add(X + e * 1.4, y0 + y + h / 2, Z(i) + HALF + (L - 2 * HALF) * u, 2.6, h, 1.75, 0, quick ? -9 : 0.5 + Math.abs(u - 0.5) * 0.9 + rr(0, 0.12), { heap: 0.7 });
    }
    // the way through is closed: stone up to over the water
    const z = Z(i) + L / 2,
      g = this.W.height(X, z);
    this.st.solid(X, g, z, 7, Math.max(WATER + 1.4, g + 2.6) - g, L * 0.72);
    if (!quick) this.st.moves.push(this.after(0.6, () => (this.groan(1.3), this.plume(X, y0 - 5, z, 34, 2.2))));
  }
  after(t, f) {
    return (dt) => (t -= dt) <= 0 && (f(), true);
  }
  plume(x, y, z, n, k) {
    for (let i = 0; i < n; i++)
      this.S.G.fx.emit(x + rr(-2, 2) * k, y + rr(-2, 2), z + rr(-2, 2) * k, rr(-4, 4) * k, rr(-2, 4), rr(-4, 4) * k, 1.1 * k, rr(3, 6.5) * k, rr(2.2, 5.5), [0.4, 0.38, 0.35], [0.3, 0.29, 0.28], rr(0.4, 0.7), { g: 0.5, drag: 1.5, wind: 0.6, fade: 0.06 });
  }
  // a column of water where something heavy lands
  splash(x, z, k = 1) {
    if (this.down) k *= 0.62; // so much goes in at once that the spray would hide all of it
    const F = this.S.G.fx,
      A = [0.62, 0.64, 0.62],
      B = [0.42, 0.44, 0.44];
    for (let i = 0; i < 13 * k; i++) {
      const a = R() * 6.28,
        r = Math.sqrt(R()) * k,
        o = rr(0.4, 2.4);
      F.emit(x + Math.cos(a) * r, WATER + 0.2, z + Math.sin(a) * r, Math.cos(a) * o, rr(5, 13) * Math.sqrt(k), Math.sin(a) * o, 0.55 * k, rr(1.5, 2.9) * k, rr(1, 2), A, B, 0.75, { g: 11, drag: 0.35, wind: 0.35, fade: 0.02 });
    }
    for (let i = 0; i < 8 * k; i++) {
      const a = R() * 6.28;
      F.emit(x, WATER + 0.3, z, Math.cos(a) * rr(3, 7) * k, rr(0.5, 1.6), Math.sin(a) * rr(3, 7) * k, 0.8, rr(2, 4) * k, rr(1, 2.2), A, B, 0.5, { drag: 1.5, g: 0.6, wind: 0.5 });
    }
    this.S.snd.noise(x, WATER, z, 2600, 260, 0.9 + 0.5 * k, 1.5 * k, 'lowpass', 0.6, 90);
  }
  // The middle. First the steel, then the piers on both sides of it, and the arches that leaned on them.
  // on.span(i): this span is gone now, and whatever stood on it falls
  collapse(on) {
    this.down = 0.001;
    this.on = on;
    this.plan = [
      [0, () => (this.groan(1.6), this.S.snd.creak(X, this.top, Z(5), 2), this.S.snd.snap(X, this.top, Z(5)), this.fall(5, 1.1), (this.tower.visible = false), this.st.drop(this.towerC), this.beams())],
      [0.75, () => this.S.snd.snap(X, this.top, Z(4) + 9)],
      [2.5, () => (this.S.snd.snap(X, this.top, Z(6)), this.groan(2), (this.g[5] = 5.5))],
      [4.0, () => this.shatter(5)],
      [4.6, () => (this.shatter(4), this.groan(2))],
      [4.9, () => (this.crumble(6), this.fall(6, 9.8))],
      [5.8, () => (this.crumble(4), this.fall(4, 9.8), this.groan(2.2))],
      [6.3, () => this.shatter(6)],
      [7.1, () => this.shatter(3)],
      [8.3, () => this.groan(1.4)],
    ];
  }
  fall(i, g) {
    this.vel[i] = -0.4;
    this.g = this.g || {};
    this.g[i] = g;
  }
  beams() {
    for (let i = 0; i < 12; i++) this.bits.add(X + rr(-2.4, 2.4), this.stub + rr(1, 8), Z(5) + rr(-1.2, 1.2), 0.32, 0.32, rr(3, 6), 2, 0, { v: [rr(-3, 3), rr(-2, 1), rr(-4, 4)], w: rr(-2, 2) });
  }
  crumble(i) {
    for (const m of this.piers[i]) m.visible = false;
    this.st.drop(this.piers[i].c);
    const y0 = Math.max(this.gy[i], WATER - 1.5),
      h = this.top - 1 - y0;
    for (let k = 0; k < 9; k++)
      for (const s of [-1, 1]) this.bits.add(X + s * 1.45, y0 + (h * (k + 0.5)) / 9, Z(i), 2.8, h / 9, 2.7, 0, (k / 9) * 0.35 + rr(0, 0.12), { v: [s * rr(0.3, 2.2), 0, rr(-2, 2)], heap: 1.6, w: rr(-0.7, 0.7) });
    this.plume(X, y0 + h * 0.5, Z(i), 16, 1.5);
  }
  // a span stops being one thing
  shatter(i) {
    const s = this.span[i],
      o = this.off,
      steel = i === 4 || i === 5,
      a = o[i],
      b = o[i + 1],
      v = (u) => lerp(this.vel[i], this.vel[i + 1], u),
      n = 6,
      l = L / n,
      rx = -Math.atan2(b - a, L);
    if (s.gone) return;
    s.gone = true;
    s.o.visible = false;
    for (const e of this.cs) if (e.i === i) this.st.drop(e.c);
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n,
        z = Z(i) + L * u,
        y = this.top + lerp(a, b, u),
        o = { v: [0, v(u), 0], rx, heap: 1.2 };
      if (steel) {
        for (let j = 0; j < 3; j++) this.bits.add(X + rr(-0.3, 0.3), y - 0.06, z + (j - 1) * l * 0.33, 5.9, 0.13, l * 0.31, 1, rr(0, 0.25), { ...o, w: rr(-1.5, 1.5) });
        for (const q of [-1, 1]) {
          this.bits.add(X + q * 2.65, y - 0.4, z, 0.26, 0.26, l, 2, rr(0, 0.3), { ...o, w: rr(-1, 1) });
          this.bits.add(X + q * 2.65, y - 2.8, z, 0.26, 0.26, l, 2, rr(0, 0.3), { ...o, w: rr(-1, 1) });
          this.bits.add(X + q * 2.65, y - 1.6, z, 0.16, 0.16, l * 1.1, 2, rr(0, 0.3), { ...o, rx: rx + (k % 2 ? 0.55 : -0.55), w: rr(-1, 1) });
        }
      } else {
        const d = i === 3 ? 1 - u : u;
        for (const q of [-1, 1]) {
          this.bits.add(X + q * 1.6, y - 0.5, z, 3.15, 1, l - 0.05, 0, d * 0.3 + rr(0, 0.1), { ...o, w: rr(-0.5, 0.5) });
          this.bits.add(X + q * 3.05, y + 0.45, z, 0.32, 0.9, l - 0.05, 0, d * 0.3 + rr(0, 0.15), { ...o, v: [q * rr(0.4, 1.8), v(u), 0], w: rr(-1.5, 1.5) });
        }
      }
    }
    if (!steel) {
      for (const w of this.wall) if (w.i === i) w.on = false;
      if (s.arch.visible) {
        s.arch.visible = false;
        for (let k = 0; k < 8; k++) {
          const u = (k + 0.5) / 8,
            y = this.soffit(u),
            h = Math.min(4, -1 - y);
          for (const e of [-1, 1]) this.bits.add(X + e * 1.4, this.top + lerp(a, b, u) + y + h / 2, Z(i) + HALF + (L - 2 * HALF) * u, 2.7, h, 3, 0, rr(0, 0.2), { v: [e * rr(0, 0.8), v(u), 0], heap: 1.4, w: rr(-0.4, 0.4) });
        }
      }
    }
    this.plume(X, this.top + (a + b) / 2 - 1, Z(i) + L / 2, steel ? 8 : 20, steel ? 1.2 : 1.7);
    this.on && this.on.span && this.on.span(i);
  }
  // the torn ends that are left, with iron sticking out of them
  tornEnds() {
    const g = new Geo();
    for (const [z, s] of [[Z(3) + HALF, 1], [Z(7) - HALF, -1]]) {
      for (let k = 0; k < 7; k++) {
        const w = 6.2 / 7,
          l = rr(0.8, 3.6);
        g.at(X - 3.1 + w * (k + 0.5), this.top - 0.5, z + (s * l) / 2).box(0, 0, 0, w, rr(0.7, 0.98), l, this.tint());
        if (k % 2) bar(g, [X - 3.1 + w * (k + 0.5), this.top - 0.5, z + s * l], [X - 3 + w * k, this.top - rr(0.6, 2), z + s * (l + rr(0.8, 2))], 0.06, '#4a3529');
      }
      for (let k = 0; k < 4; k++) {
        const y = this.soffit(0.02 + k * 0.035);
        g.at(X, this.top + (y - 1) / 2, z + s * (k * 0.8 + 0.3)).box(0, 0, 0, 5.4 - rr(0, 1), -1 - y, 0.85, this.tint());
      }
    }
    this.torn = this.st.mesh(g, null, { mat: this.mat });
    for (const [z, s] of [[Z(3) + HALF, 1], [Z(7) - HALF, -1]]) this.st.solid(X, this.top - 3, z + s * 1.2, 6.2, 2.98, 2.4);
  }
  step(dt) {
    let m = false;
    if (this.down) {
      this.down += dt;
      while (this.plan.length && this.plan[0][0] <= this.down) this.plan.shift()[1]();
      for (const i in this.g || {}) {
        this.vel[i] -= this.g[i] * dt;
        this.off[i] = Math.max(-24, this.off[i] + this.vel[i] * dt);
        m = true;
      }
      if (!this.torn && this.down > 7.05) this.tornEnds();
    } else
      for (let i = 0; i <= N; i++) {
        // it gives way, and a little too much, and settles
        const e = this.to[i] - this.off[i];
        if (Math.abs(e) < 0.002 && Math.abs(this.vel[i]) < 0.01) continue;
        this.vel[i] += (e * 22 - this.vel[i] * 5) * dt;
        this.off[i] += this.vel[i] * dt;
        m = true;
      }
    if (m) this.place();
    this.bits.step(dt);
  }
}

// Broken stone, steel and planks: boxes that wait, fall, turn, and stay where they land. One draw call.
const KIND = [STONE, WOOD, [STEEL, STEEL, RUST]];
class Bits {
  constructor(B) {
    this.B = B;
    this.max = 420;
    this.n = 0;
    this.l = [];
    const g = new Geo().at(0, 0, 0).box(0, 0, 0, 1, 1, 1, '#ffffff', 0.93, 0.96);
    this.m = new T.InstancedMesh(g.build(), B.loc, this.max);
    this.m.castShadow = this.m.receiveShadow = true;
    this.m.frustumCulled = false;
    this.m.count = 0;
    B.st.g.add(this.m);
  }
  // wait: seconds until it lets go. -9: it has been lying there for a while. heap: how high it may end up on top of others
  add(x, y, z, w, h, d, kind, wait, o = {}) {
    if (this.n >= this.max) return;
    const b = { i: this.n++, p: [x, y, z], s: [w, h, d], t: wait, v: o.v || [rr(-0.5, 0.5), 0, rr(-0.5, 0.5)], r: [o.rx || 0, 0, 0], w: [(o.w ?? rr(-1.6, 1.6)) * 1, rr(-0.5, 0.5), (o.w ?? rr(-1.6, 1.6)) * 0.7], heap: o.heap || 0, on: true };
    this.m.setColorAt(b.i, new T.Color(pick(KIND[kind])).multiplyScalar(rr(0.8, 1.1)));
    if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true;
    this.m.count = this.n;
    this.l.push(b);
    if (wait === -9) {
      this.rest(b);
      b.p[1] = b.y;
      b.on = false;
      b.r = [rr(-0.5, 0.5), rr(-1, 1), rr(-0.5, 0.5)];
    }
    this.put(b);
    return b;
  }
  rest(b) {
    b.y = this.B.W.height(b.p[0], b.p[2]) + rr(0, 1) * b.heap * 2.2 + Math.min(...b.s) * 0.4;
    return b.y;
  }
  put(b) {
    E.set(...b.r);
    M.compose(P.set(...b.p), Q.setFromEuler(E), S1.set(...b.s));
    this.m.setMatrixAt(b.i, M);
    this.m.instanceMatrix.needsUpdate = true;
  }
  step(dt) {
    let sp = 0;
    for (const b of this.l) {
      if (!b.on) continue;
      if ((b.t -= dt) > 0) continue;
      const wet = b.p[1] < WATER;
      b.v[1] -= (wet ? 3 : 9.8) * dt;
      if (wet) for (let i = 0; i < 3; i++) (b.v[i] *= 1 - 2.2 * dt), (b.w[i] *= 1 - 1.5 * dt);
      for (let i = 0; i < 3; i++) (b.p[i] += b.v[i] * dt), (b.r[i] += b.w[i] * dt);
      const big = b.s[0] * b.s[1] * b.s[2];
      if (!b.wet && b.p[1] < WATER + 0.2 && this.B.W.height(b.p[0], b.p[2]) < WATER - 0.3) {
        b.wet = true;
        if (big > 1.2 && sp < 5) (this.B.splash(b.p[0], b.p[2], clamp(Math.cbrt(big) * 0.75, 0.6, 1.9)), sp++);
      }
      const y = b.y ?? this.rest(b);
      if (b.p[1] < y) {
        b.p[1] = y;
        b.on = false;
        if (!b.wet && big > 1) this.B.plume(b.p[0], y, b.p[2], 3, 1);
      }
      this.put(b);
    }
  }
}
