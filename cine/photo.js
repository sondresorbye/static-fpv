// Photographed surfaces (Poly Haven, CC0, branch media/assets) for everything that comes close to the lens.
// surf(kind, U, o) is called as the one in glsl.js. The pictures must be loaded first: await photos
import * as T from 'three';
import { surf as plain } from './glsl.js';
const SETS = ['brown_mud_02', 'brown_mud_rocks_01', 'excavated_soil_wall', 'green_metal_rust', 'rusty_metal_02', 'metal_plate_02', 'raw_plank_wall'];
const SHINE = new URLSearchParams(location.search).get('shot') === '2' ? '.14+.8*smoothstep(.70,.80' : '.30+.7*smoothstep(.56,.74'; // seen at speed: a little more shine, so the ground is felt to move
const MUD = ['2', '7'].includes(new URLSearchParams(location.search).get('shot')); // the shots that see much lit ground from above: no repeat, dark and wet, see ground.js
const blank = () => { const t = new T.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1); t.needsUpdate = true; return t; };
export const PH = Object.fromEntries(SETS.map((n) => [n, { a: { value: blank() }, b: { value: blank() }, h: null, n: 0 }]));
const px = async (url, n) => {
  const i = new Image(); i.src = url; await i.decode();
  const c = new OffscreenCanvas(n, n), g = c.getContext('2d', { willReadFrequently: true });
  g.translate(0, n); g.scale(1, -1); g.drawImage(i, 0, 0, n, n); // the first row is the lowest
  return g.getImageData(0, 0, n, n).data;
};
// two pictures of each: colour + height, and slope x, slope y, roughness, shade
export const photos = Promise.all(SETS.map(async (n) => {
  const s = 1024 * (/mud|soil/.test(n) ? 2 : 1), P = await Promise.all(['diff', 'disp', 'nor_gl', 'rough', 'ao'].map((k) => px(`/assets/textures/${n}/${n}_${k}_2k.jpg`, s).catch(() => null)));
  const [d, h, m, r, o] = P, A = new Uint8Array(s * s * 4), B = new Uint8Array(s * s * 4), H = new Uint8Array(s * s);
  if (!d || !h || !m || !r) throw new Error('no picture of ' + n);
  for (let i = 0; i < A.length; i += 4) { A[i] = d[i]; A[i + 1] = d[i + 1]; A[i + 2] = d[i + 2]; A[i + 3] = H[i >> 2] = h[i]; B[i] = m[i]; B[i + 1] = m[i + 1]; B[i + 2] = r[i]; B[i + 3] = o ? o[i] : 255; }
  const tx = (D, cs) => { const t = new T.DataTexture(D, s, s); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 1; t.colorSpace = cs; t.needsUpdate = true; return t; };
  Object.assign(PH[n], { h: H, n: s }); PH[n].a.value = tx(A, T.SRGBColorSpace); PH[n].b.value = tx(B, T.NoColorSpace);
}));
// the height in a picture, 0 to 1, for shaping what is modelled. size: metres the picture covers
export const hp = (n, u, v, size) => {
  const p = PH[n]; if (!p.h) return 0.5;
  const s = p.n, X = (((u / size) % 1) + 1) % 1 * s, Y = (((v / size) % 1) + 1) % 1 * s, i = X | 0, j = Y | 0, f = X - i, g = Y - j, G = (a, b) => p.h[(b % s) * s + (a % s)];
  return ((G(i, j) * (1 - f) + G(i + 1, j) * f) * (1 - g) + (G(i, j + 1) * (1 - f) + G(i + 1, j + 1) * f) * g) / 255;
};
// which pictures, how many metres each covers, and what is made of them. ca/cb/cc: colour and height, na/nb/nc: slope, rough, shade
const CLOTH = (c, rough, mud, fine, bump) => `
 vec4 a=tri(q*1.3,w), b=tri(q*5.,w), d=tri(q*19.,w); vec2 v=(w.y>.5?vL.xz:w.x>.5?vL.zy:vL.xy)*${fine}; vec2 fw=fwidth(v); float fade=1.-smoothstep(.35,1.1,max(fw.x,fw.y)), wv=.5+.5*fade*sin(v.x+v.y)*sin(v.x-v.y);
 float up=clamp(vNw.y,0.,1.), soak=smoothstep(.52,.78,a.r*.55+b.r*.25+up*.30), dirt=${mud}*smoothstep(.50,.68,a.g*.4+b.r*.35+(ca.a-.5)*.5+.22+.25*smoothstep(.55,.1,vP.y+1.6));
 col=${c}*(.70+.5*b.r)*(.50+.52*wv)*(.85+.3*d.r); col*=mix(1.,.50,soak); col=mix(col,ca.rgb*vec3(.33,.29,.25)*mix(.5,1.,na.a),dirt);
 off=oa*dirt*.8; float bead=smoothstep(.24,.09,tri(q*27.,w).a)*up; spc=mix(.09,.36,soak*soak)*mix(1.,.4,dirt)+bead*.3; rough=mix(.92,.50,soak*soak)+.18*(d.b-.5); rough=mix(rough,.2,bead); hgt=(wv*.00034+d.b*.00035+b.g*.0009)*${bump}+bead*.0004+dirt*ca.a*.002;`;
