// Light and fog that change while you fly. world.weather() draws the sky once, this moves everything that is cheap to move:
// the sun, the light from the sky, the colour and density of the fog, and how much of the sky the fog hides.
import * as T from 'three';
import { clamp, lerp } from '../util.js';
const FLARE = [1, 0.83, 0.6], // the light of a flare, and how much of it the fog takes. A state can have others: flare, haze
  HAZE = [1.5, 1.18, 0.75];
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : typeof a === 'number' ? lerp(a, b, t) : b),
  ease = (t) => t * t * (3 - 2 * t);
// One state: sun [r,g,b], i strength, sky [r,g,b], h strength, fog [r,g,b], d density (3 / metres you can see), mist 0..1 how much
// of the sky is hidden, exp exposure, murk how far soldiers see the drone, wind, turb.
export class Sky {
  constructor(G) {
    this.G = G;
    this.W = G.world;
    this.flares = [];
    this.glow = new Glow(G.scene);
    this.now = null;
    this.thin = 1;
    this.S = new T.Vector3();
  }
  // base: a weather for world.weather(), the sky as it is when nothing hides it. s: the state to start in.
  start(base, s) {
    this.G.wx = 'story'; // main.js puts the player's own weather back afterwards
    this.W.weather(base);
    this.sun0 = this.W.sunDir.clone();
    this.now = { ...s };
    this.thin = 1;
    this.a = this.b = null;
    this.flares.length = 0;
    this.apply();
  }
  to(s, sec) {
    this.a = { ...this.now };
    this.b = { ...this.now, ...s };
    this.t = 0;
    this.T = Math.max(0.01, sec);
  }
  get busy() {
    return !!this.b;
  }
  // A parachute flare: climbs, opens, sinks slowly. It is the sun while it burns, so the shadows walk.
  flare(x, z, o = {}) {
    const y = this.W.base(x, z);
    this.flares.push({ x, y, z, y0: y, t: 0, up: o.up || 36, life: o.life || 16, k: o.k || 1, core: o.core, dx: o.dx ?? 0.7, dz: o.dz || 0 }); // core: seen through clear air, a hard point and not a ball in the fog
  }
  get lit() {
    return this.flares.reduce((s, f) => s + (f.a || 0), 0);
  }
  update(dt) {
    if (this.b) {
      this.t += dt;
      const k = ease(clamp(this.t / this.T, 0, 1));
      for (const q in this.b) this.now[q] = this.a[q] === undefined ? this.b[q] : mix(this.a[q], this.b[q], k);
      if (this.t >= this.T) this.b = null;
    }
    const F = this.G.fx;
    for (const f of this.flares) {
      f.t += dt;
      const r = 1.5,
        u = clamp(f.t / r, 0, 1);
      if (f.t < r) f.y = f.y0 + f.up * (1 - (1 - u) * (1 - u));
      else {
        f.y -= dt * 1.5;
        f.x += dt * f.dx;
        f.z += dt * f.dz;
      }
      const e = f.t - r;
      f.a = e < 0 ? 0 : clamp(e / 0.35, 0, 1) * clamp((f.life - e) / 2.2, 0, 1) * (0.93 + 0.07 * Math.sin(f.t * 31)) * f.k;
      f.p = (f.p || 0) - dt;
      if (f.p < 0) {
        f.p = e < 0 ? 0.03 : 0.12;
        F.emit(f.x, f.y + 0.4, f.z, 0, e < 0 ? -1 : 1.2, 0, 0.3, e < 0 ? 0.9 : 2.2, e < 0 ? 0.8 : 3.4, [0.4, 0.38, 0.34], [0.3, 0.3, 0.3], 0.3, { drag: 0.5 });
      }
    }
    this.flares = this.flares.filter((f) => f.t < f.life + 1.6);
    this.apply();
  }
  apply() {
    const W = this.W,
      n = this.now,
      c = this.G.cam.position,
      lit = clamp(this.lit, 0, 1.5);
    let k = 0,
      f = null;
    for (const q of this.flares) if (q.a > k) (k = q.a), (f = q);
    // the flare takes over as the light that throws shadows when it is stronger than the sun
    const own = 3.1 * k > n.i;
    this.S.copy(this.sun0);
    if (f && own) this.S.set(f.x - c.x, Math.max(14, f.y - c.y), f.z - c.z).normalize();
    W.sunDir.copy(this.S);
    W.sun.color.setRGB(...(own ? n.flare || FLARE : n.sun));
    W.sun.intensity = own ? 3.1 * k : n.i;
    W.hemi.color.setRGB(...n.sky);
    W.hemi.intensity = n.h * (1 + 0.55 * lit);
    const g = [0, 1, 2].map((i) => n.fog[i] * (1 + lit * (n.haze || HAZE)[i]));
    W.scene.fog.color.setRGB(...g);
    W.scene.fog.density = n.d * this.thin; // less of it for the observer's camera, see dawnplan.js
    W.skyU.mist.value.set(g[0], g[1], g[2], n.mist);
    if (n.tint) W.skyU.tint.value.set(...n.tint);
    W.uni.uSd.value.copy(this.S).multiplyScalar(own ? 0.6 : clamp(n.i / 2.5, 0, 1));
    W.exposure = n.exp;
    W.murk = ((n.murk || 1e9) / Math.max(0.05, this.thin)) * (1 + 0.35 * lit);
    if (n.wind !== undefined) {
      W.wind[0] = Math.cos(0.7) * n.wind;
      W.wind[2] = Math.sin(0.7) * n.wind;
      W.turb = n.turb ?? 0.3;
    }
    for (const q of this.flares)
      if (q.core && q.a > 0.01) {
        this.glow.add(q.x, q.y, q.z, 0.42, [60, 54, 42], 0.1);
        this.glow.add(q.x, q.y, q.z, 3.2, [0.8 * q.a, 0.66 * q.a, 0.42 * q.a], 0.3);
        // burning drops fall from it
        if (R() < 0.35) this.G.fx.emit(q.x, q.y - 0.3, q.z, R() - 0.5, -1.5, R() - 0.5, 0.09, 0.03, 0.9, [9, 7.5, 5], [5, 2, 0.6], 1, { add: 1, g: 5, fade: 0 });
      }
    for (const q of this.flares) if (!q.core && q.a > 0.01) n.flare ? (this.glow.add(q.x, q.y, q.z, 1.5, [13 * q.a, 14 * q.a, 15 * q.a], 0.5), this.glow.add(q.x, q.y, q.z, 30, [0.5 * q.a, 0.56 * q.a, 0.64 * q.a], 0.35)) : (this.glow.add(q.x, q.y, q.z, 2.4, [9 * q.a, 7.4 * q.a, 5 * q.a], 1), this.glow.add(q.x, q.y, q.z, 24, [0.5 * q.a, 0.4 * q.a, 0.26 * q.a], 0.35));
  }
  stop() {
    this.flares.length = 0;
    this.W.murk = 1e9;
    this.W.skyU.mist.value.w = 0;
    this.W.skyU.tint.value.set(1, 1, 1);
    this.glow.end();
  }
}
// Lamps and fires seen through fog: a bright point with a halo that grows with the fog between you and it. One draw call.
const MAX = 260,
  R = Math.random;
