// 5. Blind Them. Early afternoon, day thirteen. The enemy's eyes in the air find Odell and Bram, unless you take them first.
// How the aircraft fly is in airmodel.js, what they are in aircraft.js, and what they want and how hard they are to get in hunts.js. What people say is in lines.js (bt.). Their own picture in the corner is the clock, see feed.js.
import { Geo, smooth } from '../util.js';
import { RedLight } from './redlight.js';
import { lamp, cable } from './magpie.js';
import { clamp } from '../util.js';
import { roadX } from '../world.js';
import { Eye, Wing, Escort, Big, NUM, FARM, num } from './hunts.js';
import { HighAir } from './highair.js';
import { Feed } from './feed.js';
import { blow } from './fail.js';
import { stock } from '../aircraft.js';
import { SKY } from './clipplan.js';
// High sun in the south, behind a pilot who comes from the farm. Loose cloud, and wind up there
const DAY = { top: [0.045, 0.13, 0.36], hor: [0.42, 0.5, 0.57], air: [0.33, 0.41, 0.49], sun: [1, 0.93, 0.8], sky: [0.76, 0.86, 1], i: 5.4, h: 1.35, fog: 0.0005, cov: 0, cum: 0.42, wisp: 0.7, cl: [0.75, 0.42], az: 1.9, el: 0.62, wind: 5, turb: 0.6, exp: 1.3, sat: 1.05 },
  LIGHT = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: DAY.air, d: DAY.fog, mist: 0, exp: DAY.exp, murk: 1e9, wind: DAY.wind, turb: DAY.turb },
  // what comes in at the end: the storm that The Bridge is flown in
  TURNING = { sun: [0.62, 0.66, 0.72], i: 1.1, sky: [0.56, 0.62, 0.7], h: 1.05, fog: [0.13, 0.15, 0.175], d: 0.0021, mist: 0.88, exp: 1.12, wind: 13, turb: 1.1 };
// ---- the place ----
const MAST = [FARM[0] + 3.4, FARM[1] - 3.6],
  SEAT = (S) => [FARM[0] + 6.1, S.stage.h(FARM[0] + 6.1, FARM[1] + 0.6) + 1.15, FARM[1] + 0.6];
function farm(S) {
  const s = S.stage,
    v = S.U.vehicle('pickup', FARM[0] + 6.5, FARM[1] + 1.5, 2.6);
  v.own = 1;
  v.off = true;
  // Bram's mast, where your picture lands
  const y = S.stage.h(...MAST);
  s.mesh(new Geo().at(MAST[0], y, MAST[1]).cyl(0, 3.4, 0, 0.045, 6.8, '#3b3d3a', 7).box(0, 6.3, 0, 0.9, 0.05, 0.05, '#2a2c29').box(0, 5.7, 0.08, 0.4, 0.4, 0.07, '#cfcab8').box(0, 0.12, 0, 0.8, 0.24, 0.8, '#5a4a36'));
  // the same as hers: a green lamp on top, and a cable down to where you sit, behind the pickup
  lamp(S, [MAST[0], y + 6.88, MAST[1]]);
  s.mesh(cable(new Geo(), [MAST[0], y + 6.7, MAST[1]], SEAT(S), 1.1, (x, z) => s.h(x, z)));
  S.red = new RedLight(S);
  const man = (x, z, pose, yaw) => {
    const m = s.man(x, z, { own: 1, yaw });
    m.rest = pose;
    return m.m;
  };
  S.crew = [man(FARM[0], FARM[1], 'kneel', Math.PI), man(FARM[0] + 2.6, FARM[1] + 0.8, 'tend', 1.4)];
}
// Their guns are on whatever their camera is on. Once, so that nobody has to be told
function* shell(S) {
  const G = S.G,
    z = 868,
    v = S.U.vehicle('truck', roadX(z), z, 0.1);
  v.own = 1;
  const y = G.world.height(v.x, v.z),
    drop = (x, q, k) => G.fx.blast(x, G.world.height(x, q), q, k);
  yield 1.5;
  drop(v.x + 13, v.z + 9, 0.9);
  yield 1.3;
  G.fx.blast(v.x, y, v.z, 1.3);
  blow(S, v);
}
// the battery is not full: they charge from the van
function charge(S) {
  const q = S.G.q;
  if (S.charged === S.G.sent || q.dead) return;
  S.charged = S.G.sent;
  q.used = q.f.capacity * (1 - NUM.full);
}
// it falls, and the picture stays on it. Then on
function* fallen(S, H, last) {
  yield () => !H.a.alive;
  S.say(S.beat.id === 'big' ? 'bt.big.down' : S.beat.id === 'escort' ? 'bt.esc.down' : H.a.kind === 'eye' ? 'bt.eye.down' : H.zone === 'left' || H.zone === 'right' ? 'bt.wing.off' : 'bt.wing.down', { now: 1 });
  yield [() => H.a.down, 6];
  yield last ? 2.4 : 1.1;
}
const lost = (S, H) => {
  let n = 0;
  S.onLost = () => {
    if (!H.a.alive || S.failed) return;
    S.say(['bt.lost.1', 'bt.lost.2'][n++ % 2], { old: 4 });
  };
};

