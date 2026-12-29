// The train: an armoured engine and ten wagons on the line in railway.js. Every wagon stands on two bogies on the curve, and carries its own
// walls with it: they are in world.solids and are moved with it, so whatever looks open is open, and the guns see past the same things.
// In the frame of a wagon: +z is the way it drives, +x is to the left, y 0 is the top of the rails.
import * as T from 'three';
import { clamp, lerp, Geo, matte, rng } from '../util.js';
import { TYPES } from '../units.js';
import { C as COL } from '../brand.js';
import { rr, R } from './stage.js';
import { TRACK, LAT, GAL, spur } from './railway.js';
const GREY = '#4a4f48',
  GREY2 = '#424740',
  DARK = '#26282a',
  IRON = '#33312e',
  OXIDE = '#5c3d31',
  OXIDE2 = '#52382e',
  BUFF = '#5b5a49',
  PLANK = ['#5a4a3a', '#514233', '#63523f', '#4a3c30'],
  STRAP = '#2c2b28',
  FLOOR = 1.22,
  DECK = 1.22;
// ---- what they are made of ----
function under(g, len) {
  // frame, buffers, coupling, air hoses, brake gear and two bogies
  const h = len / 2;
  for (const s of [-1, 1]) {
    g.box(s * 1.12, 0.98, 0, 0.14, 0.34, len - 0.2, IRON).box(s * 1.36, 1.1, 0, 0.1, 0.14, len - 0.3, DARK);
    for (const e of [-1, 1]) {
      g.cyl(s * 0.88, 1.03, e * (h + 0.17), 0.09, 0.42, DARK, 8, 'z').cyl(s * 0.88, 1.03, e * (h + 0.4), 0.21, 0.06, '#4b4741', 12, 'z');
      g.box(s * 0.36, 0.72, e * (h + 0.12), 0.05, 0.42, 0.05, '#17181a');
    }
  }
  for (const e of [-1, 1]) g.box(0, 1.0, e * (h - 0.06), 2.6, 0.42, 0.14, IRON).box(0, 0.98, e * (h + 0.22), 0.16, 0.2, 0.6, '#3d3a36');
  g.box(0, 0.62, 0.8, 0.5, 0.42, 1.5, DARK).cyl(-0.72, 0.6, -0.9, 0.2, 1.5, '#393733', 10, 'z').box(0.7, 0.66, -0.7, 0.4, 0.34, 0.7, '#2d2c2a').box(0, 0.84, 0, 0.06, 0.06, len - 4, '#4b4741');
  for (const e of [-1, 1]) {
    const z0 = e * bogie(len);
    g.box(0, 0.66, z0, 1.9, 0.24, 0.5, DARK);
    for (const s of [-1, 1]) {
      g.box(s * 1.0, 0.6, z0, 0.14, 0.26, 2.5, '#35322e').box(s * 1.02, 0.42, z0, 0.12, 0.2, 0.8, '#2b2927');
      for (const k of [-0.13, 0.13]) g.cyl(s * 1.03, 0.5, z0 + k * 1.6, 0.09, 0.3, '#4d473f', 6);
      for (const w of [-0.92, 0.92]) {
        g.cyl(s * 0.76, 0.46, z0 + w, 0.46, 0.1, '#3a332c', 16, 'x').cyl(s * 0.7, 0.46, z0 + w, 0.51, 0.03, '#6f6a63', 16, 'x').cyl(s * 1.02, 0.46, z0 + w, 0.13, 0.16, '#4d463d', 8, 'x');
        g.box(s * 0.76, 0.46, z0 + w + Math.sign(w) * -0.51, 0.1, 0.36, 0.07, '#2a2826');
      }
    }
    for (const w of [-0.92, 0.92]) g.cyl(0, 0.46, z0 + w, 0.08, 1.5, '#3b3630', 6, 'x');
  }
}
export const HATCH = { x: 1.34, y: 2.45, z: -3.1 }; // the open door of the engine room
const rr1 = (d, k) => (d() * 2 - 1) * k;
const SLOT = 1.52; // the middle of the opening in the wagon with the prisoners, over its floor
const bogie = (len) => len / 2 - 2.5;
const rivets = (g, x, y0, y1, z0, z1, n, face, col) => {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    face === 'x' ? g.box(x, lerp(y0, y1, t), lerp(z0, z1, t), 0.025, 0.045, 0.045, col) : g.box(lerp(x, z1, t), lerp(y0, y1, t), z0, 0.045, 0.045, 0.025, col);
  }
};
// a goods wagon with a roof. o.open: no end doors, and what is inside is seen. o.slat: boards with gaps between them
function van(len, o) {
  const g = new Geo(),
    h = len / 2,
    c = o.col,
    c2 = o.col2,
    top = 3.62,
    w = 1.46,
    d = rng(o.seed || 3);
  let load = null,
    leaf = null;
  under(g, len);
  g.box(0, DECK - 0.07, 0, 2.86, 0.14, len - 0.1, IRON);
  if (o.open || o.slat) for (let i = 0; i < 22; i++) g.box(0, DECK + 0.02, -h + (i + 0.5) * (len / 22), 2.8, 0.05, len / 22 - 0.02, PLANK[(d() * 4) | 0]);
  for (const s of [-1, 1]) {
    if (o.slat) {
      // cattle wagon: a long opening at the height of a face, with one rail along the middle of it, so that nothing larger than an arm gets through
      for (let i = 0; i < 5; i++) g.box(s * (w - 0.03), DECK + 0.14 + i * 0.21, 0, 0.06, 0.2, len - 0.1, PLANK[(d() * 4) | 0]);
      g.box(s * (w - 0.03), DECK + SLOT, 0, 0.05, 0.05, len - 0.1, PLANK[2]);
      for (let i = 0; i < 2; i++) g.box(s * (w - 0.03), DECK + 2.02 + i * 0.25, 0, 0.055, 0.2, len - 0.1, PLANK[(d() * 4) | 0]);
      // arms out between the boards as far as they reach: sleeve, our band, wrist, an open hand
      for (const [z, k, l] of [[-6.2, 0, 0.5], [-5.6, 1, 0.66], [-4.7, 0, 0.7], [-3.6, 0, 0.42], [-3.2, 1, 0.62], [-2.3, 0, 0.68], [2.2, 1, 0.6], [2.9, 0, 0.7], [4.0, 0, 0.5], [4.5, 1, 0.68], [5.6, 0, 0.64]]) {
        const y = DECK + SLOT + (k ? 0.13 : -0.17),
          skin = ['#c08f6e', '#a5765a', '#cf9f7c'][(d() * 3) | 0],
          q = z + (s > 0 ? 0.25 : 0),
          e = l + 0.05; // the wrist, from the inside of the wall
        // each at its own angle, up, down and to the side. The sleeve ends at the elbow
        g.at(s * (w - 0.12), y, q, s > 0 ? rr1(d, 0.5) : Math.PI + rr1(d, 0.5), 0, rr1(d, 0.42) + (k ? 0.1 : -0.05));
        g.cyl(e * 0.27, 0, 0, 0.06, e * 0.54, '#565c44', 7, 'x', 0.056).cyl(e * 0.42, 0, 0, 0.066, 0.055, COL.cloth, 7, 'x');
        g.cyl(e * 0.77, 0, 0, 0.046, e * 0.48, skin, 7, 'x', 0.03).box(e + 0.06, 0, 0, 0.11, 0.04, 0.095, skin).box(e + 0.04, 0.01, 0.065, 0.09, 0.03, 0.03, skin);
        for (let f = 0; f < 4; f++) g.box(e + 0.155, -0.008 * f, -0.038 + f * 0.025, 0.09, 0.022, 0.019, skin);
        g.at(0, 0, 0);
      }
    } else g.box(s * (w - 0.03), (DECK + top) / 2, 0, 0.06, top - DECK, len - 0.1, c);
    // pressed ribs, or posts and a cross in the frames
    const n = Math.round(len / (o.slat ? 2.04 : 1.02));
    for (let i = 0; i <= n; i++) {
      const z = -h + 0.1 + (i * (len - 0.2)) / n,
        door = Math.abs(z) < 1.75;
      if (door && !o.slat) continue;
      g.box(s * (w + 0.025), (DECK + top) / 2, z, 0.09, top - DECK, 0.1, o.slat ? OXIDE2 : c2);
      if (o.open) g.box(s * (w - 0.1), (DECK + top) / 2, z, 0.09, top - DECK, 0.08, '#3c3a34');
    }
    if (!o.slat || 1) {
      // sliding door on its rail, with a bar and a seal
      const z = 0;
      g.box(s * (w + 0.075), (DECK + top) / 2 - 0.02, z, 0.07, top - DECK - 0.12, 3.1, o.slat ? PLANK[1] : c2);
      for (let k = -2; k <= 2; k++) g.box(s * (w + 0.12), (DECK + top) / 2, z + k * 0.72, 0.05, top - DECK - 0.2, 0.09, o.slat ? OXIDE2 : c);
      g.box(s * (w + 0.12), DECK + 1.05, z, 0.05, 0.1, 3.1, STRAP).box(s * (w + 0.15), DECK + 1.05, z + 1.2, 0.08, 0.26, 0.12, '#6b675d');
      g.box(s * (w + 0.1), top + 0.0, z + 1.4, 0.1, 0.09, 6.3, STRAP).box(s * (w + 0.1), DECK - 0.02, z + 1.4, 0.1, 0.08, 6.3, STRAP);
    }
    // eaves, corner posts, steps, handbrake
    g.box(s * w, top + 0.02, 0, 0.14, 0.13, len, c2);
    for (const e of [-1, 1]) {
      g.box(s * (w - 0.04), (DECK + top) / 2, e * (h - 0.07), 0.16, top - DECK + 0.1, 0.16, c2);
      g.box(s * 1.3, 0.62, e * (h - 0.55), 0.3, 0.04, 0.34, IRON).box(s * 1.42, 0.86, e * (h - 0.55), 0.03, 0.5, 0.34, IRON);
    }
    for (let k = 0; k < 7; k++) g.box(s * (w + 0.09), DECK + 0.25 + k * 0.33, h - 0.55, 0.03, 0.035, 0.42, '#5a574f');
    // a number somebody has painted over
    g.box(s * (w + 0.005), DECK + 0.62, -h + 2.3, 0.01, 0.42, 1.5, o.slat ? '#5f5242' : '#6e6a5a');
  }
  // roof in five facets, seams and a board to walk on
  const arch = [[-1.52, 3.66], [-1.05, 3.9], [-0.4, 4.02], [0.4, 4.02], [1.05, 3.9], [1.52, 3.66]];
  for (let i = 0; i < 5; i++) {
    const [x0, y0] = arch[i],
      [x1, y1] = arch[i + 1],
      a = Math.atan2(y1 - y0, x1 - x0),
      m = new T.Matrix4().makeRotationZ(a).setPosition((x0 + x1) / 2, (y0 + y1) / 2, 0);
    g.set(m).box(0, 0, 0, Math.hypot(x1 - x0, y1 - y0) + 0.02, 0.05, len + 0.06, o.roof || '#5a5a55');
    for (let k = 0; k < 9; k++) g.box(0, 0.035, -h + (k + 0.5) * (len / 9), Math.hypot(x1 - x0, y1 - y0), 0.03, 0.07, '#4e4e49');
  }
  g.at(0, 0, 0);
  g.box(0, 4.12, 0, 0.62, 0.05, len - 0.3, PLANK[2]);
  for (let k = 0; k < 8; k++) g.box(0, 4.07, -h + (k + 0.5) * (len / 8), 0.7, 0.05, 0.06, STRAP);
  const S = (x, y, z, w, h, d) => ({ x, y, z, w, h, d }),
    B = [S(0, DECK - 0.75, 0, 2.7, 0.75, len), S(0, 3.62, 0, 3.04, 0.42, len)];
  for (const s of [-1, 1]) B.push(S(s * 1.47, DECK - 0.1, 0, 0.16, top - DECK + 0.1, len));
  if (o.open) {
    // no doors at the ends: a frame, the leaves folded back along the sides, and what it carries
    for (const e of [-1, 1]) {
      g.box(0, top - 0.1, e * (h - 0.07), 2.9, 0.3, 0.12, c2);
      for (const s of [-1, 1]) if (s > 0 || e < 0) g.box(s * (w + 0.13), (DECK + top) / 2, e * (h - 0.75), 0.06, top - DECK - 0.15, 1.3, c2).box(s * (w + 0.17), DECK + 1.6, e * (h - 0.75), 0.04, 0.09, 1.2, STRAP);
      for (let k = 0; k < 8; k++) g.box(-1.2 + k * 0.34, DECK + 0.05, e * (h - 0.03), 0.18, 0.06, 0.08, k % 2 ? '#8a7434' : '#24231f');
    }
    // One leaf at each end has come loose and hangs shut: the right one behind, the left one in front. In on one side, out on the other
    for (const e of [-1, 1]) {
      const x = e * 0.98;
      g.box(x, (DECK + top) / 2 - 0.1, e * (h - 0.05), 0.92, top - DECK - 0.35, 0.07, c2);
      for (const y of [0.35, 1.15, 1.9]) g.box(x, DECK + y, e * h, 0.92, 0.1, 0.09, STRAP);
      for (let k = 0; k < 4; k++) g.at(x - e * 0.4, DECK + 0.25 + k * 0.5, e * (h + 0.05), 0, 0).box(0, 0, 0, 0.1, 0.26, 0.02, k % 2 ? '#8a7434' : '#24231f');
      g.at(0, 0, 0);
      B.push(S(x, DECK, e * (h - 0.05), 0.92, top - DECK, 0.12));
    }
    B.push(S(0, top - 0.25, h - 0.07, 2.9, 0.3, 0.14), S(0, top - 0.25, -h + 0.07, 2.9, 0.3, 0.14));
    cargo(g, (load = new Geo()), B, S, len, d);
    // the other leaf in front has lost its hook, and swings: shut, and wide open again. Hinge in the corner, see door()
    leaf = new Geo();
    leaf.box(0.94, (top - DECK) / 2 - 0.1, 0, 1.88, top - DECK - 0.4, 0.07, c2);
    for (const y of [0.3, 1.15, 1.95]) leaf.box(0.94, y, 0, 1.86, 0.1, 0.11, STRAP);
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) leaf.box(1.76, 0.2 + k * 0.44, s * 0.045, 0.16, 0.22, 0.02, k % 2 ? '#8a7434' : '#24231f');
    B.push({ ...S(-0.5, DECK, h, 1.88, top - DECK - 0.2, 0.1), leaf: 1, turn: 0 });
  } else {
    for (const e of [-1, 1]) {
      g.box(0, (DECK + top) / 2 + 0.1, e * (h - 0.05), 2.84, top - DECK + 0.3, 0.07, o.slat ? PLANK[0] : c);
      for (const x of [-0.95, -0.32, 0.32, 0.95]) g.box(x, (DECK + top) / 2, e * h, 0.1, top - DECK, 0.09, o.slat ? OXIDE2 : c2);
      if (o.slat) for (let i = 0; i < 11; i++) g.box(0, DECK + 0.12 + i * 0.22, e * (h - 0.01), 2.8, 0.03, 0.03, '#2b2621');
      B.push(S(0, DECK, e * (h - 0.06), 2.8, top - DECK + 0.3, 0.14));
    }
    if (!o.slat) B.push(S(0, DECK, 0, 2.6, top - DECK, len - 0.2));
  }
  return { g, B, len, load, leaf };
}
// One shell, turned on a lathe so that the light runs round it: worn paint, a copper band, a thin dull ring, bare steel at the nose
const COPPER = '#765c3a',
  TURN = [[1.41, 0.09], [1.32, 0.0965], [1.29, 0.094], [1.07, 0.094], [1.045, 0.094], [0.96, 0.091], [0.87, 0.071], [0.815, 0.05], [0.79, 0.034], [0.76, 0.024]],
  COAT = [['#55573f', '#4c4f3b', '#5e5d47', '#494a3c'], ['#7f7d75', '#6b6961', '#8b867a']];
