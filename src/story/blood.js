// Blood Run. Evening, low sun, a hospital in Tarn that has fallen in on itself, with people in it who cannot be moved. The house is built in
// bloodhouse.js round the line in bloodplan.js, and what moves in it is in bloodrun.js. What people say is in lines.js (bd.).
//   in     blood under the drone, in through the ward, round the chimney and back: the first bag is caught on a wire between two stands
//   down   the second one goes to Sabine in the cellar, down through the floors while they give way behind the drone
//   slit   a gun in the porter's lodge has the way out. A charge goes in through its firing slit
//   out    they carry them out, and what comes for them on the way is stopped one by one
// Only what is done counts: a bag that is caught, a gun that is gone. No opening is counted, and none of them is shown.
import { clamp } from '../util.js';
import { hospital } from './bloodhouse.js';
import { raise } from './towerhouse.js';
import { F1, F2, B, HOOK, START } from './bloodplan.js';
import { local, box, wire, cloth, shafts, wet, fall, dust } from './bloodrun.js';
const DAY = { top: [0.05, 0.1, 0.22], hor: [0.84, 0.44, 0.2], air: [0.4, 0.28, 0.2], sun: [1, 0.6, 0.31], sky: [0.66, 0.76, 0.96], i: 5.2, h: 0.95, fog: 0.0014, cov: 0.1, cum: 0.45, wisp: 1, cl: [0.4, 0.28], az: 3.42, el: 0.27, wind: 1.6, turb: 0.15, exp: 1.3, sat: 1 },
  LIGHT = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: DAY.air, d: DAY.fog, mist: 0, exp: DAY.exp, murk: 1e9, wind: DAY.wind, turb: DAY.turb };
// all the numbers one tunes by
export const TUNE = {
  cold: 4, // degrees when it leaves
  warm: 10, // degrees when it is of no use
  rate: { in: 0.27, down: 0.34 }, // degrees a second
  most: 6.4, // no warmer than this at the start of the way down
  soft: 2.5, // m/s against a wall that the bags do not mind
  out: [1.3, 3.4], // seconds outside the house: the first rounds, and when they have him
  bag: 0.09, // kg
};
const level = (S) => (S.G.set.danger > 1 ? 2 : S.G.set.danger > 0.6 ? 1 : 0),
  HASTE = [0.75, 1, 1.12];
const FAILS = {
  empty: { text: 'There is no more blood.', hint: 'Look at the next opening, not at the one you are in.' },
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
  S.deg = p === 'in' ? TUNE.cold : Math.min(TUNE.most, S.m.deg || 5.6);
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
  S.show(S.deg, S.bags > 0, S.deg > 8.4 && S.t % 0.5 < 0.25);
  if (S.hot) S.hot.step(dt, live ? p : null);
  for (const k of ['in', 'down']) {
    const w = S.wires[k],
      r = w.step(dt, live ? p : null, q.v);
    if (!r || S.ph !== k) continue;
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
  brief: 'Evening, day thirteen. The hospital in Tarn is surrounded, and half of it has fallen in. Sabine is in the cellar with the ones who cannot be moved. Nobody gets in to her, but a drone does. It carries blood, and the blood gets warmer for every second it is in the air.',
  base: { x: -900, z: 1105, yaw: 0 },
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
    if (S.ph !== 'in' && S.ph !== 'down') return null;
    return { hold: 0.55, ...(w ? { title: w[0], sub: w[1] } : {}) };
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
    S.toldOut = 0;
    S.near = '';
    S.hold = 1;
    S.show = box(S);
    S.wires = { in: wire(S, 'in'), down: wire(S, 'down') };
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
    else S.show(0, false);
  },
  stake(S) {
    if (S.ph !== 'in' && S.ph !== 'down') return S.ph && S.ph !== 'end' ? { name: S.what, hold: S.hold, near: S.near, left: null } : null;
    return { name: 'The blood', hold: clamp((TUNE.warm - S.deg) / (TUNE.warm - TUNE.cold), 0, 1), near: S.deg.toFixed(1) + '\u00b0' + (S.whole < 2 ? ', one bag split' : ''), left: null };
  },
  noDrones: () => ({ bang: null }),
  beats: [
    {
      id: 'in',
      name: 'the ward',
      cp: true,
      drones: 6,
      *run(S) {
        S.ph = 'in';
        S.place('Blood Run', 'Day thirteen, 19:40. Tarn hospital.');
        S.snd.music('tense');
        S.launch = () => from(S, START.in, EAST);
        medics(S);
        S.goal('Take the blood to the ward');
        S.mark(() => {
          const p = local(S.h, S.G.q.p);
          return p[2] < 13 && p[0] < 79 ? null : at(S, HOOK.in.x, HOOK.in.top, HOOK.in.z, 'The wire', { kind: 'goal' });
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
      drones: 6,
      *run(S) {
        S.ph = 'down';
        S.given = '';
        if (S.n < 0) S.wires.in.set(), medics(S);
        S.snd.music('rise');
        S.launch = () => from(S, START.down, WEST);
        S.goal('Take the last bag to Sabine');
        S.mark(() => (local(S.h, S.G.q.p)[0] < 4 ? at(S, HOOK.down.x, 2.3, HOOK.down.z, 'Sabine', { kind: 'goal' }) : null));
        S.say('bd.down');
        yield () => S.given === 'down';
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.say('bd.have', { now: 1 });
        yield 1.4;
        lost(S, 'given');
        yield S.said;
        yield 0.6;
      },
    },
  ],
  finish(S, D) {
    D.facts.blood = 1;
  },
  report() {
    return { text: 'The blood got there cold.', top: [] };
  },
  skip(S) {
    S.m.deg ??= 5.6;
  },
};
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
void dust;
