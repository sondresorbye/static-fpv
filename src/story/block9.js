// 4. Block 9. Morning, low sun, six minutes inside a house. The script is in docs/campaign.md. What people say is in lines.js (bl.).
// The house itself is in block9house.js. All places here are in its frame: x along the house, z out towards the yard, and the floor
// from 0, so 3 is the fourth floor. The names in the code (blokk, eik, lo ...) are older than the English text.
import { clamp, Geo } from '../util.js';
import { SQUAD, CREW, word } from './crew.js';
import { LINES } from '../lines.js';
import { rr, R, pick } from './stage.js';
import { house, raise, yard, fall, puff, FH, LAMP } from './block9house.js';
const DAY = { top: [0.06, 0.13, 0.3], hor: [0.62, 0.5, 0.38], air: [0.42, 0.38, 0.34], sun: [1, 0.8, 0.56], sky: [0.74, 0.84, 1], i: 5.4, h: 1.05, fog: 0.0011, cov: 0.1, cum: 0.5, wisp: 1, cl: [0.35, 0.3], az: -2.0, el: 0.48, wind: 2.4, turb: 0.25, exp: 1.3, sat: 1.02 },
  LIGHT = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: DAY.air, d: DAY.fog, mist: 0, exp: DAY.exp, murk: 1e9, wind: DAY.wind, turb: DAY.turb };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  flat = (a, b) => Math.hypot(a.x - (b.x ?? b[0]), a.z - (b.z ?? b[2])),
  alive = (S) => S.foes.filter((a) => a.alive),
  few = (S, n) => Math.max(1, Math.round(n / (1 + S.tries * 0.3)));

// ---- moving about in the house ----
// Walks through points [x, y, z] in the frame of the house, up and down stairs too. y null: on the ground outside.
function walk(a, h, pts, sp = 3.4, pose = 'run') {
  const m = a.m;
  let i = 0,
    f = null,
    s = 0;
  return a.add((dt) => {
    const p = pts[i];
    if (!p) return true;
    const w = h.w(p[0], p[1] ?? 0, p[2]),
      y = p[1] === null ? null : w[1];
    if (!f) (f = [m.x, m.y, m.z]), (s = 0);
    const L = Math.hypot(w[0] - f[0], w[2] - f[2]) || 0.01;
    s = Math.min(1, s + (sp * (a.slow || 1) * dt) / L);
    m.x = f[0] + (w[0] - f[0]) * s;
    m.z = f[2] + (w[2] - f[2]) * s;
    if (y === null) {
      const g = a.st.h(m.x, m.z);
      m.floor = undefined;
      m.y = Math.max(g, f[1] + (g - f[1]) * Math.min(1, s * 1.6));
    } else m.y = m.floor = f[1] + (y - f[1]) * s;
    m.yaw += clamp(wrap(Math.atan2(w[0] - f[0], w[2] - f[2]) - m.yaw), -9 * dt, 9 * dt);
    m.pose = m.s = a.slow < 0.8 ? 'sneak' : pose;
    if (s >= 1) {
      i++;
      f = null;
    }
    return i >= pts.length;
  });
}
const turn = (h, yaw) => h.yaw + yaw; // 0 looks towards the yard, PI/2 along +x
// the way from one floor down to the next, and up again
const DOWN = (f) => [[-2.6, f * FH, -1.6], [-2.95, f * FH, -2.9], [-2.95, (f - 0.5) * FH, -6.3], [-2.6, (f - 0.5) * FH, -7], [2.6, (f - 0.5) * FH, -7], [2.95, (f - 0.5) * FH, -6.3], [2.95, (f - 1) * FH, -2.9], [2.6, (f - 1) * FH, -1.8]],
  UP = (f) => DOWN(f + 1).reverse();

