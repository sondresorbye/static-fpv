// The enemy's own picture. They do not scramble it, so we see what they see: a small picture in the corner while you fly, and the whole
// screen when they have found what they were looking for. This is the clock of the mission: no number, only what their camera is on.
//   S.feed = new Feed(S);   S.feed.aim([x, y, z] from, [x, y, z] to, fov in degrees);   S.feed.cut()  their picture is gone
//   S.feed.full = true      the marks of their sight over the whole picture, for the failure
import * as T from 'three';
import { clamp } from '../util.js';
const W = 288,
  H = 180,
  FPS = 10,
  GONE = 1.7; // s of static after they have lost it
export class Feed {
  constructor(S) {
    this.far = 300; // m it can see at least
    this.S = S;
    this.G = S.G;
    this.on = false;
    this.full = false;
    this.dead = 0;
    this.k = 0;
    this.t = 0;
    this.a = 0;
    P ||= make(S.G);
    this.to = new T.Vector3();
    this.at = new T.Vector3();
    this.fov = 30;
    this.bat = 0; // what is left in its battery, 0 to 1. 0: not shown
  }
  aim(p, to, fov) {
    this.at.set(...p);
    this.to.set(...to);
    this.fov = fov;
    if (!this.dead) this.on = true;
  }
  cut() {
    if (this.on && !this.dead) this.dead = 1e-3;
  }
  off() {
    this.on = false;
    this.dead = 0;
    this.a = 0;
  }
  get shown() {
    const G = this.G;
    return this.on && !this.S.failed && !this.S.side && G.state === 'fly' && !(G.obsOn && !this.dead) && !window.ui.cur;
  }
  // once before take-off, see warm.js
  warm() {
    const r = this.G.r;
    r.setRenderTarget(P.rt);
    r.clear();
    r.setRenderTarget(null);
    r.render(P.s, P.o);
  }
  draw(dt) {
    const G = this.G,
      r = G.r,
      u = P.u,
      F = this.S.failed;
    this.t += dt;
    u.time.value = this.t % 100;
    u.bat.value = this.bat;
    if (F && this.full && !F.full) {
      u.full.value = 1;
      u.a.value = clamp(F.t / 0.15, 0, 1);
      u.asp.value = innerWidth / innerHeight;
      u.gone.value = 0;
      P.m.blending = T.NormalBlending;
      return r.render(P.s, P.o);
    }
    // it leaks into his own picture: over all of it, a: how much, gone: how much of it is static
    if (this.mix) {
      const X = this.mix;
      if (F || this.S.view || window.ui.cur || X.a < 0.01) return;
      if ((this.k -= dt) <= 0) (this.k = 1 / FPS), this.shoot();
      u.full.value = 0;
      u.asp.value = innerWidth / innerHeight;
      u.expo.value = G.world.exposure;
      u.a.value = X.a;
      u.gone.value = X.gone;
      return r.render(P.s, P.o);
    }
    if (this.dead && (this.dead += dt) > GONE) this.off();
    if (!this.shown) return;
    this.a = Math.min(1, this.a + dt * 3);
    this.k -= dt;
    if (this.k <= 0 && !this.dead) {
      this.k = 1 / FPS;
      this.shoot();
    }
    u.full.value = 0;
    u.asp.value = W / H;
    u.expo.value = G.world.exposure;
    u.a.value = this.a * (this.dead ? clamp((GONE - this.dead) / 0.25, 0, 1) : 1);
    u.gone.value = this.dead ? clamp(this.dead / 0.12, 0, 1) : 0;
    const q = G.ops.cut.rect(innerWidth, innerHeight);
    r.setViewport(q.x, innerHeight - q.y - q.h, q.w, q.h);
    r.render(P.s, P.o);
    r.setViewport(0, 0, innerWidth, innerHeight);
  }
  // a second picture is not free: small, a few times a second, with the shadows that are there already
  shoot() {
    const G = this.G,
      r = G.r,
      c = P.cam,
      sh = r.shadowMap.autoUpdate,
      S = G.units.soldiers,
      l = S.lod,
      n = G.nose.visible;
    c.fov = this.fov;
    c.far = Math.max(this.far, this.at.distanceTo(this.to) * 1.35 + 60); // it looks down at one place, and what is far behind that is only cost
    c.updateProjectionMatrix();
    c.position.copy(this.at);
    // a small gimbal is never quite still
    const d = this.at.distanceTo(this.to) * 0.0016;
    c.lookAt(this.to.x + Math.sin(this.t * 1.9) * d, this.to.y + Math.sin(this.t * 2.7) * d, this.to.z);
    c.updateMatrixWorld();
    r.shadowMap.autoUpdate = false;
    G.world.veg.mute = true;
    S.lod = 1;
    G.nose.visible = false;
    const own = this.G.models[G.frame],
      was = own.visible;
    own.visible = !G.q.dead; // they see you
    r.setRenderTarget(P.rt);
    r.clear();
    r.render(G.scene, c);
    r.setRenderTarget(null);
    own.visible = was;
    S.lod = l;
    G.nose.visible = n;
    r.shadowMap.autoUpdate = sh;
    G.world.veg.mute = false;
  }
}
let P = null;
function make(G) {
  const cam = new T.PerspectiveCamera(30, W / H, 1, 1600),
    rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, depthBuffer: true }),
    c = document.createElement('canvas');
  c.width = 288;
  c.height = 24;
  const g = c.getContext('2d');
  g.font = '700 15px ui-monospace, Menlo, monospace';
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.fillText('THEIR CAMERA', 8, 13);
  const u = { t: { value: rt.texture }, w: { value: new T.CanvasTexture(c) }, ae: G.post.u.ae, expo: { value: 1 }, time: { value: 0 }, a: { value: 1 }, full: { value: 0 }, asp: { value: 1.6 }, gone: { value: 0 }, bat: { value: 0 } },
    m = new T.ShaderMaterial({
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      vertexShader: 'varying vec2 u; varying float vE; uniform sampler2D ae; uniform float expo; void main(){ u=uv; vE=expo*clamp(exp((-1.75-texture2D(ae,vec2(.5)).r)*.5),.62,3.2); gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `precision highp float; varying vec2 u; varying float vE; uniform sampler2D t,w; uniform float time,a,full,asp,gone,bat;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float box(vec2 p,vec2 b){ vec2 d=abs(p)-b; return max(d.x,d.y); }
void main(){ vec2 p=(u-.5)*vec2(asp,1.); float px=full>.5?.0016:.0062;
 // four corners round the middle and a small cross
 vec2 q=abs(p); float k=max(step(abs(box(p,vec2(.17,.125))),px)*step(.09,q.x)*step(.06,q.y), step(q.y,px*.8)*step(.012,q.x)*step(q.x,.05)+step(q.x,px*.8)*step(.012,q.y)*step(q.y,.05)); k=min(k,1.);
 if(full>.5){ float v=smoothstep(.45,1.05,length(p)); gl_FragColor=vec4(mix(vec3(0.),vec3(.93,.95,.9),k),max(k*.8,v*.55)*a); return; }
 vec3 c=max(texture2D(t,u).rgb,0.)*vE; c=c*c/(c+.007)*1.02; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
 // an ordinary cheap camera: nearly without colour, with blocks where it has too little to send
 c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.35); c=(c-.5)*1.18+.5; c+=(h(floor(u*vec2(72.,45.))+floor(time*10.)*7.)-.5)*.035;
 c=mix(c,vec3(.95,.96,.9),k*.85);
 float n=h(floor(u*vec2(144.,90.))+floor(time*30.)*13.); c=mix(c,vec3(n*.75+.05),gone);
 vec2 l=vec2(u.x,(u.y-1.+.1333)/.1333); if(l.y>0.){ c*=.5; c=mix(c,vec3(.95,.94,.97),texture2D(w,l).a*(1.-gone*.6));
  // its battery, up in the corner. Red and blinking at the end
  if(bat>.001){ vec2 b=vec2(u.x*288.-250.,l.y*24.-7.); float on=step(0.,b.x)*step(b.x,28.)*step(0.,b.y)*step(b.y,10.), in_=step(2.,b.x)*step(b.x,26.)*step(2.,b.y)*step(b.y,8.); vec3 z=bat<.3?vec3(.95,.3,.2)*(.55+.45*step(.5,fract(time*1.6))):vec3(.95,.94,.97);
   c=mix(c,z,on*(1.-in_)+in_*step(b.x,2.+24.*bat)); } }
 vec2 e=min(u,1.-u)*vec2(288.,180.); if(min(e.x,e.y)<1.5) c=vec3(.90,.89,.93)*.75; gl_FragColor=vec4(c,a); }`,
    }),
    s = new T.Scene();
  s.add(new T.Mesh(new T.PlaneGeometry(2, 2), m));
  return { cam, rt, u, m, s, o: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
}
