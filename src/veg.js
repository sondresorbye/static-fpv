import * as T from 'three';
import { clamp, lerp, smooth, rng, noise, sharedNoise } from './util.js';
import { clouds } from './look.js';
// Vegetation. Trees and bushes are grown in code (trunk, limbs, twigs, leaf sprays), drawn as real models close to the
// drone and as pictures of the same models further out. world.js decides where trees stand and what they collide with,
// this file decides which species it is and what it looks like.
//
// near  0 .. R0   full model            (InstancedMesh per variant, filled every picture with what the camera sees)
// mid   R0 .. R1  fewer, larger sprays  (same)
// far   R1 ..     impostor, 8 x 3 views (one draw call for every tree on the map, also draws all tree shadows)
// The three levels fade into each other with a screen door pattern over a few metres.
const TAU = Math.PI * 2,
  V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const lin = (h) => {
  const c = new T.Color(h);
  return [c.r, c.g, c.b];
};
export const hash2 = (x, z, k = 0) => {
  const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

// ---------------------------------------------------------------- textures
const CELL = 256,
  GRID = 4,
  LEAF = [84, 99, 52]; // mean leaf colour painted in the atlas, species colour is multiplied in per vertex
const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
// Mipmaps cell by cell. Alpha is scaled at every level so that the same share of each cell passes the alpha test:
// foliage neither thins out nor grows with distance.
export function coverMips(d, W, H, cw, ch, levels, th, srgb = true, first = 1) {
  const mips = [{ data: d, width: W, height: H }],
    nx = W / cw,
    ny = H / ch,
    cov = new Float32Array(nx * ny),
    mean = new Float32Array(nx * ny * 3);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const k = (j * W + i) * 4,
        c = ((j / ch) | 0) * nx + ((i / cw) | 0),
        a = d[k + 3];
      cov[c] += a;
      for (let e = 0; e < 3; e++) mean[c * 3 + e] += d[k + e] * a;
    }
  for (let c = 0; c < nx * ny; c++) {
    for (let e = 0; e < 3; e++) mean[c * 3 + e] /= cov[c] || 1;
    cov[c] /= 255 * cw * ch;
  }
  // colour outside the leaves = mean colour, so that edges get no dark rim
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const k = (j * W + i) * 4;
      if (d[k + 3] < 6) {
        const c = ((j / ch) | 0) * nx + ((i / cw) | 0);
        for (let e = 0; e < 3; e++) d[k + e] = mean[c * 3 + e];
      }
    }
  let s = d,
    w = W,
    h = H;
  const hist = new Uint32Array(256);
  for (let l = first; l < levels; l++) {
    const w2 = l ? w >> 1 : w,
      h2 = l ? h >> 1 : h,
      o = l ? new Uint8Array(w2 * h2 * 4) : d;
    for (let j = 0; l && j < h2; j++)
      for (let i = 0; i < w2; i++) {
        const a = (j * 2 * w + i * 2) * 4,
          b = a + 4,
          c = a + w * 4,
          e = c + 4,
          q = (j * w2 + i) * 4,
          A = s[a + 3] + 1,
          B = s[b + 3] + 1,
          C = s[c + 3] + 1,
          D = s[e + 3] + 1,
          t = A + B + C + D;
        for (let n = 0; n < 3; n++) o[q + n] = (s[a + n] * A + s[b + n] * B + s[c + n] * C + s[e + n] * D) / t;
        o[q + 3] = (t - 4) / 4;
      }
    const cw2 = cw >> l,
      ch2 = ch >> l,
      f = th ? new Uint8Array(o) : o; // unscaled copy goes on to the next level
    for (let cy = 0; th && cy < ny; cy++)
      for (let cx = 0; cx < nx; cx++) {
        const want = cov[cy * nx + cx] * cw2 * ch2;
        if (want < 0.2) continue;
        hist.fill(0);
        for (let j = 0; j < ch2; j++) for (let i = 0; i < cw2; i++) hist[o[((cy * ch2 + j) * w2 + cx * cw2 + i) * 4 + 3]]++;
        let n = 0,
          v = 255;
        for (; v > 1; v--) {
          n += hist[v];
          if (n >= want) break;
        }
        // v becomes the threshold, empty stays empty and solid stays solid
        if (v > 249) continue;
        const T0 = th * 255,
          k = Math.min(6, T0 / v),
          k2 = (255 - T0) / (255 - v);
        for (let j = 0; j < ch2; j++)
          for (let i = 0; i < cw2; i++) {
            const q = ((cy * ch2 + j) * w2 + cx * cw2 + i) * 4 + 3;
            o[q] = o[q] <= v ? o[q] * k : T0 + (o[q] - v) * k2;
          }
      }
    if (l) mips.push({ data: o, width: w2, height: h2 });
    s = f;
    w = w2;
    h = h2;
  }
  const t = new T.DataTexture(d, W, H, T.RGBAFormat);
  t.mipmaps = mips;
  t.generateMipmaps = false;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const rgb = (c, f = 1) => `rgb(${clamp(c[0] * f, 0, 255) | 0},${clamp(c[1] * f, 0, 255) | 0},${clamp(c[2] * f, 0, 255) | 0})`;
// one leaf, base at x,y, pointing along a
function leaf(g, R, x, y, a, l, st, col) {
  const f = 0.62 + R() * 0.62,
    hue = R(),
    c = [col[0] * f * (0.9 + hue * 0.26), col[1] * f, col[2] * f * (1.12 - hue * 0.35)];
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const fold = 0.45 + R() * 0.55; // seen more or less from the side
  g.scale(1, fold);
  g.beginPath();
  if (st === 'lobe') {
    const w = l * 0.36;
    g.moveTo(0, 0);
    for (const s of [1, -1]) {
      const e = [
        [0.18, 0.5],
        [0.3, 0.95],
        [0.42, 0.6],
        [0.56, 1.1],
        [0.68, 0.62],
        [0.82, 0.75],
        [1, 0.05],
      ];
      if (s < 0) e.reverse();
      for (const [u, v] of e) g.lineTo(l * u, s * w * v * (0.85 + R() * 0.3));
    }
  } else {
    const w = l * (st === 'long' ? 0.13 : st === 'round' ? 0.46 : 0.3);
    g.moveTo(0, 0);
    g.quadraticCurveTo(l * 0.35, w * 1.5, l, 0);
    g.quadraticCurveTo(l * 0.35, -w * 1.5, 0, 0);
  }
  g.closePath();
  g.fillStyle = rgb(c);
  g.fill();
  g.clip();
  g.fillStyle = 'rgba(0,0,0,.16)';
  g.fillRect(0, 0, l, l);
  g.strokeStyle = 'rgba(215,220,160,.28)';
  g.lineWidth = Math.max(0.6, l * 0.035);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(l, 0);
  g.stroke();
  g.restore();
}
// a twig growing from x,y along a with leaves on both sides
function spray(g, R, x, y, a, len, o, d = 0) {
  const n = Math.max(3, Math.round(len / o.step));
  let px = x,
    py = y;
  const pts = [];
  for (let i = 1; i <= n; i++) {
    a += (R() - 0.5) * 0.28 + (o.droop || 0) * 0.05 * Math.cos(a);
    const nx = px + (Math.cos(a) * len) / n,
      ny = py + (Math.sin(a) * len) / n;
    g.strokeStyle = o.wood;
    g.lineWidth = Math.max(o.min || 0.8, (o.w || 3) * (1 - (i / n) * 0.75) * (d ? 0.55 : 1));
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(nx, ny);
    g.stroke();
    px = nx;
    py = ny;
    pts.push([px, py, a, i / n]);
  }
  if (d < (o.deep ?? 1))
    for (let i = 0; i < n - 1; i += 1) {
      const p = pts[i];
      if (R() < (o.side ?? 0.75)) {
        const s = i % 2 ? 1 : -1;
        spray(g, R, p[0], p[1], p[2] + s * (0.55 + R() * 0.5), len * (0.62 - p[3] * 0.35) * (0.7 + R() * 0.5), o, d + 1);
      }
    }
  if (o.leaf)
    for (const p of pts) {
      if (d === 0 && (o.deep ?? 1) > 0 && p[3] < 0.3) continue;
      for (const s of [1, -1]) {
        if (R() > (o.dens ?? 0.95)) continue;
        const b = p[2] + s * (0.5 + R() * 0.7);
        if (o.leaf === 'pinna') {
          // compound leaf: a stalk with pairs of leaflets
          const L = o.l * (3.4 + R() * 1.6),
            m = 6 + ((R() * 3) | 0),
            c = Math.cos(b),
            q = Math.sin(b);
          for (let i = 1; i <= m; i++) {
            const t = i / m,
              lx = p[0] + c * L * t,
              ly = p[1] + q * L * t + t * t * L * 0.12;
            for (const u of [1, -1]) leaf(g, R, lx, ly, b + u * 1.25, o.l * (1 - t * 0.25), 'oval', o.col);
          }
        } else if (o.leaf === 'needle') {
          for (let i = 0; i < 9; i++) {
            const e = p[2] + (R() - 0.5) * 2.3,
              f = 0.55 + R() * 0.75,
              l = o.l * (0.7 + R() * 0.5);
            g.strokeStyle = rgb([o.col[0] * f * (0.9 + R() * 0.3), o.col[1] * f, o.col[2] * f]);
            g.lineWidth = o.nw || 1.3;
            g.beginPath();
            g.moveTo(p[0], p[1]);
            g.lineTo(p[0] + Math.cos(e) * l, p[1] + Math.sin(e) * l);
            g.stroke();
          }
        } else leaf(g, R, p[0], p[1], b, o.l * (0.7 + R() * 0.5), o.leaf, o.col);
      }
    }
}
// leaf atlas: even cell = one spray (about 0.8 m), odd cell = a thicket of sprays (about 1.7 m)
const SPRAY = { lobe: 0, pinna: 2, round: 4, needle: 6, bare: 8, brown: 10, long: 12, dry: 14 };
function leafAtlas() {
  const c = canvas(CELL * GRID, CELL * GRID),
    g = c.getContext('2d', { willReadFrequently: true }),
    R = rng(5150);
  const cell = (i, fn) => {
    g.save();
    g.beginPath();
    g.translate((i % GRID) * CELL, ((i / GRID) | 0) * CELL);
    g.rect(4, 4, CELL - 8, CELL - 4);
    g.clip();
    fn();
    g.restore();
  };
  const W = '#54483a',
    st = [
      [SPRAY.lobe, { leaf: 'lobe', l: 38, step: 25, col: LEAF, wood: W, side: 0.8 }],
      [SPRAY.pinna, { leaf: 'pinna', l: 14, step: 31, col: LEAF, wood: W, side: 0.55 }],
      [SPRAY.round, { leaf: 'round', l: 24, step: 19, col: LEAF, wood: W, side: 0.8 }],
      [SPRAY.needle, { leaf: 'needle', l: 25, step: 12, col: LEAF, wood: '#5d4a38', side: 0.8, w: 4 }],
      [SPRAY.bare, { step: 20, wood: '#6d6052', side: 0.95, deep: 2, w: 4.2, min: 1.3 }],
      [SPRAY.brown, { leaf: 'lobe', l: 27, step: 26, col: [128, 92, 54], wood: '#64574a', side: 0.9, deep: 1, dens: 0.42, w: 4 }],
      [SPRAY.long, { leaf: 'long', l: 40, step: 14, col: LEAF, wood: W, side: 0.7, droop: 1 }],
      [SPRAY.dry, { leaf: 'oval', l: 22, step: 24, col: [112, 96, 60], wood: '#6a5c4c', side: 0.9, deep: 1, dens: 0.3, w: 3.4 }],
    ];
  for (const [i, o] of st) {
    cell(i, () => {
      // dark layer first, light layer on top
      if (o.leaf) spray(g, R, 128, 256, -1.57 + 0.1, 205, { ...o, col: o.col.map((v) => v * 0.72) });
      spray(g, R, 128, 256, -1.57, 215, o);
    });
    cell(i + 1, () => {
      const k = 0.52,
        s = { ...o, l: (o.l || 1) * k, step: o.step * k * 1.15, w: 2.4, nw: 1, min: 1 };
      for (let q = 0; q < 13; q++) {
        const a = -1.57 + ((q * 0.618) % 1 - 0.5) * 2.5,
          r = 10 + 70 * ((q * 0.37) % 1),
          f = q < 5 ? 0.7 : 0.85 + R() * 0.25;
        spray(g, R, 128 + Math.cos(a) * r, 214 + Math.sin(a) * r * 1.1, a, 70 + R() * 48, { ...s, col: (o.col || LEAF).map((v) => v * f) });
      }
    });
  }
  const im = g.getImageData(0, 0, c.width, c.height);
  return coverMips(new Uint8Array(im.data.buffer), c.width, c.height, CELL, CELL, 7, 0.4);
}
// tileable noise
function tn(x, y, px, py, s) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, y - j),
    h = (a, b) => hash2(((a % px) + px) % px, ((b % py) + py) % py, s);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
}
// r = furrowed bark, g = birch, b = split wood
function barkTex() {
  const N = 128,
    d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = i / N,
        y = j / N,
        wx = x + 0.05 * (tn(x * 4, y * 5, 4, 5, 1) - 0.5),
        a = Math.abs(tn(wx * 9, y * 4, 9, 4, 2) * 2 - 1),
        b = Math.abs(tn(wx * 19, y * 8, 19, 8, 3) * 2 - 1),
        n = tn(x * 32, y * 32, 32, 32, 4),
        f = clamp(0.16 + 0.62 * Math.pow(a, 0.7) + 0.26 * b + 0.2 * (n - 0.5), 0, 1),
        bl = tn(x * 5, y * 13, 5, 13, 5),
        fl = tn(x * 7, y * 44, 7, 44, 6),
        bi = clamp(0.9 - smooth(0.68, 0.8, bl) * 0.72 - smooth(0.72, 0.84, fl) * 0.4 + 0.16 * (n - 0.5), 0.05, 1),
        sp = clamp(0.5 + 0.45 * (tn(x * 26, y * 2, 26, 2, 7) - 0.5) + 0.3 * (n - 0.5), 0, 1),
        k = (j * N + i) * 4;
      d[k] = f * 255;
      d[k + 1] = bi * 255;
      d[k + 2] = sp * 255;
      d[k + 3] = 255;
    }
  const t = new T.DataTexture(d, N, N);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- growing
