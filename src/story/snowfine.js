// What stands indoors in Whiteout, as it is seen: the aircraft, the fuel truck, crates, benches, walls and floors. What stops a drone is in
// snowbase.js and is not touched by anything here. Everything is made by `Fine`, which rounds the shapes and remembers for each corner how far
// along and around it lies in metres and what it is made of (KIND), and is drawn by one material (surface() below, material() in snowbase.js).
import * as T from 'three';
import { rng } from '../util.js';

export const KIND = { plain: 0, skin: 1, paint: 2, rubber: 3, glass: 4, wood: 5, plaster: 6, sheet: 7, bare: 8, lamp: 9 };
const { plain, skin, paint, rubber, glass, wood, plaster, sheet, bare, lamp } = KIND;
const V = (x, y, z) => new T.Vector3(x, y, z),
  C = new Map(),
  P = V(),
  N = V();
export class Fine {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.s = [];
    this.m = new T.Matrix4();
    this.base = new T.Matrix4();
  }
  // where the next things stand. on(): the place itself, at(): a piece of what stands there
  on(x, y, z, yaw = 0) {
    this.base.makeRotationY(yaw).setPosition(x, y, z);
    this.m.copy(this.base);
    return this;
  }
  at(x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0) {
    this.m.makeRotationFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')).setPosition(x, y, z).premultiply(this.base);
    return this;
  }
  v(p, n, u, w, k, col, sh = 1) {
    let c = C.get(col);
    if (!c) C.set(col, (c = new T.Color(col)));
    P.set(...p).applyMatrix4(this.m);
    N.set(...n).transformDirection(this.m);
    this.p.push(P.x, P.y, P.z);
    this.n.push(N.x, N.y, N.z);
    this.c.push(c.r * sh, c.g * sh, c.b * sh);
    this.s.push(u, w, k);
  }
  // a face with corners against the clock, each [p, n, u, v]
  face(a, b, c, d, k, col, sh) {
    const same = (p, q) => Math.abs(p[0][0] - q[0][0]) + Math.abs(p[0][1] - q[0][1]) + Math.abs(p[0][2] - q[0][2]) < 1e-7;
    if (!same(a, b) && !same(b, c) && !same(a, c)) for (const q of [a, b, c]) this.v(q[0], q[1], q[2], q[3], k, col, sh);
    if (d && !same(a, c) && !same(c, d) && !same(a, d)) for (const q of [a, c, d]) this.v(q[0], q[1], q[2], q[3], k, col, sh);
    return this;
  }
  // a box with its edges taken off, and the paint worn from them. y is the middle
  box(x, y, z, w, h, d, col, k = paint, r = Math.min(0.03, w / 4, h / 4, d / 4), worn = 1.35) {
    const H = [w / 2, h / 2, d / 2],
      O = [x, y, z],
      at = (s, j) => s.map((e, i) => O[i] + e * (H[i] - (i === j ? 0 : r))),
      uv = (p, j) => (j === 0 ? [p[2] - z, p[1] - y] : j === 1 ? [p[0] - x, p[2] - z] : [p[0] - x, p[1] - y]);
    for (let j = 0; j < 3; j++)
      for (const e of [-1, 1]) {
        const a = (j + 1) % 3,
          b = (j + 2) % 3,
          n = [0, 0, 0],
          q = [];
        n[j] = e;
        for (const [f, g] of e > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
          const s = [0, 0, 0];
          (s[j] = e), (s[a] = f), (s[b] = g);
          const p = at(s, j);
          q.push([p, n, ...uv(p, j)]);
        }
        this.face(...q, k, col);
        if (!r) continue;
        // the edge between this side and the next
        for (const f of [-1, 1]) {
          const s = [0, 0, 0],
            m = [0, 0, 0];
          (s[j] = e), (s[a] = f), (m[j] = e * 0.707), (m[a] = f * 0.707);
          const c = (g, i) => ((s[b] = g), [at(s, i), m, g * H[b], 0]),
            l = [c(-1, j), c(-1, a), c(1, a), c(1, j)];
          this.face(...(e * f > 0 ? l : l.reverse()), k, col, worn);
        }
      }
    if (r)
      for (const e of [-1, 1]) for (const f of [-1, 1]) for (const g of [-1, 1]) {
        const n = [e * 0.577, f * 0.577, g * 0.577],
          t = [0, 1, 2].map((j) => [at([e, f, g], j), n, 0, 0]);
        this.face(...(e * f * g > 0 ? t : t.reverse()), null, k, col, worn);
      }
    return this;
  }
  // Something round about the z axis. L: [z, radius, how far up its middle lies] from the back to the front. a, b: only a part of the way round,
  // 0 is straight up and it goes towards +x. flat: how high it is against how wide
  lathe(L, col, k = skin, seg = 20, a = 0, b = 6.2832, flat = 1) {
    let u = 0;
    for (let i = 0; i < L.length - 1; i++) {
      const [z0, r0, y0 = 0] = L[i],
        [z1, r1, y1 = 0] = L[i + 1],
        l = Math.hypot(z1 - z0, r1 - r0),
        dir = (j) => {
          const [p, q] = [L[Math.max(0, j - 1)], L[Math.min(L.length - 1, j + 1)]],
            // a sharp bend stays sharp
            [e, f] = Math.abs(slope(L, j) - slope(L, j - 1)) > 0.9 ? [L[i], L[i + 1]] : [p, q];
          return Math.atan2(f[1] - e[1], f[0] - e[0]);
        },
        s0 = dir(i),
        s1 = dir(i + 1),
        R = Math.max(r0, r1);
      for (let j = 0; j < seg; j++) {
        const A = a + ((b - a) * j) / seg,
          B = a + ((b - a) * (j + 1)) / seg,
          q = (t, z, r, y, s, w) => [[Math.sin(t) * r, y + Math.cos(t) * r * flat, z], [Math.sin(t) * Math.cos(s), (Math.cos(t) * Math.cos(s)) / flat, -Math.sin(s)], w, t * R],
          l4 = [q(A, z0, r0, y0, s0, u), q(A, z1, r1, y1, s1, u + l), q(B, z1, r1, y1, s1, u + l), q(B, z0, r0, y0, s0, u)];
        this.face(...l4, k, col);
      }
      u += l;
    }
    return this;
  }
  // a round thing with two ends, lying along z, standing along y or across along x, in the place x, y, z
  drum(x, y, z, r, h, col, k = paint, axis = 'z', seg = 14, r2 = r, e = Math.min(0.03, r * 0.2)) {
    const m = this.m.clone(),
      t = new T.Matrix4();
    if (axis === 'y') t.makeRotationX(-Math.PI / 2);
    if (axis === 'x') t.makeRotationY(Math.PI / 2);
    this.m.multiply(t.setPosition(x, y, z));
    this.lathe([[-h / 2, 0], [-h / 2, r - e], [-h / 2 + e, r], [h / 2 - e, r2], [h / 2, r2 - e], [h / 2, 0]], col, k, seg);
    this.m.copy(m);
    return this;
  }
  // a pipe or a cable through some points
  pipe(L, r, col, k = paint, seg = 6) {
    const Q = L.map((p) => V(...p));
    let u = 0;
    for (let i = 0; i < Q.length - 1; i++) {
      const ring = (j) => {
          const t = V().subVectors(Q[Math.min(j + 1, Q.length - 1)], Q[Math.max(0, j - 1)]).normalize(),
            a = V(t.z, 0, -t.x);
          if (a.lengthSq() < 0.01) a.set(1, 0, 0);
          a.normalize();
          return [a, V().crossVectors(t, a)];
        },
        A = ring(i),
        B = ring(i + 1),
        l = Q[i].distanceTo(Q[i + 1]),
        c = (o, [a, b], j, w) => {
          const t = (j / seg) * 6.2832,
            n = [0, 1, 2].map((e) => a.getComponent(e) * Math.cos(t) + b.getComponent(e) * Math.sin(t));
          return [[o.x + n[0] * r, o.y + n[1] * r, o.z + n[2] * r], n, w, t * r];
        };
      for (let j = 0; j < seg; j++) this.face(c(Q[i], A, j, u), c(Q[i], A, j + 1, u), c(Q[i + 1], B, j + 1, u + l), c(Q[i + 1], B, j, u + l), k, col);
      u += l;
    }
    return this;
  }
  // A wing: S are its sections from one tip to the other, [across, up, along, chord, thickness]. up: it stands on end, as a rudder
  wing(S, col, k = skin, up = false) {
    // the front edge is at +z
    const F = [[0.5, 0], [0.47, 0.32], [0.38, 0.7], [0.2, 1], [-0.05, 0.86], [-0.5, 0.06], [-0.5, -0.06], [-0.05, -0.42], [0.2, -0.5], [0.38, -0.42], [0.47, -0.22]],
      n = F.length,
      at = ([a, h, l, c, t], j) => {
        const [z, y] = F[(j + n) % n],
          q = [a, h + (y * t) / 1.5, l + z * c];
        return up ? [q[1] - h, a, q[2]] : q;
      };
    for (let i = 0; i < S.length - 1; i++)
      for (let j = 0; j < n; j++) {
        const nor = (g) => {
            const p = at(S[i], g - 1),
              q = at(S[i], g + 1),
              dz = q[2] - p[2],
              d = up ? q[0] - p[0] : q[1] - p[1],
              l = Math.hypot(dz, d) || 1;
            return up ? [-dz / l, 0, d / l] : [0, -dz / l, d / l];
          },
          c = (s, g) => {
            const p = at(s, g);
            return [p, nor(g), up ? p[1] : p[0], p[2]];
          },
          l = [c(S[i], j), c(S[i + 1], j), c(S[i + 1], j + 1), c(S[i], j + 1)];
        this.face(...(up ? l.reverse() : l), k, col);
      }
    for (const [s, e] of [[S[0], -1], [S[S.length - 1], 1]])
      for (let j = 1; j < n - 1; j++) {
        const o = up ? [0, e, 0] : [e, 0, 0],
          l = [0, j, j + 1].map((g) => [at(s, g), o, 0, 0]);
        this.face(...((e > 0) !== up ? l.reverse() : l), null, k, col);
      }
    return this;
  }
  // a wheel that turns about x: tyre, rim and hub
  wheel(x, y, z, r, w, side = Math.sign(x) || 1, rim = '#6a6f70') {
    const m = this.m.clone();
    this.m.multiply(new T.Matrix4().makeRotationY((side * Math.PI) / 2).setPosition(x, y, z));
    const h = w / 2;
    this.lathe([[-h, 0], [-h, r * 0.8], [-h * 0.7, r * 0.97], [0, r], [h * 0.7, r * 0.97], [h, r * 0.82], [h * 0.9, r * 0.6]], '#15171a', rubber, 20);
    this.lathe([[h * 0.9, r * 0.6], [h * 0.45, r * 0.54], [h * 0.35, r * 0.28], [h * 0.95, r * 0.22], [h, 0]], rim, paint, 14);
    for (let i = 0; i < 6; i++) this.box(Math.sin(i * 1.047) * r * 0.4, Math.cos(i * 1.047) * r * 0.4, h * 0.42, r * 0.07, r * 0.07, h * 0.2, '#3c3f40', paint, 0);
    this.m.copy(m);
    return this;
  }
  // the pieces of so many metres along z that something stands in: [number, from, to]
  along(len) {
    const N = new Map();
    for (let i = 0; i < this.p.length; i += 9) {
      const z = (this.p[i + 2] + this.p[i + 5] + this.p[i + 8]) / 3,
        k = Math.floor(z / len),
        q = N.get(k) || N.set(k, [k, 1e9, -1e9]).get(k);
      (q[1] = Math.min(q[1], z)), (q[2] = Math.max(q[2], z));
    }
    return [...N.values()];
  }
  // all of it, or only the triangles of some kinds, and of one piece
  build(kinds, len, piece) {
    const g = new T.BufferGeometry(),
      T3 = [];
    for (let i = 0; i < this.p.length; i += 9)
      if ((!kinds || kinds.includes(this.s[i + 2])) && (!len || Math.floor((this.p[i + 2] + this.p[i + 5] + this.p[i + 8]) / 3 / len) === piece)) T3.push(i);
    for (const [k, l] of [['position', this.p], ['normal', this.n], ['color', this.c], ['s', this.s]]) {
      const a = new Float32Array(T3.length * 9);
      T3.forEach((q, i) => { for (let e = 0; e < 9; e++) a[i * 9 + e] = l[q + e]; });
      g.setAttribute(k, new T.BufferAttribute(a, 3));
    }
    g.computeBoundingSphere();
    return g;
  }
}
const slope = (L, j) => {
  j = Math.max(0, Math.min(L.length - 2, j));
  return Math.atan2(L[j + 1][1] - L[j][1], L[j + 1][0] - L[j][0]);
};

