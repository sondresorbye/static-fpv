// The open sea: one mesh and one shader, and the same formula in the game's own arithmetic, so a wave is exactly where it is seen.
// It lies LEVEL metres over the map, higher than any hill, and the land is not drawn while it is there. Everything that asks the world how
// high the ground is gets the water.
// The ship stands still in the world and the sea runs past it (`way`): nobody can see the difference, and nothing drives off the map.
import * as T from 'three';
import { rng, clamp } from '../util.js';
import { Storm } from './storm.js';
export const LEVEL = 80;
// where they run to, length, height from the middle to the top, and how pointed. The first two are the swell that the ship moves to
const WAVES = [
    [0.56, -0.83, 118, 2.7, 1.1],
    [0.2, -0.98, 71, 1.5, 1.3],
    [0.83, -0.56, 39, 0.75, 1.5],
    [-0.12, -0.99, 23, 0.42, 1.6],
    [0.68, -0.73, 13.5, 0.22, 1.6],
  ].map(([x, z, len, a, b]) => {
    const k = (2 * Math.PI) / len,
      n = Math.hypot(x, z),
      e = Math.exp(-2 * b);
    return { x: (x / n) * k, z: (z / n) * k, w: Math.sqrt(9.81 * k), a: (2 * a) / (1 - e), b, e, h: a };
  }),
  f = (v) => v.toFixed(6),
  GLSL = WAVES.map((w, i) => `{ float s=dot(p,vec2(${f(w.x)},${f(w.z)}))-t*${f(w.w)}, e=exp(${f(w.b)}*(sin(s)-1.))*${f(w.a)}*${i > 2 ? 'far' : '1.'}; o.x+=e-${f(w.a * w.e + w.h)}*${i > 2 ? 'far' : '1.'}; o.yz+=e*${f(w.b)}*cos(s)*vec2(${f(w.x)},${f(w.z)}); }`).join('\n ');
