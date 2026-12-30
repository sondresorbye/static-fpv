// The Front Line, part 1: the last attack. Everything they have left comes over the field, still half in the dark. Each of them is covered in
// scrap and open in one place only: the tanks behind, the carriers on top. A jammer drives behind them and takes the picture near it.
// How many there are depends on how many got over the bridge.
import * as T from 'three';
import { clamp, Geo } from '../util.js';
import { geom, TYPES } from '../units.js';
import { attack, rr, pick } from './stage.js';
import { SQUAD, CREW } from './crew.js';
import { bags, boxes } from './sets.js';
import { num } from './nightjar.js';
export const tz = (x) => 430 + 26 * Math.sin(x * 0.006); // our trench
export const NUM = {
  drones: [11, 9, 8],
  many: [2, 3, 3], // of them, and one more for each that got over the bridge, two at most
  speed: [2.9, 3.2, 3.7], // m/s
  gap: [17, 14.5, 12], // s between them
  flare: [15, 19, 22], // s between our flares
  jam: [58, 72, 80], // m around the jammer
  guns: [32, 38, 48], // m the machine guns reach
  foot: [7, 8, 11],
  see: [40, 60, 70], // m the men on foot fire at the drone from, and how many of them do
  nerve: [0.15, 0.35, 0.5],
};
// where each of them comes, west to east, and what it is. The first ones are far apart, so that there is time to see how it is done
const LANE = [['tank', 4], ['ifv', 62], ['tank', -46], ['ifv', -12], ['tank', 84]];
const NEST = [[-32, 268, 0.12], [76, 262, -0.15]];
// the places in the trench, and how they stand there
const AT = { rim: -38, tinde: -27, vik: -8, myr: 9, eik: 20, siv: 38, ask: 52, berg: 64, lo: 28 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---- our own, in the trench ----
export function line(S, fire = true) {
  const l = [];
  for (const id of SQUAD) {
    if (!S.mem.alive(id)) continue;
    const x = AT[id],
      L = S.G.world.ownLine;
    let i = 1;
    while (i < L.length - 1 && L[i][0] < x) i++;
    const t = (x - L[i - 1][0]) / (L[i][0] - L[i - 1][0]),
      z = L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t,
      a = S.stage.man(x, z, { own: 1, trench: 1, yaw: Math.PI, id }),
      m = a.m;
    m.name = CREW[id].name;
    m.dug = 0.42;
    let up = rr(0, 3);
    a.idle = (dt) => {
      up -= dt;
      if (up < -3) up = rr(1.5, 4);
      m.y += (S.stage.h(m.x, m.z) + (up < 0 ? 0.85 : 0) - m.y) * Math.min(1, dt * 6);
      m.pose = m.s = up < 0 ? 'aim' : 'kneel';
      const f = S.foes && fire && up < 0 && S.foes.filter((q) => q.alive).sort((p, q) => Math.abs(p.m.x - m.x) - Math.abs(q.m.x - m.x))[0];
      if (f) a.fire(f.m, dt, 1, 2);
    };
    l.push(a);
  }
  return l;
}

// ---- scrap ----
// one paint, and one plate in five from somewhere else: brown and grey by turns looks like boards
const RUST = ['#585b50', '#54574b', '#5e5d51', '#4f5249', '#69503f'];
// the back of the carrier, bare metal and old paint: it has to be found from behind in the dark
const BACK = ['#a9aca4', '#b5b0a2', '#a08a74'];
// Open behind: a roof, walls and a plate in front. Open on top: high walls all the way round, and nothing over it.
const plates = {}; // the same scrap for all of a kind
function hung(size, top) {
  const g = new Geo().at(0, 0, 0),
    [w, h, l] = size,
    hx = w / 2 + 0.28,
    hz = l / 2 + 0.25,
    y = top ? h + 0.75 : h + 0.95;
  // welded on in a hurry: each plate a little crooked, no two as high, one gone on each side. The same every time (n)
  const n = (i) => ((i * 0.618 + 0.13) % 1) - 0.5,
    LEAN = [0, 0.03, -0.045, 0.02, 0.11, -0.025, 0.05, -0.02];
  for (const s of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const z = -hz + 0.45 + (i * (hz * 2 - 0.9)) / 7,
        k = i + (s > 0 ? 9 : 0),
        q = s > 0 ? i : 7 - i,
        a = y - 0.45 + n(k) * 0.5,
        gone = i === (s > 0 ? 5 : 4);
      if (!top && i < 2) continue;
      // what is left of the lost one is a stump low down
      g.at(s * (hx + n(k + 3) * 0.05), gone ? 0.75 : 0.42 + a / 2, z, 0, LEAN[q], s * n(k + 5) * 0.07);
      g.box(0, 0, 0, 0.07, gone ? 0.7 : a, (hz * 2) / 8 - 0.03 + n(k + 1) * 0.08, RUST[(i + (s > 0 ? 2 : 0)) % 5]);
    }
  for (let i = 0; i < 6; i++) {
    const x = -hx + 0.3 + (i * (hx * 2 - 0.6)) / 5;
    const f = y - 0.75 + n(i + 20) * 0.4,
      b = y - 0.75 + n(i + 30) * 0.4;
    g.at(x, 0.5 + f / 2, hz + 0.05, 0, 0, n(i + 22) * 0.1).box(0, 0, 0, (hx * 2) / 6 - 0.04, f, 0.07, RUST[(i + 1) % 5]);
    if (top) g.at(x, 0.5 + b / 2, -hz - 0.05, 0, 0, n(i + 32) * 0.1).box(0, 0, 0, (hx * 2) / 6 - 0.04, b, 0.07, BACK[i % 3]);
    else g.at(x, y + 0.12 + n(i + 40) * 0.09, 0.7 + n(i + 42) * 0.5, n(i + 41) * 0.05, 0, n(i + 43) * 0.09).box(0, 0, 0, (hx * 2) / 6 - 0.04, 0.06, hz * 2 - 1.5, RUST[(i + 2) % 5]);
  }
  g.at(0, 0, 0);
  for (const s of [-1, 1]) for (const e of top ? [-1, 1] : [-0.55, 1]) g.box(s * hx, y / 2 + 0.3, e * hz, 0.12, y, 0.12, '#2f2e2a');
  const b = g.build();
  b.keep = true;
  return b;
}
function scrap(S, v, top) {
  S.stage.mesh((plates[v.type] ??= hung(v.d.size, top)), [0, 0, 0], { to: v.o, mat: S.stage.steel });
  v.plain = 1; // the scrap stands all round it, so a drone goes off against the whole of it, not against the tank inside (hitshape.js)
  const hurt = v.damage,
    [w, h, l] = v.d.size,
    hx = w / 2 + 0.28,
    hz = l / 2 + 0.25,
    hy = h,
    y = top ? h + 0.75 : h + 0.95;
  v.damage = (n, p) => {
    if (n < 14) return false;
    const q = S.G.threats.past(0.12).p,
      from = wrap(Math.atan2(q[0] - v.x, q[2] - v.z) - v.yaw),
      dx = (p ? p[0] : v.x) - v.x,
      dz = (p ? p[2] : v.z) - v.z,
      lz = dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw),
      up = p ? p[1] - v.y : 0,
      ok = !p || (top ? up > hy * 0.72 && q[1] > p[1] + 0.12 && Math.abs(lz) < hz : up < y + 0.1 && (Math.abs(from) > 2.2 || lz < -hz * 0.75));
    if (ok) return S.note('open place'), hurt.call(v, 1e3, p);
    S.note(`scrap ${v.type} ${from.toFixed(1)} ${lz.toFixed(1)} ${up.toFixed(1)}`);
    S.stage.dirt(v.x, v.z, 0.6);
    if (top && !S.told_top) (S.told_top = 1), S.say('fr2.at.top', { old: 3 });
    else if (!top && !S.told_back) (S.told_back = 1), S.say('bl.cage', { old: 3 });
    else S.aside('bl.cageheld', 9);
    return false;
  };
  v.open = top ? 'From above' : 'From behind';
}

