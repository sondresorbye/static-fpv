// The optical fiber a drone reels out behind itself. A jammer cannot touch it, but it can break. Everything about it is here, and
// every number is in FIBRE below. Player text says "fiber", as the rest of the game is in American spelling.
//
// THE RULE, as a pilot would say it: "The fiber lies the shortest way round everything you have flown around. Add up its corners:
// one full turn is all it can take. Fly back round a corner and you get that corner back."
//
// So: speed, height and straight distance cost nothing. It never pulls at the drone and quad.js knows nothing about it.
// How it is worked out: a tight string from the place it was let out from to the drone. When a wall, an edge or a trunk comes between, the
// string gets a corner there. The corner slides along that edge to where the string is shortest, and is gone when the string would lie free.
// The strain is the sum of the angles of all corners. A loop round a post is a full turn by itself.
//
//   G.fibre.lay([x, y, z])     a new one, from this place. With more places: it lies through them already
//   G.fibre.off()              no fiber
//   G.fibre.strain             0 none, 1 all it can take. G.fibre.bends: the corners, [{ p, a }] with a in degrees
//   G.fibre.cut()              somebody else cuts it
//   G.bus 'fibre' { what: 'corner' | 'free' | 'tight' | 'broke' | 'cut', strain }
import * as T from 'three';
import { clamp, lerp, smooth } from './util.js';
export const FIBRE = {
  limit: 360, // degrees of corners it can take, all together: one full turn
  least: 4, // degrees: a corner smaller than this does not count, it only touches
  creak: 0.5, // share of the limit from where every new bend is heard
  tight: 0.78, // from here the picture suffers and it creaks by itself
  grace: 1.8, // seconds over the limit before it breaks. Back under it and nothing has happened
  heal: 1.5, // how much faster that is forgotten than it is built up
  gone: 0.75, // seconds from the break until the drone counts as lost
};
const EPS = 0.02, // metres the string keeps off the edges it lies on
  NEAR = 0.08, // two corners closer than this are one
  MAXN = 48, // corners at most
  SEG = 14, // pieces drawn between two corners
  CELL = 16,
  CALM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]),
  mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k],
  unit = (a) => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };

