// The Front Line, part 3: the duel with Nightjar, in three passes through the shelled farm (farm.js).
//   1 duel   it is behind you, on the way you flew yourself. Through something tight, and a turn the moment you are out: then it hits the frame.
//   2 waits  it lies where you usually turn. When its motor screams, go another way, and it flies into something.
//   3 hunt   it is hurt and runs, through the same openings. Fly through after it and ram it.
// Every pass is won by hurting it, and gives a checkpoint. A mistake costs a drone.
import * as T from 'three';
import { clamp } from '../util.js';
import { Nightjar, expects, learn, num } from './nightjar.js';
import { C, Through } from './farm.js';
import { Crash } from './crash.js';
const hyp = Math.hypot;
export const NUM = {
  drones: [5, 4, 3], // for pass one and two
  last: [4, 3, 2], // for the one that counts
  waiting: [5, 3, 3], // and for the second
  // 1
  shake: [2, 3, 4], // so many times it has to hit something
  gap: [18, 14, 12], // m behind him, to begin with
  gain: [0.9, 1.6, 2.1], // m/s it comes closer
  turn: [0.6, 0.85, 0.95], // rad he has to turn, within
  soon: [1.5, 1.08, 0.95], // s after he came out
  // 2
  fool: [1, 3, 3],
  // 3
  run: [10.8, 13.2, 14.4], // m/s in the open, and
  slow: [8, 10.4, 11.6], // through the openings
  away: [130, 110, 95], // m, and it is gone
  laps: 3,
};
const word = { left: 'fr2.hu.left', right: 'fr2.hu.right' };

