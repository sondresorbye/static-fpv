import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth, rng, noise, fbm, Geo, matte, sharedNoise } from './util.js';
import { groundDetail, groundShader, farShader, cloudU, cloudScene, SkyBake, SKY_LOW } from './look.js';
import { C } from './brand.js';
import { Veg, hash2 } from './veg.js';
import { POSTS } from './frontpos.js';
import { YARD, wide } from './yard.js';
import { WAYS, CUTS, BROOK, brookAt, wayClear } from './woodway.js';
import { RUIN_FLATS, ruinClear, paintRuins, buildRuins } from './ruins.js';
export const S = 2400,
  HALF = S / 2;
export const BASE = { x: 30, z: 860 },
  GATEWAY = { x: -166, z: 1088, r: 9.5 }; // an opening in the tree belt, for the first mission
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
// The same places as bare numbers, x z r h: this is asked hundreds of times a picture, and the objects above are not all made alike.
// The browser then throws its fast version of the function away again and again, and every number in it becomes rubbish to clean up
const FL = Float64Array.from(FLAT.flatMap((f) => [f.x, f.z, f.r, f.h]));
const base = (x, z) => {
  let h = raw(x, z);
  for (let i = 0; i < FL.length; i += 4) {
    const dx = x - FL[i],
      dz = z - FL[i + 1],
      r = FL[i + 2],
      m = r * 1.7;
    if (dx > m || dx < -m || dz > m || dz < -m) continue;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < m) h = lerp(h, FL[i + 3] + (fbm(x * 0.03, z * 0.03, 2) - 0.37) * 0.9, 1 - smooth(r * 0.75, r * 1.7, d));
  }
  return h - brookAt(x, z);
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
    this.shadeMem = []; // the last long shadows, see bake()
    this.time = 0;
    this.uni = { uTime: { value: 0 }, uWind: { value: new T.Vector2(1, 0) }, uCam: { value: new T.Vector3() } };
    this.trenches = [];
    this.ways = WAYS; // through the south-western wood
    this.murk = 1e9; // how far anybody can see, metres. Only fog in a story changes it.
    this.features();
    // veg.js needs the corners of the fields: they are the first random numbers ground() draws
    const R0 = this.R,
      drawn = [];
    this.R = () => {
      const v = R0();
      if (drawn.length < 128) drawn.push(v);
      return v;
    };
    this.ground();
    this.R = R0;
    this.drawn = drawn;
    this.terrain();
    this.plants();
    this.buildings();
    buildRuins(this);
    this.sky();
    this.grass();
    cloudScene(scene);
    scene.userData.pre = (r) => this.bake(r);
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
    this.addTrench(wide(this.ownLine), 1);
    for (const r of YARD.rows) this.addTrench(r, 1); // the wide place in our own trench, where the last mission ends
    this.posts = POSTS;
    for (const p of POSTS.flat()) this.addTrench(p, 1); // short trenches in no man's land, see frontpos.js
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
  // is this in one of the short trenches in no man's land?
  post(x, z, r) {
    for (const t of this.feat.get(x, z) || []) {
      if (!t.post) continue;
      const k = clamp(((x - t.ax) * t.dx + (z - t.az) * t.dz) / t.l2, 0, 1);
      if (Math.hypot(x - t.ax - t.dx * k, z - t.az - t.dz * k) < r) return true;
    }
    return false;
  }
  // post: trees are not moved for it, so the rest of the map keeps its trees
  addTrench(pts, post) {
    this.trenches.push(pts);
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1],
        [bx, bz] = pts[i],
        dx = bx - ax,
        dz = bz - az;
      this.feat.add({ ax, az, dx, dz, l2: dx * dx + dz * dz, trench: post ? 0 : 1, post }, (ax + bx) / 2, (az + bz) / 2, Math.hypot(dx, dz) / 2 + 3.6);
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
    g.fillStyle = C('#575f36', '#6b6440');
    g.fillRect(0, 0, N, N);
    const n = 7,
      P = [];
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) P.push([(i / n - 0.5) * S * 1.06 + (R() - 0.5) * 110, (j / n - 0.5) * S * 1.06 + (R() - 0.5) * 110]);
    // colour, and how coarse the rows are: 0 none, 0.4 drilled corn, 0.8 row crop
    const cols = sm
      ? [
          ['#4e5c33', 0.4],
          ['#8f745c', 0.45],
          ['#59653b', 0.4],
          ['#9b8757', 0.4],
          ['#475430', 0.8],
          ['#836a54', 0.45],
          ['#606739', 0],
          ['#535f34', 0.4],
        ]
      : [
          ['#7d6f45', 0],
          ['#443829', 0.45],
          ['#5b5f38', 0.4],
          ['#6a5a38', 0.4],
          ['#71693f', 0],
          ['#8b7b4d', 0.4],
          ['#4d4030', 0.45],
          ['#565a36', 0.4],
        ];
    // second picture: r = direction of the rows, g = how coarse they are, b = churned earth
    const mc = document.createElement('canvas');
    mc.width = mc.height = N;
    const mg = mc.getContext('2d', { willReadFrequently: true });
    mg.fillStyle = '#000';
    mg.fillRect(0, 0, N, N);
    const trace = (q, pts, close) => {
        q.beginPath();
        pts.forEach((p, i) => (i ? q.lineTo(X(p[0]), X(p[1])) : q.moveTo(X(p[0]), X(p[1]))));
        if (close) q.closePath();
      },
      plain = (pts, w) => {
        // no rows here
        mg.globalCompositeOperation = 'multiply';
        mg.strokeStyle = '#f0f';
        mg.lineWidth = w * k;
        mg.lineCap = mg.lineJoin = 'round';
        trace(mg, pts);
        mg.stroke();
      },
      churn = (pts, w, a) => {
        mg.globalCompositeOperation = 'lighter';
        mg.strokeStyle = `rgba(0,0,255,${a})`;
        mg.lineWidth = w * k;
        mg.lineCap = mg.lineJoin = 'round';
        trace(mg, pts);
        mg.stroke();
      },
      churnAt = (x, z, r, a, inner = 0) => {
        mg.globalCompositeOperation = 'lighter';
        const q = mg.createRadialGradient(X(x), X(z), inner * r * k, X(x), X(z), r * k);
        q.addColorStop(0, `rgba(0,0,255,${a})`);
        q.addColorStop(1, 'rgba(0,0,255,0)');
        mg.fillStyle = q;
        mg.fillRect(X(x - r), X(z - r), 2 * r * k, 2 * r * k);
      };
    this.belts = [];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const q = [P[j * (n + 1) + i], P[j * (n + 1) + i + 1], P[(j + 1) * (n + 1) + i + 1], P[(j + 1) * (n + 1) + i]],
          [col, row] = cols[(R() * cols.length) | 0];
        g.save();
        g.beginPath();
        q.forEach((p, a) => (a ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1]))));
        g.closePath();
        g.fillStyle = col;
        g.fill();
        g.clip();
        const an = R() * 3.14;
        for (let l = -330; l < 330; l += 3.4) R(); // keeps the rest of the map where it was
        g.restore();
        // rows follow the longest side
        const e0 = Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]),
          e1 = Math.atan2(q[3][1] - q[0][1], q[3][0] - q[0][0]),
          dir = (((an > 1.57 ? e0 : e1) % Math.PI) + Math.PI) % Math.PI;
        mg.globalCompositeOperation = 'source-over';
        mg.fillStyle = `rgb(${Math.round((dir / Math.PI) * 255)},${Math.round(row * 255)},0)`;
        trace(mg, q, true);
        mg.fill();
        // a rim of dry grass between the fields, uneven in width
        g.lineCap = 'butt';
        for (const [w, c2] of sm
          ? [
              [7, 'rgba(112,104,66,.55)'],
              [4, 'rgba(146,130,88,.8)'],
            ]
          : [[5, 'rgba(112,98,62,.5)']]) {
          g.strokeStyle = c2;
          g.lineWidth = w * k;
          trace(g, q, true);
          g.stroke();
        }
        plain([...q, q[0]], 7);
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
    for (const b of this.belts) {
      st(b, 13, C('#4c5630', '#5b5534'));
      plain(b, 13);
    }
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
        blob(w.x + Math.cos(a) * d, w.z + Math.sin(a) * d, 70, C('rgba(62,66,38,', 'rgba(58,48,30,'), 0.55);
        plain([[w.x + Math.cos(a) * d, w.z + Math.sin(a) * d], [w.x + Math.cos(a) * d, w.z + Math.sin(a) * d + 0.1]], 60);
      }
    for (let i = 0; i < 260; i++) blob((R() - 0.5) * 1350, 190 + (R() + R() - 1) * 330, 22 + R() * 45, C('rgba(112,94,72,', 'rgba(70,56,38,'), C(0.3, 0.42));
    for (let i = 0; i < 300; i++) blob((R() - 0.5) * S, (R() - 0.5) * S, 14 + R() * 40, R() > 0.5 ? C('rgba(128,122,76,', 'rgba(98,96,58,') : C('rgba(58,72,38,', 'rgba(62,54,34,'), 0.32);
    blob(0, -350, 230, C('rgba(98,98,62,', 'rgba(92,82,62,'), 0.85);
    churnAt(0, -350, 190, 0.2, 0.3);
    plain([[0, -350], [0, -349.9]], 330);
    for (const s of FLAT) {
      if (s.r < 120) {
        blob(s.x, s.z, s.r * 1.1, C('rgba(118,106,80,', 'rgba(96,84,60,'), 0.75);
        churnAt(s.x, s.z, s.r * 0.9, 0.26, 0.2);
      }
      plain([[s.x, s.z], [s.x, s.z + 0.1]], s.r * 1.7);
    }
    const main = [],
      cross = [];
    for (let z = -HALF; z <= HALF; z += 12) main.push([roadX(z), z]);
    for (let x = -HALF; x <= HALF; x += 12) cross.push([x, crossZ(x)]);
    st(main, 12, C('#85785f', '#6f6348'));
    st(main, 7, C('#66645f', '#57554f'));
    st(cross, 9, C('#85785c', '#6d5f43'));
    st(cross, 5.5, C('#968468', '#7b6c4e'));
    plain(main, 14);
    plain(cross, 10);
    const spur = (a, b) => {
      st([a, b], 6, C('#8f7e62', '#75674a'));
      churn([a, b], 4, 0.34);
      plain([a, b], 8);
    };
    spur([BASE.x, BASE.z], [roadX(850), 850]);
    spur([roadX(700), 700], [-230, 700]);
    spur([roadX(-800), -800], [-380, -800]);
    spur([roadX(-840), -840], [430, -840]);
    spur([-560, -380], [-480, crossZ(-480)]);
    // tracks driven across the fields towards the line
    {
      const Q = rng(515);
      // yards, paths and worn grass between the houses
      for (let i = 0; i < 420; i++) {
        const a = Q() * 6.283,
          d = 20 + Math.sqrt(Q()) * 190,
          x = Math.cos(a) * d,
          z = -350 + Math.sin(a) * d;
        blob(x, z, 5 + Q() * 16, Q() < 0.55 ? C('rgba(66,78,42,', 'rgba(74,72,44,') : C('rgba(120,104,80,', 'rgba(88,74,52,'), 0.6);
        if (Q() < 0.5) churnAt(x, z, 2 + Q() * 9, 0.25 + Q() * 0.3);
      }
      for (let i = 0; i < 40; i++) {
        const a = Q() * 6.283,
          d = 20 + Q() * 150,
          x = Math.cos(a) * d,
          z = -350 + Math.sin(a) * d,
          b = Q() * 6.283,
          l = 15 + Q() * 40,
          pts = [[x, z], [x + Math.cos(b) * l * 0.5 + Q() * 5, z + Math.sin(b) * l * 0.5 + Q() * 5], [x + Math.cos(b) * l, z + Math.sin(b) * l]];
        st(pts, 2.4, 'rgba(122,106,82,.7)');
        churn(pts, 1.6, 0.22);
      }
      for (let i = 0; i < 34; i++) {
        let x = (Q() - 0.5) * 1000,
          z = i % 2 ? 420 + Q() * 330 : -60 - Q() * 330,
          a = (i % 2 ? -1.57 : 1.57) + (Q() - 0.5) * 1.6;
        const pts = [[x, z]];
        for (let n = 6 + Q() * 22; n > 0; n--) {
          a += (Q() - 0.5) * 0.5;
          pts.push([(x += Math.cos(a) * 11), (z += Math.sin(a) * 11)]);
        }
        churn(pts, 3.2, 0.2 + Q() * 0.24);
        st(pts, 3, 'rgba(92,78,56,.35)');
      }
      for (let i = 0; i < 520; i++) churnAt((Q() - 0.5) * 1350, 190 + (Q() + Q() - 1) * 330, 4 + Q() * 16, 0.12 + Q() * 0.3);
    }
    for (const t of this.trenches) {
      st(t, 9, 'rgba(92,76,54,.55)');
      st(t, 5, '#6b5840');
      st(t, 1.9, '#33281b');
      churn(t, 10, 0.2);
      churn(t, 6.4, 0.26);
      churn(t, 4.2, 0.24);
      churn(t, 1.7, 0.4);
    }
    for (const q of this.craters) {
      blob(q.x, q.z, q.r * 2.4, 'rgba(52,42,30,', 0.5);
      blob(q.x, q.z, q.r * 1.05, 'rgba(34,27,19,', 0.7);
      churnAt(q.x, q.z, q.r * 2.7, 0.7, 0.2);
      churnAt(q.x, q.z, q.r * 0.8, 0.35);
    }
    g.save();
    g.setTransform(k, 0, 0, k, HALF * k, HALF * k);
    paintRuins(g, roadX);
    g.restore();
    // alpha = how much grass grows here
    const cover = g.getImageData(0, 0, N, N).data;
    // forest floor: dark brown litter, painted after the plant cover is read so that ferns still grow there
    const wc = document.createElement('canvas');
    wc.width = wc.height = 256;
    const wg = wc.getContext('2d'),
      wi = wg.createImageData(256, 256),
      fl = sm ? [58, 47, 34] : [66, 48, 31];
    for (let j = 0; j < 256; j++)
      for (let i = 0; i < 256; i++) {
        const o = (j * 256 + i) * 4;
        for (let e = 0; e < 3; e++) wi.data[o + e] = fl[e];
        wi.data[o + 3] = 200 * smooth(0.12, 0.6, woodAt(((i + 0.5) / 256) * S - HALF, ((j + 0.5) / 256) * S - HALF));
      }
    wg.putImageData(wi, 0, 0);
    g.drawImage(wc, 0, 0, N, N);
    // the ways through the wood, painted on top of the litter, see woodway.js
    for (const [w, b] of [[WAYS.road, 1], [WAYS.ride, 0.8], [WAYS.path, 0.5], ...CUTS.map((c) => [c, 0.45])]) {
      st(w.line, w.w * 1.5, `rgba(112,94,68,${0.5 * b})`);
      st(w.line, w.w * 0.75, `rgba(150,128,96,${0.75 * b})`);
      churn(w.line, w.w * 0.8, 0.3 * b);
    }
    st(BROOK, 6, 'rgba(48,42,30,.7)');
    st(BROOK, 2.6, 'rgba(28,30,24,.8)');
    churn(BROOK, 4, 0.5);
    const im = g.getImageData(0, 0, N, N),
      d = im.data,
      md = mg.getImageData(0, 0, N, N).data;
    const lush = (this.lush = new Uint8Array(N * N * 4));
    for (let i = 0; i < N * N; i++) {
      const r = d[i * 4],
        G = d[i * 4 + 1],
        b = d[i * 4 + 2],
        c0 = cover[i * 4],
        c1 = cover[i * 4 + 1],
        e = clamp((c1 - cover[i * 4 + 2]) * 5.8 - Math.max(0, c0 - c1) * 3.2 - 25, 0, 255);
      const mud = md[i * 4 + 2];
      lush[i * 4] = e * clamp(1.25 - mud / 130, 0, 1);
      lush[i * 4 + 1] = md[i * 4];
      lush[i * 4 + 2] = md[i * 4 + 1];
      const f = 0.88 + 0.24 * noise((i % N) * 0.09, ((i / N) | 0) * 0.09);
      d[i * 4] = r * f;
      d[i * 4 + 1] = G * f;
      d[i * 4 + 2] = b * f;
    }
    g.putImageData(im, 0, 0);
    this.gcanvas = c;
    // the same picture for the shader, with churned earth in the fourth value
    const px = new Uint8Array(d);
    for (let i = 0; i < N * N; i++) px[i * 4 + 3] = md[i * 4 + 2];
    const t = (this.gtex = new T.DataTexture(px, N, N));
    t.flipY = true;
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    t.magFilter = T.LinearFilter;
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.needsUpdate = true;
    // r = plant cover, g = direction of the rows, b = how coarse they are, a = shadows of trees and houses far away
    const l = (this.ltex = new T.DataTexture(lush, N, N));
    l.magFilter = T.LinearFilter;
    l.minFilter = T.LinearFilter;
    l.needsUpdate = true;
  }
  // no plants on this spot. For floors and pads that are placed after the ground is painted.
  clearing(x, z, r) {
    const N = Math.sqrt(this.lush.length / 4),
      k = N / S,
      X = (v) => Math.round((v + HALF) * k);
    for (let j = X(z - r); j <= X(z + r); j++)
      for (let i = X(x - r); i <= X(x + r); i++) {
        const o = (j * N + i) * 4;
        if (!this.lush[o] || Math.hypot((i + 0.5) / k - HALF - x, (j + 0.5) / k - HALF - z) >= r) continue;
        this.lush[o] = 0;
        this.ltex.needsUpdate = true; // only when something was growing there: the picture is large
      }
  }
  // wet: see groundShader()
  groundMat(wet, key = '') {
    const m = new T.MeshLambertMaterial({ map: this.gtex });
    this.detail ||= groundDetail();
    this.uni.uSd ||= { value: new T.Vector3(0, 1, 0) };
    groundShader(m, { uD: { value: this.detail }, uM: { value: this.ltex }, uSd: this.uni.uSd }, this.summer, wet);
    if (wet) m.customProgramCacheKey = () => 'ground-wet' + key;
    m.userData.cl = 1;
    return m;
  }
  // Runs before a picture is drawn, does something only after the weather changed: draws the sky, and the long shadows
  // that are too far away for the shadow map. A return to a checkpoint sets the same weather over the same things: then both are
  // already there, and nothing is drawn. It is half a second of standstill otherwise.
  bake(r) {
    for (const _ of this.baking(r));
  }
  // The same in small steps, for quiet.js: whoever leaves it half done must set dirty again
  *baking(r) {
    if (!this.dirty) return;
    this.dirty = false;
    this.skyB.render(r);
    const key = this.shades();
    if (key === this.shadeKey) return;
    const old = this.shadeMem.find((m) => m.key === key);
    if (old) {
      this.shadeKey = key;
      return this.shade(old.a);
    }
    yield;
    const N = 2048,
      k = N / S,
      c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true }),
      D = this.sunDir,
      f = Math.min(6, Math.hypot(D.x, D.z) / D.y),
      a = Math.atan2(-D.z, -D.x),
      ux = Math.cos(a) * f,
      uz = Math.sin(a) * f,
      seen = new Set(),
      X = (x) => (x + HALF) * k;
    g.fillStyle = '#fff';
    for (const list of this.trunks.m.values())
      for (const t of list) {
        if (seen.has(t)) continue;
        seen.add(t);
        if (seen.size % 100 === 0) yield;
        const h = t.cr ? t.cy - t.y : t.h * 0.5,
          w = t.cr || 0.35;
        g.globalAlpha = 0.9;
        g.beginPath();
        g.ellipse(X(t.x + ux * h), X(t.z + uz * h), (t.cr ? w * 1.05 * Math.hypot(1, f) : h * f + 0.4) * k, w * 1.05 * k, a, 0, 7);
        g.fill();
        g.globalAlpha = 0.4; // dark under the crown as well
        g.beginPath();
        g.arc(X(t.x), X(t.z), Math.max(0.6, w * 0.8) * k, 0, 7);
        g.fill();
      }
    g.globalAlpha = 0.95;
    for (const list of this.solids.m.values())
      for (const o of list) {
        if (seen.has(o)) continue;
        seen.add(o);
        if (seen.size % 100 === 0) yield;
        const y = base(o.x, o.z),
          t = o.y1 - y;
        if (t < 1 || (o.hx < 0.3 && o.hz < 0.3)) continue;
        const b = Math.max(0, o.y0 - y),
          P = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([p, q]) => [o.x + p * o.hx * o.c + q * o.hz * o.s, o.z - p * o.hx * o.s + q * o.hz * o.c]);
        const quad = (A) => {
          g.beginPath();
          A.forEach((p, i) => (i ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1]))));
          g.fill();
        };
        const at = (p, h) => [p[0] + ux * h, p[1] + uz * h];
        quad(P.map((p) => at(p, t)));
        for (let i = 0; i < 4; i++) quad([at(P[i], b), at(P[(i + 1) % 4], b), at(P[(i + 1) % 4], t), at(P[i], t)]);
      }
    const A = this.shadeMem.length < 3 ? new Uint8Array(N * N) : this.shadeMem.pop().a,
      B = N * 128;
    for (let y = 0; y < N; y += 128) {
      yield;
      const d = g.getImageData(0, y, N, 128).data;
      for (let i = 0, o = y * N; i < B; i++) A[o + i] = d[i * 4 + 3];
    }
    yield;
    this.shadeKey = key;
    this.shadeMem.unshift({ key, a: A });
    this.shade(A);
  }
  shade(A) {
    const L = this.lush;
    for (let i = 0; i < A.length; i++) L[i * 4 + 3] = A[i];
    this.ltex.needsUpdate = true;
  }
  // what the long shadows depend on: where the sun is, and everything that stands
  shades() {
    const D = this.sunDir;
    let n = 0,
      a = 0;
    const seen = new Set();
    for (const list of this.solids.m.values())
      for (const o of list) {
        if (seen.has(o)) continue;
        seen.add(o);
        n++;
        // the order in the lists does not matter for the picture, so it does not here
        a = (a + Math.sin(o.x * 12.9898 + o.z * 78.233 + o.y1 * 37.719 + o.y0 * 9.151 + o.hx * 53.17 + o.hz * 17.31 + o.c * 5.77 + o.s * 3.13) * 1e9) | 0;
      }
    return [D.x, D.y, D.z, n, a].join();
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
    const dens = {},
      wet = new Set(BROOK.flatMap((p) => [-3, 3].flatMap((e) => [-3, 3].map((f) => Math.floor((p[0] + e + HALF) / w) + '_' + Math.floor((p[1] + f + HALF) / w)))));
    for (const c of this.craters) {
      const k = Math.floor((c.x + HALF) / w) + '_' + Math.floor((c.z + HALF) / w);
      dens[k] = (dens[k] || 0) + c.r;
    }
    // a chunk of 21 x 21 points, the hem around it included, with every other point left out
    const thin = [],
      at = [0, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 20];
    for (let j = 0; j < 11; j++)
      for (let i = 0; i < 11; i++) {
        const [a, b, c, d] = [[j, i], [j + 1, i], [j, i + 1], [j + 1, i + 1]].map(([y, x]) => at[y] * 21 + at[x]);
        thin.push(a, b, c, c, b, d);
      }
    // the brook, craters and steep banks keep all their points
    const flat = (p) => {
      for (let j = 1; j < 20; j++)
        for (let i = 1; i < 20; i++) {
          const k = j * 21 + i,
            q = i & 1 ? (j & 1 ? 0 : 21) : j & 1 ? 1 : 20; // the two kept points it lies between
          if (Math.abs((p.getY(k - q) + p.getY(k + q)) / 2 - p.getY(k)) > 0.4) return false;
        }
      return true;
    };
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
              n = busy.has(k) ? 88 : wet.has(k) ? 56 : dens[k] > 7 ? 48 : dens[k] ? 34 : 18,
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
        const kept = all.map((c) => (flat(c.geometry.attributes.position) ? thin : c.geometry.index.array)),
          far = merged(all, bx, bz);
        block.addLevel(far, 230 * this.q.lod + 160);
        // furthest out: every other point of the same mesh, a quarter of the triangles. There a picture point is metres wide
        const half = new T.Mesh(new T.BufferGeometry(), mat);
        half.geometry.attributes = far.geometry.attributes;
        half.geometry.setIndex(kept.flatMap((l, n) => Array.from(l, (i) => n * 441 + i)));
        half.receiveShadow = true;
        half.position.copy(far.position);
        block.addLevel(half, 700 * this.q.lod);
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
    const fm = new T.MeshLambertMaterial(),
      far = new T.Mesh(g, fm);
    farShader(fm, { uD: { value: this.detail } }, this.summer);
    fm.userData.cl = 1;
    grp.add(far);
    this.scene.add(grp);
  }

  // ---- trees: where they stand. What they look like is in veg.js ----
  plants() {
    const R = this.R,
      veg = (this.veg = new Veg(this)),
      put = (k, x, z, s, belt = -1, R = this.R) => {
        if (Math.abs(x) > HALF - 5 || Math.abs(z) > HALF - 5 || Math.abs(x - roadX(z)) < 7 || Math.abs(z - crossZ(x)) < 6) return;
        for (const f of FLAT) if (!f.clear && Math.hypot(x - f.x, z - f.z) < f.r * (f.r > 200 ? 0.05 : 0.8)) return;
        for (const t of this.feat.get(x, z) || []) if (t.trench && k !== 4) return;
        const y = this.height(x, z);
        s = [8 + R() * 5.5, 7 + R() * 4, 1.4 + R() * 1.8, 10 + R() * 8, 5 + R() * 4.5][k];
        const an = R() * 6.28;
        if (ruinClear(x, z) || this.post(x, z, k === 2 ? 2.5 : 4) || Math.hypot(x - GATEWAY.x, z - GATEWAY.z) < GATEWAY.r || wayClear(x, z, k === 2 ? 0.8 : 0)) return; // after the random numbers, so the rest of the map keeps its trees and houses
        this.treeCount++;
        const wood = woodAt(x, z) > 0.3 || Math.hypot(x - WOODS[1].x, z - WOODS[1].z) < WOODS[1].r ? WOODS.reduce((b, w, i) => (Math.hypot(x - w.x, z - w.z) / w.r < Math.hypot(x - WOODS[b].x, z - WOODS[b].z) / WOODS[b].r ? i : b), 0) : -1;
        // the big wood is flown at head height: low growth stays under 0.9 m
        if (k === 2 && wood === 1) s = 0.45 + 0.4 * hash2(x, z, 4);
        const v = veg.species(k, x, z, s, belt, wood, war(x, z)),
          t = veg.add(v, x, y, z, s, an, wood);
        if (k !== 2) this.trunks.add({ x, z, y, ...t, k }, x, z, Math.max(t.cr, t.r) + 1 + s * 0.05);
      };
    this.treeCount = 0;
    veg.setFields(this.drawn, { S, sites: FLAT, woodAt, roadX, crossZ, ruinClear, wayClear });
    const war = (x, z) => clamp(1.2 - Math.abs(z - 190) / 260, 0, 1) * (Math.abs(x) < 700 ? 1 : 0.2);
    this.belts.forEach(([a, b], bi) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 0; d < l; d += 2.6) {
        const t = d / l,
          x = lerp(a[0], b[0], t) + (R() - 0.5) * 9,
          z = lerp(a[1], b[1], t) + (R() - 0.5) * 9;
        if (R() < 0.14) continue;
        const w = war(x, z),
          u = R();
        put(u < w * 0.55 ? 4 : R() < 0.3 ? 2 : R() < 0.3 ? 1 : 0, x, z, 0, bi);
      }
    });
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
    // closer trunks along the ways through the south-western wood, with random numbers of their own
    {
      const Q = rng(9090);
      for (const [w, n] of [[WAYS.path, 3.4], [WAYS.ride, 5.5], [WAYS.road, 7]])
        for (let i = 2; i < w.line.length - 2; i++) {
          const [ax, az] = w.line[i - 1],
            [bx, bz] = w.line[i + 1],
            l = Math.hypot(bx - ax, bz - az);
          for (const e of [-1, 1]) {
            const d = e * (w.w + 0.5 + Q() * Q() * 13),
              x = w.line[i][0] + ((bz - az) / l) * d + (Q() - 0.5) * 3,
              z = w.line[i][1] - ((bx - ax) / l) * d + (Q() - 0.5) * 3,
              u = Q();
            if (Q() * n > 3 || Q() > woodAt(x, z)) continue;
            put(u < 0.12 ? 2 : u < 0.35 ? 1 : 0, x, z, 0, -1, Q);
          }
        }
    }
    veg.extras(this.terrainGroup.children.at(-1).geometry, WOODS);
    veg.build(this.scene);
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
      [this.ownLine, C.cloth, 4],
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
    this.posts = [];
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
        this.posts.push(this.solid(gg, x + s * co, y - (i % 3 === 1 ? 3.2 : 0), z - s * si, 0.16, 2.7 + (i % 3 === 1 ? 3.2 : 0), 0.16, yaw, '#e2562b'));
      this.posts.push(this.solid(gg, x, y + 2.6, z, 2.9, 0.3, 0.16, yaw, '#ece7da'));
      if (i % 3 === 1) this.posts.push(this.solid(gg, x, y - 0.1, z, 2.9, 0.16, 0.16, yaw, '#ece7da'));
    }
    const gm = new T.Mesh(gg.build(), matte());
    gm.castShadow = true;
    this.scene.add(gm);
    this.gateMesh = gm;
    this.gateY = this.posts.map((c) => [c.y0, c.y1]);
    this.training(false);
  }
  // The training gates stand there in free flight only: nobody puts up a course in a war
  training(on) {
    this.gateMesh.visible = on;
    this.posts.forEach((c, i) => ([c.y0, c.y1] = on ? this.gateY[i] : [-999, -999]));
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
    this.skyB = new SkyBake();
    this.skyU = {
      map: { value: this.skyB.rt.texture },
      sunC: { value: new T.Color() },
      sunD: { value: new T.Vector3() },
      tint: { value: new T.Vector3(1, 1, 1) }, // the baked sky at another hour. See story/sky.js.
      mist: { value: new T.Vector4(0, 0, 0, 0) }, // fog that hides the sky, and how much of it. See story/sky.js.
    };
    const m = new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: this.skyU,
      vertexShader:
        'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 sunC,sunD,tint; uniform vec4 mist; uniform sampler2D map; void main(){ vec3 n=normalize(d); float el=asin(clamp(n.y,-1.,1.)), v=sqrt(clamp((el-(${SKY_LOW.toFixed(3)}))/(1.5708-(${SKY_LOW.toFixed(3)})),0.,1.)); vec4 c=texture2D(map,vec2(atan(n.z,n.x)/6.28319,v)); float s=max(dot(n,sunD),0.); gl_FragColor=vec4(c.rgb*tint+sunC*c.a*(smoothstep(.99985,.99995,s)*60.+pow(s,1500.)*5.),1.); gl_FragColor.rgb=mix(gl_FragColor.rgb,mist.rgb,clamp(mist.a*(1.75-1.1*n.y)-(1.-mist.a)*.35,0.,1.)); }`,
    });
    const o = new T.Mesh(new T.SphereGeometry(10, 32, 20), m);
    o.frustumCulled = false;
    o.renderOrder = -10;
    this.scene.add(o);
    this.weather('gray');
  }
  weather(k) {
    // Colours of the light are linear. i = sun, h = light from the sky, cl = cloud shadows [darkness, share of the ground]
    // k is one of these names, or an object with the same fields
    const W =
      (typeof k === 'object' && k) || {
        summer: {
          top: [0.05, 0.145, 0.41],
          hor: [0.38, 0.51, 0.66],
          air: [0.31, 0.41, 0.52],
          sun: [1, 0.93, 0.82],
          sky: [0.76, 0.86, 1],
          i: 5.3,
          h: 1.55,
          fog: 0.00052,
          cum: 0.37,
          wisp: 0.55,
          cl: [0.72, 0.36],
          az: 0.9,
          el: 0.86,
          wind: 3,
          turb: 0.4,
          exp: 1.3,
          sat: 1,
        },
        gray: {
          top: [0.245, 0.285, 0.34],
          hor: [0.5, 0.53, 0.55],
          air: [0.39, 0.44, 0.485],
          sun: [1, 0.94, 0.83],
          sky: [0.8, 0.91, 1],
          i: 1.75,
          h: 2,
          fog: 0.00075,
          cov: 0.95,
          az: 0.9,
          el: 0.6,
          wind: 3.5,
          turb: 0.5,
          exp: 1.7,
        },
        gold: {
          top: [0.085, 0.17, 0.36],
          hor: [0.66, 0.46, 0.29],
          air: [0.44, 0.36, 0.28],
          sun: [1, 0.71, 0.44],
          sky: [0.78, 0.84, 1],
          i: 5.4,
          h: 1.15,
          fog: 0.0008,
          cov: 0,
          cum: 0.36,
          wisp: 0.8,
          cl: [0.4, 0.3],
          az: 2.3,
          el: 0.24,
          wind: 2,
          turb: 0.3,
          exp: 1.45,
          sat: 1.08,
        },
        fog: {
          top: [0.36, 0.38, 0.4],
          hor: [0.41, 0.44, 0.465],
          sun: [1, 0.95, 0.86],
          sky: [0.86, 0.94, 1],
          i: 1.05,
          h: 1.95,
          fog: 0.0042,
          cov: 1,
          az: 0.9,
          el: 0.6,
          wind: 1,
          turb: 0.15,
          exp: 1.6,
        },
        wind: {
          top: [0.09, 0.17, 0.34],
          hor: [0.45, 0.53, 0.6],
          air: [0.36, 0.43, 0.49],
          sun: [1, 0.94, 0.84],
          sky: [0.78, 0.87, 1],
          i: 4.7,
          h: 1.6,
          fog: 0.0006,
          cov: 0.3,
          cum: 0.56,
          wisp: 0.4,
          cl: [0.75, 0.52],
          az: 0.4,
          el: 0.6,
          wind: 9,
          turb: 1.5,
          exp: 1.4,
        },
      }[k] || {};
    this.w = W;
    this.weatherId = k;
    this.skyU.mist.value.w = 0;
    this.skyU.tint.value.set(1, 1, 1);
    const d = this.skyU.sunD.value.set(Math.cos(W.az) * Math.cos(W.el), Math.sin(W.el), Math.sin(W.az) * Math.cos(W.el)),
      B = this.skyB.u;
    B.top.value.setRGB(...W.top);
    B.hor.value.setRGB(...W.hor);
    B.sunC.value.setRGB(...W.sun).multiplyScalar(W.i * 0.23);
    B.amb.value.setRGB(...W.sky).multiplyScalar(0.16 + (W.cov > 0.5 ? W.h : W.h * 0.75) * 0.2);
    B.sunD.value.copy(d);
    B.cum.value = W.cum || 0;
    B.cov.value = W.cov || 0;
    B.wisp.value = W.wisp || 0;
    B.slit.value = W.slit || 0;
    B.strip.value.setRGB(...(W.strip || [0, 0, 0]));
    this.skyU.sunC.value.setRGB(...W.sun).multiplyScalar(W.i * 0.2 * (1 - (W.cov || 0)));
    this.sat = (W.sat || 0.9) * (this.summer ? 1 : 0.8);
    this.scene.fog.color.setRGB(...(W.air || W.hor));
    this.scene.fog.density = W.fog;
    this.sun.color.setRGB(...W.sun);
    this.sun.intensity = W.i;
    this.hemi.color.setRGB(...W.sky);
    this.hemi.intensity = W.h;
    this.hemi.groundColor.setRGB(0.3, 0.26, 0.19).multiplyScalar(W.cov > 0.5 ? 0.6 : 1); // light thrown back up from the ground
    this.sunDir = d.clone();
    this.uni.uSd.value.copy(d).multiplyScalar(1 - (W.cov || 0));
    cloudU.uCl.value.z = W.cl ? W.cl[0] : 0;
    cloudU.uCl.value.w = W.cl ? W.cl[1] : 0.5;
    this.exposure = W.exp;
    this.dirty = true;
    const a = 0.7;
    this.wind = [Math.cos(a) * W.wind, 0, Math.sin(a) * W.wind];
    this.turb = W.turb;
  }
  // height map for everything that follows the ground in a shader. The plants themselves are in veg.js.
  grass() {
    const N = 1024,
      H = new Uint16Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) H[j * N + i] = T.DataUtils.toHalfFloat(this.height(((i + 0.5) / N) * S - HALF, ((j + 0.5) / N) * S - HALF));
    const ht = new T.DataTexture(H, N, N, T.RedFormat, T.HalfFloatType);
    ht.magFilter = ht.minFilter = T.LinearFilter;
    ht.needsUpdate = true;
    this.htex = ht;
    this.veg.grass(ht);
    this.weather('gray');
  }
  update(dt, cam) {
    this.time += dt;
    this.uni.uTime.value = this.time;
    this.uni.uCam.value.copy(cam);
    cloudU.uCl.value.x = -this.time * this.wind[0] * 2;
    cloudU.uCl.value.y = -this.time * this.wind[2] * 2;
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
        e = p[1] - t.y,
        d = Math.hypot(p[0] - t.x - t.lx * e, p[2] - t.z - t.lz * e); // trees lean a little
      if (d < t.r + r && p[1] < t.y + t.h) return { t, trunk: true, d };
      if (t.cr && d < t.cr) {
        const e = (p[1] - t.cy) / t.ch;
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
  // The height of what lies right below a point: the ground, or the floor or roof over it.
  under(x, y, z) {
    let h = this.height(x, z);
    for (const c of this.solids.get(x, z) || []) {
      if (c.y1 > y || c.y1 <= h || c.hx < 0.25 || c.hz < 0.25) continue; // posts and rails are no floor
      const dx = x - c.x,
        dz = z - c.z;
      if (Math.abs(dx * c.c - dz * c.s) < c.hx && Math.abs(dx * c.s + dz * c.c) < c.hz) h = c.y1;
    }
    return h;
  }
  // Is there a floor or roof over this point?
  covered(x, y, z) {
    for (const c of this.solids.get(x, z) || []) {
      if (c.y0 < y || c.y0 > y + 12 || c.hx < 0.8 || c.hz < 0.8) continue;
      const dx = x - c.x,
        dz = z - c.z;
      if (Math.abs(dx * c.c - dz * c.s) < c.hx && Math.abs(dx * c.s + dz * c.c) < c.hz) return true;
    }
    return false;
  }
  // 1 in the open, close to 0 with a floor or roof overhead: the wind does not blow at full strength indoors.
  shelter(p) {
    const s = this.covered(p[0], p[1], p[2]) ? 0.15 : 1;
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
