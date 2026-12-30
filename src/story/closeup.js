// What a vehicle looks like from two meters away: the front of the jeep, and the man behind the gun.
// Drawn only when the camera is close, so it costs nothing in ordinary flight. It lies outside the plain model in units.js.
// Light is painted into the colours, because the low sun is nearly always behind it: sky on what faces up, the ground on what faces down.
import * as T from 'three';
import { Geo } from '../util.js';
const NEAR = 34,
  LIT = 0.5; // how bright the dusk is on it
// made once and kept: a new jeep is no new shape for the graphics card
let made = null;
export const closeShapes = () => (made ||= [front(), gunner()].map((g) => Object.assign(g.build(), { keep: true })));
export class JeepFront {
  constructor(S, v, man) {
    this.S = S;
    this.v = v;
    this.man = man;
    this.f = 0;
    const m = (k) => {
      const q = new T.MeshBasicMaterial({ vertexColors: true });
      q.color.setRGB(k, k * 0.86, k * 0.7);
      return q;
    };
    this.paint = m(LIT);
    this.cloth = m(LIT);
    this.body = new T.Mesh(closeShapes()[0], this.paint);
    this.gun = new T.Group();
    this.gun.position.set(0, 1.9, -0.45);
    this.gun.add(new T.Mesh(closeShapes()[1], this.cloth));
    this.g = new T.Group();
    this.g.add(this.body, this.gun);
    this.g.visible = false;
    v.o.add(this.g);
    let t = 0;
    S.stage.moves.push((dt) => {
      if (!v.alive || v.o.parent === null) {
        this.g.visible = false;
        if (man.m) man.m.gone = man.m.gone && !v.alive;
        return true;
      }
      t += dt;
      const c = S.G.cam.position,
        on = Math.hypot(c.x - v.x, c.y - v.y, c.z - v.z) < NEAR && man.m.alive;
      this.g.visible = on;
      man.m.hide = on;
      this.f = Math.max(0, this.f - dt * 14);
      // he leans into it, and it kicks
      this.gun.rotation.x = 0.05 + Math.sin(t * 7) * 0.012 - this.f * 0.035;
      this.gun.position.z = -0.45 - this.f * 0.05;
      this.cloth.color.setRGB(LIT + this.f * 1.5, LIT * 0.86 + this.f * 0.95, LIT * 0.7 + this.f * 0.4);
      return false;
    });
  }
  // one round: where the muzzle is
  fire() {
    this.f = 1;
    const p = this.gun.localToWorld(new T.Vector3(0.06, 0.53, 1.62));
    return [p.x, p.y, p.z];
  }
}
function front() {
  const g = new Geo().at(0, 0, 0),
    P = '#7d8060', // paint in shadow, towards the camera
    L = '#a9a888', // towards the sky
    D = '#4d4e3a',
    K = '#1a1b18',
    M = '#6b5338'; // mud
  // hood: two halves that slope to the middle, a seam, and the edge over the grille
  g.box(-0.43, 1.275, 1.3, 0.84, 0.05, 1.22, L).box(0.43, 1.275, 1.3, 0.84, 0.05, 1.22, '#a3a282').box(0, 1.3, 1.3, 0.05, 0.03, 1.22, D);
  for (const x of [-0.42, 0.42]) g.box(x, 1.305, 1.05, 0.34, 0.02, 0.3, D).box(x, 1.32, 1.05, 0.3, 0.012, 0.04, K);
  // the face
  g.box(0, 1.0, 1.965, 1.06, 0.44, 0.03, P);
  for (let i = 0; i < 9; i++) g.box(-0.4 + i * 0.1, 1.0, 1.985, 0.055, 0.32, 0.02, K);
  for (const s of [-1, 1]) {
    // fenders, lamp housings, indicators
    g.box(s * 0.71, 1.0, 1.965, 0.36, 0.5, 0.03, '#747757').box(s * 0.74, 1.27, 1.3, 0.3, 0.06, 1.28, '#989879');
    g.cyl(s * 0.68, 1.04, 2.0, 0.155, 0.07, D, 16, 'z').cyl(s * 0.68, 1.04, 2.04, 0.125, 0.02, '#e6dfc4', 16, 'z');
    g.box(s * 0.79, 1.22, 1.99, 0.12, 0.06, 0.03, '#a86a2c');
    g.box(s * 0.71, 0.76, 1.98, 0.36, 0.14, 0.03, M).box(s * 0.62, 0.84, 1.985, 0.14, 0.07, 0.02, '#7a6143');
    // arches over the wheels
    g.box(s * 0.93, 0.92, 1.27, 0.1, 0.07, 1.05, P).box(s * 0.93, 0.8, 1.76, 0.1, 0.24, 0.08, M);
    // mirrors on arms
    g.box(s * 0.98, 1.62, 0.62, 0.26, 0.025, 0.025, K).box(s * 1.12, 1.66, 0.62, 0.17, 0.25, 0.04, D).box(s * 1.12, 1.66, 0.645, 0.13, 0.2, 0.01, '#9aa3a6');
    // doors: a seam, a handle, mud along the bottom
    g.box(s * 0.885, 0.98, 0.35, 0.02, 0.5, 0.03, K).box(s * 0.885, 0.98, -0.6, 0.02, 0.5, 0.03, K).box(s * 0.9, 1.12, -0.42, 0.03, 0.035, 0.16, K).box(s * 0.89, 0.74, 0, 0.02, 0.18, 2.6, M);
    // tyres with a lighter wall
    g.cyl(s * 0.93, 0.4, 1.25, 0.24, 0.03, '#6a655a', 14, 'x').cyl(s * 0.94, 0.4, 1.25, 0.09, 0.04, K, 10, 'x');
    g.box(s * 0.36, 0.58, 2.2, 0.05, 0.14, 0.06, K).box(s * 0.36, 0.66, 2.21, 0.09, 0.05, 0.05, '#8a4a2a'); // tow hooks
  }
  // bumper, with a winch on it and mud under it
  g.box(0, 0.66, 2.1, 1.84, 0.17, 0.13, '#5d5e49').box(0, 0.75, 2.1, 1.84, 0.02, 0.13, L).box(0, 0.52, 2.02, 1.4, 0.12, 0.06, M);
  g.cyl(0, 0.8, 2.12, 0.075, 0.42, '#3a3b34', 10, 'x').box(-0.26, 0.8, 2.12, 0.1, 0.19, 0.17, D).box(0.26, 0.8, 2.12, 0.1, 0.19, 0.17, D);
  // the windscreen: a frame, two panes, wipers, and somebody behind it
  g.box(0, 1.57, 0.745, 1.5, 0.52, 0.02, '#33413f').box(-0.36, 1.68, 0.758, 0.62, 0.2, 0.006, '#5d6f6e').box(0.36, 1.68, 0.758, 0.62, 0.2, 0.006, '#566766');
  g.box(0.36, 1.62, 0.766, 0.2, 0.22, 0.004, '#171a19').box(0.36, 1.43, 0.766, 0.42, 0.2, 0.004, '#1b1f1c').cyl(0.36, 1.4, 0.775, 0.15, 0.012, '#0e0f0e', 14, 'z');
  for (const y of [1.3, 1.84]) g.box(0, y, 0.78, 1.6, 0.055, 0.06, P);
  for (const x of [-0.78, 0, 0.78]) g.box(x, 1.57, 0.78, 0.055, 0.56, 0.06, P);
  g.box(-0.3, 1.4, 0.8, 0.4, 0.018, 0.018, K).box(0.42, 1.4, 0.8, 0.4, 0.018, 0.018, K);
  // the roof edge and the ring he stands in
  g.box(0, 1.93, 0.55, 1.56, 0.05, 0.4, L);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    g.box(Math.sin(a) * 0.46, 1.97, -0.55 + Math.cos(a) * 0.46, 0.2, 0.09, 0.2, i % 2 ? D : '#5a5b45');
  }
  // spare can and a rolled net on the roof
  g.cyl(-0.55, 2.0, 0.3, 0.09, 0.5, '#7a6f4e', 8, 'x').box(0.6, 2.03, 0.25, 0.26, 0.14, 0.34, '#5f5b3b');
  return g;
}
// from the hips up, bent over the weapon. The origin is on the roof, in the middle of the ring
function gunner() {
  const g = new Geo().at(0, 0, 0),
    C = '#6f6a4c',
    C2 = '#58553d',
    V = '#46472f',
    H = '#5e6044',
    G = '#22231f';
  g.at(0, 0.02, -0.12, 0, 0.3).box(0, 0.2, 0, 0.42, 0.5, 0.26, C2); // body, leaning
  g.at(0, 0.4, 0.05, 0, 0.42).box(0, 0.08, 0, 0.52, 0.4, 0.28, C).box(0, 0.06, 0.15, 0.4, 0.34, 0.08, V);
  for (const x of [-0.13, 0, 0.13]) g.box(x, 0.0, 0.21, 0.1, 0.16, 0.06, '#5a583a').box(x, 0.06, 0.245, 0.08, 0.03, 0.01, '#2d2e22');
  // shoulders and arms, down to the grips
  g.at(0, 0, 0);
  const arm = (a, b, w, c) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...d);
    g.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(d[0], d[2]), -Math.asin(d[1] / l)).box(0, 0, 0, w, w, l + w * 0.4, c);
  };
  arm([-0.29, 0.62, 0.12], [-0.4, 0.4, 0.32], 0.14, C);
  arm([-0.4, 0.4, 0.32], [-0.06, 0.45, 0.62], 0.115, C2);
  arm([0.29, 0.62, 0.12], [0.37, 0.38, 0.22], 0.14, C);
  arm([0.37, 0.38, 0.22], [0.1, 0.42, 0.4], 0.115, C2);
  g.at(0, 0, 0).box(-0.05, 0.46, 0.66, 0.1, 0.1, 0.12, '#2b2b26').box(0.1, 0.43, 0.42, 0.1, 0.11, 0.11, '#2b2b26'); // gloves
  // head: a scarf, goggles, a helmet with a cloth band
  g.at(0.03, 0.79, 0.24, 0, 0.12).box(0, -0.06, 0.01, 0.19, 0.14, 0.2, '#6d6148').box(0, 0.05, 0.02, 0.17, 0.14, 0.18, '#8a6b52').box(0, 0.06, 0.115, 0.19, 0.075, 0.04, G).box(-0.045, 0.065, 0.138, 0.07, 0.045, 0.006, '#8c7a4a').box(0.045, 0.065, 0.138, 0.07, 0.045, 0.006, '#6f6240');
  g.cyl(0, 0.15, 0, 0.155, 0.13, H, 14, 'y', 0.125).cyl(0, 0.225, 0, 0.125, 0.04, '#7c7e5c', 14, 'y', 0.06).cyl(0, 0.095, 0.01, 0.17, 0.025, V, 14);
  // the machine gun on its post: receiver, belt, box, a barrel with holes and a flash hider
  g.at(0.06, 0.5, 0.62).box(0, -0.25, -0.02, 0.05, 0.42, 0.05, '#34352e').box(0, 0, 0, 0.1, 0.15, 0.62, G).box(0, 0.09, 0.02, 0.085, 0.035, 0.42, '#3b3c35').box(-0.17, -0.06, 0.02, 0.17, 0.18, 0.22, '#4a5136');
  for (let i = 0; i < 6; i++) g.box(-0.075 - (i % 2) * 0.01, 0.02 - i * 0.012, -0.04 + i * 0.022, 0.05, 0.018, 0.012, '#a9833f');
  g.cyl(0, 0.03, 0.62, 0.034, 0.66, '#2c2d28', 10, 'z').cyl(0, 0.03, 0.62, 0.043, 0.3, '#3a3b34', 10, 'z').cyl(0, 0.03, 0.98, 0.045, 0.1, '#1a1a18', 10, 'z').box(0, 0.09, 0.86, 0.015, 0.09, 0.02, G).box(0, 0.13, 0.12, 0.03, 0.05, 0.03, G);
  return g;
}
