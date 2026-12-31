// Gaps: real openings the drone has to go through, one after the other. A barn door, a window, a hole in a wall, between two trunks.
// They are marked in the picture with corner brackets that lie on the opening, and everything around them is covered: whoever passes
// beside, over or under is shot down by guns that stand there and have been laid on that ground in advance (threats.barrage()).
//
// In a story: S.gaps(list, o). Everywhere else: G.gaps.add(list, o). Both give the row back: {next, passed, done, tries}.
//   list    [{ id, x, y, z, yaw, w, h, name }]. x, y, z: the middle of the opening. yaw: the heading you fly through with, like a drone's
//           (0 is north, towards -z). w, h: width and height in metres.
//   o.deny  { from, half, deep }. from: guns that exist already (vehicles, soldiers), or places [x, z] or {x, z, y}. A place gets a
//           machine gun nest, and a soldier when it has a y, the height of the floor he stands on. Without from, three nests are placed
//           where they see most. half: how far to each side of the opening they cover (150). deep: how far behind it (120).
//           deny: false: nobody shoots.
//           by: function(gap, p, dt), instead of guns: called every step from the line on, until it has taken the drone.
//   o.single  only the next opening has a frame. An opening with the name '' has no text
//   o.skip  a line of openings that only show the way (no guns): any of them can be flown through in any order, and one he has gone past is gone
//           too. A mark never stands behind him. Each new drone begins with all of them again.
//   o.seen  a function: false hides the marks for now, as when the picture is gone.
//   o.line  what is said on the radio when the first one comes near. '' for nothing. Left out: a line from the pool gap.only.
//   o.start {x, z, yaw, v, h} or a function: where the next drone starts after a miss. Left out: in a story the mission's own place
//           (S.launch), which has to be the start of the run, else 5 seconds before the opening. An opening is never a checkpoint.
//   o.miss  'checkpoint': a miss takes a story back to its checkpoint. Or a function(gap, lost) that does what the mission wants. Otherwise only the drone is lost, and the row starts again.
// On G.bus: 'gap' {id, ok, n, of, row}. ok false: went round it and was shot down.
import * as T from 'three';
import { clamp, lerp, Geo, matte, rng } from './util.js';
import { C, FONT } from './brand.js';
import { store } from './input.js';
import { pool } from './lines.js';
import { SOUNDS, play } from './hitsound.js';
const EDGE = 'rgba(10,10,10,.85)',
  SLACK = 0.35, // m outside the opening that still counts: the walls decide what is possible, and doubt is to his advantage
  HALF = 150,
  DEEP = 120,
  PAST = 2.5, // m behind an opening: he went past it. Only for o.skip
  AHEAD = 5, // s before the opening where the next drone starts
  hyp = Math.hypot;

// ---- sounds ----
const ping = (X, o, t, f, v, d) => {
  const a = X.createOscillator(),
    g = X.createGain();
  a.type = 'triangle';
  a.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0006, t + d);
  a.connect(g).connect(o);
  a.start(t);
  a.stop(t + d + 0.01);
};
SOUNDS.gap = (X, o, t, last) => {
  ping(X, o, t, 1180, 0.3, 0.05);
  ping(X, o, t + 0.055, 1770, 0.34, last ? 0.09 : 0.12);
  if (last) ping(X, o, t + 0.13, 2360, 0.34, 0.2);
};

export class Row {
  constructor(M, list, o = {}) {
    this.M = M;
    this.G = M.G;
    this.o = o;
    this.list = list.map((d) => ({ w: 3, h: 3, yaw: 0, ...d, ok: false, was: false, fx: -Math.sin(d.yaw || 0), fz: -Math.cos(d.yaw || 0), rx: Math.cos(d.yaw || 0), rz: -Math.sin(d.yaw || 0) }));
    this.tries = 0; // how many were shot down going round
    this.tried = this.told = this.off = false;
    this.doom = null; // he went round one of them: {t, gap}
    this.warnT = 0;
    const D = o.deny === false ? null : o.deny || {};
    this.deny = D && { half: HALF, deep: DEEP, ...D };
    this.guns = [];
    if (this.deny && !D.by) (D.from || this.sites()).forEach((p) => this.gun(p));
  }
  get next() {
    return this.off ? null : this.list.find((g) => !g.ok) || null;
  }
  get passed() {
    return this.list.filter((g) => g.ok).length;
  }
  get done() {
    return this.off || !this.next;
  }
  // [across, up, along] from the middle of an opening. along is under 0 before it.
  at(g, p) {
    const x = p[0] - g.x,
      z = p[2] - g.z;
    return [x * g.rx + z * g.rz, p[1] - g.y, x * g.fx + z * g.fz];
  }
  reset(from = 0) {
    this.list.forEach((g, i) => {
      if (i >= from) g.ok = false;
      g.was = false;
    });
    this.doom = null;
    this.warnT = 0;
  }

