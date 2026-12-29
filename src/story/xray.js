// To see through a building, for a clip (clip.js), and to light up an opening in the flight.
//   Glass: the walls let go, and one sees the floors, who is where, and the way in. Then it is a house again.
//   Cue: the opening to use is outlined for a moment, through whatever is in between, with an arrow if it is out of view.
// new Glass(G, h, { shell, hide, plan, box })
//   h       the frame everything is given in: h.w(x, y, z) gives the place in the world, h.yaw how it is turned
//   shell   meshes to see through. They get other materials for as long as it lasts, and their own back
//   hide    meshes that are left out
//   plan    function(line, floor): draws the simple version. line(a, b, strength, width), floor(x0, x1, z0, z1, y, strength)
//   box     [width, height, depth] of the house: behind the lines it is dark, so that they can be read on a bright day
// S.lead(h, open) or S.lead(h, (p) => open): the cue. p is the drone in the frame. See Story.lead in campaign.js.
// An example to copy: block9plan.js.
import * as T from 'three';
import { clamp, Geo } from '../util.js';
import { FONT } from '../brand.js';
import { HUE, Ink, ring, fill, step } from './clip.js';

// The real wall that dissolves into noise, line by line like the rest of our pictures
function dissolve(src, U) {
  const m = src.clone();
  m.onBeforeCompile = (s, r) => {
    src.onBeforeCompile(s, r);
    s.uniforms.uGone = U;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGone;')
      .replace('#include <color_fragment>', 'if(fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.98,78.23)))*43758.5)<uGone) discard;\n#include <color_fragment>');
  };
  m.customProgramCacheKey = () => 'dissolve' + src.type;
  return m;
}
// What is left of it: a trace of every face. Those seen from the side add up to a line.
const ghost = (U) =>
  new T.ShaderMaterial({
    uniforms: { k: U, col: { value: new T.Color(0.42, 0.52, 0.66) } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 n,v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=p.xyz; gl_Position=projectionMatrix*p; }',
    fragmentShader: 'varying vec3 n,v; uniform float k; uniform vec3 col; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(col*(.004+.02*f*f*f)*k,1.); }',
  });

export class Glass {
  constructor(G, h, o) {
    this.G = G;
    this.o = o;
    this.see = { value: 0 }; // 0 a house, 1 a plan
    this.gone = { value: 0 };
    this.own = []; // everything made here, to be thrown away
    this.was = [];
    const mats = new Map();
    this.g = new T.Group();
    const glass = ghost(this.see);
    this.own.push(glass);
    for (const m of o.shell) {
      if (!mats.has(m.material)) mats.set(m.material, dissolve(m.material, this.gone)), this.own.push(mats.get(m.material));
      this.was.push([m, m.material, m.visible]);
      m.material = mats.get(m.material);
      const x = new T.Mesh(m.geometry, glass);
      x.matrixAutoUpdate = false;
      x.matrix.copy(m.matrix);
      this.g.add(x);
    }
    for (const m of o.hide || []) this.was.push([m, m.material, m.visible]);
    // the simple version
    const a = new Geo().at(0, 0, 0),
      b = new Geo().at(0, 0, 0),
      col = (k) => new T.Color(0.62, 0.74, 0.92).multiplyScalar(k);
    o.plan(
      (p, r, k = 1, w = 0.07) => {
        const c = [0, 1, 2].map((i) => (p[i] + r[i]) / 2),
          s = [0, 1, 2].map((i) => Math.max(w, Math.abs(p[i] - r[i]) + w));
        a.box(...c, ...s, col(k));
      },
      (x0, x1, z0, z1, y, k = 1) => b.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], col(k)),
    );
    const at = h.w(0, 0, 0),
      add = (g, max) => {
        const mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }),
          m = new T.Mesh(g.build(), mat);
        mat.max = max;
        m.position.set(...at);
        m.rotation.y = h.yaw;
        this.own.push(mat, m.geometry);
        this.g.add(m);
        return mat;
      };
    this.plan = [add(b, 0.13), add(a, 0.7)];
    if (o.box) {
      // only its far sides are drawn, and before everything else in it
      const [w, hh, d] = o.box,
        mat = new T.MeshBasicMaterial({ color: new T.Color(0.012, 0.018, 0.034), transparent: true, opacity: 0, depthWrite: false, side: T.BackSide }),
        m = new T.Mesh(new T.BoxGeometry(w, hh, d), mat);
      mat.max = 0.86;
      m.position.set(...h.w(0, hh / 2, 0));
      m.rotation.y = h.yaw;
      m.renderOrder = -1;
      this.own.push(mat, m.geometry);
      this.g.add(m);
      this.plan.push(mat);
    }
    G.scene.add(this.g);
    this.men(true);
  }
  // the people are drawn last, on top of all the glass
  men(on) {
    for (const m of this.G.units.soldiers.mesh) (m.renderOrder = on ? 5 : 0), (m.material.transparent = on), (m.material.needsUpdate = true);
  }
  set(k) {
    this.gone.value = k > 0.995 ? 1.1 : k;
    this.see.value = k;
    for (const m of this.o.shell) m.visible = k < 0.995;
    for (const m of this.o.hide || []) m.visible = k < 0.4;
    for (const m of this.plan) m.opacity = m.max * k;
    this.g.visible = k > 0.001;
  }
  // keep: 1 leaves what it is made of in the graphics card, until drop(). See warm.js
  end(keep) {
    this.men(false);
    for (const [m, mat, v] of this.was) (m.material = mat), (m.visible = v);
    this.was = [];
    this.G.scene.remove(this.g);
    if (!keep) this.drop();
  }
  drop() {
    for (const e of this.own) e.dispose();
    this.own = [];
  }
}

