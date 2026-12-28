import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth, rng, noise, fbm, Geo, matte, sharedNoise } from './util.js';
import { RUIN_FLATS, ruinClear, paintRuins, buildRuins } from './ruins.js';
export const S = 2400,
  HALF = S / 2;
export const BASE = { x: 30, z: 860 };
const FLAT = [
  // sites that are levelled
  { x: BASE.x, z: BASE.z, r: 70 },
  { x: 0, z: -350, r: 210 },
  { x: 390, z: -430, r: 75 },
  { x: -380, z: -800, r: 80 },
  { x: -230, z: 700, r: 60 },
  { x: 260, z: 760, r: 110 },
  { x: -560, z: -380, r: 45 },
  { x: 430, z: -840, r: 60 },
  ...RUIN_FLATS,
];
export const SITES = { village: FLAT[1], silo: FLAT[2], battery: FLAT[3], bando: FLAT[4], gates: FLAT[5], jammer: FLAT[6], depot: FLAT[7] };
export const roadX = (z) => 46 * Math.sin(z * 0.0031) + 14 * Math.sin(z * 0.011 + 1),
  crossZ = (x) => -350 + 34 * Math.sin(x * 0.0042);
export const WOODS = [
  { x: -640, z: -420, r: 270, k: 1 },
  { x: 600, z: 170, r: 230, k: 0 },
  { x: 640, z: -760, r: 210, k: 1 },
  { x: -700, z: 520, r: 230, k: 0 },
  { x: -240, z: -1010, r: 170, k: 0 },
];
export function woodAt(x, z) {
  let d = 0;
  for (const w of WOODS) {
    const q = Math.hypot(x - w.x, z - w.z) / w.r;
    if (q < 1.25) d = Math.max(d, smooth(1.12, 0.86, q + (noise(x * 0.03, z * 0.03) - 0.5) * 0.35));
  }
  return d;
}
const raw = (x, z) => {
  const a = fbm(x * 0.0021 + 3, z * 0.0021 + 8, 3) * 62 - 27,
    v = Math.exp(-Math.pow((z - 170 - 70 * Math.sin(x * 0.004)) / 95, 2));
  return a - v * 15 + fbm(x * 0.021, z * 0.021, 2) * 2.4;
};
for (const f of FLAT) f.h = raw(f.x, f.z);
const base = (x, z) => {
  let h = raw(x, z);
  for (const f of FLAT) {
    const dx = x - f.x,
      dz = z - f.z,
      m = f.r * 1.7;
    if (dx > m || dx < -m || dz > m || dz < -m) continue;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < m) h = lerp(h, f.h + (fbm(x * 0.03, z * 0.03, 2) - 0.37) * 0.9, 1 - smooth(f.r * 0.75, f.r * 1.7, d));
  }
  return h;
};

const CELL = 16,
  key = (i, j) => (i + 512) * 1024 + j + 512;
class Hash {
  constructor() {
    this.m = new Map();
  }
  add(o, x, z, r) {
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        const k = key(i, j);
        let a = this.m.get(k);
        if (!a) this.m.set(k, (a = []));
        a.push(o);
      }
  }
  addBox(o, x0, x1, z0, z1) {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const k = key(i, j),
          a = this.m.get(k);
        a ? a.push(o) : this.m.set(k, [o]);
      }
  }
  get(x, z) {
    return this.m.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  }
}

