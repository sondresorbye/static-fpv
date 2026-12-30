// Magpie, close. She sits, looks along +z, and the seat is at y .44. Metres. Everything is a soft shape, see sdf.js
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sculpt, uni, cut, ell, cone, along, rbox, n3 as nz, folds, st, exp, sin } from './sculpt.js';
import { ball, box, cap, chain, egg, n3, sd, skin, su } from './sdf.js';
const mx = Math.max, mn = Math.min, abs = Math.abs;
export const NECK = [0, 1.06, 0.01], RC = [0, 0.7, 0.36]; // the neck, and where the controller is held
// painted by hand with a brush that is nearly dry
export function painted(word, { w = 1024, h = 320, col = '#e9e4d6', seed = 5, thick = 26 } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; let s = seed; const R = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const L = { M: [[[0, 1], [0.08, 0], [0.5, 0.62], [0.9, 0.02], [1, 1]]], A: [[[0, 1], [0.48, 0], [1, 1]], [[0.2, 0.64], [0.82, 0.6]]], G: [[[0.95, 0.18], [0.6, 0], [0.18, 0.16], [0, 0.55], [0.2, 0.92], [0.6, 1], [0.94, 0.84], [0.95, 0.55], [0.58, 0.56]]], P: [[[0.06, 1], [0.04, 0.02], [0.66, 0], [0.96, 0.25], [0.7, 0.52], [0.08, 0.56]]], I: [[[0.5, 0], [0.48, 1]]], E: [[[0.95, 0.02], [0.08, 0.04], [0.06, 0.98], [0.98, 0.96]], [[0.1, 0.5], [0.76, 0.47]]] };
  const adv = [...word].map((c) => (c === 'I' ? 0.42 : c === 'M' ? 1.12 : 0.95)), cw = w / (adv.reduce((a, b) => a + b) + 0.35); let pen = 0.22; g.strokeStyle = g.fillStyle = col; g.lineCap = 'round';
  [...word].forEach((ch, i) => { const nar = ch === 'I' ? 0.16 : ch === 'M' ? 0.84 : 0.68, x0 = cw * pen + (R() - 0.5) * 12, y0 = h * 0.2 + (R() - 0.5) * h * 0.1, sx = cw * nar * (0.95 + R() * 0.15), sy = h * (0.56 + R() * 0.09), tl = (R() - 0.5) * 0.12; pen += adv[i];
    for (const st of L[ch]) { let load = 1; for (let k = 0; k < st.length - 1; k++) { const [a, b] = [st[k], st[k + 1]], m = 46; for (let q = 0; q < m; q++) { const t = q / m, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, X = x0 + x * sx + (y - 0.5) * tl * sy, Y = y0 + y * sy; load -= 0.0045; for (let j = 0; j < 7; j++) if (R() < 0.55 + load * 0.5) { g.globalAlpha = 0.35 + 0.5 * R(); g.beginPath(); g.arc(X + (R() - 0.5) * thick, Y + (R() - 0.5) * thick, thick * (0.16 + 0.26 * R()), 0, 7); g.fill(); } } } } });
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 500; i++) { g.globalAlpha = R() * 0.7; g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * R() * 9, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { g.globalAlpha = 0.6; g.lineWidth = 1 + R() * 3; g.strokeStyle = '#000'; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 240, y + (R() - 0.5) * 70); g.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const crackTex = () => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 512; let s = 77; const R = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; const go = (x, y, a, l, w) => { g.lineWidth = w; g.strokeStyle = `rgba(235,240,245,${0.35 + 0.5 * R()})`; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < l; i++) { a += (R() - 0.5) * 0.35; x += Math.cos(a) * 26; y += Math.sin(a) * 26; g.lineTo(x, y); if (R() < 0.13 && w > 0.9) { g.stroke(); go(x, y, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.6), 4 + R() * 9, w * 0.6); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); } } g.stroke(); }; for (let i = 0; i < 13; i++) go(300, 330, (i / 13) * 6.283 + R() * 0.3, 8 + R() * 22, 1.2 + R() * 2.4); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
const cache = {}, once = (k, f) => (cache[k] ||= f());
// the hood, heavy with water. solid: where its outside is. It has a stiff edge and falls in folds on the neck
const CY = 0.148, solid = (x, y, z0) => { const z = z0 + 0.067; let d = ell(x, y, z, [0, CY + 0.012, 0.053], [0.112, 0.140, 0.142]);
  d = uni(d, cone(x * 0.88, y, z, [0, 0.078, 0.015], [0, -0.082, -0.012], 0.102, 0.128), 0.07); d = uni(d, ell(x, y, z, [0, -0.002, -0.075], [0.105, 0.055, 0.062]), 0.05);
  const lo = st(0.17, 0, y), bk = st(0.05, -0.08, z); d -= (0.0045 + 0.012 * lo + 0.005 * bk) * (folds(x * 8 + 31, y * 13 - z * 5, z * 8) - 0.45) * 1.7; d -= 0.0022 * (1 - abs(nz(x * 28, y * 32, z * 26)));
  return d + 0.0028 * exp(-Math.pow(x / 0.0035, 2)) * st(0.12, 0.17, y); };
