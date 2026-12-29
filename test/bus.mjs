// How hard is The Last Bus? node bus.mjs [A|B|straight|high] [way|bell|whole] [n=20] [seed=1] [danger=1] [log]
// One process, no picture. A has good hands and does not know the town. B has flown it before. straight flies straight at the mark.
import { boot, timers } from './sim/sim.mjs';
import { STREETS as T, CX, CZ, track, pointOn } from '../src/story/townmap.js';
const a = process.argv.slice(2),
  num = (k, d) => +((a.find((x) => x.startsWith(k + '=')) || '=' + d).split('=')[1]),
  who = a.find((x) => /^(A|B|straight|high)$/.test(x)) || 'B',
  part = a.find((x) => /^(way|bell|whole)$/.test(x)) || 'way',
  N = num('n', 20),
  log = a.includes('log');
await boot({ seed: num('seed', 1) });
G.set.danger = num('danger', 1);
G.set.mode = 'angle';
const P = { axes: [0, 0, -1, 0, 0, 0, 0, 0] };
navigator.getGamepads = () => [{ id: 'EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)', index: 0, connected: true, mapping: '', timestamp: simClock.now, axes: P.axes.slice(), buttons: Array.from({ length: 24 }, () => ({ pressed: false, value: 0 })) }];
const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
  // the game deals the same luck each time a part is flown again, so the pilot has his own
  R = () => (dice = (dice * 16807) % 2147483647) / 2147483647,
  wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
let dice = 7919 * num('seed', 1) + 11,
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
// along a list of streets, m metres along it at most. Returns how far he is
const tr = new Map(),
  way = (r) => {
    const k = r.map(([i, f]) => i + f).join();
    tr.has(k) || tr.set(k, track(r.map(([i, f]) => [T[i], f])));
    return tr.get(k);
  };
function along(r, max, sp, h = 3.6) {
  const t = way(r),
    [x, z] = loc();
  let b = 1e9,
    i = 0;
  t.p.forEach((p, k) => {
    const d = Math.hypot(p[0] - x, p[1] - z);
    if (d < b) (b = d), (i = k);
  });
  const at = (m) => t.p[cl(Math.round(m / 0.25), 0, t.p.length - 1)],
    s = i * 0.25,
    left = max - s,
    c = at(left > 0 ? Math.min(max, s + 6) : Math.max(max, s - 6)),
    n = at(s + 14),
    m = at(s + 5),
    turn = Math.abs(wrap(Math.atan2(n[0] - m[0], n[1] - m[1]) - Math.atan2(m[0] - x, m[1] - z)));
  to(c[0] + off(0.5), c[1] - off(0.5), h, Math.min(sp / (1 + turn * 1.2), Math.abs(left) * 1.1 + 0.3), Math.abs(left) < 3 ? null : at(s + (left > 0 ? 9 : -9)));
  return { s, left, off: b };
}
const RIGHT = [['yard', true], ['kiln', true], ['tanner', true], ['tanner2', true]],
  WRONG = { mill: [['yard', true], ['mill', true]], school: [['yard', true], ['kiln', true], ['school', true]], arch: [['yard', true], ['kiln', true], ['tanner', true], ['arch', true]] };
