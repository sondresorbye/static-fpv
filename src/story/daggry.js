// 2. Daggry. Dawn in thick fog, six minutes. The script is in docs/kampanje.md.
import { roadX } from '../world.js';
import { clamp, Geo } from '../util.js';
import { word, Word, SQUAD, CREW } from './crew.js';
import { rr, R, pick, attack } from './stage.js';
import { bags, boxes, hulk } from './sets.js';
// the sky behind the fog: clear, the sun low in the north-east, behind those who come
const DAWN = { top: [0.09, 0.17, 0.34], hor: [0.86, 0.6, 0.38], air: [0.6, 0.45, 0.33], sun: [1, 0.72, 0.44], sky: [0.76, 0.84, 1], i: 5, h: 1.1, fog: 0.0012, cov: 0, cum: 0, wisp: 1, cl: [0.25, 0.2], az: -0.6, el: 0.17, wind: 0.8, turb: 0.12, exp: 1.3, sat: 1.05 };
const F = {
  // blue-grey before sunrise. d: 3 / metres you can see. murk: how far they see you
  blue: { sun: [1, 0.8, 0.6], i: 0, sky: [0.62, 0.78, 1], h: 0.4, fog: [0.1, 0.13, 0.165], d: 0.035, mist: 1, exp: 1.25, murk: 62, wind: 0.8, turb: 0.1 },
  // smoke on top of the fog
  white: { sky: [0.74, 0.85, 1], h: 0.5, fog: [0.19, 0.215, 0.24], d: 0.039, mist: 1, exp: 1.25, murk: 56 },
  grey: { sky: [0.78, 0.86, 1], h: 0.62, fog: [0.24, 0.255, 0.27], d: 0.034, exp: 1.25, murk: 64 },
  // the sun is up somewhere behind it
  glow: { sun: [1, 0.72, 0.44], i: 0.5, sky: [0.92, 0.88, 0.86], h: 0.75, fog: [0.5, 0.385, 0.275], d: 0.03, mist: 1, exp: 1.25, murk: 70, wind: 0.6 },
  lift: { i: 4.3, sky: [0.8, 0.85, 1], h: 0.8, fog: [0.5, 0.335, 0.205], d: 0.0032, mist: 0.14, exp: 1.25, murk: 240, wind: 3, turb: 0.25 },
  morning: { i: 5, h: 0.9, fog: [0.46, 0.33, 0.22], d: 0.0013, mist: 0, exp: 1.3, murk: 1e9, wind: 2.6, turb: 0.15 },
};
const tz = (x) => 430 + 26 * Math.sin(x * 0.006), // our trench
  BACK = 491, // the second position
  LO = [-14, 362],
  PIT = [-43, 397], // where Siv and Berg are stuck
  NEST = [-86, 349],
  // where they stand in the trench, and behind the sandbags
  POST = { rim: [-38, 2], tinde: [-27, 5], vik: [-8, 9], myr: [12, 14], eik: [24, 21], siv: [47, 26], ask: [58, 54], berg: [70, 60], lo: [2, 66] },
  dist = (a, b) => Math.hypot(a.x - (b.x ?? b[0]), a.z - (b.z ?? b[2] ?? b[1]));

// ---- our own ----
class Squad {
  constructor(S) {
    this.S = S;
    this.q = {};
    this.t = 0;
    this.hot = 0;
    for (const id of SQUAD) if (S.mem.alive(id, 'daggry') && !S.m.lost[id]) this.q[id] = { id, state: 'ok', sup: 0 };
  }
  line(x) {
    return this.S.m.line === 2 ? BACK : tz(x);
  }
  spot(id) {
    const p = POST[id];
    return this.S.m.line === 2 ? [p[1], BACK + 1.1 + (id.length % 2) * 0.4] : this.seat(p[0]);
  }
  // the bottom of the trench near this x
  seat(x) {
    const L = this.S.G.world.ownLine;
    for (let i = 1; i < L.length; i++)
      if (L[i][0] >= x) {
        const t = (x - L[i - 1][0]) / (L[i][0] - L[i - 1][0]);
        return [x, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t];
      }
    return [x, tz(x)];
  }
  put(id, at) {
    const q = this.q[id];
    if (!q) return null;
    const p = at || this.spot(id);
    q.a = this.S.stage.man(p[0], p[1], { own: 1, trench: !at && this.S.m.line !== 2 ? 1 : undefined, yaw: Math.PI, id });
    q.a.m.name = CREW[id].name;
    q.a.m.dug = at ? 0.72 : 0.42;
    if (!at) this.guard(q);
    return q;
  }
  fill(...except) {
    for (const id in this.q) if (!except.includes(id)) this.put(id);
  }
  get men() {
    return Object.values(this.q).filter((q) => q.a && q.a.alive && q.state !== 'dead');
  }
  get fit() {
    return this.men.filter((q) => q.state === 'ok');
  }
  targets() {
    return this.men.map((q) => q.a.m);
  }
  guard(q) {
    const a = q.a,
      m = a.m,
      S = this.S;
    m.trench = this.S.m.line !== 2 ? 1 : undefined;
    a.idle = (dt) => {
      // up on the step when he fires, down on the floor when he does not
      if (m.trench) m.y += (S.stage.h(m.x, m.z) + (q.sup > 1.1 || q.state === "hurt" ? 0 : 0.85) - m.y) * Math.min(1, dt * 6);
      if (q.state === 'hurt') {
        m.pose = m.s = 'hurt';
        return;
      }
      if (a.T.down > 0) {
        a.T.down -= dt;
        q.sup = Math.max(q.sup, 0.8);
      }
      q.sup -= dt;
      if (q.sup > 1.1) {
        m.pose = m.s = m.trench ? 'prone' : 'kneel'; // prone in a trench is down on the floor of it
        return;
      }
      q.look = (q.look || 0) - dt;
      if (q.look < 0) {
        q.look = rr(0.5, 1.1);
        let b = null,
          bd = S.see;
        for (const e of S.U.men) {
          if (!e.alive || e.own || e.gone || e.yields) continue;
          const d = Math.hypot(e.x - m.x, e.z - m.z);
          if (d < bd && e.z < m.z + 14) (bd = d), (b = e);
        }
        q.tgt = b;
      }
      if (q.tgt && q.tgt.alive && !S.cease) {
        m.pose = m.s = m.trench || !(q.id.length % 2) ? 'aim' : 'kneel';
        const n = a.fire(q.tgt, dt, 1, 1.5);
        if (n && q.id === 'myr') m.f = m.fb % 11 ? 0.075 : rr(0.7, 1.5);
        if (n && R() < 0.0052 * (1 + S.tries * 0.35) * (q.id === 'ask' ? 5 : 1)) (q.tgt.alive = false), (q.tgt.by = 'own'), S.note('ours');
      } else {
        m.pose = m.s = S.cease ? 'idle' : 'aim';
        m.tgt = null;
        m.yaw += clamp(Math.PI + Math.sin(S.t * 0.4 + m.x) * 0.5 - (m.yaw < 0 ? m.yaw + 6.283 : m.yaw), -dt, dt);
      }
    };
  }
  // somebody is hit. He can be saved: the medic gets to him, if it calms down in time
  hit(id, why) {
    const q = this.q[id],
      S = this.S;
    if (!q || q.state !== 'ok' || !q.a || !q.a.alive) return;
    q.state = 'hurt';
    q.bleed = 42;
    q.a.stop();
    S.note('hit ' + id);
    S.say(id === 'siv' ? 'eik' : pick(this.fit.filter((e) => ['eik', 'siv', 'vik'].includes(e.id)).map((e) => e.id)) || 'eik', id === 'siv' ? 'Siv er truffet.' : `${CREW[id].name} er truffet.`, { old: 5 });
    S.go(this.help(q), true);
  }
  *help(q) {
    const S = this.S;
    yield 1.2;
    while (q.state === 'hurt') {
      const d = this.q.siv && this.q.siv.state === 'ok' && this.q.siv.a.alive && !this.q.siv.busy ? this.q.siv : this.q.vik && this.q.vik.state === 'ok' && !this.q.vik.busy && q.id !== 'vik' ? this.q.vik : null;
      if (!d || d === q || S.noHelp) {
        q.bleed -= 1;
        if (q.bleed < 0) return this.lose(q.id);
        yield 1;
        continue;
      }
      d.busy = q;
      const m = q.a.m;
      d.a.stop().go(m.x + 0.8, m.z + 0.2, 3.6).face(m.x, m.z).pose('tend', 9);
      const ok = yield [() => (d.a.q.length === 0 || d.state !== 'ok'), 26];
      d.busy = null;
      if (ok && d.state === 'ok') {
        q.state = 'patched';
        S.say(d.id, `${q.a.m.name} er forbundet. Han klarer seg.`, { old: 7 });
        const p = this.spot(d.id);
        d.a.stop().go(p[0], p[1], 3.4);
        q.a.idle = () => (q.a.m.pose = q.a.m.s = 'hurt');
        return;
      }
    }
  }
  lose(id) {
    const q = this.q[id],
      S = this.S;
    if (!q || q.state === 'dead') return;
    q.state = 'dead';
    S.m.lost[id] = 1;
    if (q.a && q.a.m.alive) q.a.m.alive = false;
    S.note('lost man ' + id);
    if (id !== 'lo') S.say('eik', `Vi har mistet ${CREW[id].name}.`, { gap: 1.2 });
  }
  // the danger of standing there: those who are close and fire, and those who are in the trench
  press(dt) {
    const S = this.S;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.5;
    // your own load took him
    for (const q of Object.values(this.q))
      if (q.a && !q.a.m.alive && !q.a.m.gone && q.state !== 'dead') {
        q.state = 'dead';
        S.m.lost[q.id] = 1;
        S.m.own = (S.m.own || 0) + 1;
        S.note('own man ' + q.id);
        if (q.id !== 'lo') S.say('eik', `Det var ${CREW[q.id].name}. Det var vår egen.`, { now: 1, gap: 2 });
      }
    if (S.cease) return;
    let n = 0,
      c = null,
      cd = 1e9;
    for (const m of S.U.men) {
      if (!m.alive || m.own || m.gone || m.yields) continue;
      const d = this.line(m.x) - m.z;
      if (d < 46 && d > -40) {
        n += d < 4 ? 6 : d < 20 ? 1.6 : 1;
        if (d < cd) (cd = d), (c = m);
      }
    }
    this.hot += (n - this.hot) * 0.1;
    if (!c) return;
    for (const q of this.men) if (Math.abs(q.a.m.x - c.x) < 22 && R() < 0.05 * n) q.sup = Math.max(q.sup, rr(0.8, 2.2));
    if (R() < (0.0032 / (1 + S.tries * 0.4)) * n * (S.G.set.danger === 2 ? 1.5 : S.G.set.danger === 1 ? 1 : 0.5)) {
      const l = this.fit.filter((q) => q.id !== 'eik' && !(q.id === 'siv' && this.fit.length > 4)).sort((a, b) => dist(a.a.m, c) - dist(b.a.m, c));
      if (l.length && dist(l[0].a.m, c) < 60) this.hit(l[0].id);
    }
  }
  // run to the sandbags by the road, or walk home again
  move(line, sp = 5.2) {
    const S = this.S;
    S.m.line = line;
    for (const q of this.men) {
      const m = q.a.m,
        p = this.spot(q.id);
      m.trench = undefined;
      if (q.state !== 'ok') {
        // nobody is left behind
        q.a.stop().go(p[0], p[1] + 1.5, sp * 0.62).then(() => (m.trench = line === 1 ? 1 : undefined));
        const s = q.state;
        q.state = 'ok';
        q.a.then(() => (q.state = s === 'patched' ? 'patched' : 'hurt'));
        continue;
      }
      q.sup = 0;
      q.a.stop().wait(rr(0, 1)).go(p[0], p[1], sp * rr(0.92, 1.05)).then(() => (m.trench = line === 1 ? 1 : undefined));
    }
  }
}

