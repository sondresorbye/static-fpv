// The place of The Long Wire: a strip of wood with a brick barn that has been hit, a palisade of logs, and the forester's house behind it.
// Everything lies along a line to the north, world z falling: field, wood edge at -838, barn -902, palisade -921, house -946.
// The idea of it: THE NARROW WAY IS THE STRAIGHT WAY. Each wall has a wide opening that costs the fiber corners and a tight one that costs nothing.
// Built like the tower in towerhouse.js: once, and kept. Used by the mission (wire.js) and by the test under Practice (wiretest.js).
import { PAT as K } from '../ruins.js';
import { Kept, raise } from './towerhouse.js';
import { rng, lerp } from '../util.js';
export const BARN = { x: -270, z: -902, w: 14, d: 9, h: 4.4 },
  FENCE = { x: -266, z: -921, gap: 1.35, half: 22, h: 3.7 },
  HOUSE = { x: -264, z: -946, w: 15, d: 11, fh: 3.1 };
// The openings of the straight way, in the order they are flown, world places. y is the middle of what is free, above the ground there: the buildings stand a little higher than the ground outside. n: heading to the north through it
export const WAY = [
  { id: 'window', x: BARN.x + 3.6, y: 2.27, z: BARN.z + BARN.d / 2, w: 1.5, h: 1.26 },
  { id: 'gap', x: FENCE.x, y: 1.6, z: FENCE.z, w: FENCE.gap, h: 3.2 },
  { id: 'door', x: HOUSE.x - 4.6, y: 1.39, z: HOUSE.z + HOUSE.d / 2, w: 1.5, h: 2.18 },
];
// the jammer upstairs, in the frame of the house
export const RACK = { x: 5, y: HOUSE.fh, z: 2.9 };
export const rack = () => ({ x: HOUSE.x + RACK.x, y: house.y + RACK.y + 0.9, z: HOUSE.z + RACK.z });
const T0 = 0.3,
  BRICK = '#7a5142',
  LOG = '#6d5a44',
  WOOD = ['#6f5a42', '#7d6a50', '#5d4c3a', '#84745c'],
  JUNK = ['#7f7a70', '#8f8a7e', '#6b6359', '#6f5a42'];

