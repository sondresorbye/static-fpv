// Physics of every build in the workshop: the standard build is bit for bit the old drone, and all others pass the same
// acceptance limits as bounce, lead and punch. Run: node career.mjs (add "quick" for a small sample).
import { Quad, FRAMES, DEFAULT_RATES, rateCurve, DEG } from '../src/quad.js';
import { PARTS, SLOTS, buildFrame, numbers } from '../src/parts.js';
const env = { wind: [0, 0, 0], turb: 0, ground: null, groundY: -999 },
  dt = 1 / 4000,
  F = 66,
  N = { r: 0, p: 0, y: 0, t: 0, mode: 'acro' };
if (process.argv.includes('bomber') && !FRAMES.bomber) {
  DEFAULT_RATES.bomber = DEFAULT_RATES.seven;
  FRAMES.bomber = { ...FRAMES.seven, name: 'prøve', mass: 3.1, arm: 0.16, inertia: [0.041, 0.06, 0.036], capacity: 8, payload: 0.8 };
}
let bad = 0;
const ok = (n, c, x = '') => {
  if (!c) bad++;
  console.log((c ? 'OK   ' : 'FEIL ') + n, x);
};
// ---- standard is untouched ----
for (const id of Object.keys(FRAMES)) {
  const b = buildFrame(id, {});
  ok(id + ' standard er samme objekt som FRAMES', b.f === FRAMES[id]);
}
{
  const before = JSON.stringify(FRAMES);
  for (const id of Object.keys(FRAMES)) for (const k of SLOTS) for (const n in PARTS[k].opts) buildFrame(id, { [k]: n });
  ok('FRAMES er uendret etter bygging', before === JSON.stringify(FRAMES));
}
const mk = (id, f) => {
  const q = new Quad(id);
  q.setFrame(id, f);
  q.reset(0, 300, 0, 0);
  q.armed = true;
  return q;
};
// stick out, hold, back to centre: overshoot of the rate and how far the drone springs back
function trial(id, f, ax, amp, hold, ramp, thr) {
  const q = mk(id, f),
    wi = { r: 2, p: 0, y: 1 }[ax],
    T0 = 0.4,
    T1 = T0 + ramp + hold,
    T2 = T1 + ramp;
  let rc = { ...N, t: thr },
    ang = 0,
    pk = 0,
    top = 0,
    ring = 0,
    last = 0,
    turns = 0,
    lo = 0,
    hi = 0;
  for (let i = 0; i < (T2 + 0.5) * 4000; i++) {
    const t = i * dt;
    if (i % F === 0) {
      const s = t < T0 ? 0 : t < T0 + ramp ? (t - T0) / ramp : t < T1 ? 1 : t < T2 ? 1 - (t - T1) / ramp : 0;
      rc = { ...rc, [ax]: amp * s };
    }
    q.step(dt, rc, env);
    const w = -q.w[wi] / DEG;
    ang += w * dt;
    pk = Math.max(pk, ang);
    top = Math.max(top, w);
    if (t > T2 + 0.12) {
      ring = Math.max(ring, Math.abs(w)); // should have come to rest
      if (Math.sign(w) !== last && Math.abs(w) > 1.5) {
        last = Math.sign(w);
        turns++;
      }
    }
  }
  const want = rateCurve('actual', (DEFAULT_RATES[id] || DEFAULT_RATES.seven)[{ r: 'roll', p: 'pitch', y: 'yaw' }[ax]], amp);
  return { back: (100 * (pk - ang)) / pk, over: 100 * (top / want - 1), ring, turns };
}
const W = [
  [0.25, 0.25, 0.08],
  [0.5, 0.2, 0.07],
  [1, 0.25, 0.07],
];
const calm = (q, s, rc) => {
  let a = 0,
    n = 0,
    m = 0;
  for (let i = 0; i < s * 4000; i++) {
    q.step(dt, rc, env);
    if (i > 1200) {
      a += q.w[0] ** 2 + q.w[1] ** 2 + q.w[2] ** 2;
      n++;
      m = Math.max(m, Math.abs(q.w[0]), Math.abs(q.w[1]), Math.abs(q.w[2]));
    }
  }
  return [Math.sqrt(a / n) / DEG, m / DEG];
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  pitch = (q) => -Math.asin(clamp(q.rotate(0, 0, -1, [])[1], -1, 1)) / DEG;
// biggest change of pitch while the throttle follows thr(t), after the pilot has put the nose down to the given angle
function slam(q, h, thr, sec, nose) {
  for (let i = 0; i < 1.2 * 4000; i++) q.step(dt, { ...N, t: h, p: nose ? clamp((nose - pitch(q)) * 0.03, -1, 1) : 0 }, env);
  const p0 = pitch(q);
  let m = 0;
  for (let i = 0; i < sec * 4000; i++) {
    q.step(dt, { ...N, t: thr(i * dt) }, env);
    m = Math.max(m, Math.abs(pitch(q) - p0));
  }
  return m;
}
const quick = process.argv.includes('quick'),
  T0 = Date.now();
for (const id of Object.keys(FRAMES)) {
  const O = (k) => Object.keys(PARTS[k].opts),
    all = [];
  for (const motor of O('motor'))
    for (const prop of O('prop'))
      for (const batt of O('batt'))
        for (const cam of O('cam')) for (const link of O('link')) for (const load of FRAMES[id].payload ? O('load') : ['std']) all.push({ motor, prop, batt, cam, link, load });
  const w = { back: [-9], over: [-9], ring: [-9], ringY: [-9], hover: [-9], full: [-9], tip: [-9], dive: [-9], turns: [-9], low: [-99] };
  let n = 0;
  all.forEach((s, i) => {
    if (quick && i % 23) return;
    n++;
    const { f } = buildFrame(id, s),
      name = SLOTS.map((k) => s[k]).join(' '),
      top = (k, v) => {
        if (v > w[k][0]) w[k] = [v, name];
      },
      h = Math.sqrt(f.mass / FRAMES[id].mass / (f.kT / FRAMES[id].kT)) * ({ five: 0.2, strike: 0.22 }[id] || 0.3);
    for (const ax of ['p', 'r', 'y'])
      for (const a of W) {
        const r = trial(id, f, ax, ...a, h);
        top('back', r.back);
        if (ax !== 'y') top('over', r.over);
        if (ax !== 'y') top('low', -r.over);
        top(ax === 'y' ? 'ringY' : 'ring', r.ring);
        top('turns', r.turns);
      }
    let q = mk(id, f);
    top('hover', calm(q, 0.9, { ...N, t: h })[0]);
    q = mk(id, f);
    calm(q, 0.8, { ...N, t: 1 }); // let the rotors reach full speed first, as punch.mjs does
    top('full', calm(q, 0.9, { ...N, t: 1 })[0]);
    if (s.cam === 'std' && s.link === 'std') {
      // the two hard cases from punch.mjs: full throttle for a second and back, and a dive with the throttle chopped
      q = mk(id, f);
      top('tip', slam(q, h, (t) => (t < 1 ? 1 : h), 2.2, 0));
      q = mk(id, f);
      top('dive', slam(q, h, (t) => ((t / 0.4) & 1 ? 0.8 : 0), 2.4, 70));
    }
  });
  const p = (k) => w[k][0].toFixed(2) + ' (' + w[k][1] + ')';
  console.log('\n' + id + ': ' + n + ' bygg, ' + ((Date.now() - T0) / 1000).toFixed(0) + ' s');
  ok('tilbakeslag høyst 3 %', w.back[0] <= 3, p('back'));
  ok('fart over målet høyst 7 %', w.over[0] <= 7, p('over'));
  ok('når målet, mangler høyst 4 %', w.low[0] <= 4, p('low'));
  ok('i ro 0,12 s etter midtstikk, grader/s', w.ring[0] <= 6, p('ring'));
  const y0 = trial(id, FRAMES[id], 'y', ...W[2], { five: 0.2, strike: 0.22 }[id] || 0.3).ring;
  ok('yaw faller til ro, grader/s, høyst 1,6 ganger standard (' + y0.toFixed(0) + ')', w.ringY[0] <= y0 * 1.6 + 4, p('ringY'));
  ok('svinger ikke, fortegnsskifter', w.turns[0] <= 2, p('turns'));
  ok('ro i hover, grader/s rms', w.hover[0] <= 1.2, p('hover'));
  ok('ro på full gass, grader/s rms', w.full[0] <= 0.8, p('full'));
  ok('tipper ved full gass og tilbake, grader', w.tip[0] <= 1, p('tip'));
  ok('utslag i stup med gasskutt, grader', w.dive[0] <= 6, p('dive'));
}
// ---- every choice costs something ----
console.log('');
for (const id of Object.keys(FRAMES)) {
  const b = numbers(id, {});
  for (const k of ['motor', 'prop', 'batt'])
    for (const n of Object.keys(PARTS[k].opts)) {
      if (n === 'std') continue;
      const o = numbers(id, { [k]: n }),
        r = { twr: o.twr / b.twr, top: o.top / b.top, time: o.time / b.time, spool: b.spool / o.spool, hear: b.x.hear / o.x.hear, mass: b.mass / o.mass },
        v = Object.values(r);
      ok(
        `${id} ${k} ${n} gir og tar`,
        Math.max(...v) > 1.03 && Math.min(...v) < 0.97,
        Object.entries(r)
          .map(([k, v]) => k + ' ' + (v > 1 ? '+' : '') + ((v - 1) * 100).toFixed(0) + '%')
          .join(' '),
      );
    }
}
console.log(bad ? '\n' + bad + ' FEIL' : '\nAlt i orden');
process.exitCode = bad ? 1 : 0;