// what stands on the field before anything drives on it
function ground(S) {
  const g = new Geo(),
    s = S.stage;
  boxes(s, [-33, -2, 18, 52, 66].map((x, i) => [x, tz(x) + 5.5, i, 0.9, 0.4, 0.55, i % 2 ? '#6e6140' : '#5f5b3b']), g);
  bags(s, 6.6, tz(9) - 3.3, 11.4, tz(9) - 3.3, 3, g);
  // wire, two rows of it, with holes where the vehicles have been
  for (const Z of [392, 352])
    for (let x = -78; x < 112; x += 4.4) {
      if (Math.abs(((x + 400) % 37) - 12) < 6) continue;
      const z = Z + 9 * Math.sin(x * 0.05),
        y = s.h(x, z);
      g.at(x, y, z, Math.sin(x) * 0.2).box(0, 0.5, 0, 0.07, 1.15, 0.07, '#3d352a', 1, 0.6);
      for (let k = 0; k < 3; k++) g.box(2.2, 0.3 + k * 0.32, 0.05 * k, 4.4, 0.022, 0.022, '#55514a');
      g.box(1.1, 0.5, 0, 0.02, 0.8, 0.5, '#4c4840', 1, 0.2).box(3.2, 0.45, 0, 0.02, 0.7, 0.5, '#4c4840', 1, 0.2);
    }
  s.mesh(g);
}

