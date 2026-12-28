import { clamp, lerp } from './util.js';
import { TUNE } from './stake.js';
// Our people hold one place, and the enemy comes for them in waves, whether the pilot does anything or not. It runs in the forest
// and in the ruins. hold falls for every enemy who fires at them and comes back when it is quiet. What you see follows it: they lie
// down, move back and fall when it is bad, they get up and move forward when it is good, and the enemy works his way closer.
//
// Two kinds of groups: men in the field, who walk to a place around ours and fire from there, and men in a house, who stay in it and
// fire from its opening (door).
const rr = (a, b) => a + Math.random() * (b - a),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  FAR = 50, // they stop this far away when it goes well for us
  NEAR = 17; // and here when it does not
export class Siege {
  // o: x, z, yaw (the way our people face), groups [{ x, z, m, door, name, fresh }]. fresh(g): makes the men when their wave starts
  constructor(G, o) {
    Object.assign(this, { G, U: G.units, W: G.world, k: TUNE[G.mid], h: 1, t: 0, wave: 0, next: 0, stun: 0, on: false }, o);
    this.next = this.k.first;
    this.own = [];
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw),
      n = this.k.own;
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * 3.1 + rr(-0.6, 0.6),
        b = -Math.abs(i - (n - 1) / 2) * 1.1 + rr(-1, 1),
        m = this.U.man(this.x + c * a + s * b, this.z - s * a + c * b, { own: 1 });
      m.yaw = this.yaw;
      m.q = [m.x, m.z];
      m.w = rr(0, 2);
      m.act = { step: (dt) => this.guard(m, dt) };
      this.own.push(m);
    }
    for (const g of this.groups) g.n = g.m.filter((m) => m.alive).length;
  }
  get live() {
    return this.own.filter((m) => m.alive);
  }
  d(m) {
    return Math.hypot(m.x - this.x, m.z - this.z);
  }
  // the groups that are on their way or firing
  get active() {
    return this.groups.filter((g) => g.on && g.n > 0);
  }
  // those who fire at us now
  fires(g) {
    return g.door ? g.m.filter((m) => m.alive).length : g.m.filter((m) => m.alive && !m.gone && this.d(m) < FAR + 14).length;
  }
  update(dt) {
    const k = this.k,
      G = this.G;
    if (this.over) return this.shoot(dt);
    if (!this.on) {
      // it starts when he takes off, and in the end without him
      this.t += dt;
      if (this.t < k.idle && (G.ops.launch.hold || (G.sent < 2 && !G.lost && G.flown < 1))) return;
      this.on = true;
      this.t = 0;
    }
    this.t += dt;
    this.stun = Math.max(0, this.stun - dt);
    // who has been taken since last time
    for (const g of this.groups) {
      const n = g.m.filter((m) => m.alive).length;
      if (n < g.n) {
        this.h += k.hit * (g.n - n) + (n ? 0 : k.broke);
        if (g.on) this.stun = k.stun;
        if (!n && !this.active.length) this.next = Math.max(this.next, k.breath);
      }
      g.n = n;
    }
    // the next wave: on time, or a while after the last one is beaten
    const A = this.active;
    if (this.wave < k.waves.length) {
      this.next -= dt;
      if (!A.length && this.wave) this.next = Math.min(this.next, k.breath);
      if (this.next < 0) this.call(k.waves[this.wave++]);
    } else if (!A.length) this.call(9);
    let p = 0;
    for (const g of A) p += this.fires(g);
    this.press = p;
    const v = p ? -p * k.press * (this.stun > 0 ? 0.15 : 1) : k.rest;
    this.rate = v;
    const L = this.live.length / this.own.length;
    this.h = clamp(this.h + v * dt, 0, 0.4 + 0.6 * L);
    // people fall when it is bad, one at each step down, and do not get up again
    const fall = Math.floor((0.72 - this.h) / 0.13) + 1,
      down = this.own.length - this.live.length;
    if (p && fall > down && down < this.own.length - 2) {
      const m = this.live[(Math.random() * this.live.length) | 0];
      m.alive = false;
      m.by = 'foe';
    }
    this.shoot(dt);
  }
  call(n) {
    // the nearest ones first
    const l = this.groups.filter((g) => !g.on && (g.fresh || g.n > 0)).sort((a, b) => (a.last || 0) - (b.last || 0) || this.d(a) - this.d(b));
    this.next = this.k.gap;
    let any = 0;
    for (const g of l.slice(0, n)) {
      if (g.fresh) {
        g.fresh(g);
        g.fresh = null;
        g.n = g.m.length;
      }
      if (!g.n) continue;
      any++;
      g.on = true;
      if (g.door) continue;
      const a = Math.atan2(g.m[0].x - this.x, g.m[0].z - this.z);
      g.m.forEach((m, i) => {
        m.side = a + (i - (g.m.length - 1) / 2) * 0.13;
        m.r = rr(-4, 4);
        m.w = rr(0, 1.5);
        m.s = 'run';
        m.go = 1;
        m.act = { step: (dt, dr) => this.foe(m, dt, dr) };
      });
    }
    return any;
  }
  // moves him, returns true when he is there
  move(m, x, z, v, dt) {
    const ex = x - m.x,
      ez = z - m.z;
    if (Math.hypot(ex, ez) < 0.8) return true;
    m.yaw += clamp(wrap(Math.atan2(ex, ez) - m.yaw), -7 * dt, 7 * dt);
    m.x += Math.sin(m.yaw) * v * dt;
    m.z += Math.cos(m.yaw) * v * dt;
    m.y = this.W.height(m.x, m.z);
    m.pose = m.s = 'run';
    return false;
  }
  // ---- one of ours ----
  guard(m, dt) {
    if (!m.alive) return void (m.pose = 'down');
    const o = this.over,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    m.w -= dt;
    if (o && !o.win) {
      // they get out
      m.tgt = null;
      if (o.t > m.w0) this.move(m, m.q[0] - s * 60, m.q[1] - c * 60, 4.8, dt);
      return;
    }
    if (m.w < 0) {
      m.w = rr(1.2, 3);
      const F = this.active.flatMap((g) => (g.door ? (g.n ? [{ x: g.door.x, y: g.door.y - 1, z: g.door.z, alive: true }] : []) : g.m.filter((q) => q.alive && this.d(q) < 90)));
      m.tgt = this.press && F.length ? F[(Math.random() * F.length) | 0] : null;
      m.low = this.press && Math.random() < lerp(0.85, 0.1, this.h);
      // back when it is bad, forward when it is good
      m.sh = lerp(-11, 9, this.h) + rr(-1.5, 1.5);
    }
    const b = m.sh || 0;
    if (!m.low && this.stun <= 0 && Math.hypot(m.q[0] + s * b - m.x, m.q[1] + c * b - m.z) > 3.5) m.moves = 1;
    if (m.moves) {
      if (this.move(m, m.q[0] + s * b, m.q[1] + c * b, 3.6, dt)) m.moves = 0;
      return;
    }
    const t = m.tgt;
    m.yaw += clamp(wrap((t ? Math.atan2(t.x - m.x, t.z - m.z) : this.yaw) - m.yaw), -5 * dt, 5 * dt);
    m.pose = m.s = m.low ? 'prone' : t ? 'aim' : 'idle';
    if (t && t.alive && !m.low) this.burst(m, t, dt, 1.4);
  }
  burst(m, t, dt, y) {
    m.fire = (m.fire ?? rr(0, 2)) - dt;
    if (m.fire > 0) return;
    m.burst++;
    m.fire = m.burst % 3 ? 0.13 : rr(1.3, 3.4);
    this.U.fireAt(m, t);
  }
  // ---- one of theirs, in the field ----
  foe(m, dt, dr) {
    if (!m.alive) return void (m.pose = 'down');
    const T = this.U.threats,
      o = this.over;
    m.w -= dt;
    if (o) {
      m.tgt = null;
      // broken they run, else they walk right in
      const k = o.win ? 1 : -1;
      this.move(m, o.win ? m.x + Math.sin(m.side) * 40 : this.x + Math.sin(m.side) * 3, o.win ? m.z + Math.cos(m.side) * 40 : this.z + Math.cos(m.side) * 3, k > 0 ? 5 : 4.4, dt);
      return;
    }
    if (T && (T.air.busy(m) || (m.shotgun && dr.active && T.shotgun(m, dt)))) return void (m.pose = 'aim');
    const dx = dr.p[0] - m.x,
      dy = dr.p[1] - m.y - 1.5,
      dz = dr.p[2] - m.z,
      d = dr.active ? Math.hypot(dx, dy, dz) : 999;
    m.n -= dt;
    if (m.n < 0) {
      m.n = rr(0.4, 0.8);
      m.sees = d < this.U.range + 40 && T.clear(m.x, m.y + 1.5, m.z);
      // a drone close by comes first for most of them
      if (m.sees && d < this.U.range && m.air === undefined && Math.random() < 0.55) m.air = m.brave > 0.3 ? rr(1.6, 3) : d < 45 ? -1.6 : undefined;
    }
    if (m.air > 0) {
      m.air -= dt;
      m.pose = m.s = 'aim';
      m.tgt = null;
      m.yaw = Math.atan2(dx, dz);
      m.burst += T.engage(m, 'rifle', m.x + Math.sin(m.yaw) * 0.7, m.y + 1.45, m.z + Math.cos(m.yaw) * 0.7, m.sees, dt);
      if (m.air <= 0 || !m.sees) m.air = undefined;
      return;
    }
    if (m.air < 0) {
      m.air += dt;
      m.pose = m.s = 'prone';
      if (m.air >= 0) m.air = undefined;
      return;
    }
    const r = lerp(NEAR, FAR, clamp(this.h * 1.1, 0, 1)) + m.r,
      x = this.x + Math.sin(m.side) * r,
      z = this.z + Math.cos(m.side) * r,
      e = Math.hypot(x - m.x, z - m.z);
    if (this.stun > 0 && this.d(m) < FAR + 25) return void (m.pose = m.s = 'prone');
    if (m.go) {
      // in rushes when he is within range
      if (this.d(m) < FAR + 40 && m.w < 0) {
        m.rest = !m.rest;
        m.w = m.rest ? rr(0.8, 1.8) : rr(3, 6);
      }
      if (m.rest && this.d(m) < FAR + 40) return void (m.pose = m.s = 'prone');
      if (this.move(m, x, z, this.d(m) > FAR + 40 ? 5 : 3.8, dt)) m.go = 0;
      return;
    }
    if (e > 7) m.go = 1;
    if (m.w < 0) {
      m.w = rr(1.4, 3.2);
      const l = this.live;
      m.tgt = l[(Math.random() * l.length) | 0];
      m.low = Math.random() < 0.3;
    }
    const t = m.tgt;
    if (t) m.yaw += clamp(wrap(Math.atan2(t.x - m.x, t.z - m.z) - m.yaw), -5 * dt, 5 * dt);
    m.pose = m.s = m.low ? 'prone' : 'aim';
    if (t && t.alive && !m.low) this.burst(m, t, dt, 1.4);
  }
  // fire from the houses, out of the opening where you can fly in
  shoot(dt) {
    if (this.over) this.over.t += dt;
    const l = this.live;
    for (const g of this.groups) {
      if (!g.door || !g.on || !g.n || !l.length || (this.over && this.over.win)) continue;
      g.f = (g.f ?? 1) - dt;
      if (g.f > 0 || this.stun > 0) continue;
      g.b = (g.b || 0) + 1;
      g.f = g.b % 7 ? 0.1 : rr(1, 2.4) / Math.sqrt(g.n);
      const t = l[(Math.random() * l.length) | 0],
        { x, y, z } = g.door;
      this.G.fx.tracer(x, y, z, t.x + rr(-1.6, 1.6), t.y + rr(0.2, 1.8), t.z + rr(-1.6, 1.6));
      this.U.shots.push([x, y, z]);
    }
  }
  finish(win) {
    this.over = { win, t: 0 };
    this.own.forEach((m, i) => (m.w0 = i * 0.35));
  }
  // where most of the fire comes from
  from(A) {
    const l = A.map((g) => g.door || g.m.find((m) => m.alive)).filter(Boolean),
      n = l.length;
    return n ? [l.reduce((s, p) => s + p.x, 0) / n, l.reduce((s, p) => s + p.z, 0) / n] : [this.x + Math.sin(this.yaw) * 40, this.z + Math.cos(this.yaw) * 40];
  }
  // for stake.js
  stake(name, near) {
    const A = this.active,
      f = A.filter((g) => this.fires(g));
    let s = '';
    if (near) s = f.length ? near(f) : '';
    else if (A.length) {
      const men = A.flatMap((g) => g.m.filter((m) => m.alive)),
        d = Math.min(...men.map((m) => this.d(m)));
      s = men.length + (men.length > 1 ? ' men, ' : ' man, ') + Math.round(d / 5) * 5 + ' m';
    }
    return { name, hold: this.h, near: s, left: this.press && !this.stun ? this.h / (this.press * this.k.press) : null, at: [this.x, this.z], look: this.from(A) };
  }
}
