// 4. Block 9. Morning, low sun, six minutes inside a house. The script is in docs/campaign.md. What people say is in lines.js (bl.).
// The house itself is in block9house.js. All places here are in its frame: x along the house, z out towards the yard, and the floor
// from 0, so 3 is the fourth floor. The names in the code (blokk, eik, lo ...) are older than the English text.
import { RedLight } from './redlight.js';
import { clamp, Geo } from '../util.js';
import { SQUAD, CREW, word } from './crew.js';
import { LINES } from '../lines.js';
import { rr, R, pick } from './stage.js';
import { CLIPS, WAY, glass, his } from './block9plan.js';
import { house, raise, yard, fall, puff, lowest, FH, LAMP } from './block9house.js';
const DAY = { top: [0.06, 0.13, 0.3], hor: [0.62, 0.5, 0.38], air: [0.42, 0.38, 0.34], sun: [1, 0.8, 0.56], sky: [0.74, 0.84, 1], i: 5.4, h: 1.05, fog: 0.0011, cov: 0.1, cum: 0.5, wisp: 1, cl: [0.35, 0.3], az: -2.0, el: 0.48, wind: 2.4, turb: 0.25, exp: 1.3, sat: 1.02 },
  LIGHT = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: DAY.air, d: DAY.fog, mist: 0, exp: DAY.exp, murk: 1e9, wind: DAY.wind, turb: DAY.turb };
const INDOOR = [0.09, 0.082, 0.072]; // dust in the shade
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  flat = (a, b) => Math.hypot(a.x - (b.x ?? b[0]), a.z - (b.z ?? b[2])),
  alive = (S) => S.foes.filter((a) => a.alive);

// ---- moving about in the house ----
// Walks through points [x, y, z] in the frame of the house, up and down stairs too. y null: on the ground outside.
export function walk(a, h, pts, sp = 3.4, pose = 'run') {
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
  third: { f: 2, at: [[-1.2, -2.2, 330], [-3.2, -2.3, 350], [2, -2.2, 0], [0.6, -2.3, 330], [3, 0.9, 90], [3.4, -0.8, 90], [1.6, 0.9, 80], [3.1, -2.3, 20], [2.2, -0.5, 90]] },
  stack: { f: 2, at: [[5.5, 1.15, 60], [2.2, 1.15, 40], [0.8, -0.6, 270], [4.5, 1.15, 80], [-0.4, 0.6, 270], [3.5, 1.15, 80], [2.9, -0.4, 80], [1.6, -1, 90], [-1.2, -0.7, 270]] },
  land: { f: 2, at: [[-1.2, -2.2, 0], [1, -2.2, 0], [2.6, 0.6, 90], [-2.3, -2.4, 90], [-3.2, 0.5, 270], [0, -0.4, 90], [-1.2, 0.7, 270], [1.4, 0.6, 90], [-2.4, -0.6, 270], [3.1, -2.4, 0]] },
  hall: { f: 1, at: [[0.8, 5.9, 0], [-3.1, 6.6, 20], [3.4, 3, 0], [6, 5.6, 0], [-1.6, 3.2, 0], [8, 3.4, 0], [-3, 4, 0], [4.2, 5.7, 0], [1.6, 3.4, 0], [5.2, 2.5, 0]] },
};
// ---- the squad ----
class Squad {
  constructor(S) {
    this.S = S;
    this.q = {};
    for (const id of SQUAD) if (S.mem.alive(id, 'blokk') && !S.m.lost[id]) this.q[id] = { id, i: SQUAD.indexOf(id), state: S.m.hurt[id] ? 'patched' : 'ok' };
    // the man they came for, once they have him
    if (S.m.guest) this.q.kart = { id: 'kart', i: 9, state: 'ok', guest: 1 };
  }
  has(id) {
    const q = this.q[id];
    return !!q && q.state === 'ok';
  }
  get men() {
    return Object.values(this.q).filter((q) => q.a && q.a.alive && q.state !== 'dead');
  }
  get fit() {
    return this.men.filter((q) => q.state === 'ok' && !q.guest);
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
      Object.assign(q.a.m, { y: w[1], floor: w[1], name: q.guest ? 'The caretaker' : CREW[q.id].name });
      q.yaw = a;
      this.guard(q);
      this.limp(q);
    }
  }
  limp(q) {
    q.a.slow = q.state !== 'ok' ? 0.62 : q.id === 'berg' && this.S.mem.d.done.daggry ? 0.78 : 1;
  }
  // everybody goes somewhere else, one after the other through way: points in the house
  move(post, way = [], sp = 3.3, gap = 0.42) {
    this.post = post;
    let k = 0;
    for (const q of this.men.sort((a, b) => (a.a.slow === b.a.slow ? a.i - b.i : b.a.slow - a.a.slow))) {
      const [x, y, z, a] = this.spot(q);
      q.a.stop().wait(k++ * gap, 'aim');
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
      if (q.guest) return void (m.pose = m.s = 'kneel');
      const t = S.fight && !(q.i % 3 === 2 && q.id === 'siv') ? S.fight(q) : null;
      if (t) {
        m.pose = m.s = q.i % 2 ? 'kneel' : 'aim';
        a.fire(t, dt, 1, 0.5);
        return;
      }
      m.tgt = null;
      m.pose = m.s = q.state === 'patched' ? 'kneel' : S.ph === 'third' && q.i % 2 ? 'kneel' : q.i % 4 === 3 ? 'kneel' : 'aim';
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
    if (S.failing) return;
    for (const q of Object.values(this.q))
      if (q.a && !q.a.m.alive && q.state !== 'dead') {
        q.state = 'dead';
        if (q.guest) {
          fail(S, 'man');
          return;
        }
        if (q.id === 'siv') return fail(S, 'sabine');
        S.m.lost[q.id] = 1;
        S.m.own = (S.m.own || 0) + 1;
        S.note('own man ' + q.id);
        if (q.id === 'eik') fail(S, 'own');
        else if (LINES['db.ours.' + CREW[q.id].by]) S.say('db.ours.' + CREW[q.id].by, { now: 1, gap: 2 });
        else S.say('bl.gone.' + CREW[q.id].by, { now: 1, gap: 2 });
      }
  }
}

