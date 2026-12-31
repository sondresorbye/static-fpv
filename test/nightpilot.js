// The pilot of The Night Drive. Loaded after chasepilot.js, whose hands and eyes it uses: chaseMind says where to fly.
{
  const go = (o, to, sp, look, k = 1.2, up = 0) => {
    // to a point that moves with the velocity u
    const { q, cl, fly } = o,
      u = o.u || [0, 0, 0],
      e = to.map((v, i) => v - q[i]),
      n = Math.hypot(...e) || 1,
      s = Math.min(sp, n * k);
    fly(e.map((v, i) => u[i] + (v / n) * s).map((v, i) => (i === 1 ? cl(up ? u[1] + e[1] * up : v, -6, 6) : v)), look || [e[0] + u[0], 0, e[2] + u[2]]);
  };
  window.chaseMind = (o) => {
    const { S, q, K, P, cl, gauss } = o,
      b = S.beat.id;
    if (P.sent !== G.sent) (P.sent = G.sent), (P.t = 0), (P.s = ''), (P.e = [gauss() * K.aim, gauss() * K.aim * 0.5, gauss() * K.aim]), (P.hole = null);
    P.t += 1 / 60;
    if (b === 'passengers') {
      const r = S.riders.filter((r) => r.on),
        t = S.pick,
        u = S.bed.speed();
      if (!r.length) return go({ ...o, u }, [t.x, t.y + 6, t.z], 6);
      const h = r.sort((a, b) => Math.hypot(...a.p.map((v, i) => v - q[i])) - Math.hypot(...b.p.map((v, i) => v - q[i])))[0],
        n = h.spot,
        c = Math.cos(t.yaw),
        s = Math.sin(t.yaw),
        out = [n[3] * c + n[5] * s, n[4], -n[3] * s + n[5] * c],
        d = Math.hypot(...h.p.map((v, i) => v - q[i])),
        // first a place outside it, then in
        l = [q[0] - t.x, q[1] - t.y, q[2] - t.z],
        side = l[0] * out[0] + (l[1] - 1.4) * out[1] + l[2] * out[2];
      if (h.k < 1) P.in = 0;
      const w = h.p.map((v, i) => v + out[i] * 1.5 + (i === 1 ? 0.25 : 0)),
        e = Math.hypot(...w.map((v, i) => v - q[i]));
      if (e < 0.55 + (K.know ? 0 : 0.5)) P.in = P.t;
      if (P.in && (P.t - P.in > 1.8 || d > 3)) P.in = 0;
      const er = P.e.map((v) => v * 0.35);
      if (P.in) return go({ ...o, u }, h.p.map((v, i) => v + er[i] - out[i] * 0.3), K.know ? 2.6 : 3.6, [u[0], 0, u[2]], 3);
      // over the roof when it is on the other side
      const hi = side < 0.6 && Math.hypot(l[0], l[2]) < 5 ? t.y + 3.1 : w[1];
      return go({ ...o, u }, [w[0] + er[0], hi + er[1], w[2] + er[2]], K.know ? 6 : 7, [u[0], 0, u[2]], 1.7);
    }
    if (b === 'eyes' && S.relay) {
      // a: along the bank, d: how far behind it
      const R = S.relay,
        H = S.holes,
        a = q[2],
        d = H[0].x - q[0];
      // which one: he goes where the picture is clearest. One who does not know the place takes the nearest first
      if (P.hole === null) {
        if (K.know) P.hole = R.i;
        else {
          P.tried = P.tried && P.tried.r === R ? P.tried : { r: R, l: [] };
          const l = H.map((h, i) => i).filter((i) => !P.tried.l.includes(i));
          P.hole = l.sort((x, y) => Math.abs(H[x].a - a) - Math.abs(H[y].a - a))[0] ?? R.i;
          if (Math.random() < 0.45) P.hole = R.i;
        }
      }
      const h = H[P.hole],
        sp = K.know ? 19 : 14;
      if (d > 4.5) {
        if (P.hole !== R.i && Math.abs(a - R.z) > 40 && !P.back) P.tried && P.tried.l.push(P.hole), (P.back = 1);
        const v = R.v,
          e = [v.x + P.e[0], v.y + 1.4 + P.e[1] * 0.4, v.z + P.e[2]].map((x, i) => x - q[i]),
          n = Math.hypot(...e),
          k = K.know ? 20 : 17;
        return o.fly([(e[0] / n) * k, cl((e[1] / n) * k + (n > 24 ? 1.2 : 0), -6, 5), (e[2] / n) * k], e);
      }
      P.back = 0;
      const e = [h.a + P.e[0] * 0.55 - a, h.y + 1.75 + P.e[1] * 0.4 - q[1], -d],
        near = Math.abs(d);
      // first in front of it, then straight through
      const va = cl(e[0] * (near < 26 ? 1.5 : 0.8), -sp, sp),
        ok = Math.abs(e[0]) < Math.max(0.9, near * 0.35),
        vd = ok ? sp : near > 26 ? cl((near - 26) * 0.9, 2, sp) : -5,
        g = G.world.height(q[0], q[2]),
        vy = near < 24 || P.hole === 1 ? cl(Math.max(e[1], near > 12 ? Math.max(g, G.world.height(q[0] - 6, q[2])) + 1.5 - q[1] : -9) * 2, -5, 5) : cl((g + 3 - q[1]) * 1.6, -5, 5);
      return o.fly([-vd, vy, va], [-near - 6, 0, e[0]]);
    }
    if (b === 'way' && S.pack) {
      const W = S.pack,
        n = W.next();
      if (n && W.up.length) {
        if (P.c !== n.c) (P.c = n.c), (P.lu = K.know || Math.random() < 0.55 ? -1 : 1), (P.side = P.lu * W.side);
        if (n.f < -32) P.side = P.lu * W.side; // it changes its mind when he has been through the last one
        const m = n.c.gap(P.side),
          sp = K.know ? 19 : 15,
          Y = n.c.yaw,
          e = m.map((v, i) => v + P.e[i] * 0.45 - q[i]),
          el = e[0] * Math.cos(Y) - e[2] * Math.sin(Y),
          ef = e[0] * Math.sin(Y) + e[2] * Math.cos(Y),
          ok = Math.abs(el) < Math.max(0.7, ef * 0.4),
          vf = ok ? sp : cl((ef - 14) * 0.8, 1, sp),
          vl = cl(el * (ef < 25 ? 1.6 : 0.9), -11, 11),
          g = G.world.height(q[0], q[2]);
        return o.fly([Math.sin(Y) * vf + Math.cos(Y) * vl, ef > 25 ? cl((g + 3 - q[1]) * 1.6, -5, 5) : cl(e[1] * 2, -5, 5), Math.cos(Y) * vf - Math.sin(Y) * vl], [Math.sin(Y), 0, Math.cos(Y)]);
      }
      if (!n && W.up.length) {
        // past the last one, or too far off: back over the truck
        const t = S.pick;
        return go({ ...o, u: S.bed.speed() }, [t.x, t.y + 6, t.z], 12);
      }
    }
    if (b === 'home') {
      const g = G.world.height(q[0], q[2]);
      if (!S.home) {
        const B = S.block,
          [x, z] = B ? [B.x + P.e[0] * 0.5, B.z + P.e[2] * 0.5] : S.way.at(1600),
          e = [x - q[0], 0, z - q[2]],
          n = Math.hypot(e[0], e[2]) || 1,
          k = K.know ? 21 : 17;
        return o.fly([(e[0] / n) * k, cl((Math.max(g, G.world.height(q[0] + (e[0] / n) * 10, q[2] + (e[2] / n) * 10)) + (n < 25 ? 1.4 : 2.8) + P.e[1] * (n < 25 ? 0.4 : 1) - q[1]) * 1.8, -5, 5), (e[2] / n) * k], e);
      }
      const u = S.bed.speed(),
        back = S.bed.at(P.e[0] * 0.3, 2.9, -5.5),
        far = Math.hypot(S.bed.at(0, 1.8, -1.6)[0] - q[0], S.bed.at(0, 1.8, -1.6)[2] - q[2]),
        at = S.bed.at(P.e[0] * 0.25, far > 1 ? 2.9 : 1.78, -1.6 + P.e[2] * 0.25),
        d = Math.hypot(back[0] - q[0], back[2] - q[2]),
        look = [u[0], 0, u[2]];
      // a new drone has to be well away from the board before it takes it back
      if (far > 13) P.out = 1;
      if (!P.out) return go({ ...o, u }, S.bed.at(0, 2.6, -22), 14, null, 1.1, 2);
      if (d < 1.6) P.dn = 1;
      if (d > 9) P.dn = 0;
      if (P.dn) return go({ ...o, u }, at, K.know ? 2.2 : 3.2, look, 1.4, 2.6);
      return go({ ...o, u }, back, 14, d > 14 ? null : look, 1.1, 2);
    }
    if (b === 'lights' && S.rack) {
      const R = S.rack,
        Y = 0.42,
        F = [Math.sin(Y), Math.cos(Y)],
        e0 = [q[0] - R.x, q[2] - R.z],
        f = e0[0] * F[0] + e0[1] * F[1],
        l = e0[0] * F[1] - e0[1] * F[0],
        k = K.know ? 21 : 17;
      if (!R.lit) return go({ ...o, u: S.bed.speed() }, [S.pick.x, S.pick.y + 9, S.pick.z], 14); // he has not seen it yet
      // first out in front of the open end, then in. One who does not know it goes straight at it
      if (P.r === undefined) P.r = !(K.know || Math.random() < 0.6);
      if (!P.r && (Math.abs(l) < 2.5 || f < -60) && f < -14 && Math.abs(l) < -f * 0.3) P.r = 1;
      const to = P.r ? [R.x + P.e[0], R.y + 1.7 + P.e[1] * 0.4, R.z + P.e[2]] : [R.x - F[0] * 32, R.y + 5, R.z - F[1] * 32],
        e = to.map((v, i) => v - q[i]),
        n = Math.hypot(e[0], e[2]) || 1,
        g = Math.max(G.world.height(q[0], q[2]), G.world.height(q[0] + (e[0] / n) * 10, q[2] + (e[2] / n) * 10));
      return o.fly([(e[0] / n) * k, n < 22 || P.r ? cl((e[1] / n) * k, -6, 5) : cl((g + 5 - q[1]) * 1.6, -5, 5), (e[2] / n) * k], e);
    }
    const t = S.pick;
    go({ ...o, u: S.bed.speed() }, [t.x, t.y + 7, t.z], 8);
  };
}
0;
