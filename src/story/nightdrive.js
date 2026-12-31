// The Night Drive. The night to day eighteen: Bram drives you to the trench without lights, and Nightjar's people are after the truck.
// 1 passengers: two small drones have clamped themselves to it, and you push them off with your own frame. 2 eyes: their picture leaks into
// yours, and gets clearer the nearer you come to the one who sends it. 3 way: Nightjar waits in the opening you usually take, so you take the
// other one. 4 home: you land on the truck while it drives. 5 lights: he puts them on, and drives the other way. The road and the light are in nightroad.js, those who are after the
// truck in nightfoes.js, the truck, its damage and the bed are those of Last Light (pursuit.js, bed.js). What people say is in lines.js (nd.).
import { clamp } from '../util.js';
import { ours, hurt, lv } from './pursuit.js';
import { rr, R } from './stage.js';
import { Habit } from './nightjar.js';
import { Pack } from './nightvillage.js';
import { Lines, landing, lamps, rack, stands, block } from './nightend.js';
import { road, paint, light, ROAD, SKYN, NIGHT } from './nightroad.js';
import { Passenger, Divers, Guard, relay, shells } from './nightfoes.js';
import { Feed } from './feed.js';
// Low, Normal, High. at: metres along the road where the part begins, end and sec: where the truck is then
export const NUM = {
  passengers: { at: 6, end: 530, sec: 38, life: [46, 32, 27], every: [6, 4.4, 3.8], hard: [6, 4.4, 3.8], drones: [6, 5, 4] },
  eyes: { at: 556, end: 1010, sec: 36, first: [13, 9, 8], every: [9, 5.45, 4.75], hit: [0.2, 0.34, 0.375], seen: [0.9, 0.6, 0.45], drones: [7, 6, 5] },
  way: { at: 1012, end: 1440, sec: 31, close: [13, 4.2, 3.9], every: [8, 3.7, 3.5], hit: [0.12, 0.36, 0.38], arm: [2.6, 4, 4.4], drones: [7, 6, 5] },
  home: { at: 1446, end: 1758, sec: 37, look: 1600, high: [6.5, 4, 3.7], seen: [1.3, 0.6, 0.5], speed: [3.2, 2, 1.8], hold: [0.1, 0.2, 0.25], drones: [4, 3, 3] },
  lights: { at: 1760, fire: [25, 8.8, 8.2], drones: [4, 3, 3] },
};
const num = (S, a) => (Array.isArray(a) ? a[lv(S)] : a),
  up = (S) => () => !S.G.ops.launch.ride && !S.G.q.dead && S.G.ops.launch.t > 0.05,
  truck = (S) => ({ u: S.pick, label: 'Your truck', own: true, side: 1, edge: 1 });
