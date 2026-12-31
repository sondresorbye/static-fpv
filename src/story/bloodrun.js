// Blood Run: what moves in the hospital. The box under the camera with its thermometer, the two wires the bags are caught on, curtains and
// papers, wet floors, the light through the holes, and the pieces of the house that come down behind the drone.
import * as T from 'three';
import { clamp, Geo } from '../util.js';
import { rr, R } from './stage.js';
import { F1, F2, B, HOOK, GATES } from './bloodplan.js';
import { LAMPS } from './bloodhouse.js';
export const local = (h, p) => [p[0] - h.x, p[1] - h.y, p[2] - h.z]; // the house is not turned
const RED = '#6b1420';
export function dust(S, x, y, z, k, n, vx = 0) {
  for (let i = 0; i < n; i++) {
    const a = R() * 6.28,
      s = rr(0.6, 5) * k,
      c = rr(0.16, 0.26),
      w = S.h.w(x + rr(-1.4, 1.4) * k, y + rr(0, 1.2) * k, z + rr(-1.6, 1.6) * k);
    S.fx.emit(...w, Math.cos(a) * s + vx, rr(-0.2, 1.4), Math.sin(a) * s, 0.8 * k, rr(2, 4) * k, rr(1, 2.6), [c, c * 0.97, c * 0.9], [c * 1.15, c * 1.1, c * 1.02], 0.55, { drag: 1.5, g: 0.05, wind: 0, fade: 0.05 });
  }
}

// ---- the box ----
// It sits where the charge sits on other drones, so its lid is in the lower edge of the picture, and the thermometer in it is the clock.
export function box(S) {
  const G = S.G,
    g = new T.Group(),
    lid = new T.Mesh(new Geo().at(0, 0, 0).box(0, -0.03, 0, 0.17, 0.06, 0.12, '#d9ddd6').box(0, 0.003, 0, 0.176, 0.012, 0.126, '#c9cec6').box(0, -0.012, 0.0615, 0.03, 0.02, 0.006, '#2b2f2e').box(-0.055, 0.0105, 0, 0.016, 0.004, 0.13, '#3b6b56').box(0.055, 0.0105, 0, 0.016, 0.004, 0.13, '#3b6b56').build(), S.stage.loc),
    c = document.createElement('canvas');
  c.width = 128;
  c.height = 48;
  const x = c.getContext('2d'),
    tex = new T.CanvasTexture(c),
    face = new T.Mesh(new T.PlaneGeometry(0.07, 0.0265), new T.MeshBasicMaterial({ map: tex }));
  tex.colorSpace = T.SRGBColorSpace;
  face.rotation.x = -1.05;
  face.position.set(0, 0.03, -0.052);
  g.add(lid, face);
  g.position.set(0, -0.128, -0.16);
  g.rotation.x = 0.12;
  lid.castShadow = false;
  G.cam.add(g);
  S.stage.undo.push(() => {
    G.cam.remove(g);
    lid.geometry.dispose();
    face.geometry.dispose();
    face.material.dispose();
    tex.dispose();
  });
  let was = '';
  return (deg, on, hot, split) => {
    g.visible = on && !G.obsOn && !G.lost;
    if (!g.visible) return;
    const s = deg.toFixed(1) + '\u00b0' + (hot ? '!' : '') + (split ? ' ' : '');
    if (s === was) return;
    was = s;
    x.fillStyle = '#07100c';
    x.fillRect(0, 0, 128, 48);
    x.fillStyle = deg > 8.4 ? '#ff5a38' : deg > 6.8 ? '#ffb347' : '#8fe8c0';
    x.font = 'bold 40px monospace';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(s.trim(), 64, 26);
    if (split) (x.strokeStyle = '#ff5a38'), (x.lineWidth = 7), x.strokeRect(3, 3, 122, 42); // one of the bags has gone
    tex.needsUpdate = true;
  };
}

