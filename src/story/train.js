// THE TRAIN. Day 15, dusk. Ammunition for the attack on our trench goes by rail, and must not reach the station. The page about the whole
// mission is docs/train.md. Here is what all of it shares, and the first half: the open wagon, and the two guns that cover each other.
// The coupling, the searchlight, the engine and the end are in trainend.js, the rail car in railcar.js, the derailment in wreck.js.
// The line is in railway.js, the train in rolling.js. s is always metres along the line, and the train drives towards higher s.
import { RedLight } from './redlight.js';
import { clamp, lerp, smooth, Geo } from '../util.js';
import { R, rr } from './stage.js';
import { Line, VIA, LAT, GAL, TRE, TRACK } from './railway.js';
import { Train } from './rolling.js';
import { ENDING, CLIPS, FAILS as LOST, RailCar, view, crew, loose, sided, watch } from './trainend.js';
const DAY = { top: [0.035, 0.062, 0.15], hor: [0.86, 0.36, 0.13], air: [0.3, 0.19, 0.15], sun: [1, 0.5, 0.22], sky: [0.6, 0.72, 1], i: 4.2, h: 0.8, fog: 0.0012, cov: 0.1, cum: 0.5, wisp: 0.9, cl: [0.36, 0.26], az: -1.95, el: 0.095, wind: 2.4, turb: 0.3, exp: 1.0, sat: 1.05 },
  SKY = {
    dusk: { sun: [1, 0.52, 0.24], i: 4.4, sky: [0.62, 0.74, 1], h: 0.95, fog: [0.3, 0.19, 0.13], d: 0.0011, mist: 0.12, exp: 1.05, tint: [1, 1, 1], murk: 1e9 },
    late: { sun: [1, 0.42, 0.17], i: 3.1, sky: [0.5, 0.64, 1], h: 0.95, fog: [0.19, 0.135, 0.12], d: 0.0013, mist: 0.16, exp: 1.2, tint: [0.9, 0.9, 1], murk: 1e9 },
    night: { sun: [0.55, 0.66, 1], i: 0.42, sky: [0.4, 0.52, 1], h: 0.42, fog: [0.022, 0.028, 0.05], d: 0.0022, mist: 0.3, exp: 1.45, tint: [0.045, 0.075, 0.17], murk: 1e9 },
  };
const LOOKED = 1096, // where the front of the train is when it is too late to know what is on board
  LAST = TRE[1] + 30; // and when it is too late to stop the guns
