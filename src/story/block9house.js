// Block 9 in Tarn: the apartment block of mission 4, and the yard in front of it. Built with the same plates as the rest of the
// town (ruins.js), but by hand, because the way through it is the mission. It exists twice: whole, and with the front shot away.
// Both are made the first time the mission starts and are kept, so that a checkpoint takes no time.
//
// Local frame: x along the house, z out through the front towards the yard, y from the ground floor. Floors count from 0.
//   front rooms 0 to 4 | corridor | back rooms 0 and 1, the stairwell, 3 and 4. A drone flies in all of it: doors are 1.5 by 2.5 m,
//   the corridor is 3.2 m wide and there are 3.3 m under the ceiling. Every door is in line with a window, so what you fly into
//   you can see before you are there.
import * as T from 'three';
import { Bld, PAT as K } from '../ruins.js';
import { rng, noise, Geo } from '../util.js';
import { rr } from './stage.js';
import { bags } from './sets.js';
export const FH = 3.6,
  LEN = 44,
  DEEP = 16;
const TE = 0.32,
  TI = 0.16,
  TS = 0.25,
  CZ = 1.6, // half the corridor
  ZI = DEEP / 2 - TE,
  XI = LEN / 2 - TE,
  FX = [-XI, -13, -4.4, 4.4, 13, XI], // walls between the front rooms
  BX = [-XI, -13, -4, 4, 13, XI], // and at the back. 2 is the stairwell
  WELL = -2.9; // the stairs begin here
const mid = (X, i) => (X[i] + X[i + 1]) / 2;
// where the doors are, front and back
export const DOOR = { f: [-15.2, -6.6, 2.1, 6.6, 15.2], b: [-15.2, -6.4, null, 6.4, 19.4] };
// Windows, two for each room. o: open. b: boarded. t: the blue blanket. -: none. Ground floor first
const WIN = {
  f: ['bb oo b- oo bb', 'oo bo oo oo ob', 'bb ob bb oo bo', 'bt oo bo oo bb', 'oo ob oo -o oo'],
  b: ['bo oo -- oo bb', 'bb oo -- bb oo', 'oo bb -- ob bb', 'bb ob -- oo ob', 'oo oo -- ob oo'],
};
// the middle of every window in the front of one floor. open: only of those one can look and fly through
export const WINDOWS = (f, open) => WIN.f[f].split(' ').flatMap((w, i) => [0, 1].filter((e) => (open ? w[e] === 'o' : w[e] !== '-')).map((e) => mid(FX, i) + (e ? 2.1 : -2.1)));
// the ends of the corridor: [x-, x+]. o: open, b: boarded
const END = ['ob', 'bo', 'ob', 'bo', 'oo'];
const PAPER = ['#a9b08e', '#b9a184', '#8fa6a8', '#b98f7c', '#a8a29a', '#c0ae7c', '#93a08a', '#a58d97'],
  WOOD = ['#7a5f42', '#6b5138', '#8a7253'],
  JUNK = ['#8f8a7e', '#765244', '#a29c8e', '#6b6359', '#8a7253'];
// the hole the tank makes: x, y, z, and half its size each way
export const TORN = [3, 6.0, 8.9, 13.2, 8.2, 3.4];

