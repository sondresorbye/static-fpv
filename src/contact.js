import * as T from 'three';
import { sharedNoise } from './util.js';
import { clouds } from './look.js';
// Where things touch the ground: the soft dark under a vehicle and the mud it has pressed up, a small one under each soldier who is
// near, and the ruts behind those that drive. One instanced net of points for all of it. Each has nine heights of the ground, so it
// follows a slope and a hollow, and nothing is sent unless something has moved.
const CARS = 48,
  MEN = 36,
  RUTS = 110,
  N = CARS + MEN + RUTS,
  FAR = 150, // m, where the last of it has faded
  STEP = 2.6, // m between two pieces of a rut
  RAIL = { railcar: 1, railgun: 1 }, // these do not stand on the ground
  STILL = { nest: 1, mgpost: 1, mortar: 1, mortarpit: 1, crates: 1 }, // these never had wheels
  P = new T.Vector3(),
  SL = new T.Vector3();
export class Contact {
  constructor(scene, world) {
    this.W = world;
    const g = new T.PlaneGeometry(2, 2, 2, 2).rotateX(-Math.PI / 2),
      at = (k, n) => {
        const a = new T.InstancedBufferAttribute(new Float32Array(N * n), n);
        a.setUsage(T.DynamicDrawUsage);
        g.setAttribute(k, a);
        return a;
      };
    this.a = at('iA', 4); // x, z, sin and cos of the heading
    this.b = at('iB', 4); // half width, half length, what it is, how strong
    this.h = [at('iH', 3), at('iI', 3), at('iJ', 3)]; // heights: back, middle, front, each from right to left
    this.u = { uN: { value: sharedNoise() }, uHead: { value: 0 } };
    const m = new T.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 iA,iB; attribute vec3 iH,iI,iJ; uniform float uHead; varying vec2 vQ,vG; varying vec3 vK;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
        .replace(
          '#include <begin_vertex>',
          `vec2 l=position.xz, q=l*iB.xy; vec3 wx=vec3(max(-l.x,0.),1.-abs(l.x),max(l.x,0.)), wz=vec3(max(-l.y,0.),1.-abs(l.y),max(l.y,0.));
 vec3 transformed=vec3(iA.x+q.x*iA.w+q.y*iA.z,dot(wz,vec3(dot(iH,wx),dot(iI,wx),dot(iJ,wx)))+.03,iA.y+q.y*iA.w-q.x*iA.z);
 float D=distance(transformed,cameraPosition), str=iB.z>1.5?iB.w>0.?clamp((iB.w-uHead+${RUTS}.)/${RUTS / 2}.,0.,1.):0.:iB.w; vK=vec3(iB.z,str*(1.-smoothstep(iB.z>.5&&iB.z<1.5?30.:80.,iB.z>.5&&iB.z<1.5?46.:${FAR}.,D)),iB.x); vQ=q; vG=iB.xy; if(vK.y<=0.) transformed=vec3(0.,-900.,0.);`,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vQ,vG; varying vec3 vK; uniform sampler2D uN;')
        .replace(
          '#include <color_fragment>',
          `vec4 n=texture2D(uN,vQ*.31+vG); float a; vec3 c=vec3(.085,.062,.042)*(.6+.9*n.g);
 if(vK.x<.5){ vec2 e=abs(vQ)-(vG-1.5); float d=length(max(e,0.))+min(max(e.x,e.y),0.); float sh=smoothstep(.75,-.55,d), tr=smoothstep(.55,.1,abs(abs(vQ.x)-(vG.x-1.75)))*smoothstep(1.4,.5,d); float mud=tr*smoothstep(.3,.55,n.r)+.6*smoothstep(1.3,.0,d)*smoothstep(.42,.6,n.r);
  a=max(sh*.86,min(mud,1.)*.8); c*=1.-.9*sh; }
 else if(vK.x<1.5){ a=.62*smoothstep(1.,.1,length(vQ/vG)); c=vec3(.012,.012,.01); }
 else { float x=abs(abs(vQ.x)-(vK.z-.34)); a=smoothstep(.3,.16,x+(n.g-.5)*.25)*smoothstep(1.,.72,abs(vQ.y)/vG.y)*(.35+.5*smoothstep(.35,.6,n.r)); c*=.8+.3*step(.5,fract(vQ.y*5.2)); }
 diffuseColor=vec4(c,a*vK.y); if(diffuseColor.a<.01) discard;`,
        );
      clouds(s);
    };
    m.customProgramCacheKey = () => 'contact';
    const o = (this.o = new T.InstancedMesh(g, m, N)),
      I = new T.Matrix4();
    for (let i = 0; i < N; i++) o.setMatrixAt(i, I);
    o.frustumCulled = false;
    o.receiveShadow = true;
    o.renderOrder = -1;
    scene.add(o);
    this.clear();
  }
  clear() {
    this.key = new Float32Array(CARS * 5).fill(NaN);
    this.head = 0;
    this.b.array.fill(0);
    this.sent();
  }
  sent() {
    for (const a of [this.a, this.b, ...this.h]) a.needsUpdate = true;
  }
  // lays number i down. flat: height of a floor, or null for the ground. o: something whose tilt it takes over
  lay(i, x, z, yaw, w, l, kind, k, flat = null, o = null) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw),
      A = this.a.array,
      B = this.b.array;
    A[i * 4] = x;
    A[i * 4 + 1] = z;
    A[i * 4 + 2] = s;
    A[i * 4 + 3] = c;
    B[i * 4] = w;
    B[i * 4 + 1] = l;
    B[i * 4 + 2] = kind;
    B[i * 4 + 3] = k;
    for (let r = 0; r < 3; r++)
      for (let q = 0; q < 3; q++) {
        const a = (q - 1) * w,
          b = (r - 1) * l;
        this.h[r].array[i * 3 + q] = o ? P.set(a, 0, b).applyQuaternion(o.quaternion).y + o.position.y : flat === null ? this.W.height(x + a * c + b * s, z + b * c - a * s) : flat;
      }
  }
  draw(cars, men, eye) {
    const B = this.b.array,
      K = this.key;
    let on = false,
      any = this.head > 0;
    for (let i = 0; i < CARS; i++) {
      const v = cars[i],
        e = i * 5;
      if (!v || RAIL[v.type] || !v.o.visible || v.gone) {
        if (B[i * 4 + 3]) (B[i * 4 + 3] = 0), (K[e] = NaN), (on = true);
        continue;
      }
      any = true;
      const p = v.o.position;
      if (Math.abs(p.x - K[e]) + Math.abs(p.z - K[e + 1]) + Math.abs(p.y - K[e + 2]) < 0.03 && Math.abs(v.yaw - K[e + 3]) < 0.01) continue;
      const fell = K[e + 2] - p.y,
        up = p.y - this.W.height(p.x, p.z),
        deck = up > 0.4 || p.y < 0,
        // in the air or on its side it presses nothing down
        k = (deck && Math.abs(fell) > 0.12) || P.set(0, 1, 0).applyQuaternion(v.o.quaternion).y < 0.7 ? 0 : STILL[v.type] ? 0.8 : 1;
      K[e] = p.x;
      K[e + 1] = p.z;
      K[e + 2] = p.y;
      K[e + 3] = v.yaw;
      const b = v.type === 'gun' ? 1.4 : 0; // half of a field gun is a barrel in the air
      this.lay(i, p.x - Math.sin(v.yaw) * b, p.z - Math.cos(v.yaw) * b, v.yaw, v.d.size[0] / 2 + 1.3, v.d.size[2] / 2 + 1.3 - b, 0, k, null, deck ? v.o : null);
      on = true;
      if (v.alive && !deck && !STILL[v.type] && v.type !== 'moto') {
        const r = (v.rut ||= { x: p.x, z: p.z }),
          d = Math.hypot(p.x - r.x, p.z - r.z);
        if (d > STEP) {
          if (d < 9) {
            const j = CARS + MEN + (this.head++ % RUTS);
            this.lay(j, (p.x + r.x) / 2 - Math.sin(v.yaw) * 1.5, (p.z + r.z) / 2 - Math.cos(v.yaw) * 1.5, Math.atan2(p.x - r.x, p.z - r.z), v.d.size[0] / 2 + 0.05, d * 0.72, 2, this.head);
          }
          r.x = p.x;
          r.z = p.z;
        }
      }
    }
    this.u.uHead.value = this.head;
    let n = CARS;
    for (const m of men) {
      if (m.gone || (m.act && m.act.on)) continue;
      const dx = m.x - eye.x,
        dz = m.z - eye.z;
      if (dx * dx + dz * dz > 2100 || Math.abs(m.y - eye.y) > 46) continue;
      const lies = m.s === 'prone' || !m.alive,
        t = (m.tread ||= { x: 1e9, z: 0, y: 0, a: 0, b: 0 });
      // the slope is asked for again when he has gone a hand's breadth
      if (Math.abs(t.x - m.x) + Math.abs(t.z - m.z) > 0.2) {
        if (m.floor === undefined) this.W.slope(m.x, m.z, SL), (t.a = -SL.x / SL.y), (t.b = -SL.z / SL.y);
        else t.a = t.b = 0;
        t.x = m.x;
        t.z = m.z;
      }
      const w = lies ? 0.5 : 0.52,
        l = lies ? 1.05 : 0.56,
        s = Math.sin(m.yaw),
        c = Math.cos(m.yaw),
        A = this.a.array;
      A[n * 4] = m.x;
      A[n * 4 + 1] = m.z;
      A[n * 4 + 2] = s;
      A[n * 4 + 3] = c;
      B[n * 4] = w;
      B[n * 4 + 1] = l;
      B[n * 4 + 2] = 1;
      B[n * 4 + 3] = 1;
      for (let r = 0; r < 3; r++)
        for (let q = 0; q < 3; q++) {
          const a = (q - 1) * w,
            b = (r - 1) * l;
          this.h[r].array[n * 3 + q] = m.y + t.a * (a * c + b * s) + t.b * (b * c - a * s);
        }
      on = true;
      if (++n === CARS + MEN) break;
    }
    // no more of the net than there is something to draw with, and no call at all when nothing stands here
    this.o.visible = any || n > CARS;
    this.o.count = this.head ? N : n;
    for (; n < CARS + MEN; n++) if (B[n * 4 + 3]) (B[n * 4 + 3] = 0), (on = true);
    if (on) this.sent();
  }
}
