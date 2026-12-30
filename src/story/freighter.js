// The freighter: 124 m, a beam of 19. In its own frame z is ahead, x is to port and y 0 is the water it was drawn for.
// It rolls to a beat (ROLL) that can be learnt. Its walls never move in its own frame: whoever wants to know whether something touches the
// ship is taken into that frame first (`local`), so it is exact however far over she lies, and nothing has to be moved in any list.
import * as T from 'three';
import { Geo, matte, rng, clamp } from '../util.js';
import { boxHit } from '../world.js';
import { rr } from './stage.js';
import { LEVEL } from './sea.js';
export const ROLL = { deg: 9, sec: 8.6 }; // to each side, and there and back
export const DECK = 6.2,
  HALF = 9.4;
const RED = '#6e2f27',
  HULL = '#26302f',
  RUST = '#6b4230',
  DECKC = '#4c4238',
  WHITE = '#b9bab0',
  BUFF = '#a08a5e',
  DARK = '#1c2021',
  BOX = ['#7d3b2c', '#2f5668', '#3f6048', '#8a7a4a', '#5a5f63', '#94552f', '#38465e', '#6e6a5e'];
// half the width of the deck and of the waterline, from the stern to the stem
const ST = [
  [-62, 7.6, 6.2],
  [-56, 9, 8.2],
  [-46, HALF, 9.3],
  [28, HALF, 9.4],
  [40, 9, 7.6],
  [50, 7.4, 4.4],
  [57, 4.8, 1.7],
  [62.5, 0.5, 0.25],
];
const CELL = 8,
  key = (i, j) => (i + 64) * 256 + j + 64;
const A = new T.Vector3(),
  Bv = new T.Vector3(),
  C = new T.Vector3(),
  QI = new T.Quaternion();
