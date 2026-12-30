// What is closest to the camera in the whole game: a hand in a glove, and the glass of the goggles with a crack in it.
//   hand(s)     s 1 the right one, -1 the left. It holds the side of the goggles in bed.js. Metres, and his eyes look along -z
//   glass(G)    the front of the goggles: it mirrors the sky
// The hand is one skin over bones, like a real glove: the bones are thick lines, the skin is where their sum has a certain distance,
// and a mesh is laid on it (surface nets). It is made once.
import * as T from 'three';
import { clamp } from '../util.js';
const len = (a, b, c) => Math.sqrt(a * a + b * b + c * c),
  // two shapes that grow into each other over k metres
  join = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - (h * h * h * k) / 6;
  },
  // distance to a line that is ra thick in one end and rb in the other
  bone = (p, a, b, ra, rb) => {
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2],
      u = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / (x * x + y * y + z * z), 0, 1);
    return len(p[0] - a[0] - x * u, p[1] - a[1] - y * u, p[2] - a[2] - z * u) - (ra + (rb - ra) * u);
  };
// the right hand: knuckle, two joints and the tip of each finger, from the forefinger down
const FINGERS = [
    [[0.1165, 0.0215, 0.004], [0.1115, 0.027, -0.0345], [0.0905, 0.0285, -0.0535], [0.0665, 0.027, -0.0505], 0.0104, 0.0099, 0.0092, 0.0078],
    [[0.1185, 0.0015, 0.0045], [0.1145, 0.0055, -0.0375], [0.0915, 0.007, -0.0565], [0.0645, 0.006, -0.0515], 0.0108, 0.0102, 0.0095, 0.008],
    [[0.1185, -0.0185, 0.0055], [0.1125, -0.0155, -0.0355], [0.091, -0.0145, -0.0545], [0.0665, -0.0145, -0.0505], 0.0105, 0.0099, 0.0092, 0.0078],
    [[0.1165, -0.0375, 0.0085], [0.1095, -0.0355, -0.0275], [0.0915, -0.0345, -0.0455], [0.071, -0.0335, -0.046], 0.0096, 0.0089, 0.0083, 0.0072],
  ],
  THUMB = [[0.121, -0.058, 0.036], [0.112, -0.024, 0.052], [0.0925, 0.0035, 0.0635], [0.0665, 0.0125, 0.0625]],
  WRIST = [0.129, -0.083, 0.036],
  CUFF = [0.1375, -0.114, 0.053],
  ELBOW = [0.225, -0.36, 0.2];