// ---- what the material does with it ----
// before the snow is laid on. u and v are metres, wn is the normal in the world, V5 the way to the eye. gloss: how much of the lamps it throws back
export const surface = {
  vary: 'varying vec3 vS;',
  head: `varying vec3 vS;
float h21(vec2 p){ p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
// a thin line that is never thinner than a dot of the picture, only weaker
float seam(float x,float every,float w){ float d=abs(fract(x/every+.5)-.5)*every, f=max(fwidth(x),1e-5), q=max(w,f); return (1.-smoothstep(q*.5,q,d))*min(1.,w/f)*clamp(2.-f*4./every,0.,1.); }
vec3 shine(vec3 p,vec3 n,vec3 v,float e){ vec3 r=reflect(-v,n), s=vec3(0.); for(int i=0;i<10;i++){ vec3 d=uLp[i].xyz-p; float l=length(d), k=max(0.,1.-l/(uLp[i].w*1.4)); s+=uLc[i]*k*k*pow(max(0.,dot(r,d)/max(l,.01)),e); } return s; }`,
  // e: how sharp the shine is
  main: `float kd=floor(vS.z+.5), gloss=0., sharp=24., near5=exp(-D*.09); vec2 uv5=vS.xy; vec3 V5=(cameraPosition-vW)/max(D,.01), alb=vColor.rgb;
 vec4 n5=texture2D(uN,uv5*.31+kd*.17), n6=texture2D(uN,uv5*vec2(1.9,.23)+.4); float low=1.-smoothstep(0.,1.6,vW.y);
 if(kd<1.5&&kd>.5){ // the skin of an aircraft: plates, rivets along them, and what has run down
  vec2 q5=uv5/vec2(1.15,.62)+.5, rv=abs(fract(q5)-.5)*vec2(1.15,.62), fw=fwidth(uv5)+1e-5, w5=max(vec2(.012),fw), ln=(1.-smoothstep(w5*.5,w5,rv))*min(vec2(1.),.012/fw)*clamp(2.-fw*vec2(3.5,6.5),0.,1.); float mn=min(rv.x,rv.y), pl=max(ln.x,ln.y);
  vec2 dt=abs(fract(uv5/.075)-.5)*.075; float dots=(1.-smoothstep(.00004,.00015,dot(dt,dt)))*step(mn,.06)*step(.02,mn)*clamp(1.6-D*.13,0.,1.);
  alb*=.9+.16*h21(floor(q5))+.22*(n5.r-.5); alb*=mix(vec3(1.),vec3(.55,.5,.44),smoothstep(.45,.8,n6.g*.6+n5.b*.5)*.6*(1.-abs(wn.y)*.5)); alb*=(1.-.55*pl)*(1.-.35*dots)*(1.-.27*(1.-smoothstep(-.8,.1,wn.y)));
  gloss=.12+.12*n5.g; }
 else if(kd<2.5&&kd>1.5){ // painted steel that has been used: scratches, dirt from below, rust where the paint is gone
  float sc=smoothstep(.66,.74,n5.r*.55+n5.g*.45), run=smoothstep(.5,.8,n6.r)*.5; alb*=.86+.3*n5.b; alb=mix(alb,vec3(.17,.09,.055)*(.6+.8*n5.g),sc*.8); alb=mix(alb,alb*vec3(.6,.53,.46),run); alb=mix(alb,vec3(.085,.078,.07),low*(.25+.6*n5.r)); gloss=.13*(1.-sc)*(1.-low*.6); sharp=26.; }
 else if(kd<3.5&&kd>2.5){ alb*=.8+.5*n5.r; alb=mix(alb,vec3(.13,.125,.12),low*n5.g*.5); gloss=.03; sharp=8.; }
 else if(kd<4.5&&kd>3.5){ float fz=smoothstep(.5,.75,n5.r*.6+n5.g*.4); alb=mix(vec3(.018,.024,.03),vec3(.3,.34,.38),fz*.22); gloss=.3*(1.-fz*.7); sharp=90.; }
 else if(kd<5.5&&kd>4.5){ float bd=seam(uv5.y,.14,.012), gr=texture2D(uN,uv5*vec2(.35,4.7)).r; alb*=.62+.7*gr; alb*=.85+.3*h21(vec2(floor(uv5.y/.14+.5),kd)); alb*=1.-.7*bd; }
 else if(kd<6.5&&kd>5.5){ // plaster: oil paint to shoulder height, a line over it, damp from the roof and dirt from below, and patches that have fallen off
  float e5=vW.y-1.62+(n5.r-.5)*.02, lo=1.-smoothstep(-.01,.01+fwidth(vW.y),e5); alb*=.88+.2*n5.r+.12*(n6.g-.5); alb=mix(alb,vec3(.085,.115,.1)*(.8+.4*n5.g),lo); alb=mix(alb,vec3(.11,.035,.025),(1.-smoothstep(.02,.03+fwidth(vW.y),abs(e5-.03)))*.8);
  float dm=smoothstep(.5,.78,n6.r*.6+n5.b*.25+.3*smoothstep(3.,8.,vW.y)); alb=mix(alb,alb*vec3(.5,.44,.36),dm*.7); float of=smoothstep(.655,.68,n5.g*.6+n5.r*.4); alb=mix(alb,vec3(.13,.1,.08)*(.6+.8*n6.g),of*.85); alb*=.55+.45*smoothstep(0.,.7,vW.y+n5.b*.3); gloss=.08*lo*(1.-of); }
 else if(kd<7.5&&kd>6.5){ // sheets of a wall: ribbed, joined every metre, rusty at the foot and frosty up in the corners
  float rb=uv5.x*20.94, wv=clamp(1.7-fwidth(rb)*.6,0.,1.); vec3 al=normalize(cross(vec3(0.,1.,0.),wn+vec3(1e-4,0.,0.))); wn=normalize(wn+al*cos(rb)*.55*wv); alb*=1.-.28*(.5-.5*sin(rb))*wv;
  alb*=.86+.2*h21(floor(vec2(uv5.x/1.2,uv5.y/2.6)+.5))+.2*(n5.r-.5); alb*=1.-.5*max(seam(uv5.y,2.6,.02),seam(uv5.x,1.2,.014)); float rs=smoothstep(.42,.72,n6.r*.55+n5.r*.35+.25*(1.-smoothstep(0.,2.2,vW.y))); alb=mix(alb,vec3(.12,.066,.04)*(.6+n5.g),rs*.55);
  alb=mix(alb,vec3(.5,.55,.6),smoothstep(.62,.85,n5.b*.6+n5.g*.3+.2*smoothstep(6.,10.,vW.y))*.45); gloss=.05; }
 else if(kd<8.5&&kd>7.5){ alb*=.75+.4*n6.r+.15*(n5.g-.5); alb=mix(alb,alb*vec3(.5,.45,.4),smoothstep(.5,.8,n5.r)*.6); gloss=.42; sharp=30.; }
 diffuseColor.rgb=alb;`,
  // what the lamps do in it, and a lamp itself
  light: 'if(gloss>.02) totalEmissiveRadiance+=shine(vW,wn,V5,sharp)*gloss*(1.-white); if(kd>8.5) totalEmissiveRadiance+=vColor.rgb*3.;',
};
// Indoors there is no snow, no sky and no sun: a small shader of its own, with one turn through the lamps for both their light and their shine
// for walls, for aircraft and for all the rest: each kind is a program of its own, or every dot would pay for all of them
export const PARTS = [[sheet, plaster, plain], [skin], [paint, bare], [rubber, glass, wood, lamp]];
export const indoor = {
  vs: 'attribute vec3 s; varying vec3 vW,vWN,vS,vC;\n#include <fog_pars_vertex>\nvoid main(){ vS=s; vC=color; vec4 q=modelMatrix*vec4(position,1.); vW=q.xyz; vWN=mat3(modelMatrix)*normal; vec4 mvPosition=viewMatrix*q; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
  fs: (kinds) => {
    // only the branches for these kinds are kept
    const [top, ...L] = surface.main.replace('alb=vColor.rgb', 'alb=vC').replace(' diffuseColor.rgb=alb;', '').split(/\n (?:else )?if\(kd<(\d)\.5&&kd>\d\.5\)/),
      own = kinds.map((k) => [k, L[L.indexOf(String(k)) + 1]]).filter(([k]) => L.includes(String(k))),
      dull = kinds.includes(sheet),
      body = own.map(([k, t], i) => `${i ? 'else ' : ''}if(kd<${k}.5&&kd>${k - 1}.5)${t}`).join('\n');
    return `varying vec3 vW,vWN,vC; uniform sampler2D uN; uniform vec4 uLp[10]; uniform vec3 uLc[10]; uniform float uPw; ${surface.head.replace(/vec3 shine[^]*$/, '')}
#include <fog_pars_fragment>
void main(){ vec3 wn=normalize(vWN), way=cameraPosition-vW; float D=length(way); ${top}
${body}
 vec3 s=vec3(0.), e=vec3(0.)${dull ? '' : ', r=reflect(-V5,wn)'};
 for(int i=0;i<10;i++){ vec3 d=uLp[i].xyz-vW; float l=length(d), k=max(0.,1.-l/(uLp[i].w*1.2)); k*=k; d/=max(l,.01); s+=uLc[i]*(k*(.2+.8*max(0.,dot(wn,d)))/(1.+l*l*.01));${dull ? '' : ' float g=max(0.,dot(r,d)); g*=g; g*=g; g*=g; g*=g; e+=uLc[i]*(k*g*g);'} }
 vec3 o=alb*(mix(vec3(.05,.052,.06),vec3(.085,.1,.14),wn.y*.5+.5)+s)+e*gloss;${kinds.includes(lamp) ? ' if(kd>8.5) o+=vC*3.*max(uPw,.15);' : ''} gl_FragColor=vec4(o,1.);
#include <fog_fragment>
}`;
  },
};
// The floor: concrete in slabs, oil, marks from tyres, and wet where snow has melted off what came in. The lamps lie in it as long streaks.
// uFl is painted by shade() below: red is how much light gets down there, green is how wet, blue is paint
export const flooring = ([x, z, w, d]) => `varying vec3 vW; uniform sampler2D uN,uFl; uniform vec4 uLp[10]; uniform vec3 uLc[10]; uniform float uPw;
#include <fog_pars_fragment>
void main(){ vec3 V5=cameraPosition-vW; float D=length(V5); V5/=max(D,.01); vec2 P=vW.xz; vec4 f=texture2D(uFl,vec2((P.x-(${x.toFixed(1)}))/${w.toFixed(1)},(P.y-(${z.toFixed(1)}))/${d.toFixed(1)}));
 vec4 a=texture2D(uN,P*.083), b=texture2D(uN,P.yx*.61+a.rg*.1); vec2 j=abs(fract(P/5.)-.5)*5.; float fw=max(fwidth(P.x),fwidth(P.y)), jn=1.-smoothstep(0.,.02+fw,2.5-max(j.x,j.y));
 vec3 c=vec3(.165,.162,.155)*(.62+.5*a.r+.42*b.g); c=mix(c,vec3(.04,.037,.034),smoothstep(.6,.78,a.b*.6+b.r*.4)*.6); c*=1.-.45*jn*min(1.,.03/fw+.25);
 float pt=f.b*smoothstep(.36,.5,b.r*.5+a.g*.5+.12); c=mix(c,vec3(.36,.25,.06)*(.7+.5*b.g),pt*.8);
 // wet in patches with dry islands and slush between, and a film of dirt on the water: no large clean mirror
 float dry=a.g*.55+b.r*.45, wet=smoothstep(.45,.63,f.g*.5+(a.r-.5)*1.25+(b.b-.5)*.4-(dry-.5)*.9+.06), dirt=smoothstep(.4,.7,b.g*.6+a.b*.4); c*=1.-.45*wet; c=mix(c,vec3(.12,.112,.1)*(.6+.8*b.r),wet*dirt*.45);
 vec3 n=normalize(vec3((b.r-.5)*mix(.24,.1,wet),1.,(b.b-.5)*mix(.24,.1,wet))); wet*=1.-.62*dirt;
 vec3 s=vec3(0.), e=vec3(0.), r=reflect(-V5,n); float k1=1.-max(0.,dot(n,V5)), fr=.05+.95*k1*k1*k1*k1, g1=mix(30.,350.,wet), g2=mix(2.5,7.,wet); vec2 side=normalize(vec2(-V5.z,V5.x)+1e-4);
 // one turn through the lamps: the light on the floor, and the long streak it draws towards the eye
 for(int i=0;i<10;i++){ vec3 q=uLp[i].xyz-vW; float l=length(q), k=max(0.,1.-l/(uLp[i].w*2.2)), m=max(0.,1.-l/uLp[i].w); q/=max(l,.01); float si=dot(q.xz-r.xz,side), up=q.y-r.y, t=1./(1.+si*si*g1+up*up*g2); s+=uLc[i]*(m*m*(.35+.65*max(0.,q.y))/(1.+l*l*.012)); e+=uLc[i]*(k*t*t); }
 vec3 amb=mix(vec3(.115,.12,.14),vec3(.05,.07,.12),step(.5,1.-uPw)); vec3 o=c*(amb+s)*f.r+e*fr*mix(.3,1.7,wet)*(.35+.65*f.r)+wet*fr*vec3(.05,.052,.06)*f.r; gl_FragColor=vec4(o,1.);
#include <fog_fragment>
}`;
// Paints the shadows on a floor. O: what stands there, [x, z, half width, half depth, yaw, how dark, how soft in metres]. Y: strips of paint, W: wet places
export function shade([x, z, w, d], O, Y = [], W = []) {
  const k = 10,
    c = document.createElement('canvas'),
    g = ((c.width = Math.round(w * k)), (c.height = Math.round(d * k)), c.getContext('2d')),
    put = (L, col, f) => {
      g.globalCompositeOperation = f;
      for (const [X, Z, a, b, yaw, s, r] of L) {
        g.save();
        g.translate((X - x) * k, (Z - z) * k);
        g.rotate(-yaw);
        // soft edges without a filter, which not every browser has: many thin layers
        const n = r > 0.05 ? 9 : 1;
        for (let i = 0; i < n; i++) {
          const e = n > 1 ? r * (1 - (2 * i) / (n - 1)) : 0,
            A = Math.max(0.02, a + e) * k,
            B = Math.max(0.02, b + e) * k;
          g.fillStyle = col(1 - Math.pow(1 - Math.min(0.98, s), 1 / n));
          g.beginPath();
          g.roundRect(-A, -B, A * 2, B * 2, Math.min(A, B, r > 0.05 ? (r + e) * k : 0));
          g.fill();
        }
        g.restore();
      }
    };
  g.fillStyle = '#ff0000';
  g.fillRect(0, 0, c.width, c.height);
  put(W, (s) => `rgba(0,255,0,${s})`, 'lighter');
  put(Y, (s) => `rgba(0,0,255,${s})`, 'lighter');
  put(O, (s) => `rgb(${Math.round(255 * (1 - s))},255,255)`, 'multiply');
  const t = new T.CanvasTexture(c);
  t.flipY = false;
  t.anisotropy = 4;
  return t;
}

