// Behind the menus: the field after the opening film. Night and rain, wet mud, a wreck far away that smoulders, and Magpie's goggles.
//   new Field()          a small scene of its own. The map of the game is not in it, and nothing of it is in a mission
//   field.pose('A')      where the camera stands, see POSE
//   field.tick(dt)       the clock: rain, far flashes, the flare
// Everything is grey, so light is one number here and not three. All of it is made from the same few lines of shader (LIGHT).
import * as T from 'three';
import { noise, fbm, rng, clamp, smooth, lerp, sharedNoise } from './util.js';
import { Kit, tank } from './armor.js';

const ROOF = 0.6; // over this the tower had a cage. It is gone
const V = (x, y, z) => new T.Vector3(x, y, z);
// eye: the camera. up: where the horizon is, in halves of the picture over the middle. gog: place, turn. wreck: place, turn.
// posts: x, z, height, lean to the side, lean away. fence: which posts have wire between them
export const POSE = {
  A: {
    eye: 0.215, up: 0.2, gog: [0.185, -0.76, -0.42, -0.3, 0.09], wreck: [3.1, -27, 0.95], path: [[0.02, -0.5], [0.35, -3], [1.5, -11], [2.4, -24]], glow: 0.12, pits: [[0.0, -1.02, 0.17, 0.05], [0.09, -0.6, 0.1, 0.035], [0.72, -1.75, 0.42, 0.075], [-0.45, -2.9, 0.6, 0.08], [1.0, -4.4, 1.2, 0.16], [-1.6, -8.5, 1.8, 0.2], [2.6, -13, 2.4, 0.25]],
    posts: [[2.62, -6.2, 1.32, 0.13, 0.05], [3.5, -9.6, 1.25, -0.09, 0], [4.3, -13.5, 1.45, 0.05, 0], [5.0, -18, 1.3, -0.16, 0], [5.6, -24, 1.5, 0.1, 0], [-3.2, -17, 1.1, 0.24, 0], [-5.5, -24, 1.5, -0.1, 0], [0.9, -36, 2.6, 0.07, 0], [9, -40, 4.6, -0.05, 0], [13.5, -46, 5.6, 0.09, 0], [-9, -52, 5, 0.06, 0]],
    fence: [[0, 1], [1, 2], [2, 3], [3, 4]], coil: [[1.55, -8.6], [6.4, -9.8]], cross: [[-1.4, -15, 0.4]],
  },
  B: {
    eye: 0.5, up: 0.3, gog: [0.235, -1.4, -0.4, -0.3, 0.1], wreck: [5.4, -25, 0.8], path: [[2.2, -3], [2.6, -8], [4, -15], [5, -23]], glow: 0.21, pits: [[1.45, -4.3, 1.75, 0.34], [-1.5, -9, 1.7, 0.3], [4.4, -12, 2, 0.35], [0.4, -15, 2.2, 0.3], [0.42, -1.72, 0.26, 0.07], [0.0, -1.3, 0.12, 0.03]],
    posts: [[1.72, -3.4, 0.98, -0.12, 0.05], [2.75, -7.2, 1.45, 0.11, 0], [3.4, -10.6, 1.3, -0.06, 0], [4.0, -14.2, 1.5, 0.09, 0], [4.5, -18.5, 1.35, -0.12, 0], [0.1, -9.4, 1.0, 0.3, 0], [0.9, -13.5, 1.25, -0.12, 0], [1.9, -18, 1.3, 0.08, 0], [-6.5, -26, 2.2, 0.08, 0], [11.5, -44, 5.6, -0.05, 0], [16.5, -48, 6.4, 0.08, 0], [-3, -50, 5, 0.06, 0]],
    fence: [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7]], coil: [[5.2, -7.2]], cross: [[-0.9, -17, 0.4]],
  },
};
// ---- the light ----
// uFl: a far flash: how far to the side, how strong. uFa: the flare and how strong it is. uEm: the embers in the wreck
const LIGHT = `uniform float uT; uniform vec2 uFl; uniform vec4 uFa,uEm; uniform float uGw; uniform sampler2D uN;
float sq(float x){ return x*x; }
// the low light under the cloud: the way the picture is lit when nothing happens
float band(vec3 d){ float a=d.x/max(.05,-d.z), e=max(0.,d.y); if(d.z>-.05) return .012;
 float w=.22+.78*exp(-sq((a-uGw)*2.3)); return .009+(.17*exp(-e*15.)+.05*exp(-e*4.5))*w+uFl.y*(exp(-e*13.)*.8*exp(-sq((a-uFl.x)*5.))+exp(-e*4.)*.17*exp(-sq((a-uFl.x)*2.6))); }
float haze(vec3 d){ return band(vec3(d.x,.02,d.z))-uFl.y*.62*exp(-sq((d.x/max(.05,-d.z)-uFl.x)*5.)); }
float lit(vec3 p,vec3 n,float w){ vec3 a=uFa.xyz-p; float k=max(0.,dot(n,normalize(a))+w)/(1.+w); vec3 b=uEm.xyz-p; float l=dot(b,b);
 return .010*(.6+.4*n.y)+uFa.w*k*.16+uEm.w*max(0.,dot(n,b)/sqrt(l)+w)/(1.+l*.35)+uFl.y*.025*max(0.,.4-n.z); }
float fogged(float c,vec3 p){ vec3 d=p-cameraPosition; float l=length(d); return mix(c,haze(d/l)*.62,1.-exp(-max(0.,l-2.)*.021)); }`;
const VERT = 'varying vec3 vW,vN,vL; void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }';
export class Field {
  constructor(id = 'A') {
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(30, 1.78, 0.05, 400);
    this.u = { uT: { value: 0 }, uFl: { value: new T.Vector2(0.4, 0) }, uFa: { value: new T.Vector4(6, 30, -60, 0) }, uEm: { value: new T.Vector4() }, uGw: { value: 0.2 }, uN: { value: sharedNoise() }, uPo: { value: [] }, uGo: { value: new T.Matrix4() } };
    this.pose(id);
  }
  mat(frag, more = {}, vert = VERT) {
    return new T.ShaderMaterial({ uniforms: this.u, vertexShader: vert, fragmentShader: LIGHT + '\nvarying vec3 vW,vN,vL;\n' + frag, ...more });
  }
  add(g, m, order = 0) {
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = order;
    this.scene.add(o);
    return o;
  }
  pose(id) {
    this.free();
    const P = (this.P = POSE[id]),
      c = this.cam;
    c.position.set(0, P.eye, 0);
    c.rotation.set(0, 0, 0);
    this.u.uGw.value = P.glow;
    this.R = rng(5);
    this.sky();
    this.ground();
    this.wood();
    this.wreck();
    this.goggles();
    this.rain();
    this.flare();
    this.still('quiet');
  }
  free() {
    for (const o of [...this.scene.children]) o.geometry.dispose(), o.material.dispose(), this.scene.remove(o);
    if (this.name) this.name.dispose();
  }
  // how high the ground is
  h(x, z) {
    const P = this.P,
      d = Math.hypot(x, z),
      far = smooth(2, 40, d);
    let h = 0.035 + 0.02 * far + (fbm(x * 0.21 + 3, z * 0.21 + 8, 3) - 0.44) * (0.03 + 0.8 * far) + (noise(x * 1.7 + 9, z * 1.7 + 4) - 0.5) * (0.02 + 0.1 * far);
    // clods and boot holes: sharp down, round on top
    const c1 = Math.abs(noise(x * 3.7 + 2, z * 3.7) - 0.5), c2 = Math.abs(noise(x * 9.3, z * 9.3 + 6) - 0.5), c3 = Math.abs(noise(x * 23, z * 23 + 1) - 0.5);
    h += (0.22 - Math.exp(-c1 * 9) * 0.5) * (0.05 + 0.12 * far) + (0.2 - Math.exp(-c2 * 9) * 0.5) * 0.034 * (1 + far) + (c3 - 0.25) * 0.02;
    // the tracks of the one that burns, all the way to it
    let r = 99;
    for (let i = 1; i < P.path.length; i++) {
      const [ax, az] = P.path[i - 1],
        [bx, bz] = P.path[i],
        t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1),
        s = (x - ax) * (bz - az) - (z - az) * (bx - ax) < 0 ? -1 : 1,
        q = s * Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
      if (Math.abs(q) < Math.abs(r)) r = q;
    }
    const near = smooth(2.6, 8, d),
      a = Math.abs(Math.abs(r + 0.3 * (noise(z * 0.4, 3) - 0.5)) - 1.1),
      bed = 1 - smooth(2, 4.5, Math.abs(r));
    h = lerp(h, 0.03 + (h - 0.03) * 0.4, bed * near);
    h += (0.06 * Math.exp(-(((a - 0.42) / 0.14) ** 2)) - 0.10 * (1 - smooth(0.1, 0.42, a)) * (0.7 + 0.6 * noise(x * 0.7, z * 0.7))) * near * (1 - smooth(3, 5, Math.abs(r)));
    for (const [px, pz, R, D] of P.pits) {
      const q = Math.hypot(x - px, z - pz) * (0.88 + 0.24 * noise(x * 2.2 / Math.sqrt(R) + px * 9, z * 2.2 / Math.sqrt(R))) / R;
      if (q < 2) h += D * (q < 1 ? q * q * 1.25 - 1 : 0.25 * Math.exp(-(((q - 1) / 0.3) ** 2)));
    }
    // the far edge of the field
    return h + smooth(45, 130, d) * (1.4 + 3.4 * noise(x * 0.018 + 2, 7) * smooth(60, 160, d));
  }
  sky() {
    // drawn behind everything, always as big as the picture
    const m = this.mat(
      `void main(){ vec3 d=normalize(vW-cameraPosition); float b=band(d), e=max(.0,d.y); vec2 q=d.xz/(e+.13);
 float n=texture2D(uN,q*.035+uT*.0004).r*.6+texture2D(uN,q*.11+vec2(uT*.0011,.3)).r*.4, c=smoothstep(.36,.66,n), v=b*(.5+.95*c)+.006*c;
 float n2=texture2D(uN,q*vec2(.012,.03)+vec2(.4,uT*.0003)).g; v=b*(.30+1.5*c)*(.45+1.1*smoothstep(.3,.7,n2))+.014*c*n2*(.4+.6*exp(-e*2.)); v+=.10*exp(-sq((e-.012)*26.))*smoothstep(.1,.9,b/.2);
 vec3 f=normalize(uFa.xyz-cameraPosition); float a=length(f-d), k=smoothstep(.34,.62,texture2D(uN,q*vec2(.05,.09)+.7).r); v+=uFa.w*(.30*exp(-a*15.)*(.45+1.1*k)+.085*exp(-a*4.5)*(.08+1.3*k*c));
 gl_FragColor=vec4(vec3(v),1.); }`,
      { depthWrite: false },
    );
    const g = new T.SphereGeometry(300, 24, 16);
    m.side = T.BackSide;
    this.add(g, m, -2);
  }
  ground() {
    const N = 250,
      M = 300,
      p = new Float32Array((N + 1) * (M + 1) * 3),
      w = new Float32Array((N + 1) * (M + 1)),
      ix = new Uint32Array(N * M * 6);
    for (let j = 0, i = 0; j <= M; j++) {
      const d = 0.16 * Math.pow(1400, j / M);
      for (let k = 0; k <= N; k++, i++) {
        const x = d * lerp(-0.78, 0.78, k / N),
          h = this.h(x, -d);
        p[i * 3] = x;
        p[i * 3 + 1] = Math.max(0, h);
        p[i * 3 + 2] = -d;
        w[i] = h;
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
    g.setIndex(new T.BufferAttribute(ix, 1));
    g.computeVertexNormals();
    const n = this.P.posts.length;
    this.u.uPo.value = this.P.posts.map(([x, z, h, l]) => new T.Vector4(x, z, h, l));
    this.add(
      g,
      this.mat(
        `varying float vH; uniform vec4 uPo[${n}]; uniform mat4 uGo;
vec2 rel(vec2 p,float s){ float e=.006/s; float a=texture2D(uN,p*s).r; return vec2(a-texture2D(uN,p*s+vec2(e*s,0.)).r,a-texture2D(uN,p*s+vec2(0.,e*s)).r)/e; }
// the rain on the water: a ring where a drop fell
vec2 ring(vec2 p,float s){ vec2 q=p*s, i=floor(q), f=fract(q)-.5; float a=fract(sin(dot(i,vec2(12.99,78.23)))*43758.5), t=fract(uT*.9+a*7.); f-=(vec2(fract(a*31.),fract(a*57.))-.5)*.5; float l=length(f), r=t*.42; return f/max(l,.01)*sin((l-r)*60.)*exp(-sq((l-r)*22.))*(1.-t)*step(.45,fract(a*13.+floor(uT*.9+a*7.)*.37)); }
void main(){ vec3 e=vW-cameraPosition; float l=length(e); e/=l; vec3 n=normalize(vN);
 float near=1.-smoothstep(1.5,7.,l), t0=texture2D(uN,vW.xz*.9).r, t1=texture2D(uN,vW.xz*5.3).g;
 float dep=-vH+(t0-.5)*.018+(t1-.5)*.010*near; float w=smoothstep(-.002,.003+.0006*l,dep), rim=smoothstep(-.022,.0,dep);
 vec2 r=rel(vW.xz,1.7)*.010+rel(vW.xz,7.)*.0052*near+rel(vW.xz,19.)*.0016*smoothstep(3.,.8,l)+rel(vW.xz,.33)*.030*(1.-near);
 vec3 m=normalize(n+vec3(r.x,0.,r.y)*1.5);
 vec2 rp=near*w>.01?(ring(vW.xz,9.)+ring(vW.xz+3.3,14.))*.035*near:vec2(0.);
 m=normalize(mix(m,vec3(rp.x+(t0-.5)*.012,1.,rp.y+(t1-.5)*.008),w));
 vec3 v=reflect(e,m); v.y=abs(v.y)+.004; v=normalize(v); float nv=clamp(-dot(m,e),0.,1.), fr=mix(.045,.03,w)+.95*pow(1.-nv,mix(5.6,4.2,w));
 // what lies in it: the low light, the posts, the wreck, the goggles
 float s=band(v); if(w>.02){ s*=.72+.7*texture2D(uN,v.xz/(v.y+.13)*.035+uT*.0004).r;
  for(int i=0;i<${n};i++){ vec4 q=uPo[i]; vec2 o=q.xy-vW.xz, k=normalize(v.xz); float u=dot(o,k), y=u*v.y/length(v.xz), h=y/q.z; if(u>0.&&h<1.) s*=1.-.9*smoothstep(.085+.002*u,.045,abs(o.x*k.y-o.y*k.x-q.w*y)); }
  { vec2 o=uEm.xz-vW.xz, k=normalize(v.xz); float u=dot(o,k), y=vW.y+u*v.y/length(v.xz), q=o.x*k.y-o.y*k.x; s*=1.-.75*smoothstep(2.9,2.6,abs(q+.9))*smoothstep(1.75,1.5,y+.25*step(1.2,abs(q+.6))); }
  vec3 a=(uGo*vec4(vW,1.)).xyz, b=mat3(uGo)*v, iv=1./b, c=(-vec3(.092,.05,.036)-a)*iv, f=(vec3(.092,.05,.036)-a)*iv, lo=min(c,f), hi=max(c,f); float x=max(lo.x,max(lo.y,lo.z)); if(x<min(hi.x,min(hi.y,hi.z))&&x>0.){ vec3 at=a+b*x; s=.02+.09*step(.042,at.y)+.05*step(.083,abs(at.x)); } }
 float pat=smoothstep(.40,.62,t0*.55+texture2D(uN,vW.xz*.23+.4).r*.45); s*=mix((.07+.60*pat)*mix(.55,1.,smoothstep(.5,2.2,l)),.62,w); float gl=mix(.55,1.,rim), sh=mix(34.,420.,w);
 vec3 fa=normalize(uFa.xyz-vW), em=uEm.xyz-vW; float el=length(em); em/=el;
 float sp=uFa.w*(pow(max(0.,dot(v,fa)),sh)*(1.3+5.*w)+.022*pow(max(0.,dot(v,fa)),9.))+uEm.w*pow(max(0.,dot(v,em)),mix(22.,150.,w))*mix(2.2,1.6,w)/(1.+el*.05);
 float al=.10+.16*t0*t1*2.; al*=mix(1.,.6,rim);
 float c=mix(al*lit(vW,m,.12)*3.,.004,w)+fr*gl*s*1.25+(fr*.8+.03)*gl*sp;
 gl_FragColor=vec4(vec3(fogged(c,vW)),1.); }`,
        {},
        'attribute float wet; varying float vH; ' + VERT.replace('vL=position;', 'vL=position; vH=wet;'),
      ),
    );
  }
  // posts, wire, and what else is left standing. One mesh
  wood() {
    const p = [],
      n = [],
      R = this.R,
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
        k = 7,
        at = (t) => V(x + l * h * t + (big ? 0.12 * Math.sin(t * 5 + x) : 0.012 * Math.sin(t * 9 + x)), y + (h + 0.25) * t, z - a * h * t);
      pipe(Array.from({ length: k + 1 }, (_, i) => at(i / k)), (i) => (big ? 0.2 * (1 - (0.6 * i) / k) : 0.052), big ? 7 : 9, 0, big ? 0.7 : 0.17);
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
      g,
      this.mat(`void main(){ vec3 e=vW-cameraPosition; float l=length(e); e/=l; vec3 n=normalize(vN); float g=texture2D(uN,vec2((vW.x+vW.z)*3.,vW.y*.35)).g, k=texture2D(uN,vec2((vW.x-vW.z)*9.,vW.y*.8)).r;
 float ed=pow(1.-abs(dot(n,e)),3.); vec3 v=reflect(e,normalize(n+vec3(g-.5,0.,k-.5)*.9)); v.y=abs(v.y);
 float c=(.05+.14*g*k*2.)*lit(vW,n,.15)*2.4+ed*band(normalize(vec3(e.x+n.x*.45,.05,e.z)))*(.35+.7*k)+.10*uFa.w*pow(max(0.,dot(v,normalize(uFa.xyz-vW))),14.);
 gl_FragColor=vec4(vec3(fogged(c,vW)),1.); }`, { side: T.DoubleSide }),
    );
  }
  // the tank that burned, with its smoke and what still glows in it
  wreck() {
    const [x, z, yaw] = this.P.wreck,
      a = new Kit(),
      b = new Kit();
    tank(a, b);
    const G = new T.BufferGeometry(),
      A = new T.Matrix4().makeRotationFromEuler(new T.Euler(0.02, yaw, 0.075, 'YXZ')).setPosition(x, this.h(x, z) - 0.32, z),
      B = A.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(0.13, 0.5, -0.1, 'YXZ')).setPosition(-0.12, 1.47, 0.1)),
      p = [],
      n = [],
      q = V(0, 0, 0);
    for (const [k, m] of [[a, A], [b, B]]) {
      for (let i = 0; i < k.p.length; i += 3) {
        if (k === b && Math.max(k.p[i - (i % 9) + 1], k.p[i - (i % 9) + 4], k.p[i - (i % 9) + 7]) > ROOF) continue;
        p.push(...q.set(k.p[i], k.p[i + 1], k.p[i + 2]).applyMatrix4(m).toArray());
        n.push(...q.set(k.n[i], k.n[i + 1], k.n[i + 2]).transformDirection(m).toArray());
      }
    }
    this.tris = p.length / 9;
    G.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    G.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    this.add(G, this.mat(`void main(){ vec3 e=normalize(vW-cameraPosition), n=normalize(vN); float g=texture2D(uN,vW.xy*.7).r; float ed=pow(1.-abs(dot(n,e)),3.);
 float c=.10*g*lit(vW,n,.1)*2.+(.4*ed+.35*max(0.,n.y)*g)*haze(e)+.06*uFa.w*max(0.,n.y); gl_FragColor=vec4(vec3(fogged(c,vW)),1.); }`));
    const at = V(-0.1, 1.55, -1.1).applyMatrix4(A);
    this.em = at;
    this.u.uEm.value.set(at.x, at.y + 0.15, at.z + 0.6, 1);
    // smoke: one sheet that stands still, and the noise in it that rises. uS: its middle at the ground
    const s = new T.PlaneGeometry(26, 26);
    s.translate(at.x + 5.4, at.y + 12.2, at.z - 0.4);
    this.smoke = this.add(s, this.mat(`void main(){ vec2 q=vec2(vW.x-uEm.x,vW.y-uEm.y+.1); float y=max(0.,q.y), bend=y*.10+y*y*.020, w=.24+y*.17+y*y*.006, x=(q.x-bend)/w;
 vec2 s=vec2((q.x-bend)*.055/(.45+y*.05),y*.034-uT*.012); float a=texture2D(uN,s+.13).r, b=texture2D(uN,s*2.7-vec2(0.,uT*.017)).g; x+=(a-.5)*2.4; float d=exp(-x*x*1.2)*smoothstep(-.05,.5,q.y)*smoothstep(21.,7.,y);
 d*=smoothstep(.22,.62,a*.6+b*.55-.08*x); vec3 e=normalize(vW-cameraPosition); float side=smoothstep(-.8,1.,x+(b-.5)*2.);
 float c=haze(e)*(.10+.30*side*b)+uEm.w*.9*exp(-y*1.15)*(.3+b)+uFa.w*.09*(.4+b)+uFl.y*.13*side; gl_FragColor=vec4(vec3(c),d*.93); }`, { transparent: true, depthWrite: false }), 2);
    // what glows, and the light round it
    const g = new T.PlaneGeometry(9, 6);
    g.translate(at.x, at.y + 0.5, at.z + 2.3);
    this.add(g, this.mat(`void main(){ vec2 q=vec2(vW.x-uEm.x,vW.y-uEm.y+.12); float f=texture2D(uN,vec2(q.x*.35,q.y*.3-uT*.13)).g, r=length(q*vec2(.8,1.25)); float c=uEm.w*(.75*exp(-sq(q.x*1.5)-sq((q.y-.1*f)*6.))*(.25+f)+.30*exp(-r*2.2)+.07*exp(-r*.9)); gl_FragColor=vec4(vec3(c*.8*smoothstep(3.,1.8,r)*(.12+.88*smoothstep(-.45,.08,q.y))),1.); }`, { transparent: true, depthWrite: false, blending: T.AdditiveBlending }), 3);
  }
  goggles() {
    const [x, z, yaw, pitch, roll] = this.P.gog,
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
    put(round(0.083, 0.043, 0.02, 0.012, 20, 10, 6), 1, move(0, 0.004, -0.044)); // the foam against the face
    for (const s of [-1, 1]) put(round(0.008, 0.021, 0.02, 0.006, 6, 6, 6, 0), 0, move(s * 0.095, 0, -0.026, s * 0.35));
    put(round(0.022, 0.004, 0.009, 0.003, 8, 4, 6, 0), 1, move(0, 0.0515, 0));
    // the glass: a sheet in a frame
    const L = new T.PlaneGeometry(0.16, 0.074, 24, 1),
      la = L.attributes.position;
    for (let i = 0; i < la.count; i++) la.setZ(i, 0.0346 - la.getX(i) ** 2 * 1.6), L.attributes.normal.setXYZ(i, la.getX(i) * 3.2, 0, 1);
    put(L, 2);
    const y = this.h(x, z),
      m = new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')).setPosition(x, y + 0.036, z);
    // the strap, out to the sides and down in the mud. Along the ground, so it is made in the world and brought back
    const turn = new T.Matrix4().extractRotation(m),
      inv = m.clone().invert(),
      strap = (pts, w) => {
        const c = new T.CatmullRomCurve3(pts),
          N = 60,
          P0 = [], N0 = [], I0 = [];
        for (let i = 0; i <= N; i++) {
          const o = c.getPoint(i / N), d = c.getTangent(i / N), up = V(0, 1, 0).applyMatrix4(turn).add(V(0, 0, 0.35)).normalize(), side = up.clone().addScaledVector(d, -up.dot(d)).normalize(), nn = d.clone().cross(side).normalize();
          if (nn.z * (i > 9 && i < 51 ? 1 : -1) < 0) nn.negate();
          for (const e of [-1, 0, 1]) { const q = o.clone().addScaledVector(side, e * w);  P0.push(...q.addScaledVector(nn, e ? 0 : 0.0018).applyMatrix4(inv).toArray()); N0.push(...nn.clone().addScaledVector(side, e * 0.5).normalize().transformDirection(inv).toArray()); }
          if (i) for (const e of [0, 1]) { const a = (i - 1) * 3 + e, b = i * 3 + e; I0.push(a, a + 1, b + 1, a, b + 1, b); }
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(P0, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(N0, 3));
        g.setIndex(I0);
        put(g, 3);
      };
    const w = (a, b, c) => V(a, b, c).applyMatrix4(m),
      _ = 0;
    strap([w(0.099, 0, -0.03), w(0.122, 0.006, -0.085), w(0.112, 0.055, -0.135), w(0.05, 0.098, -0.165), w(-0.028, 0.096, -0.16), w(-0.098, 0.05, -0.13), w(-0.118, 0.004, -0.09), w(-0.099, 0, -0.03)], 0.014);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    g.setAttribute('kind', new T.Float32BufferAttribute(kd, 1));
    g.setIndex(ix);
    this.name = handwritten('MAGPIE');
    this.u.uNm = { value: this.name };
    const o = (this.gog = this.add(g, this.mat(`varying float vK; uniform sampler2D uNm;
float h2(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.2)))*43758.5); }
vec3 drop(vec2 p,float s,float many){ p*=s; vec2 i=floor(p), f=fract(p)-.5; float r=h2(i), k=.13+.25*h2(i+7.); vec2 c=(vec2(h2(i+3.),h2(i+5.))-.5)*(1.-2.*k), d=(f-c)/k; d.y*=.8; float l=dot(d,d); return r<many&&l<1.?vec3(d,1.-l):vec3(0.); }
void main(){ vec3 e=normalize(vW-cameraPosition), n=normalize(vN); if(dot(n,e)>0.) n=-n; float a=texture2D(uN,vL.xy*9.+vL.z*5.).r, b=texture2D(uN,vL.xy*31.+vL.zx*17.).g, al=.16, gl=.5, nm=0.;
 vec2 q=vK<1.5?vec2(vL.x+vL.z,vL.y+vL.z*.5):vL.xy; vec3 d=drop(q,150.,.5), d2=drop(q+.03,270.,.45); if(d.z<=0.) d=d2*.8;
 float mud=smoothstep(.0,.030,-.018-vL.y+(a-.5)*.055+(b-.5)*.02);
 if(vK>2.5){ al=.17+.10*step(.5,fract(vL.x*160.+vL.z*160.)); gl=.35; mud=smoothstep(.45,.62,a)*.8; d*=0.; }
 else if(vK>1.5){ al=.018; gl=1.; vec2 u=vec2((vL.x+.006)/.128,(vL.y-.002)/.047); u=mat2(.999,.045,-.045,.999)*u+.5; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) nm=texture2D(uNm,u).r;
  vec2 fr=abs(vL.xy)/vec2(.080,.037); float ed=max(fr.x,fr.y); if(ed>.965) al=.3;nm=max(nm,.42*texture2D(uNm,vec2(vL.x/.16+.5,vL.y/.074+.5)).g*(1.-mud*.7));}
 else if(vK>.5){ al=.05; gl=.1; }
 vec3 m=normalize(n+vec3(a-.5,b-.5,0.)*(vK>1.5&&vK<2.5?.03:.16)+vec3(d.xy*.75,0.)*step(.001,d.z)); vec3 v=reflect(e,m); float up=v.y; v.y=abs(v.y);
 al=mix(al,.085,mud); gl=mix(gl,.4,mud); float f=.04+.96*pow(1.-clamp(-dot(m,e),0.,1.),4.6);
 // the open sky behind the camera, faint: it is what the name is read by
 float sk=band(v)*(up>0.?1.:.35)+.055*smoothstep(-.1,.9,up)*(v.z>0.?1.:.4);
 float c=al*(lit(vW,m,.3)*2.+.085*(.45+.55*m.y)+.06*max(0.,m.z)+uFl.y*.07)+gl*f*sk*(vK>1.5&&vK<2.5?.6:1.3)+gl*.07*sk+.55*pow(1.-clamp(-dot(n,e),0.,1.),2.6)*haze(vec3(e.x,.02,-1.))*smoothstep(.0,.7,n.y)*step(vK,1.5)*(1.-mud)+.5*step(2.5,vK)*max(0.,n.y+.25)*haze(vec3(e.x,.02,-1.))+gl*uFa.w*(.5*pow(max(0.,dot(v,normalize(uFa.xyz-vW))),40.)+.02*max(0.,m.y));
 c=mix(c,(.16+.07*b)*(.55+.5*max(0.,m.z)+uFa.w*.8+uFl.y*1.2),nm*.92);
 c*=1.-.55*smoothstep(.012,-.03,vW.y-${(y - 0.004).toFixed(4)})*(1.-mud*.4);
 gl_FragColor=vec4(vec3(c),1.); }`, { side: T.DoubleSide }, 'attribute float kind; varying float vK; ' + VERT.replace('vL=position;', 'vL=position; vK=kind;'))));
    o.matrixAutoUpdate = false;
    o.matrix.copy(m);
    this.u.uGo.value.copy(inv);
  }
  rain() {
    const N = 900,
      g = new T.InstancedBufferGeometry(),
      R = this.R;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setAttribute('at', new T.InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, () => R()), 4));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = N;
    this.drops = this.add(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec4 at; uniform float uT; varying float vA; varying vec2 vQ; varying vec3 vW; void main(){ float z=.7+15.*at.z*at.z, sp=7.+2.5*at.w, H=.7*z+1.2; vec3 p=vec3((at.x-.5)*1.3*z,cameraPosition.y-H*.5+mod(at.y*H*7.-uT*sp,H),-z); vec3 v=normalize(vec3(-.09,-1.,.03)); p.x+=v.x/v.y*p.y;
 float w=max(.0006,z*.00042); vA=.55*(.35+.65*at.w)*min(1.,.0010/w*1.4); vQ=position.xy; p-=v*position.y*sp*.022; p.x+=position.x*w; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: LIGHT + 'varying float vA; varying vec2 vQ; varying vec3 vW; void main(){ vec3 e=normalize(vW-cameraPosition); float a=1.-abs(vQ.x); gl_FragColor=vec4(vec3((haze(e)*.55+.012+uFa.w*.09+uFl.y*.05)*vA*a*sin(vQ.y*3.14)),1.); }' }), 4);
  }
  flare() {
    const g = new T.PlaneGeometry(2, 2);
    this.star = this.add(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'varying vec2 q; uniform vec4 uFa; void main(){ q=position.xy; vec4 p=viewMatrix*vec4(uFa.xyz,1.); p.xy+=q*5.*step(.001,uFa.w); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec2 q; uniform vec4 uFa; void main(){ float r=length(q); gl_FragColor=vec4(vec3(uFa.w*(14.*smoothstep(.085,.045,r)+1.5*exp(-r*9.)+.35*exp(-r*3.)*smoothstep(1.,.5,r))),1.); }' }), 3);
  }
  // one moment, for a picture
  still(k) {
    const u = this.u;
    u.uT.value = 31.7;
    u.uEm.value.w = 0.9;
    u.uFl.value.set(this.P.glow + 0.22, k === 'flash' ? 0.6 : 0);
    u.uFa.value.w = 0;
    if (k === 'flare') u.uFa.value.set(...this.P === POSE.A ? [18.4, 9.6, -62] : [19.5, 7.6, -62], 0.75);
  }
  // the horizon stands at the same height in the picture whatever shape the window has
  aim(diag, dim) {
    this.cam.rotation.x = -Math.atan(this.P.up * Math.tan(diag) * dim.y);
  }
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
    const nar = ch === 'I' ? 0.16 : ch === 'M' ? 0.84 : 0.68, x0 = cw * pen + (R() - 0.5) * 6, y0 = h * 0.17 + (R() - 0.5) * h * 0.1, sx = cw * nar * (0.95 + R() * 0.15), sy = h * (0.6 + R() * 0.09), tl = (R() - 0.5) * 0.12, k = 15;
    pen += adv[i];
    for (const s of L[ch]) for (let j = 1; j < s.length; j++) for (let q = 0; q < 40; q++) for (let d = 0; d < 4; d++) {
      const t = q / 40, x = lerp(s[j - 1][0], s[j][0], t), y = lerp(s[j - 1][1], s[j][1], t);
      g.globalAlpha = 0.4 + 0.5 * R();
      g.beginPath();
      g.arc(x0 + x * sx + (y - 0.5) * tl * sy + (R() - 0.5) * k * 0.6, y0 + y * sy + (R() - 0.5) * k * 0.6, k * (0.2 + 0.26 * R()), 0, 7);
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
