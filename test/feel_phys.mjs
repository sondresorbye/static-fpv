// Does it fly like a real drone, or float? Prints: before the stronger motors / with them / today / real drones.
// The real figures are rules of thumb for such drones, not a log from one of them.
// "luft 1" is the plain physical model, "nå" is the game, with the extra air resistance everybody has (AIR in quad.js).
// node feel_phys.mjs [frame ...]. "json" prints raw numbers. Exit code 1 if something is outside its bounds, see judge(). QUAD=/path/quad.js measures another version with the same pilot.
import path from 'path';
const { Quad, FRAMES, DEG, AIR = 1 } = await import(process.env.QUAD ? path.resolve(process.env.QUAD) : '../src/quad.js');
const env = { wind: [0, 0, 0], turb: 0, ground: null, groundY: -999 },
  dt = 1 / 4000,
  cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  N = { r: 0, p: 0, y: 0, t: 0, mode: 'acro' };
let air; // factor on all air resistance, AIR in quad.js if nothing else is said
const mk = (id, v = 0) => {
  const q = new Quad(id);
  if (air) q.drag = air;
  q.reset(0, 3000, 0, 0);
  q.v = [0, 0, -v];
  q.armed = true;
  return q;
};
const pitch = (q) => -Math.asin(cl(q.rotate(0, 0, -1, [])[1], -1, 1)) / DEG,
  up = (q) => q.rotate(0, 1, 0, [])[1],
  fwd = (q) => -q.v[2],
  tot = (q) => q.om.reduce((s, o) => s + o * o, 0) * q.f.kT;
