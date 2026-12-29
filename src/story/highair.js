// What makes a hundred metres up feel like speed and height: thin cloud that comes at you, a flock of birds, smoke far off that shows
// which way is home, and wind that grows louder the higher you are. One draw call for the birds, the rest are ordinary particles.
//   S.high = new HighAir(S);   each step: S.high.update(dt)
import * as T from 'three';
import { clamp, rng } from '../util.js';
const LOW = 34, // m over the ground where the first wisps are
  N = 26,
  V = new T.Vector3();
let geo = null,
  mat = null;
export class HighAir {
  // o.birds: [x, height, z, radius], where the flock circles. o.smoke: [[x, z, size], ...]
  constructor(S, o = {}) {
    this.S = S;
    this.G = S.G;
    this.R = rng(77);
    this.t = 0;
    this.n = 0;
    this.last = -1e9;
    for (const [x, z, s] of o.smoke || []) S.G.fx.fires.push({ x, y: S.G.world.height(x, z) + 1, z, s, rate: 2.2, far: true, life: 1e9, t: 0 });
    if (o.birds) this.flock(o.birds);
  }
  flock([x, h, z, r]) {
    if (!geo) {
      geo = new T.InstancedBufferGeometry();
      // two wings that meet in the body. y is how much the corner flaps
      geo.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0.16, 0, 0, -0.2, 0.52, 1, -0.06, 0, 0, 0.16, -0.52, 1, -0.06, 0, 0, -0.2], 3));
      const a = new Float32Array(N * 4),
        R = rng(12);
      for (let i = 0; i < N; i++) a.set([(R() - 0.5) * 22, (R() - 0.5) * 9, (R() - 0.5) * 30, R() * 6.28], i * 4);
      geo.setAttribute('o', new T.InstancedBufferAttribute(a, 4));
      geo.instanceCount = N;
      geo.keep = true;
      mat = new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { t: { value: 0 }, fog: { value: new T.Color(0.33, 0.41, 0.49) }, d: { value: 0 } },
        vertexShader: `attribute vec4 o; uniform float t; varying float f; void main(){ vec3 p=position; float w=sin(t*(8.+sin(o.w))+o.w)*step(-.55,sin(t*.7+o.w));
 p.y=p.y*w*.3; p+=o.xyz+vec3(sin(t*.6+o.w)*1.6,sin(t*.9+o.w*2.)*1.1,cos(t*.5+o.w)*1.8); vec4 q=modelViewMatrix*vec4(p,1.); f=-q.z; gl_Position=projectionMatrix*q; }`,
        fragmentShader: 'uniform vec3 fog; uniform float d; varying float f; void main(){ gl_FragColor=vec4(mix(fog,vec3(.022,.021,.024),exp(-d*f)),1.); }',
      });
    }
    this.b = new T.Mesh(geo, mat);
    this.b.frustumCulled = false;
    this.at = { x, h, z, r };
    this.S.stage.g.add(this.b);
  }
  update(dt) {
    const G = this.G,
      W = G.world,
      q = G.q,
      c = G.cam.position;
    this.t += dt;
    if (this.b) {
      const { x, h, z, r } = this.at,
        a = (this.t * 9) / r;
      this.b.position.set(x + Math.cos(a) * r, W.base(x, z) + h + Math.sin(this.t * 0.2) * 5, z + Math.sin(a) * r);
      this.b.rotation.y = -a;
      mat.uniforms.t.value = this.t;
      mat.uniforms.fog.value = W.scene.fog.color;
      mat.uniforms.d.value = W.scene.fog.density;
    }
    const up = c.y - W.height(c.x, c.z),
      k = clamp((up - LOW) / 55, 0, 1);
    this.S.snd.ambience({ wind: 0.35 + 0.95 * k, birds: 0.3 * (1 - k) });
    if (q.dead || k <= 0) return;
    // by the metre, not by the second, so that it comes faster when you do
    const s = q.speed || 0,
      R = this.R;
    this.n += dt * (0.35 + s / 15) * (0.4 + 0.6 * k);
    while (this.n > 1) {
      this.n--;
      V.set(...q.v).multiplyScalar(1 / Math.max(1, s));
      const d = 55 + R() * 65,
        side = (R() - 0.5) * 60,
        l = Math.hypot(V.x, V.z) || 1,
        big = R() < 0.3,
        z0 = big ? 7 + R() * 6 : 1.6 + R() * 2.6;
      G.fx.emit(c.x + V.x * d - (V.z / l) * side, Math.max(W.height(c.x, c.z) + LOW, c.y + V.y * d + (R() - 0.5) * 34), c.z + V.z * d + (V.x / l) * side, 0, 0, 0, z0, z0 * 1.35, 3.2 + R() * 2.5, [0.5, 0.52, 0.55], [0.55, 0.57, 0.6], big ? 0.1 : 0.17, { wind: 0.9, fade: 0.25 });
    }
  }
}
