// Test A: one shot, drawn picture by picture with nothing held back. Every picture is the mean of many part-pictures, each with its own
// moment, its own place in the lens and its own place in the lamp: motion blur, depth of field and soft shadows come by themselves.
import { burst } from './burst.js';
import * as T from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { clamp, lerp, smooth, rng, noise } from '../src/util.js';
import { Soldiers } from '../src/soldier.js';
import { droneModel, droneMaterial, paintMaterial } from '../src/drone3d.js';
import { STD } from '../src/parts.js';
import { FRAMES } from '../src/quad.js';
import { buildTank, CONTACT, TRACK } from './tank.js';
import { H, TX, groundMesh, trench, seat } from './ground.js';
import { film } from './film.js';
import { close } from './close.js';
import { noiseTex, noise3 } from './glsl.js';
import { surf } from './photo.js';

const Q = new URLSearchParams(location.search), num = (k, d) => +(Q.get(k) ?? d);
const W = num('w', 1920), HH = Math.round((W * 804) / 1920 / 2) * 2, FPS = 24, LEN = 7.5, SLAM = 4, OFF = 1.94, POP = 3.06; // shot 1 has its own clock: it is OFF behind the film. At POP the flare opens and the music falls in
const cup = new T.Group();
const r = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
r.setSize(W, HH);
r.shadowMap.enabled = true;
r.shadowMap.type = T.BasicShadowMap; // the many part-pictures make it soft
r.toneMapping = T.NoToneMapping;
r.autoClear = true;
document.body.appendChild(r.domElement);
const V3 = (x, y, z) => new T.Vector3(x, y, z), rnd = rng(77);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, W / HH, 0.06, 400);
const U = { uNz: { value: noiseTex(num('tex', 512)) }, uN3: { value: noise3() }, uT: { value: 0 }, uFl: { value: V3(0, 1, 0) }, uFc: { value: new T.Color() }, uFp: { value: V3(0, 0, 0) }, uSp: { value: V3(0, 0, 0) }, uSc: { value: new T.Color() }, uSky: { value: 0 }, uHor: { value: 0 } };

// --- the times. Everything that happens is set here
const SHELL = { t: 4.95, p: V3(-2.3, 0.2, -11) }, DRONE = 5.95;
const flareUp = (t) => smooth(0.35, 1.5, t);
const flarePos = (t) => { const u = clamp((t - POP + 1.15) / 1.15, 0, 1), e = 1 - (1 - u) * (1 - u); return V3(lerp(-52, 2, clamp(t / LEN, 0, 1)) + Math.sin(t * 2.1) * 2.2, 3 + e * 37 - Math.max(0, t - POP) * 1.25, -104 + Math.cos(t * 1.7) * 1.5); };
const flick = (t) => 0.9 + 0.16 * (noise(t * 17, 3) - 0.5) + 0.12 * Math.sin(t * 31);
const flareI = (t) => (t < POP ? 0.13 + 0.03 * Math.sin(t * 1.7) : (0.13 + 0.87 * smooth(POP, POP + 0.09, t) + 0.5 * Math.exp(-(t - POP) * 5)) * flick(t));
const boomI = (t) => { const u = t - SHELL.t; return u < 0 ? 0 : (u < 0.02 ? u / 0.02 : Math.exp(-(u - 0.02) * 9) * 0.94 + 0.09 * Math.exp(-u * 1.6)); };

