// An acro pilot for Blood Run. He flies with the sticks only and errs like a person: he sees everything a moment late, his hands wander, and he
// crosses every opening a little beside the middle, by an amount of its own each time.
//   node test/blood/pilot.mjs [part or whole] [skill: first | knows | clean | angle | idle] [n=10] [seed=1] [v: tell what happens]
import { boot } from '../sim/sim.mjs';
import { GATES, START, HOOK } from '../../src/story/bloodplan.js';
import { PAD } from '../../src/story/bloodrun.js';
const A = process.argv.slice(2),
  opt = Object.fromEntries(A.filter((a) => a.includes('=')).map((a) => a.split('='))),
  [part = 'whole', skill = 'knows'] = A.filter((a) => !a.includes('=') && a !== 'v'),
  say = A.includes('v'),
  seed = +(opt.seed || 1);
await boot({ seed, code: process.env.SIMPACK });
// aim: metres beside the middle of an opening, one standard deviation. lag: seconds behind. hand: how much the sticks wander.
// v: of the speed that is right there. slips: wrong movements of the hand a second. late: chance for each opening that he sees it late, the first times
export const SKILL = {
  clean: { aim: 0, lag: 0, hand: 0, v: 1, slips: 0, late: 0 },
  knows: { aim: 0.34, lag: 0.13, hand: 0.05, v: 1, slips: 0.04, late: 0 },
  first: { aim: 0.55, lag: 0.2, hand: 0.09, v: 0.82, slips: 0.1, late: 0.12 },
};
let s2 = seed * 7919 + 11;
const R = () => (s2 = (s2 * 48271) % 2147483647) / 2147483647,
  gauss = () => (R() + R() + R() + R() - 2) * 1.73, // one standard deviation
  cl = (x, a, b) => Math.max(a, Math.min(b, x)),
  sub = (a, b) => a.map((v, i) => v - b[i]),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len = (a) => Math.hypot(...a),
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const inv = (w) => cl((Math.sign(w) * (-70 + Math.sqrt(4900 + 2400 * Math.abs(w)))) / 1200, -1, 1);
const st = { r: 0, p: 0, y: 0, t: 0 };
G.input.read = () => ({ ...st, tFull: st.t, arm: null, load: null, reset: null, drop: null, reward: null });
const flat = skill === 'angle',
  K = SKILL[skill] || (flat ? SKILL[opt.as || 'knows'] : SKILL.clean);
const old = [];
let me = null; // what he sees: himself, a moment ago
const see = () => {
  const q = G.q;
  old.push({ p: [...q.p], v: [...q.v], u: q.rotate(0, 1, 0, []), f: q.rotate(0, 0, -1, []), r: q.rotate(1, 0, 0, []) });
  if (old.length > 60) old.shift();
  const o = old[Math.max(0, old.length - 1 - Math.round(K.lag * 60))],
    n = old[old.length - 1],
    h = old[Math.max(0, old.length - 1 - Math.round(K.lag * 20))]; // the feeling in the hands is quicker than the eye
  me = { now: n.v, p: o.p.map((v, i) => v + n.v[i] * K.lag * 0.85), v: o.v, u: h.u, f: h.f, r: h.r };
};
const drift = { r: 0, p: 0, y: 0, t: 0 },
  slip = { t: 0, r: 0, p: 0, k: 1 };