// ---- how it goes ----
// S.hold is how much they have left before somebody is hit, 1 to 0. S.near is how many are on them now.
function press(S, dt) {
  S.sq.watch();
  if (S.toll) return S.toll(dt);
  const n = (S.near = S.over || S.again || !S.contact ? 0 : S.contact()),
    d = HASTE[level(S)],
    r = n > 0 ? -(RATE[S.ph] || 0.0125) * n * d : 0.02;
  const old = S.hold;
  S.hold = clamp(S.hold + r * dt, 0, 1);
  S.trend = clamp((S.trend || 0) + (clamp(r * 26, -1, 0.5) - (S.trend || 0)) * Math.min(1, dt * 1.5), -1, 1);
  if (old > 0.3 && S.hold <= 0.3) S.say(S.ph === 'cross' ? 'bl.shot' : 'bl.close', { old: 3 });
  if (S.hold > 0) return;
  // somebody pays for it
  const l = S.sq.men.filter((q) => !q.guest && q.id !== 'eik' && q.state !== 'hurt' && q.id !== 'siv'); // never Sabine, see crew.js
  S.backs++;
  const left = Object.values(S.sq.q).filter((q) => q.state !== 'dead' && !q.guest).length;
  S.note('fall back');
  // the first time it costs one of them. The second time they are through
  if (S.backs >= 2 || !l.length) return fail(S, WHY[S.ph] ? S.ph : 'many');
  S.hold = AGAIN;
  S.sq.hit(l[(S.i * 5 + S.backs) % l.length].id);
  if (left - 1 < S.need) return fail(S, 'many');
  if (S.ph !== 'cross') S.say('bl.back1', { old: 5 });
  S.onBack && S.onBack();
}
// On the rubble it is every man for himself. Each has his own luck, and it runs out while they shoot at him. Whoever is hit limps on, and
// has less time than the others. A third of them may be hit before it is a failure, so no single number decides it.
function toll(S, n, order) {
  const l = order.filter((q) => q.a.alive),
    most = Math.max(2, Math.round(l.length / 3));
  let hit = 0;
  // the men who shoot and where they stand are the same every time. Where the rounds go is not
  for (const q of l) q.luck = q.full = clamp(-Math.log(1 - Math.random()), 0.3, 2.4);
  let calm = 0;
  S.hold = 1;
  return (dt) => {
    const k = S.over || S.again || S.failing ? 0 : n(),
      d = HASTE[level(S)];
    S.near = k;
    let worst = 0;
    calm -= dt;
    for (const q of l) {
      if (!q.a.alive || q.out === 2 || q.state === 'dead') continue;
      // one who still waits lies flat behind the edge
      q.luck -= RATE.open * k * d * dt * (q.out ? 1 : S.waitT ? clamp((S.t - S.waitT - 18) / 30, 0.05, 1) : 0.05) * (calm > 0 ? 0.3 : 1);
      if (q.luck > 0) {
        worst = Math.max(worst, 1 - q.luck / q.full);
        continue;
      }
      hit++;
      calm = 1.6; // the others get down
      q.luck = q.full = 1;
      S.note('hit on the rubble ' + q.id);
      if (q.id === 'eik' || q.guest || (q.id === 'siv' && q.state !== 'ok')) S.say('bl.close', { old: 3 }); // it went past them. It still counts
      else if (q.state !== 'ok') S.sq.lose(q.id);
      else {
        q.state = 'patched';
        S.m.hurt[q.id] = 1;
        S.sq.limp(q);
        S.say('db.hit.' + CREW[q.id].by, { now: 1 });
      }
      if (hit > most) return fail(S, 'open');
      if (S.sq.men.filter((m) => !m.guest).length < S.need) return fail(S, 'many');
    }
    const to = 1 - (hit + worst) / (most + 1);
    S.trend = clamp((S.trend || 0) + (clamp((to - S.hold) / dt * 8, -1, 0.5) - (S.trend || 0)) * Math.min(1, dt * 1.5), -1, 1);
    if (S.hold > 0.3 && to <= 0.3) S.say('bl.close', { old: 3 });
    S.hold = clamp(to, 0, 1);
  };
}
// how fast each part goes wrong for every one of them who is on the squad, per second. AGAIN: what is left after somebody was hit
const RATE = { door: 0.0195, stairs: 0.024, third: 0.027, behind: 0.032, gun: 0.015, open: 0.037, cross: 0.017 },
  AGAIN = 0.45,
  HASTE = [0.68, 1, 1.18], // times those rates, on Low, Normal and High
  // the reason, straight to the pilot, and what may help if it goes the same way twice
  WHY = {
    door: ["You let them break down the squad's door.", 'Take the two at the cupboard first.'],
    charge: ['The man with the charge reached the door.', 'He comes from the far end. Take him before the stairs.'],
    stairs: ['They got up the stairs to the squad.', 'More come until the lowest landing is down.'],
    third: ['They found the squad before you found the man.', 'He is behind the second window from the right. Make noise there.'],
    behind: ['The two behind the squad got to them.', 'They are in the room with the open window on the left.'],
    man: ['You killed the caretaker.', 'Be heard outside his window. The squad takes the room.'],
    gun: ['The machine gun cut the squad off.', 'Hit the gun itself. Another man takes over if you only hit the gunner.'],
    open: ['You left the squad alone on the rubble.', 'Noise only buys seconds. Hit where two stand close together.'],
    cross: ['The tank reached the squad.', 'Hit it from behind before it is round the shed.'],
    many: ['You lost too many of the squad.', 'Be quicker from the start of every part.'],
    own: ['You killed Tully.', 'Ours have green bands.'],
    sabine: ['You killed Sabine.', 'Ours have green bands.'],
    empty: ['You ran out of drones.', 'Wait until two of them stand close together.'],
  };
// where that is seen from and what it looks at, in the house's own metres
const DOOR = [[-19.9, 3 * FH + 2, 6.9], [-15.2, 3 * FH + 1.2, 1.9]],
  FROM = { door: DOOR, charge: DOOR, stairs: [[-13.6, 3 * FH + 2.1, 1.1], [0, 3 * FH + 0.7, -1.4]], third: [[4.6, 2 * FH + 2.1, -1.2], [-3, 2 * FH + 1, 1]], open: [[6.5, 4.6, 15.5], [0.8, FH + 1, 5]] };
// It is lost. Seen from the helmet of somebody in the squad, until that picture dies too. The screen after it is the campaign's
// (S.fail).
function fail(S, id) {
  if (S.failing || S.again || S.over) return;
  S.failing = id;
  S.note('fail ' + id);
  S.toll = S.contact = S.fight = null;
  S.wait = true;
  S.q.length = 0;
  const men = S.sq.men,
    who = id === 'empty' || id === 'own' || id === 'sabine' ? null : (men.find((q) => q.id === 'eik') || men[0] || {}).a,
    c = who ? who.m : men[0] ? men[0].a.m : null,
    W = S.G.world,
    sees = (m) => (W.sees(c.x, c.y + 1.7, c.z, m.x, m.y + 1.3, m.z) ? 0 : 40),
    far = (m) => flat(m, c) + 4 * Math.abs(m.y - c.y) + sees(m),
    t = S.ph === 'cross' && S.tank && S.tank.alive ? S.tank : c && alive(S).map((a) => a.m).sort((a, b) => far(a) - far(b))[0];
  // from behind them in the room they hold, otherwise from his helmet, just in front of it
  let at = c ? [c.x, c.y + 1.7, c.z] : [...S.G.q.p],
    look = t && { x: t.x, y: t.y + 1.3, z: t.z };
  if (FROM[id]) {
    const [a, b] = FROM[id].map((p) => S.h.w(...p));
    at = a;
    look = { x: b[0], y: b[1], z: b[2] };
  } else if (who && t) {
    const d = flat(t, c) || 1;
    for (const [i, k] of [[0, 'x'], [2, 'z']]) at[i] += ((t[k] - c[k]) / d) * 0.42;
    if (S.ph === 'cross') for (const q of men) if (q.a !== who && flat(q.a.m, { x: at[0], z: at[2] }) < 0.8) at[1] += 0.25;
  }
  const cam = who && t ? { on: { x: at[0], y: at[1], z: at[2], yaw: 0 }, offset: [0, 0, 0], look } : null;
  const [text, hint] = WHY[id];
  const f = { at, cam, text, hint };
  if (id === 'cross' && t && t.alive) S.go((function* () { yield 0.9; boom(S, t, at[0], at[1] - 0.6, at[2], 1.6); })(), true);
  if (cam)
    S.go(
      (function* () {
        for (let i = 0; i < 9; i++) {
          if (id !== 'cross') S.stage.shot(t.x, t.y + 1.4, t.z, at[0] + rr(-0.8, 0.8), at[1] + rr(-0.6, 0.8), at[2] + rr(-0.8, 0.8), 0), S.stage.flash(t.x, t.y + 1.4, t.z, 0.6);
          yield 0.11;
        }
      })(),
      true,
    );
  S.fail(id, f);
}
// a new part: they have all they had again
// The part before is over, and the drone may be on the wrong side of the house. Time to get round, or to let it go.
function* breather(S, sec) {
  if (!S.tries && S.t > 3) yield [() => S.G.q.dead || S.G.ops.launch.hold, sec];
}
function part(S, ph) {
  S.ph = ph;
  S.hold = 1;
  S.toll = null;
  S.backs = 0;
}
// what comes on its own legs or tracks is slower on Low
const level = (S) => (S.G.set.danger > 1 ? 2 : S.G.set.danger > 0.6 ? 1 : 0), // the setting is 0 (never), 0.5, 1 or 2
  pace = (S) => [0.68, 1, 1.08][level(S)];