  // ---- the guns ----
  gun(p) {
    const U = this.G.units,
      g0 = this.list[0];
    let u = p;
    if (!p.d && p.pose === undefined && p.alive === undefined) {
      const x = p.x ?? p[0],
        z = p.z ?? p[1],
        yaw = p.yaw ?? Math.atan2(g0.x - x, g0.z - z);
      if (p.y !== undefined) {
        u = U.man(x, z, { floor: p.y, room: 0.2 });
        u.yaw = yaw;
      } else {
        u = U.vehicle('nest', x, z, yaw);
        u.d = { ...u.d, arc: 2.6, rate: 2 };
        u.crew = U.man(x - Math.sin(yaw) * 0.55, z - Math.cos(yaw) * 0.55, { nest: u });
        u.crew.yaw = yaw;
      }
      u.laid = 1; // it stands there for this and nothing else
    }
    u.gap = this; // threats.engage() leaves the firing to the row
    this.guns.push({ who: u, x: 0, y: 0, z: 0, gap: Math.random() * 0.05 });
  }
  // where the muzzle is when it is turned towards p
  muzzle(g, p) {
    const u = g.who,
      a = Math.atan2(p[0] - u.x, p[2] - u.z),
      far = u.d ? 1.3 : 0.7;
    g.x = u.x + Math.sin(a) * far;
    g.z = u.z + Math.cos(a) * far;
    g.y = u.y + (u.d ? (u.d.arc ? u.d.ty + 0.05 : 2.5) : u.trench ? 2.05 : 1.45);
  }
  lay(g, p) {
    const u = g.who,
      a = Math.atan2(p[0] - u.x, p[2] - u.z);
    if (!u.d) return void (u.yaw = a);
    if (!u.tur) return;
    u.tur.rotation.y = a - u.yaw;
    if (u.d.arc) u.tur.rotation.x = -clamp(Math.atan2(p[1] - u.y - 1, hyp(p[0] - u.x, p[2] - u.z)), -0.1, 1.3);
  }
  // Can a round from here reach p?
  open(g, p) {
    const x = p[0] - g.x,
      y = p[1] - g.y,
      z = p[2] - g.z,
      d = hyp(x, y, z) || 1;
    return this.G.threats.cast(g.x, g.y, g.z, x / d, y / d, z / d, d) > d - 0.5;
  }
  get alive() {
    return this.guns.filter((g) => g.who.alive);
  }
  // points around the openings where somebody going round would be a moment after the line
  *around() {
    const D = this.deny,
      W = this.G.world;
    for (const g of this.list)
      for (const s of [-60, -30, -14, -6, 0, 6, 14, 30, 60])
        for (const h of [2, 9, 25])
          for (const a of [4, 14]) {
            if (Math.abs(s) > D.half || (Math.abs(s) < g.w / 2 + 2 && h < g.h + 2)) continue;
            const x = g.x + g.rx * s + g.fx * a,
              z = g.z + g.rz * s + g.fz * a,
              p = [x, W.height(x, z) + h, z];
            if (!W.collide(p.slice(), [0, 0, 0], 0.4)) yield p;
          }
  }
  // For the tests, and for whoever places guns: which of those points no gun can reach.
  blind() {
    const P = [...this.around()];
    return { of: P.length, blind: P.filter((p) => !this.alive.some((g) => (this.muzzle(g, p), this.open(g, p)))) };
  }
  // three places behind the line that together see as much of it as possible
  sites() {
    const g = this.list[0],
      e = this.list[this.list.length - 1],
      W = this.G.world,
      P = [...this.around()].map((p) => ({ p, n: 0 })),
      L = [];
    for (const a of [22, 38, 58])
      for (const s of [-70, -45, -26, -13, 13, 26, 45, 70]) {
        const x = e.x + g.rx * s + g.fx * a,
          z = e.z + g.rz * s + g.fz * a,
          y = W.height(x, z);
        if (W.collide([x, y + 1, z], [0, 0, 0], 1.6) || this.list.some((q) => hyp(q.x - x, q.z - z) < 12)) continue;
        const m = { x, y: y + 1.13, z };
        L.push({ m, see: P.filter((q) => this.open(m, q.p)) });
      }
    const out = [];
    while (out.length < 3 && L.length) {
      const val = (l) => l.see.reduce((n, q) => n + (q.n ? 0.12 : 1), 0) - out.reduce((n, o) => n + 30 / (4 + hyp(o[0] - l.m.x, o[1] - l.m.z)), 0),
        b = L.reduce((a, l) => (val(l) > val(a) ? l : a));
      L.splice(L.indexOf(b), 1);
      b.see.forEach((q) => q.n++);
      out.push([b.m.x, b.m.z]);
    }
    return out;
  }
  // Nobody can see him where he hides. Then it is somebody in the grass or on the stairs who does.
  hidden(p) {
    const W = this.G.world,
      n = this.guns[0] ? this.guns[0].who : this.list[0],
      a0 = Math.atan2(n.x - p[0], n.z - p[2]);
    for (const r of [24, 40, 14, 60, 7])
      for (let i = 0; i < 16; i++) {
        const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.39,
          x = p[0] + Math.sin(a) * r,
          z = p[2] + Math.cos(a) * r;
        for (const y of [W.height(x, z) + 1.3, p[1]]) {
          const g = { who: { x, z }, x, y, z, gap: 0 };
          if (y > W.height(x, z) + 0.3 && !W.collide([x, y, z], [0, 0, 0], 0.3) && this.open(g, p)) return g;
        }
      }
    return null;
  }

