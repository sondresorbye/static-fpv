// The railway in the north, and everything it is laid on: banks, a stone viaduct, a lattice bridge over the main road, a gallery in the
// hillside and a steel trestle. It is built for one mission (train.js) and is gone after it: stage.undo puts the land back.
// s: metres along the line, from the east. r: metres to the side, + is to the left of the train (south while it drives west). y: over the rail.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth, Geo, noise, matte } from '../util.js';
import { rr, R } from './stage.js';
const WAY = [[1168, -1064], [1040, -1046], [900, -1022], [740, -1012], [560, -1020], [380, -1036], [200, -1034], [20, -1012], [-160, -1000], [-330, -1016], [-480, -1034], [-640, -1022], [-790, -976], [-930, -896], [-1020, -790], [-1040, -690], [-985, -625], [-880, -606], [-740, -628], [-560, -650], [-360, -640], [-160, -622], [40, -628], [140, -637], [210, -641], [249, -646], [285, -661], [316, -685], [340, -716], [355, -752], [370, -810], [389, -878], [399, -916]];
export const VIA = [152, 416], // stone arches over the valley in the east
  LAT = [1124, 1204], // lattice bridge, the main road goes under it
  GAL = [1592, 1742], // gallery through the top of the hill
  TRE = [1856, 2096], // steel trestle, the highest place on the line
  PTS = 2640, // the points where our people lie, and the siding into the wood
  SPUR = 118, // its length
  BEND = [3668, 3864], // the last curve, to the left, with the wall of the goods dock on the inside
  STATION = 3892;
// where the siding is, metres to the side of the middle
export const spur = (s) => {
  const k = clamp((s - PTS) / 78, 0, 1);
  return TRACK - 12.5 * k * k * (3 - 2 * k);
};
const D = 2,
  GRADE = 0.022,
  CREST = 5.3, // half the width of the bank at the top
  BED = -0.62, // the path beside the ballast
  RUN = 1.5, // metres out for every metre down
  C = 8,
  key = (i, j) => (i + 2048) * 4096 + j + 2048;
export const TRACK = -2.1; // the train is on the northern one, the other is at +2.1
const STONE = ['#7d766a', '#746d62', '#857d70', '#6c665c', '#79715f'],
  STEEL = '#454a4c',
  STEEL2 = '#3b4042',
  RUST = '#5a4232',
  CONC = ['#7c7a73', '#747169', '#827f77'],
  WOOD = ['#4b4035', '#43392f', '#54483b'];
const V = new T.Vector3();
// cut stone: courses of 55 cm with staggered joints, every stone its own shade, soot under the parapet and lime down from the joints
function masonry() {
  const m = matte(),
    f = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    f.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_lambert_fragment>',
      `#include <lights_lambert_fragment>
 if(vWN.y<.7){ float cy=vW.y/.55, row=floor(cy), al=(vWN.x>vWN.z?vW.z:vW.x)/1.12+row*.5+fract(sin(row*7.3)*43.)*.3, st=floor(al); vec2 e=vec2(abs(fract(al)-.5)*1.12,abs(fract(cy)-.5)*.55);
  float j=max(smoothstep(.535,.553,e.x),smoothstep(.25,.268,e.y)), h=fract(sin(dot(vec2(st,row),vec2(12.99,78.23)))*43758.5), n1=texture2D(uN,vec2(st,row)*.137+pq*.33).r;
  float ed=max(smoothstep(.47,.54,e.x),smoothstep(.19,.255,e.y)); vec3 k=mix(vec3(.72,.74,.78),vec3(1.22,1.13,.98),h)*(.72+.56*n1)*(1.+.14*ed*(1.-j));
  diffuseColor.rgb*=mix(k,vec3(.34,.33,.31),j*.85); material.diffuseColor=diffuseColor.rgb; }`,
    );
  };
  m.customProgramCacheKey = () => 'masonry';
  return m;
}

// Ballast: every stone its own shade, as long as a stone is more than a pixel. Not on the rails (light) and the sleepers (brown)
function gravel() {
  const m = matte({ side: T.DoubleSide }),
    f = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    f.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_lambert_fragment>',
      `#include <lights_lambert_fragment>
 if(vWN.y>.6){ vec2 w=vW.xz/.085; float fw=max(length(dFdx(w)),length(dFdy(w))), on=(1.-smoothstep(.35,1.1,fw))*(1.-smoothstep(.18,.22,vColor.r))*(1.-smoothstep(1.7,1.85,vColor.r/max(vColor.b,.001)));
  if(on>.01){ vec2 c=floor(w), o; float d=9., id=0.; for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ vec2 q=c+vec2(i,j); float h=fract(sin(dot(q,vec2(12.99,78.23)))*43758.5); o=q+vec2(h,fract(h*57.3))*.8+.1; float e=length(w-o); if(e<d){d=e;id=fract(h*91.7);} }
   diffuseColor.rgb*=mix(1.,(.65+2.*id*id)*(1.2-.9*smoothstep(.3,.75,d)),on); material.diffuseColor=diffuseColor.rgb; } }`,
    );
  };
  m.customProgramCacheKey = () => 'gravel';
  return m;
}