// where they stand in each part: x, z, and which way they look (0 the yard, 90 along +x)
const POST = {
  fourth: { f: 3, at: [[-16.4, 3.1, 120], [-19.4, 6.9, 60], [-18.8, 5, 100], [-15.6, 5.1, 170], [-14.5, 6.6, 190], [-19.4, 3.2, 90], [-16.2, 7, 150], [-20.1, 4.6, 80], [-17.9, 3, 110]] },
  stairs: { f: 3, at: [[-6.6, -0.8, 90], [-8.4, 1, 80], [-10.8, -1, 90], [-6.9, 0.7, 90], [-12, 0.9, 270], [-8, -1, 95], [-9.4, -0.6, 90], [-10, 0.8, 85], [-13, -0.7, 270]] },
  third: { f: 2, at: [[-1.4, -0.9, 270], [-1.9, 1.1, 280], [1.6, -1.1, 90], [-0.2, 0.2, 270], [2.8, 0.9, 90], [3.2, -0.7, 90], [1.1, 1.1, 0], [0.5, -2.2, 0], [-0.8, -2.3, 0]] },
  stack: { f: 2, at: [[5.5, 1.15, 60], [2.2, 1.15, 40], [0.8, -0.6, 270], [4.5, 1.15, 80], [-0.4, 0.6, 270], [3.5, 1.15, 80], [2.9, -0.4, 80], [1.6, -1, 90], [-1.2, -0.7, 270]] },
  land: { f: 2, at: [[-1.2, -2.2, 0], [1, -2.2, 0], [2.6, 0.6, 90], [-2.3, -2.4, 90], [-3.2, 0.5, 270], [0, -0.4, 90], [-1.2, 0.7, 270], [1.4, 0.6, 90], [-2.4, -0.6, 270]] },
  hall: { f: 1, at: [[0.8, 5.9, 0], [-3.1, 6.6, 20], [3.4, 3, 0], [6, 5.6, 0], [-1.6, 3.2, 0], [8, 3.4, 0], [-3, 4, 0], [4.2, 5.7, 0], [1.6, 3.4, 0]] },
};
// ---- the squad ----
class Squad {
  constructor(S) {
    this.S = S;
    this.q = {};
    for (const id of SQUAD) if (S.mem.alive(id, 'blokk') && !S.m.lost[id]) this.q[id] = { id, i: SQUAD.indexOf(id), state: S.m.hurt[id] ? 'patched' : 'ok' };
    this.fits = 0;
  }
  has(id) {
    const q = this.q[id];
    return !!q && q.state === 'ok';
  }
  get men() {
    return Object.values(this.q).filter((q) => q.a && q.a.alive && q.state !== 'dead');
  }
  get fit() {
    return this.men.filter((q) => q.state === 'ok');
  }
  spot(q) {
    const P = POST[this.post],
      p = P.at[q.i];
    return [p[0], P.f * FH, p[1], (p[2] * Math.PI) / 180];
  }
  // everybody in place from the start
  put(post) {
    const S = this.S,
      h = S.h;
    this.post = post;
    for (const q of Object.values(this.q)) {
      const [x, y, z, a] = this.spot(q),
        w = h.w(x, y, z);
      q.a = S.stage.man(w[0], w[2], { own: 1, yaw: turn(h, a), id: q.id });
      Object.assign(q.a.m, { y: w[1], floor: w[1], name: CREW[q.id].name });
      q.yaw = a;
      this.guard(q);
      this.limp(q);
    }
  }
  limp(q) {
    q.a.slow = q.state !== 'ok' ? 0.62 : q.id === 'berg' && this.S.mem.d.done.daggry ? 0.78 : 1;
  }
  // everybody goes somewhere else, one after the other through way: points in the house
  move(post, way = [], sp = 3.3) {
    this.post = post;
    let k = 0;
    for (const q of this.men.sort((a, b) => (a.a.slow === b.a.slow ? a.i - b.i : b.a.slow - a.a.slow))) {
      const [x, y, z, a] = this.spot(q);
      q.a.stop().wait(k++ * 0.42, 'aim');
      walk(q.a, this.S.h, [...way.map((p) => [p[0] + rr(-0.2, 0.2), p[1], p[2] + rr(-0.15, 0.15)]), [x, y, z]], sp);
      q.yaw = a;
    }
  }
  get still() {
    return this.men.every((q) => !q.a.q.length);
  }
  guard(q) {
    const a = q.a,
      m = a.m,
      S = this.S;
    a.idle = (dt) => {
      if (q.state === 'hurt') return void (m.pose = m.s = 'hurt');
      if (a.T.down > 0) {
        a.T.down -= dt;
        m.pose = m.s = 'kneel';
        return;
      }
      const t = S.fight && !(q.i % 3 === 2 && q.id === 'siv') ? S.fight(q) : null;
      if (t) {
        m.pose = m.s = q.i % 2 ? 'kneel' : 'aim';
        a.fire(t, dt, 1, 0.5);
        return;
      }
      m.tgt = null;
      m.pose = m.s = q.state === 'patched' ? 'kneel' : S.ph === 'listen' && q.i % 2 ? 'kneel' : q.i % 4 === 3 ? 'kneel' : 'aim';
      m.yaw += clamp(wrap(turn(S.h, q.yaw + Math.sin(S.t * 0.5 + q.i * 2) * 0.22) - m.yaw), -3 * dt, 3 * dt);
    };
  }
  // somebody is hit. Sabine gets to him, if it calms down in time
  hit(id) {
    const q = this.q[id],
      S = this.S;
    if (!q || q.state === 'dead') return;
    if (q.state === 'patched') return this.lose(id);
    q.state = 'hurt';
    q.bleed = 34;
    q.a.stop();
    S.note('hit ' + id);
    S.say('db.hit.' + CREW[id].by, { now: 1 });
    S.go(this.help(q), true);
  }
  *help(q) {
    const S = this.S;
    yield 1.5;
    while (q.state === 'hurt') {
      const d = this.q.siv && this.has('siv') && q.id !== 'siv' ? this.q.siv : this.has('vik') && q.id !== 'vik' ? this.q.vik : null;
      if (!d || S.near > 0) {
        if ((q.bleed -= 1) < 0) return this.lose(q.id);
        yield 1;
        continue;
      }
      const m = q.a.m,
        e = d.a.m;
      if (Math.abs(e.y - m.y) < 1 && flat(e, m) < 14) {
        d.a.stop();
        d.a.go(m.x + 0.7, m.z + 0.2, 3.2).face(m.x, m.z).pose('tend', 5);
        yield [() => !d.a.q.length || d.state !== 'ok', 12];
      } else yield 6;
      if (q.state !== 'hurt') return;
      q.state = 'patched';
      S.m.hurt[q.id] = 1;
      this.limp(q);
      S.say(d.id === 'siv' ? 'db.patched.' + CREW[q.id].by : 'db.bandage', { old: 6 });
      this.home(q);
      this.home(d);
      return;
    }
  }
  home(q) {
    if (!q.a.alive || this.S.ph === 'cross') return;
    const p = this.spot(q),
      y = this.S.h.w(0, p[1], 0)[1];
    if (Math.abs(y - q.a.m.y) < 0.5) walk(q.a, this.S.h, [p], 2.4);
  }
  lose(id) {
    const q = this.q[id],
      S = this.S;
    if (!q || q.state === 'dead') return;
    q.state = 'dead';
    S.m.lost[id] = 1;
    if (q.a) q.a.m.alive = false;
    S.note('lost man ' + id);
    S.say('bl.gone.' + CREW[id].by, { gap: 1 });
  }
  // the pilot's own load
  watch() {
    const S = this.S;
    for (const q of Object.values(this.q))
      if (q.a && !q.a.m.alive && q.state !== 'dead') {
        q.state = 'dead';
        S.m.lost[q.id] = 1;
        S.m.own = (S.m.own || 0) + 1;
        S.note('own man ' + q.id);
        if (q.id === 'eik') S.retry('db.tullydown');
        else if (LINES['db.ours.' + CREW[q.id].by]) S.say('db.ours.' + CREW[q.id].by, { now: 1, gap: 2 });
        else S.say('bl.gone.' + CREW[q.id].by, { now: 1, gap: 2 });
      }
  }
}

// ---- how it goes ----
// S.hold is how much they have left before somebody is hit, 1 to 0. S.near is how many are on them now.
function press(S, dt) {
  S.sq.watch();
  const n = (S.near = S.over || S.again || !S.contact ? 0 : S.contact()),
    d = S.G.set.danger === 2 ? 1.35 : S.G.set.danger === 1 ? 1 : 0.65,
    r = n > 0 ? -0.0125 * n * d * (S.sq.fit.length < 5 ? 1.15 : 1) / (1 + S.tries * 0.3) : 0.03;
  const old = S.hold;
  S.hold = clamp(S.hold + r * dt, 0, 1);
  S.trend = clamp((S.trend || 0) + (clamp(r * 26, -1, 0.5) - (S.trend || 0)) * Math.min(1, dt * 1.5), -1, 1);
  if (old > 0.3 && S.hold <= 0.3) S.say(S.ph === 'cross' ? 'bl.shot' : 'bl.close', { old: 3 });
  if (S.hold > 0) return;
  // somebody pays for it
  const l = S.sq.men.filter((q) => q.id !== 'eik' && q.state !== 'hurt' && !(q.id === 'siv' && S.sq.fit.length > 4));
  S.backs++;
  S.note('fall back');
  if (S.backs >= 3 || S.sq.men.length < 4 || !l.length) return S.retry(S.ph === 'cross' ? 'bl.yardlost' : 'bl.lose');
  S.hold = 0.6;
  S.sq.hit(pick(l).id);
  if (S.backs === 2 && S.ph !== 'cross') S.say('bl.back1', { old: 5 });
  S.onBack && S.onBack();
}
const NEAR = { door: 'At the door', stairs: 'On the stairs', listen: 'Behind the wall', noise: 'Next room', gun: 'Pinned on the stairs', open: 'Above and below', cross: 'In the open' };