function shell(g, s, y, z, d) {
  const N = 12,
    coat = COAT[0][(d() * 4) | 0],
    nose = COAT[1][(d() * 3) | 0],
    worn = d(),
    col = new T.Color();
  const put = (i, j, n, c) => {
    const [x, r] = TURN[i],
      a = (j / N) * Math.PI * 2;
    g.p.push(s * x, y + Math.cos(a) * r, z + Math.sin(a) * r);
    g.n.push(-s * n, Math.cos(a) * Math.sqrt(1 - n * n), Math.sin(a) * Math.sqrt(1 - n * n));
    g.c.push(c.r, c.g, c.b);
  };
  // how much the side leans towards the nose, at each ring of points
  const lean = TURN.map((p, i) => (i < 5 ? 0 : [0.12, 0.3, 0.42, 0.6, 0.9][i - 5]));
  for (let i = 1; i < TURN.length - 1; i++) {
    col.set(i === 1 ? COPPER : i === 3 ? '#86784c' : i > 6 ? nose : coat);
    if (i > 1 && i < 7) col.multiplyScalar(0.8 + 0.4 * worn);
    for (let j = 0; j < N; j++) for (const [a, b] of s < 0 ? [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) put(i + a, j + b, lean[i + a], col);
  }
  // the hole in the tip
  col.set('#2f2d29');
  for (let j = 0; j < N; j++) for (const [q, r] of s > 0 ? [[0, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1]]) {
    const a = ((j + q * r) / N) * Math.PI * 2,
      k = q + r ? 0.024 : 0;
    g.p.push(s * 0.76, y + Math.cos(a) * k, z + Math.sin(a) * k), g.n.push(-s, 0, 0), g.c.push(col.r, col.g, col.b);
  }
}
// shells: racks of them along both sides, crates above and below. The middle is free from the floor to the roof.
function cargo(g, load, B, S, len, d) {
  const h = len / 2;
  for (const s of [-1, 1]) {
    for (let z = -h + 1.1; z < h - 1.4; z += 1.24) {
      const c = ['#59603f', '#525a3b', '#616845', '#4d5439'][(d() * 4) | 0];
      g.box(s * 1.14, DECK + 0.26, z, 0.5, 0.42, 1.14, c).box(s * 1.14, DECK + 0.26, z - 0.38, 0.52, 0.44, 0.06, STRAP).box(s * 1.14, DECK + 0.26, z + 0.38, 0.52, 0.44, 0.06, STRAP);
      g.box(s * 0.885, DECK + 0.28, z, 0.012, 0.13, 0.42, '#c9c3a4');
      // three rows of shells lying across, noses towards the middle
      for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) shell(load, s, DECK + 0.62 + r * 0.24, z - 0.48 + k * 0.24, d);
      g.box(s * 1.16, DECK + 0.5, z, 0.52, 0.04, 1.2, PLANK[1]);
      g.box(s * 1.12, DECK + 1.36, z, 0.56, 0.05, 1.2, PLANK[2]);
    }
    for (let z = -h + 1.6; z < h - 1.4; z += 2.48) g.box(s * 0.9, DECK + 0.7, z + 0.38, 0.07, 1.42, 0.07, PLANK[3]);
    B.push(S(s * 1.12, DECK, -0.1, 0.66, 1.4, len - 2));
  }
  // a chain across the roof beams, and a lamp nobody has turned off
  for (let k = 0; k < 6; k++) g.box(0, 3.55, -h + 1.4 + k * ((len - 2.8) / 5), 2.8, 0.1, 0.1, '#3c3a34');
}
function flat(len, o) {
  const g = new Geo(),
    h = len / 2,
    d = rng(o.seed || 5),
    S = (x, y, z, w, h, d) => ({ x, y, z, w, h, d }),
    B = [S(0, DECK - 0.75, 0, 2.8, 0.75, len)];
  under(g, len);
  const n = Math.round(len / 0.62);
  for (let i = 0; i < n; i++) g.box(0, DECK - 0.05, -h + (i + 0.5) * (len / n), 2.84, 0.1, len / n - 0.025, PLANK[(d() * 4) | 0]);
  for (const s of [-1, 1]) {
    g.box(s * 1.45, DECK - 0.1, 0, 0.08, 0.26, len, OXIDE2);
    for (let i = 0; i < 8; i++) g.box(s * 1.5, DECK - 0.05, -h + (i + 0.5) * (len / 8), 0.1, 0.34, 0.14, STRAP);
  }
  if (o.bags) {
    // pushed in front of the engine: rails, sleepers and sandbags, to set off what lies on the line
    for (let i = 0; i < 5; i++) g.box(-0.5 + i * 0.26, DECK + 0.1, 0.4, 0.09, 0.18, len - 2.4, '#5d4a3b');
    for (let i = 0; i < 7; i++) g.box(0.95, DECK + 0.12 + (i % 2) * 0.2, -2.6 + ((i / 2) | 0) * 1.5, 0.9, 0.18, 0.26, PLANK[i % 4]);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) g.at(-1.05 + (i + r * 0.5) * 0.42, DECK + 0.12 + r * 0.2, h - 0.6, (d() - 0.5) * 0.3).box(0, 0, 0, 0.46, 0.22, 0.72, ['#7b7055', '#716750', '#857a5d'][(d() * 3) | 0], 0.8, 0.86);
    g.at(0, 0, 0);
    B.push(S(0, DECK, h - 0.6, 2.6, 0.62, 0.8), S(0, DECK, 0.3, 2.4, 0.3, len - 2.6));
  } else if (o.load) {
    // crates under a net at the two ends, nothing in the middle
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) g.box(-0.85 + i * 0.85, DECK + 0.28, e * (h - 1), 0.8, 0.54, 1.3, ['#59603f', '#525a3b', '#616845'][i]);
    B.push(S(0, DECK, h - 1, 2.6, 0.56, 1.3), S(0, DECK, -h + 1, 2.6, 0.56, 1.3));
  } else for (const [z, x] of [[-3.1, 1.32], [0.4, -1.32], [3.6, 1.32]]) g.box(x, DECK + 0.07, z, 0.12, 0.14, 1.1, STRAP); // chains along the sides, and nothing on it
  return { g, B, len };
}
// the wagon a gun stands on: low armour round the deck, ammunition, and the pedestal
function gunner(len, o) {
  const g = new Geo(),
    h = len / 2,
    S = (x, y, z, w, h, d) => ({ x, y, z, w, h, d }),
    B = [S(0, DECK - 0.75, 0, 2.8, 0.75, len)];
  under(g, len);
  g.box(0, DECK - 0.04, 0, 2.86, 0.1, len, '#3d413b');
  for (const s of [-1, 1]) {
    const m = new T.Matrix4().makeRotationZ(-s * 0.12).setPosition(s * 1.44, DECK + 0.5, 0);
    g.set(m).box(0, 0, 0, 0.09, 1.12, len - 0.1, GREY);
    for (let i = 0; i < 8; i++) g.box(s * 0.06, 0, -h + (i + 0.5) * (len / 8), 0.05, 1.12, 0.12, GREY2);
    for (let i = 0; i < 4; i++) g.box(s * 0.055, 0.12, -h + (i + 0.5) * (len / 4) + 0.8, 0.03, 0.1, 0.5, '#131415');
    g.at(0, 0, 0);
    rivets(g, s * 1.545, DECK + 0.1, DECK + 0.1, -h + 0.3, h - 0.3, 34, 'x', '#565b53');
    rivets(g, s * 1.43, DECK + 0.95, DECK + 0.95, -h + 0.3, h - 0.3, 34, 'x', '#565b53');
    B.push(S(s * 1.45, DECK, 0, 0.16, 1.06, len));
    for (const z of [-h + 2.1, h - 2.1]) for (let i = 0; i < 3; i++) g.box(s * 1.02, DECK + 0.2 + i * 0.26, z, 0.52, 0.24, 1.5 - i * 0.3, ['#59603f', '#525a3b', '#616845'][i]);
  }
  for (const e of [-1, 1]) {
    g.box(0, DECK + 0.48, e * (h - 0.08), 2.8, 1.04, 0.1, GREY2).box(0, DECK + 0.6, e * (h - 0.02), 0.8, 0.8, 0.06, GREY);
    B.push(S(0, DECK, e * (h - 0.08), 2.8, 1.02, 0.14), S(0, DECK, e * (h - 2.1), 2.5, 0.75, 1.5));
  }
  // drum the mount turns on
  g.cyl(0, DECK + 0.28, 0, 1.18, 0.56, GREY2, 18).cyl(0, DECK + 0.58, 0, 1.28, 0.08, '#5a5f56', 18);
  for (let i = 0; i < 12; i++) g.at(Math.sin(i * 0.5236) * 1.19, DECK + 0.3, Math.cos(i * 0.5236) * 1.19, i * 0.5236).box(0, 0, 0, 0.07, 0.5, 0.05, '#5a5f56');
  g.at(0, 0, 0);
  B.push(S(0, DECK, 0, 2.1, 0.62, 2.1));
  return { g, B, len };
}
// the mount: two barrels, a shield in front of the man, a seat. Its middle is on the drum.
function mount(g) {
  g.cyl(0, 0.08, 0, 1.05, 0.16, '#3f443e', 16);
  for (const s of [-1, 1]) {
    // cradle arms, barrels with a flash hider, feed and ammunition boxes
    g.box(s * 0.46, 0.62, 0.15, 0.14, 1.05, 0.7, GREY2).cyl(s * 0.24, 1.12, 1.55, 0.05, 2.7, '#1d1f20', 8, 'z').cyl(s * 0.24, 1.12, 2.86, 0.085, 0.26, '#1d1f20', 8, 'z', 0.06).cyl(s * 0.24, 1.12, 0.75, 0.095, 0.9, '#2a2d2e', 8, 'z');
    g.box(s * 0.24, 1.12, 0.05, 0.22, 0.3, 1.15, '#2b2e2f').box(s * 0.78, 1.05, 0.12, 0.42, 0.52, 0.62, '#59603f').box(s * 0.5, 1.2, 0.1, 0.24, 0.1, 0.3, '#8c7a3e');
    // the shield: two plates that lean back, a gap for the barrels between them
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(-0.3, s * 0.32, 0, 'YXZ')).setPosition(s * 0.86, 0.98, 0.78);
    g.set(m).box(0, 0, 0, 1.0, 1.5, 0.07, GREY).box(0, 0.72, 0.02, 1.0, 0.07, 0.11, GREY2).box(s * 0.47, 0, 0.02, 0.07, 1.5, 0.11, GREY2);
    for (let k = 0; k < 5; k++) g.box(-0.36 + k * 0.18, -0.6, 0.05, 0.05, 0.05, 0.03, '#626760').box(-0.36 + k * 0.18, 0.56, 0.05, 0.05, 0.05, 0.03, '#626760');
    g.at(0, 0, 0);
  }
  g.box(0, 0.55, 0.86, 0.72, 0.7, 0.07, GREY).box(0, 1.55, 0.6, 0.46, 0.24, 0.06, GREY).cyl(0, 1.5, 0.25, 0.05, 0.3, '#1d1f20', 6, 'z');
  g.box(0, 0.42, -0.72, 0.46, 0.08, 0.42, '#2c2a26').box(0, 0.7, -0.95, 0.44, 0.5, 0.07, '#2c2a26').box(0, 0.25, -0.5, 0.12, 0.34, 0.8, IRON);
}
function engine(len) {
  const g = new Geo(),
    h = len / 2,
    S = (x, y, z, w, h, d) => ({ x, y, z, w, h, d });
  under(g, len);
  // skirts over the wheels
  for (const s of [-1, 1]) {
    g.box(s * 1.5, 0.92, 0, 0.09, 0.84, len - 3, GREY2);
    for (let i = 0; i < 9; i++) g.box(s * 1.56, 0.92, -h + 2.1 + i * ((len - 4.2) / 8), 0.05, 0.84, 0.09, GREY);
    rivets(g, s * 1.55, 1.27, 1.27, -h + 1.7, h - 1.7, 44, 'x', '#5d6259');
  }
  g.box(0, 1.36, 0, 3.02, 0.12, len, '#3d413b');
  // the long hood behind and the short one in front, plates leaning in
  const hood = (z, l, w, top) => {
    g.box(0, (1.4 + top) / 2, z, w, top - 1.4, l, GREY, 0.84, 1);
    g.box(0, top + 0.03, z, w * 0.84 + 0.05, 0.07, l + 0.04, GREY2);
  };
  hood(-2.5, 12.2, 2.75, 3.6);
  hood(h - 1.9, 2.9, 2.75, 3.0);
  const cz = 5.0; // the cab
  g.box(0, 2.62, cz, 2.95, 2.46, 2.7, GREY, 0.93, 0.95).box(0, 3.9, cz, 2.82, 0.12, 2.74, GREY2);
  for (const s of [-1, 1]) {
    // slits, a door, a mirror, hinges
    g.box(s * 1.45, 3.12, cz + 0.45, 0.1, 0.16, 0.8, '#0e0f10').box(s * 1.47, 3.3, cz + 0.45, 0.14, 0.05, 1, GREY2).box(s * 1.49, 2.4, cz - 0.7, 0.05, 1.8, 0.85, GREY2).box(s * 1.52, 2.4, cz - 0.42, 0.05, 0.08, 0.18, '#7a766a');
    // engine doors with louvres. One pair on the left stands open: she runs hot
    for (let i = 0; i < 7; i++) {
      const z = -7.9 + i * 1.6,
        open = s > 0 && i === 3;
      const m = new T.Matrix4().makeRotationZ(s * 0.099).setPosition(s * 1.285, 2.45, z);
      g.set(m);
      if (open) {
        g.box(-s * 0.02, 0, 0, 0.06, 1.62, 1.44, '#0c0c0c').box(s * 0.34, 0, -0.76, 0.72, 1.6, 0.05, GREY2).box(s * 0.34, 0, 0.76, 0.72, 1.6, 0.05, GREY2);
        for (let k = 0; k < 4; k++) g.cyl(-s * 0.02, -0.5 + k * 0.36, -0.2, 0.1, 1, '#4a3a2c', 7, 'z');
        continue;
      }
      g.box(0, 0, 0, 0.06, 1.62, 1.44, i % 2 ? GREY : GREY2);
      for (let k = 0; k < 9; k++) g.box(s * 0.035, -0.62 + k * 0.155, 0, 0.05, 0.05, 1.16, i % 3 ? '#363a35' : '#2f332e');
      g.box(s * 0.05, 0.05, 0.66, 0.05, 0.2, 0.06, '#7a766a');
    }
    g.at(0, 0, 0);
    // walkway rail
    for (let i = 0; i < 8; i++) g.box(s * 1.47, 1.95, -8.2 + i * 1.62, 0.045, 1.1, 0.045, '#6b675d');
    g.box(s * 1.47, 2.48, -2.5, 0.05, 0.05, 11.6, '#6b675d');
    rivets(g, s * 1.2, 3.5, 3.5, -8.4, 3.4, 40, 'x', '#5d6259');
  }
  // fans, stacks, horns, a mast, a rack on the roof
  for (const z of [-7.4, -5.5, -3.6]) {
    g.cyl(0, 3.72, z, 0.8, 0.16, DARK, 18).cyl(0, 3.82, z, 0.72, 0.03, '#15171a', 18);
    for (let k = 0; k < 6; k++) g.at(0, 3.85, z, k * 0.5236).box(0, 0, 0, 1.5, 0.03, 0.05, '#4d5150');
    g.at(0, 0, 0);
  }
  for (const s of [-1, 1]) g.cyl(s * 0.42, 3.98, -0.6, 0.17, 0.75, '#1b1a19', 10).cyl(s * 0.42, 4.36, -0.6, 0.2, 0.06, '#2e2a27', 10);
  g.box(0, 3.78, 1.6, 1.7, 0.3, 1.8, GREY2, 0.9, 0.9).cyl(0.9, 4.1, cz - 0.7, 0.05, 0.5, '#7a6a3a', 7, 'z', 0.12).cyl(-1.1, 4.9, cz - 1, 0.015, 2, '#1b1a19', 4);
  // the front: a plough, lamps behind bars, slits in armour, two men's names scratched away
  g.box(0, 0.55, h + 0.3, 2.9, 0.7, 0.12, IRON, 0.96).box(0, 2.3, h - 0.4, 2.6, 1.5, 0.12, GREY, 0.9);
  const m = new T.Matrix4().makeRotationX(-0.5).setPosition(0, 3.05, h - 1.0);
  g.set(m).box(0, 0, 0, 2.3, 0.08, 1.3, GREY2);
  g.at(0, 0, 0);
  for (const s of [-1, 1]) {
    g.cyl(s * 0.85, 1.75, h - 0.28, 0.2, 0.2, '#17181a', 12, 'z').cyl(s * 0.85, 1.75, h - 0.17, 0.16, 0.03, '#f3e6bf', 12, 'z');
    for (let k = -1; k <= 1; k++) g.box(s * 0.85 + k * 0.12, 1.75, h - 0.12, 0.025, 0.42, 0.025, '#3a3d3a');
    g.box(s * 0.62, 3.28, cz + 1.34, 0.8, 0.16, 0.08, '#0e0f10').box(s * 0.62, 3.42, cz + 1.4, 0.9, 0.05, 0.16, GREY2);
  }
  g.cyl(0, 3.42, h - 1.2, 0.24, 0.3, '#17181a', 12, 'z').cyl(0, 3.42, h - 1.04, 0.2, 0.03, '#f7ecc8', 12, 'z');
  const B = [S(0, 0.3, 0, 3.1, 1.1, len), S(0, 1.4, -2.5, 2.6, 2.3, 12.2), S(0, 1.4, h - 1.9, 2.6, 1.65, 2.9), S(0, 1.4, cz, 2.9, 2.55, 2.75), S(0, 3.6, -0.6, 1.2, 0.8, 0.5), S(1.66, 1.65, HATCH.z - 0.76, 0.72, 1.6, 0.08), S(1.66, 1.65, HATCH.z + 0.76, 0.72, 1.6, 0.08)];
  return { g, B, len };
}
TYPES.railgun = {
  hp: 28,
  name: 'Gun wagon',
  size: [2.4, 2.1, 2.4],
  pts: 160,
  range: 210,
  gun: 1,
  wpn: 'cannon',
  boom: 1.5,
  make(h, t) {
    h.box(0, 0.05, 0, 0.3, 0.06, 0.3, GREY2);
    mount(t);
  },
  ty: 0.02,
};
const ARM = 16; // triangles in an arm
// Somebody waves a cloth, out on both sides: an arm and a rag in the wind of the train. In the frame of the wagon, new every step.
export class Rag {
  constructor(tr) {
    const g = (this.g = new T.BufferGeometry()),
      c = [],
      col = new T.Color();
    this.n = 0;
    this.p = [];
    this.at(0);
    const side = this.n / 6; // points on one side
    for (let i = 0; i < side * 2; i++) {
      const k = (i % side) / 3; // which triangle
      col.set(k < ARM / 2 ? '#565c44' : k < ARM ? '#a87a5c' : '#e4decb');
      c.push(col.r, col.g, col.b);
    }
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    this.o = new T.Mesh(g, tr.st.loc);
    this.o.frustumCulled = false;
    this.o.castShadow = true;
    tr.slat.o.add(this.o);
  }
  // the points at the time t
  at(t) {
    const P = this.p;
    let n = 0;
    const tri = (...l) => {
      for (const v of l) (P[n] = v[0]), (P[n + 1] = v[1]), (P[n + 2] = v[2]), (n += 3);
    };
    for (const s of [-1, 1]) {
      const b = Math.sin(t * 5.2 + s),
        z0 = -4.15,
        a = [s * 1.4, DECK + SLOT + 0.12, z0],
        h = [s * 2.2, DECK + SLOT + 0.42 + 0.4 * b, z0 + 0.12 * Math.cos(t * 5.2 + s)],
        r = 0.05,
        mid = a.map((v, i) => (v + h[i]) / 2);
      for (const [A, B] of [[a, mid], [mid, h]]) {
        const c = [[0, r, 0], [0, 0, r], [0, -r, 0], [0, 0, -r]].map((e) => [A.map((v, i) => v + e[i]), B.map((v, i) => v + e[i] * 0.8)]);
        for (let i = 0; i < 4; i++) {
          const [u, v] = c[i],
            [x, y] = c[(i + 1) % 4];
          s > 0 ? (tri(u, v, y), tri(u, y, x)) : (tri(u, y, v), tri(u, x, y));
        }
      }
      const q = (i, j) => {
        const k = i / 5,
          f = 0.13 * k * Math.sin(t * 13 - k * 5 + j);
        return [h[0] + f, h[1] + 0.06 - j * 0.29 - 0.18 * k * k - 0.28 * b * k + f * 0.6, h[2] - 0.95 * k];
      };
      for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
        const [u, v, x, y] = [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)];
        tri(u, v, x), tri(u, x, y), tri(u, x, v), tri(u, y, x);
      }
    }
    this.n = n;
  }
  step(t) {
    this.at(t);
    const a = this.g.attributes.position;
    a.array.set(this.p);
    a.needsUpdate = true;
  }
}
export const PARTS = [
  ['flat', () => flat(11, { bags: 1, seed: 8 })],
  ['engine', () => engine(18.4)],
  ['gun', () => gunner(12.5, {})],
  ['box', () => van(14.4, { col: OXIDE, col2: OXIDE2, seed: 3 })],
  ['box2', () => van(14.4, { col: BUFF, col2: '#4f4e3f', roof: '#50504a', seed: 9 })],
  ['box', null],
  ['flat2', () => flat(13, { load: 1, seed: 12 })],
  ['open', () => van(15.6, { col: '#574a3b', col2: '#4b4034', open: 1, seed: 21 })],
  ['bare', () => flat(19, { seed: 17 })],
  ['slat', () => van(14.4, { col: OXIDE, col2: OXIDE2, slat: 1, seed: 31 })],
  ['gun', null],
];
const GAP = 1.15,
  CELL = 16,
  key = (i, j) => (i + 512) * 1024 + j + 512,
  P = {},
  Q = {},
  SWING = 3.1, // seconds for the loose door, there and back
  E = new T.Euler(0, 0, 0, 'YXZ'),
  V = new T.Vector3();