function place(S, id) {
  S.anew = id; // set up from nothing, from the menu or a checkpoint: no drone came with him from the part before
  ours(S, NUM[id].at, { track: ROAD, narrow: [[0, NUM.home.at]] });
  S.U.ready('truck'); // the relay and the one with rockets come while he flies
  S.harm.to(S.m.harm || 0, true);
  S.harm.k = [0, 0.08, 0.16, 0.24][S.harm.n];
  S.harm.lines = ['nd.hit1', 'nd.hit2', 'nd.hit3'];
  if (!S.unpaint) S.unpaint = paint(S);
  S.pd.dirt = [0.05, 0.048, 0.05];
  road(S);
  S.lamps = lamps(S);
  S.pace = 14;
  S.launch = () => {
    if (S.come) S.come();
    S.bed.next((S.nr = ((S.nr || 0) % 8) + 1));
    return S.bed.launch(() => S.face && S.face());
  };
}
// The next part begins when the next drone gets its picture: see ready() in pursuit.js
// why: he has a drone in the air that cannot do what comes now, and is told why he gets another. Without it he keeps the one he flies: the truck
// drives on from where it is, and there is a little more time
function* ready(S, id, who, why) {
  S.G.left = num(S, NUM[id].drones);
  const his = S.anew !== id; // the part before is over and he may still fly. Otherwise he is about to be handed the right one
  if (his && !why && !S.G.q.dead && !S.G.lost && !S.G.ops.launch.ride) return who(), S.note('keeps his drone');
  S.come = () => {
    S.come = null;
    S.pd.at = NUM[id].at;
    S.pd.sp = S.pace = 14;
    S.pick.y = undefined;
    S.pd.move(0);
    S.G.base.x = S.pick.x;
    S.G.base.z = S.pick.z;
    who();
  };
  if (his && !S.G.q.dead && S.G.ops.launch.ride) S.come();
  else if (his && !S.G.q.dead) {
    S.hint(why, 7); // at once: a wait here is a drone that can crash, and be counted
    S.mute = true; // nobody says it as if he had asked for it
    S.G.lose('reset', null, 'taken');
    yield 0.1;
    S.mute = false;
  }
  yield () => !S.come;
}
function drive(S, end, sec, slow = 11) {
  const t0 = S.t;
  S.leg = end;
  S.stage.moves.push(() => {
    if (S.failed || S.leg !== end) return true;
    S.pace = clamp((end - S.pd.at) / Math.max(1.5, sec - (S.t - t0)), slow, 15);
    return false;
  });
}
const settle = (S) => {
  S.m.harm = S.harm.n;
  S.harm.k = [0, 0.08, 0.16, 0.24][S.harm.n];
  S.goal('');
};
const by = (why, S) => ({ v: S.pick, why });

