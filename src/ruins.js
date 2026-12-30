import { husk } from './armor.js';
import * as T from 'three';
import { clamp, lerp, rng, noise } from './util.js';
import { surface, SURF_HEAD, SURF_NORMAL } from './surface.js';
import { boxHit } from './world.js';
// Bombed-out places you can fly into: a town, a factory, farms, a petrol station, a viaduct and water towers.
// Everything is built from thin plates ("panels") with openings and blast damage cut out of them. The same cut gives
// the picture, the jagged edges and the colliders, so what looks open is open.
// clear: no trees or craters within this radius. r: the ground is levelled here (see FLAT in world.js).
export const RUINS = {
  town: { x: -450, z: 900, r: 150, clear: 126, yaw: 0.09, name: 'Ruined Town' },
  factory: { x: 470, z: 930, r: 112, clear: 84, yaw: -0.12, name: 'Factory' },
  farm: { x: 165, z: 1045, r: 52, clear: 40, yaw: 0.35, name: 'Farm' },
  farm2: { x: -905, z: -15, r: 52, clear: 40, yaw: -0.5, name: 'West Farm' },
  farm3: { x: 850, z: -105, r: 52, clear: 40, yaw: 1.2, name: 'East Farm' },
  petrol: { x: 76, z: 742, r: 36, clear: 27, yaw: -1.62, name: 'Gas Station' },
  tower: { x: -655, z: 760, r: 22, clear: 16, yaw: 0.3, name: 'Water Tower' },
  tower2: { x: 800, z: 500, r: 22, clear: 16, yaw: 0.9, name: 'East Water Tower' },
};
export const VIADUCT = { x: -560, z0: -8, z1: 296, name: 'Viaduct' };
export const RUIN_FLATS = Object.values(RUINS);
export function ruinClear(x, z) {
  for (const s of RUIN_FLATS) if (Math.abs(x - s.x) < s.clear && Math.abs(z - s.z) < s.clear && Math.hypot(x - s.x, z - s.z) < s.clear) return true;
  return Math.abs(x - VIADUCT.x) < 11 && z > VIADUCT.z0 - 14 && z < VIADUCT.z1 + 14;
}

// ---- colours ----
const CC = new Map(),
  tmpC = new T.Color();
const rgb = (h) => {
  let c = CC.get(h);
  if (!c) {
    tmpC.set(h);
    CC.set(h, (c = [tmpC.r, tmpC.g, tmpC.b]));
  }
  return c;
};
const CONC = '#8f8b81',
  CORE = '#a59f92',
  BRICK = '#76503f',
  RUST = '#6b4230',
  STEEL = '#5a5c58',
  CHAR = '#26221f';
// surface patterns in the shader
const K = { plain: 0, plaster: 1, panel: 2, paint: 3, floor: 4, metal: 5, brick: 6, paper: 7, ceil: 8, plank: 9, board: 10, tile: 11 };

// ---- material: wall patterns with relief and dirt, and baked daylight for the inside ----
// q = metres along and up the surface, pattern + grime / 2.5, daylight. Grime (0..0.4 on top of the number) is dirt that runs down from there.
// S0 S1 S2: the shared structure (surface.js) at 12, 2.4 and 0.5 m to a tile. C is the colour, gH the height in metres.
function ruinMat() {
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uS = { value: surface() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 q; varying vec4 vQ; varying float vD;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vQ=q; vD=-mvPosition.z;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vQ; varying float vD;\n' + SURF_HEAD)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec2 pq=vQ.xy; float k=floor(vQ.z+.5), gm=clamp((vQ.z-k)*2.5,0.,1.); vec3 C=diffuseColor.rgb;
 vec2 pw=fwidth(pq); float px=max(pw.x,pw.y)+1e-5, nf=1.-smoothstep(9.,20.,vD);
 vec4 S0=texture2D(uS,pq*.083+.37), S1=texture2D(uS,mat2(.92,.39,-.39,.92)*pq*.41+S0.ra*.06), S2=vec4(.5,0.,.5,.5);
 if(nf>0.) S2=mix(S2,texture2D(uS,pq*1.93),nf);
 float st=texture2D(uS,vec2(pq.x*.31,pq.y*.09)).b, w=S0.a*.55+S1.a*.33+S2.a*.12, ws=max(.012,fwidth(w)*.7);
 // cracks only here and there, so that nobody sees them come back
 float cr=S1.g*smoothstep(.45,.62,S0.a+S0.r*.2-.1), gr=(S1.r-.5)*.62+(S2.r-.5)*.62;
 gH=(S1.r-.5)*.0065+(S2.r-.5)*.0028*nf;
 if(k==1.||k==6.){ // plaster that has come off the bricks, or bricks only
  float e=w-.7, m=k==6.?1.:smoothstep(-ws,ws,e); float row=floor(pq.y/.13); vec2 b=vec2(pq.x/.34+.5*mod(row,2.),pq.y/.13), f=abs(fract(b)-.5), id=vec2(floor(b.x),row);
  float dn=(S2.r-.5)*.006*nf, h=hash(id), fd=clamp(1.6-pw.y*48.,0.,1.), fx=clamp(1.6-pw.x*36.,0.,1.), jn=max((1.-smoothstep(.005,.014+pw.x*.4,(.5-f.x)*.34+dn))*fx,(1.-smoothstep(.005,.014+pw.y*.4,(.5-f.y)*.13+dn))*fd);
  vec3 bc=(k==6.?C:vec3(.2,.105,.072))*(.75+.5*mix(.5,h,clamp(1.6-px*24.,0.,1.)))*(1.+gr*.7); bc=mix(bc,bc*vec3(.45,.42,.42),smoothstep(.75,.95,S1.a*.7+h*.3)*.6); bc=mix(bc,vec3(.285,.225,.175)*(1.+gr),jn*.62);
  // the edge of the plaster: broken, pale and thick, and it throws a little shade on the bricks
  float lip=smoothstep(-.035,-.006,e)*(1.-m); C*=1.-.09*smoothstep(-.14,-.03,e); C=mix(C,C*vec3(1.16,1.12,1.05),lip*.5);
  if(k==1.) bc*=1.-.5*(1.-smoothstep(0.,.03,e)); C=mix(C*(.952-.5*cr),bc,m);
  gH=mix(gH-cr*.004+lip*.002,gH*.8-.02-jn*.007+h*.003*fd,m); }
 else if(k==2.){ // cast panels of 3 m with a sealed gap round each, holes for the lifting bolts, and iron that shows where the concrete has burst
  vec2 g=pq/3., f=(.5-abs(fract(g)-.5))*3.; float e=min(f.x,f.y)-(S1.r-.5)*.03, h=hash(floor(g)); float j=line(e,.024,px), m=smoothstep(-ws,ws,w-.83);
  C*=.96+.08*h; C*=1.-.1*(1.-smoothstep(.0,.22,e))*(.4+1.2*st); C*=1.-.72*j;
  float hb=length(f-vec2(.62,.5)); C*=1.-.6*line(hb,.028,px); C=mix(C,C*vec3(.8,.62,.48),(1.-smoothstep(.0,.06,abs(f.x-.62)))*(1.-smoothstep(.0,.7,.5-f.y))*step(f.y,.5)*st*.7*step(fract(g.y),.5));
  float fl=pq.y/.5, fj=abs(fract(fl)-.5)*.5; C*=1.-.05*line(.25-fj,.008,px); C*=1.-.5*cr;
  vec2 rb=abs(fract(pq/vec2(.31,.27)+S0.r*.2)-.5)*vec2(.31,.27); float ir=max(line(rb.x,.009,px),line(rb.y,.009,px)); vec3 q=vec3(.33,.31,.28)*(.92+gr*1.3); q=mix(q,vec3(.16,.075,.04),max(ir*.85,smoothstep(.05,.0,min(rb.x,rb.y))*.3));
  C*=1.-.2*smoothstep(-.12,0.,w-.83)*(1.-m); C=mix(C,q*(1.-.4*(1.-smoothstep(0.,.03,w-.83))),m);
  gH+=-j*.012-m*.016+ir*m*.01-cr*.004-.003*line(.25-fj,.012,px)-.01*line(hb,.028,px); }
 else if(k==3.||k==7.){ float v=k==3.?.61:.66, e; vec3 u;
  if(k==3.){ // oil paint to the height of a man. It flakes down to the skim coat, and where that is gone too, to the grey underneath
   float y=pq.y-1.35+(S1.r-.5)*.012; C=mix(C*vec3(.53,.665,.605),C*1.09,clamp(y/px+.5,0.,1.)); C*=1.-.5*line(abs(y),.026,px); e=w-v; }
  else { // paper in lengths of 53 cm, torn downwards
   float a=pq.x/.53, s=abs(fract(a)-.5); C*=.955+.07*smoothstep(.47,.53,abs(fract(pq.x*2.4)-.5)*2.); C*=1.-.22*line((.5-s)*.53,.003,px)*nf; e=(S0.a*.3+S1.a*.26+S2.a*.14+st*.3)-v; }
  float m=smoothstep(-ws,ws,e), dp=smoothstep(.1-ws,.1+ws,e), lip=smoothstep(-.03,-.004,e)*(1.-m);
  u=mix(k==3.?vec3(.42,.38,.33):vec3(.43,.425,.45),k==3.?vec3(.315,.28,.24):vec3(.35,.34,.345),dp)*(1.+gr*(.2+.5*dp)); u*=1.-.5*cr; u*=1.-.42*(1.-smoothstep(0.,.03,e))-.3*dp*(1.-smoothstep(.1,.125,e));
  C*=1.-.12*smoothstep(-.12,-.02,e); C=mix(C,mix(C*1.25,vec3(.44,.42,.38),.35),lip*.75); C=mix(C,u,m*.93); C*=1.-.3*cr*(1.-m);
  gH=gH*(.35+.1*m+.3*dp*m)+lip*.0015-m*.0025-dp*m*.003-cr*.003; }
 else if(k==8.){ // ceiling: rings where water has come through, flakes that hang
  float r=S0.a*.75+S1.a*.25, e=w-.79, m=smoothstep(-ws,ws,e), q=fwidth(r)+.004; C=mix(C,C*vec3(.78,.735,.665),smoothstep(.6,.66,r)); C*=1.-vec3(.2,.27,.36)*(line(abs(r-.655),.007,q)+.6*line(abs(r-.74),.005,q)+.4*line(abs(r-.81),.004,q));
  float lip=smoothstep(-.03,-.004,e)*(1.-m); C*=1.+.12*lip; C=mix(C,vec3(.36,.335,.29)*(1.+gr)*(1.-.4*(1.-smoothstep(0.,.03,e))),m); C*=1.-.5*cr; gH=gH*.6+lip*.0015-m*.0025-cr*.004; }
 else if(k==4.){ // screed under dust and grit. Worn darker where people walk, the dust lies along the walls
  float ds=smoothstep(.2,.62,w+(.62-clamp(vQ.w,0.,1.))*.25); vec3 q=vec3(.29,.265,.23); C*=1.-.55*cr; C=mix(C*(.94+gr*.5),q*(.95+.12*S2.a),ds*.86);
  float g1=S2.r*.6+S1.r*.4, bt=smoothstep(.58,.72,g1), dk=smoothstep(.42,.3,g1); C*=1.-.26*dk; C=mix(C,mix(vec3(.36,.33,.29),vec3(.2,.1,.07),step(.8,S1.a)),bt*.5);
  C*=1.085+gr*.55; C*=1.-.16*smoothstep(.55,.8,st)*(1.-ds); gH=gH*.85+bt*.001-cr*.005*(1.-ds); }
 else if(k==11.){ // tiles of 20 cm with dark joints. Some have come off, and there the mortar shows
  vec2 b=pq/.2, f=(.5-abs(fract(b)-.5))*.2; float fd=clamp(1.3-fwidth(b.x+b.y)*1.6,0.,1.), h=hash(floor(b)), jn=line(min(f.x,f.y),.007,px)*fd, m=smoothstep(-ws,ws,w-.72+.12*(h-.5)*fd);
  C*=.93+.12*h; C=mix(C,C*.45,jn); C*=1.-.4*cr; C=mix(C,vec3(.36,.33,.28)*(1.+gr),m); gH=gH*(.2+.8*m)-jn*.002*(1.-m)-m*.006; }
 else if(k==9.||k==10.){ // planks: rows of them with gaps, or one board. The grain runs along pq.y
  float a=k==9.?pq.x/.24:.5, h=k==9.?fract(sin(floor(a)*91.7)*437.5):.2+.6*S0.a, o=k==9.?h:0., f=(.5-abs(fract(a)-.5))*.24, on=clamp(1.4-fwidth(a)*2.,0.,1.); vec2 gq=vec2(pq.x*1.7+o*7.,pq.y*.16+o*3.);
  float g1=texture2D(uS,gq).b, kn=smoothstep(.6,.72,S1.r)*nf; C*=(k==9.?.8:.86)+.35*h; C*=.86+.28*g1; C=mix(C,vec3(dot(C,vec3(.4,.5,.1)))*vec3(1.02,1.,.97),.1*S0.a); C*=1.-.4*kn;
  float gp=k==9.?line(f,.013,px)*on:0.; vec2 ne=vec2(f-.045,(abs(fract(pq.y/1.2+.5*h)-.5))*1.2); float nl=k==9.?line(length(ne),.007,px)*nf:0.; C*=1.-.75*gp; C=mix(C,vec3(.07,.045,.035),nl*.8); C*=1.-.35*smoothstep(.93,.99,g1)*nf;
  gH=gH*.4+(g1-.5)*.0035-gp*.014+(h-.5)*.006*on+nl*.001; }
 else if(k==11.){ // glazed tiles, 20 cm, with joints that have gone dark. Here and there one has come off with its mortar
  vec2 g=pq/.2, f=(.5-abs(fract(g)-.5))*.2; float h=hash(floor(g)), on=clamp(1.3-(pw.x+pw.y)*8.,0.,1.), j=line(min(f.x,f.y),.006,px)*on, m=max(smoothstep(-ws,ws,w-.76),step(.965,h)*step(.5,w)*on);
  C*=.93+.12*mix(.5,h,on); C*=1.-.4*cr*step(.5,h); C*=1.-.52*j; C=mix(C,vec3(.36,.33,.28)*(1.+gr),m); gH=gH*(.2+.8*m)-j*.003*(1.-m)-m*.007-cr*.002; }
 else if(k==5.){ // corrugated sheets, 35 cm to a wave. They rust from the seams, the bolts and the top edge
  float wv=sin(pq.x*18.), on=clamp(1.6-pw.x*9.,0.,1.), sx=(.5-abs(fract(pq.x/1.0472+.0833)-.5))*1.0472, sy=(.5-abs(fract(pq.y/1.9)-.5))*1.9; float sm=min(sx+.01,sy);
  vec2 bo=vec2(abs(fract(pq.x*18./6.28319-.25)-.5),abs(fract(pq.y/.95+.05)-.5))*vec2(.349,.95); bo.x=abs(bo.x); float bl=line(length(bo),.013,px), bs=(1.-smoothstep(.0,.05,bo.x))*(1.-smoothstep(.0,.3,abs(bo.y-.02)));
  C*=.8+.13*wv*on; float r=w*.5+st*.5, e=r-.595+.13*(1.-smoothstep(0.,.16,sm))+.1*bs, m=smoothstep(-.02,.14,e); C*=1.+(S2.b-.5)*.1;
  vec3 ru=mix(vec3(.235,.1,.048),vec3(.115,.058,.038),S1.a)*(1.+gr*1.1); C=mix(C,ru,m); C*=1.-.3*smoothstep(-.05,.0,e)*(1.-smoothstep(.0,.05,e)); C*=1.-.55*max(line(sx,.005,px),line(sy,.006,px)); C=mix(C,vec3(.13,.1,.08),bl*.8);
  gH=gH*(.25+.5*m)+wv*.0125*on+.004*step(fract(pq.x/1.0472+.0833),.5)*(1.-smoothstep(.0,.02,sx))+bl*.006; }
 else { C*=1.-.35*cr; } // everything else: concrete, wood and iron in small pieces
 C*=.935+.17*S0.a; if(k!=4.) C*=1.+gr*(k==9.||k==10.||k==5.?.35:.75);
 // rain and dust have run down, dirt from the floor, and from everything grime starts at: sills, soot over windows, the ceiling
 if(k!=4.&&k!=8.&&k>.5){ C*=1.-.24*smoothstep(.62,.95,st*.75+S0.a*.25); float dr=smoothstep(.0,.55,gm*1.25-(1.-st)*.7-(1.-S1.a)*.25); C*=1.-vec3(.42,.44,.46)*dr; }
 if(k==1.||k==3.||k==7.||k==2.){ float y=max(pq.y,0.), t=(1.-smoothstep(.0,.1+.5*S1.a*st+.12*S0.a,y)); C=mix(C,vec3(.12,.1,.078)*(.8+.5*S2.a),t*.5); }
 diffuseColor.rgb=max(C,0.);`,
      )
      .replace('#include <normal_fragment_maps>', SURF_NORMAL)
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
 float ao=clamp(vQ.w,0.,1.)*(k==8.?1.9:1.); reflectedLight.indirectDiffuse*=ao*clamp(1.+gR*1.1,.45,1.6); reflectedLight.directDiffuse*=mix(1.,smoothstep(.72,1.,ao),smoothstep(46.,68.,vD));`,
      );
  };
  m.customProgramCacheKey = () => 'ruin';
  return m;
}