  // ---- one step ----
  // a, b: where the drone was and is. v: its speed.
  step(a, b, v, dt) {
    const G = this.G,
      D = this.deny;
    if (this.quietT > 0 && (this.quietT -= dt) <= 0) this.release();
    if (this.o.skip) return this.lead(a, b, dt);
    if (this.doom) return this.shoot(b, dt);
    let g = this.next;
    if (!g) return;
    if (D && !D.by && !this.alive.length) {
      // every gun is gone: nobody covers it any more
      this.off = true;
      return this.M.told('gap', { id: g.id, ok: true, open: true, n: this.passed, of: this.list.length, row: this });
    }
    this.look(g, b, v);
    for (; (g = this.next); ) {
      const p = this.at(g, a),
        q = this.at(g, b);
      if (p[2] < -0.05 || q[2] < -0.05) g.was = true;
      if (p[2] < 0 && q[2] >= 0) {
        const k = p[2] / (p[2] - q[2]),
          s = lerp(p[0], q[0], k),
          u = lerp(p[1], q[1], k);
        if (Math.abs(s) <= g.w / 2 + SLACK && Math.abs(u) <= g.h / 2 + SLACK) {
          a = a.map((c, i) => lerp(c, b[i], k));
          dt *= 1 - k;
          this.through(g, dt);
          if (this.o.loop || this.done) return;
          continue; // two openings close together
        }
      }
      if (g.was && q[2] > 0) this.round(g, q);
      else if (D && !D.by && q[2] < 0) this.near(g, q, v, dt);
      return;
    }
  }
  // Where along the way from a to b he went through g, 0 to 1, or -1. Which way the drone points or leans is no matter, only which way it went.
  cross(g, a, b) {
    const p = this.at(g, a),
      q = this.at(g, b);
    if (!(p[2] < 0 && q[2] >= 0)) return -1;
    const k = p[2] / (p[2] - q[2]);
    return Math.abs(lerp(p[0], q[0], k)) <= g.w / 2 + SLACK && Math.abs(lerp(p[1], q[1], k)) <= g.h / 2 + SLACK ? k : -1;
  }
  // o.skip: the openings only show the way
  lead(a, b, dt) {
    this.list.forEach((g, i) => {
      const k = g.ok ? -1 : this.cross(g, a, b);
      if (k < 0) return;
      for (let j = 0; j < i; j++) this.list[j].ok = true;
      this.through(g, dt * (1 - k));
    });
    for (let g; (g = this.next) && this.at(g, b)[2] > PAST; ) g.ok = true;
  }
  // the first time it comes near
  look(g, b, v) {
    if (this.told || hyp(b[0] - g.x, b[2] - g.z) > Math.max(80, hyp(...v) * AHEAD)) return;
    this.told = true;
    const l = this.o.line ?? (this.deny && !this.M.said ? pick('gap.only') : '');
    if (l) this.M.say(l);
    this.M.said = true;
  }
  through(g, late) {
    g.ok = true;
    this.warnT = 0;
    const n = this.passed,
      of = this.list.length;
    if (this.done && this.deny) this.quietT = 4;
    if (this.o.pass) this.o.pass(g, late);
    else {
      this.M.show(of > 1 && !this.o.skip ? `THROUGH ${n} OF ${of}` : 'THROUGH');
      play(this.G.snd, 'gap', n === of);
    }
    this.M.flash = 0;
    this.M.told('gap', { id: g.id, ok: true, n, of, row: this });
  }
  round(g, q) {
    if (!this.deny) {
      // in the race: it does not count, and the way on is back
      if (!g.missed && q[2] > 2.5 && hyp(q[0], q[1], q[2]) < 40) {
        g.missed = true;
        this.o.missed && this.o.missed(g);
      }
      return;
    }
    if (q[2] > this.deny.deep || Math.abs(q[0]) > this.deny.half) return;
    this.doom = { t: 0, dark: 0, gap: g };
    this.tried = true;
  }
  // On the way to pass outside it: fire that crosses in front, early enough to brake and turn.
  near(g, q, v, dt) {
    const D = this.deny,
      f = v[0] * g.fx + v[2] * g.fz;
    this.warnT -= dt;
    if (f > 0.5 && -q[2] < 0.75 * f + (f * f) / 40 + 3) {
      const t = -q[2] / f,
        s = q[0] + (v[0] * g.rx + v[2] * g.rz) * t,
        u = q[1] + v[1] * t,
        out = Math.max(Math.abs(s) - g.w / 2, Math.abs(u) - g.h / 2);
      if (out > 0.8 + 1.2 * t && Math.abs(s) < D.half + 5) {
        if (this.warnT <= 0) this.warned = (this.warned || 0) + 1;
        this.warnT = 0.4;
      }
    }
    if (this.warnT > 0) {
      const p = this.G.q.p,
        l = this.alive;
      l.forEach((e) => (this.muzzle(e, p), this.lay(e, p)));
      const see = l.filter((e) => this.open(e, p));
      this.G.threats.barrage(see.length ? see : l, false, dt);
    }
  }
  // He went round. They fire until it is down.
  shoot(p, dt) {
    const d = this.doom,
      T = this.G.threats;
    d.t += dt;
    d.look = (d.look || 0) - dt;
    if (this.deny.by) this.deny.by(d.gap, p, dt);
    else if (d.look <= 0) {
      d.look = 0.08;
      const l = this.alive;
      l.forEach((e) => this.muzzle(e, p));
      d.see = l.filter((e) => this.open(e, p));
      if (d.see.length) d.dark = 0;
      else if ((d.dark += 0.08) > 0.25) {
        const h = this.hidden(p);
        if (h) (d.see = [h]), (d.hid = (d.hid || 0) + 1);
      }
    }
    if (!this.deny.by) {
      for (const e of d.see) if (e.who.alive) this.muzzle(e, p), this.lay(e, p);
      T.barrage(d.see.length ? d.see : this.alive, true, dt);
    }
    if (T.L.never && d.t > 1.3) {
      // the setting says that nobody hits: then going round costs nothing, and the mission can go on
      this.doom = null;
      d.gap.ok = true;
      this.M.told('gap', { id: d.gap.id, ok: true, round: true, n: this.passed, of: this.list.length, row: this });
      if (this.done) this.quietT = 4;
    }
  }
  // Guns the mission had already are themselves again. The nests made for this stay silent, their field is behind him.
  release() {
    for (const g of this.guns) if (!g.who.laid) g.who.gap = null;
  }
  // the drone is gone
  fell(L) {
    if (this.o.skip) return this.reset();
    if (this.done && !this.doom) return;
    const g = this.doom && this.doom.gap,
      n = this.next,
      q = n && this.at(n, L.p);
    if (this.passed || (q && q[2] > -90 && Math.abs(q[0]) < 90)) this.tried = true;
    if (!this.o.loop) this.reset();
    if (!g) return;
    this.tries++;
    L.note = 'You missed the gap.'; // the reason, for whoever writes it on the picture
    L.gap = g.id;
    const V = this.G.ops.tv.V; // the card SHOT DOWN, see strike.js
    if (V && V.L === L) V.sub = [V.sub, 'YOU MISSED THE GAP'].filter(Boolean).join(', ');
    if (this.tries < 3 && typeof this.o.miss !== 'function') this.M.say(pick('gap.missed'));
    this.M.told('gap', { id: g.id, ok: false, n: 0, of: this.list.length, row: this });
    const S = this.G.story;
    if (typeof this.o.miss === 'function') this.o.miss(g, L);
    else if (this.o.miss === 'checkpoint' && S) S.fail('gap', { text: L.note });
  }
  // Where the next drone starts, or null when the mission may decide.
  from() {
    const G = this.G,
      o = this.o;
    if (!this.tried || this.done || !this.deny) return null;
    if (o.start) {
      const s = typeof o.start === 'function' ? o.start() : o.start;
      return { v: 14, ...s, y: s.y ?? G.world.height(s.x, s.z) + (s.h ?? 6) };
    }
    if (G.story) return null; // back to the start of the run, and all of them again
    const g = this.next,
      own = G.m.from && G.m.from(G);
    if (own && this.at(g, [own.x, own.y, own.z])[2] < -35) return null;
    const v = 14,
      L = G.ops.launch;
    let b = null;
    for (const r of [v * AHEAD, 58, 84, 46, 100])
      for (const a of [0, 0.12, -0.12, 0.25, -0.25, 0.45, -0.45]) {
        const yaw = g.yaw + a,
          x = g.x + Math.sin(yaw) * r,
          z = g.z + Math.cos(yaw) * r;
        for (const h of [3, 6, 11]) {
          const l = L.lane(x, z, yaw, v, h);
          if (!l) continue;
          const c = l.cost + Math.abs(a) * 20 + Math.abs(r - v * AHEAD) * 0.2 + Math.abs(l.y - g.y);
          if (!b || c < b.c) b = { c, x, y: l.y, z, yaw, v };
        }
      }
    if (b) return b;
    const x = g.x - g.fx * v * AHEAD,
      z = g.z - g.fz * v * AHEAD;
    return { x, y: Math.max(g.y, G.world.height(x, z)) + 9, z, yaw: g.yaw, v };
  }
}
const pick = (k) => {
  const l = pool(k);
  return l[(Math.random() * l.length) | 0];
};

