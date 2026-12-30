import * as T from 'three';
import { clamp, rng, Geo, sharedNoise } from './util.js';
import { clouds } from './look.js';
import { C } from './brand.js';
import { NET } from './hitshape.js';
// The look of the vehicles: a builder that rounds edges and remembers wear, dirt and shade in each corner, the parts they are put
// together from, and the one material they are all drawn with. Everything is made here in code. Invented designs, game sizes.

// What a surface is. The shader reads it from the corners.
const CAMO = 0,
  PAINT = 1,
  RUBBER = 2,
  GLASS = 3,
  CLOTH = 4,
  WOOD = 5,
  METAL = 6,
  LAMP = 7,
  PANEL = 8; // our colour on our own vehicles: hardly any dirt, it has to be seen
export const KIND = { CAMO, PAINT, RUBBER, GLASS, CLOTH, WOOD, METAL, LAMP, PANEL };
// the colours older models use, and what they stand for
const KNOWN = { '#1d1b19': RUBBER, '#191817': RUBBER, '#15191b': GLASS, '#14181a': GLASS, '#15191c': GLASS, '#0e0f10': GLASS, '#6b5b3c': WOOD, '#6e6140': WOOD, '#5f5b3b': WOOD, '#6d5a40': WOOD, '#d9d5b8': LAMP, '#f3e6bf': LAMP, '#fff3d2': LAMP, '#cfcab0': LAMP, '#6b6a4b': CLOTH, '#8a7c5c': CLOTH, '#7c7052': CLOTH, '#958767': CLOTH, '#75694c': CLOTH, '#6a5f45': CLOTH, '#7d7156': CLOTH, '#4b4a40': METAL, '#2a2a26': METAL, '#2b2c26': METAL, [C.cloth]: PANEL };
const PITCH = 0.19; // m from one track link to the next
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len = (a) => Math.hypot(a[0], a[1], a[2]),
  unit = (a) => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  mid = (a) => a.reduce((s, p) => add(s, p, 1 / a.length), [0, 0, 0]),
  mix = (a, b, t) => add(a, sub(b, a), t);
const V = new T.Vector3(),
  HEX = [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [6, 7, 3, 2], [5, 6, 2, 1], [7, 4, 0, 3]];

// ---- the builder ----
// Takes the same calls as Geo. far: the simple version for a distance.
export class Kit extends Geo {
  constructor(far = false, camo = false, off = null) {
    super();
    this.far = far;
    this.camo = camo;
    this.turret = off ? 5 : 0;
    this.off = off || [0, 0, 0]; // where this part sits on the vehicle, for the dirt and the shade
    this.e = []; // edge, shade, kind, oil
    this.f = []; // height, sag, when it is shown, soot
    this.w = []; // wheel: middle y and z, radius, middle x
    this.s = []; // place in the stencil picture
    this.solid = []; // does it throw shade
    this.q = {}; // what holds for the parts that are added now
    this.src = []; // [x, y, z, r, 'oil' or 'hot']
    this.R = rng(41);
  }
  // k.with({ kind, oil, hot, sag, show, wheel, thin, bevel }, () => parts)
  with(o, f) {
    const old = this.q;
    this.q = { ...old, ...o };
    f(this);
    this.q = old;
    return this;
  }
  from(x, y, z, r, what = 'oil') {
    this.src.push([x + this.off[0], y + this.off[1], z + this.off[2], r, what]);
    return this;
  }
  // points here are finished: the matrix has been used
  raw(P, N, col, E, S) {
    const q = this.q,
      kind = q.kind ?? KNOWN[col] ?? (this.camo ? CAMO : PAINT);
    this.col.set(col);
    for (let i = 0; i < 3; i++) {
      this.p.push(P[i][0], P[i][1], P[i][2]);
      this.n.push(N[i][0], N[i][1], N[i][2]);
      this.c.push(this.col.r * (this.tone || 1), this.col.g * (this.tone || 1), this.col.b * (this.tone || 1));
      this.e.push(E ? E[i] : 0, 1, kind, q.oil || 0);
      this.f.push(0, q.sag ?? 1, q.show || 0, q.hot || 0);
      if (q.wheel) this.w.push(...q.wheel);
      else this.w.push(0, 0, 0, this.turret);
      S ? this.s.push(S[i][0], S[i][1]) : this.s.push(0, 0);
    }
    this.solid.push(!q.thin && q.show !== 2 ? 1 : 0);
  }
  pt(a) {
    V.set(a[0], a[1], a[2]).applyMatrix4(this.m);
    return [V.x, V.y, V.z];
  }
  tri(a, b, c, col) {
    const A = this.pt(a),
      B = this.pt(b),
      D = this.pt(c),
      n = unit(cross(sub(B, A), sub(D, A)));
    this.raw([A, B, D], [n, n, n], col);
  }
  // four finished points in a ring, turned so that they face n
  face(p, n, col, N, E, S) {
    const turn = dot(cross(sub(p[1], p[0]), sub(p[2], p[0])), n) + dot(cross(sub(p[2], p[0]), sub(p[3] || p[2], p[0])), n) < 0,
      t = (i, j, k) => {
        if (turn) [j, k] = [k, j];
        const I = [i, j, k];
        this.raw(I.map((x) => p[x]), N ? I.map((x) => N[x]) : [n, n, n], col, E && I.map((x) => E[x]), S && I.map((x) => S[x]));
      };
    t(0, 1, 2);
    if (p.length > 3) t(0, 2, 3);
  }
  // a convex solid with rounded edges. v: corners, F: the ring of corners round each side
  poly(v, F, col, bevel = this.q.bevel ?? 0.022) {
    const P = v.map((a) => this.pt(a)),
      c = mid(P),
      n = [],
      ins = new Map(),
      old = this.tone;
    this.tone = (old || 1) * (0.94 + 0.12 * this.R()); // no two plates have quite the same paint
    let short = 9;
    for (const f of F) for (let i = 0; i < f.length; i++) short = Math.min(short, len(sub(P[f[i]], P[f[(i + 1) % f.length]])));
    const plain = this.far || short < 0.11 || !bevel,
      b = Math.min(bevel, short * 0.22);
    F.forEach((f, k) => {
      let m = [0, 0, 0];
      for (let i = 1; i < f.length - 1; i++) m = add(m, cross(sub(P[f[i]], P[f[0]]), sub(P[f[i + 1]], P[f[0]])));
      m = unit(m);
      if (dot(m, sub(mid(f.map((i) => P[i])), c)) < 0) (m = m.map((x) => -x)), (F[k] = f = [...f].reverse());
      n.push(m);
      if (plain) return this.side(f.map((i) => P[i]), m, col, 0.32);
      const L = f.length,
        q = f.map((i, j) => {
          const A = unit(sub(P[f[(j + 1) % L]], P[i])),
            B = unit(sub(P[f[(j + L - 1) % L]], P[i])),
            s = Math.max(0.3, len(cross(A, B))),
            r = add(add(P[i], A, b / s), B, b / s);
          ins.set(k * 64 + i, r);
          return r;
        });
      this.side(q, m, col, 0.55);
    });
    if (!plain) {
      const seen = new Map();
      F.forEach((f, k) =>
        f.forEach((i, j) => {
          const o = f[(j + 1) % f.length],
            key = Math.min(i, o) * 64 + Math.max(i, o);
          if (!seen.has(key)) return void seen.set(key, k);
          const g = seen.get(key);
          this.face([ins.get(k * 64 + i), ins.get(k * 64 + o), ins.get(g * 64 + o), ins.get(g * 64 + i)], unit(add(n[k], n[g])), col, [n[k], n[k], n[g], n[g]], [1, 1, 1, 1]);
        }),
      );
      P.forEach((p, i) => {
        const at = F.map((f, k) => (f.includes(i) ? k : -1)).filter((k) => k >= 0);
        if (at.length === 3) this.face(at.map((k) => ins.get(k * 64 + i)), unit(at.reduce((s, k) => add(s, n[k]), [0, 0, 0])), col, at.map((k) => n[k]), [1, 1, 1]);
      });
    }
    this.tone = old;
    return this;
  }
  // one side: a worn rim, and inside it a net that is fine enough for shade and dirt
  side(p, n, col, e) {
    const L = p.length,
      size = Math.min(...p.map((a, i) => len(sub(a, p[(i + 1) % L]))));
    if (this.far || size < 0.42) {
      if (L > 4) {
        const m = mid(p);
        return p.forEach((a, i) => this.face([m, a, p[(i + 1) % L]], n, col, null, [e * 0.4, e, e]));
      }
      return this.face(p, n, col, null, p.map(() => e * 0.6));
    }
    const w = 0.05,
      q = p.map((a, j) => {
        const A = unit(sub(p[(j + 1) % L], a)),
          B = unit(sub(p[(j + L - 1) % L], a)),
          s = Math.max(0.3, len(cross(A, B)));
        return add(add(a, A, w / s), B, w / s);
      });
    p.forEach((a, i) => this.face([a, p[(i + 1) % L], q[(i + 1) % L], q[i]], n, col, null, [e, e, 0, 0]));
    if (L === 4) {
      const cell = this.q.cell || 0.75,
        nu = clamp(Math.ceil(Math.max(len(sub(q[1], q[0])), len(sub(q[2], q[3]))) / cell), 1, 9),
        nv = clamp(Math.ceil(Math.max(len(sub(q[3], q[0])), len(sub(q[2], q[1]))) / cell), 1, 9),
        at = (i, j) => mix(mix(q[0], q[1], i / nu), mix(q[3], q[2], i / nu), j / nv);
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) this.face([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], n, col);
    } else {
      const m = mid(q);
      q.forEach((a, i) => this.face([m, a, q[(i + 1) % L]], n, col));
    }
  }
  quad(a, b, c, d, col) {
    const p = [a, b, c, d].map((x) => this.pt(x)),
      n = unit(add(cross(sub(p[1], p[0]), sub(p[2], p[0])), cross(sub(p[2], p[0]), sub(p[3], p[0]))));
    this.face(p, n, col);
  }
  hexa(v, col) {
    this.poly(v, HEX.map((f) => [...f]), col);
  }
  box(x, y, z, w, h, d, col, ...a) {
    if (this.far && Math.max(w, h, d) < 0.2) return this;
    return super.box(x, y, z, w, h, d, col, ...a);
  }
  // a shape drawn from the side, [z, y, half its width], and given that width. The width may only follow the height.
  prism(pts, col, bevel, x = 0) {
    const n = pts.length,
      v = [...pts.map(([z, y, w]) => [x - w, y, z]), ...pts.map(([z, y, w]) => [x + w, y, z])],
      F = [pts.map((_, i) => i), pts.map((_, i) => n + i)];
    for (let i = 0; i < n; i++) F.push([i, (i + 1) % n, n + ((i + 1) % n), n + i]);
    return this.poly(v, F, col, bevel);
  }
  // turned on a lathe: prof is [radius, along the axis, wear] from the low end to the high one
  lathe(x, y, z, axis, prof, col, seg = 14, o = {}) {
    if (this.far) seg = Math.max(6, Math.ceil(seg * 0.5));
    const c = [x, y, z],
      [A, U, W] = axis === 'x' ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : axis === 'y' ? [[0, 1, 0], [0, 0, 1], [1, 0, 0]] : [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
      nm = this.nm.setFromMatrix4(this.m),
      dir = (a) => {
        V.set(...a).applyMatrix3(nm).normalize();
        return [V.x, V.y, V.z];
      },
      ring = (a) => add(add([0, 0, 0], U, Math.cos(a)), W, Math.sin(a)),
      N = prof.slice(1).map((q, i) => unit([q[1] - prof[i][1], prof[i][0] - q[0], 0]));
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, t0, e0 = 0] = prof[j],
        [r1, t1, e1 = 0] = prof[j + 1];
      if (r0 < 1e-4 && r1 < 1e-4) continue;
      // soft where the outline turns only a little, a corner where it turns much
      const soft = (k) => (k < 0 || k >= N.length || dot(N[k], N[j]) < (o.soft ?? 0.72) ? N[j] : unit(add(N[j], N[k]))),
        n0 = soft(j - 1),
        n1 = soft(j + 1);
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * 6.28319,
          b = ((i + 1) / seg) * 6.28319,
          ca = ring(a),
          cb = ring(b),
          p = (R, r, t) => this.pt(add(add(c, R, r), A, t)),
          d = (R, k) => dir(add([R[0] * k[0], R[1] * k[0], R[2] * k[0]], A, k[1])),
          P = [p(ca, r0, t0), p(cb, r0, t0), p(cb, r1, t1), p(ca, r1, t1)],
          M = [d(ca, n0), d(cb, n0), d(cb, n1), d(ca, n1)],
          E = [e0, e0, e1, e1],
          f = dir(add([(ca[0] + cb[0]) * N[j][0], (ca[1] + cb[1]) * N[j][0], (ca[2] + cb[2]) * N[j][0]], A, 2 * N[j][1])),
          s = r0 < 1e-4 ? [0, 2, 3] : r1 < 1e-4 ? [0, 1, 2] : null;
        s ? this.face(s.map((k) => P[k]), f, col, s.map((k) => M[k]), s.map((k) => E[k])) : this.face(P, f, col, M, E);
      }
    }
    return this;
  }
  cyl(x, y, z, r, h, col, seg = 10, axis = 'y', r2 = r) {
    // wheels as older models write them: a dark roller, and a smaller one in it for the rim
    if (axis === 'x' && r === r2 && r > 0.18) {
      if (col === '#1d1b19' && r > 0.3) return wheel(this, x, y, z, r, h, { steer: z > 1.3 });
      if (col === '#4b4a40') return this;
    }
    if (this.far && Math.max(r * 2, h) < 0.22) return this;
    const b = r > 0.1 && r2 > 0.1 && h > 0.08 && !this.far ? 0.018 : 0;
    return this.lathe(x, y, z, axis, b ? [[0, -h / 2], [r - b, -h / 2, 0.8], [r, -h / 2 + b, 1], [r2, h / 2 - b, 1], [r2 - b, h / 2, 0.8], [0, h / 2]] : [[0, -h / 2], [r, -h / 2, 0.5], [r2, h / 2, 0.5], [0, h / 2]], col, Math.max(seg, r > 0.25 ? 16 : seg));
  }
  // a pipe, rope or bar through a row of points. r may be a list
  tube(pts, r, col, seg = 5) {
    if (this.far) seg = 3;
    const P = pts.map((p) => this.pt(p)),
      rr = (i) => (Array.isArray(r) ? r[i] : r),
      R = [];
    let up = Math.abs(unit(sub(P[1], P[0]))[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    P.forEach((p, i) => {
      const t = unit(sub(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)])),
        a = unit(cross(t, up)),
        b = cross(a, t);
      up = b;
      R.push([...Array(seg)].map((_, k) => {
        const g = (k / seg) * 6.28319,
          d = add(a.map((v) => v * Math.cos(g)), b, Math.sin(g));
        return [add(p, d, rr(i)), d];
      }));
    });
    for (let i = 0; i < P.length - 1; i++)
      for (let k = 0; k < seg; k++) {
        const a = R[i][k],
          b = R[i][(k + 1) % seg],
          c = R[i + 1][(k + 1) % seg],
          d = R[i + 1][k];
        this.face([a[0], b[0], c[0], d[0]], unit(add(a[1], b[1])), col, [a[1], b[1], c[1], d[1]], [0.4, 0.4, 0.4, 0.4]);
      }
    for (const [i, s] of [[0, -1], [P.length - 1, 1]])
      if (rr(i) > 0.03) for (let k = 1; k < seg - 1; k++) this.face([R[i][0][0], R[i][k][0], R[i][k + 1][0]], unit(sub(P[i], P[i - s])), col);
    return this;
  }
  // a net of points with soft shading: cloth, domes. g[i][j] is a point, out: which way is outside at a point
  sheet(g, out, col) {
    const P = g.map((r) => r.map((p) => this.pt(p))),
      N = P.map((r, i) =>
        r.map((p, j) => {
          const a = sub(P[Math.min(i + 1, P.length - 1)][j], P[Math.max(i - 1, 0)][j]),
            b = sub(r[Math.min(j + 1, r.length - 1)], r[Math.max(j - 1, 0)]),
            n = unit(cross(a, b)),
            o = out(g[i][j]);
          return dot(n, o) < 0 ? n.map((v) => -v) : n;
        }),
      );
    for (let i = 0; i < P.length - 1; i++)
      for (let j = 0; j < P[0].length - 1; j++) {
        const I = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]],
          M = I.map(([a, b]) => N[a][b]);
        this.face(I.map(([a, b]) => P[a][b]), unit(mid(M)), col, M);
      }
    return this;
  }
  // Painted text. o: its middle, u and v: right and up on the surface, h: height of the letters
  text(t, o, u, v, h, col) {
    const r = STENCIL[t];
    if (this.far || !r) return this;
    const w = (h * r[4]) / 2,
      U = unit(u),
      W = unit(v),
      n = cross(U, W),
      c = add(o, n, 0.007),
      p = [[-w, -h / 2], [w, -h / 2], [w, h / 2], [-w, h / 2]].map(([a, b]) => this.pt(add(add(c, U, a), W, b))),
      N = unit(cross(sub(p[1], p[0]), sub(p[3], p[0])));
    this.with({ thin: 1 }, () => this.face(p, N, col, null, null, [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]));
    return this;
  }
  build() {
    if (!this.done) shade([this]);
    const g = new T.BufferGeometry(),
      n = this.p.length / 3,
      E = new Uint8Array(n * 4),
      F = new Uint8Array(n * 4),
      K = new Uint8Array(n * 4),
      N = new Int8Array(n * 4),
      S = new Uint16Array(n * 2);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        N[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127);
        K[i * 4 + k] = Math.round(Math.sqrt(clamp(this.c[i * 3 + k], 0, 1)) * 255);
      }
      const e = i * 4;
      E[e] = this.e[e] * 255;
      E[e + 1] = this.e[e + 1] * 255;
      E[e + 2] = this.e[e + 2] * 28;
      E[e + 3] = clamp(this.e[e + 3], 0, 1) * 255;
      F[e] = clamp(this.f[e] / 4, 0, 1) * 255;
      F[e + 1] = clamp(this.f[e + 1], 0, 1) * 255;
      F[e + 2] = this.f[e + 2] * 40; // 6 is the most
      F[e + 3] = clamp(this.f[e + 3], 0, 1) * 255;
      S[i * 2] = this.s[i * 2] * 65535;
      S[i * 2 + 1] = this.s[i * 2 + 1] * 65535;
    }
    const B = (k, a, s, m) => g.setAttribute(k, new T.BufferAttribute(a, s, m));
    B('position', new Float32Array(this.p), 3);
    B('normal', N, 4, true);
    B('aC', K, 4, true);
    B('aE', E, 4, true);
    B('aF', F, 4, true);
    B('aW', new Float32Array(this.w), 4);
    B('aS', S, 2, true);
    g.computeBoundingSphere();
    return g;
  }
}

// ---- shade ----
// How much of the sky each corner sees, looked up in a coarse model of the whole vehicle. Also the height over the ground, and how close
// it is to what is oily or has burnt.
const DIRS = [];
for (let i = 0; i < 30; i++) {
  const y = 1 - (2 * i + 1) / 30,
    r = Math.sqrt(1 - y * y);
  DIRS.push([Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r]);
}
export function shade(kits) {
  for (const _ of shading(kits));
}
// the same in small steps, for those who make a vehicle while the menu stands
function* shading(kits) {
  const Q = 0.11,
    lo = [1e9, 0, 1e9],
    hi = [-1e9, 0, -1e9];
  for (const k of kits) for (let i = 0; i < k.p.length; i += 3) for (let a = 0; a < 3; a++) (lo[a] = Math.min(lo[a], k.p[i + a] + k.off[a])), (hi[a] = Math.max(hi[a], k.p[i + a] + k.off[a]));
  lo[1] = 0;
  const n = hi.map((h, a) => Math.ceil((h - lo[a]) / Q) + 2),
    G = new Uint8Array(n[0] * n[1] * n[2]),
    at = (x, y, z) => {
      const i = Math.floor((x - lo[0]) / Q) + 1,
        j = Math.floor((y - lo[1]) / Q),
        k = Math.floor((z - lo[2]) / Q) + 1;
      return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? -1 : (k * n[1] + j) * n[0] + i;
    };
  for (const k of kits)
    for (let t = 0; t < k.solid.length; t++) {
      if (t % 400 === 399) yield;
      if (!k.solid[t]) continue;
      const o = t * 9,
        q = k.p,
        A = [q[o] + k.off[0], q[o + 1] + k.off[1], q[o + 2] + k.off[2]],
        B = [q[o + 3] - q[o], q[o + 4] - q[o + 1], q[o + 5] - q[o + 2]],
        D = [q[o + 6] - q[o], q[o + 7] - q[o + 1], q[o + 8] - q[o + 2]],
        m = Math.min(60, Math.ceil(Math.max(len(B), len(D)) / (Q * 0.7)) + 1);
      for (let i = 0; i <= m; i++)
        for (let j = 0; j <= m - i; j++) {
          const c = at(A[0] + (B[0] * i + D[0] * j) / m, A[1] + (B[1] * i + D[1] * j) / m, A[2] + (B[2] * i + D[2] * j) / m);
          if (c >= 0) G[c] = 1;
        }
    }
  const STEPS = [1, 2, 3.2, 4.8, 7, 10].map((s) => s * Q),
    src = kits.flatMap((k) => k.src);
  const known = new Map(); // corners share their places
  for (const k of kits) {
    for (let i = 0, v = 0; i < k.p.length; i += 3, v += 4) {
      if (i % 1500 === 1497) yield;
      const nx = k.n[i],
        ny = k.n[i + 1],
        nz = k.n[i + 2],
        X = k.p[i] + k.off[0],
        Y = k.p[i + 1] + k.off[1],
        Z = k.p[i + 2] + k.off[2],
        x = X + nx * Q * 1.25,
        y = Y + ny * Q * 1.25,
        z = Z + nz * Q * 1.25;
      const key = (((Math.round(X * 40) + 200) * 331 + Math.round(Y * 40)) * 641 + Math.round(Z * 40) + 300) * 1000 + Math.round(nx * 4 + 4) * 100 + Math.round(ny * 4 + 4) * 10 + Math.round(nz * 4 + 4);
      let s = 0,
        w = 0;
      const had = known.get(key);
      if (had === undefined) for (let b = 0; b < 30; b++) {
        const d = DIRS[b],
          c = d[0] * nx + d[1] * ny + d[2] * nz;
        if (c < 0.12) continue;
        w += c;
        for (let a = 0; a < 6; a++) {
          const t = STEPS[a];
          if (y + d[1] * t < 0) {
            s += c * 0.55;
            break;
          }
          const g = at(x + d[0] * t, y + d[1] * t, z + d[2] * t);
          if (g < 0) break;
          if (G[g]) {
            s += c * (1 - t / 1.5);
            break;
          }
        }
      }
      k.e[v + 1] = had ?? clamp(1.04 - (s / w) * 1.05, 0.12, 1);
      if (had === undefined) known.set(key, k.e[v + 1]);
      k.f[v] = Y;
      for (const [a, b, c, r, what] of src) {
        // soot climbs, oil runs down
        const u = Y - b,
          e = clamp(1 - Math.hypot(X - a, what === 'hot' ? (u > 0 ? u * 0.55 : u * 1.5) : u, Z - c) / r, 0, 1);
        if (what === 'hot') k.f[v + 3] = Math.max(k.f[v + 3], e);
        else k.e[v + 3] = Math.max(k.e[v + 3], e);
      }
    }
    k.done = true;
  }
}

// ---- stencils ----
// One small picture with all the text, white on black. Numbers have no lone round figure, and no letter stands alone.
// The numbers come four times, one row under the other: each vehicle reads its own row (uV.y).
const ROWS = [
    ['217', '346', '58-14', '15-32', '73', '681', '42-97'],
    ['234', '351', '27-63', '48-16', '85', '672', '91-45'],
    ['162', '327', '64-31', '73-58', '46', '619', '36-82'],
    ['275', '384', '39-75', '21-94', '67', '653', '57-28'],
  ],
  LINES = ['ОГНЕОПАСНО', 'НЕ КУРИТЬ', 'БОЕПРИПАСЫ', 'ВЫСОКОЕ НАПРЯЖЕНИЕ', 'НЕ СТОЯТЬ СЗАДИ', 'МАКС 60 КМ/Ч', 'БУКСИР'],
  STENCIL = {};
let picture = null;
function stencils() {
  if (picture) return picture;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 320;
  const x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, 1024, 320);
  x.textBaseline = 'alphabetic';
  let X = 6,
    Y = 0;
  const put = (t, big, key) => {
    const s = big ? 46 : 24,
      H = big ? 48 : 28;
    x.font = `bold ${s}px "Arial Narrow", Arial, sans-serif`;
    const w = Math.ceil((x.measureText(t) || {}).width || s * 0.6 * t.length) + 6;
    if (X + w > 1018) (X = 6), (Y += H + 4);
    x.fillStyle = '#fff';
    x.fillText(t, X + 3, Y + H * 0.86);
    if (key) STENCIL[t] = [X / 1024, 1 - (Y + H) / 320, (X + w) / 1024, 1 - Y / 320, w / H];
    // the bridges that hold a stencil together
    x.fillStyle = '#000';
    x.fillRect(X, Y + H * 0.5, w, big ? 2 : 1);
    X += w + 6;
  };
  ROWS.forEach((r, i) => {
    X = 6;
    Y = i * 52;
    for (const t of r) put(t, true, !i);
  });
  X = 6;
  Y = 208;
  for (const t of LINES) put(t, false, true);
  picture = new T.CanvasTexture(c);
  picture.generateMipmaps = true;
  picture.anisotropy = 4;
  return picture;
}

