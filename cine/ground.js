// The ground of the test shot: field, parapet, trench, ruts, puddles. H(x, z) is the truth for everybody who stands on it.
import * as T from 'three';
import { hp } from './photo.js';
import { clamp, lerp, smooth, rng, noise, fbm } from '../src/util.js';
export const LV = 0; // height of the water that stands in the holes
const TZ = [-1.55, -3.35]; // the trench: near edge, far edge
export const TX = 2.55; // where the tank comes
const ridge = (x, z) => 1 - Math.abs(2 * noise(x, z) - 1);
const craters = [];
{
  const r = rng(5);
  for (let i = 0; i < 90; i++) craters.push([(r() - 0.5) * 130, -8 - r() * 120, 1 + r() * r() * 4]);
  craters.push([-4.6, -9.5, 2.1], [5.6, -13, 1.7], [-9, -16, 2.6]);
}
export function H(x, z) {
  const wob = (noise(x * 0.35 + 9, 3.3) - 0.5) * 0.7,
    zn = TZ[0] + wob * 0.5 + (noise(x * 1.7, 7) - 0.5) * 0.22,
    zf = TZ[1] + wob * 0.5;
  // field
  let h = 0.1 + (fbm(x * 0.09 + 3, z * 0.09, 3) - 0.5) * 0.9 * smooth(-4, -14, z) - Math.max(0, -z - 30) * 0.012;
  for (const [cx, cz, r] of craters) {
    const d = Math.hypot(x - cx, z - cz) / r;
    if (d < 1.7) h += (d < 1 ? -0.42 * r * (1 - d * d) * 0.8 : 0) + 0.17 * r * Math.exp(-Math.pow((d - 1.08) * 4, 2));
  }
  // parapet in front of the trench, lower where the tank has come through before
  h += 0.5 * Math.exp(-Math.pow((z - zf + 1.15) / 0.8, 2)) * (0.78 + 0.5 * noise(x * 0.8, 1.1));
  // our side: trampled, holes that stand full of water
  const near = smooth(TZ[0] - 0.3, TZ[0] + 0.5, z),
    pud = fbm(x * 0.62 + 21.3, z * 0.95 + 4.1, 3);
  h += near * (0.02 + (pud - 0.52) * 0.62 * smooth(zn + 0.1, zn + 0.75, z));
  // clods, prints of boots, ruts
  const big = smooth(9, 3, Math.hypot(x, z));
  h += (ridge(x * 2.3, z * 2.3) - 0.62) * 0.06 + (ridge(x * 5.7 + 3, z * 5.7) - 0.6) * 0.022 * (0.35 + 0.65 * big);
  if (z > -14) h += (hp('brown_mud_rocks_01', x, z, 1.7) - 0.5) * 0.085 + (hp('brown_mud_02', x + 0.33, z + 0.33, 0.9) - 0.5) * 0.045 * big;
  for (const s of [-1, 1]) {
    const d = (x - TX - s * 1.42 + (noise(z * 0.3, 2) - 0.5) * 0.3) / 0.3;
    if (z < -5) h -= 0.13 * Math.exp(-d * d * d * d) * (0.75 + 0.25 * Math.sign(Math.sin(z * 23))) * smooth(-5, -8, z);
  }
  // the trench
  const t = smooth(zf - 0.12, zf + 0.12, z) * smooth(zn + 0.1, zn - 0.14, z);
  return lerp(h, -1.62 + (noise(x * 2, z * 2) - 0.5) * 0.16, t);
}
export function groundMesh(mat, fine = 1) {
  // rows and columns that are close together near the lens and far apart out there
  const X = [], Z = [];
  const step = (d) => Math.max(0.028, Math.min(2.2, 0.0105 * d + 0.004 * Math.max(0, d - 8))) / fine;
  for (let x = 0; x < 95; x += step(Math.max(1.4, x * 0.95))) X.push(x);
  const xs = [...X.slice(1).reverse().map((v) => -v), ...X];
  for (let z = 2.2; z > -150; z -= step(Math.max(1, Math.abs(z)))) Z.push(z);
  const nx = xs.length, nz = Z.length,
    p = new Float32Array(nx * nz * 3), ix = new Uint32Array((nx - 1) * (nz - 1) * 6);
  for (let j = 0, o = 0; j < nz; j++) for (let i = 0; i < nx; i++) (p[o++] = xs[i]), (p[o++] = H(xs[i], Z[j])), (p[o++] = Z[j]);
  for (let j = 0, o = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, c = a + nx;
    ix[o++] = a; ix[o++] = a + 1; ix[o++] = c; ix[o++] = a + 1; ix[o++] = c + 1; ix[o++] = c;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  g.setIndex(new T.BufferAttribute(ix, 1));
  g.computeVertexNormals();
  const m = new T.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}
// boards, posts and sandbags of the trench
export function trench(scene, mats) {
  const r = rng(11), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
  const inst = (geo, mat, list) => {
    const m = new T.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, rx, ry, rz, sx, sy, sz], i) => m.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz))));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const wob = (x) => (noise(x * 0.35 + 9, 3.3) - 0.5) * 0.35;
  { // the clay face behind the boards, cut with a spade: lumps and edges that really stand out, in the shape of the photograph
    const nx = 900, ny = 110, x0 = -9, x1 = 9, p = new Float32Array((nx + 1) * (ny + 1) * 3), ix = [];
    for (let j = 0, o = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + ((x1 - x0) * i) / nx, v = j / ny, zf = TZ[1] + wob(x), top = H(x, zf - 0.32) + 0.015, y = lerp(-1.75, top, v);
      const cut = 0.17 * (fbm(x * 1.5 + 4, y * 1.9, 3) - 0.5) + 0.15 * (hp('excavated_soil_wall', x, y, 1.6) - 0.5) + 0.045 * Math.abs(Math.sin(x * 8.5 + 3 * noise(x * 1.2, y * 1.1))) - 0.05;
      p[o++] = x; p[o++] = y + 0.02 * (noise(x * 9, y * 9) - 0.5) * (v < 1 ? 1 : 0); p[o++] = zf + 0.13 + cut - 0.10 * v - 0.36 * Math.pow(smooth(0.9, 1, v), 2);
      if (i < nx && j < ny) { const a = j * (nx + 1) + i, c = a + nx + 1; ix.push(a, a + 1, c, a + 1, c + 1, c); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = new T.Mesh(g, mats.mud); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  const plank = new T.BoxGeometry(1, 1, 1, 24, 3, 1);
  {
    const p = plank.attributes.position;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) > 0.49) p.setX(i, p.getX(i) + (noise(p.getY(i) * 9, p.getZ(i) * 5 + p.getX(i)) - 0.5) * 0.02);
    plank.computeVertexNormals();
  }
  const pl = [], po = [];
  for (let x = -11; x < 11; x += 1.55) {
    const z = TZ[1] + wob(x) + 0.17;
    for (let k = 0; k < 5; k++) if (r() > 0.1) pl.push([x + 0.75 + (r() - 0.5) * 0.1, -1.5 + k * 0.215, z + 0.1 + r() * 0.03, (r() - 0.5) * 0.1, wob(x + 1) - wob(x), (r() - 0.5) * 0.045, 1.75, 0.19, 0.035]);
    po.push([x, -0.72, z + 0.19, 0.04, r(), (r() - 0.5) * 0.09, 1, 2.0 + r() * 0.2, 1]);
    if (r() > 0.35) po.push([x + 0.6, -0.72, TZ[0] + wob(x) - 0.12, -0.05, r(), (r() - 0.5) * 0.12, 1, 1.9 + r() * 0.4, 1]);
  }
  inst(plank, mats.wood, pl);
  inst(new T.CylinderGeometry(0.055, 0.062, 1, 14, 6), mats.wood, po);
  // sandbags
  const bag = new T.SphereGeometry(1, 40, 24), q = bag.attributes.position;
  for (let i = 0; i < q.count; i++) {
    let [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)];
    const f = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
    x = f(x, 0.62); z = f(z, 0.72); y = f(y, 0.85);
    const e = Math.pow(Math.abs(x), 6);
    y *= 1 - 0.45 * e; z *= 1 - 0.16 * e;
    const w = 1 + (fbm(x * 2.6 + 5, z * 2.6 + y * 3, 3) - 0.5) * 0.24 + 0.02 * Math.sin(x * 26 + z * 5) * (1 - e);
    q.setXYZ(i, x * 0.29 * w, y * 0.095 * w - 0.02 * (1 - x * x), z * 0.17 * w);
  }
  bag.computeVertexNormals();
  const bg = [];
  for (let l = 0; l < 3; l++) for (let x = -10; x < 10; x += 0.56) {
    if (Math.abs(x - TX) < 2.0 + l * 0.2 && r() < 0.9) continue; // the tank goes through here
    if (l === 2 && r() < 0.45) continue;
    const X = x + (l % 2) * 0.28 + (r() - 0.5) * 0.08, z = TZ[1] + wob(X) - 0.3 - l * 0.05 + (r() - 0.5) * 0.09;
    bg.push([X, H(X, z) + 0.05 + l * 0.15, z, (r() - 0.5) * 0.2, (r() - 0.5) * 0.3, (r() - 0.5) * 0.16, 1, 1 + r() * 0.15, 1]);
  }
  for (let i = 0; i < 16; i++) { const x = TX + (r() - 0.5) * 5, z = TZ[1] - 0.2 - r() * 1.4; bg.push([x, H(x, z) + 0.05, z, (r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6, 1, 1, 1]); }
  bg.push([-0.92, H(-0.92, -0.72) + 0.06, -0.72, 0.05, 0.5, 0.06, 1, 1, 1], [-1.45, H(-1.45, -0.86) + 0.07, -0.86, 0.0, -0.2, -0.05, 1, 1, 1], [-1.2, H(-1.2, -0.8) + 0.2, -0.8, 0.0, 0.1, 0.1, 1, 1, 1]);
  inst(bag, mats.cloth, bg);
  // clods on top of the mud, thousands
  const cl = new T.IcosahedronGeometry(1, 2), c = cl.attributes.position;
  for (let i = 0; i < c.count; i++) { const [x, y, z] = [c.getX(i), c.getY(i), c.getZ(i)], w = 0.72 + 0.55 * noise(x * 1.9 + 7, z * 1.9 + y * 2.7); c.setXYZ(i, x * w, y * w * 0.75, z * w); }
  cl.computeVertexNormals();
  const cd = [];
  for (let i = 0; i < 5200; i++) {
    const n = i < 3300, z = n ? 0.6 - r() * 2.2 : -3.6 - Math.pow(r(), 1.8) * 16, x = (r() - 0.5) * (n ? 7 : 26), h = H(x, z);
    if (h < -0.4) continue;
    const s = (n ? 0.006 : 0.014) + Math.pow(r(), 7) * (n ? 0.045 : 0.13);
    cd.push([x, h + s * 0.25, z, r() * 6, r() * 6, r() * 6, s, s, s]);
  }
  inst(cl, mats.mud, cd);
  // wire on pickets, out in front
  const wire = [];
  for (const [zz, a] of [[-6.6, 0.4], [-7.5, 0.5]]) {
    const pts = [];
    for (let i = 0; i <= 700; i++) { const x = -13 + (i / 700) * 26, t = i * 0.42, z = zz + Math.sin(x * 0.7) * 0.3; if (Math.abs(x - TX) < 2.1) { if (pts.length > 4) wire.push(pts.splice(0)); pts.length = 0; continue; } pts.push(new T.Vector3(x + Math.cos(t) * 0.1, H(x, z) + 0.36 + Math.sin(t) * a * 0.8, z + Math.cos(t) * a)); }
    if (pts.length > 4) wire.push(pts);
  }
  for (const w of wire) { const o = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(w), w.length * 2, 0.0045, 4), mats.steel); o.castShadow = true; scene.add(o); }
  const pk = [];
  for (let x = -12; x < 12; x += 2.3) if (Math.abs(x - TX) > 2.2) pk.push([x, H(x, -7) + 0.45, -7 + (r() - 0.5), (r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.35, 0.5, 1.25, 0.5]);
  inst(new T.CylinderGeometry(0.05, 0.05, 1, 8), mats.steel, pk);
  // stumps of trees
  const tr = [];
  for (const [x, z, h] of [[-7.5, -19, 4.6], [-12, -27, 6.5], [9.5, -24, 5.2], [16, -31, 7], [-22, -40, 8], [-3.5, -46, 6], [25, -44, 8], [-30, -52, 8]]) tr.push([x, H(x, z) + h / 2 - 0.2, z, (r() - 0.5) * 0.16, r() * 6, (r() - 0.5) * 0.2, 1, h, 1]);
  const tk = new T.CylinderGeometry(0.1, 0.24, 1, 14, 20), k = tk.attributes.position;
  for (let i = 0; i < k.count; i++) { const y = k.getY(i), a = Math.atan2(k.getZ(i), k.getX(i)), w = 1 + (noise(a * 2 + 9, y * 6) - 0.5) * 0.5; k.setXYZ(i, k.getX(i) * w + Math.sin(y * 5) * 0.06, y > 0.45 ? y - noise(a * 3, 1) * 0.16 : y, k.getZ(i) * w); }
  tk.computeVertexNormals();
  inst(tk, mats.wood, tr);
  return { clod: cl };
}