// --- sky
const sky = new T.Mesh(new T.SphereGeometry(350, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: U,
  vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 vD; uniform sampler2D uNz; uniform vec3 uFl,uFc; uniform float uSky,uHor,uT; void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec2 p=d.xz/(y+.16);
 float c=texture2D(uNz,p*.045+uT*.0006).r*.6+texture2D(uNz,p*.13).r*.4; c=smoothstep(.34,.72,c); vec3 b=mix(vec3(.0052,.0072,.0105),vec3(.0017,.0026,.0046),smoothstep(0.,.6,y))*(.5+1.1*c);
 float m=max(dot(d,uFl),0.); b+=uFc*(.012*pow(m,6.)+.028*pow(m,40.))*(.35+c)*exp(-y*1.2);
 b+=vec3(1.,.42,.16)*uHor*exp(-y*13.)*exp(-pow((d.x+.35)*3.4,2.))*(.4+c)*step(0.,-d.z); b+=vec3(.012,.005,.002)*exp(-y*16.)*(.5+c); gl_FragColor=vec4(b,1.); }` }));
sky.frustumCulled = false;
scene.add(sky);
// --- lights
const flare = new T.DirectionalLight(0xffffff, 1), boom = new T.SpotLight(0xffffff, 1, 0, 1.32, 0.2, 2), fill = new T.HemisphereLight(0x24344c, 0x0a0806, 0.55);
flare.castShadow = boom.castShadow = true;
flare.shadow.mapSize.set(4096, 4096);
Object.assign(flare.shadow.camera, { left: -13, right: 15, top: 16, bottom: -9, near: 5, far: 190 });
flare.shadow.bias = -0.0006; flare.shadow.normalBias = 0.012;
boom.shadow.mapSize.set(1536, 1536); boom.shadow.camera.near = 0.6; boom.shadow.camera.far = 60; boom.shadow.bias = -0.002;
const head = new T.SpotLight(0xffd9a0, 0, 60, 0.32, 0.7, 1.6);
scene.add(flare, flare.target, boom, boom.target, fill, head, head.target);
// a lamp down in the trench, and a little light back from our side, so that what is black is not empty
const lantern = new T.PointLight(0xffa862, 5, 0, 2); lantern.position.set(-2.6, -0.45, -2.5);
const back = new T.DirectionalLight(0x8fa6c8, 0.2); back.position.set(-6, 1.8, 4.2);
const low = new T.SpotLight(0xffe2c6, 0, 0, 0.42, 0.75, 2); low.position.set(-2.3, 0.75, 1.7); low.target.position.set(1.7, 1.25, -3.4); scene.add(low, low.target); // a fire in the trench on our side: the nose and the belly can be read as it tips over
scene.add(lantern, back, back.target);

// --- things
const M = Object.fromEntries(['mud', 'paint', 'rubber', 'steel', 'track', 'wood', 'cloth', 'poncho', 'skin', 'glove', 'white', 'shell', 'scarf', 'web', 'knit', 'strap', 'post'].map((k) => [k, surf(k, U)]));
M.rubber.side = T.DoubleSide;
M.glass = new T.MeshPhysicalMaterial({ color: 0x050608, roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.05 }); M.eye = new T.MeshPhysicalMaterial({ color: 0x6b625a, roughness: 0.08, clearcoat: 1 }); M.hair = new T.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.7 }); M.screen = new T.MeshBasicMaterial({ color: new T.Color(0.25, 0.5, 0.9) });
M.lamp = new T.MeshBasicMaterial({ color: new T.Color(26, 19, 11) });
const NR = num('shot', 1);
scene.add(groundMesh(M.mud, num('fine', 1), NR === 1 ? 0 : -16));
const { clod } = trench(scene, M);
const tank = buildTank(M, rng(3));
scene.add(tank.g);
const more = [[-16.2, -44, 2.6, 0.02], [13.5, -52, 3, -0.05], [-3, -78, 3, 0.02], [30, -84, 3, -0.15], [-38.5, -72, 3, 0.02]].map(([x, z, v, yaw]) => { const g = tank.far(); g.rotation.y = yaw; scene.add(g); return { g, x, z, v, yaw }; });

// how the tank moves: a stiff body on springs, over the ground that is really there
const PATH = (() => {
  const dt = 1 / 480, out = [], G = (z) => (H(TX - TRACK.x, z) + H(TX + TRACK.x, z)) / 2, tab = [];
  for (let z = -45; z < 25; z += 0.02) tab.push(G(z));
  const gh = (z) => { const k = (z + 45) / 0.02, a = clamp(k | 0, 0, tab.length - 2); return lerp(tab[a], tab[a + 1], k - a); };
  const pts = [...CONTACT, ...[-2.4, -1.2, 0, 1.2, 2.4].map((z) => [z, 0.45]), [3.3, 0.9]];
  let z = -44, y = gh(z) + 0.05, p = 0, vy = 0, w = 0, s = 0, hit = 0, last = 0;
  for (let i = 0; i < 17 / dt; i++) {
    const t = i * dt, sp = 6.8 - 3.5 * smooth(-14, -8.5, z) + 0.5 * smooth(-3, 2, z);
    let a = -9.81, q = 0; const c = Math.cos(p), n = Math.sin(p);
    for (const [lz, ly] of pts) {
      const wz = z + lz * c - ly * n, wy = y + lz * n + ly * c, pen = gh(wz) - wy;
      if (pen <= 0) continue;
      const f = Math.max(0, Math.min(pen, 0.4) * 52 - (vy + w * (wz - z)) * 2.6);
      a += f; q += (f * (wz - z)) / 4.4;
    }
    vy += a * dt; w += q * dt; w *= 1 - 0.5 * dt;
    y += vy * dt; p += w * dt; z += sp * c * dt; s += sp * dt;
    if (z > -8 && z < 2 && last - w > hit) { hit = last - w; out.hit = t; }
    if (i % 24 === 0) last = w;
    out.push([z, y, p, s, t, w]);
  }
  out.at = (t) => { const k = clamp((t - SLAM + out.slam) / dt, 0, out.length - 2), a = k | 0, f = k - a; return [0, 1, 2, 3].map((j) => lerp(out[a][j], out[a + 1][j], f)); };
  // the slam: the nose turns down fastest just before it
  let b = 0; for (const o of out) if (o[0] > -7.5 && o[0] < -0.5 && -o[5] > b) (b = -o[5]), (out.slam = o[4]);
  out.slam += 0.16;
  return out;
})();

// --- people. The figures of the game. Ours, never more than six at once
const men = [], man = (o) => { men.push({ alive: true, own: true, s: 'charge', pose: 'run', y: 0, burst: 0, ...o }); };
const soldiers = new Soldiers(scene, { height: H });
// ours have green light tape on helmet and arms, like the lamp: green is us. The white band is only hers
for (const o of soldiers.mesh) { const was = o.material.onBeforeCompile; o.material.onBeforeCompile = (s, r) => { was.call(o.material, s, r); const n = s.vertexShader.length; s.vertexShader = s.vertexShader.replace(/vS=vec4\(mt==(\d+)\?/, 'vS=vec4(mt==$1?3.+'); if (s.vertexShader.length === n) console.log('no band'); s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb*=cc;', 'if(vS.x>2.9&&vOwn>.5) cc=vec3(.045,.12,.06); if(vS.x>2.9&&vOwn<.5) cc=vec3(.1,.085,.06); diffuseColor.rgb*=cc;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if(vS.x>2.9&&vOwn>.5) totalEmissiveRadiance+=vec3(.004,.024,.009)*' + (NR > 1 ? '1.' : '.12') + ';'); }; o.material.customProgramCacheKey = () => 'band' + o.id; }
const line = (pts) => (t) => { let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++; const [a, b] = [pts[i], pts[i + 1]], u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1.6); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; };
const RUN = [ // each has a lane of his own, clear of the tank, of the one who fires, and of the wire
  line([[0, 4.6, -5.0], [4, -9.0, -4.7], [7, -19, -5]]),
  line([[0, 7.2, -4.9], [4.4, -7.0, -4.45], [7, -16, -5]]),
  line([[0, -4.6, -17], [3.6, -5.7, -5.7], [7, -13, -5.7]]),
  line([[0, -5.4, -21], [2.4, -6.95, -11.5], [4.1, -7.9, -4.7], [7, -15.6, -4.5]]),
  line([[0, 2.2, -24], [3.7, 1.05, -8.4], [4.45, 0.7, -5.75], [7.5, -10, -5.6]]),
];
// the two that kneel where it comes: they see it, and throw themselves aside, one to each side. The left one lies while it goes over, then he is up and runs
const DIVE = [(t) => (t < 3.72 ? [lerp(-0.3, -2.1, smooth(2.12, 2.62, t)), -5.1] : [-2.1 - 4 * Math.pow(t - 3.72, 2) / (t - 3.72 + 0.35), -5.75]), (t) => [lerp(5.75, 7.5, smooth(2.25, 2.75, t)), -4.9]], DIVEP = [(t) => (t < 2.1 ? 'kneel' : t < 2.42 ? 'run' : t < 3.6 ? 'prone' : 'run'), (t) => (t < 2.23 ? 'kneel' : t < 2.55 ? 'run' : 'prone')];
RUN.forEach((f, i) => man({ f, sp: 4, dive: DIVE[i], diveP: DIVEP[i] }));
man({ x: -3.35, z: -4.64, yaw: Math.PI, pose: 'aim', s: 'aim' }); // stays, and fires
for (let i = 0; i < 9; i++) { const a = [0, i === 1 ? -20 - rnd() : i === 2 ? -11 - rnd() : i === 7 ? 17.6 + rnd() * 0.3 : i === 8 ? 23 + rnd() : -24 + i * 5.2 + rnd() * 3, -40 - rnd() * 14], b = [7, i === 1 ? -20.5 : i === 2 ? -11.6 : i === 7 ? 18 : i === 8 ? 24 : -21 + i * 4.8, -27 - rnd() * 14]; // the nearest way to this one that does not go through a hole
  const even = (d) => { for (let t = 0; t < 8.2; t += 0.1) { const u = t / 7, x = lerp(a[1], b[1], u) + d, z = lerp(a[2], b[2], u); if (Math.abs(H(x, z - 0.3) - H(x, z + 0.3)) > 0.17 || Math.abs(H(x - 0.2, z) - H(x + 0.2, z)) > 0.15) return false; } return true; }; let d = 0; for (let k = 1; k < 30 && !even(d); k++) d = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.22; a[1] += d; b[1] += d; if (i === 2) continue; // no way round the holes for that one
  man({ own: false, f: line([a, b]), pose: 'walk', s: 'walk' }); }
for (const o of soldiers.mesh) o.material.color.setScalar(0.62); // wet cloth

// --- the drone. FPV, four arms, the game's own
const skin = droneMaterial(), dr = (paintMaterial(skin, 'std'), droneModel('strike', FRAMES.strike, STD, skin));
dr.traverse((o) => (o.castShadow = true));
scene.add(dr);

// --- rain, and where it lands
const quad = new T.PlaneGeometry(1, 1);
const drops = (n, vs, fs) => { const g = new T.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = rnd(); g.setAttribute('aR', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m; };
const LIT = `uniform float uT; uniform vec3 uFl,uFc,uSp,uSc; vec3 lit(vec3 p){ vec3 v=normalize(p-cameraPosition), s=uSp-p; float d=dot(s,s); float a=max(dot(v,uFl),0.), b=max(dot(v,normalize(s)),0.); return uFc*(.03+.9*pow(a,14.)+.12*a)+uSc*(.05+.8*pow(b,6.))/(d+4.)+vec3(.0025,.0033,.0045); }`;
U.uLen = { value: 0.02 }; U.uTr = { value: 0 }; U.uPx = { value: 1 / 1168 }; U.uLo = { value: V3(0, 0, 0) }; U.uFo = { value: 5 }; U.uAp = { value: 0 }; U.uRo = { value: V3(0, 0, 0) }; // where in the lens this part-picture is taken from, what is sharp, how wide the lens is
const rain = drops(num('rain', 11000), LIT + `uniform float uLen,uPx,uTr,uFo,uAp; uniform vec3 uLo,uRo; attribute vec4 aR; varying vec3 vC; varying vec2 vQ; void main(){ float far=step(.35,aR.w); vec3 b=mix(vec3(5.,4.,5.),vec3(26.,9.,24.),far), vel=normalize(vec3(-.13,-1.,.09)); float sp=8.2+2.4*fract(aR.w*17.);
 vec3 p=vec3((aR.x-.5)*b.x,mod(aR.y*b.y-uTr*sp,b.y)-.1,1.2-aR.z*b.z); p.xz+=vel.xz/vel.y*(p.y)*1.; p+=uRo; vec3 e=cross(vel,normalize(p-cameraPosition)); e=normalize(e); float d=distance(p,cameraPosition), dz=-(viewMatrix*vec4(p,1.)).z, w=max(.0017,uPx*d*.9)+1.5*uAp*abs(dz-uFo)/uFo; p+=uLo*(1.-dz/uFo);
 vC=lit(p)*(.0017/w)*.26; vQ=position.xy; p+=e*position.x*w+vel*position.y*uLen*sp*(.45+1.1*fract(aR.w*41.)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
  'varying vec3 vC; varying vec2 vQ; void main(){ gl_FragColor=vec4(vC*(1.-abs(vQ.x*2.))*smoothstep(.5,.2,abs(vQ.y)),1.); }');
const splash = drops(2600, LIT + `attribute vec4 aR; varying vec3 vC; varying vec2 vQ; varying float vA; uniform sampler2D uNz; float h1(float n){return fract(sin(n)*43758.5453);} void main(){ float life=.16, k=uT/life+aR.w*7.; float c=floor(k); vA=fract(k); float a=h1(c*1.7+aR.x*91.), b=h1(c*2.3+aR.y*57.); vec3 p=vec3((a-.5)*7.*(.35+b),.035,.75-b*b*2.1); p.y+=.02*aR.z; vC=lit(p)*1.6; vQ=position.xy*2.; float s=.012+.02*aR.z; vec3 rt=normalize(cross(p-cameraPosition,vec3(0.,1.,0.))); p+=rt*position.x*s*2.*(.4+vA)+vec3(0.,1.,0.)*(position.y+.4)*s*1.8; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
  `varying vec3 vC; varying vec2 vQ; varying float vA; void main(){ float o=0.; for(int i=0;i<6;i++){ float f=float(i)/5.*2.-1.; vec2 c=vec2(f*(.25+.65*vA),-.6+ (1.4-f*f*.7)*4.*vA*(1.-vA)*.9); o+=smoothstep(.13,.03,length(vQ-c)); } gl_FragColor=vec4(vC*o*(1.-vA)*.5,1.); }`);
void splash;
// tracers, far out
const trac = drops(26, `uniform float uT,uLen; attribute vec4 aR; varying vec2 vQ; void main(){ float k=uT*.55+aR.x*3., n=floor(k), f=fract(k)*2.6; vec3 a=vec3(-55.+aR.y*30.,1.4+aR.z*1.5,-62.-aR.w*45.), d=normalize(vec3(1.,.05+.05*aR.z,.35*(aR.w-.3))); vec3 p=a+d*f*150.; vec3 e=normalize(cross(d,normalize(p-cameraPosition))); p+=e*position.y*.07+d*position.x*max(1.2,uLen*75.); vQ=position.xy; gl_Position=f>1.?vec4(9.):projectionMatrix*viewMatrix*vec4(p,1.); }`, 'varying vec2 vQ; void main(){ gl_FragColor=vec4(vec3(9.,2.6,.7)*(1.-abs(vQ.y)*2.),1.); }');
void trac;

// --- what flies: clods and water. Each has a birth, a place and a speed, so any moment can be asked for
const bits = [], NB = 7000;
const fly = (t0, p, v, s, wet = 0) => bits.push({ t0, p, v, s, wet, a: rnd() * 6, b: rnd() * 6, w: (rnd() - 0.5) * 24, life: 2.4 });
const gauss = () => rnd() + rnd() + rnd() - 1.5;
for (let t = -0.8; t < 7; t += 0.0062) { // the bands throw it up, all the time
  const [z, y] = PATH.at(t), s = rnd() < 0.5 ? -1 : 1, front = rnd() < 0.35;
  if (z > -9 || rnd() < 0.4) fly(t, V3(TX + s * (TRACK.x + (rnd() - 0.5) * 0.6), y + (front ? 0.75 : 0.25), z + (front ? 3.3 : -3.2)), V3(gauss() * 1.4 + s * 0.6, 1.4 + rnd() * 3, front ? 3.6 + rnd() * 2.2 : -2 - rnd() * 4), 0.003 + Math.pow(rnd(), 6) * 0.014), (bits[bits.length - 1].st = 1);
}
for (let i = 0; i < 3000; i++) { // the edge breaks under the bands as they climb it: earth is pushed out in front, and falls from the nose
  const at = i < 1500, t = at ? POP - 0.04 + rnd() * 0.12 : 2.3 + rnd() * 1.6, [z, y] = PATH.at(t), s = rnd() < 0.62 ? -1 : 1, drop = !at && rnd() < 0.35, big = Math.pow(rnd(), 6);
  const wet = rnd() < 0.86 ? 1 : 0, n0 = bits.length, size = wet ? 0.0011 + rnd() * rnd() * 0.0028 : 0.003 + big * 0.012; // nearly all of it is brown spray
  if (drop) fly(t, V3(TX + (rnd() - 0.5) * 3.2, y + 0.55, z + 3.0), V3(gauss() * 0.3, -0.2, 0.4 * rnd()), size, wet);
  else fly(t, V3(TX + s * (TRACK.x + (rnd() - 0.5) * 0.62), Math.max(H(TX + s * TRACK.x, z + 2.6), y) + 0.05, z + 2.6 + rnd() * 0.7), V3(gauss() * 1.5 + s * 0.4, 0.9 + rnd() * (at ? 4.4 : 2.6), 0.8 + rnd() * (at ? 3.4 : 1.6)), size, wet); bits[n0].st = 1; }
{ const [z] = PATH.at(SLAM); // the nose comes down on our edge
  for (let i = 0; i < 1150; i++) { const s = rnd() < 0.6 ? -1 : 1, w = rnd() < 0.55, a = (rnd() - 0.5) * 2.4, sp = 1.5 + Math.pow(rnd(), 1.6) * 6.5; fly(SLAM + rnd() * 0.07, V3(TX + s * (TRACK.x + (rnd() - 0.5) * 0.7), 0.05, Math.min(0.4, z + 2.5 + rnd() * 1.2)), V3(s * Math.cos(a) * sp * 0.75, 1 + rnd() * 4.6, Math.sin(a) * sp * 0.6 + 1.4), w ? 0.004 + rnd() * 0.006 : 0.006 + Math.pow(rnd(), 4) * 0.05, w ? 1 : 0); } }
for (let i = 0; i < 2400; i++) { const a = rnd() * 6.283, u = Math.pow(rnd(), 0.7), sp = 7 + rnd() * 19, up = 0.35 + 0.65 * u; fly(SHELL.t + rnd() * 0.03, SHELL.p.clone(), V3(Math.cos(a) * sp * Math.sqrt(1 - up * up) + 0.8, sp * up, Math.sin(a) * sp * Math.sqrt(1 - up * up) + 1.6), 0.008 + Math.pow(rnd(), 6) * 0.085); }
const waterM = new T.MeshPhysicalMaterial({ color: 0x3a2d22, roughness: 0.12, transparent: true, opacity: 0.75 });
for (let i = 0; i < 420; i++) { const u = Math.pow(rnd(), 0.5), x = (rnd() - 0.5) * 5, z = rnd() < 0.6 ? -1.25 - rnd() * 0.25 : -3.6 - rnd() * 0.5; fly(-1.2 + u * 4.6, V3(x, H(x, z) + 0.012, z), V3((rnd() - 0.5) * 0.5, 0.25 + rnd() * 0.8 * u, (rnd() - 0.5) * 0.4), 0.004 + rnd() * rnd() * 0.014); } // loose earth that hops
{ const c = new T.Mesh(new T.LatheGeometry([[0, 0], [0.036, 0], [0.038, 0.004], [0.04, 0.085], [0.0375, 0.085], [0.0355, 0.006], [0, 0.006]].map((p) => new T.Vector2(...p)), 40), M.steel), h = new T.Mesh(new T.TorusGeometry(0.024, 0.0035, 8, 24, 3.6), M.steel); h.position.set(0.038, 0.045, 0); h.rotation.z = -1.8; for (const o of [c, h]) (o.castShadow = o.receiveShadow = true), cup.add(o); scene.add(cup); }
const bm = new T.InstancedMesh(clod, M.mud, NB), bw = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), waterM, 4000);
for (const o of [bm, bw]) (o.frustumCulled = false), (o.castShadow = o === bm), scene.add(o);
const mm = new T.Matrix4(), mq = new T.Quaternion(), me = new T.Euler(), mp = V3(0, 0, 0), ms = V3(0, 0, 0), mv = V3(0, 0, 0);
function flyAt(t) {
  let i = 0, j = 0;
  for (const b of bits) {
    const u = t - b.t0; if (u < 0 || u > b.life) continue;
    const k = 0.35, e = (1 - Math.exp(-k * u)) / k; // the air holds it back a little
    mp.set(b.p.x + b.v.x * e, b.p.y + b.v.y * e - 4.9 * u * u * (1 - 0.1 * u), b.p.z + b.v.z * e);
    if (mp.y < -1.7 || (u > 0.15 && mp.y < H(mp.x, mp.z) - b.s)) continue;
    if (b.wet) { if (j >= 4000) continue; mv.set(b.v.x, b.v.y - 9.8 * u, b.v.z); const l = mv.length(); mq.setFromUnitVectors(V3(0, 1, 0), mv.divideScalar(l)); bw.setMatrixAt(j++, mm.compose(mp, mq, ms.set(b.s * 0.8, b.s * (1 + l * (b.st ? 1.1 : 0.35)), b.s * 0.8))); }
    else if (b.st && i < NB) { mv.set(b.v.x, b.v.y - 9.8 * u, b.v.z); const l = mv.length(); mq.setFromUnitVectors(V3(0, 1, 0), mv.divideScalar(l)); bm.setMatrixAt(i++, mm.compose(mp, mq, ms.set(b.s * (0.5 + 0.08 * b.a), b.s * (1.2 + 0.75 * l), b.s * (0.4 + 0.08 * b.b)))); }
    else if (i < NB) bm.setMatrixAt(i++, mm.compose(mp, mq.setFromEuler(me.set(b.a + b.w * u, b.b, b.w * u * 0.7)), ms.set(b.s * (0.6 + b.a * 0.13), b.s * (0.45 + b.b * 0.09), b.s)));
  }
  bm.count = i; bw.count = j; bm.instanceMatrix.needsUpdate = bw.instanceMatrix.needsUpdate = true;
}

// --- water that stands in the holes, with the world upside down in it
const wg = (() => { const a = new T.BufferGeometry(), R = [[-14, 14, -1.15, 2.3], [-90, 90, -150, -5.4]], p = [], ix = []; for (const [x0, x1, z0, z1] of R) { const o = p.length / 3; p.push(x0, -z0, 0, x1, -z0, 0, x1, -z1, 0, x0, -z1, 0); ix.push(o, o + 2, o + 1, o, o + 3, o + 2); } a.setAttribute('position', new T.Float32BufferAttribute(p, 3)); a.setIndex(ix); a.computeVertexNormals(); return a; })();
const pool = new Reflector(wg, { textureWidth: W >> 1, textureHeight: HH >> 1, clipBias: 0.002, multisample: 0, shader: { name: 'pool', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vP; void main(){ vUv=textureMatrix*vec4(position,1.); vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse,uNz; uniform float uT,uSk; uniform vec3 uFl,uFc,uSp,uSc; varying vec4 vUv; varying vec3 vP; vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
 vec2 rings(vec2 p){ vec2 g=vec2(0.); for(int k=0;k<3;k++){ vec2 q=p*(3.2+float(k)*1.7)+float(k)*9.1, c=floor(q); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ vec2 o=c+vec2(i,j), h=h2(o+float(k)*31.); float tt=uT*1.6+h.x*7., n=floor(tt), f=fract(tt); vec2 e=q-o-h2(o+n*17.+float(k)); float d=length(e), w=(d-f*.95)*26.; g+=e/(d+1e-3)*cos(w)*exp(-w*w*.09)*(1.-f)*(1.-f); } } return g; }
 void main(){ vec3 v=cameraPosition-vP; float d=length(v); v/=d; vec2 g=rings(vP.xz)*.05*exp(-d*.09)+(texture2D(uNz,vP.xz*.7+uT*.03).rg-.5)*.02; g+=uSk*.075*vec2(sin(vP.x*74.+sin(vP.z*31.)*1.3)*cos(uT*88.),sin(vP.z*81.+sin(vP.x*27.)*1.4)*cos(uT*79.))*exp(-d*.35); vec3 n=normalize(vec3(-g.x,1.,-g.y)); vec4 u=vUv; u.xy+=n.xz*u.w*.42; vec3 c=min(texture2DProj(tDiffuse,u).rgb,vec3(30.));
 float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.); vec3 b=vec3(.05,.036,.024)*(uFc*max(uFl.y,0.)*.3+.006); vec3 hf=normalize(v+uFl), sv=normalize(uSp-vP), hs=normalize(v+sv); c=mix(b${NR === 2 ? '*.3' : ''},c,clamp(fr*1.1${NR === 2 ? '*1.5+.07' : ''},0.,1.))+uFc*pow(max(dot(n,hf),0.),900.)*2.2*fr; c+=uSc*pow(max(dot(n,hs),0.),500.)*4.*fr/(1.+dot(uSp-vP,uSp-vP)); gl_FragColor=vec4(c,1.); }` } });