const KIND = {
  mud: { t: [['brown_mud_rocks_01', 1.7], ['brown_mud_02', 0.9], ['excavated_soil_wall', 1.6]], world: 1, body: `
 float big=tri(q*.23,w).r, k=smoothstep(.40,.60,tri(q*.71,w).r+(ca.a-cb.a)*.35), wall=max(smoothstep(.62,.38,abs(vNw.y))*smoothstep(.42,.05,vP.y),smoothstep(-.12,-.25,vP.y)*smoothstep(.95,.8,vNw.y));
 vec4 c=mix(ca,cb,k), n=mix(na,nb,k); c=mix(c,cc,wall); n=mix(n,nc,wall); off=mix(mix(oa,ob,k),oc*1.2,wall)*1.25;
 float wet=clamp(smoothstep(.20,-.02,vP.y+(c.a-.5)*.10)*(1.-wall)+.45*smoothstep(.42,.62,big)+.25,0.,1.);
 col=c.rgb*mix(vec3(.62,.56,.50),vec3(.30,.265,.235),wet)*mix(.55,1.,n.a)*(.45+.95*c.a); col*=mix(1.,.62,wall); col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,mix(.48,.50,wall));
 rough=mix(.74,.36,wet*(1.-.35*c.a))+.18*(n.b-.5)+wall*.12; amt=mix(1.,.72,wet); spc=mix(.30,1.,wet*smoothstep(.62,.36,c.a))*(1.-.7*wall);` },
  paint: { t: [['green_metal_rust', 0.9], ['brown_mud_02', 0.62], ['rusty_metal_02', 0.7]], body: `
 vec4 a=tri(q*.41,w), b=tri(q*2.3,w); float low=max(smoothstep(1.45,.5,vL.y+LIFT)*(1.-.62*smoothstep(-.05,-.4,vNw.y)),smoothstep(-.35,-.8,vNw.y)*.36), up=clamp(vNw.y,0.,1.), side=1.-abs(vNw.y);
 vec3 grn=vec3(.050,.056,.038)*(.55+1.1*dot(ca.rgb,vec3(.4,.5,.1))*2.2); col=mix(grn,grn*vec3(1.25,1.15,1.),smoothstep(.45,.6,a.r));
 float chip=smoothstep(.70,.80,b.g*.5+a.g*.3+cc.a*.25); col=mix(col,cc.rgb*vec3(.20,.17,.15),chip); metal=chip*.35;
 float st=texture2D(uNz,vec2(dot(q.xz,vec2(1.7,1.9)),q.y*.10+.3)).r, s2=texture2D(uNz,vec2(dot(q.xz,vec2(5.1,4.7)),q.y*.21)).r; float run=smoothstep(.40,.66,st*.6+s2*.4)*side;
 col=mix(col,col*.36+vec3(.010,.0065,.0035),run*.85); col=mix(col,vec3(.034,.018,.010),smoothstep(.64,.78,s2*.55+b.g*.5)*side*.5);
 float mud=clamp(low*.62+(a.r-.42)*1.5*low+up*.42*smoothstep(.42,.6,a.r)+run*.24*low,0.,1.); mud=smoothstep(.32,.50,mud+(cb.a-.5)*.42);
 col=mix(col,cb.rgb*vec3(.42,.36,.31)*mix(.35,1.,nb.a)*(.35+1.2*cb.a),mud); off=mix(oa*.45+oc*chip*.6,ob*1.3,mud); spc=mix(.30,.16+.5*smoothstep(.55,.3,cb.a),mud);
 float bead=smoothstep(.20,.07,tri(q*9.,w).a)*(1.-mud); rough=mix(.50+.30*(na.b-.5)-.16*run,.46+.3*(nb.b-.5),mud)-.16*bead; hgt=mud*cb.a*.004;` },
  rubber: { t: [['metal_plate_02', 0.8], ['brown_mud_02', 0.55]], body: `
 vec4 a=tri(q*.6,w), b=tri(q*3.1,w); float low=smoothstep(1.15,.62,vL.y), st=texture2D(uNz,vec2(dot(q.xz,vec2(2.3,2.1)),q.y*.12)).r;
 col=vec3(.017,.017,.018)*(.6+.9*b.r); float mud=smoothstep(.36,.54,a.r*.55+low*.42+(st-.45)*.8+(cb.a-.5)*.36); col=mix(col,cb.rgb*vec3(.38,.33,.28)*mix(.5,1.,nb.a),mud); col*=mix(1.,.55,smoothstep(.45,.62,st));
 off=mix(oa*.35,ob*1.3,mud); spc=mix(1.,.16+.5*smoothstep(.55,.3,cb.a),mud); rough=mix(.50,.44,mud)+.3*(b.b-.5); hgt=mud*cb.a*.004+b.g*.0006;` },
  steel: { t: [['rusty_metal_02', 0.6], ['brown_mud_02', 0.5]], body: `
 vec4 a=tri(q*1.1,w), b=tri(q*4.,w); float mud=smoothstep(.28,.48,a.r+(cb.a-.5)*.5+.04); col=mix(ca.rgb*vec3(.17,.15,.135)*(.6+.8*b.r),cb.rgb*vec3(.36,.31,.27)*mix(.45,1.,nb.a),mud); metal=.35*(1.-mud); off=mix(oa*.8,ob*1.4,mud); rough=mix(.42,.46,mud)+.26*(b.b-.5); hgt=mud*cb.a*.007;` },
  track: { t: [['rusty_metal_02', 0.5], ['brown_mud_rocks_01', 0.7]], body: `
 vec4 a=tri(q*1.6,w), b=tri(q*5.,w); float worn=smoothstep(.012,.03,vL.y)*smoothstep(.35,.6,b.r), mud=smoothstep(.47,.62,a.r+(cb.a-.5)*.55-worn*.25);
 col=mix(mix(mix(vec3(dot(ca.rgb,vec3(.33))),ca.rgb,.28)*vec3(.125,.128,.132),vec3(.17,.172,.175),worn*.8),cb.rgb*vec3(.38,.33,.28)*mix(.45,1.,nb.a),mud); metal=mix(.4,.8,worn)*(1.-mud); off=mix(oa*.7,ob*1.5,mud); rough=mix(.42,.44,mud)+.22*(b.b-.5); hgt=mud*cb.a*.010;` },
  // mud that hangs on what moves: its place follows the thing, not the world
  cake: { t: [['brown_mud_02', 0.45], ['brown_mud_rocks_01', 0.6]], body: `
 float k=smoothstep(.4,.6,tri(q*1.3,w).r); vec4 c=mix(ca,cb,k), n=mix(na,nb,k); col=c.rgb*vec3(.38,.33,.28)*mix(.4,1.,n.a)*(.5+.9*c.a); off=mix(oa,ob,k)*1.5; spc=.22+.6*smoothstep(.55,.3,c.a); rough=.40+.3*(n.b-.5); hgt=c.a*.006;` },
  // sacking: coarse threads, soaked dark, dirt where the rain has carried it
  cloth: { t: [['brown_mud_02', 0.6]], body: `
 vec4 a=tri(q*.7,w), b=tri(q*3.3,w), d=tri(q*9.,w); vec2 v=(w.y>.5?vL.xz:vL.xy)*420.; vec2 fw=fwidth(v); float fade=1.-smoothstep(.8,2.4,max(fw.x,fw.y)), wv=.5+.5*fade*sin(v.x+b.r*2.)*sin(v.y+b.g*2.);
 float soak=smoothstep(.35,.62,a.r*.7+b.r*.3+.12*(1.-abs(vNw.y))), mud=smoothstep(.40,.60,a.g*.45+a.r*.5+(ca.a-.5)*.5+.06*smoothstep(.0,-.05,vL.y));
 col=mix(vec3(.092,.080,.058),vec3(.125,.110,.082),fract(vI*7.3))*(.55+.7*b.r)*(.72+.45*wv)*(.8+.4*d.b); col*=mix(1.,.45,soak); col=mix(col,ca.rgb*vec3(.33,.29,.25)*mix(.5,1.,na.a),mud*.9);
 off=oa*mix(.25,1.1,mud); spc=mix(.35,.55,soak)*mix(1.,.5,mud); rough=mix(.80,.50,soak)+.2*(d.b-.5); hgt=wv*.0009*(1.-mud)+mud*ca.a*.003+b.g*.0025;` },
  // her clothes: thick wet cloth, dark where the water stands in it, with drops on what is turned up
  poncho: { t: [['brown_mud_02', 0.5]], body: CLOTH('vec3(.040,.043,.038)', '.66', '.38', '2600.', '1.') },
  web: { t: [['brown_mud_02', 0.5]], body: CLOTH('vec3(.024,.024,.023)', '.70', '.30', '3400.', '1.') },
  scarf: { t: [['brown_mud_02', 0.5]], body: CLOTH('vec3(.050,.046,.040)', '.85', '.0', '1500.', '.8') },
  white: { t: [['brown_mud_02', 0.35]], body: CLOTH('vec3(.62,.60,.54)', '.78', '.10', '2200.', '.6') },
  glove: { t: [['brown_mud_02', 0.3]], body: CLOTH('vec3(.030,.028,.025)', '.52', '.35', '4200.', '1.') },
  strap: { t: [['brown_mud_02', 0.4]], body: CLOTH('vec3(.105,.104,.10)', '.72', '.2', '3000.', '1.') },
  knit: { t: [['brown_mud_02', 0.4]], body: CLOTH('vec3(.022,.022,.023)', '.90', '.0', '1700.', '.8') },
  foam: { t: [['brown_mud_02', 0.5]], body: 'vec4 b=tri(q*22.,w); col=vec3(.014)*(.6+.8*b.r); rough=.95; spc=.4; hgt=b.b*.0006;' },
  shell: { t: [['metal_plate_02', 0.35], ['brown_mud_02', 0.3]], body: `vec4 a=tri(q*3.,w), b=tri(q*14.,w), c=tri(q*31.,w); float mud=.55*smoothstep(.62,.85,a.r+(cb.a-.5)*.4), bead=smoothstep(.26,.10,c.a)*(1.-mud); col=mix(vec3(.018,.019,.021)*(.8+.5*b.r),cb.rgb*vec3(.33,.29,.25),mud*.7); col=mix(col,vec3(.10),smoothstep(.80,.9,b.g)*.12); rough=mix(.42+.2*(b.b-.5),.5,mud); rough=mix(rough,.18,bead); hgt=bead*.0005+c.b*.00006;` },
  pin: { t: [['metal_plate_02', 0.1]], body: 'vec4 b=tri(q*30.,w); col=vec3(.10,.10,.105)*(.8+.4*b.r); rough=.38+.2*(b.b-.5);' },
  skin: { t: [['brown_mud_02', 0.25]], body: `vec4 a=tri(q*4.,w), b=tri(q*17.,w), c=tri(q*60.,w); float lip=smoothstep(.024,.019,abs(vL.x))*smoothstep(.0135,.008,abs(vL.y-.080))*step(.085,vL.z), dirt=smoothstep(.45,.72,a.r+(b.r-.5)*.5);
 col=mix(vec3(.128,.092,.076),vec3(.150,.080,.066),smoothstep(.35,.65,a.g)*.8); col=mix(col,vec3(.13,.056,.050),lip*.75); col*=(.70+.5*b.b)*(.80+.4*c.r); col=mix(col,vec3(.085,.062,.045),dirt*.62); float bead=smoothstep(.22,.08,tri(q*24.,w).a)*clamp(vNw.y*1.5+.2,0.,1.)*step(.018,abs(vL.x)); float run=smoothstep(.56,.70,texture2D(uNz,vec2((vL.x+vL.z)*9.,vL.y*1.1)).r); bead=max(bead,smoothstep(.27,.12,tri(q*31.,w).a)*.8); rough=mix(.40+.3*(c.b-.5)-.1*lip-.16*run,.12,bead); spc=.95; hgt=c.g*.00026+b.g*.0003+bead*.0005+run*.0002;` },
  // round posts: wet bark in long cracks, the sawn end with its rings, split and dirty
  post: { t: [['raw_plank_wall', 0.5], ['brown_mud_02', 0.6]], body: `
 float an=atan(vL.x,vL.z), rr=length(vL.xz)/.058, top=smoothstep(.7,.9,abs(vNl.y)); vec4 a=texture2D(uNz,vec2(an*.42+vI*.13,vL.y*.33+vI*.37)), b=texture2D(uNz,vec2(an*1.6+vI*.3,vL.y*1.3)), d=tri(q*9.,w); float crack=smoothstep(.52,.36,a.r*.6+b.g*.4);
 float ring=.5+.5*sin(rr*46.+4.*a.g+3.*sin(an*2.+vI)), sp=smoothstep(.10,.0,abs(sin(an*1.5+vI*6.+rr*.7)))*smoothstep(.1,.6,rr);
 vec3 bark=mix(vec3(.052,.043,.034),vec3(.020,.017,.014),crack)*(.6+.8*d.r); vec3 end=mix(vec3(.092,.072,.050),vec3(.050,.037,.025),ring*.75)*(.6+.6*d.b); end*=1.-.8*sp; end=mix(end,vec3(.03,.024,.018),smoothstep(.82,.95,rr)); col=mix(bark,end,top);
 float mud=smoothstep(.46,.62,d.g*.4+a.b*.6+(cb.a-.5)*.4); col=mix(col,cb.rgb*vec3(.30,.26,.22),mud*mix(.7,.55,top)); off=ob*mud*.8; rough=mix(.62,.46,mud)+.2*(d.b-.5); spc=.5; hgt=(1.-crack)*.006*(1.-top)+ring*.0006*top-sp*.003*top+d.g*.0012;` },
  wood: { t: [['raw_plank_wall', 1.3], ['brown_mud_02', 0.6]], body: `
 vec4 b=tri(q*.6,w), e=tri(q*3.,w); float mud=smoothstep(.42,.60,b.r+(cb.a-.5)*.4+smoothstep(-.6,-1.5,vP.y)*.2); col=ca.rgb*vec3(.21,.195,.175)*(.55+.8*e.r); col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,.42); col=mix(col,cb.rgb*vec3(.33,.29,.25),mud*.85); off=mix(oa,ob,mud)*1.1; rough=mix(.44,.40,mud)+.25*(e.b-.5); hgt=mud*cb.a*.003;` },
};
export function surf(kind, U, o = {}) {
  const lift = o.lift || 0; delete o.lift; const K = KIND[kind]; if (!K) return plain(kind, U, o);
  const m = new T.MeshPhysicalMaterial({ color: 0xffffff, specularIntensity: { paint: 0.4, rubber: 0.55, wood: 0.6 }[kind] ?? 0.85, ...o }), L = ['a', 'b', 'c'];
  m.customProgramCacheKey = () => 'photo' + kind + lift;
  m.onBeforeCompile = (s) => {
    s.uniforms.uNz = U.uNz; K.t.forEach(([n], i) => { s.uniforms['pA' + i] = PH[n].a; s.uniforms['pB' + i] = PH[n].b; });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vL,vNw,vNl,vX,vY,vZ; varying float vI;').replace('#include <project_vertex>', `#include <project_vertex>
 vec4 wp_=vec4(transformed,1.); vL=position; vNl=normal; vec3 nw_=objectNormal; vI=0.; mat3 fr_=mat3(1.);
 #ifdef USE_INSTANCING
 wp_=instanceMatrix*wp_; nw_=mat3(instanceMatrix)*nw_; vI=fract(dot(instanceMatrix[3].xyz,vec3(3.17,1.31,7.77))); fr_=mat3(normalize(instanceMatrix[0].xyz),normalize(instanceMatrix[1].xyz),normalize(instanceMatrix[2].xyz));
 #endif
 vP=(modelMatrix*wp_).xyz; vNw=normalize(mat3(modelMatrix)*nw_); ${K.world ? 'fr_=mat3(viewMatrix);' : 'fr_=mat3(modelViewMatrix)*fr_;'} vX=fr_[0]; vY=fr_[1]; vZ=fr_[2];`);
    const read = K.t.map(([, z], i) => `vec4 c${L[i]},n${L[i]}; vec3 o${L[i]}; look(pA${i},pB${i},q*${(1 / z).toFixed(4)}+${(i * 0.37).toFixed(2)},${(1 / z).toFixed(4)},w,c${L[i]},n${L[i]},o${L[i]});`).join('\n');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uNz,${K.t.map((_, i) => `pA${i},pB${i}`).join(',')}; varying vec3 vP,vL,vNw,vNl,vX,vY,vZ; varying float vI;
vec3 bumpN(vec3 N, vec3 P, float h, float fd){ vec3 sx=dFdx(P), sy=dFdy(P), r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1)*fd; vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*N-g); }
vec3 gx,gy; // how fast the place changes from pixel to pixel; asked once, so that a read can be left out
vec4 tri(vec3 p, vec3 w){ return w.x>=w.y&&w.x>=w.z?texture2D(uNz,p.zy):w.y>=w.z?texture2D(uNz,p.xz):texture2D(uNz,p.xy); }
void look(sampler2D A, sampler2D B, vec3 p, float k, vec3 w, out vec4 c, out vec4 n, out vec3 o){ c=n=vec4(0.); o=vec3(0.); vec3 u=gx*k, v=gy*k;
 if(w.x>.03){ c+=texture2D(A,p.zy)*w.x; vec4 x=texture2D(B,p.zy); n+=x*w.x; x.xy=(x.xy*2.-1.)*w.x; o.zy+=x.xy; }
 if(w.y>.03){ c+=texture2D(A,p.xz)*w.y; vec4 x=texture2D(B,p.xz); n+=x*w.y; x.xy=(x.xy*2.-1.)*w.y; o.xz+=x.xy; }
 if(w.z>.03){ c+=texture2D(A,p.xy)*w.z; vec4 x=texture2D(B,p.xy); n+=x*w.z; x.xy=(x.xy*2.-1.)*w.z; o.xy+=x.xy; } }
#define LIFT ${lift.toFixed(2)}
vec3 off=vec3(0.); float amt=1.,hgt=0.,spc=1.;`)
      .replace('#include <color_fragment>', `vec3 q=${K.world ? 'vP' : 'vL+floor(vI*31.)*.37'}, w=abs(normalize(${K.world ? 'vNw' : 'vNl'})), col=vec3(.1); w=w*w*w*w; w*=w; w/=w.x+w.y+w.z; w*=step(.03,w); w/=w.x+w.y+w.z; ${MUD && kind === 'mud' ? 'q.xz=mat2(.83,.56,-.56,.83)*q.xz+5.*(texture2D(uNz,q.xz*.013).rg-.5)+1.3*(texture2D(uNz,q.zx*.05).rg-.5);' : ''} gx=dFdx(q); gy=dFdy(q); float rough=.6, metal=0.; ${read}\n ${K.body} ${MUD && kind === 'mud' ? 'col*=vec3(.42,.35,.28); rough=max(rough,.45); spc*=' + SHINE + ',texture2D(uNz,vP.xz*.09+.4).r)*wet;' : ''} diffuseColor.rgb*=col;`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=spc; material.specularF90*=spc;' + (MUD && kind === 'mud' ? ' material.specularColorBlended*=spc;' : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rough,.16,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;')
      // where the slopes are finer than the picture can show, the shine is spread out and does not glitter
      .replace('#include <normal_fragment_maps>', `normal=normalize(normal+(vX*off.x+vY*off.y+vZ*off.z)*amt); normal=bumpN(normal,-vViewPosition,hgt,1.); { vec3 dx=dFdx(normal), dy=dFdy(normal); float v=min(.45,1.1*(dot(dx,dx)+dot(dy,dy))); roughnessFactor=min(1.,sqrt(sqrt(pow(roughnessFactor,4.)+v))); }`);
  };
  if (kind === 'paint' && !lift) m.userData = { hi: surf('paint', U, { ...o, lift: 1.5 }), cake: surf('cake', U) }; // for the turret, and for lumps of mud
  return m;
}
