// How hard is The Last Bus? node bus.mjs [A|B|straight|high] [way|bell|market|hunter|gate|whole] [n=20] [seed=1] [danger=1] [log]
// One process, no picture. A has good hands and does not know the town. B has flown it before. straight flies straight at the mark.
import { boot, timers } from './sim/sim.mjs';
import { STREETS as T, CX, CZ, track, pointOn } from '../src/story/townmap.js';
const a = process.argv.slice(2),
  num = (k, d) => +((a.find((x) => x.startsWith(k + '=')) || '=' + d).split('=')[1]),
  who = a.find((x) => /^(A|B|straight|high)$/.test(x)) || 'B',
  part = a.find((x) => /^(way|bell|market|hunter|gate|whole)$/.test(x)) || 'way',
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
    bus = G.story.bus.v,
    // over him, not into him, where no washing hangs
    y = Math.hypot(bus.x - G.q.p[0], bus.z - G.q.p[2]) < 11 && h > 2.4 && /market|hunter/.test(G.story.beat.id) ? Math.max(h, 5.2) : h,
    turn = Math.abs(wrap(Math.atan2(n[0] - m[0], n[1] - m[1]) - Math.atan2(m[0] - x, m[1] - z)));
  to(c[0] + off(0.5), c[1] - off(0.5), y, Math.min(sp / (1 + turn * 1.2), Math.abs(left) * 1.1 + 0.3), Math.abs(left) < 3 ? null : at(s + (left > 0 ? 9 : -9)));
  return { s, left, off: b };
}
const T2 = [['tanner', true], ['tanner2', true]],
  Y = ['yard', true],
  WAYS = { rope: [Y, ['canal', true], ['rope', true], ...T2], lane: [Y, ['canal', true], ['lane', true], ['kiln', true], ...T2], weir: [Y, ['weir', true], ['school', false], ...T2] },
  FREE = ['rope', 'lane', 'weir'];
