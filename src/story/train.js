// THE TRAIN. Day 13, dusk. Ammunition for the attack on our trench goes by rail, and must not reach the station. The page about the whole
// mission is docs/train.md. This is the first draft of parts 1 and 2: the open wagon, and the two guns that cover each other.
// The line is in railway.js, the train in rolling.js. s is always metres along the line, and the train drives towards higher s.
import { clamp, lerp, smooth } from '../util.js';
import { R, rr } from './stage.js';
import { Line, VIA, LAT, GAL, TRE, TRACK } from './railway.js';
import { Train } from './rolling.js';
const DAY = { top: [0.035, 0.062, 0.15], hor: [0.86, 0.36, 0.13], air: [0.3, 0.19, 0.15], sun: [1, 0.5, 0.22], sky: [0.6, 0.72, 1], i: 4.2, h: 0.8, fog: 0.0012, cov: 0.1, cum: 0.5, wisp: 0.9, cl: [0.36, 0.26], az: 2.12, el: 0.095, wind: 2.4, turb: 0.3, exp: 1.0, sat: 1.05 },
  SKY = {
    dusk: { sun: [1, 0.52, 0.24], i: 4.4, sky: [0.62, 0.74, 1], h: 0.95, fog: [0.3, 0.19, 0.13], d: 0.0011, mist: 0.12, exp: 1.05, murk: 1e9 },
    late: { sun: [1, 0.42, 0.17], i: 3.1, sky: [0.5, 0.64, 1], h: 0.95, fog: [0.19, 0.135, 0.12], d: 0.0013, mist: 0.16, exp: 1.2, murk: 1e9 },
  };
const LOOKED = 1096, // where the front of the train is when it is too late to know what is on board
  LAST = TRE[1] + 30; // and when it is too late to stop the guns