// ---- parts ----
const DARK = '#23211e',
  STEEL = '#55534c',
  CANVAS = '#77745a',
  PLANK = '#7a6a4a';
// A wheel with a tyre that has tread, and a rim. It turns with the way driven, and the ones in front steer.
export function wheel(k, x, y, z, r, w, o = {}) {
  const s = Math.sign(x) || 1,
    h = w / 2,
    rim = r * (o.rim || 0.56),
    fix = o.fixed ? null : [y, z, r + (o.steer ? 10 : 0), x],
    seg = o.seg || 16,
    col = o.col || '#5a5b4b',
    tread = r - 0.035;
  k.with({ wheel: fix, sag: o.sag ?? 1, bevel: 0 }, () => {
    const D = '#2a2826';
    if (k.far) {
      const m = (L) => (s > 0 ? L : L.map(([a, t]) => [a, -t]).reverse());
      k.with({ kind: RUBBER, show: 1 }, () => k.lathe(x, y, z, 'x', m([[0, -h], [r, -h], [r, h * 0.9], [rim, h]]), D, 20));
      return k.lathe(x, y, z, 'x', m([[rim, h], [rim * 0.6, h * 0.5], [0, h * 0.7]]), col, 14);
    }
    k.with({ kind: RUBBER, show: 1 }, () => {
      k.lathe(x, y, z, 'x', [[rim, -h * 0.72], [rim * 1.06, -h * 0.95], [r * 0.82, -h * 1.02], [tread, -h * 0.8]], D, seg);
      k.lathe(x, y, z, 'x', [[tread, h * 0.8], [r * 0.82, h * 1.02], [rim * 1.06, h * 0.95], [rim, h * 0.72]], D, seg);
      // lugs: the two halves of the tread go up and down out of step
      const n = seg * 2,
        P = (i, t, half) => {
          const a = ((i + half * 0.9) / n) * 6.28319,
            q = i & 1 ? r + 0.004 : tread - 0.004;
          return k.pt([x + t * h * 0.84, y + Math.cos(a) * q, z + Math.sin(a) * q]);
        };
      for (const half of [-1, 1])
        for (let i = 0; i < n; i++) {
          const a = ((i + 0.5) / n) * 6.28319,
            p = [P(i, 0, 0), P(i + 1, 0, 0), P(i + 1, half, 1), P(i, half, 1)],
            m = [0, Math.cos(a), Math.sin(a)];
          let nn = unit(cross(sub(p[1], p[0]), sub(p[3], p[0])));
          if (dot(nn, m) < 0) nn = nn.map((v) => -v);
          k.face(p, nn, D);
        }
    });
    // the rim: a deep dish with a hub, bolts and, on a lorry, holes
    k.with({ kind: PAINT }, () => {
      const q = s > 0 ? 1 : -1,
        L = [[rim, h * 0.7, 1], [rim * 0.9, h * 0.62, 0.5], [rim * 0.8, h * 0.2], [rim * 0.52, h * 0.34], [rim * 0.36, h * 0.4, 0.5], [rim * 0.3, h * 0.78, 1], [0, h * 0.82]];
      k.lathe(x, y, z, 'x', q > 0 ? L : L.map(([a, t, e]) => [a, -t, e]).reverse(), col, seg);
      k.lathe(x, y, z, 'x', q > 0 ? [[0, -h * 0.5], [rim, -h * 0.6]] : [[rim, h * 0.6], [0, h * 0.5]], '#2b2a27', 8);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.0472 + 0.3;
        k.with({ kind: METAL }, () => k.box(x + q * h * 0.42, y + Math.cos(a) * rim * 0.45, z + Math.sin(a) * rim * 0.45, 0.03, 0.03, 0.03, '#6d6a60'));
        if (o.holes !== false) {
          const c = [x + q * (h * 0.27 + 0.006), y + Math.cos(a + 0.5) * rim * 0.66, z + Math.sin(a + 0.5) * rim * 0.66],
            b = 0.05 * (r / 0.56);
          k.with({ kind: RUBBER, oil: 0.6 }, () => k.quad(...(q > 0 ? [[-b, b], [-b, -b], [b, -b], [b, b]] : [[-b, -b], [-b, b], [b, b], [b, -b]]).map(([dy, dz]) => [c[0], c[1] + dy, c[2] - dz]), '#0b0b0a'));
        }
      }
    });
  });
  return k;
}
// A track round the wheels: links that move along it. C: circles [z, y, r] in the order the track meets them, from the front over the
// bottom to the back and over the top.
export function track(k, x, w, C2, sag = 0.05) {
  const n = C2.length,
    S = [];
  // where the line that touches two circles from outside leaves them, as an angle in (z, y)
  const ang = C2.map((a, i) => {
    const b = C2[(i + 1) % n],
      dz = b[0] - a[0],
      dy = b[1] - a[1];
    return Math.atan2(dy, dz) + Math.PI / 2 - Math.asin((a[2] - b[2]) / Math.hypot(dz, dy));
  });
  let loop = 0;
  for (let i = 0; i < n; i++) {
    const a = C2[i],
      b = C2[(i + 1) % n],
      p = [a[0] + Math.cos(ang[i]) * a[2], a[1] + Math.sin(ang[i]) * a[2]],
      q = [b[0] + Math.cos(ang[i]) * b[2], b[1] + Math.sin(ang[i]) * b[2]],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    S.push({ l, line: 1, g: ang[i], p, q, top: p[1] > 0.5 && q[1] > 0.5 });
    let da = ang[(i + 1) % n] - ang[i];
    while (da > 0) da -= 6.28319;
    while (da < -6.28319) da += 6.28319;
    if (da < -3.6) da += 6.28319; // hardly any turn at all, the other way
    S.push({ l: Math.abs(da) * b[2], c: b, a0: ang[i], da });
  }
  for (const s of S) loop += s.l;
  const N = Math.round(loop / PITCH / (k.far ? 3 : 1)),
    p = loop / N,
    h = 0.055,
    W = w / 2;
  for (let i = 0; i < N; i++) {
    let d = i * p,
      j = 0;
    while (d > S[j].l && j < S.length - 1) d -= S[j++].l;
    const s = S[j];
    let z, y, g, wh, ct;
    if (s.line) {
      const t = d / s.l;
      z = s.p[0] + (s.q[0] - s.p[0]) * t;
      y = s.p[1] + (s.q[1] - s.p[1]) * t - (s.top ? sag * (1 - Math.pow(Math.abs(((t * 3) % 1) * 2 - 1), 2)) : 0);
      g = s.g;
      ct = unit([0, s.q[1] - s.p[1], s.q[0] - s.p[0]]);
      wh = [ct[1], ct[2], -6, x];
    } else {
      g = s.a0 + (s.da * d) / (s.l || 1);
      z = s.c[0] + Math.cos(g) * s.c[2];
      y = s.c[1] + Math.sin(g) * s.c[2];
      ct = [0, -Math.cos(g), Math.sin(g)];
      wh = [s.c[1], s.c[0], -s.c[2], x];
    }
    const O = [0, Math.sin(g), Math.cos(g)]; // away from the wheels
    const Q = (X, o2, t) => k.pt([x + X, y + O[1] * o2 + ct[1] * t, z + O[2] * o2 + ct[2] * t]),
      e = p * 0.45,
      B = '#4a4540';
    k.with({ wheel: wh, kind: METAL, sag: 0 }, () => {
      const F = (P, n2, E) => k.face(P, n2, B, null, E);
      F([Q(-W, h, -e), Q(W, h, -e), Q(W, h, e), Q(-W, h, e)], O, [0.2, 0.2, 0.2, 0.2]);
      if (k.far) return;
      for (const g of [-1, 1]) F([Q(g * W, 0, -e), Q(g * W, h, -e), Q(g * W, h, e), Q(g * W, 0, e)], [g, 0, 0], [0.6, 0.6, 0.6, 0.6]);
      F([Q(-W, 0, -e), Q(W, 0, -e), Q(W, 0, e), Q(-W, 0, e)], O.map((v) => -v));
      F([Q(-W, 0, e), Q(W, 0, e), Q(W, h, e), Q(-W, h, e)], ct);
      F([Q(-W, 0, -e), Q(W, 0, -e), Q(W, h, -e), Q(-W, h, -e)], ct.map((v) => -v));
      // the grouser, worn bright by the road
      const r = e * 0.28;
      for (const g of [-1, 1]) F([Q(-W * 0.96, h, g * r * 1.6), Q(W * 0.96, h, g * r * 1.6), Q(W * 0.96, h + 0.032, g * r * 0.7), Q(-W * 0.96, h + 0.032, g * r * 0.7)], unit(add(ct.map((v) => v * g), O, 0.4)));
      F([Q(-W * 0.96, h + 0.032, -r * 0.7), Q(W * 0.96, h + 0.032, -r * 0.7), Q(W * 0.96, h + 0.032, r * 0.7), Q(-W * 0.96, h + 0.032, r * 0.7)], O, [1, 1, 1, 1]);
    });
  }
  return k;
}
// a pair of road wheels, the outer one with a dish
function roller(k, x, y, z, r, w, col, o = {}) {
  const s = Math.sign(x),
    m = (L) => (s > 0 ? L : L.map(([a, t, e]) => [a, -t, e]).reverse());
  k.with({ wheel: [y, z, r, x], sag: 0 }, () => {
    const g = w / 2,
      b = r * 0.8;
    if (k.far) {
      k.with({ kind: RUBBER }, () => k.lathe(x, y, z, 'x', m([[r, -g * 0.5], [r, g], [b, g]]), '#2b2927', 14));
      return k.lathe(x, y, z, 'x', m([[b, g], [0, g * 0.7]]), col, 12);
    }
    k.with({ kind: o.teeth ? METAL : RUBBER }, () => {
      k.lathe(x, y, z, 'x', m([[r, w * 0.12], [r, g * 0.96], [b, g]]), o.teeth ? '#5c574e' : '#2b2927', 14);
      k.lathe(x, y, z, 'x', m([[b, -g * 0.96], [r, -g * 0.92], [r, -w * 0.12]]), '#2b2927', 9);
    });
    k.lathe(x, y, z, 'x', m([[b, g, 1], [b * 0.88, g * 0.6, 0.4], [b * 0.5, g * 0.72], [b * 0.33, g * 1.1, 1], [0, g * 1.2]]), col, 12);
    if (o.teeth)
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * 6.28319;
        k.with({ kind: METAL }, () => k.at(0, y, z, 0, a).box(x + s * g * 0.5, r + 0.02, 0, 0.05, 0.09, 0.07, '#6b665b', 1, 0.5).at(0, 0, 0));
      }
    else for (let i = 0; i < 6; i++) k.at(0, y, z, 0, i * 1.0472).box(x + s * g * 0.72, b * 0.66, 0, 0.05, b * 0.34, 0.045, col).at(0, 0, 0); // ribs
  });
}
// a lamp in its housing. y up, looks forward; g: bars in front of it
export function lamp(k, x, y, z, r = 0.1, g = false, back = false) {
  const s = back ? -1 : 1,
    m = (L) => (back ? L.map(([a, t, e]) => [a, -t, e]).reverse() : L);
  if (k.far) return k.with({ kind: LAMP, bevel: 0, thin: 1 }, () => k.quad(...(back ? [[1, -1], [-1, -1], [-1, 1], [1, 1]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]]).map(([a, b]) => [x + a * r * 0.8, y + b * r * 0.8, z + 0.05 * s]), back ? '#7a2018' : '#565853'));
  k.lathe(x, y, z, 'z', m([[r * 0.4, -0.1], [r * 0.95, -0.04], [r * 1.12, 0.03, 1], [r * 1.02, 0.045, 1], [r * 0.92, 0.03]]), '#3b3d30', 12);
  k.with({ kind: LAMP }, () => k.lathe(x, y, z, 'z', m([[r * 0.95, 0.028], [r * 0.6, 0.045], [r * 0.3, 0.052]]), back ? '#8a2016' : '#3d403f', 12).lathe(x, y, z, 'z', m([[r * 0.3, 0.052], [0, 0.056]]), back ? '#6a1710' : '#6f6e63', 8));
  if (g) k.with({ thin: 1, kind: METAL }, () => {
    for (const a of [-0.5, 0.5]) k.tube([[x + a * r * 1.6, y - r * 1.3, z - 0.02], [x + a * r * 1.6, y - r * 0.9, z + 0.13], [x + a * r * 1.6, y + r * 0.9, z + 0.13], [x + a * r * 1.6, y + r * 1.3, z - 0.02]], 0.011, '#34362b', 4);
    k.tube([[x - r * 1.4, y, z], [x - r * 1.2, y, z + 0.13], [x + r * 1.2, y, z + 0.13], [x + r * 1.4, y, z]], 0.011, '#34362b', 4);
  });
  return k;
}
// a pane of glass on four corners, with a dark rubber frame. The corners go round, seen from outside against the clock.
export function pane(k, a, b, c, d, o = {}) {
  const n = unit(cross(sub(b, a), sub(d, a))),
    m = mid([a, b, c, d]),
    up = (p, e, f) => add(add(p, unit(sub(p, m)), e), n, f),
    P = [a, b, c, d];
  k.with({ thin: 1, bevel: 0 }, () => {
    if (!k.far) k.with({ kind: RUBBER }, () => P.forEach((p, i) => k.quad(up(p, 0.035, 0.006), up(P[(i + 1) % 4], 0.035, 0.006), up(P[(i + 1) % 4], 0, 0.014), up(p, 0, 0.014), '#1b1b1a')));
    k.with({ kind: GLASS, oil: o.wiper ? 1 : 0 }, () => k.face(P.map((p) => k.pt(up(p, 0, 0.009))), unit(cross(sub(k.pt(b), k.pt(a)), sub(k.pt(d), k.pt(a)))), '#15191b', null, null, [[0.01, 0.01], [0.99, 0.01], [0.99, 0.99], [0.01, 0.99]]));
    if (o.wiper && !k.far) {
      const e = unit(sub(b, a)),
        u = unit(sub(d, a));
      for (const t of [0.12, 0.58]) {
        const q = add(add(mix(a, b, t), u, 0.02), n, 0.03);
        k.with({ kind: RUBBER }, () => k.tube([q, add(add(q, u, len(sub(d, a)) * 0.35), e, 0.34)], 0.01, '#141413', 3));
      }
    }
  });
  return k;
}
// Our colour, rolled on by hand over whatever was there: o its middle, u and v its directions, w and h its size
function sign(k, o, u, v, w, h) {
  const n = cross(u, v),
    P = (a, b, e = 0.004) => k.pt(add(add(add(o, u, a), v, b), n, e)),
    b = k.far ? 0 : 0.075,
    N = unit(sub(P(0, 0, 1), P(0, 0, 0))),
    x = [-w / 2, -w / 2 + b, w / 2 - b, w / 2],
    y = [-h / 2, -h / 2 + b, h / 2 - b, h / 2];
  k.with({ kind: PANEL, thin: 1 }, () => {
    if (k.far) return k.face([P(x[0], y[0]), P(x[3], y[0]), P(x[3], y[3]), P(x[0], y[3])], N, C.cloth);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const I = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        k.face(I.map(([a, c]) => P(x[a], y[c])), N, C.cloth, null, I.map(([a, c]) => (a % 3 && c % 3 ? 0 : 1)));
      }
  });
}
// thin line of a door or lid: a dark groove
function seam(k, pts, col = '#14140f') {
  if (k.far) return k;
  return k.with({ thin: 1, kind: RUBBER }, () => k.tube(pts, 0.008, col, 3));
}
function handle(k, x, y, z, s) {
  if (k.far) return;
  k.with({ thin: 1, kind: METAL }, () => k.tube([[x, y, z - 0.07], [x + s * 0.035, y, z - 0.06], [x + s * 0.035, y, z + 0.06], [x, y, z + 0.07]], 0.011, '#2b2b27', 4));
}
export function mirror(k, x, y, z, s, h = 0.3) {
  k.with({ thin: 1 }, () => {
    if (!k.far) k.tube([[x, y - h * 0.8, z], [x + s * 0.2, y - h * 0.5, z + 0.05], [x + s * 0.22, y + h * 0.5, z + 0.05], [x, y + h * 0.55, z]], 0.012, '#2b2b27', 4);
    k.with({ kind: PAINT }, () => k.box(x + s * 0.22, y, z + 0.06, 0.17, h, 0.05, '#2f3128'));
    k.with({ kind: GLASS, bevel: 0 }, () => k.quad([x + s * 0.22 + 0.07, y - h * 0.44, z + 0.031], [x + s * 0.22 - 0.07, y - h * 0.44, z + 0.031], [x + s * 0.22 - 0.07, y + h * 0.44, z + 0.031], [x + s * 0.22 + 0.07, y + h * 0.44, z + 0.031], '#15191b'));
  });
}
export function can(k, x, y, z, yaw = 0, col = '#4f5439') {
  // a jerry can, 0.34 wide and 0.46 high
  const m = k.m.clone();
  k.set(m.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z)));
  k.box(0, 0.21, 0, 0.17, 0.42, 0.33, col, 0.95, 0.94).with({ thin: 1 }, () => k.far || k.box(0, 0.45, 0.02, 0.03, 0.03, 0.2, col).box(0, 0.45, -0.12, 0.05, 0.06, 0.05, '#3a3a33'));
  return k.set(m);
}
export function crate(k, x, y, z, w, h, d, col = '#6c6644', yaw = 0, txt) {
  const m = k.m.clone();
  k.set(m.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x, y + h / 2, z)));
  k.with({ kind: WOOD }, () => {
    k.box(0, 0, 0, w, h, d, col);
    if (!k.far) {
      // battens: only their fronts, nobody sees that they have no sides
      const flat = (s, x0, x1, y0, y1) => k.quad(...[[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([a, b]) => [a * s, b, s * (d / 2 + 0.018)]), '#514b30');
      for (const s of [-1, 1]) {
        for (const g of [-0.33, 0.33]) flat(s, g * w - 0.04, g * w + 0.04, -h / 2, h / 2);
        k.with({ bevel: 0 }, () => k.box(0, h * 0.42, s * (d / 2 + 0.01), w, 0.05, 0.02, '#5c5638'));
      }
      for (const s of [-1, 1]) k.with({ thin: 1, kind: CLOTH }, () => k.tube([[s * (w / 2 + 0.02), 0.06, -0.12], [s * (w / 2 + 0.06), -0.02, 0], [s * (w / 2 + 0.02), 0.06, 0.12]], 0.013, '#8b7f5c', 4));
      if (txt) k.text(txt, [0, h * 0.06, d / 2], [1, 0, 0], [0, 1, 0], Math.min(0.1, w * 0.095), col).text(txt, [0, h * 0.06, -d / 2], [-1, 0, 0], [0, 1, 0], Math.min(0.1, w * 0.095), col);
    }
  });
  return k.set(m);
}
// rolled canvas or net with straps, from a to b
export function roll(k, a, b, r, col = CANVAS) {
  const n = k.far ? 2 : 9,
    P = [...Array(n + 1)].map((_, i) => mix(a, b, i / n)),
    R = P.map((_, i) => r * (i === 0 || i === n ? 0.8 : k.far ? 1 : 0.9 + 0.16 * k.R()));
  k.with({ kind: CLOTH }, () => k.tube(P, R, col, 8));
  if (!k.far) for (const t of [0.2, 0.5, 0.8]) k.with({ kind: RUBBER }, () => k.tube([mix(a, b, t - 0.012), mix(a, b, t + 0.012)], r * 1.07, '#2f2a20', 8));
  return k;
}
export function bag(k, x, y, z, yaw, col = '#8a7c5c', w = 0.6) {
  const m = k.m.clone(),
    n = k.far ? 6 : 8;
  k.set(m.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(0, yaw, (k.R() - 0.5) * 0.12)).setPosition(x, y, z)).multiply(new T.Matrix4().makeScale(1, 0.62, 1)));
  k.with({ kind: CLOTH }, () => k.lathe(0, 0, 0, 'x', [[0, -w / 2], [0.09, -w * 0.47], [0.165, -w * 0.3], [0.18, 0], [0.165, w * 0.3], [0.09, w * 0.47], [0, w / 2]], col, n, { soft: 0.2 }));
  return k.set(m);
}
function drum(k, x, y, z, r, l, col) {
  const h = l / 2;
  k.lathe(x, y, z, 'x', [[0, -h + 0.02], [r - 0.03, -h + 0.02], [r - 0.01, -h, 1], [r, -h + 0.02, 1], [r, -l * 0.18], [r + 0.015, -l * 0.165, 1], [r, -l * 0.15], [r, l * 0.15], [r + 0.015, l * 0.165, 1], [r, l * 0.18], [r, h - 0.02, 1], [r - 0.01, h, 1], [r - 0.03, h - 0.02], [0, h - 0.02]], col, 16);
  for (const s of [-1, 1]) k.with({ kind: METAL }, () => k.lathe(x + s * l * 0.32, y, z, 'x', [[r + 0.012, -0.025], [r + 0.012, 0.025]], '#3a372f', 16));
}
// slats over an opening: w along x, d along z, flat on top
function grille(k, x, y, z, w, d, n, col) {
  k.with({ kind: RUBBER, bevel: 0, oil: 0.5 }, () => k.box(x, y, z, w, 0.02, d, '#121210'));
  if (k.far) return;
  k.with({ bevel: 0 }, () => {
    for (let i = 0; i < n; i++) k.at(x, y + 0.03, z + ((i + 0.5) / n - 0.5) * d, 0, 0.5).box(0, 0, 0, w, 0.014, (d / n) * 0.72, col);
    k.at(0, 0, 0);
    for (const s of [-1, 1]) k.box(x + (s * w) / 2, y + 0.03, z, 0.05, 0.07, d + 0.05, col).box(x, y + 0.03, z + (s * d) / 2, w, 0.07, 0.05, col);
  });
}
// a round lid with a rim, hinge and glass blocks in front
function hatch(k, x, y, z, r, col, scopes = 0) {
  k.lathe(x, y, z, 'y', [[r * 1.12, -0.06], [r * 1.12, 0.03, 1], [r, 0.05, 1], [r * 0.98, 0.09, 1], [r * 0.6, 0.12], [0, 0.13]], col, 14);
  if (k.far) return;
  k.box(x, y + 0.1, z - r * 0.95, 0.24, 0.06, 0.09, col).tube([[x - 0.1, y + 0.12, z + r * 0.3], [x - 0.09, y + 0.17, z + r * 0.35], [x + 0.09, y + 0.17, z + r * 0.35], [x + 0.1, y + 0.12, z + r * 0.3]], 0.012, '#34362a', 4);
  for (let i = 0; i < scopes; i++) {
    const a = (i / (scopes - 1 || 1) - 0.5) * 2;
    k.at(x + Math.sin(a) * r * 1.2, y + 0.07, z + Math.cos(a) * r * 1.2, a).box(0, 0, 0, 0.17, 0.11, 0.09, col).with({ kind: GLASS, bevel: 0 }, () => k.quad([-0.06, -0.02, 0.048], [0.06, -0.02, 0.048], [0.06, 0.04, 0.048], [-0.06, 0.04, 0.048], '#15191b')).at(0, 0, 0);
  }
}
function whip(k, x, y, z, h = 1.6, bend = 0.12) {
  k.with({ thin: 1, kind: METAL }, () => {
    k.cyl(x, y + 0.05, z, 0.04, 0.12, '#2a2a26', 7);
    if (!k.far) k.tube([[x, y + 0.1, z], [x, y + h * 0.5, z - bend * 0.3], [x + bend * 0.2, y + h, z - bend]], [0.012, 0.008, 0.005], '#1c1c1a', 3);
  });
}
// a mudguard over a wheel: a bent plate
export function guard(k, x, y, z, r, w, a0, a1, col, n = 7) {
  if (k.far) n = 4;
  const g = [...Array(n + 1)].map((_, i) => {
      const a = a0 + ((a1 - a0) * i) / n;
      return [z + Math.sin(a) * r, y + Math.cos(a) * r, a];
    }),
    P = (i, X, q) => k.pt([X, g[i][1] + Math.cos(g[i][2]) * q, g[i][0] + Math.sin(g[i][2]) * q]);
  for (let i = 0; i < n; i++) {
    const N = [i, i, i + 1, i + 1].map((j) => [0, Math.cos(g[j][2]), Math.sin(g[j][2])]),
      a = (g[i][2] + g[i + 1][2]) / 2,
      o = [0, Math.cos(a), Math.sin(a)];
    k.face([P(i, x - w / 2, 0.03), P(i, x + w / 2, 0.03), P(i + 1, x + w / 2, 0.03), P(i + 1, x - w / 2, 0.03)], o, col, N, [0.5, 0.5, 0.5, 0.5]);
    k.with({ kind: RUBBER }, () => k.face([P(i, x - w / 2, 0), P(i, x + w / 2, 0), P(i + 1, x + w / 2, 0), P(i + 1, x - w / 2, 0)], o.map((v) => -v), '#1a1917'));
    for (const s of [-1, 1]) k.face([P(i, x + (s * w) / 2, -0.03), P(i, x + (s * w) / 2, 0.03), P(i + 1, x + (s * w) / 2, 0.03), P(i + 1, x + (s * w) / 2, -0.03)], [s, 0, 0], col, null, [1, 1, 1, 1]);
  }
}
// ---- the boxy lorry: frame, axles and cab ----
// Used by the supply truck, the flatbed and the jammer. dz moves all of it along.
export const LORRY = { man: [0.52, 2.02, 2.05] }; // where the driver's head is
export function chassis(k, c, o = {}) {
  k.with({ kind: METAL }, () => {
    for (const s of [-1, 1]) k.box(s * 0.42, 0.93, -0.35, 0.1, 0.2, 6.6, '#302f2a');
    for (const z of [3.0, 1.2, -0.4, -1.9, -3.55]) k.box(0, 0.93, z, 0.8, 0.12, 0.1, '#302f2a');
    for (const z of [2.45, -1.2, -2.5]) k.lathe(0, 0.56, z, 'x', [[0.07, -0.95], [0.07, -0.24], [0.2, -0.12], [0.2, 0.12], [0.07, 0.24], [0.07, 0.95]], '#2b2a26', 8);
    if (!k.far) for (const s of [-1, 1]) for (const z of [2.45, -1.85]) k.tube([[s * 0.62, 0.82, z - 0.75], [s * 0.62, 0.66, z], [s * 0.62, 0.82, z + 0.75]], 0.045, '#35332d', 4);
    k.tube([[0, 0.72, 1.6], [0, 0.6, -1.1]], 0.05, '#2b2a26', 6);
  });
  for (const s of [-1, 1]) {
    wheel(k, s * 1.05, 0.56, 2.45, 0.56, 0.36, { steer: 1, sag: 0.56 });
    for (const z of [-1.2, -2.5]) wheel(k, s * 1.03, 0.56, z, 0.56, 0.42, { sag: 0.56 });
    guard(k, s * 1.04, 0.6, -1.2, 0.68, 0.46, -0.75, 1.15, c, 5);
    guard(k, s * 1.04, 0.6, -2.5, 0.68, 0.46, -1.15, 0.75, c, 5);
    k.with({ kind: RUBBER }, () => k.box(s * 1.04, 0.52, -3.28, 0.44, 0.5, 0.03, '#1c1b19'));
  }
  // fuel on the left, air and battery on the right
  k.with({ kind: METAL }, () => k.lathe(1.0, 0.82, 0.35, 'z', [[0, -0.45], [0.2, -0.45], [0.23, -0.42, 1], [0.23, 0.42, 1], [0.2, 0.45], [0, 0.45]], '#5b5c48', 14));
  for (const z of [0.1, 0.6]) k.with({ kind: RUBBER }, () => k.lathe(1.0, 0.82, z, 'z', [[0.245, -0.025], [0.245, 0.025]], '#24231f', 12));
  k.box(-0.98, 0.82, 0.5, 0.42, 0.42, 0.55, c).box(-0.98, 0.8, -0.1, 0.4, 0.3, 0.4, '#3a3c30');
  k.text('ОГНЕОПАСНО', [1.236, 0.83, 0.35], [0, 0, -1], [0, 1, 0], 0.09, '#5b5c48');
  k.with({ kind: METAL }, () => k.tube([[-0.5, 0.72, 1.4], [-0.62, 0.62, 0.4], [-0.62, 0.62, -0.5], [-1.1, 0.6, -0.6]], 0.055, '#4a3a2c', 7)).from(-1.15, 0.6, -0.6, 0.5);
  k.with({ kind: METAL }, () => k.box(0, 0.85, -3.72, 2.2, 0.16, 0.1, '#3a3a32').tube([[0, 0.8, -3.75], [0, 0.72, -3.88], [0, 0.84, -3.92]], 0.03, '#2a2926', 5));
  for (const s of [-1, 1]) lamp(k, s * 0.92, 1.0, -3.76, 0.06, false, true);
  if (o.plate) k.text(o.plate, [-0.25, 0.85, -3.771], [-1, 0, 0], [0, 1, 0], 0.11, '#3a3a32');
}
// low: for the lorries whose box is 2.3 m high
export function cabin(k, c, o = {}) {
  if (o.low) {
    const n = k.p.length;
    cabin(k, c, { ...o, low: 0 });
    for (let i = n; i < k.p.length; i += 3) {
      k.p[i + 1] = 1.02 + (k.p[i + 1] - 1.02) * 0.8;
      const q = unit([k.n[i], k.n[i + 1] / 0.8, k.n[i + 2]]);
      for (let j = 0; j < 3; j++) k.n[i + j] = q[j];
    }
    return;
  }
  // body from the side: short bonnet, upright windscreen, a roof with soft corners
  const W = 1.12,
    dark = '#3f432f',
    yw = (y) => W - Math.max(0, y - 1.72) * 0.12;
  k.prism([[3.66, 1.02, W * 0.86], [3.72, 1.6, W * 0.86], [3.6, 1.75, W * 0.84], [3.2, 1.82, W * 0.84], [2.9, 1.82, W * 0.84], [2.9, 1.02, W * 0.86]], c, 0.045);
  k.prism([[3.22, 1.02, W], [3.22, 1.72, W], [2.98, 2.48, yw(2.48)], [2.81, 2.56, yw(2.56)], [1.55, 2.56, yw(2.56)], [1.42, 2.46, yw(2.46)], [1.42, 1.02, W]], c, 0.04);
  k.with({ bevel: 0.03 }, () => k.box(0, 2.585, 2.15, 1.7, 0.05, 1.15, c, 0.95, 0.92));
  // mudguards that stand out from the bonnet
  for (const s of [-1, 1]) {
    k.box(s * 1.05, 1.3, 3.22, 0.42, 0.14, 0.72, c).box(s * 1.05, 1.12, 3.56, 0.42, 0.42, 0.13, c);
    guard(k, s * 1.05, 0.62, 2.45, 0.66, 0.42, -1.25, 0.95, c, 7);
    // step, door, seams, handle, hinges
    k.with({ kind: METAL }, () => k.box(s * 1.08, 0.62, 1.55, 0.3, 0.05, 0.5, '#3a3a33'));
    const X = (y) => s * (yw(y) + 0.004);
    seam(k, [[X(1.1), 1.1, 1.5], [X(1.72), 1.72, 1.5], [X(2.42), 2.42, 1.52]]);
    seam(k, [[X(1.32), 1.32, 2.55], [X(1.72), 1.72, 3.0], [X(2.42), 2.42, 2.82], [X(2.42), 2.42, 1.52]]);
    seam(k, [[X(1.1), 1.1, 1.5], [X(1.1), 1.1, 1.75]]);
    handle(k, X(1.55), 1.55, 1.64, s);
    const p = [[X(1.76), 1.76, 1.58], [X(1.76), 1.76, 2.94], [X(2.36), 2.36, 2.77], [X(2.36), 2.36, 1.58]];
    pane(k, ...(s > 0 ? [p[1], p[0], p[3], p[2]] : p));
    mirror(k, s * 1.1, 2.12, 3.04, s, 0.34);
    if (o.num) k.text(o.num, [X(1.4) + s * 0.002, 1.4, 1.98], [0, 0, -s], [0, 1, 0], 0.2, c);
    // burnt: the door hangs open
    k.with({ show: 2 }, () => k.at(s * 1.12, 1.75, 2.62, -s * 2.3).box(-s * 0, 0, -0.48, 0.05, 1.2, 0.95, dark).at(0, 0, 0).with({ kind: RUBBER, bevel: 0, hot: 1 }, () => k.box(s * 1.112, 1.72, 2.05, 0.03, 1.16, 1.0, '#050505')));
  }
  // windscreen in two halves, lying on the slope
  const zs = (y) => 3.22 - ((y - 1.72) / 0.76) * 0.24;
  for (const s of [-1, 1]) {
    const a = s < 0 ? -0.99 : 0.035,
      b = s < 0 ? -0.035 : 0.99,
      q = 0.95;
    pane(k, [a, 1.87, zs(1.87)], [b, 1.87, zs(1.87)], [b * q, 2.4, zs(2.4)], [a * q, 2.4, zs(2.4)], { wiper: 1 });
  }
  pane(k, [0.5, 1.95, 1.42], [-0.5, 1.95, 1.42], [-0.5, 2.3, 1.42], [0.5, 2.3, 1.42]);
  // grille, lamps, bumper with hooks, lines on the bonnet
  k.with({ kind: RUBBER, bevel: 0 }, () => k.box(0, 1.3, 3.7, 1.15, 0.46, 0.03, '#0e0e0c'));
  if (!k.far) for (let i = 0; i < 9; i++) k.with({ bevel: 0 }, () => k.box((i - 4) * 0.135, 1.3, 3.72, 0.045, 0.48, 0.04, c));
  for (const s of [-1, 1]) lamp(k, s * 0.97, 1.09, 3.7, 0.11, true);
  k.with({ kind: PAINT }, () => k.box(0, 0.86, 3.72, 2.42, 0.24, 0.14, '#3d4032'));
  if (o.plate) k.text(o.plate, [-0.2, 0.86, 3.791], [1, 0, 0], [0, 1, 0], 0.13, '#3d4032');
  k.with({ kind: METAL }, () => {
    for (const s of [-1, 1]) k.box(s * 0.75, 0.86, 3.83, 0.06, 0.12, 0.12, '#2c2b27').tube([[s * 1.18, 0.98, 3.72], [s * 1.18, 1.42, 3.74]], 0.011, '#c9c4ae', 4);
  });
  seam(k, [[-0.9, 1.755, 3.58], [-0.9, 1.825, 3.23]]);
  seam(k, [[0.9, 1.755, 3.58], [0.9, 1.825, 3.23]]);
  seam(k, [[0, 1.755, 3.58], [0, 1.825, 3.23]]);
  k.with({ kind: METAL }, () => k.lathe(-1.0, 2.1, 1.3, 'y', [[0.13, -0.35], [0.13, 0.25, 1], [0.17, 0.27], [0.17, 0.4, 1], [0, 0.44]], '#3b3d31', 10)); // air intake
  k.from(0, 1.9, 2.9, 1.3, 'hot').from(0, 1.6, 3.4, 1.0, 'hot').from(1.1, 2.1, 2, 0.8, 'hot').from(-1.1, 2.1, 2, 0.8, 'hot');
}
// ribs and canvas over the bed. y0: top of the boards
// only: shown in one kind of vehicle, see uV
export function tarp(k, z0, z1, y0, y1, w, col = CANVAS, only = 1) {
  const n = 5,
    arch = (z, r, q = 0) => {
      const L = [];
      const m = k.far ? 6 : 12;
      for (let i = 0; i <= m; i++) {
        // up one side, round the corner, over the top
        const t = (i / m) * 2 - 1,
          a = Math.sign(t) * Math.min(1, Math.abs(t) * 1.35),
          up = Math.max(0, (Math.abs(t) - 0.45) / 0.55),
          x = a * w * (1 - 0.06 * (1 - up)) * r,
          y = y0 + (y1 - y0) * (1 - Math.pow(up, 2.6)) * (r - (1 - Math.abs(a)) * 0) + (1 - a * a) * 0.09 - q * (1 - Math.abs(t)) * 0.8;
        L.push([x, y, z]);
      }
      return L;
    };
  k.with({ kind: METAL, thin: 1 }, () => {
    if (!k.far) for (let i = 1; i < n; i++) k.tube(arch(z0 + ((z1 - z0) * i) / n, 0.975), 0.025, '#4a4a3c', 4);
  });
  k.with({ kind: CLOTH, show: only }, () => {
    const G = [],
      m = k.far ? n : n * 4;
    for (let i = 0; i <= m; i++) {
      const f = ((i / m) * n) % 1,
        d = k.far ? 0 : Math.sin(f * Math.PI);
      G.push(arch(z0 + ((z1 - z0) * i) / m, 1 - d * 0.018, d * 0.06).map((p, j) => (k.far ? p : [p[0] + (k.R() - 0.5) * 0.02, p[1] + (j === 0 || j === 12 ? (k.R() - 0.5) * 0.05 - 0.06 : 0), p[2]])));
    }
    k.sheet(G, (p) => unit([p[0], (p[1] - y0) * 0.9 + 0.02, 0]), col);
    // the end walls, with a flap that is tied up at the back
    for (const [z, s] of [[z1, 1], [z0, -1]]) {
      const L = arch(z, 1),
        c = [0, y0 + (y1 - y0) * 0.4, z + s * 0.01];
      for (let j = 0; j < L.length - 1; j++) k.with({ kind: CLOTH }, () => k.face([c, L[j], L[j + 1]].map((p) => k.pt(p)), [0, 0, s], s > 0 ? col : '#5f5d47'));
    }
  });
  if (!k.far) {
    k.with({ kind: CLOTH, show: only, thin: 1 }, () => {
      roll(k, [-w * 0.75, y1 - 0.2, z0 - 0.04], [w * 0.75, y1 - 0.2, z0 - 0.04], 0.09, col);
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) k.tube([[s * (w + 0.005), y0 + 0.02, z0 + 0.25 + (i * (z1 - z0 - 0.5)) / 8], [s * (w + 0.03), y0 - 0.2, z0 + 0.25 + ((i + 0.3) * (z1 - z0 - 0.5)) / 8]], 0.008, '#a59a78', 3);
    });
  }
}
// a load bed with boards. y: its floor
export function bed(k, z0, z1, y, h, w, c) {
  const L = z1 - z0,
    m = (z0 + z1) / 2;
  k.with({ kind: WOOD }, () => k.box(0, y - 0.05, m, w * 2, 0.1, L, PLANK));
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) k.box(s * w, y + (h / 3) * (j + 0.5), m, 0.05, h / 3 - 0.018, L, c);
    if (!k.far) for (let i = 0; i < 6; i++) k.with({ kind: METAL, bevel: 0 }, () => k.box(s * (w + 0.035), y + h / 2 - 0.04, z0 + 0.12 + (i * (L - 0.24)) / 5, 0.035, h + 0.1, 0.06, '#383a2e'));
  }
  for (const [z, s] of [[z0, -1], [z1, 1]]) {
    for (let j = 0; j < 3; j++) k.box(0, y + (h / 3) * (j + 0.5), z, w * 2 - 0.05, h / 3 - 0.018, 0.05, c);
    if (!k.far && s < 0) for (const x of [-0.8, 0, 0.8]) k.with({ kind: METAL, bevel: 0 }, () => k.box(x, y + h / 2, z - 0.035, 0.06, h, 0.03, '#383a2e'));
  }
}

