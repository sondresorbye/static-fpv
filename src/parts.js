// What a drone can be built from, and what every choice does to the physics. No rendering, so it can be tested in node.
// The standard build is FRAMES itself, untouched. All other builds are copies with factors on the existing parameters.
import { Quad, FRAMES, RHO, G as GR, TAU } from './quad.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// k: factors on frame parameters. x: game effects outside the physics. dm: extra mass in kg for a 5" drone (scaled by size).
export const PARTS = {
  motor: {
    name: 'Motor',
    opts: {
      std: { name: 'Balanced', d: 'Even in everything. The way the drone comes.' },
      quick: {
        name: 'Quick',
        d: 'Follows the throttle faster, but lifts less.',
        k: { R: 1.3, Jr: 0.7, kQ: 1.13, kv: 0.98 },
        dm: -0.02,
        tip: -1,
      },
      lift: {
        name: 'Heavy lift',
        d: 'More power at full throttle, but heavier and slower to respond.',
        k: { R: 0.7, Jr: 1.35, kv: 1.05, ilim: 1.15 },
        dm: 0.044,
        tip: 1,
      },
    },
  },
  prop: {
    name: 'Props',
    opts: {
      std: { name: 'Standard', d: 'Normal pitch. A balance between speed and flight time.' },
      soft: {
        name: 'Quiet',
        d: 'The enemy hears you later. Lower top speed.',
        k: { J0: 0.81, kT: 0.8, kQ: 0.6, Jr: 0.94 },
        x: { hear: 0.82 },
      },
      hard: {
        name: 'Aggressive',
        d: 'Higher top speed, but heard from far away.',
        k: { J0: 1.27, kT: 1.35, kQ: 1.74, Jr: 1.1 },
        x: { hear: 1.2 },
      },
    },
  },
  batt: {
    name: 'Battery',
    opts: {
      std: { name: 'Standard', d: 'The usual weight and capacity.' },
      light: { name: 'Light', d: 'A lighter drone, but clearly less flight time.', cap: 0.66 },
      long: { name: 'Long range', d: 'Much more flight time, but harder to brake and turn.', cap: 1.5 },
    },
  },
  cam: {
    name: 'Camera',
    opts: {
      std: { name: 'Standard', d: 'The field of view you chose in the settings.' },
      clear: {
        name: 'Low light',
        d: 'Less noise, brighter indoors. Narrower field of view.',
        dm: 0.012,
        x: { fov: -16, grain: 0.55, gain: 0.45 },
      },
      wide: { name: 'Wide angle', d: 'You see more to the sides, but targets look smaller.', dm: 0.003, x: { fov: 14, grain: 1.2 } },
    },
  },
  link: {
    name: 'Video and link',
    opts: {
      std: { name: 'Standard', d: 'Normal transmitter and antenna.' },
      far: {
        name: 'Long range',
        d: 'Stronger behind terrain, but jammers reach it from further away.',
        dm: 0.022,
        x: { db: 7, jam: 1.35, load: 1.2 },
      },
      anti: {
        name: 'Anti-jam',
        d: 'You get a third closer to a jammer. Weaker at a distance.',
        dm: 0.01,
        x: { db: -5, jam: 0.55 },
      },
    },
  },
  load: {
    name: 'Payload',
    opts: {
      std: { name: 'Standard', d: 'Works against most things.' },
      frag: { name: 'Fragmentation', d: 'Wider reach against soldiers, weak against armor.', lm: 1.15, x: { men: 7.6, hard: 0.55 } },
      shaped: { name: 'Shaped charge', d: 'Strong against vehicles, short reach against soldiers.', lm: 1.12, x: { men: 4.2, hard: 1.45 } },
      light: { name: 'Light', d: 'Half the weight makes a quicker drone. Less effect.', lm: 0.5, k: { cda: 0.93 }, x: { men: 5, hard: 0.62 } },
    },
  },
};
// Colours on the frame and the load: [ground, first patch, second patch], linear mixing happens in the shader. s: patch size.
export const PAINTS = {
  std: { name: 'Carbon', c: ['#17181a', '#17181a', '#17181a'], load: ['#4a4f36', '#4a4f36', '#42472f'], s: 1, raw: 1 },
  olive: { name: 'Olive', c: ['#4b5133', '#4b5133', '#434930'], s: 1 },
  earth: { name: 'Earth', c: ['#5a4a33', '#3b3524', '#6f6042'], s: 1 },
  sand: { name: 'Stubble', c: ['#8b7a50', '#6d6240', '#a3946a'], s: 0.8 },
  winter: { name: 'Winter', c: ['#c3c6c2', '#8e9490', '#5d625c'], s: 1.2 },
  night: { name: 'Night', c: ['#22262c', '#15181c', '#30363c'], s: 1 },
  ruin: { name: 'Ruin', c: ['#77746c', '#54504a', '#7d5645'], s: 0.7 },
  leaf: { name: 'Woodland', c: ['#38462a', '#1f2a1a', '#66693a'], s: 0.6 },
  rust: { name: 'Rust', c: ['#5b3a28', '#3a2a22', '#6e6256'], s: 0.8 },
  haze: { name: 'Haze', c: ['#8d989d', '#7b878d', '#a4acae'], s: 1.5 },
  drill: { name: 'Training', c: ['#b9531f', '#b9531f', '#c9c3b2'], s: 1.1, bands: 1 },
  worn: { name: 'Worn', c: ['#4b5133', '#232522', '#6a5c44'], s: 0.35 },
};
export const PROPS = {
  std: { name: 'Gray', c: '#6d6a62' },
  smoke: { name: 'Smoke', c: '#24262a' },
  green: { name: 'Dark green', c: '#37452c' },
  signal: { name: 'Orange', c: '#c0531d' },
};
export const SLOTS = ['motor', 'prop', 'batt', 'cam', 'link', 'load'];
export const STD = { motor: 'std', prop: 'std', batt: 'std', cam: 'std', link: 'std', load: 'std', paint: 'std', blades: 'std' };
export const X0 = { hear: 1, fov: 0, grain: 1, gain: 0, db: 0, jam: 1, load: 0, men: 6, hard: 1 };
// Keeps only choices that exist, so old or damaged saves fall back to standard.
export const tidy = (id, s) => {
  const o = { ...STD };
  for (const k of SLOTS) if (s && typeof s[k] === 'string' && Object.hasOwn(PARTS[k].opts, s[k])) o[k] = s[k];
  if (s && typeof s.paint === 'string' && Object.hasOwn(PAINTS, s.paint)) o.paint = s.paint;
  if (s && typeof s.blades === 'string' && Object.hasOwn(PROPS, s.blades)) o.blades = s.blades;
  if (!FRAMES[id].payload) o.load = 'std';
  return o;
};
// Weight of the battery and of the load inside the frame's total weight, kg.
export const battMass = (f) => f.capacity * f.cells * 0.0205;
export const loadMass = (f) => (f.payload ? f.mass * 0.27 * Math.min(1, f.payload) : 0);