const level = (S, a, b, c) => (S.G.set.danger > 1 ? c : S.G.set.danger < 1 ? a : b);
const FAILS = {
  load: ['The train reached the woods and nobody saw the load.', 'Fly low behind the open wagon, faster than the train.'],
  guns: ['The train crossed the trestle with its guns.', 'Hit them from behind while they cannot turn.'],
  drones: ['You ran out of drones.', 'Below the rails the guns cannot reach you.'],
};
// The camera stands in the ballast on the other track. The train goes past it, and it does not stop.
function fail(S, id) {
  if (S.lostIt) return;
  S.lostIt = id;
  S.G.msgs.length = 0;
  S.G.showMsgs();
  const T = S.train,
    e = T.engine,
    q = S.line.at(T.s + 40, 2.9, 0.75),
    [text, hint] = FAILS[id];
  S.note('failed ' + id);
  S.fail('tn.' + id, {
    at: [q.x, q.y, q.z],
    bang: null,
    hit: clamp(41 / T.v, 1.6, 2.7),
    cam: { on: { x: q.x, y: q.y, z: q.z }, offset: [0, 0, 0], look: () => [e.x, e.y + 2, e.z], shake: 0.05 },
    text,
    hint,
    say: { load: 'tn.f.load', guns: 'tn.f.guns' }[id] || 'any.empty',
  });
}
// Where the next drone comes from: beside the train, lower than the rails, already moving. c: the wagon it is abreast of
function beside(S, c, back = 26) {
  const T = S.train,
    L = S.line,
    s = T.s - T[c].off - back,
    W = S.G.world;
  let b = null;
  for (const [r, ds, k] of [[44, 0, 0], [36, -16, 1], [54, 0, 1], [28, -30, 2], [-40, 0, 3], [62, 14, 3], [17, -34, 5], [2.1, -T.len - 14 + T[c].off + back, 9]]) {
    const p = L.at(s + ds, r),
      yaw = p.yaw + Math.PI,
      wood = W.veg && W.veg.env ? W.veg.env.woodAt(p.x, p.z) : 0, // not between the trunks
      h = Math.max(2.8, p.y - 4 - W.height(p.x, p.z)),
      l = S.G.ops.launch.lane(p.x, p.z, yaw, 16.5, h);
    if (!l) continue;
    const e = l.cost + k * 4 + wood * 60;
    if (!b || e < b.e) b = { e, x: p.x, z: p.z, yaw, v: 16.5, h };
  }
  if (!b) {
    const p = L.at(s, 24);
    b = { x: p.x, z: p.z, yaw: p.yaw + Math.PI, v: 16.5, h: 14 };
  }
  return b;
}
// The two ends of the open wagon, as a gap that drives. Whoever overtakes it on the outside has shown himself to both guns.
function through(S) {
  const T = S.train,
    c = T.open,
    row = S.gaps(
      [
        { id: 'in', w: 1.9, h: 2.2, x: 0, y: 0, z: 0 },
        { id: 'out', w: 1.9, h: 2.2, x: 0, y: 0, z: 0 },
      ],
      {
        line: '',
        start: () => beside(S, 'bare', 34),
        deny: {
          half: 60,
          deep: 40,
          by: (g, p, dt) => {
            const l = (S.lay ||= T.guns.filter((q) => q.alive).map((q) => ({ who: q.v, x: 0, y: 0, z: 0, gap: 0 })));
            for (const e of l) {
              const v = e.who,
                a = Math.atan2(p[0] - v.x, p[2] - v.z);
              v.tur.rotation.y = a - v.yaw;
              e.x = v.x + Math.sin(a) * 2.6;
              e.y = v.y + 1.2;
              e.z = v.z + Math.cos(a) * 2.6;
            }
            S.G.threats.barrage(l, true, dt);
          },
        },
        pass: (g) => {
          if (g.id === 'out') S.G.gaps.show('THROUGH');
          else S.inT = S.t;
        },
      },
    );
  const lay = () =>
    row.list.forEach((g, i) => {
      const p = T.world(c, i ? -0.46 : 0.46, 2.42, (i ? 1 : -1) * (c.len / 2)),
        a = c.yaw + Math.PI;
      g.x = p[0];
      g.y = p[1];
      g.z = p[2];
      g.yaw = a;
      g.fx = Math.sin(c.yaw);
      g.fz = Math.cos(c.yaw);
      g.rx = Math.cos(a);
      g.rz = -Math.sin(a);
    });
  lay();
  S.stage.moves.push(() => (lay(), !S.G.gaps.rows.includes(row)));
  return row;
}
// lamps, smoke, sparks, dust and noise
function dress(S, dt) {
  const T = S.train,
    G = S.G,
    X = S.sky.glow,
    F = G.fx,
    c = G.cam.position,
    e = T.engine,
    P = [0, 0, 0],
    far = Math.hypot(e.x - c.x, e.z - c.z);
  const h = e.len / 2;
  for (const [x, y, z, k] of [[-0.85, 1.75, h - 0.1, 1], [0.85, 1.75, h - 0.1, 1], [0, 3.42, h - 1, 1.3]]) {
    T.world(e, x, y, z, P);
    const front = (c.x - P[0]) * Math.sin(e.yaw) + (c.z - P[2]) * Math.cos(e.yaw) > 0;
    if (front && far > 9) X.add(...P, clamp(far / 110, 0.22, 1.7) * k * clamp((far - 9) / 12, 0, 1), [5 * k, 4.2 * k, 2.7 * k], 0.25);
  }
  for (const x of [-1.2, 1.2]) {
    T.world(T.rear, x, 1.7, -T.rear.len / 2 - 0.1, P);
    X.add(...P, 0.5, [3, 0.18, 0.08], 0.4);
  }
  // one bulb in the open wagon, so that you see what it carries
  for (const z of [-4.4, 0.4, 5]) X.add(...T.world(T.open, 0, 3.42, z, P), 0.11, [2.6, 1.7, 0.8], 0.5);
  for (const g of S.line.signals) X.add(g[0], g[1], g[2], 0.55, g[3] ? [4, 0.25, 0.1] : [0.2, 3, 1.1], 0.35);
  // the exhaust: thick on the way up
  S.puff = (S.puff || 0) - dt;
  if (S.puff < 0) {
    S.puff = 0.055;
    const up = clamp((17.6 - T.want() / (T.k || 1)) / 3, 0, 1);
    for (const x of [-0.42, 0.42]) {
      T.world(e, x, 4.45, -0.6, P);
      const k = 0.05 + 0.03 * R();
      F.emit(P[0], P[1], P[2], Math.sin(e.yaw) * T.v * 0.55 + rr(-0.4, 0.4), rr(4, 6.5), Math.cos(e.yaw) * T.v * 0.55 + rr(-0.4, 0.4), 0.3, rr(2.4, 4.2), rr(2, 3.6), [k, k * 0.95, k * 0.9], [k * 2.4, k * 2.3, k * 2.2], 0.3 + 0.35 * up, { drag: 1.3, wind: 0.8 });
    }
  }
  // dust that the wheels lift, close to the camera only, and sparks from a brake block that hangs
  S.grit = (S.grit || 0) - dt;
  if (S.grit < 0) {
    S.grit = 0.05;
    const w = T.cars[(R() * T.cars.length) | 0];
    if (Math.hypot(w.x - c.x, w.z - c.z) < 90) {
      T.world(w, rr(-1.3, 1.3), 0.1, rr(-0.5, 0.5) * w.len, P);
      F.emit(P[0], P[1], P[2], Math.sin(w.yaw) * T.v * 0.5, rr(0.3, 1.1), Math.cos(w.yaw) * T.v * 0.5, 0.4, 2, rr(0.7, 1.5), [0.26, 0.21, 0.16], [0.3, 0.25, 0.2], 0.16, { drag: 2 });
    }
    const b = T.van2;
    if (Math.hypot(b.x - c.x, b.z - c.z) < 120)
      for (let i = 0; i < 2; i++) {
        T.world(b, -0.95, 0.06, -4.6, P);
        F.emit(P[0], P[1], P[2], Math.sin(b.yaw) * T.v * 0.7 + rr(-1, 1), rr(0.3, 2.4), Math.cos(b.yaw) * T.v * 0.7 + rr(-1, 1), 0.02, 0.012, rr(0.15, 0.5), [8, 4.4, 1.4], [4, 1, 0.2], 1, { add: 1, g: 9, fade: 0, wind: 0 });
      }
  }
  // the joints under the nearest bogies, the engine, and a hollow boom when it is on something that is not ground
  S.beatT = (S.beatT || 0) - dt * T.v;
  if (S.beatT < 0) {
    S.beatT = 12.5;
    let n = T.cars[0],
      d = 1e9;
    for (const w of T.cars) {
      const q = Math.hypot(w.x - c.x, w.y - c.y, w.z - c.z);
      if (q < d) (d = q), (n = w);
    }
    if (d < 240) {
      const hol = S.line.built(T.s - n.off) ? 1 : 0;
      for (const [w, v] of [[0, 1], [0.12, 0.8]]) S.snd.noise(n.x, n.y, n.z, hol ? 240 : 420, hol ? 90 : 160, hol ? 0.24 : 0.12, 1.5 * v, 'lowpass', 1.2, 30, w);
    }
  }
  S.humT = (S.humT || 0) - dt;
  if (S.humT < 0) {
    S.humT = 0.42;
    if (far < 420) S.snd.tone(e.x, e.y + 2, e.z, 47, 46, 0.6, 0.7, 'sawtooth', 11, 55), S.snd.noise(e.x, e.y + 2, e.z, 150, 140, 0.6, 1.1, 'lowpass', 1, 60);
  }
}
const goal = (S, text, ...more) => (S.G.obj = text ? [[{ toString: typeof text === 'function' ? text : () => text }, () => ''], ...more] : []);
const metres = (n) => Math.max(0, Math.round(n / 10) * 10) + ' m';
// men on the wagons: two by the crates, one on the engine
function guards(S) {
  const T = S.train;
  S.guards = [];
  for (const [c, x, z, yaw, pose] of [['crates', 0.5, 2.2, 1.9], ['crates', -0.6, -2.4, -2.2], ['pilot', 0.4, -3.6, 0.2], ['front', 1.05, 4.7, 1.6, 'aim'], ['front', -1.05, 4.7, -1.6, 'aim'], ['rear', 1.05, 4.2, 1.6, 'aim'], ['rear', -1.05, -4.1, -1.6, 'aim']]) {
    const a = S.stage.man(T[c].x, T[c].z, {});
    a.ride({ o: T[c].o, get yaw() { return T[c].yaw; } }, x, 1.24, z, pose || 'kneel', yaw);
    a.on.reach = 23; // whoever hangs beside a gun wagon and waits gets to know them
    S.guards.push(a);
  }
}
function prisoners(S) {
  const T = S.train;
  S.ours = [];
  for (let i = 0; i < 7; i++) {
    const a = S.stage.man(T.slat.x, T.slat.z, { own: 1 });
    a.m.dug = 0.001;
    a.ride({ o: T.slat.o, get yaw() { return T.slat.yaw; } }, (i % 2 ? 1 : -1) * rr(0.95, 1.1), 1.24, [-5.1, -4.6, -3.2, -2.3, 2.5, 4.2, 5.4][i], 'idle', (i % 2 ? 1 : -1) * 1.5);
    S.ours.push(a);
  }
}
const alive = (S) => S.train.guns.filter((g) => g.alive);
// what both halves of part 2 share: the talk about where the guns cannot shoot, and the clock
function* ground(S) {
  const T = S.train,
    mid = () => T.s - T.len / 2,
    said = {};
  while (true) {
    for (const [id, s, line] of [['lat', LAT[0], 'tn.lattice'], ['gal', GAL[0], 'tn.gallery'], ['tre', TRE[0], 'tn.trestle']])
      if (!said[id] && T.s > s - 175) {
        said[id] = 1;
        if (T.s < s - 20) S.say(line, { old: 5 });
      }
    if (mid() > GAL[1] + 80 && !said.last) (said.last = 1), S.say('tn.last', { old: 6 });
    yield 0.4;
  }
}
const hunt = (S) => {
  const T = S.train,
    n = alive(S).length;
  goal(S, n > 1 ? 'Destroy both gun wagons' : 'Destroy the last gun wagon', ['To the end of the trestle', () => metres(LAST - T.s)]);
  S.mark(...T.guns.map((g) => () => g.alive && { x: g.v.x, y: g.v.y + 2.6, z: g.v.z, u: g.v, label: g.locked ? 'Gun, cannot turn' : 'Gun', side: g.name === 'rear' }));
};
export const TRAIN = {
  id: 'train',
  name: 'The Train',
  line: 'Ammunition for the attack, and it does not stop.',
  brief: 'Day thirteen, dusk. The river stopped their vehicles, so they send the shells by rail. The train has left, and it is on its way to the guns that will fire at our trench in the morning. It has to be stopped before the station. Stay below the rails: the guns on it cannot look down.',
  base: { x: 450, z: -500, yaw: 0 },
  range: 80,
  hit: 0.9,
  grain: 0.55,
  rise: 42, // at 70 km/h he leans so far forward that a flatter camera sees nothing but sleepers
  build(S, id) {
    const m = S.m;
    m.dead ||= [];
    S.lostIt = null;
    S.lay = null;
    S.sky.start(DAY, id === 'open' ? SKY.dusk : SKY.late);
    S.line = new Line(S);
    S.line.build();
    m.s ??= { open: 228, hunt: 905 }[id] ?? 1180;
    S.train = new Train(S, S.line, { s: m.s, dead: m.dead });
    if (id !== 'open') S.train.v = S.train.want();
    guards(S);
    prisoners(S);
    S.snd.ambience({ birds: 0.15, wind: 0.5, muffle: 0 });
    S.cease = S.hush = false;
    S.struck = (g, why) => {
      if (why === 'shield') S.say('tn.shield', { old: 4 }), (S.knows = true);
      else if (why === 'low') S.say('tn.under', { old: 4 });
    };
    S.down = () => {
      G_full(S);
    };
  },
  tick(S, dt) {
    const T = S.train;
    if (!T) return;
    T.step(dt);
    dress(S, dt);
    S.G.threats.plan.hit = level(S, 0.75, 0.95, 1.2);
    if (S.lostIt || S.over || S.failed) return;
    const L = S.G.lost;
    if (S.beat.id === 'open' && T.s > LOOKED && !S.seen) fail(S, 'load');
    else if (S.beat.id !== 'open' && alive(S).length && T.s > LAST) fail(S, 'guns');
    else if (S.G.left <= 0 && L && L.t > 0.9 && !S.next) fail(S, 'drones');
  },
  skip(S, id) {
    S.m.s = null;
    S.m.dead = id === 'last' ? ['rear'] : [];
    delete S.m.s;
  },
  beats: [
    {
      // CATCH IT. Low beside the train, in over the bare wagon, through the open one.
      id: 'open',
      name: 'the open wagon',
      cp: true,
      drones: 4,
      set(S) {
        const p = S.line.at(82, 62);
        let n = 0;
        S.launch = () => (n++ ? beside(S, 'bare', 34) : { x: p.x, z: p.z, yaw: p.yaw + Math.PI - 0.34, v: 16, h: 5 });
      },
      *run(S) {
        const T = S.train;
        S.seen = false;
        S.snd.music('tense');
        S.place('The Train', 'Day 13, 19:40');
        const row = through(S);
        S.row = row;
        S.mark(() => !row.done && { ...xyz(T.world(T.open, 0, 4.6, -T.open.len / 2)), label: 'Open wagon' });
        goal(S, 'Fly through the open wagon', ['To the woods', () => metres(LOOKED - T.s)]);
        S.say('tn.there', { gap: 0.2 });
        S.say('tn.below', { old: 8, gap: 0.3 });
        S.say('tn.open', { old: 12 });
        S.go(
          (function* () {
            yield 24;
            if (!row.done) S.aside('tn.behind', 9);
            yield () => T.s > LOOKED - 260;
            if (!S.seen) S.say('tn.woods', { old: 5 });
          })(),
        );
        yield () => row.done;
        S.note('through');
        S.say('tn.shells', { now: 1, gap: 0.35 });
        S.say('tn.trench', { gap: 0.4 });
        S.seen = true;
        S.G.left = Math.max(S.G.left, 2);
        yield S.said;
        // and the wagon behind it: a moment beside the boards
        goal(S, 'Fly beside the wagon with the boards', ['To the woods', () => metres(LOOKED + 90 - T.s)]);
        S.mark(() => ({ ...xyz(T.world(T.slat, 0, 4.7, 0)), label: 'Boards' }));
        S.say('tn.boards', { old: 5 });
        let t = 0;
        const look = () => {
          const q = S.G.q,
            p = q.p,
            l = T.local(T.slat, p),
            f = q.rotate(0, 0, -1, []),
            near = T.world(T.slat, 0, 2.5, clamp(l[2] + 5, -7, 7)), // the boards a little ahead of him
            dx = near[0] - p[0],
            dz = near[2] - p[2],
            see = (dx * f[0] + dz * f[2]) / (Math.hypot(dx, dz) * Math.hypot(f[0], f[2]) + 0.01);
          // beside it, and with the camera on it
          if (!q.dead && see > 0.62 && Math.abs(l[2]) < 20 && Math.abs(l[0]) < 14 && l[1] > -5 && l[1] < 7) t += 1 / 60;
          return t > 0.9;
        };
        yield [look, 13];
        S.say('tn.hands', { now: 1, gap: 0.9 });
        S.say('tn.ours', { gap: 0.5 });
        yield S.said;
        S.m.s = clamp(T.s, 905, 985);
      },
    },
    {
      // BLIND THE GUNS. Lattice, wood, gallery: the places where they have to be still.
      id: 'hunt',
      name: 'the two guns',
      cp: true,
      drones: 4,
      set(S) {
        S.launch = () => beside(S, 'bare', 4);
      },
      *run(S) {
        const T = S.train;
        S.sky.to(SKY.late, 25);
        S.snd.music('pulse');
        hunt(S);
        S.say('tn.two', { old: 6, gap: 0.3 });
        S.go(ground(S));
        yield () => alive(S).length < 2;
        S.m.dead = T.guns.filter((g) => !g.alive).map((g) => g.name);
        // never so late that nothing can be done from there
        S.m.s = Math.min(T.s, 1440);
        S.say(T.guns[1].alive ? 'tn.one.front' : 'tn.one.rear', { now: 1 });
        yield 0.6;
        return alive(S).length ? undefined : 'clear';
      },
    },
    {
      id: 'last',
      name: 'the last gun',
      cp: true,
      drones: 2,
      set(S) {
        S.launch = () => beside(S, S.train.guns[0].alive ? 'van2' : 'slat', 16);
      },
      *run(S) {
        S.launch = () => beside(S, S.train.guns[0].alive ? 'van2' : 'slat', 16);
        hunt(S);
        S.go(ground(S));
        yield () => !alive(S).length;
      },
    },
    {
      id: 'clear',
      name: 'the way is open',
      *run(S) {
        S.hush = S.cease = true;
        S.marks = [];
        goal(S, '');
        S.say('tn.both', { now: 1, gap: 0.8 });
        S.say('tn.next', { gap: 0.8 });
        yield S.said;
        S.over = true;
        yield 99;
      },
    },
  ],
  finish(S, D) {
    D.facts.train = 1;
  },
  report(S) {
    return {
      text: 'Both gun wagons are burning, and the train is still moving. The rest of this mission is not made yet.',
      top: [['The shells are for our trench', 1], ['Our people are in the wagon with the boards', 1]],
    };
  },
};
const xyz = (p) => ({ x: p[0], y: p[1], z: p[2] });
const G_full = (S) => {
  S.G.ops.full = true; // see what it did
};
