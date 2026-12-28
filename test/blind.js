// Scripted pilots for Blind Them, for blind.py. Acro, stick values only, through the simulated radio. They see late and aim a little wrong.
//   PI.way: 'straight' flies at the thing by the shortest way. 'know' uses what the mission teaches: the sun, and the inside of the turn
//   PI.late: s before he sees what it does. PI.off: m he aims wrong. PI.v: the speed he dares
(() => {
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let I = [0, 0, 0],
    hist = [],
    n = [0, 0, 0];
  // flies a wanted velocity by leaning the drone and using the throttle
  window.air = (w, look) => {
    const q = G.q,
      v = q.v,
      r = q.rotate(1, 0, 0, []),
      u = q.rotate(0, 1, 0, []),
      f = q.rotate(0, 0, -1, []),
      s = Math.hypot(...v);
    const a = [0, 1, 2].map((i) => cl((w[i] - v[i]) * 2.6, -16, 16) + 0.026 * s * v[i]);
    a[1] += 9.81;
    if (a[1] < 2) a[1] = 2;
    const l = Math.hypot(...a),
      U = a.map((x) => x / l),
      up = dot(U, u),
      ro = Math.atan2(dot(U, r), Math.max(0.05, up)),
      pi = Math.atan2(dot(U, f), Math.max(0.05, up)),
      hd = Math.atan2(f[0], -f[2]),
      wh = Math.atan2(look[0] - q.p[0], -(look[2] - q.p[2])),
      e = Math.atan2(Math.sin(wh - hd), Math.cos(wh - hd));
    I[1] = cl(I[1] + (w[1] - v[1]) * 0.0008, -0.15, 0.3);
    const t = cl(q.hover * Math.pow((l * Math.max(0.2, up)) / 9.81, 0.62) + I[1], 0.02, 1);
    P.axes = [cl(ro * 0.9, -0.8, 0.8), cl(pi * 0.9, -0.8, 0.8), (q.armed || q.dead ? t : 0) * 2 - 1, cl(e * 0.7 * Math.max(0.1, u[1]), -0.6, 0.6), 0, 0, 0, 0];
  };
  // where it will be when he gets there, from what he saw a moment ago
  const lead = (a, v) => {
    hist.push([a.p.slice(), a.v.slice()]);
    while (hist.length > 1 + PI.late * 60) hist.shift();
    const [p, w] = hist[0],
      q = G.q.p;
    let t = PI.late;
    for (let i = 0; i < 4; i++) t = PI.late + Math.hypot(p[0] + w[0] * t - q[0], p[1] + w[1] * t - q[1], p[2] + w[2] * t - q[2]) / v;
    t = Math.min(t, 5);
    return [0, 1, 2].map((i) => p[i] + w[i] * t + n[i]);
  };
  const go = (p, v, look, soft) => {
    const q = G.q.p,
      d = [0, 1, 2].map((i) => p[i] - q[i]),
      l = Math.hypot(...d) || 1,
      s = soft ? Math.min(v, 3 + l * 0.8) : v;
    air(d.map((x) => (x / l) * s), look || p);
  };
  let sent = -1,
    st = 0;
  window.pilot = () => {
    const S = G.story,
      H = S.hunt,
      a = H && H.a,
      q = G.q.p;
    if (G.q.dead || G.ops.launch.hold || !a || !a.alive) return air([0, 0, 0], [q[0], 0, q[2] - 50]);
    if (sent !== G.sent + S.beat.id) (sent = G.sent + S.beat.id), (st = 0), (hist = []), (I = [0, 0, 0]);
    for (let i = 0; i < 3; i++) n[i] += -n[i] * 0.02 + (Math.random() - 0.5) * PI.off * 0.35;
    const L = lead(a, PI.v),
      s = G.world.sunDir;
    if (PI.way === 'none') return go([150, 40, 1040], 10, a.p, 1);
    if (PI.way === 'know' && S.beat.id === 'eye' && st < 1 && H.s !== 'run') {
      // up into the sun first, then down on it
      const D = 235,
        g = [a.p[0] + s.x * D, a.p[1] + s.y * D, a.p[2] + s.z * D];
      if (Math.hypot(g[0] - q[0], g[1] - q[1], g[2] - q[2]) < 16) st = 1;
      return go(g, PI.v, a.p);
    }
    if (PI.way === 'know' && S.beat.id === 'wing' && H.s !== 'turn' && st < 1) {
      // to the north of it and a little ahead, so that the turn comes to him
      const g = [a.p[0] + a.v[0] * 1.5, a.p[1] + 6, a.p[2] - 62];
      if (Math.hypot(g[0] - q[0], g[1] - q[1], g[2] - q[2]) < 26) st = 1;
      return go(g, PI.v, a.p);
    }
    go(L, PI.v, L);
  };
  // the whole mission or one part, without drawing. Gives what happened
  window.sim = (o, sec) => {
    Object.assign(window.PI, o);
    G.set.mode = 'acro';
    sent = -1;
    if (o.beat) G.camp.from = { id: 'blind', beat: o.beat, m: {}, left: 0 }, (G.camp.mem.d.at = null);
    G.start('blind');
    const S = G.story;
    let i = 0;
    for (; i < sec * 60; i++) {
      G.input.poll();
      pilot();
      G.fly(1 / 60);
      G.world.time += 1 / 60;
      G.fx.update(1 / 60, G.cam.position);
      if (S.failed || S.over || (o.beat && S.beat.id !== o.beat)) break;
    }
    return { win: !S.failed && i < sec * 60, why: Object.keys(S.fails).join(), t: Math.round(S.t), sent: G.sent, log: S.log.map((l) => l[0].toFixed(1) + ' ' + l[2]).filter((l) => !/: |blast|radio/.test(l)) };
  };
  window.PI = { way: 'straight', late: 0.22, off: 0.8, v: 27 };
  P.on = true;
  P.axes = [0, 0, -1, 0, 0, 0, 0, 0];
  G.input.poll();
  G.snd.start = () => {};
})();