Object.assign(pool.material.uniforms, { uSk: { value: 0 }, uNz: U.uNz, uT: U.uT, uFl: U.uFl, uFc: U.uFc, uSp: U.uSp, uSc: U.uSc });
pool.rotation.x = -Math.PI / 2;
scene.add(pool);
{ const old = pool.onBeforeRender; pool.onBeforeRender = (a, b, c) => { const v = [rain.visible, bm.castShadow]; rain.visible = false; old.call(pool, a, b, c); rain.visible = v[0]; }; }

// --- soft light from the sky, for what is wet
{ const s2 = new T.Scene(), k = new T.Mesh(sky.geometry, sky.material); s2.add(k); U.uFl.value.set(-0.25, 0.33, -0.9).normalize(); U.uFc.value.set(9, 9.4, 10); const p = new T.PMREMGenerator(r); scene.environment = p.fromScene(s2, 0.03).texture; }

// --- the parts of the picture
const RT = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...o });
const main = RT(W, HH, { depthBuffer: true, depthTexture: new T.DepthTexture(W, HH, T.FloatType) }), vol = RT(W >> 1, HH >> 1), acc = RT(W, HH, { type: T.FloatType }), sum = RT(W, HH);
const fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsG = new T.PlaneGeometry(2, 2);
const pass = (fragmentShader, uniforms, o = {}) => { const s = new T.Scene(), m = new T.Mesh(fsG, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms, depthTest: false, depthWrite: false, vertexShader: 'out vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; precision highp sampler3D; in vec2 u; out vec4 o;' + fragmentShader, ...o })); m.frustumCulled = false; s.add(m); return (to) => { r.setRenderTarget(to); r.render(s, fsCam); }; };
const blob = Array.from({ length: 14 }, () => new T.Vector4()), binf = Array.from({ length: 14 }, () => new T.Vector4());
const VU = { ...U, uD: { value: main.depthTexture }, uIP: { value: new T.Matrix4() }, uCP: { value: V3(0, 0, 0) }, uS1: { value: null }, uM1: { value: null }, uS2: { value: null }, uM2: { value: null }, uJ: { value: 0 }, uB: { value: blob }, uBi: { value: binf }, uHp: { value: V3(0, 0, 0) }, uHd: { value: V3(0, 0, 1) }, uHi: { value: 0 }, uG: { value: V3(0, 0, 0) }, uGc: { value: new T.Color(0) }, uTk: { value: V3(0, 0, 0) } };
const march = pass(`
uniform sampler2D uD,uS1,uS2; uniform sampler3D uN3; uniform mat4 uIP,uM1,uM2; uniform vec3 uCP,uFl,uFc,uSp,uSc,uHp,uHd,uTk; uniform float uJ,uT,uHi; uniform vec4 uB[14],uBi[14]; uniform vec3 uG,uGc;
float heat,soot; float n3(vec3 p){ return texture(uN3,p).r; } vec3 turn(vec3 p,float a){ float c=cos(a),s=sin(a); p.xz=mat2(c,s,-s,c)*p.xz; p.xy=mat2(.788,.616,-.616,.788)*p.xy; p.yz=mat2(.839,.545,-.545,.839)*p.yz; return p; } // the noise lies slanted, another way for each cloud: else its sides show as square edges
float dens(vec3 p){ float a=n3(p*vec3(.055,.08,.055)+vec3(uT*.012,0.,uT*.004)), b=n3(p*.31+vec3(uT*.05,-uT*.02,0.)); float y=max(p.y,0.);
 float d=.011*exp(-y/.9)*(.1+1.8*b*b*2.)+.0012*exp(-y/14.); d+=.05*smoothstep(.5,.72,a*.8+b*.2)*exp(-y/7.)*smoothstep(-5.,-15.,p.z); heat=0.; soot=0.;
 for(int i=0;i<14;i++){ vec4 q=uB[i]; if(q.w<=0.) continue; vec3 e=p-q.xyz; float l=length(e)/q.w; if(l>1.6) continue; vec3 f=turn(e,uBi[i].z*17.+.6); float m=n3(f*.42+uBi[i].z*3.-vec3(0.,uT*.12,0.)), n=n3(f*(.26/q.w)+uBi[i].z+(m-.5)*.09), w=n3(f.zxy*(.8/q.w)+uBi[i].z*5.); float k=smoothstep(1.,.35,l+(n-.5)*1.25+(w-.5)*.6+(m-.5)*.8); d+=k*uBi[i].x; soot+=k*uBi[i].x*uBi[i].w; if(uBi[i].y>.05){ float o=n3(e*1.35+uBi[i].z*7.-vec3(0.,uT*.5,0.)); heat+=k*uBi[i].y*smoothstep(.85,.0,l*.8+(m-.5)*3.2+(n-.5)*1.4+(o-.5)*1.5); } }
 return d; }
float sh(sampler2D s, mat4 m, vec3 p){ vec4 c=m*vec4(p,1.); c.xyz/=c.w; if(c.w<0.||any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.)))) return 1.; return step(c.z-.0015,texture(s,c.xy).r); }
float hg(float c,float g){ return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.0796; }
void main(){ float z=texture(uD,u).r; vec4 c=uIP*vec4(u*2.-1.,z*2.-1.,1.); vec3 e=c.xyz/c.w-uCP; float L=min(length(e),130.); vec3 d=normalize(e);
 vec2 jp=gl_FragCoord.xy+floor(uJ*977.)*5.588238; float j=fract(52.9829189*fract(dot(jp,vec2(.06711056,.00583715)))+uJ); const int N=${num('steps', 16)}, M=14; float ta=1e9, tb=0.; for(int i=0;i<14;i++){ vec4 q=uB[i]; if(q.w<=0.) continue; vec3 o=uCP-q.xyz; float r=q.w*1.5, b=dot(o,d), h=b*b-dot(o,o)+r*r; if(h<=0.) continue; h=sqrt(h); if(-b+h<0.) continue; ta=min(ta,max(-b-h,0.)); tb=max(tb,-b+h); } tb=min(tb,L); float a0=.35, k=log(L/a0+1.)/float(N), T=1., t0=0.; vec3 S=vec3(0.); float cf=dot(d,uFl), pf=hg(cf,.6)*.42+.02;
 for(int i=0;i<N+M+2;i++){ if(t0>=L-.001) break; float t1=(t0+a0)*exp(k)-a0; if(t0<ta) t1=min(t1,ta+.001); else if(t0<tb) t1=t0+max((tb-ta)/float(M),.02); t1=min(t1,L); float t=mix(t0,t1,j), dt=t1-t0; t0=t1; vec3 p=uCP+d*t; float D=dens(p), h=heat, dark=1.-.93*clamp(soot/max(D,1e-5),0.,1.); float ex=exp(-D*dt); vec3 I=vec3(.0014,.0024,.0044)*.6;
  float s2=dens(p+uFl*.7)*.9+dens(p+uFl*2.2)*2.2; I+=uFc*pf*sh(uS1,uM1,p)*exp(-s2);
  vec3 q=uSp+vec3(0.,.9,0.)-p; float q2=dot(q,q), ql=sqrt(q2); if(uSc.r>.01) I+=uSc*(hg(dot(d,q/ql),.45)+.03)/(q2+1.2)*sh(uS2,uM2,p)*exp(-.12*ql*min(D,1.));
  vec3 hq=p-uHp; float hl=length(hq); I+=vec3(1.,.8,.55)*uHi*smoothstep(.93,.985,dot(hq/hl,uHd))/(hl*hl+.6)*(hg(dot(d,-hq/hl),.6)+.02);
  vec3 gq=uG-p; I+=uGc*.08/(dot(gq,gq)+.03);
  I*=dark; I+=mix(vec3(.75,.085,.008),vec3(1.,.42,.1),smoothstep(1.5,14.,h))*h+vec3(.5,.36,.12)*h*h*.035; S+=T*(1.-ex)*I; T*=ex; if(T<.01) break; }
 o=vec4(min(S,vec3(60.)),T); }`, VU);