const PASSENGERS = {
  set(S) {
    place(S, 'passengers');
    S.riders = [];
  },
  *run(S) {
    const N = NUM.passengers;
    S.G.left = num(S, N.drones);
    S.plain(true);
    S.riders = [new Passenger(S, [1, 0]), new Passenger(S, [2, 3])];
    S.face = null;
    if (!S.tries) S.place('The Night Drive', 'The night to day eighteen. South of the river.');
    S.say('nd.dark', { now: 1 });
    drive(S, N.end, N.sec);
    yield [up(S), 6];
    S.say('nd.two', { old: 6 });
    S.goal('Push the two drones off the truck');
    S.hint('This drone carries no load. Touch them gently, at the speed of the truck.', 7);
    S.mark(...S.riders.map((r, i) => () => r.on && { u: r.u, up: 0.5, label: '', side: i, kind: 'goal' }), truck(S));
    const on = () => S.riders.some((r) => r.on);
    for (const r of S.riders) r.hard = num(S, N.hard);
    for (const r of S.riders) r.jumped = () => S.aside('nd.moved', 3);
    S.go(shells(S, num(S, N.every), num(S, N.life), { on }));
    const t0 = S.t;
    S.stage.moves.push((dt) => {
      if (!on() || S.failed) return true;
      if (S.t - t0 > 5) hurt(S, dt / (num(S, N.life) - 5), by('shells', S));
      return false;
    });
    yield () => S.riders.filter((r) => r.on).length < 2;
    S.say('nd.off1', { old: 3 });
    yield () => !on();
    S.say('nd.off2', { now: 1 });
    S.mark(truck(S));
    settle(S);
    yield S.said;
    yield 0.6;
    S.plain(false);
    return 'eyes';
  },
};
const EYES = {
  set(S) {
    place(S, 'eyes');
  },
  *run(S) {
    const N = NUM.eyes,
      G = S.G;
    S.plain(false);
    let R, D;
    yield* ready(S, 'eyes', () => {
      R = S.relay = relay(S, (Math.random() * 3) | 0);
      D = S.divers = new Divers(S, 4);
      D.k = num(S, N.hit);
      S.guard = new Guard(S);
      S.guard.time = num(S, N.seen);
    }, 'That one carries no load. Bram takes it in and sends one that does.');
    S.face = () => ({ x: S.pick.x - 60, z: S.pick.z - 30 });
    drive(S, N.end, N.sec);
    S.say('nd.leak', { now: 1 });
    S.goal('Find who sends the picture');
    S.mark(truck(S));
    S.leak = 1;
    yield [up(S), 5];
    S.say('nd.near', { old: 6 });
    S.go(dives(S, D, num(S, N.first), num(S, N.every)));
    yield () => !R.v.alive;
    S.leak = 0;
    R.v.old = true;
    S.note('relay hit');
    S.fires.push([R.x, S.stage.h(R.x, R.z) + 1, R.z, 0.8]);
    S.goal('');
    S.mark();
    yield 0.5;
    D.fall();
    S.say('nd.fell', { now: 1 });
    yield 1.1;
    // one of them comes down on the cab. Whatever he did, this happens
    if (S.harm.n < 1) S.harm.to(1);
    S.snd.clank(S.pick.x, S.pick.y + 1.5, S.pick.z, 1.2);
    G.fx.emit(S.pick.x, S.pick.y + 2, S.pick.z, 0, 1, 0, 0.2, 0.9, 0.3, [6, 5, 3], [3, 1, 0.4], 1, { add: 1, fade: 0, wind: 0 });
    S.jolt = 2.4;
    S.swerve = 1.1;
    yield 0.7;
    S.swerve = 0;
    S.say('nd.fine');
    settle(S);
    yield S.said;
    yield 0.8;
    return 'way';
  },
};
function* dives(S, D, first, every) {
  yield first;
  while (!S.failed && S.leak) {
    D.send();
    if (D.up.length < 3) D.l.push(...new Divers(S, 1).l); // more come as long as somebody shows them the way
    yield every;
  }
}
// 3. The village. Two hunt him, and Nightjar waits where he usually goes
const WAY = {
  set(S) {
    place(S, 'way');
  },
  *run(S) {
    const N = NUM.way;
    let K;
    S.plain(false);
    yield* ready(S, 'way', () => {
      K = S.pack = new Pack(S, { close: num(S, N.close), every: num(S, N.every), hit: num(S, N.hit), arm: num(S, N.arm) });
    }, 'Bram takes that one in before the village. You get one with a full battery.');
    S.face = null;
    S.ahead = true;
    drive(S, N.end, N.sec);
    S.say('nd.three', { now: 1 });
    S.goal('Make them hit the walls');
    const g = (q) => () => {
      const n = K.sees;
      if (!n || !K.up.length) return null;
      const p = n.c.gap(q);
      return { x: p[0], y: p[1], z: p[2], label: '', kind: 'place', side: q < 0 ? 1 : 0 };
    };
    S.mark(g(1), g(-1), truck(S));
    yield [up(S), 6];
    S.say(K.side > 0 ? 'nd.left' : 'nd.right', { old: 6 });
    S.hint('One waits in the opening you usually take. Use the other one, and the one behind you hits the wall.', 7);
    K.took = (by) => S.aside(by === 'nightjar' ? 'nd.knew' : 'nd.slow', 4);
    K.over = () => S.aside('nd.beside', 8);
    K.hitwall = (n) => n < 2 && S.say('nd.wall', { now: 1 });
    S.go(late(S, N.end, 'village', () => K.up.length));
    yield () => !K.up.length;
    S.goal('');
    S.mark(truck(S));
    S.say('nd.both', { now: 1 });
    // It happened behind him. The next drone is made ready, and in the meantime he sees it: the wall, and what is left of the one that flew into it
    if (!S.G.q.dead && !S.G.lost) {
      S.mute = S.wait = true;
      S.G.lose('reset', null, 'taken');
      const [x, y, z] = K.fell,
        c = K.fellBy;
      // his picture is snow for a second. Then the rest of it goes, and it burns by the wall
      S.fires.push([x, S.stage.h(x, z), z, 0.8]);
      S.go(
        (function* () {
          yield 1.15;
          S.G.fx.blast(x, y, z, 1.2, { metal: 1 });
          S.stage.fireball(x, y, z, 1.1);
        })(),
      );
      yield S.shot({ len: 2.8, min: 1.2, fov: 0.62, from: (t) => [x + c[0] * (11 - t * 0.4), y + 2.6, z + c[1] * (11 - t * 0.4)], to: [x, y, z], shake: 0.12 });
      S.mute = S.wait = false;
    }
    yield 1.4;
    K.end = 1e-6;
    S.note('nightjar shows itself');
    settle(S);
    yield 2.2;
    S.say('nd.leaves');
    yield () => K.gone;
    yield S.said;
    S.ahead = false;
    return 'home';
  },
};
// the truck has come to where the part ends, and it is not done
function* late(S, end, why, on) {
  yield () => S.pd.at > end - 4 || !on();
  if (on() && !S.failed) hurt(S, 1, by(why, S));
}
// 4. The batteries are nearly gone. He looks ahead: a truck with a gun and its ammunition stands at the crossroads. The old battery goes into that, and
// it is heard. Then he lands the last one on the truck while it drives
const HOME = {
  set(S) {
    place(S, 'home');
  },
  *run(S) {
    const N = NUM.home;
    let L;
    S.plain(false);
    let B = null;
    yield* ready(S, 'home', () => {
      B = S.block = block(S, N.look);
      S.lines = new Lines(S, [[N.look - 25, 62], [N.look + 60, -58]], num(S, N.high));
      S.lines.time = num(S, N.seen);
      L = landing(S, { speed: num(S, N.speed), hold: num(S, N.hold) });
    });
    S.home = false;
    S.ahead = true;
    drive(S, N.end, N.sec, 8);
    const [x, z] = S.way.at(N.look),
      y = S.stage.h(x, z);
    S.say('nd.look', { now: 1 });
    S.goal('Look at the crossroads');
    void y;
    const seen = () => !S.G.q.dead && Math.hypot(S.G.q.p[0] - B.x, S.G.q.p[2] - B.z) < 75;
    let told = false;
    S.mark(() => ({ x: B.x, y: B.y + 1.6, z: B.z, label: told ? 'Gun truck' : 'Crossroads', kind: told ? 'goal' : 'place' }), truck(S));
    S.go(
      (function* () {
        yield () => !B.v.alive || (!S.G.ops.launch.ride && seen());
        if (B.v.alive) (told = true), S.goal('It is not empty. Hit the gun truck');
      })(),
    );
    S.go(late(S, N.end, 'late', () => !L.ok));
    const q = S.G.q;
    yield () => !B.v.alive;
    S.note('gun truck hit');
    S.goal('');
    S.marks = [];
    S.plain(true); // the last one carries nothing. It is to come home
    // the boxes of rounds go after it, one by one, and he sees it from the field before he gets the next drone
    S.wait = true;
    yield 0.5;
    S.go(
      (function* () {
        yield 0.35;
        B.burst();
      })(),
    );
    yield S.shot({ len: 2.8, min: 1.4, fov: 0.6, shake: 0.2, from: (t) => [B.x - 15 + t * 0.3, B.y + 3.4, B.z - 11], to: [B.x, B.y + 2.6, B.z] });
    S.wait = false;
    S.home = true;
    // the one he flies first has the rest of an old battery. What he says about the last one is said when it is the last one
    const last = () => S.say('nd.clear', { now: 1 });
    if (S.G.left > 1) {
      S.say('db.good', { now: 1 });
      S.go(
        (function* () {
          yield () => L.ok || S.failed || (S.G.left <= 0 && !q.dead && !S.G.ops.launch.ride);
          if (!L.ok && !S.failed) last();
        })(),
      );
    } else last();
    S.goal('Land on the truck');
    S.hint('Come from behind, at its speed. The green lamp is on the board.', 7);
    S.mark(() => {
      const c = S.bed.at(0, 1.8, -1.6);
      return { x: c[0], y: c[1], z: c[2], label: 'Land here', kind: 'place' };
    });
    yield () => L.ok;
    S.goal('');
    S.mark();
    S.lines.off = true;
    S.say('nd.landed', { now: 1 });
    S.note('saved');
    yield S.said;
    yield 0.8;
    L.gone = true;
    S.ahead = false;
    return 'lights';
  },
};
// 5. He lets you off at the trench, puts the lights on and drives the other way. They show you what you have to hit
const BACK = [[96, 518], [136, 556], [190, 592], [240, 612], [283, 626], [288, 640], [281, 651]];
const LIGHTS = {
  set(S) {
    place(S, 'lights');
  },
  *run(S) {
    const N = NUM.lights,
      G = S.G,
      p = S.pick;
    S.mute = S.wait = true;
    if (S.anew !== 'lights' && !G.q.dead) {
      S.hint('That was the last battery on the truck. The next drone starts from the trench.', 8);
      G.lose('reset', null, 'taken');
    }
    S.plain(false);
    S.leg = 0;
    G.left = num(S, N.drones);
    S.harm.safe = true;
    if (S.lines) S.lines = null;
    S.come = null;
    S.bed.me.m.hide = true;
    S.launch = () => ({ x: 74, z: 500, yaw: -2.5, v: 12, h: 5 });
    G.base.x = 74;
    G.base.z = 500;
    const K = (S.rack = rack(S));
    S.pd = S.stage.drive(p, BACK, { sp: 0, want: () => S.pace, acc: 4, bounce: 1 });
    S.pd.floor = (x, z) => G.world.height(x, z);
    S.pace = 0;
    yield 0.5;
    if (!S.tries) {
      const y = p.y;
      S.shot({ len: 7.5, min: 3, fov: 0.5, from: (t) => [82 - t * 0.2, y + 2.6 + t * 0.12, 506], to: () => [p.x, p.y + 1, p.z] });
      yield 0.7;
      S.say('nd.off', { now: 1 });
      yield 2.4;
      S.lamps.on = true;
      S.snd.clank(p.x, p.y + 1, p.z, 0.5);
      yield 0.8;
      S.say('nd.think');
      S.pace = 14;
      yield () => !S.view;
    } else {
      S.lamps.on = true;
      S.pace = 14;
    }
    S.mute = S.wait = false;
    S.goal('Hit what he lights up');
    S.mark();
    const T = num(S, N.fire);
    // everything they have goes for the lights. It is what he wants
    S.go(fire(S, K), true);
    S.stage.moves.push(() => {
      S.pace = clamp((S.pd.len - S.pd.at) * 0.9, 0, 14);
      if (S.failed || !K.v.alive) return true;
      // counted from when his lamps find it, so that it is the same for one who saw the little film and one who flew on
      const t = K.lit ? S.t - K.litAt : 0;
      K.up((t - T + 9) / 7);
      if (t > T - 7 && t > 1.6 && !K.told) (K.told = 1), S.say('nd.raise', { now: 1 });
      if (t > T) {
        for (let i = 0; i < 5; i++) S.stage.flash(K.x + rr(-1, 1), K.y + 3.4, K.z + rr(-1, 1), 1.6);
        S.fail('rack', { at: { x: K.x, y: K.y + 2, z: K.z } });
        return true;
      }
      return false;
    });
    S.go(lit(S, K));
    yield () => !K.v.alive;
    K.v.old = true;
    S.goal('');
    S.note('rack hit');
    K.goes();
    S.wait = S.hush = true;
    S.quiet = true;
    yield [() => S.pd.at > S.pd.len - 0.6, 12];
    yield () => !G.ops.tv.busy || G.q.dead;
    yield 1.6;
    if (!G.q.dead) {
      S.hint('It is hit. You can put the sticks down.', 4);
      (S.mute = true), G.lose('reset', null, 'taken');
    }
    // It stands there, and the camera does not move. That is all that is seen
    stands(S);
    const y = p.y,
      a = Math.sin(p.yaw),
      b = Math.cos(p.yaw),
      at = (l, h, f) => [p.x + b * l + a * f, y + h, p.z - a * l + b * f],
      eye = at(9.5, 5.2, -25.5),
      to = at(0.5, 1.7, 9);
    S.shot({ len: 40, min: 30, fov: 0.4, from: () => eye, to: () => to });
    yield 3.4;
    S.say(S.mem.alive('lo', 'nightdrive') ? 'll.eaten' : 'nd.tully');
    yield S.said;
    yield 3;
    S.lamps.on = false;
    S.note('dark');
    yield 2;
    S.over = true;
    yield 99;
  },
};
// his lamps reach it: glass and metal answer, and from then on you know where it is
function* lit(S, K) {
  yield () => {
    const p = S.pick,
      x = K.x - p.x,
      z = K.z - p.z,
      d = Math.hypot(x, z);
    return d < 105 && (x * Math.sin(p.yaw) + z * Math.cos(p.yaw)) / d > 0.8;
  };
  K.lit = true;
  K.litAt = S.t;
  S.note('lit');
  S.stage.moves.push(() => {
    if (!K.v.alive) return true;
    const k = 0.7 + 0.3 * Math.sin(S.t * 23);
    for (const l of [-0.8, 0.8]) {
      const c = Math.cos(K.v.yaw),
        s = Math.sin(K.v.yaw);
      for (const f of [3.4, -3.4]) S.sky.glow.add(K.x + c * l + s * f, K.y + 1.1, K.z - s * l + c * f, 0.3, [4 * k, 3.4 * k, 2.2 * k], 0.08);
    }
    S.sky.glow.add(K.x, K.y + 3, K.z, 7, [0.16, 0.13, 0.08], 0.1);
    return false;
  });
  S.say('nd.there', { now: 1 });
  S.mark({ u: K.v, label: '', kind: 'goal' });
}
function* fire(S, K) {
  yield 5;
  while (!S.quiet && !S.failed) {
    const p = S.pick;
    for (let i = 0; i < 7; i++) {
      const a = i % 2 ? [K.x + 46, K.z + 20] : [K.x - 60, K.z + 34];
      S.stage.shot(a[0], S.stage.h(...a) + 1.2, a[1], p.x + rr(-2.5, 2.5), p.y + rr(0.2, 2), p.z + rr(-2.5, 2.5), 0);
      S.stage.flash(a[0], S.stage.h(...a) + 1.2, a[1], 0.4);
      yield 0.09;
    }
    if (R() < 0.4) {
      const x = p.x + rr(-14, 14),
        z = p.z + rr(-14, 14);
      if (Math.hypot(x - p.x, z - p.z) > 6) S.G.fx.blast(x, S.stage.h(x, z) + 0.3, z, 0.6);
    }
    yield rr(0.4, 1.2);
  }
}
// Their picture over his own. The nearer he is to the one who sends it, and the straighter he flies at it, the more he sees
function leak(S, dt) {
  const F = S.feed,
    q = S.G.q,
    R = S.relay;
  if (!S.leak || S.failed || !R || !R.v.alive) {
    if (F.mix) F.mix.to = 0;
  } else {
    const x = R.x - q.p[0],
      z = R.z - q.p[2],
      d = Math.hypot(x, z) || 1,
      f = q.rotate(0, 0, -1, []),
      on = (x * f[0] + z * f[2]) / d / (Math.hypot(f[0], f[2]) || 1),
      // far away it is mostly static, but not only: a fifth of it is there when he flies straight at it
      near = clamp(Math.max(1.12 - d / 165, 0.2 + (237 - d) * 0.0012), 0.14, 1),
      dir = 0.35 + 0.65 * clamp((on - 0.3) / 0.62, 0, 1);
    F.mix = F.mix || { a: 0, gone: 1 };
    F.mix.to = 0.12 + 0.24 * near * dir;
    F.mix.gone += (1 - near * dir - F.mix.gone) * Math.min(1, dt * 5);
    S.clear = near * dir;
    const p = S.pick,
      a = S.t * 0.35;
    F.aim([p.x + Math.cos(a) * 13, p.y + 21, p.z + Math.sin(a) * 13], [p.x, p.y + 1, p.z], 38);
  }
  if (F.mix) {
    F.mix.a += ((S.G.q.dead ? 0 : F.mix.to) - F.mix.a) * Math.min(1, dt * 4);
    if (F.mix.to === 0 && F.mix.a < 0.01) (F.mix = null), F.off();
  }
}
export const NIGHTDRIVE = {
  id: 'nightdrive',
  name: 'The Night Drive',
  line: 'No lights, and somebody follows the sound.',
  brief: 'The night to day eighteen. The last batteries have to be in the trench before it gets light, and Bram knows a road that is not on the map. He drives it without lights. You sit in the back.',
  base: { x: 534, z: 1150, yaw: -1.57 },
  range: 90,
  hit: 0.8,
  grain: 0.6,
  tilt: 20,
  empty: 'any.empty',
  live: 6,
  brisk: true,
  fails: {
    own: { text: 'You hit your own truck.', hint: 'It has the green mark. Match its speed before you come close.', say: 'll.again.own' },
    shells: { text: 'The shells found the truck.', hint: 'Fly beside the truck first. Then push from the side, or down from above.', say: 'nd.again.push' },
    eyes: { text: 'Their drones took the truck.', hint: 'Turn until their picture is clear, and fly that way. Through the bank, never over it.', say: 'nd.again.eyes' },
    village: { text: 'They caught the truck in the village.', hint: 'It waits where you went last time. Take the other opening.', say: 'nd.again.way' },
    late: { text: 'The truck came to the trench without its last battery.', hint: 'Come from behind and match its speed first. Then go down.', say: 'nd.again.land' },
    rack: { text: 'The rockets hit the trench.', hint: 'It stands under a roof. Go in from the front or from behind.', say: 'nd.again.rack' },
    empty: { text: 'You ran out of drones.', hint: 'Fly slower where it is narrow.' },
  },
  // the last battery is one drone only: it has its own words
  noDrones: (S) => (S.beat.id === 'home' ? { text: 'That was the last battery.', hint: 'Stay low to the crossroads. Then come from behind, at the speed of the truck.', say: 'nd.again.land' } : {}),
  start: () => ({ harm: 0 }),
  build(S) {
    S.G.base = { ...this.base };
    S.riders = [];
    S.divers = S.guard = S.relay = S.pack = S.lines = S.block = null;
    S.ahead = S.home = S.quiet = S.hush = false;
    S.habit = new Habit(S);
    S.leak = 0;
    S.feed = S.feed || new Feed(S);
    S.feed.off();
    S.feed.mix = null;
    S.G.m.hushed = true; // nothing about the load in the middle of the picture
    S.front = null;
    S.unlight = light(S);
    S.plain = (on) => ((S.G.m.live = on ? 1e9 : 6), (S.G.m.bare = on));
    S.sky.start(SKYN, NIGHT);
    S.snd.ambience({ birds: 0, wind: 0.4, muffle: 0.1 });
  },
  close(S) {
    if (S.unpaint) S.unpaint();
    if (S.feed) S.feed.off();
    if (S.unlight) S.unlight();
    S.G.m.bare = S.G.m.hushed = false;
  },
  tick(S, dt) {
    S.pick.vel = S.bed.speed();
    for (const r of S.riders) r.update(dt);
    if (S.divers) S.divers.update(dt);
    if (S.guard && S.leak) S.guard.update(dt);
    if (S.pack) S.pack.update(dt);
    if (S.lines) S.lines.update(dt);
    if (S.beat.id === 'passengers' || S.beat.id === 'eyes') S.habit.update(dt);
    leak(S, dt);
  },
  beats: [
    { id: 'passengers', name: 'the passengers', cp: true, drones: 5, ...PASSENGERS },
    { id: 'eyes', name: 'their eyes', cp: true, drones: 6, ...EYES },
    { id: 'way', name: 'the other way', cp: true, drones: 6, ...WAY },
    { id: 'home', name: 'the last battery', cp: true, drones: 2, ...HOME },
    { id: 'lights', name: 'the lights', cp: true, drones: 3, ...LIGHTS },
  ],
  report: () => ({ text: 'The batteries are in the trench.' }),
};