export class Freighter {
  constructor(S, sea) {
    this.S = S;
    this.sea = sea;
    this.o = new T.Group();
    this.o.rotation.order = 'YXZ';
    this.boxes = [];
    this.grid = new Map();
    this.t = 0;
    this.roll = this.pitch = this.heave = 0;
    this.w = new T.Vector3(); // how fast it turns, and rises
    this.vy = 0;
    S.stage.g.add(this.o);
    this.build();
    this.place(0);
    sea.u.hull.value.set(0, 0, 1);
    const W = S.G.world,
      was = { c: W.collide, s: W.shelter, e: W.sees };
    W.collide = (p, v, r) => Math.max(was.c.call(W, p, v, r), this.hit(p, v, r));
    S.stage.undo.push(() => {
      delete W.collide;
      this.mat.dispose();
    });
  }
  // ---- how it moves ----
  place(dt) {
    this.t += dt;
    const s = this.sea,
      t = this.t,
      a = s.swell(0, 48),
      b = s.swell(0, 0),
      c = s.swell(0, -48),
      r = ((ROLL.deg * Math.PI) / 180) * Math.sin((t * 2 * Math.PI) / ROLL.sec) * (0.86 + 0.14 * Math.sin(t * 0.21)),
      p = -Math.atan2(a - c, 96) * 0.62,
      h = (a + b * 2 + c) / 4;
    if (dt > 0) {
      this.w.set((p - this.pitch) / dt, 0, (r - this.roll) / dt);
      this.vy = (h - this.heave) / dt;
    }
    this.roll = r;
    this.pitch = p;
    this.heave = h;
    this.o.position.set(0, LEVEL + h, 0);
    this.o.rotation.set(p, 0, r);
    this.o.updateMatrix();
  }
  // a point in the world in the frame of the ship, and back
  local(p, out = [0, 0, 0]) {
    A.set(p[0], p[1], p[2]).sub(this.o.position).applyQuaternion(QI.copy(this.o.quaternion).invert());
    out[0] = A.x;
    out[1] = A.y;
    out[2] = A.z;
    return out;
  }
  world(x, y, z, out = [0, 0, 0]) {
    A.set(x, y, z).applyQuaternion(this.o.quaternion).add(this.o.position);
    out[0] = A.x;
    out[1] = A.y;
    out[2] = A.z;
    return out;
  }
  // how fast the ship itself moves at a point in the world
  vel(p, out) {
    return out.set(p[0], p[1], p[2]).sub(this.o.position).cross(this.w).multiplyScalar(-1).setY(out.y + this.vy);
  }
  // the same as world.collide, in the frame of the ship and with the speed against it
  hit(p, v, r) {
    if (Math.abs(p[0]) > 24 || Math.abs(p[2]) > 70) return 0;
    const l = this.local(p, P),
      a = this.grid.get(key(Math.floor(l[0] / CELL), Math.floor(l[2] / CELL)));
    if (!a) return 0;
    const q = this.o.quaternion;
    this.vel(p, C);
    Bv.set(v[0], v[1], v[2]).sub(C).applyQuaternion(QI.copy(q).invert());
    VL[0] = Bv.x;
    VL[1] = Bv.y;
    VL[2] = Bv.z;
    let h = 0;
    for (let i = 0; i < a.length; i++) h = Math.max(h, boxHit(a[i], l, VL, r));
    if (h > 0) {
      this.world(l[0], l[1], l[2], p);
      Bv.set(VL[0], VL[1], VL[2]).applyQuaternion(q).add(C);
      v[0] = Bv.x;
      v[1] = Bv.y;
      v[2] = Bv.z;
    }
    return h;
  }
  // ---- how it is built ----
  // x, y, z: the middle of the bottom
  wall(x, y, z, w, h, d) {
    const c = { x, z, y0: y, y1: y + h, hx: w / 2, hz: d / 2, c: 1, s: 0 };
    this.boxes.push(c);
    for (let i = Math.floor((x - w / 2 - 0.6) / CELL); i <= Math.floor((x + w / 2 + 0.6) / CELL); i++)
      for (let j = Math.floor((z - d / 2 - 0.6) / CELL); j <= Math.floor((z + d / 2 + 0.6) / CELL); j++) {
        const k = key(i, j);
        this.grid.has(k) ? this.grid.get(k).push(c) : this.grid.set(k, [c]);
      }
    return c;
  }
  build() {
    const g = new Geo().at(0, 0, 0),
      R = rng(77),
      q = (a, b, c, d, col, sh) => g.quad(a, b, c, d, col, sh),
      box = (x, y, z, w, h, d, col, solid = 1) => (g.box(x, y + h / 2, z, w, h, d, col), solid && this.wall(x, y, z, w, h, d));
    // the hull: plates with a little rust each, red under the waterline
    for (let i = 0; i < ST.length - 1; i++) {
      const [z0, a0, b0] = ST[i],
        [z1, a1, b1] = ST[i + 1],
        n = Math.max(1, Math.round((z1 - z0) / 6));
      for (let k = 0; k < n; k++) {
        const u = k / n,
          v = (k + 1) / n,
          L = (a, b, t) => a + (b - a) * t,
          Z0 = L(z0, z1, u),
          Z1 = L(z0, z1, v),
          rise = (z) => DECK + (z > 44 ? 2.7 : 0) + Math.max(0, (z - 40) / 22) * 0.9;
        for (const s of [-1, 1]) {
          const lv = [[-7, 0.55], [-0.4, 0.98], [0.5, 1], [3, null], [rise((Z0 + Z1) / 2 > 44 ? 45 : 0) + (Z0 >= 44 ? Math.max(0, (Z0 - 40) / 22) * 0.9 : 0), 'd']];
          for (let j = 0; j < 4; j++) {
            const P0 = (m, z, a, b) => {
                const [y, f] = lv[m];
                return [s * (f === 'd' ? a : f === null ? (a + b) / 2 : b * f), y, z];
              },
              A0 = P0(j, Z0, L(a0, a1, u), L(b0, b1, u)),
              A1 = P0(j, Z1, L(a0, a1, v), L(b0, b1, v)),
              B0 = P0(j + 1, Z0, L(a0, a1, u), L(b0, b1, u)),
              B1 = P0(j + 1, Z1, L(a0, a1, v), L(b0, b1, v)),
              col = j < 1 ? RED : HULL,
              sh = 0.9 + R() * 0.16;
            s > 0 ? q(A1, A0, B0, B1, col, sh) : q(A0, A1, B1, B0, col, sh);
          }
        }
        // the deck
        const y = Z0 >= 44 ? DECK + 2.7 : DECK,
          w0 = L(a0, a1, u),
          w1 = L(a0, a1, v);
        q([-w0, y, Z0], [w0, y, Z0], [w1, y, Z1], [-w1, y, Z1], DECKC, -1 + 1.9 + R() * 0.16);
        q([-w0, y, Z0], [-w1, y, Z1], [w1, y, Z1], [w0, y, Z0], DECKC, 0.9 + R() * 0.16);
        const m = (w0 + w1) / 2;
        this.wall(0, -7, (Z0 + Z1) / 2, m * 2, y + 7, Z1 - Z0);
        // the bulwark, and rust that has run from the scuppers
        for (const s of [-1, 1]) {
          const h = Z0 >= 44 ? 1.5 : 1.05;
          q([s * w0, y, Z0], [s * w1, y, Z1], [s * w1, y + h, Z1], [s * w0, y + h, Z0], HULL, 1);
          q([s * w0, y, Z0], [s * w0, y + h, Z0], [s * w1, y + h, Z1], [s * w1, y, Z1], '#7b7d74', 0.9);
          this.wall(s * m, y, (Z0 + Z1) / 2, 0.24 + Math.abs(w0 - w1), h, Z1 - Z0);
          for (let i = 0; i < 4; i++) {
            const e = R(), l = 0.5 + R() * R() * 4; // thin tongues of rust, wide at the top
            if (z1 <= 40) g.box(s * (w0 + (w1 - w0) * e + 0.015 - l * 0.004), y - l / 2 + 0.1, Z0 + e * (Z1 - Z0), 0.03, l, 0.05 + R() * 0.1, RUST);
          }
        }
      }
    }
    q([-7.6, DECK, -62], [-6.2, 0.5, -62], [6.2, 0.5, -62], [7.6, DECK, -62], HULL, 0.9);
    q([-7.6, DECK, -62], [7.6, DECK, -62], [6.2, 0.5, -62], [-6.2, 0.5, -62], HULL, 0.9);
    q([-6.2, 0.5, -62], [-4, -7, -61], [4, -7, -61], [6.2, 0.5, -62], RED, 0.9);
    // the step up to the forecastle, winches, the foremast
    box(0, DECK, 44.1, 17.2, 2.7, 0.3, HULL);
    for (const s of [-1, 1]) box(s * 2.6, DECK + 2.7, 50, 1.6, 1.3, 2.2, '#5d6a5c'), g.cyl(s * 2.6, DECK + 3.6, 51.6, 0.7, 2, RUST, 10, 'x');
    box(0, DECK + 2.7, 46.5, 0.6, 9, 0.6, BUFF);
    box(0, DECK + 10.4, 46.5, 4.4, 0.25, 0.3, BUFF);
    // the hatches, and the containers on them. A lane down the middle and lanes across
    const can = (x, y, z, col, l = 12.1) => {
      const w = 2.44,
        h = 2.59,
        n = l > 7 ? 26 : 13,
        c = R() < 0.14 ? RUST : col,
        k = 0.84 + R() * 0.3;
      for (const s of [-1, 1]) {
        for (let i = 0; i < n; i++) {
          const a = z - l / 2 + 0.14 + (i / n) * (l - 0.28),
            b = z - l / 2 + 0.14 + ((i + 1) / n) * (l - 0.28),
            u = (i % 2 ? 0.05 : 0) * -1,
            v = ((i + 1) % 2 ? 0.05 : 0) * -1,
            X = (t) => x + s * (w / 2 + t);
          s > 0 ? q([X(v), y + 0.12, b], [X(u), y + 0.12, a], [X(u), y + h - 0.1, a], [X(v), y + h - 0.1, b], c, k * (i % 2 ? 1.08 : 0.8)) : q([X(u), y + 0.12, a], [X(v), y + 0.12, b], [X(v), y + h - 0.1, b], [X(u), y + h - 0.1, a], c, k * (i % 2 ? 1.08 : 0.8));
        }
        for (const e of [0.06, h - 0.05]) g.box(x + s * (w / 2 - 0.02), y + e, z, 0.09, 0.13, l, c);
        for (const e of [-1, 1]) g.box(x + s * (w / 2 - 0.05), y + h / 2, z + e * (l / 2 - 0.06), 0.13, h, 0.13, c);
        // doors with their bars
        g.box(x + s * 0.6, y + h / 2, z + l / 2 - 0.03, 1.12, h - 0.26, 0.04, c).box(x + s * 0.28, y + h / 2, z + l / 2 + 0.02, 0.04, h - 0.3, 0.04, '#8d8f88').box(x + s * 0.86, y + h / 2, z + l / 2 + 0.02, 0.04, h - 0.3, 0.04, '#8d8f88');
      }
      g.box(x, y + h / 2, z - l / 2 + 0.03, w - 0.2, h - 0.2, 0.04, c).box(x, y + h - 0.06, z, w - 0.1, 0.06, l - 0.1, c);
      this.wall(x, y, z, w, h, l);
    };
    for (const [z, rows] of [[33.5, [2, 1, 0, 0, 1, 2]], [17.5, [3, 2, 0, 1, 3, 3]], [-14, [2, 3, 0, 0, 2, 3]], [-28.5, [3, 3, 1, 0, 3, 2]]]) {
      box(0, DECK, z, 16.4, 1.1, 13, '#5a4d40');
      rows.forEach((n, i) => {
        const x = (i - 2.5) * 2.62;
        for (let k = 0; k < n; k++) R() < 0.8 ? can(x, DECK + 1.1 + k * 2.62, z, BOX[(R() * 8) | 0]) : [-3.05, 3.05].map((e) => can(x, DECK + 1.1 + k * 2.62, z + e, BOX[(R() * 8) | 0], 6.0));
      });
    }
    // two deck cranes, laid down along the ship
    for (const [z, d] of [[1.5, 1], [-5.5, -1]]) {
      const s = d;
      box(s * 6.4, DECK, z, 2.4, 7.4, 2.4, BUFF);
      box(s * 6.4, DECK + 7.4, z, 3.2, 2.6, 3.4, BUFF);
      g.box(s * 6.4 - s * 1.65, DECK + 8.9, z + 0.6, 0.06, 1, 1.5, '#1d2628');
      for (const e of [-0.55, 0.55]) {
        g.at(s * 6.4 + e, DECK + 9.6, z + d * 12.5, 0, -d * 0.05, 0).box(0, 0, 0, 0.2, 0.3, 24, BUFF).box(0, 1.1, 0, 0.16, 0.2, 24, BUFF);
        for (let i = 0; i < 12; i++) g.box(0, 0.55, -11 + i * 2, 0.1, 1.2, 0.1, BUFF);
        g.at(0, 0, 0);
      }
    }
    // the house aft: five floors, the bridge with its wings, the funnel, the radar mast
    const hz = -46,
      floor = 2.75;
    for (let i = 0; i < 5; i++) {
      const y = DECK + i * floor,
        w = 15.5 - i * 0.7,
        d = 11.5 - i * 0.5;
      box(0, y, hz, w, floor, d, WHITE);
      g.box(0, y + floor - 0.06, hz, w + 1.6, 0.14, d + 1.8, '#8d8f86');
      for (let k = 0; k < 7; k++) g.box((k - 3) * (w / 7.6), y + 1.6, hz + d / 2 + 0.02, 0.62, 0.72, 0.05, i === 4 ? DARK : R() < 0.3 ? '#e0a95a' : DARK);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.box(s * (w / 2 + 0.02), y + 1.6, hz - 3.9 + k * 2.5, 0.05, 0.7, 0.62, DARK);
      for (let k = 0; k < 9; k++) g.box((k - 4) * (w / 8.4) + R() * 0.8, y + 1 + R(), hz + d / 2 + 0.015, 0.08 + R() * 0.12, 1 + R() * 1.3, 0.03, '#8a6a52');
      for (let k = 0; k <= 12; k++) g.box((k / 12 - 0.5) * (w + 1.5), y + floor + 0.5, hz + d / 2 + 0.85, 0.05, 1, 0.05, '#a9aba2');
      g.box(0, y + floor + 1, hz + d / 2 + 0.85, w + 1.5, 0.05, 0.05, '#a9aba2');
    }
    const by = DECK + 5 * floor;
    box(0, by, hz + 0.6, 12.6, 2.9, 8.2, WHITE);
    g.box(0, by + 1.75, hz + 4.72, 11.8, 1.05, 0.06, '#0f1517');
    for (let k = 0; k <= 9; k++) g.box((k - 4.5) * 1.3, by + 1.75, hz + 4.77, 0.12, 1.1, 0.06, WHITE);
    for (const s of [-1, 1]) box(s * 8.1, by, hz + 2.6, 3.8, 1.15, 2.6, WHITE), g.box(s * 6.32, by + 1.75, hz + 1, 0.06, 1.05, 6, '#0f1517');
    box(0, by + 2.9, hz + 0.6, 13.4, 0.24, 9, '#8d8f86');
    const my = by + 3.1;
    for (const [x, z] of [[-1.1, 0.8], [1.1, 0.8], [0, -1]]) g.box(x * 0.7, my + 4, hz + z * 0.8, 0.22, 8, 0.22, BUFF);
    for (let i = 0; i < 5; i++) g.box(0, my + 0.9 + i * 1.6, hz, 1.9, 0.12, 1.5, BUFF);
    this.wall(0, my, hz, 1.9, 8, 1.6);
    box(0, my + 8, hz, 3.4, 0.2, 2.4, BUFF);
    g.box(0, my + 4.3, hz + 1.5, 6.4, 0.12, 0.2, BUFF).box(0, my + 11, hz - 0.4, 0.12, 5.6, 0.12, DARK);
    box(0, DECK, hz - 9.6, 6, 11.5, 5, WHITE);
    box(0, DECK + 11.5, hz - 9.6, 4.2, 7, 4.4, '#2c3d46');
    g.box(0, DECK + 15.4, hz - 9.6, 4.26, 1.5, 4.46, '#a34a30').cyl(0, DECK + 19, hz - 9.6, 0.9, 1.4, DARK, 10);
    this.mat = matte({ local: true });
    this.hull = new T.Mesh(g.build(), this.mat);
    this.hull.castShadow = this.hull.receiveShadow = true;
    this.o.add(this.hull);
    // what turns: the radar
    const r = new Geo().at(0, 0, 0).box(0, 0.35, 0, 5.2, 0.42, 0.34, WHITE).box(0, 0.05, 0, 0.5, 0.5, 0.5, DARK);
    this.radar = new T.Mesh(r.build(), this.mat);
    this.radar.position.set(0, my + 8.5, hz);
    this.o.add(this.radar);
    this.lamps = [[0, my + 8.7, hz + 1.4, [7, 6.6, 5.6], 0.5], [0, DECK + 11.8, 46.9, [7, 6.6, 5.6], 0.5], [9.6, by + 1.4, hz + 3, [7, 0.6, 0.4], 0.4], [-9.6, by + 1.4, hz + 3, [0.5, 6, 2], 0.4], [6, DECK + 6, hz + 6.2, [7, 4.4, 2], 0.5], [-6, DECK + 6, hz + 6.2, [7, 4.4, 2], 0.5], [0, DECK + 4.5, 44.6, [7, 4.4, 2], 0.35]];
  }
  step(dt) {
    this.place(dt);
    this.radar.rotation.y += dt * 2.6;
    const S = this.S,
      fx = S.fx || S.G.fx;
    for (const [x, y, z, c, s] of this.lamps) S.sky.glow.add(...this.world(x, y, z), s, c, 0.5);
    // she puts her bow into it: a wall of white on both sides, and it blows back over the deck
    const bow = this.world(0, 3, 58),
      dive = this.sea.h(0, 58) - bow[1],
      in_ = clamp((dive + 3.4) / 3.6, 0, 1);
    this.slam = (this.slam || 0) - dt;
    // whoever flies there gets it on the lens
    const q = S.G.q.p,
      near = Math.hypot(q[0], (q[1] - bow[1]) * 0.6, q[2] - 54);
    if (in_ > 0.3 && near < 26) S.storm.splash(in_ * (1 - near / 30) * 1.3);
    if (in_ > 0.2 && this.slam < 0) {
      this.slam = 0.028;
      for (const s of [-1, 1])
        for (let i = 0; i < 2; i++) {
          const z = rr(44, 60),
            p = this.world(s * (z > 56 ? 2.4 : z > 50 ? 6 : 8.6), rr(1, 4), z),
            k = in_ * rr(0.6, 1);
          fx.emit(p[0], p[1], p[2], s * rr(3, 9) * k, rr(7, 15) * k, rr(-7, -1), 0.7, rr(2.6, 4.6) * k + 0.8, rr(1.1, 2), [0.5, 0.53, 0.54], [0.4, 0.43, 0.45], 0.5, { g: 7.5, drag: 0.5, wind: 0.8, fade: 0.06 });
        }
    }
    // along the side the sea comes from
    this.side = (this.side || 0) - dt;
    if (this.side < 0) {
      this.side = 0.05;
      const z = rr(-55, 40),
        p = this.world(-9.8, 1, z),
        h = this.sea.h(p[0] - 1.5, z) - LEVEL - this.heave;
      if (h > 0.9) for (let i = 0; i < 3; i++) fx.emit(p[0] - 0.4, LEVEL + this.heave + h, z + rr(-2, 2), rr(-2, 1), rr(4, 9) * Math.min(1.3, h * 0.5), rr(-3, 0), 0.5, rr(1.8, 3.2), rr(0.8, 1.6), [0.48, 0.51, 0.52], [0.4, 0.43, 0.45], 0.42, { g: 8, drag: 0.6, wind: 1, fade: 0.06 });
    }
  }
}
const P = [0, 0, 0],
  VL = [0, 0, 0];