// How strongly one unit of motor command turns the drone, at the frequency where the controller works.
function plant(f) {
  const Ke = 60 / (TAU * f.kv),
    w = 1.25 * Math.sqrt((f.mass * GR) / (4 * f.kT)),
    V = f.cells * 3.95,
    a = (Ke * Ke) / f.R + 2 * f.kQ * w,
    tau = f.Jr / a,
    g = (2 * f.kT * w * V * Ke) / f.R / a / Math.hypot(1, 62 * tau),
    // the drone yaws by the motors' own torque: quick at first, then held back by the rotor
    yawT = (((V * Ke) / f.R) * Math.hypot(40, (2 * f.kQ * w) / f.Jr)) / Math.hypot(40, a / f.Jr);
  return { roll: (g * f.arm) / f.inertia[2], pitch: (g * f.arm) / f.inertia[0], yaw: yawT / f.inertia[1], tau };
}
export function buildFrame(id, sel) {
  const b = FRAMES[id],
    s = tidy(id, sel),
    x = { ...X0 },
    size = b.mass / 0.68;
  let same = true;
  const f = { ...b, inertia: b.inertia.slice(), cda: b.cda.slice() };
  let dm = 0,
    ti = 0; // mass at the arm tips turns the drone more slowly than mass in the middle
  for (const k of SLOTS) {
    const o = PARTS[k].opts[s[k]];
    Object.assign(x, o.x);
    if (s[k] === 'std') continue;
    same = false;
    for (const [n, v] of Object.entries(o.k || {})) f[n] = Array.isArray(f[n]) ? f[n].map((a) => a * v) : f[n] * v;
    if (o.dm) {
      dm += o.dm * size;
      if (o.tip) ti += o.dm * size;
    }
    if (o.cap) {
      dm += battMass(b) * (o.cap - 1);
      f.capacity *= o.cap;
      f.cellR *= Math.pow(o.cap, -0.8);
      f.cda = f.cda.map((a) => a * (1 + (o.cap - 1) * 0.08));
    }
    if (o.lm) dm += loadMass(b) * (o.lm - 1);
  }
  if (same) return { f: b, x, s, std: true };
  f.mass += dm;
  if (x.load) f.aux = 1.3 + x.load; // stronger video transmitter
  const mid = (dm - ti) / b.mass;
  for (let i = 0; i < 3; i++) f.inertia[i] *= Math.max(0.6, 1 + mid * 0.7) + (ti * 2 * f.arm * f.arm * (i === 1 ? 2 : 1)) / b.inertia[i];
  // same feel on the sticks: gains follow inertia, thrust and motor response
  const p0 = plant(b),
    p1 = plant(f),
    lag = Math.sqrt(p1.tau / p0.tau),
    g = { r: p0.roll / p1.roll, p: p0.pitch / p1.pitch, y: Math.sqrt(p0.yaw / p1.yaw) };
  f.pid = {};
  for (const a of ['r', 'p', 'y']) {
    const [P, I, D, F] = b.pid[a],
      k = g[a];
    f.pid[a] = [P * k, I * k, D * k * lag, F * k];
  }
  return { f, x, s, std: false };
}

