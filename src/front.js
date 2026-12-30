import * as T from 'three';
import { clamp, lerp, rng } from './util.js';
import { roadX } from './world.js';
import { LANES, nodeZ, curve, bend } from './frontpos.js';
import './fronttypes.js';
import { TYPES } from './units.js';
import { TUNE } from './stake.js';
// The battle in "The Front Line": squads on both sides, what they hold, and the line between them. It runs without the player.
// frontplan.js decides what happens when (requests, phases), this file decides how it goes.
//
// f[lane] is the deepest step we hold there (see frontpos.js), the enemy holds the next one. A step changes hands when the
// attackers outnumber the men who defend it. adv[lane] is the balance: 0 is even, below 0 favours the enemy. It drifts back
// to where the level sets it, and every take by the player pushes it up.
const CELL = 16,
  key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL),
  UP = 1.25; // how high over the ground a man in cover looks and shoots
export const MAXMEN = 90;

// Places to take cover, found once per map.
function cover(W) {
  if (W.cover) return W.cover;
  const C = { grid: new Map(), nodes: [] };
  for (const c of W.craters) {
    if (c.r < 1.3 || c.z < -230 || c.z > 560) continue;
    const k = key(c.x, c.z);
    (C.grid.get(k) || C.grid.set(k, []).get(k)).push(c);
  }
  const along = (pts, x, r, out) => {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1],
        [bx, bz] = pts[i],
        n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.6));
      for (let k = 0; k < n; k++) {
        const X = lerp(ax, bx, (k + 0.5) / n);
        if (Math.abs(X - x) < r) out.push({ x: X, z: lerp(az, bz, (k + 0.5) / n), t: 1 });
      }
    }
  };
  const trunks = new Set();
  for (const a of W.trunks.m.values()) for (const t of a) if (t.z > -190 && t.z < -140 && t.r > 0.1) trunks.add(t);
  for (let l = 0; l < 3; l++) {
    const L = LANES[l],
      N = [];
    for (let d = -1; d <= 3; d++) {
      const s = [],
        z = nodeZ(l, d);
      if (d === 0) along(W.ownLine, L.x, 56, s);
      if (d === 1) for (const p of W.posts[l]) along(p, L.x, 60, s);
      if (d === 2) along(W.enemyLine, L.x, 56, s);
      if (d === 3) for (const t of trunks) if (Math.abs(t.x - L.x) < 60) s.push({ x: t.x, z: t.z, tree: 1 });
      for (const c of W.craters)
        if (c.r > 1.5 && Math.abs(c.x - L.x) < 52 && Math.abs(c.z - z) < 24)
          for (let i = 0; i < (c.r > 2.8 ? 3 : 1); i++) s.push({ x: c.x + (i - (c.r > 2.8 ? 1 : 0)) * c.r * 0.55, z: c.z, r: c.r });
      if (d === -1) for (let i = 0; i < 14; i++) s.push({ x: L.x - 45 + i * 7, z: z + (i % 3) * 5 });
      N[d + 1] = s;
    }
    C.nodes.push(N);
  }
  return (W.cover = C);
}

export class Front {
  constructor(G, plan, lv) {
    this.G = G;
    this.U = G.units;
    this.W = G.world;
    this.fx = G.fx;
    this.lv = lv;
    this.plan = plan;
    const R = (this.R = rng(plan.seed));
    this.rr = (a, b) => a + R() * (b - a);
    this.C = cover(this.W);
    this.t = 0;
    this.squads = [];
    this.guns = []; // machine guns and vehicles that fight on the ground: {v, side, l, kind, ...}
    this.smokes = [];
    this.f = plan.start.slice();
    this.f0 = plan.start.slice();
    this.tide = 0; // how hard they press in this part of the battle, on top of the level (stake.js)
    this.force = 1;
    this.adv = [0, 1, 2].map(() => lv.adv);
    this.loss = [0, 0, 0];
    this.gain = [0, 0, 0];
    this.shaken = [0, 0, 0]; // until when the enemy in this lane is in disorder and shoots badly
    this.pushT = [0, 0, 0];
    this.pool = lv.pool; // our reserves
    this.fallen = { own: 0, foe: 0 };
    this.events = []; // what was decisive: {t, w, text}
    this.air = 0;
    this.noise = 0;
    this.arty = [this.rr(6, 10), this.rr(8, 14), 2];
    this.lz = { o: [0, 1, 2].map((l) => nodeZ(l, this.f[l]) - 9), e: [0, 1, 2].map((l) => nodeZ(l, this.f[l] + 1) + 9) };
    this.onflip = null;
    this.U.front = this;
    if (!this.fx.frontEar) {
      this.fx.frontEar = 1;
      const U = this.U;
      this.fx.listeners.push((x, y, z, k) => U.front && U.front.boom(x, z, k));
    }
    this.setup();
    this.start = this.line();
    this.pos0 = this.pos();
  }

