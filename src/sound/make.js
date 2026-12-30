// The sounds of the fight, worked out sample by sample from noise and arithmetic. No recordings. Runs without a browser too, so that a test
// can look at them: test/sound/. Everything comes out with a peak of 1, how loud it is played stands in combat.js.
import { rnd, rr } from './dice.js';
const TAU = Math.PI * 2;
const empty = (sr, sec) => new Float32Array(Math.ceil(sr * sec));
const k1 = (sr, f) => 1 - Math.exp((-TAU * Math.min(f, sr * 0.45)) / sr);
export function level(x, top = 1) {
  let m = 0;
  for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
  // the last few milliseconds go to nothing, so that nothing ends with a click
  const n = Math.min(400, x.length >> 2);
  for (let i = 0; i < x.length; i++) x[i] *= (top / (m || 1)) * Math.min(1, (x.length - 1 - i) / n);
  return x;
}
// Noise through a low pass that slides from f0 towards f1 (tau: how fast), and fades with e-time d. hp: what is taken away below. up: seconds to rise
function hiss(x, sr, { at = 0, f0, f1 = f0, tau = 0.05, d, v = 1, hp = 0, up = 0.0004, two = true }) {
  let l = 0,
    l2 = 0,
    h = 0;
  const kh = hp ? k1(sr, hp) : 0,
    s = (at * sr) | 0,
    e = Math.min(x.length, s + ((d * 8 + up) * sr) | 0);
  let k = 0,
    a = 0;
  for (let i = s; i < e; i++) {
    const t = (i - s) / sr;
    if (((i - s) & 15) === 0) {
      k = k1(sr, f1 + (f0 - f1) * Math.exp(-t / tau));
      a = v * Math.exp(-t / d) * Math.min(1, t / up);
    }
    l += (rnd() * 2 - 1 - l) * k;
    l2 += (l - l2) * k;
    let y = two ? l2 : l;
    if (kh) (h += (y - h) * kh), (y -= h);
    x[i] += y * a;
  }
}
// The pressure wave of a blast: up at once, down through zero, and a long shallow suction. T: length of the push in seconds
function wave(x, sr, at, T, v) {
  const s = (at * sr) | 0,
    n = Math.min(x.length - s, (T * 9 * sr) | 0);
  for (let i = 0; i < n; i++) {
    const t = i / sr / T;
    x[s + i] += v * (1 - t) * Math.exp(-1.1 * t) * Math.min(1, (i + 1) / 3);
  }
}
// A tone that slides from f0 to f1
function tone(x, sr, { at = 0, f0, f1 = f0, tau = 0.1, d, v = 1, up = 0.002, vib = 0, rate = 0 }) {
  const s = (at * sr) | 0,
    e = Math.min(x.length, s + (d * 7 * sr) | 0),
    B = sr > 20000 ? 16 : 4;
  let p = rnd() * TAU * (up > 0.001 ? 1 : 0);
  for (let i = s; i < e; i += B) {
    const t = (i - s) / sr,
      a = v * Math.exp(-t / d),
      da = (v * Math.exp(-(t + B / sr) / d) - a) / B,
      w = (TAU * (f1 + (f0 - f1) * Math.exp(-t / tau)) * (vib ? 1 + vib * Math.sin(TAU * rate * t) : 1)) / sr;
    for (let j = 0; j < B && i + j < e; j++) x[i + j] += Math.sin((p += w)) * (a + da * j) * (t < up ? Math.min(1, (t + j / sr) / up) : 1);
  }
}
// Takes away what is under f. Shots that follow each other within a tenth of a second would else grow together into one long rumble
const thin = (x, sr, f) => {
  const k = k1(sr, f);
  for (let n = 0; n < 2; n++) for (let i = 0, h = 0; i < x.length; i++) (h += (x[i] - h) * k), (x[i] -= h);
  return x;
};
const press = (x, k) => {
  const n = Math.tanh(k);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / n;
  return x;
};