// Everything below is in metres for a tree of the nominal height H, base at the origin.
class Mesh {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.a = []; // light that gets in, kind (0 1 2 bark, 3 leaf), how loose it hangs, random
    this.i = [];
  }
  vert(x, y, z, nx, ny, nz, u, v, c, o, k, f, r) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.u.push(u, v);
    this.c.push(c[0], c[1], c[2]);
    this.a.push(o, k, f, r);
    return this.p.length / 3 - 1;
  }
  // pts: [x,y,z,r,occ]
  tube(pts, sides, kind, col, flex = 0) {
    const m = pts.length,
      t = V3(),
      a = V3(),
      b = V3(),
      ref = V3(),
      rep = Math.max(1, Math.round((pts[0][3] * TAU) / 0.55));
    let v = 0,
      row = -1;
    for (let i = 0; i < m; i++) {
      const p = pts[i],
        q = pts[Math.min(m - 1, i + 1)],
        o = pts[Math.max(0, i - 1)];
      t.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize();
      if (!i) ref.set(Math.abs(t.y) > 0.9 ? 1 : 0, Math.abs(t.y) > 0.9 ? 0 : 1, 0);
      a.crossVectors(t, ref).normalize();
      b.crossVectors(a, t).normalize();
      ref.copy(b);
      if (i) v += Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) / 0.9;
      const s = this.p.length / 3,
        f = flex * (i / (m - 1));
      for (let k = 0; k <= sides; k++) {
        const e = (k / sides) * TAU,
          c = Math.cos(e),
          d = Math.sin(e),
          nx = a.x * c + b.x * d,
          ny = a.y * c + b.y * d,
          nz = a.z * c + b.z * d;
        this.vert(p[0] + nx * p[3], p[1] + ny * p[3], p[2] + nz * p[3], nx, ny, nz, (k / sides) * rep, v, col, p[4] ?? 1, kind, f, 0.5);
      }
      if (row >= 0)
        for (let k = 0; k < sides; k++) this.i.push(row + k, s + k, row + k + 1, row + k + 1, s + k, s + k + 1);
      row = s;
    }
  }
  // spray card: grows from b along u, r across. n = soft normal
  card(b, u, r, w, h, cell, n, c, o, f, rnd, bend = 0) {
    const cx = cell % GRID,
      cy = (cell / GRID) | 0,
      e = 3 / CELL,
      x0 = (cx + e) / GRID,
      x1 = (cx + 1 - e) / GRID,
      y0 = (cy + 1 - e * 0.3) / GRID,
      y1 = (cy + e) / GRID,
      s = this.p.length / 3,
      flip = rnd > 0.5;
    const U0 = flip ? x1 : x0,
      U1 = flip ? x0 : x1;
    w *= 0.5;
    // the outer end gets a little more light than the base
    this.vert(b.x - r.x * w, b.y - r.y * w, b.z - r.z * w, n.x, n.y, n.z, U0, y0, c, o * 0.8, 3, f * 0.5, rnd);
    this.vert(b.x + r.x * w, b.y + r.y * w, b.z + r.z * w, n.x, n.y, n.z, U1, y0, c, o * 0.8, 3, f * 0.5, rnd);
    this.vert(b.x + r.x * w + u.x * h, b.y + r.y * w + u.y * h - bend, b.z + r.z * w + u.z * h, n.x, n.y, n.z, U1, y1, c, o, 3, f, rnd);
    this.vert(b.x - r.x * w + u.x * h, b.y - r.y * w + u.y * h - bend, b.z - r.z * w + u.z * h, n.x, n.y, n.z, U0, y1, c, o, 3, f, rnd);
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  build() {
    const g = new T.BufferGeometry(),
      F = (a, n) => new T.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.p, 3));
    g.setAttribute('normal', F(this.n, 3));
    g.setAttribute('uv', F(this.u, 2));
    g.setAttribute('color', F(this.c, 3));
    g.setAttribute('aV', F(this.a, 4));
    g.setIndex(this.i);
    return g;
  }
}
// directions used to find how much light reaches a point inside the crown
const DIRS = [[0, 1, 0, 1.5]];
for (let i = 0; i < 5; i++) DIRS.push([Math.cos((i * TAU) / 5) * 0.72, 0.69, Math.sin((i * TAU) / 5) * 0.72, 1]);
for (let i = 0; i < 6; i++) DIRS.push([Math.cos((i * TAU) / 6 + 0.4) * 0.99, 0.1, Math.sin((i * TAU) / 6 + 0.4) * 0.99, 0.6]);
for (let i = 0; i < 4; i++) DIRS.push([Math.cos((i * TAU) / 4 + 0.2) * 0.8, -0.6, Math.sin((i * TAU) / 4 + 0.2) * 0.8, 0.25]);
const DSUM = DIRS.reduce((a, d) => a + d[3], 0);
function light(lobes, x, y, z, k, out) {
  let s = 0,
    bx = 0,
    by = 0,
    bz = 0;
  for (const d of DIRS) {
    let c = 0;
    for (const l of lobes) {
      // ray against the lobe, squeezed to a sphere
      const px = (l.x - x) / l.r,
        py = (l.y - y) / (l.r * l.f),
        pz = (l.z - z) / l.r,
        dy = d[1] / l.f,
        A = d[0] * d[0] + dy * dy + d[2] * d[2],
        t = (px * d[0] + py * dy + pz * d[2]) / A,
        q = px * px + py * py + pz * pz - t * t * A;
      if (q > 1) continue;
      const w = Math.sqrt((1 - q) / A),
        a = Math.max(0, t - w),
        b = t + w;
      if (b > a) c += (b - a) * l.r;
    }
    const e = Math.exp(-c * k) * d[3];
    s += e;
    bx += d[0] * e;
    by += d[1] * e;
    bz += d[2] * e;
  }
  out.set(bx, by + 0.25 * s, bz);
  if (out.lengthSq() < 1e-6) out.set(0, 1, 0);
  out.normalize();
  return clamp((s / DSUM) * 1.12, 0.05, 1);
}
const BARK = { grey: '#6a6156', dark: '#544a3f', birch: '#b9b4a8', pine: '#6b5646', pineTop: '#86684f', pale: '#7f776a', wood: '#a58f6c', char: '#5b5146' };
// o: H height, R crown radius, cb crown base (share of H), env(t) crown width over its height, n lobes, lr lobe size,
// fl lobe flatness, cards leaf sprays on the near model, sz spray size in m, st spray style, tr trunk radius/H
function grow(o, seed, summer) {
  const R = rng(seed),
    H = o.H,
    hi = new Mesh(),
    lo = new Mesh(),
    lobes = [],
    bark = lin(o.bark || BARK.grey),
    kind = o.kind || 0,
    tmp = V3(),
    N = V3(),
    asymA = R() * TAU,
    asym = o.asym ?? 0.22,
    topY = H * (o.top ?? 0.93);
  // trunk line: straight where the collider is, more crooked higher up
  const b1 = R() * TAU,
    b2 = R() * TAU,
    crook = (o.crook ?? 0.05) * H;
  const axis = (y) => {
    const t = clamp(y / H, 0, 1),
      k = smooth(0.12, 1, t) * crook;
    return [Math.cos(b1) * k * Math.sin(t * 4.5) + Math.cos(b2) * k * t, Math.sin(b1) * k * Math.sin(t * 4.5) + Math.sin(b2) * k * t];
  };
  const tr = (y) => {
    const t = clamp(y / topY, 0, 1);
    if (o.blunt) return o.tr * H * (0.92 - 0.34 * t) * (1 + 0.55 * Math.exp((-y / H) * 26)); // blown off, still thick at the top
    return o.tr * H * (Math.pow(1 - t, o.tp ?? 0.75) * 0.86 + 0.04) * (1 + 0.55 * Math.exp((-y / H) * 26));
  };
  // foliage masses
  const env = o.env;
  for (let i = 0, tries = 0; i < o.n && tries < 900; tries++) {
    const t = o.strat ? (i + R()) / o.n : R(),
      e = env(t),
      a = R() * TAU,
      wob = 1 + asym * Math.cos(a - asymA) + 0.36 * (noise(seed + a * 1.1, t * 3 + seed) - 0.5),
      r = o.R * o.lr * (0.65 + R() * 0.7) * (0.6 + 0.4 * e),
      y = H * (o.cb + (1 - o.cb) * t),
      q = Math.pow(R(), o.hollow ?? 0.55) * Math.max(0, o.R * e * wob - r * 0.7),
      c = axis(y),
      l = { x: c[0] + Math.cos(a) * q, z: c[1] + Math.sin(a) * q, y: clamp(y, H * o.cb + r * o.fl * 0.8, H - r * o.fl * 0.75), r, f: o.fl, q, a };
    if (o.cut && o.cut(l, H, R)) continue;
    if (lobes.some((m) => Math.hypot(m.x - l.x, (m.y - l.y) / o.fl, m.z - l.z) < (m.r + l.r) * (o.sep ?? 0.56))) continue;
    lobes.push(l);
    i++;
  }
  const K = o.k ?? 0.42,
    occ = (x, y, z) => light(lobes, x, y, z, K, N);
  // trunk
  if (!o.log) {
    const seg = (n, top) => {
      const p = [];
      for (let i = 0; i <= n; i++) {
        const y = top * Math.pow(i / n, 1.25) - (i ? 0 : 0.35),
          c = axis(y);
        p.push([c[0], y, c[1], tr(Math.max(0, y)), clamp(occ(c[0], Math.max(y, 0.4), c[1]) * 1.05, 0.16, 1)]);
      }
      return p;
    };
    if (o.barkTop) {
      const p = seg(12, topY),
        k = 6;
      hi.tube(p.slice(0, k + 1), 9, kind, bark);
      hi.tube(p.slice(k), 7, kind, lin(o.barkTop));
      const q = seg(6, topY);
      lo.tube(q.slice(0, 4), 5, kind, bark);
      lo.tube(q.slice(3), 4, kind, lin(o.barkTop));
    } else {
      hi.tube(seg(12, topY), o.tr > 0.012 ? 9 : 6, kind, bark);
      lo.tube(seg(6, topY), 5, kind, bark);
    }
  }
  const bk = lin(o.barkTop || o.limb || o.bark || BARK.grey),
    lkind = o.barkTop ? 0 : o.lkind ?? kind;
  // a bent limb from the trunk (or a point) to a target
  const limb = (S, E, r0, r1, up, n) => {
    const p = [],
      L = Math.hypot(E[0] - S[0], E[1] - S[1], E[2] - S[2]),
      mx = lerp(S[0], E[0], 0.5) + (R() - 0.5) * L * 0.16,
      my = lerp(S[1], E[1], 0.5) + L * up,
      mz = lerp(S[2], E[2], 0.5) + (R() - 0.5) * L * 0.16;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        a = (1 - t) * (1 - t),
        b = 2 * t * (1 - t),
        c = t * t,
        j = i && i < n ? L * 0.02 : 0,
        x = S[0] * a + mx * b + E[0] * c + (R() - 0.5) * j,
        y = S[1] * a + my * b + E[1] * c + (R() - 0.5) * j,
        z = S[2] * a + mz * b + E[2] * c + (R() - 0.5) * j;
      p.push([x, y, z, lerp(r0, r1, Math.pow(t, 0.8)), clamp(occ(x, y, z), 0.12, 1)]);
    }
    return p;
  };
  const at = (p, t) => {
    const k = clamp(t, 0, 0.999) * (p.length - 1),
      i = k | 0,
      f = k - i;
    return [0, 1, 2, 3].map((e) => lerp(p[i][e], p[i + 1][e], f));
  };
  const area = lobes.reduce((s, l) => s + l.r * l.r, 0) || 1,
    leafCol = lin(o.col).map((v, i) => (v / lin(`rgb(${LEAF})`)[i]) * [1.08, 0.98, 0.74][i]), // the blue sky light cools the leaves, start warmer
    bare = !summer && !o.ever,
    st = bare ? (o.keep && R() < 2 ? SPRAY.brown : SPRAY.bare) : SPRAY[o.st],
    up = V3(),
    side = V3(),
    out = V3(),
    P = V3();
  const cards = (M, l, n, size, cell, fine, from) => {
    const lj = 0.86 + R() * 0.28,
      yel = (R() - 0.5) * 0.1;
    for (let i = 0; i < n; i++) {
      // even spread over the sphere, mostly on the outside and the top of the mass
      let a, y;
      do {
        a = R() * TAU;
        y = R() * 2 - 1;
      } while (y < -0.25 && R() < (o.under ?? 0.62));
      const q = Math.sqrt(1 - y * y),
        dx = Math.cos(a) * q,
        dz = Math.sin(a) * q,
        d = 0.4 + 0.62 * Math.pow(R(), 0.6);
      P.set(l.x + dx * l.r * d, l.y + y * l.r * l.f * d, l.z + dz * l.r * d);
      const s = size * (0.72 + R() * 0.56);
      out.set(P.x, 0, P.z).normalize();
      up.set(dx + out.x * 0.45 + (R() - 0.5) * 0.9, y * 0.8 + 0.28 + (o.rise ?? 0) + (R() - 0.5) * 0.7, dz + out.z * 0.45 + (R() - 0.5) * 0.9);
      if (o.droop) up.y -= o.droop * (0.4 + R());
      up.normalize();
      side.set(R() - 0.5, (R() - 0.5) * (o.flat ? 0.25 : 1), R() - 0.5);
      side.addScaledVector(up, -side.dot(up)).normalize();
      const w = occ(P.x + up.x * s * 0.4, P.y + up.y * s * 0.4, P.z + up.z * s * 0.4);
      // soft normal: away from the mass, towards where the light comes in
      N.multiplyScalar(0.75).add(tmp.set(dx, y + 0.12, dz).multiplyScalar(0.75));
      tmp.crossVectors(side, up);
      if (tmp.dot(N) < 0) tmp.negate();
      N.addScaledVector(tmp, 0.55).normalize();
      const j = lj * (0.88 + R() * 0.24),
        c = bare ? [j, j * 0.97, j * 0.93] : [leafCol[0] * j * (1 + yel), leafCol[1] * j, leafCol[2] * j * (1 - yel)];
      const base = tmp.copy(P).addScaledVector(up, -s * 0.45);
      M.card(base, up, side, s, s, cell, N, c, w, 1, R(), o.droop ? s * 0.12 : 0);
      if (from && i % fine === 0) from.push([base.x, base.y, base.z]);
    }
  };
  for (const l of lobes) {
    const c = [l.x, l.y - l.r * l.f * 0.35, l.z],
      reach = Math.hypot(l.x - axis(l.y)[0], l.z - axis(l.y)[1]),
      hs = clamp(l.y - reach * (o.ang ?? 0.9) - l.r * 0.3, H * o.cb * (o.ls ?? 0.82), topY * 0.97),
      a = axis(hs),
      r0 = Math.min(tr(hs) * 0.8, 0.02 * H * 0.35 + l.r * 0.045);
    const p = limb([a[0], hs, a[1]], c, r0, 0.018, o.sag ?? 0.12, 5);
    hi.tube(p, 6, lkind, bk, 0.25);
    if (r0 > 0.035) lo.tube([p[0], p[2], p[5]], 4, lkind, bk, 0.25);
    const base = [];
    cards(hi, l, Math.max(4, Math.round((o.cards * l.r * l.r) / area)), o.sz, st + (o.clump || 0), o.fine ?? 5, base);
    cards(lo, l, Math.max(2, Math.round((o.cards * l.r * l.r) / area / 3.2)), o.sz * 1.7, st + 1, 0, null);
    for (const b of base) {
      const s = at(p, 0.45 + R() * 0.5);
      hi.tube(limb(s, b, Math.max(0.012, s[3] * 0.55), 0.006, 0.08, 2), 3, lkind, bk, 0.6);
    }
  }
  // dead twigs and snags: bare branches under and through the crown
  for (let i = 0; i < (o.dead ?? 5); i++) {
    const y = H * lerp(o.deadFrom ?? o.cb * 0.75, 0.9, Math.pow(R(), 1.6)),
      a = R() * TAU,
      c = axis(y),
      L = H * (o.deadL ?? 0.1) * (0.5 + R()),
      e = [c[0] + Math.cos(a) * L, y + L * (0.15 + R() * 0.5), c[1] + Math.sin(a) * L],
      p = limb([c[0], y, c[1]], e, Math.min(tr(y) * 0.5, 0.04), 0.01, -0.05, 3);
    hi.tube(p, 4, lkind, bk, 0.2);
    if (R() < 0.75) {
      up.set(e[0] - c[0], e[1] - y, e[2] - c[1]).normalize();
      side.set(R() - 0.5, R() - 0.5, R() - 0.5);
      side.addScaledVector(up, -side.dot(up)).normalize();
      const m = [0.9, 0.88, 0.84];
      occ(e[0], e[1], e[2]);
      hi.card(P.set(...at(p, 0.55).slice(0, 3)), up, side, 0.9, 0.95, SPRAY.bare, N.clone(), m, 0.8, 0.6, R());
      lo.card(P, up, side, 0.9, 0.95, SPRAY.bare, N.clone(), m, 0.8, 0.6, R());
    }
  }
  const G = { hi, lo };
  if (o.extra) o.extra(G, { R, tr, axis, limb, occ, bk, bark, H, N });
  // extent of what is drawn
  let rad = 0,
    top = 0;
  for (let i = 0; i < hi.p.length; i += 3) {
    rad = Math.max(rad, Math.hypot(hi.p[i], hi.p[i + 2]));
    top = Math.max(top, hi.p[i + 1]);
  }
  let y0 = H,
    y1 = 0,
    cr = 0;
  for (const l of lobes) {
    y0 = Math.min(y0, l.y - l.r * l.f);
    y1 = Math.max(y1, l.y + l.r * l.f);
    cr = Math.max(cr, Math.hypot(l.x, l.z) + l.r * 0.75);
  }
  return {
    o,
    H,
    hi: hi.build(),
    lo: lo.build(),
    rad: rad * 1.01,
    top: top * 1.01,
    tr: tr(1.8),
    // what the props hit
    crown: lobes.length ? { y0, y1, r: cr * 0.9 } : null,
    trunkTop: o.trunkTop ? o.trunkTop : lobes.length ? topY * 0.8 : topY,
  };
}
// long thin splinters where a trunk or limb has been blown off
function splinter(M, R, x, y, z, r, len, n = 7) {
  const c = lin(BARK.wood);
  // most are short, one side is torn long
  const far = R() * TAU;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R() * 0.8,
      q = r * (0.35 + R() * 0.5),
      l = len * (0.18 + 0.3 * R() + 1.1 * Math.pow(0.5 + 0.5 * Math.cos(a - far), 3) * (0.5 + R() * 0.7)),
      w = r * (n > 6 ? 0.2 + R() * 0.16 : 0.42),
      px = x + Math.cos(a) * q,
      pz = z + Math.sin(a) * q,
      j = 0.45 + R() * 0.5,
      k = (R() - 0.35) * 0.14;
    M.tube(
      [
        [px, y - r * 1.5, pz, w, 0.7],
        [px + Math.cos(a) * l * k, y + l * 0.6, pz + Math.sin(a) * l * k, w * 0.62, 0.9],
        [px + Math.cos(a) * l * k * 2.4, y + l, pz + Math.sin(a) * l * k * 2.4, 0.004, 1],
      ],
      n > 6 ? 4 : 3,
      2,
      c.map((v) => v * j),
    );
  }
}
const stubs = (n, long) => (G, t) => {
  const { R, tr, axis, limb, bark, H } = t;
  const top = H * t.top;
  for (let i = 0; i < n; i++) {
    const y = top * (0.35 + 0.6 * R()),
      c = axis(y),
      a = R() * TAU,
      L = long * (0.4 + R()),
      e = [c[0] + Math.cos(a) * L, y + L * (0.2 + R() * 0.7), c[1] + Math.sin(a) * L],
      r = tr(y) * 0.5,
      p = limb([c[0], y, c[1]], e, r, r * 0.55, -0.04, 3);
    for (const M of [G.hi, G.lo]) M.tube(p, M === G.hi ? 6 : 4, 0, bark);
    splinter(G.hi, R, e[0], e[1], e[2], r * 0.55, 0.32, 5);
  }
};
// a tree that has fallen: trunk along x, broken roots, a few branches left
function fallen(G, t) {
  const { R, limb, bark } = t,
    p = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    p.push([lerp(-3.4, 3.4, u), 0.2 + 0.03 * Math.sin(u * 7), 0.1 * Math.sin(u * 5), lerp(0.2, 0.1, u), 0.85]);
  }
  G.hi.tube(p, 9, 0, bark);
  G.lo.tube([p[0], p[4], p[8]], 5, 0, bark);
  for (let i = 0; i < 9; i++) {
    const u = 0.35 + 0.65 * R(),
      x = lerp(-3.4, 3.4, u),
      a = R() * TAU,
      L = 0.5 + R() * 1.1,
      e = [x + 0.6 * L, 0.2 + Math.abs(Math.sin(a)) * L * 0.6, Math.cos(a) * L],
      q = limb([x, 0.2, 0], e, 0.045, 0.012, 0.05, 3);
    G.hi.tube(q, 5, 0, bark);
    G.lo.tube([q[0], q[3]], 3, 0, bark);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU,
      L = 0.35 + R() * 0.4;
    G.hi.tube(limb([-3.3, 0.22, 0], [-3.5 - R() * 0.2, 0.25 + Math.sin(a) * L * (Math.sin(a) < 0 ? 0.4 : 1), Math.cos(a) * L], 0.09, 0.02, 0, 2), 4, 0, bark);
  }
}
// broken branches in a heap
function brush(G, t) {
  const { R, limb, bark } = t;
  for (let i = 0; i < 15; i++) {
    const a = R() * TAU,
      L = 0.6 + R() * 1.2,
      x = (R() - 0.5) * 1.2,
      z = (R() - 0.5) * 1.2,
      e = [x + Math.cos(a) * L, 0.06 + R() * 0.45, z + Math.sin(a) * L],
      q = limb([x, 0.04 + R() * 0.12, z], e, 0.02 + R() * 0.03, 0.008, 0.05, 3);
    G.hi.tube(q, 4, 0, bark);
    if (i < 7) G.lo.tube([q[0], q[3]], 3, 0, bark);
    if (i < 9) {
      const up = V3(Math.cos(a), 0.25, Math.sin(a)).normalize(),
        side = V3(-Math.sin(a), R() - 0.5, Math.cos(a)).normalize();
      for (const M of [G.hi, G.lo]) M.card(V3(...q[1]), up, side, 0.8, 0.95, SPRAY.dry, V3(0, 1, 0), [1, 1, 1], 0.8, 0.3, R());
    }
  }
}
const dome = (t) => Math.pow(Math.sin(Math.PI * clamp(0.13 + t * 0.8, 0, 1)), 0.7),
  egg = (t) => Math.pow(Math.sin(Math.PI * clamp(0.2 + t * 0.77, 0, 1)), 0.8) * (1.06 - t * 0.35),
  column = (t) => Math.pow(clamp(t * 5 + 0.45, 0, 1), 0.7) * Math.pow(1 - t * 0.94, 0.55),
  flatTop = (t) => 0.45 + 0.65 * smooth(0, 0.6, t) - 0.35 * smooth(0.75, 1, t);
