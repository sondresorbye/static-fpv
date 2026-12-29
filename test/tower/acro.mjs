// What the loaded drone can do, from the real flight model: the smallest power loop for a speed, and how much height it takes to come
// out of a dive. Flown with stick inputs in acro, the way a pilot does it. node test/tower/acro.mjs
import { Quad, FRAMES, DEG } from '../../src/quad.js';
const H = 1 / 4000,
  env = { wind: [0, 0, 0], turb: 0, ground: null, groundY: -999 },
  up = (q) => q.rotate(0, 1, 0, []),
  nose = (q) => q.rotate(0, 0, -1, []);
const fresh = (v, pitch, y = 200) => {
  const q = new Quad('strike');
  q.reset(0, y, 0, 0);
  q.armed = true;
  q.v = [0, 0, -v];
  q.q = [Math.cos(pitch / 2), Math.sin(pitch / 2), 0, 0];
  q.om = [1500, 1500, 1500, 1500];
  return q;
};
const run = (q, rc, t, each) => {
  for (let i = 0; i < t / H; i++) {
    q.step(H, { r: 0, p: 0, y: 0, t: 0.23, mode: 'acro', ...(typeof rc === 'function' ? rc(q, i * H) : rc) }, env);
    if (each && each(q, i * H)) return i * H;
  }
  return t;
};
// Thrust to weight, standing still
{
  const q = fresh(0, 0);
  let a = 0;
  run(q, { t: 1 }, 0.35, () => void (a = Math.max(a, q.acc)));
  console.log(`thrust to weight at full throttle ${a.toFixed(1)}`);
}
// A power loop: come in level at v, pull with the stick at p, throttle t up to upside down, then t2 over the top, until the nose is down again
export function loop(v, p, t, t2 = t, cut = 2.4) {
  const q = fresh(v, -0.35);
  let turned = 0,
    last = 0,
    top = 0,
    x0 = 0,
    x1 = 0,
    vt = 99,
    down = null,
    tt = 0;
  const pitch = () => Math.atan2(nose(q)[1], -nose(q)[2]);
  last = pitch();
  const T = run(
    q,
    () => ({ p: -p, t: turned < cut ? t : t2 }),
    4,
    (q, s) => {
      const a = pitch();
      let d = a - last;
      if (d > 3) d -= 6.2832;
      if (d < -3) d += 6.2832;
      turned += d;
      last = a;
      top = Math.max(top, q.p[1] - 200);
      x0 = Math.min(x0, q.p[2]);
      x1 = Math.max(x1, q.p[2]);
      if (turned > 1.9 && q.speed < vt) vt = q.speed;
      if (turned > 4.2 && down === null) (down = [q.p[2], q.p[1] - 200, q.v[1]]), (tt = s);
      return turned > 6.28;
    },
  );
  return { v, p, t, top, fwd: -x0, back: x1, wide: x1 - x0, vt, down, end: q.p[1] - 200, vy: q.v[1], T, tt, q };
}
const n = (x, k = 1) => x.toFixed(k).padStart(6);
if (process.argv[1].endsWith('acro.mjs')) setTimeout(main);
function main() {
  console.log('loop: speed in, stick, throttle | height, forward, slowest over the top, time | upside down and nose down again at (z, y), speed down | whole loop ends at height');
  for (const v of [8, 12, 16, 20])
    for (const p of [0.4, 0.5, 0.6, 0.75])
      for (const t of [0.35, 0.55, 0.8]) {
        const r = loop(v, p, t, 0.25);
        console.log(n(v, 0), n(p, 2), n(t, 2), '|', n(r.top), n(r.fwd), n(r.vt), n(r.T, 2), '|', r.down ? r.down.map((a) => n(a)).join(' ') : '-', '|', n(r.end));
      }
  dives();
  roofs();
}
// where the nose points, counted on past straight down
const track = () => {
  let last = null,
    sum = 0;
  return (q) => {
    const a = Math.atan2(nose(q)[1], -nose(q)[2]);
    if (last !== null) sum += Math.atan2(Math.sin(a - last), Math.cos(a - last));
    else sum = a;
    last = a;
    return sum;
  };
};
const lim = (x) => Math.max(-1, Math.min(1, x));
// Over the edge at 8 m/s, half a turn forward until the nose is where it should be, throttle td, and then level again at the bottom.
function dives() {
  console.log('dive: metres fallen, throttle, nose | speed then, seconds, metres out from the wall | metres to come out level with full and half throttle, g');
  for (const [td, a0] of [[0, -1.5], [0.1, -1.5], [0.25, -1.5], [0.5, -1.5], [0, -0.9]])
    for (const h of [30, 60, 90]) {
      const go = (tp) => {
        const q = fresh(8, 0, 300),
          P = track();
        const T = run(q, (q) => ({ p: lim((P(q) - a0) * 0.9), t: td }), 20, () => 300 - q.p[1] > h),
          y0 = q.p[1],
          vv = q.speed,
          z = -q.p[2];
        let g = 0;
        run(q, (q) => ({ p: -lim((0.45 - P(q)) * 1.2), t: P(q) > a0 + 0.5 ? tp : td }), 6, () => ((g = Math.max(g, q.acc)), q.v[1] > 0));
        return { vv, T, z, out: y0 - q.p[1], g };
      };
      const a = go(1),
        b = go(0.5);
      console.log(n(h, 0), n(td, 2), n(a0), '|', n(a.vv), n(a.T, 2), n(a.z), '|', n(a.out), n(b.out), n(a.g));
    }
}
// The loop through two roofs. He comes in under the first one at v, 2.6 m over the floor. The roofs are at H0. Which distances between the two
// holes can be flown, how high does he get, and how much room is left over the floor of the second house? Random sticks, sorted by distance.
function roofs(H0 = 8) {
  let seed = 7;
  const R = (a, b) => ((seed = (seed * 48271) % 2147483647), a + (seed / 2147483647) * (b - a)),
    B = {};
  for (let i = 0; i < 2600; i++) {
    const v = R(6, 13),
      p1 = R(0.4, 0.75),
      t1 = R(0.35, 0.9),
      p2 = R(0.25, 0.65),
      t2 = R(0, 0.45),
      t3 = R(0, 0.2),
      q = fresh(v, -0.3, 2.6),
      P = track();
    let up = null,
      dn = null,
      top = 0,
      low = 99,
      t0 = 0,
      bad = 0;
    run(
      q,
      (q) => {
        const a = P(q);
        if (a < 1.5) return { p: -p1, t: t1 };
        if (a < 4.3) return { p: -p2, t: q.p[1] < H0 ? t1 : t2 };
        if (q.p[1] > H0 && a > 4.6) return { p: -lim((4.75 - a) * 1.5), t: t3 }; // nose down until he is in
        return { p: -lim((6.55 - a) * 1.2), t: a > 5.3 ? 0.95 : t3 };
      },
      5,
      (q, s) => {
        const y = q.p[1];
        top = Math.max(top, y);
        if (!up && y > H0) (up = [q.p[2], q.v[1], nose(q)[1]]), (t0 = s);
        if (up && !dn && y < H0) (dn = [q.p[2], q.v[1], s - t0]), up[1] < 1 && (bad = 1);
        if (dn) low = Math.min(low, y);
        return y < 0.2 || (dn && q.v[1] > 0);
      },
    );
    if (!dn || low < 1 || bad) continue;
    const D = dn[0] - up[0],
      k = Math.round(D / 2) * 2;
    if (D < 3) continue;
    (B[k] ||= []).push({ D, top, low, air: dn[2], vd: dn[1], vu: up[1], end: q.p[2] - dn[0], v });
  }
  console.log('two roofs at ' + H0 + ' m: distance between the holes | how many of 2600 random tries | height reached, seconds over the roofs, speed down, lowest over the floor, metres on in the new house');
  const med = (l, k) => l.map((a) => a[k]).sort((a, b) => a - b)[l.length >> 1];
  for (const k of Object.keys(B).sort((a, b) => a - b)) console.log(n(+k, 0), '|', n(B[k].length, 0), '|', ['top', 'air', 'vd', 'low', 'end'].map((a) => n(med(B[k], a))).join(' '));
}
