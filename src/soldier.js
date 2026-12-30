import * as T from 'three';
import { C } from './brand.js';
import { clamp, lerp, smooth, rng, noise, sharedNoise } from './util.js';
// Soldiers. One lofted figure with 24 bones, drawn as three instanced meshes (levels of detail) for both sides.
// The pose of each man is solved here (two bone IK for legs and arms, both hands follow the rifle) and written to a
// small bone texture, the vertex shader does the skinning. Man space: feet at y 0, face towards +z, left is +x.
const N = 24,
  MAX = 128,
  D2R = Math.PI / 180;
const PEL = 0,
  ABD = 1,
  CHE = 2,
  NEC = 3,
  HEA = 4,
  UA = [5, 9],
  EL = [6, 10],
  FA = [7, 11],
  HA = [8, 12],
  TH = [13, 18],
  KN = [14, 19],
  SH = [15, 20],
  FT = [16, 21],
  TO = [17, 22],
  GUN = 23;
// joints in the rest pose
const SX = 0.2,
  SY = 1.415,
  UL = 0.285,
  FL = 0.255,
  HX = 0.092,
  HY = 0.93,
  TL = 0.425,
  CL = 0.42,
  AY = HY - TL - CL,
  WY = SY - UL - FL;
const REST = [];
REST[PEL] = [0, 0.95, 0];
REST[ABD] = [0, 1.08, -0.01];
REST[CHE] = [0, 1.2, -0.015];
REST[NEC] = [0, 1.48, -0.015];
REST[HEA] = [0, 1.55, 0];
for (const i of [0, 1]) {
  const s = i ? -1 : 1;
  REST[UA[i]] = [s * SX, SY, -0.01];
  REST[EL[i]] = REST[FA[i]] = [s * SX, SY - UL, -0.01];
  REST[HA[i]] = [s * SX, WY, -0.01];
  REST[TH[i]] = [s * HX, HY, 0];
  REST[KN[i]] = REST[SH[i]] = [s * HX, HY - TL, 0];
  REST[FT[i]] = [s * HX, AY, 0];
  REST[TO[i]] = [s * HX, 0.02, 0.12];
}
REST[GUN] = [0, 0, 0];
// materials
const CLOTH = 0,
  VEST = 1,
  SKIN = 2,
  TAPE = 3,
  DARK = 4,
  BOOT = 5,
  HELM = 6,
  GLOVE = 7,
  GAIT = 8,
  LENS = 9,
  SOLE = 10,
  PACK = 11,
  STRAP = 12,
  EYE = 15;
const PAL = [
  // enemy: dull, dusty green. Own: greyer and bluer, half of it from a civilian wardrobe
  ['#5f6047', '#5c6265'],
  ['#4c4d3b', '#515554'],
  ['#b98d6f', '#b98d6f'],
  ['#b23a2a', C.cloth],
  ['#2a2a27', '#2a2a27'],
  ['#3c3428', '#312d26'],
  ['#575943', '#5f676b'],
  ['#3b372e', '#343731'],
  ['#524f3d', '#484d51'],
  ['#15120f', '#121517'],
  ['#221e1a', '#221e1a'],
  ['#51523e', '#525a5e'],
  ['#35362a', '#303436'],
  // camouflage tones: dark, light
  ['#35382a', '#363c40'],
  ['#77745a', '#7b8284'],
  ['#8f8478', '#8f8478'],
  // what jackets (the first four) and trousers (the last four) are made of, see WEAR
  ['#5d5f46', '#646d72'],
  ['#555941', '#545c63'],
  ['#686550', '#63625c'],
  ['#4d513d', '#454c55'],
  ['#5f6048', '#5a5f60'],
  ['#64614c', '#575e66'],
];
const WEAR = 16;
// optional parts, switched per man
const O_PACK = 1,
  O_FLAT = 2,
  O_GOG = 4,
  O_GLASS = 8,
  O_THIGH = 16,
  O_NVG = 32,
  O_WHIP = 64,
  MASK = 0.72; // so many have cloth over the mouth and nose
// The nine as in the photograph, with their own faces and heads. Put into A.opt. KNOWN: no scarf over the face and no tape. BARE: hair or a cap
// instead of the helmet, HAIR(n): its colour
export const KNOWN = 128,
  BEARD = 256,
  BARE = 512,
  HAIR = (n) => n * 1024; // 0 dark, 1 fair, 2 knitted cap, 3 black

// ---- modelling ----
const sup = (a, e) => Math.sign(a) * Math.pow(Math.abs(a), 2 / e);
class Fig {
  constructor(lod) {
    this.lod = lod;
    this.v = [];
    this.ix = [];
    this.grp = 0;
    this.r = rng(12);
  }
  // b = [bone0, bone1, weight of bone1]
  add(p, u, v, b, mat, sh, o) {
    this.v.push({ p, u, v, b, mat, sh, g: this.grp, o: o.opt || 0, k: o.fold ?? 1, inf: o.inf ?? 1 });
    return this.v.length - 1;
  }
  // turns the triangles from index a so that they face away from the centre line
  orient(a, i0) {
    let s = 0;
    const V = this.v,
      c = [0, 0, 0],
      n = V.length - i0;
    for (let i = i0; i < V.length; i++) for (let k = 0; k < 3; k++) c[k] += V[i].p[k] / n;
    for (let t = a; t < this.ix.length; t += 3) {
      const A = V[this.ix[t]].p,
        B = V[this.ix[t + 1]].p,
        C = V[this.ix[t + 2]].p,
        x1 = B[0] - A[0],
        y1 = B[1] - A[1],
        z1 = B[2] - A[2],
        x2 = C[0] - A[0],
        y2 = C[1] - A[1],
        z2 = C[2] - A[2];
      s += (y1 * z2 - z1 * y2) * (A[0] - c[0]) + (z1 * x2 - x1 * z2) * (A[1] - c[1]) + (x1 * y2 - y1 * x2) * (A[2] - c[2]);
    }
    if (s < 0)
      for (let t = a; t < this.ix.length; t += 3) {
        const q = this.ix[t];
        this.ix[t] = this.ix[t + 1];
        this.ix[t + 1] = q;
      }
  }
  // rows: { p(i 0..1) -> point, b, m, sh, opt }. Consecutive rows are joined. A row with m starts a new colour.
  skin(rows, n, o = {}) {
    this.grp++;
    const i0 = this.v.length,
      a0 = this.ix.length;
    let prev = null,
      mat = o.m ?? 0,
      v = 0,
      last = null;
    const P = (r, i) => (o.open ? r.p(i / n) : r.p((i % n) / n));
    rows.forEach((r, j) => {
      const pts = [];
      for (let i = 0; i <= n; i++) pts.push(P(r, i));
      let per = 0;
      for (let i = 0; i < n; i++) per += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]);
      if (last) {
        let d = 0;
        for (let i = 0; i < n; i++) d += Math.hypot(pts[i][0] - last[i][0], pts[i][1] - last[i][1], pts[i][2] - last[i][2]) / n;
        v += d;
      }
      last = pts;
      const put = (m) =>
        pts.map((p, i) => this.add(p, (i / n) * Math.max(per, o.per || 0) + (o.u || 0), v + (o.v || 0), r.b || o.b, m, (r.sh ?? 1) * (o.sh ?? 1) * (r.f ? r.f(i / n) : 1), r.fold !== undefined ? { ...o, fold: r.fold } : o));
      let cur = put(mat);
      if (prev)
        for (let i = 0; i < n; i++) {
          this.ix.push(prev[i], cur[i], cur[i + 1], prev[i], cur[i + 1], prev[i + 1]);
        }
      if (r.m !== undefined && r.m !== mat) {
        mat = r.m;
        cur = put(mat);
      }
      prev = cur;
    });
    // caps
    const cap = (r) => {
      const q = [];
      for (let i = 0; i < n; i++) q.push(P(r, i));
      const c = [0, 0, 0];
      q.forEach((p) => p.forEach((x, k) => (c[k] += x / n)));
      return c;
    };
    if (o.cap !== 0 && !o.open) {
      const e = (r, first) => {
        const q = { ...o, fold: 0 },
          put = (p) => this.add(p, p[0] + p[1] + 3, p[2] + p[1], r.b || o.b, first ? (o.m ?? 0) : mat, (r.sh ?? 1) * (o.sh ?? 1), q),
          c = put(cap(r)),
          k = this.v.length;
        for (let i = 0; i <= n; i++) put(P(r, i));
        for (let i = 0; i < n; i++) first ? this.ix.push(k + i, k + i + 1, c) : this.ix.push(k + i + 1, k + i, c);
      };
      e(rows[rows.length - 1], false);
      if (!o.skip0) e(rows[0], true);
    }
    this.orient(a0, i0);
    return this;
  }
  // Rings along y: [y, rx, rz, {x, z, b, m, sh, l}]. l = highest level of detail that keeps the ring.
  loft(n, o, rings) {
    const e = o.e || 2.15,
      rows = [];
    for (const [y, rx, rz, q = {}] of rings) {
      if ((q.l ?? 9) < this.lod) continue;
      const cx = (o.x || 0) + (q.x || 0),
        cz = (o.z || 0) + (q.z || 0),
        w = (q.w ?? o.w) || 0,
        a0 = o.a0 ?? -Math.PI / 2;
      rows.push({
        ...q,
        p: (t) => {
          const a = a0 + t * Math.PI * 2,
            c = sup(Math.cos(a), q.e || e),
            s = sup(Math.sin(a), q.e || e),
            k = w ? 1 + w * (noise(t * 7 + y * 23 + (o.x || 0) * 50, y * 31) - 0.5) : 1;
          return [cx + rx * c * k, y + (q.tilt || 0) * s, cz + rz * s * k];
        },
      });
    }
    return this.skin(rows, n, o);
  }
  // Tube through points. r = radius or [r across, r along up].
  tube(n, pts, r, o = {}) {
    const q = pts.map((p) => new T.Vector3(...p)),
      up = new T.Vector3(...(o.up || [0, 0, 1]));
    const rows = q.map((c, i) => {
      const t = q[Math.min(i + 1, q.length - 1)]
          .clone()
          .sub(q[Math.max(0, i - 1)])
          .normalize(),
        u = new T.Vector3().crossVectors(t, up).normalize(),
        w = new T.Vector3().crossVectors(u, t).normalize(),
        R = o.r ? o.r[i] : 1,
        ra = (r[0] ?? r) * R,
        rb = (r[1] ?? r) * R;
      return {
        b: o.bs ? o.bs[i] : o.b,
        p: (k) => {
          const a = k * 6.28318,
            x = Math.cos(a) * ra,
            y = Math.sin(a) * rb;
          return [c.x + u.x * x + w.x * y, c.y + u.y * x + w.y * y, c.z + u.z * x + w.z * y];
        },
      };
    });
    return this.skin(rows, n, o);
  }
  // Box with bevelled edges and soft normals. rot = [x, y, z] euler, tp = [x, z] scale of the top.
  rbox(c, s, bv, o = {}) {
    if (this.lod > (o.l ?? 9)) return this;
    this.grp++;
    const M = new T.Matrix4().makeRotationFromEuler(new T.Euler(...(o.rot || [0, 0, 0]), 'YXZ')).setPosition(...c),
      h = s.map((x) => x / 2),
      tp = o.tp || [1, 1],
      id = {};
    const flat = this.lod > 0;
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        for (const z of [-1, 1])
          for (let f = 0; f < (flat ? 1 : 3); f++) {
            const S = [x, y, z],
              q = S.map((k, i) => k * (flat || i === f ? h[i] : h[i] - Math.min(bv, h[i] * 0.98)));
            if (y > 0) {
              q[0] *= tp[0];
              q[2] *= tp[1];
            }
            const v = new T.Vector3(...q).applyMatrix4(M),
              uv = f === 0 ? [q[2], q[1]] : f === 1 ? [q[0], q[2]] : [q[0], q[1]];
            id[x + ',' + y + ',' + z + ',' + f] = this.add([v.x, v.y, v.z], uv[0] + c[0] * 3 + 5, uv[1] + c[1] * 3, o.b, o.m ?? 0, (o.sh ?? 1) * (y < 0 ? 0.86 : 1.03), { fold: 0.35, ...o });
          }
    const I = (x, y, z, f) => id[x + ',' + y + ',' + z + ',' + (flat ? 0 : f)],
      quad = (a, b, c, d) => this.ix.push(a, b, c, a, c, d);
    const start = this.ix.length,
      fix = (from) => {
        // outward winding, one face at a time
        const V = this.v,
          cc = new T.Vector3(...c);
        for (let t = from; t < this.ix.length; t += 3) {
          const A = new T.Vector3(...V[this.ix[t]].p),
            B = new T.Vector3(...V[this.ix[t + 1]].p),
            C = new T.Vector3(...V[this.ix[t + 2]].p),
            nn = B.clone().sub(A).cross(C.clone().sub(A));
          if (nn.dot(A.add(B).add(C).divideScalar(3).sub(cc)) < 0) {
            const q = this.ix[t];
            this.ix[t] = this.ix[t + 1];
            this.ix[t + 1] = q;
          }
        }
      };
    for (const k of [-1, 1]) {
      quad(I(k, -1, -1, 0), I(k, 1, -1, 0), I(k, 1, 1, 0), I(k, -1, 1, 0));
      quad(I(-1, k, -1, 1), I(1, k, -1, 1), I(1, k, 1, 1), I(-1, k, 1, 1));
      quad(I(-1, -1, k, 2), I(1, -1, k, 2), I(1, 1, k, 2), I(-1, 1, k, 2));
    }
    if (!flat) {
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          quad(I(a, b, -1, 0), I(a, b, 1, 0), I(a, b, 1, 1), I(a, b, -1, 1));
          quad(I(a, -1, b, 0), I(a, 1, b, 0), I(a, 1, b, 2), I(a, -1, b, 2));
          quad(I(-1, a, b, 1), I(1, a, b, 1), I(1, a, b, 2), I(-1, a, b, 2));
          for (const d of [-1, 1]) this.ix.push(I(a, b, d, 0), I(a, b, d, 1), I(a, b, d, 2));
        }
    }
    fix(start);
    return this;
  }
  // Soft pouch: rounded front and sides, no back. The front looks along +z before rot.
  pouch(c, s, bv, o = {}) {
    const M = new T.Matrix4().makeRotationFromEuler(new T.Euler(...(o.rot || [0, 0, 0]), 'YXZ')).setPosition(...c),
      v = new T.Vector3(),
      row = (z, k, sh) => ({
        sh,
        p: (t) => {
          const i = Math.round(t * 4) % 4,
            x = i === 0 || i === 3 ? -1 : 1,
            y = i < 2 ? -1 : 1;
          v.set(x * (s[0] / 2 - k), y * (s[1] / 2 - k), z).applyMatrix4(M);
          return [v.x, v.y, v.z];
        },
      }),
      a = this.v.length;
    this.skin([row(-s[2] / 2, 0, 0.7), row(s[2] / 2 - bv, 0, 0.94), row(s[2] / 2, bv, 1.06)], 4, { fold: 0.35, ...o, cap: 1, skip0: 1 });
    for (let i = a; i < this.v.length; i++) {
      const q = this.v[i];
      q.u = q.p[0] + q.p[2] + 4;
      q.v = q.p[1] + 2;
    }
    return this;
  }
  // Box with sharp edges
  hard(c, s, o = {}) {
    const M = new T.Matrix4().makeRotationFromEuler(new T.Euler(...(o.rot || [0, 0, 0]), 'YXZ')).setPosition(...c),
      h = s.map((x) => x / 2),
      tp = o.tp || [1, 1];
    for (let a = 0; a < 3; a++)
      for (const k of [-1, 1]) {
        this.grp++;
        const id = [];
        for (const [i, j] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const q = [0, 0, 0];
          q[a] = k * h[a];
          q[(a + 1) % 3] = i * h[(a + 1) % 3];
          q[(a + 2) % 3] = j * h[(a + 2) % 3];
          if (q[1] > 0) {
            q[0] *= tp[0];
            q[2] *= tp[1];
          }
          const v = new T.Vector3(...q).applyMatrix4(M);
          // u and v run from -1 to 1 over the face, so the shader can wear the edges bright (fold -1 says so)
          id.push(this.add([v.x, v.y, v.z], i, j, o.b, o.m ?? 0, (o.sh ?? 1) * (a === 1 ? (k > 0 ? 1.25 : 0.7) : 1), { inf: 0, ...o, fold: -1 }));
        }
        k > 0 ? this.ix.push(id[0], id[1], id[2], id[0], id[2], id[3]) : this.ix.push(id[0], id[2], id[1], id[0], id[3], id[2]);
      }
    return this;
  }
  build() {
    const V = this.v,
      n = V.map(() => [0, 0, 0]),
      I = this.ix,
      sum = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const A = V[I[t]].p,
        B = V[I[t + 1]].p,
        C = V[I[t + 2]].p,
        x1 = B[0] - A[0],
        y1 = B[1] - A[1],
        z1 = B[2] - A[2],
        x2 = C[0] - A[0],
        y2 = C[1] - A[1],
        z2 = C[2] - A[2],
        q = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2];
      for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) n[I[t + k]][j] += q[j];
    }
    const key = (v) => v.g + '|' + v.p.map((x) => Math.round(x * 2e4)).join();
    V.forEach((v, i) => {
      const k = key(v),
        s = sum.get(k) || [0, 0, 0];
      for (let j = 0; j < 3; j++) s[j] += n[i][j];
      sum.set(k, s);
    });
    const p = [],
      nn = [],
      u = [],
      a = [],
      c = [];
    for (const v of V) {
      const s = sum.get(key(v)),
        l = Math.hypot(...s) || 1;
      p.push(...v.p);
      nn.push(s[0] / l, s[1] / l, s[2] / l);
      u.push(v.u, v.v);
      a.push(v.b[0], v.b[1] ?? v.b[0], v.b[2] || 0, v.mat);
      c.push(v.sh * shade(v, s[0] / l, s[1] / l, s[2] / l), v.o, v.k, v.inf);
    }
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3));
    g.setAttribute('aU', new T.Float32BufferAttribute(u, 2));
    g.setAttribute('aA', new T.Float32BufferAttribute(a, 4));
    g.setAttribute('aC', new T.Float32BufferAttribute(c, 4));
    g.setIndex(I);
    g.instanceCount = Infinity;
    return g;
  }
}
// Baked shade: how much of the light the rest of the body takes from a point, in the rest pose. Every part is a few balls.
const BALLS = [
  // x, y, z, radius, how much it counts, part
  [0, 1.33, 0, 0.17, 0.9, 0],
  [0, 1.14, 0, 0.165, 0.9, 0],
  [0, 0.97, 0, 0.15, 0.9, 0],
  [0, 1.715, 0, 0.125, 1, 1],
];
for (const i of [0, 1])
  for (const [y, r, k] of [
    [1.34, 0.066, 0.8],
    [1.2, 0.06, 0.6],
    [1.05, 0.055, 0.4],
  ])
    BALLS.push([(i ? -1 : 1) * SX, y, 0, r, k, 2 + i]);
