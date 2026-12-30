// High Rise. Late morning, high sun, about three minutes in and around an office tower. How the houses are built is in towerhouse.js, the clips
// are in towerplan.js. What people say is in lines.js (hr.). Four parts, and in each of them one way of flying is the only sensible one:
//   floors   three problems, and none of them is solved like the one before: a man who shoots down through a hole, two who cover each other,
//            and one across the street who runs between two windows
//   drop     a tank shoots the legs off the tower. Only its roof is thin, and the guns see everything that comes along the street
//   loop     out through a hole in one roof, and straight behind it down through a hole in the next one. Two guns look over the roofs
//   fall     the tower gives way with the last drone in it. The way out shuts behind it and in front of it, see towerfall.js
// Nothing asks for a trick, and nothing is counted. The walls and the guns do it.
import { RedLight } from './redlight.js';
import { clamp, Geo } from '../util.js';
import { SQUAD, CREW } from './crew.js';
import { rr, R } from './stage.js';
import { walk, sentry } from './block9.js';
import { escape, light, rush, START, plunge, eyes } from './towerfall.js';
import { quarter, raise, FH, TOP, CRANE, BARE, POST, ROOF, DECK, BACK, HALF, N } from './towerhouse.js';
import { CLIPS } from './towerplan.js';
const DAY = { top: [0.07, 0.16, 0.36], hor: [0.6, 0.62, 0.6], air: [0.46, 0.48, 0.5], sun: [1, 0.92, 0.8], sky: [0.74, 0.86, 1], i: 5.6, h: 1.25, fog: 0.0012, cov: 0.25, cum: 0.6, wisp: 1, cl: [0.4, 0.34], az: 0.75, el: 0.86, wind: 2.2, turb: 0.25, exp: 1.18, sat: 0.98 },
  LIGHT = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: DAY.air, d: DAY.fog, mist: 0, exp: DAY.exp, murk: 1e9, wind: DAY.wind, turb: DAY.turb };
const Y = TOP * FH,
  GREY = [0.5, 0.47, 0.42];
const FAILS = {
  pinned: { text: 'The snipers got the squad.', hint: 'Do not hang still. Every one you take buys them time.' },
  tower: { text: 'The tank brought the tower down.', hint: 'Down the lift shaft, out at the bottom, and into its back.' },
  mines: { text: 'They blew the tower with the squad in it.', hint: 'Up through the hole, over on your back, down through the next one.' },
  road: { text: 'The truck reached the squad.', hint: 'Lead it a little, and come down on it from above.' },
  own: { text: 'You killed one of ours.', hint: 'Ours have green bands.' },
  lift: { text: 'The lift caught you.', hint: 'Tip over the edge, shut the throttle and let it fall. Whoever brakes is caught.' },
  empty: { text: 'You ran out of drones.', hint: 'Slower through the holes. There is time for that.' },
};
const level = (S) => (S.G.set.danger > 1 ? 2 : S.G.set.danger > 0.6 ? 1 : 0),
  HASTE = [0.7, 1, 1.15]; // how fast it goes wrong, on Low, Normal and High
// all the numbers one tunes by
export const TUNE = {
  pin: 0.04, // of the squad's hold per second and sniper
  shell: 3.9, // seconds between the shells of the tank. Two for each leg
  wire: 28, // seconds until they blow the cellar
  over: [2.7, 4.6], // seconds over the roofs before both guns have him: in acro, and in the modes that cannot go over on their back
  stay: [4, 2], // seconds the last sniper stays at a window, and when he hears a drone. Nearly twice as long in the slower modes
  truck: 7, // m/s
};

// ---- places ----
const local = (h, p) => {
    const x = p[0] - h.x,
      z = p[2] - h.z;
    return [x * h.c - z * h.s, p[1] - h.y, x * h.s + z * h.c];
  },
  spot = (h, x, y, z, label, o) => {
    const w = h.w(x, y, z);
    return { x: w[0], y: w[1], z: w[2], label, ...o };
  },
  // exactly there, looking at the other place. Slow: he takes it over nearly hanging still
  from = (h, x, y, z, tx, tz, v = 3) => {
    const a = h.w(x, y, z),
      b = h.w(tx, y, tz);
    return { exact: 1, x: a[0], y: a[1], z: a[2], yaw: Math.atan2(a[0] - b[0], a[2] - b[2]), v };
  },
  flying = (S) => !S.G.q.dead && !S.G.lost && !S.G.ops.launch.hold;
function puff(S, p, k, n = 1, col = GREY, up = 1) {
  for (let i = 0; i < n; i++) S.fx.emit(p[0] + rr(-k, k) * 0.4, p[1] + rr(0, k) * 0.3, p[2] + rr(-k, k) * 0.4, rr(-2, 2) * k, rr(0.2, 1.8) * up, rr(-2, 2) * k, 0.9 * k, rr(2.6, 5) * k, rr(1.8, 4.5), col, col, 0.5, { drag: 1.3, g: 0.1, wind: 0.5, fade: 0.06 });
}

// ---- ours ----
const SEAT = [[11.7, 6.4, 250], [12, 3.4, 270], [9.9, 5.2, 230], [12.2, 8.6, 220], [10.4, 7.8, 200]];
function squad(S) {
  const h = S.h,
    ids = SQUAD.filter((id) => S.mem.alive(id, 'tower')).slice(0, 5),
    y = Y;
  S.men = ids.map((id, i) => {
    const [x, z, a] = SEAT[i],
      w = h.w(x, y, z),
      m = S.stage.man(w[0], w[2], { own: 1, yaw: h.yaw + (a * Math.PI) / 180, id });
    Object.assign(m.m, { y: w[1], floor: w[1], name: CREW[id].name, dug: 0.3 }); // behind desks: only what lands among them hurts them
    m.id = id;
    m.idle = (dt) => {
      const e = (S.foes || []).filter((f) => f.alive && f.on1);
      m.m.pose = m.m.s = 'kneel';
      if (S.ph === 'floors' && e.length && i % 2 === 0) m.m.pose = m.m.s = 'prone';
      else if (e[0] && i === 1) m.fire(e[0].m, dt, 1, 1.4);
    };
    return m;
  });
  // the desks they lie behind, the radio, and the box
  const g = new Geo().at(0, 0, 0);
  for (const [x, z, a] of [[8.9, 2.6, 1.57], [8.8, 5.2, 1.5], [9.2, 9, 0.9], [12.4, 1.2, 0.1]]) {
    g.box(x, 0.45, z, a > 1 ? 0.06 : 1.7, 0.9, a > 1 ? 1.7 : 0.06, '#a39a88').box(x + (a > 1 ? 0.35 : 0), 0.45, z + (a > 1 ? 0 : -0.35), a > 1 ? 0.7 : 0.05, 0.8, a > 1 ? 0.05 : 0.7, '#6f6d66');
    S.stage.solid(...h.w(x, y, z), a > 1 ? 0.2 : 1.7, 0.9, a > 1 ? 1.7 : 0.2, h.yaw);
  }
  g.box(12.7, 0.3, 5, 0.5, 0.6, 0.8, '#3d4a38').box(12.7, 1.4, 5.2, 0.03, 1.8, 0.03, '#1b1917').box(10.6, 0.2, 3.6, 0.9, 0.4, 0.6, '#5b6242').box(10.6, 0.42, 3.6, 0.92, 0.05, 0.62, '#494f34');
  S.stage.mesh(g, [...h.w(0, y, 0), h.yaw]);
}
const center = (S) => {
  const l = (S.men || []).filter((m) => m.alive);
  return l.length ? l[0].m : null;
};