// ---- the enemy: dull dusty green, round low turrets, boxy lorries ----
const GREEN = '#666947',
  GREEN2 = '#585c3e';
// Reactive blocks along an arc, tilted back
function bricks(k, n, a0, a1, r, y, tilt, w, h, d, col) {
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / (n - 1);
    k.at(Math.sin(a) * r, y, Math.cos(a) * r, a, tilt).box(0, 0, 0, w, h, d, col, 0.94, 0.9);
    if (!k.far) for (const s of [-1, 1]) k.with({ kind: METAL }, () => k.box(s * w * 0.36, h * 0.3, d / 2 + 0.005, 0.03, 0.03, 0.02, '#55564a'));
  }
  k.at(0, 0, 0);
}
export function tank(h, t) {
  const c = GREEN,
    d = GREEN2;
  h.with({ sag: 0.1 }, () => {
    // the hull between the tracks, and the shelf over them
    h.with({ cell: 0.55 }, () => h.prism([[2.55, 0.42, 1.1], [3.2, 0.86, 1.1], [1.78, 1.5, 1.1], [-3.02, 1.5, 1.1], [-3.16, 1.3, 1.1], [-2.95, 0.6, 1.1], [-2.5, 0.42, 1.1]], c, 0.03));
    for (const s of [-1, 1]) {
      h.with({ cell: 0.6 }, () => h.prism([[2.35, 1.2, 0.29], [1.75, 1.47, 0.29], [-3.0, 1.47, 0.29], [-3.0, 1.2, 0.29]], d, 0.025, s * 1.4));
      // mudguards: front one bent down, back one a flap of rubber
      guard(h, s * 1.42, 0.68, 2.72, 0.53, 0.6, -0.5, 1.15, d, 5);
      h.with({ kind: RUBBER }, () => h.box(s * 1.42, 0.86, 3.2, 0.56, 0.34, 0.03, '#1e1d1a').box(s * 1.42, 0.95, -3.22, 0.56, 0.5, 0.03, '#1e1d1a'));
      // side skirts in pieces, one has been lost
      for (let i = 0; i < 6; i++) {
        if (s < 0 && i === 3) continue;
        const z = 1.95 - i * 0.84;
        h.with({ show: (i + (s > 0 ? 1 : 0)) % 3 === 0 ? 1 : 0 }, () => {
          h.at(s * (1.715 + (i % 2) * 0.008), 1.02, z, (h.R() - 0.5) * 0.03, 0, (s * (h.R() - 0.3)) * 0.05).box(0, 0, 0, 0.035, 0.4, 0.8, i % 2 ? c : d);
          h.with({ kind: RUBBER }, () => h.box(0, -0.28, 0, 0.02, 0.2, 0.78, '#24221f'));
          if (!h.far && i < 4) for (const g of [-0.2, 0.2]) h.box(s * 0.05, 0.02, g, 0.08, 0.28, 0.32, c, 0.9, 0.9);
        });
      }
      h.at(0, 0, 0);
      const wh = [2.02, 1.22, 0.42, -0.38, -1.18, -1.98];
      for (const z of wh) roller(h, s * 1.42, 0.42, z, 0.36, 0.46, d);
      roller(h, s * 1.42, 0.66, -2.72, 0.32, 0.46, d, { teeth: 1 });
      roller(h, s * 1.42, 0.7, 2.76, 0.3, 0.4, d);
      track(h, s * 1.42, 0.52, [[2.76, 0.7, 0.31], [2.02, 0.42, 0.37], [-1.98, 0.42, 0.37], [-2.72, 0.66, 0.33]]);
      if (!h.far) for (const z of [1.5, -0.1, -1.6]) h.with({ kind: METAL, sag: 0 }, () => h.cyl(s * 1.36, 0.9, z, 0.09, 0.4, '#3a382f', 8, 'x'));
    }
    // bow: reactive blocks, spare links, lamps, hooks, the driver's lid
    const bow = Math.atan2(0.64, 1.42),
      B = (x, u, w, l, th, col2, f) => h.at(x, 0.86 + Math.sin(bow) * u, 3.2 - Math.cos(bow) * u, 0, bow).box(0, 0.02 + th / 2, 0, w, th, l, col2, 0.94, 0.94).at(0, 0, 0) && f;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) if (!(i === 5 && j === 1)) B((i - 2.5) * 0.355, 0.62 + j * 0.42, 0.33, 0.39, 0.1, j ? c : d);
    if (!h.far) for (let i = 0; i < 5; i++) h.with({ kind: METAL }, () => B((i - 2) * 0.24, 0.24, 0.21, 0.22, 0.05, '#5d574c'));
    for (const s of [-1, 1]) {
      lamp(h, s * 0.86, 1.13, 2.98, 0.1, true);
      h.with({ kind: METAL }, () => h.box(s * 0.75, 0.66, 3.02, 0.08, 0.16, 0.22, '#4a473e').box(s * 0.7, 0.75, -3.12, 0.08, 0.16, 0.16, '#4a473e'));
    }
    h.prism([[3.3, 0.44, 1.12], [3.42, 0.62, 1.12], [3.44, 1.0, 1.12], [3.38, 1.02, 1.12], [3.34, 0.66, 1.12], [3.2, 0.5, 1.12]], d, 0.012);
    for (const x of [-0.8, 0, 0.8]) h.with({ kind: METAL }, () => h.box(x, 0.8, 3.3, 0.07, 0.12, 0.24, '#4a473e'));
    hatch(h, 0, 1.5, 1.52, 0.24, c, 3);
    h.text('217', [0.86, 1.33, -3.13], [-1, 0, 0], [0, 1, 0.65], 0.2, c);
    // engine deck and exhaust
    grille(h, 0, 1.51, -1.98, 1.7, 0.5, 7, d);
    grille(h, 0, 1.51, -2.66, 1.7, 0.42, 6, d);
    h.from(0, 1.5, -2.3, 0.9).from(0, 1.6, -2.2, 1.5, 'hot').from(0, 1.6, 0, 1.6, 'hot').from(0, 1.6, 1.5, 0.7, 'hot');
    h.box(1.5, 1.52, -1.75, 0.34, 0.2, 0.85, d);
    if (!h.far) h.with({ kind: METAL, bevel: 0 }, () => [0, 1, 2, 3].forEach((i) => h.box(1.68, 1.46 + i * 0.045, -1.75, 0.03, 0.02, 0.7, '#3a2d22')));
    h.from(1.7, 1.45, -1.75, 0.75);
    // boxes, rope, shovel and drums on the shelves
    h.box(1.42, 1.6, 0.75, 0.46, 0.26, 1.1, c).box(1.42, 1.6, -0.5, 0.46, 0.26, 1.0, d).box(-1.42, 1.58, 1.0, 0.44, 0.22, 0.9, c);
    can(h, -1.45, 1.47, 0.32, 0.1);
    can(h, -1.44, 1.47, 0.08, -0.06, '#5b5a44');
    roll(h, [-1.42, 1.58, -0.25], [-1.42, 1.58, -1.6], 0.13, '#5f624a');
    h.with({ kind: METAL }, () => h.tube([[-1.18, 1.52, 1.5], [-1.14, 1.53, 0.4], [-1.17, 1.53, -0.9], [-1.12, 1.54, -2.2], [-0.8, 1.55, -2.98], [-0.72, 1.3, -3.2]], 0.026, '#6a6459', 6));
    for (const s of [-1, 1]) {
      drum(h, s * 0.62, 1.4, -3.42, 0.27, 1.1, '#5e5c40');
      h.text('ОГНЕОПАСНО', [s * 0.62, 1.4, -3.694], [-1, 0, 0], [0, 1, 0], 0.1, '#5e5c40');
      h.with({ kind: METAL }, () => h.box(s * 0.62, 1.2, -3.2, 0.06, 0.4, 0.2, '#3d3b31'));
    }
    h.with({ kind: WOOD }, () => h.tube([[-1.35, 0.98, -3.3], [-0.4, 0.99, -3.31], [0.5, 0.97, -3.3], [1.35, 0.98, -3.3]], [0.13, 0.125, 0.135, 0.12], '#6a5b42', 8));
    // burnt: lids thrown open
    h.with({ show: 2 }, () => h.at(0.35, 1.72, 1.5, 0, 0, -1.2).lathe(0, 0, 0, 'y', [[0, -0.04], [0.25, -0.04], [0.25, 0.04], [0, 0.04]], d, 12).at(-0.4, 1.68, -2.3, 0.2, 0, 0.55).box(0, 0, 0, 1.0, 0.05, 0.6, d).at(0, 0, 0));
  });
  // ---- turret, turns round 0,0: a low bowl with a flat roof ----
  t.with({ sag: 0.1 }, () => {
    t.lathe(0, 0, 0, 'y', [[1.28, -0.02], [1.42, 0.06, 0.6], [1.45, 0.2], [1.36, 0.36], [1.17, 0.5], [0.92, 0.61, 0.3], [0.55, 0.67], [0, 0.69]], c, 30);
    t.from(0, 0.7, 0.1, 1.5, 'hot');
    bricks(t, 4, 0.32, 1.35, 1.43, 0.32, -0.62, 0.4, 0.34, 0.13, c);
    bricks(t, 4, -0.32, -1.35, 1.43, 0.32, -0.62, 0.4, 0.34, 0.13, c);
    bricks(t, 3, 0.36, 1.05, 1.02, 0.58, -1.05, 0.4, 0.3, 0.1, d);
    bricks(t, 3, -0.36, -1.05, 1.02, 0.58, -1.05, 0.4, 0.3, 0.1, d);
    // mantlet with a cloth cover, gun with sleeve, muzzle at 5.7
    t.box(0, 0.4, 1.3, 0.62, 0.5, 0.5, d, 0.84, 0.7).with({ kind: CLOTH }, () => t.lathe(0, 0.42, 1.62, 'z', [[0.27, -0.12], [0.25, 0.0], [0.19, 0.12], [0.2, 0.18], [0.14, 0.28]], '#55543f', 12));
    t.lathe(0, 0.42, 0, 'z', [[0.125, 1.5], [0.125, 2.42], [0.135, 2.43, 1], [0.135, 2.48, 1], [0.12, 2.49], [0.165, 2.56, 1], [0.165, 3.2, 1], [0.12, 3.28], [0.115, 4.1], [0.127, 4.11, 1], [0.127, 4.16, 1], [0.11, 4.17], [0.1, 5.4], [0.12, 5.42, 1], [0.12, 5.69, 1], [0.09, 5.7, 1], [0.065, 5.7, 1]], '#5a5d42', 14);
    t.with({ kind: RUBBER, oil: 1, bevel: 0 }, () => t.lathe(0, 0.42, 5.66, 'z', [[0.07, 0.04], [0.06, 0], [0, 0]], '#050505', 10));
    t.from(0, 0.42, 5.7, 0.35);
    t.box(-0.32, 0.5, 1.4, 0.16, 0.16, 0.3, d).with({ kind: GLASS, bevel: 0 }, () => t.quad([-0.38, 0.45, 1.555], [-0.26, 0.45, 1.555], [-0.26, 0.55, 1.555], [-0.38, 0.55, 1.555], '#15191b'));
    // commander on the right with a machine gun, gunner on the left with his sight
    t.lathe(0.45, 0.62, -0.15, 'y', [[0.42, -0.1], [0.4, 0.12, 1], [0.36, 0.16, 1], [0, 0.17]], d, 16);
    hatch(t, 0.45, 0.8, -0.18, 0.27, c, 5);
    hatch(t, -0.5, 0.68, -0.12, 0.27, c, 2);
    t.box(-0.5, 0.78, 0.42, 0.3, 0.26, 0.34, d).with({ kind: GLASS, bevel: 0 }, () => t.quad([-0.61, 0.72, 0.596], [-0.39, 0.72, 0.596], [-0.39, 0.86, 0.596], [-0.61, 0.86, 0.596], '#15191b'));
    t.with({ kind: METAL }, () => {
      t.box(0.45, 1.12, 0.28, 0.11, 0.14, 0.62, '#2b2b27').lathe(0.45, 1.13, 0.55, 'z', [[0.035, 0], [0.035, 0.12], [0.02, 0.13], [0.018, 0.62], [0.03, 0.63], [0.03, 0.72], [0, 0.72]], '#232320', 7).box(0.45, 0.96, 0.22, 0.06, 0.2, 0.08, '#3a3a33');
    });
    t.box(0.3, 1.1, 0.24, 0.16, 0.2, 0.3, '#4c4f38');
    // smoke tubes on both sides
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) if (!t.far) t.at(s * (1.28 + (i % 2) * 0.07), 0.42 + (i > 1 ? 0.13 : 0), 0.12 - (i % 2) * 0.16, s * 0.75, -0.5).lathe(0, 0, 0, 'z', [[0, -0.12], [0.045, -0.12], [0.045, 0.14, 1], [0.03, 0.14]], '#4a4d37', 8).at(0, 0, 0);
    // boxes round the back, a roll on top of them, the snorkel, wind and radio
    for (const [a, w] of [[2.35, 0.6], [2.95, 0.66], [-2.62, 0.72]]) t.at(Math.sin(a) * 1.42, 0.33, Math.cos(a) * 1.42, a).box(0, 0, 0, w, 0.36, 0.34, a > 0 ? d : c).at(0, 0, 0);
    roll(t, [-0.75, 0.62, -1.42], [0.8, 0.62, -1.42], 0.14, '#6d6a50');
    t.with({ kind: METAL }, () => t.lathe(-1.1, 0.4, -0.85, 'z', [[0.1, -0.4], [0.1, 0.4, 1], [0, 0.4]], '#50533a', 10));
    whip(t, 0.9, 0.58, -0.75, 1.9);
    whip(t, -0.85, 0.58, -0.8, 1.4);
    t.at(1.3, 0.36, -0.42, 1.88, -0.32).text('217', [0, 0.02, 0.1], [1, 0, 0], [0, 1, 0], 0.26, c).at(0, 0, 0);
    t.at(-1.3, 0.36, -0.42, -1.88, -0.32).text('217', [0, 0.02, 0.1], [1, 0, 0], [0, 1, 0], 0.26, c).at(0, 0, 0);
    fence(t);
    t.with({ show: 2 }, () => t.at(-0.5, 0.98, -0.42, 0, -1.1).lathe(0, 0, 0, 'y', [[0, -0.04], [0.28, -0.04], [0.28, 0.04], [0, 0.04]], d, 12).at(0, 0, 0).with({ kind: RUBBER, hot: 1 }, () => t.cyl(-0.5, 0.82, -0.12, 0.27, 0.05, '#050505', 12)));
  });
}
// The frame against drones: wire netting on angle iron, over the turret and down both sides. Seen only on those who have one (uL.w, units.js),
// and in short pieces: each knows its own middle (aW), and those in a hole are not drawn. The numbers are those of the hits, hitshape.js
function fence(t) {
  const I = '#968b78',
    W = ['#8d887c', '#7d7566', '#8a6a4c', '#77543a'], // galvanised once, and rusty now
    R = [I, '#7f6a4e', '#8a7d68', '#6f5239', '#83745c'], // the angle iron round the edge: pale so that it is seen in time, and rusty close by
    dent = (a, k) => 0.02 * Math.sin(a[0] * 7.1 + a[2] * 5.3 + k) + (Math.abs(a[0] - 0.62) < 0.2 && Math.abs(a[2] + 0.4) < 0.5 ? 0.05 : 0), // nobody measured it
    bend = (a) => (Math.abs(a[0]) > NET.x - 0.01 ? [a[0] + dent(a, 1), a[1], a[2] + dent(a, 3)] : [a[0] + dent(a, 2), a[1] - Math.abs(dent(a, 1)) * 1.4, a[2] + dent(a, 4)]),
    tint = (a) => W[Math.floor(Math.abs(Math.sin(a[0] * 12.9 + a[1] * 37.7 + a[2] * 78.2) * 437)) % 4],
    { x, y0, y1, z0, z1 } = NET,
    row = (a, b, step) => {
      const n = Math.max(1, Math.round((b - a) / step));
      return [...Array(n + 1)].map((_, i) => a + ((b - a) * i) / n);
    },
    piece = (a, b, r, c) => t.with({ wheel: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 5] }, () => (c ? t.tube([a, b], r, t.far ? c : R[Math.floor(Math.abs(Math.sin(a[0] * 3.1 + a[1] * 7.7 + a[2] * 5.2) * 91)) % 5], 3) : t.tube([bend(a), bend(b)], r, tint(a), 3))),
    G = t.far ? 0.56 : 0.28,
    // a net between two edges, given as points; rim: the outer ones are angle iron
    mesh = (at, U, V, rimU, rimV) => {
      U.forEach((u, i) => V.forEach((v, j) => {
        const eu = i === 0 || i === U.length - 1,
          ev = j === 0 || j === V.length - 1;
        if (j < V.length - 1 && !(eu && rimU === 0)) piece(at(u, v), at(u, V[j + 1]), eu ? (t.far ? 0.065 : 0.05) : t.far ? 0.028 : 0.016, eu ? I : 0);
        if (i < U.length - 1 && !(ev && rimV === 0)) piece(at(u, v), at(U[i + 1], v), ev ? (t.far ? 0.065 : 0.05) : t.far ? 0.028 : 0.016, ev ? I : 0);
      }));
    };
  t.with({ thin: 1, kind: METAL, bevel: 0, show: 6 }, () => {
    const Z = row(z0, z1, G),
      Y = row(y0, y1, G);
    mesh((u, v) => [u, y1, v], row(-x, x, G), Z);
    for (const s of [-1, 1]) {
      mesh((u, v) => [s * x, u, v], Y, Z);
      // the feet, welded to the turret under the edge of the net
      for (const [a, b] of [[z0 * 0.55, z0], [z1 * 0.4, z1]]) t.with({ wheel: [s * x, y0, b, 5] }, () => t.tube([[s * 1.12, 0.36, a], [s * x, y0, b]], 0.04, I, 4));
    }
  });
}
export function ifv(h, t) {
  const c = GREEN,
    d = GREEN2,
    hw = (y) => (y > 1.12 ? 1.47 - (y - 1.12) * 0.36 : 1.47);
  h.with({ sag: 0.1 }, () => {
    // boat shaped: a long sloping bow, sides that lean in
    h.prism([[2.5, 0.42, 0.98], [3.1, 0.86, 0.98], [3.1, 1.1, 0.98], [-2.95, 1.1, 0.98], [-2.95, 0.6, 0.98], [-2.6, 0.42, 0.98]], c, 0.025);
    h.with({ cell: 0.55 }, () => h.prism([[3.16, 0.98, hw(0.98)], [3.18, 1.12, hw(1.12)], [1.62, 1.6, hw(1.6)], [-2.9, 1.6, hw(1.6)], [-3.05, 1.12, hw(1.12)], [-3.02, 0.98, hw(0.98)]], c, 0.03));
    for (const s of [-1, 1]) {
      h.with({ cell: 1.2 }, () => h.box(s * 1.475, 0.92, -0.05, 0.03, 0.34, 5.6, d));
      for (let i = 0; i < 6; i++) h.with({ kind: RUBBER }, () => h.box(s * 1.465, 0.63, 2.26 - i * 0.92, 0.022, 0.27, 0.9, '#24221f'));
      if (!h.far) for (let i = 0; i < 6; i++) h.with({ kind: METAL }, () => h.box(s * 1.5, 1.04, 2.45 - i, 0.02, 0.04, 0.04, '#6a675a'));
      guard(h, s * 1.25, 0.58, 2.52, 0.47, 0.46, 0.1, 1.3, d, 4);
      h.with({ kind: RUBBER }, () => h.box(s * 1.25, 0.72, -3.08, 0.44, 0.44, 0.03, '#1e1d1a'));
      for (const z of [1.85, 1.08, 0.31, -0.46, -1.23, -2.0]) roller(h, s * 1.25, 0.37, z, 0.31, 0.4, d);
      roller(h, s * 1.25, 0.6, 2.52, 0.28, 0.4, d, { teeth: 1 });
      roller(h, s * 1.25, 0.55, -2.62, 0.27, 0.36, d);
      track(h, s * 1.25, 0.42, [[2.52, 0.6, 0.29], [1.85, 0.37, 0.32], [-2.0, 0.37, 0.32], [-2.62, 0.55, 0.28]], 0.04);
      // firing ports with a glass block over each
      for (const z of [0.6, -0.5, -1.6]) {
        const X = hw(1.32),
          a = Math.atan(0.36);
        h.at(s * X, 1.3, z, 0, 0, s * a).with({ kind: METAL }, () => h.lathe(0, 0, 0, 'x', s > 0 ? [[0.09, 0], [0.09, 0.03, 1], [0.05, 0.05, 1], [0, 0.05]] : [[0, -0.05], [0.05, -0.05, 1], [0.09, -0.03, 1], [0.09, 0]], d, 10));
        h.box(0, 0.19, 0, 0.09, 0.08, 0.2, d).at(0, 0, 0);
      }
      h.text('346', [s * (hw(1.36) + 0.001), 1.36, 1.35], [0, 0, -s], [-s * 0.36, 1, 0], 0.27, c);
      lamp(h, s * 1.12, 1.07, 3.19, 0.095, true);
      h.with({ kind: METAL }, () => h.box(s * 0.7, 0.74, 3.08, 0.08, 0.15, 0.2, '#4a473e'));
      // rails with kit on the roof edge
      h.with({ thin: 1, kind: METAL }, () => h.far || h.tube([[s * 1.2, 1.6, -0.95], [s * 1.2, 1.75, -0.95], [s * 1.2, 1.75, -2.7], [s * 1.2, 1.6, -2.7]], 0.014, '#45473a', 4));
    }
    // wave board on the bow, driver, engine grille beside him
    const u = Math.atan2(0.48, 1.56);
    h.at(0, 1.28, 2.72, 0, u).box(0, 0.03, 0, 1.75, 0.035, 0.72, d);
    if (!h.far) for (const x of [-0.6, 0, 0.6]) h.box(x, 0.06, 0, 0.05, 0.04, 0.66, c);
    h.at(0, 0, 0);
    hatch(h, 0.62, 1.55, 1.52, 0.26, c, 3);
    grille(h, -0.55, 1.61, 1.05, 0.9, 0.85, 8, d);
    h.with({ kind: METAL }, () => h.box(-1.28, 1.52, 0.95, 0.12, 0.13, 0.5, '#4a3a2c')).from(-1.3, 1.5, 0.95, 0.7);
    // two long lids over the men, and the back doors with fuel in them
    for (const s of [-1, 1]) {
      h.box(s * 0.5, 1.64, -1.95, 0.9, 0.06, 1.35, d);
      if (!h.far) h.with({ kind: METAL }, () => h.box(s * 0.96, 1.67, -1.5, 0.08, 0.05, 0.14, '#55534a').box(s * 0.96, 1.67, -2.4, 0.08, 0.05, 0.14, '#55534a').tube([[s * 0.15, 1.67, -1.8], [s * 0.15, 1.72, -1.85], [s * 0.15, 1.72, -2.05], [s * 0.15, 1.67, -2.1]], 0.013, '#33342a', 4));
      h.box(s * 0.5, 1.06, -3.1, 0.92, 0.86, 0.16, d, 0.92, 0.7);
      handle(h, s * 0.12, 1.15, -3.18, 1);
      lamp(h, s * 1.2, 1.2, -3.06, 0.055, false, true);
      if (!h.far) h.with({ kind: GLASS, bevel: 0 }, () => h.quad([s * 0.5 + 0.09, 1.3, -3.178], [s * 0.5 - 0.09, 1.3, -3.178], [s * 0.5 - 0.09, 1.37, -3.165], [s * 0.5 + 0.09, 1.37, -3.165], '#15191b'));
    }
    h.text('НЕ СТОЯТЬ СЗАДИ', [0, 0.82, -3.186], [-1, 0, 0], [0, 1, 0.05], 0.07, d);
    roll(h, [1.19, 1.72, -1.1], [1.19, 1.72, -2.6], 0.12, '#6d6a50');
    can(h, -1.19, 1.61, -1.25, 0.05);
    can(h, -1.19, 1.61, -1.65, -0.1, '#5b5a44');
    h.with({ kind: WOOD }, () => h.box(-1.17, 1.71, -2.3, 0.28, 0.2, 0.62, '#6c6644'));
    h.with({ kind: METAL }, () => h.tube([[-0.98, 1.36, 2.35], [-0.95, 1.46, 2.0], [0.2, 1.44, 2.1], [0.98, 1.36, 2.35]], 0.022, '#6a6459', 5));
    whip(h, -1.05, 1.6, 0.2, 1.9);
    h.from(0, 1.6, -1.9, 1.6, 'hot').from(0, 1.6, 0.2, 1.3, 'hot').from(0.6, 1.6, 1.5, 0.7, 'hot').from(0, 1.1, -3.1, 1, 'hot');
    h.with({ show: 2 }, () => {
      h.with({ kind: RUBBER, hot: 1, bevel: 0 }, () => h.box(0, 1.06, -3.17, 1.8, 0.8, 0.05, '#040404').box(-0.5, 1.68, -1.95, 0.8, 0.03, 1.25, '#040404'));
      h.at(1.0, 1.02, -3.1, 1.9).box(0.45, 0, 0, 0.9, 0.82, 0.12, d).at(-0.95, 1.95, -1.95, 0, 0, 0.35).box(-0.05, 0.05, 0, 0.06, 0.8, 1.3, d).at(0, 0, 0);
    });
  });
  t.with({ sag: 0.1 }, () => {
    // a flat cone, thin gun, a launch tube on top
    t.lathe(0, 0, 0, 'y', [[0.84, -0.02], [0.85, 0.05, 0.7], [0.62, 0.42, 0.4], [0.52, 0.52, 0.5], [0, 0.55]], c, 22);
    t.from(0, 0.55, 0, 1, 'hot');
    t.box(0, 0.3, 0.66, 0.42, 0.3, 0.36, d, 0.8, 0.6);
    t.lathe(0, 0.32, 0, 'z', [[0.09, 0.75], [0.09, 1.0, 1], [0.055, 1.02], [0.055, 1.5], [0.045, 1.52], [0.042, 2.32], [0.062, 2.34, 1], [0.062, 2.58, 1], [0.03, 2.6, 1], [0, 2.56]], '#3c3e31', 10);
    t.lathe(-0.16, 0.3, 0, 'z', [[0.03, 0.8], [0.03, 1.3], [0, 1.3]], '#2b2b27', 7);
    hatch(t, -0.12, 0.52, -0.16, 0.25, d, 4);
    t.with({ kind: PAINT }, () => t.lathe(0.34, 0.68, 0.1, 'z', [[0, -0.5], [0.1, -0.5], [0.11, -0.45, 1], [0.09, -0.4], [0.09, 0.42], [0.11, 0.46, 1], [0.1, 0.52], [0, 0.5]], '#50533b', 12));
    t.box(0.34, 0.56, 0.05, 0.1, 0.14, 0.3, d).box(0.2, 0.58, 0.32, 0.16, 0.16, 0.18, d);
    t.with({ kind: GLASS, bevel: 0 }, () => t.quad([0.14, 0.54, 0.415], [0.26, 0.54, 0.415], [0.26, 0.63, 0.41], [0.14, 0.63, 0.41], '#15191b'));
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) if (!t.far) t.at(s * 0.76, 0.28, -0.05 - i * 0.14, s * 0.9, -0.55).lathe(0, 0, 0, 'z', [[0, -0.1], [0.042, -0.1], [0.042, 0.13, 1], [0.028, 0.13]], '#4a4d37', 8).at(0, 0, 0);
    t.at(0, 0.25, -0.735, Math.PI, -0.56).text('346', [0, 0, 0.012], [1, 0, 0], [0, 1, 0], 0.22, c).at(0, 0, 0);
    t.with({ show: 2 }, () => t.at(-0.12, 0.82, -0.42, 0, -1.2).lathe(0, 0, 0, 'y', [[0, -0.04], [0.26, -0.04], [0.26, 0.04], [0, 0.04]], d, 12).at(0, 0, 0));
  });
}
export function truck(h) {
  const c = GREEN;
  h.with({ sag: 0.56 }, () => {
    chassis(h, GREEN2, { plate: '58-14' });
    cabin(h, c, { num: '58-14', plate: '58-14' });
    bed(h, -3.68, 1.05, 1.24, 0.5, 1.22, GREEN2);
    tarp(h, -3.66, 1.03, 1.72, 2.94, 1.2, '#74725a', 3);
    // or: loaded as high as the canvas, crates at the tail and the rest lashed down under a cloth
    h.with({ show: 4 }, () => {
      h.with({ kind: CLOTH, cell: 0.45 }, () =>
        h.prism([[1.0, 1.7, 1.17], [0.98, 2.62, 1.13], [0.78, 2.84, 1.04], [-0.3, 2.9, 1.06], [-1.5, 2.8, 1.04], [-2.55, 2.88, 1.05], [-2.8, 2.7, 1.1], [-2.86, 1.7, 1.17]], '#6a6b50', 0.09)
      );
      if (!h.far) for (const z of [0.45, -0.75, -1.95]) h.with({ kind: CLOTH }, () => h.tube([[-1.24, 1.68, z], [-1.14, 2.6, z], [-1.03, 2.86 + z * 0.012, z], [1.03, 2.86 + z * 0.012, z], [1.14, 2.6, z], [1.24, 1.68, z]], 0.018, '#8b7f5c', 4));
      for (const y of [1.3, 1.68, 2.06, 2.44]) for (const x of [-0.56, 0.56]) crate(h, x + (y * 7 % 1) * 0.04, y, -3.24, 1.08, 0.37, 0.72, y > 2 ? '#6c6644' : '#77704c', (y * 3 % 1 - 0.5) * 0.05, 'БОЕПРИПАСЫ');
    });
    // what is under it shows when the canvas has burnt
    for (const [x, z, w] of [[-0.55, 0.3, 1], [0.6, 0.2, 0.9], [0.1, -1.2, 1.1], [-0.6, -2.4, 0.9], [0.55, -2.6, 0.9]]) h.with({ kind: WOOD }, () => h.box(x, 1.5, z, w, 0.5, 0.8, '#5c5638'));
    spare(h, 0, 1.75, 1.22);
    h.from(0, 1.6, -1.2, 2.6, 'hot');
  });
}
function spare(k, x, y, z) {
  const m = k.m.clone();
  k.set(m.clone().multiply(new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(x, y, z)));
  wheel(k, 0.0001, 0, 0, 0.5, 0.26, { fixed: 1, sag: k.q.sag });
  k.set(m);
}
export function flatbed(h) {
  h.with({ sag: 0.56 }, () => {
    chassis(h, GREEN2, { plate: '42-97' });
    cabin(h, GREEN, { num: '42-97', plate: '42-97', low: 1 });
    bed(h, -3.68, 1.05, 1.24, 0.54, 1.22, GREEN2);
    for (const [x, z, y, a] of [[-0.6, 0.35, 0, 0.03], [0.55, 0.3, 0, -0.05], [-0.55, -0.85, 0, 0], [0.6, -0.9, 0, 0.06], [0.1, -2.9, 0, -0.1], [-0.5, -0.3, 1, 0.12]]) crate(h, x, 1.24 + y * 0.48, z, 1, 0.48, 0.86, y ? '#77704c' : '#6c6644', a, 'БОЕПРИПАСЫ');
    drum(h, 0.65, 1.52, -2.0, 0.27, 0.86, '#5e5c40');
    drum(h, -0.4, 1.52, -2.05, 0.27, 0.86, '#6b4a34');
    roll(h, [0.55, 1.84, 0.7], [0.6, 1.84, -0.7], 0.14, '#6d6a50');
    h.with({ kind: CLOTH, thin: 1 }, () => {
      for (const z of [0.1, -1.1]) h.tube([[-1.24, 1.72, z], [-1.0, 2.2, z], [0, 2.26 - (z < -1 ? 0.45 : 0), z], [0.75, 1.98 - (z < -1 ? 0.2 : 0), z], [1.24, 1.72, z]], 0.012, '#a59a78', 3);
    });
    h.from(0, 1.6, -1.2, 2.4, 'hot');
  });
}
// the lorry with nothing over the bed: floor at 1.24, room for a gun and the men who hold on behind it. The gun belongs to the story
export function guntruck(h) {
  h.with({ sag: 0.56 }, () => {
    chassis(h, GREEN2, { plate: '58-14' });
    cabin(h, GREEN, { num: '58-14', plate: '58-14' });
    bed(h, -3.68, 1.05, 1.24, 0.5, 1.22, GREEN2);
    crate(h, -0.62, 1.24, 0.55, 0.95, 0.42, 0.66, '#77704c', 0.05, 'БОЕПРИПАСЫ');
    crate(h, 0.6, 1.24, 0.58, 0.95, 0.42, 0.66, '#6c6644', -0.04, 'БОЕПРИПАСЫ');
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) bag(h, s * 1.12, 1.83 + (i % 2) * 0.02, 0.45 - i * 0.56, Math.PI / 2, i % 2 ? '#8a7c5c' : '#7c7052', 0.56);
    roll(h, [-0.95, 1.83, 0.98], [0.95, 1.83, 0.98], 0.13, '#74725a');
    spare(h, 0, 1.75, 1.22);
    h.from(0, 1.6, -1.2, 2.4, 'hot');
  });
}
export function jeep(h) {
  const c = '#6b6d4c',
    d = GREEN2,
    W = 0.8,
    yw = (y) => W - Math.max(0, y - 1.08) * 0.1;
  h.with({ sag: 0.38 }, () => {
    h.with({ kind: METAL }, () => {
      for (const s of [-1, 1]) h.box(s * 0.36, 0.5, 0, 0.09, 0.12, 3.6, '#2d2c28');
      for (const z of [1.25, -1.2]) h.lathe(0, 0.4, z, 'x', [[0.05, -0.7], [0.05, -0.16], [0.13, -0.08], [0.13, 0.08], [0.05, 0.16], [0.05, 0.7]], '#2b2a26', 8);
    });
    for (const s of [-1, 1]) for (const z of [1.25, -1.2]) wheel(h, s * 0.78, 0.4, z, 0.4, 0.23, { steer: z > 0, sag: 0.38, holes: false, col: '#66684c' });
    // tub, bonnet with a round nose, flat mudguards of its own
    h.prism([[0.62, 0.55, W], [0.72, 1.08, W], [-1.72, 1.08, W], [-1.9, 0.98, W], [-1.9, 0.62, W], [-1.7, 0.55, W]], c, 0.035);
    h.prism([[1.86, 0.6, 0.67], [1.91, 1.12, 0.67], [1.8, 1.24, 0.65], [0.8, 1.31, 0.66], [0.8, 0.6, 0.67]], c, 0.05);
    for (const s of [-1, 1]) {
      guard(h, s * 0.73, 0.44, 1.25, 0.5, 0.36, -1.35, 0.85, c, 7);
      h.box(s * 0.73, 0.86, 1.72, 0.36, 0.1, 0.3, c);
      guard(h, s * 0.8, 0.44, -1.2, 0.5, 0.2, -1.2, 1.2, c, 7);
      h.with({ kind: METAL }, () => h.box(s * 0.82, 0.48, 0.05, 0.2, 0.04, 1.2, '#3d3e31'));
      lamp(h, s * 0.71, 1.03, 1.9, 0.1, true); // out on the mudguards, where the stories light them
      lamp(h, s * 0.46, 0.92, 1.92, 0.05);
      lamp(h, s * 0.68, 0.8, -1.92, 0.05, false, true);
      // two doors to a side
      const X = (y) => s * (yw(y) + 0.004);
      for (const [a, b] of [[0.58, -0.28], [-0.32, -1.02]]) {
        seam(h, [[X(0.62), 0.62, a], [X(1.08), 1.08, a], [X(1.6), 1.6, a]]);
        seam(h, [[X(1.6), 1.6, b], [X(0.8), 0.8, b], [X(0.62), 0.62, b + 0.08], [X(0.62), 0.62, a]]);
        handle(h, X(1.0), 1.0, b + 0.12, s);
      }
      for (const [a, b, l] of [[0.9, -0.24, 0.11], [-0.36, -0.98, 0], [-1.06, -1.72, 0]]) {
        const p = [[X(1.18), 1.18, b], [X(1.18), 1.18, a], [X(1.56), 1.56, a - l], [X(1.56), 1.56, b]];
        pane(h, ...(s > 0 ? [p[1], p[0], p[3], p[2]] : p));
      }
      mirror(h, s * 0.78, 1.28, 0.95, s, 0.17);
      h.text('15-32', [X(0.85) + s * 0.002, 0.86, 0.14], [0, 0, -s], [0, 1, 0], 0.17, c);
      h.with({ show: 2 }, () => h.at(s * 0.8, 1.05, 0.6, -s * 2.2).box(0, 0, -0.42, 0.04, 0.85, 0.82, d).at(0, 0, 0).with({ kind: RUBBER, bevel: 0, hot: 1 }, () => h.box(s * 0.79, 1.08, 0.15, 0.04, 0.9, 0.8, '#040404')));
    }
    // cabin frame with a canvas top
    h.prism([[0.62, 0.9, W], [1.0, 1.06, W], [0.84, 1.66, yw(1.66)], [-1.76, 1.66, yw(1.66)], [-1.86, 1.06, W]], c, 0.03);
    h.with({ kind: CLOTH, show: 1 }, () => h.prism([[0.86, 1.63, 0.76], [0.72, 1.78, 0.7], [-0.6, 1.83, 0.7], [-1.68, 1.77, 0.7], [-1.83, 1.6, 0.76]], '#6e6b52', 0.05));
    if (!h.far) for (const z of [0.74, -0.1, -0.9, -1.7]) h.with({ kind: CLOTH }, () => h.tube([[-0.755, 1.62, z], [-0.7, 1.77, z], [-0.3, 1.835, z], [0.3, 1.835, z], [0.7, 1.77, z], [0.755, 1.62, z]], 0.014, '#55533f', 4));
    for (const s of [-1, 1]) {
      const a = s < 0 ? -0.68 : 0.03,
        b = s < 0 ? -0.03 : 0.68;
      pane(h, [a, 1.34, 0.932], [b, 1.34, 0.932], [b, 1.6, 0.862], [a, 1.6, 0.862], { wiper: 1 });
    }
    pane(h, [0.5, 1.2, -1.837], [-0.5, 1.2, -1.837], [-0.5, 1.52, -1.784], [0.5, 1.52, -1.784]);
    h.with({ kind: RUBBER, bevel: 0 }, () => h.box(0, 0.88, 1.905, 0.56, 0.34, 0.02, '#0e0e0c'));
    if (!h.far) for (let i = 0; i < 7; i++) h.with({ bevel: 0 }, () => h.box((i - 3) * 0.084, 0.88, 1.92, 0.03, 0.35, 0.025, c));
    h.with({ kind: PAINT }, () => h.box(0, 0.58, 1.97, 1.62, 0.13, 0.08, '#3d4032').box(-0.55, 0.58, -1.97, 0.5, 0.13, 0.07, '#3d4032').box(0.55, 0.58, -1.97, 0.5, 0.13, 0.07, '#3d4032'));
    h.text('15-32', [-0.4, 0.58, 2.011], [1, 0, 0], [0, 1, 0], 0.1, '#3d4032');
    // spare wheel and a can on the back, kit on the roof
    h.with({ sag: 0.38 }, () => {
      const m = h.m.clone();
      h.set(new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(0.22, 1.02, -1.98));
      wheel(h, 0.0001, 0, 0, 0.36, 0.2, { fixed: 1, holes: false, sag: 0.38 });
      h.set(m);
    });
    can(h, -0.42, 0.72, -1.98, Math.PI / 2);
    roll(h, [-0.5, 1.88, -1.25], [0.5, 1.88, -1.25], 0.09, '#5f624a');
    whip(h, -0.6, 1.26, 1.1, 1.5);
    seam(h, [[-0.58, 1.25, 1.76], [-0.58, 1.305, 1.0]]);
    seam(h, [[0.58, 1.25, 1.76], [0.58, 1.305, 1.0]]);
    h.from(0, 1.2, 0, 1.6, 'hot').from(0, 1.0, 1.5, 0.9, 'hot').from(-0.3, 0.35, -1.8, 0.4);
  });
}
export function gun(h, t) {
  const c = GREEN,
    d = GREEN2;
  h.with({ sag: 0.1 }, () => {
    for (const s of [-1, 1]) {
      wheel(h, s * 1.05, 0.62, 0, 0.62, 0.3, { sag: 0.6 });
      // the legs spread behind it, with a spade on each
      h.at(s * 0.35, 0.42, -0.2, s * -0.2 + Math.PI);
      h.with({ cell: 1.5 }, () => h.box(0, 0, 1.52, 0.17, 0.2, 2.9, c, 1, 1)).box(0, -0.1, 2.98, 0.5, 0.5, 0.06, d).box(0, 0.02, 0.35, 0.24, 0.28, 0.5, d);
      h.with({ kind: METAL }, () => h.tube([[0, 0.12, 2.3], [0, 0.24, 2.32], [0, 0.24, 2.6], [0, 0.12, 2.62]], 0.018, '#4a4a40', 5));
      h.at(0, 0, 0);
      // shield: two bent halves with a slit between
      h.with({ cell: 0.5 }, () => h.prism([[0.42, 0.72, 0.42], [0.45, 0.72, 0.42], [0.3, 1.55, 0.42], [0.1, 1.85, 0.42], [0.07, 1.84, 0.42], [0.27, 1.54, 0.42]], s > 0 ? c : d, 0, s * 0.6));
      h.with({ kind: METAL }, () => h.box(s * 0.95, 1.1, 0.2, 0.05, 0.05, 0.4, '#4a4a40'));
      if (!h.far) for (const y of [0.85, 1.2, 1.5]) h.with({ kind: METAL }, () => h.box(s * 0.98, y, 0.44 - (y - 0.72) * 0.18, 0.04, 0.04, 0.03, '#6a675a'));
      h.at(s * 0.62, 1.2, 0.36, 0, -0.18).text('73', [0, 0, 0.012], [1, 0, 0], [0, 1, 0], 0.27, s > 0 ? c : d).at(0, 0, 0);
    }
    h.box(0, 0.68, 0, 1.75, 0.2, 0.34, d).lathe(0, 0.75, 0, 'y', [[0.34, 0], [0.34, 0.1, 1], [0.26, 0.12], [0.24, 0.3, 1], [0, 0.3]], c, 14);
    h.with({ kind: METAL }, () => h.lathe(0.42, 1.15, -0.25, 'x', [[0.13, 0], [0.14, 0.02, 1], [0.13, 0.03], [0.11, 0.015]], '#4b4b41', 12).lathe(-0.42, 1.0, -0.3, 'x', [[0.11, -0.03], [0.12, -0.02, 1], [0.11, 0], [0.09, -0.015]], '#4b4b41', 12));
    crate(h, 0.0, 0, -1.5, 0.9, 0.36, 0.42, '#6c6644', 0.2, 'БОЕПРИПАСЫ');
    if (!h.far) for (let i = 0; i < 4; i++) h.with({ kind: METAL }, () => h.at(-0.2 + i * 0.13, 0.07, -2.3, 0.2).lathe(0, 0, 0, 'z', [[0, -0.3], [0.05, -0.3], [0.055, 0.1, 1], [0.045, 0.2], [0, 0.36]], '#8a7a4a', 8).at(0, 0, 0));
    h.from(0, 0.9, 0, 1.4, 'hot');
  });
  t.with({ sag: 0.1 }, () => {
    t.set(new T.Matrix4().makeRotationX(-0.42));
    t.lathe(0, 0.2, 0, 'z', [[0.15, -0.35], [0.15, 0.9, 1], [0.12, 0.95], [0.11, 2.4], [0.095, 3.8], [0.1, 3.82], [0.17, 3.86, 1], [0.17, 3.98, 1], [0.12, 4.0], [0.12, 4.1], [0.17, 4.12, 1], [0.17, 4.25, 1], [0.13, 4.28], [0.13, 4.33, 1], [0.07, 4.35, 1], [0.05, 4.3]], '#5a5d42', 14);
    t.with({ kind: RUBBER, oil: 1 }, () => t.lathe(0, 0.2, 4.31, 'z', [[0.08, 0.02], [0, 0.0]], '#050505', 10));
    t.from(0, 0.2, 4.3, 0.5);
    t.box(0, 0.18, -0.62, 0.42, 0.42, 0.56, d).with({ kind: METAL }, () => t.box(0.05, 0.2, -0.92, 0.26, 0.28, 0.08, '#6a675a').tube([[0.24, 0.25, -0.6], [0.36, 0.35, -0.7], [0.36, 0.48, -0.72]], 0.02, '#3a3a33', 5));
    t.box(0, -0.06, 0.55, 0.3, 0.16, 2.2, c);
    t.with({ kind: METAL }, () => t.lathe(0, 0.4, 0.2, 'z', [[0, -0.3], [0.07, -0.3], [0.07, 1.2, 1], [0, 1.2]], '#55583f', 10));
    t.box(-0.33, 0.35, -0.1, 0.12, 0.24, 0.16, d);
    roll(t, [-0.02, -0.2, 0.9], [0.02, -0.2, 1.7], 0.08, '#6d6a50');
    t.at(0, 0, 0);
  });
}
export function jammer(h, t) {
  const c = GREEN,
    d = GREEN2,
    P = '#8b8b80',
    W = '#c9c8bb';
  h.with({ sag: 0.56 }, () => {
    // everything of the lorry is moved forward; the trailer is behind it
    const F = new Kit(h.far, h.camo);
    F.with({ sag: 0.56 }, () => {
      chassis(F, d, {});
      cabin(F, c, { num: '681', plate: '681' });
      // a windowless box with ribs, doors, coolers on the roof
      F.with({ cell: 0.7 }, () => F.prism([[1.05, 1.24, 1.28], [1.05, 3.1, 1.28], [0.9, 3.25, 1.28], [-3.5, 3.25, 1.28], [-3.65, 3.1, 1.28], [-3.65, 1.24, 1.28]], c, 0.04));
      for (const s of [-1, 1]) {
        if (!F.far) for (const z of [0.6, -0.4, -1.95, -2.95]) F.box(s * 1.29, 2.2, z, 0.04, 1.8, 0.07, d);
        F.box(s * 1.31, 2.15, -1.15, 0.05, 1.5, 0.95, d);
        F.with({ kind: RUBBER, bevel: 0 }, () => F.box(s * 1.33, 2.7, -2.5, 0.02, 0.4, 0.7, '#121210'));
        if (!F.far) for (let i = 0; i < 6; i++) F.with({ bevel: 0 }, () => F.at(s * 1.34, 2.54 + i * 0.065, -2.5, 0, 0, s * 0.5).box(0, 0, 0, 0.06, 0.012, 0.7, d).at(0, 0, 0));
        F.text('ВЫСОКОЕ НАПРЯЖЕНИЕ', [s * 1.338, 2.5, -1.15], [0, 0, -s], [0, 1, 0], 0.075, d);
        F.text('681', [s * 1.284, 2.35, 0.12], [0, 0, -s], [0, 1, 0], 0.4, c);
        handle(F, s * 1.34, 2.1, -1.5, s);
        F.with({ kind: METAL, bevel: 0 }, () => F.box(s * 1.33, 1.12, -1.15, 0.2, 0.04, 0.8, '#3a3a33'));
      }
      F.box(0, 3.36, 0.55, 1.5, 0.2, 0.7, d).box(0, 3.3, -3.0, 2.2, 0.1, 1.0, d);
      if (!F.far) for (const x of [-0.38, 0.38]) F.with({ kind: RUBBER }, () => F.lathe(x, 3.47, 0.55, 'y', [[0.27, 0], [0.25, 0.015], [0, 0.01]], '#161614', 12));
      F.from(0, 2.6, -1.2, 2.6, 'hot');
      spare(F, 0.3, 1.0, -3.55);
    });
    // moved over with its wheels
    for (let i = 0; i < F.w.length; i += 4) if (F.w[i + 2] > 0) F.w[i + 1] += 1.7;
    for (let i = 2; i < F.p.length; i += 3) F.p[i] += 1.7;
    for (const k of ['p', 'n', 'c', 'e', 'f', 'w', 's', 'solid']) for (const v of F[k]) h[k].push(v);
    for (const s of F.src) h.src.push([s[0], s[1], s[2] + 1.7, s[3], s[4]]);
    // the generator on its own trailer, with the exhaust that smokes, and the cable to it
    for (const s of [-1, 1]) {
      wheel(h, s * 0.85, 0.42, -4.4 - 0, 0.42, 0.24, { sag: 0.3, holes: false });
      guard(h, s * 0.85, 0.46, -4.4, 0.52, 0.28, -1.1, 1.1, d, 5);
      h.with({ kind: RUBBER, bevel: 0 }, () => h.box(s * 0.802, 1.25, -4.4, 0.02, 0.7, 1.3, '#121210'));
      if (!h.far) for (let i = 0; i < 9; i++) h.with({ bevel: 0 }, () => h.at(s * 0.815, 0.94 + i * 0.075, -4.4, 0, 0, s * 0.5).box(0, 0, 0, 0.06, 0.012, 1.3, d).at(0, 0, 0));
      for (const z of [2.4, -1.7]) {
        // legs that hold it steady
        h.box(s * 1.65, 0.75, z, 0.75, 0.12, 0.16, d).with({ kind: METAL, sag: 0 }, () => h.lathe(s * 1.95, 0, z, 'y', [[0.24, 0], [0.24, 0.05, 1], [0.06, 0.09], [0.05, 0.85], [0, 0.85]], '#55534a', 9));
      }
    }
    h.with({ kind: METAL }, () => h.box(0, 0.62, -3.3, 0.12, 0.1, 2.6, '#302f2a').box(0, 0.6, -4.4, 1.5, 0.1, 2.0, '#302f2a'));
    h.box(0, 1.25, -4.4, 1.58, 1.12, 2.05, '#64664a', 0.96, 0.96).text('ОГНЕОПАСНО', [0, 1.5, -5.42], [-1, 0, 0], [0, 1, 0], 0.13, '#64664a');
    h.with({ kind: METAL }, () => h.lathe(0.5, 1.75, -5.0, 'y', [[0.07, 0], [0.07, 0.55, 1], [0.05, 0.6, 1], [0, 0.5]], '#3d2f25', 9)).from(0.5, 2.2, -5.0, 0.9);
    h.with({ kind: RUBBER }, () => h.tube([[-0.4, 1.3, -3.4], [-0.45, 0.75, -2.9], [-0.42, 0.85, -2.3], [-0.4, 1.5, -1.98]], 0.045, '#17181a', 6).tube([[-0.25, 1.3, -3.4], [-0.3, 0.6, -2.85], [-0.28, 0.75, -2.3], [-0.3, 1.5, -1.98]], 0.035, '#17181a', 6));
  });
  // the mast: tall, pale and full of antennas, so that it is known from far away
  t.with({ kind: PAINT, sag: 0.56 }, () => {
    t.lathe(0, 0, 0, 'y', [[0.17, 0], [0.17, 3.36, 1], [0.12, 3.4], [0.11, 5.76, 1], [0.08, 5.8], [0.07, 7.6, 1], [0, 7.62]], P, 10);
    for (const y of [3.36, 5.76]) t.lathe(0, y, 0, 'y', [[0.2, -0.08, 1], [0.2, 0.06, 1], [0.13, 0.08]], '#6d6e62', 10);
    for (const [y, l] of [[5.7, 3.8], [4.3, 3.0]]) {
      t.box(0, y, 0, l, 0.12, 0.12, P);
      for (const x of [-0.5, -0.17, 0.17, 0.5]) t.lathe(x * l, y, 0, 'y', [[0.03, 0.05], [0.075, 0.1, 1], [0.075, 1.42, 1], [0.04, 1.5], [0, 1.5]], W, 8);
      if (!t.far) t.with({ thin: 1 }, () => t.tube([[-l * 0.4, y, 0], [0, y - 0.7, 0], [l * 0.4, y, 0]], 0.016, P, 4));
    }
    for (const [a, x, z] of [[0, 0, 0.36], [Math.PI, 0, -0.36], [Math.PI / 2, 0.36, 0], [-Math.PI / 2, -0.36, 0]]) t.at(x, 3.3, z, a).box(0, 0, 0, 0.62, 1.2, 0.12, W).with({ bevel: 0 }, () => t.box(0, 0, 0.07, 0.5, 1.05, 0.02, '#9a998c'));
    t.at(0, 0, 0).with({ kind: RUBBER, thin: 1 }, () => t.tube([[0.2, 0, 0.1], [0.22, 1.5, 0.12], [0.2, 3.0, 0.1], [0.14, 4.2, 0.1], [0.13, 5.6, 0.08]], 0.025, '#17181a', 5));
  });
}
// L: which boxes there are and in which of two colours, chosen where the game's own random numbers are (units.js)
export function crates(h, L) {
  h.with({ sag: 0 }, () => {
    for (const [i, j, k, light] of L) crate(h, (i - 1.5) * 1.02 + (h.R() - 0.5) * 0.06, k * 0.52 + 0.02, (j - 1) * 1.02 + (h.R() - 0.5) * 0.06, 0.94, 0.49, 0.9, light ? '#6a6543' : '#7a6d4a', (h.R() - 0.5) * 0.1, (i + j + k) % 2 ? 'БОЕПРИПАСЫ' : 'НЕ КУРИТЬ');
    // a net thrown over the middle, held by a few loose things
    h.with({ kind: CLOTH, show: 1 }, () => {
      const G = [],
        n = h.far ? 4 : 12,
        m = h.far ? 4 : 10;
      for (let i = 0; i <= n; i++) {
        const r = [];
        for (let j = 0; j <= m; j++) {
          const x = (i / n - 0.5) * 2,
            z = (j / m - 0.5) * 2,
            e = Math.abs(z),
            y = e > 0.9 ? 1.45 - ((e - 0.9) / 0.1) * (0.3 + 0.16 * h.R()) : 1.585 + 0.05 * h.R() - (e > 0.75 ? 0.04 : 0);
          r.push([0.35 + x * 1.25 + 0.12 * z * x, y, z * 1.6]);
        }
        G.push(r);
      }
      h.sheet(G, (p) => unit([0, Math.abs(p[2]) > 1.43 ? 0.1 : 1, p[2] * 0.5]), '#565a40');
    });
    // nothing over or beside the box that is hit
    roll(h, [-1.5, 1.6, -0.9], [-1.4, 1.6, 0.6], 0.1, '#6d6a50');
    crate(h, 0.4, 1.54, 0.2, 0.95, 0.16, 0.6, '#7a6d4a', 0.3);
    h.from(0, 0.8, 0, 2.4, 'hot');
  });
}