const C = {
  oak: '#465c38',
  maple: '#4f6843',
  locust: '#5b7350',
  birch: '#556f49',
  poplar: '#4e6845',
  willow: '#5d7050',
  pine: '#3a4d38',
  bush: '#536944',
  olive: '#57664c',
  hazel: '#4a6039',
};
const oak = { H: 12, R: 4.7, cb: 0.27, env: dome, n: 24, lr: 0.36, fl: 0.72, cards: 1250, sz: 0.98, st: 'lobe', col: C.oak, bark: BARK.dark, tr: 0.0215, asym: 0.26, crook: 0.07, dead: 7, keep: 1 },
  maple = { H: 12, R: 4.1, cb: 0.25, env: egg, n: 24, lr: 0.4, fl: 0.85, cards: 1250, sz: 0.95, st: 'lobe', col: C.maple, bark: BARK.grey, tr: 0.019, asym: 0.14, crook: 0.04, dead: 4 },
  locust = { H: 12, R: 3.9, cb: 0.34, env: flatTop, n: 16, lr: 0.37, fl: 0.58, cards: 760, sz: 1.0, st: 'pinna', col: C.locust, bark: BARK.dark, tr: 0.017, asym: 0.3, crook: 0.1, dead: 9, sep: 0.7, k: 0.3, ang: 1.25 },
  birch = { H: 12, R: 2.7, cb: 0.27, env: egg, n: 22, lr: 0.36, fl: 0.95, cards: 820, sz: 0.85, st: 'round', col: C.birch, bark: BARK.birch, kind: 1, limb: '#5a5048', lkind: 0, tr: 0.0125, asym: 0.18, crook: 0.05, dead: 4, droop: 0.75, k: 0.36, ang: 1.5 },
  poplar = { H: 13, R: 1.85, cb: 0.09, env: column, n: 52, lr: 0.36, fl: 1.7, cards: 1200, sz: 0.8, strat: 1, st: 'round', col: C.poplar, bark: BARK.grey, tr: 0.018, asym: 0.12, crook: 0.012, dead: 3, rise: 1.3, k: 0.5, ang: 2.6, sep: 0.4, hollow: 0.7, deadFrom: 0.3 },
  willow = { H: 11, R: 4.7, cb: 0.2, env: dome, n: 22, lr: 0.38, fl: 0.9, cards: 1150, sz: 1.1, st: 'long', col: C.willow, bark: BARK.dark, tr: 0.024, asym: 0.3, crook: 0.1, dead: 5, droop: 1.25, k: 0.34, ang: 1.3 },
  pine = { H: 14, R: 2.7, cb: 0.55, env: (t) => 0.95 - 0.55 * t * t, n: 17, lr: 0.42, fl: 0.5, cards: 820, sz: 0.8, st: 'needle', col: C.pine, bark: BARK.pine, barkTop: BARK.pineTop, tr: 0.0145, asym: 0.24, crook: 0.03, dead: 13, deadFrom: 0.24, deadL: 0.055, ever: 1, sep: 0.62, ang: 0.35, sag: -0.02, rise: 0.25, k: 0.5 },
  bush = { H: 2.2, R: 1.55, cb: 0.02, env: dome, n: 15, lr: 0.44, fl: 0.8, cards: 260, sz: 0.78, clump: 1, st: 'round', col: C.bush, bark: BARK.grey, tr: 0.012, tp: 1, top: 0.6, asym: 0.3, crook: 0.2, dead: 5, deadL: 0.35, deadFrom: 0.3, k: 0.95, ang: 1.1, fine: 6, ls: 0, sep: 0.5 };
const war = (H, top, n, long, o = {}) => ({
  H,
  R: 1,
  cb: 0.5,
  env: dome,
  n: 0,
  lr: 0.3,
  fl: 1,
  cards: 0,
  sz: 1,
  st: 'dry',
  col: C.oak,
  bark: BARK.char,
  tr: 0.024,
  blunt: 1,
  top,
  crook: 0.05,
  dead: 0,
  trunkTop: H * top,
  extra(G, t) {
    stubs(n, long)(G, { ...t, top });
    const y = H * top,
      c = t.axis(y),
      r = t.tr(y);
    splinter(G.hi, t.R, c[0], y, c[1], r, H * 0.1, 15);
    splinter(G.lo, t.R, c[0], y, c[1], r, H * 0.1, 5);
  },
  ...o,
});
export const VARIANTS = [
  ['oak', { ...oak }, 11],
  ['oak', { ...oak, R: 5.1, cb: 0.22, n: 27, asym: 0.4 }, 23],
  ['oakF', { ...oak, R: 4.2, cb: 0.45, n: 20, cards: 950, fl: 0.8, dead: 10, deadFrom: 0.3, crook: 0.06, tr: 0.019 }, 37],
  ['maple', { ...maple }, 41],
  ['mapleF', { ...maple, R: 3.7, cb: 0.44, n: 20, cards: 950, col: '#556c44', dead: 8, deadFrom: 0.3 }, 53],
  ['locust', { ...locust }, 61],
  ['locust', { ...locust, R: 3.4, cb: 0.28, n: 18 }, 74],
  ['locustF', { ...locust, R: 3.2, cb: 0.47, n: 13, cards: 640 }, 89],
  ['birch', { ...birch }, 97],
  ['birchF', { ...birch, cb: 0.42, R: 2.4, n: 17, cards: 660 }, 103],
  ['poplar', { ...poplar }, 111],
  ['poplar', { ...poplar, R: 1.5, n: 50, cards: 1050 }, 127],
  ['willow', { ...willow }, 131],
  ['pine', { ...pine }, 139],
  ['pine', { ...pine, R: 2.3, cb: 0.6, n: 14, asym: 0.4 }, 149],
  ['pine', { ...pine, R: 3.0, cb: 0.5, n: 20, crook: 0.05 }, 157],
  ['war', war(7, 0.62, 5, 0.9), 163],
  ['war', war(7, 0.8, 7, 1.3, { bark: '#4a4238' }), 173],
  ['war', war(7, 0.45, 3, 1.4), 181],
  // crowns partly shot away: one side and the top are gone, broken limbs stick out
  ['shot', { ...oak, cards: 420, n: 11, R: 4.2, cb: 0.43, dead: 26, deadL: 0.17, deadFrom: 0.3, top: 0.86, asym: 0.5, col: '#54603d', cut: (l, H) => l.y > H * 0.74 || Math.cos(l.a - 1) > 0.25, extra: (G, t) => stubs(8, 1.7)(G, { ...t, top: 0.95 }) }, 191],
  ['shot', { ...locust, cards: 240, n: 7, cb: 0.45, dead: 30, deadL: 0.16, deadFrom: 0.28, top: 0.9, cut: (l, H, R) => R() < 0.35, extra: (G, t) => stubs(7, 1.5)(G, { ...t, top: 0.98 }) }, 197],
  ['bush', { ...bush }, 211],
  ['bush', { ...bush, R: 1.9, H: 2, n: 17, col: C.hazel, st: 'lobe', sz: 0.74 }, 223],
  ['bush', { ...bush, col: C.olive, st: 'long', sz: 0.8, R: 1.5, n: 13 }, 227],
  ['bush', { ...bush, cards: 85, n: 11, st: 'bare', col: '#4d5a30', dead: 22, deadL: 0.42 }, 229],
  // low growth on the forest floor
  ['low', { ...bush, H: 1, R: 1.05, cb: 0, n: 12, cards: 110, sz: 0.5, col: '#4d6338', st: 'round', dead: 2, tr: 0.012, fl: 0.7 }, 233],
  // on the forest floor
  ['stump', { ...war(1, 0.42, 0, 0.1), tr: 0.17, crook: 0.01 }, 239],
  ['log', { ...war(1, 0.4, 0, 0), log: 1, extra: fallen }, 241],
  ['brush', { ...war(1, 0.4, 0, 0), log: 1, extra: brush }, 251],
];
const byName = {};
VARIANTS.forEach((v, i) => (byName[v[0]] = byName[v[0]] || []).push(i));
const LOW = ['bush', 'low', 'stump', 'log', 'brush'];
export const isLow = (v) => !!VARIANTS[v] && LOW.includes(VARIANTS[v][0]);

