// The town in The Last Bus: about ninety houses, a church, a market hall, a school, a petrol station and a depot. Made from code the
// first time the mission starts, and kept. Everything is one material in sixteen pieces. The houses are placed by the streets in
// townmap.js, and never where the bus has to get past, so what the map says is what the bus can do.
// What looks open is open: glass, shutters and doors are shut, and everything you can see through has no collider in it.
import * as T from 'three';
import { husk } from '../armor.js';
import { clamp, lerp, rng, noise, sharedNoise } from '../util.js';
import { CX, CZ, HALF, NODES, STREETS, SQUARE, BUS, sweep } from './townmap.js';

// ---- the surface ----
export const K = { plain: 0, plaster: 1, metal: 5, brick: 6, plank: 9, tile: 10, ground: 11, glass: 12, lit: 13, sign: 14, cloth: 15, stone: 16 };
const uni = { uLit: { value: 1 }, uHome: { value: 0 }, uSunC: { value: new T.Color(1, 0.6, 0.3) }, uSunD: { value: new T.Vector3(0, 0.2, 1) }, uSkyC: { value: new T.Color(0.4, 0.45, 0.55) }, uSign: { value: null }, uWarm: { value: Array.from({ length: 8 }, () => new T.Vector4(0, -99, 0, 0)) }, uLift: { value: 1 } };
export const townLight = uni;
function townMat() {
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uN = { value: sharedNoise() };
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 q; varying vec4 vQ; varying vec3 vP; varying vec3 vG;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vQ=q; vP=position; vG=normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec4 vQ; varying vec3 vP; varying vec3 vG; uniform sampler2D uN,uSign; uniform float uLit,uLift,uHome; uniform vec4 uWarm[8]; uniform vec3 uSunC,uSunD,uSkyC;
float h21(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*437.58); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec2 pq=vQ.xy; float k=floor(vQ.z+.5); vec3 C=diffuseColor.rgb, E=vec3(0.);
 vec2 wq=abs(vG.y)>.7?vP.xz:vec2(vP.x+vP.z,vP.y);
 float n1=texture2D(uN,wq*.043+.37).r, n2=texture2D(uN,wq*.31).r, n3=texture2D(uN,wq*1.3).g, n4=texture2D(uN,vec2(wq.x*.29,wq.y*.035)).r;
 float w=n1*.5+n2*.5, vd=length(vViewPosition), near=1.-smoothstep(20.,70.,vd);
 if(k==1.){ // old plaster: damp from the ground, runs under the sills, and brick where it has come off
  float low=1.-smoothstep(.2,1.9+n1*1.6,pq.y), off=smoothstep(.615,.635,w+low*.055);
  vec2 b=vec2(pq.x/.26,pq.y/.085); b.x+=.5*mod(floor(b.y),2.); vec2 f=fract(b); float fd=clamp(1.3-fwidth(b.y)*2.,0.,1.);
  vec3 bc=vec3(.25,.125,.08)*(.7+.6*h21(floor(b))); bc=mix(bc,vec3(.27,.245,.2),(1.-smoothstep(.0,.14,min(f.x*2.6,f.y)))*fd*.8);
  float rim=smoothstep(.585,.618,w+low*.055)*(1.-off); C*=1.-.34*low*(.5+n2); C*=1.-.3*smoothstep(.5,.72,n4); C*=.82+.36*n2; C=mix(C,C*1.25+.03,rim*.6); C=mix(C,bc,off);
  float so=smoothstep(.6,.78,n1*.75+n4*.35)*smoothstep(1.5,3.2,pq.y); C*=1.-.62*so; vec2 pk=floor(wq*2.6); float ph=h21(pk+3.), pd=length(fract(wq*2.6)-.3-.4*vec2(ph,fract(ph*7.3))); C=mix(C,C*(.3+.55*smoothstep(.03,.1,pd)),step(.94,ph)*step(.5,n1)*(1.-smoothstep(.08,.12,pd))*near); }
 else if(k==6.){ vec2 b=vec2(pq.x/.26,pq.y/.085); b.x+=.5*mod(floor(b.y),2.); vec2 f=fract(b); float fd=clamp(1.3-fwidth(b.y)*2.,0.,1.);
  C*=.72+.56*h21(floor(b)); C=mix(C,vec3(.3,.27,.22),(1.-smoothstep(.0,.14,min(f.x*2.6,f.y)))*fd*.75); C*=.75+.5*n1; }
 else if(k==16.){ vec2 b=vec2(pq.x/.8,pq.y/.4); b.x+=.5*mod(floor(b.y),2.); vec2 f=fract(b); float fd=clamp(1.4-fwidth(b.y)*2.,0.,1.);
  C*=.82+.32*h21(floor(b)); C*=1.-.45*(1.-smoothstep(.0,.05,min(f.x*2.,f.y)))*fd; C*=.7+.4*n2+.25*n3; C*=1.-.25*smoothstep(.5,.72,n4); }
 else if(k==10.){ // clay tiles in rows, no two of the same fire
  vec2 b=vec2(pq.x/.24,pq.y/.34); vec2 c=floor(b),f=fract(b); float fd=clamp(1.5-fwidth(b.y)*1.7,0.,1.);
  float r=h21(c); vec3 t=C*(.72+.55*r); t=mix(t,t*vec3(.72,.76,.8),step(.86,h21(c+7.)));
  float round=sin(f.x*3.1416); t*=mix(1.,(.62+.5*round)*(.55+.5*smoothstep(.0,.2,f.y)),fd); C=mix(t,t*vec3(.62,.66,.5),smoothstep(.5,.7,w)*.75); C*=.8+.4*n1;
  float gone=smoothstep(.69,.7,texture2D(uN,wq*.09+.11).r*.8+n3*.2+(r-.5)*.1); C=mix(C,mix(vec3(.02,.017,.014),vec3(.13,.09,.06),step(.62,fract(pq.y/.68))),gone); }
 else if(k==9.){ float a=pq.x/.17; C*=.75+.4*h21(vec2(floor(a),3.)); C*=1.-.6*(1.-smoothstep(.03,.1,fract(a)))*clamp(1.4-fwidth(a)*2.,0.,1.); C*=.75+.5*n4; }
 else if(k==5.){ C*=.86+.2*sin(pq.x*34.)*clamp(1.6-fwidth(pq.x)*16.,0.,1.); C=mix(C,vec3(.16,.08,.05),smoothstep(.52,.68,w*.6+n4*.4)*.8); C*=.75+.5*n2; }
 else if(k==11.){ // pq.x: how much it is paved, pq.y: 0 asphalt, 1 cobbles
  vec2 g=vP.xz; vec2 a=vec2(g.x*.94+g.y*.34,g.y*.94-g.x*.34); float ro=floor(a.y/.13); vec2 b=vec2(a.x/.16+.5*mod(ro,2.)+.3*h21(vec2(ro,1.)),a.y/.13); vec2 f=abs(fract(b)-.5);
  float fd=clamp(1.5-fwidth(b.y)*1.6,0.,1.), gap=smoothstep(.33,.5,max(f.x,f.y)); float g0=texture2D(uN,g*.043+.37).r, g1=texture2D(uN,g*.21).r, g2=texture2D(uN,g*1.1).g;
  vec3 cob=vec3(.2,.178,.15)*(.72+.55*h21(floor(b)))*(1.-.62*gap*fd)*(.75+.5*g1);
  vec3 asp=vec3(.108,.1,.09)*(.7+.35*g0+.45*g2); float cr=smoothstep(.012,.0,abs(g1-.5))*near; asp*=1.-.5*cr; asp=mix(asp,vec3(.075,.074,.075),smoothstep(.56,.575,texture2D(uN,g*.028+.6).r));
  vec3 dirt=mix(vec3(.175,.14,.095),vec3(.085,.1,.042),smoothstep(.42,.6,g0*.5+g1*.5))*(.65+.7*g2);
  float p=smoothstep(.34,.66,pq.x+(g1-.5)*.55); C=mix(dirt,mix(asp,cob,smoothstep(.4,.6,pq.y+(g1-.5)*.3)),p)*C; C=mix(C,vec3(.17,.145,.11),smoothstep(.55,.75,g0*.6+g2*.4)*.4); }
 else if(k==14.){ vec4 t=texture2D(uSign,pq); C=t.rgb*(.72+.45*n2); C=mix(C,vec3(.17,.11,.07),smoothstep(.6,.72,w)*.7); }
 else if(k==15.){ C*=.86+.28*n2; C*=.92+.08*sin(pq.x*9.+n1*6.); }
 else if(k==12.||k==13.){ // a room behind dirty glass, and the evening in it
  vec3 V=normalize(cameraPosition-vP), N=normalize(vG), Rf=reflect(-V,N); float fr=.05+.95*pow(1.-clamp(dot(V,N),0.,1.),4.); vec2 id=floor(vP.xz*.7+vP.y*.31); float r=h21(floor(vec2(vQ.w*997.,1.)));
  vec3 in0=vec3(.018,.019,.021); float cur=step(.42,h21(vec2(floor(pq.x*.5),floor(pq.y*.3)))); in0=mix(in0,vec3(.1,.09,.075)*(.7+.3*sin(pq.x*40.)),cur*step(.5,fract(pq.x*.5+.25))*.6);
  float up=smoothstep(-.05,.35,Rf.y+(n2-.5)*.06); vec3 sky=mix(vec3(.05,.047,.045),uSkyC,up); float sd=max(dot(Rf,uSunD),0.); sky+=uSunC*(pow(sd,14.)*.5+pow(sd,160.)*5.);
  E=sky*fr*(.7+.3*n2)*1.0; C=in0*(1.-fr);
  if(k==12.&&r<uHome) E+=vec3(1.05,.5,.16)*(.35+.65*fract(r*37.))*(1.-.5*cur*step(.5,fract(pq.x*.5+.25))); // somebody is at home. Only in the opening
  if(k==13.){ vec2 f=fract(pq*vec2(.6,.5)); E+=vec3(1.5,.82,.32)*uLit*(.45+.55*smoothstep(1.2,.1,length(f-.5)*1.6))*(.8+.2*step(.5,fract(pq.x*1.1))); } }
 else C*=.7+.35*n2+.3*n3;
 diffuseColor.rgb=C;`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=E;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n float ao=(k==12.||k==13.)?1.:clamp(vQ.w,0.,1.); reflectedLight.indirectDiffuse*=ao;\n if(k!=12.&&k!=13.){ vec3 N1=normalize(vG); // light that comes down between the roofs and back up from the street, and what the lamps give\n  reflectedLight.indirectDiffuse+=diffuseColor.rgb*ao*uLift*mix(vec3(.115,.098,.088),vec3(.07,.078,.1),clamp(N1.y,0.,1.));\n  for(int i=0;i<8;i++){ vec3 d=uWarm[i].xyz-vP; float r2=dot(d,d); if(r2<240.) reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.55,.2)*uWarm[i].w*(1.-r2/240.)*(.35+.65*max(0.,dot(N1,d)/sqrt(r2+.01)))/(1.+r2*.09); } } reflectedLight.directDiffuse*=mix(1.,smoothstep(.1,.45,ao),.6);');
  };
  m.customProgramCacheKey = () => 'town';
  return m;
}

// ---- the signs: one picture with all of them. Words nobody has used ----
const SIGNS = [
  ['BAKERY', '#7d2f24', '#eadfc2'], ['PHARMACY', '#1f5a3c', '#e8efe2'], ['ORLO & SONS', '#23384f', '#e6d9b0'], ['SHOES', '#4b2f22', '#f0e3c8'],
  ['MARKET HALL', '#d8ccae', '#4a2a20'], ['CAFE LINNET', '#5d1f2b', '#f1dfb8'], ['BOOKS', '#2d4a3e', '#f0e6cc'], ['RADIO REPAIR', '#c8a13a', '#2a2118'],
  ['TOWN BUS', '#1d3f63', '#f2eee2'], ['BUTCHER', '#f0e8da', '#8c2420'], ['HOTEL VESK', '#2b2b30', '#e2c67a'], ['FUEL', '#b5392a', '#f6f1e4'],
  ['TAILOR', '#5a5140', '#f0e8d2'], ['SCHOOL', '#c9bfa6', '#30383c'], ['POST', '#b8862b', '#1d1a14'], ['HEIGHT 2.5 M', '#d8d2c0', '#7c2018'],
];
const TRADES = ['BAKERY', 'PHARMACY', 'ORLO & SONS', 'SHOES', 'CAFE LINNET', 'BOOKS', 'RADIO REPAIR', 'BUTCHER', 'TAILOR', 'POST'];
function signs() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d');
  SIGNS.forEach(([t, bg, fg], i) => {
    const x = (i % 2) * 512,
      y = ((i / 2) | 0) * 128;
    g.fillStyle = bg;
    g.fillRect(x, y, 512, 128);
    g.strokeStyle = fg;
    g.lineWidth = 5;
    g.strokeRect(x + 12, y + 12, 488, 104);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 ${t.length > 9 ? 58 : 72}px Georgia, serif`;
    g.fillText(t, x + 256, y + 68, 450);
  });
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const signUV = (n) => {
  const i = Math.max(0, SIGNS.findIndex((s) => s[0] === n)),
    x = (i % 2) * 0.5,
    y = 1 - (((i / 2) | 0) + 1) * 0.125;
  return [x + 0.004, y + 0.004, x + 0.496, y + 0.121];
};

