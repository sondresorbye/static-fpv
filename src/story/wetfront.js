// The Front Line in the rain, as in the opening film: churned mud with shell holes full of water, a cold light under the cloud behind them,
// flares that lie as a silver road on the wet ground, mist, searchlights, smoke, tanks that burn and the fire in the pools beside them.
//   new WetFront(S)          in build(), after the sky has been started. The ground, the trees and the spray are WetDay's (wetday.js), told about
//                            another place. What hangs in the air is one mesh, `Air`, and what stands on the field one more
//   f.part(weather, o)       a part begins: the light of its sky. o.rain 0 to 1, o.war 0 to 1 how much goes on behind them
// Nothing here is felt by the drone except the wrecks and the trunks, and they stand where nobody runs, drives or has to fly.
// It has dice of its own, so that the mission throws the same ones as before.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, rng, Geo, sharedNoise } from '../util.js';
import { geom, forming, TYPES } from '../units.js';
import { LIT } from '../soldier.js';
import { WetDay, readyWet } from './wetday.js';
import { RIM, DAZE } from '../armor.js';
import { rain, BOX } from './rain.js';
import { Way, COVERS, HALF } from './dig.js';

const PLACE = [-300, 90, 600, 420], // x, z, width, depth of the churned ground
  CELL = 0.5,
  FIRES = 3; // that the wet ground knows about, the nearest ones
// where they drive, for the ruts. The same ways as in attack.js, and some from the days before
const WAYS = [[4, 9], [62, -9], [-46, 9], [-12, -9], [84, 9]]
  .map(([x, o]) => [[x, 100], [x, 156], [x + o, 226], [x - 6, 300], [x * 0.8 + 11, 366], [x * 0.8 + 6, 412]])
  .concat([[[-150, 120], [-112, 190], [-88, 262], [-96, 330], [-84, 402]], [[150, 110], [128, 200], [134, 290], [118, 390]], [[-190, 380], [-120, 372], [-40, 384], [60, 372], [150, 384], [230, 360]]]);
// burnt out before tonight, well away from the farm, where the duel is flown: kind, x, z, heading, how much it still burns
const WRECKS = [['tank', -80, 250, 0.5, 1], ['ifv', 124, 316, -0.8, 0.8], ['tank', 132, 214, 2.5, 0], ['truck', -92, 206, 1.2, 0.7], ['ifv', 178, 330, 0.3, 0], ['tank', 34, 96, 0.2, 0.9], ['truck', -30, 104, -0.4, 0],
  // and in their own line, far off
  ['tank', -122, 52, 1.9, 1], ['ifv', -236, 18, 0.4, 1], ['tank', 88, 22, -0.7, 1], ['tank', 176, 66, 2.2, 1], ['ifv', 214, -34, 1.1, 1], ['tank', 306, 30, 0.1, 1]];
const FARLINE = 80; // z: the fires north of this are only seen, a flame in `Air`
const F = (v) => v.toFixed(1);

