import * as T from 'three';
import { clamp, lerp, rng, sharedNoise } from './util.js';
// Shared look: haze, drifting cloud shadows, the fine structure of the ground, and the baked sky.

// Haze takes over evenly with distance instead of starting far out.
T.ShaderChunk.fog_fragment = T.ShaderChunk.fog_fragment.replace(
  'exp( - fogDensity * fogDensity * vFogDepth * vFogDepth )',
  'exp( - fogDensity * vFogDepth )',
);

// ---- cloud shadows: one texture read, works for any Lambert material ----
// xy = drift in metres, z = how dark, w = how much of the sky is covered
// The pulse of the search drone, a ring that runs out over the ground (uav.js). xy = where it started,
// z = how far it has come, w = how strong, 0 is off. uPi is its light, in the measure of this weather. It costs a few sums and no reads.
export const pulseU = { uPu: { value: new T.Vector4(0, 0, 0, 0) }, uPi: { value: new T.Color(0, 0, 0) } };
export const cloudU = { uCl: { value: new T.Vector4(0, 0, 0, 0.5) }, uCn: { value: null } };
export const CLOUD_GLSL = `uniform vec4 uCl; uniform sampler2D uCn;
uniform vec4 uPu; uniform vec3 uPi;
float cloudShade(vec2 p){ vec2 q=(p+uCl.xy)*.00115; float k=texture2D(uCn,q).r; return 1.-uCl.z*smoothstep(1.-uCl.w-.09,1.-uCl.w+.07,k); }
`;
export function clouds(s) {
  if (s.uniforms.uCl) return;
  cloudU.uCn.value = cloudU.uCn.value || sharedNoise();
  Object.assign(s.uniforms, cloudU, pulseU);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\n' + CLOUD_GLSL)
    .replace(
      '#include <lights_fragment_end>',
      '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=cloudShade(cameraPosition.xz+(vec4(-vViewPosition,0.)*viewMatrix).xz);',
    )
    // Only the ring, and only on what lies flat: with light inside it and up the walls it looked like a glass dome from above.
    // W: the length of ground under one pixel, from the height of the camera. Not fwidth(), which would light up the edge of every leaf
    .replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
 if(uPu.w>0.){ vec3 pp=(vec4(-vViewPosition,0.)*viewMatrix).xyz; float pd=length(vViewPosition), pe=uPu.z-length(cameraPosition.xz+pp.xz-uPu.xy), W=pd*pd/(max(abs(pp.y),.7)*420.)+.05;
  gl_FragColor.rgb+=uPi*uPu.w*(1.-smoothstep(W*.7,W*1.9,abs(pe)))*smoothstep(.45,.75,dot(normal,viewMatrix[1].xyz)); }`,
    );
}
// Adds cloud shadows to every Lambert material already in a scene, whoever made it.
export function cloudScene(scene) {
  scene.traverse((o) => {
    const m = o.material;
    if (!m || !m.isMeshLambertMaterial || m.userData.cl) return;
    m.userData.cl = 1;
    const f = m.onBeforeCompile,
      k = m.customProgramCacheKey();
    m.onBeforeCompile = function (s, r) {
      f.call(m, s, r);
      clouds(s);
    };
    m.customProgramCacheKey = () => k + '|cl';
    m.needsUpdate = true;
  });
}

// ---- tileable ground structure, 512 x 512 ----
// r = clods and lumps, g = leaves and straws, b = soft patches (evenly spread 0..1), a = scattered specks: stones, weeds
export function groundDetail() {
  const N = 512,
    M = N - 1,
    R = rng(311),
    A = new Float32Array(N * N),
    B = new Float32Array(N * N),
    C = new Float32Array(N * N),
    D = new Float32Array(N * N);
  const oct = (o, n, a) => {
    const v = Float32Array.from({ length: n * n }, R),
      s = n / N;
    for (let y = 0; y < N; y++) {
      const fy = y * s,
        j = fy | 0,
        w = (fy - j) ** 2 * (3 - 2 * (fy - j)),
        j1 = (j + 1) % n;
      for (let x = 0; x < N; x++) {
        const fx = x * s,
          i = fx | 0,
          u = (fx - i) ** 2 * (3 - 2 * (fx - i)),
          i1 = (i + 1) % n;
        o[y * N + x] += a * lerp(lerp(v[j * n + i], v[j * n + i1], u), lerp(v[j1 * n + i], v[j1 * n + i1], u), w);
      }
    }
  };
  for (const [n, a] of [[4, 0.5], [8, 0.5], [16, 0.42], [32, 0.34], [64, 0.24], [128, 0.16], [256, 0.12]]) oct(C, n, a);
  for (const [n, a] of [[8, 0.16], [32, 0.2], [128, 0.16], [256, 0.16]]) oct(A, n, a);
  for (const [n, a] of [[16, 0.2], [64, 0.18], [256, 0.14]]) oct(B, n, a);
  // clods: rounded lumps, many small and a few large
  for (let i = 0; i < 5200; i++) {
    const r = 1.6 + Math.pow(R(), 5) * 15,
      x = R() * N,
      y = R() * N,
      h = 0.25 + 0.5 * R(),
      e = 0.7 + R() * 0.6;
    for (let b = -Math.ceil(r); b <= r; b++)
      for (let a = -Math.ceil(r); a <= r; a++) {
        const d = (a * a * e + (b * b) / e) / (r * r);
        if (d >= 1) continue;
        const k = (((y + b) & M) * N + ((x + a) & M)) | 0,
          v = h * Math.sqrt(1 - d) + 0.18;
        if (v > A[k]) A[k] = lerp(A[k], v, 0.8);
      }
  }
  // leaves and straws: short strokes in all directions, light on top, dark between
  for (let i = 0; i < 15000; i++) {
    const an = R() * 6.283,
      l = 3 + R() * 11,
      dx = Math.cos(an),
      dy = Math.sin(an),
      v = 0.3 + 0.7 * R();
    let x = R() * N,
      y = R() * N;
    for (let t = 0; t < l; t++) {
      const k = ((y & M) * N + (x & M)) | 0,
        k2 = (((y + 1) & M) * N + (x & M)) | 0;
      B[k] = lerp(B[k], v * (1 - 0.4 * (t / l)), 0.75);
      B[k2] = lerp(B[k2], v * 0.6, 0.4);
      x += dx + (R() - 0.5) * 0.5;
      y += dy + (R() - 0.5) * 0.5;
    }
  }
  for (let i = 0; i < 520; i++) {
    const r = 0.9 + Math.pow(R(), 4) * 6,
      x = R() * N,
      y = R() * N,
      v = 0.45 + 0.55 * R();
    for (let b = -Math.ceil(r); b <= r; b++)
      for (let a = -Math.ceil(r); a <= r; a++) {
        const d = Math.hypot(a, b) / r + (R() - 0.5) * 0.35,
          k = (((y + b) & M) * N + ((x + a) & M)) | 0;
        if (d < 1) D[k] = Math.max(D[k], v * Math.min(1, (1 - d) * 2.2));
      }
  }
  // spread every value evenly over 0..1, so that a threshold is a share of the area
  const flat = (o, p = 1) => {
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
    for (let i = 0; i < o.length; i++) o[i] = lerp((o[i] - lo) * (q / 4095), h[((o[i] - lo) * q) | 0] / o.length, p);
  };
  flat(A, 0.6);
  flat(B, 0.7);
  flat(C);
  const d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    d[i * 4] = A[i] * 255;
    d[i * 4 + 1] = B[i] * 255;
    d[i * 4 + 2] = C[i] * 255;
    d[i * 4 + 3] = clamp(D[i], 0, 1) * 255;
  }
  const t = new T.DataTexture(d, N, N);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// ---- the ground shader ----
// map.rgb = painted colour, map.a = churned earth. uM: r = plant cover, g = direction of the rows, b = crop, a = baked shadow far away
// wet: the ground of one mission after rain, a function that changes the finished shader (story/wetday.js)
export function groundShader(m, u, summer, wet) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz;')
      // steep walls would otherwise shadow themselves in stripes
      .replace(
        '#include <shadowmap_vertex>',
        '#include <shadowmap_vertex>\n#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0\n vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*(worldPosition+vec4(normal*(.12+.7*smoothstep(.97,.6,normal.y)),0.));\n#endif',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uD,uM; uniform vec3 uSd; float gH, gSh;')
      .replace(
        '#include <map_fragment>',
        `
 vec2 P=vW.xz; vec3 V3=cameraPosition-vW; float vd=length(V3); V3/=vd;
 vec3 Ng=normalize(cross(dFdx(vW),dFdy(vW))); vec2 Q=abs(Ng.y)<.74?vec2(abs(Ng.x)>abs(Ng.z)?P.y:P.x,vW.y*.9+P.x*.13):P; // steep walls are seen from the side, not from above
 vec4 t0=texture2D(uD,mat2(.8,.6,-.6,.8)*P*.0019+.37), t1=texture2D(uD,mat2(.96,-.28,.28,.96)*P*.0113), t2=texture2D(uD,mat2(.6,.8,-.8,.6)*Q*.067+.2), t3=texture2D(uD,mat2(.28,.96,-.96,.28)*Q*.43);
 // ragged edges: the painted map is looked up a little off
 vec2 wa=(t2.rb-.5)*2.6+(t3.rg-.5)*.7; vec2 uvw=vMapUv+vec2(wa.x,-wa.y)/2400.;
 vec4 gt=texture2D(map,uvw), mk=texture2D(uM,vec2(uvw.x,1.-uvw.y));
 float an=mk.g*3.14159; vec2 fd=vec2(cos(an),sin(an)), F=vec2(dot(P,fd),dot(P,vec2(-fd.y,fd.x)));
 vec4 ts=texture2D(uD,F*vec2(.021,.13)+.11); // stretched along the rows
 float lush=mk.r, crop=mk.b, mud=gt.a, fine=exp(-vd*.012), g=.0; vec3 C=gt.rgb;
 vec3 soil=${summer ? 'vec3(.185,.128,.082)' : 'vec3(.105,.078,.052)'}*(.62+.75*t1.b)*(.8+.4*t0.b);
 // plants: density, hue and light vary from the size of a field down to a leaf
 float pt=t1.b*.42+t0.b*.3+ts.b*.28, lf=mix(t2.g,t3.g,.55*fine+.2);
 vec3 G=C*(.58+.36*t1.b+.34*ts.b+.3*t2.b); G=mix(G,G*vec3(1.12,1.04,1.),smoothstep(.5,.85,t0.b*.55+t2.b*.45)); G=mix(G,G*vec3(.7,.86,.78),smoothstep(.55,.85,ts.r*.5+t1.r*.5));
 G*=.5+1.0*lf; g=lf*.55*lush;
 // sown rows with soil between, only seen from low down and only for the coarse crop
 float ry=F.y+(t2.r-.5)*.16, rw=fwidth(ry), rows=(.5+.5*sin(ry*8.4))*clamp(1.5-rw*3.2,0.,1.)*step(.6,crop);
 float bz=pt+(t2.b-.5)*.2+(t3.b-.5)*.26, bare=smoothstep(.66,.95,bz)*.75; bare=max(bare,rows*(.25+.6*t3.b));
 // tractor tracks: two wheels, about every 21 m
 float tx=abs(abs(mod(F.y+1.6*sin(F.x*.013),21.)-10.5)-.93), tw=max(.2,rw*.9); float tr=(1.-smoothstep(tw*.55,tw*1.5,tx))*min(1.,.3/tw)*step(.2,crop)*smoothstep(.1,.5,ts.b+t1.b*.4);
 bare=max(bare,tr*.8); g-=tr*.5;
 float sp=smoothstep(.25,.6,t2.a); G=mix(G,G*vec3(1.75,1.4,1.1),sp*.55*(1.-t1.r)); // weeds and dry tufts
 G=mix(G,mix(vec3(.13,.115,.055),soil,smoothstep(.45,.9,bare+tr*.5+t3.r*.3-.15))*(.45+.45*t3.r+.5*t2.g),min(1.,bare));
 // open soil: clods, damp hollows, dust, stones and bits
 float cl=mix(t2.r,t3.r,.35+.4*fine), wet=smoothstep(.55,.9,1.-t2.b*.6-t1.b*.4+.1);
 vec3 E=C*(.5+.85*cl)*(.72+.55*t1.b); E=mix(E,E*vec3(.55,.5,.48),wet*.75); E=mix(E,vec3(dot(E,vec3(.36,.5,.14)))*vec3(1.18,1.05,.88),smoothstep(.5,.9,t0.b)*.6);
 E*=1.-.4*step(.2,crop)*(.5+.5*sin(ry*4.2))*clamp(1.4-rw*2.2,0.,1.)*(.4+.6*ts.b); // furrows
 E=mix(E,C*1.5,smoothstep(.35,.7,t3.a)*.6*fine); E=mix(E,vec3(.085,.09,.042)*(.6+.9*t3.g),smoothstep(.72,.86,t2.b*.5+t1.g*.2+ts.b*.38)*.8);
 C=mix(E,G,smoothstep(.12,.6,lush+(t3.g-.5)*.5)); g+=cl*(1.-lush)*.9;
 // churned earth around trenches, craters and tracks
 float mm=smoothstep(.3,.62,mud+(t2.r-.5)*.5+(t3.r-.5)*.35); vec3 M=mix(vec3(.052,.038,.026),vec3(.2,.142,.096),smoothstep(.15,.95,cl*.8+t2.b*.3)); M=mix(M,vec3(.27,.24,.2),smoothstep(.4,.75,t3.a)*.5);
 M*=mix(1.,.42,smoothstep(.78,1.,mud)); C=mix(C,M,mm); g+=mm*cl*.8;
 // main road, worked out from the same curve as the map: worn asphalt
 { float rx=P.x-(46.*sin(P.y*.0031)+14.*sin(P.y*.011+1.)), ax=abs(rx)+(t2.b-.5)*.9+(t3.r-.5)*.3; float rd=1.-smoothstep(3.1,3.5,ax), sh=1.-smoothstep(4.,6.4,ax);
  if(sh>0.){ C=mix(C,vec3(.2,.17,.13)*(.6+.7*t3.r)*(.8+.4*t1.b),sh*.8); vec3 as=vec3(.098,.096,.092)*(.72+.4*t2.b+.3*t3.b+.25*t1.b); float hole=smoothstep(.78,.86,t2.r*.55+t1.b*.45)*step(.05,rd);
   as*=1.-.28*smoothstep(.55,.0,abs(abs(rx)-1.35)); as=mix(as,vec3(.2,.17,.13)*(.6+.6*t2.g),smoothstep(1.6,3.3,ax)*.65+.28*t1.g*t2.b); as=mix(as,vec3(.055,.045,.036)+.08*t3.r,hole); as*=1.-.5*smoothstep(.05,.0,abs(t2.b-.5))*fine;
   C=mix(C,as,rd); g=mix(g,t3.r*.12-hole*.5,rd); } 
  float cz=P.y-(-350.+34.*sin(P.x*.0042)), ac=abs(cz)+(t2.b-.5)*1.1; float d2=(1.-smoothstep(2.4,3.6,ac))*(1.-rd); if(d2>0.){ float rut=1.-smoothstep(.25,.75,abs(ac-1.1)); vec3 q=vec3(.25,.195,.14)*(.62+.45*t2.r+.3*t1.b); q=mix(q,q*vec3(.62,.58,.55),rut*(.35+.65*t1.b)); q=mix(q,vec3(.1,.1,.05)*(.6+.8*t3.g),(1.-smoothstep(.1,.6,ac))*smoothstep(.35,.6,t2.b)); C=mix(C,q,d2); g=mix(g,cl*.35-rut*.35,d2); } }
 // looking towards the sun the leaves glow and the gaps go dark
 float bk=pow(max(dot(-V3,uSd),0.),3.)*lush*(1.-mm); C*=1.+bk*(lf-.3)*.9;
 C*=1.-.3*(1.-lf)*lush*(1.-abs(V3.y))*.8;
 gH=g; vec2 sd=abs(P-cameraPosition.xz); gSh=1.-mk.a*smoothstep(52.,74.,max(sd.x,sd.y))*.92;
 diffuseColor.rgb*=max(C,0.);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
 { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1), ft=length(sx)+length(sy); vec2 dh=vec2(dFdx(gH),dFdy(gH))*(.04+min(ft,.2)*.16)*smoothstep(.45,.9,dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz));
  vec3 gr=sign(det)*(dh.x*r1+dh.y*r2); normal=normalize(abs(det)*normal-gr); }`,
      )
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=gSh; reflectedLight.indirectDiffuse*=.72+.28*gSh;');
    if (wet) wet(s);
    clouds(s);
  };
}
// Land beyond the edge of the map: a patchwork of fields and tree lines.
export function farShader(m, u, summer) {
  const p = summer
    ? 'vec3(.075,.095,.034),vec3(.26,.18,.115),vec3(.058,.082,.03),vec3(.27,.22,.12)'
    : 'vec3(.1,.085,.045),vec3(.06,.045,.03),vec3(.085,.08,.04),vec3(.14,.11,.06)';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uD;')
      .replace(
        '#include <map_fragment>',
        `vec3 pal[4]=vec3[4](${p}); vec4 a=texture2D(uD,vW.xz*.0011), b=texture2D(uD,vW.zx*.0083);
 vec2 q=mat2(.95,.31,-.31,.95)*vW.xz/vec2(330.,240.)+(a.rb-.5)*.35; vec2 id=floor(q), f=fract(q); float h=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5);
 vec3 C=pal[int(h*3.99)]*(.65+.4*a.b+.35*b.b); float e=min(min(f.x,1.-f.x)*330.,min(f.y,1.-f.y)*240.); float t=(1.-smoothstep(6.,13.,e+(b.r-.5)*12.))*step(.35,fract(h*7.3)); t=max(t,smoothstep(.66,.7,a.b*.8+b.b*.2)); C=mix(C,vec3(.022,.034,.016)*(.7+b.g),t); diffuseColor.rgb*=C;`,
      );
    clouds(s);
  };
}

// ---- sky ----
// Gradient plus cumulus, traced once into a picture when the weather changes. The sky itself then costs one texture read.
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
export const SKY_LOW = -0.12; // lowest elevation in the picture (radians)
export class SkyBake {
  constructor() {
    // value noise in three dimensions from one flat texture: g is r moved by (37, 17)
    const N = 256,
      R = rng(63),
      r = Uint8Array.from({ length: N * N }, () => R() * 256),
      d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const k = (y * N + x) * 4;
        d[k] = r[y * N + x];
        d[k + 1] = r[((y - 17) & 255) * N + ((x - 37) & 255)];
        d[k + 3] = 255;
      }
    const t = new T.DataTexture(d, N, N);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = t.minFilter = T.LinearFilter;
    t.needsUpdate = true;
    this.rt = new T.WebGLRenderTarget(1536, 512, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping });
    this.u = {
      n3: { value: t },
      top: { value: new T.Color() },
      hor: { value: new T.Color() },
      sunC: { value: new T.Color() },
      amb: { value: new T.Color() },
      sunD: { value: new T.Vector3() },
      cum: { value: 0 },
      cov: { value: 0 },
      wisp: { value: 0 },
      seed: { value: 0 },
      strip: { value: new T.Color(0, 0, 0) }, // a colour of its own for that light, all the way round
      slit: { value: 0 }, // the cloud ends just over the horizon, and there is light under it
    };
    const m = new T.ShaderMaterial({
      uniforms: this.u,
      depthTest: false,
      depthWrite: false,
      vertexShader: VS,
      fragmentShader: `precision highp float; varying vec2 u; uniform sampler2D n3; uniform vec3 top,hor,sunC,amb,sunD,strip; uniform float cum,cov,wisp,seed,slit;
