// What is left of the Magpie before you, and what looks like it did in the opening film: the name on her goggles, the mast with a green lamp
// and a cable down to whoever flies, and her place in our trench. Only to look at: nothing here can be bumped into, and no dice are thrown.
//   nameplate()            the name for the front of the goggles, see bed.js
//   lamp(S, [x, y, z])     a green lamp that is lit
//   cable(g, a, b, sag)    a cable from a to b, put in a Geo in world coordinates
//   herPlace(S)            in the wide place of the trench (yard.js): a snapped mast, a dark lamp, a cut cable, her box
//   struck(g, x, y)        her name on the messenger's map, crossed out, and the same name again
import * as T from 'three';
import { Geo } from '../util.js';
import { at } from '../yard.js';
// each letter as strokes in a square, x to the right and y down
const L = {
  M: [[[0, 1], [0.08, 0], [0.5, 0.62], [0.9, 0.02], [1, 1]]],
  A: [[[0, 1], [0.48, 0], [1, 1]], [[0.2, 0.64], [0.82, 0.6]]],
  G: [[[0.95, 0.18], [0.6, 0], [0.18, 0.16], [0, 0.55], [0.2, 0.92], [0.6, 1], [0.94, 0.84], [0.95, 0.55], [0.58, 0.56]]],
  P: [[[0.06, 1], [0, 0]], [[0, 0.04], [0.62, 0], [0.98, 0.24], [0.66, 0.52], [0.05, 0.56]]],
  I: [[[0.5, 0], [0.5, 1]]],
  E: [[[0.95, 0], [0.04, 0.04], [0, 1], [1, 0.96]], [[0.02, 0.5], [0.76, 0.47]]],
};
const row = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647;
// the strokes of MAGPIE as lines of points, by an unsteady hand. w: how wide, h: how high
function hand(seed, w, h) {
  const R = row(seed),
    out = [],
    wide = { I: 0.45, M: 1.15 };
  let x = 0;
  for (const c of 'MAGPIE') {
    const k = (wide[c] || 1) * (w / 5.6),
      dy = (R() - 0.5) * h * 0.12,
      lean = (R() - 0.5) * 0.14,
      sy = h * (0.9 + R() * 0.16);
    for (const s of L[c]) out.push(s.map(([a, b]) => [x + a * k * 0.74 + (0.5 - b) * lean * h, dy + b * sy]));
    x += k;
  }
  return out;
}
const draw = (g, s) => {
  g.beginPath();
  s.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
  g.stroke();
};