// ---- the things ----
const GREY = '#77807f',
  GREY2 = '#666f70',
  INK = '#22262a';
// A transport aircraft with its wing on top, its nose towards +z. y is the middle of the body, as in snowbase.js
export function aircraft(f, y, o = {}) {
  const B = [[-12.1, 0.02, 0.78], [-12.05, 0.2, 0.76], [-11, 0.55, 0.6], [-9.6, 0.88, 0.4], [-7.8, 1.2, 0.18], [-6, 1.4, 0.04], [-4, 1.45, 0], [0, 1.45, 0], [4, 1.45, 0], [6.6, 1.43, 0], [7.8, 1.32, -0.05], [8.8, 1.12, -0.14], [9.6, 0.86, -0.24], [10.2, 0.56, -0.33], [10.5, 0.26, -0.38], [10.56, 0.01, -0.39]];
  f.at(0, y, 0).lathe(B, GREY, skin, 28);
  // the glass of the cockpit in its frames, and the round windows
  for (let i = 0; i < 6; i++) {
    const a = -1.12 + i * 0.375;
    f.lathe([[7.72, 1.352, -0.045], [8.2, 1.29, -0.08], [8.84, 1.135, -0.14]], INK, glass, 4, a + 0.025, a + 0.35);
  }
  for (let i = 0; i < 7; i++) for (const e of [-1, 1]) f.lathe([[4.9 - i * 1.55, 1.456], [5.22 - i * 1.55, 1.456]], INK, glass, 2, e * 1.32 - 0.11, e * 1.32 + 0.11);
  // the door, and the ramp at the back, as edges
  for (const e of [-1, 1]) f.lathe([[5.9, 1.457], [5.94, 1.457]], INK, plain, 5, e * 1.6 - 0.55, e * 1.6 + 0.55).lathe([[6.72, 1.44], [6.76, 1.438]], INK, plain, 5, e * 1.6 - 0.55, e * 1.6 + 0.55);
  f.lathe([[-6.6, 1.345, 0.09], [-6.55, 1.35, 0.085]], INK, plain, 8, 2.3, 3.98);
  // wing, with a fairing where it meets the body
  f.at(0, y + 1.1, 1.5).wing([[-13, 0.12, -0.35, 1.7, 0.2], [-12.7, 0.12, -0.3, 2, 0.26], [-5, 0, 0, 3, 0.42], [5, 0, 0, 3, 0.42], [12.7, 0.12, -0.3, 2, 0.26], [13, 0.12, -0.35, 1.7, 0.2]], GREY2);
  f.at(0, y + 0.72, 0).lathe([[-1.6, 0.02, 0.4], [-1, 0.5, 0.25], [0, 0.85, 0.1], [2.6, 0.88, 0.08], [3.4, 0.6, 0.16], [4.1, 0.02, 0.32]], GREY2, skin, 14, 0, 6.2832, 0.55);
  // tail
  f.at(0, y + 1.25, -10.7).wing([[-4.5, 0.05, -0.15, 1.05, 0.12], [0, 0, 0, 1.75, 0.2], [4.5, 0.05, -0.15, 1.05, 0.12]], GREY2);
  f.at(0, y + 0.9, -10.6).wing([[0, 0, 0.35, 3, 0.24], [2.1, 0, -0.25, 2, 0.2], [4.05, 0, -0.75, 1.35, 0.14]], GREY, skin, true);
  f.at(0, y + 1.1, -8.3).wing([[0, 0, 0, 2.2, 0.12], [0.75, 0, -0.95, 0.5, 0.08]], GREY, skin, true);
  f.at();
  // the engines, sooty behind, and the stores under the wing
  for (const e of [-1, 1]) {
    f.at(e * 4.6, y + 0.52, 0).lathe([[-0.6, 0.02, 0.32], [0.1, 0.24, 0.26], [1, 0.42, 0.12], [2.2, 0.54], [3.6, 0.55], [4.02, 0.46], [4.06, 0.34], [3.9, 0.3]], GREY2, skin, 18);
    f.lathe([[3.9, 0.3], [4.08, 0.27], [4.3, 0.2], [4.52, 0.02]], '#2a2d2f', paint, 12).drum(0.3, -0.2, 1, 0.12, 0.7, '#2b2622', bare, 'z', 9);
    // the propellers turn, they are in snow.js
    for (let i = 0; i < 3; i++) {
      const x = e * (6.8 + i * 1.7);
      f.at(x, y + 0.5, 1.6).box(0, 0.32, -0.05, 0.1, 0.3, 0.8, GREY2).lathe([[-0.75, 0.03], [-0.5, 0.12], [-0.1, 0.19], [0.35, 0.19], [0.62, 0.11], [0.72, 0.01]], '#3b4240', paint, 12);
      for (let k = 0; k < 4; k++) f.at(x, y + 0.5, 1.6, 0, 0, k * 1.571 + 0.785).box(0, 0.2, -0.6, 0.015, 0.2, 0.24, '#30363a', paint, 0);
    }
    f.at(e * 13, y + 1.2, 1.5).box(0, 0, 0.3, 0.05, 0.05, 0.16, e > 0 ? '#1c5a34' : '#7a1d16', glass, 0.01);
  }
  // it stands on its wheels where there is room for them
  if (o.gear) {
    for (const e of [-1, 1]) leg(f, e * 1.25, y - 0.9, -0.4, y - 0.9, e);
    leg(f, 0, y - 1.3, 7.2, y - 1.3, 1, 0.38);
  }
  f.at();
}
// One leg of the undercarriage down to the floor, h high: a strut with a brace, two wheels and the door that hangs beside it
export function leg(f, x, y, z, h, e = 1, r = 0.5) {
  f.at(x, y - h, z);
  f.drum(0, h * 0.72, 0, 0.09, h * 0.6, '#5c6365', paint, 'y', 10).drum(0, r + 0.22, 0, 0.055, 0.62, '#a4a9a8', bare, 'y', 10).drum(0, r, 0, 0.06, 0.5, '#4b5153', paint, 'x', 8);
  f.pipe([[0, h * 0.62, 0], [0, h * 0.98, 0.7]], 0.035, '#5c6365').pipe([[0.06, h * 0.8, 0], [0.08, r + 0.15, 0.09], [0.1, r, 0]], 0.012, '#15171a', rubber, 5);
  for (const s of [-1, 1]) f.wheel(s * r * 0.36, r, 0, r, r * 0.46, s);
}
// The fuel truck, its cab towards +z, on the same 8 metres as the shape it is hit by
export function tanker(f) {
  const OCH = '#8b8160',
    CAB = '#6a3a30',
    FR = '#24282b';
  f.at();
  for (const e of [-1, 1]) f.box(e * 0.42, 0.86, 0, 0.12, 0.24, 7.7, FR).box(e * 0.95, 0.62, 0.5, 0.36, 0.5, 1.3, '#3a3f41').drum(e * 0.95, 0.72, -0.72 + 2.6, 0.24, 0.62, '#8e9393', bare, 'z', 12);
  for (const z of [-3.4, -2.3, -0.9, 0.6, 2]) f.box(0, 0.86, z, 0.8, 0.14, 0.12, FR);
  // the tank: a flattened barrel with bands round it, a walk on top with three lids, and a rail
  f.at(0, 2.02, -1).lathe([[-2.86, 0.01], [-2.82, 0.6], [-2.68, 0.98], [-2.5, 1.12], [2.5, 1.12], [2.68, 0.98], [2.82, 0.6], [2.86, 0.01]], OCH, paint, 30, 0, 6.2832, 0.94);
  for (const z of [-2.1, -0.7, 0.7, 2.1]) f.lathe([[z - 0.05, 1.12], [z - 0.045, 1.142], [z + 0.045, 1.142], [z + 0.05, 1.12]], '#7c7250', paint, 30, 0, 6.2832, 0.94);
  for (const e of [-1, 1]) f.lathe([[-2.3, 1.128], [2.3, 1.128]], '#74382d', paint, 2, e * 1.5 - 0.09, e * 1.5 + 0.09, 0.94);
  f.at().box(0, 3.13, -1, 0.62, 0.05, 4.7, '#4a5051');
  for (const z of [-2.4, -1, 0.4]) f.drum(0, 3.2, z, 0.25, 0.12, '#7c7250', paint, 'y', 14).box(0.2, 3.27, z, 0.2, 0.03, 0.05, '#a4a9a8', bare).drum(0, 3.28, z, 0.05, 0.05, '#8b2c20', paint, 'y', 8);
  for (const e of [-1, 1]) f.pipe([[e * 0.42, 3.12, -3.3], [e * 0.42, 3.34, -3.2], [e * 0.42, 3.34, 1.2], [e * 0.42, 3.12, 1.3]], 0.018, '#8e9393', bare, 5);
  for (const e of [-1, 1]) for (const z of [-2.9, 0.9]) f.box(e * 0.6, 1.08, z, 0.5, 0.3, 0.16, FR);
  // a ladder, the pumps in their cupboard with a hose on a reel, and the back
  for (const e of [-0.2, 0.2]) f.pipe([[0.55 + e, 0.75, -3.98], [0.55 + e, 3.0, -3.94], [0.45 + e, 3.2, -3.5]], 0.02, '#8e9393', bare, 5);
  for (let i = 0; i < 7; i++) f.pipe([[0.35, 0.95 + i * 0.3, -3.97], [0.75, 0.95 + i * 0.3, -3.97]], 0.014, '#8e9393', bare, 4);
  for (const e of [-1, 1]) {
    f.box(e * 0.93, 0.98, -0.6, 0.42, 0.62, 0.9, CAB).box(e * 1.145, 1.0, -0.6, 0.02, 0.5, 0.36, '#303638', paint, 0.005).box(e * 1.15, 1, -0.38, 0.03, 0.1, 0.03, '#a4a9a8', bare, 0.005);
    f.drum(e * 1.04, 0.95, -1.35, 0.27, 0.18, '#23272a', rubber, 'x', 16).drum(e * 1.12, 0.95, -1.35, 0.1, 0.12, '#8b2c20', paint, 'x', 10);
    f.at().box(e * 0.94, 1.12, -2.36, 0.42, 0.04, 2.5, FR).box(e * 0.94, 0.84, -3.72, 0.42, 0.46, 0.03, '#17191b', rubber, 0);
    f.box(e * 0.85, 0.82, -3.93, 0.34, 0.14, 0.05, '#5e1610', glass, 0.01).box(e * 0.55, 0.82, -3.93, 0.16, 0.1, 0.05, '#7a5414', glass, 0.01);
  }
  f.box(0, 0.6, -3.9, 2.2, 0.12, 0.1, '#4a5051').box(-0.35, 0.98, -3.93, 0.52, 0.12, 0.02, '#b7b6ab', paint, 0.003);
  // the cab: windows set in, doors, steps, lamps, mirrors, air horns and a strip against the sun
  f.at();
  const H = [[2.02, 0.95], [2.02, 2.62], [2.2, 2.78], [3.2, 2.78], [3.42, 2.7], [3.7, 1.78], [3.78, 1.62], [3.78, 0.95]];
  for (let i = 0; i < H.length; i++) {
    const [a, b] = [H[i], H[(i + 1) % H.length]],
      dz = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dz, dy),
      n = [0, dz / l, -dy / l],
      q = (x, p, v) => [[x, p[1], p[0]], n, x, v];
    f.face(q(-1.12, a, 0), q(-1.12, b, l), q(1.12, b, l), q(1.12, a, 0), i === 7 ? plain : paint, i === 7 ? FR : CAB);
  }
  for (const e of [-1, 1]) for (let i = 1; i < H.length - 1; i++) {
    const t = [H[0], H[i], H[i + 1]].map(([z, y]) => [[e * 1.12, y, z], [e, 0, 0], z, y]);
    f.face(...(e > 0 ? t : t.reverse()), null, paint, CAB);
  }
  f.at(0, 2.24, 3.575, 0, -0.295).box(0, 0, 0, 2.02, 0.74, 0.03, INK, glass, 0.012).box(0, 0, 0.012, 0.05, 0.76, 0.03, CAB, paint, 0.005);
  for (const e of [-0.5, 0.45]) f.pipe([[e, -0.38, 0.03], [e + 0.42, 0.1, 0.035]], 0.012, '#101214', rubber, 4);
  f.at().box(0, 2.72, 3.48, 2.14, 0.05, 0.3, CAB).box(0, 1.25, 3.795, 1.5, 0.52, 0.05, '#2a2e30');
  for (let i = 0; i < 6; i++) f.box(0, 1.05 + i * 0.08, 3.83, 1.4, 0.03, 0.03, '#565c5e', paint, 0.006);
  f.box(0, 0.72, 3.86, 2.28, 0.34, 0.22, '#54595a').box(0, 0.74, 3.98, 0.5, 0.12, 0.015, '#b7b6ab', paint, 0.003);
  for (const e of [-1, 1]) {
    f.box(e * 1.125, 2.2, 2.92, 0.02, 0.62, 0.82, INK, glass, 0.008).box(e * 1.128, 1.6, 2.92, 0.012, 1.24, 0.012, FR, plain, 0).box(e * 1.128, 1.6, 2.34, 0.012, 1.24, 0.012, FR, plain, 0).box(e * 1.135, 1.75, 2.5, 0.03, 0.04, 0.16, '#a4a9a8', bare, 0.006);
    f.box(e * 1.0, 0.62, 2.9 - 0.75, 0.3, 0.05, 0.3, '#54595a').box(e * 0.98, 1.16, 2.8, 0.34, 0.05, 1.2, FR);
    f.drum(e * 0.8, 1.12, 3.84, 0.15, 0.1, '#8e9393', bare, 'z', 16).drum(e * 0.8, 1.12, 3.87, 0.12, 0.07, '#fff3d8', lamp, 'z', 14);
    f.pipe([[e * 1.12, 2.55, 3.4], [e * 1.36, 2.5, 3.52], [e * 1.36, 1.95, 3.52]], 0.014, FR, paint, 5).box(e * 1.36, 2.2, 3.53, 0.05, 0.42, 0.2, FR);
    f.box(e * 0.7, 2.83, 3.1, 0.12, 0.07, 0.07, '#a06a16', lamp, 0.01);
  }
  f.drum(0, 2.9, 2.75, 0.09, 0.16, '#8a4d10', glass, 'y', 12).drum(0.72, 2.6, 1.93, 0.06, 1.9, '#6d6a64', bare, 'y', 10);
  for (const e of [-1, 1]) {
    f.wheel(e * 1.0, 0.5, 2.8, 0.5, 0.3, e, '#7a7365');
    for (const z of [-3, -1.72]) f.wheel(e * 0.98, 0.5, z, 0.5, 0.34, e, '#7a7365').wheel(e * 0.62, 0.5, z, 0.5, 0.28, e, '#7a7365');
  }
  f.drum(0, 0.5, 2.8, 0.07, 1.8, FR, paint, 'x', 8).drum(0, 0.5, -3, 0.09, 1.8, FR, paint, 'x', 8).drum(0, 0.5, -1.72, 0.09, 1.8, FR, paint, 'x', 8).drum(0, 0.5, -1.72, 0.2, 0.36, FR, paint, 'x', 10);
}
const CASES = ['#454d42', '#4d5048', '#3d4544', '#565143'];
// Things that fill a place w wide, h high and d deep, its foot at y: crates, a cupboard of tools on wheels, barrels, a cart with a generator
export function fill(f, what, x, y, z, w, h, d, R) {
  if (what === 'crates') {
    const nx = Math.max(1, Math.round(w / 1.05)),
      ny = Math.max(1, Math.round(h / 0.62)),
      a = w / nx,
      b = h / ny;
    for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) {
      const col = CASES[(R() * 4) | 0],
        X = x - w / 2 + a * (i + 0.5),
        Y = y + b * (k + 0.5),
        W = a - 0.03,
        t = R();
      if (t < 0.35) {
        // boards, with battens round them
        f.box(X, Y, z, W - 0.06, b - 0.05, d - 0.08, '#6b5a43', wood, 0.008, 1.1);
        for (const e of [-1, 1]) for (const s of [-1, 1]) f.box(X + e * (W / 2 - 0.09), Y, z + (s * (d - 0.05)) / 2, 0.1, b - 0.02, 0.03, '#5d4d39', wood, 0.005, 1.1).box(X, Y + e * (b / 2 - 0.06), z + (s * (d - 0.05)) / 2, W - 0.24, 0.09, 0.028, '#5d4d39', wood, 0.005, 1.1);
      } else {
        // a case with a lid, ribs, catches, a handle and a label
        f.box(X, Y - 0.06, z, W, b - 0.15, d - 0.05, col, paint, 0.035).box(X, Y + b / 2 - 0.075, z, W, 0.12, d - 0.05, col, paint, 0.035);
        for (const s of [-1, 1]) {
          const q = z + s * (d / 2 - 0.02);
          for (const e of [-0.3, 0.3]) f.box(X + e * W, Y - 0.08, q, 0.05, b - 0.22, 0.03, col, paint, 0.01).box(X + e * W * 0.55, Y + b / 2 - 0.15, q + s * 0.01, 0.07, 0.11, 0.03, '#8e9393', bare, 0.008);
          f.pipe([[X - 0.12, Y - 0.02, q], [X - 0.1, Y - 0.05, q + s * 0.04], [X + 0.1, Y - 0.05, q + s * 0.04], [X + 0.12, Y - 0.02, q]], 0.012, '#1b1e20', rubber, 5);
          if (t > 0.6) f.box(X + W * 0.02, Y - b * 0.24, q - s * 0.005, W * 0.32, b * 0.16, 0.012, '#a9a797', paint, 0.002);
        }
      }
    }
  } else if (what === 'tools') {
    const n = Math.max(3, Math.round((h - 0.3) / 0.2)),
      m = Math.max(1, Math.round(w / 1.3)),
      a = w / m;
    for (let i = 0; i < m; i++) {
      const X = x - w / 2 + a * (i + 0.5),
        col = i % 2 ? '#5b4a45' : '#4a555b';
      f.box(X, y + h / 2 + 0.05, z, a - 0.05, h - 0.12, d - 0.06, col).box(X, y + h - 0.02, z, a - 0.01, 0.04, d, '#33383a', rubber, 0.01);
      for (const e of [-1, 1]) for (const s of [-1, 1]) f.wheel(X + e * (a / 2 - 0.14), y + 0.07, z + s * (d / 2 - 0.16), 0.07, 0.05, e);
      for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
        const Y = y + 0.24 + ((h - 0.36) * (k + 0.5)) / n;
        f.box(X, Y, z + s * (d / 2 - 0.025), a - 0.14, (h - 0.36) / n - 0.025, 0.03, col, paint, 0).box(X, Y + 0.03, z + s * (d / 2 - 0.002), a - 0.3, 0.018, 0.022, '#9ba0a0', bare, 0);
      }
    }
  } else if (what === 'barrels') {
    const r = 0.29,
      nx = Math.max(1, Math.floor(w / 0.62)),
      nz = Math.max(1, Math.floor(d / 0.62));
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const X = x - w / 2 + (w / nx) * (i + 0.5),
        Z = z - d / 2 + (d / nz) * (k + 0.5),
        col = ['#46525a', '#5d4038', '#4b5346', '#6a6348'][(R() * 4) | 0];
      for (let q = 0; q < Math.max(1, Math.floor(h / 0.9)); q++) {
        const Y = y + 0.45 + q * 0.92;
        f.drum(X, Y, Z, r, 0.88, col, paint, 'y', 14);
        for (const e of [-0.15, 0.15]) f.drum(X, Y + e, Z, r + 0.012, 0.035, col, paint, 'y', 14, r + 0.012, 0);
        f.drum(X + 0.12, Y + 0.445, Z, 0.035, 0.03, '#9ba0a0', bare, 'y', 8);
      }
    }
  } else if (what === 'cart') {
    f.box(x, y + h * 0.55, z, w - 0.1, h * 0.72, d - 0.16, '#7f7447').box(x, y + h * 0.17, z, w, 0.12, d - 0.3, '#2b3033').box(x, y + h * 0.94, z, w - 0.02, 0.06, d - 0.06, '#5f583a');
    for (const s of [-1, 1]) {
      const q = z + s * (d / 2 - 0.07);
      for (let i = 0; i < 9; i++) f.box(x - w * 0.2, y + h * (0.36 + i * 0.045), q, w * 0.42, 0.035, 0.03, '#23282a', paint, 0);
      f.box(x + w * 0.24, y + h * 0.58, q, w * 0.34, h * 0.42, 0.025, '#6d6440', paint, 0.008).box(x + w * 0.24, y + h * 0.68, q + s * 0.012, w * 0.2, h * 0.14, 0.02, INK, glass, 0.005).box(x + w * 0.37, y + h * 0.52, q + s * 0.02, 0.03, 0.14, 0.03, '#9ba0a0', bare, 0.006);
      for (const e of [-1, 1]) f.wheel(x + e * (w / 2 - 0.35), y + 0.2, z + s * (d / 2 - 0.14), 0.2, 0.12, s > 0 ? 1 : -1);
      f.drum(x - w * 0.42, y + h * 0.45, q, 0.03, 0.1, '#8b2c20', paint, 'z', 8);
    }
    f.drum(x - w * 0.3, y + h * 0.99, z, 0.06, h * 0.16, '#5a4a40', bare, 'y', 9);
  } else {
    // shelves along a wall, with what ends up on such shelves
    const n = Math.max(2, Math.round(h / 0.62));
    for (const e of [-1, 1]) for (const s of [-1, 1]) f.box(x + e * (w / 2 - 0.04), y + h / 2, z + s * (d / 2 - 0.04), 0.06, h, 0.06, '#4d565c');
    for (let k = 0; k < n; k++) {
      const Y = y + 0.12 + (k * (h - 0.1)) / n;
      f.box(x, Y, z, w - 0.04, 0.04, d - 0.04, '#5c656a');
      for (let Z = z - d / 2 + 0.3; Z < z + d / 2 - 0.2; Z += 0.3 + 0.4 * R()) {
        const t = R(),
          H = 0.16 + 0.26 * R();
        if (t < 0.45) f.box(x, Y + 0.02 + H / 2, Z, w * (0.45 + 0.35 * R()), H, 0.28, CASES[(R() * 4) | 0], paint, 0.02);
        else if (t < 0.7) f.box(x, Y + 0.02 + H / 2, Z, w * 0.6, H, 0.3, '#75644a', wood, 0.005, 1.1);
        else if (t < 0.88) f.drum(x, Y + 0.16, Z, 0.13, w * 0.5, ['#46525a', '#5d4038', '#8e9393'][(R() * 3) | 0], paint, 'x', 12);
      }
    }
  }
}
// a lamp in a steel shade, on a rod from the roof
export function shadeLamp(f, x, y, z, up, r = 0.34) {
  f.at(x, y, z).drum(0, up / 2 + 0.3, 0, 0.018, up, '#23282b', paint, 'y', 5);
  const m = f.m.clone();
  f.m.multiply(new T.Matrix4().makeRotationX(-Math.PI / 2));
  f.lathe([[-0.02, r], [0.02, r * 1.02], [0.12, r * 0.86], [0.24, r * 0.42], [0.34, r * 0.3], [0.44, r * 0.26], [0.46, 0.01]], '#3e4a48', paint, 18).lathe([[0.13, 0.01], [0.13, r * 0.8], [-0.02, r * 0.99]], '#b9b7ab', plain, 18).lathe([[-0.06, 0.01], [-0.03, r * 0.2], [0.05, r * 0.27], [0.12, r * 0.2]], '#ffd9a0', lamp, 10);
  f.m.copy(m);
  f.at();
}
// a girder of thin steel between two points at the same height, h deep
export function truss(f, x0, x1, y, z, h, col, step = 1.6) {
  f.at().box((x0 + x1) / 2, y, z, x1 - x0, 0.13, 0.16, col, paint, 0.02).box((x0 + x1) / 2, y - h, z, x1 - x0, 0.12, 0.14, col, paint, 0.02);
  for (let x = x0, i = 0; x < x1 - 0.1; x += step, i++) {
    const a = i % 2 ? y : y - h;
    f.pipe([[x, a, z], [Math.min(x1, x + step), 2 * y - h - a, z]], 0.045, col, paint, 4);
  }
}

