import * as T from 'three';
export class Post {
  constructor(renderer, q) {
    this.r = renderer;
    this.q = q;
    this.rt = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType, samples: q.msaa, depthBuffer: true });
    this.osd = null;
    this.scale = 1;
    this.u = {
      t: { value: this.rt.texture },
      osd: { value: null },
      time: { value: 0 },
      q: { value: 1 },
      mode: { value: 0 },
      dim: { value: new T.Vector2(1, 1) },
      res: { value: new T.Vector2() },
      th: { value: 1.2 },
      expo: { value: 1 },
      hit: { value: 0 },
      osdA: { value: 1 },
      dark: { value: 0 },
    };
    this.s = new T.Scene();
    this.c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = new T.ShaderMaterial({
      uniforms: this.u,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `
precision highp float; varying vec2 u; uniform sampler2D t,osd; uniform float time,q,th,expo,hit,osdA,dark; uniform int mode; uniform vec2 dim,res;
float h(vec2 p){ vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float vn(float x,float s){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(vec2(i,s)),h(vec2(i+1.,s)),f); }
vec2 lens(vec2 v){ vec2 p=v*2.-1.; if(th<.05) return v; p*=dim; float r=length(p); float s= r<1e-4 ? 1. : tan(min(r*th,1.5))/tan(th)/r; return p*s/dim*.5+.5; }
vec3 tone(vec3 c){ c*=expo; c=mix(vec3(dot(c,vec3(.25,.65,.1))),c,.76); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
vec3 smp(vec2 v){ return tone(max(texture2D(t,lens(v)).rgb,0.)); }
const mat3 Y=mat3(.299,-.147,.615,.587,-.289,-.515,.114,.436,-.1), Z=mat3(1.,1.,1.,0.,-.395,2.032,1.14,-.581,0.);
void main(){ vec2 v=u; vec3 c; float b=1.-q; float fr=floor(time*30.);
 if(mode==0){
  float ln=floor(v.y*288.); float tear=step(.985-b*b*.45,h(vec2(ln*.13+fr,fr)))*(h(vec2(fr,ln))-.5); float wob=(vn(v.y*9.+time*3.,fr*.1)-.5)*b*b*.05+(h(vec2(ln,fr))-.5)*(.0012+b*b*.03)+tear*b*b*.35;
  float roll=q<.16?fract(time*.35)*smoothstep(.16,.05,q):0.; v=vec2(v.x+wob+hit*(h(vec2(ln,fr*3.))-.5)*.12,fract(v.y+roll)); float px=1./660.;
  vec3 a0=smp(v),a1=smp(v-vec2(px,0.)),a2=smp(v+vec2(px,0.)),a3=smp(v+vec2(px*3.5,0.)),a4=smp(v-vec2(px*3.5,0.)); vec3 y0=Y*a0; float yb=(Y*a1).x*.5+(Y*a2).x*.5; float yy=y0.x*.5+yb*.5; yy+=(yy-((Y*a3).x+(Y*a4).x)*.5)*.38; vec2 ch=((Y*a1).yz+(Y*a3).yz+(Y*a4).yz)/3.;
  ch*=.86*(1.-b*b*.9); ch+=(vec2(h(vec2(ln,fr)),h(vec2(ln+9.,fr)))-.5)*b*.12; c=Z*vec3(yy,ch); c=(c-.5)*1.05+.52;
  vec4 o=texture2D(osd,vec2(u.x+wob*.6,fract(u.y+roll))); c=mix(c,o.rgb,o.a*osdA);
  vec2 g=floor(vec2(u.x*560.,u.y*288.)); float n=h(g+fr*vec2(17.,31.)); float st=h(vec2(floor(u.x*70.+h(vec2(ln,fr))*70.),ln+fr*7.)); float amt=.035+b*b*.95; c=mix(c,vec3(n),clamp(amt*.62,0.,.9)*step(.0,n)); c+=smoothstep(1.-b*b*.12,1.,st)*b*.8; c*=.955+.045*sin(u.y*288.*6.2832);
  c=mix(c,vec3(.08,.1,.55)*.55+n*.25,smoothstep(.03,.0,q)*.0);
 } else if(mode==1){
  float bs=40.; vec2 g=floor(u*vec2(bs*dim.x/dim.y,bs)); float k=h(g+floor(time*9.)*3.1), bad=step(k,smoothstep(.55,.02,q)*.95); vec2 w=v; if(bad>0.){ float m=mix(120.,26.,b); vec2 mm=vec2(m*dim.x/dim.y,m); w=(floor(v*mm)+.5)/mm+(h(g+7.)-.5)*.05*b; } vec2 e=1./res; c=smp(w); vec3 l=(smp(w+vec2(e.x,0.))+smp(w-vec2(e.x,0.))+smp(w+vec2(0.,e.y))+smp(w-vec2(0.,e.y)))*.25; c+=(c-l)*.35*(1.-bad); c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.12);
  c=mix(c,vec3(.03),smoothstep(.05,.0,q)*step(.4,h(g+floor(time*4.)))); vec4 o=texture2D(osd,u); c=mix(c,o.rgb,o.a*osdA); c+=(h(gl_FragCoord.xy+fr)-.5)*.018;
 } else { c=smp(v); c+=(h(gl_FragCoord.xy+fr)-.5)*.02; }
 vec2 p=(u*2.-1.)*dim; c*=1.-.26*pow(length(p),3.2); c*=1.-dark; gl_FragColor=vec4(clamp(c,0.,1.),1.); }`,
    });
    this.s.add(new T.Mesh(new T.PlaneGeometry(2, 2), m));
  }
  size(w, h) {
    const d = Math.hypot(w, h);
    this.u.dim.value.set(w / d, h / d);
    const k = this.scale,
      H = Math.round(Math.min(this.q.height, h * Math.min(devicePixelRatio, 2)) * k),
      W = Math.round((H * w) / h);
    if (W !== this.rt.width || H !== this.rt.height) this.rt.setSize(W, H);
    this.u.res.value.set(W, H);
    this.aspect = w / h;
  }
  // diag = half diagonal field of view in radians. Straight lens when curve is 0.
  render(scene, cam, diag, curve) {
    const d = this.u.dim.value;
    cam.aspect = this.aspect;
    cam.fov = 2 * Math.atan(Math.tan(diag) * d.y) * 57.29578;
    cam.updateProjectionMatrix();
    this.u.th.value = curve ? diag : 0;
    const r = this.r;
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(scene, cam);
    r.setRenderTarget(null);
    r.render(this.s, this.c);
  }
}
// On screen display drawn like a flight controller overlay.
export class Osd {
  constructor() {
    const c = (this.c = document.createElement('canvas'));
    c.width = 800;
    c.height = 500;
    this.g = c.getContext('2d');
    this.t = new T.CanvasTexture(c);
    this.t.colorSpace = T.NoColorSpace;
    this.t.generateMipmaps = false;
    this.t.minFilter = T.LinearFilter;
    this.k = 0;
  }
  aspect(a) {
    const w = Math.round(500 * a);
    if (this.c.width !== w) {
      this.c.width = w;
      this.t.dispose();
    }
  }
  text(s, x, y, a = 'left', z = 19) {
    const g = this.g;
    g.font = `700 ${z}px "SF Mono",Menlo,Consolas,monospace`;
    g.textAlign = a;
    g.lineJoin = 'round';
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(0,0,0,.85)';
    g.strokeText(s, x, y);
    g.fillStyle = '#fff';
    g.fillText(s, x, y);
  }
  draw(dt, o) {
    this.k -= dt;
    if (this.k > 0) return;
    this.k = 0.05;
    const g = this.g,
      W = this.c.width,
      H = 500;
    g.clearRect(0, 0, W, H);
    if (!o) {
      this.t.needsUpdate = true;
      return;
    }
    const L = 46,
      Rr = W - 46,
      q = o.q,
      bl = ((o.time * 3) | 0) % 2;
    this.text('LQ ' + String(Math.round(o.link.c * 100)).padStart(3), L, 46);
    this.text(o.link.rssi + ' dBm', L, 68, 'left', 15);
    this.text(o.mode, Rr, 46, 'right');
    this.text(o.clock, Rr, 68, 'right', 15);
    this.text(Math.round(q.speed * 3.6) + ' km/t', L, H / 2 + 6);
    this.text(o.alt.toFixed(0) + ' m', Rr, H / 2 + 6, 'right');
    const cell = q.vbat / q.f.cells;
    if (cell > 3.45 || bl) this.text(q.vbat.toFixed(1) + 'V  ' + cell.toFixed(2), L, H - 62);
    this.text(q.amps.toFixed(0).padStart(3) + 'A  ' + (q.used * 1000).toFixed(0) + ' mAh', L, H - 40, 'left', 15);
    this.text(Math.round(o.thr * 100) + '%', Rr, H - 40, 'right');
    this.text(Math.round(o.home) + ' m', W / 2, 46, 'center', 16);
    g.save();
    g.translate(W / 2, 64);
    g.rotate(o.homeA);
    g.beginPath();
    g.moveTo(0, -11);
    g.lineTo(7, 8);
    g.lineTo(0, 4);
    g.lineTo(-7, 8);
    g.closePath();
    g.lineWidth = 3;
    g.strokeStyle = '#000';
    g.stroke();
    g.fillStyle = '#fff';
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(0,0,0,.8)';
    for (const [w, s] of [
      [4, 'rgba(0,0,0,.7)'],
      [2, '#fff'],
    ]) {
      g.lineWidth = w;
      g.strokeStyle = s;
      g.beginPath();
      g.moveTo(W / 2 - 14, H / 2);
      g.lineTo(W / 2 - 5, H / 2);
      g.moveTo(W / 2 + 5, H / 2);
      g.lineTo(W / 2 + 14, H / 2);
      g.moveTo(W / 2, H / 2 - 9);
      g.lineTo(W / 2, H / 2 - 4);
      g.stroke();
    }
    if (o.scan > 0)
      for (const [w, s] of [
        [6, 'rgba(0,0,0,.6)'],
        [3, '#fff'],
      ]) {
        g.lineWidth = w;
        g.strokeStyle = s;
        g.beginPath();
        g.arc(W / 2, H / 2, 30, -1.57, -1.57 + 6.283 * o.scan);
        g.stroke();
      }
    let y = H - 118;
    for (const w of o.warn) {
      if (w[1] && !bl) {
        y -= 24;
        continue;
      }
      this.text(w[0], W / 2, y, 'center', 20);
      y -= 24;
    }
    this.t.needsUpdate = true;
  }
}
