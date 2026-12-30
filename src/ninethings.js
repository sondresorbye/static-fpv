// The things the nine carry in the photograph, for the ending: food tin, machine gun, wrapped rifle, radio, bag, helmet, caps and coats. Made for
// people who stand dark against the sky, so the outline is what counts and the colours are plain. Under 12 000 triangles for all, one material.
//   const things = new NineThings(group, { eik: m, lo: m, ... }, { mat, off: ['set'] });   m: the soldiers, only those who are there
//   things.tin        the food tin. { Mesh }, held by Joss when he is there. Set things.tin.free = true to place it yourself
//   NineThings.lid()  a Geo of the closed tin, for the crate
// Each thing hangs on a bone or between two hands, and follows from the moment the soldier is drawn (A.hold in soldier.js). Numbers are in the rest
// pose of the figure there: metres, feet at 0, face +z, left +x. Same numbers as photo/render.py.
import * as T from 'three';
import { Geo } from './util.js';
const PEL = 0,
  CHE = 2,
  NEC = 3,
  HEA = 4,
  HAND = [8, 12], // left, right
  V = (p) => new T.Vector3(...p),
  DEG = Math.PI / 180,
  // brightness only: metal, dull, cloth, wood, leather
  IRON = '#26282a',
  DULL = '#34382f',
  CLOTH = '#4a4c40',
  COAT = '#3f3c35',
  WOOD = '#59452e',
  WEB = '#2e2f28',
  TIN = '#a7a69a';

