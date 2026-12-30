// Dead Water. A freighter with weapons, in a storm at dusk, and what is loose on board moves when she rolls.
//   mast   ride a trough in from ahead, where her radar cannot see, and take the radar
//   lanes  from astern between the containers, two of which are loose, and into the back of the deck gun
//   down   through the hatch while it closes, the hold, a door that slides, and the engine
//   fast   a boat takes the best of it off and runs for the harbor
//   home   the last drone, with no charge, onto our own boat in the swell
// The way is in shipplan.js, the ship in freighter.js and shipin.js, the water in sea.js.
import { clamp } from '../util.js';
import { rr, R } from './stage.js';
import { Sea, Gale, LEVEL } from './sea.js';
import { Freighter } from './freighter.js';
import { DECK, FLOOR, HATCH, TARGET } from './shipplan.js';
import { Boat, fast, ours, oursLit, bram, arm, rags, life, mole, PAD, ARCH } from './boats.js';
import * as T from 'three';
const DAY = { top: [0.045, 0.06, 0.08], hor: [0.4, 0.34, 0.29], air: [0.2, 0.2, 0.2], sun: [1, 0.62, 0.36], sky: [0.62, 0.74, 0.9], i: 1.7, h: 1.05, fog: 0.0016, cov: 0.72, cum: 0.9, wisp: 1, cl: [0.24, 0.13], az: 0.75, el: 0.12, wind: 9, turb: 0.5, exp: 1.35, sat: 1 },
  LIGHT = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: [0.17, 0.18, 0.185], d: 0.0021, mist: 0.12, exp: DAY.exp, murk: 1e9, wind: 9, turb: 0.5 };
// The day goes while the mission is flown: 0 when she is first seen, 5 when the last drone has landed. The sky itself is drawn once, so it is hidden
// more and more in a fog that gets darker
const dusk = (n) => {
  const k = n / 5,
    d = (a, b) => a + (b - a) * k;
  return { ...LIGHT, i: d(1.7, 0.3), h: d(1.05, 0.62), sun: [1, d(0.62, 0.42), d(0.36, 0.2)], sky: [d(0.62, 0.42), d(0.74, 0.56), d(0.9, 0.85)], fog: [d(0.17, 0.05), d(0.18, 0.062), d(0.185, 0.082)], d: d(0.0021, 0.0017), mist: d(0.12, 0.72), exp: d(1.35, 0.7) };
};
// all the numbers one tunes by
export const TUNE = {
  seen: [1.7, 5.2], // seconds in her sight: the first rounds, and when they have him
  near: [2.8, 6.8], // the same when he is so close that he has to climb
  hatch: 42, // seconds until it is shut
  boat: 11.5, // m/s
  start: 40, // where the fast boat starts, z
  wall: 640, // and the harbor
  land: 3.4, // m/s against the deck that the drone stands
};
const level = (S) => (S.G.set.danger > 1 ? 2 : S.G.set.danger > 0.6 ? 1 : 0),
  HASTE = [0.8, 1, 1.1];
const FAILS = {
  drones: { text: 'You ran out of drones.', hint: 'Watch one roll, and go with the next.' },
  hatch: { text: 'The hatch is shut.', hint: 'Straight down. Every second makes it narrower.' },
  wall: { text: 'The boat got into the harbor.', hint: 'It slows down when it leaves the water. Hit it as it lands.' },
  home: { text: 'The sea took the last drone.', hint: 'Match his speed first, then come down as he comes up.' },
};
const flying = (S) => !S.G.q.dead && !S.G.lost && !S.G.ops.launch.hold;
const BRAM = [0.95, 0.98, 0.96]; // where he stands, by the leg of the arch
const AHEAD = Math.PI, // the heading of somebody who flies the way she goes
  ASTERN = 0;
const start = (p, yaw, v) => ({ exact: 1, x: p[0], y: p[1], z: p[2], yaw, v });

