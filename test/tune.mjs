import { Quad, FRAMES, DEG } from '../src/quad.js';
const env = { wind: [0, 0, 0], turb: 0, ground: null, groundY: -999 },
  dt = 1 / 4000,
  N = { r: 0, p: 0, y: 0, t: 0.36, mode: 'acro' };
const run = (q, s, rc, cb) => {
  for (let i = 0; i < s * 4000; i++) {
    q.step(dt, rc, env);
    cb && cb(i * dt, q);
  }
};
// assist debug
for (const id of ['five', 'seven']) {
  const q = new Quad(id);
  q.reset(0, 100, 0, 0);
  q.armed = true;
  for (let s = 0; s < 6; s++) {
    run(q, 0.5, { ...N, mode: 'assist', t: 0.5 });
    console.log(
      id,
      'y',
      q.p[1].toFixed(2),
      'vy',
      q.v[1].toFixed(2),
      'w',
      q.w.map((x) => x.toFixed(2)).join(),
      'cmd',
      q.cmd.map((x) => x.toFixed(2)).join(),
      'vi',
      q.vi.toFixed(2),
    );
  }
}
const RT = (id) => (id == 'five' ? 670 : 480);
const score = (id, ax, g, hov) => {
  const key = { r: 'r', p: 'p', y: 'y' }[ax];
  const old = FRAMES[id].pid[key];
  FRAMES[id].pid[key] = g;
  const q = new Quad(id);
  q.reset(0, 100, 0, 0);
  q.armed = true;
  const mx = RT(id);
  q.rates = { type: 'actual', roll: [70, mx, 0], pitch: [70, mx, 0], yaw: [70, mx * 0.85, 0] };
  const tg = ax == 'y' ? mx * 0.85 : mx;
  const wi = ax == 'r' ? 2 : ax == 'p' ? 0 : 1;
  run(q, 0.4, { ...N, t: hov });
  let M = 0,
    T = 0;
  run(q, 0.45, { ...N, t: hov, [ax]: 1 }, (t, q) => {
    const r = -q.w[wi] / DEG;
    M = Math.max(M, r);
    if (!T && r > 0.9 * tg) T = t;
  });
  let u = 0,
    res = 0;
  run(q, 0.4, { ...N, t: hov }, (t, q) => {
    const r = -q.w[wi] / DEG;
    u = Math.min(u, r);
    if (t > 0.15) res = Math.max(res, Math.abs(r));
  });
  FRAMES[id].pid[key] = old;
  return { M, T: T || 0.45, u, res, s: Math.max(0, M - tg * 1.03) * 1.2 + Math.max(0, -u - 15) * 1.5 + res * 2 + (T || 0.45) * 1200 };
};
for (const [id, hov] of [['seven', 0.42]])
  for (const ax of ['r', 'p', 'y']) {
    let b = null;
    for (const P of [50, 65, 80, 100, 125])
      for (const I of [40, 60, 85])
        for (const D of ax == 'y' ? [0] : [50, 70, 90, 120, 150])
          for (const F of [0, 40, 70, 100, 130]) {
            const r = score(id, ax, [P, I, D, F], hov);
            if (!b || r.s < b.s) b = { ...r, g: [P, I, D, F] };
          }
    console.log(id, ax, b.g.join('/'), 'maks', b.M.toFixed(0), 't90', (b.T * 1e3).toFixed(0), 'under', b.u.toFixed(0), 'rest', b.res.toFixed(1));
  }
