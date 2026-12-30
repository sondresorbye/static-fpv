// Last Light after the rain: low sun under heavy cloud, wet earth with ruts and puddles, bare trees that disappear in the haze.
//   new WetDay(S, path, o)   in build(), after the sky has been started. It gives the ground and the trees materials of their own and
//                            puts the old ones back when the mission is over, so no other mission is changed by it or pays for it.
//                            o: another place in another light, see LAND. The Front Line is one (story/wetfront.js)
// Nothing here is felt by the drone, and nothing asks the dice of the mission: how it is flown is the same as in dry weather.
import * as T from 'three';
import { clamp } from '../util.js';
import { SKY_LOW, clouds } from '../look.js';
import { sharedNoise } from '../util.js';
import { MUD, PALE, SOAK } from '../armor.js';
import { LIT } from '../soldier.js';
// the light. WEATHER is what the sky is painted from, LIGHT what sky.js moves
export const WEATHER = { top: [0.07, 0.076, 0.086], hor: [0.15, 0.154, 0.163], air: [0.165, 0.17, 0.18], sun: [1, 0.6, 0.33], sky: [0.78, 0.89, 1], i: 2.7, h: 0.72, fog: 0.0019, cov: 1, cum: 0, wisp: 0, slit: 1, cl: [0.12, 0.3], az: 3.72, el: 0.115, wind: 2.2, turb: 0.2, exp: 1, sat: 0.86 },
  LIGHT = { sun: WEATHER.sun, i: WEATHER.i, sky: WEATHER.sky, h: WEATHER.h, fog: WEATHER.air, d: WEATHER.fog, mist: 0, exp: WEATHER.exp, murk: 1e9 };
const HAZE = 0.0056, // the ground and the trees are taken by the haze sooner than those who drive on it, from
  FROM = 85; // metres and out
// a picture of how far it is to the track, so that the shader can draw ruts along it
const CELL = 1.25,
  REACH = 9;
// Last Light. box: x, z, width, depth of the picture of the track. glow: the haze towards the light, over the colour it has elsewhere
const LAND = { key: '', w: WEATHER, box: [-900, 960, 1280, 200], glow: [0.2, 0.105, 0.045], far: [0.42, 0.4, 0.44], tone: [0.44, 0.4, 0.36, 0.62], pale: 6, lit: [4, 0.3], bed: 1 };
// paths: one or several ways that are driven, each a row of [x, z]
function ruts(paths, BOX) {
  const w = BOX[2] / CELL,
    h = BOX[3] / CELL,
    a = new Float32Array(w * h).fill(REACH);
  for (const path of paths) for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1],
      [bx, bz] = path[i],
      dx = bx - ax,
      dz = bz - az,
      l2 = dx * dx + dz * dz || 1,
      r = REACH / CELL + 1,
      col = (v) => (v - BOX[0]) / CELL,
      row = (v) => (v - BOX[1]) / CELL;
    for (let y = Math.max(0, Math.floor(row(Math.min(az, bz)) - r)); y <= Math.min(h - 1, row(Math.max(az, bz)) + r); y++)
      for (let x = Math.max(0, Math.floor(col(Math.min(ax, bx)) - r)); x <= Math.min(w - 1, col(Math.max(ax, bx)) + r); x++) {
        const px = BOX[0] + (x + 0.5) * CELL - ax,
          pz = BOX[1] + (y + 0.5) * CELL - az,
          t = clamp((px * dx + pz * dz) / l2, 0, 1),
          d = Math.hypot(px - dx * t, pz - dz * t),
          o = y * w + x;
        if (d < Math.abs(a[o])) a[o] = px * dz - pz * dx < 0 ? -d : d;
      }
  }
  const t = new T.DataTexture(Uint16Array.from(a, T.DataUtils.toHalfFloat), w, h, T.RedFormat, T.HalfFloatType);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const LOW = SKY_LOW.toFixed(3),
  f = (v) => v.toFixed(1);
