// Part one of Daybreak: Joss runs. Ten quiet seconds with torches in the fog, then one of them finds him, and he runs for our trench with
// all of them after him. Whoever shoots at him holds him down. Dive at that man, and he ducks and turns on the drone instead: that is the
// time Joss has to get up and run on. The same man learns, and lets himself be scared for a shorter time each time.
import { clamp } from '../util.js';
import { rr, R } from './stage.js';
import { bags, hulk } from './sets.js';
import { NUM, F, num, tz, flare, LO } from './daggry.js';
const hyp = Math.hypot,
  d2 = (a, x, z) => hyp(a.x - x, a.z - z),
  LIGHT = 19, // m, how far a torch reaches in this fog
  // where each pair looks before anybody has found him, from side to side
  BEAT = [
    [[2, 349], [-9, 350]],
    [[-46, 371], [-38, 384]],
    [[27, 372], [22, 386]],
  ],
  // his way home. wait: he takes cover there until nobody shoots at him. fall: he stumbles, for so many seconds
  WAY = [
    { x: -9, z: 376 },
    { x: 1.5, z: 389.4, wait: 1 },
    { x: -9, z: 397, fall: 1.6 },
    { x: -20.5, z: 405.2, wait: 1 },
    { x: -14, z: 415 },
  ],
  HX = -13; // where he goes over the edge