export class Gaps {
  constructor(G) {
    this.G = G;
    this.rows = [];
    this.v = new T.Vector3();
    this.made = [];
    this.clear();
    G.bus.on('spawn', () => {
      this.pp = null;
      for (const r of this.rows) for (const g of r.list) g.was = g.missed = false;
    });
    G.bus.on('lost', () => {
      for (const r of this.rows.slice()) r.fell(G.lost);
      if (this.race) this.race.lost();
    });
  }
  add(list, o) {
    const r = new Row(this, list, o);
    this.rows.push(r);
    return r;
  }
  clear() {
    for (const r of this.rows) for (const g of r.guns) g.who.gap = null;
    for (const f of this.made) f();
    this.made.length = this.rows.length = 0;
    this.race = this.pp = this.box = null;
    this.said = false; // the first gap of a mission is explained on the radio
    this.text = '';
    this.textT = 0;
    this.flash = 9;
  }
  show(s, t = 0.9) {
    this.text = s;
    this.textT = t;
  }
  say(id) {
    const S = this.G.story;
    S ? S.say(id, { old: 4 }) : this.G.line(id);
  }
  told(k, e) {
    this.G.bus.emit(k, e);
  }
  from() {
    for (const r of this.rows) {
      const f = r.from();
      if (f) return f;
    }
    return null;
  }
  // After the guns and the soldiers have moved, before the rounds do.
  update(dt) {
    const G = this.G,
      q = G.q;
    this.textT -= dt;
    this.flash += dt;
    if (!this.rows.length || q.dead || G.ops.launch.hold) return void (this.pp = null);
    const p = q.p.slice(),
      a = this.pp;
    // the first moment of a drone, and one that has been put somewhere else, is not a way it flew
    if (a && hyp(p[0] - a[0], p[1] - a[1], p[2] - a[2]) < q.speed * dt * 2 + 3) for (const r of this.rows.slice()) !q.dead && r.step(a, p, q.v, dt);
    this.pp = p;
    if (this.race) this.race.tick();
  }

