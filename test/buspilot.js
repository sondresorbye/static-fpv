// The pilots of The Last Bus, for bus.mjs (node) and cost.py (Chrome). busPilot(who, seed) gives { P, fresh, fly }: P is the gamepad's state.
globalThis.busPilot = (who, seed) => {
const { STREETS: T, CX, CZ, track } = G.story.def.map,
  P = { axes: [0, 0, -1, 0, 0, 0, 0, 0] };
const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
  // the game deals the same luck each time a part is flown again, so the pilot has his own
  R = () => (dice = (dice * 16807) % 2147483647) / 2147483647,
  wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
let dice = 7919 * seed + 11,
  vi = 0;
// a wanted velocity, with the nose towards yaw (0 is north)
function vel(w, yaw) {
  const q = G.q,
    f = q.rotate(0, 0, -1, []),
    hd = Math.atan2(f[0], -f[2]),
    e = wrap(yaw - hd),
    fx = Math.sin(hd),
    fz = -Math.cos(hd),
    wf = w[0] * fx + w[2] * fz,
    ws = -w[0] * fz + w[2] * fx,
    drag = (q.drag - 1) || 0,
    pit = cl((wf - (q.v[0] * fx + q.v[2] * fz)) * 0.2 + wf * (0.026 + drag * 0.0155), -1, 1),
    rol = cl((ws - (-q.v[0] * fz + q.v[2] * fx)) * 0.2 + ws * 0.012, -1, 1),
    tilt = Math.max(0.35, q.rotate(0, 1, 0, [])[1]);
  vi = cl(vi + (w[1] - q.v[1]) * 0.0006, -0.2, 0.25);
  P.axes = [rol, pit, (!q.armed && !q.dead ? 0 : cl(q.hover / tilt + (w[1] - q.v[1]) * 0.1 + vi, 0, 1)) * 2 - 1, cl(e * 1.6, -0.9, 0.9), 0, 0, 0, 0];
}
const loc = () => [G.q.p[0] - CX, G.q.p[2] - CZ],
  floor = (u, v) => G.world.height(CX + u, CZ + v);
// towards a point at a speed, at a height over the ground there (or the height itself with abs)
function to(u, v, h, sp, look, abs) {
  const [x, z] = loc(),
    d = Math.hypot(u - x, v - z) || 1,
    s = Math.min(sp, d * 1.3),
    y = abs ? h : Math.max(floor(u, v), floor(x, z)) + h,
    // no faster forward than the height can follow
    up = cl((y - G.q.p[1]) * 2, -6, 7);
  vel([((u - x) / d) * s, up, ((v - z) / d) * s], look ? Math.atan2(look[0] - x, -(look[1] - z)) : Math.atan2(u - x, -(v - z)));
  return d;
}
let mem;
function fresh() {
  mem = { slow: 1, sent: 0, ph: R() * 6 };
}
function fly(S) {
  const q = G.q,
    B = S.bus.f;
  if (q.dead) return void (P.axes = [0, 0, -1, 0, 0, 0, 0, 0]);
  if (who === 'straight' || who === 'high') {
    const M = { hunter: [-68, 98], gate: [-14, 110] }[S.beat.id];
    if (M) return void to(M[0], M[1], who === 'high' ? 22 : S.beat.id === 'gate' ? 2 : 4, S.beat.id === 'gate' || Math.hypot(M[0] - loc()[0], M[1] - loc()[1]) > 9 ? 22 : 0);
    const g = S.beat.id === 'way' ? [T.tanner2.pts.at(-1)[0], T.tanner2.pts.at(-1)[1]] : S.sniper.alive ? [S.sniper.p[0] - CX, S.sniper.p[2] - CZ] : [-42, 4],
      d = Math.hypot(g[0] - loc()[0], g[1] - loc()[1]);
    return void to(g[0], g[1], who === 'high' ? 22 : S.beat.id === 'bell' && S.sniper.alive ? S.sniper.p[1] + 0.4 : 4, d < 9 && S.beat.id === 'way' ? 0 : 22, null, S.beat.id === 'bell' && S.sniper.alive && who !== 'high');
  }
  if (S.beat.id === 'way') return clear(S);
  if (S.beat.id === 'hunter') return duel(S);
  if (S.beat.id === 'gate') return gate(S);
  if (S.sniper && S.sniper.alive) {
    const h = S.hunter;
    if (h && h.v.alive && h.sees && !mem.go) return hit(h.v, 'h', true);
    const b = S.town.at.belfry,
      u = b[0] - CX,
      v = b[2] - CZ,
      [x, z] = loc(),
      y = b[1] + 1.55;
    if (mem.sent !== G.sent) (mem.sent = G.sent), (mem.leg = 0), (mem.go = 0), (mem.tryn = (mem.tryn || 0) + 1);
    // A goes at him over the square the first time, then learns
    if (who === 'A' && mem.tryn < 2) return void to(u, v, y, 18, null, true);
    const L = [[20, -37, 4.3], [33, -30, 3.2], [33, -16, 1.5], [28, 2, 3.4], [32, 24, 3.6], [32, 44, 12], [u + 6, v + 46, 12]];
    if (mem.leg < L.length) {
      const l = L[mem.leg];
      if (to(l[0], l[1], l[2], mem.leg < 5 ? 9 : 13) < (mem.leg < 5 ? 3 : 5)) mem.leg++;
      return;
    }
    if (!mem.go) mem.go = 1;
    if (!mem.go) return void to(u, v + 44, 10, 5, [u, v]);
    // lined up first, then in
    const d = z - v;
    if (Math.abs(x - u) > 0.4 && d > 26) return void to(u, v + 36, y, 9, [u, v], true);
    to(u + off(), v - 1.2, y - (d < 5 ? 0.6 : 0) + off(0.6), 11, [u, v - 6], true);
    return;
  }
  clear(S);
}
// whatever is on his road, the nearest first. And ahead of him when there is nothing
function clear(S) {
  const t = S.trucks.find((t) => t.v.alive),
    h = S.hunter,
    o = S.row;
  if (t) return hit(t.v, 't' + S.trucks.length);
  if (h && h.v.alive && h.sees) return hit(h.v, 'h', true);
  if (S.beat.id === 'way' && o.seen && o.alive) return hit(o.a.m, 'o');
  if (h && h.v.alive && S.beat.id === 'way' && G.left > 3) return hit(h.v, 'h', true);
  const b = S.bus.f.rig,
    p = b.tr.p[Math.min(b.tr.p.length - 1, Math.round((b.s + 22) / 0.25))];
  to(p[0], p[1], 6, 12);
}
// up over the roofs until it is in sight, then down on it, aimed at where it will be. A looks longer, and leads too little
function hit(v, id, back) {
  const q = G.q,
    [x, z] = loc(),
    s = id + G.sent;
  if (mem.hid !== s) (mem.hid = s), (mem.h0 = G.t);
  if (G.t - mem.h0 < mem.slow) return void to(x, z, 6, 0);
  let u = v.x - CX,
    w = v.z - CZ;
  const d = Math.hypot(u - x, w - z),
    k = (d / 17) * (who === 'A' ? 0.6 : 1) * (v.v || 0),
    e = off(back ? 0.6 : 0.8) * cl(d / 14, 0.5, 1.5),
    a = who === 'A' && back && G.sent % 2 ? 0 : back ? 1 : 0; // the back of it, and A forgets that
  u += Math.sin(v.yaw) * (k - a * 2.5);
  w += Math.cos(v.yaw) * (k - a * 2.5);
  // a wall between: not at it, but out over the street it looks down, and in from there
  const see = G.world.sees(...q.p, v.x, v.y + 1.4, v.z);
  if (id === 'o' && !see) return void to(u + 9.5, w - 6.9, q.p[1] - floor(x, z) < 11.5 && d > 16 ? 15 : 13, q.p[1] - floor(x, z) < 11.5 && d > 16 ? 4 : 9, [v.x - CX, v.z - CZ]);
  if (d > 5 && !see) return void to(u - Math.sin(v.yaw) * a * 9, w - Math.cos(v.yaw) * a * 9, 15, q.p[1] - floor(x, z) < 11.5 ? 4 : 15);
  to(u + e, w - e, 0.8 + d * (d > 20 ? 0.42 : 0.5), who === 'A' ? 13 : 16, [v.x - CX, v.z - CZ]);
}
// what comes at the bus: into it. A aims at where it is and is slow to see it, B at where it is going to be. Who missed turns round
function duel(S) {
  const f = S.fpv,
    q = G.q,
    [x, z] = loc(),
    b = S.bus.at(0, 0, 9);
  const u = f && f.first;
  if (!u) return (mem.id = 0), void to(b[0] - CX, b[2] - CZ, 6, 9);
  if (mem.id !== u) (mem.id = u), (mem.t0 = S.t);
  if (S.t - mem.t0 < mem.slow * 0.8) return void to(b[0] - CX, b[2] - CZ, 6, 5);
  const a = u.a,
    r = a.p.map((v, i) => v - q.p[i]),
    d = Math.hypot(...r) || 1,
    cl0 = Math.max(9, -r.reduce((n, v, i) => n + (v / d) * (a.v[i] - q.v[i]), 0)),
    k = cl(d / cl0, 0, 2) * (who === 'A' ? 0.6 : 1),
    e = off(0.55) * cl(d / 14, 0.45, 1.6);
  if (d > 12 && !G.world.sees(...q.p, ...a.p)) return void to(a.p[0] - CX, a.p[2] - CZ, 15, q.p[1] - floor(x, z) < 11 ? 5 : 14);
  to(a.p[0] + a.v[0] * k - CX + e, a.p[2] + a.v[2] * k - CZ - e, a.p[1] + a.v[1] * k + e * 0.4, who === 'A' ? 15 : 18, null, true);
}
// over the carrier, round, and into its back
function gate(S) {
  const g = S.town.at.gate,
    u = g[0] - CX,
    v = g[2] - CZ,
    e = off(0.35),
    L = [[u - 22, 91.2, g[1] + 4.4, 11], [u - 9, 90.5, g[1] + 4.4, 6], [u, v - 16, g[1] + 4.3, 7], [u + e, v - 5, g[1] + 4.15, 7], [u + e, v + 7, g[1] + 4.1, 8], [u + e, v + 17, g[1] + 2.6, 8]];
  if (mem.sent !== G.sent) (mem.sent = G.sent), (mem.leg = 0), (mem.t0 = S.t);
  if (S.t - mem.t0 < mem.slow) return void to(...loc(), 3.6, 0);
  if (mem.leg < L.length) {
    const l = L[mem.leg];
    if (to(l[0], l[1], l[2], l[3], mem.leg > 1 ? [u, v + 40] : null, true) < (mem.leg < 3 ? 2 : 1.3)) mem.leg++;
    return;
  }
  to(u + off(0.6), v + 2, g[1] + 1.5 + off(0.4), who === 'A' ? 8 : 10, [u, v], true);
}
// nobody hits exactly where they look: metres off, and it wanders
const off = (k = 1) => {
  if (mem.of !== G.sent) (mem.of = G.sent), (mem.amp = (who === 'A' ? 3 : 1.7) * R()), (mem.ph = R() * 6), (mem.slow = (who === 'A' ? 1 : 0.4) + R() * (who === 'A' ? 2.5 : 1));
  return mem.amp * k * Math.sin(G.t * 1.1 + mem.ph);
};
return { P, fresh, fly, loc };
};