// ---- the ground ----
// One picture of the shell holes. rg: how the small ones lean (they are only drawn), b: how near the middle of a hole, for the water, a: burnt
function holes(W) {
  const g = digging(W);
  for (let s; ; ) if ((s = g.next()).done) return s.value;
}
// the same in small steps, for ready()
function* digging(W) {
  const w = PLACE[2] / CELL,
    h = PLACE[3] / CELL,
    D = new Uint8Array(w * h * 4),
    R = rng(1914);
  for (let i = 0; i < D.length; i += 4) D[i] = D[i + 1] = 128;
  const put = (x, z, r, real) => {
    const k = 1.7 * r,
      s = 9.7 * R();
    for (let j = Math.max(0, Math.floor((z - k - PLACE[1]) / CELL)); j <= Math.min(h - 1, (z + k - PLACE[1]) / CELL); j++)
      for (let i = Math.max(0, Math.floor((x - k - PLACE[0]) / CELL)); i <= Math.min(w - 1, (x + k - PLACE[0]) / CELL); i++) {
        const dx = PLACE[0] + (i + 0.5) * CELL - x,
          dz = PLACE[1] + (j + 0.5) * CELL - z,
          a = Math.atan2(dz, dx),
          l = Math.hypot(dx, dz) || 1e-3,
          d = (l / r) * (1 + 0.09 * Math.sin(a * 3 + s) + 0.06 * Math.sin(a * 7 + s * 3)),
          o = (j * w + i) * 4;
        if (d > 1.7) continue;
        if (!real) {
          const g = d < 1 ? 0.75 * d : -0.55 * (1 - (d - 1) / 0.7);
          D[o] = clamp(D[o] + (g * dx * 110) / l, 0, 255);
          D[o + 1] = clamp(D[o + 1] + (g * dz * 110) / l, 0, 255);
        }
        D[o + 2] = Math.max(D[o + 2], 255 * clamp(1 - d, 0, 1));
        D[o + 3] = Math.max(D[o + 3], 255 * clamp((1.6 - d) * 0.9, 0, 1));
      }
  };
  const dug = (x, z) => (W.feat.get(x, z) || []).some((f) => !f.r && Math.abs(((x - f.ax) * f.dz - (z - f.az) * f.dx) / Math.sqrt(f.l2)) < 5.5);
  let n = 0;
  for (const c of W.craters) {
    put(c.x, c.z, c.r, 1);
    if (++n % 10 === 0) yield;
  }
  for (let i = 0; i < 1300; i++) {
    if (i % 25 === 0) yield;
    const x = PLACE[0] + R() * PLACE[2],
      z = PLACE[1] + R() * PLACE[3],
      r = 0.9 + R() * R() * 4;
    if (!dug(x, z)) put(x, z, r);
  }
  const t = new T.DataTexture(D, w, h);
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
// the fires near the camera and the flare: where, how far it reaches, and its light. The ground asks for them, and so does the mist
const lamps = {
  uLp: { value: Array.from({ length: FIRES + 1 }, () => new T.Vector4()) },
  uLc: { value: Array.from({ length: FIRES + 1 }, () => new T.Vector3()) },
};
const GLSL = {
  head: `uniform sampler2D uCr; uniform vec4 uLp[${FIRES + 1}]; uniform vec3 uLc[${FIRES + 1}]; vec4 gCr=vec4(.5,.5,0.,0.);`,
  bald: true,
  // nothing grows here any more: mud, but for the road
  top: ` { vec2 cp=(P-vec2(${F(PLACE[0])},${F(PLACE[1])}))/vec2(${F(PLACE[2])},${F(PLACE[3])}); if(cp.x>0.&&cp.x<1.&&cp.y>0.&&cp.y<1.) gCr=texture2D(uCr,cp);
  float rx=P.x-(46.*sin(P.y*.0031)+14.*sin(P.y*.011+1.)), rd=1.-smoothstep(2.9,4.2,abs(rx)+(t2.b-.5)*1.6);
  // most of it is smooth and wet, trodden and driven flat, and the clods lie in patches
  float sm=smoothstep(.36,.6,t1.r*.55+t2.b*.45), k1=mix(cl,.35+.3*t2.b,.85*sm); vec3 M2=mix(vec3(.05,.041,.032),vec3(.2,.168,.132),smoothstep(.12,.95,k1*.72+t1.b*.34)); M2=mix(M2,vec3(.15,.135,.075)*(.5+.9*t3.g),.55*smoothstep(.62,.8,t1.g*.5+t0.b*.5)*smoothstep(.3,.6,t3.g)*(1.-gCr.a));
  // the walls of the trench keep their stones and clods
  float wall=1.-smoothstep(.78,.95,Ng.y); C=mix(mix(M2,C*.8,rd),C*1.9,wall); lush=0.; g=mix(mix(cl*1.05,k1*.4,sm),g,max(rd,wall)); C*=1.-.4*gCr.a*smoothstep(.2,.7,t2.r); }`,
  // a hole holds water from about half way up, and has a ragged edge
  // it has a soft edge, and between the holes there is less of it than in a field where nothing has been
  pool: ` { float steep=1.-smoothstep(.78,.95,Ng.y), w0=max(smoothstep(.5,.62,t1.b*.6+t0.r*.4),smoothstep(.6,.85,gt.a)*(1.-steep)), q1=gCr.b+(t2.b-.5)*.1+(t3.r-.5)*.03, w1=smoothstep(.36,.43,q1);
  float rim=smoothstep(.02,.2,gCr.a)*(1.-smoothstep(.2,.34,gCr.b));
  // no ragged splinters of water: it has the shape of the hollows. On the floor of the trench it stands nearly everywhere
  float hol=t2.b*.5+t1.b*.36+t0.b*.14, lvl=smoothstep(.95,.988,Ng.y), fl=smoothstep(.8,.96,gt.a)*lvl; /* water lies level */ gDamp=max(gDamp,.8*gPud); gPud=max(max(min(gPud*w0,smoothstep(.5,.56,hol)),w1),fl*smoothstep(.4,.47,hol));
  // where tracks have gone: two deep grooves with a ridge beside them, and water in the deepest
  if(abs(gRd)<4.9&&steep<.5){ float r0=gRd+(t1.b-.5)*.9; if(abs(r0)<4.5){ float w2=max(.03,fwidth(r0)), g1=abs(abs(r0)-1.2), g2=abs(abs(r0-2.1+(t0.r-.5)*3.)-1.2), gr=min(g1,g2), tr=1.-smoothstep(.2,.3+w2,gr), rg=smoothstep(.26,.36,gr)*(1.-smoothstep(.4,.62,gr)), k2=1.-smoothstep(60.,150.,vd);
   C*=1.-.5*tr*k2; C+=vec3(.03,.025,.019)*rg*k2; g+=(rg*.55-tr*.5)*k2; gDamp=max(gDamp,.95*tr); gPud=max(gPud*(1.-.8*rg*k2),lvl*tr*k2*smoothstep(.42,.52,hol)); } } g*=1.-w1; gDamp=max(gDamp*(1.-w1),.9*gCr.a*(1.-gPud))*(1.-steep*.7);
  C*=1.+.7*rim*(1.-steep); g*=mix(.62,1.6,steep); }`,
  // the walls of a trench are made of big pieces, and a low light would show every one of them
  normal: ' { vec3 up=viewMatrix[1].xyz; float st=1.-smoothstep(.6,.93,dot(normal,up)); normal=normalize(mix(normal,up*.8+normalize(vViewPosition)*.3,st*.8)); vec2 cs=(gCr.rg-.502)*(1.-gPud); normal=normalize(normal+(viewMatrix*vec4(-cs.x*2.6,0.,-cs.y*2.6,0.)).xyz); }\n',
  // fire and flares in the wet: a road of light towards each of them, long because the ground is not a mirror
  light: `
 if(gPud>.05||(gDamp>.05&&wd<95.)){ vec3 n5=normalize((vec4(normal,0.)*viewMatrix).xyz+vec3(0.,.9,0.)), r5=reflect(-V4,n5), r6=reflect(-V4,vec3(0.,1.,0.)); r5.y=abs(r5.y);
  for(int i=0;i<${FIRES + 1};i++){ vec3 lv=uLp[i].xyz-vW; float l2=dot(lv,lv), rg=uLp[i].w; if(rg<=0.||l2>rg*rg||(rg<20.&&vW.y>uLp[i].y-.7)) continue; lv*=inversesqrt(max(1e-4,l2)); float at=1.-l2/(rg*rg); at*=at*(1.-.6*smoothstep(60.,170.,wd));
   vec2 la=lv.xz/max(1e-3,length(lv.xz)), ra=r5.xz/max(1e-3,length(r5.xz)), rb=r6.xz/max(1e-3,length(r6.xz));
   float a1=max(0.,dot(la,ra)), a2=max(0.,dot(la,rb)), sh=0.; if(gDamp>.05&&a1>.8) sh=gDamp*.3*pow(a1,18.)*exp(-abs(r5.y-lv.y)*2.6);
   if(gPud>.05&&a2>.8){ float e6=exp(-abs(r6.y-lv.y)*2.4); sh+=gPud*e6*(.9*pow(a2,260.)+.1*pow(a2,24.)); } outgoingLight+=uLc[i]*at*sh; } }`,
};

// ---- what hangs in the air: one draw call ----
const MIST = 0,
  SMOKE = 1,
  BEAM = 2,
  TRACE = 3,
  FAR = 4,
  FLAME = 5, // a tank that burns in the far line
  DRIP = 6; // from the covers of the trench, in the part that is flown there
// columns of smoke, no two the same: x, z, width, height, how far it leans 0 to 9, how thick 0 to 0.99
const COLUMNS = [[-80, 250, 6, 80, 4, 0.99], [124, 316, 4, 46, 7, 0.75], [34, 96, 9, 100, 2, 0.95], [-190, 30, 17, 120, 6, 0.8], [260, -10, 26, 190, 3, 0.7], [-122, 52, 4, 38, 8, 0.85], [88, 22, 6, 130, 1, 0.6], [176, 66, 10, 58, 9, 0.95], [306, 30, 8, 85, 5, 0.8]];
class Air {
  constructor(S, few) {
    const R = rng(77),
      h = (x, z) => S.G.world.height(x, z),
      L = (this.L = []),
      put = (k, x, y, z, w, H, a) => L.push([x, y, z, k, w, H, R(), a]);
    for (let i = 0; i < (few ? 8 : 16); i++) {
      const x = -210 + R() * 420,
        z = 120 + R() * 285;
      put(MIST, x, h(x, z) - 0.6, z, 30 + R() * 26, 4.5 + R() * 4, 0.5 + 0.5 * R());
    }
for (const [x, z, w, H, l, k] of COLUMNS.slice(0, few ? 5 : 9)) put(SMOKE, x, h(x, z) + 1, z, w, H, l + k);
    for (const [t, x, z] of WRECKS) if (z < FARLINE) put(FLAME, x, h(x, z) + TYPES[t].size[1] * 0.6, z, 4, 6, 1);
    const way = new Way(S.G.world.ownLine);
    for (const c of COVERS)
      for (let i = 0, s = way.x(c); i < (few ? 8 : 26); i++) {
        const [x, z, a] = way.at(s + (R() * 2 - 1) * HALF),
          o = (R() - 0.5) * 2.6,
          y = S.G.world.base(x, z) + 0.24;
        put(DRIP, x + Math.cos(a) * o, y, z - Math.sin(a) * o, 0.006, y - h(x, z), 1);
      }
    for (const [x, z] of [[-150, 10], [70, -20], [230, 30]]) put(BEAM, x, h(x, z) + 3, z, 26, 330, 1);
    for (let i = 0; i < (few ? 8 : 20); i++) put(TRACE, -420 + R() * 840, 4 + R() * 14, -60 - R() * 160, 0.35, 16, 1);
    for (let i = 0; i < 3; i++) put(FAR, -330 + i * 300 + R() * 90, 74, -110 - R() * 80, 13, 13, 1);
    const g = (this.g = new T.InstancedBufferGeometry());
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new T.InstancedBufferAttribute(new Float32Array(L.length * 4), 4);
    this.b = new T.InstancedBufferAttribute(new Float32Array(L.length * 4), 4);
    g.setAttribute('p0', this.a);
    g.setAttribute('p1', this.b);
    g.instanceCount = L.length;
    this.u = { t: { value: 0 }, N: { value: sharedNoise() }, fogC: { value: new T.Color() }, D: { value: 0 }, war: { value: 1 }, drip: { value: 0 }, mist: { value: 1 }, wind: { value: 0.3 }, ...lamps };
    const m = (this.m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        uniforms: this.u,
        // p0: where, and what it is. p1: width, height, a number of its own, how much
        vertexShader: `attribute vec4 p0,p1; uniform float t,war,wind,drip; varying vec2 q; varying vec4 v; varying vec3 w; varying float d,sd;
void main(){ q=position.xy; float k=p0.w; sd=p1.z; vec3 o=p0.xyz, e=o-cameraPosition; vec3 r=normalize(vec3(-e.z,0.,e.x)+1e-4); w=o; v=vec4(k,p1.w,0.,p1.y/p1.x);
 if(k<.5){ o.x+=mod(t*wind*(.6+.8*sd)+sd*60.,60.)-30.; v.z=smoothstep(0.,8.,30.-abs(o.x-p0.x)); w=o+r*q.x*p1.x+vec3(0.,q.y*p1.y,0.); }
 else if(k<1.5) { float ln=floor(p1.w)*.11; v.y=fract(p1.w); float l=pow(max(0.,q.y),1.35+1.3*sd)*(.08+ln); w=o+r*q.x*p1.x*(.45+(.8+1.6*fract(sd*7.))*q.y)+vec3(l*p1.y,q.y*p1.y,l*p1.y*.35); }
 else if(k<2.5){ v.z=war; float a=.42*sin(t*.09+sd*6.3)+.1*sin(t*.23+sd*17.), b=.3+.13*sin(t*.071+sd*11.); vec3 n=normalize(vec3(sin(a),b,cos(a))); vec3 s=normalize(cross(n,e)+1e-4); w=o+n*q.y*p1.y+s*q.x*p1.x*(.03+q.y); }
 else if(k<3.5){ float T=t*.21+sd*31., f=fract(T), c=floor(T); f=(f-.2)*5.; float a=fract(sin(c*12.9+sd*78.2)*4375.5); vec3 n=normalize(vec3(a-.5,.09+.3*fract(a*7.3),.55*fract(a*3.1)-.1)); w=o+n*f*330.; v.z=step(0.,f)*step(f,1.)*smoothstep(0.,.1,f)*(1.-smoothstep(.6,1.,f))*war; vec3 s=normalize(cross(n,w-cameraPosition)); w+=n*(q.y-.5)*p1.y+s*q.x*max(p1.x,length(w-cameraPosition)*.0011); }
 else if(k>5.5){ float f=fract(t*(.5+.5*sd)+sd*37.), T=f*1.4, yy=4.9*T*T; v.z=drip*step(yy,p1.y); w=o-vec3(0.,yy+q.y*(.03+T*.16),0.)+r*q.x*max(p1.x,distance(o,cameraPosition)*.0009); }
 else if(k>4.5) w=o+r*q.x*p1.x+vec3(0.,(q.y*1.3-.3)*p1.y,0.);
 else { float T=t/38.+sd, f=fract(T); w=vec3(o.x+f*20.,o.y-f*46.,o.z); v.z=smoothstep(0.,.05,f)*(1.-smoothstep(.82,1.,f))*war; vec3 y=vec3(0.,1.,0.); w+=(r*q.x+y*(q.y*2.-1.))*p1.x; }
 d=distance(w,cameraPosition); gl_Position=v.z<=0.&&k>1.5&&k!=5.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.); }`,
        fragmentShader: `uniform sampler2D N; uniform vec3 fogC; uniform float t,D,mist; uniform vec4 uLp[${FIRES + 1}]; uniform vec3 uLc[${FIRES + 1}]; varying vec2 q; varying vec4 v; varying vec3 w; varying float d,sd;
void main(){ float k=v.x, ed=max(0.,1.-q.x*q.x), a=0.; vec3 c=vec3(0.); float fg=exp(-D*d);
 if(k<.5){ vec2 u=vec2(q.x*v.w*0.+w.x*.011+w.z*.011+sd*7.,w.y*.05); float n=texture2D(N,u+vec2(t*.004,t*.003)).r*.6+texture2D(N,u*vec2(2.7,1.9)-vec2(t*.006,0.)).r*.4;
  a=ed*ed*smoothstep(0.,.3,q.y)*(1.-smoothstep(.25,1.,q.y))*smoothstep(.32,.7,n)*v.y*v.z*mist*smoothstep(16.,60.,d)*.62; c=fogC*1.35;
  for(int i=0;i<${FIRES + 1};i++) if(uLp[i].w>0.){ float l=distance(uLp[i].xyz,w), s=max(0.,1.-l/(uLp[i].w*.9)); c+=uLc[i]*s*s*.045; } }
 else if(k<1.5){ float y2=q.y*(1.+1.2*(1.-q.y)), s1=texture2D(N,vec2(sd*5.,y2*.55-t*.006)).r-.5, s2=texture2D(N,vec2(sd*3.+.3,y2*1.7-t*.013)).r-.5; float x=q.x*1.45+s1*1.5*smoothstep(0.,.3,q.y)+s2*.7*smoothstep(0.,.12,q.y);
  vec2 u=vec2(x*.16*(.5+q.y)+sd*3.,y2*.8-t*.011); float n=texture2D(N,u).r*.5+texture2D(N,u*2.3+vec2(0.,-t*.009)).r*.32+texture2D(N,u*5.1).g*.18; float e2=max(0.,1.-x*x);
  a=smoothstep(.42,.62,n+e2*.42-.2-.16*q.y)*smoothstep(0.,.35,e2)*smoothstep(0.,.2,ed)*(1.-smoothstep(.35,1.,q.y))*smoothstep(0.,.03,q.y)*.92*v.y*smoothstep(8.,30.,d); c=mix(vec3(.007,.007,.008),fogC*.62,smoothstep(.0,.8,q.y)*.75+.25*(n-.4)); c+=vec3(.55,.17,.035)*exp(-q.y*62.)*n; c=mix(fogC,c,mix(fg,1.,.35)); a*=mix(1.,fg,.35); }
 else if(k<2.5){ float n=texture2D(N,vec2(q.x*.1+sd,q.y*1.4-t*.01)).r; c=vec3(.62,.72,.86)*pow(ed,3.)*(1.-smoothstep(.0,1.,q.y))*(.35+.9*n)*smoothstep(0.,.02,q.y)*.1/(.35+q.y*2.); c+=vec3(.9,1.,1.1)*exp(-q.y*150.)*ed*.8; c*=smoothstep(20.,120.,d)*v.z; }
 else if(k<3.5) c=vec3(4.6,2.1,.75)*ed*max(0.,1.-abs(q.y*2.-1.))*v.z*.8;
 else if(k>5.5) c=vec3(.5,.42,.32)*ed*(1.-abs(q.y*2.-1.))*.7*(1.-smoothstep(9.,22.,d));
 else if(k>4.5){ float n=texture2D(N,vec2(q.x*.13+sd*7.,q.y*.32-t*.23)).r*.6+texture2D(N,vec2(q.x*.3+sd*3.,q.y*.7-t*.41)).g*.4, y=q.y*1.3-.3, e2=max(0.,1.-abs(q.x)*2.4), fl=smoothstep(.35,.75,e2*(1.15-y)+(n-.5)*1.1)*smoothstep(-.02,.06,y); c=vec3(5.,1.75,.34)*fl*(.5+n)+vec3(.5,.17,.04)*pow(max(0.,1.-length(vec2(q.x,(y-.2)*1.3))),2.)*(.7+.6*n); c*=mix(1.,fg,.55); }
 else { float r=length(vec2(q.x,q.y*2.-1.)); float s=max(0.,1.-r); c=vec3(.86,.94,1.)*(s*s*s*.2+(1.-smoothstep(.02,.055,r))*4.)*v.z; }
 if(a<.003&&dot(c,c)<1e-6) discard; gl_FragColor=vec4(k<1.5?c*a:c,a); }`,
      }),
    ));
    m.frustumCulled = false;
    m.renderOrder = 4;
    this.at = new T.Vector3(1e9, 0, 0);
    S.stage.g.add(m);
    this.sort(S.G.cam.position);
  }
  // the far ones first. Only when the camera has come some way
  sort(c) {
    if (this.at.distanceToSquared(c) < 200) return;
    this.at.copy(c);
    const far = (p) => (p[3] > SMOKE ? 1e9 : (p[0] - c.x) ** 2 + (p[2] - c.z) ** 2);
    this.L.sort((p, q) => far(q) - far(p));
    this.L.forEach((p, i) => (this.a.array.set(p.slice(0, 4), i * 4), this.b.array.set(p.slice(4), i * 4)));
    this.a.needsUpdate = this.b.needsUpdate = true;
  }
}

