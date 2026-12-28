// Punch and steadiness for every frame, before and after the stronger motors. Run: node punch.mjs (add "json" for raw numbers).
import { Quad, FRAMES, DEG } from '../src/quad.js';
const env = { wind: [0, 0, 0], turb: 0, ground: null, groundY: -999 },
  dt = 1 / 4000,
  F = 66, // sticks arrive in 60 Hz steps
  cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  N = { r: 0, p: 0, y: 0, t: 0, mode: 'acro' };
// Numbers from version 2, measured by this same file before the change.
const OLD = {
  five: { hover: 19.48, twr: 9.23, gram: 1568.71, amps: 155.3, rpm: 28236.24, spool: 73, v1: 134.35, h1: 22.61, to80: 0.56, top: 156.42, turn: 0.04, tip: 0.28, calm: 0.39, calmFull: 0.29, calmFast: 0.28, dive: 8.43, mixed: 4.48 },
  strike: { hover: 25.31, twr: 6.4, gram: 1568.11, amps: 155.08, rpm: 28230.9, spool: 67.25, v1: 109.58, h1: 17.07, to80: 0.74, top: 152.77, turn: 0.02, tip: 0.29, calm: 0.43, calmFull: 0.27, calmFast: 0.27, dive: 4.69, mixed: 4.09 },
  seven: { hover: 36.2, twr: 3.75, gram: 2110.14, amps: 162.27, rpm: 21074.31, spool: 102.75, v1: 67.5, h1: 8.87, to80: 2.5, top: 140.69, turn: 0.04, tip: 0.17, calm: 0.46, calmFull: 0.23, calmFast: 1.8, dive: 8.86, mixed: 6.22 },
};
const mk = (id, y = 300) => {
  const q = new Quad(id);
  q.reset(0, y, 0, 0);
  q.armed = true;
  return q;
};
const run = (q, s, rc, cb) => {
  let r = null;
  for (let i = 0, n = Math.round(s * 4000); i < n; i++) {
    if (i % F === 0 || !r) r = typeof rc === 'function' ? rc(i * dt, q) : rc;
    q.step(dt, r, env);
    if (cb && cb(i * dt, q)) return i * dt;
  }
  return s;
};
const pitch = (q) => {
  const f = q.rotate(0, 0, -1, []);
  return -Math.asin(cl(f[1], -1, 1)) / DEG;
};
const tilt = (q) => Math.acos(cl(q.rotate(0, 1, 0, [])[1], -1, 1)) / DEG;
const yaw = (q) => {
  const f = q.rotate(0, 0, -1, []);
  return Math.atan2(-f[0], -f[2]) / DEG;
};
const lean = (a, t) => (_, q) => ({ ...N, t, p: cl((a - pitch(q)) * 0.03, -1, 1) }); // acro, pilot holds a pitch angle
const om = (q) => (q.om[0] + q.om[1] + q.om[2] + q.om[3]) / 4;
const rms = (q, s, rc) => {
  let a = 0,
    n = 0;
  run(q, s, rc, (_, q) => {
    a += q.w[0] ** 2 + q.w[1] ** 2 + q.w[2] ** 2;
    n++;
  });
  return Math.sqrt(a / n) / DEG;
};
export function hover(id) {
  let lo = 0,
    hi = 1;
  for (let k = 0; k < 14; k++) {
    const t = (lo + hi) / 2,
      q = mk(id);
    run(q, 0.6, { ...N, t });
    const v0 = q.v[1];
    run(q, 0.05, { ...N, t });
    q.v[1] > v0 ? (hi = t) : (lo = t);
  }
  return hi;
}
export function measure(id) {
  const H = hover(id),
    h = { ...N, t: H },
    full = { ...N, t: 1 },
    o = { hover: H * 100 };
  // static bench
  let q = mk(id);
  run(q, 0.5, full, (_, q) => {
    q.v[0] = q.v[1] = q.v[2] = 0;
  });
  o.twr = (4 * q.f.kT * om(q) ** 2) / q.f.mass / 9.81;
  o.gram = (q.f.kT * om(q) ** 2 * 1000) / 9.81;
  o.amps = q.amps;
  o.rpm = om(q) * 9.549;
  const top = om(q);
  // full throttle from hover
  q = mk(id);
  run(q, 0.6, h);
  let y0 = q.p[1],
    v0 = q.v[1];
  o.spool = run(q, 0.5, full, (_, q) => om(q) > 0.9 * top) * 1000;
  q = mk(id);
  run(q, 0.6, h);
  run(q, 1, full);
  o.v1 = (q.v[1] - v0) * 3.6;
  o.h1 = q.p[1] - y0;
  // forwards, 60 degrees nose down and full throttle
  q = mk(id);
  run(q, 0.6, h);
  o.to80 = run(q, 5, lean(60, 1), (_, q) => Math.hypot(q.v[0], q.v[2]) > 80 / 3.6);
  o.top = 0;
  for (let a = 60; a < 88; a += 2) {
    q = mk(id);
    run(q, 9, lean(a, 1));
    if (q.v[1] > -1) o.top = Math.max(o.top, Math.hypot(q.v[0], q.v[2]) * 3.6);
  }
  // full throttle for a second and back: does it tip or turn?
  q = mk(id);
  run(q, 0.8, h);
  y0 = yaw(q);
  o.tip = o.turn = 0;
  run(
    q,
    2.2,
    (t) => (t < 1 ? full : h),
    (_, q) => {
      o.tip = Math.max(o.tip, tilt(q));
      o.turn = Math.max(o.turn, Math.abs(yaw(q) - y0));
    },
  );
  // steadiness, deg/s rms with the sticks centred
  q = mk(id);
  run(q, 1, h);
  o.calm = rms(q, 1, h);
  q = mk(id);
  run(q, 1, full);
  o.calmFull = rms(q, 1.5, full);
  q = mk(id, 900);
  run(q, 3, lean(68, 0.8));
  o.calmFast = rms(q, 1.5, { ...N, t: 0.8 });
  // dive with the throttle chopped and opened again
  q = mk(id, 900);
  run(q, 1.2, lean(70, H));
  let pk = 0,
    p0 = pitch(q);
  run(
    q,
    2.4,
    (t) => ({ ...N, t: (t / 0.4) & 1 ? 0.8 : 0 }),
    (_, q) => {
      pk = Math.max(pk, Math.abs(pitch(q) - p0));
    },
  );
  o.dive = pk;
  // mixed flying: 30 s laps with 22 s cruise at about 30 degrees, a stop and a two second punch, down to 15 % charge
  q = mk(id);
  const vy = (q, w) => cl(H / Math.max(0.5, q.rotate(0, 1, 0, [])[1]) + (w - q.v[1]) * 0.05, 0, 1);
  run(q, 120, (t, q) => {
    const k = t % 30,
      a = { ...N, mode: 'angle' };
    return k < 22
      ? { ...a, p: 0.52, t: vy(q, cl((300 - q.p[1]) * 0.3, -5, 5)) }
      : { ...a, t: k < 28 ? vy(q, 0) : 1 };
  });
  o.mixed = (2 * 0.85 * q.f.capacity) / q.used;
  return o;
}
if (process.argv[1]?.endsWith('punch.mjs')) {
  const ids = Object.keys(FRAMES),
    now = Object.fromEntries(ids.map((id) => [id, measure(id)]));
  if (process.argv[2] === 'json') console.log(JSON.stringify(now, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
  else
    for (const id of ids) {
      console.log('\n' + FRAMES[id].name.padEnd(34) + 'før'.padStart(8) + 'nå'.padStart(8));
      for (const [k, n, d] of [
        ['twr', 'skyvkraft / vekt', 1],
        ['gram', 'skyvkraft per motor, gram', 0],
        ['amps', 'strøm på full gass, A', 0],
        ['rpm', 'turtall på full gass', 0],
        ['hover', 'hover-gass, %', 1],
        ['spool', 'hover til 90 % turtall, ms', 0],
        ['v1', 'full gass 1 s: fart opp, km/t', 0],
        ['h1', 'full gass 1 s: høyde, m', 1],
        ['to80', '0 til 80 km/t fremover, s', 2],
        ['top', 'toppfart vannrett, km/t', 0],
        ['mixed', 'blandet flyging, min', 1],
        ['tip', 'tipper ved full gass, grader', 1],
        ['turn', 'dreier ved full gass, grader', 1],
        ['calm', 'ro i hover, grader/s', 2],
        ['calmFull', 'ro på full gass, grader/s', 2],
        ['calmFast', 'ro i høy fart, grader/s', 2],
        ['dive', 'utslag i stup med gasskutt, grader', 1],
      ])
        console.log(n.padEnd(34) + (OLD[id] ? OLD[id][k].toFixed(d) : '-').padStart(8) + now[id][k].toFixed(d).padStart(8));
    }
}