// ---- them ----
// a man who goes for our line
function foe(S, x, z, o = {}) {
  const a = S.stage.man(x, z, { yaw: 0, g: o.g ?? 0 });
  S.foes.push(a);
  const X = o.x ?? clamp(x + rr(-16, 16), -48, 92);
  attack(a, {
    to: [X, S.sq.line(X) + 1],
    line: (x) => S.sq.line(x) - 1.4,
    mates: () => S.sq.targets(),
    reach: 60,
    sp: o.sp || rr(4.1, 5),
    cover: o.cover,
    nerve: o.nerve ?? 0.4,
    far: 74,
    in: into(S),
    ...o,
  });
  return a;
}
// he is over the edge
const into = (S) => (a) => {
  const m = a.m;
  if (a.inside) return;
  a.inside = true;
  S.breach++;
  S.note('breach');
  m.trench = S.m.line !== 2 ? 1 : undefined;
  if (S.breach === 1) S.say('eik', S.m.line === 2 ? 'De er ved sekkene.' : 'De er i graven. Til venstre for Myr.', { old: 4 });
  let t = 0;
  a.idle = (dt, dr) => {
    t += dt;
    const l = S.sq.fit.sort((p, q) => dist(p.a.m, m) - dist(q.a.m, m))[0];
    if (l) a.fire(l.a.m, dt, 0, 0.8);
    m.pose = m.s = 'aim';
    if (t > 3.5 && R() < dt * 0.2 * (1 + S.tries * 0.35)) (m.alive = false), (m.by = 'own'); // our own deal with some of them
  };
};
const alive = (S) => S.foes.filter((a) => a.alive);
// What the ear can tell: roughly where the nearest of them is. Better when Lo is at the post than when he is not.
function ear(S, list, label, err) {
  let t = 0,
    at = null;
  return () => {
    const l = (typeof list === 'function' ? list() : list).filter((u) => u.alive && !u.gone);
    if (!l.length) return null;
    const q = S.G.q.p,
      n = l.slice().sort((a, b) => dist(a, q) - dist(b, q))[0],
      d = dist(n, q);
    // close enough to be seen: then it is what you see
    if (d < Math.min(48, S.see * 0.62) || S.see > 150) return { u: n, label: S.see > 150 ? label : '' };
    if (!at || S.t - t > 2.1) {
      t = S.t;
      const e = (err ?? 8) * (S.m.lost.lo ? 1.7 : 1);
      at = { x: n.x + rr(-e, e), z: n.z + rr(-e, e) * 0.6, t: 0 };
    }
    return { x: at.x, y: S.G.world.base(at.x, at.z) + 2.5, z: at.z, r: 14, label, t: S.t - t };
  };
}
const units = (l) => l.filter((a) => a.alive).map((a) => a.m);
// a lorry or a carrier with its lamps on, and men in it. They jump off when it stops.
function carrier(S, type, pts, n, o = {}) {
  const s = S.stage,
    v = S.U.vehicle(type, pts[0][0], pts[0][1], 0),
    d = s.drive(v, pts, { sp: 5, want: o.sp || 8, acc: 2.4, dec: 5, bounce: 1.1 }),
    c = { v, d, men: [], out: false };
  S.lamps.push(v);
  v.d = { ...v.d, range: 74 };
  for (let k = 0; k < n; k++) {
    const a = s.man(v.x, v.z, {});
    if (type === 'lorry') a.ride(v, k % 2 ? 0.62 : -0.62, 1.24, -0.2 - ((k / 2) | 0) * 1.35, k > n - 3 ? 'kneel' : 'sit', k > n - 3 ? 0 : k % 2 ? -1.57 : 1.57);
    else a.ride(v, k % 2 ? 0.7 : -0.7, 1.62, -0.4 - ((k / 2) | 0) * 1.1, 'kneel');
    if (k === n - 1 && o.gun) a.m.shotgun = 1;
    S.foes.push(a);
    c.men.push(a);
  }
  const off = () => {
    if (c.out) return;
    c.out = true;
    for (const a of c.men) {
      if (!a.alive) continue;
      const X = clamp(v.x + rr(-24, 24), -48, 92);
      attack(a.off(), { to: [X, S.sq.line(X) + 1], line: (x) => S.sq.line(x) - 1.4, mates: () => S.sq.targets(), reach: 60, sp: rr(4.1, 5), nerve: 0.4, far: 74, in: into(S) });
    }
    o.off && o.off(c);
  };
  d.end = () => {
    S.snd.clank(v.x, v.y + 1, v.z, 0.8);
    off();
    v.rev = 0.15;
  };
  c.off = off;
  return c;
}
// ---- fog, flares, sound ----
function flare(S, x, z, o) {
  S.snd.thunk(24, 3, tz(24));
  S.sky.flare(x, z, o);
  S.note('flare');
  S.go(
    (function* () {
      yield 1.6;
      S.snd.hiss(x, 60, z, 6);
    })(),
    true,
  );
}
function smoke(S, x0, x1, z, sec) {
  let t = 0,
    a = 0;
  S.stage.moves.push((dt) => {
    t += dt;
    a += dt * 9;
    while (a > 1) {
      a--;
      const x = rr(x0, x1);
      S.G.fx.emit(x, S.G.world.base(x, z) + 0.5, z + rr(-6, 6), rr(-0.6, 0.6), rr(0.5, 1.5), rr(-0.4, 1), 1.6, rr(7, 11), rr(7, 12), [0.4, 0.42, 0.44], [0.5, 0.52, 0.54], 0.4, { drag: 0.5, wind: 0.5, g: -0.04, fade: 0.2 });
    }
    return t > sec;
  });
}
// what is said between the orders, when nobody has said anything for a while
function* chat(S, lines) {
  const l = lines.slice();
  while (l.length) {
    yield 1;
    if (S.q.length || S.talk > -4.5 || S.cease) continue;
    const [who, text] = l.shift();
    if (S.sq.q[who] && S.sq.q[who].state !== 'ok') continue;
    S.say(who, text, { old: 2 });
  }
}
function* war(S) {
  // shouts, steel and single shots out there, never the same twice
  while (true) {
    yield rr(0.7, 2.1);
    if (S.cease) continue;
    const l = alive(S);
    if (l.length && R() < 0.8) {
      const m = pick(l).m;
      S.snd.shout(m.x, m.y + 1.6, m.z, false);
    } else if (S.sq.men.length && R() < 0.6) {
      const m = pick(S.sq.men).a.m;
      S.snd.shout(m.x, m.y + 1.6, m.z, true, undefined, 0.4);
    }
    if (R() < 0.3) S.snd.clank(rr(-60, 90), 4, rr(270, 330), 0.35);
  }
}
const lamps = (S) => {
  const g = S.sky.glow,
    n = S.G.world,
    fog = clamp(n.scene.fog.density / 0.025, 0.12, 1); // halos need fog
  for (const v of S.lamps) {
    if (!v.alive || v.dark) continue;
    const s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      L = v.d.size[2] / 2 + 0.1,
      f = S.G.cam.position,
      // brighter when they point at you, and not so bright up close that the car behind them is gone
      k = clamp(dist(v, { x: f.x, z: f.z }) / 34, 0.3, 1) * clamp(((f.x - v.x) * s + (f.z - v.z) * c) / (dist(v, { x: f.x, z: f.z }) || 1), 0.12, 1);
    for (const e of [-0.85, 0.85]) {
      g.add(v.x + s * L + c * e, v.y + 1.25, v.z + c * L - s * e, 0.55, [7 * k, 6.4 * k, 4.6 * k], 0.3);
      g.add(v.x + s * (L + 2) + c * e, v.y + 1.1, v.z + c * (L + 2) - s * e, 4.5, [0.4 * k * fog, 0.37 * k * fog, 0.28 * k * fog], 0.34);
    }
  }
  for (const f of S.fires) {
    const k = clamp(S.G.world.scene.fog.density / 0.03, 0.1, 1) * (0.85 + 0.15 * Math.sin(S.t * 13 + f.x) + 0.1 * Math.sin(S.t * 29)) * (f.k || 1);
    g.add(f.x, f.y + 1.2, f.z, 7, [0.8 * k, 0.33 * k, 0.09 * k], 0.27);
    g.add(f.x, f.y + 0.6, f.z, 1.6, [3.6 * k, 1.5 * k, 0.35 * k], 0.4);
  }
  // torches: one man in every second pair has one
  for (const a of S.foes)
    if (a.torch && a.alive) {
      const m = a.m,
        q = m.yaw + 0.5 * Math.sin(S.t * 0.9 + m.ph * 9),
        k = clamp((dist(m, S.G.q.p) - 6) / 34, 0.12, 1);
      g.add(m.x + Math.sin(q) * 0.5, m.y + 1.15, m.z + Math.cos(q) * 0.5, 0.32, [4 * k, 4 * k, 3.3 * k], 0.36);
      g.add(m.x + Math.sin(q) * 3, m.y + 0.6, m.z + Math.cos(q) * 3, 2.6, [0.3 * k, 0.3 * k, 0.25 * k], 0.5);
    }
  if (S.dug) g.add(15, n.height(15, 426) + 0.7, 426.5, 1.1, [1.1 * fog, 0.6 * fog, 0.2 * fog], 0.4);
};