// ---- guns ----
// T: the push at the muzzle. body: how dark. boom: the low blow under it. tail: how long the air rolls
const GUNS = {
  rifle: { T: 0.0007, f: 7500, body: 1500, boom: 210, bv: 0.3, tail: 0.07, sec: 0.5, drive: 2.2, hp: 190 },
  mg: { T: 0.0013, f: 5200, body: 820, boom: 150, bv: 0.7, tail: 0.055, sec: 0.5, drive: 2.4, hp: 135 },
  cannon: { T: 0.0032, f: 3400, body: 420, boom: 84, bv: 1.2, tail: 0.1, sec: 0.8, drive: 2.6, hp: 70 },
};
export function gun(sr, kind) {
  const G = GUNS[kind],
    x = empty(sr, G.sec),
    j = rr(0.94, 1.06);
  wave(x, sr, 0, G.T * j, 1.6);
  hiss(x, sr, { f0: G.f * j, f1: G.body, tau: 0.007, d: 0.013, v: 3 });
  hiss(x, sr, { f0: G.body * 1.6, f1: G.body * 0.3, tau: 0.05, d: G.tail * 0.5, v: 2.4, up: 0.002 });
  tone(x, sr, { f0: G.boom * 2.1, f1: G.boom * 0.8, tau: 0.018, d: 0.02 + G.T * 12, v: G.bv, up: 0.001 });
  hiss(x, sr, { at: 0.03, f0: G.body * 0.7, f1: 160, tau: 0.12, d: G.tail, v: 0.75, up: 0.03 });
  if (kind === 'rifle') for (const t of [0.028, 0.047]) hiss(x, sr, { at: t * j, f0: 7000, hp: 2200, d: 0.004, v: 0.35 }); // the bolt
  if (kind === 'mg') hiss(x, sr, { at: 0.036 * j, f0: 5200, hp: 1400, d: 0.007, v: 0.4 }); // the belt
  return level(thin(press(x, G.drive), sr, G.hp));
}
// A tank gun, or a field gun, that fires
export function cannon(sr) {
  const x = empty(sr, 2.6);
  wave(x, sr, 0, 0.009, 2.2);
  hiss(x, sr, { f0: 5200, f1: 300, tau: 0.03, d: 0.06, v: 3 });
  hiss(x, sr, { f0: 700, f1: 90, tau: 0.25, d: 0.35, v: 3.2, up: 0.004 });
  tone(x, sr, { f0: 78, f1: 34, tau: 0.12, d: 0.24, v: 1.5 });
  return level(press(x, 2.4));
}

// ---- rounds that pass, and where they end ----
// The crack: an N-shaped wave a third of a millisecond long, thrown back once by whatever is near, and a breath of torn air
export function crack(sr) {
  const x = empty(sr, 0.16),
    n = Math.round(sr * rr(0.00026, 0.00036));
  for (const [at, v] of [[0.0005, 1], [rr(0.0021, 0.0042), -0.5], [rr(0.006, 0.011), 0.25]]) {
    const s = (at * sr) | 0;
    for (let i = 0; i <= n; i++) x[s + i] += v * (1 - (2 * i) / n);
  }
  hiss(x, sr, { at: 0.0005, f0: 15000, hp: 2600, d: 0.0035, v: 1.1, two: false });
  hiss(x, sr, { at: 0.002, f0: 7500, f1: 2400, tau: 0.03, hp: 900, d: 0.022, v: 0.55, up: 0.002 });
  return level(x);
}
// So close that the air behind the round is heard: a tearing hiss that falls
export function whiz(sr) {
  const x = empty(sr, 0.3),
    y = empty(sr, 0.3);
  hiss(y, sr, { f0: 6500, f1: 1100, tau: 0.07, hp: 1000, d: 0.09, v: 1, up: 0.028 });
  tone(x, sr, { f0: 3100 * rr(0.85, 1.15), f1: 1250, tau: 0.06, d: 0.035, v: 0.06, up: 0.02, vib: 0.03, rate: 190 });
  for (let i = 0; i < x.length; i++) x[i] += y[i];
  return level(x);
}
export function impact(sr, what) {
  const x = empty(sr, what === 'wall' ? 0.45 : 0.35);
  const grains = (n, to, f, v) => {
    for (let i = 0; i < n; i++) hiss(x, sr, { at: 0.012 + to * rnd() ** 1.6, f0: f * rr(0.6, 1.5), hp: f * 0.35, d: rr(0.0015, 0.006), v: v * rr(0.3, 1) });
  };
  if (what === 'ground') {
    hiss(x, sr, { f0: 2600, f1: 260, tau: 0.012, d: 0.028, v: 2.4 });
    tone(x, sr, { f0: 210, f1: 80, tau: 0.02, d: 0.03, v: 0.7 });
    grains(16, 0.24, 2600, 0.5);
  } else if (what === 'tree') {
    hiss(x, sr, { f0: 4200, f1: 700, tau: 0.008, d: 0.014, v: 2 });
    for (const [f, v] of [[390, 1], [910, 0.6], [1730, 0.3]]) tone(x, sr, { f0: f * rr(0.93, 1.07), d: 0.022, v, up: 0.0006 });
    grains(7, 0.1, 3400, 0.4);
  } else {
    hiss(x, sr, { f0: 11000, f1: 1800, tau: 0.01, hp: 500, d: 0.012, v: 2.6 });
    tone(x, sr, { f0: 640 * rr(0.8, 1.2), f1: 420, d: 0.014, v: 0.6, up: 0.0006 });
    grains(22, 0.3, 4600, 0.55);
  }
  return level(x);
}
// A round that glances off stone and goes on, tumbling
export function ricochet(sr) {
  const x = empty(sr, 0.75),
    f = rr(2300, 3300);
  tone(x, sr, { f0: f, f1: f * 0.38, tau: 0.3, d: 0.17, v: 1, up: 0.004, vib: 0.025, rate: rr(38, 70) });
  tone(x, sr, { f0: f * 1.51, f1: f * 0.55, tau: 0.26, d: 0.1, v: 0.35, up: 0.004, vib: 0.03, rate: 55 });
  hiss(x, sr, { f0: 5200, f1: 1500, tau: 0.2, hp: 1200, d: 0.1, v: 0.6, up: 0.005 });
  return level(x);
}
// Struck yourself: a blow against the frame, carbon that rings short and hard, and something loose
export function struck(sr) {
  const x = empty(sr, 0.6);
  wave(x, sr, 0, 0.0016, 1.8);
  hiss(x, sr, { f0: 12000, f1: 900, tau: 0.006, d: 0.012, v: 3.4 });
  tone(x, sr, { f0: 260, f1: 62, tau: 0.02, d: 0.05, v: 1.7, up: 0.0008 });
  for (const [f, v, d] of [[870, 0.75, 0.04], [1490, 0.6, 0.03], [2380, 0.55, 0.05], [3710, 0.35, 0.035]]) tone(x, sr, { f0: f * rr(0.95, 1.05), d, v, up: 0.0005 });
  for (let i = 0; i < 6; i++) hiss(x, sr, { at: 0.05 + 0.3 * rnd() ** 1.4, f0: 6000, hp: 1700, d: rr(0.002, 0.006), v: rr(0.15, 0.6) });
  return level(press(x, 2.6));
}