// ---------------------------------------------------------------- shaders
const LIGHT = /* glsl */ `
float gOcc, gLeaf;
#undef RE_Direct
#undef RE_IndirectDiffuse
void RE_Veg( const in IncidentLight d, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in LambertMaterial m, inout ReflectedLight r ) {
  float nl = dot( n, d.direction ), w = gLeaf * .3;
  float f = max( 0., nl + w ) / ( 1. + w );
  // light that comes through the leaves: strongest when you look towards the sun
  float back = max( 0., dot( -v, d.direction ) );
  vec3 thru = m.diffuseColor * vec3( 1.15, 1.35, .5 ) * gLeaf * ( .16 * max( 0., .4 - nl ) + .8 * back * back * back * back );
  float in_ = smoothstep( .02, .62, gOcc );
  // waxy leaves throw back a little white light
  float sp = gLeaf * .022 * pow( max( 0., dot( n, normalize( v + d.direction ) ) ), 9. );
  r.directDiffuse += d.color * RECIPROCAL_PI * in_ * ( m.diffuseColor * f + thru + sp );
}
void RE_IndVeg( const in vec3 irr, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in LambertMaterial m, inout ReflectedLight r ) {
  r.indirectDiffuse += irr * RECIPROCAL_PI * ( m.diffuseColor + gLeaf * .008 ) * gOcc * ( .35 + .65 * gOcc );
}
#define RE_Direct RE_Veg
#define RE_IndirectDiffuse RE_IndVeg
`;
// A spray of leaves becomes the bare twigs of the same size, in the same picture. Many fall away altogether (that corner of the picture is empty). Pines stay. A few keep brown leaves
const EDGE = '#ifdef ALPHA_TO_COVERAGE\n diffuseColor.a=clamp((diffuseColor.a-alphaTest)/max(fwidth(diffuseColor.a),1e-3)+.5,0.,1.); if(diffuseColor.a<=0.) discard;\n#else\n if(diffuseColor.a<alphaTest) discard;\n#endif',
  // twigs are thinner than a pixel. They cover as much of it as they are wide, or they blink when the picture moves
  THIN = '#ifdef ALPHA_TO_COVERAGE\n if(TW) diffuseColor.a=min(1.,diffuseColor.a*1.3); else diffuseColor.a=clamp((diffuseColor.a-alphaTest)/max(fwidth(diffuseColor.a),1e-3)+.5,0.,1.); if(diffuseColor.a<.11) discard;\n#else\n if(diffuseColor.a<alphaTest) discard;\n#endif';
const TWIGS = `bool toTwigs(inout vec2 uv,float r){ vec2 q=uv*${GRID}., c=floor(q); if((c.y==1.&&c.x>1.)||(c.y==2.&&c.x<2.)) return false; if(r>.42){ uv=vec2(.004,2.004)/${GRID}.; return true; } uv=(fract(q)+vec2(mod(c.x,2.)+(r<.003?2.:0.),2.))/${GRID}.; return true; }
`;
const IGN = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';
const SWAY = /* glsl */ `
vec3 sway(vec3 root,float h,float flex,float rnd){ float ph=root.x*.13+root.z*.17, a=uWind.x;
 vec2 s=vec2(sin(uTime*1.3+ph)+.5*sin(uTime*2.9+ph*1.7),cos(uTime*1.1+ph*1.3))*h*h*.00032*a+uWind.yz*h*h*.0002*a;
 float t=uTime*5.+rnd*40.+ph*9.; return vec3(s.x+flex*sin(t)*.012*a,flex*cos(t*1.3)*.016*a,s.y+flex*cos(t*.8)*.012*a); }`;

