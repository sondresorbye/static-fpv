// 5. Blind Them. Early afternoon, day thirteen. The enemy's eyes in the air find Odell and Bram, unless you take them first.
// So far: part 1, The Eye, and part 2, The Wing. How the aircraft fly is in airmodel.js, what they are in aircraft.js, and what they
// want is here. What people say is in lines.js (bt.). Their own picture in the corner is the clock, see feed.js.
import { clamp } from '../util.js';
import { roadX } from '../world.js';
import { Aircraft } from '../aircraft.js';
import { HighAir } from './highair.js';
import { Feed } from './feed.js';
import { blow } from './fail.js';
// High sun in the south, behind a pilot who comes from the farm. Loose cloud, and wind up there
const DAY = { top: [0.045, 0.13, 0.36], hor: [0.42, 0.5, 0.57], air: [0.33, 0.41, 0.49], sun: [1, 0.93, 0.8], sky: [0.76, 0.86, 1], i: 5.4, h: 1.35, fog: 0.0005, cov: 0, cum: 0.42, wisp: 0.7, cl: [0.75, 0.42], az: 1.9, el: 0.62, wind: 5, turb: 0.6, exp: 1.3, sat: 1.05 },
  LIGHT = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: DAY.air, d: DAY.fog, mist: 0, exp: DAY.exp, murk: 1e9, wind: DAY.wind, turb: DAY.turb };
// Every number that decides how hard it is, for Low, Normal and High. Metres, seconds, degrees.
const NUM = {
  reach: [1.0, 0.75, 0.5], // how far from the skin of it the contact wires on your load still touch
  drones: [4, 3, 3],
  full: 0.55, // what is in the battery: they charge from the van
  eye: { time: [80, 62, 52], sees: [165, 215, 250], sun: [24, 18, 14], belly: [42, 35, 30], sure: [1.2, 0.8, 0.6], dodge: [0.75, 1, 1.15] },
  wing: { time: [95, 74, 62], hears: [50, 75, 90], flee: [23, 25.5, 28], ahead: [0.6, 0.9, 1.5], feels: [0.7, 0.95, 1.05], // it breaks away at 8 m, and this many s earlier the faster you come
    slow: [3.8, 3.1, 2.6], // s after a break before it can do it again. It has no speed left: this is your moment
    stay: [26, 16, 15], // m: this close to it through the turn, or it gets away with it
    sure: [1, 0.6, 0.4], back: [120, 140, 150] },
};
const HOME = 440, // their side: an observer drone that gets this far north is gone
  NORTH = 170, // and the plane, which is faster, needs a little more
  LOW = 14, // m over the ground: down here you are lost against the trees
  FARM = [197, 1037];
const lv = (S) => (S.G.set.danger > 1 ? 2 : S.G.set.danger > 0.6 || !S.G.set.danger ? 1 : 0),
  num = (S, a) => a[lv(S)],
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
      h = this.a.sweep(this.p0, G.q.p, num(S, NUM.reach) + G.q.f.radius * 0.6);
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
    this.S.aside(m < 2 ? 'bt.near.1' : 'bt.near.2', 7);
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
      if (!a.alive || !this.fix) return null;
      if (this.live && this.d < 26) return null; // close enough to be seen for itself
      if (this.lit > 0.5) return { x: p[0], y: p[1] + 1.6 + this.d * 0.045, z: p[2], label }; // over it, not on it
      return { x: this.fix.x, y: this.fix.y + 1.6, z: this.fix.z, label, t: this.fix.t, r: 12 };
    };
  }
}

// ---- 1. The Eye ----
// Stands still, looks south and works its way towards the farm. It sees what is in front of its camera: not what is in the sun, not
// what is right under it, not what comes from behind.
const POST = [[0, 104, 104, 610], [0.28, 108, 105, 622], [0.42, 150, 100, 694], [0.68, 154, 100, 700], [0.82, 168, 95, 772], [1, 170, 94, 778]],
  LOOK = [[0, 30, 0, 800], [0.12, 62, 0, 872], [0.3, 70, 0, 880], [0.45, 180, 0, 900], [0.6, 255, 0, 985], [0.74, 214, 0, 1080], [0.88, 170, 0, 1046], [1, ...[FARM[0], 0, FARM[1]]]];