// A pilot in acro, sticks 60 times a second. a: nose-down angle, t: throttle, or null to hold the height.
function fly(q, s, a, t, cb) {
  let rc = null;
  q.int ??= q.H;
  for (let i = 0, n = Math.round(s * 4000); i < n; i++) {
    if (i % 66 === 0) {
      const A = typeof a === 'function' ? a(q) : a;
      let T = t;
      if (t === null) {
        const e = -q.v[1];
        q.int = cl(q.int + e * 0.0012, 0, 1);
        T = cl(q.int / Math.max(0.45, Math.abs(up(q))) ** 0.7 + e * 0.07, 0, 1);
      }
      rc = { ...N, t: T, p: cl((A - pitch(q)) * 0.03, -1, 1) };
    }
    q.step(dt, rc, env);
    if (cb && cb((i + 1) * dt, q)) return (i + 1) * dt;
  }
  return s;
}
export function hover(id) {
  let lo = 0,
    hi = 1;
  for (let k = 0; k < 14; k++) {
    const t = (lo + hi) / 2,
      q = mk(id);
    q.H = t;
    fly(q, 0.8, 0, t);
    const v0 = q.v[1];
    fly(q, 0.05, 0, t);
    q.v[1] > v0 ? (hi = t) : (lo = t);
  }
  return hi;
}
export function measure(id, k) {
  air = k;
  const H = hover(id),
    o = { hover: H * 100 },
    start = (v = 0) => Object.assign(mk(id, v), { H });
  let q = start();
  fly(q, 0.5, 0, 1, (_, q) => void (q.v = [0, 0, 0]));
  o.twr = tot(q) / q.f.mass / 9.81;
  // cruise with the height held
  for (const a of [30, 45, 60]) {
    q = start(20);
    fly(q, 9, a, null);
    o['c' + a] = fwd(q) * 3.6;
  }
  const at80 = () => {
    const q = start(22.2);
    let a = 40;
    fly(q, 5, (q) => (a = cl(a + (22.22 - fwd(q)) * 0.06, 0, 80)), null);
    o.a80 = pitch(q);
    return q;
  };
  // levels out and holds the height
  q = at80();
  const z = q.p[2],
    v0 = fwd(q);
  o.half = 0;
  fly(q, 5, 0, null, (t, q) => {
    if (!o.half && fwd(q) < v0 / 2) {
      o.half = t;
      o.halfD = z - q.p[2];
    }
    if (!o.left3 && t >= 2.9999) o.left3 = fwd(q) * 3.6;
  });
  o.half ||= 9;
  // full brake, 45 degrees backwards, height held
  q = at80();
  const z2 = q.p[2];
  o.brake = fly(q, 6, -45, null, (_, q) => fwd(q) < 0.5);
  o.brakeD = z2 - q.p[2];
  // sideways and up: speed lost in one second
  q = start();
  fly(q, 0.8, 0, null);
  q.v = [10, 0, 0];
  fly(q, 1, 0, null);
  o.side = q.v[0] * 3.6;
  q = start();
  fly(q, 0.8, 0, H);
  q.v = [0, 10, 0];
  fly(q, 1, 0, H);
  o.up1 = q.v[1] * 3.6;
  // throttle cut from hover
  q = start();
  fly(q, 1, 0, H);
  q.v = [0, 0, 0];
  const y = q.p[1];
  fly(q, 6, 0, 0, (t, q) => {
    const at = (s) => Math.abs(t - s) < 1.1e-4;
    if (at(0.1)) o.v01 = -q.v[1];
    if (at(0.5)) ((o.g05 = -q.v[1] / 0.5 / 9.81), (o.d05 = y - q.p[1]));
    if (at(1.8)) o.v18 = -q.v[1];
  });
  o.term = -q.v[1] * 3.6;
  // throttle cut at 80 km/h without touching the angle
  q = at80();
  const a0 = pitch(q);
  let vy = q.v[1];
  fly(q, 0.5, a0, 0);
  o.g80 = (vy - q.v[1]) / 0.5 / 9.81;
  // lift left with the stick at zero, share of the weight, level drone moving forwards or falling
  for (const [k, v] of [['i0', [0, 0]], ['i10', [10, 0]], ['i20', [20, 0]], ['i30', [30, 0]], ['s10', [0, -10]], ['s20', [0, -20]]]) {
    q = start();
    q.q = [1, 0, 0, 0];
    fly(q, 0.6, 0, 0, (_, q) => void (q.v = [0, v[1], -v[0]]));
    q.v = [0, v[1], -v[0]];
    let s = 0;
    for (let i = 0; i < 800; i++) {
      const b = q.v[1];
      q.step(dt, N, env);
      s += (q.v[1] - b) / dt / 9.81 + 1;
      q.v = [0, v[1], -v[0]];
      q.q = [1, 0, 0, 0];
      q.w = [0, 0, 0];
    }
    o[k] = (s / 800) * 100;
  }
  // full throttle one second from hover
  q = start();
  fly(q, 0.8, 0, H);
  const u = q.v[1];
  fly(q, 1, 0, 1);
  o.punch = (q.v[1] - u) * 3.6;
  return o;
}
// Measured with this file on version 2 (53263b0) and on the version he called floaty (4be8b57).
const OLD = {
  five: {hover: 19.43, twr: 9.23, c30: 61.75, c45: 82.34, c60: 107.97, a80: 43.55, half: 2.55, halfD: 40.54, left3: 36.04, brake: 1.86, brakeD: 20.16, side: 28.51, up1: 20.21, v01: 0.63, g05: 0.85, d05: 0.99, v18: 13.68, term: 80.53, g80: 0.99, i0: 7.79, i10: 10.05, i20: 10.5, i30: 10.82, s10: 26.86, s20: 78.98, punch: 134.38},
  strike: {hover: 25.33, twr: 6.41, c30: 70.93, c45: 94.63, c60: 124.28, a80: 33.08, half: 3.19, left3: 39.26, halfD: 47.85, brake: 1.82, brakeD: 18.98, side: 29.62, up1: 22.45, v01: 0.65, g05: 0.88, d05: 1.02, v18: 14.44, term: 91.98, g80: 0.96, i0: 5.67, i10: 7.47, i20: 7.6, i30: 7.91, s10: 20.3, s20: 60.4, punch: 109.51},
  seven: {hover: 36.12, twr: 3.74, c30: 78.87, c45: 106.1, c60: 140.6, a80: -22.97, half: 2.9, halfD: 43.72, left3: 34.45, brake: 0.95, brakeD: 11.74, side: 30.19, up1: 24.61, v01: 0.52, g05: 0.85, d05: 0.95, v18: 14.9, term: 104.86, g80: 0.4, i0: 4.4, i10: 5.81, i20: 5.79, i30: 5.76, s10: 15.36, s20: 45.24, punch: 67.46},
},
  FLOATY = {
  five: {hover: 16.35, twr: 11.75, c30: 61.92, c45: 82.51, c60: 108.18, a80: 41.96, half: 2.64, halfD: 42.89, left3: 37.28, brake: 1.94, brakeD: 21.7, side: 28.6, up1: 20.23, v01: 0.68, g05: 0.85, d05: 1, v18: 13.36, term: 79.15, g80: 1.02, i0: 10.24, i10: 13.19, i20: 13.47, i30: 13.63, s10: 29.48, s20: 81.85, punch: 159.68},
  strike: {hover: 18.24, twr: 10.19, c30: 67.29, c45: 89.54, c60: 117.4, a80: 35.75, half: 3.01, left3: 39.76, halfD: 47.72, brake: 1.95, brakeD: 21.5, side: 29.33, up1: 21.2, v01: 0.7, g05: 0.86, d05: 1.01, v18: 13.72, term: 84.57, g80: 0.98, i0: 9.41, i10: 12.15, i20: 12.12, i30: 12.46, s10: 26.42, s20: 72.34, punch: 152.71},
  seven: {hover: 26.17, twr: 6.31, c30: 76.63, c45: 102.35, c60: 134.53, a80: 24.62, half: 3.72, left3: 42.57, halfD: 55.85, brake: 1.92, brakeD: 20.75, side: 30.24, up1: 23.24, v01: 0.6, g05: 0.86, d05: 0.98, v18: 14.42, term: 97.95, g80: 0.9, i0: 7.32, i10: 9.21, i20: 9.36, i30: 9.08, s10: 19.9, s20: 53.24, punch: 111.68},
  bomber: {hover: 23.13, twr: 7.91, c30: 72.08, c45: 96.18, c60: 126.36, a80: 31, half: 3.31, left3: 40.28, halfD: 50.08, brake: 1.87, brakeD: 19.83, side: 29.79, up1: 22.51, v01: 0.63, g05: 0.86, d05: 1, v18: 14.24, term: 92.15, g80: 0.94, i0: 7, i10: 9.15, i20: 9.22, i30: 9.33, s10: 21.67, s20: 60.49, punch: 131.61},
};
const ROWS = [
  ['twr', 'skyvkraft / vekt', 1, '8 til 11', '4 til 6'],
  ['hover', 'hover, gass til motorene %', 1, '20 til 28', '30 til 38'],
  ['c30', '30 grader, høyden holdt, km/t', 0, '55 til 70', '65 til 85'],
  ['c45', '45 grader, km/t', 0, '80 til 100', '95 til 125'],
  ['c60', '60 grader, km/t', 0, '110 til 130', '130 til 155'],
  ['a80', 'vinkel som holder 80 km/t', 0, '38 til 45', '28 til 38'],
  ['half', 'rettet opp fra 80: halv fart, s', 2, '1,3 til 1,8', '1,7 til 2,5'],
  ['halfD', '  meter til halv fart', 0, '20 til 30', '27 til 42'],
  ['left3', '  fart igjen etter 3 s, km/t', 0, '15 til 25', '25 til 35'],
  ['brake', 'brems 45 grader fra 80 til 0, s', 2, '1,5 til 2', '1,7 til 2,3'],
  ['brakeD', '  meter', 0, '17 til 25', '20 til 28'],
  ['side', 'sidelengs 36 km/t, etter 1 s', 0, '20 til 26', '23 til 29'],
  ['up1', 'opp 36 km/t, hovergass, etter 1 s', 0, '', ''],
  ['v01', 'gasskutt fra hover: fall etter 0,1 s, m/s', 2, '0,5 til 0,9', '0,4 til 0,8'],
  ['g05', '  snitt første 0,5 s, g', 2, '0,85 til 0,95', '0,8 til 0,95'],
  ['d05', '  fall på 0,5 s, m', 2, '1,0 til 1,15', '0,9 til 1,1'],
  ['v18', '  fart etter 1,8 s, m/s', 1, 'ca 15', 'ca 15'],
  ['term', '  endefart, flat, km/t', 0, '80 til 100', '90 til 120'],
  ['g80', 'gasskutt i 80 km/t: snitt 0,5 s, g', 2, '0,8 til 0,95', '0,8 til 0,95'],
  ['i0', 'løft på null gass, % av vekt: stille', 1, '3 til 8', '3 til 8'],
  ['i10', '  10 m/s', 1, '', ''],
  ['i20', '  20 m/s', 1, '', ''],
  ['i30', '  30 m/s', 1, '', ''],
  ['s10', '  synker 10 m/s (luftmotstand med)', 1, '', ''],
  ['s20', '  synker 20 m/s', 1, '', ''],
  ['punch', 'full gass 1 s fra hover, km/t', 0, '110 til 145', '70 til 100'],
];
// Bounds. The typical figures are rules of thumb, so the plain model (factor 1) may be 20 % outside them, as it was when it was
// tuned. The game has AIR times the drag, because the owner likes that feel, so it needs more lean for the same speed: cruise may be
// down to 30 % below the typical figure and the angle at 80 km/h up to 32 % above it. Everything else keeps the same bounds, and
// after levelling out it must never keep its speed longer than the typical figure, without any slack: it must not float.
const SLOW = { c30: 0.7, c45: 0.7, c60: 0.7 };
export function judge(id, o, game) {
  const big = FRAMES[id].propD > 0.15,
    bad = [];
  for (const [k, , , r5, r7] of ROWS) {
    if (id === 'bomber' && /twr|punch/.test(k)) continue; // lighter than the 7" the figures are for
    const m = (big ? r7 : r5).replaceAll(',', '.').match(/^([\d.]+) til ([\d.]+)$/);
    if (!m) continue;
    const lo = m[1] * ((game && SLOW[k]) || 0.8),
      hi = m[2] * (!game ? 1.2 : k === 'a80' ? 1.32 : k === 'half' ? 1 : 1.2);
    if (!(o[k] >= lo && o[k] <= hi)) bad.push(`${k} ${o[k].toFixed(2)}, skal være ${lo.toFixed(2)} til ${hi.toFixed(2)}`);
  }
  return bad;
}
if (process.argv[1]?.endsWith('feel_phys.mjs')) {
  const a = process.argv.slice(2),
    ids = a.filter((x) => FRAMES[x]),
    all = (k) => Object.fromEntries((ids.length ? ids : Object.keys(FRAMES)).map((id) => [id, measure(id, k)])),
    now = all(AIR);
  let bad = 0;
  if (a.includes('json')) console.log(JSON.stringify(now, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
  else {
    const one = all(1);
    for (const id in now) {
      const big = FRAMES[id].propD > 0.15;
      console.log('\n' + FRAMES[id].name.padEnd(44) + ['før trøkk', 'svevende', 'luft 1', 'nå'].map((t) => t.padStart(10)).join('') + '   ekte');
      for (const [k, n, d, r5, r7] of ROWS)
        console.log(n.padEnd(44) + [OLD, FLOATY, one, now].map((T) => (T[id] ? T[id][k].toFixed(d) : '-').padStart(10)).join('') + '   ' + (big ? r7 : r5));
      for (const [t, T, g] of [['luft 1', one, 0], ['nå', now, 1]]) {
        const l = judge(id, T[id], g);
        bad += l.length;
        console.log((l.length ? 'FEIL ' : 'OK   ') + t + ' innenfor grensene', l.join('. '));
      }
    }
  }
  process.exitCode = bad ? 1 : 0;
}