export class Sea {
  // speed: how fast the ship goes, m/s towards +z
  constructor(S, o = {}) {
    this.S = S;
    this.W = S.G.world;
    this.t = 40;
    this.way = 0;
    this.speed = o.speed ?? 3.5;
    this.top0 = new T.Color(...(o.top || [0.06, 0.08, 0.1]));
    this.u = {
      t: { value: 0 },
      way: { value: 0 },
      c: { value: new T.Vector3() },
      map: { value: grain() },
      sky: { value: new T.Color() },
      top: { value: new T.Color(...(o.top || [0.06, 0.08, 0.1])) },
      fog: { value: new T.Vector4() },
      sun: { value: new T.Vector3() },
      sc: { value: new T.Color() },
      hull: { value: new T.Vector3(1e6, 0, 0) }, // x, z, 1 when there is a ship
      turn: { value: new T.Vector2(1, 0) }, // cos and sin of the way it lies
    };
    this.mesh = this.make();
    S.stage.g.add(this.mesh);
    this.land();
    const W = this.W;
    W.height = (x, z) => this.h(x, z);
    S.stage.undo.push(() => {
      delete W.height;
      this.u.map.value.dispose();
      this.mesh.material.dispose();
    });
  }
  // the height of the water, in the world
  h(x, z) {
    let y = LEVEL;
    const q = z + this.way;
    for (let i = 0; i < WAVES.length; i++) {
      const w = WAVES[i];
      y += w.a * (Math.exp(w.b * (Math.sin(x * w.x + q * w.z - this.t * w.w) - 1)) - w.e) - w.h;
    }
    return y;
  }
  // only the long ones: what a ship of this size feels
  swell(x, z) {
    let y = 0;
    const q = z + this.way;
    for (let i = 0; i < 2; i++) {
      const w = WAVES[i];
      y += w.a * (Math.exp(w.b * (Math.sin(x * w.x + q * w.z - this.t * w.w) - 1)) - w.e) - w.h;
    }
    return y;
  }
  // the land: on no layer, so that neither the camera nor the sun draws it, whatever the rest of the game thinks of `visible`
  land() {
    const sc = this.W.scene,
      l = [],
      was = sc.onBeforeRender;
    for (const o of sc.children) {
      if (o.isPointLight) break; // what comes after it belongs to the game and not to the map
      if (o.isLight || o.isCamera || o.info || // o.info: the soldiers
         (o.type === 'Object3D' && !o.children.length) || (o.material && o.material.isShaderMaterial)) continue;
      o.traverse((q) => (l.push([q, q.layers.mask]), (q.layers.mask = 0)));
    }
    sc.onBeforeRender = () => {}; // no grass and no trees to put out
    this.S.stage.undo.push(() => {
      for (const [q, m] of l) q.layers.mask = m;
      sc.onBeforeRender = was;
    });
  }
  make() {
    // rings round the camera: small triangles near it and large ones out where the haze is
    // how fine it is follows the graphics setting
    const Q = this.S.G.set.quality,
      N = Q === 'low' ? 144 : Q === 'high' ? 288 : 224,
      M = Q === 'low' ? 88 : 132,
      grow = Q === 'low' ? [60, 1.047, 1.115] : [92, 1.0305, 1.075],
      p = new Float32Array((N * M + 1) * 3),
      ix = [];
    let r = 0.7;
    for (let j = 0; j < M; j++) {
      for (let i = 0; i < N; i++) {
        const a = ((i + (j % 2) * 0.5) / N) * Math.PI * 2,
          k = (j * N + i) * 3;
        p[k] = Math.cos(a) * r;
        p[k + 2] = Math.sin(a) * r;
      }
      r *= j < grow[0] ? grow[1] : grow[2]; // about two kilometres
      r += 0.22;
    }
    for (let i = 0; i < N; i++) ix.push(N * M, (i + 1) % N, i);
    for (let j = 0; j < M - 1; j++)
      for (let i = 0; i < N; i++) {
        const a = j * N + i,
          b = j * N + ((i + 1) % N),
          c = a + N,
          d = b + N;
        j % 2 ? ix.push(a, b, d, a, d, c) : ix.push(a, b, c, b, d, c);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setIndex(ix);
    const wave = `vec3 wave(vec2 p,float t,float far){ vec3 o=vec3(0.);\n ${GLSL}\n return o; }`,
      m = new T.Mesh(
        g,
        new T.ShaderMaterial({
          defines: Q === 'low' ? { LOW: 1 } : {},
          uniforms: this.u,
          vertexShader: `uniform float t,way; uniform vec3 c; varying vec3 w; varying float hy;
${wave}
void main(){ vec2 q=position.xz+c.xz; float d=length(position.xz); float far=1.-smoothstep(130.,420.,d); vec3 h=wave(q+vec2(0.,way),t,far); hy=h.x; w=vec3(q.x,${LEVEL.toFixed(1)}+h.x-d*d*2.2e-6,q.y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
          fragmentShader: `uniform float t,way; uniform sampler2D map; uniform vec3 sky,top,sun,sc,hull; uniform vec2 turn; uniform vec4 fog; varying vec3 w; varying float hy;
${wave}
void main(){
 vec3 V=w-cameraPosition; float d=length(V); V/=d; vec2 p=w.xz+vec2(0.,way); float far=1.-smoothstep(130.,420.,d);
 vec3 h=wave(p,t,far);
 // small water on the large: two scales that run with the wind at different speeds
 vec2 dr=vec2(.42,-.9)*t; const mat2 A=mat2(.93,.367,-.367,.93), B=mat2(.788,-.616,.616,.788); // turned, or the repeats show as a grid
 vec4 a=texture2D(map,A*(p-dr*2.1)*.043), b=texture2D(map,B*(p-dr*3.4)*.137), e=texture2D(map,(p-dr*1.3)*.0113); a.xy=(a.xy-.5)*A; b.xy=(b.xy-.5)*B;
 float near=1.-smoothstep(20.,240.,d);
 vec2 s=h.yz+a.xy*.62*mix(.55,1.,near)+b.xy*.46*near+(e.xy-.5)*.3;
 vec3 n=normalize(vec3(-s.x,1.,-s.y)); float nv=max(dot(n,-V),0.); n=normalize(n-V*max(0.,.03-dot(n,-V)));
 float fr=.02+.98*pow(max(0.,1.-max(dot(n,-V),0.)),5.); fr*=mix(1.,.62,smoothstep(40.,400.,d));
 vec3 R=reflect(V,n); R.y=abs(R.y); vec3 rs=mix(sky*1.05,top,smoothstep(0.,.55,R.y));
 // deep water, and light that comes through the top of a wave when it stands between you and the sky
 float up=smoothstep(-1.2,4.6,hy); float thin=up*up*(.35+.65*pow(max(0.,dot(normalize(vec3(V.x,0.,V.z)),normalize(vec3(sun.x,0.,sun.z)))),2.));
 vec3 deep=vec3(.007,.014,.017)+vec3(.010,.021,.023)*up, body=deep+vec3(.020,.060,.056)*thin*(.35+length(sky)*1.2)*(.5+.5*a.z);
 float gl=pow(max(dot(R,sun),0.),90.)*1.6+pow(max(dot(R,sun),0.),14.)*.12;
 vec3 c=mix(body,rs,fr)+sc*gl*(.3+fr);
 // foam: on the tops that are about to break, in long streaks down the wind, and what the ship leaves
 vec2 wd=normalize(vec2(.42,-.9)); vec2 q=vec2(dot(p,wd)*.016-t*.02,dot(p,vec2(-wd.y,wd.x))*.13); 
#ifdef LOW
 float st=.4*texture2D(map,q).w;
#else
 float st=texture2D(map,q).w*texture2D(map,q*vec2(2.3,.47)+.3).w;
#endif

 float web=a.w*.62+b.w*.38, br=smoothstep(1.7,4.3,hy+(e.z-.5)*5.)*smoothstep(-.12,.24,dot(h.yz,wd)*-1.+.12+(e.w-.5)*.4);
 float fo=smoothstep(.62-br*.6,.98-br*.45,web+br*.42)*max(br,.0)+smoothstep(.2,.62,st)*.34*(.4+.6*up);
 if(hull.z>.5){ vec2 l=w.xz-hull.xy; l=vec2(l.x*turn.x-l.y*turn.y,l.x*turn.y+l.y*turn.x); float A=abs(l.x), Z=l.y; if(A<8.1&&Z<24.&&Z>-54.) discard; float hw=9.6*(1.-pow(clamp((Z-26.)/36.,0.,1.),2.2))*step(-61.,Z);
  float o=A-hw; float side=step(-62.,Z)*step(Z,63.); float bow=exp(-abs(A-(1.5+(62.-Z)*.42))/(1.2+(62.-Z)*.06))*step(Z,63.)*exp(-max(0.,62.-Z)/46.);
  float ww=9.+max(0.,-60.-Z)*.09, wake=smoothstep(ww+2.,ww-3.,A)*step(Z,-58.)*exp((Z+58.)/170.);
  float k=side*exp(-max(o,0.)/2.6)*1.05+bow*1.1+wake*1.0; fo=max(fo,smoothstep(.95-k,1.45-k*.8,web+.35)*min(1.,k*1.5)); c=mix(c,vec3(.03,.08,.078)*(.6+length(sky)),wake*.5); }
 fo=clamp(fo,0.,1.)*mix(1.,.55,smoothstep(60.,500.,d));
 vec3 L=sky*.95+top*1.3+sc*.16*max(0.,dot(n,sun)); c=mix(c,L*(.72+.4*b.z),fo*.92);
 float F=1.-exp(-d*fog.w*d*fog.w); c=mix(c,fog.xyz,F); gl_FragColor=vec4(c,1.); }`,
        }),
      );
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = false;
    return m;
  }
  step(dt) {
    this.t += dt;
    this.way += this.speed * dt;
    this.look();
  }
  // what the shader needs for this picture
  look() {
    const u = this.u,
      W = this.W,
      c = this.S.G.cam.position,
      g = W.scene.fog;
    u.t.value = this.t;
    u.way.value = this.way;
    u.c.value.copy(c);
    u.sky.value.copy(g.color);
    u.top.value.copy(this.top0).multiplyScalar(Math.min(1, g.color.g / 0.18));
    u.fog.value.set(g.color.r, g.color.g, g.color.b, g.density);
    u.sun.value.copy(W.sunDir);
    u.sc.value.copy(W.sun.color).multiplyScalar(W.sun.intensity);
  }
}
// One picture for all the small water, that fits itself on all sides. xy: slope, z: height, w: a web of foam
function grain() {
  const N = 256,
    R = rng(1912),
    d = new Uint8Array(N * N * 4),
    W = [];
  for (let i = 0; i < 34; i++) {
    const a = Math.round((R() - 0.5) * 2 * (3 + i * 0.5)),
      b = -Math.round(2 + R() * (3 + i * 0.6)),
      k = Math.hypot(a, b);
    W.push([a, b, R() * 6.28, 1 / Math.pow(k, 1.25), k]);
  }
  const C = 11,
    pt = Array.from({ length: C * C }, () => [R(), R()]);
  const H = new Float32Array(N * N);
  let m = 0;
  const cs = Array.from({ length: N }, (_, i) => Math.sin((i / N) * 2 * Math.PI)),
    sn = (i) => cs[((i % N) + N) % N];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let h = 0;
      for (const [a, b, p, s] of W) h += s * (1 - 2 * Math.abs(sn(Math.round(a * x + b * y + p * 40))));
      H[y * N + x] = h;
      m = Math.max(m, Math.abs(h));
    }
  const at = (x, y) => H[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4,
        u = (x / N) * C,
        v = (y / N) * C,
        I = Math.floor(u),
        J = Math.floor(v);
      let a = 9,
        b = 9;
      for (let j = -1; j < 2; j++)
        for (let i = -1; i < 2; i++) {
          const q = pt[((J + j + C) % C) * C + ((I + i + C) % C)],
            e = Math.hypot(I + i + q[0] - u, J + j + q[1] - v);
          e < a ? ((b = a), (a = e)) : e < b && (b = e);
        }
      d[k] = clamp(128 + ((at(x + 1, y) - at(x - 1, y)) / m) * 420, 0, 255);
      d[k + 1] = clamp(128 + ((at(x, y + 1) - at(x, y - 1)) / m) * 420, 0, 255);
      d[k + 2] = clamp(128 + (at(x, y) / m) * 150, 0, 255);
      d[k + 3] = clamp((1 - Math.min(1, (b - a) * 2.1)) * 175 + (at(x * 3, y * 3) / m) * 90 + 40, 0, 255);
    }
  const t = new T.DataTexture(d, N, N);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
// The weather over it: the rain, the gusts and the drops on the lens from storm.js, without its river
export class Gale extends Storm {
  makeWater() {
    this.wu = { time: { value: 0 }, sky: { value: new T.Color() }, sun: { value: new T.Vector3() }, sc: { value: new T.Color() } };
    return null;
  }
  // wet: 0 to 1, how much of the sea is on the lens just now. It runs off again in a second or two
  splash(k) {
    this.wet = Math.max(this.wet || 0, k);
  }
  update(dt) {
    super.update(dt);
    // below deck: no rain falls there, and the lens dries
    if (this.dry) (this.fallen.visible = false), (this.k *= Math.exp(-dt * 2));
    this.wet = (this.wet || 0) * Math.exp(-dt * 0.9);
    this.G.post.u.rain.value.x += this.wet;
    // the sea dries on the glass: slowly from the air, fast after a splash. A new drone has a clean one
    if (this.sent !== this.G.sent) (this.sent = this.G.sent), (this.salt = 0);
    this.salt = Math.min(1, this.salt + dt * (0.016 + this.wet * 0.16));
    this.G.post.u.salt.value = this.G.lost || this.S.view ? 0 : this.salt;
  }
}