const AU = { a: { value: main.texture }, b: { value: vol.texture }, n: { value: 1 } };
const add = pass('uniform sampler2D a,b; uniform float n; void main(){ vec4 v=texture(b,u); vec3 c=min(max(texture(a,u).rgb,vec3(0.)),vec3(60.)); if(!(c.r+c.g+c.b<1e4)) c=vec3(0.); o=vec4((c*v.a+v.rgb)*n,1.); }', AU, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation, transparent: true });
const CU = { a: { value: acc.texture } }, copy = pass('uniform sampler2D a; void main(){ o=vec4(min(texture(a,u).rgb,vec3(60.)),1.); }', CU);
const mips = [1, 2, 3, 4, 5, 6].map((i) => [RT(W >> i, HH >> i), RT(W >> i, HH >> i)]);
const BU = { a: { value: null }, d: { value: new T.Vector2() } }, blur = pass('uniform sampler2D a; uniform vec2 d; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-6;i<7;i++){ float k=exp(-float(i*i)/14.); c+=texture(a,u+d*float(i)).rgb*k; w+=k; } o=vec4(c/w,1.); }', BU);
const PU = { a: { value: sum.texture }, ...Object.fromEntries(mips.map((m, i) => ['b' + i, { value: m[0].texture }])), uT: U.uT, uNz: U.uNz, uAs: { value: W / HH }, uW: { value: 0 }, uEx: { value: num('ex', 0.82) }, uFx: { value: new T.Vector3() } };
const post = pass(`uniform sampler2D a,b0,b1,b2,b3,b4,b5,uNz; uniform float uT,uAs,uW,uEx; uniform vec3 uFx; vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
vec3 bl(vec2 p){ return texture(b0,p).rgb*.3+texture(b1,p).rgb*.25+texture(b2,p).rgb*.2+texture(b3,p).rgb*.14+texture(b4,p).rgb*.1+texture(b5,p).rgb*.08; }
vec3 film(vec3 x){ x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.); }
void main(){ vec2 p=u, k=vec2(uAs,1.); float dk=0., soft=0.;
 for(int i=0;i<26;i++){ vec2 h=h2(vec2(float(i),3.)), g=h2(vec2(float(i),8.)); if(g.x+.03>uW) continue; float R=.008+.03*g.y*g.y; vec2 e=(u-h)*k; e.y*=.86; e+=(texture(uNz,h+u*1.7).rg-.5)*R*1.5; float l=length(e)/R; if(l<1.){ if(i%3==0){ dk=max(dk,smoothstep(1.,.2,l)*.85); } else { p=h-(u-h)*2.6; soft=smoothstep(1.,.6,l)*.8; p=mix(u,h-(u-h)*2.6,smoothstep(1.,.25,l)); } } }
 vec2 c=(p-.5)*vec2(1.,.6); vec2 ca=c*dot(c,c)*.0065; vec3 x=vec3(texture(a,p-ca).r,texture(a,p).g,texture(a,p+ca).b); x=mix(x,texture(b1,p).rgb,soft); vec3 B=bl(p); x=mix(x,B,.13)+B*.05;
 vec3 st=vec3(0.); for(int i=-12;i<13;i++) st+=max(texture(b2,p+vec2(float(i)*.022,0.)).rgb-1.2,vec3(0.))*exp(-abs(float(i))*.24); x+=st*vec3(.35,.6,1.)*.009; x*=1.-dk;
 x*=uEx*(1.-.55*pow(length((u-.5)*vec2(1.,.8))*1.28,3.)); x=film(x*1.7); float l=dot(x,vec3(.3,.59,.11)); x=mix(vec3(l),x,.88); x=mix(x*vec3(.8,.97,1.2),x*vec3(1.04,1.,.94),smoothstep(.08,.6,l)); x=pow(max(x,0.),vec3(1./2.2)); vec2 gp=gl_FragCoord.xy; float gr=(h2(gp+fract(uT*7.13)*431.).x+h2(gp*1.3+fract(uT*3.7)*97.).y-1.); x+=gr*.028*(1.-.6*l); o=vec4(x,1.); }`, PU);

