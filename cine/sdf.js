// Soft shapes out of formulas (distance fields), turned into meshes: what boxes and cylinders cannot do. A body, a hood, a hand.
import * as T from 'three';
import { noise } from '../src/util.js';
const H = Math.hypot, mx = Math.max, mn = Math.min;
export const n3 = (x, y, z) => (noise(x + z * 0.71 + 40, y - z * 0.53 + 40) + noise(y + x * 0.37 + 80, z + 60)) / 2 - 0.5; // about -.5 to .5
export const ball = (p, c, r) => H(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r;
export const egg = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = H(x, y, z), g = H(x / r[0], y / r[1], z / r[2]); return k < 1e-6 ? -mn(...r) : (k * (k - 1)) / g; };
export const cap = (p, a, b, ra, rb = ra) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], u = p[0] - a[0], v = p[1] - a[1], w = p[2] - a[2], t = mx(0, mn(1, (u * x + v * y + w * z) / (x * x + y * y + z * z))); return H(u - x * t, v - y * t, w - z * t) - (ra + (rb - ra) * t); };
export const box = (p, c, s, r = 0.01) => { const x = Math.abs(p[0] - c[0]) - s[0] + r, y = Math.abs(p[1] - c[1]) - s[1] + r, z = Math.abs(p[2] - c[2]) - s[2] + r; return H(mx(x, 0), mx(y, 0), mx(z, 0)) + mn(mx(x, y, z), 0) - r; };
export const su = (a, b, k) => { const h = mx(k - Math.abs(a - b), 0) / k; return mn(a, b) - h * h * k * 0.25; }; // melt together
export const sd = (a, b, k) => -su(-a, b, k); // take b out of a
export const chain = (p, pts, r, k = 0.004) => { let d = 9; for (let i = 0; i < pts.length - 1; i++) d = su(d, cap(p, pts[i], pts[i + 1], r[i], r[i + 1]), k); return d; };
export function skin(f, lo, hi, h) {
  const N = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h / 8) * 8 + 1), [A, B, C] = N, F = new Float32Array(A * B * C).fill(9), id = (i, j, k) => i + A * (j + B * k), P = (i, j, k) => [lo[0] + i * h, lo[1] + j * h, lo[2] + k * h];
  const live = [];
  for (let k = 0; k < C - 1; k += 8) for (let j = 0; j < B - 1; j += 8) for (let i = 0; i < A - 1; i += 8) if (Math.abs(f(P(i + 4, j + 4, k + 4))) < h * 8.6) live.push([i, j, k]);
  for (const [i, j, k] of live) for (let c = 0; c < 9; c++) for (let b = 0; b < 9; b++) for (let a = 0; a < 9; a++) { const o = id(i + a, j + b, k + c); if (F[o] === 9) F[o] = f(P(i + a, j + b, k + c)); }
  const V = new Int32Array(A * B * C).fill(-1), pos = [], ix = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], q = new Float32Array(8);
  for (const [I, J, K] of live) for (let c = 0; c < 8; c++) for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) {
    const i = I + a, j = J + b, k = K + c; let s = 0; for (let e = 0; e < 8; e++) { q[e] = F[id(i + (e & 1), j + ((e >> 1) & 1), k + (e >> 2))]; if (q[e] < 0) s++; }
    if (s === 0 || s === 8) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [u, v] of E) if (q[u] < 0 !== q[v] < 0) { const t = q[u] / (q[u] - q[v]); x += (u & 1) + ((v & 1) - (u & 1)) * t; y += ((u >> 1) & 1) + (((v >> 1) & 1) - ((u >> 1) & 1)) * t; z += (u >> 2) + ((v >> 2) - (u >> 2)) * t; n++; }
    V[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h);
  }
  const D = [1, A, A * B], quad = (o, u, v, flip) => { const a = V[o - u - v], b = V[o - v], c = V[o], d = V[o - u]; if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? ix.push(a, c, b, a, d, c) : ix.push(a, b, c, a, c, d); };
  for (const [I, J, K] of live) for (let c = 0; c < 8; c++) for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) { const i = I + a, j = J + b, k = K + c, o = id(i, j, k), s = F[o] < 0; if (j > 0 && k > 0 && s !== F[o + D[0]] < 0) quad(o, D[1], D[2], !s); if (i > 0 && k > 0 && s !== F[o + D[1]] < 0) quad(o, D[2], D[0], !s); if (i > 0 && j > 0 && s !== F[o + D[2]] < 0) quad(o, D[0], D[1], !s); }
  const nor = new Float32Array(pos.length), e = h * 0.7;
  for (let i = 0; i < pos.length; i += 3) { const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], a = f([x + e, y, z]) - f([x - e, y, z]), b = f([x, y + e, z]) - f([x, y - e, z]), c = f([x, y, z + e]) - f([x, y, z - e]), l = H(a, b, c) || 1; nor[i] = a / l; nor[i + 1] = b / l; nor[i + 2] = c / l; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(ix); return g;
}