// ---- the wires ----
export function wire(S, k) {
  const H = HOOK[k],
    h = S.h,
    at = h.w(H.x, H.y, H.z),
    g = new Geo().at(0, 0, 0),
    N = 10,
    sag = (u) => -0.05 * (1 - (2 * u - 1) ** 2);
  for (let i = 0; i < N; i++) {
    const a = i / N,
      b = (i + 1) / N;
    g.box(0, (sag(a) + sag(b)) / 2, ((a + b) / 2 - 0.5) * H.w, 0.022, 0.022, H.w / N + 0.01, '#e8e4d4');
  }
  // strips of a sheet, white and orange, so that the wire can be seen from the other end of the ward
  for (let i = 0; i < 9; i++) g.box(0, sag((i + 0.5) / 9) - 0.13, ((i + 0.5) / 9 - 0.5) * H.w, 0.015, 0.24, 0.11, i % 2 ? '#e8e4d8' : '#d8642a', 1, 1);
  S.stage.mesh(g, [...at, 0], { shadow: false });
  const swing = new T.Group(),
    bag = new T.Mesh(new Geo().at(0, 0, 0).box(0, -0.16, 0, 0.012, 0.32, 0.012, '#e8e4d4').box(0, -0.42, 0, 0.05, 0.22, 0.15, RED).box(0.027, -0.41, 0, 0.004, 0.1, 0.09, '#e8e6da').build(), S.stage.loc);
  swing.add(bag);
  swing.position.set(...at);
  swing.visible = false;
  S.stage.g.add(swing);
  let a = 0,
    v = 0,
    pp = null,
    n = -1;
  return {
    done: false,
    z: 0,
    // the drone goes over the wire, and what hangs under it stays there
    step(dt, p, vel) {
      if (this.done) {
        v += (-a * 24 - v * 1.1) * dt;
        a = clamp(a + v * dt, -1.9, 1.9);
        swing.rotation.z = a;
        return null;
      }
      if (!p || n !== S.G.sent) return (pp = p && p.slice()), (n = S.G.sent), null;
      const o = pp;
      pp = p.slice();
      if ((o[0] - H.x) * (p[0] - H.x) > 0 || Math.abs(o[0] - p[0]) > 3) return null;
      const u = (H.x - o[0]) / (p[0] - o[0] || 1),
        y = o[1] + (p[1] - o[1]) * u - H.y,
        z = o[2] + (p[2] - o[2]) * u - H.z;
      if (y < 0.05 || y > H.top - H.y + 0.05 || Math.abs(z) > H.w / 2) return Math.abs(z) < 6 ? 'missed' : null;
      this.done = true;
      this.z = z;
      swing.visible = true;
      swing.position.z += z;
      v = clamp(vel[0], -11, 11) * -0.75;
      return 'caught';
    },
    set() {
      this.done = true;
      swing.visible = true;
    },
    take() {
      swing.visible = false;
    },
  };
}

