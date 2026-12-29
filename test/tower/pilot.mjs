// An acro pilot for High Rise. He flies with the sticks only and errs like a person: he sees everything a moment late, his hands wander,
// he aims a little beside what he aims at, and it is worse the less he knows the mission.
//   node test/tower/pilot.mjs [part or whole] [skill: first | knows | clean | idle | straight | angle] [n=10] [seed=1] [v: tell what happens]
import { boot } from '../sim/sim.mjs';
const A = process.argv.slice(2),
  opt = Object.fromEntries(A.filter((a) => a.includes('=')).map((a) => a.split('='))),
  [part = 'whole', skill = 'knows'] = A.filter((a) => !a.includes('=') && a !== 'v'),
  say = A.includes('v'),
  seed = +(opt.seed || 1);
await boot({ seed, code: process.env.SIMPACK });
// think: seconds he hangs still when there is something new to understand. slips: wrong movements of the hand per second.
// dive: how far beside he comes down after a long dive, one standard deviation in metres.
// loop: how many metres he misjudges a loop by, one standard deviation. lag: seconds behind. hand: how much the sticks wander. aim: metres beside. v: how hard he flies. wits: chance of doing the clever thing
export const SKILL = {
  clean: { dive: 0, think: 0, slips: 0, loop: 0, lag: 0, hand: 0, aim: 0, v: 1 },
  knows: { dive: 1.1, think: 0.7, slips: 0.07, loop: 1.5, lag: 0.13, hand: 0.05, aim: 0.45, v: 1 },
  first: { dive: 2, think: 2.4, slips: 0.16, loop: 2.6, lag: 0.2, hand: 0.1, aim: 0.8, v: 0.85 },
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
  if (a[1] < 1.2) a[1] = 1.2;
  const L = len(a),
    n = a.map((v) => v / L),
    d = look ? Math.atan2(-look[0], -look[2]) : null,
    e = cross(me.u, n);
  st.p = -inv(cl(dot(e, me.r) * 560, -500, 500));
  st.r = inv(cl(dot(e, me.f) * 560, -500, 500));
  const yaw = Math.atan2(-me.f[0], -me.f[2]);
  st.y = d === null ? 0 : -inv(cl(Math.atan2(Math.sin(d - yaw), Math.cos(d - yaw)) * 190, -260, 260));
  st.t = cl(q.hover * Math.pow((L * Math.max(0.1, dot(me.u, n))) / g, 0.6), 0, 1);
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
const to = (p, v, o = {}) => {
  const d = sub(p, me.p),
    l = len(d) || 1,
    s = Math.min(v, l * (o.near || 9) * 0.45 + 0.6);
  fly(o.ram ? d.map((c) => (c / l) * v) : d.map((c) => (c / l) * s), o.look || d, o);
  return l;
};

// ---- the four parts ----
const Y = 91.2;
let B = null; // his plan for this drone
const plan = () => ({ n: G.sent, i: 0, t: 0, off: [gauss() * K.aim, gauss() * K.aim * 0.5, gauss() * K.aim], dv: [gauss() * 1.7 * K.dive, gauss() * 1.7 * K.dive], ph: 0 });
const loc = (h, p) => {
  const x = p[0] - h.x,
    z = p[2] - h.z;
  return [x * h.c - z * h.s, p[1] - h.y, x * h.s + z * h.c];
};
function route(h, pts, v, end) {
  // through the points, and then at the end
  while (B.i < pts.length) {
    const w = h.w(...pts[B.i]),
      l = len(sub(w, me.p));
    if (l < 1.5) {
      B.i++;
      continue;
    }
    // slower into a corner
    const nx = pts[B.i + 1] ? h.w(...pts[B.i + 1]) : end;
    let k = 1;
    if (nx) {
      const a = sub(w, me.p),
        b = sub(nx, w);
      k = 0.35 + 0.65 * Math.max(0, dot(a, b) / (len(a) * len(b) || 1));
    }
    const sp = Math.min(v, v * k + l * 1.6);
    return to(w, sp, { ram: 1, look: l < 3 && nx ? sub(nx, me.p) : null });
  }
  return to(end.map((c, i) => c + B.off[i]), v * 1.25, { ram: 1 });
}
const FAR = (S) => route(S.h, [[2, Y + 1.8, 10.2], [-8.6, Y + 1.8, 9.4], [-9.2, Y + 1.8, 1], [-9.4, Y + 1.8, -7.4], [-9.4, Y + 5.2, -8.4]], 7 * K.v, up(foeAt(S), 1.1));
const FLOORS = [
  (S) => route(S.h, [], 9 * K.v, up(foeAt(S), 1.1)),
  // round the edge of the hole in the ceiling
  (S) => route(S.h, [[8, Y + 1.8, 10.2], [7.2, Y + 1.8, 4], [8.6, Y + 1.7, -1.6], [9.6, Y + 5.2, -3.4]], 6 * K.v, up(foeAt(S), 1.1)),
  (S) => route(S.h, [[3.6, Y + 1.5, 9.4], [2.8, Y - 2, 9.3]], 6 * K.v, up(foeAt(S), 1.1)),
  (S) => route(S.h, [[1, Y + 1.8, 10.6], [-2.3, Y + 1.8, 12], [-4, Y + 2.4, 17], [-20, Y + 4, 21]], 9 * K.v, up(foeAt(S), 1)),
];
const foeAt = (S) => S.foes.find((f) => f.alive && f.on1).m,
  up = (m, h) => [m.x, m.y + h, m.z];
function floors(S) {
  const f = S.foes.filter((f) => f.on1),
    i = f.findIndex((a) => a.alive);
  if (i < 0) return to(S.h.w(6, Y + 1.8, 10.4), 3);
  if (B.for !== i) (B.for = i), (B.i = 0);
  const p = loc(S.h, me.p);
  // still on the floor below after the last one
  if (p[1] < Y - 0.5 && i !== 2) return route(S.h, [[2.8, Y - 2.2, 9.3], [3.2, Y + 1.8, 9.6]], 5 * K.v, S.h.w(3, Y + 1.8, 9.8));
  if (p[1] > Y + 3.6 && i === 2 && B.i === 0) return route(S.h, [[9.6, Y + 5, -4], [9.4, Y + 1.7, -3]], 5 * K.v, S.h.w(8, Y + 1.8, 4));
  [FLOORS[0], FLOORS[1], FLOORS[2], FAR, FLOORS[3]][i](S);
}
function dive(S, m, high) {
  // out of the window, nose down, and steer with the tilt while it falls
  const p = loc(S.h, me.p),
    e = loc(S.h, [m.x, m.y + high, m.z]);
  if (!B.ph) {
    if (p[1] < 60) B.ph = 2;
    else if (p[2] < 15.4 && p[1] > 60) return to(S.h.w(7, Y + 1.7, 22), (e[2] < 32 ? 5 : 8.5) * K.v, { ram: 1 });
    B.ph = B.ph || 1;
  }
  if (B.low === undefined) B.low = p[1] < 30;
  if (B.low) {
    // from the ground: high over the square first, and down on it when it is nearly below
    const a = Math.hypot(m.x - me.p[0], m.z - me.p[2]);
    if (a > 13 && !B.go2) return to([m.x, m.y + 24, m.z], 16 * K.v, { ram: 1 });
    B.go2 = 1;
  }
  const d = [m.x + B.dv[0] - me.p[0], m.y + high - me.p[1], m.z + B.dv[1] - me.p[2]],
    drop = Math.max(0.5, -d[1]),
    lead = m.v || 0;
  // seconds until he is down there, and the way sideways he needs
  const t = Math.max(0.35, drop / Math.max(9, -me.v[1])),
    vx = d[0] / t + Math.sin(m.yaw) * lead,
    vz = d[2] / t + Math.cos(m.yaw) * lead;
  void e;
  fly([vx, -24 * K.v, vz], [vx, 0, vz], { k: 1.6, lean: 9 });
}
function drop(S) {
  if (!S.tank || !S.tank.alive) return to(S.h.w(6, 30, 40), 6);
  dive(S, S.tank, 2.4);
}
function loop(S) {
  const M = S.mk,
    p = loc(M, me.p),
    v = loc({ x: 0, y: 0, z: 0, c: M.c, s: M.s }, me.v);
  if (S.beat.id !== 'loop' || !S.where) return to(me.p, 1);
  if (!B.set) {
    B.set = 1;
    B.from = -6 + gauss() * K.aim * 1.1;
    B.wide = gauss() * 1.7 * K.loop * 0.6;
    B.cz = gauss() * 1.7 * K.loop * 0.8;
    B.go = 1 + gauss() * K.hand * 1.5;
    
  }
  if (flat) return pop(S, M, p);
  if (B.ph === 0) {
    if (p[2] < B.from) return to(M.w(0, 1.9, 6), 10.5 * K.v, { ram: 1 });
    B.ph = 1;
    B.la = undefined;
  }
  if (B.ph === 1) {
    // nose up under the hole, straight up through it, then round an arc from the one hole to the other
    // one arc from level to straight up under the hole, and a second one, a little wider, from the one hole to the other
    const low = p[1] < 11.4 && v[1] > -2 && p[2] > -7.5,
      cz = low ? -6 : -6.6 + B.cz,
      far = cl(Math.atan2(p[1] - 11.4, p[2] - cz) / 3, 0, 1),
      r = low ? 6.1 : (B.r0 ||= Math.hypot(p[1] - 11.4, p[2] - cz)) * (1 - far) + (6.9 + B.wide) * far,
      cy = low ? Math.max(7.9, p[1] * 0.75) : 11.4;
    let a; // the acceleration he pulls for, in the frame of the market
    {
      const y = p[1] - cy,
        z = p[2] - cz,
        d = Math.hypot(y, z) || 1,
        n = [y / d, z / d],
        sp = (low ? 11 : 11.8) * B.go,
        vr = v[1] * n[0] + v[2] * n[1],
        vt = v[2] * n[0] - v[1] * n[1], // backwards over the top is minus
        c = -(vt * vt) / r - ((d - r) * 5 + vr * 3.5) * (low ? 1 : Math.min(1, far * 1.6)),
        f = (-sp - vt) * 1.5;
      a = [-p[0] * 3 - v[0] * 3, c * n[0] - f * n[1] + 9.81, c * n[1] + f * n[0]];
      if (p[2] < -9 && v[1] < -2 && p[1] < 12.6) return (B.ph = 2), void (B.i = 0);
    }
    const w = [a[0] * M.c + a[2] * M.s, a[1], -a[0] * M.s + a[2] * M.c],
      L = Math.max(3, len(w)),
      u = w.map((c) => c / L),
      e = cross(me.u, u);
    let ew = dot(e, me.r);
    if (dot(me.u, u) < 0) ew = Math.sign(ew || 1);
    st.p = -inv(cl(ew * 560, -520, 520));
    st.r = inv(cl(dot(e, me.f) * 420, -300, 300));
    st.y = 0;
    st.t = cl(G.q.hover * Math.pow((L * Math.max(0.05, dot(me.u, u))) / 9.81, 0.6), 0, 1);
    return;
  }
  inside(S, M, p);
}
// up through the hole, level over the roof, and down again: what one does without ACRO
function pop(S, M, p) {
  if (B.ph === 2 || (p[2] < -8 && p[1] < 10.6 && p[1] > 4)) return (B.ph = 2), inside(S, M, p);
  if (B.ph === 0) return p[2] < -1.4 ? to(M.w(0, 1.9, 0.4), p[2] < -8 ? 9 : 4, { ram: 0, look: sub(M.w(0, 2, 9), me.p) }) : ((B.ph = 1), 0);
  if (B.ph === 1) return p[1] < 12.3 ? to(M.w(0, 13.4, 0), 9, { look: sub(M.w(0, 13, 9), me.p) }) : ((B.ph = 1.5), 0);
  if (Math.abs(p[2] + 13.5) > 1.6) return to(M.w(0.3, 12.9, -13.5), 9, { look: sub(M.w(0.3, 13, 9), me.p) });
  to(M.w(0.3, 8, -13.5), 5, { look: sub(M.w(0.3, 8, 9), me.p) });
}
function inside(S, M, p) {
  if (B.i === 0 && !B.caught && !flat) {
    const vy = (me.v[1] + me.now[1]) / 2;
    if (vy > -3) return void (B.caught = 1);
    // the catch
    fly([0, 0, 0], sub(M.w(0.3, 6, 9), me.p), { k: 7 });
    st.t = Math.max(st.t, 0.8 * Math.max(0, me.u[1]));
    return;
  }
  route(M, [[0.5, 6.2, -14], [5, 6, -20.4], [5, 5.9, -24.8], [-4.8, 5.9, -24.8], [-5, 5.8, -28.4]], 5.5 * K.v, M.w(2.6, 4.7, -31.4));
  void p;
}
function fall(S) {
  if (!S.truck || !S.truck.alive) return to(S.h.w(-20, 40, 60), 6);
  dive(S, S.truck, 1.8);
}
const PART = { floors, drop, loop, fall };

// ---- a run ----
// one step of thinking: the sticks in st
function decide(S) {
  if (!B || B.n !== G.sent) (B = plan()), (old.length = 0);
  see();
  if (skill === 'idle') fly([0, 0, 0], null);
  else if (skill === 'straight') fly([Math.sin(me.y || 0), 0, 0].map((_, i) => (old[0].f[i] * 9) * (i === 1 ? 0 : 1)), null);
  else if (PART[S.beat.id]) {
    // something new: another one to find, or a room he comes into for the first time
    const k = S.beat.id + (S.beat.id === 'floors' ? S.foes.filter((f) => !f.alive).length : S.beat.id === 'drop' ? S.tank && S.tank.alive && S.tank.z.toFixed(0) < 0 : S.inB || 0);
    if (k !== news) (news = k), (wait = K.think * (0.6 + R() * 0.8));
    if ((wait -= 1 / 60) > 0) fly([0, 0, 0], null);
    else PART[S.beat.id](S);
  }
  hands();
}
function step() {
  const S = G.story;
  G.input.poll();
  if (S && !G.q.dead && !G.ops.launch.hold) {
    decide(S);
  } else {
    // ready on the throttle: hovering is what takes it over
    st.r = st.p = st.y = 0;
    st.t = G.q.hover + (S && S.t % 0.4 < 0.2 ? 0.06 : 0);
  }
  if (globalThis.after) globalThis.after();
  G.fly(1 / 60);
}
export { step, st };
G.set.mode = flat ? 'angle' : 'acro';
const N = +(opt.n || 10),
  tally = {},
  T = [],
  H = [];
let won = 0;
if (process.argv[1].endsWith('pilot.mjs')) {
  for (let i = 0; i < N; i++) {
    G.camp.from = part === 'whole' ? null : { id: 'tower', beat: part, m: { legs: 1 } };
    G.camp.mem.d.at = null;
    G.start('tower');
    G.set.mode = flat ? 'angle' : 'acro';
    let t = 0,
      why = '',
      log = 0,
      seen = G.story.beat.id;
    for (; t < 60 * 600; t++) {
      step();
      const S = G.story;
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
    const k = part === 'whole' && why !== 'won' ? G.story.beat.id + ':' + why : why;
    tally[k] = (tally[k] || 0) + 1;
    T.push(+(G.story.t).toFixed(0));
    H.push(+G.story.hold.toFixed(2));
    if (say) console.log('=>', why, G.story.t.toFixed(1), 'sent', G.sent);
    G.toMenu();
  }
  console.log(part, skill, 'won', won, 'of', N, JSON.stringify(tally), 'seconds', T.join(' '), 'left', H.join(' '));
  process.exit(0);
}