// ---- vertex buffer: 13 numbers per corner (position, normal, colour, pattern), grows by doubling ----
const VN = 13;
class Buf {
  constructor() {
    this.a = new Float32Array(VN * 4096);
    this.i = new Uint32Array(8192);
    this.k = 0;
    this.n = 0;
  }
  v(x, y, z, nx, ny, nz, c, sh, u, w, kind, ao) {
    let o = this.k * VN;
    if (o + VN > this.a.length) {
      const b = new Float32Array(this.a.length * 2);
      b.set(this.a);
      this.a = b;
    }
    const a = this.a;
    a[o++] = x;
    a[o++] = y;
    a[o++] = z;
    a[o++] = nx;
    a[o++] = ny;
    a[o++] = nz;
    a[o++] = c[0] * sh;
    a[o++] = c[1] * sh;
    a[o++] = c[2] * sh;
    a[o++] = u;
    a[o++] = w;
    a[o++] = kind;
    a[o] = ao;
    return this.k++;
  }
  t(a, b, c) {
    if (this.n + 3 > this.i.length) {
      const q = new Uint32Array(this.i.length * 2);
      q.set(this.i);
      this.i = q;
    }
    this.i[this.n++] = a;
    this.i[this.n++] = b;
    this.i[this.n++] = c;
  }
  f(a, b, c, d) {
    this.t(a, b, c);
    this.t(a, c, d);
  }
  mesh(mat, shadow = true) {
    const g = new T.BufferGeometry(),
      b = new T.InterleavedBuffer(this.a.slice(0, this.k * VN), VN);
    g.setAttribute('position', new T.InterleavedBufferAttribute(b, 3, 0));
    g.setAttribute('normal', new T.InterleavedBufferAttribute(b, 3, 3));
    g.setAttribute('color', new T.InterleavedBufferAttribute(b, 3, 6));
    g.setAttribute('q', new T.InterleavedBufferAttribute(b, 4, 9));
    const ix = this.i.subarray(0, this.n);
    g.setIndex(new T.BufferAttribute(this.k > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 1));
    g.computeBoundingSphere();
    const m = new T.Mesh(g, mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    this.a = this.i = null;
    return m;
  }
}
const FACES = [
  // normal, then four corners (counter-clockwise from outside)
  [0, 1, 0, -1, 1, 1, 1, 1, 1, 1, 1, -1, -1, 1, -1],
  [0, -1, 0, -1, -1, -1, 1, -1, -1, 1, -1, 1, -1, -1, 1],
  [0, 0, 1, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1],
  [0, 0, -1, 1, -1, -1, -1, -1, -1, -1, 1, -1, 1, 1, -1],
  [1, 0, 0, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1, 1, 1],
  [-1, 0, 0, -1, -1, -1, -1, -1, 1, -1, 1, 1, -1, 1, -1],
];

// A local frame with drawing and colliders. Local x and z turn with yaw, y is metres above the ground floor.
class Frame {
  constructor(W, x, z, yaw, seed, y) {
    this.W = W;
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.c = Math.cos(yaw);
    this.s = Math.sin(yaw);
    this.y = y ?? W.height(x, z);
    this.R = rng(seed);
    this.seed = seed;
    this.sh = new Buf(); // walls and floors
    this.dt = new Buf(); // furniture, rebar, small rubble: only drawn nearby
    this.D = []; // blast damage
    this.things = []; // furniture you can fly through, but nobody stands in
    this.paths = []; // flying lines that must stay clear
    this.far = 75;
  }
  w(x, y, z) {
    return [this.x + x * this.c + z * this.s, this.y + y, this.z - x * this.s + z * this.c];
  }
  gy(x, z) {
    // ground level in local height
    return this.W.height(this.x + x * this.c + z * this.s, this.z - x * this.s + z * this.c) - this.y;
  }
  rr(a, b) {
    return a + this.R() * (b - a);
  }
  pick(a) {
    return a[(this.R() * a.length) | 0];
  }
  ao() {
    return 1;
  }
  // collider, y = bottom
  solid(x, y, z, w, h, d, yaw = 0) {
    const a = this.x + x * this.c + z * this.s,
      b = this.z - x * this.s + z * this.c,
      t = this.yaw + yaw,
      c = Math.cos(t),
      s = Math.sin(t),
      ex = (Math.abs(w * c) + Math.abs(d * s)) / 2 + 0.6,
      ez = (Math.abs(w * s) + Math.abs(d * c)) / 2 + 0.6;
    this.W.solids.addBox({ x: a, z: b, y0: this.y + y, y1: this.y + y + h, hx: w / 2, hz: d / 2, c, s, owner: this.name }, a - ex, a + ex, b - ez, b + ez);
    this.W.ruinSolids++;
  }
  // box centred on (x,y,z). o: yaw pitch roll, tx tz shrink the top, solid, kind, sh, ao, skip bottom face with nb
  box(x, y, z, w, h, d, col, o = {}) {
    const B = o.shell ? this.sh : this.dt,
      ya = this.yaw + (o.yaw || 0),
      c1 = Math.cos(ya),
      s1 = Math.sin(ya),
      c2 = Math.cos(o.pitch || 0),
      s2 = Math.sin(o.pitch || 0),
      c3 = Math.cos(o.roll || 0),
      s3 = Math.sin(o.roll || 0),
      X = this.x + x * this.c + z * this.s,
      Z = this.z - x * this.s + z * this.c,
      Y = this.y + y,
      m = [c1 * c3 + s1 * s2 * s3, s1 * s2 * c3 - c1 * s3, s1 * c2, c2 * s3, c2 * c3, -s2, c1 * s2 * s3 - s1 * c3, s1 * s3 + c1 * s2 * c3, c1 * c2],
      C = rgb(col),
      sh = o.sh ?? 0.86 + this.R() * 0.24,
      ao = o.ao ?? this.ao(x, y, z, 0, 0, 0),
      kd = o.kind || 0,
      tx = o.tx ?? 1,
      tz = o.tz ?? 1,
      W = w / 2,
      H = h / 2,
      D = d / 2,
      off = X * 0.7 + Z * 0.3;
    const e = H + Math.abs(s2) * D + Math.abs(s3) * W; // higher when it leans
    if (!o.shell && !o.solid) this.things.push({ x: X, z: Z, y0: Y - e, y1: Y + e, hx: W, hz: D, c: c1, s: s1 });
    for (let f = o.nb ? 1 : 0; f < 6; f++) {
      const F = FACES[o.nb && f === 1 ? 0 : f];
      const nx = m[0] * F[0] + m[1] * F[1] + m[2] * F[2],
        ny = m[3] * F[0] + m[4] * F[1] + m[5] * F[2],
        nz = m[6] * F[0] + m[7] * F[1] + m[8] * F[2],
        // wood: the grain runs the long way, and what is narrow is one board
        su = F[0] ? d : w,
        sv = F[1] ? d : h,
        turn = kd === K.plank && su > sv,
        kf = kd === K.plank && Math.min(su, sv) < 0.5 ? K.board : kd;
      let k0 = 0;
      for (let i = 0; i < 4; i++) {
        const up = F[4 + i * 3] > 0,
          a = F[3 + i * 3] * W * (up ? tx : 1),
          b = F[4 + i * 3] * H,
          e = F[5 + i * 3] * D * (up ? tz : 1) + (up && o.sz ? o.sz : 0),
          u = (F[0] ? e : a) + off,
          v = (F[1] ? e : b) + Y;
        const k = B.v(
          X + m[0] * a + m[1] * b + m[2] * e,
          Y + m[3] * a + m[4] * b + m[5] * e,
          Z + m[6] * a + m[7] * b + m[8] * e,
          nx,
          ny,
          nz,
          C,
          sh,
          turn ? v : u,
          turn ? u : v,
          kf,
          ny < -0.5 ? ao * 0.7 : ao,
        );
        if (!i) k0 = k;
      }
      B.f(k0, k0 + 1, k0 + 2, k0 + 3);
    }
    if (o.solid) this.solid(x, y - h / 2, z, w, h, d, o.yaw || 0);
    return this;
  }
  // bar from a to b. n > 0 adds n small colliders along it
  beam(a, b, t, col, n = 0, o = {}) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      l = Math.hypot(dx, dy, dz) || 1e-3;
    this.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o.w || t, t, l, col, {
      ...o,
      yaw: Math.atan2(dx, dz),
      pitch: -Math.asin(clamp(dy / l, -1, 1)),
      solid: false,
    });
    const W = o.w || t,
      y = Math.atan2(dx, dz),
      hl = Math.hypot(dx, dz) / Math.max(1, n);
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n,
        hh = Math.abs(dy) / n + t;
      this.solid(a[0] + dx * f, a[1] + dy * f - hh / 2, a[2] + dz * f, W, hh, hl + 0.02, y);
    }
    return this;
  }
  cyl(x, y, z, r, h, col, o = {}) {
    // standing or lying (axis 'x' or 'z') tube, y = centre. open: no caps, seen from both sides
    const B = o.det ? this.dt : this.sh,
      n = o.seg || 14,
      r2 = o.r2 ?? r,
      ax = o.axis || 'y',
      C = rgb(col),
      sh = o.sh ?? 1,
      kd = o.kind || 0,
      P = (a, t, R) => {
        const c = Math.cos(a) * R,
          s = Math.sin(a) * R;
        return ax === 'y' ? this.w(x + c, y + t, z + s) : ax === 'x' ? this.w(x + t, y + c, z + s) : this.w(x + s, y + c, z + t);
      },
      N = (a) => {
        const o0 = this.w(x, y, z),
          p = P(a, 0, 1);
        return [p[0] - o0[0], p[1] - o0[1], p[2] - o0[2]];
      },
      ao = o.ao ?? this.ao(x, y, z, 0, 0, 0);
    for (let i = 0; i < n; i++) {
      if (o.skip && o.skip(i)) continue;
      const a = (i / n) * 6.28319,
        b = ((i + 1) / n) * 6.28319,
        na = N(a),
        nb = N(b),
        ry = o.rag ? (k) => h / 2 - o.rag * noise((k % n) * 1.7 + this.seed, 3) : () => h / 2,
        q = [P(a, -h / 2, r), P(b, -h / 2, r), P(b, ry(i + 1), r2), P(a, ry(i), r2)],
        nn = [na, nb, nb, na],
        uu = [(i / n) * 6.28 * r, ((i + 1) / n) * 6.28 * r];
      const put = (s) => {
        const id = q.map((p, j) =>
          B.v(
            p[0],
            p[1],
            p[2],
            nn[j][0] * s,
            nn[j][1] * s,
            nn[j][2] * s,
            C,
            sh * (s < 0 ? 0.5 : 1),
            uu[j === 1 || j === 2 ? 1 : 0],
            j > 1 ? h : 0,
            kd,
            s < 0 ? ao * 0.5 : ao,
          ),
        );
        s > 0 ? B.f(id[3], id[2], id[1], id[0]) : B.f(id[0], id[1], id[2], id[3]);
      };
      put(1);
      if (o.open) put(-1);
      else
        for (const s of [1, -1]) {
          const cn = ax === 'y' ? [0, s, 0] : ax === 'x' ? [this.c * s, 0, -this.s * s] : [this.s * s, 0, this.c * s],
            m = P(0, (s * h) / 2, 0),
            e = s > 0 ? [q[2], q[3]] : [q[0], q[1]],
            i0 = B.v(m[0], m[1], m[2], cn[0], cn[1], cn[2], C, sh, 0, 0, kd, ao);
          for (const p of e) B.v(p[0], p[1], p[2], cn[0], cn[1], cn[2], C, sh, 0.5, 0.5, kd, ao);
          B.t(i0, i0 + 1, i0 + 2);
        }
    }
    if (o.solid)
      for (const q of [0, Math.PI / 4]) for (const f of [1, 0]) this.solid(x, y - h / 2, z, r * (f ? 1.85 : 0.77), h, r * (f ? 0.77 : 1.85), q);
  }
  // blast hole. s: opens towards the sky and lets light in
  hole(x, y, z, rx, ry, rz, o = {}) {
    this.D.push({ x, y, z, rx, ry: ry ?? rx, rz: rz ?? rx, m: Math.min(rx, ry ?? rx, rz ?? rx), lit: o.lit ?? 1, p: o.p || 2.6, n: o.n ?? 0.8 });
    return this;
  }
  // metres from the edge of the damage, negative means gone
  dmg(x, y, z) {
    let b = 9;
    for (const e of this.D) {
      const a = Math.abs(x - e.x) / e.rx,
        c = Math.abs(y - e.y) / e.ry,
        d = Math.abs(z - e.z) / e.rz;
      if (a > 1.8 || c > 1.8 || d > 1.8) continue;
      const q = Math.pow(Math.pow(a, e.p) + Math.pow(c, e.p) + Math.pow(d, e.p), 1 / e.p),
        v = (q - 1) * e.m + (noise(x * 0.9 + y * 0.7 + this.seed, z * 0.9 - y * 0.8 + this.seed * 3) - 0.5) * e.n * Math.min(1.3, 0.35 + e.m * 0.3);
      if (v < b) b = v;
    }
    return b;
  }
  // Thin plate with openings and damage. ax 'z': wall along x at z=c, 'x': wall along z at x=c, 'y': floor at y=c (centre).
  // A is the side towards +axis, B towards -axis: {col, kind, ext, v0} where col can be (u,v)=>colour.
  panel(P) {
    const { ax, c, t } = P,
      ops = P.ops || [],
      D = P.whole ? [] : this.D,
      lines = (lo, hi, k) => {
        const fix = [lo, hi];
        for (const o of ops)
          for (const e of [o[k * 2], o[k * 2 + 1]]) if (e > lo + 0.02 && e < hi - 0.02 && !fix.some((q) => Math.abs(q - e) < 0.02)) fix.push(e);
        for (const e of P[k ? 'vs' : 'us'] || []) if (e > lo + 0.02 && e < hi - 0.02) fix.push(e);
        for (const e of D) {
          const n = ax === 'z' ? Math.abs(c - e.z) / e.rz : ax === 'x' ? Math.abs(c - e.x) / e.rx : Math.abs(c - e.y) / e.ry;
          if (n > 1.25) continue;
          const f = Math.pow(Math.max(0.06, 1 - Math.pow(n, e.p)), 1 / e.p),
            m = k ? (ax === 'y' ? e.z : e.y) : ax === 'x' ? e.z : e.x,
            r = (k ? (ax === 'y' ? e.rz : e.ry) : ax === 'x' ? e.rz : e.rx) * f + 0.5,
            a = Math.max(lo, m - r),
            b = Math.min(hi, m + r);
          if (b <= a) continue;
          // nothing of this hole may touch the plate in the other direction
          const m2 = k ? (ax === 'x' ? e.z : e.x) : ax === 'y' ? e.z : e.y,
            r2 = (k ? (ax === 'x' ? e.rz : e.rx) : ax === 'y' ? e.rz : e.ry) + 0.5;
          if (k ? m2 + r2 < P.u0 || m2 - r2 > P.u1 : m2 + r2 < P.v0 || m2 - r2 > P.v1) continue;
          const q = Math.max(1, Math.ceil((b - a) / clamp(r / 4.5, 0.42, 0.8)));
          for (let i = 0; i <= q; i++) {
            const g = a + ((b - a) * i) / q;
            if (!fix.some((h) => Math.abs(h - g) < 0.22)) fix.push(g);
          }
        }
        fix.sort((a, b) => a - b);
        const out = [fix[0]],
          st = P.step || 3;
        for (let i = 1; i < fix.length; i++) {
          const g = fix[i] - fix[i - 1],
            n = Math.ceil(g / st);
          for (let j = 1; j <= n; j++) out.push(fix[i - 1] + (g * j) / n);
        }
        return out;
      },
      U = lines(P.u0, P.u1, 0),
      V = lines(P.v0, P.v1, 1),
      nu = U.length - 1,
      nv = V.length - 1,
      cell = new Uint8Array(nu * nv), // 1 there, 2 opening, 0 blown away
      at = (u, v) => (ax === 'z' ? this.dmg(u, v, c) : ax === 'x' ? this.dmg(c, v, u) : this.dmg(u, c, v));
    let any = false;
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const u = (U[i] + U[i + 1]) / 2,
          v = (V[j] + V[j + 1]) / 2;
        let k = 1;
        for (const o of ops)
          if (u > o[0] && u < o[1] && v > o[2] && v < o[3]) {
            k = 2;
            break;
          }
        if (k === 1 && D.length && at(u, v) < 0) {
          k = 0;
          any = true;
        }
        cell[j * nu + i] = k;
      }
    if (any && nu * nv > 4) {
      // drop loose pieces hanging in the air
      const seen = new Uint8Array(nu * nv);
      for (let s = 0; s < nu * nv; s++) {
        if (cell[s] !== 1 || seen[s]) continue;
        const st = [s],
          L = [];
        seen[s] = 1;
        let ar = 0,
          edge = 0;
        while (st.length) {
          const q = st.pop(),
            i = q % nu,
            j = (q / nu) | 0;
          L.push(q);
          ar += (U[i + 1] - U[i]) * (V[j + 1] - V[j]);
          if (!i || i === nu - 1 || (ax === 'y' ? !j || j === nv - 1 : !j)) edge = 1;
          for (const [a, b] of [
            [i - 1, j],
            [i + 1, j],
            [i, j - 1],
            [i, j + 1],
          ])
            if (a >= 0 && b >= 0 && a < nu && b < nv && !seen[b * nu + a] && cell[b * nu + a] === 1) {
              seen[b * nu + a] = 1;
              st.push(b * nu + a);
            }
        }
        if (ar < (edge ? 0.5 : 3)) for (const q of L) cell[q] = 0;
      }
    }
    // corner positions, pulled onto the ragged edge of the hole
    const cu = new Float32Array((nu + 1) * (nv + 1)),
      cv = new Float32Array((nu + 1) * (nv + 1)),
      G = (i, j) => (i < 0 || j < 0 || i >= nu || j >= nv ? 3 : cell[j * nu + i]);
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const k = j * (nu + 1) + i;
        let u = U[i],
          v = V[j];
        if (any) {
          const a = G(i - 1, j - 1),
            b = G(i, j - 1),
            d = G(i - 1, j),
            e = G(i, j),
            gone = !a || !b || !d || !e,
            has = a === 1 || b === 1 || d === 1 || e === 1;
          if (gone && has && a !== 2 && b !== 2 && d !== 2 && e !== 2) {
            const h = 0.12,
              d0 = at(u, v),
              gu = (at(u + h, v) - at(u - h, v)) / (2 * h),
              gv = (at(u, v + h) - at(u, v - h)) / (2 * h),
              g2 = gu * gu + gv * gv + 0.05,
              su = Math.min(i ? U[i] - U[i - 1] : 9, i < nu ? U[i + 1] - U[i] : 9) * 0.45,
              sv = Math.min(j ? V[j] - V[j - 1] : 9, j < nv ? V[j + 1] - V[j] : 9) * 0.45;
            if (i && i < nu) u += clamp((-d0 * gu) / g2, -su, su);
            if (j && j < nv) v += clamp((-d0 * gv) / g2, -sv, sv);
          }
        }
        cu[k] = u;
        cv[k] = v;
      }
    const pos = (u, v, n) => (ax === 'z' ? [u, v, c + n] : ax === 'x' ? [c + n, v, u] : [u, c + n, v]),
      B = P.det ? this.dt : this.sh,
      flip = ax !== 'z',
      h = t / 2,
      wn = (x, y, z) => [x * this.c + z * this.s, y, -x * this.s + z * this.c];
    for (const s of [1, -1]) {
      const F = s > 0 ? P.A : P.B;
      if (!F) continue;
      const l = ax === 'z' ? [0, 0, s] : ax === 'x' ? [s, 0, 0] : [0, s, 0],
        N = wn(...l),
        fn = typeof F.col === 'function',
        kd = F.kind || 0,
        vo = F.v0 || 0;
      for (let j = 0; j < nv; j++)
        for (let i = 0; i < nu; i++) {
          if (cell[j * nu + i] !== 1) continue;
          const mu = (U[i] + U[i + 1]) / 2,
            mv = (V[j] + V[j + 1]) / 2,
            C = rgb(fn ? F.col(mu, mv) : F.col),
            // dirt runs down from the sill of a window, and inside from the ceiling (ruinMat)
            dirt = ax === 'y' ? 0 : ops.some((o) => mu > o[0] && mu < o[1] && Math.abs(V[j + 1] - o[2]) < 0.03) ? (F.ext ? 1 : 0.6) : !F.ext && j === nv - 1 ? 0.7 : 0,
            id = [];
          for (const [a, b] of [
            [i, j],
            [i + 1, j],
            [i + 1, j + 1],
            [i, j + 1],
          ]) {
            const q = b * (nu + 1) + a,
              u = cu[q],
              v = cv[q],
              p = pos(u, v, s * h),
              pw = this.w(p[0], p[1], p[2]);
            let ao, sh;
            if (F.ext) {
              ao = ax === 'y' ? 1 : 0.62 + 0.38 * clamp((p[1] + 0.5) / 3, 0, 1);
              sh = this.soot(p[0], p[1], p[2]);
            } else {
              const e = pos(u + (mu - u) * 0.12, v + (mv - v) * 0.12, s * (h + 0.12));
              ao = this.ao(e[0], e[1], e[2], l[0], l[1], l[2]);
              sh = 1;
            }
            id.push(B.v(pw[0], pw[1], pw[2], N[0], N[1], N[2], C, sh, u + this.seed * 7.3, v - vo, kd + 0.4 * Math.max(b > j ? dirt : 0, Math.min(1, (1 - sh) * 1.25)), ao));
          }
          s > 0 !== flip ? B.f(id[0], id[1], id[2], id[3]) : B.f(id[3], id[2], id[1], id[0]);
        }
    }
    // edges
    const EC = rgb(P.E || CORE),
      OC = rgb(P.O || P.E || CORE);
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        if (cell[j * nu + i] !== 1) continue;
        for (const [a, b, i0, j0, i1, j1, gu, gv] of [
          [i - 1, j, i, j, i, j + 1, -1, 0],
          [i + 1, j, i + 1, j + 1, i + 1, j, 1, 0],
          [i, j - 1, i + 1, j, i, j, 0, -1],
          [i, j + 1, i, j + 1, i + 1, j + 1, 0, 1],
        ]) {
          const g = G(a, b);
          if (g === 1 || (g === 3 && !P.rim)) continue;
          const q0 = j0 * (nu + 1) + i0,
            q1 = j1 * (nu + 1) + i1,
            l = pos(gu, gv, 0),
            z = pos(0, 0, 0),
            N = wn(l[0] - z[0], l[1] - z[1], l[2] - z[2]),
            C = g === 2 ? OC : EC,
            id = [];
          for (const [q, n] of [
            [q0, h],
            [q0, -h],
            [q1, -h],
            [q1, h],
          ]) {
            const p = pos(cu[q], cv[q], n),
              pw = this.w(p[0], p[1], p[2]);
            id.push(
              B.v(pw[0], pw[1], pw[2], N[0], N[1], N[2], C, g ? 0.9 : 1, cu[q] + cv[q], n + p[1], g ? 0 : P.ek || 0, P.eao || (g === 2 ? 0.6 : 0.8)),
            );
          }
          flip ? B.f(id[0], id[1], id[2], id[3]) : B.f(id[3], id[2], id[1], id[0]);
          if (!g && P.rebar && this.R() < 0.75) {
            // bent reinforcement bars out of the broken edge
            const n = 1 + ((this.R() * 2) | 0);
            for (let m = 0; m < n; m++) {
              const f = this.R(),
                p = pos(lerp(cu[q0], cu[q1], f), lerp(cv[q0], cv[q1], f), 0),
                L = this.rr(0.25, 0.9),
                e = pos(gu, gv, 0).map((v, i) => v - z[i]),
                q = [p[0] + e[0] * L * 0.6, p[1] + e[1] * L * 0.6 + (ax === 'y' ? -0.05 : 0), p[2] + e[2] * L * 0.6],
                r = [q[0] + e[0] * L * 0.3 + this.rr(-0.2, 0.2), q[1] - L * this.rr(0.1, 0.7), q[2] + e[2] * L * 0.3 + this.rr(-0.2, 0.2)];
              this.beam(p, q, 0.022, '#4a3529', 0, { ao: 0.7 });
              this.beam(q, r, 0.022, '#4a3529', 0, { ao: 0.7 });
            }
          }
        }
      }
    if (P.ghost) return;
    // colliders: as few boxes as possible
    const used = new Uint8Array(nu * nv);
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        if (used[j * nu + i] || cell[j * nu + i] !== 1) continue;
        let a = i;
        while (a + 1 < nu && cell[j * nu + a + 1] === 1 && !used[j * nu + a + 1]) a++;
        let b = j;
        grow: while (b + 1 < nv) {
          for (let q = i; q <= a; q++) if (cell[(b + 1) * nu + q] !== 1 || used[(b + 1) * nu + q]) break grow;
          b++;
        }
        for (let r = j; r <= b; r++) for (let q = i; q <= a; q++) used[r * nu + q] = 1;
        const u0 = U[i],
          u1 = U[a + 1],
          v0 = V[j],
          v1 = V[b + 1],
          mu = (u0 + u1) / 2;
        if (ax === 'z') this.solid(mu, v0, c, u1 - u0, v1 - v0, t);
        else if (ax === 'x') this.solid(c, v0, mu, t, v1 - v0, u1 - u0);
        else this.solid(mu, c - h, (v0 + v1) / 2, u1 - u0, t, v1 - v0);
      }
  }
  soot() {
    return 1;
  }
  // rubble heap with colliders
  heap(x, z, r, h, col = '#7a7265', o = {}) {
    const n = 14,
      m = 4,
      C = rgb(col),
      B = this.sh,
      y0 = o.y ?? this.gy(x, z) - 0.15,
      sx = o.sx || 1,
      ht = (a, k) => {
        const q = k / m;
        return (
          h * Math.pow(1 - q, 1.25) * (0.4 + 1.2 * noise(Math.cos(a) * k * 1.4 + this.seed + x, Math.sin(a) * k * 1.4 + z)) - (k === m ? 0.25 : 0)
        );
      },
      P = (i, k) => {
        const a = ((i % n) / n) * 6.28319,
          q = (k / m) * r * (0.8 + 0.4 * noise((i % n) * 1.3 + this.seed, k * 0.7 + x));
        return [x + Math.cos(a) * q * sx, y0 + ht(a, k), z + Math.sin(a) * q];
      };
    for (let k = 0; k < m; k++)
      for (let i = 0; i < n; i++) {
        const q = [P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k)],
          a = q[1].map((v, j) => v - q[2][j]),
          b = q[3].map((v, j) => v - q[2][j]),
          nx = b[1] * a[2] - b[2] * a[1],
          ny = b[2] * a[0] - b[0] * a[2],
          nz = b[0] * a[1] - b[1] * a[0],
          l = Math.hypot(nx, ny, nz) || 1,
          sg = ny < 0 ? -1 : 1,
          N = [((nx * this.c + nz * this.s) / l) * sg, (ny / l) * sg, ((-nx * this.s + nz * this.c) / l) * sg],
          s = 0.72 + this.R() * 0.5,
          id = q.map((p) => {
            const w = this.w(...p);
            return B.v(w[0], w[1], w[2], N[0], N[1], N[2], C, s, p[0], p[2], 0, o.ao ?? this.ao(p[0], p[1] + 0.3, p[2], 0, 1, 0));
          });
        B.f(id[3], id[2], id[1], id[0]);
      }
    for (let i = 0; i < r * 13; i++) {
      const a = this.R() * 6.28,
        q = Math.sqrt(this.R()) * 1.15,
        k = this.rr(0.15, 0.7),
        px = x + Math.cos(a) * q * r * sx,
        pz = z + Math.sin(a) * q * r;
      if (q > 1 && this.nearPath(px, y0, pz, 0.6)) continue;
      this.box(
        px,
        y0 + Math.max(0.1, h * Math.pow(Math.max(0, 1 - q), 1.25)),
        pz,
        k * 1.7,
        k * 0.45,
        k,
        this.pick([col, CORE, BRICK, CONC, '#6b6359']),
        {
          yaw: this.R() * 6,
          pitch: this.rr(-0.6, 0.6),
          roll: this.rr(-0.6, 0.6),
        },
      );
    }
    const a = this.R() * 3;
    if (o.ghost) return;
    this.solid(x, y0, z, r * 1.35 * sx, h * 0.36, r * 1.35, sx === 1 ? a : 0);
    this.solid(x, y0, z, r * 0.8 * sx, h * 0.62, r * 0.8, sx === 1 ? a + 0.6 : 0);
    this.solid(x, y0, z, r * 0.4 * sx, h * 0.88, r * 0.4, 0);
  }
  scrap(x, y, z, n, r, cols, o = {}) {
    for (let i = 0; i < n; i++) {
      const k = this.rr(0.08, 0.38);
      this.box(x + this.rr(-r, r), y + k * 0.18, z + this.rr(-r, r) * (o.sz || 1), k * 1.8, k * 0.4, k, this.pick(cols), {
        yaw: this.R() * 6,
        pitch: this.rr(-0.4, 0.4),
        roll: this.rr(-0.4, 0.4),
        ...o,
      });
    }
  }
  // sagging wire
  wire(a, b, sag, t = 0.03, n = 5, col = '#1d1b19') {
    let p = a;
    for (let i = 1; i <= n; i++) {
      const f = i / n,
        q = [lerp(a[0], b[0], f), lerp(a[1], b[1], f) - sag * 4 * f * (1 - f), lerp(a[2], b[2], f)];
      this.beam(p, q, t, col, 0, { ao: 0.8, sh: 1 });
      p = q;
    }
  }
  nearPath(x, y, z, r) {
    for (const p of this.paths)
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1],
          b = p[i],
          dx = b[0] - a[0],
          dy = b[1] - a[1],
          dz = b[2] - a[2],
          t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz + 1e-6), 0, 1);
        if (Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t) < r + 0.55 && Math.abs(y - a[1] - dy * t) < r + 1.2) return true;
      }
    return false;
  }
  done(mat) {
    const o = [];
    if (this.sh.k) o.push(this.sh.mesh(mat));
    if (this.dt.k) {
      const l = new T.LOD(),
        m = this.dt.mesh(mat, false),
        s = m.geometry.boundingSphere,
        c = s.center;
      l.position.copy(c);
      m.position.set(-c.x, -c.y, -c.z);
      l.addLevel(m, 0);
      l.addLevel(new T.Object3D(), this.far + s.radius * 0.6);
      o.push(l);
    }
    for (const m of o) {
      this.W.scene.add(m);
      if (!m.isLOD) m.matrixAutoUpdate = false;
    }
    this.o = o;
    this.sh = this.dt = null;
  }
}

