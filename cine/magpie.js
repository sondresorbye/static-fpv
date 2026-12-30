// Magpie. She sits on a box in the rain. Local space: she looks along +z, x to her left, the floor at y 0, the seat at 0.41.
// buildHer(surf, U) -> { g, head, pose(t, up), cracked(on), goggles }
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sculpt, uni, cut, ell, cone, along, rbox, n3, folds, st, cl, min, max, abs, hypot, exp, sin, cos, sign } from './sculpt.js';
const NECK = [0, 1.10, 0.10], C = [0, 0.155, 0.075]; // the head has its own space, from the neck
export function buildHer(surf, U) {
  const g = new T.Group(), head = new T.Group(); head.position.set(...NECK); g.add(head);
  const K = {}, m = (k, o) => (K[k] ||= surf(k, U, o)), put = (geo, mat, p = g) => { const o = new T.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  // --- jacket: too big for her, belted, soaked
  const SH = [0.165, 1.02, 0.055], EL = [0.265, 0.77, 0.12], WR = [0.118, 0.775, 0.315];
  const coat = (x, y, z) => {
    const s = x < 0 ? -1 : 1, X = abs(x), q = x + s * 0.0;
    let d = cone(x * 0.80, y, (z - 0.01) * 1.0, [0, 0.55, -0.03], [0, 0.93, 0.03], 0.145, 0.150);
    d = uni(d, cone(X, y, z, [0.03, 1.02, 0.04], [0.14, 1.00, 0.045], 0.098, 0.088), 0.09);
    d = uni(d, cone(x, y, z, [0, 1.0, 0.05], [0, 1.12, 0.085], 0.10, 0.082), 0.05); // collar, stands up round the hood
    d = uni(d, cone(X, y, z, [0.07, 0.50, 0.02], [0.135, 0.505, 0.20], 0.135, 0.108), 0.07); // the skirt of it lies over her thighs
    d += 0.012 * exp(-Math.pow((y - 0.715) / 0.022, 2)) * st(0.30, 0.2, X); // a belt pulls it in
    const ua = cone(X, y, z, SH, EL, 0.082, 0.066), fa = cone(X, y, z, EL, WR, 0.066, 0.047), arm = uni(ua, fa, 0.035);
    d = uni(d, arm, 0.045);
    // folds. Deep where the arm bends, round the belt and in the armpit
    const nearA = st(0.10, 0.0, arm), el = exp(-Math.pow(hypot(X - EL[0], y - EL[1], z - EL[2]) / 0.10, 2)), be = exp(-Math.pow((y - 0.72) / 0.10, 2)), pit = exp(-Math.pow(hypot(X - 0.16, y - 0.93, z - 0.07) / 0.10, 2));
    const t = along(X, y, z, EL, WR), amp = 0.009 + 0.011 * el + 0.008 * be + 0.003 * pit;
    const body = folds(q * 7 + 20, y * 9, z * 7), slv = folds(q * 6, y * 6 + z * 11, z * 10 - y * 10 + s * 7);
    d -= amp * ((body * (1 - nearA) + slv * nearA) - 0.45) * 1.7;
    d -= 0.0035 * (1 - abs(n3(q * 22, y * 26, z * 24))) * (0.5 + el + be) * 1.0;
    // the flap over the zip, seams, pockets
    if (z > 0.06 && y > 0.72 && y < 1.08) { d -= 0.006 * st(0.030, 0.024, abs(x - 0.012)) * st(0.0, 0.03, z); d += 0.004 * exp(-Math.pow((x - 0.040) / 0.0035, 2)); }
    if (z > 0.05 && nearA < 0.02) { const pk = rbox(X, y, 0, [0.105, 0.885, 0], [0.045, 0.055, 1], 0.012); d -= 0.007 * st(0.003, -0.004, pk); const fl = rbox(X, y, 0, [0.105, 0.925, 0], [0.049, 0.020, 1], 0.006); d -= 0.006 * st(0.002, -0.003, fl); }
    d += 0.003 * exp(-Math.pow((along(X, y, z, SH, EL) - 0.02) / 0.02, 2)) * nearA; // where the sleeve is sewn on
    // cuffs
    if (t > 0.86) d = uni(d, cone(X, y, z, [WR[0] + 0.02, WR[1] - 0.004, WR[2] - 0.03], WR, 0.053, 0.050), 0.008);
    return cut(d, cone(X, y, z, WR, [WR[0] - 0.05, WR[1], WR[2] + 0.07], 0.040, 0.05), 0.006) * 0.8;
  };
  put(sculpt(coat, [-0.40, 0.33, -0.24, 0.40, 1.22, 0.42], 0.0055), m('coat'));
  // belt with a buckle
  { const belt = (x, y, z) => max(coat(x, y, z) - 0.006, abs(y - 0.715 - 0.012 * sin(x * 9)) - 0.021, -coat(x, y, z) - 0.006, z > 0.0 && abs(x) > 0.24 ? 1 : -1, abs(x) - 0.215); put(sculpt(belt, [-0.25, 0.66, -0.22, 0.25, 0.77, 0.24], 0.0045), m('web')); }
  // --- legs and boots
  const HP = [0.095, 0.505, 0.03], KN = [0.150, 0.515, 0.43], AN = [0.135, 0.13, 0.385];
  const legs = (x, y, z) => {
    const X = abs(x), s = x < 0 ? -1 : 1; let d = uni(cone(X, y, z, HP, KN, 0.098, 0.073), cone(X, y, z, KN, AN, 0.074, 0.062), 0.03);
    const k = exp(-Math.pow(hypot(X - KN[0], y - KN[1] + 0.03, z - KN[2] + 0.04) / 0.09, 2)), a = exp(-Math.pow((y - 0.19) / 0.055, 2));
    d -= (0.008 + 0.010 * k + 0.012 * a) * (folds(x * 8 + s * 4, y * 15, z * 9) - 0.45) * 1.6; d -= 0.003 * (1 - abs(n3(x * 24, y * 30, z * 24)));
    const kp = ell(X, y, z, [KN[0], KN[1] - 0.012, KN[2] + 0.022], [0.066, 0.082, 0.062]); d = min(d, max(kp, -kp - 0.014, -(z - KN[2] + 0.01))); // pads on the knees
    return d * 0.8;
  };
  put(sculpt(legs, [-0.27, 0.08, -0.12, 0.27, 0.65, 0.54], 0.006), m('coat'));
  const boots = (x, y, z) => {
    const X = abs(x); let d = uni(cone(X, y, z, [0.135, 0.18, 0.38], [0.135, 0.075, 0.385], 0.056, 0.053), uni(ell(X, y, z, [0.14, 0.055, 0.43], [0.050, 0.058, 0.10]), ell(X, y, z, [0.148, 0.045, 0.50], [0.053, 0.042, 0.075]), 0.04), 0.045);
    d -= 0.003 * (1 - abs(n3(x * 30, y * 30, z * 40))); if (z > 0.43 && y > 0.07) d -= 0.0045 * (0.5 + 0.5 * cos(z * 260 - y * 260)) * st(0.03, 0.015, abs(X - 0.14)); // laces
    const so = rbox(X, y, z, [0.142, 0.016, 0.445], [0.055, 0.018, 0.135], 0.012); return min(max(d, -y + 0.02), so + 0.003 * (0.5 + 0.5 * sign(sin(z * 320))) * st(0.045, 0.05, abs(X - 0.142))) * 0.85;
  };
  put(sculpt(boots, [-0.23, -0.012, 0.28, 0.23, 0.25, 0.61], 0.0045), m('rubber'));
  // --- the head. Hood first: heavy, wet, with a stiff edge, and it falls in folds on the neck
  const [cx, cy, cz] = C;
  const solid = (x, y, z) => {
    let d = ell(x, y, z, [cx, cy + 0.012, cz - 0.022], [0.112, 0.140, 0.142]);
    d = uni(d, cone(x * 0.88, y, z, [0, 0.085, 0.015], [0, -0.075, -0.012], 0.102, 0.128), 0.07);
    d = uni(d, ell(x, y, z, [0, 0.005, -0.075], [0.105, 0.055, 0.062]), 0.05); // slack at the back
    const lo = st(0.17, 0.0, y), bk = st(0.05, -0.08, z);
    d -= (0.0045 + 0.012 * lo + 0.005 * bk) * (folds(x * 8 + 31, y * 13 - z * 5, z * 8) - 0.45) * 1.7; d -= 0.0022 * (1 - abs(n3(x * 28, y * 32, z * 26)));
    d += 0.0028 * exp(-Math.pow(x / 0.0035, 2)) * st(0.12, 0.17, y); // the seam over the crown
    return d;
  };
  // the opening: egg shaped, tilted forward over the brow
  const open = (x, y, z) => { const Y = y - (cy - 0.022), Z = z - (0.095 + 0.10 * (y - cy)); return max(hypot(x / 0.088, Y / 0.122) * 0.09 - 0.09, -Z) ; };
  const hood = (x, y, z) => { const s = solid(x, y, z); let d = max(s, -(s + 0.013)); d = cut(d, open(x, y, z), 0.006); d = cut(d, max(z - 0.4, 0.105 + 0.10 * (y - cy) - z) , 0.006); const rim = hypot(max(abs(s + 0.004) - 0.002, 0), abs(z - (0.104 + 0.10 * (y - cy))) - 0.0) - 0.0075; return min(d, max(rim, -y - 0.06)) * 0.85; };
  put(sculpt(hood, [-0.17, -0.14, -0.19, 0.17, 0.33, 0.20], 0.0038), m('coat'), head);
  // the white band, tied behind. It sits a little crooked
  const onHood = (o, th, n, off, w) => (x, y, z) => { const s = solid(x, y, z), p = n[0] * x + n[1] * y + n[2] * z - off + 0.004 * n3(x * 13 + o, y * 9, z * 13), e = w * (1 + 0.12 * n3(x * 16, o, z * 16)); return max(s - th - 0.0025 * folds(x * 12 + o, y * 30, z * 12), -(s - 0.0005), abs(p) - e, z - (0.110 + 0.10 * (y - cy))) * 0.8; };
  const band = onHood(3, 0.0055, [0.05, 0.96, -0.25], 0.222, 0.0175);
  put(sculpt(band, [-0.15, 0.13, -0.19, 0.15, 0.31, 0.16], 0.003), m('band'), head);
  { const kn = (x, y, z) => { let d = ell(x, y, z, [0.012, 0.193, -0.168], [0.020, 0.016, 0.014]); for (const [a, b, c] of [[0.028, 0.10, 3], [-0.012, 0.075, 8]]) { const t = cl((0.19 - y) / b), X = x - 0.012 - (a - 0.012) * t - 0.008 * sin(t * 5 + c), Z = z + 0.172 - 0.012 * t + 0.006 * sin(t * 7 + c); d = uni(d, max(abs(X) - 0.012 + 0.003 * t, abs(Z) - 0.0022, y - 0.19, 0.19 - b - 0.012 * sin(X * 200) - y), 0.006); } return (d - 0.0012 * n3(x * 60, y * 60, z * 60)) * 0.8; };
    put(sculpt(kn, [-0.05, 0.07, -0.20, 0.07, 0.22, -0.13], 0.0024), m('band'), head); }
  // the strap of the goggles, below the band
  put(sculpt(onHood(7, 0.0065, [0, 0.99, -0.10], 0.158, 0.0165), [-0.15, 0.09, -0.19, 0.15, 0.24, 0.16], 0.0032), m('web'), head);
  // --- the face, what is seen of it: cheeks, nose, mouth, chin
  const face = (x, y, z) => {
    const X = abs(x), Y = y - cy, Z = z - cz; let d = ell(X, Y, Z, [0, 0.01, -0.005], [0.074, 0.103, 0.092]);
    d = uni(d, ell(X, Y, Z, [0, -0.066, 0.030], [0.049, 0.042, 0.054]), 0.045); // jaw
    d = uni(d, ell(X, Y, Z, [0, -0.090, 0.066], [0.017, 0.014, 0.015]), 0.022); // chin
    d = uni(d, ell(X, Y, Z, [0.040, -0.022, 0.055], [0.024, 0.022, 0.022]), 0.030); // cheeks
    d = uni(d, cone(X, Y, Z, [0, 0.02, 0.086], [0, -0.022, 0.103], 0.007, 0.0095), 0.016); d = uni(d, ell(X, Y, Z, [0.0095, -0.025, 0.094], [0.0075, 0.0065, 0.009]), 0.007); // nose
    d = cut(d, ell(X, Y, Z, [0.0062, -0.0325, 0.0985], [0.0030, 0.0036, 0.0055]), 0.003);
    d = cut(d, cone(X, Y, Z, [0, -0.036, 0.099], [0, -0.046, 0.0975], 0.002, 0.003), 0.005);
    // mouth: closed, tight
    const bow = 0.0022 * cos(X * 260) * st(0.022, 0.0, X), mz = 0.0905 - X * X * 14; d = uni(d, cone(X, Y - bow, Z, [0, -0.0510, mz - 0.0005], [0.020, -0.0535, mz - 0.0015], 0.0050, 0.0018), 0.005); d = uni(d, cone(X, Y, Z, [0, -0.0605, mz - 0.0012], [0.017, -0.0568, mz - 0.0022], 0.0060, 0.0022), 0.006);
    d += 0.0030 * exp(-Math.pow((Y + 0.0556 - 0.0015 * cos(X * 200)) / 0.0013, 2)) * st(0.026, 0.021, X) * st(0.06, 0.08, Z); d += 0.0022 * exp(-(Math.pow((X - 0.0255) / 0.004, 2) + Math.pow((Y + 0.055) / 0.004, 2))); d += 0.003 * exp(-Math.pow((Y + 0.074) / 0.0055, 2)) * st(0.02, 0.0, X) * st(0.05, 0.08, Z);
    d = uni(d, cone(x, y, z, [0, 0.10, 0.045], [0, -0.05, 0.01], 0.050, 0.056), 0.03); // throat
    return d * 0.85;
  };
  put(sculpt(face, [-0.095, -0.06, -0.04, 0.095, 0.29, 0.20], 0.0021), m('skin'), head);
  // a knitted cap under the hood, down to the goggles
  put(sculpt((x, y, z) => max(ell(x, y - cy, z - cz, [0, 0.014, -0.006], [0.083, 0.111, 0.100]) - 0.0016 * sin(x * 700) * st(0.09, 0.02, abs(x)) - 0.002 * folds(x * 14, y * 20, z * 14), cy + 0.042 + 0.004 * n3(x * 20, 0, 4) - y) * 0.8, [-0.10, 0.17, -0.12, 0.10, 0.30, 0.20], 0.0026), m('scarf'), head);
  // a scarf, pushed up under the chin
  put(sculpt((x, y, z) => { const r = hypot(x * 0.95, z - 0.02), t = hypot(r - 0.070, (y - 0.022 - 0.12 * max(0, z - 0.02) * 0.25) * 0.72) - 0.024; return (t - 0.010 * (folds(x * 11, y * 26 + 3, z * 11) - 0.4) * 1.6) * 0.75; }, [-0.12, -0.04, -0.09, 0.12, 0.085, 0.135], 0.0034), m('scarf'), head);
  // --- goggles
  const gog = new T.Group(); gog.position.set(0, cy + 0.022, cz + 0.098); gog.rotation.x = 0.05; head.add(gog);
  const shell = (x, y, z) => { const X = abs(x), Z = z + X * X * 1.9; let d = rbox(X, y, Z, [0, 0, 0.018], [0.089, 0.047, 0.040], 0.017); d = cut(d, ell(X, y, z, [0, -0.062, -0.012], [0.024, 0.030, 0.050]), 0.012); // over the nose
    d = uni(d, rbox(X, y, Z, [0, 0.004, 0.040], [0.077, 0.034, 0.022], 0.010), 0.006); d += 0.0022 * exp(-Math.pow((Z - 0.022) / 0.0012, 2)); // where the halves meet
    for (const k of [-1, 0, 1]) d = max(d, -rbox(X, y, Z, [0.060 + k * 0.0085, 0.047, 0.020], [0.0026, 0.006, 0.012], 0.002)); d = uni(d, rbox(X, y, Z, [0.090, 0.002, -0.006], [0.007, 0.020, 0.012], 0.003), 0.003); return d * 0.85; };
  put(sculpt(shell, [-0.11, -0.06, -0.05, 0.11, 0.06, 0.075], 0.0024), m('shell'), gog);
  put(sculpt((x, y, z) => { const X = abs(x), Z = z + X * X * 3.4; let d = rbox(X, y, Z, [0, 0, -0.026], [0.084, 0.044, 0.016], 0.013); d = cut(d, ell(X, y, z, [0, -0.060, -0.02], [0.022, 0.034, 0.06]), 0.012); return (d - 0.0012 * n3(x * 90, y * 90, z * 90)) * 0.8; }, [-0.10, -0.06, -0.085, 0.10, 0.06, 0.01], 0.003), m('foam'), gog);
  const rod = (r, l, x, y, z, rx = 0, rz = 0, mat = m('shell')) => { const o = put(new T.CylinderGeometry(r, r, l, 14), mat, gog); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); return o; };
  for (const s of [-1, 1]) { rod(0.0036, 0.05, s * 0.074, 0.068, 0.012, -0.15, -s * 0.22); const o = put(new RoundedBoxGeometry(0.020, 0.026, 0.007, 2, 0.0025), m('shell'), gog); o.position.set(s * 0.080, 0.100, 0.008); o.rotation.set(-0.15, 0, -s * 0.22); }
  for (const [x, z] of [[0.028, 0.03], [0.042, 0.03]]) rod(0.0042, 0.005, x, 0.048, z);
  // the light that leaks out below, on her cheeks
  const glow = new T.Mesh(new T.PlaneGeometry(0.115, 0.007), new T.MeshBasicMaterial({ color: new T.Color(1.0, 2.2, 4.4), side: T.DoubleSide })); glow.position.set(0, -0.0475, -0.032); glow.rotation.x = 1.3; gog.add(glow);
  // MAGPIE, by hand, white paint, on the front. And the other plate, for the day after
  const plate = (crack) => {
    const c = new OffscreenCanvas(1024, 440), k = c.getContext('2d'); let s = 77; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; k.lineCap = k.lineJoin = 'round';
    const L = { M: [[0, 1, 0.06, 0, 0.5, 0.62, 0.93, 0.02, 1, 1]], A: [[0, 1, 0.48, 0, 1, 1], [0.2, 0.66, 0.84, 0.63]], G: [[0.95, 0.17, 0.62, 0, 0.18, 0.13, 0.02, 0.52, 0.2, 0.92, 0.62, 1.0, 0.96, 0.82, 0.95, 0.55, 0.58, 0.55]], P: [[0.05, 1, 0.07, 0.02, 0.62, 0.0, 0.95, 0.2, 0.85, 0.47, 0.5, 0.58, 0.08, 0.57]], I: [[0.5, 0, 0.46, 1]], E: [[0.95, 0.03, 0.08, 0.0, 0.05, 1, 0.97, 0.96], [0.07, 0.5, 0.78, 0.47]] };
    const W = [118, 112, 118, 100, 34, 100]; let x = 128;
    [...'MAGPIE'].forEach((ch, i) => { const w = W[i], h = 178 + R() * 22, y = 122 + R() * 16, a = (R() - 0.5) * 0.10; k.save(); k.translate(x, y); k.rotate(a);
      for (const q of L[ch]) { const P = []; for (let j = 0; j < q.length; j += 2) P.push([q[j] * w + (R() - 0.5) * 7, q[j + 1] * h + (R() - 0.5) * 7]); // the brush: many hairs, and it runs dry
        for (let b = 0; b < 26; b++) { const ox = (R() - 0.5) * 21, oy = (R() - 0.5) * 21; k.strokeStyle = `rgba(232,228,214,${0.22 + 0.4 * R()})`; k.lineWidth = 2 + R() * 4.5; k.setLineDash(R() < 0.45 ? [60 + R() * 220, 3 + R() * 22] : []); k.lineDashOffset = R() * 200; k.beginPath(); P.forEach(([u, v], j) => (j ? k.lineTo(u + ox, v + oy) : k.moveTo(u + ox, v + oy))); k.stroke(); } }
      if (i === 0 || i === 3) { k.setLineDash([]); k.strokeStyle = 'rgba(228,224,210,.75)'; k.lineWidth = 6; k.beginPath(); k.moveTo(w * 0.05, h); k.lineTo(w * 0.05 + 2, h + 38 + 26 * R()); k.stroke(); } // it ran
      k.restore(); x += w + 32; });
    k.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { k.fillStyle = `rgba(0,0,0,${0.3 + 0.6 * R()})`; k.beginPath(); k.ellipse(R() * 1024, 90 + R() * 260, 1 + R() * R() * 13, 1 + R() * R() * 6, R() * 3, 0, 7); k.fill(); } // worn
    k.globalCompositeOperation = 'source-over'; k.setLineDash([]);
    if (crack) { const ox = 655, oy = 170, ray = (x, y, a, l, w) => { k.beginPath(); k.moveTo(x, y); while (l > 0) { const s2 = 14 + R() * 26; a += (R() - 0.5) * 0.5; x += cos(a) * s2; y += sin(a) * s2; l -= s2; k.lineTo(x, y); if (R() < 0.18 && l > 80) ray2.push([x, y, a + (R() < 0.5 ? 0.7 : -0.7), l * 0.45, w * 0.6]); } k.strokeStyle = 'rgba(5,6,8,1)'; k.lineWidth = w * 2.2; k.stroke(); k.strokeStyle = 'rgba(205,215,225,.85)'; k.lineWidth = w * 0.7; k.stroke(); }, ray2 = [];
      for (let i = 0; i < 11; i++) ray(ox, oy, i * 0.571 + R() * 0.4, 260 + R() * 520, 3.4); while (ray2.length) ray(...ray2.pop());
      k.fillStyle = 'rgba(4,5,7,1)'; k.beginPath(); for (let i = 0; i < 9; i++) k.lineTo(ox + cos(i * 0.7) * (16 + R() * 26), oy + sin(i * 0.7) * (14 + R() * 24)); k.fill(); }
    const D = k.getImageData(0, 0, 1024, 440), t = new T.DataTexture(new Uint8Array(D.data), 1024, 440); t.flipY = true; t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.needsUpdate = true;
    const p = new T.PlaneGeometry(0.146, 0.063, 40, 1), q = p.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, 0.0628 - q.getX(i) ** 2 * 1.9); p.computeVertexNormals();
    const o = put(p, new T.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }), gog); o.position.y = 0.004; o.castShadow = false; return o;
  };
  const whole = plate(false), broken = plate(true); broken.visible = false;
  // --- the controller, and her hands round it
  const rc = new T.Group(); rc.position.set(0, 0.815, 0.415); rc.rotation.set(-0.55, Math.PI, 0); g.add(rc); // its top is turned up to her
  const pad = (x, y, z) => { const X = abs(x); let d = rbox(X, y, z, [0, 0, 0], [0.080, 0.021, 0.056], 0.014); d = uni(d, cone(X, y, z, [0.068, -0.006, 0.020], [0.082, -0.016, 0.068], 0.022, 0.019), 0.016); d = uni(d, rbox(X, y, z, [0, 0.002, -0.056], [0.050, 0.014, 0.014], 0.006), 0.008); d = cut(d, hypot(hypot(X - 0.046, z + 0.014) - 0.0, 0) > 0.021 ? 1 : ell(X, y, z, [0.046, 0.026, -0.014], [0.021, 0.013, 0.021]), 0.003); d += 0.0013 * exp(-Math.pow((y - 0.002) / 0.0011, 2)); return d * 0.8; };
  put(sculpt(pad, [-0.115, -0.045, -0.085, 0.115, 0.035, 0.10], 0.0026), m('shell'), rc);
  const stick = []; for (const s of [-1, 1]) { const o = new T.Group(); o.position.set(s * 0.046, 0.016, -0.014); rc.add(o); const a = put(new T.CylinderGeometry(0.0022, 0.0022, 0.022, 10), m('pin'), o); a.position.y = 0.011; const b = put(new T.CylinderGeometry(0.0052, 0.0044, 0.007, 14), m('pin'), o); b.position.y = 0.024; stick.push(o); for (const k of [0, 1]) { const c = put(new T.CylinderGeometry(0.0021, 0.0028, 0.016, 8), m('pin'), rc); c.position.set(s * (0.060 - k * 0.017), 0.026, -0.050); c.rotation.x = -0.4 + 0.5 * k; } }
  { const o = put(new T.CylinderGeometry(0.0055, 0.0055, 0.085, 12), m('rubber'), rc); o.position.set(0.012, 0.020, -0.105); o.rotation.x = 1.15; const q = new T.Mesh(new T.PlaneGeometry(0.040, 0.020), new T.MeshBasicMaterial({ color: new T.Color(0.10, 0.22, 0.34) })); q.position.set(0, 0.0215, 0.030); q.rotation.x = -Math.PI / 2; rc.add(q); }
  // a glove on each side: the fingers go under, the thumb lies on the stick. In the space of the controller
  const hand = (x, y, z) => { const X = abs(x), s = x < 0 ? 1 : 0; let d = cone(X, y, z, [0.118, -0.010, 0.070], [0.103, -0.006, 0.022], 0.031, 0.031); d = uni(d, cone(X, y, z, [0.135, 0.004, 0.105], [0.118, -0.008, 0.070], 0.036, 0.031), 0.02);
    for (let i = 0; i < 4; i++) { const Z = 0.046 - i * 0.0215, l = [0.86, 1, 1.04, 0.92][i]; const a = [0.113, -0.018, Z + 0.004], b = [0.094, -0.036, Z - 0.002], c = [0.094 - 0.034 * l, -0.036, Z - 0.004 - 0.002 * s]; d = uni(d, uni(cone(X, y, z, a, b, 0.0125, 0.0112), cone(X, y, z, b, c, 0.0112, 0.0095), 0.004), 0.0055); }
    const t = uni(cone(X, y, z, [0.112, 0.006, 0.040], [0.086, 0.026, 0.012], 0.0165, 0.0125), cone(X, y, z, [0.086, 0.026, 0.012], [0.050, 0.047, -0.012], 0.0125, 0.0105), 0.006); d = uni(d, t, 0.010);
    d -= 0.0032 * (folds(x * 26, y * 40, z * 30) - 0.45); d += 0.0012 * exp(-Math.pow(along(X, y, z, [0.112, 0.006, 0.040], [0.050, 0.047, -0.012]) - 0.55, 2) * 4000); const cuff = cone(X, y, z, [0.140, 0.006, 0.118], [0.133, 0.003, 0.100], 0.042, 0.040); d = uni(d, cuff, 0.006); return d * 0.8; };
  put(sculpt(hand, [-0.20, -0.07, -0.06, 0.20, 0.08, 0.17], 0.0028), m('glove'), rc);
  // a cable from the goggles down under the jacket
  { const c = new T.CatmullRomCurve3([[-0.088, cy + 0.03, cz + 0.085], [-0.120, cy - 0.01, cz + 0.05], [-0.128, 0.05, 0.075], [-0.10, -0.04, 0.115], [-0.05, -0.12, 0.10]].map((p) => new T.Vector3(...p))); put(new T.TubeGeometry(c, 40, 0.0032, 8), m('rubber'), head); }
  let last = [0, 0];
  return { g, head, goggles: gog, controller: rc, cracked(on) { whole.visible = !on; broken.visible = !!on; glow.visible = !on; },
    // she breathes, her head follows what she sees, her thumbs work. up: 0 to 1, she lifts her head
    pose(t, up = 0) { const b = sin(t * 1.9); g.scale.set(1 + 0.002 * b, 1 + 0.0015 * b, 1 + 0.004 * b); head.rotation.set(0.10 - 0.42 * up + 0.02 * n3(t * 0.7, 1, 1) + 0.004 * b, 0.05 * n3(t * 0.5, 5, 1) * (1 - up), 0.04 * n3(t * 0.6, 9, 1) * (1 - up)); stick.forEach((o, i) => o.rotation.set(0.35 * n3(t * 2.6, i * 7, 3), 0, 0.35 * n3(t * 3.1, i * 9, 8))); last = [t, up]; } };
}
