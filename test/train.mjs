// How hard is The Train? node test/train.mjs [A] [B] [S] [part ...] [n=24] [level=1]
// Every part from its checkpoint n times, to the end of it or to MISSION FAILED, spread over four processes. Sticks only, in angle mode.
// A has good hands, sees it for the first time and does what the radio says, late. B knows the mission. S flies straight at it at full speed.
import { fork } from 'child_process';
import { fileURLToPath } from 'url';
const a = process.argv.slice(2),
  num = (k, d) => +((a.find((x) => x.startsWith(k + '=')) || '').split('=')[1] || d),
  KEYS = ['open', 'hunt', 'last'];
if (!process.send) {
  const who = ['A', 'B', 'S'].filter((k) => a.includes(k)),
    parts = KEYS.filter((k) => a.includes(k)),
    n = num('n', 24),
    jobs = [];
  for (const p of parts.length ? parts : KEYS) for (const w of who.length ? who : ['A', 'B', 'S']) for (let i = 0; i < n; i++) jobs.push([p, w, i]);
  const res = {};
  let live = Math.min(4, jobs.length);
  for (let k = 0, m = live; k < m; k++) {
    const c = fork(fileURLToPath(import.meta.url), a, { env: { ...process.env, SEEDK: k + 1 } });
    const next = () => (jobs.length ? c.send(jobs.shift()) : c.kill());
    c.on('message', (m) => {
      if (m.r) (res[m.r.p + ' ' + m.r.w] ||= []).push(m.r);
      next();
    });
    c.on('exit', () => {
      if (--live) return;
      const mean = (l, f) => (l.length ? l.reduce((q, r) => q + f(r), 0) / l.length : 0).toFixed(1),
        count = (l, f) => JSON.stringify(l.reduce((o, r) => (f(r).forEach((k) => (o[k] = (o[k] || 0) + 1)), o), {}));
      for (const k in res) {
        const l = res[k],
          o = l.filter((r) => r.ok);
        console.log(k.padEnd(7), `passed ${Math.round((100 * o.length) / l.length)} %`.padEnd(13), `drones ${mean(l, (r) => r.sent)}  time ${mean(o, (r) => r.t)} s  lost drones ${count(l, (r) => r.why)}  failed ${count(l.filter((r) => !r.ok), (r) => [r.f])}${l.some((r) => r.hits.length) ? '  hits ' + count(l, (r) => r.hits) : ''}`);
      }
    });
  }
} else {
  const { boot, errors, timers } = await import('./sim/sim.mjs');
  globalThis.P = { axes: [0, 0, -1, 0, 0, 0, 0, 0], buttons: Array(24).fill(0), ts: 1 };
  await boot({ seed: +process.env.SEEDK });
  navigator.getGamepads = () => [{ id: 'OpenTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)', index: 0, connected: true, mapping: '', timestamp: P.ts++, axes: P.axes.slice(), buttons: P.buttons.map((v) => ({ pressed: !!v, value: v })) }];
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
    rnd = (a, b) => a + Math.random() * (b - a);
  let vi = 0;
  // flies a wanted velocity with the nose towards yaw
  const vel = (w, yaw) => {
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
      D = q.drag - 1 || 0,
      tilt = Math.max(0.35, q.rotate(0, 1, 0, [])[1]);
    vi = cl(vi + (w[1] - q.v[1]) * 0.0006, -0.2, 0.25);
    P.axes = [cl((ws - vs) * 0.2 + ws * 0.012, -1, 1), cl((wf - vf) * 0.2 + wf * (0.026 + D * 0.0155), -1, 1), (!q.armed && !q.dead ? 0 : cl(q.hover / tilt + (w[1] - q.v[1]) * 0.09 + vi, 0, 1)) * 2 - 1, cl(e * 1.6, -0.9, 0.9), 0, 0, 0, 0];
  };
  let M = {};
  // to a place that drives along: s0 metres in front of the middle of a wagon, x to its left, y over the rails. v: how much faster at most
  const chase = (S, c, x, y, z, v, up = 9, slow = -9, look = null) => {
    const T = S.train,
      q = G.q.p,
      w = T.world(c, x, y, z),
      tx = Math.sin(c.yaw),
      tz = Math.cos(c.yaw),
      dx = w[0] - q[0],
      dz = w[2] - q[2],
      al = dx * tx + dz * tz,
      la = dx * tz - dz * tx,
      f = T.v + cl(al * 0.9, slow, v),
      g = cl(la * 1.5, -11, 11),
      p = [f * tx + g * tz, cl((w[1] - q[1]) * 2.2, -8, up), f * tz - g * tx],
      floor = G.world.height(q[0] + p[0] * 0.45, q[2] + p[2] * 0.45) + 1.1;
    if (q[1] < floor) p[1] = Math.max(p[1], (floor - q[1]) * 5);
    vel(p, look ? Math.atan2(look[0] - q[0], -(look[2] - q[2])) : Math.atan2(tx, -tz));
    return { al, la, dy: w[1] - q[1] };
  };
  const straight = (t, v = 26) => {
    const q = G.q.p,
      d = [t[0] - q[0], t[1] - q[1], t[2] - q[2]],
      l = Math.hypot(...d) || 1;
    vel(d.map((k) => (k / l) * v), Math.atan2(d[0], -d[2]));
  };
  const fly = (S, w) => {
    const T = S.train,
      q = G.q.p;
    if (M.n !== G.sent) M = { n: G.sent, t: S.t, ph: 0, a: rnd(0, 6), b: rnd(0, 6), late: w === 'A' ? rnd(0.8, 2.2) : rnd(0.1, 0.4), side: 0, k: rnd(0.6, 1.4) };
    const err = (w === 'A' ? 0.62 : 0.4) * M.k,
      ex = err * Math.sin(S.t * 1.7 + M.a),
      ey = err * 0.6 * Math.sin(S.t * 2.3 + M.b);
    if (w !== 'S' && S.t - M.t < M.late) return vel([G.q.v[0], 0, G.q.v[2]], Math.atan2(G.q.v[0], -G.q.v[2]));
    if (S.beat.id === 'open') {
      const c = S.row && S.row.done ? T.slat : T.open;
      if (w === 'S') return straight(T.world(c, 0, 2.4, 0));
      if (S.row.done) {
        // out over the crates and on for a moment, then to the side, and back along the train to the wagon with the boards
        M.out ??= S.t;
        const e = T.local(T.slat, q);
        if (S.t - M.out < 3.5 && T.local(T.open, q)[2] > 5) return void chase(S, T.crates, T.local(T.crates, q)[2] < -4 ? -0.3 : 4.4, 3.5, 6, 5, 9, -4);
        return void chase(S, T.slat, 4.4, 2.6, -8.5, 6, 9, -7.5, e[2] < -4 ? T.world(T.slat, 0, 2.6, 1) : null);
      }
      // low beside it until he is behind, then in over the bare wagon
      const l = T.local(T.bare, q);
      if (M.ph === 0) {
        const o = chase(S, T.bare, 12, w === 'A' ? 0.8 : -0.8, w === 'A' ? 0 : -3, 8);
        if (Math.abs(o.al) < 6 && Math.abs(o.la) < 3) M.ph = 1;
      } else if (M.ph === 1) {
        const o = chase(S, T.bare, 0.46 + ex, 2.5 + ey, w === 'A' ? 1 : -2, 5);
        if (Math.abs(o.la) < (w === 'A' ? 1.1 : 0.7) && Math.abs(o.dy) < 0.8 && Math.abs(o.al) < 5) M.ph = 2;
      } else chase(S, T.open, (T.local(T.open, q)[2] < -6.8 ? 0.46 : -0.46) + ex, 2.42 + ey, 16, w === 'A' ? 7 : 6);
      if (M.ph === 2 && l[2] < -14) M.ph = 0;
      return;
    }
    const gs = T.guns.filter((g) => g.alive);
    if (!gs.length) return vel([0, 2, 0], 0);
    // B takes the rear one first, A the one the marker is nearest
    const d = (g) => Math.hypot(g.v.x - q[0], g.v.z - q[2]),
      g = M.g && M.g.alive ? M.g : (M.g = w === 'B' ? gs[gs.length - 1] : gs.sort((a, b) => d(a) - d(b))[0]),
      c = g.car;
    if (w === 'S') return straight([g.v.x, g.v.y + 0.8, g.v.z]);
    const l = T.local(c, q),
      way = g.name === 'front' ? -1 : 1, // the end the barrels turn away from when they have to be still
      off = Math.abs(Math.atan2(Math.sin(Math.atan2(l[0], l[2]) - g.v.tur.rotation.y), Math.cos(Math.atan2(l[0], l[2]) - g.v.tur.rotation.y)));
    // along the free track, lower than the barrels go. B is at the right end when they lock. A comes when he is there, until he has been told about the shield
    if (M.ph === 0) {
      const at = T.s - c.off,
          // B stays away from the men with rifles until the next place where the barrels have to be still
          soon = w !== 'B' || [1124, 1592].some((a, i) => at > a - 14 && at < [1204, 1742][i] + 5),
          wait = w === 'B' || S.knows,
        z0 = (wait ? way : -1) * (soon ? 13 : 32), // in the shadow of the next wagons, on the free track
          far = !(M.in ||= Math.abs(l[2] - z0) < 7 && Math.abs(l[0]) < 14),
        o = chase(S, c, far ? 11 : 4.2 + ex * 0.6, far ? 0 : (w === 'B' ? 0.5 : 0.9) + ey * 0.5, z0, 8);
      if (Math.abs(o.al) < 5) M.wait = (M.wait || 0) + 1 / 60;
      if (wait ? off > (w === 'B' ? 1.5 : 1.3) && Math.abs(l[2]) < 19 && Math.abs(l[0]) < 6 && (M.see = (M.see || 0) + 1 / 60) > (w === 'B' ? 0.15 : 1.6) : M.wait > 0.5) M.ph = 1;
    } else {
      const by = Math.abs(l[2]) > 6.2, // the next wagon is higher than the gun: past the end of it first
        o = chase(S, c, by ? 4.2 + ex : ex, by ? 2.6 + ey : 2.9 + ey, 0, 12, 12);
      if (Math.abs(o.al) > 22) (M.ph = 0), (M.wait = M.see = 0);
    }
  };
  process.on('message', ([p, w, i]) => {
    G.camp.from = { id: 'train', beat: p, m: p === 'last' ? { dead: ['rear'], s: 1290 } : {} };
    G.camp.mem.d.at = null;
    G.start('train');
    G.set.mode = 'angle';
    G.set.danger = num('level', 1);
    G.input.calm = false;
    const S = G.story,
      n0 = S.def.beats.findIndex((b) => b.id === p),
      why = [],
      hits = [];
    M = {};
    let was = false,
      f = 0,
      r = null;
    for (; f < 60 * 150 && !r; f++) {
      if (!G.q.dead) fly(S, w);
      else P.axes = [0, 0, -1, 0, 0, 0, 0, 0];
      G.input.poll();
      G.fly(1 / 60);
      timers.run && timers.run();
      if (process.env.TRACE && !G.q.dead && f % 20 === 0) {
        const T = S.train,
          c = p === 'open' ? T.open : (T.guns.find((g) => g.alive) || T.guns[0]).car;
        console.log((f / 60).toFixed(1), 'n' + G.sent, 'ph', M.ph, 'in the wagon', T.local(c, G.q.p).map((k) => k.toFixed(1)).join(' '), 'v', Math.hypot(...G.q.v).toFixed(0), 'gun', T.guns.map((g) => (g.v.tur.rotation.y * 57.3).toFixed(0) + (g.on ? '!' : '') + (g.locked ? 'L' : '')).join(' '), 's', T.s.toFixed(0));
      }
      if (process.env.TRACE && G.lost && !was) console.log('   LOST', G.lost.why, S.train.local(S.train.open, G.q.p).map((k) => k.toFixed(1)).join(' '), S.log.slice(-4).map((l) => l[2]).join(' | '));
      if (G.lost && !was) why.push(G.lost.gap ? 'gap' : G.lost.why);
      was = !!G.lost;
      if (S.lostIt || S.failed) r = { ok: 0, f: S.lostIt || 'other' };
      else if (S.i > n0 || S.over) r = { ok: 1 };
    }
    for (const l of S.log) if (/ hit \d/.test(l[2])) hits.push(l[2].replace(/hit \d+ /, '')); 
    if (errors.length) console.log(errors.slice(0, 2));
    process.send({ r: { p, w, ...(r || { ok: 0, f: 'time' }), t: f / 60, sent: G.sent, why, hits } });
    G.toMenu();
  });
  process.send({});
}
