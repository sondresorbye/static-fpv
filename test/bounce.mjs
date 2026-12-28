import { Quad, DEG } from '../src/quad.js';
const env = { wind: [0, 0, 0], turb: 0, ground: null, groundY: -999 },
  dt = 1 / 4000,
  F = 66; // sticks arrive in 60 Hz steps, as in the browser
export function trial(id, ax, amp, hold, ramp, thr) {
  const q = new Quad(id);
  q.reset(0, 100, 0, 0);
  q.armed = true;
  const wi = { r: 2, p: 0, y: 1 }[ax];
  const T0 = 0.5,
    T1 = T0 + ramp + hold,
    T2 = T1 + ramp;
  let rc = { r: 0, p: 0, y: 0, t: thr, mode: 'acro' },
    ang = 0,
    pk = 0,
    after = 0,
    minR = 0,
    spA = 0;
  const tr = [];
  const N = (T2 + 0.8) * 4000;
  for (let i = 0; i < N; i++) {
    const t = i * dt;
    if (i % F === 0) {
      const s = t < T0 ? 0 : t < T0 + ramp ? (t - T0) / ramp : t < T1 ? 1 : t < T2 ? 1 - (t - T1) / ramp : 0;
      rc = { ...rc, [ax]: amp * s };
    }
    q.step(dt, rc, env);
    const w = -q.w[wi] / DEG;
    ang += w * dt;
    if (ang > pk) pk = ang;
    if (t > T2 - 0.02) minR = Math.min(minR, w);
    if (i % 80 === 0) tr.push([t.toFixed(2), w.toFixed(0), ang.toFixed(1)]);
  }
  return { pk, end: ang, back: pk - ang, minR, tr };
}
if (process.argv[1].endsWith('bounce.mjs')) {
  for (const [id, thr] of [
    ['five', 0.2],
    ['strike', 0.22],
    ['seven', 0.3],
    ['bomber', 0.23],
  ])
    for (const ax of ['p', 'r', 'y'])
      for (const [amp, hold, ramp] of [
        [0.25, 0.25, 0.08],
        [0.5, 0.15, 0.06],
        [1, 0.2, 0.05],
      ]) {
        const r = trial(id, ax, amp, hold, ramp, thr);
        console.log(
          id,
          ax,
          amp,
          'topp',
          r.pk.toFixed(1),
          'slutt',
          r.end.toFixed(1),
          'TILBAKE',
          r.back.toFixed(1) + '°',
          ((100 * r.back) / r.pk).toFixed(0) + '%',
          'baklengs',
          r.minR.toFixed(0) + '°/s',
        );
      }
}