class Barn extends Kept {
  make() {
    const { w, d, h } = BARN,
      X = w / 2,
      Z = d / 2 - T0 / 2,
      A = (c, ext) => ({ col: c, kind: K.brick, ext }),
      out = A(BRICK, 1),
      inn = A('#6a4a3d'),
      r = this.room(0, -X, X, -d / 2, d / 2, {});
    this.fh = 9;
    // the roof and one corner are gone
    this.hole(-5.6, 4.6, 3.2, 2.6, 2.2, 3, { lit: 1 }).hole(5.8, 5, -3.6, 3, 2.4, 2.4, { lit: 1 }).hole(0.5, 5.4, 0, 2, 1.6, 6, { lit: 1 });
    this.light(r, 0, 5.2, 0, 0, 0, 26, 0.9);
    // south: a wide gate to the left, and one window to the right. North: only the small door, and it is in line with the window
    const S = [[-5.4, -2.1, 0, 3], [2.85, 4.35, 1.05, 2.42]],
      N = [[2.9, 4.4, 0, 2.35], [-5.2, -4.2, 1.3, 2.3]];
    this.panel({ ax: 'z', c: Z, u0: -X, u1: X, v0: -0.4, v1: h, t: T0, A: out, B: inn, ops: S, E: BRICK, rim: 1 });
    this.panel({ ax: 'z', c: -Z, u0: -X, u1: X, v0: -0.4, v1: h, t: T0, A: inn, B: out, ops: N, E: BRICK, rim: 1 });
    for (const s of [-1, 1]) this.panel({ ax: 'x', c: s * (X - T0 / 2), u0: -d / 2, u1: d / 2, v0: -0.4, v1: h, t: T0, A: s > 0 ? out : inn, B: s > 0 ? inn : out, ops: s < 0 ? [[-1.4, 0.2, 1.3, 2.4]] : [], E: BRICK, rim: 1 });
    // the wall inside: whoever takes the gate has to go round it, and so does the fiber
    this.panel({ ax: 'x', c: 0.9, u0: -2.5, u1: d / 2 - T0, v0: 0, v1: 3.6, t: 0.2, A: inn, B: inn, E: BRICK, rim: 1 });
    // planks nailed over the north window
    for (let i = 0; i < 4; i++) this.box(-4.7, 1.42 + i * 0.25, -Z + 0.2, 1.4, 0.18, 0.05, this.pick(WOOD), { roll: this.rr(-0.06, 0.06), solid: !i, kind: K.plank });
    this.solid(-4.7, 1.2, -Z, 1.1, 1.2, 0.2);
    // what is left of the roof: beams, one of them down
    for (const x of [-4.2, -1.2, 1.9, 5]) {
      if (x < 4) this.beam([x, h + 0.05, -d / 2], [x, h + 0.05, d / 2], 0.2, this.pick(WOOD), 3, { shell: 1 });
      else this.beam([x, h, d / 2 - 0.3], [x + 1.2, 0.2, -1.2], 0.2, this.pick(WOOD), 5, { shell: 1 });
    }
    // floor, straw, rubble
    this.box(0, -0.2, 0, w - 0.4, 0.4, d - 0.4, '#5d5547', { shell: 1, solid: 1, kind: K.floor });
    this.heap(-5.6, 2.8 - 0.4, 1.3, 0.7, '#76503f', { y: -0.05 });
    this.heap(5.9, -3, 1.2, 0.6, '#76503f', { y: -0.05 });
    for (const [x, z, q] of [[-3.2, -3.2, 0.1], [-2, -3.3, -0.05], [-2.6, -3.2, 0.2]]) this.box(x, q === 0.2 ? 0.95 : 0.35, z, 1.15, 0.6, 0.7, '#a08d55', { yaw: q, solid: 1, kind: K.plank });
    this.scrap(-1, 0, 1, 26, 3.6, JUNK);
    this.scrap(3.6, 0, 0, 12, 1.8, JUNK);
    for (const [x, z] of [[-7.6, 1], [7.7, -3.4], [-4.6, 5.6], [6, 5.4]]) this.scrap(x, this.gy(x, z), z, 8, 1, ['#76503f', '#7f7a70']);
  }
}
class Palisade extends Kept {
  make() {
    const F = FENCE,
      n = Math.round(F.half / 0.3);
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const x = s * (F.gap / 2 + 0.15 + i * 0.3),
          g = this.gy(x, 0),
          h = F.h + this.rr(-0.25, 0.2);
        this.cyl(x, g + h / 2 - 0.2, this.rr(-0.03, 0.03), 0.15, h + 0.4, i ? this.pick([LOG, '#5f4f3d', '#77644c']) : '#8a7a62', { seg: 7, r2: 0.12 });
        if (i % 8 === 0) {
          const q = Math.min(8, n - i) * 0.3,
            c = s * (F.gap / 2 + i * 0.3 + q / 2);
          this.solid(c, this.gy(c, 0) - 1, 0, q, F.h + 1, 0.3);
          for (const y of [1, 2.9]) this.box(c, g + y, -0.19, q, 0.12, 0.09, this.pick(WOOD), { shell: 1 });
        }
      }
    // struts behind it, and wire on the top
    for (let x = -F.half + 2; x < F.half; x += 4) if (Math.abs(x) > 1.6) this.beam([x, this.gy(x, 0) + 2.6, -0.2], [x, this.gy(x, -1.7), -1.7], 0.14, LOG, 3, { shell: 1 });
    for (const s of [-1, 1]) this.wire([s * 0.8, F.h + 0.35, 0], [s * F.half, F.h + 0.2, 0], 0.15, 0.025, 14, '#3a332c');
  }
}
class House extends Kept {
  make() {
    const { w, d, fh } = HOUSE,
      X = w / 2,
      D = d / 2,
      t = 0.26,
      Zi = D - t,
      Xi = X - t,
      ext = { col: '#6c5b47', kind: K.plank, ext: 1 },
      pap = { col: '#9aa08a', kind: K.paper },
      pai = { col: '#a9a48f', kind: K.paint, v0: 0 },
      pan = { col: '#8d7a5e', kind: K.plank },
      R0 = (...a) => this.room(0, ...a, {}),
      R1 = (...a) => this.room(1, ...a, {});
    this.fh = fh;
    // Ground floor: the hall behind the front door with the stairs straight ahead, and two rooms to the east. Upstairs: the landing, and one big room
    const hall = R0(-Xi, -2.6, -Zi, Zi),
      east = R0(-2.6, Xi, 0, Zi),
      back = R0(-2.6, Xi, -Zi, 0),
      up = R1(-Xi, -2.6, -Zi, Zi),
      big = R1(-2.6, 2, -Zi, Zi),
      far = R1(2, Xi, -Zi, Zi);
    this.light(hall, -4.6, 1.2, D, 0, -1, 3.4, 1.1);
    this.light(east, 2.4, 1.6, D, 0, -1, 2, 1);
    this.light(back, X, 1.4, -2.4, -1, 0, 7, 1);
    this.light(far, 5.8, 5.6, 2.6, 0, -1, 7, 0.9);
    this.light(big, 2, 4.4, 0.6, -1, 0, 3, 0.9);
    this.light(up, -X, 4.8, 2.6, 1, 0, 1.3, 1);
    // a shell has been through the roof in the south east, and another took the wall of the back room
    this.hole(5.6, 6.3, 3.4, 2, 1.5, 1.9, { lit: 0.8 }).hole(X, 1.3, -2.5, 1.2, 1.55, 1.9, { lit: 0.8 });
    // outer walls: both floors in one
    const V = [-0.5, 2 * fh],
      win = (a, y = 1) => [a - 0.6, a + 0.6, y, y + 1.2];
    this.panel({ ax: 'z', c: D - t / 2, u0: -X, u1: X, v0: V[0], v1: V[1], t, A: ext, B: pap, ops: [[-5.35, -3.85, 0, 2.3], win(2.4), win(-1), win(-4.6, fh + 1), win(0, fh + 1), win(4, fh + 1)], vs: [fh], rim: 1 });
    this.panel({ ax: 'z', c: -D + t / 2, u0: -X, u1: X, v0: V[0], v1: V[1], t, A: pap, B: ext, ops: [win(1.5), win(0.5, fh + 1), win(5.4, fh + 1)], vs: [fh], rim: 1 });
    this.panel({ ax: 'x', c: X - t / 2, u0: -D, u1: D, v0: V[0], v1: V[1], t, A: ext, B: pap, ops: [win(2.6, fh + 1)], vs: [fh], rim: 1 });
    this.panel({ ax: 'x', c: -X + t / 2, u0: -D, u1: D, v0: V[0], v1: V[1], t, A: pap, B: ext, ops: [win(2.6, fh + 1), win(2.6)], vs: [fh], rim: 1 });
    // boards over the windows. The one by the door on the ground floor is open, and so narrow at the bars that nothing goes in
    const boards = (ax, c, u, y) => {
      for (let i = 0; i < 6; i++) {
        const q = this.rr(-0.05, 0.05),
          o = { shell: 1, kind: K.plank, sh: this.rr(0.8, 1.1) };
        ax === 'z' ? this.box(u, y + 0.1 + i * 0.205, c, 1.5, 0.185, 0.05, this.pick(WOOD), { ...o, roll: q }) : this.box(c, y + 0.1 + i * 0.205, u, 0.05, 0.185, 1.5, this.pick(WOOD), { ...o, pitch: q });
      }
      ax === 'z' ? this.solid(u, y, c, 1.4, 1.2, 0.1) : this.solid(c, y, u, 0.1, 1.2, 1.4);
    };
    for (const [u, y] of [[2.4, 1], [-1, 1], [-4.6, fh + 1], [0, fh + 1], [4, fh + 1]]) boards('z', D + 0.04, u, y);
    for (const [u, y] of [[1.5, 1], [0.5, fh + 1], [5.4, fh + 1]]) boards('z', -D - 0.04, u, y);
    boards('x', X + 0.04, 2.6, fh + 1);
    boards('x', -X - 0.04, 2.6, fh + 1);
    boards('x', -X - 0.04, 2.6, 1);
    // inside, ground floor
    this.panel({ ax: 'x', c: -2.6, u0: -Zi, u1: Zi, v0: 0, v1: fh - 0.24, t: 0.16, A: pai, B: pai, ops: [[1.4, 2.9, 0, 2.2]], rim: 1 });
    this.panel({ ax: 'z', c: 0, u0: -2.52, u1: Xi, v0: 0, v1: fh - 0.24, t: 0.16, A: pap, B: pap, ops: [[3.4, 4.8, 0, 2.2]], rim: 1 });
    // the floor between, with the hole over the stairs
    const sl = (x0, x1, z0, z1) => this.panel({ ax: 'y', c: fh - 0.12, u0: x0, u1: x1, v0: z0, v1: z1, t: 0.24, A: { col: '#7a6850', kind: K.plank }, B: { col: '#a39c8a', kind: K.ceil }, rim: 1 });
    sl(-Xi, Xi, 0.4, Zi);
    sl(-2.6, Xi, -Zi, 0.4);
    sl(-Xi, -5.9, -Zi, 0.4);
    sl(-5.9, -2.6, -Zi, -3.9);
    // straight stairs, up to the north
    const n = 13,
      za = 0.9,
      zb = -3.9;
    for (let i = 0; i < n; i++) {
      const y = (fh * (i + 1)) / n,
        z = lerp(za, zb, (i + 0.5) / n);
      this.box(-4.25, y - 0.05, z, 3.1, 0.1, (za - zb) / n + 0.05, '#7a6246', { shell: 1, kind: K.plank });
      this.box(-4.25, y - 0.17, z + (za - zb) / n / 2, 3.1, 0.24, 0.03, '#66523b', { shell: 1 });
    }
    for (let i = 0; i < 6; i++) this.solid(-4.25, lerp(0, fh, i / 6), lerp(za, zb, (i + 0.5) / 6), 3.1, fh / 6, (za - zb) / 6);
    this.solid(-4.25, -0.2, za - 2.4, 3.1, 0.2, 4.8);
    // upstairs: the wall between the landing and the room, with one door, near the top of the stairs
    this.panel({ ax: 'x', c: -2.2, u0: -Zi, u1: Zi, v0: fh, v1: 2 * fh - 0.1, t: 0.16, A: pai, B: pai, ops: [[-5.1, -3.7, fh, fh + 2.2]], rim: 1, whole: 1 });
    // and the wall to the inner room, with the door in the middle
    this.panel({ ax: 'x', c: 2, u0: -Zi, u1: Zi, v0: fh, v1: 2 * fh - 0.1, t: 0.16, A: pap, B: pap, ops: [[-0.2, 1.2, fh, fh + 2.2]], rim: 1 });
    // a rail at the hole
    for (const [a, b] of [[[-5.95, fh + 0.9, 0.45], [-2.7, fh + 0.9, 0.45]], [[-5.95, fh + 0.9, 0.45], [-5.95, fh + 0.9, -3.8]]]) this.beam(a, b, 0.07, '#5a4835', 1, { shell: 1 });
    for (const [x, z] of [[-5.95, 0.45], [-4.4, 0.45], [-2.8, 0.45], [-5.95, -1.6], [-5.95, -3.8]]) this.box(x, fh + 0.45, z, 0.07, 0.9, 0.07, '#5a4835', { shell: 1 });
    // ceiling of the top floor and the roof
    this.panel({ ax: 'y', c: 2 * fh - 0.02, u0: -Xi, u1: Xi, v0: -Zi, v1: Zi, t: 0.16, A: pan, B: { col: '#a39c8a', kind: K.ceil }, rim: 1 });
    this.panel({ ax: 'y', c: -0.1, u0: -Xi, u1: Xi, v0: -Zi, v1: Zi, t: 0.2, A: { col: '#75634a', kind: K.plank }, B: pan, whole: 1 });
    this.roof();
    this.dress();
  }
  roof() {
    const { w, d, fh } = HOUSE,
      y0 = 2 * fh + 0.02,
      rise = 3.2,
      n = 9,
      l = Math.hypot(d / 2 + 0.6, rise),
      a = Math.atan2(rise, d / 2 + 0.6);
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const x = lerp(-w / 2, w / 2, (i + 0.5) / n);
        for (let j = 0; j < 4; j++) {
          const f = (j + 0.5) / 4,
            z = s * (d / 2 + 0.6) * (1 - f),
            y = y0 + rise * f;
          if (Math.hypot(x - 5.6, z - 3.4) < 2) continue; // where the shell went in
          this.box(x, y, z, w / n + 0.3, 0.07, l / 4 + 0.08, this.pick(['#5d4a42', '#67534a', '#54463f']), { shell: 1, pitch: s * a, kind: K.metal, sh: this.rr(0.8, 1.05) });
          if (i % 3 === 1) this.solid(x, y - 0.35, z, (w / n) * 3, 0.7, (d / 2 + 0.6) / 4);
        }
      }
    for (const s of [-1, 1])
      for (let j = 0; j < 6; j++) {
        const y = y0 + (rise * j) / 6;
        this.box(s * (w / 2 - 0.1), y + 0.26, 0, 0.12, 0.54, (d + 1.1) * (1 - (j + 0.5) / 6), '#665642', { shell: 1, kind: K.plank });
      }
    this.box(-1.4, y0 + rise + 0.3, -0.9, 0.8, 1.9, 0.8, '#7a5142', { shell: 1, kind: K.brick, solid: 1 });
  }
  dress() {
    const { fh } = HOUSE,
      box = (...a) => this.box(...a);
    // the front door hangs open, inwards
    box(-5.42, 1.12, 4.35, 0.05, 2.2, 1.35, '#4f5f55', { shell: 1, yaw: -0.12, solid: 1, kind: K.plank });
    // step
    box(-4.6, -0.1, 6.1, 2.2, 0.24, 1.1, '#77736a', { shell: 1 });
    // hall
    box(-7.0, 0.95, 4, 0.35, 1.9, 1.1, this.pick(WOOD), { shell: 1, solid: 1, kind: K.plank });
    box(-3, 0.42, 4.4, 0.45, 0.45, 0.45, this.pick(WOOD), { solid: 1 });
    // kitchen
    box(0.4, 0.74, 3.6, 1.5, 0.06, 0.9, '#8a7658', { solid: 1, kind: K.plank });
    for (const a of [-0.65, 0.65]) for (const b of [-0.35, 0.35]) box(0.4 + a, 0.36, 3.6 + b, 0.07, 0.72, 0.07, '#6a563d');
    box(6.8, 0.45, 2.4, 0.7, 0.9, 2.2, '#a9a598', { shell: 1, solid: 1 });
    box(-1.7, 0.95, 0.5, 1.1, 1.9, 0.5, this.pick(WOOD), { shell: 1, solid: 1, kind: K.plank });
    // back room: beds of the crew
    for (const x of [-1.4, 1.2]) {
      box(x, 0.35, -4.2, 0.9, 0.12, 1.9, '#5a4835', { solid: 1 });
      box(x, 0.47, -4.2, 0.86, 0.14, 1.85, x < 0 ? '#5f6552' : '#7a6c55');
    }
    this.heap(6.2, -2.4, 1.3, 0.6, '#6d5f4d', { y: 0 });
    // Upstairs: the things of whoever runs it
    box(-0.4, fh + 0.74, 4.5, 2.2, 0.06, 0.9, '#8a7658', { solid: 1, kind: K.plank });
    box(-0.7, fh + 0.98, 4.6, 0.6, 0.42, 0.06, '#1d211f', { yaw: 0.2 });
    box(0.1, fh + 0.98, 4.6, 0.6, 0.42, 0.06, '#1d211f', { yaw: -0.15 });
    box(1.4, fh + 0.45, -4.4, 0.9, 0.9, 1.3, '#5d6450', { shell: 1, solid: 1 });
    for (const [x, z, y] of [[6.6, -0.8, 0], [6.6, -1.6, 0], [6.5, -1.2, 0.5]]) box(x, fh + y + 0.25, z, 0.8, 0.5, 0.7, '#55604a', { shell: 1, solid: 1, yaw: this.rr(-0.1, 0.1) });
    this.scrap(5.4, fh, 3.2, 26, 1.7, JUNK);
    this.scrap(0, fh, -0.5, 14, 3, JUNK, { sz: 1.2 });
    this.scrap(-4.6, 0, 3.4, 9, 1.2, JUNK);
    this.scrap(3, 0, 2, 14, 2.4, JUNK);
    // what they have pulled in: cables from the jammer along the floor, out of the window
    this.wire([RACK.x, fh + 0.1, RACK.z + 0.5], [2.5, fh + 0.04, 0.6], 0.03, 0.05, 7, '#1a1a18');
    this.wire([RACK.x, fh + 0.1, RACK.z + 0.3], [6.2, fh + 0.04, -1.2], 0.03, 0.05, 5, '#1a1a18');
    this.wire([RACK.x + 0.2, fh + 1.9, RACK.z], [5.6, 2 * fh, 3.4], -0.1, 0.04, 6, '#1a1a18');
  }
}
let barn, fence, house;
export function site(st) {
  const W = st.W;
  if (!house) {
    barn = new Barn(W, { x: BARN.x, z: BARN.z, w: BARN.w, d: BARN.d, seed: 811, name: 'barn' });
    fence = new Palisade(W, { x: FENCE.x, z: FENCE.z, w: 1, d: 1, seed: 57, name: 'palisade', base: W.height(FENCE.x, FENCE.z) });
    house = new House(W, { x: HOUSE.x, z: HOUSE.z, w: HOUSE.w, d: HOUSE.d, fh: HOUSE.fh, seed: 1906, name: 'house' });
  }
  fell(st, (t, r) => {
    const n = (o, w, d, m) => Math.abs(t.x - o.x) < w / 2 + m && Math.abs(t.z - o.z) < d / 2 + m;
    return Math.hypot(t.x - BIG.x, t.z - BIG.z) < 7 || Math.hypot(t.x - BACK[0][0], t.z - BACK[0][1]) < 5 || n(BARN, BARN.w, BARN.d, 2.4) || n(HOUSE, HOUSE.w, HOUSE.d, 3) || n(FENCE, FENCE.half * 2, 1, 1.2) || lane(t) < (t.z > -884 ? 1.15 : 1.6) + r;
  });
  for (const o of [BARN, HOUSE]) W.clearing(o.x, o.z, Math.hypot(o.w, o.d) / 2 + 1);
  for (const h of [barn, fence, house]) raise(st, h);
  return { barn, fence, house };
}
// The way through the wood: it bends round what stands there, and there is always more than a metre on each side
export const PATH = [[-269, -836], [-267.6, -848], [-271, -860], [-266.8, -873]];
// how far a tree is from the lines between the openings: nobody has to guess whether there is room
// and the way behind the house, to the big jammer
export const BACK = [[-262, -962], [-262, -974], [-266.5, -988], [-261, -1003], [-263, -1018]],
  BIG = { x: -263, z: -1031 };
