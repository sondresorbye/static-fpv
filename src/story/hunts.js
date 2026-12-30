// What the enemy's aircraft want in Blind Them, and what you have to do about each of them. How they fly is in airmodel.js, what they are
// is in aircraft.js, the mission itself is in blind.js.
import { clamp } from '../util.js';
import { Aircraft } from '../aircraft.js';
import { ROTORS } from '../airmodel.js';
// Every number that decides how hard it is, for Low, Normal and High. Metres, seconds, degrees.
export const NUM = {
  reach: [1.0, 0.75, 0.5], // how far from the skin of it the contact wires on your load still touch
  drones: [4, 3, 3],
  escort: [5, 3, 3],
  bigs: [6, 5, 4],
  full: 0.55, // what is in the battery: they charge from the van
  eye: { time: [80, 62, 52], sees: [165, 215, 250], sun: [24, 18, 14], belly: [42, 35, 30], sure: [1.2, 0.8, 0.6], dodge: [0.75, 1, 1.15],
    passes: [6, 4, 3], // times you can go at it before it has had enough and flies home
    stays: [60, 45, 34], // s it fights for its place, however few they are
    lean: [0.35, 0.3, 0.25], // s it leans the way it will go, before it goes
    tired: [1, 0.66, 0.55], // how worn it can get. 1: it hardly gets out of the way at all
    late: [1, 0.85, 0.8], // s before you are there: when the step itself begins
    rest: [2.8, 2.3, 2.1], // s between two dodges, and longer when it is worn out
    reach: [1.15, 0.95, 0.65] }, // as reach above. It is small, and what looks like a hit should be one
  wing: { time: [95, 74, 62], hears: [50, 75, 90], flee: [23, 25.5, 28], ahead: [0.6, 0.9, 1.5], feels: [0.7, 0.95, 1.05], // it breaks away at 8 m, and this many s earlier the faster you come
    slow: [3.8, 3.1, 2.6], // s after a break before it can do it again. It has no speed left: this is your moment
    stay: [26, 16, 15], // m: this close to it through the turn, or it gets away with it
    sure: [1, 0.6, 0.4], back: [120, 140, 150] },
  // it trusts its guard: it hears you late. leash: how far from the plane the hunter follows you. home: m/s when it flies back. sees: how near the plane you can come
  // on the side where the hunter is. far: how near on the other side,
  // and loud: metres more for each m/s you come faster
  esc: { time: [110, 90, 74], hears: [26, 30, 46], flee: [24, 30, 31], ahead: [0.2, 0.35, 0.8], feels: [0.7, 0.95, 1.05], slow: [3.8, 3.1, 2.6], stay: [26, 16, 15], sure: [1, 0.6, 0.4], back: [120, 140, 150], again: [9, 6, 5], home: [18, 21, 24], leash: [130, 170, 230], sees: [85, 120, 150], far: [16, 26, 40], loud: [0.4, 1.1, 1.3] },
  big: { time: [130, 106, 92], v: [23, 26, 27.5], limp: [0.5, 0.65, 0.8], wash: [0.6, 1.3, 1.5], rush: [14, 10, 10] },
};
const HOME = 440, // their side: an observer drone that gets this far north is gone
  NORTH = 170, // and the plane, which is faster, needs a little more
  LOW = 14, // m over the ground: down here you are lost against the trees
  LOFT = 150; // m over the ground where the big one flies
export const FARM = [197, 1037];
export const num = (S, a) => a[lv(S)];
const lv = (S) => (S.G.set.danger > 1 ? 2 : S.G.set.danger > 0.6 || !S.G.set.danger ? 1 : 0),
  // Assist levels the drone for you, and with the keys it flies 50 km/h and climbs 6 m/s. So the aircraft are slower and notice you later
  // then, by the same measure as the guns (threats.ease). 0 is a pilot in acro, 1 is assist
  soft = (S) => clamp((1 - (S.G.threats.ease ?? 1)) / 0.38, 0, 1),
  DEG = Math.PI / 180,
  mix = (a, b, t) => a + (b - a) * t,
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// a place on a line of [k, x, y, z]
function along(l, k) {
  let i = 1;
  while (i < l.length - 1 && l[i][0] < k) i++;
  const a = l[i - 1],
    b = l[i],
    t = clamp((k - a[0]) / (b[0] - a[0]), 0, 1),
    e = t * t * (3 - 2 * t);
  return [mix(a[1], b[1], e), mix(a[2], b[2], e), mix(a[3], b[3], e)];
}