// --- the world at a moment
const tv = V3(0, 0, 0), up = V3(0, 1, 0), camR = V3(0, 0, 0), camU = V3(0, 0, 0);
let dir = null;
function world(t, dt, j1, j2) {
  if (dir) return dir(t, dt, j1, j2);
  U.uT.value = t;
  const fp = flarePos(t), I = flareI(t);
  U.uFp.value.copy(fp);
  const L = U.uFl.value.copy(fp).sub(V3(1, 0, -4)).normalize();
  // the lamp has a size: a new place in it each time
  L.x += j1 * 0.011; L.y += j2 * 0.011; L.normalize();
  flare.position.copy(L).multiplyScalar(90).add(V3(1, 0, -5)); flare.target.position.set(1, 0, -5);
  flare.color.setRGB(1, 0.965, 0.88); flare.intensity = 5.2 * I;
  U.uFc.value.copy(flare.color).multiplyScalar(5.2 * I);
  U.uHor.value = 0.05 * Math.pow(Math.max(0, noise(t * 5.3, 8) - 0.45) * 1.8, 2) + (t > -1.2 ? 0.1 * Math.exp(-(t + 1.2) * 7) : 0) + (t > 0.7 ? 0.1 * Math.exp(-(t - 0.7) * 8) : 0) + (t > 2.2 ? 0.12 * Math.exp(-(t - 2.2) * 9) : 0) + (t > 3.35 ? 0.1 * Math.exp(-(t - 3.35) * 9) : 0);
  low.intensity = 260 * (0.8 + 0.5 * (noise(t * 7, 21) - 0.5) + 0.35 * (noise(t * 19, 23) - 0.5)) * smooth(POP - 0.9, POP - 0.1, t) * (1 - 0.68 * smooth(3.15, 3.8, t) - 0.12 * smooth(4.2, 5, t));
  back.intensity = 0.06 + 1.7 * I; lantern.intensity = 5 * (0.9 + 0.25 * (noise(t * 6, 5) - 0.5)); fill.intensity = 0.4 + 0.5 * I; scene.environmentIntensity = 0.04 + 0.16 * I;
  // the shell
  const b = boomI(t), u = t - SHELL.t;
  U.uSp.value.copy(SHELL.p); U.uSc.value.setRGB(1, 0.5, 0.19).multiplyScalar(420 * b);
  boom.position.set(SHELL.p.x + j1 * 0.35, 1.1 + j2 * 0.35 + Math.max(0, u) * 1.5, SHELL.p.z); boom.target.position.set(1.5, 0.6, 0); boom.color.setRGB(1, 0.56, 0.24); boom.intensity = 1500 * b;
  boom.visible = true; boom.castShadow = true;
  for (const q of blob) q.w = 0;
  if (u > 0) burst(blob, binf, noise, 0, 9, SHELL.p.x, 0.2, SHELL.p.z, 1, u, 0, 0.5);
  // the tank
  const [z, y, p, s] = PATH.at(t);
  tank.g.position.set(TX, y, z); tank.g.rotation.x = -p; tank.roll(s);
  tank.turret.rotation.y = -0.05 + 0.16 * smooth(1.5, 3.2, t) - 0.1 * smooth(3.6, 5, t); tank.gun.rotation.x = -0.03 + p * 0.55;
  tank.g.updateMatrixWorld(true);
  head.position.set(-0.92, 1.37, 2.6).applyMatrix4(tank.g.matrixWorld); head.target.position.set(-1.1, 0.6, 12).applyMatrix4(tank.g.matrixWorld); head.intensity = 60;
  VU.uHp.value.copy(head.position); VU.uHd.value.copy(head.target.position).sub(head.position).normalize(); VU.uHi.value = 60;
  // exhaust, and the spray where the nose came down
  for (let i = 0; i < 3; i++) { const g = t - 0.28 * i, [ez, ey] = PATH.at(g); blob[9 + i].set(TX - 1.9 - 0.3 * i, ey + 1.0 + 0.3 * i, ez - 2.6, 0.5 + 0.45 * i); binf[9 + i].set(0.55 - 0.15 * i, 0, 0.3 + i * 0.21, 0); }
  const pu = t - POP; if (pu > 0 && t < SLAM) for (const i of [0, 1]) { const e = 1 - Math.exp(-pu * 5), sg = i ? 1 : -1, [bz, by] = PATH.at(POP); blob[12 + i].set(TX + sg * TRACK.x, Math.max(0.1, by) + 0.15 + e * 0.35, bz + 2.9 + e * 0.5, 0.25 + e * 0.6); binf[12 + i].set(1.1 * Math.exp(-pu * 3.2), 0, 0.4 + i * 0.3, 0); } // brown mist
  const sl = t - SLAM; if (sl > 0) for (const i of [0, 1]) { const e = 1 - Math.exp(-sl * 5), sg = i ? 1 : -1; blob[12 + i].set(TX + sg * (1.6 + e * 0.5), 0.15 + e * 0.5, PATH.at(SLAM)[0] + 3.2 + e * 0.3, 0.3 + e * 0.8); binf[12 + i].set(1.5 * Math.exp(-sl * 1.9), 0, 0.6 + i * 0.2, 0); }
  for (const m of more) { seat(m.x + Math.sin(m.yaw) * m.v * t, m.z + m.v * t, m.yaw, m.g.position, m.g.rotation); }
  // the ground shakes before anything is seen
  const sk = Math.min(1, Math.pow(clamp((t + 1.6) / 4.6, 0, 1), 1.7) + (t > SLAM ? 0.6 * Math.exp(-(t - SLAM) * 2) : 0));
  pool.material.uniforms.uSk.value = sk; cup.position.set(0.02 + 0.004 * sk * Math.sin(t * 91), H(0.02, -1.22) + 0.03 + 0.006 * sk * Math.abs(Math.sin(t * 67)), -1.22); cup.rotation.set(0.12 + 0.05 * sk * Math.sin(t * 83), 0.7, -0.1 + 0.05 * sk * Math.sin(t * 71));
  // people: they wait. When the light comes they run, and the one at the bags fires, and throws themself down
  for (const m of men) { const wait = m.own && t < POP + 0.15, tm = m.own ? Math.max(1.1, 1.1 + (t - POP - 0.15) * 1.15) : t; if (m.own && m.f) m.pose = m.s = wait ? 'kneel' : 'run'; if (m.dive) { const [x, zz] = m.dive(t), [x2, z2] = m.dive(t + 0.05); m.x = x; m.z = zz; m.pose = m.s = m.diveP(t); if (m.pose === 'kneel') m.yaw = Math.PI - 0.12; else if (Math.hypot(x2 - x, z2 - zz) > 0.01) m.yaw = Math.atan2(x2 - x, z2 - zz); } else if (m.f) { const [x, zz] = m.f(tm), [x2, z2] = m.f(tm + 0.05); m.x = x; m.z = zz; m.yaw = Math.atan2(x2 - x, z2 - zz); } let h = 0; for (const q of [-0.18, 0.18]) h += (H(m.x + q, m.z) + H(m.x, m.z + q)) / 4; h += 0.04; m.ys = m.ys === undefined ? h : m.ys + (h - m.ys) * Math.min(1, dt * 40); m.y = m.ys - 0.04; m.hide = m.own && m.x < -12; if (!m.f) m.pose = m.s = t > SLAM + 0.12 ? 'prone' : 'aim'; if (m.pose === 'aim' && t > POP + 0.2) m.burst = Math.floor(t * 9) * (Math.sin(t * 3.1) > -0.2 ? 1 : 0); }
  if (dt > 0) soldiers.update(men, dt, { active: false });
  flyAt(t);
  // the drone comes over our left shoulder, low, nose down, and goes for the field
  const v = t - DRONE, q = -0.75 + v * 2.6 + Math.max(0, v) * v * 6;
  dr.visible = v > -0.3; dr.scale.setScalar(1.35);
  dr.position.set(-0.4 - q * 0.05 + 0.1 * Math.sin(v * 5), 0.66 + q * 0.1 + Math.max(0, v - 0.45) * 1.9, 0.72 - q);
  dr.rotation.set(-0.62 - 0.1 * Math.sin(v * 9), 0.06, 0.5 * Math.cos(v * 4.4), 'YXZ');
  if (dr.spin) dr.spin(t, true);
  // the lens. It lies in the mud, and all of this is felt
  const near = Math.exp(-Math.pow((z + 1.5) / 5.5, 2)), kick = (t0, a, d) => (t > t0 ? a * Math.exp(-(t - t0) * d) : 0), A = 0.0014 + 0.0045 * near + kick(SLAM, 0.024, 5) + kick(SHELL.t + 0.045, 0.03, 4), n = (f, o) => (noise(t * f + o, o * 3.1) - 0.5) * 2;
  cam.position.set(-0.35 + n(9, 4) * A * 0.35, 0.52 + n(11, 5) * A * 0.6 - kick(SLAM, 0.02, 9), 0.72 + n(8, 6) * A * 0.3);
  const yaw = lerp(0.62, 1.15, smooth(2.6, 4.4, t)) - 1.5 * smooth(4.95, 6.1, t);
  tv.set(cam.position.x + yaw + n(13, 1) * A * 7, 1.12 + 0.24 * smooth(2.4, 4.2, t) - 0.2 * smooth(4.9, 5.9, t) + 1.5 * smooth(DRONE + 0.4, DRONE + 0.95, t) + n(15, 2) * A * 6, cam.position.z - 6);
  up.set(0.012 + n(10, 3) * A * 1.5 + 0.02 * smooth(3, 5, t), 1, 0);
  cam.up.copy(up); cam.lookAt(tv); cam.updateMatrixWorld(true);
  U.uTk && 0;
  return lerp(lerp(9, 4.4, smooth(1.6, 3.8, t)), 8, smooth(4.7, 5.6, t)); // sharp at this distance
}
const RAD = num('lens', 0.011);
let clock = -1;
if (NR > 1) dir = (NR >= 20 ? close : film)(NR, { T, V3, scene, cam, U, VU, M, tank, more, men, man, soldiers, dr, blob, binf, flare, boom, back, fill, lantern, head, bm, bw, H, noise, smooth, lerp, clamp, rng, trench, sky, line, drops, lampOn: (v) => (lampK = v) });
if (NR >= 20 || [3, 6, 7, 8, 12, 13].includes(NR)) pool.visible = false; // the mirror costs a whole extra picture
let lampK = 1;
// people have to live through the time before a picture is asked for
function live(t) { if (clock < 0 || t < clock) { clock = dir ? -0.8 : -2.7; } while (clock < t - 1e-6) { const d = Math.min(1 / 60, t - clock); clock += d; world(clock, d, 0, 0); soldiers.draw(cam); } }
const halton = (i, b) => { let f = 1, x = 0; while (i > 0) { f /= b; x += f * (i % b); i = (i / b) | 0; } return x; };
window.shot = (frame, N, fps = FPS) => {
  const t0 = frame / fps - (dir ? 0 : OFF), sh = 0.24 / fps;
  live(t0);
  U.uLen.value = Math.max(sh, 0.4 / fps); U.uTr.value = t0 + sh / 2; // every streak is drawn whole, in all the part-pictures U.uPx.value = (2 * Math.tan((38 * Math.PI) / 360)) / HH;
  r.setRenderTarget(acc); r.setClearColor(0, 0); r.clear();
  for (let i = 0; i < N; i++) {
    const t = t0 + (sh * (i + halton(i + 1, 2))) / N, a = halton(i + 1, 3), b = halton(i + 1, 5), c = halton(i + 1, 7), e = halton(i + 1, 11), F = world(t, Math.max(0, t - clock), a * 2 - 1, b * 2 - 1);
    clock = Math.max(clock, t);
    // the place in the lens, and in the pixel
    cam.updateProjectionMatrix();
    if (dir) U.uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / HH;
    const R = RAD * Math.sqrt(c), dx = R * Math.cos(e * 6.2832), dy = R * Math.sin(e * 6.2832), P = cam.projectionMatrix.elements;
    camR.setFromMatrixColumn(cam.matrixWorld, 0); camU.setFromMatrixColumn(cam.matrixWorld, 1);
    cam.position.addScaledVector(camR, dx).addScaledVector(camU, dy);
    U.uLo.value.set(0, 0, 0).addScaledVector(camR, dx).addScaledVector(camU, dy); U.uFo.value = F; U.uAp.value = RAD;
    P[8] += (-P[0] * dx) / F + ((halton(i + 1, 13) - 0.5) * 2) / W; P[9] += (-P[5] * dy) / F + ((halton(i + 1, 17) - 0.5) * 2) / HH;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld(true);
    r.setRenderTarget(main); r.render(scene, cam);
    VU.uIP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); VU.uCP.value.copy(cam.position);
    VU.uS1.value = flare.shadow.map.depthTexture; VU.uM1.value = flare.shadow.matrix; VU.uS2.value = boom.shadow.map.depthTexture; VU.uM2.value = boom.shadow.matrix; VU.uJ.value = (i * 0.61803 + t * 24 * 0.7548) % 1;
    march(vol);
    AU.n.value = 1 / N; r.autoClear = false; add(acc); r.autoClear = true;
  }
  copy(sum);
  let src = sum;
  mips.forEach(([p, q], i) => { BU.a.value = src.texture; BU.d.value.set(1 / (W >> i), 0); blur(q); BU.a.value = q.texture; BU.d.value.set(0, 1 / (HH >> (i + 1))); blur(p); src = p; });
  PU.uW.value = dir ? 0 : 0.5 * smooth(SLAM + 0.03, SLAM + 0.1, t0) + 0.3 * smooth(SHELL.t + 0.3, SHELL.t + 0.4, t0);
  post(null);
  if (dir) return dir.over(r.domElement, t0);
  return r.domElement.toDataURL('image/png');
};
// the lamp on its parachute: a point that burns, seen itself
const lampM = new T.Mesh(new T.SphereGeometry(0.42, 16, 12), new T.MeshBasicMaterial({ color: new T.Color(60, 58, 52) }));
scene.add(lampM);
scene.onBeforeRender = ((old) => (...a) => { const t = U.uT.value; lampM.visible = dir ? lampK > 0 : t > POP; lampM.position.copy(U.uFp.value); lampM.scale.setScalar(dir ? 1 : 0.45 + 0.55 * flareI(t)); old.apply(scene, a); })(scene.onBeforeRender);
window.ready = { slam: PATH.slam, W, HH };
window.CK = { T, scene, cam, soldiers, men, tank, more, dr, bm, bw, sky, M, H, NR, OFF, live, world, B: { UA: [5, 9], FA: [7, 11], TH: [13, 18], SH: [15, 20], FT: [16, 21], GUN: 23 } }; // for check.js