// what the mission calls them
export const NAMES = ['pilot', 'engine', 'front', 'van1', 'van2', 'van3', 'crates', 'open', 'bare', 'slat', 'rear'];

export class Train {
  // o.s: where its front is on the line. o.dead: guns that are gone already
  constructor(S, line, o) {
    const st = (this.st = S.stage),
      W = (this.W = S.G.world);
    this.S = S;
    this.line = line;
    this.s = o.s;
    this.v = 16;
    this.t = 0;
    this.k = 1; // factor on its speed
    this.mv = [];
    this.cars = [];
    this.guns = [];
    const made = {};
    let off = 0;
    PARTS.forEach(([kind, make], i) => {
      const m = (made[kind] ||= (() => {
        const q = make();
        return { geo: q.g.build(), B: q.B, len: q.len, load: q.load && q.load.build(), leaf: q.leaf && q.leaf.build() };
      })());
      off += i ? GAP / 2 : 0;
      const c = { kind, name: NAMES[i], len: m.len, off: off + m.len / 2, B: [], x: 0, y: 0, z: 0, yaw: 0, tilt: 0, sway: rr(0, 6) };
      off += m.len + GAP / 2;
      c.o = new T.Mesh(m.geo, st.loc);
      c.o.castShadow = c.o.receiveShadow = true;
      st.g.add(c.o);
      if (m.load) {
        // the shells lie in the shadow of the wagon, and nobody sees them from far away
        this.load = new T.Mesh(m.load, st.loc);
        this.load.receiveShadow = true;
        c.o.add(this.load);
      }
      if (m.leaf) {
        this.leaf = new T.Mesh(m.leaf, st.loc);
        this.leaf.castShadow = this.leaf.receiveShadow = true;
        this.leaf.position.set(-1.44, DECK + 0.05, m.len / 2 + 0.03);
        c.o.add(this.leaf);
      }
      // coupling and buffers. What hangs between two wagons can be flown into
      const ends = [-1, 1].flatMap((e) => [[0, 0.28], [-0.88, 0.42], [0.88, 0.42]].map(([x, w]) => ({ x, y: x ? 0.82 : 0.84, z: e * (m.len / 2 + 0.26), w, h: x ? 0.42 : 0.3, d: 0.6 })));
      for (const b of m.B.concat(ends)) {
        const q = { x: 0, z: 0, y0: 0, y1: 0, hx: b.w / 2, hz: b.d / 2, c: 1, s: 0, b, car: c, at: null };
        c.B.push(q);
        this.mv.push(q);
      }
      this.cars.push(c);
      this[c.name] = c;
    });
    this.len = off;
    for (const [c, n] of [[this.front, 'front'], [this.rear, 'rear']]) this.guns.push(new Gun(this, c, n, (o.dead || []).includes(n)));
    this.rag = new Rag(this);
    this.place();
    // walls that move: what counts is how fast you meet them
    const hit = W.collide;
    W.collide = (p, v, r) => {
      const c = this.on(p, 1.2);
      if (!c) return hit.call(W, p, v, r);
      const a = this.speed(c) * Math.sin(c.yaw),
        b = this.speed(c) * Math.cos(c.yaw);
      v[0] -= a;
      v[2] -= b;
      const h = hit.call(W, p, v, r);
      v[0] += a;
      v[2] += b;
      return h;
    };
    st.undo.push(() => {
      delete W.collide;
      for (const q of this.mv) this.lift(q);
    });
  }
  // the wagon at a place in the world, with room around it
  on(p, room = 0) {
    const s = this.near(p);
    for (const c of this.cars) {
      if (Math.abs(s - this.at(c)) > c.len / 2 + room + 1) continue;
      const l = this.local(c, p);
      if (Math.abs(l[0]) < 1.7 + room && Math.abs(l[2]) < c.len / 2 + room && l[1] > -0.5 && l[1] < 5 + room) return c;
    }
    return null;
  }
  // how far along the line the middle of a wagon is, and how fast it goes: one that has been cut loose rolls by itself
  at(c) {
    return (c.free || this).s - c.off;
  }
  speed(c) {
    return (c.free || this).v;
  }
  // Cuts the train in front of this wagon. What is behind it rolls on alone, as one piece.
  cut(c) {
    const f = { s: this.s, v: this.v, c, spur: false };
    for (const w of this.cars.slice(this.cars.indexOf(c))) if (!w.free) w.free = f;
    return f;
  }
  // how far the loose door stands open, 0 to 1, at the time t
  door(t = this.t) {
    // The rails decide, so no two swings take as long: he has to look at it, a count in his head is no help
    const f = t / SWING + 0.34 * Math.sin(t * 0.83 + 1) + 0.17 * Math.sin(t * 1.9),
      u = ((f % 1) + 1) % 1;
    return u < 0.33 ? 1 - 0.06 * Math.sin((u / 0.33) * 9.4) ** 2 : u < 0.45 ? 1 - ((u - 0.33) / 0.12) ** 2 : u < 0.67 ? 0 : 1 - (1 - (u - 0.67) / 0.33) ** 2;
  }
  // how far along the line a point is. Quick, for one that is beside the train
  near(p) {
    const f = this.line.find(p[0], p[2], P);
    return f ? f.s : -999;
  }
  local(c, p) {
    const x = p[0] - c.x,
      z = p[2] - c.z,
      k = Math.cos(c.yaw),
      n = Math.sin(c.yaw);
    const l = x * n + z * k;
    return [x * k - z * n, p[1] - c.y + l * Math.sin(c.tilt), l];
  }
  // a point in the frame of a wagon, in the world
  world(c, x, y, z, o = [0, 0, 0]) {
    V.set(x, y, z).applyQuaternion(c.o.quaternion).add(c.o.position);
    o[0] = V.x;
    o[1] = V.y;
    o[2] = V.z;
    return o;
  }
  lift(q) {
    if (!q.at) return;
    const m = this.W.solids.m;
    for (let i = q.at[0]; i <= q.at[1]; i++)
      for (let j = q.at[2]; j <= q.at[3]; j++) {
        const a = m.get(key(i, j)),
          n = a ? a.indexOf(q) : -1;
        if (n >= 0) (a[n] = a[a.length - 1]), a.pop();
      }
    q.at = null;
  }
  lay(q) {
    const hx = Math.abs(q.c) * q.hx + Math.abs(q.s) * q.hz + 0.6,
      hz = Math.abs(q.s) * q.hx + Math.abs(q.c) * q.hz + 0.6,
      a = Math.floor((q.x - hx) / CELL),
      b = Math.floor((q.x + hx) / CELL),
      c = Math.floor((q.z - hz) / CELL),
      d = Math.floor((q.z + hz) / CELL),
      o = q.at;
    if (o && o[0] === a && o[1] === b && o[2] === c && o[3] === d) return;
    this.lift(q);
    const m = this.W.solids.m;
    for (let i = a; i <= b; i++)
      for (let j = c; j <= d; j++) {
        const k = key(i, j),
          l = m.get(k);
        l ? l.push(q) : m.set(k, [q]);
      }
    q.at = [a, b, c, d];
  }
  // uphill it loses speed, downhill it gets it back: 55 to 70 km/h
  want() {
    const a = this.line.at(this.s, 0, 0, P).y,
      b = this.line.at(this.s - this.len, 0, 0, Q).y;
    return clamp(17.6 - ((a - b) / this.len) * 130, 14.6, 20) * this.k;
  }
  step(dt) {
    this.t += dt;
    if (this.crash) return this.crash.step(dt);
    const stop = this.halt ? Math.sqrt(Math.max(0, 2.4 * (this.halt - this.s))) : 99; // where it comes to rest
    this.v += clamp(Math.min(stop, this.want()) - this.v, (stop < 40 ? -4 : -0.7) * dt, 0.5 * dt);
    this.s += this.v * dt;
    this.place();
    this.rag.step(this.t);
    for (const g of this.guns) g.after(dt);
  }
  place() {
    const eye = this.S.G.cam.position;
    this.load.visible = Math.hypot(this.open.x - eye.x, this.open.z - eye.z) < 75;
    const open = this.door() * 1.72;
    this.leaf.rotation.y = -open;
    for (const c of this.cars) {
      const s = this.at(c),
        b = bogie(c.len),
        way = c.free && c.free.spur ? spur : () => TRACK,
        f = this.line.at(s + b, way(s + b), 0, P),
        r = this.line.at(s - b, way(s - b), 0, Q),
        k = Math.sin(this.t * 2.1 + c.sway);
      c.x = (f.x + r.x) / 2;
      c.z = (f.z + r.z) / 2;
      c.y = (f.y + r.y) / 2;
      c.yaw = Math.atan2(f.x - r.x, f.z - r.z);
      c.tilt = -Math.asin(clamp((f.y - r.y) / (2 * b), -1, 1));
      c.o.position.set(c.x, c.y, c.z);
      c.o.quaternion.setFromEuler(E.set(c.tilt, c.yaw, k * 0.006));
      const C = Math.cos(c.yaw),
        N = Math.sin(c.yaw);
      for (const q of c.B) {
        const o = q.b;
        if (o.leaf) (o.x = -1.44 + 0.94 * Math.cos(open)), (o.z = c.len / 2 + 0.03 + 0.94 * Math.sin(open));
        q.x = c.x + o.x * C + o.z * N;
        q.z = c.z - o.x * N + o.z * C;
        q.y0 = c.y + o.y - o.z * Math.sin(c.tilt);
        q.y1 = q.y0 + o.h;
        q.c = o.leaf ? Math.cos(c.yaw - open) : C;
        q.s = o.leaf ? Math.sin(c.yaw - open) : N;
        this.lay(q);
      }
    }
    for (const g of this.guns) g.place();
  }
  // the front of a wagon, the back of it, on the line
  head(c) {
    return this.at(c) + c.len / 2;
  }
  tail(c) {
    return this.at(c) - c.len / 2;
  }
}

