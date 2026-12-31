// The place of The Long Wire: a strip of wood with a brick barn that has been hit, a palisade of logs, and the forester's house behind it.
// Everything lies along a line to the north, world z falling: field, wood edge at -838, three stacks of timber, barn -902, palisade -921, house -940 to -980.
// The idea of it: THE NARROW WAY IS THE STRAIGHT WAY. Each wall has a wide opening that costs the fiber corners and a tight one that costs nothing.
// Built like the tower in towerhouse.js: once, and kept. Used by the mission (wire.js) and by the test under Practice (wiretest.js).
import { PAT as K } from '../ruins.js';
import { Kept, raise } from './towerhouse.js';
import { rng, lerp } from '../util.js';
export const BARN = { x: -270, z: -902, w: 14, d: 9, h: 4.4 },
  FENCE = { x: -266, z: -921, gap: 2, half: 22, h: 3.7 },
  HOUSE = { x: -264, z: -960.5, w: 15, d: 40, fh: 3.1 };
// three stacks of timber in the wood with room for a drone between them: x, z. And how wide and high that is
export const GATES = [[-268.2, -845], [-270.4, -858], [-267.2, -871]],
  GATE = { w: 2.3, h: 2.4 };
// a wider one in the field, in front of the second truck: whoever goes straight through it is lined up. And three in the wood behind the house, where the smoke is
export const FIELD = [[-235.7, -770]],
  FIELDGATE = { w: 3.4, h: 3.4 },
  SMOKED = [[-267.5, -1011], [-275.5, -1024], [-285.5, -1036]],
  SMOKER = { x: -291, z: -1047, yaw: 0.5 };
// the way the old thread goes: x, z, metres over the ground
export const THREAD = [[-262, -991, 1.5], [-262.3, -1001, 1.5], ...SMOKED.map(([x, z]) => [x, z, 1.35]), [-289.6, -1043.4, 1.5]];
// In the frame of the house. DOORS: the openings of the one line through it, x, z, width, height. The first two are on the ground, the others upstairs
const DOORS = [{ x: -4.6, z: 20, w: 2, h: 2.4 }, { x: -4.1, z: 14, w: 2.2, h: 2.4 }, { x: -3.7, z: 0.5, w: 2, h: 2.35 }, { x: -1.3, z: -5, w: 1.75, h: 2.35 }, { x: -2.9, z: -10.5, w: 1.5, h: 2.35 }, { x: -0.6, z: -15.2, w: 1.45, h: 2.35 }],
  STAIRS = { x: -4.1, w: 3.2, z0: 9.8, z1: 3.6 },
  SHUT = -2.3; // the wall between the hall and what is shut