  // ---- on the picture ----
  warn(W) {
    const L = this.G.lost;
    if (L) return; // the reason is on the card, see fell()
    if (this.textT > 0) W.push([this.text, 0]);
    if (this.rows.some((r) => r.warnT > 0 && !r.doom)) W.push(['ALL COVERED, TURN BACK', 1]);
  }
  // A marker of something else that would stand in the opening. The gap comes first.
  covers(x, y) {
    const b = this.box;
    return !!b && x > b[0] && x < b[1] && y > b[2] && y < b[3];
  }
  px(x, y, z) {
    const N = this.G.nav,
      p = N.proj(x, y, z),
      e = this.G.cam.matrixWorld.elements,
      c = this.G.cam.position;
    return [p.x * innerWidth, p.y * innerHeight, (-(x - c.x) * e[8] - (y - c.y) * e[9] - (z - c.z) * e[10]) / (p.d || 1), p.d];
  }
  draw(dt) {
    const G = this.G,
      N = G.nav;
    this.box = null;
    if (!this.rows.length || G.state !== 'fly' || G.obsOn || G.lost) return;
    const g = N.c.getContext('2d'),
      W = innerWidth,
      H = innerHeight,
      u = H / 500;
    N.iq = (N.iq || new T.Quaternion()).copy(G.cam.quaternion).invert();
    g.save();
    // the sight stays free
    g.beginPath();
    g.rect(0, 0, W, H);
    g.rect(W / 2 - 25 * u, H / 2 - 16 * u, 50 * u, 32 * u);
    g.clip('evenodd');
    if (this.flash < 0.24) this.burst(g, W, H, u);
    if (G.set.gapmark !== 0 || G.set.danger !== 2 || this.race)
      for (const r of this.rows) {
        const n = r.next;
        if (!n || r.doom || (r.o.seen && !r.o.seen())) continue;
        const i = r.list.indexOf(n),
          m = r.list[i + 1] || (r.o.loop && r.list[0]);
        if (m && m !== n && !r.o.single) this.mark(g, r, m, W, H, u, false);
        this.mark(g, r, n, W, H, u, true);
      }
    g.restore();
  }
  // four corners that lie on the opening
  mark(g, r, n, W, H, u, main) {
    const G = this.G,
      c = this.px(n.x, n.y, n.z),
      d = c[3];
    if (!main && (d > 160 || c[2] < 0.1)) return;
    const V = G.view,
      R = hyp(W, H) / 2,
      F = V.curve ? R / V.diag : R / Math.tan(V.diag), // pixels in a radian
      to = hyp(c[0] - W / 2, c[1] - H / 2),
      // far away it is no smaller than this, and when it is what he aims at the corners stand outside the sight
      k = main && c[2] > 0 ? clamp(1.35 - to / (30 * u), 0, 1) : 0,
      hw = Math.max(n.w / 2 + 0.07, (lerp(13, 32 * u, k) * d) / F),
      hh = Math.max(n.h / 2 + 0.07, (lerp(12, 21 * u, k) * d) / F),
      near = clamp(1 - (d - 12) / 110, 0, 1),
      al = main ? lerp(0.88, 1, near) : 0.38,
      P = (s, h) => this.px(n.x + n.rx * s, n.y + h, n.z + n.rz * s);
    if (main && this.arrow(g, r, n, c, W, H, u)) return;
    const arm = Math.min(hw, hh) * 0.42,
      lines = [];
    let x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9;
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const l = [];
        for (const [s, h] of [[arm, 0], [arm / 2, 0], [0, 0], [0, arm / 2], [0, arm]]) l.push(P(i * (hw - s), j * (hh - h)));
        const q = l[2];
        x0 = Math.min(x0, q[0]);
        x1 = Math.max(x1, q[0]);
        y0 = Math.min(y0, q[1]);
        y1 = Math.max(y1, q[1]);
        if (l.every((e) => e[2] > 0.05)) lines.push(l);
      }
    g.lineJoin = 'miter';
    g.lineCap = 'square';
    const w = (main ? lerp(2, 3.2, near) : 1.4) * Math.max(0.9, u * 0.7);
    for (const [e, col, a] of [
      [w + 3.4, EDGE, al * 0.85],
      [w, C.osd, al],
    ]) {
      g.globalAlpha = a;
      g.lineWidth = e;
      g.strokeStyle = col;
      g.beginPath();
      for (const l of lines) l.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
      g.stroke();
    }
    g.globalAlpha = 1;
    if (!main) return;
    this.box = [x0, x1, y0, y1];
    if (d > 5 && !G.nav.led && n.name !== '') this.label(g, `${n.name || 'GAP'} ${Math.round(d)} m`, x0, x1, y0, y1, W, H, u);
  }
  // The name and how far, over the opening or beside it, never in it and never on other text.
  label(g, s, x0, x1, y0, y1, W, H, u) {
    const N = this.G.nav,
      z = Math.round(clamp(12.5 * u * 0.75, 13, 18));
    g.font = `700 ${z}px ${FONT.osd}`;
    const w = g.measureText(s).width / 2 + 5,
      mx = clamp((x0 + x1) / 2, w + 12, W - w - 12),
      my = clamp((y0 + y1) / 2, 40, H - 40);
    for (const [x, y] of [
      [mx, y0 - 9],
      [mx, y1 + z + 6],
      [x1 + w + 8, my],
      [x0 - w - 8, my],
      [mx, y0 - 30],
      [mx, y1 + z + 28],
      [x1 + w + 8, y0],
      [x0 - w - 8, y0],
      // a crowded edge: step towards the middle of the picture until there is room
      ...[50, 80, 110, 140, 180].flatMap((e) => [
        [mx, my + Math.sign(H / 2 - my) * e],
        [mx + Math.sign(W / 2 - mx) * (w + e), my],
        [mx + Math.sign(W / 2 - mx) * (w + e), my + Math.sign(H / 2 - my) * e],
      ]),
    ]) {
      const a = x - w,
        b = x + w,
        c = y - z,
        d = y + 5;
      if (a < 8 || b > W - 8 || c < 8 || d > H - 8) continue;
      if (a < W / 2 + 25 * u && b > W / 2 - 25 * u && c < H / 2 + 16 * u && d > H / 2 - 16 * u) continue;
      if (N.areas.some((q) => a < q.x + q.w && b > q.x && c < q.y + q.h && d > q.y)) continue;
      if (N.lab.some((q) => Math.abs(q[0] - x) < q[2] + w + 4 && Math.abs(q[1] - y) < 18)) continue;
      return this.write(g, s, x, y);
    }
  }
  write(g, s, x, y) {
    g.textAlign = 'center';
    g.lineJoin = 'round';
    g.lineWidth = 4;
    g.strokeStyle = EDGE;
    g.strokeText(s, x, y);
    g.fillStyle = C.osd;
    g.fillText(s, x, y);
  }
  // Out of the picture: a small arrow at the edge.
  arrow(g, r, n, c, W, H, u) {
    const N = this.G.nav,
      mx = 54,
      my = 48,
      dx = c[0] - W / 2,
      dy = c[1] - H / 2;
    if (c[2] > 0.1 && c[0] > mx && c[0] < W - mx && c[1] > my && c[1] < H - my) return false;
    // so close that some of it is still in the picture
    if (c[2] > 0.2 && c[3] < Math.max(n.w, n.h)) return false;
    const [x, y] = N.edge(dx, dy, Math.min((W / 2 - mx) / Math.abs(dx || 1e-6), (H / 2 - my) / Math.abs(dy || 1e-6)), W, H);
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(dy, dx));
    g.beginPath();
    g.moveTo(11, 0);
    g.lineTo(-5, -8);
    g.lineTo(-5, 8);
    g.closePath();
    g.lineJoin = 'round';
    g.lineWidth = 4.5;
    g.strokeStyle = EDGE;
    g.stroke();
    g.fillStyle = C.osd;
    g.fill();
    g.restore();
    if (n.name !== '') this.label(g, `${n.name || 'GAP'} ${Math.round(c[3])} m`, x - 12, x + 12, y - 12, y + 12, W, H, u);
    return true;
  }
  // Through: the corners he flew between leave the picture.
  burst(g, W, H, u) {
    const k = this.flash / 0.24,
      e = 1 - (1 - k) ** 2,
      x = lerp(80, 215, e) * u,
      y = lerp(58, 165, e) * u,
      a = 24 * u;
    g.lineCap = 'square';
    for (const [w, col] of [
      [6.5, EDGE],
      [3, C.osd],
    ]) {
      g.globalAlpha = (1 - k) ** 0.7;
      g.lineWidth = w * Math.max(0.9, u * 0.7);
      g.strokeStyle = col;
      g.beginPath();
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          g.moveTo(W / 2 + i * (x - a), H / 2 + j * y);
          g.lineTo(W / 2 + i * x, H / 2 + j * y);
          g.lineTo(W / 2 + i * x, H / 2 + j * (y - a));
        }
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  // ---- building ----
  // A plain wall with an opening in it, for a mission that has none where it needs one. n: the gap. o: {w, h, d, col}: size of the wall and its
  // colour. lift: metres of free air under it. The ground is found by itself. Gone when the row is.
  wall(n, o = {}) {
    const W = this.G.world,
      geo = new Geo(),
      { w = 26, h = 7, d = 0.3, col = '#6d5a43', lift = 0 } = o,
      yaw = n.yaw || 0,
      c = Math.cos(yaw),
      s = -Math.sin(yaw),
      cols = [],
      box = (a, y, bw, bh) => {
        const x = n.x + c * a,
          z = n.z + s * a,
          q = { x, z, y0: y, y1: y + bh, hx: bw / 2, hz: d / 2, c: Math.cos(yaw), s: Math.sin(yaw) };
        if (bh <= 0.02 || bw <= 0.02) return;
        W.solids.add(q, x, z, bw / 2 + 1);
        cols.push(q);
        // boards, so that it is seen how far away it is
        const N = Math.max(1, Math.round(bw / 0.42)),
          R = rng((a * 91 + y * 7) | 0);
        for (let i = 0; i < N; i++) {
          const e = ((i + 0.5) / N - 0.5) * bw;
          geo.at(x + c * e, y, z + s * e, yaw).box(0, bh / 2, (R() - 0.5) * 0.04, bw / N - 0.012, bh, d, new T.Color(col).multiplyScalar(0.72 + R() * 0.5));
        }
      };
    const up = lift || -0.6, // boards go a little into the ground
      g0 = W.height(n.x, n.z) + up,
      side = (w - n.w) / 2;
    for (const i of [-1, 1]) box(i * (n.w / 2 + side / 2), g0, side, h - up);
    box(0, n.y + n.h / 2, n.w, g0 + h - up - n.y - n.h / 2);
    box(0, g0, n.w, n.y - n.h / 2 - g0);
    const m = new T.Mesh(geo.build(), matte());
    m.castShadow = m.receiveShadow = true;
    this.G.scene.add(m);
    this.made.push(() => {
      this.G.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
      loose(W, cols);
    });
  }
}
// takes colliders out of the world again
const loose = (W, cols) => {
  const s = new Set(cols);
  for (const a of W.solids.m.values()) for (let i = a.length - 1; i >= 0; i--) if (s.has(a[i])) a.splice(i, 1);
};

