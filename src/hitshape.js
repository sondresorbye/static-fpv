import * as T from 'three';
// What a direct hit is decided by: a few simple shapes for each kind of vehicle, laid over what is seen. Between the barrel and the hull, over a
// bonnet and over an open bed there is air, and a drone flies through it. The big box (u.box) is still what everything else reads: who
// stands on it, what is seen past it, how far a splash reaches. It is also the whole shape of wrecks, of our own vehicles, of what a story
// has marked with `plain`, and of every kind that is not in the list (trains, bus, motorcycle, nests, mortars, dumps).
//
//   slab(hx, [[z, y, zone]...], x)   an outline seen from the side, hx metres to each side of x. The outline bulges everywhere. The zone
//                                    belongs to the edge from this corner to the next. The two flat sides are 'side', and with
//                                    engine: 1 they are 'rear' behind the last hatch, where the engine is
//   bowl([[r, y, zone]...])          turned round the middle
//   rod(from, to, r)                 a barrel or a mast
// zone: front, side, top, rear. deck: top in front and over the engine rear, as it always was. barrel: it goes off there, and only the splash counts.
// net: the frame against drones took it, see NET.
// Everything in metres in the vehicle's own space, and what is under t in the turret's.
const slab = (hx, L, x = 0, engine = 0) => ({ k: 0, hx, L, x, engine }),
  bowl = (L) => ({ k: 1, L }),
  rod = (a, b, r, zone = 'side') => ({ k: 2, a, b, r, zone }),
  all = (z, L) => L.map((p) => [p[0], p[1], z]);