let RIGHT = WAYS.rope;
let mem;
function fresh() {
  // which way is free is dealt each evening. A finds out by leading him there, B guesses once and then looks
  const o = FREE.slice().sort(() => R() - 0.5);
  mem = { slow: 1, order: who === 'A' ? o : o.slice(0, 1 + (R() < 0.5)), tries: null, bell: 0, sent: 0, ph: R() * 6, first: R() < 0.5, ram: R() };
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
    const M = { market: [-92, 24], hunter: [-68, 98], gate: [-14, 110] }[S.beat.id];
    if (M) return void to(M[0], M[1], who === 'high' ? 22 : S.beat.id === 'gate' ? 2 : 4, S.beat.id === 'gate' || Math.hypot(M[0] - loc()[0], M[1] - loc()[1]) > 9 ? 22 : 0);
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
    RIGHT = WAYS[FREE[S.m.eve]];
    mem.tries ||= mem.order.includes(FREE[S.m.eve]) ? mem.order.slice(0, mem.order.indexOf(FREE[S.m.eve])) : mem.order;
    const w = mem.tries[0];
    if (w) {
      const e = S.eve.bar,
        [x, z] = loc();
      // he has seen it: the way is barred, or there is a gun in it
      if (B.known.has(e) || B.shut || S.bus.hitT > S.t - 1 || (w !== 'lane' && Math.hypot(S.parked.v.x - CX - x, S.parked.v.z - CZ - z) < (who === 'A' ? 28 : 50))) (mem.back ??= S.t), S.t - mem.back > (who === 'A' ? 2 : 0.8) && ((mem.tries = []), (mem.back = null));
      return void lead(S, WAYS[w], who === 'A' ? 10 : 14);
    }
    return void lead(S, RIGHT, who === 'A' ? 12 : 17);
  }
  if (S.beat.id === 'market') return market(S);
  if (S.beat.id === 'hunter') return duel(S);
  if (S.beat.id === 'gate') return gate(S);
  if (S.sniper && S.sniper.alive) {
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
// one of the two teams, over the roofs and down on it, and then the street it covered
function market(S) {
  const l = mem.first ? [S.mktA, S.mktB] : [S.mktB, S.mktA],
    w = l.find((q) => !q.alive);
  if (w) return void lead(S, [['sqd', true], w === S.mktA ? ['market', true] : ['hall', true]], who === 'A' ? 10 : 13, w === S.mktA || loc()[0] > -46 ? 3.8 : 2.4);
  const [x, z] = loc(),
    m = l[0].a.m,
    u = m.x - CX,
    v = m.z - CZ,
    d = Math.hypot(u - x, v - z),
    e = off();
  if (mem.sent !== G.sent) (mem.sent = G.sent), (mem.up = 0);
  to(u + e, v - e, d > 15 && !mem.up ? 15 : ((mem.up = 1), 0.9 + d * 0.6), d > 15 && !mem.up ? (G.q.p[1] - floor(x, z) < 11 ? 5 : 15) : 13, [u, v]);
}
// lead him, and when one comes: in front of it, or into it when there is a drone to spare
function duel(S) {
  const f = S.fpv,
    r = [['market', true], ['south', true]],
    q = G.q;
  if (f && f.mode === 'you') {
    // away from it, low and round the corners
    const t = way(r),
      [x, z] = loc();
    let b = 1e9,
      i = 0;
    t.p.forEach((p, k) => {
      const d = Math.hypot(p[0] - x, p[1] - z);
      if (d < b) (b = d), (i = k);
    });
    mem.run ||= f.v[0] * (t.p[Math.min(i + 20, t.p.length - 1)][0] - x) + f.v[2] * (t.p[Math.min(i + 20, t.p.length - 1)][1] - z) > 0 ? 1 : -1;
    return void along(r, cl(i * 0.25 + mem.run * 60, 4, t.len - 6), who === 'A' ? 13 : 16, 3);
  }
  mem.run = 0;
  if (f && f.h) {
    const d = Math.hypot(f.p[0] - S.bus.v.x, f.p[2] - S.bus.v.z),
      me = Math.hypot(...[0, 1, 2].map((i) => f.p[i] - q.p[i]));
    if (d < (who === 'A' ? 60 : 85)) {
      f.t0 ??= S.t;
      if (S.t - f.t0 > mem.slow * 0.6) {
        const k = cl(me / 30, 0, 1.2),
          e = off(0.7);
        // a house in between: up first
        if (!G.world.sees(...q.p, ...f.p)) return void to(...loc(), 14, 0);
        return void to(f.p[0] + f.v[0] * k - CX + e, f.p[2] + f.v[2] * k - CZ - e, f.p[1] + f.v[1] * k, 19, null, true);
      }
    }
  } else if (f) f.t0 = null;
  lead(S, r, who === 'A' ? 11 : 15);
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
const count = {},
  add = (k) => (count[k] = (count[k] || 0) + 1),
  sum = { ok: 0, t: 0, sent: 0, life: 0 };
for (let i = 0; i < N; i++) {
  fresh();
  G.camp.mem.d.at = null;
  if (part !== 'way' && part !== 'whole') {
    G.story || G.start('lastbus');
    const m = {};
    G.story.def.skip({ m }, part);
    G.toMenu();
    G.camp.from = { id: 'lastbus', beat: part, m };
  }
  G.start('lastbus');
  simSeed(1 + ((R() * 1e6) | 0));
  const S = G.story;
  let t = 0,
    dead = 0,
    r = null,
    from = S.beat.id,
    said = '',
    why = [];
  for (; t < 60 * 420 && !r; t++) {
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
    else if (G.state !== 'fly') r = 'ok';
    else if ((part !== 'whole' && S.beat.id !== from) || S.wait) r = 'ok';
  }
  r ||= 'time';
  add(r);
  if (r === 'ok') sum.ok++;
  sum.t += t / 60;
  sum.sent += G.sent;
  sum.life += S.bus.life;
  if (log) console.log(S.log.filter((x) => /took|hunter down|hit|Another|Enemy/.test(x[2])).map((x) => x[0].toFixed(1) + ' ' + x[2].slice(0, 40)).join(' | '));
  if (log) console.log(r, (t / 60).toFixed(0) + ' s', why.join(' | '), (mem.tries || []).join());
  G.toMenu();
}
console.log(`${who} ${part}: passed ${Math.round((100 * sum.ok) / N)} %  time ${(sum.t / N).toFixed(0)} s  drones ${(sum.sent / N).toFixed(1)}  the bus ${(sum.life / N).toFixed(2)} `, JSON.stringify(count));
process.exit(0);
