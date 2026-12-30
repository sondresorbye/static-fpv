// Block 9: the clips from the observer drone, and which window to take in every part. How it is drawn: clip.js and xray.js. Places are in the frame of the house.
import { Glass } from './xray.js';
import { FH, LEN, DEEP, WINDOWS } from './block9house.js';
const X = LEN / 2,
  Z = DEEP / 2,
  C = 1.7, // half the corridor
  FX = [-13, -4.4, 4.4, 13], // walls between the front rooms
  BX = [-13, -4, 4, 13];
export const front = (x, f, o) => ({ id: 'f' + f + x, x, y: f * FH + 1.71, z: Z, w: 2, h: 1.82, ...o });

// The house as an engineer would draw it: floors, walls along the floor, the stairs, and thin edges round it all
function plan(line, floor) {
  for (let f = 0; f <= 5; f++) {
    const y = f * FH,
      k = f === 3 ? 1 : f === 2 || f === 1 ? 0.55 : 0.3;
    if (f && f < 5) {
      floor(-X, -3.9, -Z, Z, y, k);
      floor(3.9, X, -Z, Z, y, k);
      floor(-3.9, 3.9, -2.9, Z, y, k);
    } else floor(-X, X, -Z, Z, y, f ? 0.12 : 0.3);
    for (const z of [-Z, Z]) line([-X, y, z], [X, y, z], z > 0 ? k * 1.1 : k * 0.5, 0.1);
    for (const x of [-X, X]) line([x, y, -Z], [x, y, Z], k * 0.8, 0.1);
    if (f > 4) continue;
    for (const s of [-C, C]) line([-X, y, s], [X, y, s], k * 0.6, 0.05);
    for (const [L, a, b] of [[FX, C, Z], [BX, -Z, -C]])
      for (const x of L) {
        line([x, y, a], [x, y, b], k * 0.55, 0.05);
        line([x, y, b === Z ? b : a], [x, y + FH, b === Z ? b : a], k * 0.35, 0.05);
      }
    // the windows in the front, so that they can be counted
    for (const x of WINDOWS(f)) {
      const a = y + 0.8,
        b = y + 2.62;
      for (const e of [-1, 1]) line([x + e, a, Z], [x + e, b, Z], k * 0.6, 0.05);
      for (const e of [a, b]) line([x - 1, e, Z], [x + 1, e, Z], k * 0.6, 0.05);
    }
    // two flights to the floor above
    if (f < 4)
      for (const [x, a, ya, b, yb] of [[2.95, -2.9, y, -6.3, y + FH / 2], [-2.95, -6.3, y + FH / 2, -2.9, y + FH]]) {
        for (let i = 0; i < 9; i++) {
          const u = i / 9,
            z = a + (b - a) * u;
          line([x - 0.95, ya + (yb - ya) * (u + 1 / 9), z], [x + 0.95, ya + (yb - ya) * (u + 1 / 9), z], f === 2 || f === 1 ? 1.1 : 0.6, 0.09);
        }
        if (x > 0) floor(-3.9, 3.9, -Z, -6.3, y + FH / 2, k * 1.4);
      }
  }
  for (const x of [-X, X]) for (const z of [-Z, Z]) line([x, 0, z], [x, 5 * FH, z], 0.8, 0.1);
}

// The way in, part by part. p: where the drone is
export const WAY = {
  fourth: () => front(-6.6, 3),
  // straight down onto the lowest landing
  stairs: () => ({ id: 'well', x: 0, y: 3.43, z: -Z, w: 3.4, h: 1.85, name: 'Stairwell window' }),
  // which of the windows he has to find himself
  third: () => ({ id: 'row', x: 0, y: 2 * FH + 1.71, z: Z, w: 40, h: 2.2, name: 'Third floor, open windows', each: WINDOWS(2, true).map((x) => front(x, 2)) }),
  his: () => front(6.6, 2, { id: 'his', x: 8.7, w: 6.4, name: 'His room' }),
  behind: () => front(-10.8, 2, { name: 'The room behind them' }),
  gun: (p) => (p[0] > 26 ? { id: 'east', x: X, y: FH + 1.65, z: 0, w: 2.2, h: 2.1, side: 1, name: 'Behind the gun' } : front(15.24, 1, { name: 'Window beside the gun' })),
  open: () => ({ id: 'open', x: 3, y: 5.6, z: Z - 2, w: 20, h: 9.6, name: 'Open front' }),
  // the back of the tank, wherever it is
  cross: (S) => () => {
    const v = S.tank;
    if (!v || !v.alive) return null;
    const live = (o) => {
      const h = S.h,
        x = v.x - Math.sin(v.yaw) * 3.4 - h.x,
        z = v.z - Math.cos(v.yaw) * 3.4 - h.z;
      Object.assign(o, { x: x * h.c - z * h.s, y: v.y + 1.3 - h.y, z: x * h.s + z * h.c });
      return o;
    };
    return live({ id: 'tank', w: 3, h: 1.8, side: 1, name: 'Hit it from here', live });
  },
};

