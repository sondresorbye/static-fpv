import * as T from 'three';
import { Geo, matte, clamp } from './util.js';
import { cuts } from './world.js';
import { TYPES } from './units.js';
import { MISSIONS } from './missions.js';
// The grenade drone: four small grenades, let go one by one, and home again for more. Everything about it that is not
// flight dynamics lives here: the rack, the fall, the aiming help, the downward camera, the resupply point and the depot mission.
// All numbers are game numbers.
const N = 4,
  SLOT = [-0.108, -0.036, 0.036, 0.108], // four abreast under the belly
  ORDER = [0, 3, 1, 2], // outer ones first, so she stays level
  REACH = 5, // metres, soldiers in the open
  K = 0.3, // size of the bang next to the big payload
  GATE = { r: 9, h: 6, v: 5.5, t: 1.5 }, // resupply: how near, how low, how slow, how long
  GR = 9.81,
  DT = 0.05;
export const BOMBERS = 3;
export const CHOICE = {
  '': (n) => `Flyr rett i målet og går av når du er tett på. ${n} stykker.`,
  bomber: (n) => `Slipper fire granater og flyr hjem etter nye. ${n || BOMBERS} stykker.`,
};
const V = (a) => new T.Vector3(a[0], a[1], a[2]),
  UP = new T.Vector3(0, 1, 0);

// ---- what only the depot mission uses ----
const wheels = (g, xs, zs, r, w) => {
  for (const x of xs) for (const z of zs) g.cyl(x, r, z, r, w, '#1d1b19', 12, 'x').cyl(x * 1.02, r, z, r * 0.5, w, '#4b4a40', 8, 'x');
};
TYPES.flatbed = {
  hp: 16,
  name: 'Åpen lastebil',
  size: [2.6, 2.3, 7.6],
  pts: 120,
  make(h) {
    const c = '#5b6242',
      w = '#6b5b3c';
    wheels(h, [-1.05, 1.05], [2.4, -1.2, -2.5], 0.56, 0.4);
    h.box(0, 0.95, 0, 1.1, 0.3, 7.2, '#2a2a26')
      .box(0, 1.7, 2.45, 2.3, 1.35, 1.6, c, 0.92, 0.86)
      .box(0, 1.25, 3.5, 2.1, 0.75, 0.7, c)
      .box(0, 1.98, 3.24, 1.95, 0.55, 0.1, '#15191b', 0.95)
      .box(0, 1.18, -1.35, 2.5, 0.12, 4.7, w)
      .box(1.22, 1.5, -1.35, 0.07, 0.55, 4.7, c)
      .box(-1.22, 1.5, -1.35, 0.07, 0.55, 4.7, c)
      .box(0, 1.5, -3.68, 2.5, 0.55, 0.07, c)
      .box(0, 1.6, 1.02, 2.5, 0.8, 0.07, c);
    for (const [x, z, y] of [
      [-0.6, -0.1, 0],
      [0.55, -0.2, 0],
      [-0.55, -1.5, 0],
      [0.6, -1.6, 0],
      [0.1, -2.9, 0],
      [-0.5, -0.8, 1],
    ])
      h.box(x, 1.5 + y * 0.5, z, 1, 0.48, 0.9, (x + z) % 1 > -0.4 ? '#6e6140' : '#5f5b3b');
    for (const s of [-0.8, 0.8]) h.box(s, 1.2, 3.88, 0.25, 0.2, 0.05, '#d9d5b8');
  },
};
TYPES.mortar = {
  hp: 9,
  name: 'Bombekaster',
  size: [1.7, 1.2, 1.9],
  pts: 150,
  boom: 0.9,
  make(h) {
    h.cyl(0, 0.05, -0.35, 0.5, 0.1, '#3a3d2f', 14);
    h.set(new T.Matrix4().makeRotationX(0.42).setPosition(0, 0.1, -0.32)).cyl(0, 0.75, 0, 0.1, 1.5, '#4a4f39', 12);
    h.at(0, 0, 0);
    for (const s of [-1, 1]) h.at(s * 0.26, 0.5, 0.42, 0, 0.35, s * 0.42).box(0, 0, 0, 0.05, 1.1, 0.05, '#33372a');
    h.at(0, 0, 0);
    for (let i = 0; i < 5; i++) h.cyl(0.75, 0.09 + (i > 2 ? 0.17 : 0), -0.4 + (i % 3) * 0.2 + (i > 2 ? 0.1 : 0), 0.08, 0.62, '#6b6a45', 8, 'x');
    h.box(-0.75, 0.16, -0.1, 0.45, 0.32, 0.8, '#6e6140');
  },
};
// A low store with a hole in the roof. Drop one through it and everything inside is gone.
export const STORE = { x: 95, z: -112, yaw: 0.25, w: 9, d: 7, h: 3, hole: [-0.6, 0.3, 1.9] };
function store(W, scene) {
  const S = STORE,
    y = W.height(S.x, S.z) - 0.1,
    g = new Geo(),
    c = Math.cos(S.yaw),
    s = Math.sin(S.yaw),
    [hx, hz, hr] = S.hole,
    put = (x, z, y0, w, h, d, col) => W.solid(g, S.x + x * c + z * s, y + y0, S.z - x * s + z * c, w, h, d, S.yaw, col),
    w = S.w / 2,
    d = S.d / 2,
    wall = '#8b8475',
    roof = '#6a6258';
  put(0, -d, -0.4, S.w, S.h + 0.4, 0.3, wall);
  put(-w, 0, -0.4, 0.3, S.h + 0.4, S.d, wall);
  put(w, 0, -0.4, 0.3, S.h + 0.4, S.d, wall);
  put(-w / 2 - 0.6, d, -0.4, w - 1.2, S.h + 0.4, 0.3, wall);
  put(w / 2 + 0.6, d, -0.4, w - 1.2, S.h + 0.4, 0.3, wall);
  put(0, d, 2.3, 2.4, 0.7, 0.3, wall);
  // the roof in four pieces around the hole
  const e = 0.25,
    T2 = 0.22,
    piece = (x0, x1, z0, z1) => put((x0 + x1) / 2, (z0 + z1) / 2, S.h, x1 - x0, T2, z1 - z0, roof);
  piece(-w - e, hx - hr, -d - e, d + e);
  piece(hx + hr, w + e, -d - e, d + e);
  piece(hx - hr, hx + hr, -d - e, hz - hr);
  piece(hx - hr, hx + hr, hz + hr, d + e);
  g.at(S.x, y, S.z, S.yaw);
  for (const [x, z, l, a, r] of [
    [hx - hr + 0.35, hz - 0.8, 1.5, 0.2, 0.5],
    [hx + hr - 0.3, hz + 0.6, 1.3, -0.3, -0.6],
    [hx + 0.4, hz - hr + 0.4, 1.1, 1.4, 0.5],
  ]) {
    g.at(S.x + x * c + z * s, y + S.h - 0.1, S.z - x * s + z * c, S.yaw + a, 0, r).box(0, 0, 0, 0.09, 0.09, l, '#3e362c');
  }
  g.at(S.x, y, S.z, S.yaw).box(0, 0.03, 0, S.w - 0.3, 0.06, S.d - 0.3, '#5d574c');
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4,
      r = 0.4 + (i % 5) * 0.34,
      q = 0.16 + (i % 4) * 0.09;
    g.box(hx + Math.cos(a) * r, 0.05 + q / 2, hz + Math.sin(a) * r, q * 1.6, q, q, i % 3 ? '#6a6258' : '#857d6e');
  }
  const m = new T.Mesh(g.build(), matte());
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  S.floor = y + 0.06;
}

