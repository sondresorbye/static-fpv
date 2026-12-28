// Scripted pilots for dodge.py: one drone, from where the game really starts it, against what really stands there.
// Stick values only, through the simulated radio. They fly in angle mode, but the guns are told that it is acro (ease 1),
// which is how the owner flies. Everything is found out from the outside, so the table can be compared from version to version.
(() => {
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
    H = (x, z) => G.world.height(x, z),
    rnd = (a, b) => a + Math.random() * (b - a);
  // flies a wanted velocity with the nose towards yaw. hard: all the stick there is
  const vel = (w, yaw, hard) => {
    const q = G.q,
      f = q.rotate(0, 0, -1, []),
      hd = Math.atan2(f[0], -f[2]),
      e = Math.atan2(Math.sin(yaw - hd), Math.cos(yaw - hd)),
      fx = Math.sin(hd),
      fz = -Math.cos(hd),
      vf = q.v[0] * fx + q.v[2] * fz,
      vs = -q.v[0] * fz + q.v[2] * fx,
      wf = w[0] * fx + w[2] * fz,
      ws = -w[0] * fz + w[2] * fx,
      k = hard === 1 ? 0.5 : hard ? 0.3 : 0.15,
      m = Math.min(1, hard === 1 ? 1 : 0.85 + ((q.drag - 1) || 0) * 0.32),
      pit = cl((wf - vf) * k + wf * (0.026 + ((q.drag - 1) || 0) * 0.0155), -m, m), // the last part: more lean for the air resistance above 1,
      rol = cl((ws - vs) * k + ws * 0.012, -m, m),
      tilt = Math.max(0.35, q.rotate(0, 1, 0, [])[1]);
    window.vi = cl((window.vi || 0) + (w[1] - q.v[1]) * 0.0006, -0.2, 0.25);
    const t = cl(q.hover / tilt + (w[1] - q.v[1]) * (hard ? 0.12 : 0.07) + window.vi, 0, 1);
    P.axes = [rol, pit, (!q.armed && !q.dead ? 0 : t) * 2 - 1, cl(e * 1.4, -0.8, 0.8), 0, 0, 0, 0];
  };
  // height over the highest ground, fence or low wall just ahead
  const over = (h, k = 1.6) => {
    const p = G.q.p,
      v = G.q.v;
    let g = -99;
    for (const s of [0, 0.35, 0.7, 1.1]) g = Math.max(g, H(p[0] + v[0] * s, p[2] + v[2] * s));
    return cl((g + h - p[1]) * k, -8, 9);
  };
  // the way between trees and houses that is closest to the wanted one
  const steer = (x, z, D, gx = x, gz = z) => {
    const p = G.q.p,
      W = G.world,
      h0 = Math.atan2(x - p[0], -(z - p[2])),
      y = p[1],
      far = (u) => Math.hypot(u.x - p[0], u.z - p[2]) < 38 && Math.hypot(u.x - gx, u.z - gz) > 3,
      men = G.units.men.filter((m) => m.alive && !m.gone && far(m)),
      cars = G.units.vehicles.filter(far);
    let b = null;
    for (let i = -10; i <= 10; i++) {
      const e = i * 0.11,
        s = Math.sin(h0 + e),
        c = -Math.cos(h0 + e);
      let k = Math.abs(e) * 8;
      for (let d = 2; d < Math.min(D, 34); d += 1.4) {
        const X = p[0] + s * d,
          Z = p[2] + c * d;
        for (const t of W.trunks.get(X, Z) || []) {
          const r = Math.hypot(t.x - X, t.z - Z);
          if (y < t.y + t.h && r < 1.1 + t.r) k += (36 - d) * (1.5 - Math.min(1.4, r));
          else if (t.cr && Math.abs(y - t.cy) < (t.ch || t.cr) && r < t.cr * 0.7) k += (36 - d) * 0.25;
        }
        for (const o of W.solids.get(X, Z) || []) {
          const u = X - o.x,
            v = Z - o.z;
          if (y > o.y0 - 0.6 && y < o.y1 + 0.5 && Math.abs(u * o.c - v * o.s) < o.hx + 0.9 && Math.abs(u * o.s + v * o.c) < o.hz + 0.9) k += (36 - d) * 1.2;
        }
        if (H(X, Z) > y - 0.6) k += 1;
        // the load goes off within 1.6 m of a man, so nobody flies low straight over a trench
        if (y - H(X, Z) < 4.5) for (const m of men) if (Math.abs(m.x - X) < 2.4 && Math.abs(m.z - Z) < 2.4) k += (36 - d) * 0.8;
        for (const u of cars) if (y < u.y + 4 && Math.abs(u.x - X) < 3.6 && Math.abs(u.z - Z) < 3.6) k += (36 - d);
      }
      if (!b || k < b[0]) b = [k, h0 + e];
    }
    return b;
  };
  // is there something in the way if he throws it to this side?
  const blocked = (f, side, v) => {
    const p = G.q.p,
      q = G.q.v,
      W = G.world;
    for (let t = 0.1; t < 0.95; t += 0.1) {
      // it takes a moment to turn, so the first part follows the speed it has
      const k = Math.min(1, t * 1.4),
        X = p[0] + (q[0] * (1 - k) + (f[0] * v - f[1] * side) * k) * t,
        Z = p[2] + (q[2] * (1 - k) + (f[1] * v + f[0] * side) * k) * t;
      for (const c of W.trunks.get(X, Z) || []) if (p[1] < c.y + c.h && Math.hypot(c.x - X, c.z - Z) < 1.5 + c.r) return true;
      for (const o of W.solids.get(X, Z) || []) {
        const a = X - o.x,
          b = Z - o.z;
        if (p[1] > o.y0 - 0.6 && p[1] < o.y1 + 0.6 && Math.abs(a * o.c - b * o.s) < o.hx + 1.2 && Math.abs(a * o.s + b * o.c) < o.hz + 1.2) return true;
      }
    }
    return false;
  };
  const enemy = (p, r) => {
    let b = null,
      bd = r;
    for (const m of G.units.men) {
      if (!m.alive || m.own || m.gone || m.yields) continue;
      const d = Math.hypot(m.x - p.x, m.z - p.z);
      if (d < bd) (bd = d), (b = m);
    }
    return b;
  };
  // what the marker on the screen points at, or the enemy nearest to it. [x, y, z, unit]
  const goal = () => {
    const l = (G.m.targets ? G.m.targets(G) : []).filter((t) => !t.own),
      t = l.find((t) => t.main) || l[0];
    if (G.mid === 'ruins') {
      const h = G.hides.find((h) => !h.done);
      return [h.door.x, h.door.y, h.door.z, null];
    }
    if (G.mid === 'free') {
      const v = G.units.vehicles.find((v) => v.type === 'ifv');
      return [v.x, v.y + 1.2, v.z, v];
    }
    if (!t) return null;
    if (t.u) {
      const u = t.u,
        k = Math.hypot(u.x - G.q.p[0], u.z - G.q.p[2]) / 20,
        v = u.driver ? u.driver.sp : u.v || 0;
      return [u.x + Math.sin(u.yaw) * v * k, u.y + (u.d ? u.d.size[1] * 0.5 : 0.8), u.z + Math.cos(u.yaw) * v * k, u];
    }
    const m = enemy(t, 30);
    return m && G.mid !== 'tur' ? [m.x, m.y + 0.8, m.z, m] : [t.x, G.mid === 'tur' ? H(t.x, t.z) + 2 : H(t.x, t.z) + 1, t.z, null];
  };
  // everybody who could fire, [x, y, z, reach]
  const guns = () => {
    const l = [];
    for (const v of G.units.vehicles) if (v.alive && !v.own && !v.off && v.d.gun) l.push([v.x, v.y + (v.type === 'nest' ? 1.1 : 2.5), v.z, v.d.range]);
    for (const m of G.units.men) if (m.alive && !m.own && !m.gone && !m.nest && !m.tube && l.length < 26) l.push([m.x, m.y + 1.5, m.z, G.units.range]);
    return l;
  };
  // the way in with the fewest eyes on it: a search over cells of 10 m
  const cover = (g) => {
    const p = G.q.p,
      C = 12,
      M = 90,
      x0 = Math.min(p[0], g[0]) - M,
      z0 = Math.min(p[2], g[2]) - M,
      nx = Math.ceil((Math.abs(p[0] - g[0]) + 2 * M) / C),
      nz = Math.ceil((Math.abs(p[2] - g[2]) + 2 * M) / C),
      L = guns(),
      N = nx * nz,
      cost = new Float32Array(N).fill(-1),
      dist = new Float32Array(N).fill(1e9),
      from = new Int32Array(N).fill(-1),
      id = (x, z) => cl(Math.floor((z - z0) / C), 0, nz - 1) * nx + cl(Math.floor((x - x0) / C), 0, nx - 1),
      eyes = (i) => {
        if (cost[i] >= 0) return cost[i];
        const x = x0 + ((i % nx) + 0.5) * C,
          z = z0 + (Math.floor(i / nx) + 0.5) * C,
          y = H(x, z) + 2.4;
        let n = 0;
        for (const e of L) if (Math.hypot(e[0] - x, e[2] - z) < e[3] && G.world.sees(e[0], e[1], e[2], x, y, z)) n++;
        if (G.world.solids.get(x, z)?.length > 6) n += 3;
        return (cost[i] = 1 + Math.min(n, 8) * 0.45);
      },
      a = id(p[0], p[2]),
      b = id(g[0], g[2]),
      Q = [[0, a]];
    dist[a] = 0;
    while (Q.length) {
      const [d, i] = Q.pop();
      if (i === b) break;
      if (d > dist[i]) continue;
      const cx = i % nx,
        cz = Math.floor(i / nx);
      for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const X = cx + ux,
          Z = cz + uz;
        if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue;
        const j = Z * nx + X,
          e = d + Math.hypot(ux, uz) * eyes(j);
        if (e < dist[j]) {
          dist[j] = e;
          from[j] = i;
          let lo = 0,
            hi = Q.length;
          while (lo < hi) {
            const m = (lo + hi) >> 1;
            Q[m][0] > e ? (lo = m + 1) : (hi = m);
          }
          Q.splice(lo, 0, [e, j]);
        }
      }
    }
    const W = [];
    for (let i = b; i >= 0 && i !== a; i = from[i]) W.unshift([x0 + ((i % nx) + 0.5) * C, z0 + (Math.floor(i / nx) + 0.5) * C]);
    W.pop();
    return W;
  };
  // h: height. v: speed. weave: throws it from side to side. cover: picks the way in. brk: breaks when a round cracks past. hold: stops there
  window.STYLES = {
    'level 5 m': { h: 5, v: 18 },
    'level 15 m': { h: 15, v: 18 },
    'level 30 m': { h: 30, v: 18 },
    'level 60 m': { h: 60, v: 18 },
    'fast 15 m': { h: 15, v: 30 },
    'hover 15 m': { h: 15, v: 18, hold: 60 },
    'low straight': { h: 2.6, v: 18 },
    'low weave': { h: 3, v: 19, weave: 1, brk: 1 },
    'low cover weave': { h: 2.6, v: 19, weave: 1, brk: 1, cover: 1 },
  };
  window.cl ||= cl; // follow() needs it
  window.hand = (S, g) => {
    const q = G.q,
      p = q.p,
      s = S.style,
      dx = g[0] - p[0],
      dz = g[2] - p[2],
      d = Math.hypot(dx, dz) || 1;
    if (s.hold && (d < s.hold || S.held)) {
      S.held ||= [p[0] + (dx / d) * 8, p[2] + (dz / d) * 8];
      return vel([cl((S.held[0] - p[0]) * 0.8, -5, 5), over(s.h), cl((S.held[1] - p[2]) * 0.8, -5, 5)], Math.atan2(dx, -dz));
    }
    const dive = Math.max(s.weave ? 24 : 30, s.h * 1.15);
    if (d < dive) {
      const v = Math.min(s.v, 20),
        D = Math.hypot(d, g[1] - p[1]),
        t = D / v,
        y = (g[1] - p[1]) / Math.max(0.25, t);
      let a = Math.atan2(dx, -dz);
      if (d > 7) a = steer(g[0], g[2], d - 5)[1];
      return vel([Math.sin(a) * v, cl(y, -16, 9), -Math.cos(a) * v], Math.atan2(dx, -dz), d < 14 ? 1 : 0);
    }
    let tx = g[0],
      tz = g[2];
    if (s.cover && d < 420) {
      if (!S.way) S.way = cover(g);
      while (S.way.length && Math.hypot(S.way[0][0] - p[0], S.way[0][1] - p[2]) < 15) S.way.shift();
      while (S.way.length > 1 && Math.hypot(S.way[1][0] - p[0], S.way[1][1] - p[2]) < Math.hypot(S.way[0][0] - p[0], S.way[0][1] - p[2])) S.way.shift();
      if (S.way.length) [tx, tz] = S.way[0];
    }
    if (!(S.tick = (S.tick || 0) - 1 / 60) || S.tick < 0) (S.tick = 0.05), (S.st = steer(tx, tz, d - 3, g[0], g[2]));
    const a = S.st[1],
      up = S.st[0] > 90 ? 5 : 0, // nothing open ahead: over it
      f = [Math.sin(a), -Math.cos(a)];
    let side = 0,
      lift = 0;
    if (s.weave) {
      S.wt = (S.wt ?? 0) - 1 / 60;
      if (S.wt < 0) {
        S.wt = rnd(0.7, 1.1);
        S.ws = -(S.ws || (Math.random() < 0.5 ? 1 : -1));
      }
      if (S.st[0] < 14) side = S.ws * 11 * (s.calm || 1);
      if (side && blocked(f, side, s.v)) (side = -side), (S.ws = -S.ws);
      if (side && blocked(f, side, s.v)) side = 0;
      // a crack close by: after the time a person needs, a harder turn the other way
      const T = G.threats;
      if (s.brk && S.last !== undefined && S.last > (S.seen ?? -9) + 1.1) (S.seen = S.last), (S.at = S.t + rnd(0.3, 0.6));
      if (S.at && S.t > S.at) (S.at = 0), (S.bk = S.t + 0.6), (S.ws = -S.ws), (S.wt = 0.7);
      if (S.bk > S.t) (side *= 1.3), (lift = p[1] - H(p[0], p[2]) > 6 ? -5 : 3);
    }
    vel([f[0] * s.v - f[1] * side, over(s.h + up) + lift, f[1] * s.v + f[0] * side], a, S.bk > S.t ? 1 : side ? 0.6 : 0);
  };
  // the scenes: mission, part of it, and seconds until there is somebody to fly at
  window.SCENES = {
    'Last Light, field': ['tur', 'jordet', 9],
    'Last Light, yard': ['tur', 'tunet', 1],
    'Last Light, road': ['tur', 'veien', 7],
    'Last Light, Colver': ['tur', 'kvern', 2.5],
    'Daybreak, smoke': ['daggry', 'royken', 12],
    'Daybreak, crater': ['daggry', 'krateret', 6],
    'Daybreak, the line': ['daggry', 'lettingen', 18],
    'Daybreak, last tank': ['daggry', 'siste', 4],
    'The Front Line': ['front', null, 34],
    'The Forest': ['forest', null, 1],
    'The Ruins': ['ruins', null, 0.2],
    'The Convoy': ['convoy', null, 26],
    'Free Flight': ['free', null, 0.2],
  };
  Object.defineProperty(G.threats, 'ease', { get: () => 1, set() {}, configurable: true });
  const M0 = { line: 1, lost: {}, krater: 1, krok: 0, barn: 1, fled: 0 };
  const quietly = () => {
    G.fx.update = () => {}; // nothing to look at
    G.snd.start = () => {};
  };
  // one drone. Returns what happened to it.
  window.sortie = (scene, style, danger) => {
    quietly();
    const [id, beat, wait] = SCENES[scene],
      T = G.threats;
    G.set.mode = 'angle';
    G.set.danger = danger;
    window.vi = 0;
    if (beat) G.camp.from = { id, beat, m: JSON.parse(JSON.stringify(M0)) };
    G.start(id);
    G.link.update = () => {};
    G.link.v = G.link.c = 1;
    // let the world go on until there is a target, then the next drone comes the way it always does
    if (wait > 0.5) {
      G.q.dead = true;
      for (let i = 0; i < 90 * 60 && (i < wait * 60 || !goal()); i++) {
        G.lost = null;
        G.q.dead = true;
        G.q.p = [0, -60, 1500];
        G.ops.launch.hold = '';
        G.left = 9;
        step();
        if (G.state !== 'fly') return { none: 1 };
      }
      G.lost = { t: 0, why: 'reset', p: [0, 0, 0], dir: [0, 0, 0] };
      G.left = 9;
      G.ops.launch.last = null;
      G.spawn();
    }
    G.lost = null;
    G.q.dead = false;
    const S = { style: { ...STYLES[style] }, t: 0, near: [], by: {}, min: 1e9, hot: 0 },
      n0 = T.stat.fired,
      s0 = T.stat.streams,
      h0 = T.stat.hits,
      m0 = G.men,
      bullet = T.bullet,
      near = T.near,
      strike = T.strike;
    if (id === 'forest' && S.style.h < 8) (S.style.v = 12), (S.style.calm = 0.6); // between the trunks
    let g = goal(),
      D0 = g ? Math.hypot(g[0] - G.q.p[0], g[2] - G.q.p[2]) : 0;
    const kind = (w) => (!w ? 'aa' : w.type || (w.shotgun ? 'shotgun' : 'rifle'));
    T.bullet = function (x, y, z, aim, v, r, s, show) {
      const k = kind(s && s.who);
      S.by[k] = (S.by[k] || 0) + 1;
      if (s && s.aim && S.aimed === undefined) (S.aimed = S.t), (S.dAim = Math.hypot(x - G.q.p[0], z - G.q.p[2]));
      if (S.first === undefined) S.first = S.t;
      return bullet.call(T, x, y, z, aim, v, r, s, show);
    };
    T.near = function (b, x, y, z, d) {
      S.near.push(d);
      if (b.s && b.s.aim && d < 4) S.last = S.t;
      return near.call(T, b, x, y, z, d);
    };
    const u0 = g && g[3];
    let out = 'time';
    const max = STYLES[style].hold ? D0 / 14 + 18 : D0 / 9 + 22;
    for (; S.t < max; S.t += 1 / 60) {
      const n = u0 && u0.alive && !u0.gone ? (u0.d ? goalOf(u0) : [u0.x, u0.y + 0.8, u0.z, u0]) : goal();
      if (n) g = n;
      if (g) hand(S, g);
      if (G.ops.launch.hold) P.axes = [0, 0, 0.1, 0, 0, 0, 0, 0];
      step();
      if (g && !G.q.dead) S.min = Math.min(S.min, Math.hypot(g[0] - G.q.p[0], g[1] - G.q.p[1], g[2] - G.q.p[2]));
      if (S.held && S.hot0 === undefined) S.hot0 = S.t;
      if (G.mid === 'ruins' && S.min < 10 && !G.q.dead) {
        out = 'reached';
        break;
      }
      if (G.lost || G.state !== 'fly') {
        out = G.lost ? G.lost.why : 'end';
        break;
      }
    }
    if (out !== 'shot' && out !== 'reached' && (S.min < 4 || (G.lost && G.lost.boom && S.min < 7) || (G.lost && G.lost.boom && G.men > m0))) out = 'reached';
    delete T.bullet;
    delete T.near;
    delete G.link.update;
    const r = { out, t: S.t, D0, by: S.by, fired: T.stat.fired - n0, streams: T.stat.streams - s0, hits: T.stat.hits - h0, near: S.near, aimed: S.aimed, dAim: S.dAim, first: S.first, held: S.hot0 !== undefined ? S.t - S.hot0 : null, min: S.min, at: G.q.p.map(Math.round), why: T.last_ || '' };
    return r;
  };
  // A whole mission with one kind of pilot, drone after drone. follow and track come from ruins_play.py.
  window.mission = (id, style, danger, max = 640) => {
    quietly();
    G.set.mode = 'angle';
    G.set.danger = danger;
    G.camp.mem.d.at = null;
    G.camp.from = null;
    window.vi = 0;
    G.start(id);
    const T = G.threats,
      near = T.near,
      lost = {};
    let S = null,
      n = 0,
      n0 = -1,
      retry = 0,
      ag = null;
    T.near = function (b, x, y, z, d) {
      if (S && b.s && b.s.aim && d < 4) S.last = S.t;
      return near.call(T, b, x, y, z, d);
    };
    for (; n < max * 60 && G.state === 'fly'; n++) {
      if (G.sent !== n0) {
        n0 = G.sent;
        S = { style: { ...STYLES[style] }, t: 0 };
        window.vi = 0;
        if (id === 'forest' && S.style.h < 8) (S.style.v = 12), (S.style.calm = 0.6);
      }
      if (G.story && G.story.again && !ag) retry++;
      ag = G.story && G.story.again;
      if (G.lost && !G.lost.cnt) {
        G.lost.cnt = 1;
        const w = G.lost.why + (G.lost.boom ? '*' : '');
        lost[w] = (lost[w] || 0) + 1;
      }
      if (G.story && G.story.view) P.axes = [n % 40 < 20 ? 0.9 : 0, 0, -0.2, 0, 0, 0, 0, 0];
      else if (!G.q.dead) {
        S.t += 1 / 60;
        let g = null;
        if (id === 'ruins') {
          const p = G.q.p,
            h = (S.h ||= G.hides.filter((h) => !h.done).sort((a, b) => Math.hypot(a.x - p[0], a.z - p[2]) - Math.hypot(b.x - p[0], b.z - p[2]))[0]);
          if (h && !S.in) {
            g = [h.path[1][0], h.path[1][1], h.path[1][2], null];
            if (Math.hypot(h.path[1][0] - p[0], h.path[1][1] - p[1], h.path[1][2] - p[2]) < 13) S.in = track([p.slice(), ...h.path.slice(1).map((q) => [...q, 6])]);
          }
          if (S.in) follow(S.in);
        } else g = goal();
        if (g) hand(S, g);
        else if (!S.in) vel([0, over(9), 0], G.base.yaw || 0);
        if (G.ops.launch.hold) P.axes = [0, 0, 0.1, 0, 0, 0, 0, 0];
      }
      step();
    }
    delete T.near;
    return { win: !!(G.result && G.result.win) && G.state !== 'fly', t: Math.round(G.t), sent: G.sent, retry, lost, why: (G.result && G.result.why) || (G.state === 'fly' ? 'time' : ''), beat: G.story ? G.story.beat.id : '' };
  };
  const goalOf = (u) => {
    const k = Math.hypot(u.x - G.q.p[0], u.z - G.q.p[2]) / 20,
      v = u.driver ? u.driver.sp : u.v || 0;
    return [u.x + Math.sin(u.yaw) * v * k, u.y + u.d.size[1] * 0.5, u.z + Math.cos(u.yaw) * v * k, u];
  };
  window.sorties = (scene, style, danger, n) => {
    const a = [];
    for (let i = 0; i < n; i++) a.push(sortie(scene, style, danger));
    const c = (o) => a.filter((r) => r.out === o).length,
      med = (l) => (l.length ? +l.sort((x, y) => x - y)[l.length >> 1].toFixed(1) : null),
      by = {};
    for (const r of a) for (const k in r.by) by[k] = (by[k] || 0) + r.by[k];
    for (const k in by) by[k] = Math.round(by[k] / n);
    const shot = a.filter((r) => r.out === 'shot');
    return { n, reach: c('reached'), shot: shot.length, crash: c('crash') + c('tree'), other: n - c('reached') - shot.length - c('crash') - c('tree'), outs: [...new Set(a.map((r) => r.out))].join(), fired: Math.round(a.reduce((s, r) => s + (r.fired || 0), 0) / n), hits: +(a.reduce((s, r) => s + (r.hits || 0), 0) / n).toFixed(1), near: med(a.flatMap((r) => r.near || [])), aimed: med(a.filter((r) => r.aimed !== undefined).map((r) => r.aimed)), never: a.filter((r) => r.aimed === undefined).length, t: med(a.map((r) => r.t)), down: med(shot.map((r) => (r.held !== null ? r.held : r.t))), D0: med(a.map((r) => r.D0)), by, at: a.filter((r) => /crash|tree|time/.test(r.out)).slice(0, 3).map((r) => r.out + ' ' + r.at + ' min ' + r.min.toFixed(0)) };
  };
})();
0;
