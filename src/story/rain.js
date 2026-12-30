// Rain in the air: N streaks in a box that follows the camera, one draw call. Used by storm.js (The Bridge) and wetfront.js (The Front Line).
//   const [mesh, u] = rain(S, 1500, roof)      roof: shader code that is 1 where it is dry, q is the place
// The one who has it moves it: u.c the camera, u.v how it falls, u.p how far it has come, u.e how the drone flies, u.k how much, u.l its light
import * as T from 'three';
export const BOX = [34, 22, 34]; // m
export function rain(S, N, roof = '0.') {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(N * 4);
  for (let i = 0; i < a.length; i++) a[i] = Math.random();
  g.setAttribute('s', new T.InstancedBufferAttribute(a, 4));
  g.instanceCount = N;
  const u = { c: { value: new T.Vector3() }, v: { value: new T.Vector3(0, -9, 0) }, e: { value: new T.Vector3() }, p: { value: new T.Vector3() }, k: { value: 1 }, l: { value: new T.Color(0.5, 0.55, 0.6) } };
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: u,
      // p: how far the rain has moved. v: how it moves, seen from the drone, so that it comes at you when you fly fast
      vertexShader: `attribute vec4 s; uniform vec3 c,v,p,e; varying float a; varying vec2 u; const vec3 B=vec3(${BOX.map((n) => n.toFixed(1)).join()});
void main(){ vec3 q=mod(s.xyz*B+p-c,B)-B*.5+c; vec3 w=v-e*.55; float n=length(w); vec3 d=w/n; vec3 f=normalize(q-c), r=normalize(cross(d,f)+vec3(1e-4)); float D=length(q-c);
 vec3 P=q+d*(position.y-.5)*(.34+n*.022)+r*position.x*(.0035+D*.00055);
 float roof=${roof};
 a=(.55+.45*s.w)*smoothstep(.8,3.,D)*(1.-smoothstep(11.,17.,D))*(1.-roof); u=vec2(position.x,position.y*2.-1.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
      fragmentShader: 'uniform float k; uniform vec3 l; varying float a; varying vec2 u; void main(){ gl_FragColor=vec4(l,a*k*.34*max(0.,1.-u.x*u.x)*max(0.,1.-u.y*u.y)); }',
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 7;
  S.stage.g.add(m);
  return [m, u];
}