class House extends Bld {
  constructor(W, open) {
    super(W, W.ruins['Ruined Town'], { x: 14, z: 106, yaw: Math.PI, w: LEN, d: DEEP, fh: FH, seed: 91, floors: 5 });
    this.cols = [];
    this.open = open;
    this.make();
    this.finish(W.ruinMat);
  }
  // the colliders are kept, and put on the map by the stage
  solid(x, y, z, w, h, d, yaw = 0) {
    const [a, , b] = this.w(x, 0, z),
      t = this.yaw + yaw,
      c = Math.cos(t),
      s = Math.sin(t),
      ex = (Math.abs(w * c) + Math.abs(d * s)) / 2 + 0.6,
      ez = (Math.abs(w * s) + Math.abs(d * c)) / 2 + 0.6;
    this.cols.push([{ x: a, z: b, y0: this.y + y, y1: this.y + y + h, hx: w / 2, hz: d / 2, c, s }, a - ex, a + ex, b - ez, b + ez]);
  }
  // darker inside than in the other ruins: here most of the windows are boarded up
  ao(...a) {
    return Math.min(1, Math.max(0.3, (super.ao(...a) - 0.6) * 2.1 + (this.open ? 0.36 : 0.46)));
  }
  finish(mat) {
    this.meshes = [this.sh.mesh(mat), this.dt.mesh(mat, false)];
    for (const m of this.meshes) (m.geometry.keep = true), (m.matrixAutoUpdate = false);
    this.sh = this.dt = this.things = null;
  }
  make() {
    this.damage();
    for (let f = 0; f < 5; f++) this.plan(f);
    for (let f = 0; f < 5; f++) {
      this.outside(f);
      this.inside(f);
    }
    for (let f = 0; f <= 5; f++) this.slab(f);
    this.stairs();
    for (const L of this.rf) for (const r of L) this.furnish(r);
    this.dress();
    if (this.open) this.torn();
  }
  damage() {
    // soot over the windows that have burnt
    for (const [x, f, s] of [[10.8, 3, 1], [6.6, 3, 1], [-10.8, 0, 1], [17.4, 4, 1], [-6.4, 1, -1]]) this.soots.push([x, f * FH + 2.6, (s * DEEP) / 2]);
    this.hole(8.5, 10.7, -4.4, 1.5, 1.2, 1.4, { lit: 0.35 }) // from the fourth floor down into a back room on the third
      .hole(18.6, 7.1, 0, 1.35, 1, 1.25, { lit: 0.3 }) // from the third down to the end of the corridor on the second
      .hole(-4.4, 12.2, 4.7, 0.8, 1.2, 1.25, { lit: 0, n: 0.5 }) // between two front rooms on the fourth
      .hole(4.4, 8.7, 4.7, 0.8, 1.2, 1.25, { lit: 0, n: 0.5 }) // and on the third
      .hole(9.4, 12.8, -7.9, 1.7, 1.35, 1.1) // shell holes from outside
      .hole(16.5, 17, 7.6, 3.4, 2.3, 2.6)
      .hole(-19.5, 18.6, -5, 4, 2.4, 4);
    if (this.open) this.hole(...TORN, { p: 3.4, n: 1.1, lit: 1.3 });
  }
  plan(f) {
    this.room(f, -XI, XI, -CZ, CZ, { k: 'corr', col: '#a3a88f' });
    for (const [s, X] of [[1, FX], [-1, BX]])
      for (let i = 0; i < 5; i++) {
        const hall = f === 1 && s > 0 && i === 2; // two rooms in one
        if (f === 1 && s > 0 && i === 3) continue;
        this.room(f, X[i], X[i + (hall ? 2 : 1)], s > 0 ? CZ : -ZI, s > 0 ? ZI : -CZ, { k: s < 0 && i === 2 ? 'stair' : hall ? 'hall' : 'room', s, i, col: s < 0 && i === 2 ? '#a3a88f' : PAPER[(f * 3 + i * 2 + (s > 0 ? 0 : 5)) % 8], use: (f * 7 + i * 3 + (s > 0 ? 1 : 0)) % 5 });
      }
  }
  outside(f) {
    const y = f * FH,
      top = f === 4 ? 0.8 : 0,
      ext = { col: (u, v) => (v < 0.5 ? '#6f6b64' : '#a8a497'), kind: K.panel, ext: 1, v0: -TS };
    for (const s of [1, -1]) {
      const X = s > 0 ? FX : BX,
        W = WIN[s > 0 ? 'f' : 'b'][f].split(' '),
        z = (s * DEEP) / 2,
        ops = [];
      for (let i = 0; i < 5; i++) {
        if (s < 0 && i === 2) continue;
        for (const e of [0, 1]) {
          const k = W[i][e],
            x = mid(X, i) + (e ? 2.1 : -2.1) * (s > 0 ? 1 : 1),
            a = [x - 1, x + 1, y + 0.8, y + 2.62];
          if (k === '-') continue;
          ops.push(a);
          const r = this.at(x, y + 1.6, s * (ZI - 0.3));
          this.light(r, x, y + 1.7, s * ZI, 0, -s, 3.6, k === 'o' ? 1 : k === 'b' ? 0.1 : 0.05);
          this.window(x, y, z, s, k, ops);
        }
      }
      if (s > 0 && !f) {
        // the front door
        ops.push([0.9, 3.3, y, y + 2.6]);
        this.light(this.at(2.1, 1, 6), 2.1, 1.3, ZI, 0, -1, 6);
      }
      if (s < 0)
        for (const g of [f - 1, f]) {
          // the big windows on the landings
          if (g < 0 || g > 3) continue;
          ops.push([-1.7, 1.7, g * FH + 2.5, g * FH + 4.35]);
          if (g === f) for (const q of [f, f + 1]) this.light(this.rf[q].find((r) => r.k === 'stair'), 0, f * FH + 3.4, -ZI, 0, 1, 6, 0.8);
        }
      this.panel({
        ax: 'z',
        c: s * (DEEP / 2 - TE / 2),
        u0: -LEN / 2,
        u1: LEN / 2,
        v0: y - (f ? TS : 0.9),
        v1: y + FH - TS + top,
        t: TE,
        ops,
        [s > 0 ? 'A' : 'B']: ext,
        [s > 0 ? 'B' : 'A']: { col: (u) => (this.at(u, y + 1, s * (ZI - 0.2)) || { col: '#a09a8c' }).col, kind: K.paper, v0: y },
        E: '#a59f92',
        O: '#8f897c',
        rim: 1,
        step: 4,
        rebar: 1,
      });
      // the ends of the corridor
      const o = END[f][s > 0 ? 1 : 0],
        x = s * (LEN / 2);
      this.light(this.rf[f][0], s * XI, y + 1.6, 0, -s, 0, 4.4, o === 'o' ? 1.1 : 0.08);
      this.panel({
        ax: 'x',
        c: s * (LEN / 2 - TE / 2),
        u0: -DEEP / 2 + TE,
        u1: DEEP / 2 - TE,
        v0: y - (f ? TS : 0.9),
        v1: y + FH - TS + top,
        t: TE,
        ops: [[-1.1, 1.1, y + 0.6, y + 2.7]],
        [s > 0 ? 'A' : 'B']: ext,
        [s > 0 ? 'B' : 'A']: { col: (u) => (this.at(s * (XI - 0.2), y + 1, u) || { col: '#a09a8c' }).col, kind: K.paper, v0: y },
        E: '#a59f92',
        O: '#8f897c',
        rim: 1,
        step: 4,
      });
      if (o === 'b') {
        for (let k = 0; k < 5; k++) this.box(x - s * 0.1, y + 0.8 + k * 0.42, 0, 0.06, 0.3, 2.3, WOOD[k % 3], { roll: 0, ao: 0.8, kind: K.plank });
        this.solid(x - s * 0.16, y + 0.6, 0, 0.14, 2.1, 2.2);
      }
    }
  }
  window(x, y, z, s, k) {
    const c = '#b3ab98',
      o = { ao: 0.9 },
      gone = this.dmg(x, y + 1.7, z - s * 0.2) < 0.3;
    if (gone) return;
    this.box(x, y + 0.77, s * (DEEP / 2 + 0.06), 2.2, 0.07, 0.26, '#8b8779', o);
    if (k === 'b') {
      for (let j = 0; j < 4; j++) this.box(x + ((j % 2) - 0.5) * 0.06, y + 0.99 + j * 0.46, z - s * 0.06, 2.16, 0.36, 0.05, WOOD[(j + Math.round(Math.abs(x))) % 3], { roll: ((j * 7 + Math.round(x)) % 3) * 0.025 - 0.02, ao: 0.85, kind: K.plank });
      this.solid(x, y + 0.8, z - s * 0.1, 2, 1.82, 0.14);
      return;
    }
    if (k === 't') {
      // hung out over the sill, with folds
      for (let j = 0; j < 9; j++) this.box(x - 1.12 + j * 0.28, y + 1.55 - (j % 3) * 0.05, z + s * (0.05 + (j % 2) * 0.05), 0.3, 2.5, 0.05, j % 2 ? '#2f5fae' : '#3d74c9', { ao: 1, sh: 1, yaw: j % 2 ? 0.12 : -0.12 });
      this.box(x, y + 2.72, z + s * 0.09, 2.4, 0.06, 0.06, '#6b5138', o);
      this.solid(x, y + 0.6, z - s * 0.1, 2.2, 2.1, 0.2);
      return;
    }
    // what is left of the frame, and a rag of curtain, never in the way
    for (const e of [-1, 1]) this.box(x + e * 0.96, y + 1.71, z - s * 0.12, 0.07, 1.82, 0.08, c, o);
    this.box(x, y + 2.58, z - s * 0.12, 1.9, 0.07, 0.08, c, o);
    const q = Math.round(x * 3 + y) % 3;
    if (q) this.box(x + (q > 1 ? 0.86 : -0.86), y + 1.6, z - s * 0.42, 0.26, 2.0, 0.04, ['#a08a5e', '#8c5a4c', '#7d8a86'][Math.round(Math.abs(x)) % 3], { ao: 0.75, yaw: 0.3 });
  }
  inside(f) {
    const y = f * FH,
      v0 = y,
      v1 = y + FH - TS,
      corr = this.rf[f][0],
      wall = (r) => ({ col: r.col, kind: r.k === 'stair' ? K.paint : K.paper, v0: y }),
      base = { v0, v1, t: TI, E: '#765244', ek: 6, O: '#9a8a70', eao: 0.5, step: 3 };
    for (const s of [1, -1]) {
      const ops = [];
      for (const r of this.rf[f]) {
        if (r.s !== s) continue;
        if (r.k === 'stair') {
          ops.push([-3.6, 3.6, y, y + 2.8]);
          this.light(corr, 0, y + 1.6, -CZ, 0, 1, 7, 0.5);
          continue;
        }
        for (const i of r.k === 'hall' ? [2, 3] : [r.i]) {
          const x = DOOR[s > 0 ? 'f' : 'b'][i];
          ops.push([x - 0.75, x + 0.75, y, y + 2.5]);
          const lit = WIN[s > 0 ? 'f' : 'b'][f].split(' ')[i].includes('o');
          this.light(corr, x, y + 1.3, s * CZ, 0, -s, 3.4, lit ? 0.42 : 0.06);
          if (this.dmg(x, y + 1, s * CZ) > 0.8 && (i + f) % 3 === 1) this.box(x + 0.3, y + 0.05, s * (CZ + 1.3), 1.0, 0.05, 2.1, '#8f8268', { yaw: 0.5 + i, nb: 1 }); // the door is on the floor
        }
      }
      const room = { col: (u) => (this.at(u, y + 1, s * (CZ + 0.4)) || corr).col, kind: K.paper, v0: y },
        side = { col: corr.col, kind: K.paint, v0: y };
      this.panel({ ...base, ax: 'z', c: s * (CZ + TI / 2), u0: -XI, u1: XI, ops, A: s > 0 ? room : side, B: s > 0 ? side : room });
      const X = s > 0 ? FX : BX;
      for (let i = 1; i < 5; i++) {
        if (f === 1 && s > 0 && i === 3) {
          this.box(X[i], y + (FH - TS) / 2, 4.7, 0.5, FH - TS, 0.5, '#a9a497', { solid: 1, shell: 1 });
          this.box(X[i], y + FH - TS - 0.17, 4.7, 0.36, 0.34, 6, '#b8b4a6', { shell: 1 });
          continue;
        }
        const a = this.at(X[i] + 0.3, y + 1, s * 4) || corr,
          b = this.at(X[i] - 0.3, y + 1, s * 4) || corr;
        this.panel({ ...base, ax: 'x', c: X[i], u0: s > 0 ? CZ + TI : -ZI, u1: s > 0 ? ZI : -CZ - TI, A: wall(a), B: wall(b) });
      }
    }
  }
  slab(f) {
    const y = f * FH;
    this.panel({
      ax: 'y',
      c: y - TS / 2,
      u0: -XI,
      u1: XI,
      v0: -ZI,
      v1: ZI,
      t: TS,
      ops: f && f < 5 ? [[-3.92, 3.92, -ZI, WELL]] : [],
      us: [...FX, ...BX],
      vs: [-CZ, CZ],
      A:
        f === 5
          ? { col: '#5f5c56', ext: 1 }
          : {
              col: (u, v) => {
                const r = this.at(u, y + 0.5, v);
                return r && (r.k === 'room' || r.k === 'hall') ? (r.use % 2 ? '#8a6f52' : '#8d8678') : '#8b897f';
              },
              kind: K.floor,
            },
      B: f ? { col: '#b8b4a6', kind: K.ceil } : null,
      E: '#a59f92',
      eao: 0.75,
      rebar: 1,
      step: 2.6,
    });
  }
  // Two flights for each floor with a shaft between them that a drone can go straight down. The lowest pair is not in here: it can
  // be brought down, see lowest()
  stairs() {
    const C = '#8d897e',
      w = 1.9,
      k = 9,
      L = -6.3;
    for (let f = 1; f < 4; f++) {
      const y = f * FH,
        fl = (x, za, ya, zb, yb) => {
          for (let i = 0; i < k; i++) this.box(x, ya + ((yb - ya) * (i + 1)) / k - 0.14, za + ((zb - za) * (i + 0.5)) / k, w, 0.28, Math.abs(zb - za) / k + 0.01, C, { shell: 1, sh: i % 2 ? 0.95 : 0.88 });
          for (let i = 0; i < 4; i++) {
            const h = Math.abs(yb - ya) / 4 + 0.22;
            this.solid(x, ya + ((yb - ya) * (i + 0.5)) / 4 - h / 2, za + ((zb - za) * (i + 0.5)) / 4, w, h, Math.abs(zb - za) / 4);
          }
          const e = x < 0 ? w / 2 : -w / 2;
          this.beam([x + e, ya + 0.95, za], [x + e, yb + 0.95, zb], 0.05, '#5a5c58');
          for (let i = 0; i < 5; i++) this.box(x + e, ya + ((yb - ya) * (i + 0.5)) / 5 + 0.45, za + ((zb - za) * (i + 0.5)) / 5, 0.03, 0.95, 0.03, '#5a5c58');
        };
      fl(-2.95, WELL, y + FH, L, y + FH / 2);
      fl(2.95, L, y + FH / 2, WELL, y);
      this.box(0, y + FH / 2 - 0.1, (-ZI + L) / 2, 7.84, 0.2, L + ZI, C, { shell: 1, solid: 1 });
    }
    if (this.open) {
      this.heap(-1, -4.8, 3, 2.7, '#7d7466', { y: 0, ao: 0.4 });
      this.beam([-3, 3.2, -3], [-1.2, 0.8, -4.6], 0.24, C, 2, { w: 1.6, shell: 1, ao: 0.5 });
    }
  }
  furnish(r) {
    const R = (this.R = rng(300 + r.f * 53 + (r.i ?? 9) * 11 + (r.s || 0) * 3)),
      y = r.y,
      free = (x, z) => this.dmg(x, y - 0.1, z) > 0.7,
      box = (x, h, z, w, d, e, c, o = {}) => free(x, z) && this.box(x, y + h, z, w, d, e, c, o);
    // what has fallen down
    const n = ((r.x1 - r.x0) * (r.z1 - r.z0)) / (r.k === 'corr' ? 4 : 3);
    if (r.k !== 'stair')
      for (let i = 0; i < n; i++) {
        const k = this.rr(0.06, 0.34);
        box(this.rr(r.x0 + 0.3, r.x1 - 0.3), k * 0.15, this.rr(r.z0 + 0.3, r.z1 - 0.3), k * 1.7, k * 0.35, k, this.pick(JUNK), { yaw: R() * 6, pitch: this.rr(-0.3, 0.3), roll: this.rr(-0.3, 0.3), nb: 1 });
      }
    if (r.k === 'corr') {
      for (let i = 0; i < 6; i++) {
        const x = this.rr(-20, 20),
          l = this.rr(0.2, 0.7);
        if (this.dmg(x, y + 3.3, 0) > 0.5) this.beam([x, y + FH - TS, 0.9], [x + 0.1, y + FH - TS - l, 0.9], 0.03, '#1b1917');
      }
      this.beam([-XI, y + FH - TS - 0.12, 1.45], [XI, y + FH - TS - 0.12, 1.45], 0.09, '#8f7d5e', 0, { ao: 0.4 }); // a pipe under the ceiling
      // things along the walls
      for (const [x, s, k] of [[-18.5, -1, 0], [-10.5, 1, 1], [11, -1, 1], [9.5, 1, 0]])
        if ((k + r.f) % 2) box(x, 0.35, s * 1.32, 0.9, 0.7, 0.44, '#6f5a40', { solid: 1 });
        else box(x, 0.55, s * 1.36, 0.5, 1.1, 0.4, '#5f6a64', { solid: 1 });
      return;
    }
    if (r.k === 'stair') return;
    const s = r.s,
      wall = s > 0 ? ZI : -ZI,
      cx = r.k === 'hall' ? 4.4 : r.x,
      a = r.x0 + 0.62,
      b = r.x1 - 0.62,
      z = (d) => wall - s * d; // metres from the window
    // under each window a radiator
    for (const e of r.k === 'hall' ? [-6.8, -2.3, 2.3, 6.5] : [-2.1, 2.1]) box(cx + e, 0.4, z(0.1), 1.2, 0.55, 0.1, '#a7a499');
    const wood = this.pick(WOOD),
      cloth = this.pick(['#7a4a40', '#4f6152', '#55597a', '#8a7a4e']);
    if (r.k === 'hall' || r.use === 0) {
      box(a, 0.24, z(3), 0.85, 0.42, 2, cloth, { solid: 1 });
      box(a - 0.34, 0.6, z(3), 0.2, 0.5, 2, cloth);
      box(b + 0.1, 1, z(3.4), 0.5, 2, 1.7, wood, { solid: 1 });
      for (let i = 0; i < 3; i++) box(b - 0.17, 0.5 + i * 0.55, z(3.4), 0.03, 0.04, 1.6, '#2b2118');
    }
    if (r.use === 1) {
      box(b - 0.1, 0.32, z(1.6), 1.0, 0.1, 2, '#55483a', { solid: 1 });
      box(b - 0.1, 0.47, z(1.6), 0.95, 0.2, 1.9, this.pick(['#8d8676', '#7a7f86', '#94836a']));
      box(b - 0.1, 0.6, z(0.62), 1, 0.7, 0.05, '#5a5c58');
      box(a - 0.05, 1, z(4.4), 0.6, 2, 1.3, wood, { solid: 1 });
    } else if (r.use === 2) {
      // a kitchen
      box(a - 0.08, 0.45, z(2.4), 0.6, 0.9, 3, '#b9b5a8', { solid: 1 });
      box(a - 0.06, 0.93, z(2.4), 0.64, 0.05, 3, '#5a5650');
      box(a - 0.15, 1.85, z(2.4), 0.4, 0.7, 2.6, '#c1bcab');
      box(b, 0.42, z(4.2), 0.7, 0.84, 0.7, '#d0ccbf', { solid: 1 });
      box(cx, 0.74, z(1.5), 0.8, 0.06, 1.2, wood, { solid: 1 });
      for (const e of [-0.5, 0.5]) box(cx, 0.37, z(1.5 + e), 0.7, 0.74, 0.05, wood);
    } else if (r.use === 3) {
      box(a, 0.24, z(2.2), 0.85, 0.42, 1.9, cloth, { solid: 1 });
      box(a - 0.34, 0.6, z(2.2), 0.2, 0.5, 1.9, cloth);
      box(cx, 0.36, z(1.3), 1.1, 0.06, 0.7, wood, { yaw: 0.3 });
      box(b + 0.12, 0.9, z(3), 0.4, 1.8, 1.2, wood, { solid: 1 });
      box(b - 0.1, 0.5, z(1.2), 0.5, 0.45, 0.7, '#23211f');
    } else if (r.use === 4) {
      box(b - 0.2, 0.3, z(2.6), 1.9, 0.55, 1, wood, { solid: 1, yaw: 1.4 });
      box(a, 0.42, z(3.6), 1.2, 0.05, 0.8, wood, { roll: 1.4 });
    }
    // on the wall towards the corridor: a picture that hangs crooked, and a paler square where one was
    const px = r.k === 'hall' ? 9.5 : cx + (DOOR[s > 0 ? 'f' : 'b'][r.i] > cx ? -2 : 2),
      pz = s * (CZ + TI + 0.03);
    if (this.dmg(px, y + 1.7, pz) > 0.6) this.box(px, y + 1.75, pz, 0.8, 0.6, 0.04, '#4a3a28', { roll: 0.13 }).box(px, y + 1.75, pz + s * 0.025, 0.66, 0.46, 0.02, this.pick(['#7f8f8c', '#a08a5e', '#6d7f94']), { roll: 0.13 });
    this.beam([cx, y + FH - TS, z(3)], [cx + 0.06, y + FH - TS - 0.45, z(3)], 0.03, '#1b1917');
    this.box(cx + 0.06, y + FH - TS - 0.55, z(3), 0.34, 0.2, 0.34, '#c9c5b8');
  }
  // what tells this block from the others
  dress() {
    const paint = (x, y, w, h, c) => this.box(x, y, DEEP / 2 + 0.015, w, h, 0.03, c, { ao: 1, sh: 1 });
    // the number, high up on the front
    const n = '#2c4a7c';
    for (const [x, y, w, h] of [[-19.4, 17.2, 1.5, 0.34], [-19.4, 16.1, 1.5, 0.34], [-19.4, 14.85, 1.5, 0.34], [-20, 16.65, 0.34, 1.4], [-18.8, 16, 0.34, 2.6]]) paint(x, y, w, h, n);
    if (!this.open) {
      this.box(2.1, 2.85, DEEP / 2 + 0.8, 3.6, 0.18, 1.7, '#8f8b81', { solid: 1, shell: 1, ao: 1 });
      for (const e of [-1.6, 1.6]) this.box(2.1 + e, 1.4, DEEP / 2 + 1.5, 0.16, 2.8, 0.16, '#8f8b81', { ao: 1, solid: 1 });
    }
    // balconies on the right side
    for (const f of [2, 3, 4]) {
      const x = 19.4,
        y = f * FH;
      this.box(x, y - 0.08, DEEP / 2 + 0.6, 3.4, 0.16, 1.2, '#8f8b81', { solid: 1, shell: 1, ao: 1 });
      this.box(x, y + 0.42, DEEP / 2 + 1.18, 3.4, 0.9, 0.06, ['#7f8f8c', '#8a7a5e', '#75808a'][f - 2], { solid: 1, ao: 1, kind: K.metal });
    }
    // a drain pipe down each corner
    for (const x of [-21.7, 21.7]) this.beam([x, 0.3, DEEP / 2 + 0.12], [x, 18, DEEP / 2 + 0.12], 0.12, '#5a5c58', 0, { ao: 1 });
  }
  // after the front has come down
  torn() {
    const B = this;
    this.R = rng(771);
    // slabs that hang by their bars
    for (const [x, f, l, w] of [[-6.6, 1, 1.6, 2], [-3, 2, 1.9, 2.4], [1.5, 3, 1.5, 2.2], [6, 2, 1.7, 1.9], [10.5, 3, 1.9, 2.4], [12.6, 1, 1.4, 1.8], [-7.6, 3, 1.3, 1.6]]) {
      const y = f * FH - 0.12,
        z = 5.9,
        a = this.rr(0.8, 1.3),
        E = [x + this.rr(-0.2, 0.2), y - l * Math.sin(a), z + l * Math.cos(a)];
      this.beam([x, y, z], E, 0.2, '#8f8b81', 3, { w, shell: 1, ao: 0.9 });
      for (let j = 0; j < 4; j++) B.beam([E[0] + B.rr(-w / 2, w / 2), E[1], E[2]], [E[0] + B.rr(-w / 2, w / 2), E[1] - B.rr(0.3, 0.9), E[2] + 0.2], 0.024, '#4a3529');
    }
    for (const [x, y] of [[-5, 10.2], [3.4, 6.6], [8.2, 10], [0.4, 13.6], [11.4, 6.4]]) this.wire([x, y, 5.6], [x + this.rr(-1.2, 1.2), y - this.rr(1.2, 2.6), 6.4], 0.1, 0.03, 3);
    // The heap: up to the second floor in the middle, so that people can walk down it
    this.heap(2.4, 9.6, 5.2, 3.9, '#8a8274', { ao: 0.95, sx: 1.25 });
    this.heap(-6.5, 10, 3.6, 1.9, '#7d7466', { ao: 0.95, sx: 1.3 });
    this.heap(11.4, 10, 3.8, 2.1, '#857c6e', { ao: 0.95, sx: 1.2 });
    // broken plates all over it, so that it is a heap of house and not of sand
    for (let i = 0; i < 150; i++) {
      const [cx, cz, rad, hh] = [[2.4, 9.6, 5.2, 3.9], [2.4, 9.6, 5.2, 3.9], [-6.5, 10, 3.6, 1.9], [11.4, 10, 3.8, 2.1]][i % 4],
        a = this.R() * 6.28,
        k = Math.sqrt(this.R()) * 0.98,
        x = cx + Math.cos(a) * rad * k * 1.2,
        z = cz + Math.sin(a) * rad * k,
        w = this.rr(0.5, 1.9);
      if (z < 7.4 || (Math.abs(x - 0.9) < 0.9 && i % 3)) continue;
      this.box(x, Math.max(0, this.gy(x, z)) + hh * (1 - k) + 0.1, z, w, this.rr(0.1, 0.26), w * this.rr(0.5, 0.9), ['#a59f92', '#8f8b81', '#b4ac9b', '#7d7466', '#a9b08e', '#b98f7c'][(this.R() * 6) | 0], { yaw: this.R() * 6, pitch: this.rr(-0.7, 0.7), roll: this.rr(-0.6, 0.6), ao: 0.95 });
    }
    // and all over the high one, lying on it, where they climb down
    for (let i = 0; i < 90; i++) {
      const a = this.R() * 6.28,
        q = 0.16 + 0.76 * Math.sqrt(this.R()),
        x = 2.4 + Math.cos(a) * 6.5 * q,
        z = 9.6 + Math.sin(a) * 5.2 * q,
        w = this.rr(0.5, 1.6),
        // the height of the heap here, see Bld.heap()
        y = this.gy(2.4, 9.6) - 0.15 + 3.9 * Math.pow(1 - q, 1.25) * (0.4 + 1.2 * noise(Math.cos(a) * q * 5.6 + this.seed + 2.4, Math.sin(a) * q * 5.6 + 9.6));
      if (z < 7) continue;
      this.box(x, y + 0.04, z, w, this.rr(0.08, 0.22), w * this.rr(0.5, 1), ['#a59f92', '#8f8b81', '#b4ac9b', '#7d7466', '#9c968a', '#a08474'][(this.R() * 6) | 0], { yaw: this.R() * 6, pitch: this.rr(-0.6, 0.6), roll: this.rr(-0.6, 0.6), ao: 0.95 });
    }
    // wallpaper and furniture that came with it
    for (const [x, z, c] of [[0, 13.4, '#7a4a40'], [6.4, 13, '#8fa6a8'], [-3.4, 12.6, '#b98f7c'], [9, 13.4, '#a9b08e'], [3.6, 14.4, '#8a7253']]) this.box(x, this.gy(x, z) + 0.4, z, 1.5, 0.12, 1.1, c, { yaw: this.R() * 3, pitch: this.rr(-0.5, 0.5), roll: 0.3, ao: 1 });
  }
}