// ---- them ----
function foe(S, h, x, y, z, yaw, o = {}) {
  const w = h.w(x, y, z),
    a = S.stage.man(w[0], w[2], { yaw: h.yaw + (yaw * Math.PI) / 180 });
  Object.assign(a.m, { y: w[1], floor: w[1] });
  a.look = yaw;
  Object.assign(a, o);
  S.foes.push(a);
  sentry(S, a, { reach: 30, ear: 12, ...o });
  return a;
}
// A machine gun that covers what is in the open. low: it cannot be raised further than this from the ground, as a tangent
function gunner(S, p, o = {}) {
  const g = new Geo().at(0, 0, 0);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) g.box((i - 2) * 0.5 + (r % 2) * 0.12, 0.14 + r * 0.25, 0.9, 0.48, 0.24, 0.34, ['#8a7d5e', '#7d7152', '#93866a'][(i + r) % 3]);
  g.cyl(0, 1.06, 1.1, 0.045, 1.3, '#23231f', 8, 'z').box(0, 1.06, 0.45, 0.12, 0.16, 0.5, '#2b2b26');
  const a = S.stage.man(p[0], p[2], { yaw: 0 }),
    m = a.m,
    G = S.G,
    c = S.h.w(0, 0, 30),
    y0 = Math.atan2(c[0] - p[0], c[2] - p[2]);
  Object.assign(m, { y: p[1], floor: p[1], yaw: y0 });
  S.stage.mesh(g, [p[0], p[1], p[2], y0]);
  a.mg = 1;
  let t = 0,
    see = false;
  a.idle = (dt, drone) => {
    m.pose = m.s = 'kneel';
    if (!drone.active) return;
    const d = drone.p,
      f = Math.hypot(d[0] - m.x, d[2] - m.z),
      up = d[1] - m.y - 1.2,
      in_ = f < (o.reach || 110) && up < f * (o.steep || 1.3) && (!o.when || o.when());
    if ((t -= dt) < 0) (t = 0.12), (see = in_ && G.threats.clear(m.x, m.y + 1.3, m.z));
    if (!in_) return;
    m.yaw += clamp(Math.atan2(Math.sin(Math.atan2(d[0] - m.x, d[2] - m.z) - m.yaw), Math.cos(Math.atan2(d[0] - m.x, d[2] - m.z) - m.yaw)), -2.4 * dt, 2.4 * dt);
    a.saw = see ? S.t : a.saw;
    m.burst += G.threats.engage(m, 'mg', m.x + Math.sin(m.yaw), m.y + 1.2, m.z + Math.cos(m.yaw), see, dt) || 0;
  };
  S.guns2.push(a);
  return a;
}
// what the barrage wants to know, see threats.js
const muzzle = (a) => (a.gunAt ||= { who: a.m, x: a.m.x, y: a.m.y + 1.25, z: a.m.z, gap: 0 });