// ---- one aircraft to take down, whichever it is ----
class Hunt {
  constructor(S, kind, o) {
    this.S = S;
    this.G = S.G;
    this.a = new Aircraft(S.G, kind, { ...o, to: S.stage.g, glow: S.sky.glow });
    this.k = 0; // how far they have come, 0 to 1. At 1 they have found the farm
    this.T = 60;
    this.on = false; // the clock runs
    this.s = 'watch';
    this.sure = 0;
    this.st = 0; // seconds in this state
    this.min = 99;
    this.fix = null;
    this.lit = 0;
    this.look = [FARM[0], 0, 800];
  }
  get live() {
    return !this.G.q.dead && this.G.flown > 0.6;
  }
  to(s) {
    if (this.s === s) return;
    this.s = s;
    this.st = 0;
    this.sure = 0;
    this.S.note(this.a.kind + ' ' + s);
  }
  update(dt) {
    const S = this.S,
      G = this.G,
      a = this.a,
      q = G.q,
      p = q.p;
    if (this.sent !== G.sent) (this.sent = G.sent), (this.p0 = p.slice()), (this.min = 99);
    this.st += dt;
    this.d = Math.hypot(p[0] - a.p[0], p[1] - a.p[1], p[2] - a.p[2]);
    if (a.alive && !S.failed) this.fly(dt);
    else if (a.alive) a.fly(dt, this.order);
    a.look = this.look;
    a.update(dt);
    if (a.alive && !S.failed) {
      if (this.live) this.touch();
      if (this.on) this.k += (dt * this.pace) / (this.T * (1 + 0.35 * soft(S)));
      if (this.k >= 1) found(S, this);
      if (S.t > (S.quiet || 0)) S.feed.aim(a.eye, this.look, this.fov);
    }
    if (a.alive && !this.lock) this.sight(dt);
    for (let i = 0; i < 3; i++) this.p0[i] = p[i];
  }
  // m/s that the drone and it come closer to each other
  get closing() {
    const q = this.G.q,
      a = this.a;
    let s = 0;
    for (let i = 0; i < 3; i++) s -= ((q.p[i] - a.p[i]) * (q.v[i] - a.v[i])) / (this.d || 1);
    return s;
  }
  // did the drone reach it in this step, or was it only close?
  touch() {
    const S = this.S,
      G = this.G,
      h = this.a.sweep(this.p0, G.q.p, num(S, this.reach || NUM.reach) + G.q.f.radius * 0.6);
    if (h) return this.hit(h);
    const g = this.a.gap;
    if (g < this.min) this.min = g;
    else if (g > this.min + 2.5) {
      if (this.min < 6) this.near(this.min);
      this.min = 99;
    }
  }
  near(m) {
    const T = this.G.threats,
      k = clamp(1 - m / 7, 0.2, 1);
    T.snd.whoosh(T.pan(...this.a.p), k);
    T.kick((T.pan(...this.a.p) > 0 ? -1 : 1) * 0.5 * k, 1.6 * k);
    this.S.note('close ' + m.toFixed(1));
    this.nears = (this.nears || 0) + 1;
    if (!this.passed(m)) this.S.aside(m < 2 ? 'bt.near.1' : 'bt.near.2', 7);
  }
  passed() {} // for one that is worn down by it
  // It got home. The first time that is not the end: it comes back, from somewhere else, and has less far to go to find them
  slip(line) {
    if (this.gone) return false;
    this.gone = true;
    this.to('away');
    this.S.say(line, { now: 1 });
    return true;
  }
  // far enough off by now to turn up again
  get back() {
    return this.st > 6 && (this.d > 130 || !this.live || this.st > 12);
  }
  again(line, x, y, z, yaw) {
    const f = this.a.fm;
    f.p[0] = x;
    f.p[1] = y;
    f.p[2] = z;
    f.yaw = yaw;
    this.k = clamp(this.k + 0.12, 0.3, Math.max(this.k, 0.82));
    this.fix = null;
    this.lit = 0;
    this.min = 99;
    this.S.say(line, { now: 1 });
  }
  hit(h) {
    const S = this.S,
      G = this.G,
      a = this.a,
      tv = G.ops.tv;
    for (let i = 0; i < 3; i++) G.q.p[i] = h.p[i];
    S.stage.prop({ name: a.K.name, x: h.p[0], y: h.p[1], z: h.p[2], r: 5, need: 0, hit() {} });
    S.wait = true; // the camera stays on the wreck until it is down
    this.on = false;
    this.zone = h.zone;
    S.mark();
    S.goal('');
    G.lose('crash');
    a.strike(h.zone);
    S.feed.cut();
    let t = 0;
    const at = a.p.slice();
    tv.follow = () => {
      t += 1 / 60;
      for (let i = 0; i < 3; i++) at[i] += (a.p[i] - at[i]) * 0.16;
      return [at[0], at[1], at[2], 9 + Math.min(9, t * 3)];
    };
    S.note('down ' + a.kind + ' ' + h.zone);
  }
  // Where Odell says it is: a fix every few seconds, and the thing itself when it has been in your picture for a moment
  sight(dt) {
    const c = this.G.cam,
      a = this.a,
      e = c.matrixWorld.elements,
      p = a.p,
      x = p[0] - c.position.x,
      y = p[1] - c.position.y,
      z = p[2] - c.position.z,
      d = Math.hypot(x, y, z) || 1,
      f = -(x * e[8] + y * e[9] + z * e[10]) / d;
    this.lit = this.live && d < 260 && f > 0.72 ? this.lit + dt : Math.max(0, this.lit - dt * 0.6);
    this.lit = Math.min(this.lit, 1.4);
    if (this.fix) this.fix.t += dt;
    if (!this.fix || this.fix.t > 2.4) this.fix = { x: p[0], y: p[1], z: p[2], t: 0 };
  }
  mark(label) {
    return () => {
      const a = this.a,
        p = a.p;
      if (!a.alive || !this.fix || (this.s === 'away' && this.st > 2)) return null;
      if (this.live && this.d < 26) return null; // close enough to be seen for itself
      if (this.lit > 0.5) return { x: p[0], y: p[1] + 1.6 + this.d * 0.045, z: p[2], label, kind: 'goal' }; // over it, not on it
      return { x: this.fix.x, y: this.fix.y + 1.6, z: this.fix.z, label, t: this.fix.t, r: 12, kind: 'goal' };
    };
  }
}