const SKY = `uniform sampler2D uSky; uniform vec3 uSunC,uHz;
vec3 skyAt(vec3 d){ float el=asin(clamp(d.y,-1.,1.)); return texture2D(uSky,vec2(atan(d.z,d.x)/6.28319,sqrt(clamp((el-(${LOW}))/(1.5708-(${LOW})),0.,1.)))).rgb; }
`;
// haze with a colour of its own: warm towards the gap in the cloud, cold away from it
const fog = (at) => `{ float fd=vFogDepth, ff=1.-exp(-fogDensity*fd-${HAZE}*max(0.,fd-${f(FROM)})); vec3 fv=${at}; float fs=max(0.,dot(fv,uFs)); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor+uFg*fs*fs*fs*fs,ff); }`;
const hazy = (u) => (s) => {
  Object.assign(s.uniforms, { uFs: u.uFs, uFg: u.uFg });
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uFs,uFg;').replace('#include <fog_fragment>', fog('normalize((vec4(-vViewPosition,0.)*viewMatrix).xyz)'));
};
// plain: for the lowest quality, the water without waves and without the far bank in it
// more: shader code of one place. head: names, top: before the water is found, pool: after it, light: when the light is added up
// bald: a place where nothing grows, only churned earth. All that look.js works out about plants, rows and open soil is taken out, not skipped:
// an `if` in the shader saved next to nothing, this a tenth of the picture seen from above
const bald = (s) => {
  const f = s.fragmentShader,
    a = f.indexOf(' // plants: density, hue'),
    b = f.indexOf(' // churned earth around'),
    c = f.indexOf(' // main road, worked out'),
    earth = f.slice(b, c),
    k = earth.indexOf(' vec3 M=mix(');
  if (a < 0 || b < a || c < b || k < 0) throw Error('wetday.js: the ground in look.js has changed');
  s.fragmentShader = f.slice(0, a) + ' float lf=mix(t2.g,t3.g,.55*fine+.2), cl=mix(t2.r,t3.r,.35+.4*fine), mm=1.;' + earth.slice(k) + f.slice(c);
};
const soaked = (u, plain, BOX, more = {}) => (s) => {
  Object.assign(s.uniforms, u);
  if (more.bald) bald(s);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform sampler2D uTk; uniform float uWt; uniform vec3 uFs,uFg; float gPud=0.,gDamp=0.,gRd=99.; ${SKY}${more.head || ''}`)
    .replace(
      ' gH=g; vec2 sd=',
      `${more.top || ''} { float even=smoothstep(.955,.992,Ng.y), l1=dot(C,vec3(.3,.6,.1)); C=mix(vec3(l1)*vec3(1.06,1.,.93),C,.36);
  float open1=1.-smoothstep(.25,.75,lush), near=1.-smoothstep(70.,190.,vd); C*=mix(.5,.33,open1);
  // the ruts of those who have driven here before: two wheels, and some have gone a little to the side
  vec2 tk=(P-vec2(${f(BOX[0])},${f(BOX[1])}))/vec2(${f(BOX[2])},${f(BOX[3])}); float rd=99.; if(tk.x>0.&&tk.x<1.&&tk.y>0.&&tk.y<1.) rd=texture2D(uTk,tk).r; gRd=rd;
  float rut=0.,lip=0.,bed=0.; if(abs(rd)<8.){ float wo=(t1.b-.5)*1.1+(t2.b-.5)*.25, a1=abs(abs(rd+wo)-.82), a2=abs(abs(rd-1.7+wo*1.8)-.8), w1=max(.2,fwidth(rd)*.8);
  rut=max(1.-smoothstep(w1*.7,w1*1.7,a1),.75*(1.-smoothstep(w1*.7,w1*1.7,a2)))*min(1.,.3/w1); lip=(1.-smoothstep(.0,.28,abs(a1-.42)))*(1.-rut)*near; bed=1.-smoothstep(2.6,4.6,abs(rd)+(t2.r-.5)*2.);
  C=mix(C,vec3(.034,.027,.02)*(.55+.9*cl),bed*.8); g=mix(g,cl*1.1,bed); C*=1.-.45*rut; C+=vec3(.022,.018,.013)*lip*cl; g+=lip*.5-rut*.6; lush*=1.-bed; }
  // water stands where it is low and level
  float low1=t1.b*.5+t0.b*.24+t2.b*.26+(.5-t2.r)*.22+(.5-t3.r)*.07*near+mud*.05;
  gPud=max(smoothstep(.665,.705,low1),rut*smoothstep(.4,.52,t1.r*.35+t2.b*.45+t0.b*.25))*even*(1.-smoothstep(.35,.8,lush)*.85);
  // close to the drone: water in every hollow between the clods
  float cl2=1.-smoothstep(14.,60.,vd); gPud=max(gPud,cl2*open1*even*.9*smoothstep(.535,.575,t2.b*.5+t1.b*.2+t0.b*.12+(.5-t3.r)*.3+.09));
  g*=mix(1.,.42,open1); gDamp=(.35+.3*cl2+.65*smoothstep(.5,.66,low1))*open1*(1.-gPud); C*=1.-.35*smoothstep(.56,.66,low1); g*=1.-gPud; }${more.pool || ''}
 gH=g; vec2 sd=`,
    )
    .replace('#include <lights_fragment_begin>', `${more.normal || ''}normal=normalize(mix(normal,viewMatrix[1].xyz,gPud*.98));\n#include <lights_fragment_begin>`)
    .replace(
      '#include <opaque_fragment>',
      `vec3 V4=cameraPosition-vW; float wd=length(V4); V4/=wd;
 if(gPud>.03){
  vec2 rp=vec2(0.); if(wd<${plain ? 0 : 55}.) rp=(texture2D(uD,vW.xz*.31+uWt*vec2(.021,.013)).rb-texture2D(uD,vW.xz*.31-uWt*vec2(.017,.024)+.37).rb)*.05*exp(-wd*.05)*(1.-smoothstep(35.,55.,wd)); vec3 wn=normalize(vec3(rp.x,1.,rp.y));
  float nv=max(0.,dot(wn,V4)), fr=.075+.925*pow(max(0.,1.-nv),4.); vec3 rr=reflect(-V4,wn); rr.y=abs(rr.y);
  // trees and banks on the other side lie in it as well, as shapes
  vec3 re=skyAt(rr); if(rr.y<.16${plain ? '*0.' : ''}){ float ta=atan(rr.z,rr.x), tl=.045+.075*texture2D(uD,vec2(ta*.9,.31)).b+.03*texture2D(uD,vec2(ta*4.7,.77)).r; re=mix(mix(fogColor*.33,re,.12),re,smoothstep(tl-.012,tl+.012,rr.y)); }
  float rs=max(0.,dot(rr,uFs)); if(rs>.98) re+=uSunC*(pow(rs,900.)*2.5);
  outgoingLight=mix(outgoingLight,outgoingLight*.3+re*fr,gPud); }
 if(gDamp>.06&&wd<${plain ? 0 : 90}.){ gDamp*=1.-smoothstep(50.,90.,wd); vec3 no=normalize((vec4(normal,0.)*viewMatrix).xyz+vec3(0.,.8,0.)); float dn=1.-max(0.,dot(no,V4)); vec3 r2=reflect(-V4,normalize(no+vec3(0.,.35,0.))); outgoingLight+=gDamp*(uHz*pow(max(0.,dn),4.)*.32+uSunC*pow(max(0.,dot(r2,uFs)),26.)*.075); }${more.light || ''}
#include <opaque_fragment>`,
    )
    .replace('#include <fog_fragment>', fog('normalize(vW-cameraPosition)'));
};
// Wood and painted boxes that have been out in the rain: grain, screws, earth from boots, a film of water and drops that stand on it.
// What is brown is taken for bare wood, everything else for paint. The grain runs along x
function boards(u) {
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uN: { value: sharedNoise() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vLn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vL=position; vLn=normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vL,vLn; uniform sampler2D uN; uniform vec3 uFs; float gW=0.; vec2 gB=vec2(0.); float gBd=0.; ${SKY}
float h1(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.2)))*43758.5); }
// drops: xy which way the surface leans, z how much of one is here
vec3 drops(vec2 p,float s,float many){ p*=s; vec2 i=floor(p), f=fract(p)-.5; float r=h1(i), k=.16+.24*h1(i+7.); vec2 c=(vec2(h1(i+3.),h1(i+5.))-.5)*(1.-2.*k), d=(f-c)/k; float l=dot(d,d); return r<many&&l<1.?vec3(d,1.-l*l):vec3(0.); }`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 { vec3 an=abs(vLn); vec2 q=an.y>.6?vL.xz:an.z>an.x?vL.xy:vL.zy; float up=smoothstep(.6,.9,vLn.y), wood=smoothstep(1.12,1.36,diffuseColor.r/max(.001,diffuseColor.g)), id=floor((vL.z+3.)/.155);
  float px=length(fwidth(q)), fine=1.-smoothstep(.0015,.006,px);
  vec2 w=vec2(q.x*.7+id*.37,q.y*5.+.05*sin(q.x*5.+id)); float a=texture2D(uN,w*vec2(1.,1.6)).r, b=texture2D(uN,w*vec2(1.7,6.)+.3).g, c=texture2D(uN,q*1.3+id*.13).r, d=texture2D(uN,q*5.1).g;
  float gr=mix(a,b,.5), crack=(1.-smoothstep(.0,.09,abs(b-.5)))*smoothstep(.5,.62,a);
  vec3 k=diffuseColor.rgb, wd=vec3(dot(k,vec3(.4,.5,.1)))*mix(vec3(1.02,1.,.96),vec3(1.25,1.,.72),c)*(.5+.95*gr); wd*=1.-.6*crack*fine;
  vec3 pt=k*(.75+.5*c); float ch=smoothstep(.62,.68,c*.55+d*.45); pt=mix(pt,vec3(.1,.085,.065)*(.6+.8*b),ch*.8); k=mix(pt,wd,wood);
  // screws, two in each plank over each box
  if(up>.5&&wood>.5){ vec2 s=vec2(abs(abs(vL.x)-.55)-.09,abs(fract((vL.z+3.-.002)/.155)-.5)*.155-.045); float r=length(s); k=mix(k,vec3(.03,.026,.022),1.-smoothstep(.0065,.0085,r)); k=mix(k,vec3(.09,.08,.07),(1.-smoothstep(.004,.0055,r))*step(.0011,abs(s.x))); k*=1.-.35*(1.-smoothstep(.006,.03,r)); }
  // wet through, darker where it has run together, and earth in the corners
  float w1=texture2D(uN,vL.xz*.9+.21).r*.6+texture2D(uN,vL.xz*2.7).b*.4; gW=smoothstep(.47,.56,w1)*up; k*=mix(.62,.34,max(gW,.5*(1.-up)));
  float mud=smoothstep(.56,.66,texture2D(uN,q*2.1+.6).g*.6+d*.4)*.75; k=mix(k,vec3(.033,.026,.019)*(.6+.8*d),mud*(.35+.65*(1.-gW)));
  vec3 e=drops(vL.xz,62.,.5)*fine, e2=drops(vL.xz+.017,118.,.42)*fine; e=e.z>0.?e:e2; e*=up*(1.-gW); gB=e.xy; gBd=e.z; k*=1.-.35*smoothstep(0.,.3,e.z)*(1.-.5*smoothstep(.5,1.,e.z));
  diffuseColor.rgb=k; }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{ vec3 vv=normalize(vViewPosition), v4=normalize((vec4(vv,0.)*viewMatrix).xyz), n4=normalize((vec4(normal,0.)*viewMatrix).xyz);
  float r1=texture2D(uN,vL.xz*3.+.4).r-.5, r2=texture2D(uN,vL.zx*3.4).g-.5; vec3 nn=normalize(n4+vec3(gB.x,0.,gB.y)*.8+vec3(r1,0.,r2)*mix(.35,.05,gW)); vec3 r=reflect(-v4,nn); r.y=abs(r.y);
  float fr=.03+.97*pow(max(0.,1.-dot(nn,v4)),5.); outgoingLight+=(skyAt(r)*fr*.8+uSunC*pow(max(0.,dot(r,uFs)),160.)*.9)*max(max(gW,.22*step(.6,vLn.y)),gBd); }
#include <opaque_fragment>`,
      );
    clouds(s);
  };
  m.userData.cl = 1;
  m.customProgramCacheKey = () => 'wetboards';
  return m;
}
// Water and mud off the wheels. Each drop knows where and when it left, and the graphics card works out the rest: only the new ones are sent.
// It has dice of its own, so that nothing in the mission is changed by it
const MANY = 3200,
  PRINTS = 900; // tyre marks: pieces of a metre
