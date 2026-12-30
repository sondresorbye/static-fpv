// Scripted pilots for The Front Line: acro, with stick values through the simulated radio. They see late and aim a little wrong.
//   PI.how: what he does when Nightjar comes. 'other': the way it does not expect, 'same': the way it does, 'on': nothing, 'rand': one of them
//   PI.late: s before he sees what it does. PI.miss: m he aims wrong
//   PI.weave: 1, he flies from side to side towards the armor in the attack
(() => {
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)),
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    ax = [0, 0, -1, 0, 0, 0, 0, 0];
  window.PI = { how: 'other', late: 0.28, miss: 0.6, ...(window.PI || {}) };
  // he takes over the radio that is there already: another name would be one that fell out, and the game pauses
  const id = G.input.kind === 'pad' ? G.input.id : 'EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)';
  navigator.getGamepads = () => [{ id, index: 0, connected: true, mapping: '', timestamp: simClock.now, axes: ax, buttons: [] }];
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
      wh = Math.atan2(look[0] - q.p[0], -((look.length === 4 ? look[1] : look[2]) - q.p[2])),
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
  // Round the farm on the line through the openings. After an opening: a hard turn, then on to the next one
  let u = null,
    un = -1,
    was = 1,
    turn = 0,
    sg = 1,
    dir = 1;
  const round = (S, J) => {
    const q = G.q,
      p = q.p,
      R = S.farm.way,
      hunt = S.beat.id === 'hunt';
    if (un !== G.sent + S.beat.id) (un = G.sent + S.beat.id), (u = null), (was = 0), (turn = 0), (ph = Math.random() * 9);
    const n = R.near(p)[1];
    if (u === null) u = n + (hunt ? 0 : 6);
    // where he is on it, only a little at a time, so that he does not jump over to the other side
    for (let i = 0; i < 30; i++) {
      const a = R.at(u),
        b = R.at(u + 0.5);
      if (Math.hypot(p[0] - b[0], p[2] - b[2]) < Math.hypot(p[0] - a[0], p[2] - a[2])) u += 0.5;
      else break;
    }
    if (Math.hypot(p[0] - R.at(u)[0], p[2] - R.at(u)[2]) > 25) u = n;
    const free = R.free(u),
      sway = PI.sway ?? PI.miss * 0.7,
      t = S.t,
      e = [Math.sin(t * 1.9 + ph) * sway, Math.sin(t * 2.4 + ph * 2) * sway * 0.6, Math.cos(t * 2.1 + ph) * sway];
    const a = R.at(u + 5),
      sp = PI.sp || (hunt ? (J.d < 9 ? 14 : 15.5) : 12.5) * (0.82 + 0.18 * free),
      d = [a[0] + e[0] - p[0], a[1] + e[1] - p[1], a[2] + e[2] - p[2]],
      l = Math.hypot(...d) || 1;
    if (hunt && J.d < 7 + 3 * free) {
      const r = [0, 1, 2].map((i) => J.p[i] + J.v[i] * (0.2 - PI.late * 0.3) + e[i] * 0.6 - p[i]),
        m = Math.hypot(...r) || 1;
      return air(r.map((x, i) => (x / m) * 6 + J.v[i]), [J.p[0], 0, J.p[2]], 16);
    }
    if (!hunt && PI.how !== 'on') {
      const out = J.out ? 1 : 0;
      if (out && !was) (turn = 0.75 + PI.late), (sg = Math.random() < 0.5 ? 1 : -1), (dir = Math.atan2(q.v[0], q.v[2]));
      was = out;
      if ((turn -= 1 / 60) > 0 && turn < 0.75) {
        const w = dir + sg * 1.5;
        return air([Math.sin(w) * 12, 2.5, Math.cos(w) * 12], [p[0] + Math.sin(w) * 20, 0, p[2] + Math.cos(w) * 20], 22);
      }
    }
    const c = R.at(u + 9);
    air([(d[0] / l) * sp, (d[1] / l) * sp, (d[2] / l) * sp], [c[0], 0, c[2]], 20);
  };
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
    const a = Math.atan2(p[0] + 150, p[2] - 335) + 0.45;
    if (p[2] < 375 || Math.abs(p[0] + 146) > 45) {
      const to = [-150 + Math.sin(a) * 58, 0, 335 + Math.cos(a) * 58],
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
  // The attack: round to where it is open, then in. Tanks low from behind, carriers from above
  let tgt = null,
    ph = 0,
    er = [0, 0, 0],
    sent = -1,
    side = 1;
  const armour = (S) => {
    const q = G.q,
      p = q.p;
    if (sent !== G.sent || !tgt || !tgt.alive) {
      sent = G.sent;
      ph = 0;
      tgt = S.armor.filter((v) => v.alive).sort((a, b) => b.z - a.z)[0];
      er = [0, 0, 0].map(() => (Math.random() - 0.5) * 2 * PI.miss);
      if (tgt) side = p[0] > tgt.x ? 1 : -1;
    }
    const g = G.world.height(p[0], p[2]);
    if (!tgt) return air([0, (g + 9 - p[1]) * 1.2, 0], [p[0], 0, p[2] - 50]);
    const v = tgt,
      s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      top = v.open === 'From above',
      vv = [s * v.v, 0, c * v.v],
      w = (x, y, z) => [v.x + c * x + s * z + er[0], v.y + y, v.z - s * x + c * z + er[2]];
    const go = (to, sp, look, most) => {
      const d = [to[0] - p[0], to[1] - p[1], to[2] - p[2]],
        l = Math.hypot(...d) || 1;
      if (l > 12) d[1] += Math.max(0, G.world.height(p[0] + (d[0] / l) * 9, p[2] + (d[2] / l) * 9) + 4.5 - p[1]) * 3;
      air([(d[0] / l) * sp + vv[0], (d[1] / l) * sp, (d[2] / l) * sp + vv[2]], look || to, most);
      return l;
    };
    // on the way in: from side to side, because they fire at where he would have been
    const far = Math.hypot(p[0] - v.x, p[2] - v.z);
    if (PI.weave && ph === 0 && far > 24) {
      const to = w(top ? 0 : side * 11, 4, top ? 5 : -4),
        l = Math.hypot(to[0] - p[0], to[2] - p[2]) || 1,
        f = [(to[0] - p[0]) / l, (to[2] - p[2]) / l],
        z = Math.sin(((simClock.now / 1000) * 6.2832) / 1.9 + G.sent) > 0 ? 11 : -11;
      return air([f[0] * 17 - f[1] * z, (g + 3.6 - p[1]) * 1.6, f[1] * 17 + f[0] * z], to);
    }
    if (top) {
      if (ph === 0) go(w(0, 9, 5), 13), Math.hypot(p[0] - v.x, p[2] - v.z) < 9.5 && p[1] - v.y > 6 && (ph = 1);
      if (ph === 1) go(w(0, 1.6, 1.4), 10, w(0, 0, 40));
    } else {
      if (ph === 0 && go(w(side * 11, 4, -4), 16) < 5) ph = 1;
      if (ph === 1 && go(w(side * 2, 2.2, -20), Math.min(13, 3 + Math.hypot(p[0] - v.x, p[2] - v.z + 20) * 0.8), [v.x, 0, v.z]) < 3) ph = 2;
      if (ph === 2) go(w(0, 1.2 + Math.max(0, er[1]) * 0.3, -2.6), 12, null, 9);
    }
  };
  // The trench: down into it a bay before them, and along it
  let ds = null;
  const trench = (S) => {
    const q = G.q,
      p = q.p,
      l = S.inside.filter((a) => a.alive).sort((a, b) => b.at - a.at)[0];
    if (!l) return air([0, 0, 0], [p[0] - 9, 0, p[2]]);
    const W = l.W,
      B = G.world.base,
      [s, d] = W.near(p[0], p[2]);
    if (sent !== G.sent) (sent = G.sent), (ds = null), (er = [0, 0, 0].map(() => (Math.random() - 0.5) * PI.miss * 1.4));
    const inn = l.at + (l.run ? 14 : 13);
    if (ds === null) {
      const [x, z] = W.at(inn),
        e = Math.hypot(x - p[0], z - p[2]);
      if (e < 0.5 && q.speed < 2.5) ds = 0;
      const k = Math.min(13, e * 0.8);
      return air([((x - p[0]) / (e || 1)) * k, (B(x, z) + 2.6 - p[1]) * 1.5, ((z - p[2]) / (e || 1)) * k], W.at(inn - 6), 9);
    }
    ds += 1 / 60;
    const y = B(p[0], p[2]) - 0.75 + er[1] * 0.4;
    if (p[1] > y + 0.45 && ds < 3) return air([(W.at(inn)[0] - p[0]) * 2, Math.max(-2.2, (y - p[1]) * 2.2), (W.at(inn)[1] - p[2]) * 2], W.at(s - 4), 9);
    // a hand is not a machine: he sways, more the faster he goes
    const o = PI.sway ?? PI.miss * 0.6,
      sw = [Math.sin(ds * 2.3 + er[0] * 9) + 0.6 * Math.sin(ds * 5.1 + er[2] * 9), Math.sin(ds * 2.9 + er[1] * 9)];
    er[3] = sw[0] * o;
    er[4] = sw[1] * o * 0.6;
    const [x, z] = W.at(s - 2.2),
      e = Math.hypot(x + er[0] * 0.4 - p[0], z + er[2] * 0.4 + er[3] - p[2]) || 1,
      sp = PI.sp || 7;
    const [lx, lz] = W.at(s - 3.5);
    air([((x + er[0] * 0.4 - p[0]) / e) * sp, (y + er[4] - p[1]) * 4, ((z + er[2] * 0.4 + er[3] - p[2]) / e) * sp], [lx, 0, lz], 14);
  };
  window.pilot = () => {
    const S = G.story,
      q = G.q,
      J = S && S.jar;
    if (!S || q.dead || S.film) return air([0, 0, 0], [q.p[0], 0, q.p[2] - 50]);
    if (S.beat.id === 'attack') return armour(S);
    if (S.beat.id === 'dig' && S.inside) return trench(S);
    if (S.beat.id === 'end') {
      // down in front of them
      const p = q.p,
        to = [20.4, 433.15],
        d = Math.hypot(to[0] - p[0], to[1] - p[2]),
        g = G.world.height(...to),
        s = Math.min(9, d * 0.55);
      return air([((to[0] - p[0]) / (d || 1)) * s, d < 1.2 ? Math.max(-1.6, (g - p[1]) * 0.9) : (g + 3.2 + d * 0.07 - p[1]) * 1.2, ((to[1] - p[2]) / (d || 1)) * s], [23, 0, 445], 6);
    }
    if ((S.beat.id === 'duel' || S.beat.id === 'hunt') && J && J.alive) return round(S, J);
    if (S.beat.id === 'waits' && J && J.alive) return duel(J);
    air([0, 0, 0], [q.p[0], 0, q.p[2] - 50]);
  };
})();