// ---- models ----
const grenade = (g, x = 0, y = 0, z = 0, k = 1) =>
  g
    .cyl(x, y, z, 0.028 * k, 0.12 * k, '#59603f', 12, 'z')
    .cyl(x, y, z - 0.078 * k, 0.017 * k, 0.036 * k, '#b98a3e', 12, 'z', 0.028 * k)
    .cyl(x, y, z + 0.02 * k, 0.0292 * k, 0.018 * k, '#d8d2ba', 12, 'z')
    .cyl(x, y, z + 0.082 * k, 0.026 * k, 0.044 * k, '#3b3f2c', 12, 'z', 0.012 * k)
    .box(x, y, z + 0.125 * k, 0.06 * k, 0.004 * k, 0.045 * k, '#2c2e24')
    .box(x, y, z + 0.125 * k, 0.004 * k, 0.06 * k, 0.045 * k, '#2c2e24');
function frame() {
  const a = 0.112,
    g = new Geo().at(0, 0, 0);
  g.box(0, 0, 0, 0.062, 0.006, 0.2, '#17181a')
    .box(0, 0.032, 0.0, 0.058, 0.005, 0.18, '#17181a')
    .box(0, 0.016, 0.03, 0.036, 0.022, 0.05, '#23303c')
    .box(0, 0.058, 0.012, 0.052, 0.042, 0.13, '#2d3a55')
    .box(0, 0.058, 0.012, 0.054, 0.044, 0.02, '#c9c3ae')
    .box(0, 0.017, -0.1, 0.034, 0.03, 0.022, '#0d0d0e')
    .cyl(0, 0.019, -0.117, 0.011, 0.014, '#2a3340', 10, 'z');
  for (const x of [-1, 1]) for (const z of [-0.08, 0.08]) g.cyl(x * 0.024, 0.016, z, 0.003, 0.03, '#8e8a80', 6);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      g.at((x * a) / 2, 0.0, (z * a) / 2, Math.atan2(x, z))
        .box(0, 0, 0, 0.017, 0.007, a * 1.42, '#191a1b')
        .at(0, 0, 0)
        .cyl(x * a, 0.012, z * a, 0.0165, 0.022, '#77746c', 12)
        .cyl(x * a, 0.027, z * a, 0.006, 0.01, '#b0aa9a', 8)
        .cyl(x * a, 0.026, z * a, 0.089, 0.0015, '#6d6a62', 22);
  // the rack
  g.box(0, -0.018, -0.05, 0.27, 0.008, 0.012, '#75716a').box(0, -0.018, 0.045, 0.27, 0.008, 0.012, '#75716a');
  for (const x of [-0.024, 0.024]) g.box(x, -0.01, 0, 0.008, 0.012, 0.12, '#3a3a38');
  g.cyl(-0.026, 0.05, 0.105, 0.0025, 0.1, '#111', 6).cyl(0.03, 0.02, 0.11, 0.009, 0.02, '#16181a', 8);
  // the camera that looks down
  g.box(0, -0.016, 0.075, 0.026, 0.024, 0.026, '#101112').cyl(0, -0.031, 0.075, 0.009, 0.008, '#2a3340', 10);
  return g.build();
}
function padGeo() {
  const g = new Geo().at(0, 0, 0);
  g.box(0, 0.03, 0, 3.2, 0.06, 3.2, '#3a3d34');
  for (const s of [-1, 1]) g.box(s * 1.42, 0.065, 0, 0.14, 0.02, 2.9, '#d8d4c4').box(0, 0.065, s * 1.42, 2.9, 0.02, 0.14, '#d8d4c4');
  g.box(0, 0.065, 0, 0.12, 0.02, 0.9, '#d8d4c4').box(-0.36, 0.065, 0, 0.12, 0.02, 1.3, '#d8d4c4').box(0.36, 0.065, 0, 0.12, 0.02, 1.3, '#d8d4c4');
  // ammunition boxes, batteries on charge, jerry cans, a few sandbags and a pole with a blue pennant
  g.at(3.1, 0, -0.6, 0.3).box(0, 0.25, 0, 1.1, 0.5, 0.6, '#5f5b3b').box(0, 0.55, -0.32, 1.1, 0.06, 0.55, '#6e6140');
  for (let i = 0; i < 4; i++) grenade(g, -0.36 + i * 0.24, 0.54, 0.02, 1.4);
  g.at(3.3, 0, 0.7, -0.2).box(0, 0.2, 0, 0.8, 0.4, 0.5, '#2c3138').box(-0.15, 0.45, 0, 0.16, 0.1, 0.3, '#2d3a55').box(0.15, 0.45, 0, 0.16, 0.1, 0.3, '#2d3a55');
  g.at(-2.9, 0, 0.9, 0.5).box(0, 0.24, 0, 0.18, 0.48, 0.36, '#4a5238').box(0.26, 0.24, 0.05, 0.18, 0.48, 0.36, '#4a5238');
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 7 - r; i++) {
      const a = Math.PI * (1.18 + ((i + r * 0.5) / 6) * 0.64);
      g.at(Math.cos(a) * 3.9, 0.11 + r * 0.2, -Math.sin(a) * 3.9, a + Math.PI / 2).box(0, 0, 0, 0.72, 0.22, 0.36, i % 2 ? '#8b8062' : '#7f7558', 0.9, 0.8);
    }
  g.at(-3.1, 0, -1.6).cyl(0, 1.5, 0, 0.035, 3, '#5a564a', 8).box(0.36, 2.78, 0, 0.7, 0.36, 0.02, '#3f74c4');
  return g.build();
}

