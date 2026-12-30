// A pilot for Dead Water. He follows lines whose points belong to the ship (and move with it) or to the water.
//   node test/ship/pilot.mjs show [skill: first | knows | clean | angle]
import { hands } from './hands.mjs';
export function pilot(skill = 'clean', seed = 1, opt = {}) {
  const H = hands(opt, skill, seed),
    { K, st, cl, sub, len } = H;
  // w: over the water at this place. s: in the frame of the ship. v: metres a second there
  const LINES = {
    sea: [
      { w: [-34, 3.6, -165], v: 17 },
      { w: [-30, 3.2, -120], v: 19 },
      { w: [-24, 3.4, -70], v: 19 },
      { w: [-21, 4.6, -20], v: 19 },
      { w: [-21, 6, 30], v: 19 },
      { w: [-13, 8, 74], v: 16 },
      { w: [10, 9, 82], v: 14 },
      { s: [19, 13, 60], v: 15 },
      { s: [9, 16.5, 34], v: 17 },
      { s: [0, 16, 6], v: 17 },
      { s: [-3, 19, -20], v: 16 },
      { s: [-22, 21, -48], v: 16 },
      { s: [-40, 24, -90], v: 16 },
    ],
  };
  let L = null,
    P = 0,
    key = '';
  const at = (S, q) => (q.s ? S.ship.world(...q.s) : [q.w[0], Math.max(S.sea.h(q.w[0], q.w[2]), S.sea.h(q.w[0], q.w[2] - 5) - 0.5) + q.w[1], q.w[2]]);
  // the water he has to clear: the highest of what is under him and what comes in the next second and a half, evened out
  const crest = (S, x, z) => {
    let m = 0;
    for (const [d, k] of [[-6, 0.5], [0, 1], [6, 1], [12, 0.9], [18, 0.7], [24, 0.5]]) m += Math.exp((S.sea.h(x, z + d) - 80) * 0.7) * k;
    return 80 + Math.log(m / 4.6) / 0.7;
  };
  // a point u along the line, u in points
  function on(S, u) {
    u = cl(u, 0, L.length - 1.001);
    const i = Math.floor(u),
      t = u - i,
      g = (k) => {
        const q = L[cl(k, 0, L.length - 1)];
        return q.s ? S.ship.world(...q.s) : [q.w[0], null, q.w[2], q.w[1]];
      },
      [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)],
      cr = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t),
      x = cr(0),
      z = cr(2);
    // over the water he follows the water that is there now
    const y = (q) => (q[1] === null ? crest(S, x, z) + q[3] : q[1]);
    a[1] = y(a), b[1] = y(b), c[1] = y(c), d[1] = y(d);
    return [x, b[1] + (c[1] - b[1]) * t * t * (3 - 2 * t), z];
  }
  function follow(S) {
    const me = H.me(),
      k = S.beat.id;
    if (key !== k + G.sent) (key = k + G.sent), (L = LINES[k]), (P = 0);
    let b = 1e9,
      u0 = P;
    for (let u = P; u < P + 0.7; u += 0.02) {
      const d = len(sub(on(S, u), me.p));
      if (d < b) (b = d), (u0 = u);
    }
    P = u0;
    const i = Math.floor(P),
      wind = G.world.wind,
      seg = (n) => len(sub(at(S, L[cl(n + 1, 0, L.length - 1)]), at(S, L[cl(n, 0, L.length - 1)]))) || 1,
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
      v = L[cl(i + 1, 0, L.length - 1)].v * K.v,
      n = on(S, go(sp * 0.42 + 0.5)),
      f = on(S, go(sp * 0.9 + 2)),
      d = sub(n, me.p),
      l = len(d) || 1;
    H.pull(sub(d.map((c) => (c / l) * v), me.v).map((c, i) => i === 1 ? cl(c * 3.2, -4.5, 9) : c * 2.6 + ( (d[i] / l) * v * 0.55 - wind[i] * 0.3)), sub(f, me.p), { lean: 17 });
  }
  // frame: whoever measures the cost runs the picture himself
  function step(frame) {
    const S = G.story;
    if (!frame) G.input.poll();
    if (S && !G.q.dead && !G.ops.launch.hold && LINES[S.beat.id]) {
      if (H.old.n !== G.sent) (H.old.length = 0), (H.old.n = G.sent);
      H.see();
      follow(S);
      H.hands();
    } else {
      st.r = st.p = st.y = 0;
      st.t = G.q.hover + (S && S.t % 0.4 < 0.2 ? 0.06 : 0);
    }
    if (globalThis.onStep) globalThis.onStep();
    frame ? frame() : G.fly(1 / 60);
  }
  G.set.mode = skill === 'angle' ? 'angle' : 'acro';
  return { step, LINES, H, where: () => P };
}
if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('ship/pilot.mjs')) {
  const { boot } = await import('../sim/sim.mjs'),
    [, , part = 'sea', skill = 'clean'] = process.argv;
  await boot({ seed: 1, code: process.env.SIMPACK });
  G.start('ship');
  const p = pilot(skill, 1);
  for (let i = 0; i < 60 * 18; i++) {
    p.step();
    const q = G.q,
      S = G.story;
    if (i % 30 === 0 || G.lost) console.log((i / 60).toFixed(1), q.p.map((v, i) => (i === 1 ? v - 80 : v).toFixed(1)).join(' '), 'over the water', (q.p[1] - S.sea.h(q.p[0], q.p[2])).toFixed(1), (q.speed * 3.6).toFixed(0), 'km/h', p.where().toFixed(1));
    if (G.lost) {
      console.log('lost', G.lost.why, S.why);
      break;
    }
  }
  process.exit(0);
}
