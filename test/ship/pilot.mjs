// A pilot for Dead Water. He flies with the sticks only, on lines that belong to the ship (and move with it) or to the water.
//   node test/ship/pilot.mjs [part or whole] [skill: first | knows | clean | angle] [n=10] [seed=1] [v: tell what happens]
import { hands } from './hands.mjs';
import { LOOSE, TARGET, slide } from '../../src/story/shipplan.js';
export function pilot(skill = 'clean', seed = 1, opt = {}) {
  const H = hands(opt, skill, seed),
    { K, st, cl, sub, len, gauss, R } = H,
    late = skill === 'first' ? 1 : 0; // the first times he goes where the opening is, and not where it will be
  // the middle of the larger side of a lane with something loose in it, dt seconds from now
  const gap = (S, id, dt) => {
    const o = LOOSE[id],
      x = slide(o, S.ship.t + (late ? Math.min(dt, 0.5) : dt));
    if (id === 'door') return (-3.3 + (x - 1.05)) / 2;
    return x > o.x ? (o.x - 2.7 + x - 1.22) / 2 : (o.x + 2.7 + x + 1.22) / 2;
  };
  // s: in the frame of the ship. g: he can be beside the middle of it. id: the opening moves. v: metres a second
  const V = skill === 'angle' ? 0.76 : 1; // in ANGLE he leans less, and must take the lanes slower
  const LINES = {
    lanes: [
      { s: [-19, 13, -110], v: 14 },
      { s: [-15.5, 11, -66], v: 13 },
      { s: [-12, 10, -50], v: 12 },
      { s: [-9.8, 9.2, -41.5], v: 11 },
      { s: [-3.93, 8.7, -29.6], v: 11, g: 1 },
      { s: [-3.93, 8.7, -22.8], v: 11, g: 1 },
      { s: [0, 9.1, -15.4], v: 10.5, g: 1, id: 'stack' },
      { s: [0, 9.1, -8.8], v: 10.5, g: 1, id: 'stack' },
      { s: [0, 9, -4.2], v: 11, g: 1, id: 'sling' },
      { s: [0, 9, 2.4], v: 12, g: 1, id: 'sling' },
      { s: [0, 10.9, 24.6], v: 14 },
    ],
    down: [
      { s: [-6.5, 18.6, 74], v: 13 },
      { s: [-4.6, 14.4, 44], v: 12 },
      { s: [-2.7, 11.4, 26], v: 11 },
      { s: [-0.4, 6.8, 15.6], v: 10, g: 0.6 },
      { s: [0.4, 0.8, 7.4], v: 9.5 },
      { s: [1.3, -1.4, 1.6], v: 10, g: 1 },
      { s: [1.3, -1.6, -4.6], v: 10.5, g: 1 },
      { s: [-2.2, -2, -9.6], v: 10.5, g: 1 },
      { s: [-2.2, -2.2, -14.6], v: 10.5, g: 1 },
      { s: [0, -3.1, -21.4], v: 9.5, g: 0.6, id: 'door' },
      { s: [0, -3.1, -22.6], v: 9.5, g: 0.6, id: 'door' },
      { s: [-3.7, -2.75, -27.2], v: 9.5, g: 1 },
      { s: [-3.7, -2.6, -28.4], v: 9.5, g: 1 },
      { s: [-4.5, 0.5, -35.4], v: 9.5, g: 1 },
      { s: [-4.5, 0.7, -41.2], v: 10, g: 1 },
      { s: [-3.9, 0.9, -43.6], v: 10 },
      { s: [-0.7, 1.5, -47.2], v: 10 },
    ],
  };
  let L = null,
    P = 0,
    key = '',
    last = null;
  const eta = (S, q) => Math.max(0, (Math.abs(q.s[2] - S.ship.local(H.me().p)[2]) - 1) / q.v / V),
    pt = (S, q) => S.ship.world(q.id ? gap(S, q.id, eta(S, q)) + q.o[0] : q.s[0] + q.o[0], q.s[1] + q.o[1], q.s[2]);
  function on(S, W, u) {
    u = cl(u, 0, L.length - 1.001);
    const i = Math.floor(u),
      t = u - i,
      g = (k) => W[cl(k, 0, L.length - 1)],
      [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)],
      l = len(sub(c, b)) || 1,
      way = (p, q) => {
        const e = sub(q, p),
          m = len(e) || 1;
        return e.map((v) => (v / m) * l);
      },
      m0 = i ? way(a, c) : way(b, c),
      m1 = i < L.length - 2 ? way(b, d) : way(b, c),
      t2 = t * t,
      t3 = t2 * t;
    return b.map((q, x) => (2 * t3 - 3 * t2 + 1) * q + (t3 - 2 * t2 + t) * m0[x] + (-2 * t3 + 3 * t2) * c[x] + (t3 - t2) * m1[x]);
  }
  const fresh = (S) => {
    const k = S.beat.id + G.sent + ' ' + S.tries;
    if (key === k && last === S) return false;
    key = k;
    last = S;
    P = 0;
    L = (LINES[S.beat.id] || []).map((q) => ({ ...q, o: [gauss() * K.aim * (q.g || 0), gauss() * K.aim * 0.55 * (q.g || 0)] }));
    for (let i = 1; i < L.length; i++) if (L[i].g && L[i - 1].g && Math.abs(L[i].s[2] - L[i - 1].s[2]) < 7) L[i].o = L[i - 1].o; // straight through
    return true;
  };
  function follow(S) {
    fresh(S);
    const me = H.me(),
      W = L.map((q) => pt(S, q));
    let b = 1e9,
      u0 = P;
    for (let u = P; u < P + 0.7; u += 0.02) {
      const d = len(sub(on(S, W, u), me.p));
      if (d < b) (b = d), (u0 = u);
    }
    P = u0;
    const i = Math.floor(P),
      wind = G.world.wind,
      seg = (n) => len(sub(W[cl(n + 1, 0, L.length - 1)], W[cl(n, 0, L.length - 1)])) || 1,
      go = (m) => {
        let u = P,
          l = m;
        for (let n = i; n < L.length; n++) {
          const s = seg(n),
            r = (Math.floor(u) + 1 - u) * s;
          if (l < r) return u + l / s;
          l -= r;
          u = Math.floor(u) + 1;
        }
        return u;
      },
      sp = Math.max(5, len(me.v)),
      v = L[cl(i + 1, 0, L.length - 1)].v * K.v * (S.beat.id === 'lanes' ? V : 1),
      p0 = on(S, W, P),
      n = on(S, W, go(sp * 0.3 + 0.5)),
      f = on(S, W, go(sp * 0.7 + 2)),
      d = sub(n, me.p),
      l = len(d) || 1,
      a = sub(on(S, W, go(1.2)), p0),
      c = sub(on(S, W, go(2.4 + sp * 0.12)), on(S, W, go(1.2 + sp * 0.12))),
      la = len(a) || 1,
      lc = len(c) || 1,
      bend = a.map((q, x) => ((c[x] / lc - q / la) / (1.2 + sp * 0.12)) * v * v * 0.5),
      air = G.world.sh ?? 1,
      end = i >= L.length - 2 ? 1 : 0;
    const want = end ? sub(W[L.length - 1], me.p).map((q) => (q / (len(sub(W[L.length - 1], me.p)) || 1)) * v) : d.map((q) => (q / l) * v);
    H.pull(sub(want, me.v).map((q, x) => q * 4 + bend[x] + (x === 1 ? 0 : (want[x] * 0.25 - wind[x] * 0.3 * air))), sub(f, me.p), { lean: 18 });
  }
  // along the bottom of a trough, and up at the last moment
  function trough(S) {
    const first = fresh(S),
      me = H.me(),
      h = (x, z) => S.sea.h(x, z),
      [x, , z] = me.p;
    if (first) st.up = 0;
    if (first) st.over = 1.7 + Math.abs(gauss()) * K.aim + (late ? 0.7 : 0);
    const T = S.ship.world(...TARGET.mast);
    if (z < 8 + (late ? 20 : 0) || st.up) {
      st.up = 1;
      const d = sub(T, me.p),
        l = len(d) || 1,
        v = 17 * K.v;
      return H.pull(sub(d.map((q) => (q / l) * v), me.v).map((q) => q * 3.4), d, { lean: 18 });
    }
    // where a wave stands between him and the gun, near him
    const g = S.ship.world(0, 11.1, 24.6);
    let b = -1e9,
      zb = z;
    if (z > 105)
      for (let i = -30; i < 31; i += 5) {
        const p = [x, h(x, z + i) + st.over, z + i];
        let c = -99;
        for (let k = 4; k < 30; k++) {
          const t = k / 30;
          c = Math.max(c, h(g[0] + (p[0] - g[0]) * t, g[2] + (p[2] - g[2]) * t) - (g[1] + (p[1] - g[1]) * t));
        }
        c = Math.min(c, 1.6) - Math.abs(i) * 0.03;
        if (c > b) (b = c), (zb = z + i);
      }
    const y = Math.max(h(x, z), h(x, z - 5), h(x, z + 4)) + st.over,
      tx = z > 150 ? -40 : -19.5,
      v = [cl((tx - x) * 0.5, -6, 6), cl((y - me.p[1]) * 2.6, -5, 7), -cl(20.4 - (zb - z) * 0.3, 14, 27) * K.v];
    H.pull(sub(v, me.v).map((q, i) => (i === 1 ? cl(q * 4, -6, 10) : q * 2.6 + v[i] * 0.2)), [T[0] - x, 0, T[2] - z], { lean: 16 });
  }
  function hunt(S) {
    fresh(S);
    const B = S.fastB,
      me = H.me(),
      d0 = sub([B.x, B.y + 1.3, B.z], me.p),
      t = cl(d0[2] / 9, 0, 1.2) * (late ? 0.4 : 1),
      w = (k) => S.sea.h(me.p[0], me.p[2] + k),
      y = d0[2] > 9 ? Math.max(w(0), w(6), w(12), w(18), w(24) - 1) + 4 + late * 0.4 : B.y + 1.6 + B.vy * t * 0.5,
      d = [d0[0], y - me.p[1], d0[2] + 11 * t],
      l = len(d) || 1,
      v = 22 * K.v;
    H.pull(sub(d.map((q, i) => (q / l) * v + (i === 1 ? 0 : 0)), me.v).map((q, i) => (i === 1 ? cl(q * 3.4, -7, 10) : q * 2.8 + (i === 2 ? 4 : 0))), d, { lean: 18 });
  }
  function land(S) {
    fresh(S);
    const B = S.own,
      me = H.me(),
      p = B.world(0, 1.02, -1.9),
      d = sub(p, me.p),
      f = Math.hypot(d[0], d[2]),
      // down with the deck once he is over it
      ok = f < 0.7 && (late || B.vy > -0.6),
      up = f > 12 ? 4.5 : f > 1.2 ? 2.2 : ok ? -0.5 : 1.3,
      low = Math.max(S.sea.h(me.p[0], me.p[2]), S.sea.h(me.p[0], me.p[2] - 6)) + 2.5,
      vy = cl(((f > 4 ? Math.max(low, p[1] + up) : p[1] + up) - me.p[1]) * 1.5, -3, 4) + (f < 6 ? B.vy * 0.9 : 0),
      k = Math.min(9, f * 0.75) / (f || 1);
    if (f > 12) st.face = d;
    H.pull(sub([d[0] * k, vy, d[2] * k + 1.6], me.v).map((q, i) => q * (i === 1 ? 4.5 : 2.6) - (i === 1 ? 0 : G.world.wind[i] * 0.12)), st.face || d, { lean: 9 });
  }
  const PART = { mast: trough, lanes: follow, down: follow, fast: hunt, home: land };
  // frame: whoever measures the cost runs the picture himself
  function step(frame) {
    const S = G.story;
    if (!frame) G.input.poll();
    if (S && !G.q.dead && G.q.armed && !G.ops.launch.hold && PART[S.beat.id]) {
      if (H.old.n !== G.sent) (H.old.length = 0), (H.old.n = G.sent);
      H.see();
      PART[S.beat.id](S);
      H.hands();
    } else {
      st.r = st.p = st.y = 0;
      st.t = G.q.hover + (S && S.t % 0.4 < 0.2 ? 0.06 : 0);
    }
    if (globalThis.onStep) globalThis.onStep();
    frame ? frame() : G.fly(1 / 60);
  }
  G.set.mode = skill === 'angle' ? 'angle' : 'acro';
  void R;
  return { step, LINES, H, where: () => P };
}
if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('ship/pilot.mjs')) {
  const { boot } = await import('../sim/sim.mjs'),
    A = process.argv.slice(2),
    opt = Object.fromEntries(A.filter((a) => a.includes('=')).map((a) => a.split('='))),
    [part = 'whole', skill = 'knows'] = A.filter((a) => !a.includes('=') && a !== 'v'),
    say = A.includes('v'),
    N = +(opt.n || 10),
    tally = {},
    where = {},
    T = [];
  await boot({ seed: +(opt.seed || 1), code: process.env.SIMPACK });
  let won = 0,
    used = 0;
  const p = pilot(skill, +(opt.seed || 1), opt);
  for (let i = 0; i < N; i++) {
    G.camp.from = part === 'whole' ? null : { id: 'ship', beat: part, m: {} };
    if (opt.whole) G.camp.from = null;
    G.camp.mem.d.at = null;
    G.start('ship');
    G.set.mode = skill === 'angle' ? 'angle' : 'acro';
    let why = 'time',
      log = 0,
      held = null;
    for (let t = 0; t < 60 * 420; t++) {
      p.step();
      const S = G.story;
      if (G.lost && G.lost !== held) {
        const l = S.beat.id === 'home' ? S.own.local(G.lost.p) : S.beat.id === 'fast' ? S.fastB.local(G.lost.p) : S.ship.local(G.lost.p),
          w = `${S.beat.id}: ${S.why || G.lost.why} ${l.map((v) => v.toFixed(0)).join(' ')}`;
        if (opt.w) where[w] = (where[w] || 0) + 1;
        if (say) console.log(S.t.toFixed(1), S.beat.id, S.why || G.lost.why, l.map((v) => v.toFixed(1)).join(' '), 'line', p.where().toFixed(1));
      }
      held = G.lost;
      if (say) for (; log < S.log.length; log++) if (!/radio|: |nearmiss|blast/.test(S.log[log][2])) console.log(S.log[log][0].toFixed(1), S.log[log][1], S.log[log][2], G.left);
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
    const k = why === 'won' ? why : G.story.beat.id + ':' + why;
    tally[k] = (tally[k] || 0) + 1;
    T.push(+G.story.t.toFixed(0));
    G.toMenu();
  }
  console.log(part, skill, 'won', won, 'of', N, JSON.stringify(tally), 'seconds', T.join(' '), 'drones a run', (used / N).toFixed(1));
  if (opt.w) console.log(Object.entries(where).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' x' + n).join('\n'));
  process.exit(0);
}
