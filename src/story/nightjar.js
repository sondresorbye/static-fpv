// Nightjar: the other pilot. It never speaks. You hear its motor, a little out of tune with yours, and then you see a small red light.
// It has watched you fly, so it knows which way you go when something is after you, and it aims there. Go another way and it shoots past,
// and for a few seconds it is in front of you, slow, with its back to you. Then point your nose at it.
// It never comes at your nose: the contact wires on your load are there, and it knows that.
//   const J = new Nightjar(S, { habit, at, home });  each step: J.update(dt)      J.down is true when it lies on the ground
import * as T from 'three';
import { clamp } from '../util.js';
const len = (a) => Math.hypot(a[0], a[1], a[2]),
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  unit = (a) => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
// Low, Normal and High. Metres and seconds
export const NUM = {
  tell: [1.6, 1.4, 1.1], // before it is there: its motor goes up a tone, and from now on it hardly turns any more except where it expects you
  open: [3.8, 3, 2.4], // it has shot past, and has to come round
  reach: [1.25, 0.95, 0.75], // how near your nose has to come
  touch: [0.55, 0.65, 0.75], // and how near it has to come
  sees: [34, 42, 52], // where it lies in wait: this near, on the side it watches
  patience: [11, 14, 17], // s it waits, if you make it
  lag: [0.5, 0.36, 0.28], // s before it sees that your nose is on it
  rest: [2.4, 1.4, 0.9], // s behind you before it comes
};
const LV = (S) => (S.G.set.danger > 1 ? 2 : S.G.set.danger > 0.6 || !S.G.set.danger ? 1 : 0);
export const num = (S, a) => a[LV(S)];

// ---- what it knows about you ----
// How it reads his habits, for whoever builds with it (The Night Drive, The Long Wire):
//   const H = new Habit(S); each step: H.update(dt); when the part is won: H.end()
// For every drone Habit notes where it was, five times a second. When the drone is spent it looks at the way flown: more than 1.5 m on
// average to the left or right of the straight line counts for that side. The answer lives in S.m.way = { left, right, up, down }, so a
// checkpoint keeps it. learn(way, 'left', k) counts a choice, and what was known before fades by almost half, so the newest counts most.
// expects(way) is the side it lays its attack on. Nightjar also learns from every turn he makes when it dives (over, miss).
//   new Nightjar(S, { habit: S.m.way, at, home }) then uses all of it. Go the way you always go and it hits, go the other and it misses.
// Kept stable for others: NUM, num, fresh, learn, expects, Habit, Nightjar (to, update, meet, take, kill, mark, light, free).
// w: left, right, up, down, how often lately. Plain numbers, so that they can be kept in S.m. A new choice counts most.
export const fresh = () => ({ left: 0, right: 0, up: 0, down: 0 });
export const learn = (h, way, k = 1) => {
  if (h[way] === undefined) return;
  for (const q in h) h[q] *= 1 - 0.45 * k;
  h[way] += k;
};
export const expects = (h) => {
  let b = 'left';
  for (const k of ['right', 'up', 'down']) if (h[k] > h[b] + 1e-6) b = k;
  return b;
};
// Which side he has favoured in the parts before this one: a little for every turn, more for how he came at what he hit.
// "It learns you" across missions can be put in here: start from what the save knows, instead of from nothing.
export class Habit {
  constructor(S) {
    this.S = S;
    S.m.way = S.m.way || fresh();
    this.p = null;
  }
  update(dt) {
    const S = this.S,
      q = S.G.q;
    if (q.dead) {
      if (this.p) this.end();
      return;
    }
    if (!this.p || this.sent !== S.G.sent) (this.sent = S.G.sent), (this.p = q.p.slice()), (this.l = []);
    if ((this.t = (this.t || 0) - dt) < 0) (this.t = 0.2), this.l.push([q.p[0], q.p[2]]);
  }
  // the drone is spent: did it come round from the left or from the right of the straight way?
  end() {
    const l = this.l,
      a = this.p,
      b = l[l.length - 1];
    this.p = null;
    if (l.length < 8) return;
    const dx = b[0] - a[0],
      dz = b[1] - a[2],
      L = Math.hypot(dx, dz);
    if (L < 25) return;
    const off = l.reduce((s, [x, z]) => s + ((x - a[0]) * -dz + (z - a[2]) * dx) / L, 0) / l.length;
    if (Math.abs(off) > 1.5) learn(this.S.m.way, off > 0 ? 'right' : 'left', 0.7);
  }
}

