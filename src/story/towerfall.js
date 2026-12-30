// High Rise: the way out of the twenty-fourth floor while the tower gives way, the light in the market, and the wind along the wall.
//
// The way out. The last drone stands at the back of the floor. The way there is shut from the start by what has already come down, and the only
// way on is round two corners to the windows in front. Nothing in here runs on a clock: the ceiling comes down behind the drone as far back as
// the drone has come, so whoever is quick has it as close behind as whoever is slow. When he is near enough to choose his window, the floors
// above come down in front of exactly that one, and tear the wall beside him open. Everything that falls can be hit, and where it lies it is solid.
import * as T from 'three';
import { clamp, Geo } from '../util.js';
import { rr, R } from './stage.js';
import { doors, front, STUCK, FH, TOP, ROOF, DECK, BACK, WIDE, HALF, DROPS } from './towerhouse.js';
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
  // and day through the doors on every floor: a bar with hard edges on the wall across, and a trace of it in the air
  const H = S.h,
    quad = (c, k) => {
      for (const i of [0, 1, 2, 0, 2, 3]) p.push(...H.w(...c[i])), u.push([0, 1, 1, 0][i], [0.78, 0.78, 0, 0][i], k);
    };
  for (let f = 1; f < 23; f++)
    for (const s of [1, 2, 3, 'l', 'r'])
      for (const [a, b, y] of doors(f, s).slice(0, 1)) {
        const to = s === 1 || s === 'l' ? -4.27 : s === 2 ? (f % 2 ? 4.27 : -4.27) : 4.27,
          z0 = s === 2 ? -2.2 : a,
          z1 = s === 2 ? 1.1 : b,
          t = y + (s === 2 ? 1.5 : 0.9),
          l = -0.7;
        quad([[to, t, z0], [to, t + l, z1], [to, t + l - 1.1, z1], [to, t - 1.1, z0]], 3);
        if (s === 2) quad([[a, y + 1.6, -4.4], [b, y + 1.6, -4.4], [to * 0.98, t - 1, z1], [to * 0.98, t - 0.6, z0]], 1.3);
        else quad([[-to, y + 1.7, a], [-to, y + 1.7, b], [to, t + l - 1, b], [to, t - 1, a]], 1.3);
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
      fragmentShader: 'varying vec3 u; varying float d; void main(){ float a=1.-abs(u.x*2.-1.); a=smoothstep(0.,.7,a)*smoothstep(0.,.3,u.y)*smoothstep(1.,.8,u.y); gl_FragColor=vec4(u.z>2.?vec3(.17,.14,.095)*(.25+.75*u.y/.78)*smoothstep(0.,.08,.5-abs(u.x-.5))*smoothstep(75.,12.,d):vec3(.05,.045,.034)*a*u.z*smoothstep(.6,5.,d)*(u.z>1.?.26*smoothstep(26.,8.,d):1.),1.); }',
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
    in_ = Math.abs(p[0]) < 4.6 && Math.abs(p[2]) < HALF, // in the shaft
    near = in_ ? 1 : clamp(1 - (Math.max(Math.abs(p[0]), Math.abs(p[2])) - HALF - 1) / 9, 0, 1);
  if (vy < 6 || p[1] > 100 || S.down) return void (S.flr = null);
  G.snd.gale = 1 + clamp((vy - 6) / 20, 0, 1) * (0.5 + near * 0.9);
  const f = Math.floor(p[1] / FH);
  if (S.flr !== null && f !== S.flr && near > 0.15) G.snd.burst(2, 1, 420 + vy * 46, 0.1, near * clamp(vy / 28, 0, 1.2) ** (in_ ? 1.2 : 2) * (in_ ? 1.5 : 1.1), 'bandpass');
  S.flr = f;
}

