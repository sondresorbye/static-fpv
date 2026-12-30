// The Night Drive: the road, the burned forest, the railway bank, and the light. Everything here is only scenery and what one can bump into.
import * as T from 'three';
import { rng, Geo, clamp, lerp, noise } from '../util.js';
import { village } from './nightvillage.js';
// from the south up through the big field in the east, then west behind our trench. The map ends at 1200
export const ROAD = [[528, 1150], [590, 1157], [660, 1150], [730, 1136], [786, 1100], [818, 1046], [828, 980], [820, 910], [828, 840], [822, 760], [829, 680], [822, 600], [828, 520], [806, 452], [752, 416], [682, 418], [616, 440], [566, 494], [531, 523], [512, 525], [493, 527], [438, 560], [370, 598], [300, 606], [220, 594], [150, 578], [104, 548], [78, 516]];
export const FOREST = [16, 548]; // metres along the road
// The bank west of the road, with the three openings through it. a: along it, which is north and south, d: how far behind it, seen from the
// road. at: the middle of each opening. Behind one of them stands the relay
export const BANK = { x: 757, at: [594, 704, 814], from: 486, to: 906, h: 5.4, w: 3.8, hole: 3.5, deep: 8 };
export const out = (a, d) => [BANK.x - d, a]; // to the world
export const inn = (x, z) => [z, BANK.x - x];
const Q = -Math.PI / 2;
// Night with a moon behind thin cloud: dark, but the ground, the trunks and the edges can always be told apart
// Near black above, a little lighter along the horizon, and the fog is darker than the sky just above it: then trees far away are only darker
// than what is behind them. What can be seen is seen by the moon, by what burns, and by the drone's own camera close up (light() below)
export const SKYN = { top: [0.0014, 0.0022, 0.0065], hor: [0.0115, 0.0135, 0.022], air: [0.0055, 0.0065, 0.0105], sun: [0.76, 0.64, 1], sky: [0.7, 0.6, 1], i: 0.6, h: 0.12, fog: 0.0024, cov: 0, cum: 0, wisp: 0.3, cl: [0.2, 0.14], az: 2.3, el: 0.5, wind: 1.4, turb: 0.2, exp: 0.88, sat: 0.5 },
  NIGHT = { sun: SKYN.sun, i: SKYN.i, sky: SKYN.sky, h: SKYN.h, fog: SKYN.air, d: SKYN.fog, mist: 0, exp: SKYN.exp, murk: 1e9, wind: 1.4, turb: 0.2 };

