import * as T from 'three';
import { clouds } from './look.js';
import { surface, SURF_HEAD, SURF_NORMAL } from './surface.js';
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
export function rng(s) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const H = new Float32Array(65536);
{
  const r = rng(77);
  for (let i = 0; i < 65536; i++) H[i] = r();
}
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z);
  let u = x - i,
    v = z - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const a = i & 255,
    b = (i + 1) & 255,
    c = (j & 255) << 8,
    d = ((j + 1) & 255) << 8;
  return lerp(lerp(H[a | c], H[b | c], u), lerp(H[a | d], H[b | d], u), v);
}
export const fbm = (x, z, o = 4) => {
  let s = 0,
    a = 0.5;
  for (let i = 0; i < o; i++) {
    s += a * noise(x, z);
    x = x * 2.03 + 17.1;
    z = z * 2.03 + 9.7;
    a *= 0.5;
  }
  return s;
};

// Collects boxes and prisms into one vertex coloured mesh.
const gA = new T.Vector3(),
  gB = new T.Vector3(),
  gC = new T.Vector3(),
  gN = new T.Vector3(),
  gE = new T.Vector3(),
  COLS = new Map(); // '#a1b2c3' as numbers
export class Geo {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.m = new T.Matrix4();
    this.nm = new T.Matrix3();
    this.col = new T.Color();
  }
  at(x, y, z, yaw = 0, pitch = 0, roll = 0) {
    this.m.makeRotationFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')).setPosition(x, y, z);
    return this;
  }
  set(m) {
    this.m.copy(m);
    return this;
  }
  tri(a, b, c, col, sh = 1) {
    // called some ten thousand times when a part is set up again after a failure, so nothing new is made here
    const A = gA.fromArray(a).applyMatrix4(this.m),
      B = gB.fromArray(b).applyMatrix4(this.m),
      C = gC.fromArray(c).applyMatrix4(this.m),
      n = gN.copy(B).sub(A).cross(gE.copy(C).sub(A)).normalize();
    let k = COLS.get(col);
    if (!k) {
      k = new T.Color().set(col);
      if (typeof col === 'string') COLS.set(col, k);
    }
    this.col.copy(k).multiplyScalar(sh);
    for (let i = 0; i < 3; i++) {
      const v = i ? (i > 1 ? C : B) : A;
      this.p.push(v.x, v.y, v.z);
      this.n.push(n.x, n.y, n.z);
      this.c.push(this.col.r, this.col.g, this.col.b);
    }
  }
  quad(a, b, c, d, col, sh) {
    this.tri(a, b, c, col, sh);
    this.tri(a, c, d, col, sh);
  }
  hexa(v, col) {
    const q = (a, b, c, d) => this.quad(v[a], v[b], v[c], v[d], col);
    q(0, 1, 2, 3);
    q(7, 6, 5, 4);
    q(4, 5, 1, 0);
    q(6, 7, 3, 2);
    q(5, 6, 2, 1);
    q(7, 4, 0, 3);
  }
  // box centred on (x,y,z) with full sizes; tx/tz shrink the top
  box(x, y, z, w, h, d, col, tx = 1, tz = 1, sx = 0, sz = 0) {
    w /= 2;
    h /= 2;
    d /= 2;
    const W = w * tx,
      D = d * tz;
    this.hexa(
      [
        [x - W + sx, y + h, z + D + sz],
        [x + W + sx, y + h, z + D + sz],
        [x + W + sx, y + h, z - D + sz],
        [x - W + sx, y + h, z - D + sz],
        [x - w, y - h, z + d],
        [x + w, y - h, z + d],
        [x + w, y - h, z - d],
        [x - w, y - h, z - d],
      ],
      col,
    );
    return this;
  }
  cyl(x, y, z, r, h, col, seg = 10, axis = 'y', r2 = r) {
    const P = (a, t, rr) => {
      const c = Math.cos(a) * rr,
        s = Math.sin(a) * rr;
      return axis === 'y' ? [x + c, y + t, z + s] : axis === 'x' ? [x + t, y + c, z + s] : [x + s, y + c, z + t];
    };
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * 6.2832,
        b = ((i + 1) / seg) * 6.2832;
      this.quad(P(a, -h / 2, r), P(a, h / 2, r2), P(b, h / 2, r2), P(b, -h / 2, r), col);
      const o = [x, y, z],
        e = [x, y, z],
        k = axis === 'y' ? 1 : axis === 'x' ? 0 : 2;
      o[k] += h / 2;
      e[k] -= h / 2;
      this.tri(o, P(b, h / 2, r2), P(a, h / 2, r2), col);
      this.tri(e, P(a, -h / 2, r), P(b, -h / 2, r), col);
    }
    return this;
  }
  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}