// ==== RUIN RUN ====
// The clock and the splits. A gate that is missed does not count: the clock runs on, and the way on is back through it.
export class Race {
  constructor(G) {
    this.G = G;
    const M = G.gaps,
      s = store.get('course') || {},
      old = G.career && G.career.r ? G.career.r.lap : 0; // laps from before there were splits. The course is the same
    this.rec = s.t && s.v === 1 ? s : null; // the best lap with splits
    this.lap = G.lap = { i: -1, t: 0, n: 0, best: null, sp: [] };
    this.best = Math.min(this.rec ? this.rec.t : 1e9, old || 1e9);
    this.delta = null;
    const list = G.world.ruinCourse.map((g, i) => ({ id: 'gate' + (i + 1), x: g.x, y: g.y, z: g.z, yaw: g.yaw, w: g.w, h: g.h, name: 'GATE ' + (i + 1) }));
    this.row = M.add(list, { deny: false, loop: true, line: '', pass: (g, late) => this.pass(list.findIndex((q) => q.id === g.id), late), missed: (g) => this.missed(g) });
    M.race = this;
    gates(G);
  }
  pass(i, late) {
    const G = this.G,
      L = this.lap,
      now = G.t - late,
      N = this.row.list.length;
    let s = `GATE ${i + 1}`;
    if (!i) {
      if (L.i >= 0) {
        const t = now - L.t,
          first = this.best > 1e8,
          d = t - this.best;
        L.n++;
        this.last = t;
        this.delta = first ? null : d;
        L.best = Math.min(L.best || 1e9, t);
        s = `LAP ${t.toFixed(2)}` + (first ? '' : d < 0 ? '  NEW BEST' : `  +${d.toFixed(2)}`);
        if (!this.rec || t < this.rec.t) store.set('course', (this.rec = { v: 1, t, sp: L.sp.slice() }));
        this.best = Math.min(this.best, t);
        G.log(`Lap: ${t.toFixed(2)} s${first || d < 0 ? '. Your best so far.' : ''}`);
      } else s = 'GATE 1  CLOCK STARTED';
      L.t = now;
      L.sp = [0];
    } else {
      const t = (L.sp[i] = now - L.t);
      this.delta = this.rec ? t - this.rec.sp[i] : null;
      s += `  ${t.toFixed(1)}` + (this.rec ? `  ${sign(this.delta)}` : '');
    }
    L.i = (i + 1) % N;
    if (i === N - 1) this.row.reset(); // gate 1 again, and the lap is done there
    G.gaps.show(s, i ? 1.3 : 2);
    play(G.snd, 'gap', !i);
  }
  missed(g) {
    this.G.gaps.show(`MISSED ${g.name}, GO BACK`, 2.6);
    play(this.G.snd, 'deny');
  }
  tick() {
    const g = this.row.next;
    // on the right side of it again
    if (g.missed && this.row.at(g, this.G.q.p)[2] < -0.5) g.missed = false;
  }
  lost() {
    if (this.lap.i >= 0) this.G.log('The clock is stopped. A new run starts at gate 1.');
    this.lap.i = -1;
    this.lap.sp = [];
    this.delta = null;
    this.row.reset();
  }
}
const sign = (d) => (d < 0 ? '-' : '+') + Math.abs(d).toFixed(2);