// ---- the big lift that comes down the shaft behind him ----
// It hangs over the door on what is left of its cables, and goes when he goes over the edge. So nobody can sink down here slowly: with the
// throttle shut one falls away from it, and whoever brakes or hovers has it on top of him. It never comes closer than its own weight brings it,
// and it never falls so far behind that it cannot be heard.
export const LIFT = {
  hang: 1.4, // seconds from he is over the edge until it lets go
  level: 0.6, // and longer for a drone that keeps itself level, it falls slower
  top: 25.4 * FH, // where it hangs
  g: 9.8,
  max: 26,
  back: 17, // never further behind than this, in metres, when he falls as he should
  size: [7.4, 3, 4.6],
};
export function plunge(S) {
  const h = S.h,
    st = S.stage,
    G = S.G,
    [W, H, D] = LIFT.size,
    at = (x, y, z) => [...h.w(x, y, z), h.yaw],
    car = new Geo().at(0, 0, 0);
  car.box(0, -H / 2 + 0.15, 0, W, 0.3, D, '#6f6a5e').box(0, H / 2 - 0.12, 0, W, 0.24, D, '#5d594f');
  for (const x of [-1, 1]) for (const z of [-1, 0, 1]) car.box((x * (W - 0.24)) / 2, 0, (z * (D - 0.24)) / 2, 0.24, H, 0.24, '#b9862b');
  for (const x of [-1, 1]) car.box((x * (W - 0.1)) / 2, 0, 0, 0.08, H - 0.5, D - 0.4, '#7b8078');
  car.box(0, 0, -D / 2 + 0.06, W - 0.4, H - 0.5, 0.08, '#6b706a').box(0, H / 2 + 0.25, 0, 1.4, 0.5, 1, '#3b3d3a').box(0, -H / 2 - 0.1, 0, W, 0.2, 0.3, '#b9862b').box(0, -H / 2 - 0.1, D / 2 - 0.2, W, 0.2, 0.3, '#b9862b');
  for (const x of [-0.5, 0, 0.5]) car.box(x, H / 2 + 2.2, 0, 0.07, 3.8, 0.07, '#23221f');
  const big = st.mesh(car, at(0, LIFT.top, -1.7)),
    bulb = new T.Mesh(new T.BoxGeometry(1.6, 0.08, 0.3), new T.MeshBasicMaterial({ color: new T.Color(3.2, 1.1, 0.4) }));
  bulb.position.set(0, -H / 2 - 0.02, 0.9);
  big.add(bulb);
  // what is stuck further down
  const L = STUCK,
    small = new Geo().at(0, 0, 0),
    slab = new Geo().at(0, 0, 0),
    beam = new Geo().at(0, 0, 0);
  small.box(0, 0, 0, 2.9, 2.7, 2.9, '#7b8078').box(0, 1.42, 0, 3.1, 0.16, 3.1, '#c08a2c').box(0, -1.3, 1.46, 2.9, 0.12, 0.06, '#c08a2c');
  for (const q of [-0.4, 0, 0.4]) small.box(q, 5, 0, 0.07, 7.2, 0.07, '#23221f');
  slab.box(0, 0, 0, 3.6, 0.32, 5, '#8f8b81');
  for (let i = 0; i < 7; i++) slab.box(-1.9, 0.02 - (i % 3) * 0.05, -2.2 + i * 0.7, 0.5, 0.05, 0.05, '#5a3a29').box(1.8, 0.7, -2.2 + i * 0.7, 0.05, 1.4, 0.05, '#5a3a29');
  beam.box(0, 0, 0, 8.6, 0.5, 0.4, '#a34a34');
  for (let i = 0; i < 4; i++) beam.box(-3 + i * 2, 0, 0, 0.5, 0.52, 0.42, '#d8a63a');
  const junk = [
    { g: small, p: L.lift, b: [2.9, 2.8, 2.9] },
    { g: slab, p: L.slab, b: [3.6, 0.8, 5], roll: 0.16 },
    { g: beam, p: L.beam, b: [8.6, 0.5, 0.4] },
  ].map((o) => ({ ...o, m: st.mesh(o.g, at(...o.p)) }));
  let n = null,
    T0 = -1,
    y = 0,
    v = 0,
    z = 0,
    jolt = 0,
    beat = 0,
    wreck = 0,
    out = 0,
    c = 0;
  const reset = () => {
    n = G.sent;
    T0 = -1;
    y = LIFT.top;
    v = jolt = beat = wreck = out = 0;
    z = -1.7;
    big.visible = true;
    big.rotation.x = big.rotation.z = 0;
    for (const o of junk) {
      if (o.c) st.drop(o.c);
      const w = h.w(...o.p);
      o.c = st.solid(w[0], w[1] - o.b[1] / 2, w[2], ...o.b, h.yaw);
      S.cols.push(o.c);
      o.m.visible = true;
      o.v = 0;
      o.m.position.set(...w);
      o.m.rotation.z = o.roll || 0;
    }
  };
  reset();
  const sparks = (p, k, dn) => {
    for (let i = 0; i < k; i++) S.fx.emit(...h.w(...p()), rr(-3, 3), dn + rr(-7, 0), rr(-3, 3), rr(0.04, 0.1), 0.03, rr(0.5, 1.3), [3, 1.7, 0.5], [1.2, 0.3, 0.05], 1, { g: 9, drag: 0.15, wind: 0 });
  };
  S.near30 = () => ((y = Math.min(y, 30)), (T0 = Math.max(T0, 9))); // for the camera that waits for it down there
  return (dt) => {
    if (S.down) return void (big.visible = false);
    const q = G.q,
      fly = !q.dead && !G.lost && !G.ops.launch.hold && !(G.ops.launch.air > 0);
    if (fly && n !== G.sent) reset();
    const p = local(h, q.p),
      well = Math.abs(p[0]) < 4.6 && p[2] > -4.5 && p[2] < HALF;
    if (T0 < 0) {
      if (!fly || !well || p[2] < -3.7 || p[1] > Y + 3.4) return;
      T0 = 0;
      S.note('the lift goes');
      S.snd.snap(...h.w(0, LIFT.top, -2));
      sparks(() => [rr(-1, 1), LIFT.top + 1, -1.7], 14, 0);
    }
    T0 += dt;
    if (wreck) return;
    if (T0 < LIFT.hang + (G.mode === 'acro' ? 0 : LIFT.level)) {
      // one cable after the other
      jolt -= dt;
      if (jolt <= 0) {
        jolt = 0.45;
        c = c ? 0 : 1;
        y -= 0.22;
        big.rotation.z = (c ? 1 : -1) * 0.035 * (1 + T0);
        S.snd.snap(...h.w(0, LIFT.top, -2));
        S.snd.creak(...h.w(0, LIFT.top, -2), 1.3);
        sparks(() => [rr(-3, 3), y - 1.5, rr(-3, 1)], 16, -9);
      }
      big.position.set(...h.w(0, y, z));
      return;
    }
    v = Math.min(LIFT.max, v + LIFT.g * dt);
    if (fly && well && y - p[1] > LIFT.back) y += (p[1] + LIFT.back - y) * Math.min(1, 2.2 * dt);
    y -= v * dt;
    // it tumbles forward in the shaft like everything that falls in here
    const f = Math.max(0, Math.floor(y / FH)),
      far = Math.min(front(f), HALF - 0.6) - D / 2;
    z += clamp(clamp(well ? p[2] : z, -4.3 + D / 2, Math.max(-4.3 + D / 2, far)) - z, -7 * dt, 7 * dt);
    big.position.set(...h.w(0, y, z));
    big.rotation.x = Math.sin(T0 * 3.1) * 0.09;
    big.rotation.z = Math.sin(T0 * 4.3) * 0.045;
    for (const o of junk)
      if (!o.v && y - H / 2 < o.p[1]) {
        o.v = 1;
        st.drop(o.c);
        S.snd.clank(...h.w(...o.p), 2.2);
        sparks(() => [o.p[0] + rr(-1.5, 1.5), o.p[1], o.p[2] + rr(-1.5, 1.5)], 18, -v);
        dust(S, h.w(...o.p), 1, 5);
      } else if (o.v) {
        o.m.position.y = h.w(0, y - H / 2 - 0.6, 0)[1];
        o.m.rotation.z += dt * 0.7;
      }
    const gap = y - H / 2 - p[1];
    if ((beat -= dt) < 0) {
      // it screams along the rails, louder the closer it is, and throws iron down past him
      beat = 0.07;
      const k = clamp(1.5 - gap / 26, 0.25, 1.4);
      const w = h.w(0, y, z);
      if (R() < 0.5) S.snd.tone(...w, rr(900, 1500), rr(500, 800), 0.16, 0.34 * k, 'sawtooth', rr(20, 40), 60);
      if (R() < 0.35) S.snd.creak(...w, 0.9 * k);
      if (R() < 0.3) S.snd.clank(...w, 0.8 * k);
      G.snd.burst(Math.max(1, Math.abs(gap)), 1, 90 + v * 4, 0.16, k * 0.9, 'lowpass');
      sparks(() => [(R() < 0.5 ? -1 : 1) * 4, y - 1.4, rr(-3, 3) + z], 5, -v * 1.35);
      for (let i = 0; i < 2; i++) {
        const b = h.w(rr(-3.4, 3.4), y - 2, z + rr(-2, 2));
        S.fx.emit(...b, rr(-1, 1), -v * rr(1.2, 1.6), rr(-1, 1), rr(0.06, 0.2), 0.06, rr(0.8, 1.5), [0.16, 0.14, 0.12], [0.12, 0.1, 0.09], 1, { g: 9, drag: 0.02, wind: 0 });
      }
      if (fly && well && gap < 9) G.threats.kick(rr(-0.4, 0.4) * k, rr(-0.4, 0.4) * k);
    }
    // what it hits, it hits
    if (!q.dead && Math.abs(p[0]) < W / 2 + 0.15 && Math.abs(p[2] - z) < D / 2 + 0.15 && gap < 0.15 && gap > -H - 0.2) {
      S.caught = G.sent;
      S.note('caught by the lift');
      G.lose('crash');
    }
    if (y > H / 2 + 0.2) return;
    // the lobby
    wreck = 1;
    y = H / 2 - 0.1;
    big.position.set(...h.w(0, y, z));
    big.rotation.x = 0.16;
    big.rotation.z = -0.07;
    const w = h.w(0, 1, z);
    S.fx.blast(...h.w(0, 1.4, Math.min(z, 6)), 1.2);
    S.snd.cannon(...w, 0.9);
    S.snd.clank(...w, 3);
    S.snd.low();
    for (let i = 0; i < 24; i++) {
      // out through the front, after him
      const k = rr(0.16, 0.3),
        b = h.w(rr(-5, 5), rr(0.4, 9), rr(6, 14)),
        d = h.w(rr(-0.4, 0.4), 0, 1),
        o0 = h.w(0, 0, 0),
        sp = rr(4, 14);
      S.fx.emit(...b, (d[0] - o0[0]) * sp, rr(0, 4), (d[2] - o0[2]) * sp, rr(1, 2), rr(3, 5.5), rr(1.2, 2.6), [k, k * 0.94, k * 0.85], [k * 1.25, k * 1.18, k * 1.08], 0.6, { drag: 1.1, g: 0.02, wind: 0.4, fade: 0.05 });
    }
    sparks(() => [rr(-4, 4), rr(0.5, 4), 13], 40, 3);
    if (!q.dead) G.threats.kick(rr(-0.6, 0.6), rr(-0.6, 0.6));
    S.note('the lift is down');
  };
}

