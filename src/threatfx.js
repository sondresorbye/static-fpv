import * as T from 'three';
import { Geo, matte } from './util.js';
// What the threats look like: glowing streaks for everything that is fired, and the few models the game did not have.
const MAX = 420,
  R = Math.random,
  rr = (a, b) => a + R() * (b - a);
export class ThreatFX {
  constructor(scene, fx) {
    this.fx = fx;
    // Every streak is one instance of a quad that turns towards the camera. It keeps a smallest size in pixels, so a round
    // far away is still seen, and it has round ends, so a round coming straight at you is a dot.
    const g = (this.g = new T.InstancedBufferGeometry());
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
      a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    };
    this.a = at('sa'); // head, radius
    this.b = at('sb'); // tail, smallest radius on screen
    this.c = at('sc'); // colour, strength
    g.instanceCount = 0;
    this.u = { px: { value: 0.0035 }, haze: { value: 0 } };
    this.fog = scene.fog;
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: this.u,
      vertexShader: `attribute vec4 sa,sb,sc; uniform float px,haze; varying vec2 q; varying float l,far; varying vec4 c;
// A round (radius below 0) that passes close by is on the picture for a moment only: it grows no wider than it is at 12 m, and thinner after that
float wide(float z,float r,float m){ return r>0.?max(r/z,m):max(-r/max(z,12.),m)*mix(.4,1.,smoothstep(2.,14.,z)); }
void main(){ vec3 h=(viewMatrix*vec4(sa.xyz,1.)).xyz, t=(viewMatrix*vec4(sb.xyz,1.)).xyz; const float N=-.12;
 c=sc; c.a*=exp(haze*.5*(h.z+t.z)); if(h.z>N&&t.z>N){ gl_Position=vec4(2.,2.,2.,1.); return; }
 if(h.z>N) h=mix(t,h,(N-t.z)/(h.z-t.z)); if(t.z>N) t=mix(h,t,(N-h.z)/(t.z-h.z));
 vec2 a=h.xy/-h.z, b=t.xy/-t.z, d=a-b; float len=length(d); d=len>1e-5?d/len:vec2(1.,0.); vec2 n=vec2(-d.y,d.x);
 float w0=wide(-h.z,sa.w,sb.w*px), w1=wide(-t.z,sa.w,sb.w*px); float e=(position.x>0.?w0:w1)*3.; w0*=3.;
 vec2 s=(position.x>0.?a+d*e:b-d*e)+n*position.y*e; float z=position.x>0.?h.z:t.z;
 far=sa.w>0.?99.:-z; l=len/max(w0,1e-6); q=vec2(position.x>0.?l+1.:-1.,position.y);
 gl_Position=projectionMatrix*vec4(s*-z,z,1.); }`,
      fragmentShader: `varying vec2 q; varying float l,far; varying vec4 c;
void main(){ float x=clamp(q.x,0.,l), d=length(vec2(q.x-x,q.y)), f=l>0.?clamp(q.x/l,0.,1.):1.; float k=mix(.25,1.,f)*c.a*mix(.3,1.,smoothstep(1.,14.,far));
 float core=smoothstep(.42,.2,d), halo=pow(max(0.,1.-d),2.2); if(halo<.01) discard;
 gl_FragColor=vec4((c.rgb*halo*.55+(c.rgb*.8+dot(c.rgb,vec3(.09)))*core)*k,clamp(halo*.55+core,0.,1.)*k*.85); }`,
    });
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = 6;
    scene.add(o);
    this.o = o;
    this.n = 0;
    // gear that sets special soldiers apart: orange recognition panels on the shotgunner, a tube on the missile man's shoulder
    const mat = matte({ local: true }),
      inst = (make, n) => {
        const q = new Geo().at(0, 0, 0);
        make(q);
        const e = new T.InstancedMesh(q.build(), mat, n);
        e.count = 0;
        e.frustumCulled = false;
        e.castShadow = true;
        e.visible = false;
        scene.add(e);
        return e;
      };
    this.vest = inst((q) => {
      // flatter than it is wide, like a body
      q.set(new T.Matrix4().makeScale(1.08, 1, 0.86)).cyl(0, 0.02, 0, 0.194, 0.31, '#c9632c', 16, 'y', 0.212);
      for (const s of [-1, 1]) q.box(s * 0.12, 0.2, 0.01, 0.07, 0.14, 0.33, '#c9632c', 1, 0.75);
    }, 16);
    this.tube = inst((q) => {
      q.cyl(0, 0, 0.1, 0.075, 1.6, '#535a3c', 10, 'z').cyl(0, 0, 0.93, 0.1, 0.12, '#c9bd90', 10, 'z').cyl(0, 0, -0.72, 0.1, 0.12, '#c9bd90', 10, 'z');
      q.box(0, 0.12, 0.25, 0.08, 0.11, 0.2, '#22241c').box(0, -0.14, 0.15, 0.05, 0.18, 0.08, '#22241c');
    }, 6);
    this.M = new T.Matrix4();
    this.Q = new T.Quaternion();
    this.E = new T.Euler(0, 0, 0, 'YXZ');
    this.V = new T.Vector3();
    this.One = new T.Vector3(1, 1, 1);
    const solo = (geo, k) => {
      const e = new T.Mesh(geo.build(), mat);
      e.visible = false;
      e.scale.setScalar(k);
      scene.add(e);
      return e;
    };
    const mg = new Geo().at(0, 0, 0);
    mg.cyl(0, 0, 0, 0.08, 1.5, '#d5d2c4', 12, 'z').cyl(0, 0, 0.87, 0.08, 0.26, '#3b3d3a', 12, 'z', 0.02).cyl(0, 0, 0.35, 0.084, 0.1, '#8d5c33', 12, 'z');
    for (let i = 0; i < 4; i++) mg.at(0, 0, 0, 0, 0, (i * Math.PI) / 2).box(0.19, 0, -0.62, 0.24, 0.015, 0.24, '#3a3c3a', 0.8, 0.5);
    this.missile = solo(mg, 1.2);
    // the hunter drone: broad and dark, not to be confused with your own
    const hg = new Geo().at(0, 0, 0);
    hg.box(0, 0, 0, 0.13, 0.09, 0.34, '#26282a', 0.8, 0.8).box(0, 0.01, -0.22, 0.09, 0.07, 0.14, '#8d2f1c', 0.5, 0.6).box(0, 0.075, 0.03, 0.09, 0.06, 0.2, '#3a3d33');
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        hg.at(x * 0.12, 0, z * 0.12, Math.atan2(x, z))
          .box(0, 0, 0.06, 0.03, 0.02, 0.24, '#191a1b')
          .at(0, 0, 0)
          .cyl(x * 0.21, 0.02, z * 0.21, 0.022, 0.05, '#8a867a', 8)
          .cyl(x * 0.21, 0.05, z * 0.21, 0.115, 0.004, '#57554e', 16);
    this.hunter = solo(hg, 1.5);
    this.hunter.castShadow = true;
  }
  begin() {
    this.u.haze.value = this.fog.density;
    this.n = 0;
  }
  // from tail to head. r below 0: a round, see wide() in the shader
  streak(hx, hy, hz, tx, ty, tz, r, px, c, k = 1) {
    if (this.n >= MAX) return;
    const i = this.n++ * 4,
      A = this.a.array,
      B = this.b.array,
      C = this.c.array;
    A[i] = hx;
    A[i + 1] = hy;
    A[i + 2] = hz;
    A[i + 3] = r;
    B[i] = tx;
    B[i + 1] = ty;
    B[i + 2] = tz;
    B[i + 3] = px;
    C[i] = c[0];
    C[i + 1] = c[1];
    C[i + 2] = c[2];
    C[i + 3] = k;
  }
  end() {
    this.g.instanceCount = this.n;
    this.o.visible = this.n > 0;
    if (!this.n) return;
    for (const a of [this.a, this.b, this.c]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 4);
      a.needsUpdate = true;
    }
  }
  // The gear follows the body, not the bones, so it is made a little roomy.
  gear(men) {
    let a = 0,
      b = 0;
    for (const m of men) {
      if ((!m.shotgun && !m.tube) || !m.alive || m.gone) continue;
      const run = m.pose === 'run',
        low = m.pose === 'prone',
        yaw = m.A ? m.A.yaw : m.yaw,
        s = Math.sin(yaw),
        c = Math.cos(yaw);
      if (m.shotgun && a < 16) {
        const f = low ? 0.42 : run ? 0.13 : 0.06;
        this.Q.setFromEuler(this.E.set(low ? 1.45 : run ? 0.3 : 0.12, yaw, 0));
        this.M.compose(this.V.set(m.x + s * f, m.y + (low ? 0.24 : run ? 1.17 : 1.2), m.z + c * f), this.Q, this.One);
        this.vest.setMatrixAt(a++, this.M);
      } else if (m.tube && b < 6) {
        this.Q.setFromEuler(this.E.set(m.pose === 'aim' ? -(m.up ?? 0.35) : -0.1, yaw, 0));
        this.M.compose(this.V.set(m.x - c * 0.2, m.y + (low ? 0.4 : 1.52), m.z + s * 0.2), this.Q, this.One);
        this.tube.setMatrixAt(b++, this.M);
      }
    }
    for (const [o, n] of [
      [this.vest, a],
      [this.tube, b],
    ]) {
      o.count = n;
      o.visible = n > 0;
      if (n) o.instanceMatrix.needsUpdate = true;
    }
  }
  flash(x, y, z, s) {
    this.fx.emit(x, y, z, 0, 0, 0, s * 0.6, s, 0.06, [9, 6, 2.6], [5, 2, 0.4], 1, { add: 1, fade: 0, wind: 0 });
  }
  // a round strikes: dirt, brick dust or bark
  strike(x, y, z, k, n = 2) {
    if (this.wet && k === 'ground') return this.jet(x, y, z, 2 + n, 0.5);
    const c = k === 'tree' ? [0.2, 0.13, 0.07] : k === 'wall' ? [0.5, 0.46, 0.4] : [0.27, 0.22, 0.15],
      e = k === 'tree' ? [0.26, 0.2, 0.12] : k === 'wall' ? [0.6, 0.57, 0.5] : [0.36, 0.31, 0.23];
    for (let i = 0; i < n; i++)
      this.fx.emit(x, y + 0.05, z, rr(-1, 1), k === 'ground' ? rr(1.5, 5) : rr(-0.3, 1.6), rr(-1, 1), 0.1, rr(0.5, 1.1), rr(0.35, 0.8), c, e, 0.8, { g: 5, drag: 2, fade: 0.02 });
    if (k === 'wall') this.fx.emit(x, y, z, rr(-4, 4), rr(0, 4), rr(-4, 4), 0.05, 0.03, 0.2, [8, 5, 2], [4, 1, 0.2], 1, { add: 1, g: 9, fade: 0 });
  }
  // the same into water: thin, white, and gone at once
  jet(x, y, z, n, k) {
    for (let i = 0; i < n; i++)
      this.fx.emit(x, y + 0.1, z, rr(-0.7, 0.7), (2 + i * 1.7 + rr(0, 1.5)) * k, rr(-0.7, 0.7), 0.28 * k, rr(0.6, 1.1) * k, rr(0.5, 0.95), [0.46, 0.5, 0.51], [0.36, 0.4, 0.42], 0.55, { g: 11, drag: 0.7, fade: 0.01, wind: 0.5 });
  }
  // a heavy round into earth: a tall column that stands for a moment
  spout(x, y, z) {
    if (this.wet) return this.jet(x, y, z, 7, 1);
    for (let i = 0; i < 8; i++)
      this.fx.emit(x, y + 0.2, z, rr(-1, 1), 2.5 + i * 1.5 + rr(0, 1.5), rr(-1, 1), 0.7, rr(1.3, 2.3), rr(0.9, 1.4), [0.03, 0.02, 0.012], [0.07, 0.05, 0.032], 1.7, { g: 11, drag: 0.9, fade: 0.01, wind: 0.2 });
  }
  sparks(x, y, z, n = 7) {
    for (let i = 0; i < n; i++)
      this.fx.emit(x, y, z, rr(-7, 7), rr(-3, 7), rr(-7, 7), 0.035, 0.02, rr(0.15, 0.4), [9, 6, 2.5], [4, 1, 0.2], 1, { add: 1, g: 9, fade: 0 });
  }
  // a small charge in the air. Leaves no mark on the ground.
  pop(x, y, z, k = 1) {
    this.fx.emit(x, y, z, 0, 0, 0, 1.6 * k, 4 * k, 0.12, [9, 7.5, 5], [6, 3, 1], 1, { add: 1, fade: 0 });
    for (let i = 0; i < 9 * k; i++)
      this.fx.emit(x, y, z, rr(-9, 9) * k, rr(-7, 9) * k, rr(-9, 9) * k, 0.6 * k, rr(1.2, 2.2) * k, rr(0.2, 0.45), [5.5, 3.6, 1.5], [1.2, 0.35, 0.08], 0.9, {
        add: 0.85,
        drag: 5,
        fade: 0.02,
      });
    for (let i = 0; i < 12 * k; i++)
      this.fx.emit(x, y, z, rr(-5, 5) * k, rr(-3, 5) * k, rr(-5, 5) * k, 0.7 * k, rr(2, 4) * k, rr(1.4, 3.5), [0.07, 0.066, 0.06], [0.2, 0.19, 0.175], rr(0.5, 0.8), {
        drag: 2,
        wind: 0.7,
      });
    this.sparks(x, y, z, 12 * k);
  }
  // one step of the missile's trail: thick, and it stays in the air for a while
  puff(x, y, z, v) {
    this.fx.emit(x, y, z, v[0] * 0.03 + rr(-0.4, 0.4), v[1] * 0.03 + rr(-0.2, 0.5), v[2] * 0.03 + rr(-0.4, 0.4), 0.55, rr(1.9, 2.9), rr(5, 7.5), [0.66, 0.65, 0.63], [0.52, 0.52, 0.51], 1, {
      drag: 1.2,
      wind: 0.35,
      fade: 0.01,
    });
  }
}
