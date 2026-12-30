// Dead Water, below deck: the hold with the long crates, the door that slides, and the engine room. In the frame of the ship, see shipplan.js.
// The light is worked out once from the lamps and put into the colours: warm bulbs, red over the door, and the grey day under the open hatch.
import { Geo, rng, clamp } from '../util.js';
import * as T from 'three';
import { DECK, FLOOR, HATCH } from './shipplan.js';
// x, y, z, colour, metres it reaches. The room is the side of the door it is on
export const LAMPS = [
  [0, 9, 15, [0.62, 0.7, 0.8], 15],
  [0, 4, 11, [0.34, 0.39, 0.45], 9],
  [1.4, 1.6, 4.4, [1.5, 1.05, 0.55], 7],
  [-2.2, 0.5, -8.6, [1.3, 0.9, 0.5], 6],
  [-2.2, -0.6, -20.7, [3.4, 0.42, 0.24], 7],
  [-3.4, 1.8, -24, [1.4, 1.2, 0.8], 8],
  [-6.4, -1, -29.6, [1.5, 1.2, 0.7], 7],
  [-5.6, 4.2, -42, [1.6, 1.3, 0.8], 9],
  [-0.6, 3.6, -47.5, [2.6, 1.25, 0.4], 9],
];
// and four that hang on a cord and swing: they are lamps in the shader (freighter.js), and throw the shadows of the frames. Two in each room
export const SWING = [
  [1.3, 2.7, -6.6, [3.3, 2.2, 1.05], 11],
  [-2.2, 2.3, -13.4, [2.4, 1.6, 0.76], 7.2],
  [-4.6, 3.1, -31.6, [1.6, 1.2, 0.62], 10],
  [3.4, 2.9, -41, [2, 1.5, 0.8], 11],
];
// oil and bilge water have been up the walls: dark at the bottom. Gives the colour without light
function grime(g) {
  for (let i = 0; i < g.p.length; i += 3) {
    const h = (g.p[i + 1] - FLOOR) / 3.4,
      k = h < 1 ? 0.3 + 0.7 * Math.max(0, h) : 1;
    for (let q = 0; q < 3; q++) g.c[i + q] *= k;
  }
  return new Float32Array(g.c);
}
export const ROOF = DECK - 0.45;
export function inside(F) {
  const g = new Geo().at(0, 0, 0),
    R = rng(505),
    box = (x, y, z, w, h, d, col, solid = 1) => (g.box(x, y + h / 2, z, w, h, d, col), solid && F.wall(x, y, z, w, h, d)),
    X = 7.6,
    TOP = DECK - 0.45;
  // the skin: plates of a metre and a half, small enough for the light
  const skin = (a, u, v, n, m, col) => {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const p = (s, t) => a.map((c, k) => c + (u[k] * s) / n + (v[k] * t) / m);
        g.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), col, 0.88 + R() * 0.24);
      }
  };
  const room = (z0, z1, wall, floor) => {
    const l = z1 - z0,
      n = Math.ceil(l / 1.5);
    skin([-X, FLOOR, z0], [0, 0, l], [2 * X, 0, 0], n, 10, floor);
    skin([-X, FLOOR, z0], [0, TOP - FLOOR, 0], [0, 0, l], 8, n, wall);
    skin([X, FLOOR, z0], [0, 0, l], [0, TOP - FLOOR, 0], n, 8, wall);
    for (let z = z0 + 1.2; z < z1 - 0.4; z += 2.4) for (const s of [-1, 1]) g.box(s * (X - 0.14), (TOP + FLOOR) / 2, z, 0.28, TOP - FLOOR, 0.14, wall);
  };
  room(-22, 22, '#7b7468', '#5c564c');
  room(-51.5, -22.2, '#9aa39a', '#4d5350');
  // the ceiling, with the hatch left open
  const roof = (x0, x1, z0, z1, col) => skin([x0, TOP, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], Math.ceil((x1 - x0) / 1.6), Math.ceil((z1 - z0) / 1.6), col);
  roof(-X, X, -22, HATCH.z0, '#6d675c');
  roof(-X, -HATCH.x, HATCH.z0, 22, '#6d675c');
  roof(HATCH.x, X, HATCH.z0, 22, '#6d675c');
  roof(-X, X, -51.5, -22.2, '#8b948c');
  for (let z = -20; z < 8; z += 4) g.box(0, TOP - 0.2, z, 2 * X, 0.4, 0.22, '#6d675c');
  for (let z = -50; z < -23; z += 3.4) g.box(0, TOP - 0.2, z, 2 * X, 0.4, 0.22, '#8b948c');
  for (const s of [-1, 1]) skin(s > 0 ? [HATCH.x, TOP, HATCH.z0] : [-HATCH.x, TOP, HATCH.z1], [0, 0, s * 14], [0, 1.4, 0], 9, 1, '#6b5a45');
  // ends
  const end = (z, s, col) => skin(s > 0 ? [-X, FLOOR, z] : [X, FLOOR, z], [s * 2 * X, 0, 0], [0, TOP - FLOOR, 0], 10, 8, col);
  end(22, -1, '#7b7468');
  end(-51.5, 1, '#9aa39a');
  F.wall(0, FLOOR, -52, 16, 11, 1);
  // a wall across with one opening in it
  const across = (z, d, x, w, y0, y1, col) => {
    const l = x - w / 2,
      r = x + w / 2;
    for (const [a, b, c, e] of [[-X, l, FLOOR, TOP], [r, X, FLOOR, TOP], [l, r, FLOOR, y0], [l, r, y1, TOP]]) {
      if (b - a < 0.02 || e - c < 0.02) continue;
      F.wall((a + b) / 2, c, z, b - a, e - c, d);
      const n = Math.ceil((b - a) / 1.3),
        m = Math.ceil((e - c) / 1.3);
      for (const s of [-1, 1]) skin(s > 0 ? [a, c, z + d / 2] : [b, c, z - d / 2], [s * (b - a), 0, 0], [0, e - c, 0], n, m, col);
    }
    // stripes round it
    const k = 0.13,
      n = Math.round((y1 - y0) / 0.3),
      o = Math.round(w / 0.3);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) g.box(x + s * (w / 2 + k / 2), y0 + ((i + 0.5) * (y1 - y0)) / n, z, k, (y1 - y0) / n, d + 0.06, i % 2 ? '#e0b93c' : '#2a2622');
    for (let i = 0; i < o; i++) for (const y of [y0 - k / 2, y1 + k / 2]) g.box(x - w / 2 + ((i + 0.5) * w) / o, y, z, w / o, k, d + 0.06, i % 2 ? '#e0b93c' : '#2a2622');
  };
  // ---- the hold: long crates with rope handles, and what they are is painted over ----
  const crate = (x, y, z, w, h, d, col) => {
    g.box(x, y + h / 2, z, w - 0.03, h - 0.03, d - 0.03, col);
    for (const e of [-0.33, 0.33]) g.box(x, y + h / 2, z + e * d, w, h, 0.09, '#8a7752');
    if (R() < 0.22) g.box(x, y + h * 0.55, z + d / 2, w * 0.4, h * 0.22, 0.02, '#a8a28c').box(x, y + h * 0.55, z - d / 2, w * 0.4, h * 0.22, 0.02, '#a8a28c');
  };
  const GREEN = ['#4f5a3a', '#59623f', '#465236', '#5d5a3c'];
  // crates from a to b over the width x0 to x1, up to the height top
  const pile = (x0, x1, z0, z1, top, y0 = FLOOR) => {
    const n = Math.max(1, Math.round((x1 - x0) / 1.25)),
      m = Math.max(1, Math.round((z1 - z0) / 3)),
      l = Math.max(1, Math.round((top - y0) / 0.85)),
      w = (x1 - x0) / n,
      h = (top - y0) / l,
      d = (z1 - z0) / m;
    F.wall((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, top - y0, z1 - z0);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) for (let k = 0; k < l; k++) if (i === 0 || i === n - 1 || j === 0 || j === m - 1 || k === l - 1) crate(x0 + (i + 0.5) * w, y0 + k * h, z0 + (j + 0.5) * d, w, h, d, GREEN[(R() * 4) | 0]);
  };
  pile(-7.4, 0, -4.5, 1.5, 3.4);
  pile(2.6, 7.4, -4.5, 1.5, 2.6);
  pile(0, 2.6, -4.5, 1.5, -3.3);
  pile(0, 2.6, -2.5, 0.5, 1.6, 0.3); // one row lies across, and there is the top of the opening
  pile(-7.4, -3.4, -14.6, -9.4, 2.6);
  pile(-1, 7.4, -14.6, -9.4, 3.4);
  pile(-3.4, -1, -14.6, -9.4, -3.5);
  // a cargo net over the second lane, let down on one side
  box(-2.2, -0.5, -12, 2.6, 0.16, 5, '#7a6a44');
  for (let i = 0; i < 9; i++) g.box(-3.3 + i * 0.28, -0.56, -9.4, 0.04, 0.3, 0.04, '#b7a36a');
  for (const [x, z] of [[-6, 5], [6, 5.6], [5.4, -7], [-6, -18], [5.6, -18.6]]) pile(x - 1.3, x + 1.3, z - 1.4, z + 1.4, FLOOR + 1.7);
  // ---- the door ----
  across(-22, 0.24, -2.2, 2.2, -4.45, -1.85, '#7f887f');
  // ---- the engine room ----
  const PIPE = ['#a8aea6', '#8f3b2c', '#c2a03a', '#6f8a90'],
    pipe = (a, b, r, col) => {
      const ax = Math.abs(a[0] - b[0]) > 0.01 ? 'x' : Math.abs(a[1] - b[1]) > 0.01 ? 'y' : 'z',
        l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
        lo = a.map((v, i) => Math.min(v, b[i])),
        n = Math.ceil(l / 1.5);
      for (let i = 0; i < n; i++) {
        const q = [...lo],
          k = 'xyz'.indexOf(ax);
        q[k] += ((i + 0.5) * l) / n;
        g.cyl(q[0], q[1], q[2], r, l / n, col, 7, ax);
      }
      const w = [r * 2, r * 2, r * 2];
      w['xyz'.indexOf(ax)] = l;
      F.wall((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - w[1] / 2, (a[2] + b[2]) / 2, w[0], w[1], w[2]);
    };
  // first the pumps: a bundle of pipes across, and the way is under it on the left
  for (let i = 0; i < 4; i++) pipe([-X, -1.2 + i * 0.5, -27.6 + (i % 2) * 0.3], [X, -1.2 + i * 0.5, -27.6 + (i % 2) * 0.3], 0.17 + (i % 2) * 0.05, PIPE[i]);
  for (const x of [-5.3, -2.1]) pipe([x, FLOOR, -27.6], [x, TOP, -27.6], 0.2, PIPE[x < -4 ? 2 : 1]);
  for (const x of [-0.6, 2, 4.6]) box(x, FLOOR, -28, 1.7, 2.6, 2, '#5f7a6c'), g.cyl(x, FLOOR + 3, -28, 0.5, 1, '#5f7a6c', 10), F.wall(x, FLOOR, -28, 1.1, 3.6, 1.1);
  box(-3.7, FLOOR, -27.6, 3, 1.1, 0.5, '#4f5b54');
  // up onto the catwalk beside the engine
  const cat = (z0, z1) => {
    F.wall(-4.6, -0.75, (z0 + z1) / 2, 2.9, 0.12, z1 - z0);
    for (let z = z0 + 0.15; z < z1; z += 0.3) g.box(-4.6, -0.7, z, 2.9, 0.06, 0.09, '#b0a13f');
    for (const x of [-6, -3.2]) g.box(x, -0.7, (z0 + z1) / 2, 0.1, 0.16, z1 - z0, '#8d8a55');
  };
  cat(-45.5, -35);
  for (let i = 0; i < 9; i++) g.box(-4.6, FLOOR + 0.5 + i * 0.45, -33.2 - i * 0.2, 1.6, 0.05, 0.3, '#8d8a55'); // the stairs, seen from below
  F.wall(-4.6, FLOOR, -34.2, 1.6, 3, 1);
  for (let z = -45; z <= -35; z += 1.5) g.box(-6.05, -0.15, z, 0.05, 1.1, 0.05, '#c9b04a');
  g.box(-6.05, 0.4, -40.2, 0.05, 0.05, 10.4, '#c9b04a');
  for (const [z, x0, x1] of [[-35.6, -5.8, -3.3], [-41, -5.6, -3.45]]) {
    pipe([-X, 1.95, z], [-2.9, 1.95, z], 0.16, PIPE[1]);
    for (const x of [x0, x1]) pipe([x, -0.7, z], [x, TOP, z], 0.1, PIPE[2]);
  }
  for (let i = 0; i < 10; i++) g.box(-6.5, FLOOR + 0.6 + i * 1, -41, 0.9, 0.05, 0.05, '#c9b04a');
  // the engine: seven metres of block with six heads on it, and at its after end what glows
  box(-0.4, FLOOR, -38.3, 4.4, 5.4, 12.6, '#4f6a63');
  for (let i = 0; i < 6; i++) {
    const z = -33.4 - i * 1.95;
    box(-0.4, FLOOR + 5.4, z, 2.6, 1.5, 1.4, '#6d837a');
    g.cyl(-0.4, FLOOR + 7.1, z, 0.42, 0.5, '#c8c9bd', 10).cyl(-2.4, FLOOR + 4, z, 0.13, 2.4, '#c2a03a', 7).box(-2.62, FLOOR + 2.4, z, 0.1, 1.1, 1.2, '#3d5550').box(-2.7, FLOOR + 2.4, z, 0.08, 0.5, 0.5, '#8a978f');
  }
  g.cyl(1.2, FLOOR + 7.4, -38.3, 0.45, 12, '#9b9384', 10, 'z');
  F.wall(1.2, FLOOR + 6.9, -38.3, 1, 1, 12);
  // the turbo: a snail of iron, hot
  const t0 = g.p.length / 3;
  g.cyl(-0.7, 1.5, -46.6, 1.25, 0.9, '#c86a34', 16, 'z').cyl(-0.7, 1.5, -47.6, 0.8, 1.3, '#e08a44', 14, 'z').cyl(-0.7, 3.8, -46.6, 0.5, 3.2, '#a85a3a', 12).cyl(-0.7, 1.5, -48.5, 1.05, 0.7, '#8d938c', 16, 'z');
  box(-0.7, FLOOR, -47, 2, 5.4, 2.6, '#4f5b54');
  const t1 = g.p.length / 3;
  F.turboBox = F.wall(-0.7, 0.4, -47.4, 2.2, 2.2, 2.8);
  // boards with small lamps along the port side
  for (let i = 0; i < 5; i++) {
    const z = -30 - i * 4;
    box(6.6, FLOOR, z, 1.2, 3.4, 2.4, '#7d8a86');
    for (let k = 0; k < 10; k++) g.box(5.98, FLOOR + 1.6 + (k % 2) * 0.5, z - 0.9 + (k >> 1) * 0.42, 0.03, 0.14, 0.14, ['#ff5a3a', '#7dff8a', '#ffd25a'][k % 3]);
  }
  // lamps: a cage of wire with light in it
  const lit = g.p.length / 3;
  for (const [x, y, z, c] of LAMPS.slice(2)) g.box(x, y, z, 0.24, 0.2, 0.34, c[1] < 0.6 ? '#ff4a30' : '#fff0c8').box(x, (y + TOP) / 2 + 0.05, z, 0.03, TOP - y, 0.03, '#2a2520');
  // ---- the light ----
  const n = g.p.length / 3,
    raw = grime(g); // the colour without light, for the lamps that move
  for (let i = 0; i < n; i++) {
    const x = g.p[i * 3],
      y = g.p[i * 3 + 1],
      z = g.p[i * 3 + 2],
      nx = g.n[i * 3],
      ny = g.n[i * 3 + 1],
      nz = g.n[i * 3 + 2];
    let r = 0.008,
      e = 0.01,
      b = 0.013;
    if (i >= lit && g.c[i * 3] > 0.5) r = e = b = 5;
    else
      for (const [X, Y, Z, c, far] of LAMPS) {
        if (Z > -22 !== z > -22.05) continue;
        const dx = X - x,
          dy = Y - y,
          dz = Z - z,
          d = Math.hypot(dx, dy, dz) || 1,
          f = Math.max(0, 1 - d / far);
        if (!f) continue;
        const k = f * f * (0.16 + 0.84 * Math.max(0, (dx * nx + dy * ny + dz * nz) / d)) * (z < -22.05 ? 0.26 : 0.5);
        r += c[0] * k;
        e += c[1] * k;
        b += c[2] * k;
      }
    g.c[i * 3] *= r;
    g.c[i * 3 + 1] *= e;
    g.c[i * 3 + 2] *= b;
  }
  const o = g.build();
  o.setAttribute('alb', new T.BufferAttribute(raw, 3));
  o.userData.turbo = [t0, t1];
  return o;
}
// The same room after the hit: the snail torn open and bent, black, with edges that still glow, and soot on everything near it.
// Made together with the whole one, so that nothing is built in flight
const HOT = [-0.7, 1.5, -47];
export function blown(o) {
  const q = o.clone(),
    [a, b] = o.userData.turbo,
    P = q.attributes.position.array,
    C = q.attributes.color.array,
    A = q.attributes.alb.array;
  for (let i = 0; i < P.length / 3; i++) {
    const k = i * 3,
      x = P[k] - HOT[0],
      y = P[k + 1] - HOT[1],
      z = P[k + 2] - HOT[2],
      d = Math.hypot(x, y, z);
    if (d > 7) continue;
    let s = 0.05 + 0.95 * clamp((d - 1.6) / 5.4, 0, 1),
      glow = 0;
    if (i >= a && i < b) {
      // the same for all that meet in a corner, so that the plates hang together
      const h = Math.sin(Math.round(x * 9) * 12.99 + Math.round(y * 9) * 78.2 + Math.round(z * 9) * 37.7) * 43758.5,
        r = h - Math.floor(h),
        up = y > 1.2 ? (y - 1.2) * 0.75 : 0; // the pipe on top has come off and leans over the walkway
      if (y > -1.4) {
        const m = r < 0.28 ? 0.6 + r * 0.6 : 0.93 + r * 0.12;
        P[k] = HOT[0] + x * m + up * 0.8;
        P[k + 1] = HOT[1] + y * (y > 1.2 ? 0.8 : m);
        P[k + 2] = HOT[2] + z * m - up * 0.4;
      }
      s = 0.07 + r * 0.12;
      glow = r < 0.28 && y > -1.3 && y < 1.3 ? 0.12 : 0;
    }
    // burnt paint has no colour left
    const burnt = i >= a && i < b,
      cg = (C[k] + C[k + 1] + C[k + 2]) / 3,
      ag = (A[k] + A[k + 1] + A[k + 2]) / 3;
    for (let c = 0; c < 3; c++) {
      C[k + c] = (burnt ? cg : C[k + c]) * s + glow * [1, 0.17, 0.02][c];
      A[k + c] = (burnt ? ag : A[k + c]) * s;
    }
  }
  return q;
}
