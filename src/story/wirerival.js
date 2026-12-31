// The rival of The Long Wire. He flies a dark drone with a red light and a high whine, and he does not want you: he wants the fiber behind you.
// He waits high up and to the side, then he comes down on the fiber, a good way back from the drone. If he gets there it is cut. You can be faster: ram him.
// ONE RULE: whenever you fly into him, both blow up and it counts. Whatever he is doing, from any side, load armed or not, fiber whole or just cut.
// It is never your drone alone. If you only hang there he does not touch you, he keeps ROUND away.
// Fly close in front of him and he comes after you instead. Nobody has to know that: it only brings him nearer.
// The one who flies after you is the hunter of the game (airthreats.js). What he does alone is here. The numbers: NUM.hunt in wireplan.js.
import { NUM, at } from './wireplan.js';
import { clamp } from '../util.js';
const len = (a) => Math.hypot(...a),
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const LEAD = 3, // metres you have to fly with him behind you before it is your work that he hits a tree. He is quick to hit one
  RAM = 1.9, // metres between the middles of the two: closer than this they have touched. Generous, a pilot sees it as a hit
  NEAR = 2.6, // and this close to him when your drone breaks on something else: that was him too
  MOVE = 3, // m/s. Slower than that you did not fly into him, he flew into you
  ROUND = 2.3; // metres he keeps from somebody who only hangs there: he slides round him and goes for the fiber. Nobody wins by waiting to be hit
