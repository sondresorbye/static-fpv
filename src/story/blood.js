// Blood Run. Evening, low sun, a hospital in Tarn that has fallen in on itself, with people in it who cannot be moved. The house is built in
// bloodhouse.js round the line in bloodplan.js, and what moves in it is in bloodrun.js. What people say is in lines.js (bd.).
//   in     blood under the drone, in through the ward, round the chimney and back: the first bag is caught on a wire between two stands
//   down   the second one goes to Sabine in the cellar, down through the floors while they give way behind the drone
//   slit   a gun in the porter's lodge has the way out. A charge goes in through its firing slit
//   out    they carry them out, and what comes for them on the way is stopped one by one
// Only what is done counts: a bag that is caught, a gun that is gone. No opening is counted, and none of them is shown.
import * as T from 'three';
import { clamp, Geo } from '../util.js';
import { rr, R } from './stage.js';
import { walk } from './block9.js';
import { hospital, LODGE } from './bloodhouse.js';
import { raise } from './towerhouse.js';
import { F1, F2, B, HOOK, START } from './bloodplan.js';
import { local, box, wire, cloth, shafts, wet, fall, blanket, PAD } from './bloodrun.js';
const DAY = { top: [0.05, 0.1, 0.22], hor: [0.84, 0.44, 0.2], air: [0.4, 0.28, 0.2], sun: [1, 0.6, 0.31], sky: [0.66, 0.76, 0.96], i: 5.2, h: 0.95, fog: 0.0014, cov: 0.1, cum: 0.45, wisp: 1, cl: [0.4, 0.28], az: 4.25, el: 0.27, wind: 1.6, turb: 0.15, exp: 1.3, sat: 1 },
  LIGHT = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: DAY.air, d: DAY.fog, mist: 0, exp: DAY.exp, murk: 1e9, wind: DAY.wind, turb: DAY.turb };
// all the numbers one tunes by
export const TUNE = {
  cold: 4, // degrees when it leaves
  second: 5.6, // and the lower bag, which has been out of the air, when he goes on from the first wire
  warm: 10, // degrees when it is of no use
  rate: { in: 0.295, down: 0.37 }, // degrees a second
  soft: 2.5, // m/s against a wall that the bags do not mind
  out: [1.3, 3.4], // seconds outside the house: the first rounds, and when they have him
  bag: 0.09, // kg
  door: 40, // seconds until the gun has shot the cellar door to pieces
  // the way out. walk: how fast they carry, line: where his fire begins (z in the yard), car and run: how fast what comes for them is, m/s
  pin: { walk: 1.4, line: -9, car: 10.5, run: 6 },
  open: [0.6, 1.9], // seconds over the walls with a charge, as `out`
};
const level = (S) => (S.G.set.danger > 1 ? 2 : S.G.set.danger > 0.6 ? 1 : 0),
  HASTE = [0.75, 1, 1.12];
const FAILS = {
  empty: { text: 'There is no more blood.', hint: 'Look at the next opening, not at the one you are in.' },
  drones: { text: 'You ran out of drones.', hint: 'Line up on the last opening before you are through the one in front of it.' },
  door: { text: 'The gun shot the cellar door to pieces.', hint: 'Keep your speed. Every drone that turns back costs them the door.' },
  ward: { text: 'They walked into the machine gun.', hint: 'He stands in the window you came in by. Fly the same way back.' },
  car: { text: 'The car got to the stretchers.', hint: 'Out through the door, hard right, and head on.' },
  run: { text: 'He got to the stretchers with the charge.', hint: 'Full speed from the start. He is slower than you are.' },
  own: { text: 'You hit the stretchers.', hint: 'Stay behind what you are chasing.' },
};
const flying = (S) => !S.G.q.dead && !S.G.lost && !S.G.ops.launch.hold;
const from = (S, [x, y, z, v], yaw) => {
  const w = S.h.w(x, y, z);
  return { exact: 1, x: w[0], y: w[1], z: w[2], yaw, v };
};
const EAST = -Math.PI / 2,
  WEST = Math.PI / 2;
const at = (S, x, y, z, label, o) => {
  const w = S.h.w(x, y, z);
  return { x: w[0], y: w[1], z: w[2], label, ...o };
};