// ---- them ----
function foe(S, x, f, z, yaw = 0, o = {}) {
  const w = S.h.w(x, f * FH, z),
    a = S.stage.man(w[0], w[2], { yaw: turn(S.h, (yaw * Math.PI) / 180) });
  Object.assign(a.m, { y: w[1], floor: w[1] });
  a.f = f;
  a.look = yaw;
  Object.assign(a, o);
  S.foes.push(a);
  if (!o.idle) sentry(S, a);
  return a;
}
// Where the drone was a moment ago. That is what they have heard, and where they turn.
function heard(S, sec = 0.9) {
  const l = S.trail;
  for (let i = l.length - 1; i >= 0; i--) if (S.t - l[i][3] > sec) return l[i];
  return null;
}
// Looks where he was told to, until he hears it. Then he turns, not faster than a man with a rifle turns in a room, and fires when
// he has it in front of him. at(): somebody he would rather shoot at.
function sentry(S, a, o = {}) {
  const m = a.m,
    G = S.G;
  let see = false,
    t = R() * 0.2,
    ear = 0;
  a.idle = (dt, drone) => {
    if (a.T.down > 0) {
      a.T.down -= dt;
      m.pose = m.s = 'kneel';
      return;
    }
    const d = drone.active ? Math.hypot(drone.p[0] - m.x, drone.p[1] - m.y - 1.4, drone.p[2] - m.z) : 999;
    if ((t -= dt) < 0) {
      t = 0.12;
      see = d < (o.reach || 34) && G.threats.clear(m.x, m.y + 1.5, m.z);
    }
    const e = d < (see ? 30 : o.ear ?? 13) ? heard(S, a.lag ?? 0.9) : null;
    ear = e ? 1.6 : ear - dt;
    a.hears = ear > 0;
    if (e) a.last = Math.atan2(e[0] - m.x, e[2] - m.z);
    if (ear > 0 && !(o.stubborn && R() < o.stubborn)) {
      m.yaw += clamp(wrap(a.last - m.yaw), -(a.spin ?? 2.7) * dt, (a.spin ?? 2.7) * dt);
      m.pose = m.s = 'aim';
      m.tgt = null;
      const to = Math.atan2(drone.p[0] - m.x, drone.p[2] - m.z);
      if (see && Math.abs(wrap(to - m.yaw)) < 0.5) m.burst += G.threats.engage(m, 'rifle', m.x + Math.sin(m.yaw) * 0.7, m.y + 1.45, m.z + Math.cos(m.yaw) * 0.7, true, dt) || 0;
      return;
    }
    const q = a.at && a.at();
    if (q) {
      m.pose = m.s = 'aim';
      a.fire(q, dt, 0, a.wide ?? 0.7);
      return;
    }
    m.tgt = null;
    m.pose = m.s = a.rest;
    m.yaw += clamp(wrap(turn(S.h, (a.look * Math.PI) / 180 + Math.sin(S.t * 0.7 + m.ph * 9) * 0.35) - m.yaw), -1.8 * dt, 1.8 * dt);
  };
  return a;
}
// a torch on his rifle. You see where he looks before you see him
function torches(S) {
  const g = S.sky.glow;
  for (const a of S.foes) {
    if (!a.torch || !a.alive) continue;
    const m = a.m,
      s = Math.sin(m.A ? m.A.yaw : m.yaw),
      c = Math.cos(m.A ? m.A.yaw : m.yaw);
    g.add(m.x + s * 0.75, m.y + 1.42, m.z + c * 0.75, 0.3, [2.6, 2.5, 2.1], 0.3);
    for (let i = 1; i < 5; i++) g.add(m.x + s * (0.7 + i * 0.9), m.y + 1.42 - i * 0.1, m.z + c * (0.7 + i * 0.9), 0.3 + i * 0.22, [0.15 / i, 0.145 / i, 0.12 / i], 0.3);
  }
}
const squadNear = (S) => (a) => () => {
  const l = S.sq.men;
  return l.length ? l[(a.m.ph * l.length) | 0].a.m : null;
};
const at = (S, x, f, z) => S.h.w(x, f * FH, z);
const mark = (S, l, label) => () => {
  const n = l.filter((a) => a.alive);
  if (!n.length) return null;
  const q = S.G.q.p,
    a = n.sort((a, b) => flat(a.m, q) + Math.abs(a.m.y - q[1]) - flat(b.m, q) - Math.abs(b.m.y - q[1]))[0];
  return { u: a.m, label };
};
const spot = (S, x, y, z, label, o) => {
  const w = S.h.w(x, y, z);
  return { x: w[0], y: w[1], z: w[2], label, ...o };
};
// where the next drone comes from: x, z and height in the frame of the house, and the point it looks at
const from = (S, x, z, h, tx, tz, v = 13) => {
  const a = S.h.w(x, 0, z),
    b = S.h.w(tx, 0, tz);
  return { x: a[0], z: a[2], yaw: Math.atan2(a[0] - b[0], a[2] - b[2]), v, h };
};
// lines that Tully says when Joss cannot
const ear = (S, k) => (S.sq.has('lo') ? 'bl.' + k : LINES[`bl.${k}.t`] ? `bl.${k}.t` : null);
const sayEar = (S, k, o) => ear(S, k) && S.say(ear(S, k), o);

// ---- the cupboard in front of the door ----
function cupboard(S) {
  const h = S.h,
    x = -15.2,
    y = 3 * FH,
    w = h.w(x, y, 2.15),
    g = new Geo().at(0, 0, 0),
    q = { parts: [], n: 0 };
  // shut as long as they hold it
  q.col = S.stage.solid(...h.w(x, y, 1.68), 1.6, 2.5, 0.2, h.yaw);
  const part = (px, py, pz, a, b, c, col) => {
    const m = S.stage.mesh(new Geo().at(0, 0, 0).box(0, 0, 0, a, b, c, col), [...h.w(x + px, y + py, 1.66 + pz), h.yaw]);
    q.parts.push(m);
    return m;
  };
  for (let i = 0; i < 4; i++) part((i - 1.5) * 0.37, 1.24, 0, 0.35, 2.46, 0.06, i % 2 ? '#8a7a5e' : '#94836a');
  for (let i = 0; i < 3; i++) part(0, 0.42 + i * 0.7, 0.5, 1.5, 0.66, 0.5, ['#6b5138', '#73583d', '#7a5f42'][i]);
  q.break = () => {
    const m = q.parts[q.n++];
    if (!m) return;
    m.visible = false;
    for (let i = 0; i < 10; i++) S.fx.emit(m.position.x, m.position.y, m.position.z, rr(-2.5, 2.5), rr(0, 2.5), rr(-2.5, 2.5), rr(0.04, 0.12), 0.05, rr(0.5, 1.1), [0.4, 0.3, 0.2], [0.35, 0.27, 0.18], 1, { g: 9, drag: 0.5, wind: 0 });
    puff(S.stage, h, x, y + 1.3, 1.2, 0.25);
    S.snd.snap(...w);
  };
  void g;
  return q;
}

// ---- the tank ----
const TANK = [[46, 25.5], [30, 26], [21, 26.5], [15, 27]];
function tank(S, i = 0) {
  const h = S.h,
    P = TANK.slice(i).map(([x, z]) => {
      const w = h.w(x, 0, z);
      return [w[0], w[2]];
    }),
    v = S.U.vehicle('tank', P[0][0], P[0][1], 0);
  v.d = { ...v.d, range: 46, steep: 0.62, rate: 0.62 };
  v.keep = 1;
  const D = S.stage.drive(v, P, { sp: 0, want: 0, acc: 1.2, dec: 3, bounce: 0.5 });
  // steel all round the turret and thick in front. The engine is what gives
  const dmg = v.damage;
  v.damage = (n, p) => {
    const dx = p[0] - v.x,
      dz = p[2] - v.z,
      l = dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw),
      rear = l < -2.1;
    v.was = rear ? 'rear' : l > 2.4 || p[1] > v.y + 2.1 ? 'cage' : 'side';
    if (n > 25 && v.alive) S.tankHit = v.was;
    return dmg.call(v, n * (rear ? 1.1 : v.was === 'side' ? 0.8 : 0.3), p);
  };
  // when it does not look at the drone it looks for the squad
  const up = v.update;
  v.update = (dt, drone) => {
    const r = v.tur.rotation.y;
    up.call(v, dt, drone);
    if (!v.alive) return;
    const near = drone.active && Math.hypot(drone.p[0] - v.x, drone.p[1] - v.y - 2, drone.p[2] - v.z) < v.d.range * S.U.hear;
    v.eyes = near && v.los !== false ? 'you' : 'us';
    if (v.eyes === 'you' || S.ph !== 'cross') return;
    v.tur.rotation.y = r;
    const c = S.center();
    if (!c) return;
    const a = wrap(Math.atan2(c[0] - v.x, c[2] - v.z) - v.yaw - r);
    v.tur.rotation.y += clamp(a, -0.75 * dt, 0.75 * dt);
    v.off = Math.abs(a);
  };
  S.tank = v;
  return { v, D };
}
function boom(S, v, x, y, z, k) {
  const b = v.yaw + v.tur.rotation.y,
    X = v.x + Math.sin(b) * 6,
    Z = v.z + Math.cos(b) * 6,
    Y = v.y + 2;
  S.stage.flash(X, Y, Z, 3);
  S.snd.cannon(X, Y, Z);
  for (let i = 0; i < 8; i++) S.G.fx.emit(X, Y, Z, Math.sin(b) * rr(1, 8), rr(0, 1), Math.cos(b) * rr(1, 8), 0.8, rr(2.2, 4), rr(0.8, 1.8), [0.42, 0.39, 0.35], [0.42, 0.39, 0.35], 0.4, { drag: 3 });
  S.stage.dust(v.x, v.z, 6, 0.8);
  S.G.fx.blast(x, y, z, k);
}

