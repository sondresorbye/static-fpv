// An acro pilot for Whiteout. He flies with the sticks only and errs like a person: he sees everything a moment late, his hands wander, and he
// goes through each opening a little beside its middle. It is worse the less he knows the mission.
//   "end": goes on through the ending. "lines": when each line is said, how long it lasts, and what happens meanwhile
//   node test/snow/pilot.mjs [part or whole] [skill: first | knows | clean | angle | slow] [n=10] [seed=1] [v: tell what happens]
import { boot } from '../sim/sim.mjs';
import { execFileSync } from 'child_process';
import fs from 'fs';
const A = process.argv.slice(2),
  opt = Object.fromEntries(A.filter((a) => a.includes('=')).map((a) => a.split('='))),
  [part = 'whole', skill = 'knows'] = A.filter((a) => !a.includes('=') && !['v', 'end', 'lines'].includes(a)),
  say = A.includes('v'),
  toEnd = A.includes('end'),
  lines = A.includes('lines'),
  seed = +(opt.seed || 1);
await boot({ seed, code: process.env.SIMPACK });
// lag: seconds behind. think: seconds before he turns to the next opening. aim: metres beside the middle, one standard deviation.
// slips: wrong movements of the hand per second. hand: how much the sticks wander. v: how fast he dares to fly
export const SKILL = {
  clean: { think: 0, slips: 0, lag: 0, hand: 0, aim: 0, v: 1 },
  slow: { think: 0, slips: 0, lag: 0, hand: 0, aim: 0, v: 0.55 },
  knows: { think: 0.06, slips: 0.035, lag: 0.16, hand: 0.05, aim: 0.3, v: 1 },
  first: { think: 0.4, slips: 0.12, lag: 0.22, hand: 0.09, aim: 0.5, v: 0.85 },
};
let s2 = seed * 7919 + 11;
const R = () => (s2 = (s2 * 48271) % 2147483647) / 2147483647,
  gauss = () => R() + R() + R() + R() - 2, // 0.58 is one standard deviation
  cl = (x, a, b) => Math.max(a, Math.min(b, x)),
  sub = (a, b) => a.map((v, i) => v - b[i]),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len = (a) => Math.hypot(...a),
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// degrees a second to stick, the other way round of the rates of this drone
const inv = (w) => cl((Math.sign(w) * (-70 + Math.sqrt(4900 + 2400 * Math.abs(w)))) / 1200, -1, 1);
const st = { r: 0, p: 0, y: 0, t: 0 };
G.input.read = () => ({ ...st, tFull: st.t, arm: null, load: null, reset: null, drop: null, reward: null });
const K = SKILL[skill] || SKILL.clean,
  flat = skill === 'angle';
const old = [];
let me = null; // what he sees: himself, a moment ago
const see = () => {
  const q = G.q;
  old.push({ p: [...q.p], v: [...q.v], u: q.rotate(0, 1, 0, []), f: q.rotate(0, 0, -1, []), r: q.rotate(1, 0, 0, []) });
  if (old.length > 60) old.shift();
  const o = old[Math.max(0, old.length - 1 - Math.round(K.lag * 60))],
    n = old[old.length - 1];
  // the feeling in the hands is quicker than the eye: attitude half as late
  const h = old[Math.max(0, old.length - 1 - Math.round(K.lag * 20))];
  me = { now: n.v, p: o.p.map((v, i) => v + (n.v[i] * K.lag) * 0.8), v: o.v, u: h.u, f: h.f, r: h.r };
};
const drift = { r: 0, p: 0, y: 0, t: 0 };
const slip = { t: 0, r: 0, p: 0, k: 1 };
let news = '',
  wait = 0;