export const BLIND = {
  id: 'blind',
  name: 'Blind Them',
  line: 'They see everything we do. Take their eyes.',
  brief: 'Early afternoon, day thirteen. Since this morning their guns have hit everything that moves on the road, with the first shell. Something up there is telling them where. You are at the farm with Odell and Bram and the last of the drones, and they are next on the list.',
  base: { x: 214, z: 1064, yaw: 0 },
  range: 110,
  up: 60,
  hit: 0.8,
  grain: 0.75,
  empty: 'any.empty',
  clips: SKY(FARM),
  plan: { team: [60, 40] },
  fails: {
    found: { text: 'They found Odell.', hint: 'Watch their picture. When you see our roof, there is not much time.', say: 'bt.again.found' },
    away: { text: 'It got away with everything it saw.', hint: 'Come out of the sun, from right below, or from behind.', say: 'bt.again.away' },
    empty: { text: 'You ran out of drones.', hint: 'Be ahead of it, not behind it.', say: 'any.empty' },
  },
  stake(S) {
    const H = S.hunt;
    if (!H || !H.on || !H.a.alive) return null;
    return { name: 'Odell and Bram', hold: clamp(1 - H.k, 0, 1), trend: H.pace > 0.5 ? -0.4 : 0, near: '', left: null };
  },
  build(S) {
    if (S.hunt) S.hunt.a.free();
    S.hunt = null;
    S.G.base = this.base;
    S.sky.start(DAY, LIGHT);
    S.snd.ambience({ birds: 0.3, wind: 0.35, muffle: 0 });
    S.feed = S.feed || new Feed(S);
    S.feed.off();
    S.feed.full = false;
    S.feed.bat = 0;
    S.charged = -1;
    S.quiet = 0; // their picture is not shown before this
    S.high = new HighAir(S, { birds: [60, 78, 800, 70], smoke: [[-420, 120, 5], [430, -60, 6], [-120, -330, 7]] });
    stock(S.stage.g);
    farm(S);
  },
  tick(S, dt) {
    if (!S.failed) charge(S);
    S.high.update(dt);
    if (S.hunt) S.hunt.update(dt);
  },
  close(S) {
    if (S.hunt) S.hunt.a.free();
  },
  beats: [
    {
      id: 'eye',
      name: 'the eye',
      cp: true,
      drones: 3,
      set(S) {
        // The first time you come over the farm with a flat camera and see who it is about. Then Bram tilts it up for the hunt
        const first = !S.tries && !S.fails.found && !S.fails.away;
        S.launch = first ? { x: 206, z: 1118, yaw: 0.12, v: 16, h: 15 } : { x: 150, z: 985, yaw: 0, v: 16, h: 14 };
        if (first) S.tilt = 14;
        S.hunt = new Eye(S);
      },
      *run(S) {
        const H = S.hunt;
        S.G.left = num(S, NUM.drones);
        S.snd.music('low');
        if (!S.tries) S.quiet = S.t + 8; // after the title, which stands in the same corner
        if (!S.tries) S.place('Blind Them', 'Early afternoon, day thirteen. Above the farm.');
        lost(S, H);
        if (S.tilt) {
          S.say('bt.three');
          yield () => H.live || S.G.flown > 0.6;
          yield 3.4;
          S.launch = { x: 150, z: 985, yaw: 0, v: 16, h: 14 };
          S.turn = 24;
          S.tilt = 90;
        }
        H.on = true;
        S.goal('Take down the spotter quad');
        S.mark(H.mark('Spotter quad'));
        S.go(shell(S));
        S.go(talk(S, H));
        yield* fallen(S, H);
        return 'wing';
      },
    },
    {
      id: 'wing',
      name: 'the wing',
      cp: true,
      drones: 3,
      set(S) {
        S.feed.bat = 0;
        S.hunt = new Wing(S);
      },
      *run(S) {
        const H = (S.hunt = swap(S, 'wing', Wing));
        S.G.left = num(S, NUM.drones);
        S.launch = { x: 150, z: 930, yaw: 0.25, v: 18, h: 26 };
        S.snd.music('tense');
        lost(S, H);
        S.goal('Take down the scout plane');
        S.mark(H.mark('Scout plane'));
        S.say('bt.wing.see');
        yield () => H.live;
        H.on = true;
        S.go(wingTalk(S, H));
        yield* fallen(S, H);
        return 'escort';
      },
    },
    {
      id: 'escort',
      name: 'the escort',
      cp: true,
      drones: 4,
      set(S) {
        S.hunt = new Escort(S);
      },
      *run(S) {
        const H = (S.hunt = swap(S, 'escort', Escort));
        S.G.left = num(S, NUM.escort);
        S.launch = { x: 150, z: 930, yaw: 0.25, v: 18, h: 26 };
        S.snd.music('low');
        lost(S, H);
        S.goal('Take down the scout plane');
        S.mark(H.mark('Scout plane'), H.other());
        S.say('bt.esc.see');
        yield () => H.live;
        H.on = true;
        S.go(guardTalk(S, H));
        yield () => !H.a.alive;
        H.dismiss();
        yield* fallen(S, H);
        return 'big';
      },
    },
    {
      id: 'big',
      name: 'the big one',
      cp: true,
      drones: 5,
      set(S) {
        S.hunt = new Big(S);
      },
      *run(S) {
        const H = (S.hunt = swap(S, 'big', Big));
        S.G.left = num(S, NUM.bigs);
        S.launch = () => {
          const p = H.a.p;
          return { x: 165, z: 985, yaw: Math.atan2(-(p[0] - 165), -(p[2] - 985)), v: 18, h: 45 };
        };
        S.snd.music('tense');
        lost(S, H);
        S.goal('Take down the spotter plane');
        S.mark(H.mark('Spotter plane'));
        S.say('bt.big.see');
        yield () => H.live;
        H.on = true;
        S.go(bigTalk(S, H));
        yield* fallen(S, H, true);
        return 'quiet';
      },
    },
    {
      id: 'quiet',
      name: 'the wind',
      still: true,
      set(S) {
        S.hunt = null;
      },
      *run(S) {
        yield* quiet(S);
      },
    },
  ],
  finish(S, D) {
    D.facts.blind = 1;
  },
  report: () => ({ text: 'Their eyes are gone, and their guns are guessing.' }),
};
// the next aircraft, unless it is there already because he started from the checkpoint
function swap(S, id, K) {
  S.feed.off();
  S.wait = false;
  if (S.hunt && S.hunt.constructor === K) return S.hunt;
  if (S.hunt) S.hunt.a.hush();
  return new K(S);
}
function* guardTalk(S, H) {
  if (!S.tries) {
    yield S.said;
    yield 0.6;
    S.say('bt.esc.how', { old: 9 });
  }
  yield* nearer(S, H);
}
function* bigTalk(S, H) {
  if (!S.tries) {
    yield S.said;
    yield 0.4;
    S.say('bt.big.how', { old: 9 });
  }
}
// It is over. Nothing falls, nobody speaks for a while, and then the weather turns
function* quiet(S) {
  const G = S.G,
    y = G.world.height(...FARM);
  S.wait = true;
  S.marks = [];
  S.goal('');
  S.feed.off();
  S.hush = true;
  S.snd.music('dawn');
  yield [() => G.q.dead, 0.1];
  S.sky.to(TURNING, 15);
  S.shot({ len: 58, min: 9, fov: 0.6, from: (t) => [FARM[0] + 7 + t * 0.06, y + 2.3 + t * 0.05, FARM[1] + 10 + t * 0.2], to: (t) => [FARM[0] - 6 - t * 0.1, y + 4 + Math.min(3, t * 0.16), FARM[1] - 40] });
  S.go(gust(S), true);
  yield 2.6;
  S.say('bt.end.1', { gap: 1.6 });
  S.say('bt.end.2', { gap: 0.7 });
  S.say('bt.end.3', { gap: 2.2 });
  yield S.said;
  // and then a motor. It comes in from the north, flies one circle round the mast, and leaves the same way
  if (S.view) {
    yield 1.2;
    const h = G.world.height(...MAST) + 7.6,
      q = SEAT(S);
    // then what it did with her: it stops at the lamp, sinks along the cable, stands still, and has seen enough
    S.red.fly((t) => {
      const k = Math.min(1, t / 4.4),
        e = k * (2 - k),
        a = Math.PI + (Math.max(0, t - 3) * Math.PI * 2) / 4.6,
        d = smooth(6.6, 8, t),
        s = 0.42 * smooth(8.6, 10.2, t),
        r = 4.6 - 3.5 * d;
      return [MAST[0] + Math.sin(a * (1 - d) + 3 * Math.PI * d) * r + (1 - e) * 24 + (q[0] - MAST[0]) * s, h - 0.5 * d + (1 - e) * 12 - (h - q[1]) * s, MAST[1] + Math.cos(a * (1 - d) + 3 * Math.PI * d) * r - (1 - e) * 62 + (q[2] - MAST[1]) * s];
    });
    yield [() => !S.view, 11.4];
    S.red.go([0.25, 0.22, -1]);
    yield 2;
    S.say('bt.mast', { gap: 0.8 });
    S.say('bt.cable', { gap: 1.6 });
    yield S.said;
  }
  S.say('bt.end.4', { gap: 0.9 });
  S.say('bt.end.5', { gap: 1 });
  S.say('bt.end.6', { gap: 1.4 });
  yield [() => S.said() || !S.view, 24];
  yield 1.2;
  S.over = true;
  yield 99;
}
// The first gust: dust and straw off the yard, all of it one way
function* gust(S) {
  const F = S.G.fx,
    W = S.G.world,
    R = Math.random;
  yield 5;
  for (let i = 0; i < 260; i++) {
    const k = Math.min(1, i / 60) * (0.55 + 0.45 * Math.sin(i * 0.09)),
      on = () => [FARM[0] - 26 + R() * 34, FARM[1] - 26 + R() * 30];
    for (let n = 0; n < 3; n++) {
      const [x, z] = on();
      if (R() < k) F.emit(x, W.height(x, z) + 0.2 + R(), z, 6 + R() * 5, 0.3 + R() * 0.6, 3 + R() * 3, 0.5, 2.4 + R() * 2.2, 1.8 + R() * 1.2, [0.42, 0.36, 0.27], [0.4, 0.36, 0.29], 0.34 * k, { drag: 0.4, wind: 1 });
    }
    const [x, z] = on();
    if (R() < k) F.emit(x, W.height(x, z) + 0.3 + R() * 2, z, 8 + R() * 5, 1 + R() * 1.5, 4 + R() * 3, 0.07, 0.07, 1.8 + R(), [0.5, 0.4, 0.16], [0.5, 0.4, 0.16], 0.95, { drag: 0.4, g: 1.5, wind: 1 });
    yield 0.066;
  }
}
function* talk(S, H) {
  yield 0.5;
  if (!S.tries) {
    S.say('bt.look');
    yield 4.6;
    S.say('bt.picture', { old: 5 });
    yield S.said;
    yield 1;
    if (H.s === 'watch') S.say('bt.blind', { old: 6 }); // not when it has seen him already
    yield S.said;
    yield 2;
    if (H.s === 'watch' && S.G.mode !== 'assist') S.say('bt.camera', { old: 3 });
  }
  yield () => H.k > 0.66;
  S.snd.music('tense');
  S.say('bt.road', { old: 4 });
  yield () => H.k > 0.86;
  S.say('bt.roof', { now: 1 });
  S.snd.music('rise');
}
function* wingTalk(S, H) {
  if (!S.tries) {
    yield S.said;
    yield 1.2;
    S.say('bt.hears', { old: 8 });
  }
  yield* nearer(S, H);
}
function* nearer(S, H) {
  yield () => H.k > 0.62;
  S.say('bt.closer', { old: 4 });
  yield () => H.k > 0.86;
  S.say('bt.roof', { now: 1 });
  S.snd.music('rise');
}
