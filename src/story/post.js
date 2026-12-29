// Part one of Daybreak: Joss lies out in front of the trench with three pairs of torches between him and home. They cannot see the drone
// in the fog, but they hear it, and they follow the sound. So it is the drone that has to lead them away, one pair after the other.
import { clamp } from '../util.js';
import { rr } from './stage.js';
import { NUM, num, tz, whisper, flare, LO } from './daggry.js';
const hyp = Math.hypot,
  d2 = (a, x, z) => hyp(a.x - x, a.z - z),
  // where each pair looks when nothing bothers it: from side to side across the way he has to take
  // Never over the place where he lies: they only come for him when they are left alone too long
  BEAT = [
    [[20, 384], [-3, 383]],
    [[-46, 398], [-22, 399]],
    [[26, 414], [-1, 413]],
  ],
  WAY = [[-12, 380], [-15, 396], [-10, 412]],
  LIGHT = 19; // m, how far a torch reaches in this fog
function pair(S, i, x, z) {
  const l = [0, 1].map((k) => {
    const a = S.stage.man(x + k * 1.8, z - k * 1.6, { yaw: 0 });
    S.foes.push(a);
    a.torch = !k;
    a.pair = i;
    a.lit = 0;
    return a;
  });
  l.n = 1;
  l.i = i;
  l.until = S.t;
  return l;
}
const lead = (p) => p.find((a) => a.alive);
// what a pair does, every step
function search(S, p, dt, dr) {
  const G = S.G,
    a = lead(p),
    q = G.q;
  if (!a) return;
  const m = a.m,
    d = hyp(m.x - q.p[0], m.z - q.p[2]),
    hears = !q.dead && dr.active !== false && G.flown > 0.8 && d < num(S, NUM.post.hear);
  if (hears) (p.to = [q.p[0], q.p[2]]), (p.until = S.t + 2), (p.stop = 9);
  p.hears = hears;
  a.torch = true;
  let to, sp;
  if (S.t < p.until) {
    to = p.to;
    sp = (p.stop < 5 ? 1.5 : 1) * num(S, NUM.post.follow);
  } else {
    to = BEAT[p.i][p.n];
    sp = num(S, NUM.post.walk);
    if (d2(m, ...to) < 1.4) p.n = 1 - p.n;
    // nobody has led them off for a while: they close in on the place where they think he is
    if (S.t - p.until > num(S, NUM.post.calm)) {
      const L = S.sq.q.lo.a.m;
      to = [L.x + (p.i - 1) * 2, L.z];
      sp = num(S, NUM.post.close);
    }
  }
  for (const b of p) {
    if (!b.alive) continue;
    const e = b.m,
      k = b === a ? 0 : 1;
    // the light is on the drone, or it is close enough to be seen anyway
    b.lit = hears && d < LIGHT ? b.lit + dt : 0;
    if ((b.lit > 0.7 || S.t < S.angry) && b.air(dt, dr, S.t < S.angry ? 34 : LIGHT + 8)) continue;
    const X = to[0] + k * 1.8,
      Z = to[1] - k * 1.6;
    if (S.t < p.until && d2(e, X, Z) < p.stop) {
      e.pose = e.s = 'aim';
      e.yaw += clamp(Math.atan2(Math.sin(Math.atan2(X - e.x, Z - e.z) - e.yaw), Math.cos(Math.atan2(X - e.x, Z - e.z) - e.yaw)), -3 * dt, 3 * dt);
    } else b.walk(X, Z, sp, dt, 'sneak');
  }
}
// Joss crawls when nobody is near, and lies still when somebody is. 0..1: how close they are to finding him
function crawl(S, a, dt) {
  const m = a.m,
    P = S.way;
  let near = 1e9,
    who = null;
  for (const p of S.pairs) {
    const l = lead(p);
    if (!l) continue;
    const d = d2(l.m, m.x, m.z);
    if (d < near) (near = d), (who = l);
  }
  S.near = near;
  S.still = near < num(S, NUM.post.still) || S.t < S.frozen;
  m.pose = m.s = 'prone';
  if (near < 9) {
    // in the light of the torch it goes quickly
    const g = who.m,
      e = Math.atan2(m.x - g.x, m.z - g.z) - g.yaw,
      in_ = Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) < 0.6;
    S.seenJoss += dt * (near < 3.4 ? 1.6 : in_ ? 0.75 : 0);
    S.finder = g;
  } else S.seenJoss = Math.max(0, S.seenJoss - dt * 0.4);
  if (S.still || !P.length) return;
  a.walk(P[0][0], P[0][1], num(S, NUM.post.crawl), dt, 'prone');
  if (d2(m, ...P[0]) < 1.2) P.shift();
}
export const POST1 = {
  id: 'lytteposten',
  name: 'the listening post',
  cp: true,
  drones: 3,
  set(S) {
    S.sq.fill('lo');
    const q = S.sq.put('lo', LO);
    q.a.m.yaw = Math.PI;
  },
  *run(S) {
    const G = S.G,
      Q = NUM.post,
      s = S.stage,
      lo = S.sq.q.lo,
      a = lo.a,
      L = a.m,
      home = S.sq.spot('lo'),
      hx = -13,
      end = S.sq.seat(hx);
    S.fell = 0;
    S.tilt = 24;
    S.cease = true; // nobody in the trench may shoot: he lies in between
    G.left = num(S, Q.drones);
    S.seenJoss = 0;
    S.angry = S.frozen = -1;
    S.way = [...WAY.map((p) => p.slice()), [hx, end[1] - 3]];
    S.pairs = [pair(S, 0, 4, 381), pair(S, 1, -40, 398), pair(S, 2, 22, 414)];
    s.moves.push((dt) => {
      if (S.beat.id !== 'lytteposten' || S.homeward) return true;
      if (!dt) return false;
      for (const p of S.pairs) search(S, p, dt, S.eye);
      return false;
    });
    S.eye = { p: G.q.p, v: G.q.v, get active() { return !G.q.dead; } };
    a.idle = (dt) => crawl(S, a, dt);
    S.launch = () => ({ x: 58, z: tz(58) - 8, yaw: 0.95, v: 13, h: 5 });
    S.place('Daybreak', 'Day twelve, 04:48. The trench south of Colver.');
    S.snd.music('low');
    S.snd.ambience({ muffle: 0.5, wind: 0.25, birds: 0 });
    S.mark(
      { u: L, own: true, side: 1, up: 0.8, label: 'Joss' },
      ...S.pairs.map((_, i) => () => {
        const p = S.pairs[i],
          l = lead(p);
        return l && p.hears && { u: l.m, side: 1, label: 'Follows you' };
      }),
    );
    G.obj = [['Lead them away from Joss', () => `<br>Joss has ${Math.max(0, Math.round(end[1] - L.z))} m left<br>${S.t < S.frozen ? 'He lies still under the flare' : S.still ? 'He lies still. They are too close' : 'He crawls'}`]];
    yield 0.3;
    S.say('db.dont');
    yield 1;
    S.say('db.lure');
    S.go(whisper(S, L), true);
    const t0 = S.t,
      T = num(S, Q.late);
    let gone = 0,
      late = 0,
      seen = false;
    const bang = (x, z) => {
      // Everybody goes to where it went off, quickly. And they send two more
      S.angry = S.t + 5;
      S.frozen = S.t + num(S, Q.flare); // and a flare over all of it: he cannot move under that
      flare(S, L.x + 8, L.z - 12, { life: num(S, Q.flare) - 2 });
      for (const p of S.pairs) (p.to = [x, z]), (p.until = S.t + 9), (p.stop = 2.5);
      S.note('bang');
      gone++;
      S.say(gone === 1 ? 'db.bang' : 'db.that', { old: 3 });
    };
    while (L.alive) {
      yield 0.1;
      if (G.lost && G.lost.boom && G.lost !== seen) (seen = G.lost), bang(G.lost.p[0], G.lost.p[2]);
      for (let i = 0; i < 3; i++)
        if (!lead(S.pairs[i]) && !S.pairs[i].next) {
          S.pairs[i].next = S.t + num(S, Q.more);
        } else if (S.pairs[i].next && S.t > S.pairs[i].next) {
          const p = pair(S, i, i === 1 ? -46 : 40, 340);
          S.pairs[i] = p;
          S.note('more of them');
        }
      if (S.seenJoss > 1.3) {
        const e = S.finder;
        e.yaw = Math.atan2(L.x - e.x, L.z - e.z);
        return void S.fail('joss', {
          at: [L.x, L.y, L.z],
          hit: 1.9,
          bang: null,
          cam: { on: [L.x + 0.5, L.y, L.z + 0.9], offset: [0, 0.9, 0], look: () => [e.x, e.y + 1.4, e.z], shake: 0.012, fov: 0.7 },
        });
      }
      if (!late && S.t - t0 > T * 0.62) (late = 1), S.say('db.light', { old: 4 });
      if (S.t - t0 > T) return void S.fail('dawn', { at: [L.x, L.y, L.z], hit: 1.9, bang: null, cam: { on: [L.x + 0.5, L.y, L.z + 0.9], offset: [0, 1.2, 0], look: () => [L.x - 6, L.y + 2, L.z - 30], shake: 0.012, fov: 0.7 } });
      if (L.z > end[1] - 5) break;
    }
    if (!L.alive) return void S.fail('ours', { at: [L.x, L.y, L.z], bang: null });
    // over the edge, and down
    S.homeward = true;
    S.note('joss home');
    S.sq.guard(lo);
    a.stop().go(end[0], end[1], 4).then(() => (L.trench = 1)).go(home[0], home[1], 3);
    for (const e of S.foes) if (e.alive) (e.idle = null), (e.torch = false), e.stop().go(e.m.x, e.m.z - 60, 3.4, 'sneak').gone();
    G.obj = [];
    S.marks = [];
    S.say('db.wasjoss', { now: 1 });
    S.say('db.whole');
    yield [S.said, 5];
    S.cease = false;
    return 'royken';
  },
};
