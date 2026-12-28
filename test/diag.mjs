import { FRAMES } from '../src/quad.js';
import { trial } from './bounce.mjs';
const base = JSON.parse(JSON.stringify(FRAMES.five.pid.p));
const show = (n, g) => {
  FRAMES.five.pid.p = g;
  const o = [
    [0.25, 0.25, 0.08],
    [0.5, 0.15, 0.06],
    [1, 0.2, 0.05],
  ].map((a) => {
    const r = trial('five', 'p', ...a, 0.24);
    return `${r.pk.toFixed(0)}/${r.end.toFixed(0)} (${((100 * r.back) / r.pk).toFixed(0)}%)`;
  });
  console.log(n.padEnd(22), o.join('  '));
};
show('nå', base);
show('uten FF', [68, 60, 50, 0]);
show('uten I', [68, 0, 50, 95]);
show('uten FF og I', [68, 0, 50, 0]);
show('D x2', [68, 60, 100, 95]);
show('P halv', [34, 60, 50, 95]);
show('P halv uten FF', [34, 60, 50, 0]);
show('P30 D50 F0 I20', [30, 20, 50, 0]);
FRAMES.five.pid.p = base;
const r = trial('five', 'p', 0.5, 0.15, 0.06, 0.24);
console.log(
  r.tr
    .filter((_, i) => i > 22 && i < 62)
    .map((a) => a.slice(0, 2).join(':'))
    .join(' '),
);
