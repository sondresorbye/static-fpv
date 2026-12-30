// THE TRAIN, the second half: the coupling, the searchlight, the engine, and how it ends. The first half and what they share is in train.js.
import { clamp, smooth } from '../util.js';
import { R, rr } from './stage.js';
import { PTS, SPUR, BEND, STATION } from './railway.js';
import { HATCH } from './rolling.js';
import { RailCar } from './railcar.js';
import { Wreck } from './wreck.js';
const BRAKE = 0.36, // m/s2: how a wagon slows down when its air hose has been torn off
  ROOM = 16, // metres between the train and the loose wagon that they need to throw the points
  DARK = 3560, // where the front of the train is when he must have got to the engine
  xyz = (p) => ({ x: p[0], y: p[1], z: p[2] });
// A point on a wagon, as something that can be followed
const spot = (S, c, x, y, z) => ({
  get p() {
    return S.train.world(S.train[c], x, y, z);
  },
  get x() {
    return this.p[0];
  },
  get y() {
    return this.p[1];
  },
  get z() {
    return this.p[2];
  },
});
export const hook = (S, end) => {
  const c = S.train.slat; // the coupling in front of the men, or the one behind them
  return S.train.world(c, 0, 1.05, end * (c.len / 2 + 0.575));
};
// ---- part 3 ----
// What happens if the wagon is let go now: 'early' it stops before the points, 'late' there is no gap yet when it gets there
export function roll(S) {
  const T = S.train,
    v = T.v,
    d = PTS - T.head(T.slat),
    t = Math.sqrt((2 * ROOM) / BRAKE),
    a = d - ((v * v) / (2 * BRAKE) - 12), // metres left until it may be let go
    b = d - (v * t - ROOM); // and until it is too late
  return { now: a > 0 ? 'early' : b < 0 ? 'late' : 'now', a, b };
}
export function loose(S, dt) {
  for (const f of new Set(S.train.cars.map((c) => c.free).filter(Boolean))) {
    if (f.still) continue;
    const d = f.spur ? PTS + SPUR - 4 - (f.s - f.c.off + f.c.len / 2) : 1e9;
    f.v = Math.max(0, f.v - (d < SPUR - 4 ? Math.max(BRAKE, (f.v * f.v) / (2 * Math.max(0.2, d))) : f.c.name === 'rear' ? 1.1 : BRAKE) * dt);
    if (d < 0.3 || f.v < 0.02) (f.v = 0), (f.still = f.spur ? d < 1 : true);
    f.s += f.v * dt;
  }
}
// The wagon with our people stands in the siding already
export function home(S) {
  const T = S.train,
    f = T.cut(T.slat);
  f.spur = f.still = true;
  f.v = 0;
  f.s = PTS + SPUR - 4 + T.slat.off - T.slat.len / 2;
}
function sentries(S) {
  const T = S.train;
  for (const [x, z] of [[-0.85, 5.5], [0.9, -4.2]]) {
    const a = S.stage.man(T.bare.x, T.bare.z, {});
    a.ride({ o: T.bare.o, get yaw() { return T.bare.yaw; } }, x, 1.24, z, 'aim', Math.PI);
    a.on.reach = 11.5; // they look down on the coupling, not along the wagon behind it
    S.guards.push(a);
  }
}
// Three of ours at the lever
export function crew(S) {
  S.crew = [[-6.2, 0.5], [-7.6, -3], [-8.8, 5]].map(([r, ds], i) => {
    const p = S.line.at(PTS + ds, r),
      a = S.stage.man(p.x, p.z, { own: 1, yaw: p.yaw + Math.PI });
    a.rest = i ? 'kneel' : 'call';
    return a;
  });
}
// A clip in which the train drives on while the mission stands still. keep: put everything back afterwards
const drive = (S, o, keep = true) => {
  const T = S.train,
    C = () => S.car,
    was = { s: T.s, v: T.v, t: T.t },
    c0 = S.car && { s: S.car.s, v: S.car.v, yaw: S.car.yaw, dip: S.car.dip, t: S.car.t },
    set = () => {
      T.place();
      if (C()) C().place();
      for (const a of S.stage.actors) if (a.on) a.seat(0, { active: false });
      for (const g of T.guns) if (g.alive && g.man) g.man.idle();
    };
  return {
    live: 1,
    moves: 1,
    look: 'day',
    see: () => ({
      set() {},
      step(dt, t) {
        T.t += dt;
        T.s += T.v * dt;
        loose(S, dt);
        T.rag.step(T.t);
        if (C()) C().step(dt), C().aim(dt, { p: [0, -99, 0], active: false });
        set();
        S.dress(S, dt);
        o.step && o.step(dt, t);
      },
      end() {
        if (!keep) return;
        Object.assign(T, was);
        if (c0 && C()) Object.assign(C(), c0);
        set();
      },
    }),
    ...o,
  };
};
// the light of the engine from inside the open door
const heat = (S) => S.sky.glow.add(...S.train.world(S.train.engine, HATCH.x - 0.7, HATCH.y - 0.35, HATCH.z + S.train.v / 60), 0.75, [0.13, 0.04, 0.008], 0.4);
const beside = (S, c, x, y, z) => S.train.world(S.train[c], x, y, z);
export const CLIPS = {
  cut: (S) => {
    const end = S.train.slat.len / 2 + 0.6;
    return drive(S, {
      len: 5,
      title: 'The coupling',
      keys: () => [
        [0, beside(S, 'slat', 17, 9, 17), beside(S, 'slat', 0, 1.8, 3), 0.46],
        [2.6, beside(S, 'slat', 9, 4.6, 15), beside(S, 'slat', 0, 1.6, end), 0.4],
        [5, beside(S, 'slat', 6.4, 3.4, 12.5), beside(S, 'slat', 0, 1.1, end), 0.3],
      ],
      spots: [
        { u: spot(S, 'slat', 0, 2.4, 0), r: 4.4, up: 1.4, t: 0.5, col: 'own', text: 'Our people', to: [-60, -56] },
        { u: spot(S, 'slat', 0, 1.05, end), r: 0.8, up: 0, t: 2.2, col: 'goal', text: 'Cut it here, in the curve', to: [50, -70] },
      ],
      cues: [[0.3, () => S.say('tn.next')]],
    });
  },
  light: (S) => {
    const T = S.train,
      s0 = S.car.s;
    S.car.s = T.tail(T.bare) - 70;
    return drive(S, {
      len: 5.5,
      title: 'The other track',
      keys: () => [
        [0, beside(S, 'bare', 13, 7, -34), beside(S, 'bare', 3, 2, -62), 0.46],
        [2.6, beside(S, 'bare', 15, 9, -26), beside(S, 'bare', 3, 3, -47), 0.5],
        [5.5, beside(S, 'bare', -16, 9.5, -22), beside(S, 'open', 0, 1, 2), 0.5],
      ],
      step: () => {
        S.car.s += 0.13;
      },
      spots: [{ u: S.car.u, r: 3.2, up: 2, t: 0.7, col: 'foe', text: 'Searchlight', to: [46, -60] }],
      cues: [[0.3, () => S.say('tn.l.light')]],
      s0,
    });
  },
  engine: (S) =>
    drive(S, {
      len: 5,
      title: 'The engine',
      step: () => heat(S),
      keys: () => [
        [0, beside(S, 'engine', 14, 8, -19), beside(S, 'engine', 0, 2, 2), 0.46],
        [2.6, beside(S, 'engine', 8.5, 4.6, -10), beside(S, 'engine', 1, 2.3, HATCH.z), 0.36],
        [5, beside(S, 'engine', 6.6, 3.5, -7), beside(S, 'engine', 1.2, 2.4, HATCH.z), 0.27],
      ],
      spots: [{ u: spot(S, 'engine', HATCH.x, HATCH.y, HATCH.z), r: 0.95, up: 0, t: 1.1, col: 'goal', text: 'Open door', to: [54, -64] }],
      cues: [[0.3, () => S.say('tn.e.door')]],
    }),
};
// Our people roll in under the trees. The time until the wagon is there is left out.
const HOME = (S) => {
  const T = S.train,
    f = T.slat.free;
  for (let i = 0; i < 3000 && f.s - f.c.off + f.c.len / 2 < PTS - 26 && f.v > 0.5; i++) {
    loose(S, 1 / 60);
    T.s += T.v / 60;
  }
  T.place();
  S.car.wake(T.tail(T.bare) - 60);
  if (S.m.car === 0) S.car.gone();
  const at = (ds, r, y) => {
    const p = S.line.at(PTS + ds, r, y);
    return [p.x, p.y, p.z];
  };
  return drive(
    S,
    {
      len: 7.5,
      title: 'The points',
      keys: () => [
        [0, at(16, -19, 3.4), at(-14, -2, 1.6), 0.5],
        [3.4, at(20, -21, 3.8), at(4, -3.4, 1.4), 0.5],
        [7.5, at(24, -24, 4.4), [T.slat.x, T.slat.y + 1.6, T.slat.z], 0.44],
      ],
      spots: [{ u: spot(S, 'slat', 0, 2.4, 0), r: 4.4, up: 1.4, t: 1.4, col: 'own', text: 'Our people', to: [44, -58] }],
      cues: [[2.6, () => S.say(S.m.freed > 5 ? 'tn.c.seven' : 'tn.c.five')]],
    },
    false,
  );
};
// The end, seen from the field. The game goes on in it: the wreck moves in Train.step()
const END = (S) => {
  const T = S.train,
    W = S.G.world,
    w = T.crash,
    at = (a, b, h) => {
      const [x, z] = w.to(a, b);
      return [x, W.height(x, z) + h, z];
    },
    along = (keys) => (t) => {
      let i = 0;
      while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
      const [t0, a] = keys[i],
        [t1, b] = keys[i + 1],
        k = smooth(t0, t1, t);
      return a.map((v, n) => v + (b[n] - v) * k);
    },
    look = along([[2.2, [0, 0, 0]], [6.2, at(26, 10, 2)], [15, at(18, 11, 3)], [30, at(16, 12, 3)]]);
  return {
    len: 46,
    min: 9,
    fov: 0.52,
    from: along([[0, at(74, 40, 4.5)], [2.6, at(80, 45, 6)], [6.5, at(76, 62, 12)], [15, at(66, 82, 21)], [30, at(40, 98, 32)]]),
    // first the engine, then all of it
    to: (t) => {
      const k = smooth(2.2, 6.2, t),
        e = w.eye,
        l = k > 0 ? look(Math.max(6.2, t)) : e;
      return e.map((v, n) => v + (l[n] - v) * k);
    },
  };
};
// ---- where the drones come from ----
// one place on the line, or the first of several that has a free way
function from(S, list) {
  let b = null;
  for (const [s, r, y, v = 17] of list) {
    const p = S.line.at(s, r, y),
      yaw = p.yaw + Math.PI,
      h = Math.max(1.6, p.y - S.G.world.height(p.x, p.z)),
      l = S.G.ops.launch.lane(p.x, p.z, yaw, v, h),
      o = { x: p.x, z: p.z, yaw, v, h };
    if (!l) continue;
    if (!b || l.cost < b.c) (b = { c: l.cost, o });
    if (l.cost < 1) break;
  }
  const p = S.line.at(list[0][0], list[0][1], list[0][2]);
  return b ? b.o : { x: p.x, z: p.z, yaw: p.yaw + Math.PI, v: 17, h: 8 };
}
const metres = (n) => Math.max(0, Math.round(n / 10) * 10) + ' m';
const task = (S, text, ...more) => (S.G.obj = [[{ toString: text }, () => ''], ...more]);
// It knows about where he is, from the sound: it drives abreast of the next low place in front of him, and the beam goes slowly from end to
// end of it and a little past. He has to cross right behind the light, or get past while it looks at the walls beside it.
function search(S) {
  const T = S.train,
    C = S.car,
    low = ['bare', 'crates', 'front'];
  let i = 1,
    loud = 0,
    was = null; // where he was along the train, and for how long he has been in a hurry
  const seen = () => C.last && C.t - C.seen < 1.4 && !S.G.q.dead;
  C.goal = (dt = 1 / 60) => {
    const q = S.G.q,
      z = q.dead ? null : T.near(q.p);
    if (seen()) return clamp(T.near(C.last), T.tail(T.bare) - 12, T.s - 4);
    // they hear a drone that never stops, and know where it will come out. Then the light goes to the next gap and waits for him there
    const v = z !== null && was !== null ? (z - was) / Math.max(dt, 1e-3) - T.v : 0;
    was = z;
    loud = clamp(loud + (v > 4.5 && v < 60 ? dt : -4 * dt), 0, 4.8);
    if (z !== null) i = low.findIndex((c) => T.head(T[c]) > z + 1.5);
    if (i < 0) i = 2;
    return T.at(T[low[i]]) + 1.5;
  };
  C.look = (t) => {
    if (loud > 3.9) return T.world(T[low[i]], -5, 1, -T[low[i]].len / 2 + 4);
    const u = Math.sin(t * 0.62),
      h = T[low[i]].len / 2;
    return T.world(T[low[i]], -8, -0.6, u * (h + (u < 0 && !i ? 0 : 20))); // behind the last wagon there is nothing it can see him against
  };
}
// Behind the engine, with the light along the side where the door is
function guard(S) {
  const T = S.train,
    C = S.car;
  C.goal = () => T.at(T.engine) - 32;
  C.look = (t) => {
    const u = Math.sin(t * 0.8);
    return u > -0.35 ? T.world(T.engine, 3.6 + u, 2.4, -6 + 8 * u) : T.world(T.van1, -6, 6, 0); // now and then over the roofs
  };
}
export const watch = (S, id) => (id === 'engine' ? guard(S) : search(S));
export const ENDING = [
  {
    // THE COUPLING. Wait for the place, hang on under fire, and hit a thing the size of a bucket between two wagons.
    id: 'cut',
    name: 'the coupling',
    cp: true,
    drones: 2,
    set(S) {
      S.launch = () => S.nearby('bare', 22);
    },
    *run(S) {
      const T = S.train;
      S.launch = () => S.nearby('bare', 22);
      S.snd.music('tense');
      S.marks = [];
      for (const a of S.guards) if (a.on) a.on.reach = 14; // the middle of our people's wagon is out of sight for both ends
      sentries(S);
      const state = () => roll(S);
      // how far it is to the curve depends on how fast the train goes, and that changes. On the screen it only goes down
      let far = 1e9;
      const near = () => (far = Math.min(far, state().a));
      let done = null;
      // the two couplings, as things that break
      const front = S.stage.prop({ x: 0, y: -99, z: 0, r: 1.55, name: 'Coupling', hit: () => (done = state().now) }),
        back = S.stage.prop({ x: 0, y: -99, z: 0, r: 1.55, name: 'Coupling', hit: () => {
          T.cut(T.rear);
          S.m.alone = 1;
          for (const a of S.guards) if (a.on && a.on.v.o === T.rear.o) a.on.pose = 'crouch';
          S.say('tn.c.rear', { now: 1 });
        } });
      S.stage.moves.push(() => {
        const a = hook(S, 1),
          b = hook(S, -1);
        Object.assign(front, xyz(a));
        Object.assign(back, xyz(b));
        return S.beat.id !== 'cut' || S.train !== T;
      });
      S.onLost = (L) => {
        if (L.boom && L.why !== 'shot' && !done && !S.lostIt && T.on(L.p, 0.7) === T.slat && Math.min(...[1, -1].map((e) => dist(hook(S, e), L.p))) > 1.6) S.lose('ours');
      };
      S.mark(() => !done && { ...xyz(hook(S, 1)), label: state().now === 'now' ? 'Cut here' : 'Coupling' }, () => !done && !T.rear.free && { ...xyz(hook(S, -1)), label: 'Guards', side: 1 });
      task(S, () => (state().now === 'now' ? 'Cut the coupling now' : 'Stay close, wait for the curve'), [{ toString: () => (state().now === 'now' ? 'Too late in' : 'Curve in') }, () => metres(state().now === 'now' ? state().b : near())]);
      if (!S.due) S.say('tn.next', { gap: 0.4 });
      S.say('tn.c.where', { old: 7 });
      S.go(
        (function* () {
          yield () => state().now === 'now';
          if (!done) S.say('tn.c.now', { now: 1 }), S.snd.music('pulse');
        })(),
      );
      yield () => done || state().now === 'late';
      if (!done) return S.lose('late'), yield 99;
      if (done !== 'now') return S.lose(done), yield 99;
      const f = T.cut(T.slat);
      f.spur = true;
      S.m.freed = S.m.alone ? 7 : 5;
      S.marks = [];
      S.wait = true;
      S.onLost = null;
      S.cease = true;
      task(S, () => '');
      S.say('tn.c.loose', { now: 1 });
      yield 1.9;
      S.show(HOME(S));
      yield 0.1;
      yield S.said;
      S.m.s = clamp(T.s, 2790, 2830);
      T.s = S.m.s;
      T.place();
      S.sky.to(S.night, 0.02); // it was a long way to the siding
      S.wait = S.cease = false;
    },
  },
  {
    // THE SEARCHLIGHT. From shadow to shadow along the train.
    id: 'light',
    name: 'the searchlight',
    cp: true,
    drones: 3,
    set(S) {
      S.launch = () => from(S, [[S.train.tail(S.train.bare) - 30, -2.1, 3.2]]);
    },
    *run(S) {
      const T = S.train;
      S.launch = () => from(S, [[T.tail(T.bare) - 30, -2.1, 3.2], [T.tail(T.bare) - 34, 0, 3.6], [T.tail(T.bare) - 40, -2.1, 5]]);
      S.sky.to(S.night, 5);
      S.snd.music('tense');
      T.k = 0.76; // slower than it was: this is one part with the engine now, and there must be time for both
      S.live = 0.7;
      for (const a of S.guards) if (a.on) a.on.reach = 9; // they see no more than he does
      search(S);
      S.dark = () => {
        S.m.car = 0;
        S.G.ops.full = true;
        S.say('tn.l.dead', { now: 1 });
      };
      let n = 0;
      S.found = () => S.aside(n++ % 2 ? 'tn.l.seen.2' : 'tn.l.seen.1', 12);
      const gate = () => T.world(T.engine, -5, 2.2, 0);
      S.mark(() => ({ ...xyz(gate()), label: 'Engine' }), () => S.car.alive && { x: S.car.u.x, y: S.car.u.y + 6.2, z: S.car.u.z, u: S.car.u, label: 'Searchlight', side: 1 });
      task(S, () => (S.car.hot ? 'Get out of the light' : 'Get to the engine'), [{ toString: () => 'To the open fields' }, () => metres(DARK - T.s)]);
      if (!S.due) S.say('tn.l.light', { gap: 0.3 });
      S.say('tn.l.how', { old: 9 });
      let t = 0;
      yield () => {
        const q = S.G.q,
          l = T.local(T.engine, q.p);
        t = !q.dead && l[2] > -7 && l[2] < 22 && l[0] < 1 && l[0] > -11 && l[1] > -5 && l[1] < 7 ? t + 1 / 60 : 0;
        return t > 0.35;
      };
      S.note('at the engine');
      S.say('tn.l.there', { now: 1 });
      S.m.s = clamp(T.s, 3400, 3440);
    },
  },
  {
    // THE ENGINE. No checkpoint: getting there wins nothing, hitting it does. One open door, on the side of the other track, in the last curve.
    id: 'engine',
    name: 'the engine',
    drones: 3,
    set(S) {
      S.launch = () => from(S, [[S.train.tail(S.train.van2) - 6, -6.2, 2.8]]);
    },
    *run(S) {
      const T = S.train;
      S.launch = () => from(S, [[T.tail(T.van2) - 6, -6.2, 2.8], [T.tail(T.van2) - 9, -7, 2.4], [T.tail(T.van3), -11, 3]]);
      S.snd.music('pulse');
      T.k = S.m.slow ? 0.62 : 0.9;
      S.live = 0.95;
      S.found = null;
      for (const a of S.guards) if (a.on) a.on.reach = 16;
      if (S.car.alive) guard(S);
      const mid = () => T.at(T.engine),
        bend = () => mid() > BEND[0] - 4 && mid() < BEND[1] + 2;
      let won = false,
        armed = 0,
        ajar = T.door();
      const door = S.stage.prop({ x: 0, y: -99, z: 0, r: 1.4, name: 'Engine room', hit: () => {
        if (bend()) return void (won = true);
        if (!S.m.slow) {
          S.m.slow = 1;
          T.k = 0.62;
          S.fire = S.stage.burn(0, 0, 0.9, 0, 1e9, 14);
          S.say('tn.e.slow', { now: 1 });
        } else S.say('tn.e.wait', { now: 1 });
        armed = S.t + 0.5; // it is still open
      } });
      S.stage.moves.push((dt) => {
        const p = T.world(T.engine, HATCH.x, HATCH.y, HATCH.z);
        Object.assign(door, xyz(p));
        if (!door.live && !won && S.t > armed) door.live = true;
        if (S.fire) Object.assign(S.fire, { x: p[0], y: p[1], z: p[2] });
        // it is heard as well as seen: a squeak when it starts to swing, a bang when it shuts
        const u = T.door();
        if (u < 0.02 && ajar >= 0.02) S.snd.clank(...p, 0.8);
        else if ((u > 0.02 && ajar <= 0.02) || (u < 0.9 && ajar >= 0.9)) S.snd.creak(...p, 0.45);
        ajar = u;
        // hot air out of it, and the light of the fire inside
        heat(S);
        if (R() < dt * 14) S.G.fx.emit(p[0], p[1] + 0.5, p[2], Math.sin(T.engine.yaw) * T.v * 0.7, rr(1, 2.4), Math.cos(T.engine.yaw) * T.v * 0.7, 0.4, 1.7, rr(0.7, 1.4), [0.16, 0.14, 0.13], [0.2, 0.19, 0.18], 0.35, { drag: 1.5, wind: 0.8 });
        return S.beat.id !== 'engine' || S.train !== T || T.crash;
      });
      S.onLost = (L) => {
        S.note('door ' + T.local(T.engine, L.p).map((n, i) => (n - [HATCH.x, HATCH.y, HATCH.z][i]).toFixed(1)));
        if (L.boom && !won && door.live && T.on(L.p, 0.5) === T.engine) S.aside('tn.e.armor', 6);
      };
      S.mark(() => !won && { ...xyz(T.world(T.engine, HATCH.x, HATCH.y, HATCH.z)), label: 'Open door' }, () => S.car.alive && { x: S.car.u.x, y: S.car.u.y + 6.2, z: S.car.u.z, u: S.car.u, label: 'Searchlight', side: 1 });
      task(S, () => (bend() ? 'Hit the open door now' : 'Hit the open door in the curve'), [{ toString: () => (bend() ? 'To the station' : 'To the curve') }, () => metres(bend() ? BEND[1] - mid() : BEND[0] - mid())]);
      if (!S.due) S.say('tn.e.door', { gap: 0.4 });
      S.say('tn.e.curve', { old: 9 });
      S.go(
        (function* () {
          yield bend;
          S.snd.music('rise');
          if (!won) S.say('tn.e.now', { old: 2 });
        })(),
      );
      yield () => won || mid() > BEND[1] + 4;
      if (!won) return S.lose('station'), yield 99;
      S.marks = [];
      S.onLost = null;
      S.wait = S.cease = S.hush = S.mute = true; // not a word about the drone while the train comes off
      task(S, () => '');
      S.q.length = 0;
      S.G.msgs.length = 0;
      S.G.showMsgs();
      S.snd.music('hush');
      T.crash = new Wreck(T);
    },
  },
  {
    id: 'end',
    name: 'the last curve',
    *run(S) {
      S.wait = S.cease = S.hush = S.mute = true;
      const T = S.train;
      if (!T.crash) (T.s = 3735), T.place(), (T.crash = new Wreck(T)); // begun here, without what comes before
      const C = S.car;
      for (const a of S.stage.actors) if (a.on) a.m.gone = true;
      if (C.alive) {
        // it brakes, and turns its light on what is left
        const at = C.s + 14;
        C.goal = () => at;
        C.look = () => T.crash.eye;
      }
      const done = S.shot(END(S));
      yield () => T.crash.t > 14.6 || done();
      // three seconds of nothing, and then somebody has to say something
      S.snd.music('dawn');
      S.say('tn.end.1', { gap: 1.2 });
      S.say('tn.end.2', { gap: 1.1 });
      S.say('tn.end.3', { gap: 1.4 });
      yield S.said;
      // a red light goes slowly along the burning wagons, stops, and turns towards us
      if (S.view) {
        const W = S.G.world,
          on = (a) => {
            const [x, z] = T.crash.to(a, 13);
            return [x, W.height(x, z) + 7, z];
          };
        yield 0.8;
        S.red.fly((t) => on(-14 + 4.6 * Math.min(t, 9) - Math.max(0, 2 - t) ** 2 * 5));
        yield [() => !S.view, 5];
        S.say('tn.counting', { gap: 0.4 });
        yield [() => !S.view, 7.4];
        yield [S.said, 3];
      }
      S.over = true;
      yield 99;
    },
  },
];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// ---- how it is lost ----
export const FAILS = {
  early: ['The wagon stopped on the hill, below their post.', 'Wait for the curve. It has to roll all the way to the points.'],
  late: ['The wagon with our people went past the points.', 'Be in place before the curve, and cut at once.'],
  ours: ['You hit the wagon with our people in it.', 'The coupling is in the gap in front of their wagon.'],
  dark: ['The train reached the open fields with its engine guarded.', 'Move while the light is on another wagon.'],
  station: ['The train reached the station.', 'The open door is on the left. Come in from the side.'],
};
// where the picture is taken from, by reason. Otherwise the camera stands in the other track, see fail() in train.js
export function view(S, id) {
  const T = S.train,
    L = S.line,
    e = T.engine;
  if (id === 'early') {
    // on the wagon that is left behind. The train goes, and the lamp of the post finds it
    const f = T.cut(T.slat);
    f.v = Math.min(f.v, 7);
    return { at: () => T.world(T.slat, 0, 2, 0), hit: 2.6, bang: null, cam: { on: { get x() { return T.slat.x; }, get y() { return T.slat.y; }, get z() { return T.slat.z; }, get yaw() { return T.slat.yaw; } }, offset: [1.1, 4.6, -3], look: () => T.world(T.bare, 0, 1, 0), shake: 0.03 } };
  }
  if (id === 'ours') {
    const p = T.world(T.slat, 11, 3.4, -4);
    return { at: () => T.world(T.slat, 0, 2, 0), hit: 1.5, bang: null, cam: { on: { get x() { return p[0]; }, y: p[1], z: p[2] }, offset: [0, 0, 0], look: () => T.world(T.slat, 0, 2, 0), shake: 0.05 } };
  }
  if (id === 'station') {
    // from the platform: she comes in, and she stops
    T.halt = STATION + 20;
    const p = L.at(STATION + 30, 5.6, 2.7);
    return { at: [p.x, p.y, p.z], hit: 3, bang: null, cam: { on: { x: p.x, y: p.y, z: p.z }, offset: [0, 0, 0], look: () => [e.x, e.y + 2, e.z], shake: 0.03 } };
  }
  return null;
}
export { RailCar, home as sided, PTS };