const hands = () => {
  // a wrong movement: a third of a second with the stick somewhere else
  if (R() < K.slips / 60) (slip.t = 0.32), (slip.r = gauss() * 1.1), (slip.p = gauss() * 1.1), (slip.k = 0.6 + R() * 0.9);
  if ((slip.t -= 1 / 60) > 0) (st.r += slip.r), (st.p += slip.p), (st.t *= slip.k);
  for (const k in drift) drift[k] += -drift[k] * 0.05 + gauss() * K.hand * 0.32;
  st.r = cl(st.r + drift.r * (0.4 + Math.abs(st.r)), -1, 1);
  st.p = cl(st.p + drift.p * (0.4 + Math.abs(st.p)), -1, 1);
  st.t = cl(st.t + drift.t * 0.35, 0, 1);
};
// velocity he wants, and where he looks
function fly(want, look, o = {}) {
  const q = G.q,
    g = 9.81,
    a = sub(want, me.v).map((v) => v * (o.k || 3.2));
  a[1] += g;
  const h = Math.hypot(a[0], a[2]),
    m = o.lean || 14;
  if (h > m) (a[0] *= m / h), (a[2] *= m / h);
  if (a[1] < 1.2 && (!o.free || flat)) a[1] = 1.2;
  const over = o.free && a[1] < 0;
  const L = len(a),
    n = a.map((v) => v / L),
    d = look ? Math.atan2(-look[0], -look[2]) : null,
    e = cross(me.u, n);
  st.p = -inv(cl(dot(e, me.r) * 560, -500, 500));
  st.r = inv(cl(dot(e, me.f) * 560, -500, 500));
  const yaw = Math.atan2(-me.f[0], -me.f[2]);
  st.y = d === null ? 0 : -inv(cl(Math.atan2(Math.sin(d - yaw), Math.cos(d - yaw)) * 190, -260, 260));
  st.t = cl(q.hover * Math.pow((L * Math.max(over ? 0 : 0.1, dot(me.u, n))) / g, 0.6), 0, 1);
  if (flat) {
    // the same with a drone that levels itself: the stick is an angle
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      fw = -(a[0] * s + a[2] * c),
      rt = a[0] * c - a[2] * s;
    st.p = cl((Math.atan2(fw, a[1]) * 57.3) / 58, -1, 1);
    st.r = cl((Math.atan2(rt, a[1]) * 57.3) / 58, -1, 1);
  }
}

// ---- the way ----
// From where he is to the next opening, so that he comes through it in its own direction with the speed he wants
const SPEED = { storm: 16.5, fence: 13.2, hangar: 13.4, works: 8.6 },
  END = {
    storm: () => [-6, 2.6, 112],
    // first out of the alley, then round the corner
    fence: (S) => (me.p[2] > -110 ? [-11, 1.7, -117] : ((g) => [g.x, 1.7, g.z])(S.gen.alive ? S.gen : S.spare)),
    // it drives: aim where it will be
    hangar: (S) => ((f) => [f.x - f.v * Math.min(1.5, Math.max(0, me.p[2] - f.z) / 14), 1.9, f.z])(S.fuel),
    works: (S) => (me.p[2] > -458 ? [0, 1.5, -463] : ((b) => [b.x, 1.4, b.z])(S.store.alive ? S.store : S.store2)),
  };
let B = null;
const plan = () => ({ n: G.sent, i: 0, wait: 0, off: null });
function decide(S) {
  const k = S.beat.id + G.sent + S.tries;
  if (!B || B.k !== k) (B = plan()), (B.k = k), (old.length = 0);
  see();
  const r = G.gaps.rows[0],
    L = r ? r.list : [],
    v = SPEED[S.beat.id] * K.v,
    e = END[S.beat.id] && END[S.beat.id](S);
  if (!e || S.wait) return fly([0, 0, 0], null);
  const ax = (g) => [-Math.sin(g.yaw), 0, -Math.cos(g.yaw)],
    T0 = (p) => len(sub(p, me.p)) / v;
  while (B.i < L.length && (me.p[0] - L[B.i].x) * ax(L[B.i])[0] + (me.p[2] - L[B.i].z) * ax(L[B.i])[2] > (skill === 'first' ? 0.2 : -0.5)) (B.i++), (B.off = null), (B.wait = K.think * (0.6 + 0.8 * R()));
  B.off ||= [gauss() * K.aim * 1.15, gauss() * K.aim * 0.8];
  if ((B.wait -= 1 / 60) > 0 && B.last) return fly(B.last, B.look, { k: 2 });
  const g = L[B.i],
    n = L[B.i + 1],
    a = g ? ax(g) : null,
    m = B.off,
    p = g ? [g.x - a[2] * m[0], g.y + cl(m[1], -0.5 * g.h + 0.35, 0.5 * g.h - 0.35), g.z + a[0] * m[0]] : [e[0] + m[0], e[1] + m[1] * 0.5, e[2]],
    q = n ? [n.x, n.y, n.z] : e,
    d = sub(p, me.p),
    T = Math.max(0.16, T0(p));
  let u = d.map((c) => c / (len(d) || 1));
  if (g) {
    // out of it half in its own direction, half towards the next one
    const w = sub(q, p),
      l = len(w) || 1;
    u = a.map((c, i) => c * 0.55 + (w[i] / l) * 0.45);
  }
  const V = u.map((c) => c * v),
    acc = d.map((c, i) => (6 * c) / (T * T) - (4 * me.v[i] + 2 * V[i]) / T),
    s = Math.min(1, 24 / (len(acc) || 1)),
    want = me.v.map((c, i) => c + (acc[i] * s) / 3.2);
  // over a long stretch he watches the snow under him
  const low = 1.25 - (me.p[1] - Math.max(G.world.height(me.p[0], me.p[2]), G.world.height(me.p[0] + me.v[0] * 0.6, me.p[2] + me.v[2] * 0.6)));
  if (T > 0.7 && low > 0) want[1] = Math.max(want[1], low * 3);
  B.last = V;
  B.look = T < 0.5 && g ? sub(q, me.p) : d;
  fly(want, B.look, { lean: 19 });
}
function step() {
  const S = G.story;
  G.input.poll();
  if (S && !G.q.dead && !G.ops.launch.hold) decide(S), hands();
  else (st.r = st.p = st.y = 0), (st.t = G.q.hover + (S && S.t % 0.4 < 0.2 ? 0.06 : 0));
  G.fly(1 / 60);
}
export { step, st };
G.set.mode = flat ? 'angle' : 'acro';
const N = +(opt.n || 10),
  tally = {},
  T = [],
  F = {};
