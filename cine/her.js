// Magpie, close. She sits, looks along +z, and the seat is at y .44. Metres. Everything is a soft shape, see sdf.js
import * as T from 'three';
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
const HC = [0, 0.15, -0.008];
const hoodOut = (p) => { const a = Math.atan2(p[0], -p[2] + 0.02), w = n3(p[0] * 14, p[1] * 8 + 3, p[2] * 14), fold = 0.022 * w + 0.0075 * Math.sin(a * 7 + p[1] * 26 + w * 16) * mx(0, mn(1, (0.24 - p[1]) * 9)) + 0.005 * Math.abs(n3(p[0] * 50 + 9, p[1] * 24, p[2] * 50)); let d = su(egg(p, HC, [0.121, 0.146, 0.146]), cap(p, [0, 0.0, -0.03], [0, -0.05, -0.03], 0.106, 0.135), 0.08); d = su(d, ball(p, [0, 0.262, -0.115], 0.034), 0.11); return d + fold; };
// the head, from the neck. x to her left, y up, z the way she looks
export function head(M, { gog = 'on' } = {}) {
  const g = new T.Group(), add = (geo, m, p = g) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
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
  // the hood: a shell with a thick, wet edge, open in front
  const open = (p) => { const y = p[1] - 0.142; return mx(Math.hypot(p[0] * 1.32, y * 0.94) - 0.1 - 0.006 * n3(p[1] * 25, p[0] * 20, 3), 0.012 - p[2]); };
  add(once('hood', () => skin((p) => { const o = hoodOut(p); let d = mx(o, -(o + 0.009)); d = sd(d, open(p), 0.006); const rim = Math.hypot(mx(abs(o + 0.005) - 0.002, 0), open(p) - 0.002) - 0.0062; return su(d, rim, 0.008); }, [-0.19, -0.12, -0.24], [0.19, 0.35, 0.18], 0.003)), M.poncho);
  add(once('band', () => skin((p) => { const o = hoodOut(p), y = p[1] - 0.222 - 0.12 * p[2]; return mx(abs(o - 0.0015) - 0.002, abs(y) - 0.0165 - 0.002 * n3(p[0] * 40, p[2] * 40, 1), -open(p) + 0.004); }, [-0.19, 0.13, -0.24], [0.19, 0.32, 0.18], 0.0026)), M.white);
  add(once('scarf', () => skin((p) => { const a = Math.atan2(p[0], p[2] + 0.01), r = Math.hypot(p[0], p[2] + 0.01); return Math.hypot(r - 0.082, (p[1] + 0.005 - 0.012 * Math.sin(a * 2 + 1)) * 0.62) - 0.031 + 0.012 * n3(a * 7, p[1] * 60, 2) + 0.006 * Math.sin(p[1] * 190 + a * 3); }, [-0.15, -0.09, -0.15], [0.15, 0.08, 0.15], 0.0032)), M.poncho);
  if (gog !== 'off') { const o = goggles(M); g.add(o); g.gog = o; const st = add(once('strap', () => skin((p) => { const o2 = hoodOut(p); return mx(abs(o2 - 0.004) - 0.003, abs(p[1] - 0.146 - 0.1 * (p[2] - 0.05)) - 0.017, p[2] - 0.088); }, [-0.19, 0.06, -0.24], [0.19, 0.23, 0.13], 0.0028)), M.rubber, o); st.position.set(0, -0.148, -0.125); g.setGog = (k) => { const a = -0.62 * k; o.position.set(0, 0.148 + 0.062 * k, 0.125 - 0.022 * k); o.rotation.x = a; }; g.setGog(0); }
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
const glove = (key, palm, F, r = 0.0088) => once(key, () => { const all = [palm.a, palm.b, ...F.flat()], lo = [0, 1, 2].map((i) => mn(...all.map((p) => p[i])) - 0.045), hi = [0, 1, 2].map((i) => mx(...all.map((p) => p[i])) + 0.045);
  return skin((p) => { let d = 9; for (const f of F) { let e = chain(p, f, f.map((_, i) => r * (1.12 - 0.09 * i)), 0.003); for (let i = 1; i < f.length - 1; i++) e = su(e, ball(p, f[i], r * 1.14), 0.004); d = su(d, e, 0.0045); } d = su(d, su(cap(p, palm.a, palm.b, 0.024, 0.026), cap(p, palm.c || palm.a, palm.b, 0.02, 0.024), 0.02), 0.014); if (palm.w) { d = su(d, cap(p, palm.b, palm.w, 0.027, 0.031), 0.015); d += 0.0025 * Math.sin((p[0] + p[1] * 2 + p[2]) * 330) * mx(0, 1 - ball(p, palm.w, 0) / 0.05); } return d + 0.0022 * n3(p[0] * 130, p[1] * 130, p[2] * 130); }, lo, hi, 0.0019); });
// arms: 'hold' both hands on the controller, 'pull' the right hand on the goggles, 'low' the goggles in the lap
export function body(M, { arms = 'hold', crack = false } = {}) {
  const g = new T.Group(), add = (geo, m, p = g) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const [cx, cy, cz] = RC, wrist = (s) => (arms === 'pull' && s < 0 ? [-0.135, 1.16, 0.165] : arms === 'low' ? [s * 0.13, 0.6, 0.36] : [s * 0.115, cy - 0.015, cz - 0.085]), elbow = (s) => (arms === 'pull' && s < 0 ? [-0.3, 0.98, 0.16] : [s * 0.27, 0.73, 0.06]);
  add(once('body' + arms, () => skin((p) => {
    const s = p[0] < 0 ? -1 : 1, q = [abs(p[0]), p[1], p[2]]; let d = cap(q, [0, 0.985, -0.015], [0.165, 0.965, -0.015], 0.085, 0.07); d = su(d, egg(p, [0, 0.8, -0.01], [0.2, 0.25, 0.135]), 0.08); d = su(d, egg(p, [0, 0.54, 0.0], [0.215, 0.14, 0.17]), 0.08);
    const e = elbow(s), w = wrist(s); d = su(d, cap(p, [s * 0.185, 0.96, -0.01], e, 0.08, 0.075), 0.12); const m = [e[0] + (w[0] - e[0]) * 0.55, e[1] + (w[1] - e[1]) * 0.55, e[2] + (w[2] - e[2]) * 0.55]; d = su(d, cap(p, e, m, 0.075, 0.062), 0.1); d = su(d, cap(p, m, w, 0.05, 0.04), 0.02);
    d = su(d, cap(q, [0.1, 0.53, 0.02], [0.135, 0.545, 0.43], 0.085, 0.068), 0.05); d = su(d, cap(q, [0.135, 0.53, 0.44], [0.13, 0.1, 0.46], 0.063, 0.052), 0.03);
    const a = Math.atan2(p[0], p[2] - 0.02), w1 = n3(p[0] * 7, p[1] * 4, p[2] * 7), w2 = n3(p[0] * 15 + 7, p[1] * 9, p[2] * 15), low = mx(0, mn(1, (1.0 - p[1]) * 3.2)), t1 = Math.sin(a * 9 + w1 * 15 + p[1] * 3), t2 = Math.sin(a * 21 + p[1] * 9 + w2 * 13 + w1 * 20); return d + 0.028 * w1 + 0.016 * low * (1 - Math.pow(1 - abs(t1), 1.5) * 1.6) * 0.8 + 0.006 * t2 * (0.4 + low) + 0.012 * abs(w2) + 0.003 * n3(p[0] * 60, p[1] * 60, p[2] * 60); }, [-0.46, 0, -0.3], [0.46, 1.32, 0.62], 0.006)), M.poncho);
  add(once('boots', () => skin((p) => { const q = [abs(p[0]), p[1], p[2]]; return su(cap(q, [0.13, 0.17, 0.46], [0.13, 0.06, 0.46], 0.055, 0.05), egg(q, [0.135, 0.045, 0.54], [0.05, 0.05, 0.12]), 0.03) + 0.006 * n3(p[0] * 60, p[1] * 60, p[2] * 60); }, [-0.22, -0.02, 0.35], [0.22, 0.25, 0.7], 0.006)), M.rubber);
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