// ---- the goggles ----
let NAME = null;
export function nameplate() {
  if (!NAME) {
    const c = document.createElement('canvas'),
      g = c.getContext('2d'),
      R = row(5);
    c.width = 1024;
    c.height = 376;
    g.translate(60, 80);
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#cfc8b4';
    // a brush that is nearly dry: three times over, never quite in the same place
    for (const [w, a, d] of [[30, 0.85, 0], [22, 0.9, 5], [12, 1, -5]]) {
      g.lineWidth = w;
      g.globalAlpha = a;
      for (const s of hand(5, 930, 216)) draw(g, s.map(([x, y]) => [x + d, y + d * 0.6]));
    }
    // worn, and split where the glass is cracked
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 1300; i++) {
      g.globalAlpha = 0.25 + R() * 0.7;
      g.beginPath();
      g.arc(R() * 1024, R() * 376, 1 + R() * R() * 7, 0, 7);
      g.fill();
    }
    g.globalAlpha = 0.8;
    for (let i = 0; i < 34; i++) {
      const x = R() * 1024,
        y = R() * 376;
      g.lineWidth = 1 + R() * R() * 7;
      draw(g, [[x, y], [x + (R() - 0.5) * 260, y + (R() - 0.5) * 90]]);
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    NAME = new T.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  const o = new T.Mesh(new T.PlaneGeometry(0.114, 0.0419), NAME);
  o.rotation.set(0, Math.PI, Math.PI + 0.045); // to be read by the one who holds them in his lap with the glass up, as in the film
  o.position.set(0, 0.002, -0.0438);
  return o;
}

// ---- the mast ----
export function lamp(S, p) {
  const o = new T.Mesh(new T.SphereGeometry(0.085, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(0.12, 1.5, 0.3), fog: false }));
  o.position.set(...p);
  S.stage.g.add(o);
  S.stage.moves.push(() => (S.sky.glow.add(...p, 0.42, [0.05, 0.8, 0.16], 0.3), false));
  return o;
}
// it hangs, and lies on the ground when low says where that is
export function cable(g, a, b, sag, low = () => -1e9) {
  const n = 18,
    p = (k) => {
      const t = k / n,
        q = a.map((v, i) => v + (b[i] - v) * t);
      q[1] = Math.max(q[1] - sag * 4 * t * (1 - t), low(q[0], q[2]) + 0.03);
      return q;
    };
  for (let i = 0; i < n; i++) {
    const [u, v] = [p(i), p(i + 1)],
      d = v.map((c, j) => c - u[j]),
      l = Math.hypot(...d);
    g.at((u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2, Math.atan2(d[0], d[2]), -Math.asin(d[1] / l), 0).box(0, 0, 0, 0.035, 0.035, l + 0.02, '#191a18');
  }
  return g;
}

// ---- her place ----
// In the eastern corner behind the nine, where nobody stands and nobody lands. The front line knows it too: play/look-front keeps it free
export const HERS = { u: 3.1, n: 1.9 };
export function herPlace(S) {
  const g = new Geo(),
    h = (x, z) => S.stage.h(x, z),
    [bx, bz] = at(HERS.u - 0.55, HERS.n),
    [mx, mz] = at(HERS.u + 1.25, HERS.n + 0.3),
    by = h(bx, bz),
    my = h(mx, mz),
    yaw = Math.atan2(bx - mx, bz - mz),
    s = Math.sin(yaw),
    c = Math.cos(yaw),
    steel = '#3b3d3a';
  // the box she sat on, and a plank over it
  g.at(bx, by + 0.21, bz, yaw + 0.25).box(0, 0, 0, 0.72, 0.4, 0.42, '#7c865b').box(0, 0.215, 0, 0.78, 0.03, 0.46, '#a3905e').box(0, 0.02, 0.215, 0.2, 0.05, 0.02, '#23251c');
  // the mast stands on the edge, broken off, and the top hangs down over the trench
  g.at(mx, my + 1.05, mz, yaw).cyl(0, 0, 0, 0.05, 2.1, steel, 7).box(0, -1, 0, 0.7, 0.16, 0.7, '#4a3c2b');
  const top = [mx + s * 0.72, my + 1.5, mz + c * 0.72];
  g.at(...top, yaw, 0.88, 0).cyl(0, 0, 0, 0.045, 1.9, steel, 7, 'z').box(0, 0, 0.62, 0.8, 0.045, 0.045, '#2a2c29').box(0, 0.06, 0.3, 0.34, 0.34, 0.06, '#8d897b');
  // the lamp on the end of it. No light in it any more, only green glass
  const e = [top[0] + s * 0.64, top[1] - 0.8, top[2] + c * 0.64];
  g.at(...e, yaw).box(0, 0, 0, 0.17, 0.2, 0.17, '#1d5a30').box(0, 0.12, 0, 0.21, 0.05, 0.21, '#23251f');
  // the cable, cut before it reaches the box
  cable(g, [mx, my + 0.5, mz], [bx + s * -0.5, by + 0.04, bz + c * -0.5], 0.3, h);
  return S.stage.mesh(g);
}

// ---- the map ----
export function struck(g, x, y) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.04);
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = '#a3261b';
  g.lineWidth = 4.5;
  for (const s of hand(11, 158, 27)) draw(g, s);
  g.lineWidth = 6;
  draw(g, [[-10, 17], [60, 11], [166, 14]]);
  draw(g, [[-6, 24], [70, 18], [160, 5]]);
  g.translate(4, 46);
  g.lineWidth = 4.5;
  for (const s of hand(23, 158, 27)) draw(g, s);
  g.restore();
}