for (const i of [0, 1]) for (const y of [0.8, 0.66, 0.52, 0.38, 0.24]) BALLS.push([(i ? -1 : 1) * HX, y, 0, y > 0.6 ? 0.088 : 0.074, 0.9, 4 + i]);
const partOf = (b) => (b < 3 ? 0 : b < 5 ? 1 : b < 9 ? 2 : b < 13 ? 3 : b < 18 ? 4 : 5);
function shade(v, nx, ny, nz) {
  if (v.b[0] === GUN || v.mat === EYE || v.mat === LENS) return 1;
  const me = partOf(v.b[2] > 0.5 ? v.b[1] : v.b[0]),
    [x, y, z] = v.p;
  let k = 1;
  for (const [a, b, c, r, w, part] of BALLS) {
    if (part === me && !(part === 1 && y < 1.6)) continue;
    const dx = a - x,
      dy = b - y,
      dz = c - z,
      l = Math.max(r, Math.hypot(dx, dy, dz)),
      q = 0.5 + (0.5 * (nx * dx + ny * dy + nz * dz)) / l;
    k *= 1 - w * q * Math.sqrt(q) * ((r * r) / (l * l));
  }
  // under the lower edge of the vest, and the brow under the rim of the helmet
  if (v.mat === CLOTH && me === 0) k *= 1 - 0.3 * smooth(1.05, 1.1, y);
  if (v.mat === SKIN) k *= 1 - 0.62 * smooth(1.648, 1.692, y);
  return Math.max(0.35, k);
}
export function figure(lod) {
  const f = new Fig(lod),
    L = (a, b, c) => [a, b, c][lod],
    near = lod === 0;
  const w = (a, b, k) => [a, b, k];
  // --- torso: field shirt, belt, trouser seat
  f.loft(L(12, 8, 6), { e: 2.4, w: 0.05, b: [PEL] }, [
    [0.835, 0.06, 0.07, { sh: 0.6 }],
    [0.865, 0.13, 0.105, { sh: 0.72, l: 1 }],
    [0.92, 0.17, 0.13, { sh: 0.88, z: -0.01 }],
    [1.02, 0.163, 0.12, { m: STRAP, sh: 0.95, fold: 0.1 }],
    [1.065, 0.16, 0.118, { m: CLOTH, b: w(PEL, ABD, 0.45), sh: 0.8 }],
    [1.24, 0.17, 0.12, { b: w(ABD, CHE, 0.7), sh: 0.78, l: 1 }],
    [1.33, 0.184, 0.122, { b: [CHE], sh: 0.9 }],
    [1.405, 0.186, 0.112, { b: [CHE], z: -0.006, l: 1 }],
    [1.444, 0.158, 0.09, { b: [CHE], z: -0.014 }],
    [1.474, 0.1, 0.082, { b: w(CHE, NEC, 0.2), z: -0.016 }],
    [1.496, 0.077, 0.077, { b: w(CHE, NEC, 0.6), z: -0.01, sh: 0.9, l: 0, fold: 0 }],
  ]);
  // --- neck gaiter
  f.loft(L(10, 6, 5), { m: GAIT, b: [NEC], cap: 0, w: 0.06 }, [
    [1.46, 0.07, 0.072, { z: -0.014, sh: 0.6, b: w(CHE, NEC, 0.6) }],
    [1.505, 0.066, 0.069, { z: -0.006, sh: 0.75, b: w(NEC, HEA, 0.3), l: 0 }],
    [1.545, 0.064, 0.075, { z: 0.003, sh: 0.8, b: [HEA] }],
    [1.59, 0.066, 0.08, { z: 0.002, b: [HEA] }],
  ]);
  // --- plate carrier: wide band round the waist, narrower plates above
  f.loft(L(14, 8, 6), { m: VEST, e: 3.2, b: [CHE], cap: 0, fold: 0.3, z: -0.004 }, [
    [1.12, 0.16, 0.115, { b: w(ABD, CHE, 0.35), sh: 0.5, l: 0 }],
    [1.108, 0.175, 0.138, { b: w(ABD, CHE, 0.35), sh: 0.8 }],
    [1.19, 0.182, 0.146, { b: w(ABD, CHE, 0.7), l: 0 }],
    [1.262, 0.184, 0.15, { b: w(ABD, CHE, 0.95), sh: 1.05, l: 1 }],
    [1.276, 0.15, 0.151, { e: 3.8, sh: 0.92, l: 0 }],
    [1.36, 0.144, 0.15, { e: 4 }],
    [1.428, 0.122, 0.136, { e: 4, sh: 1.08 }],
    [1.432, 0.106, 0.112, { e: 3.4, sh: 0.8, l: 0 }],
    [1.39, 0.096, 0.09, { e: 3, sh: 0.45, l: 0 }],
  ]);
  if (lod < 2)
    for (const s of [-1, 1])
      f.tube(
        L(5, 4, 4),
        [
          [s * 0.088, 1.41, 0.128],
          [s * 0.1, 1.458, 0.075],
          [s * 0.106, 1.476, 0.0],
          [s * 0.1, 1.462, -0.07],
          [s * 0.09, 1.41, -0.135],
        ],
        [0.026, 0.012],
        { m: VEST, b: [CHE], up: [0, 1, 0.01], sh: 1.05, fold: 0.3 },
      );
  // pouches on the vest and belt
  if (near) {
    const Q = Math.PI / 2;
    for (const x of [-0.088, 0, 0.088]) {
      f.pouch([x, 1.185, 0.157 - Math.abs(x) * 0.1], [0.077, 0.135, 0.042], 0.011, { m: VEST, b: w(ABD, CHE, 0.7), rot: [-0.05, x * 2.2, 0], sh: 0.98 });
      f.pouch([x, 1.243, 0.163 - Math.abs(x) * 0.1], [0.08, 0.034, 0.042], 0.009, { m: VEST, b: w(ABD, CHE, 0.8), rot: [-0.1, x * 2.2, 0], sh: 1.14 });
    }
    f.pouch([-0.03, 1.335, 0.156], [0.13, 0.075, 0.032], 0.01, { m: VEST, b: [CHE], sh: 1.1, rot: [-0.06, 0, 0] });
    f.pouch([0.096, 1.33, 0.144], [0.05, 0.12, 0.045], 0.012, { m: DARK, b: [CHE], rot: [-0.05, 0.4, 0], sh: 1.25 });
    f.tube(3, [[0.118, 1.38, 0.135], [0.14, 1.46, 0.115], [0.155, 1.58, 0.09], [0.162, 1.68, 0.075]], 0.0024, { m: DARK, b: [CHE], r: [2.4, 1.2, 1, 0.7] });
    // the big radio's whip, over the left shoulder
    f.tube(3, [[0.13, 1.4, -0.16], [0.145, 1.62, -0.2], [0.16, 1.9, -0.25], [0.17, 2.1, -0.31]], 0.0026, { m: DARK, b: [CHE], opt: O_WHIP, r: [2.2, 1.2, 0.9, 0.5] });
    f.pouch([0.13, 1.34, -0.165], [0.075, 0.17, 0.06], 0.012, { m: DARK, b: [CHE], opt: O_WHIP, rot: [0, Math.PI, 0], sh: 1.5 });
    f.pouch([0.186, 1.19, 0.02], [0.11, 0.13, 0.05], 0.014, { m: VEST, b: w(ABD, CHE, 0.7), rot: [0, Q, 0] });
    f.pouch([-0.186, 1.2, 0.0], [0.1, 0.1, 0.045], 0.014, { m: VEST, b: w(ABD, CHE, 0.7), rot: [0, -Q, 0], sh: 1.05 });
    f.pouch([-0.155, 1.015, -0.085], [0.1, 0.13, 0.07], 0.018, { m: VEST, b: [PEL], rot: [0, -Q * 1.5, 0] });
    f.pouch([0.15, 1.01, -0.085], [0.11, 0.125, 0.075], 0.02, { m: PACK, b: [PEL], rot: [0, Q * 1.5, 0] });
    f.pouch([0.17, 1.02, 0.045], [0.085, 0.1, 0.045], 0.014, { m: VEST, b: [PEL], rot: [0, Q * 0.85, 0], sh: 0.95 });
  } else if (lod === 1) {
    f.rbox([0, 1.2, 0.155], [0.25, 0.15, 0.04], 0.01, { m: VEST, b: w(ABD, CHE, 0.7) });
    f.rbox([0.155, 1.02, -0.08], [0.1, 0.12, 0.06], 0.01, { m: PACK, b: [PEL], rot: [0, -0.75, 0] });
    f.rbox([-0.155, 1.02, -0.08], [0.1, 0.12, 0.06], 0.01, { m: VEST, b: [PEL], rot: [0, 0.75, 0] });
  }
  // --- packs: a small rucksack, or a flat hydration pack
  {
    const o = { m: PACK, b: [CHE], opt: O_PACK, fold: 0.7 };
    f.loft(L(10, 6, 4), { ...o, e: 3.4, z: -0.215, w: 0.05 }, [
      [1.085, 0.1, 0.045, { sh: 0.6 }],
      [1.1, 0.128, 0.066, { sh: 0.75, l: 1 }],
      [1.33, 0.136, 0.074, {}],
      [1.405, 0.13, 0.068, { sh: 0.8, l: 0 }],
      [1.415, 0.139, 0.078, { sh: 1.1, z: -0.004, l: 0 }],
      [1.455, 0.13, 0.07, { sh: 1.14, z: -0.002 }],
      [1.474, 0.09, 0.045, { sh: 1.16, l: 1 }],
    ]);
    f.pouch([0, 1.33, -0.293], [L(0.18, 0.2, 0.22), L(0.075, 0.09, 0.12), 0.016], 0.003, { ...o, m: TAPE, fold: 0.1, rot: [0, Math.PI, 0] });
    if (near) {
      f.pouch([0, 1.195, -0.297], [0.19, 0.13, 0.055], 0.018, { ...o, sh: 1.05, rot: [0, Math.PI, 0] });
      for (const s of [-1, 1]) f.pouch([s * 0.142, 1.2, -0.215], [0.085, 0.15, 0.04], 0.015, { ...o, sh: 0.92, rot: [0, (s * Math.PI) / 2, 0] });
      for (const s of [-1, 1]) f.pouch([s * 0.085, 1.4, -0.29], [0.02, 0.14, 0.014], 0.003, { ...o, m: STRAP, rot: [0, Math.PI, 0], sh: 1.1 });
      f.tube(7, [[-0.15, 1.064, -0.215], [-0.142, 1.064, -0.215], [0.142, 1.064, -0.215], [0.15, 1.064, -0.215]], 0.045, { ...o, m: STRAP, up: [0, 1, 0], sh: 1.3, r: [0.75, 1, 1, 0.75] });
    }
    const q = { m: PACK, b: [CHE], opt: O_FLAT, fold: 0.6, rot: [0, Math.PI, 0] };
    f.pouch([0, 1.27, -0.17], [0.215, 0.31, 0.075], 0.022, q);
    f.pouch([0, 1.35, -0.205], [L(0.15, 0.18, 0.2), L(0.065, 0.08, 0.11), 0.014], 0.003, { ...q, m: TAPE, fold: 0.1 });
    if (near) f.pouch([0, 1.205, -0.206], [0.15, 0.13, 0.04], 0.012, { ...q, sh: 1.08 });
  }
  // --- arms
  for (const i of [0, 1]) {
    const s = i ? -1 : 1,
      x = s * SX,
      o = { x, z: -0.01, w: 0.07, a0: i ? 0 : Math.PI, b: [UA[i]] };
    f.loft(L(7, 6, 4), o, [
      [1.462, 0.03, 0.036, { x: -s * 0.036, b: w(CHE, UA[i], 0.45), fold: 0 }],
      [1.45, 0.052, 0.058, { x: -s * 0.02, b: w(CHE, UA[i], 0.65), l: 0, fold: 0.2 }],
      [1.412, 0.065, 0.071, { x: -s * 0.006, b: w(CHE, UA[i], 0.9) }],
      [1.36, 0.064, 0.071, { l: 0 }],
      [L(1.316, 1.33, 1.34), 0.062, 0.068, { m: TAPE, w: 0.03, sh: 1 }],
      [L(1.25, 1.24, 1.22), 0.06, 0.066, { m: CLOTH, w: 0.03 }],
      [1.24, 0.056, 0.063, { sh: 0.85, l: 0 }],
      [1.175, 0.055, 0.06, { b: w(UA[i], EL[i], 0.5), l: 1, sh: 0.95 }],
      [1.13, 0.054, 0.058, { b: [EL[i]] }],
      [1.085, 0.054, 0.057, { b: w(EL[i], FA[i], 0.5), l: 1, sh: 0.92 }],
      // here the sleeve ends on men who have rolled it up
      [1.044, 0.056, 0.059, { b: [FA[i]], l: 0, sh: 1.05, fold: 0.4 }],
      [1.034, 0.051, 0.054, { b: [FA[i]], l: 0, sh: 0.8 }],
      [1.0, 0.049, 0.052, { b: [FA[i]] }],
      [0.93, 0.04, 0.043, { b: [FA[i]], l: 0 }],
      [0.912, 0.044, 0.047, { b: [FA[i]], sh: 1.06, l: 0, fold: 0.3 }],
      [0.893, 0.04, 0.043, { b: [FA[i]], sh: 0.85, fold: 0 }],
    ]);
    // glove
    const g = { m: GLOVE, b: [HA[i]], fold: 0.2, inf: 0 };
    if (near) {
      f.loft(7, { ...g, x, z: -0.01, e: 2.6 }, [
        [0.91, 0.03, 0.033, { b: w(FA[i], HA[i], 0.3) }],
        [0.885, 0.034, 0.038, { b: w(FA[i], HA[i], 0.5), sh: 1.1 }],
        [0.862, 0.024, 0.032],
        [0.835, 0.021, 0.042, { x: s * 0.004 }],
        [0.8, 0.02, 0.046, { x: s * 0.008 }],
        [0.778, 0.015, 0.042, { x: s * 0.008 }],
      ]);
      for (let k = 0; k < 4; k++) {
        const z = -0.01 + 0.034 - k * 0.0225,
          q = k === 3 ? 0.9 : 1;
        f.tube(
          4,
          [
            [x + s * 0.009, 0.795, z],
            [x + s * 0.003, 0.762, z],
            [x - s * 0.036, 0.75 + (1 - q) * 0.03, z],
            [x - s * 0.056, 0.782, z],
          ],
          0.0135 * q,
          { ...g, up: [0, 0, 1], r: [1, 1.05, 1, 0.8], sh: 1 - (k % 2) * 0.12, skip0: 1 },
        );
      }
      f.tube(4, [[x - s * 0.002, 0.845, 0.018], [x - s * 0.02, 0.818, 0.036], [x - s * 0.054, 0.788, 0.032]], 0.015, { ...g, up: [0, 0, 1], r: [1.1, 1.05, 0.8], skip0: 1 });
    } else f.rbox([x - s * 0.012, 0.825, -0.005], [0.055, 0.13, 0.08], 0.01, { ...g, m: GLOVE });
  }
  // --- legs
  for (const i of [0, 1]) {
    const s = i ? -1 : 1,
      x = s * HX,
      o = { x, w: 0.06, a0: i ? 0 : Math.PI, b: [TH[i]], e: 2.2 };
    f.loft(L(10, 6, 5), o, [
      [0.985, 0.045, 0.06, { x: -s * 0.012, b: w(PEL, TH[i], 0.5), sh: 0.8, fold: 0 }],
      [0.965, 0.075, 0.09, { x: -s * 0.006, b: w(PEL, TH[i], 0.6), sh: 0.9, l: 0 }],
      [0.91, 0.091, 0.108, { b: w(PEL, TH[i], 0.8), l: 1 }],
      [L(0.79, 0.78, 0.77), 0.09, 0.103, {}],
      [0.66, 0.081, 0.09, { l: 0 }],
      [0.555, 0.07, 0.077, { b: w(TH[i], KN[i], 0.5), sh: 0.92, l: 1 }],
      [0.505, 0.068, 0.071, { b: [KN[i]], z: 0.002 }],
      [0.455, 0.067, 0.073, { b: w(KN[i], SH[i], 0.5), sh: 0.92, l: 1 }],
      [0.36, 0.071, 0.081, { b: [SH[i]], z: -0.009 }],
      [0.27, 0.066, 0.075, { b: [SH[i]], z: -0.008, l: 0 }],
      [0.215, 0.069, 0.077, { b: [SH[i]], z: -0.006, l: 1, sh: 0.97 }],
      [0.182, 0.056, 0.063, { b: [SH[i]], z: -0.004, sh: 0.6, fold: 0 }],
    ]);
    // boot shaft and boot
    const bt = { m: BOOT, x, fold: 0.5, inf: 0.3 };
    f.loft(L(8, 6, 4), { ...bt, b: [SH[i]], e: 2.3, cap: 0 }, [
      [0.215, 0.047, 0.055, { z: -0.004, sh: 0.6 }],
      [0.19, 0.051, 0.059, { z: -0.004, sh: 0.8 }],
      [0.15, 0.046, 0.056, { z: 0, b: w(SH[i], FT[i], 0.35), l: 0 }],
      [0.105, 0.043, 0.06, { z: 0.006, b: w(SH[i], FT[i], 0.8), l: 1 }],
      [0.06, 0.04, 0.062, { z: 0.008, b: [FT[i]] }],
    ]);
    const tw = (z) => w(FT[i], TO[i], smooth(0.085, 0.145, z)),
      foot = [
        // z, half width, bottom, top
        [-0.082, 0.02, 0.022, 0.075, 1],
        [-0.072, 0.034, 0.01, 0.1, 0],
        [-0.005, 0.04, 0.01, 0.132, 1],
        [0.065, 0.045, 0.01, 0.098, 0],
        [0.105, 0.049, 0.01, 0.077, 1],
        [0.145, 0.049, 0.01, 0.066, 0],
        [0.178, 0.042, 0.011, 0.058, 1],
        [0.2, 0.026, 0.015, 0.046, 1],
      ];
    f.skin(
      foot
        .filter((r) => r[4] >= (lod > 0 ? 1 : 0))
        .map(([z, h, a, b]) => ({
          b: tw(z),
          sh: 0.95,
          p: (t) => {
            const q = t * 6.28318 - 1.5708,
              c = sup(Math.cos(q), 2.6),
              v = sup(Math.sin(q), 2.6);
            return [x + s * (z > 0.05 ? 0.004 : 0) + h * c * (1 - Math.max(0, v) * 0.28), (a + b) / 2 + ((b - a) / 2) * v, z];
          },
        })),
      L(8, 5, 4),
      bt,
    );
    if (near) {
      const out = (t, k) => {
        const q = t * 6.28318,
          z = Math.sin(q),
          W = 0.043 + 0.011 * smooth(-0.3, 0.6, z) - 0.006 * (1 - Math.abs(z));
        return [x + sup(Math.cos(q), 2.4) * W * k + s * 0.003, 0.06 + z * 0.15 * k];
      };
      const row = (y, k, sh) => ({
        sh,
        p: (t) => {
          const [a, z] = out(t, k);
          return [a, y + Math.max(0, z - 0.15) * 0.25, z];
        },
      });
      const a = f.v.length;
      f.skin([row(0.045, 0.8, 0.6), row(0.036, 1.0, 1), row(0.03, 1.08, 1.5), row(0, 1.03, 0.8)], 12, { m: SOLE, b: [FT[i]], fold: 0, inf: 0, skip0: 1 });
      for (let k = a; k < f.v.length; k++) f.v[k].b = tw(f.v[k].p[2]);
      // knee pad with straps, cargo pocket
      f.skin(
        [-1, -0.7, 0.7, 1].map((v) => ({
          sh: 1.06 - Math.abs(v) * 0.25,
          p: (t) => {
            const a = (t - 0.5) * 2.5,
              k = Math.abs(v) > 0.9 ? 0.9 : 1.13 - 0.05 * v * v;
            return [x + Math.sin(a) * 0.067 * k, 0.505 + v * 0.075, 0.002 + Math.cos(a) * 0.076 * k - (Math.abs(v) > 0.9 ? 0.0 : 0)];
          },
        })),
        6,
        { m: STRAP, b: [KN[i]], open: 1, fold: 0.2, sh: 1.45 },
      );
      f.pouch([x + s * 0.086, 0.655, 0.0], [0.125, 0.15, 0.036], 0.012, { m: CLOTH, b: [TH[i]], rot: [0.05, (s * Math.PI) / 2, 0], sh: 1.02, fold: 0.8 });
      f.pouch([x + s * 0.092, 0.718, 0.0], [0.132, 0.042, 0.036], 0.009, { m: CLOTH, b: [TH[i]], rot: [0.05, (s * Math.PI) / 2, 0], sh: 1.12, fold: 0.5 });
    }
  }
  if (near) {
    // thigh holster
    f.pouch([-HX - 0.102, 0.84, 0.015], [0.08, 0.15, 0.05], 0.012, { m: DARK, b: [TH[1]], opt: O_THIGH, sh: 1.3, rot: [0, -Math.PI / 2, 0] });
    f.hard([-HX - 0.105, 0.93, -0.005], [0.03, 0.07, 0.04], { m: DARK, b: [TH[1]], opt: O_THIGH, rot: [0.3, 0, 0] });
  }
  // --- head
  const HY0 = 1.552,
    face = [
      // height over chin, half width, front z, back z
      [-0.004, 0.026, 0.07, 0.01, 1],
      [0.008, 0.041, 0.092, -0.02, 0],
      [0.03, 0.053, 0.097, -0.05, 1],
      [0.05, 0.059, 0.097, -0.066, 0],
      [0.066, 0.063, 0.1, -0.076, 0],
      [0.083, 0.066, 0.101, -0.083, 1],
      [0.1, 0.069, 0.1, -0.09, 0],
      [0.114, 0.071, 0.097, -0.093, 0],
      [0.128, 0.0725, 0.094, -0.095, 1],
      [0.146, 0.075, 0.1, -0.097, 0],
      [0.17, 0.076, 0.098, -0.098, 1],
      [0.2, 0.068, 0.08, -0.088, 1],
    ];
  {
    const n = L(16, 10, 6),
      ang = (t) => {
        // more points across the face
        const k = t * 2 - 1;
        return near ? k * Math.PI * (0.45 + 0.55 * Math.abs(k)) : k * Math.PI;
      };
    f.skin(
      face
        .filter((r) => r[4] >= (lod > 0 ? 1 : 0))
        .map(([h, hw, zf, zb]) => {
          const cz = (zf + zb) / 2,
            rz = (zf - zb) / 2;
          return {
            // below the nose is the gaiter or bare skin, chosen per man in the shader
            p: (t) => {
              const a = ang(t),
                sx = sup(Math.sin(a), 2.25),
                c = sup(Math.cos(a), 2.25);
              let z = cz + rz * c,
                x = hw * sx;
              const fa = Math.abs(a);
              if (near && c > 0) {
                const nose = smooth(0.34, 0.03, fa) * (h > 0.07 && h < 0.14 ? { 0.083: 0.021, 0.1: 0.024, 0.114: 0.015, 0.128: 0.007 }[h] || 0 : 0),
                  eye = smooth(0.17, 0.34, fa) * smooth(0.72, 0.45, fa) * ({ 0.114: 0.01, 0.128: 0.013 }[h] || 0),
                  chin = smooth(0.5, 0.1, fa) * (h < 0.04 && h > 0 ? 0.005 : 0),
                  lip = smooth(0.36, 0.1, fa) * (h === 0.05 ? 0.004 : h === 0.066 ? 0.004 : 0),
                  cheek = smooth(0.35, 0.7, fa) * smooth(1.2, 0.8, fa) * ({ 0.1: 0.007, 0.083: 0.004, 0.05: -0.005, 0.066: -0.004 }[h] || 0);
                z += nose - eye + chin + lip + cheek;
              }
              return [x, HY0 + h, z];
            },
            f: (t) => {
              const fa = Math.abs(ang(t));
              let k = h > 0.14 ? 0.85 : h < 0.01 ? 0.6 : 1;
              if (near) {
                if (h === 0.128) k *= 1 - 0.62 * smooth(0.12, 0.3, fa) * smooth(0.75, 0.5, fa);
                if (h === 0.114) k *= 1 - 0.3 * smooth(0.1, 0.3, fa) * smooth(0.8, 0.5, fa);
                if (h === 0.146) k *= 1 - 0.35 * smooth(0.1, 0.25, fa) * smooth(0.8, 0.55, fa);
                if (h === 0.05) k *= 1 - 0.4 * smooth(0.45, 0.25, fa);
                if (h === 0.083) k *= 1 - 0.12 * smooth(0.1, 0.2, fa) * smooth(0.4, 0.25, fa);
              } else if (h === 0.128) k *= 1 - 0.45 * smooth(1.2, 0.2, fa);
              return k * (fa > 1.4 ? 0.8 : 1);
            },
          };
        }),
      n,
      { m: SKIN, b: [HEA], fold: 0, inf: 0 },
    );
  }
  if (near) {
    for (const s of [-1, 1]) {
      // eyes
      for (const [m, wd, h, dz, n] of [
        [EYE, 0.0225, 0.0085, 0, 4],
        [LENS, 0.0085, 0.0082, 0.0007, 2],
      ])
        f.skin(
          [-1, 1].map((v) => ({
            sh: m === EYE && v > 0 ? 0.55 : 1,
            p: (t) => {
              const e = (t - 0.5) * wd,
                y = m === EYE ? Math.sin(t * Math.PI) * 0.9 + 0.1 : 0.85 + 0.15 * Math.sin(t * Math.PI);
              return [s * 0.031 + e, HY0 + 0.1195 + ((v + (v > 0 ? 0 : 0.25)) * h * y) / 2, 0.089 + dz - Math.abs(s * 0.031 + e) * 0.13];
            },
          })),
          n,
          { m, b: [HEA], open: 1, fold: 0, inf: 0 },
        );
      // ear cups and chin strap
      f.tube(6, [[s * 0.07, HY0 + 0.1, -0.004], [s * 0.078, HY0 + 0.1, -0.004], [s * 0.097, HY0 + 0.1, -0.004], [s * 0.101, HY0 + 0.1, -0.004]], [0.036, 0.028], { m: DARK, b: [HEA], up: [0, 1, 0], r: [0.9, 1, 1, 0.75], sh: 1.5, fold: 0, inf: 0 });
      f.tube(4, [[s * 0.076, HY0 + 0.13, 0.03], [s * 0.069, HY0 + 0.07, 0.04], [s * 0.052, HY0 + 0.02, 0.062], [s * 0.022, HY0 - 0.004, 0.09], [0, HY0 - 0.006, 0.097]], [0.0075, 0.003], { m: STRAP, b: [HEA], up: [s, -0.4, 0.5], fold: 0, inf: 0 });
    }
    // the headset's microphone
    f.tube(3, [[0.092, HY0 + 0.085, 0.015], [0.08, HY0 + 0.05, 0.07], [0.04, HY0 + 0.042, 0.112], [0.022, HY0 + 0.044, 0.119]], 0.0035, { m: DARK, b: [HEA], fold: 0, inf: 0, r: [1, 0.8, 0.8, 1.9], up: [0, 1, 0], sh: 1.3 });
    // glasses
    f.skin(
      [-1, -0.7, 0.7, 1].map((v) => ({
        p: (t) => {
          const a = (t - 0.5) * 2.5,
            k = Math.abs(v) > 0.8 ? 0.95 : 1;
          return [Math.sin(a) * 0.079 * k, HY0 + 0.121 + v * (0.021 - 0.006 * smooth(0.25, 0, Math.abs(a)) * (v < 0 ? 1 : 0)), 0.008 + Math.cos(a) * 0.103 * k];
        },
      })),
      10,
      { m: LENS, b: [HEA], open: 1, fold: 0, inf: 0, opt: O_GLASS },
    );
  }
  // --- helmet with fabric cover, rim and tape for identification
  {
    const n = L(14, 10, 7),
      cy = 1.695,
      top = 1.812,
      ye = (a) => {
        // edge: brow in front, high over the ears, low at the neck. a = 0 front, pi back
        const fa = Math.abs(a);
        return lerp(lerp(1.697, 1.676, smooth(0.5, 1.15, fa)), 1.64, smooth(1.5, 2.4, fa));
      },
      P = (a, k, out) => {
        const e = ye(a),
          y = top - (top - e) * k,
          q = y > cy ? Math.sqrt(Math.max(0, 1 - Math.pow((y - cy) / (top - cy), 2.15))) : 1 + (cy - y) * 0.12;
        const sx = sup(Math.sin(a), 2.12),
          c = sup(Math.cos(a), 2.12);
        return [(0.099 * q + out) * sx, y, -0.004 + ((c > 0 ? 0.119 : 0.123) * q + out) * c];
      },
      row = (k, out, q = {}) => ({ ...q, p: (t) => P(t * 6.28318 - Math.PI, k, out) }),
      R = [
        row(0.012, -0.002, { sh: 1.08 }),
        row(0.08, 0, { sh: 1.08, l: 0 }),
        row(0.2, 0, { sh: 1.05 }),
        row(0.34, 0, { l: 1 }),
        row(L(0.54, 0.48, 0.44), 0, { m: TAPE, l: 9 }),
        row(L(0.545, 0.49, 0.45), 0.003, { l: 0 }),
        row(L(0.7, 0.72, 0.8), 0.003, { m: HELM }),
        row(0.71, 0, { sh: 0.8, l: 0 }),
        row(0.96, 0.002, { m: STRAP, sh: 0.9, l: 0 }),
        row(0.97, 0.007, { sh: 1.1 }),
        row(1.02, 0.006, { sh: 0.9, l: 0 }),
        row(1.03, -0.004, { sh: 0.5, l: 1 }),
        { p: (t) => ((q) => [q[0], q[1] + 0.02, q[2]])(P(t * 6.28318 - Math.PI, 1, -0.013)), sh: 0.25, l: 0 },
      ].filter((r) => (r.l ?? 9) >= lod);
    const h0 = f.v.length;
    f.skin(R, n, { m: HELM, b: [HEA], fold: 0.6, inf: 0 });
    for (let i = h0; i < f.v.length; i++) {
      const q = f.v[i];
      q.u = q.p[0] * 1.1 + q.p[1] * 0.7;
      q.v = q.p[2] * 1.1 + q.p[1] * 0.4;
    }
    // tape along the crown, seen from above
    const strip = (dir, wd) =>
      f.skin(
        [-1, 1].map((v) => ({
          p: (t) => {
            const a = (t - 0.5) * 2.15,
              q = [Math.sin(a) * (dir ? 0.1285 : 0.1025), 1.695 + Math.cos(a) * 0.1225],
              o = v * wd,
              dy = -o * o * 4;
            return dir ? [o, q[1] + dy, q[0] - 0.004] : [q[0], q[1] + dy, o - 0.004];
          },
        })),
        L(10, 6, 4),
        { m: TAPE, b: [HEA], open: 1, fold: 0.1, inf: 0, cap: 0 },
      );
    strip(1, L(0.018, 0.026, 0.036));
    if (near) {
      const h = { b: [HEA], fold: 0.1, inf: 0 };
      f.hard([0, 1.742, 0.117], [0.04, 0.042, 0.014], { ...h, m: DARK, rot: [-0.32, 0, 0], sh: 1.3 });
      f.hard([0, 1.775, 0.128], [0.075, 0.03, 0.06], { ...h, m: DARK, opt: O_NVG, sh: 1.2 });
      for (const s of [-1, 1]) {
        f.hard([s * 0.103, 1.712, 0.0], [0.01, 0.018, 0.1], { ...h, m: DARK, sh: 1.35 });
        f.tube(6, [[s * 0.022, 1.79, 0.13], [s * 0.022, 1.79, 0.165], [s * 0.022, 1.79, 0.17]], 0.018, { ...h, m: DARK, opt: O_NVG, up: [0, 1, 0], sh: 1.2, r: [1, 1.05, 0.8] });
      }
      f.pouch([0, 1.7, -0.13], [0.075, 0.05, 0.03], 0.01, { ...h, m: PACK, rot: [0, Math.PI, 0] });
      // goggles pushed up on the front
      f.skin(
        [-1, -0.6, 0.6, 1].map((v, j) => ({
          m: j === 1 ? LENS : j === 2 ? STRAP : undefined,
          sh: 1.1,
          p: (t) => {
            const a = (t - 0.5) * 2.1,
              k = Math.abs(v) > 0.8 ? 1.03 : 1.16;
            return [Math.sin(a) * 0.1 * k, 1.752 + v * 0.026, -0.012 + Math.cos(a) * (0.112 - v * 0.012) * k];
          },
        })),
        9,
        { ...h, m: STRAP, open: 1, opt: O_GOG },
      );
    }
  }
  // --- rifle, own coordinates: origin at the top of the grip, muzzle towards +z
  {
    const g = { m: DARK, b: [GUN], fold: 0, inf: 0 };
    if (near) {
      f.hard([0, 0.034, 0.055], [0.036, 0.062, 0.22], { ...g, sh: 1.25 });
      f.hard([0, -0.042, -0.012], [0.028, 0.095, 0.042], { ...g, rot: [0.28, 0, 0], sh: 1.0 });
      f.hard([0, -0.05, 0.098], [0.024, 0.1, 0.058], { ...g, rot: [-0.1, 0, 0], sh: 1.1 });
      f.hard([0, -0.128, 0.115], [0.023, 0.09, 0.055], { ...g, rot: [-0.32, 0, 0], sh: 1.05 });
      f.hard([0, -0.172, 0.13], [0.03, 0.014, 0.062], { ...g, rot: [-0.32, 0, 0], sh: 1.35 });
      f.hard([0, -0.012, 0.035], [0.012, 0.012, 0.075], { ...g });
      f.tube(6, [[0, 0.04, 0.16], [0, 0.04, 0.17], [0, 0.04, 0.4], [0, 0.04, 0.41]], [0.022, 0.026], { ...g, up: [0, 1, 0], r: [0.9, 1, 1, 0.85], sh: 1.45 });
      f.hard([0, 0.069, 0.16], [0.02, 0.012, 0.46], { ...g, sh: 0.9 });
      f.tube(6, [[0, 0.042, 0.4], [0, 0.042, 0.52], [0, 0.042, 0.525], [0, 0.042, 0.585], [0, 0.042, 0.59]], 0.0085, { ...g, up: [0, 1, 0], r: [1, 1, 1.6, 1.6, 1.2] });
      f.hard([0, 0.085, 0.385], [0.008, 0.032, 0.012], { ...g });
      f.tube(6, [[0, 0.036, -0.05], [0, 0.036, -0.19]], 0.0145, { ...g, up: [0, 1, 0] });
      f.hard([0, 0.024, -0.2], [0.032, 0.072, 0.12], { ...g, tp: [1, 1.25], sh: 1.2 });
      f.hard([0, 0.008, -0.268], [0.034, 0.122, 0.02], { ...g, sh: 0.8 });
      f.hard([0, 0.082, 0.075], [0.026, 0.016, 0.05], { ...g });
      f.tube(6, [[0, 0.108, 0.02], [0, 0.108, 0.03], [0, 0.108, 0.115], [0, 0.108, 0.125]], 0.021, { ...g, up: [0, 1, 0], r: [0.85, 1, 1, 0.9], sh: 1.15 });
      f.hard([0.026, 0.046, 0.3], [0.016, 0.022, 0.07], { ...g });
    } else {
      f.rbox([0, 0.03, -0.02], [0.036, 0.07, 0.5], 0.01, { ...g, sh: 1.25 });
      f.rbox([0, 0.042, 0.4], [0.03, 0.035, 0.38], 0.01, { ...g, tp: [0.8, 1] });
      f.rbox([0, -0.09, 0.105], [0.026, 0.17, 0.056], 0.01, { ...g, rot: [-0.18, 0, 0], l: 1 });
      f.rbox([0, 0.1, 0.07], [0.036, 0.045, 0.1], 0.01, { ...g, l: 1 });
      f.rbox([0, -0.04, -0.012], [0.028, 0.09, 0.04], 0.01, { ...g, rot: [0.28, 0, 0], l: 1 });
    }
  }
  return f.build();
}

