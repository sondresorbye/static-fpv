// Scripted pilots for The Front Line: acro, with stick values through the simulated radio. They see late and aim a little wrong.
//   PI.how: what he does when Nightjar comes. 'other': the way it does not expect, 'same': the way it does, 'on': nothing, 'rand': one of them
//   PI.late: s before he sees what it does. PI.miss: m he aims wrong
(() => {
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)),
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    ax = [0, 0, -1, 0, 0, 0, 0, 0];
  window.PI = { how: 'other', late: 0.28, miss: 0.6, ...(window.PI || {}) };
  navigator.getGamepads = () => [{ id: 'EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)', index: 0, connected: true, mapping: '', timestamp: simClock.now, axes: ax, buttons: [] }];
  let I = 0;
  // flies a wanted velocity by leaning the drone and using the throttle, with the nose towards look
  const air = (window.air = (w, look, most = 18) => {
    const q = G.q,
      v = q.v,
      r = q.rotate(1, 0, 0, []),
      u = q.rotate(0, 1, 0, []),
      f = q.rotate(0, 0, -1, []),
      s = Math.hypot(...v),
      a = [0, 1, 2].map((i) => cl((w[i] - v[i]) * 2.6, -most, most) + 0.026 * s * v[i]);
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
    I = cl(I + (w[1] - v[1]) * 0.0008, -0.15, 0.3);
    const t = cl(q.hover * Math.pow((l * Math.max(0.2, up)) / 9.81, 0.62) + I, 0.02, 1);
    ax.splice(0, 4, cl(ro * 0.9, -0.9, 0.9), cl(pi * 0.9, -0.9, 0.9), (q.armed || q.dead ? t : 0) * 2 - 1, cl(e * 0.8 * Math.max(0.1, u[1]), -0.7, 0.7));
  });
  const expects = (h) => ['left', 'right', 'up', 'down'].reduce((b, k) => (h[k] > h[b] + 1e-6 ? k : b), 'left');
  let brk = null,
    delay = 0,
    err = null,
    hist = [];
  const duel = (J) => {
    const q = G.q,
      p = q.p,
      f = q.rotate(0, 0, -1, []),
      h = Math.hypot(f[0], f[2]) || 1,
      g = G.world.height(p[0], p[2]);
    hist.push([J.p.slice(), J.v.slice(), J.s, J.t]);
    while (hist.length > 1 + PI.late * 60) hist.shift();
    const [jp, jv, js, jt] = hist[0];
    let w = [(f[0] / h) * 13, (g + 9 - p[1]) * 1.2, (f[2] / h) * 13],
      look = [p[0] + f[0] * 20, 0, p[2] + f[2] * 20];
    // round the field, between the wrecks
    const a = Math.atan2(p[0] - 22, p[2] - 325) + 0.55;
    if (p[2] < 372 || Math.abs(p[0] - 22) > 45) {
      const to = [22 + Math.sin(a) * 46, 0, 325 + Math.cos(a) * 46],
        d = Math.hypot(to[0] - p[0], to[2] - p[2]) || 1;
      w = [((to[0] - p[0]) / d) * 13, w[1], ((to[2] - p[2]) / d) * 13];
      look = [p[0] + w[0], 0, p[2] + w[2]];
    }
    if (J.s === 'strike' && J.sure) {
      if (brk === null) {
        const e = expects(J.way);
        brk = PI.how === 'same' ? e : PI.how === 'on' ? '' : PI.how === 'rand' ? ['left', 'right', 'up'][(Math.random() * 3) | 0] : e === 'left' ? 'right' : 'left';
        delay = PI.late;
      }
      if ((delay -= 1 / 60) < 0 && brk) {
        const v = q.v,
          s = Math.hypot(v[0], v[2]) || 1,
          k = brk === 'right' ? 1 : -1;
        w = brk === 'up' ? [v[0], 12, v[2]] : [v[0] * 0.6 - (v[2] / s) * 14 * k, w[1], v[2] * 0.6 + (v[0] / s) * 14 * k];
      }
    } else if (js === 'over' && jt > 0.2) {
      err = err || [0, 0, 0].map(() => (Math.random() - 0.5) * 2 * PI.miss);
      const r = [0, 1, 2].map((i) => jp[i] + jv[i] * (PI.late + 0.2) + err[i] - p[i]),
        l = Math.hypot(...r) || 1;
      // not so hard that the nose goes down and he loses it out of the top of the picture
      w = r.map((x, i) => (x / l) * 14 + jv[i] * 0.7);
      return air(w, jp, 8);
    } else brk = null;
    if (J.s === 'hunt') brk = err = null;
    air(w, look);
  };
  window.pilot = () => {
    const S = G.story,
      q = G.q,
      J = S && S.jar;
    if (!S || q.dead || S.film) return air([0, 0, 0], [q.p[0], 0, q.p[2] - 50]);
    if (S.beat.id === 'end') {
      // down in front of them
      const p = q.p,
        to = [20.4, 433.15],
        d = Math.hypot(to[0] - p[0], to[1] - p[2]),
        g = G.world.height(...to),
        s = Math.min(9, d * 0.55);
      return air([((to[0] - p[0]) / (d || 1)) * s, d < 1.2 ? Math.max(-1.6, (g - p[1]) * 0.9) : (g + 3.2 + d * 0.07 - p[1]) * 1.2, ((to[1] - p[2]) / (d || 1)) * s], [23, 0, 445], 6);
    }
    if (S.beat.id === 'duel' && J && J.alive) return duel(J);
    air([0, 0, 0], [q.p[0], 0, q.p[2] - 50]);
  };
})();
