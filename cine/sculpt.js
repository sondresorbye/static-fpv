// Soft shapes: a form is a function that says how far a point is from the surface (metres, less than 0 inside). It is made into a mesh here.
import * as T from 'three';
export const { min, max, abs, sqrt, hypot, sin, cos, exp, sign } = Math;
export const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mixn = (a, b, k) => a + (b - a) * k, st = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// joined softly, k metres wide
export const uni = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const cut = (a, b, k) => -uni(-a, b, k); // a without b
export const ell = (x, y, z, c, r) => { const X = (x - c[0]) / r[0], Y = (y - c[1]) / r[1], Z = (z - c[2]) / r[2], k = hypot(X, Y, Z), q = hypot(X / r[0], Y / r[1], Z / r[2]); return k < 1e-6 ? -min(...r) : (k * (k - 1)) / q; };
// from a to b, thickness ra to rb
export const cone = (x, y, z, a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = cl(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - (ra + (rb - ra) * t); };
export const along = (x, y, z, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; return ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz); };
export const rbox = (x, y, z, c, h, r) => { const X = abs(x - c[0]) - h[0] + r, Y = abs(y - c[1]) - h[1] + r, Z = abs(z - c[2]) - h[2] + r; return hypot(max(X, 0), max(Y, 0), max(Z, 0)) + min(max(X, Y, Z), 0) - r; };
// noise in space, -1 to 1
const PR = (() => { const a = new Uint8Array(512); let s = 1234567; for (let i = 0; i < 256; i++) a[i] = i; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 256; i++) a[256 + i] = a[i]; return a; })();
export const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = f(x - i), v = f(y - j), w = f(z - k), g = (a, b, c) => PR[(PR[(PR[(i + a) & 255] + j + b) & 255] + k + c) & 255] / 127.5 - 1, L = (a, b, t) => a + (b - a) * t; return L(L(L(g(0, 0, 0), g(1, 0, 0), u), L(g(0, 1, 0), g(1, 1, 0), u), v), L(L(g(0, 0, 1), g(1, 0, 1), u), L(g(0, 1, 1), g(1, 1, 1), u), v), w); };
// folds of cloth: long soft ridges with narrow valleys, bent out of line. 0 to 1
export const folds = (x, y, z) => { const a = n3(x * 0.6 + 9, y * 0.6, z * 0.6) * 1.3, b = 1 - abs(n3(x + a, y - a, z + a * 0.7)), c = 1 - abs(n3(x * 2.1 + 5 + a, y * 2.1, z * 2.1 - a)); return b * b * 0.7 + c * c * 0.3; };
// the mesh. box: [x0,y0,z0,x1,y1,z1], h: size of a cell
export function sculpt(f, box, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((box[i + 3] - box[i]) / h) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), B = 5, id = (i, j, k) => i + nx * (j + ny * k), P = (i, a) => box[a] + i * h;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(P(i + B / 2, 0), P(j + B / 2, 1), P(k + B / 2, 2)), far = abs(c) > h * B * 1.35;
    for (let q = k; q < min(nz, k + B); q++) for (let p = j; p < min(ny, j + B); p++) for (let o = i; o < min(nx, i + B); o++) D[id(o, p, q)] = far ? c : f(P(o, 0), P(p, 1), P(q, 2));
  }
  const V = [], I = [], M = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let s = 0; for (let e = 0; e < 8; e++) if (D[id(i + (e & 1), j + ((e >> 1) & 1), k + (e >> 2))] < 0) s++;
    if (s === 0 || s === 8) continue;
    let X = 0, Y = 0, Z = 0, m = 0;
    for (let e = 0; e < 8; e++) for (let a = 1; a < 8; a <<= 1) if (!(e & a)) { const g = e | a, p = D[id(i + (e & 1), j + ((e >> 1) & 1), k + (e >> 2))], q = D[id(i + (g & 1), j + ((g >> 1) & 1), k + (g >> 2))]; if (p < 0 === q < 0) continue; const t = p / (p - q); X += (e & 1) + (a === 1 ? t : 0); Y += ((e >> 1) & 1) + (a === 2 ? t : 0); Z += (e >> 2) + (a === 4 ? t : 0); m++; }
    M[id(i, j, k)] = V.length / 3; V.push(P(i + X / m, 0), P(j + Y / m, 1), P(k + Z / m, 2));
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const d = D[id(i, j, k)] < 0, q = (a, b, c, e, r) => { if (min(a, b, c, e) < 0) return; r ? I.push(a, b, c, a, c, e) : I.push(a, c, b, a, e, c); };
    if (d !== D[id(i + 1, j, k)] < 0) q(M[id(i, j - 1, k - 1)], M[id(i, j, k - 1)], M[id(i, j, k)], M[id(i, j - 1, k)], d);
    if (d !== D[id(i, j + 1, k)] < 0) q(M[id(i - 1, j, k - 1)], M[id(i - 1, j, k)], M[id(i, j, k)], M[id(i, j, k - 1)], d);
    if (d !== D[id(i, j, k + 1)] < 0) q(M[id(i - 1, j - 1, k)], M[id(i, j - 1, k)], M[id(i, j, k)], M[id(i - 1, j, k)], d);
  }
  // the slope of the function itself is the normal: sharper than the triangles
  const N = new Float32Array(V.length), e = h * 0.45;
  for (let i = 0; i < V.length; i += 3) { const [x, y, z] = [V[i], V[i + 1], V[i + 2]], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setIndex(I); return g;
}
