// The shelled farm west of the trench, where the duel is flown: five things to fly through, in a ring round the yard. A fallen pylon, two tanks
// that met, the farmhouse, the barn, and two burning trucks. Every one of them is hollow for real: what you see is what you hit.
import { pieces } from './crash.js';
import { clamp, Geo } from '../util.js';
import { hulk } from './sets.js';
export const C = [-150, 335]; // the middle of the yard
// where, which way it is flown, how wide, how high, how long
const SPEC = {
  pylon: [36, 20, Math.PI, 3.3, 3.1, 16],
  tanks: [23, -21, Math.PI + 0.95, 3.7, 3.4, 3.4],
  house: [-14, -34, -Math.PI / 2, 2.9, 2.7, 9],
  barn: [-43, -4, 0, 3.6, 3.2, 14],
  trucks: [-14, 32, Math.PI / 2, 3.5, 3.1, 7],
};

// Build in the thing's own directions: x across, z along the way through. solid: also something to hit
class Kit {
  constructor(st, x, z, yaw) {
    this.st = st;
    this.g = new Geo();
    Object.assign(this, { x, z, yaw, y: st.W.base(x, z), c: Math.cos(yaw), s: Math.sin(yaw) });
  }
  at(x, z) {
    return [this.x + this.c * x + this.s * z, this.z - this.s * x + this.c * z];
  }
  box(x, y, z, w, h, d, col, o = {}) {
    const [X, Z] = this.at(x, z),
      a = this.yaw + (o.yaw || 0);
    this.g.at(X, this.y + y, Z, a, o.rx || 0, o.rz || 0).box(0, 0, 0, w, h, d, col, o.k1 ?? 0.95, o.k2 ?? 0.75);
    if (o.solid !== 0) this.st.solid(X, this.y + y - h / 2, Z, w, h, d, a);
  }
  // a wall across the way, with a hole in it
  wall(z, w, h, hole, hy, d, col) {
    const s = (w - hole) / 2;
    for (const e of [-1, 1]) this.box(e * (hole / 2 + s / 2), h / 2, z, s, h, d, col);
    this.box(0, hy + (h - hy) / 2, z, hole, h - hy, d, col);
    // the edge of the hole is broken, and lighter
    for (let i = 0; i < 9; i++) {
      const y = (i + 0.5) * (hy / 9);
      for (const e of [-1, 1]) this.box(e * (hole / 2 + 0.06 + 0.1 * Math.abs(Math.sin(i * 7.3 + e + z))), y, z, 0.24, hy / 9 + 0.02, d + 0.05, i % 2 ? '#a89a86' : '#8b7c69', { solid: 0 });
    }
  }
  done() {
    this.st.mesh(this.g);
  }
}

