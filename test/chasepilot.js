// The pilot of test/chase.mjs. Also used in the browser for films: chasePilot(skill, seed), then chaseStep() for every step.
{
  const SK = {
    clean: { lag: 0, hand: 0, aim: 0, slips: 0, v: 27, know: 1 },
    knows: { lag: 0.15, hand: 0.05, aim: 0.55, slips: 0.05, v: 27, know: 1 },
    straight: { lag: 0.15, hand: 0.05, aim: 0.55, slips: 0.05, v: 27, know: 1, line: 25 },
    first: { lag: 0.24, hand: 0.1, aim: 1.05, slips: 0.14, v: 24, know: 0 },
    idle: { lag: 0, hand: 0, aim: 0, slips: 0, v: 0, idle: 1 },
  };
  let K, s2, old, me, drift, slip, P;
  const R = () => (s2 = (s2 * 48271) % 2147483647) / 2147483647,
    gauss = () => (R() + R() + R() + R() - 2) / 0.58,
    cl = (x, a, b) => Math.max(a, Math.min(b, x)),
    sub = (a, b) => a.map((v, i) => v - b[i]),
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    st = { r: 0, p: 0, y: 0, t: 0 };
  const inv = (w) => cl((Math.sign(w) * (-70 + Math.sqrt(4900 + 2400 * Math.abs(w)))) / 1200, -1, 1), // degrees a second to stick
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // window.chaseAcro: the same pilot in a drone that does not level itself
  window.chasePilot = (skill, seed) => {
    K = SK[skill];
    s2 = seed * 7919 + 11;
    old = [];
    drift = { r: 0, p: 0, y: 0, t: 0 };
    slip = { t: 0, r: 0, p: 0 };
    P = { sent: -1 };
    let g = seed * 31 + 7;
    Math.random = () => (g = (g * 48271) % 2147483647) / 2147483647; // the game's own dice, so that what is drawn does not move his hands
    G.set.mode = window.chaseAcro ? 'acro' : 'angle';
    G.input.read = () => ({ ...st, tFull: st.t, arm: null, load: null, reset: null, drop: null, reward: null });
  };
  const see = () => {
    const q = G.q;
    old.push({ p: [...q.p], v: [...q.v], f: q.rotate(0, 0, -1, []), u: q.rotate(0, 1, 0, []) });
    if (old.length > 60) old.shift();
    const o = old[Math.max(0, old.length - 1 - Math.round(K.lag * 60))];
    me = { p: o.p.map((v, i) => v + q.v[i] * K.lag * 0.85), v: o.v, f: q.rotate(0, 0, -1, []), u: q.rotate(0, 1, 0, []), r: q.rotate(1, 0, 0, []) };
  };
  // the velocity he wants and the way he looks, with a drone that levels itself
  const fly = (want, look) => {
    const q = G.q,
      a = sub(want, me.v).map((v) => v * 2.6);
    const air = 0.062 * (q.drag || 1); // he has learned how much lean it takes to hold a speed
    a[0] += want[0] * Math.hypot(want[0], want[2]) * air * 0.35;
    a[2] += want[2] * Math.hypot(want[0], want[2]) * air * 0.35;
    a[1] = Math.max(1.5, a[1] + 9.81);
    const h = Math.hypot(a[0], a[2]);
    if (h > 14) (a[0] *= 14 / h), (a[2] *= 14 / h);
    const yaw = Math.atan2(-me.f[0], -me.f[2]),
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      d = Math.atan2(-look[0], -look[2]) - yaw;
    st.p = cl((Math.atan2(-(a[0] * s + a[2] * c), a[1]) * 57.3) / 55, -1, 1);
    st.r = cl((Math.atan2(a[0] * c - a[2] * s, a[1]) * 57.3) / 55, -1, 1);
    st.y = cl(-Math.atan2(Math.sin(d), Math.cos(d)) * 1.3, -0.8, 0.8);
    st.t = cl(q.hover * Math.pow(Math.hypot(...a) / 9.81, 0.6) , 0, 1);
    if (window.chaseAcro) {
      // the stick is how fast it turns: he turns the thrust to where he wants it, and stops it there
      const L = Math.hypot(...a),
        n = a.map((v) => v / L),
        e = cross(me.u, n);
      st.p = -inv(cl(dot(e, me.r) * 560, -500, 500));
      st.r = inv(cl(dot(e, me.f) * 560, -500, 500));
      st.y = -inv(cl(Math.atan2(Math.sin(d), Math.cos(d)) * 190, -260, 260));
      st.t = cl(q.hover * Math.pow((L * Math.max(0.1, dot(me.u, n))) / 9.81, 0.6), 0, 1);
    }
    if (R() < K.slips / 60) (slip.t = 0.3), (slip.r = gauss() * 0.6), (slip.p = gauss() * 0.6);
    if ((slip.t -= 1 / 60) > 0) (st.r += slip.r), (st.p += slip.p);
    for (const k in drift) drift[k] += -drift[k] * 0.05 + gauss() * K.hand * 0.19;
    st.r = cl(st.r + drift.r, -1, 1);
    st.p = cl(st.p + drift.p, -1, 1);
    st.t = cl(st.t + drift.t * 0.3, 0, 1);
  };
  const think = () => {
    const S = G.story,
      q = me.p;
    if (P.sent !== G.sent) P = { sent: G.sent, t: 0, e: [gauss() * K.aim, gauss() * K.aim * 0.5, gauss() * K.aim], side: R() < 0.5 ? -1 : 1, pass: 0 };
    P.t += 1 / 60;
    const l = (S.hunters || []).filter((h) => h.v.alive),
      up = () => fly([G.q.v[0] * 0.7, 3, G.q.v[2] * 0.7], me.f);
    if (!l.length || P.t < (K.know ? 0.25 : 0.7)) return up();
    // after the truck through the barn: in at one end, out at the other, in the middle
    if (S.gate && !S.gate.done) {
      const n = S.gate.next,
        a = [n.x - q[0], n.y - 0.2 - q[1], n.z - q[2]],
        along = a[0] * n.fx + a[2] * n.fz,
        off = a[0] * n.rx + a[2] * n.rz, // how far it is to the side of the line through it
        w = K.know ? 17 : 14,
        k = cl(off * (along > 22 ? 0.7 : 1.7) + P.e[0] * 0.5, -9, 9);
      return fly([n.fx * w + n.rx * k, cl((along > 45 ? a[1] + 3 : a[1]) * 1.8, -5, 5), n.fz * w + n.rz * k], [n.fx * 20 + n.rx * k, 0, n.fz * 20 + n.rz * k]);
    }
    const D = (h) => Math.hypot(h.v.x - q[0], h.v.z - q[2]),
      h = K.know ? l[0] : P.h && P.h.v.alive ? P.h : (P.h = l.sort((a, b) => D(a) - D(b))[0]),
      v = h.v,
      s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      ty = v.y + v.d.size[1] * 0.55;
    // the first jeep hides behind a ridge: one who knows stays high over the truck until it comes out
    if (K.know && !K.line && S.beat.id === 'jordet' && h.s > 60 && h.s < 146) {
      const p = S.pick,
        f = [Math.sin(p.yaw), Math.cos(p.yaw)],
        e = [p.x - f[0] * 14 - q[0], 0, p.z - f[1] * 14 - q[2]];
      return fly([f[0] * S.pd.sp + cl(e[0], -9, 9), cl(G.world.height(q[0], q[2]) + 9 - q[1], -4, 4), f[1] * S.pd.sp + cl(e[2], -9, 9)], [-f[0], 0, -f[1]]);
    }
    let d = D(h),
      aim = [v.x, ty, v.z],
      vy = [s * h.sp, 0, c * h.sp],
      agl = 5;
    if (h.heavy && (K.know || (S.log.some((e) => e[2] === 'front') && P.sent % 2))) {
      // out to the side of it first, then in from there
      const x = q[0] - v.x,
        z = q[2] - v.z,
        f = x * s + z * c,
        r = x * c - z * s;
      if (!P.in && f < 5 && Math.abs(r) < 25) P.in = 1;
      if (!P.in) {
        if (Math.abs(r) > 6) P.side = Math.sign(r);
        const o = 15 * P.side;
        aim = [v.x + c * o - s * 1, ty + 5, v.z - s * o - c * 1];
        agl = 6;
      } else aim = [v.x - s * 0.9, ty, v.z - c * 0.9];
      d = Math.hypot(aim[0] - q[0], aim[2] - q[2]);
    }
    const in1 = !h.heavy || P.in || !K.know;
    // how fast it closes, and where it is when he gets there. One who has not learned it aims at where it is
    const e = [aim[0] - q[0], 0, aim[2] - q[2]],
      n = Math.hypot(e[0], e[2]) || 1,
      own = K.v,
      close = Math.max(8, own - (vy[0] * e[0] + vy[2] * e[2]) / n),
      t = cl(d / close, 0, 1.6) * (K.know ? 1 : 0.55);
    let g = [aim[0] + vy[0] * t + P.e[0] - q[0], aim[1] + P.e[1] - q[1], aim[2] + vy[2] * t + P.e[2] - q[2]];
    if (d < (K.line || 0)) g = P.g || (P.g = g);
    const m = Math.hypot(g[0], g[2]) || 1,
      y0 = G.world.height(q[0] + (g[0] / m) * 9, q[2] + (g[2] / m) * 9),
      dive = in1 && d < 26,
      w = dive ? cl((g[1] / Math.max(4, m)) * own, -11, 8) : cl((y0 + agl - q[1]) * 1.6, -6, 6);
    fly([(g[0] / m) * own, w, (g[2] / m) * own], g);
  };
  // for pilots that fly through the simulated radio (camp.py, hard.py): what to do with the sticks now, as axes
  window.chaseAxes = (skill, seed) => {
    if (!P || P.who !== skill + seed || P.story !== G.story) {
      s2 = seed * 7919 + 11;
      K = SK[skill];
      old = [];
      drift = { r: 0, p: 0, y: 0, t: 0 };
      slip = { t: 0, r: 0, p: 0 };
      P = { sent: -1 };
    }
    see();
    if (P.sent !== G.sent) old.length = 1;
    think();
    P.who = skill + seed;
    P.story = G.story;
    return [st.r, st.p, st.t * 2 - 1, st.y, 0, 0, 0, 0];
  };
  window.chaseStep = () => {
    see();
    if (G.q.dead || G.ops.launch.ride || K.idle || G.story.failed) (st.r = st.p = st.y = 0), (st.t = K.idle ? G.q.hover : 0);
    else window.chaseMind ? window.chaseMind({ S: G.story, q: G.q.p, v: G.q.v, fly, K, P, cl, gauss }) : think();
    if (G.q.dead) old.length = 0;
    G.input.poll();
    G.fly(1 / 60);
    G.world.time += 1 / 60;
  };
}
0;