// ---- ours: what people had, and what they could weld on it. Grey blue ----
const BLUE = '#6d7476',
  BLUE2 = '#575e61',
  RUSTY = '#6e6157',
  FADED = '#637b84'; // a blue that has stood in the sun for twenty years
// open: no net and no load on the bed, but a floor of planks at 1.1 for those who sit there (Last Light)
export function pickup(h, t, open) {
  const c = FADED,
    PALE = '#8a9a96', // the bonnet, bleached most
    SAND = '#8d8266', // off another car
    W = 0.9,
    yw = (y) => 0.9 - Math.max(0, y - 1.12) * 0.24;
  h.with({ sag: 0.38 }, () => {
    h.with({ kind: METAL }, () => {
      for (const s of [-1, 1]) h.box(s * 0.4, 0.5, -0.1, 0.09, 0.13, 4.6, '#2d2c28');
      for (const z of [1.6, -1.55]) h.lathe(0, 0.42, z, 'x', [[0.05, -0.7], [0.05, -0.16], [0.14, -0.08], [0.14, 0.08], [0.05, 0.16], [0.05, 0.7]], '#2b2a26', 8);
    });
    for (const s of [-1, 1]) for (const z of [1.6, -1.55]) wheel(h, s * 0.8, 0.42, z, 0.42, 0.26, { steer: z > 0, sag: 0.38, holes: false, col: '#8a8a84' });
    // a car from the nineties: round nose, bonnet, small cab, bed. The bodies stop at the arches, so that the wheels stand free
    const nose = [[2.5, 0.62, W * 0.93], [2.53, 1.05, W * 0.93], [2.41, 1.16, W * 0.92], [1.1, 1.25, W * 0.92], [1.1, 0.95, W * 0.93]];
    h.prism([...nose, [2.1, 0.95, W * 0.93]], c, 0.05);
    // bonnet: a lid of its own with a soft fold down the middle
    h.prism([[2.36, 1.145, 0.74], [2.33, 1.185, 0.72], [1.1, 1.275, 0.72], [1.08, 1.22, 0.74]], PALE, 0.02);
    h.prism([[2.3, 1.175, 0.3], [2.24, 1.212, 0.26], [1.1, 1.298, 0.26], [1.08, 1.25, 0.3]], PALE, 0.03);
    h.box(0, 0.8, 1.6, 1.16, 0.5, 1.7, '#2c2e2e');
    h.prism([[1.12, 0.5, W], [1.12, 1.12, W], [-0.78, 1.12, W], [-0.78, 0.5, W]], c, 0.03);
    // cabin
    h.prism([[1.26, 1.1, yw(1.1)], [0.79, 1.62, yw(1.62)], [0.64, 1.68, yw(1.68)], [-0.52, 1.68, yw(1.68)], [-0.66, 1.6, yw(1.6)], [-0.74, 1.1, yw(1.1)]], c, 0.035);
    // bed: two sides over the wheels, a tailgate
    h.with({ kind: METAL }, () => h.box(0, 0.78, -1.68, 1.5, 0.06, 1.75, '#4a4d4c'));
    for (const s of [-1, 1]) {
      h.box(s * 0.85, 1.08, -1.66, 0.09, 0.2, 1.78, c).box(s * 0.85, 0.8, -0.98, 0.1, 0.5, 0.36, c).box(s * 0.85, 0.8, -2.28, 0.1, 0.5, 0.5, c);
      h.box(s * 0.72, 0.92, -1.55, 0.18, 0.28, 0.9, BLUE2);
      guard(h, s * 0.82, 0.44, 1.6, 0.52, 0.22, -1.5, 1.5, s > 0 ? SAND : c, 8);
      guard(h, s * 0.86, 0.44, -1.55, 0.52, 0.14, -1.5, 1.5, c, 8);
      h.box(s * 0.84, 0.8, 1.11, 0.12, 0.55, 0.12, c).box(s * 0.828, 0.8, 2.27, 0.1, 0.46, 0.44, s > 0 ? SAND : c);
      // the fold that runs along the whole side, and wings that have been changed
      for (const [a, b, col] of [[2.42, 1.16, s > 0 ? SAND : c], [1.08, -0.74, c], [-0.84, -2.46, c]]) h.prism([[a, 0.9, 0.012], [a, 0.935, 0.012], [b, 0.935, 0.012], [b, 0.9, 0.012]], col, 0, s * (a > 1.2 ? 0.875 : 0.903));
      lamp(h, s * 0.62, 0.86, 2.52, 0.1);
      h.with({ kind: LAMP, bevel: 0 }, () => h.box(s * 0.82, 0.86, 2.49, 0.12, 0.13, 0.03, '#c07a2c').box(s * 0.84, 0.92, -2.54, 0.1, 0.24, 0.03, '#8a2016'));
      const X = (y) => s * (yw(y) + 0.004);
      seam(h, [[X(0.56), 0.56, 0.95], [X(1.1), 1.1, 0.98], [X(1.6), 1.6, 0.5]]);
      seam(h, [[X(1.62), 1.62, -0.42], [X(1.1), 1.1, -0.45], [X(0.56), 0.56, -0.42], [X(0.56), 0.56, 0.95]]);
      handle(h, X(0.96) + s * 0.03, 1.02, -0.3, s);
      const p = [[X(1.16), 1.16, -0.4], [X(1.16), 1.16, 1.06], [X(1.58), 1.58, 0.69], [X(1.58), 1.58, -0.4]];
      pane(h, ...(s > 0 ? [p[1], p[0], p[3], p[2]] : p));
      mirror(h, s * 0.88, 1.24, 1.0, s, 0.15);
      // welded plates on the doors, with a slit to look through
      h.with({ kind: PAINT }, () => h.at(s * 0.945, 0.76, 0.24, 0, 0, s * 0.02).box(0, 0, 0, 0.03, 0.28, 1.5, RUSTY).at(s * 0.93, 1.27, -0.2, 0, 0, s * 0.2).box(0, 0, 0, 0.025, 0.24, 0.55, RUSTY).at(0, 0, 0));
      // our colour, where it always is
      h.with({ bevel: 0 }, () => h.box(s * 0.935, 1.0, 0.2, 0.05, 0.22, 1.5, FADED));
      sign(h, [s * 0.961, 1.0, 0.2], [0, 0, -s], [0, 1, 0], 1.5, 0.22);
      h.with({ show: 2 }, () => h.at(s * 0.88, 1.05, 0.98, -s * 2.1).box(0, 0, -0.65, 0.04, 0.95, 1.25, BLUE2).at(0, 0, 0).with({ kind: RUBBER, bevel: 0, hot: 1 }, () => h.box(s * 0.885, 1.05, 0.25, 0.04, 0.95, 1.3, '#040404')));
    }
    h.box(0, 1.06, -2.5, 1.62, 0.48, 0.07, SAND);
    const zs = (y) => 1.26 - ((y - 1.1) / 0.52) * 0.47;
    pane(h, [-0.77, 1.29, zs(1.29)], [0.77, 1.29, zs(1.29)], [0.7, 1.58, zs(1.58)], [-0.7, 1.58, zs(1.58)], { wiper: 1 });
    pane(h, [0.66, 1.2, -0.722], [-0.66, 1.2, -0.722], [-0.62, 1.54, -0.672], [0.62, 1.54, -0.672]);
    // grille, bumper of pipe with a net in front of the lamps
    h.with({ kind: RUBBER, bevel: 0 }, () => h.box(0, 0.86, 2.525, 0.86, 0.17, 0.02, '#0e0e0c'));
    if (!h.far) for (const y of [0.81, 0.86, 0.91]) h.with({ kind: METAL, bevel: 0 }, () => h.box(0, y, 2.54, 0.86, 0.018, 0.015, '#8a8a84'));
    h.with({ kind: PAINT }, () => h.box(0, 0.62, 2.55, 1.76, 0.17, 0.12, '#33383a').box(0, 0.62, -2.57, 1.7, 0.14, 0.1, '#33383a'));
    h.with({ kind: METAL, thin: 1 }, () => {
      const I = '#50443a';
      h.tube([[-0.8, 0.6, 2.63], [-0.78, 1.08, 2.62], [0.78, 1.08, 2.62], [0.8, 0.6, 2.63]], 0.026, I, 5);
      if (!h.far) for (let i = 0; i < 7; i++) h.tube([[(i - 3) * 0.24, 0.66, 2.63], [(i - 3) * 0.24, 1.07, 2.62]], 0.009, I, 3);
      // bars over the windscreen and a rack that carries the roof net
      for (let i = 0; i < (h.far ? 3 : 7); i++) h.tube([[-0.78 + i * (h.far ? 0.78 : 0.26), 1.27, 1.17], [(-0.78 + i * (h.far ? 0.78 : 0.26)) * 0.9, 1.62, 0.85]], 0.01, I, 3);
      if (open) return;
      for (const s of [-1, 1]) h.tube([[s * 0.84, 1.12, -0.86], [s * 0.84, 1.86, -0.86], [s * 0.84, 1.86, -2.42], [s * 0.84, 1.12, -2.42]], 0.024, I, 5);
      for (const z of [-0.86, -2.42]) h.tube([[-0.84, 1.86, z], [0.84, 1.86, z]], 0.022, I, 5);
      const n = h.far ? 4 : 12;
      for (let i = 1; i < n; i++) h.tube([[-0.84, 1.865, -0.86 - (i * 1.56) / n], [0.84, 1.865, -0.86 - (i * 1.56) / n]], 0.007, I, 3);
      if (!h.far) for (let i = 1; i < 8; i++) h.tube([[-0.84 + i * 0.21, 1.872, -0.86], [-0.84 + i * 0.21, 1.872, -2.42]], 0.007, I, 3);
    });
    // roof: plate with our colour, a lamp bar, an antenna
    h.with({ bevel: 0 }, () => h.box(0, 1.895, 0.0, 1.1, 0.035, 0.9, FADED));
    sign(h, [0, 1.914, 0], [1, 0, 0], [0, 0, -1], 1.1, 0.9);
    for (const s of [-1, 1]) for (const z of [-0.38, 0.36]) h.with({ kind: METAL }, () => h.tube([[s * 0.48, 1.66, z], [s * 0.48, 1.89, z]], 0.018, '#50443a', 4));
    whip(h, 0.72, 1.12, 1.0, 1.5);
    // sandbags along the bed, boxes, a can and a roll
    if (open) {
      // nothing on it but a floor, and steel welded on top of the sides and the tailgate, for the one who sits there
      h.with({ kind: WOOD }, () => [0, 1, 2, 3, 4].forEach((i) => h.box((i - 2) * 0.32, 1.06, -1.66, 0.31, 0.08, 1.72, i % 2 ? PLANK : '#6b5a3f')));
      for (const s of [-1, 1]) {
        h.box(s * 0.86, 1.345, -1.65, 0.05, 0.36, 1.78, BLUE2);
        for (const z of [-0.95, -1.7, -2.4]) h.box(s * 0.825, 1.33, z, 0.03, 0.39, 0.06, '#50443a');
      }
      h.box(0, 1.41, -2.5, 1.7, 0.23, 0.06, BLUE2);
    } else {
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) bag(h, s * 0.76, 1.26 + (i % 2) * 0.02, -1.05 - i * 0.52, Math.PI / 2, i % 2 ? '#8a7c5c' : '#7c7052', 0.56);
      crate(h, 0.24, 0.81, -1.2, 0.62, 0.6, 0.56, '#7b7258', 0.06);
      crate(h, -0.28, 0.81, -1.75, 0.6, 0.55, 0.62, '#6f6a55', -0.08);
      can(h, 0.4, 0.81, -1.95, 0.2, '#566069');
      roll(h, [-0.45, 1.25, -2.3], [0.5, 1.25, -2.3], 0.13, '#6b706c');
    }
    seam(h, [[-0.76, 1.17, 2.35], [-0.78, 1.25, 1.2]]);
    seam(h, [[0.76, 1.17, 2.35], [0.78, 1.25, 1.2]]);
    h.from(0, 1.2, 0.3, 1.5, 'hot').from(0, 1.0, 1.9, 0.9, 'hot').from(0, 0.9, -1.6, 1.1, 'hot').from(-0.4, 0.3, -2.5, 0.4);
  });
}
export function ownifv(h, t) {
  const c = BLUE,
    d = BLUE2,
    hw = (y) => (y > 1.42 ? 1.42 - (y - 1.42) * 0.42 : y < 1.0 ? 0.95 + (y - 0.6) * 1.1 : 1.42);
  h.with({ sag: 0.6 }, () => {
    // lower hull, then a wedge with leaning sides
    h.prism([[2.7, 0.66, 0.86], [3.35, 1.15, 0.86], [-3.4, 1.15, 0.86], [-3.4, 0.75, 0.86], [-3.1, 0.6, 0.86]], d, 0.03);
    h.with({ cell: 0.6 }, () => h.prism([[3.42, 1.18, 1.36], [3.36, 1.42, hw(1.42)], [1.7, 2.04, hw(2.04)], [-3.2, 2.04, hw(2.04)], [-3.42, 1.42, hw(1.42)], [-3.4, 1.18, 1.36]].map(([z, y]) => [z, y, y < 1.42 ? 1.42 : hw(y)]), c, 0.035));
    h.with({ kind: METAL }, () => [2.5, 1.15, -0.75, -2.1].forEach((z) => h.lathe(0, 0.58, z, 'x', [[0.07, -1.0], [0.07, -0.2], [0.17, -0.1], [0.17, 0.1], [0.07, 0.2], [0.07, 1.0]], '#2b2a26', 8)));
    for (const s of [-1, 1]) {
      for (const z of [2.5, 1.15, -0.75, -2.1]) {
        wheel(h, s * 1.2, 0.58, z, 0.58, 0.4, { steer: z > 1, sag: 0.6, col: '#626b70' });
        guard(h, s * 1.24, 0.6, z, 0.69, 0.4, -0.75, 0.75, d, 5);
      }
      // lockers between the wheels and behind them
      h.box(s * 1.25, 0.88, 0.2, 0.34, 0.5, 0.7, d).box(s * 1.25, 0.9, -3.03, 0.34, 0.46, 0.62, d);
      // the old panels stay where they are seen: on the side and on the roof
      h.at(s * (hw(1.7) + 0.03), 1.7, -0.4, 0, 0, s * 0.397).with({ bevel: 0 }, () => h.box(0, 0, 0, 0.03, 0.34, 2.44, d));
      sign(h, [s * 0.016, 0, 0], [0, 0, -s], [0, 1, 0], 2.4, 0.31);
      h.at(0, 0, 0);
      // slats of steel round it, on brackets
      h.with({ kind: METAL, thin: 1, bevel: 0 }, () => {
        const I = '#5d5148';
        for (let j = 0; j < (h.far ? 2 : 4); j++) h.box(s * 1.52, 1.0 + j * (h.far ? 0.36 : 0.13), -0.5, 0.012, 0.05, 5.3, I);
        for (let i = 0; i < 6; i++) h.box(s * 1.51, 1.2, 2.1 - i * 1.04, 0.03, 0.5, 0.04, I).box(s * 1.46, 1.38, 2.1 - i * 1.04, 0.12, 0.03, 0.04, I);
      });
      lamp(h, s * 1.0, 1.62, 2.92, 0.1, true);
      lamp(h, s * 1.12, 1.3, -3.42, 0.055, false, true);
      h.with({ kind: METAL }, () => h.box(s * 0.7, 0.95, 3.2, 0.08, 0.16, 0.2, '#4a4a46'));
      mirror(h, s * 1.12, 2.1, 1.95, s, 0.2);
      // welded spare plates on the bow and bags behind them
      h.at(s * 0.62, 1.66, 2.78, 0, Math.atan2(0.62, 1.66)).with({ kind: PAINT }, () => h.box(0, 0.04, 0, 0.95, 0.04, 0.8, RUSTY)).at(0, 0, 0);
      if (!h.far) for (const a of [-0.38, 0.38]) for (const b of [-0.32, 0.32]) h.at(s * 0.62 + a, 1.66, 2.78, 0, Math.atan2(0.62, 1.66)).with({ kind: METAL }, () => h.box(0, 0.07, b, 0.05, 0.03, 0.05, '#7a7468')).at(0, 0, 0);
    }
    // two windows for the driver and the man beside him, with lids up
    const sl = Math.atan2(0.62, 1.66);
    for (const x of [-0.55, 0.55]) {
      h.at(x, 1.93, 2.06, 0, sl).box(0, 0.05, 0, 0.6, 0.14, 0.42, d).with({ kind: GLASS, bevel: 0 }, () => h.quad([-0.24, 0.0, 0.213], [0.24, 0.0, 0.213], [0.24, 0.1, 0.213], [-0.24, 0.1, 0.213], '#15191b')).at(0, 0, 0);
    }
    h.with({ bevel: 0 }, () => h.box(0, 2.06, -2.2, 1.7, 0.05, 1.35, d));
    sign(h, [0, 2.087, -2.2], [1, 0, 0], [0, 0, -1], 1.7, 1.35);
    for (let i = 0; i < 4; i++) bag(h, (i - 1.5) * 0.56, 2.13, 1.35, 0.05, i % 2 ? '#8a7c5c' : '#7c7052', 0.55);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) bag(h, s * 1.02, 2.13, -0.35 - i * 0.55, Math.PI / 2, i ? '#8a7c5c' : '#7c7052', 0.52);
    // back: ramp, a wheel on it, cans
    h.box(0, 1.28, -3.45, 1.6, 1.0, 0.12, d, 0.94);
    const m = h.m.clone();
    h.set(new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(-0.3, 1.3, -3.56));
    wheel(h, 0.0001, 0, 0, 0.46, 0.24, { fixed: 1, sag: 0.6 });
    h.set(m);
    can(h, 0.48, 1.0, -3.6, Math.PI / 2, '#566069');
    roll(h, [-0.7, 2.18, -3.0], [0.75, 2.18, -3.0], 0.13, '#6b706c');
    whip(h, -1.0, 2.04, -1.3, 2.0);
    h.with({ kind: METAL }, () => h.tube([[1.15, 1.75, 1.75], [1.4, 1.72, 1.65], [1.4, 1.72, 0.95]], 0.05, '#4a3a2c', 7)).from(1.35, 1.7, 0.95, 0.5);
    h.from(0, 2.0, -2, 1.8, 'hot').from(0, 2.0, 0.5, 1.4, 'hot').from(0, 1.9, 2, 0.9, 'hot');
  });
  t.with({ sag: 0.6 }, () => {
    // an open gun position with welded shields, not a turret from a factory
    t.lathe(0, 0, 0, 'y', [[0.8, -0.02], [0.82, 0.06, 1], [0.78, 0.12, 1], [0.6, 0.42, 0.6], [0.55, 0.5, 0.6], [0, 0.53]], d, 18);
    t.with({ kind: PAINT }, () => t.box(0, 0.27, 0.72, 1.15, 0.42, 0.05, RUSTY, 0.86).at(0.62, 0.27, 0.42, 0.9).box(0, 0, 0, 0.7, 0.4, 0.04, RUSTY, 0.9).at(-0.62, 0.27, 0.42, -0.9).box(0, 0, 0, 0.7, 0.4, 0.04, RUSTY, 0.9).at(0, 0, 0));
    t.lathe(0, 0.3, 0, 'z', [[0.1, 0.7], [0.1, 0.95, 1], [0.055, 0.97], [0.05, 1.6], [0.042, 1.62], [0.042, 2.38], [0.065, 2.4, 1], [0.065, 2.62, 1], [0.03, 2.65, 1], [0, 2.6]], '#33383a', 10);
    t.box(-0.35, 0.62, 0.05, 0.3, 0.24, 0.4, '#2c3234').with({ kind: GLASS, bevel: 0 }, () => t.quad([-0.46, 0.55, 0.256], [-0.24, 0.55, 0.256], [-0.24, 0.69, 0.256], [-0.46, 0.69, 0.256], '#15191b'));
    hatch(t, 0.18, 0.5, -0.2, 0.25, c, 3);
    t.from(0, 0.5, 0, 1, 'hot');
  });
}