// ---- what stands on the field ----
// what has burnt out, all of it one shape. It is always the same, so it is made once, and in the menu if there is time
let burnt = null;
function wrecks(W) {
  for (const _ of wrecking(W));
  return burnt;
}
function* wrecking(W) {
  if (burnt) return;
  const all = [],
    M = new T.Matrix4(),
    Q = new T.Quaternion(),
    n = new T.Vector3();
  for (const [t, x, z, yaw, fire] of WRECKS) {
    yield* forming(t);
    const s = geom(t)[fire > 0.75 && z > 200 ? 'near' : 'far'], // those he comes close to, and the rest in the simple shape
      d = TYPES[t],
      y = W.height(x, z);
    W.slope(x, z, n);
    Q.setFromUnitVectors(new T.Vector3(0, 1, 0), n).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw));
    for (const [q, dy, a] of [[s.h, 0, 0], [s.t, d.ty, 0.7]]) {
      if (!q) continue;
      const o = new T.BufferGeometry(),
        ix = q.index,
        w = q.attributes.aW,
        // the simple shape has the turret in it once more, marked, for the shader of the vehicles
        L = Array.from({ length: ix ? ix.count : q.attributes.position.count }, (_, i) => (ix ? ix.getX(i) : i)).filter((i) => !w || w.getW(i) < 5.5),
        N = L.length;
      // the vehicles are packed small. Here they are plain numbers, as everything else on the field
      for (const k of ['position', 'normal']) {
        const f = q.attributes[k],
          v = new Float32Array(N * 3);
        for (let i = 0; i < N; i++) {
          const j = L[i];
          v[i * 3] = f.getX(j);
          v[i * 3 + 1] = f.getY(j);
          v[i * 3 + 2] = f.getZ(j);
        }
        o.setAttribute(k, new T.BufferAttribute(v, 3));
      }
      // burnt: black over the openings, rust and ash
      const C = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const k = 0.5 + 0.5 * Math.abs(Math.sin((i / 3) | 0) * 7.7 % 1);
        C.set([0.055 * k, 0.04 * k, 0.031 * k], i * 3);
      }
      o.setAttribute('color', new T.BufferAttribute(C, 3));
      M.makeRotationY(a).setPosition(0, dy, a ? d.tz || 0 : 0);
      o.applyMatrix4(M);
      M.compose(new T.Vector3(x, y - 0.12, z), Q, new T.Vector3(1, 1, 1));
      o.applyMatrix4(M);
      all.push(o);
      yield;
    }
  }
  burnt ||= mergeGeometries(all);
  all.forEach((o) => o.dispose());
}
// trunks without a crown, and what burnt out before tonight. All of it in one mesh, and all of it is something to hit
function relics(S) {
  const W = S.G.world,
    st = S.stage,
    R = rng(1917),
    g = new Geo(),
    at = []; // [x, z, half width, half length, heading], for test/frontroom.mjs
  const free = (x, z, r) => {
    const l = W.solids.get(x, z) || [];
    return !l.some((c) => Math.abs(x - c.x) < c.hx + c.hz + r && Math.abs(z - c.z) < c.hx + c.hz + r) && !(W.trunks.get(x, z) || []).some((c) => Math.hypot(c.x - x, c.z - z) < 3) && !(W.feat.get(x, z) || []).some((f) => !f.r);
  };
  const quiet = (x, z) => (x > -68 && x < 106 && z > 196 && z < 520) || Math.hypot(x + 150, z - 335) < 108 || (x > -40 && x < 75 && z > 420) || WAYS.some((w) => w.some((a, i) => i && near(x, z, w[i - 1], a) < 5));
  for (let i = 0, n = 0; i < 400 && n < 46; i++) {
    const x = -230 + R() * 470,
      z = 95 + R() * 330;
    if (quiet(x, z) || !free(x, z, 2) || WRECKS.some((w) => Math.hypot(w[1] - x, w[2] - z) < 9)) continue;
    n++;
    const y = W.height(x, z) - 0.3,
      H = 2.6 + R() * R() * 7,
      r = 0.16 + R() * 0.13,
      lx = (R() - 0.5) * 0.16,
      lz = (R() - 0.5) * 0.16,
      col = ['#2c2722', '#352e27', '#25211e'][n % 3];
    g.at(x, y, z, R() * 6, lz, lx);
    g.cyl(0, H * 0.3, 0, r * 1.25, H * 0.6, col, 7, 'y', r * 0.95).cyl(0, H * 0.78, 0, r * 0.95, H * 0.36, col, 7, 'y', r * 0.62);
    // where it broke: splinters, one of them long
    for (let k = 0; k < 4; k++) g.box(Math.cos(k * 1.9) * r * 0.45, H * 0.96 + 0.25 + (k ? 0.12 * k : 0.55), Math.sin(k * 1.9) * r * 0.45, r * 0.42, k ? 0.5 + 0.2 * k : 1.3, r * 0.34, k % 2 ? '#5a4a38' : col, 0.2, 0.2);
    if (R() < 0.6) g.box(r * 2.2, H * (0.5 + 0.3 * R()), 0, r * 4.4, r * 0.5, r * 0.5, col, 1, 1);
    st.solid(x, y, z, r * 2.2, H, r * 2.2);
    at.push([x, z, r * 1.3, r * 1.3, 0]);
  }
  g.at(0, 0, 0);
  const t = g.build();
  st.mesh(mergeGeometries([t, wrecks(W)]));
  t.dispose();
  for (const [t, x, z, yaw, fire] of WRECKS) {
    const d = TYPES[t],
      y = W.height(x, z);
    at.push([x, z, d.size[0] / 2, d.size[2] / 2, yaw]);
    st.solid(x, y - 0.3, z, d.size[0], d.size[1] + 0.2, d.size[2], yaw);
    if (fire && z > FARLINE) st.burn(x, z, fire, y + d.size[1] * 0.75, 1e9, 6);
  }
  return at;
}
const near = (x, z, a, b) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};