// ---- shading ----
const VP = `#include <common>
attribute vec4 aA; attribute vec4 aC; attribute vec2 aU; attribute vec4 aI;
uniform highp sampler2D uB; uniform float uPx; uniform vec3 uPal[${PAL.length * 2}];
varying vec2 vU; varying vec4 vS; varying vec3 vC1, vC2, vC3; varying vec4 vR;
vec4 sk0, sk1, sk2; float sOff, sIn;
void skel(){ int r=int(aI.x+.5), a=int(aA.x+.5)*3; sk0=texelFetch(uB,ivec2(a,r),0); sk1=texelFetch(uB,ivec2(a+1,r),0); sk2=texelFetch(uB,ivec2(a+2,r),0);
 if(aA.z>.001){ a=int(aA.y+.5)*3; sk0=mix(sk0,texelFetch(uB,ivec2(a,r),0),aA.z); sk1=mix(sk1,texelFetch(uB,ivec2(a+1,r),0),aA.z); sk2=mix(sk2,texelFetch(uB,ivec2(a+2,r),0),aA.z); }
 // rolled up sleeves: the bare arm is thinner. A scarf is thicker than a neck gaiter
 sIn = aA.w<.5&&(abs(aA.x-7.)<.5||abs(aA.x-11.)<.5)&&position.y<1.038&&fract(aI.y*13.7)<mix(.2,.36,aI.z) ? -.006 : abs(aA.w-8.)<.5&&position.y<1.56&&fract(aI.y*29.3)<.45 ? .013 : 0.;
 int o=int(aC.y+.5); sOff = (o!=0 && (int(aI.w+.5)&o)==0) ? 1. : 0.; }
vec3 hairOf(int f){ int h=(f/1024)%4; return h==0?vec3(.05,.031,.02): h==1?vec3(.3,.2,.1): h==2?vec3(.09,.11,.075): vec3(.022,.022,.026); }
bool onHead(){ return aA.x>3.5&&aA.x<4.5; }
vec3 bare(vec3 p){ int f=int(aI.w+.5), m=int(aA.w+.5); if((f&${BARE})==0 || !onHead() || m==${SKIN} || m==${EYE} || (m==${LENS}&&p.y<1.7)) return p;
 if((m==${HELM}||m==${TAPE}||m==${STRAP}) && !(m==${STRAP}&&p.y<1.69&&p.z>.02)) return vec3(p.x*.87,1.708+(p.y-1.706)*.68,-.002+p.z*.92); return vec3(0.,1.68,0.); }
vec3 bend(vec3 p, vec3 n){ p=bare(p); p+=n*(aC.w*(fract(aI.y*17.3)-.35)*.012+sIn); vec4 q=vec4(p,1.); if(sOff>.5) q=vec4(0.,1.2,0.,1.); return vec3(dot(sk0,q),dot(sk1,q),dot(sk2,q)); }`;
const palette = () => {
  const o = [];
  for (const k of [0, 1])
    for (const c of PAL) {
      const q = new T.Color(c[k]);
      o.push(new T.Vector3(q.r, q.g, q.b));
    }
  return o;
};
// how bright they are drawn from afar, against the ground and against the sky. 1, 1 but where the land is dark (story/wetday.js)
export const LIT = { value: new T.Vector2(1, 1) };
function skinMaterial(U, detail) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide });
  m.customProgramCacheKey = () => 'soldier' + detail;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uLit: LIT });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', VP + '\nvarying float vOwn;')
      .replace(
        '#include <beginnormal_vertex>',
        `skel(); vOwn=aI.z; vec3 objectNormal=vec3(dot(sk0.xyz,normal),dot(sk1.xyz,normal),dot(sk2.xyz,normal));
 { int sd=int(aI.z+.5)*${PAL.length}, mt=int(aA.w+.5), fl=int(aI.w+.5); float t=fract(aI.y*7.13), own=aI.z, y=position.y; bool leg=aA.x>12.5||aA.x<.5;
  if(sIn<0.) mt=${SKIN};
  bool known=(fl&${KNOWN})!=0, hair=false; // one of the nine: his own head, no scarf, no tape
  if(known){ if(onHead()) hair=((fl&${BEARD})!=0&&mt==${SKIN}&&y>1.53&&y<1.638) || ((fl&${BARE})!=0&&(mt==${HELM}||mt==${TAPE}||mt==${STRAP}||(mt==${SKIN}&&y>1.72))); if(hair) mt=${GAIT}; else if(mt==${TAPE}) mt=onHead()?${HELM}:${CLOTH}; }
  bool mask=false; if(!known && mt==${SKIN} && y>1.5){ float h=fract(aI.y*3.7); mask=h<${MASK}&&(y<1.64||(h<.42&&(y<1.656||y>1.69))); if(mask) mt=${GAIT}; } // a balaclava, or the scarf up over the nose. The rest show their face
  // one uV from here on is what the man wears: jacket and trousers belong together on the other side, ours wear what they have
  vec3 tint=mix(vec3(.88,.9,.92),vec3(1.12,1.08,1.02),leg?fract(aI.y*19.7):t), c=uPal[sd+mt];
  bool cam=false;
  if(mt==${CLOTH}){ int k=int(fract(aI.y*(leg&&own>.5?23.7:41.3))*4.); if(own<.5) cam=k!=2; else { if(leg) k+=2; cam=k==0||k==4; } c=uPal[sd+${WEAR}+k]; }
  else if(mt==${HELM}) cam=own<.5||t<.4; else if(mt==${PACK}) cam=fract(aI.y*11.7)<.4;
  else if(mt==${GAIT}) c=mix(c,c*vec3(1.45,1.25,1.),step(.6,fract(aI.y*31.1)));
  if(mt==${SKIN}) c=mix(vec3(.13,.066,.036),vec3(.4,.255,.175),pow(fract(aI.y*5.31),.55)); else if(mt!=${TAPE}) c*=tint;
  if(hair) c=hairOf(fl)*tint;
  // how far the tape on the arm (6.6 cm) is from being as thin as a pixel: from there the side colour spreads over helmet, shoulders and pack
  float px=distance((modelMatrix*instanceMatrix*vec4(0.,1.,0.,1.)).xyz,cameraPosition)*uPx/.066, fd=smoothstep(1.,3.2,px), fb=smoothstep(.25,.8,px), fh=.45*smoothstep(1.,2.8,px*2.4); // the band on the helmet is thinner, and the tape has its clean colour before that
  // damp under the arms and on the back
  float sh=aC.x; if(mt==${CLOTH}&&!leg) sh*=1.-.28*smoothstep(1.26,1.38,y)*smoothstep(.2,.14,abs(position.x))*fract(aI.y*9.7);
  vC1=c*sh; vC2=(cam?uPal[sd+13]*tint:c*.78)*sh; vC3=(cam?uPal[sd+14]*tint:c*1.16)*sh;
  if(mt==${SKIN}) vC3=vec3(.35+.65*fract(aI.y*15.1)); // how long since he shaved
  float sp =  (mt==${PACK}||mt==${STRAP})&&y>1.1?.75: mt==${CLOTH}?(!leg?.85:own>.5?.7:.5): mt==${VEST}&&y>1.1?.6: 0.;
  sp= known?0.: mt==${HELM}?max(fh,fd): sp*fd; vec3 tc=uPal[sd+${TAPE}];
  if(mt==${TAPE}){ // close up: cloth that has been out for weeks
   float g=dot(tc,vec3(.3,.6,.1)); vec3 o=mix(vec3(g),tc,mix(.66,.55,own))*mix(.72,.42,own)*(.8+.35*t); vC1=mix(o,tc,fb)*sh; vC2=mix(mix(o,vec3(.085,.068,.045),.72),tc,fb)*sh; vC3=mix(mix(o,vec3(g),.3)*.9,tc,fb)*sh;
  } else { tc*=mix(1.,sh,.5); vC1=mix(vC1,tc,sp); vC2=mix(vC2,tc,sp); if(mt!=${SKIN}) vC3=mix(vC3,tc,sp); }
  // mud: boots and shins, knees and elbows, and some men have been lying down
  float mu=smoothstep(.75,.1,y), kn=(y-.5)*10., el=(y-1.1)*12.; if(leg) mu=max(mu,exp2(-kn*kn)*smoothstep(-.03,.05,position.z)); else if(abs(position.x)>.14&&y<1.3) mu=max(mu,.9*exp2(-el*el)); mu=max(mu*(.6+.6*fract(aI.y*6.7)),.3*step(.7,fract(aI.y*8.9)));
  vS=vec4(mt==${TAPE}?.1+.5*fb+1.1*fd: sp*.9, mask?.7:aC.z, mt==${LENS}?1.: mt==${DARK}?.35: mt==${SOLE}?.3: mt==${BOOT}?.12: 0., cam?1.: mt==${SKIN}?-1.: mt==${EYE}?0.: mt==${VEST}?.6: mt==${TAPE}?.95: .35);
  vU=aC.z<-.5?aU:aU+vec2(aI.y*3.7,aI.y*9.1); vR=vec4(position,aA.x>${GUN}.-.5?0.:mu*max(0.,1.-vS.z*2.)); }`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed=bend(position,normal);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb*=mix(mix(1.+(uLit.x-1.)*.2,uLit.x,smoothstep(6.,18.,length(vViewPosition))),uLit.y,smoothstep(-.03,-.002,-(vec4(vViewPosition,0.)*viewMatrix).y/length(vViewPosition)));\n#include <fog_fragment>')
      .replace(
        '#include <common>',
        `#include <common>
uniform vec2 uLit;
uniform sampler2D uN; uniform float uPlan; uniform vec3 uOwn, uFoe; varying float vOwn; varying vec2 vU; varying vec4 vS; varying vec3 vC1, vC2, vC3; varying vec4 vR;
float fold(vec2 p){ return texture2D(uN,p*vec2(.55,1.5)).r*1.1+texture2D(uN,p*vec2(1.3,2.6)+.37).r*.45; }`,
      )
      .replace(
        '#include <color_fragment>',
        `float n1=texture2D(uN,vU*vec2(1.5,1.9)).r, n2=texture2D(uN,vU*vec2(1.15,.95)+vec2(.31,.57)).r, cw=step(.01,vS.w), cm=smoothstep(.75,.95,vS.w); vec3 cc=vC1;
 ${
   detail
     ? `vec3 g2=texture2D(uN,vU*5.3).rgb; float g3=texture2D(uN,vU*vec2(17.,19.)).b, fh=fold(vU), e=(g2.g-.5)*.3; n1+=e; n2-=e;`
     : ''
 }
 // the edges of the pattern are frayed and soft, like print on cloth that has been washed
 cc=mix(cc,vC2,smoothstep(.5,.6,n1)*cw*mix(.6,.95,cm)); cc=mix(cc,vC3,smoothstep(.53,.63,n2)*cw*mix(.45,.85,cm));
 ${
   detail
     ? `cc=mix(cc,vC2,smoothstep(.55,.66,g2.r)*cm*.5); cc*=.84+.32*g2.g+.16*(g3-.5)*abs(vS.w); cc*=1.+max(vS.y,0.)*(fh-.78)*1.1;
 if(vS.w<-.3){ // skin: brows, cheeks, mouth, beard. Heights from the chin
  float h=vR.y-1.552, x=abs(vR.x), fr=smoothstep(.03,.07,vR.z)*step(0.,h);
  cc*=mix(vec3(1.),vec3(1.06,.9,.86),fr*smoothstep(.026,.01,length(vec2(x-.04,h-.09))));
  cc*=1.-.45*fr*smoothstep(.0045,.0015,abs(h-.138+x*x*3.))*smoothstep(.01,.016,x)*smoothstep(.052,.04,x)*(.6+.6*g3);
  cc*=1.-.42*fr*smoothstep(.013,.004,abs(h-.121))*smoothstep(.008,.02,x)*smoothstep(.056,.04,x); // eye sockets
  cc*=1.-.3*fr*smoothstep(.03,.0,abs(h-.062))*smoothstep(.026,.05,x); // under the cheekbone
  cc*=1.-.28*smoothstep(.055,.074,x)*step(0.,h);
  cc*=1.-.25*fr*smoothstep(.016,.004,abs(h-.094))*smoothstep(.006,.013,x)*smoothstep(.024,.014,x); // beside the nose
  cc*=mix(vec3(1.),vec3(.82,.62,.6),fr*smoothstep(.005,.002,abs(h-.057))*smoothstep(.021,.014,x));
  cc*=1.-.4*fr*smoothstep(.006,.002,abs(h-.0755))*smoothstep(.011,.006,x);
  cc*=mix(vec3(1.),vec3(.5,.52,.56),fr*vC3.r*smoothstep(.088,.066,h+(g2.g-.5)*.03)*(.6+.4*g3));
  cc*=1.-.3*fr*smoothstep(.0035,.001,abs(x-.0145-(.09-h)*.42))*smoothstep(.05,.06,h)*smoothstep(.092,.082,h); // the crease from nose to mouth
  cc*=1.-.22*fr*smoothstep(.004,.001,abs(h-.108+x*.05))*smoothstep(.014,.022,x)*smoothstep(.05,.04,x); // under the eyes
  cc=mix(cc,vec3(.1,.078,.05),smoothstep(.46,.66,n2)*.4); cc*=.72+.56*g2.r; cc*=.92+.16*g3; } // dirt, and skin that has been outside
 if(vS.y<-.5) cc=mix(cc,vec3(.17,.165,.155),smoothstep(.7,1.,max(abs(vU.x),abs(vU.y))+(g2.g-.5)*.5)*.45); // bare metal on the edges`
     : 'cc*=.96;'
 }
 if(abs(vS.w-.6)<.05){ float q=fract(vR.y*36.); cc*=1.-.3*smoothstep(.22,.1,abs(q-.5))*${detail ? '1.' : '.4'}; } cc*=1.14;
 // dust in the cloth, mud where he kneels
 cc=mix(cc,vec3(.19,.16,.11),.12*n2*cw*(1.-min(1.,vS.x)));
 float mud=smoothstep(.25,.75,vR.w+(n1-.5)*1.1)*smoothstep(0.,.1,vR.w); cc=mix(cc,vec3(.12,.094,.058)*(.7+.6*n2),mud*.62*(1.-min(1.,vS.x)));
 diffuseColor.rgb*=cc;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        detail
          ? `#include <normal_fragment_maps>
 { float fk=max(vS.y,0.)*.03; vec2 dx=dFdx(vU), dy=dFdy(vU); if(dot(dx,dx)+dot(dy,dy)<.04){ vec2 dh=vec2(fold(vU+dx)-fh,fold(vU+dy)-fh)*fk;
  vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1)*faceDirection; vec3 gr=sign(det)*(dh.x*r1+dh.y*r2); normal=normalize(abs(det)*normal-gr); } }`
          : '#include <normal_fragment_maps>',
      )
      .replace(
        '#include <opaque_fragment>',
        `{ vec3 vd=normalize(vViewPosition); float fr=pow(1.-clamp(dot(normal,vd),0.,1.),4.); outgoingLight+=diffuseColor.rgb*vS.x*.22; outgoingLight+=(vS.z*(.05+.5*fr)+.03*fr)*reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.02))*.35; }
#include <opaque_fragment>
 if(uPlan>0.) gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(uFoe,uOwn,vOwn)*(.62+.38*abs(normal.z)),uPlan); // on a plan, by side: story/clip.js`,
      );
  };
  return m;
}
function depthMaterial(U) {
  const m = new T.MeshDepthMaterial({ side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', VP)
      .replace('#include <begin_vertex>', 'skel(); vec3 transformed=bend(position,vec3(0.));');
  };
  return m;
}

// ---- pose ----
// One pose is a flat list of numbers, so any two poses can be blended.
let c = 0;
const at = (n) => ((c += n), c - n);
const PX = at(3), // pelvis position
  PR = at(3), // pelvis pitch, yaw, roll (degrees)
  SP = at(3), // spine, relative to the pelvis
  HD = at(3), // head, in man space
  GP = at(3), // rifle position in chest space
  GR = at(3), // rifle yaw, pitch (+ is muzzle down), roll in chest space
  AW = at(1), // 1 = rifle in the shoulder, pointed along the aim direction
  LW = at(1), // left hand off the rifle
  LH = at(3),
  RW = at(1),
  RH = at(3),
  EO = at(2), // how far the elbows point out
  GW = at(1), // rifle lies on the ground
  GG = at(4), // where: x, y, z, yaw
  F = [at(6), at(6)], // ball of the foot x, y, z, pitch (+ is toe down), yaw, toe bend
  KS = at(2), // knees out
  FF = at(1), // foot follows the shin (lying down)
  NP = c;
const B = new Float32Array(N * 12);
const set = (P, i, ...v) => {
  for (let k = 0; k < v.length; k++) P[i + k] = v[k];
};
const mix = (O, A, Q, t, a = 0, b = NP) => {
  for (let i = a; i < b; i++) O[i] = A[i] + (Q[i] - A[i]) * t;
};
// rotations as nine numbers, rows first
const YXZ = (o, x, y, z) => {
  const a = Math.cos(x),
    b = Math.sin(x),
    c = Math.cos(y),
    d = Math.sin(y),
    e = Math.cos(z),
    f = Math.sin(z);
  o[0] = c * e + d * b * f;
  o[1] = -c * f + d * b * e;
  o[2] = d * a;
  o[3] = a * f;
  o[4] = a * e;
  o[5] = -b;
  o[6] = -d * e + c * b * f;
  o[7] = d * f + c * b * e;
  o[8] = c * a;
  return o;
};
const mul = (o, a, b) => {
  for (let i = 0; i < 9; i += 3)
    for (let j = 0; j < 3; j++) T9[i + j] = a[i] * b[j] + a[i + 1] * b[j + 3] + a[i + 2] * b[j + 6];
  for (let i = 0; i < 9; i++) o[i] = T9[i];
  return o;
};
const T9 = new Float64Array(9),
  M9 = () => new Float64Array(9),
  V3 = () => new Float64Array(3);
const app = (o, m, x, y, z) => {
  o[0] = m[0] * x + m[1] * y + m[2] * z;
  o[1] = m[3] * x + m[4] * y + m[5] * z;
  o[2] = m[6] * x + m[7] * y + m[8] * z;
  return o;
};
const nor = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  v[0] /= l;
  v[1] /= l;
  v[2] /= l;
  return v;
};
// blends two rotations and makes the result square again
const rotMix = (o, a, b, t) => {
  for (let i = 0; i < 9; i++) o[i] = a[i] + (b[i] - a[i]) * t;
  let x = o[2],
    y = o[5],
    z = o[8],
    l = Math.hypot(x, y, z) || 1;
  x /= l;
  y /= l;
  z /= l;
  let u = o[1],
    v = o[4],
    w = o[7];
  const d = u * x + v * y + w * z;
  u -= d * x;
  v -= d * y;
  w -= d * z;
  l = Math.hypot(u, v, w) || 1;
  u /= l;
  v /= l;
  w /= l;
  o[0] = v * z - w * y;
  o[3] = w * x - u * z;
  o[6] = u * y - v * x;
  o[1] = u;
  o[4] = v;
  o[7] = w;
  o[2] = x;
  o[5] = y;
  o[8] = z;
  return o;
};
const emit = (b, R, p) => {
  const q = REST[b],
    k = b * 12;
  for (let i = 0; i < 3; i++) {
    const a = R[i * 3],
      d = R[i * 3 + 1],
      e = R[i * 3 + 2];
    B[k + i * 4] = a;
    B[k + i * 4 + 1] = d;
    B[k + i * 4 + 2] = e;
    B[k + i * 4 + 3] = p[i] - a * q[0] - d * q[1] - e * q[2];
  }
};
const rP = M9(),
  rA = M9(),
  rC = M9(),
  rN = M9(),
  rH = M9(),
  rG = M9(),
  rG2 = M9(),
  rS = M9(),
  rL1 = M9(),
  rL2 = M9(),
  rLm = M9(),
  rF = M9(),
  rF2 = M9(),
  rT = M9(),
  pP = V3(),
  pA = V3(),
  pC = V3(),
  pN = V3(),
  pH = V3(),
  pG = V3(),
  a3 = V3(),
  b3 = V3(),
  c3 = V3(),
  d3 = V3(),
  j0 = V3(),
  j1 = V3(),
  j2 = V3(),
  pole = V3();