class Spray {
  constructor(S, u, air, k = 1) {
    this.S = S;
    this.air = air;
    this.at = new Map();
    this.prints(S, u);
    this.n = 0;
    this.seed = 7;
    this.owed = new Map();
    const g = (this.g = new T.InstancedBufferGeometry());
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const k of ['p0', 'v0']) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(MANY * 4).fill(-99), 4).setUsage(T.DynamicDrawUsage));
    g.instanceCount = MANY;
    this.u = { t: { value: 0 }, c: { value: new T.Vector3(0.2, 0.2, 0.21).multiplyScalar(k) }, fogC: { value: new T.Color(...air) } };
    const m = (this.m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: this.u,
        // p0: where, when. v0: how fast, and the kind: under 1 water, over 1 earth, over 2 lumps of it, over 3 a breath of fine water
        vertexShader: `attribute vec4 p0,v0; uniform float t; varying vec2 q; varying float k,a,d;
void main(){ float T=t-p0.w; k=v0.w; float e=exp(-T*.9); vec3 v=v0.xyz*e+vec3(0.,-9.8*T,0.), p=p0.xyz+v0.xyz*(1.-e)/.9+vec3(0.,-4.9*T*T,0.); q=position.xy;
 vec4 A=viewMatrix*vec4(p,1.), B=viewMatrix*vec4(p-v*.03,1.); vec2 s=A.xy-B.xy; float l=length(s); s=l>1e-4?s/l:vec2(0.,1.); d=-A.z; float earth=step(1.,k), r=(k>=3.?(.12+.3*fract(k*7.))*(1.+1.8*T):k>=2.?.05+.1*fract(k*7.):earth>.5?.014+.026*fract(k*7.):k<0.?.008+.02*fract(k*13.):.003+.007*fract(k*13.))+d*.0005;
 a=step(0.,T)*(1.-smoothstep(.7,1.1,T))*(k>=3.?.11:earth>.5?.9:.55); A.xy+=s*position.y*(r+l*.45)+vec2(s.y,-s.x)*position.x*r; gl_Position=a>.0?projectionMatrix*A:vec4(2.,2.,2.,1.); }`,
        fragmentShader: `uniform vec3 c,fogC; varying vec2 q; varying float k,a,d; void main(){ float r=dot(q,q); if(r>1.) discard; vec3 o=k>=3.?fogC*.62:k>=1.?vec3(.028,.022,.016):c*(.55+.6*max(0.,q.y)); gl_FragColor=vec4(mix(o,fogC,1.-exp(-(k>=2.?.4:1.)*d*.004)),a*(1.-r*r)); }`,
      }),
    ));
    m.frustumCulled = false;
    m.renderOrder = 3;
    S.stage.g.add(m);
  }
  r(a, b) {
    this.seed = (this.seed * 16807) % 2147483647;
    return a + ((b - a) * this.seed) / 2147483647;
  }
  // the marks they leave: dark and pressed flat, with water shining in them. The oldest are used again
  prints(S, u) {
    const g = (this.pg = new T.InstancedBufferGeometry());
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const k of ['a0', 'b0']) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(PRINTS * 4).fill(-999), 4).setUsage(T.DynamicDrawUsage));
    g.instanceCount = PRINTS;
    this.pn = 0;
    this.pu = { uSky: u.uSky, last: { value: 0 }, fogC: { value: new T.Color(...this.air) } };
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
        uniforms: this.pu,
        // a0: from, and its number. b0: to, and how many metres it had driven
        vertexShader: `attribute vec4 a0,b0; uniform float last; varying vec3 w; varying vec2 q; varying float a; void main(){ vec3 d=b0.xyz-a0.xyz; vec2 s=normalize(vec2(d.z,-d.x)+1e-5); w=mix(a0.xyz-d*.03,b0.xyz+d*.03,position.y); w.xz+=s*position.x*.15; q=vec2(position.x,b0.w+position.y); a=1.-smoothstep(.7,1.,(last-a0.w)/${f(PRINTS)}); gl_Position=a>0.&&a0.y>-900.?projectionMatrix*viewMatrix*vec4(w,1.):vec4(2.,2.,2.,1.); }`,
        fragmentShader: `uniform vec3 fogC; varying vec3 w; varying vec2 q; varying float a; ${SKY.replace('uniform vec3 uSunC,uHz;', '')}
void main(){ vec3 v=cameraPosition-w; float d=length(v); v/=d; float x=abs(q.x), near=1.-smoothstep(8.,24.,d), bar=smoothstep(.3,.5,abs(fract(q.y*7.+x*.8)-.5))*near, edge=1.-smoothstep(.72,1.,x), lip=smoothstep(.62,.8,x)*edge*near;
 float fr=.03+.97*pow(max(0.,1.-max(0.,v.y)),4.6); vec3 r=reflect(-v,normalize(vec3((bar-.5)*.12,1.,0.))); r.y=abs(r.y); vec3 c=vec3(.0085,.007,.0055)*(1.+1.6*bar+2.*lip)+skyAt(r)*fr*(.5-.3*bar)*(1.-lip);
 gl_FragColor=vec4(mix(c,fogC,1.-exp(-d*.004)),a*edge*.86); }`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 1;
    S.stage.g.add(m);
  }
  // is there water here? The same sum as in soaked(), from the same picture
  pool(x, z) {
    const W = this.S.G.world,
      M = Math.sqrt(W.lush.length / 4),
      c = (v) => clamp(Math.floor((v / 2400 + 0.5) * M), 0, M - 1),
      h = W.height(x, z);
    // none on a slope, and none in the grass
    if (W.lush[(c(z) * M + c(x)) * 4] > 130 || Math.hypot(W.height(x + 1, z) - h, W.height(x, z + 1) - h) > 0.2) return false;
    const D = W.detail.image,
      N = D.width,
      t = (u, v, k) => D.data[((((Math.floor(v * N) % N) + N) % N) * N + (((Math.floor(u * N) % N) + N) % N)) * 4 + k] / 255;
    const b0 = t((0.8 * x - 0.6 * z) * 0.0019 + 0.37, (0.6 * x + 0.8 * z) * 0.0019 + 0.37, 2),
      u1 = [(0.96 * x + 0.28 * z) * 0.0113, (-0.28 * x + 0.96 * z) * 0.0113],
      b2 = t((0.6 * x - 0.8 * z) * 0.067 + 0.2, (0.8 * x + 0.6 * z) * 0.067 + 0.2, 2);
    return t(...u1, 0) * 0.35 + b2 * 0.45 + b0 * 0.25 > 0.47 || t(...u1, 2) * 0.5 + b0 * 0.24 + b2 * 0.26 > 0.68;
  }
  // a mark for each wheel at the back, one for a motorcycle
  mark(v) {
    const s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      L = v.d.size[2] * 0.36,
      W = v.d.size[0] < 1.3 ? [0] : [-v.d.size[0] * 0.42, v.d.size[0] * 0.42],
      G = this.S.G.world,
      now = W.map((e) => {
        const x = v.x - s * L + c * e,
          z = v.z - c * L - s * e;
        return [x, G.height(x, z) + 0.03, z];
      }),
      l = this.at.get(v),
      d = l ? Math.hypot(now[0][0] - l.p[0][0], now[0][2] - l.p[0][2]) : 99;
    if (d < 1) return;
    const [A, B] = [this.pg.attributes.a0, this.pg.attributes.b0],
      far = (l?.far || 0) + 1;
    if (d < 4)
      now.forEach((p, i) => {
        const k = this.pn++;
        A.setXYZW(k % PRINTS, ...l.p[i], k);
        B.setXYZW(k % PRINTS, ...p, far % 64);
      }),
        (A.needsUpdate = B.needsUpdate = true),
        (this.pu.last.value = this.pn);
    this.at.set(v, { p: now, far, wet: W.map((e) => this.pool(v.x + s * L + c * e, v.z + c * L - s * e)), was: l?.wet || [], hit: 1 });
  }
  // called for each vehicle in each step
  wheels(v, sp, dt) {
    if (!dt) return;
    this.mark(v);
    if (sp < 3) return;
    const at = this.at.get(v);
    if (at?.hit) (at.hit = 0), at.wet.forEach((w, i) => w && this.splash(v, sp, at.wet.length > 1 ? i * 2 - 1 : 0, at.was[i] ? 0.3 : 1));
    const bike = v.d.size[0] < 1.3; // its back wheel digs: a fan of mud stands up behind the rider, and is seen from far away
    let n = (this.owed.get(v) || 0) + dt * Math.min(560, sp * (bike ? 40 : 38));
    const s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      [P, V] = [this.g.attributes.p0, this.g.attributes.v0],
      L = v.d.size[2] * 0.36,
      W = v.d.size[0] * 0.42;
    for (; n >= 1; n--) {
      const i = this.n++ % MANY,
        e = this.r(0, 1) < 0.5 ? -1 : 1,
        back = bike || this.r(0, 1) < 0.75 ? -L - 0.35 : L - 0.35,
        up = this.r(0.6, 1) * Math.min(bike ? 5.6 : 4.2, sp * 0.3),
        out = e * this.r(0.1, bike ? 1.9 : 1.5),
        go = sp * this.r(0.25, 0.7); // it is thrown back from the wheel, and still goes the way of the car
      P.setXYZW(i, v.x + s * back + c * W * e, v.y + this.r(0.1, 0.4), v.z + c * back - s * W * e, this.S.G.t);
      V.setXYZW(i, s * go + c * out, up, c * go - s * out, this.r(0, 1) < (bike ? 0.6 : 0.35) ? this.r(bike ? 2 : 1, bike ? 2.99 : 1.99) : this.r(0, 1) < 0.2 ? this.r(3, 3.99) : this.r(0, 0.99));
      P.needsUpdate = V.needsUpdate = true;
    }
    this.owed.set(v, n);
  }
  // a wheel goes through a puddle: a sheet of water out to the side. k: how much, most when it goes in
  splash(v, sp, e, k) {
    const s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      [P, V] = [this.g.attributes.p0, this.g.attributes.v0],
      L = v.d.size[2] * 0.36,
      W = v.d.size[0] * 0.42 * e;
    for (let j = Math.min(26, sp * 1.8) * k; j > 0; j--) {
      const i = this.n++ % MANY,
        o = (e || (this.r(0, 1) < 0.5 ? -1 : 1)) * this.r(0.8, 1) * Math.min(5, sp * 0.32),
        go = sp * this.r(0.35, 0.8),
        b = L + this.r(-0.6, 0.3);
      P.setXYZW(i, v.x + s * b + c * W, v.y + 0.08, v.z + c * b - s * W, this.S.G.t);
      V.setXYZW(i, s * go + c * o, this.r(0.5, 1) * Math.min(4.6, sp * 0.3), c * go - s * o, this.r(-0.99, -0.01));
    }
    P.needsUpdate = V.needsUpdate = true;
  }
}
// made once, for as long as the page is open. The trees are the same ones for every wet mission, so the light they ask for is shared
const kept = {},
  U = { uSunC: { value: new T.Color() }, uHz: { value: new T.Color() }, uFs: { value: new T.Vector3() }, uFg: { value: new T.Color() } };