// ---- explosions ----
// small: a grenade, a light charge. charge: against earth. metal: a vehicle goes. fuel: it does not crack, it breathes.
const BANGS = {
  small: { T: 0.0022, crack: 1.3, d: 0.05, f: 1500, low: 0.1, sub: [120, 46, 0.09], sv: 0.8, tail: 0.28, sec: 1.8, drive: 3.4 },
  charge: { T: 0.0048, crack: 1, d: 0.09, f: 1100, low: 0.13, sub: [96, 36, 0.15], sv: 1.1, tail: 0.5, sec: 3.2, drive: 3.4 },
  metal: { T: 0.0042, crack: 1.15, d: 0.1, f: 1500, low: 0.12, sub: [90, 38, 0.15], sv: 1, tail: 0.5, sec: 3.2, drive: 3.8 },
  fuel: { T: 0.016, crack: 0.12, d: 0.24, f: 520, low: 0.4, sub: [64, 27, 0.32], sv: 1.2, tail: 0.75, sec: 4, drive: 2.2 },
};
export function bang(sr, kind) {
  const B = BANGS[kind],
    x = empty(sr, B.sec),
    j = rr(0.92, 1.08);
  wave(x, sr, 0, B.T * j, 2.2 * Math.max(0.5, B.crack));
  hiss(x, sr, { f0: 13000, f1: 2200, tau: 0.004, d: 0.009, v: 4 * B.crack });
  hiss(x, sr, { f0: B.f * 3.4, f1: B.f * 0.5, tau: 0.04, d: B.d, v: 3.2, up: kind === 'fuel' ? 0.06 : 0.001 });
  hiss(x, sr, { f0: B.f * 0.5, f1: 85, tau: 0.22, d: B.low, v: 4.4, up: kind === 'fuel' ? 0.09 : 0.004 });
  tone(x, sr, { f0: B.sub[0] * j, f1: B.sub[1], tau: 0.06, d: B.sub[2], v: B.sv, up: 0.003 });
  // the air that comes back, in uneven waves
  for (let i = 0; i < 4; i++) hiss(x, sr, { at: 0.12 + i * rr(0.1, 0.22), f0: 420, f1: 70, tau: 0.3, d: B.tail * rr(0.5, 0.9), v: 0.9 * 0.72 ** i, up: 0.05 });
  if (kind === 'metal') {
    for (const f of [231, 397, 611, 903, 1340, 2030, 2770]) tone(x, sr, { at: 0.004, f0: f * rr(0.95, 1.05), f1: f * 0.97, tau: 0.2, d: rr(0.03, 0.1), v: 0.3 * (300 / f) ** 0.2, up: 0.001 });
    for (let i = 0; i < 9; i++) hiss(x, sr, { at: 0.03 + 0.5 * rnd(), f0: 5200, hp: 900, d: rr(0.004, 0.014), v: rr(0.2, 0.7) });
  }
  if (kind === 'fuel') {
    // the fire takes hold: a roar that flutters
    const y = empty(sr, B.sec);
    hiss(y, sr, { at: 0.12, f0: 900, f1: 260, tau: 0.7, d: 1.05, v: 2, up: 0.22 });
    let a = 1,
      b = 1;
    for (let i = 0; i < y.length; i++) {
      if (i % 900 === 0) b = rr(0.4, 1.3);
      a += (b - a) * 0.0012;
      x[i] += y[i] * a;
    }
  }
  return level(press(x, B.drive));
}
// The same from far away: no edge left, only pressure that rolls in, thrown about by the land. Low, so 12000 samples a second are plenty
export function roll(sr, sec = 5) {
  const x = empty(sr, sec);
  tone(x, sr, { f0: 58, f1: 30, tau: 0.12, d: 0.24, v: 0.9, up: 0.012 });
  hiss(x, sr, { f0: 420, f1: 80, tau: 0.14, d: 0.26, v: 5, up: 0.012 });
  let t = 0.16;
  for (let i = 0; i < 9; i++, t += rr(0.09, 0.42)) hiss(x, sr, { at: t, f0: rr(130, 260), f1: 55, tau: 0.35, d: rr(0.22, 0.6), v: 3.4 * 0.74 ** i * rr(0.5, 1.2), up: rr(0.03, 0.12) });
  return level(press(x, 1.5));
}
// What was thrown up comes down: clods and gravel, or pieces of a vehicle
export function debris(sr, metal) {
  const x = empty(sr, 3.4);
  for (let i = 0; i < 70; i++) {
    const at = 0.15 + 2.7 * (rnd() * 0.6 + rnd() * 0.4),
      big = rnd() ** 5,
      v = (0.12 + 0.88 * big) * (1 - at / 4);
    hiss(x, sr, { at, f0: rr(1600, 4200) * (1 - 0.7 * big), f1: 300, tau: 0.01, hp: 160, d: 0.004 + 0.02 * big, v: v * 1.6 });
    if (big > 0.3) tone(x, sr, { at, f0: rr(120, 190), f1: 60, tau: 0.02, d: 0.03, v: 0.7 * v });
  }
  if (metal)
    for (let i = 0; i < 13; i++) {
      const at = 0.3 + 2.5 * rnd(),
        f = rr(500, 2100),
        v = rr(0.1, 0.55) * (1 - at / 4);
      for (const [r, q] of [[1, 1], [1.47, 0.7], [2.09, 0.6], [2.83, 0.4]]) tone(x, sr, { at, f0: f * r, d: rr(0.03, 0.13), v: v * q, up: 0.0006 });
      hiss(x, sr, { at, f0: 6000, hp: 1300, d: 0.005, v });
    }
  return level(x);
}
// A cartridge that goes off in the fire
export function pop(sr) {
  const x = empty(sr, 0.3);
  wave(x, sr, 0, rr(0.0005, 0.0014), 1.4);
  hiss(x, sr, { f0: rr(5000, 9000), f1: 700, tau: 0.008, d: 0.013, v: 2.6 });
  hiss(x, sr, { f0: 900, f1: 200, tau: 0.05, d: 0.04, v: 1.4, up: 0.002 });
  return level(press(x, 2));
}

