// What a drone hits on a vehicle, and what it flies past: src/hitshape.js. In the real game, on flat ground, with the drone's own step and
// size at 40 m/s. Light: one start of the game, no mission is flown. node hits.mjs (part of quick.mjs)
import { boot, errors } from './sim/sim.mjs';
import { SHAPES } from '../src/hitshape.js';
await boot({ code: process.env.SIMPACK || undefined, seed: 1, hash: '#test' });
let bad = 0;
const ok = (n, c, x = '') => {
    if (!c) bad++;
    console.log((c ? 'OK   ' : 'FAIL ') + n, c ? '' : JSON.stringify(x));
  },
  U = G.units,
  W = G.world,
  RAD = 0.13 * 0.8, // the smallest drone, as main.js asks
  V = 40;
W.height = () => 0;
W.slope = (x, z, n) => n.set(0, 1, 0);
const put = (type, o = {}) => {
  U.clear();
  const u = U.vehicle(type, 0, 0, o.yaw || 0, o);
  Object.assign(u, o.set);
  if (u.tur && o.turn) u.tur.rotation.y = o.turn;
  return u;
};
// a straight flight from a to b. What it meets, or null. step: metres between two looks (main.js: every 4th step of 4 kHz)
const fly = (a, b, step = V / 1000, r = RAD) => {
  const d = b.map((x, i) => x - a[i]),
    l = Math.hypot(...d),
    n = Math.ceil(l / step);
  for (let i = 0; i <= n; i++) {
    const p = a.map((x, k) => x + (d[k] * i) / n),
      t = U.touch(p, d.map((x) => (x / l) * V), r);
    if (t && t.h > 0.5) return { ...t, p, dir: d.map((x) => x / l) };
  }
  return null;
};
const hurt = (u, h, k = 1) => {
  let n = 0;
  const own = u.damage;
  u.damage = (x) => ((n = x), false);
  const z = U.blast(h.p, h.dir, h, k).zone;
  u.damage = own;
  return [z, +n.toFixed(1)];
};
const near = (a, b) => Math.abs(a - b) < 0.11;

