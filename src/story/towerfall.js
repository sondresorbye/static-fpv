// High Rise: the way out of the twenty-fourth floor while the tower gives way, the light in the market, and the wind along the wall.
//
// The way out. The last drone stands at the back of the floor. The way there is shut from the start by what has already come down, and the only
// way on is round two corners to the windows in front. Nothing in here runs on a clock: the ceiling comes down behind the drone as far back as
// the drone has come, so whoever is quick has it as close behind as whoever is slow. When he is near enough to choose his window, the floors
// above come down in front of exactly that one, and tear the wall beside him open. Everything that falls can be hit, and where it lies it is solid.
import * as T from 'three';
import { clamp, Geo } from '../util.js';
import { rr, R } from './stage.js';
import { doors, FH, TOP, ROOF, DECK, BACK, WIDE, HALF, DROPS } from './towerhouse.js';
const Y = TOP * FH,
  TALL = FH - 0.3;
export const START = [8.6, Y + 1.75, -9.6];
export const RUN = {
  pace: 6.2, // m/s: how fast the ceiling comes after him at the least
  back: 7, // and never further behind him than this, in metres
  see: 1.6, // seconds before he is there that his window goes
};
function dust(S, p, k, n) {
  for (let i = 0; i < n; i++) {
    const a = R() * 6.28,
      s = rr(1, 7) * k,
      c = rr(0.13, 0.22);
    S.fx.emit(p[0] + rr(-1.6, 1.6), p[1] + rr(0, 1.4), p[2] + rr(-1.6, 1.6), Math.cos(a) * s, rr(0.2, 1.6), Math.sin(a) * s, 0.8 * k, rr(2.4, 4.4) * k, rr(1.2, 3), [c, c * 0.94, c * 0.85], [c * 1.1, c * 1.04, c * 0.95], 0.6, { drag: 1.6, g: 0.05, wind: 0.2, fade: 0.05 });
  }
}
export function escape(S, o) {
  const h = S.h,
    st = S.stage,
    G = S.G,
    all = S.fallen.meshes,
    part = (k) => all.filter((m) => m.part === k),
    hard = (x, y, z, w, t, d) => {
      const c = st.solid(...h.w(x, Y + y, z), w, t, d, h.yaw);
      S.cols.push(c);
      return c;
    };
  // ---- what is shut from the start: the windows at the back, the way round the other side, and both holes on the way ----
  hard(0, 0, -13.1, 27.6, TALL, 0.7);
  for (const [z, w] of [[-11.3, 4.4], [-6.6, 4.6], [-2, 4.2]]) hard(-13.2, 0, z, 0.7, TALL, w);
  hard(9.2, 0, -5.9, 9.4, TALL, 1.6);
  hard(0, 0, -5.2, 5.8, TALL, 1.1);
  hard(-9.4, TALL, -8.6, 6.9, 0.34, 6.9);
  hard(-9.6, -0.13, -1.5, 6.4, 0.3, 6.6);
  for (const m of all) {
    m.visible = true;
    st.g.add(m);
  }
  // turned about a point and moved down
  const Q4 = new T.Quaternion(),
    ax = new T.Vector3(),
    P = new T.Vector3(),
    move = (l, p, a, down, along) => {
      const w = h.w(...p);
      ax.set(along ? h.s : h.c, 0, along ? h.c : -h.s);
      Q4.setFromAxisAngle(ax, a);
      P.set(-w[0], -w[1], -w[2]).applyQuaternion(Q4);
      for (const m of l) {
        m.quaternion.copy(Q4);
        m.position.set(w[0] + P.x, w[1] + P.y + down, w[2] + P.z);
        m.updateMatrix();
      }
    },
    drops = DROPS.map((d, i) => ({ ...d, y: TALL + 0.1, v: 0, l: part(i), tilt: (i % 2 ? 1 : -1) * 0.07 })),
    wall = drops.pop(),
    side = part('side'),
    sideCol = hard(-13.3, 0, 2.45, 0.5, TALL, 4.5);
  wall.v = 2;
  wall.tilt = 0;
  for (const d of [...drops, wall]) move(d.l, [d.x, Y, d.z], 0, d.y);
  move(side, [-13.3, Y, 2.45], 0, 0, 1);
  let c = -3,
    on = 0,
    air = 0,
    out = 0,
    shut = 0,
    tip = 0,
    knock = 0,
    low = 0,
    far = 0,
    gone = 0;
  const land = (d, dt, p) => {
    if (!d.go || d.done) return;
    d.v += 13 * dt;
    d.y = Math.max(0, d.y - d.v * dt);
    move(d.l, [d.x, Y, d.z], d.tilt * Math.sin(Math.min(1, d.y / TALL) * 3.14), d.y);
    // whoever is under it, or in it
    if (p && !G.q.dead && Math.abs(p[0] - d.x) < d.w / 2 && Math.abs(p[2] - d.z) < d.d / 2 && p[1] - Y > d.y - 0.1 && p[1] - Y < d.y + d.h) G.lose('crash');
    if (d.y > 0) return;
    d.done = 1;
    hard(d.x, 0, d.z, d.w, d.h, d.d);
    const w = h.w(d.x, Y + 0.6, d.z);
    dust(S, w, 1.2, d === wall ? 6 : 12);
    S.snd.thunk(...w);
    S.snd.low();
    o.shake(1.2);
  };
  return (dt) => {
    if (gone) return;
    const q = G.q,
      up = !q.dead && !G.lost && !G.ops.launch.hold && !(G.ops.launch.air > 0) && S.up24, // air: it still holds itself up, he has not touched the throttle
      p = up ? [...local(h, q.p)] : null;
    if (S.down) {
      // the house goes, and all this with it, inside the dust
      gone = 1;
      for (const m of all) m.visible = false;
      return;
    }
    if (p) {
      const in_ = Math.abs(p[0]) < HALF + 0.3 && Math.abs(p[2]) < HALF + 0.3,
        s = clamp(9 - p[0], 0, 18.2) + (p[0] < -4.7 ? Math.max(0, p[2] + 9.5) : 0);
      far = s;
      air += dt;
      if (!on && (s > 1.8 || air > 3)) on = 1;
      if (on && !out) c = Math.max(c + RUN.pace * o.haste * dt, s - RUN.back);
      const vz = q.v[0] * h.s + q.v[2] * h.c;
      if (!shut && p[0] < -4.7 && p[2] < 6 && (6.4 - p[2]) / Math.max(4, vz) < RUN.see) {
        shut = 1;
        wall.go = 1;
        o.say();
      }
      if (!in_ && !out) (out = 0.001), S.note('out of the tower');
    } else if (air && !out) out = 0.001; // he did not make it
    if (out) {
      out += dt;
      if (out > 0.4) return o.down();
    }
    if (c > 36) return o.down();
    for (const d of drops) if (d.a ? far > d.a : c > d.s - 1.2) d.go = 1;
    for (const d of drops) land(d, dt, p);
    land(wall, dt, p);
    if (wall.done && !tip) (tip = 0.02), dust(S, h.w(-9.2, Y + 0.4, 6.4), 1.1, 6);
    if (tip && tip < 9) {
      tip += (0.8 + tip * 5.5) * dt;
      if (tip > 1.3) low -= (tip - 1.3) * 16 * dt;
      move(side, [-13.3, Y, 2.45], Math.min(2.2, tip), low, 1);
      if (tip > 0.2) S.open = 1; // now it can be seen that it goes
      if (tip > 0.45 && sideCol.y1 > 0) st.drop(sideCol), S.snd.creak(...h.w(-13, Y + 1, 2.4), 1.4);
      if (tip > 8) for (const m of side) m.visible = false;
    }
    if (!on || out) return;
    // the dust that comes after him, and what trickles down ahead
    const a = c < 18 ? [9 - c, 0, -9.4] : [-9.2, 0, c - 27.7];
    if (c > -2 && (knock -= dt) < 0) {
      knock = 0.06;
      for (let i = 0; i < 2; i++) {
        const w = h.w(a[0] + rr(-1.5, 1.5), Y + rr(0.2, 3), a[2] + rr(-3, 3)),
          k = rr(0.12, 0.2),
          f = c < 18 ? h.w(-1, 0, 0) : h.w(0, 0, 1),
          z = h.w(0, 0, 0);
        S.fx.emit(...w, (f[0] - z[0]) * rr(3, 8), rr(-0.3, 0.6), (f[2] - z[2]) * rr(3, 8), 1, rr(3, 5), rr(1, 2), [k, k * 0.94, k * 0.85], [k * 1.2, k * 1.12, k], 0.62, { drag: 1.1, g: 0, wind: 0, fade: 0.08 });
      }
      if (R() < 0.12) o.shake(0.8);
    }
  };
}
const local = (h, p) => {
  const x = p[0] - h.x,
    z = p[2] - h.z;
  return [x * h.c - z * h.s, p[1] - h.y, x * h.s + z * h.c];
};