// ---- building with floors, rooms and corridors ----
const WALLS = ['#9ba49c', '#b0a68a', '#aab0a8', '#b3a292', '#a3a88f', '#bdb7a6', '#99a1a6', '#b09a8c'];
class Bld extends Frame {
  constructor(W, S, o) {
    const p = S.w(o.x, 0, o.z),
      yaw = S.yaw + (o.yaw || 0),
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    let y = -99;
    for (const a of [-0.5, 0, 0.5])
      for (const b of [-0.5, 0, 0.5]) y = Math.max(y, W.height(p[0] + a * o.w * c + b * o.d * s, p[2] - a * o.w * s + b * o.d * c));
    super(W, p[0], p[2], yaw, o.seed, y + 0.14);
    this.o = o;
    this.name = o.name;
    this.fh = o.fh || 3;
    this.rf = [];
    this.soots = [];
    this.later = [];
    (W.blds ||= []).push(this); // so that uav.js can tell which room somebody is in
  }
  room(f, x0, x1, z0, z1, o) {
    const r = { f, x0, x1, z0, z1, y: f * this.fh, x: (x0 + x1) / 2, z: (z0 + z1) / 2, ops: [], ...o };
    (this.rf[f] = this.rf[f] || []).push(r);
    return r;
  }
  at(x, y, z) {
    const l = this.rf[Math.floor(y / this.fh + 0.04)];
    if (l) for (const r of l) if (x > r.x0 - 0.02 && x < r.x1 + 0.02 && z > r.z0 - 0.02 && z < r.z1 + 0.02) return r;
    return null;
  }
  // opening that lights a room: position, inward normal, area, strength
  light(r, x, y, z, nx, nz, a, k = 1) {
    if (r) r.ops.push([x, y, z, nx, nz, a, k]);
  }
  // baked daylight at a point, 0..1
  ao(x, y, z, nx, ny, nz) {
    let a = 0.6;
    const r = this.at(x, y, z),
      flat = nx || ny || nz;
    if (r)
      for (const o of r.ops) {
        const dx = o[0] - x,
          dy = o[1] - y,
          dz = o[2] - z,
          d2 = dx * dx + dy * dy + dz * dz + 0.15,
          d = Math.sqrt(d2),
          co = Math.max(0.12, -(dx * o[3] + dz * o[4]) / d),
          cp = flat ? Math.max(0.16, (dx * nx + dy * ny + dz * nz) / d) : 0.6;
        a += (2.6 * o[5] * o[6] * co * cp) / (3.1 * d2 + o[5]);
      }
    for (const e of this.D) {
      if (!e.lit) continue;
      const q = Math.sqrt(((x - e.x) / e.rx) ** 2 + ((y - e.y) / e.ry) ** 2 + ((z - e.z) / e.rz) ** 2);
      if (q < 3.5) {
        const m = Math.max(0, (q - 0.8) * e.m);
        a += (0.62 * e.lit) / (1 + m * m * 0.4);
      }
    }
    return Math.min(1, a);
  }
  soot(x, y, z) {
    let s = 1;
    for (const o of this.soots) {
      if (y < o[1] - 0.3 || y > o[1] + 3 || Math.abs(x - o[0]) + Math.abs(z - o[2]) > 2.6) continue;
      const k = Math.max(0, 1 - Math.max(0, y - o[1]) / 2.8) * Math.max(0, 1 - Math.max(0, Math.abs(x - o[0]) + Math.abs(z - o[2]) - 0.9) / 1.5);
      s = Math.min(s, 1 - 0.8 * k);
    }
    return s;
  }
}