class Eye extends Hunt {
  constructor(S) {
    const p = POST[0];
    super(S, 'eye', { x: p[1], y: S.G.world.base(p[1], p[3]) + p[2], z: p[3], yaw: 0 });
    this.T = num(S, NUM.eye.time);
    this.side = 1;
    this.cool = 0;
    this.pace = 1;
    this.order = { v: [0, 0, 0], yaw: 0, turn: 1.2 };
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
    if (this.s !== 'run') {
      const P = along(POST, this.k),
        l = along(LOOK, this.k),
        y = G.world.base(P[0], P[2]) + P[1],
        back = this.s === 'back',
        top = back ? 13 : 5.5,
        v = [(P[0] - p[0]) * 0.55, (y - p[1]) * 0.55, (P[2] - p[2]) * 0.55],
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
        this.to('run');
        S.say(this.ran ? 'bt.runs.2' : 'bt.runs.1', { now: 1 });
        this.ran = (this.ran || 0) + 1;
      }
      return a.fly(dt, o);
    }
    // it has seen you: home as fast as it goes, with its camera on you, and a step to the side when you are nearly there
    this.pace = 0;
    this.look = q.p.slice();
    this.fov = clamp(1400 / Math.max(20, this.d), 6, 34);
    const x = q.p[0] - p[0],
      y = q.p[1] - p[1],
      z = q.p[2] - p[2],
      d = this.d || 1,
      in_ = -((q.v[0] - a.v[0]) * x + (q.v[1] - a.v[1]) * y + (q.v[2] - a.v[2]) * z) / d,
      go = d / Math.max(1, in_),
      h = Math.hypot(x, z) || 1;
    o.v = [clamp((60 - p[0]) * 0.05, -4, 4), clamp(-y * 0.2, -3.5, 3), mix(-21, -11, soft(S))];
    if (this.live && go < 1.15 && in_ > 3 && this.cool < 0) {
      this.side = -this.side;
      this.cool = 1.7;
      this.dodge = 0.95;
      S.note('dodge');
    }
    if (this.dodge > 0) {
      const w = 17 * num(S, N.dodge) * (1 - 0.5 * soft(S)) * this.side;
      o.v = [(-z / h) * w, y > 0 ? -4.5 : 6, (x / h) * w - 4];
    }
    o.yaw = Math.atan2(x, z);
    a.fly(dt, o);
    if (p[2] < HOME) return S.fail('away', { at: p.slice(), cam: { on: () => [p[0] + 9, p[1] + 3, p[2] + 24], offset: [0, 0, 0], look: () => p, fov: 0.3 }, bang: null, hit: 1.7 });
    if (!this.live ? this.st > 1.6 : d > 250 && this.st > 4) this.to('back');
  }
}

// ---- 2. The Wing ----
// Flies laps, and each one is closer to the farm. It hears the video from your drone. When you get close it turns, as hard as it can
// and always for home, so the way to it is through the inside of that turn.
const LEG = 105, // m from the middle of the lap to where the turns begin
  ROUND = 46;
class Wing extends Hunt {
  constructor(S) {
    super(S, 'scout', { x: -330, y: S.G.world.base(-250, 620) + 92, z: 600, yaw: Math.PI / 2, v: 19 });
    this.T = num(S, NUM.wing.time);
    this.order = { yaw: Math.PI / 2, climb: 0, v: 19 };
    this.pace = 1;
    this.n = 0;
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
      N = NUM.wing,
      y = G.world.base(p[0], p[2]) + mix(92, 84, this.k);
    o.climb = clamp((y - p[1]) * 0.03, -0.2, 0.2);
    // its camera sweeps the ground ahead, and stays longer and longer on the farm
    const w = clamp((this.k - 0.45) / 0.45, 0, 1),
      f = a.fm.yaw + Math.sin(this.st * 0.6) * 0.5,
      l = [mix(p[0] + Math.sin(f) * 110, FARM[0], w), 0, mix(p[2] + Math.cos(f) * 110 + 60, FARM[1], w)];
    l[1] = G.world.height(l[0], l[2]) + 1;
    this.look = l;
    this.fov = mix(32, 5, clamp((this.k - 0.35) / 0.6, 0, 1));
    if (this.s !== 'turn') {
      o.yaw = this.round(p);
      o.v = mix(19, 15.5, soft(S));
      o.bank = 0.62;
      this.pace = 1;
      this.sure = this.live && this.d < (num(S, N.hears) + Math.max(0, this.closing) * num(S, N.ahead)) * (1 - 0.45 * soft(S)) && this.st > 1.5 ? this.sure + dt : Math.max(0, this.sure - dt);
      if (this.sure > num(S, N.sure)) {
        this.to('turn');
        this.n++;
        S.say(this.n > 1 ? 'bt.turns.2' : 'bt.turns.1', { now: 1 });
        // round to the north the short way. Flying south, towards the side you are not on
        const e = wrap(Math.PI - a.fm.yaw),
          x = q.p[0] - p[0];
        this.way = Math.abs(e) > 2.6 ? (x > 0 ? 1 : -1) : Math.sign(e);
      }
      return a.fly(dt, o);
    }
    // the hard turn, then flat out for a while
    this.pace = 0.5;
    const e = wrap(Math.PI + clamp((40 - p[0]) * -0.004, -0.5, 0.5) - a.fm.yaw);
    o.yaw = Math.abs(e) > 2.2 ? a.fm.yaw + this.way * 1.4 : a.fm.yaw + e;
    o.v = mix(num(S, N.flee), 15.5, soft(S));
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
    a.fly(dt, o);
    if (p[2] < NORTH) return S.fail('away', { at: p.slice(), cam: { on: () => [p[0] + 7, p[1] + 5, p[2] + 34], offset: [0, 0, 0], look: () => p, fov: 0.32 }, bang: null, hit: 1.7 });
    if (this.st > 3 && (this.d > num(S, N.back) * (1 - 0.55 * soft(S)) || !this.live)) this.to('lap');
  }
}