const steel = ['#4b4e4c', '#565a57', '#5c4a3b'];
function pylon(k) {
  const L = 16,
    n = 5,
    w = (i) => 5.2 - (i / n) * 1.5; // from the foot towards where it broke
  for (let i = 0; i <= n; i++) {
    const z = -L / 2 + (i * L) / n,
      a = w(i) / 2,
      col = steel[i % 3];
    for (const e of [-1, 1]) k.box(e * a, a - 0.1, z, 0.13, a * 2, 0.13, col);
    k.box(0, a * 2 - 0.15, z, a * 2, 0.13, 0.13, col);
    k.box(0, 0.02, z, a * 2, 0.1, 0.13, col, { solid: 0 });
    if (i === n) break;
    const b = w(i + 1) / 2,
      m = (a + b) / 2,
      Z = z + L / n / 2,
      l = L / n + 0.2,
      t = Math.atan2(a - b, L / n);
    for (const e of [-1, 1]) {
      k.box(e * m, 0.12, Z, 0.17, 0.17, l, steel[0], { yaw: -e * t });
      k.box(e * m, m * 2 - 0.15, Z, 0.17, 0.17, l, steel[0], { yaw: -e * t });
      // the cross braces: seen, and too thin to stop anything but what flies at them, so the row down the middle does that
      const r = Math.atan2(m * 2, L / n),
        d = Math.hypot(m * 2, L / n);
      for (const s of [-1, 1]) k.box(e * m, m - 0.05, Z, 0.07, 0.07, d, steel[1], { rx: s * r, solid: 0 });
      k.box(e * m, m, Z, 0.09, 0.09, l, steel[2], { yaw: -e * t });
    }
    for (const s of [-1, 1]) k.box(0, m * 2 - 0.15, Z, 0.07, 0.07, Math.hypot(m * 2, L / n), steel[1], { yaw: s * Math.atan2(m * 2, L / n), solid: 0 });
  }
  // what held the wires, and the wires themselves in the grass
  for (const e of [-1, 1]) {
    k.box(e * 4.4, 0.35, 11, 5.4, 0.18, 0.18, steel[0], { yaw: e * 0.25, rz: e * 0.05, solid: 0 });
    for (let i = 0; i < 9; i++) k.box(e * (3 + i * 0.7), 0.06, 14 + i * 2.6, 0.05, 0.05, 2.8, '#22211f', { yaw: e * 0.26, solid: 0 });
  }
}
function house(k) {
  const w = 8,
    l = 9,
    h = 3.5,
    c = '#a3937c';
  k.wall(-l / 2, w, h, 2.9, 2.7, 0.34, c);
  k.wall(l / 2, w, h, 2.9, 2.7, 0.34, c);
  for (const e of [-1, 1]) {
    k.box(e * (w / 2), h / 2, 0, 0.34, h, l, c);
    // what is left of the gable
    for (let i = 0; i < 7; i++) k.box(-3.4 + i * 1.13, h + (1.7 - Math.abs(i - 3) * 0.55) / 2, e * (l / 2), 1.14, Math.max(0.2, 1.7 - Math.abs(i - 3) * 0.55 - (e > 0 ? 0.5 : 0)), 0.32, i % 2 ? c : '#94846e');
  }
  k.box(0, 0.1, 0, w - 0.3, 0.14, l - 0.3, '#5a4a38', { solid: 0 });
  // the roof is beams now
  for (let i = 0; i < 9; i++) for (const e of [-1, 1]) if ((i * 7 + (e > 0 ? 2 : 0)) % 5) k.box(e * 2, h + 0.85, -4 + i, 4.4, 0.14, 0.12, i % 2 ? '#2d241b' : '#3a2f24', { rz: -e * 0.4 });
  k.box(0, h + 1.7, -0.4, 0.16, 0.18, 8.2, '#2d241b');
  // inside: a stove on one side, a table on the other, both close to the walls
  k.box(-3, 0.55, 0.5, 1.1, 1.1, 1.2, '#33312e');
  k.box(-3.2, 2.6, 0.5, 0.5, 3, 0.5, '#7d5c4a');
  k.box(3, 0.75, -1, 1, 0.08, 2, '#5b4630');
  for (let i = 0; i < 16; i++) k.box(Math.sin(i * 5.1) * 5.6, 0.12, Math.cos(i * 3.7) * 6.4, 0.5 + (i % 3) * 0.3, 0.25, 0.4 + (i % 4) * 0.2, i % 2 ? '#8b7c69' : '#7d5c4a', { yaw: i, solid: 0 });
}
function barn(k) {
  const w = 9,
    l = 14,
    h = 4.6,
    c = ['#5a4433', '#4d3a2c', '#64503d'];
  k.wall(-l / 2, w, h, 3.9, 3.5, 0.2, c[0]);
  k.wall(l / 2, w, h, 3.6, 3.2, 0.2, c[0]);
  for (const e of [-1, 1]) {
    for (let i = 0; i < 14; i++) if ((i * 5 + (e > 0 ? 3 : 0)) % 7 > 1) k.box(e * (w / 2), h / 2, -6.5 + i, 0.16, h, 0.96, c[i % 3]);
    for (let i = 0; i < 14; i++) if ((i * 3 + (e > 0 ? 1 : 0)) % 6) k.box(e * 2.4, h + 1.05, -6.5 + i, 5.3, 0.1, 0.98, i % 2 ? '#4a4540' : '#57504a', { rz: -e * 0.43 });
    for (const z of [-3.6, 0, 3.6]) k.box(e * 2.35, h / 2, z, 0.24, h, 0.24, '#2f251b');
  }
  k.box(0, 0.1, 0, w - 0.2, 0.14, l - 0.2, '#4a3d2b', { solid: 0 });
  for (const z of [-3.6, 0, 3.6]) k.box(0, h, z, w, 0.24, 0.24, '#2f251b');
  for (const [x, z] of [[-3.5, 4], [3.5, -4.6], [3.4, 2]]) k.box(x, 0.6, z, 1.4, 1.2, 1.7, '#8a7a45');
}
function tanks(k, S) {
  for (const e of [-1, 1]) {
    const [x, z] = k.at(e * 3.75, e * 0.6),
      v = hulk(S.stage, 'tank', x, z, k.yaw + e * 0.12 + (e > 0 ? Math.PI : 0), e > 0 ? 0.6 : 0);
    if (v.tur) v.tur.rotation.y = e > 0 ? 1.2 : 0.4;
  }
  // a bridge plate that one of them carried has come to lie across both
  k.box(0, 3.62, 0, 8.2, 0.22, 2.6, '#4d4a41', { rz: 0.03 });
  for (let i = 0; i < 6; i++) k.box(-3.6 + i * 1.44, 3.46, 0, 0.12, 0.18, 2.6, '#35332d', { solid: 0 });
}
function trucks(k, S) {
  for (const e of [-1, 1]) {
    const [x, z] = k.at(e * 3.2, e * 0.8);
    hulk(S.stage, 'truck', x, z, k.yaw + e * 0.06 + (e > 0 ? Math.PI : 0), 0);
    S.stage.burn(x + e, z, 0.55, undefined, 1e9, 5);
  }
  for (const z of [-2.4, 0, 2.4]) k.box(0, 3.35, z, 5.2, 0.14, 0.14, '#33302a', { rz: 0.04 });
  for (let i = 0; i < 5; i++) k.box(-1.9 + i * 0.95, 3.44, 0.2, 0.92, 0.04, 4.6 - (i % 3) * 0.7, i % 2 ? '#4c4f38' : '#43462f', { solid: 0 });
}
const BUILD = { pylon, house, barn, tanks, trucks };