// ---- the beats ----
export const BLOCK9 = {
  id: 'blokk',
  name: 'Block 9',
  line: 'The squad is stuck on the fourth floor.',
  brief: "Morning, day thirteen. Tully's squad went into Tarn in the night for the man with the map, and never came out. They are on the fourth floor of an apartment block, behind a cupboard. The rest of the building belongs to the others. You go through the rooms ahead of them, floor by floor, and get them down.",
  base: { x: -330, z: 1060, yaw: 0 },
  range: 40,
  hit: 0.8,
  grain: 0.5,
  start: () => ({ lost: {}, hurt: {}, own: 0, tank: 0 }),
  build(S, id) {
    const G = S.G,
      m = S.m;
    m.lost ||= {};
    m.hurt ||= {};
    G.base = this.base;
    S.fx = G.fx;
    S.sky.start(DAY, LIGHT);
    S.snd.ambience({ birds: 0.25, wind: 0.5, muffle: 0.2 });
    S.houses = house(G.world);
    const open = ['open', 'cross', 'cellar'].includes(id);
    S.h = open ? S.houses.torn : S.houses.shut;
    S.down = raise(S.stage, S.h);
    yard(S.stage, S.h);
    const w = S.h.w(0, 0, 0);
    if (!G.world.block9) {
      G.world.block9 = 1;
      G.world.clearing(w[0], w[2], 24);
    }
    S.foes = [];
    S.trail = [];
    S.hold = 1;
    S.trend = 0;
    S.near = 0;
    S.backs = 0;
    S.ph = '';
    S.contact = S.fight = S.onBack = S.tank = S.tankHit = null;
    S.center = () => null;
    S.sq = new Squad(S);
    S.go(wear(S), true);
  },
  tick(S, dt) {
    const G = S.G;
    if (!G.q.dead && !G.ops.launch.hold) {
      S.trail.push([...G.q.p, S.t]);
      if (S.trail.length > 200) S.trail.shift();
    } else if (G.q.dead) S.trail.length = 0;
    press(S, dt);
    torches(S);
    // the lamp over the cellar door
    const l = S.h.w(LAMP[0], LAMP[1] - 0.15, LAMP[2] - 0.95);
    S.sky.glow.add(l[0], l[1] + (S.h.gy(LAMP[0], LAMP[2]) || 0), l[2], S.ph === 'cross' ? 0.9 : 0.5, [0.5, 1.1, 3.2], 0.2);
  },
  // what can be lost, for stake.js
  stake(S) {
    if (!S.sq || !S.ph || S.ph === 'end') return null;
    return { name: 'The squad', hold: S.hold, trend: S.trend, near: S.near > 0 ? NEAR[S.ph] || '' : '', left: null };
  },
  beats: [
    {
      id: 'fourth',
      name: 'the fourth floor',
      cp: true,
      drones: 8,
      set: (S) => S.sq.put('fourth'),
      *run(S) {
        const h = S.h;
        S.ph = 'door';
        S.place('Block 9', 'Day thirteen, 07:20. Tarn.');
        S.snd.music('pulse');
        S.launch = () => from(S, -9, 58, 15, -7.5, 8);
        S.shut = cupboard(S);
        const door = { x: at(S, -15.2, 3, 1.9)[0], y: at(S, 0, 3, 0)[1], z: at(S, -15.2, 3, 1.9)[2] },
          aim = () => door;
        const a = [foe(S, -11.4, 3, 0.7, 270, { at: aim }), foe(S, -12.2, 3, -1, 280, { at: aim }), foe(S, -10.4, 3, -0.4, 275, { at: aim })],
          w = foe(S, 1.6, 3, 5.6, 0); // the one at the window in the next room
        w.look = 10;
        a[1].slow = 1;
        S.fight = (q) => (a.some((e) => e.alive) && (q.i === 0 || q.i === 3 || q.i === 8) ? a.find((e) => e.alive).m : null);
        S.contact = () => alive(S).filter((e) => e.close || a.includes(e)).length;
        S.mark(mark(S, a, 'At their door'), spot(S, -15.2, 3 * FH + 1.6, 8.3, 'Ours', { side: 1, own: 1 }));
        S.goal('Get them away from the door');
        S.say('bl.blue');
        S.say('bl.beside');
        S.go(
          (function* () {
            // the cupboard goes to pieces as they lose it
            while (S.ph === 'door') {
              if (S.near > 0 && S.shut.n < (1 - S.hold) * 9) S.shut.break();
              yield 0.4;
            }
          })(),
        );
        yield 2.2;
        // the first grenade blows out a window: that is where it is
        const g = at(S, 4, 3, 7.6);
        S.G.fx.blast(g[0], g[1] + 1.5, g[2], 0.6);
        S.say('bl.door');
        if (S.sq.has('myr')) S.go((function* () { yield [() => S.shut.n > 2, 40]; if (S.shut.n > 2) S.say('bl.cupboard', { old: 6 }); })());
        yield () => !a.some((e) => e.alive);
        // more of them, from the other end
        const b = [];
        for (let i = 0; i < few(S, 3); i++) {
          const e = foe(S, 9 + i * 1.6, 3, i % 2 ? 0.8 : -0.7, 270, {});
          b.push(e);
          e.at = null;
          walk(e, h, [[1, 3 * FH, i % 2 ? 0.8 : -0.8]], 2.6, 'sneak');
          walk(e, h, [[-5.6 - i * 1.3, 3 * FH, i % 2 ? 0.7 : -0.7]], 3);
          e.then(() => ((e.close = 1), (e.at = aim)));
        }
        S.mark(mark(S, b, 'In the corridor'), spot(S, -15.2, 3 * FH + 1.6, 8.3, 'Ours', { side: 1, own: 1 }));
        S.fight = (q) => (q.i === 0 || q.i === 3 ? (b.find((e) => e.alive && e.close) || {}).m : null);
        S.say('bl.more', { now: 1 });
        yield () => !b.some((e) => e.alive);
        S.contact = null;
        S.fight = null;
        S.marks = [];
        S.goal('');
        S.say('bl.clear', { now: 1 });
        while (S.shut.n < S.shut.parts.length) S.shut.break();
        S.stage.drop(S.shut.col);
        S.sq.move('stairs', [[-15.2, 3 * FH, 2.6], [-15.2, 3 * FH, 0.4]], 3.8);
        yield 2.4;
      },
    },
    {
      id: 'stairs',
      name: 'the stairwell',
      cp: true,
      drones: 8,
      set: (S) => S.sq.put('stairs'),
      *run(S) {
        S.ph = 'stairs';
        S.snd.music('tense');
        S.launch = () => from(S, 0, -56, 12, 0, -8);
        const l = [];
        S.goal('Stop them on the stairs');
        S.contact = () => alive(S).reduce((n, a) => n + (a.top ? 2.2 : a.m.floor > at(S, 0, 2, 0)[1] ? 1 : 0.35), 0);
        S.fight = (q) => (q.i % 3 ? null : (l.find((a) => a.alive && a.m.floor > at(S, 0, 2, 0)[1] + 1) || {}).m);
        for (let i = 0; i < few(S, 5); i++) {
          const a = foe(S, 2.4 - i * 0.5, 0, -1.2 + (i % 2) * 1.4, 0);
          l.push(a);
          a.stop().wait(i * 1.1);
          for (const f of [0, 1, 2]) {
            walk(a, S.h, UP(f).map((p) => [p[0] + (i % 2 ? 0.35 : -0.35), p[1], p[2]]), 2.05);
            if (f < 2) a.wait(rr(1.2, 2.4), 'aim');
          }
          a.then(() => ((a.top = 1), (a.at = squadNear(S)(a)), (a.look = 270)));
        }
        S.mark(mark(S, l, 'On the stairs'));
        sayEar(S, 'boots', { now: 1 });
        S.say('bl.back');
        S.go((function* () { yield 9; if (l.filter((a) => a.alive).length > 2) S.say('bl.shaft', { old: 5 }); })());
        // they stop on the stairs and look out when they hear it
        S.go(
          (function* () {
            while (l.some((a) => a.alive)) {
              for (const a of l) {
                const q = S.G.q;
                if (!a.alive || q.dead || a.top || Math.hypot(a.m.x - q.p[0], a.m.y - q.p[1], a.m.z - q.p[2]) > 16) continue;
                if (R() < 0.3) {
                  const rest = a.q.slice(),
                    end = S.t + rr(0.9, 1.8);
                  a.stop();
                  a.add((dt, dr) => (a.idle(dt, dr), S.t > end));
                  a.q.push(...rest);
                }
              }
              yield 1.1;
            }
          })(),
        );
        yield () => !l.some((a) => a.alive);
        S.contact = S.fight = null;
        S.marks = [];
        S.goal('');
        S.say('bl.down', { now: 1 });
        S.sq.move('third', DOWN(3), 3);
        yield 3.4;
      },
    },
    {
      id: 'third',
      name: 'the third floor',
      cp: true,
      drones: 8,
      set: (S) => S.sq.put('third'),
      *run(S) {
        const f = 2;
        S.ph = 'listen';
        S.snd.music('low');
        S.launch = () => (S.ph === 'noise' ? from(S, 9, 58, 11, 8.7, 8) : S.G.sent % 2 ? from(S, -10, 58, 11, -9.6, 8) : from(S, -66, 0.5, 8.6, -20, 0));
        const l = [];
        for (const [x, z, y] of [[-7.4, 4.4, 200], [-9.6, 3.2, 330], [-11.6, 5, 20]]) l.push(foe(S, x, f, z, y, { torch: 1, lag: 1.0, spin: 2.2 }));
        if (S.mem.d.facts.tarn === 1) l.push(foe(S, -8.6, f, 6.6, 0, { torch: 1 }));
        S.say('bl.due', { gap: 0.8 });
        S.say('bl.late', { gap: 1.1 });
        S.say('bl.known', { gap: 1.9 });
        S.say('bl.since', { gap: 1.3 });
        yield [() => S.said() || l.some((a) => !a.alive), 22];
        const at0 = S.G.q.p;
        sayEar(S, 'quiet', { now: 1, gap: 0.8 });
        S.snd.creak(...at(S, -7, f, 3), 0.8);
        S.contact = () => 0.55 * l.filter((a) => a.alive).length;
        S.mark(mark(S, l, 'Behind the wall'));
        S.goal('Come in where they are not looking');
        S.go(
          (function* () {
            let was = 0,
              n = 0;
            while (l.some((a) => a.alive) && n < 3) {
              const k = l.some((a) => a.alive && a.hears) ? 1 : 0;
              if (k !== was && !S.G.q.dead && S.talk <= 0) {
                if (k ? S.say(ear(S, 'heard'), { old: 1.5 }) : S.sq.has('lo') && S.say('bl.other', { old: 1.2 })) n++;
                was = k;
                yield 3;
              }
              yield 0.3;
            }
          })(),
        );
        void at0;
        yield () => !l.some((a) => a.alive);
        // ---- the room across: together ----
        S.contact = null;
        S.marks = [];
        S.goal('');
        S.say('bl.good', { now: 1 });
        S.sq.move('stack', [], 2.2);
        S.ph = 'noise';
        const e = [];
        for (const [x, z, y] of [[6.2, 5.2, 180], [8.6, 4, 200], [11, 5.6, 210]]) e.push(foe(S, x, f, z, y, { torch: 1, lag: 0.7, spin: 2.6 }));
        yield 2.5;
        if (e.some((a) => a.alive)) S.say('bl.keep');
        S.goal('Hang outside their window. Be heard');
        S.mark(spot(S, 8.7, f * FH + 1.8, 9.5, 'Their window'));
        S.contact = () => 0.45 * e.filter((a) => a.alive).length;
        let n = 0,
          told = 0;
        const c = at(S, 8.7, f, 7.5);
        S.turned = 0;
        yield () => {
          const q = S.G.q;
          if (!e.some((a) => a.alive)) return true;
          if (q.dead) return false;
          const d = Math.hypot(q.p[0] - c[0], q.p[1] - c[1] - 1.5, q.p[2] - c[2]),
            on = e.filter((a) => a.alive && Math.cos(a.m.yaw - S.h.yaw) > 0.3).length;
          if (d < 17 && on * 2 >= e.filter((a) => a.alive).length) n += 1 / 60;
          else n = Math.max(0, n - 0.3 / 60);
          S.turned = n;
          if (n > 0.7 && !told) (told = 1), S.say('bl.turned', { now: 1 });
          return n > 2.7;
        };
        S.marks = [];
        if (e.some((a) => a.alive)) {
          S.note('together');
          S.m.together = 1;
          S.say('bl.now', { now: 1 });
          S.contact = null;
          yield 0.35;
          // through the door, and it is over in a second and a half
          const go = S.sq.fit.filter((q) => ['eik', 'myr', 'rim', 'tinde', 'vik'].includes(q.id)).slice(0, 3);
          go.forEach((q, i) => {
            q.a.stop();
            walk(q.a, S.h, [[6.6, f * FH, 1.2], [6.4 + i * 0.9, f * FH, 2.6 + (i % 2) * 0.5]], 5);
          });
          S.fight = () => (e.find((a) => a.alive) || {}).m;
          yield 0.7;
          for (const a of e.filter((a) => a.alive)) {
            yield 0.38;
            const s = go[0] ? go[0].a.m : S.sq.men[0].a.m;
            for (let i = 0; i < 3; i++) S.stage.shot(s.x, s.y + 1.4, s.z, a.m.x + rr(-0.3, 0.3), a.m.y + rr(0.8, 1.4), a.m.z + rr(-0.3, 0.3), 1);
            S.stage.flash(s.x, s.y + 1.4, s.z, 0.5);
            a.m.alive = false;
            a.m.by = 'own';
            S.note('ours');
          }
          S.fight = null;
          yield 0.5;
          S.say('bl.together');
        } else S.say('bl.alone', { now: 1 });
        S.goal('');
        S.contact = null;
        yield 1.4;
        S.sq.move('land', [[4.6, f * FH, 0.3], [3, f * FH, 0]], 2.8);
        yield S.said;
        yield 0.6;
      },
    },
    {
      id: 'gun',
      name: 'the gun',
      cp: true,
      drones: 8,
      set: (S) => S.sq.put('land'),
      *run(S) {
        const f = 1,
          h = S.h;
        S.ph = 'gun';
        S.snd.music('pulse');
        S.launch = () => (S.G.sent % 3 === 2 ? from(S, 66, 0.5, 5.4, 20, 0) : from(S, 17, 58, 8.5, 15.4, 8));
        // sandbags across the corridor, and the gun behind them
        const g = new Geo().at(0, 0, 0);
        for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) g.box((i - 1.5) * 0.52 + (r % 2) * 0.12, 0.15 + r * 0.26, 0, 0.5, 0.25, 0.34, ['#8a7d5e', '#7d7152', '#93866a'][(i + r) % 3]);
        S.stage.mesh(g, [...at(S, 15.4, f, 0), h.yaw + Math.PI / 2]);
        S.stage.solid(...at(S, 15.4, f, 0), 2.1, 0.85, 0.4, h.yaw + Math.PI / 2);
        const n = foe(S, 16.6, f, 0, 270, { lag: 1.5, spin: 1.5 }),
          k = [n, foe(S, 18.4, f, 0.9, 80, { lag: 1.3 })];
        n.idle = null;
        const own = sentryGun(S, n);
        n.idle = own;
        S.contact = () => (n.alive ? 1.7 : 0.6 * alive(S).length);
        S.mark(mark(S, [n], 'Machine gun'));
        S.goal('Take the gun from behind');
        S.say('bl.gun', { now: 1 });
        yield 1.4;
        S.say('bl.gable');
        if (S.sq.has('myr')) S.say('bl.cross', { old: 9 });
        if (S.sq.has('rim') && S.sq.has('tinde')) S.go((function* () { yield 9; if (n.alive && S.said()) S.say('bl.debt', { gap: 0.2 }), S.say('bl.debt2'); })());
        S.go((function* () { yield 17; if (n.alive) S.say('bl.gable2', { old: 5 }); })());
        yield () => !n.alive;
        S.mark(mark(S, k, ''));
        S.contact = null;
        S.goal('');
        S.say('bl.across', { now: 1 });
        S.sq.move('hall', [...DOWN(2), [2.1, f * FH, 0.2], [2.1, f * FH, 2.6]], 3.5);
        yield 5.5;
        S.marks = [];
      },
    },
    {
      id: 'wall',
      name: 'the yard',
      cp: true,
      drones: 8,
      set: (S) => S.sq.put('hall'),
      *run(S) {
        S.ph = 'wall';
        S.snd.music('hush');
        S.launch = () => from(S, 4, 54, 10, 3, 8, 11);
        const T = tank(S);
        T.v.off = 0;
        sayEar(S, 'heavy', { now: 1 });
        S.say('bl.look');
        S.goal('Look in the yard');
        S.mark(spot(S, 6, 3.5, 21, 'The yard'));
        T.D.want = 7;
        for (let i = 0; i < 4; i++) S.snd.clank(...at(S, 30, 0, 24), 0.7);
        // when the pilot hangs in front of the house and sees it
        const see = () => {
          const q = S.G.q;
          if (q.dead) return false;
          const c = S.h.w(3, 6, 8),
            d = Math.hypot(c[0] - q.p[0], c[1] - q.p[1], c[2] - q.p[2]),
            v = q.rotate(0, 0, -1, []),
            k = ((c[0] - q.p[0]) * v[0] + (c[2] - q.p[2]) * v[2]) / d;
          return d > 13 && d < 48 && k > 0.55 && T.D.at > 14;
        };
        yield [see, 13];
        S.say('bl.tank', { now: 1 });
        const w = S.h.w(3, 6, 8),
          v = T.v,
          want = Math.atan2(w[0] - v.x, w[2] - v.z);
        S.stage.moves.push((dt) => ((v.tur.rotation.y += clamp(wrap(want - v.yaw - v.tur.rotation.y), -1.4 * dt, 1.4 * dt)), !!S.fell || !v.alive));
        yield 1.5;
        S.say('bl.away', { now: 1 });
        for (const q of S.sq.men) walk(q.a.stop(), S.h, [[S.sq.spot(q)[0], FH, Math.min(3.6, S.sq.spot(q)[2])]], 4.5);
        yield 1.1;
        yield [see, 7];
        yield* collapse(S, T.v);
      },
    },
    {
      id: 'open',
      name: 'the open house',
      cp: true,
      drones: 8,
      set: (S) => {
        S.sq.put('hall');
        tank(S, 1);
      },
      *run(S) {
        S.ph = 'open';
        S.snd.music('rise');
        S.launch = () => from(S, 4, 54, 9, 3, 8, 12);
        if (!S.tank) tank(S, 1);
        const up = [],
          dn = [];
        if (!S.held9) {
          for (const [x, z, y] of [[-2.4, 4.6, 0], [3.2, 3.2, 10], [8.4, 4.2, 350]]) up.push(foe(S, x, 2, z, y, { lag: 0.8 }));
          for (const [x, z, y] of [[-3, 3.6, 0], [1.6, 3, 0], [6.6, 3.4, 340], [9.6, 2.6, 300]].slice(0, few(S, 4))) dn.push(foe(S, x, 0, z, y, { lag: 0.8 }));
        } else for (const a of alive(S)) (a.f === 2 ? up : dn).push(a);
        S.held9 = null;
        sayEar(S, 'above', { now: 1 });
        S.say('bl.stairs');
        S.goal('Clear the floor above and the floor below');
        S.mark(mark(S, up, 'Above them'), () => {
          const m = mark(S, dn, 'Below them')();
          return m && { ...m, side: 1 };
        });
        yield 1.2;
        // they collect themselves, and then they start
        for (const a of [...up, ...dn]) (a.at = squadNear(S)(a)), (a.wide = 1.6);
        S.contact = () => 0.62 * up.concat(dn).filter((a) => a.alive).length;
        S.fight = (q) => (q.i % 2 ? null : (alive(S)[(q.i >> 1) % Math.max(1, alive(S).length)] || {}).m);
        yield () => !up.concat(dn).some((a) => a.alive);
        S.contact = S.fight = null;
        S.marks = [];
        S.goal('');
        S.say('bl.climb', { now: 1 });
        yard2(S);
        yield 4.2;
      },
    },
    {
      id: 'cross',
      name: 'the crossing',
      cp: true,
      drones: 9,
      set: (S) => {
        S.sq.put('hall');
        tank(S, 1);
        yard2(S, true);
      },
      *run(S) {
        yield* crossing(S);
      },
    },
    {
      id: 'cellar',
      name: 'the cellar',
      *run(S) {
        const h = S.h;
        S.ph = 'end';
        S.contact = null;
        S.wait = true;
        S.goal('');
        S.marks = [];
        S.snd.music('dawn');
        const p = (x, y, z) => h.w(x, y, z),
          a = p(-24, 9, 34),
          b = p(-19, 14, 40);
        yield [() => S.G.q.dead, 0.1];
        S.shot({ len: 34, min: 4, fov: 0.62, from: (t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, t / 34)), to: (t) => p(1 - t * 0.12, 5 + t * 0.05, 12) });
        S.say('bl.count', { gap: 0.8 });
        for (const id of SQUAD) {
          if (id === 'eik' || !S.mem.alive(id, 'blokk')) continue;
          const q = S.sq.q[id];
          if (q && q.state !== 'dead' && !S.m.lost[id]) S.say(id === 'berg' ? 'db.present.kemp' : 'db.present.' + CREW[id].by, { gap: 0.25, stay: 0.8 });
          else {
            S.say('db.name.' + CREW[id].by, { gap: 1.9, stay: 0.9 });
          }
        }
        yield S.said;
        yield 0.9;
        S.say('bl.should', { gap: 1.5 });
        S.say('bl.yes', { gap: 1.1 });
        S.say('bl.column', { gap: 0.6 });
        S.say('bl.lateby', { gap: 0.9 });
        S.say('bl.eat', { gap: 1 });
        yield S.said;
        yield 1.2;
      },
    },
  ],
  finish(S, D) {
    for (const id in D.lost) if (D.lost[id] === 'blokk') delete D.lost[id];
    for (const id in S.m.lost) D.lost[id] = 'blokk';
    D.facts.tank = S.m.tank ? 1 : 0;
    D.facts.block9 = S.sq ? S.sq.men.length : 0;
  },
  report(S) {
    const n = Object.keys(S.m.lost).length,
      k = S.sq.men.length;
    return {
      text: n ? `The front of the block is lying in the yard. ${k === 1 ? 'One' : word(k)[0].toUpperCase() + word(k).slice(1)} of them made it to the cellar.` : 'The front of the block is lying in the yard, and all of them are in the cellar on the other side.',
      top: [
        ...Object.keys(S.m.lost).map((id) => [CREW[id].name + ' did not make it across', 1]),
        S.m.tank ? ['The tank is burning in the yard'] : ['The tank is still out there', 1],
        ...(S.m.together ? [['The squad took a room on your noise']] : []),
      ],
    };
  },
  // what a decent run would have given
  skip(S) {
    S.m.lost ||= {};
    S.m.hurt ||= {};
  },
};