// Can the gunner see him over the water? The real line, from the gun to the drone, against the real waves
function sees(S, g, p) {
  for (let i = 1; i < 30; i++) {
    const t = i / 30;
    if (S.sea.h(g[0] + (p[0] - g[0]) * t, g[2] + (p[2] - g[2]) * t) > g[1] + (p[1] - g[1]) * t) return false;
  }
  return true;
}
// Her own rail is in the way of whoever is low and close: it cannot point down over the side
function under(F, q) {
  const l = F.local(q),
    t = 9.4 / Math.abs(l[0]);
  return Math.abs(l[0]) > 9.6 && 11.1 + (l[1] - 11.1) * t < 7.3;
}
// the deck gun: it turns after him, warns, and then has him. see: in its sight now. lim: the two times
function gun(S, see, lim, dt) {
  const F = S.ship,
    q = S.G.q.p,
    [a, b] = lim.map((s) => s / HASTE[level(S)]);
  if (see) S.away += dt;
  else S.away = Math.max(0, S.away - dt * 2.2);
  const l = F.local(q),
    to = Math.atan2(l[0], l[2] - 24.6),
    d = Math.atan2(Math.sin(to - F.gunO.rotation.y), Math.cos(to - F.gunO.rotation.y));
  F.gunO.rotation.y = clamp(F.gunO.rotation.y + clamp(d, -dt * 2.2, dt * 2.2), -2.2, 2.2);
  if (S.away <= a) return;
  const y = F.gunO.rotation.y,
    k = F.world(Math.sin(y) * 2, 11.1, 24.6 + Math.cos(y) * 2);
  S.muzzle.x = k[0];
  S.muzzle.y = k[1];
  S.muzzle.z = k[2];
  S.G.threats.barrage([S.muzzle], S.away > b, dt);
  if (R() < dt * 16) S.stage.flash(...k, 1.6);
  if (S.away > b) S.why = 'seen';
  if (!S.toldOut && S.beat.id === 'mast') (S.toldOut = 1), S.say('dw.seen', { now: 1 });
}
// something on board that a charge can take. ok(l): whether it counts from where he was, in the frame of the ship
function target(S, name, at, r, ok, hit) {
  const F = S.ship,
    p = { gone: false };
  S.stage.props.push({
    name,
    r,
    need: 0.3,
    get x() {
      return F.world(...at)[0];
    },
    get y() {
      return F.world(...at)[1];
    },
    get z() {
      return F.world(...at)[2];
    },
    get live() {
      return !p.gone && ok(F.local(S.G.q.p));
    },
    set live(v) {},
    hit() {
      p.gone = true;
      hit(F.world(...at));
    },
  });
  return p;
}
const spot = (S, at, label, kind, up = 0) => () => {
  const w = S.ship.world(at[0], at[1] + up, at[2]);
  return { x: w[0], y: w[1], z: w[2], label, kind };
};
const ENGINE_EYE = [-4.4, 3, -43.4];
const WORDS = { sea: ['LOST IN THE SEA', ''], seen: ['SHOT DOWN', 'THEY SAW YOU'] };

