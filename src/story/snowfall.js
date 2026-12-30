// The weather of Whiteout: flakes, sheets of snow that run along the ground, gusts, and the cold. The flakes are one draw call and the
// sheets another. A lamp lights the flakes near it. The gusts come through world.wind and say so a second before, like in storm.js.
// The cold does two things, both seen: the battery drains faster, and ice grows in from the edge of the glass while you fly slowly.
// Speed takes it off again, and so does anything warm.
import * as T from 'three';
import { clamp, lerp, rng, sharedNoise } from '../util.js';
import { LU, HANGAR, SHOP, DIESEL } from './snowbase.js';
const N = 2600,
  BOX = [38, 18, 38],
  ROOMS = [HANGAR, SHOP, DIESEL];
export const indoors = (p, e = 0) => ROOMS.some((h) => Math.abs(p[0] - h.x) < h.w / 2 + e && p[2] < h.z0 + e && p[2] > h.z1 - e && p[1] < h.h);
export const COLD = {
  sag: 0.0045, // of the battery per second, on top of what the motors take
  ice: 0.011, // and as much more when the glass is all ice: slow and cold go together
  grow: 0.3, // how fast the ice comes to where the speed and the wind want it
  melt: 0.55, // and how fast it goes
  gust: 0.2, // a gust brings this much
  heat: 0.7, // per second right beside something warm
};
let kept = null;
function parts() {
  if (kept) return kept;
  const g = new T.InstancedBufferGeometry(),
    a = new Float32Array(N * 4);
  for (let i = 0; i < a.length; i++) a[i] = Math.random();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('s', new T.InstancedBufferAttribute(a, 4));
  g.instanceCount = N;
  g.keep = true;
  const u = { c: { value: new T.Vector3() }, v: { value: new T.Vector3(0, -2, 0) }, e: { value: new T.Vector3() }, p: { value: new T.Vector3() }, k: { value: 1 }, l: { value: new T.Color(0.5, 0.55, 0.6) }, uLp: LU.uLp, uLc: LU.uLc, uBp: LU.uBp, uBd: LU.uBd },
    room = ROOMS.map((h) => `step(abs(q.x-(${h.x.toFixed(1)})),${(h.w / 2 + 0.3).toFixed(1)})*step(q.z,${(h.z0 + 0.2).toFixed(1)})*step(${(h.z1 - 0.2).toFixed(1)},q.z)*step(q.y,${h.h.toFixed(1)})`).join('+');
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: u,
      // a flake is a dot when you stand still and a streak when you fly into it
      vertexShader: `attribute vec4 s; uniform vec3 c,v,p,e,l; uniform vec4 uLp[10],uBp[2]; uniform vec3 uLc[10],uBd[2]; varying float a; varying vec2 u; varying vec3 col; const vec3 B=vec3(${BOX.map((n) => n.toFixed(1)).join()});
void main(){ vec3 q=mod(s.xyz*B+p*(.8+.4*s.w)-c,B)-B*.5+c; vec3 w=v-e*.62; float n=length(w); vec3 d=w/n, f=normalize(q-c), r=normalize(cross(d,f)+vec3(1e-4)); float D=length(q-c), z=.011+.012*s.w+D*.0009;
 vec3 P=q+d*position.y*(z+n*.0105)+r*position.x*z;
 col=l; for(int i=0;i<10;i++){ float R=length(uLp[i].xyz-q); float k=max(0.,1.-R/uLp[i].w); col+=uLc[i]*k*k*.6/(1.+R*R*.02); }
 for(int i=0;i<2;i++){ vec3 b=q-uBp[i].xyz; float R=length(b); col+=vec3(1.,.93,.78)*uBp[i].w*.5*smoothstep(.991,.9965,dot(b,uBd[i])/R); }
 a=(.5+.5*s.w)*smoothstep(.5,2.2,D)*(1.-smoothstep(12.,19.,D))*(1.-min(1.,${room})); u=position.xy; gl_Position=a>0.?projectionMatrix*viewMatrix*vec4(P,1.):vec4(2.,2.,2.,1.); }`,
      fragmentShader: 'uniform float k; varying float a; varying vec2 u; varying vec3 col; void main(){ gl_FragColor=vec4(col,a*k*(1.-u.x*u.x)*(1.-u.y*u.y)); }',
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 7;
  // three thin sheets that follow the camera a little over the ground, with the drift running through them
  const pg = new T.BufferGeometry(),
    p = [];
  for (const y of [0.22, 0.55, 1.05]) for (const [x, z] of [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) p.push(x * 60, y, z * 60);
  pg.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  pg.keep = true;
  const w = { uSn: LU.uSn, uN: { value: sharedNoise() }, l: { value: new T.Color() }, o: { value: new T.Vector2() }, D: { value: 0 }, uLp: LU.uLp, uLc: LU.uLc },
    s = new T.Mesh(
      pg,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: w,
        vertexShader: 'uniform vec2 o; varying vec3 w; void main(){ vec4 q=vec4(position.x+o.x,position.y,position.z+o.y,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
        fragmentShader: `uniform sampler2D uN; uniform vec4 uSn; uniform vec3 l; uniform float D; uniform vec4 uLp[10]; uniform vec3 uLc[10]; varying vec3 w;
void main(){ float r=length(cameraPosition-w); vec2 q=w.xz-uSn.xy*(1.1+w.y*.5); float a=texture2D(uN,q*vec2(.034,.012)+w.y*.3).r, b=texture2D(uN,q*vec2(.11,.028)+w.y).g; float k=smoothstep(.5,.8,a*.62+b*.45)*(1.-smoothstep(28.,58.,r))*smoothstep(.3,2.5,abs(cameraPosition.y-w.y)*3.)*uSn.w*(.62-.3*w.y);
 vec3 c=l; for(int i=0;i<10;i++){ float R=length(uLp[i].xyz-w), e=max(0.,1.-R/uLp[i].w); c+=uLc[i]*e*e*.5/(1.+R*R*.012); } if(k<.004) discard; gl_FragColor=vec4(c,k); }`,
      }),
    );
  s.frustumCulled = false;
  s.renderOrder = 4;
  return (kept = { m, u, s, w });
}
export class Snow {
  // o: base and peak of the wind in m/s, dir where it blows to, fall 0..1 how thick, run 0..1 how much runs along the ground
  constructor(S, o = {}) {
    this.S = S;
    this.G = S.G;
    this.o = { base: 3, peak: 8.5, dir: [0.86, 0.5], fall: 1, run: 1, gap: [3.6, 6.4], seed: 1200, ...o };
    this.now = { fall: this.o.fall, run: this.o.run };
    this.P = parts();
    S.stage.g.add(this.P.m, this.P.s);
    this.ice = 0;
    this.warm = []; // [x, y, z, r]: what melts the ice
    this.lean = this.g = 0;
    this.deal();
    S.stage.undo.push(() => {
      S.stage.g.remove(this.P.m, this.P.s);
      this.G.post.u.ice.value.x = 0;
    });
  }
  // the same gusts every time the part is flown again
  deal() {
    const r = rng(this.o.seed);
    this.rr = (a, b) => a + r() * (b - a);
    this.t = 2.2;
    this.phase = 'rest';
  }
  gust(dt) {
    this.t -= dt;
    if (this.t < 0) {
      const p = (this.phase = { rest: 'warn', warn: 'blow', blow: 'rest' }[this.phase]);
      this.t = p === 'warn' ? 0.9 : p === 'blow' ? this.rr(1.2, 2.2) : this.rr(...this.o.gap);
      if (p === 'warn') {
        const c = this.G.cam.position;
        this.hit = this.rr(0.7, 1);
        if (this.o.peak > 4) this.S.snd.noise(c.x - this.o.dir[0] * 10, c.y, c.z - this.o.dir[1] * 10, 300, 900, 2.8, 0.7 * this.hit, 'bandpass', 0.8, 30);
      }
    }
    this.lean += ((this.phase === 'rest' ? 0 : this.hit) - this.lean) * Math.min(1, dt * 2.8);
    this.g += ((this.phase === 'blow' ? this.hit : 0) - this.g) * Math.min(1, dt * (this.phase === 'blow' ? 2 : 1.3));
  }
  // After sky.update, which has just written the weather of this step
  update(dt) {
    const { G, S, P, o } = this,
      W = G.world,
      q = G.q,
      c = G.cam.position,
      fly = !q.dead && !G.ops.launch.hold && !S.view && !S.failed,
      ins = indoors([c.x, c.y, c.z]);
    this.gust(dt);
    for (const k of ['fall', 'run']) this.now[k] += (o[k] - this.now[k]) * Math.min(1, dt * 0.8);
    const v = lerp(o.base, o.peak, this.g);
    W.wind[0] = o.dir[0] * v;
    W.wind[2] = o.dir[1] * v;
    W.turb = 0.25 + 0.6 * this.g;
    S.snd.ambience({ wind: ins ? 0.3 : 0.55 + 0.9 * this.lean * (o.peak / 9), muffle: ins ? 0.35 : 0.25 });
    // a gust hides more: the fog thickens with it and thins again
    // and opens again after it, so he sees far for a moment and then nearly nothing
    W.scene.fog.density *= 1 + (o.shut ?? 0.32) * this.lean * o.run - (o.open ?? 0) * (1 - this.lean);
    const w = lerp(3.4, 12, this.lean) * (0.35 + o.peak / 12),
      u = P.u,
      s = LU.uSn.value;
    u.v.value.set(o.dir[0] * w, -1.7, o.dir[1] * w);
    u.p.value.addScaledVector(u.v.value, dt);
    for (const [k, i] of [['x', 0], ['y', 1], ['z', 2]]) u.p.value[k] %= BOX[i] * 5 * 64;
    u.c.value.copy(c);
    u.e.value.set(...(fly ? q.v : [0, 0, 0]));
    u.k.value = 0.85 * this.now.fall;
    const l = W.scene.fog.color;
    u.l.value.setRGB(l.r * 1.25 + 0.012, l.g * 1.25 + 0.014, l.b * 1.22 + 0.018);
    s.x = (s.x + o.dir[0] * w * 0.9 * dt) % 4000;
    s.y = (s.y + o.dir[1] * w * 0.9 * dt) % 4000;
    s.z = (s.z + dt) % 1000;
    s.w = this.now.run * (0.6 + 0.4 * this.lean);
    P.w.l.value.setRGB(l.r * 1.12, l.g * 1.12, l.b * 1.1);
    P.w.o.value.set(c.x, c.z);
    P.m.visible = this.now.fall > 0.02;
    P.s.visible = this.now.run > 0.02 && !ins;
    this.cold(dt, fly, ins);
  }
  cold(dt, fly, ins) {
    const { G } = this,
      q = G.q;
    if (fly) {
      // through what the flight model already has for a battery: capacity that is used
      q.used += q.f.capacity * (COLD.sag + COLD.ice * this.ice) * dt;
      // o.free: the speed that keeps all of the glass clear
      const free = this.o.free || 14,
        to = clamp(((free - q.speed) / free) * 1.55, 0, 1) * (ins ? 0.6 : 1) + (ins ? 0 : COLD.gust * this.lean * this.o.run);
      let d = (to - this.ice) * (to > this.ice ? COLD.grow : COLD.melt);
      for (const [x, y, z, r] of this.warm) {
        const e = Math.hypot(q.p[0] - x, q.p[1] - y, q.p[2] - z);
        if (e < r) d -= COLD.heat * (1 - (0.6 * e) / r);
      }
      this.ice = clamp(this.ice + d * dt, 0, 1);
    } else if (q.dead) this.ice = Math.max(0, this.ice - dt);
    const i = G.post.u.ice.value;
    i.x = S_ICE(this.ice) * (this.S.view || this.S.failed || this.S.film ? 0 : 1);
    const c = G.scene.fog.color;
    i.y = 0.03 + (c.r + c.g + c.b) * 0.33;
  }
}
const S_ICE = (x) => 0.12 + 0.88 * x; // there is always a little of it in the corners