export class Bomber {
  constructor(G) {
    this.G = G;
    const m = matte({ local: true }),
      one = grenade(new Geo().at(0, 0, 0)).build(),
      big = grenade(new Geo().at(0, 0, 0), 0, 0, 0, 2).build(); // in the air it is drawn twice the size, or nobody would see it
    this.model = new T.Mesh(frame(), m);
    this.model.castShadow = true;
    this.model.visible = false;
    this.nose = new T.Group(); // what the pilot sees of the rack
    this.rack = SLOT.map((x) => {
      const o = new T.Mesh(one, m),
        n = new T.Mesh(one, m);
      o.position.set(x, -0.052, 0);
      o.castShadow = true;
      n.position.set(x * 1.15, -0.112, -0.165);
      this.model.add(o);
      this.nose.add(n);
      return [o, n];
    });
    this.nose.visible = false;
    G.models.bomber = this.model;
    G.scene.add(this.model);
    G.cam.add(this.nose);
    this.pool = Array.from({ length: 8 }, () => {
      const o = new T.Mesh(big, m);
      o.visible = false;
      G.scene.add(o);
      return o;
    });
    const pg = padGeo(),
      pm = matte({ local: true });
    this.mats = [0, 1].map(() => {
      const o = new T.Mesh(pg, pm);
      o.castShadow = o.receiveShadow = true;
      o.visible = false;
      G.scene.add(o);
      return o;
    });
    store(G.world, G.scene);
    G.world.clearing(STORE.x, STORE.z, 6.5);
    for (const m of Object.values(MISSIONS)) if (m.bomber || m.frame === 'bomber' || m.pick) for (const p of [m.base, m.pad]) p && G.world.clearing(p.x, p.z, 3.4);
    this.live = [];
    this.later = [];
    this.pads = [];
    this.down = true;
    this.vS = [0, 0, 0];
    this.n = 0;
    this.eye = new Eye(G);
    this.stats = { drop: 0, trips: 0 };
  }
  get on() {
    return this.G.frame === 'bomber';
  }
  // a new mission, after G.base is set
  start() {
    const G = this.G,
      W = G.world;
    this.clear();
    this.stats = { drop: 0, trips: 0 };
    if (!this.on) return;
    this.pads = [G.base, G.m.pad].filter(Boolean).map((p) => ({ x: p.x, z: p.z, y: W.height(p.x, p.z) }));
    this.pads.forEach((p, i) => {
      const o = this.mats[i],
        n = W.slope(p.x, p.z, new T.Vector3());
      o.position.set(p.x, p.y - 0.02, p.z);
      o.quaternion.setFromUnitVectors(UP, n);
      o.visible = true;
    });
    this.told = false;
  }
  clear() {
    for (const g of this.live) g.o.visible = false;
    this.live = [];
    this.later = [];
    this.pads = [];
    for (const o of this.mats) o.visible = false;
    this.see = null;
    this.hit = null;
    this.nose.visible = this.model.visible = false;
  }
  // a fresh drone at the launch point
  spawn() {
    this.load(N);
    this.ring = 0;
    this.sw = undefined;
    this.vS = [0, 0, 0];
    this.hit = null;
    this.cool = 0;
    if (this.on && !this.told) {
      this.told = true;
      const c = this.G.input.cal,
        r = this.G.input.hasRadio && c && c.drop;
      this.G.log(r ? 'Bryteren slipper én granat om gangen. Q viser kameraet nedover.' : 'E eller venstre museknapp slipper én granat. Q viser kameraet nedover.');
    }
  }
  load(n) {
    this.n = this.on ? n : 0;
    if (this.on) this.G.q.carry(n);
    ORDER.forEach((s, i) => this.rack[s].forEach((o) => (o.visible = i >= N - n)));
  }