// ---- 1. The Eye ----
// Stands still, looks south and works its way towards the farm. It sees what is in front of its camera: not what is in the sun, not
// what is right under it, not what comes from behind. Seen, it does not run: it fights for its place. It steps aside from each pass, and
// every one of them costs it battery. It leans before it goes, and never twice within two seconds.
// After a few it is slow and shaky, and then it tries to get home.
const POST = [[0, 104, 104, 610], [0.28, 108, 105, 622], [0.42, 150, 100, 694], [0.68, 154, 100, 700], [0.82, 168, 95, 772], [1, 170, 94, 778]],
  LOOK = [[0, 30, 0, 800], [0.12, 62, 0, 872], [0.3, 70, 0, 880], [0.45, 180, 0, 900], [0.6, 255, 0, 985], [0.74, 214, 0, 1080], [0.88, 170, 0, 1046], [1, ...[FARM[0], 0, FARM[1]]]];
export class Eye extends Hunt {
  constructor(S) {
    const p = POST[0];
    super(S, 'eye', { x: p[1], y: S.G.world.base(p[1], p[3]) + p[2], z: p[3], yaw: 0 });
    this.T = num(S, NUM.eye.time);
    this.side = 1;
    this.cool = 0;
    this.pace = 1;
    this.order = { v: [0, 0, 0], yaw: 0, turn: 1.2 };
    this.reach = NUM.eye.reach;
    this.n = 0; // passes it has stood through from this drone
    this.tire(0);
  }
  // worn: 0 fresh, 1 nearly empty. It leans less and later, and everything takes longer
  tire(w) {
    const f = ROTORS.eye;
    this.worn = w;
    this.a.fm.f = { ...f, tilt: mix(0.95, 0.42, w), lag: mix(0.12, 0.36, w), top: f.top - 6 * w, up: f.up * (1 - 0.4 * w) };
    this.S.feed.bat = 1 - 0.88 * w;
  }
  passed() {
    if (this.s !== 'duel' || this.S.t - (this.last ?? -9) < 1.6) return this.s === 'duel';
    this.last = this.S.t;
    this.n++;
    this.tire(Math.max(this.worn, num(this.S, NUM.eye.tired) * Math.min(1, this.n / num(this.S, NUM.eye.passes))));
    this.S.note('pass ' + this.n);
    if (this.n < num(this.S, NUM.eye.passes)) this.S.aside(this.n > 2 ? 'bt.tire.2' : this.n < 2 ? 'bt.tire.1' : 'bt.near.2', 3);
    return true;
  }
  // null, or why it cannot see you
  blind() {
    const G = this.G,
      p = G.q.p,
      a = this.a.p,
      N = NUM.eye,
      S = this.S,
      x = p[0] - a[0],
      y = p[1] - a[1],
      z = p[2] - a[2],
      d = this.d || 1,
      s = G.world.sunDir,
      agl = p[1] - G.world.height(p[0], p[2]);
    if (d > num(S, N.sees) * (1 - 0.3 * soft(S)) * (agl < LOW ? 0.55 : 1)) return 'far';
    if ((x * s.x + y * s.y + z * s.z) / d > Math.cos(num(S, N.sun) * DEG)) return 'sun';
    if (-y / d > Math.cos(num(S, N.belly) * DEG)) return 'under';
    if (Math.abs(wrap(Math.atan2(x, z) - this.a.yaw)) > 80 * DEG) return 'behind';
    return null;
  }
  fly(dt) {
    const S = this.S,
      G = this.G,
      a = this.a,
      p = a.p,
      q = G.q,
      o = this.order,
      N = NUM.eye;
    this.cool -= dt;
    this.dodge = (this.dodge || 0) - dt;
    const P = along(POST, this.k),
      y0 = G.world.base(P[0], P[2]) + P[1];
    if (this.s === 'watch' || this.s === 'back') {
      const l = along(LOOK, this.k),
        back = this.s === 'back',
        top = back ? 13 : 5.5,
        v = [(P[0] - p[0]) * 0.55, (y0 - p[1]) * 0.55, (P[2] - p[2]) * 0.55],
        s = Math.hypot(v[0], v[2]);
      if (s > top) (v[0] *= top / s), (v[2] *= top / s);
      o.v = v;
      l[1] = G.world.height(l[0], l[2]) + 1;
      this.look = l;
      o.yaw = Math.atan2(l[0] - p[0], l[2] - p[2]);
      this.fov = mix(26, 5.5, clamp((this.k - 0.1) / 0.85, 0, 1) ** 0.8);
      this.pace = back && s > 4 ? 0.35 : 1;
      if (back && s < 4) this.to('watch');
      this.why = this.live ? this.blind() : 'far';
      this.sure = this.live && !this.why ? this.sure + dt : Math.max(0, this.sure - dt * 0.7);
      if (this.sure > num(S, N.sure) * (1 + soft(S))) {
        this.to('duel');
        S.say(this.ran ? 'bt.runs.2' : 'bt.duel', { now: 1 });
        this.ran = true;
        if (this.foe !== G.sent) (this.foe = G.sent), (this.n = 0), this.tire(this.worn * 0.5); // a moment to breathe between two drones
      }
      return a.fly(dt, o);
    }
    // it has seen you. Its camera is on you, and only now and then on the ground
    this.pace = this.s === 'duel' ? 0.3 : 0;
    this.look = q.p.slice();
    this.fov = clamp(1400 / Math.max(20, this.d), 6, 34);
    const x = q.p[0] - p[0],
      y = q.p[1] - p[1],
      z = q.p[2] - p[2],
      d = this.d || 1,
      in_ = this.closing,
      go = d / Math.max(1, in_),
      h = Math.hypot(x, z) || 1,
      w = this.worn,
      // how far past it you would go
      by = Math.hypot(...[0, 1, 2].map((i) => q.p[i] - p[i] + (q.v[i] - a.v[i]) * go)),
      lean = num(S, N.lean);
    if (this.s === 'duel') {
      // round its place, a little higher after each pass as long as it can
      const c = this.st * 0.55,
        g = [P[0] + Math.cos(c) * 8, y0 + (w < 0.6 ? this.n * 2.5 : -4 * w) + Math.sin(c * 1.7) * 2, P[2] + Math.sin(c) * 8],
        top = mix(8, 5, w);
      o.v = [0, 1, 2].map((i) => (g[i] - p[i]) * 0.6);
      const s = Math.hypot(o.v[0], o.v[2]);
      if (s > top) (o.v[0] *= top / s), (o.v[2] *= top / s);
    } else o.v = [clamp((60 - p[0]) * 0.05, -4, 4), clamp(-y * 0.2, -3.5, 3), mix(-21, -9, soft(S))];
    const why = this.live ? this.blind() : 'far';
    if (this.live && go < num(S, N.late) + lean && by < 6 && in_ > 3 && this.cool < 0 && why !== 'sun' && why !== 'under') {
      // fresh, it goes away from the line you are on. Tired, it only goes the other way than last time, and that can be guessed
      const past = (x + (q.v[0] - a.v[0]) * go) * (-z / h) + (z + (q.v[2] - a.v[2]) * go) * (x / h);
      this.side = w < 0.4 && Math.abs(past) > 0.2 ? -Math.sign(past) : -this.side;
      this.cool = num(S, N.rest) + w;
      this.dodge = lean + 0.9 + 0.3 * w;
      this.dir = [(-z / h) * this.side, (x / h) * this.side];
      this.up = y > 0 ? -1 : 1;
      S.note('dodge');
    }
    if (this.dodge > 0) {
      const t = lean + 0.9 + 0.3 * w - this.dodge,
        k = t < lean ? 0.09 : num(S, N.dodge) * (1 - 0.5 * soft(S)); // first it only leans
      o.v = [this.dir[0] * 17 * k, t < lean ? 0 : this.up > 0 ? 6 : -4.5, this.dir[1] * 17 * k];
      if (this.s !== 'duel') o.v[2] -= 5;
      this.trip = 1.4;
    } else if ((this.trip = (this.trip || 0) - dt) > 0) {
      // the step is over, and it was close enough to count
      if (in_ < 0 && !this.paid && d < 40) (this.paid = true), this.passed();
      // it has to catch itself, and that gets harder
      const k = 7 * Math.max(0, w - 0.3) * this.trip;
      o.v[0] += Math.sin(this.S.t * 8) * k;
      o.v[2] += Math.cos(this.S.t * 6.6) * k;
      this.look[0] += Math.sin(this.S.t * 23) * d * 0.05 * w;
      this.look[1] += Math.sin(this.S.t * 17) * d * 0.05 * w;
    }
    if (this.dodge > 0) this.paid = false;
    o.yaw = Math.atan2(x, z);
    a.fly(dt, o);
    if (this.s === 'away') {
      if (this.back) {
        const X = p[0] - 230;
        this.again('bt.return', X, G.world.base(X, 530) + 88, 530, 1.2);
        this.tire(0.35);
        this.n = 0;
        this.to('back');
      }
      return;
    }
    if (this.s === 'duel' && this.dodge < 0 && !(this.trip > 0.7) && (this.n >= num(S, N.passes) || this.st > num(S, N.stays))) {
      S.say(this.n ? 'bt.quits' : 'bt.runs.1', { now: 1 });
      this.tire(Math.max(0.5, this.worn));
      return this.to('run');
    }
    if (this.s === 'run' && p[2] < HOME && !this.slip('bt.slips')) return S.fail('away', { at: p.slice(), cam: { on: () => [p[0] + 9, p[1] + 3, p[2] + 24], offset: [0, 0, 0], look: () => p, fov: 0.3 }, bang: null, hit: 1.7 });
    if (!this.live ? this.st > 1.6 : d > 250 && this.st > 4) this.to('back');
  }
}

