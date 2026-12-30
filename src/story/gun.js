// Part three of Daybreak: a machine gun deep inside a burnt out farm, firing out through the holes in three walls. The only way in is
// the way its rounds come out. It has to change belts, always at the same times, and something else is in the fog with you.
import { clamp, Geo } from '../util.js';
import { rr, R } from './stage.js';
import { bags } from './sets.js';
import { NUM, num, F, flare } from './daggry.js';
import { relay } from './dawn.js';
const hyp = Math.hypot,
  PIT = [-43, 397], // where Sabine and Kemp are stuck
  GUN = [-130, 345],
  LEN = hyp(PIT[0] - GUN[0], PIT[1] - GUN[1]),
  U = [(PIT[0] - GUN[0]) / LEN, (PIT[1] - GUN[1]) / LEN], // from the gun to them
  YAW = Math.atan2(U[0], U[1]), // a drone with this heading flies up the stream
  // a place inside: metres from the gun, metres to the right for somebody who flies in
  at = (s, k = 0) => [GUN[0] + U[0] * s + U[1] * k, GUN[1] + U[1] * s - U[0] * k],
  HALF = 9, // half the width of the farm
  WALLS = [{ id: 'yard', s: 74, w: 3.5, h: 2.9 }, { id: 'kitchen', s: 51, w: 3.1, h: 2.7 }, { id: 'barn', s: 28, w: 2.9, h: 2.6 }],
  FIRE = 7.4, // s it fires
  BELT = 3.9, // s it takes him to change the belt
  CYCLE = FIRE + BELT,
  LEAD = 3.4, // so that whoever flies straight in with the first drone is in the farm when he is loaded again
  COL = ['#2b2623', '#332c27', '#241f1d', '#3d342d'];