function lane(t) {
  return Math.min(along(t, BACK), front(t));
}
function front(t) {
  const L = [...PATH, [WAY[0].x, WAY[0].z + 7], [WAY[0].x, WAY[0].z], [WAY[0].x, BARN.z - 8], [WAY[1].x, WAY[1].z], [WAY[2].x, WAY[2].z + 9], [WAY[2].x, WAY[2].z]];
  return along(t, L);
}
function along(t, L) {
  let b = 99;
  for (let i = 1; i < L.length; i++) {
    const [a, c] = L[i - 1],
      [e, f] = L[i],
      q = (e - a) ** 2 + (f - c) ** 2 || 1,
      k = Math.max(0, Math.min(1, ((t.x - a) * (e - a) + (t.z - c) * (f - c)) / q));
    b = Math.min(b, Math.hypot(t.x - a - (e - a) * k, t.z - c - (f - c) * k));
  }
  return b;
}
// Trees that stand in the way are gone from the lists and the pictures while the stage is up. out(t, r) says which
export function fell(st, out) {
  const W = st.W,
    v = W.veg,
    gone = new Set(),
    back = [];
  for (const [k, a] of W.trunks.m) {
    const l = a.filter((t) => !out(t, t.cr && t.cy - t.ch < t.y + 2.4 ? t.cr * 0.75 + (t.z < -876 && t.z > -897 ? 1.6 : 0) : t.r || 0) || (gone.add(t.x.toFixed(2) + ',' + t.z.toFixed(2)), false));
    if (l.length < a.length) back.push([k, a]), W.trunks.m.set(k, l);
  }
  const far = v.farMesh && v.farMesh.geometry.attributes.iP,
    hid = [];
  v.items.forEach((t, i) => {
    if (!gone.has(t.x.toFixed(2) + ',' + t.z.toFixed(2)) && !out(t, 0)) return;
    hid.push([i, v.mats.slice(i * 16, i * 16 + 16), far && far.array[i * 4 + 1]]);
    v.mats.fill(0, i * 16, i * 16 + 15);
    v.mats[i * 16 + 13] = -900;
    if (far) far.array[i * 4 + 1] = -900;
  });
  if (far) far.needsUpdate = true;
  st.undo.push(() => {
    for (const [k, a] of back) W.trunks.m.set(k, a);
    for (const [i, m, y] of hid) {
      v.mats.set(m, i * 16);
      if (far) far.array[i * 4 + 1] = y;
    }
    if (far) far.needsUpdate = true;
  });
}
