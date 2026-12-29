// The Long Wire. Day thirteen, two o'clock. A jammer has taken every radio and every drone. Bram has one that is steered through a glass fiber.
// 1 blind: an ordinary drone, and a truck that has to be hit on the line and the speed one has left. 2 wire: the first flight on the fiber, to the generator that
// holds the gate. 3 inside: into the house and up to the small jammer. 4 shrike: a rival who cuts fibers. 5 big: the jammer in the trees. Then it is quiet.
// The fiber is in fibre.js, the place in wiresite.js, the numbers and the clips in wireplan.js, the rival in shrike.js, what is said in lines.js (lw.).
// While the big jammer is on the air only Bram is heard: he sits beside the pilot. Everybody else is on the radio.
import { site, PATH } from './wiresite.js';
import { jammer, generator, Leaf, mast, flight, Hum } from './wirekit.js';
import { NUM, CLIPS, at, FIRST, FAR, EDGE, YARD, GLADE, GEN, BARN, FENCE, HOUSE, WAY, BIG, rack } from './wireplan.js';
import { Shrike } from './shrike.js';
import { FIBRE } from '../fibre.js';
const DAY = { top: [0.045, 0.13, 0.35], hor: [0.43, 0.5, 0.56], air: [0.34, 0.41, 0.48], sun: [1, 0.92, 0.78], sky: [0.76, 0.86, 1], i: 5.2, h: 1.35, fog: 0.0006, cov: 0, cum: 0.5, wisp: 0.7, cl: [0.75, 0.42], az: 2.2, el: 0.66, wind: 2, turb: 0.35, exp: 1.3, sat: 1.05 },
  LIGHT = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: DAY.air, d: DAY.fog, mist: 0, exp: DAY.exp, murk: 1e9, wind: DAY.wind, turb: DAY.turb };
const ORDER = ['blind', 'wire', 'inside', 'shrike', 'big', 'silence'],
  after = (id, than) => ORDER.indexOf(id) > ORDER.indexOf(than);
const up = (S, x, z, h) => [x, S.G.world.height(x, z) + h, z];
// where the reel stands: on the ground a step behind the drone
const reel = (S, p) => up(S, p.x + 0.5, p.z + 1.6, 0.1);
// hangs in front of the one who holds the box, nearly still
const box = (S, p) => ({ exact: 1, x: p.x, y: S.G.world.height(p.x, p.z) + 1.6, z: p.z, yaw: p.yaw, v: 3 });
// Somebody who walks to and fro and looks where he walks. A drone in front of him he points at first, and only then he fires: there is time to get behind something.
// Behind his back he only notices one that is very close.
function guard(S, a, b, { wait = 2.5, lag = 0 } = {}) {
  const m = S.stage.man(a[0], a[1], { yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }),
    N = NUM.men,
    M = m.m;
  let to = b,
    t = lag,
    look = 0,
    see = false,
    sure = 0,
    angry = 0;
  m.idle = (dt, drone) => {
    if (m.T.down > 0) return void ((m.T.down -= dt), (M.pose = M.s = 'prone'));
    if ((look -= dt) < 0) {
      look = 0.15;
      const dx = drone.p[0] - M.x,
        dz = drone.p[2] - M.z,
        d = Math.hypot(dx, drone.p[1] - M.y - 1.5, dz),
        front = (dx * Math.sin(M.yaw) + dz * Math.cos(M.yaw)) / (Math.hypot(dx, dz) || 1);
      see = drone.active && d < (front > N.cone || sure > 0 ? at(S, N.reach) : N.near) && S.G.threats.clear(M.x, M.y + 1.5, M.z);
    }
    sure = see ? sure + dt : Math.max(0, sure - dt * 0.7);
    if (sure > at(S, N.point)) angry = N.angry;
    if ((angry -= dt) > 0 && m.air(dt, drone, at(S, N.reach) * 1.4)) return;
    if (see && drone.active) {
      if (sure - dt <= 0 && !M.told) (M.told = 1), S.G.threats.spotted(M, M.x, M.y + 1.5, M.z);
      M.yaw = Math.atan2(drone.p[0] - M.x, drone.p[2] - M.z);
      M.pose = M.s = 'point';
      return;
    }
    if (!sure) M.told = 0;
    if ((t -= dt) > 0) return void (M.pose = M.s = 'idle');
    if (m.walk(to[0], to[1], N.pace, dt, 'walk')) (to = to === a ? b : a), (t = wait);
  };
  m.away = () => (to[0] - M.x) * (WAY[0].x - M.x) < 0 || Math.abs(M.x - WAY[0].x) > 15; // for the test: he has walked past
  return m;
}
// The big one switches on: from here on nothing that needs a radio works
function reign(S, on) {
  S.jam = on;
  S.hum.set(on ? 1 : 0);
}
// this part is flown on the fiber, from here
function wired(S, p) {
  S.from1 = p;
  S.launch = () => box(S, p);
}
const lose = (S, extra) => {
  S.onLost = (L) => {
    if (S.failed || S.done) return;
    const k = S.G.fibre.what;
    if (S.G.link.goneBy === 'fibre' && S.G.link.felled && k === 'broke') S.say(['lw.broke.1', 'lw.broke.2'][S.broke++ % 2], { old: 4 });
    else if (S.G.link.goneBy === 'cut' && S.G.link.felled) S.say('lw.cut', { old: 4 });
    extra && extra(L);
  };
};
const bearing = (S, u, label) => () => u.alive && { u, label, up: 3.4, kind: 'goal' };