// ---- shapes ----
// a round bar through points. r: one radius, or one for each point. n: sides
function bar(g, pts, r, col, n = 6) {
  const P = pts.map(V),
    R = (i) => (Array.isArray(r) ? r[i] : r),
    up = new T.Vector3(),
    rings = P.map((p, i) => {
      const t = P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize();
      if (!i) up.set(Math.abs(t.y) > 0.9 ? 1 : 0, Math.abs(t.y) > 0.9 ? 0 : 1, 0);
      const x = up.clone().cross(t).normalize(),
        y = t.clone().cross(x);
      up.copy(y);
      return Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2;
        return p.clone().addScaledVector(x, Math.cos(a) * R(i)).addScaledVector(y, Math.sin(a) * R(i)).toArray();
      });
    });
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < n; k++) g.quad(rings[i - 1][k], rings[i - 1][(k + 1) % n], rings[i][(k + 1) % n], rings[i][k], col);
  for (const [c, w, s] of [[P[0], rings[0], -1], [P[P.length - 1], rings[rings.length - 1], 1]])
    for (let k = 0; k < n; k++) s > 0 ? g.tri(c.toArray(), w[k], w[(k + 1) % n], col) : g.tri(c.toArray(), w[(k + 1) % n], w[k], col);
  return g;
}
// a soft line through a few points
const bow = (pts, n) => new T.CatmullRomCurve3(pts.map(V)).getPoints(n).map((p) => p.toArray());
// a skin over rings: f(a, i) gives the point at the angle a in ring i, from a0 to a1. both: seen from the inside too
function shell(g, rows, n, f, col, { a0 = 0, a1 = Math.PI * 2, both = false } = {}) {
  const at = (k, i) => f(a0 + ((a1 - a0) * k) / n, i);
  for (let i = 1; i < rows; i++)
    for (let k = 0; k < n; k++) {
      const q = [at(k, i - 1), at(k, i), at(k + 1, i), at(k + 1, i - 1)];
      g.quad(...q, col);
      if (both) g.quad(...q.reverse(), col, 0.5);
    }
  return g;
}
// a strap that lies flat on the chest
function strap(g, pts, w = 0.026) {
  const P = bow(pts, 9);
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]],
      d = V(b).sub(V(a)).normalize(),
      s = d.cross(new T.Vector3(a[0], 0, a[2] + 0.02).normalize()).normalize().multiplyScalar(w / 2),
      q = [V(a).add(s), V(a).sub(s), V(b).sub(s), V(b).add(s)].map((v) => v.toArray());
    g.quad(...q, WEB);
    g.quad(...q.reverse(), WEB);
  }
  return g;
}
// along z, the muzzle forward, 0 at the grip. long: the marksman's, with a scope and strips of cloth round the barrel
function rifle(long) {
  const g = new Geo().at(0, 0, 0),
    L = long ? 0.62 : 0.42;
  g.box(0, 0.03, 0.06, 0.042, 0.066, 0.26, IRON).box(0, -0.045, -0.012, 0.03, 0.1, 0.044, IRON).box(0, -0.075, 0.12, 0.026, long ? 0.08 : 0.15, 0.06, IRON);
  g.box(0, 0.012, -0.2, 0.038, long ? 0.11 : 0.085, 0.27, long ? WOOD : DULL, 1, 0.94);
  bar(g, [[0, 0.035, 0.18], [0, 0.035, 0.2], [0, 0.035, long ? 0.42 : 0.38]], [0.02, 0.026, 0.022], long ? WOOD : DULL, 8);
  bar(g, [[0, 0.04, 0.3], [0, 0.04, L + 0.2], [0, 0.04, L + 0.205], [0, 0.04, L + 0.28]], [0.0095, 0.0095, 0.016, 0.015], IRON);
  if (!long) return g.box(0, 0.095, 0.06, 0.035, 0.035, 0.08, IRON).box(0, 0.08, 0.36, 0.008, 0.05, 0.012, IRON);
  bar(g, [[0, 0.098, -0.05], [0, 0.098, 0], [0, 0.098, 0.02], [0, 0.098, 0.19], [0, 0.098, 0.22], [0, 0.098, 0.29]], [0.021, 0.021, 0.015, 0.015, 0.024, 0.026], IRON, 8);
  for (const z of [0.02, 0.17]) g.box(0, 0.075, z, 0.018, 0.034, 0.02, IRON);
  // wrapped unevenly, and one end hangs loose
  bar(g, Array.from({ length: 13 }, (_, i) => [0.004 * Math.sin(i * 2.1), 0.039, 0.22 + i * 0.036]), Array.from({ length: 13 }, (_, i) => (i % 2 ? 0.034 : 0.026) + 0.003 * Math.sin(i * 3.7)), CLOTH, 7);
  bar(g, [[0.02, 0.03, 0.6], [0.05, 0.02, 0.57], [0.06, 0.0, 0.5]], [0.008, 0.012, 0.004], CLOTH, 4);
  return g;
}
function gun() {
  const g = new Geo().at(0, 0, 0);
  g.box(0, 0.02, 0.08, 0.075, 0.11, 0.44, IRON).box(0, 0.085, 0.06, 0.085, 0.02, 0.3, IRON).box(0, 0, -0.26, 0.05, 0.11, 0.26, WOOD, 1, 0.92).box(0, -0.085, -0.05, 0.03, 0.1, 0.045, IRON);
  bar(g, [[0, 0.03, 0.3], [0, 0.03, 0.32], [0, 0.03, 0.7], [0, 0.03, 0.72]], [0.02, 0.031, 0.031, 0.02], IRON, 9);
  bar(g, [[0, 0.03, 0.7], [0, 0.03, 0.92], [0, 0.03, 0.925], [0, 0.03, 0.99]], [0.013, 0.013, 0.021, 0.024], IRON, 8);
  for (const s of [-1, 1]) bar(g, [[s * 0.02, 0, 0.66], [s * 0.035, -0.035, 0.42], [s * 0.035, -0.04, 0.38]], 0.008, IRON, 5);
  bar(g, [[0, 0.1, 0.12], [0, 0.15, 0.16], [0, 0.15, 0.26], [0, 0.1, 0.3]], 0.009, IRON, 5);
  // the belt of rounds, hanging over his knee
  const c = bow([[0.04, 0.06, 0.12], [0.1, 0.05, 0.13], [0.13, -0.04, 0.15], [0.12, -0.18, 0.17], [0.1, -0.3, 0.2]], 24);
  for (const [x, y, z] of c) g.box(x, y, z, 0.011, 0.011, 0.062, '#a58a4c');
  return g;
}
function tin(shut) {
  const g = new Geo().at(0, 0, 0),
    r = (a, k) => [0.0525 * k * Math.cos(a) * 1.18, 0, 0.046 * k * Math.sin(a) * 1.05],
    y = [-0.036, -0.036, -0.03, 0.03, 0.036, 0.036, -0.026, -0.026],
    k = [0, 0.94, 1, 1, 1.03, 0.95, 0.93, 0];
  shell(g, shut ? 4 : 8, 16, (a, i) => ((p) => [p[0], y[i], p[2]])(r(-a, k[i])), TIN);
  if (shut) shell(g, 5, 16, (a, i) => ((p) => [p[0], [0.026, 0.044, 0.05, 0.05, 0.05][i], p[2]])(r(-a, [1.06, 1.06, 1, 0.5, 0][i])), TIN);
  return bar(g, bow([[-0.062, 0.03, 0.01], [-0.05, 0.075, 0.01], [0, 0.09, 0.01], [0.05, 0.075, 0.01], [0.062, 0.03, 0.01]], 8), 0.0025, TIN, 4);
}
// the same shape as the one the others have on: 0 in the middle of the rim
function helmet() {
  const g = new Geo().at(0, 0, 0),
    K = [0, 0.3, 0.55, 0.78, 0.94, 1, 1.02],
    f = (s) => (a, i) => {
      const q = Math.sin((K[Math.min(i, 5)] * Math.PI) / 2),
        y = 0.118 * Math.cos((K[Math.min(i, 5)] * Math.PI) / 2),
        e = Math.max(0, -Math.cos(a)) * 0.04 + 0.012 * Math.abs(Math.sin(a)) * (Math.cos(a) < 0.4 ? 1 : 0);
      return [(0.104 * q + (i === 6 ? 0.006 : 0)) * s * Math.sin(a), y * s - (i > 3 ? e : 0) + (i === 6 ? -0.006 : 0), (0.125 * q + (i === 6 ? 0.006 : 0)) * s * Math.cos(a)];
    };
  shell(g, 7, 18, f(1), CLOTH);
  shell(g, 7, 18, (a, i) => f(0.93)(-a, i), WEB);
  for (const s of [-1, 1]) bar(g, bow([[s * 0.095, -0.005, 0.01], [s * 0.09, -0.07, 0.02], [s * 0.03, -0.13, 0.03]], 5), 0.004, WEB, 4);
  return g;
}
function knit() {
  const g = new Geo().at(0, 0, 0),
    R = [[0, 0.108], [0.4, 0.1], [0.7, 0.077], [0.9, 0.044], [1, 0.012], [1.07, 0.008], [1.09, -0.01], [1.06, -0.03], [0.96, -0.034]];
  return shell(g, R.length, 18, (a, i) => [0.101 * R[i][0] * Math.sin(a), 1.7 + R[i][1] - 0.022 * (i > 3) * (1 - Math.cos(a)), -0.013 + 0.122 * R[i][0] * Math.cos(a)], CLOTH);
}
// a field cap: flat on top, higher in front, and a peak
function cap() {
  const g = new Geo().at(0, 0, 0),
    R = [[0, 0.084], [0.9, 0.082], [1.02, 0.07], [1.02, 0.03], [1.02, -0.014]],
    n = 9;
  shell(g, 5, 18, (a, i) => [0.1 * R[i][0] * Math.sin(a), 1.7 + R[i][1] * (1 + 0.16 * Math.cos(a) * (i < 3)), -0.012 + 0.122 * R[i][0] * Math.cos(a)], COAT);
  shell(g, 2, n, (a, i) => [Math.sin(a) * (0.099 + i * -0.012), 1.692 - i * (0.012 + 0.026 * Math.abs(Math.sin(a))), -0.012 + Math.cos(a) * (0.12 + i * 0.072)], COAT, { a0: -1.05, a1: 1.05, both: true });
  return g;
}
// the lower half of a long coat. open: it hangs apart in front
function skirt(len, open) {
  const g = new Geo().at(0, 0, 0),
    rows = 6,
    [a0, a1] = open ? [0.4, Math.PI * 2 - 0.48] : [0.06, Math.PI * 2 - 0.02],
    f = (a, i) => {
      const s = i / (rows - 1),
        fold = s * (0.016 * Math.sin(a * 9 + 2 * Math.sin(a * 2)) + 0.008 * Math.sin(a * 5 + 1)),
        r = 1 + 0.28 * s;
      return [(0.185 * r + fold) * Math.sin(a), 1.06 - (1.06 - len) * s - 0.012 * s * Math.sin(a * 3), (0.142 * r + fold) * Math.cos(a) + 0.02 * s];
    };
  return shell(g, rows, 30, f, COAT, { a0, a1, both: true });
}
// the front of the open coat, from the collar down
function lapels() {
  const g = new Geo().at(0, 0, 0),
    P = [[0.05, 1.5, 0.06, 0.045], [0.075, 1.42, 0.135, 0.055], [0.07, 1.3, 0.165, 0.045], [0.06, 1.16, 0.16, 0.04], [0.07, 1.04, 0.165, 0.04]];
  for (const s of [-1, 1])
    for (let i = 1; i < P.length; i++) {
      const [a, b] = [P[i - 1], P[i]],
        q = [[s * a[0], a[1], a[2]], [s * (a[0] + a[3]), a[1], a[2] - 0.02], [s * (b[0] + b[3]), b[1], b[2] - 0.02], [s * b[0], b[1], b[2]]];
      g.quad(...q, COAT);
      g.quad(...q.slice().reverse(), COAT);
    }
  // and the collar stands up behind
  return shell(g, 2, 12, (a, i) => [0.082 * (1 + i * 0.2) * Math.sin(a), 1.5 + (1 - i) * 0.075, -0.012 + 0.082 * (1 + i * 0.2) * Math.cos(a)], COAT, { a0: 0.7, a1: Math.PI * 2 - 0.7, both: true });
}
function scarf() {
  const g = new Geo().at(0, 0, 0),
    n = 26;
  bar(
    g,
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 4;
      return [(0.078 + 0.008 * Math.sin(a * 0.5)) * Math.sin(a), 1.5 + (0.02 * a) / 6.3 + 0.012 * Math.sin(a + 1), 0.08 * Math.cos(a) - 0.012];
    }),
    Array.from({ length: n + 1 }, (_, i) => 0.024 + 0.003 * Math.sin(i * 2.3)),
    CLOTH,
    7,
  );
  for (const [x, L] of [[0.03, 0.27], [0.056, 0.2]]) bar(g, bow([[x - 0.01, 1.5, 0.085], [x, 1.45, 0.13], [x + 0.012, 1.4, 0.15], [x + 0.016, 1.5 - L, 0.158]], 7), 0.02, CLOTH, 6);
  return g;
}
function bag() {
  const g = new Geo();
  g.at(0.2, 0.9, 0.1, 28 * DEG).box(0, 0, 0, 0.31, 0.24, 0.13, WEB, 0.93, 0.86).box(0, -0.135, 0, 0.29, 0.03, 0.11, WEB, 1.06, 1.18);
  g.box(0, 0.045, 0.012, 0.325, 0.17, 0.142, CLOTH, 0.93, 0.86); // the flap
  for (const x of [-0.06, 0.06]) g.box(x, -0.045, 0.085, 0.022, 0.09, 0.006, WOOD).box(x, -0.07, 0.09, 0.03, 0.02, 0.006, TIN);
  return g;
}
// the set on the ground: 0 at the foot of it, the front +z
function radio() {
  const g = new Geo().at(0, 0, 0);
  g.box(0, 0.19, 0, 0.34, 0.36, 0.15, DULL).box(0, 0.19, 0.078, 0.31, 0.33, 0.012, '#4a4f44');
  for (const [x, y, r] of [[-0.1, 0.28, 0.026], [0.02, 0.29, 0.018], [0.1, 0.28, 0.022], [-0.09, 0.16, 0.016], [-0.03, 0.16, 0.016], [0.03, 0.16, 0.016], [0.1, 0.15, 0.03]]) g.cyl(x, y, 0.092, r, 0.02, IRON, 8, 'z');
  bar(g, [[-0.12, 0.37, 0], [-0.1, 0.415, 0], [0.1, 0.415, 0], [0.12, 0.37, 0]], 0.01, WEB, 5);
  bar(g, bow([[0.13, 0.37, -0.04], [0.14, 0.9, -0.05], [0.17, 1.5, -0.09], [0.23, 2.0, -0.16]], 9), Array.from({ length: 10 }, (_, i) => 0.0065 - i * 0.0004), IRON, 4);
  return g;
}
function handset() {
  const g = new Geo().at(0, 0, 0);
  bar(g, bow([[-0.01, -0.09, 0.015], [0, -0.075, 0.02], [0.004, 0, 0.005], [0, 0.075, 0.02], [-0.01, 0.09, 0.015]], 8), 0.017, IRON, 7);
  for (const y of [-0.09, 0.09]) g.cyl(-0.01, y, 0.03, 0.024, 0.032, IRON, 9, 'z');
  return g;
}
// from 0 to (0, 0, 1), sagging along -y. Stretched between the handset and the set
function cord() {
  const n = 60;
  return bar(new Geo().at(0, 0, 0), Array.from({ length: n + 1 }, (_, i) => ((t) => [0.012 * Math.cos(i * 1.9), 0.012 * Math.sin(i * 1.9) - 0.5 * t * (1 - t), t])(i / n)), 0.0035, IRON, 3);
}
function phones() {
  const g = new Geo().at(0, 0, 0),
    n = 14;
  bar(g, Array.from({ length: n + 1 }, (_, i) => ((a) => [0.105 * Math.cos(a), 1.65 + 0.146 * Math.sin(a), -0.006])(-0.1 + (i / n) * (Math.PI + 0.2))), 0.007, IRON, 5);
  for (const s of [-1, 1]) g.cyl(s * 0.105, 1.64, -0.006, 0.037, 0.034, IRON, 12, 'x');
  return g;
}
// over the shoulder
const braid = () => {
  const c = bow([[0.03, 1.64, -0.11], [0.08, 1.56, -0.075], [0.094, 1.48, 0], [0.09, 1.4, 0.085], [0.08, 1.32, 0.12]], 18);
  return bar(new Geo().at(0, 0, 0), c, c.map((_, i) => (i === 18 ? 0.004 : 0.0145 + 0.005 * Math.abs(Math.sin(i * 1.3)))), '#1b1815', 6);
};

