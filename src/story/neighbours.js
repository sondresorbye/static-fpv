// The people of Ostrey, ten days ago, seen in the dusk from a good distance: long coats, a bag, two children with a ball.
// neighbours(at) returns { g, ball, step(t) }. at(u, v): the place in the street in metres. The shapes are plain, for they are
// never nearer than fifteen metres and only there for three seconds.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const tint = (g, c) => {
    const n = g.attributes.position.count,
      a = new Float32Array(n * 3),
      k = new T.Color(c);
    for (let i = 0; i < n; i++) k.toArray(a, i * 3);
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    return g.index ? g.toNonIndexed() : g;
  },
  // a tube from a to b
  limb = (a, b, r, q, c) => {
    const A = new T.Vector3(...a),
      d = new T.Vector3(...b).sub(A),
      g = new T.CylinderGeometry(r, q, d.length(), 7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), d.clone().normalize()));
    return tint(g.translate(...A.addScaledVector(d, 0.5).toArray()), c);
  },
  ball = (x, y, z, r, c, sy = 1.15, sz = 1.05) => tint(new T.SphereGeometry(r, 12, 9).scale(1, sy, sz).translate(x, y, z), c);
// everything is for a person of 1.75 m, a child is the same with a bigger head and scaled down
function person(o) {
  const g = new T.Group(),
    mat = person.mat || (person.mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })),
    add = (l, y) => {
      const m = new T.Mesh(mergeGeometries(l), mat);
      m.position.y = y;
      m.castShadow = true;
      g.add(m);
      return m;
    },
    hem = o.coat,
    prof = [[0.215 + (o.skirt || 0), hem], [0.2, hem + 0.2], [0.168, 1.0], [0.158, 1.12], [0.185, 1.32], [0.175, 1.42], [0.09, 1.5], [0.055, 1.53]].map((p) => new T.Vector2(...p)),
    hd = o.kid ? 0.135 : 0.105;
  const body = [
    tint(new T.LatheGeometry(prof, 14).scale(1.08, 1, 0.74), o.c),
    limb([0, 1.5, 0], [0, 1.58, 0.01], 0.05, 0.05, '#7a5a48'),
    ball(0, 1.66, 0.015, hd * 0.93, '#8a6a56', 1.18),
  ];
  if (o.scarf) body.push(ball(0, 1.675, -0.012, hd * 1.06, o.scarf, 1.17), ball(0, 1.515, 0.02, 0.085, o.scarf, 0.6));
  else body.push(ball(0, 1.7, -0.018, hd * 1.02, o.hat || '#2a1f18', 1.0));
  add(body, 0);
  const parts = { g, legs: [], arms: [] };
  for (const s of [1, -1]) {
    parts.legs.push(add([limb([s * 0.085, 0, 0], [s * 0.085, -0.42, 0.01], 0.075, 0.055, o.leg), limb([s * 0.085, -0.42, 0.01], [s * 0.085, -0.82, -0.02], 0.055, 0.042, o.leg), ball(s * 0.085, -0.835, 0.045, 0.055, '#17130f', 0.75, 2.1)], 0.88));
    const arm = [limb([s * 0.2, 0, 0], [s * 0.235, -0.28, -0.01], 0.056, 0.047, o.c), limb([s * 0.235, -0.28, -0.01], [s * 0.225, -0.53, 0.05], 0.045, 0.036, o.c), ball(s * 0.225, -0.57, 0.06, 0.036, '#7a5a48', 1.3)];
    if (o.bag && s > 0) arm.push(tint(new T.BoxGeometry(0.1, 0.27, 0.32).translate(s * 0.235, -0.79, 0.05), o.bag), limb([s * 0.235, -0.6, 0.0], [s * 0.235, -0.67, 0.05], 0.01, 0.01, o.bag));
    parts.arms.push(add(arm, 1.4));
  }
  g.scale.setScalar(o.kid || o.tall || 1);
  return parts;
}
// from, to: metres in the street. v: metres a second
const WHO = [
  { c: '#3a3430', leg: '#1d1c1e', coat: 0.62, hat: '#26221f', bag: '#4a3522', from: [-60, 9], to: [-40, 4.5], v: 1.25 },
  { c: '#5d2f2b', leg: '#2a2422', coat: 0.42, skirt: 0.05, scarf: '#b9a98a', bag: '#6b6a5a', tall: 0.94, from: [-46, 6.6], to: [-66, 13.4], v: 1.1 },
  { c: '#2f3a44', leg: '#22242a', coat: 0.78, from: [-36, 2.4], to: [-60, 7.6], v: 1.35, tall: 1.02 },
  { c: '#6a6152', leg: '#2b2723', coat: 0.5, skirt: 0.04, scarf: '#43546a', tall: 0.92, from: [-49.5, 4.1], to: [-49.4, 4.0], v: 0 },
  { c: '#42403a', leg: '#26241f', coat: 0.72, hat: '#3a352c', from: [-48.7, 3.7], to: [-48.9, 3.8], v: 0 },
];
const KIDS = [
  { c: '#a3482c', leg: '#2c3340', coat: 0.84, kid: 0.7, u: -65.4, v: 14.9 },
  { c: '#c39a3a', leg: '#3a3a3a', coat: 0.84, kid: 0.63, hat: '#7a2f2a', u: -60.6, v: 11.4 },
];
export function neighbours(at, rest) {
  const g = new T.Group(),
    P = WHO.map((o) => ({ o, ...person(o) })),
    K = KIDS.map((o) => ({ o, ...person(o) })),
    B = new T.Mesh(new T.SphereGeometry(0.12, 18, 12), new T.MeshStandardMaterial({ color: '#a8231a', roughness: 0.55 }));
  B.castShadow = true;
  g.add(B, ...P.map((p) => p.g), ...K.map((p) => p.g));
  const swing = (p, a, k) => {
    for (const s of [0, 1]) {
      const w = (s ? 1 : -1) * Math.sin(a) * k;
      p.legs[s].rotation.x = w;
      p.arms[s].rotation.x = -w * 0.6;
    }
  };
  return {
    g,
    ball: B,
    // t: seconds, or null when everybody is gone. Then only the ball is left, where it stopped
    step(t) {
      for (const p of [...P, ...K]) p.g.visible = t !== null;
      if (t === null) return B.position.set(...at(...rest, 0.12));
      for (const p of P) {
        const { from: a, to: b, v } = p.o,
          l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          s = v * t,
          x = at(a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l, 0);
        p.g.position.set(...x);
        p.g.rotation.y = v ? Math.atan2(b[0] - a[0], b[1] - a[1]) : p.o.scarf ? 2.1 : -1.0;
        const f = s * 4.3 + l;
        swing(p, v ? f : 0, v ? 0.42 : 0);
        p.g.position.y += v ? 0.02 * Math.cos(f * 2) : 0;
        if (!v) p.arms[0].rotation.x = p.o.scarf ? -0.5 - 0.4 * Math.sin(t * 3.1) : -0.2;
      }
      // the ball goes from one to the other in a second and a bit
      const u = (t + 0.5) / 1.25,
        n = Math.floor(u),
        f = u - n,
        e = f * (1.6 - 0.6 * f),
        A = KIDS[n % 2],
        C = KIDS[(n + 1) % 2],
        q = (o, k) => [o.u + k * (KIDS[0] === o ? 0.45 : -0.45), o.v + k * (KIDS[0] === o ? -0.33 : 0.33)],
        a = q(A, 1),
        c = q(C, 1);
      B.position.set(...at(a[0] + (c[0] - a[0]) * e, a[1] + (c[1] - a[1]) * e, 0.12 + 0.3 * Math.abs(Math.sin(e * 6.28)) * (1 - e)));
      B.rotation.x = u * 9;
      K.forEach((p, i) => {
        const o = p.o,
          z = KIDS[1 - i],
          kick = n % 2 === i ? Math.exp(-((f / 0.16) ** 2)) : f > 0.8 && n % 2 !== i ? (f - 0.8) * -2.2 : 0;
        p.g.position.set(...at(o.u + 0.07 * Math.sin(t * 5 + i), o.v, 0.03 * Math.abs(Math.sin(t * 7 + i * 2))));
        p.g.rotation.y = Math.atan2(z.u - o.u, z.v - o.v);
        p.legs[0].rotation.x = -kick * 1.1;
        p.legs[1].rotation.x = 0.12 * Math.sin(t * 7 + i);
        p.arms[0].rotation.x = 0.5 * kick + 0.2;
        p.arms[1].rotation.x = -0.7 * kick - 0.2;
        p.arms[0].rotation.z = 0.35;
        p.arms[1].rotation.z = -0.35;
      });
    },
    free() {
      g.traverse((m) => m.geometry && m.geometry.dispose());
    },
  };
}
