// The winter land of Whiteout: snow, a railway, a radar on a hill, and a base with a hangar and a drone works. None of it lies on the map of
// the other missions. While it stands, the summer is moved to another layer (nothing draws it) and the world answers with this
// ground and these walls. strike() puts everything back. All of it is built once and kept, so going again costs nothing.
//   z falls the way you fly: the railway 600 to 130, the fence 60 to -145, the hangar -262 to -342, the works -372 to -490
import * as T from 'three';
import { Geo, clamp, fbm, noise, rng, sharedNoise, smooth } from '../util.js';
import { cuts } from '../world.js';
import { Fine, KIND, aircraft, bench, fill, pack, flooring, leg, shade, shadeLamp, PARTS, indoor, rayMat, surface, truss } from './snowfine.js';
const CON = '#7f868d',
  CON2 = '#6b737c',
  DARK = '#363d45',
  STEEL = '#525d68',
  RUST = '#74452c',
  BRICK = '#6e4438',
  GREEN = '#44564b',
  WOOD = '#5b4a3a',
  SNOW = '#e8eef6',
  YEL = '#b98a1e',
  RED = '#8e2a20';
// ---- the openings ----
// [x, y, z] the middle, yaw as a drone's (0 flies towards -z), width and height in metres, and what it is
const o = (id, x, y, z, yaw, w, h, name) => ({ id, x, y, z, yaw, w, h, name });
export const OPEN = {
  storm: [
    o('pylon', 0, 1.75, 540, 0, 2.4, 2.9, 'Under the pylon'),
    o('wagon', 8, 2.35, 484, -0.14, 2.2, 2.1, 'Through the wagon'),
    o('fence', 19, 1.6, 428, -0.1, 2, 2.4, 'Broken fence'),
    o('culvert', 15, 1.3, 370, 0.13, 2.4, 2.1, 'Under the road'),
    o('mast', 1, 1.25, 312, 0.26, 2.3, 1.9, 'Fallen mast'),
    o('digger', -13, 1.5, 254, 0.2, 2.1, 2.3, 'Under the digger'),
    o('trucks', -9, 1.6, 202, -0.04, 2.1, 2.6, 'Between the trucks'),
    o('blast', -14, 1.7, 150, -0.12, 1.7, 2.7, 'Blast wall'),
  ],
  fence: [
    o('wire', -5, 1.05, 40, 0.02, 2.2, 1.6, 'Hole in the fence'),
    o('booth', 3, 1.6, 7, -0.22, 1.8, 2.8, 'Guard booth'),
    o('panel', 3, 1.5, -27, 0.05, 2, 2.4, 'Missing panel'),
    o('pipes', -8, 1.6, -61, 0.3, 2.4, 2.2, 'Under the pipes'),
    o('alley', -11, 1.7, -94, 0, 2.3, 3, 'Between the houses'),
  ],
  hangar: [
    o('plane', -7, 1.25, -190, 0.12, 2.3, 1.9, 'Under the aircraft'),
    o('plow', 2, 1.6, -226, -0.24, 2, 2.6, 'Past the snowplow'),
    o('doors', 0, 1.9, -262, 0.05, 2.2, 3.4, 'Hangar doors'),
    o('wing', -3, 1.35, -285, 0.12, 2.4, 1.9, 'Under the wing'),
    o('gear', 1, 1.2, -306, -0.18, 2, 1.8, 'Between the wheels'),
  ],
  shop: [
    o('hatch', 6, 1.5, -372, 0, 1.6, 1.9, 'Loading hatch'),
    o('r1', 4, 1.4, -385, 0, 1.6, 1.5, 'Shelf 1'),
    o('r2', 1, 2.3, -397, 0, 1.6, 1.4, 'Shelf 2'),
    o('s1', -1, 1.5, -408, 0, 2.2, 2.4, 'Fire door'),
    o('r3', -4, 1.4, -420, 0, 1.6, 1.5, 'Shelf 3'),
    o('r4', -1.5, 2.4, -432, 0, 1.5, 1.4, 'Shelf 4'),
    o('s2', 1.5, 1.6, -443, 0, 2.2, 2.4, 'Fire door'),
    o('r5', 0, 1.4, -455, 0, 1.5, 1.5, 'Shelf 5'),
  ],
};
export const by = (part, id) => OPEN[part].find((q) => q.id === id);
export const RADAR = [-6, 0, 112],
  // What is to be hit stands in the open behind the last opening, and never on the line straight out of it: he has to see it, turn and hit it
  GEN = [-2, 0, -149],
  SPARE = [14, 0, -141], // the reserve: it starts when the first one is gone
  FUEL = [-12, 0, -332], // where the fuel truck wants to go. It drives there from FROM when he comes in
  FROM = 14,
  STORE = [-6.6, 0, -482],
  STORE2 = [6.9, 0, -478], // the second one, on the other side
  TOWERS = [[-30, 24], [27, -44]], // the watchtowers, with a searchlight and a gun each
  HANGAR = { x: 0, z0: -262, z1: -342, w: 50, h: 13 },
  SHOP = { x: 0, z0: -372, z1: -490, w: 24, h: 7.5 },
  SHEDS = [GEN, SPARE].map(([x, , z]) => ({ x, z0: z + 3.6, z1: z - 3.6, w: 10, h: 5 })); // a roof over each of them
export const BELTS = [-391.5, -414, -437.5]; // where drones ride across the works, over his head
// the propellers of the aircraft: [x, z, yaw, how much higher it stands]
export const PLANES = [[-7, -190, 0.12 + Math.PI / 2, 0.75], [-13, -280, 0.35 + Math.PI, 0], [14, -281, -0.35 + Math.PI, 0], [1, -306, -0.18 + Math.PI / 2, 0.65]];
// ---- the ground ----
// Outside it blows into long drifts. Inside the fence it is ploughed flat.
export function ground(x, z) {
  const k = smooth(52, 90, z),
    way = 1 - 0.75 * (1 - smooth(4, 14, Math.abs(x - wayX(z))));
  let h = k * way * ((fbm(x * 0.03 + 7, z * 0.012, 3) - 0.5) * 3 + (noise(x * 0.16, z * 0.05) - 0.5) * 0.5);
  h += 13 * smooth(70, 230, Math.abs(x + 4)) * (0.5 + noise(x * 0.008, z * 0.008)); // hills far to the sides
  for (const q of OPEN.storm) h *= smooth(7, 17, Math.abs(z - q.z)); // level where something stands across the way
  return h;
}
// the middle of the way through the storm, for the poles and the drifts
export function wayX(z) {
  const L = OPEN.storm;
  if (z >= L[0].z) return L[0].x;
  for (let i = 1; i < L.length; i++) if (z > L[i].z) return L[i].x + ((L[i - 1].x - L[i].x) * (z - L[i].z)) / (L[i - 1].z - L[i].z);
  return L[L.length - 1].x;
}
// ---- building ----
// colours that were made for flat boxes, as they are on steel that is worn
const CALM = { [RED]: '#6d2f26', [YEL]: '#8f7634', [GREEN]: '#465046', '#7b3b22': '#6b3f2a', '#69727b': '#5d666b', '#8d979e': '#868e90', '#c9ccc8': '#a3a69f' };
const DICE = rng(83); // for what is only seen, so that the dice of the place itself fall as before
class Site {
  constructor() {
    this.g = new Geo();
    this.f = this.big = new Fine(); // what is seen from close by indoors, see snowfine.js. small: what is left out from far away. out: what stands outside
    this.small = new Fine();
    this.out = new Fine();
    this.lamps = [];
  }
  at(x, z, yaw = 0, y) {
    Object.assign(this, { X: x, Z: z, Y: y ?? ground(x, z), c: Math.cos(yaw), s: Math.sin(yaw), yaw });
    this.g.at(x, this.Y, z, yaw);
    for (const f of [this.big, this.small, this.out]) f.on(x, this.Y, z, yaw);
    return this;
  }
  w(x, y, z) {
    return [this.X + x * this.c + z * this.s, this.Y + y, this.Z - x * this.s + z * this.c];
  }
  // y is the bottom. soft: only to look at
  b(x, y, z, w, h, d, col, t) {
    this.g.box(x, y + h / 2, z, w, h, d, col, ...(t && t.length ? t : []));
    if (t !== 0) this.hard(x, y, z, w, h, d);
    return this;
  }
  hard(x, y, z, w, h, d) {
    const p = this.w(x, y, z),
      c = { x: p[0], z: p[2], y0: p[1], y1: p[1] + h, hx: w / 2, hz: d / 2, c: this.c, s: this.s };
    K.solids.add(c, c.x, c.z, Math.hypot(w, d) / 2 + 1);
    return c;
  }
  // stops a drone as a box does, and is seen as something that fills it: crates, tools, barrels, cart or shelf
  put(what, x, y, z, w, h, d) {
    fill((this.f === this.out ? this.f : this.small).at(), what, x, y, z, w, h, d, DICE);
    this.dark(x, z, w / 2, d / 2, 0.85, 0.35);
    return this.hard(x, y, z, w, h, d), this;
  }
  // a fine box that stops nothing. y is its foot
  v(x, y, z, w, h, d, col) {
    this.small.at().box(x, y + h / 2, z, w, h, d, CALM[col] || col, KIND.paint, Math.min(0.012, w / 5, h / 5, d / 5));
    return this;
  }
  // it takes the light from the floor
  dark(x, z, a, b, k, r) {
    const p = this.w(x, 0, z);
    (this.under ||= []).push([p[0], p[2], a, b, this.yaw, k, r]);
    return this;
  }
  cyl(...a) {
    this.g.cyl(...a);
    return this;
  }
  // a wall across the way, from a to b on both sides of the opening, with the opening in it
  wall(q, a, b, h, t, col, trim = col) {
    const y0 = q.y - this.Y - q.h / 2,
      y1 = y0 + q.h,
      W = q.w / 2;
    this.b(-(a + W) / 2, 0, 0, a - W, h, t, col).b((b + W) / 2, 0, 0, b - W, h, t, col);
    if (y0 > 0.12) this.b(0, 0, 0, q.w, y0, t, col);
    if (y1 < h - 0.05) this.b(0, y1, 0, q.w, h - y1, t, col);
    for (const s of [-1, 1]) this.b(s * (W + 0.06), Math.max(0, y0), 0, 0.12, q.h, t + 0.12, trim, 0);
    return this;
  }
  on(q) {
    return this.at(q.x, q.z, q.yaw);
  }
  // Snow that has blown together: a soft mound, w wide, h high and d deep. y is what it lies on. hard: it stops a drone
  heap(x, y, z, w, h, d, hard, yaw = 0) {
    const g = this.g,
      m = g.m.clone(),
      t = new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z).scale(new T.Vector3(w / 2, h, d / 2)),
      P = [1, 0, 0.94, 0.24, 0.8, 0.52, 0.58, 0.77, 0.3, 0.94, 0.02, 1],
      N = 11,
      k = [];
    for (let i = 0; i < N; i++) k.push(0.86 + 0.2 * noise(x * 3 + i * 2.1, z * 3 + y));
    g.set(m.clone().multiply(t));
    const at = (i, j) => {
      const a = ((i % N) / N) * 6.2832,
        r = P[j * 2] * k[i % N];
      return [Math.cos(a) * r, P[j * 2 + 1] - (j ? 0 : 0.12), Math.sin(a) * r];
    };
    const n0 = g.n.length;
    for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) g.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), '#cfdae6');
    // round, not cut out of paper: every corner takes the direction out from the middle
    const c = new T.Vector3(x, y - h * 0.3, z).applyMatrix4(m),
      q = new T.Vector3();
    for (let i = n0; i < g.n.length; i += 3) q.set((g.p[i] - c.x) / w, (g.p[i + 1] - c.y) / h / 1.6, (g.p[i + 2] - c.z) / d).normalize().toArray(g.n, i);
    g.set(m);
    if (hard) this.hard(x, y, z, w * 0.72, h * 0.72, d * 0.72);
    return this;
  }
  // drifts along the foot of a wall from x = a to b, on the side z
  drifts(a, b, z, R, k = 1) {
    for (let x = a + 1; x < b - 0.5; x += 1.7 + 2 * R()) {
      const w = Math.min((2.6 + 3 * R()) * k, 2 * Math.min(x - a, b - x) + 0.6);
      this.heap(x, 0, z, w, (0.35 + 0.6 * R()) * k, (1.5 + 1.2 * R()) * k);
    }
    return this;
  }
  // a cable that hangs from one place to another
  wire(x0, y0, z0, x1, y1, z1, sag, col = '#0f1215', r = 0.022) {
    const P = (i) => {
        const t = i / 6;
        return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t];
      },
      l = Math.hypot(x1 - x0, z1 - z0) || 1,
      a = (-(z1 - z0) / l) * r,
      c = ((x1 - x0) / l) * r;
    for (let i = 0; i < 6; i++) {
      const [A, B] = [P(i), P(i + 1)],
        v = (p, e, h) => [p[0] + a * e, p[1] + h * r, p[2] + c * e];
      this.g.quad(v(A, 1, 0), v(B, 1, 0), v(B, 0, 1), v(A, 0, 1), col);
      this.g.quad(v(A, 0, 1), v(B, 0, 1), v(B, -1, 0), v(A, -1, 0), col);
      this.g.quad(v(A, -1, 0), v(B, -1, 0), v(B, 1, 0), v(A, 1, 0), col);
    }
    return this;
  }
  // a lamp: its light on the snow, its halo in the drift, and a cone when it points down. grp: which of them go out together
  lamp(x, y, z, grp, col, r = 15, size = 0.8, cone = 0) {
    const p = this.w(x, y, z);
    K.lamps.push({ x: p[0], y: p[1], z: p[2], grp, col, r, size, cone, on: 1, k: 1 });
    return this;
  }
}
const FIRE = '#ff5a00'; // a pane with fire behind it, see uFi. Dark until then
const AMBER = [1, 0.42, 0.08],
  WARM = [1, 0.58, 0.24],
  COLD = [0.75, 0.9, 1],
  REDL = [1, 0.08, 0.03];