// Planks on the floor of our trench, wet, in pieces that have sunk a little. Not in the yard at its eastern end, others have their things there
function boards(S) {
  const W = S.G.world,
    way = new Way(W.ownLine),
    R = rng(1916),
    g = new Geo(),
    end = way.x(11);
  for (let s = 6; s < end; s += 2.5 + (R() < 0.25 ? 1.6 : 0)) {
    const o = (R() - 0.5) * 0.3,
      t = (R() - 0.5) * 0.08;
    for (let k = 0; k < 13; k++) {
      if (R() < 0.06) continue; // one is gone
      const [x, z, a] = way.at(s + k * 0.18),
        c = ['#8d7c63', '#a08c70', '#7b6d5a', '#ab987a'][(R() * 4) | 0];
      g.at(x + Math.cos(a) * o, W.height(x, z), z - Math.sin(a) * o, a + t + (R() - 0.5) * 0.05).box(0, 0.004, 0, 0.92, 0.036, 0.13, c, 0.96, 1);
    }
  }
  g.at(0, 0, 0);
  S.stage.mesh(g, null, { mat: (wood ||= new T.MeshPhongMaterial({ vertexColors: true, specular: 0xb9bec8, shininess: 26 })), shadow: false });
}
let wood = null;

let crater = null,
  put = null;
