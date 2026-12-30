// A flown line for a film: where the drone is and how it leans, from a few points in time. It leans the way a real one has to: the
// motors only push along its own axis, so the axis is where gravity, the air and the change of speed together say it must be.
// That is why a hard turn banks and a fast line has the nose down, and why nothing here can float.
//   new Flight([[t, x, y, z], ...], { aim: [[t, x, y, z], ...], tilt, seed })     y is the height in the world
//   f.at(t)   { p, v, q, cam, g, om }   g: the push in g, om: how fast the motors turn, 0 to 1
// aim: where the nose is turned. Without it, along the way it flies
import * as T from 'three';
import { clamp } from '../util.js';
const HZ = 120,
  G = 9.81,
  DRAG = 0.0118, // of the speed squared: about 105 km/h with the nose 45 degrees down
  UP = new T.Vector3(0, 1, 0),
  X = new T.Vector3(1, 0, 0);
// a curve through the points whose turns are smooth too (natural cubic spline)
function spline(t, y) {
  const n = t.length,
    m = new Float64Array(n),
    c = new Float64Array(n),
    d = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) {
    const a = t[i] - t[i - 1],
      b = t[i + 1] - t[i],
      k = 2 * (a + b) - a * c[i - 1];
    c[i] = b / k;
    d[i] = (6 * ((y[i + 1] - y[i]) / b - (y[i] - y[i - 1]) / a) - a * d[i - 1]) / k;
  }
  for (let i = n - 2; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1];
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > t[i + 1]) i++;
    const h = t[i + 1] - t[i],
      a = (t[i + 1] - x) / h,
      b = (x - t[i]) / h;
    return a * y[i] + b * y[i + 1] + (((a * a * a - a) * m[i] + (b * b * b - b) * m[i + 1]) * h * h) / 6;
  };
}
export class Flight {
  constructor(pts, o = {}) {
    const t = pts.map((p) => p[0]),
      f = [1, 2, 3].map((k) => spline(t, pts.map((p) => p[k]))),
      A = o.aim,
      a = A && [1, 2, 3].map((k) => spline(A.map((p) => p[0]), A.map((p) => p[k]))),
      s = o.seed || 1;
    this.t0 = t[0];
    this.t1 = t[t.length - 1];
    this.tilt = ((o.tilt ?? 32) * Math.PI) / 180;
    this.n = Math.ceil((this.t1 - this.t0) * HZ) + 1;
    this.r = [];
    const P = (x) => f.map((g) => g(clamp(x, this.t0, this.t1))),
      e = 1 / 60,
      q = new T.Quaternion(),
      q1 = new T.Quaternion(),
      M = new T.Matrix4(),
      B = new T.Vector3(),
      N = new T.Vector3(),
      R = new T.Vector3();
    for (let i = 0; i < this.n; i++) {
      const x = this.t0 + i / HZ,
        c = clamp(x, this.t0 + e, this.t1 - e),
        p = P(x),
        u = P(c - e),
        w = P(c + e),
        o0 = P(c),
        v = w.map((k, j) => (k - u[j]) / (2 * e)),
        ac = w.map((k, j) => (k - 2 * o0[j] + u[j]) / (e * e)),
        sp = Math.hypot(...v);
      B.set(...ac.map((k, j) => k + DRAG * sp * v[j] + (j === 1 ? G : 0)));
      const g = B.length() / G;
      B.normalize();
      if (a) {
        const l = a.map((h) => h(clamp(x, A[0][0], A[A.length - 1][0])));
        N.set(l[0] - p[0], 0, l[2] - p[2]);
      } else N.set(v[0], 0, v[2]);
      if (N.lengthSq() < 1e-4) N.set(0, 0, -1);
      // the nose, as near to that as the lean allows
      N.addScaledVector(B, -N.dot(B)).normalize();
      R.crossVectors(N, B);
      M.makeBasis(R, B, N.clone().negate());
      q1.setFromRotationMatrix(M);
      // hands and motors need a moment, and the air is never still
      i ? q.slerp(q1, 1 - Math.exp(-15 / HZ)) : q.copy(q1);
      const j = 0.0035 + 0.00012 * sp,
        w3 = [Math.sin(x * 23.1 + s) + 0.7 * Math.sin(x * 41.7 + s * 2), Math.sin(x * 27.7 + s * 3) + 0.6 * Math.sin(x * 53.3), Math.sin(x * 19.3 + s * 5) + 0.8 * Math.sin(x * 37.1 + s)];
      this.r.push({
        p,
        v,
        g,
        sp,
        q: q.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(w3[0] * j, w3[1] * j * 0.6, w3[2] * j))),
        om: Math.sqrt(clamp(g / 5.2, 0.02, 1)),
      });
    }
  }
  at(t) {
    const k = clamp((t - this.t0) * HZ, 0, this.n - 1.001),
      a = this.r[k | 0],
      b = this.r[(k | 0) + 1],
      u = k % 1,
      m = (x, y) => x.map((v, i) => v + (y[i] - v) * u),
      q = a.q.clone().slerp(b.q, u);
    return { p: m(a.p, b.p), v: m(a.v, b.v), sp: a.sp, g: a.g, om: a.om, q, cam: q.clone().multiply(new T.Quaternion().setFromAxisAngle(X, this.tilt)) };
  }
}
export { UP };