const hands = () => {
  if (R() < K.slips / 60) (slip.t = 0.22), (slip.r = gauss() * 0.4), (slip.p = gauss() * 0.4), (slip.k = 0.75 + R() * 0.5);
  if ((slip.t -= 1 / 60) > 0) (st.r += slip.r), (st.p += slip.p), (st.t *= slip.k);
  for (const k in drift) drift[k] += -drift[k] * 0.05 + (gauss() / 1.73) * K.hand * 0.32;
  st.r = cl(st.r + drift.r * (0.4 + Math.abs(st.r)), -1, 1);
  st.p = cl(st.p + drift.p * (0.4 + Math.abs(st.p)), -1, 1);
  st.t = cl(st.t + drift.t * 0.35, 0, 1);
};
// the acceleration he wants, and where he looks
function pull(a, look, o = {}) {
  const q = G.q,
    g = 9.81;
  a = [a[0], a[1] + g, a[2]];
  const h = Math.hypot(a[0], a[2]),
    m = o.lean || 15;
  if (h > m) (a[0] *= m / h), (a[2] *= m / h);
  if (a[1] < 1.2) a[1] = 1.2;
  const L = len(a),
    n = a.map((v) => v / L),
    d = look ? Math.atan2(-look[0], -look[2]) : null,
    e = cross(me.u, n);
  st.p = -inv(cl(dot(e, me.r) * 560, -500, 500));
  st.r = inv(cl(dot(e, me.f) * 560, -500, 500));
  const yaw = Math.atan2(-me.f[0], -me.f[2]);
  st.y = d === null ? 0 : -inv(cl(Math.atan2(Math.sin(d - yaw), Math.cos(d - yaw)) * 260, -320, 320));
  st.t = cl(q.hover * Math.pow((L * Math.max(0.1, dot(me.u, n))) / g, 0.6), 0, 1);
  if (flat) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    st.p = cl((Math.atan2(-(a[0] * s + a[2] * c), a[1]) * 57.3) / 58, -1, 1);
    st.r = cl((Math.atan2(a[0] * c - a[2] * s, a[1]) * 57.3) / 58, -1, 1);
  }
}
const fly = (want, look, o = {}) => pull(sub(want, me.v).map((v) => v * (o.k || 3.2)), look, o);
const to = (p, v, o = {}) => {
  const d = sub(p, me.p),
    l = len(d) || 1,
    s = o.ram ? v : Math.min(v, l * 0.45 + 0.6);
  fly(d.map((c) => (c / l) * s), o.look || d, o);
  return l;
};
let Z = null; // his line for this drone
// the line: through the middle of every opening, straight through the walls, and round where it turns
function line(k) {
  const S = G.story,
    pts = [{ p: START[k].slice(0, 3), v: START[k][3] }];
  for (const g of GATES[k]) {
    const [x, y, z] = g.at,
      o = [0, gauss() * K.aim * 0.55, gauss() * K.aim],
      e = 0.5;
    if (g.dir) for (const s of [-1, 1]) pts.push({ p: [x + s * g.dir * e, y + o[1], z + o[2]], v: g.v, id: g.id, g, last: s > 0 });
    else pts.push({ p: [x - 1.5, y + o[1] * 2, z - 7.6], v: g.v, id: g.id }, { p: [x + 0.6, y, z], v: g.v, id: g.id }, { p: [x - 1.5, y + o[1], z + 7.6], v: g.v, id: g.id });
  }
  const l = pts[pts.length - 1];
  pts.push({ p: [l.p[0] - 9, k === 'in' ? 8.9 : 1.9, l.p[2]], v: k === 'in' ? 9 : 3 });
  const w = pts.map((q) => S.h.w(...q.p));
  // a smooth curve: Hermite between the points, with the speed of time taken from the distance
  const c = [];
  for (let i = 0; i < w.length - 1; i++) {
    const a = w[Math.max(0, i - 1)],
      b = w[i],
      d = w[i + 1],
      e = w[Math.min(w.length - 1, i + 2)],
      L = len(sub(d, b)),
      dir = (u, v) => {
        const t = sub(v, u),
          m = len(t) || 1;
        return t.map((q) => (q / m) * L);
      },
      m0 = i ? dir(a, d) : dir(b, d),
      m1 = dir(b, e),
      n = Math.max(1, Math.round(L / 0.25));
    for (let j = 0; j < n; j++) {
      const t = j / n,
        t2 = t * t,
        t3 = t2 * t;
      c.push({ p: b.map((q, x) => (2 * t3 - 3 * t2 + 1) * q + (t3 - 2 * t2 + t) * m0[x] + (-2 * t3 + 3 * t2) * d[x] + (t3 - t2) * m1[x]), v: pts[i].v + (pts[i + 1].v - pts[i].v) * t, id: pts[i + 1].id });
    }
  }
  return { k, c, i: 0, n: G.sent, late: Object.fromEntries(GATES[k].map((g) => [g.id, R() < K.late])) };
}
const speed = {};
function follow(S) {
  const k = S.ph;
  if (!Z || Z.k !== k || Z.n !== G.sent) {
    const go = Z && Z.n === G.sent && Z.k === 'in'; // straight on with the same drone
    Z = line(k);
    void go;
  }
  const C = Z.c;
  // the last bag: brake from the iron door on, and down over the blanket
  if (k === 'down') {
    const e = S.h.w(PAD.x, 0.75, PAD.z);
    if (me.p[0] - e[0] < 8.5 && Math.abs(me.p[1] - e[1]) < 2.5) return void fly([cl((e[0] - me.p[0]) * 1.1, -7, 3), cl((e[1] - me.p[1]) * 1.6, -2.5, 2.5), cl((e[2] - me.p[2]) * 1.8, -3, 3)], [-1, 0, 0]);
  }
  // where he is on it
  let b = 1e9,
    at = Z.i;
  for (let i = Z.i; i < Math.min(C.length, Z.i + 60); i++) {
    const d = len(sub(C[i].p, me.p));
    if (d < b) (b = d), (at = i);
  }
  Z.i = at;
  const sp = Math.max(4, len(me.v)),
    v = C[at].v * K.v,
    late = Z.late[C[at].id] ? 0.55 : 1,
    ahead = (m) => C[Math.min(C.length - 1, at + Math.round(m / 0.25))].p,
    n = ahead(sp * 0.36 * late + 0.6), // the point he steers for
    f = ahead(sp * 0.75 + 2), // and what he looks at
    d = sub(n, me.p),
    l = len(d) || 1,
    // the way the line bends, so that he leans into it before he is there
    t0 = sub(ahead(1.2), C[at].p),
    t1 = sub(ahead(2.4 + sp * 0.12), ahead(1.2 + sp * 0.12)),
    m0 = len(t0) || 1,
    m1 = len(t1) || 1,
    bend = t0.map((q, i) => ((t1[i] / m1 - q / m0) / (1.2 + sp * 0.12)) * v * v * 0.55 * late);
  const want = d.map((c) => (c / l) * v),
    a = sub(want, me.v).map((c, i) => c * 4.2 + bend[i]);
  pull(a, sub(f, me.p), { lean: 17 });
}
// a line that is not in or down: through these openings, and then at something. up: the heights are over the ground
function run(S, k, from, end, v, z) {
  if (!Z || Z.k !== k || Z.n !== G.sent) Z = { k, n: G.sent, i: 0, off: GATES[from].map(() => [gauss() * K.aim * 0.55, gauss() * K.aim]) };
  const p = [me.p[0] - S.h.x, me.p[1] - S.h.y, me.p[2] - S.h.z],
    l = GATES[from],
    pts = Z.pts ||= l.flatMap((g, i) => {
      const y = g.at[1] + (g.up ? S.h.gy(g.at[0], g.at[2]) : 0) + Z.off[i][0];
      return g.z ? [[g.at[0] + Z.off[i][1], y, g.at[2] + 0.6], [g.at[0] + Z.off[i][1], y, g.at[2] - 0.6]] : [[g.at[0] + 0.7, y, g.at[2] + Z.off[i][1]], [g.at[0] - 0.5, y, g.at[2] + Z.off[i][1]]];
    }),
    gone = (q) => (z ? p[2] < q[2] + 0.1 : p[0] < q[0] + 0.1);
  while (Z.i < pts.length && (gone(pts[Z.i]) || (z ? 0 : 0))) Z.i++;
  const e = end && end();
  if (Z.i >= pts.length) {
    if (!e) return to(me.p, 1);
    const d = sub(e, me.p);
    return pull(sub(d.map((c) => (c / (len(d) || 1)) * v * K.v), me.v).map((c) => c * 4.5), d, { lean: 19 });
  }
  // onto the line of the next opening early, and straight through it
  const n = pts[Z.i],
    sp = Math.max(5, len(me.v)),
    far = z ? p[2] - n[2] : p[0] - n[0],
    t = cl(sp * 0.3 / Math.max(far, 0.4), 0, 1),
    vv = v * K.v,
    T = Math.max(0.16, (far / vv) * 0.72),
    want = z ? [cl((n[0] - p[0]) / T, -6, 6), cl((n[1] - p[1]) / T, -4, 4), -vv] : [-vv, cl((n[1] - p[1]) / T, -4, 4), cl((n[2] - p[2]) / T, -7, 7)];
  void t;
  pull(sub(want, me.v).map((c, i) => c * (i === 1 ? 5 : 4.6)), z ? [0, 0, -1] : [-1, 0, want[2] / vv / 2], { lean: 17 });
}
const slit = (S) => run(S, 'slit', 'slit', () => S.h.w(-36.5, S.h.gy(-34, -14) + 1.5, -14), 12.5);
function chain(S) {
  const m = S.marks[0] && S.marks[0].u;
  if (!m) return to(me.p, 1);
  const a = G.sent,
    at = (h) => () => [m.x + Math.sin(m.yaw || 0) * (m.v || 0) * 0.25, m.y + h, m.z + Math.cos(m.yaw || 0) * (m.v || 0) * 0.25];
  void a;
  if (S.marks[0].label === 'Machine gun') return run(S, 'back', 'back', at(1.3), 11.5);
  if (S.marks[0].label === 'Gun car') return run(S, 'door', 'door', at(1.1), Z && Z.k === 'door' && Z.i >= 2 ? 13 : 8, 1);
  run(S, 'chase', 'slit', at(1), 13);
}
// the man on foot is caught on the way, wherever he is: the openings behind him are of no interest
const catching = (S) => {
  const m = S.marks[0] && S.marks[0].u;
  if (m && S.marks[0].label === 'Charge' && Z && Z.k === 'chase' && me.p[0] - m.x < 7 && me.p[0] > m.x - 1) {
    const d = sub([m.x, m.y + 1, m.z], me.p);
    return pull(sub(d.map((c) => (c / (len(d) || 1)) * 12), me.v).map((c) => c * 4.5), d, { lean: 19 });
  }
  chain(S);
};
const PART = { in: follow, down: follow, slit, out: catching };
export const parts = PART;
function decide(S) {
  if (old.n !== G.sent) (old.length = 0), (old.n = G.sent);
  see();
  if (skill === 'idle') fly([0, 0, 0], null);
  else if (PART[S.beat.id]) PART[S.beat.id](S);
  hands();
}
function step() {
  const S = G.story;
  G.input.poll();
  if (S && !G.q.dead && !G.ops.launch.hold) decide(S);
  else {
    st.r = st.p = st.y = 0;
    st.t = G.q.hover + (S && S.t % 0.4 < 0.2 ? 0.06 : 0);
  }
  if (globalThis.onStep) globalThis.onStep();
  G.fly(1 / 60);
}
export { step, st };
G.set.mode = flat ? 'angle' : 'acro';
if (process.argv[1].endsWith('pilot.mjs')) {
  const N = +(opt.n || 10),
    tally = {},
    T = [],
    where = {},
    via = {};
  let won = 0,
    used = 0;
  // where he was when it was lost, and how fast he goes through each opening
  let pp = null;
  globalThis.onStep = () => {
    const S = G.story,
      l = GATES[S.ph];
    if (!l || G.q.dead) return void (pp = null);
    const p = [G.q.p[0] - S.h.x, G.q.p[1] - S.h.y, G.q.p[2] - S.h.z];
    if (pp)
      for (const g of l)
        if (g.dir && (pp[0] - g.at[0]) * (p[0] - g.at[0]) <= 0 && Math.abs(p[2] - g.at[2]) < 3 && Math.abs(p[1] - g.at[1]) < 3) {
          const e = (via[g.id] ||= { n: 0, v: 0, z: 0, y: 0 });
          e.n++;
          e.v += G.q.speed * 3.6;
          e.z += (p[2] - g.at[2]) ** 2;
          e.y += (p[1] - g.at[1]) ** 2;
        }
    pp = p;
  };
  const D = process.env.DRONES; // other numbers of drones in the four parts, to try them: DRONES=3,3,3,4
  if (D) G.start('blood');
  if (D) D.split(',').forEach((n, i) => (G.story.def.beats[i].drones = +n));
  for (let i = 0; i < N; i++) {
    G.camp.from = part === 'whole' ? null : { id: 'blood', beat: part, m: { deg: 5.6 } };
    G.camp.mem.d.at = null;
    G.start('blood');
    G.set.mode = flat ? 'angle' : 'acro';
    Z = null;
    old.length = 0;
    let why = '',
      log = 0,
      held = null,
      seen = G.story.beat.id;
    for (let t = 0; t < 60 * 400; t++) {
      step();
      const S = G.story;
      if (G.lost && G.lost !== held) {
        const p = [G.lost.p[0] - S.h.x, G.lost.p[1] - S.h.y, G.lost.p[2] - S.h.z],
          l = GATES[S.ph] || [],
          g = l.map((g) => [len(sub(g.at, p)), g.id]).sort((a, b) => a[0] - b[0])[0],
          w = S.why === 'given' ? null : `${S.ph}: ${S.why && S.why !== '' ? S.why : G.lost.why} by ${g ? g[1] : ''}`;
        if (w) where[w] = (where[w] || 0) + 1;
        if (say && w) console.log(S.t.toFixed(1), w, p.map((v) => v.toFixed(1)).join(' '), S.deg.toFixed(1));
      }
      held = G.lost;
      if (say) for (; log < S.log.length; log++) if (!/radio|: |nearmiss|blast/.test(S.log[log][2])) console.log(S.log[log][0].toFixed(1), S.log[log][1], S.log[log][2], G.left);
      if (S.beat.id !== seen) (tally['past ' + seen] = (tally['past ' + seen] || 0) + 1), (seen = S.beat.id);
      if (S.failed) {
        why = S.failed.o.id;
        break;
      }
      if (S.over || (part !== 'whole' && S.beat.id !== part)) {
        why = 'won';
        break;
      }
    }
    if (why === 'won') won++;
    used += G.sent;
    const k = part === 'whole' && why !== 'won' ? G.story.beat.id + ':' + why : why;
    tally[k] = (tally[k] || 0) + 1;
    T.push(+G.story.t.toFixed(0));
    G.toMenu();
  }
  console.log(part, skill, 'won', won, 'of', N, JSON.stringify(tally), 'seconds', T.join(' '), 'drones a run', (used / N).toFixed(1));
  console.log(Object.entries(where).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + n).join(', '));
  if (A.includes('gates')) for (const [k, e] of Object.entries(via)) console.log(k.padEnd(12), (e.v / e.n).toFixed(0), 'km/h', 'beside', Math.sqrt(e.z / e.n).toFixed(2), 'over or under', Math.sqrt(e.y / e.n).toFixed(2), 'n', e.n);
  process.exit(0);
}
void HOOK;