const NEAR = { door: 'At the door', stairs: 'On the stairs', third: 'Behind the wall', behind: 'Behind them', gun: 'Pinned on the stairs', open: 'Above and below', cross: 'In the open' };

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
export function sentry(S, a, o = {}) {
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
    const e = d < (see ? 30 : a.ear ?? o.ear ?? 13) ? heard(S, a.lag ?? 0.9) : null;
    ear = e ? 1.6 : ear - dt;
    a.hears = ear > 0;
    if (e) a.last = Math.atan2(e[0] - m.x, e[2] - m.z);
    if (ear > 0 && !(o.stubborn && R() < o.stubborn)) {
      m.yaw += clamp(wrap(a.last - m.yaw), -(a.spin ?? 2.7) * dt, (a.spin ?? 2.7) * dt);
      m.pose = m.s = 'aim';
      m.tgt = null;
      const to = Math.atan2(drone.p[0] - m.x, drone.p[2] - m.z);
      if (see && Math.abs(wrap(to - m.yaw)) < 0.5 && turnTo(S, a, dt)) m.burst += G.threats.engage(m, 'rifle', m.x + Math.sin(m.yaw) * 0.7, m.y + 1.45, m.z + Math.cos(m.yaw) * 0.7, true, dt) || 0;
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
// Close up there is no room to weave, so they take turns at the drone. One of them turns, holds it in his torch for aim seconds, fires
// for burst seconds, and then there is rest seconds before the next one. men: how many at the same time.
const FIRE = {
    door: { men: 1, aim: 0.9, burst: 0.6, rest: 2 },
    open: { men: 1, aim: 0.8, burst: 0.7, rest: 1.6 },
    cross: { men: 1, aim: 0.8, burst: 0.8, rest: 1.6 },
  },
  NERVE = [1.5, 1, 0.8]; // times aim and rest, on Low, Normal and High
// May he fire now? Asked in every step he has the drone in front of him.
function turnTo(S, a, dt) {
  const F = S.def.fire[S.ph];
  if (!F) return true;
  const L = S.guns,
    k = NERVE[level(S)];
  for (const g of L) if (g !== a && (!g.alive || S.t - g.aimT > 0.3)) L.delete(g);
  if (S.t - (a.aimT ?? -9) > 0.3) (a.aimed = 0), L.delete(a);
  a.aimT = S.t;
  a.aimed += dt;
  if (L.has(a)) {
    if (a.aimed < a.till) return true;
    L.delete(a);
    a.aimed = 0;
    S.hushT = S.t + F.rest * k;
    return false;
  }
  if (a.aimed < F.aim * k || L.size >= F.men || S.t < S.hushT) return false;
  L.add(a);
  a.till = a.aimed + F.burst + 0.4; // the first of it goes before he presses the trigger
  return true;
}
// a torch on his rifle. You see where he looks before you see him
function torches(S) {
  const g = S.sky.glow;
  for (const a of S.foes) {
    if (!a.torch || !a.alive) continue;
    const m = a.m,
      s = Math.sin(m.A ? m.A.yaw : m.yaw),
      c = Math.cos(m.A ? m.A.yaw : m.yaw);
    g.add(m.x + s * 0.75, m.y + 1.42, m.z + c * 0.75, 0.05, [1.7, 1.6, 1.3], 0.3);
    for (let i = 1; i < 6; i++) g.add(m.x + s * (0.7 + i * 0.7), m.y + 1.42 - i * 0.1, m.z + c * (0.7 + i * 0.7), 0.16 + i * 0.12, [0.045 / i, 0.043 / i, 0.036 / i], 0.3);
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
    puff(S.stage, h, x, y + 1.3, 1.2, 0.25, INDOOR);
    S.snd.snap(...w);
  };
  return q;
}

// ---- the tank ----
const TANK = [[46, 25.5], [32, 26], [20, 27.5], [8, 30], [2, 33]];
function tank(S, i = 0) {
  const h = S.h,
    P = TANK.slice(i).map(([x, z]) => {
      const w = h.w(x, 0, z);
      return [w[0], w[2]];
    }),
    v = S.U.vehicle('tank', P[0][0], P[0][1], 0);
  v.d = { ...v.d, range: 46, steep: 0.62, rate: 0.62 };
  if (S.ph !== 'cross') v.d.range = 1; // it has other things to look at until they run
  v.keep = 1;
  const D = S.stage.drive(v, P, { sp: 0, want: 0, acc: 1.2, dec: 3, bounce: 0.5 });
  // a frame over the turret, and thick in front. The engine is what gives, and the deck over it lies open behind the frame
  v.fence().tip = 'Hit the frame. Come in from behind.'; // the front does not count here, so do not send him there
  const tear = v.tear;
  v.tear = (at) => {
    if (v.alive) S.tankHit = 'net';
    return tear.call(v, at);
  };
  const dmg = v.damage;
  v.damage = (n, p) => {
    const dx = p[0] - v.x,
      dz = p[2] - v.z,
      l = dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw),
      rear = l < -2.1 || (v.struck === 'rear' && l < 0);
    v.hitOn = rear ? 'rear' : l > 2.4 || p[1] > v.y + 2.1 ? 'armour' : 'side';
    if (n > 25 && v.alive) S.tankHit = v.hitOn;
    return dmg.call(v, n * (rear ? 1.2 : v.hitOn === 'side' ? 0.8 : 0.3), p);
  };
  // when it does not look at the drone it looks for the squad
  const up = v.update;
  v.update = (dt, drone) => {
    const r = v.tur.rotation.y;
    up.call(v, dt, drone);
    if (!v.alive) return;
    const near = drone.active && Math.hypot(drone.p[0] - v.x, drone.p[1] - v.y - 2, drone.p[2] - v.z) < v.d.range * S.U.hear;
    v.sees = near && v.los !== false ? 'you' : 'us';
    if (v.sees === 'you' || S.ph !== 'cross') return;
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
  pulse: { fourth: 'on', stairs: 'on', gun: 'on', open: 'on', cross: 'on' }, // off on the third floor: to find the caretaker is the task
  name: 'Block 9',
  line: 'The squad is stuck on the fourth floor.',
  brief: "Morning, day thirteen. The squad slept in Block 9, and Block 9 was the one with the ring around it. The warning came too late to get out. At half past five the others came in through every door at once. Now they have the building, and Tully has one room on the fourth floor. You go through the house ahead of them, floor by floor, and get them down.",
  base: { x: -330, z: 1060, yaw: 0 },
  range: 40,
  hit: 0.8,
  grain: 0.5,
  start: () => ({ lost: {}, hurt: {}, own: 0, tank: 0 }),
  build(S, id) {
    S.red = new RedLight(S);
    const G = S.G,
      m = S.m;
    m.lost ||= {};
    m.hurt ||= {};
    G.base = this.base;
    S.fx = G.fx;
    S.sky.start(DAY, LIGHT);
    S.snd.ambience({ birds: 0.25, wind: 0.5, muffle: 0.2 });
    S.houses = house(G.world);
    const n = this.beats.findIndex((b) => b.id === id);
    if (n > 2) m.guest = 1; // they have him
    if (n > 1) m.cut = 1; // and the stairs are gone at the bottom
    const open = ['open', 'cross', 'cellar'].includes(id);
    S.h = open ? S.houses.torn : S.houses.shut;
    S.down = raise(S.stage, S.h);
    yard(S.stage, S.h);
    S.cut = open ? null : lowest(S.stage, S.h, m.cut);
    const w = S.h.w(0, 0, 0);
    if (!G.world.block9) {
      G.world.block9 = 1;
      G.world.clearing(w[0], w[2], 24);
    }
    S.foes = [];
    S.guns = new Set(); // those who fire at the drone just now
    S.hushT = 0;
    S.trail = [];
    S.toll = null;
    S.hold = 1;
    S.trend = 0;
    S.near = 0;
    S.backs = 0;
    S.failing = null;
    S.ph = '';
    S.contact = S.fight = S.onBack = S.tank = S.tankHit = null;
    S.center = () => null;
    S.sq = new Squad(S);
    // three can be lost, or fewer if there were not many to begin with
    S.need = Math.max(2, SQUAD.filter((i) => S.mem.alive(i, 'blokk')).length - 3);
    S.go(wear(S), true);
  },
  tick(S, dt) {
    const G = S.G;
    if (!G.q.dead && !G.ops.launch.hold) {
      S.trail.push([...G.q.p, S.t]);
      if (S.trail.length > 200) S.trail.shift();
    } else if (G.q.dead) S.trail.length = 0;
    press(S, dt);
    // the last drone is gone. If the part is already won, there is one more to look with
    if (G.left <= 0 && G.lost && !S.failing) {
      if (!S.contact && !S.toll) G.left = 1; // nothing is at stake just now
      else if (G.lost.t > 0.9) fail(S, 'empty');
    }
    torches(S);
    // the lamp over the cellar door
    const l = S.h.w(LAMP[0], LAMP[1] - 0.15, LAMP[2] - 0.95);
    S.sky.glow.add(l[0], l[1] + (S.h.gy(LAMP[0], LAMP[2]) || 0), l[2], S.ph === 'cross' ? 0.9 : 0.5, [0.5, 1.1, 3.2], 0.2);
  },
  clips: CLIPS,
  glass, // so that it is ready before the first clip, see warm.js
  corner: his,
  rate: RATE,
  fire: FIRE,
  lose: fail,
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
      drones: 6,
      set: (S) => S.sq.put('fourth'),
      *run(S) {
        const h = S.h;
        part(S, 'door');
        S.place('Block 9', 'Day thirteen, 07:20. Tarn.');
        S.snd.music('pulse');
        S.launch = () => from(S, -7.5, 58, 15, -6.8, 8);
        S.cupb = cupboard(S);
        const door = { x: at(S, -15.2, 3, 1.9)[0], y: at(S, 0, 3, 0)[1], z: at(S, -15.2, 3, 1.9)[2] },
          aim = () => door;
        const a = [foe(S, -11.4, 3, 0.7, 270, { at: aim }), foe(S, -12.2, 3, -1, 280, { at: aim }), foe(S, -6.2, 3, -4.6, 0)]; // the last one covers the way in, from the room across
        foe(S, 1.6, 3, 5.6, 10); // and one at the window in the next room
        S.fight = (q) => (a.some((e) => e.alive) && (q.i === 0 || q.i === 3 || q.i === 8) ? a.find((e) => e.alive).m : null);
        S.contact = () => alive(S).filter((e) => e.close || a.includes(e)).length;
        S.mark(spot(S, -13.4, 3 * FH + 1.3, 0.9, 'The squad\'s door'), spot(S, -15.2, 3 * FH + 1.6, 8.3, 'Ours', { side: 1, own: 1 }));
        // Two guns in the yard hold the whole front. The window beside the squad is the way in.
        for (const [x, z, y] of [[-27, 17, 150], [27, 19, 210]]) {
          const e = foe(S, x, 0, z, y, {});
          e.yard = 1;
          e.m.floor = undefined;
          e.m.y = S.stage.h(e.m.x, e.m.z);
          yardGun(S, e);
        }
        const w = at(S, -6.6, 3, 8);
        S.gaps([{ id: 'window', x: w[0], y: w[1] + 1.71, z: w[2], yaw: h.yaw, w: 2, h: 1.82, kind: 'window', name: 'YOUR WAY IN' }], { deny: { from: S.foes.filter((e) => e.yard).map((e) => e.m), half: 26 }, line: 'bl.onlyway' });
        S.goal('Hold them off the door');
        // whoever has been Under the Canopy knows about the time on the map
        S.say('bl.blue');
        S.say('bl.beside');
        if (!S.tries) S.say(S.mem.d.facts.canopy ? 'bl.came' : 'bl.came2');
        S.lead(h, WAY.fourth);
        S.go(
          (function* () {
            // the cupboard goes to pieces as they lose it
            while (S.ph === 'door') {
              if (S.near > 0 && S.cupb.n < (1 - S.hold) * 9) S.cupb.break();
              yield 0.4;
            }
          })(),
        );
        yield 2.2;
        // the first grenade blows out a window: that is where it is
        const g = at(S, 4, 3, 7.6);
        S.G.fx.blast(g[0], g[1] + 1.5, g[2], 0.6);
        S.say('bl.door');
        if (S.sq.has('myr')) S.go((function* () { yield [() => S.cupb.n > 2, 40]; if (S.cupb.n > 2) S.say('bl.cupboard', { old: 6 }); })());
        yield 9.8;
        // one with a charge for the door, and one in front of him. They come whether the others are dead or not
        const b = [foe(S, 16, 3, -0.6, 270), foe(S, 19.4, 3, 0.4, 270)];
        walk(b[0], h, [[-9.4, 3 * FH, -0.7]], 1.75 * pace(S), 'sneak');
        b[0].then(() => ((b[0].close = 1), (b[0].at = aim)));
        b[1].hold(new Geo().at(0, 0, 0).box(0, 0, 0, 0.5, 0.36, 0.3, '#6a5a2e').box(0, 0.2, 0, 0.14, 0.06, 0.32, '#b8332a'));
        walk(b[1], h, [[-14.4, 3 * FH, 0.5]], 1.62 * pace(S), 'carry');
        b[1].then((e) => {
          const p = at(S, -15.2, 3, 1.4);
          S.G.fx.blast(p[0], p[1] + 1, p[2], 1.8);
          while (S.cupb.n < S.cupb.parts.length) S.cupb.break();
          e.m.gone = true;
          fail(S, 'charge');
        });
        S.mark(mark(S, [b[1]], 'Charge'), spot(S, -13.4, 3 * FH + 1.3, 0.9, 'The squad\'s door', { side: 1 }), spot(S, -15.2, 3 * FH + 1.6, 8.3, 'Ours', { side: 1, own: 1 }));
        S.goal('Stop the charge before it reaches the door');
        S.say('bl.charge', { now: 1 });
        let went = 0;
        yield () => {
          const c = b[1];
          if (!c.alive && !went && !c.m.gone) {
            // what he carried goes with him
            went = 1;
            if (c.box) c.box.visible = false;
            S.G.fx.blast(c.m.x, c.m.y + 0.6, c.m.z, 1.5);
            for (const e of alive(S)) if (flat(e.m, c.m) < 8 && Math.abs(e.m.y - c.m.y) < 1) e.m.alive = false;
          }
          return !a.concat(b).some((e) => e.alive);
        };
        S.contact = null;
        S.fight = null;
        S.marks = [];
        S.goal('');
        S.say('bl.clear', { now: 1 });
        while (S.cupb.n < S.cupb.parts.length) S.cupb.break();
        S.stage.drop(S.cupb.col);
        S.sq.move('stairs', [[-15.2, 3 * FH, 2.6], [-15.2, 3 * FH, 0.4]], 3.8);
        for (const e of S.foes) if (e.yard && e.alive) e.m.gone = true;
        yield 2.4;
      },
    },
    {
      id: 'stairs',
      name: 'the stairwell',
      cp: true,
      drones: 5,
      set: (S) => S.sq.put('stairs'),
      *run(S) {
        part(S, 'stairs');
        S.snd.music('tense');
        S.launch = () => from(S, 0, -56, 12, 0, -8);
        S.lead(S.h, WAY.stairs);
        const l = [];
        S.goal('Bring down the lowest landing');
        sayEar(S, 'boots', { now: 1 });
        S.say('bl.back');
        S.say('bl.landing');
        S.mark(spot(S, 0, 2, -7, 'Cracked landing'));
        yield* breather(S, 9); // round the house or over it
        for (const a of S.foes) a.m.gone = true; // whoever was left on the fourth floor is not on the stairs
        S.contact = () => alive(S).reduce((n, a) => n + (a.top ? 2.2 : a.m.floor > at(S, 0, 2, 0)[1] - 0.2 ? 1 : 0.3), 0);
        S.fight = (q) => (q.i % 3 ? null : (l.find((a) => a.alive && a.m.floor > at(S, 0, 2, 0)[1] + 1) || {}).m);
        const climb = (i, f0) => {
          const s = i % 2 ? 0.4 : -0.4,
            a = foe(S, f0 ? 2.6 + s : 1 + s * 2, f0, f0 ? -1.4 : 0.4 + s, 0);
          l.push(a);
          a.stop().wait(f0 ? 1.5 + (i % 2) * 1.2 : (i % 2) * 1.3);
          for (let f = f0; f < 3; f++) {
            walk(a, S.h, UP(f).map((p) => [p[0] + s * 0.8, p[1], p[2]]), 2.0 * pace(S));
            if (f < 2) a.wait(1.8, 'aim');
          }
          a.then(() => ((a.top = 1), (a.at = squadNear(S)(a)), (a.look = 270)));
        };
        // two of them are past it already. The others come two by two, for as long as there is a way up
        climb(0, 1);
        climb(1, 1);
        climb(2, 0);
        S.go(
          (function* () {
            for (let i = 3; !S.m.cut; i++) {
              if (l.filter((a) => a.alive).length < 9) climb(i, 0);
              yield i % 2 ? 6.6 : 0.1;
            }
          })(),
        );
        const c = at(S, 0, 0, -7);
        S.stage.prop({
          name: 'Landing',
          x: c[0],
          y: c[1] + 2,
          z: c[2],
          r: 2.7,
          hit() {
            S.m.cut = 1;
            S.note('cut');
            S.cut();
            S.snd.thunk(...c);
            // whoever was on it goes down with it
            for (const a of l) if (a.alive && a.m.floor < at(S, 0, 1, 0)[1] - 0.1) a.m.alive = false;
            S.say('bl.cut', { now: 1 });
            S.goal('Stop the ones who are already past it');
            S.mark(mark(S, l, 'On the stairs'));
          },
        });
        S.mark(spot(S, 0, 2, -7, 'Cracked landing')); // who is on the stairs is for the pulse to show
        // they stop on the stairs and look out when they hear it
        S.go(
          (function* () {
            while (!S.m.cut || l.some((a) => a.alive)) {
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
        yield () => S.m.cut && !l.some((a) => a.alive);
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
      drones: 4,
      set: (S) => S.sq.put('third'),
      *run(S) {
        const f = 2;
        part(S, 'third');
        S.snd.music('low');
        S.launch = () => from(S, -20, 58, 11, -13, 8);
        S.lead(S.h, WAY.third);
        const A = [],
          e = [];
        // First where to fly and what to look for, then they talk while he is on his way. Said once: whoever is back from the checkpoint has heard it
        S.goal('Find the caretaker. Look in through the windows');
        S.mark(spot(S, 0, f * FH + 1.8, 8.3, 'Third floor'));
        if (!S.tries) {
          S.say('bl.due', { gap: 0.3 });
          S.say('bl.late', { gap: 0.4 });
          S.say('bl.known', { gap: 0.9 });
          S.say('bl.since', { gap: 0.5 });
        }
        // the caretaker, who let them in last night, sits on the floor of one of the rooms, with three of them round him. Two more in another room
        for (const [x, z, y] of [[-6.6, 5.4, 200], [-10.6, 3.6, 30]]) A.push(foe(S, x, f, z, y, { torch: 1 }));
        for (const [x, z, y] of [[6, 5.2, 180], [8.4, 3.4, 200], [11.4, 5.8, 215]]) e.push(foe(S, x, f, z, y, { torch: 1, lag: 0.7, spin: 2.6, ear: 16.5 }));
        const w = at(S, 11.6, f, 2.7),
          man = S.stage.man(w[0], w[2], { own: 1, yaw: turn(S.h, -0.6), id: 'kart' });
        Object.assign(man.m, { y: w[1], floor: w[1], name: 'The caretaker' });
        man.rest = 'sit';
        sayEar(S, 'quiet', { gap: 0.5 });
        S.say('bl.find');
        let out = 0,
          seen = 0,
          calm = 1; // while they talk nobody comes through the wall at them
        S.contact = () => (S.free || calm ? 0 : 0.5 + A.filter((a) => a.alive).length * (out ? 1.3 : 0.12));
        S.free = 0;
        // if somebody blows him up, that is the end of it
        S.stage.moves.push(() => {
          if (!man.m.alive && !S.failing) fail(S, 'man');
          return S.free || !!S.failing;
        });
        // the two in the other room go out to look after a while, and then they have the squad from behind
        S.go(
          (function* () {
            // they are busy with him, and have not heard the drone yet: it is found or the talk is over before they do
            const all = [...A, ...e],
              lag = all.map((a) => a.lag);
            for (const a of all) a.lag = 1e3;
            S.stage.moves.push(() => (calm && (S.G.threats.quiet = S.G.threats.t + 0.3), !calm));
            yield [() => S.said() || seen, 20];
            all.forEach((a, i) => (a.lag = lag[i]));
            calm = 0;
            yield 25;
            if (S.free) return;
            for (const [i, a] of A.entries()) {
              if (!a.alive) continue;
              a.stop();
              walk(a, S.h, [[-6.6, f * FH, 2.6], [-6.6, f * FH, 0.4], [-5.2 - i * 1.6, f * FH, i ? 0.7 : -0.5]], 1.7, 'sneak');
              a.then(() => ((a.at = squadNear(S)(a)), (a.look = 90)));
            }
            yield 4.5;
            if (S.free) return;
            out = 1;
            if (A.some((a) => a.alive)) {
              S.say('bl.behind', { now: 1 });
              S.mark(...S.marks, mark(S, A, 'Behind the squad'));
            }
          })(),
        );
        const c = at(S, 8.7, f, 7.5),
          win = [[6.6, 7.9], [10.8, 7.9]].map(([x, z]) => S.h.w(x, f * FH + 1.7, z));
        let look = 0;
        yield () => {
          const q = S.G.q;
          if (q.dead || S.G.ops.launch.hold) return false;
          const d = win.some((p) => Math.hypot(q.p[0] - p[0], q.p[1] - p[1], q.p[2] - p[2]) < 14) && S.G.threats.clear(man.m.x, man.m.y + 1, man.m.z);
          look = d ? look + 1 / 60 : 0;
          return look > 0.5;
        };
        S.note('found');
        seen = 1;
        S.say('bl.him', { now: 1 });
        S.say('bl.keep');
        S.sq.move('stack', [], 2.6);
        S.goal('Do not hit that room. Be heard outside his window');
        S.lead(S.h, WAY.his);
        S.show(S.def.corner(S));
        S.marks = [spot(S, 8.7, f * FH + 1.8, 9.5, 'His window'), ...S.marks.slice(1)];
        let n = 0,
          slow = 0,
          told = 0;
        yield () => {
          const q = S.G.q;
          if (!e.some((a) => a.alive)) return true;
          if (q.dead) return void (n = Math.max(0, n - 0.12 / 60)); // they keep looking that way for a while
          const d = Math.hypot(q.p[0] - c[0], q.p[1] - c[1] - 1.5, q.p[2] - c[2]),
            on = e.every((a) => !a.alive || Math.cos(a.m.yaw - S.h.yaw) > 0.2);
          n = d < 20 && on ? n + 1 / 60 : Math.max(0, n - 0.12 / 60);
          if (d < 24 && !on && (slow += 1 / 60) > 6) (slow = -9), S.say('bl.closer', { now: 1 });
          if (n > 0.6 && !told) (told = 1), S.say('bl.turned', { now: 1 });
          return n > 2.4 && S.sq.still;
        };
        S.free = 1;
        S.contact = null;
        S.marks = [];
        S.goal('');
        S.note('together');
        S.m.together = 1;
        S.say('bl.now', { now: 1 });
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
        // His noise took the room. The two behind them he has to take himself: they are in the room with the other open window, and fire
        // down the corridor from its door
        if (A.some((a) => a.alive)) {
          part(S, 'behind');
          for (const [i, a] of A.entries()) {
            if (!a.alive) continue;
            a.stop();
            if (out) walk(a, S.h, [[-6.6, f * FH, 0.6], [-6.6, f * FH, 2.2]], 2.6);
            walk(a, S.h, [i ? [-9.4, f * FH, 4.2] : [-7.3, f * FH, 2.7]], 2.2, 'sneak');
            a.then(() => ((a.at = squadNear(S)(a)), (a.look = i ? 130 : 110), (a.ear = 5)));
          }
          S.contact = () => A.filter((a) => a.alive).length;
          S.fight = (q) => (q.i % 2 ? (A.find((a) => a.alive) || {}).m : null);
          S.say(out ? 'bl.behind2' : 'bl.behind', { gap: 0.2 });
          S.goal('Hit the two behind the squad');
          S.lead(S.h, WAY.behind);
          S.marks = [mark(S, A, 'Behind the squad')];
          yield () => !A.some((a) => a.alive);
          S.note('behind them');
          S.contact = S.fight = null;
          S.marks = [];
          S.goal('');
          yield 0.8;
        }
        S.say('bl.cellar');
        // and he comes along
        S.m.guest = 1;
        S.sq.q.kart = { id: 'kart', i: 9, state: 'ok', guest: 1, a: man, yaw: 0 };
        man.rest = 'idle';
        S.sq.guard(S.sq.q.kart);
        man.stop();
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
      drones: 6,
      set: (S) => S.sq.put('land'),
      *run(S) {
        const f = 1,
          h = S.h;
        part(S, 'gun');
        S.snd.music('pulse');
        S.launch = () => (S.G.sent % 3 === 2 ? from(S, 66, 0.5, 5.4, 20, 0) : from(S, 17, 58, 8.5, 15.4, 8));
        S.lead(h, WAY.gun);
        // sandbags across the corridor, and the gun behind them
        const g = new Geo().at(0, 0, 0);
        for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) g.box((i - 1.5) * 0.52 + (r % 2) * 0.12, 0.15 + r * 0.26, 0, 0.5, 0.25, 0.34, ['#8a7d5e', '#7d7152', '#93866a'][(i + r) % 3]);
        S.stage.mesh(g, [...at(S, 15.4, f, 0), h.yaw + Math.PI / 2]);
        const tube = S.stage.mesh(new Geo().at(0, 0, 0).cyl(-0.1, 0, 0, 0.045, 1.3, '#23231f', 8, 'x').box(0.35, 0, 0, 0.5, 0.16, 0.12, '#2b2b26').box(0.3, -0.16, 0.2, 0.2, 0.2, 0.24, '#4a5136'), [...h.w(15.5, FH + 1.02, 0), h.yaw]);
        S.stage.solid(...at(S, 15.4, f, 0), 2.1, 0.85, 0.4, h.yaw + Math.PI / 2);
        // one in the room at the back, one at the front window, and whoever has the gun
        const k = [foe(S, 20.4, f, -4.6, 60, { lag: 1.3 }), foe(S, 18.8, f, 5, 340, { lag: 0.8 })],
          gun = { on: null, out: 0 };
        const man = (a) => {
          gun.on = a;
          a.gun = 1;
          Object.assign(a, { lag: 1.5, spin: 1.5 });
          a.idle = sentryGun(S, a);
        };
        man(foe(S, 16.7, f, 0, 270));
        // The gun itself can be broken: that takes a hit right beside it. If only the man is gone, another one takes over.
        const w = at(S, 15.4, f, 0);
        S.stage.prop({
          name: 'Machine gun',
          x: w[0],
          y: w[1] + 0.9,
          z: w[2],
          r: 2.1,
          hit() {
            gun.out = 1;
            tube.visible = false;
            S.note('gun');
            puff(S.stage, h, 15.4, FH + 1, 0, 0.8);
            S.say('bl.gunout', { now: 1 });
          },
        });
        S.go(
          (function* () {
            for (const [x, z] of [[19.4, -4], [15.2, 5], [19.4, -4]]) {
              yield () => gun.out || !gun.on.alive;
              yield 4.6;
              if (gun.out) return;
              const a = foe(S, x, f, z, 270);
              k.push(a);
              walk(a, h, [[x, FH, z > 0 ? 0.8 : -0.8], [17, FH, 0]], 2.6);
              a.then(() => !gun.out && man(a));
              gun.on = a;
              if (x === 19.4) S.say('bl.gunnext', { old: 3 });
            }
          })(),
        );
        // what to do and where, before he has got round the house
        S.mark(() => (gun.out ? null : spot(S, 15.4, f * FH + 1.4, 0, 'Machine gun', { kind: 'goal' })));
        S.goal('Silence the gun');
        yield* breather(S, 5);
        S.contact = () => (gun.out ? 0 : gun.on.gun && gun.on.alive ? 1.7 : 0.4) + (S.sq.men.some((q) => q.a.q.length) && !gun.out && gun.on.gun && gun.on.alive ? 3 : 0);
        S.say('bl.gun', { now: 1 });
        yield 1.4;
        S.say('bl.gable');
        if (S.sq.has('myr')) S.say('bl.cross', { old: 9 });
        if (S.sq.has('rim') && S.sq.has('tinde')) S.go((function* () { yield 9; if (!gun.out && S.said()) S.say('bl.debt', { gap: 0.2 }), S.say('bl.debt2'); })());
        S.go((function* () { yield 13; if (!gun.out) S.say('bl.gable2', { old: 5 }); })());
        // They wait for it to be quiet, and go one at a time. If somebody mans it again they are caught in the corridor.
        yield () => gun.out || !gun.on.alive;
        S.say('bl.across', { now: 1 });
        // all who can still shoot at them have a mark. With nobody left it is on the ones who run
        const guard = () => S.foes.filter((a) => a.alive && a.f === f && !a.m.gone);
        S.goal({ toString: () => (gun.out ? 'Cover them while they cross' : 'Keep the gun silent while they cross') });
        S.mark(
          () => !gun.out && spot(S, 15.4, f * FH + 1.4, 0, 'Machine gun', { kind: 'goal' }),
          ...[0, 1, 2].map((i) => () => gun.out && guard()[i] && { u: guard()[i].m, up: 0.8, label: '', side: i, kind: 'goal' }),
          () => gun.out && !guard()[0] && S.sq.men[0] && { u: S.sq.men[0].a.m, up: 0.8, own: true, label: 'The squad' },
        );
        S.sq.move('hall', [...DOWN(2), [2.1, f * FH, 0.2], [2.1, f * FH, 2.6]], 3.5, 1.1);
        yield () => S.sq.still;
        S.contact = null;
        S.goal('');
        S.marks = [];
        yield 0.6;
      },
    },
    {
      id: 'wall', // the gun is silent, and that is what the letters are for. Nothing can go wrong here
      name: 'the yard',
      cp: true,
      drones: 6,
      set: (S) => S.sq.put('hall'),
      *run(S) {
        S.ph = 'wall';
        // whoever is left of them deeper in the house has run for it. In the next part there are only those one can see
        for (const e of S.foes) if (e.alive) e.m.gone = true;
        S.foes = [];
        S.snd.music('hush');
        S.launch = () => from(S, 4, 54, 10, 3, 8, 11);
        const T = tank(S);
        T.v.off = 0;
        sayEar(S, 'heavy', { now: 1 });
        S.say('bl.look');
        S.goal('Find out what is in the yard');
        S.mark(spot(S, 6, 3.5, 21, 'The yard'));
        // stops at the corner of the yard, where the crossing starts from the checkpoint too
        T.D.want = (D) => Math.min(7, Math.sqrt(4.4 * Math.max(0, 14 - D.at)));
        for (let i = 0; i < 4; i++) S.snd.clank(...at(S, 30, 0, 24), 0.7);
        // when the pilot hangs in front of the house and sees it
        const see = () => {
          const q = S.G.q;
          if (q.dead) return false;
          const c = S.h.w(3, 6, 8),
            d = Math.hypot(c[0] - q.p[0], c[1] - q.p[1], c[2] - q.p[2]),
            v = q.rotate(0, 0, -1, []),
            k = ((c[0] - q.p[0]) * v[0] + (c[2] - q.p[2]) * v[2]) / d;
          return d > 13 && d < 48 && k > 0.55 && T.D.at > 11;
        };
        yield [see, 13];
        S.say('bl.tank', { now: 1 });
        S.goal('Keep the tank in sight');
        S.marks = [];
        S.mark({ u: T.v, label: 'Tank', up: 3 });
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
      still: true, // the front of the house came down. That is their deed and not his: it is saved, and nothing says so
      drones: 7,
      set: (S) => {
        S.sq.put('hall');
        tank(S, 1);
      },
      *run(S) {
        part(S, 'open');
        S.waitT = false;
        S.snd.music('rise');
        S.launch = () => from(S, 4, 54, 9, 3, 8, 12);
        S.lead(S.h, WAY.open);
        if (!S.tank) tank(S, 1);
        const up = [],
          dn = [];
        for (const q of S.sq.men) q.a.m.dug = 0.6; // flat on the floor
        if (!S.held9) {
          for (const [x, z, y] of [[-2.4, 4.6, 0], [3.2, 3.2, 10], [8.4, 4.2, 350]]) up.push(foe(S, x, 2, z, y, { lag: 0.8 }));
          for (const [x, z, y] of [[-3, 3.6, 0], [1.6, 3, 0], [6.6, 3.4, 340], [9.6, 2.6, 300]]) dn.push(foe(S, x, 0, z, y, { lag: 0.8 }));
        } else for (const a of alive(S)) (a.f === 2 ? up : dn).push(a);
        S.held9 = null;
        sayEar(S, 'above', { now: 1 });
        S.say('bl.stairs');
        S.goal('Stop them on the floors above and below');
        const any = (l, m) => () => l.some((a) => a.alive) && m;
        S.mark(any(up, spot(S, 3, 2 * FH + 1.6, 7, 'Above them')), any(dn, spot(S, 3, 1.6, 7, 'Below them', { side: 1 })));
        yield 1.2;
        // they collect themselves, and then they start on whoever is out on the rubble
        const all = [...up, ...dn],
          bare = () => S.sq.men.filter((q) => q.out === 1);
        for (const a of all) (a.at = () => (bare()[0] ? bare()[0].a.m : squadNear(S)(a)())), (a.wide = 1.2);
        // those who hear the drone turn to it, and leave the squad alone for as long as it is there
        const l = S.sq.men.sort((a, b) => b.a.slow - a.a.slow || a.i - b.i);
        // That covers those who are on their way, but it does not clear the way: while the rest wait for him to hit somebody, each of them
        // turns round for so long, and then he knows what it is and goes on with the squad
        const BORED = [10, 8, 6][level(S)];
        let wise = 0;
        S.stage.moves.push((dt = 1 / 60) => {
          for (const a of all) if (S.waitT && a.alive && a.hears && (a.fed = (a.fed || 0) + dt) > BORED) (a.ear = 0), wise++ || (S.note('they know the noise'), S.say('bl.wise', { now: 1 }));
          return S.beat.id !== 'open' || S.failing || !S.toll;
        });
        S.toll = toll(S, () => all.filter((a) => a.alive && !a.hears).length, l);
        S.fight = (q) => (q.i % 2 ? null : (alive(S)[(q.i >> 1) % Math.max(1, alive(S).length)] || {}).m);
        S.go(
          (function* () {
            yield 15;
            // two more come out on the floor above those
            for (const [x, z, y] of [[-2.2, 4.4, 0], [8, 4.4, 0]]) {
              const a = foe(S, x, 3, z - 2.6, y, { lag: 0.8, at: all[0].at, wide: 1.2 });
              walk(a, S.h, [[x, 3 * FH, z]], 1.6, 'sneak');
              all.push(a);
              up.push(a);
            }
            S.say('bl.top', { now: 1 });
          })(),
        );
        yield 2.6;
        // one after the other down the rubble, those who limp last
        S.say('bl.climb');
        // Three get down on the surprise. The others stay flat until he has thinned out those who fire: being there is not enough
        const NEED = 2,
          fell = () => Math.min(NEED, all.filter((a) => !a.alive).length);
        S.G.obj = [['Hit those who fire at the rubble', () => (fell() < NEED ? `<br>${fell()} of ${NEED} before the rest can go` : '')]];
        for (const [i, q] of l.entries()) {
          if (!q.a.alive) continue;
          if (i === 3 && fell() < NEED) {
            S.waitT = S.t;
            yield () => fell() >= NEED;
            S.waitT = false;
          }
          down(S, q);
          yield 3.1;
        }
        yield [() => S.sq.men.every((q) => q.out === 2), 14];
        S.toll = S.contact = S.fight = null;
        S.marks = [];
        S.goal('');
        yield 1.6;
      },
    },
    {
      id: 'cross',
      name: 'the crossing',
      cp: true,
      drones: 5,
      set: (S) => {
        S.sq.put('hall');
        tank(S, 1);
        for (const q of S.sq.men) down(S, q, true);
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
        S.G.threats.quiet = S.G.threats.t + 90;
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
    D.facts.block9 = S.sq ? S.sq.men.filter((q) => !q.guest).length : 0;
  },
  report(S) {
    const n = Object.keys(S.m.lost).length,
      k = S.sq.men.filter((q) => !q.guest).length;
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
      puff(S.stage, S.h, ...p, 0.16, INDOOR);
    }
  };
}
// Covers the front of the house from the side of the yard. Straight in towards the window he has the bus and the trees in the way.
function yardGun(S, a) {
  const m = a.m,
    G = S.G;
  let t = 0,
    see = false;
  a.idle = (dt, drone) => {
    m.pose = m.s = 'kneel';
    if (!drone.active) return;
    const p = drone.p,
      d = Math.hypot(p[0] - m.x, p[1] - m.y - 1.2, p[2] - m.z),
      l = S.h.w(-6.6, 0, 0),
      c = Math.cos(S.h.yaw),
      s = Math.sin(S.h.yaw),
      off = Math.abs((p[0] - l[0]) * c - (p[2] - l[2]) * s);
    if ((t -= dt) < 0) (t = 0.15), (see = d < 75 && off > 6.5 && G.threats.clear(m.x, m.y + 1.2, m.z));
    m.yaw += clamp(wrap(Math.atan2(p[0] - m.x, p[2] - m.z) - m.yaw), -2 * dt, 2 * dt);
    if (d < 75 && off > 6.5) m.burst += G.threats.engage(m, 'mg', m.x + Math.sin(m.yaw), m.y + 1.15, m.z + Math.cos(m.yaw), see, dt) || 0;
  };
}
// splinters and dust in the corridor as long as somebody shoots
function* wear(S) {
  for (;;) {
    if (S.near > 0 && S.ph === 'door') puff(S.stage, S.h, rr(-16, -14), 3 * FH + rr(0.6, 2.4), 1.2, 0.14, INDOOR);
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
  boom(S, v, c[0], c[1], c[2], 1.3);
  for (const p of [[-5, 3.4], [9, 8], [2, 11]]) S.G.fx.blast(...h.w(p[0], p[1], 8.4), 0.6);
  yield 0.12;
  // from here it is another house
  S.down();
  S.h = S.houses.torn;
  S.down = raise(S.stage, S.h);
  S.fell = true;
  fall(S.stage, S.h, { land: (c) => R() < 0.3 && S.snd.thunk(...S.h.w(c.x, c.y, c.z)) });
  for (let i = 0; i < 8; i++) puff(S.stage, S.h, rr(-6, 12), rr(2, 9), rr(8.4, 9.5), 0.8);
  // those who stand on the floors above and below
  for (const [x, z, y] of [[-2.4, 4.6, 0], [3.2, 3.2, 10], [8.4, 4.2, 350]]) foe(S, x, 2, z, y, { lag: 0.8 });
  for (const [x, z, y] of [[-3, 3.6, 0], [1.6, 3, 0], [6.6, 3.4, 340], [9.6, 2.6, 300]]) foe(S, x, 0, z, y, { lag: 0.8 });
  S.held9 = 1;
  // everybody stands still and looks out
  for (const a of S.foes) a.stop().pose('kneel', 0.9).pose('idle', 9.8);
  for (const q of S.sq.men) {
    q.a.stop();
    q.a.pose('prone', rr(1, 1.7)).then((a) => (a.m.yaw = turn(S.h, 0)));
    q.a.pose('kneel', rr(0.6, 1.2)).pose(q.i % 3 ? 'idle' : 'kneel', 2.6);
  }
  S.G.threats.quiet = S.G.threats.t + 9.6; // as long as they talk
  for (let i = 0; i < 26; i++) {
    // first along the top, where it lets go. Then the ground takes it
    for (let k = 0; k < (i < 8 ? 1 : 4); k++) i < 8 ? puff(S.stage, S.h, rr(-9, 14), rr(9, 13), rr(7.4, 8.4), 0.45) : puff(S.stage, S.h, rr(-10, 15), rr(-0.5, 2.5), rr(8, 14), 1.25);
    yield 0.075;
  }
  // and then nothing
  yield 1.9;
  S.hush = false;
  S.say('bl.wall', { gap: 0.5 });
  S.say('bl.see', { gap: 0.4 });
  over(S);
  S.say('bl.red', { gap: 0.3 });
  S.say('bl.forpilot', { gap: 0.2 });
  yield S.said;
}

// The red light hangs past the corner of the house, outside where he flies, and shows the tank where they are. It is only seen: the tank would come anyway
function over(S) {
  if (!S.red.on && !S.red.met && !S.m.tank) S.red.show(S.h.w(-44, 8.5, 14));
}

// ---- the crossing ----
// where they lie, in the shadow of something, seen from where the tank stands. n: what is said when they get there
const COVER = [
  { at: [-10.8, 12.4], s: [2, 2.1], hp: 2 },
  { at: [-3.9, 20], s: [0.7, 3.4], hp: 2, n: 'bl.cover', by: [-1.4, 20.2] },
  { at: [-5.1, 28.4], s: [0.7, 2.4], hp: 2, n: 'bl.cover2', by: [-3.6, 28.6] },
  { at: [-9, 33.8], s: [0.9, 1.3], hp: 2, n: 'bl.cover3', by: [-5.4, 34] },
  { at: [LAMP[0], LAMP[2] + 1], s: [0.7, 0.8], hp: 99 },
];
const place = (k, i) => {
  const c = COVER[k];
  return [c.at[0] + (((i * 7) % 9) / 4 - 1) * c.s[0], c.at[1] + (i / 4 - 1) * c.s[1]];
};
// down the rubble to the first cover. now: he is already there
function down(S, q, now) {
  const p = place(0, q.i),
    a = q.a.stop();
  q.out = 1;
  a.m.dug = 0.6;
  if (now) {
    const w = S.h.w(p[0], 0, p[1]);
    Object.assign(a.m, { x: w[0], z: w[2], floor: undefined, y: S.stage.h(w[0], w[2]) });
    q.out = 2;
  } else {
    walk(a, S.h, [[1.2, FH, 5], [1.4, FH + 0.2, 8.2], [0.6, 2.3, 11.6], [-1.5, null, 15], [-6.5, null, 14.6], [p[0], null, p[1]]], 3.6);
    a.then(() => (q.out = 2));
  }
  q.yaw = Math.PI / 3;
  a.idle = () => (a.m.pose = a.m.s = q.i % 3 ? 'kneel' : 'prone');
}
const CREEP = 1.05; // metres per second. This is the time they have
function* crossing(S) {
  const sq = S.sq,
    h = S.h,
    G = S.G;
  part(S, 'cross');
  over(S);
  S.snd.music('rise');
  const T = { v: S.tank, D: S.tank.driver },
    v = T.v;
  v.d.range = 46;
  S.launch = () => from(S, -44, 25, 8, 20, 26, 14);
  S.lead(h, WAY.cross(S));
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
  for (let i = 0; i < 4; i++) {
    const a = S.stage.man(v.x, v.z, {});
    S.foes.push(a);
    f.push(a);
    const s = [-1.5, 1.5, -2.6, 2.6][i],
      d = [6, 6.6, 9.5, 10.4][i];
    sentry(S, a, { reach: 30, ear: 24 });
    a.lag = 0.7;
    a.wary = 9;
    a.nerve = 0.5;
    a.stay = 1;
    a.far = 30;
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
  S.goal('Get behind the tank before it is round the shed');
  S.mark({ u: v, label: 'Tank', up: 3.4 }, spot(S, LAMP[0], 3.6, LAMP[2], 'Cellar', { side: 1, own: 1 }));
  S.say('bl.lamp', { now: 1 });
  S.say('bl.cage');
  S.say('bl.eyes');
  yield* breather(S, 3);
  T.D.want = CREEP * pace(S);
  S.warned = 0;
  let run = 0, // seconds left of a run
    load = 7, // until it can fire again
    sit = 0,
    told = 0;
  const hp = COVER.map((c) => c.hp);
  S.contact = () => {
    const n = v.alive ? (v.sees === 'you' || v.off > 0.5 ? 0 : run > 0 ? 5 : 1.1) : 0;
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
    if (S.again || S.failing) continue;
    // round the shed, and there is nothing between it and them
    if (v.alive && T.D.done) {
      fail(S, 'cross');
      continue;
    }
    if (S.tankHit) {
      const z = S.tankHit;
      S.tankHit = null;
      // struck in the right place and still alive: the picture says DAMAGED, and there is nothing to correct
      if (v.alive && z !== 'rear') S.say(z === 'net' ? 'bl.cageheld' : z === 'side' ? 'bl.again' : 'br.armour', { old: 3 });
    }
    if (!v.alive && !S.m.tank) {
      S.m.tank = 1;
      S.note('tank');
      S.say('bl.burns', { now: 1 });
      S.red.go([0.3, 0.5, 1]); // nobody left to show the way
      S.mark(spot(S, LAMP[0], 3.6, LAMP[2], 'Cellar', { side: 1, own: 1 }));
      S.goal('Cover them the last stretch');
      load = 1e9;
    }
    if (v.alive && !G.q.dead && T.D.at > T.D.len * 0.6 && !S.warned) (S.warned = 1), S.say('bl.round', { now: 1 });
    run -= 0.1;
    load -= 0.1;
    if (sq.men.some((q) => q.a.q.length)) continue;
    if (!sit && COVER[S.k].n && S.said()) S.say(COVER[S.k].n, { old: 2 });
    sit += 0.1;
    const you = v.alive && v.sees === 'you' && !G.q.dead;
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
      S.hold = Math.max(0, S.hold - (hp[S.k] > 0 ? 0.36 : 0.6));
      S.note('cover');
      if (hp[S.k] === 1) S.say('bl.shot', { old: 2 });
      for (const q of sq.men) q.a.T.down = 1;
      // it takes a while to load, so that is a chance too
      if (sit > 5 && S.k < 3) yield 0.7, go();
      continue;
    }
    if (S.k === 3 && v.alive) continue; // the last stretch is open ground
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