// ---- the tank: what is air is air ----
put('tank');
ok('between the barrel and the bow is a pass', !fly([6, 1.55, 3.6], [-6, 1.55, 3.6]));
ok('over the bonnet, beside the barrel, is a pass', !fly([1.0, 1.9, 9], [1.7, 1.95, 0.2]) && !fly([6, 2.3, 2.6], [-6, 2.3, 2.6]));
ok('behind the turret, over the engine, is a pass', !fly([6, 1.95, -2.6], [-6, 1.95, -2.6]));
for (const [n, a, b, z, k] of [
  ['from behind', [0.3, 1.0, -12], [0.3, 1.0, 0], 'rear', 1.55],
  ['down on the engine', [0.3, 9, -2.5], [0.3, 0, -2.5], 'rear', 1.55],
  ['down on the turret', [-0.4, 9, 0.2], [-0.4, 0, 0.2], 'top', 1.4],
  ['the side of the engine room', [9, 0.9, -2.6], [0, 0.9, -2.6], 'rear', 1.55],
  ['the side of the drums', [9, 1.4, -3.45], [0, 1.4, -3.45], 'rear', 1.55],
  ['the side of the hull', [9, 0.9, 0.5], [0, 0.9, 0.5], 'side', 1],
  ['the side of the turret', [9, 1.8, 0], [0, 1.8, 0], 'side', 1],
  ['the bow', [0.6, 1.1, 12], [0.6, 1.1, 0], 'front', 0.75],
]) {
  const u = put('tank'),
    h = fly(a, b),
    [zone, dmg] = h ? hurt(u, h) : [];
  ok(`${n}: ${z}, ${(72 * k).toFixed(0)}`, zone === z && near(dmg, 72 * k), [zone, dmg]);
}
{
  const u = put('tank'),
    h = fly([6, 1.92, 4.6], [-6, 1.92, 4.6]),
    [, dmg] = h ? hurt(u, h) : [];
  ok('the barrel stops a drone, and the tank gets no more than from a near miss', h && h.zone === 'barrel' && dmg > 0 && dmg <= 46 * 0.75, [h && h.zone, dmg]);
  put('tank', { turn: Math.PI / 2 });
  ok('barrel and turret turn', fly([4.6, 9, 0], [4.6, 0, 0])?.zone === 'barrel' && !fly([0, 1.92, 9], [0, 1.92, 2.3]));
}
// ---- the others ----
put('truck', { open: 1 });
ok('over an open bed is a pass', !fly([6, 2.1, -1.5], [-6, 2.1, -1.5]) && !!fly([6, 1.5, -1.5], [-6, 1.5, -1.5]));
put('truck', { open: 1, set: { mount: 'gun' } });
ok('the machine gun on it is not', !!fly([6, 2.4, 0], [-6, 2.4, 0]) && !fly([0.95, 2.1, -9], [0.95, 2.1, 1.1]));
put('truck');
ok('over the bonnet of a lorry is a pass', !fly([6, 2.2, 3.5], [-6, 2.2, 3.5]) && !!fly([6, 1.5, 3.5], [-6, 1.5, 3.5]));
put('uaz', { set: { mount: 'hatch' } });
ok('the man in the hatch of a jeep and his gun stop it', !!fly([6, 2.4, -0.7], [-6, 2.4, -0.7]) && !!fly([6, 2.4, 0.9], [-6, 2.4, 0.9]) && !fly([6, 2.2, 1.4], [-6, 2.2, 1.4]));
put('gun');
ok('over the legs of a field gun is a pass', !fly([6, 1.3, -2.2], [-6, 1.3, -2.2]) && !!fly([6, 0.4, -2.2], [-6, 0.4, -2.2]));
// ---- one box, as it always was ----
for (const [n, o] of [['ours', { own: 1 }], ['a wreck', { alive: false }], ['what a story keeps whole', { plain: 1 }]]) {
  put('tank', { set: o });
  const h = fly([1.2, 2.2, 9], [1.2, 2.2, 0]);
  ok(`${n} is the big box`, h && h.zone === undefined && Math.abs(h.p[2] - 3.5) < 0.2, h && h.p);
}
// ---- nothing slips through ----
{
  let n = 0,
    bad = 0;
  const seen = {};
  for (const type of Object.keys(SHAPES)) {
    const [t, open] = type.endsWith('+') ? [type.slice(0, -1), 1] : [type, 0];
    for (let i = 0; i < 220; i++) {
      const q = (k) => ((i * k) % 1) - 0.5, // evenly spread, and the same every time
        u = put(t, { open, turn: q(0.7548) * 6 }),
        a = q(0.6180339) * 6.283 * 2,
        c = [q(0.4142) * u.d.size[0] * 1.5, 0.3 + (q(0.7321) + 0.5) * (t === 'jammer' ? 9 : 2.6), q(0.2360) * u.d.size[2] * 1.7],
        e = q(0.8541) * 1.6,
        d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)],
        from = c.map((x, j) => x - d[j] * 9),
        to = c.map((x, j) => x + d[j] * 9),
        fine = fly(from, to, 0.008, RAD - 0.012), // clearly struck: a little into it, not a scratch
        real = fly(from, to);
      if (!fine) continue;
      n++;
      seen[t] = (seen[t] || 0) + 1;
      if (!real || Math.hypot(...real.p.map((x, j) => x - from[j])) > Math.hypot(...fine.p.map((x, j) => x - from[j])) + 0.1) bad++; // never later than it is seen
    }
  }
  ok(`${n} flights at ${V} m/s through all kinds: none slips through`, n > 500 && !bad && Object.keys(seen).length > 6, [n, bad, seen]);
}
if (errors.length) (bad = 1), console.log('FAIL', errors.slice(0, 3));
process.exit(bad ? 1 : 0);