// Two bone chain from j0 to j2. knee = 1 bends forwards, -1 backwards (elbow). Writes the frames of both bones and the joint.
const ik = (l1, l2, knee) => {
  let x = j2[0] - j0[0],
    y = j2[1] - j0[1],
    z = j2[2] - j0[2],
    d = Math.hypot(x, y, z) || 1e-4;
  const m = (l1 + l2) * 0.998,
    q = Math.max(0.12, Math.min(d, m));
  x /= d;
  y /= d;
  z /= d;
  d = q;
  j2[0] = j0[0] + x * d;
  j2[1] = j0[1] + y * d;
  j2[2] = j0[2] + z * d;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    h = Math.sqrt(Math.max(0, l1 * l1 - a * a)),
    k = pole[0] * x + pole[1] * y + pole[2] * z;
  pole[0] -= k * x;
  pole[1] -= k * y;
  pole[2] -= k * z;
  nor(pole);
  j1[0] = j0[0] + x * a + pole[0] * h;
  j1[1] = j0[1] + y * a + pole[1] * h;
  j1[2] = j0[2] + z * a + pole[2] * h;
  // hinge
  X[0] = (pole[1] * z - pole[2] * y) * knee;
  X[1] = (pole[2] * x - pole[0] * z) * knee;
  X[2] = (pole[0] * y - pole[1] * x) * knee;
  const u0 = (j0[0] - j1[0]) / l1,
    u1 = (j0[1] - j1[1]) / l1,
    u2 = (j0[2] - j1[2]) / l1,
    v0 = (j1[0] - j2[0]) / l2,
    v1 = (j1[1] - j2[1]) / l2,
    v2 = (j1[2] - j2[2]) / l2,
    w0 = u0 + v0,
    w1 = u1 + v1,
    w2 = u2 + v2,
    l = Math.hypot(w0, w1, w2) || 1;
  fr(rL1, u0, u1, u2, 1);
  fr(rL2, v0, v1, v2, 1);
  // the joint itself turns half way, and is stretched so that a bent limb keeps its thickness
  fr(rLm, w0 / l, w1 / l, w2 / l, Math.min(1.35, 2 / l));
};
const X = V3(), // the hinge
  fr = (o, ux, uy, uz, s) => {
    o[0] = X[0];
    o[3] = X[1];
    o[6] = X[2];
    o[1] = ux;
    o[4] = uy;
    o[7] = uz;
    o[2] = (X[1] * uz - X[2] * uy) * s;
    o[5] = (X[2] * ux - X[0] * uz) * s;
    o[8] = (X[0] * uy - X[1] * ux) * s;
  };
