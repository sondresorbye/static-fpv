// Behind the menus: the field after the opening film. Night and rain, wet mud, a wreck far away that smoulders, and Magpie's goggles.
//   const f = new Field(low)   nothing is made yet
//   f.draw(post, dt)           makes it the first time, and draws it
//   f.close()                  a mission begins: everything is given back, shapes, pictures and shaders
//   f.onflash = (sec, side, k)  a flash behind the horizon. How long the sound takes, -1 to 1, how strong
// The camera never moves. So everything that stands still is drawn ONCE, into two pictures (bake), and after that only the light, the
// rain, the smoke and the water move over them: one sheet over the whole window, and the drops. The pictures are drawn again when the
// window changes. Everything is grey, so light is one number and not three, and a picture has room for four of them:
//   uA   r the light when nothing happens, g what the embers give, b what a far flash gives (all as square roots), a is there anything here
//   uB   rg which way it throws light (for the flare, which moves), b how much of it, a is it water
// It has dice and a clock of its own, so that a mission is the same whether one has sat in the menu or not.
import * as T from 'three';
import { noise, fbm, rng, clamp, smooth, lerp, sharedNoise } from './util.js';
import { Kit, tank } from './armor.js';

// eye: the height of the camera. up: how high the horizon is, in halves of the picture over the middle. glow: where the light under the
// cloud is. gog: the goggles, x, z, turn, tip back, tip to the side, size. wreck, tower: x, z, turn. path: where the tank drove. pits: x, z,
// size, depth. posts: x, z, height, lean to the side, lean away. fence: which posts have wire between them. boots: x, z, turn
export const POSE = {
  eye: 0.37, up: 0.3, glow: 0.2, gog: [0.188, -1.1, -0.42, -0.34, 0.12, 0.786], wreck: [6.3, -33, 0.72], tower: [3.2, -30.5, -1.02],
  path: [[-1.62, -0.6], [-1.42, -2.4], [-0.95, -5], [0.3, -10], [2.6, -19], [5.6, -30]],
  pits: [[1.62, -4.1, 1.55, 0.26], [-3.4, -9, 1.7, 0.22], [4.6, -12, 2, 0.25], [2.4, -16, 2.6, 0.25], [0.5, -1.42, 0.24, 0.06], [0.1, -1.86, 0.34, 0.055], [0.95, -2.1, 0.3, 0.05], [0.02, -1.02, 0.11, 0.035]],
  posts: [[1.5, -3.5, 0.84, -0.09, 0.05], [2.02, -6.1, 1.12, 0.21, 0], [3.1, -9.6, 0.62, -0.1, 0], [4.36, -14.2, 1.35, 0.05, 0], [6.2, -20.5, 1.35, -0.1, 0], [8.8, -29, 1.5, 0.05, 0], [-0.95, -9.4, 0.74, 0.22, 0], [-1.75, -13.8, 0.9, -0.1, 0], [-6.5, -26, 2.2, 0.08, 0], [12.7, -50, 4.6, -0.05, 0], [25.6, -55, 5.6, 0.08, 0], [-3, -50, 5, 0.06, 0]],
  fence: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [6, 7]], coil: [[5.6, -9.4]], cross: [[-5, -22, 0.4]], boots: [[0.0, -1.36, 0.35], [0.33, -1.8, 0.2], [0.2, -2.28, 0.32], [0.52, -2.75, 0.25], [0.74, -1.5, 0.5]],
};
// what happens, and when. Seconds
export const TIMES = { flash: [8, 25], flare: [40, 70], burn: 17, red: [40, 60], thump: [2.2, 5.5] };
const V = (x, y, z) => new T.Vector3(x, y, z),
  DIAG = 0.55, // half the picture from corner to corner, radians
  ROOF = 0.6, // over this the tower had a cage. It is gone
  FAR = 0.22; // how far to the side of the glow the flashes are, and
// ---- the light ----
// q when nothing happens, f in a flash. The low light under the cloud comes from one side, and the flashes from a little further right
const LIGHT = `uniform sampler2D uN; uniform float uGw;
float sq(float x){ return x*x; }
float hs(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }
float side(vec3 d){ return d.x/max(.05,-d.z); }
float bandQ(vec3 d){ if(d.z>-.05) return .012; float e=max(0.,d.y); return .009+(.17*exp(-e*15.)+.05*exp(-e*4.5))*(.22+.78*exp(-sq((side(d)-uGw)*2.3))); }
float bandF(vec3 d,float at){ if(d.z>-.05) return .01; float e=max(0.,d.y), a=side(d)-at; return exp(-e*13.)*.8*exp(-sq(a*5.))+exp(-e*4.)*.17*exp(-sq(a*2.6)); }
`;
// for what is drawn once. put(): the light of one place, with the haze over it, into both pictures at once
const BAKE = `layout(location=0) out highp vec4 oA; layout(location=1) out highp vec4 oB; uniform vec3 uEm; varying vec3 vW,vN,vL;
const float FL=${'${FL}'};
float hazeQ(vec3 d){ return bandQ(vec3(d.x,.02,d.z)); }
float ember(vec3 p,vec3 n,float w){ vec3 b=uEm-p; float l=dot(b,b); return max(0.,dot(n,b)/sqrt(l)+w)/(1.+l*.35); }
void put(float q,float e,float f,vec3 v,float k,float w){ vec3 d=vW-cameraPosition; float l=length(d), g=1.-exp(-max(0.,l-2.)*.018); d/=l; float r=hs(gl_FragCoord.xy)-.5;
 q=mix(q,hazeQ(d)*.62,g); f=mix(f,bandF(vec3(d.x,.02,d.z),FL)*.24,g); e*=1.-g; k*=1.-g*.7;
 oA=vec4(sqrt(clamp(vec3(q,e,f),0.,1.))+r/255.,1.); oB=vec4(v.xy*.5+.5+r/255.,sqrt(clamp(k,0.,1.)),w); }
`;
const VERT = 'varying vec3 vW,vN,vL; void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }';
const SHEET = 'varying vec2 q; void main(){ q=position.xy; gl_Position=vec4(position.xy,0.,1.); }';