// The one with the machine gun. Fires down the corridor, until he hears something behind him.
function sentryGun(S, a) {
  const m = a.m,
    G = S.G,
    base = turn(S.h, -Math.PI / 2);
  let see = false,
    t = 0,
    ear = 0,
    b = 0,
    n = 0;
  return (dt, drone) => {
    const d = drone.active ? Math.hypot(drone.p[0] - m.x, drone.p[1] - m.y - 1.2, drone.p[2] - m.z) : 999;
    if ((t -= dt) < 0) {
      t = 0.12;
      see = d < 45 && G.threats.clear(m.x, m.y + 1.2, m.z);
    }
    const e = d < 11 || (see && d < 40) ? heard(S, a.lag) : null;
    ear = e ? 1.4 : ear - dt;
    if (e) a.last = Math.atan2(e[0] - m.x, e[2] - m.z);
    const to = ear > 0 ? a.last : base,
      s = Math.sin(m.yaw),
      c = Math.cos(m.yaw);
    m.yaw += clamp(wrap(to - m.yaw), -a.spin * dt, a.spin * dt);
    m.pose = m.s = 'kneel';
    const x = m.x + s * 1.1,
      z = m.z + c * 1.1,
      y = m.y + 1.15;
    if (see && drone.active && Math.abs(wrap(Math.atan2(drone.p[0] - m.x, drone.p[2] - m.z) - m.yaw)) < 0.4) {
      m.burst += G.threats.engage(m, 'mg', x, y, z, true, dt) || 0;
      return;
    }
    if (ear > 0 || Math.abs(wrap(base - m.yaw)) > 0.3) return;
    if ((b -= dt) > 0) return;
    b = ++n % 15 ? 0.085 : rr(0.7, 1.4);
    const q = at(S, rr(-6, -20), 1, rr(-1.4, 1.4));
    S.stage.shot(x, y, z, q[0], q[1] + rr(0.3, 2.4), q[2], 0);
    S.stage.flash(x, y, z, 0.6);
    m.burst++;
    // plaster off the walls where they have to cross
    if (n % 3 === 0) {
      const p = [rr(-9, 6), FH + rr(0.4, 2.4), rr(0, 1) < 0.5 ? -1.5 : 1.5];
      puff(S.stage, S.h, ...p, 0.16);
    }
  };
}
// splinters and dust in the corridor as long as somebody shoots
function* wear(S) {
  for (;;) {
    if (S.near > 0 && S.ph === 'door') puff(S.stage, S.h, rr(-16, -14), 3 * FH + rr(0.6, 2.4), 1.2, 0.14);
    yield rr(0.15, 0.5);
  }
}