// Blocks of flats, school, hospital, shops and town houses. Local +z is the front.
// o: w d floors bays stairs:[bay] cw(corridor) style roof shop hit:(b)=>damage paths:(b)=>[...]
function block(W, S, o) {
  const b = new Bld(W, S, o),
    { w, d, floors: n } = o,
    fh = b.fh,
    te = 0.32,
    ti = 0.16,
    ts = 0.22,
    cw = o.cw || 2.3,
    N = o.bays,
    R = b.R,
    X = (i) => -w / 2 + te + ((w - 2 * te) * i) / N,
    bw = (w - 2 * te) / N,
    st = o.stairs || [],
    stY = o.style || 'panel',
    ext = { col: o.col || '#a7a598', kind: K[stY], ext: 1, v0: -ts },
    core = stY === 'panel' ? CORE : '#80594a',
    ek = stY === 'panel' ? 0 : 6,
    one = o.corridor === false; // shops: no corridor, one deep room
  b.X = X;
  b.bw = bw;
  if (o.hit) o.hit(b);
  const zi = d / 2 - te; // inside of the outer wall
  // rooms first, so that light and furniture know them
  const corr = [];
  for (let f = 0; f < n; f++) {
    if (!one) corr[f] = b.room(f, -w / 2 + te, w / 2 - te, -cw / 2, cw / 2, { k: 'corr', col: o.ccol || '#a9b09f' });
    for (const s of [1, -1])
      for (let i = 0; i < N;) {
        const stair = s < 0 && st.includes(i);
        let m = 1;
        if (!stair && i + 1 < N && !(s < 0 && st.includes(i + 1)) && R() < (o.wide ?? 0.35)) m = 2;
        if (one && s < 0) {
          i++;
          continue;
        }
        const z0 = one ? -zi : cw / 2,
          r = s > 0 ? [z0, zi] : [-zi, -cw / 2];
        b.room(f, X(i), X(i + m), r[0], r[1], { k: stair ? 'stair' : 'room', i, m, s, col: stair ? corr[f].col : b.pick(o.cols || WALLS), use: R() });
        i += m;
      }
  }
  const rm = (f, s, i) => b.rf[f] && b.rf[f].find((r) => r.s === s && i >= r.i && i < r.i + r.m);
  b.rm = rm;
  if (o.paths) b.paths = o.paths(b);
  const ww = o.win || [1.5, 1.5, 0.85];
  const burnt = (f, s, i) => noise(i * 0.55 + b.seed * 1.7 + s * 9, f * 0.8 + b.seed) > (o.burn ?? 0.6);
  // outer walls
  for (let f = 0; f < n; f++) {
    const y = f * fh,
      top = f === n - 1 ? (o.roof === 'pitch' ? 0.35 : 0.75) : 0;
    for (const s of [1, -1]) {
      const ops = [];
      for (let i = 0; i < N; i++) {
        const cx = X(i + 0.5),
          r = rm(f, one ? 1 : s, i),
          st1 = r && r.k === 'stair';
        let a = null;
        if (st1) {
          a = f === 0 ? [cx - 0.75, cx + 0.75, y, y + 2.3] : null;
          if (f) ops.push([cx - 0.7, cx + 0.7, y - fh / 2 + 0.75, y - fh / 2 + 2.2]);
          if (f) b.light(rm(f - 1, s, i), cx, y - 0.1, s * zi, 0, -s, 2.2, 1);
        } else if (o.shop && f === 0 && s > 0) a = [X(i) + 0.35, X(i + 1) - 0.35, y + 0.35, y + 2.55];
        else if (o.shop && f === 0 && s < 0) a = i % 2 ? [cx - 0.7, cx + 0.7, y, y + 2.3] : null;
        else if (o.balc && s > 0 && f && i % o.balc[0] === o.balc[1]) {
          a = [cx - 0.95, cx + 0.95, y + 0.03, y + 2.3];
          const dm = b.dmg(cx, y, d / 2 + 0.3);
          if (dm > 0.5) {
            const q = d / 2 + 0.62;
            b.panel({
              ax: 'y',
              c: y - 0.08,
              u0: cx - 1.55,
              u1: cx + 1.55,
              v0: d / 2,
              v1: d / 2 + 1.25,
              t: 0.16,
              A: { col: CONC, ext: 1 },
              B: { col: CONC, ext: 1 },
              E: CORE,
              rim: 1,
              eao: 0.9,
            });
            if (R() < 0.75)
              b.box(cx, y + 0.42, d / 2 + 1.21, 3.1, 0.95, 0.08, b.pick(['#7f8f8c', '#8a7a5e', '#75808a']), {
                solid: 1,
                shell: 1,
                ao: 0.95,
                kind: R() < 0.5 ? K.metal : 0,
              });
            else for (let k = -2; k < 3; k++) b.box(cx + k * 0.7, y + 0.4, d / 2 + 1.21, 0.04, 0.9, 0.04, RUST, { ao: 1 });
            b.box(cx - 1.5, y + 0.42, q, 0.07, 0.95, 1.25, CONC, { solid: 1, shell: 1, ao: 0.95 });
            b.box(cx + 1.5, y + 0.42, q, 0.07, 0.95, 1.25, CONC, { solid: 1, shell: 1, ao: 0.95 });
          }
        } else if (R() > (o.blind ?? 0.05) || b.nearPath(cx, y + 1.5, s * (d / 2), 0.7))
          a = [cx - ww[0] / 2, cx + ww[0] / 2, y + ww[2], y + ww[2] + ww[1]];
        if (!a) continue;
        ops.push(a);
        const ax = (a[0] + a[1]) / 2,
          ar = (a[1] - a[0]) * (a[3] - a[2]),
          my = (a[2] + a[3]) / 2;
        b.light(r, ax, my, s * zi, 0, -s, ar);
        if (burnt(f, s, i)) b.soots.push([ax, a[3], (s * d) / 2]);
        if (!st1 && b.dmg(ax, my, (s * d) / 2) > 0.2 && !b.nearPath(ax, my, (s * d) / 2, 0.4)) winbits(b, ax, a, s, d);
      }
      b.panel({
        ax: 'z',
        c: s * (d / 2 - te / 2),
        u0: -w / 2,
        u1: w / 2,
        v0: y - (f ? ts : 0.9),
        v1: y + fh - ts + top,
        t: te,
        ops,
        [s > 0 ? 'A' : 'B']: ext,
        [s > 0 ? 'B' : 'A']: { col: (u) => (b.at(u, y + 1, s * (zi - 0.2)) || corr[0] || { col: '#a09a8c' }).col, kind: K.paper, v0: y },
        E: core,
        ek,
        O: '#8f897c',
        rim: 1,
        step: 4,
      });
    }
    for (const s of [1, -1]) {
      // gable walls: the corridor ends in an opening you can fly through
      const ops = [];
      if (!one) {
        const a = f ? [-0.8, 0.8, y + 0.6, y + 2.4] : [-0.85, 0.85, y, y + 2.4];
        ops.push(a);
        b.light(corr[f], s * (w / 2 - te), y + 1.4, 0, -s, 0, 2.9);
      } else if (f || s > 0) {
        ops.push([-0.8, 0.8, y + 0.9, y + 2.4]);
        b.light(b.at(s * (w / 2 - te - 0.3), y + 1, 0), s * (w / 2 - te), y + 1.6, 0, -s, 0, 2.4);
      }
      b.panel({
        ax: 'x',
        c: s * (w / 2 - te / 2),
        u0: -d / 2 + te,
        u1: d / 2 - te,
        v0: y - (f ? ts : 0.9),
        v1: y + fh - ts + top,
        t: te,
        ops,
        [s > 0 ? 'A' : 'B']: ext,
        [s > 0 ? 'B' : 'A']: { col: (u) => (b.at(s * (w / 2 - te - 0.2), y + 1, u) || corr[0] || { col: '#a09a8c' }).col, kind: K.paper, v0: y },
        E: core,
        ek,
        O: '#8f897c',
        rim: 1,
        step: 4,
      });
    }
  }
  // floors and roof
  for (let f = 0; f <= n; f++) {
    const y = f * fh,
      ops = [];
    if (f && f < n) for (const i of st) ops.push([X(i) + 0.08, X(i + 1) - 0.08, -zi, -cw / 2 - 1.15]);
    const top = f === n;
    if (top && o.roof !== 'pitch') for (const [a, c] of o.light || []) ops.push([a - 0.9, a + 0.9, c - 0.8, c + 0.8]);
    b.panel({
      ax: 'y',
      c: y - ts / 2,
      u0: -w / 2 + te,
      u1: w / 2 - te,
      v0: -zi,
      v1: zi,
      t: ts,
      ops,
      us: b.rf[0].map((r) => r.x0),
      vs: one ? [] : [-cw / 2, cw / 2],
      A: top
        ? { col: '#5f5c56', ext: 1, kind: 0 }
        : {
            col: (u, v) => {
              const r = b.at(u, y + 0.5, v);
              return r && r.k === 'room' ? (r.use < 0.5 ? '#8a6f52' : '#8d8678') : '#8b897f';
            },
            kind: K.floor,
          },
      B: f ? { col: '#b8b4a6', kind: K.ceil } : null,
      E: CORE,
      eao: 0.75,
      rebar: 1,
      step: 2.6,
    });
  }
  // inner walls
  for (let f = 0; f < n; f++) {
    const y = f * fh,
      v0 = y,
      v1 = y + fh - ts;
    if (!one)
      for (const s of [1, -1]) {
        const ops = [];
        for (const r of b.rf[f]) {
          if (r.s !== s) continue;
          if (r.k === 'stair') {
            ops.push([r.x0 + 0.5, r.x1 - 0.5, y, y + 2.45]);
            b.light(corr[f], r.x, y + 1.3, (s * cw) / 2, 0, -s, 5, 0.32);
            continue;
          }
          for (let k = 0; k < r.m; k++) {
            if (k && R() < 0.5) continue;
            const cx = r.door && !k ? r.door : X(r.i + k) + bw * (0.5 + (R() - 0.5) * 0.3),
              h = o.dw || 0.62;
            ops.push([cx - h, cx + h, y, y + 2.25]);
            r.dx = r.dx ?? cx;
            b.light(corr[f], cx, y + 1.2, (s * cw) / 2, 0, -s, 2.6, 0.3);
            // the door leaf: half open, or on the floor
            if (!b.nearPath(cx, y + 1.2, (s * cw) / 2, 0.5) && b.dmg(cx, y, s * cw) > 0.8) {
              const q = R();
              if (q < 0.3) b.box(cx + h, y + 1.08, s * (cw / 2 + 0.55), 0.05, 2.1, 1.0, '#8f8268', { yaw: s * 0.15, solid: 1 });
              else if (q < 0.55) b.box(cx + 0.2, y + 0.06, s * (cw / 2 + 1.0), 1.0, 0.05, 2.0, '#8f8268', { yaw: R(), roll: 0.03 });
            }
          }
        }
        const face = { col: (u) => (b.at(u, y + 1, s * (cw / 2 + 0.3)) || corr[f]).col, kind: K.paper, v0: y },
          cf = { col: corr[f].col, kind: K.paint, v0: y };
        b.panel({
          ax: 'z',
          c: (s * (cw + ti)) / 2,
          u0: -w / 2 + te,
          u1: w / 2 - te,
          v0,
          v1,
          t: ti,
          ops,
          A: s > 0 ? face : cf,
          B: s > 0 ? cf : face,
          E: '#765244',
          ek: 6,
          O: '#9a8a70',
          eao: 0.55,
          step: 3,
        });
      }
    for (const s of one ? [1] : [1, -1])
      for (const r of b.rf[f]) {
        if (r.s !== s || r.i === 0) continue;
        const l = b.at(r.x0 - 0.3, y + 1, r.z) || r,
          ops = [],
          z0 = r.z0 + (one || s < 0 ? 0 : ti),
          z1 = r.z1 - (one || s > 0 ? 0 : ti),
          cz = (z0 + z1) / 2 + (R() - 0.5) * 1.4;
        const hz = b.nearPath(r.x0, y + 1.3, cz, 0.25);
        if (r.k !== 'stair' && l.k !== 'stair' && (hz || R() < (one ? 0.85 : 0.2))) {
          ops.push([cz - 0.65, cz + 0.65, y, y + 2.25]);
        }
        const side = (q) => ({ col: q.col, kind: q.k === 'stair' ? K.paint : K.paper, v0: y });
        b.panel({
          ax: 'x',
          c: r.x0,
          u0: z0,
          u1: z1,
          v0,
          v1,
          t: ti,
          ops,
          A: side(r),
          B: side(l),
          E: '#765244',
          ek: 6,
          O: '#9a8a70',
          eao: 0.55,
          step: 2.8,
        });
      }
  }
  for (const i of st) stairs(b, X(i) + 0.08, X(i + 1) - 0.08, -zi, -cw / 2 - 1.15, n, fh);
  if (o.roof === 'pitch') gable(b, w, d, n * fh, o);
  else {
    // odds and ends on the flat roof
    for (let k = 0; k < w / 9; k++) {
      const x = b.rr(-w / 2 + 2, w / 2 - 2),
        z = b.rr(-d / 2 + 2, d / 2 - 2);
      if (b.dmg(x, n * fh, z) < 1.2 || b.nearPath(x, n * fh + 1, z, 1)) continue;
      R() < 0.6
        ? b.box(x, n * fh + 0.6, z, 0.9, 1.2, 0.7, BRICK, { solid: 1, shell: 1, kind: K.brick, ao: 1 })
        : b.beam([x, n * fh, z], [x + b.rr(-0.5, 0.5), n * fh + 3, z], 0.06, RUST, 0, { ao: 1 });
    }
  }
  for (const f of b.later) f();
  rooms(b, o);
  tears(b, o);
  return b;
}
function winbits(b, x, a, s, d) {
  // remains of the frame: thin and close to the edge, never in the way
  const R = b.R,
    z = s * (d / 2 - 0.12),
    c = '#b3ab98';
  if (R() < 0.25) return;
  const h = a[3] - a[2],
    w = a[1] - a[0],
    o = { ao: 0.9 };
  if (R() < 0.7) b.box(a[0] + 0.05, (a[2] + a[3]) / 2, z, 0.07, h, 0.08, c, o);
  if (R() < 0.7) b.box(a[1] - 0.05, (a[2] + a[3]) / 2, z, 0.07, h, 0.08, c, o);
  if (R() < 0.7) b.box(x, a[3] - 0.05, z, w, 0.07, 0.08, c, o);
  if (a[2] % b.fh > 0.3) b.box(x, a[2] - 0.02, s * (d / 2 + 0.05), w + 0.2, 0.06, 0.24, '#8b8779', o);
  if (w > 2.4 && R() < 0.6) b.box(x + b.rr(-0.4, 0.4), a[3] - h * 0.2, z, 0.06, h * 0.4, 0.06, c, o);
  if (R() < 0.18) b.box(a[0] + 0.4, a[3] - 0.45, z - s * 0.25, 0.7, 0.9, 0.02, '#8a8272', { ao: 0.6, pitch: 0.2 }); // rag of curtain
}
function stairs(b, x0, x1, z0, z1, n, fh) {
  // two flights per floor with a landing against the outer wall
  const m = (x0 + x1) / 2,
    L = z0 + 1.35,
    w = (x1 - x0) / 2 - 0.12,
    k = 8,
    C = '#8d897e';
  for (let f = 0; f < n - 1; f++) {
    const y = f * fh;
    if (b.dmg(m, y + fh / 2, (z0 + z1) / 2) < 0.3) continue;
    const fl = (x, za, ya, zb, yb) => {
      for (let i = 0; i < k; i++) {
        const q = (i + 0.5) / k,
          yy = lerp(ya, yb, (i + 1) / k);
        b.box(x, yy - 0.16, lerp(za, zb, q), w, 0.32, Math.abs(zb - za) / k + 0.01, C, { shell: 1, sh: 0.95 });
      }
      for (let i = 0; i < 4; i++) {
        const h = Math.abs(yb - ya) / 4 + 0.22;
        b.solid(x, lerp(ya, yb, (i + 0.5) / 4) - h / 2, lerp(za, zb, (i + 0.5) / 4), w, h, Math.abs(zb - za) / 4);
      }
      b.beam([x + (x < m ? w / 2 : -w / 2), ya + 0.95, za], [x + (x < m ? w / 2 : -w / 2), yb + 0.95, zb], 0.05, STEEL);
    };
    fl(m - w / 2 - 0.1, z1, y, L, y + fh / 2);
    fl(m + w / 2 + 0.1, L, y + fh / 2, z1, y + fh);
    b.box(m, y + fh / 2 - 0.1, (z0 + L) / 2, x1 - x0, 0.2, L - z0, C, { shell: 1, solid: 1 });
  }
}
function slope(b, x0, x1, za, ya, zb, yb, nx, nz, col, kind, skip, o = {}) {
  // tilted roof sheet in pieces, each with a collider
  const C = rgb(col),
    B = b.sh,
    dz = zb - za,
    dy = yb - ya,
    l = Math.hypot(dz, dy),
    ny = Math.abs(dz) / l,
    n2 = (-Math.sign(dz) * dy) / l,
    N = [n2 * b.s, ny, n2 * b.c];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const a = lerp(x0, x1, i / nx),
        c = lerp(x0, x1, (i + 1) / nx),
        f = j / nz,
        g = (j + 1) / nz;
      if (skip && skip(i, j, (a + c) / 2, lerp(za, zb, (f + g) / 2), lerp(ya, yb, (f + g) / 2))) continue;
      const w = b.R() * 0.12,
        q = [
          [a, lerp(ya, yb, f), lerp(za, zb, f)],
          [c + w, lerp(ya, yb, f), lerp(za, zb, f)],
          [c + w, lerp(ya, yb, g), lerp(za, zb, g)],
          [a, lerp(ya, yb, g), lerp(za, zb, g)],
        ],
        sh = 0.85 + b.R() * 0.3;
      for (const s of [1, -1]) {
        const id = q.map((p, k) => {
          const P = b.w(p[0], p[1] + s * 0.03, p[2]);
          return B.v(
            P[0],
            P[1],
            P[2],
            N[0] * s,
            N[1] * s,
            N[2] * s,
            C,
            sh * (s > 0 ? 1 : 0.6),
            p[0],
            lerp(0, l, k < 2 ? f : g),
            kind,
            s > 0 ? 1 : (o.ao ?? 0.4),
          );
        });
        s > 0 === dz < 0 ? B.f(id[0], id[1], id[2], id[3]) : B.f(id[3], id[2], id[1], id[0]);
      }
      const h = Math.abs(dy) / nz + 0.1;
      b.solid((a + c) / 2, lerp(ya, yb, (f + g) / 2) - h / 2, lerp(za, zb, (f + g) / 2), c - a, h, Math.abs(dz) / nz);
    }
}
// slice of a gable wall between heights y and y+h, w0 wide at the bottom and w1 at the top. q: 0 whole, else one side of a gap
function gslice(b, x, y, h, t, w0, w1, q, gap, col, kind) {
  const a = q ? w0 / 2 - gap : w0,
    e = Math.max(0.05, q ? w1 / 2 - gap : w1);
  if (a < 0.2) return;
  b.box(x, y + h / 2, q * (gap + a / 2), t, h + 0.01, a, col, { shell: 1, solid: 1, kind, ao: 0.95, sh: 1, tz: e / a, sz: (q * (e - a)) / 2 });
}
function gable(b, w, d, y, o) {
  const H = o.rh || d * 0.38,
    R = b.R,
    n = Math.round(w / 1.4),
    e = 0.35,
    C = o.rcol || '#5f4238';
  for (let i = 0; i <= w / 1.4; i++) {
    const x = -w / 2 + 0.2 + ((w - 0.4) * i) / Math.floor(w / 1.4),
      dm = b.dmg(x, y + 1, 0);
    for (const s of [1, -1]) {
      if (b.dmg(x, y + H / 2, (s * d) / 4) < 0.2) continue;
      if (R() < 0.12) continue;
      const k = R() < 0.15 ? 0.6 : 1; // some rafters are snapped
      b.beam([x, y + 0.45, (s * d) / 2], [x, y + 0.45 + (H - 0.45) * k, ((s * d) / 2) * (1 - k)], 0.14, CHAR, 4, { ao: 0.7 });
    }
    if (i % 3 === 1 && dm > 0.3) b.box(x, y + H * 0.55, 0, 0.12, 0.16, d * 0.44, CHAR, { ao: 0.6, solid: 1 });
  }
  if (b.dmg(0, y + H, 0) > 0.2) b.box(0, y + H, 0, w - 0.4, 0.16, 0.14, CHAR, { ao: 0.8, solid: 1 });
  const nz = Math.max(3, Math.round(d / 2 / 1.1));
  for (const s of [1, -1])
    slope(
      b,
      -w / 2 - 0.2,
      w / 2 + 0.2,
      s * (d / 2 + e),
      y + 0.3,
      0,
      y + H + 0.12,
      n,
      nz,
      C,
      0,
      (i, j, x, z, yy) => b.dmg(x, yy, z) < 0.25 || noise(i * 0.31 + b.seed, j * 0.45 + s * 5) > (o.tiles ?? 0.58) || b.nearPath(x, yy, z, 0.6),
      { ao: 0.3 },
    );
  // gable triangles
  for (const s of [1, -1]) {
    const k = 5;
    for (let i = 0; i < k; i++) {
      const h = ((H - 0.4) * i) / k,
        h2 = ((H - 0.4) * (i + 1)) / k;
      if (b.dmg((s * w) / 2, y + h + 0.4, 0) < 0 || (i > 2 && R() < 0.4)) break;
      const op = i === 1 || i === 2;
      for (const q of op ? [-1, 1] : [0])
        gslice(b, s * (w / 2 - 0.16), y + 0.13 + h, h2 - h, 0.3, d * (1 - h / H), d * (1 - h2 / H), q, 0.75, o.col || '#a7a598', K[o.style] || 0);
    }
  }
}
// furniture and rubble room by room
const COLS = { wood: ['#7a5f42', '#6b5138', '#8a7253'], junk: ['#8f8a7e', '#765244', '#a29c8e', '#6b6359', '#8a7253'] };
function rooms(b, o) {
  const R = b.R;
  for (const L of b.rf)
    for (const r of L || []) {
      const y = r.y,
        W = r.x1 - r.x0,
        Z = r.z1 - r.z0,
        free = (x, z, k) => b.dmg(x, y - 0.1, z) > 0.35 && !b.nearPath(x, y + 0.6, z, k),
        put = (x, z, k, f) => free(x, z, k) && f(x, z);
      if (r.k === 'stair') continue;
      const wall = (r.s || 1) > 0 ? r.z1 : r.z0,
        s = r.s || 1;
      // scattered debris, thicker near the damage
      for (let i = 0; i < (W * Z) / (r.k === 'corr' ? 5 : 3); i++) {
        const x = b.rr(r.x0 + 0.3, r.x1 - 0.3),
          z = b.rr(r.z0 + 0.3, r.z1 - 0.3),
          dm = b.dmg(x, y, z);
        if (dm < 0.3) continue;
        const k = b.rr(0.08, dm < 2 ? 0.6 : 0.3);
        b.box(x, y + k * 0.15, z, k * 1.7, k * 0.35, k, b.pick(COLS.junk), { yaw: R() * 6, pitch: b.rr(-0.3, 0.3), roll: b.rr(-0.3, 0.3), nb: 1 });
      }
      // cables and lamps from the ceiling
      const nc = r.k === 'corr' ? W / 7 : R() < 0.5 ? 1 : 0;
      for (let i = 0; i < nc; i++) {
        const x = b.rr(r.x0 + 0.4, r.x1 - 0.4),
          z = b.rr(r.z0 + 0.3, r.z1 - 0.3),
          h = b.fh - 0.22;
        if (b.dmg(x, y + h, z) < 0.3 || b.nearPath(x, y + 1.6, z, 0.2)) continue;
        const l = b.rr(0.3, 1.5);
        b.beam([x, y + h, z], [x + b.rr(-0.15, 0.15), y + h - l, z + b.rr(-0.15, 0.15)], 0.03, '#1b1917');
        if (R() < 0.4) b.box(x, y + h - 0.12, z, 1.2, 0.08, 0.2, '#c9c5b8', { roll: b.rr(-0.5, 0.5), yaw: R() });
      }
      if (r.k === 'corr') {
        for (let i = 0; i < W / 6; i++) {
          const x = b.rr(r.x0 + 1, r.x1 - 1),
            q = R() < 0.5 ? 1 : -1,
            z = r.z + q * (Z / 2 - 0.3);
          if (r.f === undefined || !free(x, z, 0.15)) continue;
          R() < 0.5
            ? b
                .box(x, y + 0.45, z, 1.1, 0.06, 0.4, '#6f5a40', { solid: 1 })
                .box(x - 0.45, y + 0.2, z, 0.06, 0.4, 0.36, STEEL)
                .box(x + 0.45, y + 0.2, z, 0.06, 0.4, 0.36, STEEL)
            : b.box(x, y + 0.3, z, 0.7, 0.6, 0.35, '#7c7466', { yaw: R(), roll: 0.1 });
        }
        continue;
      }
      if (b.dmg(r.x, y, r.z) < 0.4) continue;
      // radiator under the window
      if (o.shop && !r.f) shopRoom(b, r, put);
      else if (o.school) {
        const n = Math.floor((W - 1.6) / 1.5),
          m = Math.floor((Z - 1.8) / 1.35);
        for (let i = 0; i < n; i++)
          for (let j = 0; j < m; j++)
            put(r.x0 + 1.3 + i * 1.5 + b.rr(-0.2, 0.2), r.z0 + 0.9 + j * 1.35 + b.rr(-0.2, 0.2), 0.35, (x, z) => {
              if (R() < 0.3) return;
              const ov = R() < 0.35,
                q = R() * 0.7 - 0.35;
              if (ov) b.box(x, y + 0.35, z, 0.6, 0.05, 0.55, '#8a744f', { roll: 1.5, yaw: q }).box(x + 0.3, y + 0.3, z, 0.04, 0.5, 0.04, STEEL);
              else {
                b.box(x, y + 0.72, z, 0.6, 0.05, 1.0, '#8a744f', { yaw: q });
                for (const e of [-0.4, 0.4]) b.box(x, y + 0.35, z + e, 0.45, 0.7, 0.04, STEEL, { yaw: q });
                b.solid(x, y, z, 0.6, 0.75, 1.0, q);
              }
              b.box(x - 0.55, y + 0.42, z + 0.1, 0.36, 0.04, 0.36, '#7a6242', { yaw: q + R() }).box(
                x - 0.72,
                y + 0.6,
                z + 0.1,
                0.04,
                0.4,
                0.36,
                '#7a6242',
                { yaw: q },
              );
            });
        if (r.i && b.dmg(r.x0, y + 1.5, r.z) > 0.8 && !b.nearPath(r.x0, y + 1.5, r.z, 1))
          b.box(r.x0 + 0.13, y + 1.45, r.z, 0.05, 1.1, 2.8, '#26352d', { roll: R() < 0.3 ? 0.12 : 0 });
      } else {
        const cx = r.x0 + 0.5,
          u = r.use;
        if (u < 0.35)
          put(r.x1 - 1.1, wall - s * 1.3, 0.8, (x, z) => {
            // bed
            b.box(x, y + 0.32, z, 0.95, 0.1, 2, '#55483a', { solid: 1 }).box(
              x,
              y + 0.46,
              z,
              0.9,
              0.18,
              1.9,
              b.pick(['#8d8676', '#7a7f86', '#94836a']),
              { roll: 0.05, sh: 0.9 },
            );
            b.box(x, y + 0.6, z + s * 0.98, 0.95, 0.7, 0.05, STEEL);
          });
        else if (u < 0.7)
          put(r.x + b.rr(-0.5, 0.5), r.z, 0.7, (x, z) => {
            const q = R() * 3;
            if (R() < 0.3) b.box(x, y + 0.42, z, 1.2, 0.05, 0.8, '#7a5f42', { roll: 1.45, yaw: q });
            else {
              b.box(x, y + 0.74, z, 1.3, 0.06, 0.8, '#7a5f42', { yaw: q, solid: 1 });
              for (const e of [-1, 1]) b.box(x + e * 0.5 * Math.cos(q), y + 0.36, z - e * 0.5 * Math.sin(q), 0.06, 0.72, 0.6, '#5d472f', { yaw: q });
            }
            b.box(x + 1, y + 0.24, z + 0.4, 0.42, 0.42, 0.42, '#6b5138', { yaw: R() * 3, pitch: 1.2 });
          });
        else
          put(r.x + 0.4, wall - s * 0.55, 0.7, (x, z) => {
            // sofa
            const c = b.pick(['#6d5546', '#55614f', '#5d5a66']);
            b.box(x, y + 0.24, z, 1.9, 0.4, 0.8, c, { solid: 1 }).box(x, y + 0.6, z + s * 0.32, 1.9, 0.5, 0.2, c);
          });
        put(cx, r.z - s * 0.4, 0.5, (x, z) => {
          if (R() < 0.55) {
            const c = b.pick(COLS.wood);
            R() < 0.35
              ? b.box(x + 0.7, y + 0.3, z, 1.9, 0.55, 1.0, c, { solid: 1, yaw: 0.2 })
              : b.box(x - 0.05, y + 0.95, z, 0.55, 1.9, 1.2, c, { solid: 1 }).box(x + 0.24, y + 0.95, z, 0.03, 1.7, 0.03, '#2b2118');
          } else if (R() < 0.5) {
            b.box(x - 0.1, y + 0.45, z, 0.6, 0.9, 1.6, '#b9b5a8', { solid: 1 }).box(x + 0.05, y + 0.93, z, 0.5, 0.05, 1.7, '#5a5650');
          }
        });
      }
      if (R() < 0.7)
        put(r.x, wall - s * 0.14, 0.05, (x, z) => {
          if (b.dmg(x, y + 0.5, wall) > 0.7) b.box(x, y + 0.42, z, 1.1, 0.55, 0.1, '#a7a499', { roll: R() < 0.2 ? 0.2 : 0 });
        });
      if (R() < 0.3) {
        const x = b.rr(r.x0 + 1, r.x1 - 1),
          z = b.rr(r.z0 + 1, r.z1 - 1);
        put(x, z, 0.9, () => b.heap(x, z, b.rr(0.7, 1.1), b.rr(0.3, 0.6), '#857c6e', { y: y - 0.02 }));
      }
    }
}
function shopRoom(b, r, put) {
  const y = r.y,
    R = b.R;
  for (let k = 0; k < 2; k++)
    put(r.x0 + 1 + k * (r.x1 - r.x0 - 2), r.z - 1.2 + k, 0.7, (x, z) => {
      const t = R() < 0.3,
        c = '#8d9290';
      if (t) {
        b.box(x, y + 0.3, z, 1.7, 0.5, 2.4, c, { solid: 1, yaw: 0.2 });
        return;
      }
      for (let i = 0; i < 4; i++) b.box(x, y + 0.2 + i * 0.5, z, 0.6, 0.04, 2.4, c);
      for (const e of [-1.2, 1.2]) b.box(x, y + 0.9, z + e, 0.6, 1.8, 0.04, c);
      b.solid(x, y, z, 0.6, 1.8, 2.4);
      for (let i = 0; i < 7; i++)
        b.box(
          x + b.rr(-0.2, 0.2),
          y + 0.33 + ((R() * 3) | 0) * 0.5,
          z + b.rr(-1, 1),
          0.2,
          0.24,
          0.16,
          b.pick(['#9c4a35', '#b59b4a', '#5f7a8a', '#c4bda9']),
        );
    });
  put(r.x, r.z1 - 1.8, 0.8, (x, z) => b.box(x, y + 0.5, z, 2, 1, 0.6, '#7d6a4d', { solid: 1, yaw: 0.1 }));
}
// what hangs and lies around the big holes
function tears(b, o) {
  const n = o.floors,
    fh = b.fh,
    R = b.R;
  for (const e of b.D) {
    if (!e.lit || e.m < 1.6) continue;
    const s = Math.sign(e.z) || 1,
      out = Math.abs(e.z) + e.rz > o.d / 2;
    for (let f = 1; f <= n; f++) {
      const y = f * fh,
        k = Math.abs(y - e.y) / e.ry;
      if (k > 0.95 || (o.roof === 'pitch' && f === n)) continue;
      const g = Math.pow(1 - Math.pow(k, e.p), 1 / e.p);
      if (out)
        for (let i = 0; i < 2; i++) {
          // broken slab hanging by its bars
          const x = e.x + (i ? 1 : -1) * e.rx * b.rr(0.15, 0.75) * g,
            q = Math.pow(Math.max(0, 1 - Math.pow(k, e.p) - Math.pow(Math.abs(x - e.x) / e.rx, e.p)), 1 / e.p),
            z = e.z - s * e.rz * q,
            l = b.rr(0.9, 1.9),
            a = b.rr(0.75, 1.35),
            A = [x, y - 0.12, z - s * 0.1],
            B = [x + b.rr(-0.2, 0.2), y - 0.12 - l * Math.sin(a), z + s * l * Math.cos(a)];
          if (Math.abs(z) > o.d / 2 - 0.4 || q < 0.1 || b.nearPath(x, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, 0.9)) continue;
          b.beam(A, B, 0.2, CONC, 3, { w: b.rr(1.1, 2.4), shell: 1, ao: 0.85 });
          for (let j = 0; j < 3; j++)
            b.beam([B[0] + b.rr(-0.5, 0.5), B[1], B[2]], [B[0] + b.rr(-0.6, 0.6), B[1] - b.rr(0.3, 0.8), B[2] + s * 0.2], 0.024, '#4a3529');
        }
      if (R() < 0.8) {
        const x = e.x + b.rr(-0.6, 0.6) * e.rx,
          z = e.z - s * e.rz * g * 0.8;
        if (!b.nearPath(x, y - 1.3, z, 0.5) && Math.abs(z) < o.d / 2)
          b.wire([x, y - 0.2, z], [x + b.rr(-1, 1), y - b.rr(1, 2.6), z + s * b.rr(0, 0.6)], 0.1, 0.03, 3);
      }
    }
    if (out && e.y - e.ry < fh * 1.4 + 6) {
      const k = Math.min(1.5, e.m / 3);
      b.heap(e.x + b.rr(-0.5, 0.5) * e.rx * 0.4, s * (o.d / 2 + 0.8 + 1.1 * k), 2.1 + 1.6 * k, 0.9 + 1.0 * k, '#7d7466', {
        sx: Math.max(1, Math.min(1.8, e.rx / 4)),
        ao: 0.95,
      });
    }
  }
}