// Tileable grey noise used to break up flat surfaces.
export function noiseTexture(size = 256) {
  const d = new Uint8Array(size * size * 4),
    r = rng(5),
    g = [];
  for (let o = 0; o < 6; o++) {
    const n = 4 << o;
    g.push({ n, v: Float32Array.from({ length: n * n }, r) });
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let s = 0,
        a = 0.5,
        s2 = 0;
      g.forEach(({ n, v }, o) => {
        const fx = (x / size) * n,
          fy = (y / size) * n,
          i = fx | 0,
          j = fy | 0;
        let u = fx - i,
          w = fy - j;
        u = u * u * (3 - 2 * u);
        w = w * w * (3 - 2 * w);
        const q = lerp(lerp(v[j * n + i], v[j * n + ((i + 1) % n)], u), lerp(v[((j + 1) % n) * n + i], v[((j + 1) % n) * n + ((i + 1) % n)], u), w);
        s += q * a;
        if (o > 2) s2 += q * 0.33;
        a *= 0.62;
      });
      const k = (y * size + x) * 4;
      d[k] = clamp((s / 1.24) * 255, 0, 255);
      d[k + 1] = clamp(s2 * 255, 0, 255);
      d[k + 2] = r() * 255;
      d[k + 3] = 255;
    }
  const t = new T.DataTexture(d, size, size);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
let NT;
export const sharedNoise = () => NT || (NT = noiseTexture());
// Painted steel: flat paint on plates with weld lines between them, and rust that runs down from the welds in a few places. No grain in it, that
// reads as wood
const STEEL = `#include <color_fragment>
 vec2 pq = vWN.y>.7? vW.xz : vWN.x>vWN.z? vW.zy : vW.xy; float g1 = texture2D(uN,pq*.11).r, g2=texture2D(uN,pq*.43).g, nf=1.-smoothstep(9.,20.,vViewPosition.z);
 vec4 S1=texture2D(uS,pq*.47+g1*.3); vec2 pw=fwidth(pq); float px=max(pw.x,pw.y)+1e-5;
 float ry=pq.y/1.38+.09, row=floor(ry), cx=pq.x/3.1+fract(row*.618)+.13, ph=hash(vec2(row,floor(cx))), ex=(.5-abs(fract(cx)-.5))*3.1, ey=(.5-abs(fract(ry)-.5))*1.38, em=min(ex,ey), jn=line(em,.011,px);
 float wd=smoothstep(.42,.72,g1*.6+g2*.4), wl=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(vec3(wl),diffuseColor.rgb,.86)*(.9+.2*g1+.06*g2)*(.95+.1*ph)*(1.-.1*S1.g*nf);
 gH=(S1.r-.5)*.0012*nf+jn*.004+.011*smoothstep(0.,.42,em);
 if(vWN.y>.7) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.13,.105)*(.7+.6*g2),.12+.26*wd);
 else { // where it runs: from one weld and down, in some places and not in others
  float dn=(1.-fract(ry))*1.38, c1=texture2D(uN,vec2(pq.x*.31+ph,row*.213)).g, c0=texture2D(uN,vec2(pq.x*.047,row*.31+.2)).r, gt=smoothstep(.5,.6,c0), ln=1.9*smoothstep(.5,.66,c1)*gt, ru=(1.-smoothstep(0.,ln+.01,dn))*smoothstep(.1,.5,ln);
  diffuseColor.rgb*=1.-.13*smoothstep(.42,.7,c0)*(1.-smoothstep(.1,1.2,dn)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.082,.042)*(.7+.6*g2),ru*.8); }
 diffuseColor.rgb*=1.-.3*jn; float ch=smoothstep(.66,.74,g2*.55+S1.a*.3+g1*.1); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.125,.062,.036)*(.7+.7*S1.r),ch*.75); /*painted*/`;
// Vertex coloured matte material with world space grime and a fine relief. steel: painted steel instead of wood, stone and cloth.
export function matte(opts = {}) {
  const { local, steel } = opts;
  const o = { ...opts };
  delete o.local;
  delete o.steel;
  const m = new T.MeshLambertMaterial({ vertexColors: true, ...o });
  m.onBeforeCompile = (s) => {
    s.uniforms.uN = { value: sharedNoise() };
    s.uniforms.uS = { value: surface() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n mat4 mW = modelMatrix;\n#ifdef USE_INSTANCING\n mW = modelMatrix*instanceMatrix;\n#endif\n vW = ${local ? 'position' : '(mW*vec4(position,1.)).xyz'}; vWN = abs(${local ? 'normal' : 'mat3(mW)*normal'});`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform sampler2D uN;\n' + SURF_HEAD)
      .replace(
        '#include <color_fragment>',
        steel
          ? STEEL
          : `#include <color_fragment>\n vec2 pq = vWN.y>.7? vW.xz : vWN.x>vWN.z? vW.zy : vW.xy; float g1 = texture2D(uN,pq*.11).r, nf=1.-smoothstep(9.,20.,vViewPosition.z);
 vec4 S1=texture2D(uS,pq*.47+g1*.3), S2=vec4(.5,0.,.5,.5); if(nf>0.) S2=mix(S2,texture2D(uS,mat2(.8,.6,-.6,.8)*pq*2.1),nf);
 // grain, pits and scratches, now and then a crack. g2 is spread like the noise it stands in for
 float gr=(S1.r-.5)*.5+(S2.r-.5)*.6, g2=.492+(S1.a-.5)*.3+gr*.55; diffuseColor.rgb*=(.5+.62*g1+.5*g2)*(1.-.4*S1.g*smoothstep(.45,.6,g1)-.25*S2.g);
 gH=(S1.r-.5)*.006+(S2.r-.5)*.0026*nf;
 // worn paint, dust on everything that faces up, dirt that has run down the sides: here a lot, there nothing
 float wl=dot(diffuseColor.rgb,vec3(.3,.6,.1)), wd=smoothstep(.42,.72,g1*.6+g2*.4); diffuseColor.rgb=mix(vec3(wl),diffuseColor.rgb,.78);
 if(vWN.y>.7) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.125,.092)*(.6+.8*g2+gr*.4),.18+.4*wd);
 else { float st=texture2D(uS,vec2(pq.x*.37,pq.y*.11)).b; diffuseColor.rgb*=.94-vec3(.35,.36,.38)*smoothstep(.5,1.05,st*.6+S1.a*.25+(g1-.35)*.9); }`,
      )
      .replace('#include <normal_fragment_maps>', SURF_NORMAL)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=clamp(1.+gR*.9,.5,1.5);');
    // paint has a little shine where one looks along it
    if (steel) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '{ float fr=1.-max(0.,dot(normal,normalize(vViewPosition))); fr=max(0.,fr); fr*=fr; outgoingLight+=reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.04))*fr*fr*fr*.12; }\n#include <opaque_fragment>');
    clouds(s);
  };
  // or three.js takes the two for the same shader, and the one that is drawn first decides for both
  m.customProgramCacheKey = () => 'matte' + !!local + (steel ? 'steel' : '');
  return m;
}
// Many of the same thing in one draw call. It never shares a material with a single thing, not even the one for its shadow: three.js
// then looks for the right shader again at every change between the two, more than a millisecond in each picture.
export function crowd(geo, n, opts) {
  const m = new T.InstancedMesh(geo.build(), matte(opts), n);
  m.customDepthMaterial = new T.MeshDepthMaterial();
  return m;
}