let won = 0;
const most = {};
if (process.argv[1].endsWith('pilot.mjs')) {
  if (lines) {
    // there is no sound here: the lines last as long as the recordings do
    const D = new URL('../../voice/', import.meta.url).pathname,
      L = Object.fromEntries(fs.readdirSync(D).filter((f) => /^sn\..*mp3$/.test(f)).map((f) => [f.slice(0, -4), +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', D + f])]));
    G.ops.radio.voice.length = (ids) => [].concat(ids).reduce((a, i) => a + (L[i] || 0), 0);
  }
  for (let i = 0; i < N; i++) {
    G.camp.from = part === 'whole' ? null : { id: 'snow', beat: part, m: {} };
    G.camp.mem.d.at = null;
    G.start('snow');
    G.set.mode = flat ? 'angle' : 'acro';
    B = null;
    let t = 0,
      why = '',
      log = 0,
      seen = G.story.beat.id,
      from = 0,
      held = null;
    for (; t < 60 * 300; t++) {
      step();
      const S = G.story;
      if (lines && S.talk > (S.was || 0) + 0.05) console.log('  ' + S.t.toFixed(1).padStart(6), S.beat.id.padEnd(7), S.talk.toFixed(1) + ' s', S.log.filter((l) => /: /.test(l[2])).pop()?.[2], '| z', G.q.p[2].toFixed(0), G.lost ? 'no drone' : (G.q.speed * 3.6).toFixed(0) + ' km/h', S.wait ? 'scene' : '');
      S.was = S.talk;
      if (say) for (; log < S.log.length; log++) if (!/radio|: |nearmiss|blast/.test(S.log[log][2])) console.log(S.log[log][0].toFixed(1), S.log[log][1], S.log[log][2], G.left);
      if (!G.q.dead) (most[S.beat.id] ||= []).push(G.q.speed * 3.6);
      if (G.lost && G.lost !== held) {
        const r = G.gaps.rows[0],
          k = S.beat.id + ':' + ((r && r.list[B ? B.i : 0]) || { id: 'end' }).id + (/hit|shot|down/.test(G.lost.why) ? '!' + G.lost.why : '');
        if (!S.wait) F[k] = (F[k] || 0) + 1;
      }
      held = G.lost;
      if (S.beat.id !== seen) (tally['past ' + seen] = (tally['past ' + seen] || 0) + 1), T.push(seen[0] + ((t - from) / 60).toFixed(0)), (from = t), (seen = S.beat.id);
      if (S.failed || S.again) {
        why = S.beat.id + ':' + (S.failed ? S.failed.o.id : 'lost');
        break;
      }
      if (G.state !== 'fly' || (S.over && !toEnd) || (part !== 'whole' && S.beat.id !== part) || (!toEnd && S.beat.id === 'works' && !S.store2.alive)) {
        why = 'won';
        break;
      }
    }
    if (why === 'won') won++;
    tally[why] = (tally[why] || 0) + 1;
    if (say) console.log('=>', why, G.story.t.toFixed(1), 'sent', G.sent, 'ice', G.story.snow.ice.toFixed(2));
    G.toMenu();
  }
  const avg = Object.entries(most).map(([k, l]) => k + ' ' + (l.reduce((a, b) => a + b, 0) / l.length).toFixed(0)).join(', ');
  console.log(part, skill, 'won', won, 'of', N, JSON.stringify(tally), '\n  lost at', JSON.stringify(F), '\n  seconds', T.join(' '), ' km/h', avg);
  process.exit(0);
}