// ---- the wall ----
function* collapse(S, v) {
  const h = S.h;
  S.hold = 1;
  S.say('bl.away', { now: 1 });
  S.q.length = 0;
  S.note('wall');
  S.hush = true;
  const c = h.w(3, 5.6, 8.2);
  boom(S, v, c[0], c[1], c[2], 2.6);
  for (const p of [[-5, 3.4], [9, 8], [2, 11]]) S.G.fx.blast(...h.w(p[0], p[1], 8.4), 1.1);
  yield 0.12;
  // from here it is another house
  S.down();
  S.h = S.houses.torn;
  S.down = raise(S.stage, S.h);
  S.fell = true;
  fall(S.stage, S.h, { land: (c) => R() < 0.3 && S.snd.thunk(...S.h.w(c.x, c.y, c.z)) });
  for (let i = 0; i < 26; i++) puff(S.stage, S.h, rr(-10, 15), rr(0, 13), rr(7, 9.5), 1.1);
  // those who stand on the floors above and below
  for (const [x, z, y] of [[-2.4, 4.6, 0], [3.2, 3.2, 10], [8.4, 4.2, 350]]) foe(S, x, 2, z, y, { lag: 0.8 });
  for (const [x, z, y] of [[-3, 3.6, 0], [1.6, 3, 0], [6.6, 3.4, 340], [9.6, 2.6, 300]].slice(0, few(S, 4))) foe(S, x, 0, z, y, { lag: 0.8 });
  S.held9 = 1;
  // everybody stands still and looks out
  for (const a of S.foes) a.stop().pose('kneel', 0.9).pose('idle', 5.2);
  for (const q of S.sq.men) {
    q.a.stop();
    q.a.pose('prone', rr(1, 1.7)).then((a) => (a.m.yaw = turn(S.h, 0)));
    q.a.pose('kneel', rr(0.6, 1.2)).pose(q.i % 3 ? 'idle' : 'kneel', 2.6);
  }
  S.G.threats.quiet = S.G.threats.t + 5;
  for (let i = 0; i < 26; i++) {
    for (let k = 0; k < 3; k++) puff(S.stage, S.h, rr(-10, 15), rr(-0.5, 2.5), rr(8, 14), 1.25);
    yield 0.075;
  }
  // and then nothing
  yield 1.9;
  S.hush = false;
  S.say('bl.wall', { gap: 1.2 });
  S.say('bl.see', { gap: 0.9 });
  yield S.said;
}