// hand on the rifle: grip point and hand direction in rifle space
const HG = [
  { p: [0.004, 0.012, 0.27], r: YXZ(M9(), -0.35, 0.12, 1.12) },
  { p: [0, -0.034, -0.008], r: YXZ(M9(), -1.22, 0, 0.0) },
];
const POCKET = [-0.128, 0.205, 0.1];
// Turns pose P into bone matrices in B. A holds the aim direction (yaw, pitch up, radians) and ground slope.
function solve(P, A) {
  const g = A.gx,
    h = A.gz;
  for (let i = 0; i < 3; i++) pP[i] = P[PX + i];
  YXZ(rP, P[PR] * D2R, P[PR + 1] * D2R, P[PR + 2] * D2R);
  emit(PEL, rP, pP);
  YXZ(rS, P[SP] * 0.5 * D2R, P[SP + 1] * 0.5 * D2R, P[SP + 2] * 0.5 * D2R);
  mul(rA, rP, rS);
  app(a3, rP, 0, 0.13, -0.01);
  for (let i = 0; i < 3; i++) pA[i] = pP[i] + a3[i];
  emit(ABD, rA, pA);
  mul(rC, rA, rS);
  app(a3, rA, 0, 0.12, -0.005);
  for (let i = 0; i < 3; i++) pC[i] = pA[i] + a3[i];
  emit(CHE, rC, pC);
  // head: turn, then nod
  YXZ(rH, P[HD] * D2R, 0, 0);
  YXZ(rT, 0, P[HD + 1] * D2R, P[HD + 2] * D2R);
  mul(rH, rH, rT);
  rotMix(rN, rC, rH, 0.5);
  app(a3, rC, 0, 0.28, 0);
  for (let i = 0; i < 3; i++) pN[i] = pC[i] + a3[i];
  emit(NEC, rN, pN);
  app(a3, rN, 0, 0.047, 0.02);
  for (let i = 0; i < 3; i++) pH[i] = pN[i] + a3[i];
  emit(HEA, rH, pH);
  // rifle
  YXZ(rG, P[GR + 1] * D2R, P[GR] * D2R, P[GR + 2] * D2R);
  mul(rG, rC, rG);
  app(a3, rC, P[GP], P[GP + 1], P[GP + 2]);
  for (let i = 0; i < 3; i++) pG[i] = pC[i] + a3[i];
  const aw = P[AW];
  if (aw > 0.001) {
    YXZ(rG2, -A.pitch - 0.022 * A.kick, A.yaw, 0);
    app(a3, rC, ...POCKET);
    app(b3, rG2, 0, 0.02, -0.276 + 0.02 * A.kick);
    for (let i = 0; i < 3; i++) pG[i] = lerp(pG[i], pC[i] + a3[i] - b3[i], aw);
    rotMix(rG, rG, rG2, aw);
  }
  const gw = P[GW];
  if (gw > 0.001) {
    YXZ(rG2, 0, P[GG + 3] * D2R, 1.45);
    rotMix(rG, rG, rG2, gw);
    for (let i = 0; i < 3; i++) pG[i] = lerp(pG[i], P[GG + i], gw);
  }
  emit(GUN, rG, pG);
  // arms
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1,
      H = HG[i],
      fw = P[i ? RW : LW],
      hp = i ? RH : LH;
    app(a3, rC, s * SX, SY - 1.2, 0.005);
    for (let k = 0; k < 3; k++) j0[k] = pC[k] + a3[k];
    // wrist
    mul(rF, rG, H.r);
    app(a3, rG, ...H.p);
    app(b3, rF, -s * 0.032, -0.085, 0);
    app(c3, rC, P[hp], P[hp + 1], P[hp + 2]);
    for (let k = 0; k < 3; k++) j2[k] = lerp(pG[k] + a3[k] - b3[k], pC[k] + c3[k], fw);
    // the shoulder follows the hand a little
    for (let k = 0; k < 3; k++) d3[k] = j2[k] - j0[k];
    const dl = Math.hypot(...d3) || 1,
      q = clamp((dl - 0.3) * 0.2, 0, 0.04) / dl;
    for (let k = 0; k < 3; k++) j0[k] += d3[k] * q;
    app(pole, rC, s * P[EO + i], -1, -0.75);
    ik(UL, FL, -1);
    emit(UA[i], rL1, j0);
    emit(EL[i], rLm, j1);
    emit(FA[i], rL2, j1);
    if (fw > 0.001) {
      YXZ(rT, -0.12, 0, -s * 0.12);
      mul(rT, rL2, rT);
      rotMix(rF, rF, rT, fw);
    }
    emit(HA[i], rF, j2);
  }
  // legs
  const ff = P[FF];
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1,
      f = F[i];
    app(a3, rP, s * HX, HY - 0.95, 0);
    for (let k = 0; k < 3; k++) j0[k] = pP[k] + a3[k];
    YXZ(rF, P[f + 3] * D2R, 0, 0);
    YXZ(rT, 0, P[f + 4] * D2R, 0);
    mul(rF, rF, rT);
    app(b3, rF, 0, 0.012 - AY, 0.12);
    const k = 1 - ff;
    j2[0] = P[f] - b3[0] * k;
    j2[1] = P[f + 1] + 0.012 - b3[1] * k + (g * P[f] + h * P[f + 2]) * (1 - A.lie);
    j2[2] = P[f + 2] - b3[2] * k;
    app(pole, rP, s * P[KS + i], 0, 1);
    ik(TL, CL, 1);
    emit(TH[i], rL1, j0);
    emit(KN[i], rLm, j1);
    emit(SH[i], rL2, j1);
    if (ff > 0.001) {
      YXZ(rT, 0.55, s * 0.12, 0);
      mul(rT, rL2, rT);
      rotMix(rF, rF, rT, ff);
    }
    emit(FT[i], rF, j2);
    YXZ(rT, -P[f + 5] * D2R, 0, 0);
    mul(rF2, rF, rT);
    app(a3, rF, 0, 0.02 - AY, 0.12);
    for (let k2 = 0; k2 < 3; k2++) a3[k2] += j2[k2];
    emit(TO[i], rF2, a3);
  }
}
// ---- the poses ----
const curve = (K, s, o) => {
  // K: rows of [s, a, b, c], smooth through the points
  let i = 0;
  while (i < K.length - 2 && s > K[i + 1][0]) i++;
  const p1 = K[i],
    p2 = K[i + 1],
    p0 = K[Math.max(0, i - 1)],
    p3 = K[Math.min(K.length - 1, i + 2)],
    h = p2[0] - p1[0],
    t = (s - p1[0]) / h,
    t2 = t * t,
    t3 = t2 * t;
  for (let k = 1; k < 4; k++) {
    const m1 = i ? ((p2[k] - p0[k]) / (p2[0] - p0[0])) * h : (p2[k] - p1[k]) * 1,
      m2 = i < K.length - 2 ? ((p3[k] - p1[k]) / (p3[0] - p1[0])) * h : (p2[k] - p1[k]) * 1;
    o[k - 1] = (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2[k] + (t3 - t2) * m2;
  }
  return o;
};
const cv = [0, 0, 0],
  TAU = Math.PI * 2;
export const stride = (v) => lerp(0.72 + 0.5 * v, 1.32 + 0.35 * v, smooth(1.7, 3, v));
const PW = new Float64Array(NP),
  PRn = new Float64Array(NP);
function base(P) {
  P.fill(0);
  P[PX + 1] = 0.935;
  P[EO] = P[EO + 1] = 0.35;
  set(P, F[0], 0.12, 0, 0.13, 0, 8, 0);
  set(P, F[1], -0.12, 0, 0.11, 0, -8, 0);
  P[KS] = P[KS + 1] = 0.12;
  set(P, LH, 0.27, -0.27, 0.06);
  set(P, RH, -0.27, -0.27, 0.06);
  set(P, GG, -0.5, 0.03, 0.1, 30);
}
function walk(P, A, v) {
  base(P);
  const p = A.g,
    L = stride(v) * A.sl,
    am = 0.75 + 0.5 * A.k3, // some roll more in the hips than others
    st = A.k2 * 7, // and some stoop
    D = 0.61,
    S = D * L,
    zT = S * 0.5 + 0.12,
    z0 = zT - S,
    sw = Math.cos(TAU * p),
    sh = Math.cos(TAU * (p - 0.03)), // the shoulders come a little after the hips, the rifle after the shoulders
    rf = Math.cos(TAU * (p - 0.1));
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1,
      q = (p + i * 0.5) % 1,
      f = F[i];
    let y = 0,
      z,
      a,
      t = 0;
    if (q < D) {
      const u = q / D;
      z = zT - S * u;
      a = u < 0.14 ? -17 * (1 - u / 0.14) : 44 * Math.pow(clamp((u - 0.55) / 0.45, 0, 1), 1.6);
      y = a < 0 ? Math.sin(-a * D2R) * 0.17 : 0;
      t = Math.max(0, a);
    } else {
      const u = (q - D) / (1 - D);
      curve(
        [
          [0, z0, 0, 44],
          [0.22, z0 + 0.12 * L, 0.07, 58],
          [0.55, 0.14, 0.075, 22],
          [0.85, zT + 0.01, 0.075, -14],
          [1, zT, 0.05, -17],
        ],
        u,
        cv,
      );
      [z, y, a] = cv;
      t = 44 * Math.max(0, 1 - u * 4);
    }
    set(P, f, s * 0.085, y, z, a, s * 6, t);
  }
  P[PX] = 0.028 * am * Math.sin(TAU * (p - 0.05));
  P[PX + 1] = 0.917 + 0.016 * Math.cos(2 * TAU * (p - D / 2));
  set(P, PR, 3 + st * 0.3 + A.acc * 4, -8 * am * sw, 4.4 * am * Math.sin(TAU * p));
  set(P, SP, 4 + st + 1.2 * Math.cos(2 * TAU * (p - 0.12)), 17 * am * sh, -6 * am * Math.sin(TAU * (p - 0.03)));
  set(P, HD, 4 + A.lookP + 1.4 * Math.cos(2 * TAU * (p - 0.16)), A.look + 2 * sh, -1.6 * am * Math.sin(TAU * p));
  P[EO] = 0.28 + 0.2 * A.k3;
  P[EO + 1] = 0.45 - 0.2 * A.k3;
  if (A.k1 < 0.5) set(P, GP, -0.09 + 0.014 * rf, -0.1 + 0.014 * Math.cos(2 * TAU * (p - 0.08)), 0.235), set(P, GR, 48 - 9 * am * rf, 30 + 3 * Math.sin(2 * TAU * p), -8 + 3 * rf);
  else set(P, GP, -0.1 + 0.014 * rf, -0.03 + 0.014 * Math.cos(2 * TAU * (p - 0.08)), 0.24), set(P, GR, 55 - 9 * am * rf, -28 + 3 * Math.sin(2 * TAU * p), 6 + 3 * rf);
}
function run(P, A, v) {
  base(P);
  const p = A.g,
    L = stride(v) * A.sl,
    am = 0.8 + 0.4 * A.k2,
    k = clamp((v - 2.6) / 3, 0, 1),
    S = Math.min(0.43 * L, 0.86),
    D = S / L,
    zT = 0.35 + 0.03 * k,
    z0 = zT - S,
    sw = Math.cos(TAU * (p - 0.03)),
    up = lerp(0.75, 1.12, k),
    rf = Math.cos(TAU * (p - 0.09)); // the rifle lags behind the shoulders
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1,
      q = (p + i * 0.5) % 1,
      f = F[i];
    let y = 0,
      z,
      a,
      t = 0;
    if (q < D) {
      const u = q / D;
      z = zT - S * u;
      a = u < 0.12 ? -6 * (1 - u / 0.12) : 54 * Math.pow(clamp((u - 0.42) / 0.58, 0, 1), 1.5);
      y = a < 0 ? Math.sin(-a * D2R) * 0.17 : 0;
      t = Math.max(0, a) * 0.9;
    } else {
      const u = (q - D) / (1 - D);
      curve(
        [
          [0, z0, 0, 54],
          [0.14, z0 - 0.09, 0.13 * up, 82],
          [0.36, -0.3, 0.33 * up, 98],
          [0.58, 0.1, 0.32 * up, 58],
          [0.78, 0.42, 0.25 * up, 12],
          [0.92, zT + 0.1, 0.09, -8],
          [1, zT, 0.018, -6],
        ],
        u,
        cv,
      );
      [z, y, a] = cv;
      t = 49 * Math.max(0, 1 - u * 4);
    }
    set(P, f, s * 0.062, y, z, a, s * 4, t);
  }
  const bob = Math.cos(2 * TAU * (p - D / 2 - 0.02)),
    lean = lerp(9, 15, k) + A.k2 * 7;
  P[PX] = 0.018 * am * Math.sin(TAU * p);
  P[PX + 1] = 0.888 - 0.032 * bob - A.k2 * 0.02;
  P[PX + 2] = 0.02;
  set(P, PR, lean * 0.6 + A.acc * 6, -12 * am * sw, 4.5 * am * Math.sin(TAU * p) + A.turn * 5);
  set(P, SP, lean * 0.75 + 2 * bob, 27 * am * sw, -4.5 * am * Math.sin(TAU * p) + A.turn * 3);
  set(P, HD, 6 + 1.5 * bob + A.lookP * (0.5 + 0.4 * A.kn), A.look * (0.4 + 0.5 * A.kn) + 3 * sw, A.turn * 3 - 1.5 * Math.sin(TAU * p));
  P[KS] = P[KS + 1] = 0.05;
  if (A.k3 < 0.62) {
    // rifle across the chest in both hands, swinging with the shoulders
    const hi = A.k1 > 0.4;
    set(P, GP, -0.07 + 0.045 * rf, (hi ? -0.03 : -0.09) - 0.022 * Math.cos(2 * TAU * (p - D / 2 - 0.1)), 0.245 - 0.015 * rf);
    set(P, GR, 58 + 10 * rf - 6 * sw, (hi ? -30 : 16) + 5 * Math.sin(2 * TAU * p), 5 * rf);
    P[EO] = 0.5 + 0.12 * sw;
    P[EO + 1] = 0.66 - 0.12 * sw;
  } else {
    // rifle in the right hand, left arm pumping
    const r = Math.cos(TAU * (p - 0.02)),
      l = -r;
    set(P, GP, -0.25 + 0.05 * Math.max(0, r), -0.2 + 0.1 * r, 0.12 + 0.19 * r);
    set(P, GR, 14 + 8 * r, 4 - 24 * r, 6);
    P[LW] = 1;
    set(P, LH, 0.235 - 0.07 * l, -0.13 + 0.13 * l, 0.1 + 0.2 * l);
    P[EO] = 0.3;
    P[EO + 1] = 0.3;
  }
}
function move(P, A, v) {
  const k = smooth(1.7, 2.9, v);
  if (k < 1) walk(PW, A, v);
  if (k > 0) run(PRn, A, v);
  if (k <= 0) P.set(PW);
  else if (k >= 1) P.set(PRn);
  else mix(P, PW, PRn, k);
}
function idle(P, A, t) {
  base(P);
  const br = Math.sin(t * (1.6 + 0.5 * A.k3) + A.k1 * 9),
    sh = Math.sin(t * (0.25 + 0.12 * A.k3) + A.k2 * 20),
    s = clamp(sh * 2.2, -1, 1), // the weight rests on the left leg (1) or the right (-1)
    fix = smooth(0.93, 1, Math.sin(t * (0.37 + 0.2 * A.k2) + A.k3 * 30)); // now and then he gets a better hold of the rifle
  P[PX] = 0.045 * s;
  P[PX + 1] = 0.922 - 0.009 * Math.abs(s);
  P[PX + 2] = 0.0;
  set(P, PR, 1 + A.acc * 5, -10 + 4 * s, 4 * s);
  set(P, SP, 5 + 4 * A.k2 + br * 0.9 + 3 * fix, 6 - 5 * s + A.look * 0.3, -5.5 * s);
  set(P, HD, 5 + A.lookP - br * 0.4 + 9 * fix, A.look * (1 - 0.6 * fix), 2 * s);
  // the leg without weight bends, and its heel comes up
  const h0 = Math.max(0, -s) * 9 * A.k3,
    h1 = Math.max(0, s) * 9 * A.k3;
  set(P, F[0], 0.135, 0, 0.2, h0, 10 + 6 * A.k2, h0);
  set(P, F[1], -0.135, 0, 0.05, h1, -22 + 8 * A.k3, h1);
  P[KS] = 0.16 + 0.08 * Math.max(0, -s);
  P[KS + 1] = 0.35;
  if (A.k1 < 0.5) set(P, GP, -0.1 + 0.02 * fix, -0.085 + br * 0.005 + 0.03 * fix, 0.235), set(P, GR, 50 - 8 * fix, 36 - 14 * fix + br, -10 + 10 * fix);
  else set(P, GP, -0.11 + 0.02 * fix, -0.04 + br * 0.005 - 0.03 * fix, 0.235), set(P, GR, 56, -34 + 12 * fix + br, 6 - 14 * fix);
  // small steps while turning on the spot
  const st = A.step;
  if (st > 0.01)
    for (let i = 0; i < 2; i++) {
      const q = Math.max(0, Math.sin(t * 11 + i * Math.PI));
      P[F[i] + 1] += 0.07 * q * st;
      P[F[i] + 3] += 22 * q * st;
    }
}
function aim(P, A, t) {
  base(P);
  const e = clamp(A.pitch / D2R, -15, 80),
    k = A.kick,
    br = Math.sin(t * (1.7 + 0.6 * A.k3) + A.k1 * 9),
    sw = Math.sin(t * 0.7 + A.k2 * 20);
  P[PX] = -0.01 + 0.008 * sw;
  P[PX + 1] = 0.875 - e * 0.0003;
  P[PX + 2] = 0.03 + e * 0.001 - k * 0.012;
  set(P, PR, 5 - e * 0.14 + 2 * A.k2, -34, 0.8 * sw);
  set(P, SP, 13 - e * 0.5 - k * 3.5 + 0.5 * br, 14 - k * 2, 0);
  set(P, HD, 14 - e * 0.95 - k, -5, 13);
  set(P, F[0], 0.13, 0, 0.36, 0, 12, 0);
  set(P, F[1], -0.17, 0, -0.1, 0, -38, 0);
  P[KS] = 0.2;
  P[KS + 1] = 0.45;
  P[AW] = 1;
  P[EO] = 0.12;
  P[EO + 1] = 0.75;
}
function prone(P, A, t) {
  base(P);
  const e = clamp(A.pitch / D2R, -5, 22);
  set(P, PX, 0, 0.14, -0.16);
  set(P, PR, 86, -6, 0);
  set(P, SP, -26 - e * 0.3, 4, 0);
  set(P, HD, 2 - e * 0.8 * (1 - A.kn) + A.lookP * (0.5 + 0.5 * A.kn), A.look * (0.3 + 0.7 * A.kn), 8 - 8 * A.kn);
  set(P, F[0], 0.23, 0.02, -1.09, 112, 28, 26);
  set(P, F[1], -0.3, 0.02, -1.03, 112, -34, 26);
  P[KS] = 2.5;
  P[KS + 1] = 3;
  P[AW] = 1;
  P[EO] = 0.55;
  P[EO + 1] = 0.9;
}
// down behind cover in a trench
function cower(P, A, t) {
  base(P);
  const br = Math.sin(t * 3.4 + A.k1 * 9);
  set(P, PX, 0, 0.4, -0.12);
  set(P, PR, 14, -8, 0);
  set(P, SP, 40 + br, 8, 0);
  set(P, HD, 44, -8, 0);
  set(P, F[0], 0.17, 0, 0.26, 0, 16, 0);
  set(P, F[1], -0.17, 0, -0.02, 38, -10, 38);
  P[KS] = 0.35;
  P[KS + 1] = 0.45;
  set(P, GP, -0.1, -0.02, 0.26);
  set(P, GR, 40, -52, 0);
  P[EO] = P[EO + 1] = 0.15;
}
// What people do besides fighting: m.pose is one of these names. Arm targets are in chest space, metres (x to his left, z ahead).
const both = (P, l, r) => {
  P[LW] = P[RW] = P[GW] = 1; // empty hands. The rifle is left on the ground, or out of sight.
  set(P, LH, ...l);
  set(P, RH, ...r);
};
const sway = (A, t, f = 1.9) => Math.sin(t * f + A.k1 * 9);
const PART = { hips: PX, tilt: PR, spine: SP, head: HD, gun: GP, aim: GR, left: LH, right: RH, free: LW, free2: RW, away: GW, elbows: EO, knees: KS, foot: F[0], foot2: F[1] };
export const GESTURE = {
  wave(P, A, t) {
    idle(P, A, t);
    P[LW] = 1;
    const s = Math.sin(t * 7 + A.k1 * 6);
    set(P, LH, 0.3 + 0.13 * s, 0.5 - 0.03 * Math.abs(s), 0.1);
    set(P, SP, 2, 4, -3 * s);
    set(P, HD, -12, 6, 0);
    P[EO] = 0.9;
  },
  // over here: the whole arm, and he leans into it
  call(P, A, t) {
    idle(P, A, t);
    const s = Math.sin(t * 6 + A.k1 * 6);
    P[LW] = 1;
    set(P, LH, 0.2 - 0.1 * s, 0.2 + 0.24 * s, 0.42 - 0.12 * s);
    set(P, SP, 12 + 4 * s, 10 * s, 0);
    P[PX + 1] = 0.86;
    P[EO] = 0.8;
  },
  point(P, A, t) {
    idle(P, A, t);
    P[LW] = 1;
    set(P, LH, 0.12, 0.13 + 0.008 * sway(A, t), 0.6);
    set(P, SP, 7, -14, 0);
    set(P, HD, 2, 6, 0);
    P[EO] = 0.4;
  },
  cheer(P, A, t) {
    idle(P, A, t);
    const s = Math.max(0, Math.sin(t * 5 + A.k1 * 6));
    P[LW] = 1;
    set(P, LH, 0.24, 0.36 + 0.2 * s, 0.12);
    set(P, SP, -4 - 4 * s, 0, 3);
    set(P, HD, -16, 0, 0);
    P[PX + 1] = 0.91 + 0.03 * s;
    P[EO] = 0.7;
  },
  surrender(P, A, t) {
    base(P);
    const s = sway(A, t, 2.6);
    both(P, [0.3, 0.42 + 0.01 * s, 0.05], [-0.3, 0.43 - 0.01 * s, 0.05]);
    set(P, GG, -0.55, 0.03, 0.55, 65);
    set(P, SP, 3 + s, 0, 0);
    set(P, HD, 8, 5 * s, 0);
    P[EO] = P[EO + 1] = 1.2;
  },
  // both arms around something in front of him. The stage draws what it is.
  carry(P, A, t) {
    A.v > 0.4 ? move(P, A, clamp(A.v, 0.6, 5)) : idle(P, A, t);
    both(P, [0.17, -0.16, 0.36], [-0.17, -0.16, 0.36]);
    set(P, GG, 0, -4, 0, 0);
    P[SP] -= 5;
    P[EO] = P[EO + 1] = 0.35;
  },
  // on one knee, hands busy low in front: the medic, or a man at a hose
  tend(P, A, t) {
    base(P);
    const s = sway(A, t, 3.1),
      q = sway(A, t, 2.3);
    set(P, PX, 0, 0.47, -0.05);
    set(P, PR, 12, -6, 0);
    set(P, SP, 32 + 2 * s, 5 * q, 0);
    set(P, HD, 38, 6 * q, 0);
    set(P, F[0], 0.17, 0, 0.3, 0, 14, 0);
    set(P, F[1], -0.16, 0.02, -0.3, 52, -8, 44);
    P[KS] = 0.3;
    P[KS + 1] = 0.35;
    both(P, [0.12 + 0.05 * q, -0.3 + 0.04 * s, 0.36], [-0.12 + 0.05 * s, -0.3 - 0.04 * s, 0.36]);
    set(P, GG, -0.5, 0.03, -0.1, 20);
    P[EO] = P[EO + 1] = 0.4;
  },
  // on one knee, weapon ready
  kneel(P, A, t) {
    aim(P, A, t);
    P[PX + 1] = 0.52;
    set(P, F[0], 0.14, 0, 0.32, 0, 10, 0);
    set(P, F[1], -0.17, 0.02, -0.28, 52, -12, 44);
  },
  // on one knee with an empty rifle: the left hand goes to the pouch and back to it with a new magazine
  reload(P, A, t) {
    GESTURE.kneel(P, A, t);
    const u = (t * 0.85 + A.k1) % 1,
      k = u < 0.45 ? u / 0.45 : u < 0.8 ? (0.8 - u) / 0.35 : 0, // 0 at the rifle, 1 at the pouch
      e = k * k * (3 - 2 * k),
      s = u > 0.78 && u < 0.88 ? 1 : 0;
    P[AW] = 0;
    P[LW] = 1;
    set(P, GP, -0.09, -0.05 + 0.015 * s, 0.27);
    set(P, GR, 26, -24, 16);
    set(P, LH, -0.01 + 0.18 * e, -0.13 - 0.22 * e + 0.04 * s, 0.34 - 0.18 * e);
    set(P, SP, 20, 4, 0);
    set(P, HD, 16 + A.lookP * 0.7, A.look * 0.8, 0); // but he keeps an eye on it
    P[EO] = 0.5;
    P[EO + 1] = 0.35;
  },
  // on a bench or a load bed
  sit(P, A, t) {
    base(P);
    const s = sway(A, t);
    set(P, PX, 0, 0.44, -0.1);
    set(P, PR, -6, 0, 2 * s);
    set(P, SP, 16 + s, 0, 0);
    set(P, HD, 8 + A.lookP, A.look * 0.6, 0);
    set(P, F[0], 0.15, 0, 0.36, 0, 10, 0);
    set(P, F[1], -0.15, 0, 0.32, 0, -10, 0);
    P[KS] = P[KS + 1] = 0.3;
    set(P, GP, -0.02, -0.2, 0.26);
    set(P, GR, 6, -74, 0);
  },
  // on a motorcycle: hands on the bars, knees against the tank. m.tuck 0 upright to 1 flat over the tank, m.back 1 looks over his shoulder,
  // m.side -1 to 1: how far it leans to the left or right. The bike goes under him, and he stays more upright than it does
  ride(P, A) {
    base(P);
    const k = A.tuck || 0,
      b = A.back || 0,
      s = A.side || 0;
    set(P, PX, -0.07 * s, 0.84 + 0.06 * k, -0.24 - 0.05 * k);
    set(P, PR, 12 + 16 * k, 0, 5 * s);
    set(P, SP, 24 + 20 * k, -24 * b, 9 * s);
    set(P, HD, 4 - 6 * k, -105 * b, 0);
    set(P, F[0], 0.2, 0.33, 0.02, 4, 6, 0);
    set(P, F[1], -0.2, 0.33, 0.02, 4, -6, 0);
    P[KS] = P[KS + 1] = 0.42;
    both(P, [0.33, 0.0 + 0.05 * k, 0.5], [-0.33, 0.0 + 0.05 * k, 0.5]);
    set(P, GG, 0, -4, 0, 0);
    P[EO] = P[EO + 1] = 1;
  },
  // wounded: sits against the wall and holds himself
  hurt(P, A, t) {
    base(P);
    const s = sway(A, t, 2.9);
    set(P, PX, 0, 0.15, -0.22);
    set(P, PR, -22, 6, 4);
    set(P, SP, 20 + 2.5 * s, 4, 6);
    set(P, HD, 6 + 3 * s, -10, 12);
    set(P, F[0], 0.16, 0.06, 0.62, -40, 14, 0);
    set(P, F[1], -0.17, 0.02, 0.3, 0, -10, 0);
    P[KS] = 0.3;
    P[KS + 1] = 0.5;
    both(P, [0.03, -0.24, 0.2], [-0.04, -0.2, 0.2]);
    set(P, GG, -0.5, 0.03, 0.15, 10);
    P[EO] = P[EO + 1] = 0.7;
  },
  // Stands or sits as he is told, and breathes. A.how: { part: numbers }, the parts are in PART. The nine, see nine.js
  stand(P, A, t) {
    base(P);
    P[LW] = P[RW] = P[GW] = 1;
    set(P, GG, 0, -4, 0, 0);
    for (const k in A.how) set(P, PART[k], ...A.how[k]);
    P[SP] += 0.6 * sway(A, t, 1.3);
  },
  // bent low, weapon up, slow steps
  sneak(P, A, t) {
    A.v > 0.3 ? walk(P, A, clamp(A.v, 0.6, 2.4)) : idle(P, A, t);
    P[PX + 1] -= 0.17;
    P[SP] += 20;
    P[HD] -= 2;
    P[KS] += 0.12;
    P[KS + 1] += 0.12;
    set(P, GP, -0.09, 0.02, 0.27);
    set(P, GR, 14, 4, 0);
  },
};
// 0 back, 1 forwards, 2 left side, 3 right side
function buckle(P, A) {
  base(P);
  const d = A.die;
  P[EO] = P[EO + 1] = 0.7;
  if (d === 0) {
    set(P, PX, 0.02, 0.68, -0.16);
    set(P, PR, -16, 10, 4);
    set(P, SP, -16, 8, 5);
    set(P, HD, 4, 10, 8);
    set(P, F[0], 0.14, 0, 0.22, 0, 12, 0);
    set(P, F[1], -0.16, 0, 0.12, 12, -16, 12);
    P[LW] = 0.8;
    set(P, LH, 0.42, 0.12, 0.2);
    set(P, GP, -0.2, 0.0, 0.26);
    set(P, GR, 20, -40, -20);
  } else if (d === 1) {
    set(P, PX, 0, 0.6, 0.12);
    set(P, PR, 26, -10, -4);
    set(P, SP, 28, -8, -5);
    set(P, HD, 62, -12, -6);
    set(P, F[0], 0.13, 0.0, -0.1, 45, 8, 40);
    set(P, F[1], -0.13, 0.02, -0.3, 62, -8, 40);
    P[LW] = 0.7;
    set(P, LH, 0.26, 0.0, 0.34);
    set(P, GP, -0.14, -0.1, 0.28);
    set(P, GR, 30, 30, 10);
  } else {
    const s = d === 2 ? 1 : -1;
    set(P, PX, s * 0.14, 0.62, -0.02);
    set(P, PR, 8, -s * 14, -s * 20);
    set(P, SP, 20, s * 8, -s * 18);
    set(P, HD, 34, 0, -s * 26);
    set(P, F[0], 0.12, 0, 0.14, 8, 10, 8);
    set(P, F[1], -0.12, 0, 0.1, 8, -10, 8);
    P[s > 0 ? LW : RW] = 0.6;
    set(P, LH, 0.36, -0.05, 0.18);
    set(P, RH, -0.36, -0.05, 0.18);
    set(P, GP, -0.1, -0.08, 0.25);
    set(P, GR, 50, 10, 0);
  }
}
function down(P, A) {
  base(P);
  const d = A.die,
    u = A.k1 - 0.5,
    w = A.k2 - 0.5;
  P[LW] = P[RW] = P[GW] = P[FF] = 1;
  if (d === 0) {
    set(P, PX, 0, 0.115, -0.1);
    set(P, PR, -84, 6 * u, 5 * w);
    set(P, SP, 6, 8 * w, 9 * u);
    set(P, HD, -74, 62 * Math.sign(u) * (0.6 + Math.abs(w)), 0);
    set(P, LH, 0.4 + 0.08 * w, 0.02 + 0.36 * u, -0.07);
    set(P, RH, -0.36, -0.12 + 0.3 * w, -0.06);
    P[EO] = P[EO + 1] = 1.6;
    set(P, F[0], 0.17 + 0.14 * w, 0.075, 0.72 - 0.08 * Math.abs(u), 0, 0, 0);
    set(P, F[1], -0.2 + 0.1 * u, 0.075, 0.62 - 0.22 * (w + 0.5), 0, 0, 0);
    P[KS] = 0.6;
    P[KS + 1] = 1.3;
    set(P, GG, -0.62, 0.035, -0.25 + 0.4 * u, 40 + 70 * w);
  } else if (d === 1) {
    set(P, PX, 0, 0.135, 0.06);
    set(P, PR, 88, 6 * u, 6 * w);
    set(P, SP, 2, 6 * w, 9 * u);
    set(P, HD, 84, 68 * Math.sign(w), 0);
    set(P, LH, 0.32, 0.36 + 0.14 * u, 0.09);
    set(P, RH, -0.36, -0.14 + 0.2 * w, 0.1);
    P[EO] = 2.2;
    P[EO + 1] = 2;
    set(P, F[0], 0.16 + 0.1 * u, 0.075, -0.75, 0, 0, 0);
    set(P, F[1], -0.24, 0.075, -0.64 + 0.1 * w, 0, 0, 0);
    P[KS] = 0.3;
    P[KS + 1] = 1.6;
    set(P, GG, -0.45, 0.035, 0.62, 65 + 50 * w);
  } else {
    // on the side, a bit curled up. The legs are along the other way.
    const s = d === 2 ? 1 : -1;
    set(P, PX, s * 0.12, 0.165, 0);
    set(P, PR, 4, -s * 12, -s * 86);
    set(P, SP, 18, s * 10, -s * 2);
    set(P, HD, 26, -s * 8, -s * 98);
    set(P, LH, 0.06, 0.0 + 0.2 * u, 0.36);
    set(P, RH, -0.06, 0.05 + 0.2 * w, 0.36);
    if (s > 0) set(P, LH, 0.12, 0.3, 0.34), set(P, RH, -0.02, -0.02, 0.36);
    else set(P, RH, -0.12, 0.3, 0.34), set(P, LH, 0.02, -0.02, 0.36);
    P[EO] = P[EO + 1] = 0.2;
    set(P, F[0], -s * 0.6, s > 0 ? 0.075 : 0.13, s > 0 ? 0.1 : -0.02, 0, 0, 0);
    set(P, F[1], -s * 0.56, s > 0 ? 0.13 : 0.075, s > 0 ? -0.04 : 0.12, 0, 0, 0);
    set(P, GG, s * 0.5, 0.035, 0.45, 80 * s + 40 * u);
  }
}
const ease = (t) => t * t * (3 - 2 * t);
const Q1 = new Float64Array(NP),
  Q2 = new Float64Array(NP);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Soldiers {
  // everybody in one colour by side, on a plan or in a heat camera (story/clip.js). k: 0 as they are, 1 only that. mul: how bright
  plan(k, foe, own, mul = 1) {
    const U = this.U;
    U.uPlan.value = k;
    if (!foe) return;
    U.uFoe.value.set(foe).multiplyScalar(mul);
    U.uOwn.value.set(own).multiplyScalar(mul);
  }
  constructor(scene, world) {
    this.world = world;
    const d = (this.data = new Float32Array(MAX * N * 3 * 4)),
      t = (this.tex = new T.DataTexture(d, N * 3, MAX, T.RGBAFormat, T.FloatType));
    t.minFilter = t.magFilter = T.NearestFilter;
    t.needsUpdate = true;
    const U = { uB: { value: t }, uPal: { value: palette() }, uN: { value: sharedNoise() }, uPx: { value: 0.004 }, uPlan: { value: 0 }, uOwn: { value: new T.Color() }, uFoe: { value: new T.Color() } },
      near = skinMaterial(U, true),
      far = skinMaterial((this.U = U), false),
      dep = depthMaterial(U);
    this.mesh = [0, 1, 2].map((l) => {
      const g = figure(l),
        m = new T.InstancedMesh(g, l ? far : near, MAX);
      g.setAttribute('aI', (m.info = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)));
      m.info.setUsage(T.DynamicDrawUsage);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.count = 0;
      m.visible = false;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.customDepthMaterial = dep;
      scene.add(m);
      return m;
    });
    this.men = [];
    this.dt = 0;
    this.time = 0;
    this.aimAt = [0, 0, 0];
    this.boom = null;
    this.lines = 720;
    this.up = false; // is there a drone in the air to look at
    this.fr = new T.Frustum();
    this.M = new T.Matrix4();
    this.S = new T.Sphere(new T.Vector3(), 2.2);
    this.Q = new T.Quaternion();
    this.Qt = new T.Quaternion();
    this.V = new T.Vector3();
    this.K = new T.Vector3();
    this.Nn = new T.Vector3();
    const old = scene.onBeforeRender;
    // poses are solved once per picture, with the camera that takes it
    scene.onBeforeRender = (r, s, cam, ...a) => {
      old.call(scene, r, s, cam, ...a);
      const t = r.getRenderTarget();
      if (t) this.lines = clamp(t.height, 600, 1100);
      this.draw(cam);
    };
  }
  // Called by the game step. The heavy work waits for the next picture.
  update(men, dt, drone) {
    this.men = men;
    this.dt += dt;
    this.time += dt;
    if (this.boom) this.boom.t += dt;
    this.up = !!drone.active;
    if (drone.active) for (let i = 0; i < 3; i++) this.aimAt[i] = drone.p[i];
  }
  // a payload went off here: men who fall in this step fall away from it
  blast(p) {
    this.boom = { p: [p[0], p[1], p[2]], t: 0 };
  }
  init(m) {
    const h = (m.x * 12.9898 + m.z * 78.233 + this.men.indexOf(m) * 37.719) * 43758.5453,
      r = rng((Math.abs(h) | 0) + 7),
      A = {
        seed: r(),
        k1: r(),
        k2: r(),
        k3: r(),
        h: 0.955 + r() * 0.085,
        opt: 0,
        P: new Float64Array(NP),
        S: new Float64Array(NP),
        b: 1,
        bd: 0.2,
        key: '',
        g: r(),
        v: 0,
        x: m.x,
        z: m.z,
        yaw: m.yaw,
        look: 0,
        lookT: 0,
        lookW: 0,
        lookP: 0,
        lookQ: 0,
        turn: 0,
        step: 0,
        pitch: 0,
        aimYaw: 0,
        kick: 0,
        burst: m.burst,
        gx: 0,
        gz: 0,
        sx: 1e9,
        sz: 0,
        lie: 0,
        dt: 0,
        die: 0,
        ox: 0,
        oz: 0,
        px: 0,
        pz: 0,
        r,
        sl: 1, // length of his steps
        acc: 0, // leans into a start, back when he stops
        kn: 0,
        know: 0, // s: he has noticed the drone, see knows()
        gl: 0,
        gs: 0,
        gt: 0,
      };
    A.sl = 0.96 + 0.08 * A.k3;
    A.opt = (r() < 0.55 ? O_PACK : r() < 0.7 ? O_FLAT : 0) | (r() < 0.35 ? O_GOG : r() < 0.4 ? O_NVG : 0) | (r() < ((A.seed * 3.7) % 1 < MASK ? 0.55 : 0.26) ? O_GLASS : 0) | (r() < 0.5 ? O_THIGH : 0);
    if ((A.k2 * 7) % 1 < 0.28) A.opt |= O_WHIP;
    return (m.A = A);
  }
  fall(m, A) {
    // which way: away from the blast, or along the run
    const b = this.boom;
    let dx = 0,
      dz = 0,
      f = 0;
    if (b && b.t < 0.2) {
      dx = m.x - b.p[0];
      dz = m.z - b.p[2];
      const l = Math.hypot(dx, dz) || 1;
      f = clamp(1.25 - l * 0.16, 0.25, 0.95);
      dx *= f / l;
      dz *= f / l;
    }
    const c = Math.cos(A.yaw),
      s = Math.sin(A.yaw);
    dx += s * A.v * 0.17;
    dz += c * A.v * 0.17;
    const fw = dx * s + dz * c,
      sd = dx * c - dz * s,
      q = A.r();
    if (Math.hypot(fw, sd) < 0.2) A.die = q < 0.35 ? 0 : q < 0.65 ? 1 : q < 0.83 ? 2 : 3;
    else if (Math.abs(sd) > Math.abs(fw) * 1.1) A.die = sd > 0 ? 2 : 3;
    else A.die = fw > 0 ? (q < 0.75 ? 1 : sd > 0 ? 2 : 3) : q < 0.8 ? 0 : sd > 0 ? 2 : 3;
    if (m.trench) dx = dz = 0;
    A.px = dx;
    A.pz = dz;
    A.dt = 0;
    A.S.set(A.P);
    A.turnTo = 0;
    if (m.trench) {
      // there is only room along the trench: find the direction where the floor goes on
      const a = A.die < 2 ? A.yaw : A.yaw + Math.PI / 2,
        w = this.world;
      let best = 1e9,
        dir = 0;
      for (let k = 0; k < 12; k++) {
        const q = (k / 12) * Math.PI,
          x = Math.sin(q),
          z = Math.cos(q);
        let h = 0;
        for (const e of [-0.9, -0.5, 0.5, 0.9]) h += w.height(m.x + x * e, m.z + z * e);
        if (h < best) {
          best = h;
          dir = q;
        }
      }
      if (Math.cos(dir - a) < 0) dir += Math.PI;
      A.turnTo = wrap(dir - a);
      A.nx = A.nz = 0;
    }
  }
  // Has he noticed the drone, or is he about to fire at it? Only what the game already keeps is read here. Those it says nothing about
  // have not. Ours never look at it. gun: threats.engage(), gap: watch.js and gaps.js, hears: sentry() in block9.js, air and spook:
  // front.js and units.js, sg: the man with the shotgun.
  knows(m, A) {
    if (!this.up || m.own || !m.alive) return false;
    if (this.wits.knows(m)) return true;
    const u = m.nest || m,
      g = u.gun,
      l = u.gap && u.gap.guns;
    let k = false;
    if (g) {
      // seen grows for as long as he has the drone in sight
      k = g.seen > A.gs || (g.last !== A.gl && m.sees);
      A.gs = g.seen;
      A.gl = g.last;
    }
    if (l)
      for (const e of l)
        if (e.who === u && e.s && e.s.t !== A.gt) {
          A.gt = e.s.t;
          k = true;
        }
    if (k || (m.sg && m.sg.s > 0)) return true;
    if (m.nest) return false;
    if (m.act) return !!m.act.hears;
    if (m.squad) return m.air > 0 || !!m.spook;
    return m.s === 'aim' || !!(m.sees && (m.spook || (!m.goal && m.s !== 'idle' && m.s !== 'walk')));
  }
  step(m, A, dt) {
    const w = this.world;
    // real movement since the last picture
    const mx = m.x - A.x,
      mz = m.z - A.z,
      dist = Math.hypot(mx, mz);
    A.x = m.x;
    A.z = m.z;
    if (dt > 0) {
      // a jump or a long gap says nothing about speed, use what the state says
      const jump = dist > 2 + dt * 8 || !A.key,
        run = m.pose === 'run' || m.s === 'charge',
        v = jump ? (run ? (m.s === 'walk' ? 1.3 : m.sp || 4) : 0) : dist / dt;
      const was = A.v;
      A.v += (Math.min(v, 7) - A.v) * (jump ? 1 : Math.min(1, dt * 9));
      A.acc += ((jump ? 0 : clamp((A.v - was) / dt / 6, -1, 1)) - A.acc) * Math.min(1, dt * 8);
    }
    // ground slope under him, only looked up again after half a metre
    if (Math.hypot(m.x - A.sx, m.z - A.sz) > 0.5) {
      A.sx = m.x;
      A.sz = m.z;
      const e = 0.35;
      A.nx = clamp((w.height(m.x + e, m.z) - w.height(m.x - e, m.z)) / (2 * e), -0.7, 0.7);
      A.nz = clamp((w.height(m.x, m.z + e) - w.height(m.x, m.z - e)) / (2 * e), -0.7, 0.7);
    }
    const s = m.alive ? m.pose || m.s : 'dead',
      mv = s === 'charge' || s === 'dash' || s === 'run' || s === 'walk',
      key = s === 'dead' ? 'dead' : GESTURE[s] ? s : mv && A.v > 0.25 ? 'move' : mv ? (A.key === 'move' ? 'move' : 'idle') : s === 'prone' && m.trench ? 'cower' : s;
    // body turns smoothly, whatever the game does with the heading
    const dy = wrap(m.yaw - A.yaw),
      rate = key === 'aim' || key === 'kneel' ? 9 : 12;
    if (m.alive) {
      const st = clamp(dy * Math.min(1, dt * rate), -dt * 9, dt * 9);
      A.yaw = wrap(A.yaw + st);
      const tr = dt > 0 ? st / dt : 0;
      A.turn += (clamp(-tr * 0.6, -1.5, 1.5) * (A.v > 2 ? 1 : 0) - A.turn) * Math.min(1, dt * 6);
      A.step += ((Math.abs(tr) > 0.5 && !mv ? 1 : 0) - A.step) * Math.min(1, dt * 10);
    }
    const c = Math.cos(A.yaw),
      n = Math.sin(A.yaw);
    A.gx = A.nx * c - A.nz * n;
    A.gz = A.nx * n + A.nz * c;
    if (key === 'move' || key === 'carry' || key === 'sneak') A.g = (A.g + Math.min(dist, 2) / A.h / A.sl / stride(clamp(A.v, 0.6, 6.4))) % 1;
    // eyes wander, faster when alert
    A.lookT -= dt;
    if (A.lookT < 0) {
      A.lookT = 0.8 + A.r() * 2.6;
      A.lookW = (A.r() - 0.5) * 110;
      A.lookQ = (A.r() - 0.7) * 16;
    }
    // his head follows the drone only when he has noticed it: the pilot reads that from him
    if (dt > 0) {
      const was = A.know > 0;
      A.know = this.knows(m, A) ? 0.5 : this.up ? Math.max(0, A.know - dt) : 0;
      A.kn += ((A.know > 0 ? 1 : 0) - A.kn) * Math.min(1, dt * 4); // the whole neck turns, not only the eyes
      if (was && A.know <= 0) A.lookT = 0; // looks somewhere else
    }
    if (A.know > 0 && m.alive) {
      const at = this.wits.knows(m) && !m.wit.see ? m.wit.at : this.aimAt, // where he thinks it is
        dx = at[0] - m.x,
        dy = at[1] - m.y - 1.6,
        dz = at[2] - m.z,
        d = Math.hypot(dx, dz);
      if (d < 55) {
        A.lookW = clamp(wrap(Math.atan2(dx, dz) - A.yaw) / D2R, -72, 72);
        A.lookQ = clamp((-Math.atan2(dy, d) / D2R) * 0.85, -48, 5);
      }
    }
    A.look += (A.lookW - A.look) * Math.min(1, dt * 3.5);
    A.lookP += (A.lookQ - A.lookP) * Math.min(1, dt * 3.5);
    // aim direction
    if (key === 'aim' || key === 'prone' || key === 'kneel') {
      // at another man, at the drone if he has noticed it, or level over the ground
      const g = m.tgt && (m.own || m.squad || m.act) ? m.tgt : null,
        t = this.aimAt,
        p = g ? Math.atan2(g.y - m.y - 0.42, Math.hypot(g.x - m.x, g.z - m.z)) : A.know > 0 ? Math.atan2(t[1] - m.y - 1.42, Math.hypot(t[0] - m.x, t[2] - m.z)) : 0,
        q = Math.min(1, dt * (g || A.know > 0 ? 10 : 3));
      const flat = key === 'prone';
      A.pitch += ((flat ? clamp(p, -0.05, 0.3) : clamp(p, -0.4, 1.35)) - A.pitch) * q;
      A.yawA = (A.yawA || 0) + ((flat ? 0 : clamp(wrap(m.yaw - A.yaw), -0.6, 0.6)) - (A.yawA || 0)) * q;
    }
    A.tuck = m.tuck;
    A.back = m.back;
    A.side = m.side;
    if (m.burst !== A.burst) {
      A.burst = m.burst;
      A.kick = 1;
    }
    A.kick *= Math.exp(-dt * 16);
    if (key !== A.key) {
      if (key === 'dead') this.fall(m, A);
      else if (A.key) {
        A.S.set(A.P);
        A.b = 0;
        A.bd = key === 'prone' ? 0.42 : A.key === 'prone' ? 0.45 : key === 'cower' || A.key === 'cower' ? 0.3 : 0.24;
      } else A.b = 1;
      const first = !A.key;
      A.key = key;
      if (first && key === 'dead') A.dt = 9;
    }
    const P = A.P,
      t = this.time;
    if (key === 'dead') {
      const u = (A.dt += dt);
      if (u - dt > 1.6 && A.done) return;
      A.done = u > 1.6;
      buckle(Q1, A);
      down(Q2, A);
      const T1 = 0.17,
        T2 = 0.57 + 0.12 * A.k3;
      if (u < T1) mix(P, A.S, Q1, 1 - (1 - u / T1) * (1 - u / T1));
      else {
        const q = clamp((u - T1) / (T2 - T1), 0, 1),
          f = q * (0.35 + 0.65 * q), // the body accelerates towards the ground
          l = ease(clamp((u - T1 - 0.06) / (T2 - T1 + 0.08), 0, 1)); // head and arms lag
        mix(P, Q1, Q2, f);
        mix(P, Q1, Q2, l, HD, HD + 3);
        mix(P, Q1, Q2, l, LW, EO);
        mix(P, Q1, Q2, Math.min(1, f * 1.2), GW, F[0]);
        if (u > T2) {
          const e = u - T2,
            b = Math.exp(-e * 9) * Math.sin(e * 17);
          P[SP] += (A.die === 0 ? 7 : -7) * b;
          P[PX + 1] += 0.025 * Math.max(0, b);
          P[HD] += (A.die === 0 ? 10 : -10) * b;
        }
      }
      const k = 1 - Math.pow(1 - clamp(u / 0.7, 0, 1), 2);
      A.ox = A.px * k;
      A.oz = A.pz * k;
      A.oy = A.turnTo * ease(clamp(u / 0.6, 0, 1));
      A.lie = smooth(0.25, 0.6, u);
    } else {
      if (key === 'move') move(Q1, A, clamp(A.v, 0.6, 6.4));
      else if (key === 'aim') aim(Q1, A, t);
      else if (key === 'prone') prone(Q1, A, t);
      else if (key === 'cower') cower(Q1, A, t);
      else if (GESTURE[key]) GESTURE[key](Q1, A, t);
      else idle(Q1, A, t);
      if (A.b < 1) {
        A.b = Math.min(1, A.b + dt / A.bd);
        const e = ease(A.b);
        mix(P, A.S, Q1, e);
        if ((key === 'prone') !== (A.last === 'prone') && A.b < 1) {
          // on the way down or up the knees and hands lead
          const h = Math.sin(e * Math.PI);
          P[KS] += h * 0.3;
          P[KS + 1] += h * 0.3;
          P[F[0] + 1] += h * 0.05;
          P[F[1] + 1] += h * 0.05;
        }
      } else {
        P.set(Q1);
        A.last = key;
      }
      A.lie = smooth(0.6, 0.25, P[PX + 1]) * (key === 'cower' || A.last === 'cower' || GESTURE[key] ? 0 : 1);
    }
    A.yawR = A.yawA || 0;
  }
  draw(cam) {
    const dt = Math.min(this.dt, 1.5);
    this.dt = 0;
    const M = this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.fr.setFromProjectionMatrix(M, cam.coordinateSystem, cam.reversedDepth);
    const e = cam.matrixWorld.elements,
      zoom = cam.projectionMatrix.elements[5],
      l0 = Math.min(95, 34 * Math.max(0.8, zoom)),
      l1 = Math.min(240, 95 * Math.max(0.8, zoom)),
      cnt = [0, 0, 0];
    this.U.uPx.value = 2 / (zoom * this.lines); // height of a pixel in the picture, for each metre away
    let row = 0;
    for (const m of this.men) {
      if (m.gone || m.hide) continue; // hide: somebody draws him closer up, see story/closeup.js
      const A = m.A || this.init(m),
        x = m.x + A.ox,
        z = m.z + A.oz,
        d = Math.hypot(x - e[12], m.y + 1 - e[13], z - e[14]);
      // out of view: keep the state going, but do not draw. Long shadows need a little margin.
      this.S.center.set(x, m.y + 0.9, z);
      this.S.radius = d < 60 ? 7 : 2.5;
      const vis = this.all || this.fr.intersectsSphere(this.S) || d < 6;
      if (!vis && A.key && A.b >= 1 && m.alive) {
        // cheap path: only position, heading and clock
        this.step(m, A, dt);
        continue;
      }
      this.step(m, A, dt);
      if (!vis || row >= MAX) continue;
      const l = this.lod ?? (d < l0 ? 0 : d < l1 ? 1 : 2),
        o = this.mesh[l],
        i = cnt[l]++;
      // where he lies: the ground there, but upstairs it is the floor he stood on
      const y = A.ox || A.oz ? m.y + this.world.height(x, z) - this.world.height(m.x, m.z) : m.y;
      solve(A.P, { gx: A.gx / A.h, gz: A.gz / A.h, lie: A.lie, yaw: A.yawR, pitch: A.pitch, kick: A.kick });
      this.data.set(B, row * N * 12);
      this.Q.setFromAxisAngle(UP, A.yaw + (A.oy || 0));
      if (m.seat) this.Q.copy(m.seat); // sits on something that leans
      if (A.lie > 0 && !m.seat) {
        this.Nn.set(-A.nx, 1, -A.nz).normalize();
        this.Qt.setFromUnitVectors(UP, this.Nn);
        this.Q.premultiply(ID.identity().slerp(this.Qt, A.lie * (m.trench ? 0.4 : 1)));
      }
      M.compose(this.V.set(x, y - 0.012, z), this.Q, this.K.setScalar(A.h));
      o.setMatrixAt(i, M);
      const q = o.info.array;
      q[i * 4] = row;
      q[i * 4 + 1] = A.seed;
      q[i * 4 + 2] = m.own ? 1 : 0;
      q[i * 4 + 3] = A.opt;
      if (m.hold) m.hold(M, this.data, row); // what he carries, see ninethings.js
      row++;
    }
    if (row) {
      this.tex.needsUpdate = true;
      this.mesh.forEach((o, l) => {
        o.count = cnt[l];
        o.visible = cnt[l] > 0;
        if (!cnt[l]) return;
        o.instanceMatrix.needsUpdate = true;
        o.info.needsUpdate = true;
      });
    } else for (const o of this.mesh) o.visible = false;
  }
}
const UP = new T.Vector3(0, 1, 0),
  ID = new T.Quaternion();
