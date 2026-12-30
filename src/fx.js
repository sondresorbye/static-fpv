import * as T from 'three';
import { clamp, lerp, rng, noise, fbm, smooth } from './util.js';
const R = rng(31),
  rr = (a, b) => a + R() * (b - a);
const TAU = Math.PI * 2,
  WHITE = [42, 36, 25],
  GLOW = [7, 4.6, 2],
  GLOW2 = [2, 0.8, 0.2],
  FIRE = [6, 2.4, 0.66],
  SOOT = [0.018, 0.017, 0.016],
  EARTH = [0.026, 0.019, 0.013],
  EARTH2 = [0.036, 0.028, 0.02],
  DUST = [0.09, 0.071, 0.049],
  DUST2 = [0.14, 0.117, 0.085],
  SMOKE = [0.022, 0.02, 0.018],
  SMOKE2 = [0.088, 0.082, 0.074],
  SMOKE3 = [0.042, 0.04, 0.038],
  HAZE = [0.05, 0.047, 0.043],
  HAZE2 = [0.13, 0.124, 0.115],
  SPARK = [16, 9, 3],
  SPARK2 = [5, 1.2, 0.15],
  OIL = [0.014, 0.011, 0.009],
  OIL2 = [0.042, 0.041, 0.04],
  OILFAR = [0.11, 0.11, 0.112],
  LICK = [4.6, 1.9, 0.42],
  LICK2 = [2, 0.5, 0.07];
// The pictures of the particles, eight in one: two billows, a wisp, tongues of flame, a jet of earth, a streak, a flash and clods.
// Red and green: which way the surface faces, for light from the sun. Blue: how deep in a fold, or how hot. Alpha: how thick. The
// shader lets go of the thin parts first, so smoke tears apart instead of only getting weaker.
const BILLOW = 0,
  WISP = 2,
  FLAME = 3,
  JET = 4,
  STREAK = 5,
  FLASH = 6,
  CLODS = 7,
  CELL = 256;