// ---- the market: the sun through both holes, and a lamp that swings by the door ----
export function light(S) {
  const M = S.mk,
    d = S.sky.sun0,
    p = [],
    u = [],
    X = -(d.x / d.y),
    Z = -(d.z / d.y);
  for (const [x, z, w, y0] of [[0, 0, WIDE, 0], [0.3, BACK, WIDE + 0.2, DECK]])
    for (let k = 0; k < 8; k++) {
      // four sheets each way across the hole, down along the sun to the floor
      const t = ((k % 4) + 0.5) / 2 - 1,
        [a, b] = k < 4 ? [[x + t * w, z - w], [x + t * w, z + w]] : [[x - w, z + t * w], [x + w, z + t * w]],
        A = M.w(a[0], ROOF + 1.2, a[1]),
        B = M.w(b[0], ROOF + 1.2, b[1]),
        h = ROOF + 1.2 - y0,
        q = [[...A, 0, 1], [...B, 1, 1], [B[0] + X * h, B[1] - h, B[2] + Z * h, 1, 0], [A[0] + X * h, A[1] - h, A[2] + Z * h, 0, 0]];
      for (const i of [0, 1, 2, 0, 2, 3]) p.push(q[i][0], q[i][1], q[i][2]), u.push(q[i][3], q[i][4], 0.55 + ((k * 7) % 5) * 0.12);
    }
  // and day through the doors on every floor, across the shaft and down
  const H = S.h;
  for (let f = 1; f < 23; f++)
    for (const s of [1, 2, 3])
      for (const [a, b, y] of doors(f, s))
        for (const e of [0.25, 0.75]) {
          const c = s === 2 ? [[a, -4.5], [b, -4.5], [0, 7.4]] : [[s === 1 ? 4.5 : -4.5, a], [s === 1 ? 4.5 : -4.5, b], [s === 1 ? -7 : 7, 0]],
            y0 = y + 0.4 + 2.2 * e,
            q = [[...H.w(c[0][0], y0, c[0][1]), 0, 0.78], [...H.w(c[1][0], y0, c[1][1]), 1, 0.78], [...H.w(c[1][0] + c[2][0], y0 - 3.4, c[1][1] + c[2][1]), 1, 0], [...H.w(c[0][0] + c[2][0], y0 - 3.4, c[0][1] + c[2][1]), 0, 0]];
          for (const i of [0, 1, 2, 0, 2, 3]) p.push(q[i][0], q[i][1], q[i][2]), u.push(q[i][3], q[i][4], 1.3);
        }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv3', new T.Float32BufferAttribute(u, 3));
  g.computeBoundingSphere();
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: 'attribute vec3 uv3; varying vec3 u; varying float d; void main(){ u=uv3; vec4 p=modelViewMatrix*vec4(position,1.); d=-p.z; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec3 u; varying float d; void main(){ float a=1.-abs(u.x*2.-1.); a=smoothstep(0.,.7,a)*smoothstep(0.,.3,u.y)*smoothstep(1.,.8,u.y); gl_FragColor=vec4(vec3(.05,.045,.034)*a*u.z*smoothstep(.6,5.,d)*(u.z>1.?.42*smoothstep(24.,6.,d):1.),1.); }',
    }),
  );
  m.renderOrder = 5;
  S.stage.g.add(m);
  // the lamp, on a long cable over the way to the door
  const at = M.w(3.6, ROOF - 0.1, -20.4),
    cage = S.stage.mesh(new Geo().at(0, 0, 0).box(0, -1.3, 0, 0.03, 2.6, 0.03, '#1b1917').box(0, -2.66, 0, 0.62, 0.2, 0.62, '#3d5a48', 0.5, 0.5), [...at, M.yaw]),
    bulb = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(5, 3.6, 1.8) }));
  bulb.position.y = -2.8;
  cage.add(bulb);
  return () => {
    cage.rotation.x = Math.sin(S.t * 1.9) * 0.2;
    cage.rotation.z = Math.sin(S.t * 1.52 + 1) * 0.26;
    const c = S.G.cam.position,
      q = local(M, [c.x, c.y, c.z]);
    if (Math.abs(q[0]) > 9 || q[2] > 8 || q[2] < -36 || R() > 0.3) return;
    // motes in the light
    const b = R() < 0.5,
      w = M.w((b ? 0.3 : 0) + rr(-3, 3), rr(b ? DECK : 0.4, ROOF), (b ? BACK : 0) + rr(-3, 3));
    S.fx.emit(...w, rr(-0.2, 0.2), rr(-0.3, 0.1), rr(-0.2, 0.2), 0.05, rr(0.05, 0.4), rr(1.5, 3), [0.8, 0.74, 0.6], [0.8, 0.74, 0.6], 0.3, { drag: 0.5, g: 0, wind: 0.1, fade: 0.3 });
  };
}

// ---- falling along the wall: every floor goes past with a sound of its own, and the wind rises ----
export function rush(S) {
  const G = S.G,
    p = local(S.h, G.q.p),
    vy = -G.q.v[1],
    in_ = Math.max(Math.abs(p[0]), Math.abs(p[2])) < HALF, // in the shaft
    near = in_ ? 1 : clamp(1 - (Math.max(Math.abs(p[0]), Math.abs(p[2])) - HALF - 1) / 9, 0, 1);
  if (vy < 6 || p[1] > 100 || S.down) return void (S.flr = null);
  G.snd.gale = 1 + clamp((vy - 6) / 20, 0, 1) * (0.5 + near * 0.9);
  const f = Math.floor(p[1] / FH);
  if (S.flr !== null && f !== S.flr && near > 0.15) G.snd.burst(2, 1, 420 + vy * 46, 0.1, near * clamp(vy / 28, 0, 1.2) ** 2 * 1.1, 'bandpass');
  S.flr = f;
}
