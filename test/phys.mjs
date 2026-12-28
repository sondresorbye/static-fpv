import { Quad, DEG, rateCurve } from '../src/quad.js';
const env = { wind: [0, 0, 0], turb: 0, ground: null, groundY: -999 },
  dt = 1 / 4000;
const run = (q, s, rc, cb) => {
  for (let i = 0; i < s * 4000; i++) {
    const r = typeof rc === 'function' ? rc(i * dt, q) : rc;
    q.step(dt, r, env);
    cb && cb(i * dt, q);
  }
};
const N = { r: 0, p: 0, y: 0, t: 0, mode: 'acro' };
for (const id of ['five', 'strike', 'seven']) {
  console.log('\n==', id);
  const mk = () => {
    const q = new Quad(id);
    q.reset(0, 100, 0, 0);
    q.armed = true;
    return q;
  };
  // hover throttle by bisection on steady vertical accel
  let lo = 0,
    hi = 1;
  for (let k = 0; k < 14; k++) {
    const t = (lo + hi) / 2,
      q = mk();
    run(q, 0.6, { ...N, t });
    const v0 = q.v[1];
    run(q, 0.05, { ...N, t });
    q.v[1] > v0 ? (hi = t) : (lo = t);
  }
  const hov = hi;
  let q = mk();
  run(q, 0.6, { ...N, t: hov });
  console.log('hover-throttle', (hov * 100).toFixed(1) + '%', 'rpm', (q.om[0] * 9.55).toFixed(0), 'A', q.amps.toFixed(1));
  // static thrust / TWR
  q = mk();
  run(q, 0.5, (t, q) => {
    q.v[0] = q.v[1] = q.v[2] = 0;
    return { ...N, t: 1 };
  });
  console.log(
    'full gass: rpm',
    (q.om[0] * 9.55).toFixed(0),
    'A',
    q.amps.toFixed(0),
    'V',
    q.vbat.toFixed(1),
    'TWR',
    ((4 * q.f.kT * q.om[0] ** 2) / q.f.mass / 9.81).toFixed(1),
  );
  // climb
  q = mk();
  run(q, 4, { ...N, t: 1 });
  console.log('stigefart', (q.v[1] * 3.6).toFixed(0), 'km/t');
  // level top speed: hold altitude via pitch
  let best = 0;
  for (let ang = 40; ang < 88; ang += 2) {
    q = mk();
    const pr = (t, q) => {
      const up = q.rotate(0, 1, 0, []),
        fw = Math.acos(Math.min(1, up[1])) / DEG;
      return { ...N, t: 1, mode: 'acro', p: Math.max(-1, Math.min(1, (ang - fw) * 0.02)) };
    };
    run(q, 9, pr);
    if (q.v[1] > -1) best = Math.max(best, Math.hypot(q.v[0], q.v[2]));
  }
  console.log('toppfart vannrett', (best * 3.6).toFixed(0), 'km/t');
  // roll step
  q = mk();
  run(q, 0.5, { ...N, t: hov });
  let t90 = 0,
    over = 0,
    maxr = 0;
  const R = q.rates.roll[1];
  run(q, 0.5, { ...N, t: hov, r: 1 }, (t, q) => {
    const r = -q.w[2] / DEG;
    maxr = Math.max(maxr, r);
    if (!t90 && r > 0.9 * R) t90 = t;
  });
  console.log('roll steg: 90 % etter', (t90 * 1000).toFixed(0), 'ms, maks', maxr.toFixed(0), 'av', R, 'gr/s');
  let osc = 0;
  run(q, 0.15, { ...N, t: hov });
  run(q, 0.3, { ...N, t: hov }, (t, q) => {
    osc = Math.max(osc, Math.abs(q.w[2] / DEG));
  });
  console.log('  etter stopp, restsvingning', osc.toFixed(1), 'gr/s');
  // pitch/yaw step
  for (const ax of ['p', 'y']) {
    q = mk();
    run(q, 0.5, { ...N, t: hov });
    let T = 0,
      M = 0;
    run(q, 0.6, { ...N, t: hov, [ax]: 1 }, (t, q) => {
      const r = -q.w[ax === 'p' ? 0 : 1] / DEG;
      M = Math.max(M, r);
      if (!T && r > 0.9 * q.rates[ax === 'p' ? 'pitch' : 'yaw'][1]) T = t;
    });
    console.log('  ' + ax, (T * 1000).toFixed(0), 'ms, maks', M.toFixed(0));
  }
  // hover steadiness vs descent in prop wash
  const rms = (q, s, rc) => {
    let a = 0,
      n = 0;
    run(q, s, rc, (t, q) => {
      a += q.w[0] ** 2 + q.w[2] ** 2;
      n++;
    });
    return Math.sqrt(a / n) / DEG;
  };
  q = mk();
  run(q, 1, { ...N, t: hov });
  console.log('ro i hover', rms(q, 1, { ...N, t: hov }).toFixed(2), 'gr/s rms');
  q = mk();
  run(q, 0.8, { ...N, t: 0 });
  console.log('fange fall i egen luft', rms(q, 0.6, { ...N, t: hov * 1.5 }).toFixed(2), 'gr/s rms, wash', q.wash.toFixed(2));
  q = mk();
  q.p[1] = 3000;
  q.armed = false;
  run(q, 20, N);
  console.log('fritt fall', (-q.v[1] * 3.6).toFixed(0), 'km/t');
  // endurance hover
  q = mk();
  let T = 0;
  while (q.vbat > 6 * 3.4 && T < 3600) {
    for (let i = 0; i < 4000; i++) q.step(dt, { ...N, mode: 'assist', t: 0.5 }, env);
    T++;
  }
  console.log('hovertid', (T / 60).toFixed(1), 'min', 'y', q.p[1].toFixed(1));
}