// ---- the drone with the blood ----
// A bag weighs what half the charge weighs on the drone it is made from. So it flies as he is used to, and lighter when it has given one away.
function carry(S) {
  const q = S.G.q,
    f = q.f0;
  q.f = { ...f, payload: 0, mass: f.mass - 0.27 * Math.min(1, f.payload || 0) * f.mass + TUNE.bag * S.bags };
}
function fresh(S) {
  const p = S.ph;
  S.n = S.G.sent;
  S.why = '';
  S.whole = 2; // knocks it can still take
  S.G.knock = 0;
  S.away = 0;
  S.bags = p === 'in' ? 2 : 1;
  S.deg = p === 'in' ? TUNE.cold : TUNE.second;
  S.beep = 0;
  if (S.hot) S.hot.back();
  carry(S);
}
function lost(S, why) {
  if (S.G.lost || S.G.q.dead) return;
  S.why = why;
  S.G.lose(why === 'warm' || why === 'given' ? 'reset' : 'crash');
}
function blood(S, dt) {
  const G = S.G,
    q = G.q,
    p = local(S.h, q.p),
    live = flying(S);
  if (S.n !== G.sent && !G.lost) fresh(S);
  S.show(S.deg, S.bags > 0, S.deg > 8.4 && S.t % 0.5 < 0.25, S.whole < 2);
  if (S.hot) S.hot.step(dt, live ? p : null);
  for (const k of ['in', 'down']) {
    const w = S.wires[k],
      r = w.step(dt, live ? p : null, q.v);
    if (!r || S.ph !== k) continue;
    if (r === 'fast') {
      if (!S.slowed) (S.slowed = 1), S.note('too fast over the blanket'), S.hint('Slow down, low over the blanket. It lets go by itself.', 4);
      continue;
    }
    if (r === 'missed') {
      S.note('missed the wire');
      S.hint('Over the wire, under the beam.', 3);
      continue;
    }
    S.bags--;
    carry(S);
    S.given = k;
    S.note('caught ' + k + ' ' + S.deg.toFixed(1));
    S.snd.clank(...q.p, 0.7);
    G.snd.beep(1320, 0.09, 0.09, 2);
  }
  if (!live) return;
  // the wound-up clock: a tick from the thermometer that comes quicker
  if (S.bags > 0 && !S.given) {
    S.deg += TUNE.rate[S.ph] * HASTE[level(S)] * dt;
    if ((S.beep -= dt) < 0) {
      const k = clamp((S.deg - TUNE.cold) / (TUNE.warm - TUNE.cold), 0, 1);
      S.beep = 1.5 - 1.25 * k;
      G.snd.beep(1750 + 500 * k, 0.035, 0.035 + 0.05 * k);
    }
    if (S.deg >= TUNE.warm) return lost(S, 'warm');
  }
  // knocks
  if (G.knock > TUNE.soft && S.bags > 0) {
    S.note('knock ' + G.knock.toFixed(1));
    S.whole--;
    G.snd.burst(0, 1, 5200, 0.12, 0.5);
    if (S.whole <= 0) return lost(S, 'bags');
    S.hint('One bag is split. The next knock takes the other.', 3);
  }
  G.knock = 0;
  // outside the house they see him, and it is a long way round
  const in_ = (p[2] < 6.6 && p[2] > -6.6 && p[0] > -1 && p[0] < 79 && p[1] > F2 - 0.4 && p[1] < 11.8) || (p[2] > B - 6.6 && p[2] < B + 6.6 && p[0] < 79 && p[0] > -50.4 && p[1] < 11.8 && (p[0] > 24 || p[1] < F2 + 0.6)),
    turn = p[0] > 77 && p[0] < 103 && p[1] < 16 && p[2] > -10 && p[2] < 38,
    start = p[0] < 0 && p[2] < 9 && p[2] > -12;
  if (in_ || turn || start) S.away = Math.max(0, S.away - dt * 2);
  else S.away += dt;
  const [a, b] = TUNE.out;
  if (S.away > a) {
    G.threats.barrage(S.roofs, S.away > b, dt);
    if (S.away > b) S.why = 'seen';
    if (!S.toldOut) (S.toldOut = 1), S.say('bd.out', { now: 1 });
  }
}
// what the static says
const WORDS = {
  warm: ['THE BLOOD IS WARM', ''],
  bags: ['YOU BROKE THE BAGS', ''],
  house: ['CRASHED', 'THE HOUSE FELL ON IT'],
  seen: ['SHOT DOWN', 'STAY INSIDE'],
  given: ['DELIVERED', ''],
};

