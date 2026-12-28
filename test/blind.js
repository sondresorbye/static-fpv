// Scripted pilots for Blind Them, for blind.py. Acro with stick values through the simulated radio, or the keyboard in assist (PI.keys). They see late and aim a little wrong.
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
  // the keyboard in assist: he turns the nose to where he is going, holds the arrow, and holds W or S for height. A key is down or up
  let hand = 0;
  const press = (p, v, soft) => {
    if (++hand % 6) return; // ten decisions a second
    const q = G.q,
      K = G.input.keys,
      d = [0, 1, 2].map((i) => p[i] - q.p[i]),
      l = Math.hypot(d[0], d[2]) || 1,
      s = soft ? Math.min(v, 2 + l * 0.6) : v,
      f = q.rotate(0, 0, -1, []),
      h = Math.hypot(f[0], f[2]) || 1,
      fx = f[0] / h,
      fz = f[2] / h,
      ex = (d[0] / l) * s - q.v[0],
      ez = (d[2] / l) * s - q.v[2],
      on = ex * fx + ez * fz,
      ri = -ex * fz + ez * fx,
      e = Math.atan2(-d[0] * fz + d[2] * fx, d[0] * fx + d[2] * fz);
    K.ArrowUp = +(on > 0.6);
    K.ArrowDown = +(on < -3);
    K.ArrowRight = +(ri > 1.5);
    K.ArrowLeft = +(ri < -1.5);
    K.KeyD = +(e > 0.12);
    K.KeyA = +(e < -0.12);
    K.KeyW = +(d[1] - q.v[1] * 0.4 > 0.5);
    K.KeyS = +(d[1] - q.v[1] * 0.4 < -0.5);
  };
  const go = (p, v, look, soft) => {
    if (PI.keys) return press(p, v, soft);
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
    if (G.q.dead || G.ops.launch.hold || !a || !a.alive) return PI.keys ? (G.input.keys = {}) : air([0, 0, 0], [q[0], 0, q[2] - 50]);
    if (sent !== G.sent + S.beat.id) (sent = G.sent + S.beat.id), (st = 0), (hist = []), (I = [0, 0, 0]);
    for (let i = 0; i < 3; i++) n[i] += -n[i] * 0.02 + (Math.random() - 0.5) * PI.off * 0.35;
    const L = lead(a, PI.v),
      s = G.world.sunDir;
    if (PI.way === 'none') return go([150, 40, 1040], 10, a.p, 1);
    if (PI.keys && PI.way === 'know' && S.beat.id === 'eye' && st < 1 && H.s !== 'run') {
      // low along the trees until he is right under it, then straight up
      if (Math.hypot(a.p[0] - q[0], a.p[2] - q[2]) < 12) st = 1;
      return go([a.p[0], G.world.height(q[0], q[2]) + 10, a.p[2]], PI.v);
    }
    if (PI.keys && PI.way === 'know' && S.beat.id === 'wing' && H.s !== 'turn') {
      // waits in the middle of the lap, where it does not hear him, and goes when it comes by on the south side: it turns north, to him
      const [x, z] = H.lap();
      if (st < 1 && a.p[2] > z + 15 && a.v[0] < 0 && a.p[0] > q[0] + 10 && H.d < PI.near) st = 1;
      if (st === 1 && a.p[0] < q[0] - 45) st = 0; // it is past him: back to the middle
      if (st < 1) return go([x, a.p[1], z - 4], PI.v, a.p, 1);
      return go([a.p[0] + a.v[0] * 1.6, a.p[1], a.p[2] - PI.side], PI.v, a.p, 1); // beside it on the inside and a little ahead, until it turns into him
    }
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
    // no two pilots are the same, and none flies the same twice
    PI.v *= 0.93 + 0.14 * Math.random();
    PI.late *= 0.75 + 0.5 * Math.random();
    PI.side = (o.side || 38) * (0.85 + 0.3 * Math.random());
    G.set.mode = PI.keys ? 'assist' : 'acro';
    G.input.forceKeys = !!PI.keys;
    G.input.keys = {};
    sent = -1;
    if (o.beat) G.camp.from = { id: 'blind', beat: o.beat, m: {}, left: 0 }, (G.camp.mem.d.at = null);
    G.start('blind');
    const S = G.story;
    let i = 0,
      top = 0;
    for (; i < sec * 60; i++) {
      G.input.poll();
      pilot();
      G.fly(1 / 60);
      if (G.flown > 5 && !G.q.dead) top = Math.max(top, Math.hypot(G.q.v[0], G.q.v[2]));
      G.world.time += 1 / 60;
      G.fx.update(1 / 60, G.cam.position);
      if (S.failed || S.over || (o.beat && S.beat.id !== o.beat)) break;
    }
    return { win: !S.failed && i < sec * 60, why: Object.keys(S.fails).join(), t: Math.round(S.t), sent: G.sent, top: Math.round(top * 3.6), log: S.log.map((l) => l[0].toFixed(1) + ' ' + l[2]).filter((l) => !/: |blast|radio/.test(l)) };
  };
  window.PI = { near: 85, side: 38, way: 'straight', late: 0.22, off: 0.8, v: 27 };
  P.on = true;
  P.axes = [0, 0, -1, 0, 0, 0, 0, 0];
  G.input.poll();
  G.snd.start = () => {};
})();
