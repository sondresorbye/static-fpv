// Things built for a scene, and how they come down: poles with wires, fuel tanks, a water tower, sandbags, drums.
// Every function takes the stage first and returns what the scene needs to use it.
import * as T from 'three';
import { clamp, Geo } from '../util.js';
import { rr, R } from './stage.js';
import { TYPES } from '../units.js';
const BAG = ['#75694c', '#6a5f45', '#7d7156'],
  V = new T.Vector3();

// ---- wires ----
// A hanging wire of n points. a and b give the ends, and either end can be let go.
export function wire(st, a, b, sag = 1.2, n = 11) {
  const p = [],
    A = a(),
    B = b(),
    L = (Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) * 1.012) / (n - 1);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1),
      q = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t];
    p.push({ p: q, o: q.slice() });
  }
  const g = new T.BufferGeometry(),
    at = new T.BufferAttribute(new Float32Array(n * 3), 3),
    line = new T.Line(g, new T.LineBasicMaterial({ color: 0x1b1917 }));
  g.setAttribute('position', at);
  line.frustumCulled = false;
  st.g.add(line);
  const w = { a, b, p, live: false, still: 0 };
  const draw = () => {
    p.forEach((q, i) => at.setXYZ(i, ...q.p));
    at.needsUpdate = true;
  };
  draw();
  w.cut = (end) => {
    w[end] = null;
    w.wake();
  };
  w.wake = () => {
    if (w.live) return;
    w.live = true;
    let t = 0;
    st.moves.push((dt) => {
      t += dt;
      const h = Math.min(dt, 1 / 30);
      for (const q of p)
        for (let i = 0; i < 3; i++) {
          const v = (q.p[i] - q.o[i]) * 0.988;
          q.o[i] = q.p[i];
          q.p[i] += v - (i === 1 ? 9.8 * h * h : 0);
        }
      for (let k = 0; k < 9; k++) {
        if (w.a) p[0].p = w.a().slice();
        if (w.b) p[n - 1].p = w.b().slice();
        for (let i = 1; i < n; i++) {
          const u = p[i - 1].p,
            v = p[i].p,
            d = Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]) || 1e-4,
            e = (d - L) / d / 2;
          if (d < L) continue;
          for (let j = 0; j < 3; j++) {
            const x = (v[j] - u[j]) * e;
            u[j] += x;
            v[j] -= x;
          }
        }
      }
      for (const q of p) {
        const y = st.h(q.p[0], q.p[2]) + 0.05;
        if (q.p[1] < y) {
          q.p[1] = y;
          for (const i of [0, 2]) q.o[i] = q.p[i];
        }
      }
      draw();
      return t > 14;
    });
  };
  return w;
}
// Something tall on a foot that tips over. Returns {tip, mesh, fall(yaw, o)}. yaw: the way it falls, 0 is south.
function tipper(st, x, z, edge) {
  const y = st.h(x, z) - 0.2,
    foot = new T.Group(),
    tip = new T.Group(),
    turn = new T.Group();
  foot.position.set(x, y, z);
  foot.add(tip);
  tip.add(turn);
  st.g.add(foot);
  const o = { x, y, z, foot, tip, turn, a: 0, w: 0, yaw: 0, down: false };
  // where a point of it is now, from its own coordinates
  o.at = (p) => {
    V.set(...p);
    turn.localToWorld(V);
    return [V.x, V.y, V.z];
  };
  o.fall = (yaw, q = {}) => {
    if (o.down) return;
    o.down = true;
    foot.rotation.y = yaw;
    turn.rotation.y = -yaw;
    foot.position.set(x + Math.sin(yaw) * edge, y, z + Math.cos(yaw) * edge);
    turn.position.set(0, 0, -edge);
    o.a = q.from ?? 0.02;
    let t = 0;
    const lim = q.stop ?? 1.5;
    st.moves.push((dt) => {
      t += dt;
      if (t < (q.lean || 0)) {
        // a leg gives, it stands for a moment longer
        o.a += dt * (0.035 + 0.02 * Math.sin(t * 9));
      } else {
        o.w += ((9.8 / (q.h || 8)) * 1.35 * Math.sin(o.a) + 0.05) * dt;
        o.a += o.w * dt;
      }
      if (o.a >= lim) {
        o.a = lim;
        tip.rotation.x = lim;
        foot.updateMatrixWorld(true);
        q.land && q.land(o);
        return true;
      }
      tip.rotation.x = o.a;
      foot.updateMatrixWorld(true);
      q.each && q.each(o, dt);
      return false;
    });
  };
  foot.updateMatrixWorld(true);
  return o;
}