// The gates themselves: what a squad finds in a ruined town. Fence posts, planks, barrier tape, rags, a sheet of plywood with a number.
function gates(G) {
  const W = G.world,
    g = W.ruinGates;
  if (!g.children.length) frames(W, g);
  g.visible = true;
  for (const c of g.userData.cols) W.solids.add(c, c.x, c.z, hyp(c.hx, c.hz) + 1);
  G.gaps.made.push(() => {
    g.visible = false;
    loose(W, g.userData.cols);
  });
}
function frames(W, group) {
  const geo = new Geo(),
    R = rng(51),
    cols = (group.userData.cols = []),
    num = { p: [], n: [], u: [] },
    wood = ['#8f7450', '#7c6343', '#9c8260', '#6e5a40'],
    N = W.ruinCourse.length,
    cv = document.createElement('canvas');
  cv.width = 128 * 4;
  cv.height = 128 * Math.ceil(N / 4);
  const x2 = cv.getContext('2d');
  W.ruinCourse.forEach((g, i) => {
    const h = g.h / 2, // half the height, and half the width
      e = g.w / 2,
      yaw = g.yaw,
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      // a: across to the right, b: up from the middle, d: towards the one who comes
      at = (a, b, d, roll = 0, pitch = 0, turn = 0) => geo.at(g.x + a * c + d * s, g.y + b, g.z - a * s + d * c, yaw + turn, pitch, roll),
      solid = (a, b, w, l) => cols.push({ x: g.x + a * c, z: g.z - a * s, y0: g.y + b, y1: g.y + b + l, hx: w / 2, hz: 0.06, c: Math.cos(yaw), s: Math.sin(yaw) }),
      free = i === 0, // stands by itself on the road
      floor = free ? W.height(g.x, g.z) - g.y : -h,
      top = h + 0.07;
    // posts and the beam across. They stand just outside the opening
    for (const q of [-1, 1]) {
      const lo = Math.max(floor, free ? -9 : -h - 0.1),
        l = top + 0.28 - lo;
      at(q * (e + 0.07), lo + l / 2, 0, q * (R() - 0.3) * 0.02).box(0, 0, 0, 0.11, l, 0.09, wood[(R() * 4) | 0], 0.92, 0.92);
      solid(q * (e + 0.07), lo, 0.12, l);
      // barrier tape wound around the post: bands of red and white
      for (let y = lo + 0.16, k = 0; y < top; y += 0.155, k++) at(q * (e + 0.07), y, 0, 0.32 * q).box(0, 0, 0, 0.128, 0.15, 0.108, k % 2 ? '#e8e4da' : '#c4301f');
      // and a loose end that hangs from it
      let ty = top - 0.1,
        tx = q * (e + 0.16),
        tz = 0.08;
      for (let k = 0; k < 7; k++) {
        const r = q * (0.35 + 0.5 * Math.sin(k * 1.3 + i));
        at(tx, ty, tz, r, 0.2 * Math.sin(k * 2 + i), 0.5 * Math.sin(k + i)).box(0, -0.075, 0, 0.06, 0.155, 0.006, k % 2 ? '#e8e4da' : '#c4301f');
        tx += Math.sin(r) * 0.14;
        ty -= Math.cos(r) * 0.14;
      }
      // a rag nailed to the top, the colour of a signal panel
      at(q * (e + 0.09), top + 0.24, 0.06, -q * 0.22, 0.12).box(q * 0.17, -0.13, 0, 0.36, 0.3, 0.01, '#d8641f', 0.94, 1, 0, 0);
      at(q * (e + 0.09), top + 0.02, 0.075, q * 0.3, 0.2).box(q * 0.12, -0.12, 0, 0.2, 0.26, 0.01, '#b9521b', 0.8, 1, 0, 0);
      if (free) {
        // sandbags at the foot, and a stay to the ground
        for (let k = 0; k < 5; k++) at(q * (e + 0.07) + (k % 3 - 1) * 0.36 + (k > 2 ? 0.18 : 0), lo + 0.1 + (k > 2 ? 0.17 : 0), 0.1, 0, 0, R() * 0.5).cyl(0, 0, 0, 0.12, 0.42, '#8a7c5c', 8, 'x', 0.1);
        at(q * (e + 0.75), lo + 0.75, 0, q * 0.72).box(0, 0, 0, 0.05, 2.05, 0.05, wood[1]);
      }
    }
    at(0, top, 0, 0.012).box(0, 0, 0, 2 * e + 0.5, 0.12, 0.08, wood[(R() * 4) | 0]);
    solid(0, top - 0.06, 2 * e + 0.3, 0.12);
    for (let k = 0, n = Math.round((2 * e) / 0.24); k < n; k += 1) if (k % 2) at(-e + ((k + 0.5) / n) * 2 * e, top, 0.045).box(0, 0, 0, 0.13, 0.1, 0.012, '#c4301f');
    // short strips from the beam, so that the top is seen against the sky. They hang above the opening's edge
    if (!free) at(0, -h - 0.05, 0.01, -0.01).box(0, 0, 0, 2 * e + 0.2, 0.09, 0.07, wood[(R() * 4) | 0]);
    // the plywood with the number, over the beam
    const bx = free ? 0 : g.side ? g.side * (e + 0.44) : i % 2 ? e * 0.55 : -e * 0.55,
      by = g.side ? h * 0.45 : top + 0.33,
      tilt = (R() - 0.5) * 0.12;
    at(bx, by, 0.02, tilt).box(0, 0, 0, 0.56, 0.5, 0.02, '#a58a5e').box(-0.2, -0.3, -0.02, 0.05, 0.3, 0.03, wood[0]).box(0.2, -0.3, -0.02, 0.05, 0.3, 0.03, wood[0]);
    const u = i % 4,
      v = (i / 4) | 0,
      M = new T.Matrix4().copy(geo.m);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const p = new T.Vector3(a * 0.27, b * 0.24, 0.013).applyMatrix4(M);
      num.p.push(p.x, p.y, p.z);
      num.n.push(s, 0, c);
      num.u.push((u + (a + 1) / 2) / 4, 1 - (v + (1 - b) / 2) / Math.ceil(N / 4));
    }
    x2.save();
    x2.translate(u * 128, v * 128);
    x2.fillStyle = '#a58a5e';
    x2.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 40; k++) {
      x2.fillStyle = `rgba(${R() < 0.5 ? '60,42,20' : '220,196,150'},.09)`;
      x2.fillRect(0, R() * 128, 128, 1 + R() * 2);
    }
    x2.fillStyle = '#1b1a17';
    x2.font = `900 ${i > 8 ? 88 : 104}px Impact,"DejaVu Sans Condensed",sans-serif`;
    x2.textAlign = 'center';
    x2.fillText(i + 1, 64, i > 8 ? 96 : 101);
    x2.restore();
  });
  const m = new T.Mesh(geo.build(), matte()),
    b = new T.BufferGeometry(),
    t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  b.setAttribute('position', new T.Float32BufferAttribute(num.p, 3));
  b.setAttribute('normal', new T.Float32BufferAttribute(num.n, 3));
  b.setAttribute('uv', new T.Float32BufferAttribute(num.u, 2));
  const k = new T.Mesh(b, new T.MeshLambertMaterial({ map: t }));
  m.castShadow = m.receiveShadow = k.receiveShadow = true;
  group.add(m, k);
}