// ---- the three ways it flies here ----
class Jar extends Nightjar {
  constructor(S, o) {
    super(S, o);
    this.m.scale.setScalar(2.3);
    // seen from this close: blades that turn too fast to see, and the sky through them
    // darker than in the picture from close by (crash.js): against the haze of this morning it is the dark that is seen
    if (!S.pieces.dark) {
      const g = (S.pieces.dark = S.pieces.whole.clone()),
        c = g.attributes.color.array;
      for (let i = 0; i < c.length; i++) c[i] *= 0.4;
      S.stage.undo.push(() => g.dispose());
    }
    this.m.geometry = S.pieces.dark;
    const g = new T.CircleGeometry(0.116, 24).rotateX(-Math.PI / 2),
      M = new T.MeshBasicMaterial({ color: 0x0c0c0d, transparent: true, opacity: 0.4, depthWrite: false, side: T.DoubleSide });
    for (const x of [-0.21, 0.21])
      for (const z of [-0.21, 0.21]) {
        const e = new T.Mesh(g, M);
        e.position.set(x, 0.052, z);
        this.m.add(e);
      }
    this.hits = 0;
    this.lit = true;
    this.smoke = 0;
    this.near0 = 99;
  }
  // it has hit something: sparks, a piece of it gone, and the motor stumbles
  crack(what, strong = 1) {
    const S = this.S,
      G = this.G,
      p = this.p;
    this.hits++;
    S.note(`nightjar hits ${what}, ${this.hits}`);
    for (let i = 0; i < 26; i++) G.fx.emit(p[0], p[1], p[2], (Math.random() - 0.5) * 11, Math.random() * 6, (Math.random() - 0.5) * 11, 0.45, 0.07, 0.03, [9, 5.5, 2], [4, 1.2, 0.3], 1, { add: 1, fade: 0, wind: 0 });
    G.snd.burst(hyp(p[0] - G.q.p[0], p[2] - G.q.p[2]) * 0.6, 1, 3200, 0.12, 0.9 * strong);
    G.snd.burst(hyp(p[0] - G.q.p[0], p[2] - G.q.p[2]) * 0.6, 1, 900, 0.22, 0.7 * strong);
    this.f *= 0.6;
    this.dim = 0.7;
  }
  // it goes by so close that its air throws him about
  // from close by it is one small lamp, the one on the side you see, and not a red drone
  light(k, r, one) {
    if (r !== undefined) return super.light(k, r, one);
    const q = this.G.q.p,
      p = this.p,
      front = -Math.sin(this.yaw) * (q[0] - p[0]) - Math.cos(this.yaw) * (q[2] - p[2]) > 0;
    super.light(k, clamp(this.d / 16, 0.22, 1), front ? -1 : 1);
  }
  wash(dt) {
    const T = this.G.threats,
      d = this.d;
    if (!this.live) return (this.near0 = 99);
    if (d < 5 && this.s !== 'tail') {
      const k = (1 - d / 5) * dt * 14;
      this.G.q.w[0] += (Math.random() - 0.5) * k * 1.4;
      this.G.q.w[2] += (Math.random() - 0.5) * k * 2;
      if (this.near0 > 5) T.snd.whoosh(this.pan, 1), T.kick(this.pan > 0 ? -0.6 : 0.6, 1.5), (this.G.vidHit = Math.max(this.G.vidHit || 0, 0.22));
    }
    this.near0 = d;
  }
  update(dt) {
    super.update(dt);
    if (this.down || !this.alive) return;
    this.wash(dt);
    this.dim = Math.max(0, (this.dim || 0) - dt);
    // its lamp on the walls: when it is behind him, that is what he sees of it
    const l = this.G.fx.lights[0],
      p = this.p;
    if (l) l.position.set(p[0] + this.v[0] * 0.05, p[1] + 0.2, p[2] + this.v[2] * 0.05), l.color.set(0xff2410), (l.distance = 22), (l.intensity = (this.dim ? (Math.random() < 0.5 ? 0.1 : 1) : 1) * (this.lit ? (this.s === 'tail' ? 14 : 0) : 0));
    if (this.hits && (this.smoke -= dt) < 0) {
      this.smoke = 0.09 / this.hits;
      this.G.fx.emit(p[0], p[1] + 0.1, p[2], this.v[0] * 0.2, 0.5, this.v[2] * 0.2, 0.2, 0.5, 1.1, [0.1, 0.095, 0.09], [0.16, 0.155, 0.15], 0.5, { drag: 1 });
    }
  }
  // along a way that is given: at is where it is now
  slide(at, dt) {
    const v = [0, 1, 2].map((i) => (at[i] - this.p[i]) / dt),
      k = Math.min(1, dt / 0.12);
    for (let i = 0; i < 3; i++) {
      const o = this.v[i];
      this.v[i] += (v[i] - o) * k;
      this.a[i] += ((this.v[i] - o) / dt - this.a[i]) * k * 0.6;
      this.p[i] = at[i];
    }
  }
}