// bonnet and cab of the lorries. f: how far forward, k: how high it is over the floor of the cab (some are lower)
const cab = (f = 0, k = 1) => {
  const y = (h) => 1.02 + (h - 1.02) * k;
  return [
    slab(1.2, [[3.8 + f, 0.5, 'front'], [3.78 + f, y(1.62), 'top'], [3.2 + f, y(1.85), 'top'], [1.4 + f, y(1.85), 'side'], [1.4 + f, 0.1, 'side'], [3.0 + f, 0.1, 'front']]),
    slab(1.1, [[3.22 + f, y(1.72), 'front'], [2.98 + f, y(2.5), 'top'], [2.8 + f, y(2.61), 'top'], [1.52 + f, y(2.61), 'side'], [1.4 + f, y(2.5), 'side'], [1.4 + f, y(1.72), 'side']]),
  ];
};
const bed = (y) => slab(1.27, [[1.09, 0.1, 'side'], [1.09, y, 'top'], [-3.73, y, 'rear'], [-3.73, 0.5, 'rear'], [-3.0, 0.1, 'side']]);
const rise = (r) => [0, 0.183 + r * 0.408, -0.082 + r * 0.913]; // along the barrel of the field gun, which points up
export const SHAPES = {
  tank: {
    h: [
      slab(1.72, [[2.3, 0.08, 'front'], [3.2, 0.6, 'front'], [3.32, 0.86, 'front'], [1.78, 1.52, 'deck'], [-3.02, 1.52, 'rear'], [-3.22, 1.3, 'rear'], [-3.22, 0.7, 'rear'], [-2.4, 0.08, 'side']], 0, 1),
      slab(1.18, all('rear', [[-3.1, 1.13], [-3.1, 1.67], [-3.69, 1.67], [-3.69, 1.13]])), // the drums
    ],
    t: [
      bowl([[1.5, -0.04, 'side'], [1.58, 0.2, 'side'], [1.32, 0.5, 'top'], [0.92, 0.66, 'top'], [0, 0.72, 'side'], [0, -0.04, 'side']]),
      slab(0.36, [[1.2, 0.12, 'front'], [1.72, 0.2, 'front'], [1.72, 0.64, 'top'], [1.2, 0.72, 'side']]), // round the root of the gun
      slab(0.3, all('top', [[0.55, 0.6], [1.0, 1.05], [1.0, 1.2], [-0.5, 1.2], [-0.6, 0.6]]), 0.45), // the commander's machine gun
      rod([0, 0.42, 1.7], [0, 0.42, 5.72], 0.14, 'barrel'),
    ],
  },
  ifv: {
    h: [
      slab(1.46, [[2.1, 0.06, 'front'], [3.0, 0.5, 'front'], [3.2, 0.9, 'front'], [3.2, 1.13, 'front'], [1.62, 1.62, 'deck'], [-2.9, 1.62, 'rear'], [-3.19, 1.12, 'rear'], [-3.1, 0.5, 'rear'], [-2.3, 0.06, 'side']], 0, 1),
      slab(1.31, [[-1.0, 1.55, 'side'], [-1.05, 1.8, 'deck'], [-2.68, 1.8, 'rear'], [-2.72, 1.55, 'side']]), // rolls and cans on the roof
    ],
    t: [
      bowl([[0.86, -0.03, 'side'], [0.88, 0.1, 'side'], [0.64, 0.44, 'top'], [0.5, 0.55, 'top'], [0, 0.58, 'side'], [0, -0.03, 'side']]),
      rod([0.34, 0.68, -0.4], [0.34, 0.68, 0.62], 0.12, 'top'), // the launch tube
      rod([0, 0.32, 0.8], [0, 0.32, 2.6], 0.08, 'barrel'),
    ],
  },
  truck: { h: [...cab(), bed(1.74), slab(1.2, [[1.05, 1.7, 'side'], [1.05, 2.72, 'top'], [0.8, 2.98, 'top'], [-3.45, 2.98, 'top'], [-3.7, 2.8, 'rear'], [-3.7, 1.7, 'side']])] },
  // nothing on the bed but those who ride there
  'truck+': { h: [...cab(), bed(1.76)] },
  flatbed: { h: [...cab(0, 0.8), bed(1.79), slab(1.12, [[0.95, 1.7, 'side'], [0.95, 2.02, 'top'], [-1.4, 2.02, 'top'], [-1.4, 1.7, 'side']])] },
  lorry: { h: [...cab(0, 0.8), bed(1.68), slab(0.05, all('side', [[1.0, 1.6], [1.0, 1.92], [-3.7, 1.92], [-3.7, 1.6]]), 1.22), slab(0.05, all('side', [[1.0, 1.6], [1.0, 1.92], [-3.7, 1.92], [-3.7, 1.6]]), -1.22)] },
  uaz: {
    h: [
      slab(0.9, [[1.4, 0.06, 'front'], [2.02, 0.5, 'front'], [1.97, 1.12, 'top'], [0.8, 1.14, 'top'], [-2.0, 1.12, 'rear'], [-2.06, 0.5, 'rear'], [-1.4, 0.06, 'side']]),
      slab(0.68, [[1.92, 1.1, 'front'], [1.8, 1.26, 'top'], [0.8, 1.33, 'side'], [0.8, 1.1, 'side']]),
      slab(0.79, [[1.0, 1.08, 'front'], [0.84, 1.68, 'top'], [0.6, 1.82, 'top'], [-1.6, 1.86, 'rear'], [-1.86, 1.62, 'rear'], [-1.9, 1.08, 'side']]),
    ],
  },
  jammer: {
    h: [
      ...cab(1.7),
      slab(1.33, [[2.78, 0.1, 'side'], [2.78, 3.15, 'top'], [2.6, 3.34, 'top'], [-1.8, 3.34, 'top'], [-2.0, 3.15, 'rear'], [-2.0, 0.1, 'side']]),
      slab(0.92, [[-3.35, 0.05, 'side'], [-3.35, 1.84, 'top'], [-5.45, 1.84, 'rear'], [-5.45, 0.05, 'side']]), // the generator
    ],
    t: [rod([0, 0, 0], [0, 7.6, 0], 0.15, 'top'), slab(1.5, all('top', [[0.1, 4.2], [0.1, 5.75], [-0.1, 5.75], [-0.1, 4.2]])), slab(1.9, all('top', [[0.1, 5.6], [0.1, 7.15], [-0.1, 7.15], [-0.1, 5.6]]))],
  },
  // full of small things that stick out, so its shapes reach a hand's breadth or two (pad) outside what is seen: whoever flies that close has hit it
  gun: {
    pad: 0.3,
    h: [
      slab(1.2, [[0.6, 0.05, 'front'], [0.6, 0.7, 'front'], [0.12, 1.87, 'top'], [-0.05, 1.87, 'rear'], [-0.75, 1.15, 'rear'], [-0.75, 0.05, 'side']]),
      slab(1.15, all('side', [[-0.6, 0], [-0.6, 0.6], [-3.2, 0.56], [-3.3, 0]])), // the legs, and the spades at their ends
    ],
    t: [rod(rise(0.9), rise(4.33), 0.14, 'barrel'), rod([0, -0.28, -0.42], [0, 0.6, 1.66], 0.14)], // and the cradle under it, which is the gun itself
  },
};
// what a story has put on one of them: u.mount
export const MOUNTS = {
  // machine gun with a shield on the bed, and the man behind it
  gun: [slab(0.46, all('top', [[0.05, 1.6], [0.98, 2.3], [0.98, 2.46], [0, 2.76], [-0.5, 2.76], [-1.35, 2.4], [-1.35, 1.6]]))],
  // the man in the hatch of a jeep and his machine gun, closeup.js
  hatch: [slab(0.27, all('top', [[-0.42, 1.8], [-0.42, 2.5], [-0.6, 2.8], [-0.85, 2.8], [-0.98, 2.4], [-0.98, 1.8]])), rod([0.05, 2.38, -0.5], [0.06, 2.43, 1.17], 0.06, 'top')],
};
// The frame against drones, in the turret's space (y: 1.5 over the ground): netting over the turret and down both sides, on some tanks only
// (Vehicle.fence in units.js). Open in front, behind, and below the sides. armor.js draws it from the same numbers. A drone goes off against
// it, and tears a hole: seen is SEEN from its middle, and the middle of the next drone may pass within FREE of it.
export const NET = { x: 1.42, y0: 0.8, y1: 2.2, z0: -1.83, z1: 1.53, seen: 0.85, free: 0.66, n: 4 };
// One corner of it hangs, which one follows the tank's kit number k (0 to 3). The shader has the same line, armor.js
const hangs = (k, x, z) => {
  const d = Math.hypot(x - (k % 2 ? NET.x : -NET.x), z - (k > 1 ? NET.z0 : NET.z1)),
    t = Math.max(0, Math.min(1, 1 - d / 1.5));
  return 0.24 * t * t;
};
const A = { x: 0, y: 0, z: 0, in: false }; // where on the net it was struck, and whether from inside
function net(u, p, r) {
  const { x, y0, z0, z1, free } = NET,
    top = NET.y1;
  F.d = 1e9;
  if (p.y > top + r + 0.1 || p.y < y0 - r || Math.abs(p.x) > x + r + 0.1 || p.z > z1 + r || p.z < z0 - r) return;
  const z = Math.max(z0, Math.min(z1, p.z)),
    y1 = top - hangs(u.u.uV.value.x, Math.max(-x, Math.min(x, p.x)), z);
  for (let i = -1; i < 2; i++) {
    const X = i ? i * x : Math.max(-x, Math.min(x, p.x)),
      Y = i ? Math.max(y0, Math.min(y1, p.y)) : y1,
      d = Math.hypot(p.x - X, p.y - Y, p.z - z);
    if (d - 0.02 >= F.d || d - 0.02 > r || u.net.some((h) => Math.hypot(h[0] - X, h[1] - Y, h[2] - z) < free)) continue;
    F.d = d - 0.02;
    F.zone = 'net';
    A.x = X;
    A.y = Y;
    A.z = z;
    A.in = p.y < y1 && Math.abs(p.x) < x;
    d > 1e-5 ? ((F.x = (p.x - X) / d), (F.y = (p.y - Y) / d), (F.z = (p.z - z) / d)) : ((F.x = i), (F.y = i ? 0 : 1), (F.z = 0));
  }
}
export const shapesOf = (u) => (u.alive && !u.own && !u.plain && SHAPES[u.type + (u.open && SHAPES[u.type + '+'] ? '+' : '')]) || null;