// ---- far away ----
// One gun of a battery, kilometers off
export function thump(sr) {
  const x = empty(sr, 2.6),
    f = rr(34, 52);
  tone(x, sr, { f0: f * 1.5, f1: f, tau: 0.1, d: 0.2, v: 1, up: 0.03 });
  for (let i = 0, t = 0; i < 4; i++, t += rr(0.12, 0.4)) hiss(x, sr, { at: t, f0: rr(90, 170), f1: 48, tau: 0.3, d: rr(0.2, 0.42), v: 4.5 * 0.6 ** i, up: 0.05 });
  return level(x);
}
export function thunder(sr) {
  const x = empty(sr, 9);
  for (let i = 0, t = 0.1; i < 16 && t < 6; i++, t += rr(0.08, 0.75)) hiss(x, sr, { at: t, f0: rr(110, 300) * (1 - t / 12), f1: 45, tau: 0.5, d: rr(0.3, 0.9), v: rr(1.2, 3.6) * (1 - t / 7.5), up: rr(0.06, 0.35) });
  return level(x);
}
// A machine gun two kilometers away: a dull knocking, never quite even
export function knock(sr) {
  const n = 5 + ((rnd() * 9) | 0),
    x = empty(sr, n * 0.1 + 0.7);
  for (let i = 0, t = 0.01; i < n; i++, t += rr(0.082, 0.098)) {
    const v = rr(0.7, 1);
    hiss(x, sr, { at: t, f0: 640, f1: 200, tau: 0.02, hp: 90, d: 0.022, v: 3 * v, up: 0.004 });
    hiss(x, sr, { at: t + 0.05, f0: 300, f1: 120, tau: 0.05, d: 0.09, v: 0.7 * v, up: 0.03 });
  }
  return level(x);
}