// ---------------------------------------------------------------- the system
const SLOT = 40; // metres, search grid for trees near the camera
export class Veg {
  constructor(world) {
    this.w = world;
    this.q = world.q;
    this.summer = world.summer;
    this.wave = { value: new T.Vector4() }; // pressure from a blast: where, how far it has come, how strong
    this.items = []; // {x,y,z,v,sx,sy,yaw,lx,lz,tint}
    this.R0 = 26 * this.q.lod;
    this.R1 = 74 * this.q.lod;
    this.B0 = 15 * this.q.lod; // bushes change earlier
    this.B1 = 46 * this.q.lod;
    this.names = VARIANTS.map((v) => v[0]);
    this.isLow = isLow;
    const t0 = performance.now();
    this.models = VARIANTS.map(([n, o, s]) => grow(o, s, this.summer));
    this.ms = { grow: performance.now() - t0 };
  }
  // Species for a plant of kind k (0 broadleaf, 1 light broadleaf, 2 shrub, 3 pine, 4 shattered) at x,z.
  // Decided by the position alone, so the map's own random sequence is not disturbed.
  species(k, x, z, s, belt, wood, war) {
    const h = hash2(x, z, 1),
      h2 = hash2(x, z, 2),
      pick = (n) => byName[n][(h2 * byName[n].length) | 0];
    if (k === 4) return pick('war');
    if (k === 3) return pick('pine');
    if (k === 2) return wood === 1 ? (h < 0.8 ? pick('low') : pick('bush')) : h < 0.03 ? byName.bush[3] : byName.bush[(h2 * 3) | 0];
    if (war > 0.25 && h < war * 0.5) return pick('shot');
    const g = hash2(x, z, 3);
    if (wood >= 0) return pick(g < 0.12 ? 'birchF' : k === 1 ? (g < 0.7 ? 'locustF' : 'mapleF') : g < 0.6 ? 'oakF' : 'mapleF');
    if (belt >= 0) {
      const t = hash2(belt, 7);
      if (t < 0.3) return g < 0.86 ? pick('poplar') : pick('locust');
      if (t < 0.62) return g < 0.8 ? pick('locust') : pick('oak');
    }
    const valley = Math.abs(z - 170 - 70 * Math.sin(x * 0.004)) < 70;
    if (valley && g < 0.45) return pick('willow');
    if (k === 1) return pick(g < 0.55 ? 'locust' : g < 0.85 ? 'birch' : 'maple');
    return pick(g < 0.42 ? 'oak' : g < 0.75 ? 'maple' : g < 0.9 ? 'birch' : 'locust');
  }
  // Adds a plant of height s and returns what the drone can hit.
  add(v, x, y, z, s, yaw, wood = -1) {
    const m = this.models[v],
      h = hash2(x, z, 5),
      h2 = hash2(x, z, 6),
      h3 = hash2(x, z, 7),
      low = isLow(v),
      sy = s / m.H,
      sx = sy * (0.88 + 0.26 * h),
      lean = low ? 0.05 : h2 > 0.93 ? 0.13 : 0.035,
      la = h3 * TAU,
      lx = Math.cos(la) * lean * h,
      lz = Math.sin(la) * lean * h;
    // tint: lighter and darker, yellower and bluer, from tree to tree
    const b = 0.8 + 0.4 * hash2(x, z, 8),
      u = (hash2(x, z, 9) - 0.5) * 0.11,
      dry = hash2(x, z, 10) > 0.96 ? 0.07 : 0;
    this.items.push({ x, y: y - 0.12, z, v, s, sx, sy, yaw, lx, lz, low, r: Math.max(m.top * sy * 0.5, m.rad * sx) * 1.1, tint: [b * (1 + u + dry), b, b * (1 - u - dry)] });
    const c = m.crown;
    return {
      r: m.tr * sx + 0.02,
      h: m.trunkTop * sy,
      lx,
      lz,
      cr: c && !low ? c.r * sx : 0,
      cy: c ? y + ((c.y0 + c.y1) / 2) * sy : y,
      ch: c ? ((c.y1 - c.y0) / 2) * sy : 0,
    };
  }
  // ---- after every plant is added ----
  build(scene) {
    const I = this.items,
      n = I.length;
    const t0 = performance.now();
    this.leafTex = leafAtlas();
    this.barkTex = barkTex();
    this.ms.tex = performance.now() - t0;
    const mats = (this.mats = new Float32Array(n * 16)),
      cols = (this.cols = new Float32Array(n * 3));
    this.grid = new Map();
    I.forEach((t, i) => {
      const c = Math.cos(t.yaw),
        s = Math.sin(t.yaw);
      mats.set([c * t.sx, 0, -s * t.sx, 0, t.lx * t.sy, t.sy, t.lz * t.sy, 0, s * t.sx, 0, c * t.sx, 0, t.x, t.y, t.z, 1], i * 16);
      cols.set(t.tint, i * 3);
      const k = Math.floor(t.x / SLOT) * 4096 + Math.floor(t.z / SLOT);
      (this.grid.get(k) || this.grid.set(k, []).get(k)).push(i);
    });
    this.uW = { value: V3(1, 0.7, 0.7) };
    this.uSun = { value: V3(0, 1, 0) };
    const mk = (r) => [this.mat3d(1, r[0], r[1]), this.mat3d(0, r[0], r[1])],
      big = mk([this.R0, this.R1]),
      small = mk([this.B0, this.B1]);
    this.near = this.models.map((m, v) => {
      const low = isLow(v);
      return [m.hi, m.lo].map((g, l) => {
        const o = new T.InstancedMesh(g, (low ? small : big)[l], 384); // room for a thick wood: to make it larger in the air costs a jolt
        o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(384 * 3), 3);
        o.instanceMatrix.setUsage(T.DynamicDrawUsage);
        o.instanceColor.setUsage(T.DynamicDrawUsage);
        o.frustumCulled = false;
        o.receiveShadow = true;
        o.castShadow = false;
        o.count = 0;
        o.visible = false;
        scene.add(o);
        return o;
      });
    });
    this.list = this.models.map(() => [[], []]);
    this.ord = [];
    this.fr = new T.Frustum();
    this.pm = new T.Matrix4();
    this.sp = new T.Sphere();
    const old = scene.onBeforeRender;
    scene.onBeforeRender = (r, s, cam, ...a) => {
      old.call(scene, r, s, cam, ...a);
      this.cull(cam);
    };
    this.scene = scene;
  }
  // Moves the borders between the models: a mission with more trees round the drone than the rest of the map asks for less of the full one.
  // a: factor on R0 and B0, b: on R1 and B1
  borders(a = 1, b = 1) {
    if (this.bk === a + ' ' + b) return;
    this.bk = a + ' ' + b;
    const F = (this.R ||= [this.R0, this.R1, this.B0, this.B1]);
    [this.R0, this.R1, this.B0, this.B1] = [F[0] * a, F[1] * b, F[2] * a, F[3] * b];
    this.uRs.forEach((u, i) => u.value.set(i < 2 ? this.R0 : this.B0, i < 2 ? this.R1 : this.B1));
    this.uR4.value.set(this.R0, this.R1, this.B0, this.B1);
  }
  common(s) {
    s.uniforms.uTime = this.w.uni.uTime;
    s.uniforms.uCam = this.w.uni.uCam;
    s.uniforms.uWind = this.uW;
    s.uniforms.uSun = this.uSun;
    s.fragmentShader = s.fragmentShader
      // the edge ramp is centred on the threshold, otherwise fine leaves lose cover with distance
      .replace('#include <alphatest_fragment>', EDGE)
      .replace('#include <lights_lambert_pars_fragment>', '#include <lights_lambert_pars_fragment>\n' + LIGHT)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
  }
  // near and middle distance share these uniforms, so tests can move the borders
  // bare: the same trees after the leaves have fallen, see strip()
  mat3d(near, r0, r1, bare) {
    const m = new T.MeshLambertMaterial({ map: this.leafTex, vertexColors: true, alphaTest: 0.4, side: T.DoubleSide, alphaToCoverage: this.q.msaa > 0 });
    const uR = bare ? r0 : { value: new T.Vector2(r0, r1) };
    if (!bare) (this.uRs ||= []).push(uR); // trees first, then bushes
    m.onBeforeCompile = (s) => {
      this.common(s);
      s.uniforms.uBark = { value: this.barkTex };
      s.uniforms.uR = uR;
      if (bare) s.uniforms.uTwig = { value: this.q.msaa > 0 ? this.thin() : this.leafTex };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec4 aV; uniform float uTime; uniform vec3 uCam,uWind,uSun; uniform vec2 uR; varying vec4 vA; varying vec2 vF;${SWAY}`)
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed=position; vec3 root=instanceMatrix[3].xyz; float sc=length(instanceMatrix[1].xyz); vA=aV; float dc=distance(root,uCam);
           ${near ? 'vF=vec2(1.1,smoothstep(uR.x-3.,uR.x+3.,dc));' : 'vF=vec2(smoothstep(uR.x-3.,uR.x+3.,dc),smoothstep(uR.y-5.,uR.y+5.,dc));'}`,
        )
        .replace(
          '#include <project_vertex>',
          `vec4 wp=instanceMatrix*vec4(transformed,1.); wp.xyz+=sway(root,wp.y-root.y,aV.z,aV.w); vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`,
        )
        // look for shade from beyond the tree's own crown, its own shade is baked in
        .replace(
          '#include <shadowmap_vertex>',
          `#ifdef USE_SHADOWMAP\n worldPosition.xyz+=uSun*step(2.5,aV.y)*min(9.,.36*sc*${'uH'}/max(.35,length(uSun.xz)));\n#endif\n#include <shadowmap_vertex>`.replace('uH', '12.'),
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform sampler2D uBark; varying vec4 vA; varying vec2 vF; ${IGN}`)
        .replace(
          '#include <map_fragment>',
          `float dn=ign(gl_FragCoord.xy); if(dn>=vF.x||dn<vF.y) discard;
           vec4 lf=texture2D(map,vMapUv); vec3 bk=texture2D(uBark,vMapUv).rgb; gLeaf=step(2.5,vA.y); gOcc=vA.x;
           float bv=vA.y<.5?bk.r*1.75:vA.y<1.5?bk.g*1.15:bk.b*1.9;
           diffuseColor=gLeaf>.5?lf:vec4(vec3(bv),1.);`,
        );
      if (!bare) return;
      s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n bool fell=false; if(aV.y>2.5){ fell=toTwigs(vMapUv,aV.w); }').replace('#include <common>', '#include <common>\n' + TWIGS + ' varying float vFell;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\n if(fell&&aV.w>.42) gl_Position=vec4(2.,2.,2.,1.);') // what has fallen is not painted at all
        .replace('vA=aV;', 'vA=aV; vFell=fell?1.:0.; if(fell){ vColor.rgb=vec3(dot(instanceColor.rgb,vec3(.3,.6,.1)))*vec3(.42,.4,.4)*(.7+.4*aV.w); vA.x=mix(vA.x,1.,.35); }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFell; uniform sampler2D uTwig;').replace('vec4 lf=texture2D(map,vMapUv);', 'vec4 lf=vFell>.5?texture2D(uTwig,vMapUv):texture2D(map,vMapUv);')
        .replace(EDGE, THIN.replace('TW', 'vFell>.5'))
        .replace('vec4(vec3(bv),1.);', 'vec4(vec3(bv),1.); if(vFell>.5){ gLeaf=.12; }');
      bare(s);
      clouds(s);
    };
    if (bare) m.userData.cl = 1;
    m.customProgramCacheKey = () => 'veg3d' + near + (bare ? 'bare' : '');
    return m;
  }
  // The pictures of the twigs, where the small ones are as thin as they should be: those of the leaves are made denser, and a twig becomes a blot
  thin() {
    const a = this.leafTex,
      b = a.mipmaps[0];
    return (this.thinTex ||= coverMips(new Uint8Array(b.data), b.width, b.height, CELL, CELL, a.mipmaps.length, 0));
  }
  // Photographs every model from 8 sides and 3 heights. Shape, colour, normals and shade come from the near model.
  // bare: after the leaves have fallen, for strip()
  bake(r, bare) {
    for (const j = this.shots(r, bare); ; ) {
      const s = j.next();
      if (s.done) return s.value;
    }
  }
  // the same, one plant at a time. In between everything is as it was, so that pictures can be drawn
  *shots(r, bare) {
    const t0 = performance.now(),
      F = (this.F = this.q.lod < 0.8 ? 64 : this.q.lod > 1.2 ? 128 : 96),
      AZ = 8,
      EL = 3,
      cols = 2,
      n = this.models.length,
      rows = Math.ceil(n / cols),
      W = cols * AZ * F,
      H = rows * EL * F,
      A = new Uint8Array(W * H * 4),
      B = new Uint8Array(W * H * 4),
      w = AZ * F,
      h = EL * F,
      buf = new Uint8Array(w * h * 4),
      nb = new Uint8Array(w * h * 4),
      rt = new T.WebGLRenderTarget(w, h, { samples: 0, count: 2 }),
      sc = new T.Scene(),
      cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    // two pictures at once: colour + coverage, and normal + how much light gets in
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      glslVersion: T.GLSL3,
      uniforms: { map: { value: this.leafTex }, uBark: { value: this.barkTex } },
      vertexShader: (bare ? TWIGS : '') + 'in vec3 color; in vec4 aV; out vec2 u; out vec3 c,n; out vec4 a; void main(){ u=uv; c=color; n=normal; a=aV; ' + (bare ? 'if(aV.y>2.5&&toTwigs(u,aV.w)){ c=vec3(.7+.4*aV.w); a.x=mix(a.x,1.,.35); } ' : '') + 'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D map,uBark; in vec2 u; in vec3 c,n; in vec4 a; void main(){ vec4 lf=texture(map,u,-1.); vec3 bk=texture(uBark,u).rgb; float L=step(2.5,a.y); float bv=a.y<.5?bk.r*1.75:a.y<1.5?bk.g*1.15:bk.b*1.9; vec4 d=L>.5?lf:vec4(vec3(bv),1.); if(d.a<' + (bare ? '.36' : '.4') + ') discard; o0=vec4(pow(clamp(d.rgb*c,0.,1.),vec3(1./2.2)),1.); o1=vec4(normalize(n)*.5+.5,a.x); }',
    });
    let keep,
      cc = new T.Color();
    const take = () => {
        keep = [r.getRenderTarget(), r.autoClear, r.getClearAlpha(), r.shadowMap.enabled];
        r.getClearColor(cc);
        r.setClearColor(0, 0);
        r.shadowMap.enabled = false;
        r.autoClear = false;
      },
      give = () => {
        r.setRenderTarget(keep[0]);
        r.autoClear = keep[1];
        r.setClearColor(cc, keep[2]);
        r.shadowMap.enabled = keep[3];
      };
    this.EL = [0.12, 0.6, 1.1];
    // all 24 views in one go: the model is turned and squeezed into each square instead of moving the camera
    cam.position.z = 50;
    const tiles = [];
    for (let e = 0; e < EL; e++)
      for (let a = 0; a < AZ; a++) {
        const o = new T.Mesh(this.models[0].hi, mat);
        o.frustumCulled = false;
        o.matrixAutoUpdate = false;
        sc.add(o);
        tiles.push(o);
      }
    const up = V3(0, 1, 0),
      dir = V3(),
      rt_ = V3(),
      u_ = V3();
    for (const [v, m] of this.models.entries()) {
      if (bare && v) yield;
      take();
      m.frame = v;
      const ox = (v % cols) * w,
        oy = ((v / cols) | 0) * h;
      tiles.forEach((o, i) => {
        const a = ((i % AZ) / AZ) * TAU,
          e = (i / AZ) | 0,
          el = this.EL[e],
          hh = (m.top * Math.cos(el)) / 2 + m.rad * Math.sin(el),
          sx = 1 / AZ / m.rad,
          sy = 1 / EL / hh,
          sz = 0.5,
          tx = (((i % AZ) + 0.5) / AZ) * 2 - 1,
          ty = ((e + 0.5) / EL) * 2 - 1,
          c = m.top / 2;
        dir.set(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
        rt_.crossVectors(up, dir).normalize();
        u_.crossVectors(dir, rt_);
        o.geometry = m.hi;
        o.matrix.set(rt_.x * sx, 0, rt_.z * sx, tx, u_.x * sy, u_.y * sy, u_.z * sy, ty - u_.y * sy * c, dir.x * sz, dir.y * sz, dir.z * sz, -dir.y * sz * c, 0, 0, 0, 1);
      });
      r.setRenderTarget(rt);
      r.clear();
      r.render(sc, cam);
      r.readRenderTargetPixels(rt, 0, 0, w, h, buf, undefined, 0);
      r.readRenderTargetPixels(rt, 0, 0, w, h, nb, undefined, 1);
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const k = (j * w + i) * 4,
            d = ((oy + j) * W + ox + i) * 4,
            c = buf[k + 3],
            f = c ? 255 / c : 0;
          for (let e = 0; e < 3; e++) A[d + e] = Math.min(255, buf[k + e] * f);
          A[d + 3] = c;
          for (let e = 0; e < 4; e++) B[d + e] = c ? Math.min(255, nb[k + e] * f) : [128, 190, 128, 110][e];
        }
      give();
    }
    if (!bare) this.ms.draw = performance.now() - t0;
    rt.dispose();
    mat.dispose();
    if (bare) yield;
    const atlas = coverMips(A, W, H, F, F, 6, bare && this.q.msaa > 0 ? 0 : 0.4, true, 0); // thin things are left as thin as they are
    if (bare) yield;
    // normals at half size
    const W2 = W / 2,
      H2 = H / 2,
      B2 = new Uint8Array(W2 * H2 * 4);
    for (let j = 0; j < H2; j++)
      for (let i = 0; i < W2; i++) {
        const o = (j * W2 + i) * 4;
        let s = 0;
        const a = [0, 0, 0, 0];
        for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const k = ((j * 2 + y) * W + i * 2 + x) * 4,
            g = A[k + 3] + 1;
          s += g;
          for (let e = 0; e < 4; e++) a[e] += B[k + e] * g;
        }
        for (let e = 0; e < 4; e++) B2[o + e] = a[e] / s;
      }
    const nt = new T.DataTexture(B2, W2, H2, T.RGBAFormat);
    nt.generateMipmaps = true;
    nt.minFilter = T.LinearMipmapNearestFilter;
    nt.magFilter = T.LinearFilter;
    nt.needsUpdate = true;
    if (bare) return [atlas, nt];
    this.atlas = atlas;
    this.natlas = nt;
    this.grid2 = [cols, rows];
    this.ms.bake = performance.now() - t0;
    this.far();
  }
  // The bare ones, a piece at a time while somebody reads a menu, so that the mission does not have to wait for them. strip() does what is left
  prep(r) {
    if (this.bared || !this.farMesh) return;
    if (this.q.msaa > 0 && !this.thinTex) return void r.initTexture(this.thin());
    const s = (this.job ||= this.shots(r, true)).next();
    if (s.done) (this.bared = s.value), (this.job = null);
  }
  // The trees of one mission without leaves. fog(s) gets each shader, for the haze of that mission (story/wetday.js). Returns the way back.
  // The other missions never see any of it: the meshes get materials of their own, and theirs again afterwards.
  strip(r, fog) {
    if (!this.farMesh) return () => {};
    if (!this.twig) {
      while (!this.bared) this.prep(r);
      const u = this.uRs;
      this.twig = { near: [0, 1].map((low) => [1, 0].map((n) => this.mat3d(n, u[low * 2 + (1 - n)], 0, fog))), far: this.farMats(...this.bared, fog) };
    }
    const was = [],
      put = (o, k, v) => (was.push([o, k, o[k]]), (o[k] = v));
    this.near.forEach((l, v) => l.forEach((o, q) => put(o, 'material', this.twig.near[isLow(v) ? 1 : 0][q])));
    put(this.farMesh, 'material', this.twig.far[0]);
    put(this.farMesh, 'customDepthMaterial', this.twig.far[1]);
    return () => was.forEach(([o, k, v]) => (o[k] = v));
  }
  far() {
    const I = this.items,
      n = I.length,
      g = new T.InstancedBufferGeometry(),
      a = new Float32Array(n * 4),
      b = new Float32Array(n * 4),
      c = new Float32Array(n * 4),
      d = new Float32Array(n * 4);
    I.forEach((t, i) => {
      const m = this.models[t.v];
      a.set([t.x, t.y, t.z, t.yaw], i * 4);
      b.set([m.rad * t.sx, m.top * t.sy, m.frame, t.low ? 1 : 0], i * 4);
      c.set([...t.tint, hash2(t.x, t.z, 11)], i * 4);
      d.set([t.lx, t.lz, Math.max(Math.abs(t.x), Math.abs(t.z)) > 1210 ? 1 : 0, 0], i * 4);
    });
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, v] of [['iP', a], ['iS', b], ['iC', c], ['iL', d]]) g.setAttribute(k, new T.InstancedBufferAttribute(v, 4));
    g.instanceCount = n;
    this.uR4 = { value: new T.Vector4(this.R0, this.R1, this.B0, this.B1) };
    const [m, dm] = this.farMats(this.atlas, this.natlas),
      o = new T.Mesh(g, m);
    o.frustumCulled = false;
    o.castShadow = this.q.shadow > 0;
    o.receiveShadow = false;
    o.customDepthMaterial = dm;
    this.scene.add(o);
    this.farMesh = o;
  }
  farMats(atlas, natlas, bare) {
    const el = this.EL.map((e) => e.toFixed(3)),
      leaves = this.summer && !bare,
      U = (s) => {
        s.uniforms.uTime = this.w.uni.uTime;
        s.uniforms.uCam = this.w.uni.uCam;
        s.uniforms.uWind = this.uW;
        s.uniforms.uSun = this.uSun;
        s.uniforms.uAt = { value: atlas };
        s.uniforms.uNt = { value: natlas };
        s.uniforms.uN = { value: sharedNoise() };
        s.uniforms.uR = this.uR4;
      };
    const HEAD = /* glsl */ `
attribute vec4 iP,iS,iC,iL; uniform float uTime; uniform vec3 uCam,uWind,uSun; uniform vec4 uR; varying vec4 vUV; varying vec3 vT; varying vec2 vF; varying vec2 vY; varying float vB; ${SWAY}
vec2 cellUV(float az,float row,vec2 p){ az=mod(az,8.); float v=iS.z; vec2 o=vec2(mod(v,${this.grid2[0]}.)*8.+az,floor(v/${this.grid2[0]}.)*3.+row); return (o+clamp(p*.5+.5,.012,.988))/vec2(${this.grid2[0] * 8}.,${this.grid2[1] * 3}.); }
// a picture of the plant seen from direction V (towards the eye)
vec3 board(vec3 V,out vec3 q){ float az=(atan(V.z,V.x)+iP.w)/6.2831853*8.; az=mod(az+16.,8.); float e=asin(clamp(V.y,-1.,1.))+(iC.w-.5)*.16; float row=e<${((this.EL[0] + this.EL[1]) / 2).toFixed(3)}?0.:e<${((this.EL[1] + this.EL[2]) / 2).toFixed(3)}?1.:2.;
 float E=row<.5?${el[0]}:row<1.5?${el[1]}:${el[2]}; float a0=floor(az); vB=smoothstep(.3,.7,az-a0); vUV=vec4(cellUV(a0,row,position.xy),cellUV(a0+1.,row,position.xy));
 vec2 h=normalize(V.xz+1e-5); vec3 v=vec3(h.x*cos(E),sin(E),h.y*cos(E)), r=normalize(cross(vec3(0.,1.,0.),v)), u=cross(v,r);
 float hh=iS.y*.5*cos(E)+iS.x*sin(E); vec3 o=r*iS.x*position.x+u*hh*position.y; q=v; return vec3(0.,iS.y*.5,0.)+o; }`;
    const m = new T.MeshLambertMaterial({ alphaTest: 0.4, side: T.DoubleSide, alphaToCoverage: this.q.msaa > 0 });
    m.onBeforeCompile = (s) => {
      this.common(s);
      U(s);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\n' + HEAD)
        .replace('#include <begin_vertex>', 'vec3 transformed=vec3(0.);')
        .replace(
          '#include <project_vertex>',
          `vec3 root=iP.xyz; float dc=distance(root,uCam); vec2 R=iS.w>.5?uR.zw:uR.xy; vF=vec2(smoothstep(R.y-5.,R.y+5.,dc),0.); vT=${bare ? 'vec3(dot(iC.rgb,vec3(.3,.6,.1)))*vec3(.42,.4,.4)' : 'iC.rgb'}; vY=vec2(sin(iP.w),cos(iP.w)); vec3 q; vec3 wp=root;
           if(vF.x>0.){ vec3 o=board(normalize(uCam-root-vec3(0.,iS.y*.5,0.)),q); o.xz+=iL.xy*o.y; wp+=o+sway(root,max(0.,o.y),0.,0.); }
           vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition; if(vF.x<=0.) gl_Position=vec4(2.,2.,2.,1.);`,
        )
        .replace('#include <worldpos_vertex>', '#ifdef USE_SHADOWMAP\n vec4 worldPosition=vec4(wp+uSun*min(9.,iS.x*1.1/max(.35,length(uSun.xz))),1.);\n#endif');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform sampler2D uAt,uNt; varying vec4 vUV; varying vec3 vT; varying vec2 vF,vY; varying float vB; ${IGN}`)
        .replace(
          '#include <map_fragment>',
          `if(ign(gl_FragCoord.xy)>=vF.x) discard; vec4 A=texture2D(uAt,vUV.xy), B=texture2D(uAt,vUV.zw); float ab=mix(A.a,B.a,vB);
           vec4 N=mix(texture2D(uNt,vUV.xy),texture2D(uNt,vUV.zw),vB); vec3 al=mix(A.rgb*(A.a+.01),B.rgb*(B.a+.01),vB)/(ab+.01); diffuseColor=vec4(al*vT,ab); gOcc=N.a; gLeaf=${leaves ? '1.' : bare ? '.12' : '.3'};`,
        )
        .replace(
          'vec3 normal=normalize(vNormal);',
          'vec3 nl=N.xyz*2.-1.; nl=vec3(nl.x*vY.y+nl.z*vY.x,nl.y,-nl.x*vY.x+nl.z*vY.y); vec3 normal=normalize((viewMatrix*vec4(nl,0.)).xyz);',
        );
      if (bare) (s.fragmentShader = s.fragmentShader.replace(EDGE, THIN.replace('TW', 'true'))), bare(s);
      clouds(s); // made after cloudScene() has been through the scene
    };
    m.customProgramCacheKey = () => 'vegfar' + (bare ? 'bare' : '');
    m.userData.uR = this.uR4;
    m.userData.cl = 1;
    // Shadows of all plants, near and far: the picture taken from the sun's side, standing upright through the trunk.
    const dm = new T.MeshDepthMaterial({ alphaTest: bare && this.q.msaa > 0 ? 0.22 : 0.4, side: T.DoubleSide });
    dm.onBeforeCompile = (s) => {
      U(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace(
        '#include <project_vertex>',
        `vec3 q; vec3 wp=iP.xyz; vec4 mvPosition=vec4(0.); if(distance(iP.xz,uCam.xz)<112.){ vec3 o=board(uSun,q); o.xz+=iL.xy*o.y; vec2 h=normalize(uSun.xz); float k=dot(o.xz,h)/max(.2,length(uSun.xz)); o-=uSun*k; wp+=o; mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition; } else gl_Position=vec4(2.,2.,2.,1.);`,
      );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uAt,uN; varying vec4 vUV; varying float vB;')
        // flecks of light between the leaves
        .replace('#include <map_fragment>', `diffuseColor.a=mix(texture2D(uAt,vUV.xy).a,texture2D(uAt,vUV.zw).a,vB)-${leaves ? '.7' : '0.'}*smoothstep(.53,.62,texture2D(uN,vUV.xy*vec2(5.,${((5 * this.grid2[1] * 3) / (this.grid2[0] * 8)).toFixed(1)})).r);`);
    };
    dm.customProgramCacheKey = () => 'vegshadow' + (bare ? 'bare' : '');
    return [m, dm];
  }
  // Once per picture: which plants are near, and which of them does the camera see.
  cull(cam) {
    if (!this.farMesh) return;
    const p = cam.position,
      w = this.w,
      R1 = this.R1 + 6,
      B1 = this.B1 + 6,
      L = this.list;
    w.uni.uCam.value.copy(p);
    if (w.sunDir) this.uSun.value.copy(w.sunDir);
    if (w.wind) {
      const v = Math.hypot(w.wind[0], w.wind[2]) || 1;
      this.uW.value.set(0.35 + v * 0.22, w.wind[0] / v, w.wind[2] / v);
    }
    this.near2(p);
    // small extra pictures (the observer, the camera that looks down) do without grass and weeds
    for (const o of [this.tuft, this.weeds, this.litter, this.crop]) if (o) this.mute ? (o.visible = false) : o === this.tuft ? (o.visible = true) : o === this.weeds && (o.visible = o.geometry.instanceCount > 0);
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const l of L) l[0].length = l[1].length = 0;
    const i0 = Math.floor((p.x - R1) / SLOT),
      i1 = Math.floor((p.x + R1) / SLOT),
      j0 = Math.floor((p.z - R1) / SLOT),
      j1 = Math.floor((p.z + R1) / SLOT);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const c = this.grid.get(i * 4096 + j);
        if (!c) continue;
        for (const k of c) {
          const t = this.items[k],
            d = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z);
          if (d > (t.low ? B1 : R1)) continue;
          this.sp.center.set(t.x, t.y + t.s * 0.5, t.z);
          this.sp.radius = t.r;
          if (!this.fr.intersectsSphere(this.sp)) continue;
          const r0 = t.low ? this.B0 : this.R0;
          if (d < r0 + 3) L[t.v][0].push(k, d);
          if (d > r0 - 3) L[t.v][1].push(k, d);
        }
      }
    L.forEach((l, v) =>
      l.forEach((a, q) => {
        const o = this.near[v][q],
          n = a.length / 2;
        o.visible = n > 0;
        o.count = n;
        if (!n) return;
        if (n > o.instanceMatrix.count) {
          const cap = n * 2;
          o.dispose();
          o.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(cap * 16), 16).setUsage(T.DynamicDrawUsage);
          o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(T.DynamicDrawUsage);
        }
        const M = o.instanceMatrix.array,
          K = o.instanceColor.array;
        // nearest first, so that what is behind is thrown away early
        const ord = this.ord;
        ord.length = n;
        for (let i = 0; i < n; i++) ord[i] = i;
        ord.sort((x, y) => a[x * 2 + 1] - a[y * 2 + 1]);
        for (let i = 0; i < n; i++) {
          const k = a[ord[i] * 2];
          for (let e = 0; e < 16; e++) M[i * 16 + e] = this.mats[k * 16 + e];
          for (let e = 0; e < 3; e++) K[i * 3 + e] = this.cols[k * 3 + e];
        }
        for (const [t, s] of [[o.instanceMatrix, 16], [o.instanceColor, 3]]) {
          t.clearUpdateRanges();
          t.addUpdateRange(0, n * s);
          t.needsUpdate = true;
        }
      }),
    );
  }
}

