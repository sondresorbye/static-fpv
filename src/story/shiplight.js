// What the ship and the boats of Dead Water are drawn with: wet steel, the rooms below deck with lamps that swing, the water on their floor, and
// lit windows. All of it is made when the mission is set up, so that nothing is built in flight.
import * as T from 'three';
import { Geo, matte } from '../util.js';
import { FLOOR } from './shipplan.js';
import { SWING, ROOF } from './shipin.js';
const vec = (n) => Array.from({ length: n }, () => new T.Vector3());
// Four lamps on cords. at: where they are in the world, own: in the frame of the ship, up: along the cord
export class Swing {
  constructor() {
    this.u = { lAt: { value: vec(4) }, lOwn: { value: vec(4) }, lUp: { value: vec(4) }, lCol: { value: SWING.map((s) => new T.Vector4(...s[3], s[4])) } };
    const g = new Geo().at(0, 0, 0);
    // the bulb, a tin shade over it and three wires round it
    g.cyl(0, 0, 0, 0.075, 0.17, '#fff0c8', 8);
    const n = g.c.length;
    for (let i = 0; i < n; i++) g.c[i] *= 6;
    g.cyl(0, 0.17, 0, 0.27, 0.13, '#0d0f0e', 10, 'y', 0.09).box(0, 0.24 + 1, 0, 0.025, 2, 0.025, '#0b0b0a');
    for (let i = 0; i < 6; i++) g.box(Math.cos(i * 1.047) * 0.13, -0.02, Math.sin(i * 1.047) * 0.13, 0.012, 0.3, 0.012, '#0b0b0a');
    this.g = g.build();
  }
  add(to, mat) {
    this.m = SWING.map(() => {
      const m = new T.Mesh(this.g, mat);
      to.add(m);
      return m;
    });
  }
  // they hang straight down while the ship leans, and a good deal over it
  step(t, ship) {
    for (let i = 0; i < 4; i++) {
      const [x, y, z] = SWING[i],
        l = ROOF - y,
        a = -ship.roll * 2.1 + 0.07 * Math.sin(t * 2.4 + i * 2),
        b = 0.09 * Math.sin(t * 1.9 + i),
        o = this.u.lOwn.value[i].set(x + Math.sin(a) * l, ROOF - Math.cos(a) * l, z + Math.sin(b) * l);
      this.u.lUp.value[i].set(x - o.x, ROOF - o.y, z - o.z).normalize().applyQuaternion(ship.o.quaternion);
      this.m[i].position.copy(o);
      this.m[i].rotation.set(-b, 0, a);
      this.m[i].scale.y = 1;
      this.u.lAt.value[i].copy(o).applyQuaternion(ship.o.quaternion).add(ship.o.position);
    }
  }
  dispose() {
    this.g.dispose();
  }
}
const HEAD = 'uniform vec3 lAt[4],lOwn[4],lUp[4]; uniform vec4 lCol[4];';
// Below deck no sun and no sky comes in. Most of the light is baked into the colours (shipin.js). The lamps that swing are worked out here, with
// what the frames in the walls and the beams in the ceiling keep from it, and the wires of their own cage
export function dim(sw) {
  const m = matte({ local: true, steel: 1 }),
    b = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    b(s);
    Object.assign(s.uniforms, sw.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 alb; varying vec3 vAl,vP,vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vAl=alb; vP=(modelMatrix*vec4(position,1.)).xyz; vN=mat3(modelMatrix)*normal;');
    s.fragmentShader = s.fragmentShader
      .replace('if(vWN.y>.7) diffuseColor', 'if(vWN.y>9.) diffuseColor') // no dust of the open air down here
      // The light is in the colours here, and the paint and the rust have colours of their own: they are put on the bare colour, and the light
      // comes after. Otherwise the rust shines by itself in the dark. pk: how bright the bare colour is, so that rust follows the dirt on the wall
      .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 pa=vAl.r+vAl.g>0.? vAl : vColor.rgb, pl=vColor.rgb/max(pa,vec3(1e-4)); float pk=max(dot(pa,vec3(.3,.6,.1)),1e-4)/.2; diffuseColor.rgb=pa/pk;')
      .replace('/*painted*/', 'vec3 pt=diffuseColor.rgb*pk; diffuseColor.rgb=pt*pl;')
      .replace('#include <common>', '#include <common>\nvarying vec3 vAl,vP,vN;' + HEAD)
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight=diffuseColor.rgb;
 if(vAl.r+vAl.g>0.){ vec3 N=normalize(vN), D=vec3(0.); bool eng=vW.z<-22.05; float st=eng?2.4:2.4, z0=eng?-50.3:-20.8, sb=eng?3.4:4., b0=eng?-50.:-20.;
  for(int i=0;i<2;i++){ int k=i+(eng?2:0); vec3 L=lAt[k]-vP; float d=length(L); L/=d; float f=max(0.,1.-d/lCol[k].w); f*=f; if(f<=0.) continue;
   vec3 o=lOwn[k]; float sh=1.;
   if(abs(vW.x)>7.2){ float off=.3/max(.4,7.6-abs(o.x)*sign(vW.x*o.x))*(o.z-vW.z); sh*=1.-.85*min(1.,abs(floor((vW.z-z0)/st)-floor((vW.z+off-z0)/st))); }
   if(vW.y>${(ROOF - 0.06).toFixed(2)}){ float off=.4/(${ROOF.toFixed(2)}-o.y)*(o.z-vW.z); sh*=1.-.85*min(1.,abs(floor((vW.z-b0)/sb)-floor((vW.z+off-b0)/sb))); }
   vec3 up=lUp[k], e=normalize(cross(up,vec3(0.,0.,1.))), h=cross(e,up); float c=dot(-L,up), az=atan(dot(L,e),dot(L,h))*.95493; // the shade over it, and six wires
   sh*=(1.-.93*smoothstep(.12,.42,c))*(1.-.6*(1.-smoothstep(.05,.16,abs(fract(az)-.5)))*(1.-smoothstep(.8,.97,abs(c))));
   D+=lCol[k].rgb*f*sh*(.08+.92*max(0.,dot(N,L))); }
  outgoingLight+=pt*D; }
#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'matte-dim3';
  return m;
}
// Steel and wood that the sea has just gone over: darker, and the sky lies in it
export function wet(sky, steel) {
  const m = matte({ local: true, steel }),
    b = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    b(s);
    s.uniforms.wSky = sky;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 wSky;').replace(
      '#include <opaque_fragment>',
      `{ vec3 e=normalize(vViewPosition); float nv=max(0.,dot(normal,e)), up=smoothstep(.55,.9,vWN.y);
 float pool=smoothstep(.38,.62,texture2D(uN,vW.xz*.09+.2).r), run=${steel ? 'smoothstep(.35,.65,texture2D(uN,vec2((vW.x+vW.z)*.07,vW.y*.05)).r)' : 'smoothstep(.45,.75,texture2D(uN,vec2((vW.x+vW.z)*.9,vW.y*.06)).g)'};
 float w=mix(.35+.65*run,.3+.7*pool,up); outgoingLight*=1.-.3*w; outgoingLight+=wSky*w*(.03+.97*pow(max(0.,1.-nv),5.))*mix(.55,.95,up); }
#include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => 'matte-wet' + (steel ? 'steel' : '');
  return m;
}
// The water on the floor: it runs to the low side after the ship has gone over. Lamps lie in it
export function bilge(sw, map) {
  const g = new T.PlaneGeometry(15.1, 73.2, 14, 60).rotateX(-Math.PI / 2).translate(0, FLOOR + 0.17, -14.8),
    u = { ...sw.u, t: { value: 0 }, lean: { value: 0 }, map: { value: map } },
    m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: u,
        vertexShader: `uniform float t,lean; varying vec3 vP,vO; void main(){ vec3 p=position; p.y+=p.x*lean+.05*sin(p.z*.7+t*1.7)*sin(p.x*.5+t)+.03*sin(p.x*1.9-t*2.6); vO=p; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `uniform float t; uniform sampler2D map; varying vec3 vP,vO; ${HEAD}
void main(){ vec3 V=normalize(vP-cameraPosition); vec4 a=texture2D(map,vO.xz*.11+vec2(t*.05,t*.02)), b=texture2D(map,vO.zx*.27-vec2(t*.06,0.)); vec3 n=normalize(vec3((a.x-.5)*.5+(b.x-.5)*.35,1.,(a.y-.5)*.5+(b.y-.5)*.35)), R=reflect(V,n);
 vec3 c=vec3(.004,.005,.005); bool eng=vO.z<-22.05; float fo=smoothstep(.72,.95,a.w*.6+b.w*.4+.3*smoothstep(6.3,7.5,abs(vO.x)));
 for(int i=0;i<2;i++){ int k=i+(eng?2:0); vec3 L=lAt[k]-vP; float d=length(L); L/=d; float f=max(0.,1.-d/lCol[k].w); f*=f; c+=lCol[k].rgb*(f*(vec3(.022,.018,.012)+.16*fo)+pow(max(0.,dot(R,L)),70.)*.42/(1.+d*.12)); }
 if(!eng){ vec3 L=vec3(-2.2,-.6,-20.9)-vO; float d=length(L); c+=vec3(1.6,.2,.12)*pow(max(0.,dot(R,L/d)),30.)*step(-22.,vO.z)*exp(-d*.12)+vec3(.5,.06,.04)*exp(-d*.7)*.2; }
 gl_FragColor=vec4(c,1.); }`,
      }),
    );
  m.step = (dt, roll) => {
    u.t.value += dt;
    u.lean.value += (-Math.tan(roll) * 0.3 - u.lean.value) * Math.min(1, dt * 1.6);
  };
  return m;
}
// Windows with somebody at home: one geometry for each deck, so that the decks can go dark one by one. They lie just outside the dark panes
export function pane(g, R, x, y, z, w, h, side = 0, warm = 1) {
  const f = side || z > -46 ? 1 : -1; // which way it looks
  const k = 0.3 + R() * R() * 1.1,
    c = warm ? ['#ffc878', '#ffd79a', '#f2b264'][(R() * 3) | 0] : '#9fd8c4',
    put = (u, v, a, b, col, m, o = 0) => {
      const n = g.c.length;
      side ? g.box(x + side * o, y + v, z + u, 0.03, b, a, col) : g.box(x + u, y + v, z + f * o, a, b, 0.03, col);
      for (let i = n; i < g.c.length; i++) g.c[i] *= m;
    };
  // the ceiling with the lamp, the wall, and what stands in front of it
  put(0, h * 0.33, w, h * 0.34, c, 1.9 * k);
  put(0, 0, w, h * 0.34, c, 1.1 * k);
  put(0, -h * 0.33, w, h * 0.34, c, 0.5 * k);
  if (R() < 0.45) put((R() < 0.5 ? -1 : 1) * w * 0.32, 0, w * 0.36, h, '#8a5a3a', 0.6 * k, 0.012);
  put(0, 0, w * 0.06, h, '#14110d', 1, 0.02);
  if (R() < 0.25) put(w * (R() - 0.5) * 0.4, -h * 0.17, w * 0.24, h * 0.62, '#17100a', 1, 0.016);
}