// ---- 2. The Wing ----
// Flies laps, and each one is closer to the farm. It hears the video from your drone. When you get close it turns, as hard as it can
// and always for home, so the way to it is through the inside of that turn.
const LEG = 105, // m from the middle of the lap to where the turns begin
  ROUND = 46;
export class Wing extends Hunt {
  constructor(S, N = NUM.wing) {
    super(S, 'scout', { x: -330, y: S.G.world.base(-250, 620) + 92, z: 600, yaw: Math.PI / 2, v: 19 });
    this.N = N;
    this.T = num(S, N.time);
    this.order = { yaw: Math.PI / 2, climb: 0, v: 19 };
    this.pace = 1;
    this.n = 0;
  }
  // You were so close that it threw away its speed to get clear. It takes time to get it back: time for you to come round once more
  passed(m) {
    if ((this.s === 'turn' || this.s === 'away') && m < 5 && this.paid !== this.G.sent) (this.paid = this.G.sent), (this.spent = 5); // once for each drone
  }
  // the lap it flies now: the middle of it moves
  lap() {
    return [mix(20, 128, clamp(this.k * 1.15, 0, 1)), mix(640, 868, clamp(this.k * 1.15, 0, 1))];
  }
  // the heading that brings it round: two straight legs and two half circles, clockwise seen from above
  round(p) {
    const [cx, cz] = this.lap(),
      x = p[0] - cx,
      z = p[2] - cz;
    if (Math.abs(x) < LEG) {
      const s = z < 0 ? 1 : -1; // east on the north side, west on the south side
      return Math.atan2(s, clamp((s * -ROUND - z) / 45, -0.9, 0.9));
    }
    const X = x - Math.sign(x) * LEG,
      r = Math.hypot(X, z) || 1,
      e = clamp((r - ROUND) / 40, -0.8, 0.8);
    return Math.atan2(-z / r - (e * X) / r, X / r - (e * z) / r);
  }
  fly(dt) {
    const S = this.S,
      G = this.G,
      a = this.a,
      p = a.p,
      q = G.q,
      o = this.order,
      N = this.N,
      y = G.world.base(p[0], p[2]) + mix(92, 84, this.k);
    o.climb = clamp((y - p[1]) * 0.03, -0.2, 0.2);
    // its camera sweeps the ground ahead, and stays longer and longer on the farm
    const w = clamp((this.k - 0.45) / 0.45, 0, 1),
      f = a.fm.yaw + Math.sin(this.st * 0.6) * 0.5,
      l = [mix(p[0] + Math.sin(f) * 110, FARM[0], w), 0, mix(p[2] + Math.cos(f) * 110 + 60, FARM[1], w)];
    l[1] = G.world.height(l[0], l[2]) + 1;
    this.look = l;
    this.fov = mix(32, 5, clamp((this.k - 0.35) / 0.6, 0, 1));
    const off = this.s === 'away';
    if (off && this.back) {
      const z = this.lap()[1] - 40;
      this.again('bt.wing.back', -330, G.world.base(-250, z) + 92, z, Math.PI / 2);
      this.to('lap');
    }
    if (this.s !== 'turn' && !(off && this.s === 'away')) {
      o.yaw = this.round(p);
      o.v = mix(19, this.gentle || 15.5, soft(S));
      o.bank = 0.62;
      this.pace = 1;
      this.sure = this.live && this.d < (num(S, N.hears) + Math.max(0, this.closing) * num(S, N.ahead)) * (1 - 0.45 * soft(S)) && this.st > 1.5 ? this.sure + dt : Math.max(0, this.sure - dt);
      if (this.sure > num(S, N.sure) || this.warned) {
        this.warned = false;
        this.to('turn');
        this.n++;
        if ((this.g || 'guard') === 'guard') S.say(this.n > 1 ? 'bt.turns.2' : 'bt.turns.1', { now: 1 }); // with the hunter in the way, cutting the corner is the wrong advice
        // round to the north the short way. Flying south, towards the side you are not on
        const e = wrap(Math.PI - a.fm.yaw),
          x = q.p[0] - p[0];
        this.way = Math.abs(e) > 2.6 ? (x > 0 ? 1 : -1) : Math.sign(e);
      }
      return a.fly(dt, o);
    }
    // the hard turn, then flat out for a while
    this.pace = off ? 0 : 0.5;
    const e = wrap(Math.PI + clamp((40 - p[0]) * -0.004, -0.5, 0.5) - a.fm.yaw);
    o.yaw = Math.abs(e) > 2.2 ? a.fm.yaw + this.way * 1.4 : a.fm.yaw + e;
    o.v = mix(num(S, N.flee), this.gentle || 15.5, soft(S));
    o.bank = 9;
    // height is speed: it puts the nose down and lets go of forty meters
    o.climb = clamp((y - 42 * (1 - soft(S)) - p[1]) * 0.02, this.st < 1.2 ? 0 : -0.13, 0.12);
    // You are right behind it: it stands on its wing and is gone from in front of you. It pays for that with speed. Fly straight and you
    // go past it. Follow the turn and it hangs there, slow, right ahead of you
    this.jink = (this.jink ?? -9) - dt;
    const nose = ((q.p[0] - p[0]) * a.v[0] + (q.p[1] - p[1]) * a.v[1] + (q.p[2] - p[2]) * a.v[2]) / ((this.d || 1) * Math.hypot(...a.v)); // -1: right behind it
    if (this.live && this.st > 2 && this.jink < -(this.lag || 0) && nose < -0.35 && soft(S) < 0.5 && this.closing > 1 && this.d < 8 + this.closing * num(S, N.feels)) {
      this.jink = 1.2;
      this.lag = num(S, N.slow);
      // away from the side he comes from
      const f = a.fm.yaw;
      this.way = (q.p[0] - p[0]) * Math.cos(f) - (q.p[2] - p[2]) * Math.sin(f) > 0 ? -1 : 1;
      S.note('jink');
    }
    o.hard = this.jink > 0;
    // whoever was thrown out of the turn gets nothing for it: it puts its nose down and is off
    if (!o.hard && this.jink > -1 && this.d > num(S, N.stay)) this.lag = 0.4;
    if (o.hard) o.yaw = a.fm.yaw + this.way * 1.5;
    else if (this.jink > -(this.lag || 0)) (o.v = 17), (o.bank = 0.3); // the engine needs time to get it back
    this.spent = (this.spent || 0) - dt;
    if (this.spent > 0) o.v = Math.min(o.v, mix(20.5, this.gentle || 15.5, soft(S)));
    a.fly(dt, o);
    if (off) return;
    if (p[2] < NORTH && !this.slip('bt.wing.slips')) return S.fail('away', { at: p.slice(), cam: { on: () => [p[0] + 7, p[1] + 5, p[2] + 34], offset: [0, 0, 0], look: () => p, fov: 0.32 }, bang: null, hit: 1.7 });
    if (this.s === 'turn' && this.st > 3 && (this.d > num(S, N.back) * (1 - 0.55 * soft(S)) || !this.live || this.calm)) this.to('lap');
  }
}

