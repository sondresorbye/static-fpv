// The freighter: 124 m, a beam of 19. In its own frame z is ahead, x is to port and y 0 is the water it was drawn for.
// It rolls to a beat (T0) that can be learnt. Its walls are in its own frame, see hull.js.
import * as T from 'three';
import { Geo, matte, rng, clamp } from '../util.js';
import { Hull } from './hull.js';
import { rr } from './stage.js';
import { LEVEL } from './sea.js';
import { DECK, HALF, LID, FLOOR, HATCH, LOOSE, T0, slide } from './shipplan.js';
import { inside, blown } from './shipin.js';
import { Swing, dim, wet, bilge, pane } from './shiplight.js';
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
const half = (z) => {
  let i = 0;
  while (i < ST.length - 2 && z > ST[i + 1][0]) i++;
  const a = ST[i],
    b = ST[i + 1];
  return a[1] + ((b[1] - a[1]) * (z - a[0])) / (b[0] - a[0]);
};
// small lamps on the lashings of the containers, along the lanes
const LASH = [[-7.6, LID + 5.3, -29.2], [-2.7, LID + 7.9, -22.3], [1.4, LID + 7.9, -21.6], [-3.9, LID + 7.9, -8.3], [1.45, LID + 7.9, -8.3], [1.4, LID + 7.9, 5.6], [-1.2, LID + 7.9, 5.6], [7.9, LID + 5.3, -8.4], [-7.9, LID + 2.8, 28.8], [7.9, LID + 2.8, 28.8], [-7.9, LID + 2.8, 41.4], [7.9, LID + 2.8, 41.4]];
// the lit windows of each deck: the lowest first, and the bridge last with only the instruments
function rooms() {
  const R = rng(313),
    hz = -46,
    out = [];
  for (let i = 0; i < 5; i++) {
    const g = new Geo().at(0, 0, 0),
      y = DECK + i * 2.75 + 1.6,
      w = 15.5 - i * 0.7,
      d = 11.5 - i * 0.5;
    for (let k = 0; k < 7; k++) if (R() < 0.32) pane(g, R, (k - 3) * (w / 7.6), y, hz + d / 2 + 0.07, 0.56, 0.66);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) if ((k * 2 + i + (s > 0 ? 1 : 0)) % 4 === 0 || R() < 0.2) pane(g, R, s * (w / 2 + 0.07), y, hz - 3.9 + k * 2.5, 0.56, 0.64, s);
    // and astern, by the ladders
    for (const x of [-5, 4.6]) if (R() < 0.75) pane(g, R, x, y, hz - d / 2 - 0.07, 0.56, 0.6);
    out.push(g.build());
  }
  const g = new Geo().at(0, 0, 0),
    y = DECK + 5 * 2.75 + 1.75,
    glow = (x, v, w, h, c, m) => {
      const n = g.c.length;
      g.box(x, y + v, hz + 4.76, w, h, 0.03, c);
      for (let i = n; i < g.c.length; i++) g.c[i] *= m;
    };
  // from below: a dim ceiling, red so that they can see out, the back of two men, and the screens under the panes
  glow(0, 0.3, 11.6, 0.4, '#5a1c12', 0.5);
  glow(0, -0.1, 11.6, 0.4, '#2c100c', 0.5);
  for (const [x, c] of [[-3.6, '#58e0a0'], [-1.4, '#ffb45a'], [0.9, '#58e0a0'], [3.4, '#7fc8ff']]) glow(x, -0.43, 1.1, 0.13, c, 1.3);
  for (const x of [-2.4, 2.2]) glow(x, -0.12, 0.34, 0.75, '#050404', 1), glow(x, 0.32, 0.2, 0.24, '#050404', 1);
  for (let k = 0; k <= 9; k++) glow((k - 4.5) * 1.3, 0, 0.13, 1.06, '#5d5e58', 0.35);
  out.push(g.build());
  return out;
}
let KEPT = null; // built once: a part that is flown again must not wait for it
export class Freighter extends Hull {
  constructor(S, sea) {
    super([24, 70]);
    this.S = S;
    this.sea = sea;
    this.deg = 9; // to each side
    this.list = 0; // how far over she lies when nothing moves her
    this.yaw = 0;
    this.power = 7; // how many decks have light, from the top
    this.t = 0;
    this.fires = [];
    this.lane = 0; // 1: below deck, for the light
    this.roll = this.pitch = this.heave = 0;
    S.stage.g.add(this.o);
    this.build();
    this.place(0);
    sea.u.hull.value.set(0, 0, 1);
    const W = S.G.world,
      was = { c: W.collide, h: W.height };
    W.collide = (p, v, r) => Math.max(was.c.call(W, p, v, r), this.hit(p, v, r));
    // inside her the ground is her own bottom, and not the water around her
    W.height = (x, z) => (Math.abs(z) < 60 && Math.abs(x) < half(z) - 0.5 ? LEVEL + this.heave - 8.5 : was.h(x, z));
    W.shelter = (p) => {
      const l = this.local(p, P);
      let s = 1;
      if (Math.abs(l[0]) < HALF && Math.abs(l[2]) < 62) {
        if (l[1] < DECK) s = 0.08;
        else if (l[1] < 15 && l[2] > -33 && l[2] < 6 && Math.abs(l[0]) < 7) s = 0.4; // between the containers
      }
      W.sh = (W.sh ?? 1) + (s - (W.sh ?? 1)) * 0.08;
      return W.sh;
    };
    S.stage.undo.push(() => {
      delete W.collide;
      delete W.shelter;
      this.mat.dispose();
      this.wood.dispose();
      this.dim.dispose();
      this.swing.dispose();
      this.water.geometry.dispose();
      this.water.material.dispose();
      this.glass.dispose();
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
      r = ((this.deg * Math.PI) / 180) * Math.sin((t * 2 * Math.PI) / T0) * (0.93 + 0.07 * Math.sin(t * 0.21)),
      p = -Math.atan2(a - c, 96) * 0.62,
      h = (a + b * 2 + c) / 4;
    if (dt > 0) {
      this.w.set((p - this.pitch) / dt, 0, (r + this.list - this.roll) / dt);
      this.vy = (h - this.heave) / dt;
    }
    this.roll = r + this.list;
    this.pitch = p;
    this.heave = h;
    this.o.position.set(0, LEVEL + h, 0);
    this.o.rotation.set(p, this.yaw, r + this.list);
    this.o.updateMatrix();
    s.u.turn.value.set(Math.cos(this.yaw), Math.sin(this.yaw));
  }
  move(dt) {
    const S = this.S,
      t = this.t;
    this.swing.step(t, this);
    this.water.step(dt, this.roll);
    this.rooms.forEach((m, i) => (m.visible = i >= 7 - this.power));
    if (!this.fall) this.radar.rotation.y += dt * 2.6;
    else if (this.fall < 1) {
      // over to starboard, faster and faster, until it lies across the rail of the bridge
      this.fv = (this.fv || 0) + dt * 1.1;
      this.fall = Math.min(1, this.fall + this.fv * dt);
      this.mast.rotation.z = 1.72 * this.fall;
      this.mast.rotation.x = 0.3 * this.fall;
      if (this.fall === 1) S.snd.clank(...this.world(6, 24, -46), 1.4);
    }
    for (const l of this.loose) {
      const x = slide(l.o, t),
        v = dt > 0 ? (x - l.c.x) / dt : 0,
        side = Math.abs(x - l.o.x) > l.o.amp * 0.995 ? Math.sign(x - l.o.x) : 0;
      l.c.x = l.m.position.x = x;
      l.c.vx = Math.abs(v) < 6 ? v : 0;
      if (l.id === 'sling') l.m.rotation.z = (x - l.o.x) * 0.03;
      const q = S.G.cam.position,
        p = this.world(x, l.o.y, l.o.z),
        near = Math.hypot(q.x - p[0], q.y - p[1], q.z - p[2]);
      if (near > 45) l.side = side;
      else {
        if (side && !l.side && l.id !== 'sling') S.snd.clank(...p, l.id === 'door' ? 0.8 : 1.3);
        if (!side && l.side) S.snd.creak(...p, 1);
        // it scrapes along the steel
        if (!side && l.id !== 'sling' && rr(0, 1) < dt * 26) {
          const e = this.world(x - Math.sign(v) * l.c.hx, l.o.y + 0.05, l.o.z + rr(-1, 1) * l.c.hz);
          S.fx.emit(e[0], e[1], e[2], rr(-1, 1), rr(0.4, 2), rr(-1, 1), 0.035, 0.02, rr(0.2, 0.45), [9, 5, 1.6], [5, 1.6, 0.3], 1, { add: 1, g: 9, wind: 0 });
        }
        l.side = side;
      }
    }
    for (const l of this.lids) {
      const x = l.s * (6.2 - 4.15 * this.shut);
      l.c.vx = dt > 0 ? (x - l.c.x) / dt : 0;
      l.c.x = l.m.position.x = x;
    }
    // she can be heard when she turns to go back: that is the beat he learns
    const k = Math.floor((t / T0) * 2 + 0.5);
    if (k !== this.beat) {
      if (this.beat !== undefined) {
        const c = S.G.cam.position;
        if (Math.hypot(c.x, c.z * 0.4) < 45) S.snd.noise(c.x + (k % 2 ? 8 : -8), c.y - 3, c.z, 95, 62, 1.5, 1.1, 'bandpass', 5, 25), S.snd.creak(c.x + (k % 2 ? 8 : -8), c.y, c.z, 0.7);
      }
      this.beat = k;
    }
  }
  // ---- how it is built ----
  build() {
    if (KEPT) {
      this.boxes = KEPT.boxes.map((b) => ({ ...b }));
      this.boxes.forEach((b) => this.lay(b, 0));
    } else {
      const g = this.shell(),
        n = inside(this);
      KEPT = { boxes: this.boxes.map((b) => ({ ...b })), hull: g, dim: n, blown: blown(n), rooms: rooms() };
      for (const q of [g, n, KEPT.blown, ...KEPT.rooms]) q.keep = true;
    }
    this.fit();
  }
  shell() {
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
        const y = Z0 >= 44 ? DECK + 2.7 : DECK,
          w0 = L(a0, a1, u),
          w1 = L(a0, a1, v),
          m = (w0 + w1) / 2;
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
    // the deck, with the open hatch in it. Below it she is hollow from the hatch and aft
    for (let z = -62; z < 62; ) {
      const e = [-52, HATCH.z0, HATCH.z1, 44, 62].find((c) => c > z),
        z1 = Math.min(z + 4, e),
        y = z >= 44 ? DECK + 2.7 : DECK,
        a = half(z),
        b = half(z1),
        k = 0.9 + R() * 0.16,
        open = z >= HATCH.z0 && z < HATCH.z1;
      for (const [l, r] of open ? [[-1, -HATCH.x / a], [HATCH.x / a, 1]] : [[-1, 1]]) q([l * a, y, z], [l * b, y, z1], [r * b, y, z1], [r * a, y, z], DECKC, k);
      z = z1;
    }
    for (let z = -62; z < 62; z += 6) {
      const m = half(z + 3),
        y = z >= 44 ? DECK + 2.7 : DECK;
      if (z >= -52 - 1 && z < 22) continue;
      this.wall(0, -7, z + 3, m * 2, y + 7, 6);
    }
    this.wall(0, -7, 22.6, 18, 13.2, 1.2);
    this.wall(0, -8, -15, 18, 2.8, 75);
    for (const s of [-1, 1]) this.wall(s * 8.5, -7, -15, 1.8, 13.2, 75), this.wall(s * 6.6, DECK - 0.45, 15, 5.2, 0.45, 14);
    this.wall(0, DECK - 0.45, -22, 17, 0.45, 60);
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
    // Three bays between the house and the open hatch, with a lane through them that is another row in each, and one in front of the gun
    const bay = (z, d, rows, l) => {
      box(0, DECK, z, 16.4, LID - DECK, d, '#5a4d40');
      rows.forEach((n, i) => {
        const x = (i - 2.5) * 2.62;
        for (let k = 0; k < n; k++) l < 7 || R() < 0.8 ? can(x, LID + k * 2.62, z, BOX[(R() * 8) | 0], l) : [-3.05, 3.05].map((e) => can(x, LID + k * 2.62, z + e, BOX[(R() * 8) | 0], 6));
      });
    };
    bay(-25.8, 6.6, [2, 0, 3, 3, 3, 2], 6);
    can(-3.93, LID + 2.62, -25.8, BOX[1], 6);
    can(-3.93, LID + 5.24, -25.8, BOX[3], 6);
    bay(-15, 13, [3, 0, 0, 3, 2, 3], 12.1);
    bay(-1, 13, [2, 3, 3, 0, 0, 2], 12.1);
    bay(35, 13, [1, 1, 1, 1, 1, 1], 12.1);
    // a beam across the lane, so that the way is between things and not over them
    for (const z of [-18, -9.4]) box(-2.62, LID + 5.6, z, 5.5, 0.34, 0.34, '#b08a2e');
    // the sill round the hatch, striped where it can be seen from above
    for (const s of [-1, 1]) {
      box(s * (HATCH.x + 0.12), DECK, 15, 0.24, 1.1, 14.4, '#6b5a45');
      box(0, DECK, 15 + s * 7.12, 8.5, 1.1, 0.24, '#6b5a45');
      for (let i = 0; i < 15; i++) g.box(s * (HATCH.x + 0.13), DECK + 1.12, 8.5 + i * 0.93, 0.27, 0.05, 0.46, i % 2 ? '#d8b13a' : '#26231f');
      for (let i = 0; i < 9; i++) g.box((i - 4) * 0.93, DECK + 1.12, 15 + s * 7.13, 0.46, 0.05, 0.27, i % 2 ? '#d8b13a' : '#26231f');
      // the rails the lids run on
      for (const z of [9, 21]) g.box(s * 6.4, DECK + 1, z, 4.6, 0.12, 0.12, '#8d8f88');
    }
    // the crane with a container in its slings over the last lane
    box(6.6, DECK, 6.6, 1.9, 9, 1.9, BUFF);
    box(6.6, DECK + 9, 6.6, 2.7, 2.4, 2.9, BUFF);
    g.box(6.6, DECK + 10.5, 5.1, 1.5, 0.9, 0.06, '#1d2628');
    {
      const a = [6.6, DECK + 11, 6.6],
        b = [LOOSE.sling.x, DECK + 15.4, LOOSE.sling.z],
        l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
        yaw = Math.atan2(b[0] - a[0], b[2] - a[2]),
        up = -Math.asin((b[1] - a[1]) / l);
      g.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, yaw, up);
      for (const e of [-0.45, 0.45]) g.box(e, 0, 0, 0.18, 0.24, l, BUFF).box(e, 0.9, 0, 0.13, 0.16, l, BUFF);
      for (let i = 0; i < 6; i++) g.box(0, 0.45, (i - 2.5) * (l / 6), 0.95, 0.1, 0.1, BUFF).box(0.45, 0.45, (i - 2.5) * (l / 6), 0.09, 1, 0.09, BUFF);
      g.at(0, 0, 0);
    }
    // the platform of the deck gun, on the edge of the hatch. It looks ahead and to the sides
    box(0, DECK, 24.6, 3, 3.3, 2.8, '#4d5a4c');
    for (const s of [-1, 1]) g.box(s * 1.52, DECK + 1.6, 23.18, 0.1, 3.2, 0.06, '#8d8f88');
    for (let i = 0; i < 9; i++) g.box(0, DECK + 0.4 + i * 0.34, 23.17, 0.7, 0.05, 0.06, '#c9b04a');
    // the house aft: five floors, the bridge with its wings, the funnel, the radar mast
    const hz = -46,
      floor = 2.75;
    for (let i = 0; i < 5; i++) {
      const y = DECK + i * floor,
        w = 15.5 - i * 0.7,
        d = 11.5 - i * 0.5;
      box(0, y, hz, w, floor, d, WHITE);
      g.box(0, y + floor - 0.06, hz, w + 1.6, 0.14, d + 1.8, '#8d8f86');
      for (let k = 0; k < 7; k++) g.box((k - 3) * (w / 7.6), y + 1.6, hz + d / 2 + 0.02, 0.62, 0.72, 0.05, i === 4 ? DARK : R() < 0.3 ? '#151a1b' : DARK).box((k - 3) * (w / 7.6), y + 1.78, hz + d / 2 + 0.03, 0.56, 0.3, 0.05, '#2b373c');
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.box(s * (w / 2 + 0.02), y + 1.6, hz - 3.9 + k * 2.5, 0.05, 0.7, 0.62, DARK).box(s * (w / 2 + 0.03), y + 1.78, hz - 3.9 + k * 2.5, 0.05, 0.28, 0.56, '#2b373c');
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
    box(0, DECK, hz - 9.6, 6, 11.5, 5, WHITE);
    box(0, DECK + 11.5, hz - 9.6, 4.2, 7, 4.4, '#2c3d46');
    // rust that has run from every sill and every edge, in thin wet tongues
    const Q = rng(91);
    for (let i = 0; i < 54; i++) {
      const f = (Q() * 5) | 0,
        w = 15.5 - f * 0.7,
        d = 11.5 - f * 0.5,
        l = 0.4 + Q() * Q() * 3.2,
        y = DECK + (f + 1) * floor - 0.12 - Q() * 1.2 - l / 2,
        c = ['#7a5238', '#8b6248', '#63432f'][(Q() * 3) | 0],
        e = 0.03 + Q() * 0.07;
      if (i % 3) g.box((Q() - 0.5) * w, y, hz + d / 2 + 0.012, e, l, 0.02, c);
      else g.box((i % 2 ? 1 : -1) * (w / 2 + 0.012), y, hz + (Q() - 0.5) * d, 0.02, l, e, c);
    }
    g.box(0, DECK + 15.4, hz - 9.6, 4.26, 1.5, 4.46, '#a34a30').cyl(0, DECK + 19, hz - 9.6, 0.9, 1.4, DARK, 10);
    // what the lamps on the lashings throw on the paint round them
    const n = g.p.length / 3;
    for (let i = 0; i < n; i++) {
      const x = g.p[i * 3],
        y = g.p[i * 3 + 1],
        z = g.p[i * 3 + 2];
      let k = 0;
      for (const q of LASH) {
        const f = 1 - Math.hypot(q[0] - x, q[1] - y, q[2] - z) / 4.6;
        if (f > 0) k += f * f * 1.5;
      }
      if (k) (g.c[i * 3] *= 1 + k * 1.25), (g.c[i * 3 + 1] *= 1 + k * 0.85), (g.c[i * 3 + 2] *= 1 + k * 0.4);
    }
    return g.build();
  }
  // everything that is a mesh of its own: what moves, and what can be destroyed
  fit() {
    this.mat = wet(this.sea.u.sky, 1);
    this.wood = wet(this.sea.u.sky); // our own boat, and the mole
    this.swing = new Swing();
    this.dim = dim(this.swing);
    this.glass = new T.MeshBasicMaterial({ vertexColors: true });
    const add = (g, m = this.mat, to = this.o) => {
        const o = new T.Mesh(g, m);
        o.castShadow = o.receiveShadow = m === this.mat;
        to.add(o);
        return o;
      },
      G = () => new Geo().at(0, 0, 0),
      my = DECK + 5 * 2.75 + 3.1,
      hz = -46;
    this.hull = add(KEPT.hull);
    this.in = add(KEPT.dim, this.dim);
    this.swing.add(this.o, this.dim);
    this.water = bilge(this.swing, this.sea.u.map.value);
    this.o.add(this.water);
    this.rooms = KEPT.rooms.map((g) => add(g, this.glass));
    for (const m of this.rooms) m.castShadow = m.receiveShadow = false;
    // the mast with the radar on it. It turns on its foot when it falls
    const g = G();
    for (const [x, z] of [[-1.1, 0.8], [1.1, 0.8], [0, -1]]) g.box(x * 0.7, 4, z * 0.8, 0.22, 8, 0.22, BUFF);
    for (let i = 0; i < 5; i++) g.box(0, 0.9 + i * 1.6, 0, 1.9, 0.12, 1.5, BUFF);
    g.box(0, 8.1, 0, 3.4, 0.2, 2.4, BUFF).box(0, 4.3, 1.5, 6.4, 0.12, 0.2, BUFF).box(0, 11, -0.4, 0.12, 5.6, 0.12, DARK).cyl(1.2, 5, 0.4, 0.45, 0.5, WHITE, 10).cyl(-1.3, 6.6, 0.3, 0.35, 0.45, WHITE, 10);
    this.mast = add(g.build());
    this.mast.position.set(0, my, hz);
    this.mastBox = [this.wall(0, my, hz, 1.9, 8, 1.6), this.wall(0, my + 8, hz, 5, 1.2, 1.6)];
    this.radar = add(G().box(0, 0.35, 0, 5.2, 0.62, 0.34, '#d8d6c8').box(0, 0.35, 0.18, 5, 0.4, 0.03, '#b8402c').box(0, 0.05, 0, 0.5, 0.5, 0.5, DARK).build(), this.mat, this.mast);
    this.radar.position.set(0, 8.5, 0);
    this.fall = 0;
    // the deck gun: two barrels and a shield, and it turns
    this.gunO = new T.Group();
    this.gunO.position.set(0, LID + 2.2, 24.6);
    this.o.add(this.gunO);
    add(G().box(0, 0.5, 0, 0.7, 1, 0.7, '#3c463c').box(0, 1.3, 0, 0.9, 0.7, 1.3, '#4d5a4c').box(0, 1.45, 0.75, 2.2, 1.5, 0.08, '#55624f').box(-0.75, 1.1, -0.2, 0.4, 0.6, 0.8, '#5b6242').box(0.75, 1.1, -0.2, 0.4, 0.6, 0.8, '#5b6242').cyl(-0.22, 1.55, 0.8, 0.07, 2.4, DARK, 8, 'z').cyl(0.22, 1.55, 0.8, 0.07, 2.4, DARK, 8, 'z').build(), this.mat, this.gunO);
    this.gunBox = this.wall(0, LID + 2.2, 24.6, 1.8, 2, 1.8);
    // what is loose
    this.loose = Object.entries(LOOSE).map(([id, o]) => {
      const g = G(),
        [w, h, d] = o.box;
      if (id === 'door') {
        g.box(0, h / 2, 0, w, h, d, '#7d8a86').box(0, h * 0.72, 0.1, w - 0.3, 0.12, 0.1, '#c9a53a').box(0, h * 0.3, 0.1, w - 0.3, 0.12, 0.1, '#c9a53a').cyl(0, h * 0.5, 0.14, 0.3, 0.08, '#a33a2a', 12, 'z');
        for (const s of [-1, 1]) for (let i = 0; i < 8; i++) g.box(s * (w / 2 - 0.12), 0.25 + i * 0.44, 0, 0.26, 0.22, d + 0.02, i % 2 ? '#d8b13a' : '#26231f');
      } else {
        const col = id === 'stack' ? ['#a3452c', '#c0882f'] : ['#c0882f'],
          n = 13;
        col.forEach((c, k) => {
          const y = k * 2.6;
          for (const s of [-1, 1]) for (let i = 0; i < n; i++) g.box(s * (w / 2 - 0.06), y + 1.3, (i - 6) * (d / n), 0.1 - (i % 2) * 0.06, 2.4, d / n - 0.02, c);
          for (const e of [-1, 1]) g.box(0, y + 1.3, e * (d / 2 - 0.05), w - 0.1, 2.5, 0.08, c).box(e * (w / 2 - 0.06), y + 1.3, d / 2 - 0.06, 0.14, 2.58, 0.14, '#d9d5c4').box(e * (w / 2 - 0.06), y + 1.3, -d / 2 + 0.06, 0.14, 2.58, 0.14, '#d9d5c4');
          for (const e of [0.06, 2.54]) g.box(0, y + e, 0, w, 0.1, d, c).box(0, y + e, -d / 2, w, 0.13, 0.1, '#d9d5c4');
        });
        if (id === 'sling') for (const s of [-1, 1]) for (const e of [-1, 1]) g.at(s * 0.6, 5, e * 1.4, 0, e * 0.54, -s * 0.24).box(0, 0, 0, 0.05, 5.6, 0.05, '#2a2520').at(0, 0, 0);
      }
      const q = g.build();
      if (id === 'door') {
        // it hangs in the red light of its own lamp
        const c = q.attributes.color.array;
        q.setAttribute('alb', new T.BufferAttribute(new Float32Array(c), 3));
        for (let i = 0; i < c.length; i += 3) (c[i] *= 0.5), (c[i + 1] *= 0.13), (c[i + 2] *= 0.1);
      }
      const m = add(q, id === 'door' ? this.dim : this.mat);
      m.position.set(o.x, o.y, o.z);
      return { id, o, m, c: this.wall(o.x, o.y, o.z, w, h, d, o.amp + 0.2), side: 0 };
    });
    // the two lids of the hatch, that run in from the sides. shut: 0 open, 1 closed
    this.shut = 0;
    this.lids = [-1, 1].map((s) => {
      const g = G().box(0, 0.16, 0, 4.1, 0.3, 14.3, '#5f5244');
      for (let i = 0; i < 6; i++) g.box(0, 0.36, (i - 2.5) * 2.4, 4, 0.12, 0.16, '#6f6250');
      for (let i = 0; i < 15; i++) g.box(-s * 1.98, 0.17, (i - 7) * 0.93, 0.2, 0.34, 0.46, i % 2 ? '#d8b13a' : '#26231f');
      const m = add(g.build());
      m.position.set(s * 6.2, LID, 15);
      return { s, m, c: this.wall(s * 6.2, LID, 15, 4.1, 0.32, 14.3, 4.2) };
    });
    this.engine = 1;
    this.lamps = [[0, DECK + 11.8, 46.9, [7, 6.6, 5.6], 0.5], [9.6, my - 1.7, hz + 3, [7, 0.6, 0.4], 0.4], [-9.6, my - 1.7, hz + 3, [0.5, 6, 2], 0.4], [6, DECK + 6, hz + 6.2, [7, 4.4, 2], 0.5], [-6, DECK + 6, hz + 6.2, [7, 4.4, 2], 0.5], [0, DECK + 4.5, 44.6, [7, 4.4, 2], 0.35], ...LASH.map((q) => [...q, [5, 3.1, 1.2], 0.2, 2])];
  }
  // the main engine is hit: from now on it is seen as a wreck
  burst() {
    this.in.geometry = KEPT.blown;
    this.fires.push({ x: -0.9, y: 1.7, z: -46.5, s: 0.75 }, { x: 0.5, y: 0.4, z: -45.6, s: 0.4 });
  }
  step(dt) {
    this.place(dt);
    const S = this.S,
      fx = S.fx || S.G.fx;
    this.move(dt);
    for (const f of this.fires) {
      if ((f.n = (f.n || 0) - dt) > 0) continue;
      f.n = 0.05;
      const p = this.world(f.x + rr(-0.5, 0.5) * f.s, f.y, f.z + rr(-0.5, 0.5) * f.s);
      fx.emit(p[0], p[1], p[2], rr(-0.5, 0.5), rr(1.5, 3), rr(-0.5, 0.5), 0.5 * f.s, 1.1 * f.s, rr(0.3, 0.6), [5, 2.4, 0.6], [2, 0.5, 0.1], 0.7, { add: 1, wind: 0.6 });
      fx.emit(p[0], p[1] + f.s * 0.7, p[2], rr(-0.5, 0.5), rr(2, 4), rr(-0.5, 0.5), 0.9 * f.s, 3.4 * f.s, rr(1.8, 3.2), [0.1, 0.09, 0.085], [0.2, 0.2, 0.2], 0.6, { wind: 1, drag: 0.5 });
    }
    for (const [x, y, z, c, s, deck = 1] of this.lamps) if (deck > 7 - this.power) S.sky.glow.add(...this.world(x, y, z), s, c, 0.5);
    // the sea she has taken over the rail runs out again through the scuppers on the side that rises
    this.pour = (this.pour || 0) - dt;
    if (this.pour < 0 && this.engine + this.deg > 0) {
      this.pour = 0.03;
      const s = this.w.z > 0 ? 1 : -1,
        k = clamp(Math.abs(this.w.z) * 11 - 0.25, 0, 1);
      for (let i = 0; i < 3; i++) {
        if (rr(0, 1) > k) continue;
        const p = this.world(s * (HALF + 0.12), DECK - 0.1, -44 + ((rr(0, 14) | 0) + 0.5) * 6 + rr(-0.25, 0.25));
        fx.emit(p[0], p[1], p[2], s * rr(0.8, 1.7), rr(-1.5, 0), rr(-0.4, 0.4), 0.14, rr(0.5, 0.95), rr(0.9, 1.35), [0.42, 0.46, 0.47], [0.34, 0.38, 0.4], 0.55, { g: 8, drag: 0.25, wind: 0.35, len: 0.07, tear: 0.7, fade: 0.03 });
      }
    }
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
const P = [0, 0, 0];
