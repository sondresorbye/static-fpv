// What one picture costs, counted in Chrome. Loaded by cost.py before the game. Nothing here is in the game.
// GL: every call that draws, uploads, compiles or changes target is counted. With COST.skip nothing is really drawn, so the
// milliseconds are those of the game's own code and of three.js, not of a graphics card that is not here.
{
  const g = WebGL2RenderingContext.prototype,
    C = (globalThis.COST = { skip: false, on: false, now: globalThis.simClock.real, f: null, first: [] });
  const zero = () => ({ calls: 0, tri: 0, shadow: 0, shadowTri: 0, passes: 0, full: 0, gl: 0, link: [], tex: 0, texB: 0, newTex: [], buf: 0, bufB: 0, newBuf: 0, read: 0, target: '' });
  C.f = zero();
  let fb = null,
    size = new WeakMap(),
    depthOnly = new WeakMap();
  const wrap = (k, f) => {
    const o = g[k];
    g[k] = function (...a) {
      C.f.gl++;
      return f.call(this, o, a);
    };
  };
  const draw = (tri, k, args) =>
    wrap(k, function (o, a) {
      const [mode, n, inst] = args(a),
        t = mode === 4 ? (n / 3) * inst : mode === 5 ? (n - 2) * inst : 0;
      if (inst > 0 && n > 0) {
        C.f.calls++;
        C.f.tri += t;
        if (fb && depthOnly.get(fb)) (C.f.shadow++, (C.f.shadowTri += t));
        if (t <= 2 && n === 6) C.f.full++;
      }
      if (!C.skip) return o.apply(this, a);
    });
  draw(1, 'drawElements', (a) => [a[0], a[1], 1]);
  draw(1, 'drawArrays', (a) => [a[0], a[2], 1]);
  draw(1, 'drawElementsInstanced', (a) => [a[0], a[1], a[4]]);
  draw(1, 'drawArraysInstanced', (a) => [a[0], a[2], a[3]]);
  for (const k of ['clear', 'clearBufferfv', 'clearBufferfi', 'blitFramebuffer', 'invalidateFramebuffer', 'generateMipmap'])
    wrap(k, function (o, a) {
      if (!C.skip || k === 'generateMipmap') return o.apply(this, a);
    });
  wrap('bindFramebuffer', function (o, a) {
    if (a[1] !== fb && a[0] !== 36008) {
      fb = a[1];
      C.f.passes++;
    }
    return o.apply(this, a);
  });
  // a framebuffer with a depth texture and no colour is the shadow map
  wrap('framebufferTexture2D', function (o, a) {
    if (fb && a[1] === 36096) depthOnly.set(fb, true);
    return o.apply(this, a);
  });
  const bytes = (a) => {
    for (const x of a) if (x && x.byteLength !== undefined) return x.byteLength;
    for (const x of a) if (x && x.width && x.height) return x.width * x.height * 4;
    return 0;
  };
  for (const k of ['texImage2D', 'texImage3D', 'texSubImage2D', 'texSubImage3D'])
    wrap(k, function (o, a) {
      const b = bytes(a);
      C.f.tex++;
      C.f.texB += b;
      if (k.startsWith('texI')) C.f.newTex.push((a[3] | 0) + 'x' + (a[4] | 0) + ' ' + (b >> 10) + 'k');
      return o.apply(this, a);
    });
  wrap('texStorage2D', function (o, a) {
    C.f.newTex.push(a[3] + 'x' + a[4]);
    return o.apply(this, a);
  });
  wrap('renderbufferStorageMultisample', function (o, a) {
    C.f.newTex.push('rb' + a[3] + 'x' + a[4] + 'x' + a[1]);
    return o.apply(this, a);
  });
  wrap('bufferData', function (o, a) {
    C.f.newBuf++;
    C.f.bufB += typeof a[1] === 'number' ? a[1] : a[1] ? a[1].byteLength : 0;
    return o.apply(this, a);
  });
  wrap('bufferSubData', function (o, a) {
    C.f.buf++;
    C.f.bufB += a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : a[2] ? a[2].byteLength : 0;
    return o.apply(this, a);
  });
  wrap('linkProgram', function (o, a) {
    C.f.link.push(1);
    return o.apply(this, a);
  });
  wrap('readPixels', function (o, a) {
    C.f.read++;
    return o.apply(this, a);
  });
  for (const k of Object.getOwnPropertyNames(g)) {
    if (!/^(uniform|bind(Buffer|Texture|Vertex)|activeTexture|useProgram|enable|disable|blendF|blendE|depth|cull|frontFace|colorMask|viewport|scissor|vertexAttrib|polygonOffset|drawBuffers)/.test(k)) continue;
    const o = g[k];
    if (typeof o === 'function')
      g[k] = function (...a) {
        C.f.gl++;
        return o.apply(this, a);
      };
  }
  // time inside a function goes to its own heap, and not to the one that called it
  const st = [];
  C.t = {};
  const timed = (o, k, name) => {
    const f = o && o[k];
    if (typeof f !== 'function') return;
    o[k] = function (...a) {
      if (!C.on) return f.apply(this, a);
      const t0 = C.now(),
        me = { name, sub: 0 };
      st.push(me);
      try {
        return f.apply(this, a);
      } finally {
        st.pop();
        const d = C.now() - t0;
        C.t[name] = (C.t[name] || 0) + d - me.sub;
        if (st.length) st.at(-1).sub += d;
      }
    };
  };
  C.watch = (G) => {
    // what is drawn before take-off, and when a part is set up again, is no picture in flight: src/warm.js
    const warm = G.warm;
    if (warm)
      G.warm = function () {
        const f = C.f;
        C.f = zero();
        try {
          return warm.call(this);
        } finally {
          C.f = f;
          C.warmed = true;
        }
      };
    timed(G, 'fly', 'physics');
    for (const [o, k] of [[G.units, 'update'], [G.threats, 'before'], [G.threats, 'update'], [G.uav, 'update'], [G.ops, 'update'], [G.gaps, 'update'], [G.jams, 'update'], [G.bomb, 'update'], [G.link, 'update'], [G.camp, 'tick']]) timed(o, k, 'AI and mission');
    for (const m of Object.values(window.MISSIONS)) timed(m, 'tick', 'AI and mission');
    for (const [o, k] of [[G.fx, 'update'], [G.world, 'update'], [G.fx, 'blast']]) timed(o, k, 'effects');
    for (const [o, k] of [[ui, 'tick'], [ui, 'msgs'], [G.osd, 'draw'], [G.osd, 'card'], [G.nav, 'draw'], [G.gaps, 'draw'], [G.ops, 'draw'], [G.bomb, 'draw'], [G.gaps, 'warn'], [G.threats, 'warn']]) timed(o, k, 'HUD');
    let p = G.snd;
    const seen = new Set();
    for (; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) if (k !== 'constructor' && !seen.has(k) && !Object.getOwnPropertyDescriptor(p, k).get && typeof G.snd[k] === 'function') (seen.add(k), timed(G.snd, k, 'sound'));
    p = G.camp.snd;
    for (const k of ['update', 'tick', 'play', 'music']) timed(p, k, 'sound');
    timed(G.r, 'render', 'drawing');
    timed(G.scene, 'onBeforeRender', 'poses and plants');
  };
  const mem = () => (performance.memory ? performance.memory.usedJSHeapSize : 0);
  C.rows = [];
  C.gc = 0;
  // one frame through the game's own frame step, and what it cost
  C.frame = (dt = 1 / 60) => {
    C.f = zero();
    C.t = {};
    C.on = true;
    const known = C.prog || new Set(),
      m0 = mem(),
      t0 = C.now();
    G.frameStep(dt);
    const ms = C.now() - t0,
      d = mem() - m0,
      f = C.f;
    C.on = false;
    if (d < 0) C.gc++;
    const now = G.r.info.programs || [];
    if (f.link.length) f.link.names = now.filter((p) => !known.has(p.cacheKey)).map((p) => p.cacheKey.split(',')[0].slice(0, 12) + ' ' + p.cacheKey.split(',').at(-1).replace(/\s+/g, ' ').slice(-24));
    C.prog = new Set(now.map((p) => p.cacheKey));
    const s = G.story,
      at = s && s.film && s.film.scenes ? 'opening ' + (s.film.i + 1) : s ? s.beat.id : G.front ? 'part ' + G.front.part : '';
    C.rows.push([at, ms, Math.max(0, d), f.calls, f.tri, f.shadow, f.shadowTri, f.passes, f.full, f.gl, f.link.length, f.newTex.length, f.newBuf, f.texB, f.bufB, C.t, f.calls ? f.newTex.slice(0, 4) : 0, +G.t.toFixed(2), d < 0, G.ops.cut.on && !G.obsOn ? 1 : 0, C.what() + (C.warmed ? ' warm' : '') + (f.link.names ? ' [' + f.link.names.join(' / ') + ']' : '')]);
    C.warmed = false;
  };
  // what is going on, in a word, for the frames that stand out
  C.ev = [];
  C.what = () => {
    const w = C.ev.splice(0).join(' ');
    return w + (G.story && G.story.failed ? ' failed' : '') + (G.obsOn ? ' observer' : '') + (() => {
      const R = G.reel || G.story, k = R && (R.film ? ' clip' : R.side ? ' corner clip' : '');
      return k || '';
    })() + (G.ops.stake.fin ? ' end' : '');
  };
  C.listen = (G) => {
    for (const e of ['start', 'spawn', 'boom', 'kill', 'lost', 'strike', 'hurt', 'reward', 'checkpoint', 'gap', 'request', 'end']) G.bus.on(e, () => C.ev.push(e));
    G.fx.listeners.push(() => C.ev.push('blast'));
  };
}