// ---- the string: no pictures and no game in here, so that it can be tested alone (test/fibre.mjs) ----
// The twelve edges of a box, each with the way out from it. Made once for each box.
const EDGES = new WeakMap();
export function edges(c) {
  let e = EDGES.get(c);
  if (e && e.y0 === c.y0 && e.x === c.x && e.z === c.z) return e;
  const w = (x, z) => [c.x + x * c.c + z * c.s, c.z - x * c.s + z * c.c],
    n = (x, z) => [x * c.c + z * c.s, 0, -x * c.s + z * c.c],
    k = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => ({ p: w(a * c.hx, b * c.hz), a, b })),
    l = [];
  for (let i = 0; i < 4; i++) {
    const q = k[i],
      r = k[(i + 1) % 4],
      na = n(q.a, 0),
      nb = n(0, q.b),
      side = q.a === r.a ? n(q.a, 0) : n(0, q.b);
    l.push({ a: [q.p[0], c.y0, q.p[1]], b: [q.p[0], c.y1, q.p[1]], out: unit([na[0] + nb[0], 0, na[2] + nb[2]]) });
    for (const [y, s] of [[c.y1, 1], [c.y0, -1]]) l.push({ a: [q.p[0], y, q.p[1]], b: [r.p[0], y, r.p[1]], out: unit([side[0], s, side[2]]) });
  }
  for (const q of l) q.d = sub(q.b, q.a);
  l.y0 = c.y0;
  l.x = c.x;
  l.z = c.z;
  l.r = Math.hypot(c.hx, c.hz);
  EDGES.set(c, l);
  return l;
}
// a trunk is a post with four edges, turned so that the drone's own side is no matter: the sum of the angles is the same for any shape
const POSTS = new WeakMap();
const post = (t) => {
  let c = POSTS.get(t);
  if (!c) POSTS.set(t, (c = { x: t.x + t.lx * 2, z: t.z + t.lz * 2, y0: t.y - 1, y1: t.y + t.h, hx: t.r * 0.8, hz: t.r * 0.8, c: Math.SQRT1_2, s: Math.SQRT1_2 }));
  return c;
};
export class Line {
  // near(x0, x1, z0, z1): every box that may stand in there
  constructor(near) {
    this.near = near;
    this.n = [];
  }
  start(p, ...on) {
    this.n = [{ p: p.slice() }, { p: p.slice() }];
    for (const q of on) this.to(q);
    return this;
  }
  get end() {
    return this.n[this.n.length - 1].p;
  }
  // the drone is here now
  to(p) {
    const e = this.end,
      l = len(sub(p, e)),
      k = Math.max(1, Math.ceil(l / 0.4)),
      a = e.slice();
    for (let i = 1; i <= k; i++) {
      this.move(this.n.length - 1, mix(a, p, i / k), 0);
      this.tight();
    }
    return this;
  }
  // The first edge that the string from A meets while its other end goes from P to Q: how far along it is then, 0 to 1, and where.
  sweep(A, P, Q, skip, own, far) {
    const u = sub(P, A),
      v = sub(Q, A),
      N = cross(u, v),
      nn = dot(N, N);
    if (nn < 1e-12) return null;
    let b = null;
    const y0 = Math.min(A[1], P[1], Q[1]),
      y1 = Math.max(A[1], P[1], Q[1]),
      x0 = Math.min(A[0], P[0], Q[0]),
      x1 = Math.max(A[0], P[0], Q[0]),
      z0 = Math.min(A[2], P[2], Q[2]),
      z1 = Math.max(A[2], P[2], Q[2]);
    for (const c of this.near(x0, x1, z0, z1)) {
      if (c.y1 < y0 || c.y0 > y1) continue;
      const E = edges(c);
      if (c.x + E.r < x0 || c.x - E.r > x1 || c.z + E.r < z0 || c.z - E.r > z1) continue;
      for (const e of E) {
        if (e === skip || e === own || e === far) continue;
        const f = dot(N, sub(e.a, A)),
          g = dot(N, e.d);
        if (Math.abs(g) < 1e-9) continue;
        const s = -f / g;
        if (s < 0 || s > 1) continue;
        const X = [e.a[0] + e.d[0] * s - A[0], e.a[1] + e.d[1] * s - A[1], e.a[2] + e.d[2] * s - A[2]],
          // X = m u + k v
          m = dot(cross(X, v), N) / nn,
          k = dot(cross(u, X), N) / nn;
        if (m < -1e-9 || k < 1e-9 || m + k > 1 || m + k < 1e-4) continue;
        const t = k / (m + k);
        if (b && t >= b.t) continue;
        // Only when the string is pressed against it: across itself it must move inwards there. How it runs along itself is no matter.
        const go = sub(v, u);
        if (dot(go, e.out) - (dot(go, X) * dot(X, e.out)) / dot(X, X) >= 0) continue;
        b = { t, e, c, p: [A[0] + X[0] + e.out[0] * EPS, A[1] + X[1] + e.out[1] * EPS, A[2] + X[2] + e.out[2] * EPS] };
      }
    }
    return b;
  }
  // Node i goes to Q, and both strings that hang in it go with it.
  move(i, Q, deep, own) {
    const n = this.n,
      P = n[i].p;
    if (deep > 6 || n.length > MAXN) return void (n[i].p = Q.slice());
    const L = i > 0 ? this.sweep(n[i - 1].p, P, Q, n[i - 1].e, n[i].e, own) : null,
      R = i < n.length - 1 ? this.sweep(n[i + 1].p, P, Q, n[i + 1].e, n[i].e, own) : null,
      h = L && (!R || L.t <= R.t) ? L : R;
    if (!h) return void (n[i].p = Q.slice());
    n[i].p = mix(P, Q, h.t);
    const at = h === L ? i : i + 1;
    n.splice(at, 0, { p: h.p, e: h.e, c: h.c });
    this.move(h === L ? i + 1 : i, Q, deep + 1, own);
  }
  // Every corner slides to where the string is shortest, and those it does not need any more are let go.
  tight() {
    const n = this.n;
    for (let round = 0; round < 8; round++) {
      let calm = true;
      for (let i = n.length - 2; i > 0; i--) {
        const q = n[i],
          a = n[i - 1].p,
          b = n[i + 1].p,
          e = q.e,
          L = len(e.d),
          d = [e.d[0] / L, e.d[1] / L, e.d[2] / L],
          o = [e.a[0] + e.out[0] * EPS, e.a[1] + e.out[1] * EPS, e.a[2] + e.out[2] * EPS],
          ra = sub(a, o),
          rb = sub(b, o),
          sa = dot(ra, d),
          sb = dot(rb, d),
          ha = Math.sqrt(Math.max(0, dot(ra, ra) - sa * sa)),
          hb = Math.sqrt(Math.max(0, dot(rb, rb) - sb * sb)),
          want = ha + hb < 1e-6 ? (sa + sb) / 2 : (sa * hb + sb * ha) / (ha + hb),
          s = clamp(want, -EPS, L + EPS),
          to = [o[0] + d[0] * s, o[1] + d[1] * s, o[2] + d[2] * s];
        if (len(sub(to, q.p)) > 0.004) {
          const had = n.length;
          this.move(i, to, 0);
          if (n.length !== had) {
            calm = false;
            break;
          }
        }
        const pull = unit(sub(a, q.p)).map((v, k) => v + unit(sub(b, q.p))[k]),
          past = want < -EPS || want > L + EPS;
        if (dot(pull, e.out) > -1e-5 || (past && dot(pull, d) * (want > 0 ? 1 : -1) > 1e-4) || len(sub(a, q.p)) < 1e-3) {
          this.free(i);
          calm = false;
          break;
        }
      }
      if (calm) break;
    }
  }
  // lets go of corner i: it is drawn along the string to the next corner, and catches on whatever is in between on the way
  free(i) {
    const n = this.n,
      left = n.length - i, // counted from the end, for new corners may come before it
      e = n[i].e;
    n[i].e = null;
    this.move(i, n[i + 1].p, 0, e);
    n.splice(n.length - left, 1);
  }
  // The corners, and how sharp each is in degrees. Where two edges meet, as at the top of a door, the string lies on both within a
  // finger's width of each other and zigzags there: that is one corner, from the way it comes in to the way it goes out.
  bends() {
    const o = [],
      n = this.n;
    for (let i = 1; i < n.length - 1; i++) {
      let j = i;
      while (j < n.length - 2 && len(sub(n[j + 1].p, n[i].p)) < NEAR) j++;
      const u = unit(sub(n[i].p, n[i - 1].p)),
        v = unit(sub(n[j + 1].p, n[j].p));
      o.push({ p: n[i].p, a: Math.acos(clamp(dot(u, v), -1, 1)) * 57.2958 });
      i = j;
    }
    return o;
  }
}
// the boxes and trunks of the world in a rectangle
export function around(W) {
  let k = '',
    l = [];
  const seen = new Set(),
    near = (x0, x1, z0, z1) => {
    const a = Math.floor(x0 / CELL),
      b = Math.floor(x1 / CELL),
      c = Math.floor(z0 / CELL),
      d = Math.floor(z1 / CELL),
      key = a + ',' + b + ',' + c + ',' + d ;
    if (key === k) return l;
    k = key;
    l = [];
    seen.clear();
    for (let i = a; i <= b; i++)
      for (let j = c; j <= d; j++) {
        const x = (i + 0.5) * CELL,
          z = (j + 0.5) * CELL;
        for (const s of W.solids.get(x, z) || []) if (!seen.has(s)) seen.add(s), l.push(s);
        for (const t of W.trunks.get(x, z) || []) if (t.h > 1 && !seen.has(t)) seen.add(t), l.push(post(t));
      }
    return l;
  };
  near.fresh = () => (k = '');
  return near;
}