let made = null;
export const house = (W) => (made ||= { shut: new House(W, false), torn: new House(W, true) });
// puts one of the two on the stage. Returns what is needed to take it away again in a moment
export function raise(st, h) {
  const W = st.W,
    cs = h.cols.map(([c, ...b]) => {
      const q = { ...c };
      W.solids.addBox(q, ...b);
      st.cols.push(q);
      return q;
    });
  for (const m of h.meshes) (m.visible = true), st.g.add(m);
  return () => {
    for (const m of h.meshes) m.visible = false;
    st.drop(...cs);
  };
}

// ---- the wall comes down ----
const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  P = new T.Vector3(),
  S1 = new T.Vector3(),
  DUST = [0.62, 0.55, 0.45];
// The front in pieces: it leans out as one wall, breaks between the floors, and lands. One draw call.
export function fall(st, h, o = {}) {
  const R = rng(5),
    g = new Geo().at(0, 0, 0);
  g.box(0, 0, 0, 1, 1, 1, '#b4ac9b');
  const L = [],
    [cx, cy, , rx, ry] = TORN;
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 12; i++) {
      const x = cx - rx + ((i + 0.5) / 12) * rx * 2,
        y = 0.6 + j * 1.75;
      if (Math.pow(Math.abs(x - cx) / rx, 3) + Math.pow(Math.abs(y - cy) / ry, 3) > 1) continue;
      if ((i % 3 === 1 && j % 2) || R() < 0.08) continue; // the windows
      L.push({ x, y, z: 7.85, w: 2.1 * (0.8 + R() * 0.3), h: 1.7 * (0.8 + R() * 0.3), d: 0.3, t: 0.15 + (7 - j) * 0.055 + Math.abs(x - cx) * 0.035 + R() * 0.12, v: [(R() - 0.5) * 1.6, 0, 0.7 + j * 0.34 + R() * 1.4], r: [0, 0, 0], s: [0.5 + R() * 1.4, (R() - 0.5) * 1.4, (R() - 0.5) * 1.6], i: j });
    }
  const mesh = new T.InstancedMesh(g.build(), st.mat, L.length);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  st.g.add(mesh);
  let t = 0;
  const step = (dt) => {
    t += dt;
    let live = 0;
    L.forEach((c, i) => {
      if (t > c.t && !c.down) {
        live++;
        c.v[1] -= 9.8 * dt;
        c.x += c.v[0] * dt;
        c.y += c.v[1] * dt;
        c.z += c.v[2] * dt;
        for (let k = 0; k < 3; k++) c.r[k] += c.s[k] * dt;
        const y = h.gy(c.x, c.z) + 0.3 + Math.max(0, 2.2 - Math.hypot((c.x - 2.4) / 1.8, c.z - 9.6) * 0.45);
        if (c.y < y) {
          c.y = y;
          c.down = true;
          c.r[0] = Math.PI / 2 + (R() - 0.5) * 0.7;
          if (i % 2) puff(st, h, c.x, c.y, c.z, 1);
          o.land && o.land(c);
        }
      } else if (!c.down) live++;
      const p = h.w(c.x, c.y, c.z);
      E.set(c.r[0], h.yaw + c.r[1], c.r[2], 'YXZ');
      mesh.setMatrixAt(i, M.compose(P.set(...p), Q.setFromEuler(E), S1.set(c.w, c.h, c.d)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    return !live;
  };
  step(0);
  st.moves.push(step);
}
export function puff(st, h, x, y, z, k = 1, col = DUST, up = 1) {
  const p = h.w(x, y, z);
  st.fx.emit(p[0], p[1], p[2], rr(-1.4, 1.4) * k, rr(0.2, 1.8) * up, rr(-1.4, 1.4) * k - 1.2 * k, 1.1 * k, rr(3, 5.5) * k, rr(2.6, 5.5), col, col, 0.5, { drag: 1.3, g: -0.05, wind: 0.5, fade: 0.06 });
}

// The lowest pair of flights. The landing between them hangs by its bars. Returns what is needed to bring it down.
export function lowest(st, h, gone) {
  const C = '#5d5952',
    g = new Geo().at(0, 0, 0),
    cs = [],
    k = 9,
    L = -6.3,
    H = FH / 2,
    solid = (x, y, z, w, hh, d) => cs.push(st.solid(...h.w(x, y, z), w, hh, d, h.yaw));
  const fl = (x, za, ya, zb, yb) => {
    for (let i = 0; i < k; i++) g.box(x, ya + ((yb - ya) * (i + 1)) / k - 0.14 - H, za + ((zb - za) * (i + 0.5)) / k, 1.9, 0.28, Math.abs(zb - za) / k + 0.01, i % 2 ? C : '#55514a');
    if (!gone) for (let i = 0; i < 4; i++) solid(x, Math.max(0, ya + ((yb - ya) * (i + 0.5)) / 4 - 0.35), za + ((zb - za) * (i + 0.5)) / 4, 1.9, 0.62, Math.abs(zb - za) / 4);
  };
  fl(-2.95, WELL, FH, L, H);
  fl(2.95, L, H, WELL, 0);
  g.box(0, -0.1, (-ZI + L) / 2, 7.84, 0.2, L + ZI, '#6a655c');
  if (!gone) solid(0, H - 0.2, (-ZI + L) / 2, 7.84, 0.2, L + ZI);
  // the crack, and the bars it hangs by
  g.box(-0.4, 0.012, -6.95, 0.12, 0.02, 1.3, '#0f0d0c');
  g.box(0.5, 0.012, -7.2, 1.6, 0.02, 0.09, '#0f0d0c');
  for (const x of [-1.7, -0.6, 0.6, 1.7]) g.cyl(x, 0.75, -7.55, 0.016, 1.5, '#5a3322', 6);
  const m = st.mesh(g, [...h.w(0, H, 0), h.yaw]);
  m.inside = 1; // left out when the house is shown as a plan
  const heap = () => {
    const q = new Geo().at(0, 0, 0),
      R = rng(8);
    for (let i = 0; i < 46; i++) {
      const a = 0.2 + R() * 0.9;
      q.box(R() * 6.6 - 3.3, 0.1 + R() * R() * 1.3, -7.4 + R() * 4.6, a * 1.5, a * 0.35, a, i % 3 ? C : '#6a655c', 1, 1, a * (R() - 0.5), a * (R() - 0.5));
    }
    st.mesh(q, [...h.w(0, 0, 0), h.yaw]);
    st.solid(...h.w(0, 0, -5.4), 5.6, 0.9, 3.6, h.yaw);
  };
  if (gone) {
    m.visible = false;
    heap();
    return null;
  }
  return () => {
    st.drop(...cs);
    let t = 0;
    const y = m.position.y;
    st.moves.push((dt) => {
      t += dt;
      m.position.y = y - 4.9 * t * t;
      m.rotation.z = t * 0.5;
      m.rotation.x = t * 0.25;
      for (let i = 0; i < 2; i++) puff(st, h, rr(-3, 3), rr(0, 2.4), rr(-7, -2.5), 0.45, [0.07, 0.064, 0.055]);
      if (t < 0.6) return false;
      m.visible = false;
      heap();
      return true;
    });
  };
}

// ---- the yard ----
// Things to hide behind on the way over, seen from the house: the foot of the heap, a burnt bus, a wall, a shed, and the cellar.
export const LAMP = [-8.2, 3.15, 39.3];
export function yard(st, h) {
  const g = new Geo(),
    put = (x, y, z, w, hh, d, c, o = {}) => {
      const p = h.w(x, 0, z),
        y0 = (o.y ?? st.h(p[0], p[2])) + y;
      g.at(p[0], y0, p[2], h.yaw + (o.yaw || 0), o.pitch || 0, o.roll || 0).box(0, 0, 0, w, hh, d, c, o.tx ?? 1, o.tz ?? 1);
      if (o.solid) st.solid(p[0], y0 - hh / 2, p[2], w, hh, d, h.yaw + (o.yaw || 0));
    };
  // the bus, across the way
  const bus = (x, z, yaw) => {
    const c = '#6d5a3c',
      co = Math.cos(yaw),
      si = Math.sin(yaw),
      q = (a, y, e, w, hh, d, col, s) => put(x + a * co + e * si, y, z - a * si + e * co, w, hh, d, col, { yaw, solid: s });
    q(0, 0.62, 0, 2.5, 0.3, 9, '#241f1c', 1);
    q(0, 2.85, 0, 2.5, 0.12, 9, c, 1);
    for (const s of [-1, 1]) {
      q(s * 1.22, 1.2, 0, 0.08, 0.95, 9, s < 0 ? c : '#5d4a34', 1);
      for (let i = 0; i < 6; i++) q(s * 1.22, 2.2, -4.4 + i * 1.76, 0.08, 1.25, 0.14, c);
      for (const e of [-2.9, 2.9]) q(s * 1.02, 0.45, e, 0.34, 0.85, 0.85, '#1b1816');
    }
    for (let i = 0; i < 4; i++) q(-0.7, 1.2, -3 + i * 1.7, 0.6, 0.8, 0.12, '#38322b');
    q(0, 1.4, 0, 2.2, 1.6, 8.6, '#1d1a18'); // burnt out: you cannot see through it
  };
  bus(-1.4, 20.2, 0.08);
  // a wall with a gap, that was going to be a playground
  for (const [z, l, hh] of [[26.3, 2.4, 1.5], [29.4, 3.4, 1.9]]) put(-3.6, hh / 2, z, 0.34, hh, l, '#9b9486', { solid: 1 });
  put(-3.6, 1.0, 27.8, 0.34, 0.5, 0.6, '#9b9486', { solid: 1 });
  // the slide and the swings
  put(6, 1.3, 27, 0.7, 0.08, 3.6, '#9c4a35', { pitch: 0.55 });
  put(6, 1.2, 28.9, 0.8, 2.4, 0.08, '#5a5c58');
  for (const x of [9.4, 12.6]) for (const s of [-1, 1]) put(x, 1.25, 23 + s * 0.6, 0.08, 2.7, 0.08, '#4f6b86', { pitch: s * 0.4 });
  put(11, 2.5, 23, 3.4, 0.08, 0.08, '#4f6b86');
  put(10.6, 1.2, 23, 0.02, 2.4, 0.02, '#2b2118');
  put(10.6, 0.5, 23.05, 0.5, 0.05, 0.2, '#2b2118', { roll: 0.3 });
  // the shed for the bins
  for (const x of [-7.3, -3.5]) put(x, 1.2, 34, 0.2, 2.4, 3, '#8d8576', { solid: 1 });
  put(-5.4, 1.2, 35.4, 4, 2.4, 0.2, '#7f7768', { solid: 1 });
  put(-5.4, 2.48, 34, 4.4, 0.14, 3.4, '#5f5c56', { solid: 1, roll: 0.03 });
  for (const x of [-6.4, -5.4]) put(x, 0.55, 34.9, 0.7, 1.1, 0.7, '#4f6152', { solid: 1 });
  // the way down to the cellar: a hood of concrete with a lamp
  const [lx, , lz] = LAMP;
  put(lx - 1.6, 1.35, lz + 1.2, 0.35, 2.7, 3.4, '#a09a8c', { solid: 1 });
  put(lx + 1.6, 1.35, lz + 1.2, 0.35, 2.7, 3.4, '#a09a8c', { solid: 1 });
  put(lx, 2.8, lz + 1.1, 3.9, 0.25, 3.9, '#8f8b81', { solid: 1, roll: 0.02 });
  put(lx, 1.3, lz + 2.8, 3, 2.6, 0.1, '#0d0c0c');
  put(lx, 0.02, lz + 1.4, 2.8, 0.05, 2.8, '#171513');
  put(lx, 2.98, lz - 0.82, 0.3, 0.26, 0.16, '#cfe0ff');
  // rows of kerb, a lamp post on its side, rubbish
  for (let i = 0; i < 9; i++) put(-17 + i * 4.4, 0.06, 17.2, 4.2, 0.2, 0.22, '#96928a', { yaw: (i % 3) * 0.02 });
  put(16, 0.35, 18.5, 0.16, 0.16, 7, '#5a5c58', { yaw: 1.1, pitch: 0.05 });
  const R = rng(12);
  for (let i = 0; i < 170; i++) {
    const k = 0.08 + R() * 0.4,
      z = 9 + R() * R() * 26;
    put(-20 + R() * 42, k * 0.12, z, k * 1.7, k * 0.45, k, JUNK[(R() * 5) | 0], { yaw: R() * 6, pitch: R() * 0.6 - 0.3, roll: R() * 0.6 - 0.3 });
  }
  st.mesh(g);
}