  // ---- the forces ----
  // how far we are from losing: the trench is lost with the second lane, so the second worst lane counts most
  safe() {
    const v = [0, 1, 2]
      .map((l) => {
        // men who are close to the position weigh before they have taken anything, and so does the balance: every strike moves that
        let near = 0;
        for (const s of this.squads) if (!s.side && s.l === l && s.order === 'attack' && s.alive > 1) near += s.alive * clamp(1 - Math.abs(s.cz - nodeZ(l, this.f[l])) / 95, 0, 1);
        return clamp((this.f[l] + 1 - Math.max(this.loss[l], Math.min(0.45, near * 0.045)) + this.gain[l] * 0.5 + 0.4 * clamp(this.adv[l], -1.2, 1)) / 2.2, 0, 1);
      })
      .sort((a, b) => a - b);
    return v[1] * 0.68 + v[0] * 0.32;
  }
  setup() {
    const W = this.W;
    // our six squads: 1 to 3 in front, 4 to 6 behind them
    for (let i = 0; i < 6; i++) {
      const l = i % 3,
        s = this.squad(1, l, i < 3 ? this.f[l] : Math.min(0, this.f[l]), i < 3 ? 6 : 5);
      s.n = i + 1;
      s.first = i < 3;
      this.put(s);
    }
    for (let l = 0; l < 3; l++) this.put(this.squad(0, l, this.f[l] + 1, 6));
    // what is left from the days before
    this.hulk('tank', -46, 178 + this.rr(-10, 10), 1);
    this.hulk('ifv', 96 + this.rr(-8, 8), 128, 0);
    this.hulk('truck', roadX(326) + 9, 326, 0);
    // fires further away, so the horizon shows where the war is
    for (const [x, z, s] of [[-290, 60, 0.9], [340, 40, 1], [-60, -235, 1.1], [150, -265, 0.9], [-380, 300, 0.8]]) this.fx.fires.push({ x: x + this.rr(-20, 20), y: W.base(x, z) + 0.5, z: z + this.rr(-12, 12), s, rate: 3.2, life: 1e9, t: 0 });
    this.ifv = this.car('ownifv', roadX(520) + 13, 520, Math.PI, 1);
  }
  // a wreck
  hulk(type, x, z, s, yaw = this.rr(0, 6)) {
    const v = this.U.vehicle(type, x, z, yaw);
    v.alive = false;
    v.old = 1;
    v.hull.material = this.dead();
    if (v.tur) {
      v.tur.material = v.hull.material;
      v.tur.rotation.y = this.rr(-1, 1);
    }
    if (s) this.fx.fires.push({ x, y: this.W.height(x, z) + 1, z, s: 0.7, rate: 3, life: 1e9, t: 0 });
  }
  // A breather: whoever is on his way goes back, and nobody shells for a while. Those who are close enough to fight may finish it, unless
  // all is set.
  rest(sec, all) {
    for (const q of this.squads) if (!q.side && !q.kind && /attack|gather/.test(q.order) && !q.roll && (all || q.stage === 'bound' || q.order === 'gather')) this.give(q, 'back', Math.min(3, this.f[q.l] + 1));
    this.arty[0] = Math.max(this.arty[0], sec);
    this.rain = [];
  }
  // The breather is used to bring the reserve up. A trench of ours that was lost is empty by now, and our people take it back.
  // done: the checkpoint is here, so what they have not reached yet counts as theirs. A checkpoint is never a battle that is lost already.
  steady(done) {
    for (let l = 0; l < 3; l++) {
      if (this.f[l] < 0) {
        for (const s of this.squads) {
          if (s.l !== l || s.kind || !s.alive) continue;
          if (!s.side && s.d < 1) this.give(s, 'back', 1);
          if (s.side && s.order !== 'attack') this.give(s, 'attack', 0);
        }
        if (done) this.flip(l, 1);
      }
      if (done) this.adv[l] = Math.max(this.adv[l], TUNE.front.least);
    }
    // and one position in front of the trench is ours again, where the balance is best. That is what the next part is fought for
    if (done && !this.f.some((f) => f > 0)) this.flip([0, 1, 2].sort((a, b) => this.adv[b] - this.adv[a])[0], 1);
  }
  dead() {
    // the material Vehicle uses for wrecks, taken from a wreck
    if (!this.deadMat) {
      const v = this.U.vehicle('crates', 0, -1100, 0),
        k = this.fx.blast;
      this.fx.blast = () => {};
      v.damage(1e3, [0, 0, 0]);
      this.fx.blast = k;
      this.fx.fires.pop();
      this.deadMat = v.hull.material;
      v.remove();
      this.U.vehicles.splice(this.U.vehicles.indexOf(v), 1);
    }
    return this.deadMat;
  }
  squad(side, l, d, n, o = {}) {
    const s = { side, l, d, size: n, men: [], order: 'hold', stage: '', tm: 0, bt: 0, ft: 0, q: this.R() * 0.25, cx: 0, cz: 0, alive: n, sup: 0, foes: [], refill: 20, off: 0, sx: 0, ...o };
    this.squads.push(s);
    return s;
  }
  recruit(s, x, z) {
    const m = this.U.man(x, z, { own: s.side === 1 });
    m.squad = s;
    m.k = s.men.length % 2;
    m.ox = (s.men.length % 6) * 7.5 - 19 + this.rr(-2, 2);
    m.oz = this.rr(-4, 4);
    m.sup = 0;
    m.wait = 0;
    m.f = this.rr(0, 2);
    m.n = this.rr(0, 1);
    m.look = this.rr(0.4, 0.9);
    m.stT = 0;
    m.st = 'idle';
    m.airT = this.rr(0, 3);
    m.sp = this.rr(4.2, 5.1);
    m.yaw = s.side ? Math.PI : 0;
    s.men.push(m);
    return m;
  }
  // places a squad straight in its position, for the start of the battle
  put(s) {
    const z = nodeZ(s.l, s.d);
    s.sx = LANES[s.l].x + (s.first === false && this.f[s.l] < 1 ? 22 : 0);
    while (s.men.length < s.size) this.recruit(s, s.sx, z);
    for (const m of s.men) {
      const q = this.slot(m, s.l, s.d);
      if (!q) continue;
      m.dst = q;
      m.x = m.hx = q.x;
      m.z = m.hz = q.z;
      m.y = this.W.height(m.x, m.z);
      m.trench = q.t;
    }
    this.centre(s);
  }
  // A squad that comes up from the rear.
  spawn(side, l, n, o = {}) {
    let x = o.x ?? LANES[l].x + this.rr(-30, 30),
      z = o.z ?? (side ? 590 + this.rr(0, 20) : -205 + this.rr(-12, 8));
    if (!side && o.x === undefined) {
      // not in the pilot's face
      const p = this.G.q.p;
      if (Math.hypot(p[0] - x, p[2] - z) < 130) z -= 70;
    }
    const s = this.squad(side, l, o.d ?? (side ? 0 : this.f[l] + 1), n, o.s);
    s.sx = LANES[l].x + (o.sx || 0);
    for (let i = 0; i < n; i++) {
      let a = x + (i - n / 2) * 4 + this.rr(-1.5, 1.5),
        b = z + this.rr(-7, 7);
      for (let k = 0; k < 8 && this.W.solids.get(a, b); k++) {
        a += this.rr(-16, 16);
        b += side ? 6 : this.rr(-2, 10);
      }
      this.recruit(s, a, b);
    }
    this.centre(s);
    return s;
  }
  car(type, x, z, yaw, side, o = {}) {
    const v = this.U.vehicle(type, x, z, yaw, o);
    v.own = side;
    v.place = wide;
    v.y = undefined;
    v.place();
    // every second tank they send has a frame against drones, and the first has none. frontsave.js says it for one that was here at the checkpoint
    if (type === 'tank' && !side && (o.net ?? (this.tanks = (this.tanks || 0) + 1) % 2 === 0)) v.fence();
    const g = { v, side, kind: type, t: this.rr(1, 4), b: 0, yaw: 0, l: o.l ?? 1, tgt: null, look: 0 };
    this.guns.push(g);
    return g;
  }
  count(side) {
    let n = 0;
    for (const s of this.squads) if (s.side === side) n += s.alive;
    return n;
  }
  centre(s) {
    let x = 0,
      z = 0,
      n = 0,
      u = 0,
      r = 0;
    for (const m of s.men)
      if (m.alive && !m.gone) {
        x += m.x;
        z += m.z;
        n++;
        if (m.sup > 0.8) u++;
        if (m.run) r++;
      }
    s.alive = n;
    s.running = r;
    if (n) {
      s.cx = x / n;
      s.cz = z / n;
      s.sup = u / n;
    }
  }