export class Line {
  constructor(S) {
    const W = (this.W = S.G.world),
      c = new T.CatmullRomCurve3(WAY.map((p) => new T.Vector3(p[0], 0, p[1])), false, 'centripetal');
    this.S = S;
    this.st = S.stage;
    c.arcLengthDivisions = 1500;
    this.len = c.getLength();
    const n = (this.n = Math.floor(this.len / D)),
      A = () => new Float32Array(n + 1);
    const [x, y, z, tx, tz, g] = [A(), A(), A(), A(), A(), A()];
    for (let i = 0; i <= n; i++) {
      const u = Math.min(1, (i * D) / this.len),
        p = c.getPointAt(u),
        t = c.getTangentAt(u);
      x[i] = p.x;
      z[i] = p.z;
      tx[i] = t.x;
      tz[i] = t.z;
      let h = -99;
      for (const a of [-5, 0, 5]) for (const b of [-2, 2]) h = Math.max(h, W.height(p.x - t.z * a + t.x * b, p.z + t.x * a + t.z * b));
      g[i] = h;
      y[i] = h + 0.95;
    }
    // never steeper than a railway is: the line lies on the hills and is carried over everything between them
    for (let i = 1; i <= n; i++) y[i] = Math.max(y[i], y[i - 1] - GRADE * D);
    for (let i = n - 1; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - GRADE * D);
    const q = y.slice();
    for (let i = 0; i <= n; i++) {
      let s = 0,
        m = 0;
      for (let k = -24; k <= 24; k++) {
        const w = 25 - Math.abs(k);
        s += q[clamp(i + k, 0, n)] * w;
        m += w;
      }
      y[i] = s / m;
    }
    Object.assign(this, { x, y, z, tx, tz, g });
    this.grid = new Map();
    for (let i = 0; i <= n; i++) {
      const a = Math.floor(x[i] / C),
        b = Math.floor(z[i] / C);
      for (let u = -4; u <= 4; u++)
        for (let v = -4; v <= 4; v++) {
          const k = key(a + u, b + v),
            o = this.grid.get(k),
            d = Math.hypot((a + u + 0.5) * C - x[i], (b + v + 0.5) * C - z[i]);
          if (!o || o.d > d) this.grid.set(k, { i, d });
        }
    }
  }
  // the line at s: position on the middle between the tracks, heading and gradient
  at(s, r = 0, y = 0, o = {}) {
    const f = clamp(s / D, 0, this.n - 0.001),
      i = f | 0,
      k = f - i,
      tx = lerp(this.tx[i], this.tx[i + 1], k),
      tz = lerp(this.tz[i], this.tz[i + 1], k),
      l = Math.hypot(tx, tz);
    o.tx = tx / l;
    o.tz = tz / l;
    // to the left of the way it drives
    o.x = lerp(this.x[i], this.x[i + 1], k) + o.tz * r;
    o.z = lerp(this.z[i], this.z[i + 1], k) - o.tx * r;
    o.y = lerp(this.y[i], this.y[i + 1], k) + y;
    o.yaw = Math.atan2(o.tx, o.tz);
    // beyond the ends it goes straight on
    const e = s < 0 ? s : s > this.n * D ? s - this.n * D : 0;
    if (e) (o.x += o.tx * e), (o.z += o.tz * e);
    return o;
  }
  // where this is on the line, or null when it is far from it
  find(x, z, o = {}) {
    const c = this.grid.get(key(Math.floor(x / C), Math.floor(z / C)));
    if (!c) return null;
    let i = c.i;
    for (let k = 0; k < 8; k++) {
      const u = (x - this.x[i]) * this.tx[i] + (z - this.z[i]) * this.tz[i],
        j = clamp(i + Math.round(u / D), 0, this.n);
      if (j === i) break;
      i = j;
    }
    const dx = x - this.x[i],
      dz = z - this.z[i];
    o.s = i * D + dx * this.tx[i] + dz * this.tz[i];
    o.r = dx * this.tz[i] - dz * this.tx[i];
    o.i = i;
    o.y = this.y[i];
    return o;
  }
  built(s, e = 0) {
    for (const q of [VIA, LAT, TRE]) if (s > q[0] - e && s < q[1] + e) return q;
    return null;
  }
  // the height of the bank here, over the ground or far below it
  bank(x, z) {
    const f = this.find(x, z, F);
    if (!f || f.s < 0 || this.built(f.s)) return -99;
    const a = Math.abs(f.r);
    if (a > 34) return -99;
    if (f.s > GAL[0] && f.s < GAL[1] && f.r < -5.4) return -99;
    return f.y + (a < 3.95 ? -0.2 : a < CREST ? BED : BED - (a - CREST) / RUN);
  }