let K = null; // everything built, once
function storm() {
  const s = new Site(),
    R = rng(77);
  // wooden poles with three wires along the whole way, a lamp on every other one: they lead you from the one to the next
  const line = [];
  for (let z = 612, i = 0; z > 175; z -= 28, i++) {
    const x = wayX(z) + 5.2;
    s.at(x, z, 0);
    s.b(0, -0.3, 0, 0.24, 8.4, 0.24, WOOD).b(0, 7.5, 0, 2, 0.14, 0.14, WOOD, 0);
    line.push(s.w(0, 7.7, 0));
    if (i % 2) s.b(-0.7, 6.6, 0, 1.4, 0.07, 0.07, STEEL, 0).lamp(-1.4, 6.4, 0, 'storm', AMBER, 13, 0.5, 1);
  }
  s.g.at(0, 0, 0);
  for (let i = 1; i < line.length; i++)
    for (const e of [-0.85, 0, 0.85]) {
      const a = line[i - 1],
        b = line[i];
      for (let k = 0; k < 6; k++) {
        const p = (t) => [a[0] + (b[0] - a[0]) * t + e, a[1] + (b[1] - a[1]) * t - 1.1 * 4 * t * (1 - t) * 0.7, a[2] + (b[2] - a[2]) * t],
          A = p(k / 6),
          B = p((k + 1) / 6);
        s.g.quad(A, [A[0], A[1] + 0.035, A[2]], [B[0], B[1] + 0.035, B[2]], B, '#15181c');
        s.g.quad(B, [B[0], B[1] + 0.035, B[2]], [A[0], A[1] + 0.035, A[2]], A, '#15181c');
      }
    }
  // 1. a lattice pylon standing across the way
  let q = by('storm', 'pylon');
  s.on(q);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      s.b(x * (q.w / 2 + 0.12), -0.4, z * 1.2, 0.22, 3.7, 0.22, STEEL);
      s.g.at(s.X, s.Y, s.Z, s.yaw);
      s.b(x * 1.05, 3.3, z * 0.95, 0.18, 6, 0.18, STEEL, [0.9, 0.9, -x * 0.25, -z * 0.25]);
    }
  for (const z of [-1.2, 1.2]) s.b(0, 3.25, z, 3, 0.16, 0.14, STEEL);
  for (const y of [5.6, 8.4]) s.b(0, y, 0, 7 - y * 0.4, 0.14, 0.14, STEEL, 0);
  for (const x of [-1.33, 1.33]) for (let i = 0; i < 3; i++) s.b(x, 0.3 + i, 0, 0.06, 0.07, 2.4, STEEL, 0), s.b(x * 6, 0, 0.3, 0.1, 1.2, 0.1, WOOD, 0);
  s.lamp(0, 3.7, 1.35, 'storm', REDL, 9, 0.75);
  // the anchors hold it: nobody goes round without going far
  for (const x of [-1, 1]) for (let i = 0; i < 6; i++) s.b(x * (2.6 + i * 2.4), 0, 0, 1.9, 1.6 + 0.3 * R(), 1.4, i % 2 ? CON : CON2);
  // 2. a goods train that stands still. One wagon is open on both sides
  q = by('storm', 'wagon');
  s.on(q);
  for (const d of [-0.75, 0.75]) s.b(0, 0.05, d, 170, 0.13, 0.09, RUST, 0);
  s.b(0, -0.05, 0, 170, 0.1, 2.6, WOOD, 0);
  for (let i = -5; i <= 5; i++) {
    const x = i * 14.4,
      c = [RUST, GREEN, '#5d3328', '#4b545c'][(i + 20) % 4];
    for (const e of [-4.6, 4.6]) s.b(x + e, 0.18, 0, 2.6, 0.9, 1.9, DARK);
    s.b(x, 1.05, 0, 13.5, 0.24, 2.8, DARK);
    if (!i) {
      const Q = q.w / 2;
      for (const e of [-1, 1])
        for (const z of [-1.35, 1.35]) {
          s.b(e * (Q + (6.7 - Q) / 2), 1.3, z, 6.7 - Q, 2.7, 0.1, c);
          for (let k = 0; k < 4; k++) s.b(e * (Q + 0.4 + k * 1.6), 1.3, z * 1.05, 0.1, 2.7, 0.08, DARK, 0);
          s.b(e * (Q + 0.05), 1.3, z * 1.03, 0.1, 2.1, 0.2, YEL, 0);
        }
      s.b(0, 3.4, 0, q.w, 0.6, 2.8, c);
      s.b(0, 4, 0, 13.4, 0.2, 2.9, DARK, [0.98, 0.6]);
      for (const e of [-6.7, 6.7]) s.b(e, 1.3, 0, 0.1, 2.7, 2.7, c);
      // crates inside, on both sides of the way
      for (const e of [-1, 1]) s.b(e * 2.6, 1.3, 0, 1.6, 1.3, 1.6, WOOD).b(e * 4.4, 1.3, 0.2, 1.4, 1.9, 1.8, GREEN);
      s.lamp(0, 3.15, -0.5, 'storm', WARM, 9, 0.6).lamp(1.8, 4.5, 1.6, 'storm', AMBER, 8, 0.4);
    } else if (i % 3 === 1) {
      s.cyl(x, 2.55, 0, 1.4, 12.6, c, 14, 'x').hard(x, 1.1, 0, 12.6, 2.9, 2.6);
      s.b(x, 3.9, 0, 1, 0.4, 1, DARK, 0);
    } else {
      s.b(x, 1.3, 0, 13.4, 2.7, 2.8, c).b(x, 4, 0, 13.4, 0.2, 2.9, DARK, [0.98, 0.6]);
      for (const z of [-1.44, 1.44]) for (let k = -4; k <= 4; k++) s.b(x + k * 1.5, 1.3, z, 0.1, 2.7, 0.08, DARK, 0);
    }
    s.b(x + 7.2, 1.05, 0, 0.9, 0.3, 0.3, DARK);
  }
  // 3. a tall snow fence of planks, broken where a truck went through it
  q = by('storm', 'fence');
  s.on(q);
  for (const e of [-1, 1])
    for (let i = 0; i < 22; i++) {
      const x = e * (q.w / 2 + 0.12 + i * 2.6);
      s.b(x, -0.3, 0, 0.2, 4.6, 0.2, WOOD);
      for (let k = 0; k < 6; k++) if (R() < 0.94) s.b(x + e * 1.3, 0.25 + k * 0.7, 0, 2.6, 0.52, 0.06, k % 2 ? '#6d5b48' : '#5f4f40', 0);
      s.hard(x + e * 1.3, 0, 0, 2.5, 4.4, 0.2);
      s.heap(x + e * 1.2, 0, 1.6, 3.6, 0.9 + 0.5 * R(), 3.2);
    }
  s.b(0, 3.6, 0, q.w + 0.4, 0.16, 0.12, WOOD).b(0.5, 0.05, -2.2, 0.5, 0.12, 2.4, WOOD, 0).lamp(-1.35, 3.9, 0.2, 'storm', AMBER, 11, 0.7).lamp(1.35, 3.9, 0.2, 'storm', AMBER, 11, 0.7);
  // 4. a road on a bank, and a square pipe under it
  q = by('storm', 'culvert');
  s.on(q);
  for (const e of [-1, 1]) {
    s.b(e * (q.w / 2 + 32), 0, 0, 64, 4.6, 11, '#c9d3df', [1, 0.62]);
    s.b(e * (q.w / 2 + 0.22), 0, 0, 0.44, 2.7, 13, CON);
    for (const z of [-6.4, 6.4]) s.b(e * (q.w / 2 + 1.5), 0, z, 3, 3.2, 0.4, CON, 0), s.hard(e * (q.w / 2 + 1.5), 0, z, 3, 3.2, 0.4);
  }
  s.b(0, q.y - s.Y + q.h / 2, 0, q.w + 0.4, 4.6 - (q.y - s.Y + q.h / 2), 9, CON);
  for (const z of [-6.4, 6.4]) s.b(0, 2.4, z, q.w + 0.8, 0.9, 0.44, CON2).b(0, 2.75, z + Math.sign(z) * 0.24, q.w + 0.6, 0.16, 0.05, YEL, 0);
  for (let i = -8; i <= 8; i++) s.b(i * 6, 4.6, 3, 0.12, 0.9, 0.12, i % 2 ? RED : SNOW, 0);
  s.lamp(0, 3.7, 6.9, 'storm', AMBER, 11, 0.8).lamp(0, 2.2, -5.4, 'storm', WARM, 8, 0.5);
  // 5. a mast that has fallen across the way and hangs in its own wreck
  q = by('storm', 'mast');
  s.on(q);
  {
    const Q = q.w / 2,
      top = q.y - s.Y + q.h / 2;
    for (const z of [-0.45, 0.45]) for (const y of [top, top + 0.9]) s.b(0, y, z, 34, 0.12, 0.12, STEEL, 0);
    s.hard(0, top, 0, 34, 1.05, 1.1);
    for (let i = -16; i <= 16; i++) s.b(i, top, 0, 0.07, 1, 1, STEEL, 0), s.b(i + 0.5, top, 0.45, 0.07, 1, 0.07, STEEL, 0);
    for (const e of [-1, 1]) {
      s.b(e * (Q + 0.35), 0, 0, 0.7, top, 1.4, CON2);
      for (let i = 0; i < 7; i++) s.b(e * (Q + 1.9 + i * 2.1), 0, 0, 1.8, top * (0.75 + 0.25 * R()), 1.3, i % 2 ? RUST : CON2);
    }
    s.lamp(-Q - 0.35, top + 1.3, 0.8, 'storm', REDL, 9, 0.8).lamp(Q + 0.35, top + 1.3, 0.8, 'storm', REDL, 9, 0.8);
  }
  // 6. a digger left in the snow: under its arm, between the bucket and the tracks
  q = by('storm', 'digger');
  s.on(q);
  {
    const Q = q.w / 2,
      top = q.y - s.Y + q.h / 2;
    s.b(Q + 1.9, 0, 0, 3.8, 0.95, 1, DARK).b(Q + 1.9, 0, 2.2, 3.8, 0.95, 1, DARK).b(Q + 2, 1, 1, 3.6, 1.7, 3, YEL).b(Q + 0.75, 1.5, 0.2, 1.4, 1.7, 1.3, '#20262c').b(Q + 3, 2.7, 1, 1.4, 0.5, 2.2, DARK, 0);
    s.b(-0.1, top, 0, q.w + 2, 0.5, 0.55, YEL).b(-Q - 0.42, 1.1, 0, 0.5, top - 0.6, 0.5, YEL).b(-Q - 0.55, 0, 0, 1.1, 1.2, 1.3, STEEL, [0.8, 0.8]);
    for (let i = 0; i < 6; i++) s.heap(-Q - 2.9 - i * 2.4, 0, 0.2, 3.6, 2 + R(), 3.4, 1), s.heap(Q + 6 + i * 2.4, 0, 0.6, 3.6, 1.8 + R(), 3.4, 1);
    s.heap(Q + 2, 2.65, 1, 3, 0.3, 2.6).heap(-0.2, top + 0.5, 0, q.w + 1.6, 0.18, 0.55).heap(Q + 1.6, 0, 3.4, 4.6, 0.8, 2.4);
    s.lamp(Q + 0.7, 3.5, 0.9, 'storm', AMBER, 13, 0.9).lamp(-Q - 0.2, top + 0.7, 0.4, 'storm', REDL, 6, 0.4);
  }
  // two trucks that gave up, nose to tail across the way, with a tarp blown over the slot between them
  q = by('storm', 'trucks');
  s.on(q);
  {
    const Q = q.w / 2,
      top = q.y - s.Y + q.h / 2;
    for (const e of [-1, 1]) {
      s.b(e * (Q + 3.5), 0.75, 0, 7, 0.4, 2.4, DARK).b(e * (Q + 2.6), 1.15, 0, 5.2, 2.2, 2.5, e < 0 ? GREEN : '#4d5a68').b(e * (Q + 6.4), 1.1, 0, 1.9, 1.7, 2.3, e < 0 ? GREEN : '#4d5a68').b(e * (Q + 6.6), 2, 0, 1.5, 0.6, 2.36, '#10161b', 0);
      for (const x of [1, 2.3, 6.1]) s.b(e * (Q + x), 0, 0, 1, 1, 2.3, '#15181b');
      s.b(e * (Q + 0.05), 0.9, 0, 0.1, top - 0.9, 2.5, YEL, 0);
      for (let i = 0; i < 5; i++) s.heap(e * (Q + 9 + i * 2.4), 0, 0.3, 3.7, 1.8 + R(), 3.4, 1);
      s.heap(e * (Q + 2.7), 3.3, 0, 5.4, 0.5, 2.6).heap(e * (Q + 6.4), 2.75, 0, 1.9, 0.25, 2.2).heap(e * (Q + 4), 0, 1.5, 5.4, 1, 1.9).heap(e * (Q + 4.4), 0, -1.6, 4.4, 0.8, 1.7);
      s.lamp(e * (Q + 0.35), top + 0.75, 1.1, 'storm', e < 0 ? REDL : AMBER, 10, 0.8);
    }
    s.b(0, top, 0, q.w + 1, 0.12, 2.5, '#59646e');
  }
  // 7. two walls against blasts with a slot between them, and the radar behind
  q = by('storm', 'blast');
  s.on(q).wall(q, 26, 26, 4.4, 1.3, CON, YEL);
  for (let i = -8; i <= 8; i++) if (Math.abs(i) > 0) s.b(i * 3, 0, 0, 0.12, 4.45, 1.36, CON2, 0);
  s.b(0, 3.6, 0, 3.4, 0.35, 0.8, CON2).drifts(-24, -2.2, 1.1, R, 1.4).drifts(2.2, 24, 1.1, R, 1.4).drifts(-24, -2.4, -1.1, R, 1.1).drifts(2.4, 24, -1.1, R, 1.1);
  s.lamp(-1.4, 4.7, 0.7, 'storm', REDL, 10, 0.8).lamp(1.4, 4.7, 0.7, 'storm', REDL, 10, 0.8);
  // where the gravel was cleared: huts, mast and cables beside it
  s.at(6, 118, 0.2).b(0, 0, 0, 7, 2.7, 2.6, GREEN).b(0, 0, 5, 6, 2.6, 2.5, CON2).lamp(-3, 3, 0, 'storm', WARM, 13, 0.6);
  s.at(-20, 104, -0.3).b(0, 0, 0, 6, 2.6, 2.5, GREEN).lamp(2, 3, 1, 'storm', WARM, 13, 0.6);
  // trees along the hills, dark in the white
  for (let i = 0; i < 260; i++) {
    const z = 70 + R() * 560,
      e = R() < 0.5 ? -1 : 1,
      x = wayX(z) + e * (17 + R() * R() * 90),
      h = 6 + R() * 8;
    if (Math.abs(z - 484) < 8 || Math.abs(z - 428) < 5 || Math.abs(z - 370) < 11 || Math.hypot(x + 6, z - 118) < 26) continue;
    s.at(x, z, R() * 6);
    s.b(0, -0.3, 0, 0.34, h * 0.9, 0.34, '#2b2622', [0.3, 0.3]);
    for (let k = 0; k < 7; k++) {
      const r = h * (0.21 - k * 0.027) * (0.85 + 0.3 * R());
      s.g.at(x + (R() - 0.5) * 0.2, s.Y, z + (R() - 0.5) * 0.2, R() * 6, (R() - 0.5) * 0.1, (R() - 0.5) * 0.1).cyl(0, h * (0.2 + k * 0.118), 0, r, h * 0.17, ['#182323', '#1d2a29', '#22302e'][k % 3], 8, 'y', r * 0.3);
    }
  }
  return s;
}
function fence() {
  const s = new Site(),
    R = rng(78);
  // 1. the outer fence: mesh between posts, wire on top. Something has torn a hole in the bottom of it
  let q = by('fence', 'wire');
  s.on(q);
  const mesh = (a, b, y0, y1) => {
    for (let x = a; x <= b + 0.01; x += 0.42) s.b(x, y0, 0, 0.022, y1 - y0, 0.022, '#39424b', 0);
    for (let y = y0; y <= y1; y += 0.42) s.b((a + b) / 2, y, 0, b - a, 0.022, 0.022, '#39424b', 0);
    s.hard((a + b) / 2, y0, 0, b - a, y1 - y0, 0.08);
  };
  for (let i = -16; i < 16; i++) {
    const a = i * 3 - 1.6;
    s.b(a, -0.2, 0, 0.13, 3.7, 0.13, STEEL);
    if (i !== 0) mesh(a, a + 3, 0.05, 3.1);
    for (let k = 0; k < 3; k++) s.b(a + 1.5, 3.2 + k * 0.14, 0.05 + k * 0.1, 3, 0.03, 0.03, '#2a3036', 0);
  }
  mesh(-1.6, -q.w / 2, 0.05, 3.1);
  mesh(q.w / 2, 1.4, 0.05, 3.1);
  mesh(-q.w / 2, q.w / 2, q.y + q.h / 2, 3.1);
  for (const e of [-1, 1]) s.b(e * (q.w / 2 + 0.05), 0, 0.1, 0.1, 1.9, 0.1, YEL, 0);
  s.lamp(-8, 6.6, -1.2, 'base', WARM, 19, 0.9, 1).lamp(9, 6.6, -1.2, 'base', WARM, 19, 0.9, 1);
  for (const x of [-8, 9]) s.b(x, 0, -1.4, 0.16, 6.7, 0.16, STEEL);
  // 2. the checkpoint: between the booth and the concrete, under the lamp
  q = by('fence', 'booth');
  s.on(q);
  s.b(q.w / 2 + 1.25, 0, 0, 2.5, 2.9, 2.6, '#6c7f8b').b(q.w / 2 + 1.25, 2.9, 0, 3, 0.18, 3.1, DARK).b(q.w / 2 + 1.25, 1.3, 1.31, 1.7, 1, 0.05, '#ffd9a0', 0);
  for (let i = 0; i < 4; i++) s.b(-q.w / 2 - 0.65, i * 0.78, 0, 1.3, 0.76, 2.4, i % 2 ? CON : CON2);
  for (let i = 0; i < 9; i++) s.b(-q.w / 2 - 2.6 - i * 2.5, 0, (i % 2) * 0.5, 2.4, 2.3, 1.1, i % 3 ? CON : CON2, [1, 0.4]), s.b(q.w / 2 + 4 + i * 2.5, 0, (i % 2) * 0.5, 2.4, 2.3, 1.1, i % 3 ? CON : CON2, [1, 0.4]);
  s.b(0, 3.1, 0, q.w + 0.5, 0.16, 0.16, RED).lamp(0, 3.6, 0.3, 'base', AMBER, 12, 0.8, 1);
  // 3. the wall: concrete panels with one that is missing
  q = by('fence', 'panel');
  s.on(q).wall(q, 54, 54, 3.7, 0.24, CON, CON2);
  for (let i = -17; i <= 17; i++) if (i) s.b(i * 3.1 + Math.sign(i) * 0.4 - Math.sign(i) * 1.5, 0, 0.16, 0.3, 3.8, 0.2, CON2, 0), s.b(i * 3.1 - Math.sign(i) * 1.2, 0.9, 0.14, 1.9, 1.9, 0.05, CON2, 0);
  s.b(0, 3.72, 0, 108, 0.06, 0.5, '#272d33', 0).b(1.3, 0, -1.6, 1.1, 0.5, 2.6, CON2, [0.9, 0.9]);
  s.lamp(-11, 6.4, 1, 'base', AMBER, 17, 0.9, 1).lamp(11.5, 6.4, -1, 'base', AMBER, 17, 0.9, 1);
  for (const [x, z] of [[-11, 0.8], [11.5, -0.8]]) s.b(x, 0, z, 0.16, 6.4, 0.16, STEEL);
  // 4. heating pipes on legs. They go over the way in a square arch, and one of them leaks
  q = by('fence', 'pipes');
  s.on(q);
  {
    const Q = q.w / 2,
      top = q.y + q.h / 2;
    for (const z of [-0.45, 0.45]) {
      s.cyl(0, top + 0.32, z, 0.3, q.w + 1.9, '#9aa2aa', 9, 'x');
      for (const e of [-1, 1]) {
        s.cyl(e * (Q + 0.42), (top + 0.3) / 2, z, 0.3, top + 0.3, '#9aa2aa', 9);
        s.cyl(e * (Q + 0.42 + 11), 0.95, z, 0.3, 22, '#8c949c', 9, 'x');
      }
    }
    s.hard(0, top + 0.02, 0, q.w + 1.6, 0.7, 1.5);
    for (const e of [-1, 1]) {
      s.hard(e * (Q + 0.42), 0, 0, 0.72, top, 1.5);
      s.hard(e * (Q + 11.4), 0, 0, 22, 1.3, 1.5);
      for (let i = 0; i < 6; i++) s.b(e * (Q + 2 + i * 3.6), 0, 0, 0.5, 0.7, 1.6, CON2, 0);
      for (let i = 0; i < 5; i++) s.b(e * (Q + 0.42), 0.4 + i * 0.5, 0.76, 0.66, 0.09, 0.05, i % 2 ? RED : YEL, 0);
      s.b(e * (Q + 3.6), 1.3, 0, 5.2, 1.9, 0.3, CON2).b(e * (Q + 14), 1.3, 0, 15, 1.9, 0.3, CON2);
    }
    s.lamp(0, top + 1.1, 0.6, 'base', WARM, 12, 0.7);
  }
  // 5. two long barracks with an alley between them
  q = by('fence', 'alley');
  s.on(q);
  for (const e of [-1, 1]) {
    const x = e * (q.w / 2 + 6.5);
    s.b(x, 0, -8, 13, 4.1, 17, e < 0 ? BRICK : '#77603c').b(x, 4.1, -8, 13.6, 1.8, 17.6, DARK, [0.1, 1]);
    for (let i = 0; i < 6; i++) {
      s.b(e * (q.w / 2 - 0.02), 1.5, -1.6 - i * 2.7, 0.06, 1.1, 1.2, i % 3 === 1 ? '#ffcf8a' : '#1c242c', 0);
      s.b(x - 5 + i * 2, 1.5, 0.54, 1.1, 1.2, 0.06, (i + (e > 0)) % 3 ? '#1c242c' : '#ffcf8a', 0);
    }
    s.b(e * (q.w / 2 + 0.03), 4, -8, 0.3, 0.16, 17.4, '#cfe0f2', 0);
    // icicles
    for (let i = 0; i < 22; i++) s.b(e * (q.w / 2 - 0.05), 3.2 + 0.4 * R(), -0.4 - i * 0.76, 0.06, 0.8, 0.06, '#bcd6ee', [1.6, 1.6]);
  }
  s.b(0, 3.5, -5, q.w, 0.1, 0.1, STEEL, 0).lamp(0, 3.3, -5, 'base', AMBER, 10, 0.5).lamp(0, 3.3, -13, 'base', AMBER, 10, 0.5);
  // 6. the two generators, each under a roof on posts, open to the side he comes from and lit from above. No opening leads to them
  for (const [x, , z] of [GEN, SPARE]) {
    s.at(x, z, 0);
    s.b(0, 0, 0, 9.6, 0.16, 6.8, CON, 0).b(0, 0, -3.3, 9.6, 4.6, 0.25, BRICK).b(0, 4.6, 0, 10.2, 0.3, 7.6, DARK);
    for (const e of [-4.6, 4.6]) s.b(e, 0, 3.2, 0.24, 4.6, 0.24, STEEL).b(e, 0, 0, 0.24, 4.6, 0.24, STEEL);
    for (let i = 0; i < 12; i++) s.b(-4.6 + i * 0.836, 4.55, 3.84, 0.836, 0.36, 0.06, i % 2 ? '#15181b' : YEL, 0);
    s.b(-3.7, 0.16, -2.5, 1.5, 2, 1, GREEN).b(3.7, 0.16, -2.5, 1.3, 2.3, 1, STEEL);
    s.lamp(-2.6, 4.3, 1.6, 'base', WARM, 12, 0.7).lamp(2.6, 4.3, 1.6, 'base', WARM, 12, 0.7);
  }
  // what stands around: more houses, tanks, heaps of ploughed snow, bare lamp posts
  const house = (x, z, w, d, h, yaw, col) => {
    s.at(x, z, yaw).b(0, 0, 0, w, h, d, col).b(0, h, 0, w + 0.6, 0.35, d + 0.6, DARK).drifts(-w / 2, w / 2, d / 2 + 0.3, R, 1.3).drifts(-w / 2, w / 2, -d / 2 - 0.3, R, 1.3);
    for (let i = 0; i < 3; i++) s.heap((i - 1) * w * 0.3, h + 0.3, (R() - 0.5) * 2, w * 0.72, 0.22 + 0.16 * R(), d * 1.05);
    for (let f = 0; f < Math.floor(h / 3); f++) for (let i = 0; i < Math.floor(w / 2.6); i++) for (const e of [-1, 1]) s.b(-w / 2 + 1.5 + i * 2.6, 1.1 + f * 3, e * (d / 2 + 0.02), 1.2, 1.3, 0.05, R() < 0.42 ? '#ffc98a' : '#1b232b', 0);
  };
  house(-40, -60, 30, 12, 9.4, 0.05, CON);
  house(38, -84, 26, 13, 12.4, -0.04, '#75685a');
  house(-44, -112, 26, 12, 6.4, 0, BRICK);
  house(30, -128, 22, 12, 6.2, 0.02, CON2);
  house(34, 10, 14, 9, 3.6, 0.2, CON2);
  for (const [x, z] of [[20, -60], [26, -60]]) s.at(x, z).cyl(0, 3, 0, 2.6, 6, '#8d959d', 16).cyl(0, 6.3, 0, 2.6, 0.7, SNOW, 16, 'y', 0.3).hard(0, 0, 0, 4.6, 6, 4.6);
  for (const [x, z, h] of [[-22, 26, 1.6], [16, 22, 1.4], [-19, -14, 1.9], [17, -12, 1.5], [12, -46, 1.7], [-27, -44, 1.5], [9, -76, 1.8], [14, -108, 1.4], [-29, -128, 1.9], [15, -160, 2], [-20, -166, 1.7]]) s.at(x, z, R() * 3).heap(0, 0, 0, 9 + 3 * R(), h * 1.1, 6, 1).heap(3, 0, 2, 5, h * 0.7, 4);
  // street lamps and lamps on the corners. They have a halo, but they do not light the snow in flight: only the openings do that
  const n0 = K.lamps.length;
  for (const [x, z] of [[-20, 14], [22, 24], [-24, -14], [24, -16], [16, -44], [-20, -44], [20, -66], [-26, -78], [14, -100], [-28, -100], [18, -118], [-28, -134], [12, -150], [-24, -152], [44, -40], [-46, -24], [-46, -84], [46, -110], [-46, -132], [42, -146]]) s.at(x, z).b(0, 0, 0, 0.16, 6, 0.16, STEEL, 0).b(0, 6, 0, 0.9, 0.16, 0.4, DARK, 0).lamp(0, 5.8, 0, 'base', WARM, 17, 0.62);
  for (const l of K.lamps.slice(n0)) l.dim = 1;
  // the watchtowers
  for (const [x, z] of TOWERS) {
    s.at(x, z, Math.atan2(x, z + 10));
    for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) s.b(a, 0, b, 0.22, 7.2, 0.22, STEEL);
    for (const y of [2.2, 4.6]) for (const e of [-1.3, 1.3]) s.b(0, y, e, 2.8, 0.1, 0.1, STEEL, 0), s.b(e, y, 0, 0.1, 0.1, 2.8, STEEL, 0);
    s.b(0, 7.2, 0, 3.6, 0.2, 3.6, DARK);
    for (const e of [-1.7, 1.7]) s.b(0, 7.4, e, 3.6, 1, 0.12, '#4c5f58').b(e, 7.4, 0, 0.12, 1, 3.6, '#4c5f58');
    for (const a of [-1.6, 1.6]) for (const b of [-1.6, 1.6]) s.b(a, 8.4, b, 0.12, 1.5, 0.12, DARK, 0);
    s.b(0, 9.9, 0, 4.3, 0.9, 4.3, '#3c4a46', [0.2, 0.2]);
  }
  return s;
}
// a big transport aircraft that carries drones under its wings. Its nose points along +z of the frame
function plane(s, low = 0, gear = false) {
  const y = 2.9 + low;
  aircraft(s.f, y, { gear });
  s.hard(0, y + 0.95, 1.5, 26, 0.32, 3);
  s.hard(0, y + 1.2, -10.8, 9, 0.2, 1.7);
  s.hard(0, y + 1.2, -10.9, 0.3, 4, 2.6);
  s.hard(0, y - 1.45, 0, 2.8, 2.9, 23);
  s.hard(0, y + 0.7, 1.5, 26, 0.8, 3);
  s.dark(0, -0.5, 0.9, 10, 0.72, 1.1).dark(0, 1.5, 12, 0.9, 0.38, 1.4).dark(0, -10.7, 4, 0.5, 0.25, 0.9);
  if (gear) for (const [x, z] of [[-1.25, -0.4], [1.25, -0.4], [0, 7.2]]) s.dark(x, z, 0.3, 0.42, 0.85, 0.2);
}
// The hangar from within: ribbed sheets on the walls and under the roof, girders, lamps in their shades. All of it lies on or above what stops a drone
function inside(s, H) {
  const f = s.f.on(0, 0, 0),
    [x0, x1, z0, z1, h] = [H.x - H.w / 2 + 0.28, H.x + H.w / 2 - 0.28, H.z0 - 0.34, H.z1 + 0.28, H.h - 0.03],
    WALL = '#66716b',
    L = z0 - z1,
    flat = (a, b, c, d, n, w, t, k, col) => f.face([a, n, 0, 0], [b, n, w, 0], [c, n, w, t], [d, n, 0, t], k, col);
  flat([x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], [1, 0, 0], L, h, KIND.sheet, WALL);
  flat([x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1], [-1, 0, 0], L, h, KIND.sheet, WALL);
  flat([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], [0, 0, 1], x1 - x0, h, KIND.sheet, WALL);
  flat([x1, h - 3.5, z0], [x0, h - 3.5, z0], [x0, h, z0], [x1, h, z0], [0, 0, -1], x1 - x0, 3.5, KIND.sheet, WALL);
  flat([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], [0, -1, 0], x1 - x0, L, KIND.sheet, '#4c5553');
  const zc = (H.z0 + H.z1) / 2;
  for (let i = -5; i <= 5; i++) truss(f, x0, x1, H.h - 0.35, zc + i * 7, 1.15, '#535c5b', 2.4);
  const g = s.small.on(0, 0, 0);
  for (const e of [-1, 1]) {
    // a low wall of concrete, a pipe with its clamps and a tray of cables along the sides
    const x = e < 0 ? x0 : x1;
    f.box(x - e * 0.04, 0.5, (z0 + z1) / 2, 0.16, 1, L, '#5d5f5b', KIND.plain, 0.02);
    g.pipe([[x - e * 0.62, 5.2, z0 - 1], [x - e * 0.62, 5.2, z1 + 1]], 0.11, '#6d5a4a', KIND.paint, 10).pipe([[x - e * 0.62, 5.55, z0 - 1], [x - e * 0.62, 5.55, z1 + 1]], 0.06, '#5c6464', KIND.plain, 8);
    g.box(x - e * 0.66, 6.3, (z0 + z1) / 2, 0.34, 0.08, L - 2, '#4d5556');
  }
  for (const l of K.lamps) {
    if (l.grp !== 'hangar' || l.r < 19) continue;
    shadeLamp(f, l.x, l.y + 0.12, l.z, l.r === 24 ? H.h - 1.4 - l.y : 0.1, 0.42);
    if (l.r < 24) f.pipe([[l.x, l.y + 0.5, l.z], [l.x, l.y + 0.9, l.z - 0.4], [l.x, l.y + 0.6, z1]], 0.03, '#23282b', KIND.paint, 6);
  }
}
function apron() {
  const s = new Site(),
    R = rng(79);
  // 1. the aircraft that did not fit inside: under its belly, between the wheels
  let q = by('hangar', 'plane');
  s.f = s.out;
  s.at(q.x, q.z, q.yaw + Math.PI / 2);
  plane(s, 0.75);
  s.on(q);
  for (const e of [-1, 1]) leg(s.f, e * (q.w / 2 + 0.2), 2.3, 0, 2.3, e), s.hard(e * (q.w / 2 + 0.2), 0, 0, 0.4, 2.3, 1), s.put('crates', e * (q.w / 2 + 1.6), 0, 0, 1.6, 1.3, 2.4).put('cart', e * (q.w / 2 + 4.4), 0, 0.3, 3.2, 2.1, 2).put('crates', e * (q.w / 2 + 8), 0, 0, 3, 2.2, 1.4);
  s.lamp(0, 2.35, 1.6, 'apron', REDL, 9, 0.5);
  s.f = s.big;
  // 2. the snowplow, and the blast fence it is parked against
  q = by('hangar', 'plow');
  s.on(q);
  s.b(q.w / 2 + 1.3, 0.5, 1, 2.6, 1.3, 7, '#b5661c').b(q.w / 2 + 1.3, 1.8, -1.2, 2.5, 1.5, 2.2, '#b5661c').b(q.w / 2 + 1.3, 2.1, -2.35, 2.1, 0.8, 0.06, '#10161b', 0).b(q.w / 2 + 1.3, 0.1, -3.6, 3.3, 1.5, 0.4, YEL).heap(q.w / 2 + 1.3, 1.8, 2.4, 2.7, 1.3, 4);
  for (const z of [-1.4, 1, 3]) s.b(q.w / 2 + 1.3, 0, z, 2.7, 1, 1, '#15181b', 0);
  for (let i = 0; i < 6; i++) s.b(-q.w / 2 - 1.6 - i * 3.3, 0, 0, 3.2, 3.2, 0.5, i % 2 ? STEEL : '#5e6a75').b(q.w / 2 + 4.4 + i * 3.3, 0, 0, 3.2, 3.2, 0.5, i % 2 ? STEEL : '#5e6a75');
  s.b(0, 3.25, 0, q.w + 1, 0.2, 0.4, YEL).lamp(q.w / 2 + 1.3, 3.6, -0.8, 'apron', AMBER, 14, 0.9).lamp(-q.w / 2 - 0.4, 3.6, 0, 'apron', REDL, 7, 0.5);
  // the hangar itself: a shell of steel with light inside. The doors are in snow.js, they move
  const H = HANGAR,
    L = H.z0 - H.z1,
    zc = (H.z0 + H.z1) / 2;
  s.at(H.x, zc, 0, 0);
  s.b(-H.w / 2, 0, 0, 0.5, H.h, L, STEEL).b(H.w / 2, 0, 0, 0.5, H.h, L, STEEL).b(0, 0, -L / 2, H.w, H.h, 0.5, STEEL).b(0, H.h, 0, H.w + 1, 0.5, L + 1, DARK);
  s.b(0, H.h - 3.6, L / 2, H.w, 3.8, 0.6, STEEL);
  for (const e of [-1, 1]) s.b(e * 21, 0, L / 2, 8, H.h - 3.6, 0.6, STEEL);
  for (let i = -5; i <= 5; i++) s.b(0, H.h - 1.3, i * 7, H.w, 0.35, 0.3, '#3f4a55', 0), s.b(-24.6, 0, i * 7, 0.5, 12, 0.4, '#3f4a55', 0), s.b(24.6, 0, i * 7, 0.5, 12, 0.4, '#3f4a55', 0);
  for (let i = -8; i <= 8; i++) for (let k = 0; k < 4; k++) if (R() < 0.8) s.b(i * 2.8, 5 + k * 1.3, -L / 2 + 0.3, 2.2, 0.9, 0.04, '#27323c', 0);
  for (const [x, z] of [[-13, -2], [13, -6], [0, -9], [0, 14], [-12, 22], [12, 20]]) s.lamp(x, H.h - 1.6, z, 'hangar', WARM, 24, 0.55, 0.5);
  // on the back wall, over the way of the fuel truck: colder, and only for the light
  for (const x of [-11, 12]) s.lamp(x, 7.4, -L / 2 + 1.5, 'hangar', [0.8, 0.78, 0.66], 19, 0.4, 0.3);
  // 3. under the wing of the first one inside. A trolley with drones on the one side, benches on the other
  q = by('hangar', 'wing');
  s.at(-13, -280, 0.35 + Math.PI, 0);
  plane(s, 0, true);
  s.at(14, -281, -0.35 + Math.PI, 0);
  plane(s, 0, true);
  s.on(q);
  // a platform to work from, on the benches beside it
  s.f.at().box(0, q.y + q.h / 2 + 0.13, 0, q.w + 1.2, 0.2, 2.4, '#59625f', KIND.paint, 0.02);
  for (const z of [-1.18, 1.18]) s.f.box(0, q.y + q.h / 2 + 0.13, z, q.w + 1.2, 0.26, 0.06, '#8d7a3c', KIND.paint, 0.015);
  s.hard(0, q.y + q.h / 2, 0, q.w + 1.2, 0.26, 2.4);
  for (const e of [-1, 1]) s.put('tools', e * (q.w / 2 + 0.7), 0, 0, 1.4, 1.1, 2.6).put('crates', e * (q.w / 2 + 0.35), 1.1, 0, 0.5, 1.3, 1.6).put('cart', e * (q.w / 2 + 3), 0, 0, 2.6, 1.8, 1.4);
  s.lamp(0, 2.6, 1.4, 'hangar', AMBER, 6, 0.35);
  // 4. between the wheels of the last one
  q = by('hangar', 'gear');
  s.at(q.x, q.z, q.yaw + Math.PI / 2, 0);
  plane(s, 0.65);
  s.on(q);
  for (const e of [-1, 1]) leg(s.f, e * (q.w / 2 + 0.22), 2.2, 0, 2.2, e), s.dark(e * (q.w / 2 + 0.22), 0, 0.25, 0.42, 0.85, 0.2), s.hard(e * (q.w / 2 + 0.22), 0, 0, 0.44, 2.2, 1.1), s.put('crates', e * (q.w / 2 + 1.9), 0, 0.2, 2, 1.5, 1.4).put('tools', e * (q.w / 2 + 5), 0, 0, 3.4, 2.1, 1.6);
  s.lamp(0, 2.2, 1.3, 'hangar', REDL, 6, 0.35);
  // along the walls: tool boards, racks, barrels
  s.at(0, 0, 0, 0);
  for (let i = 0; i < 9; i++) for (const e of [-1, 1]) {
    const h = 1.2 + 1.4 * R();
    s.put(['crates', 'shelf', 'shelf', 'barrels'][(R() * 4) | 0], e * 23, 0, -268 - i * 7, 1.6, h, 4);
  }
  inside(s, H);
  // on the apron: lamp posts that are out, and heaps
  for (const [x, z] of [[-24, -205], [24, -205], [-26, -245], [26, -245]]) s.at(x, z).b(0, 0, 0, 0.2, 9, 0.2, STEEL).b(0, 9, 0, 1.4, 0.3, 0.5, DARK, 0);
  s.inHangar = [H.x - H.w / 2 + 0.25, H.z1 + 0.25, H.w - 0.5, L - 0.5];
  for (const [x, z] of [[-32, -225], [33, -218], [-34, -255], [30, -256]]) s.at(x, z, R() * 3).heap(0, 0, 0, 12, 2.3, 7, 1).heap(-4, 0, 3, 6, 1.4, 5);
  // the control tower and other hangars, only shapes in the drift
  s.at(-52, -232).b(0, 0, 0, 7, 15, 7, CON2).b(0, 15, 0, 9, 3, 9, DARK, [1.1, 1.1]).lamp(0, 19, 0, 'far', REDL, 12, 1);
  s.at(62, -290).b(0, 0, 0, 44, 12, 60, CON2);
  s.at(-64, -300).b(0, 0, 0, 44, 11, 54, CON2);
  return s;
}
// The works from within: plaster painted to shoulder height, windows, a roof of sheets on beams, pipes and lamps
function hall(s, H) {
  const f = s.big.on(0, 0, 0),
    g = s.small.on(0, 0, 0),
    [x0, x1, z0, z1, h] = [H.x - H.w / 2 + 0.17, H.x + H.w / 2 - 0.17, H.z0 - 0.17, H.z1 + 0.17, H.h - 0.03],
    WALL = '#8b8a80',
    L = z0 - z1,
    flat = (a, b, c, d, n, w, t, k, col) => f.face([a, n, 0, 0], [b, n, w, 0], [c, n, w, t], [d, n, 0, t], k, col);
  flat([x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], [1, 0, 0], L, h, KIND.plaster, WALL);
  flat([x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1], [-1, 0, 0], L, h, KIND.plaster, WALL);
  flat([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], [0, 0, 1], x1 - x0, h, KIND.plaster, WALL);
  flat([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], [0, -1, 0], x1 - x0, L, KIND.sheet, '#474e4e');
  const zc = (H.z0 + H.z1) / 2;
  for (let i = -9; i <= 9; i++) f.box(0, H.h - 0.14, zc + i * 6, x1 - x0, 0.03, 0.26, '#4b5354').box(0, H.h - 0.35, zc + i * 6, x1 - x0, 0.42, 0.04, '#4b5354', KIND.paint, 0).box(0, H.h - 0.56, zc + i * 6, x1 - x0, 0.03, 0.26, '#4b5354');
  for (const e of [-1, 1]) {
    const x = e < 0 ? x0 : x1;
    for (let i = 0; i < 26; i++) {
      // the same windows as from outside, black against the night
      const z = H.z0 - 3.4 - i * 4.4;
      if (z < z1 + 1.2) break;
      f.box(x - e * 0.01, 4.1, z, 0.03, 2, 2.3, '#22262a', KIND.glass, 0).box(x - e * 0.05, 3.06, z, 0.16, 0.06, 2.5, '#77776f', KIND.paint, 0.01);
      for (const q of [-1.18, -0.4, 0.4, 1.18]) g.box(x - e * 0.03, 4.1, z + q, 0.06, 2, 0.06, '#3d4446', KIND.paint, 0);
      g.box(x - e * 0.03, 4.1, z, 0.06, 0.06, 2.3, '#3d4446', KIND.paint, 0);
      // a radiator under every other
      if (i % 2) for (let q = 0; q < 14; q++) g.box(x - e * 0.13, 0.62, z - 0.78 + q * 0.12, 0.13, 0.66, 0.085, '#8a8a80', KIND.paint, 0.015);
    }
    f.pipe([[x - e * 0.28, 6.0, z0 - 0.5], [x - e * 0.28, 6.0, z1 + 0.5]], 0.11, '#7d7d74', KIND.paint, 10).pipe([[x - e * 0.2, 5.72, z0 - 0.5], [x - e * 0.2, 5.72, z1 + 0.5]], 0.05, '#6b3f2a', KIND.paint, 8).pipe([[x - e * 0.1, 0.22, z0 - 0.5], [x - e * 0.1, 0.22, z1 + 0.5]], 0.04, '#7d7d74', KIND.paint, 6);
    for (let z = z0 - 2; z > z1; z -= 4.4) g.box(x - e * 0.16, 6.0, z, 0.32, 0.05, 0.06, '#33393b', KIND.paint, 0).drum(x - e * 0.28, 6.0, z, 0.135, 0.09, '#33393b', KIND.paint, 'z', 10);
    // sockets and switches with the pipe that leads down to them
    for (let z = z0 - 7; z > z1 + 3; z -= 13.2) g.box(x - e * 0.07, 1.6, z, 0.13, 0.5, 0.36, '#6c7577', KIND.paint, 0.02).box(x - e * 0.14, 1.66, z, 0.02, 0.12, 0.08, '#8f7634', KIND.paint, 0.004).pipe([[x - e * 0.06, 1.85, z], [x - e * 0.06, 5.7, z]], 0.02, '#6c7577', KIND.paint, 5);
  }
}
function works() {
  const s = new Site(),
    H = SHOP,
    L = H.z0 - H.z1;
  let q = by('shop', 'hatch');
  s.at(q.x, q.z, 0, 0).wall(q, 18, 6, H.h, 0.3, BRICK, YEL);
  s.at(0, (H.z0 + H.z1) / 2, 0, 0);
  s.b(-12, 0, 0, 0.3, H.h, L, BRICK).b(12, 0, 0, 0.3, H.h, L, BRICK).b(0, 0, -L / 2, 24, H.h, 0.3, BRICK).b(0, H.h, 0, 24.6, 0.4, L + 0.6, DARK);
  for (let i = -9; i <= 9; i++) s.b(0, H.h - 0.7, i * 6, 24, 0.3, 0.2, '#3d464f', 0);
  s.at(q.x, q.z, 0, 0).b(0, 0, 1.4, 3, 0.45, 2.6, CON).lamp(0, 3.4, 0.7, 'shop', AMBER, 11, 0.8).lamp(-9, 5, 0.7, 'shop', REDL, 8, 0.6);
  K.shelf = []; // where a drone is: [x, y, z, yaw, 1 when it leans against the back of the shelf and shows its whole cross]
  K.plates = []; // white numbers: [x, y, z, half the width, height, number]
  K.leds = []; // the batteries that charge: [x, y, z, 1 green or 2 amber]
  let nr = 0;
  const R = rng(80);
  for (const p of OPEN.shop) {
    if (p.id[0] === 's') {
      // a wall with a fire door that comes down. The door is in snow.js
      s.at(p.x, p.z, 0, 0).wall(p, 12 + p.x, 12 - p.x, H.h, 0.35, CON, RED);
      // plastered on both sides, round the opening
      const Q = p.w / 2 + 0.12,
        T = p.y + p.h / 2,
        U = p.y - p.h / 2;
      for (const [a, b, c, d] of [[-11.8 - p.x, -Q, 0, H.h - 0.05], [Q, 11.8 - p.x, 0, H.h - 0.05], [-Q, Q, T, H.h - 0.05], [-Q, Q, 0, U]]) if (d - c > 0.12) s.big.at().box((a + b) / 2, (c + d) / 2, 0, b - a, d - c, 0.39, '#8b8a80', KIND.plaster, 0);
      s.lamp(0, p.y + p.h / 2 + 0.7, 0.5, 'shop', REDL, 7, 0.5);
      continue;
    }
    if (p.id[0] !== 'r') continue;
    // a rack from wall to wall, 1.1 m deep, five shelves, with an opening where the drones have been taken out
    s.at(p.x, p.z, 0, 0);
    const a = 12 + p.x,
      b = 12 - p.x,
      Q = p.w / 2,
      y0 = p.y - p.h / 2,
      y1 = p.y + p.h / 2,
      top = 5.4;
    s.hard(-(a + Q) / 2, 0, 0, a - Q, top, 1.1);
    s.hard((b + Q) / 2, 0, 0, b - Q, top, 1.1);
    s.hard(0, 0, 0, p.w, y0, 1.1);
    s.hard(0, y1, 0, p.w, top - y1, 1.1);
    s.v(0, top, 0, 0.1, H.h - top, 0.1, STEEL).hard(p.x * -1, top, 0, 24, H.h - top, 0.1); // netting up to the roof
    for (let x = -a + 0.4; x < b; x += 0.9) s.v(x, top, 0, 0.02, H.h - top, 0.02, '#4a545e');
    for (const e of [-Q - 0.05, Q + 0.05]) for (const z of [-0.5, 0.5]) s.v(e, 0, z, 0.1, top, 0.1, YEL);
    for (let x = -a + 0.3; x < b; x += 2.4) if (Math.abs(x) > Q + 0.4) for (const z of [-0.5, 0.5]) s.v(x, 0, z, 0.07, top, 0.07, '#7b3b22');
    for (const y of [y0 - 0.05, y1]) s.v(0, y, 0, p.w, 0.05, 1.1, '#7b3b22');
    for (let k = 0; k < 6; k++) {
      const y = 0.2 + k * 0.86;
      for (const [u, v] of [[-a, -Q], [Q, b]]) s.v((u + v) / 2, y, 0, v - u, 0.05, 1.1, '#69727b');
      if (y > y1 || y < y0 - 0.3) s.v(0, y, 0, p.w, 0.05, 1.1, '#69727b');
      if (k < 6) for (let x = -a + 0.55; x < b - 0.4; x += 0.72) if ((Math.abs(x) > Q + 0.36 || y > y1 - 0.02 || y < y0 - 0.45) && R() < 0.93) K.shelf.push([p.x + x, y + 0.42, p.z + 0.02, (R() - 0.5) * 0.2, 1]);
    }
    // a pale back, so that every drone stands dark against it, and the way through is the only dark hole
    for (const [u, v, h0, h1] of [[-a, -Q - 0.1, 0.2, 5.1], [Q + 0.1, b, 0.2, 5.1], [-Q - 0.1, Q + 0.1, y1 + 0.05, 5.1], [-Q - 0.1, Q + 0.1, 0.05, y0 - 0.06]]) if (h1 - h0 > 0.15) s.v((u + v) / 2, h0, -0.5, v - u, h1 - h0, 0.04, '#8d979e');
    nr++;
    // numbers: one on the edge of every shelf in every bay, and a large one on each side of the way through
    for (let x = -a + 1.5, i = 0; x < b - 0.6; x += 2.4, i++)
      for (let k = 0; k < 6; k++) {
        const y = 0.225 + k * 0.86;
        if (Math.abs(x) < Q + 0.4 && y > y0 - 0.3 && y < y1 + 0.1) continue;
        s.v(x, y - 0.13, 0.57, 0.66, 0.24, 0.03, '#14181c');
        K.plates.push([p.x + x, y - 0.11, p.z + 0.6, 0.3, 0.2, nr * 100 + k * 10 + i]);
      }
    for (const e of [-1, 1]) {
      const x = e * (Q + 1.9);
      s.v(x, top + 0.02, 0.52, 2.5, 1.02, 0.06, '#14181c');
      K.plates.push([p.x + x, top + 0.09, p.z + 0.57, 1.12, 0.88, nr * 100 + (e > 0 ? 2 : 1)]);
    }
    s.lamp(0, 6.4, 5, 'shop', COLD, 13, 0.4, 0.4);
    shadeLamp(s.small, 0, 6.52, 5, 0.4, 0.36);
    s.f.at();
    s.dark(0, 0, 12, 0.6, 0.7, 0.5);
  }
  // benches between the racks: a lamp on an arm, coils of wire, boxes of parts, and what they were working on
  for (const [x, z] of [[-6, -379], [-7, -391], [8, -403], [7.5, -414], [6, -426], [-8, -438], [-6.5, -449], [-7, -461]]) {
    s.at(x, z, 0, 0);
    s.hard(0, 0.85, 0, 5, 0.08, 1.2);
    s.hard(0, 0, 0, 4.6, 0.84, 0.9);
    bench(s.small, 5, 1.2, DICE);
    s.dark(0, 0, 2.3, 0.5, 0.75, 0.4);
    for (let i = 0; i < 5; i++) K.shelf.push([x - 2 + i, 1, z, R() * 6, 0]);
    for (const e of [-1.5, 1.4]) s.v(e, 0.93, -0.45, 0.06, 0.75, 0.06, DARK).v(e + 0.16, 1.66, -0.3, 0.4, 0.05, 0.3, YEL).lamp(e + 0.2, 1.6, -0.28, 'shop', COLD, 5, 0.15);
    for (let i = 0; i < 6; i++) s.v(-2.2 + i * 0.84 + 0.2 * R(), 0.93, 0.42 - 0.75 * R(), 0.16 + 0.2 * R(), 0.1 + 0.16 * R(), 0.2, [GREEN, RED, '#c9ccc8', YEL, STEEL][(R() * 5) | 0]);
    s.cyl(2.2, 1.06, -0.3, 0.16, 0.2, '#8e4a22', 9, 'x').cyl(-0.4, 1.06, -0.4, 0.13, 0.16, '#2c5a78', 9, 'x');
    for (let i = 0; i < 4; i++) s.v(-1.8 + i * 1.2, 0.1, 0.5, 0.7, 0.45, 0.12, [GREEN, '#5e6a75', RED, WOOD][i]);
  }
  for (const l of K.lamps) if (l.grp === 'shop' && l.r === 5) l.dim = 1; // a halo only: the ten lamps that light are for the way through
  // two machines that still run
  for (const [x, z] of [[-7.5, -391], [6.6, -426]]) {
    s.at(x, z, 0, 0).v(0, 0.93, -0.25, 0.9, 0.22, 0.6, GREEN).v(-0.36, 1.1, -0.35, 0.22, 0.95, 0.3, GREEN).v(-0.05, 1.85, -0.3, 0.75, 0.24, 0.3, GREEN).v(0.2, 1.35, -0.28, 0.12, 0.5, 0.12, '#c9ccc8').v(-0.36, 1.5, -0.18, 0.16, 0.16, 0.03, RED);
    s.cyl(0.2, 1.24, -0.28, 0.05, 0.22, '#d9dcd8', 7);
  }
  // cables from the roof down to the benches and across the hall, over his head
  for (const [x, z] of [[-6, -379], [-7, -391], [8, -403], [7.5, -414], [6, -426], [-8, -438], [-6.5, -449], [-7, -461]]) {
    s.at(0, z, 0, 0);
    const e = Math.sign(x);
    s.wire(x - e, 7.1, -0.4, x + e * 1.4, 1.3, -0.5, 0.5).wire(x + e, 7.1, 0.3, x - e * 1.5, 2, -0.5, 0.35);
    s.wire(-11.6, 6.6, 1.6, 11.6, 6.4, 0.8, 1.3 + R()).wire(-11.6, 6.9, -1.8, 11.6, 6.7, -1.2, 0.9 + R(), '#5a1d17').wire(x * 0.4, 6.9, -3, x * 0.4 + e * 3, 5.2, 3, 0.9);
  }
  for (const z of BELTS) s.at(0, z, 0, 0).v(0, 4.15, 0, 23.6, 0.1, 0.14, YEL).v(0, 4.3, 0, 23.6, 0.06, 0.5, DARK);
  // the battery store at the end, behind netting
  for (const [X0, , Z0] of [STORE, STORE2]) {
  s.at(X0, Z0, 0, 0);
  // where it stops a drone: as large as the racks are
  for (const x of [-3.2, 3.2]) s.hard(x, 0.1, 0, 2, 3, 2.6);
  s.hard(0, 0.1, -1.4, 3.9, 2.4, 1.4);
  // racks of small packs that charge: [middle, front, width, depth, shelves]
  for (const [x, z, w, d, n] of [[-3.2, 1.3, 2, 2.6, 5], [3.2, 1.3, 2, 2.6, 5], [0, -0.7, 3.9, 1.4, 4]]) {
    for (const e of [-1, 1]) for (const f of [0, -d]) s.v(x + e * (w / 2 - 0.03), 0, z + f, 0.06, 0.2 + n * 0.62, 0.06, STEEL);
    s.v(x, 0.1, z - d + 0.03, w, n * 0.62, 0.03, '#6d767d');
    for (let k = 0; k < n; k++) {
      const y = 0.12 + k * 0.62;
      s.v(x, y, z - d / 2, w, 0.04, d, '#59636c').v(x, y - 0.02, z + 0.01, w, 0.07, 0.02, YEL);
      const cell = (X, Z, W, D, lit, front) => {
        const c = (R() * 4) | 0,
          h = 0.24 + 0.08 * R();
        pack(s.small.at(), X, y + 0.04, Z, W, h, D, c, front ? 0 : lit);
        if (!lit) return;
        const q = s.w(X, y + 0.19, Z + (front ? D / 2 + 0.02 : 0));
        K.leds.push([q[0] + (front ? 0 : lit * (W / 2 + 0.02)), q[1], q[2], R() < 0.6 ? 1 : 2]);
        // from the pack up to the rail with the chargers
        if (R() < 0.6) s.wire(X, y + 0.05 + h, Z + (front ? D * 0.3 : 0), X + 0.1, y + 0.57, z - 0.05 - (front ? 0 : z - Z), 0.06, R() < 0.5 ? '#a11f16' : '#0f1215', 0.012);
      };
      for (let X = x - w / 2 + 0.19; X < x + w / 2 - 0.1; X += 0.27) cell(X, z - 0.2, 0.2, 0.32, 1, true);
      // the sides that turn towards the middle are seen too
      if (x) for (let Z = z - 0.6; Z > z - d + 0.1; Z -= 0.3) cell(x - Math.sign(x) * (w / 2 - 0.17), Z, 0.28, 0.22, -Math.sign(x), false);
      s.v(x, y + 0.54, z - 0.06, w - 0.1, 0.06, 0.08, '#c9ccc8');
    }
  }
  // thick cables from the cabinet on the wall to all three
  s.v(0, 2.9, -5.6, 1.6, 1.7, 0.5, '#7d868d').v(-0.35, 3.1, -5.32, 0.6, 1.3, 0.03, '#5d666d').v(0.4, 3.9, -5.32, 0.4, 0.3, 0.03, YEL);
  for (const [x, z] of [[-3.2, -1], [3.2, -1], [0.6, -1.6], [-0.6, -1.6]]) s.wire(x * 0.15, 3, -5.3, x, z < -1.2 ? 2.7 : 3.3, z, 0.5, '#0f1215', 0.05);
  for (const e of [-1, 1]) for (let i = 0; i < 5; i++) s.v(e * 4.7, 0.02, 2.6 - i * 1.1, 0.16, 0.02, 0.7, i % 2 ? '#15181b' : YEL); // painted on the floor
  }
  s.lamp(0, 4.8, 1.4, 'shop', REDL, 11, 0.9);
  // the hall between the last shelf and the store: empty floor and light, so that he sees all of it the moment he is through
  s.lamp(-3.4, 5.4, 4.5, 'shop', WARM, 14, 0.42, 0.45).lamp(3.6, 5.4, 4.5, 'shop', WARM, 14, 0.42, 0.45);
  for (const x of [-3.4, 3.6]) shadeLamp(s.small, x, 5.52, 4.5, 1.4, 0.36);
  hall(s, H);
  s.walls = s.g;
  s.g = s.shell = new Geo();
  // ---- from outside: panes that glow when it burns, pipes, vents, and the snow that hangs over the edge ----
  s.at(0, (H.z0 + H.z1) / 2, 0, 0);
  const Z0 = L / 2;
  for (const e of [-1, 1]) {
    for (let i = 0; i < 26; i++) {
      const z = Z0 - 3.4 - i * 4.4;
      s.b(e * 12.16, 3.1, z, 0.05, 2, 2.3, FIRE, 0).b(e * 12.2, 4.05, z, 0.07, 0.08, 2.3, DARK, 0).b(e * 12.24, 2.98, z, 0.26, 0.12, 2.6, CON, 0);
      for (const f of [-1.18, -0.4, 0.4, 1.18]) s.b(e * 12.2, 3.1, z + f, 0.07, 2, 0.08, DARK, 0);
      if (i % 4 === 1) s.b(e * 12.4, 0, z + 2.2, 0.2, H.h + 0.3, 0.2, RUST, 0);
      s.heap(e * 12.5, 3.1, z, 0.5, 0.16, 2.6);
    }
    s.cyl(e * 12.5, 2.35, 0, 0.17, L - 6, '#8d969d', 8, 'z').cyl(e * 12.45, 2.75, 0, 0.09, L - 6, RUST, 6, 'z');
    for (let i = 0; i < 30; i++) s.heap(e * (11.7 + 0.3 * R()), H.h + 0.34, Z0 - 2 - i * 3.85, 2 + R(), 0.3 + 0.3 * R(), 5.2);
    for (let z = Z0 - 3; z > -Z0; z -= 4.5 + 3 * R()) s.heap(e * 13.7, 0, z, 2.9, 0.35 + 0.8 * R(), 9 + 6 * R()).heap(e * (15 + R()), 0, z + 2, 4, 0.2 + 0.25 * R(), 11);
    for (let i = 0; i < 47; i++) s.b(e * 12.36, H.h - 0.5 - 0.3 * R(), Z0 - 1.5 - i * 2.45 - R(), 0.05, 0.8, 0.05, '#bcd6ee', [1.6, 1.6]);
  }
  for (let i = 0; i < 10; i++) {
    const z = Z0 - 6 - i * 11,
      x = i % 2 ? 4.5 : -4;
    s.b(x, H.h + 0.4, z, 1.9, 1.1, 1.9, '#77828a', 0).b(x, H.h + 1.5, z, 2.2, 0.16, 2.2, DARK, 0).heap(x, H.h + 1.62, z, 2.1, 0.3, 2.1).heap(x + 1.4, H.h + 0.36, z, 2.6, 0.5, 3.4);
    s.cyl(-x * 0.9, H.h + 1.5, z + 4, 0.26, 2.4, RUST, 8).cyl(-x * 0.9, H.h + 2.85, z + 4, 0.45, 0.3, DARK, 8, 'y', 0.12);
  }
  return s;
}
// ---- what the snow remembers ----
// Wheels, feet and ploughed ground, painted once: red is trodden and wet, green is cleared to the asphalt. x -64 to 64, z 80 to -432
const MAP = { x: -64, z: -432, w: 128, h: 512 };
function tracks() {
  const c = document.createElement('canvas'),
    R = rng(81);
  c.width = 1024;
  c.height = 2048;
  const g = c.getContext('2d'),
    X = (x) => (x - MAP.x) * 8,
    Z = (z) => (z - MAP.z) * 4;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 2048);
  g.lineCap = 'round';
  g.setTransform(8, 0, 0, 4, -MAP.x * 8, -MAP.z * 4);
  const path = (p, w, col, a) => {
    g.globalAlpha = a;
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
    g.stroke();
  };
  // the way in, and the apron
  const road = [[6, 80], [8, 40], [9, 8], [10, -28], [16, -60], [14, -110], [12, -160], [6, -200], [0, -262]];
  path(road, 9, '#0f0', 0.35);
  path(road, 5, '#0f0', 0.4);
  g.globalAlpha = 0.5;
  g.fillStyle = '#0f0';
  g.fillRect(-28, -258, 56, 74);
  g.fillRect(-10, -371, 30, 36);
  const car = (p) => {
    for (const e of [-0.85, 0.85]) path(p.map(([x, z]) => [x + e, z]), 0.36, '#f00', 0.8);
  };
  for (let i = 0; i < 9; i++) car(road.map(([x, z]) => [x + (R() - 0.5) * 6, z + (R() - 0.5) * 4]));
  for (let i = 0; i < 12; i++) car([[(R() - 0.5) * 50, -186], [(R() - 0.5) * 30, -220 - R() * 10], [(R() - 0.5) * 20, -262]]);
  car([[-30, 60], [-18, 20], [-20, -30]]);
  car([[40, -30], [18, -48], [16, -90]]);
  car([[12, -340], [8, -356], [6, -371]]);
  // people: two rows of prints
  const feet = (a, b) => {
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.7,
      dx = (b[0] - a[0]) / n,
      dz = (b[1] - a[1]) / n,
      l = Math.hypot(dx, dz);
    g.fillStyle = '#f00';
    g.globalAlpha = 0.9;
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 0.16 : -0.16;
      g.beginPath();
      g.ellipse(a[0] + dx * i - (dz / l) * s, a[1] + dz * i + (dx / l) * s, 0.13, 0.24, 0, 0, 7);
      g.fill();
    }
  };
  for (const [x, z] of TOWERS) feet([x, z], [6, 6]), feet([x + 2, z], [-14, -90]);
  for (let i = 0; i < 40; i++) {
    const a = [(R() - 0.5) * 60, 40 - R() * 210];
    feet(a, [a[0] + (R() - 0.5) * 30, a[1] - R() * 26]);
  }
  for (let i = 0; i < 26; i++) feet([(R() - 0.5) * 50, -190 - R() * 60], [(R() - 0.5) * 50, -200 - R() * 60]);
  feet([-6, 60], [-5, 40]);
  feet([-5, 40], [3, 8]);
  feet([5, -345], [6, -371]);
  const t = new T.CanvasTexture(c);
  // blue: the light under the street lamps, painted once instead of twenty more lights
  t.light = (l) => {
    const q = g.createRadialGradient(l.x, l.z, 0, l.x, l.z, l.r);
    q.addColorStop(0, '#00f');
    q.addColorStop(0.35, 'rgba(0,0,255,.55)');
    q.addColorStop(1, 'rgba(0,0,255,0)');
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = q;
    g.fillRect(l.x - l.r, l.z - l.r, 2 * l.r, 2 * l.r);
    g.globalCompositeOperation = 'source-over';
  };
  t.flipY = false;
  t.anisotropy = 4;
  return t;
}
// ---- the one material ----
// Vertex colours like everywhere else, but what faces up is under snow, what stands in it is white at the foot, and the lamps light it
// themselves: ten pools of light and two beams in one shader, instead of twelve lights that every other thing would have to pay for.
export const LU = {
  uLp: { value: Array.from({ length: 10 }, () => new T.Vector4(0, -99, 0, 1)) },
  uLc: { value: Array.from({ length: 10 }, () => new T.Vector3()) },
  uBp: { value: [new T.Vector4(0, -99, 0, 0), new T.Vector4(0, -99, 0, 0)] }, // where the beams start, and how strong they are
  uBd: { value: [new T.Vector3(0, -1, 0), new T.Vector3(0, -1, 0)] },
  uPw: { value: 1 }, // the light behind the windows
  uDk: { value: 0 }, // and how far out from the generator it is dark
  uFi: { value: new T.Vector2(-999, 0) }, // the works burns behind this z, and how much
  uSn: { value: new T.Vector4(0, 0, 0, 0) }, // how far the drift has blown in x and z, the time, and how hard it blows
};
const ROOFS = [HANGAR, SHOP, ...SHEDS].map((h) => `(abs(vW.x-(${h.x.toFixed(1)}))<${(h.w / 2 - 0.05).toFixed(2)}&&vW.z<${(h.z0 - 0.1).toFixed(2)}&&vW.z>${h.z1.toFixed(2)}&&vW.y<${(h.h + 0.2).toFixed(1)})`).join('||');
export const LIGHTGL = `uniform vec4 uLp[10]; uniform vec3 uLc[10]; uniform vec4 uBp[2]; uniform vec3 uBd[2];
vec3 pools(vec3 p,vec3 n){ vec3 s=vec3(0.); for(int i=0;i<10;i++){ vec3 d=uLp[i].xyz-p; float r=length(d), k=max(0.,1.-r/uLp[i].w); s+=uLc[i]*k*k*(.25+.75*max(0.,dot(n,d)/max(r,.01)))/(1.+r*r*.012); }
 for(int i=0;i<2;i++){ vec3 d=p-uBp[i].xyz; float r=length(d), c=dot(d,uBd[i])/max(r,.01); s+=vec3(1.,.93,.78)*uBp[i].w*smoothstep(.9925,.9965,c)*(.35+.65*max(0.,-dot(n,d)/max(r,.01)))/(1.+r*.012); } return s; }`;