  // ---- cover ----
  slot(m, l, d) {
    const S = this.C.nodes[l][d + 1],
      x = m.squad.sx + m.ox;
    let b = null,
      bd = 1e9;
    for (const q of S) {
      if (q.who && q.who !== m && q.who.alive && !q.who.gone && q.who.dst === q) continue;
      const k = Math.abs(q.x - x) + (q.t || q.tree ? 0 : 9) + this.R() * 5;
      if (k < bd) {
        bd = k;
        b = q;
      }
    }
    if (b) {
      b.who = m;
      if (b.tree) return Object.assign(b, { oz: m.own ? 0.8 : -0.8 });
    }
    return b;
  }
  // A crater near this point, or the point itself.
  near(x, z, m) {
    let b = null,
      bd = 10;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const c of this.C.grid.get(key(x + i * CELL, z + j * CELL)) || []) {
          const d = Math.hypot(c.x - x, c.z - z);
          if (d < bd && !(c.who && c.who !== m && c.who.alive && Math.hypot(c.who.x - c.x, c.who.z - c.z) < c.r + 1 && c.r < 2.8)) {
            bd = d;
            b = c;
          }
        }
    if (!b) return [x, z, 0];
    b.who = m;
    const a = this.R() * 6.28,
      r = b.r * (b.r > 2.6 ? 0.5 : 0.2);
    return [b.x + Math.cos(a) * r, b.z + Math.sin(a) * r, b.r];
  }

  // ---- one step ----
  update(dt) {
    this.t += dt;
    this.noise = Math.min(4, this.noise + dt * 15);
    for (const s of this.squads) {
      s.q -= dt;
      if (s.q < 0) {
        this.centre(s);
        this.think(s, 0.25 - s.q);
        s.q = 0.25;
      }
    }
    for (const g of this.guns) this.gun(g, dt);
    this.nt = (this.nt || 0) - dt;
    if (this.nt < 0) {
      this.hold(0.5);
      this.nt = 0.5;
      this.command();
      this.clean();
    }
    this.shells(dt);
    this.smoke(dt);
    this.front(dt);
  }
  // who holds what
  strength(l, d) {
    const x = LANES[l].x,
      z = nodeZ(l, d);
    let o = 0,
      e = 0;
    for (const s of this.squads) {
      if (!s.alive || Math.abs(s.cx - x) > 110 || Math.abs(s.cz - z) > 90) continue;
      for (const m of s.men)
        if (m.alive && !m.gone && Math.abs(m.x - x) < 72 && Math.abs(m.z - z) < 24) {
          const k = m.sup > 1 ? 0.45 : 1;
          s.side ? (o += k) : (e += s.fierce ? TUNE.front.fierce : s.order === 'attack' ? k * this.force : k);
        }
    }
    for (const g of this.guns)
      if (g.v.alive && !g.quiet && g.kind !== 'pickup' && Math.abs(g.v.x - x) < 90 && Math.abs(g.v.z - z) < (g.side ? 60 : 130)) g.side ? (o += 2.5) : (e += g.kind === 'tank' ? 5 : 3.5);
    return { o, e };
  }
  hold(dt) {
    for (let l = 0; l < 3; l++) {
      this.adv[l] += (this.lv.adv + this.tide - this.adv[l]) * (1 - Math.exp(-dt / 120));
      this.pushT[l] += dt;
      const a = this.strength(l, this.f[l]),
        inside = this.squads.some((s) => !s.side && s.stage === 'assault' && s.l === l && Math.abs(s.cz - nodeZ(l, this.f[l])) < 34);
      this.loss[l] = clamp(this.loss[l] + (inside && a.e > a.o ? dt * (0.1 + (0.16 * (a.e - a.o)) / (a.e + a.o)) : -dt * 0.12), 0, 1);
      const b = this.f[l] < 3 ? this.strength(l, this.f[l] + 1) : { o: 0, e: 1 },
        ours = this.squads.some((s) => s.side && s.stage === 'assault' && s.l === l && Math.abs(s.cz - nodeZ(l, this.f[l] + 1)) < 34);
      this.gain[l] = clamp(this.gain[l] + (ours && b.o > b.e ? dt * (0.1 + (0.16 * (b.o - b.e)) / (b.e + b.o)) : -dt * 0.12), 0, 1);
      if (this.loss[l] >= 1 && this.f[l] > -1) this.flip(l, 0);
      else if (this.gain[l] >= 1) this.flip(l, 1);
    }
  }
  flip(l, side) {
    const d = side ? ++this.f[l] : this.f[l]--;
    this.loss[l] = this.gain[l] = 0;
    this.pushT[l] = 0;
    for (const s of this.squads) {
      if (s.l !== l || s.kind) continue;
      if (s.side === side) {
        // those who took it stay there
        if (s.order === 'attack' && s.d === d) this.give(s, 'hold', d);
      } else if (s.d === d || s.order === 'attack') this.give(s, 'back', side ? Math.min(3, d + 1) : d - 1);
    }
    this.adv[l] += side ? -0.05 : 0.08; // a new position is harder to hold than an old one
    if (this.onflip) this.onflip(l, d, side);
  }
  // order: hold, attack, back
  give(s, order, d) {
    s.order = order;
    s.d = d;
    s.pin = null;
    s.pinZ = undefined;
    s.ft = 0;
    s.bt = 0;
    s.stage = order === 'attack' ? 'bound' : '';
    for (const m of s.men) {
      m.dst = null;
      if (order === 'back') {
        m.run = 0;
        m.wait = this.rr(0, 1.4);
        m.sup = Math.min(m.sup, 1);
      }
    }
  }
  // our squad in front in this lane, if it can still fight
  lead(l, n = 3) {
    return this.squads.filter((s) => s.side && s.n && s.l === l && s.d === this.f[l] && s.alive >= n && s.order === 'hold').sort((a, b) => b.alive - a.alive)[0];
  }
  think(s, dt) {
    if (!s.alive) return;
    s.ft += dt;
    s.foeT = (s.foeT || 0) - dt;
    if (s.foeT < 0) {
      s.foeT = 0.8;
      this.find(s);
    }
    if (s.kind) return; // led by the plan
    if (s.order === 'gather') {
      // close together in dead ground, until it is time
      for (const m of s.men) if (!m.dst) m.dst = { x: s.pack.x + m.ox * 0.24 + (s.pack.of.indexOf(s) - 1) * 3, z: s.pack.z + m.oz * 0.8 };
      this.bounds(s, true, dt);
      return;
    }
    if (s.broken && s.order === 'attack' && (s.broken += dt) > 8) return void this.give(s, 'back', Math.min(3, this.f[s.l] + 1)); // it lost its nerve
    const own = s.side,
      z = nodeZ(s.l, s.d),
      men = s.men;
    if (s.order === 'attack') {
      if (s.stage === 'bound') {
        const stop = s.stop || 46;
        if (s.pin && s.pin.v.alive && !s.pin.quiet) {
          // held down by a machine gun: they get a little way out, and then they lie there
          if (s.pinZ === undefined) s.pinZ = s.cz;
          if (Math.abs(s.cz - s.pinZ) > (own ? 34 : 60)) {
            for (const m of men) if (m.alive) (m.sup = Math.max(m.sup, 1.7)), (m.fast = false);
            return;
          }
        } else if (s.pin) (s.pin = null), (s.pinZ = undefined);
        for (const m of men) if (!m.dst) m.dst = { x: s.sx + m.ox * 1.35, z: z + m.oz, stop };
        this.bounds(s, s.closest > (s.fierce ? 125 : 205), dt); // out of range they just run
        if (Math.abs(s.cz - z) < stop + 13) {
          s.stage = 'fight';
          s.ft = 0;
        }
        if (s.alive <= Math.max(1, s.size * 0.34) || s.ft > 150) this.give(s, 'back', own ? this.f[s.l] : Math.min(3, this.f[s.l] + 1));
      } else if (s.stage === 'fight') {
        const a = this.strength(s.l, s.d),
          def = own ? a.e : a.o;
        let att = 0;
        for (const q of this.squads) if (q.side === own && q.l === s.l && q.order === 'attack' && Math.abs(q.cz - z) < 90) att += q.alive * (1 - q.sup * 0.6);
        for (const g of this.guns) if (g.side === own && g.v.alive && !g.quiet && g.l === s.l && Math.abs(g.v.z - z) < 170 && g.kind !== 'pickup') att += 3;
        if (own && this.shaken[s.l] > this.t) att *= 1.7;
        const r = (att / Math.max(0.7, def)) * Math.exp((own ? 1 : -1) * this.adv[s.l]) * (own ? 1 : this.force);
        s.ratio = r;
        // an attack that the pilot has not hit goes in, always. One that he has hit depends on the numbers
        if (s.ft > 9 && ((s.fierce && s.alive > 2) || r > 1.15 || (s.ft > 32 && r > 0.85))) {
          for (const q of this.squads) if (q.side === own && q.l === s.l && q.order === 'attack' && q.stage === 'fight') this.charge(q);
        } else if ((s.ft > 16 && r < 0.4) || s.ft > 62 || s.alive <= Math.max(1, s.size * 0.34)) this.give(s, 'back', own ? this.f[s.l] : Math.min(3, this.f[s.l] + 1));
      } else {
        for (const m of men) if (m.alive && !m.dst) m.dst = this.slot(m, s.l, s.d) || { x: m.x, z };
        this.bounds(s, true, dt);
        if (s.ft > 40) s.stage = 'fight', (s.ft = 20);
        if (s.alive <= 1) this.give(s, 'back', own ? this.f[s.l] : Math.min(3, this.f[s.l] + 1));
      }
    } else {
      for (const m of men) if (m.alive && !m.dst) m.dst = this.slot(m, s.l, s.d) || { x: s.sx + m.ox, z: z + (own ? 6 : -6) };
      // behind their own line they simply run, spread out
      const safe = s.order === 'back' || (own ? s.cz > nodeZ(s.l, Math.max(0, Math.min(1, this.f[s.l]))) + 20 : s.cz < nodeZ(s.l, this.f[s.l] + 1) - 14);
      this.bounds(s, safe, dt);
      if (s.order === 'back' && s.ft > 14) s.order = 'hold';
    }
  }
  charge(s) {
    s.stage = 'assault';
    s.ft = 0;
    for (const m of s.men) {
      m.dst = null;
      m.wait = this.rr(0, 1.1);
      m.sup = Math.min(m.sup, 0.6);
    }
  }
  // One half runs while the other half shoots. fast: all of them run.
  bounds(s, fast, dt) {
    s.bt -= dt;
    let busy = 0;
    for (const m of s.men) if (m.alive && m.run && m.k === s.tm) busy++;
    if (!fast) {
      // the next half goes when most of the first is down
      if ((busy > 1 && s.bt > 0) || s.bt > 3) return;
      s.tm ^= 1;
      s.bt = 5.5;
    }
    for (const m of s.men) {
      if (!m.alive || m.run || !m.dst || (!fast && m.k !== s.tm) || m.wait > 0) continue;
      if (m.sup > (fast ? 1.6 : 0.7)) continue;
      const q = m.dst,
        dx = q.x - m.x,
        dz = q.z + (q.oz || 0) - m.z,
        d = Math.hypot(dx, dz),
        stop = q.stop || 0;
      if (d < stop + 1) continue;
      const L = fast ? this.rr(35, 55) : this.rr(19, 30);
      let p;
      if (d - stop < L + 5) {
        const k = (d - stop) / d;
        p = stop ? this.near(m.x + dx * k, m.z + dz * k, m) : [q.x, q.z + (q.oz || 0), q.r || 0];
        m.goes = stop ? null : q;
      } else {
        const j = this.rr(-5, 5);
        p = this.near(m.x + (dx / d) * L + j, m.z + (dz / d) * L, m);
        m.goes = null;
      }
      if (Math.hypot(p[0] - m.x, p[1] - m.z) < 1) {
        if (m.goes) this.arrive(m, p);
        continue;
      }
      m.tx = p[0];
      m.tz = p[1];
      m.tr = p[2];
      m.run = 1;
      m.fast = fast;
      m.wait = this.rr(0, fast ? 0.9 : 1.3);
      m.trench = 0;
      m.deep = 0;
      m.runT = 0;
    }
  }
  arrive(m) {
    m.run = 0;
    m.trench = m.goes && m.goes.t ? 1 : 0;
    m.deep = m.trench || (m.tr || 0) > 2.2 || (m.goes && m.goes.tree) ? 1 : 0;
    m.stT = 0;
    if (!m.trench) m.f = Math.max(m.f, 0.7);
  }

  // ---- every man, every frame (called by units.js) ----
  man(m, dt, dr) {
    if (!m.alive) {
      m.pose = 'down';
      return;
    }
    if (m.sup > 0) m.sup -= dt;
    if (m.wait > 0) m.wait -= dt;
    if (!m.own && this.sky(m, dt, dr)) return;
    if (m.run && m.wait <= 0) {
      const ex = m.tx - m.x,
        ez = m.tz - m.z,
        e = Math.hypot(ex, ez);
      m.runT += dt;
      if (e < 0.6 || m.runT > 16) this.arrive(m);
      else if (m.sup > 1.4 && !m.fast) {
        // fire close by: down on the spot
        m.run = 0;
        m.wait = this.rr(0.4, 1.6);
        m.deep = 0;
      } else {
        let a = Math.atan2(ex, ez) - m.yaw;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        m.yaw += clamp(a, -7 * dt, 7 * dt);
        const v = (m.carry || m.sp + (m.fast ? 0.5 : 0)) * (Math.abs(a) > 1 ? 0.4 : 1);
        m.x += Math.sin(m.yaw) * v * dt;
        m.z += Math.cos(m.yaw) * v * dt;
        if (this.W.solids.get(m.x, m.z)) {
          P[0] = m.x;
          P[1] = m.y + 1;
          P[2] = m.z;
          this.W.collide(P, V0, 0.35);
          V0[0] = V0[1] = V0[2] = 0;
          m.x = P[0];
          m.z = P[2];
        }
        m.y = this.W.height(m.x, m.z);
        m.pose = m.s = 'run';
        return;
      }
    }
    if (m.carry) {
      m.pose = m.s = 'prone';
      return;
    }
    // in cover: pick someone, fire a burst, keep the head down when it gets hot
    const s = m.squad;
    m.n -= dt;
    if (m.n < 0) {
      m.n = this.rr(1.1, 2.3);
      let t = null;
      const F = s.foes;
      if (F.length && m.sup < 1) {
        t = F[(this.R() * this.R() * F.length) | 0];
        if (!t.alive || t.gone || !this.W.sees(m.x, this.W.base(m.x, m.z) + UP, m.z, t.x, this.W.base(t.x, t.z) + UP, t.z)) t = null;
      }
      m.tgt = t;
    }
    m.stT -= dt;
    if (m.stT < 0) {
      const hot = m.sup > 0.55,
        t = m.tgt;
      const st = hot ? 'prone' : m.deep ? (t ? 'aim' : 'idle') : t && m.brave > 0.75 ? 'aim' : m.k && s.order === 'hold' && !t && s.quietT > 12 ? 'idle' : 'prone';
      if (st !== m.st) {
        m.st = st;
        m.stT = hot ? this.rr(0.8, 1.6) : this.rr(1.2, 2.6);
      }
    }
    m.pose = m.s = m.st;
    const t = m.tgt;
    if (t && t.alive) {
      m.yaw = Math.atan2(t.x - m.x, t.z - m.z);
      m.f -= dt;
      if (m.f < 0 && m.sup < 0.9) {
        m.burst++;
        if (m.burst % 4) m.f = 0.11;
        else {
          m.f = this.rr(1.4, 3.8);
          this.hit(m, t);
        }
        this.trace(m, t);
      }
    } else if (!s.foes.length) m.yaw += Math.sin(this.t * 0.4 + m.ph * 9) * 0.1 * dt;
    else if (!t && this.R() < dt) m.yaw = (m.own ? Math.PI : 0) + this.rr(-0.5, 0.5);
  }
  trace(m, t) {
    const h = m.pose === 'prone' ? 0.45 : 1.45;
    if (m.burst % 4 !== 1) this.fx.tracer(m.x, m.y + h, m.z, t.x + this.rr(-1.6, 1.6), t.y + this.rr(0.1, 1.9), t.z + this.rr(-1.6, 1.6));
    const c = this.G.cam.position;
    if (m.burst % 2 && Math.abs(m.x - c.x) + Math.abs(m.z - c.z) < 330) this.flash(m.x + Math.sin(m.yaw) * 0.95, m.y + h, m.z + Math.cos(m.yaw) * 0.95, 0.3);
    if (this.noise > 1) {
      this.noise--;
      this.U.shots.push([m.x, m.y + 1, m.z]);
    }
  }
  open(t) {
    // how exposed he is
    return t.run && t.wait <= 0 ? 2.4 : t.pose === 'prone' ? (t.trench ? 0.12 : t.deep ? 0.4 : 0.75) : t.trench ? 0.5 : t.deep ? 0.8 : 1.4;
  }
  hit(m, t) {
    const d = Math.hypot(t.x - m.x, t.z - m.z),
      l = t.squad ? t.squad.l : 1,
      k = Math.exp((m.own ? 1 : -1) * this.adv[l]) * (this.shaken[l] > this.t ? (m.own ? 1.5 : 0.22) : 1),
      p = 0.042 * clamp(85 / d, 0.3, 2.6) * this.open(t) * k * (t.squad.pin ? 0.12 : 1) * (t.squad.fierce ? TUNE.front.tough : 1);
    if (this.R() < p) this.kill(t);
    else if (this.R() < 0.5) this.press(t, this.rr(0.3, 1.1));
  }
  press(t, n) {
    t.sup = Math.min(4.5, Math.max(t.sup, 0) + n * (t.trench ? 0.6 : 1) * (t.squad && t.squad.fierce ? 0.45 : 1));
  }
  kill(t, how = 'rifle') {
    if (!t.alive) return;
    this.tell(t, how);
    t.alive = false;
    t.by = t.own ? 'foe' : 'own';
    for (const o of t.squad.men) if (o.alive && Math.hypot(o.x - t.x, o.z - t.z) < 9) this.press(o, this.rr(0.6, 1.8));
  }
  tell(m, how) {
    // for tuning: what took whom
    const k = (m.own ? 'own ' : 'foe ') + how,
      c = (this.cause ||= {});
    c[k] = (c[k] || 0) + 1;
  }
  find(s) {
    // the closest foes, those who run first
    const L = this.fl || (this.fl = []);
    L.length = 0;
    let q = 1e9;
    for (const e of this.squads) {
      if (e.side === s.side || !e.alive || e.kind === 'bed') continue;
      const D = Math.hypot(e.cx - s.cx, e.cz - s.cz);
      if (D > 290) continue;
      for (const m of e.men)
        if (m.alive && !m.gone) {
          const d = Math.hypot(m.x - s.cx, m.z - s.cz);
          q = Math.min(q, d);
          L.push([d - (m.run ? 60 : 0), m]);
        }
    }
    L.sort((a, b) => a[0] - b[0]);
    s.foes = L.slice(0, 9).map((a) => a[1]);
    s.closest = q;
    s.quietT = L.length ? 0 : (s.quietT || 0) + 0.8;
  }
  // The enemy and the drone: some shoot, some get down, some get away. Returns true when that is what he does now.
  sky(m, dt, dr) {
    const U = this.U;
    if (m.air > 0) {
      m.air -= dt;
      this.air++;
      const dx = dr.p[0] - m.x,
        dy = dr.p[1] - m.y - 1.5,
        dz = dr.p[2] - m.z,
        d = Math.hypot(dx, dy, dz);
      if (!dr.active || d > Math.max(80, U.range * U.eye * 1.2) || m.sup > 2) m.air = 0;
      m.pose = m.s = 'aim';
      if (U.threats && m.point > U.threats.t) m.pose = 'point';
      m.tgt = null;
      m.yaw = Math.atan2(dx, dz);
      if (U.threats && U.threats.engage) {
        // the guns of threats.js: rounds that have to be dodged
        m.airL = (m.airL || 0) - dt;
        if (m.airL < 0) {
          m.airL = 0.4;
          m.sees = this.W.sees(m.x, this.W.base(m.x, m.z) + 1.5, m.z, ...dr.p);
        }
        m.burst += U.threats.engage(m, 'rifle', m.x + Math.sin(m.yaw) * 0.7, m.y + (m.trench ? 2.05 : 1.45), m.z + Math.cos(m.yaw) * 0.7, m.sees, dt) || 0;
      } else {
        m.f -= dt;
        if (m.f < 0) {
          m.burst++;
          m.f = m.burst % 4 ? 0.13 : this.rr(0.5, 1.5);
          U.shoot(m.x, m.y + 1.45, m.z, dr, d);
        }
      }
      if (m.air <= 0) {
        m.airT = this.rr(2, 7);
        m.f = 1;
      }
      return true;
    }
    m.airT -= dt;
    if (m.airT > 0) return false;
    m.airT = this.rr(0.35, 0.8);
    if (!dr.active) return false;
    const dx = dr.p[0] - m.x,
      dz = dr.p[2] - m.z,
      d = Math.hypot(dx, dr.p[1] - m.y - 1.5, dz);
    if (d > U.range * U.eye) {
      m.spook = 0;
      return false;
    }
    if (!this.W.sees(m.x, this.W.base(m.x, m.z) + 1.5, m.z, ...dr.p)) return false;
    if (d < 38 && !m.spook) {
      m.spook = 1;
      if (m.brave < 0.35) {
        m.sup = Math.max(m.sup, 1.8);
        m.stT = 0;
        return false;
      }
      if (m.brave < 0.6 && !m.trench) {
        const a = Math.atan2(-dx, -dz) + this.rr(-1, 1);
        m.tx = m.x + Math.sin(a) * 10;
        m.tz = m.z + Math.cos(a) * 10;
        m.tr = 0;
        m.goes = null;
        m.run = 1;
        m.runT = 0;
        m.fast = 1;
        m.wait = 0;
        return false;
      }
    }
    if (m.brave > 0.3 && this.airN < this.lv.air && m.sup < 1 && (!m.run || d < 85)) {
      m.air = U.threats ? this.rr(2.6, 4.6) : this.rr(1.4, 3.2);
      m.sees = true;
      m.f = this.rr(0.2, 0.7);
      this.airN++;
    }
    return false;
  }
  boom(x, z, k) {
    const R = 17 + 9 * k;
    for (const s of this.squads) {
      if (!s.alive || Math.hypot(s.cx - x, s.cz - z) > R + 45) continue;
      for (const m of s.men) {
        const d = Math.hypot(m.x - x, m.z - z);
        if (m.alive && d < R) {
          m.sup = Math.max(m.sup, 1 + (1 - d / R) * this.rr(1.5, 3.2));
          m.stT = 0;
          m.air = 0;
        }
      }
    }
  }

  // ---- machine guns, vehicles and their fire ----
  gun(g, dt) {
    const v = g.v;
    if (g.move) g.move(dt);
    if (!v.alive || g.quiet || g.kind === 'pickup' || g.kind === 'truck' || g.kind === 'uaz' || g.kind === 'mortarpit') return;
    if (g.crew && !g.crew.some((m) => m.alive)) {
      g.quiet = true;
      return;
    }
    const D = this.G.q,
      dr = !D.dead && D.armed && Math.hypot(D.p[0] - v.x, D.p[2] - v.z) < (v.d.range || 0) * this.U.hear * this.U.eye && !g.side && v.d.gun;
    g.look -= dt;
    if (g.look < 0) {
      g.look = 1.4;
      g.tgt = this.aimed(g);
    }
    const s = g.tgt;
    let ok = false;
    if (s && s.alive) {
      let a = Math.atan2(s.cx - v.x, s.cz - v.z) - v.yaw - g.yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      g.yaw += clamp(a, -1.1 * dt, 1.1 * dt);
      ok = Math.abs(a) < 0.12;
    } else g.yaw *= 1 - dt * 0.3;
    if (dr) {
      // busy with the drone: the men on the ground get a break
      g.yaw = v.tur ? v.tur.rotation.y : 0;
      if (g.kind !== 'tank') return;
    } else if (v.tur && !v.toss) v.tur.rotation.y = g.yaw;
    g.t -= dt;
    if (g.t > 0 || !ok) return;
    const mg = !!g.crew,
      A = v.yaw + g.yaw,
      L = mg ? 1.1 : 2.6,
      x = v.x + Math.sin(A) * L,
      z = v.z + Math.cos(A) * L,
      y = v.y + (mg ? 1.12 : g.kind === 'tank' ? 1.95 : 1.9),
      up = s.men.filter((m) => m.alive),
      m = up[(this.R() * up.length) | 0];
    if (!m) return;
    if (g.kind === 'tank') {
      g.t = this.rr(6.5, 9.5);
      this.flash(x + Math.sin(A) * 3, y, z + Math.cos(A) * 3, 1.6);
      this.fx.tracer(x, y, z, m.x, m.y + 1, m.z);
      this.U.shots.push([x, y, z, 'tank']);
      this.shell(m.x + this.rr(-4.5, 4.5), m.z + this.rr(-3, 5), 0.85, 0.75);
      return;
    }
    g.b++;
    const n = mg ? 11 : 5;
    g.t = g.b % n ? (mg ? 0.085 : 0.17) : mg ? this.rr(0.7, 1.7) : this.rr(1.8, 3.4);
    const e = mg ? 3 : 2.4,
      tx = m.x + this.rr(-e, e),
      tz = m.z + this.rr(-e, e);
    if (g.b % 2 || !mg) this.fx.tracer(x, y, z, tx, m.y + this.rr(0, 1.4), tz);
    if (g.b % 3 === 0 || !mg) this.dirt(tx, tz, mg ? 0.5 : 0.9);
    if (g.b % 4 === 0) this.flash(x, y, z, 0.35);
    if (this.noise > 0.5) {
      this.noise -= 0.5;
      this.U.shots.push([x, y, z, mg ? 'mg' : 'cannon']);
    }
    if (g.b % n === 0) {
      const k = Math.exp((g.side ? 1 : -1) * this.adv[s.l]) * (!g.side && this.shaken[s.l] > this.t ? 0.3 : 1);
      if (this.R() < 0.045 * this.open(m) * k * (mg ? 1 : 1.3) * (s.pin ? 0.6 : 1) * (s.fierce ? TUNE.front.tough : 1)) this.kill(m, 'mg');
      for (const o of up) if (Math.hypot(o.x - m.x, o.z - m.z) < 16) o.sup = Math.max(o.sup, this.rr(1.6, 3.4) * (o.trench ? 0.7 : 1));
    }
  }
  aimed(g) {
    const v = g.v,
      H = v.y + 1.6;
    let b = null,
      bd = g.side ? 230 : 330;
    for (const s of this.squads) {
      if (s.side === g.side || !s.alive || s.kind) continue;
      const d = Math.hypot(s.cx - v.x, s.cz - v.z) - (s === g.want ? 200 : 0) - (s.order === 'attack' ? 40 : 0);
      if (d < bd && this.W.sees(v.x, H, v.z, s.cx, this.W.base(s.cx, s.cz) + UP, s.cz)) {
        bd = d;
        b = s;
      }
    }
    return b;
  }
  flash(x, y, z, k) {
    this.fx.emit(x, y, z, 0, 0, 0, 0.5 * k, 1.1 * k, 0.07, [9, 6, 2.4], [5, 2, 0.5], 1, { add: 1, fade: 0 });
    if (k > 1) for (let i = 0; i < 4; i++) this.fx.emit(x, y, z, this.rr(-2, 2), this.rr(0, 1.5), this.rr(-2, 2), 0.8, 3, this.rr(0.8, 1.6), GREY, GREY, 0.45, { drag: 2 });
  }
  dirt(x, z, k) {
    const y = this.W.height(x, z);
    this.fx.emit(x, y + 0.1, z, this.rr(-0.5, 0.5), this.rr(1.5, 3.5) * k, this.rr(-0.5, 0.5), 0.2 * k, 1.1 * k, this.rr(0.4, 0.8), EARTH, DUST, 0.7, { g: 4, drag: 1.5, fade: 0.02 });
  }
  // Artillery, mortar and tank shells. kill: chance for a man in the open right where it lands.
  shell(x, z, k, kill, spare) {
    this.fx.blast(x, this.W.height(x, z), z, k);
    if (this.R() < 0.4) this.fx.fires.push({ x, y: this.W.base(x, z), z, s: 0.32, rate: 1.6, life: 26, t: 0 });
    for (const s of this.squads)
      if (s.alive && s.side !== spare && Math.hypot(s.cx - x, s.cz - z) < 60)
        for (const m of s.men) {
          const d = Math.hypot(m.x - x, m.z - z);
          if (m.alive && d < 5 * k && this.R() < kill * (1 - d / (6 * k)) * (m.trench ? 0.3 : m.deep || m.pose === 'prone' ? 0.6 : 1)) {
            this.tell(m, 'shell');
            this.U.soldiers.blast([x, m.y, z]);
            m.alive = false;
            m.by = m.own ? 'foe' : 'own';
          }
        }
  }
  // rounds on their way: [time, x, z, size, kill, spare]
  barrage(side, x, z, n, r = 20, gap = 1.6) {
    this.rain = this.rain || [];
    for (let i = 0; i < n; i++) this.rain.push([this.t + 2 + i * gap + this.rr(0, 0.8), x + this.rr(-r, r), z + this.rr(-r, r) * 0.6, this.rr(0.75, 1.1), 0.35, side]);
  }
  shells(dt) {
    if (this.rain && this.rain.length)
      this.rain = this.rain.filter((r) => {
        if (r[0] > this.t) return true;
        this.shell(...r.slice(1));
        return false;
      });
    const a = this.arty;
    for (let i = 0; i < 3; i++) a[i] -= dt;
    const l = (this.R() * 3) | 0,
      L = LANES[l];
    if (a[0] < 0) {
      // theirs, on and around our positions. Worse while their mortar is alive.
      const mortar = this.guns.some((g) => g.kind === 'mortarpit' && g.v.alive && !g.quiet && g.on);
      a[0] = mortar ? this.rr(2.6, 5) : this.rr(8, 14);
      const t = mortar && this.mortarL !== undefined ? this.mortarL : l;
      this.shell(LANES[t].x + this.rr(-48, 48), nodeZ(t, this.f[t]) + this.rr(-24, 20), this.rr(0.8, 1.2), 0.22, 0);
    }
    if (a[1] < 0) {
      a[1] = this.rr(7, 12);
      this.shell(L.x + this.rr(-45, 45), nodeZ(l, Math.min(3, this.f[l] + 1)) + this.rr(-16, 22), this.rr(0.8, 1.15), 0.18, 1);
    }
    if (a[2] < 0) {
      // the war goes on to both sides and behind the enemy line
      a[2] = this.rr(2.5, 7);
      const w = this.R() < 0.5 ? -1 : 1,
        x = w * this.rr(330, 620),
        c = this.G.cam.position;
      if (this.R() < 0.55) {
        const s = this.R() < 0.5,
          z = (s ? 420 : -30) + curve(x),
          y = this.W.height(x, z) + 1.5;
        for (let i = 0; i < 5; i++) this.fx.tracer(x + this.rr(-9, 9), y, z, x + this.rr(-70, 70), y + this.rr(-6, 14), s ? -40 : 430);
      } else if (Math.hypot(x - c.x, 200 - c.z) > 170) {
        const z = this.rr(20, 390);
        this.fx.blast(x, this.W.height(x, z), z, this.rr(1.1, 1.9));
      }
    }
  }
  // a smoke screen for the attack
  screen(x, z, T = 26) {
    for (let i = 0; i < 4; i++) this.smokes.push({ x: x + (i - 1.5) * 17 + this.rr(-4, 4), z: z + this.rr(-5, 5), t: T + this.rr(-3, 3), a: -i * 0.7 });
  }
  smoke(dt) {
    for (const s of this.smokes) {
      s.t -= dt;
      s.a += dt * 3.2;
      while (s.a > 1) {
        s.a--;
        this.fx.emit(s.x + this.rr(-1, 1), this.W.base(s.x, s.z) + 0.5, s.z + this.rr(-1, 1), this.rr(-0.9, 0.9), this.rr(0.5, 1.6), this.rr(-0.9, 0.9), 1.2, this.rr(6, 10), this.rr(8, 13), WHITE, WHITE2, 0.42, { drag: 0.5, wind: 0.7, g: -0.05, fade: 0.2 });
      }
    }
    if (this.smokes.length) this.smokes = this.smokes.filter((s) => s.t > 0);
    this.airN = this.air;
    this.air = 0;
  }

  // ---- the two commanders ----
  command() {
    const f = this.f;
    for (const s of this.squads) {
      if (!s.side || !s.n) continue;
      // our squads: fill up when it is calm, a wiped out squad comes back from the reserve
      const calm = s.order === 'hold' && s.sup < 0.4;
      s.refill -= 0.5 * (calm ? 1 : 0.4);
      if (s.alive < s.size && s.refill < 0 && (s.order === 'hold' || !s.alive) && this.pool > 0 && this.count(1) < 38) {
        if (!s.alive) {
          s.l = (s.n - 1) % 3;
          this.give(s, 'hold', Math.min(0, f[s.l]));
          s.men.length = 0;
          s.cx = LANES[s.l].x;
          s.cz = 590;
        }
        const n = s.alive ? 1 : 3;
        for (let i = 0; i < n && this.pool > 0; i++) {
          this.pool--;
          this.recruit(s, LANES[s.l].x + this.rr(-14, 14), 588 + i * 4 + this.rr(-2, 2));
        }
        s.refill = s.alive ? 6 : 9;
        this.centre(s);
      }
      if (s.order !== 'hold') continue;
      const l = s.l;
      // where it belongs
      const alone = !this.squads.some((q) => q !== s && q.side && q.n && q.l === l && q.d === f[l] && q.alive >= 3);
      const hot = this.squads.some((q) => !q.side && q.l === l && q.order === 'attack' && q.alive > 2); // everybody forward
      const d = s.d > f[l] ? f[l] : alone || hot ? f[l] : s.first ? f[l] : Math.max(Math.min(0, f[l]), f[l] - 1);
      if (d !== s.d) {
        s.sx = LANES[l].x + (s.first || d !== f[l] ? 0 : 20);
        this.give(s, 'hold', d);
      }
      // the trench is lost: the squads there and next door take it back
      if (f[l] === -1 && s.alive >= 4 && this.pushT[l] > TUNE.front.retake) this.give(s, 'attack', 0);
    }
    for (let l = 0; l < 3; l++) {
      if (f[l] === -1 && this.pushT[l] > TUNE.front.retake + 6) {
        const s = this.squads.find((q) => q.side && q.n && q.l !== l && Math.abs(q.l - l) === 1 && q.order === 'hold' && q.d === 0 && q.alive >= 4 && f[q.l] >= 0);
        if (s && !this.squads.some((q) => q.side && q.l === l && q.order === 'attack')) {
          s.l = l;
          s.sx = LANES[l].x;
          this.give(s, 'attack', 0);
        }
      }
      // the enemy keeps a squad in the position he holds
      if (f[l] < 3) {
        const G = this.squads.filter((s) => !s.side && !s.kind && s.l === l && s.order !== 'attack');
        let n = 0;
        for (const s of G) {
          n += s.alive;
          if (s.order === 'hold' && s.d !== f[l] + 1) this.give(s, 'hold', f[l] + 1);
        }
        this.need = this.need || [0, 0, 0];
        this.need[l] = n < 4 ? this.need[l] + 0.5 : 0;
        if (this.need[l] > this.lv.back && this.count(0) < this.lv.cap && this.men() < MAXMEN - 5) {
          this.need[l] = 0;
          this.spawn(0, l, 5, { d: f[l] + 1 });
        }
        // too many after a failed attack: the rest goes to the rear
        if (n > 8) {
          const s = G.filter((q) => q.d >= 2 && q.order !== 'gather').sort((a, b) => a.alive - b.alive)[0];
          if (s && !s.leave) s.leave = 1;
        }
      }
    }
    for (const s of this.squads)
      if (s.leave)
        for (const m of s.men) {
          if (!m.alive || m.gone) continue;
          m.dst = { x: LANES[s.l].x + m.ox * 2, z: -225 };
          if (m.z < -212) m.gone = true;
        }
    this.squads = this.squads.filter((s) => s.n || s.alive || s.keep);
  }
  men() {
    let n = 0;
    for (const s of this.squads) n += s.alive;
    return n;
  }
  // An attack on the position in front. n squads of six. Returns them.
  assault(l, n, o = {}) {
    const A = [];
    for (let i = 0; i < n; i++) {
      if (this.men() > MAXMEN - 6 || this.count(0) > this.lv.cap - 5) {
        // no room for more people: those who hold the position in front go themselves
        const s = this.squads.find((q) => !q.side && !q.kind && q.l === l && q.order === 'hold' && q.alive >= 4 && !q.leave);
        if (!s) break;
        this.give(s, 'attack', this.f[l]);
        s.fierce = true;
        s.lost = 0;
        A.push(s);
        continue;
      }
      const s = this.spawn(0, l, o.size || 6, o.at ? { x: o.at[0] + (i - (n - 1) / 2) * 7, z: o.at[1] } : { z: (this.f[l] >= 2 ? -190 : this.f[l] === 1 ? -46 : 90) - this.rr(0, 26) - i * 14, x: LANES[l].x + (i - (n - 1) / 2) * 34 + this.rr(-8, 8), sx: (i - (n - 1) / 2) * 30 });
      this.give(s, 'attack', this.f[l]);
      s.bt = i * 2;
      s.why = o.why;
      s.fierce = true; // until the pilot has hit it
      A.push(s);
    }
    return A;
  }
  // An attack that gathers first: everybody together in a place our people cannot see into. Two men lost to the pilot there, and it is over
  // before it began. After that the squads spread out, and each of them must be stopped on its own.
  pack(l, n) {
    const z0 = nodeZ(l, this.f[l]),
      X = LANES[l].x,
      W = this.W;
    let b = null,
      bs = -1e9;
    for (let i = 0; i < 60; i++) {
      const x = X + this.rr(-46, 46),
        z = z0 - this.rr(150, 205);
      if (W.solids.get(x, z) || W.tree([x, W.base(x, z) + 1, z], 3) || Math.abs(x - roadX(z)) < 8) continue;
      let s = this.R() * 0.4 - W.base(x, z) * 0.05;
      for (const e of [-20, 0, 20]) if (!W.sees(X + e, W.base(X + e, z0) + 1.2, z0, x, W.base(x, z) + 1, z)) s += 1;
      if (s > bs) {
        bs = s;
        b = [x, z];
      }
    }
    if (!b) b = [X, z0 - 175];
    const P = { x: b[0], z: b[1], l, lost: 0, broken: false, of: [] };
    P.of = this.assault(l, n, { at: [b[0], b[1] - 62] });
    P.of.forEach((s, i) => {
      this.give(s, 'gather', Math.min(3, this.f[l] + 1));
      s.pack = P;
      s.sx = X + (i - (P.of.length - 1) / 2) * 32;
      for (const m of s.men) m.sup = 0;
    });
    return P.of.length ? P : null;
  }
  scatter(P) {
    if (P.broken) return;
    P.broken = true;
    for (const s of P.of) {
      s.fierce = false;
      this.give(s, 'back', Math.min(3, this.f[P.l] + 1));
    }
  }
  // Our own attack on the next position.
  push(l, both = true) {
    const d = this.f[l] + 1;
    if (d > 3) return null;
    const A = this.squads.filter((s) => s.side && s.n && s.l === l && s.order === 'hold' && s.alive >= 4).sort((a, b) => b.d - a.d || b.alive - a.alive);
    if (!A.length) return null;
    const S = both ? A.slice(0, 2) : A.slice(0, 1);
    S.forEach((s, i) => {
      s.sx = LANES[l].x + (S.length > 1 ? (i ? 22 : -22) : 0);
      this.give(s, 'attack', d);
      s.stop = 40;
    });
    this.pushT[l] = 0;
    this.shaken[l] = this.t + (d === 2 ? 135 : 80);
    return S;
  }
  // The player did something that counts in this lane.
  help(l, n) {
    this.adv[l] = clamp(this.adv[l] + n * (n > 0 ? 1.4 * TUNE.front.help : 1), -0.8, 1);
  }
  clean() {
    // count the fallen, and let the oldest go when there are many and nobody is looking
    let dead = 0;
    for (const s of this.squads)
      for (const m of s.men)
        if (!m.alive && !m.counted) {
          m.counted = 1;
          m.own ? this.fallen.own++ : this.fallen.foe++;
          if (m.by === 'drone') {
            this.byDrone = (this.byDrone || 0) + 1;
            this.help(s.l, 0.055);
            // the squad has lost its nerve: from now on our people can stop it themselves
            s.lost = (s.lost || 0) + 1;
            if (s.order === 'gather' && ++s.pack.lost >= TUNE.front.crowd) this.scatter(s.pack);
            if (s.fierce && s.lost >= TUNE.front.nerve) {
              s.fierce = false;
              s.broken = 0.01;
              for (const q of s.men) if (q.alive) this.press(q, this.rr(1.5, 3));
            }
          }
        }
    const M = this.U.men,
      c = this.G.cam.position;
    for (const m of M) if (!m.alive && !m.gone) dead++;
    for (let i = 0; i < M.length && dead > 34; i++) {
      const m = M[i];
      if (m.alive || m.gone || Math.hypot(m.x - c.x, m.z - c.z) < 70) continue;
      m.gone = true;
      dead--;
    }
    if (M.length > 140) this.U.men = M.filter((m) => !m.gone);
    for (const s of this.squads) if (s.men.length > 12) s.men = s.men.filter((m) => m.alive && !m.gone);
    for (const f of this.fx.fires) if (!f.far && f.t > 40 && f.rate > 5) f.rate = 4; // wrecks keep smoking, but cost less
    for (const f of this.fx.fires) if (!f.far && f.life === 150) f.life = 1e9;
  }

  // ---- the line on the maps ----
  front(dt) {
    const k = 1 - Math.exp(-dt * 0.5),
      B = this.lz;
    for (let l = 0; l < 3; l++) {
      let o = nodeZ(l, this.f[l]) - 9 + this.loss[l] * 14,
        e = nodeZ(l, Math.min(3, this.f[l] + 1)) + 9 - this.gain[l] * 14;
      for (const s of this.squads) {
        if (!s.alive || s.l !== l || s.kind || s.order !== 'attack') continue;
        if (s.side) o = Math.min(o, s.cz - 5);
        else e = Math.max(e, s.cz + 5);
      }
      if (e > o - 16) {
        const m = (e + o) / 2;
        e = m - 8;
        o = m + 8;
      }
      B.o[l] = lerp(B.o[l], o, k);
      B.e[l] = lerp(B.e[l], e, k);
    }
  }
  // Points of both lines from west to east.
  line() {
    return bend(this.lz.o, this.lz.e);
  }
  // metres of ground on average, larger is better for us
  pos() {
    let s = 0;
    for (let l = 0; l < 3; l++) s -= nodeZ(l, this.f[l]);
    return s / 3;
  }
  gained() {
    return Math.round(this.pos() - this.pos0);
  }
}
const P = [0, 0, 0],
  V0 = [0, 0, 0],
  GREY = [0.2, 0.19, 0.18],
  EARTH = [0.17, 0.13, 0.09],
  DUST = [0.3, 0.25, 0.18],
  WHITE = [0.26, 0.26, 0.255],
  WHITE2 = [0.34, 0.34, 0.335],
  N1 = new T.Vector3(),
  F1 = new T.Vector3(),
  S1 = new T.Vector3(),
  M1 = new T.Matrix4();
