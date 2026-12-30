// The Night Drive, the end of it: landing on the truck, the trench, and the lights. Nothing here says what happens to Bram.
import * as T from 'three';
import { Geo, clamp } from '../util.js';
import { rr, R } from './stage.js';
// Two guns that fire over the road, in lines that can be seen. Whoever keeps under them is safe
export class Lines {
  constructor(S, at, high) {
    this.S = S;
    this.high = high;
    this.t = 0;
    this.k = 0;
    this.l = at.map(([u, l]) => {
      const [x, z] = S.way.at(u, l),
        [a, b] = S.way.at(u + 12, -l);
      return { x, z, y: S.stage.h(x, z) + 1, a, b };
    });
  }
  update(dt) {
    const S = this.S,
      G = S.G,
      q = G.q;
    if ((this.k -= dt) < 0) {
      this.k = 0.11;
      const g = this.l[(this.n = ((this.n || 0) + 1) % this.l.length)],
        w = Math.sin(S.t * 0.6 + g.x) * 26;
      S.stage.shot(g.x, g.y + 2, g.z, g.a + w, S.stage.h(g.a, g.b) + this.high + 3.2, g.b + w * 0.4, 0);
      S.stage.flash(g.x, g.y + 2, g.z, 0.4);
    }
    if (q.dead || S.failed || S.over || this.off || G.ops.launch.ride || G.flown < 1) return void (this.t = 0);
    const y = q.p[1] - S.stage.h(q.p[0], q.p[2]);
    this.t = y > this.high ? this.t + dt * (y > this.high + 2 ? 1 : 0.5) : Math.max(0, this.t - dt * 2);
    if (this.t > 0.15 && !this.told) (this.told = 1), S.hint('They fire over the road. Stay low.', 3);
    if (this.t > 0.1 && R() < dt * 12) S.stage.shot(this.l[0].x, this.l[0].y + 2, this.l[0].z, q.p[0] + rr(-1, 1), q.p[1] + rr(-1, 1), q.p[2] + rr(-1, 1), 0);
    if (this.t > this.time) {
      this.t = 0;
      S.note('shot over the road');
      G.lose('shot');
    }
  }
}
// The board on the bed. It catches a drone within a metre and a half that is slow enough against the truck, for a moment. One that has just left
// it must have been 12 metres away first: a new drone does not land by itself. o: speed in m/s against the truck, hold in seconds
export function landing(S, o) {
  const G = S.G,
    X = { ok: false, t: 0, sent: -1, out: false };
  S.stage.moves.push((dt) => {
    const q = G.q,
      c = S.bed.at(0, 1.72, -1.6);
    if (S.failed || X.gone) return true;
    // a green lamp on the board, held by the one who sits there
    if (!X.ok) S.sky.glow.add(c[0], c[1] + 0.05, c[2], 0.16, [0.5, 5, 1.6], 0.2), S.sky.glow.add(c[0], c[1], c[2], 1.1, [0.03, 0.3, 0.1], 0.2);
    if (X.ok) {
      const v = S.bed.speed();
      for (let i = 0; i < 3; i++) (q.p[i] += (c[i] - (i === 1 ? 0.05 : 0) - q.p[i]) * Math.min(1, dt * 14)), (q.v[i] = v[i]), (q.w[i] = 0);
      // and it stands as it stood when it left: nose the way the truck goes
      const y = (S.pick.yaw + Math.PI) / 2,
        w = [Math.cos(y), 0, Math.sin(y), 0],
        g = Math.sign(w[0] * q.q[0] + w[2] * q.q[2]) || 1,
        k = Math.min(1, dt * 7),
        n = q.q.map((a, i) => a + (w[i] * g - a) * k),
        m = Math.hypot(...n) || 1;
      for (let i = 0; i < 4; i++) q.q[i] = n[i] / m;
      return false;
    }
    if (X.sent !== G.sent) (X.sent = G.sent), (X.out = false);
    if (!q.dead && Math.hypot(q.p[0] - c[0], q.p[2] - c[2]) > 12) X.out = true;
    if (q.dead || G.ops.launch.ride || !X.out || !S.home) return void (X.t = 0), false;
    const y = S.pick.yaw,
      dx = q.p[0] - c[0],
      dz = q.p[2] - c[2],
      l = dx * Math.cos(y) - dz * Math.sin(y),
      f = dx * Math.sin(y) + dz * Math.cos(y),
      h = q.p[1] - c[1],
      v = S.bed.speed(),
      rel = Math.hypot(...q.v.map((a, i) => a - v[i]));
    X.rel = rel;
    X.near = Math.hypot(dx, h, dz);
    const over = Math.abs(l) < 0.95 && Math.abs(f) < 1.1; // inside the sides of the bed. Beside it he must be above them
    if (X.near < 1.5 && h > (over ? -0.45 : 0.1) && rel < o.speed) X.t += dt;
    else X.t = Math.max(0, X.t - dt * 2);
    if (X.t > o.hold) {
      X.ok = true;
      S.note('on the board ' + rel.toFixed(1));
      S.snd.thunk(...c);
    }
    return false;
  });
  return X;
}
// ---- the lights ----
// Made with the truck and hidden until he puts them on, so that nothing is built while somebody flies
export function lamps(S) {
  const p = S.pick,
    c = document.createElement('canvas'),
    l = [];
  c.width = 64;
  c.height = 128;
  // a wedge of light, brightest at the lamp and with soft sides
  const x2 = c.getContext('2d'),
    im = x2.createImageData(64, 128);
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 64; i++) {
      const u = (127 - j) / 127, // 0 at the lamp
        w = 0.06 + 0.86 * u,
        e = clamp(1 - Math.abs(i / 31.5 - 1) / w, 0, 1),
        v = e * e * (3 - 2 * e) * (1 - u) ** 1.6 * clamp(u * 14, 0, 1) * 255;
      im.data.set([v, v * 0.88, v * 0.66, 255], (j * 64 + i) * 4);
    }
  x2.putImageData(im, 0, 0);
  const tex = new T.CanvasTexture(c),
    beam = new T.MeshBasicMaterial({ map: tex, color: 0x6a6458, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }),
    pool = new T.MeshBasicMaterial({ map: tex, color: 0x9a9080, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false });
  // one lying on the ground, and three through the air that cross each other. n: length, w: width at the end
  const wedge = (m, w, n, y, roll, tip) => {
    const g = new T.PlaneGeometry(w, n);
    g.translate(0, n / 2, 0);
    g.rotateY(roll);
    g.rotateX(Math.PI / 2 + tip);
    const o = new T.Mesh(g, m);
    o.position.set(0, y, 2.6);
    l.push(o);
  };
  wedge(pool, 15, 44, 0.2, Math.PI, 0);
  for (const a of [0, 1.05, 2.09]) wedge(beam, 9, 32, 0.95, a, 0.03);
  for (const m of l) (m.visible = false), (m.renderOrder = 5), p.o.add(m);
  const B = { on: false };
  S.stage.moves.push(() => {
    for (const m of l) m.visible = B.on;
    if (!B.on) return false;
    for (const x of [-0.7, 0.7]) {
      const a = S.bed.at(x, 0.95, 2.62);
      S.sky.glow.add(...a, 0.3, [9, 7.4, 4.6], 0.06);
      S.sky.glow.add(...a, 2.6, [0.8, 0.62, 0.36], 0.08);
      const b = S.bed.at(x, 0.95, -2.62);
      S.sky.glow.add(...b, 0.12, [3, 0.12, 0.05], 0.1);
    }
    return false;
  });
  S.stage.undo.push(() => {
    for (const m of l) p.o.remove(m), m.geometry.dispose();
    beam.dispose();
    pool.dispose();
    tex.dispose();
  });
  return B;
}
// What he drives towards. A truck with a rack of rockets under a roof: open in front and behind, and closed at the sides
export const RACK = { x: 252, z: 692, yaw: 0.42 };
export function rack(S) {
  const s = S.stage,
    { x, z, yaw } = RACK,
    y = s.h(x, z),
    v = S.U.vehicle('truck', x, z, yaw),
    g = new Geo().at(x, y, z, yaw),
    r = new Geo().at(0, 0, 0);
  v.hp = 14;
  v.d = { ...v.d, name: 'Rocket truck' };
  for (const q of [-1, 1]) {
    g.box(q * 3.3, 1.7, 0, 0.3, 4, 11, '#5a5044');
    s.solid(x + Math.cos(yaw) * q * 3.3, y, z - Math.sin(yaw) * q * 3.3, 0.3, 3.8, 11, yaw);
    for (const e of [-5.6, 5.6]) g.box(q * 3.3, 2.2, e, 0.45, 4.8, 0.3, '#a39880');
  }
  g.box(0, 4.7, 0, 7.4, 0.35, 11.6, '#3f3a33');
  for (const e of [-5.7, 5.7]) g.box(0, 4.5, e, 7.2, 0.5, 0.25, '#a39880');
  s.solid(x, y + 4.4, z, 7.4, 0.7, 11.6, yaw);
  s.mesh(g, null);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) r.cyl(-0.75 + i * 0.5, 0.25 + k * 0.45, 0, 0.17, 3.4, k ? '#5c6150' : '#51563f', 10, 'z');
  r.box(0, 0, 0, 2.1, 0.14, 2.6, '#33352b');
  const m = s.mesh(r, [0, 2.35, -1.5], { to: v.o });
  for (const [a, b] of [[-5, 7], [5, 6.5], [4.6, -7]]) s.man(x + a, z + b, { yaw: R() * 6 });
  return { v, x, y, z, up: (k) => (m.rotation.x = -0.75 * clamp(k, 0, 1)) };
}