// ---- big halls: factory, culture house, barn ----
// o: w d h bays rise, wall(b,side)->ops, truss, sky:(i,j,x,z)->open, col style
function hall(W, S, o) {
  const b = new Bld(W, S, { ...o, fh: 40 }),
    { w, d, h } = o,
    te = o.te || 0.3,
    n = o.bays,
    H = o.rise ?? 2.2,
    r = b.room(0, -w / 2, w / 2, -d / 2, d / 2, { k: 'hall', col: '#9a968a' });
  b.fh = 40;
  if (o.hit) o.hit(b);
  if (o.paths) b.paths = o.paths(b);
  const ext = { col: o.col, kind: K[o.style] || 0, ext: 1 },
    inn = { col: o.icol || '#9c988c', kind: o.ikind ?? K.paint };
  for (const [ax, s] of [
    ['z', 1],
    ['z', -1],
    ['x', 1],
    ['x', -1],
  ]) {
    const L = ax === 'z' ? w : d,
      c = s * ((ax === 'z' ? d : w) / 2 - te / 2),
      ops = o.wall(b, ax, s);
    for (const q of ops) {
      const u = (q[0] + q[1]) / 2,
        v = (q[2] + q[3]) / 2,
        ar = (q[1] - q[0]) * (q[3] - q[2]);
      if (b.R() < (o.burn ?? 0.2)) b.soots.push(ax === 'z' ? [u, q[3], (s * d) / 2] : [(s * w) / 2, q[3], u]);
      ax === 'z' ? b.light(r, u, v, s * (d / 2 - te), 0, -s, ar) : b.light(r, s * (w / 2 - te), v, u, -s, 0, ar);
    }
    b.panel({
      ax,
      c,
      u0: -L / 2 + (ax === 'x' ? te : 0),
      u1: L / 2 - (ax === 'x' ? te : 0),
      v0: -0.9,
      v1: h + (ax === 'x' ? 0.4 : 0),
      t: te,
      ops,
      [s > 0 ? 'A' : 'B']: ext,
      [s > 0 ? 'B' : 'A']: inn,
      E: o.core || '#80594a',
      ek: o.wood ? 0 : 6,
      O: '#8f897c',
      rim: 1,
      step: 3.6,
    });
    if (ax === 'x' && H > 0.5) {
      const k = 6;
      for (let i = 0; i < k; i++) {
        const y0 = h + 0.4 + ((H - 0.4) * i) / k,
          hh = (H - 0.4) / k,
          ww = d * (1 - (y0 + hh / 2 - h) / H);
        if (ww < 0.8 || b.dmg((s * w) / 2, y0, 0) < 0) break;
        const op = o.loft && s > 0 && i > 0 && i < 4;
        for (const q of op ? [-1, 1] : [0])
          gslice(b, c, y0, hh, te, d * (1 - (y0 - h) / H), d * (1 - (y0 + hh - h) / H), q, 1, o.col, K[o.style] || 0);
      }
    }
  }
  b.panel({
    ax: 'y',
    c: -0.1,
    u0: -w / 2 + te,
    u1: w / 2 - te,
    v0: -d / 2 + te,
    v1: d / 2 - te,
    t: 0.2,
    A: { col: o.fcol || '#827d72', kind: K.floor },
    E: CORE,
    step: 2.4,
    whole: 1,
  });
  // frames
  const X = (i) => -w / 2 + (w * i) / n,
    fr = o.frame || {},
    C = fr.col || STEEL,
    ct = fr.t || 0.34;
  b.X = X;
  for (let i = fr.ends ? 0 : 1; i < n + (fr.ends ? 1 : 0); i++) {
    const x = clamp(X(i), -w / 2 + te + ct / 2, w / 2 - te - ct / 2);
    for (const s of [1, -1]) {
      const z = s * (d / 2 - te - ct / 2);
      if (b.dmg(x, h / 2, z) > 0 && !(fr.skip && fr.skip(x, s))) b.box(x, h / 2, z, ct, h, ct, C, { shell: 1, solid: 1, ao: 0.42, kind: fr.kind });
    }
    if (b.dmg(x, h, 0) < 0.3) {
      // broken truss: one half has come down
      const s = b.R() < 0.5 ? 1 : -1;
      if (b.dmg(x, h, (s * d) / 3) > 0) b.beam([x, h - 0.1, s * (d / 2 - te)], [x + 0.6, h * 0.42, s * d * 0.14], 0.2, C, 6, { shell: 1, ao: 0.6 });
      continue;
    }
    const bt = 0.16,
      m = fr.m || 6,
      zz = (k) => -d / 2 + te + ((d - 2 * te) * k) / m,
      ty = (z) => h + H * (1 - Math.abs(z) / (d / 2)) - 0.12;
    b.box(x, h - 0.1, 0, bt, bt, d - 2 * te, C, { shell: 1, solid: 1, ao: 0.45 });
    for (const s of [1, -1]) b.beam([x, h, s * (d / 2 - te)], [x, h + H - 0.1, 0], bt, C, 5, { shell: 1, ao: 0.5 });
    for (let k = 1; k < m; k++) b.box(x, (h + ty(zz(k))) / 2, zz(k), 0.09, ty(zz(k)) - h, 0.09, C, { solid: 1, ao: 0.5 });
    for (let k = 1; k < m - 1; k++) {
      const f = zz(k) < 0 ? k : k + 1,
        g = zz(k) < 0 ? k + 1 : k;
      b.beam([x, h, zz(g)], [x, ty(zz(f)), zz(f)], 0.07, C, 0, { ao: 0.5 });
    }
  }
  for (const z of fr.purlin || []) b.box(0, h + H * (1 - Math.abs(z) / (d / 2)) - 0.03, z, w - 0.4, 0.1, 0.1, C, { ao: 0.5, solid: 1 });
  // roof
  const nx = o.rx || Math.round(w / 2),
    nz = o.rz || 5;
  for (const s of [1, -1])
    slope(
      b,
      -w / 2 - 0.2,
      w / 2 + 0.2,
      s * (d / 2 + 0.3),
      h - 0.02,
      0,
      h + H + 0.06,
      nx,
      nz,
      o.rcol || '#7b7f7a',
      o.rkind ?? K.metal,
      (i, j, x, z, y) => {
        if (b.dmg(x, y, z) < 0.15 || o.sky(b, i, j, x, z, s)) {
          if (o.lite) r.ops.push([x, y, z, 0.01, 0, (w / nx) * (d / 2 / nz), o.lite]);
          return true;
        }
        return false;
      },
    );
  // roof openings light the floor below: treat them as looking straight down
  return b;
}

// ---- street life ----
// What stands in the street used to be boxes. The boxes are still asked for, so that every number the town draws afterwards, and the
// list of things nobody may stand in, stay as they were. They are just not drawn: the shapes come from armor.js.
const NOWHERE = { v: () => 0, t() {}, f() {} };
export function instead(b, f) {
  const { sh, dt } = b;
  b.sh = b.dt = NOWHERE;
  f();
  b.sh = sh;
  b.dt = dt;
}
// into: the walls, or the small things that are only drawn nearby. Burnt: rust in patches, soot from below the windows up
export function shape(b, into, name, x, y, z, yaw, col, pitch = 0, soot = 0.5, rust = 0.75, dust = 0) {
  const { p, n, c, e } = husk(name),
    C = rgb(col),
    t = b.yaw + yaw,
    co = Math.cos(t),
    si = Math.sin(t),
    [X, Y, Z] = b.w(x, y, z),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    q = [0, 0, 0];
  for (let i = 0; i < p.length; i += 3) {
    const v = (i / 3) * 4,
      own = c[i] > 0.8 && c[i + 2] > 0.8,
      py = p[i + 1] * cp - p[i + 2] * sp,
      pz = p[i + 1] * sp + p[i + 2] * cp,
      ny = n[i + 1] * cp - n[i + 2] * sp,
      nz = n[i + 1] * sp + n[i + 2] * cp,
      r = noise(p[i] * 2.1 + X * 3 + p[i + 1], p[i + 2] * 1.9 + Z * 3 + p[i + 1] * 2),
      k = clamp((r - 0.35) * 2.4, 0, 1),
      d = 1 - soot * clamp((p[i + 1] - 0.55) * 1.3, 0, 1) * (0.5 + 0.5 * r),
      w = 1 + e[v] * 0.25;
    for (let j = 0; j < 3; j++) q[j] = (own ? lerp(C[j], EATEN[j], k * rust) * d * w : c[i + j]) * 1.05;
    if (dust) for (let j = 0; j < 3; j++) q[j] = lerp(q[j], DUST[j], dust * (0.3 + 0.7 * clamp(ny, 0, 1)) * (0.6 + 0.4 * r)); // most of it on what faces up
    into.v(X + p[i] * co + pz * si, Y + py, Z - p[i] * si + pz * co, n[i] * co + nz * si, ny, -n[i] * si + nz * co, q, 1, p[i] + p[i + 2], p[i + 1] + p[i] * 0.3, 0, 0.35 + 0.65 * e[v + 1]);
    if (i % 9 === 6) into.t(into.k - 3, into.k - 2, into.k - 1);
  }
}
const EATEN = [0.115, 0.058, 0.034],
  DUST = [0.27, 0.25, 0.21];
function car(b, x, z, yaw, col = null) {
  const y = b.gy(x, z),
    c = col || b.pick(['#5a3a2a', '#3a332e', '#6b4a35', '#4a4440']),
    o = { yaw, ao: 0.95 },
    co = Math.cos(yaw),
    si = Math.sin(yaw),
    P = (a, e) => [x + a * co + e * si, z - a * si + e * co],
    put = (a, h, e, w, hh, d, cc, q = {}) => {
      const p = P(a, e);
      b.box(p[0], y + h, p[1], w, hh, d, cc, { ...o, ...q });
    };
  const stand = [];
  instead(b, () => {
  put(0, 0.52, 0, 1.7, 0.5, 4.1, c, { tx: 0.96, tz: 0.97 });
  put(0, 0.8, 1.35, 1.5, 0.12, 1.2, c, { pitch: b.rr(-0.25, 0) });
  put(0, 1.33, -0.25, 1.45, 0.07, 1.6, c, { roll: b.rr(-0.06, 0.06) });
  for (const s of [-1, 1]) for (const q of [-1.05, 0.55]) put(s * 0.7, 1.05, q, 0.07, 0.56, 0.09, c, { pitch: q > 0 ? 0.45 : -0.2 });
  put(0, 0.82, -0.3, 1.4, 0.2, 1.7, '#191614');
  put(0, 0.95, -0.55, 1.2, 0.35, 0.15, '#2a2420', { pitch: -0.2 });
  for (const s of [-1, 1])
    for (const q of [-1.3, 1.3])
      if (b.R() < 0.8) {
        const p = P(s * 0.78, q);
        stand.push(p);
        b.cyl(p[0], y + 0.28, p[1], 0.28, 0.2, '#1c1917', { axis: 'x', seg: 8, det: 1, ao: 0.8 });
      }
  });
  shape(b, b.dt, 'car', x, y - 0.06, z, yaw, c);
  for (const p of stand) shape(b, b.dt, 'rim', p[0], y + 0.2, p[1], yaw, c);
  b.solid(x, y, z, 1.7, 0.85, 4.1, yaw);
  b.solid(x, y + 0.85, z, 1.4, 0.5, 1.7, yaw);
}
function lamp(b, x, z, yaw, bent) {
  const y = b.gy(x, z),
    co = Math.cos(yaw),
    si = Math.sin(yaw);
  if (bent) {
    if (b.nearPath(x + si * 1.7, y + 1.6, z + co * 1.7, 1)) return;
    b.beam([x, y, z], [x + si * 0.3, y + 2.6, z + co * 0.3], 0.13, STEEL, 2, { ao: 1 });
    b.beam([x + si * 0.3, y + 2.6, z + co * 0.3], [x + si * 3.4, y + 0.6, z + co * 3.4], 0.11, STEEL, 4, { ao: 1 });
    return;
  }
  b.box(x, y + 3.4, z, 0.13, 6.8, 0.13, STEEL, { ao: 1, solid: 1 });
  b.beam([x, y + 6.7, z], [x + si * 1.7, y + 7, z + co * 1.7], 0.09, STEEL, 0, { ao: 1 });
  b.box(x + si * 1.8, y + 6.98, z + co * 1.8, 0.24, 0.12, 0.6, '#a5a294', { ao: 1, yaw });
  return [x, y + 6.6, z];
}
function barrier(b, x, z, yaw) {
  const y = b.gy(x, z);
  b.box(x, y + 0.2, z, 2.4, 0.4, 0.6, CONC, { yaw, tz: 0.6, ao: 1 }).box(x, y + 0.65, z, 2.4, 0.55, 0.36, CONC, { yaw, tz: 0.6, ao: 1 });
  b.solid(x, y, z, 2.4, 0.9, 0.5, yaw);
}
const hut = (W, S, o) => {
  // small shed: four walls with one wide door, flat roof
  const b = new Bld(W, S, { ...o, fh: 3 }),
    { w, d } = o,
    h = o.h || 2.8,
    t = 0.2,
    r = b.room(0, -w / 2, w / 2, -d / 2, d / 2, { k: 'room', col: '#97907f', use: 1 });
  if (o.hit) o.hit(b);
  if (o.paths) b.paths = o.paths(b);
  const ext = { col: o.col || '#9a9488', kind: K[o.style] || K.plaster, ext: 1 },
    inn = { col: '#97907f', kind: K.paint };
  for (const [ax, s] of [
    ['z', 1],
    ['z', -1],
    ['x', 1],
    ['x', -1],
  ]) {
    const L = ax === 'z' ? w : d,
      ops = (o.ops && o.ops[ax + (s > 0 ? '+' : '-')]) || [];
    for (const q of ops) {
      const u = (q[0] + q[1]) / 2,
        a = (q[1] - q[0]) * (q[3] - q[2]);
      ax === 'z' ? b.light(r, u, (q[2] + q[3]) / 2, (s * d) / 2, 0, -s, a) : b.light(r, (s * w) / 2, (q[2] + q[3]) / 2, u, -s, 0, a);
    }
    b.panel({
      ax,
      c: s * ((ax === 'z' ? d : w) / 2 - t / 2),
      u0: -L / 2 + (ax === 'x' ? t : 0),
      u1: L / 2 - (ax === 'x' ? t : 0),
      v0: -0.8,
      v1: h,
      t,
      ops,
      [s > 0 ? 'A' : 'B']: ext,
      [s > 0 ? 'B' : 'A']: inn,
      E: BRICK,
      ek: 6,
      rim: 1,
    });
  }
  for (const q of o.walls || [])
    b.panel({
      ax: 'x',
      c: q[0],
      u0: -d / 2 + t,
      u1: d / 2 - t,
      v0: 0,
      v1: h - 0.1,
      t: 0.16,
      ops: q[1] ? [q[1]] : [],
      A: inn,
      B: inn,
      E: BRICK,
      ek: 6,
      eao: 0.5,
    });
  b.panel({
    ax: 'y',
    c: -0.08,
    u0: -w / 2 + t,
    u1: w / 2 - t,
    v0: -d / 2 + t,
    v1: d / 2 - t,
    t: 0.16,
    A: { col: '#827d72', kind: K.floor },
    whole: 1,
  });
  b.panel({
    ax: 'y',
    c: h + 0.02,
    u0: -w / 2 - 0.15,
    u1: w / 2 + 0.15,
    v0: -d / 2 - 0.15,
    v1: d / 2 + 0.15,
    t: 0.18,
    A: { col: '#5b5750', ext: 1 },
    B: { col: '#aaa595', kind: K.ceil },
    E: CORE,
    rim: 1,
    rebar: 1,
  });
  for (let i = 0; i < w * d * 0.35; i++) {
    const x = b.rr(-w / 2 + 0.4, w / 2 - 0.4),
      z = b.rr(-d / 2 + 0.4, d / 2 - 0.4);
    if (!b.nearPath(x, 0.2, z, 0)) b.scrap(x, 0, z, 1, 0.1, COLS.junk);
  }
  return b;
};

