// Surfaces for the offline test. One texture of noise, read from three sides, gives colour, wetness and relief.
import * as T from 'three';
export function noiseTex(n = 512) {
  // four different patterns that repeat without a seam
  const d = new Uint8Array(n * n * 4), R = (s) => { let a = s; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };
  const grid = (c, s) => { const r = R(s), g = Float32Array.from({ length: c * c }, r); return (x, y) => { const X = x * c, Y = y * c, i = X | 0, j = Y | 0, f = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = f(X - i), v = f(Y - j), G = (a, b) => g[(b % c) * c + (a % c)]; return (G(i, j) * (1 - u) + G(i + 1, j) * u) * (1 - v) + (G(i, j + 1) * (1 - u) + G(i + 1, j + 1) * u) * v; }; };
  const F = [4, 8, 16, 32, 64, 128].map((c, i) => grid(c, 101 + i * 37)), G = [8, 16, 32, 64, 128].map((c, i) => grid(c, 977 + i * 53)), W = [32, 64, 128, 256].map((c, i) => grid(c, 5003 + i * 71));
  const pr = R(4242), cells = 24, C = Array.from({ length: cells * cells }, () => [pr(), pr()]);
  for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n;
    let a = 0, b = 0, c = 0, w = 0.5;
    for (const f of F) (a += w * f(u, v)), (w *= 0.55);
    w = 0.5; for (const f of G) (b += w * (1 - Math.abs(2 * f(u, v) - 1))), (w *= 0.55);
    w = 0.5; for (const f of W) (c += w * f(u, v)), (w *= 0.6);
    let m = 9; const X = u * cells, Y = v * cells, i = X | 0, j = Y | 0;
    for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const [e, g] = C[((j + q + cells) % cells) * cells + ((i + p + cells) % cells)]; m = Math.min(m, Math.hypot(i + p + e - X, j + q + g - Y)); }
    d[o++] = (a / 1.08) * 255; d[o++] = (b / 1.06) * 255; d[o++] = (c / 1.09) * 255; d[o++] = Math.min(1, m) * 255;
  }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