  // ---- letting go ----
  buttons() {
    const G = this.G,
      I = G.input,
      s = G.dropSw ?? null,
      mom = I.cal && I.cal.drop && I.cal.drop.mom;
    let go = I.hitKey('KeyE');
    if (I.hitKey('Mouse0')) go = true;
    if (s !== null && typeof this.sw === 'boolean' && s !== this.sw && (s || !mom)) go = true;
    this.sw = s;
    if (I.hitKey('KeyQ')) this.down = !this.down;
    if (G.loadSw !== null && G.loadSw !== undefined && G.loadSw !== this.ls) this.down = this.ls = G.loadSw; // the payload switch has nothing else to do here
    if (go) this.drop();
  }
  drop() {
    const G = this.G,
      q = G.q;
    if (q.dead || this.cool > 0) return;
    if (!this.n) return G.snd.beep(240, 0.05, 0.08, 2);
    const p = this.near();
    if (p && p.d < 18) {
      this.cool = 0.6;
      return G.log('Slippet er sperret over egen ladeplass.');
    }
    const o = q.rotate(SLOT[ORDER[N - this.n]], -0.09, 0, []),
      d = q.rotate(0, -0.5, 0, []),
      m = this.pool.find((m) => !m.visible) || this.pool[0],
      g = { o: m, p: [], v: [], t: 0, spin: Math.random() * 6 };
    for (let i = 0; i < 3; i++) {
      g.p[i] = q.p[i] + o[i];
      g.v[i] = q.v[i] + d[i] + (Math.random() - 0.5) * 0.3;
    }
    g.T = this.fall(g.p, g.v).t;
    m.visible = true;
    this.live.push(g);
    this.cool = 0.16;
    this.stats.drop++;
    this.load(this.n - 1);
    G.snd.burst(0, 1, 5200, 0.05, 0.5, 'bandpass');
    this.whistle(g);
    if (!this.n) G.log('Tomt. Fly hjem etter nye.');
  }
  whistle(g) {
    const S = this.G.snd;
    if (!S.on || g.T < 0.5) return;
    const X = S.x,
      t = X.currentTime,
      e = t + g.T,
      o = X.createOscillator(),
      a = X.createGain(),
      l = X.createOscillator(),
      k = X.createGain();
    o.frequency.setValueAtTime(2300, t);
    o.frequency.exponentialRampToValueAtTime(1150, e);
    l.frequency.value = 23;
    k.gain.value = 26;
    l.connect(k).connect(o.frequency);
    a.gain.setValueAtTime(0.0001, t);
    a.gain.linearRampToValueAtTime(0.022, t + g.T * 0.45);
    a.gain.linearRampToValueAtTime(0.012, e);
    a.gain.linearRampToValueAtTime(0, e + 0.02);
    o.connect(a).connect(S.m);
    for (const n of [o, l]) {
      n.start(t);
      n.stop(e + 0.05);
    }
  }

