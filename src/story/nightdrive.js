// The Night Drive. The night to day eighteen: Bram drives you to the trench without lights, and Nightjar's people are after the truck.
// 1 passengers: two small drones have clamped themselves to it, and you push them off with your own frame. 2 eyes: their picture leaks into
// yours, and gets clearer the nearer you come to the one who sends it. The road and the light are in nightroad.js, those who are after the
// truck in nightfoes.js, the truck, its damage and the bed are those of Last Light (pursuit.js, bed.js). What people say is in lines.js (nd.).
import { clamp } from '../util.js';
import { ours, hurt, lv } from './pursuit.js';
import { road, paint, ROAD, SKYN, NIGHT } from './nightroad.js';
import { Passenger, Divers, Guard, relay, shells } from './nightfoes.js';
import { Feed } from './feed.js';
// Low, Normal, High. at: metres along the road where the part begins, end and sec: where the truck is then
export const NUM = {
  passengers: { at: 6, end: 530, sec: 38, life: [52, 36, 30], every: [6, 4.6, 4], drones: [6, 5, 4] },
  eyes: { at: 556, end: 1010, sec: 36, first: [13, 10, 8.5], every: [9, 6.4, 5.4], hit: [0.2, 0.26, 0.3], seen: [0.9, 0.6, 0.45], drones: [7, 6, 5] },
};
const num = (S, a) => (Array.isArray(a) ? a[lv(S)] : a),
  up = (S) => () => !S.G.ops.launch.ride && !S.G.q.dead && S.G.ops.launch.t > 0.05,
  truck = (S) => ({ u: S.pick, label: 'Your truck', own: true, side: 1, edge: 1 });
function place(S, id) {
  ours(S, NUM[id].at, { track: ROAD, narrow: [[0, 1e9]] });
  S.harm.to(S.m.harm || 0, true);
  S.harm.k = [0, 0.08, 0.16, 0.24][S.harm.n];
  S.harm.lines = ['nd.hit1', 'nd.hit2', 'nd.hit3'];
  if (!S.unpaint) S.unpaint = paint(S);
  S.pd.dirt = [0.05, 0.048, 0.05];
  road(S);
  S.pace = 14;
  S.launch = () => {
    if (S.come) S.come();
    S.bed.next((S.nr = ((S.nr || 0) % 8) + 1));
    return S.bed.launch(() => S.face && S.face());
  };
}
// The next part begins when the next drone gets its picture: see ready() in pursuit.js
function* ready(S, id, who) {
  S.G.left = num(S, NUM[id].drones);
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
  if (!S.G.q.dead && S.G.ops.launch.ride) S.come();
  yield () => !S.come;
}
function drive(S, end, sec) {
  const t0 = S.t;
  S.leg = end;
  S.stage.moves.push(() => {
    if (S.failed || S.leg !== end) return true;
    S.pace = clamp((end - S.pd.at) / Math.max(1.5, sec - (S.t - t0)), 11, 15);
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
    S.bare(true);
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
    S.bare(false);
    // the drone is spent, and the next one gets a load
    if (!S.G.q.dead) S.G.lose('reset');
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
    S.bare(false);
    let R, D;
    yield* ready(S, 'eyes', () => {
      R = S.relay = relay(S, (Math.random() * 3) | 0);
      D = S.divers = new Divers(S, 4);
      D.k = num(S, N.hit);
      S.guard = new Guard(S);
      S.guard.time = num(S, N.seen);
    });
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
// Not made yet: the other way, the last battery, the lights
const WAY = {
  *run(S) {
    S.over = true;
    yield 99;
  },
};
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
      near = clamp(1.12 - d / 165, 0.06, 1),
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
    empty: { text: 'You ran out of drones.', hint: 'Fly slower between the trunks.' },
  },
  start: () => ({ harm: 0 }),
  build(S) {
    S.G.base = { ...this.base };
    S.riders = [];
    S.divers = S.guard = S.relay = null;
    S.leak = 0;
    S.feed = S.feed || new Feed(S);
    S.feed.off();
    S.feed.mix = null;
    S.bare = (on) => ((S.G.m.live = on ? 1e9 : 6), (S.G.m.bare = on));
    S.sky.start(SKYN, NIGHT);
    S.snd.ambience({ birds: 0, wind: 0.4, muffle: 0.1 });
  },
  close(S) {
    if (S.unpaint) S.unpaint();
    if (S.feed) S.feed.off();
    S.G.m.bare = false;
  },
  tick(S, dt) {
    for (const r of S.riders) r.update(dt);
    if (S.divers) S.divers.update(dt);
    if (S.guard) S.guard.update(dt);
    leak(S, dt);
  },
  beats: [
    { id: 'passengers', name: 'the passengers', cp: true, drones: 5, ...PASSENGERS },
    { id: 'eyes', name: 'their eyes', cp: true, drones: 6, ...EYES },
    { id: 'way', name: 'the other way', ...WAY },
  ],
  report: () => ({ text: 'The truck is still on the road.' }),
};