// how it is where the mission begins, and at every checkpoint
function field(S) {
  const s = S.stage,
    W = S.G.world,
    g = new Geo();
  // the second position: two walls of sandbags on each side of the road, a cart, boxes
  bags(s, -4, BACK, 14, BACK - 1, 4, g);
  bags(s, 17, BACK, 35, BACK - 1.5, 4, g);
  bags(s, 50, BACK - 1, 69, BACK, 4, g);
  boxes(s, [[8, BACK + 3, 0.3, 1.0, 0.45, 0.7, '#5f5b3b'], [8.2, BACK + 3, 0.5, 0.9, 0.4, 0.6, '#6e6140', 0.45], [25, BACK + 2.6, -0.2, 1.2, 0.4, 0.6, '#4a5136'], [57, BACK + 3, 0.8, 1.0, 0.45, 0.7, '#5f5b3b']], g);
  // the listening post: a low ring around a hole
  bags(s, LO[0] - 2.4, LO[1] - 1.9, LO[0] + 2.2, LO[1] - 2.2, 2, g);
  // ammunition along our trench, and a roof over the wounded
  boxes(s, [-33, -2, 18, 52, 66].map((x, i) => [x, tz(x) + 5.5, i, 0.9, 0.4, 0.55, i % 2 ? '#6e6140' : '#5f5b3b']), g);
  // a machine gun of our own
  g.at(12, W.height(12, tz(12) - 2.6) + 0.9, tz(12) - 2.7, Math.PI, 0.02).cyl(0, 0, 0.5, 0.035, 1.1, '#1f201d', 8, 'z').box(0, 0, -0.1, 0.12, 0.17, 0.7, '#2a2b27');
  bags(s, 10.6, tz(12) - 3.3, 13.4, tz(12) - 3.3, 3, g);
  s.mesh(g);
  const w = hulk(s, 'ifv', roadX(374) + 1, 374, 0.5, 0);
  s.burn(w.x, w.z, 1, w.y + 1.6, 1e9, 7);
  S.fires = [{ x: w.x, y: w.y + 1.2, z: w.z }];
  hulk(s, 'lorry', -52, 338, 2.2, 0.35);
  hulk(s, 'uaz', 71, 361, 1.2, 0);
  S.lamps = [];
  S.foes = [];
  S.breach = 0;
  S.cease = false;
  S.dug = true;
  S.noHelp = false;
  S.see = 72;
  S.all = [];
}
// fewer of them each time you have to fly it again
const few = (S, n) => Math.max(1, Math.round(n / (1 + S.tries * 0.35)));
const over = (S) => S.foes.filter((a) => a.alive && a.inside).length;
// What it takes to hold: too many in the trench, and they go back to the sandbags. Too many there, and it is the checkpoint.
function* hold(S) {
  while (true) {
    yield 0.4;
    if (S.cease) continue;
    if (over(S) < 5 && S.sq.fit.length > 2) continue;
    if (S.m.line === 2) {
      S.retry('eik', 'Vi får dem ikke ut. Én gang til, Terne, før de kommer hit.');
      return;
    }
    S.say('eik', 'Vi er for få her. Tilbake til veien. Alle.', { now: 1 });
    S.note('fall back');
    S.sq.move(2);
    S.goal('Dekk dem mens de trekker seg ut');
    for (const a of alive(S)) if (!a.on && a.m.z > 372) (a.inside = false), regroup(S, a);
    S.breach = 0;
    yield 9;
    S.say('eik', 'Vi ligger bak sekkene. Hit, men ikke lenger.', { old: 5 });
    S.goal(S.aimText || '');
  }
}
// those who took the trench catch their breath, and come on
function regroup(S, a) {
  const X = clamp(a.m.x + rr(-10, 10), -2, 68);
  a.stop().wait(rr(6, 15), 'kneel');
  a.m.trench = undefined;
  attack(a, { to: [X, BACK + 1], line: () => BACK - 1.4, mates: () => S.sq.targets(), reach: 60, sp: 4.6, nerve: 0.4, far: 50, in: into(S) });
}
const north = (x, z = 496, v = 16, h = 5.5) => ({ x, z, yaw: 0, v, h });
const lead = (S) => (S.m.line === 2 ? 46 : 0);
// men in pairs, bent low, looking for something
function pair(S, x, z, i) {
  const l = [0, 1].map((k) => {
    const a = S.stage.man(x + k * 2.6, z - k * 1.4, { yaw: 0 });
    S.foes.push(a);
    a.torch = !k && i !== 1;
    a.pair = i;
    return a;
  });
  return l;
}