// 1: the same way as he, metres behind
class Tail extends Jar {
  constructor(S, o) {
    super(S, o);
    this.th = new Through(S.farm.holes);
    this.path = [];
    this.gap = num(S, NUM.gap);
    this.fly('come');
  }
  fly(s) {
    this.to(s);
    this.k0 = 0;
  }
  lurk() {
    // out in front, so that the first he sees of it is that it goes past him
    const q = this.G.q;
    this.p = this.p || [C[0] - 6, this.S.G.world.height(C[0], C[1]) + 7, C[1] - 6];
    this.v = [0, 0, 0];
    this.path = [];
    this.L = 0;
    this.gap = num(this.S, NUM.gap);
    this.out = null;
    this.w = 0;
    this.lit = true;
    this.to(q.dead ? 'wait' : 'come');
  }
  wait() {
    this.a = [0, 0, 0];
    if (this.live) this.fly('come');
  }
  // over the yard until the next one comes
  gone() {
    if (this.s !== 'gone') this.to('gone');
    this.want(this.t < 0.8 ? this.v : [C[0] - this.p[0], this.S.G.world.height(...C) + 9 - this.p[1], C[1] - this.p[2]], 14, 14);
  }
  come() {
    const q = this.G.q,
      r = this.r,
      at = [0, 1, 2].map((i) => r[i] + q.v[i] * Math.min(1.2, this.d / 32));
    at[1] += 1.5;
    this.note(q);
    if (this.t > 0.5 && dot(r, this.v) < 0) return this.fly('swing');
    this.want(at, 19, 30, 3);
    if (this.t > 5) this.fly('swing');
  }
  // round, and in behind
  swing(dt) {
    const q = this.G.q;
    this.note(q);
    const at = this.back(this.gap),
      w = sub3(at, this.p);
    this.want(w, clamp(q.speed + len3(w) * 1.1, 8, 27), 34, 4);
    if (this.t > 0.6 && len3(w) < 3) this.fly('tail'), (this.off = w.map((v) => -v));
    if (this.t > 5) this.fly('tail'), (this.off = w.map((v) => -v));
  }
  note(q) {
    const l = this.path[this.path.length - 1];
    if (!l || hyp(q.p[0] - l[0], q.p[1] - l[1], q.p[2] - l[2]) > 0.25) {
      this.L += l ? hyp(q.p[0] - l[0], q.p[1] - l[1], q.p[2] - l[2]) : 0;
      this.path.push([...q.p, this.L]);
      if (this.path.length > 400) this.path.shift();
    }
  }
  back(g) {
    const want = this.L - g,
      P = this.path;
    let i = P.length - 1;
    while (i > 0 && P[i][3] > want) i--;
    const a = P[i] || this.G.q.p,
      b = P[i + 1] || a,
      t = b === a ? 0 : clamp((want - a[3]) / (b[3] - a[3] || 1), 0, 1);
    return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t);
  }
  tail(dt) {
    const S = this.S,
      q = this.G.q,
      L0 = this.L;
    this.note(q);
    const r = this.th.step(q.p, dt);
    // slower than it, and it is on him. Faster, and it still comes, only slower
    this.gap -= dt * (num(S, NUM.gain) * clamp(1.9 - q.speed / 14, 0.45, 1.6));
    if (r) (this.out = { ...r, t: 0, at: this.L }), (this.gap += 1), S.note('through ' + r.o.name);
    const c = this.out;
    if (c) {
      c.t += dt;
      const h = hyp(...q.v) || 1,
        a = Math.acos(clamp((q.v[0] * c.d[0] + q.v[2] * c.d[2]) / h, -1, 1));
      if (!c.hit && c.t < num(S, NUM.soon) && a > num(S, NUM.turn) && q.speed > 6) (c.hit = true), (c.way = q.v[0] * -c.d[2] + q.v[2] * c.d[0] > 0 ? 'right' : 'left'), S.note('breaks ' + c.way);
      // it comes to the frame now
      if (this.L - this.gap > c.at - 0.6) {
        this.out = null;
        if (c.hit && this.last !== c.o.name) {
          this.last = c.o.name;
          learn(this.way, c.way, 0.7);
          this.crack(c.o.name);
          this.gap = Math.min(this.L - (this.path[0] || [0, 0, 0, 0])[3], this.gap + 8);
          this.o.knock && this.o.knock(this.hits);
        } else this.o.clean && this.o.clean(c.hit);
      }
    }
    if (this.off) this.off = this.off.map((v) => v * Math.max(0, 1 - dt * 3));
    this.goal = this.back(this.gap).map((v, i) => v + ((this.off && this.off[i]) || 0) + (i === 1 ? 0.12 * Math.sin(S.t * 5) : 0.1 * Math.sin(S.t * 3 + i)));
    return L0;
  }
  move(dt) {
    if (this.s === 'tail') return this.goal && this.slide(this.goal, dt);
    super.move(dt);
  }
  meet() {
    if (this.s === 'tail' && this.gap < 1.7) this.take();
  }
  // nothing it meets while it comes round stops it
  kill(how, what) {
    if (this.s === 'tail') return super.kill(how, what);
    this.p[1] += 0.3;
    this.v[1] = 4;
  }
}

// 2: what nightjar.js does, only that a miss costs it something
class Wait extends Jar {
  miss() {
    const c = this.sure || {};
    super.miss();
    if (!c.w || !this.alive) return;
    this.crack('what was behind you');
    this.o.fool(this.hits);
  }
  kill(how, what) {
    if (this.s === 'strike' && this.lost) return this.back0(), this.miss();
    if (how === 'ram') return this.back0(), this.crack('your nose'), this.G.q.dead || this.G.lose('crash'), this.o.fool(this.hits);
    this.back0(); // a wall it only grazed on the way round
  }
  back0() {
    for (let i = 0; i < 3; i++) this.p[i] -= this.v[i] * 0.04;
    this.v = [-this.v[0] * 0.3, 5, -this.v[2] * 0.3];
  }
}

