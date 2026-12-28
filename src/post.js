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
      an: { value: 1 },
      sat: { value: 0.76 },
    };
    this.s = new T.Scene();
    this.c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = new T.ShaderMaterial({
      uniforms: this.u,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `
precision highp float; varying vec2 u; uniform sampler2D t,osd; uniform float time,q,th,expo,hit,osdA,dark,an,sat; uniform int mode; uniform vec2 dim,res;
float h(vec2 p){ vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float vn(float x,float s){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(vec2(i,s)),h(vec2(i+1.,s)),f); }
vec2 lens(vec2 v){ vec2 p=v*2.-1.; if(th<.05) return v; p*=dim; float r=length(p); float s= r<1e-4 ? 1. : tan(min(r*th,1.5))/tan(th)/r; return p*s/dim*.5+.5; }
vec3 tone(vec3 c){ c*=expo; c=max(mix(vec3(dot(c,vec3(.25,.65,.1))),c,sat),0.); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
vec3 smp(vec2 v){ return tone(max(texture2D(t,lens(v)).rgb,0.)); }
const mat3 Y=mat3(.299,-.147,.615,.587,-.289,-.515,.114,.436,-.1), Z=mat3(1.,1.,1.,0.,-.395,2.032,1.14,-.581,0.);
void main(){ vec2 v=u; vec3 c; float b=1.-q; float fr=floor(time*30.);
 if(mode==0){
  // cheap analog camera and transmitter: an = how worn the picture is even with a perfect signal
  float gl=step(.93,h(vec2(floor(time*1.7),3.)))*step(.55,h(vec2(floor(time*22.),8.))); b=clamp(b+an*(.05+.13*gl),0.,1.);
  float ln=floor(v.y*262.), odd=mod(ln+fr,2.); float tear=step(.985-b*b*.45,h(vec2(ln*.13+fr,fr)))*(h(vec2(fr,ln))-.5);
  float wob=(vn(v.y*9.+time*3.,fr*.1)-.5)*b*b*.05+(h(vec2(ln,fr))-.5)*(.0012+.0016*an+b*b*.03)+(odd-.5)*.0009*an+tear*b*b*.35+gl*an*step(.86,vn(v.y*14.,fr))*.018;
  float roll=q<.16?fract(time*.35)*smoothstep(.16,.05,q):0.; v=vec2(v.x+wob+hit*(h(vec2(ln,fr*3.))-.5)*.12,fract(v.y+roll));
  v.y=mix(v.y,(floor(v.y*262.)+.5)/262.,min(1.,an*.7)); float px=mix(1./640.,1./330.,clamp(an*.55,0.,1.)), py=.0016*an; { vec2 e=(u*2.-1.)*dim; float r2=dot(e,e); px*=1.+an*1.5*r2*r2; py*=1.+an*2.*r2*r2; } // cheap lens: soft towards the edge
  vec3 a0=smp(v),a1=smp(v+vec2(-px,py)),a2=smp(v+vec2(px,-py)),a3=smp(v+vec2(px*3.2,0.)),a4=smp(v-vec2(px*3.2,0.)),a5=smp(v-vec2(px*7.,0.)),a6=smp(v+vec2(0.,.012)),a7=smp(v-vec2(0.,.012));
  float yy=dot(vec3((Y*a0).x,(Y*a1).x,(Y*a2).x),vec3(.4,.3,.3)), wide=((Y*a3).x+(Y*a4).x)*.5; yy+=(yy-wide)*(.34+.12*an);
  vec2 ch=((Y*a1).yz+(Y*a3).yz+(Y*a4).yz*1.4+(Y*a5).yz*1.2)/4.6; ch*=mix(.95,.9,min(1.,an))*(1.-b*b*.9);
  vec2 cg=vec2(u.x*46.,u.y*62.)+fr*vec2(7.3,3.1); ch+=(vec2(vn(cg.x,floor(cg.y)),vn(cg.x+40.,floor(cg.y)+9.))-.5)*(.026*an+b*.1); ch+=(vec2(h(vec2(ln,fr)),h(vec2(ln+9.,fr)))-.5)*b*.12;
  float hot=smoothstep(.72,1.,max(max(wide,(Y*a6).x),(Y*a7).x)); yy+=hot*.07*an; // highlights bleed
  c=Z*vec3(yy,ch); c=mix(c,smoothstep(-.08,1.05,c),.3*min(1.,an)); c=(c-.5)*(1.05+.07*an)+.52; c+=vec3(-.008,.008,.012)*an*(1.-yy)+vec3(.012,.006,-.01)*an*yy;
  c*=1.+an*(.03*sin(u.y*5.+time*2.1)+.025*(h(vec2(fr,1.))-.5)); // hum bar and flicker
  vec2 g=floor(vec2(u.x*(560.-150.*min(1.,an)),u.y*262.)); float n=h(g+fr*vec2(17.,31.)), n2=h(floor(g*vec2(.4,1.))+fr*vec2(5.,13.)); float grain=(n+n2-1.);
  c+=grain*an*(.045+.05*(1.-smoothstep(.0,.55,yy)));
  float st=h(vec2(floor(u.x*70.+h(vec2(ln,fr))*70.),ln+fr*7.)); c=mix(c,vec3(n),clamp((.02+b*b*.95)*.62,0.,.9)); c+=smoothstep(1.-b*b*.12-.0005*an,1.,st)*(b*.8+.12*an);
  c*=1.-(.045+.035*an)*(.5-.5*sin(u.y*262.*6.2832));
  vec4 o=texture2D(osd,vec2(u.x+wob*.6,fract(u.y+roll))); c=mix(c,o.rgb*(.96+grain*.12*an),o.a*osdA); // the overlay goes through the same transmitter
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
    // nine points follow the horizon
    g.save();
    g.beginPath();
    g.rect(W * 0.16, H * 0.2, W * 0.68, H * 0.56);
    g.clip();
    g.translate(W / 2, H / 2);
    g.rotate(-o.hz.roll);
    const hy = o.hz.off * Math.hypot(W, H) * 0.5;
    for (let i = -4; i <= 4; i++) {
      g.beginPath();
      g.arc(i * 19, hy, 2.6, 0, 7);
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(20,24,16,.85)';
      g.stroke();
      g.fillStyle = '#e9e4cf';
      g.fill();
    }
    g.restore();
    // aiming cross: four short strokes and a dot
    for (const [w, s] of [
      [5.5, 'rgba(255,255,255,.55)'],
      [3.4, '#10180c'],
    ]) {
      g.lineWidth = w;
      g.strokeStyle = s;
      g.lineCap = 'round';
      g.beginPath();
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          g.moveTo(W / 2 + x * 6, H / 2 + y * 4.5);
          g.lineTo(W / 2 + x * 13, H / 2 + y * 9.5);
        }
      g.moveTo(W / 2, H / 2);
      g.lineTo(W / 2 + 0.1, H / 2);
      g.stroke();
    }
    g.lineCap = 'butt';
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
    if (o.extra) o.extra(this);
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