export class World {
  constructor(scene, q) {
    this.scene = scene;
    this.q = q;
    this.summer = q.season !== 'autumn';
    this.R = rng(4242);
    this.feat = new Hash();
    this.solids = new Hash();
    this.trunks = new Hash();
    this.time = 0;
    this.uni = { uTime: { value: 0 }, uWind: { value: new T.Vector2(1, 0) }, uCam: { value: new T.Vector3() } };
    this.trenches = [];
    this.features();
    this.ground();
    this.terrain();
    this.plants();
    this.buildings();
    buildRuins(this);
    this.sky();
    this.grass();
  }
  height(x, z) {
    let h = base(x, z);
    const f = this.feat.get(x, z);
    if (!f) return h;
    let tr = 0,
      para = 0;
    for (let i = 0; i < f.length; i++) {
      const c = f[i];
      if (c.r) {
        const d = Math.hypot(x - c.x, z - c.z) / c.r;
        if (d < 1.6) h += d < 1 ? c.r * (-0.42 * (1 - d * d) + 0.1 * d) : c.r * 0.1 * Math.pow(1 - (d - 1) / 0.6, 2);
      } else {
        const t = clamp(((x - c.ax) * c.dx + (z - c.az) * c.dz) / c.l2, 0, 1),
          d = Math.hypot(x - c.ax - c.dx * t, z - c.az - c.dz * t);
        if (d < 3.4) {
          tr = Math.max(tr, 1 - smooth(0.75, 1.25, d));
          para = Math.max(para, d > 1 ? 1 - Math.abs(d - 1.9) / 1.3 : 0);
        }
      }
    }
    return h - tr * 1.75 + (tr > 0 ? 0 : Math.max(0, para) * 0.5) * 1;
  }
  slope(x, z, o) {
    const e = 0.6,
      a = this.height(x + e, z) - this.height(x - e, z),
      b = this.height(x, z + e) - this.height(x, z - e),
      l = Math.hypot(a, 2 * e, b);
    o.set(-a / l, (2 * e) / l, -b / l);
    return o;
  }
  features() {
    const R = this.R;
    this.craters = [];
    const line = (z0, x0, x1, amp) => {
      const pts = [];
      let s = 1;
      for (let x = x0; x <= x1; x += 9 + R() * 5) {
        pts.push([x, z0 + 26 * Math.sin(x * 0.006) + s * amp]);
        s = -s;
      }
      this.addTrench(pts);
      return pts;
    };
    this.enemyLine = line(-40, -480, 520, 3.2);
    this.ownLine = line(430, -420, 460, 3.2);
    for (const i of [14, 34, 58, 74]) {
      const p = this.enemyLine[i];
      if (p) {
        const pts = [];
        for (let k = 0; k < 9; k++) pts.push([p[0] + (k % 2 ? 4 : -4) + k * 2, p[1] - k * 10]);
        this.addTrench(pts);
      }
    }
    const cr = (x, z, r) => {
      if (Math.abs(x - roadX(z)) < r + 5 || ruinClear(x, z)) return;
      const c = { x, z, r };
      this.craters.push(c);
      this.feat.add(c, x, z, r * 1.6);
    };
    for (let i = 0; i < 620; i++) {
      const x = (R() - 0.5) * 1250,
        z = 190 + (R() + R() + R() - 1.5) * 300;
      cr(x, z, 0.9 + R() * R() * 4.6);
    }
    for (let i = 0; i < 110; i++) {
      const a = R() * 6.28,
        d = R() * 230;
      cr(Math.cos(a) * d, -350 + Math.sin(a) * d, 1 + R() * 2.6);
    }
    for (let i = 0; i < 90; i++) cr((R() - 0.5) * 2100, (R() - 0.5) * 2100 - 100, 1 + R() * 3);
  }
  addTrench(pts) {
    this.trenches.push(pts);
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1],
        [bx, bz] = pts[i],
        dx = bx - ax,
        dz = bz - az;
      this.feat.add({ ax, az, dx, dz, l2: dx * dx + dz * dz, trench: 1 }, (ax + bx) / 2, (az + bz) / 2, Math.hypot(dx, dz) / 2 + 3.6);
    }
  }

  // ---- ground colours painted from above ----
  ground() {
    const N = 2048,
      c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true }),
      R = this.R,
      k = N / S,
      X = (x) => (x + HALF) * k;
    const sm = this.summer,
      C = (a, b) => (sm ? a : b); // summer colour, autumn colour
    g.fillStyle = C('#5d8a4c', '#6b6440');
    g.fillRect(0, 0, N, N);
    const n = 7,
      P = [];
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) P.push([(i / n - 0.5) * S * 1.06 + (R() - 0.5) * 110, (j / n - 0.5) * S * 1.06 + (R() - 0.5) * 110]);
    const cols = sm
      ? ['#4a8f4c', '#b48f7c', '#559b50', '#b5a077', '#478848', '#ad8a76', '#6c9e58', '#4f954e']
      : ['#7d6f45', '#443829', '#5b5f38', '#6a5a38', '#71693f', '#8b7b4d', '#4d4030', '#565a36'];
    this.belts = [];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const q = [P[j * (n + 1) + i], P[j * (n + 1) + i + 1], P[(j + 1) * (n + 1) + i + 1], P[(j + 1) * (n + 1) + i]],
          col = cols[(R() * cols.length) | 0];
        g.save();
        g.beginPath();
        q.forEach((p, a) => (a ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1]))));
        g.closePath();
        g.fillStyle = col;
        g.fill();
        g.clip();
        const an = R() * 3.14,
          cx = X((q[0][0] + q[2][0]) / 2),
          cy = X((q[0][1] + q[2][1]) / 2);
        g.translate(cx, cy);
        g.rotate(an);
        g.lineWidth = 1.4;
        for (let l = -330; l < 330; l += 3.4) {
          g.strokeStyle = R() > 0.5 ? C('rgba(16,44,20,.07)', 'rgba(25,18,8,.20)') : C('rgba(225,235,180,.05)', 'rgba(205,185,130,.10)');
          g.beginPath();
          g.moveTo(-330, l);
          g.lineTo(330, l);
          g.stroke();
        }
        g.restore();
        if (sm) {
          // a rim of dry grass between the fields
          g.strokeStyle = '#b5a683';
          g.lineWidth = 5 * k;
          g.beginPath();
          q.forEach((p, a) => (a ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1]))));
          g.closePath();
          g.stroke();
        }
        if (i && R() < 0.72) this.belts.push([q[0], q[3]]);
        if (j && R() < 0.72) this.belts.push([q[0], q[1]]);
      }
    const st = (pts, w, col) => {
      g.strokeStyle = col;
      g.lineWidth = w * k;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1]))));
      g.stroke();
    };
    for (const b of this.belts) st(b, 13, C('#4f7a40', '#5b5534'));
    const blob = (x, z, r, col, a) => {
      const q = g.createRadialGradient(X(x), X(z), 0, X(x), X(z), r * k);
      q.addColorStop(0, col + a + ')');
      q.addColorStop(1, col + '0)');
      g.fillStyle = q;
      g.fillRect(X(x - r), X(z - r), 2 * r * k, 2 * r * k);
    };
    for (const w of WOODS)
      for (let i = 0; i < 26; i++) {
        const a = R() * 6.28,
          d = Math.sqrt(R()) * w.r;
        blob(w.x + Math.cos(a) * d, w.z + Math.sin(a) * d, 70, C('rgba(62,92,52,', 'rgba(58,48,30,'), 0.55);
      }
    for (let i = 0; i < 260; i++) blob((R() - 0.5) * 1350, 190 + (R() + R() - 1) * 330, 22 + R() * 45, C('rgba(140,114,92,', 'rgba(70,56,38,'), C(0.3, 0.42));
    for (let i = 0; i < 300; i++) blob((R() - 0.5) * S, (R() - 0.5) * S, 14 + R() * 40, R() > 0.5 ? C('rgba(136,168,104,', 'rgba(98,96,58,') : C('rgba(56,104,60,', 'rgba(62,54,34,'), 0.3);
    blob(0, -350, 230, C('rgba(118,134,96,', 'rgba(92,82,62,'), 0.7);
    for (const s of FLAT) if (s.r < 120) blob(s.x, s.z, s.r * 1.1, C('rgba(150,136,112,', 'rgba(96,84,60,'), 0.75);
    const main = [],
      cross = [];
    for (let z = -HALF; z <= HALF; z += 12) main.push([roadX(z), z]);
    for (let x = -HALF; x <= HALF; x += 12) cross.push([x, crossZ(x)]);
    st(main, 12, C('#a8967e', '#6f6348'));
    st(main, 7, C('#7d7b76', '#57554f'));
    st(cross, 9, C('#a8937a', '#6d5f43'));
    st(cross, 5.5, C('#bba48a', '#7b6c4e'));
    const spur = (a, b) => {
      st([a, b], 6, C('#b8a188', '#75674a'));
    };
    spur([BASE.x, BASE.z], [roadX(850), 850]);
    spur([roadX(700), 700], [-230, 700]);
    spur([roadX(-800), -800], [-380, -800]);
    spur([roadX(-840), -840], [430, -840]);
    spur([-560, -380], [-480, crossZ(-480)]);
    for (const t of this.trenches) {
      st(t, 7.5, 'rgba(88,70,46,.8)');
      st(t, 4.4, '#7a6240');
      st(t, 1.9, '#33281b');
    }
    for (const q of this.craters) {
      blob(q.x, q.z, q.r * 2.6, 'rgba(48,37,25,', 0.62);
      blob(q.x, q.z, q.r * 1.05, 'rgba(28,21,14,', 0.8);
    }
    g.save();
    g.setTransform(k, 0, 0, k, HALF * k, HALF * k);
    paintRuins(g, roadX);
    g.restore();
    // alpha = how much grass grows here
    const im = g.getImageData(0, 0, N, N),
      d = im.data;
    this.lush = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const r = d[i * 4],
        G = d[i * 4 + 1],
        b = d[i * 4 + 2],
        e = clamp((G - b) * 5 - Math.max(0, r - G) * 3.2 - 25, 0, 255);
      this.lush[i] = e;
      const f = 0.88 + 0.24 * noise((i % N) * 0.09, ((i / N) | 0) * 0.09);
      d[i * 4] = r * f;
      d[i * 4 + 1] = G * f;
      d[i * 4 + 2] = b * f;
    }
    g.putImageData(im, 0, 0);
    this.gcanvas = c;
    const t = (this.gtex = new T.CanvasTexture(c));
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    const l = (this.ltex = new T.DataTexture(this.lush, N, N, T.RedFormat));
    l.magFilter = T.LinearFilter;
    l.minFilter = T.LinearFilter;
    l.needsUpdate = true;
  }
  groundMat() {
    const m = new T.MeshLambertMaterial({ map: this.gtex });
    m.onBeforeCompile = (s) => {
      s.uniforms.uN = { value: sharedNoise() };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uN;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>\n float d1=texture2D(uN,vW.xz*.021).r, d2=texture2D(uN,vW.xz*.19).r, d3=texture2D(uN,vW.xz*1.3).g; diffuseColor.rgb*=(.45+.5*d1+.45*d2+.4*d3)*.93; diffuseColor.rgb=mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.12,1.02,.82), smoothstep(.45,.7,d1)*.5); ${this.summer ? 'float d4=texture2D(uN,vW.xz*vec2(.173,.047)).r*.5+texture2D(uN,mat2(.8,-.6,.6,.8)*vW.xz*vec2(.081,.031)+.4).r*.5, d5=texture2D(uN,vW.xz*.0057+.3).r; diffuseColor.rgb*=.84+.32*smoothstep(.34,.66,d4)+.1*d3; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.08,.72),smoothstep(.5,.75,d5)*.75); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.5,1.12,.8),smoothstep(.66,.8,texture2D(uN,vW.xz*.043+.6).r)*.6);' : ''}`,
        )
        .replace(
          '#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>\n { float e=.05; vec2 q=vW.xz*.55; float a=texture2D(uN,q).r; vec3 b=vec3(a-texture2D(uN,q+vec2(e*.55,0.)).r,0.,a-texture2D(uN,q+vec2(0.,e*.55)).r); normal=normalize(normal+(viewMatrix*vec4(b*1.5,0.)).xyz); }`,
        );
    };
    return m;
  }
  terrain() {
    const C = 32,
      w = S / C,
      mat = this.groundMat(),
      grp = new T.Group();
    this.terrainGroup = grp;
    const chunk = (cx, cz, n) => {
      const m = n + 3,
        p = new Float32Array(m * m * 3),
        nn = new Float32Array(m * m * 3),
        uv = new Float32Array(m * m * 2),
        H = new Float32Array((n + 3) * (n + 3)),
        d = w / n,
        ix = [];
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) H[j * m + i] = this.height(cx + (i - 1) * d, cz + (j - 1) * d);
      for (let j = 0; j < m; j++)
        for (let i = 0; i < m; i++) {
          const a = clamp(i, 1, m - 2),
            b = clamp(j, 1, m - 2),
            k = j * m + i,
            edge = a !== i || b !== j,
            x = cx + (a - 1) * d,
            z = cz + (b - 1) * d,
            q = b * m + a;
          p[k * 3] = x;
          p[k * 3 + 1] = H[q] - (edge ? 2.2 : 0);
          p[k * 3 + 2] = z;
          const nx = H[q - 1] - H[q + 1],
            nz = H[q - m] - H[q + m],
            l = 1 / Math.hypot(nx, 2 * d, nz);
          nn[k * 3] = nx * l;
          nn[k * 3 + 1] = 2 * d * l;
          nn[k * 3 + 2] = nz * l;
          uv[k * 2] = (x + HALF) / S;
          uv[k * 2 + 1] = 1 - (z + HALF) / S;
          if (i < m - 1 && j < m - 1) ix.push(k, k + m, k + 1, k + 1, k + m, k + m + 1);
        }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(p, 3));
      g.setAttribute('normal', new T.BufferAttribute(nn, 3));
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.setIndex(ix);
      const o = new T.Mesh(g, mat);
      o.receiveShadow = true;
      return o;
    };
    const busy = new Set();
    const mark = (x, z) => busy.add(Math.floor((x + HALF) / w) + '_' + Math.floor((z + HALF) / w));
    for (const t of this.trenches)
      for (const p of t)
        for (const e of [-4, 4]) {
          mark(p[0] + e, p[1] + e);
          mark(p[0] - e, p[1] + e);
        }
    const dens = {};
    for (const c of this.craters) {
      const k = Math.floor((c.x + HALF) / w) + '_' + Math.floor((c.z + HALF) / w);
      dens[k] = (dens[k] || 0) + c.r;
    }
    // Blocks of 4 x 4 chunks: one merged simple mesh far away, detail only close by. Keeps the number of draw calls low.
    const B = 4,
      merged = (list, ox, oz) => {
        const o = new T.Mesh(mergeGeometries(list.map((c) => c.geometry)), mat);
        list.forEach((c) => c.geometry.dispose());
        o.receiveShadow = true;
        o.position.set(-ox, 0, -oz);
        return o;
      };
    for (let J = 0; J < C; J += B)
      for (let I = 0; I < C; I += B) {
        const bx = -HALF + (I + B / 2) * w,
          bz = -HALF + (J + B / 2) * w,
          near = new T.Group(),
          plain = [],
          all = [],
          block = new T.LOD();
        for (let j = J; j < J + B; j++)
          for (let i = I; i < I + B; i++) {
            const k = i + '_' + j,
              x = -HALF + i * w,
              z = -HALF + j * w,
              n = busy.has(k) ? 88 : dens[k] > 7 ? 48 : dens[k] ? 34 : 18,
              simple = chunk(x, z, 18);
            all.push(simple);
            if (n === 18) {
              plain.push({ geometry: simple.geometry.clone() });
              continue;
            }
            const l = new T.LOD(),
              ox = x + w / 2,
              oz = z + w / 2,
              hi = chunk(x, z, n),
              lo = new T.Mesh(simple.geometry.clone(), mat);
            lo.receiveShadow = true;
            hi.position.set(-ox, 0, -oz);
            lo.position.set(-ox, 0, -oz);
            l.position.set(ox - bx, 0, oz - bz);
            l.addLevel(hi, 0);
            l.addLevel(lo, 230 * this.q.lod);
            near.add(l);
          }
        if (plain.length) near.add(merged(plain, bx, bz));
        block.position.set(bx, 0, bz);
        block.addLevel(near, 0);
        block.addLevel(merged(all, bx, bz), 230 * this.q.lod + 160);
        grp.add(block);
      }
    // land beyond the map edge
    const g = new T.PlaneGeometry(9600, 9600, 96, 96);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        o = Math.max(Math.abs(x), Math.abs(z));
      p.setY(i, base(clamp(x, -5000, 5000), z) + (o < HALF + 40 ? -9 : 0) + Math.max(0, o - 1700) * 0.022 * fbm(x * 0.0013, z * 0.0013, 2));
    }
    g.computeVertexNormals();
    const far = new T.Mesh(g, new T.MeshLambertMaterial({ color: this.summer ? 0x5b8f58 : 0x5f5a3b }));
    grp.add(far);
    this.scene.add(grp);
  }

  // ---- trees ----
  treeTex(kind) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d'),
      R = rng(kind * 91 + 3);
    g.lineCap = 'round';
    if (kind === 3) {
      // pine
      g.fillStyle = '#3a2c20';
      g.fillRect(250, 120, 12, 392);
      for (let y = 60; y < 455; y += 7) {
        const w = Math.pow((y - 40) / 415, 0.8) * 165 * (0.75 + R() * 0.45);
        for (let i = 0; i < 26; i++) {
          const x = 256 + (R() - 0.5) * 2 * w,
            s = R(),
            u = this.summer ? 1.25 : 1;
          g.strokeStyle = `rgb(${(26 + s * 34) * u},${(38 + s * 38) * u * (u > 1 ? 1.15 : 1)},${(22 + s * 20) * u})`;
          g.lineWidth = 3 + R() * 5;
          g.beginPath();
          g.moveTo(x, y + Math.abs(x - 256) * 0.25);
          g.lineTo(x + (x - 256) * 0.12, y + 8 + Math.abs(x - 256) * 0.3 + R() * 10);
          g.stroke();
        }
      }
    } else if (kind === 4) {
      // shattered trunk
      g.fillStyle = '#3b3128';
      g.beginPath();
      g.moveTo(240, 512);
      g.lineTo(246, 250);
      g.lineTo(250, 215);
      g.lineTo(256, 262);
      g.lineTo(263, 190);
      g.lineTo(268, 258);
      g.lineTo(274, 512);
      g.fill();
      g.strokeStyle = '#3b3128';
      for (let i = 0; i < 5; i++) {
        g.lineWidth = 5 - i * 0.6;
        const y = 290 + i * 34,
          s = i % 2 ? 1 : -1;
        g.beginPath();
        g.moveTo(256, y);
        g.lineTo(256 + s * (34 + R() * 50), y - 28 - R() * 30);
        g.stroke();
      }
      g.fillStyle = '#a98c62';
      g.beginPath();
      g.moveTo(248, 238);
      g.lineTo(251, 216);
      g.lineTo(256, 262);
      g.lineTo(263, 192);
      g.lineTo(267, 256);
      g.lineTo(258, 285);
      g.fill();
    } else {
      const shrub = kind === 2;
      const br = (x, y, a, l, w, d) => {
        const x2 = x + Math.cos(a) * l,
          y2 = y + Math.sin(a) * l,
          s = 0.8 + R() * 0.4;
        g.strokeStyle = `rgb(${(66 + d * 7) * s},${(56 + d * 6) * s},${(44 + d * 3) * s})`;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo((x + x2) / 2 + (R() - 0.5) * l * 0.2, (y + y2) / 2, x2, y2);
        g.stroke();
        if (d < (shrub ? 5 : 7)) {
          const n = d < 2 ? 3 : 2 + (R() > 0.55 ? 1 : 0);
          for (let i = 0; i < n; i++)
            br(
              x2,
              y2,
              a + (n > 1 ? (i / (n - 1) - 0.5) * (d < 1 ? 0.95 : 1.05) : 0) + (R() - 0.5) * 0.5 + (-1.57 - a) * 0.22,
              l * (0.7 + R() * 0.17),
              Math.max(1.5, w * 0.64),
              d + 1,
            );
        }
        if (this.summer) {
          // full foliage: clusters along the outer branches, darker underneath and inside
          if (d >= (shrub ? 3 : 5))
            for (let i = 0; i < (shrub ? 7 : 6); i++) {
              const lx = x2 + (R() - 0.5) * 46,
                ly = y2 + (R() - 0.5) * 42,
                lit = clamp(1.12 - (ly - 60) / 620 + (R() - 0.5) * 0.5, 0.45, 1.35),
                c0 = shrub ? [104, 132, 86] : kind === 1 ? [96, 134, 66] : [70, 112, 56];
              g.fillStyle = `rgb(${c0[0] * lit},${c0[1] * lit},${c0[2] * lit})`;
              g.beginPath();
              g.ellipse(lx, ly, 2.4 + R() * 4.4, 1.8 + R() * 2.8, R() * 3, 0, 7);
              g.fill();
            }
        } else if (d >= (shrub ? 5 : 7) && R() < (kind === 1 ? 0.42 : shrub ? 0.7 : 0.03)) {
          g.fillStyle =
            kind === 1 ? `rgb(${112 + R() * 40},${88 + R() * 30},${50 + R() * 18})` : `rgb(${84 + R() * 34},${76 + R() * 24},${38 + R() * 16})`;
          for (let i = 0; i < 4; i++) {
            g.beginPath();
            g.arc(x2 + (R() - 0.5) * 20, y2 + (R() - 0.5) * 20, 1.4 + R() * 2.2, 0, 7);
            g.fill();
          }
        }
      };
      if (shrub) for (let i = 0; i < 7; i++) br(256 + (i - 3) * 16, 512, -1.57 + (i - 3) * 0.2 + (R() - 0.5) * 0.2, 118, 6, 1);
      else br(256, 516, -1.57 + (R() - 0.5) * 0.08, 118, 17, 0);
    }
    if (this.summer && kind < 3) {
      // fills the crown into a full, uneven shape
      const sh = kind === 2,
        c0 = sh ? [98, 128, 80] : kind === 1 ? [92, 130, 64] : [66, 108, 54],
        lobes = Array.from({ length: sh ? 9 : 15 }, () => {
          const a = R() * 6.28,
            q = Math.sqrt(R());
          return sh
            ? [256 + Math.cos(a) * q * 170, 370 + Math.sin(a) * q * 90, 46 + R() * 46]
            : [256 + Math.cos(a) * q * 150, 190 + Math.sin(a) * q * 128, 42 + R() * 42];
        });
      for (let i = 0; i < 5200; i++) {
        const o = lobes[(R() * lobes.length) | 0],
          a = R() * 6.28,
          q = Math.sqrt(R()) * o[2],
          x = o[0] + Math.cos(a) * q,
          y = o[1] + Math.sin(a) * q * 0.85;
        if (y > 508 || y < 6 || x < 6 || x > 506) continue;
        const lit = clamp(1.0 - ((y - o[1]) / o[2]) * 0.42 - (y - (sh ? 370 : 190)) / 520 + (R() - 0.5) * 0.4, 0.38, 1.45);
        g.fillStyle = `rgb(${c0[0] * lit},${c0[1] * lit},${c0[2] * lit})`;
        g.beginPath();
        g.ellipse(x, y, 2.6 + R() * 4.2, 1.8 + R() * 2.8, R() * 3, 0, 7);
        g.fill();
      }
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  plants() {
    const R = this.R,
      L = [[], [], [], [], []],
      put = (k, x, z, s) => {
        if (Math.abs(x) > HALF - 5 || Math.abs(z) > HALF - 5 || Math.abs(x - roadX(z)) < 7 || Math.abs(z - crossZ(x)) < 6) return;
        for (const f of FLAT) if (!f.clear && Math.hypot(x - f.x, z - f.z) < f.r * (f.r > 200 ? 0.05 : 0.8)) return;
        for (const t of this.feat.get(x, z) || []) if (t.trench && k !== 4) return;
        const y = this.height(x, z);
        s = [8 + R() * 5.5, 7 + R() * 4, 1.4 + R() * 1.8, 10 + R() * 8, 5 + R() * 4.5][k];
        const an = R() * 6.28;
        if (ruinClear(x, z)) return; // after the random numbers, so the rest of the map keeps its trees and houses
        L[k].push([x, y, z, s, an]);
        if (k !== 2)
          this.trunks.add(
            {
              x,
              z,
              y,
              r: s * (k === 3 ? 0.016 : 0.022) + 0.03,
              h: k === 4 ? s * 0.55 : k === 3 ? s * 0.9 : s * 0.42,
              cr: k === 4 ? 0 : k === 3 ? s * 0.2 : s * 0.3,
              cy: y + s * (k === 3 ? 0.55 : 0.62),
              k,
            },
            x,
            z,
            s * 0.34 + 1,
          );
      };
    const war = (x, z) => clamp(1.2 - Math.abs(z - 190) / 260, 0, 1) * (Math.abs(x) < 700 ? 1 : 0.2);
    for (const [a, b] of this.belts) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 0; d < l; d += 2.6) {
        const t = d / l,
          x = lerp(a[0], b[0], t) + (R() - 0.5) * 9,
          z = lerp(a[1], b[1], t) + (R() - 0.5) * 9;
        if (R() < 0.14) continue;
        const w = war(x, z),
          u = R();
        put(u < w * 0.55 ? 4 : R() < 0.3 ? 2 : R() < 0.3 ? 1 : 0, x, z, 0);
      }
    }
    const n = Math.round(9000 * this.q.trees);
    for (let i = 0; i < n; i++) {
      const w = WOODS[(R() * WOODS.length) | 0],
        a = R() * 6.28,
        d = Math.sqrt(R()) * w.r * 1.15,
        x = w.x + Math.cos(a) * d,
        z = w.z + Math.sin(a) * d;
      if (R() > woodAt(x, z)) continue;
      put(R() < war(x, z) * 0.5 ? 4 : w.k ? (R() < 0.72 ? 3 : 0) : R() < 0.2 ? 2 : R() < 0.35 ? 1 : 0, x, z, 0);
    }
    {
      const w = WOODS[1],
        R2 = rng(808);
      for (let i = 0; i < 1900 * Math.max(0.7, this.q.trees); i++) {
        const a = R2() * 6.28,
          d = Math.sqrt(R2()) * w.r * 1.1,
          x = w.x + Math.cos(a) * d,
          z = w.z + Math.sin(a) * d;
        if (R2() > woodAt(x, z)) continue;
        const u = R2();
        put(u < 0.34 ? 2 : u < 0.42 ? 3 : u < 0.6 ? 1 : 0, x, z, 0);
      }
    }
    for (let i = 0; i < 260; i++) {
      const a = R() * 6.28,
        d = 30 + R() * 190;
      put(R() < 0.3 ? 2 : R() < 0.5 ? 1 : 0, Math.cos(a) * d, -350 + Math.sin(a) * d, 0);
    }
    for (let i = 0; i < 500; i++) put(R() < 0.7 ? 2 : 4, (R() - 0.5) * 1300, 190 + (R() - 0.5) * 560, 0);
    this.treeMats = [];
    const g = new T.BufferGeometry(),
      P = [],
      N = [],
      U = [],
      I = [];
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3,
        c = Math.cos(a) * 0.5,
        s = Math.sin(a) * 0.5,
        o = i * 4;
      P.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s);
      N.push(-c, 0.5, -s, c, 0.5, s, c, 1.2, s, -c, 1.2, -s);
      U.push(0, 0, 1, 0, 1, 1, 0, 1);
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    // split into cells so that trees outside the view are skipped
    const M = new T.Matrix4(),
      Q = new T.Quaternion(),
      V = new T.Vector3(),
      Z = new T.Vector3(),
      up = new T.Vector3(0, 1, 0);
    this.treeCount = 0;
    L.forEach((list, k) => {
      if (!list.length) return;
      const mat = new T.MeshLambertMaterial({ map: this.treeTex(k), alphaTest: 0.24, side: T.DoubleSide, alphaToCoverage: this.q.msaa > 0 });
      mat.onBeforeCompile = (s) => {
        s.uniforms.uTime = this.uni.uTime;
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uTime;')
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float ph=instanceMatrix[3].x*.13+instanceMatrix[3].z*.17; transformed.x+=sin(uTime*1.3+ph)*.012*position.y*position.y; transformed.z+=cos(uTime*1.7+ph)*.009*position.y*position.y;\n#endif',
          );
        s.fragmentShader = s.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;',
        );
      };
      const cells = new Map();
      for (const t of list) {
        const c = Math.floor((t[0] + HALF) / 300) + '_' + Math.floor((t[2] + HALF) / 300);
        (cells.get(c) || cells.set(c, []).get(c)).push(t);
      }
      for (const a of cells.values()) {
        const m = new T.InstancedMesh(g, mat, a.length);
        a.forEach((t, i) => {
          M.compose(
            V.set(t[0], t[1] - 0.15, t[2]),
            Q.setFromAxisAngle(up, t[4]),
            Z.set(t[3] * (k === 3 ? 0.62 : k === 2 ? 1.3 : 0.95), t[3], t[3] * (k === 3 ? 0.62 : k === 2 ? 1.3 : 0.95)),
          );
          m.setMatrixAt(i, M);
        });
        m.castShadow = k !== 2;
        m.receiveShadow = false;
        m.computeBoundingSphere();
        this.scene.add(m);
        this.treeCount += a.length;
      }
    });
  }

  // ---- buildings ----
  solid(geo, x, y, z, w, h, d, yaw, col, o = {}) {
    // x,z world centre, y bottom
    if (geo) {
      geo.at(x, y, z, yaw).box(0, h / 2, 0, w, h, d, col, o.tx || 1, o.tz || 1);
    }
    if (o.ghost) return;
    const c = { x, z, y0: y, y1: y + h, hx: w / 2, hz: d / 2, c: Math.cos(yaw), s: Math.sin(yaw) };
    this.solids.add(c, x, z, Math.hypot(w, d) / 2 + 1);
    return c;
  }
  house(g, x, z, yaw, w, d, h, dmg) {
    const R = this.R,
      y = this.height(x, z) - 0.35,
      wall = ['#b9ad95', '#a39a86', '#8d6f58', '#c2b7a0', '#7f8a88', '#94614a'][(R() * 6) | 0],
      roof = ['#5c4a40', '#6b6a66', '#70422f', '#4e4a46'][(R() * 4) | 0],
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      L = (a, b) => [x + a * c + b * s, z - a * s + b * c],
      win = '#17191a';
    const seg = (a, b, len, along) => {
      const n = Math.max(1, Math.round(len / 2.4));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n - 0.5,
          [px, pz] = along ? L(a + t * len, b) : L(a, b + t * len),
          hh = dmg < 0.35 ? h : h * clamp(1.15 - dmg * R() * 1.5, 0.12, 1);
        this.solid(g, px, y, pz, along ? len / n + 0.02 : 0.3, hh, along ? 0.3 : len / n + 0.02, yaw, wall);
        if (hh > h * 0.8 && i % 2 === (n > 2 ? 1 : 0)) {
          g.at(px, y, pz, yaw).box(0, h * 0.55, 0, along ? 1.05 : 0.38, h * 0.38, along ? 0.38 : 1.05, win);
        }
      }
    };
    seg(0, d / 2, w, 1);
    seg(0, -d / 2, w, 1);
    seg(w / 2, 0, d, 0);
    seg(-w / 2, 0, d, 0);
    if (dmg < 0.7) {
      const rh = d * 0.36,
        o = 0.45,
        n = Math.round(w / 1.3),
        hole = dmg > 0.35 ? R() * w - w / 2 : 99;
      g.at(x, y + h, z, yaw);
      for (let i = 0; i < n; i++) {
        const a = -w / 2 - 0.3 + ((w + 0.6) * i) / n,
          b = a + (w + 0.6) / n;
        if (Math.abs(a - hole) < 1 + dmg * 4) {
          g.box(a, rh * 0.45, d * 0.24, 0.12, 0.12, d * 0.5, '#40342a');
          continue;
        }
        for (const q of [1, -1]) {
          const A = [a, -0.12, q * (d / 2 + o)],
            B = [b, -0.12, q * (d / 2 + o)],
            C = [b, rh, 0],
            D = [a, rh, 0];
          q > 0 ? g.quad(A, B, C, D, roof) : g.quad(B, A, D, C, roof);
          q > 0 ? g.quad(D, C, B, A, '#2b2521') : g.quad(C, D, A, B, '#2b2521');
        }
      }
      for (const q of [1, -1]) {
        const X = (q * w) / 2;
        g.tri([X, 0, d / 2], [X, 0, -d / 2], [X, rh, 0], wall);
        g.tri([X, 0, -d / 2], [X, 0, d / 2], [X, rh, 0], wall);
      }
      if (dmg < 0.35) {
        this.solid(null, x, y + h - 0.1, z, w, rh * 0.5, d * 0.8, yaw);
        this.solid(null, x, y + h + rh * 0.4, z, w, rh * 0.5, d * 0.35, yaw);
      }
      const [cx, cz] = L(w * 0.22, d * 0.12);
      this.solid(g, cx, y + h, cz, 0.6, rh + 0.7, 0.6, yaw, '#7b5444');
    }
    if (dmg > 0.35)
      for (let i = 0; i < 16 * dmg; i++) {
        const [a, b] = L((R() - 0.5) * w * 1.35, (R() - 0.5) * d * 1.35),
          q = 0.3 + R() * 0.9;
        g.at(a, this.height(a, b) + q * 0.15, b, R() * 6, R() - 0.5, R() - 0.5).box(0, 0, 0, q * 1.5, q * 0.5, q, R() > 0.5 ? wall : '#5d4a3f');
      }
    const [fx, fz] = L(0, d / 2 + 5);
    for (let i = -4; i <= 4; i++)
      if (R() < 0.75) {
        const [a, b] = [fx + i * 2 * c, fz - i * 2 * s];
        g.at(a, this.height(a, b), b, yaw, 0, (R() - 0.5) * 0.2).box(0, 0.6, 0, 1.95, 1.2, 0.07, R() > 0.5 ? '#6f7d78' : '#7a6a50');
      }
  }
  buildings() {
    const g = new Geo(),
      R = this.R;
    this.houses = [];
    const place = (x, z, yaw) => {
      for (const h of this.houses) if (Math.hypot(h.x - x, h.z - z) < 15) return;
      const w = 8 + R() * 5,
        d = 6 + R() * 2.6,
        dm = R() < 0.38 ? 0.4 + R() * 0.6 : R() * 0.3;
      this.houses.push({ x, z, dm });
      this.house(g, x, z, yaw, w, d, 2.7 + (R() < 0.15 ? 2.6 : 0), dm);
    };
    for (let i = -8; i <= 8; i++) {
      if (!i) continue;
      for (const s of [-1, 1]) {
        if (R() < 0.8) {
          const z = -350 + i * 21 + R() * 4,
            x = roadX(z) + s * (17 + R() * 6);
          place(x, z, (s * Math.PI) / 2 + (R() - 0.5) * 0.2);
        }
        if (R() < 0.75) {
          const x = i * 22 + R() * 4,
            z = crossZ(x) + s * (16 + R() * 5);
          if (Math.abs(x - roadX(z)) > 24) place(x, z, (s > 0 ? Math.PI : 0) + (R() - 0.5) * 0.2);
        }
      }
    }
    // church ruin
    {
      const x = -62,
        z = -298,
        y = this.height(x, z) - 0.3,
        w = '#cfc7b4';
      this.solid(g, x, y, z, 9, 7, 16, 0.2, w);
      this.solid(g, x + 2, y, z + 10.4, 5, 15, 5, 0.2, w);
      g.at(x + 2, y + 15, z + 10.4, 0.2)
        .cyl(0, 1.6, 0, 2.6, 3.2, '#4d6a5c', 10, 'y', 1.9)
        .cyl(0, 4, 0, 1.9, 1.8, '#4d6a5c', 10, 'y', 0.3);
      g.at(x, y + 7, z, 0.2).box(0, 1.4, 0, 9.6, 2.8, 16.4, '#5a4b42', 0.05, 1);
    }
    // bando: open concrete frame, good for freestyle
    {
      const { x, z } = SITES.bando,
        y = this.height(x, z) - 0.3,
        C = '#9a968c';
      for (let f = 0; f < 4; f++) {
        for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) this.solid(g, x + i * 6, y + f * 3.6, z + j * 6.5, 0.5, 3.6, 0.5, 0, C);
        if (f)
          for (let i = -3; i < 3; i++)
            for (let j = -1; j < 1; j++) {
              if (f === 2 && i === -1 && j === 0) continue;
              if (f === 3 && (i === 1 || i === -3)) continue;
              this.solid(g, x + i * 6 + 3, y + f * 3.6 - 0.15, z + j * 6.5 + 3.25, 6, 0.3, 6.5, 0, C);
            }
        for (const [i, s] of [
          [-2, 1],
          [1, -1],
          [2, 1],
          [0, -1],
        ])
          if ((i + f) % 2) this.solid(g, x + i * 6 + 3, y + f * 3.6 + 0.1, z + s * 6.5, 5.5, 1.1, 0.25, 0, '#8a5f4a');
      }
      for (let i = 0; i < 46; i++) {
        const a = x + (R() - 0.5) * 50,
          b = z + (R() - 0.5) * 28,
          q = 0.3 + R() * 0.8;
        g.at(a, this.height(a, b) + q * 0.1, b, R() * 6, R() - 0.5, R() - 0.5).box(0, 0, 0, q * 1.6, q * 0.4, q, C);
      }
      this.solid(g, x + 31, y, z + 4, 2.4, 24, 2.4, 0, '#8f5d48', { tx: 0.7, tz: 0.7 });
    }
    // grain silos
    {
      const { x, z } = SITES.silo,
        y = this.height(x, z) - 0.3;
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++) {
          const a = x - 18 + i * 12,
            b = z - 6 + j * 12;
          g.at(a, y, b)
            .cyl(0, 8, 0, 4.7, 16, i === 2 && !j ? '#4f4a45' : '#a9aca9', 16)
            .cyl(0, 17.2, 0, 4.7, 2.4, '#8f9390', 16, 'y', 0.6);
          for (const q of [0, Math.PI / 4]) this.solid(null, a, y, b, 8.4, 17, 8.4 * 0.45, q);
          this.solid(null, a, y, b, 8.4 * 0.45, 17, 8.4, 0);
        }
      this.solid(g, x + 34, y, z, 6, 27, 7, 0, '#b0aba0');
      this.solid(g, x + 6, y + 19.5, z, 56, 1.6, 1.8, 0, '#7a7d78');
      this.solid(g, x - 6, y, z + 30, 34, 6, 12, 0.05, '#8f8a7c');
    }
    // power line along the road
    this.poles = [];
    for (let z = -HALF + 60; z < HALF - 60; z += 46) {
      const x = roadX(z) + 10,
        y = this.height(x, z),
        t = R() < 0.16 ? (R() - 0.5) * 1.6 : 0;
      g.at(x, y, z, 0, 0, t).box(0, 4.2, 0, 0.24, 8.4, 0.24, '#6d6353').box(0, 7.8, 0, 1.9, 0.14, 0.14, '#6d6353');
      if (!t) {
        this.solid(null, x, y, z, 0.3, 8.4, 0.3, 0);
        this.poles.push([x, y + 7.9, z]);
      } else this.poles.push(null);
    }
    const wp = [];
    for (let i = 1; i < this.poles.length; i++) {
      const a = this.poles[i - 1],
        b = this.poles[i];
      if (!a || !b) continue;
      for (const o of [-0.85, 0.85])
        for (let k = 0; k < 8; k++)
          for (const t of [k / 8, (k + 1) / 8]) wp.push(lerp(a[0], b[0], t) + o, lerp(a[1], b[1], t) - 1.3 * 4 * t * (1 - t), lerp(a[2], b[2], t));
    }
    const wg = new T.BufferGeometry();
    wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3));
    this.scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: 0x23211e })));
    // trench dressing: planks, sandbags, dugouts
    for (const t of [this.enemyLine, this.ownLine])
      t.forEach((p, i) => {
        const y = this.height(p[0], p[1] + (i % 2 ? 2 : -2));
        if (i % 3 === 0)
          for (let k = 0; k < 7; k++)
            g.at(p[0] + (k - 3) * 0.62, y + 0.15 + (k % 2) * 0.13, p[1] + 1.9, (R() - 0.5) * 0.3).box(
              0,
              0,
              0,
              0.62,
              0.24,
              0.36,
              '#8c7f61',
              0.85,
              0.7,
            );
        if (i % 7 === 3) {
          const q = this.height(p[0], p[1] - 5);
          this.solid(g, p[0], q - 0.5, p[1] - 5, 5, 1.35, 4, 0.3, '#5b4a33', { tx: 0.75, tz: 0.7 });
        }
      });
    for (const [t, c, o] of [
      [this.enemyLine, '#d8321f', -4],
      [this.ownLine, '#2a74dc', 4],
    ])
      for (let i = 2; i < t.length; i += 5) {
        const x = t[i][0],
          z = t[i][1] + o,
          y = this.height(x, z);
        g.at(x, y, z, 0.7).box(0, 2.9, 0, 0.08, 5.8, 0.08, '#cfcabb').box(0.95, 5.1, 0, 1.9, 1.15, 0.05, c).box(0.95, 5.1, 0, 0.05, 1.15, 1.0, c);
      }
    for (let i = 0; i < 46; i++) {
      const x = -480 + R() * 1000,
        z = 60 + R() * 300,
        y = this.height(x, z);
      g.at(x, y, z, R() * 6);
      for (const q of [0.7, -0.7]) g.box(q, 0.45, 0, 0.09, 1.25, 0.09, '#55483a');
      g.box(0, 0.8, 0, 1.6, 0.05, 0.05, '#4a4640').box(0, 0.4, 0, 1.6, 0.05, 0.05, '#4a4640');
    }
    // own launch point
    {
      const y = this.height(BASE.x, BASE.z);
      this.solid(g, BASE.x - 9, y - 0.3, BASE.z + 6, 5, 2.1, 7, 0.3, '#565b3f', { tx: 0.75, tz: 0.85 });
      g.at(BASE.x + 3, y, BASE.z + 4)
        .box(0, 0.35, 0, 1.6, 0.08, 1, '#6a5a40')
        .box(0, 0.18, 0, 1.3, 0.34, 0.7, '#4c5238');
      this.solid(g, BASE.x + 6, y, BASE.z + 6, 0.08, 7, 0.08, 0, '#8c8c86');
      g.at(BASE.x + 6, y + 7, BASE.z + 6)
        .box(0, 0, 0, 0.5, 0.5, 0.08, '#d8d8d2')
        .box(0.3, -0.7, 0, 0.12, 0.12, 0.4, '#1f1f1f');
      for (let k = 0; k < 10; k++)
        g.at(BASE.x + 9 + (k % 5) * 0.7, y + 0.13 + (k > 4 ? 0.25 : 0), BASE.z + 1, 0.1).box(0, 0, 0, 0.66, 0.25, 0.4, '#8c7f61', 0.85, 0.7);
    }
    const m = new T.Mesh(g.build(), matte());
    m.castShadow = m.receiveShadow = true;
    this.scene.add(m);
    this.statics = m;
    // training gates
    const gg = new Geo();
    this.gates = [];
    const c = SITES.gates;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283,
        x = c.x + Math.cos(a) * 78,
        z = c.z + Math.sin(a) * 48,
        y = this.height(x, z) + (i % 3 === 1 ? 3.2 : 0),
        yaw = Math.atan2(-Math.sin(a) * 78, Math.cos(a) * 48);
      const co = Math.cos(yaw),
        si = Math.sin(yaw);
      this.gates.push({ x, y: y + 1.35, z, yaw, nx: si, nz: co });
      for (const s of [-1.35, 1.35])
        this.solid(gg, x + s * co, y - (i % 3 === 1 ? 3.2 : 0), z - s * si, 0.16, 2.7 + (i % 3 === 1 ? 3.2 : 0), 0.16, yaw, '#e2562b');
      this.solid(gg, x, y + 2.6, z, 2.9, 0.3, 0.16, yaw, '#ece7da');
      if (i % 3 === 1) this.solid(gg, x, y - 0.1, z, 2.9, 0.16, 0.16, yaw, '#ece7da');
    }
    const gm = new T.Mesh(gg.build(), matte());
    gm.castShadow = true;
    this.scene.add(gm);
  }

  // ---- sky and light ----
  sky() {
    this.sun = new T.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = this.q.shadow > 0;
    if (this.q.shadow) this.sun.shadow.mapSize.set(this.q.shadow, this.q.shadow);
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -75;
    c.right = c.top = 75;
    c.near = 10;
    c.far = 420;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.12;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new T.HemisphereLight(0xffffff, 0x554c38, 1);
    this.scene.add(this.hemi);
    this.scene.fog = new T.FogExp2(0xffffff, 0.001);
    this.skyU = {
      top: { value: new T.Color() },
      hor: { value: new T.Color() },
      sunC: { value: new T.Color() },
      sunD: { value: new T.Vector3() },
      cov: { value: 0.5 },
      cum: { value: 0 },
      uTime: this.uni.uTime,
      uN: { value: sharedNoise() },
    };
    const m = new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: this.skyU,
      vertexShader:
        'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top,hor,sunC,sunD; uniform float cov,cum,uTime; uniform sampler2D uN; void main(){ vec3 n=normalize(d); float h=max(n.y,0.); vec3 c=mix(hor,top,pow(h,.55)); float s=max(dot(n,sunD),0.); c+=sunC*(pow(s,900.)*7.*(1.-cov)+pow(s,14.)*.35+pow(s,3.)*.12); if(n.y>0.){ vec2 q=n.xz/(n.y+.12)*.09+uTime*.0004; float k=texture2D(uN,q).r*.6+texture2D(uN,q*2.7+.3).r*.4; k=smoothstep(.62-cov*.42,.86-cov*.2,k); vec3 cl=mix(hor*1.08+sunC*(.12+.5*pow(s,6.)),top*.72,k*.75); c=mix(c,cl,k*smoothstep(.0,.16,n.y)*.92*(1.-cum)); if(cum>0.){ vec2 w=n.xz/(n.y+.09)*.055+uTime*.0003; float big=texture2D(uN,w*.5+.17).r, a=texture2D(uN,w).r*.5+texture2D(uN,w*2.3+.4).r*.3+texture2D(uN,w*6.1).r*.2; vec2 up=-normalize(n.xz+1e-4)*.006; float a2=texture2D(uN,w+up).r*.5+texture2D(uN,(w+up)*2.3+.4).r*.3+texture2D(uN,(w+up)*6.1).r*.2; float th=.61-.12*smoothstep(.42,.66,big), m=smoothstep(th,th+.035,a), sh=clamp((a-th)*5.+(a-a2)*7.,0.,1.); vec3 cu=mix(vec3(1.02,1.03,1.05),vec3(.62,.72,.86),sh*.55); c=mix(c,cu*1.05,m*cum*smoothstep(.015,.09,n.y)*.96); } c*=mix(1.,1.3,cum); } gl_FragColor=vec4(c,1.); }`,
    });
    const o = new T.Mesh(new T.SphereGeometry(10, 32, 20), m);
    o.frustumCulled = false;
    o.renderOrder = -10;
    this.scene.add(o);
    this.weather('gray');
  }
  weather(k) {
    const W =
      {
        summer: {
          top: '#0a47d2',
          hor: '#79bdf7',
          sun: '#fff2d2',
          air: '#6fa9dc', // far away things turn blue
          i: 3.5,
          h: 1.75,
          fog: 0.0005,
          cov: 0,
          cum: 1,
          az: 0.9,
          el: 0.92,
          wind: 3,
          turb: 0.4,
          exp: 0.98,
          sat: 1.28,
        },
        gray: {
          top: '#8d99a3',
          hor: '#c9cdcb',
          sun: '#f3eee2',
          i: 1.5,
          h: 2.0,
          fog: 0.00085,
          cov: 0.95,
          az: 0.9,
          el: 0.75,
          wind: 3.5,
          turb: 0.5,
          exp: 1.22,
        },
        gold: {
          top: '#5f7f9f',
          hor: '#e8c49a',
          sun: '#ffc27a',
          i: 3.6,
          h: 1.15,
          fog: 0.0007,
          cov: 0.4,
          az: 2.3,
          el: 0.24,
          wind: 2,
          turb: 0.3,
          exp: 1.05,
        },
        fog: {
          top: '#a4aaad',
          hor: '#b9bdbc',
          sun: '#e8e6df',
          i: 0.8,
          h: 2.1,
          fog: 0.0052,
          cov: 1,
          az: 0.9,
          el: 0.8,
          wind: 1,
          turb: 0.15,
          exp: 1.15,
        },
        wind: {
          top: '#5d7894',
          hor: '#bccad2',
          sun: '#fff3dc',
          i: 3.2,
          h: 1.35,
          fog: 0.00055,
          cov: 0.7,
          az: 0.4,
          el: 0.6,
          wind: 9,
          turb: 1.5,
          exp: 1.05,
        },
      }[k] || {};
    this.w = W;
    this.weatherId = k;
    const d = this.skyU.sunD.value.set(Math.cos(W.az) * Math.cos(W.el), Math.sin(W.el), Math.sin(W.az) * Math.cos(W.el));
    this.skyU.top.value.set(W.top);
    this.skyU.hor.value.set(W.hor);
    this.skyU.sunC.value.set(W.sun);
    this.skyU.cov.value = W.cov;
    this.skyU.cum.value = W.cum || 0;
    this.sat = W.sat || (this.summer ? 0.95 : 0.76);
    this.scene.fog.color.set(W.air || W.hor);
    this.scene.fog.density = W.fog;
    this.sun.color.set(W.sun);
    this.sun.intensity = W.i;
    this.hemi.color.set(W.top).lerp(new T.Color('#ffffff'), W.cum ? 0.62 : 0.35);
    this.hemi.intensity = W.h;
    this.sunDir = d.clone();
    this.exposure = W.exp;
    const a = 0.7;
    this.wind = [Math.cos(a) * W.wind, 0, Math.sin(a) * W.wind];
    this.turb = W.turb;
    if (this.grassU) {
      this.grassU.fogC.value.copy(this.scene.fog.color);
      this.grassU.fogD.value = W.fog;
      this.grassU.sunC.value.copy(this.sun.color).multiplyScalar(W.i);
      this.grassU.ambC.value.copy(this.hemi.color).multiplyScalar(W.h);
    }
  }
  grass() {
    if (!this.q.grass) return;
    const N = 1024,
      H = new Uint16Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) H[j * N + i] = T.DataUtils.toHalfFloat(this.height(((i + 0.5) / N) * S - HALF, ((j + 0.5) / N) * S - HALF));
    const ht = new T.DataTexture(H, N, N, T.RedFormat, T.HalfFloatType);
    ht.magFilter = ht.minFilter = T.LinearFilter;
    ht.needsUpdate = true;
    const g = new T.InstancedBufferGeometry(),
      P = [],
      I = [];
    for (let b = 0; b < 4; b++) {
      const a = b * 1.7,
        x = Math.cos(a) * 0.12,
        z = Math.sin(a) * 0.12,
        w = 0.028,
        dx = Math.cos(a + 1) * w,
        dz = Math.sin(a + 1) * w,
        o = b * 3;
      P.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x * 2.6, 0.75 + (b % 2) * 0.25, z * 2.6);
      I.push(o, o + 1, o + 2);
    }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    const n = this.q.grass,
      off = new Float32Array(n * 4),
      R = rng(9);
    for (let i = 0; i < n; i++) {
      off[i * 4] = R();
      off[i * 4 + 1] = R();
      off[i * 4 + 2] = R();
      off[i * 4 + 3] = R();
    }
    g.setAttribute('off', new T.InstancedBufferAttribute(off, 4));
    g.instanceCount = n;
    const u = (this.grassU = {
      ht: { value: ht },
      lt: { value: this.ltex },
      gt: { value: this.gtex },
      uTime: this.uni.uTime,
      uCam: this.uni.uCam,
      fogC: { value: new T.Color() },
      fogD: { value: 0 },
      sunC: { value: new T.Color() },
      ambC: { value: new T.Color() },
      rad: { value: 46 },
      dry: { value: this.summer ? new T.Vector3(0.24, 0.42, 0.13) : new T.Vector3(0.27, 0.225, 0.12) },
    });
    const m = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: u,
      vertexShader:
        `attribute vec4 off; uniform sampler2D ht,lt,gt; uniform float uTime,rad; uniform vec3 uCam; varying vec3 vc; varying float vd; void main(){ vec2 w=off.xy*rad*2.; w=mod(w-uCam.xz,rad*2.)-rad; float dist=length(w); w+=uCam.xz; vec2 uv=(w+${HALF}.)/${S}.; float l=texture2D(lt,uv).r; float s=step(off.z*.9+.06,l)*(1.-smoothstep(rad*.7,rad,dist)); s*=.18+.5*off.w; if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) s=0.; float a=off.z*40.; mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a)); vec3 p=position; p.xz=r*p.xz; p*=s*1.35; float b=position.y*position.y*s; p.x+=(sin(uTime*2.2+w.x*.35+w.y*.2)*.16+.1)*b; p.z+=cos(uTime*1.9+w.y*.3)*.12*b; vec3 q=vec3(w.x,texture2D(ht,uv).r-.05,w.y)+p; vec3 c=texture2D(gt,vec2(uv.x,1.-uv.y)).rgb; c=mix(c,dry,off.w*.55); vc=c*(ambC_()+sunC_())*(.42+.75*position.y); vd=dist; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`
          .replace('ambC_()', 'ambC*.5')
          .replace('sunC_()', 'sunC*.22')
          .replace('uniform vec3 uCam;', 'uniform vec3 uCam,ambC,sunC,dry;'),
      fragmentShader:
        'varying vec3 vc; varying float vd; uniform vec3 fogC; uniform float fogD; void main(){ gl_FragColor=vec4(mix(fogC,vc,exp(-fogD*fogD*vd*vd)),1.); }',
    });
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    this.scene.add(o);
    this.grassMesh = o;
    this.weather('gray');
  }
  update(dt, cam) {
    this.time += dt;
    this.uni.uTime.value = this.time;
    this.uni.uCam.value.copy(cam);
    const s = this.sun,
      k = 150 / (this.q.shadow || 1024),
      x = Math.round(cam.x / k) * k,
      z = Math.round(cam.z / k) * k;
    s.target.position.set(x, cam.y - 5, z);
    s.position.copy(s.target.position).addScaledVector(this.sunDir, 200);
  }

  // ---- queries ----
  // Moves a sphere out of buildings. Returns hit speed or 0, and corrects p and v in place.
  collide(p, v, r) {
    let hit = 0;
    const a = this.solids.get(p[0], p[2]);
    if (a)
      for (let i = 0; i < a.length; i++) {
        const h = boxHit(a[i], p, v, r);
        if (h > hit) hit = h;
      }
    return hit;
  }
  tree(p, r) {
    const a = this.trunks.get(p[0], p[2]);
    if (!a) return null;
    let c = null;
    for (let i = 0; i < a.length; i++) {
      const t = a[i],
        d = Math.hypot(p[0] - t.x, p[2] - t.z);
      if (d < t.r + r && p[1] < t.y + t.h) return { t, trunk: true, d };
      if (t.cr && d < t.cr) {
        const e = (p[1] - t.cy) / (t.cr * 1.1);
        if ((d * d) / (t.cr * t.cr) + e * e < 1) c = { t, trunk: false };
      }
    }
    return c;
  }
  // How far the terrain pokes above a straight line, in metres. Negative means clear view.
  block(ax, ay, az, bx, by, bz, n = 26) {
    let m = -99,
      w = 0;
    for (let i = 1; i < n; i++) {
      const t = i / n,
        x = lerp(ax, bx, t),
        z = lerp(az, bz, t),
        y = lerp(ay, by, t),
        h = base(x, z);
      if (h - y > m) m = h - y;
      if (y - h < 9 && w < 12) w += woodAt(x, z);
    }
    return { m, w };
  }
  // 1 in the open, close to 0 with a floor or roof overhead: the wind does not blow at full strength indoors.
  shelter(p) {
    const a = this.solids.get(p[0], p[2]);
    let s = 1;
    if (a)
      for (const c of a) {
        if (c.y0 < p[1] || c.y0 > p[1] + 12 || c.hx < 0.8 || c.hz < 0.8) continue;
        const dx = p[0] - c.x,
          dz = p[2] - c.z;
        if (Math.abs(dx * c.c - dz * c.s) < c.hx && Math.abs(dx * c.s + dz * c.c) < c.hz) s = 0.15;
      }
    this.sh = (this.sh ?? 1) + (s - (this.sh ?? 1)) * 0.08;
    return this.sh;
  }
  base(x, z) {
    return base(x, z);
  }
  // Line of sight. The ground is sampled, walls are tested exactly, so nobody sees through a thin wall.
  sees(ax, ay, az, bx, by, bz) {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      n = Math.min(40, (4 + Math.hypot(dx, dz) / 6) | 0);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (base(ax + dx * t, az + dz * t) > ay + dy * t) return false;
    }
    // walk the cells the line passes through
    let i = Math.floor(ax / CELL),
      j = Math.floor(az / CELL),
      tx = dx ? ((dx > 0 ? i + 1 : i) * CELL - ax) / dx : 9,
      tz = dz ? ((dz > 0 ? j + 1 : j) * CELL - az) / dz : 9;
    const sx = dx > 0 ? 1 : -1,
      sz = dz > 0 ? 1 : -1,
      ux = dx ? CELL / Math.abs(dx) : 9,
      uz = dz ? CELL / Math.abs(dz) : 9;
    for (let g = 0; g < 400; g++) {
      const s = this.solids.m.get(key(i, j));
      if (s) for (let k = 0; k < s.length; k++) if (cuts(s[k], ax, ay, az, dx, dy, dz)) return false;
      if (tx > 1 && tz > 1) break;
      if (tx < tz) {
        i += sx;
        tx += ux;
      } else {
        j += sz;
        tz += uz;
      }
    }
    return true;
  }
}
// Does the segment p + t*d, 0 < t < 1, pass through the box? Thin posts do not count as cover.
export function cuts(c, ax, ay, az, dx, dy, dz) {
  let a = 0,
    b = 1;
  if (dy) {
    const p = (c.y0 - ay) / dy,
      q = (c.y1 - ay) / dy;
    a = Math.max(a, Math.min(p, q));
    b = Math.min(b, Math.max(p, q));
    if (a >= b) return false;
  } else if (ay < c.y0 || ay > c.y1) return false;
  if (c.hx < 0.2 && c.hz < 0.2) return false;
  const ox = ax - c.x,
    oz = az - c.z,
    lx = ox * c.c - oz * c.s,
    lz = ox * c.s + oz * c.c,
    ex = dx * c.c - dz * c.s,
    ez = dx * c.s + dz * c.c;
  if (Math.abs(ex) > 1e-9) {
    const p = (-c.hx - lx) / ex,
      q = (c.hx - lx) / ex;
    a = Math.max(a, Math.min(p, q));
    b = Math.min(b, Math.max(p, q));
  } else if (Math.abs(lx) > c.hx) return false;
  if (a >= b) return false;
  if (Math.abs(ez) > 1e-9) {
    const p = (-c.hz - lz) / ez,
      q = (c.hz - lz) / ez;
    a = Math.max(a, Math.min(p, q));
    b = Math.min(b, Math.max(p, q));
  } else if (Math.abs(lz) > c.hz) return false;
  return a < b;
}
export function boxHit(c, p, v, r) {
  if (p[1] < c.y0 - r || p[1] > c.y1 + r) return 0;
  const dx = p[0] - c.x,
    dz = p[2] - c.z,
    lx = dx * c.c - dz * c.s,
    lz = dx * c.s + dz * c.c;
  if (Math.abs(lx) > c.hx + r || Math.abs(lz) > c.hz + r) return 0;
  const cy = (c.y0 + c.y1) / 2,
    hy = (c.y1 - c.y0) / 2,
    ly = p[1] - cy,
    qx = clamp(lx, -c.hx, c.hx),
    qy = clamp(ly, -hy, hy),
    qz = clamp(lz, -c.hz, c.hz);
  let nx = lx - qx,
    ny = ly - qy,
    nz = lz - qz,
    d = Math.hypot(nx, ny, nz),
    pen;
  if (d > r) return 0;
  if (d > 1e-5) {
    nx /= d;
    ny /= d;
    nz /= d;
    pen = r - d;
  } else {
    const ex = c.hx - Math.abs(lx),
      ey = hy - Math.abs(ly),
      ez = c.hz - Math.abs(lz);
    nx = ny = nz = 0;
    if (ex < ey && ex < ez) {
      nx = Math.sign(lx) || 1;
      pen = ex + r;
    } else if (ey < ez) {
      ny = Math.sign(ly) || 1;
      pen = ey + r;
    } else {
      nz = Math.sign(lz) || 1;
      pen = ez + r;
    }
  }
  const wx = nx * c.c + nz * c.s,
    wz = -nx * c.s + nz * c.c;
  p[0] += wx * pen;
  p[1] += ny * pen;
  p[2] += wz * pen;
  const vn = v[0] * wx + v[1] * ny + v[2] * wz;
  if (vn >= 0) return 0.001;
  const e = 1.35;
  v[0] -= e * vn * wx;
  v[1] -= e * vn * ny;
  v[2] -= e * vn * wz;
  v[0] *= 0.97;
  v[2] *= 0.97;
  return -vn;
}