export const LAMPS = [[-4.1, 2.6, 16.6], [-3.8, HOUSE.fh + 2.6, 2.2], [-0.5, HOUSE.fh + 2.6, -7.8], [1.2, HOUSE.fh + 2.6, -17.2]];
// the jammer upstairs, in the frame of the house: in the far corner to the right of the last door. Whoever only goes straight on hits the wall. yaw: it looks at the door
export const RACK = { x: 5.4, y: HOUSE.fh, z: -18, yaw: -0.95 };
export const rack = () => ({ x: HOUSE.x + RACK.x, y: house.y + RACK.y + 0.9, z: HOUSE.z + RACK.z });
// The openings of the straight way in the order they are flown, world places, y in the middle of what is free. Known when the place has been built
export const WAY = [];
const base = (W, o, dz) => W.height(o.x, o.z + dz) + 0.3; // the floor is over the ground at the front
function openings() {
  const o = (id, label, x, y, z, w, h) => ({ id, label, x, y, z, w, h }),
    { x, z, fh } = HOUSE,
    d = (i, id, label, up) => o(id, label, x + DOORS[i].x, house.y + (up ? fh : 0) + DOORS[i].h / 2, z + DOORS[i].z, DOORS[i].w, DOORS[i].h),
    b = BARN.d / 2;
  WAY.length = 0;
  WAY.push(
    o('window', 'Window', BARN.x + 3.6, barn.y + 1.75, BARN.z + b, 1.9, 1.5),
    o('back', 'Back door', BARN.x + 3.65, barn.y + 1.2, BARN.z - b, 1.9, 2.4),
    o('gap', 'Gate', FENCE.x, fence.y + 1.6, FENCE.z, FENCE.gap, 3.2),
    d(0, 'door', 'Front door'),
    d(1, 'hall', 'Hall'),
    o('stairs', 'Stairs', x + STAIRS.x, house.y + fh + 0.9, z + STAIRS.z1 + 1.2, STAIRS.w, 2.2),
    d(2, 'first', 'Doorway', 1),
    d(3, 'second', 'Doorway', 1),
    d(4, 'third', 'Doorway', 1),
    d(5, 'last', 'Last door', 1),
  );
}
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
    const S = [[-5.4, -2.1, 0, 3], [2.65, 4.55, 1, 2.5]],
      N = [[2.7, 4.6, 0, 2.4], [-5.2, -4.2, 1.3, 2.3]];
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
      gro = { col: '#7f8b86', kind: K.paint, v0: 0 },
      pan = { col: '#8d7a5e', kind: K.plank },
      hall = this.room(0, -Xi, SHUT, 3.4, Zi, {}),
      up = this.room(1, -Xi, Xi, -Zi, Zi, {});
    this.fh = fh;
    this.light(hall, -4.6, 1.2, D, 0, -1, 3.4, 1.1);
    for (const z of [15.5, 7]) this.light(hall, -X, 1.6, z, 1, 0, 2.2, 1.1);
    for (const z of [6, -2.2, -7.8, -13, -17]) this.light(up, -X, fh + 1.7, z, 1, 0, 2.4, 1.1), this.light(up, X, fh + 1.7, z, -1, 0, 2.4, 0.9);
    // a shell has been through the roof over the third room, and another through the one above the hall
    this.hole(1.8, 2 * fh + 0.3, -7.8, 2.6, 1.7, 2, { lit: 1 }).hole(3.4, 2 * fh + 0.3, 13, 2.4, 1.6, 2.2, { lit: 1 });
    // The windows have bars, and light comes in between them
    const V = [-2.4, 2 * fh],
      win = (a, y = 1.1) => [a - 0.6, a + 0.6, y, y + 1.2],
      bars = (ax, c, u, y) => {
        for (const o of [-0.3, 0, 0.3]) ax === 'z' ? this.box(u + o, y + 0.6, c, 0.05, 1.2, 0.05, '#2b2b28', { shell: 1 }) : this.box(c, y + 0.6, u + o, 0.05, 1.2, 0.05, '#2b2b28', { shell: 1 });
        ax === 'z' ? this.box(u, y + 0.6, c, 1.2, 0.05, 0.05, '#2b2b28') : this.box(c, y + 0.6, u, 0.05, 0.05, 1.2, '#2b2b28');
        ax === 'z' ? this.solid(u, y, c, 1.2, 1.2, 0.1) : this.solid(c, y, u, 0.1, 1.2, 1.2);
      },
      F = [2, 5.4],
      U0 = [-1, 3],
      W0 = [15.5, 7],
      U1 = [6, -2.2, -7.8, -13, -17],
      d0 = DOORS[0];
    this.panel({ ax: 'z', c: D - t / 2, u0: -X, u1: X, v0: V[0], v1: V[1], t, A: ext, B: pap, ops: [[d0.x - d0.w / 2, d0.x + d0.w / 2, 0, d0.h], ...F.map((u) => win(u)), ...U0.map((u) => win(u, fh + 1.1))], vs: [fh], rim: 1 });
    for (const u of F) bars('z', D - t / 2, u, 1.1);
    for (const u of U0) bars('z', D - t / 2, u, fh + 1.1);
    this.panel({ ax: 'z', c: -D + t / 2, u0: -X, u1: X, v0: V[0], v1: V[1], t, A: pap, B: ext, ops: [win(3.6, fh + 1.1)], vs: [fh], rim: 1 });
    bars('z', -D + t / 2, 3.6, fh + 1.1);
    for (const s of [-1, 1]) {
      this.panel({ ax: 'x', c: s * (X - t / 2), u0: -D, u1: D, v0: V[0], v1: V[1], t, A: s > 0 ? ext : pap, B: s > 0 ? pap : ext, ops: [...(s < 0 ? W0.map((u) => win(u)) : []), ...U1.map((u) => win(u, fh + 1.1))], vs: [fh], rim: 1 });
      if (s < 0) for (const u of W0) bars('x', s * (X - t / 2), u, 1.1);
      for (const u of U1) bars('x', s * (X - t / 2), u, fh + 1.1);
    }
    // ground floor: the hall and the stairs. The rest of it is shut
    this.panel({ ax: 'x', c: SHUT, u0: 3.4, u1: Zi, v0: 0, v1: fh - 0.24, t: 0.16, A: pai, B: gro, rim: 1, whole: 1 });
    this.panel({ ax: 'z', c: 3.4, u0: -Xi, u1: SHUT, v0: 0, v1: fh - 0.24, t: 0.16, A: gro, B: pai, rim: 1, whole: 1 });
    // each wall across the way has one opening in the line, and a pale frame round it that can be seen from the one before
    const frame = (o, y0) => {
      const c = '#d8d2bd';
      for (const s of [-1, 1]) this.box(o.x + s * (o.w / 2 + 0.07), y0 + o.h / 2 + 0.03, o.z, 0.14, o.h + 0.06, 0.26, c, { shell: 1 });
      this.box(o.x, y0 + o.h + 0.07, o.z, o.w + 0.28, 0.14, 0.26, c, { shell: 1 });
    };
    frame(DOORS[0], 0);
    const cross = (o, x0, x1, y0, A, B, more = []) => {
      this.panel({ ax: 'z', c: o.z, u0: x0, u1: x1, v0: y0, v1: y0 + fh - (y0 ? 0.1 : 0.24), t: 0.16, A, B, ops: [[o.x - o.w / 2, o.x + o.w / 2, y0, y0 + o.h], ...more], rim: 1 });
      frame(o, y0);
    };
    cross(DOORS[1], -Xi, SHUT, 0, pap, gro);
    cross(DOORS[2], -Xi, Xi, fh, pai, pap);
    cross(DOORS[3], -Xi, Xi, fh, pap, gro, [[4, 6.4, fh, fh + 2.3]]); // the wide one, round the corner
    cross(DOORS[4], -Xi, Xi, fh, gro, pai);
    cross(DOORS[5], -Xi, Xi, fh, pai, pap);
    // the floor between, with the hole over the stairs
    const sl = (x0, x1, z0, z1) => this.panel({ ax: 'y', c: fh - 0.12, u0: x0, u1: x1, v0: z0, v1: z1, t: 0.24, A: { col: '#7a6850', kind: K.plank }, B: { col: '#a39c8a', kind: K.ceil }, rim: 1, whole: 1 }),
      { x: sx, w: sw, z0: sz0, z1: sz1 } = STAIRS,
      hx = [sx - sw / 2 - 0.2, sx + sw / 2 + 0.2],
      hz = [sz1, sz0 + 1.4];
    sl(-Xi, Xi, hz[1], Zi);
    sl(-Xi, Xi, -Zi, hz[0]);
    sl(-Xi, hx[0], hz[0], hz[1]);
    sl(hx[1], Xi, hz[0], hz[1]);
    // straight stairs, up to the north, with pale edges
    const n = 15;
    for (let i = 0; i < n; i++) {
      const y = (fh * (i + 1)) / n,
        q = (sz0 - sz1) / n,
        z = sz0 - (i + 0.5) * q;
      this.box(sx, y - 0.05, z, sw, 0.1, q + 0.05, '#7a6246', { shell: 1, kind: K.plank });
      this.box(sx, y - 0.02, z + q / 2, sw, 0.06, 0.05, '#c9bb98');
      this.box(sx, y - 0.17, z + q / 2, sw, 0.24, 0.03, '#584732', { shell: 1 });
    }
    for (let i = 0; i < 6; i++) this.solid(sx, lerp(0, fh, i / 6), lerp(sz0, sz1, (i + 0.5) / 6), sw, fh / 6, (sz0 - sz1) / 6);
    // the wall beside the stairs, with a rail along it
    for (const s of [-1, 1]) {
      this.beam([sx + s * (sw / 2 - 0.06), 0.9, sz0], [sx + s * (sw / 2 - 0.06), fh + 0.9, sz1], 0.07, '#c9bb98', 1, { shell: 1 });
      for (let i = 0; i <= 4; i++) this.box(sx + s * (sw / 2 - 0.06), lerp(0.45, fh + 0.45, i / 4), lerp(sz0, sz1, i / 4), 0.05, 0.9, 0.05, '#5a4835', { shell: 1 });
    }
    // ceiling of the top floor, the ground floor and the roof
    this.panel({ ax: 'y', c: 2 * fh - 0.02, u0: -Xi, u1: Xi, v0: -Zi, v1: Zi, t: 0.16, A: pan, B: { col: '#a39c8a', kind: K.ceil }, rim: 1 });
    this.panel({ ax: 'y', c: -0.1, u0: -Xi, u1: SHUT, v0: 3.4, v1: Zi, t: 0.2, A: { col: '#75634a', kind: K.plank }, B: pan, whole: 1 });
    this.roof();
    this.dress();
  }
  roof() {
    const { w, d, fh } = HOUSE,
      y0 = 2 * fh + 0.02,
      rise = 3,
      n = 16,
      half = w / 2 + 0.6,
      l = Math.hypot(half, rise),
      a = Math.atan2(rise, half);
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const z = lerp(-d / 2, d / 2, (i + 0.5) / n);
        for (let j = 0; j < 3; j++) {
          const f = (j + 0.5) / 3,
            x = s * half * (1 - f),
            y = y0 + rise * f;
          if (Math.hypot(x - 1.8, z + 7.8) < 2.6 || Math.hypot(x - 3.4, z - 13) < 2.4) continue; // where the shells went in
          this.box(x, y, z, l / 3 + 0.08, 0.07, d / n + 0.2, this.pick(['#5d4a42', '#67534a', '#54463f']), { shell: 1, roll: -s * a, kind: K.metal, sh: this.rr(0.8, 1.05) });
          if (i % 4 === 1) this.solid(x, y - 0.35, z, half / 3, 0.7, (d / n) * 4);
        }
      }
    for (const s of [-1, 1])
      for (let j = 0; j < 6; j++) this.box(0, y0 + (rise * j) / 6 + 0.26, s * (d / 2 - 0.1), (w + 1.1) * (1 - (j + 0.5) / 6), 0.54, 0.12, '#665642', { shell: 1, kind: K.plank });
    this.box(-1, y0 + rise + 0.2, 5, 0.8, 1.9, 0.8, '#7a5142', { shell: 1, kind: K.brick, solid: 1 });
  }
  dress() {
    const { fh, d } = HOUSE,
      D = d / 2,
      box = (...a) => this.box(...a),
      lamp = ([x, y, z]) => (this.wire([x, y + 0.55, z], [x, y + 0.12, z], 0, 0.02, 1, '#1a1a18'), box(x, y + 0.08, z, 0.34, 0.08, 0.34, '#3c4a42'), box(x, y - 0.02, z, 0.13, 0.12, 0.13, '#fff1c4'));
    LAMPS.forEach(lamp);
    box(DOORS[0].x, -0.12, D + 0.6, 2.6, 0.24, 1.1, '#77736a', { shell: 1 });
    // the hall: things that go past close by, and none of them in the way
    box(-6.95, 0.95, 17.4, 0.4, 1.9, 1.3, this.pick(WOOD), { shell: 1, solid: 1, kind: K.plank });
    for (let i = 0; i < 4; i++) box(-7.1, 1.6, 12.9 - i * 0.55, 0.12, 0.75, 0.42, ['#565d49', '#6b6b55', '#4b5043', '#77684c'][i], { sh: 1 }); // coats on hooks
    box(-2.75, 0.3, 17.6, 0.7, 0.6, 0.9, '#5d6450', { solid: 1 });
    box(-2.75, 0.85, 17.7, 0.55, 0.5, 0.6, '#66705a', { solid: 1, yaw: 0.15 });
    box(-2.5, 1.7, 15.4, 0.03, 0.9, 1.4, '#cfc9b2'); // a map of the woods
    box(-2.51, 1.75, 15.3, 0.03, 0.35, 0.6, '#8b9a74');
    // upstairs, along the walls: bunks, crates, a table with screens
    for (const z of [-2.4, -13]) {
      box(-6, fh + 0.4, z, 1.9, 0.14, 0.9, '#5a4835', { solid: 1 });
      box(-6, fh + 0.53, z, 1.85, 0.16, 0.86, z < -5 ? '#7a6c55' : '#5f6552');
    }
    box(3.2, fh + 0.45, -2.6, 1.2, 0.9, 0.9, '#5d6450', { shell: 1, solid: 1 });
    box(3.3, fh + 1.15, -2.6, 0.9, 0.5, 0.7, '#55604a', { shell: 1, solid: 1, yaw: 0.2 });
    box(-5.2, fh + 0.74, -7.8, 1, 0.06, 2.4, '#8a7658', { solid: 1, kind: K.plank });
    for (const z of [-7.2, -8.3]) box(-5.5, fh + 1.0, z, 0.06, 0.42, 0.6, '#1d211f'), box(-5.46, fh + 1.0, z, 0.02, 0.34, 0.5, '#4f7a6c');
    box(4.6, fh + 0.4, -13.2, 1.4, 0.8, 1.6, '#5d6450', { shell: 1, solid: 1 });
    box(-5.6, fh + 0.7, -17.6, 1.4, 1.4, 1.1, '#55604a', { shell: 1, solid: 1 });
    // what came down with the roof
    this.heap(3.6, -7.8, 1.2, 0.5, '#6d5f4d', { y: fh });
    this.scrap(1.2, fh, -7.8, 26, 2.2, JUNK);
    this.scrap(-0.6, fh, -13, 14, 2.4, JUNK);
    this.scrap(-3, fh, -2, 14, 2.4, JUNK);
    this.scrap(-4.6, 0, 11.6, 16, 1.6, JUNK);
    this.beam([4.6, fh + 0.1, -6.2], [2.4, 2 * fh, -9.4], 0.16, this.pick(WOOD), 3, { shell: 1 });
    // cables from the jammer along the floor
    this.wire([RACK.x, fh + 0.1, RACK.z + 0.4], [DOORS[5].x + 0.7, fh + 0.04, DOORS[5].z], 0.03, 0.05, 5, '#1a1a18');
    this.wire([DOORS[5].x + 0.7, fh + 0.04, DOORS[5].z], [DOORS[4].x + 0.7, fh + 0.04, DOORS[4].z], 0.02, 0.05, 6, '#1a1a18');
    this.wire([RACK.x + 0.2, fh + 1.9, RACK.z], [3.4, fh + 2.2, -D + 0.3], 0.2, 0.04, 6, '#1a1a18');
  }
}
// Timber on its way out of the wood: two stacks and a frame over them that held the tarpaulin. The way goes between
class Racks extends Kept {
  get list() {
    return [GATES, GATE];
  }
  make() {
    const [L, GATE] = this.list;
    for (const [x, z] of L) {
      const lx = x - L[0][0],
        lz = z - L[0][1],
        g = this.gy(lx, lz),
        h = GATE.h;
      for (const s of [-1, 1]) {
        const e = GATE.w / 2;
        for (let r = 0; r < 4; r++)
          for (let i = 0; i < 4 - (r >> 1); i++) this.cyl(lx + s * (e + 1.38 + this.rr(-0.1, 0.1)), g + 0.18 + r * 0.3, lz + (i - 1.5 + (r % 2) * 0.5) * 0.4, 0.17 + this.rr(-0.02, 0.02), 2.5 + this.rr(-0.2, 0.2), this.pick(['#6b5a47', '#5b4c3c', '#74634e']), { seg: 8, axis: 'x' });
        this.solid(lx + s * (e + 1.35), g - 0.5, lz, 2.5, 1.9, 1.7);
        this.box(lx + s * (e + 0.05), g + h / 2, lz, 0.16, h + 0.2, 0.16, '#c2b48e', { shell: 1, kind: K.plank });
        this.solid(lx + s * (e + 0.05), g - 0.5, lz, 0.16, h + 0.6, 0.16);
      }
      this.box(lx, g + h + 0.08, lz, GATE.w + 0.9, 0.17, 0.17, '#c2b48e', { shell: 1, solid: 1, kind: K.plank });
    }
  }
}
class Field extends Racks {
  get list() {
    return [FIELD, FIELDGATE];
  }
}
class Smoked extends Racks {
  get list() {
    return [SMOKED, { w: 2, h: 2.2 }];
  }
}
let barn, fence, house, racks, field, smoked;
export function site(st) {
  const W = st.W;
  if (!house) {
    barn = new Barn(W, { x: BARN.x, z: BARN.z, w: BARN.w, d: BARN.d, seed: 811, name: 'barn' });
    fence = new Palisade(W, { x: FENCE.x, z: FENCE.z, w: 1, d: 1, seed: 57, name: 'palisade', base: W.height(FENCE.x, FENCE.z) });
    house = new House(W, { x: HOUSE.x, z: HOUSE.z, w: HOUSE.w, d: HOUSE.d, fh: HOUSE.fh, seed: 1906, name: 'house', base: base(W, HOUSE, HOUSE.d / 2) });
    racks = new Racks(W, { x: GATES[0][0], z: GATES[0][1], w: 1, d: 1, seed: 77, name: 'racks', base: W.height(...GATES[0]) });
    field = new Field(W, { x: FIELD[0][0], z: FIELD[0][1], w: 1, d: 1, seed: 78, name: 'field', base: W.height(...FIELD[0]) });
    smoked = new Smoked(W, { x: SMOKED[0][0], z: SMOKED[0][1], w: 1, d: 1, seed: 79, name: 'smoked', base: W.height(...SMOKED[0]) });
    openings();
  }
  fell(st, (t, r) => {
    const n = (o, w, d, m) => Math.abs(t.x - o.x) < w / 2 + m && Math.abs(t.z - o.z) < d / 2 + m;
    return Math.hypot(t.x - BIG.x, t.z - BIG.z) < 7 || Math.hypot(t.x - BACK[0][0], t.z - BACK[0][1]) < 5 || n(BARN, BARN.w, BARN.d, 2.4) || n(HOUSE, HOUSE.w, HOUSE.d, 3) || n(FENCE, FENCE.half * 2, 1, 1.2) || lane(t) < (t.z > -884 ? 1.9 : 1.8) + r || along(t, THREAD) < 1.5 + r || Math.hypot(t.x - SMOKER.x, t.z - SMOKER.z) < 4 || [...GATES, ...SMOKED].some(([x, z]) => Math.abs(t.x - x) < 4.2 && Math.abs(t.z - z) < 1.6);
  });
  W.clearing(BARN.x, BARN.z, 9.5);
  for (const z of [-14, 0, 14]) W.clearing(HOUSE.x, HOUSE.z + z, 11);
  for (const h of [barn, fence, house, racks, field, smoked]) raise(st, h);
  st.way = WAY; // for the test pilots
  st.rack = rack();
  return { barn, fence, house };
}
// The way through the wood: it bends round what stands there, and there is always more than a metre on each side
export const PATH = [[-269, -834], ...GATES, [-266.4, -884]];
// how far a tree is from the lines between the openings: nobody has to guess whether there is room
// and the way behind the house, to the big jammer
export const BACK = [[-262, -986], [-262, -999], [-266.5, -1013], [-260.5, -1028], [-263, -1043]],
  BIG = { x: -263, z: -1057 };
function lane(t) {
  return Math.min(along(t, BACK), front(t), along(t, [GATES[2], [BARN.x - 3.75, BARN.z + 14], [BARN.x - 3.75, BARN.z]]));
}
function front(t) {
  const L = [...PATH, [BARN.x + 3.6, BARN.z + 11], [BARN.x + 3.6, BARN.z - 8], [FENCE.x, FENCE.z], [HOUSE.x + DOORS[0].x, HOUSE.z + 29], [HOUSE.x + DOORS[0].x, HOUSE.z + 20]];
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