// ---- eyes that get used to the dark ----
// In the shaft the camera opens up. When it comes out into the day everything is white for half a second.
export function eyes(S, dt) {
  const W = S.G.world,
    p = local(S.h, S.G.q.p),
    dark = S.ph === 'drop' && flyingIn(S) && Math.abs(p[0]) < 4.6 && p[2] > -4.4 && p[2] < 13 && p[1] < Y + 1 && !S.down;
  S.eye = (S.eye || 1) + ((dark ? 1.55 : 1) - (S.eye || 1)) * Math.min(1, dt / (dark ? 0.7 : 0.22));
  if (S.ph !== 'drop') S.eye = 1;
  W.exposure = (S.eye0 ||= W.exposure) * S.eye;
  // dust hangs in the tear
  if (S.wasIn && !dark && flyingIn(S) && p[2] >= 13) for (let i = 0; i < 7; i++) S.fx.emit(...S.h.w(p[0] + rr(-3, 3), p[1] + rr(-3, 2), rr(14, 18)), rr(-1, 1), rr(-0.5, 0.5), rr(-1, 1), 0.8, rr(2, 3.4), rr(0.6, 1.2), [0.5, 0.47, 0.42], [0.5, 0.47, 0.42], 0.3, { drag: 1, g: 0, wind: 0.3, fade: 0.1 });
  S.wasIn = dark;
}
const flyingIn = (S) => !S.G.q.dead && !S.G.lost && !S.G.ops.launch.hold;