// ---- the legs under the front, and the tower that comes down ----
const LEG = [-10.2, -5.6, 5.6, 10.2];
function legs(S, gone = 0) {
  S.legs = LEG.map((x, i) => {
    const g = new Geo().at(0, 0, 0);
    g.cyl(0, 3.6, 0, 0.72, 7.4, '#b3ad9f', 12).box(0, 0.35, 0, 1.9, 0.9, 1.9, '#8f8b81').box(0, 7.15, 0, 2.2, 0.6, 1.9, '#8f8b81');
    const w = S.h.w(x, 0, 15.2),
      m = S.stage.mesh(g, [...w, S.h.yaw]),
      c = S.stage.solid(w[0], w[1] - 0.5, w[2], 1.4, 7.9, 1.4, S.h.yaw),
      l = { m, c, w, hp: 2 };
    if (i < gone) (l.hp = 0), (m.visible = false), S.stage.drop(c);
    return l;
  });
}
// It sinks into its own dust, the top a little faster than what is under it. Whoever is inside goes with it.
export function collapse(S, v0 = 0) {
  if (S.down) return;
  S.down = 1;
  S.stage.drop(...S.cols);
  if (S.way) S.way(0);
  for (const l of S.legs || []) l.m.visible = false;
  const h = S.h,
    base = h.w(0, 0, 0),
    M = h.meshes;
  let t = 0,
    y = 0,
    v = v0,
    d = 0;
  S.snd.creak(base[0], base[1] + 30, base[2], 1.6);
  S.snd.low();
  S.stage.moves.push((dt) => {
    t += dt;
    v = Math.min(34, v + 7.2 * dt);
    y += v * dt;
    S.sunk = y;
    if (y > 60) S.heap.visible = true;
    const lean = Math.min(0.16, 0.012 + t * t * 0.007);
    for (const m of M) {
      // the whole house leans towards the square and goes straight down
      const piv = h.w(0, 0, 8);
      m.rotation.set(lean * Math.cos(h.yaw), 0, 0);
      m.position.set(0, -y + piv[1] - (piv[1] * Math.cos(lean) - piv[2] * Math.sin(lean) * Math.cos(h.yaw)), piv[2] - (piv[1] * Math.sin(lean) * Math.cos(h.yaw) + piv[2] * Math.cos(lean)));
      m.updateMatrix();
      if (y > (N + 6) * FH) m.visible = false;
    }
    d -= dt;
    if (d < 0 && t < 6.5) {
      d = 0.05;
      for (let i = 0; i < 5; i++) {
        // it rolls out over the square and lies there, thicker and darker close to the ground
        const a = R() * 6.28,
          q = 11 + rr(0, 5),
          up = R() * R(),
          p = [base[0] + Math.cos(a) * q, base[1] + 1 + up * (10 + t * 3), base[2] + Math.sin(a) * q],
          s = rr(7, 34) * (1 - up * 0.7) * Math.max(0.35, 1 - t / 9),
          k = rr(0.2, 0.33);
        S.fx.emit(...p, Math.cos(a) * s, rr(0, 3) + up * 9, Math.sin(a) * s, rr(3, 5), rr(9, 21), rr(6, 12), [k, k * 0.94, k * 0.85], [k * 1.25, k * 1.18, k * 1.08], 0.75, { drag: 0.75, g: -0.03, wind: 0.6, fade: 0.05 });
      }
      // glass and plaster off the front on the way
      const f = h.w(rr(-14, 14), Math.max(2, rr(0.2, 1) * N * FH - y), 14.6);
      puff(S, f, rr(1.4, 3), 2, [0.23, 0.215, 0.19]);
    }
    const q = S.G.q;
    if (!q.dead && !S.failed) {
      const p = local(h, q.p);
      if (Math.abs(p[0]) < HALF + 0.6 && Math.abs(p[2]) < HALF + 0.6 && p[1] < N * FH + 2 - y) S.G.lose('crash');
    }
    return t > 14;
  });
}
// dust out of the ceiling and a knock in the picture, for whoever is in there
function shake(S, k = 1) {
  const q = S.G.q,
    p = local(S.h, q.p),
    c = S.G.cam.position;
  if (Math.abs(p[0]) < HALF && Math.abs(p[2]) < HALF && p[1] < N * FH) {
    const f = Math.floor(p[1] / FH + 0.02),
      y = (f + 1) * FH - 0.35;
    for (let i = 0; i < 16 * k; i++) {
      const w = S.h.w(clamp(p[0] + rr(-9, 9), -13.5, 13.5), y, clamp(p[2] + rr(-9, 9), -13.5, 13.5));
      S.fx.emit(w[0], w[1], w[2], rr(-0.3, 0.3), rr(-1.5, -0.3), rr(-0.3, 0.3), 0.05, rr(0.25, 0.7), rr(0.8, 2), [0.24, 0.225, 0.2], [0.24, 0.225, 0.2], 0.3, { drag: 0.7, g: 1.6, wind: 0, fade: 0.05 });
      if (i % 2) S.fx.emit(w[0], w[1], w[2], rr(-0.6, 0.6), 0, rr(-0.6, 0.6), rr(0.03, 0.1), 0.05, rr(0.7, 1.1), [0.4, 0.38, 0.34], [0.4, 0.38, 0.34], 1, { g: 9, drag: 0.2, wind: 0 });
    }
    if (!q.dead) S.G.threats.kick(rr(-0.5, 0.5) * k, rr(-0.5, 0.5) * k);
  }
  S.snd.creak(c.x, c.y, c.z, 0.7 * k);
}

// ---- the tank ----
function tank(S, way) {
  const h = S.h,
    pts = way.map(([x, z]) => {
      const w = h.w(x, 0, z);
      return [w[0], w[2]];
    }),
    v = S.U.vehicle('tank', pts[0][0], pts[0][1], 0);
  v.d = { ...v.d, range: 0.1, hp: 100 };
  v.keep = 1;
  const D = S.stage.drive(v, pts, { sp: 0, want: 0, acc: 1.6, dec: 3, bounce: 0.4 }),
    dmg = v.damage;
  // Skirts and bricks on the front and the sides. The grille over the engine, at the back, and the roof are thin
  v.damage = (n, p) => {
    const back = (p[0] - v.x) * Math.sin(v.yaw) + (p[2] - v.z) * Math.cos(v.yaw) < (S.way2[0] * Math.sin(v.yaw) + S.way2[1] * Math.cos(v.yaw) > 0.35 ? 1.6 : -1.2), // flown at from behind, the whole engine deck and the turret count
      top = back || ((v.struck === 'top' || p[1] > v.y + 1.75) && S.steep > 0.55);
    if (n > 18 && v.alive) S.tankHit = top ? 'top' : 'skirt';
    return dmg.call(v, top ? n * 3 : n * 0.06, p);
  };
  // it has no eyes for the drone, only for the legs
  const up = v.update;
  v.update = (dt, drone) => {
    const r = v.tur.rotation.y;
    up.call(v, dt, { ...drone, active: false });
    if (!v.alive) return;
    const l = S.legs.find((l) => l.hp > 0);
    v.tur.rotation.y = r;
    if (!l) return;
    const a = Math.atan2(l.w[0] - v.x, l.w[2] - v.z) - v.yaw - r;
    v.tur.rotation.y += clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.6 * dt, 0.6 * dt);
  };
  S.tank = v;
  return D;
}
function shell(S, v, l) {
  const b = v.yaw + v.tur.rotation.y,
    X = v.x + Math.sin(b) * 6,
    Z = v.z + Math.cos(b) * 6,
    Q = v.y + 2;
  S.stage.flash(X, Q, Z, 3.4);
  S.snd.cannon(X, Q, Z, 1.4);
  for (let i = 0; i < 12; i++) S.fx.emit(X, Q, Z, Math.sin(b) * rr(1, 9), rr(0, 1), Math.cos(b) * rr(1, 9), 0.9, rr(2.6, 4.6), rr(1, 2.4), [0.46, 0.43, 0.39], [0.46, 0.43, 0.39], 0.45, { drag: 3 });
  S.stage.dust(v.x, v.z, 8, 0.9);
  const y = l.w[1] + 3;
  S.fx.blast(l.w[0], y, l.w[2] - 0.8 * Math.cos(S.h.yaw) * -1, 1.7);
  puff(S, [l.w[0], y, l.w[2]], 2.2, 9);
  l.hp--;
  if (l.hp <= 0) {
    l.m.visible = false;
    S.stage.drop(l.c);
    S.stage.burn(l.w[0], l.w[2], 1.1, l.w[1] + 0.6, 1e9, 5);
    // glass off the whole front above it
    for (let i = 0; i < 40; i++) {
      const p = S.h.w(rr(-13, 13), rr(3, 92), 14.7);
      S.fx.emit(p[0], p[1], p[2], rr(-1, 1), rr(-3, 0), rr(-2.5, 0.5), rr(0.06, 0.16), 0.1, rr(1.6, 3), [0.7, 0.8, 0.84], [0.5, 0.6, 0.64], 0.9, { g: 9, drag: 0.4, wind: 0.2 });
    }
  }
  shake(S, l.hp ? 0.7 : 1.5);
}

