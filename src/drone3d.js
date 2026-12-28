// How the drones look: carbon plates, motors with visible windings, twisted propellers, battery with strap, camera, antennas
// and load. Everything except propellers and the battery label is one mesh with one material, so a drone is a few draw calls.
import * as T from 'three';
import { FRAMES } from './quad.js';
import { PAINTS, PROPS } from './parts.js';
import { sharedNoise } from './util.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const M4 = T.Matrix4,
  V3 = (x, y, z) => new T.Vector3(x, y, z);
// surface kinds, read by the shader
const PLAIN = 0,
  FRAME = 1, // carbon, or paint on carbon
  CLOTH = 2,
  LOAD = 3,
  TIP = 4; // bare metal, or painted with the rest
class Kit {
  constructor() {
    this.g = [];
    this.at();
  }
  // where the next pieces go
  at(x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0) {
    this.m = new M4().makeRotationFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')).setPosition(x, y, z);
    return this;
  }
  add(g, col, o = {}) {
    let n = g.index ? g.toNonIndexed() : g;
    if (o.flat) n.computeVertexNormals();
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    if (o.p || o.r) {
      const [x, y, z] = o.p || [0, 0, 0],
        [a, b, c] = o.r || [0, 0, 0];
      n.applyMatrix4(new M4().makeRotationFromEuler(new T.Euler(a, b, c, 'YXZ')).setPosition(x, y, z));
    }
    n.applyMatrix4(this.m);
    const N = n.attributes.position.count,
      c = new Float32Array(N * 3),
      s = new Float32Array(N * 3),
      k = new T.Color(col);
    for (let i = 0; i < N; i++) {
      c.set([k.r, k.g, k.b], i * 3);
      s.set([o.rough ?? 0.6, o.metal ?? 0, o.kind ?? PLAIN], i * 3);
    }
    n.setAttribute('color', new T.BufferAttribute(c, 3));
    n.setAttribute('surf', new T.BufferAttribute(s, 3));
    this.g.push(n);
    return this;
  }
  box(x, y, z, w, h, d, col, o = {}) {
    return this.add(new T.BoxGeometry(w, h, d), col, { ...o, p: [x, y, z] });
  }
  // rounded block: cross-section in x and y, pulled along z
  block(x, y, z, w, h, d, r, col, o = {}) {
    const b = Math.min(r * 0.5, 0.003),
      g = new T.ExtrudeGeometry(rrect(w - b * 2, h - b * 2, r), { depth: d - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -d / 2 + b);
    return this.add(g, col, { ...o, p: [x, y, z] });
  }
  cyl(x, y, z, r, h, col, o = {}) {
    return this.add(new T.CylinderGeometry(o.r2 ?? r, r, h, o.seg || 20), col, { ...o, p: [x, y, z] });
  }
  tube(pts, r, col, o = {}) {
    return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V3(...p))), o.n || 14, r, o.seg || 6), col, o);
  }
  // turned shape along z: [z, radius] from front to back
  turn(prof, col, o = {}) {
    const g = new T.LatheGeometry(
      prof.map(([z, r]) => new T.Vector2(Math.max(r, 1e-5), -z)).reverse(), // from the back forwards, so that it faces outwards
      o.seg || 24,
    );
    g.rotateX(-Math.PI / 2); // the lathe axis y becomes -z
    return this.add(g, col, o);
  }
  build() {
    const g = mergeGeometries(this.g);
    g.computeBoundingSphere();
    return g;
  }
}
const rrect = (w, h, r) => {
  const s = new T.Shape(),
    x = w / 2,
    y = h / 2;
  r = Math.min(r, x * 0.98, y * 0.98);
  s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
};
const hole = (s, x, y, r) => s.holes.push(new T.Path().absarc(x, y, r, 0, 6.2832, true));
const slot = (s, x, y, w, h) => {
  const p = new T.Path(),
    r = Math.min(w, h) / 2;
  if (w > h) p.absarc(x - w / 2 + r, y, r, Math.PI / 2, Math.PI * 1.5, false).absarc(x + w / 2 - r, y, r, -Math.PI / 2, Math.PI / 2, false);
  else p.absarc(x, y - h / 2 + r, r, Math.PI, Math.PI * 2, false).absarc(x, y + h / 2 - r, r, 0, Math.PI, false);
  s.holes.push(p);
};
// Flat carbon part cut from a plate: shape in x and z, thickness upwards from y.
const plate = (kit, shape, y, t) => {
  const b = Math.min(0.0004, t * 0.15),
    g = new T.ExtrudeGeometry(shape, { depth: t - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 10 });
  g.rotateX(-Math.PI / 2).translate(0, y + b, 0); // shape y becomes -z, so shape "up" is towards the nose
  kit.add(g, '#1a1b1d', { rough: 0.42, kind: FRAME });
};