const PACK = ['#22262a', '#1f2a33', '#2c3033', '#47301f'];
// A pack of cells in its sleeve of plastic: a label, a warning, two leads and a plug. front: which way its face looks, 1 is +z, 0 is to the side e
export function pack(f, x, y, z, w, h, d, i, e = 0) {
  const c = PACK[i];
  f.box(x, y + h / 2, z, w, h, d, c, KIND.paint, 0.018, 1.15);
  if (e) f.box(x + e * (w / 2), y + h * 0.42, z, 0.006, h * 0.4, d * 0.78, '#a9a797', KIND.plain, 0).box(x + e * (w / 2 + 0.002), y + h * 0.5, z, 0.006, h * 0.1, d * 0.6, '#30363a', KIND.plain, 0).box(x + e * (w / 2), y + h * 0.76, z, 0.006, h * 0.07, d * 0.8, '#8f7430', KIND.plain, 0);
  else f.box(x, y + h * 0.42, z + d / 2, w * 0.78, h * 0.4, 0.006, '#a9a797', KIND.plain, 0).box(x, y + h * 0.5, z + d / 2 + 0.002, w * 0.6, h * 0.1, 0.006, '#30363a', KIND.plain, 0).box(x, y + h * 0.76, z + d / 2, w * 0.8, h * 0.07, 0.006, '#8f7430', KIND.plain, 0);
  f.box(x, y + h + 0.012, z, w * 0.5, 0.025, d * 0.35, '#16191b', KIND.rubber, 0.006);
  for (const [o, col] of [[-0.18, '#6d1a14'], [0.18, '#101315']]) f.pipe([[x + o * w, y + h, z], [x + o * w, y + h + 0.05, z + 0.03], [x + o * w * 0.4, y + h + 0.06, z + d * 0.3]], 0.009, col, KIND.rubber, 4);
  f.box(x, y + h + 0.06, z + d * 0.36, 0.05, 0.025, 0.05, '#8f7430', KIND.plain, 0);
}
// a bench to work at: a worn top, legs, drawers and a board with tools behind
export function bench(f, w, d, R) {
  f.at().box(0, 0.89, 0, w, 0.07, d, '#6b563c', KIND.wood, 0.012, 1.2);
  for (const e of [-1, 1]) for (const s of [-1, 1]) f.box(e * (w / 2 - 0.25), 0.43, s * (d / 2 - 0.2), 0.07, 0.86, 0.07, '#454e53', KIND.paint, 0.01);
  f.box(0, 0.2, 0, w - 0.5, 0.04, d - 0.4, '#4c555a', KIND.paint, 0.01);
  for (const x of [-1.55, 1.55]) {
    f.box(x, 0.5, 0.02, 0.62, 0.68, 0.82, '#4d575b', KIND.paint, 0.015);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) f.box(x, 0.24 + i * 0.165, 0.02 + s * 0.415, 0.55, 0.145, 0.02, '#4d575b', KIND.paint, 0).box(x, 0.27 + i * 0.165, 0.02 + s * 0.43, 0.2, 0.014, 0.02, '#8e9393', KIND.bare, 0);
  }
  for (let i = 0; i < 5; i++) if (Math.abs(-0.95 + i * 0.46) < 1.1) f.box(-0.95 + i * 0.46, 0.22 + 0.13, -0.05 + 0.3 * (R() - 0.5), 0.34, 0.26, 0.5, CASES[(R() * 4) | 0], KIND.paint, 0.02);
}

