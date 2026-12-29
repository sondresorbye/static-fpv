import * as T from 'three';
import { C } from './brand.js';
import { Geo, matte, rng } from './util.js';
import { roadX } from './world.js';
import { POSTS, LANES, nodeZ } from './frontpos.js';
import { TYPES } from './units.js';
// Things that only "The Front Line" needs: our own vehicles, the machine-gun post, the mortar, flags, the stretcher and
// the sandbags and road block at the positions in no man's land. Game numbers, invented designs.
const wheels = (g, xs, zs, r, w) => {
  for (const x of xs) for (const z of zs) g.cyl(x, r, z, r, w, '#1d1b19', 12, 'x').cyl(x * 1.02, r, z, r * 0.5, w, '#4b4a40', 8, 'x');
};
const BAG = ['#75694c', '#6a5f45', '#7d7156'],
  OURS = C.cloth,
  RED = '#d8321f';
Object.assign(TYPES, {
  // used until threats.js brings its own nest
  mgpost: {
    hp: 12,
    name: 'Machine gun',
    size: [2.7, 1.1, 2.3],
    pts: 120,
    boom: 0.55,
    make(h, t) {
      let k = 0;
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 9; i++) {
          const a = -2.2 + (i + (j % 2) * 0.5) * 0.5;
          if (a > 2.15 || (j === 3 && Math.abs(a) < 0.4)) continue;
          h.at(Math.sin(a) * 1.25, 0.13 + j * 0.23, Math.cos(a) * 1.05, a).box(0, 0, 0, 0.64, 0.24, 0.34, BAG[k++ % 3], 0.86, 0.72);
        }
      h.at(0, 0, 0).box(0.8, 0.16, -0.4, 0.42, 0.3, 0.26, '#4a5136').box(-0.75, 0.16, -0.5, 0.42, 0.3, 0.26, '#4a5136');
      for (const [x, z, a, b] of [[0.22, 0.52, 0.32, -0.3], [-0.22, 0.52, 0.32, 0.3], [0, -0.05, -0.55, 0]]) h.at(x, 0, z, 0, -a, -b).box(0, 0.45, 0, 0.045, 0.95, 0.045, '#2b2c26');
      h.at(0, 0, 0);
      t.box(0, 0, 0, 0.12, 0.16, 0.75, '#2a2b27').cyl(0, 0.02, 0.8, 0.03, 0.95, '#1f201d', 8, 'z').box(-0.17, -0.05, 0.1, 0.2, 0.2, 0.26, '#4a5136');
    },
    ty: 0.98,
    tz: 0.25,
  },
  mortarpit: {
    hp: 12,
    name: 'Mortar',
    size: [3.4, 1.0, 3.4],
    pts: 160,
    boom: 0.95,
    make(h) {
      let k = 0;
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 17; i++) {
          const a = -2.75 + (i + (j % 2) * 0.5) * 0.335;
          h.at(Math.sin(a) * 1.75, 0.13 + j * 0.23, Math.cos(a) * 1.75, a).box(0, 0, 0, 0.62, 0.24, 0.36, BAG[k++ % 3], 0.86, 0.72);
        }
      h.at(0, 0, 0).cyl(0, 0.05, 0, 0.34, 0.1, '#33352b', 12);
      h.at(0, 0.1, 0, 0, 0.42).cyl(0, 0.75, 0, 0.075, 1.5, '#3b3f30', 10);
      h.at(0, 0, 0);
      for (const s of [-1, 1]) h.at(s * 0.16, 0, 0.62, 0, -0.3, s * 0.2).box(0, 0.5, 0, 0.04, 1.0, 0.04, '#2b2c26');
      h.at(0, 0, 0).box(-1.0, 0.18, -0.7, 0.8, 0.34, 0.42, '#5f5b3b').box(-1.0, 0.5, -0.72, 0.8, 0.3, 0.42, '#6e6140').box(1.05, 0.18, -0.5, 0.42, 0.34, 0.8, '#5f5b3b');
    },
  },
  // ours: eight wheels, a small turret, and panels in our colour so the pilots can tell
  ownifv: {
    hp: 58,
    name: 'Our carrier',
    size: [2.9, 2.5, 7.1],
    pts: 0,
    make(h, t) {
      const c = '#4a5a44',
        d = '#3d4b39';
      wheels(h, [-1.2, 1.2], [2.5, 1.15, -0.75, -2.1], 0.58, 0.42);
      h.box(0, 1.02, -0.1, 2.3, 0.75, 6.8, d, 1, 0.95)
        .box(0, 1.68, -0.5, 2.8, 0.75, 5.5, c, 0.82, 0.97)
        .box(0, 1.5, 2.75, 2.75, 0.75, 1.5, c, 0.84, 0.2, 0, -0.55)
        .box(0, 1.1, -3.45, 1.7, 1.1, 0.12, '#33402f');
      for (const s of [-1, 1]) h.box(s * 1.36, 1.7, -0.4, 0.05, 0.3, 2.4, OURS).box(s * 1.42, 1.12, -0.2, 0.1, 0.35, 5.4, '#2f3a2b');
      h.box(0, 2.075, -2.2, 1.7, 0.04, 1.35, OURS);
      t.cyl(0, 0.26, 0, 0.8, 0.52, d, 10, 'y', 0.72).cyl(0, 0.3, 1.5, 0.05, 2.3, '#2a3127', 6, 'z').box(-0.35, 0.62, 0.05, 0.3, 0.24, 0.4, '#1c211b');
    },
    ty: 2.05,
    tz: 0.5,
  },
  pickup: {
    hp: 12,
    name: 'Our pickup',
    size: [1.95, 1.9, 5.2],
    pts: 0,
    make(h) {
      const c = '#5d6a55';
      wheels(h, [-0.8, 0.8], [1.6, -1.55], 0.42, 0.28);
      h.box(0, 0.85, 0, 1.85, 0.5, 5.0, c)
        .box(0, 1.2, 1.75, 1.75, 0.25, 1.4, c, 0.94, 0.9)
        .box(0, 1.5, 0.2, 1.7, 0.75, 1.75, c, 0.86, 0.8)
        .box(0, 1.55, 1.03, 1.45, 0.5, 0.06, '#14181a')
        .box(0.81, 1.55, 0.2, 0.05, 0.42, 1.3, '#14181a')
        .box(-0.81, 1.55, 0.2, 0.05, 0.42, 1.3, '#14181a')
        .box(0, 1.12, -1.55, 1.6, 0.06, 1.8, '#2d332a');
      for (const s of [-1, 1]) h.box(s * 0.88, 1.3, -1.55, 0.08, 0.45, 1.95, c);
      h.box(0, 1.3, -2.5, 1.8, 0.45, 0.08, c).box(0, 1.9, 0.2, 1.1, 0.04, 0.9, OURS);
      for (const s of [-1, 1]) h.box(s * 0.935, 1.0, 0.2, 0.03, 0.22, 1.5, OURS);
      h.box(0.3, 1.32, -1.2, 0.6, 0.34, 0.8, '#5f5b3b').box(-0.35, 1.3, -1.8, 0.55, 0.3, 0.7, '#4a5136');
    },
  },
});