// ---- where they hang ----
const A = new T.Vector3(),
  B = new T.Vector3(),
  X = new T.Vector3(),
  Y = new T.Vector3(),
  Z = new T.Vector3(),
  N = new T.Matrix4(),
  I = new T.Matrix4();
// local z from a to b, y as near up as it gets. k: stretched
function frame(out, a, b, up, s, k) {
  Z.copy(b).sub(a);
  const l = Z.length();
  Z.divideScalar(l);
  X.copy(up).cross(Z).normalize();
  Y.copy(Z).cross(X);
  return out.makeBasis(X.multiplyScalar(s), Y.multiplyScalar(s), Z.multiplyScalar(k ? l : s)).setPosition(a);
}
const UP = new T.Vector3(0, 1, 0),
  FRONT = new T.Vector3();
// [name, shape, where]. where: a bone, or a function (hang, man) that fills hang.out
const palm = (h, i, v) => h.at(HAND[i], v.set((i ? -1 : 1) * 0.172, 0.775, 0)),
  back = (h) => frame(h.out, h.at(CHE, A.set(0.09, 1.16, -0.19)), h.at(CHE, B.set(-0.2, 1.8, -0.16)), FRONT.setFromMatrixColumn(h.bone(CHE), 2).negate(), h.s, 0),
  WHAT = {
    ask: [
      // stands beside him, with his hand round it
      ['rifle', () => rifle(true), (h, m) => (palm(h, 1, A), (B.copy(A).y = m.y + 1.6 * h.s), A.setY(m.y + 0.37 * h.s), (A.x -= 0.02), (B.x += 0.02), frame(h.out, A, B, FRONT.setFromMatrixColumn(h.bone(PEL), 2), h.s, 0))],
      ['cap', knit, HEA],
      ['scarf', scarf, NEC],
      ['coat', () => skirt(0.62, false), PEL],
    ],
    myr: [['gun', gun, (h) => (palm(h, 1, A), palm(h, 0, B), h.push(PEL, A, -0.06, 0.015, 0.03), h.push(PEL, B, 0.04, 0.06, 0.06), frame(h.out, A, B, UP, h.s, 0))]],
    rim: [
      ['rifle', () => rifle(false), back],
      ['strap', () => strap(new Geo().at(0, 0, 0), [[-0.13, 1.5, -0.03], [-0.1, 1.44, 0.11], [0, 1.3, 0.195], [0.1, 1.17, 0.195], [0.19, 1.08, 0.06]]), CHE],
    ],
    tinde: [['rifle', () => rifle(false), back]],
    lo: [['tin', () => tin(false), (h) => (palm(h, 0, A), h.push(PEL, A, -0.072, 0.02, 0.01), (N.copy(h.bone(PEL)), h.out.extractRotation(N).scale(X.setScalar(h.s)).setPosition(A)))]],
    eik: [
      ['helmet', helmet, (h) => (h.at(HAND[1], A.set(-0.2, 0.82, 0)), h.push(PEL, A, 0.045, 0.06, -0.05), h.out.copy(h.bone(PEL)).setPosition(A).multiply(I.makeRotationZ(-70 * DEG)))],
      ['strap', () => strap(new Geo().at(0, 0, 0), [[0.13, 1.5, -0.03], [0.1, 1.44, 0.11], [0, 1.28, 0.195], [-0.12, 1.12, 0.185], [-0.19, 1.04, 0.04]]), CHE],
    ],
    siv: [
      ['bag', bag, PEL],
      ['strap', () => strap(new Geo().at(0, 0, 0), [[-0.13, 1.49, -0.04], [-0.1, 1.44, 0.11], [-0.02, 1.32, 0.19], [0.08, 1.17, 0.19], [0.17, 1.03, 0.15]], 0.034), CHE],
      ['braid', braid, HEA],
    ],
    vik: [
      // on the side of the others: the last drone does not see far enough to the other side of him, where it stands in the photograph
      ['set', radio, (h, m) => ((h.set = h.out), N.makeRotationY(m.yaw + 26 * DEG), A.set(-0.5, 0, 0.3).applyMatrix4(I.makeRotationY(m.yaw)), h.out.copy(N).setPosition(m.x + A.x, m.y, m.z + A.z))],
      ['handset', handset, (h) => (palm(h, 1, A), h.out.copy(h.bone(HAND[1])).setPosition(A))],
      ['cord', cord, (h) => (palm(h, 1, A), h.set ? B.set(-0.13, 0.3, 0.1).applyMatrix4(h.set) : B.copy(A).setY(A.y - 0.5), frame(h.out, A, B, UP, 1, 1))],
      ['phones', phones, HEA],
    ],
    berg: [
      ['cap', cap, HEA],
      ['coat', () => skirt(0.55, true), PEL],
      ['lapels', lapels, CHE],
    ],
  };
