// Bad weather for a mission: rain in the air and on the lens, wind that comes in gusts, lightning, and a river out of its banks.
// The wind goes through world.wind, the same as on every other day. A gust says so a second before it takes hold: the rain leans
// over and the sound rises. Lightning is one soft swell of light at a time, never closer than eight seconds: it must not flicker.
import * as T from 'three';
import { clamp, lerp, rng } from '../util.js';
import { X, Z0, Z1, WATER } from './span.js';
const N = 1500, // streaks of rain
  BOX = [34, 22, 34];
export class Storm {
  // o: base and peak of the wind in m/s, dir: [x, z] where it blows to, rain 0..1
  constructor(S, o = {}) {
    this.S = S;
    this.G = S.G;
    this.o = { base: 5.5, peak: 12, dir: [0.3, -0.95], rain: 1, gap: [4.5, 8], ...o };
    // its own dice, thrown the same way each time: the second try meets the same gusts
    this.deal();
    this.vv = (a, b) => a + Math.random() * (b - a); // only for looks
    this.g = 0; // how much of the gust is here now
    this.lean = 0; // and in the rain, a little earlier
    this.flash = 0;
    this.next = 1e9;
    this.k = 0;
    this.time = 0;
    this.roll = [];
    this.fallen = this.makeRain();
    this.river = this.makeWater();
    this.bolt = this.makeBolt();
    // no sun through this cover
    const sun = S.G.world.skyU.sunC.value,
      was = sun.clone();
    sun.setRGB(0, 0, 0);
    S.stage.undo.push(() => (sun.copy(was), this.stop()));
  }
  stop() {
    this.G.post.u.rain.value.x = 0;
  }
  makeRain() {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(N * 4);
    for (let i = 0; i < a.length; i++) a[i] = Math.random();
    g.setAttribute('s', new T.InstancedBufferAttribute(a, 4));
    g.instanceCount = N;
    this.ru = { c: { value: new T.Vector3() }, v: { value: new T.Vector3(0, -9, 0) }, e: { value: new T.Vector3() }, p: { value: new T.Vector3() }, k: { value: 1 }, l: { value: new T.Color(0.5, 0.55, 0.6) } };
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: this.ru,
        // p: how far the rain has moved. v: how it moves, seen from the drone, so that it comes at you when you fly fast
        vertexShader: `attribute vec4 s; uniform vec3 c,v,p,e; varying float a; varying vec2 u; const vec3 B=vec3(${BOX.map((n) => n.toFixed(1)).join()});
void main(){ vec3 q=mod(s.xyz*B+p-c,B)-B*.5+c; vec3 w=v-e*.55; float n=length(w); vec3 d=w/n; vec3 f=normalize(q-c), r=normalize(cross(d,f)+vec3(1e-4)); float D=length(q-c);
 vec3 P=q+d*(position.y-.5)*(.34+n*.022)+r*position.x*(.0035+D*.00055);
 float roof=step(abs(q.x-(${X.toFixed(1)})),3.3)*step(q.y,-5.2)*step(${Z0.toFixed(1)},q.z)*step(q.z,${Z1.toFixed(1)});
 a=(.55+.45*s.w)*smoothstep(.8,3.,D)*(1.-smoothstep(11.,17.,D))*(1.-roof); u=vec2(position.x,position.y*2.-1.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
        fragmentShader: 'uniform float k; uniform vec3 l; varying float a; varying vec2 u; void main(){ gl_FragColor=vec4(l,a*k*.34*max(0.,1.-u.x*u.x)*max(0.,1.-u.y*u.y)); }',
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 7;
    this.S.stage.g.add(m);
    return m;
  }
  makeWater() {
    const g = new T.PlaneGeometry(330, 170, 1, 1).rotateX(-Math.PI / 2),
      u = (this.wu = T.UniformsUtils.merge([T.UniformsLib.fog, { time: { value: 0 }, sky: { value: new T.Color() }, sun: { value: new T.Vector3() }, sc: { value: new T.Color() }, col: { value: new T.Color(0.075, 0.062, 0.042) } }])),
      m = new T.Mesh(
        g,
        new T.ShaderMaterial({
          uniforms: u,
          fog: true,
          vertexShader: `varying vec3 w; \n#include <fog_pars_vertex>\nvoid main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; vec4 mvPosition=viewMatrix*q; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
          // brown, quick, with foam in long streaks along the current and rings where the drops land
          fragmentShader: `varying vec3 w; uniform float time; uniform vec3 sky,sun,sc,col;\n#include <fog_pars_fragment>
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
float s(vec2 p){ return n(p*vec2(.16,.42)+vec2(-time*.42,0.))*1.6+n(p*vec2(.5,1.05)+vec2(-time*1.3,time*.2))*.7+n(p*1.9+vec2(-time*2.6,-time*.4))*.28; }
float ring(vec2 p){ vec2 i=floor(p),f=fract(p)-.5; float k=h(i),t=fract(time*1.7+k*9.); f-=(vec2(h(i+3.),h(i+7.))-.5)*.5; float d=length(f); return smoothstep(.05,.0,abs(d-t*.34))*(1.-t); }
void main(){ vec2 p=w.xz; vec3 V=normalize(cameraPosition-w); float D=length(cameraPosition-w), e=.12+D*.004, a=s(p); vec3 N=normalize(vec3((a-s(p+vec2(e,0.)))*.34/e*.32,1.,(a-s(p+vec2(0.,e)))*.34/e*.32));
 float near=1.-smoothstep(8.,26.,D); if(near>0.) N.xz+=(ring(p*1.7)-ring(p*1.7+.09))*near*.5; N=normalize(N);
 float F=.03+.97*pow(max(0.,1.-max(dot(N,V),0.)),5.); vec3 R=reflect(-V,N); float up=max(R.y,0.);
 float foam=smoothstep(.62,.86,n(p*vec2(.07,.5)+vec2(-time*.5,0.)))*smoothstep(.45,.75,n(p*vec2(.6,2.4)+vec2(-time*2.,0.)));
 foam+=smoothstep(6.4,3.4,length((p-vec2(${X.toFixed(1)},0.))*vec2(.55,0.)+vec2(0.,mod(p.y+8.+13.82,27.64)-13.82)*1.5))*.8*n(p*2.+vec2(-time*3.,0.));
 vec3 c=col*(sky*1.1+.02)*(.8+.35*a)+sky*(1.15-.55*up)*F+sc*pow(max(dot(R,sun),0.),70.)*1.2; c=mix(c,sky*.62,clamp(foam,0.,1.)*.55); gl_FragColor=vec4(c,1.);\n#include <fog_fragment>\n}`,
        }),
      );
    m.position.set(X + 35, WATER, 108);
    this.S.stage.g.add(m);
    this.S.stage.solid(X + 35, WATER - 9, 108, 330, 9, 170);
    return m;
  }
  makeBolt() {
    const m = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
    m.geometry.setAttribute('position', new T.Float32BufferAttribute(new Array(9).fill(0), 3)); // a point, so that its shader is ready (warm.js)
    m.frustumCulled = false;
    m.visible = false;
    this.S.stage.g.add(m);
    return m;
  }
  // a crooked line from the cloud to the ground
  draw(x, z) {
    const c = this.G.cam.position,
      p = [],
      seg = (a, b, w) => {
        const dx = c.x - a[0],
          dz = c.z - a[2],
          l = Math.hypot(dx, dz) || 1,
          X = (dz / l) * w,
          Z = (-dx / l) * w;
        p.push(a[0] - X, a[1], a[2] - Z, a[0] + X, a[1], a[2] + Z, b[0] + X, b[1], b[2] + Z, a[0] - X, a[1], a[2] - Z, b[0] + X, b[1], b[2] + Z, b[0] - X, b[1], b[2] - Z);
      },
      walk = (a, n, w, s) => {
        for (let i = 0; i < n; i++) {
          const b = [a[0] + this.vv(-s, s), a[1] - this.vv(9, 17), a[2] + this.vv(-s, s)];
          seg(a, b, w);
          if (n > 9 && i > 2 && Math.random() < 0.22) walk(b, 4, w * 0.4, s * 1.8);
          a = b;
        }
      };
    walk([x, 190, z], 17, 0.55, 9);
    this.bolt.geometry.dispose();
    this.bolt.geometry = new T.BufferGeometry();
    this.bolt.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  }
  // far: metres to where it strikes, that is how late the thunder is. at: [x, z], or somewhere behind the bridge
  strike(k = 1, at, far = 700) {
    const c = this.G.cam.position;
    if (at) this.draw(...at);
    this.show = at ? 1 : 0;
    this.lt = 0;
    this.lk = k;
    this.next = this.vv(...(this.o.every || [15, 26]));
    this.roll.push([far / 343, k, at || [c.x + this.vv(-300, 300), c.z - 300]]);
    this.S.note('lightning');
  }
  thunder(k, at) {
    const s = this.S.snd,
      c = this.G.cam.position,
      d = Math.hypot(at[0] - c.x, at[1] - c.z) || 1,
      x = c.x + ((at[0] - c.x) / d) * 30,
      z = c.z + ((at[1] - c.z) / d) * 30;
    if (k > 0.9) s.noise(x, 40, z, 3800, 300, 0.35, 1.1 * k, 'lowpass', 0.6, 60);
    s.noise(x, 40, z, 420, 60, 2.4, 2.6 * k, 'lowpass', 0.7, 60, 0.05);
    s.noise(x, 40, z, 190, 45, 4.6, 2.4 * k, 'lowpass', 0.8, 60, 0.7);
  }
  gust(dt) {
    const o = this.o;
    this.t -= dt;
    if (this.t < 0) {
      const p = { rest: 'warn', warn: 'blow', blow: 'rest' }[this.phase];
      this.phase = p;
      this.t = p === 'warn' ? 1.1 : p === 'blow' ? this.rr(1.6, 2.8) : this.rr(...o.gap);
      if (p === 'warn') {
        const c = this.G.cam.position;
        this.hit = this.rr(0.75, 1);
        this.S.snd.noise(c.x - o.dir[0] * 12, c.y, c.z - o.dir[1] * 12, 260, 760, 3.4, 0.9, 'bandpass', 0.8, 30);
      }
    }
    const to = this.phase === 'rest' ? 0 : this.hit;
    this.lean += (to - this.lean) * Math.min(1, dt * 2.6);
    this.g += ((this.phase === 'blow' ? this.hit : 0) - this.g) * Math.min(1, dt * (this.phase === 'blow' ? 1.7 : 1.1));
  }
  // a checkpoint starts the row of gusts from the beginning, whether you come flying to it or go again from it
  deal() {
    const r = rng(this.o.seed || 1300);
    this.rr = (a, b) => a + r() * (b - a);
    this.t = 3.5;
    this.phase = 'rest';
  }
  // after sky.update, which has just written the weather of this step
  update(dt) {
    const G = this.G,
      W = G.world,
      o = this.o,
      q = G.q,
      c = G.cam.position;
    this.time += dt;
    this.gust(dt);
    const v = lerp(o.base, o.peak, this.g);
    W.wind[0] = o.dir[0] * v;
    W.wind[2] = o.dir[1] * v;
    W.turb = lerp(0.5, 1.5, this.g) * (o.peak / 12);
    this.S.snd.ambience({ wind: 0.5 + 1.2 * this.lean * (o.peak / 12), rain: o.rain });
    // light
    this.next -= dt;
    if (this.next < 0 && o.every) this.strike(this.vv(0.5, 0.8), null, this.vv(600, 1400));
    let f = 0;
    if (this.lt !== undefined && this.lt < 1.6) {
      this.lt += dt;
      f = this.lk * clamp(this.lt / 0.09, 0, 1) * Math.exp(-Math.max(0, this.lt - 0.14) * 3.4);
    }
    this.flash = f;
    if (f > 0.003) {
      W.hemi.intensity += 2.6 * f;
      W.hemi.color.lerp(COLD, f * 0.6);
      W.scene.fog.color.r += 0.2 * f;
      W.scene.fog.color.g += 0.23 * f;
      W.scene.fog.color.b += 0.29 * f;
      const m = W.skyU.mist.value;
      m.x += 0.24 * f;
      m.y += 0.28 * f;
      m.z += 0.35 * f;
    }
    this.bolt.visible = this.show && f > 0.12;
    this.bolt.material.opacity = clamp(f * 1.3, 0, 1);
    this.bolt.material.color.setRGB(3.2, 3.6, 4.4);
    this.roll = this.roll.filter((r) => (r[0] -= dt) > 0 || (this.thunder(r[1], r[2]), false));
    // rain
    const u = this.ru,
      w = lerp(2.5, 11, this.lean) * (o.peak / 12);
    u.v.value.set(o.dir[0] * w, -9.5, o.dir[1] * w);
    u.p.value.addScaledVector(u.v.value, dt);
    for (const [k, i] of [['x', 0], ['y', 1], ['z', 2]]) u.p.value[k] %= BOX[i] * 64;
    u.c.value.copy(c);
    const fly = !q.dead && !G.obsOn && !this.S.view;
    u.e.value.set(...(fly ? q.v : [0, 0, 0]));
    u.k.value = o.rain;
    u.l.value.setRGB(0.34 + f, 0.38 + f, 0.43 + f).multiplyScalar(0.62 * clamp(W.hemi.intensity, 0.3, 2));
    this.fallen.visible = o.rain > 0.02;
    // drops on the lens dry a little under the arches
    const dry = W.shelter && (W.sh ?? 1) < 0.5 ? 0.45 : 1;
    this.k += (o.rain * dry * (fly ? 1 : 0.5) - this.k) * Math.min(1, dt * 0.8);
    const l = G.post.u.rain.value;
    l.x = this.k;
    l.y += ((fly ? Math.min(1, Math.hypot(...G.q.v) / 22) : 0) - l.y) * Math.min(1, dt * 1.5);
    const s = this.wu;
    s.time.value = this.time;
    s.sky.value.copy(W.scene.fog.color);
    s.sun.value.copy(W.sunDir);
    s.sc.value.copy(W.sun.color).multiplyScalar(W.sun.intensity * 0.5);
  }
}
const COLD = new T.Color(0.75, 0.85, 1);