// one material for all drones. u: the paint, l: the paint on the load
export function droneMaterial() {
  const u = {
    uN: { value: sharedNoise() },
    uF: { value: [0, 0, 0].map(() => new T.Color()) },
    uL: { value: [0, 0, 0].map(() => new T.Color()) },
    uP: { value: new T.Vector4(1, 1, 0, 0.3) }, // patch size, raw carbon, bands, how much metal reflects
  };
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: T.FrontSide });
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 surf; varying vec3 vS; varying vec3 vP; varying vec3 vA;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vS=surf; vP=position; vA=normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vS; varying vec3 vP; varying vec3 vA; uniform sampler2D uN; uniform vec3 uF[3]; uniform vec3 uL[3]; uniform vec4 uP; float sR;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec3 an=abs(vA); vec2 pq = an.y>.7? vP.xz : an.x>an.z? vP.zy : vP.xy; sR=vS.x;
 float n1=texture2D(uN,pq*7.+.31).r, n2=texture2D(uN,pq*41.).g, dust=smoothstep(.5,.8,n1*.55+n2*.45);
 int kd=int(vS.z+.5);
 if(kd==1||kd==3||(kd==4&&uP.y<.5)){
  vec2 q=vP.xz*9./uP.x+vec2(vP.y*5.); float a=texture2D(uN,q).r+.12*(texture2D(uN,q*4.3).g-.5), b=texture2D(uN,q.yx*1.3+.37).r+.12*(n2-.5);
  if(uP.z>.5){ b=1.; a=step(.5,fract((vP.x+vP.z)*22.))*.1+.5; }
  float ea=fwidth(a)*.7+.004, eb=fwidth(b)*.7+.004;
  vec3 c0=kd==1?uF[0]:uL[0], c1=kd==1?uF[1]:uL[1], c2=kd==1?uF[2]:uL[2];
  vec3 c=mix(c0,c1,smoothstep(.54-ea,.54+ea,a)); c=mix(c,c2,uP.z>.5?smoothstep(.55,.56,a):1.-smoothstep(.4-eb,.4+eb,b));
  if(kd==1){
   // twill weave of the carbon plate, faded out when it gets too small to see
   vec2 w=pq/.0015; float f=max(fwidth(w.x),fwidth(w.y)); vec2 id=floor(w); float tw=step(2.,mod(id.x+id.y,4.)), e=mix(.5+.5*abs(fract(w.x)*2.-1.),.5+.5*abs(fract(w.y)*2.-1.),tw);
   float wv=mix(mix(.55,1.5,tw)*(1.15-.35*e),1.,smoothstep(.35,.9,f));
   vec3 raw=vec3(.0125,.013,.0145)*wv; float worn=smoothstep(.62,.72,n2*.6+n1*.4);
   c=mix(c*(.93+.07*wv),raw,uP.y>.5?1.:worn*.55); sR=uP.y>.5?mix(.3,.5,tw):mix(.72,.42,worn*.55);
  } else { sR=.82; c*=.88+.2*n2; }
  diffuseColor.rgb=c;
 } else if(kd==2){ float r=.5+.5*sin(vP.z*2600.)*sin(vP.x*2600.); diffuseColor.rgb*=mix(1.,.6+.6*r,1.-smoothstep(.2,.8,fwidth(vP.x)*900.)); }
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1,.085,.062),dust*(an.y>.7&&vA.y>0.?.22:.1)); sR=clamp(sR+dust*.18,.05,1.);`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sR;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vS.y*uP.w;');
  };
  return m;
}
export function paintMaterial(m, id, metal = 0.3) {
  const p = PAINTS[id] || PAINTS.std,
    u = m.userData.u,
    l = p.load || p.c;
  for (let i = 0; i < 3; i++) {
    u.uF.value[i].set(p.c[i]);
    u.uL.value[i].set(l[i]);
  }
  u.uP.value.set(p.s, p.raw ? 1 : 0, p.bands ? 1 : 0, metal);
}

// ---- load ----
// Made up shapes, no real munition. Front tip at -z. s: size. Drawn in the frame of the camera glass, so that the same mesh works
// both outside and as the nose in the picture.
const LOADS = {
  std: { prof: [[-0.263, 0], [-0.262, 0.0035], [-0.232, 0.0205], [-0.226, 0.021], [-0.09, 0.021], [-0.03, 0.0205], [0.02, 0.0125], [0.118, 0.0115], [0.12, 0]], tip: 0.226, r: 0.021 },
  frag: { prof: [[-0.236, 0], [-0.236, 0.011], [-0.227, 0.024], [-0.22, 0.026], [-0.05, 0.026], [-0.02, 0.022], [0.03, 0.0135], [0.112, 0.0125], [0.114, 0]], tip: 0.216, r: 0.026, ribs: 9 },
  shaped: { prof: [[-0.246, 0], [-0.245, 0.006], [-0.196, 0.027], [-0.19, 0.0285], [-0.13, 0.0285], [-0.085, 0.017], [0.05, 0.0125], [0.118, 0.0118], [0.12, 0]], tip: 0.19, r: 0.0285, probe: 1 },
  light: { prof: [[-0.226, 0], [-0.225, 0.004], [-0.2, 0.0145], [-0.196, 0.015], [-0.08, 0.015], [-0.03, 0.0112], [0.108, 0.0098], [0.11, 0]], tip: 0.196, r: 0.015 },
};
function loadKit(K, type, y0 = -0.078) {
  const L = LOADS[type] || LOADS.std,
    y = y0 + (L.r > 0.021 ? -(L.r - 0.021) : (0.021 - L.r) * 0.4);
  const front = L.prof.filter(([z]) => z <= -L.tip + 1e-6),
    body = L.prof.filter(([z]) => z >= -L.tip - 1e-6);
  K.at(0, y, 0);
  K.turn(front, '#7d5433', { rough: 0.42, metal: 0.7, seg: 28, kind: TIP });
  K.turn(body, '#4c5136', { kind: LOAD, seg: 28 });
  K.turn([[-L.tip - 0.0012, L.r * 1.02], [-L.tip + 0.004, L.r * 1.035]], '#1d1d1a', { rough: 0.7 });
  if (L.ribs) for (let i = 0; i < L.ribs; i++) K.turn([[-0.205 + i * 0.0165, L.r], [-0.202 + i * 0.0165, L.r * 1.045], [-0.196 + i * 0.0165, L.r * 1.045], [-0.193 + i * 0.0165, L.r]], '#4c5136', { kind: LOAD, seg: 24 });
  if (L.probe) K.add(new T.CylinderGeometry(0.0022, 0.0022, 0.05, 8), '#8b8a82', { p: [0, 0, -0.262], r: [Math.PI / 2, 0, 0], metal: 0.8, rough: 0.4 });
  // two thin contact wires, taped along the body
  K.at();
  for (const s of [-1, 1]) {
    const zf = L.prof[0][0] + 0.008;
    K.tube(
      [
        [s * 0.012, y + L.r * 0.9, -0.05],
        [s * 0.0135, y + L.r * 0.86, -0.12],
        [s * 0.014, y + L.r * 0.92, -L.tip + 0.01],
        [s * 0.012, y + L.r * 0.86, zf + 0.012],
        [s * 0.008, y + L.r * 0.55, zf - 0.008],
      ],
      0.0011,
      s < 0 ? '#8f8a78' : '#93482f',
      { rough: 0.5, n: 16, seg: 5 },
    );
  }
  // straps
  for (const z of [-0.13, -0.18]) {
    K.at(0, y, z);
    K.turn([[-0.0022, L.r * 1.005], [-0.0022, L.r * 1.045 + 0.0006], [0.0022, L.r * 1.045 + 0.0006], [0.0022, L.r * 1.005]], '#a39f90', { rough: 0.55, seg: 24 });
    K.box(L.r * 0.5, L.r * 0.93, 0, 0.006, 0.0045, 0.0055, '#a39f90', { rough: 0.55 });
  }
  K.at();
}
// The load is mounted a little nose up, so that it points forwards when the drone leans into speed. The angle follows the camera, and
// then the tip always sits just inside the lower edge of the picture.
export const loadLean = (tilt) => (Math.max(0, Math.min(12.5, tilt - 14)) * Math.PI) / 180;
const PIV = [-0.078, 0.06]; // y and z of the point it is tilted around, under the frame
const lean = (a) => new M4().makeTranslation(0, PIV[0], PIV[1]).multiply(new M4().makeRotationX(a)).multiply(new M4().makeTranslation(0, -PIV[0], -PIV[1]));
export function leanNose(m, tilt) {
  m.matrixAutoUpdate = false;
  const s = m.userData.size;
  m.matrix
    .makeRotationX((-tilt * Math.PI) / 180)
    .multiply(new M4().makeScale(s, s, s))
    .multiply(lean(loadLean(tilt)));
}
export const loadSize = (id) => (id === 'strike' ? 0.8 : 1);
export function noseMesh(id, type, mat) {
  const K = new Kit();
  loadKit(K, type);
  const m = new T.Mesh(K.build(), mat);
  m.userData.size = loadSize(id);
  m.frustumCulled = false;
  return m;
}

// ---- propellers ----
function bladeGeo(R, dir, opt) {
  // three twisted blades around a hub. dir: turning direction
  const P = [],
    pitch = { soft: 0.6, std: 0.86, hard: 1.12 }[opt] * R,
    wide = { soft: 0.82, std: 1, hard: 1.2 }[opt],
    NS = 14,
    ring = [
      [0.5, 0],
      [0.25, 0.05],
      [-0.1, 0.085],
      [-0.38, 0.06],
      [-0.5, 0],
      [-0.38, -0.02],
      [-0.1, 0.012],
      [0.25, 0.008],
    ];
  const at = (i, j) => {
    const s = i / NS,
      r = R * (0.09 + 0.91 * s),
      c = R * 0.27 * wide * (0.42 + 1.25 * Math.sin(Math.min(1, s * 1.25 + 0.12) * 1.75) * 0.52) * (s > 0.86 ? Math.sqrt(Math.max(0.02, 1 - ((s - 0.86) / 0.145) ** 2)) : 1),
      b = Math.min(0.95, Math.atan(pitch / (6.2832 * r * 0.62))),
      [u, v] = ring[j % 8],
      x = u * c - c * 0.12,
      y = v * c * (1 - 0.5 * s) + 0.0004;
    return [r, x * Math.sin(b) + y * Math.cos(b), dir * (x * Math.cos(b) - y * Math.sin(b))];
  };
  for (let k = 0; k < 3; k++) {
    const a = (k * 6.28318) / 3,
      ca = Math.cos(a),
      sa = Math.sin(a),
      q = (i, j) => {
        const [r, y, z] = at(i, j);
        return [r * ca - z * sa, y, r * sa + z * ca];
      },
      tri = (A, B, C) => (dir > 0 ? P.push(...A, ...B, ...C) : P.push(...A, ...C, ...B));
    for (let i = 0; i < NS; i++)
      for (let j = 0; j < 8; j++) {
        const A = q(i, j),
          B = q(i + 1, j),
          C = q(i + 1, j + 1),
          D = q(i, j + 1);
        tri(A, C, B);
        tri(A, D, C);
      }
    for (let j = 1; j < 7; j++) tri(q(NS, 0), q(NS, j + 1), q(NS, j));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  const sm = mergeVertices(g, R * 1e-4); // shared corners give a smooth blade
  sm.computeVertexNormals();
  const hub = new T.CylinderGeometry(R * 0.095, R * 0.1, R * 0.1, 18).toNonIndexed();
  hub.deleteAttribute('uv');
  const o = mergeGeometries([sm.toNonIndexed(), hub]);
  o.computeBoundingSphere();
  return o;
}
let blur;
const blurTex = () => {
  if (blur) return blur;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(64, 64, 4, 64, 64, 63);
  r.addColorStop(0, 'rgba(255,255,255,.75)');
  r.addColorStop(0.16, 'rgba(255,255,255,.5)');
  r.addColorStop(0.7, 'rgba(255,255,255,.3)');
  r.addColorStop(0.95, 'rgba(255,255,255,.36)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return (blur = new T.CanvasTexture(c));
};
const label = (cap, two) => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 224;
  const g = c.getContext('2d');
  g.fillStyle = '#26292b';
  g.fillRect(0, 0, 512, 224);
  g.fillStyle = '#b9b39c';
  g.fillRect(0, 30, 512, 112);
  g.fillStyle = '#17181a';
  // the strap covers the middle, or both ends when there are two
  const at = two ? [172, 300] : [98, 402];
  g.textAlign = 'center';
  g.font = '700 70px "Avenir Next Condensed","Arial Narrow","Roboto Condensed",sans-serif';
  g.fillText('6S', at[0], 111);
  g.fillText(cap, at[1], 111);
  g.font = '600 25px "SF Mono",Menlo,Consolas,monospace';
  g.fillStyle = '#c9c4b2';
  g.fillText('22,2 V', at[0], 186);
  g.fillText('mAh', at[1], 186);
  g.globalAlpha = 0.35; // scratches
  g.strokeStyle = '#1b1c1d';
  for (let i = 0; i < 22; i++) {
    const x = (i * 97) % 512,
      y = (i * 61) % 224;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 18 + ((i * 13) % 40), y + ((i * 7) % 12) - 6);
    g.stroke();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

// A whole drone. f: the built frame, s: the choices. The group has spin(t, fast) for the propellers.
export function droneModel(id, f, s, mat, o = {}) {
  const K = new Kit(),
    b = FRAMES[id],
    a = b.arm,
    k = a / 0.0795,
    kk = Math.sqrt(k),
    top = 0.024 * kk, // lower side of the top plate
    grp = new T.Group();
  const armT = 0.0052 * kk,
    armY = -0.0062 * kk;
  // arms, tapered, with a round motor mount
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const L = a * 1.4142,
        w0 = 0.0086 * kk,
        w1 = 0.0062 * kk,
        rm = 0.0125 * kk,
        sh = new T.Shape();
      sh.moveTo(-w0, 0.012 * k)
        .lineTo(-w1, L * 0.45)
        .lineTo(-w1, L - rm * 1.5)
        .quadraticCurveTo(-w1, L - rm, -rm * 0.92, L - rm * 0.4)
        .absarc(0, L, rm, Math.PI + 0.42, -0.42, true)
        .quadraticCurveTo(w1, L - rm, w1, L - rm * 1.5)
        .lineTo(w1, L * 0.45)
        .lineTo(w0, 0.012 * k)
        .lineTo(-w0, 0.012 * k);
      hole(sh, 0, L, 0.0032 * kk);
      for (let i = 0; i < 4; i++) hole(sh, Math.cos(i * 1.571 + 0.785) * 0.0078 * kk, L + Math.sin(i * 1.571 + 0.785) * 0.0078 * kk, 0.0012 * kk);
      slot(sh, 0, L * 0.36, 0.0042 * kk, 0.018 * k);
      K.at(0, 0, 0, Math.atan2(-x, -z));
      plate(K, sh, armY, armT);
      // the three motor wires in a sleeve, tied to the arm
      for (const d of [-1, 0, 1])
        K.tube(
          [
            [d * 0.0022 * kk, 0.0016 * kk, -L + rm * 1.05],
            [d * 0.002 * kk, 0.0012 * kk, -L * 0.62],
            [d * 0.0022 * kk, 0.0014 * kk, -L * 0.34],
            [d * 0.003 * kk, 0.005 * kk, -L * 0.2],
          ],
          0.00095 * kk,
          '#17181a',
          { rough: 0.5, n: 10, seg: 5 },
        );
      K.box(0, 0.0005 * kk, -L * 0.6, w1 * 2.12, 0.0042 * kk, 0.011 * k, '#0f1011', { rough: 0.38 });
    }
  K.at();
  // bottom plate and top plate
  const w = 0.021 * kk,
    l = 0.062 * k;
  {
    const sh = rrect(w * 2, l * 2, 0.008 * k);
    for (const z of [-0.62, 0.62]) slot(sh, 0, l * z, w * 0.9, 0.006 * kk);
    for (const x of [-1, 1]) for (const z of [-0.84, -0.3, 0.3, 0.84]) hole(sh, x * w * 0.74, l * z, 0.0017 * kk);
    plate(K, sh, armY - 0.0024 * kk, 0.0024 * kk);
    const st = new T.Shape(),
      n = w * 0.68;
    st.moveTo(-w, -l * 0.92)
      .lineTo(w, -l * 0.92)
      .lineTo(w, -l * 0.35)
      .lineTo(n, -l * 0.1)
      .lineTo(n, l * 0.42)
      .lineTo(w, l * 0.62)
      .lineTo(w * 0.9, l * 1.04)
      .lineTo(-w * 0.9, l * 1.04)
      .lineTo(-w, l * 0.62)
      .lineTo(-n, l * 0.42)
      .lineTo(-n, -l * 0.1)
      .lineTo(-w, -l * 0.35)
      .lineTo(-w, -l * 0.92);
    slot(st, 0, l * 0.8, w * 0.8, 0.005 * kk);
    slot(st, 0, -l * 0.72, w * 0.95, 0.006 * kk);
    slot(st, 0, l * 0.12, n * 0.9, 0.022 * k);
    plate(K, st, top, 0.0022 * kk);
  }
  // standoffs with screw heads
  for (const x of [-1, 1])
    for (const z of [-0.84, -0.42, 0.55, 0.92]) {
      const X = x * w * 0.76,
        Z = -l * z;
      K.cyl(X, (top + armY) / 2, Z, 0.0026 * kk, top - armY, '#4e5358', { metal: 1, rough: 0.35, seg: 12 });
      for (const [y, h] of [
        [top + 0.0032 * kk, 0.0021],
        [armY - 0.0033 * kk, 0.002],
      ])
        K.cyl(X, y, Z, 0.0026 * kk, h * kk, '#1c1d1f', { metal: 1, rough: 0.35, seg: 12 }).cyl(X, y + (y > 0 ? 1 : -1) * h * 0.45 * kk, Z, 0.0012 * kk, 0.0004, '#050505', { seg: 6 });
    }
  // electronics: speed controller, flight controller, video transmitter
  {
    const e = 0.0155 * kk,
      y = armY + 0.0062 * kk;
    K.box(0, y + 0.0022 * kk, 0.001, e * 2.3, 0.0014, e * 2.6, '#101512', { rough: 0.4 }).box(0, y + 0.0112 * kk, 0.001, e * 2, 0.0014, e * 2, '#0f1d2c', { rough: 0.4 });
    for (let i = 0; i < 10; i++) {
      const x = ((i * 37) % 10) / 10 - 0.45,
        z = ((i * 53) % 10) / 10 - 0.45;
      K.box(x * e * 1.9, y + 0.0125 * kk, z * e * 1.8, 0.0022 + (i % 3) * 0.0014, 0.0012, 0.002 + (i % 2) * 0.002, i % 4 ? '#17181a' : '#8d8a7e', { rough: 0.35, metal: i % 4 ? 0 : 0.8 });
      K.box((i % 2 ? 1 : -1) * e * 1.03, y + 0.0036 * kk, ((i >> 1) / 4 - 0.5) * e * 2, 0.0042 * kk, 0.0022, 0.0034 * kk, '#1b1c1e', { rough: 0.35 });
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) K.cyl(x * e * 0.86, y + 0.007 * kk, z * e * 0.86, 0.0021 * kk, 0.013 * kk, '#26282a', { rough: 0.8, seg: 10 });
    K.block(0, y + 0.0085 * kk, l * 0.62, 0.024 * kk, 0.007 * kk, 0.02 * kk, 0.001, s.link === 'far' ? '#6b6f70' : '#3b3f42', { metal: 0.8, rough: 0.4 });
    if (s.link === 'far') for (let i = 0; i < 6; i++) K.box((i - 2.5) * 0.0036 * kk, y + 0.0135 * kk, l * 0.62, 0.0011, 0.0035 * kk, 0.018 * kk, '#5c6062', { metal: 0.9, rough: 0.4 });
    // capacitor on the battery leads
    K.add(new T.CylinderGeometry(0.0048 * kk, 0.0048 * kk, 0.02 * kk, 16), '#23262d', { p: [w * 0.55, y + 0.006 * kk, l * 0.98], r: [0, 0, Math.PI / 2], rough: 0.4 });
  }
  // motors
  const mr = 0.0136 * kk * { quick: 0.94, std: 1, lift: 1.13 }[s.motor],
    mh = 0.0178 * kk * { quick: 0.84, std: 1, lift: 1.14 }[s.motor],
    y0 = armY + armT;
  const spots = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  for (const [x, z] of spots) {
    K.at(x * a, 0, z * a, x * z * 0.6);
    K.cyl(0, y0 + mh * 0.09, 0, mr * 0.9, mh * 0.18, '#55585c', { metal: 1, rough: 0.42, seg: 24 });
    K.cyl(0, y0 + mh * 0.3, 0, mr * 0.55, mh * 0.4, '#1a1a1a', { rough: 0.6 });
    for (let i = 0; i < 9; i++) {
      const t = (i / 9) * 6.2832;
      K.box(Math.cos(t) * mr * 0.7, y0 + mh * 0.26, Math.sin(t) * mr * 0.7, mr * 0.3, mh * 0.2, mr * 0.3, '#8a4a22', { metal: 0.8, rough: 0.35 });
    }
    K.cyl(0, y0 + mh * 0.58, 0, mr, mh * 0.44, '#62666b', { metal: 1, rough: 0.3, seg: 32 });
    K.cyl(0, y0 + mh * 0.375, 0, mr * 1.012, mh * 0.05, '#9a9da0', { metal: 1, rough: 0.25, seg: 32 });
    K.cyl(0, y0 + mh * 0.85, 0, mr, mh * 0.1, '#62666b', { metal: 1, rough: 0.3, seg: 32, r2: mr * 0.86 });
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * 6.2832;
      K.add(new T.CircleGeometry(mr * 0.15, 10), '#040404', { p: [Math.cos(t) * mr * 0.58, y0 + mh * 0.902, Math.sin(t) * mr * 0.58], r: [-Math.PI / 2, 0, 0], rough: 0.9 });
    }
    const yp = y0 + mh * 0.9 + 0.1 * b.propD * 0.5;
    K.cyl(0, yp + 0.0012 * kk, 0, 0.0025 * kk, 0.012 * kk, '#a5a7a8', { metal: 1, rough: 0.3, seg: 10 });
    K.cyl(0, yp + 0.0052 * kk, 0, 0.0044 * kk, 0.0044 * kk, { quick: '#7a3b22', std: '#3a3d40', lift: '#26415a' }[s.motor], { metal: 1, rough: 0.35, seg: 6, flat: true });
  }
  K.at();
  const yp = y0 + mh * 0.9 + b.propD * 0.028;
  // battery with strap
  const cq = f.capacity / 1.85,
    BL = 0.074 * Math.pow(cq, 0.42),
    BW = 0.036 * Math.pow(cq, 0.27),
    BH = 0.042 * Math.pow(cq, 0.31),
    by = top + 0.0026 * kk + 0.003 + BH / 2,
    bz = 0.006 * k;
  K.box(0, by - BH / 2 - 0.0015, bz, BW * 0.86, 0.003, BL * 0.9, '#121314', { rough: 0.95 });
  K.block(0, by, bz, BW, BH, BL, 0.005, '#24272a', { rough: 0.42 });
  K.block(0, by, bz + BL / 2 - 0.004, BW * 0.96, BH * 0.96, 0.011, 0.004, '#151617', { rough: 0.7 });
  const strap = (z) => {
    const g = rrect(BW + 0.0036, BH + 0.0056, 0.006),
      h = rrect(BW + 0.0006, BH + 0.0026, 0.0052);
    g.holes.push(h);
    const e = new T.ExtrudeGeometry(g, { depth: 0.017 * kk, bevelEnabled: false, curveSegments: 5 });
    e.translate(0, 0, z - 0.0085 * kk);
    K.add(e, '#2f332b', { kind: CLOTH, rough: 0.95, p: [0, by - 0.0012, 0] });
    K.box(BW * 0.12, by + BH / 2 + 0.0022, z, BW * 0.5, 0.0022, 0.0168 * kk, '#3a3f34', { kind: CLOTH, rough: 0.95 });
    K.box(-BW * 0.28, by + BH / 2 + 0.0026, z, 0.0032, 0.004, 0.0185 * kk, '#1a1b1b', { rough: 0.4 });
  };
  if (BL > 0.095) {
    strap(bz - BL * 0.24);
    strap(bz + BL * 0.24);
  } else strap(bz - BL * 0.02);
  // power leads and connector
  {
    const zb = bz + BL / 2,
      yb = by + BH * 0.12,
      yc = top * 0.55,
      zc = l + 0.018 * k;
    for (const x of [-1, 1])
      K.tube(
        [
          [x * 0.005, yb, zb - 0.002],
          [x * 0.0055, yb + 0.002, zb + 0.014],
          [x * 0.0045, yb - 0.014, zb + 0.024],
          [x * 0.0036, yc + 0.012, Math.max(zc, zb + 0.012) + 0.006],
          [x * 0.0036, yc, zc + 0.004],
        ],
        0.00185 * kk,
        x > 0 ? '#8c1f17' : '#121212',
        { rough: 0.45, n: 20, seg: 8 },
      ).tube(
        [
          [x * 0.0036, yc, zc - 0.012],
          [x * 0.005, yc - 0.004, l * 0.9],
          [x * 0.007, 0.002, l * 0.5],
        ],
        0.00185 * kk,
        x > 0 ? '#8c1f17' : '#121212',
        { rough: 0.45, n: 10, seg: 8 },
      );
    K.block(0, yc, zc - 0.004, 0.0165, 0.0085, 0.017, 0.002, '#b98a17', { rough: 0.45 });
    // balance lead
    K.tube([[BW * 0.3, yb, zb - 0.002], [BW * 0.36, yb - 0.006, zb + 0.009], [BW * 0.5, yb - 0.018, zb + 0.002], [BW * 0.53, yb - 0.012, zb - 0.02]], 0.0014, '#c7c2b4', { rough: 0.6, n: 12 });
    K.block(BW * 0.53, yb - 0.01, zb - 0.026, 0.004, 0.0075, 0.012, 0.0008, '#d5d0c2', { rough: 0.5 });
  }
  // camera between two side plates
  const camZ = -l * 1.02,
    camY = (top + armY) / 2 + 0.002 * kk,
    tilt = ((o.tilt ?? b.tilt) * Math.PI) / 180,
    big = { std: 1, clear: 1.24, wide: 1.02 }[s.cam] * kk;
  for (const x of [-1, 1]) {
    const sh = new T.Shape();
    sh.moveTo(-0.013 * kk, armY)
      .lineTo(0.009 * kk, armY)
      .lineTo(0.0125 * kk, camY)
      .lineTo(0.0085 * kk, top)
      .lineTo(-0.013 * kk, top)
      .lineTo(-0.013 * kk, armY);
    const g = new T.ExtrudeGeometry(sh, { depth: 0.0018 * kk, bevelEnabled: false });
    g.rotateY(Math.PI / 2).translate(x * 0.0135 * kk - 0.0009 * kk, 0, 0); // shape x becomes -z
    K.at(0, 0, camZ + 0.003).add(g, '#1a1b1d', { kind: FRAME });
    K.at();
  }
  K.at(0, camY, camZ, 0, tilt);
  K.block(0, 0, 0.002, 0.019 * big, 0.019 * big, 0.013 * kk, 0.002, s.cam === 'clear' ? '#2c3033' : '#1c1d1f', { rough: 0.5 });
  {
    const R = { std: 0.0062, clear: 0.0088, wide: 0.0078 }[s.cam] * kk,
      L = { std: 0.011, clear: 0.013, wide: 0.0085 }[s.cam] * kk,
      ax = (z, r, h, c, o2) => K.add(new T.CylinderGeometry(r, r, h, 28), c, { p: [0, 0, z], r: [Math.PI / 2, 0, 0], ...o2 });
    ax(-0.0045 * kk - L / 2, R, L, '#141516', { rough: 0.38 });
    for (let i = 0; i < 5; i++) ax(-0.0045 * kk - L * (0.25 + i * 0.12), R * 1.05, L * 0.05, '#1d1e20', { rough: 0.4 });
    ax(-0.0045 * kk - L, R * 1.02, L * 0.08, '#33363a', { metal: 0.8, rough: 0.35 });
    const g = new T.SphereGeometry(R * (s.cam === 'wide' ? 0.98 : 1.25), 24, 12, 0, 6.2832, 0, s.cam === 'wide' ? 1.45 : 0.78);
    g.scale(1, s.cam === 'wide' ? 0.75 : 0.55, 1).rotateX(-Math.PI / 2);
    g.translate(0, 0, s.cam === 'wide' ? 0 : R * 1.25 * 0.55 * 0.71 - R * 0.05);
    K.add(g, '#0a1020', { p: [0, 0, -0.0045 * kk - L * 1.02], rough: 0.04, metal: 1 });
  }
  K.at();
  // antennas
  const ant = (x, z, lean, side, len, cap) => {
    K.at(x, top * 0.8, z, 0, lean, side);
    K.cyl(0, len * 0.5, 0, 0.0014 * kk, len, '#141516', { rough: 0.5, seg: 8 }).cyl(0, 0.004, 0, 0.0034 * kk, 0.008, '#a8874a', { metal: 1, rough: 0.35, seg: 12 });
    if (cap === 'round') K.add(new T.SphereGeometry(0.0085 * kk, 20, 12), '#1a1b1d', { p: [0, len, 0], rough: 0.35 }).cyl(0, len - 0.004 * kk, 0, 0.0086 * kk, 0.005 * kk, '#1a1b1d', { rough: 0.35 });
    else if (cap === 'tall') K.cyl(0, len * 0.8, 0, 0.0052 * kk, len * 0.62, '#1f2124', { rough: 0.4 }).add(new T.SphereGeometry(0.0052 * kk, 16, 8), '#1f2124', { p: [0, len * 1.11, 0], rough: 0.4 });
    else if (cap === 'flat') K.block(0, len, 0, 0.019 * kk, 0.012 * kk, 0.0035 * kk, 0.002, '#1c1d1f', { rough: 0.4 });
    K.at();
  };
  if (s.link === 'far') ant(0, l * 0.9, 0.62, 0, 0.062 * kk, 'tall');
  else if (s.link === 'anti') {
    ant(-w * 0.62, l * 0.86, 0.5, 0.42, 0.044 * kk, 'round');
    ant(w * 0.62, l * 0.86, 0.5, -0.42, 0.044 * kk, 'round');
  } else ant(0, l * 0.9, 0.62, 0, 0.047 * kk, 'round');
  // receiver antennas in thin tubes, tied to the rear arms
  for (const x of [-1, 1]) {
    const h = s.link === 'anti' ? 1 : s.link === 'far' ? 1.45 : 1.1;
    K.tube([[x * w * 0.7, 0.001, l * 0.5], [x * a * 0.5, 0.003 * kk, a * 0.52], [x * a * 0.62, 0.02 * h * kk, a * 0.68], [x * a * 0.7, 0.045 * h * kk, a * 0.78]], 0.0008 * kk, x > 0 || s.link !== 'anti' ? '#c8c3b4' : '#c26a2e', { rough: 0.5, n: 16 });
    K.box(x * a * 0.52, 0.0005, a * 0.52, 0.013 * kk, 0.0085 * kk, 0.0028, '#141516', { rough: 0.5 });
  }
  // the load hangs under the frame, in the same place as the nose seen from the camera
  if (b.payload && !o.bare) {
    const n = loadSize(id),
      L = new Kit();
    if (id === 'bomber') {
      // release rail with two small canisters
      L.block(0, armY - 0.012 * kk, 0, 0.03, 0.01, 0.14 * k, 0.002, '#2c2e2c', { rough: 0.6 });
      for (const z of [-1, 1]) {
        L.at(0, armY - 0.012 * kk - 0.032, z * 0.045 * k + 0.05);
        L.turn([[-0.1, 0], [-0.099, 0.008], [-0.09, 0.019], [-0.02, 0.019], [-0.005, 0.01], [0.02, 0.011], [0.021, 0]], '#4c5136', { kind: LOAD });
        L.box(0, 0.022, -0.055, 0.008, 0.012, 0.02, '#7a7c78', { metal: 1, rough: 0.4 });
        L.at();
      }
    } else {
      loadKit(L, s.load);
      const up = loadLean(o.tilt ?? b.tilt);
      for (const g of L.g) g.applyMatrix4(lean(up)).scale(n, n, n).translate(0, 0.035, -0.07 * k);
      // cradle and straps between frame and load
      const lr = 0.0128 * n,
        ax = LOADS[s.load].r > 0.021 ? 0.021 - LOADS[s.load].r : (0.021 - LOADS[s.load].r) * 0.4,
        zp = PIV[1] * n - 0.07 * k,
        yAt = (z) => 0.035 + (PIV[0] + ax) * n - (z - zp) * Math.sin(up); // height of the load's axis under a point of the frame
      for (const z of [-0.62, 0.3]) {
        const ly = yAt(l * z),
          gap = armY - 0.0024 * kk - (ly + lr);
        if (gap > 0.001) K.box(0, ly + lr + gap / 2 - 0.002, l * z, 0.02 * kk, gap + 0.004, 0.018 * k, '#1b1c1c', { rough: 0.85 });
        const H2 = armY - (ly - lr) + 0.002,
          sh = rrect(lr * 2 + 0.005, H2, lr),
          h = rrect(lr * 2 + 0.0022, H2 - 0.0026, lr * 0.97);
        sh.holes.push(h);
        const e = new T.ExtrudeGeometry(sh, { depth: 0.0052 * kk, bevelEnabled: false, curveSegments: 8 });
        e.translate(0, ly - lr - 0.0012 + H2 / 2, l * z - 0.0026 * kk);
        K.add(e, '#191a1a', { rough: 0.6 });
      }
    }
    K.g.push(...L.g);
  }
  const body = new T.Mesh(K.build(), mat);
  body.castShadow = body.receiveShadow = true;
  grp.add(body);
  const lm = new T.MeshStandardMaterial({ map: label(Math.round((f.capacity * 1000) / 50) * 50, BL > 0.095), roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 });
  const lg = new T.PlaneGeometry(BL * 0.84, BH * 0.62),
    lh = lg.clone();
  lg.rotateY(Math.PI / 2).translate(BW / 2 + 0.0003, by, bz);
  lh.rotateY(-Math.PI / 2).translate(-BW / 2 - 0.0003, by, bz);
  const lb = new T.Mesh(mergeGeometries([lg, lh]), lm);
  grp.add(lb);
  // propellers
  const R = b.propD / 2,
    pc = PROPS[s.blades].c,
    pm = new T.MeshStandardMaterial({ color: pc, roughness: 0.38, metalness: 0 }),
    dm = new T.MeshLambertMaterial({ color: pc, map: blurTex(), transparent: true, depthWrite: false, side: T.DoubleSide }),
    dg = new T.CircleGeometry(R, 40).rotateX(-Math.PI / 2),
    geo = { 1: bladeGeo(R, 1, s.prop), [-1]: bladeGeo(R, -1, s.prop) },
    blades = [],
    discs = [];
  spots.forEach(([x, z], i) => {
    const d = i === 0 || i === 3 ? 1 : -1,
      m = new T.Mesh(geo[d], pm),
      c = new T.Mesh(dg, dm);
    m.position.set(x * a, yp, z * a);
    m.rotation.y = i * 1.3 + 0.35;
    m.castShadow = true;
    m.receiveShadow = true;
    c.position.set(x * a, yp + 0.001, z * a);
    c.visible = false;
    blades.push(m);
    discs.push(c);
    grp.add(m, c);
  });
  let was = false;
  grp.spin = (fast, broken) => {
    if (fast !== was || broken) {
      was = fast;
      blades.forEach((m) => (m.visible = !fast));
      discs.forEach((m) => (m.visible = fast));
    }
  };
  grp.free = () => {
    body.geometry.dispose();
    lb.geometry.dispose();
    dg.dispose();
    lm.map.dispose();
    lm.dispose();
    pm.dispose();
    dm.dispose();
    geo[1].dispose();
    geo[-1].dispose();
  };
  const low = body.geometry.boundingBox || (body.geometry.computeBoundingBox(), body.geometry.boundingBox);
  grp.low = low.min.y;
  grp.tris = body.geometry.attributes.position.count / 3 + (geo[1].attributes.position.count / 3) * 4;
  return grp;
}

// ---- the bench in the workshop ----
export class Stage {
  constructor(renderer) {
    this.r = renderer;
    this.mat = droneMaterial();
    const s = (this.scene = new T.Scene());
    this.cam = new T.PerspectiveCamera(30, 1.6, 0.02, 20);
    this.yaw = 0.75;
    this.pitch = 0.42;
    this.dist = 1;
    this.turn = 1;
    // a dim room with one lamp and a window, also used as what the metal reflects
    const env = new T.Scene(),
      wall = (w, h, x, y, z, ry, rx, c, k = 1) => {
        const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }));
        m.position.set(x, y, z);
        m.rotation.set(rx, ry, 0);
        env.add(m);
      };
    env.add(new T.Mesh(new T.SphereGeometry(8, 16, 12), new T.MeshBasicMaterial({ color: '#45433b', side: T.BackSide })));
    wall(16, 16, 0, -1.4, 0, 0, -Math.PI / 2, '#2c2a22');
    wall(2.6, 0.7, 0.4, 3, 0.4, 0, Math.PI / 2, '#fff3dc', 9);
    wall(2.4, 2.6, -5, 1.6, -1.5, Math.PI / 2, 0, '#bcd0dc', 3);
    wall(0.5, 3, 5, 1.4, 2.5, -Math.PI / 2, 0, '#ffe2b6', 1.6);
    const pg = new T.PMREMGenerator(renderer);
    s.environment = pg.fromScene(env, 0.02).texture;
    s.environmentIntensity = 1.15;
    pg.dispose();
    s.background = new T.Color('#0c0d0a');
    s.fog = new T.Fog('#0c0d0a', 1.1, 3.1);
    const key = (this.key = new T.DirectionalLight('#ffecd2', 2.7));
    key.position.set(0.5, 1.5, 0.35);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -0.42, right: 0.42, top: 0.42, bottom: -0.42, near: 0.4, far: 2.6 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.0012;
    key.shadow.radius = 5;
    const rim = new T.DirectionalLight('#a9c4d6', 0.9);
    rim.position.set(-1.3, 0.55, -1);
    s.add(key, rim, new T.HemisphereLight('#c9d2d6', '#5a5238', 0.55));
    this.bench(s);
    this.model = null;
  }
  bench(s) {
    // rubber mat with grid lines and cuts, on a worn plywood table
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d');
    g.fillStyle = '#3a4038';
    g.fillRect(0, 0, 1024, 1024);
    let r = 7;
    const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 4200; i++) {
      g.fillStyle = `rgba(${R() < 0.5 ? '15,16,13' : '120,118,98'},${R() * 0.06})`;
      g.fillRect(R() * 1024, R() * 1024, 2 + R() * 26, 1 + R() * 9);
    }
    g.strokeStyle = 'rgba(196,196,170,.2)';
    for (let i = 0; i <= 16; i++) {
      g.lineWidth = i % 4 ? 1 : 2.4;
      g.beginPath();
      g.moveTo(40 + i * 59, 40);
      g.lineTo(40 + i * 59, 984);
      g.moveTo(40, 40 + i * 59);
      g.lineTo(984, 40 + i * 59);
      g.stroke();
    }
    for (let i = 0; i < 70; i++) {
      const x = R() * 1024,
        y = R() * 1024,
        a = R() * 6.28,
        l = 20 + R() * 150;
      g.strokeStyle = `rgba(14,15,12,${0.15 + R() * 0.35})`;
      g.lineWidth = 0.8 + R();
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const x = R() * 1024,
        y = R() * 1024,
        q = 14 + R() * 50,
        w = g.createRadialGradient(x, y, 0, x, y, q);
      w.addColorStop(0, 'rgba(12,11,8,.4)');
      w.addColorStop(1, 'rgba(12,11,8,0)');
      g.fillStyle = w;
      g.fillRect(x - q, y - q, q * 2, q * 2);
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    const mat = new T.Mesh(new T.BoxGeometry(0.86, 0.004, 0.62), new T.MeshStandardMaterial({ map: t, roughness: 0.86 }));
    mat.position.y = -0.002;
    const w = document.createElement('canvas');
    w.width = w.height = 512;
    const h = w.getContext('2d');
    h.fillStyle = '#5b4a33';
    h.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      h.fillStyle = `rgba(${R() < 0.6 ? '30,23,14' : '150,124,84'},${R() * 0.13})`;
      h.fillRect(0, R() * 512, 512, 0.6 + R() * 3);
    }
    const wt = new T.CanvasTexture(w);
    wt.colorSpace = T.SRGBColorSpace;
    wt.wrapS = wt.wrapT = T.RepeatWrapping;
    wt.repeat.set(1.4, 2.4);
    const table = new T.Mesh(new T.BoxGeometry(2.3, 0.04, 1.5), new T.MeshStandardMaterial({ map: wt, roughness: 0.75 }));
    table.position.y = -0.0245;
    // tools around the drone
    const K = new Kit();
    K.at(0.31, 0.0095, 0.1, 0.5).add(new T.CylinderGeometry(0.0095, 0.0082, 0.085, 14), '#8c2f1a', { r: [Math.PI / 2, 0, 0], rough: 0.4 }).add(new T.CylinderGeometry(0.0022, 0.0022, 0.1, 8), '#a9abab', { p: [0, 0, -0.09], r: [Math.PI / 2, 0, 0], metal: 1, rough: 0.25 });
    K.at(0.335, 0.0065, 0.03, 0.62).add(new T.CylinderGeometry(0.0065, 0.006, 0.075, 14), '#2a2d30', { r: [Math.PI / 2, 0, 0], rough: 0.4 }).add(new T.CylinderGeometry(0.0014, 0.0014, 0.085, 8), '#a9abab', { p: [0, 0, -0.078], r: [Math.PI / 2, 0, 0], metal: 1, rough: 0.25 });
    K.at(-0.34, 0.021, -0.2).add(new T.TorusGeometry(0.021, 0.0095, 10, 28), '#17181a', { r: [Math.PI / 2, 0, 0], p: [0, -0.011, 0], rough: 0.6 }); // tape
    K.at(-0.36, 0.0205, 0.12, 0.4).add(new T.CylinderGeometry(0.026, 0.026, 0.041, 26), '#9a9b98', { metal: 0.9, rough: 0.4 }).add(new T.CylinderGeometry(0.031, 0.031, 0.003, 26), '#1d1e20', { p: [0, 0.02, 0] }).add(new T.CylinderGeometry(0.031, 0.031, 0.003, 26), '#1d1e20', { p: [0, -0.019, 0] });
    for (let i = 0; i < 6; i++) K.at(0.2 + ((i * 7) % 5) * 0.012, 0.0014, 0.23 + ((i * 3) % 4) * 0.01, i).add(new T.CylinderGeometry(0.0028, 0.0028, 0.0024, 10), '#5a5d60', { metal: 1, rough: 0.35 }).add(new T.CylinderGeometry(0.0013, 0.0013, 0.009, 8), '#5a5d60', { p: [0.005, 0, 0], r: [0, 0, Math.PI / 2], metal: 1, rough: 0.35 });
    for (let i = 0; i < 4; i++) K.at(-0.23 + i * 0.006, 0.0012, 0.25, 0.1 + i * 0.13).box(0, 0, 0, 0.0032, 0.0014, 0.13, '#16171a', { rough: 0.5 });
    // foam blocks the drone rests on
    this.pads = [];
    const tools = new T.Mesh(K.build(), droneMaterial());
    tools.material.userData.u.uP.value.w = 1;
    for (const m of [mat, table, tools]) {
      m.receiveShadow = true;
      m.castShadow = m === tools;
      s.add(m);
    }
    const pm = new T.MeshStandardMaterial({ color: '#54564c', roughness: 1 });
    for (let i = 0; i < 4; i++) {
      const p = new T.Mesh(new T.BoxGeometry(1, 1, 1), pm);
      p.castShadow = p.receiveShadow = true;
      this.pads.push(p);
      s.add(p);
    }
  }
  show(id, f, s, tilt) {
    if (this.model) {
      this.scene.remove(this.model);
      this.model.free();
    }
    paintMaterial(this.mat, s.paint, 1);
    const m = (this.model = droneModel(id, f, s, this.mat, { tilt }));
    const lift = Math.max(0.012, -m.low + 0.004),
      a = FRAMES[id].arm;
    m.position.y = lift;
    this.pads.forEach((p, i) => {
      const h = lift - 0.0062 * Math.sqrt(a / 0.0795);
      p.scale.set(0.014, h, 0.014);
      p.position.set((i & 1 ? 1 : -1) * a * 0.62, h / 2, (i & 2 ? 1 : -1) * a * 0.62);
      p.rotation.y = 0.785;
      p.visible = h > 0.012;
    });
    this.scene.add(m);
    this.focus = lift + 0.012;
    this.mid = FRAMES[id].payload && id !== 'bomber' ? -0.05 : 0; // the load sticks out in front
    this.size = ((a * 1.414 + FRAMES[id].propD / 2) / 0.176) * (this.mid ? 1.12 : 1);
  }
  hide() {
    this.scene.remove(this.model);
    this.model.free();
    this.model = null;
  }
  // the free part of the screen, 0..1: left edge and bottom edge taken by the page
  draw(dt, post, left = 0.5, bottom = 0.25) {
    if (!this.model) return;
    if (this.turn) this.yaw += dt * 0.22;
    const W = innerWidth,
      H = innerHeight,
      c = this.cam,
      free = Math.min((1 - left) * W, (1 - bottom) * H * 1.25) / H,
      d = (this.dist * (0.72 + 0.28 * this.size) * this.size) / Math.pow(this.size, 0.28) / Math.max(0.35, free);
    c.position.set(Math.sin(this.yaw) * Math.cos(this.pitch) * d, this.focus + Math.sin(this.pitch) * d, this.mid + Math.cos(this.yaw) * Math.cos(this.pitch) * d);
    c.lookAt(0, this.focus, this.mid);
    c.setViewOffset(W, H, (-left / 2) * W, (bottom / 2) * H, W, H);
    this.key.position.set(0.5, 1.5, 0.35);
    const u = post.u;
    u.mode.value = 2;
    u.q.value = 1;
    u.osdA.value = 0;
    u.dark.value = 0;
    u.hit.value = 0;
    u.expo.value = 0.95;
    u.sat.value = 1;
    const g = post.glare;
    post.glare = 0;
    post.render(this.scene, c, 0.3, 0);
    post.glare = g;
  }
}