// ---- the blanket ----
// The last bag is not caught by a wire: he sets it down himself, on a blanket on the floor in front of whoever waits. Low and slow over it, and it
// lets go. Then her hands come and take it. The same three calls as a wire
export const PAD = { x: HOOK.down.x - 1.6, z: HOOK.down.z + 0.4, r: 1.25, h: 1.35, v: 4.2, sec: 0.12 };
export function blanket(S, med) {
  const P = PAD,
    at = S.h.w(P.x, 0, P.z),
    g = new Geo().at(0, 0, 0).box(0, 0.03, 0, 2.2, 0.05, 1.9, '#e8e4d8');
  for (const e of [-1, 1]) g.box(e * 1.02, 0.06, 0, 0.14, 0.02, 1.9, '#d8642a').box(0, 0.06, e * 0.88, 2.2, 0.02, 0.14, '#d8642a');
  g.box(0, 0.06, 0, 0.7, 0.02, 0.2, RED).box(0, 0.06, 0, 0.2, 0.02, 0.7, RED);
  S.stage.mesh(g, [...at, 0], { shadow: false });
  const bag = S.stage.mesh(new Geo().at(0, 0, 0).box(0, 0.12, 0, 0.42, 0.22, 0.3, RED).box(0, 0.24, 0, 0.3, 0.02, 0.18, '#e8e6da'), [...at, 0], { shadow: false });
  bag.visible = false;
  let t = 0,
    taken = -1;
  return {
    done: false,
    step(dt, p, vel) {
      if (this.done) {
        if (taken >= 0) {
          // up from the floor and into her arms
          taken += dt;
          const k = Math.min(1, Math.max(0, taken - 0.9) / 0.7),
            m = med();
          if (m) bag.position.set(at[0] + (m.x - at[0]) * 0.72 * k, at[1] + 0.06 + 0.62 * k, at[2] + (m.z - at[2]) * 0.72 * k);
        }
        return null;
      }
      if (!p) return (t = 0), null;
      const d = Math.hypot(p[0] - P.x, p[2] - P.z),
        v = Math.hypot(...vel);
      if (d < P.r && p[1] < P.h && v < P.v) t += dt;
      else t = 0;
      if (t > P.sec) {
        this.done = true;
        taken = 0;
        bag.visible = true;
        bag.position.set(at[0], at[1] + 0.06, at[2]);
        return 'caught';
      }
      return d < 5 && p[0] < P.x + 1 && p[0] > P.x - 4 && v > P.v + 1 ? 'fast' : null;
    },
    set() {
      this.done = true;
      taken = 9;
      bag.visible = true;
    },
    take() {
      bag.visible = false;
    },
  };
}