export const SHIP = {
  id: 'ship',
  away: 1, // at sea: nothing of the summer map on the minimap
  name: 'Dead Water',
  line: 'The openings move when she rolls. Learn the beat.',
  brief: 'Dusk, day fourteen, and the storm is not done. They have no bridge now, so what they lost today is coming by sea: one freighter, two kilometres from the harbor. Bram has taken a small boat out to get you close enough. Everything loose on that ship moves when she rolls, and she always rolls at the same pace.',
  base: { x: -70, z: -640, yaw: 0 },
  range: 60,
  hit: 0.8,
  grain: 0.4,
  plan: { high: 1 },
  tilt: 30,
  fails: FAILS,
  tune: TUNE,
  start: () => ({}),
  verdict: (S) => {
    const w = WORDS[S.why];
    return { hold: 0.55, ...(w ? { title: w[0], sub: w[1] } : {}) };
  },
  words: { crash: 'crash.1' }, // no ground to hit out here
  // the engine is hit inside her, and is seen from a camera in the engine room
  look(S, V) {
    if (S.beat.id === 'fast' && V.hit !== 'lost') return [S.fastB.x, S.fastB.y + 2, S.fastB.z, 15];
    if (S.beat.id !== 'down' || S.ship.engine) return null;
    const l = [...S.ship.world(...TARGET.turbo), 9];
    l.eye = S.ship.world(...ENGINE_EYE);
    return l;
  },
  build(S, id) {
    const n = ['mast', 'lanes', 'down', 'fast', 'home'].indexOf(id);
    S.fx = S.G.fx;
    S.G.base = this.base;
    S.why = '';
    S.away = 0;
    S.toldOut = 0;
    S.hold = 1;
    S.near = '';
    S.what = '';
    S.pin = null;
    S.n = -1;
    S.empty = 0;
    S.muzzle = { who: {}, x: 0, y: 0, z: 0, gap: 0 };
    S.sky.start(DAY, dusk(n));
    S.snd.ambience({ wind: 1, muffle: 0 });
    S.sea = new Sea(S);
    // no trenches out here: the lines on the small map are taken away
    {
      const W = S.G.world,
        a = W.enemyLine,
        b = W.ownLine,
        off = (l) => l.map((p) => [p[0], p[1] + 1e5]);
      W.enemyLine = off(a);
      W.ownLine = off(b);
      S.stage.undo.push(() => ((W.enemyLine = a), (W.ownLine = b)));
    }
    S.G.threats.fx.wet = true; // rounds throw up water here, not dirt
    S.stage.undo.push(() => ((S.G.threats.fx.wet = false), (S.G.post.u.salt.value = 0)));
    const F = (S.ship = new Freighter(S, S.sea));
    S.storm = new Gale(S, { base: 7, peak: 12, dir: [0.42, -0.9], rain: 0.45 });
    S.fastB = new Boat(S, S.sea, fast(), F.mat, 24, TUNE.start, { leap: 1 });
    S.fastB.o.visible = n > 2;
    S.fastB.wall(0, -0.3, 0.2, 2.8, 1.5, 9.6);
    S.fastB.wall(0, 1, 0.8, 1.9, 1.7, 2.8);
    S.fastB.wall(0, 1, -2, 2.4, 1.2, 2.4);
    S.own = new Boat(S, S.sea, ours(), F.wood, -66, -600, {});
    S.own.wall(PAD.x, 0, PAD.z, PAD.w + 0.4, PAD.y, PAD.d + 0.3);
    S.own.wall(0, 0.9, 2.3, 1.9, 1.9, 1.75);
    for (const s of [-1, 1]) S.own.wall(s * 1.62, 0.9, -0.2, 0.16, 0.48, 7.6), S.own.wall(s * ARCH.x, 0.9, ARCH.z, 0.1, 2.1, 0.1);
    S.own.wall(0, 2.94, ARCH.z, 2.7, 0.12, 0.12);
    S.own.wall(0, 3.06, ARCH.z, 0.6, 0.26, 0.6);
    S.own.o.add(new T.Mesh(oursLit(), F.glass));
    S.bram = new T.Mesh(bram(), F.wood);
    S.arm = new T.Mesh(arm(), F.wood);
    S.bram.castShadow = S.arm.castShadow = true;
    S.bram.position.set(...BRAM);
    S.arm.position.set(-0.2, 1.36, -0.02);
    S.bram.add(S.arm);
    S.own.o.add(S.bram);
    S.wave = 1;
    S.landed = false;
    S.lifes = [[26, -34], [31, -52]].map(([x, z]) => new Boat(S, S.sea, life(), F.mat, x, z, {}));
    for (const l of S.lifes) l.o.visible = n > 2;
    S.wall = mole(S, F.wood, TUNE.wall);
    const W = S.G.world,
      was = W.collide;
    W.collide = (p, v, r) => Math.max(was(p, v, r), S.own.hit(p, v, r), S.fastB.o.visible ? S.fastB.hit(p, v, r) : 0);
    // what has been done already
    if (n > 0) F.fall = 1, (F.mast.rotation.z = 1.72), (F.mast.rotation.x = 0.3), F.drop(...F.mastBox), F.fires.push({ x: 0, y: 23.5, z: -46, s: 0.7 });
    if (n > 1) wreck(S);
    if (n > 2) stop(S), (F.deg = 14), (F.shut = 1), (F.list = 0.09), (F.power = 1);
  },
  tick(S, dt) {
    const G = S.G,
      q = G.q,
      F = S.ship;
    S.sea.step(dt);
    F.step(dt);
    for (const b of [S.fastB, S.own, ...S.lifes]) if (b.o.visible) b.place(dt);
    S.storm.update(dt);
    S.wall(S.t);
    S.sky.glow.add(...S.own.world(0.62, 4.98, 1.6), 0.24, [9, 6, 2.4], 0.6);
    S.sky.glow.add(...S.own.world(0, 2.88, ARCH.z - 0.14), 0.22, [6, 4.2, 2], 0.5);
    // he gives with his knees when she leans, and waves until it is down
    S.bram.rotation.set(-0.45 * S.own.o.rotation.x, 0, -0.45 * S.own.o.rotation.z);
    S.wave += ((S.landed ? 0 : 1) - S.wave) * Math.min(1, dt * 2.5);
    S.arm.rotation.set(0, 0, S.wave * (-0.25 + 0.3 * Math.sin(S.t * 5.2)) + (1 - S.wave) * 1.75);
    // the camera would make the rooms below deck as bright as the day by itself
    {
      const l = F.local(G.cam.position),
        below = Math.abs(l[0]) < 8 && l[1] < DECK && l[2] < 22 && l[2] > -52 ? 1 : 0;
      S.deep = (S.deep || 0) + (below - (S.deep || 0)) * Math.min(1, dt * 3);
      G.world.exposure *= 1 - 0.42 * S.deep;
    }
    steam(S, dt);
    if (S.failed || S.over) return;
    if (S.n !== G.sent && !G.lost) {
      S.n = G.sent;
      S.why = '';
      S.away = 0;
      const f = q.f0;
      q.f = S.empty ? { ...f, payload: 0, mass: f.mass - 0.27 * Math.min(1, f.payload || 0) * f.mass } : f;
    }
    if (S.pin) S.pin(dt);
    if (!flying(S)) return;
    // a drone that touches a wave is gone
    const l = F.local(q.p),
      in_ = Math.abs(l[0]) < 8.6 && l[2] > -53 && l[2] < 23 && l[1] < DECK + 1;
    if (!in_ && q.p[1] < S.sea.h(q.p[0], q.p[2]) + 0.12) {
      S.why = 'sea';
      for (let i = 0; i < 12; i++) S.fx.emit(q.p[0], q.p[1], q.p[2], rr(-2, 2), rr(2, 7), rr(-2, 2), 0.3, rr(0.8, 1.6), rr(0.6, 1.1), [0.5, 0.53, 0.54], [0.4, 0.43, 0.45], 0.6, { g: 8, drag: 0.5, wind: 0.6 });
      G.lose('crash');
    } else if (!in_ && q.p[1] < S.sea.h(q.p[0], q.p[2]) + 1.1) S.storm.splash(0.5);
  },
  stake: (S) => (S.what ? { name: S.what, hold: S.hold, near: S.near, left: null } : null),
  noDrones: () => ({ bang: null, text: FAILS.drones.text, hint: FAILS.drones.hint }),
  beats: [
    {
      id: 'mast',
      name: 'the radar',
      cp: true,
      drones: 3,
      *run(S) {
        S.sky.to(dusk(1), 45);
        S.tilt = 30; // degrees the camera looks up
        const F = S.ship;
        S.place('Dead Water', 'Day fourteen, 17:20. The mouth of the river.');
        S.snd.music('tense');
        // the drone comes to him in the bottom of a trough
        S.launch = () => {
          let z = 400,
            b = 1e9;
          for (let i = 380; i < 500; i += 4) {
            const h = S.sea.h(-44, i);
            if (h < b) (b = h), (z = i);
          }
          return start([-44, b + 3, z], ASTERN, 21);
        };
        S.goal('Destroy the radar');
        const m = target(S, 'Radar', TARGET.mast, 5, () => true, (p) => {
          S.stage.fireball(...p, 0.8);
          F.fall = 0.02;
          F.drop(...F.mastBox);
          F.fires.push({ x: 0, y: 23.5, z: -46, s: 0.7 });
        });
        S.mark(spot(S, TARGET.mast, 'Radar', 'goal', 3));
        if (!S.tries) S.say('dw.in');
        S.say('dw.low');
        S.pin = (dt) => {
          const q = S.G.q.p,
            d = Math.hypot(q[0], q[2] - 24),
            g = F.world(0, 11.1, 24.6);
          // past the house it cannot turn far enough
          gun(S, flying(S) && F.local(q)[2] > -36 && !under(F, q) && sees(S, g, q), d < 125 ? TUNE.near : TUNE.seen, dt);
        };
        yield () => m.gone;
        S.pin = null;
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.snd.music('low');
        S.say('dw.blind', { now: 1 });
        yield 1.8;
      },
    },
    {
      id: 'lanes',
      name: 'the containers',
      cp: true,
      drones: 3,
      *run(S) {
        S.sky.to(dusk(2), 30);
        S.tilt = 22; // degrees the camera looks up
        const F = S.ship;
        S.wait = false;
        S.pin = null;
        S.away = 0;
        S.snd.music('tense');
        S.launch = () => start([-19, S.sea.h(-19, -135) * 0.2 + (LEVEL + 9) * 0.8, -135], AHEAD, 13);
        S.goal('Destroy the deck gun');
        const m = target(S, 'Deck gun', TARGET.gun, 4.2, () => true, (p) => {
          S.stage.fireball(...p, 0.9);
          wreck(S);
        });
        S.mark(spot(S, TARGET.gun, 'Deck gun', 'goal', 2));
        S.say('dw.lanes');
        S.pin = (dt) => {
          // it sees what is over the containers or outside the rail, and nothing between them
          const l = F.local(S.G.q.p);
          gun(S, flying(S) && l[2] > -26 && l[2] < 22 && (l[1] > 16 || Math.abs(l[0]) > 10.5), [0.5, 2], dt);
        };
        yield () => m.gone;
        S.pin = null;
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.say('dw.gun', { now: 1 });
        yield 1.7;
      },
    },
    {
      id: 'down',
      name: 'the hatch',
      cp: true,
      drones: 2,
      *run(S) {
        S.sky.to(dusk(3), 30);
        S.tilt = 10; // degrees the camera looks up
        const F = S.ship,
          all = TUNE.hatch / HASTE[level(S)];
        S.wait = false;
        S.away = 0;
        S.snd.music('rise');
        S.launch = () => start(F.world(-7, 20, 84), ASTERN, 13);
        S.what = 'The hatch';
        S.goal('Get down through the hatch');
        const deep = (l) => l[1] < DECK - 1 && l[2] < 23 && l[2] > -53 && Math.abs(l[0]) < 8;
        const m = target(S, 'Main engine', TARGET.turbo, 3.8, (l) => deep(l) && l[2] < -40, (p) => {
          S.stage.fireball(...p, 0.55);
          stop(S);
        });
        let inside = false,
          told = 0,
          thump = 0;
        S.mark(() => (inside ? spot(S, TARGET.turbo, 'Main engine', 'goal')() : spot(S, [0, DECK + 1, 14], 'The hatch', 'place')()));
        S.say('dw.hatch');
        let t = 0;
        S.pin = (dt) => {
          const l = F.local(S.G.q.p),
            was = inside;
          inside = flying(S) && deep(l);
          if (inside && !was) S.goal('Stop the main engine');
          if (!inside && was) S.goal('Get down through the hatch');
          t += dt;
          F.shut = clamp((t - 3) / (all - 3), 0, 1);
          S.hold = 1 - F.shut;
          S.near = F.shut < 1 ? `Shut in ${Math.ceil(all - t)} s` : '';
          if (inside && l[2] < 6 && !told) (told = 1), S.say('dw.door', { old: 3 });
          if (inside && l[2] < -14 && (thump -= dt) < 0 && !m.gone) (thump = 0.34), S.snd.noise(...F.world(0, -2, -38), 120, 46, 0.22, 1.3, 'lowpass', 2, 14);
          if (F.shut >= 1 && !inside && !m.gone) (S.pin = null), S.fail('hatch', { at: F.world(0, 8, 15), bang: null });
        };
        yield () => m.gone;
        S.pin = null;
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.what = S.near = '';
        F.shut = 1;
        S.snd.music('low');
        S.say('dw.stop', { now: 1 });
        yield 3.4;
      },
    },
    {
      id: 'fast',
      name: 'the fast boat',
      cp: true,
      drones: 4,
      *run(S) {
        S.sky.to(dusk(4), 40);
        S.tilt = 30; // degrees the camera looks up
        const B = S.fastB,
          sp = TUNE.boat * HASTE[level(S)];
        S.wait = false;
        S.snd.music('rise');
        for (const l of S.lifes) l.o.visible = true;
        B.o.visible = true;
        B.x = 24;
        B.z = TUNE.start;
        B.place(0);
        let v = 5,
          gone = false,
          half = 0,
          foam = 0,
          calm = 0,
          who = { brave: 1, alive: true };
        S.launch = () => start([B.x + 3, Math.max(S.sea.h(B.x, B.z - 70), LEVEL) + 10, B.z - 70], AHEAD, 20);
        S.stage.props.push({
          name: 'Fast boat',
          r: 4.4,
          need: 0.3,
          get x() {
            return B.x;
          },
          get y() {
            return B.y + 1;
          },
          get z() {
            return B.z;
          },
          get live() {
            return !gone;
          },
          set live(k) {},
          hit() {
            gone = true;
            S.stage.fireball(B.x, B.y + 1, B.z, 1);
          },
        });
        S.goal('Stop the boat');
        S.what = 'The harbor';
        S.mark(() => ({ x: B.x, y: B.y + 3.4, z: B.z, label: 'Fast boat', kind: 'goal' }));
        S.say('dw.fast');
        S.stage.moves.push((dt) => {
          v += ((gone ? 0.4 : B.y > S.sea.h(B.x, B.z) + 0.3 ? sp * 0.86 : sp) - v) * Math.min(1, dt * (gone ? 1.1 : 1.6));
          B.z += v * dt;
          B.x += (gone ? 0 : clamp((0 - B.x) * 0.012, -0.6, 0.6)) * dt;
          B.yaw = -0.03;
          calm = B.y > S.sea.h(B.x, B.z) + 0.4 ? 0 : calm + dt;
          if (B.slap) {
            for (const s of [-1, 1]) for (let i = 0; i < 16; i++) rags(S.fx, B.x + s * 1.3, B.y + 0.35, B.z + rr(-1, 4.4), s, 0.7 + B.slap * 0.9);
            const c = S.G.cam.position;
            if (Math.hypot(c.x - B.x, c.z - B.z) < 90) S.snd.thunk(B.x, B.y, B.z);
            B.slap = 0;
          }
          if ((foam -= dt) < 0 && !gone && B.y < S.sea.h(B.x, B.z) + 0.4) {
            foam = 0.03;
            for (const s of [-1, 1]) rags(S.fx, B.x + s * 1.35, B.y + 0.15, B.z + rr(-3.5, 2.6), s, 0.6);
            rags(S.fx, B.x + rr(-0.8, 0.8), B.y + 0.2, B.z - 5, rr(-0.6, 0.6), 0.75);
          }
          if (gone && (foam -= dt * 0.4) < 0) {
            foam = 0.05;
            S.fx.emit(B.x, B.y + 1.6, B.z - 1, rr(-0.5, 0.5), rr(2, 4), rr(-0.5, 0.5), 0.9, 3.2, rr(1.6, 2.8), [0.1, 0.09, 0.085], [0.2, 0.2, 0.2], 0.6, { wind: 1, drag: 0.5 });
          }
        });
        S.pin = (dt) => {
          const m = TUNE.wall - 14 - B.z,
            q = S.G.q.p,
            d = Math.hypot(q[0] - B.x, q[1] - B.y, q[2] - B.z);
          S.hold = clamp(m / (TUNE.wall - TUNE.start), 0, 1);
          S.near = `Boat inside in ${Math.max(0, Math.round(m))} m`;
          if (m < 280 && !half) (half = 1), S.say('dw.half', { old: 3 });
          if (flying(S) && d < 85 && !gone) {
            who.x = B.x;
            who.z = B.z;
            who.y = B.y;
            // he holds on when she leaves the water, and for a moment after she has hit it
            const n = S.G.threats.engage(who, 'mg', B.x, B.y + 3, B.z - 1.2, calm > 1.2 && sees(S, [B.x, B.y + 3.2, B.z], q), dt);
            if (n) S.stage.flash(B.x, B.y + 3, B.z - 1.4, 0.8);
          }
          if (m <= 0) (S.pin = null), S.fail('wall', { at: [B.x, B.y + 1, B.z], bang: null });
        };
        yield () => gone;
        S.pin = null;
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.what = S.near = '';
        S.snd.music('low');
        S.say('dw.sunk', { now: 1 });
        yield 2.4;
      },
    },
    {
      id: 'home',
      name: 'the way home',
      cp: true,
      drones: 1,
      *run(S) {
        S.sky.to(dusk(5), 30);
        S.tilt = -20; // the camera looks down: the deck stays in the picture until he is over it
        const G = S.G,
          B = S.own;
        S.wait = false;
        S.empty = 1;
        S.n = -1;
        G.left = 1;
        S.what = S.near = '';
        // she lies across the sea now, dark and far over, and will not get up again
        S.ship.yaw = 1.05;
        S.ship.list = 0.3;
        S.ship.power = 1;
        S.ship.deg = 5;
        S.snd.music('dawn');
        S.launch = () => start([-30, LEVEL + 17, -455], ASTERN, 12);
        B.x = -66;
        B.z = -600;
        B.place(0);
        S.goal('Land on the boat');
        S.mark(() => {
          const p = B.world(PAD.x, PAD.y + 2.2, PAD.z);
          return { x: p[0], y: p[1], z: p[2], label: 'Bram', kind: 'place', own: 1 };
        });
        S.say('dw.boat');
        let done = false,
          near = 0,
          pose = null;
        S.onLost = () => {
          if (!done) S.fail('home', { bang: null });
        };
        S.pin = () => {
          if (done) return;
          B.z += 1.6 / 60;
          const q = G.q;
          if (!flying(S)) return;
          const l = B.local(q.p),
            d = Math.hypot(l[0], l[2]);
          if (d < 22 && !near) (near = 1), S.say('dw.deck', { old: 3 });
          if (Math.abs(l[0]) < PAD.w / 2 + 0.1 && Math.abs(l[2] - PAD.z) < PAD.d / 2 + 0.1 && l[1] - PAD.y < 0.24 && l[1] > PAD.y - 0.2) {
            const w = B.vel(q.p, B.w.clone());
            const s = Math.hypot(q.v[0] - w.x, q.v[1] - w.y, q.v[2] - w.z);
            if (s < TUNE.land) {
              done = S.landed = true;
              pose = l;
              S.note('landed ' + s.toFixed(1));
            }
          }
        };
        yield () => done;
        S.onLost = null;
        S.wait = true;
        S.marks = [];
        S.goal('');
        // it lies on the deck, and moves with it
        S.pin = () => {
          const p = B.world(pose[0], PAD.y + 0.09, pose[2]),
            q = G.q;
          q.armed = false;
          for (let i = 0; i < 3; i++) (q.p[i] = p[i]), (q.v[i] = 0), (q.w[i] = 0);
        };
        S.say('dw.home', { now: 1 });
        yield 1.2;
        // from behind him, low: the boat, and the ship on the far side of all that water
        const l = Math.hypot(B.x, B.z),
          u = [-B.x / l, -B.z / l],
          c = [B.x - u[0] * 32 - u[1] * 5, LEVEL + 9.5, B.z - u[1] * 32 + u[0] * 5];
        S.shot({ len: 30, min: 4, fov: 0.4, from: (t) => [c[0] - t * 0.12, c[1] + t * 0.15, c[2] - t * 0.3], to: () => [B.x + u[0] * 6, LEVEL + 2.7 + (B.y - LEVEL) * 0.3, B.z + u[1] * 6] });
        yield S.said;
        yield 1;
        S.say('dw.end');
        yield S.said;
        yield 2;
        S.view = null;
      },
    },
  ],
  finish(S, D) {
    D.facts.ship = 1;
  },
  report(S) {
    return { text: S.failed ? 'The freighter is still on her way in.' : 'The freighter lies dead in the water, and nothing from her reached the shore.', top: [[S.failed ? 'The cargo got through' : 'The cargo never landed', S.failed]] };
  },
  skip() {},
};
// the gun after the hit
function wreck(S) {
  const F = S.ship;
  F.gunO.rotation.set(0.5, 0.7, 0.35);
  F.drop(F.gunBox);
  F.gunBox.y0 = 9.5;
  F.gunBox.y1 = 10.8;
  F.fires.push({ x: 0, y: 10.8, z: 24.6, s: 0.6 });
}
// no engine: she loses her way, turns her side to the sea and rolls much more, still to the same beat
function stop(S) {
  const F = S.ship;
  let dark = 0.9;
  F.engine = 0;
  F.fires.push({ x: 0, y: 26, z: -55.6, s: 1.1 });
  S.stage.moves.push((dt) => {
    F.deg = S.beat.id === 'home' ? 5 : Math.min(14, F.deg + dt * 1.6);
    if (S.beat.id !== 'home') F.list = Math.min(0.09, F.list + dt * 0.012);
    // the light goes, deck by deck, from the engine and up
    if (F.power > 1 && (dark -= dt) < 0) {
      dark = 0.62;
      F.power--;
      S.snd.thunk(...F.world(0, 8 + (7 - F.power) * 2.7, -46));
    }
    S.sea.speed = Math.max(0.8, S.sea.speed - dt * 1.8);
  });
}
// two pipes that leak in the engine room. It takes the sight for a moment and nothing else
function steam(S, dt) {
  const F = S.ship,
    q = F.local(S.G.cam.position);
  if (!F.engine || q[1] > DECK || q[2] > 4 || Math.abs(q[0]) > 9) return;
  if ((S.st = (S.st || 0) - dt) > 0) return;
  S.st = 0.035;
  for (const [x, y, z, vx, vy] of [[-6.6, -1.4, -29.4, 4.5, -0.6], [-3.1, 1.2, -36.5, -4, 0.6]]) {
    const p = F.world(x, y, z);
    S.fx.emit(p[0], p[1], p[2], vx + rr(-0.6, 0.6), vy + rr(-0.6, 0.6), rr(-0.6, 0.6), 0.12, rr(0.9, 1.5), rr(0.5, 0.9), [0.34, 0.34, 0.33], [0.22, 0.22, 0.22], 0.34, { drag: 1.6, wind: 0, fade: 0.05 });
  }
}
void FLOOR, HATCH;