function made(W, o, path) {
  if (kept[o.key]) return kept[o.key];
  const u = { uSky: { value: W.skyB.rt.texture }, ...U, uTk: { value: ruts(o.paths || [path], o.box) }, uWt: W.uni.uTime, ...o.u };
  return (kept[o.key] = { u, ground: W.groundMat(soaked(u, W.q?.msaa === 0, o.box, o.glsl), o.key), boards: o.bed && boards(u) });
}
// In the menu, before the mission is started: the shaders of the ground and of the bare trees, so that the start does not wait for them. One for
// each picture, and in between everything on the map has its own material again
export function* readyWet(G, o) {
  const W = G.world,
    r = G.r,
    { u, ground } = made(W, o),
    a = W.terrainGroup.children[0];
  yield 'next';
  W.veg.strip(r, hazy(u))(); // the first time it makes the materials of the bare trees
  yield 'next';
  for (const m of [a, W.veg.farMesh, ...W.veg.near.flat()]) {
    if (!m) continue;
    const back = W.veg.strip(r, hazy(u)),
      was = [],
      old = r.getRenderTarget(),
      n = r.info.programs.length;
    if (m === a) a.traverse((q) => q.isMesh && (was.push([q, q.material]), (q.material = ground)));
    r.setRenderTarget(G.post.rt); // what they are drawn into is a part of the shader
    r.compile(m, G.cam, G.scene);
    r.setRenderTarget(old);
    for (const [q, k] of was) q.material = k;
    back();
    yield r.info.programs.length > n ? 'next' : 0;
  }
}
export class WetDay {
  // path: the way the vehicles drive, [x, z]
  constructor(S, path, o = LAND) {
    const G = S.G,
      W = G.world,
      off = [];
    if (!W.terrainGroup || !G.r) return; // nothing is drawn (the tests in Node)
    made(W, o, path);
    const { u, ground } = kept[o.key],
      put = (o, k, v) => {
        const w = o[k];
        off.push(() => (o[k] = w));
        o[k] = v;
      };
    this.u = u;
    this.light(o);
    const far = W.terrainGroup.children.at(-1);
    W.terrainGroup.traverse((o) => o.isMesh && o !== far && (put(o, 'material', ground), put(o, 'renderOrder', -1))); // first of all, as the dry one is: what is made later is drawn later
    const c = far.material.color.clone();
    far.material.color.setRGB(...o.far);
    off.push(() => far.material.color.copy(c));
    off.push(W.veg.strip(G.r, hazy(u)));
    const t = W.veg.tone.value,
      t0 = t.clone();
    t.set(...o.tone);
    off.push(() => t.copy(t0));
    // what stands about is wet as well: darker
    this.boards = kept[o.key].boards;
    this.ground = ground;
    const st = S.stage;
    for (const m of new Set([st.mat, st.loc, W.statics?.material].flat())) {
      if (!m?.color) continue;
      const k = m.color.clone();
      m.color.multiplyScalar(0.8);
      off.push(() => m.color.copy(k));
    }
    const d = MUD.value.clone(),
      steel = st.steel.color.toArray();
    MUD.value.set(0.085, 0.07, 0.055);
    PALE.value = o.pale;
    SOAK.value = 1;
    st.steel.color.multiplyScalar(o.steel || 1.9); // the fuel tanks shine, and the plates they have hung on their vehicles
    off.push(() => (MUD.value.copy(d), (PALE.value = 1), (SOAK.value = 0), st.steel.color.setRGB(...steel)));
    // and those who walk here must not be lost against the mud
    LIT.value.set(...o.lit);
    off.push(() => LIT.value.set(1, 1));
    // no dust: a grey mist, thinner
    const mist = new WeakMap();
    G.fx.damp = (c) => {
      let k = mist.get(c);
      if (!k) {
        const l = c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1;
        mist.set(c, (k = [l * 0.4, l * 0.46, l * 0.55]));
      }
      return k;
    };
    off.push(() => (G.fx.damp = null));
    const sp = (st.spray = new Spray(S, u, o.w.air, o.water));
    st.moves.push(() => ((sp.u.t.value = G.t), false));
    st.undo.push(() => off.reverse().forEach((f) => f()));
  }
  // where the light comes from under the cloud, for the water and the haze. o.w: a weather
  light({ w, glow }) {
    U.uSunC.value.setRGB(...w.sun).multiplyScalar(w.i * 0.3);
    U.uHz.value.setRGB(...w.hor);
    U.uFs.value.set(Math.cos(w.az), 0.03, Math.sin(w.az)).normalize();
    U.uFg.value.setRGB(...glow);
  }
}
