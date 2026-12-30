// The Last Bus, part 5: the gate, and how it ends. One drone is left, and a carrier stands in the way out with its front to the town.
// Front and roof are caged. The only opening is the space over it, under the arch: through there, round, and into its back.
import { clamp, Geo } from '../util.js';
import { CX, CZ, NODES, STREETS } from './townmap.js';
import { townLight } from './town.js';
import { Hunter } from './lastbus.js';
import { Shells } from './shells.js';
import { WOUNDED, aboard, chase, goal, level, mend } from './busride.js';

// bars in front of the armour and over the roof: what hits them goes off too early
function cage() {
  const g = new Geo().at(0, 0, 0),
    c = '#3b3a34';
  for (let i = 0; i < 6; i++) g.box(0, 0.55 + i * 0.28, 3.75, 3.1, 0.05, 0.05, c);
  for (const x of [-1.5, -0.5, 0.5, 1.5]) g.box(x, 1.25, 3.72, 0.06, 1.6, 0.06, c).box(x, 2.02, 3.4, 0.05, 0.05, 0.7, c);
  for (let i = 0; i < 9; i++) g.box(0, 3.02, 2.2 - i * 0.42, 2.7, 0.04, 0.05, c);
  for (const x of [-1.3, 1.3]) {
    g.box(x, 3, 0.5, 0.06, 0.06, 3.6, c);
    for (const z of [-1.1, 0.5, 2.2]) g.box(x, 2.4, z, 0.06, 1.25, 0.06, c);
  }
  return g;
}
export function gate(S) {
  const p = S.town.at.gate,
    v = S.U.vehicle('ifv', p[0], p[2], Math.PI);
  v.d = { ...v.d, range: 1 }; // blind until it is its turn
  v.o.add(S.stage.mesh(cage(), [0, 0, 0, 0], { mat: S.stage.steel }));
  v.plain = 1; // bars all round: one box (hitshape.js)
  const hurt = v.damage;
  v.damage = function (n, at) {
    // its back is towards the road out, +z
    if (at && at[2] < v.z + v.d.size[2] * 0.3) return n > 20 && (S.caged = true), false;
    return hurt.call(this, n, at);
  };
  // two on the towers: whoever goes over the wall flies right past them
  const up = [-1, 1].map((g) => {
    const a = S.stage.man(p[0] + g * 5.4, p[2] - 1.2, { floor: p[1] + 10, room: 1.4, yaw: Math.PI });
    a.rest = 'kneel';
    a.idle = (dt, d) => S.beat.id === 'gate' && S.G.q.p[1] > p[1] + 8.5 && a.air(dt, d, 60); // down in the street the houses hide you
    return a;
  });
  S.gate = { v, up };
}
// He shoulders it out in front of him, and off the road on the other side
function shove(S, dt) {
  const B = S.bus,
    v = S.gate.v,
    f = B.at(0, 0, 8.55),
    z = v.z - S.town.at.gate[2];
  if (S.gate.off) return false;
  if (z < 10 && Math.hypot(v.x - B.v.x, v.z - B.v.z) > 8.6) return false;
  if (z < 10) {
    v.x += (f[0] - v.x) * Math.min(1, dt * 6);
    v.z = Math.max(v.z, f[2]);
  } else {
    v.x += 3.4 * dt; // the ground falls away beside the road, and it rolls off
    v.z = Math.max(v.z, Math.min(f[2], v.z + 2 * dt));
    v.yaw += 0.45 * dt;
    if (v.x > S.town.at.gate[0] + 6) S.gate.off = true;
  }
  v.place();
  if ((S.gate.t = (S.gate.t || 0) - dt) < 0) {
    S.gate.t = 0.2;
    S.snd.noise(v.x, v.y + 1, v.z, 1300, 350, 0.32, 0.4, 'bandpass', 3, 40);
    S.G.threats.fx.sparks(v.x + (Math.random() - 0.5) * 3, v.y + 0.5, v.z - 3);
  }
  return true;
}
export const GATE = {
  id: 'gate',
  name: 'the gate',
  cp: true,
  drones: 1,
  *run(S) {
    const G = S.G,
      B = S.bus,
      g = S.town.at.gate,
      E = S.gate.v;
    mend(S);
    E.d.range = level(S, 30, 42, 60);
    G.left = 1;
    B.f.hold = true;
    S.snd.music('rise');
    S.shells = new Shells(S, { wild: true, hurt: 0 });
    // the other one has found the way round
    const r = B.f.rig,
      h = (S.hunter = new Hunter(S, { from: r.route.length > 1 ? r.route.slice(0) : null, s: Math.max(8, r.s - level(S, 112, 96, 90)), pace: level(S, 1.5, 2.2, 2.7), hold: 2 }));
    goal(S, 'Open the gate. You have one drone', chase(S), ['Wounded on board', () => aboard(S)]);
    S.mark(
      () => E.alive && { u: E, x: E.x, y: E.y + 1.4, z: E.z + 3.3, label: 'Its back', up: 1 },
      () => h.v.alive && { u: h.v, label: 'Carrier', up: 3.2, side: true },
      () => ({ u: B.v, label: 'Bus', own: true, up: 3.6, side: true }),
    );
    S.say('lb.gate', { now: 1 });
    S.say('lb.one', { old: 7 });
    S.gaps([{ id: 'gate', x: g[0], y: g[1] + 4.05, z: g[2], yaw: Math.PI, w: 5.6, h: 1.9, name: 'Over the carrier' }], {
      line: '',
      start: S.launch,
      deny: { half: 60, deep: 70, by: () => (down(S), undefined) },
    });
    yield () => !E.alive;
    yield* away(S);
  },
};
// over the wall, or round it: both of them have you
function down(S) {
  const G = S.G,
    p = G.q.p;
  if (G.q.dead || !S.gate.v.alive || S.t - (S.gate.shot || -9) < 0.2) return;
  S.gate.shot = S.t;
  for (const a of S.gate.up) S.stage.shot(a.m.x, a.m.y + 1.3, a.m.z, ...p, false);
  S.gate.hits = (S.gate.hits || 0) + 1;
  if (S.gate.hits > level(S, 7, 5, 3) && G.ops.launch.guard <= 0) G.lose('shot'), G.threats.explain({ x: S.gate.up[0].m.x, z: S.gate.up[0].m.z, by: 'the men on the gate' });
}

