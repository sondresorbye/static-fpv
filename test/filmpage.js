// Runs in the page of the game, for replayfilm.mjs: flies a recording again and draws it picture by picture, 1/60 s apart, from a camera of choice.
// Everything else goes as when it was flown: the game's own camera is where it was, only what is drawn is another one.
{
  const OA = window.OfflineAudioContext;
  // The sound is made without a clock of its own: it is stopped at every picture and goes on when that picture is ready
  window.AudioContext = window.webkitAudioContext = function () {
    const c = new OA(2, Math.ceil(48000 * FILM.length), 48000);
    FILM.X = c;
    c.go = c.resume.bind(c);
    c.resume = () => Promise.resolve();
    return c;
  };
  const F = (window.FILM = { length: 1, X: null });
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  // o: { cam, fps, height, spots }
  F.start = (o) => {
    Object.assign(F, { o, n: 0, on: false, draws: 0, last: null });
    const P = G.post,
      r = G.r,
      render = P.render,
      raw = r.render;
    if (o.height) {
      P.q.height = o.height;
      if (o.samples && P.rt.samples !== o.samples) (P.rt.samples = o.samples), P.rt.dispose();
    }
    const T3 = G.cam.position.constructor;
    F.cam = G.cam.clone(false);
    let inside = false;
    r.render = function (...a) {
      if (F.on && (inside || o.cam === 'pilot' || o.cam === 'clean')) raw.apply(this, a);
    };
    P.render = function (scene, cam, diag, curve) {
      F.args = [scene, cam, diag, curve];
      if (F.on) F.draw(F.alpha);
    };
    // alpha: how far from the last picture to this one, when a slow one is shown as several
    F.draw = (alpha = 1) => {
      const [scene, cam, diag, curve] = F.args,
        L = F.last;
      inside = true;
      try {
        if (o.cam === 'pilot' || o.cam === 'clean') {
          const p = cam.position.clone(),
            q = cam.quaternion.clone();
          if (alpha < 1 && L && L.p.distanceTo(p) < 6) cam.position.lerpVectors(L.p, p, alpha), cam.quaternion.slerpQuaternions(L.q, q, alpha);
          const a = P.u.osdA.value;
          if (o.cam === 'clean') P.u.osdA.value = 0; // the goggles without a word in them
          render.call(P, scene, cam, diag, curve);
          P.u.osdA.value = a;
          cam.position.copy(p);
          cam.quaternion.copy(q);
          return;
        }
        // no static, no letters, no lens: a clean camera beside it
        const u = P.u,
          clean = { mode: 2, q: 1, osdA: 0, hit: 0, card: 0, dark: 0, an: 0, rain: { x: 0, y: 0 } },
          keep = {};
        for (const k in clean) if (u[k]) (keep[k] = u[k].value), (u[k].value = clean[k]);
        const air = u.air.value.clone(),
          sat = u.sat.value;
        u.air.value.set(0, 0, 0, 0);
        u.sat.value = G.world.sat;
        const M = G.models[G.frame],
          vis = M.visible,
          nose = G.nose && G.nose.visible;
        M.visible = !(G.lost && G.lost.boom);
        if (G.nose) G.nose.visible = false;
        const d = F.place(alpha);
        F.cam.near = 0.05;
        render.call(P, scene, F.cam, d, 0);
        M.visible = vis;
        if (G.nose) G.nose.visible = nose;
        for (const k in keep) u[k].value = keep[k];
        u.air.value.copy(air);
        u.sat.value = sat;
      } finally {
        inside = false;
      }
    };
    // the camera. Returns half the diagonal of the view, in radians
    const at = new T3(),
      dir = new T3(0, 0, -1),
      eye = new T3(),
      look = new T3(),
      v = new T3();
    let first = true,
      was = new T3(1e9, 0, 0),
      zoom = 0.6;
    F.place = (alpha) => {
      const q = G.q,
        dt = 1 / o.fps,
        W = G.world,
        c = F.cam;
      v.set(...q.p);
      if (alpha < 1 && F.lastp && F.lastp.distanceTo(v) < 6) v.lerpVectors(F.lastp, v, alpha);
      if (v.distanceTo(was) > 25) first = true; // another drone
      if (!q.dead) at.copy(v);
      was.copy(v);
      if (o.cam === 'follow') {
        const s = Math.hypot(q.v[0], q.v[2]),
          f = s > 2 ? new T3(q.v[0] / s, cl(q.v[1] / (s + 4), -0.5, 0.4), q.v[2] / s) : new T3(...q.rotate(0, 0, -1, [])).setY(0);
        f.normalize();
        if (first) dir.copy(f);
        else if (!q.dead) dir.lerp(f, 1 - Math.exp(-dt * 2.6)).normalize();
        const want = 1.15 + cl(s * 0.03, 0, 0.9);
        let far = want;
        const pos = (k) => eye.copy(at).addScaledVector(dir, -k).add(new T3(0, 0.24 * k, 0));
        for (; far > 0.5; far -= 0.2) {
          pos(far + 0.3);
          if (W.sees(at.x, at.y + 0.05, at.z, eye.x, eye.y, eye.z)) break;
        }
        F.far = first ? far : F.far + (far - F.far) * (far < F.far ? 0.5 : 0.05);
        pos(F.far);
        eye.y = Math.max(eye.y, W.base(eye.x, eye.z) + 0.2);
        if (first || c.position.distanceTo(eye) > 8) c.position.copy(eye);
        else c.position.lerp(eye, 1 - Math.exp(-dt * 14));
        look.copy(at).addScaledVector(dir, 1.5);
        first = false;
        c.lookAt(look);
        return 0.78;
      }
      // from the ground: it stands still and turns. Another place when the drone is out of sight of this one
      const s = o.spots.find((s) => RP.t < s.to) || o.spots[o.spots.length - 1];
      if (!s) return 0.7;
      if (F.spot !== s) (F.spot = s), (first = true), (zoom = 0);
      c.position.set(...s.p);
      if (first) look.copy(at);
      else look.lerp(at, 1 - Math.exp(-dt * 11)); // the hands are a little late
      const d = Math.max(1.5, c.position.distanceTo(at)),
        z = cl(Math.atan(3.4 / d) * 1.25, 0.09, 0.8);
      zoom = first ? z : zoom + (z - zoom) * (1 - Math.exp(-dt * 2.5));
      first = false;
      const t = F.n / o.fps;
      c.lookAt(look.x + Math.sin(t * 1.1) * d * 0.004, look.y + Math.sin(t * 1.7 + 1) * d * 0.004, look.z);
      return zoom;
    };
  };
  // seconds until the next picture of the recording, without flying it
  F.peek = () => {
    const r = window.RP,
      it = r.it;
    if (!it.ahead) {
      const a = (r.it = { ahead: 1, l: null, next: () => ((a.r = a.l || it.next()), (a.l = null), a.r), look: () => (a.l ||= it.next()) });
      return F.peek();
    }
    const n = it.look();
    return n.done ? null : n.value.us / 1e6;
  };
  // Flies on to the next picture of the film. draw: false while it is on its way to the place where the film starts.
  // Pictures that came 1/60 s apart are shown one by one, also when the clock of the screen was a little off
  F.next = async (draw) => {
    const RPs = window.RP,
      fps = F.o.fps;
    if (!F.more) {
      let k = 0;
      do {
        const dt = F.peek();
        if (dt === null || RPs.done) return false;
        const want = (RPs.t + dt) * fps - F.n;
        k = want < 0.3 ? 0 : want < 1.7 ? 1 : Math.round(want);
        F.more = k;
        F.k = k;
        F.on = draw && k > 0;
        F.alpha = 1 / Math.max(1, k);
        if (G.cam) F.last = { p: G.cam.position.clone(), q: G.cam.quaternion.clone() };
        F.lastp = G.cam.position.clone().set(...G.q.p);
        if (!RPs.step()) return false;
        await null;
      } while (!k);
    } else if (draw) {
      F.on = true;
      F.draw((F.k - F.more + 1) / F.k);
    }
    F.more--;
    F.n++;
    F.on = false;
    if (F.X) {
      const p = F.X.suspend(F.n / fps);
      if (!F.done) F.done = F.X.startRendering();
      else F.X.go();
      await p;
    }
    return true;
  };
  F.wav = async (from, to) => {
    if (!F.X) return '';
    F.X.go();
    const b = await F.done,
      a = Math.round(from * 48000),
      n = Math.min(b.length, Math.round(to * 48000)) - a,
      o = new Int16Array(n * 2);
    for (const c of [0, 1]) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) o[i * 2 + c] = cl(d[a + i], -1, 1) * 32767;
    }
    const u = new Uint8Array(o.buffer);
    let s = '';
    for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    return btoa(s);
  };
  // Where a camera on the ground can stand: the flight in pieces of a few seconds, and for each the place that sees the most of it
  F.scout = async () => {
    const W = G.world,
      way = [];
    G.r.render = () => {};
    RP.begin();
    while (RP.step()) {
      way.push([RP.t, ...G.q.p, G.q.dead ? 1 : 0]);
      if (RP.n % 120 === 0) await new Promise((f) => setTimeout(f));
    }
    const out = [];
    let i = 0,
      old = null;
    while (i < way.length) {
      let j = i,
        len = 0;
      for (; j + 1 < way.length; j++) {
        const [t, x, y, z] = way[j],
          n = way[j + 1],
          d = Math.hypot(n[1] - x, n[2] - y, n[3] - z);
        if (d > 15) break; // the next drone
        len += d;
        if (t - way[i][0] > 6 || (len > 110 && t - way[i][0] > 2.5)) break;
      }
      const all = way.slice(i, j + 1).filter((p) => !p[4]),
        l = (all.length ? all : way.slice(i, i + 1)).filter((_, k) => k % 8 === 0);
      let best = null;
      // leaves: the game sees through them, a camera does not
      const mid = l[l.length >> 1],
        leaves = (W.veg.items || []).filter((t) => t.r > 0.4 && Math.hypot(t.x - mid[1], t.z - mid[3]) < 70 + t.r),
        hidden = (p, x, y, z) =>
          leaves.some((t) => {
            const a = [x - p[0], y - p[1], z - p[2]],
              c = [t.x - p[0], t.y + t.r - p[1], t.z - p[2]],
              k = cl((a[0] * c[0] + a[1] * c[1] + a[2] * c[2]) / (a[0] ** 2 + a[1] ** 2 + a[2] ** 2 || 1), 0, 1);
            return Math.hypot(c[0] - a[0] * k, c[1] - a[1] * k, c[2] - a[2] * k) < t.r * 0.75;
          });
      const rate = (p) => {
        let see = 0,
          near = 1e9,
          steep = 0,
          sum = 0;
        for (const [, x, y, z] of l) {
          const d = Math.hypot(x - p[0], y - p[1], z - p[2]);
          near = Math.min(near, d);
          sum += d;
          if (y - p[1] > d * 0.55) steep++; // only the sky behind it
          if (d < 140 && W.sees(...p, x, y + 0.05, z) && !hidden(p, x, y, z)) see++;
        }
        return see / l.length - 0.0035 * (sum / l.length) - (near < 1.6 ? 0.5 : 0) - (0.5 * steep) / l.length;
      };
      // the one that is there goes on if it still sees well
      if (old) best = { p: old, s: rate(old) + 0.12 };
      for (const f of [0.35, 0.6, 0.85]) {
        const [, x, y, z] = l[Math.floor((l.length - 1) * f)];
        for (const r of [3, 5, 8, 13, 20, 30])
          for (let a = 0; a < 6.28; a += 0.52) {
            const X = x + Math.cos(a) * r,
              Z = z + Math.sin(a) * r,
              g = W.base(X, Z);
            // on the ground, or on the floor he flies over in a house
            for (const h of y - g > 3.5 && r < 9 ? [g + 1.5, y - 0.6] : [g + 0.5, g + 1.6]) {
              const p = [X, h, Z];
              if (leaves.some((t) => Math.hypot(t.x - X, t.y + t.r - h, t.z - Z) < t.r + 0.7)) continue;
              // not inside something
              if (![[1, 0], [-1, 0], [0, 1], [0, -1]].every(([m, n]) => W.sees(X, h, Z, X + m * 0.35, h, Z + n * 0.35))) continue;
              const air = h > g + 2 && W.sees(X, h, Z, X, h - 2.2, Z); // nothing to stand on
              const s = rate(p) - (air ? 0.6 : 0);
              if (!best || s > best.s) best = { p, s };
            }
          }
      }
      old = best.p;
      out.push({ to: way[j][0], p: best.p, s: best.s });
      i = j + 1;
      await new Promise((f) => setTimeout(f));
    }
    return { spots: out, sec: RP.t, bad: RP.bad.length };
  };
}