// Drawn only while "The Front Line" is played.
export class Dressing {
  constructor(scene, W) {
    const R = rng(515),
      rr = (a, b) => a + R() * (b - a),
      g = new Geo(),
      o = (this.o = new T.Group());
    const mat = matte();
    const wall = (x, z, yaw, n) => {
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < n - (j % 2); i++) {
          const a = (i - (n - 1 - (j % 2)) / 2) * 0.6,
            X = x + Math.cos(yaw) * a,
            Z = z - Math.sin(yaw) * a;
          g.at(X, W.height(X, Z) + 0.12 + j * 0.23, Z, yaw + rr(-0.12, 0.12)).box(0, 0, 0, 0.62, 0.24, 0.36, BAG[(i + j) % 3], 0.86, 0.72);
        }
    };
    // sandbags on both edges of the short trenches, since both sides use them
    for (const p of POSTS.flat())
      p.forEach((q, i) => {
        if (i % 2 === 0) wall(q[0] + rr(-1, 1), q[1] - 3.7, rr(-0.15, 0.15), 5);
        else wall(q[0] + rr(-1, 1), q[1] + 3.9, rr(-0.15, 0.15), 4);
        if (i % 3 === 1) {
          const x = q[0] + 2,
            z = q[1] + 1.9;
          g.at(x, W.height(x, z), z, rr(0, 3)).box(0, 0.18, 0, 0.9, 0.34, 0.45, '#5f5b3b').box(0.1, 0.5, 0.03, 0.8, 0.28, 0.42, '#6e6140');
        }
      });
    // the road block: concrete blocks and steel hedgehogs, with room for a vehicle to weave through
    for (const [dx, z, a] of [[-3.6, 246, 0.1], [-6.2, 244, 0.3], [3.8, 238, -0.15], [6.4, 240, -0.35], [-4.0, 230, 0.2]]) {
      const x = roadX(z) + dx;
      g.at(x, W.height(x, z), z, a).box(0, 0.45, 0, 2.3, 0.9, 0.85, '#8d8b84', 0.86, 0.6);
    }
    for (const [x, z] of [[8, 247], [-6, 243], [44, 246], [58, 243], [-22, 245], [70, 247]]) {
      const y = W.height(x, z) + 0.62;
      for (const [a, b, c] of [[0.6, 0.8, 0], [2.7, 0.8, 0], [1.6, -0.8, 0]]) g.at(x, y, z, a, b, c).box(0, 0, 0, 0.12, 0.12, 1.9, '#4d4a45');
    }
    const m = new T.Mesh(g.build(), mat);
    m.castShadow = m.receiveShadow = true;
    o.add(m);
    // one flag in each position, theirs or ours
    this.flags = [];
    for (let l = 0; l < 3; l++)
      for (const d of [0, 1, 2, 3]) {
        const x = LANES[l].x + (l === 1 ? -14 : 8),
          z = nodeZ(l, d) + (d === 0 ? 5 : d === 2 ? -5 : 3),
          y = W.height(x, z),
          pair = [RED, OURS].map((c) => {
            const q = new Geo().at(0, 0, 0);
            q.box(0, 2.6, 0, 0.07, 5.2, 0.07, '#cfcabb').box(0.85, 4.65, 0, 1.7, 1.0, 0.05, c).box(0.85, 4.65, 0, 0.05, 1.0, 0.9, c);
            const f = new T.Mesh(q.build(), mat);
            f.castShadow = true;
            f.position.set(x, y, z);
            f.rotation.y = 0.6;
            o.add(f);
            return f;
          });
        this.flags.push({ l, d, pair });
      }
    // stretcher: two poles, canvas and a blanket
    const s = new Geo().at(0, 0, 0);
    for (const k of [-0.27, 0.27]) s.box(k, 0, 0, 0.045, 0.045, 2.3, '#6b5a3c');
    s.box(0, 0.01, 0, 0.52, 0.03, 1.9, '#5c6350').box(0, 0.13, -0.1, 0.42, 0.22, 1.35, '#4d5a68', 0.8, 0.95).box(0, 0.12, 0.72, 0.24, 0.2, 0.26, '#5a684d', 0.8, 0.8);
    this.bed = new T.Mesh(s.build(), matte({ local: true }));
    this.bed.castShadow = true;
    this.bed.visible = false;
    o.add(this.bed);
    scene.add(o);
  }
  show(f) {
    this.o.visible = !!f;
    this.bed.visible = false;
    if (f) this.set(f);
  }
  set(f) {
    for (const q of this.flags) {
      const own = q.d <= f[q.l];
      q.pair[0].visible = !own;
      q.pair[1].visible = own;
    }
  }
}
