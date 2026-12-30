// The pilot of The Night Drive. Loaded after chasepilot.js, whose hands and eyes it uses: chaseMind says where to fly.
{
  const go = (o, to, sp, look, k = 1.2, lim = 9) => {
    // to a point that moves with the velocity u
    const { q, cl, fly } = o,
      u = o.u || [0, 0, 0],
      e = to.map((v, i) => v - q[i]),
      n = Math.hypot(...e) || 1,
      s = Math.min(sp, n * k);
    fly(e.map((v, i) => u[i] + (v / n) * s).map((v, i) => (i === 1 ? cl(v, -6, 6) : v)), look || [e[0] + u[0], 0, e[2] + u[2]]);
    void lim;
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
    const t = S.pick;
    go({ ...o, u: S.bed.speed() }, [t.x, t.y + 7, t.z], 8);
  };
}
0;