// The same man once and for all, as a plain shape: he aims, and what is in his hands is left out (story/closeup.js gives him something
// bigger). opt: the parts he wears. cut: nothing below that height, he stands in something. Returns rows for a Geo, and the matrix of the rifle.
export function still(lod, opt, cut) {
  const g = figure(lod),
    [p, n, a, c] = ['position', 'normal', 'aA', 'aC'].map((k) => g.attributes[k].array),
    I = g.index.array,
    P = new Float64Array(NP),
    o = { p: [], n: [], c: [] },
    v = new T.Vector3(),
    w = new T.Vector3(),
    q = new T.Color(),
    bone = (b, x, y, z, e, k, out) => ((b = b * 12), out.set(out.x + k * (B[b] * x + B[b + 1] * y + B[b + 2] * z + B[b + 3] * e), out.y + k * (B[b + 4] * x + B[b + 5] * y + B[b + 6] * z + B[b + 7] * e), out.z + k * (B[b + 8] * x + B[b + 9] * y + B[b + 10] * z + B[b + 11] * e)));
  aim(P, { pitch: 0, kick: 0, k1: 0.2, k2: 0.3, k3: 0.5 }, 0);
  solve(P, { gx: 0, gz: 0, lie: 0, yaw: 0, pitch: 0, kick: 0 });
  for (let t = 0; t < I.length; t += 3) {
    const T3 = [I[t], I[t + 1], I[t + 2]];
    if (T3.some((i) => a[i * 4] > GUN - 0.5 || (c[i * 4 + 1] && !(opt & c[i * 4 + 1]))) || T3.every((i) => p[i * 3 + 1] < cut)) continue;
    for (const i of T3) {
      const [b, b2, k, m] = a.subarray(i * 4, i * 4 + 4),
        [x, y, z] = p.subarray(i * 3, i * 3 + 3),
        N = n.subarray(i * 3, i * 3 + 3);
      v.set(0, 0, 0);
      w.set(0, 0, 0);
      bone(b, x, y, z, 1, 1 - k, v);
      bone(b, ...N, 0, 1 - k, w);
      if (k) bone(b2, x, y, z, 1, k, v), bone(b2, ...N, 0, k, w);
      w.normalize();
      const leg = b > 12.5 || b < 0.5;
      q.set(PAL[m === CLOTH ? WEAR + (leg ? 1 : 0) : m === SKIN && y > 1.5 && y < 1.64 ? GAIT : m][0]).multiplyScalar(c[i * 4] * 1.14);
      if (m === SKIN && q.r > 0.2) q.multiplyScalar(0.62);
      o.p.push(v.x, v.y, v.z);
      o.n.push(w.x, w.y, w.z);
      o.c.push(q.r, q.g, q.b);
    }
  }
  g.dispose();
  const b = GUN * 12;
  return { ...o, gun: new T.Matrix4().set(...B.subarray(b, b + 12), 0, 0, 0, 1) };
}