// ---- in the game ----
const VERT = `attribute vec3 dir; attribute vec3 at; varying float vS,vH,vD,vG,vX; uniform vec2 px; uniform vec3 sun; uniform vec4 k;
// a ribbon that always turns its broad side to the camera, never thinner than a pixel and a half and never thick, also where it runs past the camera
void main(){ vec4 c=viewMatrix*vec4(position,1.); vec3 d=mat3(viewMatrix)*dir, e=cross(d,c.xyz); float l=length(e); e=l>1e-5?e/l:vec3(1.,0.,0.);
 vec3 v=normalize(position-cameraPosition), h=normalize(sun-v); float th=dot(dir,h); vG=pow(max(0.,1.-th*th),60.);
 vS=at.y; vH=at.z; vD=length(c.xyz); float one=2.*vD/(projectionMatrix[1][1]*px.y);
 vX=at.x; c.xyz+=e*at.x*clamp(.002,.8*one,1.5*one)*(1.+1.1*at.z*k.y); gl_Position=projectionMatrix*c; }`,
  FRAG = `varying float vS,vH,vD,vG,vX; uniform vec4 k; uniform vec3 lit; float h1(float x){ return fract(sin(x*12.9898)*43758.5453); }
void main(){ float c=floor(vS*3.),t=fract(vS*3.); float g=h1(c),q=smoothstep(.72,1.,.5+.5*sin(k.x*(1.5+3.*g)+g*40.))*(1.-smoothstep(.0,.5,abs(t-.5)))*step(.45,g);
 vec3 a=lit*(.55+1.9*vG+2.6*q)*(1.1-.6*vX*vX); a*=1.+.9*k.w; float al=(.4+.5*vG+.6*q+.35*k.w)*(1.-mix(.75,1.,k.w)*smoothstep(mix(25.,9.,k.w),mix(110.,24.,k.w),vD))*smoothstep(.08,.5,vD);
 float p=.75+.25*sin(k.x*(9.+20.*k.y)+vS*3.); vec3 hot=mix(vec3(1.7,1.55,1.2),vec3(2.1,1.3,.7),k.y)*(.9+.7*k.y)*p; // light that leaks out of glass: white, and warmer the tighter it is
 float hh=vH*smoothstep(.15,.6,k.y);
 gl_FragColor=vec4(mix(a,hot,hh),clamp(al+hh,0.,1.)*k.z); }`;