const emb = new T.MeshBasicMaterial({ vertexColors: true, fog: true });
// The ground is painted once, when the mission begins, and put back when it is left: ash and burned earth where the forest was, and two
// wheel tracks. It is the same picture the ground is always drawn from, so nothing lies on top of anything
export function paint(S) {
  const W = S.G.world;
  if (!W.gtex || !W.lush) return () => {}; // no pictures in the tests that run without a screen
  const c = W.gtex.image.data,
    L = W.lush,
    N = Math.sqrt(L.length / 4),
    was = new Map(),
    X = (v) => Math.floor((v / 2400 + 0.5) * N);
  const put = (x, z, l, u) => {
    const i = X(x),
      j = X(z);
    if (i < 0 || j < 0 || i >= N || j >= N) return;
    const k = (j * N + i) * 4,
      a = Math.abs(l),
      ash = u > FOREST[0] - 40 && u < FOREST[1] + 25 ? clamp((62 - a + 14 * noise(x * 0.06, z * 0.06)) / 22, 0, 1) : 0;
    if (!ash && a > 5) return;
    if (!was.has(k)) was.set(k, [c[k], c[k + 1], c[k + 2], c[k + 3], L[k]]);
    const o = was.get(k),
      n = noise(x * 0.35, z * 0.35),
      e = [54 + 26 * n, 47 + 24 * n, 43 + 23 * n], // ash
      r = a > 0.4 && a < 2 ? [150, 132, 108] : [98, 84, 66], // where the wheels go, and beside it
      w = clamp((3.4 - a) / 1.2, 0, 1);
    for (let q = 0; q < 3; q++) c[k + q] = lerp(lerp(o[q], e[q], ash * 0.94), r[q], w);
    c[k + 3] = lerp(o[3], 90, Math.max(w, ash * 0.6));
    L[k] = o[4] * (1 - Math.max(w, ash)) * (a < 5 ? 0.3 : 1);
  };
  // from the outside in, so that the road lies on top where it bends
  for (let l = 76; l > 5; l--) for (let u = 0; u < FOREST[1] + 26; u++) for (const q of [-1, 1]) put(...S.way.at(u, q * l), l, u);
  for (let l = 5; l >= 0; l -= 0.5) for (let u = 0; u < S.way.len - 1; u += 0.5) for (const q of [-1, 1]) put(...S.way.at(u, q * l), l, u);
  const V = W.veg,
    weeds = [];
  if (V && V.wdata) {
    for (let i = 0; i < V.wdata.length; i += 8) {
      const x = V.wdata[i],
        z = V.wdata[i + 2];
      if (was.has((X(z) * N + X(x)) * 4)) weeds.push(i + 5, V.wdata[i + 5]), (V.wdata[i + 5] = 0);
      // the field where it ends: only a few of the pale tufts, and lower
      else if (Math.hypot(x - 268, z - 668) < 95) weeds.push(i + 5, V.wdata[i + 5]), (V.wdata[i + 5] *= noise(x * 3.1, z * 3.1) < 0.6 ? 0 : 0.6);
    }
    V.sq = null;
  }
  const up = () => (W.gtex.needsUpdate = W.ltex.needsUpdate = true);
  up();
  return () => {
    for (const [k, o] of was) (c[k] = o[0]), (c[k + 1] = o[1]), (c[k + 2] = o[2]), (c[k + 3] = o[3]), (L[k] = o[4]);
    for (let i = 0; i < weeds.length; i += 2) V.wdata[weeds[i]] = weeds[i + 1];
    if (V) V.sq = null;
    up();
  };
}
// how far it is to the middle of the road
const clear = (S, x, z) => {
  let d = 1e9;
  for (let u = 0; u < FOREST[1] + 40; u += 2) {
    const [a, b] = S.way.at(u);
    d = Math.min(d, Math.hypot(a - x, b - z));
  }
  return d;
};
// charred trunks. Two rows close to the road, so that whoever flies beside the truck has to look where he goes, and more behind them.
// Here and there one has fallen across, and rests on the others above the road
function forest(S) {
  const R = rng(9107),
    r = (a, b) => a + R() * (b - a),
    s = S.stage,
    fires = [];
  for (let a = FOREST[0]; a < FOREST[1]; a += 76) {
    const g = new Geo(),
      e = new Geo().at(0, 0, 0),
      end = Math.min(a + 76, FOREST[1]);
    const trunk = (u, l, k) => {
      const [x, z] = S.way.at(u, l);
      if (z > 1194 || clear(S, x, z) < 3.4) return;
      const y = s.h(x, z) - 0.3,
        h = r(5, 12) * k,
        w = r(0.2, 0.36) * k,
        t = r(0, 3);
      g.at(x, y, z, t, r(-0.05, 0.05), r(-0.05, 0.05)).cyl(0, h / 2, 0, w, h, R() < 0.5 ? '#1d1a18' : '#262220', 7, 'y', w * 0.45);
      for (let i = 0; i < 2 + R() * 3; i++) {
        const b = h * r(0.4, 0.95),
          c = r(0, 6.28),
          n = r(0.6, 1.7) * k;
        g.at(x, y + b, z, c, -0.9).box(0, 0, n / 2, 0.07, 0.07, n, '#1a1715', 0.5, 0.5);
      }
      s.solid(x, y, z, w * 1.7, h, w * 1.7, t);
      // it still glows on the inside
      if (R() < 0.3) for (let i = 0; i < 3; i++) e.at(x, y, z, t + r(0, 6)).box(0, r(0.5, 2.6), w * 0.96, 0.05, r(0.1, 0.45), 0.04, R() < 0.5 ? '#ff6a1c' : '#c83408');
    };
    for (let u = a; u < end; u += r(5, 7.5)) for (const q of [-1, 1]) trunk(u + r(0, 3), q * r(3.7, 5), 1);
    for (let i = 0; i < 52; i++) trunk(r(a, end), (R() < 0.5 ? -1 : 1) * r(7, 46), r(0.8, 1.25));
    // the one across
    const u = a + 44,
      [x, z, y] = S.way.at(u),
      b = s.h(x, z);
    g.at(x, b + 4.1, z, y + r(-0.25, 0.25), 0, 0.09).cyl(0, 0, 0, 0.27, 13, '#211d1b', 8, 'x', 0.2);
    s.solid(x, b + 3.75, z, 12, 0.7, 0.6, y);
    for (let i = 0; i < 5; i++) e.at(x, b + 4.1, z, y, 0, 0.09).box(r(-5, 5), -0.24, 0.05, r(0.2, 0.7), 0.05, 0.06, '#ff6a1c');
    s.mesh(g, null);
    s.mesh(e, null, { mat: emb, shadow: false });
    for (const q of [-1, 1]) {
      const [fx, fz] = S.way.at(a + r(8, 66), q * r(8, 15));
      fires.push([fx, s.h(fx, fz), fz, r(0.6, 1.1)]);
    }
  }
  return fires;
}
// the bank with a railway on it, long out of use, and three openings for carts
function bank(S) {
  const B = BANK,
    s = S.stage,
    g = new Geo(),
    cut = B.at.map((x) => [x - B.w / 2, x + B.w / 2]);
  const seg = (a, b) => {
    const m = (a + b) / 2,
      y = s.h(...out(m, 0)),
      L = b - a;
    const cs = [[4.6, -1], [4.0, 2.2], [1.9, B.h], [-1.9, B.h], [-4.0, 2.2], [-4.6, -1]],
      c = ['#4a4030', '#5a4f3a', '#6b6455', '#5a4f3a', '#4a4030'],
      ya = s.h(...out(a, 0)),
      yb = s.h(...out(b, 0));
    g.at(B.x, 0, 0, Q);
    for (let i = 0; i < 5; i++) g.quad([a, ya + cs[i][1], cs[i][0]], [b, yb + cs[i][1], cs[i][0]], [b, yb + cs[i + 1][1], cs[i + 1][0]], [a, ya + cs[i + 1][1], cs[i + 1][0]], c[i], 0.85 + 0.3 * Math.abs(Math.sin(a * 1.7 + i)));
    s.solid(B.x, y - 1, m, L, 3.4, 8.2, Q);
    s.solid(B.x, y + 2.4, m, L, B.h - 2.5, 5, Q);
  };
  let x = B.from;
  for (const [a, b] of [...cut, [B.to, B.to]]) {
    const n = Math.max(1, Math.round((a - x) / 12));
    for (let i = 0; i < n; i++) seg(x + ((a - x) * i) / n, x + ((a - x) * (i + 1)) / n);
    x = b;
  }
  S.holes = B.at.map((a) => {
    const y = s.h(...out(a, 0)) - 0.1,
      D = B.deep;
    // stone round the opening, a vault over it. The edge catches what light there is
    g.at(B.x, y, a, Q);
    for (const q of [-1, 1]) {
      g.box(q * (B.w / 2 + 0.35), B.hole / 2, 0, 0.7, B.hole, D + 0.9, '#77705f');
      s.solid(B.x, y, a + q * (B.w / 2 + 0.35), 0.7, B.hole, D + 0.9, Q);
      for (const f of [-1, 1]) g.box(q * (B.w / 2 + 0.4), B.hole / 2, f * (D / 2 + 0.5), 0.9, B.hole + 0.2, 0.25, '#a49b86');
    }
    g.box(0, B.hole + 0.9, 0, B.w + 1.6, 1.9, D + 0.7, '#6d6655');
    for (const f of [-1, 1]) g.box(0, B.hole + 0.3, f * (D / 2 + 0.5), B.w + 1.7, 0.6, 0.3, '#b0a690');
    s.solid(B.x, y + B.hole, a, B.w + 1.6, 1.9, D + 0.7, Q);
    return { a, x: B.x, y, z: a, w: B.w, h: B.hole };
  });
  // rails and sleepers on top
  for (let x = B.from; x < B.to; x += 1.4) g.at(B.x, s.h(B.x, x) + B.h + 0.05, x, Q).box(0, 0, 0, 0.25, 0.12, 2.3, '#2e2821');
  s.mesh(g, null);
}
// a pylon that has come down along the way in to the middle opening. There is room under it
function pylon(S) {
  const s = S.stage,
    g = new Geo(),
    [x, z] = out(BANK.at[1], -30),
    y = s.h(x, z),
    C = '#8a9096',
    Y = Q + 0.12, // it rests on its foot and its arms
    A = 0.06,
    P = Math.cos(Y),
    R = -Math.sin(Y);
  for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) g.at(x, y + 3.9, z, Y, 0, A).box(0, a * 0.8, b * 0.8, 42, 0.14, 0.14, C);
  for (let i = -20; i < 20; i += 2) {
    for (const q of [-1, 1]) g.at(x, y + 3.9, z, Y, 0, A).box(i, q * 0.8, 0, 0.09, 0.09, 1.7, C).box(i, 0, q * 0.8, 0.09, 1.7, 0.09, C);
    g.at(x + (i + 1) * P, y + 3.9 + (i + 1) * A, z + (i + 1) * R, Y, 0, A + 0.68).box(0, 0, 0.8, 2.5, 0.08, 0.08, C).box(0, 0, -0.8, 2.5, 0.08, 0.08, C);
  }
  for (const i of [-21, 21]) g.at(x + i * P, y + 1.6, z + i * R, Y).box(0, 0, 0, 0.5, 4, 3.4, '#6c7074'), s.solid(x + i * P, y - 0.4, z + i * R, 0.6, 4, 3.4, Y);
  for (const i of [-12, 3, 14]) g.at(x + i * P, y + 3.9 + i * A, z + i * R, Y).box(0, 0, 0, 0.3, 0.3, 9, C);
  s.mesh(g, null);
  s.solid(x, y + 3.0, z, 42, 1.8, 1.8, Y);
}
export function road(S) {
  const F = (S.fires = forest(S));
  village(S);
  bank(S);
  pylon(S);
  wet(S);
  for (const a of [530, 646, 762, 870]) {
    const [x, z] = out(a, -34 - 9 * Math.sin(a));
    F.push([x, S.stage.h(x, z), z, 0.8]);
  }
  // something burns low beside each opening, so that its edge can be seen from the road
  for (const h of S.holes) {
    const [x, z] = out(h.a + 3.6, -5.6);
    F.push([x, S.stage.h(x, z), z, 0.5]);
  }
  // fires: only those near him burn with flames, but all of them are seen
  S.stage.moves.push(() => {
    const p = S.G.q.dead ? [S.pick.x, 0, S.pick.z] : S.G.q.p;
    for (const [x, y, z, k] of F) {
      const d = Math.hypot(x - p[0], z - p[2]);
      if (d > 190) continue;
      const f = 0.8 + 0.2 * Math.sin(S.t * 9 + x) * Math.sin(S.t * 5.3 + z);
      if (k > 1.5) continue; // it has real flames, and smoke that takes the light
      S.sky.glow.add(x, y + 0.9 * k, z, 1.3 * k, [2.6 * f, 0.95 * f, 0.2 * f], 0.35);
      S.sky.glow.add(x, y + 1.4 * k, z, 6 * k, [0.32 * f, 0.12 * f, 0.03 * f], 0.3);
      if (d < 75 && Math.random() < 0.1) S.G.fx.emit(x + Math.random() - 0.5, y + 0.6, z + Math.random() - 0.5, 0, 1.5 + Math.random() * 2, 0, 0.5 * k, 0.9 * k, 0.6, [4.5, 1.9, 0.4], [1.4, 0.3, 0.05], 0.8, { add: 0.9, drag: 0.5, fade: 0.1 });
    }
    return false;
  });
}
// The two lamps the game has are used here when nothing goes off: one is what the camera of the drone sees close up, about twenty metres
// ahead, and one is the nearest fire, which lights the smoke over it and the ground round it. They cost nothing: they are in the shaders already
export function light(S) {
  const G = S.G,
    [a, b] = G.fx.lights,
    f = new T.Vector3();
  a.idle = (l) => {
    const c = G.cam;
    if (S.front) return S.front(l);
    if (G.q.dead || S.view || G.ops.launch.ride) return;
    c.getWorldDirection(f);
    l.position.copy(c.position).addScaledVector(f, -4);
    l.position.y += 1.2;
    l.color.setRGB(0.9, 0.76, 1);
    l.distance = 30;
    l.decay = 0.5;
    l.intensity = 0.7;
  };
  b.idle = (l) => {
    const c = G.cam.position;
    let n = null,
      m = 75;
    for (const q of S.fires || []) {
      const d = Math.hypot(q[0] - c.x, q[2] - c.z) / (q[3] > 1.5 ? 2 : 1);
      if (d < m) (m = d), (n = q);
    }
    if (!n) return;
    l.position.set(n[0], n[1] + 2.2, n[2]);
    l.color.setRGB(1, 0.42, 0.14);
    l.distance = 45 * Math.max(1, n[3]);
    l.intensity = 34 * Math.min(1.4, n[3]) * clamp((75 - m) / 25, 0, 1) * (0.82 + 0.18 * Math.sin(S.t * 13) * Math.sin(S.t * 7.7));
  };
  return () => (a.idle = b.idle = null);
}
// It has rained. The two wheel tracks answer the sky when they are seen from low down, and the moon where it stands right. A thin band that
// lies on the road and only adds light
function wet(S) {
  const W = S.G.world,
    w = S.way,
    N = Math.floor(w.len / 1.5),
    M = [-2.3, -1.6, -1.1, -0.4, 0.4, 1.1, 1.6, 2.3],
    P = [],
    U = [],
    I = [];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M.length; j++) {
      const [x, z] = w.at(Math.min(w.len - 1, i * 1.5), M[j]),
        o = i * M.length + j;
      P.push(x, S.stage.h(x, z) + 0.05, z);
      U.push(M[j]);
      if (i < N - 1 && j < M.length - 1) I.push(o, o + 1, o + M.length, o + 1, o + M.length + 1, o + M.length);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('l', new T.Float32BufferAttribute(U, 1));
  g.setIndex(I);
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: { sd: { value: W.sunDir.clone() }, D: { value: NIGHT.d } },
      vertexShader: 'attribute float l; varying float a; varying vec3 w; void main(){ a=l; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `varying float a; varying vec3 w; uniform vec3 sd; uniform float D;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.2)))*43758.5); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
void main(){ vec3 V=cameraPosition-w; float d=length(V); V/=d; float t=1.-smoothstep(.35,.95,abs(abs(a)-1.2)), p=smoothstep(.34,.62,n(w.xz*.8)*.55+n(w.xz*3.1)*.3+n(w.xz*9.)*.15);
 vec3 N=normalize(vec3((n(w.xz*7.)-.5)*.16,1.,(n(w.zx*7.+9.)-.5)*.16)); float f=.05+.95*pow(max(0.,1.-max(dot(V,N),0.)),4.), s=max(dot(reflect(-V,N),sd),0.);
 gl_FragColor=vec4((vec3(.085,.095,.14)*f+vec3(.75,.8,1.)*(pow(s,40.)*.09+pow(s,300.)*.5))*t*(.25+.75*p)*exp(-d*d*D*D),1.); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 1;
  S.stage.g.add(m);
}
