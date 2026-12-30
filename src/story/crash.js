// The last hit of the duel. From close by and a little slower than it was: the two of them meet, pieces fly, and Nightjar goes down. Then the
// wreck, see Mud in duelend.js.
import * as T from 'three';
import { clamp, Geo } from '../util.js';
import { Mud, trim } from './duelend.js';
const BEFORE = 0.42, // s of flight before they meet
  RATE = 0.34;
const hyp = Math.hypot;
export class Crash {
  constructor(S, J) {
    this.S = S;
    this.G = S.G;
    this.J = J;
    this.t = -BEFORE;
    this.fov = 0.72;
    const q = this.G.q,
      W = this.G.world,
      v = hyp(...J.v) > 4 ? J.v.slice() : q.v.slice();
    v[1] *= 0.3;
    this.v = v;
    const l = hyp(v[0], v[2]) || 1;
    this.d = [v[0] / l, 0, v[2] / l];
    this.o = J.p.slice(); // where they meet
    this.o[1] = Math.max(this.o[1], W.height(this.o[0], this.o[2]) + 1.6);
    this.yaw = Math.atan2(-this.d[0], -this.d[2]);
    // his own drone, as he built it
    const M = this.G.models[this.G.frame];
    this.me = M;
    this.met = false;
    this.bits = [];
    // the camera stands beside them and a little ahead, where nothing is in the way: before they meet, as they meet, and as it falls
    const o = this.o,
      see = [-BEFORE * 0.8, -BEFORE * 0.4, 0, 0.12, 0.3].map((t) => [o[0] + v[0] * t * (t > 0 ? 0.55 : 1), o[1] + Math.max(0, t) * 1.5, o[2] + v[2] * t * (t > 0 ? 0.55 : 1)]);
    let best = -1;
    for (const ahead of [1.1, 2, 3, 4.2])
      for (const room of [2.7, 2.1, 1.5, 0.9])
        for (const side of [1, -1]) {
          const x = o[0] - this.d[2] * side * room + this.d[0] * ahead,
            z = o[2] + this.d[0] * side * room + this.d[2] * ahead,
            y = Math.max(W.height(x, z) + 0.35, o[1] - 0.25);
          if (W.collide([x, y, z], [0, 0, 0], 0.3)) continue;
          const n = see.reduce((a, p) => a + (W.sees(x, y, z, ...p) ? 1 : 0), 0) - ahead * 0.12 - Math.abs(room - 2.7) * 0.15;
          if (n > best) (best = n), (this.side = side), (this.room = room), (this.ahead = ahead);
        }
    if (best < 0) (this.side = 1), (this.room = 1.5), (this.ahead = 1.1);
    J.m.clear();
    J.m.geometry = S.pieces.whole;
    if (M) M.scale.setScalar(2.1); // Nightjar is drawn that much larger too
    J.alive = false;
    J.down = false;
  }
  update(dt0) {
    if (this.mud) return this.mud.update(dt0);
    const S = this.S,
      J = this.J,
      W = this.G.world,
      dt = dt0 * (this.t > 0.75 ? 0.62 : RATE),
      m = J.m;
    this.t += dt;
    const t = this.t;
    this.now = (this.now || 0) + dt0;
    if (t < 0) {
      const at = (k, back) => [0, 1, 2].map((i) => this.o[i] + this.v[i] * t * k - this.d[i] * back);
      J.p = at(1, 0);
      const p = at(1.75, 0.55); // he comes faster
      p[1] += 0.12 - t * 0.6;
      this.p = p;
      m.position.set(...J.p);
      m.rotation.set(-0.45, this.yaw, 0.12 * Math.sin(t * 20), 'YXZ');
      if (this.me) {
        this.me.visible = true;
        this.me.position.set(...p);
        this.me.rotation.set(-0.8, this.yaw, 0.1, 'YXZ');
        this.me.spin && this.me.spin(this.now * 90, 1);
        this.keep();
      }
    } else {
      if (!this.met) this.meet();
      // what is left of it, and what came off
      const p = J.p,
        v = this.jv;
      if (!this.lie) {
        v[1] -= 9.81 * dt;
        const k = this.G.threats.cast(...p, ...v.map((c) => c / (hyp(...v) || 1)), hyp(...v) * dt + 0.3);
        if (this.G.threats.what && this.G.threats.what !== 'ground' && k < 1) (v[0] *= -0.3), (v[2] *= -0.3);
        for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
        const y = W.height(p[0], p[2]) + 0.08;
        if (p[1] < y) {
          p[1] = y;
          this.lie = this.now;
          S.stage.dirt(p[0], p[2], 0.5);
          this.G.snd.burst(3, 1, 700, 0.2, 0.9);
        }
        m.position.set(...p);
        m.rotation.x += 7 * dt;
        m.rotation.z += 11 * dt;
        m.rotation.y += 5 * dt;
      }
      for (const b of this.bits) {
        if (b.me) b.o.position.copy(this.mp), b.o.quaternion.copy(this.mq);
        const o = b.o.position;
        if (b.v) {
          b.v[1] -= 9.81 * dt;
          o.x += b.v[0] * dt;
          o.y += b.v[1] * dt;
          o.z += b.v[2] * dt;
          b.o.rotation.x += b.w[0] * dt;
          b.o.rotation.y += b.w[1] * dt;
          b.o.rotation.z += b.w[2] * dt;
          const y = W.height(o.x, o.z) + 0.03;
          if (o.y < y) (o.y = y), (b.v = b.me ? null : [b.v[0] * 0.3, -b.v[1] * 0.25, b.v[2] * 0.3]), !b.me && Math.abs(b.v[1]) < 0.4 && (b.v = null);
        }
      }
      if (this.me) this.keep();
      J.light(clamp(0.35 + 0.3 * Math.sin(t * 40), 0, 1), 0.3, 1);
      if (this.lie && this.now - this.lie > 0.9) {
        this.clear();
        J.alive = false;
        this.mud = new Mud(S, J, this);
        this.fov = this.mud.fov;
        return;
      }
    }
    // the camera stands still and turns with it, and goes down with what falls
    this.look0 = this.look0 || J.p.slice();
    const at = t < 0 ? [0, 1, 2].map((i) => (J.p[i] + this.p[i]) / 2) : J.p;
    for (let i = 0; i < 3; i++) this.look0[i] += (at[i] - this.look0[i]) * Math.min(1, dt0 * (t < 0 ? 30 : 12));
  }
  keep() {
    this.mp = this.me.position.clone();
    this.mq = this.me.quaternion.clone();
  }
  meet() {
    const G = this.G,
      S = this.S,
      p = this.o;
    this.met = true;
    this.J.p = p.slice();
    this.jv = [this.v[0] * 0.55, 2.4, this.v[2] * 0.55];
    S.note('the two of them meet');
    for (let i = 0; i < 60; i++) G.fx.emit(p[0], p[1], p[2], (Math.random() - 0.5) * 13 + this.v[0] * 0.4, (Math.random() - 0.3) * 9, (Math.random() - 0.5) * 13 + this.v[2] * 0.4, 0.4, 0.05, 0.02, [9, 6, 2.4], [4, 1.4, 0.4], 1, { add: 1, fade: 0, wind: 0 });
    for (let i = 0; i < 6; i++) G.fx.emit(p[0], p[1], p[2], (Math.random() - 0.5) * 3, Math.random() * 1.4, (Math.random() - 0.5) * 3, 1.2, 0.5, 1.4, [0.16, 0.15, 0.145], [0.2, 0.19, 0.18], 0.4, { drag: 1 });
    G.snd.burst(1, 1, 4200, 0.1, 1);
    G.snd.burst(1, 1, 1100, 0.28, 1);
    G.threats.snd.hunter(0, 1, 0);
    // blades and arms, and his own drone with them
    const r = (k) => (Math.random() - 0.5) * k;
    for (const [o, k] of S.pieces.bits) {
      o.visible = true;
      o.position.set(p[0] + r(0.4), p[1] + r(0.2), p[2] + r(0.4));
      o.rotation.set(0, r(6), 0);
      this.bits.push({ o, v: [this.v[0] * 0.5 + r(k), 2 + Math.random() * k * 0.5, this.v[2] * 0.5 + r(k)], w: [r(40), r(50), r(40)] });
    }
    if (this.me) {
      const o = this.me;
      this.bits.push({ me: 1, o, v: [this.v[0] * 0.35 - this.d[2] * 2.4 * -this.side, 3.2, this.v[2] * 0.35 + this.d[0] * 2.4 * -this.side], w: [9, 4, -13] });
      o.spin && o.spin(0, 0);
    }
  }
  clear() {
    if (this.me) (this.me.visible = false), this.me.scale.setScalar(1);
    for (const b of this.bits) if (!b.me) b.o.visible = false;
    this.bits.length = 0;
  }
  shoot(c) {
    if (this.mud) return this.mud.shoot(c);
    const o = this.o,
      d = this.d,
      s = this.side,
      f = Math.max(0, this.t) * 1.1,
      x = o[0] - d[2] * s * this.room + d[0] * (this.ahead + f),
      z = o[2] + d[0] * s * this.room + d[2] * (this.ahead + f),
      y = this.G.world.height(x, z) + 0.35,
      l = this.look0 || o,
      k = this.t > 0 ? Math.exp(-this.t * 7) * 0.07 : 0;
    c.position.set(x + (Math.random() - 0.5) * k, Math.max(y, o[1] - 0.25 - Math.max(0, this.t) * 0.8) + (Math.random() - 0.5) * k, z);
    c.lookAt(l[0], l[1], l[2]);
    // main.js puts his drone where he flew it, and hides it
    if (this.me) (this.me.visible = true), this.mp && (this.me.position.copy(this.mp), this.me.quaternion.copy(this.mq));
    return true;
  }
  look() {}
  draw() {}
  end() {
    if (this.S.film !== this) return;
    this.clear();
    if (this.mud) return this.mud.end();
    this.S.film = this.S.view = null;
    document.querySelector('#hud').classList.remove('cut');
  }
}
// Everything the collision and the last picture are made of, built with the part and out of sight, so that the hit itself is no jolt
export function pieces(S) {
  const put = (g) => {
      const o = S.stage.mesh(g, [0, 0, 0, 0], {});
      o.visible = false;
      return o;
    },
    box = (n, k, f) => [...Array(n)].map((_, i) => [put(new Geo().at(0, 0, 0).box(0, 0, 0, ...f(i))), k]);
  S.pieces = {
    whole: put(whole()).geometry,
    broken: put(whole(true)).geometry,
    trim: trim(S),
    bits: [
      ...box(9, 9, (i) => [0.035, 0.008, 0.1 + (i % 4) * 0.045, i % 3 ? '#3c3b36' : '#5d6a3f']),
      ...box(5, 6, (i) => [0.045, 0.03, 0.16 + (i % 3) * 0.07, '#191a1b']),
      ...box(8, 11, (i) => [0.03, 0.02, 0.05, i % 2 ? '#8a867a' : '#26282a']),
    ],
  };
}
// Nightjar with blades that stand still, for pictures from close by. broken: what it looks like afterwards
function whole(broken = false) {
  const g = new Geo().at(0, 0, 0);
  g.box(0, 0, 0, 0.13, 0.07, 0.34, '#26282a', 0.8, 0.8).box(0, 0.012, -0.2, 0.07, 0.06, 0.07, '#17181a').cyl(0, 0.014, -0.245, 0.022, 0.03, '#0b0c10', 12, 'z');
  // the battery: a wrapped block with a label, a strap round it, and its leads
  g.box(0, 0.077, 0.03, 0.09, 0.064, 0.2, '#2b3038').box(0, 0.078, 0.06, 0.0915, 0.04, 0.09, '#b9902c').box(0, 0.08, -0.03, 0.098, 0.066, 0.02, '#121211');
  const bl = [0.115, 0.115];
  let i = 0;
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const r = [0.4, 1.9, 2.6, 1.1][i];
      g.at(x * 0.12, 0, z * 0.12, Math.atan2(x, z)).box(0, 0, 0.06, 0.03, 0.02, 0.24, '#191a1b').at(0, 0, 0).cyl(x * 0.21, 0.02, z * 0.21, 0.022, 0.05, '#4d4a42', 10);
      for (const e of [0, 1]) {
        const l = broken ? [[0.09, 0.05], [0.115, 0.03], [0.045, 0.075], [0.06, 0.02]][i][e] : bl[e],
          q = r + e * Math.PI + (broken ? e * 0.3 : 0);
        g.at(x * 0.21 + (Math.sin(q) * l) / 2, 0.05, z * 0.21 + (Math.cos(q) * l) / 2, q, broken ? 0.12 : 0).box(0, 0, 0, 0.024, 0.005, l, '#3c3b36', 0.7, 1);
      }
      i++;
    }
  return g.build();
}