float n(vec3 x){ vec3 p=floor(x), f=fract(x); f=f*f*(3.-2.*f); vec2 q=(p.xy+vec2(37.,17.)*p.z)+f.xy; vec2 g=textureLod(n3,(q+.5)/256.,0.).yx; return mix(g.x,g.y,f.z); }
// heights in kilometres: flat bases at 1.1, tops up to 2.2
float shape(vec3 p){ vec2 w=mat2(.8,.6,-.6,.8)*p.xz; w+=(vec2(n(vec3(w*1.3,21.)),n(vec3(w*1.3,43.)))-.5)*.9; vec3 q=vec3(w,3.7)+seed; float a=n(q*.55)*.6+n(vec3(mat2(.28,.96,-.96,.28)*q.xy,5.)*1.6)*.27+n(q*3.9)*.13; float th=1.-cum; float c=(a-th)/max(.001,1.-th); if(c<=-.05) return -1.; c=clamp(c,0.,1.); float h=(p.y-1.1)/(.09+.85*sqrt(c)*(.45+.75*n(vec3(p.x*1.9,p.z*1.9,9.)+seed))); return min(c*7.,smoothstep(-.03,.08,h)*1.15)-h*h*.85; }
float dens(vec3 p,float s){ if(s<=-.55) return 0.; vec3 q=p*4.6; float e=n(q)*.44+n(q*2.3)*.28+n(q*5.1)*.17+n(q*11.)*.11; return clamp((s-e*1.45+.12)*3.6,0.,1.); }
float low(vec3 p,float s){ if(s<=-.55) return 0.; float e=n(p*4.6)*.6+n(p*10.5)*.4; return clamp((s-e*1.4+.12)*3.4,0.,1.); }
void main(){ float el=mix(${SKY_LOW.toFixed(3)},1.5708,u.y*u.y), az=u.x*6.28319; vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el)); float h=max(d.y,0.), s=max(dot(d,sunD),0.);
 float air=1.-exp(-.11/(h+.035)); vec3 c=mix(top,hor,air); c*=1.-.18*smoothstep(.2,1.,h); // paler and brighter towards the horizon
 vec3 glow=sunC*(pow(s,5.)*.07+pow(s,40.)*.2+pow(s,260.)*.7)*(1.-cov*.75); c+=glow;
 // thin high ice cloud, drawn out by the wind
 if(d.y>0.&&wisp>0.){ vec2 w=d.xz/(d.y+.18); vec2 k=vec2(w.x*.8+w.y*.6,w.y*.8-w.x*.6); float a=n(vec3(k*vec2(.9,3.2),1.))*.5+n(vec3(k*vec2(2.1,11.),5.))*.3+n(vec3(k*vec2(5.,29.),9.))*.2; float m=smoothstep(.5,.85,a)*smoothstep(.35,.7,n(vec3(w*.7,2.))); c=mix(c,hor*1.12+glow*.6,m*wisp*smoothstep(.02,.25,d.y)); }
 // overcast: broad rolls of grey
 if(cov>0.&&d.y>0.){ vec2 w=mat2(.8,.6,-.6,.8)*d.xz/(d.y+.14); w+=(vec2(n(vec3(w*1.7,31.)),n(vec3(w*1.7,53.)))-.5)*.3; float a=n(vec3(w*.8,11.))*.42+n(vec3(w*1.9,4.))*.28+n(vec3(w*4.3,7.))*.18+n(vec3(w*9.7,2.))*.12; float k=smoothstep(.82-cov*.62,1.02-cov*.42,a); vec3 g=mix(hor*1.3,top*.72,smoothstep(.36,.66,a+(n(vec3(w*2.6+7.,3.))-.5)*.12)); g+=sunC*pow(s,5.)*.12; c=mix(c,g,k*smoothstep(0.,.12,d.y)); }
 if(slit>0.){ vec2 rd=vec2(cos(az),sin(az)); float e=asin(clamp(d.y,-1.,1.)), n1=n(vec3(rd*5.,7.))*.6+n(vec3(rd*17.,2.))*.3+n(vec3(rd*47.,4.))*.1, cs=max(0.,dot(normalize(d.xz),normalize(sunD.xz))), w=.16+.84*pow(cs,1.7);
  // the underside of the cloud: long torn bands, lit from below where the gap is
  float q=e*26.+n1*3., bd=n(vec3(rd*3.,q))*.55+n(vec3(rd*8.,q*2.1+6.))*.3+n(vec3(rd*21.,q*4.3+8.))*.15; c*=mix(1.,.62+.7*bd,1.-smoothstep(.1,.75,e)); c+=sunC*w*.16*slit*bd*exp(-max(0.,e-.1)*7.);
  float hi=.115+.07*(n1-.5)+.05*w, b=1.-smoothstep(hi-.035,hi+.02,e+(bd-.5)*.07); vec3 g=mix(hor*2.1,sunC*vec3(1.,.86,.72)*1.15,w*(.35+.65*smoothstep(.0,.07,e)))*(.75+.4*bd); g+=strip*(1.-w*.6)*(.55+.9*bd)*(1.-.45*smoothstep(0.,.13,e)); c+=strip*.16*bd*bd*exp(-max(0.,e-.08)*9.); c=mix(c,g,b*slit*(.65+.35*w)); c+=sunC*vec3(1.,.8,.6)*slit*b*(pow(s,60.)*.7+pow(s,900.)*2.2)*(.5+.6*bd); c=mix(c,hor,slit*(1.-smoothstep(-.005,.03,e))*(1.-.55*w)); }
 if(cum>0.&&d.y>.018){ float a=1.08/d.y, b=min(2.45/d.y,a+3.6), dt=(b-a)/44.; float T=1.; vec3 L=vec3(0.); float t=a+dt*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5); float ph=1.02+.5*pow(s,3.)+1.5*pow(s,24.);
  for(int i=0;i<44;i++){ vec3 p=d*t; float q=shape(p); float k=dens(p,q); if(k>.005){ float o=0.; for(int j=1;j<5;j++){ vec3 r=p+sunD*(.05*float(j)*float(j)*.62); o+=low(r,shape(r))*(.05*float(j)); }
     float e=exp(-o*9.); float y=clamp((p.y-1.1)/.8,0.,1.); vec3 l=sunC*ph*(e*.82+.1*exp(-o*2.2))+amb*(.6+.6*y); float x=exp(-k*dt*15.); L+=T*(1.-x)*l; T*=x; if(T<.02) break; } t+=dt; }
  float far=exp(-max(a-3.,0.)*.035); T=mix(1.,T,far); c=c*T+mix(hor*(1.-T),L*far,far)*1.; }
 gl_FragColor=vec4(max(c,0.),1.); }`,
    });
    this.s = new T.Scene();
    this.s.add(new T.Mesh(new T.PlaneGeometry(2, 2), m));
    this.c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  render(r) {
    // the same weather again: the picture is there already
    const k = Object.values(this.u).slice(1).map((u) => (u.value.toArray ? u.value.toArray() : u.value)).join();
    if (k === this.key) return;
    this.key = k;
    const old = r.getRenderTarget();
    r.setRenderTarget(this.rt);
    r.render(this.s, this.c);
    r.setRenderTarget(old);
  }
}