// ---- curtains, sheets and papers ----
// one mesh and one shader for all of them. They hang from the upper edge and move with the draught and with the drone
export function cloth(S) {
  const pos = [],
    aux = [],
    col = [],
    h = S.h,
    c3 = new T.Color();
  const quad = (p, uv, c, sh) => {
    c3.set(c);
    for (const i of [0, 1, 2, 0, 2, 3]) pos.push(...p[i]), aux.push(...uv[i]), col.push(c3.r * sh, c3.g * sh, c3.b * sh);
  };
  // along x or z, from the upper edge down
  const hang = (x, y, z, w, l, ax, c, sh = 0.5, ph = R() * 6) => {
    const n = Math.max(3, Math.round(w / 0.22)),
      m = 5,
      P = (i, j) => {
        const u = i / n - 0.5,
          f = 0.055 * Math.sin(i * 2.1 + ph);
        return h.w(x + (ax === 'x' ? u * w : f), y - (j / m) * l, z + (ax === 'x' ? f : u * w));
      };
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const k = sh * (0.74 + 0.36 * Math.sin(i * 2.1 + ph + 0.8));
        quad([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], [[j / m, ph, i / n], [j / m, ph, (i + 1) / n], [(j + 1) / m, ph, (i + 1) / n], [(j + 1) / m, ph, i / n]], c, k);
      }
  };
  const G1 = '#b9d3c2',
    W1 = '#e2dfd0';
  // in the ward: between the beds, drawn aside by the ones who left. The rail over the opening in the barricade
  for (const [x, z, w, c] of [[3.9, -4.7, 2.4, G1], [6.8, -4.7, 2.2, W1], [3.9, 4.7, 2.4, G1], [6.8, 4.6, 2.4, G1], [14.6, -4.7, 2.3, G1], [14.6, 4.7, 2.3, W1], [17.4, -4.8, 2, G1]]) hang(x, F2 + 2.7, z, w, 2, 'z', c);
  hang(10.3, F2 + 2.9, 0.35, 0.5, 1.9, 'z', W1, 0.8);
  hang(10.3, F2 + 2.9, 2.3, 0.4, 1.5, 'z', W1, 0.8);
  hang(0.35, 10.4, -1.5, 0.5, 2.2, 'z', W1, 0.9);
  hang(0.35, 10.4, 1.5, 0.45, 1.9, 'z', W1, 0.9);
  // the day room and the long wing
  for (const [x, z, w] of [[64.5, -5.6, 1.6], [70, -5.6, 1.5], [75, -5.6, 1.4], [66, 5.6, 1.5], [73, 5.6, 1.4]]) hang(x, F2 + 3, z, w, 2.4, 'x', G1, 0.6);
  for (const [x, z, w, c] of [[62.6, B - 4.7, 2.3, G1], [62.6, B + 4.7, 2.3, W1], [72.2, B + 4.7, 2.3, G1], [44.1, B - 4.8, 2.1, W1], [44.1, B + 4.8, 2.1, G1], [50.1, B - 4.8, 2.1, G1], [50.1, B + 4.8, 2.1, G1]]) hang(x, F2 + 2.7, z, w, 2, 'z', c);
  hang(66.6, F2 + 2.75, B - 0.45, 0.45, 1.8, 'z', G1, 0.8);
  hang(66.6, F2 + 2.75, B + 1.7, 0.35, 1.5, 'z', G1, 0.8);
  hang(77.7, 10.4, B - 1.95, 0.5, 2.3, 'z', W1, 0.9);
  // the cellar: a sheet on each side of the way to Sabine
  hang(-30, 2.9, B - 3.4, 2, 2.3, 'z', W1, 0.45);
  hang(-30, 2.9, B + 3.4, 2, 2.3, 'z', W1, 0.45);
  // papers in the air. aux.x over 2 says so, and then the corner is in the other two
  for (const [x0, x1, y0, y1, z0, n] of [[1, 19, F2 + 0.4, F2 + 3, 0, 26], [22, 41, F2 + 0.4, F2 + 2.6, 0, 14], [43, 77, F2 + 0.4, F2 + 3, 0, 28], [39, 77, F2 + 0.4, F2 + 3, B, 32], [18, 37, F1 + 0.5, F2 + 1.5, B, 26]])
    for (let i = 0; i < n; i++) {
      const w = h.w(rr(x0, x1), rr(y0, y1), z0 + rr(-1, 1) * (x0 === 22 ? 1.9 : 5)),
        ph = R() * 6;
      quad([w, w, w, w], [[2 + ph, -1, -1.4], [2 + ph, 1, -1.4], [2 + ph, 1, 1.4], [2 + ph, -1, 1.4]], '#e9e6d8', rr(0.4, 0.8));
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('aux', new T.Float32BufferAttribute(aux, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  const u = { t: { value: 0 }, me: { value: new T.Vector4(0, 0, 0, 0) } },
    m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: u,
        side: T.DoubleSide,
        vertexColors: true,
        vertexShader: `attribute vec3 aux; uniform float t; uniform vec4 me; varying vec3 vc;
void main(){ vec3 p=position; float b=0.;
 if(aux.x>1.5){ float f=aux.x; p+=vec3(sin(t*.7+f*9.),sin(t*.5+f*5.)*.6,cos(t*.6+f*7.))*.45; vec3 d=p-me.xyz; float k=me.w*exp(-dot(d,d)*.35); p+=normalize(d+vec3(.01))*k*.9;
  float a=t*(1.4+fract(f*3.7)*2.)+f*20.; vec3 e=normalize(vec3(cos(a),sin(a*.7),sin(a))), g=normalize(cross(e,vec3(.3,1.,.2))); p+=(e*aux.y+g*aux.z)*.068; b=.25*sin(a); }
 else { float l=aux.x*aux.x; vec3 d=p-me.xyz; float k=me.w*exp(-dot(d,d)*.22); p.x+=l*(.10*sin(t*1.7+aux.y+aux.z*2.)+.05*sin(t*3.9+aux.z*5.)); p.z+=l*.07*cos(t*1.3+aux.y); p.xz+=normalize(d.xz+.01)*l*k*.75; b=.12*sin(t*1.7+aux.y+aux.z*7.)*l; }
 vc=color*(1.+b); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        fragmentShader: 'varying vec3 vc; void main(){ gl_FragColor=vec4(vc*.62,1.); }',
      }),
    );
  S.stage.g.add(m);
  S.stage.undo.push(() => m.material.dispose());
  return (dt, q, on) => {
    u.t.value += dt;
    if (on) u.me.value.set(q.p[0], q.p[1], q.p[2], Math.min(1, q.speed / 9));
    else u.me.value.w *= 0.95;
  };
}

// ---- light: the sheets of dusty light under the holes and the windows, and the lamps that still burn ----
export function shafts(S) {
  const h = S.h,
    d = S.sky.sun0,
    p = [],
    u = [],
    X = -(d.x / d.y),
    Z = -(d.z / d.y),
    put = (q, k) => {
      for (const i of [0, 1, 2, 0, 2, 3]) p.push(q[i][0], q[i][1], q[i][2]), u.push(q[i][3], q[i][4], k);
    };
  const beam = (x, y, z, w, l, drop, k) => {
    for (let i = 0; i < 3; i++) {
      const t = (i - 1) * 0.6,
        [a, b] = i % 2 ? [[x + t * w, z - l], [x + t * w, z + l]] : [[x - w, z + t * l], [x + w, z + t * l]],
        A = h.w(a[0], y, a[1]),
        C = h.w(b[0], y, b[1]),
        e = Math.min(1, 5 / (drop * Math.hypot(X, Z) + 0.01)) * drop;
      put([[...A, 0, 1], [...C, 1, 1], [C[0] + X * e, C[1] - e, C[2] + Z * e, 1, 0], [A[0] + X * e, A[1] - e, A[2] + Z * e, 0, 0]], k * (0.7 + 0.3 * R()));
    }
  };
  for (const [x, y, z, w, l, dr] of [[7, 11, -3.6, 2.2, 1.5, 3.8], [66, 11, 3.2, 2, 1.5, 3.8], [70, 11, B + 3.4, 1.9, 1.4, 3.8], [52, 11, B - 3.4, 1.7, 1.3, 3.8], [20.5, 7.2, B + 2.6, 1.7, 1.4, 3.8], [-7, 3.4, B - 3.4, 1.5, 1.2, 3.4], [-41, 3.4, B + 3, 1.5, 1.2, 3.4]]) beam(x, y, z, w, l, dr, 1);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv3', new T.Float32BufferAttribute(u, 3));
  g.computeBoundingSphere();
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: 'attribute vec3 uv3; varying vec3 u; varying float d; void main(){ u=uv3; vec4 p=modelViewMatrix*vec4(position,1.); d=-p.z; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec3 u; varying float d; void main(){ float a=1.-abs(u.x*2.-1.); a=smoothstep(0.,.7,a)*smoothstep(0.,.3,u.y)*smoothstep(1.,.8,u.y); gl_FragColor=vec4(vec3(.09,.066,.038)*a*u.z*smoothstep(.6,5.,d),1.); }',
    }),
  );
  m.renderOrder = 5;
  S.stage.g.add(m);
  S.stage.undo.push(() => m.material.dispose());
  return () => {
    for (const [x, y, z, s, c, k] of LAMPS) {
      const w = h.w(x, y, z),
        f = k * (0.9 + 0.1 * Math.sin(S.t * 31 + x) * Math.sin(S.t * 7.3 + z));
      S.sky.glow.add(...w, s, [c[0] * f, c[1] * f, c[2] * f], 0.3);
    }
  };
}
// Water on the floor of the cellar: dark, with the lamps in it, standing in long streaks towards whoever looks
export function wet(S) {
  const h = S.h,
    l = LAMPS.filter((q) => q[1] < F1 + 3 && q[0] < 16).map((q) => new T.Vector4(...h.w(q[0], q[1], q[2]), 1)),
    g = new T.PlaneGeometry(65.4, 11.8);
  g.rotateX(-Math.PI / 2);
  while (l.length < 6) l.push(new T.Vector4(0, -99, 0, 0));
  const u = { L: { value: l.slice(0, 6) }, t: { value: 0 } },
    m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: u,
        vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
        fragmentShader: `varying vec3 w; uniform vec4 L[6]; uniform float t;
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 a=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1.,0.),vec2(12.9,78.2)),dot(i+vec2(0.,1.),vec2(12.9,78.2)),dot(i+1.,vec2(12.9,78.2))))*4375.5); return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y); }
void main(){ float a=smoothstep(.36,.5,n(w.xz*.42)*.7+n(w.xz*1.3)*.3); if(a<.01) discard; vec3 v=normalize(w-cameraPosition); float fr=.06+.94*pow(max(0.,1.-abs(v.y)),5.);
 vec2 r=vec2(n(w.xz*3.+t*.6),n(w.xz*3.+9.-t*.5))-.5; vec3 q=normalize(vec3(v.x+r.x*.05,-v.y,v.z+r.y*.05)); vec3 c=vec3(0.);
 for(int i=0;i<6;i++){ vec3 d=L[i].xyz-w; float k=length(d); d/=k; float e=max(0.,1.-length((q-d)*vec3(1.,.28,1.))*3.2); c+=vec3(3.2,1.9,.8)*e*e*e*L[i].w/(1.+k*k*.02); }
 vec3 o=vec3(.012,.014,.013)+vec3(.09,.1,.095)*fr+c*(.18+fr); gl_FragColor=vec4(o,a*(.62+.3*fr)); }`,
      }),
    );
  m.position.set(...h.w(-17.4, 0.022, B));
  m.renderOrder = 2;
  S.stage.g.add(m);
  S.stage.undo.push(() => m.material.dispose());
  return (dt) => (u.t.value += dt);
}

// ---- the house gives way ----
// Each piece waits for the drone to come so far, groans, and goes. What stands beside the line falls ahead of him, so that he sees it; what
// belongs over the line falls when he has been under it. None of it makes an opening smaller. at: x of the drone when it goes. y1: where it ends
const PIECES = [
  // [at, x, y0, z, w, h, d, kind, y1, tilt about x, tilt about z]
  { at: 41, p: [35.4, TOP(), B + 4.6], s: [3.4, 0.35, 3], y: 6.2, r: [0.25, 0.5], c: '#a5a498', cable: 1 },
  { at: 33, p: [39.5, 10.6, B - 0.6], s: [2.4, 0.35, 5], y: F2 + 0.2, r: [0.1, 0.3], c: '#a5a498' },
  { at: 29, p: [23, F2 - 0.2, B - 4.2], s: [3, 0.32, 3.2], y: F1 + 0.3, r: [-0.4, 0.2], c: '#8a887e' },
  { at: 23, p: [27.5, 10.2, B + 0.4], s: [3, 0.4, 6], y: F1 + 0.6, r: [0.12, -0.35], c: '#8f8b80' },
  { at: 20, p: [12, F2 - 0.3, B + 4.4], s: [2.6, 2.8, 2.6], y: 0.2, r: [0.12, 0.08], c: '#7f8c88', lift: 1 },
  { at: 12, p: [17.6, F2 - 0.2, B - 0.5], s: [2, 0.34, 7], y: F1 + 0.3, r: [0.15, 0.3], c: '#8a887e' },
  { at: 4, p: [8.4, 5.6, B], s: [1.4, 0.5, 8], y: 0.4, r: [0.2, 0.25], c: '#8f8b80' },
  { at: 2, p: [-6.5, F1 - 0.2, B + 4.4], s: [3.4, 0.32, 2.6], y: 0.25, r: [-0.45, 0.15], c: '#c9c8bc' },
  { at: -5, p: [0.4, F1, B + 0.8], s: [2, 0.5, 5], y: 0.4, r: [0.12, 0.35], c: '#8f8b80' },
  { at: -12, p: [-7.5, F1 - 0.2, B + 0.5], s: [3, 0.32, 5], y: 0.3, r: [0.2, -0.2], c: '#c9c8bc' },
  { at: -18, p: [-15.5, F1 - 0.2, B - 0.5], s: [3, 0.32, 6], y: 0.3, r: [-0.15, 0.2], c: '#c9c8bc' },
  // beside the line, in view, and down as he passes: never nearer than two metres to it
  { at: 34.9, p: [21.4, F2 - 0.2, B + 3.9], s: [2.4, 0.32, 2.2], y: F1 + 0.3, r: [0.5, 0.2], c: '#dedfd2' },
  { at: 31.9, p: [18.4, F2 - 0.2, B - 4.3], s: [2.2, 0.32, 2.4], y: F1 + 0.3, r: [-0.4, -0.3], c: '#dedfd2' },
  { at: 24.1, p: [10.6, F2 - 0.3, B - 4], s: [2.4, 0.34, 2.6], y: 0.3, r: [-0.5, 0.3], c: '#8f8b80' },
  { at: 16.1, p: [2.6, F2 - 0.3, B + 4.2], s: [2.4, 0.34, 2.6], y: 0.3, r: [0.4, -0.3], c: '#8f8b80' },
  { at: 8.7, p: [-4.8, F1 - 0.2, B - 3.1], s: [2.4, 0.3, 2.4], y: 0.25, r: [-0.4, 0.2], c: '#c9c8bc' },
  { at: -3.5, p: [-17, F1 - 0.2, B + 3.4], s: [2.4, 0.3, 2.4], y: 0.25, r: [0.4, 0.3], c: '#c9c8bc' },
  { at: -11.9, p: [-25.4, F1 - 0.2, B + 2.6], s: [2, 0.3, 2.2], y: 0.25, r: [0.3, -0.3], c: '#c9c8bc' },
];
// dust that is pushed out through an opening, round its edges: towards him before he is there, and after him when he has been through
function jet(S, q, k) {
  for (let i = 0; i < (k ? 12 : 9); i++) {
    const a = R() * 6.28,
      c = rr(0.18, 0.26),
      w = S.h.w(q.at[0] + (k ? -0.4 : 0.4), q.at[1] + Math.sin(a) * q.h * 0.5, q.at[2] + Math.cos(a) * q.w * 0.52);
    S.fx.emit(...w, k ? -rr(9, 15) : rr(3, 7), Math.sin(a) * rr(0.5, 2), Math.cos(a) * rr(0.8, 2.6), 0.22, rr(1, 2.1), rr(0.5, 1.1), [c, c * 0.96, c * 0.88], [c * 1.2, c * 1.14, c * 1.04], k ? 0.5 : 0.38, { drag: 1.6, g: 0, wind: 0, fade: 0.05 });
  }
}
function TOP() {
  return 10.5;
}
export function fall(S) {
  const h = S.h,
    G = S.G,
    l = PIECES.map((d) => {
      const g = new Geo().at(0, 0, 0),
        [w, t, b] = d.s;
      if (d.lift) {
        g.box(0, 0, 0, w, t, b, d.c).box(0, 0, -b / 2 - 0.02, 0.05, t, 0.02, '#2b2f2e').box(0, t / 2 + 0.1, 0, 0.5, 0.2, 0.5, '#3b413f');
        for (const e of [-0.12, 0.12]) g.box(e, t / 2 + 3, 0, 0.03, 6, 0.03, '#1b1917');
      } else {
        // a slab in three pieces that hold on to each other by their bars
        for (let i = 0; i < 3; i++) g.box(((i - 1) * w) / 3, (i % 2) * 0.05, rr(-0.15, 0.15), w / 3 - 0.02, t, b * rr(0.86, 1), i % 2 ? '#8f8b80' : d.c);
        for (let i = 0; i < 7; i++) g.box(w / 2 + 0.14, rr(-0.1, 0.1), (i / 6 - 0.5) * b * 0.9, 0.36, 0.03, 0.03, '#4a3529');
      }
      const m = S.stage.mesh(g, [...h.w(...d.p), 0]);
      m.rotation.order = 'XYZ';
      const y0 = h.y + d.p[1],
        c = null;
      return { d, m, y0, c, t: -1, y: 0, v: 0, done: 0 };
    });
  let front = 99,
    knock = 0,
    near = 0, // the openings that have blown towards him, and after him
    past = 0;
  const back = () => {
    for (const q of l) {
      q.t = -1;
      q.y = q.v = q.done = 0;
      q.m.position.y = q.y0;
      q.m.rotation.set(0, 0, 0);
      if (q.c) S.stage.drop(q.c), (q.c = null);
    }
    front = 99;
    near = past = 0;
  };
  return {
    back,
    step(dt, p) {
      if (p && p[2] > B - 7 && p[2] < B + 7) {
        front = Math.min(front, p[0]);
        for (const q of l) if (q.t < 0 && front < q.d.at && front > q.d.at - 14) (q.t = 0), S.snd.creak(...h.w(...q.d.p), 1.1);
      }
      const D = GATES.down;
      if (p && front < 99) {
        if (near < D.length && front < D[near].at[0] + 8.5) jet(S, D[near++], 0);
        if (past < D.length && front < D[past].at[0] - 0.6) jet(S, D[past++], 1);
      }
      for (const q of l) {
        if (q.t < 0 || q.done) continue;
        q.t += dt;
        const D = q.d,
          H = D.p[1] - D.y,
          wait = q.d.p[0] < front - 1 ? 0.12 : 0.22; // it trembles first
        if (q.t < wait) {
          q.m.rotation.x = Math.sin(q.t * 90) * 0.012;
          continue;
        }
        q.v += 12.5 * dt;
        q.y = Math.min(H, q.y + q.v * dt);
        const k = q.y / H;
        q.m.position.y = q.y0 - q.y;
        q.m.rotation.set(D.r[0] * k, 0, D.r[1] * k);
        if (p && !G.q.dead && Math.abs(p[0] - D.p[0]) < D.s[0] / 2 && Math.abs(p[2] - D.p[2]) < D.s[2] / 2 && Math.abs(p[1] - (D.p[1] - q.y)) < D.s[1] / 2 + 0.1) (S.why = 'house'), G.lose('crash');
        if (k < 1) continue;
        q.done = 1;
        dust(S, D.p[0], D.y, D.p[2], 1.1, 9);
        S.snd.thunk(...h.w(D.p[0], D.y, D.p[2]));
        S.snd.low();
        if (p) G.threats.kick(rr(-0.35, 0.35), rr(-0.35, 0.35));
        // lying there it is solid
        const w = h.w(D.p[0], D.y - D.s[1] / 2, D.p[2]);
        q.c = S.stage.solid(...w, D.s[0] * 0.9, D.s[1] + 0.2, D.s[2] * 0.9);
      }
      // the dust that comes after him, and what trickles down round him
      if (!p || front > 40) return;
      if ((knock -= dt) > 0) return;
      knock = 0.05;
      const x = front + rr(5, 9),
        top = front > 25 ? 8.5 : front > -2 ? 5 : 2.4,
        c = rr(0.13, 0.21),
        w = h.w(x, rr(0.2, 1) * top, B + rr(-3.5, 3.5));
      if (front > -20) S.fx.emit(...w, -rr(5, 10), rr(-0.3, 0.6), rr(-1, 1), 1, rr(2.4, 4.2), rr(0.9, 1.7), [c, c * 0.96, c * 0.88], [c * 1.2, c * 1.14, c * 1.04], 0.6, { drag: 1.1, g: 0, wind: 0, fade: 0.08 });
      for (let i = 0; i < 2; i++) {
        const a = h.w(front - rr(1, 9), front > 25 ? 9.6 : front > 0 ? 6.6 : 3.1, B + rr(-3, 3));
        S.fx.emit(...a, rr(-0.3, 0.3), rr(-1.4, -0.3), rr(-0.3, 0.3), 0.03, rr(0.1, 0.35), rr(0.6, 1.3), [0.3, 0.28, 0.25], [0.3, 0.28, 0.25], 0.35, { drag: 0.7, g: 3, wind: 0, fade: 0.05 });
      }
    },
  };
}