const JOINTS = [...FINGERS.flatMap((f) => [f[1], f[2]]), THUMB[2], THUMB[1]];
const n3 = (x, y, z) => {
  // soft noise in three directions, cheap: products of waves that do not fit each other
  return Math.sin(x * 1.0 + 1.7 * Math.sin(y * 0.83 + z * 0.4)) * Math.sin(y * 1.13 + 1.3 * Math.sin(z * 0.9)) * Math.sin(z * 0.97 + 1.1 * Math.sin(x * 0.71));
};
function skin(p) {
  let palm = 1;
  FINGERS.forEach((f, i) => {
    palm = join(palm, bone(p, WRIST, f[0], 0.0165, 0.0118 + (i === 1 ? 0.0006 : 0)), 0.016);
  });
  // the ball of the thumb, and the web between it and the forefinger
  palm = join(palm, bone(p, THUMB[0], THUMB[1], 0.0185, 0.0142), 0.014);
  palm = join(palm, bone(p, [0.117, -0.012, 0.03], [0.1165, 0.006, 0.02], 0.0085, 0.006), 0.018);
  let d = 1;
  for (const f of FINGERS) {
    let q = bone(p, f[0], f[1], f[4] * 1.06, f[5]);
    q = join(q, bone(p, f[1], f[2], f[5] * 1.02, f[6]), 0.005);
    q = join(q, bone(p, f[2], f[3], f[6], f[7]), 0.005);
    d = join(d, q, 0.0022); // the fingers touch, but they are four
  }
  let t = bone(p, THUMB[1], THUMB[2], 0.0138, 0.0117);
  t = join(t, bone(p, THUMB[2], THUMB[3], 0.0119, 0.0094), 0.007);
  d = join(join(d, palm, 0.009), t, 0.009);
  // creases over the joints, where the leather gives way when he bends his fingers
  let near = 1;
  for (const j of JOINTS) near = Math.min(near, len(p[0] - j[0], p[1] - j[1], p[2] - j[2]));
  const c = Math.exp(-((near / 0.0125) ** 2));
  d += c * 0.00075 * Math.sin((p[2] * 0.8 - p[0] * 0.75) * 1550 + 2 * n3(p[0] * 170, p[1] * 170, p[2] * 170));
  d += 0.0007 * n3(p[0] * 190, p[1] * 190, p[2] * 190);
  return d;
}
// the cuff with its strap, and the sleeve with folds down to the elbow
function sleeve(p) {
  const x = ELBOW[0] - CUFF[0],
    y = ELBOW[1] - CUFF[1],
    z = ELBOW[2] - CUFF[2],
    u = ((p[0] - CUFF[0]) * x + (p[1] - CUFF[1]) * y + (p[2] - CUFF[2]) * z) / (x * x + y * y + z * z);
  const g = bone(p, WRIST, CUFF, 0.0215, 0.0285);
  const s = bone(p, [CUFF[0] + x * 0.03, CUFF[1] + y * 0.03, CUFF[2] + z * 0.03], ELBOW, 0.0345, 0.052) + 0.0028 * Math.sin(u * 62 + 2.2 * n3(p[0] * 38, p[1] * 38, p[2] * 38)) * (0.6 + 0.4 * Math.sin(p[0] * 60 + p[2] * 45)) + 0.0012 * n3(p[0] * 95, p[1] * 95, p[2] * 95);
  return [g, s];
}
// a mesh on the place where f is 0, in a box. cell: how fine, in metres
function net(f, lo, hi, cell) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1),
    [nx, ny, nz] = n,
    D = new Float32Array(nx * ny * nz),
    id = new Int32Array(nx * ny * nz).fill(-1),
    at = (i, j, k) => (k * ny + j) * nx + i,
    P = [],
    I = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[at(i, j, k)] = f([lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell]);
  const step = [1, nx, nx * ny];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const o = at(i, j, k);
        let c = 0,
          x = 0,
          y = 0,
          z = 0;
        for (let e = 0; e < 12; e++) {
          const a = e >> 2,
            b = (a + 1) % 3,
            d = (a + 2) % 3,
            m = [0, 0, 0];
          m[b] = e & 1;
          m[d] = (e >> 1) & 1;
          const q = o + m[0] + m[1] * step[1] + m[2] * step[2],
            v0 = D[q],
            v1 = D[q + step[a]];
          if (v0 < 0 === v1 < 0) continue;
          m[a] += v0 / (v0 - v1);
          x += m[0];
          y += m[1];
          z += m[2];
          c++;
        }
        if (!c) continue;
        id[o] = P.length / 3;
        P.push(lo[0] + (i + x / c) * cell, lo[1] + (j + y / c) * cell, lo[2] + (k + z / c) * cell);
      }
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = at(i, j, k);
        for (let a = 0; a < 3; a++) {
          const s0 = D[o] < 0,
            s1 = D[o + step[a]] < 0;
          if (s0 === s1) continue;
          const b = step[(a + 1) % 3],
            d = step[(a + 2) % 3],
            q = [id[o], id[o - b], id[o - b - d], id[o - d]];
          if (q.some((v) => v < 0)) continue;
          s0 ? I.push(q[0], q[1], q[2], q[0], q[2], q[3]) : I.push(q[0], q[2], q[1], q[0], q[3], q[2]);
        }
      }
  // the way out is where f grows
  const N = new Float32Array(P.length),
    e = cell * 0.6;
  for (let i = 0; i < P.length; i += 3) {
    const p = [P[i], P[i + 1], P[i + 2]],
      g = [0, 1, 2].map((a) => {
        const u = p.slice(),
          w = p.slice();
        u[a] += e;
        w[a] -= e;
        return f(u) - f(w);
      }),
      l = len(...g) || 1;
    for (let a = 0; a < 3; a++) N[i + a] = g[a] / l;
  }
  return { P, N, I };
}
// what it is made of, by place: [r, g, b, how rough the grain is]
const C = (h) => new T.Color(h).toArray(),
  LEATHER = C('#6d5f4a'),
  WORN = C('#9a8a6e'),
  BACK = C('#33362d'),
  DIRT = C('#2a241b'),
  STRAP = C('#1d1e1b'),
  CLOTH = C('#474b39');
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
let made = null;
function build() {
  const out = [];
  const put = (m, col, kind) => {
    const c = new Float32Array(m.P.length),
      k = new Float32Array(m.P.length / 3).fill(kind);
    for (let i = 0; i < m.P.length; i += 3) c.set(col([m.P[i], m.P[i + 1], m.P[i + 2]], [m.N[i], m.N[i + 1], m.N[i + 2]]), i);
    out.push({ ...m, c, k });
  };
  put(net(skin, [0.05, -0.108, -0.072], [0.152, 0.046, 0.08], 0.0021), (p, n) => {
    // cloth on the back of the hand, leather where he grips
    const back = clamp((n[0] - 0.25) * 4, 0, 1) * clamp((0.028 - p[2]) * 60, 0, 1) * clamp((p[2] + 0.03) * 90, 0, 1);
    let c = mix(LEATHER, BACK, back);
    let near = 1;
    for (const j of JOINTS) near = Math.min(near, len(p[0] - j[0], p[1] - j[1], p[2] - j[2]));
    for (const f of FINGERS) near = Math.min(near, len(p[0] - f[3][0], p[1] - f[3][1], p[2] - f[3][2]) + 0.002);
    const w = clamp(1.6 - near / 0.0105, 0, 1) * (0.45 + 0.4 * n3(p[0] * 300, p[1] * 300, p[2] * 300)); // pale where it rubs
    c = mix(c, WORN, clamp(w * (1 - back), 0, 0.7));
    // dark where the parts meet and dirt sits
    const deep = clamp((skin([p[0] + n[0] * 0.004, p[1] + n[1] * 0.004, p[2] + n[2] * 0.004]) - 0.0035) / 0.0006, -4, 0) * -0.3;
    // the two pieces are sewn together, and so is the thumb: a dark line with stitches in it
    const edge = Math.abs(back - 0.5) < 0.42 ? 1 - Math.abs(back - 0.5) / 0.42 : 0,
      root = Math.exp(-((len(p[0] - 0.116, p[1] + 0.034, p[2] - 0.047) - 0.021) ** 2) / 1.2e-6);
    c = mix(c, STRAP, clamp(Math.max(edge, root * 0.8) * (0.62 + 0.38 * Math.sign(Math.sin((p[0] + p[1] * 1.4 + p[2]) * 1500))), 0, 0.85));
    c = mix(c, DIRT, clamp(deep + 0.22 + 0.3 * n3(p[0] * 75, p[1] * 75, p[2] * 75), 0, 0.85));
    return c;
  }, 0);
  put(net((p) => sleeve(p)[0], [0.095, -0.16, 0.0], [0.18, -0.045, 0.1], 0.003), (p) => {
    // the strap goes round, and is pulled tight
    const u = (p[1] + 0.083) / -0.031;
    return u > 0.35 && u < 0.85 ? STRAP : mix(BACK, DIRT, 0.4);
  }, 1);
  put(net((p) => sleeve(p)[1], [0.085, -0.45, 0.0], [0.3, -0.06, 0.27], 0.0062), (p) => mix(CLOTH, DIRT, clamp(0.28 + 0.4 * n3(p[0] * 40, p[1] * 40, p[2] * 40), 0, 0.7)), 1);
  const N = out.reduce((s, m) => s + m.P.length, 0),
    P = new Float32Array(N),
    Q = new Float32Array(N),
    K = new Float32Array(N),
    J = new Float32Array(N / 3),
    I = [];
  let o = 0;
  for (const m of out) {
    P.set(m.P, o);
    Q.set(m.N, o);
    K.set(m.c, o);
    J.set(m.k, o / 3);
    for (const i of m.I) I.push(i + o / 3);
    o += m.P.length;
  }
  return { P, Q, K, J, I };
}
let MAT = null;
// leather has a grain and cloth has threads. Both are made in the shader, from the place on the hand
const material = () => {
  if (MAT) return MAT;
  MAT = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  MAT.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; varying float vK; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vK=kind;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vK; varying vec3 vO;
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z); }
float gr(vec3 p){ if(vK>.5) return .5*sin(p.x*3900.+p.z*2600.)*sin(p.y*3600.)+.8*n3(p*420.); float a=n3(p*1500.),b=n3(p*640.); return .3*a+.8*abs(b-.5)*2.+.7*n3(p*210.); }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{ float g=gr(vO); vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition); vec2 dh=clamp(vec2(dFdx(g),dFdy(g)),-.6,.6)*(vK>.5?.0003:.00016);
 vec3 r1=cross(dy,normal), r2=cross(normal,dx); float d=dot(dx,r1); normal=normalize(abs(d)*normal-sign(d)*(dh.x*r1+dh.y*r2)); diffuseColor.rgb*=.8+.28*g; }`,
      );
  };
  return MAT;
};
export function hand(s) {
  made = made || build();
  const g = new T.BufferGeometry(),
    P = made.P.slice(),
    Q = made.Q.slice(),
    I = made.I.slice();
  if (s < 0) {
    for (let i = 0; i < P.length; i += 3) (P[i] = -P[i]), (Q[i] = -Q[i]);
    for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
  }
  g.setAttribute('position', new T.BufferAttribute(P, 3));
  g.setAttribute('normal', new T.BufferAttribute(Q, 3));
  g.setAttribute('color', new T.BufferAttribute(made.K, 3));
  g.setAttribute('kind', new T.BufferAttribute(made.J, 1));
  g.setIndex(I);
  return new T.Mesh(g, material());
}

// ---- the glass ----
// It is dark inside, so what one sees is the sky, turned over, a scratch or two, and the crack. The crack comes from one corner, where it hit
let GLASS = null;
export function glass(G) {
  const c = document.createElement('canvas'),
    W = (c.width = 1024),
    H = (c.height = 512),
    g = c.getContext('2d');
  let sd = 77;
  const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  // smears and fine scratches in blue, the crack in red
  for (let i = 0; i < 70; i++) {
    const x = R() * W,
      y = R() * H,
      a = -0.5 + R() * 0.7,
      l = 20 + R() * 150;
    g.strokeStyle = `rgba(0,0,255,${0.08 + R() * 0.3})`;
    g.lineWidth = 0.6 + R();
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 + 5 * R(), x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.globalCompositeOperation = 'lighter';
  const X = W * 0.86,
    Y = H * 0.2,
    run = (x, y, a, l, w, d) => {
      let q = a;
      while (l > 0) {
        const s = 9 + R() * 26;
        q += (R() - 0.5) * 0.5;
        q += (a - q) * 0.4;
        const nx = x + Math.cos(q) * s,
          ny = y + Math.sin(q) * s;
        g.strokeStyle = `rgb(${120 + 130 * R()},0,0)`;
        g.lineWidth = Math.max(0.7, w);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();
        if (d && R() < 0.2) run(nx, ny, q + (R() < 0.5 ? -1 : 1) * (0.4 + R() * 0.5), l * 0.4, w * 0.6, d - 1);
        x = nx;
        y = ny;
        l -= s;
        w *= 0.965;
      }
    };
  for (const [a, l, w] of [[2.75, 620, 3.4], [2.25, 420, 2.8], [3.3, 330, 2.2], [1.6, 380, 2.8], [1.15, 170, 2], [0.4, 120, 2], [-0.6, 110, 1.8], [-1.5, 100, 1.8], [4.0, 130, 1.8]]) run(X, Y, a, l, w, 2);
  for (const r of [17, 41]) for (let i = 0; i < 9; i++) if (R() < 0.75) run(X + Math.cos(i * 0.7) * r, Y + Math.sin(i * 0.7) * r, i * 0.7 + 1.75, r * 0.55, 1.4, 0);
  g.fillStyle = 'rgba(210,0,0,.8)';
  g.beginPath();
  for (let i = 0; i < 9; i++) g.lineTo(X + Math.cos(i * 0.7) * (6 + 6 * R()), Y + Math.sin(i * 0.7) * (6 + 6 * R()));
  g.fill();
  const t = new T.CanvasTexture(c);
  t.anisotropy = 8;
  t.colorSpace = T.NoColorSpace;
  GLASS = new T.ShaderMaterial({
    uniforms: { t: { value: t }, sun: { value: G.world.sunDir }, sc: { value: G.world.sun.color }, sk: { value: G.world.hemi.color }, fg: { value: G.scene.fog.color } },
    vertexShader: 'varying vec2 u; varying vec3 n,v; void main(){ u=uv; vec4 w=modelMatrix*vec4(position,1.); n=mat3(modelMatrix)*normal; v=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D t; uniform vec3 sun,sc,sk,fg; varying vec2 u; varying vec3 n,v;
float vh(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*437.58); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(vh(i),vh(i+vec2(1,0)),f.x),mix(vh(i+vec2(0,1)),vh(i+vec2(1,1)),f.x),f.y); }
vec3 sky(vec3 d){ float y=d.y; vec3 c=mix(fg*1.5+sc*.12,sk*.34,smoothstep(0.,.55,y)); c=mix(vec3(.05,.036,.02),c,smoothstep(-.03,.02,y)); vec2 q=d.xz/(d.y+.18)*7.; float w=0.,a=.5; for(int i=0;i<4;i++){ w+=a*vn(q); q=q*2.1+3.7; a*=.5; } c=mix(c,(sc*.42+sk*.2)*(.6+.5*w),smoothstep(.4,.62,w)*smoothstep(.02,.2,y));
 float s=max(0.,dot(d,normalize(sun))); return c+sc*(pow(s,14.)*.45+pow(s,900.)*18.); }
void main(){ vec3 N=normalize(n), V=normalize(v); if(dot(N,V)>0.) N=-N; vec4 k=texture2D(t,u);
 // each splinter stands a little differently
 vec2 q=(u-vec2(.86,.8))*vec2(2.,1.); float a=floor((atan(q.y,q.x)+3.2)*2.1), r=length(q); vec3 N2=normalize(N+(1.-smoothstep(.2,.75,r))*.07*vec3(sin(a*9.1),sin(a*5.3+1.),sin(a*7.7)));
 float f=.045+.955*pow(max(0.,1.-max(0.,-dot(N2,V))),5.); vec3 rf=reflect(V,N2);
 // his own head and shoulders are in it, dark against the sky
 vec2 m=vec2(.52-u.x+.08*rf.x,.6-u.y)*vec2(2.21,1.); float me=min(length(m*vec2(1.25,1.)-vec2(0.,.1))-.24,max(length((m-vec2(0.,-.42))*vec2(.62,1.))-.4,m.y-.02)); float dark=1.-.72*smoothstep(.05,-.05,me+(1.-smoothstep(.2,.75,r))*.03*sin(a*9.1));
 vec3 c=vec3(.004,.005,.008)+sky(rf)*f*1.6*dark;
 c+=sky(reflect(V,N))*(k.b*.05+.006); c+=k.r*(sky(reflect(V,normalize(N+vec3(.5*sin(u.x*90.),.6,.2))))*.55+.05); gl_FragColor=vec4(c,1.); }`,
  });
  // slightly curved, like a visor
  const e = new T.PlaneGeometry(0.146, 0.066, 24, 8),
    p = e.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      k = Math.max(Math.abs(x) - 0.058, 0) / 0.015,
      m = Math.max(Math.abs(y) - 0.018, 0) / 0.015;
    p.setZ(i, 0.0026 - 0.0026 * (x / 0.073) ** 2);
    if (k > 0 && m > 0 && Math.hypot(k, m) > 1) p.setXY(i, Math.sign(x) * (0.058 + (0.015 * k) / Math.hypot(k, m)), Math.sign(y) * (0.018 + (0.015 * m) / Math.hypot(k, m)));
  }
  e.computeVertexNormals();
  const o = new T.Mesh(e, GLASS);
  o.rotation.y = Math.PI; // it looks the way he does
  o.position.set(0, 0.002, -0.0405);
  return o;
}
