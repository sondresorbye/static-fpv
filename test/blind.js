// Scripted pilots for Blind Them, for blind.py. Acro with stick values through the simulated radio, or the keyboard in assist (PI.keys). They see late and aim a little wrong.
//   PI.way: 'straight' flies at the thing by the shortest way. 'know' uses what the mission teaches: the sun, and the inside of the turn
//   PI.late: s before he sees what it does. PI.off: m he aims wrong. PI.v: the speed he dares
(() => {
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let I = [0, 0, 0],
    hist = [],
    n = [0, 0, 0],
    off = [0, 0], // he aims this much wrong each time he goes at it, less for every try with the same drone (PI.miss, m)
    was = -1,
    tries = 0,
    past = 0,
    dash = [0, 0, 0];
  const wrong = () => {
    const m = (PI.miss || 0) * Math.max(0.55, 1 - 0.15 * tries) * (0.6 + 0.8 * Math.random());
    const a = Math.random() * 6.283;
    off = [Math.cos(a) * m, Math.sin(a) * m]; // to the side and up, seen from him
  };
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
    I[1] = cl(I[1] + (w[1] - v[1]) * 0.0008, G.story.beat.id === 'big' ? -0.45 : -0.15, 0.3);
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
    const h = Math.hypot(p[0] - q[0], p[2] - q[2]) || 1,
      o = [(-(p[2] - q[2]) / h) * off[0], off[1], ((p[0] - q[0]) / h) * off[0]];
    return [0, 1, 2].map((i) => p[i] + w[i] * t + n[i] + o[i]);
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
    if (sent !== was) (was = sent), (tries = 0), (past = 0), wrong();
    // he comes past it: the closest is over. He shoots on, turns when he has it under control, and aims a little better next time
    const near = H.d < 9 && H.closing < 0;
    if (PI.miss && near && !past) (past = PI.over || 2.2), tries++, wrong(), (dash = G.q.v.slice());
    if (past > 0 && (past -= 1 / 60) > 0.05 && !PI.keys) return air([dash[0] * 0.8, 2, dash[2] * 0.8], [q[0] + dash[0] * 9, q[1], q[2] + dash[2] * 9]);
    if (past <= 0.05) past = 0;
    for (let i = 0; i < 3; i++) n[i] += -n[i] * 0.02 + (Math.random() - 0.5) * PI.off * 0.35;
    if (S.beat.id === 'big' && PI.way === 'know') {
      // Not straight behind it, where the propeller blows: he lies below and behind, as fast as it, and comes up into the engine. Then a wing
      const L = lead({ p: a.at(...(H.s === 'limp' ? [1.6, 0.3, 0.1] : [0, 0.05, -0.65]), []), v: a.v }, PI.v),
        s = Math.hypot(...a.v) || 1,
        [p, v] = hist[0],
        g = [0, 1, 2].map((i) => p[i] + v[i] * PI.late - (v[i] / s) * 20 + n[i]);
      g[1] -= 11;
      const e = g.map((x, i) => x - q[i]),
        far = Math.hypot(...e);
      if (st < 1 && far < 6 && Math.hypot(v[0], v[2]) < PI.v - 3) st = 1; // he waits below until it flies into the wind, and is slow
      if (st === 1 && (far > 32 || dot([0, 1, 2].map((i) => q[i] - a.p[i]), a.v) / s > 3)) st = 0; // he missed: round again
      const to = st < 1 ? e : L.map((x, i) => p[i] + v[i] * PI.late + n[i] - q[i]);
      const n1 = Math.hypot(...to) || 1, // and then he does not hesitate: slow, and the propeller holds him off
        w = [0, 1, 2].map((i) => (far < 70 || st ? v[i] : 0) + (st < 1 ? to[i] * 0.7 : (to[i] / n1) * 9)),
        l = Math.hypot(...w) || 1,
        top = PI.v + 4;
      if (PI.keys) {
        // He cannot follow it. He goes to the nearest place on its round where he can be before it, a little below, and meets it there
        const cm = H.closing > 0;
        if (H.s === 'limp' || (H.d < 70 && cm) || H.d < 20) return go(L, PI.v, L);
        const c = H.c,
          an = Math.atan2(p[0] - c[0], p[2] - c[1]),
          tu = Math.sign((p[2] - c[1]) * v[0] - (p[0] - c[0]) * v[2]);
        let P = p;
        for (let t = 1; t < 40; t++) {
          const b = an + (tu * t * Math.hypot(v[0], v[2])) / H.r;
          P = [c[0] + Math.sin(b) * H.r, p[1], c[1] + Math.cos(b) * H.r];
          if (Math.max(Math.hypot(P[0] - q[0], P[2] - q[2]) / (PI.v * 0.6), (P[1] - q[1]) / 5) < t - 2) break;
        }
        return go(P, PI.v, a.p, 1);
      }
      if (far > 60 && st < 1) {
        // up to it well below, so that he does not shoot past
        const t = Math.min(4, far / PI.v);
        return go([0, 1, 2].map((i) => g[i] + v[i] * t - (i === 1 ? 12 : 0)), PI.v, a.p);
      }
      return air(w.map((x) => (x / l) * Math.min(l, top)), a.p);
    }
    if (S.beat.id === 'escort' && PI.way === 'know' && H.g !== 'gone') {
      const h = H.air.h,
        d = [0, 1, 2].map((i) => q[i] - a.p[i]);
      if (H.g === 'chase' || H.g === 'block') {
        // he takes it with him, away from the plane and down, and comes back when it lets go
        st = 0;
        const l = Math.hypot(d[0], d[2]) || 1;
        return go([q[0] + (d[0] / l) * 60, Math.max(G.world.height(q[0], q[2]) + 14, q[1] - 12), q[2] + (d[2] / l) * 60], PI.v + 3);
      }
      if (h && H.g === 'guard' && st < 1) {
        const side = ((h.p[0] - a.p[0]) * d[0] + (h.p[2] - a.p[2]) * d[2]) / (23 * (H.d || 1));
        if (H.d < 135 && side < 0.2) st = 1;
        else return go([a.p[0] + a.v[0] * 1.5, a.p[1] + 4, a.p[2] - 125], PI.v, a.p);
      }
    }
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
      if (a.p[0] < q[0] - 8 || H.d < PI.side) return go(L, PI.v, L); // it has not heard him: then he takes it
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
    if (PI.turns && S.beat.id !== 'eye' && H.s === 'turn' && H.st > 2) {
      // He sees which way it leans and turns with it, inside it. While it breaks he only keeps his place, and then he goes
      const o = hist[0],
        n0 = hist[Math.min(hist.length - 1, 6)],
        yw = (v) => Math.atan2(v[0], v[2]),
        w = cl(Math.atan2(Math.sin(yw(n0[1]) - yw(o[1])), Math.cos(yw(n0[1]) - yw(o[1]))) * 10, -1.4, 1.4),
        brk = H.jink > -PI.late,
        T = PI.late + (brk ? 0.55 : Math.min(1.6, H.d / 13)),
        P = o[0].slice();
      let y = yw(o[1]);
      const sp = Math.hypot(o[1][0], o[1][2]);
      for (let k = 0; k < 8; k++) (y += (w * T) / 8), (P[0] += (Math.sin(y) * sp * T) / 8), (P[1] += (o[1][1] * T) / 8), (P[2] += (Math.cos(y) * sp * T) / 8);
      return go([0, 1, 2].map((i) => P[i] + n[i]), brk ? sp + 1 : PI.v, a.p);
    }
    go(L, PI.v, L);
  };
  // Where the hunted thing is in the picture, as the player sees it through the lens (post.js): -1 to 1 across and up. null: behind him
  window.framed = (p) => {
    const c = G.cam,
      e = c.matrixWorld.elements,
      d = [p[0] - c.position.x, p[1] - c.position.y, p[2] - c.position.z],
      l = Math.hypot(...d) || 1,
      on = (i) => (d[0] * e[i] + d[1] * e[i + 1] + d[2] * e[i + 2]) / l,
      x = on(0),
      y = on(4),
      a = Math.acos(cl(-on(8), -1, 1)),
      r = a / ((G.set.fov / 2) * (Math.PI / 180)),
      h = Math.hypot(x, y) || 1,
      W = 16 / Math.hypot(16, 9),
      H = 9 / Math.hypot(16, 9);
    return a > 1.5 ? null : [(r * x) / h / W, (r * y) / h / H, l];
  };
  // the whole mission or one part, without drawing. Gives what happened
  window.trip = (o, sec) => {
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
    const see = [];
    for (; i < sec * 60; i++) {
      G.input.poll();
      pilot();
      G.fly(1 / 60);
      if (G.flown > 5 && !G.q.dead) top = Math.max(top, Math.hypot(G.q.v[0], G.q.v[2]));
      G.world.time += 1 / 60;
      G.fx.update(1 / 60, G.cam.position);
      if (S.hunt && S.hunt.a.alive && !G.q.dead) {
        G.cam.updateMatrixWorld();
        see.push(framed(S.hunt.a.p));
      }
      if (S.failed || S.over || (o.beat && S.beat.id !== o.beat)) break;
    }
    // the last 6 s before the hit: how much of it the thing was inside the middle half of the picture, and in the picture at all
    const last = see.slice(-360),
      part = (m) => Math.round((100 * last.filter((f) => f && Math.abs(f[0]) < m && Math.abs(f[1]) < m).length) / (last.length || 1)),
      mid = (k) => last.map((f) => (f ? f[k] : 9)).sort((a, b) => a - b)[last.length >> 1];
    return { mid: part(0.5), pic: part(1), x: +mid(0).toFixed(2), y: +mid(1).toFixed(2), win: !S.failed && i < sec * 60, why: Object.keys(S.fails).join(), t: Math.round(S.t), sent: G.sent, top: Math.round(top * 3.6), log: S.log.map((l) => l[0].toFixed(1) + ' ' + l[2]).filter((l) => !/: |blast|radio/.test(l)) };
  };
  window.PI = { near: 85, side: 38, way: 'straight', late: 0.22, off: 0.8, v: 27 };
  P.on = true;
  P.axes = [0, 0, -1, 0, 0, 0, 0, 0];
  G.input.poll();
  G.snd.start = () => {};
})();