  // ---- everything that is built ----
  build() {
    const W = this.W,
      S = this.S,
      h0 = W.height;
    this.h0 = (x, z) => h0.call(W, x, z);
    this.fell();
    this.land();
    this.earth();
    this.track();
    this.viaduct();
    this.lattice();
    this.gallery();
    this.trestle();
    this.siding();
    this.dock();
    this.poles();
    W.height = (x, z) => Math.max(this.h0(x, z), this.bank(x, z));
    const c0 = W.sees;
    // a bank that hides him also hides them
    W.sees = (ax, ay, az, bx, by, bz) => {
      if (!c0.call(W, ax, ay, az, bx, by, bz)) return false;
      const n = Math.min(26, (Math.hypot(bx - ax, bz - az) / 5) | 0);
      for (let i = 1; i < n; i++) {
        const t = i / n;
        if (this.bank(lerp(ax, bx, t), lerp(az, bz, t)) > lerp(ay, by, t)) return false;
      }
      return true;
    };
    S.stage.undo.push(() => {
      delete W.height;
      delete W.sees;
    });
  }
  // No trees on the line. They are gone from the lists and from the pictures, and come back afterwards.
  fell() {
    const W = this.W,
      v = W.veg,
      gone = new Set(),
      back = [],
      near = (x, z, w) => {
        const f = this.find(x, z, F);
        return f && f.s > -5 && Math.abs(f.r) < w(f);
      },
      room = (f) => (f.s > PTS - 10 && f.s < PTS + SPUR + 12 && f.r < 0 ? 23 : f.s > BEND[0] - 20 && f.r < 0 ? 34 : this.built(f.s, 2) ? 11 : 10.5 + Math.max(0, f.y - this.g[f.i]) * 0.5);
    for (const [k, a] of W.trunks.m) {
      const l = a.filter((t) => (near(t.x, t.z, room) ? (gone.add(t), false) : true));
      if (l.length < a.length) back.push([k, a]), W.trunks.m.set(k, l);
    }
    const far = v.farMesh && v.farMesh.geometry.attributes.iP,
      hid = [];
    v.items.forEach((t, i) => {
      if (!near(t.x, t.z, room)) return;
      hid.push([i, v.mats.slice(i * 16, i * 16 + 16), far && far.array[i * 4 + 1]]);
      v.mats.fill(0, i * 16, i * 16 + 15);
      v.mats[i * 16 + 13] = -900;
      if (far) far.array[i * 4 + 1] = -900;
    });
    if (far) far.needsUpdate = true;
    this.S.stage.undo.push(() => {
      for (const [k, a] of back) W.trunks.m.set(k, a);
      for (const [i, m, y] of hid) {
        v.mats.set(m, i * 16);
        if (far) far.array[i * 4 + 1] = y;
      }
      if (far) far.needsUpdate = true;
    });
  }
  // The grass follows the ground through a picture of the heights and one of what grows where: both learn about the bank.
  land() {
    const W = this.W,
      v = W.veg,
      put = (tex, a, N, st, fn) => {
        const was = new Map();
        for (let u = 0; u <= this.n; u += Math.min(1, 800 / N))
          for (let r = -24; r <= 24; r += 1600 / N) {
            const i = u | 0,
              j = Math.min(this.n, i + 1),
              t = u - i,
              X = Math.round(((lerp(this.x[i], this.x[j], t) + this.tz[i] * r) / 2400 + 0.5) * N - 0.5),
              Z = Math.round(((lerp(this.z[i], this.z[j], t) - this.tx[i] * r) / 2400 + 0.5) * N - 0.5);
            if (X < 0 || Z < 0 || X >= N || Z >= N) continue;
            const k = (Z * N + X) * st;
            if (was.has(k)) continue;
            const n = fn(((X + 0.5) / N - 0.5) * 2400, ((Z + 0.5) / N - 0.5) * 2400);
            if (n === undefined) continue;
            was.set(k, a[k]);
            a[k] = n;
          }
        tex.needsUpdate = true;
        this.S.stage.undo.push(() => {
          for (const [k, o] of was) a[k] = o;
          tex.needsUpdate = true;
        });
      };
    if (!W.htex || !W.htex.image) return;
    put(W.htex, W.htex.image.data, W.htex.image.width, 1, (x, z) => {
      const b = this.bank(x, z),
        h = this.h0(x, z);
      return b > h ? T.DataUtils.toHalfFloat(b) : undefined;
    });
    put(W.ltex, W.lush, Math.sqrt(W.lush.length / 4), 4, (x, z) => {
      const f = this.find(x, z, F);
      if (!f || this.built(f.s)) return undefined;
      const a = Math.abs(f.r);
      return a < 5.9 && this.bank(x, z) > this.h0(x, z) - 0.8 ? 0 : this.bank(x, z) > this.h0(x, z) ? 150 + 100 * noise(x * 0.2, z * 0.2) : undefined;
    });
    // and no leaves or twigs from the wood it runs through
    put(W.ltex, W.lush.subarray(1), Math.sqrt(W.lush.length / 4), 4, (x, z) => {
      const f = this.find(x, z, F);
      return f && Math.abs(f.r) < 30 ? 0 : undefined;
    });
    // no maize and no sunflowers on it, and none of the big weeds from the field it lies on
    const over = (x, z, e) => {
      const f = this.find(x, z, F);
      return f && (this.built(f.s) ? Math.abs(f.r) < 8 : this.bank(x, z) > this.h0(x, z) - e);
    };
    if (v.tallT) for (const k of [0, 1]) put(v.tallT, v.tallT.image.data.subarray(k), 512, 4, (x, z) => (over(x, z, 1) ? 0 : undefined));
    // tall dry grass down the sides, in the lists the game's own weeds are in
    if (!v.wcells) return;
    const L = [],
      d0 = v.wdata,
      cells = [],
      n0 = d0.length;
    for (let s = 2; s < this.n * D - 2; s += 0.42) {
      if (this.built(s)) continue;
      const side = R() < 0.5 ? -1 : 1,
        r = side * (5.4 + R() * R() * 15),
        p = this.at(s, r),
        b = this.bank(p.x, p.z);
      if (b < this.h0(p.x, p.z) || noise(p.x * 0.11, p.z * 0.11) < 0.3) continue;
      const k = R();
      L.push(p.x, b - 0.06, p.z, R() * 6.28, 0.8 + R() * 0.7, 0.45 + R() * 0.6, k < 0.4 ? 2 : k < 0.74 ? 3 : k < 0.84 ? 4 : k < 0.92 ? 5 : 1, R());
    }
    v.wdata = new Float32Array(n0 + L.length);
    v.wdata.set(d0);
    v.wdata.set(L, n0);
    for (const [k, a] of v.wcells) {
      const l = a.filter((i) => !over(d0[i], d0[i + 2], 0.4));
      if (l.length < a.length) cells.push([k, a]), v.wcells.set(k, l);
    }
    for (let i = 0; i < L.length; i += 8) {
      const k = Math.floor(L[i] / v.wq) * 4096 + Math.floor(L[i + 2] / v.wq);
      let a = v.wcells.get(k);
      if (!cells.some((c) => c[0] === k)) cells.push([k, a]), v.wcells.set(k, (a = a ? a.slice() : []));
      a.push(n0 + i);
    }
    v.sq = null;
    this.S.stage.undo.push(() => {
      v.wdata = d0;
      for (const [k, a] of cells) a ? v.wcells.set(k, a) : v.wcells.delete(k);
      v.sq = null;
    });
  }
  // the stretches of bank between the bridges, in pieces short enough to be left out when they are behind him
  *pieces(step = 132) {
    let a = 0;
    const end = this.n * D,
      cuts = [VIA, LAT, TRE];
    while (a < end - 1) {
      const c = cuts.find((q) => a >= q[0] && a < q[1]);
      if (c) {
        a = c[1];
        continue;
      }
      const next = cuts.find((q) => q[0] > a),
        b = Math.min(end, next ? next[0] : end, a + step);
      yield [a, b];
      a = b;
    }
  }
  earth() {
    let mat = this.st.mat;
    this.W.terrainGroup.traverse((o) => o.isMesh && o.material.map && (mat = o.material));
    const wall = new Geo(),
      banks = [];
    for (const [a, b] of this.pieces()) {
      const p = [],
        uv = [],
        ix = [],
        N = 14;
      let row = 0;
      for (let s = a; ; s = Math.min(b, s + 4)) {
        for (let k = 0; k < N; k++) {
          const side = k < N / 2 ? -1 : 1,
            e = side < 0 ? N / 2 - 1 - k : k - N / 2, // 0 at the edge of the top
            q = this.at(s);
          // how far out the side is, down to a little under the ground
          let w = 1;
          for (; w < 34; w += 1) {
            const x = q.x + q.tz * side * (CREST + w),
              z = q.z - q.tx * side * (CREST + w);
            if (this.h0(x, z) > q.y + BED - w / RUN + 0.5) break;
          }
          const t = e === 0 ? -2 : (w * (e - 1)) / (N / 2 - 2),
            r = side * (CREST + t),
            x = q.x + q.tz * r,
            z = q.z - q.tx * r,
            lump = e > 1 ? (noise(x * 0.35, z * 0.35) - 0.5) * 0.45 : 0;
          p.push(x, q.y + BED - Math.max(0, t) / RUN + lump, z);
          uv.push(x / 2400 + 0.5, 0.5 - z / 2400);
        }
        if (s > a) for (let k = 0; k < N - 1; k++) {
          const i = row * N + k;
          ix.push(i, i - N, i + 1, i + 1, i - N, i - N + 1);
        }
        row++;
        if (s >= b) break;
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(ix);
      g.computeVertexNormals();
      if (g.attributes.normal.getY(N) < 0) {
        g.setIndex(ix.map((v, i) => ix[i - (i % 3) + (2 - (i % 3))]));
        g.computeVertexNormals();
      }
      banks.push(g);
      // where the bank ends at a bridge it is held by a wall across it
      for (const [e, d] of [[a, -1], [b, 1]]) if (this.built(e + d * 1)) this.abutment(wall, e, d);
    }
    for (let i = 0; i < banks.length; i += 4) this.st.mesh(mergeGeometries(banks.slice(i, i + 4)), null, { mat });
    this.wall = wall; // drawn with the posts and signals, see poles()
  }
  abutment(g, s, d) {
    const q = this.at(s + d * 0.5),
      h = q.y - this.h0(q.x, q.z) + 1.5,
      w = CREST * 2 + 0.6,
      n = Math.ceil(h / 1.1);
    g.at(q.x, q.y, q.z, q.yaw);
    for (let i = 0; i < n; i++) {
      const y = BED + 0.05 - (i + 0.5) * (h / n),
        out = (i * h) / n / 5;
      g.box(0, y, -d * 0.2, w + out * 2, h / n - 0.04, 2 + out * 0.4, STONE[(i * 3 + (s | 0)) % 5]);
    }
    // wing walls that follow the slope down
    for (const k of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const y = (i + 1) * (h / 9),
          r = CREST + (i + 0.5) * (h / 9) * RUN;
        g.box(k * r, BED - y - 6 + 0.4, -d * 0.1, (h / 9) * RUN + 0.02, 12, 1.1, STONE[(i + 2) % 5]);
      }
    this.st.solid(q.x, q.y - h - 2, q.z, w + h / 4, h + 2 + BED, 2.2, q.yaw);
    for (const k of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const y = ((i + 1) * h) / 3,
          p = this.at(s + d * 0.5, k * (CREST + (i + 0.5) * (h / 3) * RUN));
        this.st.solid(p.x, q.y + BED - y - 9, p.z, (h / 3) * RUN, 9.4, 1.1, q.yaw);
      }
    }
  }
  // ballast, sleepers and rails: written straight into arrays, there are thirteen thousand sleepers
  track() {
    const end = this.n * D,
      grit = gravel();
    // two sets: what is always seen, and what only counts close to the camera (stones, the sides of rails and sleepers), see near()
    this.fine = [];
    const set = () => ({ p: [], n: [], c: [], ix: [] }),
      col = new T.Color(),
      done = (e) => {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(e.p, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(e.n, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(e.c, 3));
        g.setIndex(e.ix);
        return this.st.mesh(g, null, { shadow: false, mat: grit });
      };
    let far = set(),
      near = set(),
      to = far;
    const quad = (P, N, hex, k = 1) => {
      const { p, n, c, ix } = to,
        o = p.length / 3;
      col.set(hex).multiplyScalar(k);
      for (const v of P) p.push(...v), n.push(...N), c.push(col.r, col.g, col.b);
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    for (let a = 0; a < end; a += 66) {
      const b = Math.min(end, a + 66);
      to = far;
      const at = (q, r, y, f = 0) => [q.x + q.tz * r + q.tx * f, q.y + y, q.z - q.tx * r + q.tz * f];
      for (let s = a; s < b - 0.01; s += 4) {
        const q = this.at(s),
          e = this.at(Math.min(b, s + 4)),
          left = [q.tz, 0, -q.tx],
          right = [-q.tz, 0, q.tx],
          up = [0, 1, 0],
          strip = (r0, y0, r1, y1, N, hex, k) => quad([at(q, r0, y0), at(e, r0, y0), at(e, r1, y1), at(q, r1, y1)], N, hex, k);
        const k = 0.86 + 0.28 * noise(s * 0.13, 3);
        // ballast: darker and brown between the rails, where the oil falls
        strip(4.02, -0.24, -4.02, -0.24, up, '#5f5a52', k);
        for (const t of [-2.1, 2.1]) strip(t + 0.6, -0.225, t - 0.6, -0.225, up, '#433c34', k);
        strip(4.85, -0.66, 4.02, -0.24, [left[0] * 0.45, 0.89, left[2] * 0.45], '#5a554d', k);
        strip(-4.02, -0.24, -4.85, -0.66, [right[0] * 0.45, 0.89, right[2] * 0.45], '#5a554d', k);
        for (const t of [-2.1, 2.1])
          for (const w of [-0.755, 0.755]) {
            strip(t + w + 0.036, 0, t + w - 0.036, 0, up, t < 0 ? '#a9adad' : '#8f8a80');
            to = near;
            strip(t + w + 0.036, -0.17, t + w + 0.036, 0, left, '#4a3a2e');
            strip(t + w - 0.036, 0, t + w - 0.036, -0.17, right, '#4a3a2e');
            strip(t + w + 0.075, -0.155, t + w - 0.075, -0.155, up, '#4a3a2e');
            to = far;
          }
      }
      for (let s = a + 0.3; s < b; s += 0.66) {
        const q = this.at(s);
        for (const t of [-2.1, 2.1]) {
          const j = (noise(s * 7, t) - 0.5) * 0.08,
            h = WOOD[(s * 3) % 3 | 0],
            A = (r, y, f) => at(q, t + r, y, f + j);
          quad([A(1.28, -0.17, -0.13), A(1.28, -0.17, 0.13), A(-1.28, -0.17, 0.13), A(-1.28, -0.17, -0.13)], [0, 1, 0], h, 0.8 + 0.4 * noise(s * 3, t));
          to = near;
          quad([A(-1.28, -0.24, -0.13), A(1.28, -0.24, -0.13), A(1.28, -0.17, -0.13), A(-1.28, -0.17, -0.13)], [-q.tx, 0, -q.tz], h, 0.6);
          quad([A(1.28, -0.24, 0.13), A(-1.28, -0.24, 0.13), A(-1.28, -0.17, 0.13), A(1.28, -0.17, 0.13)], [q.tx, 0, q.tz], h, 0.6);
          to = far;
        }
      }
      // loose stones that stand up: on the shoulders, between the tracks and along the rails. They are what rushes past when you fly low
      const { p, n, c, ix } = near;
      for (let s = a; s < b; s += 0.42)
        for (const [r0, r1, y] of [[4.0, 4.7, -0.3], [-0.75, 0.75, -0.24], [2.95, 4.0, -0.24]]) {
          const q = this.at(s + rr(0, 0.42)),
            r = rr(r0, r1),
            k = rr(0.035, 0.08),
            f = rr(0, 6),
            P = [0, 2.1, 4.2].map((e) => at(q, r + Math.cos(f + e) * k, y - 0.02, Math.sin(f + e) * k)),
            t = at(q, r, y + k * rr(0.35, 0.7)),
            o = p.length / 3,
            c0 = rr(0.05, 0.13);
          p.push(...P[0], ...P[1], ...P[2], ...t);
          for (const e of [0, 2.1, 4.2]) n.push(Math.cos(f + e) * 0.7 * q.tz + Math.sin(f + e) * 0.7 * q.tx, 0.7, -Math.cos(f + e) * 0.7 * q.tx + Math.sin(f + e) * 0.7 * q.tz);
          n.push(0, 1, 0);
          for (let e = 0; e < 4; e++) c.push(c0, c0 * 0.94, c0 * 0.86);
          ix.push(o, o + 1, o + 3, o + 1, o + 2, o + 3, o + 2, o, o + 3);
        }
      const mid = this.at((a + b) / 2);
      this.fine.push({ m: done(near), x: mid.x, z: mid.z });
      near = set();
      if (((a / 66) | 0) % 6 === 5 || b >= end) done(far), (far = set());
    }
  }
  // what only counts close to the camera
  near(c) {
    for (const f of this.fine) f.m.visible = Math.hypot(f.x - c.x, f.z - c.z) < 95;
  }
  // a bar from a to b, points in the frame [r, y, s'] of q, and something to fly into all along it
  bar(g, q, a, b, w, c, solid = true, h = w) {
    const W = (p) => [q.x + q.tz * p[0] + q.tx * p[2], q.y + p[1], q.z - q.tx * p[0] + q.tz * p[2]],
      A = W(a),
      B = W(b),
      d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
      l = Math.hypot(...d) || 1,
      flat = Math.hypot(d[0], d[2]);
    const yaw = flat < 0.01 ? q.yaw : Math.atan2(d[0], d[2]);
    g.at((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, yaw, -Math.asin(clamp(d[1] / l, -1, 1))).box(0, 0, 0, w, h, l, c);
    if (!solid) return;
    const steep = Math.abs(d[1]) / l,
      n = steep < 0.02 || steep > 0.999 ? 1 : Math.ceil(Math.abs(d[1]) / 0.8);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        x = A[0] + d[0] * t,
        z = A[2] + d[2] * t,
        y0 = Math.min(A[1], B[1]) + (Math.abs(d[1]) * i) / n,
        k = d[1] < 0 ? 1 - t : t;
      this.st.solid(A[0] + d[0] * k, n === 1 && steep < 0.02 ? y0 - h / 2 : y0, A[2] + d[2] * k, w, n === 1 && steep < 0.02 ? h : Math.abs(d[1]) / n, Math.max(w, flat / n), yaw);
    }
  }
  // the stone viaduct: twelve arches
  viaduct() {
    const wall = masonry(),
      n = 12,
      L = (VIA[1] - VIA[0]) / n,
      hw = 5.1,
      th = 1.7, // half a pier
      rise = 6.2,
      crown = -1.75,
      g = new Geo(); // all twelve in one: nothing on it ever breaks, and each mesh costs up to three draw calls
    for (let i = 0; i < n; i++) {
      const q = this.at(VIA[0] + L * (i + 0.5));
      const half = L / 2,
        span = half - th,
        N = 14,
        f = (z) => (Math.abs(z) >= span ? -99 : crown - rise * (1 - Math.sqrt(Math.max(0, 1 - (z / span) ** 2))));
      g.at(q.x, q.y, q.z, q.yaw);
      for (let k = 0; k < N; k++) {
        const z0 = -span + (2 * span * k) / N,
          z1 = -span + (2 * span * (k + 1)) / N,
          a = Math.max(crown - rise, f(z0)),
          b = Math.max(crown - rise, f(z1)),
          c = STONE[(k * 7 + i) % 5];
        for (const s of [-1, 1]) {
          const w = s * hw,
            Q = (A, B, C, E, col) => (s > 0 ? g.quad(A, E, C, B, col) : g.quad(A, B, C, E, col));
          // the ring of the arch stands a little proud of the wall
          Q([w * 1.012, a, z0], [w * 1.012, b, z1], [w * 1.012, b + 0.85, z1], [w * 1.012, a + 0.85, z0], STONE[(k * 3) % 5]);
          Q([w, a + 0.4, z0], [w, b + 0.4, z1], [w, -0.75, z1], [w, -0.75, z0], c);
        }
        g.quad([-hw, a, z0], [hw, a, z0], [hw, b, z1], [-hw, b, z1], '#5b554b');
        if (k % 2) continue;
        const y = Math.max(crown - rise, Math.min(f(z0 || 0.01), f(-span + (2 * span * (k + 2)) / N)) * 0.5 + Math.max(a, b) * 0.5),
          m = this.at(VIA[0] + L * (i + 0.5) + (z0 + z1) / 2 + (z1 - z0) / 2);
        this.st.solid(m.x, q.y + y, m.z, hw * 2, -0.3 - y, (4 * span) / N, q.yaw);
      }
      // spandrel band, cornice and parapet
      g.box(0, -0.55, 0, hw * 2 + 0.7, 0.42, L + 0.1, STONE[2]).box(0, -0.3, 0, hw * 2 + 0.3, 0.16, L + 0.1, '#6b655a');
      for (const s of [-1, 1]) {
        for (let k = 0; k < 6; k++) g.box(s * (hw + 0.02), 0.12, -half + (k + 0.5) * (L / 6), 0.42, 0.82 + (k % 2) * 0.03, L / 6 - 0.05, STONE[(k + i * 2) % 5]);
        g.box(s * (hw + 0.02), 0.58, 0, 0.58, 0.14, L + 0.04, '#8a8375');
        const m = this.at(VIA[0] + L * (i + 0.5), s * (hw + 0.02));
        this.st.solid(m.x, q.y - 0.4, m.z, 0.5, 1.05, L + 0.1, q.yaw);
      }
      // the pier at the far end
      if (i < n - 1) {
        const e = this.at(VIA[0] + L * (i + 1)),
          gy = Math.min(this.h0(e.x - e.tz * 5, e.z + e.tx * 5), this.h0(e.x + e.tz * 5, e.z - e.tx * 5)) - 1.2,
          top = e.y - 0.7,
          h = top - gy,
          m = Math.ceil(h / 1.3);
        g.at(e.x, gy, e.z, e.yaw);
        for (let k = 0; k < m; k++) {
          const t = 1 + (0.13 * (m - k)) / m,
            y = ((k + 0.5) * h) / m;
          g.box(0, y, 0, hw * 2 * t, h / m - 0.05, th * 2 * t, STONE[(k * 2 + i) % 5]).box(0, y + h / m / 2, 0, hw * 2 * t - 0.12, 0.12, th * 2 * t - 0.12, '#4f4a42');
        }
        g.box(0, h - rise - 1.2, 0, hw * 2 + 0.9, 0.45, th * 2 + 0.7, '#8a8375');
        this.st.solid(e.x, gy, e.z, hw * 2.14, h, th * 2.14, e.yaw);
      }
    }
    g.at(0, 0, 0);
    this.st.mesh(g, null, { mat: wall });
  }
  // steel lattice over the main road: two trusses with the tracks between them
  lattice() {
    const [a, b] = LAT,
      n = 10,
      L = (b - a) / n,
      H = 7.6,
      w = 6;
    const g = new Geo();
    for (let i = 0; i < n; i++) {
      const q = this.at(a + L * (i + 0.5)),
        z0 = -L / 2,
        z1 = L / 2;
      for (const s of [-1, 1]) {
        const r = s * w;
        this.bar(g, q, [r, -0.5, z0], [r, -0.5, z1], 0.42, STEEL, true, 0.9);
        if (i > 0 && i < n - 1) this.bar(g, q, [r, H, z0], [r, H, z1], 0.4, STEEL, true, 0.5);
        // posts, and the ends that lean
        if (i === 0) this.bar(g, q, [r, -0.2, z0], [r, H, z1], 0.4, STEEL);
        else if (i === n - 1) this.bar(g, q, [r, H, z0], [r, -0.2, z1], 0.4, STEEL);
        else {
          this.bar(g, q, [r, 0, z0], [r, H, z0], 0.3, STEEL2);
          i % 2 ? this.bar(g, q, [r, H, z0], [r, 0, z1], 0.26, RUST) : this.bar(g, q, [r, 0, z0], [r, H, z1], 0.26, RUST);
          this.bar(g, q, [r, H / 2, z0], [r, H / 2, z1], 0.14, STEEL2);
        }
        if (i === n - 1) continue;
        // gusset plates with their rows of rivets
        g.at(q.x, q.y, q.z, q.yaw);
        for (const y of [0.1, H - 0.1]) if (i || y > 1) {
          g.box(r + s * 0.22, y, i ? z0 : z1, 0.05, 1.1, 1.3, STEEL);
          for (let k = 0; k < 6; k++) g.box(r + s * 0.26, y - 0.4 + (k % 3) * 0.4, (i ? z0 : z1) + (k < 3 ? -0.45 : 0.45), 0.05, 0.07, 0.07, STEEL2);
        }
      }
      // over the roofs
      if (i > 0) {
        this.bar(g, q, [-w, H, z0], [w, H, z0], 0.3, STEEL2, true, 0.55);
        if (i < n - 1) this.bar(g, q, [-w, H, z0], [w, H, z1], 0.16, RUST, false), this.bar(g, q, [w, H, z0], [-w, H, z1], 0.16, RUST, false);
        for (const s of [-1, 1]) this.bar(g, q, [s * w, H - 1.5, z0], [s * (w - 1.5), H, z0], 0.18, STEEL2);
      }
      // under the rails
      for (const z of [z0, 0]) this.bar(g, q, [-w, -0.75, z], [w, -0.75, z], 0.26, STEEL2, false, 0.6);
      for (const r of [-2.9, -1.3, 1.3, 2.9]) this.bar(g, q, [r, -0.6, z0], [r, -0.6, z1], 0.2, STEEL2, false, 0.5);
      const f = this.at(a + L * (i + 0.5));
      this.st.solid(f.x, f.y - 1, f.z, w * 2, 0.78, L, f.yaw);
    }
    // one pier on each side of the road, and the sign for how high a lorry may be
    for (const s of [a + 22, b - 20]) {
      const e = this.at(s),
        gy = this.h0(e.x, e.z) - 1,
        h = e.y - 1 - gy;
      g.at(e.x, gy, e.z, e.yaw);
      for (let k = 0; k < 5; k++) g.box(0, ((k + 0.5) * h) / 5, 0, 12.6 - k * 0.12, h / 5 - 0.03, 2 - k * 0.06, CONC[k % 3]);
      this.st.solid(e.x, gy, e.z, 12.6, h, 2, e.yaw);
    }
    this.st.mesh(g);
  }
  // Concrete over the line where the hill used to come down on it. The wall is towards the hill, the other side is open between pillars.
  gallery() {
    const [a, b] = GAL,
      n = 20,
      L = (b - a) / n,
      H = 6.3,
      n0 = 4;
    let mat = this.st.mat;
    this.W.terrainGroup.traverse((o) => o.isMesh && o.material.map && (mat = o.material));
    for (let j = 0; j < n0; j++) {
      const g = new Geo(),
        p = [],
        uv = [],
        ix = [];
      for (let i = (j * n) / n0; i < ((j + 1) * n) / n0; i++) {
        const q = this.at(a + L * (i + 0.5)),
          c = CONC[i % 3];
        g.at(q.x, q.y, q.z, q.yaw);
        // wall with its shutter marks
        for (let k = 0; k < 4; k++) g.box(-5.55, -0.7 + (k + 0.5) * 1.76, 0, 0.7, 1.72, L - 0.03, CONC[(i + k) % 3]);
        g.box(-5.25, 0.2, 0, 0.3, 0.9, L, '#5e5b55'); // and the cable duct along the foot of it
        g.box(0.1, H + 0.35, 0, 12.4, 0.7, L - 0.02, c);
        for (const z of [-L / 4, L / 4]) g.box(0.1, H - 0.18, z, 11, 0.4, 0.45, '#66635c'); // beams across
        g.box(5.6, H - 0.05, 0, 0.75, 0.9, L, '#6f6c65');
        // pillar on a footing, with a corbel
        g.box(5.6, H / 2 - 0.4, -L / 2, 0.75, H, 0.85, CONC[(i + 1) % 3]).box(5.6, H - 0.75, -L / 2, 0.8, 0.6, 1.7, '#6f6c65', 1, 1).box(5.6, -0.45, -L / 2, 1.1, 0.6, 1.3, '#66635c');
        g.box(5.6, 0.15, 0, 0.35, 0.18, L, '#66635c').box(5.6, -0.2, 0, 0.3, 0.5, L, '#5e5b55');
        // streaks where the water comes through
        if (i % 3 === 0) g.box(5.99, H - 0.9, L / 5, 0.02, 1.6, 0.35, '#4b4a42').box(-5.19, 3.4, L / 6, 0.02, 3.4, 0.5, '#54524a');
        const s = (r, y, w, h, d, z = 0) => {
          const m = this.at(a + L * (i + 0.5) + z, r);
          this.st.solid(m.x, q.y + y, m.z, w, h, d, q.yaw);
        };
        s(-5.55, -1, 0.75, H + 1.6, L + 0.05);
        s(0.1, H, 12.4, 1.4, L + 0.05);
        s(5.6, H - 0.5, 0.75, 0.6, L);
        s(5.6, -1, 0.75, H + 1, 0.85, -L / 2);
        s(5.6, -0.7, 0.4, 0.95, L);
        if (i === n - 1) {
          g.box(5.6, H / 2 - 0.4, L / 2, 0.75, H, 0.85, c);
          s(5.6, -1, 0.75, H + 1, 0.85, L / 2);
        }
      }
      // earth and grass on top, out from the hill
      const R0 = [-19, -13, -9, -6, -2, 2, 5.4, 6.2, 6.25];
      let row = 0;
      for (let s = (j * (b - a)) / n0; s <= ((j + 1) * (b - a)) / n0 + 0.01; s += (b - a) / n0 / 6) {
        const q = this.at(a + s);
        R0.forEach((r, k) => {
          const x = q.x + q.tz * r,
            z = q.z - q.tx * r,
            top = q.y + H + [0, 1.2, 1.9, 2, 1.8, 1.4, 1.05, 0.9, 0.3][k] + (k && k < 6 ? (noise(x * 0.2, z * 0.2) - 0.5) * 0.9 : 0),
            y = k ? (k === 1 ? lerp(this.h0(x, z), top, 0.55) : top) : this.h0(x, z) - 0.6;
          p.push(x, y, z);
          uv.push(x / 2400 + 0.5, 0.5 - z / 2400);
          if (row && k) {
            const i = row * R0.length + k,
              m = i - R0.length;
            ix.push(i - 1, i, m, i - 1, m, m - 1);
          }
        });
        row++;
      }
      this.st.mesh(g);
      const e = new T.BufferGeometry();
      e.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      e.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      e.setIndex(ix);
      e.computeVertexNormals();
      this.st.mesh(e, null, { mat });
    }
    // the hill behind the wall, as something to fly into, and the two faces
    const g = new Geo();
    for (let i = 0; i < 10; i++) {
      const m = this.at(a + ((i + 0.5) * (b - a)) / 10, -9.2),
        q = this.at(a + ((i + 0.5) * (b - a)) / 10);
      this.st.solid(m.x, q.y - 3, m.z, 6.6, H + 4.4, (b - a) / 10, q.yaw);
    }
    for (const [s, d] of [[a, -1], [b, 1]]) {
      const q = this.at(s + d * 0.3);
      g.at(q.x, q.y, q.z, q.yaw);
      g.box(0, H + 1.1, 0, 13.4, 1.9, 0.7, CONC[2]).box(0, H + 2.1, 0, 13.8, 0.22, 0.95, '#8a877f');
      for (let k = 0; k < 5; k++) g.box(-6.6 - k * 1.7, (H + 2.4 - k * 1.5) / 2 - 1.5, 0, 1.72, H + 2.4 - k * 1.5 + 3, 0.7, CONC[k % 3]);
      // black and yellow, long since dirty
      for (let k = 0; k < 6; k++) g.box(5.6, 0.4 + k * 0.4, d * 0.18, 0.8, 0.2, 0.9, k % 2 ? '#8a7434' : '#24231f');
      this.st.solid(q.x, q.y + H, q.z, 13.4, 2.2, 0.7, q.yaw);
      const m = this.at(s + d * 0.3, -10);
      this.st.solid(m.x, q.y - 3, m.z, 8.4, H + 3.5, 0.7, q.yaw);
    }
    this.st.mesh(g);
  }
  // steel towers, twenty metres high in the middle
  trestle() {
    const [a, b] = TRE,
      n = 10,
      L = (b - a) / n;
    let g = new Geo();
    for (let i = 0; i < n; i++) {
      const m = 3;
      for (let k = 0; k < m; k++) {
        const q = this.at(a + L * i + (L / m) * (k + 0.5)),
          l = L / m,
          z0 = -l / 2,
          z1 = l / 2;
        for (const s of [-1, 1]) {
          // plate girder with stiffeners
          this.bar(g, q, [s * 3.3, -1.45, z0 - 0.03], [s * 3.3, -1.45, z1 + 0.03], 0.16, STEEL, false, 1.7);
          for (const y of [-0.62, -2.28]) this.bar(g, q, [s * 3.3, y, z0 - 0.03], [s * 3.3, y, z1 + 0.03], 0.5, STEEL2, false, 0.07);
          g.at(q.x, q.y, q.z, q.yaw);
          for (let u = 0; u < 5; u++) g.box(s * 3.44, -1.45, z0 + (u + 0.5) * (l / 5), 0.16, 1.6, 0.06, STEEL2);
          // walkway and railing
          g.box(s * 4.95, -0.52, 0, 1.2, 0.08, l, WOOD[(i + k) % 3]);
          for (const y of [0.05, 0.55]) g.box(s * 5.5, y, 0, 0.06, 0.06, l, RUST);
          for (const u of [-l / 4, l / 4]) g.box(s * 5.5, 0, u, 0.07, 1.15, 0.07, RUST).box(s * 4.6, -0.85, u, 1.9, 0.1, 0.1, STEEL2);
          const r = this.at(a + L * i + (L / m) * (k + 0.5), s * 5.5);
          this.st.solid(r.x, q.y - 0.55, r.z, 0.08, 1.15, l, q.yaw);
        }
        g.box(0, -0.42, 0, 8.6, 0.22, l, '#3a342d');
        this.bar(g, q, [-3.3, -2.1, z0], [3.3, -0.9, z0], 0.14, RUST, false);
        this.bar(g, q, [3.3, -2.1, z0], [-3.3, -0.9, z0], 0.14, RUST, false);
        this.st.solid(q.x, q.y - 0.6, q.z, 11, 0.35, l, q.yaw);
        this.st.solid(q.x, q.y - 2.3, q.z, 7, 1.75, l, q.yaw);
      }
      // a tower: two frames six metres apart, legs that lean out
      if (i) {
        const q = this.at(a + L * i),
          foot = (r, z) => this.h0(q.x + q.tz * r + q.tx * z, q.z - q.tx * r + q.tz * z) - q.y,
          deep = -Math.min(foot(-5, 0), foot(5, 0)),
          out = (y) => 3.3 + (-y - 2.3) * 0.13,
          lv = Math.max(1, Math.round((deep - 2.3) / 5.2));
        for (const z of [-3, 3]) {
          for (const s of [-1, 1]) {
            const e = -deep - 0.6;
            this.bar(g, q, [s * 3.3, -2.3, z], [s * out(e), e, z], 0.42, STEEL);
            const p = [s * out(e), z],
              gy = foot(...p);
            g.at(q.x, q.y, q.z, q.yaw).box(p[0], gy + 0.1, p[1], 1.7, 1.6, 1.7, CONC[(i + s + 3) % 3], 0.8, 0.8);
          }
          for (let k = 0; k <= lv; k++) {
            const y = -2.5 - ((deep - 3.2) * k) / lv,
              y2 = -2.5 - ((deep - 3.2) * (k + 1)) / lv;
            if (k) this.bar(g, q, [-out(y), y, z], [out(y), y, z], 0.24, STEEL2);
            if (k < lv) this.bar(g, q, [-out(y), y, z], [out(y2), y2, z], 0.15, RUST), this.bar(g, q, [out(y), y, z], [-out(y2), y2, z], 0.15, RUST);
          }
        }
        for (const s of [-1, 1])
          for (let k = 1; k <= lv; k++) {
            const y = -2.5 - ((deep - 3.2) * k) / lv,
              u = y + (deep - 3.2) / lv;
            this.bar(g, q, [s * out(y), y, -3], [s * out(y), y, 3], 0.2, STEEL2);
            this.bar(g, q, [s * out(y), y, -3], [s * out(u), u, 3], 0.13, RUST);
          }
      }
      if (i % 5 === 4) this.st.mesh(g), (g = new Geo()); // two meshes, not ten
    }
  }
  // The siding: a track that leaves the main line to the right and ends in the wood, on a bed of its own
  siding() {
    const g = new Geo(),
      at = (s, r, y) => {
        const p = this.at(s, r, y);
        return [p.x, p.y, p.z];
      },
      strip = (a, b, r0, y0, r1, y1, c) => g.quad(at(a, spur(a) + r0, y0), at(b, spur(b) + r0, y0), at(b, spur(b) + r1, y1), at(a, spur(a) + r1, y1), c);
    for (let s = PTS; s < PTS + SPUR; s += 4) {
      const e = s + 4,
        q = this.at(s, spur(s)),
        deep = this.h0(q.x, q.z) - q.y - 0.8;
      strip(s, e, 1.5, -0.23, -1.5, -0.23, '#55504a');
      strip(s, e, -1.5, -0.23, -1.5 + deep * 1.5, deep, '#4a4638');
      if (spur(s) < -8) strip(s, e, 1.5 - deep * 1.5, deep, 1.5, -0.23, '#4a4638');
      for (const w of [-0.755, 0.755]) strip(s, e, w + 0.036, 0, w - 0.036, 0, '#8b7c6c'), strip(s, e, w - 0.036, 0, w - 0.036, -0.2, '#4a3a2e'), strip(s, e, w + 0.036, -0.2, w + 0.036, 0, '#4a3a2e');
      this.st.solid(q.x, q.y - 1.2, q.z, 3.4, 1, 4, q.yaw);
    }
    for (let s = PTS + 8; s < PTS + SPUR; s += 0.66) {
      const q = this.at(s, spur(s), -0.2);
      g.at(q.x, q.y, q.z, q.yaw).box(0, 0, 0, 2.5, 0.1, 0.25, WOOD[(s * 3) % 3 | 0]);
    }
    // the stop at the end, and the lever our people hold
    const q = this.at(PTS + SPUR, spur(PTS + SPUR));
    g.at(q.x, q.y, q.z, q.yaw).box(0, 0.9, 0.3, 2.6, 0.36, 0.4, '#6f3a2c').box(-0.8, 0.4, 0.5, 0.22, 1.3, 0.3, STEEL2).box(0.8, 0.4, 0.5, 0.22, 1.3, 0.3, STEEL2);
    const p = this.at(PTS + 1, -5.1);
    g.at(p.x, p.y, p.z, p.yaw).box(0, -0.35, 0, 0.6, 0.2, 0.9, STEEL2).box(0.05, 0.25, 0.1, 0.07, 1.2, 0.07, '#8b7c6c', 1, 1).box(0.05, 0.86, 0.1, 0.16, 0.16, 0.16, '#a8a08c');
    g.at(0, 0, 0);
    this.st.mesh(g);
  }
  // The end of the line: the wall of the goods dock along the inside of the last curve, lamps on it, and the station
  dock() {
    const [a, b] = BEND,
      n = 28,
      L = (b + 14 - a) / n,
      W0 = 6.3, // to the face of the wall
      H = 4.6;
    this.lamps = [];
    let g = new Geo();
    for (let i = 0; i < n; i++) {
      const q = this.at(a + L * (i + 0.5), W0 + 0.6),
        k = L * (1 - 0.0035 * W0) + 0.12;
      g.at(q.x, q.y, q.z, q.yaw);
      for (let u = 0; u < 4; u++) g.box(0, -0.9 + (u + 0.5) * 1.38, 0, 1.2, 1.35, k - 0.04, CONC[(i + u) % 3]);
      g.box(-0.05, H + 0.02, 0, 1.45, 0.24, k, '#8a877f');
      for (let u = 0; u < 3; u++) g.box(-0.66, 0.5 + u * 1.2, 0, 0.14, 0.24, k, '#4b4035'); // timber the wagons may rub against
      if (i % 2) g.box(-0.63, 2.1, k / 2 - 0.3, 0.05, 3.4, 0.35, '#54524a');
      this.st.solid(q.x, q.y - 1.5, q.z, 1.36, H + 1.7, k, q.yaw);
      if (i % 4 === 2) {
        g.cyl(0.3, H + 1.7, 0, 0.06, 3.2, '#3a3d3a', 6).box(-0.35, H + 3.25, 0, 1.3, 0.08, 0.08, '#3a3d3a').box(-0.95, H + 3.14, 0, 0.42, 0.14, 0.3, '#1d1f20');
        this.lamps.push([q.x - q.tz * 0.95, q.y + H + 3.04, q.z + q.tx * 0.95]);
      }
    }
    g.at(0, 0, 0);
    this.st.mesh(g);
    // platforms, a low house with its windows lit, a water tower, crates for the guns
    g = new Geo();
    const S0 = STATION;
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const q = this.at(S0 + 6 + i * 12, s * 6.4);
        g.at(q.x, q.y, q.z, q.yaw).box(0, 0.1, 0, 4.4, 1.7, 12, CONC[i % 3]).box(-s * 2.1, 0.98, 0, 0.35, 0.07, 12, '#b9b5a6');
        this.st.solid(q.x, q.y - 1.6, q.z, 4.4, 2.55, 12, q.yaw);
      }
    const h = this.at(S0 + 40, 14.5);
    g.at(h.x, h.y - 1.5, h.z, h.yaw).box(0, 3.1, 0, 9, 6.2, 30, '#6e6152').box(-3, 5, 0, 7.6, 0.24, 31, '#3b3631', 1, 1).box(0, 6.9, 0, 10, 1.6, 31.5, '#4d3a32', 0.3, 0.98);
    for (let i = 0; i < 8; i++) {
      g.box(-4.53, 3.2, -13 + i * 3.7, 0.06, 1.5, 1.1, i === 2 || i === 5 ? '#1b1a18' : '#e2b56a').box(-6.4, 3.5, -13 + i * 3.7, 0.16, 3, 0.16, '#3a3d3a');
      if (i % 2) this.lamps.push([h.x - h.tz * 6.2, h.y + 3.3, h.z + h.tx * 6.2 + (i - 3.5) * 3.6 * h.tz]);
    }
    this.st.solid(h.x, h.y - 3, h.z, 9, 11, 30, h.yaw);
    const w = this.at(S0 + 78, -13);
    for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) g.at(w.x, w.y, w.z, w.yaw).box(x, 3, z, 0.24, 9, 0.24, STEEL);
    g.cyl(0, 9, 0, 2.7, 3.4, '#5a4a3a', 14).cyl(0, 11, 0, 2.9, 0.7, '#3b3631', 14, 'y', 0.4);
    this.st.solid(w.x, w.y - 2, w.z, 4.6, 13, 4.6, w.yaw);
    for (let i = 0; i < 9; i++) {
      const c = this.at(S0 + 8 + i * 5.2, -7 - (i % 3) * 0.7);
      g.at(c.x, c.y + 0.95, c.z, c.yaw + i * 0.3).box(0, 0.4, 0, 1.1, 0.8, 1.9, ['#59603f', '#525a3b', '#616845'][i % 3]);
    }
    g.at(0, 0, 0);
    this.st.mesh(g);
  }
  // telegraph poles on the north side, kilometre posts, and signals
  poles() {
    const pos = [],
      end = this.n * D;
    let g = new Geo(),
      last = null,
      i = 0;
    for (let s = 26; s < end; s += 46, i++) {
      const b = this.built(s, 3) || (s > GAL[0] - 6 && s < GAL[1] + 6) || (s > PTS - 4 && s < PTS + SPUR + 4) || s > BEND[0] - 10;
      if (b) {
        last = null;
        continue;
      }
      const q = this.at(s, -8.4),
        y = Math.max(this.h0(q.x, q.z), this.bank(q.x, q.z)) - 0.4,
        h = q.y + 6.6 - y,
        lean = rr(-0.025, 0.025);
      g.at(q.x, y, q.z, q.yaw, lean, rr(-0.02, 0.02)).cyl(0, h / 2, 0, 0.15, h, WOOD[i % 3], 7, 'y', 0.1);
      for (const e of [0.35, 0.95]) {
        g.box(0, h - e, 0, 1.9, 0.11, 0.11, '#3a322a');
        for (const r of [-0.85, -0.4, 0.4, 0.85]) g.cyl(r, h - e + 0.13, 0, 0.045, 0.14, '#6d7d78', 5);
      }
      this.st.solid(q.x, y, q.z, 0.26, h, 0.26, q.yaw);
      const tops = [];
      for (const e of [0.35, 0.95]) for (const r of [-0.85, 0.85, 0.4]) tops.push([q.x + q.tz * r, y + h - e + 0.18, q.z - q.tx * r]);
      if (last)
        for (let k = 0; k < tops.length; k++)
          for (let u = 0; u < 6; u++) {
            const f = (t) => [lerp(last[k][0], tops[k][0], t), lerp(last[k][1], tops[k][1], t) - 3.2 * t * (1 - t) * (0.8 + 0.1 * k), lerp(last[k][2], tops[k][2], t)];
            pos.push(...f(u / 6), ...f((u + 1) / 6));
          }
      last = tops;
      if (i % 20 === 19) this.st.mesh(g), (g = new Geo());
    }
    this.st.mesh(g);
    const w = new T.BufferGeometry();
    w.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    this.st.g.add(new T.LineSegments(w, new T.LineBasicMaterial({ color: 0x14150f, transparent: true, opacity: 0.6 })));
    g = this.wall;
    for (let s = 100; s < end; s += 100) {
      if (this.built(s, 1) || (s > GAL[0] && s < GAL[1]) || s > BEND[0]) continue;
      const q = this.at(s, 5);
      g.at(q.x, q.y + BED, q.z, q.yaw).box(0, 0.45, 0, 0.18, 1, 0.1, '#b9b5a6').box(0, 0.82, 0, 0.2, 0.1, 0.12, '#1d1d1b');
    }
    // low posts with a pale top along the free track, close together: they tell you how fast you are
    for (let s = 34; s < end; s += 11) {
      if (this.built(s, 3) || s > BEND[0] - 8 || (s > GAL[0] - 4 && s < GAL[1] + 4) || Math.abs(((s + 50) % 100) - 50) < 3) continue;
      const q = this.at(s, 4.98);
      g.at(q.x, q.y + BED, q.z, q.yaw, rr(-0.06, 0.06), rr(-0.05, 0.05)).box(0, 0.42, 0, 0.13, 0.96, 0.13, CONC[(s | 0) % 3]).box(0, 0.86, 0, 0.14, 0.16, 0.14, '#c9c4b4');
      this.st.solid(q.x, q.y + BED, q.z, 0.14, 0.94, 0.14, q.yaw);
    }
    this.signals = [];
    for (const [s, red] of [[640, 0], [1080, 1], [1560, 0], [2210, 1]]) {
      const q = this.at(s, 5.2);
      g.at(q.x, q.y + BED, q.z, q.yaw).cyl(0, 2.8, 0, 0.08, 5.6, '#54575a', 7).box(0, 5.1, 0.02, 0.5, 1.35, 0.24, '#17181a').box(0, 5.1, 0.16, 0.72, 1.6, 0.04, '#17181a').box(0, 0.3, 0, 0.6, 0.6, 0.5, '#77746c');
      for (let k = 0; k < 9; k++) g.box(0.26, 0.6 + k * 0.42, 0, 0.36, 0.04, 0.04, '#54575a');
      this.st.solid(q.x, q.y + BED, q.z, 0.3, 5.8, 0.3, q.yaw);
      this.signals.push([q.x - q.tx * -0.2, q.y + BED + 5.1 + (red ? 0.35 : -0.35), q.z, red]);
    }
    this.st.mesh(g);
  }
}
const F = {};
