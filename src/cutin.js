import * as T from 'three';
import { CALM } from './strike.js';
// The observer drone's picture: where it stands, and a small copy of its feed in the corner when the pilot skips the large one.
const W = 288,
  H = 180,
  FPS = 9;
export class CutIn {
  constructor(G) {
    this.G = G;
    this.cam = new T.PerspectiveCamera(33, W / H, 0.3, 900);
    this.rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, depthBuffer: true });
    const u = (this.u = { t: { value: this.rt.texture }, ae: G.post.u.ae, expo: { value: 1 }, sat: { value: 1 }, time: { value: 0 }, a: { value: 1 } });
    this.s = new T.Scene();
    this.o = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.s.add(
      new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.ShaderMaterial({
          uniforms: u,
          depthTest: false,
          depthWrite: false,
          vertexShader: 'varying vec2 u; varying float vE; uniform sampler2D ae; uniform float expo; void main(){ u=uv; vE=expo*clamp(exp((-1.75-texture2D(ae,vec2(.5)).r)*.5),.62,3.2); gl_Position=vec4(position.xy,0.,1.); }',
          fragmentShader: `precision highp float; varying vec2 u; varying float vE; uniform sampler2D t; uniform float sat,time,a;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec3 c=max(texture2D(t,u).rgb,0.)*vE; c=mix(vec3(dot(c,vec3(.25,.65,.1))),c,sat*.75); c=c*c/(c+.007)*1.02; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
c+=(h(floor(u*vec2(288.,180.))+floor(time*24.)*7.)-.5)*.09; c*=.93+.07*sin(u.y*180.*3.1416); vec2 e=min(u,1.-u)*vec2(288.,180.); if(min(e.x,e.y)<1.5) c=vec3(.90,.89,.93)*.75; gl_FragColor=vec4(c*a,1.); }`,
        }),
      ),
    );
    this.stop();
  }
  stop() {
    this.t = -1;
    this.film = null;
  }
  // p: what it looks at. at: where it stands.
  start(at, p) {
    this.film = null;
    this.at = at.clone();
    this.p = p.slice();
    this.t = 0;
    this.k = 0;
  }
  // something else than a strike: a clip from story/clip.js
  play(film) {
    this.film = film;
    this.t = 0;
    this.k = 0;
  }
  get len() {
    return this.film ? this.film.len : 2.3;
  }
  get on() {
    return this.t >= 0 && this.t < this.len;
  }
  // Screen rectangle: left side, between the speed and the battery in the overlay.
  rect(w, h) {
    const y = 0.553 * h,
      H1 = Math.min(180, 0.237 * h);
    return { x: Math.round((46 / 500) * h), y: Math.round(y), w: Math.round((H1 * W) / H), h: Math.round(H1) };
  }
  // Finds a place 20 to 34 m away with a clear view of the point, with the light behind it if possible.
  stand(p, base, inside) {
    const w = this.G.world,
      out = new T.Vector3(),
      a0 = Math.atan2(base.x - p[0], base.z - p[2]),
      sun = Math.atan2(w.sunDir.x, w.sunDir.z),
      y1 = p[1] + (inside ? 0 : 0.8);
    let best = -1e9;
    for (const r of inside ? [9, 15, 24] : w.murk < 100 ? [11, 15] : [25, 33]) // closer in fog
      for (const h of inside ? [0.3, 3, 9] : [8, 14])
        for (let i = 0; i < 12; i++) {
          const a = a0 + i * 0.5236,
            x = p[0] + Math.sin(a) * r,
            z = p[2] + Math.cos(a) * r,
            y = Math.max(p[1] + h, w.height(x, z) + 2.5);
          let s = Math.cos(a - a0) * 1.2 + Math.cos(a - sun) * 1.1 - Math.abs(y - p[1] - 11) * 0.05;
          if (w.collide([x, y, z], [0, 0, 0], 1.2)) continue;
          if (w.sees(x, y, z, p[0], y1, p[2])) s += 9;
          // from here on it only gets worse, so a place that is behind already is not looked at further
          for (let k = 0; k < 16 && s > best; k++) {
            const q = k / 16,
              t = w.tree([x + (p[0] - x) * q, y + (y1 - y) * q, z + (p[2] - z) * q], k ? 0.25 : 1.5);
            if (t) s -= t.trunk ? 1.6 : 0.9;
            // poles and wires in front of the lens
            if (k < 13 && w.collide([x + (p[0] - x) * q, y + (y1 - y) * q, z + (p[2] - z) * q], [0, 0, 0], 0.8)) s -= 0.8;
          }
          if (s > best) {
            best = s;
            out.set(x, y, z);
          }
        }
    return out;
  }
  aim(c, p, t) {
    c.position.copy(this.at);
    c.position.x += Math.sin(t * 0.7) * 0.2;
    c.position.y += Math.sin(t * 1.1) * 0.12;
    const s = CALM ? 0 : Math.max(0, 0.22 - t * 0.3);
    c.lookAt(p[0] + Math.sin(t * 47) * s, p[1] + 0.3 + Math.cos(t * 53) * s, p[2]);
  }
  draw(dt, full) {
    if (this.t < 0) return;
    this.t += dt;
    if (!this.on) return this.stop();
    if (full || this.G.world.murk < 100 || this.G.bomb.eyeOn) return; // only grey in fog, and the grenade camera has the same place
    const G = this.G,
      r = G.r,
      sh = r.shadowMap.autoUpdate;
    this.k -= dt;
    if (this.k <= 0) {
      // a second picture is not free, so it is small and only comes a few times a second, with the shadows already made
      this.k = 1 / FPS;
      if (this.film) this.film.lens(this.cam);
      else {
        if (this.cam.fov !== 33) (this.cam.fov = 33), this.cam.updateProjectionMatrix();
        this.aim(this.cam, this.p, this.t);
      }
      this.cam.updateMatrixWorld();
      r.shadowMap.autoUpdate = false;
      G.world.veg.mute = true;
      const S = G.units.soldiers,
        l = S.lod,
        n = G.nose.visible;
      S.lod = 1;
      G.nose.visible = false;
      r.setRenderTarget(this.rt);
      r.clear();
      r.render(G.scene, this.cam);
      r.setRenderTarget(null);
      S.lod = l;
      G.nose.visible = n;
      r.shadowMap.autoUpdate = sh;
      G.world.veg.mute = false;
    }
    const q = this.rect(innerWidth, innerHeight);
    this.u.expo.value = G.world.exposure;
    this.u.sat.value = G.world.sat;
    this.u.time.value = this.t;
    this.u.a.value = Math.min(1, this.t / 0.07, (this.len - this.t) / 0.15);
    r.setViewport(q.x, innerHeight - q.y - q.h, q.w, q.h);
    r.render(this.s, this.o);
    r.setViewport(0, 0, innerWidth, innerHeight);
  }
}