// ---------------------------------------------------------------- grass, weeds, crops, litter
const GP = { grass: 0, grass2: 1, dry: 2, dry2: 3, umbel: 4, thistle: 5, nettle: 6, fern: 7, maize: 8, sun: 9, reed: 10, crop: 11, litter: 12, twigs: 13, burdock: 14, flowers: 15 };
const GMEAN = [96, 112, 62];
function plantAtlas(summer) {
  const c = canvas(CELL * GRID, CELL * GRID),
    g = c.getContext('2d', { willReadFrequently: true }),
    R = rng(909);
  const cell = (i, fn) => {
      g.save();
      g.beginPath();
      g.translate((i % GRID) * CELL, ((i / GRID) | 0) * CELL);
      g.rect(3, 3, CELL - 6, CELL - 3);
      g.clip();
      g.lineCap = 'round';
      fn();
      g.restore();
    },
    vary = (c, a = 0.35) => {
      const f = 1 - a + R() * a * 2,
        h = R();
      return rgb([c[0] * f * (0.9 + h * 0.2), c[1] * f, c[2] * f * (1.1 - h * 0.25)]);
    };
  // a bent blade, thick at the root and pointed at the tip
  const blade = (x, w, h, lean, col, y = 256) => {
    const tx = x + lean,
      ty = y - h,
      mx = x + lean * 0.25,
      my = y - h * 0.6;
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(mx - w * 0.9, my, tx, ty);
    g.quadraticCurveTo(mx + w * 0.9, my, x + w, y);
    g.fill();
    return [tx, ty, Math.atan2(ty - my, tx - mx)];
  };
  const tuft = (n, h0, h1, w, cols, spread = 95, bend = 70) => {
    for (let i = 0; i < n; i++) {
      const x = 128 + (R() + R() - 1) * spread,
        f = i / n;
      blade(x, w * (0.6 + R() * 0.7), lerp(h0, h1, R()) * (1 - Math.abs(x - 128) / 260), (x - 128) * 0.35 + (R() - 0.5) * bend * 2, vary(cols[(R() * cols.length) | 0].map((v) => v * (0.6 + 0.5 * f))));
    }
  };
  const G1 = GMEAN,
    G2 = [112, 122, 70],
    D1 = [176, 154, 108],
    D2 = [150, 130, 88],
    D3 = [196, 176, 130];
  const ears = (n, h0, h1, col, dots, w = 1.5) => {
    for (let i = 0; i < n; i++) {
      const x = 128 + (R() + R() - 1) * 100,
        [tx, ty, a] = blade(x, w, lerp(h0, h1, R()), (x - 128) * 0.3 + (R() - 0.5) * 50, vary(col));
      for (let k = 0; k < dots; k++) {
        const t = k / dots;
        g.fillStyle = vary(col, 0.25);
        g.beginPath();
        g.ellipse(tx - Math.cos(a) * t * 34 + (R() - 0.5) * 7 * (t + 0.3), ty - Math.sin(a) * t * 34, 3.4, 1.7, a + (R() - 0.5) * 0.9, 0, 7);
        g.fill();
      }
    }
  };
  cell(GP.grass, () => tuft(74, 70, 190, 3, [G1, G1, G2, D2]));
  cell(GP.grass2, () => {
    tuft(60, 80, 200, 2.8, [G1, G2, G2, D1]);
    ears(9, 170, 240, [150, 142, 96], 9);
  });
  cell(GP.dry, () => {
    tuft(75, 80, 205, 2.4, [D1, D2, D3, G2], 100, 60);
    ears(16, 170, 246, D1, 11);
  });
  cell(GP.dry2, () => {
    tuft(46, 60, 170, 2.6, [D1, D2, G1, G2], 105, 80);
    ears(24, 150, 246, D3, 13);
  });
  // tall herb: stem, side stems, leaves, something at the top
  const herb = (x, h, col, l, o) => {
    const lean = (R() - 0.5) * 50,
      n = o.n || 9;
    const [tx, ty] = blade(x, 2.4, h, lean, vary(o.stem || [96, 96, 62]));
    for (let i = 1; i < n; i++) {
      const t = i / n,
        px = lerp(x, tx, t * t * 0.6 + t * 0.4),
        py = 256 - h * t;
      for (const s of [1, -1]) {
        const L = l * (1.15 - t * 0.75) * (0.7 + R() * 0.5);
        leaf(g, R, px, py, (s > 0 ? -0.5 : -2.64) + (R() - 0.5) * 0.7 + s * 0.35 * (1 - t), L, o.leaf || 'oval', col);
        if (o.branch && t > 0.45 && R() < 0.7) {
          const a = -1.57 + s * 0.6,
            q = h * (1.05 - t) * 0.5;
          g.strokeStyle = vary(o.stem || [96, 96, 62]);
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q);
          g.stroke();
          o.top && o.top(px + Math.cos(a) * q, py + Math.sin(a) * q, 0.7);
        }
      }
    }
    o.top && o.top(tx, ty, 1);
  };
  const umbel = (x, y, k) => {
      for (let i = 0; i < 26 * k; i++) {
        const a = R() * 6.28,
          q = Math.sqrt(R()) * 19 * k;
        g.fillStyle = vary(summer ? [196, 194, 168] : [120, 104, 76], 0.2);
        g.beginPath();
        g.arc(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.4, 1.9, 0, 7);
        g.fill();
      }
    },
    knob = (c1) => (x, y, k) => {
      g.fillStyle = vary([92, 102, 66]);
      g.beginPath();
      g.arc(x, y + 3, 5 * k, 0, 7);
      g.fill();
      for (let i = 0; i < 14; i++) {
        g.strokeStyle = vary(c1, 0.25);
        g.lineWidth = 1.5;
        const a = -1.57 + (R() - 0.5) * 2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * 9 * k, y + Math.sin(a) * 9 * k);
        g.stroke();
      }
    };
  const H1 = summer ? [84, 100, 56] : [122, 104, 68],
    H2 = summer ? [98, 108, 74] : [130, 112, 76];
  cell(GP.umbel, () => {
    tuft(30, 40, 110, 2.6, [G1, G2, D2]);
    for (let i = 0; i < 5; i++) herb(60 + i * 34 + R() * 16, 150 + R() * 85, H1, 34, { branch: 1, top: umbel, leaf: 'lobe' });
  });
  cell(GP.thistle, () => {
    tuft(26, 40, 120, 2.6, [G1, D1, D2]);
    for (let i = 0; i < 5; i++) herb(52 + i * 38 + R() * 16, 140 + R() * 95, H2, 40, { branch: 1, n: 11, top: knob(summer ? [142, 84, 138] : [130, 110, 80]), leaf: 'lobe' });
  });
  cell(GP.nettle, () => {
    for (let i = 0; i < 11; i++) herb(28 + i * 20 + R() * 10, 120 + R() * 115, H1, 38, { n: 10, leaf: 'oval' });
  });
  cell(GP.fern, () => {
    for (let i = 0; i < 10; i++) {
      const a0 = -1.57 + (i / 9 - 0.5) * 2.5 + (R() - 0.5) * 0.2,
        L = 140 + R() * 70,
        c = summer ? [86, 106, 52] : [132, 96, 56];
      let x = 128 + (i - 5) * 4,
        y = 250,
        a = a0;
      for (let k = 0; k < 22; k++) {
        x += (Math.cos(a) * L) / 22;
        y += (Math.sin(a) * L) / 22;
        a += (a0 > -1.57 ? 1 : -1) * 0.028;
        for (const s of [1, -1]) leaf(g, R, x, y, a + s * 1.2, 34 * Math.sin(((k + 3) / 26) * 3), 'long', c.map((v) => v * (0.75 + (i / 10) * 0.4)));
      }
    }
  });
  cell(GP.maize, () => {
    // three plants in a row
    for (let q = 0; q < 4; q++) {
      const x = 34 + q * 62 + R() * 10,
        h = 205 + R() * 25,
        c = [92, 112, 56].map((v) => v * (q % 2 ? 1 : 0.8));
      blade(x, 4, h, (R() - 0.5) * 12, vary([122, 128, 78]));
      for (let k = 0; k < 11; k++) {
        const y = 250 - k * 17,
          s = k % 2 ? 1 : -1,
          L = 62 * Math.sin(((k + 3) / 15) * 3.1) + 14;
        g.strokeStyle = vary(c);
        g.lineWidth = 9 - k * 0.35;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + s * L * 0.5, y - 34, x + s * L, y - 8 + R() * 26);
        g.stroke();
      }
      for (let k = 0; k < 5; k++) blade(x + (k - 2) * 0.6, 1, 20 + R() * 9, (k - 2) * 5, vary([148, 138, 92]), 262 - h);
    }
  });
  cell(GP.sun, () => {
    for (let q = 0; q < 4; q++) {
      const x = 34 + q * 62 + R() * 8,
        h = 178 + R() * 34;
      herb(x, h, [90, 106, 58], 46, { n: 9, leaf: 'round', stem: [112, 120, 74] });
      const y = 252 - h;
      for (let k = 0; k < 20; k++) {
        const a = (k / 20) * 6.28;
        leaf(g, R, x + Math.cos(a) * 9, y + Math.sin(a) * 7, a, 15, 'oval', [206, 158, 40]);
      }
      g.fillStyle = '#4a3521';
      g.beginPath();
      g.ellipse(x, y, 10, 8, 0, 0, 7);
      g.fill();
    }
  });
  cell(GP.reed, () => {
    tuft(64, 130, 240, 3.2, [[122, 130, 80], [150, 142, 96], D2], 108, 40);
    for (let i = 0; i < 16; i++) {
      const x = 128 + (R() - 0.5) * 210,
        [tx, ty] = blade(x, 1.8, 190 + R() * 55, (R() - 0.5) * 36, vary(D2));
      for (let k = 0; k < 24; k++) {
        g.fillStyle = vary([134, 112, 84], 0.25);
        g.beginPath();
        g.ellipse(tx + (R() - 0.3) * 13, ty + R() * 36, 4.5, 1.8, 1 + R(), 0, 7);
        g.fill();
      }
    }
  });
  cell(GP.crop, () => tuft(120, 110, 175, 2.6, [G1, [92, 116, 60], G2], 122, 30));
  cell(GP.litter, () => {
    for (let i = 0; i < 330; i++) {
      const a = R() * 6.28,
        q = Math.pow(R(), 0.7) * 114;
      leaf(g, R, 128 + Math.cos(a) * q, 128 + Math.sin(a) * q, R() * 6.28, 7 + R() * 7, R() < 0.5 ? 'lobe' : 'oval', [[104, 86, 62], [88, 72, 52], [122, 104, 74], [84, 84, 56], [70, 58, 44]][(R() * 5) | 0]);
    }
  });
  cell(GP.twigs, () => {
    for (let i = 0; i < 9; i++) spray(g, R, 40 + R() * 176, 40 + R() * 176, R() * 6.28, 60 + R() * 70, { step: 16, wood: vary([104, 88, 70]), side: 0.5, w: 4, min: 1.4 });
    for (let i = 0; i < 34; i++) leaf(g, R, 20 + R() * 216, 20 + R() * 216, R() * 6.28, 7 + R() * 6, 'oval', [98, 82, 58]);
  });
  cell(GP.burdock, () => {
    tuft(20, 30, 90, 2.5, [G1, D2]);
    for (let i = 0; i < 17; i++) {
      const a = -1.57 + (R() - 0.5) * 2.7,
        q = 20 + R() * 70;
      leaf(g, R, 128 + Math.cos(a) * q * 0.7, 240 + Math.sin(a) * q, a, 62 + R() * 38, 'round', (summer ? [106, 122, 72] : H1).map((v) => v * (0.8 + (i / 17) * 0.4)));
    }
  });
  cell(GP.flowers, () => {
    tuft(52, 60, 160, 2.6, [G1, G2, D2]);
    for (let i = 0; i < 20; i++) {
      const [x, y] = blade(128 + (R() - 0.5) * 190, 1.2, 90 + R() * 130, (R() - 0.5) * 40, vary(G1)),
        c = summer ? [[204, 200, 188], [186, 160, 62], [118, 116, 164]][(R() * 3) | 0] : [138, 118, 86];
      for (let k = 0; k < 6; k++) {
        g.fillStyle = vary(c, 0.15);
        g.beginPath();
        g.arc(x + Math.cos(k) * 3.5, y + Math.sin(k) * 2.6, 2.4, 0, 7);
        g.fill();
      }
    }
  });
  const im = g.getImageData(0, 0, c.width, c.height);
  return coverMips(new Uint8Array(im.data.buffer), c.width, c.height, CELL, CELL, 7, 0.38);
}
const PLANT_CELL = `vec2 pcell(float c,vec2 p){ return (vec2(mod(c,4.),floor(c/4.))+vec2(mix(.012,.988,p.x),mix(1.,.015,p.y)))/4.; }`;
// crossed upright cards, 1 m wide and 1 m high
function crossed(n) {
  const P = [],
    N = [],
    U = [],
    I = [];
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI) / n + 0.3,
      c = Math.cos(a) * 0.5,
      s = Math.sin(a) * 0.5,
      o = i * 4,
      k = 0.09 * (i % 2 ? 1 : -1); // leans a little, so it can be seen from above
    P.push(-c, 0, -s, c, 0, s, c - s * k, 1, s + c * k, -c - s * k, 1, -s + c * k);
    N.push(-c, 1, -s, c, 1, s, c, 1.4, s, -c, 1.4, -s);
    U.push(0, 0, 1, 0, 1, 1, 0, 1);
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  return g;
}
// Field corners are the first random numbers ground() draws, world.js keeps them for us.
export function readFields(w, log, S) {
  const n = 7,
    P = [],
    F = [];
  for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k += 2) P.push([(i / n - 0.5) * S * 1.06 + (log[k] - 0.5) * 110, (j / n - 0.5) * S * 1.06 + (log[k + 1] - 0.5) * 110]);
  const N = Math.sqrt(w.lush.length / 4); // r = plant cover
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i,
        q = [P[a], P[a + 1], P[a + n + 2], P[a + n + 1]],
        x = q.reduce((s, p) => s + p[0], 0) / 4,
        z = q.reduce((s, p) => s + p[1], 0) / 4;
      let g = 0;
      for (let k = 0; k < 40; k++) {
        const u = clamp(((x + Math.cos(k) * k * 2.6) / S + 0.5) * N, 0, N - 1) | 0,
          v = clamp(((z + Math.sin(k) * k * 2.6) / S + 0.5) * N, 0, N - 1) | 0;
        g += w.lush[(v * N + u) * 4];
      }
      F.push({ q, x, z, i, j, green: g / 40 > 90 });
    }
  return F;
}
Object.assign(Veg.prototype, {
  // env: S map size, sites levelled places, woodAt, roadX, crossZ, ruinClear
  setFields(log, env) {
    this.env = env;
    this.fields = readFields(this.w, log, env.S);
    // maize and sunflowers stand far from where the missions are played, so nobody hides in them
    const far = this.fields.filter((f) => f.green && !(Math.abs(f.x) < 640 && f.z > -230 && f.z < 640) && Math.hypot(f.x - 30, f.z - 860) > 330 && env.sites.every((s) => Math.hypot(f.x - s.x, f.z - s.z) > s.r + 130) && env.woodAt(f.x, f.z) < 0.1);
    far.slice(0, 5).forEach((f, i) => (f.tall = i % 2 ? 'sun' : 'maize'));
  },
  // where shrubs, stumps and logs may stand
  free(x, z, road = 7) {
    const e = this.env,
      w = this.w;
    if (Math.abs(x) > e.S / 2 - 5 || Math.abs(z) > e.S / 2 - 5 || Math.abs(x - e.roadX(z)) < road || Math.abs(z - e.crossZ(x)) < road - 1) return false;
    for (const s of e.sites) if (!s.clear && Math.hypot(x - s.x, z - s.z) < s.r * (s.r > 200 ? 0.05 : 0.8)) return false;
    for (const t of w.feat.get(x, z) || []) if (t.trench || t.post) return false;
    return !e.ruinClear(x, z);
  },
  // scrub under the tree lines, stumps and fallen trees in the woods, tree lines beyond the edge of the map
  extras(farGeo, WOODS) {
    const w = this.w,
      R = rng(3131),
      E = this.env,
      q = Math.min(1.2, this.q.trees),
      of = (n) => {
        const a = [];
        this.names.forEach((m, i) => m === n && a.push(i));
        return a[(R() * a.length) | 0];
      };
    for (const [a, b] of w.belts) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 0; d < l; d += (0.9 + R() * 1.7) / q) {
        const x = lerp(a[0], b[0], d / l) + (R() + R() - 1) * 7,
          z = lerp(a[1], b[1], d / l) + (R() + R() - 1) * 7,
          s = 1.1 + R() * R() * 3,
          yaw = R() * TAU,
          u = R();
        if (noise(x * 0.05, z * 0.05) < 0.33 || !this.free(x, z)) continue;
        const v = u < 0.24 ? of('low') : u < 0.26 ? 24 : 21 + (((u - 0.3) * 4.28) | 0);
        if (!E.wayClear(x, z, 0.8)) this.add(v, x, w.height(x, z), z, u < 0.24 ? s * 0.5 : s, yaw);
      }
    }
    WOODS.forEach((o, wi) => {
      for (let i = 0; i < 330 * q; i++) {
        const a = R() * TAU,
          d = Math.sqrt(R()) * o.r,
          x = o.x + Math.cos(a) * d,
          z = o.z + Math.sin(a) * d,
          yaw = R() * TAU,
          u = R(),
          s = R();
        if (R() > E.woodAt(x, z) || !this.free(x, z)) continue;
        const y = w.height(x, z),
          off = E.wayClear(x, z, u < 0.3 ? 0.6 : 4); // after the random numbers, like the trees
        if (u < 0.3) {
          const v = of('stump');
          if (off) continue;
          const t = this.add(v, x, y, z, 0.7 + s * 0.5, yaw);
          w.trunks.add({ x, z, y, ...t, k: 5 }, x, z, 1);
        } else if (u < 0.55) {
          // a fallen tree, collides along its whole length
          const k = 0.8 + s * 0.35,
            lv = of('log');
          if (off) continue;
          const t = this.add(lv, x, y, z, k, yaw),
            v = this.models[this.items[this.items.length - 1].v];
          for (let e = -3.2; e <= 3.2; e += 0.55) {
            const px = x + Math.cos(yaw) * e * k,
              pz = z - Math.sin(yaw) * e * k;
            w.trunks.add({ x: px, z: pz, y: w.height(px, pz), r: 0.2 * k, h: 0.42 * k, lx: 0, lz: 0, cr: 0, cy: 0, ch: 0, k: 5 }, px, pz, 0.6);
          }
        } else {
          const v = of('brush');
          if (!off) this.add(v, x, y, z, 0.8 + s * 0.5, yaw);
        }
      }
    });
    const P = farGeo.attributes.position,
      n = Math.round(Math.sqrt(P.count)) - 1,
      span = P.getX(n) - P.getX(0),
      fy = (x, z) => {
        const u = clamp(((x + span / 2) / span) * n, 0, n - 0.01),
          v = clamp(((z + span / 2) / span) * n, 0, n - 0.01),
          i = u | 0,
          j = v | 0,
          f = (a, b) => P.getY(b * (n + 1) + a);
        return lerp(lerp(f(i, j), f(i + 1, j), u - i), lerp(f(i, j + 1), f(i + 1, j + 1), u - i), v - j);
      };
    for (let k = 0, c = 0; k < 400 && c < 3000 * q; k++) {
      const a = R() * TAU,
        d = 1350 + R() * R() * 1900,
        x0 = Math.cos(a) * d,
        z0 = Math.sin(a) * d,
        t = (R() < 0.5 ? 0 : 1.57) + (R() - 0.5) * 0.5,
        L = 200 + R() * 700,
        sp = R() < 0.35 ? 'poplar' : R() < 0.5 ? 'maple' : 'oak';
      for (let e = 0; e < L; e += 5 + R() * 7) {
        const x = x0 + Math.cos(t) * e + (R() - 0.5) * 8,
          z = z0 + Math.sin(t) * e + (R() - 0.5) * 8;
        if (Math.max(Math.abs(x), Math.abs(z)) < 1290) continue;
        this.add(of(sp), x, fy(x, z) - 0.4, z, 11 + R() * 7, R() * TAU);
        c++;
      }
    }
  },
  grass(ht) {
    const w = this.w,
      q = this.q,
      E = this.env,
      S = E.S,
      R = rng(77),
      scene = this.scene,
      tex = (this.plantTex = plantAtlas(this.summer));
    // mask: r = near a field edge, g = wood, b = sown field
    const N = 1024,
      c = canvas(N, N),
      g = c.getContext('2d', { willReadFrequently: true }),
      X = (x) => ((x + S / 2) * N) / S;
    g.fillStyle = '#000';
    g.fillRect(0, 0, N, N);
    const path = (f) => {
      g.beginPath();
      f.q.forEach((p, i) => (i ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1]))));
      g.closePath();
    };
    g.fillStyle = '#00f';
    for (const f of this.fields)
      if (f.green) {
        path(f);
        g.fill();
      }
    g.strokeStyle = '#f00';
    g.lineWidth = (8 * N) / S;
    for (const f of this.fields) {
      path(f);
      g.stroke();
    }
    const im = g.getImageData(0, 0, N, N).data,
      wood = new Float32Array(257 * 257);
    for (let j = 0; j <= 256; j++) for (let i = 0; i <= 256; i++) wood[j * 257 + i] = E.woodAt((i / 256 - 0.5) * S, (j / 256 - 0.5) * S);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const u = i >> 2,
          v = j >> 2,
          a = (i & 3) / 4,
          b = (j & 3) / 4,
          k = v * 257 + u;
        im[(j * N + i) * 4 + 1] = 255 * lerp(lerp(wood[k], wood[k + 1], a), lerp(wood[k + 257], wood[k + 258], a), b);
      }
    const mask = new T.DataTexture(new Uint8Array(im.buffer), N, N);
    mask.magFilter = mask.minFilter = T.LinearFilter;
    mask.needsUpdate = true;
    this.tone = { value: new T.Vector4(1, 1, 1, 0) }; // a mission can tint what grows here: colour, and how much of its own it loses
    const common = (s) => {
      this.common(s);
      Object.assign(s.uniforms, { uWave: this.wave, uBare: (this.bare ||= { value: new T.Vector3(0, 0, -9) }), uTone: this.tone, ht: { value: ht }, lt: { value: w.ltex }, gt: { value: w.gtex }, uM: { value: mask } });
      s.vertexShader = s.vertexShader.replace(
        '#include <common>',
        `#include <common>\nuniform sampler2D ht,lt,gt,uM; uniform float uTime; uniform vec3 uCam,uWind,uSun,uBare; uniform vec4 uWave; varying vec3 vT; varying vec4 vG; varying float vO; ${PLANT_CELL}
         float ground(vec2 p){ return texture2D(ht,p/${S}.+.5).r; }`,
      );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vT; varying vec4 vG; varying float vO; uniform vec4 uTone;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=vT; diffuseColor.rgb=mix(diffuseColor.rgb,vG.rgb,vG.a); gOcc=vO; gLeaf=.8; if(uTone.w>0.){ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),uTone.w)*uTone.rgb; gLeaf=.25; }');
    };
    const mat = (key, body, o = {}) => {
      const m = new T.MeshLambertMaterial({ map: tex, alphaTest: 0.38, side: T.DoubleSide, alphaToCoverage: q.msaa > 0, ...o });
      m.onBeforeCompile = (s) => {
        common(s);
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec4 off,iP,iS;')
          .replace('#include <uv_vertex>', '')
          .replace('#include <begin_vertex>', 'vec3 transformed=vec3(0.); vec3 wp=vec3(0.); float cellN=0.,big=0.; vT=vec3(1.); vG=vec4(0.); vO=1.; float bare=1.;' + body.replace('p+=uCam.xz;', 'p+=uCam.xz; bare=step(uBare.z,distance(p,uBare.xy));'))
          .replace('#include <project_vertex>', 'vMapUv=pcell(cellN,uv); vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=big*bare>0.?projectionMatrix*mvPosition:vec4(2.,2.,2.,1.);')
          .replace('#include <worldpos_vertex>', '#ifdef USE_SHADOWMAP\n vec4 worldPosition=vec4(wp,1.);\n#endif');
      };
      m.customProgramCacheKey = () => 'plant' + key;
      return m;
    };
    const mesh = (g, m, name) => {
      const o = new T.Mesh(g, m);
      o.name = name;
      o.frustumCulled = false;
      o.receiveShadow = true;
      scene.add(o);
      return o;
    };
    const rand = (g, n) => {
      const a = new Float32Array(n * 4);
      for (let i = 0; i < n * 4; i++) a[i] = R();
      g.setAttribute('off', new T.InstancedBufferAttribute(a, 4));
      g.instanceCount = n;
      return g;
    };
    const gm = lin(`rgb(${GMEAN})`).map((v) => (1 / v).toFixed(2));
    const WIND = 'float ph=wp.x*.35+wp.z*.2; float sw=(sin(uTime*2.2+ph)*.5+sin(uTime*3.7+ph*2.3)*.25+.45)*uWind.x*.07*uv.y*uv.y*H; wp.xz+=uWind.yz*sw; vec2 bd=wp.xz-uWave.xy; float bl=length(bd)+.01, bw=(bl-uWave.z)*.32; bw=uWave.w*exp(-bw*bw)*uv.y*H; wp.xz+=bd/bl*bw; wp.y-=bw*.45;'; // the last part: the pressure from a blast (fx.js) lays it down
    // 1. grass that follows the camera round, wraps at the edge of its square
    const rad = q.lod < 0.8 ? 30 : q.lod > 1.2 ? 48 : 40;
    this.tuft = mesh(
      rand(crossed(3), q.grass),
      mat(
        'tuft',
        `const float rad=${rad}.; vec2 p=mod(off.xy*rad*2.-uCam.xz,rad*2.)-rad; float d=length(vec3(p.x,uCam.y-ground(uCam.xz),p.y)); p+=uCam.xz; vec2 u=p/${S}.+.5; float l=texture2D(lt,u).r; vec3 m=texture2D(uM,u).rgb;
         float keep=step(off.z*.92+.05,l)*step(max(abs(u.x-.5),abs(u.y-.5)),.5);
         float H=mix(.2,.46,l)*(.7+.75*off.w), Wd=.95+.5*off.z;
         float r2=fract(off.z*37.7+off.w*11.3), r3=fract(off.x*91.7+off.y*53.1);
         cellN=r2<.55?${GP.grass}.:r2<.88?${GP.grass2}.:r2<.965?${GP.flowers}.:${GP.burdock}.;
         float edge=m.r*(1.-m.g);
         if(m.b>.5&&edge<.35&&m.g<.3){ cellN=r2<.9?${GP.crop}.:${GP.grass}.; H=.3+.16*off.w; Wd=1.35; }
         if(m.g>.35){ H=mix(H,.16+.4*off.w*off.w,.8); Wd*=.95; if(r3>.8){ cellN=r2<.5?${GP.fern}.:r2<.75?${GP.nettle}.:${GP.burdock}.; H=.32+.4*off.w; Wd=.85; } }
         else if(edge>.35&&r3<.75){ cellN=r2<.5?${GP.dry2}.:r2<.85?${GP.dry}.:${GP.umbel}.; H*=1.5; }
         float s=keep*(1.-smoothstep(rad*.62,rad,d)); big=s; H*=mix(.35,1.,s);
         float a=off.z*40.; mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a)); vec3 q=position; q.xz=r*q.xz*Wd; q.y*=H; wp=vec3(p.x,ground(p)-.04,p.y)+q; ${WIND}
         vec3 gc=texture2D(gt,vec2(u.x,1.-u.y)).rgb; bool green=cellN<1.5||cellN==${GP.crop}.; vT=green?mix(gc*vec3(${gm})*1.05,vec3(1.),.3):vec3(1.); vT*=.84+.36*off.w; vO=mix(.74,1.,uv.y); vG=vec4(gc,.8*(1.-smoothstep(0.,.75,uv.y)));
         vNormal=normalize((viewMatrix*vec4(mix(normalize(vec3(normal.x*2.,1.2,normal.z*2.)),vec3(0.,1.,0.),.65),0.)).xyz);`,
      ),
      'gress',
    );
    // 2. dead leaves and twigs, flat on the forest floor
    const flat = new T.InstancedBufferGeometry();
    flat.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5], 3));
    flat.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    flat.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    flat.setIndex([0, 2, 1, 0, 3, 2]);
    this.litter = mesh(
      rand(flat, Math.round(q.grass * 0.22)),
      mat(
        'litter',
        `const float rad=30.; vec2 p=mod(off.xy*rad*2.-uCam.xz,rad*2.)-rad; float d=length(vec3(p.x,uCam.y-ground(uCam.xz),p.y)); p+=uCam.xz; vec2 u=p/${S}.+.5; vec3 m=texture2D(uM,u).rgb; big=step(.25+off.w*.4,m.g)*(1.-smoothstep(rad*.75,rad,d)); cellN=off.z<.72?${GP.litter}.:${GP.twigs}.;
         float a=off.z*40.; vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xz*(.9+1.2*off.w); p+=q; wp=vec3(p.x,ground(p)+.035,p.y); vT=vec3(.62+.5*off.w); vO=1.; vNormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);`,
        { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -30 },
      ),
      'leaves',
    );
    // 3. tall dry grass and weeds along field edges and roads, reeds in the valley. Fixed places, the nearest are shown.
    const L = [],
      put = (x, z, W, H, k) => {
        L.push(x, w.height(x, z) - 0.05, z, R() * TAU, W, H, k, R());
      },
      busy = (x, z) => {
        for (const b of w.solids.get(x, z) || []) {
          const dx = x - b.x,
            dz = z - b.z;
          if (Math.abs(dx * b.c - dz * b.s) < b.hx + 0.5 && Math.abs(dx * b.s + dz * b.c) < b.hz + 0.5) return true;
        }
        return false;
      },
      edgeCell = () => {
        const u = R();
        return u < 0.34 ? GP.dry : u < 0.68 ? GP.dry2 : u < 0.76 ? GP.umbel : u < 0.84 ? GP.thistle : u < 0.91 ? GP.nettle : GP.grass2;
      },
      dens = clamp(q.grass / 20000, 0.4, 1.4);
    const line = (a, b, off0, wd) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        nx = -(b[1] - a[1]) / l,
        nz = (b[0] - a[0]) / l;
      for (let d = 0; d < l; d += (0.35 + R() * 0.75) / dens) {
        const o = off0 + (R() + R() - 1) * wd,
          x = lerp(a[0], b[0], d / l) + nx * o,
          z = lerp(a[1], b[1], d / l) + nz * o;
        if (noise(x * 0.09, z * 0.09) < 0.3 || !this.free(x, z, 6.2) || E.woodAt(x, z) > 0.4) continue;
        const k = edgeCell(),
          H = (k === GP.nettle || k === GP.umbel || k === GP.thistle ? 0.8 : 0.62) * (0.7 + R() * 0.65);
        put(x, z, 0.9 + R() * 0.6, H, k);
      }
    };
    for (const f of this.fields) {
      if (f.j) line(f.q[0], f.q[1], 0, 3.4);
      if (f.i) line(f.q[0], f.q[3], 0, 3.4);
    }
    for (let z = -S / 2; z < S / 2; z += 40)
      for (const s of [1, -1]) {
        line([E.roadX(z), z], [E.roadX(z + 40), z + 40], s * 7.4, 1.1);
        line([z, E.crossZ(z)], [z + 40, E.crossZ(z + 40)], s * 6.6, 1.1);
      }
    for (let i = 0; i < 22000 * dens; i++) {
      const x = (R() - 0.5) * (S - 20),
        z = 170 + 70 * Math.sin(x * 0.004) + (R() + R() - 1) * 34;
      if (Math.abs(x) < 380 || noise(x * 0.028 + 4, z * 0.04) < 0.56 || !this.free(x, z, 10) || E.woodAt(x, z) > 0.2) continue;
      put(x, z, 1.1 + R() * 0.5, 1.5 + R() * 0.8, GP.reed);
    }
    // weeds take over where nobody mows any more
    for (const s of E.sites) {
      if (Math.hypot(s.x - 30, s.z - 860) < 5) continue;
      for (let i = 0; i < Math.min(2600, s.r * s.r * 0.14) * dens; i++) {
        const a = R() * TAU,
          d = Math.sqrt(R()) * s.r,
          x = s.x + Math.cos(a) * d,
          z = s.z + Math.sin(a) * d,
          k = R() < 0.15 ? GP.burdock : edgeCell();
        if (noise(x * 0.12, z * 0.12) < 0.5 || Math.abs(x - E.roadX(z)) < 6 || Math.abs(z - E.crossZ(x)) < 5.5 || busy(x, z)) continue;
        put(x, z, 0.7 + R() * 0.5, 0.35 + R() * 0.45, k);
      }
    }
    // sorted into squares, the squares near the camera are copied to one buffer
    const Q = (this.wq = 40),
      cells = (this.wcells = new Map());
    for (let i = 0; i < L.length; i += 8) {
      const k = Math.floor(L[i] / Q) * 4096 + Math.floor(L[i + 2] / Q);
      (cells.get(k) || cells.set(k, []).get(k)).push(i);
    }
    this.wdata = new Float32Array(L);
    this.wrad = q.lod < 0.8 ? 70 : q.lod > 1.2 ? 150 : 110;
    this.wmax = Math.round(16000 * Math.max(0.6, dens));
    const wg = crossed(2);
    this.wA = new T.InstancedBufferAttribute(new Float32Array(this.wmax * 4), 4);
    this.wB = new T.InstancedBufferAttribute(new Float32Array(this.wmax * 4), 4);
    wg.setAttribute('iP', this.wA);
    wg.setAttribute('iS', this.wB);
    wg.instanceCount = 0;
    this.weeds = mesh(
      wg,
      mat(
        'weeds',
        `float d=distance(iP.xyz,uCam); big=1.-smoothstep(${this.wrad}.*.72,${this.wrad}.,d); cellN=iS.z; float H=iS.y*(.4+.6*big); float a=iP.w; vec3 q=position; q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz*iS.x; q.y*=H; wp=iP.xyz+q; ${WIND}
         vT=vec3(.74+.46*iS.w)*${this.summer ? '1.' : '.72'}*mix(vec3(1.),vec3(1.06,1.,.86),fract(iS.w*17.)); vO=mix(.34,1.,uv.y); vNormal=normalize((viewMatrix*vec4(normalize(vec3(normal.x*2.,1.4,normal.z*2.)),0.)).xyz);`,
      ),
      'ugress',
    );
    // 4. maize and sunflowers in rows
    const tall = this.fields.filter((f) => f.tall);
    if (tall.length) {
      const M = 512,
        c2 = canvas(M, M),
        h = c2.getContext('2d', { willReadFrequently: true }),
        Y = (x) => ((x + S / 2) * M) / S;
      h.fillStyle = '#000';
      h.fillRect(0, 0, M, M);
      for (const f of tall) {
        h.fillStyle = f.tall === 'maize' ? '#f00' : '#0f0';
        h.beginPath();
        // a strip along the edge stays free
        f.q.forEach((p, i) => h[i ? 'lineTo' : 'moveTo'](Y(lerp(p[0], f.x, 0.05)), Y(lerp(p[1], f.z, 0.05))));
        h.fill();
      }
      h.fillStyle = '#000';
      for (let z = -S / 2; z < S / 2; z += 12) {
        h.fillRect(Y(E.roadX(z) - 9), Y(z), Y(9) - Y(-9), 4);
        h.fillRect(Y(z), Y(E.crossZ(z) - 9), 4, Y(9) - Y(-9));
      }
      const tm = new T.DataTexture(new Uint8Array(h.getImageData(0, 0, M, M).data.buffer), M, M);
      tm.magFilter = tm.minFilter = T.LinearFilter;
      tm.needsUpdate = true;
      this.tallT = tm; // what is built over a field takes the crop away, see story/railway.js
      const rr = q.lod < 0.8 ? 50 : q.lod > 1.2 ? 100 : 78,
        nx = Math.round((rr * 2) / 1.35),
        nz = Math.round((rr * 2) / 0.8),
        n = nx * nz,
        a = new Float32Array(n * 4),
        tg = new T.InstancedBufferGeometry();
      for (let i = 0; i < n; i++) a.set([i % nx, (i / nx) | 0, R(), R()], i * 4);
      const one = crossed(2);
      for (const k of ['position', 'normal', 'uv']) tg.setAttribute(k, one.attributes[k]);
      tg.setIndex(one.index);
      tg.setAttribute('off', new T.InstancedBufferAttribute(a, 4));
      tg.instanceCount = n;
      this.crop = mesh(
        tg,
        mat(
          'crop',
          `vec2 sp=vec2(1.35,.8), n=vec2(${nx}.,${nz}.); vec2 c=uCam.xz/sp, k=off.xy+floor((c-off.xy)/n+.5)*n; float h1=fract(sin(dot(k,vec2(12.99,78.23)))*43758.5), h2=fract(h1*57.3); vec2 p=(k+vec2(h1-.5,(h2-.5)*.25))*sp;
           vec2 u=p/${S}.+.5; vec4 t=texture2D(uT,u); float d=length(vec3(p.x-uCam.x,uCam.y-ground(p),p.y-uCam.z)); big=step(.5,max(t.r,t.g))*(1.-smoothstep(${rr}.*.8,${rr}.,d)); cellN=t.r>t.g?${GP.maize}.:${GP.sun}.;
           float H=(t.r>t.g?2.05:1.6)*(.86+.28*h2)*(.4+.6*big); float a=(h2-.5)*1.7-.3; vec3 q=position; q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz*1.55; q.y*=H; wp=vec3(p.x,ground(p)-.05,p.y)+q; ${WIND.replace('.07', '.03')}
           vT=vec3(.8+.4*h1); vO=mix(.1,1.,uv.y*uv.y); vNormal=normalize((viewMatrix*vec4(normalize(vec3(normal.x*2.,1.3,normal.z*2.)),0.)).xyz);`,
        ),
        'crops',
      );
      const m0 = this.crop.material.onBeforeCompile;
      this.crop.material.onBeforeCompile = (s) => {
        m0(s);
        s.uniforms.uT = { value: tm };
        s.vertexShader = s.vertexShader.replace('uniform sampler2D ht', 'uniform sampler2D uT,ht');
      };
      this.tall = tall;
      this.trad = rr + 190;
    }
    this.sq = null;
  },
  // which weeds are near, and is there a tall field here at all
  near2(p) {
    if (!this.weeds) return;
    const Q = this.wq,
      k = Math.floor(p.x / (Q / 2)) + '_' + Math.floor(p.z / (Q / 2));
    if (this.crop) this.crop.visible = this.tall.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < this.trad + 60);
    this.litter.visible = this.env.woodAt(p.x, p.z) > 0.01 || this.env.woodAt(p.x + 25, p.z) > 0.01 || this.env.woodAt(p.x - 25, p.z) > 0.01 || this.env.woodAt(p.x, p.z + 25) > 0.01 || this.env.woodAt(p.x, p.z - 25) > 0.01;
    if (k === this.sq) return;
    this.sq = k;
    const r = this.wrad + Q * 0.5,
      a = this.wA.array,
      b = this.wB.array,
      D = this.wdata,
      C = [];
    for (let i = Math.floor((p.x - r) / Q); i <= Math.floor((p.x + r) / Q); i++)
      for (let j = Math.floor((p.z - r) / Q); j <= Math.floor((p.z + r) / Q); j++) {
        const c = this.wcells.get(i * 4096 + j);
        if (c) C.push([Math.hypot((i + 0.5) * Q - p.x, (j + 0.5) * Q - p.z), c]);
      }
    C.sort((x, y) => x[0] - y[0]);
    let n = 0;
    for (const [, c] of C)
      for (const i of c) {
        if (n >= this.wmax) break;
        for (let e = 0; e < 4; e++) {
          a[n * 4 + e] = D[i + e];
          b[n * 4 + e] = D[i + 4 + e];
        }
        n++;
      }
    this.weeds.geometry.instanceCount = n;
    this.weeds.visible = n > 0;
    for (const t of [this.wA, this.wB]) {
      t.clearUpdateRanges();
      t.addUpdateRange(0, n * 4);
      t.needsUpdate = true;
    }
  },
});