const level = (S, a, b, c) => (S.G.set.danger > 1 ? c : S.G.set.danger < 1 ? a : b);
const FAILS = {
  load: ['The train reached the woods and nobody saw the load.', 'Fly low behind the open wagon, faster than the train.'],
  radio: ['Their radio reached the station.', 'He sits on the crates, right in front of the open wagon.'],
  guns: ['The train crossed the trestle with its guns.', 'Hit them from behind while they cannot turn.'],
  ...LOST,
  drones: ['You ran out of drones.', 'Use the train and the ground as cover.'],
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
  S.wait = true;
  S.note('failed ' + id);
  S.fail('tn.' + id, {
    at: [q.x, q.y, q.z],
    bang: null,
    hit: clamp(41 / T.v, 1.6, 2.7),
    cam: { on: { x: q.x, y: q.y, z: q.z }, offset: [0, 0, 0], look: () => [e.x, e.y + 2, e.z], shake: 0.05 },
    ...view(S, id),
    text,
    hint,
    say: id === 'drones' ? 'any.empty' : 'tn.f.' + id,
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
          if (g.id === 'in') S.inT = S.t;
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
// A man with a radio set in the middle of the crates wagon, and the mast he calls the station with
function radio(S) {
  const c = S.train.crates,
    g = new Geo(),
    a = S.stage.man(c.x, c.z, {}),
    y = 1.24; // the deck
  g.box(0, y + 0.3, 0.45, 0.62, 0.46, 0.36, '#3f4638').box(0, y + 0.34, 0.64, 0.4, 0.26, 0.03, '#15181a').box(0.17, y + 0.4, 0.66, 0.07, 0.07, 0.02, '#d9b25a');
  g.box(0, y + 0.04, 0.45, 0.9, 0.08, 0.6, '#6d5a3a').cyl(-0.42, y + 1.6, 0.45, 0.022, 3.2, '#22251f', 6);
  for (const h of [2.3, 2.75, 3.1]) g.box(-0.42, y + h, 0.45, 0.7 - (h - 2.3) * 0.4, 0.03, 0.03, '#22251f');
  const m = S.stage.mesh(g, [0, 0, 0, 0], { to: c.o });
  a.ride({ o: c.o, get yaw() { return c.yaw; } }, 0.1, y, -0.35, 'call', 0);
  S.guards.push(a);
  return S.stage.prop({
    name: 'Radio',
    x: 0,
    y: -99,
    z: 0,
    r: 2.7,
    live: false, // not before he has been through the wagon behind it
    hit() {
      S.calls = false;
      m.visible = false;
      if (a.alive) (a.m.alive = false), (a.m.by = 'drone');
      S.note('radio');
    },
  });
}
const bogieZ = (c) => c.len / 2 - 2.5;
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
  S.line.near(c);
  const h = e.len / 2;
  for (const [x, y, z, k] of [[-0.85, 1.75, h - 0.1, 1], [0.85, 1.75, h - 0.1, 1], [0, 3.42, h - 1, 1.3]]) {
    T.world(e, x, y, z, P);
    const front = (c.x - P[0]) * Math.sin(e.yaw) + (c.z - P[2]) * Math.cos(e.yaw) > 0;
    if (front && far > 9 && !(T.crash && T.crash.t > 1.1)) X.add(...P, clamp(far / 110, 0.22, 1.7) * k * clamp((far - 9) / 12, 0, 1), [5 * k, 4.2 * k, 2.7 * k], 0.25);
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
  // dust and grit that the wheels lift, close to the camera only, and sparks: brake blocks that hang, and flanges against the rail in a curve
  S.grit = (S.grit || 0) - dt;
  if (S.grit < 0) {
    S.grit = 0.04;
    const near = T.cars.filter((w) => T.speed(w) > 3 && !w.wr && Math.hypot(w.x - c.x, w.z - c.z) < 46),
      go = (w, x, y, z, k) => (T.world(w, x, y, z, P), [Math.sin(w.yaw) * T.v * k, Math.cos(w.yaw) * T.v * k]);
    for (const w of near) {
      const [a, b] = go(w, rr(-1.3, 1.3), 0.1, rr(-0.5, 0.5) * w.len, 0.5);
      F.emit(P[0], P[1], P[2], a, rr(0.3, 1.1), b, 0.4, 2, rr(0.6, 1.2), [0.26, 0.21, 0.16], [0.3, 0.25, 0.2], 0.12, { drag: 2 });
      // small stones that are thrown back
      const [e, f] = go(w, rr(0.9, 1.5) * (R() < 0.5 ? -1 : 1), 0.0, rr(-0.5, 0.5) * w.len, 0.25);
      F.emit(P[0], P[1], P[2], e + rr(-1.5, 1.5), rr(1, 3), f + rr(-1.5, 1.5), 0.025, 0.025, rr(0.3, 0.6), [0.2, 0.18, 0.16], [0.2, 0.18, 0.16], 1, { g: 9, fade: 0, wind: 0 });
    }
    for (const b of T.cars) {
      const hang = b === T.van2 || b === T.slat || b === T.rear || b === T.front,
        d = Math.hypot(b.x - c.x, b.z - c.z);
      if (!hang || d > 130 || T.speed(b) < 3 || T.crash) continue;
      // in showers, not evenly
      const n = Math.sin(S.t * 2.3 + b.sway * 7) + Math.sin(S.t * 5.9 + b.sway) > 0.1 ? 5 : 1;
      for (let i = 0; i < n; i++) {
        const [e, f] = go(b, b === T.van2 ? -0.95 : 0.92, 0.06, bogieZ(b) * (i % 2 ? 1 : -1), rr(0.45, 0.85));
        F.emit(P[0], P[1], P[2], e + Math.cos(b.yaw) * rr(-0.4, 1.8), rr(0.3, 2.6), f - Math.sin(b.yaw) * rr(-0.4, 1.8), 0.028, 0.012, rr(0.15, 0.55), [9, 5, 1.7], [4, 1, 0.2], 1, { add: 1, g: 9, fade: 0, wind: 0 });
      }
    }
  }
  // The rail joints. There is one every 12.5 m, and it is heard when a bogie runs over it: two beats, a gap, two beats. Close together
  // from the end of one wagon to the start of the next, and with a hollow boom on a bridge
  for (const w of T.cars) {
    const d = Math.hypot(w.x - c.x, w.y - c.y, w.z - c.z);
    if (d > 60 || w.wr) continue;
    w.joint ||= [];
    for (let i = 0; i < 2; i++) {
      const at = T.at(w) + (i ? -1 : 1) * bogieZ(w),
        n = Math.floor(at / 12.5);
      if (n === w.joint[i]) continue;
      const first = w.joint[i] === undefined;
      w.joint[i] = n;
      if (first) continue;
      T.world(w, 0, 0.3, (i ? -1 : 1) * bogieZ(w), P);
      const hol = S.line.built(at) ? 1 : 0;
      for (const [u, v] of [[0, 1], [1.84 / Math.max(6, T.v), 0.72]]) {
        S.snd.noise(...P, hol ? 260 : 520, hol ? 90 : 170, hol ? 0.2 : 0.085, 2.6 * v, 'lowpass', 1.6, 13, u, hol ? 0.6 : 0.2);
        if (d < 25) S.snd.tone(...P, 1240 * rr(0.97, 1.03), 1150, 0.05, 0.16 * v, 'triangle', 0, 9);
      }
    }
  }
  // steel on steel, all the time, and the air between him and the wagons
  S.rollT = (S.rollT || 0) - dt;
  for (const l of S.line.lamps) if (T.s > 3100) X.add(l[0], l[1], l[2], 0.42, [2.4, 1.6, 0.75], 0.5);
  if (T.crash) return void (S.snd.wind = 0.5);
  if (S.rollT < 0) {
    S.rollT = 0.24;
    let n = T.cars[0],
      d = 1e9;
    for (const w of T.cars) {
      const q = Math.hypot(...T.local(w, [c.x, c.y, c.z]).map((v, i) => (i === 2 ? Math.max(0, Math.abs(v) - w.len / 2) : v)));
      if (q < d) (d = q), (n = w);
    }
    const l = T.local(n, [c.x, c.y, c.z]);
    if (d < 160) {
      T.world(n, 0, 0.4, clamp(l[2], -n.len / 2, n.len / 2), P);
      S.snd.noise(...P, 330 + 12 * T.v, 330 + 12 * T.v, 0.55, 0.8, 'bandpass', 0.7, 16);
      S.snd.noise(...P, 2300, 2100, 0.55, 0.16, 'bandpass', 3, 8);
      if (R() < 0.12 && d < 40) S.snd.tone(...P, rr(1700, 2600), rr(1500, 2900), rr(0.3, 0.8), 0.07, 'triangle', 23, 12); // a flange in the curve
    }
    S.snd.wind = 0.4 + 0.8 * clamp(1 - d / 7, 0, 1);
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
  const gone = (S.m.dead || []).includes('front'); // nobody is left round a gun that has blown up
  for (const [c, x, z, yaw, pose] of [['crates', -1.05, 2.6, -1.4, 'sit'], ['crates', -1.05, -2.2, -1.7, 'sit'], ['pilot', 0.4, -3.6, 0.2], ['front', 1.05, 4.7, 1.6, 'aim'], ['front', -1.05, 4.7, -1.6, 'aim'], ['rear', 1.05, 4.2, 1.6, 'aim'], ['rear', -1.05, -4.1, -1.6, 'aim']]) {
    if (gone && c === 'front') continue;
    const a = S.stage.man(T[c].x, T[c].z, {});
    a.crew = c;
    a.ride({ o: T[c].o, get yaw() { return T[c].yaw; } }, x, 1.24, z, pose || 'kneel', yaw);
    a.on.reach = level(S, 20, 23, 23); // whoever hangs beside a gun wagon and waits gets to know them
    S.guards.push(a);
  }
}
function prisoners(S) {
  const T = S.train;
  S.ours = [];
  for (let i = 0; i < 7; i++) {
    const a = S.stage.man(T.slat.x, T.slat.z, { own: 1 });
    a.m.dug = 0.001;
    a.ride({ o: T.slat.o, get yaw() { return T.slat.yaw; } }, (i % 2 ? 1 : -1) * rr(0.95, 1.1), 1.24, [-5.4, -4.4, -3.4, -2.3, 2.5, 3.6, 5.0][i], ['call', 'wave', 'idle', 'wave', 'idle', 'call', 'wave'][i], (i % 2 ? 1 : -1) * 1.5);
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
// Before the start: the whole train on the viaduct, from the observer drone. It drives while the mission stands still, and is put back after it.
const FIRST = (S) => {
  const T = S.train,
    L = S.line,
    at = (ds, r, y) => {
      const p = L.at(T.s - T.len / 2 + ds, r, y);
      return [p.x, p.y, p.z];
    },
    keep = { s: T.s, v: T.v, t: T.t },
    ride = () => {
      T.place();
      for (const a of S.stage.actors) if (a.on) a.seat(0, { active: false });
      for (const g of T.guns) g.man && g.man.idle();
    };
  return {
    len: 7,
    title: 'The viaduct',
    look: 'day',
    live: 1,
    moves: 1, // the train goes on meanwhile
    see: () => ({
      set() {},
      step(dt) {
        T.t += dt;
        T.v = 16;
        T.s += T.v * dt;
        ride();
        T.rag.step(T.t);
        dress(S, dt);
      },
      end() {
        Object.assign(T, keep);
        ride();
      },
    }),
    keys: () => [
      [0, at(150, -44, 20), at(40, 0, -3), 0.5],
      [3.4, at(34, -52, 24), at(-8, 0, 0), 0.52],
      [7, at(-92, -30, 17), at(-30, 0, 1), 0.44],
    ],
    cues: [[0.3, () => (S.say('tn.there'), S.say('tn.below'), S.say('tn.open'), S.say('tn.door'))]], // the part does not say it when the clip is on its way
    spots: [
      { u: T.open, r: 4.6, up: 3.5, t: 1.6, col: 'goal', text: 'The open wagon', to: [40, -60] },
      { u: T.guns[0].v, r: 3, t: 0.7, col: 'goal', ink: 'foe', text: 'Gun wagon', to: [40, -46] },
      { u: T.guns[1].v, r: 3, t: 3.6, col: 'goal', ink: 'foe', text: 'Gun wagon', to: [-40, -46] },
    ],
  };
};
// What is on board: after the radio, and only when he comes straight from it
function* boards(S) {
  const T = S.train;
  // The radio is gone, and that was the checkpoint. What is left is to look, and that costs nobody anything: there is always one more drone,
  // and it starts beside the boards.
  // S.wait must stay off here, it would hold that drone back
  let looking = true;
  S.stage.moves.push(() => ((S.G.left = Math.max(S.G.left, looking ? 1 : 0)), !looking || S.train !== T));
  S.launch = () => beside(S, 'slat', 10);
  S.marks = [];
  goal(S, '');
  yield 0.8;
  S.say('tn.trench', { gap: 0.4 });
  const up = () => !S.G.q.dead && !S.G.lost && !S.G.ops.launch.hold;
  yield [up, 12];
  S.cease = true; // neither gun fires along its own wagons at somebody who hangs beside them
  yield [S.said, 3];
  // and the wagon behind it: a moment beside the boards
  goal(S, 'Look between the boards');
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
  yield [look, 14];
  S.say('tn.hands', { now: 1, gap: 0.9 });
  S.say('tn.ours', { gap: 0.5 });
  yield S.said;
  looking = S.cease = false;
}
export const TRAIN = {
  id: 'train',
  name: 'The Train',
  line: 'Ammunition for the attack, and it does not stop.',
  brief: 'Day fifteen, dusk. The river stopped their vehicles, so they send the shells by rail. The train has left, and it is on its way to the guns that will fire at our trench tomorrow. It has to be stopped before the station. Stay below the rails: the guns on it cannot look down.',
  base: { x: 450, z: -500, yaw: 0 },
  range: 80,
  hit: 0.9,
  grain: 0.55,
  up: 42, // at 70 km/h he leans so far forward that a flatter camera sees nothing but sleepers
  was: { engine: 'light' }, // parts that are no checkpoint any more, in saved games
  clips: { open: FIRST, ...CLIPS },
  pulse: { hunt: 'weak', last: 'weak' },
  build(S, id) {
    S.red = new RedLight(S);
    const m = S.m;
    m.dead ||= [];
    S.lostIt = null;
    S.lay = null;
    S.car = S.fire = S.dark = S.found = null;
    const part = ['open', 'hunt', 'last', 'cut', 'light', 'engine', 'end'].indexOf(id);
    if (part > 2) m.dead = ['front', 'rear'];
    S.night = SKY.night;
    S.dress = dress;
    S.nearby = (c, back) => beside(S, c, back);
    S.lose = (why) => fail(S, why);
    S.newcar = () => {
      S.car = new RailCar(S.train, { s: S.train.at(S.train.crates) + 4 });
      S.stage.undo.push(() => S.car && S.car.lamp.dispose());
      if (S.m.car === 0) S.car.gone();
    };
    S.sky.start(DAY, part < 1 ? SKY.dusk : part < 4 ? SKY.late : SKY.night);
    S.line = new Line(S);
    S.line.build();
    m.s ??= { open: 228, hunt: 905, cut: 2140, light: 2810, engine: 3400, end: 3700 }[id] ?? 1290; // the last gun: past the lattice, so that only the gallery is left
    if (id === 'light' && m.s > 2900) m.s = 2810; // saved at the engine, when that was a checkpoint of its own
    S.train = new Train(S, S.line, { s: m.s, dead: m.dead });
    if (id !== 'open') S.train.v = S.train.want();
    guards(S);
    prisoners(S);
    crew(S);
    S.newcar();
    if (part > 3) sided(S), S.train.place(), watch(S, id);
    else S.car.sleep();
    S.snd.ambience({ birds: 0.15, wind: 0.5, muffle: 0 });
    S.cease = S.hush = false;
    S.struck = (g, why) => {
      if (why === 'shield') S.say('tn.shield', { old: 4 }), (S.knows = true);
      else if (why === 'low') S.say('tn.under', { old: 4 });
      else if (why === 'side') S.say('tn.l.side', { old: 4 });
    };
    S.down = (g) => {
      for (const a of S.guards) if (g && g.name === 'front' && a.crew === 'front') a.m.alive = false, (a.m.gone = true);
      G_full(S);
    };
  },
  tick(S, dt) {
    const T = S.train;
    if (!T) return;
    loose(S, dt);
    T.step(dt);
    if (S.car) S.car.step(dt);
    dress(S, dt);
    // one message at a time: the last one
    const M = S.G.msgs;
    if (M.length > 1) M.splice(0, M.length - 1), S.G.showMsgs();
    S.G.threats.plan.hit = level(S, 0.8, 1.08, 1.2);
    if (S.lostIt || S.over || S.failed) return;
    const L = S.G.lost;
    if (S.beat.id === 'open' && T.s > LOOKED && !S.seen) fail(S, 'load');
    else if (S.beat.id === 'open' && S.calls && T.s > S.late) fail(S, 'radio');
    else if (alive(S).length && T.s > LAST) fail(S, 'guns');
    else if (S.beat.id === 'light' && T.s > 3560) fail(S, 'dark');
    else if (S.G.left <= 0 && !S.wait && L && L.t > 0.9 && !S.next) fail(S, 'drones');
  },
  skip(S, id) {
    S.m.s = null;
    S.m.dead = id === 'last' ? ['rear'] : [];
    if (id === 'light' || id === 'engine' || id === 'end') S.m.freed ??= 5;
    delete S.m.s;
  },
  beats: [
    {
      // CATCH IT. Low beside the train, in over the bare wagon, through the open one.
      id: 'open',
      name: 'the open wagon',
      cp: true,
      drones: 2,
      set(S) {
        const p = S.line.at(82, 62);
        let n = 0;
        S.launch = () => (n++ ? beside(S, 'bare', 34) : { x: p.x, z: p.z, yaw: p.yaw + Math.PI - 0.34, v: 16, h: 5 });
      },
      *run(S) {
        const T = S.train;
        S.seen = S.calls = false;
        S.radio = radio(S);
        S.snd.music('tense');
        S.place('The Train', 'Day fifteen, 19:40.');
        const row = through(S);
        S.row = row;
        S.mark(() => !row.done && { ...xyz(T.world(T.open, 0, 4.6, -T.open.len / 2)), label: 'Open wagon' });
        goal(S, 'Fly through the open wagon', ['To the woods', () => metres(LOOKED - T.s)]);
        // all four in one place, so that they come in this order: in the film, or here when there is none
        if (!S.due) S.say('tn.there', { gap: 0.2 }), S.say('tn.below', { old: 8, gap: 0.3 }), S.say('tn.open', { old: 12 }), S.say('tn.door', { old: 12 });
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
        // The way in is behind him. What counts is right in front: the man on the crates who calls the station
        S.late = Math.max(LOOKED + 60, T.s + 380);
        S.calls = S.radio.live = true;
        S.stage.moves.push(() => (Object.assign(S.radio, xyz(T.world(T.crates, 0, 2, 0))), !S.calls || S.train !== T));
        S.mark(() => S.calls && { ...xyz(T.world(T.crates, 0, 4.4, 0)), label: 'Radio' });
        goal(S, 'Hit the radio on the crates', ['He gets through in', () => metres(S.late - T.s)]);
        S.say('tn.radio', { gap: 0.2 });
        S.seen = true;
        S.G.left = Math.max(S.G.left, 2);
        S.launch = () => beside(S, 'crates', 14); // the next one starts abreast of him, lower than the guns reach
        yield () => !S.calls;
        S.goal('');
        S.marks = [];
        yield 1.8; // he sees it burn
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
        if (S.seen && !S.tries) {
          yield* boards(S);
          S.launch = () => beside(S, 'bare', 4);
          S.marks = [];
        }
        hunt(S);
        S.say('tn.two', { old: 6, gap: 0.3 });
        S.go(ground(S));
        yield () => alive(S).length < 2;
        S.m.dead = T.guns.filter((g) => !g.alive).map((g) => g.name);
        // Never so late that nothing can be done from there. From 1440 the start is among the trees with one place left where the gun is
        // still, and a pilot who knows it got through 0 of 24 times. From 1340 it is every second time
        S.m.s = clamp(T.s, 1290, 1340);
        S.say(T.guns[1].alive ? 'tn.one.front' : 'tn.one.rear', { now: 1 });
        yield 0.6;
        return alive(S).length ? undefined : 'cut';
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
        const T = S.train;
        hunt(S);
        for (const a of S.guards) a.on.reach = level(S, 28, 32, 29); // now they know what to look for
        S.go(ground(S));
        yield () => !alive(S).length;
        // what is left of the high ground is left out
        S.wait = S.cease = true;
        S.marks = [];
        goal(S, '');
        S.say('tn.both', { now: 1, gap: 0.6 });
        S.m.dead = ['front', 'rear'];
        yield 2.4;
        yield S.said;
        S.m.s = 2140;
        T.s = Math.max(T.s, S.m.s);
        T.place();
        S.wait = S.cease = false;
      },
    },
    ...ENDING,
  ],
  finish(S, D) {
    D.facts.train = 1;
    D.facts.freed = S.m.freed ?? 5;
  },
  report(S) {
    const n = S.m.freed ?? 5;
    return {
      text: 'The train lies in the field below the last curve, and nothing it carried reached their guns. ' + (n > 6 ? 'All seven of our people walked out of the woods with Tully.' : 'Five of our people walked out of the woods with Tully. Two did not.'),
      top: [['The shells for our trench are gone', 1], [n > 6 ? 'All seven of our people are free' : 'Five of seven of our people are free', n > 6 ? 1 : 0], ...(S.m.car === 0 ? [['The searchlight was put out', 1]] : [])],
    };
  },
};
const xyz = (p) => ({ x: p[0], y: p[1], z: p[2] });
const G_full = (S) => {
  S.G.ops.full = true; // see what it did
};
