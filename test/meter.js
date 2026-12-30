// Measures how a flight goes, part by part: METER.start(G), fly, METER.done(). It only reads. The same for a recording that is flown again
// (analyse.mjs) and for the scripted pilots (meter.py), so that the two can be compared. Hangs on G.fly(), so clips and pauses take no time.
{
  const r1 = (v) => Math.round(v * 10) / 10,
    inc = (o, k, n = 1) => (o[k] = (o[k] || 0) + n),
    // what counts as something happening. A voice on the radio does not
    HAPPENS = ['strike', 'kill', 'hurt', 'nearmiss', 'dodged', 'lost', 'checkpoint', 'requestdone', 'skip', 'gap'];
  const why = (S) => {
    const f = S && S.log.findLast((l) => l[2].startsWith('fail '));
    return f ? f[2].slice(5) : '';
  };
  const M = (globalThis.METER = {
    start(G) {
      const P = {}; // id of a part: what is known about it
      Object.assign(M, { G, P, t: 0, n: 0, cur: null, a: null, order: [], tail: [] });
      const fly = G.fly;
      G.fly = function (dt) {
        const r = fly.apply(this, arguments);
        M.tick(dt);
        return r;
      };
      for (const k of HAPPENS) G.bus.on(k, (e) => M.event(k, e || {}));
      const skip = G.camp.skip;
      G.camp.skip = function (...a) {
        M.close('skipped');
        M.cur = null;
        return skip.apply(this, a);
      };
      G.bus.on('spawn', () => M.a && ((M.a.drones = (M.a.drones || 0) + 1), (M.air = 0)));
      return M;
    },
    // the part he is in, and a new attempt at it
    part(id, name) {
      M.close();
      const p = (M.P[id] ||= { id, name, tries: [], path: [], lost: [], hits: [], off: [], miss: [], gaps: [], t: 0, fly: 0, straight: 0, hover: 0, back: 0, far: 0, thr: Array(10).fill(0), stick: Array(10).fill(0), quick: Array(24).fill(0), full: 0, rate: Array(12).fill(0), speed: Array(12).fill(0), low: 0, what: {} });
      if (!M.order.includes(id)) M.order.push(id);
      M.cur = p;
      M.a = { t: 0, first: null, quiet: 0, qat: 0, last: 0, drones: 0, hits: 0, goal: [], end: 'stopped', at: r1(M.t), lost: [] };
      p.tries.push(M.a);
    },
    close(end) {
      const a = M.a;
      if (!a) return;
      if (a.t - a.last > a.quiet) (a.quiet = a.t - a.last), (a.qat = a.last);
      for (const k of ['t', 'quiet', 'qat', 'last']) a[k] = r1(a[k]);
      if (end) a.end = end;
      a.p = M.G.q.p.map(r1);
      M.a = null;
    },
    event(k, e) {
      const p = M.cur,
        a = M.a,
        q = M.G.q;
      if (!a) return;
      inc(p.what, k);
      if (a.t - a.last > a.quiet) (a.quiet = a.t - a.last), (a.qat = a.last);
      a.last = a.t;
      const at = q.p.map(r1);
      if (k === 'lost') a.lost.push(e.why), p.lost.push({ why: e.why, p: at, t: r1(a.t), air: r1(M.air), v: r1(q.speed || 0), goal: M.goal === null ? null : r1(M.goal) });
      if (k === 'strike' && e.hit === 'miss') {
        const V = M.G.ops.tv.V || {};
        p.off.push({ what: e.what || '', p: at, m: V.aim ? V.aim.n : null, way: V.aim ? V.aim.way : '', wall: !!(V.aim && V.aim.wall) });
      }
      if (k === 'strike' && e.hit === 'own') inc(p.what, 'own');
      if (k === 'strike' && (e.hit === 'kill' || e.hit === 'hurt')) {
        p.hits.push({ what: e.what || '', p: at, t: r1(a.t) });
        a.hits++;
        a.first ??= r1(a.t);
      }
      if (k === 'gap' && !e.open && !e.round) {
        // how far the middle of the drone was from the nearest edge, where it went through
        const g = e.ok && e.row && e.row.list.find((g) => g.id === e.id);
        let m = null;
        if (g) {
          const o = e.row.at(g, q.p),
            f = q.v[0] * g.fx + q.v[2] * g.fz,
            t = f > 1 ? o[2] / f : 0;
          m = Math.round(Math.min(g.w / 2 - Math.abs(o[0] - t * (q.v[0] * g.rx + q.v[2] * g.rz)), g.h / 2 - Math.abs(o[1] - t * q.v[1])) * 100) / 100;
        }
        p.gaps.push({ id: e.id, name: (g && g.name) || '', ok: !!e.ok, m, v: r1(q.speed || 0), p: at });
      }
      if (k === 'nearmiss') p.miss.push(Math.round((e.d || 0) * 100) / 100);
    },
    air: 0,
    goal: null,
    tick(dt) {
      const G = M.G,
        S = G.story,
        q = G.q;
      if (G.state !== 'fly' && G.state !== 'end') return;
      if (G.state === 'end') {
        M.close(G.result && G.result.win ? 'done' : 'failed: ' + (why(S) || (G.result && G.result.why) || ''));
        M.cur = null;
        return;
      }
      const id = S ? (S.beat ? S.beat.id : null) : G.front ? 'part ' + G.front.part : 'all';
      if (!id) return;
      const F = S ? S.failed : null;
      if (F && F !== M.F) (M.F = F), M.close('failed: ' + why(S));
      if (F) return;
      if (M.F) (M.F = null), (M.cur = null); // again, from the checkpoint
      if (!M.cur || M.cur.id !== id) {
        if (M.a) M.close('done');
        M.part(id, S && S.beat.name ? S.beat.name : id === 'all' ? G.m.name : id);
      }
      const p = M.cur,
        a = M.a;
      if (!a) return;
      M.t += dt;
      M.n++;
      a.t += dt;
      p.t += dt;
      if (q.dead || !q.armed || (G.ops.launch && G.ops.launch.hold)) return;
      p.fly += dt;
      M.air += dt;
      const c = G.rc,
        v = Math.hypot(...q.v),
        w = Math.hypot(...q.w) * 57.3,
        s = Math.max(Math.abs(c.r), Math.abs(c.p), Math.abs(c.y));
      p.thr[Math.min(9, Math.max(0, Math.floor(c.t * 10)))] += dt;
      p.stick[Math.min(9, Math.floor(s * 10))] += dt;
      if (s > 0.97) p.full += dt;
      // how fast the sticks are moved, whole throws a second
      if (M.c) p.quick[Math.min(23, Math.floor((Math.max(Math.abs(c.r - M.c.r), Math.abs(c.p - M.c.p), Math.abs(c.y - M.c.y)) / dt) * 2))] += dt;
      M.c = { r: c.r, p: c.p, y: c.y };
      p.rate[Math.min(11, Math.floor(w / 60))] += dt;
      p.speed[Math.min(11, Math.floor((v * 3.6) / 15))] += dt;
      const g = q.p[1] - G.world.height(q.p[0], q.p[2]);
      if (g < 3) p.low += dt;
      if (v < 1.5) p.hover += dt;
      // the way he flies turns less than 8 degrees a second
      M.tail.push([q.v[0], q.v[1], q.v[2], v, dt]);
      if (M.tail.length > 30) {
        const o = M.tail.shift();
        if (v > 4 && o[3] > 4 && (o[0] * q.v[0] + o[1] * q.v[1] + o[2] * q.v[2]) / v / o[3] > Math.cos((8 / 57.3) * (30 * dt))) p.straight += dt;
      }
      if (M.n % 12 === 0) {
        // how far to where he is asked to go: the first mark
        let t = null;
        const D = globalThis.STEADY && STEADY.draw ? (n) => STEADY.draw(n) : () => {};
        D(1);
        try {
          t = G.m.targets && G.m.targets(G).find((t) => t.main);
        } catch {}
        D(-1);
        const was = M.goal;
        M.goal = t ? Math.hypot(t.x - q.p[0], t.y - q.p[1], t.z - q.p[2]) : null;
        if (M.goal !== null && was !== null && M.goal > 25) {
          p.far += 12 * dt;
          if (M.goal > was + 0.2) p.back += 12 * dt;
        }
        a.goal.push([r1(a.t), M.goal === null ? null : Math.round(M.goal), Math.round(v * 3.6)]);
        p.path.push([r1(q.p[0]), r1(q.p[2]), p.tries.length, Math.round(v * 3.6)]);
      }
    },
    done() {
      M.close();
      return { id: M.G.mid, name: M.G.m.name, danger: M.G.set.danger, mode: M.G.set.mode, sec: r1(M.t), parts: M.order.map((k) => M.P[k]) };
    },
    // the ground from above for the map picture: n x n points, each a height, and what stands on it: 1 a house, 2 a tree, 3 water
    ground(x0, z0, size, n) {
      const W = M.G.world,
        h = [],
        k = [],
        s = size / n;
      const T = Array(n * n).fill(0);
      for (const t of (W.veg && W.veg.items) || []) {
        const r = Math.max(t.r || 1, s * 0.5);
        for (let i = Math.floor((t.x - r - x0) / s); i <= (t.x + r - x0) / s; i++) for (let j = Math.floor((t.z - r - z0) / s); j <= (t.z + r - z0) / s; j++) if (i >= 0 && j >= 0 && i < n && j < n) T[j * n + i] = 2;
      }
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const x = x0 + (i + 0.5) * s,
            z = z0 + (j + 0.5) * s,
            y = W.height(x, z);
          h.push(r1(y));
          // a river is one very wide solid
          const wet = (W.solids.get(x, z) || []).some((c) => c.hx > 30 && c.hz > 30 && Math.abs(x - c.x) < c.hx && Math.abs(z - c.z) < c.hz && y < c.y1),
            b = Math.max(y, W.base(x, z)); // the ground may be dug out
          k.push(wet ? 3 : !W.sees(x, b + 60, z, x + 0.01, b + 1.2, z) ? 1 : T[j * n + i]);
        }
      return { x0, z0, size, n, h, k };
    },
  });
}