// A vehicle that rests on four points, so it drives over trenches and craters instead of down into them.
function wide() {
  const w = this.U.world,
    s = Math.sin(this.yaw),
    c = Math.cos(this.yaw),
    a = this.d.size[2] * 0.36,
    b = this.d.size[0] * 0.42,
    h = (f, r) => {
      const x = this.x + s * f + c * r,
        z = this.z + c * f - s * r;
      return Math.max(w.height(x, z), w.base(x, z) - 0.45);
    },
    fl = h(a, b),
    fr = h(a, -b),
    bl = h(-a, b),
    br = h(-a, -b),
    y = (fl + fr + bl + br) / 4,
    k = this.y === undefined ? 1 : 0.14;
  this.y = this.y === undefined ? y : lerp(this.y, y, 0.2);
  F1.set(s * 2 * a, (fl + fr - bl - br) / 2, c * 2 * a);
  S1.set(c * 2 * b, (fl + bl - fr - br) / 2, -s * 2 * b);
  N1.crossVectors(F1, S1).normalize();
  if (N1.y < 0) N1.negate();
  this.sn = this.sn ? this.sn.lerp(N1, k).normalize() : N1.clone();
  const f = F1.set(s, 0, c).addScaledVector(this.sn, -(s * this.sn.x + c * this.sn.z)).normalize(),
    r = S1.crossVectors(this.sn, f);
  M1.makeBasis(r, this.sn, f);
  this.o.quaternion.setFromRotationMatrix(M1);
  this.o.position.set(this.x, this.y, this.z);
  const q = this.box;
  q.x = this.x;
  q.z = this.z;
  q.y0 = this.y;
  q.y1 = this.y + this.d.size[1];
  q.c = c;
  q.s = s;
}
export const NEST = () => (TYPES.nest ? 'nest' : 'mgpost'); // the nest from threats.js when it is there
