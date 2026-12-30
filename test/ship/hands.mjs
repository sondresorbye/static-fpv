// The hands of the scripted pilot, as in blood/pilot.mjs: only the sticks, a moment late, never quite steady. ship/pilot.mjs flies the parts.
export function hands(opt, skill, seed) {
  const SKILL = {
    clean: { aim: 0, lag: 0, hand: 0, v: 1, slips: 0, late: 0 },
    knows: { aim: 0.34, lag: 0.13, hand: 0.05, v: 1, slips: 0.04, late: 0 },
    first: { aim: 0.55, lag: 0.2, hand: 0.09, v: 0.82, slips: 0.1, late: 0.12 },
  };
  let s2 = seed * 7919 + 11;
  const R = () => (s2 = (s2 * 48271) % 2147483647) / 2147483647,
    gauss = () => (R() + R() + R() + R() - 2) * 1.73, // one standard deviation
    cl = (x, a, b) => Math.max(a, Math.min(b, x)),
    sub = (a, b) => a.map((v, i) => v - b[i]),
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    len = (a) => Math.hypot(...a),
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const inv = (w) => cl((Math.sign(w) * (-70 + Math.sqrt(4900 + 2400 * Math.abs(w)))) / 1200, -1, 1);
  const st = { r: 0, p: 0, y: 0, t: 0 };
  G.input.read = () => ({ ...st, tFull: st.t, arm: null, load: null, reset: null, drop: null, reward: null });
  const flat = skill === 'angle',
    K = SKILL[skill] || (flat ? SKILL[opt.as || 'knows'] : SKILL.clean);
  const old = [];
  let me = null; // what he sees: himself, a moment ago
  const see = () => {
    const q = G.q;
    old.push({ p: [...q.p], v: [...q.v], u: q.rotate(0, 1, 0, []), f: q.rotate(0, 0, -1, []), r: q.rotate(1, 0, 0, []) });
    if (old.length > 60) old.shift();
    const o = old[Math.max(0, old.length - 1 - Math.round(K.lag * 60))],
      n = old[old.length - 1],
      h = old[Math.max(0, old.length - 1 - Math.round(K.lag * 20))]; // the feeling in the hands is quicker than the eye
    me = { now: n.v, p: o.p.map((v, i) => v + n.v[i] * K.lag * 0.85), v: o.v, u: h.u, f: h.f, r: h.r };
  };
  const drift = { r: 0, p: 0, y: 0, t: 0 },
    slip = { t: 0, r: 0, p: 0, k: 1 };
  const hands = () => {
    if (R() < K.slips / 60) (slip.t = 0.22), (slip.r = gauss() * 0.4), (slip.p = gauss() * 0.4), (slip.k = 0.75 + R() * 0.5);
    if ((slip.t -= 1 / 60) > 0) (st.r += slip.r), (st.p += slip.p), (st.t *= slip.k);
    for (const k in drift) drift[k] += -drift[k] * 0.05 + (gauss() / 1.73) * K.hand * 0.32;
    st.r = cl(st.r + drift.r * (0.4 + Math.abs(st.r)), -1, 1);
    st.p = cl(st.p + drift.p * (0.4 + Math.abs(st.p)), -1, 1);
    st.t = cl(st.t + drift.t * 0.35, 0, 1);
  };
  // the acceleration he wants, and where he looks
  function pull(a, look, o = {}) {
    const q = G.q,
      g = 9.81;
    a = [a[0], a[1] + g, a[2]];
    const h = Math.hypot(a[0], a[2]),
      m = o.lean || 15;
    if (h > m) (a[0] *= m / h), (a[2] *= m / h);
    if (a[1] < 1.2) a[1] = 1.2;
    const L = len(a),
      n = a.map((v) => v / L),
      d = look ? Math.atan2(-look[0], -look[2]) : null,
      e = cross(me.u, n);
    st.p = -inv(cl(dot(e, me.r) * 560, -500, 500));
    st.r = inv(cl(dot(e, me.f) * 560, -500, 500));
    const yaw = Math.atan2(-me.f[0], -me.f[2]);
    st.y = d === null ? 0 : -inv(cl(Math.atan2(Math.sin(d - yaw), Math.cos(d - yaw)) * 260, -320, 320));
    st.t = cl(q.hover * Math.pow((L * Math.max(0.1, dot(me.u, n))) / g, 0.6), 0, 1);
    if (flat) {
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      st.p = cl((Math.atan2(-(a[0] * s + a[2] * c), a[1]) * 57.3) / 58, -1, 1);
      st.r = cl((Math.atan2(a[0] * c - a[2] * s, a[1]) * 57.3) / 58, -1, 1);
    }
  }
  const fly = (want, look, o = {}) => pull(sub(want, me.v).map((v) => v * (o.k || 3.2)), look, o);
  const to = (p, v, o = {}) => {
    const d = sub(p, me.p),
      l = len(d) || 1,
      s = o.ram ? v : Math.min(v, l * 0.45 + 0.6);
    fly(d.map((c) => (c / l) * s), o.look || d, o);
    return l;
  };
  return { K, st, R, gauss, cl, sub, dot, len, see, hands, pull, fly, to, me: () => me, old };
}