export const WIRE = {
  id: 'wire',
  name: 'The Long Wire',
  line: 'Every drone fell out of the sky. This one is on a wire.',
  brief:
    "Day thirteen, two o'clock. They have switched on a jammer, and every drone we had in the air fell down at the same moment. The first one stands at the edge of the wood, and you can still reach it if you line up before the picture goes. What is behind it needs something else. Bram has a drone that is steered through a glass fiber. Nothing can jam it. The fiber lies the shortest way round everything you fly around, and every corner strains it: one full turn in all, and it breaks. Fly back round a corner and you get it back.",
  base: { x: FAR.x, z: FAR.z, yaw: 0 },
  range: 60,
  grain: 0.7,
  clips: CLIPS,
  info: ' ',
  fails: {
    empty: { text: 'You ran out of drones.', hint: 'Slower. There is time.', say: 'any.empty' },
  },
  noDrones(S) {
    const by = S.G.link.felled && S.G.link.goneBy;
    if (by === 'fibre') return { text: 'The fiber broke, and it was the last one.', hint: 'The straight way through the narrow openings costs the fiber the least.' };
    if (by === 'cut') return { text: 'He cut the last fiber.', hint: 'Turn round when he dives, and meet him before he is there.' };
    if (S.beat.id === 'blind') return { text: 'The jammer took the last drone.', hint: 'Line up while you can still see, and come fast enough to be carried in.' };
    return {};
  },
  report: () => ({ text: 'The air is ours again. It was a wire that did it.' }),
  // The mission says what the next drone is: with a fiber or without
  sortie(G) {
    const S = G.story;
    if (!S) return;
    const p = S.from1;
    G.base = p ? { x: p.x, z: p.z + 1.6, yaw: p.yaw } : { x: FAR.x, z: FAR.z, yaw: 0 };
    G.m.safe = p ? 9 : 25;
    if (p) {
      const y = G.world.height(p.x, p.z) + 1.5;
      G.fibre.lay(reel(S, p), [p.x + 0.2, y - 0.3, p.z + 0.6]);
    } else G.fibre.off();
    S.sentAt = S.t;
  },
  build(S, id) {
    const st = S.stage,
      U = S.U,
      W = S.G.world;
    S.G.fibre.off();
    if (S.rival) S.rival.stop();
    S.rival = null;
    S.done = false;
    S.broke = S.broke || 0;
    S.from1 = null;
    S.G.base = { ...this.base };
    S.sky.start(DAY, LIGHT);
    S.snd.ambience({ birds: id === 'blind' ? 0.3 : 0.12, wind: 0.3, muffle: 0 });
    S.hum = S.hum || new Hum(S.G);
    site(st);
    // the first truck, in the field. When it has been hit it stands there burnt out
    const a = (S.first = U.vehicle('jammer', FIRST.x, FIRST.z, FIRST.yaw, { reach: NUM.blind.reach }));
    a.known = true;
    if (after(id, 'blind')) burnt(S, a);
    // the big one, in the trees behind the house. It is silent until the first is gone
    const b = (S.big = U.vehicle('jammer', BIG.x, BIG.z, 0.15, { reach: 1 }));
    S.mast = mast(st, [BIG.x - 3.4, W.height(BIG.x - 3.4, BIG.z - 1), BIG.z - 1, 0.2]);
    b.name = 'big';
    if (id === 'silence') burnt(S, b);
    // the generator, the gate it holds, and the door of the house
    S.gen = generator(st, [GEN.x, W.height(GEN.x, GEN.z), GEN.z, GEN.yaw]);
    const gy = W.height(FENCE.x, FENCE.z);
    S.gate = new Leaf(st, { x: FENCE.x - FENCE.gap / 2, y: gy + 0.05, z: FENCE.z, w: FENCE.gap, h: 3.2, col: '#5b5f58', shut: !after(id, 'wire'), sec: 1.6 });
    if (!after(id, 'wire')) S.genOn = st.prop({ x: GEN.x, y: W.height(GEN.x, GEN.z) + 1, z: GEN.z, r: 3.4, need: 0.3, name: 'Generator', hit: () => genDown(S) });
    else wreck(S);
    const hy = W.height(HOUSE.x, HOUSE.z),
      D = WAY[2];
    S.door = new Leaf(st, { x: D.x - D.w / 2, y: hy + 0.02, z: D.z + 0.06, w: D.w, h: 2.25, col: '#59664f', rib: '#46503f', sec: 1.1, open: -2.3 });
    if (!after(id, 'inside')) {
      const r = rack();
      S.rack = jammer(st, [r.x, r.y - 0.9, r.z, -1.2]);
      S.rackOn = st.prop({ ...r, r: 3.4, need: 0.3, name: 'Jammer', hit: () => rackDown(S) });
    }
    // everything of ours that flies at the end. Made here, so that it is ready when it is needed
    S.fleet = [0, 1, 2, 3, 4].map((i) => {
      const x = -300 + i * 15,
        z = -778 + ((i * 7) % 3) * 9;
      return flight(st, [x, W.height(x, z) + 0.2, z, 0], i + 1);
    });
    if (after(id, 'blind')) reign(S, id !== 'silence');
    else reign(S, false);
    crew(S, id);
  },
  tick(S, dt) {
    S.hum.update(S.failed || S.over);
    S.gate.update(dt);
    S.door.update(dt);
    if (S.rival) S.rival.update(dt);
    if (S.each && !S.failed) S.each(dt);
  },
  close(S) {
    if (S.rival) S.rival.stop();
    S.hum && S.hum.stop();
    S.G.fibre.off();
    S.G.m.safe = 25;
  },
  // what somebody who skips gets
  skip() {},
  finish(S, D) {
    D.facts.wire = 1;
  },
  beats: [
    {
      id: 'blind',
      name: 'the edge of the wood',
      cp: true,
      drones: 2,
      *run(S) {
        const F = S.first,
          G = S.G;
        G.left = at(S, NUM.blind.drones);
        S.launch = { ...FAR };
        S.snd.music('tense');
        if (!S.tries) S.place('The Long Wire', "Day thirteen, two o'clock. South of the wood.");
        S.goal('Hit the jammer at the edge of the wood');
        // the mark is a part of the picture: when that goes, only the line he has is left
        S.mark(() => F.alive && G.link.v > 0.42 && { u: F, label: 'Jammer', up: 3.4, kind: 'goal' });
        if (!S.tries) S.say('lw.fall'), S.say('lw.where', { old: 12 });
        let n = 0;
        S.onLost = () => F.alive && S.say(['lw.miss.1', 'lw.miss.2'][n++ % 2], { old: 4 });
        let told = 0;
        S.each = () => {
          if (told < 2 && !G.q.dead && F.alive && G.link.jam > 88 && S.heard !== G.sent) (S.heard = G.sent), told++, S.say('lw.hold', { now: 1 });
        };
        yield () => !F.alive;
        S.each = null;
        S.onLost = null;
        S.wait = true;
        S.goal('');
        S.marks = [];
        S.snd.music('off');
        yield 1.5;
        // and in the middle of her sentence the big one comes on
        S.say('lw.hit', { now: 1 });
        yield [S.said, 9];
        reign(S, true);
        S.G.snd.burst && S.G.snd.burst(0, 0.5, 2600, 0.5, 1.2, 'bandpass');
        yield 1.4;
        return 'wire';
      },
    },
    {
      id: 'wire',
      name: 'the reel',
      cp: true,
      drones: 2,
      *run(S) {
        const G = S.G;
        S.wait = false;
        G.left = at(S, NUM.wire.drones);
        wired(S, EDGE);
        reign(S, true);
        S.snd.music('low');
        S.goal('Hit the generator behind the barn');
        S.mark(() => S.genOn && S.genOn.live && { ...WAY[0], y: G.world.height(WAY[0].x, WAY[0].z) + WAY[0].y, label: 'Window', kind: 'gap', main: G.q.p[2] > WAY[0].z, side: G.q.p[2] < WAY[0].z ? 1 : 0, gone: 0 }, () => S.genOn && S.genOn.live && { x: GEN.x, y: G.world.height(GEN.x, GEN.z) + 1.2, z: GEN.z, label: 'Generator', kind: 'goal' });
        lose(S);
        if (!S.tries) {
          S.say('lw.dead');
          S.say('lw.glass', { old: 14 });
          S.say('lw.rule', { old: 20 });
        }
        S.go(teach(S));
        yield () => !G.q.dead && !G.lost && G.fibre.on && G.q.p[2] < PATH[1][1] + 6;
        if (!S.tries) S.say('lw.patrol', { old: 4 });
        yield () => G.q.p[2] < -880 && !G.q.dead;
        if (!S.tries) S.say('lw.gen', { old: 5 });
        yield () => !S.genOn.live;
        S.note('generator');
        S.done = true;
        S.marks = [];
        S.goal('');
        yield 1.2;
        S.say('lw.open', { now: 1 });
        yield 1.6;
        return 'inside';
      },
    },
    {
      id: 'inside',
      name: 'the gate',
      cp: true,
      drones: 2,
      *run(S) {
        const G = S.G,
          D = WAY[2];
        S.done = false;
        G.left = at(S, NUM.inside.drones);
        wired(S, YARD);
        S.snd.music('tense');
        S.goal('Hit the jammer upstairs');
        const p = rack(),
          inside = () => !G.q.dead && G.q.p[2] < D.z - 0.4 && Math.abs(G.q.p[0] - HOUSE.x) < HOUSE.w / 2;
        S.mark(() => S.rackOn.live && !inside() && { x: D.x, y: G.world.height(D.x, D.z) + D.y, z: D.z, label: S.door.to ? 'Door, shut' : 'Door', kind: 'gap' }, () => S.rackOn.live && { ...p, label: 'Jammer', kind: 'goal' });
        lose(S);
        if (!S.tries) S.say('lw.in', { old: 6 });
        // They shut the door behind them, and somebody always comes out again. It never shuts on the fiber
        let t = 0,
          sent = -1,
          said = 0;
        S.each = (dt) => {
          if (sent !== G.sent) (sent = G.sent), (t = at(S, NUM.door.first)), S.door.set(0);
          if (G.q.dead || inside()) return void S.door.set(0);
          if ((t -= dt) > 0) return;
          const shut = !S.door.to;
          S.door.set(shut ? 1 : 0);
          t = shut ? NUM.door.shut : NUM.door.open;
          if (shut) S.G.snd.tick && S.G.snd.tick(140, 0.12, 0, 0.2);
          if (shut && !said++) S.say('lw.door', { old: 3 });
        };
        S.go(teach(S));
        yield () => !S.rackOn.live;
        // the picture of it is taken in the room. From outside there is only a wall
        if (G.lost && G.lost.at) G.lost.at.set(p.x - 3.6, p.y + 1, p.z - 2.5);
        S.note('jammer upstairs');
        S.done = true;
        S.each = null;
        S.marks = [];
        S.goal('');
        yield 1.4;
        S.say('lw.small', { now: 1 });
        yield 2.6;
        return 'shrike';
      },
    },
    {
      id: 'shrike',
      name: 'the red light',
      cp: true,
      drones: 2,
      *run(S) {
        const G = S.G,
          R = (S.rival = new Shrike(S)),
          need = at(S, NUM.shrike.downs);
        S.done = false;
        G.left = at(S, NUM.shrike.drones);
        wired(S, GLADE);
        S.snd.music('low');
        S.goal('Take down the drone that hunts the fiber');
        G.obj.push(['His drones', () => R.down + ' of ' + need + ' down'], ['He is', () => (!R.h ? 'not here yet' : R.mode === 'you' ? 'after you' : R.dive ? `going for the fiber, ${Math.round(R.left)} m` : 'waiting')]);
        S.mark(() => R.h && { x: R.p[0], y: R.p[1], z: R.p[2], label: R.dive ? 'Going for the fiber' : R.mode === 'you' ? 'After you' : 'Red light', kind: R.dive || R.mode === 'you' ? 'threat' : 'goal' });
        let n = 0;
        R.told = () => S.say(['lw.dive.1', 'lw.dive.2'][n++ % 2], { now: 1 });
        R.took = () => !S.led && ((S.led = 1), S.say('lw.lead', { now: 1 }));
        lose(S);
        yield () => G.fibre.on && G.flown > 1.5;
        for (let i = 0; i < need; i++) {
          if (i) yield 3;
          yield () => !G.q.dead && !G.lost;
          R.send();
          if (i) S.say('lw.second', { now: 1 });
          else if (!S.tries) S.say('lw.red', { old: 4 }), S.say('lw.shrike', { old: 9 });
          S.snd.music('rise');
          yield () => R.down > i;
        }
        S.done = true;
        S.marks = [];
        S.goal('');
        S.snd.music('low');
        yield 1.6;
        S.say('lw.out', { now: 1 });
        yield 2.4;
        return 'big';
      },
    },
    {
      id: 'big',
      name: 'the trees',
      cp: true,
      drones: 2,
      *run(S) {
        const G = S.G,
          B = S.big;
        if (S.rival) S.rival.stop();
        S.rival = null;
        S.done = false;
        G.left = at(S, NUM.big.drones);
        wired(S, GLADE);
        S.snd.music('pulse');
        S.goal('Hit the big jammer');
        S.mark(bearing(S, B, 'The big jammer'));
        lose(S);
        if (!S.tries) S.say('lw.big', { old: 6 });
        S.go(teach(S));
        yield () => !B.alive;
        S.done = true;
        S.marks = [];
        S.goal('');
        S.wait = true;
        return 'silence';
      },
    },
    {
      id: 'silence',
      name: 'the silence',
      still: true,
      *run(S) {
        yield* silence(S);
      },
    },
  ],
};
// the creak, explained the first time it matters
function* teach(S) {
  yield () => S.G.fibre.on && S.G.fibre.gone < 0 && S.G.fibre.strain > FIBRE.creak + 0.12;
  if (!S.m.creak) (S.m.creak = 1), S.say('lw.creak', { now: 1 });
}
function crew(S, id) {
  const wood = BARN.z + 17;
  S.men = [];
  if (id === 'wire') S.men.push(guard(S, [-287, wood], [-251, wood + 1], { lag: 6 }), guard(S, [-288.5, wood + 1.2], [-252.5, wood + 2.2], { lag: 6.4 }));
  if (id === 'inside') S.men.push(guard(S, [-276, -929], [-256, -930], { wait: 3 }));
  if (id === 'big') S.men.push(guard(S, [BIG.x - 9, BIG.z + 9], [BIG.x + 11, BIG.z + 8]), guard(S, [BIG.x + 6, BIG.z - 5], [BIG.x + 5, BIG.z + 5], { wait: 4 }));
}
// somebody hit it before this part began
function burnt(S, v) {
  v.alive = false;
  v.still = 0;
  v.known = false;
  v.o.traverse((o) => o.isMesh && (o.material = S.stage.burnt));
}
function wreck(S) {
  S.gen.material = S.stage.burnt;
  S.gate.set(0);
}
function genDown(S) {
  const y = S.G.world.height(GEN.x, GEN.z);
  S.G.fx.blast(GEN.x, y + 0.8, GEN.z, 0.8, { metal: 1 });
  S.stage.burn(GEN.x, GEN.z, 0.7, y + 0.9, 60, 7);
  wreck(S);
}
function rackDown(S) {
  const p = rack();
  S.rack.material = S.stage.burnt;
  S.rack.rotation.x = -0.22; // it leans on the wall
  S.stage.drop(...S.rack.cols);
  S.G.fx.blast(p.x, p.y, p.z, 0.6, { metal: 1 });
}
// The mast falls, the hum stops in the middle of itself, and for a while there is nothing. Then one voice, then all of them, and then everything that can fly
function* silence(S) {
  const G = S.G,
    st = S.stage,
    y = (x, z) => G.world.height(x, z);
  S.wait = true;
  S.marks = [];
  S.goal('');
  S.snd.music('off');
  let a = 0;
  st.moves.push((dt) => {
    a = Math.min(1.5, a + dt * (0.12 + a * 1.5));
    S.mast.rotation.z = a;
    if (a >= 1.5) st.dust(BIG.x - 9, BIG.z - 1, 14, 1.2);
    return a >= 1.5;
  });
  yield 1.1;
  reign(S, false);
  S.hush = true;
  yield 1.4;
  S.shot({ len: 7, min: 3, fov: 0.62, from: (t) => [-262.4, y(-262, -1014) + 2.1 + t * 0.1, -1013 + t * 0.25], to: () => [BIG.x - 1.4, y(BIG.x, BIG.z) + 3.2, BIG.z] });
  S.say('lw.listen', { gap: 1.8 });
  S.say('lw.any', { gap: 0.5 });
  S.say('lw.back', { gap: 0.4 });
  yield S.said;
  S.view = null;
  S.snd.music('dawn');
  // the field where they fell. Now they stand there again, and go up
  const X = -270,
    Z = -752,
    g = y(X, Z);
  for (const f of S.fleet) f.visible = true;
  S.shot({ len: 15, min: 6, fov: 0.6, from: (t) => [X + 4 + t * 0.3, g + 1.7 + t * 0.12, Z + 6], to: (t) => [X - 1, g + 4 + Math.min(22, Math.max(0, t - 3.2) * 4.2), Z - 34 - Math.max(0, t - 5) * 3] });
  S.say('lw.all', { gap: 0.6 });
  yield 3.1;
  S.fleet.forEach((f, i) => {
    let v = 0,
      t = -i * 0.38;
    const y0 = f.position.y;
    st.moves.push((dt) => {
      if ((t += dt) < 0) return false;
      v = Math.min(8, v + dt * 4.2);
      f.position.y += v * dt * (f.position.y - y0 > 26 ? 0.25 : 1);
      if (t > 1.6) (f.rotation.x = -Math.min(0.42, (t - 1.6) * 0.3)), (f.position.z -= Math.min(19, (t - 1.6) * 6) * dt);
      if (((t * 60) | 0) % 5 === 0 && t < 1.2) st.dust(f.position.x, f.position.z, 2, 0.5);
      return t > 14;
    });
  });
  rotors(S);
  yield 5.4;
  S.say('lw.end', { gap: 1 });
  yield [() => S.said() || !S.view, 12];
  yield [() => !S.view, 3.4];
  S.over = true;
  yield 99;
}
// thirty drones at once, as a sound
function rotors(S) {
  const s = S.G.snd;
  if (!s.on) return;
  const X = s.x,
    t = X.currentTime,
    g = X.createGain(),
    f = X.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(700, t);
  f.frequency.linearRampToValueAtTime(2600, t + 3);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.13, t + 2.4);
  g.gain.linearRampToValueAtTime(0, t + 11);
  f.connect(g).connect(s.m);
  for (let i = 0; i < 9; i++) {
    const o = X.createOscillator(),
      a = t + i * 0.17,
      b = 150 + i * 9.5;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(b * 0.5, a);
    o.frequency.linearRampToValueAtTime(b * 1.5, a + 1.2);
    o.frequency.linearRampToValueAtTime(b * 1.2, a + 5);
    o.connect(f);
    o.start(a);
    o.stop(t + 11.2);
  }
}