const POWERED = `uPw*step(uDk,distance(vW.xz,vec2(${GEN[0].toFixed(1)},${GEN[2].toFixed(1)})))`; // 1 where there is still power
function material(map, land, fine) {
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, LU, { uN: { value: sharedNoise() }, uTr: { value: map } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;' + (fine ? ' attribute vec3 s; varying vec3 vS;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (fine ? ' vS=s;' : '') + ' vW=(modelMatrix*vec4(position,1.)).xyz; vWN=mat3(modelMatrix)*normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform sampler2D uN,uTr; uniform vec4 uSn; uniform float uPw,uDk; uniform vec2 uFi; ${LIGHTGL}${fine ? surface.head : ''}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec3 wn=normalize(vWN); bool in_=${ROOFS}; vec2 pq=abs(wn.y)>.7?vW.xz:abs(wn.x)>abs(wn.z)?vW.zy:vW.xy; float g1=texture2D(uN,pq*.11).r, g2=texture2D(uN,pq*.9).g, D=length(cameraPosition-vW), white=0.;
 diffuseColor.rgb*=.6+.5*g1+.4*g2;
 ${
   land
     ? `vec2 tuv=(vW.xz-vec2(${MAP.x}.,${MAP.z}.))/vec2(${MAP.w}.,${MAP.h}.); vec3 tr=all(lessThan(abs(tuv-.5),vec2(.499)))?texture2D(uTr,tuv).rgb:vec3(0.); float town=tr.b*tr.b*2.6;
 float a=texture2D(uN,vW.xz*vec2(.045,.014)).r, b=texture2D(uN,vW.xz*vec2(.34,.09)+a*.3).g; white=1.;
 vec3 snow=vec3(.76,.83,.93)*(.8+.22*a+.14*b); float bare=smoothstep(.3,.75,tr.g+(g1-.5)*.7)*.75;
 snow=mix(snow,vec3(.16,.18,.21)*(.6+.8*g2),bare); snow*=1.-.5*tr.r*(1.-bare*.6); if(in_) snow=vec3(.17,.18,.19)*(.7+.5*g1+.3*g2);
 float e=texture2D(uN,vW.xz*vec2(.34,.09)+a*.3+vec2(.02,.006)).g; wn=normalize(wn+vec3((b-e)*2.2,0.,(b-e)*1.4)*(in_?.1:1.));
 // it runs along the ground in long tongues
 if(!in_){ float r1=texture2D(uN,(vW.xz-uSn.xy)*vec2(.05,.017)).r, r2=texture2D(uN,(vW.xz-uSn.xy*1.5)*vec2(.13,.03)).g; snow=mix(snow,vec3(.86,.92,1.),smoothstep(.5,.75,r1*.6+r2*.45)*.7*uSn.w); }
 float gl=texture2D(uN,vW.xz*3.7+cameraPosition.xz*.013).g; snow+=in_?0.:smoothstep(.8,.9,gl)*(1.-smoothstep(4.,22.,D))*.8*(1.-bare);
 diffuseColor.rgb=snow;`
     : `${fine ? surface.main : ''}if(!in_){ white=max(smoothstep(.5,.8,wn.y+(g1-.5)*.5),(1.-smoothstep(.0,.75,vW.y-g1*.9))*.75*step(-.5,wn.y)); white=max(white,smoothstep(.62,.7,g1*.6+g2*.4)*.35*step(.0,wn.y)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.83,.93)*(.82+.25*g2),white); }`
 }
 totalEmissiveRadiance+=diffuseColor.rgb*pools(vW,wn);${fine ? surface.light : ''}${land ? `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.58,.24)*town*${POWERED};` : `if(vColor.r>.97&&vColor.g>.5&&vColor.b>.12&&vColor.b<.5){ totalEmissiveRadiance+=vColor.rgb*${POWERED}*.95; diffuseColor.rgb=vColor.rgb*.12; }
 else if(vColor.r>.97&&vColor.g<.2){ float f=uFi.y*smoothstep(0.,3.,uFi.x-vW.z)*(.7+.3*sin(uSn.z*9.+floor(vW.z/4.4)*2.1)*sin(uSn.z*5.3+vW.z)); totalEmissiveRadiance+=mix(vec3(2.6,.62,.09),vec3(4.,2.1,.7),(1.-smoothstep(3.2,5.,vW.y+g1)))*f; diffuseColor.rgb=vec3(.02,.025,.032); }
 if(uFi.y>0.&&vW.z<uFi.x&&vW.z>${(SHOP.z1 - 1).toFixed(1)}&&abs(vW.x)<13.2&&vW.y>7.4){ float q=g1*.65+g2*.35; diffuseColor.rgb*=mix(1.,.1,smoothstep(.36,.5,q)*uFi.y); totalEmissiveRadiance+=vec3(2.8,.7,.1)*smoothstep(.56,.7,q)*uFi.y*step(.5,wn.y); }`}`,
      );
    // totalEmissiveRadiance is made before the colour is known in some versions, after in others: here it always exists first
    if (!/totalEmissiveRadiance = emissive;[\s\S]*#include <map_fragment>/.test(s.fragmentShader)) console.error('snow: the order in the shader has changed');
  };
  m.customProgramCacheKey = () => 'snow' + (land ? 'land' : fine ? 'fine' : 'made');
  return m;
}
function land() {
  const xs = [],
    zs = [],
    p = [],
    c = [],
    ix = [];
  for (let x = -620; x < -90; x += 53) xs.push(x);
  for (let x = -90; x < 90; x += Math.abs(x) < 34 ? 2.4 : 7) xs.push(x);
  for (let x = 90; x <= 640; x += 55) xs.push(x);
  for (let z = 900; z > 640; z -= 40) zs.push(z);
  for (let z = 640; z > 60; z -= 3) zs.push(z);
  for (let z = 60; z >= -900; z -= 32) zs.push(z);
  for (const z of zs) for (const x of xs) p.push(x, ground(x, z), z), c.push(1, 1, 1);
  const n = xs.length;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) ix.push(j * n + i, j * n + i + 1, j * n + n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
// ---- cones of light in the drift ----
function cones() {
  const p = [],
    d = [],
    a = [];
  K.lamps.forEach((l) => {
    if (!l.cone) return;
    const H = Math.min(l.y - 0.1, 9.5),
      r = H * 0.62,
      n = 14;
    l.from = p.length / 3;
    for (let i = 0; i < n; i++) {
      const A = (i / n) * 6.2832,
        B = ((i + 1) / n) * 6.2832,
        v = (t, e) => {
          p.push(l.x + Math.cos(t) * (e ? r : 0.12), l.y - (e ? H : 0), l.z + Math.sin(t) * (e ? r : 0.12));
          d.push(Math.cos(t), e, Math.sin(t));
          a.push(l.col[0] * l.cone, l.col[1] * l.cone, l.col[2] * l.cone);
        };
      v(A, 0), v(A, 1), v(B, 1), v(A, 0), v(B, 1), v(B, 0);
    }
    l.to = p.length / 3;
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('d', new T.Float32BufferAttribute(d, 3));
  g.setAttribute('a', new T.Float32BufferAttribute(a, 3));
  return g;
}
export const CONE = {
  vs: 'attribute vec3 d,a; varying vec3 n,e,w,c; varying float k; void main(){ k=d.y; c=a; vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; n=normalize(vec3(d.x,.5,d.z)); e=cameraPosition-w; gl_Position=projectionMatrix*viewMatrix*q; }',
  fs: 'uniform sampler2D uN; uniform vec4 uSn; uniform float g,D; varying vec3 n,e,w,c; varying float k; void main(){ float r=length(e), f=abs(dot(normalize(n),e/r)), m=texture2D(uN,vec2(w.x+w.z-uSn.x*1.3,w.y*1.6+uSn.z*2.)*.09).r; gl_FragColor=vec4(c*g*pow(max(0.,1.-k),1.35)*f*f*(.35+1.1*m)*smoothstep(.4,3.,r)*exp(-r*D*.55),1.); }',
};
// ---- signs ----
// Painted in the letters of the country it stands in. Nothing the player has to read
const SIGNS = [
  ['СТОЙ', '#a5231c', '#f4f1ea', [[4.9, 2.4, 41, 0.02, 1.6], [-13, 2, 41, 0.02, 1.4]]],
  ['ЗАПРЕТНАЯ ЗОНА', '#e8e4d8', '#a5231c', [[-19, 2.2, 41, 0.02, 2.8], [14, 2.2, 41, 0, 2.8]]],
  ['КПП 2', '#23466b', '#f4f1ea', [[5.6, 3.35, 8.6, -0.22, 1.5]]],
  ['ОСТОРОЖНО ТРУБЫ', '#d8a21c', '#15181b', [[-4.6, 2.5, -61.2, 0.3, 2.2]]],
  ['КОРПУС 4', '#e8e4d8', '#2a3036', [[-17, 3.4, -93.4, 0, 2.6], [-5, 3.4, -93.4, 0, 2.6]]],
  ['ДИЗЕЛЬНАЯ', '#d8a21c', '#15181b', [[GEN[0], 3.7, GEN[2] - 3.1, 0, 3.4], [SPARE[0], 3.7, SPARE[2] - 3.1, 0, 3.4]]],
  ['АНГАР 3', '#e8e4d8', '#2a3036', [[0, 11, -261.6, 0, 11]]],
  ['НЕ КУРИТЬ', '#a5231c', '#f4f1ea', [[-13, 4.4, -341.6, 0, 4], [12, 4.4, -341.6, 0, 4], [-6, 2.6, -371.8, 0, 2], [8.6, 4.6, -489.7, 0, 3]]],
  ['ЦЕХ 7', '#e8e4d8', '#2a3036', [[-3, 5.6, -371.8, 0, 5]]],
  ['СКЛАД АКБ', '#d8a21c', '#15181b', [[STORE[0], 6.1, -489.4, 0, 4.4], [STORE2[0], 6.1, -489.4, 0, 4.4]]],
  ['ОГНЕОПАСНО', '#d8a21c', '#a5231c', [[-1, 4.4, -341.6, 0, 5], [STORE[0] - 3.2, 3.55, STORE[2] + 1.34, 0, 1.9], [STORE[0] + 3.2, 3.55, STORE[2] + 1.34, 0, 1.9]]],
  ['ВЫСОКОЕ НАПРЯЖЕНИЕ', '#e8e4d8', '#a5231c', [[STORE[0], 4.95, -489.3, 0, 2.2], [STORE[0], 2.75, STORE[2] - 1.3, 0, 2.6], [STORE2[0], 2.75, STORE2[2] - 1.3, 0, 2.6]]],
];
function signs(g) {
  const c = document.createElement('canvas'),
    n = SIGNS.length,
    x = ((c.width = 1024), (c.height = 128 * n), c.getContext('2d')),
    p = [],
    uv = [];
  SIGNS.forEach(([t, bg, fg, at], i) => {
    x.fillStyle = bg;
    x.fillRect(0, i * 128, 1024, 128);
    x.fillStyle = fg;
    x.font = '700 92px "Arial Narrow", Arial, "DejaVu Sans", sans-serif';
    x.textAlign = 'center';
    x.fillText(t, 512, i * 128 + 96, 960);
    x.globalAlpha = 0.35; // weather
    x.fillStyle = '#dfe8f2';
    for (let k = 0; k < 26; k++) x.fillRect((k * 397) % 1024, i * 128 + ((k * 53) % 128), 40 + ((k * 31) % 90), 2 + (k % 4));
    x.globalAlpha = 1;
    for (const [X, Y, Z, yaw, w] of at) {
      const h = w / Math.max(2.6, t.length * 0.62),
        q = (a, b) => [X + a * w * 0.5 * Math.cos(yaw) + 0.08 * Math.sin(yaw), Y + b * h * 0.5, Z - a * w * 0.5 * Math.sin(yaw) + 0.08 * Math.cos(yaw)],
        v = (a, b) => {
          p.push(...q(a, b));
          uv.push((a + 1) / 2, 1 - (i + (1 - b) / 2) / n);
        };
      v(-1, -1), v(1, -1), v(1, 1), v(-1, -1), v(1, 1), v(-1, 1);
    }
  });
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return new T.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.08 });
}
// ---- the drones on the shelves ----
// One shape many times, and a number in chalk on the battery of each: three digits out of one small picture
function drones() {
  const g = new Geo().at(0, 0, 0);
  g.box(0, 0.05, 0, 0.13, 0.05, 0.34, '#14171a').box(0, 0.11, 0.02, 0.11, 0.08, 0.21, '#8a5a16').box(0, 0.09, -0.17, 0.09, 0.09, 0.06, '#0a0c0e');
  for (const e of [-1, 1]) g.at(0, 0, 0, e * 0.785).box(0, 0.05, 0, 0.7, 0.025, 0.055, '#121518');
  g.at(0, 0, 0);
  // a motor, and a propeller that is one flat blade with orange tips: there are seven hundred of these, so every triangle counts
  for (const x of [-0.24, 0.24])
    for (const z of [-0.24, 0.24]) {
      g.at(x, 0, z, x * 5 + z * 9).box(0, 0.085, 0, 0.055, 0.06, 0.055, '#9aa1a7');
      for (const [u, v, c] of [[-0.145, -0.1, '#c8661a'], [-0.1, 0.1, '#0d0f11'], [0.1, 0.145, '#c8661a']]) g.quad([u, 0.12, 0.02], [v, 0.12, 0.02], [v, 0.12, -0.02], [u, 0.12, -0.02], c);
    }
  const m = new T.Group(),
    geo = g.build(),
    mat = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x20262c }),
    M = new T.Matrix4(),
    c = document.createElement('canvas'),
    x = ((c.width = 640), (c.height = 64), c.getContext('2d')),
    q = new T.InstancedBufferGeometry(),
    N = K.plates.length,
    a = new Float32Array(N * 3),
    b = new Float32Array(N * 3),
    L = new T.Matrix4();
  // a piece for every 12 m of the hall
  const rows = new Map();
  for (const q of K.shelf) {
    const k = Math.floor(q[2] / 12);
    rows.has(k) ? rows.get(k).push(q) : rows.set(k, [q]);
  }
  for (const [k, l] of rows) {
    const o = new T.InstancedMesh(geo, mat, l.length);
    l.forEach(([X, Y, Z, yaw, lean], i) => o.setMatrixAt(i, M.makeRotationY(yaw).multiply(L.makeRotationX(lean ? 1.16 : 0)).setPosition(X, Y, Z)));
    o.computeBoundingSphere();
    m.add(o);
    K.near.push([o, (c) => c.z < (k * 12 + 12 > BEHIND ? -325 : SHOP.z0) && Math.abs(c.z - (k + 0.5) * 12) < 62]);
  }
  K.plates.forEach(([X, Y, Z, w, h, v], i) => (a.set([X, Y, Z], i * 3), b.set([w, h, v], i * 3)));
  geo.keep = true;
  x.fillStyle = '#fff';
  x.font = '700 62px "Arial Narrow", Arial, "DejaVu Sans", sans-serif';
  x.textAlign = 'center';
  for (let i = 0; i < 10; i++) x.fillText(i, i * 64 + 32, 54);
  q.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  q.setIndex([0, 1, 2, 0, 2, 3]);
  q.setAttribute('a', new T.InstancedBufferAttribute(a, 3));
  q.setAttribute('b', new T.InstancedBufferAttribute(b, 3));
  q.instanceCount = N;
  q.keep = true;
  const t = new T.CanvasTexture(c);
  t.generateMipmaps = false; // or a line shows where one digit meets the next
  t.minFilter = T.LinearFilter;
  const k = new T.Mesh(
      q,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { t: { value: t }, l: { value: 1 } },
vertexShader: 'attribute vec3 a,b; varying vec2 u; varying float n,f; void main(){ u=vec2(position.x*.5+.5,position.y); n=b.z; vec4 q=viewMatrix*vec4(a+vec3(position.x*b.x,position.y*b.y,0.),1.); float d=18.+b.y*60.; f=1.-smoothstep(d,d*1.5,-q.z); gl_Position=f>0.?projectionMatrix*q:vec4(2.,2.,2.,1.); }',
        fragmentShader: 'uniform sampler2D t; uniform float l; varying vec2 u; varying float n,f; void main(){ float i=floor(u.x*3.), d=mod(floor(n/pow(10.,2.-i)+.001),10.); float k=texture2D(t,vec2((d+fract(u.x*3.)*.8+.1)/10.,u.y)).a; gl_FragColor=vec4(vec3(.86,.89,.9)*l,k*f); }',
      }),
    );
  k.frustumCulled = false;
  k.renderOrder = 3;
  // the lamp on the back of each. They wake row by row: uW.x is how far in the light has come, y the time, z how strong
  const e = new T.BufferGeometry(),
    ep = [],
    er = [],
    ec = [];
  K.shelf.forEach(([X, Y, Z], i) => (ep.push(X, Y + (K.shelf[i][4] ? -0.02 : 0.17), Z + 0.19), er.push((i * 0.618) % 1), ec.push(0)));
  K.leds.forEach(([X, Y, Z, c], i) => (ep.push(X, Y, Z), er.push((i * 0.381) % 1), ec.push(c)));
  e.setAttribute('position', new T.Float32BufferAttribute(ep, 3));
  e.setAttribute('r', new T.Float32BufferAttribute(er, 1));
  e.setAttribute('c', new T.Float32BufferAttribute(ec, 1));
  e.keep = true;
  K.wake = { value: new T.Vector3(1e4, 0, 1) };
  const l = new T.Points(
    e,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { uW: K.wake, H: { value: 540 } },
      // each blinks in its own time. c: 0 a drone, red. 1 and 2 a battery that charges, green or amber, and smaller
      vertexShader: 'attribute float r,c; uniform vec3 uW; uniform float H; varying float k; varying vec3 col; void main(){ vec4 q=viewMatrix*vec4(position,1.); float d=position.z-uW.x-r*5.; col=c<.5?vec3(1.,.05,.02):c<1.5?vec3(.1,1.,.25):vec3(1.,.42,.04); k=step(0.,d)*(d<2.?.35+.65*step(.5,fract(d*2.5)):1.)*(.3+.7*step(c<.5?.42:.25,fract(uW.y*(.55+.6*r)+r*17.)))*uW.z; gl_Position=k>0.?projectionMatrix*q:vec4(2.,2.,2.,1.); gl_PointSize=clamp(H*(c<.5?.15:.085)/max(.3,-q.z),2.5,46.); k*=clamp(9./-q.z,.35,1.); }',
      fragmentShader: 'varying float k; varying vec3 col; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4((col*1.1*exp(-r*r*9.)+(col*4.+.5)*(1.-smoothstep(.07,.2,r)))*k*step(r,1.),1.); }',
    }),
  );
  l.frustumCulled = false;
  l.renderOrder = 6;
  const belt = new T.InstancedMesh(geo, mat, 22);
  belt.frustumCulled = false;
  return { m, k, l, belt };
}
// a floor indoors, a finger above the ground of the map. at: its corner and size, the rest is painted on it, see shade()
function floor(at, under, paint, wet) {
  const [x, z, w, d] = at,
    g = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x + w / 2, 0.02, z + d / 2),
    m = new T.ShaderMaterial({
      fog: true,
      uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), ...LU, uN: { value: sharedNoise() }, uFl: { value: shade(at, under, paint, wet) } },
      vertexShader: 'varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vW=position; vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: flooring(at),
    });
  return [g, m];
}
const BEHIND = -400; // what stands further in than this is behind the first shelves and the first fire door, for one who is still outside
function build(W) {
  K = { solids: new W.solids.constructor(), none: new W.solids.constructor(), lamps: [], g: new T.Group() };
  K.map = tracks();
  K.made = material(K.map, false);
  const add = (geo, mat, o = {}) => {
    const m = new T.Mesh(geo.isBufferGeometry ? geo : geo.build(), mat);
    m.geometry.keep = true;
    m.receiveShadow = false;
    m.castShadow = !!o.shadow;
    K.g.add(m);
    return m;
  };
  // the ground comes last of what is solid: most of it lies behind something
  const L = add(land(), material(K.map, true));
  L.frustumCulled = false;
  L.renderOrder = 3;
  // What is behind walls or deep in the fog is not drawn: [a mesh, when it can be seen from m]. D: how thick the fog is. See lamps() in snow.js
  K.near = [];
  const fog = (z0, z1) => (m, D) => {
      const d = Math.max(m.z - z0, z1 - m.z, 0);
      return d < 190 || d * D < 2.7;
    },
    works_ = (m) => Math.abs(m.x) < SHOP.w / 2 && m.z < SHOP.z0 - 1 && m.z > SHOP.z1 && m.y < SHOP.h, // the camera is in there
    see = (o, f) => (K.near.push([o, f]), o);
  see(add(storm().g, K.made), fog(620, 100));
  see(add(fence().g, K.made), fog(80, -165));
  K.fine = material(K.map, false, true);
  const A = apron();
  see(add(A.g, K.made), (m) => !works_(m));
  see(add(A.out, K.fine), (m) => !works_(m));
  K.in = PARTS.map((l) => new T.ShaderMaterial({ fog: true, vertexColors: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), ...LU, uN: { value: sharedNoise() } }, vertexShader: indoor.vs, fragmentShader: indoor.fs(l) }));
  K.ray = rayMat(sharedNoise());
  // the walls in one piece, all that stands there in pieces of so many metres along the way, each drawn within `far`
  const within = (site, B, step, far, open) => {
    for (const [f, len] of [[site.big, 1e4], [site.small, step]])
      for (const [k, z0, z1] of f.along(len))
        PARTS.forEach((l, i) => {
          const g = f.build(l, len, k);
          if (!g.attributes.position.count) return;
          const o = add({ build: () => g }, K.in[i]);
          // from within it hides the plain walls behind it, so it comes before them. From outside it is they that hide it
          see(o, (m) => ((o.renderOrder = Math.abs(m.x - B.x) < B.w / 2 && m.z < B.z0 && m.z > B.z1 ? -1 : 1), open(m)) && Math.max(m.z - z1, z0 - m.z) < (len === step ? far : 1e4) && (z1 > BEHIND || m.z < SHOP.z0));
        });
  };
  const hangar_ = (m) => m.z > SHOP.z0,
    shop_ = (m) => m.z < -325;
  within(A, HANGAR, 20, 130, hangar_);
  const B = works(),
    at = [SHOP.x - SHOP.w / 2 + 0.15, SHOP.z1 + 0.15, SHOP.w - 0.3, SHOP.z0 - SHOP.z1 - 0.3],
    way = [[-9.6, -431, 0.05, 57, 0, 0.8, 0], [9.6, -431, 0.05, 57, 0, 0.8, 0]];
  within(B, SHOP, 15, 62, shop_);
  const F = [add(...floor(A.inHangar, A.under, [[0, -262 - 40, 0.09, 36, 0, 0.9, 0], [-9, -300, 0.09, 30, 0, 0.7, 0], [9, -300, 0.09, 30, 0, 0.7, 0]], [[0, -268, 9, 6, 0, 0.9, 3], [1, -290, 5, 16, 0, 0.5, 4], [0, -332, 20, 2.4, 0, 0.55, 2]])), add(...floor(at, B.under, way, [[0, -378, 5, 5, 0, 0.9, 3], [-2, -406, 4, 8, 0, 0.5, 3], [3, -432, 4, 9, 0, 0.5, 3], [0, -470, 7, 9, 0, 0.6, 4]]))];
  F.forEach((o, i) => ((o.renderOrder = 2), see(o, i ? shop_ : hangar_)));
  see((K.shop = add(B.walls, K.made)), shop_);
  see(add(B.shell, K.made), (m) => !works_(m));
  const sg = new T.BufferGeometry(),
    sm = signs(sg);
  add(sg, sm);
  K.sign = sm;
  for (const l of K.lamps) if (l.dim && l.grp === 'base') K.map.light(l);
  K.map.needsUpdate = true;
  const D = drones();
  K.g.add(D.m, D.k, D.l, D.belt);
  K.rows = [D.m, D.k, D.l, D.belt];
  K.belt = D.belt;
  K.cu = { uN: { value: sharedNoise() }, uSn: LU.uSn, g: { value: 1 }, D: { value: 0 } };
  // only the far wall of each cone, and stronger: that is half as many dots
  K.cone = add(cones(), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.FrontSide, blending: T.AdditiveBlending, uniforms: K.cu, vertexShader: CONE.vs, fragmentShader: CONE.fs }));
  K.cone.frustumCulled = false;
  K.cone.renderOrder = 5;
  K.cone.a0 = K.cone.geometry.attributes.a.array.slice();
}
// the line of sight on this ground: the walls are tested exactly, the ground is so even that only its hills count
const CELL = 16;
function sees(W, ax, ay, az, bx, by, bz) {
  const dx = bx - ax,
    dy = by - ay,
    dz = bz - az,
    L = Math.hypot(dx, dz),
    n = Math.min(24, (3 + L / 12) | 0),
    seen = new Set();
  for (let i = 1; i < n; i++) if (ground(ax + (dx * i) / n, az + (dz * i) / n) > ay + (dy * i) / n) return false;
  for (let i = 0, m = Math.ceil(L / 5) + 1; i <= m; i++) {
    const l = W.solids.get(ax + (dx * i) / m, az + (dz * i) / m);
    if (!l || seen.has(l)) continue;
    seen.add(l);
    for (const c of l) if (cuts(c, ax, ay, az, dx, dy, dz)) return false;
  }
  return true;
}
// The ground as a picture, like W.htex. Smoke, steam and breath fade where they meet the ground, and without this they met the summer map's
function heights() {
  const N = 1024,
    H = new Uint16Array(N * N),
    at = (i) => ((i + 0.5) / N - 0.5) * 2400;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (at(j) > 45 && at(j) < 760 && Math.abs(at(i)) < 400 || Math.abs(at(i) + 4) > 68) H[j * N + i] = Math.abs(at(i)) < 400 && Math.abs(at(j)) < 760 ? T.DataUtils.toHalfFloat(ground(at(i), at(j))) : 0;
  const t = new T.DataTexture(H, N, N, T.RedFormat, T.HalfFloatType);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  t.keep = true;
  return t;
}
// Puts the winter up and hides everything else. Gives back what the mission works with
export function winter(S) {
  const G = S.G,
    W = G.world,
    st = S.stage;
  if (!K) build(W);
  const hide = [],
    was = { solids: W.solids, trunks: W.trunks, feat: W.feat, htex: W.htex };
  // on another layer. Hiding would not last: the plants and warm.js decide for themselves what is seen
  for (const o of summer(G)) o.traverse((q) => (hide.push([q, q.layers.mask]), q.layers.set(9)));
  Object.assign(W, { solids: K.solids, trunks: K.none, feat: K.none, htex: K.htex ||= heights() });
  W.height = W.base = ground;
  W.sees = (...a) => sees(W, ...a);
  W.shades = () => W.shadeKey; // the long shadows of the summer map are left as they are
  W.block = () => ({ m: -20, w: 0 });
  st.g.add(K.g);
  st.undo.push(() => {
    const s = new Set(st.cols);
    if (s.size) for (const a of K.solids.m.values()) for (let i = a.length - 1; i >= 0; i--) if (s.has(a[i])) a.splice(i, 1);
    for (const [q, m] of hide) q.layers.mask = m;
    Object.assign(W, was);
    for (const k of ['height', 'base', 'sees', 'block', 'shades']) delete W[k];
    st.g.remove(K.g);
  });
  for (const l of K.lamps) (l.on = 1), (l.k = 1);
  return K;
}
// All that belongs to the other land: what the world put into the scene before its sky, and every plant
let list = null;
function summer(G) {
  if (list) return list;
  const W = G.world,
    L = G.scene.children,
    sky = L.findIndex((o) => o.material && o.material.uniforms && o.material.uniforms.mist === W.skyU.mist),
    plant = new Set([W.veg.farMesh, ...W.veg.near.flat(2)]);
  return (list = L.filter((o, i) => !o.isLight && !o.isCamera && !(o.isObject3D && o.type === 'Object3D') && (i < sky || plant.has(o) || /^plant/.test(o.material && o.material.customProgramCacheKey ? String(o.material.customProgramCacheKey()) : ''))));
}
export { clamp, K };