// how far out the shapes of a list reach, so that most of them are never looked at
function reach(L) {
  let r = 0,
    y0 = 9,
    y1 = -9;
  for (const s of L)
    for (const p of s.k === 2 ? [s.a, s.b] : s.L) {
      const [w, y] = s.k === 2 ? [Math.hypot(p[0], p[2]) + s.r, p[1]] : [s.k ? p[0] : Math.hypot(p[0], Math.abs(s.x) + s.hx), p[1]];
      r = Math.max(r, w);
      y0 = Math.min(y0, y - (s.r || 0));
      y1 = Math.max(y1, y + (s.r || 0));
    }
  return [r, y0, y1];
}
for (const o of Object.values(SHAPES)) if (o.t) o.back = o.t.filter((s) => s.zone !== 'barrel'); // the turret when it looks behind it, see shapeHit()
for (const o of [...Object.values(SHAPES), ...Object.values(MOUNTS).map((h) => ({ h }))]) for (const k of ['h', 't', 'back']) if (o[k]) o[k].reach = reach(o[k]);

const SOFT = 0.35; // metres a second into the surface
const D = [0, 0, 0, '']; // from the outline: distance, which way is out (two numbers), zone
function outline(L, a, b) {
  let best = 1e9,
    inside = true,
    deep = -1e9,
    ia = 0,
    ib = 0,
    iz = '';
  for (let i = 0; i < L.length; i++) {
    const p = L[i],
      q = L[(i + 1) % L.length],
      ex = q[0] - p[0],
      ey = q[1] - p[1],
      l = Math.hypot(ex, ey) || 1,
      nx = (L.w * -ey) / l,
      ny = (L.w * ex) / l,
      s = (a - p[0]) * nx + (b - p[1]) * ny;
    if (s > 0) inside = false;
    if (s > deep) (deep = s), (ia = nx), (ib = ny), (iz = p[2]);
    if (s <= 0 && inside) continue;
    const t = Math.max(0, Math.min(1, ((a - p[0]) * ex + (b - p[1]) * ey) / (l * l))),
      da = a - p[0] - ex * t,
      db = b - p[1] - ey * t,
      d = Math.hypot(da, db);
    if (s > 0 && d < best) {
      best = d;
      D[1] = d > 1e-6 ? da / d : nx;
      D[2] = d > 1e-6 ? db / d : ny;
      D[3] = p[2];
    }
  }
  if (inside) (D[0] = deep), (D[1] = ia), (D[2] = ib), (D[3] = iz);
  else D[0] = best;
}
// which way round each outline goes
for (const o of [...Object.values(SHAPES), ...Object.values(MOUNTS).map((h) => ({ h }))])
  for (const s of [...o.h, ...(o.t || [])])
    if (s.L) {
      let A = 0;
      s.L.forEach((p, i) => ((A += p[0] * s.L[(i + 1) % s.L.length][1]), (A -= p[1] * s.L[(i + 1) % s.L.length][0])));
      s.L.w = A > 0 ? -1 : 1;
      s.L.flat = s.L.every((q) => q[2] === s.L[0][2]) ? s.L[0][2] : s.engine ? 'flank' : 'side'; // the zone of the two flat sides
    }
