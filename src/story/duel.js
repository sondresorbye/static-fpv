// The Last Bus, part 4: Gate Road. They send armed drones at the bus, one after another. One that gets through is half the bus.
// It goes for the bus until you fly close in front of it: then it wants you. It is fast and turns badly, so a corner takes it. Or give a
// drone for it. New ones come as long as he is on this road, so the pilot who leads well meets fewer of them.
import { CX, CZ, NODES, STREETS } from './townmap.js';
import { aboard, chatter, goal, level, world } from './busride.js';
const len = (a) => Math.hypot(...a);
export class Fpv {
  constructor(S) {
    this.S = S;
    this.n = 0; // sent
    this.down = 0; // gone without hitting anybody
    this.t = level(S, 6, 3.5, 2.5);
    this.mode = ''; // bus: it flies at him. you: threats.js flies it after you
    this.on = true;
    // the blast of your drone takes it
    this.prop = S.stage.prop({ x: 0, y: -99, z: 0, r: 4.2, need: 0.3, name: 'Hunter drone', hit: () => this.A.h && this.A.bust() });
  }
  get A() {
    return this.S.G.threats.air;
  }
  get h() {
    return this.mode ? this.A.h : null;
  }
  // metres along his road where it comes down on him from
  ahead(m) {
    const R = this.S.bus.f.rig,
      p = R.tr.p,
      k = Math.round((R.s + m) / 0.25);
    if (k < p.length) return p[k];
    const e = STREETS.south.pts,
      a = R.pose();
    return R.route.some(([s]) => s === STREETS.south) ? e[e.length - 1] : [a.f[0] + Math.sin(a.yaw) * m, a.f[1] + Math.cos(a.yaw) * m];
  }
  send() {
    const W = this.S.G.world,
      B = this.S.bus.v,
      g = NODES.gate,
      a = Math.atan2(CX + g[0] - B.x, CZ + g[1] - B.z) + (this.n % 2 ? 0.5 : -0.35),
      x = B.x + Math.sin(a) * 105,
      z = B.z + Math.cos(a) * 105;
    this.p = [x, W.height(x, z) + 24, z];
    this.v = [-Math.sin(a) * 12, 0, -Math.cos(a) * 12];
    this.n++;
    this.cool = 0;
    this.up('bus');
    this.S.say(this.n > 1 ? 'lb.fpv2' : 'lb.fpv1', { now: this.n < 2, old: 4 });
  }
  up(mode) {
    this.mode = mode;
    if (!this.A.h) this.A.rise(this.p[0], this.p[2]);
    Object.assign(this.A.h, { p: this.p.slice(), v: this.v.slice(), s: 'chase', t: 0, tries: 0, min: 1e9, led: mode === 'bus' ? (h, dt) => this.fly(h, dt) : null });
  }
  over() {
    this.mode = '';
    this.down++;
    this.t = level(this.S, 7, 5, 3.5);
    this.S.note('hunter down');
  }
  update(dt) {
    const S = this.S,
      G = S.G,
      q = G.q,
      A = this.A;
    this.prop.y = -99;
    if (S.failed) return;
    if (!this.mode) {
      if (this.on && (this.t -= dt) < 0) this.send();
      return;
    }
    if (!A.h) {
      // a new drone of yours clears the air of what hunted the last one. This one was after the bus, so it is still there
      if (this.mode === 'bus' && !this.spent && !q.dead && G.flown < 1) return this.up('bus');
      this.spent = false;
      return this.over();
    }
    const h = A.h;
    this.p = h.p.slice();
    this.v = h.v.slice();
    this.prop.live = true;
    [this.prop.x, this.prop.y, this.prop.z] = h.p;
    this.cool -= dt;
    if (this.mode === 'you') {
      this.you += dt;
      if (h.s !== 'home' && this.you < level(S, 14, 11, 9)) return;
      this.cool = 2.5; // it has lost you, and remembers what it was sent for
      return this.up('bus');
    }
    if (q.dead || this.cool > 0 || G.flown < 1) return;
    const r = [0, 1, 2].map((i) => q.p[i] - h.p[i]),
      d = len(r);
    if (d < 1.5) return A.bust(), (this.spent = true), G.lose('crash');
    // close, and where its camera looks
    if (d < level(S, 12, 8.5, 7) && (r[0] * h.v[0] + r[1] * h.v[1] + r[2] * h.v[2]) / (d * (len(h.v) || 1)) > 0.45) {
      this.you = 0;
      this.up('you');
      S.note('it took you');
      if (!S.told.bait) (S.told.bait = 1), S.say('lb.bait', { now: 1 });
    }
  }
  // over the roofs to a place in front of him, then down along the street
  fly(h, dt) {
    const S = this.S,
      W = S.G.world,
      B = S.bus,
      c = B.at(0, 1.8, 1),
      f = Math.hypot(c[0] - h.p[0], c[2] - h.p[2]);
    let to = c;
    if (!h.dive) {
      const a = this.ahead(h.near ? 0 : 27),
        x = CX + a[0],
        z = CZ + a[1],
        d = Math.hypot(x - h.p[0], z - h.p[2]);
      to = [x, W.height(x, z) + 15, z];
      if (d < 8 || f < 24) h.near = true;
      // not before it has him in sight all the way: it does not fly into a roof by itself
      if (h.near && W.sees(...h.p, ...B.at(0, 2.2, -2)) && W.sees(...h.p, ...B.at(0, 2.2, 4))) h.dive = true;
    }
    const r = to.map((v, i) => v - h.p[i]),
      l = len(r) || 1,
      sp = h.dive ? level(S, 15, 21, 24) : level(S, 13, 17, 20),
      a = r.map((v, i) => ((v / l) * sp - h.v[i]) * 3),
      k = Math.min(1, level(S, 20, 26, 32) / (len(a) || 1));
    for (let i = 0; i < 3; i++) (h.v[i] += a[i] * k * dt), (h.p[i] += h.v[i] * dt);
    if (h.dive && W.collide(h.p, [0, 0, 0], 0.2)) {
      this.spent = true;
      return this.A.bust();
    }
    if (len(c.map((v, i) => v - h.p[i])) > 3.4) return;
    this.spent = true;
    const p = h.p.slice();
    this.A.bust();
    S.G.fx.blast(...p, 1.1, { metal: 1 });
    B.hurt(level(S, 0.34, 0.5, 0.6), 'fpv');
    if (B.life > 0) S.say('lb.fpvhit', { now: 1 });
  }
  stop() {
    this.on = false;
    if (this.mode && this.A.h) (this.spent = true), this.A.end();
    this.mode = '';
  }
}
export const DUEL = {
  id: 'hunter',
  name: 'Gate Road',
  cp: true,
  drones: 5,
  *run(S) {
    const B = S.bus,
      r = B.f.rig,
      G = S.G;
    S.m.bus = B.save();
    B.f.hold = false;
    S.shells && (S.shells.on = false);
    S.snd.music('rise');
    S.fpv = new Fpv(S);
    const left = () => {
      const i = r.route.findIndex(([s]) => s === STREETS.south);
      return Math.max(0, Math.round((i < 0 ? 112 : 112 - (r.s - (i ? r.tr.end[i - 1] : 0))) / 5) * 5);
    };
    goal(S, 'Lead the bus to the gate', ['Enemy drone', () => (S.fpv.h ? (S.fpv.mode === 'you' ? 'after you' : `${Math.round(Math.hypot(S.fpv.p[0] - B.v.x, S.fpv.p[2] - B.v.z))} m from the bus`) : 'none in the air')], ['To the last corner', () => `${left()} m`], ['Wounded on board', () => aboard(S)]);
    S.mark(
      () => S.fpv.h && { x: S.fpv.p[0], y: S.fpv.p[1], z: S.fpv.p[2], label: 'Enemy drone', kind: 'threat' },
      () => ({ u: B.v, label: 'Bus', own: true, up: 3.6, side: true }),
      () => ({ ...world(STREETS.south.pts.at(-3)), y: G.world.height(CX - 68, CZ + 98) + 3, label: 'Last corner', side: true }),
    );
    if (!S.threads.some((t) => t.keep)) S.go(chatter(S), true);
    S.say('lb.road', { old: 5 });
    yield () => left() < 6;
    S.fpv.stop();
    S.note('at the last corner');
    B.f.hold = true;
    S.m.bus = B.save();
    yield 0.8;
  },
};