// Lumps with flat broken sides, of all sizes from a stone to a grain, that lie on and against each other. It repeats.
// r how high, gb how steep to each side
const GRIT = 512;
function grit() {
  const N = GRIT, H = new Float32Array(N * N), R = rng(77), d = new Uint8Array(N * N * 4);
  for (let i = 0; i < 2600; i++) {
    const r = 3.2 + 38 * R() ** 7, x = R() * N, y = R() * N, up = r * (0.45 + 0.5 * R()), tx = (R() - 0.5) * 0.7, ty = (R() - 0.5) * 0.7, D = [], n = 5 + ((R() * 3) | 0), far = 0.6 / (r * r), q = Math.ceil(r * 1.3);
    for (let k = 0, a = R() * 6; k < n; k++, a += (6.2832 / n) * (0.7 + 0.6 * R())) D.push([Math.cos(a) / (r * (0.6 + 0.5 * R())), Math.sin(a) / (r * (0.6 + 0.5 * R()))]);
    for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) {
      let m = (a * a + b * b) * far;
      for (let k = 0; k < n && m < 1; k++) m = Math.max(m, a * D[k][0] + b * D[k][1]);
      if (m >= 1) continue;
      const o = ((y + b) & (N - 1)) * N + ((x + a) & (N - 1)), h = Math.min(1, (1 - m) * 2.1) * up * (0.8 + (a * tx + b * ty) / r);
      if (h > H[o]) H[o] = h * 0.85 + H[o] * 0.15;
    }
  }
  for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
    const row = y * N, M = N - 1;
    d[o * 4] = Math.min(255, (H[o] / 34) * 255);
    d[o * 4 + 1] = clamp((H[row + ((x + 1) & M)] - H[row + ((x - 1) & M)]) * 16 + 128, 0, 255);
    d[o * 4 + 2] = clamp((H[((y + 1) & M) * N + x] - H[((y - 1) & M) * N + x]) * 16 + 128, 0, 255);
    d[o * 4 + 3] = 255;
  }
  const t = new T.DataTexture(d, N, N);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapNearestFilter; // the cheap way: it is read some thirty times for each point
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export class Field {
  constructor(low = false) {
    this.low = low;
    this.R = rng(911);
    this.t = 0;
    this.next = { flash: 5, flare: 21, red: 27 };
    this.onflash = null;
  }
  // ---- made once ----
  open() {
    const P = (this.P = POSE),
      v2 = (x = 0, y = 0) => new T.Vector2(x, y);
    this.still = new T.Scene(); // what is drawn once
    this.scene = new T.Scene(); // what is drawn each time
    this.cam = new T.PerspectiveCamera(30, 1.78, 0.05, 400);
    this.cam.position.set(0, P.eye, 0);
    this.dice = rng(5); // for the shapes
    this.u = {
      uN: { value: sharedNoise() }, uGw: { value: P.glow }, uEm: { value: V(0, 0, 0) }, uGo: { value: new T.Matrix4() }, uPo: { value: [] }, uBt: { value: [] }, uNm: { value: null }, uGr: { value: (this.grit = grit()) },
      uA: { value: null }, uB: { value: null }, uT: { value: 0 }, uFl: { value: v2(P.glow + FAR) }, uFa: { value: new T.Vector4(0, 9, -62, 0) }, uTr: { value: v2() }, uGlow: { value: 1 }, uRed: { value: new T.Vector3() }, uTan: { value: v2(1, 1) }, uTip: { value: v2(1, 0) },
    };
    this.wood();
    this.wreck();
    this.goggles();
    this.ground(); // last, so that nothing is worked out for the ground behind the rest
    this.sheet();
    this.rain();
  }
  close() {
    if (!this.scene) return;
    for (const s of [this.still, this.scene]) for (const o of s.children) o.geometry.dispose(), o.material.dispose();
    this.name.dispose();
    this.grit.dispose();
    this.drop();
    this.scene = this.still = this.u = this.name = this.grit = this.gog = this.cam = null;
  }
  drop() {
    for (const k of ['A', 'B']) this[k] && this[k].dispose(), (this[k] = null);
    this.w = 0;
  }
  // everything that stands still, into two pictures as large as the one it is shown in
  bake(r, w, h) {
    this.drop();
    this.w = w;
    this.h_ = h;
    const o = { type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter },
      rt = new T.WebGLRenderTarget(w, h, { ...o, samples: 4, count: 2 }), // smooth edges need a larger one while it is made
      m = new T.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, vertexShader: SHEET, fragmentShader: 'varying vec2 q; uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,q*.5+.5); }' }),
      s = new T.Mesh(new T.PlaneGeometry(2, 2), m),
      S = new T.Scene(),
      c = new T.Color(),
      a = r.getClearAlpha();
    r.getClearColor(c);
    s.frustumCulled = false;
    S.add(s);
    r.setRenderTarget(rt);
    r.setClearColor(0, 0);
    r.clear();
    r.compile(this.still, this.cam); // all of them at once, not one after the other
    r.render(this.still, this.cam);
    for (const [k, i] of [['A', 0], ['B', 1]]) {
      const to = (this[k] = new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: false }));
      m.uniforms.t.value = rt.textures[i];
      r.setRenderTarget(to);
      r.render(S, this.cam);
      this.u['u' + k].value = to.texture;
    }
    r.setClearColor(c, a);
    rt.dispose();
    m.dispose();
    s.geometry.dispose();
    this.grit.dispose();
    for (const o of this.still.children) o.geometry.dispose(); // the graphics card is done with the shapes. They are sent again if the window changes
  }
  mat(frag, more = {}, vert = VERT) {
    return new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: this.u, vertexShader: vert, fragmentShader: LIGHT + BAKE.replace('${FL}', (this.P.glow + FAR).toFixed(3)) + frag, ...more });
  }
  add(to, g, m, order = 0) {
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = order;
    to.add(o);
    return o;
  }
  // how high the ground is, and where in the tracks it is: metres to the side of the middle, metres along
  h(x, z, out) {
    const P = this.P,
      d = Math.hypot(x, z),
      far = smooth(2, 40, d);
    let h = 0.03 + 0.02 * far + (fbm(x * 0.21 + 3, z * 0.21 + 8, 3) - 0.44) * (0.03 + 0.55 * far) + (noise(x * 1.3 + 9, z * 1.3 + 4) - 0.5) * (0.016 + 0.07 * far);
    // clods, thrown up here and there and not in rows
    const many = smooth(0.42, 0.66, noise(x * 0.8 + 31, z * 0.8 + 5));
    h += (clod(x * 5.2, z * 5.2) * 0.03 * many + clod(x * 12 + 7, z * 12) * 0.016 * (0.12 + many)) * (1 + far) + clod(x * 1.1 + 3, z * 1.1) * 0.16 * far * (0.3 + many);
    let r = 99,
      at = 0,
      run = 0;
    for (let i = 1; i < P.path.length; i++) {
      const [ax, az] = P.path[i - 1],
        [bx, bz] = P.path[i],
        L = Math.hypot(bx - ax, bz - az),
        t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (L * L), 0, 1),
        s = (x - ax) * (bz - az) - (z - az) * (bx - ax) < 0 ? -1 : 1,
        q = s * Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
      if (Math.abs(q) < Math.abs(r)) (r = q), (at = run + t * L);
      run += L;
    }
    // two belts, pressed into the mud, with a low edge where it was pushed out
    const a = Math.abs(Math.abs(r) - 1.05),
      belt = 1 - smooth(0.17, 0.37, a);
    h = lerp(h, 0.03 + (h - 0.03) * 0.25 - 0.036 * (0.35 + 1.1 * noise(x * 0.9 + 4, z * 0.9)), belt);
    h += 0.05 * (1 + far) * Math.exp(-(((a - 0.38) / 0.1) ** 2)) * (0.15 + clod(x * 7 + 2, z * 7));
    if (out) (out[0] = r), (out[1] = at);
    for (const [px, pz, R, D] of P.pits) {
      const q = (Math.hypot(x - px, z - pz) * (0.84 + 0.32 * noise((x * 2.2) / Math.sqrt(R) + px * 9, (z * 2.2) / Math.sqrt(R)))) / R;
      if (q < 2) h += D * (q < 1 ? q * q * 1.17 - 1 : 0.17 * Math.exp(-(((q - 1) / 0.4) ** 2)));
    }
    // the goggles have pressed it down, and it stands up round them
    const [gx, gz, yaw, , , S] = P.gog,
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      u = Math.abs((x - gx) * c - (z - gz) * s) - 0.088 * S,
      w = Math.abs((x - gx) * s + (z - gz) * c + 0.008 * S) - 0.03 * S,
      q = Math.hypot(Math.max(u, 0), Math.max(w, 0)) + Math.min(Math.max(u, w), 0);
    // and nothing stands before the name
    h = lerp(0.028 + (h - 0.03) * 0.5, h, smooth(0.16, 0.6, Math.hypot(x - gx, (z - gz - 0.2) * 0.8)));
    if (q < 0.16) h = lerp(0.03, h, smooth(0.01, 0.15, q)) + 0.017 * Math.exp(-(((q - 0.01) / 0.015) ** 2)) * (0.3 + 1.3 * noise(x * 34, z * 34));
    const U = (x - gx) * c - (z - gz) * s, W = (x - gx) * s + (z - gz) * c;
    h += S * (0.052 * Math.exp(-(((U - 0.088 * S) / (0.026 * S)) ** 2) - ((W - 0.05 * S) / (0.034 * S)) ** 2) + 0.034 * Math.exp(-(((U + 0.112 * S) / (0.03 * S)) ** 2) - ((W - 0.02 * S) / (0.05 * S)) ** 2));
    return h + smooth(45, 130, d) * (1.4 + 3.4 * noise(x * 0.018 + 2, 7) * smooth(60, 160, d));
  }
  ground() {
    const N = 190,
      M = 360,
      n = (N + 1) * (M + 1),
      p = new Float32Array(n * 3),
      w = new Float32Array(n),
      tr = new Float32Array(n * 2),
      ix = new Uint32Array(N * M * 6),
      o2 = [0, 0];
    for (let j = 0, i = 0; j <= M; j++) {
      const d = 0.3 * Math.pow(800, j / M);
      for (let k = 0; k <= N; k++, i++) {
        const x = d * lerp(-0.66, 0.66, k / N),
          h = this.h(x, -d, o2);
        p[i * 3] = x;
        p[i * 3 + 1] = h;
        p[i * 3 + 2] = -d;
        w[i] = h;
        tr[i * 2] = o2[0];
        tr[i * 2 + 1] = o2[1];
      }
    }
    for (let j = 0, o = 0; j < M; j++)
      for (let k = 0; k < N; k++) {
        const a = j * (N + 1) + k,
          b = a + N + 1;
        ix.set([a, a + 1, b + 1, a, b + 1, b], o);
        o += 6;
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('wet', new T.BufferAttribute(w, 1));
    g.setAttribute('tr', new T.BufferAttribute(tr, 2));
    g.setIndex(new T.BufferAttribute(ix, 1));
    g.computeVertexNormals();
    const P = this.P,
      np = P.posts.length,
      nb = P.boots.length;
    this.u.uPo.value = P.posts.map(([x, z, h, l]) => new T.Vector4(x, z, h, l));
    this.u.uBt.value = P.boots.map(([x, z, a], i) => new T.Vector4(x, z, Math.cos(a), Math.sin(a)));
    // the water: one level sheet, so that its edge is as fine as the ground is
    const W = new T.PlaneGeometry(120, 80).rotateX(-Math.PI / 2).translate(0, 0, -40.3);
    W.setAttribute('wet', new T.Float32BufferAttribute([-1, -1, -1, -1], 1));
    W.setAttribute('tr', new T.Float32BufferAttribute([99, 0, 99, 0, 99, 0, 99, 0], 2));
    const mud = this.mat(
        `varying float vH; varying vec2 vT; uniform vec4 uPo[${np}],uBt[${nb}]; uniform mat4 uGo;
uniform sampler2D uGr;
// a boot was here: how deep. The rain has washed out most of the sole
float boot(vec2 p){ float o=0.; if(p.y<-3.1||p.y>-1.1||p.x<-.2||p.x>1.) return o; for(int i=0;i<${nb};i++){ vec4 b=uBt[i]; vec2 d=(p-b.xy)*1.27, q; if(dot(d,d)>.05) continue; q=vec2(d.x*b.z-d.y*b.w,d.x*b.w+d.y*b.z); q+=(texture2D(uN,p*2.3).rg-.5)*.05; float t=length((q-vec2(0.,-.055))/vec2(.052,.095)), k=length((q-vec2(0.,.095))/vec2(.04,.052)), m=min(t,k);
  o=max(o,(1.-smoothstep(.75,1.1,m))*(.8+.2*smoothstep(.2,.8,abs(fract(q.y*26.)-.5)*2.))); } return o; }
// the belts of the tank: blocks with mud between them, but only where it has not sunk together again
float block(vec2 t,float keep){ float a=abs(abs(t.x)-1.05), u=abs(fract(t.y*5.3+.5*step(1.05,abs(t.x)))-.5)*2.; return (1.-smoothstep(.20,.27,a))*smoothstep(.018,.05,a)*smoothstep(.22,.42,u)*keep; }
// lumps, crumbs and stones, metres. m: how much of the small and of the large there is here
mat2 G2=mat2(.80,.60,-.60,.80), G3=mat2(.39,-.92,.92,.39);
vec4 dx,dy; vec2 lod;
float lie(vec2 p,vec3 m){ return textureLod(uGr,p*1.9,lod.x).r*m.x+textureLod(uGr,G2*p*.71+.37,lod.y).r*m.y; }
void main(){ vec3 e=vW-cameraPosition; float l=length(e); e/=l; vec3 n=normalize(vN); vec2 p=vW.xz;
 float near=1.-smoothstep(2.4,7.,l), mid=1.-smoothstep(5.,18.,l), t0=texture2D(uN,p*.9).r, big=texture2D(uN,p*.31+.4).r, t1=texture2D(uN,p*4.3).g;
 dx=vec4(dFdx(p)*1.9,G2*dFdx(p)*.71); dy=vec4(dFdy(p)*1.9,G2*dFdy(p)*.71);
 lod=log2(max(vec2(1.),512.*vec2(max(length(dx.xy),length(dy.xy)),max(length(dx.zw),length(dy.zw)))*.5)); lod=floor(lod+.5);
 // where the mud lies in heaps, and where it is flat and the rain stands on it. A row of such places leads from the pool to the goggles
 float way=exp(-sq((p.x+p.y*.40+.24+.12*sin(p.y*2.7))*3.4))*smoothstep(-4.4,-3.2,p.y)*(1.-smoothstep(-1.35,-.95,p.y));
 float heap=smoothstep(.40,.62,t0*.55+big*.45), bt=boot(p), keep=smoothstep(.40,.50,texture2D(uN,p*.53+.7).g+.25*(t1-.5))*mid, bl=block(vT,keep), belt=(1.-smoothstep(.20,.27,abs(abs(vT.x)-1.05)));
 vec3 m1=vec3(.024*(.45+.55*heap)*(1.-.75*belt),.062*(.12+.88*heap)*(1.-.85*belt)*(1.-.5*way),0.)*(1.-.7*bt);
 float top=m1.x+m1.y, lev=top*(.20+(.44+.12*t1)*smoothstep(.52,.68,1.-t0*.5-big*.5)+.20*way*smoothstep(.36,.56,t0*.6+t1*.4))+.014*bt+.006*belt*(1.-bl)+(.030*bl-.020)*belt*mid-.06*max(0.,vH-.03)*(1.-way); lev=max(lev,-vH+.004);
 // the way of the eye goes down among the lumps, till it meets one, or water
 vec2 go=e.xz/max(.13,-dot(e,n)), o=p-go*top*.45; float hp=top, h=0., wet1=0., N=floor(mix(2.,8.,near)), dt=1./N, k0=0., H0=0.;
 if(l<11.) for(float i=0.;i<9.;i++){ if(i>N) break; float f=i*dt; hp=top*(1.-f); h=lie(o+go*top*f,m1); if(h>=hp||lev>=hp) break; k0=f; H0=h; }
 if(l<11.){ float a=k0, b=min(1.,k0+dt); for(int i=0;i<3;i++){ float f=(a+b)*.5, y=top*(1.-f); if(lie(o+go*top*f,m1)>=y||lev>=y) b=f; else a=f; } p=o+go*top*b; hp=top*(1.-b); }
 h=lie(p,m1); float w=smoothstep(-.0004,.0012+.0005*l,lev-h), rim=smoothstep(-.010,.0,lev-h);
 vec4 a1=textureLod(uGr,p*1.9,lod.x), a2=textureLod(uGr,G2*p*.71+.37,lod.y), a3=textureLod(uGr,G3*p*6.3+.11,lod.x+1.7);
 vec2 g=(a1.gb-.5)*8.*m1.x*1.9*15.+(a2.gb-.5)*G2*8.*m1.y*.71*15.+(a3.gb-.5)*G3*2.2*near;
 g+=vec2(texture2D(uN,p*2.3+vec2(.33,.3)).r-texture2D(uN,p*2.3+vec2(.27,.3)).r,texture2D(uN,p*2.3+vec2(.3,.33)).r-texture2D(uN,p*2.3+vec2(.3,.27)).r)*.8;
 float q1=.012; if(bt>.001) g+=vec2(boot(p-vec2(q1,0.))-boot(p+vec2(q1,0.)),boot(p-vec2(0.,q1))-boot(p+vec2(0.,q1)))*.011/q1*mid;
 if(keep>.01) g+=vec2(block(vT-vec2(.008,0.),keep)-block(vT+vec2(.008,0.),keep),block(vT+vec2(0.,.008),keep)-block(vT-vec2(0.,.008),keep))*.030/.016;
 vec3 m=normalize(n+vec3(-g.x,0.,-g.y));
 m=normalize(mix(m,vec3((t0-.5)*.012,1.,(t1-.5)*.008),w));
 vec3 v=reflect(e,m); float dn=v.y; v.y=abs(v.y)+.004; v=normalize(v); float nv=clamp(-dot(m,e),0.,1.), fr=mix(.040,.03,w)+.95*pow(1.-nv,mix(5.0,4.2,w));
 // what lies in between is hidden from the light
 float cav=mix(smoothstep(-.1,.75,h/max(top,.001)),1.,w), hid=mix(cav*(.25+.75*smoothstep(-.25,.12,dn)),1.,w);
 // most of it is dark. The light stands in the wet, small and sharp
 float gl=.35+1.3*smoothstep(.45,.75,t1*.5+a3.r*.5), sQ=mix(bandQ(v)*gl,bandQ(v),w), sF=mix(bandF(v,FL)*gl*.8,bandF(v,FL),w), oc=1.;
 // what lies in the water: the posts, the wreck, the goggles
 if(w>.02){ sQ*=.72+.7*texture2D(uN,v.xz/(v.y+.13)*.035).r;
  for(int i=0;i<${np};i++){ vec4 q=uPo[i]; vec2 o=q.xy-p, k=normalize(v.xz); float u=dot(o,k), y=u*v.y/length(v.xz), h=y/q.z; if(u>0.&&h<1.) oc*=1.-.9*(1.-smoothstep(.045,.085+.002*u,abs(o.x*k.y-o.y*k.x-q.w*y))); }
  { vec2 o=uEm.xz-p, k=normalize(v.xz); float u=dot(o,k), y=vW.y+u*v.y/length(v.xz), q=o.x*k.y-o.y*k.x; oc*=1.-.75*(1.-smoothstep(2.6,2.9,abs(q)))*(1.-smoothstep(1.3,1.5,y)); }
  vec3 a=(uGo*vec4(vW,1.)).xyz, b=mat3(uGo)*v, iv=1./b, c=(-vec3(.092,.05,.036)-a)*iv, f=(vec3(.092,.05,.036)-a)*iv, lo=min(c,f), hi=max(c,f); float x=max(lo.x,max(lo.y,lo.z)); if(x<min(hi.x,min(hi.y,hi.z))&&x>0.) oc*=.14; }
 // where the goggles touch it, it is dark
 vec3 ga=(uGo*vec4(vW,1.)).xyz; float gd=length(max(abs(ga)-vec3(.09,.048,.034),0.)), ao=mix(.35,1.,smoothstep(.0,.013,gd))*(1.-.45*bt*(1.-w))*(1.-.5*bl*(1.-w));
 vec3 em=uEm-vW; float el=length(em); em/=el;
 float k=fr*mix(.80,1.,w)*oc*ao*hid, al=(.05+.075*t0*t1*2.+.05*a3.r)*mix(1.,.5,rim), calm1=mix(.55,1.,smoothstep(.6,2.2,l));
 float q=mix(al*(.010+.018*max(0.,m.y)+.05*max(0.,-m.z-.1)*bandQ(vec3(e.x,.03,-1.))*6.+.075*max(0.,m.z)*(1.-smoothstep(1.,2.6,l)))*2.4*ao*(.35+.65*cav),.003,w)+k*sQ*mix(1.9,.80,w)*mix(calm1,1.,w*way)*(1.+way*smoothstep(-3.4,-1.6,p.y)*mix(.9,3.2,w)), f=mix(al*.05*max(0.,.5-m.z)*ao*cav,0.,w)+k*sF*mix(1.5*calm1,.85,w);
 q+=(1.-w)*(1.-smoothstep(1.,3.,l))*(.0022+.011*smoothstep(.42,.75,a3.r+.5*a1.r)*smoothstep(-.1,.7,m.y))*(.4+.6*cav)*(.4+.6*ao);
 float eb=(k+.012*ao*cav)*pow(max(0.,dot(v,em)),mix(16.,150.,w))*mix(1.3,1.5,w)/(1.+el*.05)+al*ember(vW,m,.12)*2.*ao*cav;
 put(q,eb,f,w>.5?normalize(vec3(e.x,-e.y,e.z)):v,k,w); }`,
        {},
        'attribute float wet; attribute vec2 tr; varying float vH; varying vec2 vT; ' + VERT.replace('vL=position;', 'vL=position; vH=wet; vT=tr;'),
      );
    this.add(this.still, g, mud);
    this.add(this.still, W, mud);
  }
  // posts, wire, and what else is left standing. One mesh
  wood() {
    const p = [],
      n = [],
      R = this.dice,
      P = this.P,
      eye = V(0, P.eye, 0);
    const tri = (a, b, c, na, nb, nc) => (p.push(...a, ...b, ...c), n.push(...na, ...nb, ...nc));
    // a pipe through points. r(i) how thick. Thin wire is never thinner than a hair in the picture
    const pipe = (pts, r, seg = 6, kind = 0, end = 0) => {
      let prev = null,
        up = V(0.31, 0.2, 0.93);
      const O = [];
      for (let i = 0; i < pts.length; i++) {
        const d = (pts[i + 1] || pts[i]).clone().sub(pts[Math.max(0, i - 1)]).normalize(),
          a = up.clone().cross(d).normalize(),
          b = d.clone().cross(a),
          o = [];
        for (let k = 0; k < seg; k++) {
          const f = (k / seg) * 6.2832,
            q = a.clone().multiplyScalar(Math.cos(f)).addScaledVector(b, Math.sin(f)),
            s = (typeof r === 'function' ? r(i, k) : r) * (kind ? 1 : 0.85 + 0.3 * R());
          const at = pts[i].clone().addScaledVector(q, s);
          if (end && i === pts.length - 1) at.addScaledVector(d, (R() - 0.35) * end);
          o.push([at.toArray(), q.toArray()]);
        }
        O.push(o);
        if (prev) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg, [A, B, C, D] = [prev[k], prev[j], o[j], o[k]]; tri(A[0], B[0], C[0], A[1], B[1], C[1]); tri(A[0], C[0], D[0], A[1], C[1], D[1]); }
        prev = o;
      }
      if (end) { const o = O[O.length - 1], c = pts[pts.length - 1].clone().addScaledVector(V(0, 1, 0), -end * 0.2).toArray(); for (let k = 0; k < seg; k++) tri(o[k][0], o[(k + 1) % seg][0], c, [0, 1, 0], [0, 1, 0], [0, 1, 0]); }
    };
    const hair = (v, r) => Math.max(r, v.distanceTo(eye) * 0.00034);
    const tops = P.posts.map(([x, z, h, l, a]) => {
      const y = this.h(x, z) - 0.25,
        big = h > 2,
        wide = 0.04 + 0.022 * noise(x * 7.7, 3),
        k = 7,
        at = (t) => V(x + l * h * t + (big ? 0.12 * Math.sin(t * 5 + x) : 0.012 * Math.sin(t * 9 + x)), y + (h + 0.25) * t, z - a * h * t);
      pipe(Array.from({ length: k + 1 }, (_, i) => at(i / k)), (i) => (big ? 0.2 * (1 - (0.6 * i) / k) : wide * (1 + 0.1 * Math.sin(i * 2.1 + x))), big ? 7 : 9, 0, big ? 0.7 : 0.17);
      // it did not break clean: long splinters stand up round the edge
      if (!big) for (let i = 0; i < 5; i++) { const f = i * 1.257 + R(), o = at(0.93), q = V(Math.cos(f) * wide * 0.62, 0, Math.sin(f) * wide * 0.62), L = (0.08 + 0.2 * R() * R()) * (i ? 1 : 1.5); pipe([o.clone().add(q), o.clone().add(q).add(V(l * L * 0.5, L * 0.6, 0)), o.clone().addScaledVector(q, 1.25).add(V(l * L + (R() - 0.5) * 0.03, L, 0))], (j) => [wide * 0.5, wide * 0.3, 0.002][j], 5); }
      if (big) for (let i = 0; i < 4; i++) { const t = 0.45 + 0.5 * R(), o = at(t), s = R() < 0.5 ? -1 : 1, L = 0.5 + R() * 1.1; pipe([o, o.clone().add(V(s * L * 0.6, L * 0.35, 0)), o.clone().add(V(s * L * 0.9, L * (0.5 + R()), 0))], (j) => 0.055 - 0.02 * j, 4); }
      return at;
    });
    const wire = (a, b, sag, loose = 0) => {
      const m = 26,
        q = [];
      for (let i = 0; i <= m; i++) { const t = i / m; q.push(a.clone().lerp(b, t).add(V(0, -sag * 4 * t * (1 - t) + loose * (noise(t * 9 + a.x, a.y) - 0.5), loose * 0.5 * (noise(t * 7, a.y + 5) - 0.5)))); }
      pipe(q, (i) => hair(q[i], 0.0017), 3, 1);
      const L = a.distanceTo(b);
      for (let s = 0.06; s < L; s += 0.13 + 0.05 * R()) { const o = a.clone().lerp(b, s / L); const t = s / L; o.y += -sag * 4 * t * (1 - t) + loose * (noise(t * 9 + a.x, a.y) - 0.5); if (o.distanceTo(eye) > 13) break; for (let k = 0; k < 2; k++) { const e = V(R() - 0.5, 0.9 * (k ? 1 : -1), R() - 0.5).normalize().multiplyScalar(0.021); pipe([o.clone().sub(e), o.clone().add(e)], hair(o, 0.0013), 3, 1); } }
    };
    for (const [a, b] of P.fence) for (const t of [0.42, 0.68, 0.93]) if (R() > 0.12) wire(tops[a](t), tops[b](t), 0.05 + 0.16 * R(), 0.05);
    // a wire that has let go and hangs into the mud
    { const a = tops[0](0.8), b = V(a.x - 0.95, this.h(a.x - 0.95, a.z + 0.75) + 0.012, a.z + 0.75); wire(a, b, 0.22, 0.12); }
    for (const [x, z] of P.coil) {
      // rolls of wire
      const q = [], s = 0.34;
      for (let i = 0; i <= 330; i++) { const f = i * 0.36, u = i * 0.0085, X = x + u, Z = z - u * 0.35; q.push(V(X + 0.05 * Math.sin(f * 0.31), Math.max(0.02, this.h(X, Z)) + s * (1 + Math.sin(f) * (0.86 + 0.22 * noise(i * 0.05, 3))) - 0.03, Z + s * Math.cos(f))); }
      pipe(q, (i) => hair(q[i], 0.0019), 3, 1);
    }
    for (const [x, z, s] of P.cross) {
      const y = this.h(x, z) + 0.38 * 1.15;
      for (const d of [V(1, 0.9, 0.3), V(-1, 0.95, 0.35), V(0.1, 0.8, -1)]) { d.normalize().multiplyScalar(0.85); pipe([V(x, y, z).sub(d), V(x, y, z).add(d)], 0.075, 4, 1, 0.01); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    this.add(
      this.still,
      g,
      this.mat(`void main(){ vec3 e=normalize(vW-cameraPosition), n=normalize(vN); float g=texture2D(uN,vec2((vW.x+vW.z)*3.,vW.y*.35)).g, k=texture2D(uN,vec2((vW.x-vW.z)*9.,vW.y*.8)).r;
 float ed=pow(max(0.,1.-abs(dot(n,e))),3.); vec3 v=reflect(e,normalize(n+vec3(g-.5,0.,k-.5)*.9)); v.y=abs(v.y); vec3 to=normalize(vec3(e.x+n.x*.45,.05,e.z)); float al=.05+.28*g*k;
 put(al*.022*(.6+.4*n.y)+ed*bandQ(to)*(.35+.7*k),al*ember(vW,n,.15)*2.4,al*.03*max(0.,.4-n.z)+ed*bandF(to,FL)*(.2+.4*k),v,.06+.10*ed,0.); }`, { side: T.DoubleSide }),
    );
  }
  // the tank that burned. The tower was thrown off and lies beside it with the gun in the mud
  wreck() {
    const [x, z, yaw] = this.P.wreck,
      [tx, tz, ty] = this.P.tower,
      a = new Kit(),
      b = new Kit();
    tank(a, b);
    const G = new T.BufferGeometry(),
      put = (yaw, pitch, roll, x, y, z) => new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')).setPosition(x, y, z),
      A = put(yaw, 0.03, 0.1, x, this.h(x, z) - 0.42, z),
      B = put(ty, -0.1, 0.2, tx, this.h(tx, tz) - 0.12, tz),
      p = [],
      n = [],
      q = V(0, 0, 0);
    for (const [k, m] of [[a, A], [b, B]])
      for (let i = 0; i < k.p.length; i += 9) {
        const y = (k.p[i + 1] + k.p[i + 4] + k.p[i + 7]) / 3,
          s = (k.p[i] + k.p[i + 3] + k.p[i + 6]) / 3,
          l = (k.p[i + 2] + k.p[i + 5] + k.p[i + 8]) / 3;
        if (k === b && Math.max(k.p[i + 1], k.p[i + 4], k.p[i + 7]) > ROOF) continue;
        // a hole where it blew up: plates over the engine and some of the side are gone
        if (k === a && y > 0.9 && noise(s * 1.7 + 4, l * 1.3 + y) > (l < 0.4 ? 0.52 : 0.72)) continue;
        for (let j = 0; j < 9; j += 3) {
          q.set(k.p[i + j], k.p[i + j + 1], k.p[i + j + 2]);
          if (k === a && y > 1.1) q.y -= 0.5 * Math.exp(-(q.x * q.x + (q.z + 0.6) ** 2) * 0.8); // the deck has sunk in
          p.push(...q.applyMatrix4(m).toArray());
          n.push(...q.set(k.n[i + j], k.n[i + j + 1], k.n[i + j + 2]).transformDirection(m).toArray());
        }
      }
    G.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    G.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    this.add(this.still, G, this.mat(`void main(){ vec3 e=normalize(vW-cameraPosition), n=normalize(vN); float g=texture2D(uN,vW.xy*.7).r, ed=pow(max(0.,1.-abs(dot(n,e))),3.);
 put(.0018*g+(.3*ed+.22*max(0.,n.y)*g)*hazeQ(e),.2*g*ember(vW,n,.1),(.2*ed+.1*max(0.,n.y))*bandF(vec3(e.x,.02,e.z),FL),reflect(e,n),.05,0.); }`, { side: T.DoubleSide }));
    this.u.uEm.value.copy(V(-0.1, 1.2, -0.6).applyMatrix4(A));
  }
  goggles() {
    const [x, z, yaw, pitch, roll, S] = this.P.gog,
      p = [],
      n = [],
      kd = [],
      ix = [];
    const put = (g, kind, m) => {
      const o = p.length / 3;
      if (m) g.applyMatrix4(m);
      const a = g.attributes.position.array,
        b = g.attributes.normal.array;
      for (let i = 0; i < a.length; i++) p.push(a[i]), n.push(b[i]);
      for (let i = 0; i < a.length / 3; i++) kd.push(kind);
      for (const i of g.index ? g.index.array : Array.from({ length: a.length / 3 }, (_, i) => i)) ix.push(o + i);
      g.dispose();
    };
    // a box with round edges, bent round the face
    const round = (w, h, d, r, sx = 28, sy = 14, sz = 10, bend = 1.6) => {
      const g = new T.BoxGeometry(2, 2, 2, sx, sy, sz),
        a = g.attributes.position,
        b = g.attributes.normal,
        q = V(0, 0, 0),
        c = V(0, 0, 0);
      const ease = (v, m) => { const t = 1 - r / m; return Math.abs(v) < 0.72 ? (v / 0.72) * t : Math.sign(v) * (t + ((Math.abs(v) - 0.72) / 0.28) * (1 - t)); };
      for (let i = 0; i < a.count; i++) {
        q.set(ease(a.getX(i), w) * w, ease(a.getY(i), h) * h, ease(a.getZ(i), d) * d);
        c.set(clamp(q.x, r - w, w - r), clamp(q.y, r - h, h - r), clamp(q.z, r - d, d - r));
        q.sub(c);
        if (q.lengthSq() < 1e-12) q.fromBufferAttribute(b, i);
        q.normalize();
        c.addScaledVector(q, r);
        b.setXYZ(i, q.x + q.z * 2 * bend * c.x, q.y, q.z);
        a.setXYZ(i, c.x, c.y, c.z - bend * c.x * c.x);
      }
      return g;
    };
    const move = (x, y, z, ry = 0) => new T.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    put(round(0.092, 0.05, 0.034, 0.015), 0);
    put(round(0.088, 0.048, 0.026, 0.019, 24, 12, 8), 1, move(0, 0.003, -0.056)); // the foam against the face
    for (const s of [-1, 1]) put(round(0.008, 0.021, 0.02, 0.006, 6, 6, 6, 0), 0, move(s * 0.095, 0, -0.026, s * 0.35));
    put(round(0.022, 0.004, 0.009, 0.003, 8, 4, 6, 0), 0, move(0, 0.0515, 0));
    // the glass: a sheet in a frame
    const L = new T.PlaneGeometry(0.16, 0.074, 24, 1),
      la = L.attributes.position;
    for (let i = 0; i < la.count; i++) la.setZ(i, 0.0346 - la.getX(i) ** 2 * 1.6), L.attributes.normal.setXYZ(i, la.getX(i) * 3.2, 0, 1);
    put(L, 2);
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')).scale(V(S, S, S)).setPosition(x, 0.03 + 0.035 * S, z),
      inv = m.clone().invert(),
      // the strap: a flat band that has fallen back and lies in the mud, some of it under. Made in the world and brought back
      c = Math.cos(yaw), s = Math.sin(yaw),
      at = (u, w, up) => { (u *= S), (w *= S), (up *= S); const X = x + u * c + w * s, Z = z - u * s + w * c; return V(X, Math.max(0, this.h(X, Z)) + up, Z); },
      hinge = (s) => V(s * 0.1, 0, -0.028).applyMatrix4(m),
      C = new T.CatmullRomCurve3([hinge(1), at(0.14, -0.045, 0.036), at(0.176, -0.085, 0.034), at(0.186, -0.14, 0.034), at(0.15, -0.2, 0.042), at(0.07, -0.24, 0.05), at(-0.03, -0.24, 0.04), at(-0.1, -0.21, 0.016), at(-0.15, -0.15, -0.008), at(-0.155, -0.1, -0.02), at(-0.125, -0.06, 0.018), hinge(-1)]),
      N = 72, P0 = [], N0 = [], I0 = [];
    for (let i = 0; i <= N; i++) {
      const o = C.getPoint(i / N), d = C.getTangent(i / N), out = V(d.z, 0, -d.x).normalize(), lean = 0.62 + 0.3 * noise(i * 0.075, 4), sd = V(0, 1, 0).addScaledVector(out, lean).normalize(), nn = d.clone().cross(sd).normalize();
      if (nn.z < 0) nn.negate();
      for (const e of [-1, 0, 1]) { P0.push(...o.clone().addScaledVector(sd, e * 0.0165 * S).addScaledVector(nn, e ? 0 : 0.0012 * S).applyMatrix4(inv).toArray()); N0.push(...nn.clone().addScaledVector(sd, e * 0.45).normalize().transformDirection(inv).toArray()); }
      if (i) for (const e of [0, 1]) { const a = (i - 1) * 3 + e, b = i * 3 + e; I0.push(a, a + 1, b + 1, a, b + 1, b); }
    }
    { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P0, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N0, 3)); g.setIndex(I0); put(g, 3);
      // the buckle, where the band is made longer or shorter
      for (const [t, w] of [[0.075, 0.011], [0.115, 0.004]]) { const o = C.getPoint(t), d = C.getTangent(t), b = round(w, 0.02, 0.0042, 0.003, 6, 6, 4, 0); put(b, 0, inv.clone().multiply(new T.Matrix4().makeRotationY(Math.atan2(-d.z, d.x)).scale(V(S, S, S)).setPosition(o))); } }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    g.setAttribute('kind', new T.Float32BufferAttribute(kd, 1));
    g.setIndex(ix);
    this.u.uNm.value = this.name = handwritten('MAGPIE');
    const o = this.gog = this.add(this.still, g, this.mat(`varying float vK; uniform sampler2D uNm;
// rain that stands on it: xy which way the drop leans, z how much of one is here
vec3 drop(vec2 p,float s,float many){ p*=s; vec2 i=floor(p), f=fract(p)-.5; float r=hs(i), k=.13+.25*hs(i+7.); vec2 c=(vec2(hs(i+3.),hs(i+5.))-.5)*(1.-2.*k), d=(f-c)/k; d.y*=.8; float l=dot(d,d); return r<many&&l<1.?vec3(d,1.-l):vec3(0.); }
// mud that was thrown at it
float spat(vec2 p,float s,float many){ p*=s; vec2 i=floor(p), f=fract(p)-.5; float r=hs(i+11.), k=.10+.30*sq(hs(i+2.)); vec2 c=(vec2(hs(i+8.),hs(i+4.))-.5)*.5; float a=texture2D(uN,p*.21).g; return r<many?1.-smoothstep(k*.75,k,length(f-c)+(a-.5)*.25):0.; }
void main(){ vec3 e=normalize(vW-cameraPosition), n=normalize(vN); if(dot(n,e)>0.) n=-n; float a=texture2D(uN,vL.xy*9.+vL.z*5.).r, b=texture2D(uN,vL.xy*31.+vL.zx*17.).g, al=.14, gl=.5, nm=0., glass=step(1.5,vK)*step(vK,2.5);
 vec2 q=vK<1.5?vec2(vL.x+vL.z,vL.y+vL.z*.5):vL.xy; vec3 d=drop(q,120.,.55), d2=drop(q+.03,230.,.5); if(d.z<=0.) d=d2*.8;
 float low1=-.020-vL.y, mud=smoothstep(-.004,.020,low1+(a-.5)*.045+(b-.5)*.016); mud=max(mud,max(spat(q+.013,46.,.20+.5*(1.-smoothstep(-.03,.03,vL.y))),spat(q+.2,105.,.16+.4*(1.-smoothstep(-.03,.03,vL.y)))));
 if(vK>2.5){ al=.11+.07*step(.42,fract(vL.y*300.+vL.x*60.)); gl=.25; mud=smoothstep(.50,.66,a)*.8; d*=0.; }
 else if(glass>.5){ al=.014; gl=1.; vec2 u=vec2((vL.x+.006)/.128,(vL.y-.004)/.047); u=mat2(.999,.045,-.045,.999)*u+.5; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) nm=texture2D(uNm,u).r;
  vec2 fr=abs(vL.xy)/vec2(.080,.037); float ri=max(fr.x,fr.y); if(ri>.93){ al=.20; gl=.6; } nm=max(nm,.30*texture2D(uNm,vec2(vL.x/.16+.5,vL.y/.074+.5)).g); nm*=1.-mud*.9; }
 else if(vK>.5){ al=.20+.12*b; gl=.05; d*=0.; }
 vec3 m=normalize(n+vec3(a-.5,b-.5,0.)*mix(.16,.03,glass)+vec3(d.xy*.85,0.)*step(.001,d.z)); vec3 v=reflect(e,m); float up=v.y; v.y=abs(v.y);
 al=mix(al,.10,mud); gl=mix(gl,.55,mud); float f=.04+.96*pow(1.-clamp(-dot(m,e),0.,1.),4.6);
 // the open sky behind the camera, faint: it is what the name is read by
 float hz=hazeQ(vec3(e.x,.02,-1.)), sk=bandQ(v)*(up>0.?1.:.35)+.055*smoothstep(-.1,.9,up)*(v.z>0.?1.:.4), top=smoothstep(0.,.7,n.y)*(1.-mud*.6);
 float bead=step(.001,d.z)*(.028*smoothstep(.2,.9,d.y+.5*d.x)+.012*(1.-d.z))*(1.-mud);
 float c=al*(.020*(.6+.4*m.y)+.10*(.45+.55*m.y)+.07*max(0.,m.z))+gl*f*sk*mix(1.3,.6,glass)+gl*.06*sk+bead+1.15*pow(1.-clamp(-dot(n,e),0.,1.),2.2)*hz*top*step(vK,1.5)+glass*(1.-mud)*.007*smoothstep(-.35,.6,vL.x*5.+vL.y*14.+(a-.5)*.3)+.30*step(2.5,vK)*pow(max(0.,n.y+.2),2.)*hz;
 c=mix(c,(.25+.08*b)*(.6+.5*max(0.,m.z)),nm*.95);
 float ao=1.-.45*(1.-smoothstep(.02,.05,vW.y)); c*=ao;
 float fl=(al*.10+gl*f*.10+nm*.16+bead*.6+.10*top*step(vK,1.5)*pow(1.-clamp(-dot(n,e),0.,1.),2.))*ao;
 put(c,al*ember(vW,m,.3)*2.,fl,v,(gl*f*.9+.05*nm+.03*max(0.,m.y))*ao,0.); }`, { side: T.DoubleSide }, 'attribute float kind; varying float vK; ' + VERT.replace('vL=position;', 'vL=position; vK=kind;')));
    o.matrixAutoUpdate = false;
    o.matrix.copy(m);
    this.u.uGo.value.copy(inv);
  }
  // ---- each time ----
  // One sheet over the whole window: the sky, the smoke and the light, and under it the two pictures
  sheet() {
    const w = 'float uGw_=0.;';
    this.add(this.scene, new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 q; varying vec3 vD; uniform vec2 uTan,uTip; void main(){ q=position.xy*.5+.5; vec3 d=vec3(position.xy*uTan,-1.); vD=vec3(d.x,d.y*uTip.x+d.z*uTip.y,-d.y*uTip.y+d.z*uTip.x); gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `${this.low ? '#define LOW' : ''}
${LIGHT} varying vec2 q; varying vec3 vD; uniform sampler2D uA,uB; uniform vec3 uEm,uRed; uniform vec4 uFa; uniform vec2 uFl,uTr; uniform float uT,uGlow;
vec2 ring(vec2 p,float s){ vec2 g=p*s, i=floor(g), f=fract(g)-.5; float a=hs(i), t=fract(uT*.9+a*7.); f-=(vec2(fract(a*31.),fract(a*57.))-.5)*.5; float l=length(f), r=t*.42; return f/max(l,.01)*sin((l-r)*60.)*exp(-sq((l-r)*22.))*(1.-t)*step(.4,fract(a*13.+floor(uT*.9+a*7.)*.37)); }
void main(){ vec4 A=texture2D(uA,q); vec3 d=normalize(vD), eye=vec3(0.,cameraPosition.y,0.); float c=0., red=0.; vec3 f=normalize(uFa.xyz-eye);
 if(A.a<.996){ // the sky
  float e=max(0.,d.y), b=bandQ(d); vec2 p=d.xz/(e+.13);
  float n=texture2D(uN,p*.035+uT*.0004).r*.6+texture2D(uN,p*.11+vec2(uT*.0011,.3)).r*.4, k=smoothstep(.36,.66,n), n2=texture2D(uN,p*vec2(.012,.03)+vec2(.4,uT*.0003)).g;
  c=(b*(.30+1.5*k)+uFl.y*bandF(d,uFl.x)*(.45+1.1*k))*(.45+1.1*smoothstep(.3,.7,n2))+.014*k*n2*(.4+.6*exp(-e*2.))+.10*exp(-sq((e-.012)*26.))*smoothstep(.1,.9,b/.2);
  // smoke from the wreck. It goes up slowly and leans with the wind
  float z=(uEm.z-eye.z)/d.z, X=eye.x+d.x*z-uEm.x, Y=eye.y+d.y*z-uEm.y+.5; if(Y>0.&&abs(X-Y*.2)<3.+Y*.7){
   float w=.30+Y*.17+Y*Y*.006, x=(X-Y*.10-Y*Y*.020)/w; vec2 s=vec2((X-Y*.10-Y*Y*.020)*.055/(.45+Y*.05),Y*.034-uT*.010); float g=texture2D(uN,s+.13).r, h=texture2D(uN,s*2.7-vec2(0.,uT*.014)).g; x+=(g-.5)*2.4;
   float a=exp(-x*x*1.2)*smoothstep(0.,.9,Y)*(1.-smoothstep(9.,26.,Y))*smoothstep(.22,.62,g*.6+h*.55-.08*x), sd=smoothstep(-.8,1.,x+(h-.5)*2.);
   c=mix(c,bandQ(vec3(d.x,.02,d.z))*(.10+.26*sd*h)+uGlow*.20*exp(-Y*.9)*(.3+h)+uFa.w*.05*(.4+h)+uFl.y*.10*sd,a*.9); }
  // the flare: a point, the air round it, and the smoke it leaves behind
  if(uFa.w>0.){ float a=length(f-d); c+=uFa.w*(.10*exp(-a*20.)*(.4+1.1*k)+.036*exp(-a*4.5)*(.1+1.3*k)+40.*exp(-sq(a*640.))+.8*exp(-a*150.));
   vec2 o=vec2(side(d)-side(f),(d.y-f.y)/max(.05,-d.z)); if(o.y>0.&&o.y<.30){ float u=o.y/.30, wv=.007*sin(o.y*52.-uT*.5)*u+uTr.x*u*u*.9+(texture2D(uN,vec2(o.y*2.,uT*.012)).r-.5)*.05*u, x=(o.x-wv)/(.0012+.012*u); c+=uFa.w*uTr.y*.26*exp(-x*x)*pow(max(0.,1.-u),2.2)*smoothstep(0.,.012,o.y)*(.25+1.2*smoothstep(.35,.65,texture2D(uN,vec2(o.x*9.,o.y*4.+uT*.01)).g)); } }
  // somebody is out there. The only colour on the page, see mono in post.js
  if(uRed.z>0.){ vec2 o=vec2(side(d)-uRed.x,d.y/max(.05,-d.z)-uRed.y); red=uRed.z*(1.3*exp(-dot(o,o)*5.5e5)+.16*exp(-dot(o,o)*3e4)); } }
 if(A.a>.004){ // the ground and all that stands on it
  vec3 L=A.rgb*A.rgb; float g=L.r+L.g*uGlow+L.b*uFl.y*exp(-sq((uFl.x-uGw-${FAR.toFixed(2)})*3.));
  if(uFa.w>0.||d.y<-.02){ vec4 B=texture2D(uB,q); float k=B.b*B.b;
   vec3 P=eye+d*min(60.,d.y<-.004?-eye.y/d.y:60.);
   if(uFa.w>0.){ vec3 v; v.xy=B.rg*2.-1.; v.z=-sqrt(max(0.,1.-dot(v.xy,v.xy))); float a=max(0.,dot(v,normalize(uFa.xyz-P))); g+=uFa.w*(k*mix(.95*pow(a,26.)+.05*pow(a,5.),.42*pow(a,60.)+.10*pow(a,9.)+5.*pow(a,900.),B.a)+L.r*.35+L.b*.05); }
#ifndef LOW
   if(B.a>.5&&P.z>-6.){ vec2 r=(ring(P.xz,7.)+ring(P.xz+3.3,11.))*smoothstep(-6.,-2.,P.z); g*=1.+(r.y*1.1+r.x*.4)*B.a; }
#endif
  }
  // the glow in the wreck, over its edge
  float z=(uEm.z-eye.z)/d.z; vec2 o=vec2(d.x*z-uEm.x,eye.y+d.y*z-uEm.y); g+=uGlow*(.16*exp(-sq(o.x*.9)-sq((o.y-.05)*2.6))+.030*exp(-length(o)*.7))*smoothstep(-.7,.15,o.y);
  c=mix(c,g,A.a); red*=1.-A.a; }
 gl_FragColor=vec4(c+red,c,c,1.); }` }));
  }
  rain() {
    const N = this.low ? 300 : 800,
      g = new T.InstancedBufferGeometry(),
      R = this.dice;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setAttribute('at', new T.InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, () => R()), 4));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = N;
    this.add(this.scene, g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: LIGHT + `attribute vec4 at; uniform float uT; uniform vec2 uFl; uniform vec4 uFa; varying float vA; varying vec2 vQ; void main(){ float z=.7+15.*at.z*at.z, sp=7.+2.5*at.w, H=.7*z+1.2; vec3 p=vec3((at.x-.5)*1.3*z,cameraPosition.y-H*.5+mod(at.y*H*7.-uT*sp,H),-z), v=normalize(vec3(-.09,-1.,.03)); p.x+=v.x/v.y*p.y;
 vec3 e=normalize(p-cameraPosition); float w=max(.0006,z*.00042); vA=.5*(.35+.65*at.w)*min(1.,.0014/w)*(bandQ(vec3(e.x,.02,e.z))*.55+.012+uFa.w*.06+uFl.y*.04); vQ=position.xy; p-=v*position.y*sp*.022; p.x+=position.x*w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: 'varying float vA; varying vec2 vQ; void main(){ gl_FragColor=vec4(vec3(vA*(1.-abs(vQ.x))*sin(vQ.y*3.14)),1.); }' }), 1);
  }
  // ---- the clock ----
  tick(dt) {
    const u = this.u,
      N = this.next,
      R = this.R,
      P = this.P,
      t = (this.t += dt),
      from = ([a, b]) => a + (b - a) * R();
    u.uT.value = t % 3600;
    u.uGlow.value = 0.72 + 0.34 * noise(t * 0.33, 2) + 0.10 * (noise(t * 1.7, 9) - 0.5); // it smoulders
    // far guns: one to three soft pushes of light behind the horizon, never more than two in a second
    if (t > N.flash) {
      const k = 0.45 + 0.4 * R();
      this.shots = [];
      for (let i = 0, n = 1 + ((R() * 2.6) | 0), at = t; i < n; i++, at += 0.55 + R() * 0.7) this.shots.push([at, k * (i ? 0.45 + 0.5 * R() : 1)]);
      this.at = (R() - 0.5) * 0.26;
      N.flash = t + from(TIMES.flash);
      if (this.onflash) for (const [at, s] of this.shots) this.onflash(at - t + from(TIMES.thump), clamp(0.35 + this.at * 2, -1, 1), s);
    }
    let k = 0;
    for (const [at, s] of this.shots || []) if (t >= at) k += s * smooth(0, 0.11, t - at) * Math.exp(-Math.max(0, t - at - 0.11) * 3.4);
    u.uFl.value.set(P.glow + FAR + (this.at || 0), k < 0.004 ? 0 : k);
    // a flare that comes down under its parachute, swinging
    if (t > N.flare) (this.lit = t), (N.flare = t + from(TIMES.flare)), (this.fx = P.glow + 0.02 + 0.14 * R());
    const s = this.lit === undefined ? 99 : t - this.lit;
    if (s < TIMES.burn) {
      const sw = 0.55 * Math.sin(s * 1.5) * Math.exp(-s * 0.03);
      u.uFa.value.set(this.fx * 62 + 0.16 * s + sw, P.eye + 13 - 0.6 * s - 0.1 * Math.cos(s * 3), -62, smooth(0, 1.6, s) * smooth(TIMES.burn, TIMES.burn - 4, s) * (0.62 + 0.10 * noise(s * 5, 3)));
      u.uTr.value.set(-0.05, smooth(0.5, 3, s));
    } else u.uFa.value.w = 0;
    // a red light far out. It goes slowly to the left, stops, looks, and goes on
    if (t > N.red) (this.out = t), (N.red = t + from(TIMES.red));
    const o = this.out === undefined ? 99 : t - this.out;
    if (o < 13) {
      const go = o < 5 ? o : o < 7.6 ? 5 : o - 2.6;
      u.uRed.value.set(P.glow + 0.36 - 0.017 * go, 0.034 + 0.0016 * Math.sin(o * 1.1) + 0.0008 * go, smooth(0, 1.2, o) * smooth(13, 11.5, o));
    } else u.uRed.value.z = 0;
  }
  draw(post, dt) {
    if (!this.scene) this.open();
    const { width: w, height: h } = post.rt,
      c = this.cam,
      d = post.u.dim.value,
      ty = Math.tan(DIAG) * d.y,
      a = -Math.atan(this.P.up * ty);
    // the horizon stands at the same height in the picture whatever shape the window has
    c.rotation.x = a;
    c.aspect = post.aspect;
    c.fov = 2 * Math.atan(ty) * 57.29578;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.u.uTan.value.set(ty * c.aspect, ty);
    this.u.uTip.value.set(Math.cos(a), -Math.sin(a));
    if (w !== this.w || h !== this.h_) this.bake(post.r, w, h);
    this.tick(dt);
    post.render(this.scene, c, DIAG, 0);
  }
}
// a round lump in some of the squares, never in line with each other
function clod(x, z) {
  const X = Math.floor(x),
    Z = Math.floor(z);
  let m = 0;
  for (let i = X - 1; i <= X + 1; i++)
    for (let j = Z - 1; j <= Z + 1; j++) {
      const a = noise(i * 17.31 + 0.5, j * 9.77 + 0.5), b = noise(i * 5.13 + 40.5, j * 21.9 + 0.5), r = 0.25 + 0.75 * a, dx = x - i - 0.1 - 0.8 * b, dz = z - j - 0.1 - 0.8 * noise(i * 11.7 + 9.5, j * 3.3 + 70.5), q = 1 - (dx * dx + dz * dz) / (r * r);
      if (q > 0) m = Math.max(m, r * Math.min(1, q * 2.6) * (0.62 + 0.38 * q + 0.5 * dx * (a - 0.5) + 0.5 * dz * (b - 0.5)));
    }
  return m;
}
// a name written by hand with a paint pen: strokes of small dots, worn afterwards
function handwritten(word) {
  const c = document.createElement('canvas'),
    g = c.getContext('2d', { willReadFrequently: true }),
    w = (c.width = 512),
    h = (c.height = 176),
    R = rng(5),
    L = { M: [[[0, 1], [0.08, 0], [0.5, 0.62], [0.9, 0.02], [1, 1]]], A: [[[0, 1], [0.48, 0], [1, 1]], [[0.2, 0.64], [0.82, 0.6]]], G: [[[0.95, 0.18], [0.6, 0], [0.18, 0.16], [0, 0.55], [0.2, 0.92], [0.6, 1], [0.94, 0.84], [0.95, 0.55], [0.58, 0.56]]], P: [[[0.06, 1], [0.04, 0.02], [0.66, 0], [0.96, 0.25], [0.7, 0.52], [0.08, 0.56]]], I: [[[0.5, 0], [0.48, 1]]], E: [[[0.95, 0.02], [0.08, 0.04], [0.06, 0.98], [0.98, 0.96]], [[0.1, 0.5], [0.76, 0.47]]] },
    adv = [...word].map((c) => (c === 'I' ? 0.42 : c === 'M' ? 1.12 : 0.95)),
    cw = w / (adv.reduce((a, b) => a + b) + 0.35);
  let pen = 0.22;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff';
  [...word].forEach((ch, i) => {
    const nar = ch === 'I' ? 0.16 : ch === 'M' ? 0.84 : 0.68, x0 = cw * pen + (R() - 0.5) * 6, y0 = h * 0.17 + (R() - 0.5) * h * 0.1, sx = cw * nar * (0.95 + R() * 0.15), sy = h * (0.6 + R() * 0.09), tl = (R() - 0.5) * 0.12, k = 13.5 + R() * 2.5;
    pen += adv[i];
    for (const s of L[ch]) for (let j = 1; j < s.length; j++) for (let q = 0; q < 40; q++) for (let d = 0; d < 4; d++) {
      const t = q / 40, x = lerp(s[j - 1][0], s[j][0], t), y = lerp(s[j - 1][1], s[j][1], t);
      g.globalAlpha = 0.4 + 0.5 * R();
      g.beginPath();
      g.arc(x0 + x * sx + (y - 0.5) * tl * sy + (R() - 0.5) * k * 0.6, y0 + y * sy + (R() - 0.5) * k * 0.6, k * (0.2 + 0.26 * R()) * (0.78 + 0.5 * noise(i * 7 + j * 3 + t * 2.2, 5)), 0, 7);
      g.fill();
    }
  });
  g.fillStyle = '#000';
  for (let i = 0; i < 420; i++) { g.globalAlpha = 0.2 + R() * 0.6; g.beginPath(); g.arc(R() * w, R() * h, 0.6 + R() * R() * 4, 0, 7); g.fill(); }
  // green: the cracks in the glass, from where it was hit
  const im = g.getImageData(0, 0, w, h);
  for (let i = 0; i < im.data.length; i += 4) im.data[i + 1] = 0;
  g.globalAlpha = 1;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#fff';
  const go = (x, y, a, n, b) => {
    for (let i = 0; i < n; i++) {
      a += (R() - 0.5) * 0.4;
      g.globalAlpha = 0.35 + 0.6 * R();
      g.lineWidth = b * (1 - (0.7 * i) / n);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo((x += Math.cos(a) * 15), (y += Math.sin(a) * 15));
      g.stroke();
      if (R() < 0.12 && b > 1) go(x, y, a + (R() < 0.5 ? -0.7 : 0.7), 3 + R() * 6, b * 0.7);
    }
  };
  for (let i = 0; i < 11; i++) go(w * 0.8, h * 0.2, (i / 11) * 6.28 + R() * 0.3, 4 + R() * R() * 24, 1.6 + R());
  const cr = g.getImageData(0, 0, w, h);
  for (let i = 0; i < im.data.length; i += 4) im.data[i + 1] = cr.data[i];
  g.putImageData(im, 0, 0);
  const t = new T.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