const edgeZ = (y) => 0.030 + 0.10 * (y - CY); // where its edge is
const HB = [-0.17, -0.15, -0.26, 0.17, 0.33, 0.14], onHood = (o, th, n, off, w) => (x, y, z) => { const e = solid(x, y, z), p = n[0] * x + n[1] * y + n[2] * (z + 0.067) - off + 0.004 * nz(x * 13 + o, y * 9, z * 13); return mx(e - th - 0.0025 * folds(x * 12 + o, y * 30, z * 12), 0.0005 - e, abs(p) - w * (1 + 0.12 * nz(x * 16, o, z * 16)), z - edgeZ(y) - 0.006) * 0.8; };
// the head, from the neck. x to her left, y up, z the way she looks
export function head(M, { gog = 'on' } = {}) {
  const g = new T.Group(), add = (geo, m, p = g) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; }; g.scale.setScalar(0.94);
  const face = (p) => { const x = abs(p[0]), q = [x, p[1], p[2]];
    let d = egg(p, [0, 0.148, 0.008], [0.071, 0.098, 0.092]); d = su(d, egg(p, [0, 0.078, 0.04], [0.05, 0.05, 0.055]), 0.035); d = su(d, cap(p, [0, 0.06, -0.012], [0, -0.05, -0.02], 0.049, 0.056), 0.03);
    d = su(d, egg(q, [0.04, 0.122, 0.062], [0.024, 0.017, 0.022]), 0.02); d = su(d, ball(p, [0, 0.041, 0.082], 0.0145), 0.022); d = su(d, cap(q, [0.012, 0.171, 0.093], [0.045, 0.172, 0.074], 0.009, 0.007), 0.014);
    d = sd(d, egg(q, [0.031, 0.15, 0.099], [0.019, 0.0125, 0.0145]), 0.012);
    d = su(d, cap(p, [0, 0.158, 0.097], [0, 0.117, 0.119], 0.0065, 0.0095), 0.01); d = su(d, ball(q, [0.0105, 0.1125, 0.108], 0.0072), 0.008); d = sd(d, ball(q, [0.0065, 0.1065, 0.1125], 0.0036), 0.003);
    d = su(d, egg(p, [0, 0.0855, 0.0935 - x * x * 7], [0.0235, 0.0062, 0.0085]), 0.006); d = su(d, egg(p, [0, 0.0745, 0.0925 - x * x * 7], [0.0205, 0.0068, 0.0085]), 0.006); d = sd(d, box(p, [0, 0.0802, 0.103 - x * x * 7], [0.022, 0.0009, 0.007], 0.0006), 0.003);
    const lid = ball(q, [0.031, 0.1495, 0.0835], 0.0132); d = su(d, mx(lid, -(abs(p[1] - 0.148 + (x - 0.031) * (x - 0.031) * 9) - 0.0032)), 0.003); return d; };
  add(once('face', () => skin(face, [-0.1, -0.06, -0.1], [0.1, 0.26, 0.14], 0.0021)), M.skin);
  for (const s of [-1, 1]) add(new T.SphereGeometry(0.0123, 24, 18), M.eye).position.set(s * 0.031, 0.1495, 0.0835);
  { const m = once('brow', () => skin((p) => cap([abs(p[0]), p[1], p[2]], [0.014, 0.1755, 0.101], [0.05, 0.1765, 0.08], 0.0035, 0.002) + 0.004 * n3(p[0] * 900, p[1] * 200, 0), [-0.06, 0.16, 0.06], [0.06, 0.19, 0.12], 0.0015)); add(m, M.hair); }
  add(once('hood', () => sculpt((x, y, z) => { const o = solid(x, y, z), e = edgeZ(y), rim = Math.hypot(mx(abs(o + 0.004) - 0.002, 0), z - e + 0.001) - 0.0075;
    let d = cut(mx(o, -(o + 0.013)), e - z, 0.006); return mn(d, mx(rim, -y - 0.07)) * 0.85; }, HB, 0.0036)), M.poncho);
  add(once('band', () => sculpt(onHood(3, 0.0055, [0.05, 0.96, -0.25], 0.215, 0.0175), HB, 0.003)), M.white);
  add(once('drops', () => { const P = []; for (let i = 0; i < 46; i++) { const a = -1.9 + (3.8 * i) / 45 + 0.05 * nz(i * 3.1, 1, 1), big = 0.5 + 0.5 * nz(i * 7.7, 4, 2); if (big < 0.34) continue; let lo = 0.05, hi = 0.2; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2, x = sin(a) * m, y = CY + 0.012 + Math.cos(a) * m; if (solid(x, y, edgeZ(y)) < 0) lo = m; else hi = m; }
    const m = lo - 0.002, y = CY + 0.012 + Math.cos(a) * m, q = new T.SphereGeometry(0.0021 + 0.0016 * big, 10, 8); q.scale(0.9, 1.25 + 0.7 * big, 0.9); q.translate(sin(a) * m, y - 0.0075, edgeZ(y) + 0.0035); P.push(q); } return mergeGeometries(P); }), once('water', () => new T.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: 0.04, specularIntensity: 1, transparent: true, opacity: 0.55 }))).castShadow = false;
  // tied behind: a flat knot, and two wet ends that lie on the hood
  add(once('knot', () => sculpt((x, y, z) => { const o = solid(x, y, z), back = z + 0.03; let d = mx(Math.hypot((x - 0.012) / 1.25, y - 0.196) - 0.0135 - 0.002 * nz(x * 90, y * 90, 1), abs(o - 0.006) - 0.0065);
    for (const [k, l, c] of [[0.34, 0.105, 3], [-0.22, 0.078, 8]]) { const t = (0.192 - y) / l, X = x - 0.012 - k * mx(0, 0.192 - y) - 0.005 * sin(t * 6 + c); d = mn(d, mx(abs(X) - 0.0105 - 0.004 * t, abs(o - 0.0045 - 0.003 * sin(t * 9 + c + X * 130)) - 0.0017, -t, t - 1 - 0.09 * sin(X * 260 + c))); } return mx(d, back) * 0.8; }, [-0.06, 0.06, -0.26, 0.09, 0.225, -0.03], 0.0022)), M.white);
  // a knitted cap under it, down over the forehead
  add(once('cap', () => sculpt((x, y, z) => { const v = y * 420; return mx(ell(x, y, z, [0, 0.162, 0.002], [0.080, 0.104, 0.098]) - 0.0014 * abs(sin(Math.atan2(x, z) * 52)) - 0.0024 * folds(x * 14, y * 26, z * 14) - 0.004 * st(0.206, 0.200, y + x * x * 0.8), 0.187 + 0.8 * x * x + 0.0025 * nz(x * 20, 0, 4) - y) * 0.8; }, [-0.10, 0.17, -0.12, 0.10, 0.29, 0.12], 0.0019)), M.knit || M.rubber);
  add(once('scarf', () => sculpt((x, y, z) => { const r = Math.hypot(x * 0.95, z + 0.006), t = Math.hypot(r - 0.074, (y - 0.014 - 0.030 * mx(0, z) * 4) * 0.70) - 0.025; return (t - 0.011 * (folds(x * 11, y * 26 + 3, z * 11) - 0.4) * 1.6) * 0.75; }, [-0.13, -0.05, -0.13, 0.13, 0.085, 0.13], 0.003)), M.scarf || M.poncho);
  if (gog !== 'off') { const o = goggles(M); g.add(o); g.gog = o; const st = add(once('strap', () => sculpt(onHood(7, 0.0065, [0, 0.99, -0.10], 0.143, 0.0165), HB, 0.003)), M.web || M.rubber, o); st.position.set(0, -0.148, -0.125); g.setGog = (k) => { const a = -0.62 * k; o.position.set(0, 0.148 + 0.062 * k, 0.125 - 0.022 * k); o.rotation.x = a; }; g.setGog(0); }
  return g;
}
// the goggles, centre in the origin, the front along +z. The name is painted on them
export function goggles(M, { crack = false } = {}) {
  const g = new T.Group(), add = (geo, m) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(once('gog', () => skin((p) => { const bend = p[0] * p[0] * 1.6; let d = box([p[0], p[1], p[2] + bend], [0, 0, 0], [0.089, 0.045, 0.034], 0.016); d = su(d, box([p[0], p[1], p[2] + bend], [0, 0.008, -0.03], [0.08, 0.036, 0.02], 0.012), 0.006); d = sd(d, egg(p, [0, -0.05, -0.02], [0.02, 0.026, 0.05]), 0.01); d = sd(d, box([p[0], p[1], p[2] + bend], [0, 0.0, 0.0365], [0.078, 0.0345, 0.004], 0.003), 0.002); for (const s of [-1, 1]) d = su(d, cap([p[0], p[1], p[2]], [s * 0.093, 0, -0.022], [s * 0.093, 0, -0.03], 0.012), 0.006); return d; }, [-0.12, -0.065, -0.075], [0.12, 0.065, 0.055], 0.0021)), M.shell);
  const plate = (w, h, z) => { const p = new T.PlaneGeometry(w, h, 24, 1), a = p.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, z - a.getX(i) ** 2 * 1.6); p.computeVertexNormals(); return p; };
  add(plate(0.156, 0.068, 0.0335), M.glass); const n = add(plate(0.146, 0.05, 0.0346), once('nameM', () => new T.MeshStandardMaterial({ map: painted('MAGPIE'), transparent: true, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 }))); n.castShadow = false;
  if (crack) { const c = add(plate(0.156, 0.068, 0.0353), new T.MeshStandardMaterial({ map: crackTex(), transparent: true, roughness: 0.3, depthWrite: false })); c.castShadow = false; }
  return g;
}
// a hand in a glove. knuckles: for each finger a line of points. All in the same place as the rest of her
const glove = (key, palm, F, r = 0.0083) => once(key, () => { const all = [palm.a, palm.b, ...(palm.w ? [palm.w] : []), ...F.flat()], lo = [0, 1, 2].map((i) => mn(...all.map((p) => p[i])) - 0.045), hi = [0, 1, 2].map((i) => mx(...all.map((p) => p[i])) + 0.045);
  const dir = F.map((f) => f.map((_, i) => { const u = f[mn(i + 1, f.length - 1)], v = f[mx(i - 1, 0)], l = Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]); return [(u[0] - v[0]) / l, (u[1] - v[1]) / l, (u[2] - v[2]) / l]; }));
  return sculpt((x, y, z) => { const p = [x, y, z]; let d = 9, wr = 0;
    F.forEach((f, k) => { let e = 9; for (let i = 0; i < f.length - 1; i++) e = uni(e, cone(x, y, z, f[i], f[i + 1], r * (1.16 - 0.10 * i), r * (1.06 - 0.10 * i)), 0.003); // folds across each joint, a cap sewn on the tip
      f.forEach((q, i) => { const X = x - q[0], Y = y - q[1], Z = z - q[2], h = X * X + Y * Y + Z * Z; if (h > 0.0007) return; const u = X * dir[k][i][0] + Y * dir[k][i][1] + Z * dir[k][i][2]; if (i < f.length - 1) wr += exp(-h / 0.00016) * sin(u * 1500 + k + 2 * nz(x * 90, y * 90, z * 90)); else e += 0.0011 * exp(-Math.pow((u + 0.010) / 0.0011, 2)); });
      d = uni(d, e, 0.0042); });
    const c = palm.c || palm.a; let h = uni(cone(x, y, z, palm.a, palm.b, 0.0225, 0.0245), cone(x, y, z, c, palm.b, 0.019, 0.0235), 0.018); d = uni(d, h, 0.012);
    if (palm.w) { const t = along(x, y, z, palm.b, palm.w); d = uni(d, cone(x, y, z, palm.b, palm.w, 0.0245, 0.0285), 0.012); const s = cone(x, y, z, palm.b, palm.w, 0.0275, 0.0305); if (abs(t - 0.55) < 0.24) d = mn(d, mx(s, (abs(t - 0.55) - 0.2) * 0.03)); d -= 0.0022 * sin(t * 26) * st(0.0, 0.3, abs(t - 0.55)) * st(0.02, 0, d) * st(0, 0.2, t); }
    d -= 0.0030 * (folds(x * 24, y * 30, z * 26) - 0.45); d += 0.0010 * exp(-Math.pow(nz(x * 22 + 4, y * 22, z * 22) / 0.03, 2)) * st(0.004, 0.012, h + 0.02); return (d - 0.00085 * wr) * 0.8; }, [...lo, ...hi], 0.0017); });