export const DAGGRY = {
  id: 'daggry',
  name: 'Daggry',
  line: 'De hører dem før de ser dem.',
  brief: 'Dag tolv, en halvtime før soloppgang. Tåka ligger tett over linja. Laget til Eik er ni personer i en grav som var laget for tretti. Den yngste ligger alene på lytteposten sytti meter foran dem, og han har akkurat sluttet å svare.',
  base: { x: 22, z: 566, yaw: 0 },
  range: 70,
  hit: 0.8,
  grain: 0.6,
  tilt: 14, // you look for people on the ground, so the camera is flatter here

  empty: ['krok', 'Det var den siste på bordet. Jeg skrur så fort jeg kan.'],
  start: () => ({ line: 1, lost: {}, krater: 0 }),
  build(S, id) {
    S.G.base = this.base;
    S.sky.start(DAWN, F.blue);
    S.snd.ambience({ birds: 0, wind: 0.5, muffle: 0.9 });
    S.need = S.mem.d.facts.missing || 11;
    S.need = clamp(S.need, 8, 14);
    field(S);
    S.sq = new Squad(S);
    S.go(war(S), true);
  },
  tick(S, dt) {
    lamps(S);
    S.sq.press(dt);
    // banks of fog that drift past, so that you can feel how fast you fly
    const d = S.G.world.scene.fog.density;
    if (d > 0.012 && (S.bank = (S.bank || 0) - dt) < 0) {
      S.bank = 0.16;
      const q = S.G.q,
        f = S.G.cam.matrixWorld.elements,
        r = rr(9, 32),
        a = Math.atan2(-f[8], -f[10]) + rr(-1, 1),
        x = q.p[0] + Math.sin(a) * r,
        z = q.p[2] + Math.cos(a) * r,
        c = S.G.world.scene.fog.color,
        k = rr(0.95, 1.35);
      S.G.fx.emit(x, S.G.world.base(x, z) + rr(0.5, 5), z, rr(-0.8, 0.8), 0, rr(-0.5, 0.5), rr(3, 5), rr(6, 10), rr(3, 6), [c.r * k, c.g * k, c.b * k], [c.r * k, c.g * k, c.b * k], 0.2, { add: 0, drag: 0.1, wind: 0.5, fade: 0.4 });
    }
  },
  beats: [
    {
      id: 'lytteposten',
      name: 'lytteposten',
      cp: true,
      drones: 8,
      set(S) {
        S.sq.fill('lo');
        const q = S.sq.put('lo', LO);
        q.a.m.yaw = Math.PI;
        q.a.idle = () => (q.a.m.pose = q.a.m.s = 'prone');
        S.pairs = [pair(S, -33, 338, 0), pair(S, -4, 333, 1), pair(S, 13, 322, 2)];
      },
      *run(S) {
        const G = S.G,
          lo = S.sq.q.lo,
          L = lo.a.m;
        S.launch = () => north(G.sent < 1 ? 10 : rr(-20, 26), 488, 15, 5);
        S.place('Daggry', 'Dag tolv, 04.48. Skyttergraven sør for Kvern.');
        S.snd.music('low');
        S.goal('Finn dem før de finner Lo');
        S.mark(ear(S, () => S.pairs.flat().map((a) => a.m), 'Skritt', 7), { u: L, own: true, side: 1, up: 0.8, label: '' });
        yield 0.3;
        S.say('lo', 'Ikke svar. De går rett forbi meg.');
        // they walk slowly, stop, and come a little closer
        S.pairs.forEach((p, i) => {
          const wait = (a) => () => (a.idle = (dt, dr) => (S.woke && a.air(dt, dr, 55)) || (a.m.pose = a.m.s = 'sneak'));
          const T = [[[-30, 352], [-24, 357], [-17, 360.5]], [[0, 346], [4, 352], [-6, 358]], [[11, 338], [16, 356], [22, 372]]][i];
          p.forEach((a, k) => {
            a.rest = 'sneak';
            for (const [x, z] of T) a.go(x + k * 2.4, z - k * 1.2, 1.35, 'sneak').wait(rr(1.5, 3.5));
            a.then(wait(a));
          });
        });
        yield S.said;
        S.say('eik', 'Lo ligger sytti meter foran oss. Treff dem, ikke ham.');
        yield 1.4;
        flare(S, -10, 316);
        S.go(whisper(S, L), true);
        S.go(
          (function* () {
            // the first bang wakes them all
            yield () => S.pairs.flat().some((a) => !a.alive) || G.lost;
            S.woke = true;
            for (const a of S.pairs.flat()) if (a.alive) a.stop().wait(rr(0.8, 2), 'prone').then(() => foeFrom(S, a, L));
            yield 9;
            flare(S, 8, 322, { life: 14 });
          })(),
          true,
        );
        const T0 = S.t;
        while (alive(S).length && L.alive) {
          yield 0.2;
          // one of them stands over him
          const c = alive(S).find((a) => dist(a.m, L) < 3.4);
          if (c && (S.over1 = (S.over1 || 0) + 0.2) > 3) {
            c.m.yaw = Math.atan2(L.x - c.m.x, L.z - c.m.z);
            c.fire(L, 1, 0, 0.3);
            break;
          }
          if (S.t - T0 > 75) break;
        }
        if (!L.alive || (alive(S).length && S.over1 > 3)) {
          S.sq.lose('lo');
          yield 1.6;
          S.say('eik', 'Lo?', { now: 1, gap: 1.6 });
          S.say('eik', 'Lo, kom inn.', { gap: 1.8 });
          S.say('orre', 'Han svarer ikke, Eik. Jeg hører motorer.');
          yield S.said;
          return 'royken';
        }
        yield 0.7;
        S.say('eik', 'Lo, kom hjem. Løp.', { now: 1 });
        home(S);
        yield 3;
        S.say('krok', 'Var det Lo?');
        S.say('eik', 'Ja. Han er hel.');
        yield S.said;
        return 'royken';
      },
    },
    {
      id: 'royken',
      name: 'røyken',
      cp: true,
      drones: 11,
      set(S) {
        S.sq.fill();
        S.sky.now = { ...S.sky.now, ...F.white };
      },
      *run(S) {
        const G = S.G;
        S.launch = () => north(rr(-14, 40), 492 + lead(S), 16, 6);
        S.goal('');
        S.marks = [];
        S.aimText = 'Hold graven';
        S.sky.to(F.white, 14);
        S.snd.music('tense');
        S.go(hold(S), true);
        smoke(S, -40, 80, 330, 60);
        const c1 = carrier(S, 'lorry', [[roadX(238), 238], [roadX(270), 270], [roadX(310) - 2, 310], [roadX(336) - 6, 340], [22, 354]], 6, { sp: 9 });
        yield 0.4;
        const who = S.m.lost.lo ? 'orre' : 'lo';
        S.say(who, 'Motorer. Flere. Rett nord, på veien.');
        S.say('orre', 'De legger røyk oppå tåka. Da vil de ikke bli talt.');
        S.mark(ear(S, () => S.lamps.filter((v) => v.alive && v.sp !== 0 && !v.home).concat(units(S.foes)), 'Motorlyd', 9));
        S.goal('Hold graven');
        yield 1.2;
        flare(S, 26, 300);
        yield 4.4;
        const c2 = carrier(S, 'lorry', [[-28, 236], [-34, 275], [-30, 316], [-24, 348]], 6, { sp: 9, gun: 1 });
        S.say('eik', 'Lys på veien. To par.', { old: 4 });
        yield [() => c1.out || !c1.v.alive, 14];
        if (c1.out) S.say('eik', 'De hopper av. Førti meter foran oss.', { old: 4 });
        else S.say('eik', 'Den første brenner.', { old: 4 });
        S.go(chat(S, [['ask', 'Én mindre.'], ['rim', 'Hvor mange er det?'], ['tinde', 'Flere enn i går.'], ['orre', 'Det står flere bak dem med motoren i gang. De venter på noe.'], ['eik', 'Ikke skyt på lyden. Vent til dere ser dem.'], ['vik', 'Jeg har ikke mer enn det jeg står med.'], ['eik', 'Hold høyre side.']]));
        for (let i = 0; i < few(S, 3); i++) foe(S, rr(-44, -8), rr(305, 318));
        yield 5;
        S.say('myr', 'Siste kasse.', { old: 4 });
        yield [() => alive(S).length < 5, 14];
        // one that shoots back, with men behind it
        const c3 = carrier(S, 'ifv', [[92, 236], [84, 280], [74, 318], [66, 352]], 4, { sp: 6.5 });
        flare(S, 60, 306);
        S.say(who, 'Belter. Lenger øst. Den er tyngre.', { old: 6 });
        S.go(cannon(S, c3.v), true);
        for (let i = 0; i < few(S, 5); i++) foe(S, rr(0, 40), rr(300, 318));
        yield [() => !c3.v.alive || c3.out, 16];
        yield [() => alive(S).length < 3 && !c3.v.alive, 30];
        if (c3.v.alive) S.say('eik', 'Panservogna står der fortsatt. Den må bort.', { old: 6 });
        yield [() => alive(S).length < 3 && !c3.v.alive, 40];
        return 'krateret';
      },
    },
    {
      id: 'krateret',
      name: 'krateret',
      cp: true,
      drones: 10,
      set(S) {
        S.sq.fill('siv', 'berg');
        S.sky.now = { ...S.sky.now, ...F.grey };
      },
      *run(S) {
        const G = S.G,
          s = S.stage,
          W = G.world;
        S.launch = () => north(rr(-26, 16), 492 + lead(S), 16, 6);
        S.sky.to(F.grey, 10);
        S.goal('');
        S.marks = [];
        S.snd.music('pulse');
        // two who went out for ammunition, and did not get back
        for (const id of ['siv', 'berg']) {
          const q = S.sq.q[id];
          if (!q) continue;
          if (q.a) q.a.m.gone = true;
          q.a = null;
          const a = S.sq.put(id, [PIT[0] + (id === 'siv' ? 1.4 : -0.6), PIT[1] + (id === 'siv' ? 0.6 : 0)]).a;
          a.idle = () => (a.m.pose = a.m.s = id === 'siv' ? 'tend' : 'hurt');
          a.m.yaw = id === 'siv' ? -1.8 : 2.6;
        }
        S.noHelp = true;
        const siv = S.sq.q.siv,
          berg = S.sq.q.berg,
          n = (S.nest = S.U.vehicle('nest', NEST[0], NEST[1], 0.8));
        n.d = { ...n.d, range: 66, arc: 0.95 };
        n.crew = S.U.man(NEST[0] - 0.4, NEST[1] - 0.4, { nest: n });
        const guard = [[-93, 342], [-80, 340], [-97, 353]].map(([x, z]) => {
          const a = s.man(x, z, { yaw: 0.8 });
          a.idle = (dt, dr) => a.air(dt, dr, 48) || (a.fire({ x: PIT[0], y: W.height(...PIT) + 1.2, z: PIT[1] }, dt, 0, 3), (a.m.pose = a.m.s = 'kneel'));
          return a;
        });
        S.foes.push(...guard);
        S.go(stream(S, n), true);
        yield S.said;
        yield 0.3;
        if (siv && berg) S.say('siv', 'Siv her. Vi ligger i krateret. Berg er truffet, og vi kommer oss ikke opp.');
        else S.say('eik', 'Et maskingevær på venstre side. Det holder oss nede.');
        S.say('eik', 'Venstre side. Jeg ser bare blinkene.');
        S.goal('Stans maskingeværet');
        S.mark(ear(S, [n], 'Blinkene', 15), () => siv && siv.a.alive && { u: siv.a.m, own: true, side: 1, up: 0.8 });
        yield S.said;
        S.say('orre', 'Følg sporlysene bakover. Og ikke forfra.');
        yield 5;
        if (n.alive) flare(S, -92, 326, { life: 13 });
        for (let i = 0; i < few(S, 5); i++) foe(S, rr(20, 70), rr(310, 322));
        S.say('eik', 'Flere på høyre side. Vi tar dem.', { old: 5 });
        const talk = S.go(chat(S, [['siv', 'Vi er her fortsatt.'], ['eik', 'Den skifter belte nå. Hør.'], ['orre', 'Den står i et hull. Du må komme bakfra.'], ['siv', 'Han fryser.'], ['ask', 'Jeg ser ikke noe å skyte på.']]));
        const ok = yield [() => !n.alive, 38];
        if (!ok) {
          if (berg && berg.a.alive) {
            S.say('siv', 'Berg blør mye. Jeg trenger et minutt vi ikke har.', { old: 8 });
          }
          const ok2 = yield [() => !n.alive, 32];
          if (!ok2 && berg && berg.a.alive) {
            S.sq.lose('berg');
            yield () => !n.alive;
          } else if (!ok2) yield () => !n.alive;
        }
        S.stop(talk);
        yield 0.8;
        if (siv && siv.a.alive) {
          const a = S.sq.spot('siv'),
            b = S.sq.spot('berg');
          a[0] = -34;
          b[0] = -36;
          S.say('siv', berg && berg.a.alive ? 'Det er stille. Vi løper nå.' : 'Jeg kommer alene.');
          for (const [q, p, v] of [[siv, a, 3.3], [berg, b, 3.1]]) {
            if (!q || !q.a.alive) continue;
            const t = S.m.line === 2 ? p : S.sq.seat(p[0]);
            q.a.stop().wait(0.5).go(PIT[0] + 3, PIT[1] + 8, v).go(t[0], t[1], v).then(() => {
              S.sq.guard(q);
              if (q === berg) (q.state = 'patched'), (q.a.idle = () => (q.a.m.pose = q.a.m.s = 'hurt'));
            });
            q.state = 'ok';
          }
          yield [() => !siv.a.q.length, 16];
          S.say('siv', berg && berg.a.alive ? 'Inne. Han puster.' : 'Inne.');
          S.m.krater = berg && berg.a.alive ? 1 : 0;
        }
        S.noHelp = false;
        yield [() => alive(S).length < 3, 22];
        return 'stille';
      },
    },
    {
      id: 'stille',
      name: 'stillheten',
      cp: true,
      drones: 9,
      set(S) {
        S.sq.fill();
        S.sky.now = { ...S.sky.now, ...F.grey };
      },
      *run(S) {
        const G = S.G;
        S.tilt = 5;
        S.launch = () => north(22, 484 + lead(S), 12, 6);
        S.marks = [];
        S.goal('');
        S.aimText = '';
        // those who are left are called back, and gone in the fog
        for (const a of alive(S)) a.stop().go(a.m.x, a.m.z - 45, 5).gone(), (a.idle = null);
        S.snd.music('hush');
        S.sky.to(F.glow, 15);
        yield 2;
        S.cease = true;
        S.hush = true;
        S.snd.ambience({ wind: 0.12, birds: 0 });
        yield 3.2;
        S.snd.ambience({ birds: 0.5 });
        S.birds1 = true;
        S.note("fugl");
        yield 2.6;
        S.say('eik', 'Hvorfor sluttet de?');
        S.say('orre', 'Hør.', { gap: 3 });
        yield S.said;
        S.snd.ambience({ birds: 1 });
        S.say('eik', `Vi er ${word(S.sq.men.length)} i ${S.m.line === 2 ? 'stillingen' : 'graven'}. Alle hører fugler.`, { gap: 1.6 });
        yield S.said;
        S.say('hald', 'Orre. Sola er oppe. Hva får jeg se når den tar tåka?');
        S.say('orre', 'Det vet jeg ikke.', { gap: 1 });
        yield S.said;
        return 'lettingen';
      },
    },
    {
      id: 'lettingen',
      name: 'lettingen',
      cp: true,
      drones: 12,
      set(S) {
        S.sq.fill();
        S.sky.now = { ...S.sky.now, ...F.glow };
        S.cease = true;
        S.snd.ambience({ birds: 1, wind: 0.12 });
      },
      *run(S) {
        const G = S.G,
          s = S.stage,
          W = G.world;
        S.tilt = 6;
        S.launch = () => north(rr(0, 44), 500 + lead(S), 17, 8);
        S.hush = true;
        const A = (S.line = []),
          put = (type, x, z) => {
            const v = S.U.vehicle(type, x, z, 0);
            v.off = true;
            v.d = { ...v.d, range: 150 };
            v.place = v.place.bind(v);
            A.push(v);
            return v;
          };
        // three tanks, three carriers, and the lorries behind. One tank more is somewhere in the smoke later
        const N = S.need - 1;
        [-44, 17, 80].forEach((x) => put('tank', x, 339 + rr(-2, 2)));
        [-73, -14, 55].forEach((x) => put('ifv', x, 335 + rr(-2, 2)));
        for (let i = 6; i < N; i++) put(i % 2 ? 'truck' : 'lorry', -64 + (i - 6) * (150 / Math.max(1, N - 7)), 316 + rr(-3, 3));
        const men = [];
        for (let i = 0; i < 18; i++) {
          const a = s.man(-72 + i * 9.6 + rr(-2, 2), 341 + rr(-4, 4), { yaw: 0 });
          a.rest = 'idle';
          men.push(a);
          S.foes.push(a);
        }
        S.sky.to(F.lift, 12);
        S.see = 190;
        yield 4.5;
        S.snd.ambience({ birds: 0.25 });
        S.snd.swell(4.4, 41);
        yield 2.6;
        S.snd.ambience({ birds: 0 });
        S.note('linja');
        yield 1.8;
        // all of them at once
        S.lamps.push(...A);
        for (const v of A) (v.off = false), (v.rev = 0.9), S.G.fx.emit(v.x, v.y + 1.8, v.z - 3, 0, 2, -1, 0.6, 3, 2.4, [0.05, 0.05, 0.05], [0.2, 0.19, 0.18], 0.6, { drag: 1 });
        S.snd.music('rise');
        yield 0.9;
        S.say('orre', `${Word(S.need)}.`, { gap: 1.1 });
        S.say('eik', 'De fra Kvern.', { gap: 0.6 });
        S.say('orre', 'Ja. Og nå ser de deg også, Terne.');
        yield 2.2;
        S.hush = false;
        S.tilt = 14;
        S.cease = false;
        S.go(hold(S), true);
        S.aimText = 'Stans linja';
        S.goal('Stans linja');
        const T = A.filter((v) => v.type === 'tank'),
          I = A.filter((v) => v.type === 'ifv');
        S.mark(...[() => close(S, T.concat(I)), ...T.map((v) => ({ u: v, side: 1 })), ...I.map((v) => ({ u: v, side: 1 }))]);
        for (const v of T.concat(I)) {
          v.rev = 0;
          const X = clamp(v.x * 0.8, -44, 80);
          s.drive(v, [[v.x, v.z], [v.x, v.z + 12], [(v.x + X) / 2, (v.z + S.sq.line(X)) / 2], [X, S.sq.line(X) - 14]], { sp: 0, want: v.type === 'tank' ? 1.6 : 2, acc: 1, bounce: 0.6, dirt: [0.2, 0.15, 0.1] });
          S.go(cannon(S, v), true);
        }
        for (const v of A) if (!T.includes(v) && !I.includes(v)) v.rev = 0.1;
        men.forEach((a, i) => {
          const X = clamp(a.m.x * 0.85 + rr(-6, 6), -48, 88);
          a.stop().wait(rr(2, 9), 'kneel');
          attack(a, { to: [X, S.sq.line(X) + 1], line: (x) => S.sq.line(x) - 1.4, mates: () => S.sq.targets(), reach: 105, sp: rr(2.2, 3), cover: [2, 5], nerve: 0.3, far: 135, in: into(S) });
          if (i === 9) a.m.shotgun = 1;
        });
        yield S.said;
        S.say('hald', 'Jeg har ett batteri og én salve. Den er klar om ti sekunder.');
        // a missile from behind the line, now that they can see
        G.threats.air.start({ team: [32, 312], missile: { first: 9 } });
        yield 10;
        S.say('hald', 'Klar. Terne, du peker.', { now: 1 });
        yield* salvo(S);
        return 'siste';
      },
    },
    {
      id: 'siste',
      name: 'den siste',
      cp: true,
      drones: 7,
      set(S) {
        S.sq.fill();
        S.sky.now = { ...S.sky.now, ...F.lift, d: 0.0075, murk: 150 };
        S.see = 120;
        S.dusty = true;
        for (const [t, x, z] of [['tank', -30, 338], ['tank', 66, 342], ['ifv', -8, 322], ['ifv', 44, 330]]) hulk(S.stage, t, x, z, rr(-0.4, 0.4), rr(0.3, 1.2));
      },
      *run(S) {
        const G = S.G,
          s = S.stage,
          X = 22;
        S.launch = () => north(rr(8, 36), 496 + lead(S), 18, 6);
        S.marks = [];
        S.goal('');
        S.sky.to({ d: 0.0055 }, 3);
        smoke(S, -20, 62, 350, 16);
        const v = (S.last = S.U.vehicle('tank', X + 4, 322, 0));
        v.d = { ...v.d, range: 130 };
        const d = s.drive(v, [[X + 4, 322], [X + 2, 352], [X, 400], [X + 1, 428], [X + 6, 462], [X + 8, 489], [X + 8, 540]], { sp: 3, want: (d) => (d.at < 34 ? 5 : 3.1), acc: 1.6, bounce: 0.7, loose: true, dirt: [0.2, 0.15, 0.1] });
        yield 2.4;
        S.say('eik', 'Den ene lever.', { now: 1 });
        S.snd.music('rise');
        S.mark({ u: v, label: 'Stridsvogn' });
        S.goal('Stans den siste');
        S.go(cannon(S, v), true);
        yield 1.6;
        S.say('eik', 'Den kommer rett på oss.');
        let gone = false;
        while (v.alive) {
          yield 0.1;
          const m = S.m.line === 2 ? BACK : tz(v.x);
          if (!gone && v.z > m - 14) {
            gone = true;
            S.say('eik', 'Ut av veien. Ut av veien.', { now: 1 });
            for (const q of S.sq.fit) if (Math.abs(q.a.m.x - v.x) < 13) q.a.go(q.a.m.x + (q.a.m.x > v.x ? 13 : -13), q.a.m.z + 2, 5.4);
          }
          if (v.z > m - 1 && !S.ran) {
            S.ran = true;
            const l = S.sq.fit.filter((q) => q.id !== 'eik' && q.id !== 'lo').sort((a, b) => dist(a.a.m, v) - dist(b.a.m, v))[0];
            if (l) S.sq.hit(l.id);
            if (S.m.line === 1) S.sq.move(2);
          }
          if (v.z > 524) {
            S.retry('eik', 'Den er bak oss. Én gang til.');
            yield 9;
          }
        }
        S.snd.music('hush');
        S.m.far = Math.max(0, Math.round((S.m.line === 2 ? BACK : tz(v.x)) - v.z));
        S.hush = true;
        return 'opprop';
      },
    },
    {
      id: 'opprop',
      name: 'morgenen',
      cp: true,
      drones: 6,
      set(S) {
        S.sq.fill();
        S.sky.now = { ...S.sky.now, ...F.lift };
        S.see = 190;
        for (const [t, x, z] of [['tank', -30, 338], ['tank', 66, 342], ['ifv', -8, 322], ['ifv', 44, 330], ['tank', 22, 396]]) hulk(S.stage, t, x, z, rr(-0.4, 0.4), rr(0.3, 1.1));
      },
      *run(S) {
        const G = S.G,
          sq = S.sq;
        S.tilt = 4;
        S.launch = () => north(14, 474 + lead(S), 9, 5);
        S.marks = [];
        S.goal('');
        S.cease = true;
        S.hush = true;
        // no more shooting. Those who are left turn round, and one of them has had enough
        G.threats.quiet = 1e9;
        G.threats.air.start({});
        let y = null;
        for (const a of alive(S)) {
          a.m.yields = 1;
          if (!y && sq.line(a.m.x) - a.m.z < 60) {
            y = a;
            a.stop().wait(1.5, 'prone').face(20, 440);
            a.idle = () => (a.m.pose = a.m.s = 'surrender');
          } else (a.idle = null), a.stop().wait(rr(0.5, 3), 'prone').go(a.m.x + rr(-9, 9), a.m.z - 110, 4.6).gone();
        }
        for (const v of S.line || []) if (v.alive) S.stage.drive(v, [[v.x, v.z], [v.x + 14, v.z + 8], [v.x + 22, v.z - 12], [v.x + 10, v.z - 60], [v.x, 130]], { sp: v.driver ? v.driver.sp : 0, want: 6, acc: 1.5, end: () => (v.off = true) });
        S.sky.to(F.morning, 16);
        S.snd.ambience({ wind: 0.25, birds: 0, muffle: 0 });
        yield 3.4;
        S.snd.music('dawn');
        S.snd.ambience({ birds: 0.8 });
        if (S.m.line === 2) sq.move(1, 2.2);
        yield 1.4;
        S.say('hald', 'Orre?');
        S.say('orre', 'De snur.', { gap: 1.6 });
        yield S.said;
        // heads up over the edge, and somebody waves at the drone
        const out = sq.men.filter((q) => q.state === 'ok').slice(0, 6);
        out.forEach((q, i) => {
          const m = q.a.m,
            p = [m.x + rr(-1, 1), tz(m.x) + 4.6];
          q.a.wait(i * 1.1 + (S.m.line === 2 ? 0 : 0)).then(() => (m.trench = undefined)).go(p[0], p[1], 1.7).face(20, 470).then(() => (q.a.idle = () => (m.pose = m.s = q.id === 'lo' || (i % 3 === 1 && S.t % 9 < 4) ? 'wave' : i % 3 === 2 ? 'cheer' : 'idle')));
        });
        S.place('', '');
        S.say('eik', 'Navneopprop.', { gap: 1 });
        yield* roll(S);
        yield S.said;
        yield 1.2;
        S.say('hald', 'Hvil mens dere kan.', { gap: 1.4 });
        S.say('orre', 'Eik. Det står et motorsykkelspor i skogkanten bak dere.', { gap: 0.9 });
        S.say('eik', 'Vi har ingen motorsykkel.');
        S.say('orre', 'Nei. Han har stått der en stund.', { gap: 1.4 });
        yield S.said;
        S.over = true;
        yield 99;
      },
    },
  ],
  finish(S, D) {
    // who is left. Flying it again starts from the squad as it was before
    for (const id of SQUAD) if (D.lost[id] === 'daggry') delete D.lost[id];
    for (const id in S.m.lost) D.lost[id] = 'daggry';
    D.facts.line = S.m.line;
  },
  report(S) {
    const l = Object.keys(S.m.lost),
      n = SQUAD.filter((id) => S.mem.alive(id, 'daggry')).length - l.length;
    return {
      text: `Linja holdt. ${l.length ? 'Laget er ' + word(n) + '.' : 'Alle ni svarte.'}`,
      top: [
        ...l.map((id) => [CREW[id].name + ' svarte ikke', 1]),
        [S.m.lost.lo ? 'Lytteposten er tom' : 'Lo kom hjem fra lytteposten', S.m.lost.lo],
        ...(S.m.krater ? [['Siv fikk Berg inn fra krateret', 0]] : []),
        ...(S.m.far === undefined ? [] : [[S.m.far ? `Den siste stridsvogna stanset ${S.m.far} meter foran dem` : 'Den siste stridsvogna kom helt frem', !S.m.far]]),
      ],
    };
  },
};