// They have found it. Their camera goes in on the two of them, and that is the last picture.
export function found(S, H) {
  const G = S.G,
    a = H.a,
    y = G.world.height(...FARM) + 1,
    cam = { on: () => { const e = a.eye; return { x: e[0], y: e[1], z: e[2] }; }, offset: [0, 0, 0], look: () => ({ x: FARM[0], y, z: FARM[1] }), shake: 0.0012, fov: 0.12, sat: 0.3 };
  if (!S.fail('found', {
    at: { x: FARM[0], y, z: FARM[1] },
    cam,
    hit: 3,
    bang: null,
    live(dt, t) {
      // two quick steps in, the way a man turns a zoom
      const k = clamp((t - 0.5) / 0.5, 0, 1) * 0.55 + clamp((t - 1.5) / 0.45, 0, 1) * 0.45;
      cam.fov = 0.12 * Math.pow(0.17, k);
    },
  })) return;
  S.feed.full = true;
  for (const m of S.crew) m.act.stop().pose('point', 9);
}


// ---- 3. The Escort ----
// The scout again, with a hunter drone that goes round and round it. The hunter only sees you on the side it is on. Come straight at the
// plane, and it puts itself between the two of you and stays there: that way is shut. Turn off, and it comes after you, and then it can be
// taken far enough away for you to be back before it is. Or you wait until it is on the far side, and go at once.
const RING = 23, // m between the two
  ROUNDS = 0.52, // rad/s it goes round
  SHUT = 8, // m in front of the plane, when it is in your way
  FUSE = 2.8; // m: this close it goes off