export const ATTACK = {
  id: 'attack',
  name: 'the last attack',
  cp: true,
  set(S) {
    S.sky.start(...S.def.sky.attack);
    ground(S);
    // those that drive on later are drawn once now, unseen (warm.js), or the first of each kind is a jolt in the middle of a dive
    for (const t of ['tank', 'ifv']) {
      const q = geom(t);
      for (const g of [q.h, q.t, (plates[t] ??= hung(TYPES[t].size, t === 'ifv'))]) if (g) (g.keep = true), (S.stage.mesh(g, [0, 0, 0], { mat: g === plates[t] ? S.stage.steel : undefined }).visible = false);
    }
    S.foes = [];
    S.ours = line(S);
  },
  *run(S) {
    const G = S.G,
      s = S.stage,
      over = Math.min(2, S.mem.d.facts.over ?? 1),
      n = Math.min(LANE.length, num(S, NUM.many) + over),
      L = (S.armor = []);
    G.left = num(S, NUM.drones) + (n > 4 ? 1 : 0);
    S.launch = () => {
      const a = L.filter((v) => v.alive).sort((p, q) => q.z - p.z)[0],
        x = clamp(a ? a.x * 0.6 + 8 : 22, -30, 62);
      return { x, z: tz(x) + 26, yaw: 0, v: 15, h: 6 };
    };
    S.tilt = 22;
    S.snd.ambience({ birds: 0, wind: 0.3, muffle: 0.1 });
    S.snd.music('rise');
    S.sky.to(S.def.dawn, 110);
    // the machine guns are there already, in what is left of the posts
    for (const [x, z, yaw] of NEST) {
      const v = S.U.vehicle('nest', x, z, yaw);
      v.d = { ...v.d, range: num(S, NUM.guns) };
      v.crew = S.U.man(x - Math.sin(yaw) * 0.55, z - Math.cos(yaw) * 0.55, { nest: v });
      v.crew.yaw = yaw;
    }
    // it keeps behind them, and stops where it covers the middle of the field
    const J = S.U.vehicle('jammer', 30, 128, 0);
    J.reach = num(S, NUM.jam);
    s.drive(J, [[30, 128], [26, 170], [30, 214]], { sp: 5, bounce: 0.6 });
    S.jam = J;
    const foot = () => {
      const k = num(S, NUM.foot);
      for (let i = 0; i < k; i++) {
        const x = -52 + (i * 140) / k + rr(-5, 5),
          a = s.man(x, 226 + rr(-14, 14), { yaw: 0 }),
          X = clamp(x + rr(-14, 14), -60, 90);
        attack(a, { to: [X, tz(X) - 1], line: () => tz(X) - 7, mates: () => S.ours.map((q) => q.m), reach: num(S, NUM.see), sp: 3.3, nerve: num(S, NUM.nerve), far: 130, cover: [2.5, 6], in: (q) => ((q.idle = null), (q.m.alive = false), (q.m.by = 'own')) });
        a.wary = 9; // behind the armor when it comes for them, or flat on the ground, see wits.js
        a.nerve = 0.4;
        a.stay = 1;
        S.foes.push(a);
      }
    };
    foot();
    const send = (i) => {
      const [t, x] = LANE[i],
        v = S.U.vehicle(t, x, 156 - (i % 2) * 8, 0),
        X = x * 0.8 + 6;
      v.d = { ...v.d, range: t === 'ifv' ? 40 : 0 }; // the tanks have the trench to look at
      v.loud = 1.3;
      scrap(S, v, t === 'ifv');
      const D = s.drive(v, [[x, v.z], [x + 9 * (i % 2 ? 1 : -1), 226], [x - 6, 300], [X + 5, 366], [X, tz(X) - 2]], { sp: 4, want: () => num(S, NUM.speed) * (v.z < 210 ? 1.7 : 1), acc: 2, dec: 7, bounce: 0.8, dirt: [0.2, 0.15, 0.1] });
      D.wary = 0.5; // it swings its open side away when it hears you behind it
      L.push(v);
      S.note('sent ' + t + ' ' + i);
      S.go(shells(S, v), true);
    };
    const far = (v) => Math.max(0, Math.round(tz(v.x) - 6 - v.z));
    S.mark(
      ...[0, 1, 2, 3, 4].map((i) => () => {
        const v = L.filter((q) => q.alive).sort((p, q) => q.z - p.z)[i];
        return v && Math.hypot(v.x - G.q.p[0], v.y + 1.5 - G.q.p[1], v.z - G.q.p[2]) > 26 && { u: v, label: v.open, side: i ? 1 : 0, kind: 'goal' };
      }),
      () => J.alive && { u: J, label: 'Jammer', side: 1, kind: 'foe' },
    );
    G.obj = [
      ['Stop them before the trench', () => `<b>${n - L.filter((v) => !v.alive).length}</b> left`],
      ['The nearest', () => ((v) => (v ? far(v) + ' m' : ''))(L.filter((q) => q.alive).sort((p, q) => q.z - p.z)[0])],
    ];
    if (!S.tries) {
      S.say('fr2.at.all');
    }
    // our own flares: without them there is only dark and engines
    S.go(
      (function* () {
        for (let i = 0; ; i++) {
          const near = L.filter((v) => v.alive).sort((p, q) => q.z - p.z)[0];
          S.sky.flare((near ? near.x : 10) + rr(-26, 26), (near ? near.z : 260) - rr(18, 40), { up: 52, life: 17, k: 0.34 });
          yield num(S, NUM.flare) * rr(0.9, 1.1);
        }
      })(),
      true,
    );
    // slits of light in front, and the exhaust behind
    s.moves.push(() => {
      if (S.beat.id !== 'attack') return true;
      for (const v of L)
        if (v.alive) {
          const a = Math.sin(v.yaw),
            c = Math.cos(v.yaw),
            l = v.d.size[2] / 2;
          for (const e of [-0.9, 0.9]) S.sky.glow.add(v.x + a * (l + 0.35) + c * e, v.y + 1.35, v.z + c * (l + 0.35) - a * e, 0.13, [5, 3.8, 2.2], 0.3), S.sky.glow.add(v.x + a * (l + 0.35) + c * e, v.y + 1.35, v.z + c * (l + 0.35) - a * e, 0.65, [0.75, 0.54, 0.29], 0.3);
          S.sky.glow.add(v.x - a * (l + 0.1) + c * 0.6, v.y + 1.3, v.z - c * (l + 0.1) - a * 0.6, 0.6, [0.9, 0.3, 0.07], 0.2);
        }
      return false;
    });
    // the first carrier comes with the first tank, a little behind it, and does not wait for it
    let sent = 0,
      next = 0.5,
      last = 0;
    while (sent < n || L.some((v) => v.alive)) {
      yield 0.1;
      next -= 0.1;
      if (sent < n && (next < 0 || (sent > 1 && !L.some((v) => v.alive)))) (next = sent ? num(S, NUM.gap) : 2), send(sent++);
      const near = L.filter((v) => v.alive).sort((p, q) => q.z - p.z)[0];
      if (!last && sent === n && L.filter((v) => v.alive).length === 1) (last = 1), S.say('fr2.at.last', { old: 4 }), S.snd.music('tense');
      if (near && near.z > tz(near.x) - 8) {
        const p = [near.x + 3.4, s.h(near.x + 3.4, tz(near.x) + 1.5), tz(near.x) + 1.5];
        return void S.fail('over', { at: p, cam: { on: p, offset: [0, 2.2, 0], look: () => [near.x, near.y + 1.4, near.z], shake: 0.03, fov: 0.7 }, hit: 1.3 });
      }
    }
    S.note('attack stopped');
    S.goal('');
    S.marks = [];
    S.wait = true;
    if (G.left < 1) G.left = 1;
    S.snd.music('hush');
    yield 1.8;
    S.wait = false;
    return 'dig';
  },
};
// their guns against our trench: earth, dust, and never closer to the drone than it can bear
function* shells(S, v) {
  yield rr(4, 8);
  while (v.alive && S.beat.id === 'attack') {
    const l = S.ours.filter((a) => a.alive);
    if (l.length && v.z > 200) {
      const m = pick(l).m,
        a = Math.atan2(m.x - v.x, m.z - v.z),
        x = v.x + Math.sin(a) * 5,
        z = v.z + Math.cos(a) * 5;
      if (v.type === 'tank') {
        S.stage.flash(x, v.y + 2, z, 2.6);
        S.snd.cannon(x, v.y + 2, z);
        yield 0.14;
        const X = m.x + rr(-9, 9),
          Z = tz(X) - rr(4, 11);
        if (Math.hypot(X - S.G.q.p[0], Z - S.G.q.p[2]) > 26) S.G.fx.blast(X, S.stage.h(X, Z), Z, 0.8);
      } else
        for (let i = 0; i < 5; i++) {
          S.stage.shot(x, v.y + 2, z, m.x + rr(-3, 3), m.y + rr(0.6, 2.4), m.z - rr(0, 4), 0);
          yield 0.16;
        }
    }
    yield rr(5, 9);
  }
}