// arms: 'hold' both hands on the controller, 'pull' the right hand on the goggles, 'low' the goggles in the lap
export function body(M, { arms = 'hold', crack = false } = {}) {
  const g = new T.Group(), add = (geo, m, p = g) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const [cx, cy, cz] = RC, wrist = (s) => (arms === 'pull' && s < 0 ? [-0.135, 1.16, 0.165] : arms === 'low' ? [s * 0.13, 0.6, 0.36] : [s * 0.115, cy - 0.015, cz - 0.085]), elbow = (s) => (arms === 'pull' && s < 0 ? [-0.3, 0.98, 0.16] : [s * 0.27, 0.73, 0.06]);
  // a coat too big for her, belted and soaked. Worked out in its own space, OY and OZ from hers
  const OY = 0.035, OZ = 0.085, own = (p) => [abs(p[0]), p[1] + OY, p[2] + OZ], SH = [0.165, 1.02, 0.055], EL = [-1, 1].map((s) => own(elbow(s))), WR = [-1, 1].map((s) => own(wrist(s)));
  const coat = (x, y0, z0) => { const y = y0 + OY, z = z0 + OZ, X = abs(x), k = x < 0 ? 0 : 1, E = EL[k], W = WR[k];
    let d = cone(x * 0.80, y, z - 0.01, [0, 0.58, -0.03], [0, 0.93, 0.03], 0.147, 0.150); d = uni(d, cone(X, y, z, [0.03, 1.02, 0.04], [0.14, 1.00, 0.045], 0.098, 0.088), 0.09); d = uni(d, cone(x, y, z, [0, 1.0, 0.05], [0, 1.12, 0.085], 0.10, 0.084), 0.05);
    d = uni(d, cone(X, y, z, [0.07, 0.55, 0.03], [0.135, 0.572, 0.27], 0.130, 0.106), 0.07); d += 0.013 * exp(-Math.pow((y - 0.735) / 0.022, 2)) * st(0.30, 0.2, X);
    const ua = cone(X, y, z, SH, E, 0.082, 0.066), fa = cone(X, y, z, E, W, 0.066, 0.047), arm = uni(ua, fa, 0.035), t = along(X, y, z, E, W); d = uni(d, arm, 0.045);
    const near = st(0.10, 0, arm), el = exp(-Math.pow(Math.hypot(X - E[0], y - E[1], z - E[2]) / 0.10, 2)), be = exp(-Math.pow((y - 0.74) / 0.10, 2)), low = st(0.70, 0.5, y);
    const bd = folds(x * 7 + 20, y * 6.5, z * 7), sl = folds(x * 6, y * 6 + z * 11, z * 10 - y * 10 + (x < 0 ? -4.3 : 7) * st(0.05, 0.12, X)); d -= (0.010 + 0.012 * el + 0.009 * be + 0.006 * low) * (bd * (1 - near) + sl * near - 0.45) * 1.7;
    const lo = 1 - abs(nz(x * 17 + 3, y * 4, z * 17)); d -= 0.007 * lo * lo * (1 - near) * st(1.0, 0.85, y); // long folds that fall from the shoulders
    d -= 0.0035 * (1 - abs(nz(x * 22, y * 26, z * 24))) * (0.5 + el + be);
    const yk = y - 0.955 + 0.10 * X; if (z < 0.05) { d -= 0.0035 * st(-0.002, 0.002, yk) * (1 - near); d += 0.0025 * exp(-Math.pow((yk - 0.007) / 0.0016, 2)) * (1 - near); d += 0.003 * exp(-Math.pow(x / 0.003, 2)) * st(0.95, 0.94, y); } // the piece over her shoulders, and the seam down her back
    if (z > 0.06 && y > 0.74 && y < 1.09) { d -= 0.006 * st(0.030, 0.024, abs(x - 0.012)) * st(0, 0.03, z); d += 0.004 * exp(-Math.pow((x - 0.040) / 0.0035, 2)); }
    if (z > 0.05) { const w = st(0.06, 0, near); d -= 0.007 * w * st(0.003, -0.004, rbox(X, y, 0, [0.105, 0.885, 0], [0.045, 0.055, 1], 0.012)); d -= 0.006 * w * st(0.002, -0.003, rbox(X, y, 0, [0.105, 0.925, 0], [0.049, 0.020, 1], 0.006)); }
    if (y < 0.72 && z > 0.05) { const h = z - 0.335 - 0.02 * nz(x * 9, 2, 1); d -= 0.004 * st(-0.034, -0.031, h) * st(0.02, 0.0, h) * (1 - near); d += 0.0028 * exp(-Math.pow((h + 0.029) / 0.0016, 2)) * (1 - near); }
    d += 0.003 * exp(-Math.pow((along(X, y, z, SH, E) - 0.02) / 0.02, 2)) * near; const V = [W[0] - E[0], W[1] - E[1], W[2] - E[2]];
    if (t > 0.8) { d = uni(d, cone(X, y, z, [E[0] + V[0] * 0.87, E[1] + V[1] * 0.87, E[2] + V[2] * 0.87], [E[0] + V[0] * 0.99, E[1] + V[1] * 0.99, E[2] + V[2] * 0.99], 0.052, 0.050), 0.008); d = cut(d, cone(X, y, z, W, [W[0] + V[0] * 0.35, W[1] + V[1] * 0.35, W[2] + V[2] * 0.35], 0.040, 0.055), 0.006); }
    return d * 0.8; };
  add(once('coat' + arms, () => sculpt(coat, [-0.44, 0.34, -0.32, 0.44, arms === 'pull' ? 1.26 : 1.18, 0.42], 0.0054)), M.poncho);
  add(once('belt', () => sculpt((x, y, z) => { const c = coat(x, y, z); return mx(c - 0.006, -c - 0.006, abs(y - 0.70 - 0.010 * sin(x * 9)) - 0.021, abs(x) - 0.205, z > -0.03 && abs(x) > 0.15 ? 1 : -1); }, [-0.25, 0.64, -0.30, 0.25, 0.76, 0.17], 0.0045)), M.web || M.rubber);
  const HP = [0.095, 0.53, -0.03], KN = [0.145, 0.55, 0.42], AN = [0.132, 0.14, 0.445];
  add(once('legs', () => sculpt((x, y, z) => { const X = abs(x), s = x < 0 ? -1 : 1; let d = uni(cone(X, y, z, HP, KN, 0.098, 0.073), cone(X, y, z, KN, AN, 0.074, 0.062), 0.03);
    const k = exp(-Math.pow(Math.hypot(X - KN[0], y - KN[1] + 0.03, z - KN[2] + 0.04) / 0.09, 2)), a = exp(-Math.pow((y - 0.2) / 0.055, 2)); d -= (0.008 + 0.010 * k + 0.012 * a) * (folds(x * 8 + s * 4, y * 15, z * 9) - 0.45) * 1.6; d -= 0.003 * (1 - abs(nz(x * 24, y * 30, z * 24)));
    const kp = ell(X, y, z, [KN[0], KN[1] - 0.012, KN[2] + 0.022], [0.066, 0.082, 0.062]); return mn(d, mx(kp, -kp - 0.014, KN[2] - 0.01 - z)) * 0.8; }, [-0.27, 0.09, -0.16, 0.27, 0.66, 0.54], 0.006)), M.poncho);
  add(once('boots', () => sculpt((x, y, z0) => { const z = z0 - 0.06, X = abs(x); let d = uni(cone(X, y, z, [0.135, 0.18, 0.38], [0.135, 0.075, 0.385], 0.056, 0.053), uni(ell(X, y, z, [0.14, 0.055, 0.43], [0.050, 0.058, 0.10]), ell(X, y, z, [0.148, 0.045, 0.50], [0.053, 0.042, 0.075]), 0.04), 0.045); d -= 0.003 * (1 - abs(nz(x * 30, y * 30, z * 40)));
    if (z > 0.43 && y > 0.07) d -= 0.0045 * (0.5 + 0.5 * Math.cos(z * 260 - y * 260)) * st(0.03, 0.015, abs(X - 0.14)); return mn(mx(d, 0.02 - y), rbox(X, y, z, [0.142, 0.016, 0.445], [0.055, 0.018, 0.135], 0.012)) * 0.85; }, [-0.23, -0.012, 0.34, 0.23, 0.25, 0.67], 0.0048)), M.rubber);
  const thumbs = [];
  for (const s of [-1, 1]) {
    if (arms === 'pull' && s < 0) { add(glove('pull', { a: [-0.112, 1.225, 0.13], b: [-0.13, 1.185, 0.145], w: [-0.14, 1.15, 0.16] }, [[[-0.106, 1.245, 0.125], [-0.1, 1.262, 0.15], [-0.083, 1.262, 0.168]], [[-0.108, 1.232, 0.128], [-0.104, 1.243, 0.16], [-0.083, 1.24, 0.178]], [[-0.112, 1.218, 0.132], [-0.106, 1.222, 0.163], [-0.086, 1.22, 0.178]], [[-0.116, 1.203, 0.135], [-0.108, 1.202, 0.158], [-0.092, 1.2, 0.17]], [[-0.118, 1.19, 0.128], [-0.105, 1.183, 0.115], [-0.09, 1.178, 0.115]]]), M.glove); continue; }
    if (arms === 'low') { add(glove('low' + s, { a: [s * 0.1, 0.63, 0.41], b: [s * 0.12, 0.61, 0.385], w: [s * 0.13, 0.595, 0.355] }, [0, 1, 2, 3].map((i) => [[s * 0.1, 0.64 - i * 0.016, 0.425], [s * 0.094, 0.645 - i * 0.017, 0.45], [s * 0.075, 0.645 - i * 0.017, 0.462]]).concat([[[s * 0.11, 0.645, 0.4], [s * 0.095, 0.665, 0.415], [s * 0.078, 0.668, 0.43]]])), M.glove); continue; }
    const X = (x, y, z) => [cx + s * x, cy + y, cz + z];
    add(glove('hold' + s, { a: X(0.1, 0.006, 0.022), b: X(0.108, -0.004, -0.035), c: X(0.094, -0.02, 0.0), w: X(0.116, -0.012, -0.075) }, [0, 1, 2, 3].map((i) => { const z = 0.032 - i * 0.021; return [X(0.104 - i * 0.002, 0.004 - i * 0.004, z), X(0.107, -0.026 - i * 0.002, z + 0.008), X(0.084, -0.044, z + 0.01), X(0.056 + i * 0.003, -0.041, z + 0.008)]; })), M.glove);
    const t = new T.Group(); t.position.set(...X(0.098, 0.018, -0.02)); g.add(t); add(once('thumb' + s, () => skin((p) => su(chain(p, [[0, 0, 0], [s * -0.017, 0.022, 0.014], [s * -0.043, 0.027, 0.026], [s * -0.054, 0.022, 0.03]], [0.0145, 0.0125, 0.0108, 0.0098], 0.005), ball(p, [s * -0.018, 0.023, 0.014], 0.0135), 0.006) + 0.002 * n3(p[0] * 130, p[1] * 130, p[2] * 130), [-0.09, -0.03, -0.03], [0.09, 0.05, 0.06], 0.0019)), M.glove, t); thumbs.push(t);
  }
  const rc = arms === 'low' ? goggles(M, { crack }) : controller(M); if (arms === 'low') { rc.position.set(0, 0.625, 0.44); rc.rotation.set(crack ? 1.02 : -0.5, crack ? Math.PI : 0, 0); } else if (arms === 'pull') { rc.position.set(0.02, cy - 0.06, cz + 0.02); rc.rotation.set(0.1, 0.2, 0); } else rc.position.set(cx, cy, cz); g.add(rc);
  // the sticks: a and b from -1 to 1, for the left and the right thumb
  g.sticks = (a, b, c, d) => { const st = rc.sticks; if (!st) return; [[a, b], [c, d]].forEach(([x, y], i) => { st[i].rotation.set(y * 0.4, 0, -x * 0.4); if (thumbs[i]) { thumbs[i].rotation.set(y * 0.16, -x * 0.2, -x * 0.1); } }); };
  return g;
}
function controller(M) {
  const g = new T.Group(), add = (geo, m, p = g) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  add(once('rc', () => skin((p) => { let d = box(p, [0, 0, 0], [0.083, 0.016, 0.052], 0.013); for (const s of [-1, 1]) { d = su(d, cap(p, [s * 0.07, -0.012, -0.03], [s * 0.078, -0.02, 0.03], 0.018), 0.02); d = sd(d, cap(p, [s * 0.043, 0.026, 0.012], [s * 0.043, 0.014, 0.012], 0.0165), 0.003); } return sd(d, box(p, [0, 0.0165, -0.024], [0.026, 0.002, 0.013], 0.001), 0.001); }, [-0.12, -0.06, -0.08], [0.12, 0.05, 0.08], 0.0021)), M.shell);
  const sc = add(new T.PlaneGeometry(0.048, 0.023), M.screen); sc.rotation.x = -Math.PI / 2; sc.position.set(0, 0.0152, -0.024); sc.castShadow = false;
  g.sticks = [1, -1].map((s) => { const k = new T.Group(); k.position.set(s * 0.043, 0.008, 0.012); g.add(k); const a = add(new T.CylinderGeometry(0.0026, 0.0026, 0.03, 12), M.steel, k); a.position.y = 0.015; const b = add(new T.CylinderGeometry(0.0062, 0.0052, 0.007, 20), M.steel, k); b.position.y = 0.032; return k; });
  for (const s of [-1, 1]) { const a = add(new T.CylinderGeometry(0.0035, 0.0045, 0.13, 10), M.rubber); a.position.set(s * 0.05, 0.03, 0.075); a.rotation.set(1.0, 0, s * -0.35); const w = add(new T.CylinderGeometry(0.0022, 0.0022, 0.016, 8), M.steel); w.position.set(s * 0.07, 0.022, 0.044); w.rotation.x = 0.4; }
  return g;
}