export class Escort extends Wing {
  constructor(S) {
    super(S, NUM.esc);
    this.gentle = 13; // m/s in assist: with a hunter to get round as well, the keys need a slower plane
    const p = this.a.p;
    p[0] = -210;
    p[2] = 640;
    this.ang = 2.2;
    this.g = 'guard'; // guard, block, chase, back, or gone
    this.gt = 0;
  }
  get air() {
    return this.G.threats.air;
  }
  update(dt) {
    super.update(dt);
    if (this.g !== 'gone' && !this.S.failed) this.guard(dt);
  }
  post(dt) {
    const p = this.a.p,
      v = this.a.v,
      s = 1 - 0.35 * soft(this.S);
    this.ang += ROUNDS * s * dt;
    const c = Math.cos(this.ang),
      n = Math.sin(this.ang);
    return { p: [p[0] + c * RING, p[1] + 3 + 2 * Math.sin(this.ang * 2), p[2] + n * RING], v: [v[0] - n * RING * ROUNDS * s, v[1], v[2] + c * RING * ROUNDS * s] };
  }
  guard(dt) {
    const S = this.S,
      G = this.G,
      A = this.air,
      a = this.a,
      q = G.q,
      N = this.N;
    this.gt += dt;
    const at = this.post(dt);
    if (!A.h) {
      // a new drone clears the air of everything that hunts it. This one never left its plane, so it is still there
      if (this.up && !this.took && !q.dead && this.g === 'guard' && !(G.flown > 1)) this.up = false;
      if (this.up) {
        if (q.dead || this.took) {
          // It gave itself for your drone. They send up another, and that takes a little while
          this.took = true;
          if (this.g !== 'away') (this.g = 'away'), (this.gt = 0), S.note('guard spent');
          if (this.gt < num(S, N.again)) return;
          this.took = false;
          this.up = false;
          this.g = 'guard';
          this.gt = 0;
          if (a.alive) S.say('bt.esc.new', { now: 1 });
          return;
        }
        // it flew into something behind you
        this.g = 'gone';
        S.note('guard gone');
        if (a.alive) S.say('bt.esc.gone', { now: 1 });
        return;
      }
      A.rise(at.p[0], at.p[2]);
      this.up = true;
      Object.assign(A.h, { p: at.p.slice(), v: at.v.slice(), s: 'chase' });
      this.lead();
    }
    const h = A.h,
      far = Math.hypot(h.p[0] - a.p[0], h.p[1] - a.p[1], h.p[2] - a.p[2]),
      aim = [0, 1, 2].reduce((n, i) => n + (a.p[i] - q.p[i]) * q.v[i], 0) / ((this.d || 1) * Math.max(6, q.speed)), // 1: he flies right at the plane
      comes = this.live && a.alive && aim > 0.55;
    h.guards = this.g === 'guard';
    // he turned back to the plane before it was far enough away from it
    if (this.g === 'chase' && comes && far < 40 && this.d < 110 && this.d > far && h.s !== 'home') return this.block();
    if (this.g === 'chase') {
      if (a.alive && !q.dead && h.s !== 'home' && far < num(S, N.leash) && this.gt < 16) {
        this.calm = false;
        return;
      }
      this.g = 'back';
      this.calm = this.d > 60; // the plane takes up its lap again, and believes that it is safe
      this.gt = 0;
      this.lead();
      S.note('guard back');
      if (a.alive && !q.dead) S.say('bt.esc.back', { now: 1 });
      return;
    }
    this.at = at;
    // you flew into it
    const near = Math.hypot(h.p[0] - q.p[0], h.p[1] - q.p[1], h.p[2] - q.p[2]);
    if (this.live && near < (this.g === 'block' ? FUSE * (1 - 0.45 * soft(S)) : 0.8)) {
      A.bust();
      return G.lose('crash');
    }
    if (this.g === 'block') {
      this.at = this.shut();
      this.off = aim < 0.25 ? (this.off || 0) + dt : 0;
      if (!this.live || !a.alive || this.d > num(S, N.leash)) return (this.g = 'guard'), void (this.gt = 0);
      if (this.off > 0.3) this.chase();
      return;
    }
    if (this.g === 'back') {
      if (comes && far < 14 && this.d < num(S, N.sees)) return this.block();
      if (Math.hypot(h.p[0] - at.p[0], h.p[1] - at.p[1], h.p[2] - at.p[2]) < 9) (this.g = 'guard'), (this.gt = 0);
      return;
    }
    if (!this.live || !a.alive || this.gt < 1.5) return;
    // which side of the plane are you on, and which side is it on?
    const side = ((h.p[0] - a.p[0]) * (q.p[0] - a.p[0]) + (h.p[2] - a.p[2]) * (q.p[2] - a.p[2])) / (RING * (this.d || 1));
    if (this.d > (side > -0.1 ? num(S, N.sees) : num(S, N.far) + Math.max(0, this.closing - 12) * num(S, N.loud)) * (1 - 0.3 * soft(S))) return;
    if (this.s !== 'turn' && this.s !== 'away') this.warned = true;
    comes ? this.block() : this.chase();
  }
  // where it has to be to stand in the way: on the line from the plane to him, and where that line will be in a moment
  shut() {
    const p = this.a.p,
      v = this.a.v,
      q = this.G.q,
      d = [0, 1, 2].map((i) => q.p[i] - p[i] + (q.v[i] - v[i]) * 0.12),
      l = Math.hypot(...d) || 1,
      r = Math.min(SHUT, l * 0.6);
    return { p: p.map((x, i) => x + (d[i] / l) * r), v };
  }
  block() {
    const S = this.S;
    this.g = 'block';
    this.gt = this.off = 0;
    this.calm = false;
    this.at = this.shut();
    this.lead(36);
    S.note('guard block');
    S.say(this.told2 ? 'bt.esc.shut.2' : 'bt.esc.shut.1', { now: 1 });
    this.told2 = true;
  }
  chase() {
    const S = this.S,
      h = this.air.h,
      A = this.air,
      q = this.G.q;
    this.g = 'chase';
    this.gt = 0;
    this.calm = false;
    h.led = null;
    h.s = 'ram'; // it is between you and the plane, and it comes straight at you
    h.t = h.tries = 0;
    h.min = 1e9;
    A.pace = q.speed;
    S.note('guard chase');
    S.say(this.told ? 'bt.esc.on.2' : 'bt.esc.on.1', { now: 1 });
    this.told = true;
  }
  // it flies to its place beside the plane. No faster than it can
  lead(max) {
    const h = this.air.h,
      quick = max > 0,
      top = (quick ? max : num(this.S, this.N.home)) * (1 - 0.5 * soft(this.S));
    h.s = 'chase';
    h.t = 0;
    h.led = (h, dt) => {
      const at = this.at || { p: h.p, v: h.v },
        w = [0, 1, 2].map((i) => (at.p[i] - h.p[i]) * (quick ? 4 : 1.6)),
        l = Math.hypot(...w) || 1,
        k = Math.min(1, top / l);
      for (let i = 0; i < 3; i++) {
        h.v[i] += (w[i] * k + at.v[i] * (l < 12 || quick ? 1 : 0.2) - h.v[i]) * Math.min(1, dt * (quick ? 8 : 3.2));
        h.p[i] += h.v[i] * dt;
      }
      const y = this.G.world.height(h.p[0], h.p[2]) + 6;
      if (h.p[1] < y) h.p[1] = y;
    };
  }
  // the hunter's own mark, so that you can see which side it is on
  other() {
    return () => {
      const h = this.air.h;
      if (this.g === 'gone' || this.g === 'chase' || !h || !this.a.alive || !this.live || this.d > 330) return null;
      return { x: h.p[0], y: h.p[1] + 1, z: h.p[2], label: 'Hunter', side: 1, kind: 'threat' };
    };
  }
  // away with the guard when the plane is down, or the part is over
  dismiss() {
    this.g = 'gone';
    const A = this.air;
    if (A.h) (A.h.led = null), A.leave(false);
  }
}

