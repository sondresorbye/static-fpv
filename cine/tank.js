// The tank for the offline test. Built in code, no borrowed model. Local space: forward +z, left +x, y 0 where the tracks touch the ground.
import * as T from 'three';
import { noise, smooth } from '../src/util.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export const TRACK = { x: 1.42, w: 0.56, r: 0.34, n: 84 };
// x along the hull (z), y up: the wheels and where the band goes
const WH = [-2.05, -1.22, -0.4, 0.42, 1.25, 2.08],
  WY = 0.42,
  IDL = [2.95, 0.72, 0.3],
  SPR = [-2.95, 0.74, 0.31];
export const CONTACT = [...WH.map((z) => [z, 0]), [2.55, 0.12], [2.95, 0.34], [3.22, 0.62], [-2.55, 0.12], [-2.95, 0.36], [-3.24, 0.66]];
class Bag {
  constructor() {
    this.g = [];
  }
  add(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), s ? new T.Vector3(...s) : new T.Vector3(1, 1, 1));
    g.applyMatrix4(m);
    if (s && s[0] * s[1] * s[2] < 0) {
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (const a of [p, n]) for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) [a[i + 3 + k], a[i + 6 + k]] = [a[i + 6 + k], a[i + 3 + k]];
    }
    this.g.push(g);
    return this;
  }
  box(w, h, d, x, y, z, rx, ry, rz, r = 0.012) {
    return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), x, y, z, rx, ry, rz);
  }
  // cylinder along an axis
  cyl(r, l, x, y, z, ax = 'x', n = 24, r2 = r) {
    return this.add(new T.CylinderGeometry(r2, r, l, n), x, y, z, ax === 'z' ? Math.PI / 2 : 0, 0, ax === 'x' ? Math.PI / 2 : 0);
  }
  tube(pts, r, n = 40, m = 7) {
    return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), n, r, m));
  }
  // a lump of mud
  lump(x, y, z, a, b, c, k = 0, fine = 1) {
    let g = new T.IcosahedronGeometry(1, fine); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const [X, Y, Z] = [p.getX(i), p.getY(i), p.getZ(i)], w = 0.55 + 0.45 * noise(X * 1.7 + k * 7.3, Y * 1.7 + Z * 2.3 + k) + 0.5 * noise(X * 4.1 + k, Y * 4.3 - Z * 3.7); p.setXYZ(i, X * w * a, Y * w * b, Z * w * c); }
    g.computeVertexNormals();
    return this.add(g, x, y, z, 0, k * 2.1, 0);
  }
  // a hanging sheet: w along z, h down, thin. bend(u, v) says how far out it stands, edge(u) how much of the lower edge is gone
  sheet(s, x, y, z, w, h, bend, edge, th = 0.018) {
    const n = 26, m = 14, g = new T.BoxGeometry(th, h, w, 1, m, n), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getZ(i) / w + 0.5, v = 0.5 - p.getY(i) / h; p.setXYZ(i, p.getX(i) + s * bend(u, v), -v * (h - edge(u)), p.getZ(i)); }
    g.computeVertexNormals();
    return this.add(g, x, y, z);
  }
  // a plate shape seen from the side (z, y), w wide
  side(pts, w, x, bev = 0.02) {
    const s = new T.Shape(pts.map(([z, y]) => new T.Vector2(z, y))),
      g = new T.ExtrudeGeometry(s, { depth: w - 2 * bev, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -(w - 2 * bev) / 2);
    g.rotateY(-Math.PI / 2);
    return this.add(g, x, 0, 0);
  }
  done() {
    const g = mergeGeometries(this.g);
    this.g = [];
    return g;
  }
}
function band() {
  // the closed line of the track, as evenly spaced points with direction
  const P = [],
    arc = (c, a, b, r, n) => {
      for (let i = 0; i <= n; i++) {
        const t = a + ((b - a) * i) / n;
        P.push([c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r]);
      }
    };
  const e = 0.045,
    D = Math.PI / 180;
  arc([WH[0], WY - 0.04], -125 * D, -90 * D, 0.34 + e, 6);
  arc([WH[5], WY - 0.04], -90 * D, -55 * D, 0.34 + e, 6);
  arc(IDL, -50 * D, 95 * D, IDL[2] + e, 14);
  for (let i = 1; i < 24; i++) {
    const z = 2.9 - (5.8 * i) / 24;
    P.push([z, 1.07 - 0.035 * Math.abs(Math.sin(((z + 2.95) / 5.9) * Math.PI * 4))]);
  }
  arc(SPR, 85 * D, 230 * D, SPR[2] + e, 14);
  const c = new T.CatmullRomCurve3(P.map(([z, y]) => new T.Vector3(0, y, z)), true, 'centripetal');
  c.arcLengthDivisions = 1200;
  return c;
}
// what hangs along the side over the track: boxes with lids and catches, tools, a cable, rails. All of it used and a little crooked
function sideOf(B, s, rnd) {
  const j = (a) => (rnd() - 0.5) * a, X = s * 1.8;
  for (let i = 0; i < 6; i++) {
    const z = -2.75 + i * 0.86, h = [0.24, 0.17, 0.28, 0.21, 0.26, 0.15][i], w = 0.72 + 0.08 * rnd(), y = 1.5 + h / 2, a = j(0.05);
    if (i === 3 && s < 0) { // two cans in a rack, and a roll of canvas
      for (const d of [-0.2, 0.02]) { B.box(0.36, 0.44, 0.17, s * 1.53, 1.7, z + d, j(0.04), 0, 0, 0.035).box(0.3, 0.3, 0.012, s * 1.53, 1.69, z + d + 0.088, 0.02, 0, 0, 0.004); B.cyl(0.035, 0.05, s * 1.66, 1.94, z + d, 'y', 12); for (const e of [-0.05, 0, 0.05]) B.tube([[s * 1.4, 1.92, z + d + e], [s * 1.41, 1.965, z + d + e], [s * 1.55, 1.965, z + d + e], [s * 1.56, 1.92, z + d + e]], 0.009, 10, 6); }
      B.box(0.42, 0.03, 0.5, s * 1.53, 1.62, z - 0.08, 0, 0, 0, 0.005);
      B.add(new T.CylinderGeometry(0.09, 0.1, 0.5, 14, 6), s * 1.5, 1.6, z + 0.36, 0, 0, Math.PI / 2 + j(0.1));
      continue;
    }
    B.box(0.5, h, w, s * 1.51, y, z, 0, a, j(0.02), 0.022).box(0.525, 0.026, w + 0.025, s * 1.51, 1.5 + h - 0.012, z, j(0.02), a, j(0.03), 0.008); // lid
    for (const e of [-0.24, 0.24]) B.box(0.014, 0.075, 0.038, s * 1.772, 1.5 + h - 0.045, z + e, 0, a, 0, 0.004).box(0.02, 0.022, 0.05, s * 1.78, 1.5 + h - 0.075, z + e, 0, a, 0, 0.004).cyl(0.008, 0.06, s * 1.785, 1.5 + h - 0.02, z + e, 'z', 8); // catches
    B.tube([[s * 1.765, y - 0.02, z - 0.07], [s * 1.80, y - 0.03, z - 0.06], [s * 1.80, y - 0.035, z + 0.06], [s * 1.765, y - 0.02, z + 0.07]], 0.007, 14, 6); // handle
    if (i % 2) for (const e of [-0.12, 0.13]) B.box(0.54, h + 0.012, 0.035, s * 1.51, y + 0.004, z + e, 0, a, 0, 0.004); // straps
    for (const e of [-1, 1]) B.box(0.05, 0.03, 0.05, s * 1.775, 1.508, z + e * w * 0.42).cyl(0.011, 0.02, s * 1.785, 1.528, z + e * w * 0.42, 'y', 6); // feet
  }
  // edge iron along the lower lip with bolts, and welded ribs
  B.box(0.03, 0.035, 6.1, X + s * 0.008, 1.185, -0.1, 0, 0, 0, 0.005);
  for (let i = 0; i < 9; i++) B.box(0.016, 0.24, 0.024, X + s * 0.002, 1.33, -2.95 + i * 0.6 + j(0.02), 0, 0, 0, 0.004);
  for (let i = 0; i < 30; i++) B.cyl(0.011, 0.016, X + s * 0.024, 1.187, -3.05 + i * 0.2, 'x', 6);
  // tow cable, slung in clips, with an eye at each end
  const cab = []; for (let i = 0; i <= 24; i++) { const z = 1.55 - i * 0.18; cab.push([X + s * (0.034 + 0.008 * Math.sin(i * 2.3)), 1.405 - 0.045 * Math.abs(Math.sin((i / 24) * Math.PI * 4)) ** 1.5 + j(0.006), z]); }
  for (let k = 0; k < 6; k++) { const P = cab.map(([x, y, z], i) => { const a = (k / 6) * 6.283 + i * 1.05; return [x + Math.cos(a) * 0.0125, y + Math.sin(a) * 0.0125, z]; }); B.tube(P, 0.0085, 200, 5); }
  for (const i of [0, 6, 12, 18, 24]) B.box(0.05, 0.055, 0.03, X + s * 0.03, cab[i][1], cab[i][2], j(0.2), 0, 0, 0.008);
  for (const [z, d] of [[1.62, 1], [-2.84, -1]]) B.add(new T.TorusGeometry(0.052, 0.014, 8, 20), X + s * 0.034, 1.405, z + d * 0.03, 0, Math.PI / 2, 0, [1.25, 0.85, 1]);
  // shovel, axe and bar, strapped on lower down
  B.cyl(0.0165, 0.95, X + s * 0.03, 1.262, -0.05, 'z', 10).box(0.012, 0.19, 0.25, X + s * 0.03, 1.262, 0.53, 0, 0, 0, 0.005).box(0.02, 0.05, 0.1, X + s * 0.03, 1.262, 0.42).cyl(0.012, 0.12, X + s * 0.03, 1.262, -0.54, 'y', 8);
  B.cyl(0.0155, 0.8, X + s * 0.03, 1.255, -1.35, 'z', 10).box(0.03, 0.15, 0.075, X + s * 0.03, 1.27, -0.98, 0, 0, 0, 0.006).box(0.01, 0.17, 0.05, X + s * 0.03, 1.2, -0.98, 0.25, 0, 0, 0.003);
  B.tube([[X + s * 0.03, 1.25, -1.95], [X + s * 0.03, 1.252, -2.7], [X + s * 0.05, 1.27, -2.82]], 0.012, 20, 7);
  for (const z of [-0.35, 0.22, -1.62, -1.12, -2.05, -2.6]) B.box(0.05, 0.05, 0.026, X + s * 0.028, 1.258, z, j(0.15), 0, 0, 0.006).box(0.012, 0.03, 0.04, X + s * 0.056, 1.258, z, 0, 0, 0, 0.003);
  // a marker lamp in a cage, a step, a rail to hold on to
  B.cyl(0.036, 0.05, X + s * 0.03, 1.335, 2.05, 'x', 16).box(0.04, 0.12, 0.13, X + s * 0.008, 1.335, 2.05, 0, 0, 0, 0.008);
  for (const e of [-0.03, 0.03]) B.tube([[X, 1.39, 2.05 + e], [X + s * 0.075, 1.37, 2.05 + e], [X + s * 0.075, 1.3, 2.05 + e], [X, 1.28, 2.05 + e]], 0.005, 12, 5);
  B.tube([[X, 1.3, 2.32], [X + s * 0.06, 1.3, 2.34], [X + s * 0.06, 1.225, 2.68], [X, 1.215, 2.7]], 0.011, 18, 7);
}
export function buildTank(mats, rnd) {
  const g = new T.Group(),
    B = new Bag(),
    put = (geo, m, p = g) => {
      const o = new T.Mesh(geo, m);
      o.castShadow = o.receiveShadow = true;
      p.add(o);
      return o;
    };
  const small = (o) => ((o.castShadow = false), (o.userData.close = true), o); // seen only from near
  // --- hull
  B.side([[-3.25, 0.62], [-2.7, 0.44], [2.55, 0.44], [3.32, 0.86], [3.38, 0.94], [1.72, 1.5], [-3.2, 1.5], [-3.42, 1.25]], 2.2, 0);
  for (const s of [-1, 1]) {
    B.side([[-3.36, 1.16], [3.1, 1.16], [3.5, 0.98], [3.56, 1.0], [3.16, 1.24], [1.75, 1.47], [-3.2, 1.5], [-3.4, 1.36]], 0.72, s * 1.44, 0.012); // over the tracks
    B.box(0.6, 0.02, 0.5, s * 1.44, 0.96, 3.62, 0.75, 0, 0); // mud flap in front, bent
    sideOf(B, s, rnd);
    // lamps with a cage
    B.cyl(0.11, 0.14, s * 0.92, 1.36, 2.42, 'z', 28);
    for (const k of [-0.13, 0, 0.13]) B.tube([[s * 0.92 + k, 1.2, 2.5], [s * 0.92 + k * 1.05, 1.36, 2.62], [s * 0.92 + k * 1.05, 1.5, 2.55], [s * 0.92 + k, 1.54, 2.36]], 0.011, 14, 6);
    B.tube([[s * 0.92 - 0.15, 1.36, 2.5], [s * 0.92, 1.36, 2.62], [s * 0.92 + 0.15, 1.36, 2.5]], 0.011, 12, 6);
    // tow hooks and shackles, low in front
    B.box(0.09, 0.24, 0.2, s * 0.72, 0.76, 3.2, -0.5);
    B.add(new T.TorusGeometry(0.085, 0.024, 8, 18), s * 0.72, 0.7, 3.36, 0.3, 0.2);
  }
  // reactive blocks on the front plate, three rows, not quite straight, one missing
  const tilt = Math.atan2(1.5 - 0.94, 3.38 - 1.72);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 7; c++) {
      if (r === 1 && c === 5) continue;
      const t = (r + 0.6) / 4.3,
        z = 3.3 - t * 1.62,
        y = 0.985 + t * 0.545 + 0.055,
        x = (c - 3) * 0.292;
      if (r === 3 && Math.abs(c - 3) < 2) continue;
      B.box(0.272, 0.1, 0.345, x, y, z, tilt + (rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.03, 0, 0.014);
      for (const q of [-0.1, 0.1]) B.cyl(0.013, 0.02, x + q, y + 0.052, z, 'y', 6);
    }
  // on the nose, below: spare links, and a splash plate over the driver
  for (let i = 0; i < 6; i++) B.box(0.29, 0.13, 0.07, -0.8 + i * 0.32, 0.68, 3.1, -0.98 + (rnd() - 0.5) * 0.06, 0, (rnd() - 0.5) * 0.05, 0.02);
  B.box(1.5, 0.09, 0.02, 0, 1.56, 1.9, -0.5);
  B.cyl(0.33, 0.06, 0, 1.53, 1.42, 'y', 30);
  for (const x of [-0.17, 0, 0.17]) B.box(0.15, 0.07, 0.1, x, 1.57, 1.78, 0, x * -1.2);
  // bolts along the edge of the front plate, belly plates
  for (let i = 0; i < 15; i++) B.cyl(0.018, 0.02, -1.0 + i * 0.143, 0.89, 3.37, 'z', 6);
  // the belly, seen as it goes over us: plates with bolts round the edge, round covers, two ribs, a dent, a hose
  for (let i = 0; i < 4; i++) {
    const z = -1.9 + i * 1.12;
    B.box(1.5, 0.02, 0.9, 0, 0.435, z, (rnd() - 0.5) * 0.012, 0, (rnd() - 0.5) * 0.01, 0.006);
    for (let q = 0; q < 9; q++) for (const e of [-0.41, 0.41]) B.cyl(0.015, 0.022, -0.68 + q * 0.17, 0.42, z + e, 'y', 6);
    for (let q = 1; q < 5; q++) for (const e of [-0.7, 0.7]) B.cyl(0.015, 0.022, e, 0.42, z - 0.41 + q * 0.164, 'y', 6);
    if (i % 2) B.cyl(0.19, 0.03, i > 1 ? 0.36 : -0.3, 0.418, z, 'y', 28).cyl(0.05, 0.05, i > 1 ? 0.36 : -0.3, 0.41, z, 'y', 6);
  }
  for (const e of [-0.93, 0.93]) { B.box(0.05, 0.07, 5.4, e, 0.42, -0.1, 0, 0, 0, 0.01); for (let i = 0; i < 6; i++) B.box(0.3, 0.09, 0.14, e * 1.1, 0.47, WH[i] + 0.12, 0, 0, 0, 0.02).cyl(0.06, 0.5, e * 1.2, 0.42, WH[i], 'x', 16); }
  B.tube([[-0.55, 0.415, 2.4], [-0.5, 0.40, 1.5], [-0.58, 0.405, 0.4], [-0.52, 0.40, -0.8], [-0.6, 0.41, -2.3]], 0.014, 60, 7);
  // the lower front plate: ribs, a row of bolts, two eyes
  for (const e of [-0.62, 0, 0.62]) B.box(0.035, 0.05, 0.72, e, 0.63, 2.96, -0.5, 0, 0, 0.008);
  for (let i = 0; i < 12; i++) B.cyl(0.016, 0.03, -0.93 + i * 0.169, 0.5, 2.66, 'y', 6);
  // stern: log and barrels
  B.cyl(0.17, 2.7, 0, 1.38, -3.62, 'x', 14);
  for (const s of [-1, 1]) B.cyl(0.29, 0.85, s * 0.72, 1.78, -3.4, 'x', 24);
  // tow cable over the front
  B.tube([[-1.08, 1.47, 2.0], [-1.0, 1.36, 2.6], [-0.72, 1.12, 3.2], [-0.2, 1.05, 3.36], [0.5, 1.09, 3.3], [0.95, 1.3, 2.75], [1.12, 1.5, 1.6], [1.14, 1.55, 0.2]], 0.021, 90, 8);
  put(B.done(), mats.paint);
  const C = new Bag(), cake = mats.paint.userData.cake || mats.track, hi = mats.paint.userData.hi || mats.paint, R = new Bag(), N = new Bag();
  // skirts: rubber in panels, bent, torn, and caked below
  for (const s of [-1, 1])
    for (let i = 0; i < 7; i++) {
      if ((s > 0 && i === 5) || (s < 0 && i === 1)) continue; // torn off
      const z0 = -3.1 + i * 0.88, k = i * 3.7 + s, h = 0.46 + 0.07 * rnd() - (i === 6 ? 0.1 : 0), out = 0.02 + 0.1 * rnd() * (i > 4 ? 1.4 : 0.8), tw = (rnd() - 0.5) * 0.12;
      B.sheet(s, s * 1.812, 1.185, z0 + 0.43, 0.865, h, (u, v) => v * v * (out + tw * (u - 0.5) * 2) + 0.05 * v * (noise(u * 3 + k, v * 2) - 0.5) + (i === 6 ? 0.16 * v * smooth(0.5, 1, u) : 0), (u) => 0.05 * noise(u * 6 + k, 1) + 0.16 * smooth(0.62, 0.74, noise(u * 2.6 + k, 5)));
      // the strip that holds it, with bolts
      R.box(0.014, 0.05, 0.84, s * 1.829, 1.165, z0 + 0.43, 0, 0, 0, 0.004);
      for (let q = 0; q < 7; q++) R.cyl(0.014, 0.018, s * 1.842, 1.165, z0 + 0.07 + q * 0.12, 'x', 6);
      // charges that hang outside it, in two rows. Some gone, their studs left
      if (i > 1) for (const [dz, dy] of [[-0.21, 0], [0.21, 0], [-0.21, 0.285], [0.21, 0.285]]) {
        const y = 1.02 - dy, gone = rnd() < 0.16 || (dy > 0 && rnd() < 0.25), o = dy ? 0.055 : 0.03;
        if (gone) { for (const e of [-0.1, 0.1]) R.cyl(0.012, 0.05, s * (1.84 + o), y, z0 + 0.43 + dz + e, 'x', 6); continue; }
        const rx = (rnd() - 0.5) * 0.09, rz = s * (0.05 + out * 0.7 + (rnd() - 0.5) * 0.06), X = s * (1.875 + o + out * 0.35 * (dy ? 1.6 : 0.5)), Z = z0 + 0.43 + dz;
        N.box(0.085, 0.262, 0.385, X, y, Z, rx, 0, rz, 0.013).box(0.012, 0.2, 0.32, X + s * 0.047, y, Z, rx, 0, rz, 0.004);
        for (const e of [-0.165, 0.165]) for (const f of [-0.1, 0.1]) N.cyl(0.0105, 0.016, X + s * 0.05 - s * f * 0.06, y + f, Z + e, 'x', 6);
      }
      // mud on the lower edge
      for (let q = 0; q < 7; q++) if (rnd() < 0.75) C.lump(s * (1.83 + out * 0.8), 1.185 - h + 0.07 * rnd(), z0 + 0.86 * rnd(), 0.022 + 0.02 * rnd(), 0.03 + 0.05 * rnd(), 0.03 + 0.07 * rnd(), i * 7 + q, 2);
    }
  put(B.done(), mats.rubber);
  put(R.done(), mats.steel);
  put(N.done(), mats.paint);
  // mud that lies on ledges and packs in corners
  for (const s of [-1, 1]) {
    for (let i = 0; i < 46; i++) C.lump(s * (1.79 + 0.02 * rnd()), 1.175 + 0.012 * rnd(), -3.1 + 6.1 * rnd(), 0.018 + 0.02 * rnd(), 0.012 + 0.022 * rnd(), 0.03 + 0.09 * rnd(), i);
    for (let i = 0; i < 14; i++) C.lump(s * (1.2 + 0.55 * rnd()), 1.01 + 0.02 * rnd(), 3.42 + 0.12 * rnd(), 0.05 + 0.06 * rnd(), 0.010 + 0.012 * rnd(), 0.02 + 0.03 * rnd(), i + 50, 2);
    for (let i = 0; i < 30; i++) C.lump(s * (1.18 + 0.5 * rnd()), 0.6 + 0.35 * rnd(), 3.2 + 0.1 * rnd() - (rnd() < 0.5 ? 6.5 : 0), 0.03 + 0.05 * rnd(), 0.03 + 0.05 * rnd(), 0.03 + 0.04 * rnd(), i + 90);
  }
  // torn earth and roots under the nose and along the belly
  for (let i = 0; i < 22; i++) { const z = i < 12 ? 2.45 + 0.85 * rnd() : -2.6 + 5 * rnd(), y = z > 2.55 ? 0.44 + ((z - 2.55) / 0.77) * 0.42 : 0.42; C.lump((rnd() - 0.5) * 1.9, y - 0.01, z, 0.03 + 0.09 * rnd(), 0.008 + 0.014 * rnd(), 0.03 + 0.08 * rnd(), i + 130, 2); }
  for (let i = 0; i < 6; i++) { const x = (rnd() - 0.5) * 1.9, z = 2.5 + 0.75 * rnd(), y = 0.42 + Math.max(0, z - 2.55) * 0.5, l = 0.08 + 0.2 * rnd(), k = rnd() * 6; C.tube([[x, y + 0.02, z], [x + 0.03 * Math.sin(k), y - l * 0.5, z - 0.03], [x + 0.06 * Math.sin(k * 2), y - l, z - 0.02 - 0.07 * rnd()]], 0.003 + 0.004 * rnd(), 8, 4); }
  small(put(C.done(), cake));
  // --- running gear
  const wheel = () => {
    const w = new Bag();
    for (const k of [-0.15, 0.15]) {
      w.add(new T.LatheGeometry([[0.0, -0.05], [0.09, -0.06], [0.1, -0.03], [0.22, -0.015], [0.27, -0.05], [0.31, -0.06]].concat([[0.31, 0.06], [0.27, 0.05], [0.0, 0.05]]).map(([r, y]) => new T.Vector2(r, y)), 36), k, 0, 0, 0, 0, Math.PI / 2 * Math.sign(k));
      w.cyl(0.075, 0.05, k + Math.sign(k) * 0.075, 0, 0, 'x', 20).cyl(0.045, 0.03, k + Math.sign(k) * 0.105, 0, 0, 'x', 6);
      for (let i = 0; i < 10; i++) w.cyl(0.017, 0.045, k + Math.sign(k) * 0.05, Math.cos(i * 0.628) * 0.14, Math.sin(i * 0.628) * 0.14, 'x', 6);
      for (let i = 0; i < 5; i++) w.box(0.05, 0.16, 0.03, k + Math.sign(k) * 0.035, Math.cos(i * 1.2566) * 0.185, Math.sin(i * 1.2566) * 0.185, i * 1.2566);
    }
    return w.done();
  };
  const tyre = () => {
    const w = new Bag();
    for (const k of [-0.15, 0.15]) w.add(new T.TorusGeometry(0.318, 0.035, 8, 40), k, 0, 0, 0, Math.PI / 2, 0, [1, 1, 2.1]);
    return w.done();
  };
  const filth = (j) => { const w = new Bag(); for (const k of [-1, 1]) for (let i = 0; i < 15; i++) { const a = i * 0.419 + rnd() * 0.3, q = 0.255 + 0.03 * rnd(); w.lump(k * (0.185 + 0.02 * rnd()), Math.cos(a) * q, Math.sin(a) * q, 0.022 + 0.018 * rnd(), 0.03 + 0.03 * rnd(), 0.03 + 0.03 * rnd(), i + j * 20); } for (let i = 0; i < 8; i++) { const a = rnd() * 6.3, q = 0.08 + 0.12 * rnd(); w.lump(-0.2, Math.cos(a) * q, Math.sin(a) * q, 0.02, 0.03 + 0.03 * rnd(), 0.03 + 0.03 * rnd(), i + 7 * j); w.lump(0.2, Math.cos(a) * q, Math.sin(a) * q, 0.02, 0.03 + 0.03 * rnd(), 0.03 + 0.03 * rnd(), i + 9 * j); } return w.done(); };
  const FI = [filth(1), filth(2), filth(3)];
  const W = wheel(),
    Y = tyre(),
    wheels = [];
  for (const s of [-1, 1]) {
    for (const z of WH) {
      const o = new T.Group();
      o.position.set(s * TRACK.x, WY - 0.0, z);
      put(W, mats.steel, o);
      put(Y, mats.rubber, o);
      small(put(FI[(WH.indexOf(z) + (s > 0 ? 1 : 0)) % 3], cake, o)).rotation.x = z * 7;
      g.add(o);
      wheels.push(o);
    }
    for (const [z, y, r] of [IDL, SPR]) {
      const w = new Bag();
      for (const k of [-0.18, 0.18]) {
        w.cyl(r - 0.05, 0.05, k, 0, 0, 'x', 30);
        for (let i = 0; i < 13; i++) w.box(0.05, 0.07, 0.07, k, Math.cos((i / 13) * 6.2832) * (r - 0.02), Math.sin((i / 13) * 6.2832) * (r - 0.02), -(i / 13) * 6.2832);
      }
      w.cyl(0.12, 0.42, 0, 0, 0, 'x', 20);
      const o = put(w.done(), mats.steel);
      o.position.set(s * TRACK.x, y, z);
      wheels.push(o);
    }
  }
  // one link: two pads, a bar that bites, pins that stick out, a horn on the inside. y out from the band
  const L = new Bag();
  L.box(0.25, 0.034, 0.118, -0.14, 0, 0, 0, 0, 0, 0.008).box(0.25, 0.034, 0.118, 0.14, 0, 0, 0, 0, 0, 0.008);
  L.box(0.54, 0.03, 0.024, 0, 0.028, 0.02, 0, 0, 0, 0.006).box(0.2, 0.022, 0.02, -0.15, 0.024, -0.035, 0, 0.35).box(0.2, 0.022, 0.02, 0.15, 0.024, -0.035, 0, -0.35);
  L.cyl(0.015, 0.6, 0, 0, 0.068, 'x', 10);
  L.box(0.03, 0.075, 0.06, 0, -0.045, 0);
  const lg = L.done(),
    curve = band(),
    len = curve.getLength(),
    n = Math.round(len / 0.137),
    links = [-1, 1].map((s) => {
      const m = new T.InstancedMesh(lg, mats.track, n);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      g.add(m);
      return [m, s];
    });
  const NO = new T.Matrix4().makeScale(0, 0, 0);
  const mudOn = [0, 1, 2].map((j) => { const w = new Bag(); for (let i = 0; i < 6; i++) w.lump((rnd() - 0.5) * 0.5, 0.012 + 0.01 * rnd(), (rnd() - 0.5) * 0.1, 0.035 + 0.05 * rnd(), 0.014 + 0.018 * rnd(), 0.02 + 0.03 * rnd(), i + j * 11); for (const e of [-0.28, 0.28]) w.lump(e, 0, 0.03 * rnd(), 0.02 + 0.02 * rnd(), 0.025, 0.03 + 0.03 * rnd(), j * 5 + e * 9); return w.done(); });
  const caked = links.map(([, s]) => mudOn.map((q, j) => { const m = new T.InstancedMesh(q, cake, Math.floor((n - j + 2) / 3)); m.receiveShadow = true; m.userData.close = true; m.frustumCulled = false; g.add(m); return m; }));
  // the band is looked up often: a table
  const K = 600, tab = [];
  for (let i = 0; i <= K; i++) tab.push([curve.getPointAt((i / K) % 1), curve.getTangentAt((i / K) % 1)]);
  const M = new T.Matrix4(), X = new T.Vector3(1, 0, 0), NX = new T.Vector3(-1, 0, 0), up = new T.Vector3(), tn = new T.Vector3(), ps = new T.Vector3();
  // --- turret
  const t = new T.Group();
  t.position.set(0, 1.5, 0.05);
  g.add(t);
  const pr = [[0, 0.62], [0.35, 0.615], [0.72, 0.56], [0.98, 0.42], [1.14, 0.22], [1.16, 0.08], [1.02, 0.0], [0, 0]].map(([r, y]) => new T.Vector2(r, y)).reverse();
  B.add(new T.LatheGeometry(pr, 56), 0, 0, -0.1, 0, 0, 0, [1.06, 1, 1.14]);
  B.cyl(1.0, 0.07, 0, -0.01, 0, 'y', 48);
  for (const s of [-1, 1]) {
    // wedge blocks on the cheeks, in two layers
    for (let i = 0; i < 4; i++) {
      const a = 0.32 + i * 0.3,
        r = 1.26 - i * 0.02;
      B.box(0.38, 0.13, 0.46, s * Math.sin(a) * r, 0.4, Math.cos(a) * r - 0.02, 0.36, s * a, 0, 0.018);
      B.box(0.38, 0.13, 0.42, s * Math.sin(a) * r, 0.19, Math.cos(a) * r - 0.02, -0.3, s * a, 0, 0.018);
    }
    for (let i = 0; i < 4; i++) B.cyl(0.042, 0.24, s * (1.2 + 0.02 * i), 0.36 + 0.02 * i, 0.12 - i * 0.16, 'z', 14); // smoke tubes
    B.box(0.34, 0.3, 0.75, s * 1.12, 0.26, -0.85, 0, s * 0.3, 0, 0.03);
  }
  B.box(1.7, 0.36, 0.5, 0, 0.3, -1.42, 0, 0, 0, 0.04); // bin behind
  B.cyl(0.3, 0.1, 0.42, 0.66, -0.15, 'y', 30).cyl(0.27, 0.06, -0.45, 0.62, -0.2, 'y', 30);
  B.box(0.3, 0.24, 0.32, -0.5, 0.68, 0.42, 0, 0, 0, 0.025).box(0.2, 0.2, 0.24, 0.62, 0.72, 0.3, 0, 0.2, 0, 0.02); // sights
  B.cyl(0.15, 0.2, 0.32, 0.36, 1.18, 'z', 26); // the lamp beside the gun, dead
  // machine gun on the roof
  B.box(0.1, 0.13, 0.55, 0.45, 0.97, 0.05).cyl(0.02, 1.0, 0.45, 0.98, 0.75, 'z', 12).box(0.16, 0.2, 0.26, 0.6, 0.93, 0.02).cyl(0.025, 0.24, 0.45, 0.82, 0, 'y', 10);
  // the cage against drones: posts, frame, bars, net
  for (const x of [-1.05, 1.05]) for (const z of [-1.3, 0.75]) B.tube([[x * 0.92, 0.4, z * 0.88], [x * 1.05, 1.0, z], [x, 1.5, z]], 0.021, 8, 7);
  for (const z of [-1.55, 0.98]) B.cyl(0.02, 2.5, 0, 1.5, z, 'x', 8);
  for (const x of [-1.24, 1.24]) B.cyl(0.02, 2.55, x, 1.5, -0.28, 'z', 8);
  for (let i = 1; i < 17; i++) B.cyl(0.0065, 2.53, -1.24 + i * 0.146, 1.5 - 0.035 * Math.sin((i / 17) * 3.14) + (rnd() - 0.5) * 0.02, -0.28, 'z', 5);
  for (let i = 1; i < 9; i++) B.cyl(0.0065, 2.48, 0, 1.508, -1.55 + i * 0.281, 'x', 5);
  put(B.done(), hi, t);
  // gun: sleeve in pieces, evacuator, muzzle
  const q = new T.Group();
  q.position.set(0, 0.3, 1.02);
  t.add(q);
  B.box(0.5, 0.36, 0.42, 0, 0, 0.12, 0, 0, 0, 0.09);
  let z = 0.3;
  for (const [l, r] of [[0.75, 0.115], [0.85, 0.108], [0.55, 0.142], [0.95, 0.1], [0.95, 0.094], [0.3, 0.084]]) {
    B.cyl(r, l - 0.03, 0, 0, z + l / 2, 'z', 28).cyl(r + 0.012, 0.045, 0, 0, z + 0.03, 'z', 28);
    z += l;
  }
  const mz = new T.LatheGeometry([[0.0625, 0], [0.084, 0], [0.086, 0.1], [0.0625, 0.1], [0.0625, -0.8]].map(([r, y]) => new T.Vector2(r, y)), 28);
  B.add(mz, 0, 0, z - 0.02, Math.PI / 2);
  put(B.done(), hi, q);
  q.rotation.x = -0.02;
  // rags, whip antenna
  const whip = put(new Bag().tube([[-0.8, 0.55, -1.0], [-0.84, 1.6, -1.1], [-0.95, 2.6, -1.35], [-1.15, 3.3, -1.8]], 0.009, 30, 5).done(), mats.rubber, t);
  void whip;
  // the slit of the one lamp that works
  const lamp = new T.Mesh(new T.PlaneGeometry(0.13, 0.026), mats.lamp);
  lamp.position.set(-0.92, 1.37, 2.495);
  g.add(lamp);
  return {
    g, turret: t, gun: q, lamp,
    // a copy for the distance, without what only the lens beside it can see
    far() { const c = g.clone(), out = []; c.traverse((o) => o.userData.close && out.push(o)); for (const o of out) o.parent.remove(o); return c; },
    // s: metres driven
    roll(s) {
      for (const o of wheels) o.rotation.x = s / 0.34;
      for (const [li, [m, d]] of links.entries()) {
        for (let i = 0; i < n; i++) {
          let u = (((i / n - s / len) % 1) + 1) % 1; // on the ground the band stands still, on top it goes forward
          const k = u * K, a = k | 0, f = k - a, A = tab[a], C = tab[a + 1];
          ps.copy(A[0]).lerp(C[0], f);
          tn.copy(A[1]).lerp(C[1], f).normalize();
          up.crossVectors(tn, X).negate(); // out of the band
          M.makeBasis(NX, up, tn).setPosition(d * TRACK.x, ps.y, ps.z);
          m.setMatrixAt(i, M);
          { const z0 = (i * 7919) % 11; caked[li][i % 3].setMatrixAt((i / 3) | 0, z0 < 4 ? M : NO); }
        }
        for (const c of caked[li]) c.instanceMatrix.needsUpdate = true;
        m.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