// ---- the places ----
function town(W, mat, out) {
  const s = RUINS.town,
    S = new Frame(W, s.x, s.z, s.yaw, 900),
    P = Math.PI,
    B = (o) => {
      const b = block(W, S, o);
      out.push(b);
      return b;
    };
  // 1: long block on the main street, the facade torn open over three floors
  B({
    name: 'Block 1',
    x: 13,
    z: 16.6,
    yaw: P,
    w: 46,
    d: 13,
    floors: 5,
    bays: 13,
    stairs: [3, 9],
    seed: 11,
    col: '#a9a79b',
    balc: [3, 1],
    hit: (b) =>
      b
        .hole(6, 9.2, 7.6, 7.6, 6.6, 4.3)
        .hole(-15, 14.5, 5, 3.2, 3.4, 4)
        .hole(-3.6, 7.4, -5.5, 1.5, 1.5, 1.6)
        .hole(17.4, 1.5, 6.4, 1.6, 1.6, 1.6)
        .hole(17.4, 1.5, -6.4, 1.6, 1.6, 1.6),
    paths: (b) => {
      b.rm(0, 1, 11).door = b.rm(0, -1, 11).door = 17.4;
      return [
        [
          [6, 10.6, 20],
          [6, 10.6, 7],
          [6.4, 10.4, 2.4],
        ],
        [
          [17.4, 1.5, 14],
          [17.4, 1.4, 0],
          [17.4, 1.5, -14],
        ],
      ];
    },
  });
  B({
    name: 'Block 2',
    x: -52,
    z: 16.6,
    yaw: P,
    w: 40,
    d: 13,
    floors: 4,
    bays: 11,
    stairs: [2, 8],
    seed: 23,
    col: '#8f9c9a',
    balc: [4, 2],
    hit: (b) =>
      b
        .hole(16, 11.5, 6, 4.4, 4.5, 4.5)
        .hole(-6, 5.2, 6.6, 1.5, 1.4, 1.5)
        .hole(-12, 9.3, 0.5, 2.0, 1.2, 2.2, { lit: 0.5 })
        .hole(-12, 12, 0.5, 2.6, 1.6, 2.6),
    paths: (b) => {
      const r = b.rm(2, 1, 6);
      r.door = r.x;
      return [
        [
          [-30, 7.5, 0],
          [-19, 7.5, 0],
          [r.x, 7.5, 0],
          [r.x, 7.4, 3.2],
        ],
      ];
    },
  });
  B({
    name: 'Block 3',
    x: 50,
    z: 34,
    yaw: P / 2,
    w: 42,
    d: 13,
    floors: 5,
    bays: 12,
    stairs: [3, 8],
    seed: 37,
    col: '#b0a58c',
    balc: [3, 0],
    hit: (b) =>
      b
        .hole(1, 15.6, -1.4, 3.4, 2.6, 3.6)
        .hole(-20, 9, 4, 6, 8, 5)
        .hole(12, 5.6, 6.6, 2.0, 1.8, 1.8)
        .hole(8.5, 7.4, 6, 1.4, 1.4, 1.4)
        .hole(-1.72, 4.5, 6.4, 1.7, 1.6, 1.6)
        .hole(-1.72, 4.5, -6.4, 1.7, 1.6, 1.6),
    paths: (b) => {
      b.rm(1, 1, 5).door = b.rm(1, -1, 5).door = -1.72;
      return [
        [
          [1, 24, -1.4],
          [1, 16, -1.4],
          [1, 13.6, -0.6],
          [1, 13.5, 0],
          [6, 13.4, 0],
        ],
        [
          [-1.72, 4.5, -15],
          [-1.72, 4.4, 0],
          [-1.72, 4.5, 15],
        ],
      ];
    },
  });
  B({
    name: 'Block 4',
    x: 14,
    z: 57,
    yaw: 0,
    w: 40,
    d: 13,
    floors: 4,
    bays: 11,
    stairs: [2, 7],
    seed: 41,
    col: '#9c8f80',
    style: 'plaster',
    burn: 0.45,
    hit: (b) => b.hole(20, 10, 0, 7.5, 6.6, 8.5).hole(-8, 6, -6.6, 2.3, 2.4, 2.2).hole(-14, 11.8, 1, 3, 2, 3),
  });
  B({
    name: 'Old House',
    x: -87,
    z: 19,
    yaw: P,
    w: 19,
    d: 12,
    floors: 3,
    bays: 5,
    stairs: [2],
    seed: 53,
    col: '#b59d76',
    style: 'plaster',
    roof: 'pitch',
    hit: (b) => b.hole(-7.5, 8.5, 5, 4.6, 5, 4.4).hole(3.6, 1.4, 6, 1.4, 1.6, 1.4),
  });
  B({
    name: 'Corner House',
    x: -37,
    z: 49,
    yaw: P / 2,
    w: 25,
    d: 12,
    floors: 3,
    bays: 7,
    stairs: [3],
    seed: 59,
    col: '#8a6f60',
    style: 'brick',
    roof: 'pitch',
    rcol: '#4b4744',
    tiles: 0.5,
    hit: (b) => b.hole(8, 10.5, -3, 5, 4.6, 5).hole(-7, 4.4, 6, 1.6, 1.6, 1.6),
  });
  const sch = B({
    name: 'School',
    x: -63,
    z: -40,
    yaw: 0,
    w: 60,
    d: 15.4,
    floors: 3,
    fh: 3.3,
    bays: 14,
    stairs: [4, 10],
    cw: 3,
    wide: 1,
    seed: 61,
    col: '#b5a98e',
    style: 'plaster',
    school: 1,
    win: [2.5, 1.7, 0.85],
    dw: 0.7,
    burn: 0.68,
    cols: ['#adb5a8', '#b6ae97', '#a9b1b2', '#b5a898'],
    hit: (b) => b.hole(-13, 7, 7.6, 6, 5, 5).hole(18, 9.8, 0, 4.2, 2.4, 4).hole(4, 5, 7.5, 1.7, 1.6, 1.4).hole(28, 9, -6, 5, 5, 5),
    paths: (b) => {
      const r = b.rm(1, -1, 5);
      r.door = r.x + 0.5;
      return [
        [
          [40, 4.8, 0],
          [30, 4.8, 0],
          [r.door, 4.8, 0],
          [r.door, 4.7, -3.8],
        ],
      ];
    },
  });
  sch.school = 1;
  B({
    name: 'Shops',
    x: 4,
    z: -16,
    yaw: 0,
    w: 29,
    d: 11,
    floors: 2,
    fh: 3.1,
    bays: 6,
    corridor: false,
    shop: 1,
    wide: 0,
    seed: 67,
    col: '#a89a86',
    style: 'plaster',
    win: [1.7, 1.5, 0.85],
    hit: (b) => b.hole(-9.3, 6.2, 2, 3.8, 2.6, 4.4).hole(4.8, 1.3, -1, 0.9, 1.5, 1.4, { lit: 0 }).hole(9, 4.7, -5.5, 1.5, 1.5, 1.4),
    paths: (b) => [
      [
        [7.1, 1.45, 14],
        [7.1, 1.45, 4],
        [7.1, 1.4, -0.9],
        [2.4, 1.4, -1.2],
      ],
      [
        [2.37, 1.4, 14],
        [2.37, 1.4, -14],
      ],
    ],
  });
  B({
    name: 'Market House',
    x: 32,
    z: -25,
    yaw: P / 2,
    w: 26,
    d: 12,
    floors: 3,
    bays: 7,
    stairs: [4],
    seed: 71,
    col: '#94938c',
    style: 'plaster',
    roof: 'pitch',
    tiles: 0.66,
    hit: (b) => b.hole(3, 7, 6.4, 4.2, 4.4, 4).hole(-9, 1.4, 6, 1.4, 1.5, 1.4),
  });
  B({
    name: 'Hospital',
    x: 8,
    z: -58,
    yaw: 0,
    w: 44,
    d: 14,
    floors: 4,
    fh: 3.2,
    bays: 11,
    stairs: [3, 8],
    cw: 2.8,
    wide: 0.5,
    seed: 73,
    col: '#b9b7ab',
    win: [1.9, 1.6, 0.85],
    ccol: '#a3b3ae',
    cols: ['#a9bdb8', '#b9bdb0', '#b3b3a4'],
    hit: (b) => b.hole(-20, 11, 2, 6.5, 6, 7.5).hole(5, 8.4, 7.6, 3.6, 3, 2.6).hole(13, 12.8, 0, 3, 2.2, 3),
    paths: (b) => {
      b.rm(2, 1, 6).door = 5;
      return [
        [
          [5, 8.1, 16],
          [5, 7.9, 6],
          [5, 7.9, 0],
          [22, 7.9, 0],
          [32, 7.9, 0],
        ],
      ];
    },
  });
  B({
    name: 'East Corner',
    x: 101,
    z: -30,
    yaw: -P / 2,
    w: 25,
    d: 11,
    floors: 2,
    fh: 3.1,
    bays: 5,
    corridor: false,
    shop: 1,
    wide: 0,
    seed: 79,
    col: '#977d6b',
    style: 'brick',
    roof: 'pitch',
    tiles: 0.45,
    rcol: '#5b4a40',
    hit: (b) => b.hole(7, 5, 4, 4.4, 4, 4).hole(-2.4, 1.3, 0, 0.8, 1.4, 1.2, { lit: 0 }),
  });
  B({
    name: 'Block 5',
    x: 85,
    z: 17.6,
    yaw: P,
    w: 34,
    d: 13,
    floors: 4,
    bays: 9,
    stairs: [4],
    seed: 83,
    col: '#a39a88',
    balc: [2, 1],
    hit: (b) => b.hole(-15, 10, 0, 7, 6.4, 9).hole(4, 5, 6.6, 1.7, 1.7, 1.6).hole(7, 11.8, 1, 2.8, 2, 3),
  });
  // culture house: one tall hall with a stage, half the roof is gone
  out.push(kultur(W, S));
  for (let i = 0; i < 3; i++)
    out.push(
      hut(W, S, {
        name: 'Garage',
        x: -74 + i * 8.6,
        z: 50,
        yaw: 0.02 * i,
        w: 8,
        d: 6.4,
        h: 2.7,
        seed: 90 + i,
        col: '#8d8576',
        style: 'brick',
        ops: {
          'z+': [
            [-3.3, -0.4, 0, 2.3],
            [0.4, 3.3, 0, 2.3],
          ],
          'z-': i === 1 ? [[-0.7, 0.7, 0.8, 2.1]] : [],
        },
        hit: i === 2 ? (b) => b.hole(1.5, 2.8, -1, 2, 1.4, 2) : null,
      }),
    );
  // streets
  S.name = s.name;
  S.paths = [
    [
      [134, 2.2, 0],
      [112, 2, 0],
      [84, 1.75, 4.7],
      [64, 1.75, 0.3],
      [40, 2.4, -5.2],
      [20, 2.2, -5.6],
      [8, 1.6, -6.6],
      [6.4, 1.45, -12],
    ],
    [
      [58, 3, -9.6],
      [20, 3, -3],
      [-1, 2.4, 4],
    ],
  ];
  const R = S.R;
  let last = null;
  for (let a = -112; a <= 118; a += 23) {
    const l = lamp(S, a, 8.2, P, R() < 0.3);
    if (l && last) for (const o of [0, 0.5]) S.wire([last[0], last[1] - o, last[2]], [l[0], l[1] - o, l[2]], 0.7);
    last = l;
    if (Math.abs(a + 20) > 9) lamp(S, a + 11, -8.2, 0, R() < 0.4);
  }
  for (const [x, z, y] of [
    [-44, 3.4, 1.5],
    [-6, -3.6, 1.7],
    [21, 4.5, 1.2],
    [38, -3.2, 1.56],
    [58, 5.6, 0.5],
    [70, -20, 2.2],
    [80, -14, 0.9],
    [-16, 28, 0.1],
    [-23, -30, 0],
    [-17, 60, 0.3],
    [24, 36, 0.8],
    [30, 40, 1.1],
    [8, 39, 2.6],
    [95, 4, 1.7],
    [-86, -4, 1.6],
    [-70, -20, 0.6],
    [-60, 40, 1.4],
  ])
    car(S, x, z, y);
  for (const [x, z, y] of [
    [112, -4.4, 1.4],
    [112, 4.2, 1.7],
    [-30, 5, 0.3],
    [-27, -5, 1.2],
    [45, -8, 0],
    [48.6, -8.4, 0.2],
    [60, -9, 0],
    [-12, 14, 1.5],
    [90, -12, 0.4],
  ])
    barrier(S, x, z, y);
  for (const [x, z, r, h] of [
    [-10, 32, 2.6, 1.2],
    [62, 24, 3, 1.5],
    [-26, -14, 2.2, 1],
    [40, 9, 2.4, 1],
    [-100, -22, 3, 1.4],
    [66, 46, 3.4, 1.7],
    [-52, 34, 2.4, 1.1],
  ])
    S.heap(x, z, r, h);
  // square: a fountain with a broken column
  S.cyl(68, S.gy(68, -21) + 0.3, -21, 3.4, 0.8, CONC, { seg: 18, solid: 1 });
  S.cyl(68, S.gy(68, -21) + 1.6, -21, 0.5, 2.6, '#a29c8c', { seg: 10, solid: 1, rag: 0.8 });
  // sandbags, crates, a bus across the street
  for (let i = 0; i < 26; i++)
    S.box(-22 + (i % 9) * 0.62, S.gy(-22, 8) + 0.13 + ((i / 9) | 0) * 0.24, 9 + (i % 2) * 0.06, 0.66, 0.25, 0.4, '#8c7f61', {
      tx: 0.85,
      tz: 0.7,
      ao: 1,
    });
  S.solid(-19.4, S.gy(-22, 8), 9, 5.6, 0.75, 0.5);
  bus(S, -20, -48, 0.25);
  bus(S, 74, 2.5, BUS);
  for (let i = 0; i < 260; i++) {
    const a = R() < 0.6 ? [S.rr(-115, 115), S.rr(-9, 9)] : [S.rr(-26, -14), S.rr(-80, 75)],
      k = S.rr(0.1, 0.55);
    S.box(a[0], S.gy(a[0], a[1]) + k * 0.12, a[1], k * 1.7, k * 0.4, k, S.pick(COLS.junk), {
      yaw: R() * 6,
      pitch: S.rr(-0.3, 0.3),
      roll: S.rr(-0.3, 0.3),
      nb: 1,
    });
  }
  for (let i = 0; i < 34; i++) {
    // kerb stones along the main street
    const a = -112 + i * 7;
    for (const z of [-4.6, 4.6])
      if (R() < 0.8 && Math.abs(a + 20) > 6) S.box(a, S.gy(a, z) + 0.03, z, 6.6, 0.22, 0.22, '#96928a', { yaw: S.rr(-0.02, 0.02), ao: 1, nb: 1 });
  }
  S.far = 330;
  out.push(S);
  return S;
}
function bus(b, x, z, yaw) {
  // a gutted bus you can fly through from end to end
  const y = b.gy(x, z) + 0.1,
    c = '#8a7a4a',
    co = Math.cos(yaw),
    si = Math.sin(yaw),
    put = (a, h, e, w, hh, d, cc, q = {}) => b.box(x + a * co + e * si, y + h, z - a * si + e * co, w, hh, d, cc, { yaw, ao: 0.9, ...q });
  const seats = [];
  instead(b, () => {
  put(0, 0.45, 0, 2.5, 0.25, 10.4, '#2a2622', { solid: 1, shell: 1, ao: 0.5 });
  put(0, 2.75, 0, 2.5, 0.12, 10.4, c, { solid: 1, shell: 1, kind: K.metal });
  for (const s of [-1, 1]) {
    put(s * 1.22, 0.85, 0, 0.08, 0.9, 10.4, c, { solid: 1, shell: 1, kind: K.metal });
    for (let i = 0; i < 6; i++) put(s * 1.22, 2, -5.1 + i * 2.04, 0.08, 1.5, 0.12, c, { solid: 1, shell: 1 });
    for (const e of [-3.2, 3.2]) put(s * 1.05, 0.35, e, 0.3, 0.75, 0.75, '#1b1816');
  }
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1])
      if (b.R() < 0.8) {
        put(s * 0.85, 0.95, -3.4 + i * 1.7, 0.5, 0.75, 0.12, '#38322b', { ao: 0.5, pitch: -0.15 });
        seats.push([s * 0.85, -3.4 + i * 1.7]);
      }
  });
  shape(b, b.sh, 'bus', x, y, z, yaw, '#6f6a55', 0, 0.75, 0.95);
  for (const [a, e] of seats) shape(b, b.dt, 'seat', x + a * co + e * si, y + 0.95, z - a * si + e * co, yaw, c, -0.15);
}
function kultur(W, S) {
  const b = hall(W, S, {
    name: 'Theater',
    x: 66,
    z: -46,
    yaw: 0,
    w: 32,
    d: 19,
    h: 8.4,
    bays: 6,
    rise: 2.4,
    seed: 101,
    col: '#c0b496',
    style: 'plaster',
    te: 0.45,
    icol: '#a8968a',
    rcol: '#5d5a54',
    rkind: 0,
    burn: 0.4,
    lite: 0.35,
    frame: { col: '#4a3d32', t: 0.4, skip: (x, s) => s > 0 && Math.abs(x) < 1 }, // no column in the main door
    hit: (b) => b.hole(-2, 9.5, 1, 7.4, 4.2, 6.6).hole(15, 7.4, 6, 4, 4, 4.5).hole(-9, 1.6, -9.4, 1.6, 1.7, 1.5),
    paths: () => [
      [
        [0, 2.2, 22],
        [0, 2.1, 9],
        [-3, 2, 1],
        [-11.4, 2.4, -1],
      ],
      [
        [-24, 2.2, -5.2],
        [-14, 2.2, -5.2],
        [-4, 2.2, 1],
        [0, 1.9, 9],
        [0, 2.2, 18],
      ],
    ],
    wall: (b, ax, s) => {
      const o = [];
      if (ax === 'z')
        for (let i = 0; i < 6; i++)
          o.push(s > 0 && (i === 2 || i === 3) ? null : [-16 + 5.33 * (i + 0.5) - 0.9, -16 + 5.33 * (i + 0.5) + 0.9, 1.4, 6.2]);
      if (ax === 'z' && s > 0) o.push([-1.8, 1.8, 0, 3.4], [-6.3, -4.6, 0, 2.6], [4.6, 6.3, 0, 2.6], [-1.6, 1.6, 4.6, 7]);
      if (ax === 'x') o.push(s > 0 ? [-1, 1, 0, 2.5] : [-6.2, -4.2, 0.95, 3.3]);
      return o.filter(Boolean);
    },
    sky: (b, i, j, x, z) => noise(i * 0.4 + 7, j * 0.6) > 0.72,
  });
  // stage, rows of seats, portico
  b.box(-12.6, 0.45, 0, 6, 0.9, 14, '#6d5138', { solid: 1, shell: 1, ao: 0.5, kind: K.floor });
  b.box(-9.5, 6.4, 0, 0.3, 3.4, 18, '#8a7565', { solid: 1, shell: 1, ao: 0.4, kind: K.paint });
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 9; j++) {
      const x = -5.5 + i * 1.5 + b.rr(-0.1, 0.1),
        z = -6.4 + j * 1.6;
      if (b.R() < 0.4 || b.nearPath(x, 0.6, z, 0.4) || Math.hypot(x + 2, z - 1) < 3) continue;
      const t = b.R() < 0.3;
      b.box(x, t ? 0.3 : 0.45, z, 0.45, 0.1, 1.4, '#5e2f2a', { roll: t ? 1.2 : 0 }).box(x + 0.24, t ? 0.2 : 0.75, z, 0.08, 0.6, 1.4, '#5e2f2a', {
        roll: t ? 1.2 : 0.15,
      });
    }
  b.heap(-2, 3.6, 3.2, 1.3, '#7a6f62', { y: -0.05 });
  for (let i = 0; i < 6; i++) {
    const x = -10 + i * 4;
    if (i === 4) b.cyl(x + 1.4, 0.3, 13, 0.42, 5, '#b3a88c', { axis: 'x', seg: 12, solid: 0 });
    else b.cyl(x, i === 1 ? 2 : 3.4, 12.2, 0.42, i === 1 ? 4.2 : 7.2, '#b3a88c', { seg: 12, solid: 1, rag: i === 1 ? 1.4 : 0 });
  }
  b.solid(6, -0.2, 13, 5, 0.9, 0.8);
  b.box(-1.2, 7.4, 11, 18.5, 0.8, 3.6, '#b3a88c', { solid: 1, shell: 1, kind: K.plaster, ao: 0.95 });
  b.box(0, -0.35, 11.5, 24, 0.7, 5, CONC, { solid: 1, shell: 1, ao: 0.9 });
  return b;
}
function factory(W, mat, out) {
  const s = RUINS.factory,
    S = new Frame(W, s.x, s.z, s.yaw, 700),
    P = Math.PI,
    w = 66,
    n = 11;
  const b = hall(W, S, {
    name: 'Factory Hall',
    x: -8,
    z: 2,
    yaw: 0,
    w,
    d: 27,
    h: 10,
    bays: n,
    rise: 2.6,
    seed: 211,
    col: '#82604f',
    style: 'brick',
    te: 0.45,
    icol: '#a49e8f',
    burn: 0.35,
    lite: 0.3,
    rcol: '#80857f',
    frame: { t: 0.42, m: 8, purlin: [-9, -4.5, 4.5, 9] },
    hit: (b) => b.hole(-22, 11, 5, 7, 4.5, 6.5).hole(20, 10, -13, 6, 7, 4.5).hole(-4, 2, 13.4, 2.4, 2.3, 1.6).hole(5, 6, 13.4, 2.2, 2, 1.6),
    paths: () => [
      [
        [45, 3, 0],
        [33, 3, 0],
        [-33, 3.2, 0],
        [-46, 4, 0],
      ],
      [
        [-20, 24, 6],
        [-20, 12, 5.6],
        [-20, 7, 4.5],
        [-24, 5.4, 0],
        [-33, 4, 0],
      ],
    ],
    wall: (b, ax, s) => {
      const o = [];
      if (ax === 'x') o.push([-2.9, 2.9, 0, 5.4], [-10.6, -7.4, 5.4, 8.6], [7.4, 10.6, 5.4, 8.6], ...(s > 0 ? [[7, 8.4, 0, 2.4]] : []));
      else
        for (let i = 0; i < n; i++) {
          const c = -w / 2 + (w / n) * (i + 0.5);
          o.push([c - 2.1, c + 2.1, 4.9, 8.6]);
          if (i % 3 === 1) o.push([c - 1.5, c + 1.5, 0, 3.2]);
          else if (i % 3 === 2) o.push([c - 1.7, c + 1.7, 1.2, 3.2]);
        }
      return o;
    },
    sky: (b, i, j, x, z, s) =>
      i % 6 === 2 || i % 6 === 3 ? j > 0 && j < 4 && noise(i, j * 0.8 + s) > 0.18 : noise(i * 0.35 + 3, j * 0.5 + s * 4) > 0.76,
    rx: 44,
    rz: 6,
  });
  // window bars that survived
  for (const q of [-1, 1])
    for (let i = 0; i < n; i++) {
      const c = -w / 2 + (w / n) * (i + 0.5);
      if (b.R() < 0.45 || b.dmg(c, 7, q * 13.3) < 0.5) continue;
      for (const e of [-0.7, 0.7]) if (b.R() < 0.7) b.box(c + e, 6.75, q * 13.25, 0.07, 3.7, 0.07, RUST, { ao: 0.9, solid: 1 });
      if (b.R() < 0.6) b.box(c, 7.9, q * 13.25, 4.2, 0.07, 0.07, RUST, { ao: 0.9 });
    }
  // crane rail and bridge
  for (const q of [-1, 1]) b.box(0, 7.9, q * 11.9, w - 1.4, 0.5, 0.35, '#8a6a2e', { solid: 1, shell: 1, ao: 0.45 });
  b.box(13.5, 8.3, 0, 0.8, 0.9, 23.4, '#a5802f', { solid: 1, shell: 1, ao: 0.5 }).box(13.5, 8.3, -5, 1.8, 1.1, 1.6, '#6b5a34', { solid: 1, ao: 0.5 });
  b.beam([13.5, 7.8, -5], [13.5, 4.6, -5], 0.05, '#1b1917', 0).box(13.5, 4.4, -5, 0.3, 0.5, 0.2, '#8a6a2e', { solid: 1 });
  // machines, tanks, conveyor, catwalk
  for (const [x, z, a, h, e] of [
    [-26, -8, 4, 2.4, 2.6],
    [-17, -8.6, 3, 1.7, 2],
    [-8, -8, 5, 2.9, 2.6],
    [4, -8.4, 3.4, 2, 2.2],
    [24, 8.4, 4.4, 2.6, 2.6],
    [14, 8.8, 3, 1.6, 2],
    [-14, 9.4, 3.4, 1.8, 2],
  ]) {
    const c = b.pick(['#5e6f68', '#6d6a58', '#5a6470', '#70614a']);
    b.box(x, h / 2, z, a, h, e, c, { solid: 1, shell: 1, kind: K.plain, tx: 0.94 });
    b.box(x + a * 0.2, h + 0.35, z, a * 0.4, 0.7, e * 0.5, c, { solid: 1 }).box(
      x - a * 0.35,
      h * 0.55,
      z + (z < 0 ? 1 : -1) * (e / 2 + 0.25),
      0.7,
      1,
      0.5,
      '#7c7a70',
    );
    b.cyl(x - a * 0.2, h * 0.6, z + (z < 0 ? 1 : -1) * (e / 2 + 0.12), 0.45, 0.25, '#3b3a36', { axis: 'z', seg: 12, det: 1 });
    if (b.R() < 0.6) b.beam([x, h, z], [x, 9.6, z + (z < 0 ? -2 : 2)], 0.3, '#7b7a70', 4);
  }
  for (const [x, z] of [
    [29, -8.5],
    [25.4, -9.6],
  ])
    b.cyl(x, 2.4, z, 1.6, 4.8, '#7f8580', { seg: 16, solid: 1, kind: K.metal });
  b.beam([-3, 1, 7.6], [-22, 4.4, 9.6], 0.3, '#4d4a42', 9, { w: 1.1, shell: 1 });
  for (const f of [0.2, 0.5, 0.8]) b.box(-3 - 19 * f, (1 + 3.4 * f) / 2, 7.6 + 2 * f, 0.14, 1 + 3.4 * f, 0.9, STEEL, { solid: 1 });
  b.box(2, 5.1, -11.6, 40, 0.1, 1.5, '#4f4c45', { solid: 1, shell: 1, kind: K.metal });
  for (let i = 0; i < 14; i++) b.box(-17.5 + i * 3, 5.6, -10.9, 0.05, 1, 0.05, RUST).box(-17.5 + i * 3, 2.5, -11, 0.1, 5, 0.1, STEEL, { solid: 1 });
  b.box(2, 6.1, -10.9, 40, 0.05, 0.05, RUST);
  b.heap(-22, 7.6, 3.6, 1.6, '#77706a', { y: -0.05 });
  b.heap(21, -9.5, 3.4, 1.7, '#7c5a4a', { y: -0.05 });
  b.scrap(0, 0, 0, 90, 30, COLS.junk, { sz: 0.38 });
  for (let i = 0; i < 9; i++) {
    const x = b.rr(-28, 28),
      z = b.rr(-10, 10);
    if (!b.nearPath(x, 8, z, 1.4)) b.wire([x, 9.9, z], [x + b.rr(-1, 1), b.rr(4.5, 8), z + b.rr(-1, 1)], 0, 0.04, 2);
  }
  out.push(b);
  // office wing
  const of = block(W, S, {
    name: 'Office',
    x: 54,
    z: 20,
    yaw: P / 2,
    w: 26,
    d: 12,
    floors: 3,
    bays: 7,
    stairs: [3],
    seed: 223,
    col: '#9b978b',
    wide: 0.5,
    win: [2.2, 1.5, 0.85],
    hit: (b) => b.hole(9, 8.5, 4, 5, 5, 5).hole(-6, 5, -6, 1.6, 1.6, 1.6).hole(-2, 9, 0, 2.6, 2, 2.6),
  });
  out.push(of);
  const st = hut(W, S, {
    name: 'Warehouse',
    x: 30,
    z: 40,
    yaw: 0,
    w: 22,
    d: 10,
    h: 4.4,
    seed: 227,
    col: '#8a5b47',
    style: 'brick',
    ops: {
      'z+': [
        [-9, -5.4, 0, 3.4],
        [-1.8, 1.8, 0, 3.4],
        [5.4, 9, 0, 3.4],
      ],
      'z-': [
        [-8, -6, 1.6, 3.4],
        [-1, 1, 1.6, 3.4],
        [6, 8, 1.6, 3.4],
      ],
      'x+': [[-1, 1, 0, 2.4]],
      'x-': [[-1, 1, 0, 2.4]],
    },
    walls: [
      [-3.7, [-1.2, 1.2, 0, 2.7]],
      [3.7, [-1.2, 1.2, 0, 2.7]],
    ],
    hit: (b) => b.hole(4, 4.6, 0, 2.6, 1.6, 2.6),
  });
  out.push(st);
  // chimney with a bite out of the top
  const cx = -38,
    cz = -30,
    gy = S.gy(cx, cz);
  S.cyl(cx, gy + 17, cz, 2.3, 34, '#8a5644', { r2: 1.55, seg: 16, open: 1, rag: 3.5, kind: K.brick, ao: 1 });
  for (let i = 0; i < 3; i++)
    for (const q of [0, 0.785])
      for (const f of [0, 1]) {
        const r = lerp(2.3, 1.55, (i + 0.5) / 3);
        S.solid(cx, gy + i * 10, cz, r * (f ? 1.85 : 0.77), 10.3, r * (f ? 0.77 : 1.85), q);
      }
  S.box(cx, gy + 1.4, cz, 6.4, 3, 6.4, '#7d5040', { solid: 1, shell: 1, kind: K.brick, ao: 1 });
  S.beam([cx + 3.2, gy + 2, cz], [-30, gy + 6, -12], 1.5, '#77705f', 8, { shell: 1, ao: 1 });
  // tank farm
  for (const [x, z, r, h, k] of [
    [-12, -34, 4.6, 8, 0],
    [1, -36, 4.6, 8, 1],
    [14, -34, 4.6, 8, 0],
  ]) {
    const y = S.gy(x, z);
    S.cyl(x, y + h / 2, z, r, h, k ? '#4a423b' : '#9aa09a', {
      seg: 20,
      solid: !k,
      open: k,
      kind: K.metal,
      ao: 1,
      skip: k ? (i) => i > 1 && i < 6 : null,
      rag: k ? 1.5 : 0,
    });
    if (!k) S.cyl(x, y + h + 0.5, z, r, 1, '#8a908a', { seg: 20, r2: 0.6, kind: K.metal, ao: 1 });
    else
      for (let i = 0; i < 20; i++) {
        if (i > 1 && i < 6) continue; // blown open: you can fly in from above or from the side
        const a = ((i + 0.5) / 20) * 6.283;
        S.solid(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.2, h - 1.4, 1.55, -a);
      }
  }
  // pipe rack with a gap you can dive under, ending in a broken bend
  for (let i = 0; i < 7; i++) {
    const x = -34 + i * 10,
      z = -22,
      y = S.gy(x, z);
    for (const q of [-1.3, 1.3]) S.box(x, y + 2.7, z + q, 0.25, 5.4, 0.25, STEEL, { solid: 1, shell: 1, ao: 1 });
    S.box(x, y + 5.3, z, 0.25, 0.25, 3.2, STEEL, { solid: 1, shell: 1, ao: 1 });
  }
  const py = S.gy(0, -22) + 5.7;
  for (const [q, r, c, a, l] of [
    [-0.9, 0.32, '#8d8a7a', -4, 62],
    [0, 0.42, '#7d5b3f', 6, 40],
    [0.9, 0.26, '#6f7d7a', -14, 42],
  ]) {
    S.cyl(a, py, -22 + q, r, l, c, { axis: 'x', seg: 10, ao: 1, kind: K.metal });
    S.solid(a, py - r, -22 + q, l, r * 2, r * 2);
  }
  // conveyor gallery up to a hopper
  const hx = 34,
    hz = -33,
    hy = S.gy(hx, hz);
  for (const a of [-2.6, 2.6]) for (const c of [-2.6, 2.6]) S.box(hx + a, hy + 4, hz + c, 0.4, 8, 0.4, CONC, { solid: 1, shell: 1, ao: 1 });
  S.box(hx, hy + 11, hz, 7, 6, 7, '#858a86', { solid: 1, shell: 1, kind: K.metal, ao: 1 });
  S.box(hx, hy + 7.2, hz, 2.4, 1.8, 2.4, '#6f736f', { solid: 1, shell: 1, kind: K.metal, ao: 0.8, tx: 2.4, tz: 2.4 });
  S.beam([hx + 2, hy + 12, hz + 2], [58, S.gy(58, -8) + 0.8, -8], 1.9, '#73776f', 16, { shell: 1, kind: K.metal, ao: 1 });
  for (const f of [0.35, 0.68])
    S.box(lerp(hx, 58, f), hy + (12 * (1 - f)) / 2, lerp(hz, -8, f), 0.3, 12 * (1 - f), 1.6, STEEL, { solid: 1, shell: 1, ao: 1 });
  // yard
  for (const [x, z, y] of [
    [44, -2, 0.4],
    [40, 5, 1.4],
    [8, 24, 1.5],
    [-20, 26, 0.3],
    [-46, 12, 0.1],
  ])
    car(S, x, z, y);
  bus(S, -30, 28, 1.3);
  for (const [x, z, y] of [
    [60, 0, 1.5],
    [60, 3.4, 1.7],
    [-52, -4, 1.5],
    [18, 22, 0.1],
    [21, 22.4, 0.2],
  ])
    barrier(S, x, z, y);
  for (const [x, z, r, h] of [
    [-52, 18, 3.2, 1.6],
    [2, 21, 2.8, 1.3],
    [20, -20, 2.6, 1.2],
  ])
    S.heap(x, z, r, h, '#7c5a4a');
  for (let i = 0; i < 4; i++) {
    // containers: two of them open at both ends
    const x = -8 + i * 6.6,
      z = 38 + (i % 2) * 2,
      y = S.gy(x, z),
      c = ['#7a4a34', '#4f6670', '#6d6b4a', '#7a4a34'][i];
    const yw = 0.1 * (i - 1.5);
    S.box(x, y + 0.1, z, 2.5, 0.2, 6.2, c, { yaw: yw, solid: 1, shell: 1, ao: 0.6 }).box(x, y + 2.6, z, 2.5, 0.1, 6.2, c, {
      yaw: yw,
      solid: 1,
      shell: 1,
      kind: K.metal,
      ao: 0.95,
    });
    for (const q of [-1.2, 1.2])
      S.box(x + q * Math.cos(yw), y + 1.35, z - q * Math.sin(yw), 0.1, 2.5, 6.2, c, { yaw: yw, solid: 1, shell: 1, kind: K.metal, ao: 0.85 });
    if (i % 2)
      S.box(x + -3.05 * Math.sin(yw), y + 1.35, z - 3.05 * Math.cos(yw), 2.4, 2.5, 0.1, c, { yaw: yw, solid: 1, shell: 1, kind: K.metal, ao: 0.85 });
  }
  let last = null;
  for (const x of [-50, -25, 0, 25, 50]) {
    const l = lamp(S, x, 30, P, x === 25);
    if (l && last) S.wire(last, l, 0.9);
    last = l;
  }
  S.far = 330;
  out.push(S);
}
function farm(W, s, seed, out) {
  const S = new Frame(W, s.x, s.z, s.yaw, seed),
    R = S.R,
    w = 22 + R() * 7,
    d = 11.5 + R() * 2;
  out.push(
    hall(W, S, {
      name: s.name,
      x: -11,
      z: -5,
      yaw: S.rr(-0.1, 0.1),
      w,
      d,
      h: 4.6,
      bays: 6,
      rise: d * 0.42,
      seed: seed + 1,
      col: S.pick(['#7a4a38', '#7d6b52', '#6b5a4a']),
      core: '#5d4c3a',
      wood: 1,
      te: 0.18,
      icol: '#7a6a55',
      ikind: K.plank,
      style: 'plank',
      burn: 0.3,
      loft: 1,
      lite: 0.3,
      rcol: S.pick(['#6a4034', '#67665f', '#594a42']),
      rkind: R() < 0.5 ? K.metal : 0,
      frame: { col: '#4b3b2c', t: 0.26, m: 4 },
      hit: (b) => b.hole(b.rr(-7, 5), 7.4, b.rr(1, 4), b.rr(3, 4.6), 3.4, 3.6).hole(b.rr(4, 9), 2, -d / 2, 2, 1.9, 1.4),
      paths: () => [
        [
          [w, 2, 0],
          [-w, 2, 0],
        ],
      ],
      wall: (b, ax, q) =>
        ax === 'x'
          ? [[-1.9, 1.9, 0, 3.7]]
          : [
              [-w / 2 + 2, -w / 2 + 3.4, 1.3, 2.6],
              [w / 12 - 0.9, w / 12 + 0.9, 0, 2.5],
              [w / 2 - 4, w / 2 - 2.6, 1.3, 2.6],
            ],
      sky: (b, i, j) => noise(i * 0.4 + seed, j * 0.6 + seed) > 0.66,
      rx: 18,
      rz: 5,
    }),
  );
  const b = out[out.length - 1];
  for (let i = 0; i < 7; i++) {
    const x = b.rr(-w / 2 + 2, w / 2 - 2),
      z = (R() < 0.5 ? 1 : -1) * (d / 2 - 1.4);
    b.cyl(x, 0.65, z, 0.65, 1.2, '#a08a52', { axis: 'x', seg: 12, solid: 1, det: 1 });
  }
  const g = S.rr(9, 12);
  out.push(
    block(W, S, {
      name: s.name + ' house',
      x: g + 6,
      z: 8,
      yaw: -P2,
      w: 12,
      d: 9,
      floors: 2,
      fh: 2.9,
      bays: 3,
      stairs: [1],
      cw: 2.1,
      seed: seed + 2,
      col: S.pick(['#b3a88e', '#a08a72', '#9aa09a']),
      style: 'plaster',
      roof: 'pitch',
      tiles: 0.5,
      win: [1.3, 1.4, 0.85],
      hit: (q) => q.hole(q.rr(-4, 4), 5, 4.4, 3.4, 3, 3).hole(4, 1.4, -4.4, 1.3, 1.5, 1.3),
    }),
  );
  // silo, well, fence, wrecks
  const y = S.gy(8, -16);
  S.cyl(8, y + 5, -16, 2.6, 10, '#a3a8a4', { seg: 16, solid: 1, kind: K.metal, ao: 1 });
  S.cyl(8, y + 10.7, -16, 2.7, 1.6, '#8d928e', { seg: 16, r2: 0.3, kind: K.metal, ao: 1 });
  car(S, 2, 12, R() * 6);
  car(S, -20, 12, R() * 6, '#5b6242');
  S.heap(20, -6, 2.6, 1.2);
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4 - 26;
    if (R() < 0.7) S.box(a, S.gy(a, 22) + 0.55, 22, 0.12, 1.2, 0.12, '#5d4c3a', { ao: 1, roll: S.rr(-0.15, 0.15) });
    if (R() < 0.5) S.box(a + 1.2, S.gy(a, 22) + 0.85, 22, 2.4, 0.12, 0.05, '#5d4c3a', { ao: 1, roll: S.rr(-0.1, 0.1) });
  }
  out.push(S);
}
const P2 = Math.PI / 2;
function petrol(W, out) {
  const s = RUINS.petrol,
    S = new Frame(W, s.x, s.z, s.yaw, 301),
    y = S.gy(0, 4) + 0.1;
  out.push(
    hut(W, S, {
      name: s.name,
      x: 0,
      z: -9,
      yaw: 0,
      w: 15,
      d: 7.4,
      h: 3.2,
      seed: 303,
      col: '#b8b2a2',
      ops: {
        'z+': [
          [-6.6, -3.6, 0.5, 2.6],
          [-3, -1.5, 0, 2.4],
          [-0.9, 2.4, 0.5, 2.6],
          [3.2, 6.4, 0.5, 2.6],
        ],
        'z-': [
          [-5, -3.6, 0, 2.3],
          [3, 4.4, 1, 2.4],
        ],
        'x+': [[-1, 1, 0.9, 2.4]],
        'x-': [],
      },
      walls: [[2.8, [-2.2, -0.9, 0, 2.3]]],
      hit: (b) => b.hole(-5, 3.2, -1, 2.2, 1.4, 2.4),
      paths: () => [
        [
          [-2.2, 1.4, 6],
          [-2.2, 1.4, 1],
          [-4.3, 1.4, -1],
          [-4.3, 1.4, -6],
        ],
      ],
    }),
  );
  // canopy, one corner has dropped
  for (const [a, c] of [
    [-6.5, 1.8],
    [6.5, 1.8],
    [-6.5, 8.2],
  ])
    S.box(a, y + 2.4, c, 0.4, 4.8, 0.4, '#9c9a90', { solid: 1, shell: 1, ao: 1 });
  S.beam([6.5, y, 8.2], [7.2, y + 2.6, 9], 0.4, '#9c9a90', 3, { shell: 1, ao: 1 });
  const C = { x: 0, z: 5 };
  for (let i = 0; i < 4; i++) {
    const x = -7.5 + i * 5 - 0,
      dr = [0, 0, 0.1, 1.1][i];
    S.box(x, y + 5.05 - dr * 0.8, C.z, 5.05, 0.5, 9.6, i % 2 ? '#b0483a' : '#c9c4b6', { shell: 1, roll: -dr * 0.4, ao: 0.95, sh: 1 });
    for (let k = 0; k < 2; k++) S.solid(x - 1.25 + k * 2.5, y + 4.7 - dr * (k ? 1.4 : 0.4), C.z, 2.5, 0.7, 9.6);
  }
  for (const [a, t] of [
    [-3.5, 0],
    [0, 0.35],
    [3.5, 0],
  ]) {
    S.box(a, y + 0.08, 5, 1.2, 0.2, 3.6, CONC, { solid: 1, shell: 1, ao: 0.8 });
    S.box(a, y + 0.9, 5, 0.6, 1.5, 0.9, t ? CHAR : '#b7463a', { solid: 1, roll: t, ao: 0.9 }).box(a, y + 1.8, 5, 0.7, 0.35, 0.95, '#d8d4c6', {
      roll: t,
      ao: 0.9,
    });
  }
  S.box(11.5, S.gy(11.5, 10) + 3, 10, 0.3, 6, 0.3, STEEL, { solid: 1, shell: 1, ao: 1 }).box(11.5, S.gy(11.5, 10) + 6.2, 10, 0.3, 2.4, 2, '#b7463a', {
    solid: 1,
    shell: 1,
    ao: 1,
    roll: 0.06,
  });
  car(S, 1.8, 3, 0.1);
  car(S, -9.4, 9, 1.2);
  S.heap(5, 11.5, 2, 0.8);
  S.heap(-10, -6, 2.2, 1);
  S.scrap(0, y, 4, 60, 11, COLS.junk);
  out.push(S);
}
function tower(W, s, seed, out) {
  // water tower: tank on legs you can fly between, with a hole through the tank
  const S = new Frame(W, s.x, s.z, s.yaw, seed),
    y = S.gy(0, 0),
    h = 15 + S.R() * 3,
    r = 4.2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283,
      p = (q, k) => [Math.cos(q) * k, Math.sin(q) * k],
      [x0, z0] = p(a, 5),
      [x1, z1] = p(a, 3.6),
      n = p(a + 1.0472, 4.4);
    S.beam([x0, y - 0.5, z0], [x1, y + h, z1], 0.42, CONC, 6, { shell: 1, ao: 1 });
    if (i % 2) S.beam([x0 * 0.88, y + h * 0.45, z0 * 0.88], [n[0], y + h * 0.45, n[1]], 0.26, CONC, 1, { shell: 1, ao: 1 });
  }
  const n = 18,
    k0 = 2,
    gap = (i) => (i >= k0 && i < k0 + 3) || (i >= k0 + 9 && i < k0 + 12);
  S.cyl(0, y + h + 0.1, 0, r + 0.2, 0.5, CONC, { seg: n, solid: 1, ao: 0.9 });
  S.cyl(0, y + h + 3.2, 0, r, 5.8, '#8b6f5c', { seg: n, open: 1, skip: gap, kind: K.plaster, rag: 1, ao: 1 });
  for (let i = 0; i < n; i++) {
    if (gap(i)) continue;
    const a = ((i + 0.5) / n) * 6.283;
    S.solid(Math.cos(a) * r, y + h + 0.3, Math.sin(a) * r, 0.25, 5.3, 1.5, -a);
  }
  S.cyl(0, y + h + 6.8, 0, r + 0.5, 2, '#5f4a40', { seg: n, r2: 0.4, open: 1, skip: (i) => i > 11 && i < 15, ao: 1 });
  S.solid(0, y + h + 5.9, 0, 5.4, 0.9, 5.4);
  S.solid(0, y + h + 6.8, 0, 2.6, 0.9, 2.6);
  S.beam([1, y, 0], [1, y + h, 0], 0.3, RUST, 1, { shell: 1, ao: 0.8 });
  S.heap(4, 5, 2.4, 1.1);
  S.far = 260;
  out.push(S);
}
function viaduct(W, out) {
  // railway viaduct across the valley: one span blown away, one hanging down
  const { x, z0, z1 } = VIADUCT,
    n = 11,
    L = (z1 - z0) / n,
    top = Math.max(W.height(x, z0), W.height(x, z1)) + 3.2,
    S = new Frame(W, x, (z0 + z1) / 2, 0, 401, top),
    Z = (i) => z0 - S.z + L * i,
    C = '#8f8577';
  S.name = 'Viaduct'; // story/span.js puts another one in its place
  const deck = (i, o = {}) => {
    const a = Z(i) + (o.a || 0),
      b = Z(i + 1) - (o.b || 0);
    S.box(0, -0.5, (a + b) / 2, 6.4, 1, b - a, C, { shell: 1, solid: 1, ao: 0.95, sh: 1 });
    for (const q of [-1, 1]) {
      S.box(q * 3.05, 0.45, (a + b) / 2, 0.3, 0.9, b - a, C, { shell: 1, solid: 1, ao: 1 });
      S.box(q * 0.75, 0.12, (a + b) / 2, 0.1, 0.16, b - a, RUST, { ao: 1 });
      if (o.a || o.b)
        for (let k = 0; k < 7; k++)
          S.beam(
            [S.rr(-3, 3), -S.rr(0.1, 0.9), o.b ? b : a],
            [S.rr(-3, 3), -S.rr(0.6, 1.8), (o.b ? b : a) + (o.b ? 1 : -1) * S.rr(0.6, 1.5)],
            0.05,
            '#4a3529',
            0,
            { ao: 1 },
          );
    }
    for (let z = a; z < b; z += 0.9) S.box(0, 0.05, z, 2.5, 0.12, 0.25, '#3d3229', { ao: 1, nb: 1 });
  };
  for (let i = 0; i <= n; i++) {
    const z = Z(i),
      g = S.gy(0, z) - 1,
      stub = i === 5;
    const h = stub ? -g - 6.5 : -g - 1;
    if (h > 0.5) {
      // pier with a hole through it, so you can thread the row
      const H = g + h,
        ho = h > 9 && !stub ? 1 : 0;
      if (ho) {
        const a = g + h * 0.5;
        for (const q of [-1, 1]) S.box(q * 2, g + h / 2, z, 1.8, h, 2.2, C, { shell: 1, solid: 1, kind: K.brick, ao: 1, sh: 1.1 });
        S.box(0, (g + a - 1.6) / 2, z, 2.3, a - 1.6 - g, 2.2, C, { shell: 1, solid: 1, kind: K.brick, ao: 0.9, sh: 1.1 });
        S.box(0, (a + 1.6 + H) / 2, z, 2.3, H - a - 1.6, 2.2, C, { shell: 1, solid: 1, kind: K.brick, ao: 0.9, sh: 1.1 });
      } else S.box(0, g + h / 2, z, 5.8, h, 2.2, C, { shell: 1, solid: 1, kind: K.brick, ao: 1, sh: 1.1 });
      if (stub) {
        S.scrap(0, H, z, 16, 2, [C, CORE]);
        S.heap(4, z, 4, 2.6, '#80766a');
        S.heap(-3, z + 6, 4.4, 2.2, '#80766a');
      }
    }
  }
  for (let i = 0; i < n; i++) {
    if (i === 4) deck(i, { b: 17 });
    else if (i === 5) {
      // hanging span
      const a = [0, -0.6, Z(6)],
        e = [0.8, S.gy(0, Z(5) + 5) + 1.2, Z(5) + 5];
      S.beam(a, e, 1, C, 12, { w: 6.2, shell: 1, ao: 0.95 });
    } else deck(i);
    if (i !== 4 && i !== 5)
      // arch ribs under the deck
      for (const q of [-2.4, 2.4]) {
        let p = null;
        for (let k = 0; k <= 8; k++) {
          const f = k / 8,
            c = [q, -1 - 4.6 * Math.pow(Math.abs(f - 0.5) * 2, 2.2), Z(i) + 1 + (L - 2) * f];
          if (S.gy(0, c[2]) > -7) continue;
          if (p) S.beam(p, c, 0.7, C, 2, { shell: 1, ao: 0.9 });
          p = c;
        }
      }
  }
  S.heap(5, Z(5) + 4, 3.4, 1.8, '#80766a');
  // burnt-out wagons on the bridge
  for (const [i, t] of [
    [1, 0],
    [8, 0.05],
  ]) {
    const z = Z(i) + 8;
    S.box(0, 1, z, 2.9, 0.4, 13, '#2d2824', { shell: 1, solid: 1, ao: 0.9 });
    for (const q of [-1, 1]) S.box(q * 1.45, 2.3, z, 0.1, 2.3, 13, '#6a4434', { shell: 1, solid: 1, kind: K.metal, roll: t, ao: 1 });
    S.box(0, 3.5, z - 3, 3, 0.1, 7, '#6a4434', { shell: 1, solid: 1, kind: K.metal, ao: 1 });
  }
  S.far = 420;
  out.push(S);
}