// ---- in the flight ----
const SHOW = 2.8;
export class Cue {
  // f: (place of the drone in the frame) => { x, y, z, w, h, side, name, id }, or null for nothing just now
  constructor(S, h, f) {
    this.S = S;
    this.h = h;
    this.f = f;
    this.t = 0;
    this.o = null;
  }
  get up() {
    const G = this.S.G,
      A = G.ops.tv.now;
    return !G.q.dead && !G.lost && !G.obsOn && !G.ops.launch.hold && A.n < 0.3;
  }
  update(dt) {
    const G = this.S.G;
    if (!this.up) return;
    if (this.n !== G.sent || !this.o) {
      // the next drone: only again if it comes in another way
      const h = this.h,
        q = G.q.p,
        x = q[0] - h.x,
        z = q[2] - h.z,
        o = this.f([x * h.c - z * h.s, q[1] - h.y, x * h.s + z * h.c]);
      if (!o) return;
      this.n = G.sent;
      if (!this.o || o.id !== this.o.id) (this.o = o), (this.t = 0);
    }
    this.t += dt;
  }
  draw() {
    const o = this.o,
      t = this.t;
    if (!o || t > SHOW || t <= 0 || !this.up) return;
    if (o.live) o.live(o);
    const I = new Ink(this.S.G),
      G = this.S.G,
      N = G.nav,
      { W, H, u } = I,
      al = step(0, 0.15, t) * (1 - step(SHOW - 0.5, SHOW, t)),
      m = h3(this.h, o),
      c = I.px(m),
      R = Math.hypot(W, H) / 2,
      F = G.view.curve ? R / G.view.diag : R / Math.tan(G.view.diag),
      in_ = (1 - step(0, 0.45, t)) * 2.4, // it closes in on the opening
      // far away it is no smaller than this
      small = Math.max(0, (10 * u * c[3]) / F - Math.min(o.w, o.h) / 2),
      r = ring(this.h, o, 0.1 + small + in_ * (1 + small)),
      beat = 0.88 + 0.12 * Math.cos((t - 0.45) * 7),
      name = `${(o.name || 'Your way in').toUpperCase()} ${Math.round(c[3])} m`;
    const out = c[2] < 0.1 || c[0] < 40 || c[0] > W - 40 || c[1] < 40 || c[1] > H - 40;
    if (!out || (c[2] > 0.1 && c[3] < Math.max(o.w, o.h))) {
      let q = [];
      for (const e of o.each || [null]) {
        const l = e ? ring(this.h, e, 0.1 + in_) : r;
        fill(I, l, HUE.goal, 0.26 * al * beat);
        q = q.concat(I.line(l, HUE.goal, 3, al * beat).filter((p) => p[2] > 0.06));
      }
      if (out || !q.length || this.said(m)) return;
      this.label(I, name, c[0], Math.min(...q.map((p) => p[1])) + 14, al);
      return;
    }
    const dx = c[0] - W / 2,
      dy = c[1] - H / 2,
      e = N.edge(dx, dy, Math.min((W / 2 - 60) / Math.abs(dx || 1e-6), (H / 2 - 60) / Math.abs(dy || 1e-6)), W, H),
      l = Math.hypot(dx, dy) || 1;
    if (this.said(m)) return;
    I.head([e[0] - dx / l, e[1] - dy / l], e, HUE.goal, 13 * u, al * beat);
    const s = c[2] < -0.2 ? name + ', BEHIND YOU' : name;
    this.label(I, s, e[0], e[1], al);
  }
  // It is one of the gaps he has to go through (gaps.js). That one is marked with its name already, so only the frame is drawn here
  said(m) {
    return this.S.G.gaps.rows.some((r) => r.list.some((g) => !g.ok && Math.hypot(g.x - m[0], g.y - m[1], g.z - m[2]) < 1.5));
  }
  // where no other text stands: the markers were written before this
  label(I, s, x, y, al) {
    const z = clamp(9.5 * I.u, 13, 18);
    I.g.font = `700 ${z}px ${FONT.osd}`;
    const p = this.S.G.nav.spot(x, y, I.g.measureText(s).width / 2, 'cue');
    if (p) I.text(s, p[0], p[1], HUE.goal, z / I.u, 'center', al);
  }
}
const h3 = (h, o) => h.w(o.x, o.y, o.z);
