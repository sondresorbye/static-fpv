// The grenade drone: thrust to weight, hover and stick response with 4, 2 and 0 grenades. The same limits as the other frames.
import { Quad, FRAMES, DEFAULT_RATES, rateCurve } from '../src/quad.js';
import { trial } from './bounce.mjs';
import { measure, hover } from './punch.mjs';
const B = FRAMES.bomber,
  L = B.load;
let bad = 0;
const ok = (s, c, x) => {
  if (!c) bad++;
  console.log((c ? 'OK   ' : 'FEIL ') + s.padEnd(46), x);
};
for (const n of [4, 2, 0]) {
  const id = 'b' + n; // a fixed frame with the mass of n grenades
  FRAMES[id] = { ...B, load: undefined, mass: B.mass + n * L.mass, inertia: B.inertia.map((v, i) => v + n * L.inertia[i]) };
  DEFAULT_RATES[id] = DEFAULT_RATES.bomber;
  const m = measure(id),
    h = hover(id);
  console.log(`\n${n} granater, ${FRAMES[id].mass.toFixed(2)} kg`);
  console.log('     ' + ['twr', 'hover', 'amps', 'v1', 'to80', 'top', 'mixed', 'tip', 'turn', 'calm', 'calmFull', 'calmFast', 'dive'].map((k) => k + ' ' + m[k].toFixed(2)).join('  '));
  ok('skyvkraft / vekt', n === 4 ? m.twr > 7 && m.twr < 8.2 : m.twr > 7, m.twr.toFixed(2));
  let back = 0,
    over = 0;
  for (const ax of ['p', 'r', 'y'])
    for (const a of [
      [0.25, 0.25, 0.08],
      [0.5, 0.2, 0.07],
      [1, 0.25, 0.07],
    ]) {
      const r = trial(id, ax, ...a, h),
        t = rateCurve('actual', DEFAULT_RATES.bomber[{ p: 'pitch', r: 'roll', y: 'yaw' }[ax]], a[0]);
      back = Math.max(back, (100 * r.back) / r.pk);
      over = Math.max(over, (Math.max(...r.tr.map((x) => +x[1])) / t - 1) * 100);
    }
  ok('tilbakeslag høyst 2,5 %', back <= 2.5, back.toFixed(1) + ' %');
  ok('over målet høyst 6 %', over <= 6, over.toFixed(1) + ' %');
  ok('assist-hover stemmer', Math.abs(B.hover[0] + ((B.hover[1] - B.hover[0]) * n) / 4 - h) < 0.012, h.toFixed(3));
}
// one drone sheds weight, the others stay as they were
const a = new Quad('bomber'),
  b = new Quad('bomber'),
  m0 = b.f.mass,
  s0 = FRAMES.seven.mass;
a.carry(1);
console.log('');
ok('vekten følger den ene dronen', a.f.mass < b.f.mass && b.f.mass === m0 && FRAMES.bomber.mass === B.mass && FRAMES.seven.mass === s0, [a.f.mass, b.f.mass].map((v) => v.toFixed(3)).join(' / '));
process.exit(bad ? 1 : 0);
