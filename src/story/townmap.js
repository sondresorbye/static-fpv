// The streets of the town in The Last Bus, and how a long bus gets round them. No picture here, only lines and numbers.
// Local frame: u to the east, v to the south, 0,0 in the middle of the town. World: x = CX + u, z = CZ + v.
export const CX = -325,
  CZ = 562,
  HALF = 128;
// places where streets meet
export const NODES = {
  depot: [108, 100],
  e0: [96, 56],
  e1: [102, -26],
  m1: [74, -14],
  j1: [62, -76],
  j2: [64, -40],
  j3: [30, -42],
  ne: [4, -24], // the corner of the square
  j4: [32, 24],
  se: [6, 2],
  nw: [-12, -26],
  j7: [-42, 4],
  j8: [-92, 24],
  gate: [-14, 110],
  hill: [-24, 226],
  south: [66, 126],
};
// a, b: from and to. w: width in metres. p: the bends between. stop, past: metres from a where a bus can go no further, coming from a and from b, and why
export const STREETS = {
  yard: { a: 'depot', b: 'e0', w: 9, p: [[105, 78]], name: 'Depot Yard' },
  canal: { a: 'e0', b: 'e1', w: 8.5, p: [[106, 30], [109, 0]], name: 'Canal Road' },
  weir: { a: 'e0', b: 'm1', w: 7, p: [[82, 34], [84, 8]], name: 'Weir Street' },
  rope: { a: 'e1', b: 'j2', w: 6.5, p: [[84, -32]], name: 'Rope Walk' },
  lane: { a: 'e1', b: 'j1', w: 7.5, p: [[100, -60], [84, -82]], name: 'Mill Lane' },
  mill: { a: 'j1', b: 'nw', w: 8.5, p: [[30, -84], [2, -78], [-10, -54]], stop: 74, past: 86, why: 'fallen', name: 'Mill Street' },
  kiln: { a: 'j1', b: 'j2', w: 7, p: [[68, -58]], name: 'Kiln Street' },
  tanner: { a: 'j2', b: 'j3', w: 6, p: [[46, -34]], name: "Tanner's Row" },
  tanner2: { a: 'j3', b: 'ne', w: 6, p: [[17, -36]], name: "Tanner's Row" },
  arch: { a: 'j3', b: 'j4', w: 5.5, p: [[34, -20], [28, 2]], stop: 20, past: 25, why: 'low', name: 'Arch Lane' },
  school: { a: 'j2', b: 'm1', w: 7.5, p: [], name: 'School Lane' },
  schools: { a: 'm1', b: 'j4', w: 7.5, p: [[62, 14]], name: 'School Lane' },
  school2: { a: 'j4', b: 'se', w: 7, p: [[20, 12]], stop: 15, past: 18, why: 'bar', name: 'School Lane' },
  sqn: { a: 'ne', b: 'nw', w: 8, p: [], square: 1, name: 'The Square' },
  sqd: { a: 'ne', b: 'j7', w: 8, p: [[-14, -9]], square: 1, name: 'The Square' },
  sqs: { a: 'se', b: 'j7', w: 8, p: [[-14, -4]], square: 1, name: 'The Square' },
  sqw: { a: 'nw', b: 'j7', w: 8, p: [[-26, -12]], square: 1, name: 'The Square' },
  market: { a: 'j7', b: 'j8', w: 8, p: [[-66, 11]], name: 'Market Street' },
  hall: { a: 'j7', b: 'j8', w: 5, p: [[-52, 27], [-80, 32]], name: 'Market Hall' },
  south: { a: 'j8', b: 'gate', w: 8, p: [[-98, 52], [-92, 82], [-68, 98], [-14, 90]], name: 'Gate Road' },
  out: { a: 'gate', b: 'hill', w: 6.5, p: [[-14, 128], [-20, 160]], name: 'Hill Road' },
  behind: { a: 'south', b: 'e0', w: 7, p: [[82, 88]], enemy: 1, name: 'South Road' }, // they come this way, the bus never does
};
// One of the three ways from the depot is barred, and another has a gun in it. Which ones is dealt when the evening starts: fly ahead and look.
// bar: the street, and metres into it. gun: the street the carrier is parked in, and how far from the crossing it covers
export const EVENINGS = [
  { bar: 'lane', at: 44, gun: 'schools', far: 22 }, // Rope Walk is free
  { bar: 'rope', at: 20, gun: 'schools', far: 22 }, // the long way round is free
  { bar: 'canal', at: 48, gun: 'rope', far: 27 }, // Weir Street is free, but the gun looks across the crossing at the end of it
];
export function evening(n) {
  const E = EVENINGS[n % EVENINGS.length];
  for (const e of EVENINGS) delete STREETS[e.bar].stop, delete STREETS[e.bar].past, delete STREETS[e.bar].why;
  Object.assign(STREETS[E.bar], { stop: E.at, past: E.at + 3, why: 'bar' });
  return E;
}
export const SQUARE = { u0: -36, u1: 11, v0: -30, v1: 7 };
export const BUS = { L: 10.4, W: 2.5, H: 3.05, base: 5.7, front: 2.5 }; // between the axles, and from the front axle to the bumper
const STEP = 0.25,
  TURN = 9.5;