const F = { d: 1e9, x: 0, y: 0, z: 0, zone: '', at: 0 }; // the nearest surface found, in the space it was looked for
function near(L, p, r, pad = 0) {
  F.d = 1e9;
  r += pad;
  if (p.y < L.reach[1] - r || p.y > L.reach[2] + r || Math.hypot(p.x, p.z) > L.reach[0] + r) return;
  for (const s of L) {
    let d, nx, ny, nz, zone;
    if (s.k === 0) {
      const x = p.x - s.x,
        ox = Math.abs(x) - s.hx;
      if (ox > r) continue;
      outline(s.L, p.z, p.y);
      const o = D[0];
      if (o > r) continue;
      const sx = x < 0 ? -1 : 1;
      if (o > 0 && ox > 0) (d = Math.hypot(o, ox)), (nx = (sx * ox) / d), (ny = (D[2] * o) / d), (nz = (D[1] * o) / d), (zone = ox > o ? s.L.flat : D[3]);
      else if (o > ox) (d = o), (nx = 0), (ny = D[2]), (nz = D[1]), (zone = D[3]);
      else (d = ox), (nx = sx), (ny = nz = 0), (zone = s.L.flat);
    } else if (s.k === 1) {
      const w = Math.hypot(p.x, p.z) || 1e-6;
      outline(s.L, w, p.y);
      d = D[0];
      nx = (D[1] * p.x) / w;
      nz = (D[1] * p.z) / w;
      ny = D[2];
      zone = D[3];
    } else {
      const [a, b] = [s.a, s.b],
        e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        t = Math.max(0, Math.min(1, ((p.x - a[0]) * e[0] + (p.y - a[1]) * e[1] + (p.z - a[2]) * e[2]) / (e[0] * e[0] + e[1] * e[1] + e[2] * e[2])));
      nx = p.x - a[0] - e[0] * t;
      ny = p.y - a[1] - e[1] * t;
      nz = p.z - a[2] - e[2] * t;
      const l = Math.hypot(nx, ny, nz) || 1e-6;
      d = l - s.r;
      nx /= l;
      ny /= l;
      nz /= l;
      zone = s.zone;
    }
    if (d < r && d < F.d) (F.d = d), (F.x = nx), (F.y = ny), (F.z = nz), (F.zone = zone);
  }
  F.d -= pad;
}
const P = new T.Vector3(),
  P2 = new T.Vector3(),
  N = new T.Vector3(),
  Q = new T.Quaternion(),
  Q2 = new T.Quaternion(),
  G = { zone: '', at: null, in: false };