// ---- the crossing ----
// where they lie, in the shadow of something, seen from where the tank stands. n: what is said when they get there
const COVER = [
  { at: [-10.6, 12], s: [1.6, 1.3], hp: 2 },
  { at: [-3.9, 20], s: [0.7, 3.4], hp: 2, n: 'bl.cover', by: [-1.4, 20.2] },
  { at: [-5.1, 28.4], s: [0.7, 2.4], hp: 2, n: 'bl.cover2', by: [-3.6, 28.6] },
  { at: [-9, 33.8], s: [0.9, 1.3], hp: 2, n: 'bl.cover3', by: [-5.4, 34] },
  { at: [LAMP[0], LAMP[2] + 1], s: [0.7, 0.8], hp: 99 },
];
const place = (k, i) => {
  const c = COVER[k];
  return [c.at[0] + (((i * 7) % 9) / 4 - 1) * c.s[0], c.at[1] + (i / 4 - 1) * c.s[1]];
};
// down the rubble to the first cover. now: they are already there
function yard2(S, now) {
  S.sq.men.forEach((q, n) => {
    const p = place(0, q.i),
      a = q.a.stop();
    if (now) {
      const w = S.h.w(p[0], 0, p[1]);
      Object.assign(a.m, { x: w[0], z: w[2], floor: undefined, y: S.stage.h(w[0], w[2]) });
    } else {
      a.wait(n * 0.4, 'aim');
      walk(a, S.h, [[1.2, FH, 5], [1.4, FH + 0.2, 8.2], [0.6, 2.3, 11.6], [-1.5, null, 15], [-6.5, null, 14.6], [p[0], null, p[1]]], 3.9);
    }
    q.yaw = Math.PI / 3;
    q.a.idle = () => (a.m.pose = a.m.s = q.i % 3 ? 'kneel' : 'prone');
    a.m.dug = 0.7;
  });
}
function* crossing(S) {
  const sq = S.sq,
    h = S.h,
    G = S.G;
  S.ph = 'cross';
  S.snd.music('rise');
  const T = { v: S.tank, D: S.tank.driver },
    v = T.v;
  S.launch = () => from(S, -44, 25, 8, 20, 26, 14);
  for (const q of sq.men) q.k = 0;
  S.k = 0;
  S.center = () => {
    const l = sq.men;
    if (!l.length) return null;
    return [l.reduce((s, q) => s + q.a.m.x, 0) / l.length, 0, l.reduce((s, q) => s + q.a.m.z, 0) / l.length];
  };
  // its own people walk behind it
  const f = [];
  const R0 = () => v.driver && v.alive;
  for (let i = 0; i < few(S, 4); i++) {
    const a = S.stage.man(v.x, v.z, {});
    S.foes.push(a);
    f.push(a);
    const s = [-1.5, 1.5, -2.6, 2.6][i],
      d = [6, 6.6, 9.5, 10.4][i];
    sentry(S, a, { reach: 30, ear: 24 });
    a.lag = 0.7;
    const stand = a.idle;
    a.m.x = v.x - Math.sin(v.yaw) * d + Math.cos(v.yaw) * s;
    a.m.z = v.z - Math.cos(v.yaw) * d - Math.sin(v.yaw) * s;
    a.look = 270;
    a.idle = (dt, dr) => {
      const m = a.m,
        x = v.x - Math.sin(v.yaw) * d + Math.cos(v.yaw) * s,
        z = v.z - Math.cos(v.yaw) * d - Math.sin(v.yaw) * s;
      a.at = v.alive ? null : squadNear(S)(a);
      if (R0() && !a.hears && Math.hypot(x - m.x, z - m.z) > 1.2) return void a.walk(x, z, 2.4, dt);
      stand(dt, dr);
    };
  }
  S.goal('Get behind the tank, or keep its eyes on you');
  S.mark({ u: v, label: 'Tank', up: 3.4 }, spot(S, LAMP[0], 3.6, LAMP[2], 'Cellar', { side: 1, own: 1 }));
  S.say('bl.lamp', { now: 1 });
  S.say('bl.cage');
  S.say('bl.eyes');
  T.D.want = 1.3;
  let run = 0, // seconds left of a run
    load = 7, // until it can fire again
    sit = 0,
    told = 0;
  const hp = COVER.map((c) => c.hp + (S.tries > 1 ? 1 : 0));
  S.contact = () => {
    const n = v.alive ? (v.eyes === 'you' || v.off > 0.5 ? 0 : run > 0 ? 5 : 1.1) : 0;
    return n + (v.alive ? 0 : f.filter((a) => a.alive).length * 0.8);
  };
  const go = () => {
    S.k++;
    run = 3.4;
    sit = 0;
    let i = 0;
    for (const q of sq.men.sort((a, b) => b.a.slow - a.a.slow)) {
      const p = place(S.k, q.i);
      q.a.stop().wait(i++ * 0.24, 'kneel');
      walk(q.a, h, [[p[0], null, p[1]]], 5);
    }
    S.note('bound ' + S.k);
  };
  let first = true;
  while (S.k < 4) {
    yield 0.1;
    if (S.again) continue;
    if (S.tankHit) {
      const z = S.tankHit;
      S.tankHit = null;
      if (v.alive) S.say(z === 'side' ? 'bl.again' : 'bl.cageheld', { old: 3 });
    }
    if (!v.alive && !S.m.tank) {
      S.m.tank = 1;
      S.note('tank');
      S.say('bl.burns', { now: 1 });
      S.mark(mark(S, f, 'On foot'), spot(S, LAMP[0], 3.6, LAMP[2], 'Cellar', { side: 1, own: 1 }));
      S.goal('Cover them the last stretch');
      load = 1e9;
    }
    run -= 0.1;
    load -= 0.1;
    if (sq.men.some((q) => q.a.q.length)) continue;
    if (!sit && COVER[S.k].n && S.said()) S.say(COVER[S.k].n, { old: 2 });
    sit += 0.1;
    const you = v.alive && v.eyes === 'you' && !G.q.dead;
    if (you && told !== 1 && sit > 0.5) (told = 1), S.say('bl.atyou', { now: 1 });
    else if (!you && v.alive && told !== 2 && v.off < 0.25 && sit > 1) (told = 2), S.aside('bl.atus', 8);
    // the gun
    if (v.alive && !you && v.off < 0.14 && load <= 0) {
      load = 6.6;
      const c = COVER[S.k],
        b = c.by || [c.at[0] + 3, c.at[1]],
        w = h.w(b[0] + 0.9, 1.1 + h.gy(b[0], b[1]), b[1] + rr(-1.5, 1.5));
      boom(S, v, w[0], w[1], w[2], 1.1);
      S.stage.dust(w[0], w[2], 10, 1);
      hp[S.k]--;
      S.hold = Math.max(0, S.hold - (hp[S.k] > 0 ? 0.24 : 0.5));
      S.note('cover');
      if (hp[S.k] === 1) S.say('bl.shot', { old: 2 });
      for (const q of sq.men) q.a.T.down = 1;
      // it takes a while to load, so that is a chance too
      if (sit > 5) yield 0.7, go();
      continue;
    }
    if (first ? sit > 3.2 && (you || !v.alive || sit > 13) : sit > 1.6 && (you || !v.alive)) (first = false), go();
  }
  yield [() => sq.men.every((q) => !q.a.q.length), 9];
  if (sq.has('berg')) S.say('bl.last', { old: 4 });
  S.contact = null;
  S.G.threats.quiet = S.G.threats.t + 3;
  for (const q of sq.men) {
    const p = place(4, q.i);
    walk(q.a.stop(), h, [[LAMP[0], null, LAMP[2] + 0.6], [p[0] * 0.1 + LAMP[0] * 0.9, null, LAMP[2] + 2.4]], 3);
    q.a.gone();
  }
  if (S.m.tank) yield 1.2;
  yield S.said;
  yield 0.8;
}