// ---- the guns ----
const SLEW = 1.25, // rad/s: this is what a pilot can beat when he comes up beside it
  LOW = -0.03, // it cannot look further down than this. Below the rails nobody is hit
  FACE = 0.42; // cos: inside this angle the shield is between
export class Gun {
  constructor(tr, car, name, dead) {
    const S = tr.S;
    this.tr = tr;
    this.car = car;
    this.name = name;
    this.locked = false;
    this.home = name === 'front' ? 0 : Math.PI; // where it looks when it has to be still
    const v = (this.v = S.U.vehicle('railgun', 0, 0, 0));
    v.gunw = this;
    if (S.G.set.danger > 1) v.hp = 20; // they shoot better, so one good hit has to be enough
    v.tur.rotation.y = this.home;
    v.update = (dt, dr) => this.aim(dt, dr);
    v.damage = (n, p) => this.hurt(n, p);
    v.toss = null;
    if (dead) {
      v.alive = false;
      v.hp = 0;
      this.char();
      return;
    }
    // the man in the seat goes with the mount
    this.man = S.stage.man(0, 0, {});
    this.man.m.dug = 0.001;
    this.man.idle = () => {
      const m = this.man.m,
        a = v.yaw + v.tur.rotation.y;
      m.x = v.x - Math.sin(a) * 0.78;
      m.z = v.z - Math.cos(a) * 0.78;
      m.y = m.floor = v.y + 0.02;
      m.yaw = a;
      m.pose = m.s = 'sit';
    };
  }
  get alive() {
    return this.v.alive;
  }
  place() {
    const v = this.v,
      c = this.car,
      p = this.tr.world(c, 0, DECK + 0.62, 0);
    v.x = p[0];
    v.y = p[1];
    v.z = p[2];
    v.yaw = c.yaw;
    v.v = 0;
    v.o.position.set(...p);
    v.o.quaternion.copy(c.o.quaternion);
    const b = v.box;
    b.x = v.x;
    b.z = v.z;
    b.y0 = v.y;
    b.y1 = v.y + 1.85;
    b.hx = b.hz = 1.12;
    b.c = Math.cos(v.yaw);
    b.s = Math.sin(v.yaw);
  }
  // inside the lattice and in the gallery they would hit their own bridge and their own roof
  get shut() {
    const s = this.tr.at(this.car);
    return (s > LAT[0] - 5 && s < LAT[1] + 5) || (s > GAL[0] - 5 && s < GAL[1] + 5);
  }
  aim(dt, dr) {
    const v = this.v,
      T = this.tr.S.G.threats;
    if (!v.alive) return;
    this.locked = this.shut;
    this.look = (this.look || 0) - dt;
    const S = this.tr.S;
    if (this.locked || S.cease || !dr.active) {
      const a = wrap(this.home - v.tur.rotation.y);
      v.tur.rotation.y += clamp(a, -1.8 * dt, 1.8 * dt);
      v.tur.rotation.x *= 1 - Math.min(1, 3 * dt);
      this.on = false;
      return;
    }
    const dx = dr.p[0] - v.x,
      dy = dr.p[1] - v.y - 1.12,
      dz = dr.p[2] - v.z,
      f = Math.hypot(dx, dz),
      d = Math.hypot(f, dy),
      up = Math.atan2(dy, f);
    if (this.look < 0) {
      this.look = 0.12;
      const b = v.yaw + v.tur.rotation.y;
      this.sees = d < v.d.range && T.clear(v.x + Math.sin(b) * 1.1, v.y + 1.25, v.z + Math.cos(b) * 1.1);
      if (this.sees) this.seen = S.t;
    }
    const know = this.sees || S.t - (this.seen ?? -9) < 1.2;
    this.on = this.sees;
    if (d > v.d.range || !know) return;
    const a = wrap(Math.atan2(dx, dz) - v.yaw - v.tur.rotation.y);
    v.tur.rotation.y = wrap(v.tur.rotation.y + clamp(a, -SLEW * dt, SLEW * dt));
    v.tur.rotation.x += (-clamp(up, LOW, 1.3) - v.tur.rotation.x) * Math.min(1, dt * 6);
    if (Math.abs(a) < 0.16 && up > LOW - 0.03) {
      const b = v.yaw + v.tur.rotation.y,
        n = T.engage(v, 'cannon', v.x + Math.sin(b) * 2.6, v.y + 1.15 + Math.sin(clamp(up, LOW, 1.3)) * 2.6, v.z + Math.cos(b) * 2.6, this.sees, dt);
      if (n) S.stage.flash(v.x + Math.sin(b) * 2.9, v.y + 1.15 + Math.sin(up) * 2.9, v.z + Math.cos(b) * 2.9, 0.75);
    }
  }
  // Its shield is for what comes from in front. From behind, from the side it has not turned to, or from above.
  hurt(n, p) {
    const v = this.v;
    if (!v.alive) return false;
    const a = v.yaw + v.tur.rotation.y,
      dx = p[0] - v.x,
      dz = p[2] - v.z,
      d = Math.hypot(dx, dz) || 1,
      face = (dx * Math.sin(a) + dz * Math.cos(a)) / d,
      high = p[1] - v.y;
    let k = 1,
      why = '';
    if (high < 0.1) (k = 0.03), (why = 'low'); // into the wagon under it
    else if (face > FACE && high < 1.95) (k = 0.03), (why = 'shield');
    this.last = why;
    v.hp -= n * k;
    this.tr.S.note(`${this.name} hit ${n.toFixed(0)} x ${k} ${why}`);
    if (v.hp > 0) {
      if (n > 14) this.tr.S.struck && this.tr.S.struck(this, why);
      return false;
    }
    v.alive = false;
    if (this.man) (this.man.m.alive = false), (this.man.m.gone = true);
    this.char();
    this.tr.S.U.fx.blast(v.x, v.y + 1, v.z, 1.5, { metal: 1 });
    this.smoke = { x: v.x, y: v.y + 0.7, z: v.z, s: 1.3, rate: 16, life: 1e9, t: 0 };
    this.tr.S.U.fx.fires.push(this.smoke);
    this.cook = 7;
    this.tr.S.down && this.tr.S.down(this);
    return true;
  }
  char() {
    const v = this.v;
    v.hull.material = v.tur.material = this.tr.st.burnt;
    v.tur.rotation.set(0.32, this.home + 0.7, 0.12);
  }
  // it burns while it drives, and the ammunition goes a little at a time
  after(dt) {
    const v = this.v,
      f = this.smoke;
    if (!f) return;
    f.x = v.x;
    f.y = v.y + 0.7;
    f.z = v.z;
    if (this.cook > 0 && R() < dt * 2.2) {
      this.cook--;
      this.tr.S.U.fx.blast(v.x + rr(-0.8, 0.8), v.y + 0.5, v.z + rr(-0.8, 0.8), 0.25, { metal: 1 });
    }
  }
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
