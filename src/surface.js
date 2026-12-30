// The fine structure of walls, floors, metal and wood: one tileable picture made at the start, and the relief that is made of it.
import * as T from 'three';
import { clamp, lerp, rng } from './util.js';

// 512 x 512. r = height: grain, lumps and pits, 0.5 in the middle. g = cracks and scratches, 0 where there are none.
// b = streaks along v, evenly spread 0..1. a = patches from large to small, evenly spread 0..1, so that a threshold is a share of the area.
function* surfaceTexture() {
  const N = 512,
    M = N - 1,
    R = rng(907),
    f = () => new Float32Array(N * N),
    A = f(),
    B = f(),
    C = f(),
    D = f(),
    // value noise with n cells across and m down
    oct = (o, n, m, a) => {
      const v = Float32Array.from({ length: n * m }, R),
        ix = new Uint16Array(N),
        wx = new Float32Array(N);
      for (let x = 0; x < N; x++) {
        const q = (x * n) / N,
          t = q - (q | 0);
        ix[x] = q | 0;
        wx[x] = t * t * (3 - 2 * t);
      }
      for (let y = 0; y < N; y++) {
        const q = (y * m) / N,
          t = q - (q | 0),
          w = t * t * (3 - 2 * t),
          j = (q | 0) * n,
          k = (((q | 0) + 1) % m) * n;
        for (let x = 0; x < N; x++) {
          const i = ix[x],
            i1 = (i + 1) % n,
            u = wx[x];
          o[y * N + x] += a * lerp(lerp(v[j + i], v[j + i1], u), lerp(v[k + i], v[k + i1], u), w);
        }
      }
    };
  for (const [n, a] of [[16, 0.2], [32, 0.2], [64, 0.24], [128, 0.24], [256, 0.22]]) oct(A, n, n, a), yield;
  for (const [n, m, a] of [[16, 2, 0.24], [32, 3, 0.3], [64, 4, 0.34], [128, 5, 0.3], [256, 9, 0.2], [32, 32, 0.12]]) oct(C, n, m, a), yield;
  for (const [n, a] of [[4, 0.42], [8, 0.5], [16, 0.42], [32, 0.3], [64, 0.2], [128, 0.14], [256, 0.09]]) oct(D, n, n, a), yield;
  // pits with a soft bottom, and a few grains that stand up
  for (let i = 0; i < 2600; i++) {
    if (i % 500 === 0) yield;
    const r = 0.9 + Math.pow(R(), 6) * 5,
      x = R() * N,
      y = R() * N,
      h = R() < 0.72 ? -0.3 - 0.3 * R() : 0.28;
    for (let b = -Math.ceil(r); b <= r; b++)
      for (let a = -Math.ceil(r); a <= r; a++) {
        const d = (a * a + b * b) / (r * r);
        if (d < 1) A[((y + b) & M) * N + ((x + a) & M)] += h * (1 - d);
      }
  }
  const dot = (x, y, v) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = x - i,
        w = y - j;
      for (const [a, b, k] of [[0, 0, (1 - u) * (1 - w)], [1, 0, u * (1 - w)], [0, 1, (1 - u) * w], [1, 1, u * w]]) {
        const q = ((j + b) & M) * N + ((i + a) & M);
        B[q] = Math.max(B[q], v * Math.min(1, k * 1.7));
      }
    },
    // a crack wanders, thins out, and splits now and then
    crack = (x, y, an, l, v) => {
      let t = an;
      for (let s = 0; s < l; s++) {
        if (R() < 0.14) t += (R() - 0.5) * 1.5;
        t += (an - t) * 0.06;
        x += Math.cos(t);
        y += Math.sin(t);
        dot(x, y, v * (1 - (0.75 * s) / l));
        if (l > 30 && R() < 0.011) crack(x, y, t + (R() < 0.5 ? 1 : -1) * (0.5 + R() * 0.7), (l - s) * 0.5, v * 0.8);
      }
    };
  for (let i = 0; i < 11; i++) crack(R() * N, R() * N, R() * 6.283, 90 + R() * 230, 0.75 + 0.25 * R());
  // scratches: straight, short and faint
  for (let i = 0; i < 150; i++) {
    const an = (R() - 0.5) * 1.1 + (R() < 0.3 ? 1.57 : 0),
      l = 8 + R() * R() * 70,
      v = 0.12 + 0.26 * R(),
      x = R() * N,
      y = R() * N;
    for (let s = 0; s < l; s++) dot(x + Math.cos(an) * s, y + Math.sin(an) * s, v * Math.min(1, (l - s) / 6));
  }
  const even = (o) => {
      const h = new Uint32Array(4096);
      let lo = 1e9,
        hi = -1e9;
      for (const v of o) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      const q = 4095 / (hi - lo);
      for (const v of o) h[((v - lo) * q) | 0]++;
      for (let i = 1; i < 4096; i++) h[i] += h[i - 1];
      for (let i = 0; i < o.length; i++) o[i] = h[((o[i] - lo) * q) | 0] / o.length;
    },
    d = new Uint8Array(N * N * 4);
  even(C);
  yield;
  even(D);
  yield;
  let m = 0;
  for (const v of A) m += v / A.length;
  for (let i = 0; i < N * N; i++) {
    d[i * 4] = clamp(0.5 + (A[i] - m) * 0.95, 0, 1) * 255;
    d[i * 4 + 1] = clamp(B[i], 0, 1) * 255;
    d[i * 4 + 2] = C[i] * 255;
    d[i * 4 + 3] = D[i] * 255;
  }
  const t = new T.DataTexture(d, N, N);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 6;
  t.needsUpdate = true;
  return t;
}
let ST;
// in small steps, for quiet.js, or all at once
export function* surfacing() {
  if (!ST) ST = yield* surfaceTexture();
}
export const surface = () => {
  for (const _ of surfacing());
  return ST;
};

// For the head of a fragment shader. gH: height of the surface in metres, set where the colour is worked out.
// line(): a line of half width w at the distance d, p metres to a pixel. Thinner than a pixel it fades instead of breaking up.
export const SURF_HEAD = `uniform sampler2D uS; float gH=0.;
float line(float d,float w,float p){ p=max(p,w*.5); return clamp((w-d)/p+.5,0.,1.)*min(1.,2.*w/p); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.2)))*437.5); }`;
// The slope of gH turns the normal, less and less up to 40 m. Most of a room has no sun, only light from all round, and there a slope
// would hardly show: gR says how much a spot faces the brighter side, for the light from all round.
// Closer than a metre or so (6 mm to a pixel) the grain would be a slope for every dot, and low sun makes noise of it: there it is flatter.
export const SURF_NORMAL = `#include <normal_fragment_maps>
 float gR; { vec3 n0=normal, sx=dFdx(vViewPosition), sy=dFdy(vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1);
  vec2 dh=clamp(vec2(dFdx(gH),dFdy(gH)),-.8*length(sx),.8*length(sx))*(1.-smoothstep(14.,40.,vViewPosition.z))*clamp(length(sx)/.006,.12,1.); normal=normalize(abs(det)*normal+sign(det)*(dh.x*r1+dh.y*r2)); gR=dot(normal-n0,(viewMatrix*vec4(.5,.74,.45,0.)).xyz); }`;