export class NineThings {
  constructor(g, men, { mat, off = [] } = {}) {
    this.mat = mat || new T.MeshLambertMaterial({ vertexColors: true });
    this.l = [];
    for (const id in WHAT) {
      if (!men[id]) continue;
      const m = men[id],
        l = WHAT[id]
          .filter(([name]) => !off.includes(name))
          .map(([name, make, on]) => {
            const o = new T.Mesh(make().build(), this.mat);
            o.name = id + ' ' + name;
            o.castShadow = o.receiveShadow = true;
            o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false;
            o.visible = false; // until its man has been drawn once
            o.on = on;
            g.add(o);
            this.l.push(o);
            if (name === 'tin') this.tin = o;
            return o;
          }),
        h = new Hang();
      m.hold = (M, data, row) => h.all(l, m, M, data, row);
    }
  }
  static lid() {
    return tin(true);
  }
  get triangles() {
    return this.l.reduce((n, o) => n + o.geometry.attributes.position.count / 3, 0);
  }
}
// one man's bones, as they are in the picture that is about to be drawn
class Hang {
  constructor() {
    this.b = {};
    this.set = null;
  }
  all(l, m, M, data, row) {
    this.M = M;
    this.d = data;
    this.o = row * 24 * 12;
    this.b = {};
    this.s = M.getMaxScaleOnAxis();
    for (const o of l) {
      if (o.free) continue;
      this.out = o.matrix;
      if (typeof o.on === 'number') o.matrix.copy(this.bone(o.on));
      else o.on(this, m);
      o.matrixWorld.copy(o.matrix);
      o.visible = true;
    }
  }
  bone(k) {
    if (this.b[k]) return this.b[k];
    const d = this.d,
      i = this.o + k * 12;
    return (this.b[k] = new T.Matrix4().set(d[i], d[i + 1], d[i + 2], d[i + 3], d[i + 4], d[i + 5], d[i + 6], d[i + 7], d[i + 8], d[i + 9], d[i + 10], d[i + 11], 0, 0, 0, 1).premultiply(this.M));
  }
  at(k, v) {
    return v.applyMatrix4(this.bone(k));
  }
  // moves a point along the axes of a bone
  push(k, v, x, y, z) {
    const e = this.bone(k).elements;
    v.x += e[0] * x + e[4] * y + e[8] * z;
    v.y += e[1] * x + e[5] * y + e[9] * z;
    v.z += e[2] * x + e[6] * y + e[10] * z;
    return v;
  }
}
