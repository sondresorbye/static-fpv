import * as T from 'three';
import { sharedNoise } from './util.js';
import { C, FONT } from './brand.js';
import { jamU, JAMGL } from './jam.js';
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
      air: { value: new T.Vector4() }, // static over any kind of picture: noise, lost sync, roll, slant. See strike.js
      card: { value: 0 }, // 1: the text belongs to the goggles, not to the drone, and stays on top of the static
      calm: { value: 0 },
      an: { value: 1 },
      sat: { value: 0.76 },
      mono: { value: 0 }, // the picture behind the menus: 1 black and white, 2 nearly, with a little warm light left. 0 in flight
      ae: { value: null }, // r = measured light, g = how much of the sun is in view, b = how much the light differs over the picture
      sun: { value: new T.Vector3() }, // place in the picture, z = strength
      mv: { value: new T.Vector2() }, // camera turn during the shutter time
      uN: { value: sharedNoise() },
      fib: { value: new T.Vector4() }, // a picture through a glass fiber: strain, its pulse, broken, how far over. Mode 3, see fibre.js
      ...jamU, // how a jammer breaks up the picture, see jam.js
      salt: { value: 0 }, // dried sea on the lens, 0 to 1. story/sea.js
      rain: { value: { x: 0, y: 0, z: 0 } }, // drops on the lens, 0 to 1. story/storm.js. z: small ones that run down (story/wetfront.js)
      ice: { value: { x: 0, y: 0.1 } }, // frost that grows in from the edge of the glass, 0 to 1, and how light it is. story/snowfall.js
    };
    this.s = new T.Scene();
    this.c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = new T.ShaderMaterial({
      uniforms: this.u,
      depthTest: false,
      depthWrite: false,
      vertexShader:
        'varying vec2 u; varying vec4 vE; uniform sampler2D ae; uniform float expo; void main(){ u=uv; vec4 a=texture2D(ae,vec2(.5)); float x=expo*clamp(exp((-1.75-a.r)*.5),.62,3.2); vE=vec4(x,a.g,x*exp(a.r),.34*(1.-smoothstep(.45,1.1,a.b))); gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `
precision highp float; varying vec2 u; varying vec4 vE; uniform sampler2D t,osd,uN; uniform float mono,time,q,th,hit,osdA,dark,burst,an,sat,card,calm; uniform vec3 rain; uniform vec2 ice; uniform float salt; uniform vec4 air,fib; uniform int mode; uniform vec2 dim,res,mv; uniform vec3 sun;
float h(vec2 p){ vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float vn(float x,float s){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(vec2(i,s)),h(vec2(i+1.,s)),f); }
vec2 lens(vec2 v){ vec2 p=v*2.-1.; if(th<.05) return v; p*=dim; float r=length(p); float s= r<1e-4 ? 1. : tan(min(r*th,1.5))/tan(th)/r; return p*s/dim*.5+.5; }
vec3 veil; float smudge, glow=0.;
${JAMGL}
// water on the glass: each drop bends the picture behind it, sits for a while and is blown away
// Rain on the glass: n cells across, k how many of them hold a drop. Few and small in the middle. The air blows them outward, faster at speed, or they run down.
vec2 drop(vec2 p,float n,float s,float k){ vec2 g=p*n, i=floor(g), f=fract(g)-.5; float a=h(i+s), t=fract(time*(.16+.3*a)*(1.+rain.y*2.)+a*7.3), r=(.1+.2*h(i+s+5.))*smoothstep(0.,.05,t)*(1.-.6*t); vec2 o=mix(vec2(0.,-1.),normalize(i+.5+vec2(1e-3)),min(1.,rain.y*1.6)); f-=(vec2(h(i+s+3.),h(i+s+9.))-.5)*.45+o*(.04+.2*rain.y)*t*t; f-=o*dot(f,o)*.35*rain.y; float d=length(f)/max(r,.001); return step(a,rain.x*k)*step(d,1.)*f*smoothstep(1.,.55,d)*(1.-smoothstep(.7,1.,t)); }
// Flat light (vE.w, from the light meter: how little the readings differ) is spread around the middle (vE.z), upwards more than down.
// small sensor: contrasty, highlights roll off and lose their colour, darks sink a little (more than this turns shade black)
vec3 tone(vec3 c){ c=(c*smudge+veil)*vE.x; float l=dot(c,vec3(.25,.65,.1)), d=(l-vE.z)/(l+vE.z+1e-4); glow+=min(l*.12,1.)*smoothstep(1.5,5.,l); c=max(mix(vec3(l),c,sat*(1.-.35*smoothstep(.5,2.5,l))),0.)*(1.+vE.w*d*(d<0.?.6:1.))/(1.+.16*max(0.,l-.7)); c=c*c/(c+.005)*1.02; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
// a small drop that runs down the lens, in jerks, and the wet line it leaves
vec2 runs(vec2 p,float n,float s,float k){ float x=p.x*n, i=floor(x), a=h(vec2(i,s)), y=p.y*n*.16+time*(.05+.11*a)+.1*sin(time*(.5+a)+a*20.)+a*9., j=floor(y), b=h(vec2(i+s,j)), f=fract(y), r=.07+.1*h(vec2(j,i+s)); vec2 d=vec2(fract(x)-.5-(b-.5)*.5-.05*sin(f*9.+a*6.),(f-.2)*6.25); float l=length(d*vec2(1.,.72))/r, w=smoothstep(.2,.24,f)*(1.-smoothstep(.3,.75,f)), q=abs(d.x)/(r*.4); return step(b,k)*(d*(1.-smoothstep(.6,1.,l))+vec2(d.x*.5*(1.-smoothstep(.5,1.,q))*w,0.)); }
vec3 smp(vec2 v){ return tone(max(texture2D(t,lens(v)).rgb,0.)); }
const mat3 Y=mat3(.299,-.147,.615,.587,-.289,-.515,.114,.436,-.1), Z=mat3(1.,1.,1.,0.,-.395,2.032,1.14,-.581,0.);
void main(){ vec2 v=u; vec3 c; float b=1.-q; float fr=floor(time*30.);
 // The picture loses its hold: lines slide away from where they belong, most in one zone like in the logo, the whole of it leans
 // because the lines run at the wrong pace, and it rolls. bar: the black gaps between two lines and between two pictures.
 float A=air.x,S=air.y,bar=0.,torn=0.;
 if(S>0.){ float l0=floor(u.y*262.),s2=S*S, z0=.15+.7*h(vec2(floor(time*7.),air.w)), zu=(z0-u.y)/.24; torn=zu>0.&&zu<1.?pow(1.-zu,2.2):0.;
  float x=u.x+(u.y-.5)*air.w*s2*.9+(h(vec2(l0,fr))-.5)*.045*s2+(vn(u.y*13.+time*8.,air.w)-.5)*.2*s2+torn*.3*S*sign(air.w), y=u.y+air.z;
  float fx=fract(x),fy=fract(y); bar=max(smoothstep(.04,.028,min(fx,1.-fx))*smoothstep(.2,.5,S),smoothstep(.055,.04,min(fy,1.-fy))*step(.001,abs(air.z))); v=vec2(fx,fy); }
 v=jamT(v,fr);
 if(rain.z>0.&&A<.5){ vec2 w=(u-.5)*dim; v-=(runs(w,15.,3.,.3*rain.z)*.1+runs(w+.31,24.,11.,.36*rain.z)*.06)/dim; }
 if(rain.x>0.&&A<.5){ vec2 w=(u-.5)*dim; float far=smoothstep(.1,.5,length(w)); v-=(drop(w,17.,0.,.25*far)*.24+drop(w+.37,25.,40.,.1+.34*far)*.15+drop(w*vec2(1.,.93)+.7,41.,80.,.22+.26*far)*.08)/dim; }
 float frost=0.; if(ice.x>0.&&mode<2&&A<.5){ vec2 w=u*2.-1.; float n1=texture2D(uN,u*vec2(2.3,1.4)+.7).r, n2=texture2D(uN,u*vec2(9.,5.2)).g, e=max(abs(w.x)*1.02,abs(w.y))*.7+length(w)*.36; frost=smoothstep(1.32-.72*ice.x,1.62-.62*ice.x,e+(n1-.5)*.5+(n2-.5)*.34)*(.72+.5*n2); v+=(vec2(n2,n1)-.5)*.035*frost; }
 // dirt and grease on the glass, and stray light from the sun
 float d1=texture2D(uN,u*vec2(.9,.55)+.13).r, d2=texture2D(uN,u*vec2(2.7,1.3)+.4).g; float dirt=smoothstep(.5,.78,d1*.65+d2*.35); smudge=(1.-.1*dirt)*(1.-.72*min(1.,frost)); veil=vec3(.82,.93,1.08)*ice.y*frost*.8;
 if(sun.z>0.){ vec2 sp=(lens(u)-sun.xy)*dim*2.; float sr=length(sp); veil=vec3(1.,.95,.86)*sun.z*vE.y*(.006+.022/(1.+sr*sr*6.)+.35*exp(-sr*7.)+.06*exp(-abs(sp.x)*30.)*exp(-abs(sp.y)*2.2))*(1.+2.*dirt); }
 // salt: pale rings and grains where drops have dried, most of it away from the middle
 if(salt>0.){ vec2 w=(u-.5)*dim; float g=texture2D(uN,u*vec2(5.1,2.9)+.2).r, n=texture2D(uN,u*vec2(1.3,.8)+.6).g, e=smoothstep(.08,.55,length(w)); float k=salt*e*(smoothstep(.42,.75,n)*.55+smoothstep(.62,.8,g)*smoothstep(.35,.6,n)); smudge*=1.-.25*k; veil+=vec3(.92,.97,1.)*.075*k*(1.+3.*dirt); }
 if(mode==0){
  // A good small analog camera and its transmitter. an = how much noise the camera makes even with a perfect signal, w = how worn the link has
  // made the picture: 0 with a good signal, 1 from half of it and down. Everything that hides the scene grows with w, not with an alone.
  float w=max(smoothstep(.04,.5,b),smoothstep(0.,.35,jam.x)), aw=an*mix(.16,1.,w);
  // and the slip: a zone where the lines lose their hold and slide out, like the letters of the logo. Only on a link that really is weak: none over half of it
  float weak=smoothstep(.45,.8,b)*burst, gl=weak*step(.8-.35*weak,h(vec2(floor(time*1.7),3.)))*step(.45,h(vec2(floor(time*22.),8.))); b=clamp(b+aw*(.04+.1*gl),0.,1.);
  float ln=floor(v.y*262.), odd=mod(ln+fr,2.); float tear=step(1.-b*b*.46,h(vec2(ln*.13+fr,fr)))*(h(vec2(fr,ln))-.5);
  float wob=(vn(v.y*9.+time*3.,fr*.1)-.5)*(b*b*.05+.0012*aw)+(vn(v.y*120.,fr)-.5)*(.0008*w+.0013*aw+b*b*.03)+(odd-.5)*.0005*an*w+tear*b*b*.35; float z0=.25+.5*h(vec2(floor(time*1.7),5.)), zu=(z0-v.y)/.16; if(gl>0.&&zu>0.&&zu<1.) wob-=gl*(.075*pow(1.-zu,2.2)+(h(vec2(ln,fr))-.5)*.02);
  float roll=q<.16?fract(time*.35)*smoothstep(.16,.05,q):0.; v=vec2(v.x+wob+hit*(h(vec2(ln,fr*3.))-.5)*.12,fract(v.y+roll));
  v.y=mix(v.y,(floor(v.y*262.)+.5)/262.,min(1.,an*.7)*w); vec2 e=(u*2.-1.)*dim; float r2=dot(e,e); // cheap lens: soft towards the edge
  float px=mix(.0009,mix(1./700.,1./400.,clamp(an*.55,0.,1.)),w)*(1.+mix(.9,1.3*an,w)*r2*r2), py=mix(.0008,.0014*an,w)*(1.+mix(.9,1.8*an,w)*r2*r2);
  vec3 a0=smp(v),a1=smp(v+vec2(-px,py)-mv),a2=smp(v+vec2(px,-py)+mv),a3=smp(v+vec2(px*3.,0.)+mv*.5),a4=smp(v-vec2(px*3.,0.)-mv*.5),a5=smp(v-vec2(px*7.,0.)),a6=smp(v+vec2(0.,.012)),a7=smp(v-vec2(0.,.012));
  vec3 yv=vec3((Y*a0).x,(Y*a1).x,(Y*a2).x); float wide=((Y*a3).x+(Y*a4).x)*.5, yy=dot(yv,mix(vec3(.6,.2,.2),vec3(.58,.21,.21),w)); yy=mix(yy,wide,.05*aw); yy+=clamp((yv.x-(yv.y+yv.z)*.5)*.3,-.035,.035); // the camera sharpens a little, thin and weak
  vec2 ch=((Y*a1).yz+(Y*a3).yz+(Y*a4).yz*1.4+(Y*a5).yz*1.2)/4.6; ch*=mix(1.,.96,min(1.,aw))*(1.-b*b*.9);
  float dk=1.-smoothstep(.0,.6,yy);
  vec2 cg=vec2(u.x*46.,u.y*62.)+fr*vec2(7.3,3.1); ch+=(vec2(vn(cg.x,floor(cg.y)),vn(cg.x+40.,floor(cg.y)+9.))-.5)*((.024+.03*dk)*aw+b*.1*w); ch+=(vec2(h(vec2(ln,fr)),h(vec2(ln+9.,fr)))-.5)*(b*.12+.008*an)*w;
  float hot=smoothstep(.75,1.,max(max(wide,(Y*a6).x),(Y*a7).x)); yy+=hot*.06*an*w; // highlights bleed
  // with a good signal: soft and warm around what is much brighter than the picture, from how strong the light really is
  c=Z*vec3(yy,ch); c+=(1.-w)*glow*vec3(.05,.042,.03)*(1.-yy*.6); c=mix(c,vec3(.05,.055,.062)+c*.94,mix(.25,.5*min(1.4,an),w)); // the transmitter lifts the black level
  c*=1.+aw*(.03*sin(u.y*5.+time*2.1)+.025*(h(vec2(fr,1.))-.5)); // hum bar and flicker
  // The grain. Good signal: as fine as the picture has room for, a little longer than high, in the darks and the middle and hardly in the sky.
  float hh=1./max(1e-5,abs(dFdy(u.y))), cs=max(1.,floor(hh/600.)); vec2 gp=floor(gl_FragCoord.xy/cs), gs=mod(fr,61.)*vec2(17.,31.);
  float fine=h(gp+gs)+h(gp+gs+vec2(1.,0.))-1.+(h(floor(gp*vec2(.3,.5))+gs)-.5)*.6, grain=fine*.5, n=0.; c+=fine*an*(1.-w)*(.012+.066*(1.-smoothstep(.12,.74,yy))*smoothstep(-.12,.16,yy));
  if(w>0.){ vec2 g=floor(vec2(u.x*(600.-120.*min(1.,an)),u.y*262.)); n=h(g+fr*vec2(17.,31.)); float n2=h(floor(g*vec2(.4,1.))+fr*vec2(5.,13.)), n3=vn(u.x*64.+fr*9.,ln+fr*3.); grain=mix(grain,n*1.25+n2*.75+n3*.4-1.2,w);
   c+=w*((n*1.25+n2*.75+n3*.4-1.2)*an*(.07+.08*dk)+(h(vec2(ln,fr+5.))-.5)*.014*an); c=mix(c,vec3(n),w*clamp((.02*an+b*b*.95)*.62,0.,.9)); }
  float st=h(vec2(floor(u.x*70.+h(vec2(ln,fr))*70.),ln+fr*7.)); c+=smoothstep(1.-b*b*.12-.0011*aw,1.,st)*(b*.8+.16*an); // drop-outs
  // The lines: 262 broad ones on a bad link. On a good one two fields, about 576, always a whole number of pixels so that they never beat against the screen
  c*=1.-mix(.034*step(mod(gl_FragCoord.y,max(2.,floor(hh/576.+.5))),1.),(.03+.03*an)*(.5-.5*sin(u.y*262.*6.2832)),w);
  vec4 o=texture2D(osd,vec2(u.x+wob*.3,fract(u.y+roll))); c=jamS(c,u,fr); c=mix(c,o.rgb*(.94+grain*.14*an),o.a*osdA*(1.-card)); // the overlay goes through the same transmitter
 } else if(mode==1){
  float bs=40.; vec2 g=floor(u*vec2(bs*dim.x/dim.y,bs)); float k=h(g+floor(time*9.)*3.1), bad=step(k,smoothstep(.55,.02,q)*.95); vec2 w=v; if(bad>0.){ float m=mix(120.,26.,b); vec2 mm=vec2(m*dim.x/dim.y,m); w=(floor(v*mm)+.5)/mm+(h(g+7.)-.5)*.05*b; } vec2 e=1.3/res;
  vec3 c0=smp(w), l=(smp(w+vec2(e.x,0.)+mv)+smp(w-vec2(e.x,0.)-mv)+smp(w+vec2(0.,e.y))+smp(w-vec2(0.,e.y)))*.25; float yl=(Y*l).x, y0=(Y*c0).x; float yy=mix(y0,yl,.25); // compression: fine low contrast detail is lost, colour is coarse
  yy=mix(yy,yl,.4*(1.-smoothstep(.006,.035,abs(y0-yl)))); vec2 bk=floor(u*res/8.); yy+=(h(bk+floor(fr/6.))-.5)*.007; c=Z*vec3(yy,(Y*l).yz*.98);
  c+=(h(gl_FragCoord.xy+fr)-.5)*mix(.03,.01,smoothstep(0.,.5,yl));
  c=mix(c,vec3(.03),smoothstep(.05,.0,q)*step(.4,h(g+floor(time*4.)))); vec4 o=texture2D(osd,u); c=jamS(c,u,fr); c=mix(c,o.rgb,o.a*osdA*(1.-card));
 } else { c=smp(v); c+=(h(gl_FragCoord.xy+fr)-.5)*.02;
  if(mode==3){
   // clear as glass. Under strain the light leaks out: it gets darker from the edge inwards, in beats, and when it is about to go there are specks where the light is too weak
   vec2 fp=(u*2.-1.)*dim; float fe=smoothstep(.15,1.05,length(fp)+.35*fib.y), fl=fib.x*fe*(.45+.4*fib.y)+fib.y*.16+fib.w*(.16+.2*fib.y);
   c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(1.08,1.,.88),.5*fib.x*fe+.4*fib.w); c*=1.-min(.9,fl);
   float sk=step(1.-.05*fib.x*fib.x-.12*fib.w,h(floor(u*vec2(190.*dim.x/dim.y,190.))+fr*vec2(3.,7.))); c=mix(c,vec3(.9,.86,.72)*h(vec2(fr,u.y*90.)),sk*(.25+.45*fib.w));
   vec4 o=texture2D(osd,u); c=mix(c,o.rgb,o.a*osdA*(1.-card)); c*=1.-fib.z;
  } }

 c*=1.-.88*bar;
 if(A>0.){
  // An empty channel. Every line is noise with a limited bandwidth, so the grains are longer than they are high, and now and then a
  // spike with a tail behind it. Slow bands of strength drift through, and here and there the old picture is still under it.
  float f2=floor(time*mix(30.,7.,calm)), ln=floor(u.y*288.), gx=u.x*330.+h(vec2(ln,f2))*41., cx=floor(gx), sd=f2*13.7+air.w*50.;
  float n=mix(h(vec2(cx,ln+sd)),h(vec2(cx+1.,ln+sd)),smoothstep(0.,1.,gx-cx)), n2=h(vec2(floor(gx*.31),ln*1.3+sd+7.)), sp=0.;
  for(int i=0;i<4;i++) sp=max(sp,step(.965,h(vec2(cx-float(i),ln*1.7+sd+3.)))*(1.-.24*float(i)));
  float band=.8+.55*(vn(u.y*4.-time*1.3,air.w+4.)-.5)+.35*(vn(u.y*23.+f2*.6,3.)-.5);
  float s=.43+(n*.66+n2*.34-.5)*1.15*band*mix(1.,.5,calm)+sp*.5*band*(1.-calm)-.1*smoothstep(.5,1.,vn(u.x*2.+u.y*7.-time*.7,9.));
  s=mix(s,.72,torn*.35*S*step(.35,h(vec2(ln,sd))));
  vec3 sn=vec3(mix(.052,.97,clamp(s,0.,1.))); // the black of an empty tube is not quite black
  sn+=.01*(vn(u.x*9.+sd,floor(u.y*50.)+sd)-.5);
  c=mix(c,sn,clamp(A*1.5-.5*vn(u.y*8.+f2*.35,5.+air.w)-.12*(1.-A),0.,1.));
 }
 if(card>0.){ float ln=floor(u.y*262.); vec4 o=texture2D(osd,u+vec2((h(vec2(ln,fr))-.5)*.0018*A*(1.-calm)+torn*.005*A,0.)); c=mix(c,o.rgb*(1.-.1*A*h(vec2(ln,fr+2.))),o.a*osdA); }
 if(mono>.5){
  // like an old war photograph: hard, dark, and grains of silver in it
  float l=dot(c,vec3(.36,.52,.12)), w=smoothstep(.12,.6,c.r-c.b); l=clamp((l-.045)*1.06,0.,1.); l=mix(l,l*l*(3.-2.*l),.55); l+=(h(floor(gl_FragCoord.xy*.62)+fr*vec2(13.,29.))-.5)*.075*(1.-.5*l);
  c=vec3(l)*(mono>1.5?mix(vec3(1.),vec3(1.1,.99,.84),w):vec3(1.));
  // the one light in the field that has a colour. Everything else there is exactly grey, so it cannot be tinted by this (field.js)
  vec3 k=texture2D(t,u).rgb; float r=min(1.,max(0.,k.r-k.g)*1.6); c=mix(c,vec3(.93,.10,.07),r);
 }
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
void main(){ float s=0.,s2=0.,w=0.; for(int j=0;j<5;j++) for(int i=0;i<7;i++){ vec2 v=vec2((float(i)+.5+.3*sin(float(j)*2.4))/7.,(float(j)+.5+.3*cos(float(i)*1.9))/5.); float a=1.-.6*length(v-.5); float l=log(clamp(L(v),.004,2.5)); s+=a*l; s2+=a*l*l; w+=a; } s/=w; s2=sqrt(max(0.,s2/w-s*s));
 float g=0.; if(sun.z>0.){ vec2 o=clamp(sun.xy,0.,1.); if(distance(o,sun.xy)<.001) for(int i=0;i<5;i++) g+=.2*step(3.,L(o+.006*vec2(cos(float(i)*2.5),sin(float(i)*2.5))*float(i)*.35)); else g=.55*exp(-distance(o,sun.xy)*2.2); }
 vec4 p=texture2D(old,vec2(.5)); gl_FragColor=vec4(mix(p.r,s,k),mix(p.g,g,min(1.,k*4.)),mix(p.b,s2,k),1.); }`,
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
    if (!this.held) {
      // held: the picture stands still, see jam.js
      r.clear();
      r.render(scene, cam);
    }
    this.mu.old.value = this.ae[0].texture;
    this.mu.k.value = cut ? 1 : 1 - Math.exp(-dt * (this.slow || 2.6));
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
  // What came of it, as a shape. Told apart without colour: a full square with a cross cut out, half a square, a ring with the
  // bang beside it, a triangle. x, y: the middle.
  sign(V, x, y, r, col = C.osd) {
    const g = this.g,
      sq = (k) => g.rect(x - r * k, y - r * k, 2 * r * k, 2 * r * k),
      line = (w, s, f) => {
        g.beginPath();
        f();
        g.lineWidth = w;
        g.strokeStyle = s;
        g.stroke();
      };
    g.lineJoin = 'miter';
    g.lineCap = 'butt';
    if (V.hit === 'kill') {
      g.beginPath();
      sq(1);
      g.fillStyle = col;
      g.fill();
      line(r * 0.42, col === C.osd ? C.tube : C.osd, () => {
        for (const d of [-1, 1]) g.moveTo(x - r * 0.62, y - d * r * 0.62), g.lineTo(x + r * 0.62, y + d * r * 0.62);
      });
    } else if (V.hit === 'hurt') {
      line(r * 0.62, EDGE, () => sq(0.88));
      line(r * 0.24, col, () => sq(0.88));
      g.fillStyle = col;
      g.fillRect(x - r * 0.88, y, r * 1.76, r * 0.88);
    } else if (V.hit === 'miss') {
      const w = V.aim ? V.aim.way : 'long',
        a = { left: [-1, 0], right: [1, 0], long: [0, -1], short: [0, 1], high: [0.7, -0.8] }[w],
        ring = () => g.arc(x, y, r * 0.68, 0, 7),
        dot = () => (g.beginPath(), g.arc(x + a[0] * r * 1.5, y + a[1] * r * 1.5, r * 0.34, 0, 7));
      line(r * 0.6, EDGE, ring);
      line(r * 0.24, col, ring);
      dot();
      this.shape();
    } else if (V.hit === 'own') {
      g.beginPath();
      g.moveTo(x, y - r * 1.1);
      g.lineTo(x + r * 1.2, y + r);
      g.lineTo(x - r * 1.2, y + r);
      g.closePath();
      this.shape(4);
      g.fillStyle = C.tube;
      g.fillRect(x - r * 0.14, y - r * 0.4, r * 0.28, r * 0.78);
      g.fillRect(x - r * 0.14, y + r * 0.54, r * 0.28, r * 0.26);
    }
  }
  // the result, large, over the observer's picture or the static
  card(dt, V) {
    this.k -= dt;
    if (this.k > 0) return;
    this.k = 0.05;
    const g = this.g,
      W = this.c.width,
      lost = V.hit === 'lost',
      z = lost ? 34 : 29,
      y = lost ? 254 : 378,
      gap = lost ? 0 : 46,
      w = V.title.length * z * this.cw,
      x = W / 2 - (w + gap) / 2;
    g.clearRect(0, 0, W, 500);
    this.box.length = 0;
    this.t.needsUpdate = true;
    if (V.hit === 'kill') {
      // the only one that stands on a light plate
      g.fillStyle = C.osd;
      g.fillRect(x - 14, y - 31, w + gap + 28, 42);
      g.font = `700 ${z}px ${FONT.osd}`;
      g.textAlign = 'left';
      g.fillStyle = C.tube;
      g.fillText(V.title, x + gap, y);
      this.keep(V.title, x + gap, y, 'left', z);
      g.fillRect(x - 6, y - 24, 28, 28);
      this.sign(V, x + 8, y - 10, 12);
    } else {
      if (lost) {
        g.fillStyle = 'rgba(20,20,20,.82)';
        g.fillRect(x - 22, y - 38, w + 44, V.sub ? 76 : 54);
      }
      this.text(V.title, x + gap, y, 'left', z);
      if (!lost) this.sign(V, x + 12, y - 10, 13);
    }
    if (V.sub) this.text(V.sub, W / 2, y + (lost ? 26 : 34), 'center', 17);
  }
  // the same for a grenade, small, over the sight: the warnings stand under it
  note(V) {
    const z = 17,
      w = V.title.length * z * this.cw,
      x = this.c.width / 2 - (w + 28) / 2,
      y = 206;
    if (V.hit === 'kill') {
      const g = this.g;
      g.fillStyle = C.osd;
      g.fillRect(x - 6, y - 19, w + 40, 26);
      g.font = `700 ${z}px ${FONT.osd}`;
      g.textAlign = 'left';
      g.fillStyle = C.tube;
      g.fillText(V.title, x + 28, y);
      this.keep(V.title, x + 28, y, 'left', z);
      g.fillRect(x - 1, y - 14, 18, 18);
      this.sign(V, x + 8, y - 5.5, 7.5);
      return;
    }
    this.text(V.title, x + 28, y, 'left', z);
    this.sign(V, x + 8, y - 6, 7.5);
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
    this.text(o.link.wire ? 'FIBER' : 'LQ ' + String(Math.round(o.link.c * 100)).padStart(3), L, 46);
    this.text(o.link.wire ? Math.round(o.link.run) + ' m' : o.link.rssi + ' dBm', L, 68, 'left', 15);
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
    for (let i = -4; i <= 4 && !o.bare; i++) {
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
    if (o.cam) this.text(o.cam, Rr, H / 2 + 27, 'right', 15); // under the height: the corner above belongs to the mission's own numbers
    if (o.note) this.note(o.note.V);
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