const place = (W, w) => ((put ||= { key: '-front', box: [-320, 60, 640, 460], glow: [0.06, 0.07, 0.085], far: [0.2, 0.21, 0.24], tone: [0.3, 0.3, 0.3, 0.8], pale: 7.5, steel: 0.3, lit: [7.5, 0.4], water: 0.6, paths: WAYS, glsl: W.q?.msaa === 0 ? { ...GLSL, light: GLSL.light.replace(`i<${FIRES + 1}`, 'i<2') } : GLSL, u: { uCr: { value: null }, ...lamps } }), { ...put, w });
// While he is still in the menu, a few milliseconds for each picture: true when it is all there. Whatever a mission has made meanwhile is kept
const BITE = 6;
let job = null, // what is half done, and the mission that was flown last when it was begun: after another one it begins again
  since = null,
  all = false;
function* making(G) {
  const W = G.world;
  if (!crater) {
    const t = yield* digging(W);
    crater ||= t;
  }
  yield* wrecking(W);
  place(W).u.uCr.value = crater;
  yield* readyWet(G, put);
}
export function ready(G) {
  const W = G.world;
  if (!W.terrainGroup || !W.veg.farMesh) return true;
  if (!W.veg.bared) return void W.veg.prep(G.r);
  if (all) return true;
  if (!job || since !== G.m) (job = making(G)), (since = G.m);
  const t = performance.now();
  // 'next': enough for this picture
  for (let s; performance.now() - t < BITE; ) if ((s = job.next()).done) return (job = null), (all = true);
  else if (s.value) return;
}
export class WetFront {
  constructor(S, w) {
    const G = S.G,
      W = G.world;
    this.S = S;
    job = null;
    this.o = place(W, w);
    this.relics = relics(S);
    if (!W.terrainGroup || !G.r) return; // nothing is drawn (the tests in Node)
    crater ||= holes(W);
    this.o.u.uCr.value = crater;
    this.few = W.q?.msaa === 0; // the lowest quality: less of everything, and in the wet ground only the flare and the nearest fire
    this.day = new WetDay(S, [], this.o);
    const v = W.veg,
      mute = v.mute;
    v.mute = 1; // no grass, no weeds, no crops: nothing has grown here for weeks
    boards(S);
    this.air = new Air(S, this.few);
    [this.fall, this.r] = rain(S, this.few ? 500 : 1300);
    this.wet = 0;
    const L = G.fx.lights;
    for (const l of L) l.idle = (q) => this.glow(q);
    S.stage.undo.push(() => {
      v.mute = mute;
      for (const l of L) (l.idle = null), (l.intensity = 0);
      for (const p of lamps.uLp.value) p.w = 0;
      G.post.u.rain.value.z = 0;
      RIM.value.set(0, 0, 0);
      DAZE.value = 0;
    });
    S.stage.moves.push((dt) => (this.update(dt), false));
  }
  part(w, o = {}) {
    if (!this.day) return;
    this.day.light({ w, glow: o.glow || this.o.glow });
    LIT.value.set(...(o.lit || this.o.lit)); // put back by WetDay
    this.rain = o.rain ?? 1;
    this.air.u.war.value = o.war ?? 1;
    this.air.u.mist.value = o.mist ?? 1;
  }
  // the light of the nearest fire on all that is near it, while nothing goes off
  glow(l) {
    const p = lamps.uLp.value[1],
      c = lamps.uLc.value[1];
    if (!p.w || p.w < 20 || l !== this.S.G.fx.lights[0]) return; // under 20: a lamp in the trench, dig.js has those
    l.position.set(p.x, p.y + 1, p.z);
    l.color.setRGB(1, 0.42, 0.13);
    l.intensity = 34 * c.x;
    l.distance = 45;
    l.decay = 1.5;
  }
  update(dt) {
    const S = this.S,
      G = S.G,
      W = G.world,
      c = G.cam.position,
      t = G.t,
      a = this.air.u;
    a.t.value = t;
    a.fogC.value.copy(W.scene.fog.color);
    a.D.value = W.scene.fog.density;
    a.wind.value = 0.4 + 0.3 * Math.hypot(W.wind[0], W.wind[2]);
    this.air.sort(c);
    // the flare first, then the nearest fires
    const P = lamps.uLp.value,
      C = lamps.uLc.value;
    let f = null;
    for (const q of S.sky.flares) if (q.a > 0.01 && (!f || q.a > f.a)) f = q;
    P[0].w = f ? 330 : 0;
    const e = S.front.now === 'attack' ? 0.03 + 0.05 * (f ? f.a : 0) : 0.012; // a cold edge on their vehicles, more of it while a flare burns
    RIM.value.set(0.86 * e, 0.94 * e, 1.05 * e);
    DAZE.value = 1;
    if (f) P[0].set(f.x, f.y, f.z, 330), C[0].set(1.35 * f.a, 1.5 * f.a, 1.68 * f.a);
    const l = G.fx.fires.filter((q) => !q.far && !q.dead && (q.x - c.x) ** 2 + (q.z - c.z) ** 2 < 32400).sort((p, q) => (p.x - c.x) ** 2 + (p.z - c.z) ** 2 - (q.x - c.x) ** 2 - (q.z - c.z) ** 2);
    // in the trench it is the lamps under the covers
    const hung = S.beat.id === 'dig' && S.covers ? S.covers.flatMap((k) => k.lamp).map((p) => [p, (p[0] - c.x) ** 2 + (p[2] - c.z) ** 2]).filter((p) => p[1] < 900).sort((p, q) => p[1] - q[1]) : [];
    a.drip.value = S.beat.id === 'dig' ? 1 : 0;
    for (let i = 0; i < FIRES; i++) {
      if (hung[i]) {
        const [x, y, z] = hung[i][0],
          k = 0.85 + 0.15 * Math.sin(S.t * 9 + x);
        P[i + 1].set(x, y, z, 17);
        C[i + 1].set(2.6 * k, 1.35 * k, 0.45 * k);
        continue;
      }
      const q = l[i - hung.length],
        k = q ? clamp(q.s, 0.4, 1.4) * (0.86 + 0.09 * Math.sin(t * 7.3 + q.x) + 0.05 * Math.sin(t * 17.1 + q.z)) : 0;
      P[i + 1].set(q ? q.x : 0, q ? q.y + 1.2 : 0, q ? q.z : 0, q ? 55 : 0);
      C[i + 1].set(1.7 * k, 0.62 * k, 0.16 * k);
    }
    // rain
    const u = this.r,
      q = G.q,
      fly = !q.dead && !G.obsOn && !S.view && !S.film;
    this.wet += (this.rain - this.wet) * Math.min(1, dt * 0.35);
    u.v.value.set(W.wind[0] * 0.9, -9.5, W.wind[2] * 0.9);
    u.p.value.addScaledVector(u.v.value, dt);
    for (const [k, i] of [['x', 0], ['y', 1], ['z', 2]]) u.p.value[k] %= BOX[i] * 64;
    u.c.value.copy(c);
    u.e.value.set(...(fly ? q.v : [0, 0, 0]));
    u.k.value = this.wet;
    const n = W.scene.fog.color,
      b = 1.6 + (f ? 1.6 * f.a : 0);
    u.l.value.setRGB(n.r * b + 0.03, n.g * b + 0.034, n.b * b + 0.04);
    this.fall.visible = this.wet > 0.03;
    const s = G.post.u.rain.value;
    s.z += ((fly ? this.wet : 0) - s.z) * Math.min(1, dt * 0.8);
  }
}