// ---- 4. The Big One ----
// Goes in a wide circle high over the farm and tells the guns where the shells fall. It is too big for one small charge. The engine sits
// in the back: without it, it can only glide. Nothing else brings it down (but see hit() for assist). The wind from the propeller throws you if you come straight
// from behind, and whoever rushes at it is heard: it throws itself round towards him. Come up from below, no faster than it flies.
const TURN = 185; // m, the circle
export class Big extends Hunt {
  constructor(S) {
    const c = [120, 900];
    const r = TURN * (1 - 0.4 * soft(S));
    super(S, 'big', { x: c[0] - r, y: S.G.world.base(c[0], c[1]) + LOFT, z: c[1] - 30, yaw: 0, v: 27 });
    this.c = c;
    this.r = r; // smaller in assist, so that you can cut across it
    this.T = num(S, NUM.big.time);
    this.order = { yaw: 0, climb: 0, v: 27 };
    this.pace = 1;
    this.next = 3;
    this.n = 0;
    this.R = 200;
  }
  fly(dt) {
    const S = this.S,
      G = this.G,
      a = this.a,
      p = a.p,
      o = this.order,
      x = p[0] - this.c[0],
      z = p[2] - this.c[1],
      r = Math.hypot(x, z) || 1,
      slow = soft(S),
      e = clamp((r - this.r) / 90, -0.8, 0.8);
    this.look = this.last ? this.last.slice() : [FARM[0], G.world.height(...FARM) + 1, FARM[1] - 60];
    this.fov = mix(30, 7, this.k);
    if (this.s !== 'limp') {
      o.yaw = Math.atan2(z / r - (e * x) / r, -x / r - (e * z) / r);
      o.climb = clamp((G.world.base(...this.c) + LOFT * (1 - 0.35 * slow) - p[1]) * 0.02, -0.1, 0.1);
      o.v = mix(num(S, NUM.big.v), 15.5, slow);
      o.bank = undefined;
      this.brk = (this.brk ?? -9) - dt;
      if (this.live && slow < 0.5 && this.brk < -2.5 && this.closing > num(S, NUM.big.rush) && this.d < 12 + this.closing * 0.9) {
        this.brk = 1.7;
        const f = a.fm.yaw,
          q = G.q.p;
        this.way = (q[0] - p[0]) * Math.cos(f) - (q[2] - p[2]) * Math.sin(f) > 0 ? 1 : -1; // into him
        S.note('break');
        S.aside('bt.big.rush', 8);
      }
      o.hard = this.brk > 0;
      if (o.hard) (o.yaw = a.fm.yaw + this.way * 1.5), (o.bank = 9), (o.climb = 0.15);
    } else {
      o.hard = false;
      // no engine: it glides for home, and it is slow
      this.pace = num(S, NUM.big.limp);
      const w = wrap(Math.PI - a.fm.yaw);
      o.yaw = Math.abs(w) > 2.4 ? a.fm.yaw - 1 : a.fm.yaw + w;
      o.v = mix(19, 14, slow);
      o.climb = p[1] > G.world.height(p[0], p[2]) + 40 ? -0.07 : 0;
    }
    a.fly(dt, o);
    if (this.live) this.wash(dt);
    this.shells(dt);
    if (this.s === 'limp' && p[2] < HOME) return S.fail('away', { at: p.slice(), cam: { on: () => [p[0] + 12, p[1] + 8, p[2] + 50], offset: [0, 0, 0], look: () => p, fov: 0.36 }, bang: null, hit: 1.7 });
  }
  // The air behind the propeller. Strongest close to it, and only in a narrow stream
  wash(dt) {
    const a = this.a,
      q = this.G.q,
      v = a.v,
      s = Math.hypot(...v) || 1,
      d = [0, 1, 2].map((i) => q.p[i] - a.p[i]),
      back = -(d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / s;
    if (!a.prop || !a.prop.visible || back < 1.2 || back > 26) return;
    const off = Math.hypot(...d.map((x, i) => x + (v[i] / s) * back)),
      k = (1 - back / 26) * clamp(1.45 - off / 1.9, 0, 1) * num(this.S, NUM.big.wash);
    if (k <= 0) return;
    // It blows back, it turns with the propeller, and it sinks: straight behind you are pushed off the line, not only held back
    q.v[0] += (v[2] / s) * 20 * k * dt;
    q.v[1] -= 17 * k * dt;
    q.v[2] -= (v[0] / s) * 20 * k * dt;
    for (let i = 0; i < 3; i++) {
      q.v[i] -= (v[i] / s) * 34 * k * dt;
      q.w[i] += Math.sin(this.S.t * (31 + i * 9)) * 46 * k * dt;
    }
    if (this.S.t - (this.blown || -9) > 2.5) {
      this.blown = this.S.t;
      this.G.threats.kick(0.4, 1.4);
      this.S.note('wash');
      this.S.aside('bt.big.wash', 8);
    }
  }
  // Every few seconds one more, and each is a little nearer. They go round the farm, so that you see them from everywhere
  shells(dt) {
    const S = this.S,
      G = this.G;
    this.R = mix(205, 13, clamp(this.k, 0, 1) ** 0.85);
    this.next -= dt;
    if (this.next > 0) return;
    this.next = mix(5, 2.6, this.k);
    const b = 3.6 + this.n++ * 0.83,
      x = FARM[0] + Math.sin(b) * this.R,
      z = FARM[1] + Math.cos(b) * this.R * 0.85,
      y = G.world.height(x, z);
    G.fx.blast(x, y, z, 1.35);
    this.last = [x, y + 1, z];
    S.note('shell ' + Math.round(this.R));
    if (this.n === 1) S.say('bt.sh.1', { old: 4 });
    if (this.R < 105 && !this.s1) (this.s1 = 1), S.say('bt.sh.2', { old: 5 });
    if (this.R < 52 && !this.s2) {
      this.s2 = 1;
      S.say('bt.sh.3', { now: 1 });
      S.snd.music('rise');
      for (const m of S.crew) m.act.stop().pose('cower', 9);
    }
  }
  hit(h) {
    // It comes down when the engine is out and it is hit once more. Anything else it carries. Along the plane, from right behind or right
    // ahead, the charge slides off the cowling
    if (this.s === 'limp' || (soft(this.S) > 0.5 && this.a.hits.length > 2)) return super.hit(h); // with the keys you cannot choose so well: there the fourth one is enough
    const S = this.S,
      G = this.G,
      a = this.a,
      f = a.fm,
      r = [0, 1, 2].map((i) => G.q.v[i] - a.v[i]),
      flat = Math.abs(r[0] * a.v[0] + r[1] * a.v[1] + r[2] * a.v[2]) / ((Math.hypot(...r) || 1) * (Math.hypot(...a.v) || 1)) > 0.8 && soft(S) < 0.5,
      eng = h.zone === 'engine' && !flat;
    for (let i = 0; i < 3; i++) G.q.p[i] = h.p[i];
    S.stage.prop({ name: eng ? 'engine' : a.K.name, x: h.p[0], y: h.p[1], z: h.p[2], r: 5, need: 0, stands: true, held: { title: (eng ? 'ENGINE OUT' : 'DAMAGED') + ', STILL FLYING', sub: a.K.name.toUpperCase() }, hit() {} });
    G.lose('crash');
    a.strike(h.zone === 'engine' && flat ? 'body' : h.zone, true);
    G.ops.tv.follow = () => [a.p[0], a.p[1], a.p[2], 13];
    S.note('hurt ' + h.zone);
    this.first = h.zone;
    if (eng) {
      f.power = 0;
      this.to('limp');
      S.say('bt.big.engine', { now: 1 });
    } else {
      f.rag = 1.25 + 0.15 * a.hits.length;
      S.say(flat ? 'bt.big.slid' : 'bt.big.wing', { now: 1 });
    }
    this.fix = null;
  }
}