// ---- entry points for world.js ----
export function buildRuins(W) {
  const t0 = performance.now();
  const mat = ruinMat(),
    out = [];
  W.ruinSolids = 0;
  W.ruins = {};
  town(W, mat, out);
  factory(W, mat, out);
  farm(W, RUINS.farm, 501, out);
  farm(W, RUINS.farm2, 511, out);
  farm(W, RUINS.farm3, 521, out);
  petrol(W, out);
  tower(W, RUINS.tower, 601, out);
  tower(W, RUINS.tower2, 607, out);
  viaduct(W, out);
  for (const b of out) {
    if (b.name) W.ruins[b.name] = b;
    b.done(mat);
  }
  W.ruinHides = HIDES.map(([n, f, y, i, e, r, label]) => {
    const b = W.ruins[n],
      p = b.paths[0],
      q = p[p.length - 1],
      a = b.w(q[0], y, q[2]),
      c = b.w(...p[e]);
    return {
      x: a[0],
      y: a[1],
      z: a[2],
      r,
      n: i,
      name: n,
      label: label || 'floor ' + f,
      door: { x: c[0], y: c[1], z: c[2] },
      path: p.map((v) => b.w(...v)),
    };
  });
  W.ruinThings = out.flatMap((b) => b.things.filter((c) => W.ruinHides.some((h) => Math.hypot(h.x - c.x, h.z - c.z) < 8 && Math.abs(h.y - c.y0) < 3)));
  for (const b of out) b.things = null;
  course(W);
  W.ruinMat = mat;
  W.ruinMs = Math.round(performance.now() - t0);
}
// Where a man can stand on a floor inside: at x, z if it is free, or else at the nearest free place, at least 1.1 m from those who are
// there already. No chance in it, so the rest of the map does not change. men: everybody so far. room: how far he may walk from his
// place (units.js). Two in one room get less, so that they do not walk into each other. The one who was there first is changed too.
export function standing(W, men, x, z, floor, room = 0) {
  const O = [0, 0, 0],
    // he stops 0.7 m before the point he goes to, and that is at most room away along both axes
    reach = (r) => Math.max(0, r * 1.42 - 0.7),
    near = men.filter((m) => m.floor === floor && Math.hypot(m.hx - x, m.hz - z) < 6),
    free = (a, b) => ![0.45, 1, 1.6].some((h) => W.collide([a, floor + h, b], O, 0.3)) && !W.ruinThings.some((c) => c.y1 > floor + 0.12 && c.y0 < floor + 1.7 && boxHit(c, [a, clamp(floor + 1, c.y0, c.y1), b], O, 0.28)),
    solid = (a, b) => Math.abs(floor - W.height(a, b)) < 0.15 || W.collide([a, floor, b], O, 0.12) > 0,
    fits = (a, b) => free(a, b) && [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([i, j]) => solid(a + i, b + j)) && W.sees(x, floor + 1.2, z, a, floor + 1.2, b),
    gap = (a, b) => near.reduce((d, m) => Math.min(d, Math.hypot(m.hx - a, m.hz - b)), 9);
  // The one who has to move does not see more of the way in than he would have, and does not lie behind anything low, seen from the
  // middle of the room, or the mission gets harder.
  const H = W.ruinHides.find((h) => h.y === floor && Math.hypot(h.x - x, h.z - z) < 6),
    e = H?.path[0],
    open = (a, b) => !H || (Math.hypot(a - H.x, b - H.z) < 1.8 && [0.8, 1.2].every((h) => W.sees(H.x, floor + h, H.z, a, floor + 0.3, b))),
    eye = (a, b) => (e ? [0, 4, 8, 12, 16, 20, 25, 30].reduce((n, h) => n + W.sees(a, floor + 1.5, b, e[0], e[1] + h, e[2]), 0) : 0),
    most = eye(x, z);
  let p = null;
  for (const [want, hid] of near.length ? [[1.3, 1], [1.1, 1], [1.3], [1.1]] : [[0]])
    for (let r = 0; r < 3 && !p; r += 0.15)
      for (let k = 0; k < (r ? 16 : 1) && !p; k++) {
        const a = x + Math.cos(k * 0.3927) * r,
          b = z + Math.sin(k * 0.3927) * r;
        if (gap(a, b) >= want && fits(a, b) && (!hid || (open(a, b) && eye(a, b) <= most))) p = { x: a, z: b };
      }
  p = p || { x, z };
  const far = (r) => [0, 1, 2, 3, 4, 5, 6, 7].every((k) => free(p.x + Math.cos(k * 0.7854) * reach(r), p.z + Math.sin(k * 0.7854) * reach(r)));
  while (room > 0.49 && !far(room)) room = Math.max(0.49, room - 0.1);
  if (near.length) {
    room = Math.min(room, ((gap(p.x, p.z) - 1.3) / 2 + 0.69) / 1.42);
    for (const m of near) m.room = Math.min(m.room, room);
  }
  return { ...p, room };
}
// ground colours: streets, yards and ash under the buildings. g is in metres here.
export function paintRuins(g, road) {
  const box = (s, x, z, w, d, yaw, col) => {
      g.save();
      g.translate(s.x, s.z);
      g.rotate(-s.yaw);
      g.translate(x, z);
      g.rotate(-yaw);
      g.fillStyle = col;
      g.fillRect(-w / 2, -d / 2, w, d);
      g.restore();
    },
    blob = (s, r, col, a) => {
      const q = g.createRadialGradient(s.x, s.z, r * 0.3, s.x, s.z, r);
      q.addColorStop(0, `rgba(${col},${a})`);
      q.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = q;
      g.fillRect(s.x - r, s.z - r, 2 * r, 2 * r);
    },
    A = '#5d5b57',
    t = RUINS.town,
    f = RUINS.factory,
    way = (a, b, w, col) => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(...a);
      g.lineTo(...b);
      g.stroke();
    },
    L = (s, x, z) => [s.x + x * Math.cos(s.yaw) + z * Math.sin(s.yaw), s.z - x * Math.sin(s.yaw) + z * Math.cos(s.yaw)];
  blob(t, 140, '112,104,88', 0.95);
  blob(f, 105, '100,93,82', 0.95);
  const e = L(t, 118, 0);
  way([road(e[1] + 14), e[1] + 14], e, 9, '#6f6348');
  way([road(e[1] + 14), e[1] + 14], e, 6, A);
  const h = L(f, -58, 0);
  way([road(h[1] - 6), h[1] - 6], h, 8, '#6f6348');
  way([road(h[1] - 6), h[1] - 6], h, 5.5, A);
  way([road(1010), 1010], L(RUINS.farm, -14, 18), 4, '#75674a');
  way([road(742), 742], [RUINS.petrol.x, RUINS.petrol.z], 12, '#66625a');
  box(t, 0, 0, 236, 15, 0, '#77736a');
  box(t, 0, 0, 236, 9, 0, A);
  box(t, -20, 0, 12, 170, 0, '#77736a');
  box(t, -20, 0, 7.5, 170, 0, A);
  box(t, 68, -22, 46, 26, 0, '#8a8478');
  box(t, 14, 37, 44, 26, 0, '#6e6a5a');
  box(t, -63, -20, 54, 22, 0, '#7c776c');
  box(f, 0, 0, 122, 92, 0, '#6b675f');
  box(RUINS.petrol, 0, 3, 28, 24, 0, '#66635d');
  box(RUINS.petrol, 0, -9, 18, 10, 0, '#4a453e');
  for (const s of [RUINS.farm, RUINS.farm2, RUINS.farm3]) {
    box(s, -11, -5, 33, 17, 0, '#4a453e');
    box(s, 16.5, 8, 13, 16, 0, '#4a453e');
    box(s, 2, 9, 40, 14, 0, '#6a5d48');
  }
  for (const [x, z, w, d, y] of FOOT) box(t, x, z, w + 2, d + 2, y, '#4a453e');
  g.fillStyle = 'rgba(40,34,28,.35)';
  const R = rng(77);
  for (let i = 0; i < 90; i++) {
    const s = R() < 0.6 ? t : f,
      p = L(s, (R() - 0.5) * 220 * (s === t ? 1 : 0.5), (R() - 0.5) * 150 * (s === t ? 1 : 0.55));
    g.beginPath();
    g.ellipse(p[0], p[1], 1 + R() * 4, 1 + R() * 3, R() * 3, 0, 7);
    g.fill();
  }
}
// footprints in the town, darker ground under and around the walls
const FOOT = [
  [13, 16.6, 46, 13, 0],
  [-52, 16.6, 40, 13, 0],
  [50, 34, 13, 42, 0],
  [14, 57, 40, 13, 0],
  [-87, 19, 19, 12, 0],
  [-37, 49, 12, 25, 0],
  [-63, -40, 60, 15, 0],
  [4, -16, 29, 11, 0],
  [32, -25, 12, 26, 0],
  [8, -58, 44, 14, 0],
  [101, -30, 11, 25, 0],
  [85, 17.6, 34, 13, 0],
  [66, -46, 32, 19, 0],
  [-65, 50, 26, 7, 0],
];