// Like boxHit in world.js: pushes p out, turns v, and says how hard it was. 0: nothing touched. The zone is in struck.zone
export const struck = G;
export function shapeHit(u, S, p, v, r) {
  if (p[1] < u.box.y0 - 1.5 || u.box.y1 < -900) return 0; // -900: a story has taken it away
  const o = u.o;
  Q.copy(o.quaternion).invert();
  P.set(p[0], p[1], p[2]).sub(o.position).applyQuaternion(Q);
  near(S.h, P, r, S.pad);
  let d = F.d,
    zone = F.zone;
  N.set(F.x, F.y, F.z);
  if (u.mount) {
    near(MOUNTS[u.mount], P, r);
    if (F.d < d) (d = F.d), (zone = F.zone), N.set(F.x, F.y, F.z);
  }
  const t = u.tur;
  if (S.t && t && t.parent === o) {
    P2.copy(P).sub(t.position).applyQuaternion(Q2.copy(t.quaternion).invert());
    // Turned to look behind it, the gun points at whoever comes in at the engine. Then the barrel does not count, or it would guard the engine, and low
    // from behind into the turret is a hit in the rear, as it always was
    const turned = t.quaternion.w * t.quaternion.w < 0.5;
    near(turned ? S.back : S.t, P2, r, S.pad);
    if (F.d < d) (d = F.d), (zone = turned && F.zone === 'front' && P.z < -0.4 ? 'rear' : F.zone), N.set(F.x, F.y, F.z).applyQuaternion(t.quaternion);
    if (u.net) {
      net(u, P2, r);
      if (F.d < d) (d = F.d), (zone = F.zone), N.set(F.x, F.y, F.z).applyQuaternion(t.quaternion);
    }
  }
  if (d > r) return 0;
  const back = P.z < -u.box.hz * 0.55;
  G.zone = zone === 'deck' ? (back ? 'rear' : 'top') : zone === 'flank' ? (back ? 'rear' : 'side') : zone;
  G.at = zone === 'net' ? [A.x, A.y, A.z] : null;
  G.in = A.in;
  N.applyQuaternion(o.quaternion);
  const pen = r - d;
  p[0] += N.x * pen;
  p[1] += N.y * pen;
  p[2] += N.z * pen;
  const vn = v[0] * N.x + v[1] * N.y + v[2] * N.z;
  if (vn >= 0) return 0.001;
  if (G.at && vn > -1.3 && vn < -0.02) return 1.3; // slowly, or along it: wire takes hold of the propellers, and that is enough for the charge
  const e = 1.35;
  v[0] -= e * vn * N.x;
  v[1] -= e * vn * N.y;
  v[2] -= e * vn * N.z;
  v[0] *= 0.97;
  v[2] *= 0.97;
  // Close in, a careful pilot has all but stopped. He has touched it with a live charge, so it goes off (main.js: from 1.2). In the big box he was still
  // moving when he came to its side, and without this he would land on the engine deck and sit there
  return vn < -SOFT ? Math.max(1.25, -vn) : -vn;
}