// what is left of the farm: three walls with a hole in each, two long ones, and the beams of a roof that is gone
function farm(S) {
  const s = S.stage,
    W = S.G.world,
    g = new Geo(),
    ray = (d) => W.height(...at(0)) + 1.15 + ((W.height(...PIT) + 1.2 - W.height(...at(0)) - 1.15) * d) / LEN,
    // one piece of wall. a: along its length, from the middle
    piece = (x, z, yaw, y0, w, h, d, solid = true) => {
      g.at(x, y0 + h / 2, z, yaw).box(0, 0, 0, w, h, d, COL[(R() * 4) | 0], 0.9, 0.7);
      if (solid) s.solid(x, y0, z, w, h, d, yaw);
    };
  const holes = WALLS.map((o) => {
    const m = at(o.s),
      y = ray(o.s),
      base = Math.min(W.height(...at(o.s, -HALF)), W.height(...at(o.s, HALF))) - 0.5,
      side = HALF - o.w / 2;
    for (const e of [-1, 1]) {
      const c = at(o.s, e * (o.w / 2 + side / 2));
      s.solid(c[0], base, c[1], side, 5.6, 0.5, YAW);
      // broken off at the top, never twice the same
      for (let i = 0; i < 5; i++) {
        const q = at(o.s, e * (o.w / 2 + (side * (i + 0.5)) / 5));
        piece(q[0], q[1], YAW, base, side / 5 + 0.02, 5.2 + rr(-0.2, 1.5), 0.5, false);
      }
      // loose brick around the hole
      for (let i = 0; i < 5; i++) {
        const q = at(o.s + rr(-1.6, 1.6), e * (o.w / 2 + rr(0.2, 1.6)));
        g.at(q[0], W.height(...q) + 0.15, q[1], rr(0, 6), rr(-0.4, 0.4), rr(-0.4, 0.4)).box(0, 0, 0, rr(0.4, 0.9), 0.3, 0.5, COL[i % 4]);
      }
    }
    const low = y - o.h / 2 - base,
      top = y + o.h / 2;
    piece(m[0], m[1], YAW, base, o.w + 0.1, low, 0.5);
    piece(m[0], m[1], YAW, top, o.w + 0.4, Math.max(0.7, base + 5.4 - top), 0.5);
    return { id: o.id, x: m[0], y, z: m[1], yaw: YAW, w: o.w, h: o.h, name: 'Hole' };
  });
  for (const e of [-1, 1])
    for (let d = 5; d < 74; d += 3) {
      const c = at(d + 1.5, e * HALF);
      piece(c[0], c[1], YAW + Math.PI / 2, W.height(...c) - 0.6, 3.05, 4.9 + rr(-0.5, 1.1), 0.5);
    }
  for (let d = 10; d < 72; d += 5.5) {
    if (WALLS.some((o) => Math.abs(o.s - d) < 2)) continue;
    const c = at(d);
    piece(c[0], c[1], YAW, W.height(...c) + 5.1, HALF * 2, 0.26, 0.22);
  }
  // the end wall, behind him
  const b = at(-6);
  piece(b[0], b[1], YAW, W.height(...b) - 0.6, HALF * 2, 5, 0.5);
  s.mesh(g);
  bags(s, ...at(2.4, -2.2), ...at(2.4, 2.2), 3);
  // fires in the corners: they show the edge of every hole from both sides
  for (const [d, k, n] of [[77, 6, 0.8], [70, -6.5, 1], [55, 6.8, 0.9], [46, -6.6, 1], [32, 6.6, 0.8], [20, -6.4, 0.9]]) {
    const p = at(d, k),
      y = s.h(...p);
    s.burn(p[0], p[1], 0.5, y + 0.4, 1e9, 4);
    S.fires.push({ x: p[0], y: y + 0.3, z: p[1], k: n });
  }
  return holes;
}
// The gun fires over the crater. Where the rounds come out is the way in
function* stream(S, n) {
  const G = S.G,
    P = [PIT[0], G.world.height(...PIT) + 1.2, PIT[1]],
    M = [n.x + U[0] * 1.3, n.y + 1.15, n.z + U[1] * 1.3];
  let muz = 0;
  S.stage.moves.push(() => {
    if (muz > 0 && n.alive) {
      S.sky.glow.add(M[0], M[1], M[2], 7, [1.5 * muz, 0.9 * muz, 0.35 * muz], 0.2);
      S.sky.glow.add(M[0], M[1], M[2], 1, [7 * muz, 4.4 * muz, 1.6 * muz], 0.3);
      // the holes light up with it
      for (const o of S.holes) S.sky.glow.add(o.x, o.y, o.z, 3.4, [0.55 * muz, 0.3 * muz, 0.1 * muz], 0.25);
    }
    muz = Math.max(0, muz - 0.24);
    return !n.alive;
  });
  while (n.alive) {
    const k = (S.t - S.t0 + LEAD) % CYCLE;
    S.belt = k < FIRE ? 0 : CYCLE - k; // s until he fires again
    n.d.range = S.belt ? 0 : 130;
    if (S.belt) {
      if (!S.told) {
        S.told = true;
        S.snd.clank(...M, 1);
        S.note('belt');
        S.say('db.belts', { old: 3 });
      }
      if (S.belt < 0.9 && S.told !== 2) (S.told = 2), S.snd.clank(...M, 1.3); // the bolt goes home
      yield 0.05;
      continue;
    }
    S.told = false;
    if (!(n.gun && n.gun.s && !G.q.dead)) {
      S.stage.shot(...M, P[0] + rr(-1.4, 1.4), P[1] + rr(-0.3, 0.9), P[2] + rr(-1.4, 1.4), 0);
      if (R() < 0.3) S.stage.dirt(P[0] + rr(-4, 3), P[2] + rr(-3, 3), 0.7);
    }
    muz = 1;
    yield 0.09;
  }
  S.belt = 0;
}
// Another drone in the fog. You hear it first. It cannot follow through a hole, and it comes back for whoever hangs about
function* hunted(S, row, n) {
  const G = S.G,
    A = G.threats.air;
  let sent = -1,
    since = 0,
    past = 0,
    came = 0;
  while (n.alive) {
    yield 0.05;
    const q = G.q;
    if (q.dead) continue;
    if (sent !== G.sent) (sent = G.sent), (since = S.t), (past = row.passed), (came = 0);
    if (row.passed > past) {
      const o = row.list[row.passed - 1],
        h = A.h;
      past = row.passed;
      since = S.t;
      if (h && h.s !== 'home' && !h.led && h.d < 60) {
        // it aims for the hole a little too late, and there is a wall there
        const e = R() < 0.5 ? -1 : 1,
          to = [o.x + o.rx * e * (o.w / 2 + 0.9), o.y + 0.5, o.z + o.rz * e * (o.w / 2 + 0.9)];
        h.led = (h, dt) => {
          const d = [0, 1, 2].map((i) => to[i] - h.p[i]),
            l = hyp(...d) || 1,
            v = 26;
          if (l < Math.max(0.6, v * dt)) {
            A.bust();
            S.stage.flash(...to, 2.4);
            S.note('hunter hit the wall');
            return void S.say('th.hcrash', { old: 3 });
          }
          for (let i = 0; i < 3; i++) (h.v[i] = (d[i] / l) * v), (h.p[i] += h.v[i] * dt);
        };
      }
    }
    if (A.h) continue;
    const wait = past ? NUM.gun.dwell : [NUM.gun.hunter];
    if (came < 3 && S.t - since > num(S, past ? wait : wait[0])) {
      came++;
      since = S.t;
      // from the side, out of sight, and lower than the sky is light
      const v = Math.max(4, hyp(q.v[0], q.v[2])),
        fx = q.v[0] / v,
        fz = q.v[2] / v,
        e = S.t % 2 < 1 ? 1 : -1;
      A.rise(q.p[0] - fx * 48 - fz * 30 * e, q.p[2] - fz * 48 + fx * 30 * e);
      A.pace = Math.max(12, q.speed);
      S.note('hunter');
    }
  }
  if (A.h && A.h.s !== 'home') A.leave(false);
}
export const GUNPART = {
  id: 'krateret',
  name: 'the gun',
  cp: true,
  drones: 5,
  set(S) {
    S.sq.fill('siv', 'berg');
    S.sky.now = { ...S.sky.now, ...F.smoke };
    S.newAt = S.t;
  },
  *run(S) {
    const G = S.G,
      Q = NUM.gun,
      W = G.world,
      T = num(S, Q.time);
    S.fell = 0;
    S.t0 = S.t;
    S.tilt = 26; // the holes are ahead, not below
    S.launch = () => {
      const p = at(182, -3);
      return { x: p[0], z: p[1], yaw: YAW, v: 16, h: 6 };
    };
    G.left = num(S, Q.drones);
    relay(S, 60, num(S, Q.drones));
    S.sky.to(F.smoke, 4);
    S.snd.music('low');
    S.snd.ambience({ muffle: 0.45, wind: 0.3, birds: 0 });
    // the two who went out for ammunition
    for (const id of ['siv', 'berg']) {
      const q = S.sq.q[id];
      if (!q) continue;
      if (q.a) q.a.m.gone = true;
      q.a = null;
      const a = S.sq.put(id, [PIT[0] + (id === 'siv' ? 1.4 : -0.6), PIT[1] + (id === 'siv' ? 0.6 : 0)]).a;
      a.idle = () => (a.m.pose = a.m.s = id === 'siv' ? 'tend' : 'hurt');
      a.m.yaw = id === 'siv' ? -1.8 : 2.6;
    }
    S.noHelp = true;
    const siv = S.sq.q.siv,
      berg = S.sq.q.berg;
    S.holes = farm(S);
    const n = (S.nest = S.U.vehicle('nest', GUN[0], GUN[1], YAW));
    n.d = { ...n.d, range: 130, arc: 0.5 };
    n.crew = S.U.man(GUN[0] - U[0] * 0.6, GUN[1] - U[1] * 0.6, { nest: n });
    n.crew.yaw = YAW;
    const row = (S.row = S.gaps(S.holes, { line: 'db.holes', start: S.launch, deny: { half: 60, deep: 90 } }));
    S.marks = [];
    S.mark(
      // the place first, and the gun when it can be seen
      () => n.alive && row.passed > 1 && { u: n, label: 'Machine gun' },
      () => siv && siv.a.alive && { u: siv.a.m, own: true, side: 1, up: 0.8 },
    );
    G.obj = [['Go up the stream and stop the gun', () => (!n.alive ? '' : `<br>Kemp has ${Math.max(0, Math.ceil(T - (S.t - S.t0)))} s${S.belt ? '<br>He is changing belts' : ''}`)]];
    S.go(stream(S, n), true);
    S.go(hunted(S, row, n), true);
    flare(S, ...at(66), { life: 9, k: 0.8 });
    yield 0.4;
    S.say(siv && berg ? 'db.crater' : 'db.pinned', { gap: 0 });
    S.say('db.tracersin');
    const kemp = () => berg && berg.a.alive && berg.state !== 'dead';
    yield () => !n.alive || S.t - S.t0 > T * 0.55;
    if (n.alive && kemp()) S.say('db.blood', { old: 6 });
    yield () => !n.alive || S.t - S.t0 > T * Q.late;
    // he has waited one belt too many
    if (n.alive && kemp()) S.note('kemp late'), S.sq.lose('berg');
    yield () => !n.alive || S.t - S.t0 > T;
    if (n.alive) {
      const y = W.height(...PIT);
      return void S.fail('pit', {
        at: [PIT[0], y, PIT[1]],
        hit: 1.9,
        cam: { on: [PIT[0] + 1, y, PIT[1] + 2], offset: [0, 1.9, 0], look: () => [GUN[0], n.y + 1, GUN[1]], shake: 0.03, fov: 0.62 },
        bang: () => (S.stage.flash(PIT[0], y + 1.8, PIT[1], 3), G.fx.blast(PIT[0] - 1, y + 0.3, PIT[1] - 2, 1)),
      });
    }
    // quiet, and the two of them run
    row.off = true;
    G.obj = [];
    S.goal('');
    S.snd.music('hush');
    if (siv && siv.a.alive) {
      const two = kemp();
      S.goal(two ? 'Watch over Sabine and Kemp on the way home' : 'Watch over Sabine on the way home');
      S.mark(() => siv.a.alive && { u: siv.a.m, own: true, up: 0.8, label: 'Sabine' });
      yield 0.7;
      S.say(two ? 'db.going' : 'db.alone');
      for (const [q, x, v] of [[siv, -34, 4.4], [berg, -36, 4.2]]) {
        if (!q || !q.a.alive || q.state === 'dead') continue;
        const t = S.m.line === 2 ? [x, 492] : S.sq.seat(x);
        q.a.stop().wait(0.3).go(PIT[0] + 3, PIT[1] + 8, v).go(t[0], t[1], v).then(() => {
          S.sq.guard(q);
          if (q === berg) (q.state = 'patched'), (q.a.idle = () => (q.a.m.pose = q.a.m.s = 'hurt'));
        });
        q.state = 'ok';
      }
      yield [() => !siv.a.q.length, 9];
      S.say(two ? 'db.inside' : 'db.inalone');
      S.m.krater = two ? 1 : 0;
      yield [S.said, 3];
    }
    S.noHelp = false;
    return 'lettingen';
  },
};