// ---- how it ends ----
// the sun is gone while he pushes the gate open
const DUSK = { sun: [0.75, 0.42, 0.34], i: 0.35, sky: [0.34, 0.42, 0.74], h: 0.5, fog: [0.1, 0.085, 0.115], d: 0.0021, mist: 0.2, exp: 0.4 };
function* away(S) {
  const G = S.G,
    B = S.bus,
    W = G.world,
    g = S.town.at.gate,
    n = aboard(S);
  S.wait = true;
  S.marks = [];
  S.goal('');
  G.gaps.clear();
  S.note('gate open');
  S.hunter.hold = 1e9;
  S.hunter.mute = true;
  S.shells.on = false;
  B.life = Math.max(B.life, 0.05);
  B.f.hold = false;
  S.leaving = true;
  B.f.goal = null;
  B.f.pace = 0;
  B.f.set([...B.f.rig.route.slice(0, B.f.rig.leg + 1), [STREETS.out, true]]);
  S.sky.to(DUSK, 13);
  const c = townLight.uSunC.value.clone(),
    l = townLight.uLift.value;
  let k = 0;
  S.stage.moves.push((dt) => ((k = Math.min(1, k + dt / 13)), townLight.uSunC.value.copy(c).multiplyScalar(1 - 0.92 * k), (townLight.uLift.value = l * (1 - 0.55 * k)), k >= 1));
  S.stage.moves.push((dt) => ((B.f.slow = shove(S, dt) ? 1 : false), S.over));
  S.say('lb.open', { now: 1 });
  // low by the road outside: smoke in the arch, and then he comes through it
  const y = W.height(g[0] + 9, g[2] + 21);
  S.shot({ len: 30, min: 6, fov: 0.62, from: (t) => [g[0] + 8.5, y + 1.7, g[2] + 20 + t * 0.12], to: () => [g[0] - 0.5, y + 2, g[2] + 2] });
  yield [() => B.v.z > g[2] + 6, 30];
  S.say('lb.out');
  yield [() => B.v.z > g[2] + 20, 9];
  // from the hill: he comes up towards us, and behind him the town goes dark
  const hill = NODES.hill,
    hx = CX + hill[0] - 17,
    hz = CZ + hill[1] - 26,
    hy = W.height(hx, hz);
  S.hush = true;
  S.snd.music('dawn');
  S.shot({ len: 60, min: 9, fov: 0.6, from: (t) => [hx + t * 0.12, hy + 3.4 + t * 0.16, hz + t * 0.3], to: () => [CX - 16, hy - 2.5, CZ + 60] });
  yield 1.2;
  S.bell.toll(1.6);
  S.stage.moves.push(dark(S));
  yield 1.6;
  S.say(n >= WOUNDED ? 'lb.all' : n > 5 ? 'lb.most' : 'lb.few', { gap: 1.2 });
  yield S.said;
  yield 1.4;
  S.say('lb.dark', { gap: 1.4 });
  S.say('lb.last', { gap: 1.2 });
  yield [() => S.said() || !S.view, 16];
  // one light is left. It comes up from between the dark houses, passes us, and goes on towards the farm
  if (S.view) {
    const a = [CX - 30, hy + 4, CZ + 40],
      b = [hx + 7, hy + 9.5, hz + 14];
    S.red.fly((t) => {
      const k = t < 3 ? 0 : ((t - 3) / 6.5) ** 1.6;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.min(0, t - 3) * 3, a[2] + (b[2] - a[2]) * k];
    });
    yield [() => !S.view, 6.6];
    S.say('lb.coming', { gap: 0.4 });
    yield [() => !S.view, 5.4];
    S.red.hide();
    yield [S.said, 3];
  }
  yield 1.4;
  townLight.uLit.value = 1; // the town is kept between missions
  S.over = true;
  yield 99;
}
// the lamps one by one, and with each of them some of the windows
function dark(S) {
  const l = S.lit.slice(),
    n = l.length,
    g = NODES.hill,
    // windows with somebody's lamp in them, on the side of the houses that looks to the hill
    win = S.town.houses
      .filter((h) => !h.ruin && h.v > 10)
      .flatMap((h) => [[h, -1], [h, 1]])
      .filter((h, i) => i % 5 < 3)
      .map(([h, s], i) => {
        const d = Math.hypot(g[0] - h.u, g[1] - h.v),
          m = Math.max(h.w, h.d) / 2 + 0.4;
        return { p: [CX + h.u + ((g[0] - h.u) / d) * m + s * 1.7, h.y + 1.7 + (i % 2) * 2.6, CZ + h.v + ((g[1] - h.v) / d) * m], t: 1 + ((i * 7) % 23) * 0.32 };
      });
  let t = 0;
  return (dt) => {
    t += dt;
    townLight.uLit.value = clamp(1 - (t - 0.5) / (n * 0.9), 0, 1);
    const k = Math.min(n, Math.floor(t / 0.9));
    for (let i = 0; i < k; i++) townLight.uWarm.value[i].w = 0;
    S.lit = l.slice(k);
    for (const w of win) if (t < w.t) S.sky.glow.add(...w.p, 0.75, [3.4, 1.8, 0.6], 0.5);
    return k >= n && t > 13;
  };
}