function atlas() {
  const N = CELL,
    W = N * 4,
    D = new Uint8Array(W * N * 2 * 4),
    h = new Float32Array(N * N),
    b = new Float32Array(N * N),
    A = new Float32Array(N * N),
    B = new Float32Array(N * N);
  const blur = (src, dst, r) => {
    const t = new Float32Array(N * N);
    for (const [f, g, du, dv] of [[src, t, 1, N], [t, dst, N, 1]])
      for (let j = 0; j < N; j++) {
        let q = 0;
        for (let i = -r; i < N; i++) {
          if (i + r < N) q += f[j * dv + (i + r) * du];
          if (i - r - 1 >= 0) q -= f[j * dv + (i - r - 1) * du];
          if (i >= 0) g[j * dv + i * du] = q / (2 * r + 1);
        }
      }
  };
  const ball = (x, y, z, r) => {
    const k = N / 2,
      i0 = Math.max(0, Math.ceil((x - r + 1) * k)),
      i1 = Math.min(N - 1, (x + r + 1) * k),
      j0 = Math.max(0, Math.ceil((y - r + 1) * k)),
      j1 = Math.min(N - 1, (y + r + 1) * k);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d = r * r - (i / k - 1 - x) ** 2 - (j / k - 1 - y) ** 2;
        if (d <= 0) continue;
        const o = h[j * N + i],
          n = z + Math.sqrt(d),
          m = Math.max(0, 0.09 - Math.abs(o - n)); // where two meet there is a soft valley, not a crack
        h[j * N + i] = Math.max(o, n) + (o > 0 ? m * m * 2.4 : 0);
      }
  };
  // each picture says how thick (A) and how hot or open (B) it is, and may leave a height in h to be lit
  const each = (f) => {
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) f(j * N + i, ((i + 0.5) / N) * 2 - 1, ((j + 0.5) / N) * 2 - 1);
  };
  const put = (c, bump, dome = 0) => {
    const ox = (c & 3) * N,
      oy = (c >> 2) * N;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i,
          o = ((oy + j) * W + ox + i) * 4,
          nx = (h[j * N + Math.max(0, i - 1)] - h[j * N + Math.min(N - 1, i + 1)]) * bump + ((i / N) * 2 - 1) * dome,
          ny = (h[Math.max(0, j - 1) * N + i] - h[Math.min(N - 1, j + 1) * N + i]) * bump + ((j / N) * 2 - 1) * dome,
          l = 1 / Math.hypot(nx, ny, 1),
          rim = Math.min(1, Math.min(i, j, N - 1 - i, N - 1 - j) / 6); // nothing at the edge, or it shows in the picture beside it
        D[o] = 127.5 + 127 * nx * l;
        D[o + 1] = 127.5 + 127 * ny * l;
        D[o + 2] = 255 * clamp(B[k], 0, 1);
        D[o + 3] = 255 * clamp(A[k], 0, 1) * rim;
      }
  };
  for (let c = 0; c < 2; c++) {
    // balls on balls on balls, like a cauliflower
    h.fill(0);
    let L = [];
    for (let i = 0; i < 9; i++) {
      const r = rr(0.26, 0.46),
        a = R() * TAU,
        d = Math.sqrt(R()) * (0.86 - r);
      L.push([Math.cos(a) * d, Math.sin(a) * d, rr(-0.1, 0.12), r]);
    }
    for (const [n, lo, hi] of [[80, 0.11, 0.24], [240, 0.05, 0.12]]) {
      const M = [];
      for (let i = 0; i < n; i++) {
        const p = L[(R() * L.length) | 0],
          a = R() * TAU,
          z = rr(-0.15, 1),
          q = Math.sqrt(1 - z * z) * p[3],
          r = rr(lo, hi),
          X = p[0] + Math.cos(a) * q,
          Y = p[1] + Math.sin(a) * q;
        if (Math.hypot(X, Y) + r < 0.95) M.push([X, Y, p[2] + z * p[3] - r * 0.35, r]);
      }
      for (const p of L) ball(...p);
      L = M;
    }
    for (const p of L) ball(...p);
    // bend it a little, or the balls are seen to be round
    const g = h.slice();
    each((k, x, y) => {
      const i = clamp((x + 0.13 * (fbm(x * 6 + 9 + c * 30, y * 6 + 40, 5) - 0.47) + 1) * N / 2, 0, N - 1) | 0,
        j = clamp((y + 0.13 * (fbm(x * 6 + 70, y * 6 + 9 + c * 30, 5) - 0.47) + 1) * N / 2, 0, N - 1) | 0;
      h[k] = g[j * N + i] * (0.92 + 0.16 * fbm(x * 13 + 3, y * 13 + 60 + c * 9));
    });
    blur(h, h, 1);
    blur(h, h, 1);
    blur(h, b, 13);
    each((k, x, y) => {
      A[k] = Math.min(1, h[k] * 1.35) * smooth(0.93, 0.6, Math.hypot(x, y)) * (0.55 + 0.75 * fbm(x * 3.2 + 5 + c * 11, y * 3.2 + 50));
      B[k] = 0.62 + clamp((h[k] - b[k]) * 1.7, -0.17, 0.3) * smooth(0, 0.35, h[k]) + (Math.max(h[k], 0.3) - 0.45) * 0.25;
    });
    put(BILLOW + c, 9, 0.75); // and round as a whole
  }
  each((k, x, y) => {
    // clumps with grain in them. Bent only a little, or it looks like cloth
    const X = x + 0.22 * (fbm(x * 4 + 3, y * 4 + 8) - 0.47),
      Y = y + 0.22 * (fbm(x * 4 + 31, y * 4 + 18) - 0.47),
      n = 0.62 * fbm(X * 3.1 + 20, Y * 3.6 + 20, 5) + 0.38 * fbm(X * 11 + 50, Y * 12 + 7, 4),
      r = Math.hypot(x, y);
    h[k] = A[k] = smooth(0.27, 0.68, n) * smooth(0.97, 0.15, r);
    B[k] = 0.5 + 0.5 * n;
  });
  blur(h, h, 2);
  put(WISP, 3, 0.35);
  // from here on nothing is lit from one side
  const T5 = [[0.02, 0.34, 0.95], [-0.42, 0.24, 0.5], [0.45, 0.24, 0.42], [0.24, 0.24, 0.72], [-0.22, 0.24, 0.66]];
  each((k, x, y) => {
    const v = (y + 0.94) / 1.88,
      w = (fbm(x * 2.2 + 60, y * 1.9 + 4) - 0.47) * 1.5 * v + (fbm(x * 6 + 6, y * 4 + 44) - 0.47) * 0.6 * v;
    let a = 0;
    for (const [c, q, t] of T5) {
      const u = v / t,
        m = q * Math.pow(Math.max(0, 1 - u), 0.75) * (0.55 + 0.9 * Math.min(1, u * 3));
      if (m > 0) a = Math.max(a, (1 - Math.abs(x + w - c * Math.min(1, 0.35 + v * 1.6)) / m) * (1.15 - 0.5 * u));
    }
    a *= smooth(0, 0.4, v + 0.25 * (noise(x * 7 + 20, 4.4) - 0.5));
    h[k] = 0;
    A[k] = a;
    B[k] = 0.32 + 0.75 * smooth(0.1, 1, a) - 0.3 * v;
  });
  put(FLAME, 0);
  // a jet is drawn out four times or so, so everything in it is four times too short here
  each((k, x, y) => {
    const v = (y + 1) / 2,
      X = x + 0.34 * (noise(v * 3.1 + 5, 21.5) - 0.5) + 0.3 * (fbm(x * 3 + 8, y * 9 + 30) - 0.47),
      f = fbm(X * 3.4 + 40, y * 12 + 7, 5),
      half = lerp(0.78, 0.4, smooth(0, 0.45, v)) + 0.3 * smooth(0.45, 1, v),
      body = smooth(1, 0.15, Math.abs(X) / half),
      top = smooth(0.35, 0.95, v + 0.35 * (noise(x * 5 + 60, 7.7) - 0.5)),
      bits = noise(x * 21 + 90, y * 62 + 50) * 0.7 + noise(x * 45 + 9, y * 120 + 5) * 0.3;
    h[k] = f;
    A[k] = (body * smooth(0.12 + 0.5 * top, 0.5 + 0.45 * top, f) * (1 - 0.75 * top) + smooth(0.6, 0.74, bits) * body * smooth(0.25, 0.6, v) * smooth(1, 0.8, v)) * smooth(0, 0.14, v);
    B[k] = 0.42 + 0.5 * f;
  });
  put(JET, 2.5);
  each((k, x, y) => {
    h[k] = 0;
    A[k] = Math.max(0, 1 - Math.abs(x) / (0.62 - 0.3 * y * y)) * smooth(1, 0.5, Math.abs(y));
    B[k] = 1;
  });
  put(STREAK, 0);
  each((k, x, y) => {
    const r = Math.hypot(x, y),
      th = Math.atan2(y, x),
      ray = noise(Math.cos(th) * 5 + 20, Math.sin(th) * 5 + 20);
    A[k] = Math.pow(Math.max(0, 1 - r / (0.7 + 0.28 * ray)), 1.7);
    B[k] = 0.75 + 0.25 * smooth(0.7, 0.2, r);
  });
  put(FLASH, 0);
  // crumbs, a great many small ones and a few lumps with corners
  h.fill(0);
  for (let i = 0; i < 620; i++) {
    const a = R() * TAU,
      d = Math.pow(R(), 0.75) * 0.88,
      r = i < 9 ? rr(0.03, 0.06) : i < 50 ? rr(0.013, 0.026) : rr(0.005, 0.011),
      X = Math.cos(a) * d,
      Y = Math.sin(a) * d,
      E = [];
    for (let j = 0, t = R() * TAU; j < 5; j++, t += rr(0.8, 1.7)) E.push([Math.cos(t), Math.sin(t), r * rr(0.45, 1)]);
    for (let j = Math.floor((Y - r + 1) * N / 2); j <= (Y + r + 1) * N / 2; j++)
      for (let q = Math.floor((X - r + 1) * N / 2); q <= (X + r + 1) * N / 2; q++) {
        const x = ((q + 0.5) / N) * 2 - 1 - X,
          y = ((j + 0.5) / N) * 2 - 1 - Y;
        let m = r;
        for (const e of E) m = Math.min(m, e[2] - x * e[0] - y * e[1]);
        if (m > 0) h[j * N + q] = Math.max(h[j * N + q], 0.02 + m);
      }
  }
  each((k, x, y) => {
    A[k] = h[k] > 0 ? 1 : 0.5 * smooth(0.36, 0.7, fbm(x * 5 + 3, y * 5 + 90)) * smooth(0.95, 0.25, Math.hypot(x, y));
    B[k] = 0.62;
  });
  blur(h, h, 1);
  put(CLODS, 14);
  const t = new T.DataTexture(D, W, N * 2);
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
export class FX {
  constructor(scene, q, world) {
    this.world = world;
    const n = (this.n = q.particles);
    this.few = n < 1500 ? 0.6 : 1; // Low is a way out for a slow machine: fewer in a blast and from a burning wreck
    this.P = [];
    this.free = [];
    for (let i = n - 1; i >= 0; i--) {
      this.P.push({});
      this.free.push(i);
    }
    this.live = [];
    const g = new T.InstancedBufferGeometry(),
      e = Math.SQRT2 - 1; // eight corners: a sixth less to paint than a square
    g.setAttribute('position', new T.Float32BufferAttribute([1, -e, 0, 1, e, 0, e, 1, 0, -e, 1, 0, -1, e, 0, -1, -e, 0, -e, -1, 0, e, -1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]);
    // place and size, colour, then turn, glow, picture and wear, then the long way of those that are drawn out and if they feel the ground
    [this.a, this.b, this.c, this.e] = ['pa', 'pb', 'pc', 'pd'].map((k) => {
      const q = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      q.setUsage(T.DynamicDrawUsage);
      g.setAttribute(k, q);
      return q;
    });
    g.instanceCount = 0;
    this.g = g;
    this.u = {
      map: { value: atlas() },
      fogC: { value: scene.fog.color },
      fogD: { value: 0 },
      lit: { value: new T.Color(1, 1, 1) }, // light from the sky
      sunC: { value: new T.Color(1, 1, 1) },
      sunD: { value: new T.Vector3(0, 1, 0) },
      ht: { value: null }, // height of the ground
      thin: { value: 1 }, // how much smoke and dust hides, 1 is all of it. Less in the observer's picture (main.js)
    };
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: this.u,
      vertexShader: `attribute vec4 pa,pb,pc,pd; uniform sampler2D ht; uniform vec3 sunD; varying vec2 u; varying vec4 c; varying vec3 L; varying vec4 w; varying float gh;
void main(){
 vec2 q=position.xy; vec4 p=viewMatrix*vec4(pa.xyz,1.); float d=-p.z, s=pa.w, r=pc.x, n=pc.z;
 vec2 A=(viewMatrix*vec4(pd.xyz,0.)).xyz.xy; float l=length(A);
 vec2 Y=l>.0001?A/l:vec2(-sin(r),cos(r)), X=vec2(Y.y,-Y.x);
 p.xy+=X*q.x*s+Y*q.y*(s+l);
 vec3 S=(viewMatrix*vec4(sunD,0.)).xyz; L=vec3(dot(S.xy,X),dot(S.xy,Y),S.z);
 // the foot fades where it meets the ground, instead of being cut off by it
 vec3 o=pa.xyz+vec3(X*q.x*s+Y*q.y*(s+l),0.)*mat3(viewMatrix);
 gh=pd.w>0.?(o.y-texture2D(ht,o.xz/2400.+.5).r+.04)/clamp(s*.32,.06,1.1):9.;
 c=pb; c.rgb*=mix(1.+.3*(o.y-pa.y)/(s+l),1.,pc.y); c.a*=smoothstep(.2,1.5,d);
 w=vec4(d,pc.y,pc.w,n>5.5&&n<6.5?1.:n>3.5&&n<4.5?.7:.4+pc.w*.6); // the older, the softer
 u=(vec2(mod(n,4.),floor(n*.25))+q*.5+.5)*vec2(.25,.5);
 p.xyz*=1.-min(s*.2,.4)/max(d,1.6); // a ball of smoke is as near as its front
 gl_Position=c.a<.004?vec4(2.,2.,2.,1.):projectionMatrix*p; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 fogC,lit,sunC; uniform float fogD,thin; varying vec2 u; varying vec4 c; varying vec3 L; varying vec4 w; varying float gh;
void main(){
 vec4 t=texture2D(map,u); float ad=w.y, a=smoothstep(w.z,w.z+w.w,t.a)*min(c.a,1.)*clamp(gh,0.,1.)*mix(thin,1.,ad); if(a<.004) discard;
 vec2 n=t.xy*2.-1.; float nz=sqrt(max(0.,1.-dot(n,n))), h=t.b*t.b*(.6+.7*nz);
 vec3 k=c.rgb/(1.+6.*ad)*(.35+t.b)*(lit*(.7+.3*nz)+sunC*max(0.,dot(vec3(n,nz),L)*.88+.12));
 k/=1.+k*.7; // white smoke keeps its folds in the sun
 k=mix(k,c.rgb*vec3(h,h*sqrt(h),h*h),ad);
 k=mix(fogC,k,mix(exp(-fogD*w.x),1.,ad*.6)); gl_FragColor=vec4(k*a,a*(1.-ad)); }`,
    });
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = 5;
    scene.add(o);
    this.lights = [0, 1].map(() => {
      const l = new T.PointLight(0xffa050, 0, 90, 1.6);
      scene.add(l);
      l.t = 0;
      return l;
    });
    this.li = 0;
    // tracers
    this.tr = [];
    const tg = (this.tg = new T.BufferGeometry());
    this.tp = new T.BufferAttribute(new Float32Array(120 * 6), 3);
    this.tp.setUsage(T.DynamicDrawUsage);
    tg.setAttribute('position', this.tp);
    tg.setDrawRange(0, 0);
    const tl = new T.LineSegments(
      tg,
      new T.LineBasicMaterial({ color: new T.Color(6, 3.2, 1), blending: T.AdditiveBlending, transparent: true, fog: false, depthWrite: false }),
    );
    tl.frustumCulled = false;
    scene.add(tl);
    // flying bits
    this.debris = [];
    // a crooked lump. Stretched and pressed flat in different ways it is a clod, a plate, a rod or a splinter
    const lump = new T.IcosahedronGeometry(0.62, 1),
      lp = lump.attributes.position,
      seen = {};
    for (let i = 0; i < lp.count; i++) {
      const k = [lp.getX(i), lp.getY(i), lp.getZ(i)].map((v) => v.toFixed(2)).join();
      const f = (seen[k] ||= rr(0.72, 1.22));
      lp.setXYZ(i, lp.getX(i) * f, lp.getY(i) * f, lp.getZ(i) * f);
    }
    lump.computeVertexNormals();
    this.dm = new T.InstancedMesh(lump, new T.MeshLambertMaterial({ color: 0xffffff }), 90);
    this.dm.setColorAt(0, new T.Color(0));
    this.dm.instanceColor.setUsage(T.DynamicDrawUsage);
    this.dm.count = 0;
    this.dm.frustumCulled = false;
    scene.add(this.dm);
    // scorch marks: a burnt middle, and earth thrown out in rays of different length
    const SN = 256,
      sd = new Uint8Array(SN * SN * 4);
    for (let j = 0; j < SN; j++)
      for (let i = 0; i < SN; i++) {
        const x = (i / SN) * 2 - 1,
          y = (j / SN) * 2 - 1,
          r = Math.hypot(x, y) + 0.5 * (fbm(x * 4 + 30, y * 4 + 30) - 0.47),
          c = x / (r + 0.001),
          z = y / (r + 0.001),
          ray = noise(c * 7 + 40, z * 7 + 40) * 0.6 + noise(c * 19 + 9, z * 19 + 70) * 0.4,
          n = fbm(x * 11 + 60, y * 11 + 3),
          far = smooth(0.22 + 0.85 * ray * ray + 0.1, 0.1 + 0.3 * ray, r) * smooth(1, 0.8, Math.hypot(x, y)),
          hole = smooth(0.3, 0.02, r),
          k = (j * SN + i) * 4,
          e = 0.6 + 0.9 * n;
        sd[k] = 255 * lerp(0.115 * e, 0.036 * e, hole);
        sd[k + 1] = 255 * lerp(0.084 * e, 0.028 * e, hole);
        sd[k + 2] = 255 * lerp(0.056 * e, 0.021 * e, hole);
        sd[k + 3] = 255 * clamp(Math.max(hole * 0.8, far * smooth(0.18, 0.55, n + 0.25 * far)), 0, 1);
      }
    const st = new T.DataTexture(sd, SN, SN);
    st.magFilter = T.LinearFilter;
    st.minFilter = T.LinearMipmapLinearFilter;
    st.generateMipmaps = true;
    st.needsUpdate = true;
    this.sm = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new T.MeshLambertMaterial({ map: st, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
      60,
    );
    this.sm.receiveShadow = true;
    this.sm.count = 0;
    this.sm.frustumCulled = false;
    this.si = 0;
    scene.add(this.sm);
    this.fires = [];
    this.listeners = [];
    this.M = new T.Matrix4();
    this.Q = new T.Quaternion();
    this.V = new T.Vector3();
    this.Z = new T.Vector3();
    this.E = new T.Euler();
    this.C = new T.Color();
    this.wave = { t: 9, k: 0 };
  }
  // o.shape: which picture. o.up: drawn out upwards, o.len: along the way it flies, o.jet: from where it was born. o.cool: the part of
  // its life when it has stopped glowing. o.tear: how much it falls apart. o.ease: how fast it swells at first. Those who only say how
  // large and how fast get a picture that suits
  emit(x, y, z, vx, vy, vz, s0, s1, life, c0, c1, a, o = {}) {
    if (!this.free.length) return;
    const i = this.free.pop(),
      p = this.P[i],
      add = o.add || 0;
    p.x = p.x0 = x;
    p.y = p.y0 = y;
    p.z = p.z0 = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.s0 = s0;
    p.s1 = s1;
    p.life = life;
    p.t = 0;
    const w = this.damp && !add && c0[0] > c0[2] * 1.15; // dust, where the ground is wet: see story/wetday.js
    p.c0 = w ? this.damp(c0) : c0;
    p.c1 = w ? this.damp(c1) : c1;
    p.a = w ? a * (this.thin || 0.26) : a;
    if (w) (p.vy *= 0.35), (p.s1 *= 0.75), (p.s0 *= 1.5); // it hangs low
    p.rot = R() * TAU;
    p.vr = rr(-0.5, 0.5) / (1 + s1 * 0.3);
    p.add = add;
    p.g = o.g || 0;
    p.drag = o.drag ?? 0.6;
    p.wind = o.wind ?? 0.6;
    p.fade = o.fade ?? 0.15;
    p.d = 0;
    p.cool = o.cool || 0;
    p.tear = o.tear ?? 0.42;
    p.ease = o.ease || 2;
    p.up = o.up || 0;
    p.jet = o.jet || 0;
    p.len = o.len || 0;
    p.n = o.shape ?? (add > 0.95 ? (s0 < 0.1 ? STREAK : FLASH) : s1 < 1.2 && p.g > 2 ? WISP : R() < 0.5 ? BILLOW : BILLOW + 1);
    if (p.n === STREAK && !p.len) p.len = 0.014;
    if (p.n === FLASH) p.tear = 0;
    p.low = y > this.world.height(x, z) - 0.6 ? 1 : 0; // under the ground (a pipe, a cellar) the ground must not take it away
    this.live.push(i);
  }
  blast(x, y, z, k = 1, o = {}) {
    const K = k * this.few, // how many of each
      up = y - this.world.height(x, z) > 6, // high in the air there is no earth to throw
      hot = o.metal,
      ring = (v) => ((i) => [Math.cos(i) * v, Math.sin(i) * v])(R() * TAU);
    // two pictures of white light, then what glows round it
    this.emit(x, y + 0.6, z, 0, 0, 0, 2.2 * k, 3.4 * k, 0.05, WHITE, WHITE, 1, { add: 1, fade: 0, shape: FLASH });
    this.emit(x, y + 0.8, z, 0, 0, 0, 4.5 * k, 7 * k, 0.12, GLOW, GLOW2, 0.9, { add: 1, fade: 0, shape: FLASH });
    // the fireball. The same balls go on as black smoke
    for (let i = 0; i < (hot ? 15 : 8) * K; i++) {
      const e = R() * 1.45,
        v = rr(3, 13) * k,
        [a, b] = ring(Math.cos(e) * v),
        s = hot ? rr(1.9, 3.3) : rr(1.2, 2.1),
        life = up ? rr(0.9, 1.6) : hot ? rr(1.1, 2.4) : rr(0.7, 1.5);
      this.emit(x, y + 0.5, z, a, Math.sin(e) * v, b, 0.5 * k, s * k, life, FIRE, up ? HAZE : SOOT, up ? 0.8 : 0.95, {
        add: 0.92,
        drag: 4.2,
        fade: 0,
        cool: up ? rr(0.34, 0.5) / life : hot ? rr(0.1, 0.27) : rr(0.08, 0.17), // in the air there is no earth to choke the fire
        ease: 5,
        g: hot ? -1.6 : -0.6,
      });
    }
    if (!up) {
      // earth in tall narrow jets, and thinner and faster ones between them
      for (let i = 0; i < 16 * K; i++) {
        const thin = i % 2,
          [a, b] = ring(thin ? rr(1, 9) : rr(0.4, 4.6)),
          v = thin ? rr(8, 16) : rr(6, 12);
        this.emit(x + a * 0.12 + rr(-0.5, 0.5) * k, y - 0.1, z + b * 0.12 + rr(-0.5, 0.5) * k, a * k, v * k, b * k, 0.4 * k, (thin ? rr(0.45, 1) : rr(1.1, 2.6)) * k, rr(0.8, 1.5), EARTH, EARTH2, 0.96, {
          shape: JET,
          jet: 1,
          g: 8.5,
          drag: 0.9,
          wind: 0.1,
          fade: 0,
          tear: 1.05,
          ease: 4,
        });
      }
      for (let i = 0; i < 9 * K; i++) {
        const [a, b] = ring(rr(1.5, 8));
        this.emit(x, y + 0.3, z, a * k, rr(7, 17) * k, b * k, 0.3, rr(1.3, 2.7) * k, rr(1.1, 1.9), EARTH, EARTH2, 1, { shape: CLODS, len: 0.045, g: 10.5, drag: 0.5, wind: 0.05, fade: 0, tear: 0.5 });
      }
      // the pressure runs out over the ground and takes the dust with it
      for (let i = 0; i < 13 * K; i++) {
        const [a, b] = ring(rr(24, 32) * k);
        this.emit(x + a * 0.03, y + 0.25, z + b * 0.03, a, rr(0, 0.8), b, 0.4 * k, rr(1.5, 2.4) * k, rr(0.7, 1.6), DUST, DUST2, 0.6, { shape: WISP, drag: 5.2, wind: 0.5, fade: 0.02, ease: 3, tear: 0.4 });
      }
      for (let i = 0; i < 6 * K; i++) {
        const [a, b] = ring(rr(3, 11) * k);
        this.emit(x, y + 0.5, z, a, rr(0.3, 1.4), b, 1 * k, rr(3, 5) * k, hot ? rr(1.6, 3.4) : rr(3.2, 6), DUST, DUST2, hot ? 0.36 : 0.5, { shape: WISP, drag: 2.4, wind: 0.8, fade: 0.08, ease: 3, tear: 0.35 });
      }
    }
    for (let i = 0; i < 19 * K; i++) {
      const [a, b] = ring(rr(0.6, up ? 7 : 5.5) * k);
      this.emit(x, y + 0.6, z, a, (up ? rr(-5, 6) : rr(1.5, 9.5)) * k, b, 0.7 * k, rr(3.2, 6.4) * k, hot ? rr(2.3, 5.2) : rr(2.6, 6), up ? HAZE : SMOKE, up ? HAZE2 : hot ? SMOKE3 : SMOKE2, up ? rr(0.4, 0.68) : rr(0.75, 0.97), { drag: 1.7, wind: 0.8, g: -0.5, ease: 2.2, fade: up ? 0.12 : 0.06 });
    }
    // splinters: they glow, and are gone at once
    for (let i = 0; i < 15 * K; i++) {
      const [a, b] = ring(rr(12, 46));
      this.emit(x, y + 0.4, z, a, up ? rr(-20, 26) : rr(2, 34), b, 0.045, 0.02, rr(0.12, hot ? 0.8 : 0.45), SPARK, SPARK2, 1, { add: 1, g: 12, drag: 1.6, wind: 0, fade: 0, shape: STREAK, len: 0.022 });
    }
    for (let i = 0; i < 9 * K; i++) {
      const a = R() * TAU,
        v = rr(4, 16),
        soil = !up && R() < (hot ? 0.3 : 0.8),
        s = rr(0.08, 0.34) * (soil ? 0.65 : hot ? 1.5 : 1),
        flat = R();
      if (this.debris.length >= 90) this.debris.shift();
      this.debris.push({
        x,
        y: y + 0.5,
        z,
        vx: Math.cos(a) * v,
        vy: rr(6, 17),
        vz: Math.sin(a) * v,
        s,
        sy: s * (soil ? rr(0.6, 1) : flat < 0.6 ? rr(0.08, 0.2) : rr(0.2, 0.4)),
        sz: s * (soil ? rr(0.7, 1.1) : flat < 0.6 ? rr(0.6, 1.3) : rr(0.15, 0.3)),
        c: soil ? 0.028 + R() * 0.03 : 0.008 + R() * 0.014,
        soil,
        r: R() * 6,
        w: rr(-12, 12),
        t: 0,
      });
    }
    const l = this.lights[this.li++ % 2];
    l.position.set(x, y + 1.8, z);
    l.t = 1;
    l.k = k * (hot ? 1.5 : 1) * (o.light ?? 1); // light: less of it in a small room
    if (!up) {
      this.scorch(x, z, 5 * k);
      // only one wave at a time: the one that is nearest to the camera
      const w = this.wave,
        e = this.eye || w,
        d = Math.hypot(x - (e.x || 0), z - (e.z || 0));
      if (w.t > 0.5 || d < w.d) ((w.t = 0), (w.d = d), (w.k = k), (w.x = x), (w.z = z));
    }
    for (const f of this.listeners) f(x, y, z, k, o);
  }
  scorch(x, z, s) {
    const i = this.si++ % 60,
      n = this.world.slope(x, z, this.V).clone();
    this.Q.setFromUnitVectors(new T.Vector3(0, 1, 0), n).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), R() * TAU));
    this.M.compose(new T.Vector3(x, this.world.height(x, z) + 0.07, z), this.Q, this.Z.set(s * 2.1, 1, s * 2.1));
    this.sm.setMatrixAt(i, this.M);
    this.sm.count = Math.max(this.sm.count, i + 1);
    this.sm.instanceMatrix.needsUpdate = true;
  }
  // How much smoke and dust lies between two points: 0 nothing, 1 cannot be seen through.
  thick(ax, ay, az, bx, by, bz) {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      l = dx * dx + dy * dy + dz * dz || 1,
      A = this.a.array,
      B = this.b.array,
      C = this.c.array;
    let clear = 1;
    for (let i = 0, n = this.g.instanceCount * 4; i < n; i += 4) {
      const r = A[i + 3];
      if (r < 0.4 || C[i + 1] > 0.5) continue; // crumbs, and what glows
      const x = A[i] - ax,
        y = A[i + 1] - ay,
        z = A[i + 2] - az,
        t = clamp((x * dx + y * dy + z * dz) / l, 0, 1),
        d = Math.hypot(x - dx * t, y - dy * t, z - dz * t);
      if (d < r) clear *= 1 - clamp(B[i + 3] * (1 - d / r), 0, 1);
    }
    return 1 - clear;
  }
  tracer(x, y, z, tx, ty, tz) {
    if (this.tr.length > 110) return;
    const d = Math.hypot(tx - x, ty - y, tz - z) || 1;
    this.tr.push({ x, y, z, d: [(tx - x) / d, (ty - y) / d, (tz - z) / d], s: 0, m: d + 160 });
  }
  clear() {
    for (const i of this.live) this.free.push(i);
    this.live.length = 0;
    this.fires.length = 0;
    this.debris.length = 0;
    this.tr.length = 0;
    this.sm.count = 0;
    this.si = 0;
    this.wave.t = 9;
  }
  update(dt, cam) {
    const w = this.world,
      W = w.wind;
    this.eye = cam;
    this.u.fogD.value = w.scene.fog.density;
    this.u.lit.value.copy(w.hemi.color).multiplyScalar(w.hemi.intensity * 0.42);
    this.u.sunC.value.copy(w.sun.color).multiplyScalar(w.sun.intensity * 0.56);
    this.u.sunD.value.copy(w.sunDir);
    this.u.ht.value = w.htex;
    for (const f of this.fires) {
      f.t += dt;
      f.acc = (f.acc || 0) + dt * f.rate * (f.far ? 1 : this.few);
      if (f.t > f.life) f.dead = true;
      while (f.acc > 1) {
        f.acc--;
        const s = f.s,
          big = f.far;
        if (!big && R() < 0.75) {
          const e = R();
          if (e < 0.12) this.emit(f.x + rr(-0.6, 0.6) * s, f.y + s * 0.5, f.z + rr(-0.6, 0.6) * s, rr(-1, 1), rr(3, 7), rr(-1, 1), 0.022, 0.012, rr(0.6, 1.7), LICK, LICK2, 1, { add: 1, shape: STREAK, len: 0.012, drag: 0.8, wind: 1, g: -0.6, fade: 0 });
          else {
            const w = rr(0.6, 1.15) * s;
            this.emit(f.x + rr(-0.9, 0.9) * s, f.y + w * 0.9 + rr(-0.2, 0.2) * s, f.z + rr(-0.9, 0.9) * s, 0, rr(1, 2.4), 0, w, w * 0.8, rr(0.3, 0.7), LICK, LICK2, 1, { add: 0.93, drag: 0.5, fade: 0.12, shape: FLAME, up: rr(0.15, 0.7), tear: 0.9, wind: 0.9 });
          }
        }
        this.emit(
          f.x + rr(-0.6, 0.6) * s,
          f.y + s * (big ? 0.8 : 1.1),
          f.z + rr(-0.6, 0.6) * s,
          rr(-0.4, 0.4),
          rr(2.4, 4.6) * (big ? 1.6 : 1),
          rr(-0.4, 0.4),
          0.7 * s,
          rr(3.4, 6.4) * s,
          big ? rr(16, 26) : rr(4, 8),
          OIL,
          big ? OILFAR : OIL2,
          big ? 0.75 : 0.95,
          { drag: 0.12, wind: 0.75, g: -0.12, fade: 0.05, tear: 0.55 },
        );
      }
    }
    for (let i = this.fires.length - 1; i >= 0; i--) if (this.fires[i].dead) this.fires.splice(i, 1);
    let k = 0;
    const L = this.live,
      P = this.P;
    for (let i = 0; i < L.length; i++) {
      const id = L[i],
        p = P[id];
      p.t += dt;
      if (p.t >= p.life) {
        this.free.push(id);
        continue;
      }
      const e = Math.exp(-p.drag * dt);
      p.vx = p.vx * e + W[0] * p.wind * (1 - e);
      p.vz = p.vz * e + W[2] * p.wind * (1 - e);
      p.vy = p.vy * e - p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.vr * dt;
      p.d = (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2;
      L[k++] = id;
    }
    L.length = k;
    L.sort((this.far ||= (a, b) => P[b].d - P[a].d));
    const A = this.a.array,
      B = this.b.array,
      C = this.c.array,
      D = this.e.array;
    for (let i = 0; i < k; i++) {
      const p = P[L[i]],
        j = i * 4,
        t = p.t / p.life,
        s = lerp(p.s0, p.s1, 1 - Math.pow(1 - t, p.ease)),
        q = Math.min(1, p.cool ? t / p.cool : t * 2.2),
        f = p.jet || p.up || p.len;
      A[j] = p.x;
      A[j + 1] = p.y;
      A[j + 2] = p.z;
      A[j + 3] = s;
      B[j] = lerp(p.c0[0], p.c1[0], q);
      B[j + 1] = lerp(p.c0[1], p.c1[1], q);
      B[j + 2] = lerp(p.c0[2], p.c1[2], q);
      B[j + 3] = p.a * (t < p.fade ? t / p.fade : 1) * Math.min(1, (1 - t) * 1.9);
      C[j] = p.rot;
      C[j + 1] = p.cool ? p.add * (1 - q * q) : p.add;
      C[j + 2] = p.n;
      C[j + 3] = p.tear * t * Math.sqrt(t);
      if (p.jet) {
        // its foot stays in the crater, so it is twice as long as it has flown
        D[j] = p.x - p.x0;
        D[j + 1] = p.y - p.y0;
        D[j + 2] = p.z - p.z0;
      } else if (p.up) {
        D[j] = p.vx * 0.2;
        D[j + 1] = p.up * s;
        D[j + 2] = p.vz * 0.2;
      } else {
        D[j] = p.vx * p.len;
        D[j + 1] = f ? p.vy * p.len : 0;
        D[j + 2] = p.vz * p.len;
      }
      D[j + 3] = p.low;
    }
    for (const q of (this.qs ||= [this.a, this.b, this.c, this.e])) {
      q.clearUpdateRanges();
      q.addUpdateRange(0, k * 4);
      q.needsUpdate = true;
    }
    this.g.instanceCount = k;
    for (const l of this.lights) {
      // a hard white flash, and a short red one after it
      const t = l.t > 0 ? (l.t += dt) - 1 : 9;
      if (t > 0.6) l.t = 0;
      l.intensity = t > 0.6 ? 0 : l.k * (2600 * Math.exp(-t * 34) + 420 * Math.exp(-t * 8) * (1 - t / 0.6));
      l.color.setRGB(1, 0.36 + 0.44 * Math.exp(-t * 20), 0.1 + 0.5 * Math.exp(-t * 20));
      (l.distance = 90), (l.decay = 1.6);
      if (!l.t && l.idle) l.idle(l); // a story may use it as long as nothing goes off
    }
    // the pressure in the grass, see WIND in veg.js
    const wv = this.wave,
      uw = w.veg.wave.value;
    wv.t += dt;
    uw.set(wv.x || 0, wv.z || 0, wv.t * 62, wv.t < 0.8 ? wv.k * 2.4 * (1 - wv.t / 0.8) ** 2 : 0);
    const tp = this.tp.array;
    let n = 0;
    if (this.tr.length) this.tr = this.tr.filter((t) => {
      t.s += 620 * dt;
      if (t.s > t.m) return false;
      const near = Math.hypot(t.x + t.d[0] * t.s - cam.x, t.y + t.d[1] * t.s - cam.y, t.z + t.d[2] * t.s - cam.z),
        a = Math.max(0, t.s - 7 * clamp(near / 18, 0.3, 1)); // shorter close by, like a camera sees it
      for (const s of [a, t.s]) {
        tp[n++] = t.x + t.d[0] * s;
        tp[n++] = t.y + t.d[1] * s;
        tp[n++] = t.z + t.d[2] * s;
      }
      return true;
    });
    this.tp.needsUpdate = true;
    this.tg.setDrawRange(0, n / 3);
    const O = this.debris;
    let m = 0;
    for (let i = 0; i < O.length; i++) {
      const d = O[i];
      d.t += dt;
      if (d.t > 9) continue;
      const g = w.height(d.x, d.z) + d.sy * 0.3;
      if (d.y > g) {
        d.vy -= 9.8 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        d.r += d.w * dt;
        if (d.y <= g) d.r = Math.round(d.r / Math.PI) * Math.PI; // it comes to rest on its flat side
      } else d.y = g;
      this.M.compose(this.V.set(d.x, d.y, d.z), this.Q.setFromEuler(this.E.set(d.r, d.r * 0.7, 0)), this.Z.set(d.s, d.sy, d.sz));
      this.dm.setMatrixAt(m, this.M);
      this.dm.setColorAt(m, d.soil ? this.C.setRGB(d.c * 1.5, d.c * 1.1, d.c * 0.75) : this.C.setRGB(d.c, d.c, d.c));
      O[m++] = d;
    }
    O.length = m;
    this.dm.count = m;
    this.dm.instanceMatrix.needsUpdate = this.dm.instanceColor.needsUpdate = m > 0;
  }
}