// the shortest way between two points while one of them goes from a to b, seen from the other
const least = (a, b) => {
  const d = sub(b, a),
    t = clamp(-(a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1), 0, 1);
  return len(a.map((c, i) => c + d[i] * t));
};
export class Nightjar {
  // need: how many of them there are
  constructor(S, need = 1) {
    this.S = S;
    this.need = need;
    this.fast = 0; // seconds you still count as flying
    this.rel = null; // where you were, seen from him, in the step before
    this.mode = ''; // wait: round and round up there. dive: down to the fiber. you: after you. '' he is not here
    this.t = 0;
    this.down = 0;
    this.a = Math.random() * 6;
    this.cuts = this.led = 0;
    this.won = false;
    this.n = 0;
    this.sent = -1;
    this.prop = S.stage.prop({ x: 0, y: -99, z: 0, r: 4.4, need: 0.3, name: 'Red drone', hit: () => this.A.h && ((this.won = true), this.A.bust()) });
  }
  get A() {
    return this.S.G.threats.air;
  }
  get h() {
    return this.mode ? this.A.h : null;
  }
  get dive() {
    return this.mode === 'dive';
  }
  // metres he has left to the fiber
  get left() {
    return this.to ? len(sub(this.to, this.p)) : 99;
  }
  send() {
    const W = this.S.G.world,
      f = this.S.G.q.p,
      H = NUM.hunt,
      x = f[0] + Math.sin(this.a) * H.wide * 1.5,
      z = f[2] + Math.cos(this.a) * H.wide * 1.5;
    this.p = [x, W.height(x, z) + H.high + 10, z];
    this.v = [0, 0, 0];
    this.n++;
    this.t = at(this.S, H.first);
    this.up('wait');
  }
  up(mode) {
    this.mode = mode;
    if (!this.A.h) this.A.rise(this.p[0], this.p[2]);
    Object.assign(this.A.h, { p: this.p.slice(), v: this.v.slice(), s: 'chase', t: 0, tries: 0, min: 1e9, led: mode === 'you' ? null : (h, dt) => this.fly(h, dt), met: () => this.ram() });
  }
  // The two have touched: a big blast, both are gone, and it counts
  ram() {
    const S = this.S,
      G = S.G,
      p = this.A.h.p.slice();
    this.p = p;
    this.prop.live = true;
    [this.prop.x, this.prop.y, this.prop.z] = p;
    G.loadLive = true; // it goes off whatever the fuse says
    G.lose('crash');
    if (this.A.h) this.A.bust();
    if (this.mode) this.over();
  }
  // one of his is gone
  over() {
    this.mode = '';
    this.rel = null;
    this.down++;
    this.won = false;
    this.prop.live = false;
    this.S.note('nightjar down');
    this.S.stage.fireball(...this.p, 0.9);
    this.S.G.fx.blast(...this.p, 1.1);
    // the picture says so, also when a tree was in it
    const G = this.S.G,
      V = G.ops.tv.V;
    if (V && G.lost && V.L === G.lost) (V.title = 'RED DRONE HIT'), (V.sub = this.down + ' OF ' + this.need);
  }
  update(dt) {
    const S = this.S,
      G = S.G,
      q = G.q,
      A = this.A;
    this.prop.y = -99;
    if (!this.mode || S.failed) return this.whine(0);
    if (A.h) {
      const r = sub(q.p, A.h.p),
        was = this.rel;
      if (!q.dead) this.fast = len(q.v) > MOVE ? 0.4 : this.fast - dt;
      if (!q.dead && this.fast <= 0) {
        const l = len(r) || 1;
        if (l < ROUND) for (let i = 0; i < 3; i++) A.h.p[i] = q.p[i] - (l < 0.01 ? (i === 1 ? -1 : 0) : r[i] / l) * ROUND;
        this.rel = null;
        if (this.mode === 'you') (this.t = 2.5), this.up('wait');
      } else {
      this.rel = q.dead ? null : r;
      if (q.dead ? was && len(was) < NEAR : least(was || r, r) < RAM) return this.ram();
      }
    }
    if (!A.h) {
      // a new drone of yours clears the air. He was only waiting
      if (this.sent !== G.sent) {
        this.sent = G.sent;
        this.p[1] = Math.max(this.p[1], G.world.height(this.p[0], this.p[2]) + NUM.hunt.high);
        this.t = at(S, NUM.hunt.first);
        return this.up('wait');
      }
      // Somebody has to have done it: hit him or flown into him (the hunter of the game sees to that), or led him some way before he flew into something. Else he is only gone for a moment
      if (this.won || (len(sub(q.p, this.p)) < 3 && len(q.v) > MOVE) || (this.mode === 'you' && this.led > LEAD)) return this.over();
      this.t = at(S, NUM.hunt.gap);
      this.p[1] = G.world.height(this.p[0], this.p[2]) + NUM.hunt.high;
      this.v = [0, 0, 0];
      return this.up('wait');
    }
    this.sent = G.sent;
    const h = A.h;
    this.p = h.p.slice();
    this.v = h.v.slice();
    this.prop.live = true;
    [this.prop.x, this.prop.y, this.prop.z] = h.p;
    // the red light, and what he sounds like
    const r = sub(q.p, h.p),
      d = len(r);
    S.sky.glow.add(h.p[0], h.p[1] + 0.1, h.p[2], 0.5, [7, 0.5, 0.25], 0.7);
    S.sky.glow.add(h.p[0], h.p[1] + 0.1, h.p[2], 2.6, [1.1, 0.06, 0.03], 0.7);
    this.whine(clamp(1.1 - d / 90, 0, 1), 1 + len(h.v) / 40 + (this.dive ? 0.25 : 0), G.threats.pan(...h.p));
    if (this.mode === 'you') {
      this.you += dt;
      if (!q.dead) this.led += len(q.v) * dt;
      if (h.s !== 'home' && this.you < at(S, NUM.hunt.keep)) return;
      this.t = 2.5;
      return this.up('wait');
    }
    if (q.dead || G.fibre.gone >= 0 || G.flown < 1) return;
    // in front of his camera, and close
    if (this.dive && this.fast > 0 && d < at(S, NUM.hunt.take) && (r[0] * h.v[0] + r[1] * h.v[1] + r[2] * h.v[2]) / (d * (len(h.v) || 1)) > 0.5) {
      this.you = this.led = 0;
      this.up('you');
      S.note('it took you');
    }
  }
  fly(h, dt) {
    const S = this.S,
      G = S.G,
      W = G.world,
      H = NUM.hunt,
      on = !G.q.dead && G.fibre.on && G.fibre.gone < 0,
      c = on ? G.fibre.along(H.from) : G.q.p;
    let to, sp;
    if (this.mode === 'wait') {
      this.a += dt * 0.28;
      const x = c[0] + Math.sin(this.a) * H.wide,
        z = c[2] + Math.cos(this.a) * H.wide;
      to = [x, W.height(x, z) + H.high, z];
      sp = 13;
      // not before there is something to cut, and he can see it
      if (on && G.link.run > 10 && (this.t -= dt) < 0) {
        // he comes when you look the other way
        const f = G.q.rotate(0, 0, -1, []),
          e = sub(h.p, G.q.p);
        if (this.t > -H.back && (f[0] * e[0] + f[2] * e[2]) / (Math.hypot(e[0], e[2]) || 1) > 0.2) return this.go(h, to, sp, dt);
        if (W.sees(...h.p, c[0], c[1] + 0.4, c[2])) {
          this.mode = 'dive';
          this.dived = 0;
          this.told && this.told();
        } else this.t = 0.4;
      }
    } else {
      if (!on) return void ((this.mode = 'wait'), (this.t = at(S, H.gap)));
      this.dived += dt;
      this.to = c;
      to = c;
      sp = at(S, H.speed);
    }
    this.go(h, to, sp, dt);
    if (this.mode !== 'dive') return;
    // a tree or a wall in his way: he pulls up and tries again. He never does your work for you, unless he is after you
    if (W.collide(h.p, [0, 0, 0], 0.25) || (W.tree(h.p, 0.25) || {}).trunk) {
      h.p = this.p.slice();
      h.v = [-h.v[0] * 0.3, 7, -h.v[2] * 0.3];
      this.mode = 'wait';
      this.t = at(S, H.gap) * 0.4;
      return;
    }
    if (len(sub(c, h.p)) < 0.9) {
      this.cuts++;
      this.mode = 'wait';
      this.t = at(S, H.gap);
      G.fibre.cut();
      this.cut && this.cut();
    }
  }
  go(h, to, sp, dt) {
    const r = sub(to, h.p),
      l = len(r) || 1,
      a = r.map((v, i) => ((v / l) * Math.min(sp, l * 2 + 3) - h.v[i]) * 3),
      k = Math.min(1, at(this.S, NUM.hunt.turn) / (len(a) || 1));
    for (let i = 0; i < 3; i++) (h.v[i] += a[i] * k * dt), (h.p[i] += h.v[i] * dt);
  }
  // thin and high, over the motors of the hunter
  whine(k, f = 1, pan = 0) {
    const s = this.S.G.snd;
    if (!s.on || (!this.o && !k)) return;
    const X = s.x,
      t = X.currentTime;
    if (!this.o) {
      const g = X.createGain(),
        p = X.createStereoPanner(),
        w = X.createBiquadFilter(),
        o = [1, 1.007].map((m) => {
          const a = X.createOscillator();
          a.type = 'sawtooth';
          a.connect(w);
          a.start();
          return { a, m };
        });
      w.type = 'bandpass';
      w.Q.value = 5;
      g.gain.value = 0;
      w.connect(g).connect(p).connect(s.m);
      this.o = { g, p, w, o };
    }
    const n = this.o;
    n.g.gain.setTargetAtTime(0.1 * k * k, t, 0.06);
    n.p.pan.setTargetAtTime(clamp(pan, -1, 1), t, 0.05);
    n.w.frequency.setTargetAtTime(2300 * f, t, 0.05);
    for (const { a, m } of n.o) a.frequency.setTargetAtTime(1150 * f * m, t, 0.04);
  }
  stop() {
    if (this.mode && this.A.h) this.A.end();
    this.mode = '';
    this.prop.live = false;
    if (!this.o) return;
    for (const { a } of this.o.o) a.stop();
    this.o.g.disconnect();
    this.o = null;
  }
}