// Where the soldiers hide: building, storey, floor height, number of men, which path point is the way in, room size, label
const HIDES = [
  ['Block 1', 4, 9, 2, 1, 0.5],
  ['Block 2', 3, 6, 1, 1, 0.9],
  ['Block 3', 5, 12, 1, 1, 0.7],
  ['School', 2, 3.3, 2, 1, 1.2],
  ['Shops', 1, 0, 2, 1, 1],
  ['Theater', 1, 0.9, 2, 1, 1.4, 'on the stage'],
];
const BUS = 1.35;
// Practice course through the ruins. Each gate: building, point in its own frame, direction in that frame, half size of the frame.
const COURSE = [
  ['Ruined Town', 124, 1.9, 0, 'x', 1.7],
  ['Ruined Town', 74 + 5.4 * Math.sin(BUS), 1.8, 2.5 + 5.4 * Math.cos(BUS), BUS, 1.45],
  ['Shops', 2.37, 1.45, 5.55, 'z', 1.35],
  ['Shops', 2.37, 1.4, -5.55, 'z', 1.3],
  ['Hospital', 5, 8.1, 7.05, 'z', 1.6],
  ['Hospital', 22.05, 7.9, 0, 'x', 1.15],
  ['Theater', -16.05, 2.12, -5.2, 'x', 1.3],
  ['Theater', 0, 1.75, 9.55, 'z', 1.8],
  ['Block 1', 17.4, 1.5, 6.55, 'z', 1.7],
  ['Block 1', 17.4, 1.5, -6.55, 'z', 1.7],
  ['Block 3', -1.72, 4.5, -6.55, 'z', 1.7],
  ['Block 3', -1.72, 4.5, 6.55, 'z', 1.7],
];
// The gates are built by gaps.js the first time somebody flies there. Here is what the building decides. back: the way through is
// against the direction above. near: metres to the side of the wall that he comes from. w, t, up: the opening, where it is not a square.
// side: no room over the beam, so the number hangs beside the post.
const GATE = {
  4: { near: 0.62, w: 1.4, t: 2.28, up: -0.24 },
  6: { back: 1, near: 0.55, w: 1.56, t: 1.78 },
  7: { back: 1, w: 1.98, t: 2.32 },
  8: { back: 1, near: 0.55 },
  10: { near: 0.55, t: 3.05, up: -0.2, side: -1 },
  11: { back: 1 },
  12: { back: 1, near: 0.55, t: 2.95, up: -0.2, side: -1 },
};
function course(W) {
  W.ruinCourse = COURSE.map(([n, x, y, z, d, h], i) => {
    const b = W.ruins[n],
      p = b.w(x, y, z),
      a = b.yaw + (d === 'z' ? 0 : d === 'x' ? Math.PI / 2 : d),
      o = { near: 0, w: 2 * h, t: 2 * h, up: 0, ...GATE[i + 1] },
      yaw = o.back ? a + Math.PI : a, // the heading he flies through with
      nx = Math.sin(yaw),
      nz = Math.cos(yaw);
    return { x: p[0] + nx * o.near, y: p[1] + o.up, z: p[2] + nz * o.near, yaw, nx, nz, w: o.w, h: o.t, side: o.side };
  });
  W.ruinGates = new T.Group();
  W.ruinGates.visible = false;
  W.scene.add(W.ruinGates);
}
// for the houses that are built for one mission (story/block9house.js)
export { Bld, K as PAT };