  // ---- the fall: gravity and the speed it had. Used for the grenades and for the mark alike ----
  // Where the way from a to b meets the ground or a building, as a point just before it, or null.
  meets(a, b) {
    const W = this.G.world,
      d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      A = W.solids.get(a[0], a[2]),
      B = W.solids.get(b[0], b[2]);
    for (const l of A === B ? [A] : [A, B]) if (l) for (const c of l) if (cuts(c, ...a, ...d)) return a.slice();
    const h = W.height(b[0], b[2]);
    if (b[1] > h + 0.05) return null;
    const u = a[1] - W.height(a[0], a[2]),
      t = clamp(u / Math.max(0.01, u + h - b[1]), 0, 1),
      p = a.map((v, i) => v + d[i] * t);
    p[1] = W.height(p[0], p[2]) + 0.06;
    return p;
  }
  fall(p0, v0) {
    let a = p0.slice(),
      t = 0;
    const v = v0.slice();
    while (t < 9) {
      const b = [a[0] + v[0] * DT, a[1] + v[1] * DT - 0.5 * GR * DT * DT, a[2] + v[2] * DT],
        h = this.meets(a, b);
      if (h) return { p: h, t: t + (Math.abs(h[1] - a[1]) / Math.max(0.1, a[1] - b[1])) * DT };
      v[1] -= GR * DT;
      a = b;
      t += DT;
    }
    return { p: a, t };
  }
  move(g, dt) {
    const w = this.G.world.wind;
    const b = [];
    for (let i = 0; i < 3; i++) b[i] = g.p[i] + g.v[i] * dt - (i === 1 ? 0.5 * GR * dt * dt : 0);
    const h = this.meets(g.p, b),
      u = this.G.units.touch(b.slice(), g.v.slice(), 0.15);
    if (u || h) return this.bang(u ? b : h, u, g);
    g.p = b;
    g.v[0] += w[0] * 0.07 * dt; // the wind takes it a little, and the mark does not know
    g.v[2] += w[2] * 0.07 * dt;
    g.v[1] -= GR * dt;
    g.t += dt;
    const o = g.o;
    o.position.set(...b);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 0, -1), V(g.v).normalize());
    o.rotateZ(g.spin + g.t * 5);
    return null;
  }
  pit(x, z) {
    return this.G.world.height(x, z) < this.G.world.base(x, z) - 0.8;
  }
  bang(p, direct, g) {
    const G = this.G,
      q = G.q,
      inTrench = this.pit(p[0], p[2]),
      l = Math.hypot(...g.v) || 1;
    g.o.visible = false;
    this.burst(p, g.v.map((v) => v / l), direct, K, {
      // a trench or a wall saves you from what lands outside it, but not from what lands inside
      reach: (m) => (m.trench && this.pit(m.x, m.z) ? (inTrench ? 7.5 : 2.4) : m.s === 'prone' ? REACH - 0.7 : REACH),
      hurt: (u) =>
        ({ tank: 0.5, ifv: 0.6, crates: 1.7, flatbed: 1.7, mortar: 1.7 }[u.type] || 1) *
        (u.roof && !G.world.sees(p[0], p[1] + 0.5, p[2], u.x, u.y + 1, u.z) ? 0 : 1),
      trench: inTrench,
    });
    if (!q.dead && Math.hypot(q.p[0] - p[0], q.p[1] - p[1], q.p[2] - p[2]) < 3)
      G.threats.hurt({ x: p[0], z: p[2], off: p.map((v, i) => (v - q.p[i]) * 0.05), dir: [0, 1, 0], n: 2 }); // too low
    G.bus.emit('boom', { p, frame: 'bomber' });
    this.see = { p, t: 0.7 };
    return true;
  }
  // One bang and what it took: score, log and events.
  burst(p, dir, direct, k, o) {
    const G = this.G,
      U = G.units,
      q = G.q,
      near = U.men.filter((m) => m.alive && !m.gone && Math.hypot(m.x - p[0], m.z - p[2]) < 12),
      r = U.blast(p, dir, direct, k, o),
      dead = near.filter((m) => !m.alive && !m.own),
      dist = Math.hypot(q.p[0] - p[0], q.p[1] - p[1], q.p[2] - p[2]),
      inside = dead.filter((m) => m.floor !== undefined).length,
      dug = dead.filter((m) => m.trench).length,
      say = [];
    G.men += r.men;
    if (r.men) {
      const pts = r.men * 50 + (inside + dug) * 50;
      G.score += pts;
      G.bus.emit('kill', { what: 'man', n: r.men, points: pts, p, dist, how: 'drop', window: inside > 0, trench: dug > 0 });
      say.push((inside ? 'gjennom taket, ' : dug ? 'rett i graven, ' : '') + (r.men === 1 ? 'én soldat' : r.men + ' soldater') + ' tatt');
    }
    const by = {};
    for (const u of r.kills) (by[u.type] ||= []).push(u);
    for (const [t, l] of Object.entries(by)) {
      const pts = l.reduce((s, u) => s + u.d.pts * (u.roof ? 1.5 : 1), 0);
      G.score += pts;
      G.bus.emit('kill', { what: t, n: l.length, points: pts, p, dist, how: 'drop', window: l.some((u) => u.roof), trench: false });
      say.push(l[0].d.name.toLowerCase() + ' er ødelagt');
      if (t === 'crates') for (const u of l) this.later.push({ t: 0.22, p: [u.x, u.y + 1, u.z] });
    }
    if (r.own) {
      G.ownLost += r.own;
      G.score -= r.own * 100;
      G.log('Du traff våre egne!');
    }
    if (r.kills.length || r.men || r.hurt) G.hits++;
    if (say.length) G.log('Observatør: ' + say.join(', ') + '.');
    else if (r.hurt) G.log('Observatør: treff, men ' + r.hurt.d.name.toLowerCase() + ' holder ut.');
    else if (!r.own && !o.chain) {
      const d = Math.min(...U.enemies().map((m) => Math.hypot(m.x - p[0], m.z - p[2])));
      G.log(d < 25 ? `Observatør: bom, ${Math.round(d)} meter unna.` : 'Observatør: bom.');
    }
  }

  // ---- one step ----
  update(dt) {
    const G = this.G,
      q = G.q;
    for (const c of this.later) if ((c.t -= dt) < 0) this.burst(c.p, [0, -1, 0], null, 0.9, { reach: () => 7, hurt: (u) => (u.type === 'crates' ? 0.6 : 1), chain: true });
    this.later = this.later.filter((c) => c.t >= 0);
    this.live = this.live.filter((g) => !this.move(g, dt / 2) && !this.move(g, dt / 2));
    if (this.see && (this.see.t -= dt) < 0) this.see = null;
    if (!this.on) return;
    this.cool -= dt;
    this.buttons();
    if (q.dead) {
      this.hit = null;
      this.ring = 0;
      return;
    }
    // the mark trails behind quick changes of speed
    const k = 1 - Math.exp(-dt / 0.25);
    for (let i = 0; i < 3; i++) this.vS[i] += (q.v[i] - this.vS[i]) * k;
    this.agl = q.p[1] - G.world.height(q.p[0], q.p[2]);
    this.hit = this.agl > 3 ? this.fall([q.p[0], q.p[1] - 0.09, q.p[2]], [this.vS[0], this.vS[1] - 0.5, this.vS[2]]) : null;
    this.resupply(dt);
  }
  near() {
    const p = this.G.q.p;
    let b = null;
    for (const a of this.pads) {
      const d = Math.hypot(p[0] - a.x, p[2] - a.z);
      if (!b || d < b.d) b = { ...a, d };
    }
    return b;
  }
  get worn() {
    const q = this.G.q;
    return q.eff.some((e) => e < 0.97) || this.G.threats.hits > 0 || q.used > q.f.capacity * 0.4;
  }
  resupply(dt) {
    const G = this.G,
      q = G.q,
      a = this.near(),
      ok = a && a.d < GATE.r && q.p[1] - a.y < GATE.h && q.speed < GATE.v && (this.n < N || this.worn);
    if (!ok) {
      this.ring = Math.max(0, this.ring - dt * 0.8);
      return;
    }
    const was = (this.ring * 5) | 0;
    this.ring += dt / GATE.t;
    if (((this.ring * 5) | 0) > was) G.snd.burst(0, 1, 2600 + this.ring * 900, 0.05, 0.4, 'bandpass'); // clicks as they lock in
    if (this.ring < 1) return;
    this.ring = 0;
    const fixed = q.eff.some((e) => e < 0.97) || G.threats.hits > 0;
    this.load(N);
    q.eff = [1, 1, 1, 1];
    q.used = q.sagI = 0;
    G.threats.mend();
    this.stats.trips++;
    G.snd.beep(1200, 0.06, 0.08, 2);
    G.log(fixed ? 'Bakken: fire nye granater, nytt batteri, motorene er byttet. Klar.' : 'Bakken: fire nye granater, nytt batteri. Klar.');
    G.bus.emit('home', {});
  }

  // ---- what the pilot sees ----
  camera() {
    const G = this.G,
      fpv = this.on && !G.chase && !G.obsOn;
    this.nose.visible = fpv && !G.q.dead;
    this.nose.rotation.x = -G.tilt() * (Math.PI / 180);
  }
  warn(W) {
    if (!this.on || !this.G.q.armed) return;
    W.push(this.ring > 0.02 ? ['LADER OM ' + Math.round(this.ring * 100) + ' %', 0] : this.n ? ['GRANATER ' + this.n, 0] : ['GRANATER 0, FLY HJEM', 1]);
  }
  // the way home joins the mission's own markers, and takes over when there is a reason to go
  targets(list) {
    const G = this.G,
      q = G.q,
      a = this.on && this.near();
    if (!a) return list;
    const why = !this.n
        ? 'Hent granater'
        : q.vbat / q.f.cells < 3.5
          ? 'Bytt batteri'
          : G.threats.hits > 1 || Math.min(...q.eff) < 0.7
            ? 'Reparer dronen'
            : null,
      home = { x: a.x, y: a.y + 2.5, z: a.z, own: true, main: !!why, label: why };
    return why ? [...list.map((t) => ({ ...t, main: false })), home] : a.d > 30 ? [...list, home] : list;
  }
  rows() {
    return this.on
      ? [
          ['Granater sluppet', this.stats.drop],
          ['Turer hjem', this.stats.trips],
        ]
      : [];
  }
  // after the main picture and the markers
  draw(dt) {
    const G = this.G;
    if (!this.on || G.state !== 'fly' || G.q.dead || G.obsOn) return;
    const W = innerWidth,
      H = innerHeight,
      g = G.nav.c.getContext('2d'),
      h = this.hit;
    if (h && this.n && !G.chase) {
      G.nav.iq = (G.nav.iq || new T.Quaternion()).copy(G.cam.quaternion).invert();
      const s = G.nav.proj(...h.p),
        x = s.x * W,
        y = s.y * H,
        u = H / 500;
      // only when it is inside the picture and clear of the numbers and the downward picture
      if (x > 20 && x < W - 20 && y > 20 && y < H - 14 && !G.nav.busy(x, y, W, H) && !(this.down && x < 215 * u && y > 262 * u))
        for (const [w, c] of [
          [4, 'rgba(0,0,0,.6)'],
          [1.8, '#f1ecdd'],
        ]) {
          g.lineWidth = w;
          g.strokeStyle = c;
          g.beginPath();
          g.arc(x, y, 7, 0, 7);
          for (const d of [-1, 1]) {
            g.moveTo(x + d * 7, y);
            g.lineTo(x + d * 12, y);
          }
          g.moveTo(x - 0.5, y);
          g.lineTo(x + 0.5, y);
          g.stroke();
        }
    }
    if (this.down && !G.chase && (h || this.see)) this.eye.draw(dt, this, g);
  }
}

