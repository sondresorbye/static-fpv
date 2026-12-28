import { FRAMES, Quad, DEG, DEFAULT_RATES } from '../src/quad.js';
import { trial } from './bounce.mjs';
const env = { wind: [0, 0, 0], turb: 0, ground: null, groundY: -999 },
  dt = 1 / 4000;
const noise = (id, thr) => {
  const q = new Quad(id);
  q.reset(0, 100, 0, 0);
  q.armed = true;
  let a = 0,
    n = 0;
  for (let i = 0; i < 6000; i++) {
    if (i === 2000) ((q.w[0] += 1.5), (q.w[2] += 1.5));
    q.step(dt, { r: 0, p: 0, y: 0, t: thr, mode: 'acro' }, env);
    if (i > 3000) {
      a += q.w[0] ** 2 + q.w[2] ** 2;
      n++;
    }
  }
  return Math.sqrt(a / n) / DEG;
};
const lag = (id, ax, thr) => {
  const q = new Quad(id);
  q.reset(0, 100, 0, 0);
  q.armed = true;
  const wi = { r: 2, p: 0, y: 1 }[ax],
    R = DEFAULT_RATES[id][{ r: 'roll', p: 'pitch', y: 'yaw' }[ax]],
    tg = 0.5 * R[0] + (R[1] - R[0]) * 0.25;
  for (let i = 0; i < 4000; i++) {
    q.step(dt, { r: 0, p: 0, y: 0, t: thr, mode: 'acro', [ax]: i > 800 ? 0.5 : 0 }, env);
    if (i > 800 && -q.w[wi] / DEG > 0.85 * tg) return (i - 800) / 4;
  }
  return 400;
};
for (const [id, thr] of [
  ['five', 0.2],
  ['strike', 0.22],
  ['seven', 0.3],
])
  for (const ax of ['p', 'r', 'y']) {
    let b = null;
    const k = ax,
      o = FRAMES[id].pid[k];
    for (const P of id !== 'seven' ? [35, 45, 55, 70, 90] : [60, 80, 105, 135, 170])
      for (const I of [30, 60, 90])
        for (const D of ax === 'y' ? [0] : id !== 'seven' ? [25, 35, 50, 70] : [60, 90, 130, 170])
          for (const Ff of [0, 60, 120, 200, 300]) {
            FRAMES[id].pid[k] = [P, I, D, Ff];
            let s = 0,
              w = 0;
            for (const a of [
              [0.25, 0.25, 0.08],
              [0.5, 0.15, 0.06],
              [1, 0.2, 0.05],
            ]) {
              const r = trial(id, ax, ...a, thr),
                q = (r.back / r.pk) * 100;
              w = Math.max(w, q);
              s += q * q * 1.2;
            }
            const L = lag(id, ax, thr);
            s += L * 1.6;
            if (ax !== 'y') s += noise(id, thr) * 14;
            if (!b || s < b.s) b = { s, g: [P, I, D, Ff], w, L };
          }
    FRAMES[id].pid[k] = b.g;
    console.log(id, ax, b.g.join('/'), 'verste tilbakeslag', b.w.toFixed(1) + '%', '85% etter', b.L.toFixed(0) + ' ms');
  }
for (const [id, thr] of [
  ['five', 0.2],
  ['strike', 0.22],
  ['seven', 0.3],
])
  console.log(id, 'ro etter dytt', noise(id, thr).toFixed(2));