// ---- the material ----
// One for each vehicle, all with the same program: what turns, leans or burns is a number in it. So a wreck costs nothing new.
const HEAD = `attribute vec4 aC,aE,aF,aW; attribute vec2 aS; uniform vec4 uD,uL,uT,uV,uH[4]; uniform float uDead;
// uD: way driven on the right and on the left side, steering. uL: nose down, lean, sink. uT: where the turret sits, and which way it looks
// uL.w: 1 for one with a frame. uH: the holes in it, middle and size
// uV: which kit this one has (0 to 3), its row of numbers, how pale it is, and 1 when the turret is drawn together with the hull (far away)
vec3 vehN; float vehK; vec3 veh(){ vec3 p=position; vehK=1.; vehN=normal; float S=floor(aF.z*6.375+.5); bool jo=aW.w>5.5;
 if(jo&&uV.w<.5) return vec3(0.,.5,0.);
 if(S>2.5&&(S<3.5?mod(uV.x,2.)>.5:S<4.5?mod(uV.x,2.)<.5:S<5.5?uV.x<1.5:uL.w<.5)) return vec3(0.,.5,0.); vec3 W=aW.xyz;
 if(S>5.5){ for(int i=0;i<4;i++) { if(distance(W,uH[i].xyz)<uH[i].w) return vec3(0.,.5,0.);
   float e=uH[i].w>0.?1.-smoothstep(.75,1.35,distance(p,uH[i].xyz)/uH[i].w):0.; p-=normalize(p-vec3(0.,.5,0.))*e*.2; vehK=min(vehK,1.-.75*e); } // the ends round a hole are bent in and black
  float k=clamp(1.-distance(position.xz,vec2(mod(uV.x,2.)>.5?${NET.x}:-${NET.x},uV.x>1.5?${NET.z0}:${NET.z1}))/1.5,0.,1.); p.y-=.24*k*k*clamp((position.y-${NET.y0.toFixed(2)})/${(NET.y1 - NET.y0).toFixed(2)},0.,1.); W=vec3(0.); } // the frame, and the holes in it: here aW is the middle of the piece. One corner hangs, as in hitshape.js
 float side=aW.w>0.?uD.x:uD.y;
 if(uDead<.5){
  if(W.z>0.){ float st=step(10.,W.z), r=W.z-10.*st, a=side/r, c=cos(a), s=sin(a); vec2 q=p.yz-W.xy; p.yz=W.xy+vec2(q.x*c-q.y*s,q.x*s+q.y*c); vehN.yz=vec2(vehN.y*c-vehN.z*s,vehN.y*s+vehN.z*c);
   if(st>.5){ c=cos(uD.z); s=sin(uD.z); q=vec2(p.x-aW.w,p.z-aW.y); p.xz=vec2(aW.w,aW.y)+vec2(q.x*c+q.y*s,q.y*c-q.x*s); vehN.xz=vec2(vehN.x*c+vehN.z*s,vehN.z*c-vehN.x*s); } }
  else if(W.z<-5.) p.yz+=W.xy*mod(side,${PITCH});
  else if(W.z<0.){ float a=mod(side,${PITCH})/-W.z, c=cos(a), s=sin(a); vec2 q=p.yz-W.xy; p.yz=W.xy+vec2(q.x*c-q.y*s,q.x*s+q.y*c); vehN.yz=vec2(vehN.y*c-vehN.z*s,vehN.y*s+vehN.z*c); }
  if(aF.y>0.&&W.z==0.){ bool tu=aW.w>4.; vec3 w=tu?vec3(p.x*uT.w+p.z*uT.z,p.y+uT.x,p.z*uT.w-p.x*uT.z+uT.y):p; float e=w.y-.5;
   vec2 o=vec2(-e*uL.y,e*uL.x); p.y+=uL.z-w.z*uL.x+w.x*uL.y; p.xz+=tu?vec2(o.x*uT.w-o.y*uT.z,o.x*uT.z+o.y*uT.w):o; }
  if(S>1.5&&S<2.5) p=vec3(0.,.5,0.);
 } else {
  // burnt: down on the rims, plates bent, loose parts gone
  vec3 b=sin(p.zxy*2.3+vec3(1.,2.6,.4))*sin(p.yzx*3.7+.7); float up=smoothstep(.35,1.4,aF.x*4.);
  p+=b*vec3(.05,.045,.05)*up; p.y-=aF.y*.56*(.85+.13*sign(p.x+.01)*min(1.,abs(p.x))+.03*p.z)*step(.001,aF.y);
  if(S>.5&&(S<1.5||S>2.5)&&S<4.5) p=vec3(0.,.4,0.);
 }
 if(jo){ p=vec3(p.x*uT.w+p.z*uT.z,p.y+uT.x,p.z*uT.w-p.x*uT.z+uT.y); vehN=vec3(vehN.x*uT.w+vehN.z*uT.z,vehN.y,vehN.z*uT.w-vehN.x*uT.z); }
 return p; }
`;
const FRAG = `varying vec3 vP,vEye; varying vec4 vC,vE,vF; varying vec2 vS; uniform sampler2D uN,uSt; uniform vec4 uM,uV; uniform float uDead; uniform vec3 uMud; uniform float uPale,uSoak; uniform vec3 uRim; uniform vec2 uBack; float gl0,wet0;
// the inside of a cabin through its glass: the man at the wheel, the seats, and light from the other side
vec3 cab(vec3 p,vec3 d,vec3 sky){ vec3 c=vec3(.006,.007,.007)+sky*.01*smoothstep(.2,.03,abs(d.y+.06)); vec3 m=uM.xyz-p; float a=length(cross(d,m)); vec3 s=m-vec3(0.,.42,.02); s.y-=clamp(s.y,-.16,.16); float b=length(cross(d,s));
 vec3 n=vec3(-uM.x,uM.y-.1,uM.z-.05)-p; n.y-=clamp(n.y,-.3,.05); float e=length(cross(d,n));
 c=mix(c,vec3(.008),smoothstep(.27,.23,e)); if(uM.w>.5){ c=mix(c,vec3(.007,.008,.006),smoothstep(.27,.24,b)); c=mix(c,vec3(.014,.011,.009),smoothstep(.125,.105,a)); c=mix(c,vec3(.006,.007,.005),smoothstep(.135,.12,a)*smoothstep(.0,.05,(p+d*dot(m,d)).y-uM.y)); } return c; }
`;
const BODY = `vec3 col=vC.rgb*vC.rgb; float K=floor(vE.z*9.107+.5), h=vF.x*4., ao=vE.y, edge=vE.x;
 // one look-up for all sides: seen from a corner, and from the corner that no surface is edge on to
 float qs=vNl.x*(.6*vNl.y+.8*vNl.z)>.02?-1.:1.; vec2 q=vec2(vP.z+vP.x*.8*qs,vP.y+vP.x*.6*qs); vec4 n1=texture2D(uN,q*.17+.31), n2=texture2D(uN,q*.83); float big=n1.r, mid=n2.r, fine=n2.g;
 float cam=1.-step(.5,K), paint=1.-step(1.5,K), rub=step(1.5,K)*(1.-step(2.5,K)), gla=step(2.5,K)*(1.-step(3.5,K)), clo=step(3.5,K)*(1.-step(4.5,K)), woo=step(4.5,K)*(1.-step(5.5,K)), met=step(5.5,K)*(1.-step(6.5,K)), lam=step(6.5,K)*(1.-step(7.5,K)), pan=step(7.5,K);
 // our colour: brush marks, dirt and bare spots close up. From further away it is as bright as ever, it has to be known at a glance
 if(pan>.5){ float ne=smoothstep(34.,9.,length(vViewPosition)), bare=smoothstep(.56,.62,edge*.42+(fine-.5)*.8+(mid-.5)*.95+.12); col=mix(col,vec3(.115,.128,.13)*(.7+.6*mid),bare*ne*.92); col*=1.-ne*(.2+.22*smoothstep(.52,.4,big)+.12*smoothstep(.5,.62,fine)); }
 // sprayed on: two more tones in large patches with soft edges
 col=mix(col,col*vec3(.5,.56,.52),cam*.85*smoothstep(.535,.575,big)); col=mix(col,col*vec3(1.42,1.2,.92)+.012,cam*.7*smoothstep(.43,.395,big));
 col*=mix(1.,1.+uV.z*.2,cam+paint); col*=.86+.28*mid; col=mix(col,vec3(dot(col,vec3(.3,.6,.1)))*vec3(1.1,1.05,.95),.16*(1.-pan)*smoothstep(.45,.62,mid));
 col*=1.-clo*.13*smoothstep(.5,.4,fine)-woo*.2*smoothstep(.52,.4,fine);
 if(vS.x>0.&&gla<.5){ float t=textureGrad(uSt,vec2(vS.x,vS.y-step(.35,vS.y)*uV.y*.1625),dSx,dSy).r; col=mix(col,vec3(.52,.51,.45),smoothstep(.35,.6,t)*smoothstep(.3,.42,fine+.08)*.85); }
 // edges: paint gone, dark primer, then steel, with rust round it
 float wr=edge*.34+(fine-.5)*.95+(mid-.5)*.7, chip=smoothstep(.36,.46,wr), core=smoothstep(.5,.6,wr); float px=paint*(1.-step(.5,uDead));
 col=mix(col,mix(vec3(.05,.036,.025),vec3(.1,.055,.03),fine),chip*px*.7); col=mix(col,vec3(.2,.195,.18),core*px*.75); col*=1.+edge*.12*px;
 float rust=smoothstep(.57,.72,mid*.55+fine*.35+ (1.-ao)*.22)*(paint*.55+met*.8); col=mix(col,vec3(.15,.07,.033)*(.6+.9*fine),rust*.7);
 col=mix(col,vec3(.3,.29,.27),met*edge*.65*smoothstep(.35,.6,fine));
 // oil and soot of a running engine, dark and wet
 float oil=(1.-gla)*vE.w*smoothstep(.12,.5,vE.w*.8+mid*.5-.15); col=mix(col,vec3(.014,.012,.01),oil*.85);
 // from the ground: dust that lies on everything, thicker low down, and mud thrown up by the wheels
 float up=max(0.,vNl.y), low=smoothstep(1.75,.15,h-uV.z*.3+(big-.5)*1.7+(mid-.5)*.5), keep=1.-pan*.8*smoothstep(6.,30.,length(vViewPosition));
 col=mix(col,uMud*(1.7+.9*fine),keep*(1.-gla*.6)*clamp(low*.62+up*up*(.2+.34*smoothstep(.3,.6,mid))+.05,0.,.8)*(1.-.4*lam));
 float mud=smoothstep(.5,.6,smoothstep(1.35,.1,h)*.5+mid*.45+(fine-.5)*.5+(1.-ao)*.06-.08); col=mix(col,uMud*(.42+.6*fine),mud*.9*keep); 
 wet0=max(oil,core*paint*.6); gl0=(paint*.1+clo*0.+met*(.12+.35*edge)+rub*.03+gla+lam*.7)*(1.-mud)*(1.-low*.6)+oil*.35+core*paint*.3; gl0*=1.-.85*up*(1.-gla)*(1.-lam);
 if(uSoak>0.){ // out in the rain and through every puddle: a dark wet coat, mud up the sides that has started to run
  float run=texture2D(uN,vec2(q.x*.85,q.y*.1)).g, body=(1.-gla)*(1.-lam)*keep*(1.-.65*clamp((uPale-1.)*.25,0.,1.)); // less from far away: there it has to be found
  col*=1.-.26*body*uSoak;
  float sm=smoothstep(.4,.56,(1.-smoothstep(.25,1.95,h-uV.z*.3))*.55+(run-.5)*.7+(mid-.5)*.45+(big-.5)*.4+.03)*(1.-.75*up); col=mix(col,uMud*(.45+.75*fine),sm*body*uSoak*.88);
  gl0+=body*uSoak*(.22+.5*up)*(1.-.5*sm); }
 gEmb=0.; if(uDead>.5){ float old=step(1.5,uDead), hot=(1.-old)*(1.-clamp((uDead-1.)*2.5,0.,1.)); // burnt steel. Just now: soot, ash and bare metal, edges that still glow. Weeks ago:: rust orange and ash, black over the openings, some paint left low down
  float s1=smoothstep(.46,.62,big+(fine-.5)*.5+(mid-.5)*.3); vec3 b=mix(mix(vec3(.05,.049,.048),vec3(.05,.043,.038),old),mix(vec3(.085,.05,.032),vec3(.15,.062,.027),old)*(.55+.9*fine),mix(.35*s1*smoothstep(.48,.6,fine+(mid-.5)*.6),s1*.85+.08,old)); b=mix(b,vec3(.2,.185,.165)*(.6+.7*fine),smoothstep(.47,.66,mid+(fine-.5)*.5)*mix(.35+.65*up,.25+.75*up,old)*mix(.8,.6,old));
  b=mix(b,vec3(.17,.17,.168),(1.-old)*edge*.8*smoothstep(.4,.55,mid));
  float so=clamp(vF.w*1.7+(big-.5)*mix(1.6,.9,old)+(mid-.5)*.8-mix(-.02,.1,old),0.,1.); b=mix(b,vec3(.011,.0105,.01),so*.9); b=mix(b,vec3(.01),rub*.8+gla); b*=.7+.6*mid;
  float left=(1.-old)*(cam+paint)*smoothstep(.55,.62,mid+(fine-.5)*.5)*(1.-so);
  col=mix(col*.5,b,clamp(smoothstep(.25,.95,h+(big-.5)*1.6+(mid-.5)*.8)*(1.-.8*left)+vF.w+rub+gla+woo,0.,1.));
  gEmb=hot*hot*(woo*.3+edge*edge*(1.-rub))*smoothstep(.56,.7,mid*.62+fine*.4+vF.w*.12)*.4; if(woo>.5) col=vec3(.016,.014,.013)*(.6+1.6*fine); if(clo>.5) col*=.35; gl0=met*.05; wet0=0.; }
 col*=mix(1.,ao,.35); diffuseColor.rgb*=col; gAo=ao; gLam=lam*(1.-step(.5,uDead)); gGla=gla*(1.-step(.5,uDead));
 // dust on the panes: from the edges in, and not where the wipers go
 gDust=0.; if(gGla>.5){ float ed=.6; if(vS.x>0.){ vec2 e=min(vS,1.-vS); ed=1.-smoothstep(0.,.2,min(e.x*1.4,e.y)+(mid-.5)*.12); ed=max(ed,.55*smoothstep(.5,0.,vS.y));
   if(vE.w>.5){ vec2 a=vec2(vS.x-.14,vS.y*.62+.03), b2=vec2(vS.x-.6,a.y); ed=max(ed,.8*smoothstep(.35,.6,mid+.12)); ed*=smoothstep(.375,.4,min(length(a),length(b2))); } }
  gDust=clamp(ed*(.12+.5*fine),0.,.5); diffuseColor.rgb=vec3(.21,.18,.135); }`;