// ---- how it is lost ----
const outside = (S, a, b) => ({ on: { x: S.h.w(...a)[0], y: S.h.w(...a)[1], z: S.h.w(...a)[2], yaw: 0 }, offset: [0, 0, 0], look: { x: S.h.w(...b)[0], y: S.h.w(...b)[1], z: S.h.w(...b)[2] }, fov: 0.62 });
function fail(S, id) {
  if (S.failing || S.again || S.over) return;
  S.failing = id;
  S.wait = true;
  S.pin = S.clockOn = null;
  const c = center(S);
  if (id === 'tower' || id === 'mines') {
    // from the far side of the square: the whole house goes
    const w = S.h.w(-34, 24, 78),
      l = S.h.w(0, 34, 0);
    return S.fail(id, {
      at: w,
      cam: { on: { x: w[0], y: w[1], z: w[2], yaw: 0 }, offset: [0, 0, 0], look: { x: l[0], y: l[1], z: l[2] }, fov: 0.62 },
      hit: 5.2,
      cut: 0.6,
      bang: null,
      live: (dt, t) => {
        if (id === 'mines' && !S.blew) {
          S.blew = 1;
          for (const x of [-9, 0, 9]) S.fx.blast(...S.h.w(x, 1.5, 14.5), 2.4);
        }
        if (t > 0.35) collapse(S, 5);
      },
    });
  }
  if (id === 'lift' && S.lift) {
    // from the square: it comes down into the lobby
    const w = S.h.w(-5, 2.6, 27),
      l = S.h.w(0, 6, 8);
    S.near30();
    return S.fail(id, { at: w, cam: { on: { x: w[0], y: w[1], z: w[2], yaw: 0 }, offset: [0, 0, 0], look: { x: l[0], y: l[1], z: l[2] }, fov: 0.62 }, bang: null, live: (dt) => S.lift(dt) });
  }
  if (id === 'road' && S.truck) {
    const v = S.truck,
      m = c || { x: v.x, y: v.y, z: v.z };
    return S.fail(id, { at: [m.x, m.y + 1.4, m.z], cam: { on: { x: m.x, y: m.y + 1.3, z: m.z, yaw: 0 }, offset: [0, 0, 0], look: v } });
  }
  if (id === 'pinned' && c) {
    const e = S.foes.find((f) => f.alive && f.on1);
    if (e)
      return S.fail(id, {
        at: [c.x, c.y + 1.2, c.z],
        cam: { on: { x: c.x, y: c.y + 1.3, z: c.z, yaw: 0 }, offset: [0, 0, 0], look: e.m },
        live: (dt, t) => t < 1.5 && R() < dt * 9 && (S.stage.shot(e.m.x, e.m.y + 1.4, e.m.z, c.x + rr(-0.6, 0.6), c.y + rr(0.6, 1.8), c.z + rr(-0.6, 0.6), 0), S.stage.flash(e.m.x, e.m.y + 1.4, e.m.z, 0.6)),
      });
  }
  const w = c ? [c.x, c.y + 1.4, c.z] : S.G.q.p.slice();
  S.fail(id, { at: w, bang: null });
}

// ---- modes that hold it level ----
// In those a drone cannot go over on its back. One friendly sentence, and one key. The part can be flown without, only slower.
function acro(S, text) {
  const G = S.G;
  S.go(
    (function* () {
      yield 0.1; // until then G.mode is that of the flight before this one
      if (G.mode === 'acro' || G.set.mode === 'acro') return;
      const pad = !G.input.keysOnly && G.set.mode !== 'auto';
      S.hint(`${text} <b>Enter</b> switches to ACRO${pad ? '' : ', M switches back'}.`, 11);
      G.input.hitKey('Enter');
      const on = yield [() => G.input.hitKey('Enter'), 11];
      if (!on) return;
      G.set.mode = 'acro';
      S.hint('ACRO. M switches back.', 3);
    })(),
  );
}