// ---- the numbers shown in the workshop, flown by the same physics as the game ----
const N = { r: 0, p: 0, y: 0, t: 0, mode: 'acro' },
  ENV = { wind: [0, 0, 0], turb: 0, ground: null, groundY: -999 };
const rig = (id, f) => {
  const q = new Quad(id);
  q.setFrame(id, f);
  q.reset(0, 500, 0, 0);
  q.armed = true;
  return q;
};
// Holds the drone at a nose-down angle and lets speed and battery settle. A steering loop on top keeps the height.
function glide(q, sec, step) {
  const h = 1 / 1000;
  for (let i = 0, n = sec * 1000; i < n; i++) {
    const [a, t] = step(q, h);
    q.q = [Math.cos(a / 2), -Math.sin(a / 2), 0, 0];
    q.w = [0, 0, 0];
    q.step(h, { ...N, t }, ENV);
  }
}
const cache = new Map();
export function numbers(id, sel) {
  const s = tidy(id, sel),
    key = id + SLOTS.map((k) => s[k]).join();
  if (cache.has(key)) return cache.get(key);
  const { f, x } = buildFrame(id, s),
    o = { x };
  // full throttle on the bench
  let q = rig(id, f);
  o.mass = q.f.mass; // with the grenades, for the one that carries them
  glide(q, 0.45, (q) => ((q.v = [0, 0, 0]), [0, 1]));
  const om = q.om[0];
  o.twr = (4 * f.kT * om * om) / q.f.mass / GR;
  o.amps = q.amps;
  // hover
  q = rig(id, f);
  let t = 0.2,
    I = 0;
  const hold = (q, h) => {
    I = clamp(I - q.v[1] * h * 0.25, -0.2, 0.6);
    return (t = clamp(0.18 + I - q.v[1] * 0.12, 0, 1));
  };
  glide(q, 2.5, (q, h) => [0, hold(q, h)]);
  o.hover = t;
  o.hoverAmps = q.amps;
  // from hover to 90 % of full rpm
  const h0 = t;
  o.spool = 0.5;
  for (let i = 0; i < 500; i++) {
    glide(q, 0.001, (q) => ((q.v = [0, 0, 0]), [0, 1]));
    if (q.om[0] > 0.9 * om) {
      o.spool = i / 1000;
      break;
    }
  }
  // level top speed: full throttle, the nose is lowered until the height holds
  q = rig(id, f);
  let a = 1.15;
  q.v = [0, 0, -30];
  glide(q, 7, (q, h) => {
    a = clamp(a + (q.v[1] * 0.35 + (q.v[1] - (q.v1 || 0)) * 30) * h, 0.3, 1.55);
    q.v1 = q.v[1];
    return [a, 1];
  });
  o.top = -q.v[2] * 3.6;
  // cruise at 60 km/h
  q = rig(id, f);
  a = 0.4;
  I = h0;
  q.v = [0, 0, -60 / 3.6];
  let ia = 0.4,
    used = 0,
    n = 0;
  glide(q, 4.5, (q, h) => {
    if (n++ === 2500) used = q.used;
    const e = 60 / 3.6 + q.v[2];
    ia = clamp(ia + e * h * 0.12, 0, 1.2);
    a = clamp(ia + e * 0.06, 0, 1.2);
    I = clamp(I - q.v[1] * h * 0.25, -0.2, 0.8);
    return [a, clamp(I - q.v[1] * 0.12, 0, 1)];
  });
  o.cruise = (q.used - used) * 1800; // mean over the last two seconds
  o.time = (0.85 * f.capacity * 60) / o.cruise;
  // roll: the fastest the motors can turn it, from hover, deg/s in the first 60 ms of full stick
  q = rig(id, f);
  for (let i = 0; i < 1200; i++) q.step(1 / 4000, { ...N, t: h0 }, ENV);
  let k = 0;
  for (; k < 1200; k++) {
    const T = clamp(h0, 0, 1);
    q.control = roll(T);
    q.step(1 / 4000, N, ENV);
    if (Math.abs(q.w[2]) > 5.236) break;
  }
  o.flick = k / 4;
  cache.set(key, o);
  return o;
}
// motors on one side full, the other idle
const roll = (T) =>
  function () {
    this.cmd = [0.055, 0.055, Math.min(1, T * 2 + 0.3), Math.min(1, T * 2 + 0.3)];
  };