const pass = (s) => s.replace('#include <common>', '#include <common>\n' + HEAD);
export function vehicleMat() {
  const m = new T.MeshLambertMaterial(),
    u = (m.userData.u = {
      uD: { value: new T.Vector4() },
      uL: { value: new T.Vector4() },
      uT: { value: new T.Vector4(0, 0, 0, 1) },
      uM: { value: new T.Vector4(0, -9, 0, 0) },
      uV: { value: new T.Vector4() },
      uH: { value: [0, 1, 2, 3].map(() => new T.Vector4()) },
      uDead: { value: 0 },
      uPale: { value: 1 },
      uBack: { value: new T.Vector2(0, 0.035) }, // how dark against the sky, and how far under the horizon that begins
    });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uN: { value: sharedNoise() }, uSt: { value: stencils() }, uMud: MUD, uRim: RIM, uSoak: SOAK, uBack: u.uBack });
    s.vertexShader = pass(s.vertexShader)
      .replace('void main() {', 'varying vec3 vP,vEye,vNl; varying vec4 vC,vE,vF; varying vec2 vS;\nvoid main() { vec3 vq=veh(); vP=vec3(position.x,aF.x*4.,position.z); vC=vec4(aC.rgb*vehK,aC.a); vE=aE; vF=aF; vS=aS; vNl=normal; vEye=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz)-vq;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal=vehN;')
      .replace('#include <begin_vertex>', 'vec3 transformed=vq;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNl; float gAo,gLam,gGla,gDust,gEmb;\n' + FRAG)
      // where a thin tube twists, the ways its corners look can cancel out
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if(dot(vNormal,vNormal)<1e-10) normal=vec3(0.,0.,1.);')
      .replace('#include <color_fragment>', 'vec2 dSx=dFdx(vS), dSy=dFdy(vS);\n' + BODY)
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
 float bk=uBack.x>0.?uBack.x*smoothstep(-uBack.y,-uBack.y*.2,-(vec4(vViewPosition,0.)*viewMatrix).y/length(vViewPosition)):0.; // what stands against a bright sky is dark, and is found by that
 if(uPale>1.&&gLam<.5&&gGla<.5){ reflectedLight.indirectDiffuse*=mix(uPale,1.+(uPale-1.)*.4,smoothstep(.5,.9,vNl.y)); reflectedLight.directDiffuse*=1.+(uPale-1.)*.12; float rf=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); reflectedLight.indirectDiffuse+=uRim*min(1.,uPale*2.-2.)*(rf*rf*rf+.5*smoothstep(.3,.9,vNl.y)); }
 if(bk>0.){ reflectedLight.indirectDiffuse*=1.-bk; reflectedLight.directDiffuse*=1.-bk; }
 reflectedLight.indirectDiffuse*=gAo; reflectedLight.directDiffuse*=mix(1.,gAo,.25);
 { vec3 ve=normalize(vViewPosition), sun=vec3(0.); float sp=0.;
 #if NUM_DIR_LIGHTS > 0
  sun=directLight.color; vec3 hv=directLight.direction+ve; sp=max(0.,dot(normal,hv/max(1e-5,length(hv)))); // looking straight into the sun there is no way between
 #endif
  vec3 sky=ambientLightColor;
 #if NUM_HEMI_LIGHTS > 0
  sky+=hemisphereLights[0].skyColor;
 #endif
  sky*=.5;
  float fr=pow(max(0.,1.-max(0.,dot(ve,normal))),4.6);
  totalEmissiveRadiance+=gl0*(1.-gGla)*(sun*(pow(sp,22.)*.2+pow(sp,90.)*wet0)+sky*fr*.4*gAo);
  if(gGla>.5){ vec3 r=(vec4(reflect(-ve,normal),0.)*viewMatrix).xyz; float hz=smoothstep(-.05,.07,r.y+(texture2D(uN,vec2(atan(r.x,r.z)*.35,.3)).r-.5)*.16);
   vec3 rf=mix(sky*vec3(.1,.11,.07),sky*mix(1.1,.45,clamp(r.y*1.6,0.,1.))*(.72+.7*smoothstep(.45,.62,texture2D(uN,r.xz/(abs(r.y)+.3)*.09).r)),hz);
   vec3 inn=uM.y>-1.?cab(vP,normalize(-vEye),sky):vec3(.012);
   reflectedLight.directDiffuse*=gDust; reflectedLight.indirectDiffuse*=gDust;
   totalEmissiveRadiance+=(1.-gDust)*(mix(inn*(.4+length(sky)*.5),rf,.02+.9*fr)+sun*pow(sp,1800.)*4.); }
  totalEmissiveRadiance+=vec3(1.3,.26,.03)*gEmb;
  if(gLam>.5){ float ry=(vec4(reflect(-ve,normal),0.)*viewMatrix).y; totalEmissiveRadiance+=diffuseColor.rgb*sky*.12+sky*(.004+.045*smoothstep(-.05,.3,ry)+.07*fr)+sun*pow(sp,500.)*.8; } }`,
      );
    clouds(s);
  };
  m.customProgramCacheKey = () => 'vehicle';
  return m;
}
// The same shape in the shadow map: it reads the same numbers, so what is not there throws no shadow either. One material for all of them,
// told whose numbers to use just before each is drawn: a new one for a vehicle that drives in later would be a new shader in the middle of a flight.
// A little further back too: the shape that throws the shadow is simpler than the one it falls on
const SHADE = ['uD', 'uL', 'uT', 'uV', 'uH', 'uDead'];
let dark = null;
function whose(r, o, cam, sun, g, d) {
  const u = o.material.userData.u;
  if (!u || !d.uniforms) return;
  for (const k of SHADE) d.uniforms[k].value = u[k].value;
  d.uniformsNeedUpdate = true;
}
export function shaded(o) {
  if (!dark) {
    const L = T.ShaderLib.depth,
      un = T.UniformsUtils.clone(L.uniforms);
    for (const k of SHADE) un[k] = { value: k === 'uDead' ? 0 : k === 'uH' ? [0, 1, 2, 3].map(() => new T.Vector4()) : new T.Vector4() };
    dark = new T.ShaderMaterial({ uniforms: un, vertexShader: pass(L.vertexShader).replace('#include <begin_vertex>', 'vec3 transformed=veh();'), fragmentShader: L.fragmentShader, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 6 });
    dark.depthPacking = T.BasicDepthPacking;
    dark.customProgramCacheKey = () => 'vehicleShadow';
  }
  o.castShadow = true;
  o.customDepthMaterial = dark;
  o.onBeforeShadow = whose;
}
// how much of the light from the sky the paint gives back, from 30 metres away: close up it is as it is. More than 1 where the land is so dark that they would be lost in it (story/wetday.js)
export const PALE = { value: 1 };
// light along their edges and on what faces up, there: from flares behind them (story/wetfront.js)
export const RIM = { value: new T.Vector3() };
// 0 to 1: how much of the pale light and of the edge goes away when their headlights point at you, so that the hull is a dark shape behind them
export const DAZE = { value: 0 };
// 1: wet through and muddy, the same place
export const SOAK = { value: 0 };
export const MUD = { value: new T.Vector3(0.1, 0.075, 0.05) };

// ---- for the campaign: call these from make(h, t) of a type in src/story ----
// The town bus, 10.4 m long, same outside as before. o.boarded: windows with planks, [side, number], o.mark: the red blanket and the figure on
// the roof, o.L, o.front and o.base: half the length, front bumper to axle, and between the axles
export function coach(h, o = {}) {
  const CREAM = '#a89d82',
    BLUE = '#2b4556',
    ROOF = '#b9ae90',
    RAIL = '#3c3d3a',
    L = o.L || 5.2,
    SIDE = [[1.18, 0.42], [1.25, 0.62], [1.25, 1.32], [1.23, 1.4], [1.16, 2.42], [1.08, 2.72], [0.82, 2.93], [0, 3.02]],
    cut = [-L, -L + 0.05, -L + 0.16, -3.9, -2.2, 0, 2.2, 3.9, L - 0.35, L - 0.1, L - 0.05],
    k = [0.88, 0.95, 1, 1, 1, 1, 1, 1, 0.985, 0.94, 0.88],
    n = cut.length - 1,
    P = (i, j, s) => [s * SIDE[j][0] * k[i], SIDE[j][1] * (i && i < n ? 1 : 0.985) + 0.005, cut[i] - (i > n - 2 ? 0.16 * clamp((SIDE[j][1] - 1.3) / 1.6, 0, 1) : 0)],
    X = (y, e = 0) => (y < 1.4 ? 1.25 : 1.238 - ((y - 1.4) / 1.02) * 0.07) + e,
    axles = [L - (o.front || 2.5), L - (o.front || 2.5) - (o.base || 5.7)];
  h.with({ sag: 0.42 }, () => {
    h.with({ cell: 1.1 }, () => {
      for (const s of [1, -1])
        for (const [a, b, c] of [[0, 2, BLUE], [2, 3, CREAM], [3, 5, CREAM], [5, 7, ROOF]]) {
          const G = cut.map((_, i) => Array.from({ length: b - a + 1 }, (_, j) => P(i, a + j, s)));
          h.sheet(G, (p) => [p[0], a > 4 ? 2 : 0, 0], c);
        }
      for (const [i, f] of [[n, 1], [0, -1]]) for (let j = 0; j < SIDE.length - 1; j++) h.quad(P(i, j, -f), P(i, j, f), P(i, j + 1, f), P(i, j + 1, -f), j < 2 ? BLUE : CREAM);
    });
    h.box(0, 0.43, 0, 2.3, 0.06, 10, '#1a1a1a');
    // a rubber line and a gutter along the side, lids over the hold
    for (const s of [-1, 1]) {
      h.with({ kind: RUBBER, bevel: 0 }, () => h.box(s * 1.256, 1.35, -0.15, 0.02, 0.05, 9.6, '#1d1d1c'));
      h.with({ kind: METAL }, () => h.tube([[s * 1.09, 2.73, -4.9], [s * 1.09, 2.73, 4.7]], 0.02, '#8f8973', 4));
      for (const [a, b] of [[-1.7, -0.5], [-0.4, 0.8]]) {
        seam(h, [[s * 1.255, 0.66, a], [s * 1.255, 1.2, a], [s * 1.255, 1.2, b], [s * 1.255, 0.66, b], [s * 1.255, 0.66, a]]);
        handle(h, s * 1.25, 1.1, (a + b) / 2, s);
      }
    }
    // windows
    const boarded = o.boarded || [[1, 1], [1, 4], [-1, 2]];
    for (const s of [1, -1])
      [-4.35, -3.1, -1.85, -0.6, 0.65, 1.9, 3.1].forEach((z, i) => {
        if (s < 0 && i === 6) return; // the door
        const p = (y, zz, e = 0) => [s * X(y, e), y, zz],
          a = z - 0.53 * s,
          b = z + 0.53 * s;
        pane(h, p(1.46, b, 0.005), p(1.46, a, 0.005), p(2.36, a, 0.005), p(2.36, b, 0.005));
        if (boarded.some((q) => q[0] === s && q[1] === i)) for (let j = 0; j < 4; j++) h.with({ kind: WOOD }, () => h.at(s * (X(1.56 + j * 0.235) + 0.025), 1.56 + j * 0.235, z, 0, (h.R() - 0.5) * 0.06, s * 0.07).box(0, 0, 0, 0.03, 0.21, 1.16 + h.R() * 0.12, '#6d5a40').at(0, 0, 0));
        else h.with({ kind: METAL, bevel: 0 }, () => h.box(s * X(2.1, 0.015), 2.1, z, 0.02, 0.025, 1.04, '#6a6c69'));
        if (!h.far && (i === 3 || i === 5)) for (const [y0, y1, d] of [[1.5, 2.3, 0.42], [2.3, 1.5, 0.42], [1.7, 2.32, 0.2]]) h.with({ kind: PAINT, thin: 1 }, () => h.quad(p(y0, z - d, 0.02), p(y0 + 0.05, z - d, 0.02), p(y1 + 0.05, z + d, 0.02), p(y1, z + d, 0.02), '#a59c84')); // tape over the cracks
      });
    // two folding doors on the right hand side
    for (const z of [2.86, 3.42]) {
      h.box(-1.24, 1.42, z, 0.04, 1.9, 0.52, '#23485f');
      pane(h, [-1.265, 0.85, z - 0.19], [-1.265, 0.85, z + 0.19], [-1.215, 2.28, z + 0.19], [-1.215, 2.28, z - 0.19]);
    }
    h.with({ kind: RUBBER }, () => h.box(-1.262, 1.42, 3.14, 0.02, 1.9, 0.03, '#141413'));
    // front: a window in two, the sign, grille, lamps, bumper, mirrors
    const F = L - 0.05,
      zf = (y) => F - 0.16 * clamp((y - 1.3) / 1.6, 0, 1) + 0.012;
    for (const s of [-1, 1]) {
      const a = s < 0 ? -1.0 : 0.03,
        b = s < 0 ? -0.03 : 1.0;
      pane(h, [a, 1.5, zf(1.5)], [b, 1.5, zf(1.5)], [b * 0.95, 2.36, zf(2.36)], [a * 0.95, 2.36, zf(2.36)], { wiper: 1 });
      lamp(h, s * 0.88, 0.98, F + 0.01, 0.13);
      h.with({ kind: LAMP, bevel: 0 }, () => h.box(s * 1.03, 1.2, F - 0.02, 0.12, 0.07, 0.05, '#b06a1e').box(s * 0.93, 0.98, -L - 0.03, 0.2, 0.34, 0.07, '#b3190f').box(s * 0.93, 1.23, -L - 0.03, 0.2, 0.13, 0.07, '#b8691a').box(s * 0.84, 2.5, -L - 0.02, 0.14, 0.08, 0.05, '#a3190f'));
      h.with({ kind: METAL }, () => h.tube([[s * 1.12, 2.4, F - 0.2], [s * 1.36, 2.36, F + 0.0], [s * 1.38, 1.9, F + 0.02]], 0.014, '#1c1d1d', 4)).with({ kind: PAINT }, () => h.box(s * 1.38, 2.05, F - 0.02, 0.17, 0.36, 0.06, '#1c1d1d'));
    }
    h.box(0, 2.6, F - 0.18, 1.3, 0.24, 0.08, '#101010').with({ kind: LAMP, bevel: 0 }, () => h.box(0, 2.6, F - 0.135, 1.16, 0.17, 0.01, '#c9b98a')).with({ kind: PAINT, bevel: 0 }, () => h.box(-0.24, 2.6, F - 0.127, 0.46, 0.08, 0.01, '#1c1c1c').box(0.32, 2.6, F - 0.127, 0.12, 0.1, 0.01, '#1c1c1c'));
    h.with({ kind: RUBBER, bevel: 0 }, () => h.box(0, 0.98, F + 0.005, 1.2, 0.28, 0.02, '#0e0e0c'));
    if (!h.far) for (let i = 0; i < 5; i++) h.with({ kind: METAL, bevel: 0 }, () => h.box(0, 0.87 + i * 0.055, F + 0.02, 1.2, 0.018, 0.02, '#8b8c86'));
    h.with({ kind: METAL }, () => h.box(0, 0.55, F + 0.06, 2.34, 0.22, 0.12, '#8f8d84', 1, 1).box(0, 0.55, -L - 0.06, 2.34, 0.22, 0.12, '#8f8d84'));
    // back: a window held together with tape, his number, red lamps, the lid of the engine with a dent, exhaust. This is the side he is mostly seen from
    pane(h, [0.8, 1.6, -L - 0.012], [-0.8, 1.6, -L - 0.012], [-0.8, 2.26, -L - 0.012], [0.8, 2.26, -L - 0.012]);
    h.with({ kind: PAINT, thin: 1, bevel: 0 }, () => {
      for (const [x0, y0, x1, y1, w] of [[0.72, 1.64, -0.1, 2.24, 0.05], [0.78, 2.12, 0.02, 1.62, 0.05], [0.3, 1.62, 0.42, 2.24, 0.045], [-0.38, 2.24, -0.78, 1.78, 0.045]]) {
        const d = unit([y0 - y1, x1 - x0, 0]),
          q = (x, y, k) => [x + d[0] * w * k, y + d[1] * w * k, -L - 0.03];
        h.face([q(x0, y0, 0.5), q(x1, y1, 0.5), q(x1, y1, -0.5), q(x0, y0, -0.5)].map((p) => h.pt(p)), unit(sub(h.pt([0, 0, -1]), h.pt([0, 0, 0]))), '#b3aa92');
      }
      h.box(0, 2.49, -L - 0.02, 0.62, 0.3, 0.05, '#101112').box(0, 2.585, -L - 0.05, 0.19, 0.045, 0.02, '#e6e1d2');
      for (let i = 0; i < 4; i++) h.box(-0.065 + i * 0.03, 2.54 - i * 0.045, -L - 0.05, 0.055, 0.048, 0.02, '#e6e1d2');
    });
    h.box(0, 1.02, -L - 0.01, 1.52, 0.64, 0.03, '#1a2f3d');
    {
      const dent = (x, y) => 0.075 * Math.exp(-(((x + 0.38) / 0.24) ** 2) - ((y - 0.92) / 0.19) ** 2),
        nx = h.far ? 4 : 12,
        ny = h.far ? 2 : 8;
      h.sheet(Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: ny + 1 }, (_, j) => {
        const x = -0.73 + (1.46 * i) / nx,
          y = 0.73 + (0.58 * j) / ny;
        return [x, y, -L - 0.1 + dent(x, y)];
      })), () => [0, 0, -1], '#2f566e');
    }
    if (!h.far) for (let i = 0; i < 5; i++) h.with({ kind: RUBBER, bevel: 0 }, () => h.box(0.32, 0.82 + i * 0.085, -L - 0.105, 0.62, 0.035, 0.02, '#101418'));
    h.with({ kind: PAINT, bevel: 0 }, () => h.box(-0.3, 1.45, -L - 0.02, 0.5, 0.14, 0.03, '#1b1f22')).text('42-97', [-0.3, 1.45, -L - 0.036], [-1, 0, 0], [0, 1, 0], 0.085);
    h.with({ kind: METAL }, () => h.tube([[0.75, 0.42, -4.3], [0.75, 0.38, -5.32]], 0.05, '#3a2d22', 7)).from(0.75, 0.5, -5.3, 0.8);
    // roof: hatch, rack, stretchers and bags
    h.box(0, 3.06, 2.6, 0.9, 0.08, 0.9, '#8f8973');
    h.with({ kind: METAL, thin: 1 }, () => {
      for (const x of [-0.75, 0.75]) h.tube([[x, 3.21, -3.5], [x, 3.21, 0.7]], 0.022, RAIL, 5);
      for (const z of [-3.4, -2.04, -0.68, 0.6]) h.tube([[-0.75, 2.96, z], [-0.75, 3.21, z]], 0.02, RAIL, 4).tube([[0.75, 2.96, z], [0.75, 3.21, z]], 0.02, RAIL, 4).tube([[-0.75, 3.05, z], [0.75, 3.05, z]], 0.02, RAIL, 4);
    });
    [['#5a5a3e', -2.7, 0.9], ['#6d4a34', -1.7, 0.7], ['#4a5560', -0.8, 0.8], ['#7a6c4a', 0.1, 0.7]].forEach(([c, z, w], i) => h.with({ kind: CLOTH, bevel: 0.07 }, () => h.box((i % 2 ? -1 : 1) * 0.15, 3.24, z, 1.1, 0.34, w, c, 0.86, 0.86)));
    if (o.mark !== false) {
      // what you know him by from the air: a red blanket, his number in white
      h.with({ kind: CLOTH }, () => {
        const G = [];
        for (let i = 0; i <= 10; i++) G.push([-1, -0.98, -0.5, 0, 0.5, 0.98, 1].map((x, j) => [x * 0.98, j % 6 ? 3.455 + (j % 5 === 1 ? -0.02 : 0) + (h.R() - 0.5) * 0.02 : 3.15 + (h.R() - 0.5) * 0.1, -3.25 + i * 0.35]));
        G.unshift(G[0].map((p, j) => [p[0], 3.2 + (j % 2) * 0.05, -3.3])); // it hangs down behind, where he is mostly seen from
        h.sheet(G, (p) => [p[0] * 0.4, 1, p[2] < -3.28 ? -2 : 0], '#c0281c');
      });
      h.with({ kind: PANEL, bevel: 0 }, () => {
        h.box(0, 3.482, -0.35, 1.2, 0.02, 0.3, '#f2eee2');
        for (let i = 0; i < 9; i++) h.box(-0.42 + i * 0.085, 3.482, -0.6 - i * 0.22, 0.34, 0.02, 0.26, '#f2eee2');
      });
    }
    for (const z of [L - 0.6, -L + 0.4]) for (const x of [-0.8, 0.8]) h.with({ kind: LAMP }, () => h.box(x, 3.0, z, 0.2, 0.1, 0.14, '#c98a1e'));
    // wheels in dark arches with a lip
    for (const z of axles)
      for (const s of [-1, 1]) {
        h.with({ kind: RUBBER }, () => h.lathe(s * 1.215, 0.55, z, 'x', s > 0 ? [[0.6, 0], [0.6, 0.04], [0, 0.041]] : [[0, -0.041], [0.6, -0.04], [0.6, 0]], '#0b0b0b', 20));
        guard(h, s * 1.245, 0.52, z, 0.6, 0.05, -1.7, 1.7, '#22394a', 12);
        wheel(h, s * 1.14, 0.48, z, 0.48, 0.3, { steer: z > 0, sag: 0.42, col: '#7b7a72' });
      }
    h.from(0, 1.9, 0, 3.2, 'hot').from(0, 1.2, -5.2, 1.0, 'hot');
  });
}
// The open lorry with benches for men, floor at 1.24 m
export function lorry(h) {
  h.with({ sag: 0.56 }, () => {
    chassis(h, GREEN2, { plate: '27-63' });
    cabin(h, GREEN, { num: '58-14', low: 1 });
    bed(h, -3.68, 1.05, 1.24, 0.42, 1.22, GREEN2);
    for (const s of [-1, 1]) {
      h.with({ kind: WOOD }, () => h.box(s * 0.95, 1.52, -1.35, 0.4, 0.05, 4.4, PLANK).box(s * 1.22, 1.88, -1.35, 0.03, 0.09, 4.7, PLANK));
      for (const z of [0.8, -0.7, -2.2, -3.6]) h.with({ kind: METAL }, () => h.box(s * 1.22, 1.76, z, 0.05, 0.3, 0.05, '#383a2e').box(s * 0.95, 1.38, z * 0.95, 0.04, 0.24, 0.04, '#383a2e'));
    }
    h.from(0, 1.6, -1.2, 2.4, 'hot');
  });
}
// The enduro: hull is what stays with the frame, t what turns round the steering head at 0, 1.1, 0.4
export function moto(h, t) {
  const c = '#4f5638',
    m = '#6c6b64',
    dark = '#2a2623',
    W = (k, y, z, w, r, steer) => {
      // tyre with blocks, a thin rim, spokes to see through
      k.with({ wheel: steer ? null : [y, z, r, 0], bevel: 0 }, () => {
        const a = w / 2;
        k.with({ kind: RUBBER }, () => k.lathe(0, y, z, 'x', [[r - 0.075, -a * 0.8], [r - 0.03, -a], [r - 0.008, -a * 0.6], [r, 0], [r - 0.008, a * 0.6], [r - 0.03, a], [r - 0.075, a * 0.8]], '#191817', 24));
        if (!k.far) for (let i = 0; i < 26; i++) k.with({ kind: RUBBER }, () => k.at(0, y + Math.cos(i * 0.2417) * r, z + Math.sin(i * 0.2417) * r, 0, i * 0.2417).box(i % 2 ? a * 0.5 : -a * 0.5, 0, 0, a * 0.8, 0.02, 0.035, '#191817').at(0, 0, 0));
        k.with({ kind: METAL }, () => {
          k.lathe(0, y, z, 'x', [[r - 0.095, -a * 0.5], [r - 0.07, -a * 0.8, 1], [r - 0.07, a * 0.8, 1], [r - 0.095, a * 0.5], [r - 0.095, -a * 0.5]], '#8d8b83', 24);
          k.lathe(0, y, z, 'x', [[0, -0.07], [0.05, -0.06], [0.03, 0], [0.05, 0.06], [0, 0.07]], m, 10).lathe(0, y, z, 'x', [[0.05, a * 0.9], [0.11, a * 0.9], [0.11, a * 0.9 + 0.006], [0.05, a * 0.9 + 0.006]], '#8d8b83', 16);
          for (let i = 0; i < (k.far ? 6 : 16); i++) {
            const q = (i / (k.far ? 6 : 16)) * 6.2832;
            k.with({ thin: 1 }, () => k.tube([[i % 2 ? 0.05 : -0.05, y + Math.cos(q + 0.3) * 0.045, z + Math.sin(q + 0.3) * 0.045], [0, y + Math.cos(q) * (r - 0.09), z + Math.sin(q) * (r - 0.09)]], 0.0035, '#a5a398', 3));
          }
        });
      });
    };
  h.with({ sag: 0.1 }, () => {
    W(h, 0.34, -0.68, 0.12, 0.34);
    h.with({ kind: METAL }, () => {
      // tube frame, engine with fins, chain, exhaust
      for (const s of [-1, 1]) h.tube([[0, 1.02, 0.36], [s * 0.1, 0.72, 0.3], [s * 0.12, 0.28, 0.22], [s * 0.12, 0.28, -0.2], [s * 0.1, 0.5, -0.3], [s * 0.09, 0.82, -0.55]], 0.016, '#2c2d27', 5).tube([[s * 0.09, 0.4, -0.16], [s * 0.085, 0.345, -0.68]], 0.022, '#4b4a44', 5).tube([[s * 0.1, 0.48, -0.5], [s * 0.1, 0.8, -0.36]], 0.022, '#7d7b74', 6);
      h.box(0, 0.4, 0.02, 0.22, 0.24, 0.36, m).lathe(0.13, 0.4, -0.04, 'x', [[0.1, -0.03], [0.1, 0.02, 1], [0.07, 0.03], [0, 0.03]], '#77756c', 14).lathe(-0.13, 0.4, -0.04, 'x', [[0, -0.03], [0.07, -0.03], [0.1, -0.02, 1], [0.1, 0.03]], '#77756c', 14);
      for (let i = 0; i < (h.far ? 2 : 6); i++) h.box(0, 0.54 + i * (h.far ? 0.12 : 0.035), 0.1 + i * 0.006, 0.17, h.far ? 0.1 : 0.014, 0.19, '#57564f');
      h.box(0, 0.63, 0.1, 0.12, 0.22, 0.14, '#3f3e39').box(0, 0.25, 0.03, 0.28, 0.03, 0.42, dark);
      h.with({ thin: 1 }, () => h.tube([[0.08, 0.46, -0.05], [0.08, 0.41, -0.68], [0.08, 0.27, -0.68], [0.08, 0.34, -0.05]], 0.008, '#2a2926', 3));
      h.tube([[-0.04, 0.6, 0.2], [-0.1, 0.5, 0.34], [-0.15, 0.32, 0.2], [-0.16, 0.42, -0.12], [-0.15, 0.55, -0.34]], 0.024, '#5a4a3a', 7).at(-0.15, 0.62, -0.52, 0, 0.2).lathe(0, 0, 0, 'z', [[0, -0.28], [0.03, -0.27], [0.05, -0.22, 1], [0.055, 0.12, 1], [0.03, 0.2]], '#55524b', 10).at(0, 0, 0);
      for (const s of [-1, 1]) h.box(s * 0.19, 0.31, 0.0, 0.12, 0.02, 0.05, dark);
    });
    h.from(-0.15, 0.66, -0.82, 0.25);
    h.prism([[0.42, 0.9, 0.09], [0.4, 0.99, 0.09], [0.18, 1.01, 0.12], [-0.05, 0.9, 0.09], [-0.02, 0.78, 0.1], [0.28, 0.76, 0.12]], c, 0.03);
    h.with({ kind: METAL }, () => h.lathe(0, 1.0, 0.22, 'y', [[0.035, 0], [0.035, 0.025, 1], [0, 0.03]], '#77756c', 10));
    h.with({ kind: CLOTH }, () => h.prism([[0.05, 0.88, 0.07], [0.02, 0.93, 0.08], [-0.25, 0.925, 0.12], [-0.6, 0.945, 0.11], [-0.62, 0.89, 0.1], [-0.2, 0.84, 0.1]], dark, 0.025));
    for (const s of [-1, 1]) h.at(s * 0.125, 0.72, -0.24, 0, 0.1).box(0, 0, 0, 0.02, 0.17, 0.28, c).at(0, 0, 0);
    h.prism([[-0.5, 0.88, 0.09], [-0.52, 0.91, 0.09], [-0.92, 1.0, 0.07], [-0.92, 0.975, 0.07]], c, 0.01);
    h.with({ kind: LAMP }, () => h.box(0, 0.93, -0.93, 0.1, 0.05, 0.03, '#7a2018'));
    h.with({ kind: CLOTH }, () => h.box(0.17, 0.72, -0.5, 0.1, 0.3, 0.38, '#6d5a3a', 0.9).box(0.225, 0.78, -0.5, 0.012, 0.16, 0.36, '#594a30'));
    roll(h, [-0.21, 1.02, -0.68], [0.21, 1.02, -0.68], 0.085, '#6b6a4b');
  });
  t.with({ sag: 0.1 }, () => {
    W(t, 0.34 - 1.1, 0.32, 0.085, 0.34, true);
    const f = (y) => 0.155 - Math.tan(0.42) * (y + 0.38);
    t.with({ kind: METAL }, () => {
      for (const s of [-1, 1]) t.tube([[s * 0.09, 0.04, f(0.04)], [s * 0.09, -0.4, f(-0.4)]], 0.02, '#a3a197', 7).tube([[s * 0.09, -0.36, f(-0.36)], [s * 0.09, -0.79, f(-0.79)]], 0.03, '#6f6d66', 7);
      for (const y of [-0.02, -0.2]) t.box(0, y, f(y), 0.24, 0.03, 0.07, '#4b4a44');
      t.tube([[-0.37, 0.03, -0.09], [-0.2, 0.0, -0.02], [-0.08, 0.02, 0.0], [0.08, 0.02, 0.0], [0.2, 0.0, -0.02], [0.37, 0.03, -0.09]], 0.012, '#2b2b27', 6);
      if (!t.far) for (const s of [-1, 1]) t.with({ thin: 1 }, () => t.tube([[s * 0.22, 0.01, 0.0], [s * 0.36, 0.03, -0.03]], 0.006, '#8d8b83', 3).tube([[s * 0.2, 0, 0.01], [s * 0.12, -0.08, 0.16], [s * 0.05, -0.3, 0.17]], 0.005, '#1a1a18', 3));
    });
    t.with({ kind: RUBBER }, () => {
      for (const s of [-1, 1]) t.tube([[s * 0.27, 0.012, -0.05], [s * 0.38, 0.032, -0.095]], 0.019, '#191817', 7);
    });
    t.prism([[0.62, -0.42, 0.05], [0.4, -0.33, 0.065], [0.05, -0.36, 0.06], [0.05, -0.38, 0.06], [0.4, -0.355, 0.065], [0.62, -0.445, 0.05]], c, 0.006);
    t.at(0, -0.12, 0.13, 0, -0.3).box(0, 0, 0, 0.2, 0.24, 0.05, c, 0.8).at(0, 0, 0);
    lamp(t, 0, -0.12, 0.17, 0.07);
  });
}

// ---- shapes, near and far ----
// where the driver's head is in each type that has windows
export const MAN = { truck: LORRY.man, flatbed: [0.52, 1.82, 2.05], jammer: [0.52, 2.02, 3.75], uaz: [0.38, 1.36, 0.02], pickup: [0.4, 1.36, 0.12], lorry: [0.52, 1.82, 2.05], bus: [0.62, 1.75, 4.2] };
const FOE = { tank: 1, ifv: 1, truck: 1, uaz: 1, gun: 1, jammer: 1, flatbed: 1, lorry: 1, 'truck+': 1 };
// where the headlamps are, from the middle: out, up, and just in front of the glass. The same numbers as in the shapes above
export const LAMPS = { uaz: [0.71, 1.03, 1.97], truck: [0.97, 1.09, 3.78], ifv: [1.12, 1.07, 3.27] };
export const OPEN = { pickup: (h) => pickup(h, null, true), truck: guntruck };
// for the list of types: takes this builder, and also a plain Geo, which then only gets the coloured triangles
export const model = (f) => (h, t) => {
  if (h instanceof Kit) return f(h, t);
  const a = new Kit(),
    b = new Kit();
  f(a, b);
  for (const [k, g] of [[a, h], [b, t]]) if (g) for (const n of ['p', 'n', 'c']) for (const v of k[n]) g[n].push(v);
};
const MADE = {};
export function shapes(type, D) {
  const g = shaping(type, D);
  for (let s; ; ) if ((s = g.next()).done) return s.value;
}
// the same in small steps
export function* shaping(type, D) {
  if (MADE[type]) return MADE[type];
  stencils();
  const make = function* (far) {
    const h = new Kit(far, !!FOE[type]).at(0, 0, 0),
      t = new Kit(far, !!FOE[type], [0, D.ty || 0, D.tz || 0]).at(0, 0, 0);
    if (type === 'railcar' || type === 'railgun') h.q = t.q = { bevel: 0 }; // The Train is where most is drawn at once: no rounded edges there
    D.make(h, t);
    yield;
    const k = t.p.length ? [h, t] : [h];
    yield* shading(k);
    const g = { h: h.build(), t: t.p.length ? t.build() : null };
    yield;
    if (far && g.t) {
      // one call for the whole vehicle: the turret once more, in the same shape, turned by the shader
      for (let i = 0; i < t.p.length / 3; i++) t.w[i * 4 + 3] = 6;
      for (const n of ['p', 'n', 'c', 'e', 'f', 'w', 's']) for (const v of t[n]) h[n].push(v);
      g.h = h.build();
      const b = g.h.boundingSphere;
      b.center.set(0, 1, 0);
      b.radius = 0;
      for (let i = 0; i < h.p.length; i += 3) b.radius = Math.max(b.radius, Math.hypot(h.p[i], h.p[i + 1] - 1 + (h.w[(i / 3) * 4 + 3] === 6 ? D.ty : 0), h.p[i + 2]) + Math.abs(D.tz || 0));
    }
    return g;
  };
  const g = { near: yield* make(false), far: yield* make(true) };
  if (type !== 'crates') MADE[type] = g; // the dump is another one in each game (units.js)
  return g;
}

// ---- burnt out in the streets ----
// The cars and the bus that stand in the ruined towns belong to the houses there and are drawn with their material (ruins.js), so they
// come as plain rows of corners. White is the colour that is chosen there. The bus is open from end to end: a drone goes through it.
const HUSK = {
  car(k) {
    const c = '#ffffff',
      B = '#151210',
      I = '#2a2420',
      yw = (y) => 0.8 - Math.max(0, y - 0.82) * 0.24;
    for (const s of [-1, 1]) {
      // sides with open arches, a door gap, one door bent out
      k.box(s * 0.78, 0.5, -0.02, 0.07, 0.56, 1.62, c).box(s * 0.78, 0.6, 1.82, 0.08, 0.36, 0.44, c).box(s * 0.78, 0.6, -1.85, 0.08, 0.38, 0.4, c);
      for (const z of [1.27, -1.3]) guard(k, s * 0.74, 0.3, z, 0.4, 0.16, -1.5, 1.5, c, 8);
      k.box(s * 0.77, 0.76, 1.27, 0.09, 0.12, 0.9, c).box(s * 0.77, 0.78, -1.3, 0.09, 0.14, 0.9, c);
      seam(k, [[s * 0.82, 0.3, 0.72], [s * 0.82, 0.78, 0.76]], B);
      seam(k, [[s * 0.82, 0.3, -0.2], [s * 0.82, 0.78, -0.2]], B);
      // posts of the roof
      for (const [a, b] of [[0.86, 0.36], [-0.24, -0.26], [-1.12, -0.84]]) k.tube([[s * yw(0.8), 0.8, a], [s * yw(1.3), 1.3, b]], a < 0 && a > -1 ? 0.03 : 0.038, c, 4);
      k.tube([[s * yw(1.3), 1.3, 0.36], [s * yw(1.33), 1.34, -0.25], [s * yw(1.3), 1.3, -0.86]], 0.035, c, 5);
      k.lathe(s * 0.56, 0.62, 2.03, 'z', [[0.09, 0.0], [0.09, 0.02], [0.05, -0.02], [0, -0.03]], B, 10);
      k.box(s * 0.38, 0.62, -0.1, 0.5, 0.12, 0.46, I).box(s * 0.38, 0.85, -0.36, 0.48, 0.5, 0.07, I, 0.9);
    }
    k.at(0, 0.84, 1.32, 0, 0.05).box(0, 0, 0, 1.44, 0.05, 1.3, c, 0.96, 1).at(0, 0.86, -1.62, 0, -0.04).box(0, 0, 0, 1.42, 0.05, 0.8, c).at(0, 0, 0);
    // the roof has sunk in between its rails
    const G = [];
    for (let i = 0; i <= 4; i++) G.push([...Array(5)].map((_, j) => [(j / 2 - 1) * 0.68, 1.34 - 0.11 * Math.sin((i / 4) * 3.14) * Math.sin((j / 4) * 3.14) - k.R() * 0.02, 0.38 - (i * 1.24) / 4]));
    k.sheet(G, () => [0, 1, 0], c);
    k.sheet(G.map((r) => r.map(([x, y, z]) => [x, y - 0.03, z])), () => [0, -1, 0], B);
    k.box(0, 0.58, 2.02, 1.5, 0.3, 0.06, c).box(0, 0.38, 2.06, 1.62, 0.14, 0.09, I).box(0, 0.6, -2.02, 1.5, 0.34, 0.06, c).box(0, 0.38, -2.05, 1.6, 0.14, 0.09, I);
    k.with({ bevel: 0 }, () => k.box(0, 0.3, 0, 1.46, 0.06, 3.9, B).box(0, 0.62, 2.055, 0.7, 0.13, 0.02, B).box(0, 0.6, 1.35, 0.8, 0.3, 0.8, I));
    k.box(0, 0.8, 0.72, 1.4, 0.14, 0.24, I).tube([[-0.38, 0.78, 0.58], [-0.38, 0.88, 0.48]], 0.02, B, 4).lathe(-0.38, 0.88, 0.46, 'z', [[0.17, -0.015], [0.18, 0], [0.17, 0.015], [0.15, 0]], B, 12);
  },
  // a parked family car, whole: white parts take the colour that is chosen where it stands
  // old: left behind. The front side windows are smashed, the windscreen has a star in it, and the front tyres are flat
  sedan(k, old) {
    const c = '#ffffff',
      G = '#15191b',
      D = '#1a1917',
      yw = (y) => 0.82 - Math.max(0, y - 0.86) * 0.32;
    k.prism([[2.0, 0.34, 0.8], [2.04, 0.6, 0.8], [1.94, 0.74, 0.79], [0.95, 0.87, 0.8], [-1.5, 0.89, 0.8], [-2.0, 0.84, 0.79], [-2.04, 0.6, 0.8], [-1.98, 0.34, 0.8]], c, 0.05);
    k.prism([[0.98, 0.84, yw(0.86)], [0.32, 1.32, yw(1.32)], [0.1, 1.37, yw(1.37)], [-0.85, 1.36, yw(1.36)], [-1.05, 1.3, yw(1.3)], [-1.52, 0.86, yw(0.86)]], c, 0.04);
    k.with({ kind: PAINT }, () => {
      for (const s of [-1, 1]) {
        const X = (y) => s * (yw(y) + 0.006);
        for (const [a, b, l, m] of [[0.76, -0.18, 0.55, 0], [-0.26, -1.22, 0, 0.3]]) {
          const p = [[X(0.92), 0.92, b], [X(0.92), 0.92, a], [X(1.27), 1.27, a - l], [X(1.27), 1.27, b + m]];
          k.quad(...(s > 0 ? [p[1], p[0], p[3], p[2]] : p), old && a > 0 ? '#050505' : G);
          if (old && a > 0) for (const [i, y] of [[0.08, 1.02], [0.3, 0.97], [0.62, 1.05], [0.84, 0.99]]) k.with({ bevel: 0 }, () => k.box(X(y) + s * 0.004, (0.92 + y) / 2, b + (a - b) * i, 0.008, y - 0.92, 0.09, '#8fa09c'));
        }
        for (const z of [0.72, -0.22, -1.2]) seam(k, [[s * 0.804, 0.4, z], [s * 0.822, 0.88, z]], D);
        for (const z of [1.25, -1.25]) {
          k.lathe(s * 0.765, 0.33, z, 'x', s > 0 ? [[0.36, 0], [0.36, 0.045], [0, 0.046]] : [[0, -0.046], [0.36, -0.045], [0.36, 0]], '#0c0c0b', 18);
          guard(k, s * 0.8, 0.33, z, 0.37, 0.05, -1.5, 1.5, c, 9);
          const f = old && z > 0 ? 0.075 : 0; // how far it has sunk
          k.lathe(s * 0.74, 0.3 - f, z, 'x', f ? [[0.17, -0.1], [0.21, -0.14], [0.225, -0.12], [0.225, 0.12], [0.21, 0.14], [0.17, 0.1]] : [[0.17, -0.1], [0.27, -0.1], [0.3, -0.07], [0.3, 0.07], [0.27, 0.1], [0.17, 0.1]], D, 16);
          k.lathe(s * 0.74, 0.3 - f, z, 'x', [[0, -0.09], [0.18, -0.085], [0.18, 0.085], [0, 0.09]], '#77756c', 12);
        }
        k.with({ bevel: 0 }, () => k.box(s * 0.58, 0.64, 2.03, 0.3, 0.13, 0.03, '#c9c6b4').box(s * 0.62, 0.7, -2.03, 0.26, 0.13, 0.03, '#6e1f18'));
        k.box(s * 0.9, 0.96, 0.66, 0.13, 0.1, 0.06, D);
      }
      const zf = (y) => 0.98 - ((y - 0.84) / 0.48) * 0.66,
        zb = (y) => -1.52 + ((y - 0.86) / 0.44) * 0.47;
      k.quad([-0.7, 0.92, zf(0.92) + 0.015], [0.7, 0.92, zf(0.92) + 0.015], [0.6, 1.28, zf(1.28) + 0.015], [-0.6, 1.28, zf(1.28) + 0.015], G);
      if (old) for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + (i % 3) * 0.12,
          l = 0.13 + (i % 4) * 0.05,
          P = (r) => [-0.28 + Math.cos(a) * r, 1.1 + Math.sin(a) * r * 0.6, zf(1.1 + Math.sin(a) * r * 0.6) + 0.022];
        seam(k, [P(0.015), P(l)], '#b9c4c0');
      }
      k.quad([0.68, 0.94, zb(0.94) - 0.015], [-0.68, 0.94, zb(0.94) - 0.015], [-0.6, 1.26, zb(1.26) - 0.015], [0.6, 1.26, zb(1.26) - 0.015], G);
      k.box(0, 0.42, 2.05, 1.64, 0.14, 0.1, '#3a3b39').box(0, 0.44, -2.05, 1.64, 0.14, 0.1, '#3a3b39');
      k.with({ bevel: 0 }, () => k.box(0, 0.62, 2.035, 0.8, 0.09, 0.02, D));
    });
  },
  left(k) {
    HUSK.sedan(k, 1);
  },
  // a rim that has burnt itself down to the ground. Whether it is still there is decided by the town
  rim(k) {
    k.lathe(0, 0, 0, 'x', [[0, -0.08], [0.2, -0.1], [0.25, -0.1, 1], [0.21, -0.06], [0.21, 0.06], [0.25, 0.1, 1], [0.2, 0.09], [0.16, 0.03], [0, 0.07]], '#4a3a2e', 10);
  },
  bus(k) {
    const c = '#ffffff',
      B = '#151210';
    k.with({ cell: 3.5 }, () => k.box(0, 0.45, 0, 2.5, 0.25, 10.4, '#2a2622').box(0, 2.76, 0, 2.5, 0.1, 10.4, c));
    for (const s of [-1, 1]) {
      // skirt with arches, a ribbed side, window posts, a rail over them
      k.with({ cell: 3.5 }, () => k.box(s * 1.22, 0.95, 0, 0.08, 0.7, 10.4, c));
      for (const [a, b] of [[-5.2, -3.75], [-2.65, 2.65], [3.75, 5.2]]) k.box(s * 1.22, 0.46, (a + b) / 2, 0.07, 0.3, b - a, c);
      for (const y of [0.72, 0.98, 1.2]) k.with({ bevel: 0 }, () => k.box(s * 1.268, y, 0, 0.02, 0.03, 10.3, c));
      for (let i = 0; i < 6; i++) k.box(s * 1.22, 2, -5.1 + i * 2.04, 0.08, 1.5, 0.12, c, 1, 1.5);
      k.tube([[s * 1.2, 2.66, -5.1], [s * 1.2, 2.66, 5.1]], 0.06, c, 6).tube([[s * 1.0, 2.5, -4.6], [s * 1.0, 2.5, 4.6]], 0.018, B, 5);
      for (const e of [-3.2, 3.2]) guard(k, s * 1.13, 0.36, e, 0.52, 0.24, -1.35, 1.35, c, 5);
      for (const e of [-3.2, 3.2]) k.lathe(s * 1.08, 0.27, e, 'x', s > 0 ? [[0.29, -0.12], [0.27, 0], [0.3, 0.12, 1], [0.16, 0.03], [0, 0.09]] : [[0, -0.09], [0.16, -0.03], [0.3, -0.12, 1], [0.27, 0], [0.29, 0.12]], '#4a3a2e', 9);
      for (const z of [5.21, -5.21]) k.box(s * 0.95, 0.72, z, 0.26, 0.2, 0.03, B).box(s * 1.16, 1.9, z * 0.995, 0.12, 1.7, 0.08, c);
    }
    for (const z of [5.22, -5.22]) k.box(0, 0.42, z, 2.44, 0.2, 0.1, '#3a342c').box(0, 2.68, z * 0.996, 2.4, 0.16, 0.06, c);
  },
  seat(k) {
    k.box(0, -0.28, 0.2, 0.5, 0.08, 0.44, '#38322b').box(0, 0.05, 0, 0.5, 0.6, 0.07, '#38322b', 0.92).tube([[-0.22, 0.34, 0], [-0.2, 0.42, 0], [0.2, 0.42, 0], [0.22, 0.34, 0]], 0.014, '#5a5248', 4);
  },
};
const HUSKS = {};
export function husk(name) {
  if (HUSKS[name]) return HUSKS[name];
  const k = new Kit().at(0, 0, 0);
  if (name === 'car' || name === 'bus') k.q = { bevel: 0 }; // these are drawn as long as their town is
  HUSK[name](k);
  shade([k]);
  return (HUSKS[name] = { p: k.p, n: k.n, c: k.c, e: k.e });
}