// ---- the drone itself ----
export class Nightjar {
  // way: what it knows. at(side): where it waits, [x, y, z], for -1 or 1. to: the point it watches
  constructor(S, o) {
    this.S = S;
    this.G = S.G;
    this.o = o;
    this.way = o.way;
    this.alive = true;
    this.down = false;
    this.t = 0;
    this.v = [0, 0, 0];
    this.a = [0, 0, 0];
    this.w0 = [0, 0, 0];
    this.lim = 12;
    this.k = 3;
    this.yaw = 0;
    this.lamp = 0;
    this.f = 1.6;
    this.passes = 0;
    this.takes = 0;
    this.m = S.G.threats.fx.hunter.clone();
    this.m.visible = true;
    this.m.castShadow = true;
    S.stage.g.add(this.m);
    this.lurk();
  }
  get side() {
    const e = expects(this.way);
    return e === 'right' ? 1 : e === 'left' ? -1 : (this.way.right > this.way.left ? 1 : -1);
  }
  get live() {
    return !this.G.q.dead && this.G.flown > 0.4;
  }
  to(s) {
    this.s = s;
    this.t = 0;
    this.S.note('nightjar ' + s);
  }
  // it goes and waits where he usually comes
  lurk() {
    this.p = this.o.at(this.side).slice();
    this.v = [0, 0, 0];
    this.w = 0;
    this.lit = false;
    this.to('wait');
  }
  update(dt) {
    if (this.down) return this.lie(dt);
    const G = this.G,
      q = G.q;
    this.t += dt;
    if (!this.alive) return this.fall(dt);
    const q0 = this.q0 || q.p.slice();
    if (this.sent !== G.sent && !q.dead) {
      // a new drone: it is back where it waits, before that one is over the field
      if (this.sent !== undefined || this.s === 'gone') this.lurk();
      this.sent = G.sent;
      for (let i = 0; i < 3; i++) q0[i] = q.p[i];
    }
    const p0 = this.p.slice();
    this.r = sub(q.p, this.p); // from it to him
    this.d = len(this.r);
    // how he turns just now
    const v0 = this.gv || q.v;
    this.ga = (this.ga || [0, 0, 0]).map((a, i) => a + ((q.v[i] - v0[i]) / dt - a) * Math.min(1, dt / 0.05));
    this.gv = q.v.slice();
    if (q.dead) this.gone(dt);
    else this[this.s](dt);
    if (!this.alive) return;
    this.move(dt);
    if (!this.alive) return;
    if (this.live) this.meet(p0, q0);
    this.q0 = q.p.slice();
    this.pose(dt);
  }
  // no drone to hunt. It hangs about where the last one fell, and then goes back to wait
  gone(dt) {
    if (this.s !== 'gone') this.to('gone');
    this.want(this.t < 1.2 ? this.v : [this.o.at(this.side)[0] - this.p[0], this.o.at(this.side)[1] + 5 - this.p[1], this.o.at(this.side)[2] - this.p[2]], 17, 12);
  }
  // ---- waiting ----
  // The lamp is off and the motor hardly turns. It watches the way he usually comes. From behind it sees nothing
  wait(dt) {
    const S = this.S,
      W = this.G.world,
      eye = unit(sub(this.o.to, this.p)),
      see = dot(unit(this.r), eye);
    this.a = [0, 0, 0];
    this.v = [Math.sin(S.t * 1.3) * 0.25, Math.cos(S.t * 1.7) * 0.2, 0];
    this.yaw = Math.atan2(-eye[0], -eye[2]);
    if (!this.live) return (this.t = 0);
    if (this.d < num(S, NUM.sees) && see > 0.35 && W.sees(...this.p, ...this.G.q.p)) {
      this.caught = true; // he came the way it thought
      this.lit = true;
      return this.go();
    }
    if (this.d < 8 && see <= 0.35) this.w += dt;
    if (this.w > 0.9 || this.t > num(S, NUM.patience)) {
      this.lit = true;
      this.out = true; // he made it wait, so it has to come to him, and he sees it come
      this.to('hunt');
    }
  }
  // ---- behind him ----
  hunt(dt) {
    const S = this.S,
      q = this.G.q,
      f = this.ahead(),
      behind = dot(unit(this.r), f), // 1: right behind him
      nose = this.nosed();
    // his nose is on it: aside, a moment late
    this.seen = nose ? (this.seen || 0) + dt : 0;
    if (this.seen > num(S, NUM.lag)) {
      const s = this.dodge || (this.dodge = Math.random() < 0.5 ? 1 : -1),
        n = [f[2] * s, 0.25, -f[0] * s];
      return this.want([n[0] * 20 + f[0] * 6, n[1] * 20, n[2] * 20 + f[2] * 6], Math.max(17, q.speed + 3), 19);
    }
    this.dodge = 0;
    const back = this.d < 32 && behind > 0.6;
    this.set = back ? (this.set || 0) + dt : 0;
    if (this.set > num(S, NUM.rest) * (this.passes ? 0.7 : 1)) return this.go();
    // first out and round, so that it never crosses in front of him, then in behind
    const v = q.speed > 4 ? unit(q.v) : f,
      r = [-v[2], 0, v[0]],
      k = dot(this.r, r) > 0 ? -1 : 1, // the side of him it is on
      wide = behind < 0.1 ? 22 : behind < 0.6 ? 12 : 0,
      at = [0, 1, 2].map((i) => q.p[i] - v[i] * 17 + r[i] * k * wide + q.v[i] * 0.3);
    at[1] = q.p[1] + 2.5;
    const w = sub(at, this.p),
      l = len(w),
      sp = clamp(q.speed + l * 0.9, 6, Math.max(24, q.speed * 1.3 + 7));
    this.want(w, sp, 24, 3);
  }
  // ---- it comes ----
  go() {
    this.set = this.seen = 0;
    this.near = 1e9;
    this.sure = null;
    this.to('strike');
  }
  strike(dt) {
    const S = this.S,
      q = this.G.q,
      soft = 1 + 0.5 * clamp((1 - (this.G.threats.ease ?? 1)) / 0.38, 0, 1), // the keyboard turns slower, so there is more time
      v = sub(this.v, q.v),
      close = Math.max(10, dot(v, unit(this.r))),
      ttg = this.d / close,
      tell = num(S, NUM.tell) * soft;
    if (!this.sure && ttg < tell) {
      // Now it believes it knows where he goes
      const f = this.ahead(),
        l = Math.hypot(f[0], f[2]) || 1,
        e = expects(this.way);
      this.sure = { p: q.p.slice(), v: q.v.slice(), r: [-f[2] / l, 0, f[0] / l], e, t: 0 };
      this.S.note('scream ' + e);
      this.G.threats.snd.whoosh(this.pan, 0.55);
    }
    let lim = 24,
      aim = [0, 1, 2].map((i) => this.r[i] + q.v[i] * Math.min(ttg, 1.1));
    if (this.sure) {
      const c = this.sure;
      c.t += dt;
      const m = [0, 1, 2].map((i) => q.p[i] - c.p[i] - c.v[i] * c.t);
      c.x = dot(m, c.r);
      c.y = m[1];
      const other = this.fooled(c);
      if (other) (lim = 3.5), (this.lost = true);
      else lim = this.lost ? 3.5 : 36;
      // it has seen this turn before: it is there already
      if (!this.lost) for (const i of [0, 1, 2]) aim[i] += 0.5 * clamp(this.ga[i], -22, 22) * ttg * ttg + (c.e === 'left' ? -0.35 : c.e === 'right' ? 0.35 : 0) * c.r[i] * (c.w ? 0 : 1);
    } else this.lost = false;
    this.near = Math.min(this.near, this.d);
    this.want(aim, Math.max(18, q.speed + (this.sure ? 12 : 9)), lim, 5);
    if (this.sure ? this.d > this.near + 1.2 && this.near < 12 : this.t > 7) this.miss();
    else if (this.sure && this.sure.t > 2.2) this.miss();
  }
  // did he go somewhere it did not expect? Straight on is what everybody does
  fooled(c) {
    const up = Math.abs(c.y) > 0.9 && Math.abs(c.y) > Math.abs(c.x) * 1.4,
      w = up ? (c.y > 0 ? 'up' : 'down') : c.x > 0 ? 'right' : 'left';
    if (!up && Math.abs(c.x) < 0.45) return '';
    c.w = w;
    return w === c.e ? '' : w;
  }
  miss() {
    const c = this.sure || {},
      S = this.S,
      T = this.G.threats;
    this.passes++;
    if (this.near < 9) {
      T.snd.whoosh(this.pan, 0.9);
      T.kick(this.pan > 0 ? -0.5 : 0.5, 1.3);
      this.G.vidHit = Math.max(this.G.vidHit || 0, 0.25);
    }
    S.note(`missed ${this.near.toFixed(1)} m, he went ${c.w || 'on'}`);
    if (c.w) learn(this.way, c.w);
    this.o.miss && this.o.miss(c.w);
    this.to('over');
  }
  // It has shot past. It turns up into the light to come round, slow, with its back to him
  over(dt) {
    const T1 = num(this.S, NUM.open) + Math.min(1.5, 0.3 * (this.passes - 1)), // every miss costs it battery
      q = this.G.q,
      f = this.ahead();
    if (this.t < 0.45) this.want([this.v[0], 2, this.v[2]], 17, 20);
    // it stays in front of him: it wants to see what he does
    else {
      const at = [0, 1, 2].map((i) => q.p[i] + f[i] * 15 - this.p[i]);
      at[1] = q.p[1] + 1.5 - this.p[1];
      this.want(at, 9, 13, 2);
    }
    if (this.t > T1) this.to('hunt');
  }
  // ---- how it flies ----
  ahead() {
    const q = this.G.q;
    return q.rotate(0, 0, -1, []);
  }
  // he points at it, and comes
  nosed() {
    const q = this.G.q,
      u = unit(this.r).map((v) => -v),
      v = unit(q.v);
    return this.d < 45 && q.speed > 6 && dot(u, v) > 0.9;
  }
  get pan() {
    return this.G.threats.pan(...this.p);
  }
  // w: the way it wants to go, sp: how fast, lim: m/s2 across, k: how hard it goes about it
  want(w, sp, lim, k = 3) {
    const l = len(w) || 1;
    this.w0 = [0, 1, 2].map((i) => (w[i] / l) * sp);
    this.lim = lim;
    this.k = k;
  }
  move(dt) {
    const W = this.G.world,
      T = this.G.threats,
      v = len(this.v);
    if (this.s === 'wait') {
      for (let i = 0; i < 3; i++) this.p[i] += this.v[i] * dt;
      return;
    }
    let a = [0, 1, 2].map((i) => (this.w0[i] - this.v[i]) * this.k);
    const u = v > 1 ? this.v.map((c) => c / v) : [0, 0, 0],
      hot = this.s === 'strike' && this.sure;
    // it keeps clear of the ground and of what stands there. When it has made up its mind it hardly looks
    const g = W.height(this.p[0] + this.v[0] * 0.25, this.p[2] + this.v[2] * 0.25),
      low = g + (hot ? 0.5 : 2) - this.p[1];
    if (low > -1) a[1] += (low + 1) * (hot ? 9 : 16);
    if (v > 3) {
      const see = v * (hot ? 0.16 : 0.75) + 1,
        c = T.cast(...this.p, ...u, see);
      if (T.what && T.what !== 'ground') {
        const k = 1 - c / see;
        a[0] += -u[2] * 24 * k;
        a[1] += 20 * k;
        a[2] += u[0] * 24 * k;
      }
    }
    const al = dot(a, u),
      s = a.map((c, i) => c - al * u[i]),
      sl = len(s),
      k = sl > this.lim ? this.lim / sl : 1,
      f = clamp(al, -16, 18);
    for (let i = 0; i < 3; i++) {
      this.a[i] += (s[i] * k + f * u[i] - this.a[i]) * Math.min(1, dt / 0.1);
      if (v <= 1) this.a[i] = clamp(a[i], -12, 12);
      this.v[i] += this.a[i] * dt;
    }
    const d = this.v.map((c) => c * dt),
      st = len(d) || 1e-6;
    T.cast(...this.p, ...d.map((c) => c / st), st + 0.2);
    const what = T.what;
    for (let i = 0; i < 3; i++) this.p[i] += d[i];
    if (what || this.p[1] < W.height(this.p[0], this.p[2]) + 0.1) this.kill('trick', what || 'ground');
  }
  // They touch. Is it your nose, or its frame?
  meet(p0, q0) {
    const q = this.G.q,
      A = sub(p0, q0),
      B = sub(sub(this.p, p0), sub(q.p, q0)),
      t = clamp(-dot(A, B) / (dot(B, B) || 1), 0, 1),
      e = [0, 1, 2].map((i) => A[i] + B[i] * t),
      d = len(e),
      n = dot(unit(e), q.speed > 3 ? unit(q.v) : this.ahead()),
      R = q.f.radius;
    if (n > 0.25 && d < num(this.S, NUM.reach) + Math.min(0.5, 0.08 * this.passes) + R && this.s !== 'strike') return this.kill('ram');
    if (n > 0.55 && d < 0.6 + R) return this.kill('ram');
    if (d < num(this.S, NUM.touch) * (this.sure && this.sure.w ? 1.5 : 1) + R && this.s === 'strike' && !this.lost) this.take(e);
    else if (d < 0.3 + R) this.take(e);
  }
  // it takes your drone
  take(e) {
    const G = this.G,
      S = this.S,
      c = this.sure;
    this.takes++;
    this.took = c && c.w === c.e ? 'same' : c && !c.w ? 'straight' : this.caught ? 'came' : 'other';
    S.note('took you, ' + this.took);
    if (c && c.w) learn(this.way, c.w);
    G.snd.burst(0, 1, 4200, 0.12, 0.9);
    G.threats.fx.pop && G.fx.emit(...G.q.p, 0, 1, 0, 0.1, 0.4, 0.2, [6, 5, 3], [3, 1, 0.4], 1, { add: 1, fade: 0, wind: 0 });
    G.loadLive = false; // the wires are in front, and it came from behind
    G.lose('shot', null, 'nightjar');
    this.o.take && this.o.take(this.took);
  }
  // ---- and how it ends ----
  kill(how, what) {
    const G = this.G;
    this.alive = false;
    this.how = how;
    this.t = 0;
    this.S.note('nightjar down, ' + how + (what ? ' ' + what : ''));
    G.threats.snd.hunter(0, 1, 0);
    this.spin = [Math.random() * 6 - 3, Math.random() * 4 - 2, 7];
    if (how === 'ram') {
      this.v = this.v.map((v, i) => v * 0.35 + G.q.v[i] * 0.3);
      this.S.stage.prop({ name: 'Nightjar', x: this.p[0], y: this.p[1], z: this.p[2], r: 5, need: 0, hit() {} });
      this.S.wait = true;
      this.S.mute = true; // nobody talks about the drone he gave for it
      if (!G.q.dead) G.lose('crash');
      // the camera stays on it until it is down
      let t = 0;
      const at = this.p.slice();
      G.ops.tv.follow = () => {
        t += 1 / 60;
        for (let i = 0; i < 3; i++) at[i] += (this.p[i] - at[i]) * 0.16;
        return [at[0], at[1], at[2], 8 + Math.min(6, t * 3)];
      };
    } else {
      this.v = this.v.map((v) => v * -0.2);
      G.fx.emit(...this.p, 0, 1, 0, 0.3, 0.8, 0.12, [9, 6, 2.4], [5, 2, 0.5], 1, { add: 1, fade: 0, wind: 0 });
      G.snd.burst(this.d || 10, 1, 2400, 0.2, 0.9);
    }
    this.v[1] = Math.max(this.v[1], 1.5);
    this.o.won && this.o.won(how, what);
  }
  fall(dt) {
    const W = this.G.world,
      p = this.p,
      v = this.v;
    v[1] -= 9.81 * dt;
    for (let i = 0; i < 3; i++) (v[i] *= 1 - 0.25 * dt), (p[i] += v[i] * dt);
    this.m.position.set(...p);
    this.m.rotation.x += this.spin[0] * dt;
    this.m.rotation.y += this.spin[1] * dt;
    this.m.rotation.z += this.spin[2] * dt;
    this.light(1);
    const y = W.height(p[0], p[2]) + 0.06;
    if (p[1] < y) {
      p[1] = y;
      this.down = true;
      this.t = 0;
      this.m.position.set(...p);
      this.m.rotation.set(0.16, this.yaw, 0.24);
      this.S.stage.dirt(p[0], p[2], 0.6);
      this.G.snd.burst(this.d || 20, 1, 900, 0.16, 0.6);
      this.lamp = 1;
    }
  }
  // It lies in the mud with the lamp on. The one who tells the story puts it out
  lie() {
    if (this.lamp > 0) this.light(this.lamp);
  }
  // ---- the picture and the sound ----
  pose(dt) {
    const v = this.v,
      h = len(v),
      M = this.m;
    if (this.s !== 'wait' && h > 2) this.yaw = Math.atan2(-v[0], -v[2]);
    const cy = Math.cos(this.yaw),
      sy = Math.sin(this.yaw),
      fw = -(this.a[0] * sy + this.a[2] * cy) + h * 0.22,
      sd = this.a[0] * cy - this.a[2] * sy;
    M.position.set(...this.p);
    M.rotation.set(-clamp(fw / 14, -0.6, 1), this.yaw, -clamp(sd / 12, -1.2, 1.2), 'YXZ');
    if (this.lit) this.light(1);
    // a little out of tune with his own: the same note, three in a hundred higher, so that the two beat against each other
    const q = this.G.q,
      own = q.om.reduce((a, b) => a + b, 0) / 4 / 6.283 * 3,
      r = this.d || 1,
      cl = dot(sub(v, q.v), unit(this.r || [1, 0, 0])),
      base = this.s === 'wait' ? 1.35 : clamp(((q.dead ? 640 : own) * 1.03) / 303, 1.5, 2.9),
      f = base * (this.s === 'strike' && this.sure ? 1.34 : this.s === 'strike' ? 1.1 : this.s === 'over' ? 0.8 : 1) * (1 + cl * 0.003);
    this.f += (f - this.f) * Math.min(1, dt * 9);
    this.G.threats.snd.hunter(clamp((this.s === 'wait' ? 0.86 : 1.1) - r / (this.s === 'wait' ? 150 : 120), 0, 1), this.f, this.pan);
  }
  // one red light in front, one behind
  // one: only the one behind, when the front of it is gone
  // one: 1 only the lamp at the back, -1 only the one in front
  light(k, r = 1, one = 0) {
    const g = this.S.sky.glow,
      V = new T.Vector3();
    for (const [x, y, z, s] of [[0, 0.02, -0.44, 1], [0, 0.07, 0.4, 0.8]].slice(...(one < 0 ? [0, 1] : [one]))) {
      V.set(x, y, z).applyEuler(this.m.rotation).add(this.m.position);
      g.add(V.x, V.y, V.z, 0.09 * r, [9 * k * s, 0.45 * k * s, 0.16 * k * s], 0.12);
      g.add(V.x, V.y, V.z, 0.75 * r, [0.55 * k * s, 0.014 * k * s, 0.007 * k * s], 0.12);
    }
  }
  // where to look, only when he could see it himself
  mark() {
    if (!this.alive || !this.lit || !this.live || this.d > 160 || this.d < 9) return null; // so close it is seen for itself
    const c = this.G.cam,
      e = c.matrixWorld.elements,
      p = this.p,
      x = p[0] - c.position.x,
      y = p[1] - c.position.y,
      z = p[2] - c.position.z,
      f = -(x * e[8] + y * e[9] + z * e[10]) / (Math.hypot(x, y, z) || 1);
    return f > 0.6 ? { x: p[0], y: p[1] + 0.8 + this.d * 0.03, z: p[2], label: 'Nightjar', kind: 'goal' } : null;
  }
  free() {
    this.G.threats.snd.hunter(0, 1, 0);
  }
}