for (const [id, s] of Object.entries(STREETS)) {
  s.id = id;
  s.pts = [NODES[s.a], ...s.p, NODES[s.b]];
  s.len = 0;
  s.at = [0];
  for (let i = 1; i < s.pts.length; i++) s.at.push((s.len += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1])));
}
export const AT = {}; // the streets out of every place: [street, true when it is driven from a to b]
export const OURS = Object.values(STREETS).filter((s) => !s.enemy);
for (const n in NODES) AT[n] = OURS.flatMap((s) => [...(s.a === n ? [[s, true]] : []), ...(s.b === n ? [[s, false]] : [])]);
export const ends = ([s, f]) => (f ? [s.a, s.b] : [s.b, s.a]);
const same = (a, b) => a[0] === b[0] && a[1] === b[1];

export function pointOn(s, d) {
  let i = 1;
  while (i < s.at.length - 1 && s.at[i] < d) i++;
  const t = Math.max(0, Math.min(1, (d - s.at[i - 1]) / (s.at[i] - s.at[i - 1]))),
    a = s.pts[i - 1],
    b = s.pts[i],
    l = s.at[i] - s.at[i - 1];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
}
// nearest point of a street: [metres away, metres from a]
export function nearest(s, u, v) {
  let best = [1e9, 0];
  for (let i = 1; i < s.pts.length; i++) {
    const a = s.pts[i - 1],
      dx = s.pts[i][0] - a[0],
      dz = s.pts[i][1] - a[1],
      t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dz) / (dx * dx + dz * dz))),
      d = Math.hypot(u - a[0] - dx * t, v - a[1] - dz * t);
    if (d < best[0]) best = [d, s.at[i - 1] + Math.hypot(dx, dz) * t];
  }
  return best;
}

// A line of streets as one smooth track with a point every 25 cm. free[i]: how far the bus may be and still choose another
// street at the end of street i. The part that is behind it stays the same whatever comes after.
export function track(route) {
  const P = [],
    ix = [];
  route.forEach(([s, f], i) => {
    const p = f ? s.pts : [...s.pts].reverse();
    P.push(...(i ? p.slice(1) : p));
    ix.push(P.length - 1);
  });
  const out = [],
    free = [],
    end = [];
  let len = 0,
    last = null;
  const put = (x, z) => {
      if (last) {
        const d = Math.hypot(x - last[0], z - last[1]);
        if (d < 1e-6) return;
        let e = out.length * STEP - len;
        for (; e <= d; e += STEP) out.push([last[0] + ((x - last[0]) * e) / d, last[1] + ((z - last[1]) * e) / d]);
        len += d;
      } else out.push([x, z]);
      last = [x, z];
    },
    seg = (i) => Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
  put(...P[0]);
  for (let i = 1; i < P.length; i++) {
    const n = ix.indexOf(i);
    if (i === P.length - 1) {
      // room for the curve into whatever comes next
      free[n] = len + Math.max(0, Math.hypot(P[i][0] - last[0], P[i][1] - last[1]) - Math.min(TURN, seg(i - 1) * 0.48));
      put(...P[i]);
      end[n] = len;
      break;
    }
    const a = seg(i - 1),
      b = seg(i),
      ux = (P[i][0] - P[i - 1][0]) / a,
      uz = (P[i][1] - P[i - 1][1]) / a,
      wx = (P[i + 1][0] - P[i][0]) / b,
      wz = (P[i + 1][1] - P[i][1]) / b,
      cut = Math.min(TURN, a * 0.48, b * 0.48);
    if (n >= 0) free[n] = len + Math.max(0, Math.hypot(P[i][0] - last[0], P[i][1] - last[1]) - Math.min(TURN, a * 0.48));
    const A = [P[i][0] - ux * cut, P[i][1] - uz * cut],
      B = [P[i][0] + wx * cut, P[i][1] + wz * cut];
    put(...A);
    for (let k = 1; k <= 14; k++) {
      const t = k / 14,
        q = 1 - t;
      put(q * q * A[0] + 2 * q * t * P[i][0] + t * t * B[0], q * q * A[1] + 2 * q * t * P[i][1] + t * t * B[1]);
      if (k === 7 && n >= 0) end[n] = len;
    }
  }
  return { p: out, free, end, len: (out.length - 1) * STEP };
}