export class Fibre {
  constructor(G) {
    this.G = G;
    this.line = new Line(around(G.world));
    this.on = false;
    this.strain = this.over = this.creakT = this.run = this.top = 0;
    this.gone = -1;
    this.bends = [];
    const N = MAXN * SEG,
      g = (this.geo = new T.BufferGeometry()),
      at = (k, n) => {
        const a = new T.BufferAttribute(new Float32Array(N * 2 * n), n);
        a.setUsage(T.DynamicDrawUsage);
        g.setAttribute(k, a);
        return a;
      };
    this.pos = at('position', 3);
    this.dir = at('dir', 3);
    this.at = at('at', 3);
    const I = [];
    for (let i = 0; i < N - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(I);
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5);
    this.u = { px: { value: new T.Vector2(1600, 900) }, sun: { value: new T.Vector3(0, 1, 0) }, k: { value: new T.Vector4(0, 0, 1, 0) }, lit: { value: new T.Color(1, 1, 1) } };
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: T.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 4;
    G.scene.add(this.mesh);
    // the one before lies where it was flown (last), and a thread from an earlier day that shows the way through smoke (old)
    for (const [name, near] of [['last', 0], ['old', 1]]) {
      const m = (this[name] = new T.Mesh(new T.BufferGeometry(), this.mesh.material.clone()));
      Object.assign(m.material.uniforms, { px: this.u.px, sun: this.u.sun, lit: this.u.lit, k: { value: new T.Vector4(0, 0, near ? 1 : 0.8, near) } });
      m.frustumCulled = m.visible = false;
      m.renderOrder = 4;
      for (const k of ['position', 'dir', 'at']) m.geometry.setAttribute(k, new T.BufferAttribute(new Float32Array(N * 6), 3));
      m.geometry.setIndex(g.index);
      G.scene.add(m);
    }
    g.setDrawRange(0, 6);
    G.snd.onfibre = () => this.hush();
  }
  // where on the drone it comes out: under it, at the back
  tail() {
    const q = this.G.q,
      r = q.rotate(0, -0.05, 0.12, []);
    return [q.p[0] + r[0], q.p[1] + r[1], q.p[2] + r[2]];
  }
  lay(from, ...on) {
    if (this.on && this.mesh.visible && this.line.n.length > 2) this.leave();
    this.line.near.fresh();
    this.line.start(from, ...on);
    this.on = true;
    this.strain = this.over = this.creakT = this.run = this.top = 0;
    this.step1 = 0;
    this.gone = -1;
    this.wet = 0;
    this.G.link.wire = true;
    this.G.link.run = 0;
    this.mesh.visible = true;
    this.dirty = true;
  }
  // A fiber that somebody flew before, through these points. It is only looked at: it strains nothing. Without points it is gone
  thread(pts) {
    this.old.visible = !!pts;
    if (!pts) return;
    const A = this.old.geometry.attributes,
      n = Math.min(A.position.count / 2, (pts.length - 1) * 8 + 1),
      at = (t) => {
        // a soft curve through all of them
        const i = Math.min(pts.length - 2, t | 0),
          f = t - i,
          g = (j) => pts[Math.max(0, Math.min(pts.length - 1, j))];
        return [0, 1, 2].map((c) => {
          const [a, b, d, e] = [g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c]];
          return b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a)));
        });
      };
    let o = at(0),
      run = 0;
    for (let i = 0; i < n; i++) {
      const t = i / 8,
        p = at(t),
        d = unit(sub(at(Math.min(pts.length - 1, t + 0.05)), at(Math.max(0, t - 0.05))));
      run += len(sub(p, o));
      o = p;
      for (const e of [0, 1]) A.position.setXYZ(i * 2 + e, ...p), A.dir.setXYZ(i * 2 + e, ...d), A.at.setXYZ(i * 2 + e, e * 2 - 1, run, 0);
    }
    for (const k of ['position', 'dir', 'at']) A[k].needsUpdate = true;
    this.old.geometry.setDrawRange(0, (n - 1) * 6);
  }
  leave() {
    for (const k of ['position', 'dir', 'at']) {
      const a = this.last.geometry.attributes[k];
      a.array.set(this.geo.attributes[k].array);
      a.needsUpdate = true;
    }
    this.last.geometry.setDrawRange(0, this.geo.drawRange.count);
    this.last.visible = true;
  }
  off() {
    this.last.visible = this.old.visible = false;
    this.gone = -1; // a fiber that broke in the last flight is not broken in the next
    if (!this.on) return;
    this.on = false;
    this.bends = [];
    this.strain = this.over = 0;
    this.G.link.wire = false;
    this.mesh.visible = false;
    this.hush();
  }
  cut() {
    if (this.on && this.gone < 0) this.snap('cut');
  }
  snap(what) {
    const G = this.G;
    this.gone = 0;
    this.what = what;
    G.link.goneBy = what === 'cut' ? 'cut' : 'fibre';
    G.link.goneAt = G.link.age;
    G.link.fell = true;
    G.link.wire = 'cut'; // dark, no controls: the motors stop by themselves
    this.sndSnap();
    G.bus.emit('fibre', { what, strain: this.strain });
  }
  // the place a share k of the way from the drone back to the reel, for whoever wants to cut it
  along(k) {
    const n = this.line.n;
    let all = 0;
    for (let i = 1; i < n.length; i++) all += len(sub(n[i].p, n[i - 1].p));
    let s = all * k;
    for (let i = n.length - 1; i > 0; i--) {
      const l = len(sub(n[i].p, n[i - 1].p));
      if (s <= l) return mix(n[i].p, n[i - 1].p, s / (l || 1));
      s -= l;
    }
    return n[0].p.slice();
  }
  // every step of the game, after the drone has moved
  update(dt) {
    const G = this.G,
      q = G.q,
      F = FIBRE;
    if (!this.on) return;
    if (this.gone >= 0) {
      // dark, and the drone falls with its motors off
      this.gone += dt;
      if (this.gone > F.gone && !q.dead) G.lose('link');
      return;
    }
    if (q.dead) return this.hush();
    if (G.ops.launch.hold && this.line.n.length === 2) return; // still on the ground
    if ((this.age = (this.age || 0) + 1) % 40 === 0) this.line.near.fresh(); // something may have been built or blown up
    const old = this.line.end.slice();
    this.line.to(this.tail());
    this.run = len(sub(this.line.end, old)) / Math.max(dt, 1e-3); // metres a second off the reel
    G.link.run += this.run * dt;
    this.bends = this.line.bends();
    let s = 0;
    for (const b of this.bends) if (b.a > F.least) s += b.a;
    s /= F.limit;
    // a new corner is heard, and the more there are the higher it sounds
    const up = s - (this.step1 || 0);
    if (up > 0.055 || s < (this.step1 || 0) - 0.055) {
      if (up > 0 && s > F.creak * 0.6) this.creak(s, 1, this.bends.at(-1)); // the new one is the last
      else if (up < 0) this.ease(s);
      G.bus.emit('fibre', { what: up > 0 ? 'corner' : 'free', strain: s });
      this.step1 = s;
    }
    if (s >= F.tight && this.strain < F.tight) G.bus.emit('fibre', { what: 'tight', strain: s });
    this.strain = s;
    this.top = Math.max(this.top, s);
    if (s > F.tight && (this.creakT -= dt) < 0) {
      this.creakT = lerp(0.85, 0.16, clamp((s - F.tight) / (1.05 - F.tight), 0, 1)) * (0.7 + 0.6 * Math.random());
      this.creak(s, 0.8, this.bends.reduce((a, b) => (b.a > a.a ? b : a))); // from the worst of them
    }
    this.over = s > 1 ? this.over + dt * (s > 1.25 ? 1.6 : 1) : Math.max(0, this.over - dt * F.heal);
    this.sound(dt);
    if (this.over > F.grace) this.snap('broke');
  }
  // 0 to 1: how much the picture tells
  get worry() {
    return clamp((this.strain - FIBRE.tight) / (1 - FIBRE.tight), 0, 1);
  }
  get tight() {
    return this.on && this.gone < 0 && this.strain > lerp(FIBRE.tight, 1, 0.45);
  }
  warn(W) {
    if (this.tight) W.push(['FIBER TIGHT', 1]);
  }
  // The picture: clear as glass, and what it loses when the light leaks out in the corners. u: the uniforms of post.js
  look(u, dt) {
    const G = this.G,
      f = u.fib.value;
    if (!this.on || G.obsOn || G.chase || G.lost) return void f.set(0, 0, 0, 0);
    u.mode.value = 3;
    if (this.gone >= 0) {
      f.set(1, 1, smooth(0.12, 0.4, this.gone), 0);
      G.post.held = true; // the last picture that came through
      return;
    }
    const w = this.worry;
    this.beat = ((this.beat || 0) + dt * (1.1 + 3.2 * w + 2.5 * clamp(this.over / FIBRE.grace, 0, 1))) % 1;
    const p = CALM ? 0.5 : Math.exp(-this.beat * 3.4);
    f.set(w, w * p, 0, clamp(this.over / FIBRE.grace, 0, 1));
  }
  draw(dt) {
    if (!this.on) return;
    const G = this.G,
      u = this.u,
      n = this.line.n,
      W = G.world,
      P = this.pos.array,
      D = this.dir.array,
      A = this.at.array;
    u.k.value.set(CALM ? 1 : G.t % 1000, clamp(this.strain, 0, 1.1), 1, 0);
    this.old.material.uniforms.k.value.x = u.k.value.x;
    u.px.value.set(G.post.rt.width, G.post.rt.height);
    u.sun.value.copy(W.sunDir);
    const L = (W.w && W.w.sky) || [0.8, 0.9, 1];
    u.lit.value.setRGB(0.5 + L[0] * 0.8, 0.5 + L[1] * 0.8, 0.5 + L[2] * 0.8);
    const s = this.strain,
      slack = lerp(0.055, 0.002, smooth(0.15, 0.95, s)), // it hangs less the tighter it is
      hot = this.bends.filter((b) => b.a > 12),
      buzz = CALM ? 0 : smooth(FIBRE.tight, 1.1, s) * 0.012;
    let k = 0,
      run = 0;
    // the light that leaks out in a corner shines a metre along the string to both sides
    const glow = (p) => {
      let h = 0;
      for (const b of hot) h = Math.max(h, clamp(b.a / 45, 0, 1) * Math.exp(-len(sub(p, b.p)) * 1.3));
      return h;
    };
    const put = (p, d, h) => {
      for (const e of [-1, 1]) {
        P[k * 3] = p[0];
        P[k * 3 + 1] = p[1];
        P[k * 3 + 2] = p[2];
        D[k * 3] = d[0];
        D[k * 3 + 1] = d[1];
        D[k * 3 + 2] = d[2];
        A[k * 3] = e;
        A[k * 3 + 1] = run;
        A[k * 3 + 2] = h;
        k++;
      }
    };
    for (let i = 0; i < n.length - 1; i++) {
      const a = n[i].p,
        b = n[i + 1].p,
        l = len(sub(b, a)),
        m = i === n.length - 2 ? SEG : l < 1.5 ? 4 : SEG,
        dip = Math.min(3, l * slack * 1.6),
        d = unit(sub(b, a));
      let o = a;
      for (let j = i ? 1 : 0; j <= m; j++) {
        // closer together at both ends, where one looks at the corner
        const t0 = j / m,
          t = t0 - Math.sin(t0 * 6.2832) * 0.11,
          p = mix(a, b, t);
        p[1] -= dip * 4 * t * (1 - t) - (buzz ? Math.sin(t * 3.1416) * Math.sin(G.t * 150 + i) * buzz * Math.min(1, l / 4) : 0);
        const y = W.height(p[0], p[2]) + 0.03;
        if (p[1] < y) p[1] = y;
        run += len(sub(p, o));
        const w = j ? unit(sub(p, o)) : d;
        put(p, len(w) > 0.5 ? w : d, glow(p));
        o = p;
      }
    }
    for (const a of [this.pos, this.dir, this.at]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, k * 3);
      a.needsUpdate = true;
    }
    this.geo.setDrawRange(0, Math.max(0, (k / 2 - 1) * 6));
    this.mesh.visible = true;
  }

  // ---- what is heard ----
  // The reel sings with the speed it runs at, and a thin tone comes with the strain.
  sound() {
    const S = this.G.snd;
    if (!S.on) return;
    const X = S.x,
      t = X.currentTime;
    if (!this.n) {
      const n = (this.n = { b: X.createBufferSource(), f: X.createBiquadFilter(), g: X.createGain(), o: X.createOscillator(), og: X.createGain(), of: X.createBiquadFilter(), w: X.createOscillator(), wg: X.createGain(), v: X.createOscillator(), vg: X.createGain() });
      n.b.buffer = S.nb;
      n.b.loop = true;
      n.f.type = 'bandpass';
      n.f.Q.value = 9;
      n.b.connect(n.f).connect(n.g).connect(S.m);
      n.o.type = 'triangle';
      n.of.type = 'bandpass';
      n.of.Q.value = 3;
      n.o.connect(n.of).connect(n.og).connect(S.m);
      n.w.type = 'sine';
      n.v.frequency.value = 6;
      n.v.connect(n.vg).connect(n.w.frequency);
      n.w.connect(n.wg).connect(S.m);
      n.g.gain.value = n.og.gain.value = n.wg.gain.value = 0;
      for (const o of [n.b, n.o, n.w, n.v]) o.start();
    }
    const n = this.n,
      r = clamp(this.run / 16, 0, 1.2),
      w = clamp((this.strain - FIBRE.tight) / (1.05 - FIBRE.tight), 0, 1),
      o = clamp(this.over / FIBRE.grace, 0, 1);
    n.g.gain.setTargetAtTime(r ? 0.12 + 0.5 * r : 0, t, 0.08);
    n.f.frequency.setTargetAtTime(900 + 2600 * r, t, 0.08);
    n.og.gain.setTargetAtTime(0.19 * Math.min(1, r * 3), t, 0.08);
    n.o.frequency.setTargetAtTime(210 + 720 * r, t, 0.08);
    n.of.frequency.setTargetAtTime(420 + 1440 * r, t, 0.08);
    n.wg.gain.setTargetAtTime(w * w * 0.035 + o * 0.075, t, 0.06);
    n.w.frequency.setTargetAtTime(1150 + 500 * w + 950 * o, t, 0.1);
    n.vg.gain.setTargetAtTime(10 + 60 * o, t, 0.1);
    n.v.frequency.setTargetAtTime(5 + 9 * o, t, 0.1);
  }
  hush() {
    if (!this.n || !this.G.snd.on) return;
    const t = this.G.snd.x.currentTime;
    for (const g of [this.n.g, this.n.og, this.n.wg]) g.gain.setTargetAtTime(0, t, 0.03);
  }
  // Glass under strain: a row of small clicks that come closer together, higher the tighter it is
  creak(s, v, from) {
    const S = this.G.snd;
    if (!S.on) return;
    const X = S.x,
      k = clamp((s - 0.3) / 0.75, 0, 1),
      o = X.createOscillator(),
      f = X.createBiquadFilter(),
      g = X.createGain(),
      t = X.currentTime,
      d = 0.16 + 0.2 * (1 - k) + Math.random() * 0.08;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(34 + 40 * k, t);
    o.frequency.linearRampToValueAtTime(62 + 130 * k, t + d);
    f.type = 'bandpass';
    f.Q.value = 7;
    f.frequency.setValueAtTime(620 + 1500 * k, t);
    f.frequency.linearRampToValueAtTime(820 + 2300 * k, t + d);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime((0.16 + 0.42 * k) * v, t + 0.02);
    g.gain.setValueAtTime((0.16 + 0.42 * k) * v, t + d * 0.7);
    g.gain.linearRampToValueAtTime(0, t + d);
    const w = X.createStereoPanner();
    w.pan.value = from ? clamp(this.G.threats.pan(...from.p) * 1.2, -1, 1) : 0;
    o.connect(f).connect(g).connect(w).connect(S.m);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  // it lets go of a corner: a soft low pluck
  ease(s) {
    const S = this.G.snd;
    if (!S.on) return;
    S.tick(330 + 260 * clamp(s, 0, 1), 0.09, 0, 0.22);
    S.tick(165 + 130 * clamp(s, 0, 1), 0.07, 0.01, 0.3);
  }
  sndSnap() {
    const S = this.G.snd;
    this.hush();
    if (!S.on) return;
    S.burst(0, 1, 7600, 0.07, 1.5, 'highpass');
    S.tick(3900, 0.32, 0, 0.09);
    S.tick(2100, 0.22, 0.02, 0.5);
    S.tick(1460, 0.12, 0.05, 0.7);
  }
}
