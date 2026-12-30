// The tank for the offline test. Built in code, no borrowed model. Local space: forward +z, left +x, y 0 where the tracks touch the ground.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export const TRACK = { x: 1.42, w: 0.56, r: 0.34, n: 84 };
// x along the hull (z), y up: the wheels and where the band goes
const WH = [-2.05, -1.22, -0.4, 0.42, 1.25, 2.08],
  WY = 0.42,
  IDL = [2.95, 0.72, 0.3],
  SPR = [-2.95, 0.74, 0.31];
export const CONTACT = [...WH.map((z) => [z, 0]), [2.55, 0.12], [2.95, 0.34], [3.22, 0.62], [-2.55, 0.12], [-2.95, 0.36], [-3.24, 0.66]];
class Bag {
  constructor() {
    this.g = [];
  }
  add(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), s ? new T.Vector3(...s) : new T.Vector3(1, 1, 1));
    g.applyMatrix4(m);
    if (s && s[0] * s[1] * s[2] < 0) {
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (const a of [p, n]) for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) [a[i + 3 + k], a[i + 6 + k]] = [a[i + 6 + k], a[i + 3 + k]];
    }
    this.g.push(g);
    return this;
  }
  box(w, h, d, x, y, z, rx, ry, rz, r = 0.012) {
    return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), x, y, z, rx, ry, rz);
  }
  // cylinder along an axis
  cyl(r, l, x, y, z, ax = 'x', n = 24, r2 = r) {
    return this.add(new T.CylinderGeometry(r2, r, l, n), x, y, z, ax === 'z' ? Math.PI / 2 : 0, 0, ax === 'x' ? Math.PI / 2 : 0);
  }
  tube(pts, r, n = 40, m = 7) {
    return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), n, r, m));
  }
  // a plate shape seen from the side (z, y), w wide
  side(pts, w, x, bev = 0.02) {
    const s = new T.Shape(pts.map(([z, y]) => new T.Vector2(z, y))),
      g = new T.ExtrudeGeometry(s, { depth: w - 2 * bev, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -(w - 2 * bev) / 2);
    g.rotateY(-Math.PI / 2);
    return this.add(g, x, 0, 0);
  }
  done() {
    const g = mergeGeometries(this.g);
    this.g = [];
    return g;
  }
}
function band() {
  // the closed line of the track, as evenly spaced points with direction
  const P = [],
    arc = (c, a, b, r, n) => {
      for (let i = 0; i <= n; i++) {
        const t = a + ((b - a) * i) / n;
        P.push([c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r]);
      }
    };
  const e = 0.045,
    D = Math.PI / 180;
  arc([WH[0], WY - 0.04], -125 * D, -90 * D, 0.34 + e, 6);
  arc([WH[5], WY - 0.04], -90 * D, -55 * D, 0.34 + e, 6);
  arc(IDL, -50 * D, 95 * D, IDL[2] + e, 14);
  for (let i = 1; i < 24; i++) {
    const z = 2.9 - (5.8 * i) / 24;
    P.push([z, 1.07 - 0.035 * Math.abs(Math.sin(((z + 2.95) / 5.9) * Math.PI * 4))]);
  }
  arc(SPR, 85 * D, 230 * D, SPR[2] + e, 14);
  const c = new T.CatmullRomCurve3(P.map(([z, y]) => new T.Vector3(0, y, z)), true, 'centripetal');
  c.arcLengthDivisions = 1200;
  return c;
}
export function buildTank(mats, rnd) {
  const g = new T.Group(),
    B = new Bag(),
    put = (geo, m, p = g) => {
      const o = new T.Mesh(geo, m);
      o.castShadow = o.receiveShadow = true;
      p.add(o);
      return o;
    };
  // --- hull
  B.side([[-3.25, 0.62], [-2.7, 0.44], [2.55, 0.44], [3.32, 0.86], [3.38, 0.94], [1.72, 1.5], [-3.2, 1.5], [-3.42, 1.25]], 2.2, 0);
  for (const s of [-1, 1]) {
    B.side([[-3.36, 1.16], [3.1, 1.16], [3.5, 0.98], [3.56, 1.0], [3.16, 1.24], [1.75, 1.47], [-3.2, 1.5], [-3.4, 1.36]], 0.72, s * 1.44, 0.012); // over the tracks
    B.box(0.6, 0.02, 0.5, s * 1.44, 0.96, 3.62, 0.75, 0, 0); // mud flap in front, bent
    // boxes along the side
    for (let i = 0; i < 5; i++) B.box(0.5, 0.2 + 0.05 * rnd(), 0.88, s * 1.5, 1.6, -2.6 + i * 0.95, 0, 0, 0, 0.03), B.box(0.02, 0.07, 0.06, s * 1.76, 1.62, -2.6 + i * 0.95 + 0.25);
    // lamps with a cage
    B.cyl(0.11, 0.14, s * 0.92, 1.36, 2.42, 'z', 28);
    for (const k of [-0.13, 0, 0.13]) B.tube([[s * 0.92 + k, 1.2, 2.5], [s * 0.92 + k * 1.05, 1.36, 2.62], [s * 0.92 + k * 1.05, 1.5, 2.55], [s * 0.92 + k, 1.54, 2.36]], 0.011, 14, 6);
    B.tube([[s * 0.92 - 0.15, 1.36, 2.5], [s * 0.92, 1.36, 2.62], [s * 0.92 + 0.15, 1.36, 2.5]], 0.011, 12, 6);
    // tow hooks and shackles, low in front
    B.box(0.09, 0.24, 0.2, s * 0.72, 0.76, 3.2, -0.5);
    B.add(new T.TorusGeometry(0.085, 0.024, 8, 18), s * 0.72, 0.7, 3.36, 0.3, 0.2);
  }
  // reactive blocks on the front plate, three rows, not quite straight, one missing
  const tilt = Math.atan2(1.5 - 0.94, 3.38 - 1.72);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 7; c++) {
      if (r === 1 && c === 5) continue;
      const t = (r + 0.6) / 4.3,
        z = 3.3 - t * 1.62,
        y = 0.985 + t * 0.545 + 0.055,
        x = (c - 3) * 0.292;
      if (r === 3 && Math.abs(c - 3) < 2) continue;
      B.box(0.272, 0.1, 0.345, x, y, z, tilt + (rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.03, 0, 0.014);
      for (const q of [-0.1, 0.1]) B.cyl(0.013, 0.02, x + q, y + 0.052, z, 'y', 6);
    }
  // on the nose, below: spare links, and a splash plate over the driver
  for (let i = 0; i < 6; i++) B.box(0.29, 0.13, 0.07, -0.8 + i * 0.32, 0.68, 3.1, -0.98 + (rnd() - 0.5) * 0.06, 0, (rnd() - 0.5) * 0.05, 0.02);
  B.box(1.5, 0.09, 0.02, 0, 1.56, 1.9, -0.5);
  B.cyl(0.33, 0.06, 0, 1.53, 1.42, 'y', 30);
  for (const x of [-0.17, 0, 0.17]) B.box(0.15, 0.07, 0.1, x, 1.57, 1.78, 0, x * -1.2);
  // bolts along the edge of the front plate, belly plates
  for (let i = 0; i < 15; i++) B.cyl(0.018, 0.02, -1.0 + i * 0.143, 0.89, 3.37, 'z', 6);
  for (let i = 0; i < 4; i++) B.box(1.5, 0.02, 0.9, 0, 0.435, -1.9 + i * 1.12);
  // stern: log and barrels
  B.cyl(0.17, 2.7, 0, 1.38, -3.62, 'x', 14);
  for (const s of [-1, 1]) B.cyl(0.29, 0.85, s * 0.72, 1.78, -3.4, 'x', 24);
  // tow cable over the front
  B.tube([[-1.08, 1.47, 2.0], [-1.0, 1.36, 2.6], [-0.72, 1.12, 3.2], [-0.2, 1.05, 3.36], [0.5, 1.09, 3.3], [0.95, 1.3, 2.75], [1.12, 1.5, 1.6], [1.14, 1.55, 0.2]], 0.021, 90, 8);
  put(B.done(), mats.paint);
  // skirts: rubber in panels, some torn
  for (const s of [-1, 1])
    for (let i = 0; i < 7; i++) {
      if (s > 0 && i === 5) continue;
      const z0 = -3.1 + i * 0.88,
        d = 0.42 + 0.06 * rnd() - (i === 6 ? 0.12 : 0),
        a = (rnd() - 0.5) * 0.09;
      B.box(0.022, d, 0.86, s * 1.8 + s * a * 0.2, 1.17 - d / 2, z0 + 0.43, 0, 0, s * (0.05 + a), 0.008);
      if (i > 2) for (const q of [-0.2, 0.2]) B.box(0.09, 0.27, 0.35, s * 1.87, 1.12, z0 + 0.43 + q, 0, 0, s * 0.04, 0.012);
    }
  put(B.done(), mats.rubber);
  // --- running gear
  const wheel = () => {
    const w = new Bag();
    for (const k of [-0.15, 0.15]) {
      w.add(new T.LatheGeometry([[0.0, -0.05], [0.09, -0.06], [0.1, -0.03], [0.22, -0.015], [0.27, -0.05], [0.31, -0.06]].concat([[0.31, 0.06], [0.27, 0.05], [0.0, 0.05]]).map(([r, y]) => new T.Vector2(r, y)), 36), k, 0, 0, 0, 0, Math.PI / 2 * Math.sign(k));
      for (let i = 0; i < 10; i++) w.cyl(0.014, 0.03, k + Math.sign(k) * 0.045, Math.cos(i * 0.628) * 0.14, Math.sin(i * 0.628) * 0.14, 'x', 6);
      for (let i = 0; i < 5; i++) w.box(0.03, 0.17, 0.035, k + Math.sign(k) * 0.03, Math.cos(i * 1.2566) * 0.185, Math.sin(i * 1.2566) * 0.185, i * 1.2566);
    }
    return w.done();
  };
  const tyre = () => {
    const w = new Bag();
    for (const k of [-0.15, 0.15]) w.add(new T.TorusGeometry(0.318, 0.035, 8, 40), k, 0, 0, 0, Math.PI / 2, 0, [1, 1, 2.1]);
    return w.done();
  };
  const W = wheel(),
    Y = tyre(),
    wheels = [];
  for (const s of [-1, 1]) {
    for (const z of WH) {
      const o = new T.Group();
      o.position.set(s * TRACK.x, WY - 0.0, z);
      put(W, mats.steel, o);
      put(Y, mats.rubber, o);
      g.add(o);
      wheels.push(o);
    }
    for (const [z, y, r] of [IDL, SPR]) {
      const w = new Bag();
      for (const k of [-0.18, 0.18]) {
        w.cyl(r - 0.05, 0.05, k, 0, 0, 'x', 30);
        for (let i = 0; i < 13; i++) w.box(0.05, 0.07, 0.07, k, Math.cos((i / 13) * 6.2832) * (r - 0.02), Math.sin((i / 13) * 6.2832) * (r - 0.02), -(i / 13) * 6.2832);
      }
      w.cyl(0.12, 0.42, 0, 0, 0, 'x', 20);
      const o = put(w.done(), mats.steel);
      o.position.set(s * TRACK.x, y, z);
      wheels.push(o);
    }
  }
  // one link: two pads, a bar that bites, pins that stick out, a horn on the inside. y out from the band
  const L = new Bag();
  L.box(0.25, 0.034, 0.118, -0.14, 0, 0, 0, 0, 0, 0.008).box(0.25, 0.034, 0.118, 0.14, 0, 0, 0, 0, 0, 0.008);
  L.box(0.54, 0.03, 0.024, 0, 0.028, 0.02, 0, 0, 0, 0.006).box(0.2, 0.022, 0.02, -0.15, 0.024, -0.035, 0, 0.35).box(0.2, 0.022, 0.02, 0.15, 0.024, -0.035, 0, -0.35);
  L.cyl(0.015, 0.6, 0, 0, 0.068, 'x', 10);
  L.box(0.03, 0.075, 0.06, 0, -0.045, 0);
  const lg = L.done(),
    curve = band(),
    len = curve.getLength(),
    n = Math.round(len / 0.137),
    links = [-1, 1].map((s) => {
      const m = new T.InstancedMesh(lg, mats.track, n);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      g.add(m);
      return [m, s];
    });
  // the band is looked up often: a table
  const K = 600, tab = [];
  for (let i = 0; i <= K; i++) tab.push([curve.getPointAt((i / K) % 1), curve.getTangentAt((i / K) % 1)]);
  const M = new T.Matrix4(), X = new T.Vector3(1, 0, 0), NX = new T.Vector3(-1, 0, 0), up = new T.Vector3(), tn = new T.Vector3(), ps = new T.Vector3();
  // --- turret
  const t = new T.Group();
  t.position.set(0, 1.5, 0.05);
  g.add(t);
  const pr = [[0, 0.62], [0.35, 0.615], [0.72, 0.56], [0.98, 0.42], [1.14, 0.22], [1.16, 0.08], [1.02, 0.0], [0, 0]].map(([r, y]) => new T.Vector2(r, y)).reverse();
  B.add(new T.LatheGeometry(pr, 56), 0, 0, -0.1, 0, 0, 0, [1.06, 1, 1.14]);
  B.cyl(1.0, 0.07, 0, -0.01, 0, 'y', 48);
  for (const s of [-1, 1]) {
    // wedge blocks on the cheeks, in two layers
    for (let i = 0; i < 4; i++) {
      const a = 0.32 + i * 0.3,
        r = 1.26 - i * 0.02;
      B.box(0.38, 0.13, 0.46, s * Math.sin(a) * r, 0.4, Math.cos(a) * r - 0.02, 0.36, s * a, 0, 0.018);
      B.box(0.38, 0.13, 0.42, s * Math.sin(a) * r, 0.19, Math.cos(a) * r - 0.02, -0.3, s * a, 0, 0.018);
    }
    for (let i = 0; i < 4; i++) B.cyl(0.042, 0.24, s * (1.2 + 0.02 * i), 0.36 + 0.02 * i, 0.12 - i * 0.16, 'z', 14); // smoke tubes
    B.box(0.34, 0.3, 0.75, s * 1.12, 0.26, -0.85, 0, s * 0.3, 0, 0.03);
  }
  B.box(1.7, 0.36, 0.5, 0, 0.3, -1.42, 0, 0, 0, 0.04); // bin behind
  B.cyl(0.3, 0.1, 0.42, 0.66, -0.15, 'y', 30).cyl(0.27, 0.06, -0.45, 0.62, -0.2, 'y', 30);
  B.box(0.3, 0.24, 0.32, -0.5, 0.68, 0.42, 0, 0, 0, 0.025).box(0.2, 0.2, 0.24, 0.62, 0.72, 0.3, 0, 0.2, 0, 0.02); // sights
  B.cyl(0.15, 0.2, 0.32, 0.36, 1.18, 'z', 26); // the lamp beside the gun, dead
  // machine gun on the roof
  B.box(0.1, 0.13, 0.55, 0.45, 0.97, 0.05).cyl(0.02, 1.0, 0.45, 0.98, 0.75, 'z', 12).box(0.16, 0.2, 0.26, 0.6, 0.93, 0.02).cyl(0.025, 0.24, 0.45, 0.82, 0, 'y', 10);
  // the cage against drones: posts, frame, bars, net
  for (const x of [-1.05, 1.05]) for (const z of [-1.3, 0.75]) B.tube([[x * 0.92, 0.4, z * 0.88], [x * 1.05, 1.0, z], [x, 1.5, z]], 0.021, 8, 7);
  for (const z of [-1.55, 0.98]) B.cyl(0.02, 2.5, 0, 1.5, z, 'x', 8);
  for (const x of [-1.24, 1.24]) B.cyl(0.02, 2.55, x, 1.5, -0.28, 'z', 8);
  for (let i = 1; i < 17; i++) B.cyl(0.0065, 2.53, -1.24 + i * 0.146, 1.5 - 0.035 * Math.sin((i / 17) * 3.14) + (rnd() - 0.5) * 0.02, -0.28, 'z', 5);
  for (let i = 1; i < 9; i++) B.cyl(0.0065, 2.48, 0, 1.508, -1.55 + i * 0.281, 'x', 5);
  put(B.done(), mats.paint, t);
  // gun: sleeve in pieces, evacuator, muzzle
  const q = new T.Group();
  q.position.set(0, 0.3, 1.02);
  t.add(q);
  B.box(0.5, 0.36, 0.42, 0, 0, 0.12, 0, 0, 0, 0.09);
  let z = 0.3;
  for (const [l, r] of [[0.75, 0.115], [0.85, 0.108], [0.55, 0.142], [0.95, 0.1], [0.95, 0.094], [0.3, 0.084]]) {
    B.cyl(r, l - 0.03, 0, 0, z + l / 2, 'z', 28).cyl(r + 0.012, 0.045, 0, 0, z + 0.03, 'z', 28);
    z += l;
  }
  const mz = new T.LatheGeometry([[0.0625, 0], [0.084, 0], [0.086, 0.1], [0.0625, 0.1], [0.0625, -0.8]].map(([r, y]) => new T.Vector2(r, y)), 28);
  B.add(mz, 0, 0, z - 0.02, Math.PI / 2);
  put(B.done(), mats.paint, q);
  q.rotation.x = -0.02;
  // rags, whip antenna
  const whip = put(new Bag().tube([[-0.8, 0.55, -1.0], [-0.84, 1.6, -1.1], [-0.95, 2.6, -1.35], [-1.15, 3.3, -1.8]], 0.009, 30, 5).done(), mats.rubber, t);
  void whip;
  // the slit of the one lamp that works
  const lamp = new T.Mesh(new T.PlaneGeometry(0.13, 0.026), mats.lamp);
  lamp.position.set(-0.92, 1.37, 2.495);
  g.add(lamp);
  return {
    g, turret: t, gun: q, lamp,
    // s: metres driven
    roll(s) {
      for (const o of wheels) o.rotation.x = s / 0.34;
      for (const [m, d] of links) {
        for (let i = 0; i < n; i++) {
          let u = (((i / n - s / len) % 1) + 1) % 1; // on the ground the band stands still, on top it goes forward
          const k = u * K, a = k | 0, f = k - a, A = tab[a], C = tab[a + 1];
          ps.copy(A[0]).lerp(C[0], f);
          tn.copy(A[1]).lerp(C[1], f).normalize();
          up.crossVectors(tn, X).negate(); // out of the band
          M.makeBasis(NX, up, tn).setPosition(d * TRACK.x, ps.y, ps.z);
          m.setMatrixAt(i, M);
        }
        m.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