let mem;
function fresh() {
  const o = ['mill', 'school', 'arch'].filter(() => R() < 0.5).sort(() => R() - 0.5);
  mem = { slow: 1, tries: who === 'A' ? o : [], bell: 0, sent: 0, ph: R() * 6 };
}
const lead = (S, r, sp, h) => {
  const B = S.bus.f;
  // where the bus is on this way: the same metres as long as he is on it
  const t = way(r),
    p = B.rig.pose().f;
  let b = 1e9,
    i = 0;
  t.p.forEach((q, k) => {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < b) (b = d), (i = k);
  });
  return along(r, i * 0.25 + (who === 'A' ? 32 : 55), sp, h);
};
// him from above and behind
const strike = (v, sp = 17) => {
  const [x, z] = loc(),
    d = Math.hypot(v.x - CX - x, v.z - CZ - z),
    k = d / sp;
  to(off() + v.x - CX + Math.sin(v.yaw) * (v.v || 0) * k, v.z - CZ + Math.cos(v.yaw) * (v.v || 0) * k, d > 24 ? 13 : 1.4 + d * 0.3, sp + 3);
};
function fly(S) {
  const q = G.q,
    B = S.bus.f;
  if (q.dead) return void (P.axes = [0, 0, -1, 0, 0, 0, 0, 0]);
  if (who === 'straight' || who === 'high') {
    const g = S.beat.id === 'way' ? [T.tanner2.pts.at(-1)[0], T.tanner2.pts.at(-1)[1]] : S.sniper.alive ? [S.sniper.p[0] - CX, S.sniper.p[2] - CZ] : [-42, 4],
      d = Math.hypot(g[0] - loc()[0], g[1] - loc()[1]);
    return void to(g[0], g[1], who === 'high' ? 22 : S.beat.id === 'bell' && S.sniper.alive ? S.sniper.p[1] + 0.4 : 4, d < 9 && S.beat.id === 'way' ? 0 : 22, null, S.beat.id === 'bell' && S.sniper.alive && who !== 'high');
  }
  if (S.beat.id === 'way') {
    const h = S.hunter;
    // the carrier is on him: a drone for it, when there is one to spare
    if (h && h.v.alive && h.sees && G.left > 1 && S.t - h.t0 > mem.slow) return strike(h.v);
    if (h && !h.sees) h.t0 = S.t;
    h && (h.t0 ??= S.t);
    // three men with a launcher: over the roofs so that the bus waits, and down on them
    const o = S.row;
    if (o && o.seen && o.alive) {
      o.t0 ??= S.t;
      if (S.t - o.t0 > mem.slow) {
        const [x, z] = loc(),
          u = o.a.m.x - CX,
          v = o.a.m.z - CZ,
          d = Math.hypot(u - x, v - z),
          e = off();
        return void to(u + e, v - e, d > 13 && G.q.p[1] - floor(x, z) < 11.5 && !mem.up ? 14 : ((mem.up = 1), 0.9 + d * 0.55), d > 13 && !mem.up ? 4 : 13, [u, v]);
      }
    } else mem.up = 0;
    const w = mem.tries[0];
    if (w) {
      if (B.shut || (w === 'school' && S.told['lb.school']) || (w === 'school' && S.bus.hitT)) (mem.back ??= S.t), S.t - mem.back > 2 && (mem.tries.shift(), (mem.back = null));
      return void lead(S, WRONG[w], w === 'arch' ? 7 : 10, w === 'arch' ? 1.3 : 3.6);
    }
    return void lead(S, RIGHT, who === 'A' ? 12 : 17);
  }
  if (S.sniper.alive) {
    const h = S.hunter;
    if (h && !h.sees) h.t0 = S.t;
    if (h && h.v.alive && h.sees && !mem.go && S.t - h.t0 > mem.slow) return strike(h.v);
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
    if (!mem.go && ((S.bell.ringing && S.bell.t - S.bell.every < 4) || (who === 'A' && mem.tryn < 3))) mem.go = 1;
    if (!mem.go) return void to(u, v + 44, 10, 5, [u, v]);
    // lined up first, then in
    const d = z - v;
    if (Math.abs(x - u) > 0.4 && d > 26) return void to(u, v + 40 - Math.min(8, S.bell.t - S.bell.every), y, 9, [u, v], true);
    to(u + off(), v - 1.2, y - (d < 5 ? 0.6 : 0) + off(0.6), 11, [u, v - 6], true);
    return;
  }
  const r = [['tanner2', true], ['sqd', true], ['market', true]];
  lead(S, r, who === 'A' ? 12 : 17);
}
// nobody hits exactly where they look: metres off, and it wanders
const off = (k = 1) => {
  if (mem.of !== G.sent) (mem.of = G.sent), (mem.amp = (who === 'A' ? 3 : 1.7) * R()), (mem.ph = R() * 6), (mem.slow = (who === 'A' ? 1 : 0.4) + R() * (who === 'A' ? 2.5 : 1));
  return mem.amp * k * Math.sin(G.t * 1.1 + mem.ph);
};
const count = {},
  add = (k) => (count[k] = (count[k] || 0) + 1),
  sum = { ok: 0, t: 0, sent: 0, life: 0 };
for (let i = 0; i < N; i++) {
  fresh();
  G.camp.mem.d.at = null;
  if (part === 'bell') G.camp.from = { id: 'lastbus', beat: 'bell', m: { bus: { f: { r: RIGHT, s: 126, k: [] }, life: 1 } } };
  G.start('lastbus');
  simSeed(1 + ((R() * 1e6) | 0));
  const S = G.story;
  let t = 0,
    dead = 0,
    r = null,
    from = S.beat.id,
    said = '',
    why = [];
  for (; t < 60 * 240 && !r; t++) {
    try {
      fly(S);
    } catch (e) {
      console.log(e);
      process.exit(1);
    }
    G.input.poll();
    G.fly(1 / 60);
    timers.run();
    if (G.lost && !dead) add('drone ' + G.lost.why), why.push(S.beat.id + ':' + G.lost.why + '@' + loc().map((x) => x | 0) + ' ' + (t / 60).toFixed(0) + 's');
    dead = !!G.lost;
    if (log) {
      if (S.sniper && !S.sniper.alive && !why.k) (why.k = 1), why.push('tower ' + (t / 60).toFixed(0) + 's');
      const n = S.beat.id + ' ' + S.bus.f.state + '/' + S.bus.f.street.id + ' life ' + S.bus.life.toFixed(1);
      if (n !== said) console.log('  ' + (t / 60).toFixed(1), (said = n), 'drone', loc().map((x) => x | 0) + '', (G.q.p[1] - G.world.height(G.q.p[0], G.q.p[2])).toFixed(1), S.hunter ? 'hunter ' + Math.hypot(S.hunter.v.x - S.bus.v.x, S.hunter.v.z - S.bus.v.z).toFixed(0) + (S.hunter.sees ? ' sees' : '') + (S.hunter.v.alive ? '' : ' dead') : '');
    }
    if (S.failed) r = 'lost: ' + (Object.keys(S.def.fails).find((k) => S.def.fails[k].text === (S.failed.text || (S.failed.o && S.failed.o.text) || document.querySelector('#fail p').textContent)) || Object.keys(S.failed).join());
    else if (G.state !== 'fly') r = part === 'way' ? 'ok' : 'ok';
    else if (part === 'way' && S.beat.id !== from) r = 'ok';
  }
  r ||= 'time';
  add(r);
  if (r === 'ok') sum.ok++;
  sum.t += t / 60;
  sum.sent += G.sent;
  sum.life += S.bus.life;
  if (log) console.log(r, (t / 60).toFixed(0) + ' s', why.join(' | '), mem.tries.join());
  G.toMenu();
}
console.log(`${who} ${part}: passed ${Math.round((100 * sum.ok) / N)} %  time ${(sum.t / N).toFixed(0)} s  drones ${(sum.sent / N).toFixed(1)}  the bus ${(sum.life / N).toFixed(2)} `, JSON.stringify(count));
process.exit(0);