// ---- the downward camera: a small second picture, a few times a second, that follows the point where the next one lands ----
class Eye {
  constructor(G) {
    this.G = G;
    this.rt = new T.WebGLRenderTarget(352, 264, { type: T.HalfFloatType, depthBuffer: true });
    this.cam = new T.PerspectiveCamera(40, 4 / 3, 0.2, 320);
    this.k = 0;
    const u = G.post.u;
    this.s = new T.Scene();
    this.o = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.u = { t: { value: this.rt.texture }, time: u.time, ae: u.ae, expo: u.expo, an: u.an, q: u.q };
    this.s.add(
      new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.ShaderMaterial({
          uniforms: this.u,
          depthTest: false,
          depthWrite: false,
          // same exposure as the main camera
          vertexShader: 'varying vec2 u; varying float vE; uniform sampler2D ae; uniform float expo; void main(){ u=uv; vE=expo*clamp(exp((-1.75-texture2D(ae,vec2(.5)).r)*.5),.62,3.2); gl_Position=vec4(position.xy,0.,1.); }',
          fragmentShader: `precision highp float; varying vec2 u; varying float vE; uniform sampler2D t; uniform float time,an,q;
float h(vec2 p){ vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float y(vec2 v){ vec3 c=max(texture2D(t,v).rgb,0.)*vE; c=c*c/(c+.007)*1.02; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(dot(c,vec3(.36,.52,.12)),0.,1.),.4545); }
void main(){ float fr=floor(time*30.), b=1.-q, ln=floor(u.y*200.); vec2 v=u+vec2((h(vec2(ln,fr))-.5)*(.002*an+b*b*.05),0.);
 float a=y(v), w=(y(v+vec2(.006,0.))+y(v-vec2(.006,0.))+y(v+vec2(0.,.008))+y(v-vec2(0.,.008)))*.25; a+=(a-w)*.9; a=clamp((a-.5)*1.35+.5,0.,1.);
 a+=(h(floor(u*vec2(240.,200.))+fr*vec2(17.,31.))-.5)*(.09*an+b*.5); a*=1.-.08*(.5-.5*sin(u.y*200.*6.2832)); vec2 e=u*2.-1.; a*=1.-.22*dot(e,e)*.5;
 gl_FragColor=vec4(vec3(.97,1.,.93)*clamp(a,0.,1.),1.); }`,
        }),
      ),
    );
  }
  draw(dt, B, g) {
    const G = this.G,
      r = G.r,
      c = this.cam,
      q = G.q,
      W = innerWidth,
      H = innerHeight,
      u = H / 500,
      soon = B.live.find((l) => l.T - l.t < 0.45 && l.t > 0.3);
    // shows the hit itself while it happens, otherwise the place the next one lands
    if (!B.see && soon) soon.at ||= B.fall(soon.p, soon.v).p;
    const at = B.see ? B.see.p : soon ? soon.at : B.hit && B.hit.p;
    if (!at) return;
    this.k -= dt;
    if (this.k <= 0) {
      this.k = 1 / 15;
      const d = Math.max(3, Math.hypot(at[0] - q.p[0], at[1] - q.p[1], at[2] - q.p[2])),
        f = q.rotate(0, 0, -1, []);
      c.position.set(q.p[0], q.p[1] - 0.14, q.p[2]);
      c.fov = clamp((2 * Math.atan(9 / d) * 180) / Math.PI, 9, 82); // the ground keeps its size
      c.up.set(f[0], 0.001, f[2]).normalize();
      c.lookAt(...at);
      c.updateProjectionMatrix();
      const hide = [G.world.veg.tuft, G.world.veg.weeds, B.model, B.nose, ...B.live.filter((l) => l.t < 0.4).map((l) => l.o)].filter((o) => o && o.visible),
        sh = r.shadowMap.autoUpdate;
      hide.forEach((o) => (o.visible = false));
      r.shadowMap.autoUpdate = false; // the shadows of the main picture will do
      r.setRenderTarget(this.rt);
      r.clear();
      r.render(G.scene, c);
      r.setRenderTarget(null);
      r.shadowMap.autoUpdate = sh;
      hide.forEach((o) => (o.visible = true));
      this.vp = new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
      this.at = at;
    }
    const x = Math.round(44 * u),
      h = Math.round(128 * u),
      w = Math.round((h * 4) / 3),
      y = Math.round(272 * u);
    r.setViewport(x, H - y - h, w, h);
    r.setScissor(x, H - y - h, w, h);
    r.setScissorTest(true);
    r.render(this.s, this.o);
    r.setScissorTest(false);
    r.setViewport(0, 0, W, H);
    g.clearRect(x, y, w, h); // no markers from the other picture in here
    // frame, the reach of the bang laid on the ground, and a fine cross
    g.save();
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(0,0,0,.75)';
    g.strokeRect(x - 1, y - 1, w + 2, h + 2);
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    if (!B.see) {
      const p = new T.Vector3(),
        w2 = G.world;
      g.beginPath();
      for (let i = 0; i <= 28; i++) {
        const a = (i / 28) * 6.2832,
          X = this.at[0] + Math.cos(a) * REACH,
          Z = this.at[2] + Math.sin(a) * REACH;
        p.set(X, Math.max(w2.base(X, Z), this.at[1] - 1), Z).applyMatrix4(this.vp);
        const sx = x + (p.x * 0.5 + 0.5) * w,
          sy = y + (0.5 - p.y * 0.5) * h;
        i ? g.lineTo(sx, sy) : g.moveTo(sx, sy);
      }
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        g.moveTo(x + w / 2 + i * 4, y + h / 2 + j * 4);
        g.lineTo(x + w / 2 + i * 12, y + h / 2 + j * 12);
      }
      for (const [l, c] of [
        [3.6, 'rgba(0,0,0,.5)'],
        [1.5, soon ? 'rgba(241,236,221,.4)' : '#f1ecdd'],
      ]) {
        g.lineWidth = l;
        g.strokeStyle = c;
        g.stroke();
      }
    }
    g.restore();
  }
}
