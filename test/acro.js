// ACRO=1 python3 hard.py ..., b9_rate.py, front.py, dodge.py: the scripted pilots that say how far they want to lean fly a drone that does not level itself.
// What they wish for is turned into what a hand does with the stick in ACRO: turn towards it, slower the nearer it is, and stop there.
// The game is really in ACRO, so the guns are too (threats.ease), and nothing in the drone helps him.
{
  let raw = 0;
  Object.defineProperty(G.set, 'mode', { configurable: true, enumerable: true, get: () => 'acro', set: () => (raw = 0) });
  window.chaseAcro = 1; // the way home in Last Light has hands of its own for ACRO, see chasepilot.js
  const D = 180 / Math.PI,
    cl = (x, a, b) => Math.max(a, Math.min(b, x)),
    curve = (type, v, x) => {
      const a = Math.abs(x);
      if (type === 'actual') return x * v[0] + Math.sign(x) * Math.max(0, v[1] - v[0]) * a * (a ** 5 * v[2] + a * (1 - v[2]));
      let rc = v[0];
      const c = v[2] ? x * a ** 3 * v[2] + x * (1 - v[2]) : x;
      if (rc > 2) rc += 14.54 * (rc - 2);
      return (200 * rc * c) / (v[1] ? cl(1 - Math.abs(c) * v[1], 0.01, 1) : 1);
    },
    // the stick that turns so many degrees a second
    stick = (v, w) => {
      let a = 0,
        b = 1;
      for (let i = 0; i < 14; i++) curve(G.q.rates.type, v, (a + b) / 2) < Math.abs(w) ? (a = (a + b) / 2) : (b = (a + b) / 2);
      return (Math.sign(w) * (a + b)) / 2;
    },
    read = G.input.read.bind(G.input);
  G.input.read = (dt) => {
    const c = read(dt),
      S = G.story,
      q = G.q;
    if (c.keys || q.dead || (S && S.def.id === 'tur' && S.beat && S.beat.id !== 'kvern')) return c;
    // where up is, seen from the drone, as in Quad.control()
    const r = q.rotate(1, 0, 0, [])[1],
      u = q.rotate(0, 1, 0, [])[1],
      b = q.rotate(0, 0, 1, [])[1];
    const roll = Math.atan2(-r, u) * D,
      pitch = Math.atan2(b, Math.hypot(r, u)) * D;
    return { ...c, r: stick(q.rates.roll, cl((c.r * 58 - roll) * 6, -400, 400)), p: stick(q.rates.pitch, cl((c.p * 58 - pitch) * 6, -400, 400)) };
  };
}
0;
