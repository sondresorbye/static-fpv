// The page side of the film: one step of the game like frameStep() does it, hands on the sticks, and the way into a shot.
// Everything that flies goes through G.input.read, so the motion is the game's own physics in acro.
window.RIG = (() => {
  const cl = (x, a, b) => Math.max(a, Math.min(b, x)),
    sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    len = (a) => Math.hypot(...a),
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    inv = (w) => cl((Math.sign(w) * (-70 + Math.sqrt(4900 + 2400 * Math.abs(w)))) / 1200, -1, 1); // degrees a second to stick
  const st = { r: 0, p: 0, y: 0, t: 0 },
    want = { r: 0, p: 0, y: 0 };
  let S0 = null, // the shot
    gone = false,
    frame = 0;
  let heard = 0; // pictures of sound
  // Sticks for a wanted velocity w and a place to look. ff: acceleration that is known to come. The sticks move like thumbs do, not at once.
  const hands = (w, look, o = {}) => {
    const q = G.q,
      g = 9.81,
      u = q.rotate(0, 1, 0, []),
      f = q.rotate(0, 0, -1, []),
      r = q.rotate(1, 0, 0, []),
      a = sub(w, q.v).map((v, i) => v * (o.k || 2.6) + (o.ff ? o.ff[i] : 0)),
      sp = len(q.v),
      dr = (o.drag ?? 0.0165) * sp; // lean for the air resistance
    for (const i of [0, 2]) a[i] += q.v[i] * dr;
    a[1] += g;
    const h = Math.hypot(a[0], a[2]),
      m = o.lean || 22;
    if (h > m) (a[0] *= m / h), (a[2] *= m / h);
    if (a[1] < 1.2 && !o.free) a[1] = 1.2;
    const L = len(a),
      n = a.map((v) => v / L),
      e = cross(u, n),
      K = o.stiff || 420;
    want.p = -inv(cl(dot(e, r) * K, -420, 420));
    want.r = inv(cl(dot(e, f) * K, -420, 420));
    const yaw = Math.atan2(-f[0], -f[2]),
      d = look ? Math.atan2(-look[0], -look[2]) : yaw;
    want.y = -inv(cl(Math.atan2(Math.sin(d - yaw), Math.cos(d - yaw)) * 170, -220, 220));
    const s = o.quick || 0.35;
    for (const i of ['r', 'p', 'y']) st[i] += (want[i] - st[i]) * s;
    st.t += (cl(q.hover * Math.pow((L * Math.max(o.free ? 0 : 0.1, dot(u, n))) / g, 0.6), 0, 1) - st.t) * 0.5;
  };
  // A smooth line through points [x, height, z, speed]. abs: heights are over the sea, not over the ground
  const line = (pts, abs) => {
    const P = pts.map((p) => [p[0], abs ? p[1] : G.world.height(p[0], p[2]) + p[1], p[2], p[3]]),
      out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i - 1] || P[i].map((v, k) => 2 * v - P[i + 1][k]),
        b = P[i],
        c = P[i + 1],
        d = P[i + 2] || c.map((v, k) => 2 * v - b[k]),
        n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / 0.5));
      for (let j = 0; j < n; j++) {
        const t = j / n;
        out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
      }
    }
    out.push(P.at(-1));
    let s = 0;
    out.forEach((p, i) => (p[4] = s += i ? Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1], p[2] - out[i - 1][2]) : 0));
    return out;
  };
  // follows a line: leans into what is coming
  const follow = (l, o = {}) => {
    const q = G.q;
    let b = 1e9,
      i = l.i || 0;
    for (let k = i; k < Math.min(l.length, i + 40); k++) {
      const d = len(sub(l[k], q.p));
      if (d < b) (b = d), (l.i = k);
    }
    i = l.i;
    const at = (m) => {
        let k = i;
        while (k < l.length - 1 && l[k][4] < l[i][4] + m) k++;
        return l[k];
      },
      v = l[i][3],
      A = at(v * 0.1 + 0.6),
      B = at(v * 0.1 + 1.6),
      C = at(v * 0.1 + 4.6),
      D = at(v * 0.1 + 5.6),
      un = (a) => a.map((c) => c / (len(a) || 1)),
      t = un(sub(B, A)),
      t2 = un(sub(D, C)),
      e = sub(at(v * 0.1), q.p.map((p, k) => p + q.v[k] * 0.1)),
      al = dot(e, t),
      side = e.map((c, k) => c - t[k] * al),
      last = i >= l.length - 3;
    hands(t.map((c, k) => c * v * cl(v / Math.max(4, len(q.v)), 0.9, 1.4) + side[k] * 2.4), o.look ? sub(typeof o.look === 'function' ? o.look() : o.look, q.p) : sub(at(o.ahead || 9), q.p).map((c, k) => (last ? t[k] : c)), { ff: last ? null : sub(t2, t).map((c) => (c * v * v) / 4), ...o });
    return i / (l.length - 1);
  };
  // Dives on a target the way it is done: the camera stays on it, the motors hold the line and gravity does the rest. at: [x, y, z], v: how it moves
  const aim = (at, v = [0, 0, 0], o = {}) => {
    const q = G.q,
      T = (G.tilt() * Math.PI) / 180,
      f = q.rotate(0, 0, -1, []),
      u = q.rotate(0, 1, 0, []),
      r = q.rotate(1, 0, 0, []),
      c = f.map((k, i) => k * Math.cos(T) + u[i] * Math.sin(T)),
      cu = u.map((k, i) => k * Math.cos(T) - f[i] * Math.sin(T)),
      un = (a) => a.map((k) => k / (len(a) || 1)),
      d0 = sub(at, G.cam.position.toArray()),
      D = len(d0),
      los = un(d0),
      rel = sub(q.v, v),
      go = Math.max(0.35, D / Math.max(8, dot(rel, los))),
      vp = rel.map((k, i) => k - los[i] * dot(rel, los)),
      gp = [0, -9.81, 0].map((k, i) => k + los[i] * 9.81 * los[1]),
      push = o.push || 0, // more along the way in, by leaning over further
      ap = vp.map((k, i) => (-k * (o.n || 2.6)) / go - gp[i]),
      w = un(sub(los, cu.map((k) => k * push))), // the target a little over or under the middle
      cud = un(ap.map((k, i) => k - w[i] * dot(ap, w))),
      e1 = cross(c, w),
      e2 = cross(cu, cud),
      K = o.stiff || 340,
      e = e1.map((k, i) => k + e2[i] * 0.6);
    want.p = -inv(cl(dot(e, r) * K, -400, 400));
    want.r = inv(cl(dot(e, f) * K, -400, 400));
    want.y = -inv(cl(dot(e, u) * K, -240, 240));
    for (const i of ['r', 'p', 'y']) st[i] += (want[i] - st[i]) * (o.quick || 0.3);
    const L = Math.max(0, dot(ap, cu)) / Math.cos(T);
    st.t += (cl(q.hover * Math.pow(L / 9.81, 0.6), 0, 1) - st.t) * 0.4;
    return D;
  };
  // follows something that drives: back and side in metres from it, h over the ground, fast: how much quicker than it at most
  const tail = (u, back, side, h, fast = 10, o = {}) => {
    const q = G.q,
      sp = u.driver ? u.driver.sp : u.v || 0,
      s = Math.sin(u.yaw),
      c = Math.cos(u.yaw),
      p = [u.x - s * back + c * side, 0, u.z - c * back - s * side],
      e = sub(p, q.p),
      al = e[0] * s + e[2] * c,
      la = e[0] * c - e[2] * s,
      f = sp + cl(al * 0.8, -fast, fast),
      l = cl(la * 1.4, -9, 9),
      v = [f * s + l * c, 0, f * c - l * s];
    let g = -99;
    for (const t of [0, 0.3, 0.6]) g = Math.max(g, G.world.height(q.p[0] + q.v[0] * t, q.p[2] + q.v[2] * t));
    v[1] = cl((g + h - q.p[1]) * 2.2, -7, 7);
    hands(v, o.look || [u.x - q.p[0], 0, u.z - q.p[2]], { quick: 0.25, ...o });
    return al;
  };
  // puts the drone somewhere in flight, leaning as it would at that speed
  const put = (p, v, abs) => {
    const q = G.q,
      sp = Math.hypot(v[0], v[2]),
      yaw = Math.atan2(-v[0], -v[2]),
      pit = -Math.min(1, 0.0165 * sp * sp / 9.81 + 0.05),
      a = [Math.cos(yaw / 2), 0, Math.sin(yaw / 2), 0],
      b = [Math.cos(pit / 2), Math.sin(pit / 2), 0, 0];
    q.q = [a[0] * b[0], a[0] * b[1] + 0, a[2] * b[0], -a[2] * b[1]];
    q.p = [p[0], abs ? p[1] : G.world.height(p[0], p[2]) + p[1], p[2]];
    q.v = [...v];
    q.w = [0, 0, 0];
    q.armed = true;
    q.dead = false;
    G.lost = null;
    const o = Math.sqrt((q.f.mass * 9.81) / 4 / q.f.kT) * 1.05;
    q.om = [o, o, o, o];
    const L = G.ops.launch;
    L.hold = '';
    L.air = 0;
    L.guard = 0;
    Object.assign(st, { r: 0, p: 0, y: 0, t: q.hover });
  };
  const start = (l) => put(l[0], sub(l[2], l[0]).map((c) => (c / len(sub(l[2], l[0]))) * l[0][3]), true);
  const step = () => {
    const S = G.story,
      s = S0;
    if (s.pilot) {
      if (s.each) s.each(S, RIG.t);
      if (s.fly && s.fly(S, RIG.t) === true) G.input.poll(), G.fly(1 / 60);
      else xstep();
      return rest();
    }
    G.input.poll();
    if (G.q.dead) st.r = st.p = st.y = st.t = 0;
    else if (G.ops.launch.hold) (st.r = st.p = st.y = 0), (st.t = G.q.hover + (G.t % 0.4 < 0.2 ? 0.06 : 0));
    else if (s.go && !gone) s.hold ? put(typeof s.hold === 'function' ? s.hold(S) : s.hold, [0, 0, 0], 1) : hands([0, 0, 0], null); // waits, or is held somewhere safe
    else if (s.fly) s.fly(S, RIG.t);
    if (s.each) s.each(S, RIG.t);
    G.fly(1 / 60);
    rest();
  };
  const rest = () => {
    RIG.t += 1 / 60;
    ui.tick(1 / 60);
    const k = (G.story || G.ops.stake).rate / 60;
    G.artillery(k);
    G.world.update(k, G.cam.position);
    G.fx.update(k, G.cam.position);
  };
  return {
    cl, sub, dot, len, cross, st, hands, line, follow, aim, tail, put, start, step,
    t: 0, // seconds since the way in began, before the first picture it is negative
    begin(s) {
      S0 = s;
      simSeed(s.seed || 5);
      Object.assign(G.set, { voice: 'off', danger: 1, video: 0, mode: 'acro', vol: 60, nav: 1 }, s.set);
      G.input.read = () => ({ ...st, tFull: st.t, arm: null, load: s.load ?? null, reset: null, drop: null, reward: null });
      G.snd.start = () => {};
      if (s.tilt) G.tilt = () => s.tilt;
      if (s.safe) G.threats.hurt = () => {};
      if (s.beat) G.camp.from = { id: s.m, beat: s.beat, m: { legs: 1, line: 1, lost: {}, hurt: {}, own: 0, tank: 0, krater: 1, krok: 0, barn: 1, fled: 0, stop: 0, wreck: null, told: 0, ...s.mem } };
      G.start(s.m);
      const S = G.story;
      if (S && S.film && !s.film) {
        try {
          S.film.end();
        } catch (e) {}
        S.due = null;
        S.film = S.view = null;
      }
      G.set.mode = 'acro';
      if (s.pilot) loadPilot(s);
      G.set.mode = s.pilot === 'train' ? 'angle' : 'acro';
      RIG.t = -(s.pre || 0);
      if (s.setup) s.setup(S);
      for (let i = 0, n = Math.round((s.pre || 0) * 60); i < n; i++) {
        if (s.go && i === n - Math.round((s.run ?? 1.2) * 60)) (gone = true), s.go(S), s.pulse || ((G.uav.next = 60), (G.uav.r = -1)), s.quiet && ((G.msgs.length = 0), ui.msgs(G.msgs)); // where the flight that is seen begins
        step();
        if (i > n - 20) G.draw(1 / 60); // the light meter and the text on the picture settle
      }
      frame = heard = 0;
      return RIG.info();
    },
    // The picture. link: how good the signal is in the film, whatever it was in the flight: [second, quality] ...
    draw(dt) {
      const L = G.link, a = RIG.link, v = L.v, c = L.c, r = L.rssi;
      if (a && !G.q.dead) {
        let i = 0;
        while (i < a.length - 1 && a[i + 1][0] <= RIG.t) i++;
        const m = a[i], n = a[i + 1] || m, q = m[1] + (n[1] - m[1]) * cl((RIG.t - m[0]) / Math.max(0.01, n[0] - m[0]), 0, 1);
        // the number in the goggles falls the whole film. The picture itself is mostly clean, and goes in short bursts that lie between what happens
        L.c = q;
        L.v = RIG.raw ? q : 1 - (1 - q) * 0.32;
        for (const [b, l, d] of RIG.burst || []) if (RIG.t >= b && RIG.t < b + l) (L.v = d * (0.85 + 0.3 * Math.abs(Math.sin(RIG.t * 97)))), (L.c = Math.min(L.c, 0.46 + d * 0.2));
        L.rssi = Math.round(-52 - 46 * (1 - q));
      }
      if (G.units.soldiers && G.units.soldiers.draw) G.units.soldiers.draw(G.cam);
      G.ops.tv.card = null;
      // no game texts in the film: not THROUGH, and of the results only what stands in the static (SHOT DOWN)
      if (G.gaps && !G.gaps.quiet) { G.gaps.quiet = 1; G.gaps.show = () => {}; }
      if (G.osd && !G.osd.cut && G.osd.card) { const f = G.osd.card; G.osd.card = function (dt, V) { if (V.hit === 'lost' && G.lost && G.lost.why === 'shot' && G.lost.t < 0.3) return f.call(this, dt, V); this.g.clearRect(0, 0, this.c.width, 500); this.box.length = 0; this.t.needsUpdate = true; }; }
      if (G.osd && !G.osd.cut) { const f = G.osd.text; G.osd.cut = 1; G.osd.text = function (s, ...a) { return (/PAYLOAD|WEAK SIGNAL/.test(s) || (innerHeight > innerWidth && /km\/h|^-?\d+ ?m$/.test(s))) ? undefined : f.call(this, s, ...a); }; }
      G.draw(dt);
      L.v = v; L.c = c; L.rssi = r;
    },
    sound() {
      heard = 0;
      delete G.snd.start;
      G.snd.start();
    },
    // one picture. draw: false when only the sound is wanted, or when the picture is there already
    async next(draw, sound) {
      step();
      step();
      if (draw) RIG.draw(1 / 30);
      frame++;
      if (sound) {
        const p = AC.suspend(++heard / 30);
        if (heard === 1) window.DONE = AC.startRendering();
        else AC.realResume();
        await p;
      }
    },
    async wav() {
      AC.realResume();
      const b = await DONE,
        n = Math.round((heard / 30) * 48000),
        o = new Float32Array(n * 2);
      for (const c of [0, 1]) {
        const d = b.getChannelData(c);
        for (let i = 0; i < n; i++) o[i * 2 + c] = d[i];
      }
      let s = '';
      const u = new Uint8Array(o.buffer);
      for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
      return btoa(s);
    },
    info() {
      const S = G.story,
        q = G.q;
      return `${RIG.say ? RIG.say() + ' ' : ''}${RIG.t.toFixed(2)} ${S ? S.beat.id : G.mid} p ${q.p.map((v) => v.toFixed(1))} v ${q.speed.toFixed(1)} alt ${(q.p[1] - G.world.height(q.p[0], q.p[2])).toFixed(1)}${G.lost ? ' LOST ' + G.lost.why + (G.lost.boom ? '*' : '') : ''}${G.obsOn ? ' OBS' : ''}${S && S.failed ? ' FAILED' : ''}`;
    },
  };
})();
