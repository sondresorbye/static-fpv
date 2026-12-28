import { FRAMES, DEFAULT_RATES, rateCurve } from '../src/quad.js';
import { trial } from './bounce.mjs';
const run = (id, ax, thr) =>
  [
    [0.25, 0.25, 0.08],
    [0.5, 0.2, 0.07],
    [1, 0.25, 0.07],
  ]
    .map((a) => {
      const r = trial(id, ax, ...a, thr),
        t = rateCurve('actual', DEFAULT_RATES[id][{ p: 'pitch', r: 'roll' }[ax]], a[0]);
      const m = Math.max(...r.tr.map((x) => +x[1]));
      return ((m / t - 1) * 100).toFixed(0) + '%/' + ((100 * r.back) / r.pk).toFixed(1);
    })
    .join('  ');
for (const [id, thr] of [
  ['five', 0.2],
  ['strike', 0.22],
  ['seven', 0.3],
  ['bomber', 0.23],
])
  for (const ax of ['p', 'r']) {
    const k = FRAMES[id].pid,
      o = k[ax];
    for (const g of [
      o,
      [o[0], o[1] * 0.5, o[2], o[3]],
      [o[0], o[1] * 0.5, o[2], o[3] * 0.5],
      [o[0], o[1] * 0.4, o[2] * 1.4, o[3] * 0.6],
      [o[0] * 1.3, o[1] * 0.4, o[2] * 1.4, o[3] * 0.5],
      [o[0] * 0.8, o[1] * 0.4, o[2], o[3] * 0.4],
    ]) {
      k[ax] = g.map(Math.round);
      console.log(id, ax, k[ax].join('/').padEnd(16), 'fart over mål/tilbakeslag:', run(id, ax, thr));
    }
    k[ax] = o;
  }
