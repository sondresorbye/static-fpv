import { Quad, DEG } from '../src/quad.js';
const HOVER = { five: 0.16, strike: 0.18, seven: 0.26, bomber: 0.23 }; // same values as spawn() in main.js
const dt = 1 / 4000,
  env = { wind: [0, 0, 0], turb: 0, ground: null, groundY: -999 };
const pit = (q) => {
  const u = q.q,
    a = 2 * (u[2] * u[3] - u[0] * u[1]);
  const [w, x, y, z] = u;
  const r10 = 2 * (x * y + w * z),
    r11 = 1 - 2 * (x * x + z * z),
    r12 = 2 * (y * z - w * x);
  return Math.atan2(r12, Math.hypot(r10, r11)) / DEG;
};
for (const mode of ['angle', 'assist'])
  for (const id of ['five', 'strike', 'seven', 'bomber']) {
    const q = new Quad(id);
    q.reset(0, 100, 0, 0);
    q.armed = true;
    q.hover = HOVER[id];
    let mx = 0,
      mn = 99,
      mr = 0;
    const lim = mode === 'assist' ? 38 : 58,
      tg = 0.6 * lim;
    for (let i = 0; i < 4000 * 4; i++) {
      const t = i * dt,
        s = t < 0.5 ? 0 : t < 0.6 ? (t - 0.5) * 10 : t < 2.2 ? 1 : t < 2.3 ? 1 - (t - 2.2) * 10 : 0;
      q.step(dt, { r: 0, p: 0.6 * s, y: 0, t: mode === 'assist' ? 0.5 : HOVER[id] * 1.2, mode }, env);
      const a = pit(q);
      if (t < 2.2) mx = Math.max(mx, a);
      if (t > 0.6 && t > 1.2 && t < 2.2) mn = Math.min(mn, a);
      if (t > 2.3) mr = Math.min(mr, a);
    }
    console.log(mode, id, 'mål', tg.toFixed(1), 'topp', mx.toFixed(1), 'laveste etterpå', mn.toFixed(1), 'forbi null ved slipp', mr.toFixed(1));
  }
// forward flight at speed, acro, small corrections, and noise from wind
for (const id of ['five', 'strike', 'seven', 'bomber']) {
  const q = new Quad(id);
  q.reset(0, 300, 0, 0);
  q.armed = true;
  let pk = 0,
    ang = 0,
    out = [];
  for (let i = 0; i < 4000 * 5; i++) {
    const t = i * dt,
      s = (a, b) => (t < a ? 0 : t < a + 0.06 ? (t - a) / 0.06 : t < b ? 1 : t < b + 0.06 ? 1 - (t - b) / 0.06 : 0);
    const p = s(0.3, 0.75) * 0.5 - s(3.5, 3.6) * 0.45;
    q.step(dt, { r: 0, p, y: 0, t: id === 'seven' || id === 'bomber' ? 0.5 : 0.45, mode: 'acro' }, env);
    const w = -q.w[0] / DEG;
    if (t > 3.4) ang += w * dt;
    if (t > 3.4) pk = Math.min(pk, ang);
    if (t > 1 && t < 3.4) out.push(w);
  }
  const m = Math.max(...out.map(Math.abs));
  console.log(
    id,
    'fart',
    (q.speed * 3.6).toFixed(0),
    'km/t, utslag',
    pk.toFixed(1),
    'slutt',
    ang.toFixed(1),
    'største egenrotasjon i fart',
    m.toFixed(1),
    'gr/s',
  );
}