export const BLOOD = {
  id: 'blood',
  name: 'Blood Run',
  line: 'Four degrees when it leaves. Ten, and it is no use to anybody.',
  brief: 'Evening, day seventeen. The hospital in Tarn is surrounded, and half of it has fallen in. Sabine is in the cellar with the ones who cannot be moved. Nobody gets in to her, but a drone does. It carries blood, and the blood gets warmer for every second it is in the air. You have left the farm. The red light knows it now.',
  base: { x: -1010, z: 1150, yaw: 0 }, // far enough away that the charge is live wherever he starts
  range: 60,
  hit: 0.8,
  grain: 0.4,
  plan: { high: 1 },
  tilt: 30,
  fails: FAILS,
  tune: TUNE,
  start: () => ({}),
  // where the drone that is lost would have been read as a strike: the reason is the blood
  verdict(S) {
    const w = WORDS[S.why];
    if (S.ph !== 'in' && S.ph !== 'down') return { hold: 0.6 };
    return { hold: 0.55, ...(w ? { title: w[0], sub: w[1] } : {}) };
  },
  // what the observer shows after the gunner and the man on foot: close, and at what is left of the place
  look(S, V) {
    if (S.ph !== 'out' || V.hit !== 'kill' || V.veh.length) return null;
    const p = V.p,
      w = local(S.h, p),
      up = w[1] > F2 - 1 && Math.abs(w[0]) < 5;
    if (up) return [...S.h.w(-0.2, 9, 0.2), 4.6];
    return [p[0], S.h.y + S.h.gy(w[0], w[2]) + 0.9, p[2], 6.2];
  },
  build(S, id) {
    const G = S.G,
      H = hospital(G.world);
    G.base = this.base;
    S.fx = G.fx;
    S.sky.start(DAY, LIGHT);
    S.snd.ambience({ birds: 0.02, wind: 0.5, muffle: 0.35 });
    S.h = H.h;
    raise(S.stage, H.h);
    raise(S.stage, H.y);
    S.ph = '';
    S.why = S.given = '';
    S.n = -1;
    S.deg = TUNE.cold;
    S.bags = 2;
    S.whole = 2;
    S.away = 0;
    S.toldOut = S.slowed = 0;
    S.near = '';
    S.hold = 1;
    S.crew = S.pin = null;
    S.over3 = 0;
    S.door = plank(S);
    S.kit = kit(S);
    S.show = box(S);
    S.wires = { in: wire(S, 'in'), down: blanket(S, () => S.med && S.med[1].m) };
    S.hot = fall(S);
    S.cloth = cloth(S);
    S.light = shafts(S);
    S.wet = wet(S);
    S.roofs = [[-66, 12, -52], [34, 11, -60], [96, 17, -48], [54, 11, 66], [-16, 14, 68]].map(([x, y, z]) => ({ who: {}, x: S.h.w(x, 0, 0)[0], y: S.h.y + y, z: S.h.w(0, 0, z)[2], gap: 0 }));
    for (const [x, z, s] of [[-190, -150, 6], [210, 40, 6], [70, 260, 7]]) S.stage.burn(S.h.w(x, 0, z)[0], S.h.w(x, 0, z)[2], s, undefined, 1e9, 1.6);
    const w = S.h.w(30, 0, 35);
    S.stage.burn(w[0], w[2], 1.1, undefined, 1e9, 4);
    void id;
  },
  tick(S, dt) {
    const G = S.G;
    S.light();
    S.cloth(dt, G.q, flying(S));
    S.wet(dt);
    if (S.failed || S.over) return void S.show(0, false);
    if (S.ph === 'in' || S.ph === 'down') blood(S, dt);
    else {
      S.show(0, false);
      if (S.pin) S.pin(dt);
      if (flying(S)) over(S, dt);
      for (const a of S.crew || []) if (!a.alive && a.m.by !== 'foe' && !a.told) (a.told = 1), S.fail('own', { at: [a.m.x, a.m.y + 1, a.m.z], bang: null });
    }
  },
  stake(S) {
    if (S.ph !== 'in' && S.ph !== 'down') return S.ph && S.ph !== 'end' ? { name: S.what, hold: S.hold, near: S.near, left: null } : null;
    return null; // the thermometer on the box says it
  },
  noDrones: (S) => ({ bang: null, ...(S.ph === 'in' || S.ph === 'down' ? {} : { text: FAILS.drones.text, hint: FAILS.drones.hint }) }),
  beats: [
    {
      id: 'in',
      name: 'the ward',
      cp: true,
      drones: 3,
      *run(S) {
        S.ph = 'in';
        S.place('Blood Run', 'Day seventeen, 19:40. Tarn hospital.');
        S.snd.music('tense');
        S.launch = () => from(S, START.in, EAST);
        medics(S);
        S.goal('Take the blood to the ward');
        S.mark(() => {
          const p = local(S.h, S.G.q.p);
          return p[2] < 13 && p[0] < 79 ? null : at(S, HOOK.in.x, HOOK.in.top, HOOK.in.z, 'The wire', { kind: 'place' });
        });
        if (!S.tries) S.say('bd.in'), S.say('bd.line');
        yield () => S.given === 'in';
        S.m.deg = S.deg;
        S.marks = [];
        S.say('bd.got', { now: 1 });
      },
    },
    {
      id: 'down',
      name: 'the way down',
      cp: true,
      still: true, // one bag is up there, and it is saved so. But he only flew over a wire: no letters before the last one is in her hands
      drones: 2,
      *run(S) {
        S.ph = 'down';
        S.given = '';
        if (S.n < 0) S.wires.in.set(), medics(S);
        S.snd.music('rise');
        S.door.show(true);
        // the lower bag is the colder one, also for whoever flies straight on
        S.deg = Math.min(S.deg, TUNE.second);
        S.whole = 2;
        S.launch = () => from(S, START.down, WEST);
        S.goal('Set the last bag down in front of Sabine');
        S.mark(() => (local(S.h, S.G.q.p)[0] < 4 ? at(S, PAD.x, 0.7, PAD.z, 'Set it down', { kind: 'place' }) : null));
        S.say('bd.down');
        yield () => S.given === 'down';
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.say('bd.have', { now: 1 });
        yield 1.4;
        lost(S, 'given');
        // and it is seen: she has it. The camera stands in the corridor, on the side the drone came from
        const m = S.h.w(PAD.x, 0.6, PAD.z + 1),
          e = S.h.w(PAD.x + 3.6, 1.5, PAD.z - 1.2);
        yield S.shot({ len: 3.4, min: 1.6, fov: 0.6, from: (t) => [e[0], e[1] - t * 0.05, e[2]], to: m });
        yield S.said;
        yield 0.3;
      },
    },
    {
      id: 'slit',
      name: 'the slit',
      cp: true,
      drones: 3,
      *run(S) {
        S.ph = 'slit';
        S.what = 'The cellar door';
        S.wait = false;
        S.hold = 1;
        S.near = '';
        S.door.show(true);
        if (!S.med) medics(S), S.wires.in.set(), S.wires.down.set();
        S.snd.music('tense');
        const G = S.G,
          h = S.h,
          y = (x, z) => h.gy(x, z),
          L = LODGE,
          gy = y(L.x, L.z),
          d = h.w(-43.4, 1.2, 19.6),
          inside = (p) => Math.abs(p[0] - L.x) < L.w / 2 - 0.05 && Math.abs(p[2] - L.z) < L.d / 2 && p[1] > gy - 0.3 && p[1] < gy + 3;
        S.launch = () => out(S, START.slit, WEST);
        const men = [gunner(S, L.x - 0.2, L.z + 1.1, gy, d), gunner(S, L.x - 1.2, L.z - 0.4, gy, d)];
        let gone = false;
        const c = h.w(L.x, gy + 1.4, L.z);
        // it counts when the charge goes off in there with him, and never through the wall
        S.stage.props.push({
          name: 'Gun',
          x: c[0],
          y: c[1],
          z: c[2],
          r: 4,
          need: 0.3,
          get live() {
            return !gone && inside(local(h, G.q.p));
          },
          set live(v) {},
          hit() {
            gone = true;
            for (const a of men) a.m.alive = false;
            for (let i = 0; i < 14; i++) S.fx.emit(c[0] + 2.3, c[1] + rr(-0.2, 0.3), c[2] + rr(-0.6, 0.6), rr(3, 12), rr(-0.5, 2), rr(-1.5, 1.5), 0.5, rr(1.6, 3.4), rr(0.8, 2.2), [0.3, 0.27, 0.23], [0.36, 0.33, 0.29], 0.7, { drag: 1.7, g: 0.05, wind: 0.4, fade: 0.04 });
            S.stage.fireball(c[0], c[1], c[2], 0.7);
          },
        });
        S.goal('Put a charge through the slit');
        S.mark(() => (gone ? null : { x: c[0] + L.w / 2, y: gy + S.h.y + L.slit[2], z: c[2], label: 'The slit', kind: 'goal' }));
        S.say('bd.gun', { now: 1 });
        S.onLost = (l) => {
          const p = local(h, l.p);
          if (!gone && l.boom && Math.hypot(p[0] - L.x, p[2] - L.z) < 4.5) S.say('bd.edge', { old: 4 });
        };
        const all = TUNE.door / HASTE[level(S)];
        let t = 0,
          b = 0,
          told = 0;
        S.pin = (dt) => {
          if (gone) return;
          t += dt;
          S.hold = clamp(1 - Math.max(0, t - 2) / all, 0, 1);
          if (S.hold < 0.42 && !told) (told = 1), S.say('bd.door', { old: 4 });
          // short bursts at the door, all the time
          if ((b -= dt) < 0) b = 1.5;
          if (b < 0.75 && R() < dt * 13) {
            const q = h.w(L.x + rr(-0.1, 0.1), gy + 1.4, L.z + L.d / 2 + 0.3);
            S.stage.shot(...q, d[0] + rr(-1, 1), d[1] + rr(-0.8, 0.9), d[2], 0);
            S.stage.flash(...q, 0.8);
            S.stage.flash(L.x - 0.2 + h.x, h.y + gy + 1.5, h.z + L.z + 1.3, 1.1);
            S.door.chip();
          }
          if (S.hold <= 0) S.pin = null, S.fail('door', { at: [d[0], d[1], d[2]], bang: null });
        };
        yield () => gone;
        S.pin = S.onLost = null;
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.snd.music('low');
        S.say('bd.quiet', { now: 1 });
        yield 1.6;
      },
    },
    {
      id: 'out',
      name: 'the way out',
      cp: true,
      drones: 3,
      *run(S) {
        const G = S.G,
          h = S.h;
        S.ph = 'out';
        S.what = 'The wounded';
        S.hold = 1;
        S.near = '';
        S.pin = S.onLost = null;
        S.wait = true;
        S.door.show(false);
        if (!S.med) medics(S), S.wires.in.set(), S.wires.down.set();
        S.snd.music('rise');
        const C = stretchers(S);
        S.launch = () => from(S, START.back, WEST);
        S.say('bd.out1');
        // They walk all the time: the cellar will not hold. So nothing here is a clock. What is left is the ground between them and what
        // waits for them, or what comes, and that is what the line at the top says in metres
        const pace = HASTE[level(S)];
        C.go(-24, TUNE.pin.walk * pace);
        const near = (what, m, all) => ((S.hold = clamp(m / all, 0, 1)), (S.near = `${what} ${Math.max(0, Math.round(m))} m`));
        // ---- one: the window he came in by. He has the open ground in front of them under fire, and they walk towards it ----
        const y2 = F2,
          one = gunner(S, 1.5, 0.15, y2, null),
          at1 = h.w(0.6, y2 + 1.45, 0.1),
          line = TUNE.pin.line,
          far = C.z() - line;
        S.say('bd.ward', { gap: 0.1 });
        S.goal('Take the gunner in the window');
        S.mark({ u: one.m, label: 'Machine gun', up: 2, kind: 'goal' }, ours(S, C));
        S.wait = false;
        let k = 0;
        S.pin = (dt) => {
          const m = C.z() - line;
          near('Into his fire in', m, far);
          if ((k -= dt) < 0) {
            k = 0.085;
            const t = h.w(-43.4 + rr(-3.5, 3.5), 0, line - rr(0, 5));
            S.stage.shot(...at1, t[0], h.y + h.gy(-43, line) + 0.1, t[2], 0);
            S.stage.flash(...at1, 0.9);
          }
          if (m <= 0) lose(S, C, 'ward', one.m);
        };
        yield () => !one.alive;
        S.kit.frame.visible = true;
        smoulder(S, h.w(0.3, y2 + 1, 0.2), 1);
        // ---- two: the car between the wings, head on. It is on its way in the moment the gun is quiet ----
        const pts = [[72, 11.5], [50, 11], [30, 10.8], [14, 12.6], [2, 13], [-7, 12.6], [-18, 6], [-34, -3]].map(([x, z]) => [h.w(x, 0, 0)[0], h.w(0, 0, z)[2]]),
          v = S.U.vehicle('uaz', pts[0][0], pts[0][1], 0),
          D = S.stage.drive(v, pts, { sp: 7, want: TUNE.pin.car * pace, acc: 3, dec: 6 }),
          mg = S.stage.man(v.x, v.z, {});
        v.keep = 1;
        D.wary = 1;
        v.d = { ...v.d, name: 'Gun car' };
        mg.ride(v, 0, 1.5, -0.7, 'aim', 0);
        mg.m.wpn = 'mg';
        mg.on.reach = 1;
        S.launch = () => from(S, START.door, 0);
        S.say('bd.car', { now: 1 });
        S.goal('Stop the car');
        S.mark({ u: v, label: 'Gun car', up: 2.6, kind: 'goal' }, ours(S, C));
        S.pin = (dt) => {
          const c = C.at(0),
            m = Math.hypot(v.x - c[0], v.z - c[2]) - 13;
          near('Car on them in', m, 100);
          if (v.x < h.w(1, 0, 0)[0] && R() < dt * 11) {
            // he shoots over his own bonnet: short of them, and closer all the time
            const e = rr(0.55, 0.9);
            S.stage.shot(v.x, v.y + 2.5, v.z, v.x + (c[0] - v.x) * e, c[1] - 0.8, v.z + (c[2] - v.z) * e + rr(-2, 2), 0);
            S.stage.flash(v.x, v.y + 2.5, v.z, 0.9);
          }
          if (m <= 0 || D.done) lose(S, C, 'car', v);
        };
        yield () => !v.alive;
        mg.m.alive = false;
        S.stage.fireball(v.x, v.y + 1, v.z, 1);
        // ---- three: one on foot, under the roof of the covered way, through the same openings as the charge ----
        const r = S.stage.man(h.w(24, 0, 0)[0], h.w(0, 0, -13.3)[2], { yaw: -Math.PI / 2 }),
          sp = TUNE.pin.run * pace,
          way = [[11, null, -14.7], [0, null, -14], [-8, null, -13.7], [-20, null, -17]];
        walk(r, h, way, sp);
        r.hold(S.kit.charge);
        S.launch = () => out(S, START.slit, WEST);
        S.say('bd.run', { now: 1 });
        S.goal('Catch him');
        S.mark({ u: r.m, label: 'Charge', up: 2, kind: 'goal' }, ours(S, C));
        S.pin = () => {
          const t = C.at(0),
            m = Math.hypot(r.m.x - t[0], r.m.z - t[2]) - 6;
          near('He is on them in', m, 62);
          if (!r.q.length) r.go(t[0], t[2], sp);
          if (m <= 0) lose(S, C, 'run', r.m, () => G.fx.blast(r.m.x, r.m.y + 0.8, r.m.z, 1.8));
        };
        yield () => !r.alive;
        S.kit.burnt.position.set(r.m.x, h.y + h.gy(r.m.x - h.x, r.m.z - h.z) + 0.04, r.m.z);
        S.kit.burnt.visible = true;
        smoulder(S, [r.m.x, S.kit.burnt.position.y + 0.1, r.m.z], 1);
        S.pin = null;
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.near = '';
        S.hold = 1;
        S.ph = 'end';
        C.go(-31);
        yield 1.8;
        // from behind the gate: they come out, and up on the chimney something small and red lets go and leaves
        const w = watcher(S),
          a = h.w(-45.4, h.gy(-45, -39) + 2.3, -39),
          b = h.w(-43.6, h.gy(-43, -20) + 1.1, -20),
          c = h.w(83, 25.4, 13);
        S.snd.music('dawn');
        S.say('bd.safe');
        S.shot({ len: 30, min: 3, fov: 0.5, from: (t) => [a[0] - t * 0.25, a[1] + t * 0.12, a[2]], to: () => b });
        yield 4.6;
        const e = h.w(66, 24.2, 1);
        S.shot({ len: 30, min: 3, fov: 0.42, from: (t) => [e[0] + t * 0.2, e[1] + t * 0.05, e[2]], to: () => c });
        S.say('bd.waits', { gap: 1 });
        yield 3.4;
        w.go();
        yield S.said;
        yield 1.6;
        S.view = null;
      },
    },
  ],
  finish(S, D) {
    D.facts.blood = 1;
  },
  report(S) {
    return { text: S.failed ? 'They are still in the cellar.' : 'The blood got there cold, and everybody in the cellar is out.', top: [[`${S.failed ? 0 : 3} of 3 stretchers through the gate`, S.failed]] };
  },
  skip(S) {
    S.m.deg ??= 5.6;
  },
};
// a start outside: the height is over the ground there
function out(S, [x, y, z, v], yaw) {
  return from(S, [x, y + S.h.gy(x, z), z, v], yaw);
}
const ours = (S, C) => () => {
  const p = C.at(1);
  return { x: p[0], y: p[1] + 2, z: p[2], label: 'Ours', side: 1, own: 1 };
};
// With a charge under it he keeps to the way between the walls. Over them the guns in the houses see him
function over(S, dt) {
  const G = S.G,
    p = local(S.h, G.q.p),
    g = p[1] - S.h.gy(p[0], p[2]),
    in_ = p[0] > -1 && p[0] < 79 && Math.abs(p[2]) < 6.6 && p[1] < 11.8,
    low = g < 4.4 && p[0] > -64 && p[0] < 78 && p[2] > -30 && p[2] < 34;
  if (in_ || low) return void (S.over3 = Math.max(0, S.over3 - dt * 2));
  S.over3 += dt;
  if (S.over3 > TUNE.open[0]) G.threats.barrage(S.roofs, S.over3 > TUNE.open[1], dt);
  if (S.over3 > TUNE.open[0] && !S.toldOut) (S.toldOut = 1), S.say('bd.out', { now: 1 });
}
// a man behind a machine gun on its legs. to: what he shoots at
function gunner(S, x, z, y, to) {
  const w = S.h.w(x, y, z),
    yaw = to ? Math.atan2(to[0] - w[0], to[2] - w[2]) : WEST * -1,
    a = S.stage.man(w[0], w[2], { yaw });
  Object.assign(a.m, { y: w[1], floor: w[1] });
  a.rest = 'aim';
  a.m.wpn = 'mg';
  a.idle = () => ((a.m.pose = a.m.s = 'aim'), (a.m.yaw = yaw), (a.m.burst = 0.1));
  return a;
}
// the door of the cellar: planks nailed over it
function plank(S) {
  const g = new Geo().at(0, 0, 0);
  for (let i = 0; i < 9; i++) g.box((i - 4) * 0.27, 1.25, (i % 2) * 0.03, 0.26, 2.5, 0.06, ['#8a7253', '#7a5f42', '#99805c'][i % 3]);
  for (const y of [0.5, 2]) g.box(0, y, -0.07, 2.4, 0.18, 0.06, '#6b5138');
  const w = S.h.w(-43.4, 0, 19.9),
    m = S.stage.mesh(g, [...w, 0]),
    c = S.stage.solid(w[0], w[1], w[2], 2.4, 2.5, 0.2),
    y0 = c.y0,
    y1 = c.y1;
  return {
    show(on) {
      m.visible = on;
      if (on) (c.y0 = y0), (c.y1 = y1);
      else S.stage.drop(c);
    },
    chip() {
      const x = w[0] + rr(-1, 1),
        y = w[1] + rr(0.3, 2.3);
      for (let i = 0; i < 3; i++) S.fx.emit(x, y, w[2] - 0.1, rr(-1, 1), rr(0, 2), rr(-3, -0.6), 0.04, 0.03, rr(0.4, 0.9), [0.5, 0.38, 0.24], [0.4, 0.3, 0.2], 1, { g: 9, drag: 0.4, wind: 0 });
      S.fx.emit(x, y, w[2] - 0.1, 0, 0.3, -1, 0.12, 0.7, 0.8, [0.42, 0.37, 0.3], [0.42, 0.37, 0.3], 0.5, { drag: 1.6 });
    },
  };
}
// What turns up later in the mission, built and sent to the graphics card before he takes off
function kit(S) {
  const rug = ['#7a8f86', '#8a6f5a', '#6f7f95'],
    beds = rug.map((_, i) => {
      const g = new Geo().at(0, 0, 0);
      for (const k of [-0.27, 0.27]) g.box(k, 0, 0, 0.045, 0.045, 2.3, '#6b5a3c');
      g.box(0, 0.01, 0, 0.52, 0.03, 1.9, '#5c6350').box(0, 0.13, -0.1, 0.44, 0.24, 1.4, rug[i], 0.8, 0.95).box(0, 0.12, 0.72, 0.26, 0.2, 0.26, '#dedbcd', 0.8, 0.8);
      return g.build();
    }),
    charge = new Geo().at(0, 0, 0).box(0, 0, 0, 0.34, 0.3, 0.22, '#5b6242').box(0, 0.17, 0, 0.1, 0.05, 0.1, '#b8332a').build(),
    eye = new Geo().at(0, 0, 0).box(0, 0, 0, 0.34, 0.12, 0.5, '#15171a').box(0.3, 0.03, 0.3, 0.5, 0.03, 0.05, '#15171a').box(-0.3, 0.03, 0.3, 0.5, 0.03, 0.05, '#15171a').box(0.3, 0.03, -0.3, 0.5, 0.03, 0.05, '#15171a').box(-0.3, 0.03, -0.3, 0.5, 0.03, 0.05, '#15171a').build();
  for (const g of [...beds, charge, eye]) S.stage.mesh(g, [...S.h.w(-43, -3, 20), 0]).visible = false;
  // the window after the hit: burnt round the edges, the frame torn loose. And a burnt patch with what is left of the charge
  const c = document.createElement('canvas'),
    x = c.getContext('2d');
  c.width = c.height = 128;
  for (let i = 0; i < 150; i++) {
    const a = R() * 6.28,
      q = Math.pow(R(), 0.7) * 44,
      r = rr(6, 19) * (1.15 - q / 60),
      X = 64 + Math.cos(a) * q,
      Y = 64 + Math.sin(a) * q,
      d = x.createRadialGradient(X, Y, 0, X, Y, r);
    d.addColorStop(0, `rgba(16,13,11,${0.34 - q * 0.004})`);
    d.addColorStop(1, 'rgba(16,13,11,0)');
    x.fillStyle = d;
    x.fillRect(X - r, Y - r, r * 2, r * 2);
  }
  const soot = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    plane = new T.PlaneGeometry(1, 1),
    mark = (g, w, h, turn) => {
      const m = new T.Mesh(plane, soot);
      m.scale.set(w, h, 1);
      turn(m);
      g.add(m);
    },
    f = new Geo().at(0, 0, 0),
    b = new Geo().at(0, 0, 0);
  S.stage.undo.push(() => (plane.dispose(), soot.map.dispose(), soot.dispose()));
  f.box(-0.42, 0.55, -0.5, 0.09, 0.1, 1.5, '#cfcabb').box(-0.5, -0.5, 0.9, 0.09, 1.5, 0.1, '#8f8a7c').box(-0.4, -1.05, -0.3, 0.12, 0.09, 1.1, '#5b4a3a');
  for (let i = 0; i < 14; i++) {
    const a = rr(0, 6.28),
      q = rr(0.4, 2.2);
    b.box(Math.cos(a) * q, 0.05, Math.sin(a) * q, rr(0.06, 0.26), 0.08, rr(0.05, 0.16), ['#5b6242', '#6b5138', '#2a2520'][i % 3]);
  }
  const frame = S.stage.mesh(f, [...S.h.w(0, 9.2, 0), 0], { shadow: false }),
    burnt = S.stage.mesh(b, [...S.h.w(-43, -3, 20), 0], { shadow: false });
  // two of them over each other on the wall: up along it, where the smoke has gone, and round the opening
  mark(frame, 5, 4.4, (m) => ((m.rotation.y = -Math.PI / 2), m.position.set(-0.32, 0.2, 0)));
  mark(frame, 3.6, 3.4, (m) => ((m.rotation.y = -Math.PI / 2), m.position.set(-0.325, 1.5, 0.2)));
  mark(burnt, 4.4, 4.4, (m) => ((m.rotation.x = -Math.PI / 2), m.position.set(0, 0.02, 0)));
  frame.visible = burnt.visible = false;
  return { beds, charge, eye, frame, burnt };
}
// splinters at once, and then smoke with a little fire in it for some seconds
function smoulder(S, [x, y, z], k) {
  let t = 0,
    n = 0;
  for (let i = 0; i < 16; i++) S.fx.emit(x, y + 0.3, z, rr(-5, 3), rr(1, 6), rr(-4, 4), 0.05, 0.04, rr(0.7, 1.5), [0.42, 0.36, 0.28], [0.3, 0.26, 0.2], 1, { g: 9, drag: 0.5, wind: 0 });
  S.stage.moves.push((dt) => {
    if ((t += dt) > 7) return true;
    if ((n -= dt) > 0) return;
    n = 0.07;
    const c = rr(0.05, 0.12);
    S.fx.emit(x + rr(-0.6, 0.6), y + rr(0, 0.4), z + rr(-0.6, 0.6), rr(-0.3, 0.3), rr(0.8, 1.7), rr(-0.3, 0.3), 0.3 * k, rr(1, 1.8) * k, rr(1.2, 2.2), [c, c, c], [c * 2, c * 1.9, c * 1.8], 0.5, { drag: 0.5, g: -0.1, wind: 0.6, fade: 0.1 });
    if (t < 4) S.fx.emit(x + rr(-0.5, 0.5), y + rr(-0.1, 0.2), z + rr(-0.5, 0.5), 0, rr(0.5, 1.2), 0, 0.14, 0.05, rr(0.25, 0.5), [5, 2.2, 0.6], [2, 0.5, 0.1], 0.9, { add: 1, wind: 0.3, fade: 0.05 });
  });
}
// Three stretchers, two to carry each. They walk from the cellar door to the gate and never stop
function stretchers(S) {
  const h = S.h,
    X = -43.4,
    l = [0, 1, 2].map((i) => {
      const z = 12 + i * 4.2, // already out in the yard, so that the door is free for the drone
        men = [-1, 1].map((s) => {
          const w = h.w(X, 0, z + s * 1.35),
            a = S.stage.man(w[0], w[2], { own: 1, yaw: Math.PI });
          a.m.dug = 0.5;
          return a;
        });
      return { m: S.stage.mesh(S.kit.beds[i], [...h.w(X, 0.9, z), 0]), men, z, f: 0.9 };
    });
  S.crew = l.flatMap((q) => q.men);
  let end = 12,
    v = 2.7;
  const ground = (z) => (z > 19 ? 0 : Math.max(h.gy(X, z), z > 17 ? (h.gy(X, z) * (19 - z)) / 2 : -9)),
    step = (dt) => {
      for (const [i, q] of l.entries()) {
        const go = q.z > end + i * 4.2;
        if (go) q.z -= v * dt;
        q.f += (0.92 - q.f) * Math.min(1, dt * 7);
        const y = ground(q.z);
        q.m.position.set(...h.w(X, y + q.f, q.z));
        for (const [k, a] of q.men.entries()) {
          const m = a.m,
            z = q.z + (k ? 1.35 : -1.35),
            w = h.w(X, ground(z), z);
          if (!m.alive) continue;
          a.idle = () => ((m.pose = m.s = go ? 'carry' : 'kneel'), (m.x = w[0]), (m.z = w[2]), (m.y = m.floor = w[1]), (m.yaw = Math.PI));
        }
      }
    };
  S.stage.moves.push((dt) => void step(dt));
  step(0);
  return {
    go: (z, sp = 2.7) => ((end = z), (v = sp)),
    z: () => l[0].z, // how far the first of them has come
    at: (i) => {
      const q = l[Math.min(2, i | 0)];
      return [q.m.position.x, q.m.position.y, q.m.position.z];
    },
    men: l.flatMap((q) => q.men),
  };
}
function lose(S, C, id, from, bang) {
  S.pin = null;
  const t = C.at(1);
  S.fail(id, {
    at: [t[0], t[1] + 0.9, t[2]],
    cam: { on: { x: t[0] - 2.5, y: t[1] + 0.9, z: t[2] + 3, yaw: 0 }, offset: [0, 0, 0], look: from },
    bang: bang || null,
    live: (dt, T) => T < 1.5 && id !== 'run' && R() < dt * 12 && S.stage.shot(from.x, (from.y || 0) + 1.6, from.z, t[0] + rr(-1, 1), t[1] + rr(0, 0.8), t[2] + rr(-1, 1), 0),
  });
}
// Somebody else's drone, with one red light. It has seen all of it
function watcher(S) {
  const c = S.h.w(83, 25.4, 13),
    m = S.stage.mesh(S.kit.eye, [...c, 0.7]);
  let t = -1;
  S.stage.moves.push((dt) => {
    if (t >= 0) t += dt;
    const k = Math.max(0, t),
      p = [c[0] + k * k * 3.5, c[1] + Math.min(2.4, k * 2) + k * 0.6, c[2] - k * k * 2];
    m.position.set(...p);
    if (S.t % 1.1 < 0.8 || t >= 0) S.sky.glow.add(p[0], p[1] + 0.05, p[2], 0.55, [9, 0.7, 0.4], 0.15);
  });
  return { go: () => (t = 0) };
}
// one by each wire, who takes the bag down
function medics(S) {
  const h = S.h,
    man = (x, y, z, yaw, id) => {
      const w = h.w(x, y, z),
        a = S.stage.man(w[0], w[2], { own: 1, yaw, id });
      Object.assign(a.m, { y: w[1], floor: w[1], dug: 0 });
      a.m.gone = false;
      a.rest = 'kneel';
      return a;
    };
  const a = man(HOOK.in.x - 1, F2, HOOK.in.z + 2.6, WEST),
    b = man(HOOK.down.x - 1.4, 0, HOOK.down.z + 2.5, -WEST * 0.5, 'siv');
  S.med = [a, b];
}
void F1;