// The light of headlamps in the dust: two cones towards +z, from the places given. rayMat: strongest at the lamp and in the middle of the cone
export function rays(L, long = 11, wide = 1.5) {
  const p = [],
    n = [];
  for (const [x, y, z] of L)
    for (let i = 0; i < 16; i++) {
      const v = (j, e) => {
        const t = (j / 16) * 6.2832,
          r = e ? wide : 0.11;
        p.push(x + Math.cos(t) * r, y - e * 0.45 + Math.sin(t) * r * 0.7, z + e * long);
        n.push(Math.cos(t), Math.sin(t), e);
      };
      v(i, 0), v(i, 1), v(i + 1, 1), v(i, 0), v(i + 1, 1), v(i + 1, 0);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('d', new T.Float32BufferAttribute(n, 3));
  g.keep = true;
  return g;
}
export const rayMat = (noise) =>
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { uN: { value: noise } },
    vertexShader: 'attribute vec3 d; varying vec3 vW,vN; varying float e; void main(){ vec4 q=modelMatrix*vec4(position,1.); vW=q.xyz; vN=mat3(modelMatrix)*vec3(d.xy,0.); e=d.z; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: 'varying vec3 vW,vN; varying float e; uniform sampler2D uN; void main(){ vec3 v=normalize(cameraPosition-vW); float f=abs(dot(normalize(vN),v)), a=1.-e; gl_FragColor=vec4(vec3(1.,.94,.8)*(.16*f*f*a*a*(.5+texture2D(uN,vW.xz*.12+vW.y*.2).r)*smoothstep(.3,2.5,distance(cameraPosition,vW))),1.); }',
  });