// ---- power poles ----
// pts: [x, z]. Two wires between them. Returns the poles: pole.fall(yaw) brings it and its wires down.
export function poles(st, pts, o = {}) {
  const H = o.h || 8.6,
    P = pts.map(([x, z], i) => {
      const n = pts[Math.min(i + 1, pts.length - 1)],
        l = pts[Math.max(0, i - 1)],
        a = Math.atan2(n[0] - l[0], n[1] - l[1]),
        q = tipper(st, x, z, 0.1),
        c = Math.cos(a),
        s = Math.sin(a);
      const g = new Geo().at(0, 0, 0, a);
      g.box(0, H / 2, 0, 0.25, H, 0.25, '#6d6353', 0.8, 0.8).box(0, H - 0.6, 0, 2.0, 0.15, 0.15, '#6d6353');
      for (const e of [-0.85, 0.85]) g.cyl(e, H - 0.42, 0, 0.05, 0.22, '#c9c6b8', 6);
      st.mesh(g, [0, 0, 0], { to: q.turn });
      q.col = st.solid(x, q.y, z, 0.3, H, 0.3);
      q.top = (e) => q.at([e * c, H - 0.32, -e * s]);
      return q;
    });
  const W = [];
  for (let i = 1; i < P.length; i++)
    for (const e of [-0.85, 0.85]) {
      const w = wire(st, () => P[i - 1].top(e), () => P[i].top(e), 1.1);
      w.i = i;
      w.e = e;
      W.push(w);
    }
  P.forEach((q, i) => {
    const fall = q.fall;
    q.fall = (yaw, f = {}) => {
      st.drop(q.col);
      for (const w of W) if (w.i === i || w.i === i + 1) w.wake();
      const snap = f.snap ?? 0.45;
      let cut = false;
      fall(yaw, {
        h: H,
        from: 0.12,
        ...f,
        each: (t, dt) => {
          if (!cut && t.a > snap) {
            cut = true;
            const w = W.filter((w) => w.i === i + 1);
            for (const k of w) k.cut('a');
            f.onsnap && f.onsnap(q.top(0));
          }
        },
        land: (t) => {
          // lies across the road, a hand's breadth over the ground
          const a = q.at([0, 0.3, 0]),
            b = q.top(0);
          st.solid((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 0.2, (a[2] + b[2]) / 2, 0.3, 0.5, H, yaw);
          st.dust(b[0], b[2], 8, 0.7);
          f.onland && f.onland(b);
        },
      });
    };
  });
  return P;
}

// ---- fuel ----
// A lying tank on two saddles. burst() opens it. hit() is called when a blast does.
export function fuelTank(st, x, z, yaw, o = {}) {
  const r = o.r || 1.35,
    L = o.L || 7,
    y = st.h(x, z),
    col = o.col || '#b9b6a8',
    g = new Geo().at(0, 0, 0);
  for (const s of [-1, 1]) g.box(0, 0.35, s * L * 0.3, r * 1.7, 0.7, 0.5, '#8f8b81');
  const sad = st.mesh(g, [x, y, z, yaw]);
  const b = new Geo().at(0, 0, 0);
  b.cyl(0, r + 0.5, 0, r, L, col, 18, 'z')
    .cyl(0, r + 0.5, L / 2 + 0.22, r, 0.45, col, 18, 'z', r * 0.62)
    .cyl(0, r + 0.5, -L / 2 - 0.22, r * 0.62, 0.45, col, 18, 'z', r);
  for (const e of [-0.3, 0, 0.3]) b.cyl(0, r + 0.5, L * e, r + 0.025, 0.1, '#8d8a7e', 18, 'z');
  b.cyl(0, 2 * r + 0.62, L * 0.18, 0.32, 0.3, '#7c796e', 12).box(0, r + 0.5, L * 0.5 + 0.4, 0.5, 0.36, 0.1, '#a8452f').cyl(0, 0.75, L / 2 + 0.55, 0.09, 0.5, '#5a5c58', 8);
  const body = st.mesh(b, [x, y, z, yaw]);
  const cs = [st.solid(x, y, z, r * 2, 2 * r + 0.5, L + 0.8, yaw)];
  const t = { x, y: y + r + 0.5, z, r: 6.4, yaw, live: true };
  t.burst = (k = 2.6) => {
    if (!t.live) return;
    t.live = false;
    body.visible = false;
    st.drop(...cs);
    // half a shell, black, opened like a tin
    const w = new Geo().at(0, 0, 0),
      n = 18,
      P = (i, e) => {
        const a = 3.5 + (i / n) * (3.3 + e),
          q = r * (1 + 0.12 * Math.sin(i * 2.3 + e * 5));
        return [Math.sin(a) * q, r + 0.5 + Math.cos(a) * q, 0];
      };
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 5; j++) {
        const f = (j) => Math.sin(j * 1.9 + x) * 0.5,
          a = P(i, f(j)),
          c = P(i + 1, f(j)),
          d = P(i + 1, f(j + 1)),
          e = P(i, f(j + 1)),
          z0 = (j / 5 - 0.5) * L,
          z1 = ((j + 1) / 5 - 0.5) * L;
        const A = [a[0], a[1], z0],
          C = [c[0], c[1], z0],
          D = [d[0], d[1], z1],
          G = [e[0], e[1], z1];
        w.quad(A, C, D, G, '#4a3a30');
        w.quad(G, D, C, A, '#1d1916');
      }
    st.mesh(w, [x, y, z, yaw + rr(-0.1, 0.1)], { mat: st.loc });
    st.solid(x, y, z, r * 1.8, r * 0.9, L, yaw);
    st.fx.blast(x, y + 1.6, z, k, { metal: 1, kind: 'fuel' });
    st.fireball(x, y + 1.5, z, k);
    st.burn(x, z, 1.7, y + 0.8, 1e9, 13);
  };
  if (o.hit) st.prop({ name: 'Fuel tank', x, y: t.y, z, r: 5.6, need: 0.6, hit: (k, d) => o.hit(t, k, d) });
  return t;
}
// a few drums and cans that go off by themselves
export function drums(st, x, z, n = 6, o = {}) {
  const g = new Geo(),
    y = st.h(x, z);
  for (let i = 0; i < n; i++) {
    const a = (i % 3) * 0.66 - 0.6 + rr(-0.05, 0.05),
      b = ((i / 3) | 0) * 0.68 + rr(-0.05, 0.05),
      c = ['#5d6a4a', '#7a3b2a', '#54604a'][(R() * 3) | 0];
    g.at(x + a, y, z + b).cyl(0, 0.45, 0, 0.29, 0.88, c, 12).cyl(0, 0.9, 0, 0.26, 0.03, '#2b2c26', 12);
  }
  const m = st.mesh(g),
    c = st.solid(x, y, z + 0.3, 1.9, 0.9, 1.5);
  const go = () => {
    if (!m.visible) return;
    m.visible = false;
    st.drop(c);
    st.fx.blast(x, y + 0.6, z, 1.1, { metal: 1, kind: 'fuel' });
    st.fireball(x, y + 0.4, z, 1.1);
    st.burn(x, z, 0.8, y + 0.3, 90, 8);
  };
  st.prop({ name: o.hit && 'Fuel drums', x, y: y + 0.5, z, r: 5, need: 0.6, hit: o.hit || go });
  return { x, z, go };
}
// a roof on posts, made to be thrown into the air
export function shed(st, x, z, yaw, w, d, h) {
  const y = st.h(x, z),
    g = new Geo().at(0, 0, 0),
    p = new Geo().at(0, 0, 0),
    n = Math.round(w / 1.1);
  for (let i = 0; i < n; i++) g.box(-w / 2 + ((i + 0.5) * w) / n, 0.03 * (i % 2), 0, w / n + 0.03, 0.05, d, i % 5 === 3 ? '#7b5a45' : i % 2 ? '#8c9088' : '#81857d');
  for (const s of [-1, 0, 1]) g.box(0, -0.12, s * d * 0.42, w, 0.16, 0.1, '#5a5c58');
  const cs = [];
  for (const i of [-1, 0, 1])
    for (const s of [-1, 1]) {
      const a = i * w * 0.46,
        b = s * d * 0.42;
      p.box(a, h / 2 - 0.1, b, 0.16, h - 0.1, 0.16, '#5a5c58');
      cs.push(st.solid(x + a * Math.cos(yaw) + b * Math.sin(yaw), y, z - a * Math.sin(yaw) + b * Math.cos(yaw), 0.2, h, 0.2, yaw));
    }
  const roof = st.mesh(g, [x, y + h, z, yaw]),
    post = st.mesh(p, [x, y, z, yaw]);
  cs.push(st.solid(x, y + h - 0.2, z, w, 0.35, d, yaw));
  return {
    roof,
    lift(vx = 0, vy = 11, vz = 0) {
      st.drop(...cs);
      post.visible = false;
      const v = [vx, vy, vz],
        s = [rr(-1.2, 1.2), rr(-0.5, 0.5), rr(1.1, 1.9) * (R() < 0.5 ? 1 : -1)];
      let t = 0;
      st.moves.push((dt) => {
        t += dt;
        v[1] -= 9.8 * dt;
        roof.position.x += v[0] * dt;
        roof.position.y += v[1] * dt;
        roof.position.z += v[2] * dt;
        roof.rotation.x += s[0] * dt;
        roof.rotation.y += s[1] * dt;
        roof.rotation.z += s[2] * dt;
        const g = st.h(roof.position.x, roof.position.z);
        if (v[1] < 0 && roof.position.y < g + 0.9) {
          roof.position.y = g + 0.5;
          roof.rotation.x = 0.12;
          roof.rotation.z = Math.PI * Math.round(roof.rotation.z / Math.PI) + 0.16;
          st.dust(roof.position.x, roof.position.z, 16, 1.4);
          st.fx.listeners.length && st.G.snd.burst(60, 1, 900, 0.7, 2);
          return true;
        }
        return t > 9;
      });
    },
  };
}
// ---- the water tower ----
// Four legs and a full tank. fall(yaw, o): creaks for o.lean seconds, goes over, and the water runs out where it lands.
export function waterTower(st, x, z, o = {}) {
  const H = o.h || 14,
    q = tipper(st, x, z, 2.1),
    g = new Geo().at(0, 0, 0),
    t = new Geo().at(0, 0, 0),
    c = '#6d6a62',
    bar = (a, b, w) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        l = Math.hypot(...d);
      g.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(d[0], d[2]), -Math.asin(d[1] / l)).box(0, 0, 0, w, w, l, c);
    },
    leg = (i, y) => {
      const k = 2.5 - 0.65 * (y / H);
      return [(i & 1 ? 1 : -1) * k, y, (i & 2 ? 1 : -1) * k];
    };
  for (let i = 0; i < 4; i++) bar(leg(i, 0), leg(i, H), 0.3);
  for (const y of [H * 0.05, H * 0.36, H * 0.67])
    for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) {
      bar(leg(a, y + H * 0.31), leg(b, y + H * 0.31), 0.13);
      bar(leg(a, y), leg(b, y + H * 0.31), 0.07);
      bar(leg(b, y), leg(a, y + H * 0.31), 0.07);
    }
  g.at(0, 0, 0).cyl(0, H + 0.08, 0, 4.1, 0.16, '#5e5b53', 20);
  for (let i = 0; i < 20; i++) g.at(Math.sin(i * 0.314) * 4, H + 0.6, Math.cos(i * 0.314) * 4, i * 0.314).box(0, 0, 0, 0.05, 1.0, 0.05, c).box(0, 0.48, 0, 1.28, 0.05, 0.05, c);
  g.at(0, 0, 0).cyl(0, H / 2, 0, 0.22, H, '#7c7a70', 8); // the pipe
  for (let i = 0; i < 26; i++) g.box(2.35 - (i / 26) * 0.6, i * (H / 26) + 0.3, 0, 0.5, 0.05, 0.05, c);
  t.cyl(0, H + 2.9, 0, 3.35, 5.4, '#a9b0ab', 22)
    .cyl(0, H + 0.25, 0, 2.2, 0.5, '#8f958f', 22, 'y', 3.35)
    .cyl(0, H + 6.25, 0, 3.5, 1.35, '#7a5a48', 22, 'y', 0.35)
    .cyl(0, H + 2.4, 0, 3.38, 0.9, '#8f4a35', 22);
  for (const y of [1.2, 3.6, 4.8]) t.cyl(0, H + y, 0, 3.4, 0.08, '#8b918b', 22);
  const legs = st.mesh(g, [0, 0, 0], { to: q.turn }),
    tank = st.mesh(t, [0, 0, 0], { to: q.turn });
  const cs = [];
  for (let i = 0; i < 4; i++) {
    const a = leg(i, H * 0.5);
    cs.push(st.solid(x + a[0], q.y, z + a[2], 0.5, H, 0.5));
  }
  for (const k of [0, Math.PI / 4]) cs.push(st.solid(x, q.y + H, z, 6.2, 6.2, 2.8, k), st.solid(x, q.y + H, z, 2.8, 6.2, 6.2, k));
  const fall = q.fall;
  q.fall = (yaw, f = {}) => {
    st.drop(...cs);
    fall(yaw, {
      h: H,
      lean: 1.1,
      stop: 1.5,
      ...f,
      each: (o, dt) => {
        // water starts to come out of the seams when it leans
        if (o.a > 0.1 && R() < dt * 60) {
          const p = q.at([rr(-3, 3), H + 0.6, 2.5]);
          st.fx.emit(...p, rr(-1, 1), rr(-1, 1), rr(-1, 1), 0.25, 0.9, 1.2, [0.55, 0.6, 0.62], [0.5, 0.54, 0.56], 0.5, { g: 9, drag: 0.3, wind: 0.3 });
        }
        f.each && f.each(o, dt);
      },
      land: () => {
        const p = q.at([0, H + 3, 0]);
        tank.scale.set(1, 1, 0.55);
        st.solid(p[0], p[1] - 1.6, p[2], 6.4, 3.4, 6, yaw);
        const m = q.at([0, H * 0.45, 0]);
        st.solid(m[0], m[1] - 1.8, m[2], 3.4, 2.6, H * 0.9, yaw);
        water(st, p[0], p[2], yaw);
        st.dust(p[0], p[2], 24, 2, [0.4, 0.36, 0.3]);
        f.onland && f.onland(p);
      },
    });
  };
  q.legs = legs;
  return q;
}
// a hundred cubic metres in one go: a white wall that falls apart, then steam where it meets fire
export function water(st, x, z, yaw) {
  const F = st.fx;
  for (let i = 0; i < 190; i++) {
    const a = yaw + rr(-1.5, 1.5) * (R() < 0.75 ? 0.6 : 2),
      v = rr(3, 19);
    F.emit(x + rr(-2, 2), st.h(x, z) + rr(0.4, 2.6), z + rr(-2, 2), Math.sin(a) * v, rr(2, 11), Math.cos(a) * v, rr(0.4, 1), rr(1.8, 4), rr(1, 2.4), [0.95, 1, 1.02], [0.75, 0.8, 0.82], 0.7, { g: 11, drag: 0.6, wind: 0.2, fade: 0.02 });
  }
  let t = 0,
    e = 0;
  st.moves.push((dt) => {
    t += dt;
    e -= dt;
    if (e < 0) {
      e = 0.07;
      const a = yaw + rr(-1.2, 1.2),
        r = rr(2, 4 + 5 * Math.min(1, t));
      F.emit(x + Math.sin(a) * r, st.h(x + Math.sin(a) * r, z + Math.cos(a) * r) + 0.5, z + Math.cos(a) * r, rr(-1, 1), rr(1, 3.4), rr(-1, 1), 1.2, rr(4, 7), rr(3, 6), [0.85, 0.87, 0.9], [0.62, 0.64, 0.66], 0.42, { drag: 0.8, g: -0.3, wind: 0.8 });
    }
    return t > 7;
  });
  for (const f of F.fires) if (Math.hypot(f.x - x, f.z - z) < 7) f.rate *= 0.25;
}
// ---- cover ----
// A wall of sandbags from a to b. Bullets stop, men can hide.
export function bags(st, ax, az, bx, bz, rows = 4, g0) {
  const L = Math.hypot(bx - ax, bz - az),
    n = Math.max(2, Math.round(L / 0.6)),
    yaw = Math.atan2(-(bz - az), bx - ax),
    g = g0 || new Geo();
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n - (j % 2); i++) {
      if (j === rows - 1 && R() < 0.2) continue;
      const t = (i + 0.5 + (j % 2) * 0.5) / n,
        x = ax + (bx - ax) * t,
        z = az + (bz - az) * t;
      g.at(x, st.h(x, z) + 0.12 + j * 0.23, z, yaw + rr(-0.12, 0.12)).box(0, 0, 0, 0.64, 0.24, 0.4, BAG[(i + j) % 3], 0.86, 0.72);
    }
  st.solid((ax + bx) / 2, st.h((ax + bx) / 2, (az + bz) / 2) - 0.2, (az + bz) / 2, L, 0.2 + rows * 0.23, 0.5, yaw);
  if (!g0) st.mesh(g);
  return g;
}
export function boxes(st, list, g = new Geo()) {
  // [x, z, yaw, w, h, d, colour, height over ground]
  for (const [x, z, yaw, w, h, d, c, y = 0] of list) g.at(x, st.h(x, z) + y + h / 2, z, yaw).box(0, 0, 0, w, h, d, c);
  return g;
}
// a hose on the ground from a to b
export function hose(st, a, b) {
  const p = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8,
      k = Math.sin(t * Math.PI),
      x = a[0] + (b[0] - a[0]) * t + k * 1.1 * Math.sin(t * 7),
      z = a[2] + (b[2] - a[2]) * t + k * 1.1 * Math.cos(t * 5);
    p.push(new T.Vector3(x, i === 0 ? a[1] : i === 8 ? b[1] : st.h(x, z) + 0.06, z));
  }
  const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p), 40, 0.055, 6), new T.MeshLambertMaterial({ color: 0x1c1b19 }));
  m.castShadow = true;
  st.g.add(m);
  return m;
}
// an old wreck: the vehicle's own shape, burnt out
export function hulk(st, type, x, z, yaw, smoke = 0.7) {
  const v = st.U.vehicle(type, x, z, yaw);
  v.alive = false;
  v.old = 1;
  v.quiet = true;
  v.hull.material = st.burnt;
  if (v.tur) {
    v.tur.material = st.burnt;
    v.tur.rotation.y = rr(-1, 1);
  }
  if (smoke) st.burn(x, z, smoke, v.y + 1, 1e9, 4);
  return v;
}
export { clamp };
// An open lorry with benches for men. The bed is at 1.24 m.
TYPES.lorry = {
  hp: 18,
  name: 'Troop truck',
  size: [2.6, 2.3, 7.6],
  pts: 130,
  make(h) {
    const c = '#5b6242',
      w = '#6b5b3c';
    for (const x of [-1.05, 1.05]) for (const z of [2.4, -1.2, -2.5]) h.cyl(x, 0.56, z, 0.56, 0.4, '#1d1b19', 12, 'x').cyl(x * 1.02, 0.56, z, 0.28, 0.4, '#4b4a40', 8, 'x');
    h.box(0, 0.95, 0, 1.1, 0.3, 7.2, '#2a2a26')
      .box(0, 1.7, 2.45, 2.3, 1.35, 1.6, c, 0.92, 0.86)
      .box(0, 1.25, 3.5, 2.1, 0.75, 0.7, c)
      .box(0, 1.98, 3.24, 1.95, 0.55, 0.1, '#15191b', 0.95)
      .box(0, 1.18, -1.35, 2.5, 0.12, 4.7, w)
      .box(0, 1.6, 1.02, 2.5, 0.8, 0.07, c)
      .box(0, 1.42, -3.68, 2.5, 0.4, 0.07, c);
    for (const s of [-1, 1]) {
      h.box(s * 1.22, 1.42, -1.35, 0.07, 0.4, 4.7, c).box(s * 1.22, 1.86, -1.35, 0.05, 0.06, 4.7, c).box(s * 0.95, 1.52, -1.35, 0.4, 0.06, 4.4, w);
      for (const z of [0.8, -0.7, -2.2, -3.6]) h.box(s * 1.22, 1.75, z, 0.06, 0.3, 0.06, c);
      h.box(s * 0.8, 1.2, 3.88, 0.25, 0.2, 0.05, '#d9d5b8');
    }
  },
};