// ---- corners ----
const VN = 13,
  tmp = new T.Color(),
  CC = new Map(),
  rgb = (h) => {
    let c = CC.get(h);
    if (!c) tmp.set(h), CC.set(h, (c = [tmp.r, tmp.g, tmp.b]));
    return c;
  };
class Buf {
  constructor() {
    this.a = new Float32Array(VN * 8192);
    this.i = [];
    this.n = 0;
  }
  v(p, n, c, u, w, k, ao) {
    if ((this.n + 1) * VN > this.a.length) {
      const b = new Float32Array(this.a.length * 2);
      b.set(this.a);
      this.a = b;
    }
    this.a.set([p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], u, w, k, ao], this.n * VN);
    return this.n++;
  }
  mesh(mat, shadow) {
    const g = new T.BufferGeometry(),
      b = new T.InterleavedBuffer(this.a.slice(0, this.n * VN), VN);
    ['position', 'normal', 'color', 'q'].forEach((k, i) => g.setAttribute(k, new T.InterleavedBufferAttribute(b, i === 3 ? 4 : 3, i * 3)));
    g.setIndex(new T.BufferAttribute(this.n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    g.computeBoundingSphere();
    g.keep = true;
    const m = new T.Mesh(g, mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    return m;
  }
}

const M = 2; // squares per metre in the map of what is taken
const N2 = HALF * 2 * M;
const FREE = 0,
  ROAD = 1,
  WAY = 2,
  HOUSE = 3;
const WALLS = ['#9f9379', '#978d79', '#a59b85', '#93806c', '#8c8a80', '#9c8a72', '#838678', '#958479', '#aca28c', '#827a6c', '#a08f6c'],
  ROOFS = ['#6b4434', '#633f32', '#734a38', '#5a3d33', '#6b4b3c', '#503d37', '#464443'],
  WOODS = ['#3f4a42', '#4a3d31', '#5a6361', '#5b4535', '#3a4146', '#55533f', '#583430'],
  TRIM = ['#c4b99f', '#b5ab95', '#a89d88'];
const TAU = Math.PI * 2;

export class Town {
  constructor(W) {
    this.W = W;
    this.R = rng(2207);
    this.cols = [];
    this.chunk = [...Array(16)].map(() => new Buf());
    this.soft = [...Array(4)].map(() => new Buf()); // thin things: no shadow
    this.houses = [];
    this.at = {}; // places the mission needs, in world coordinates
    this.lamps = [];
    this.shops = [];
    this.busy = new Uint8Array(N2 * N2);
    this.grid();
    this.roads();
    this.special();
    this.grow();
    this.yards();
    this.street();
    this.finish();
  }
  rr(a, b) {
    return a + this.R() * (b - a);
  }
  pick(l) {
    return l[(this.R() * l.length) | 0];
  }
  // ---- the ground: the land as it is, a hand higher, and no craters ----
  grid() {
    const n = (this.gn = 104),
      s = (this.gs = (HALF * 2) / n);
    this.gy = new Float32Array((n + 1) * (n + 1));
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const u = i * s - HALF,
          v = j * s - HALF,
          e = Math.min(HALF - Math.abs(u), HALF - Math.abs(v));
        this.gy[j * (n + 1) + i] = this.W.base(CX + u, CZ + v) + lerp(-0.25, 0.3, clamp(e / 9, 0, 1));
      }
  }
  // exactly the triangles that are drawn
  floor(u, v) {
    const n = this.gn,
      a = clamp((u + HALF) / this.gs, 0, n - 1e-4),
      b = clamp((v + HALF) / this.gs, 0, n - 1e-4),
      i = a | 0,
      j = b | 0,
      f = a - i,
      g = b - j,
      q = j * (n + 1) + i,
      Y = this.gy,
      A = Y[q],
      B = Y[q + 1],
      C = Y[q + n + 1],
      D = Y[q + n + 2];
    return f + g < 1 ? A + (B - A) * f + (C - A) * g : D + (C - D) * (1 - f) + (B - D) * (1 - g);
  }
  // ---- what is taken ----
  cell(u, v) {
    const i = Math.floor((u + HALF) * M),
      j = Math.floor((v + HALF) * M);
    return i < 0 || j < 0 || i >= N2 || j >= N2 ? -1 : j * N2 + i;
  }
  disc(u, v, r, k) {
    for (let a = -r; a <= r; a += 0.5) for (let b = -r; b <= r; b += 0.5) if (a * a + b * b <= r * r) this.put(u + a, v + b, k);
  }
  put(u, v, k) {
    const c = this.cell(u, v);
    if (c >= 0 && this.busy[c] < k) this.busy[c] = k;
  }
  // every half metre of a turned rectangle
  each(u, v, w, d, yaw, fn) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (let a = -w / 2; a <= w / 2 + 0.01; a += Math.min(0.45, w / 4)) for (let b = -d / 2; b <= d / 2 + 0.01; b += Math.min(0.45, d / 4)) if (fn(u + a * c + b * s, v - a * s + b * c) === false) return false;
    return true;
  }
  fits(u, v, w, d, yaw, max = FREE) {
    return this.each(u, v, w, d, yaw, (a, b) => {
      const c = this.cell(a, b);
      return c >= 0 && this.busy[c] <= max && Math.max(Math.abs(a), Math.abs(b)) < HALF - 9;
    });
  }
  roads() {
    const pave = (this.pave = new Float32Array(N2 * N2));
    this.cob = new Float32Array(N2 * N2);
    for (const s of Object.values(STREETS))
      for (let i = 1; i < s.pts.length; i++) {
        const [a, b] = [s.pts[i - 1], s.pts[i]],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let d = 0; d <= l; d += 0.5) {
          const u = lerp(a[0], b[0], d / l),
            v = lerp(a[1], b[1], d / l);
          if (Math.abs(v) > HALF + 5) continue;
          this.disc(u, v, s.w / 2, ROAD);
          const cob = /tanner|sq|market|hall|arch/.test(s.id) ? 1 : 0;
          for (let x = -s.w / 2 - 1; x <= s.w / 2 + 1; x += 0.5)
            for (let y = -s.w / 2 - 1; y <= s.w / 2 + 1; y += 0.5) {
              const c = this.cell(u + x, v + y);
              if (c < 0) continue;
              pave[c] = Math.max(pave[c], clamp(s.w / 2 + 0.7 - Math.hypot(x, y), 0, 1) * (s.id === 'out' ? 0.75 : 1));
              if (cob) this.cob[c] = 1;
            }
        }
      }
    const q = SQUARE;
    for (let u = q.u0; u <= q.u1; u += 0.5) for (let v = q.v0; v <= q.v1; v += 0.5) this.put(u, v, ROAD), (pave[this.cell(u, v)] = this.cob[this.cell(u, v)] = 1);
    // everywhere the bus can swing, and half a metre more
    sweep((p) => {
      const c = Math.cos(p.yaw),
        s = Math.sin(p.yaw);
      for (let a = -BUS.W / 2 - 0.55; a <= BUS.W / 2 + 0.56; a += 0.45) for (let b = -BUS.L / 2 - 0.5; b <= BUS.L / 2 + 0.5; b += 0.45) this.put(p.u + a * c + b * s, p.v - a * s + b * c, WAY);
    });
    for (const t of this.trees()) this.disc(t.x - CX, t.z - CZ, 2.4, WAY);
  }
  trees() {
    const l = new Set();
    for (let u = -HALF; u < HALF; u += 8) for (let v = -HALF; v < HALF; v += 8) for (const t of this.W.trunks.get(CX + u, CZ + v) || []) if (Math.abs(t.x - CX) < HALF && Math.abs(t.z - CZ) < HALF) l.add(t);
    return [...l];
  }

  // ---- drawing in a turned frame ----
  frame(u, v, yaw, y) {
    this.f = { u, v, c: Math.cos(yaw), s: Math.sin(yaw), yaw, y: y ?? this.floor(u, v) };
    this.b = this.chunk[clamp(Math.floor(((u + HALF) / HALF / 2) * 4), 0, 3) + 4 * clamp(Math.floor(((v + HALF) / HALF / 2) * 4), 0, 3)];
    this.big = this.b;
    this.thin = this.soft[(u > 0 ? 1 : 0) + (v > 0 ? 2 : 0)];
    return this.f;
  }
  w(x, y, z) {
    const f = this.f;
    return [CX + f.u + x * f.c + z * f.s, f.y + y, CZ + f.v - x * f.s + z * f.c];
  }
  quad(a, b, c, d, col, k = 0, uv) {
    const A = this.w(...a),
      B = this.w(...b),
      C = this.w(...c),
      D = this.w(...d),
      e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
      g = [D[0] - A[0], D[1] - A[1], D[2] - A[2]],
      n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]],
      l = Math.hypot(...n) || 1;
    n[0] /= l;
    n[1] /= l;
    n[2] /= l;
    const E = Math.hypot(...e),
      G = Math.hypot(...g),
      u = uv || [0, 0, E, 0, E, G, 0, G],
      o = this.b,
      h = typeof col === 'string' ? rgb(col) : col,
      i = o.v(A, n, h, u[0], u[1], k, 1);
    o.v(B, n, h, u[2], u[3], k, 1);
    o.v(C, n, h, u[4], u[5], k, 1);
    o.v(D, n, h, u[6], u[7], k, 1);
    o.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(a, b, c, col, k = 0) {
    this.quad(a, b, c, c, col, k);
    this.b.i.length -= 3;
  }
  // middle of the bottom, sizes. yaw turns it in the frame
  box(x, y, z, w, h, d, col, k = 0, o = {}) {
    const c = Math.cos(o.yaw || 0),
      s = Math.sin(o.yaw || 0),
      t = o.lean || 0,
      P = (a, b, e) => {
        const X = a * w * 0.5 * (b ? o.top ?? 1 : 1),
          Z = e * d * 0.5 * (b ? o.top ?? 1 : 1) + b * h * t;
        return [x + X * c + Z * s, y + b * h, z - X * s + Z * c];
      };
    this.quad(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), col, k);
    this.quad(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), col, k);
    this.quad(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), col, k);
    this.quad(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), col, k);
    if (!o.notop) this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), o.cap || col, o.capk ?? k);
    if (o.under) this.quad(P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1), col, k);
    if (o.solid) this.solid(x, y, z, w, h, d, o.yaw || 0);
  }
  tube(x, y, z, r, h, col, k = 0, n = 10, r1 = r) {
    const P = (i, b) => [x + Math.cos((i / n) * TAU) * (b ? r1 : r), y + b * h, z - Math.sin((i / n) * TAU) * (b ? r1 : r)];
    for (let i = 0; i < n; i++) {
      this.quad(P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1), col, k);
      if (r1 > 0.01) this.tri(P(i, 1), P(i + 1, 1), [x, y + h, z], col, k);
    }
  }
  // a thin bar between two points
  bar(a, b, t, col, k = 0) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...d),
      up = Math.abs(d[1]) / l > 0.9 ? [1, 0, 0] : [0, 1, 0],
      x = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]],
      nm = (p) => ((l2) => p.map((v) => v / l2))(Math.hypot(...p)),
      s = nm(x(d, up)),
      r = nm(x(s, d)),
      P = (e, i, j) => e.map((v, m) => v + (s[m] * i + r[m] * j) * t);
    for (const [i, j, m, n] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) this.quad(P(a, m, n), P(a, i, j), P(b, i, j), P(b, m, n), col, k);
  }
  solid(x, y, z, w, h, d, yaw = 0) {
    const [a, b, c] = this.w(x, y, z),
      t = this.f.yaw + yaw,
      co = Math.cos(t),
      s = Math.sin(t),
      ex = (Math.abs(w * co) + Math.abs(d * s)) / 2 + 0.6,
      ez = (Math.abs(w * s) + Math.abs(d * co)) / 2 + 0.6;
    this.cols.push([{ x: a, z: c, y0: b, y1: b + h, hx: w / 2, hz: d / 2, c: co, s }, a - ex, a + ex, c - ez, c + ez]);
  }

  // ---- a wall with holes in it ----
  // o: [x, z] where it begins, seen from outside with the wall going to the right. dir: [x, z]. holes: { a, y, w, h, t }
  wall(o, dir, len, y0, y1, holes, col, k = K.plaster) {
    const n = [-dir[1], dir[0]], // out of the wall
      P = (a, y, e = 0) => [o[0] + dir[0] * a + n[0] * e, y, o[1] + dir[1] * a + n[1] * e];
    const X = [...new Set([0, len, ...holes.flatMap((q) => [q.a, q.a + q.w])])].sort((a, b) => a - b),
      Y = [...new Set([y0, y1, ...holes.flatMap((q) => [q.y, q.y + q.h])])].filter((y) => y >= y0 && y <= y1).sort((a, b) => a - b);
    for (let j = 0; j < Y.length - 1; j++) {
      const m = (Y[j] + Y[j + 1]) / 2;
      let from = null;
      for (let i = 0; i < X.length; i++) {
        const c = (X[i] + X[i + 1]) / 2,
          open = i === X.length - 1 || holes.some((q) => c > q.a && c < q.a + q.w && m > q.y && m < q.y + q.h);
        if (!open) from ??= X[i];
        else if (from !== null) {
          const e = X[i];
          this.quad(P(from, Y[j]), P(e, Y[j]), P(e, Y[j + 1]), P(from, Y[j + 1]), col, k, [from, Y[j], e, Y[j], e, Y[j + 1], from, Y[j + 1]]);
          from = null;
        }
      }
    }
    return P;
  }
  // what is in a hole: sides, glass, bars, sill, shutters
  hole(P, q, s) {
    const { a, y, w, h, t } = q,
      D = -0.2,
      b = a + w,
      e = y + h,
      flat = (a0, y0, a1, y1, out, col, k, uv) => this.quad(P(a0, y0, out), P(a1, y0, out), P(a1, y1, out), P(a0, y1, out), col, k, uv),
      slab = (a0, y0, a1, y1, o0, o1, col, k = 0) => {
        flat(a0, y0, a1, y1, o1, col, k);
        this.quad(P(a0, y1, o1), P(a1, y1, o1), P(a1, y1, o0), P(a0, y1, o0), col, k);
        this.quad(P(a0, y0, o0), P(a1, y0, o0), P(a1, y0, o1), P(a0, y0, o1), col, k);
        this.quad(P(a0, y0, o0), P(a0, y0, o1), P(a0, y1, o1), P(a0, y1, o0), col, k);
        this.quad(P(a1, y0, o1), P(a1, y0, o0), P(a1, y1, o0), P(a1, y1, o1), col, k);
      };
    // the sides of the hole
    this.quad(P(a, y), P(a, y, D), P(a, e, D), P(a, e), s.trim, 0);
    this.quad(P(b, y, D), P(b, y), P(b, e), P(b, e, D), s.trim, 0);
    this.quad(P(a, e, D), P(b, e, D), P(b, e, 0), P(a, e, 0), s.trim, 0);
    this.quad(P(a, y, 0), P(b, y, 0), P(b, y, D), P(a, y, D), s.trim, 0);
    if (t === 'door') {
      flat(a, y, b, e - 0.4, D + 0.03, s.wood, K.plank);
      flat(a, e - 0.4, b, e, D, '#ffffff', K.glass, [a, 0, b, 0, b, 0.4, a, 0.4]);
      slab(a, e - 0.45, b, e - 0.37, D, D + 0.08, s.wood);
      slab(a - 0.14, y, a, e + 0.14, 0, 0.05, s.trim);
      slab(b, y, b + 0.14, e + 0.14, 0, 0.05, s.trim);
      slab(a, e, b, e + 0.14, 0, 0.05, s.trim);
      slab(b - 0.22, y + 0.95, b - 0.14, y + 1.1, D + 0.03, D + 0.1, '#8a7a48');
      slab(a - 0.1, y - 0.6, b + 0.1, y, 0, 0.35, '#8b857a', K.stone);
      return;
    }
    if (t === 'roller') return flat(a, y, b, e, D + 0.05, s.wood, K.metal, [0, 0, 0, w, h, w, h, 0]);
    if (t === 'board') {
      flat(a, y, b, e, D, '#0c0c0c', 0);
      for (let i = 0; i * 0.3 < h - 0.1; i++) this.R() < 0.88 && slab(a - 0.05, y + i * 0.3 + 0.02, b + 0.05, Math.min(e, y + i * 0.3 + 0.27), 0, 0.04, '#8a7455', K.plank);
      return;
    }
    const shut = t === 'shut',
      lit = t === 'lit' && (this.litN = (this.litN || 0) + 1) % 3 === 1, // most people have left
      id = this.R();
    if (!shut) {
      const i = this.b.n;
      flat(a, y, b, e, D, '#ffffff', lit ? K.lit : K.glass, [a, y, b, y, b, e, a, e]);
      for (let j = i; j < this.b.n; j++) this.b.a[j * VN + 12] = id;
      const F = s.frame,
        f = 0.055,
        z = D + 0.05;
      const bars = (x0, y0, x1, y1) => flat(x0, y0, x1, y1, z, F, 0);
      bars(a, y, a + f, e);
      bars(b - f, y, b, e);
      bars(a + f, y, b - f, y + f);
      bars(a + f, e - f, b - f, e);
      const m = Math.max(2, Math.round(w / 0.75));
      for (let j = 1; j < m; j++) bars(a + (w * j) / m - f / 2, y + f, a + (w * j) / m + f / 2, e - f);
      bars(a + f, y + h * 0.68, b - f, y + h * 0.68 + f * 0.8);
    }
    if (t !== 'shop') {
      slab(a - 0.12, y - 0.1, b + 0.12, y, 0, 0.13, s.trim);
      if (s.band) {
        slab(a - 0.13, y, a, e + 0.13, 0, 0.035, s.trim);
        slab(b, y, b + 0.13, e + 0.13, 0, 0.035, s.trim);
        slab(a, e, b, e + 0.13, 0, 0.035, s.trim);
      }
      if (s.shutters || shut) {
        const g = s.band ? 0.13 : 0.02,
          half = w / 2;
        if (shut) slab(a + 0.01, y, a + half - 0.01, e, -0.06, 0.01, s.wood, K.plank), slab(a + half + 0.01, y, b - 0.01, e, -0.06, 0.01, s.wood, K.plank);
        else {
          if (this.R() < 0.95) slab(a - g - half, y, a - g, e, 0.02, 0.075, s.wood, K.plank);
          if (this.R() < 0.95) slab(b + g, y, b + g + half, e, 0.02, 0.075, s.wood, K.plank);
        }
      }
    }
  }

  // ---- a house ----
  // front towards +z. w along the street, d deep, n floors. o: shop, joined [left, right], lit, burnt, flat
  house(u, v, yaw, w, d, n, o = {}) {
    const R = this.R,
      f = this.frame(u, v, yaw),
      c0 = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => this.floor(u + (a * w * f.c) / 2 + (b * d * f.s) / 2, v - (a * w * f.s) / 2 + (b * d * f.c) / 2));
    f.y = Math.max((c0[0] + c0[1]) / 2, Math.min(...c0)) + 0.12;
    const deep = Math.min(...c0) - f.y - 0.4,
      H0 = 3.4,
      H = 3,
      top = H0 + (n - 1) * H + 0.35,
      col = o.col || this.pick(WALLS),
      s = {
        trim: this.pick(TRIM),
        wood: this.pick(WOODS),
        frame: this.pick(['#b9b2a2', '#8a8274', '#5b4a38', '#aaa595']),
        shutters: R() < 0.62,
        band: R() < 0.6,
      },
      roof = o.roof || this.pick(ROOFS),
      k = o.k ?? (R() < 0.1 ? K.brick : K.plaster),
      wc = k === K.brick ? '#7a4c3a' : col,
      pitch = o.pitch || this.rr(0.62, 0.86),
      rise = (d / 2) * pitch;
    const pickWin = (fl) => {
      const r = R();
      return o.lit && fl && r < 0.3 ? 'lit' : r < 0.2 ? 'shut' : r < 0.29 ? 'board' : 'win';
    };
    const row = (len, front, side) => {
      const L = [],
        m = side ? Math.max(1, Math.floor(len / 4.2)) : Math.max(1, Math.round(len / this.bay)),
        ww = side ? 0.9 : o.ww || 1.1;
      for (let fl = 0; fl < n; fl++) {
        const y = fl ? H0 + (fl - 1) * H + 0.85 : 1.0,
          h = fl === n - 1 && n > 2 ? 1.35 : 1.6;
        for (let i = 0; i < m; i++) {
          const c = ((i + 0.5) / m) * len;
          if (front && !fl) continue;
          if (side && R() < 0.45) continue;
          L.push({ a: c - ww / 2, y, w: ww, h, t: pickWin(fl) });
        }
      }
      if (front) {
        // the ground floor: a door, and a shop or windows
        const di = o.door ?? ((R() * m) | 0);
        for (let i = 0; i < m; i++) {
          const c = ((i + 0.5) / m) * len,
            g = len / m;
          if (i === di) L.push({ a: c - 0.55, y: 0.05, w: 1.1, h: 2.5, t: 'door' });
          else if (o.shop) L.push({ a: c - g * 0.41, y: 0.45, w: g * 0.82, h: 2.15, t: R() < 0.45 ? 'roller' : R() < 0.25 ? 'board' : 'shop' });
          else L.push({ a: c - ww / 2, y: 0.95, w: ww, h: 1.55, t: pickWin(0) });
        }
      }
      return L;
    };
    this.bay = o.bay || this.rr(2.5, 3.1);
    const X = w / 2,
      Z = d / 2,
      sides = [
        [[-X, Z], [1, 0], w, true, false],
        [[X, -Z], [-1, 0], w, false, false],
        [[X, Z], [0, -1], d, false, true, 1],
        [[-X, -Z], [0, 1], d, false, true, 0],
      ];
    for (const [a, b, len, front, side, j] of sides) {
      const L = side && o.joined && o.joined[j] ? [] : row(len, front, side),
        P = this.wall(a, b, len, deep, top, L, wc, k);
      for (const q of L) this.hole(P, q, s);
    }
    // foot of the wall, a line between the floors, and the eaves
    this.box(0, deep, 0, w + 0.07, 0.55 - deep, d + 0.07, '#7d776b', K.stone, { notop: true });
    if (R() < 0.7) this.box(0, H0 - 0.02, 0, w + 0.12, 0.16, d + 0.12, s.trim, 0);
    this.box(0, top - 0.24, 0, w + 0.34, 0.24, d + 0.42, s.trim, 0, { under: true });
    this.roof(w, d, top, rise, roof, wc, k);
    this.solid(0, deep, 0, w, top - deep, d);
    if (o.shop) {
      const g = this.shop(o.sign || this.pick(TRADES), o.sign),
        W2 = Math.min(3.4, w * 0.5),
        x = this.rr(-0.2, 0.2) * w;
      this.board(x, 2.78, Z + 0.07, W2, W2 / 4, g);
      if (R() < 0.6) {
        // a blind over the window
        const b = this.pick(['#8c3a2c', '#3e5a4a', '#a08b58', '#40506a']),
          aw = w * 0.42,
          ax = clamp(-x * 1.6, -w * 0.25, w * 0.25),
          st = 7;
        for (let i = 0; i < st; i++) {
          const x0 = ax - aw / 2 + (aw * i) / st,
            x1 = x0 + aw / st,
            c = i % 2 ? '#c9bfa4' : b;
          this.quad([x0, 2.35, Z + 1.15], [x1, 2.35, Z + 1.15], [x1, 2.75, Z + 0.03], [x0, 2.75, Z + 0.03], c, K.cloth);
          this.quad([x0, 2.72, Z + 0.03], [x1, 2.72, Z + 0.03], [x1, 2.32, Z + 1.15], [x0, 2.32, Z + 1.15], c, K.cloth);
          this.quad([x0, 2.12, Z + 1.16], [x1, 2.12, Z + 1.16], [x1, 2.35, Z + 1.15], [x0, 2.35, Z + 1.15], c, K.cloth);
        }
        this.solid(ax, 2.35, Z + 0.55, aw, 0.35, 1.1);
      }
    }
    // a balcony
    if (o.balcony ?? R() < 0.38) {
      const bw = this.rr(2, Math.min(4.4, w * 0.5)),
        x = this.rr(-1, 1) * (w - bw) * 0.35,
        y = H0 + (n > 2 && R() < 0.4 ? H : 0);
      this.box(x, y + 0.02, Z + 0.5, bw, 0.15, 1, '#8d877a', 0, { under: true });
      this.solid(x, y, Z + 0.5, bw, 1.1, 1);
      const t = this.b;
      this.b = this.thin;
      for (const [p, q] of [[[-bw / 2, 0.98], [bw / 2, 0.98]], [[-bw / 2, 0.02], [-bw / 2, 0.98]], [[bw / 2, 0.98], [bw / 2, 0.02]]]) {
        for (const h of [0.2, 1.08]) this.bar([x + p[0], y + h, Z + p[1]], [x + q[0], y + h, Z + q[1]], 0.022, '#22211f');
        const m = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.16);
        for (let i = 0; i <= m; i++) {
          const a = lerp(p[0], q[0], i / m),
            b = lerp(p[1], q[1], i / m);
          this.quad([x + a - 0.012, y + 0.2, Z + b], [x + a + 0.012, y + 0.2, Z + b], [x + a + 0.012, y + 1.08, Z + b], [x + a - 0.012, y + 1.08, Z + b], '#22211f');
        }
      }
      this.b = t;
      if (R() < 0.5) this.box(x + this.rr(-0.5, 0.5), y + 0.17, Z + 0.7, 0.7, 0.25, 0.25, '#7a4632');
    }
    // the pipe from the gutter
    this.box(X - 0.16, deep, Z + 0.09, 0.09, top - deep, 0.09, '#5e5c55', K.metal, { notop: true });
    this.houses.push({ u, v, yaw, w, d, h: top + rise, top, y: f.y });
    return f;
  }
  board(x, y, z, w, h, name) {
    const q = signUV(name);
    this.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], '#ffffff', K.sign, [q[0], q[1], q[2], q[1], q[2], q[3], q[0], q[3]]);
    this.box(x, y - 0.03, z - 0.045, w + 0.06, h + 0.06, 0.08, '#3a332a');
  }
  // two slopes along x, with an edge, a ridge, chimneys and what else is up there
  roof(w, d, y, rise, col, wc, k, o = {}) {
    const R = this.R,
      e = 0.42,
      X = w / 2 + 0.16,
      Z = d / 2 + e,
      s = rise / (d / 2),
      y0 = y - e * s,
      top = y + rise,
      n = Math.max(1, Math.round(w / 4));
    for (const g of [1, -1])
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 2; j++) {
          const a = lerp(-X, X, i / n),
            b = lerp(-X, X, (i + 1) / n),
            z0 = Z * (1 - j / 2),
            z1 = Z * (1 - (j + 1) / 2),
            h0 = lerp(y0, top, j / 2),
            h1 = lerp(y0, top, (j + 1) / 2),
            l = Math.hypot(Z, top - y0) / 2,
            t = 0.13,
            uv = (p, q) => [p, j * l, q, j * l, q, (j + 1) * l, p, (j + 1) * l];
          if (g > 0) this.quad([a, h0 + t, z0], [b, h0 + t, z0], [b, h1 + t, z1], [a, h1 + t, z1], col, K.tile, uv(a, b));
          else this.quad([b, h0 + t, -z0], [a, h0 + t, -z0], [a, h1 + t, -z1], [b, h1 + t, -z1], col, K.tile, uv(b, a));
        }
    for (const g of [1, -1]) {
      // the edge of the tiles, the gutter, and the wood at the ends
      this.box(0, y0 - 0.02, g * (Z + 0.05), w + 0.3, 0.13, 0.13, '#55534c', K.metal, { under: true });
      this.quad([-X * g, y0 - 0.06, Z * g], [X * g, y0 - 0.06, Z * g], [X * g, y0 + 0.13, Z * g], [-X * g, y0 + 0.13, Z * g], '#4a3a2c', K.plank);
      this.quad([-X, y0 - 0.05, (g > 0 ? d / 2 - 0.1 : -Z)], [X, y0 - 0.05, g > 0 ? d / 2 - 0.1 : -Z], [X, y0 - 0.05, g > 0 ? Z : -d / 2 + 0.1], [-X, y0 - 0.05, g > 0 ? Z : -d / 2 + 0.1], '#5d4a38', K.plank);
      const S = g * X,
        q = (p) => (g > 0 ? p : [p[1], p[0], p[3], p[2]]);
      this.quad(...q([[S, y0 - 0.05, Z], [S, top - 0.05, 0], [S, top + 0.13, 0], [S, y0 + 0.13, Z]]), '#4a3a2c', 0);
      this.quad(...q([[S, top - 0.05, 0], [S, y0 - 0.05, -Z], [S, y0 + 0.13, -Z], [S, top + 0.13, 0]]), '#4a3a2c', 0);
      const x = (g * w) / 2;
      if (!o.open) this.tri([x, y, (g * d) / 2], [x, y, (-g * d) / 2], [x, top, 0], wc, k);
    }
    this.box(0, top + 0.06, 0, w + 0.32, 0.16, 0.26, col, K.tile, { top: 0.98 });
    // the slope as five steps
    const m = 5;
    for (let i = 0; i < m; i++) {
      const h = (rise + 0.13) / m;
      this.solid(0, y + i * h - (i ? 0 : 0.1), 0, w + 0.3, h + 0.02, d * (1 - (i + 0.35) / m) + 0.1);
    }
    if (o.plain) return;
    const c = 1 + ((R() * 2) | 0);
    for (let i = 0; i < c; i++) {
      const x = (i ? -1 : 1) * this.rr(0.25, 0.42) * w,
        z = this.rr(-0.2, 0.2) * d,
        h = top + this.rr(0.5, 1.1) - (y + rise * 0.4);
      this.box(x, y + rise * 0.4, z, 0.75, h, 0.6, '#7a5140', K.brick, { solid: true });
      this.box(x, y + rise * 0.4 + h, z, 0.9, 0.12, 0.75, '#8b8172', 0, { under: true });
      for (const p of [-0.18, 0.18]) this.tube(x + p, y + rise * 0.4 + h + 0.1, z, 0.1, 0.35, '#8a4b35', 0, 6);
    }
    // a window in the roof, or two
    if (w > 6 && R() < 0.45)
      for (let i = 0, q = R() < 0.5 ? 1 : 2; i < q; i++) {
        const x = (q === 1 ? 0 : i - 0.5) * w * 0.4,
          z = d * 0.3,
          yb = y + rise * 0.4 - 0.15,
          hh = 1.25;
        this.box(x, yb, z - 0.7, 1.35, hh, 1.4, wc, k, { notop: true });
        this.quad([x - 0.45, yb + 0.3, z + 0.012], [x + 0.45, yb + 0.3, z + 0.012], [x + 0.45, yb + 1.1, z + 0.012], [x - 0.45, yb + 1.1, z + 0.012], '#ffffff', K.glass);
        this.quad([x - 0.9, yb + hh - 0.12, z + 0.2], [x, yb + hh + 0.4, z + 0.2], [x, yb + hh + 0.4, z - 1.9], [x - 0.9, yb + hh - 0.12, z - 1.9], col, K.tile);
        this.quad([x, yb + hh + 0.4, z + 0.2], [x + 0.9, yb + hh - 0.12, z + 0.2], [x + 0.9, yb + hh - 0.12, z - 1.9], [x, yb + hh + 0.4, z - 1.9], col, K.tile);
        this.tri([x - 0.68, yb + hh, z + 0.01], [x + 0.68, yb + hh, z + 0.01], [x, yb + hh + 0.4, z + 0.01], wc, k);
        this.solid(x, yb, z - 0.6, 1.5, hh + 0.35, 1.7);
      }
  }

  // ---- walls that are left of a house: every piece is a wall you can hit, every hole a hole ----
  ruin(u, v, yaw, w, d, n, o = {}) {
    const f = this.frame(u, v, yaw),
      col = o.col || this.pick(WALLS),
      sd = this.rr(0, 90),
      t = 0.36,
      full = 3.4 + (n - 1) * 3,
      sides = [
        [-w / 2, d / 2, 1, 0, w],
        [w / 2, -d / 2, -1, 0, w],
        [w / 2, d / 2, 0, -1, d],
        [-w / 2, -d / 2, 0, 1, d],
      ];
    f.y -= 0.2;
    sides.forEach(([x0, z0, dx, dz, len], q) => {
      const m = Math.round(len / 0.62),
        s = len / m,
        nx = -dz,
        nz = dx,
        yw = Math.atan2(-dz, dx),
        gone = o.gone === q ? 0.25 : 1;
      for (let i = 0; i < m; i++) {
        const a = (i + 0.5) * s,
          win = i % 4 === 2 && i < m - 1,
          e = Math.abs(i / (m - 1) - 0.5) * 2;
        let h = Math.round((full * clamp(0.25 + 0.55 * e + noise(sd + a * 0.35, q * 9 + 3) * 0.95, 0.15, 1.25) * gone) / 0.35) * 0.35 + this.rr(-0.1, 0.12);
        const X = x0 + dx * a - (nx * t) / 2,
          Z = z0 + dz * a - (nz * t) / 2,
          bit = (y0, y1) => {
            if (y1 - y0 < 0.15) return;
            this.box(X, y0, Z, s + 0.002, y1 - y0, t, col, K.plaster, { yaw: yw, cap: '#8d7a66', capk: K.brick, under: y0 > 0.5, solid: true });
          };
        // windows two by two pieces wide
        if (win || i % 4 === 3) {
          let y = -0.6;
          for (let k = 0; k < n; k++) {
            const b = k ? 3.4 + (k - 1) * 3 + 0.85 : 0.95;
            bit(y, Math.min(h, b));
            y = b + 1.6;
            if (h < y) break;
          }
          bit(y, h);
        } else bit(-0.6, h);
      }
    });
    this.heap(0, 0, w * 0.42, d * 0.42, 1.5, 0);
    for (let i = 0; i < 6; i++) {
      const x = this.rr(-0.4, 0.4) * w,
        z = this.rr(-0.35, 0.35) * d;
      this.bar([x, 0.3, z], [x + this.rr(-2, 2), this.rr(1.6, 3.2), z + this.rr(-2.4, 2.4)], 0.1, '#1d1916', K.plank);
    }
    this.mark(u, v, w, d, yaw);
    this.houses.push({ u, v, yaw, w, d, h: full * 0.8, top: full * 0.6, y: f.y, ruin: true });
  }
  mark(u, v, w, d, yaw) {
    this.each(u, v, w, d, yaw, (a, b) => (this.put(a, b, HOUSE), true));
  }
  // bricks, plaster and beams on the ground. solid: height counts
  heap(x, z, rx, rz, h, solid = 1, col = '#665c4e') {
    const n = 9,
      sd = this.rr(0, 99),
      y = (a, r) => (r >= 1 ? -0.25 : h * Math.pow(1 - r, 1.15) * (0.55 + 0.9 * noise(Math.cos(a) * r * 3 + sd, Math.sin(a) * r * 3 + sd))),
      P = (i, j) => {
        const a = (i / 14) * TAU,
          r = j / n;
        return [x + Math.cos(a) * r * rx, y(a, r), z - Math.sin(a) * r * rz];
      };
    for (let i = 0; i < 14; i++) for (let j = 0; j < n; j++) j ? this.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), col, this.R() < 0.4 ? K.brick : 0) : this.tri(P(i, 0), P(i, 1), P(i + 1, 1), col, 0);
    for (let i = 0; i < rx * rz * 3.2; i++) {
      const a = this.rr(0, TAU),
        r = Math.sqrt(this.R()) * 1.08,
        s = this.rr(0.12, 0.5);
      this.box(x + Math.cos(a) * r * rx, Math.max(-0.05, y(a, Math.min(r, 0.98)) - 0.08), z - Math.sin(a) * r * rz, s, s * this.rr(0.3, 0.7), s * this.rr(0.5, 1), this.pick(['#80745f', '#6d4232', '#8a806f', '#5d564c', '#754c3a']), 0, { yaw: this.rr(0, 6), lean: this.rr(-0.3, 0.3) });
    }
    if (solid) for (const [k, t] of [[0.75, 0.3], [0.5, 0.62], [0.25, 0.92]]) this.solid(x, -0.3, z, rx * 2 * k, h * t * 0.85 + 0.3, rz * 2 * k);
  }

  // ---- the places with a name ----
  special() {
    this.depot();
    this.church(-4, 14.6);
    this.hall();
    this.petrol();
    this.school();
    this.gate();
    this.fallen();
    this.low();
    for (const [u, v, yaw, w, d, n, g] of [[88, -50, -1.4, 11, 9, 3, 0], [50, 44, 2.7, 10, 9, 2, 1], [-58, -62, 0.5, 12, 10, 3, 0]]) if (this.fits(u, v, w, d, yaw)) this.ruin(u, v, yaw, w, d, n, { gone: g });
  }
  world(x, y, z) {
    return this.w(x, y, z);
  }
  depot() {
    const [a, b] = STREETS.yard.pts,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / l,
      uz = (b[1] - a[1]) / l,
      yaw = Math.atan2(ux, uz),
      D = 15,
      W = 9.6,
      H = 5.4,
      u = a[0] + ux * (7.2 - D / 2),
      v = a[1] + uz * (7.2 - D / 2),
      f = this.frame(u, v, yaw),
      c = '#6f7a78';
    f.y = this.floor(u + ux * 5, v + uz * 5) - 0.05;
    const wall = (x, z, w, h, d, y = -0.8) => this.box(x, y, z, w, h, d, c, K.metal, { solid: true, under: y > 0 });
    wall(-W / 2, 0, 0.25, H + 0.8, D);
    wall(W / 2, 0, 0.25, H + 0.8, D);
    wall(0, -D / 2, W, H + 0.8, 0.25);
    for (const g of [-1, 1]) wall(g * (W / 2 - 1), D / 2, 2, H + 0.8, 0.3);
    wall(0, D / 2, W - 4, H - 4.4, 0.3, 4.4);
    this.box(0, H, 0, W + 0.8, 0.25, D + 1, '#5d5148', K.metal, { solid: true, under: true });
    for (let i = -3; i <= 3; i++) this.bar([-W / 2, H - 0.35, i * 2.2], [W / 2, H - 0.35, i * 2.2], 0.09, '#3c3e3c', K.metal);
    this.board(0, 4.55, D / 2 + 0.2, 3.4, 0.7, 'TOWN BUS');
    // rails of the open door, oil drums, tyres
    for (const g of [-1, 1]) this.box(g * 3.2, 0, D / 2 + 0.3, 1.7, 4.4, 0.1, '#3d5360', K.metal, { solid: true });
    for (const [x, z] of [[-3.9, -5], [-3.8, -4], [3.9, -5.6], [3.8, 2]]) this.tube(x, 0, z, 0.3, 0.9, '#5a3f2f', K.metal, 10), this.solid(x, 0, z, 0.55, 0.9, 0.55);
    this.mark(u, v, W + 0.6, D + 0.4, yaw);
    this.at.garage = { u, v, yaw, y: f.y };
  }
  // The church and the bell tower. The belfry is a room with four openings, 2.4 m wide and 3.2 m high, with the bell over your head
  church(u, v) {
    const f = this.frame(u, v, 0),
      s = '#a39a86',
      t = 7,
      y0 = 17,
      op = 2.4,
      oh = 3.2,
      wy = 0.6,
      gl = { trim: '#8d8573', wood: '#4a3a2b', frame: '#4a463f', shutters: false, band: true };
    f.y = this.floor(u, v) + 0.1;
    const holes = [
      [{ a: 3.05, y: 5.5, w: 0.9, h: 2.4, t: 'win' }, { a: 3.05, y: 11, w: 0.9, h: 2, t: 'win' }],
      [{ a: 2.4, y: 0.05, w: 2.2, h: 3.6, t: 'door' }, { a: 3.05, y: 7, w: 0.9, h: 2.4, t: 'win' }, { a: 3.05, y: 11.5, w: 0.9, h: 2, t: 'win' }],
      [{ a: 3.05, y: 8, w: 0.9, h: 2.4, t: 'win' }],
      [{ a: 3.05, y: 12.5, w: 0.9, h: 2, t: 'win' }],
    ];
    [[[-t / 2, t / 2], [1, 0]], [[t / 2, -t / 2], [-1, 0]], [[t / 2, t / 2], [0, -1]], [[-t / 2, -t / 2], [0, 1]]].forEach(([o, d], i) => {
      const P = this.wall(o, d, t, -1, y0 - 0.1, holes[i], s, K.stone);
      for (const q of holes[i]) this.hole(P, q, gl);
    });
    this.solid(0, -1, 0, t, y0 + 1, t);
    this.box(0, y0 - 0.35, 0, t + 0.5, 0.35, t + 0.5, '#8f8774', K.stone, { under: true });
    this.box(0, 9.6, 0, t + 0.24, 0.22, t + 0.24, '#8f8774', K.stone, { under: true });
    const side = (t - op) / 2,
      top = y0 + oh;
    for (let i = 0; i < 4; i++) {
      const c = Math.cos((i * Math.PI) / 2),
        sn = Math.sin((i * Math.PI) / 2),
        r = t / 2 - wy / 2;
      for (const g of [-1, 1]) {
        const x = g * (op / 2 + side / 2);
        this.box(x * c + r * sn, y0, -x * sn + r * c, side, oh, wy, s, K.stone, { yaw: (i * Math.PI) / 2, solid: true, notop: true });
      }
      this.box(r * sn, top, r * c, t, 2, wy, s, K.stone, { yaw: (i * Math.PI) / 2, solid: true, under: true });
      // a keystone and a sill
      this.box((r + 0.32) * sn, top - 0.1, (r + 0.32) * c, 0.5, 0.75, 0.12, '#8f8774', K.stone, { yaw: (i * Math.PI) / 2, under: true });
    }
    // the low wall towards the square he lies behind
    this.box(0, y0, -t / 2 + 0.3, op, 0.42, 0.5, '#8f8774', K.stone, { solid: true });
    this.box(0, top + 2, 0, t + 0.7, 0.35, t + 0.7, '#8f8774', K.stone, { solid: true, under: true });
    // the spire
    const e = t / 2 + 0.5,
      b = top + 2.35,
      h = 8.5,
      A = [[-e, e], [e, e], [e, -e], [-e, -e]];
    for (let i = 0; i < 4; i++) {
      const [p, q] = [A[i], A[(i + 1) % 4]],
        m = 5;
      for (let j = 0; j < m; j++) {
        const g = (k) => 1 - k / m,
          y = (k) => b + (h * k) / m,
          uu = (k) => e * g(k);
        this.quad([p[0] * g(j), y(j), p[1] * g(j)], [q[0] * g(j), y(j), q[1] * g(j)], [q[0] * g(j + 1), y(j + 1), q[1] * g(j + 1)], [p[0] * g(j + 1), y(j + 1), p[1] * g(j + 1)], '#55504a', K.tile, [-uu(j), j * 1.85, uu(j), j * 1.85, uu(j + 1), (j + 1) * 1.85, -uu(j + 1), (j + 1) * 1.85]);
      }
    }
    for (let j = 0; j < 5; j++) this.solid(0, b + j * 1.7, 0, 2 * e * (1 - (j + 0.4) / 5), 1.7, 2 * e * (1 - (j + 0.4) / 5));
    this.bar([0, b + h - 0.2, 0], [0, b + h + 1.6, 0], 0.05, '#2a2927');
    this.tube(0, b + h + 0.5, 0, 0.22, 0.3, '#7a6a35', K.metal, 8);
    // the beams the bell hangs in. The bell itself moves, the mission makes it
    this.box(0, top + 1.25, 0, 0.32, 0.32, t - 0.6, '#3d3226', K.plank, { under: true });
    this.box(0, top + 1.25, 0, t - 0.6, 0.3, 0.3, '#3d3226', K.plank, { under: true });
    this.at.belfry = this.world(0, y0, 0);
    this.at.bell = this.world(0, top + 1.2, 0);
    this.at.spire = this.world(0, b + h, 0);
    this.mark(u, v, t + 0.8, t + 0.8, 0);
    // the nave, to the west
    const W = 25,
      D = 12,
      H = 8.2,
      nu = u - t / 2 - W / 2;
    this.frame(nu, v + 0.6, 0, f.y);
    const L = [...Array(5)].map((_, i) => ({ a: 2 + i * 4.8, y: 2.6, w: 1.3, h: 4.4, t: i === 3 ? 'board' : 'win' })),
      wallN = this.wall([W / 2, -D / 2], [-1, 0], W, -1, H, L, s, K.stone),
      wallS = this.wall([-W / 2, D / 2], [1, 0], W, -1, H, L, s, K.stone);
    for (const q of L) this.hole(wallN, q, gl), this.hole(wallS, q, gl);
    this.wall([-W / 2, -D / 2], [0, 1], D, -1, H, [], s, K.stone);
    for (let i = 0; i <= 5; i++) for (const g of [-1, 1]) this.box(-W / 2 + 0.6 + i * 4.76, -1, g * (D / 2 + 0.3), 0.8, 7.4, 0.8, '#968d7a', K.stone, { solid: true, top: 0.8 });
    this.box(0, H - 0.3, 0, W + 0.2, 0.3, D + 0.4, '#8f8774', K.stone, { under: true });
    this.solid(0, -1, 0, W, H + 1, D);
    this.roof(W, D, H, 6.2, '#5f4438', s, K.stone, { plain: true });
    this.mark(nu, v + 0.6, W + 0.4, D + 1.6, 0);
  }
  // A roof on posts, the bus can drive through it
  hall() {
    const p = STREETS.hall.pts,
      dx = p[2][0] - p[1][0],
      dz = p[2][1] - p[1][1],
      yaw = Math.atan2(dz, -dx) + Math.PI,
      u = (p[1][0] + p[2][0]) / 2,
      v = (p[1][1] + p[2][1]) / 2,
      W = 25,
      D = 14,
      H = 4.7,
      f = this.frame(u, v, yaw + Math.PI),
      wd = '#54422f';
    for (let i = 0; i <= 6; i++)
      for (const z of [-6.4, -3.1, 3.1, 6.4]) {
        const x = -W / 2 + 0.6 + (i * (W - 1.2)) / 6,
          a = u + x * f.c + z * f.s,
          b = v - x * f.s + z * f.c;
        if (this.busy[this.cell(a, b)] === WAY) continue;
        this.box(x, -0.6, z, 0.34, H + 0.6, 0.34, wd, K.plank, { solid: true });
        this.box(x, -0.1, z, 0.6, 0.6, 0.6, '#8b857a', K.stone);
        for (const g of [-1, 1]) this.bar([x, H - 1, z], [x + g * 0.95, H, z], 0.08, wd, K.plank);
        if (Math.abs(z) > 5 && i < 6 && i !== 3) {
          // a stall between the posts
          this.box(x + 2, 0, z * 0.86, 2.6, 0.85, 1.1, '#6d5a40', K.plank, { solid: true, cap: this.pick(['#7d3a2e', '#46604f', '#9b8a5e']), capk: K.cloth });
          for (let k = 0; k < 3; k++) this.box(x + 1.2 + k * 0.75, 0.85, z * 0.86, 0.55, 0.25, 0.7, '#8a7350', K.plank);
        }
      }
    this.box(0, H, 0, W, 0.22, D, '#4d3d2d', K.plank, { under: true });
    this.roof(W, D + 0.4, H + 0.2, 4.6, '#7f4631', '#5d4a37', K.plank, { plain: true });
    this.solid(0, H, 0, W, 0.3, D);
    this.board(0, H + 0.75, D / 2 + 0.75, 4.6, 0.95, 'MARKET HALL');
    this.each(u, v, W, D, f.yaw, (a, b) => (this.busy[this.cell(a, b)] !== WAY && this.put(a, b, HOUSE), true));
    this.at.hall = { u, v, yaw: f.yaw, w: W, d: D };
  }
  petrol() {
    const u = -79,
      v = 52,
      yaw = -Math.PI / 2 + 0.08;
    let f = this.frame(u, v, yaw);
    this.box(0, 4.3, 0, 11, 0.7, 7, '#b9b3a2', K.metal, { solid: true, under: true });
    this.box(0, 4.45, 0, 11.06, 0.3, 7.06, '#a8402f', K.metal);
    for (const g of [-1, 1]) {
      this.box(g * 3.6, 0, 0, 0.35, 4.4, 0.35, '#a7a294', K.metal, { solid: true });
      this.box(g * 1.5, 0, 0, 0.7, 1.5, 0.45, '#a8402f', K.metal, { solid: true });
      this.box(g * 1.5, 1, 0.24, 0.45, 0.35, 0.02, '#1b1c1c');
    }
    this.box(0, 0, 0, 5, 0.16, 1.2, '#8d887c', K.stone);
    this.board(0, 5.05, 3.5, 3, 0.75, 'FUEL');
    this.solid(0, 5, 3.45, 3, 0.8, 0.15);
    this.mark(u, v, 11, 7.4, yaw);
    this.house(-68, v + 1, yaw, 9, 6, 1, { shop: true, sign: 'FUEL', roof: '#5c4038', balcony: false, pitch: 0.4 });
    this.mark(-68, v + 1, 9, 6, yaw);
  }
  school() {
    const u = -45,
      v = 76,
      yaw = Math.PI + 0.1;
    this.house(u, v, yaw, 36, 11, 2, { bay: 3, ww: 1.9, pitch: 0.55, col: '#b09a72', roof: '#74402f', balcony: false, door: 6, k: K.plaster });
    this.board(0, 3.35, 5.62, 4, 0.9, 'SCHOOL');
    this.mark(u, v, 36.4, 11.4, yaw);
  }
  // The old gate of the town. The road out goes under it
  gate() {
    const [u, v] = NODES.gate,
      f = this.frame(u, v, 0),
      s = '#978d78',
      o = 6.6,
      T2 = 5;
    for (const g of [-1, 1]) this.box(g * (o / 2 + T2 / 2), -1, 0, T2, 11, 6, s, K.stone, { solid: true });
    this.box(0, 5.1, 0, o, 3.6, 5, s, K.stone, { solid: true, under: true });
    for (let i = -5; i <= 5; i++) if (Math.abs(i) !== 2 || 1) this.box(i * 1.5, Math.abs(i) > 2 ? 10 : 8.7, 2.3, 0.8, 0.8, 0.5, s, K.stone), this.box(i * 1.5, Math.abs(i) > 2 ? 10 : 8.7, -2.3, 0.8, 0.8, 0.5, s, K.stone);
    for (const g of [-1, 1]) for (const z of [3.01, -3.01]) this.box(g * (o / 2 + T2 / 2), 5, z, 0.5, 1.6, 0.06, '#15130f');
    this.mark(u - o / 2 - T2 / 2, v, T2, 6, 0);
    this.mark(u + o / 2 + T2 / 2, v, T2, 6, 0);
    this.at.gate = this.world(0, 0, 0);
    void f;
  }
  // a house has fallen over Mill Street
  fallen() {
    const s = STREETS.mill,
      p = this.along(s, s.stop + 6.5),
      yaw = Math.atan2(p[2], p[3]),
      f = this.frame(p[0], p[1], yaw);
    this.heap(0, 0, 6.6, 5.2, 4.2, 1);
    for (let i = 0; i < 12; i++) {
      const x = this.rr(-4.5, 4.5),
        z = this.rr(-3.4, 3);
      this.bar([x, 0.4, z], [x + this.rr(-2.5, 2.5), this.rr(1.5, 4.2), z + this.rr(-2.5, 2)], 0.11, '#3b2c20', K.plank);
    }
    this.solid(0, -0.5, 0, 11, 2.4, 3);
    this.at.fallen = this.world(0, 2, 0);
    const side = [f.c, -f.s];
    const hu = p[0] + side[0] * 10,
      hv = p[1] + side[1] * 10;
    if (this.fits(hu, hv, 9, 11, yaw)) this.ruin(hu, hv, yaw + Math.PI / 2, 11, 9, 3, { gone: 0 });
    else this.missed = 'fallen';
  }
  along(s, d) {
    let i = 1;
    while (i < s.at.length - 1 && s.at[i] < d) i++;
    const a = s.pts[i - 1],
      b = s.pts[i],
      l = s.at[i] - s.at[i - 1],
      t = clamp((d - s.at[i - 1]) / l, 0, 1);
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  }
  // not two of the same trade in sight of each other: the one whose nearest like is furthest away
  shop(g, sure) {
    const p = this.world(0, 0, 0),
      far = (t) => Math.min(999, ...this.shops.filter((s) => s.t === t).map((s) => Math.hypot(s.p[0] - p[0], s.p[2] - p[2])));
    if (!sure && far(g) < 70) g = TRADES.reduce((a, t) => (far(t) > far(a) ? t : a), g);
    this.shops.push({ t: g, p });
    return g;
  }
  // a room built over Arch Lane, high enough for a drone and not for a bus
  low() {
    const s = STREETS.arch,
      p = this.along(s, s.stop + 3),
      yaw = Math.atan2(p[2], p[3]),
      f = this.frame(p[0], p[1], yaw),
      o = s.w + 0.6,
      D = 3.4,
      col = '#a89a80';
    this.box(0, 2.7, 0, o + 0.6, 4.1, D, col, K.plaster, { solid: true, under: true });
    this.box(0, 2.5, 0, o + 0.6, 0.24, D + 0.12, '#8f8774', K.stone, { under: true, solid: true });
    for (const g of [-1, 1]) {
      this.box(g * (o / 2 + 0.1), -0.5, 0, 0.7, 3.1, D, '#8f8774', K.stone, { solid: true });
      const P = this.wall(g > 0 ? [-1.1, D / 2 + 0.03] : [1.1, -D / 2 - 0.03], [g, 0], 2.2, 3.7, 5.7, [{ a: 0.5, y: 3.9, w: 1.2, h: 1.5, t: 'x' }], '#a08f76');
      this.hole(P, { a: 0.5, y: 3.9, w: 1.2, h: 1.5, t: 'win' }, { trim: '#b5ab95', frame: '#8a8274', wood: '#3f5247', shutters: true });
    }
    this.roof(o + 0.6, D + 0.2, 6.8, 1.4, '#74402f', col, K.plaster, { plain: true });
    // the board that says how high, and the marks of those who did not read it
    this.f = { ...f, c: -f.c, s: -f.s, yaw: f.yaw + Math.PI };
    this.board(0, 2.6, D / 2 + 0.14, 1.9, 0.47, 'HEIGHT 2.5 M');
    this.f = f;
    this.at.arch = this.world(0, 1.4, 0);
    for (const g of [-1, 1]) {
      const c = o / 2 + 4.4,
        hu = p[0] + g * c * f.c,
        hv = p[1] - g * c * f.s,
        y2 = yaw - (g * Math.PI) / 2;
      if (this.fits(hu, hv, 7.4, 9, yaw)) this.house(hu, hv, y2, 9, 7.8, 3, { balcony: false }), this.mark(hu, hv, 7.8, 9, yaw);
      // no room for a house: a wall across the slot, or it would look like a way through
      else this.box(g * (o / 2 + 1.8), -0.4, 0, 3, 4.4, 0.4, '#7a4c3a', K.brick, { solid: true });
    }
  }

  // ---- houses along the streets ----
  grow() {
    const S = STREETS,
      q = SQUARE;
    // round the square first: taller, with shops
    const sq = [
      [[q.u0, q.v1], [q.u0, q.v0]], [[q.u0, q.v0], [q.u1, q.v0]], [[q.u1, q.v0], [q.u1, q.v1]], [[q.u1, q.v1], [q.u0, q.v1]],
    ];
    for (const [a, b] of sq) this.front([a, b], 1, 0.3, { shop: 0.85, n: [3, 3, 2, 4], lit: true });
    for (const [id, o] of [
      ['tanner', { shop: 0.25, n: [3, 2, 3], narrow: 1 }], ['tanner2', { shop: 0.4, n: [3, 3, 2], narrow: 1 }], ['kiln', { shop: 0.3, n: [2, 3, 3] }], ['market', { shop: 0.8, n: [2, 3, 3] }], ['mill', { shop: 0.35, n: [3, 2, 3] }],
      ['arch', { shop: 0.1, n: [2, 3], narrow: 1 }], ['rope', { shop: 0.2, n: [2, 3, 2], narrow: 1 }], ['weir', { shop: 0.2, n: [2, 2, 3] }], ['canal', { shop: 0.15, n: [2, 1, 2] }], ['lane', { shop: 0.2, n: [2, 2, 3] }], ['school', { shop: 0.15, n: [2, 2, 3] }], ['schools', { shop: 0.15, n: [2, 2, 3] }], ['school2', { shop: 0.3, n: [2, 3] }], ['hall', { shop: 0.3, n: [2, 2, 3] }], ['south', { shop: 0.2, n: [2, 2, 1, 3] }], ['yard', { shop: 0, n: [1, 2] }],
    ]) {
      const s = S[id];
      this.front(s.pts, 1, s.w / 2 + 0.35, o);
      this.front([...s.pts].reverse(), 1, s.w / 2 + 0.35, o);
    }
  }
  // houses on the left hand of a line
  front(pts, g, off, o) {
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = at[at.length - 1],
      P = (d) => this.along({ pts, at }, d);
    let d = 0.4,
      end = -9;
    while (d < len - 5) {
      let ok = false;
      const w0 = o.narrow ? this.rr(6, 8.6) : this.rr(7.4, 12.5),
        n = this.pick(o.n);
      for (const [w, dp, back] of [[w0, this.rr(8.5, 10.5), 0], [w0, 7.6, 0], [6.4, 8, 0], [5.6, 6.6, 0], [w0, 8, 1.4], [6, 7, 2.6]]) {
        if (d + w > len + 3) continue;
        const a = P(d),
          b = P(Math.min(len, d + w)),
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          l = Math.hypot(dx, dz) || 1,
          nx = (dz / l) * g, // from the street to the house
          nz = (-dx / l) * g,
          m = P(d + w / 2),
          u = (a[0] + b[0]) / 2 * 0.5 + m[0] * 0.5 + nx * (off + back + dp / 2),
          v = (a[1] + b[1]) / 2 * 0.5 + m[1] * 0.5 + nz * (off + back + dp / 2),
          yaw = Math.atan2(-nx, -nz);
        if (!this.fits(u, v, w - 0.1, dp - 0.1, yaw)) continue;
        if (this.R() < (o.ruin ?? 0.09)) this.ruin(u, v, yaw, w - 0.4, dp - 0.4, n, { gone: (this.R() * 4) | 0 });
        else this.house(u, v, yaw, w, dp, n, { shop: this.R() < o.shop && w > 5.8, lit: o.lit && this.R() < 0.3, joined: [false, d - end < 0.5] });
        this.mark(u, v, w, dp, yaw);
        d += w + 0.15;
        end = d;
        ok = true;
        break;
      }
      if (!ok) d += 1;
    }
  }

  // ---- behind the houses ----
  yards() {
    // more roofs where there is room, turned like the nearest house
    for (let i = 0, k = 0; i < 1500 && k < 30; i++) {
      const u = this.rr(-108, 108),
        v = this.rr(-108, 96),
        w = this.rr(5, 10),
        d = this.rr(5, 8);
      let near = null,
        m = 34;
      for (const h of this.houses) {
        const e = Math.hypot(h.u - u, h.v - v);
        if (e < m) (m = e), (near = h);
      }
      if (!near) continue;
      const yaw = near.yaw + ((this.R() * 4) | 0) * (Math.PI / 2);
      if (!this.fits(u, v, w + 3.4, d + 3.4, yaw)) continue;
      k++;
      this.house(u, v, yaw, w, d, this.R() < 0.6 ? 1 : 2, { balcony: false });
      this.mark(u, v, w, d, yaw);
    }
    // walls between the houses along the streets, with ways through left open
    for (const s of Object.values(STREETS)) {
      if (s.square || s.id === 'out') continue;
      for (const g of [1, -1]) {
        let from = null;
        const L = Math.min(s.len, 400);
        for (let d = 1; d <= L; d += 0.5) {
          const p = this.along(s, d),
            u = p[0] + p[3] * g * (s.w / 2 + 0.55),
            v = p[1] - p[2] * g * (s.w / 2 + 0.55),
            c = this.cell(u, v),
            free = c >= 0 && this.busy[c] === FREE && d < L - 0.5;
          if (free && !from) from = [u, v, d];
          else if (!free && from) {
            const l = Math.hypot(u - from[0], v - from[1]);
            if (l > 1.2 && l < 14 && this.R() < 0.72) this.garden(from[0], from[1], u, v);
            from = null;
          } else if (from && d - from[2] > 9) {
            if (this.R() < 0.72) this.garden(from[0], from[1], u, v);
            from = [u, v, d];
          }
        }
      }
    }
  }
  garden(u0, v0, u1, v1) {
    const l = Math.hypot(u1 - u0, v1 - v0),
      yaw = Math.atan2(-(v1 - v0), u1 - u0),
      h = this.rr(1.7, 2.3),
      k = this.R() < 0.5 ? K.brick : K.stone,
      f = this.frame((u0 + u1) / 2, (v0 + v1) / 2, yaw);
    f.y -= 0.5;
    this.box(0, 0, 0, l, h + 0.5, 0.3, k === K.brick ? '#74493a' : '#8d8473', k, { solid: true });
    this.box(0, h + 0.5, 0, l + 0.1, 0.1, 0.42, '#7f7868', K.stone, { under: true });
    this.mark((u0 + u1) / 2, (v0 + v1) / 2, l, 0.4, yaw);
  }

  // ---- what stands and hangs in the streets ----
  street() {
    const free = (u, v, r = 0.4) => {
      for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
        const c = this.cell(u + a, v + b);
        if (c < 0 || this.busy[c] >= WAY) return false;
      }
      return true;
    };
    // lamps
    for (const s of Object.values(STREETS)) {
      if (/out|sq|hall/.test(s.id)) continue;
      let g = 1;
      for (let d = 9; d < s.len - 5; d += 21) {
        g = -g;
        const p = this.along(s, d);
        for (const q of [g, -g]) {
          const u = p[0] + p[3] * q * (s.w / 2 - 0.05),
            v = p[1] - p[2] * q * (s.w / 2 - 0.05);
          if (!free(u, v, 0.2)) continue;
          this.lamp(u, v, Math.atan2(-p[3] * q, p[2] * q));
          break;
        }
      }
    }
    for (const [u, v] of [[-33, -27], [8, -27], [8, 4], [-33, 3]]) if (free(u, v)) this.lamp(u, v, 0.4);
    // wires over the streets, from wall to wall, and the washing in Tanner's Row
    const T1 = STREETS.tanner,
      T3 = STREETS.tanner2;
    for (const [s, d, h, wash] of [[T1, 9, 6.4, 1], [T1, 21, 6.9, 1], [T3, 8, 6.2, 1], [T3, 17, 6.7, 1], [STREETS.kiln, 12, 7.4, 0], [STREETS.kiln, 25, 7, 0], [STREETS.mill, 30, 7.6, 0], [STREETS.mill, 46, 7.2, 0], [STREETS.market, 12, 7.2, 0], [STREETS.market, 27, 7.6, 1], [STREETS.arch, 40, 6.2, 1], [STREETS.schools, 12, 7.2, 0], [STREETS.rope, 12, 6.8, 1], [STREETS.rope, 28, 7, 1], [STREETS.weir, 24, 7.3, 0], [STREETS.weir, 48, 7.1, 1], [STREETS.lane, 22, 7.6, 0], [STREETS.lane, 60, 7.4, 1], [STREETS.canal, 40, 7.8, 0]]) {
      const p = this.along(s, d),
        yaw = Math.atan2(-p[2], -p[3]),
        w = s.w / 2 + 0.6;
      this.frame(p[0], p[1], yaw);
      const y = (x) => h - 0.35 * (1 - (x / w) * (x / w));
      const t = this.b;
      this.b = this.thin;
      for (let i = 0; i < 8; i++) this.bar([-w + (i * w) / 4, y(-w + (i * w) / 4), 0], [-w + ((i + 1) * w) / 4, y(-w + ((i + 1) * w) / 4), 0], 0.014, '#191817');
      this.b = t;
      if (wash)
        for (let x = -w + 0.9; x < w - 1.1; ) {
          const cw = this.rr(0.5, 1.5),
            ch = this.rr(0.7, 1.7),
            c = this.pick(['#c9c3b2', '#b9b6ad', '#8c4a40', '#5d7384', '#c0a96f', '#7d8b74', '#d2ccbc']),
            n = 3;
          for (let i = 0; i < n; i++) {
            const a = x + (cw * i) / n,
              b = x + (cw * (i + 1)) / n,
              s0 = 0.05 * Math.sin(a * 4),
              s1 = 0.05 * Math.sin(b * 4);
            this.quad([a, y(a) - ch, s0 * 2], [b, y(b) - ch, s1 * 2], [b, y(b), 0], [a, y(a), 0], c, K.cloth);
            this.quad([b, y(b) - ch, s1 * 2 - 0.012], [a, y(a) - ch, s0 * 2 - 0.012], [a, y(a), -0.012], [b, y(b), -0.012], c, K.cloth);
          }
          this.solid(x + cw / 2, h - 0.35 - ch, 0, cw, ch + 0.2, 0.12);
          x += cw + this.rr(0.12, 0.9);
        }
    }
    // the well in the square, benches, carts and what people left
    this.frame(-15, -17, 0.3);
    if (free(-15, -17, 1.8)) {
      this.tube(0, -0.3, 0, 2.1, 1, '#8f8774', K.stone, 14);
      this.tube(0, 0.5, 0, 0.45, 1.9, '#8a8270', K.stone, 10, 0.3);
      this.tube(0, 2.3, 0, 0.9, 0.2, '#8a8270', K.stone, 12);
      this.solid(0, -0.3, 0, 3.8, 1, 3.8);
      this.solid(0, 0.5, 0, 1, 2.1, 1);
    }
    for (const [u, v, y] of [[-24, -25, 0.1], [2, -11, 1.5], [-31, -10, 1.6], [-8, 4, 0.2]])
      if (free(u, v, 0.8)) {
        this.frame(u, v, y);
        this.box(0, 0.42, 0, 1.9, 0.07, 0.5, '#5d4a36', K.plank, { under: true });
        this.box(0, 0.6, -0.26, 1.9, 0.4, 0.05, '#5d4a36', K.plank);
        for (const g of [-0.8, 0.8]) this.box(g, 0, 0, 0.08, 0.45, 0.45, '#2b2a28');
        this.solid(0, 0, 0, 1.9, 0.95, 0.55);
      }
    // burnt cars, only where the bus gets past
    let k = 0;
    for (let i = 0; i < 900 && k < 13; i++) {
      const ss = Object.values(STREETS).filter((s) => !/out|yard|hall/.test(s.id)),
        s = this.pick(ss),
        d = this.rr(6, s.len - 6),
        g = this.R() < 0.5 ? 1 : -1,
        p = this.along(s, d),
        o = s.square ? this.rr(4, 14) : s.w / 2 - 0.9,
        u = p[0] + p[3] * g * o,
        v = p[1] - p[2] * g * o,
        yaw = Math.atan2(p[2], p[3]) + this.rr(-0.25, 0.25);
      if (!this.each(u, v, 1.9, 4.4, yaw, (a, b) => this.busy[this.cell(a, b)] < WAY)) continue;
      this.car(u, v, yaw, this.R() < 0.7);
      this.mark(u, v, 2, 4.6, yaw);
      k++;
    }
    this.nCars = k;
    // heaps against the walls, where a shell has been
    for (let i = 0, k = 0; i < 400 && k < 26; i++) {
      const s = this.pick(Object.values(STREETS).filter((q) => !/out|yard|hall/.test(q.id))),
        d = this.rr(4, s.len - 4),
        g = this.R() < 0.5 ? 1 : -1,
        p = this.along(s, d),
        r = this.rr(0.9, 1.7),
        o = s.square ? this.rr(5, 14) : s.w / 2 + 0.2,
        u = p[0] + p[3] * g * o,
        v = p[1] - p[2] * g * o;
      if (!this.each(u, v, r * 1.7, r * 1.5, 0, (a, b) => this.busy[this.cell(a, b)] !== WAY)) continue;
      this.frame(u, v, Math.atan2(p[2], p[3]));
      this.heap(0, 0, r * 0.95, r * 1.7, r * 0.75, 0);
      this.solid(0, -0.2, 0, r * 1.1, r * 0.55, r * 2);
      k++;
    }
    // paper and glass in the road
    for (let i = 0; i < 420; i++) {
      const s = this.pick(Object.values(STREETS)),
        p = this.along(s, this.rr(1, Math.min(s.len, 120) - 1)),
        o = this.rr(-0.5, 0.5) * (s.square ? 24 : s.w),
        z = this.rr(0.08, 0.26);
      this.frame(p[0] + p[3] * o, p[1] - p[2] * o, this.rr(0, 6));
      this.quad([-z, 0.035, z * 0.7], [z, 0.03, z * 0.7], [z, 0.05, -z * 0.7], [-z, 0.03, -z * 0.7], this.pick(['#a8a292', '#8b8676', '#5a4636', '#6b625a', '#3a3632']), 0);
    }
    // small rubble at the walls
    for (let i = 0; i < 900; i++) {
      const h = this.pick(this.houses),
        c = Math.cos(h.yaw),
        s = Math.sin(h.yaw),
        a = this.rr(-0.5, 0.5) * h.w,
        b = h.d / 2 + this.rr(0.15, 0.8),
        u = h.u + a * c + b * s,
        v = h.v - a * s + b * c,
        z = this.rr(0.06, 0.32);
      this.frame(u, v, this.rr(0, 6));
      this.box(0, -0.04, 0, z, z * 0.6, z * 1.3, this.pick(['#9a8c78', '#7d4a38', '#6d665c', '#8a4f38']), 0);
    }
  }
  lamp(u, v, yaw) {
    this.frame(u, v, yaw);
    const c = '#2c2f2e';
    this.tube(0, -0.2, 0, 0.12, 0.9, c, K.metal, 7, 0.08);
    this.tube(0, 0.7, 0, 0.055, 4.1, c, K.metal, 6);
    this.bar([0, 4.75, 0], [0.75, 4.95, 0], 0.03, c);
    this.box(0.8, 4.62, 0, 0.3, 0.32, 0.3, '#8f8c80', 0, { top: 1.25, under: true });
    this.box(0.8, 4.94, 0, 0.5, 0.08, 0.5, c, 0, { top: 0.5, under: true });
    this.solid(0, 0, 0, 0.18, 4.8, 0.18);
    this.solid(0.5, 4.6, 0, 1, 0.45, 0.4);
    this.lamps.push(this.w(0.8, 4.75, 0));
    this.put(u, v, HOUSE);
  }
  car(u, v, yaw, burnt) {
    this.frame(u, v, yaw);
    const c = burnt ? '#3a2a22' : this.pick(['#6d3029', '#4d5c60', '#8c8774', '#52604a']),
      k = 0;
    // the shape comes from armor.js, white in it is the colour of this one
    const q = husk(burnt ? 'car' : 'sedan'),
      C = rgb(c);
    for (let i = 0; i < q.p.length; i += 3) {
      const own = q.c[i] > 0.8 && q.c[i + 2] > 0.8,
        a = this.w(q.p[i], q.p[i + 1] - (burnt ? 0.17 : 0), q.p[i + 2]),
        o = this.w(0, 0, 0),
        n = this.w(q.n[i], q.n[i + 1], q.n[i + 2]).map((x, j) => x - o[j]);
      const e = this.b.v(a, n, own ? C : [q.c[i], q.c[i + 1], q.c[i + 2]], q.p[i], q.p[i + 1], k, 0.35 + 0.65 * q.e[(i / 3) * 4 + 1]);
      this.b.i.push(e);
    }
    this.solid(0, 0.1, 0, 1.75, 0.7, 4.1);
    this.solid(0, 0.7, -0.25, 1.4, 0.62, 2.1);
  }
  wheel(x, y, z, r, c) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU,
        b = ((i + 1) / 10) * TAU,
        p = (t, s) => [x + s * 0.11, y + Math.sin(t) * r, z + Math.cos(t) * r];
      this.quad(p(a, -1), p(a, 1), p(b, 1), p(b, -1), c);
      for (const s of [1, -1]) s > 0 ? this.tri([x + 0.11, y, z], p(b, 1), p(a, 1), c) : this.tri([x - 0.11, y, z], p(a, -1), p(b, -1), c);
    }
  }

  // ---- how much sky every corner sees, the ground, and the finished pieces ----
  finish() {
    const top = (this.top = new Float32Array(N2 * N2).fill(-999));
    for (const [c] of this.cols) {
      if (c.y1 - c.y0 < 0.3 || Math.min(c.hx, c.hz) < 0.12) continue;
      const u = c.x - CX,
        v = c.z - CZ,
        r = Math.hypot(c.hx, c.hz);
      for (let a = -r; a <= r; a += 0.5)
        for (let b = -r; b <= r; b += 0.5) {
          if (Math.abs(a * c.c - b * c.s) > c.hx + 0.1 || Math.abs(a * c.s + b * c.c) > c.hz + 0.1) continue;
          const q = this.cell(u + a, v + b);
          if (q >= 0 && top[q] < c.y1) top[q] = c.y1;
        }
    }
    const DIR = [...Array(8)].map((_, i) => [Math.cos((i / 8) * TAU + 0.2), Math.sin((i / 8) * TAU + 0.2)]),
      STEPS = [0.9, 1.8, 3.2, 5.5, 9, 15];
    const sky = (x, y, z, nx, ny, nz) => {
      let s = 0,
        w = 0;
      const u = x - CX + nx * 0.7,
        v = z - CZ + nz * 0.7;
      for (const [a, b] of DIR) {
        const k = Math.max(0, a * nx + b * nz) + Math.max(0, ny) * 0.8 + 0.06;
        let e = 0;
        for (const d of STEPS) {
          const q = this.cell(u + a * d, v + b * d);
          if (q < 0) break;
          const h = (top[q] - y - 0.15) / d;
          if (h > e) e = h;
        }
        s += k * (1 - e / Math.sqrt(1 + e * e));
        w += k;
      }
      return (0.2 + (0.8 * s) / w) * (ny < -0.5 ? 0.62 : 1);
    };
    const mat = (this.mat = townMat());
    uni.uSign.value = signs();
    this.meshes = [];
    let tris = 0;
    for (const [L, sh] of [[this.chunk, true], [this.soft, false]])
      for (const b of L) {
        if (!b.n) continue;
        const a = b.a;
        for (let i = 0; i < b.n; i++) {
          const o = i * VN,
            k = a[o + 11];
          if (k === K.glass || k === K.lit) continue;
          a[o + 12] = sky(a[o], a[o + 1], a[o + 2], a[o + 3], a[o + 4], a[o + 5]);
        }
        tris += b.i.length / 3;
        this.meshes.push(b.mesh(mat, sh));
      }
    // the ground in four times four
    const n = this.gn * 2,
      st = (HALF * 2) / n,
      nn = new T.Vector3();
    for (let q = 0; q < 16; q++) {
      const b = new Buf(),
        m = n / 4,
        i0 = (q % 4) * m,
        j0 = (q >> 2) * m;
      for (let j = 0; j <= m; j++)
        for (let i = 0; i <= m; i++) {
          const u = (i0 + i) * st - HALF,
            v = (j0 + j) * st - HALF,
            y = this.floor(u, v),
            e = 1.5;
          nn.set(this.floor(u - e, v) - this.floor(u + e, v), 2 * e, this.floor(u, v - e) - this.floor(u, v + e)).normalize();
          const c = this.cell(clamp(u, -HALF + 0.1, HALF - 0.1), clamp(v, -HALF + 0.1, HALF - 0.1)),
            near = this.busy[c] === HOUSE ? 0.62 : 0,
            ao = sky(CX + u, y, CZ + v, 0, 1, 0);
          b.v([CX + u, y, CZ + v], [nn.x, nn.y, nn.z], [1, 1, 1], Math.max(near, this.pave[c]), this.cob[c], K.ground, ao);
        }
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
        const a = j * (m + 1) + i;
        b.i.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2);
      }
      tris += b.i.length / 3;
      this.meshes.push(b.mesh(mat, false));
    }
    this.tris = tris;
    this.chunk = this.soft = this.b = this.thin = this.big = null;
  }

  // ---- on the map and off it ----
  // st: the stage. A checkpoint puts it back in a moment, only the list of walls is filled again
  raise(st) {
    const W = this.W;
    for (const [c, ...b] of this.cols) {
      const q = { ...c };
      W.solids.addBox(q, ...b);
      st.cols.push(q);
    }
    for (const m of this.meshes) st.g.add(m);
    this.used = (this.used || 0) + 1;
    if (this.used === 1 && !this.on) this.ground();
    st.undo.push(() => {
      this.used--;
      Promise.resolve().then(() => !this.used && this.on && this.unground());
    });
  }
  ground() {
    const W = this.W,
      h0 = W.height;
    this.on = true;
    W.height = (x, z) => {
      const u = x - CX,
        v = z - CZ,
        e = Math.min(HALF - Math.abs(u), HALF - Math.abs(v));
      if (e <= 0) return h0.call(W, x, z);
      const y = this.floor(u, v);
      return e < 9 ? Math.max(y, h0.call(W, x, z)) : y;
    };
    // no grass comes up through the stones
    const L = W.lush;
    if (L) {
      const N = Math.sqrt(L.length / 4),
        X = (v) => Math.floor((v / 2400 + 0.5) * N);
      this.kept = [];
      for (let j = X(CZ - HALF); j <= X(CZ + HALF); j++)
        for (let i = X(CX - HALF); i <= X(CX + HALF); i++) {
          const u = ((i + 0.5) / N - 0.5) * 2400 - CX,
            v = ((j + 0.5) / N - 0.5) * 2400 - CZ;
          if (Math.max(Math.abs(u), Math.abs(v)) > HALF - 3) continue;
          const o = (j * N + i) * 4;
          this.kept.push(o, L[o]);
          L[o] = 0;
        }
      W.ltex.needsUpdate = true;
    }
    const V = W.veg;
    if (V && V.wdata) {
      this.weeds = [];
      for (let i = 0; i < V.wdata.length; i += 8) if (Math.max(Math.abs(V.wdata[i] - CX), Math.abs(V.wdata[i + 2] - CZ)) < HALF - 3) this.weeds.push(i + 5, V.wdata[i + 5]), (V.wdata[i + 5] = 0);
      V.sq = null;
    }
  }
  unground() {
    const W = this.W;
    this.on = false;
    delete W.height;
    if (this.kept) {
      for (let i = 0; i < this.kept.length; i += 2) W.lush[this.kept[i]] = this.kept[i + 1];
      W.ltex.needsUpdate = true;
      this.kept = null;
    }
    if (this.weeds) {
      for (let i = 0; i < this.weeds.length; i += 2) W.veg.wdata[this.weeds[i]] = this.weeds[i + 1];
      W.veg.sq = null;
      this.weeds = null;
    }
  }
}
let made = null;
export const town = (W) => (made && made.W === W ? made : (made = new Town(W)));
export { N2, M, WAY, HOUSE };
