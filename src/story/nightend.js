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
// What stands at the crossroads: a truck with a gun, its lamps on, and boxes of rounds beside it. burst: those go too, one after the other
export function block(S, at) {
  const [x, z] = S.way.at(at, 5.2),
    y = S.stage.h(x, z),
    v = S.U.vehicle('truck', x, z, 1.2);
  v.place && v.place();
  v.hp = 14;
  v.d = { ...v.d, name: 'Gun truck' };
  S.stage.moves.push(() => {
    if (!v.alive) return true;
    for (const e of [-0.8, 0.8]) S.sky.glow.add(x + Math.sin(1.2) * 3 + Math.cos(1.2) * e, y + 1.2, z + Math.cos(1.2) * 3 - Math.sin(1.2) * e, 0.9, [3.4, 3, 2.2], 0.3);
    return false;
  });
  return {
    v,
    x,
    y,
    z,
    burst() {
      S.fires.push([x, y + 1, z, 1.1]);
      let t = 0,
        n = 0;
      S.stage.moves.push((dt) => {
        t += dt;
        while (n < 5 && t > n * 0.32) {
          S.G.fx.blast(x + rr(-2, 2), y + 1.4, z + rr(-2, 2), 1.7 - n * 0.15, { metal: 1 });
          S.stage.fireball(x + rr(-1.5, 1.5), y + 2, z + rr(-1.5, 1.5), 1.8);
          S.snd.cannon(x, y + 1, z, 1.2);
          n++;
        }
        return n > 4;
      });
    },
  };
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
    if (!X.ok) S.sky.glow.add(c[0], c[1] + 0.05, c[2], 0.16, [0.5, 5, 1.6], 0.2), S.sky.glow.add(c[0], c[1], c[2], 0.8, [0.02, 0.2, 0.07], 0.2);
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
// Made with the truck and hidden until he puts them on, so that nothing is built while somebody flies. B.on: they burn. B.one: the right one is
// broken. What they light on the ground is a sheet that lies on the grass and makes what is under it brighter, as a lamp does
const LONG = 14,
  WIDE = 7,
  // the open door, on the left, and the dark behind it
  DOOR = [0.91, 1.05, 0.98],
  // and where the lamps of the pickup are, in armor.js
  LAMP = [0.62, 0.86, 2.56],
  TAIL = [0.84, 0.92, -2.58];
export function lamps(S) {
  const p = S.pick,
    st = S.stage,
    B = { on: false, one: false, k: 0 },
    P = new Float32Array(LONG * WIDE * 3),
    U = [],
    I = [];
  for (let i = 0; i < LONG; i++)
    for (let j = 0; j < WIDE; j++) {
      const o = i * WIDE + j;
      U.push((j / (WIDE - 1)) * 2 - 1, i / (LONG - 1));
      if (i < LONG - 1 && j < WIDE - 1) I.push(o, o + 1, o + WIDE, o + 1, o + WIDE + 1, o + WIDE);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage));
  g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  const u = { k: { value: 0 }, r: { value: 1 } },
    pool = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.CustomBlending,
        blendSrc: T.DstColorFactor,
        blendDst: T.OneFactor,
        uniforms: u,
        vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:
          'varying vec2 u; uniform float k,r; float l(float x){ return exp(-x*x*7.); } void main(){ float e=1.-smoothstep(.6,1.,abs(u.x)), q=(l(u.x-.2)+r*l(u.x+.2))*e*smoothstep(0.,.07,u.y)*pow(max(0.,1.-u.y),1.5); gl_FragColor=vec4(vec3(20.,16.5,11.)*q*k,1.); }',
      }),
    );
  pool.frustumCulled = false;
  pool.renderOrder = 2;
  st.g.add(pool);
  // the light in the air: a long wedge with soft sides, three that cross each other for each lamp
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const x2 = c.getContext('2d'),
    im = x2.createImageData(64, 128);
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 64; i++) {
      const v0 = (127 - j) / 127, // 0 at the lamp
        w = 0.05 + 0.9 * v0,
        e = clamp(1 - Math.abs(i / 31.5 - 1) / w, 0, 1),
        v = e * e * e * (1 - v0) ** 2.2 * clamp(v0 * 9, 0, 1) * 255;
      im.data.set([v, v * 0.88, v * 0.66, 255], (j * 64 + i) * 4);
    }
  x2.putImageData(im, 0, 0);
  const tex = new T.CanvasTexture(c),
    beam = new T.MeshBasicMaterial({ map: tex, color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }),
    air = [[], []];
  beam.color.setRGB(0.045, 0.043, 0.038);
  for (const [i, x] of [LAMP[0], -LAMP[0]].entries())
    for (const roll of [0, 1.05, 2.09]) {
      const w = new T.PlaneGeometry(8, 46);
      w.translate(0, 23, 0);
      w.rotateY(roll);
      w.rotateX(Math.PI / 2 + 0.012);
      const o = new T.Mesh(w, beam);
      o.position.set(x, LAMP[1], LAMP[2]);
      o.renderOrder = 5;
      air[i].push(o);
      p.o.add(o);
    }
  // the door he left open
  const d = new Geo().at(0, 0, 0),
    [dx, dy, dz] = DOOR;
  d.box(dx + 0.035, dy - 0.2, 0.27, 0.09, 0.72, 1.36, '#050505').box(dx - 0.05, dy + 0.34, 0.2, 0.08, 0.42, 1.12, '#050505');
  const hole = st.mesh(d, [0, 0, 0], { to: p.o }),
    leaf = st.mesh(new Geo().at(0, 0, 0).box(0, -0.2, -0.65, 0.07, 0.72, 1.3, '#3d4b52').box(-0.045, -0.18, -0.65, 0.03, 0.5, 1.1, '#23282a').box(0, 0.56, -0.72, 0.04, 0.05, 1.1, '#3d4b52').box(0, 0.36, -1.26, 0.04, 0.42, 0.05, '#3d4b52').box(0, 0.32, -0.2, 0.04, 0.5, 0.05, '#3d4b52'), [dx + 0.05, dy, dz, -1.15], { to: p.o });
  hole.visible = leaf.visible = false;
  B.open = () => (hole.visible = leaf.visible = true);
  st.moves.push(() => {
    const on = B.on ? 1 : 0;
    pool.visible = !!on;
    air.forEach((a, i) => a.forEach((o) => (o.visible = !!on && !(i && B.one))));
    u.k.value = on;
    u.r.value = B.one ? 0 : 1;
    if (!on) return false;
    const a = Math.sin(p.yaw),
      b = Math.cos(p.yaw);
    for (let i = 0; i < LONG; i++)
      for (let j = 0; j < WIDE; j++) {
        const o = (i * WIDE + j) * 3,
          f = 3.2 + 50 * (i / (LONG - 1)) ** 1.6,
          s = ((j / (WIDE - 1)) * 2 - 1) * (2 + f * 0.24);
        P[o] = p.x + a * f + b * s;
        P[o + 2] = p.z + b * f - a * s;
        P[o + 1] = st.h(P[o], P[o + 2]) + 0.3;
      }
    g.attributes.position.needsUpdate = true;
    for (const q of B.one ? [1] : [1, -1]) {
      const l = S.bed.at(q * LAMP[0], LAMP[1], LAMP[2]),
        e = S.G.cam.position,
        k = clamp((Math.hypot(l[0] - e.x, l[1] - e.y, l[2] - e.z) - 8) / 40, 0, 1); // small close up, as in pursuit.js
      S.sky.glow.add(...l, 0.1 + 0.12 * k, [6, 5, 3.4], 0.1);
      if (k > 0.05) S.sky.glow.add(...l, 0.4 + 0.5 * k, [0.3 * k, 0.24 * k, 0.15 * k], 0.1);
      const t = S.bed.at(q * TAIL[0], TAIL[1], TAIL[2]);
      S.sky.glow.add(...t, 0.07, [1.6, 0.06, 0.03], 0.1);
    }
    return false;
  });
  st.undo.push(() => {
    for (const o of air.flat()) p.o.remove(o), o.geometry.dispose();
    beam.dispose();
    pool.material.dispose();
    tex.dispose();
  });
  return B;
}
// The last picture. It stands with one lamp, the door is open, and steam comes from under the hood. What it drove at burns far ahead
export function stands(S) {
  const p = S.pick,
    B = S.lamps,
    F = S.G.fx;
  B.one = true;
  B.open();
  // the lamp on the ground and on the dust in front of it
  S.front = (l) => {
    if (!B.on) return;
    l.position.set(...S.bed.at(LAMP[0], 1.5, 9));
    l.color.setRGB(1, 0.84, 0.6);
    l.distance = 26;
    l.decay = 1;
    l.intensity = 3;
  };
  // what burns is the strongest light here, so the shadows fall away from it. This is done where the picture changes
  const k = S.rack,
    n = S.sky.now;
  S.sky.sun0.set(k.x - p.x, 17, k.z - p.z).normalize();
  S.sky.now = { ...n, sun: [1, 0.68, 0.5], i: n.i * 0.9 };
  let t = 0;
  S.stage.moves.push((dt) => {
    if ((t -= dt) > 0) return false;
    t = 0.12;
    const h = S.bed.at(rr(-0.5, 0.5), 1.4, rr(1.7, 2.4));
    F.emit(...h, rr(-0.1, 0.1), rr(0.5, 1), rr(-0.1, 0.1), 0.15, rr(0.7, 1.2), rr(2, 3.4), [0.95, 0.95, 0.75], [0.8, 0.8, 0.65], 0.3, { drag: 0.6, wind: 0.5, fade: 0.2 });
    // dust that hangs in the beam
    if (B.on) {
      const f = 4 + 26 * R(),
        d = S.bed.at(LAMP[0] + rr(-1, 1) * (0.2 + f * 0.05), 0.95 + rr(-0.5, 0.8) * (0.3 + f * 0.03), 2.6 + f);
      F.emit(...d, rr(-0.1, 0.1), rr(-0.05, 0.12), rr(-0.1, 0.1), 0.025, 0.025, rr(1.5, 3), [0.7, 0.6, 0.42], [0.5, 0.42, 0.3], 0.7, { add: 0.8, drag: 0.5, wind: 0.3, fade: 0.3 });
    }
    return false;
  });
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
  v.d = { ...v.d, name: 'Rocket truck', boom: 1.7 };
  for (const q of [-1, 1]) {
    // the upper half of the wall towards the road is a piece of its own: it is blown out with the roof
    if (q < 0) g.box(-3.3, 1.7, 0, 0.3, 4, 11, '#5a5044');
    else g.box(3.3, 0.45, 0, 0.3, 1.5, 11, '#5a5044');
    s.solid(x + Math.cos(yaw) * q * 3.3, y, z - Math.sin(yaw) * q * 3.3, 0.3, 3.8, 11, yaw);
    for (const e of [-5.6, 5.6]) g.box(q * 3.3, 2.2, e, 0.45, 4.8, 0.3, '#a39880');
  }
  const top = new Geo().at(0, 0, 0).box(0, 0, 0, 7.4, 0.35, 11.6, '#3f3a33');
  for (const e of [-5.7, 5.7]) top.box(0, -0.2, e, 7.2, 0.5, 0.25, '#a39880');
  const roof = s.mesh(top, [x, y + 4.7, z, yaw]),
    wall = s.mesh(new Geo().at(0, 0, 0).box(3.3, 2.45, 0, 0.3, 2.5, 11, '#5a5044'), [x, y, z, yaw]);
  s.solid(x, y + 4.4, z, 7.4, 0.7, 11.6, yaw);
  s.mesh(g, null);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) r.cyl(-0.75 + i * 0.5, 0.25 + k * 0.45, 0, 0.17, 3.4, k ? '#5c6150' : '#51563f', 10, 'z');
  r.box(0, 0, 0, 2.1, 0.14, 2.6, '#33352b');
  const m = s.mesh(r, [0, 2.35, -1.5], { to: v.o });
  const men = [[-5, 7], [5, 6.5], [4.6, -7]].map(([a, b]) => s.man(x + a, z + b, { yaw: R() * 6 }));
  return { v, x, y, z, up: (k) => (m.rotation.x = -0.75 * clamp(k, 0, 1)), goes: () => goes(S, { x, y, z, yaw }, roof, wall, men) };
}
// It goes: what is in the rack goes one after another, the roof is thrown off and lies over the wall, and it burns until the end
function goes(S, k, roof, wall, men) {
  const s = S.stage,
    F = S.G.fx,
    P = [[0.3, 0, -2, 0.7], [0.62, 0.6, 1, 1], [1.05, -0.8, -3.4, 0.6], [1.7, 0.4, 2.6, 0.8]],
    a = Math.sin(k.yaw),
    b = Math.cos(k.yaw);
  let t = 0,
    e = 0,
    v = 9;
  wall.visible = false;
  for (const o of men) (o.m || o).hide = true; // nobody stands there afterwards, and nobody lies there
  s.fireball(k.x, k.y + 2.4, k.z, 1.5);
  s.burn(k.x, k.z, 2.1, k.y + 1.6, 1e9, 20);
  s.burn(k.x + a * 3.4, k.z + b * 3.4, 1.2, k.y + 0.7, 1e9, 12);
  S.fires.push([k.x, k.y + 1.5, k.z, 2.6]);
  s.moves.push((dt) => {
    t += dt;
    while (P[0] && t > P[0][0]) {
      const [, x, z, n] = P.shift(),
        c = [k.x + b * x + a * z, k.y + 2.2, k.z - a * x + b * z];
      s.fireball(...c, n);
      S.G.snd.boom(Math.hypot(c[0] - S.G.cam.position.x, c[2] - S.G.cam.position.z), n);
      for (let i = 0; i < 9; i++) F.emit(...c, rr(-9, 9), rr(8, 24), rr(-9, 9), 0.09, 0.04, rr(0.5, 1.5), [12, 6, 2], [4, 1, 0.2], 1, { add: 1, g: 8, drag: 0.6, wind: 0, fade: 0 });
    }
    // up, over and down on the far side
    if (e < 1.35 || v > 0) {
      v -= 14 * dt;
      e = Math.min(1.35, e + dt * 0.9);
      roof.position.y = Math.max(k.y + 2.6, roof.position.y + v * dt);
      roof.position.x -= b * 3.4 * dt;
      roof.position.z += a * 3.4 * dt;
      roof.rotation.z = e * 0.75;
      roof.rotation.x = e * 0.1;
    } else if (roof.position.y > k.y + 2.6) (v -= 14 * dt), (roof.position.y = Math.max(k.y + 2.6, roof.position.y + v * dt));
    return S.over;
  });
}