export function noise3(n = 48) {
  const d = new Uint8Array(n * n * n), mk = (c, s) => { let a = s; const g = Float32Array.from({ length: c ** 3 }, () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646); return (x, y, z) => { const X = x * c, Y = y * c, Z = z * c, i = X | 0, j = Y | 0, k = Z | 0, f = (t) => t * t * (3 - 2 * t), u = f(X - i), v = f(Y - j), w = f(Z - k), G = (a, b, e) => g[((e % c) * c + (b % c)) * c + (a % c)], L = (a, b, t) => a + (b - a) * t; return L(L(L(G(i, j, k), G(i + 1, j, k), u), L(G(i, j + 1, k), G(i + 1, j + 1, k), u), v), L(L(G(i, j, k + 1), G(i + 1, j, k + 1), u), L(G(i, j + 1, k + 1), G(i + 1, j + 1, k + 1), u), v), w); }; };
  const F = [4, 8, 16].map((c, i) => mk(c, 311 + i * 97));
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[o++] = 255 * (F[0](x / n, y / n, z / n) * 0.57 + F[1](x / n, y / n, z / n) * 0.29 + F[2](x / n, y / n, z / n) * 0.14);
  const t = new T.Data3DTexture(d, n, n, n); t.format = T.RedFormat; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
const BUMP = `
vec3 bumpN(vec3 N, vec3 P, float h, float fd){ vec3 sx=dFdx(P), sy=dFdy(P), r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1)*fd; vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*N-g); }
vec4 tri(vec3 p, vec3 w){ return texture2D(uNz,p.zy)*w.x+texture2D(uNz,p.xz)*w.y+texture2D(uNz,p.xy)*w.z; }`;
// kind: mud, paint, rubber, steel, track, wood, cloth
export function surf(kind, U, o = {}) {
  const m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, specularIntensity: { paint: 0.35, rubber: 0.3, cloth: 0.5, poncho: 0.4, glove: 0.6 }[kind] ?? 1, ...o });
  m.customProgramCacheKey = () => 'cine' + kind;
  const body = {
    mud: `vec4 a=tri(q*.21,w), b=tri(q*.93+.3,w), c=tri(q*3.7,w), e=tri(q*11.,w); float wet=smoothstep(.16,-.02,vP.y+(a.r-.5)*.22)+.55*smoothstep(.42,.62,a.r); wet=clamp(wet,0.,1.);
 col=mix(vec3(.062,.044,.029),vec3(.105,.078,.052),b.r)*(.55+.9*c.r); col=mix(col,col*.42,wet); col*=.72+.5*smoothstep(.25,.6,b.g);
 rough=mix(.62,.16,wet)+.22*(c.b-.5)+.1*(e.r-.5); float fr_=smoothstep(5.,26.,length(vViewPosition)); rough=mix(rough,max(rough,.93),fr_); col*=1.-.3*fr_; hgt=(b.g*.016+c.g*.0075+c.r*.004+e.g*.0028)*mix(1.,.5,wet);`,
    paint: `vec4 a=tri(q*.35,w), b=tri(q*1.3,w), c=tri(q*5.1,w), e=tri(q*14.,w); float up=clamp(vNw.y,0.,1.), low=smoothstep(1.25,.45,vL.y);
 col=mix(vec3(.052,.057,.036),vec3(.078,.08,.052),a.r)*(.75+.5*c.b); float strk=texture2D(uNz,vec2(dot(q.xz,vec2(.9,.7))*1.9,q.y*.13)).r; col*=.12+1.9*strk*strk*strk*1.6; col*=.62;
 float ch=smoothstep(.63,.7,b.g*.55+c.r*.5); col=mix(col,vec3(.05,.026,.014)*(1.+c.g),ch*.8); metal=ch*.25;
 float mud=clamp(low*1.25+smoothstep(.5,.72,b.r*.6+a.g*.45)*(.35+.4*low)+up*.25*smoothstep(.45,.6,c.r),0.,1.); mud=smoothstep(.3,.72,mud+(c.r-.5)*.7);
 col=mix(col,vec3(.05,.036,.023)*(.4+1.1*c.r),mud); rough=mix(.5,.62,mud)+.3*(c.b-.5)-.14*smoothstep(.5,.65,strk); hgt=c.g*.0006*(1.-mud)+mud*(c.r*.004+e.g*.0008);`,
    rubber: `vec4 a=tri(q*.9,w), c=tri(q*5.,w); float mud=smoothstep(.38,.66,a.r+smoothstep(1.1,.55,vL.y)*.3+(c.r-.5)*.4); col=mix(vec3(.014,.014,.015),vec3(.04,.029,.019)*(.4+1.1*c.r),mud); col*=.45+1.1*texture2D(uNz,vec2(q.z*1.7,q.y*.16)).r; rough=.55-.2*mud+.3*(c.b-.5); hgt=mud*c.r*.0028+c.g*.0006;`,
    steel: `vec4 a=tri(q*1.1,w), c=tri(q*6.,w); float mud=smoothstep(.4,.62,a.r+(c.r-.5)*.5); col=mix(vec3(.07,.055,.042),vec3(.075,.053,.034)*(.6+.8*c.r),mud); metal=.55*(1.-mud); rough=.42+.3*(c.b-.5); hgt=mud*c.r*.009+c.g*.0012;`,
    track: `vec4 a=tri(q*1.7,w), c=tri(q*7.,w); float mud=smoothstep(.34,.6,a.r+(c.r-.5)*.6); col=mix(vec3(.12,.11,.1),vec3(.07,.05,.032)*(.55+.9*c.r),mud); metal=.8*(1.-mud); rough=mix(.3,.42,mud)+.25*(c.b-.5); hgt=mud*c.r*.012+c.g*.001;`,
    wood: `vec3 k=vec3(vL.x*.6,vL.y*7.,vL.z*7.); vec4 a=texture2D(uNz,vec2(k.x*.5+vI*.37,k.y*.33+k.z*.3+vI)), c=tri(q*4.,w), b=tri(q*.6,w); col=mix(vec3(.05,.036,.024),vec3(.12,.09,.062),a.r)*(.5+.8*a.b); float mud=smoothstep(.45,.65,b.r+(c.r-.5)*.4); col=mix(col,vec3(.07,.05,.033),mud*.8); rough=.4+.4*(c.b-.5); hgt=a.g*.005+c.g*.002+mud*c.r*.005;`,
    cloth: `vec4 a=tri(q*.7,w), c=tri(q*4.5,w); vec2 v=vL.xz*330.; float wv=.5+.25*(sin(v.x)+sin(v.y*1.02)); col=mix(vec3(.105,.09,.062),vec3(.16,.138,.1),fract(vI*7.3))*(.6+.6*a.r)*(.82+.2*wv); float mud=smoothstep(.42,.64,a.g*.5+a.r*.55+(c.r-.5)*.5); col=mix(col,vec3(.062,.044,.03)*(.6+.8*c.r),mud*.85); rough=mix(.72,.36,mud); hgt=wv*.0007*(1.-mud)+a.g*.012+c.g*.003;`,
    poncho: `vec4 a=tri(q*1.6,w), b=tri(q*6.,w), c=tri(q*19.,w); float wv=0.; float wet=smoothstep(.36,.6,a.r*.6+b.g*.4); col=mix(vec3(.052,.054,.04),vec3(.078,.078,.058),a.r)*(.7+.5*b.r); col*=mix(1.,.5,wet); float mud=smoothstep(.56,.68,b.r*.6+a.g*.42); col=mix(col,vec3(.06,.043,.029),mud*.7); rough=mix(.72,.42,wet)+.2*(c.b-.5); vec4 e=tri(q*vec3(2.6,1.2,2.6)+a.r*.25,w); hgt=e.g*.0034+b.g*.002+c.r*.0005;`,
    skin: `vec4 a=tri(q*4.,w), b=tri(q*17.,w), c=tri(q*70.,w); col=vec3(.34,.2,.145)*(.82+.36*a.r); col=mix(col,vec3(.27,.12,.095),smoothstep(.022,.0,abs(vL.y-.08))*smoothstep(.026,.018,abs(vL.x))*step(.09,vL.z)*.7); float mud=smoothstep(.53,.66,a.g*.5+b.r*.5); col=mix(col,vec3(.07,.05,.036),mud*.75); rough=.36+.25*(b.b-.5)+.2*mud; hgt=c.g*.00022+b.r*.00035;`,
    glove: `vec4 a=tri(q*5.,w), b=tri(q*22.,w), c=tri(q*80.,w); col=mix(vec3(.034,.03,.026),vec3(.06,.052,.042),a.r)*(.7+.6*b.r); float mud=smoothstep(.55,.68,a.g*.5+b.r*.5); col=mix(col,vec3(.07,.051,.036),mud*.7); rough=mix(.75,.5,a.b)+.2*(c.b-.5); hgt=b.g*.0009+c.g*.0003;`,
    white: `vec4 a=tri(q*5.,w), b=tri(q*24.,w); vec2 v=vL.xy*1500.; col=vec3(.66,.64,.58)*(.72+.4*b.r); col=mix(col,vec3(.12,.09,.065),smoothstep(.5,.68,a.g*.5+b.r*.52)*.75); rough=.6; hgt=sin(v.x+vL.z*900.)*sin(v.y)*.00006+b.g*.0005;`,
    shell: `vec4 a=tri(q*6.,w), b=tri(q*30.,w), c=tri(q*90.,w); col=vec3(.021,.022,.024)*(.8+.5*b.r); float mud=smoothstep(.55,.7,a.g*.5+b.r*.5); col=mix(col,vec3(.075,.054,.038),mud*.6); float dr=smoothstep(.62,.72,b.a); rough=.4+.2*(b.b-.5)+.25*mud; hgt=c.g*.00012+(1.-smoothstep(.0,.2,b.a))*.0007;`,
  }[kind];
  m.onBeforeCompile = (s) => {
    s.uniforms.uNz = U.uNz;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vL,vNw,vNl; varying float vI;').replace(
      '#include <project_vertex>',
      `#include <project_vertex>
 vec4 wp_=vec4(transformed,1.); vL=position; vNl=normal; vec3 nw_=objectNormal; vI=0.;
 #ifdef USE_INSTANCING
 wp_=instanceMatrix*wp_; nw_=mat3(instanceMatrix)*nw_; vI=fract(dot(instanceMatrix[3].xyz,vec3(3.17,1.31,7.77)));
 #endif
 vP=(modelMatrix*wp_).xyz; vNw=normalize(mat3(modelMatrix)*nw_);`,
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNz; varying vec3 vP,vL,vNw,vNl; varying float vI;' + BUMP)
      .replace('#include <color_fragment>', `vec3 q=${kind === 'mud' ? 'vP' : 'vL+vI*5.'}, w=abs(normalize(${kind === 'mud' ? 'vNw' : 'vNl'})), col; w=w*w*w; w/=w.x+w.y+w.z; float rough=.6, metal=0., hgt=0.; ${body} diffuseColor.rgb*=col;`)
      .replace('#include <roughnessmap_fragment>', 'float slope_=length(vec2(dFdx(hgt),dFdy(hgt)))/(length(dFdx(vViewPosition))+length(dFdy(vViewPosition))+1e-6); float roughnessFactor=clamp(rough+min(.45,slope_*.9)*step(.0001,slope_),.09,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>', 'normal=bumpN(normal,-vViewPosition,hgt,faceDirection);');
  };
  return m;
}