class Glow {
  constructor(scene) {
    const g = (this.g = new T.InstancedBufferGeometry());
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    this.b = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    for (const q of [this.a, this.b]) q.setUsage(T.DynamicDrawUsage);
    g.setAttribute('pa', this.a);
    g.setAttribute('pb', this.b);
    this.fog = scene.fog;
    this.u = { D: { value: 0 } };
    const o = (this.o = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: this.u,
        vertexShader:
          'attribute vec4 pa,pb; uniform float D; varying vec2 u; varying vec3 c; void main(){ u=position.xy; vec4 p=viewMatrix*vec4(pa.xyz,1.); float d=-p.z, f=D*d; p.xyz*=1.-min(1.2/max(d,.01),.2); p.xy+=u*pa.w*(1.+min(f,4.)*.9); c=pb.rgb*exp(-f*pb.a)*smoothstep(.2,.8+pa.w*1.5,d); gl_Position=projectionMatrix*p; }',
        fragmentShader:
          'varying vec2 u; varying vec3 c; void main(){ float r=dot(u,u); if(r>1.) discard; float k=1.-r; gl_FragColor=vec4(c*(k*k*k*.55+smoothstep(.06,.0,r)*1.3+pow(k,12.)*.7),1.); }',
      }),
    ));
    o.frustumCulled = false;
    o.renderOrder = 6;
    o.visible = false;
    scene.add(o);
    this.n = 0;
  }
  // size in metres. k: how quickly the fog takes it, 1 like everything else, lower reaches further
  add(x, y, z, size, col, k = 0.45) {
    if (this.n >= MAX) return;
    const i = this.n++ * 4,
      A = this.a.array,
      B = this.b.array;
    A[i] = x;
    A[i + 1] = y;
    A[i + 2] = z;
    A[i + 3] = size;
    B[i] = col[0];
    B[i + 1] = col[1];
    B[i + 2] = col[2];
    B[i + 3] = k;
  }
  // everything added since last time is shown until the next call
  end() {
    this.u.D.value = this.fog.density;
    this.g.instanceCount = this.n;
    this.o.visible = this.n > 0;
    this.a.needsUpdate = this.b.needsUpdate = true;
    this.n = 0;
  }
}
