import * as T from 'three';
import { sharedNoise } from './util.js';
import { C, FONT } from './brand.js';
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
      burst: { value: 1 }, // 0: the picture never slips (the title page)
      an: { value: 1 },
      sat: { value: 0.76 },
      ae: { value: null }, // r = measured light, g = how much of the sun is in view
      sun: { value: new T.Vector3() }, // place in the picture, z = strength
      mv: { value: new T.Vector2() }, // camera turn during the shutter time
      uN: { value: sharedNoise() },
      rain: { value: 0 }, // drops on the lens, 0 to 1. story/storm.js
    };
    this.s = new T.Scene();
    this.c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = new T.ShaderMaterial({
      uniforms: this.u,
      depthTest: false,
      depthWrite: false,
      vertexShader:
        'varying vec2 u; varying vec2 vE; uniform sampler2D ae; uniform float expo; void main(){ u=uv; vec4 a=texture2D(ae,vec2(.5)); vE=vec2(expo*clamp(exp((-1.75-a.r)*.5),.62,3.2),a.g); gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `
precision highp float; varying vec2 u; varying vec2 vE; uniform sampler2D t,osd,uN; uniform float time,q,th,hit,osdA,dark,burst,an,sat,rain; uniform int mode; uniform vec2 dim,res,mv; uniform vec3 sun;
float h(vec2 p){ vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float vn(float x,float s){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(vec2(i,s)),h(vec2(i+1.,s)),f); }
vec2 lens(vec2 v){ vec2 p=v*2.-1.; if(th<.05) return v; p*=dim; float r=length(p); float s= r<1e-4 ? 1. : tan(min(r*th,1.5))/tan(th)/r; return p*s/dim*.5+.5; }
vec3 veil; float smudge;
// water on the glass: each drop bends the picture behind it, sits for a while and is blown away
vec2 drop(vec2 p,float n,float s){ vec2 g=p*n, i=floor(g), f=fract(g)-.5; float k=h(i+s), t=fract(time*(.1+.22*k)+k*7.3), r=(.13+.24*h(i+s+5.))*smoothstep(0.,.05,t)*(1.-.6*t); f-=(vec2(h(i+s+3.),h(i+s+9.))-.5)*.5+vec2(0.,-.18*t*t); f.y*=.82; float d=length(f)/max(r,.001); return step(k,rain*.42)*step(d,1.)*f*smoothstep(1.,.55,d)*(1.-smoothstep(.75,1.,t)); }
// small sensor: contrasty, highlights roll off and lose their colour, darks sink a little (more than this turns shade black)
vec3 tone(vec3 c){ c=(c*smudge+veil)*vE.x; float l=dot(c,vec3(.25,.65,.1)); c=max(mix(vec3(l),c,sat*(1.-.35*smoothstep(.5,2.5,l))),0.); c=c*c/(c+.007)*1.02; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
vec3 smp(vec2 v){ return tone(max(texture2D(t,lens(v)).rgb,0.)); }
const mat3 Y=mat3(.299,-.147,.615,.587,-.289,-.515,.114,.436,-.1), Z=mat3(1.,1.,1.,0.,-.395,2.032,1.14,-.581,0.);
void main(){ vec2 v=u; vec3 c; float b=1.-q; float fr=floor(time*30.);
 if(rain>0.){ vec2 w=u*dim; v-=(drop(w,11.,0.)*.4+drop(w+.37,17.,40.)*.28+drop(w*vec2(1.,.9)+.7,29.,80.)*.16)/dim; }
 // dirt and grease on the glass, and stray light from the sun
 float d1=texture2D(uN,u*vec2(.9,.55)+.13).r, d2=texture2D(uN,u*vec2(2.7,1.3)+.4).g; float dirt=smoothstep(.5,.78,d1*.65+d2*.35); smudge=1.-.1*dirt; veil=vec3(0.);
 if(sun.z>0.){ vec2 sp=(lens(u)-sun.xy)*dim*2.; float sr=length(sp); veil=vec3(1.,.95,.86)*sun.z*vE.y*(.006+.022/(1.+sr*sr*6.)+.35*exp(-sr*7.)+.06*exp(-abs(sp.x)*30.)*exp(-abs(sp.y)*2.2))*(1.+2.*dirt); }
 if(mode==0){
  // cheap analog camera and transmitter: an = how worn the picture is even with a perfect signal
  // and the slip: a zone where the lines lose their hold and slide out, like the letters of the logo. Only on a link that really is weak: none over half of it
  float weak=smoothstep(.45,.8,b)*burst, gl=weak*step(.8-.35*weak,h(vec2(floor(time*1.7),3.)))*step(.45,h(vec2(floor(time*22.),8.))); b=clamp(b+an*(.04+.1*gl),0.,1.);
  float ln=floor(v.y*262.), odd=mod(ln+fr,2.); float tear=step(1.-b*b*.46,h(vec2(ln*.13+fr,fr)))*(h(vec2(fr,ln))-.5);
  float wob=(vn(v.y*9.+time*3.,fr*.1)-.5)*(b*b*.05+.0012*an)+(vn(v.y*120.,fr)-.5)*(.0008+.0013*an+b*b*.03)+(odd-.5)*.0005*an+tear*b*b*.35+0.; float z0=.25+.5*h(vec2(floor(time*1.7),5.)), zu=(z0-v.y)/.16; if(gl>0.&&zu>0.&&zu<1.) wob-=gl*(.075*pow(1.-zu,2.2)+(h(vec2(ln,fr))-.5)*.02);
  float roll=q<.16?fract(time*.35)*smoothstep(.16,.05,q):0.; v=vec2(v.x+wob+hit*(h(vec2(ln,fr*3.))-.5)*.12,fract(v.y+roll));
  v.y=mix(v.y,(floor(v.y*262.)+.5)/262.,min(1.,an*.7)); float px=mix(1./700.,1./400.,clamp(an*.55,0.,1.)), py=.0014*an; vec2 e=(u*2.-1.)*dim; float r2=dot(e,e); px*=1.+an*1.3*r2*r2; py*=1.+an*1.8*r2*r2; // cheap lens: soft towards the edge
  vec3 a0=smp(v),a1=smp(v+vec2(-px,py)-mv),a2=smp(v+vec2(px,-py)+mv),a3=smp(v+vec2(px*3.,0.)+mv*.5),a4=smp(v-vec2(px*3.,0.)-mv*.5),a5=smp(v-vec2(px*7.,0.)),a6=smp(v+vec2(0.,.012)),a7=smp(v-vec2(0.,.012));
  vec3 yv=vec3((Y*a0).x,(Y*a1).x,(Y*a2).x); float wide=((Y*a3).x+(Y*a4).x)*.5, yy=dot(yv,vec3(.58,.21,.21)); yy=mix(yy,wide,.05*an); yy+=clamp((yv.x-(yv.y+yv.z)*.5)*.3,-.035,.035); // the camera sharpens a little, thin and weak
  vec2 ch=((Y*a1).yz+(Y*a3).yz+(Y*a4).yz*1.4+(Y*a5).yz*1.2)/4.6; ch*=mix(1.,.96,min(1.,an))*(1.-b*b*.9);
  float dk=1.-smoothstep(.0,.6,yy);
  vec2 cg=vec2(u.x*46.,u.y*62.)+fr*vec2(7.3,3.1); ch+=(vec2(vn(cg.x,floor(cg.y)),vn(cg.x+40.,floor(cg.y)+9.))-.5)*((.024+.03*dk)*an+b*.1); ch+=(vec2(h(vec2(ln,fr)),h(vec2(ln+9.,fr)))-.5)*(b*.12+.008*an);
  float hot=smoothstep(.75,1.,max(max(wide,(Y*a6).x),(Y*a7).x)); yy+=hot*.06*an; // highlights bleed
  c=Z*vec3(yy,ch); c=mix(c,vec3(.05,.055,.062)+c*.94,.5*min(1.4,an)); // the transmitter lifts the black level
  c*=1.+an*(.03*sin(u.y*5.+time*2.1)+.025*(h(vec2(fr,1.))-.5)); // hum bar and flicker
  vec2 g=floor(vec2(u.x*(600.-120.*min(1.,an)),u.y*262.)); float n=h(g+fr*vec2(17.,31.)), n2=h(floor(g*vec2(.4,1.))+fr*vec2(5.,13.)), n3=vn(u.x*64.+fr*9.,ln+fr*3.); float grain=n*1.25+n2*.75+n3*.4-1.2;
  c+=grain*an*(.07+.08*dk)+(h(vec2(ln,fr+5.))-.5)*.014*an;
  float st=h(vec2(floor(u.x*70.+h(vec2(ln,fr))*70.),ln+fr*7.)); c=mix(c,vec3(n),clamp((.02*an+b*b*.95)*.62,0.,.9)); c+=smoothstep(1.-b*b*.12-.0011*an,1.,st)*(b*.8+.16*an);
  c*=1.-(.03+.03*an)*(.5-.5*sin(u.y*262.*6.2832));
  vec4 o=texture2D(osd,vec2(u.x+wob*.3,fract(u.y+roll))); c=mix(c,o.rgb*(.94+grain*.14*an),o.a*osdA); // the overlay goes through the same transmitter
 } else if(mode==1){
  float bs=40.; vec2 g=floor(u*vec2(bs*dim.x/dim.y,bs)); float k=h(g+floor(time*9.)*3.1), bad=step(k,smoothstep(.55,.02,q)*.95); vec2 w=v; if(bad>0.){ float m=mix(120.,26.,b); vec2 mm=vec2(m*dim.x/dim.y,m); w=(floor(v*mm)+.5)/mm+(h(g+7.)-.5)*.05*b; } vec2 e=1.3/res;
  vec3 c0=smp(w), l=(smp(w+vec2(e.x,0.)+mv)+smp(w-vec2(e.x,0.)-mv)+smp(w+vec2(0.,e.y))+smp(w-vec2(0.,e.y)))*.25; float yl=(Y*l).x, y0=(Y*c0).x; float yy=mix(y0,yl,.45); // compression: fine low contrast detail is lost, colour is coarse
  yy=mix(yy,yl,.5*(1.-smoothstep(.01,.06,abs(y0-yl)))); vec2 bk=floor(u*res/8.); yy+=(h(bk+floor(fr/6.))-.5)*.012; c=Z*vec3(yy,(Y*l).yz*.98);
  c+=(h(gl_FragCoord.xy+fr)-.5)*mix(.05,.02,smoothstep(0.,.5,yl));
  c=mix(c,vec3(.03),smoothstep(.05,.0,q)*step(.4,h(g+floor(time*4.)))); vec4 o=texture2D(osd,u); c=mix(c,o.rgb,o.a*osdA);
 } else { c=smp(v); c+=(h(gl_FragCoord.xy+fr)-.5)*.02; }
 vec2 p=(u*2.-1.)*dim; c*=1.-.32*pow(length(p),3.); c*=1.-dark; gl_FragColor=vec4(clamp(c,0.,1.),1.); }`,
    });
    this.s.add(new T.Mesh(new T.PlaneGeometry(2, 2), m));
    // light meter: 35 readings of the last picture drawn into one single pixel, eased over time
    this.ae = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }));
    this.mu = { t: this.u.t, old: { value: null }, sun: this.u.sun, k: { value: 1 } };
    this.ms = new T.Scene();
    this.ms.add(
      new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.ShaderMaterial({
          uniforms: this.mu,
          depthTest: false,
          depthWrite: false,
          vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
          fragmentShader: `uniform sampler2D t,old; uniform vec3 sun; uniform float k; float L(vec2 v){ return dot(max(texture2D(t,v).rgb,0.),vec3(.25,.65,.1)); }
void main(){ float s=0.,w=0.; for(int j=0;j<5;j++) for(int i=0;i<7;i++){ vec2 v=vec2((float(i)+.5+.3*sin(float(j)*2.4))/7.,(float(j)+.5+.3*cos(float(i)*1.9))/5.); float a=1.-.6*length(v-.5); s+=a*log(clamp(L(v),.004,2.5)); w+=a; } s/=w;
 float g=0.; if(sun.z>0.){ vec2 o=clamp(sun.xy,0.,1.); if(distance(o,sun.xy)<.001) for(int i=0;i<5;i++) g+=.2*step(3.,L(o+.006*vec2(cos(float(i)*2.5),sin(float(i)*2.5))*float(i)*.35)); else g=.55*exp(-distance(o,sun.xy)*2.2); }
 vec4 p=texture2D(old,vec2(.5)); gl_FragColor=vec4(mix(p.r,s,k),mix(p.g,g,min(1.,k*4.)),0.,1.); }`,
        }),
      ),
    );
    this.camP = new T.Vector3(1e9, 0, 0);
    this.camQ = new T.Quaternion();
    this.last = 0;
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
    const r = this.r,
      dt = Math.min(0.1, Math.max(0.001, (this.u.time.value - this.last + 1000) % 1000));
    this.last = this.u.time.value;
    scene.userData.pre?.(r);
    cam.updateMatrixWorld();
    cam.getWorldPosition(P);
    cam.getWorldQuaternion(Q);
    // how far the picture moves while the shutter is open
    const cut = P.distanceTo(this.camP) > 12;
    F.set(0, 0, -1).applyQuaternion(this.camQ).applyQuaternion(I.copy(Q).invert());
    const m = Math.min(1, 0.008 / dt) / (2 * Math.max(0.2, diag));
    this.u.mv.value.set((-F.x / d.x) * m, (-F.y / d.y) * m);
    const ml = this.u.mv.value.length();
    if (cut || F.z > -0.8) this.u.mv.value.set(0, 0);
    else if (ml > 0.009) this.u.mv.value.multiplyScalar(0.009 / ml);
    this.camP.copy(P);
    this.camQ.copy(Q);
    const S = this.u.sun.value;
    S.z = 0;
    if (this.sun) {
      F.copy(this.sun).applyQuaternion(I);
      if (F.z < -0.05) {
        const f = Math.tan((cam.fov / 2) * 0.0174533);
        S.set((F.x / -F.z / (f * cam.aspect)) * 0.5 + 0.5, (F.y / -F.z / f) * 0.5 + 0.5, this.glare * T.MathUtils.smoothstep(-F.z, 0.05, 0.3));
      }
    }
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(scene, cam);
    this.mu.old.value = this.ae[0].texture;
    this.mu.k.value = cut ? 1 : 1 - Math.exp(-dt * 2.6);
    r.setRenderTarget(this.ae[1]);
    r.render(this.ms, this.c);
    this.ae.reverse();
    this.u.ae.value = this.ae[0].texture;
    r.setRenderTarget(null);
    r.render(this.s, this.c);
  }
}
const P = new T.Vector3(),
  F = new T.Vector3(),
  Q = new T.Quaternion(),
  I = new T.Quaternion();
const STATE = /^(PAYLOAD|GRENADES \d$|ALTITUDE)/;
const EDGE = 'rgba(0,0,0,.88)';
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
    this.box = []; // every text on it now: x0, x1, y0, y1 in heights of the picture. The markers keep clear of them (opshud.js)
    this.g.font = `700 100px ${FONT.osd}`;
    this.cw = this.g.measureText('0').width / 100; // all letters are equally wide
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
    this.keep(s, x, y, a, z);
    g.font = `700 ${z}px ${FONT.osd}`;
    g.textAlign = a;
    g.lineJoin = 'round';
    g.lineWidth = z > 16 ? 4.2 : 3.6;
    g.strokeStyle = EDGE;
    g.strokeText(s, x, y);
    g.fillStyle = C.osd;
    g.fillText(s, x, y);
  }
  keep(s, x, y, a, z) {
    const w = String(s).length * z * this.cw,
      l = a === 'left' ? x : a === 'right' ? x - w : x - w / 2;
    this.box.push([(l - 2) / 500, (l + w + 2) / 500, (y - z * 0.8) / 500, (y + z * 0.24) / 500]);
  }
  // a shape in white with the same black edge as the letters
  shape(w = 3) {
    const g = this.g;
    g.lineJoin = 'round';
    g.lineWidth = w;
    g.strokeStyle = EDGE;
    g.stroke();
    g.fillStyle = C.osd;
    g.fill();
  }
  draw(dt, o) {
    this.k -= dt;
    if (this.k > 0) return;
    this.k = 0.05;
    const g = this.g,
      W = this.c.width,
      H = 500;
    g.clearRect(0, 0, W, H);
    this.box.length = 0;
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
    this.text(Math.round(q.speed * 3.6) + ' km/h', L, H / 2 + 6);
    this.text(o.alt.toFixed(0) + ' m', Rr, H / 2 + 6, 'right');
    const cell = q.vbat / q.f.cells;
    const volt = q.vbat.toFixed(1) + 'V  ' + cell.toFixed(2);
    cell > 3.45 || bl ? this.text(volt, L, H - 62) : this.keep(volt, L, H - 62, 'left', 19);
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
    this.shape();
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
      g.arc(i * 21, hy, 2.9, 0, 7);
      this.shape();
    }
    g.restore();
    // the sight: four strokes, open in the middle where the target is
    g.lineCap = 'round';
    for (const [w, s] of [
      [6, EDGE],
      [2.6, C.osd],
    ]) {
      g.lineWidth = w;
      g.strokeStyle = s;
      g.beginPath();
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          g.moveTo(W / 2 + x * 9, H / 2 + y * 5.5);
          g.lineTo(W / 2 + x * 22, H / 2 + y * 13);
        }
      g.stroke();
    }
    g.lineCap = 'butt';
    if (o.extra) o.extra(this);
    // Warnings, one under the other. What is only a state shares a line when there are many, so that they never reach the sight.
    // A blinking one keeps its place while it is dark.
    let l = o.warn;
    if (l.length > 4) {
      const n = l.filter((w) => STATE.test(w[0]));
      l = [...(n.length ? [[n.map((w) => w[0]).join('  '), 0]] : n), ...l.filter((w) => !n.includes(w))].slice(-5);
    }
    let y = H - 118;
    for (const w of l) {
      w[1] && !bl ? this.keep(w[0], W / 2, y, 'center', 20) : this.text(w[0], W / 2, y, 'center', 20);
      y -= 24;
    }
    this.t.needsUpdate = true;
  }
}