// They have found it. Their camera goes in on the two of them, and that is the last picture.
function found(S, H) {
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

// ---- the place ----
function farm(S) {
  const s = S.stage,
    v = S.U.vehicle('pickup', FARM[0] + 6.5, FARM[1] + 1.5, 2.6);
  v.own = 1;
  v.off = true;
  const man = (x, z, pose, yaw) => {
    const m = s.man(x, z, { own: 1, yaw });
    m.rest = pose;
    return m.m;
  };
  S.crew = [man(FARM[0], FARM[1], 'kneel', Math.PI), man(FARM[0] + 2.6, FARM[1] + 0.8, 'tend', 1.4)];
}
// Their guns are on whatever their camera is on. Once, so that nobody has to be told
function* shell(S) {
  const G = S.G,
    z = 868,
    v = S.U.vehicle('truck', roadX(z), z, 0.1);
  v.own = 1;
  const y = G.world.height(v.x, v.z),
    drop = (x, q, k) => G.fx.blast(x, G.world.height(x, q), q, k);
  yield 1.5;
  drop(v.x + 13, v.z + 9, 0.9);
  yield 1.3;
  G.fx.blast(v.x, y, v.z, 1.3);
  blow(S, v);
}
// the battery is not full: they charge from the van
function charge(S) {
  const q = S.G.q;
  if (S.charged === S.G.sent || q.dead) return;
  S.charged = S.G.sent;
  q.used = q.f.capacity * (1 - NUM.full);
}
// it falls, and the picture stays on it. Then on
function* fallen(S, H, last) {
  yield () => !H.a.alive;
  S.say(H.a.kind === 'eye' ? 'bt.eye.down' : H.zone === 'left' || H.zone === 'right' ? 'bt.wing.off' : 'bt.wing.down', { now: 1 });
  yield [() => H.a.down, 6];
  yield last ? 2.4 : 1.1;
}
const lost = (S, H) => {
  let n = 0;
  S.onLost = () => {
    if (!H.a.alive || S.failed) return;
    S.say(['bt.lost.1', 'bt.lost.2'][n++ % 2], { old: 4 });
  };
};

export const BLIND = {
  id: 'blind',
  name: 'Blind Them',
  line: 'They see everything we do. Take their eyes.',
  brief: 'Early afternoon, day thirteen. Since this morning their guns have hit everything that moves on the road, with the first shell. Something up there is telling them where. Odell and Bram are at the farm with the last of the drones, and they are next on the list.',
  base: { x: 214, z: 1064, yaw: 0 },
  range: 110,
  up: 60,
  hit: 0.8,
  grain: 0.75,
  empty: 'any.empty',
  plan: { team: [60, 40] },
  fails: {
    found: { text: 'They found Odell.', hint: 'Watch their picture. When you see our roof, there is not much time.', say: 'bt.again.found' },
    away: { text: 'It got away with everything it saw.', hint: 'Come out of the sun, from right below, or from behind.', say: 'bt.again.away' },
    empty: { text: 'You ran out of drones.', hint: 'Be ahead of it, not behind it.', say: 'any.empty' },
  },
  build(S) {
    if (S.hunt) S.hunt.a.free();
    S.hunt = null;
    S.G.base = this.base;
    S.sky.start(DAY, LIGHT);
    S.snd.ambience({ birds: 0.3, wind: 0.35, muffle: 0 });
    S.feed = S.feed || new Feed(S);
    S.feed.off();
    S.feed.full = false;
    S.charged = -1;
    S.quiet = 0; // their picture is not shown before this
    S.high = new HighAir(S, { birds: [60, 78, 800, 70], smoke: [[-420, 120, 5], [430, -60, 6], [-120, -330, 7]] });
    farm(S);
  },
  tick(S, dt) {
    if (!S.failed) charge(S);
    S.high.update(dt);
    if (S.hunt) S.hunt.update(dt);
  },
  close(S) {
    if (S.hunt) S.hunt.a.free();
  },
  beats: [
    {
      id: 'eye',
      name: 'the eye',
      cp: true,
      drones: 3,
      set(S) {
        // The first time you come over the farm with a flat camera and see who it is about. Then Bram tilts it up for the hunt
        const first = !S.tries && !S.fails.found && !S.fails.away;
        S.launch = first ? { x: 206, z: 1118, yaw: 0.12, v: 16, h: 15 } : { x: 150, z: 985, yaw: 0, v: 16, h: 14 };
        if (first) S.tilt = 14;
        S.hunt = new Eye(S);
      },
      *run(S) {
        const H = S.hunt;
        S.G.left = num(S, NUM.drones);
        S.snd.music('low');
        if (!S.tries) S.quiet = S.t + 5; // after the title, which stands in the same corner
        if (!S.tries) S.place('Blind Them', 'Early afternoon, day thirteen. Above the farm.');
        lost(S, H);
        if (S.tilt) {
          S.say('bt.farm');
          yield () => H.live || S.G.flown > 0.6;
          yield 3.4;
          S.launch = { x: 150, z: 985, yaw: 0, v: 16, h: 14 };
          S.turn = 24;
          S.tilt = 90;
        }
        H.on = true;
        S.goal('Take down the spotter quad');
        S.mark(H.mark('Spotter quad'));
        S.go(shell(S));
        S.go(talk(S, H));
        yield* fallen(S, H);
        return 'wing';
      },
    },
    {
      id: 'wing',
      name: 'the wing',
      cp: true,
      drones: 3,
      set(S) {
        S.hunt = new Wing(S);
      },
      *run(S) {
        if (!S.hunt || S.hunt.a.kind !== 'scout') {
          S.old = S.hunt;
          if (S.old) S.old.a.hush();
          S.hunt = new Wing(S);
        }
        const H = S.hunt;
        S.G.left = num(S, NUM.drones);
        S.launch = { x: 150, z: 930, yaw: 0.25, v: 18, h: 26 };
        S.feed.off();
        S.wait = false;
        S.snd.music('tense');
        lost(S, H);
        S.goal('Take down the scout plane');
        S.mark(H.mark('Scout plane'));
        S.say('bt.wing.see');
        yield () => H.live;
        H.on = true;
        S.go(wingTalk(S, H));
        yield* fallen(S, H, true);
        S.over = true;
      },
    },
  ],
  finish(S, D) {
    D.facts.blind = 1;
  },
  report: () => ({ text: 'Their eyes are gone, and their guns are guessing.' }),
};
function* talk(S, H) {
  yield 0.5;
  if (!S.tries) {
    S.say('bt.look');
    yield 4.6;
    S.say('bt.picture', { old: 5 });
    yield S.said;
    yield 1;
    S.say('bt.blind', { old: 6 });
    yield S.said;
    yield 2;
    if (H.s === 'watch' && S.G.mode !== 'assist') S.say('bt.camera', { old: 3 });
  }
  yield () => H.k > 0.66;
  S.snd.music('tense');
  S.say('bt.road', { old: 4 });
  yield () => H.k > 0.86;
  S.say('bt.roof', { now: 1 });
  S.snd.music('rise');
}
function* wingTalk(S, H) {
  if (!S.tries) {
    yield S.said;
    yield 1.2;
    S.say('bt.hears', { old: 8 });
  }
  yield () => H.k > 0.62;
  S.say('bt.closer', { old: 4 });
  yield () => H.k > 0.86;
  S.say('bt.roof', { now: 1 });
  S.snd.music('rise');
}