// ---- parts of the beats ----
// Lo tells you what he sees, as long as he can
function* whisper(S, L) {
  const G = S.G;
  yield S.said;
  yield 2.2;
  let last = '';
  while (L.alive && alive(S).length) {
    const p = S.pairs.filter((p) => p.some((a) => a.alive)).sort((a, b) => dist(a[0].m, L) - dist(b[0].m, L))[0];
    if (!p) return;
    const m = p.find((a) => a.alive).m,
      d = dist(m, L),
      a = Math.atan2(m.x - L.x, -(m.z - L.z)),
      w = ['nord', 'nordøst', 'øst', 'sørøst', 'sør', 'sørvest', 'vest', 'nordvest'][Math.round(((a + 6.283) % 6.283) / 0.7854) % 8],
      n = Math.max(5, Math.round(d / 5) * 5),
      s = d < 7 ? 'Jeg ser støvlene deres.' : `${Word(n)} meter ${w} for meg.${p.every((a) => a.alive) ? ' To stykker.' : ' Én igjen.'}`;
    if (s !== last) S.say('lo', s, { old: 1.4 });
    last = s;
    const k = S.pairs.flat().filter((a) => !a.alive).length;
    yield [() => S.pairs.flat().filter((a) => !a.alive).length > k, 5.2];
    yield 0.8;
    if (S.pairs.flat().filter((a) => !a.alive).length > k && alive(S).length && L.alive) {
      S.say('lo', G.lost && dist(L, G.lost.p) < 14 ? 'Det var nært. Flere igjen.' : 'Der ja. Flere igjen.', { old: 2 });
      yield 1.2;
    }
  }
}
// a scout who has understood: he fires at the drone, or goes on towards the man in the hole
function foeFrom(S, a, L) {
  const go = a.m.brave < 0.5 && L.alive;
  a.idle = (dt, dr) => {
    if (a.air(dt, dr, 55)) return;
    if (go && dist(a.m, L) > 3) return void a.walk(L.x + 1.5, L.z - 1.6, 1.5, dt, 'sneak');
    a.m.pose = a.m.s = 'kneel';
  };
}
// Lo gets up and runs, and those in the trench call him in
function home(S) {
  const q = S.sq.q.lo,
    p = S.sq.spot('lo');
  q.a.stop().wait(0.8, 'kneel').path([[-10, 384], [-3, 408]], 5.8).go(p[0], p[1], 5).then(() => S.sq.guard(q));
  for (const id of ['vik', 'myr', 'eik']) {
    const e = S.sq.q[id];
    if (e && e.a) e.a.stop().pose('call', 9);
  }
  S.go(
    (function* () {
      while (q.a.q.length) {
        yield rr(0.7, 1.4);
        S.snd.shout(4, 4, tz(4), true, 2, 0.6);
      }
    })(),
    true,
  );
}
// a vehicle's gun against our line: earth, a wall of dust, men who duck
function* cannon(S, v) {
  const tank = v.type === 'tank';
  yield rr(3, 7);
  while (v.alive) {
    const l = S.sq.men;
    if (l.length && !S.cease && S.sq.line(v.x) - v.z < S.see * 1.1 && v.z < S.sq.line(v.x) - 9) {
      const m = pick(l).a.m,
        a = Math.atan2(m.x - v.x, m.z - v.z),
        x = v.x + Math.sin(a) * 4,
        z = v.z + Math.cos(a) * 4,
        y = v.y + 2;
      if (tank) {
        S.stage.flash(x + Math.sin(a) * 2, y, z + Math.cos(a) * 2, 2.6);
        S.snd.cannon(x, y, z);
        for (let i = 0; i < 6; i++) S.G.fx.emit(x + Math.sin(a) * 2, y, z + Math.cos(a) * 2, Math.sin(a) * rr(1, 7), rr(0, 1), Math.cos(a) * rr(1, 7), 0.7, rr(2, 3.6), rr(0.7, 1.6), [0.4, 0.38, 0.35], [0.4, 0.38, 0.35], 0.4, { drag: 3 });
        yield 0.12;
        const X = m.x + rr(-9, 9),
          Z = S.sq.line(X) - rr(2, 8);
        if (Math.hypot(X - S.G.q.p[0], Z - S.G.q.p[2]) > 26) S.G.fx.blast(X, S.G.world.height(X, Z), Z, 0.85);
        for (const q of S.sq.men) if (Math.abs(q.a.m.x - X) < 12) q.sup = Math.max(q.sup, rr(1.6, 2.8));
        yield rr(6, 9.5);
      } else {
        for (let i = 0; i < 5; i++) {
          S.stage.shot(x, y, z, m.x + rr(-2.5, 2.5), m.y + rr(0.6, 2.2), m.z + rr(-3, 0), 0);
          S.stage.flash(x, y, z, 0.7);
          yield 0.16;
        }
        yield rr(1.8, 3.6);
      }
    } else yield 1;
  }
}
// the gun in the fog. It fires over the crater, and the fog lights up around it
function* stream(S, n) {
  const G = S.G,
    x = NEST[0],
    z = NEST[1],
    y = n.y + 1.2,
    P = { x: PIT[0], y: G.world.height(...PIT) + 1.1, z: PIT[1] };
  S.stage.moves.push(() => {
    if (S.muz > 0 && n.alive) S.sky.glow.add(x + 1, y + 0.1, z + 1, 9, [1.5 * S.muz, 0.9 * S.muz, 0.35 * S.muz], 0.2), S.sky.glow.add(x + 1, y, z + 1, 1.1, [7 * S.muz, 4.4 * S.muz, 1.6 * S.muz], 0.3);
    S.muz = Math.max(0, (S.muz || 0) - 0.28);
    return !n.alive;
  });
  while (n.alive) {
    const busy = !G.q.dead && dist(n, G.q.p) < 60 && n.gun && n.gun.s; // it has you instead
    for (let i = 0; i < 17 && n.alive; i++) {
      if (!busy) {
        S.stage.shot(x + 1, y, z + 1, P.x + rr(-2.6, 2.6), P.y + rr(-0.6, 1.4), P.z + rr(-2.6, 2.6) * 0.6, 0);
        if (i % 3 === 0) S.stage.dirt(P.x + rr(-4, 3), P.z + rr(-4, -1), 0.7);
      }
      S.muz = 1;
      yield 0.085;
    }
    yield rr(0.7, 1.3);
  }
}
const close = (S, l) => {
  const v = l.filter((v) => v.alive).sort((a, b) => S.sq.line(a.x) - a.z - (S.sq.line(b.x) - b.z))[0];
  return v && { u: v, label: v.type === 'tank' ? 'Stridsvogn' : 'Panservogn' };
};
// The one salvo. The pilot points, or the observer does if he hesitates.
function* salvo(S) {
  const G = S.G,
    U = G.ops.support;
  U.stock.arty = 1;
  const sw = G.input.hasRadio && G.input.cal && G.input.cal.reward;
  S.hint(sw ? 'Hold støttebryteren inne, sikt, og slipp' : 'Hold <kbd>3</kbd>, sikt, og slipp', 14);
  S.goal('Pek ut hvor salven skal falle');
  yield [() => !!U.salvo, 17];
  if (!U.salvo) {
    S.say('orre', 'Da peker jeg.');
    const l = S.line.filter((v) => v.alive && /tank|ifv/.test(v.type)),
      z = l.length ? l.reduce((s, v) => s + v.z, 0) / l.length : 340;
    U.salvo = { x: l.length ? l.reduce((s, v) => s + v.x, 0) / l.length : 20, z: Math.min(z, S.sq.line(20) - 42) };
    U.stock.arty = 0;
  }
  // ours is bigger than the usual one: it walks along the whole line
  const p = { x: U.salvo.x, z: Math.min(U.salvo.z + 8, S.sq.line(U.salvo.x) - 34) };
  U.salvo = null;
  U.stock.arty = 0;
  S.hint('');
  S.goal('');
  S.marks = [];
  S.note('salve');
  S.say('hald', 'Ild på vei. Hold hodene nede.', { now: 1 });
  S.snd.music('hush');
  for (const q of S.sq.men) q.sup = 7;
  yield 3.6;
  for (let i = 0; i < 4; i++) G.snd.on && S.snd.tone(p.x + i * 14 - 20, 60, p.z - 40, 1500 - i * 130, 380, 1.5, 0.5, 'sine', 0, 160);
  yield 1.35;
  const at = [];
  for (let i = 0; i < 20; i++) at.push([p.x + ((i * 0.618) % 1) * 128 - 64, p.z + rr(-13, 9)]);
  // the first ones go where the vehicles are
  S.line.filter((v) => v.alive && Math.hypot((v.x - p.x) * 0.45, v.z - p.z) < 34 && /tank|ifv/.test(v.type)).forEach((v, i) => (at[i * 2 + 1] = [v.x + rr(-1.4, 1.4), v.z + rr(-1.4, 1.4), v]));
  for (const [x, z, v] of at) {
    const e = [x, G.world.height(x, z) + 0.4, z];
    if (!S.sq.targets().some((m) => Math.hypot(m.x - x, m.z - z) < 13)) {
      const r = S.U.blast(e, [0, -1, 0], null, 2.3);
      if (v && v.alive && v.damage(1e3, e)) r.kills.push(v);
      G.ops.tally(r, e, 'arty');
      S.stage.dust(x, z, 5, 1.5, [0.3, 0.25, 0.19]);
    }
    yield rr(0.1, 0.27);
  }
  // what stood after that turns round, all but one
  yield 1.2;
  S.sky.to({ d: 0.0075, murk: 150 }, 3);
  S.see = 120;
  for (const v of S.line) if (v.alive && /tank|ifv/.test(v.type)) (v.driver.want = 0), v.damage(400, [v.x, v.y, v.z]) && G.ops.tally({ men: 0, own: 0, kills: [v] }, [v.x, v.y, v.z], 'arty');
  for (const a of alive(S)) if (!a.inside && R() < 0.75) a.stop().wait(rr(1, 4), 'prone').go(a.m.x, a.m.z - 90, 5).gone(), (a.idle = null);
  yield 2.6;
  S.say('eik', 'Jeg hører ingenting. Jeg ser ingenting.');
  yield S.said;
  yield 0.8;
}
// The names. Those who are gone do not answer, and nobody says anything about it.
function* roll(S) {
  const sq = S.sq,
    A = {
      myr: 'Her.',
      siv: 'Her.',
      berg: sq.q.berg && sq.q.berg.state === 'ok' ? 'Her.' : null,
      rim: 'Her.',
      tinde: S.m.lost.rim ? 'Her.' : 'Her. Rim skylder meg tjue.',
      ask: 'Her.',
      vik: 'Her.',
      lo: 'Her.',
    };
  for (const id of ['myr', 'siv', 'berg', 'rim', 'tinde', 'ask', 'vik', 'lo']) {
    if (!S.mem.alive(id, 'daggry')) continue;
    const q = sq.q[id],
      here = q && q.state !== 'dead' && !S.m.lost[id];
    S.say('eik', CREW[id].name + '.', { gap: here ? 0.05 : 2.9, stay: 1.1 });
    if (here) S.say(A[id] ? id : sq.q.siv && !S.m.lost.siv ? 'siv' : 'eik', A[id] || 'Han er her. Han kan ikke snakke nå.', { gap: 0.35, stay: A[id] && A[id].length < 6 ? 1.0 : undefined });
    else if (id === 'lo') {
      yield S.said;
      // a key pressed at the other end, and nothing said
      S.G.ops.radio.want = null;
      S.note('stille nett');
      S.say('krok', '...', { gap: 1.8, stay: 1.4 });
    }
  }
  if (!S.m.lost.lo) S.say('krok', 'Bra.', { gap: 1 });
}