// 3: round the yard, through what it knows
class Run extends Jar {
  constructor(S, o) {
    super(S, o);
    this.hits = 3;
    this.R = S.farm.way;
    this.u = this.u0 = this.R.near([C[0] + 36, S.G.world.height(C[0] + 36, C[1] + 44) + 2, C[1] + 44])[1];
    this.p = this.R.at(this.u);
    this.jx = this.jy = this.tx = this.ty = 0;
    this.jt = 0;
    this.far = 0;
    this.to('run');
  }
  lurk() {
    this.p = this.p || [0, 0, 0];
    this.lit = true;
    if (this.R) this.to('run');
  }
  gone(dt) {
    this.s = 'run';
    this.run(dt);
  }
  run(dt) {
    const S = this.S,
      q = this.G.q,
      f = this.R.free(this.u),
      d = this.live ? this.d : 40,
      // it does not dare to go faster through what is tight, and it is hurt
      v = (num(S, NUM.slow) + (num(S, NUM.run) - num(S, NUM.slow)) * f) * (d > 42 ? 0.72 : d < 8 ? 1.06 : 1) * (0.96 + 0.06 * Math.sin(S.t * 2.7));
    if (q.dead || !this.live) this.u += dt * v * 0.4;
    else this.u += dt * v;
    // out in the open it throws itself about when he is close. In there it cannot
    if ((this.jt -= dt) < 0) (this.jt = 0.7 + Math.random() * 0.5), (this.tx = d < 16 ? (Math.random() < 0.5 ? -1 : 1) * 1.7 : 0), (this.ty = d < 16 ? Math.random() * 1.3 : 0);
    this.jx += (this.tx * f - this.jx) * Math.min(1, dt * 4);
    this.jy += (this.ty * f - this.jy) * Math.min(1, dt * 4);
    const a = this.R.at(this.u),
      b = this.R.at(this.u + 0.8),
      l = hyp(b[0] - a[0], b[2] - a[2]) || 1;
    this.goal = [a[0] - ((b[2] - a[2]) / l) * this.jx, a[1] + this.jy, a[2] + ((b[0] - a[0]) / l) * this.jx];
    this.far = this.live && this.d > num(S, NUM.away) ? this.far + dt : 0;
  }
  move(dt) {
    if (this.goal) this.slide(this.goal, dt);
  }
  take() {
    this.kill('ram');
  }
  // The picture goes straight over to the collision, with no snow in between, so his drone is not lost the usual way
  kill(how) {
    const G = this.G;
    if (!this.alive) return;
    this.alive = false;
    this.how = how;
    this.S.note('nightjar down, ' + how);
    this.S.wait = this.S.mute = true;
    G.threats.snd.hunter(0, 1, 0);
    G.q.dead = true;
    G.q.armed = false;
    G.lost = { why: 'fail', t: 0, p: G.q.p.slice(), dir: [0, 0, 0], boom: false };
  }
  fall() {} // crash.js shows how it falls
  get lap() {
    return (this.u - this.u0) / this.R.len;
  }
  mark() {
    if (!this.alive || !this.live) return null;
    return this.d < 7 ? null : { x: this.p[0], y: this.p[1] + 0.7 + this.d * 0.02, z: this.p[2], label: 'Nightjar', kind: 'goal' };
  }
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  len3 = (a) => hyp(a[0], a[1], a[2]);

// ---- the parts ----
const begin = (S) => {
  const G = S.G;
  S.jar && S.jar.free();
  G.left = num(S, NUM.drones);
  S.tilt = 31;
  S.empty = true; // nothing on it that goes off: this is a fight between two frames
  S.snd.ambience({ birds: 0, wind: 0.22, muffle: 0.1 });
  S.launch = { x: C[0] + 36, z: C[1] + 62, yaw: 0, v: 12, h: 3.2 };
};
// the openings in front of him, the nearest two
const holes = (S) =>
  [0, 1].map((i) => () => {
    const q = S.G.q,
      f = q.rotate(0, 0, -1, []),
      l = S.farm.holes
        .map((o) => ({ o, d: hyp(o.x - q.p[0], o.z - q.p[2]), k: ((o.x - q.p[0]) * f[0] + (o.z - q.p[2]) * f[2]) / (hyp(o.x - q.p[0], o.z - q.p[2]) || 1) }))
        .filter((e) => e.k > 0.5 && e.d > 9 && e.d < 90)
        .sort((a, b) => a.d - b.d)[i];
    return l && { x: l.o.x, y: l.o.y + l.o.h * 0.5, z: l.o.z, label: 'Lead it in', kind: 'goal', side: i };
  });
// It happened behind him, so his picture stops and he sees it from outside: it has flown into what it did not see, burns, and only just stays up
function* seen(S, J) {
  const G = S.G,
    W = G.world,
    p = J.p.slice();
  S.wait = S.mute = true;
  if (!G.q.dead && !G.lost) G.lose('reset', null, 'taken');
  G.fx.blast(...p, 0.7, { metal: 1 });
  S.stage.fireball(...p, 0.8);
  let e = [p[0] + 6, p[1] + 1.5, p[2] + 6],
    b = -1;
  for (let i = 0; i < 12; i++)
    for (const r of [5, 8]) {
      const x = p[0] + Math.cos(i * 0.524) * r,
        z = p[2] + Math.sin(i * 0.524) * r,
        y = Math.max(p[1] + 1, W.height(x, z) + 1.3);
      if (W.collide([x, y, z], [0, 0, 0], 0.4) || !W.sees(x, y, z, ...p)) continue;
      const k = r + (W.sees(x, y, z, p[0], p[1] + 2.5, p[2]) ? 5 : 0);
      if (k > b) (b = k), (e = [x, y, z]);
    }
  const at = p.slice();
  yield S.shot({ len: 2.9, min: 1.3, fov: 0.7, shake: 0.15, from: e, to: () => (J.p.forEach((v, i) => (at[i] += (v - at[i]) * 0.05)), at) });
  S.mute = false;
}
const quiet = (S) => {
  S.wait = true;
  S.marks = [];
  S.goal('');
  S.hint('');
};

export const DUEL = {
  id: 'duel',
  name: 'behind you',
  cp: true,
  set(S) {
    S.sky.start(...S.def.sky.duel);
    S.jar = null;
  },
  *run(S) {
    const G = S.G,
      need = num(S, NUM.shake);
    begin(S);
    S.snd.music('tense');
    let done = false;
    const J = (S.jar = new Tail(S, {
      way: S.m.way,
      knock: (n) => {
        if (n >= need) done = true;
        else S.snd.music('rise');
      },
      clean: () => S.hint('It came through after you. <b>Turn hard the moment you are out</b>', 3),
      take: () => S.snd.music('tense'),
    }));
    S.mark(...holes(S));
    G.obj = [['Shake it off', () => `<b>${Math.min(need, J.hits)}</b> of ${need}`]];
    if (!S.tries) {
      S.say('fr2.hu.killer');
      S.go(
        (function* () {
          yield () => J.s === 'tail';
          S.say('fr2.hu.shake', { old: 5 });
        })(),
      );
    }
    yield () => done;
    quiet(S);
    G.obj = [];
    if (G.left < 1) G.left = 1;
    S.snd.music('hush');
    // it drops out of the chase, and the light goes out
    J.lit = false;
    J.s = 'swing';
    J.swing = () => J.want([-J.v[0], -1, -J.v[2]], 7, 14);
    yield* seen(S, J);
    S.wait = false;
    return 'waits';
  },
};
export const WAITS = {
  id: 'waits',
  name: 'where you always turn',
  cp: true,
  set(S) {
    S.sky.start(...S.def.sky.duel);
    S.jar = null;
  },
  *run(S) {
    const G = S.G,
      W = G.world,
      need = num(S, NUM.fool);
    begin(S);
    S.snd.music('hush');
    G.left = num(S, NUM.waiting);
    S.launch = { x: C[0] + 4, z: C[1] + 66, yaw: 0, v: 12, h: 7 };
    let done = false,
      told = 0;
    const J = (S.jar = new Wait(S, {
      way: S.m.way,
      at: (side) => {
        const x = C[0] + 4 + side * 40,
          z = C[1] + 9;
        return [x, W.height(x, z) + 3, z];
      },
      to: [C[0] + 4, W.height(C[0], C[1] + 40) + 8, C[1] + 44],
      fool: (n) => {
        if (n >= need) done = true;
        else S.snd.music('rise');
      },
      miss: () => {},
      take: (how) => {
        S.snd.music('hush');
        if (how === 'same' || how === 'straight') S.say(how === 'same' && word[expects(S.m.way)] ? word[expects(S.m.way)] : 'fr2.hu.same', { now: 1 });
      },
    }));
    J.lit = false;
    S.mark(() => J.mark());
    G.obj = [['Make it miss', () => `<b>${Math.min(need, J.hits)}</b> of ${need}`]];
    if (!S.tries) S.say(word[expects(S.m.way)] || 'fr2.hu.same', { old: 6 });
    S.go(
      (function* () {
        yield () => J.live && J.s === 'wait';
        yield [() => J.s !== 'wait', 6];
        if (J.s === 'wait' && J.live) S.say('fr2.hu.waits', { old: 3 });
      })(),
    );
    S.go(
      (function* () {
        yield () => J.s === 'hunt' && J.live && J.d < 60;
        S.snd.music('tense');
        if (!told) S.hint('When its motor screams, <b>turn, but not the way it expects</b>', 6);
        told = 1;
      })(),
    );
    yield () => done;
    quiet(S);
    G.obj = [];
    if (G.left < 1) G.left = 1;
    yield* seen(S, J);
    S.wait = false;
    return 'hunt';
  },
};
export const HUNT = {
  id: 'hunt',
  name: 'now you hunt it',
  cp: true,
  set(S) {
    S.sky.start(...S.def.sky.duel);
    S.jar = null;
  },
  *run(S) {
    const G = S.G;
    begin(S);
    G.left = num(S, NUM.last);
    S.snd.music('rise');
    const J = (S.jar = new Run(S, { way: S.m.way, won() {} }));
    // the next drone comes in behind it, on the way it took
    S.launch = () => {
      if (!S.sentOne) return (S.sentOne = 1), { x: C[0] + 36, z: C[1] + 66, yaw: 0, v: 13, h: 3.4 };
      const R = S.farm.way;
      let u = J.u - 36; // far enough that the first straight is no gift
      for (let i = 0; i < 30 && R.free(u) < 0.95; i++) u -= 1;
      const a = R.at(u),
        b = R.at(u + 2);
      return { x: a[0], z: a[2], yaw: Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])), v: 12, h: 3 };
    };
    S.sentOne = 0;
    S.mark(() => J.mark());
    G.obj = [['Ram it', () => (G.q.dead ? '' : Math.round(J.d || 0) + ' m')]];
    if (!S.tries) S.say('fr2.hu.hurt');
    while (J.alive) {
      yield 0;
      if (J.far > 4 || J.lap > NUM.laps) {
        const p = J.p.slice();
        return void S.fail('away', { at: p, cam: { on: [p[0] - 6, S.stage.h(p[0], p[2]) + 2, p[2] + 6], offset: [0, 1, 0], look: () => J.p, shake: 0.01, fov: 0.8 }, hit: 1 });
      }
    }
    quiet(S);
    G.obj = [];
    S.m.jar = J.how;
    S.snd.music('hush');
    const f = new Crash(S, J);
    S.film = S.view = f;
    document.querySelector('#hud').classList.add('cut');
    yield () => S.film !== f;
    J.free();
    S.jar = null;
    S.wait = false;
    return 'end';
  },
};
