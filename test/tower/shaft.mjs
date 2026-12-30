// What the drone does when it tips over an edge and falls: how far it drifts for a speed in, an angle and a throttle, and what the pull-out
// at the bottom takes. The real flight model, in ACRO, the stick held and let go as a pilot does it. node test/tower/shaft.mjs
import { Quad } from '../../src/quad.js';
const H = 1 / 2000,
  env = { wind: [0, 0, 0], turb: 0, ground: null, groundY: -999 },
  D = 57.3;
function fall(v, deg, thr, drop = 82, pull = 0.7, start = drop) {
  const q = new Quad('strike');
  q.reset(0, 200, 0, 0);
  q.armed = true;
  q.v = [0, 0, -v];
  q.om = [1500, 1500, 1500, 1500];
  let turned = 0,
    last = 0,
    out = [],
    next = 20,
    t = 0;
  const pitch = () => {
    const n = q.rotate(0, 0, -1, []);
    return Math.atan2(n[1], -n[2]);
  };
  for (; t < 12; t += H) {
    const a = pitch();
    let d = a - last;
    if (d > 3) d -= 6.2832;
    if (d < -3) d += 6.2832;
    turned += d;
    last = a;
    const down = 200 - q.p[1];
    if (down >= next && next <= drop) out.push((-q.p[2]).toFixed(1)), (next += 20);
    if (down > start) break;
    const e = turned * D + deg; // still to go
    q.step(H, { r: 0, y: 0, p: Math.max(-0.7, Math.min(0.7, (e / 40) * 0.7)) * (Math.abs(e) > 1.5 ? 1 : 0), t: e > 25 ? 0.05 : thr, mode: 'acro' }, env);
  }
  // and out: the stick back, throttle at pull, until it goes level
  const y0 = q.p[1],
    z0 = q.p[2],
    s = -q.v[1] * 3.6;
  let t1 = 0;
  for (; t1 < 3 && q.v[1] < -0.5; t1 += H) {
    const e = pitch() * D - 20;
    q.step(H, { r: 0, y: 0, p: Math.max(-0.75, Math.min(0.75, e / 50)), t: pitch() * D > -75 && pitch() * D < 100 ? pull : 0.02, mode: 'acro' }, env);
  }
  return `in ${v} m/s  tip ${deg}  throttle ${thr}  drift after 20 40 60 80 m: ${out.join(' ')}  ${t.toFixed(1)} s  ${s.toFixed(0)} km/h  out: ${(y0 - q.p[1]).toFixed(1)} m down ${(z0 - q.p[2]).toFixed(1)} m forward, ${(q.speed * 3.6).toFixed(0)} km/h`;
}
for (const v of [2, 3.5, 5]) for (const a of [90, 105, 120, 135]) console.log(fall(v, a, 0));
for (const a of [105, 120, 135]) for (const t of [0.08, 0.15, 0.25]) console.log(fall(3, a, t));
for (const p of [0.4, 0.55, 1]) console.log('pull', p, fall(3, 120, 0, 82, p, 70));