// metres along a track where the bumper is half a metre from what shuts street i of the route
export function stopOn(tr, route, i) {
  const [s, f] = route[i],
    q = pointOn(s, f ? s.stop : s.past);
  let best = 1e9,
    at = 0;
  for (let k = Math.round((i ? tr.end[i - 1] : 0) / STEP); k < tr.p.length && k * STEP <= tr.end[i]; k++) {
    const d = Math.hypot(tr.p[k][0] - q[0], tr.p[k][1] - q[1]);
    if (d < best) (best = d), (at = k * STEP);
  }
  return at - BUS.front - 0.5;
}

// The bus itself: the front axle runs on the track, the back axle is pulled after it. Every place it has been is remembered,
// so when it backs it goes exactly the way it came, and cannot be stuck.
export class Rig {
  constructor(route, s) {
    this.route = route;
    this.tr = track(route);
    this.s = s;
    const p = this.tr.p,
      d = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
    this.back = [[p[0][0] - ((p[1][0] - p[0][0]) / d) * BUS.base, p[0][1] - ((p[1][1] - p[0][1]) / d) * BUS.base]];
    this.pull();
  }
  pull() {
    const p = this.tr.p,
      n = Math.min(p.length - 1, Math.ceil(this.s / STEP));
    for (let i = this.back.length; i <= n; i++) {
      const b = this.back[i - 1],
        f = p[i],
        d = Math.hypot(f[0] - b[0], f[1] - b[1]) || 1;
      this.back.push([f[0] - ((f[0] - b[0]) / d) * BUS.base, f[1] - ((f[1] - b[1]) / d) * BUS.base]);
    }
  }
  // which street of the route the front is in
  get leg() {
    let i = 0;
    while (i < this.route.length - 1 && this.s > this.tr.end[i]) i++;
    return i;
  }
  reroute(route) {
    this.route = route;
    this.tr = track(route);
    this.back.length = Math.min(this.back.length, Math.ceil(this.s / STEP) + 1);
    this.s = Math.min(this.s, this.tr.len);
  }
  move(ds) {
    this.s = Math.max(BUS.base, Math.min(this.tr.len, this.s + ds));
    this.pull();
  }
  // where the axles are, and the way it points (0 is +z, like every vehicle here)
  pose(s = this.s) {
    const f = s / STEP,
      i = Math.min(this.tr.p.length - 1, Math.floor(f)),
      j = Math.min(this.tr.p.length - 1, i + 1),
      t = f - i,
      m = (L) => {
        const a = L[Math.min(i, L.length - 1)],
          b = L[Math.min(j, L.length - 1)];
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      },
      F = m(this.tr.p),
      B = m(this.back),
      yaw = Math.atan2(F[0] - B[0], F[1] - B[1]),
      k = BUS.L / 2 - BUS.front;
    return { f: F, b: B, yaw, u: F[0] - Math.sin(yaw) * k, v: F[1] - Math.cos(yaw) * k };
  }
}
// every way through town a bus can take, with the turns: used to keep the houses clear of it, and by the test
export function sweep(fn) {
  for (const s of OURS)
    for (const f of [true, false]) {
      if (s.id === 'yard' && !f) continue;
      const to = ends([s, f])[1];
      for (const n of AT[to]) {
        if (n[0] === s) continue;
        const r = new Rig([[s, f], n], BUS.base),
          e = n[0].stop ? Math.min(r.tr.len, stopOn(r.tr, r.route, 1)) : r.tr.len;
        for (; r.s < e - 0.01; ) {
          r.move(0.5);
          const p = r.pose();
          fn(p, s.id + '>' + n[0].id);
        }
      }
    }
}
export { same, STEP };