// see through the house. What is put up in it, like the boards for the windows, is left out
export const glass = (S) => (G) => new Glass(G, S.h, { shell: S.h.meshes, hide: S.stage.g.children.filter((m) => m.isMesh && m.inside), plan, box: [LEN + 0.2, 5 * FH, DEEP + 0.2] }),
  line = (at, to, ...p) => Object.assign(p, { at, to }),
  Y = 3 * FH;

// ---- the clips, see clip.js ----
// What comes later is only the order of the floors: neither the caretaker, the gun nor what happens to the front is given away.
export const CLIPS = {
  fourth: (S) => ({
    h: S.h,
    len: 7.4,
    title: 'Block 9, north side',
    look: 'day',
    see: glass(S),
    fades: [0.5, 1.4, 6.5, 7.4],
    keys: [
      [0, [-42, 22, 50], [-3, 8.4, 0], 0.5],
      [2.6, [-38, 23, 50], [-4, 8.6, 0], 0.46],
      [4.7, [-40, 31, 90], [-0.5, 8, 16], 0.39],
      [7.4, [-35, 31, 94], [-0.5, 8, 16], 0.4],
    ],
    you: 1,
    way: line(3.2, 4.6, [-6.6, Y + 1.8, 12], [-6.6, Y + 1.7, 8], [-6.6, Y + 1.5, 2.6], [-6.8, Y + 1.5, 0.5], [-7.6, Y + 1.5, 0], [-9.6, Y + 1.5, 0]),
    open: front(-6.6, 3),
    frames: [{ ...front(-15.24, 3), t: 0.9, col: 'own' }], // the blanket
    then: line(4.7, 6, [-13.8, Y + 0.3, 0], [-3, Y + 0.3, -0.6], [-2.95, Y + 0.2, -2.9], [-2.95, Y - 1.6, -6.4], [2.95, Y - 1.6, -6.9], [2.95, Y - 3.4, -2.9], [3.4, Y - 3.3, 0], [8.6, Y - 3.3, 0], [8.6, Y - 3.3, 0.6], [3.2, Y - 3.3, 0.6], [-2.95, Y - 3.4, -2.9], [-2.95, Y - 5.2, -6.4], [2.95, Y - 5.2, -6.9], [2.95, Y - 7, -2.9], [4, Y - 6.9, 0], [14, Y - 6.9, 0]),
    tags: [
      { at: [-X, Y + 1.5, Z], text: '4th floor', t: 1.1, align: 'right', to: [-3, 0.01] },
      { at: [-15.24, Y + 0.8, Z], text: 'Our blue blanket', t: 0.9, col: 'own', to: [-14, 74] },
      { at: [-17.6, Y + 1.9, 4.6], text: 'Your squad', t: 1.5, col: 'own', to: [-26, -78] },
      { at: [-11.8, Y + 1.9, 0], text: 'They are here', t: 2.4, col: 'foe', to: [22, -92] },
      { at: [-6.6, Y + 0.7, Z], text: 'Your way in', t: 3.4, col: 'goal', to: [12, 78] },
      { at: [2.9, Y - 1.8, -6.6], text: 'Then the stairs', t: 5, to: [96, -40], align: 'left', size: 11, dim: 0.85 },
      { at: [8.6, Y - 3.3, 0], text: '3rd floor', t: 5.4, to: [90, 8], align: 'left', size: 11, dim: 0.85 },
      { at: [14, Y - 6.9, 0], text: '2nd floor', t: 5.8, to: [50, 10], align: 'left', size: 11, dim: 0.85 },
    ],
  }),
  // round the back, and down onto the lowest landing
  stairs: (S) => ({
    h: S.h,
    len: 3.8,
    title: 'Block 9, the back',
    look: 'grey',
    see: glass(S),
    keys: [
      [0, [-21, 15, -46], [0, 6.6, -4], 0.43],
      [3.8, [-15, 14, -45], [0, 6.4, -4], 0.41],
    ],
    way: line(0.7, 1.7, [0, 7.4, -27], [0, 4, -12], [0, 3.4, -8], [0, 2.4, -6.6]),
    open: WAY.stairs(),
    tags: [
      { at: [-1, 1.9, -6.6], text: 'Cracked landing', t: 1.1, col: 'goal', to: [-110, 26], align: 'right' },
      { at: [2, 8.6, -4], text: 'They come up here', t: 0.8, col: 'foe', to: [-120, -34], align: 'right' },
      { at: [0, 3.9, -8], text: 'Your way in', t: 0.9, col: 'goal', to: [70, 34], align: 'left' },
    ],
  }),
  // which window it is he has to find himself
  third: (S) => ({
    h: S.h,
    len: 3.6,
    title: 'Block 9, third floor',
    look: 'grey',
    keys: [
      [0, [-30, 15, 44], [-5, 8.6, 8], 0.45],
      [3.6, [-20, 13.5, 43], [1, 8.8, 8], 0.43],
    ],
    open: { ...WAY.third(), t: 0.4 },
    tags: [{ at: [WINDOWS(2, true)[1], 2 * FH + 0.8, Z], text: 'Look in through the open windows', t: 0.8, col: 'goal', to: [0, 74] }],
  }),
  gun: (S) => ({
    h: S.h,
    len: 3.8,
    title: 'Block 9, second floor',
    look: 'grey',
    see: glass(S),
    keys: [
      [0, [33, 12, 40], [8.5, 5.4, 2], 0.35],
      [3.8, [29, 11, 40], [9, 5.4, 2], 0.33],
    ],
    way: line(0.7, 1.7, [19, 7, 26], [15.6, 5.6, 11], [15.24, 5.3, 8], [15.3, 5, 3]),
    open: front(15.24, 1),
    tags: [
      { at: [15.6, FH + 1.3, 0], text: 'Machine gun', t: 0.7, col: 'foe', to: [70, -66], align: 'left' },
      { at: [2.6, 2 * FH + 1.6, -1], text: 'Your squad', t: 0.6, col: 'own', to: [-60, -44] },
      { at: [14.4, FH + 1, Z], text: 'Your way in', t: 0.9, col: 'goal', to: [-30, 66] },
    ],
  }),
  open: (S) => ({
    h: S.h,
    len: 3.6,
    title: 'Block 9, the yard',
    look: 'grey',
    keys: [
      [0, [-34, 20, 44], [1, 6, 5], 0.33],
      [3.6, [-27, 19, 45], [2, 6, 5], 0.32],
    ],
    open: { ...WAY.open(), t: 0.5 },
    tags: [
      { at: [3, 2 * FH + 1.7, 4], text: 'Above them', t: 0.7, col: 'foe', to: [70, -74], align: 'left' },
      { at: [1.6, 1.4, 3], text: 'Below them', t: 0.9, col: 'foe', to: [70, 62], align: 'left' },
      { at: [-1, FH + 0.8, 2], text: 'Your squad', t: 0.5, col: 'own', to: [-96, 6], align: 'right' },
    ],
  }),
  cross: (S) => {
    const o = WAY.cross(S)();
    if (!o) return null;
    const a = ((S.tank.yaw - S.h.yaw) * 180) / Math.PI + 180; // behind it
    return {
      h: S.h,
      len: 3.8,
      title: 'The yard',
      look: 'grey',
      circle: { at: [o.x, 1.4, o.z], r: 30, up: 13, from: a + 45, to: a + 25, fov: 0.3 },
      open: { ...o, t: 0.5 },
      tags: [{ at: [o.x, o.y, o.z], text: 'The engine, at the back', t: 0.8, col: 'goal', to: [50, 70], align: 'left' }],
    };
  },
};
// found him: the rest of it goes on, so it is only shown in the corner
export const his = (S) => ({
  h: S.h,
  len: 3.6,
  corner: 1,
  look: 'day',
  keys: [
    [0, [2, 12, 32], [8.7, 9, 8], 0.36],
    [3.6, [6, 10.5, 27], [8.7, 9, 8], 0.3],
  ],
  open: { ...WAY.his(), t: 0.3 },
});