// Stands there from the first part of the mission. S.farm: the openings and the way round
export function farm(S) {
  const st = S.stage;
  const holes = Object.entries(SPEC).map(([name, [x, z, yaw, w, h, l]]) => {
    const k = new Kit(st, C[0] + x, C[1] + z, yaw);
    BUILD[name](k, S);
    k.done();
    return { name, x: k.x, y: k.y, z: k.z, w, h, l, d: [Math.sin(yaw), Math.cos(yaw)] };
  });
  // round the yard, straight through each of them
  const P = [];
  for (const o of holes) for (const e of [-1, 0, 1]) P.push([o.x + o.d[0] * e * (o.l / 2 + 5.5), o.y + o.h * 0.5, o.z + o.d[1] * e * (o.l / 2 + 5.5), o]);
  S.farm = { holes, way: new Round(P, st) };
  pieces(S);
}

// A closed curve with metres along it. at(s): [x, y, z]. free(s): 0 inside an opening and close to it, 1 out in the yard
export class Round {
  constructor(P, st) {
    this.q = [];
    const n = P.length;
    let s = 0,
      last = null;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 14; j++) {
        const t = j / 14,
          b = P[i],
          c = P[(i + 1) % n],
          L = Math.hypot(c[0] - b[0], c[2] - b[2]) * 1.15,
          // dead straight through each of them, and round in between
          f = (k) => {
            const m = k === 1 ? 0 : b[3].d[k >> 1] * L,
              e = k === 1 ? 0 : c[3].d[k >> 1] * L;
            return b[3] === c[3] ? b[k] + (c[k] - b[k]) * t : (2 * t ** 3 - 3 * t * t + 1) * b[k] + (t ** 3 - 2 * t * t + t) * m + (3 * t * t - 2 * t ** 3) * c[k] + (t ** 3 - t * t) * e;
          },
          p = [f(0), f(1), f(2)],
          inside = b[3] === c[3];
        if (!inside) p[1] = Math.max(p[1], st.h(p[0], p[2]) + 1.5) + 0.5 * Math.sin(Math.PI * t);
        if (last) s += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]);
        this.q.push([...p, s, inside ? 0 : clamp(Math.min(t, 1 - t) * 4, 0, 1)]);
        last = p;
      }
    const a = this.q[0];
    this.len = s + Math.hypot(a[0] - last[0], a[1] - last[1], a[2] - last[2]);
  }
  find(s) {
    s = ((s % this.len) + this.len) % this.len;
    let a = 0,
      b = this.q.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (this.q[m][3] <= s) a = m;
      else b = m;
    }
    if (s >= this.q[b][3]) a = b;
    const p = this.q[a],
      q = this.q[(a + 1) % this.q.length],
      l = (q === this.q[0] ? this.len : q[3]) - p[3];
    return [p, q, clamp((s - p[3]) / (l || 1), 0, 1)];
  }
  at(s) {
    const [p, q, t] = this.find(s);
    return [0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * t);
  }
  free(s) {
    const [p, q, t] = this.find(s);
    return p[4] + (q[4] - p[4]) * t;
  }
  near(p) {
    let b = [1e9, 0];
    for (const q of this.q) {
      const d = Math.hypot(p[0] - q[0], (p[1] - q[1]) * 0.6, p[2] - q[2]);
      if (d < b[0]) b = [d, q[3]];
    }
    return b;
  }
}

// Has he just gone through one of them? One of these for each that flies. step(p): the opening he came out of, and which way
export class Through {
  constructor(holes) {
    this.h = holes.map((o) => ({ o, t: 0, in: 0 }));
  }
  step(p, dt) {
    let r = null;
    for (const e of this.h) {
      const o = e.o,
        dx = p[0] - o.x,
        dz = p[2] - o.z,
        a = dx * o.d[1] - dz * o.d[0],
        l = dx * o.d[0] + dz * o.d[1],
        y = p[1] - o.y;
      e.t -= dt;
      const ok = Math.abs(a) < o.w * 0.62 && y > -0.5 && y < o.h + 0.5;
      if (ok && Math.abs(l) < o.l / 2) {
        if (e.t < 0) e.in = Math.sign(e.last || -1);
        e.t = 0.4;
      } else if (e.t > 0 && Math.abs(l) >= o.l / 2) {
        // out at the other end from where he went in
        if (Math.sign(l) === -e.in) r = { o, d: [o.d[0] * -e.in, 0, o.d[1] * -e.in], p: p.slice() };
        e.t = -1;
      }
      e.last = l;
    }
    return r;
  }
}