// in the pilot's ear and on the screen: who has him now
const onHim = (S) => S.foes.filter((a) => a.alive && a.C && a.C.on);
function chaser(S, x, z, o = {}) {
  const a = S.stage.man(x, z, { yaw: o.yaw ?? 0 }),
    m = a.m,
    // n: how many times he has been scared. mad: seconds he still cares about the drone, duck: of them on the ground. act: fire or run
    C = (a.C = { n: 0, mad: 0, duck: 0, cd: 0, act: 'run', t: rr(0, 1), side: S.foes.length % 2 ? 4 + (S.foes.length % 3) * 2.6 : -4 - (S.foes.length % 3) * 2.6, on: false, lit: 0, ...o });
  S.foes.push(a);
  a.torch = !!o.torch;
  a.idle = (dt, dr) => {
    const G = S.G,
      Q = NUM.post,
      L = S.sq.q.lo.a.m,
      q = G.q,
      on = dr.active && !q.dead,
      dx = q.p[0] - m.x,
      dz = q.p[2] - m.z,
      d = hyp(dx, dz),
      up = q.p[1] - m.y,
      sp = hyp(q.v[0], q.v[2]);
    C.on = false;
    C.cd -= dt;
    if (S.homeward) return;
    if (S.failed) return void (m.pose = m.s = 'aim');
    if (a.T.down > 0) {
      if (S.guns.delete(a)) S.gunT = S.t + num(S, Q.next);
      a.T.down -= dt;
      m.pose = m.s = 'prone';
      return;
    }
    // a drone that comes straight at him, low and fast
    if (on && G.flown > 0.4 && C.cd < 0 && S.hunt && d < num(S, Q.scare) && up < 9 && sp > 9 && (q.v[0] * dx + q.v[2] * dz) / (sp * (d || 1)) < -0.5) {
      const k = Q.learn[Math.min(C.n, Q.learn.length - 1)] * num(S, Q.mad);
      C.n++;
      C.cd = 2.2;
      if (k > 0.6) {
        C.mad = k * rr(0.9, 1.1);
        C.duck = Math.min(0.9, C.mad * 0.35);
        if (S.guns.delete(a)) S.gunT = S.t + num(S, Q.next); // the next one needs a moment to see that it is his turn
        S.scared++;
        S.note('scared ' + C.n);
      } else S.used++;
    }
    // one that hangs in front of him is a target, however often he has seen it
    C.lit = on && d < LIGHT && sp < 7 && up < 16 ? C.lit + dt : 0;
    if (C.lit > 0.45) C.mad = Math.max(C.mad, 1);
    if (C.mad > 0) {
      C.mad -= dt * (on && d < 45 ? 1 : 2.5); // once it is gone he remembers what he was doing
      if ((C.duck -= dt) > 0) return void (m.pose = m.s = 'prone');
      m.sees = m.sees || (d < 40 && on);
      if (!a.air(dt, dr, 48)) {
        m.pose = m.s = 'aim';
        m.yaw += clamp(Math.atan2(Math.sin(Math.atan2(dx, dz) - m.yaw), Math.cos(Math.atan2(dx, dz) - m.yaw)), -5 * dt, 5 * dt);
      }
      return;
    }
    if (!S.hunt) {
      const b = BEAT[C.pair];
      if (a.walk(b[C.i || 0][0] + (C.torch ? 0 : 1.8), b[C.i || 0][1] - (C.torch ? 0 : 1.6), 1.5, dt, 'sneak')) C.i = 1 - (C.i || 0);
      return;
    }
    // after Joss: runs in, kneels and fires, runs closer. The last meters he just takes
    const e = d2(m, L.x, L.z);
    C.t -= dt;
    // only so many of them have him in their sights at a time. The others keep up with them, and wait for their turn
    if (!S.guns.has(a) && e > 6.5) {
      if (e < num(S, Q.reach) && S.t > S.gunT && S.guns.size < num(S, L.z > 392 ? Q.late : Q.guns)) S.guns.add(a), (S.gunT = S.t + 0.5), (C.act = 'fire'), (C.t = rr(2.2, 3.2));
      else if (e < 10 + Math.abs(C.side) * 0.6) {
        m.pose = m.s = 'aim';
        m.yaw = Math.atan2(L.x - m.x, L.z - m.z);
        return;
      }
    }
    if (e < 6.5 || !S.guns.has(a) || (C.act === 'run' && (C.t > 0 || e > num(S, Q.reach)))) {
      const f = clamp((e - 5) / 7, 0, 1);
      a.walk(L.x + C.side * f, L.z - Math.abs(C.side) * 0.4 * f, num(S, Q.speed) * (e < 6.5 ? 0.8 : 1), dt);
      return;
    }
    if (C.act === 'run') (C.act = 'fire'), (C.t = rr(2.2, 3.2));
    else if (C.t < 0 || e > num(S, Q.reach) * 1.25) return (C.act = 'run'), (C.t = rr(0.9, 1.5)), undefined;
    C.on = true;
    m.pose = m.s = e < 14 ? 'aim' : 'kneel';
    // long bursts and big flashes: seen through the fog, it has to be plain who shoots at whom
    if (a.fire(L, dt, 0, 1.5)) S.stage.flash(m.x + Math.sin(m.yaw), m.y + 1.2, m.z + Math.cos(m.yaw), 0.8), (m.f = Math.min(m.f, rr(0.25, 0.6)));
  };
  return a;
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
    // what he can hide behind on the way
    hulk(S.stage, 'uaz', 1, 386.4, 1.5, 0);
    bags(S.stage, -23.4, 403.2, -17.6, 402.6, 3);
  },
  *run(S) {
    const G = S.G,
      Q = NUM.post,
      s = S.stage,
      lo = S.sq.q.lo,
      a = lo.a,
      L = a.m,
      home = S.sq.spot('lo'),
      end = S.sq.seat(HX),
      wire = end[1] - num(S, Q.wire);
    S.fell = 0;
    S.tilt = 24;
    S.ours = true; // our own hold their fire: he is in between. The others do not
    G.left = num(S, Q.drones);
    S.hunt = S.homeward = false;
    S.peril = S.scared = S.used = 0;
    S.pinned = S.wait = false;
    S.guns = new Set();
    S.gunT = 0;
    BEAT.forEach((b, i) => [0, 1].forEach((k) => chaser(S, b[0][0] + k * 1.8, b[0][1] - k * 1.6, { pair: i, torch: !k })));
    // the next one comes from our side, low, straight at what is going on
    S.launch = () => (S.hunt ? { x: L.x + 24, z: Math.min(L.z + 46, tz(L.x + 24) + 6), yaw: Math.atan2(24, Math.min(46, tz(L.x + 24) + 6 - L.z)), v: 16, h: 5 } : { x: 30, z: tz(30) - 6, yaw: 0.6, v: 13, h: 5 });
    S.place('Daybreak', 'Day twelve, 04:48. The trench south of Colver.');
    S.snd.music('low');
    S.snd.ambience({ muffle: 0.5, wind: 0.25, birds: 0 });
    // green is Joss. Red is who has him in his sights now, and the one who is about to
    S.mark(
      { u: L, own: true, up: 1.6, label: 'Joss' }, // the main one: an arrow says where he is when he is out of the picture
      ...[0, 1, 2].map((i) => () => {
        if (!S.hunt) return null;
        const c = S.worst || [];
        return c[i] && { u: c[i].m, side: 1, kind: 'goal', label: i ? '' : 'On Joss' };
      }),
    );
    const left = () => Math.max(0, Math.round(end[1] - L.z));
    G.obj = [['Keep them off Joss', () => `<br>${!S.hunt ? 'He lies still' : S.pinned ? 'He is pinned down' : 'He runs'}<br>${left()} m to the trench`]];
    const act = { i: 0, t: 0, free: 0, down: 0, name: '' };
    // ---- Joss
    a.idle = (dt) => {
      if (S.failed) return void (L.pose = L.s = 'prone');
      const l = onHim(S).length;
      if (!S.hunt) return void (L.pose = L.s = 'prone');
      act.free = l ? 0 : act.free + dt;
      const p = WAY[act.i],
        crawl = L.z > wire;
      // in the open two of them hold him down. In cover he waits until it is quiet
      const was = S.pinned;
      S.pinned = l >= num(S, Q.pin) || (was && (l > 0 || act.free < 0.35));
      if (was !== S.pinned) S.note(S.pinned ? 'pinned' : 'up'), (S.pinT = S.t);
      if (act.down > 0) {
        act.down -= dt;
        L.pose = L.s = 'prone';
        return;
      }
      if (S.pinned) return void (L.pose = L.s = 'prone');
      if (act.wait) {
        L.pose = L.s = 'kneel';
        if (act.free > 0.9 || S.t > act.wait) act.wait = 0;
        return;
      }
      const v = crawl ? num(S, Q.crawl) : num(S, Q.run) * (l ? 0.7 : 1);
      if (a.walk(p ? p.x : HX, p ? p.z : end[1] - 1, v, dt, crawl ? 'prone' : 'run') && p) {
        act.i++;
        act.name = 'way ' + act.i;
        S.note(act.name);
        if (p.wait) act.wait = S.t + 5;
        if (p.fall) (act.down = p.fall), S.say('db.run.fell', { old: 2 });
      }
    };
    yield 0.3;
    S.say('db.dont');
    // ---- ten quiet seconds
    const t0 = S.t,
      gone = () => S.foes.filter((e) => !e.alive).length;
    let boom = null;
    yield () => S.t - t0 > 5 || G.lost;
    S.say('db.boots', { old: 2 });
    yield () => S.t - t0 > num(S, Q.quiet) || (G.lost && G.lost.boom) || gone();
    // ---- found
    boom = G.lost;
    S.note('found');
    const f0 = S.foes.find((e) => e.alive && e.torch) || S.foes.find((e) => e.alive);
    if (f0) (f0.m.yaw = Math.atan2(L.x - f0.m.x, L.z - f0.m.z)), S.snd.shout(f0.m.x, f0.m.y + 1.6, f0.m.z, false);
    flare(S, L.x + 6, L.z + 6, { life: 15 });
    S.sky.to({ ...F.blue, d: 0.019, h: 0.62, fog: [0.15, 0.185, 0.225], murk: 80 }, 2.2);
    S.snd.music('pulse');
    S.say('db.home', { now: 1 });
    if (!S.tries) S.say('db.run.found', { old: 5 });
    yield 0.5;
    S.hunt = true;
    S.gunT = S.t + 1.6;
    const go = S.t;
    let flares = go + 13,
      more = go + 8,
      side = 1,
      cut = false,
      east = false,
      shut = false,
      heard = -9,
      said = 0,
      n0 = 0,
      told = 0;
    s.moves.push((dt) => {
      if (S.beat.id !== 'lytteposten' || S.homeward) return true;
      if (!dt) return false;
      for (const g of S.guns) if (!g.alive) S.guns.delete(g), (S.gunT = S.t + num(S, Q.next));
      const l = onHim(S);
      // those who shoot at him now, then the one who is closest to him. A man who is busy with the drone is no danger
      S.worst = S.foes.filter((e) => e.alive && !(e.C.mad > 0) && (e.C.on || d2(e.m, L.x, L.z) < 13)).sort((p, q) => d2(p.m, L.x, L.z) - d2(q.m, L.x, L.z)).slice(0, 3);
      const k = l.reduce((t, e) => t + (d2(e.m, L.x, L.z) < 12 ? 1.6 : 1), 0) * (act.wait ? 0.55 : 1);
      S.peril = clamp(S.peril + (k ? k * num(S, Q.hurt) : -0.2) * dt, 0, 1.01);
      if (l.length && R() < dt * 5) s.dirt(L.x + rr(-1.6, 1.6), L.z + rr(-1.6, 1.6), 0.8);
      return false;
    });
    while (L.alive) {
      yield 0.05;
      if (S.t > flares && !S.homeward) (flares = S.t + 16), flare(S, L.x + rr(-10, 10), L.z + 4, { life: 15 });
      // two more come from the west and cut him off, and two from the east when he is at the wire
      if (!cut && L.z > 392) {
        cut = true;
        for (const k of [0, 1]) chaser(S, -58 + k * 3, 408 - k * 4, { torch: !k, yaw: 1.5 });
        S.say('db.run.west', { old: 3 });
      }
      if (!east && L.z > 409) {
        east = true;
        for (const k of [0, 1]) chaser(S, 24 + k * 3, 408 - k * 4, { torch: !k, yaw: -1.5 });
      }
      // the fog has more of them. Taking them one by one never ends
      if (S.foes.filter((e) => e.alive).length < num(S, Q.crowd) && S.t > more) {
        more = S.t + num(S, Q.more);
        const w = (side = -side);
        chaser(S, L.x + w * 52, L.z - 6, { torch: true, yaw: -w * 1.5 });
        S.note('one more');
      }
      if (!shut && L.z > wire) {
        shut = true;
        S.note('wire');
        S.say('db.run.wire', { now: 1 });
      }
      // a bang close to him throws him flat too. The men around it are only down for a moment: a pass is worth more than a crash
      if (G.lost && G.lost.boom && G.lost !== boom) {
        boom = G.lost;
        if (d2(L, boom.p[0], boom.p[2]) < 17) (act.down = Math.max(act.down, num(S, Q.shock))), S.note('joss flat');
        for (const e of S.foes) if (e.T.down > 0 && d2(e.m, boom.p[0], boom.p[2]) > 7) e.T.down = Math.min(e.T.down, 0.5);
      }
      // the last drone is gone. From the edge of the trench he sees whether it was enough
      if (G.left <= 0 && G.lost && !S.wait) {
        S.wait = true;
        S.note('last drone');
        S.go(
          (function* () {
            yield 1.1;
            if (S.homeward || S.failed) return;
            const x = HX + 7,
              z = tz(x) - 1;
            S.shot({ len: 30, fov: 0.42, from: [x, s.h(x, z) + 3.4, z], to: () => [L.x, L.y + 0.8, L.z] });
          })(),
        );
      }
      // it worked, and he says so
      const pin = S.pinned;
      if (pin && S.t - S.pinT > 0.8 && S.t - heard > 6) (heard = S.t), S.say(said++ % 2 ? 'db.run.pin2' : 'db.run.pin', { old: 1.2 });
      if (!pin && S.scared > n0 && S.pinT && S.t - S.pinT < 0.3 && S.t - told > 5) (told = S.t), S.say(told && S.scared % 2 ? 'db.run.up2' : 'db.run.up', { old: 1, now: 1 });
      if (!pin) n0 = S.scared;
      if (S.used > 1 && !S.usedTold) (S.usedTold = true), S.say('db.run.learn', { old: 3 });
      const c = S.foes.filter((e) => e.alive && !(e.C.mad > 0) && !(e.T.down > 0)).sort((p, q) => d2(p.m, L.x, L.z) - d2(q.m, L.x, L.z))[0];
      if (S.peril > 1 || (c && d2(c.m, L.x, L.z) < 1.9)) {
        const w = c || S.foes.find((e) => e.alive);
        if (!w) continue;
        const e = w.m;
        S.note(S.peril > 1 ? 'shot down' : 'taken');
        e.yaw = Math.atan2(L.x - e.x, L.z - e.z);
        return void S.fail(L.z > wire ? 'atwire' : 'joss', {
          at: [L.x, L.y, L.z],
          hit: 1.9,
          bang: null,
          text: S.peril > 1 ? (L.z > wire ? undefined : 'They held Joss down until it was over.') : undefined,
          hint: S.used > 2 ? 'The same man is scared for a shorter time each time. Change target.' : S.scared < 3 ? 'Dive low and fast at those with a red mark. Then they shoot at you.' : 'Take the two who shoot at him now. The others can wait.',
          cam: { on: [L.x + 0.5, L.y, L.z + 0.9], offset: [0, 0.9, 0], look: () => [e.x, e.y + 1.4, e.z], shake: 0.012, fov: 0.7 },
        });
      }
      if (L.z > end[1] - 2.2) break;
    }
    if (!L.alive) return void S.fail('ours', { at: [L.x, L.y, L.z], bang: null, text: 'Your own drone hit Joss.', hint: 'Not that close to Joss. Draw their fire instead.', always: true });
    // clear of the line: now our own can shoot. He goes over the edge
    S.homeward = S.wait = true; // the next part brings new drones, so an empty hand is no loss now
    S.note('joss home');
    S.ours = false;
    S.sq.guard(lo);
    a.stop().go(end[0], end[1], 4).then(() => (L.trench = 1)).go(home[0], home[1], 3);
    S.say('db.run.clear', { now: 1 });
    for (const e of S.foes) if (e.alive) (e.idle = null), (e.torch = false), e.stop().wait(rr(0, 0.8), 'prone').go(e.m.x + rr(-5, 5), e.m.z - 70, 4.6).gone();
    G.obj = [];
    S.marks = [];
    S.say('db.wasjoss', { gap: 0.4 });
    S.say('db.whole');
    yield [S.said, 7];
    if (S.view) S.view.len = 0;
    return 'royken';
  },
};
