// The Night Drive, the broken village: walls across the street with an opening on each side of it, the two drones that hunt here (Pack), and
// Nightjar, who does not hunt. It sits in one of the two openings, the one he usually takes. What it knows about him is in nightjar.js.
import { rng, Geo, clamp } from '../util.js';
import { rr } from './stage.js';
import { expects, learn } from './nightjar.js';
import { hurt, ping } from './pursuit.js';
import { model, red, tumble } from './nightfoes.js';
// metres along the road. deep: a barn that burns, not only a wall
export const CROSS = [[1052], [1122, 9], [1192], [1330], [1396, 9]];
const L0 = 9.5, // the middle of the openings, to the left and to the right of the road
  W0 = 3.9,
  TOP = 3.7,
  R0 = 3.3; // half the way the truck goes through
const len = (a) => Math.hypot(...a);
export function village(S) {
  const s = S.stage,
    R = rng(4411),
    r = (a, b) => a + R() * (b - a),
    F = S.fires;
  S.cross = CROSS.map(([u, deep = 0.7]) => {
    const [x, z, yaw] = S.way.at(u),
      C = Math.cos(yaw),
      N = Math.sin(yaw),
      at = (l, f = 0) => [x + C * l + N * f, z - N * l + C * f],
      h = (l) => s.h(...at(l)),
      g = new Geo(),
      col = ['#6f6257', '#7b7266', '#665a52'][(u | 0) % 3];
    // b: a piece from l0 to l1, y0 to y1 above the ground there
    const b = (l0, l1, y0, y1, d = 0.7, f = 0, c = col, solid = true) => {
      const m = (l0 + l1) / 2,
        [X, Z] = at(m, f),
        y = h(m);
      g.at(X, y, Z, yaw).box(0, (y0 + y1) / 2, 0, l1 - l0, y1 - y0, d, c);
      if (solid) s.solid(X, y + y0, Z, l1 - l0, y1 - y0, d, yaw);
    };
    for (const q of [-1, 1]) {
      const p = (a, c, ...o) => (q > 0 ? b(a, c, ...o) : b(-c, -a, ...o)),
        i = L0 - W0 / 2,
        o = L0 + W0 / 2;
      p(R0, i, -1, r(6, 8));
      p(o, o + 5, -1, r(5.5, 7.5));
      p(o + 5, o + 10, -1, r(3.5, 6));
      p(o + 10, o + 14, -1, r(1.5, 3.5));
      p(i, o, TOP, r(5.5, 7)); // over the opening
      p(i, o, -1, 0.25);
      // a paler edge round it, so that it can be seen from the road
      for (const e of [-0.42, 0.42]) {
        p(i - 0.3, i, 0, TOP + 0.3, 0.2, e, '#c8bda6', false);
        p(o, o + 0.3, 0, TOP + 0.3, 0.2, e, '#c8bda6', false);
        p(i, o, TOP, TOP + 0.3, 0.2, e, '#c8bda6', false);
      }
      // dark windows higher up, and what has come down
      for (let n = 0; n < 3; n++) {
        const w = o + 1 + n * 2.6;
        p(w, w + 1, 1.4, 2.8, 0.76, 0, '#0e0d0d', false);
      }
      for (let n = 0; n < 7; n++) p(o + r(1, 12), o + r(12.4, 13.6), -0.3, r(0.1, 0.6), r(0.6, 2), r(1, 3), '#544b43', false);
      if (deep > 1) {
        // the barn: two sides, a roof with a hole in it, and beams
        for (const e of [i - 0.2, o + 0.2]) p(e - 0.2, e + 0.2, -1, TOP + 0.6, deep, deep / 2, '#4a3a2c');
        p(i - 0.4, o + 0.4, TOP + 0.3, TOP + 0.7, deep * 0.4, deep * 0.2, '#3a2d22');
        for (let n = 1; n < 4; n++) p(i, o, TOP, TOP + 0.25, 0.25, (deep * n) / 3.4, '#2a201a');
        p(i - 0.3, o + 0.3, TOP, TOP + 0.35, 0.3, deep, '#8a6a44');
        for (const e of [i, o]) p(e - 0.25, e + 0.25, 0, TOP, 0.3, deep, '#8a6a44', false);
      }
      // it burns behind the wall, so that the openings are light and the wall is dark
      const [fx, fz] = at(q * (o + 2.4), deep + 2.5);
      F.push([fx, s.h(fx, fz), fz, deep > 1 ? 1.5 : 1]);
      if (deep > 1) {
        const [gx, gz] = at(q * (i - 1.1), deep * 0.6);
        F.push([gx, s.h(gx, gz) + 1.5, gz, 1.1]);
      }
    }
    // the beam over the street. The truck goes under it
    b(-R0, R0, 4.6, 6.2);
    s.mesh(g, null);
    return {
      s: u,
      deep,
      at,
      gap: (q) => {
        const [X, Z] = at(q * L0);
        return [X, h(q * L0) + 1.9, Z];
      },
      inn: (p) => [(p[0] - x) * C - (p[2] - z) * N, (p[0] - x) * N + (p[2] - z) * C],
      y: h,
      yaw,
    };
  });
  // houses further out, without a roof
  const g = new Geo();
  for (const u of [1024, 1086, 1156, 1228, 1300, 1364, 1428])
    for (const q of [-1, 1]) {
      const [x, z, yaw] = S.way.at(u, q * r(30, 38)),
        w = r(7, 11),
        d = r(6, 9),
        y = s.h(x, z);
      g.at(x, y, z, yaw + r(-0.2, 0.2));
      for (const e of [-1, 1]) {
        const a = r(3, 6),
          c = r(2, 5);
        g.box((e * w) / 2, a / 2 - 0.4, 0, 0.5, a + 0.8, d, '#5f554c').box(0, c / 2 - 0.4, (e * d) / 2, w, c + 0.8, 0.5, '#6a5f55');
      }
      s.solid(x, y, z, w, 4, d, yaw);
    }
  s.mesh(g, null);
}
// ---- the two who hunt, and the one who waits ----
export class Pack {
  constructor(S, o) {
    this.S = S;
    this.o = o; // close: seconds until it has him. every, hit: how often and how hard the other one goes for the truck
    this.way = S.m.way;
    this.l = [0, 1].map((i) => ({ m: model(S), a: i * 3.1, p: [S.pick.x, S.pick.y + 20, S.pick.z], v: [0, 0, 0], up: true, D: 26 }));
    this.jar = { m: model(S, 1.12), p: [0, -50, 0], c: null, side: 0 };
    this.t = o.every * 0.6;
    this.f = {};
    this.wins = 0;
  }
  get up() {
    return this.l.filter((d) => d.up);
  }
  // the side it believes in. 1 is left
  get side() {
    const e = expects(this.way);
    return e === 'right' || (e !== 'left' && this.way.right > this.way.left) ? -1 : 1;
  }
  // the next wall in front of him
  next() {
    const q = this.S.G.q.p;
    let b = null;
    for (const c of this.S.cross) {
      const [l, f] = c.inn(q);
      if (f < -0.5 && f > -95 && Math.abs(l) < 60 && (!b || f > b.f)) b = { c, l, f };
    }
    return b;
  }
  update(dt) {
    const S = this.S,
      G = S.G,
      q = G.q,
      p = S.pick,
      live = !q.dead && !S.failed && !G.ops.launch.ride && G.flown > 0.4,
      n = live ? this.next() : null;
    this.sees = n;
    if (live) this.pass();
    // Nightjar
    const J = this.jar;
    if (this.end) this.leave(dt);
    else {
      if (n && this.up.length) {
        if (J.c !== n.c || (J.side !== this.side && n.f < -30)) (J.c = n.c), (J.side = this.side), S.note('nightjar waits ' + (J.side > 0 ? 'left' : 'right'));
        J.p = J.c.gap(J.side);
        J.p[1] += 0.15 * Math.sin(S.t * 2);
        const d = len(J.p.map((v, i) => v - q.p[i]));
        G.threats.snd.hunter(clamp(1 - d / 85, 0, 1), 1.35, G.threats.pan(...J.p));
        if (d < 34) red(S, ...J.p, 0.35 * (Math.sin(S.t * 13) > 0.2 ? 1 : 0.3));
        if (d < this.o.arm && n.f < 1) this.take(J.p, 'nightjar');
      } else if (J.c && !live) J.c = null;
      J.m.position.set(...(J.c ? J.p : [0, -50, 0]));
      if (J.c) J.m.rotation.set(0, J.c.yaw, 0);
    }
    // the two others
    const h = this.up.find((d) => !d.wall);
    for (const d of this.l) {
      if (!d.up) continue;
      const o = d.p.slice();
      let to,
        k = 3;
      if (d.wall) {
        // it goes where the other one told it to, and there is only a wall between
        d.w += dt;
        const c = d.wall,
          [X, Z] = c.at(d.ws * (R0 + 2.1), -0.2);
        to = [X, c.y(d.ws * 5) + 2.4, Z];
        const e = to.map((v, i) => v - d.p[i]),
          n1 = len(e) || 1,
          sp = 27;
        for (let i = 0; i < 3; i++) d.p[i] += (e[i] / n1) * Math.min(n1, sp * dt);
        if (n1 < 0.8 || d.w > 2.5) {
          d.up = false;
          this.wins++;
          // it carries a charge, and that goes off against the wall
          G.fx.blast(...d.p, 1.3, { metal: 1 });
          S.stage.fireball(...d.p, 1.2);
          G.threats.fx.sparks(...d.p, 24);
          const l = Math.hypot(q.p[0] - d.p[0], q.p[2] - d.p[2]) || 1;
          this.fell = d.p.slice();
          this.fellBy = [(q.p[0] - d.p[0]) / l, (q.p[2] - d.p[2]) / l];
          tumble(S, d.m, d.p.slice(), [rr(-2, 2), 2, rr(-2, 2)]);
          S.note('hit the wall');
          this.hitwall && this.hitwall(this.wins);
          continue;
        }
      } else if (d === h && live && G.flown > 1) {
        const v = q.speed > 4 ? q.v.map((c) => c / q.speed) : q.rotate(0, 0, -1, []);
        d.D -= (26 / this.o.close) * dt;
        to = q.p.map((c, i) => c - v[i] * Math.max(0, d.D) + q.v[i] * 0.12);
        to[1] = Math.max(q.p[1] + d.D * 0.12, S.stage.h(to[0], to[2]) + 1.4);
        k = 5;
        if (!n || n.f < -60) G.threats.snd.hunter(clamp(1.05 - d.D / 30, 0, 1), 1.9 + (1 - d.D / 26) * 0.5, G.threats.pan(...d.p));
        if (d.D < 0.6) {
          this.take(d.p, 'hunter');
          d.D = 26;
        }
      } else {
        if (d === h) d.D = 26;
        d.a += dt * 0.8;
        to = [p.x + Math.cos(d.a) * 12, p.y + 15, p.z + Math.sin(d.a) * 12];
        if (d.dive) {
          d.dive += dt;
          to = S.bed.at(0, 3.4, 0.4);
          k = 2 + d.dive * 4;
          if (d.dive > 1.3) {
            d.dive = 0;
            const [x, , z] = S.bed.at(rr(-2.6, 2.6), 0, rr(-4, 1));
            G.fx.blast(x, S.stage.h(x, z) + 0.4, z, 0.5);
            S.jolt = 2.2;
            S.note('charge at the truck');
            ping(S, 9);
            hurt(S, this.o.hit, { v: { alive: false }, why: 'village' });
          }
        }
      }
      if (!d.wall) for (let i = 0; i < 3; i++) d.p[i] += (to[i] - d.p[i]) * Math.min(1, dt * k) + (d === h && live ? q.v[i] * dt * 0.7 : i !== 1 ? (i ? Math.cos(p.yaw) : Math.sin(p.yaw)) * S.pd.sp * dt * 0.75 : 0);
      d.v = d.p.map((c, i) => (c - o[i]) / Math.max(dt, 1e-3));
      d.m.position.set(...d.p);
      d.m.rotation.set(-0.35, Math.atan2(-d.v[0], -d.v[2]), 0, 'YXZ');
      red(S, ...d.p, 0.9);
    }
    if (this.up.length && !S.failed && (this.t -= dt) < 0) {
      this.t = this.o.every;
      const d = this.up.find((d) => !d.wall && (d !== h || !live || this.up.length < 2));
      if (d) d.dive = 1e-6;
    }
  }
  // Has he come through a wall since the last step? On which side of the street?
  pass() {
    const S = this.S,
      q = S.G.q;
    if (this.sent !== S.G.sent) (this.sent = S.G.sent), (this.f = {});
    for (const c of S.cross) {
      const [l, f] = c.inn(q.p),
        was = this.f[c.s];
      this.f[c.s] = f;
      if (was === undefined || was >= 1 || f < 1 || Math.abs(l) > 30) continue;
      const side = Math.abs(Math.abs(l) - L0) < W0 / 2 + 0.3 && q.p[1] - c.y(l) < TOP + 0.3 ? Math.sign(l) : 0;
      S.note(side ? 'through on the ' + (side > 0 ? 'left' : 'right') : 'past the wall');
      const d = this.up.find((d) => !d.wall);
      if (!side) {
        this.over && this.over();
        continue;
      }
      if (side === this.jar.side && this.jar.c === c) continue; // it has him already
      learn(this.way, side > 0 ? 'left' : 'right');
      if (d) (d.wall = c), (d.ws = -side), (d.w = 0);
    }
  }
  take(p, by) {
    const S = this.S,
      G = S.G;
    if (by === 'nightjar') learn(this.way, this.jar.side > 0 ? 'left' : 'right');
    S.note(by + ' took you');
    G.snd.burst(0, 1, 4200, 0.12, 0.9);
    G.fx.emit(...p, 0, 1, 0, 0.1, 0.5, 0.2, [6, 5, 3], [3, 1, 0.4], 1, { add: 1, fade: 0, wind: 0 });
    G.loadLive = false; // it came from the side, and the wires are in front
    G.lose('shot', null, by === 'nightjar' ? by : 'hunter');
    this.took && this.took(by);
  }
  // It puts its lamp on in front of the truck, looks, and goes. The other time is later
  leave(dt) {
    const S = this.S,
      J = this.jar,
      t = (this.end += dt),
      f = S.bed.at(0, 4.2, 17),
      to = t < 3.4 ? f : [f[0], f[1] + (t - 3.4) ** 2 * 9, f[2]];
    if (!J.out) (J.out = true), (J.p = [f[0], f[1] + 9, f[2]]);
    for (let i = 0; i < 3; i++) J.p[i] += (to[i] - J.p[i]) * Math.min(1, dt * 4);
    J.m.position.set(...J.p);
    J.m.rotation.set(0, S.pick.yaw, 0);
    red(S, ...J.p, 1.3);
    S.G.threats.snd.hunter(clamp(0.8 - Math.max(0, t - 3.4) * 0.3, 0, 1), 1.5, S.G.threats.pan(...J.p));
    if (t > 7) (J.m.visible = false), S.G.threats.snd.hunter(0, 1, 0), (this.end = 0), (this.gone = true), (J.c = null);
  }
}