// ---- rooms ----
// What a place does with a clap, for a ConvolverNode: left and right.
// sec: until it is gone. first: how soon the first wall answers. f: what is left of the treble. slaps: [when, how much], walls far enough to be told apart.
// up: seconds it takes to fill, leaves and trunks answer one after another
export const ROOMS = {
  room: { sec: 0.42, first: 0.004, f: 6500, f1: 2600, early: 16, spread: 0.03 },
  stair: { sec: 1.5, first: 0.003, f: 5200, f1: 1700, early: 26, spread: 0.06 },
  street: { sec: 1.15, first: 0.022, f: 6500, f1: 1900, early: 11, spread: 0.13 },
  wood: { sec: 0.95, first: 0.02, f: 2600, f1: 900, early: 0, spread: 0, up: 0.11 },
};
export function room(sr, name) {
  const R = ROOMS[name];
  return [0, 1].map(() => {
    const x = empty(sr, R.sec * 0.75), // by then it is 40 dB down, and what comes after costs as much as what came before
      s = (R.first * sr) | 0,
      up = R.up || 0.002;
    let l = 0,
      h = 0;
    for (let i = s; i < x.length; i++) {
      const t = (i - s) / sr;
      l += (rnd() * 2 - 1 - l) * k1(sr, R.f1 + (R.f - R.f1) * Math.exp((-t * 5) / R.sec));
      h += (l - h) * k1(sr, 90);
      x[i] = (l - h) * Math.exp((-t * 6.2) / R.sec) * Math.min(1, t / up) * 0.7;
    }
    for (let i = 0; i < R.early; i++) {
      const at = s + ((R.spread * rnd() ** 1.3) * sr | 0),
        v = (rnd() < 0.5 ? -1 : 1) * rr(0.5, 1.6) * (1 - (at - s) / sr / R.spread / 1.4);
      for (let j = 0; j < 5; j++) x[at + j] += v * [0.4, 0.9, 1, 0.6, 0.2][j]; // a little soft, no wall is a mirror
    }
    const n = 300;
    for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n;
    return x;
  });
}

// ---- what has to be made, and how many of each, so that two are never quite alike ----
const LOW = 12000;
export const LIST = [
  ['struck', 3, struck],
  ['crack', 6, crack],
  ['whiz', 3, whiz],
  ...['rifle', 'mg', 'cannon'].map((k) => [k, 4, (s) => gun(s, k)]),
  ...['charge', 'small', 'metal', 'fuel'].map((k) => ['bang.' + k, k === 'charge' ? 3 : 2, (s) => bang(s, k)]),
  ['roll', 3, roll, LOW],
  ['tank', 2, cannon],
  ...['ground', 'wall', 'tree'].map((k) => ['at.' + k, 3, (s) => impact(s, k)]),
  ['ricochet', 3, ricochet],
  ['debris', 2, (s) => debris(s, false)],
  ['debris.metal', 2, (s) => debris(s, true)],
  ['pop', 4, pop],
  ['thump', 4, thump, LOW],
  ['knock', 3, knock, LOW],
  ['thunder', 2, thunder, LOW],
];