export const TOWER = {
  id: 'tower',
  name: 'High Rise',
  line: 'Twenty-four floors up, and they are shooting the legs off the house.',
  brief: 'Late morning, day thirteen. The relief cannot hear them, so Tully has carried the radio up the tallest house in Tarn. It works from there. Now the others are in the house below them, there are snipers on the floors around, and something heavy is on its way to the square. You fly from the twenty-fourth floor, and the lifts are out.',
  base: { x: -470, z: 700, yaw: 0 },
  range: 60,
  hit: 0.8,
  grain: 0.4,
  plan: { high: 1 }, // the mission takes place up there: no missile for being high
  pulse: { floors: 'on', drop: 'on', fall: 'on' },
  fire: { floors: { men: 2, aim: 0.75, burst: 0.75, rest: 1.3 }, loop: { men: 2, aim: 0.7, burst: 0.6, rest: 1.5 } },
  fails: FAILS,
  tune: TUNE,
  start: () => ({}),
  clips: CLIPS,
  build(S, id) {
    S.red = new RedLight(S);
    const G = S.G,
      Q = quarter(G.world);
    G.base = this.base;
    S.fx = G.fx;
    S.sky.start(DAY, LIGHT);
    S.snd.ambience({ birds: 0.05, wind: 0.8, muffle: 0.1 });
    S.h = Q.t;
    S.mk = Q.m;
    S.fallen = Q.f;
    S.cols = raise(S.stage, Q.t);
    raise(S.stage, Q.m);
    raise(S.stage, Q.q);
    S.ground = S.stage.mesh(Q.ground, null, { shadow: false });
    if (!G.world.tarnTower) {
      G.world.tarnTower = 1;
      const w = Q.t.w(2, 0, 24);
      G.world.clearing(w[0], w[2], 142);
    }
    S.heap = heap(S);
    S.foes = [];
    S.guns = new Set(); // for sentry() in block9.js
    S.guns2 = []; // the machine guns
    S.hushT = 0;
    S.trail = [];
    S.hold = 1;
    S.near = '';
    S.ph = '';
    S.sunk = S.steep = S.over1 = 0;
    S.pin = S.clockOn = S.failing = S.tank = S.tankHit = S.truck = S.men = S.legs = S.blew = S.inB = null;
    S.down = 0;
    S.way2 = [0, 0];
    S.pair = S.way = S.flr = S.open = S.lift = S.caught = S.wasIn = S.eye = S.eye0 = null;
    S.lamp = light(S);
    // smoke out of the front, which one falls through, and columns of it far out
    for (const [x, f] of [[-2.4, 19], [9.4, 14], [2.4, 7]]) {
      const w = S.h.w(x, f * FH + 1.6, 14.6);
      S.stage.burn(w[0], w[2], 0.9, w[1], 1e9, 5);
    }
    for (const [x, z] of [[-190, -150], [210, 40], [70, 260], [-230, 120]]) {
      const w = S.h.w(x, 0, z);
      S.stage.burn(w[0], w[2], 6, undefined, 1e9, 1.6);
    }
  },
  tick(S, dt) {
    const G = S.G,
      q = G.q;
    if (flying(S)) {
      S.trail.push([...q.p, S.t]);
      if (S.trail.length > 200) S.trail.shift();
      S.steep = -q.v[1] / Math.max(1, q.speed);
      const f = Math.hypot(q.v[0], q.v[2]) || 1;
      S.way2 = [q.v[0] / f, q.v[2] / f];
    } else if (q.dead) S.trail.length = 0;
    if (S.failed || S.over) return;
    if (S.pin) S.pin(dt);
    if (S.pair) for (const [i, a] of S.pair.entries()) a.ear = S.pair[1 - i].hears && S.pair[1 - i].alive ? 30 : 14;
    if (flying(S)) rush(S);
    S.lamp(dt);
    if (S.lift) S.lift(dt), eyes(S, dt);
    if (S.way) S.way(dt);
    if (S.over2) S.over2(dt);
    for (const m of S.men || []) if (!m.m.alive && !m.told) (m.told = 1), m.m.by !== 'foe' && fail(S, 'own');
  },
  stake(S) {
    if (!S.ph || S.ph === 'end') return null;
    return { name: { floors: 'The squad', drop: 'The tower', loop: 'The tower', fall: 'The squad' }[S.ph], hold: S.hold, near: S.near, left: S.ph === 'loop' && S.sec > 0 ? S.sec : null };
  },
  lose: fail,
  collapse,
  noDrones: () => ({ bang: null }),
  beats: [
    {
      id: 'floors',
      name: 'the floors',
      cp: true,
      drones: 5,
      *run(S) {
        const h = S.h;
        S.ph = 'floors';
        squad(S);
        perch(S);
        S.place('High Rise', 'Day thirteen, 10:50. Tarn.');
        S.snd.music('pulse');
        const lane = () => from(h, 7.2, Y + 1.75, 10.6, -20, 10.4);
        S.launch = lane;
        const tgt = (a) => () => {
            const l = S.men.filter((m) => m.alive);
            return l.length ? l[(a.m.ph * l.length) | 0].m : null;
          },
          up = (a) => ((a.at = tgt(a)), (a.on1 = 1), (a.wide = 0.9), a),
          one = up(foe(S, h, 10.2, Y + FH, -8.6, 10));
        // a desk on its side, for the one at the far end of the floor
        S.stage.mesh(new Geo().at(0, 0, 0).box(-11.2, 0.45, 9.8, 0.06, 0.9, 1.7, '#8c7a5e'), [...h.w(0, Y, 0), h.yaw]);
        S.stage.solid(...h.w(-11.2, Y, 9.8), 0.12, 0.9, 1.7, h.yaw);
        S.pin = (dt) => {
          const n = S.foes.filter((f) => f.alive && f.on1 && !f.hears).length;
          S.hold = clamp(S.hold - n * TUNE.pin * HASTE[level(S)] * dt, 0, 1);
          S.near = n ? (n > 1 ? `${n} rifles on them` : 'One rifle on them') : '';
          if (S.hold < 0.35 && !S.warned) (S.warned = 1), S.say('hr.close', { now: 1 });
          if (S.hold <= 0) fail(S, 'pinned');
        };
        S.warned = 0;
        S.goal('Take the snipers');
        const by = (id, k) => S.say(S.men.some((m) => m.id === id) ? k : k + '.t', { old: 9 });
        const show = (...l) => S.mark(...l.map(([a, label]) => () => (a.alive ? { u: a.m, label, up: 1.9, kind: 'goal' } : null)), { ...spot(h, 12, Y + 1.6, 6, 'Ours'), side: 1, own: 1 });
        show([one, 'Sniper, one floor up']);
        if (!S.tries) S.say('hr.up');
        S.say('hr.box');
        by('berg', 'hr.above');
        yield () => !one.alive;
        yield 0.6;
        // Two who see each other. Whoever goes for the one is seen by the other: along the floor from the crane, and out by the crane from the floor
        const two = up(foe(S, h, -12.2, Y, 9.6, 80)),
          far = up(foe(S, h, CRANE.x + 0.4, CRANE.y, CRANE.z, 100, { ear: 14, reach: 40 }));
        S.pair = [two, far];
        show([two, 'Sniper, far end'], [far, 'Sniper, crane']);
        S.say('hr.pair', { now: 1 });
        yield () => !two.alive && !far.alive;
        S.pair = null;
        yield 0.6;
        // and one in the house that never got finished. He runs from the one window to the other
        const X = BARE.x + BARE.w / 2 - 1.3,
          [z0, z1] = BARE.win,
          last = up(foe(S, h, X, Y, z0, 90, { ear: 18, reach: 40 }));
        show([last, 'Sniper, across the street']);
        S.say('hr.move', { now: 1 });
        S.onLost = () => last.alive && S.say('hr.wait', { old: 4 });
        S.go(
          (function* () {
            for (let at = z0; last.alive; ) {
              for (let t = 0; t < TUNE.stay[last.hears && t > 0.6 ? 1 : 0] * (S.G.mode === 'acro' ? 1 : 1.8) && last.alive; t += 0.1) yield 0.1;
              if (!last.alive) return;
              const to = at === z0 ? z1 : z0;
              last.on1 = 0;
              walk(last, h, [[X - 1.6, Y, at], [X - 1.6, Y, to], [X, Y, to]], 5.2);
              yield () => !last.alive || !last.q.length;
              last.on1 = 1;
              at = to;
            }
          })(),
        );
        yield () => !last.alive;
        S.onLost = null;
        S.pin = null;
        S.near = '';
        S.marks = [];
        S.goal('');
        S.say('hr.quiet', { now: 1 });
        S.say('hr.heard');
        S.say('hr.window');
        if (S.red.here) S.say('hr.watching', { gap: 0.6 });
        yield S.said;
        yield 0.4;
      },
    },
    {
      id: 'drop',
      name: 'the drop',
      cp: true,
      drones: 3,
      *run(S) {
        const h = S.h,
          G = S.G;
        S.ph = 'drop';
        perch(S);
        S.wait = false;
        S.hold = 1;
        S.near = '';
        if (!S.men) squad(S);
        legs(S);
        S.snd.music('rise');
        // a short run at the torn door of the lift, and over the edge
        S.launch = () => from(h, 0, Y + 1.7, -11.2, 0, 10);
        // It has its back to the house and the gun turned round over the engine: it is on its way out while it shoots
        const out = () => local(h, G.q.p)[2] > HALF, // nobody sees into the shaft from the street
          D = tank(S, [[-5, 28], [0, 32], [0, 48]]),
          one = S.tank,
          low = [gunner(S, ground(S, -21, 47), { reach: 95, steep: 3, when: out }), gunner(S, ground(S, 27, 48), { reach: 95, steep: 3, when: out })];
        S.mark(() => {
          const p = local(h, G.q.p);
          if (p[1] > Y - 1 && Math.abs(p[0]) < HALF && p[2] < -4.4) return spot(h, 0, Y + 1.2, -4.4, 'Lift shaft');
          return S.tank.alive ? { u: S.tank, label: 'Tank', up: 3, kind: 'goal' } : null;
        });
        S.goal('Down the shaft, into its back');
        S.say('hr.shaft', { now: 1 });
        S.say('hr.legs');
        // two floors burn on the way down, and bits of them fall along with you
        for (const [x, y, z, k] of [[5.4, 13 * FH + 0.4, 0.6, 0.7], [-5.3, 12 * FH + 0.4, 3, 0.6]]) {
          const w = h.w(x, y, z);
          S.stage.burn(w[0], w[2], k, w[1], 1e9, 3);
        }
        S.go(
          (function* () {
            for (;;) {
              const w = h.w(rr(-4, 4), rr(40, 88), rr(-3.6, 4));
              if (!S.down) S.fx.emit(...w, rr(-0.4, 0.4), rr(-6, -2), rr(-0.4, 0.4), rr(0.03, 0.08), 0.03, rr(1, 2.4), [1.6, 0.75, 0.2], [0.9, 0.2, 0.04], 1, { g: 6, drag: 0.5, wind: 0 });
              yield 0.05;
            }
          })(),
        );
        acro(S, 'The shaft is made for ACRO.');
        S.onLost = () => {
          const p = local(h, G.q.p);
          if (S.caught === G.sent) {
            if (G.left <= 0) return fail(S, 'lift');
            S.say('hr.caught', { old: 4 });
          } else if (S.tankHit === 'skirt') S.say('hr.back', { old: 4 });
          else if (p[2] > 18 && low.some((a) => S.t - (a.saw ?? -9) < 1)) S.say('hr.fast', { old: 4 });
          S.tankHit = null;
        };
        // nobody stands thinking up here, and nobody sinks down slowly
        S.lift = plunge(S);
        S.go(
          (function* () {
            for (let n = 0, t = 0, told = 0, man = null; ; ) {
              yield 0.1;
              const p = local(h, G.q.p);
              if (n !== G.sent) (n = G.sent), (t = 0);
              if (!flying(S) || G.ops.launch.air > 0 || Math.max(Math.abs(p[0]), Math.abs(p[2])) > HALF || p[1] < Y - 0.5) continue;
              t += 0.1;
              if (t > 4.5 && !told) (told = 1), S.say('hr.edge', { now: 1 });
              if (t > 7 && !man) {
                man = foe(S, h, 11.4, Y, -11.6, 270, { reach: 40 });
                man.on1 = 1;
              }
            }
          })(),
        );
        // the shells keep coming: two for each leg
        const fire = function* (v, D, first) {
          yield first;
          for (;;) {
            if (!v.alive) return;
            const l = S.legs.find((l) => l.hp > 0);
            shell(S, v, l);
            const left = S.legs.reduce((s, l) => s + l.hp, 0);
            S.hold = left / 8;
            if (!left) return fail(S, 'tower');
            if (left % 2 === 0) S.say('hr.leg' + (4 - left / 2), { old: 3 });
            S.near = `${Math.ceil(left / 2)} ${left > 2 ? 'legs' : 'leg'} left`;
            // it moves a few metres while it loads
            const T = TUNE.shell / HASTE[level(S)];
            D.want = 3.2;
            yield T * 0.42;
            D.want = 0;
            yield T * 0.58;
          }
        };
        S.go(fire(one, D, 5));
        yield () => !one.alive;
        S.stage.fireball(one.x, one.y + 1.5, one.z, 1.6);
        S.wait = true; // the next drone starts in the market, not up here
        S.marks = [];
        S.goal('');
        S.onLost = null;
        S.m.legs = S.legs.filter((l) => l.hp <= 0).length;
        S.snd.music('low');
        S.say('hr.burns', { now: 1 });
        S.say('hr.wire');
        yield 2.5;
        yield S.said;
        yield 0.5;
      },
    },
    {
      id: 'loop',
      name: 'the market',
      cp: true,
      drones: 3,
      *run(S) {
        const h = S.h,
          M = S.mk,
          G = S.G;
        S.ph = 'loop';
        S.wait = false;
        S.hold = 1;
        S.near = '';
        S.pin = null;
        S.sec = 0;
        if (!S.legs) legs(S, S.m.legs || 0);
        for (const a of [...S.guns2, ...(S.men || [])]) a.m.gone = true;
        S.guns2 = [];
        S.men = null;
        S.snd.music('tense');
        // hands over in the deck, on the way to the light
        S.launch = () => from(M, 0, 1.75, -39, 0, 0, 5);
        // both guns look along the roofs. Under the edge of the roofs they see nothing
        const roofs = [ground(S, -60, 60, 4 * 3.4 + 0.2), ground(S, 68, 66, 5 * 3.4 + 0.2)].map((p) => gunner(S, p, { reach: 130, when: () => false }));
        // the post: a table, a battery, and the wire down through the floor
        const w = M.w(...POST),
          g = new Geo().at(0, 0, 0).box(0, 0.74, 0, 1.6, 0.06, 0.8, '#7a5f42').box(-0.7, 0.37, 0, 0.06, 0.74, 0.7, '#6b5138').box(0.7, 0.37, 0, 0.06, 0.74, 0.7, '#6b5138').box(-0.2, 0.92, 0, 0.5, 0.32, 0.36, '#4a5136').box(0.4, 0.88, 0.05, 0.34, 0.24, 0.3, '#b8332a').box(0.4, 1.02, 0.05, 0.05, 0.1, 0.24, '#d8d5c8').cyl(0.95, 0.3, 0.5, 0.34, 0.6, '#b8a23c', 12).cyl(0.95, 0.3, 0.5, 0.14, 0.66, '#3b3a36', 8);
        S.stage.mesh(g, [...w, M.yaw]);
        S.stage.solid(...w, 1.6, 0.8, 0.8, M.yaw);
        const men = [foe(S, M, 0.8, DECK, -32.6, 40, { lag: 1.1 }), foe(S, M, 4.6, DECK, -30, 300, { lag: 1.1 })];
        let done = false;
        S.stage.prop({ name: 'Firing post', x: w[0], y: w[1] + 0.9, z: w[2], r: 4.2, need: 0.5, hit: () => ((done = true), puff(S, [w[0], w[1] + 1, w[2]], 1.4, 8)) });
        const hole = spot(M, 0, ROOF, 0, 'Hole in the roof', { pt: 1 }),
          next = spot(M, 0.3, ROOF, BACK, 'Down here', { pt: 1 }),
          post = spot(M, POST[0], DECK + 1.6, POST[2], 'Firing post', { kind: 'goal' });
        // where he is decides which one of them he sees
        const where = () => {
          const p = local(M, G.q.p);
          if (p[1] > ROOF) return 'over';
          if (p[2] < -7.2 && p[1] > DECK - 0.3) return p[2] > -23 ? 'hall' : 'back';
          return 'deck';
        };
        S.where = where;
        S.mark(() => ({ deck: hole, over: next, hall: post, back: post })[where()]);
        // seconds over the roofs. It is only forgotten under a roof
        S.over1 = 0;
        S.over2 = (dt) => {
          if (!flying(S)) return void (S.over1 = 0);
          const p = local(M, G.q.p);
          if (p[1] < ROOF + 0.5 && Math.abs(p[0]) < 8) return void (S.over1 = Math.max(0, S.over1 - dt * 3));
          S.over1 += dt;
          const most = TUNE.over[G.mode === 'acro' ? 0 : 1] / HASTE[level(S)],
            l = roofs.filter((a) => a.alive).map(muzzle);
          if (S.over1 > most) (S.shotUp = S.t), G.threats.barrage(l, true, dt);
          else if (S.over1 > most * 0.45) G.threats.barrage(l.slice(0, 1), false, dt);
        };
        S.onLost = () => {
          if (S.t - (S.shotUp ?? -9) < 1.5) S.say('hr.over', { old: 4 });
          S.inB = 0;
        };
        S.goal('Cut the wire to the cellar');
        S.say('hr.loop', { now: 1 });
        acro(S, 'You need to go over on your back here.');
        S.go(
          (function* () {
            // the clock starts when he has had time to hear what it is about
            if (!S.tries) yield 4;
            for (let t = TUNE.wire / HASTE[level(S)]; t > 0; t -= 0.1) {
              const all = TUNE.wire / HASTE[level(S)];
              S.hold = t / all;
              S.sec = t;
              if (t < 30 && t > 29.8) S.say('hr.half', { old: 2 });
              yield 0.1;
              if (done) return;
            }
            fail(S, 'mines');
          })(),
        );
        S.go(
          (function* () {
            let told = 0;
            for (;;) {
              if (flying(S) && where() === 'hall' && !S.inB) {
                S.inB = 1;
                S.note('through both');
                S.goal('Find the firing post');
                if (!told) (told = 1), S.say('hr.in', { now: 1 });
              }
              yield 0.1;
            }
          })(),
        );
        yield () => done;
        S.wait = true; // and the one after that stands in the window
        S.over2 = S.onLost = null;
        S.sec = 0;
        S.marks = [];
        S.goal('');
        S.near = '';
        for (const a of men) a.m.alive = false;
        S.snd.music('low');
        S.say('hr.dead', { now: 1 });
        S.say('hr.stairs');
        if (S.mem.alive('siv', 'tower')) S.say('hr.count');
        yield 2;
        yield [S.said, 6];
      },
    },
    {
      id: 'fall',
      name: 'the last drone',
      cp: true,
      drones: 2,
      *run(S) {
        const h = S.h,
          G = S.G,
          W = G.world;
        S.ph = 'fall';
        perch(S);
        S.wait = false;
        S.hold = 1;
        S.near = '';
        S.pin = S.over2 = null;
        for (const m of S.men || []) m.m.gone = true;
        for (const a of S.guns2) a.m.gone = true;
        for (const f of S.foes) f.m.gone = true;
        S.foes = [];
        S.guns2 = [];
        S.men = null;
        if (!S.legs) legs(S, Math.max(1, S.m.legs || 0));
        S.snd.music('rise');
        const sent = G.sent;
        // the first one stands in the window on the twenty-fourth floor. The next one comes from Tully's bag
        S.up24 = 1;
        S.launch = () => {
          if (S.up24 && !S.down) return from(h, ...START, -9, START[2]);
          const a = h.w(-46, 0, 58),
            b = h.w(10, 0, 38);
          return { x: a[0], z: a[2], yaw: Math.atan2(a[0] - b[0], a[2] - b[2]), v: 12, h: 9 };
        };
        // the squad, across the square towards the market
        const ids = SQUAD.filter((id) => S.mem.alive(id, 'tower')).slice(0, 5);
        S.men = ids.map((id, i) => {
          const w = h.w(-34 - (i % 2) * 2, 0, 24 - i * 2.4),
            a = S.stage.man(w[0], w[2], { own: 1, id });
          a.id = id;
          a.m.name = CREW[id].name;
          a.rest = 'kneel';
          for (const [x, z] of [[-40 - i, 29], [-52 + i, 34 + i], [-49 + i * 1.6, 44 + (i % 3) * 1.5]]) {
            const p = h.w(x, 0, z);
            a.go(p[0], p[2], 3.6);
          }
          return a;
        });
        const pts = [[104, 34], [70, 36], [30, 39], [0, 40], [-22, 41], [-36, 42]].map(([x, z]) => {
            const w = h.w(x, 0, z);
            return [w[0], w[2]];
          }),
          v = (S.truck = S.U.vehicle('truck', pts[0][0], pts[0][1], 0)),
          D = S.stage.drive(v, pts, { sp: 0, want: 0, acc: 2.4, dec: 5 }),
          gun = S.stage.man(v.x, v.z, {});
        v.keep = 1;
        v.d = { ...v.d, name: 'Gun truck' };
        gun.ride(v, 0, 1.4, -1.4, 'aim', 0);
        gun.m.wpn = 'mg';
        S.foes.push(gun);
        S.mark({ u: v, label: 'Truck with a gun', up: 3.4 }, () => (center(S) ? { x: center(S).x, y: center(S).y + 2, z: center(S).z, label: 'Ours', side: 1, own: 1 } : null));
        S.goal('Get out of the tower. Stop the truck');
        S.say('hr.out', { now: 1 });
        S.say('hr.left');
        S.way = escape(S, { haste: HASTE[level(S)], shake: (k) => shake(S, k), down: () => (collapse(S, 4), S.note('collapse')), say: () => S.say('hr.goes', { now: 1 }) });
        yield 2;
        S.say('hr.truck');
        D.want = TUNE.truck * HASTE[level(S)];
        let two = 0;
        S.onLost = () => {
          S.up24 = 0;
          if (v.alive && !two) (two = 1), S.say('hr.two', { old: 5 });
        };
        const len = D.len;
        for (;;) {
          yield 0.1;
          if (!v.alive) break;
          S.hold = clamp(1 - D.at / (len - 8), 0, 1);
          const c = center(S),
            d = c ? Math.hypot(c.x - v.x, c.z - v.z) : 99;
          S.near = `${Math.round(d / 5) * 5} m`;
          // the gun on the bed cannot be raised further than this: straight down on it is safe
          const q = G.q.p;
          gun.on.reach = q[1] - v.y < Math.hypot(q[0] - v.x, q[2] - v.z) * 0.9 ? 70 / G.threats.eye : 1; // eye: they see further when he is high, and it would be twice as far. Not 0: that would mean the usual, 150
          if (d < 90 && R() < 0.35) S.stage.shot(v.x, v.y + 2.8, v.z, c.x + rr(-5, 5), c.y + rr(0, 1.5), c.z + rr(-5, 5), 0);
          if (S.hold <= 0) return fail(S, 'road');
        }
        S.onLost = null;
        gun.m.alive = false;
        S.marks = [];
        S.goal('');
        S.near = '';
        S.ph = 'end';
        S.wait = true;
        S.say('hr.stopped', { now: 1 });
        yield 1.2;
        if (!S.down) collapse(S);
        yield 1.6;
        // from the roof of the market: the dust, and the place where it stood
        const a = h.w(-58, 30, 84),
          b = h.w(0, 30, 0);
        S.snd.music('dawn');
        S.shot({ len: 30, min: 3, fov: 0.55, from: (t) => [a[0] + t * 0.7, a[1] + t * 0.5, a[2]], to: (t) => [b[0], b[1] - Math.min(20, t * 2.4), b[2]], shake: 0.5 });
        S.say('hr.gone', { gap: 1.4 });
        S.say('hr.end', { gap: 1 });
        S.say('hr.carried', { gap: 1.2 });
        S.say('hr.know', { gap: 0.8 });
        yield S.said;
        yield 1;
        // the crane once more. Whoever has chased it away knows already
        const sat = S.red.here;
        S.red.hide();
        if (sat) {
          const e = h.w(...ARM),
            f = h.w(ARM[0] - 22, ARM[1] + 3, ARM[2] + 26);
          S.shot({ len: 7, min: 1, fov: 0.5, from: (t) => [f[0] + t * 0.3, f[1] + t * 0.1, f[2]], to: () => e });
          S.say('hr.empty', { gap: 1.2 });
          yield [S.said, 7];
        }
        yield 1.4;
        S.view = null;
      },
    },
  ],
  finish(S, D) {
    D.facts.tower = 1;
  },
  report(S) {
    return { text: 'The tallest house in Tarn is a heap across the square. Everybody who was in it walked out, and the relief heard them.', top: [['The squad is out, all of them']] };
  },
  skip(S) {
    S.m.legs ??= 1;
  },
};
// One of theirs sits on the arm of the crane the whole time, and looks at him
const ARM = [CRANE.x - 9, CRANE.y + 5.4, CRANE.z];
function perch(S) {
  if (!S.red.met && !S.red.on) S.red.show(S.h.w(...ARM), { sit: true });
}
// a place on the ground in the frame of the tower, or up over it
function ground(S, x, z, up = 0) {
  const w = S.h.w(x, 0, z);
  return [w[0], S.stage.h(w[0], w[2]) + up, w[2]];
}
// what is left of it
function heap(S) {
  const g = new Geo().at(0, 0, 0),
    col = ['#8f8a7f', '#a29c8e', '#77736a', '#5f5c56', '#8a5f4c'];
  for (let i = 0; i < 90; i++) {
    const a = i * 2.4,
      q = Math.sqrt(i / 90) * 19,
      h = Math.max(0.4, 8.5 * (1 - q / 20)),
      w = 2 + ((i * 7) % 5) * 0.9;
    g.box(Math.cos(a) * q, h * 0.5, Math.sin(a) * q, w, h + ((i * 3) % 4) * 0.5, w * 0.8, col[i % 5]);
    if (i % 4 === 0) g.cyl(Math.cos(a) * q, h + 0.8, Math.sin(a) * q, 0.12, 4.5, '#3b3a36', 5, i % 8 ? 'x' : 'z');
  }
  const m = S.stage.mesh(g, [...S.h.w(0, 0, 0), S.h.yaw]);
  m.visible = false;
  return m;
}
