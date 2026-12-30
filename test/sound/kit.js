// Flies a planned line in the real game and lets the game itself make the sound of it, in an OfflineAudioContext that is stopped at every
// step (as in markfilm.py). Works on a build from before the new sound too, so that the two can be compared. See moments.py.
(() => {
  const DT = 1 / 60,
    SR = 48000;
  let fr, line, T;
  const S = (window.S = {
    at: [], // [seconds, function]
    // mission, and seconds of sound. The game's own people do not take part: only what the moment asks for is heard
    begin(mid, len) {
      window.LEN = len + 1;
      G.snd.start = () => {};
      G.set.danger = 0;
      G.set.voice = 'off';
      G.start(mid);
      if (G.ops.launch) G.ops.launch.hold = 0;
      for (let i = 0; i < 5; i++) G.world.update(DT, G.cam.position);
      G.state = 'fly';
      G.units.men.length && G.units.men.forEach((m) => (m.gone = m.gone || S.empty));
      delete G.snd.start;
      G.snd.start();
      G.snd.setVol(0.6);
      fr = 0;
      T = 0;
      S.at = [];
      S.ms = [];
      S.log = [];
    },
    // P: [seconds, x, y, z] in order. look: a place, or null for straight ahead
    path(P, look) {
      line = { P, look };
    },
    pos(t) {
      const P = line.P;
      let i = 1;
      while (i < P.length - 1 && P[i][0] < t) i++;
      const a = P[i - 1],
        b = P[i],
        k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
      return [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * k);
    },
    step() {
      const q = G.q,
        a = S.pos(T),
        b = S.pos(T + 0.12),
        v = b.map((x, i) => (x - a[i]) / 0.12),
        old = q.v.slice();
      q.p[0] = a[0], q.p[1] = a[1], q.p[2] = a[2];
      // the motors work when he turns or climbs
      for (let i = 0; i < 3; i++) q.v[i] += (v[i] - q.v[i]) * 0.2;
      const acc = Math.hypot(...q.v.map((x, i) => x - old[i])) / DT,
        sp = Math.hypot(...q.v);
      q.dead = false;
      q.armed = true;
      for (let i = 0; i < 4; i++) q.om[i] = S.om === 0 ? 0 : (S.om ?? 1500) + sp * 14 + Math.min(500, acc * 14) + 25 * Math.sin(T * (7 + i * 1.7) + i * 2) + 14 * Math.sin(T * (23 + i * 3.1));
      const c = G.cam,
        L = line.look || a.map((x, i) => x + (sp > 0.5 ? q.v[i] : i === 2 ? -1 : 0));
      c.position.set(...a);
      c.lookAt(...L);
      c.updateMatrixWorld();
      T += DT;
      G.t += DT;
      for (const e of S.at) if (!e.done && e[0] <= T) (e.done = 1), e[1]();
      G.threats.before(DT);
      G.threats.active = true;
      G.threats.update(DT);
      const real = (window.simClock && simClock.real) || performance.now.bind(performance),
        t0 = real();
      for (const s of G.units.shots.splice(0)) G.snd.c ? G.snd.shot(s) : G.snd.shot(Math.hypot(s[0] - a[0], s[1] - a[1], s[2] - a[2]));
      G.snd.drone(q, G.link, true);
      S.ms.push(real() - t0);
      if (S.each) S.each(T);
    },
    // n rounds of one gun. from: where it stands. miss: how wide the first and the last go. W: a WEAPON. side: 1 right of him, -1 left
    burst(from, W, n, miss, side = 1) {
      const t0 = T;
      for (let i = 0; i < n; i++) {
        const at = t0 + i * W.gap;
        S.at.push([
          at,
          () => {
            const p = G.q.p,
              v = G.q.v,
              d = Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]),
              k = n > 1 ? i / (n - 1) : 1,
              m = (miss[0] + (miss[1] - miss[0]) * k ** 0.7) * side,
              t = d / W.v,
              hx = (p[2] - from[2]) / d,
              hz = -(p[0] - from[0]) / d;
            G.threats.bullet(...from, [p[0] + v[0] * t + hx * m, p[1] + v[1] * t + 0.12 * Math.abs(m) + 0.25 * Math.sin(i * 2.4), p[2] + v[2] * t + hz * m], W.v, W.r, null);
            G.units.shots.push([...from, W]);
          },
        ]);
      }
    },
    async run(sec) {
      const n = Math.round(sec / DT);
      for (let i = 0; i < n; i++) {
        S.step();
        fr++;
        const p = AC.suspend(fr / 60);
        if (fr === 1) window.DONE = AC.startRendering();
        else AC.realResume();
        await p;
      }
    },
    async wav() {
      const t0 = simClock.real();
      AC.realResume();
      const b = await DONE,
        n = Math.round((fr / 60) * SR),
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
  });
})();
0;
