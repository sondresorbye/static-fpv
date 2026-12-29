// MISSION FAILED. The same sequence for every mission, started with S.fail(id, o) in campaign.js:
//   a camera on what is lost, or close beside it, shows the loss. The loss kills the picture: it becomes static at once, with one deep
//   hit in the sound. MISSION FAILED, large, then the reason in one sentence, then the way back in: one button.
// o.at     what is lost: a vehicle, [x, y, z], {x, y, z}, or a function that gives one of them
// o.cam    where the camera is. {on, offset, look, fov, shake}
//            on      what it is fastened to: a vehicle, a soldier, a point, or a function. Without on: beside `at`, close and low
//            offset  [right, up, forward] metres on it, turned the way it is turned
//            look    [right, up, forward] from the camera, or what it looks at: a vehicle, a soldier, or a function that gives [x, y, z]
//            fov     half the diagonal of the view, in radians. shake: metres. sat: how much colour is left, 0.75 if not given
//          With `on` the camera is torn loose in the bang and dies in the middle of the movement. Without it, it stands outside and sees it.
// o.hit    seconds from the cut to this camera until the bang (1.6 with a camera that dies, 0.5 from outside)
// o.bang   function called at the bang: blows up what is lost. Left out: `at` blows up if it is a vehicle. null: nothing explodes
// o.text, o.hint  the reason in one sentence, and what to do differently, shown from the second time. Else from def.fails[id]
// o.live   function(dt, t) called every step before the bang: who fires at it, dust and so on
import * as T from 'three';
import { clamp } from '../util.js';
import { C, letters } from '../brand.js';
import { Vehicle } from '../units.js';
const DIES = { hit: 1.6, cut: 0.46, slow: 1 }, // seconds: the bang, from the bang to the static, and the speed of time. Real time is stronger here
  OUT = { hit: 0.5, cut: 1.7, slow: 0.3 },
  WHY = 0.75, // from the static comes until the reason is there
  PICK = 1.35, // and until the way back in is there
  SKIP = 1, // from here a button goes straight to the new attempt
  LEFT = 0.3; // seconds of static over the new picture
const CALM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s),
  val = (f, ...a) => (typeof f === 'function' ? f(...a) : f),
  place = (p) => (Array.isArray(p) ? { x: p[0], y: p[1], z: p[2] } : p),
  V = new T.Vector3(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  rr = (a, b) => a + Math.random() * (b - a),
  ease = (x) => 1 - (1 - x) * (1 - x);
// keys the pilot has his fingers on when it happens. They only count when the choice stands on the screen
const FLYING = /^(Key[ASWDEQ]|Arrow|Shift|Control|Alt|Meta|Tab|CapsLock|Digit|F\d|Key[CFILMPTV]|Escape)/;

export class Failed {
  constructor(S, o) {
    this.S = S;
    this.G = S.G;
    this.o = o;
    this.t = 0; // seconds since it happened
    this.cam = o.cam || {};
    this.how = this.cam.on ? DIES : OUT;
    this.hit = o.hit ?? this.how.hit;
    this.cut = this.hit + (o.cut ?? this.how.cut);
    this.slow = o.slow ?? this.how.slow;
    this.p = place(val(o.at)) || null;
    this.seed = Math.random();
    this.mid = {};
    const B = this.G.input;
    this.btn = (B.buttons || []).slice();
    this.keys = B.count || 0;
    $('#hud').hidden = true;
  }
  // how fast the world moves now
  get rate() {
    return this.t < this.cut ? this.slow : 0.02;
  }
  get full() {
    return this.t >= this.cut;
  }
  update(dt) {
    const G = this.G,
      o = this.o,
      t0 = this.t;
    this.t += dt;
    const was = (t) => t0 < t && this.t >= t;
    G.snd.slow = this.rate < 1 ? this.rate : 0;
    if (this.t < this.hit) o.live && o.live(dt * this.rate, this.t);
    if (was(this.hit)) this.bang();
    if (this.pose && this.t < this.cut) this.fire(this.t - this.hit, dt);
    if (was(this.cut)) {
      play(G.snd, 'cut');
      this.h = hiss(G.snd);
      G.snd.mute && G.snd.mute(true);
      this.S.snd && this.S.snd.hush(); // S may be a stand-in from a mission that is not a story: only G is needed
    }
    if (was(this.cut + WHY)) this.words();
    if (was(this.cut + PICK)) this.choice();
    if (this.t > SKIP && this.pressed()) this.go = true;
  }
  bang() {
    const o = this.o,
      v = val(o.at);
    play(this.G.snd, this.cam.on ? 'bang' : 'slow');
    if (this.cam.on) this.pose = this.at0 || null; // from here on it is loose
    if (o.bang === null) return (this.pose = null);
    if (o.bang) return o.bang();
    // what the camera stands on goes with it. Nobody sees it from outside, so the bang is only what reaches the lens
    if (v && v.damage && v.alive && !this.cam.on) blow(this.S, v);
  }
  // The blow comes from under and beside the camera: a flash, burning gas from one side, black smoke after it, splinters past the lens
  fire(t, dt) {
    // on one side of the lens however it turns, so that the fire is in the picture all the way
    const { p, r, u, f } = this.now || this.pose,
      F = this.G.fx,
      put = (a, b, c) => [p.x + r.x * a + u.x * b + f.x * c, p.y + r.y * a + u.y * b + f.y * c, p.z + r.z * a + u.z * b + f.z * c],
      dir = (a, b, c) => [r.x * a + u.x * b + f.x * c, r.y * a + u.y * b + f.y * c, r.z * a + u.z * b + f.z * c],
      n = (k) => Math.floor(k * dt + Math.random());
    if (!this.lit) {
      this.lit = true;
      F.emit(...put(-1.6, -1, 2.2), ...dir(6, 3, 0), 0.9, 2.4, 0.04, [9, 7, 4], [6, 2.5, 0.8], 0.9, { add: 1, fade: 0, wind: 0 });
      for (let i = 0; i < 46; i++) F.emit(...put(rr(-2, 0.4), rr(-1.2, -0.3), rr(1, 3)), ...dir(rr(-2, 9), rr(1, 11), rr(-9, 3)), rr(0.02, 0.05), 0.02, rr(0.25, 0.7), [9, 5, 1.8], [4, 1, 0.2], 1, { add: 1, g: 9, drag: 0.4, fade: 0, wind: 0 });
      for (let i = 0; i < 30; i++) F.emit(...put(rr(-1.6, 0.9), rr(-1, -0.4), rr(0.8, 2.6)), ...dir(rr(-3, 6), rr(2, 9), rr(-7, 1)), rr(0.03, 0.12), rr(0.03, 0.1), rr(0.5, 0.9), [0.03, 0.028, 0.02], [0.06, 0.05, 0.04], 1, { g: 9, drag: 0.3, fade: 0, wind: 0 });
    }
    // the gas rolls in from the left and up
    if (t < 0.34) for (let i = n(480); i > 0; i--) F.emit(...put(rr(-3.4, -0.9), rr(-2, 0.7), rr(2, 4.2)), ...dir(rr(2, 9), rr(0, 6), rr(-1, 1)), rr(0.25, 0.5), rr(0.7, 1.3), rr(0.12, 0.3), [3.6, 1.3, 0.22], [0.8, 0.1, 0.01], 0.75, { add: 0.5, drag: 2.4, fade: 0, wind: 0 });
    if (t > 0.05) for (let i = n(300); i > 0; i--) F.emit(...put(rr(-3.6, -1.3), rr(-2, 1.2), rr(1.8, 4.4)), ...dir(rr(3, 9), rr(1, 6), rr(-1, 1)), rr(0.5, 0.8), rr(1.6, 2.8), rr(0.5, 1), [0.014, 0.012, 0.01], [0.035, 0.03, 0.027], 0.9, { drag: 2, fade: 0, wind: 0 });
  }

  // ---- the camera ----
  shoot(c) {
    const o = this.cam,
      on = place(val(o.on)),
      t = Math.min(this.t, this.cut);
    if (on) {
      // stands on it and moves with it
      const [r, u, f] = o.offset || [0, 2, 0];
      if (on.o) Q.copy(on.o.quaternion);
      else Q.setFromEuler(E.set(0, on.yaw || 0, 0));
      V.set(-r, u, f).applyQuaternion(Q);
      const p = on.o ? on.o.position : on,
        k = (o.shake ?? 0.03) * (0.6 + 0.6 * clamp(t / this.hit, 0, 1)) * (CALM ? 0.3 : 1),
        a = Math.sin(t * 61) * Math.sin(t * 23.7),
        b = Math.sin(t * 47 + 1) * Math.sin(t * 17.3 + 2);
      if (this.pose) return this.loose(c, t - this.hit);
      c.position.set(p.x + V.x, p.y + V.y + b * k, p.z + V.z);
      const l = typeof o.look === 'function' ? place(o.look()) : o.look && o.look.x !== undefined ? o.look : null;
      if (l) V.set(l.x, l.y + (l.o ? 1.2 : l.act ? 1.3 : 0), l.z);
      else V.set(-(o.look || [0, 0, -1])[0], (o.look || [0, 0, -1])[1], (o.look || [0, 0, -1])[2]).applyQuaternion(Q).multiplyScalar(20).add(c.position);
      const d = V.distanceTo(c.position) || 1;
      V.x += b * k * d * 0.35;
      V.y += a * k * d * 0.5;
      c.lookAt(V);
      c.rotateZ((a - b) * k * 0.4);
      this.at0 = basis(c);
      return;
    }
    // beside it, close and low
    const v = place(val(this.o.at)) || this.p;
    if (!v) return;
    const s = v.d ? Math.max(...v.d.size) : o.size || 5;
    if (!this.side) this.side = this.stand(v, s, o);
    const y = this.G.world.height(v.x + this.side[0], v.z + this.side[1]);
    c.position.set(v.x + this.side[0], Math.max(y + 0.9, v.y + 0.5) + t * 0.12, v.z + this.side[1]);
    const k = (this.t > this.hit ? 0.35 * Math.exp(-(this.t - this.hit) * 2.4) : 0) * (CALM ? 0.2 : 1);
    c.lookAt(v.x + Math.sin(this.t * 41) * k, v.y + s * 0.24 + Math.cos(this.t * 53) * k, v.z);
  }
  // Torn off its mount: a jolt, then up and over to the right. Sky, the horizon on end, the fire again
  loose(c, t) {
    const { p, q, r, u, f } = this.pose,
      T1 = this.cut - this.hit,
      k = clamp(t / T1, 0, 1),
      s = CALM ? 0.35 : 1,
      j = Math.exp(-t * 16) * s,
      up = ease(k) * 2.1 * s,
      to = ease(k) * 1.5 * s,
      bk = ease(k) * 1.1 * s;
    c.position.set(p.x + r.x * to - f.x * bk + u.x * j * 0.12 * Math.sin(t * 160), p.y + up + j * 0.16 * Math.sin(t * 190), p.z + r.z * to - f.z * bk);
    c.quaternion.copy(q);
    // up to where the sky fills half of it, then down again on its side
    c.rotateX((0.5 * Math.sin(k * 5.2) + j * 0.22 * Math.sin(t * 170)) * s);
    c.rotateZ((-(0.25 * Math.min(1, t / 0.05) + 2.5 * k * k) + j * 0.2 * Math.sin(t * 140)) * s);
    c.rotateY(0.35 * k * s);
    this.now = basis(c);
  }
  // the first place around it with nothing in between
  stand(v, s, o) {
    const W = this.G.world,
      r = s * 1.75,
      yaw = v.yaw || 0,
      l = [0.62, -0.62, 1.1, -1.1, 2.4, -2.4, 0, 3.1].map((a) => [Math.sin(yaw + a) * r, Math.cos(yaw + a) * r]);
    if (o.from) return o.from;
    return (
      l.find(([x, z]) => {
        const X = v.x + x,
          Z = v.z + z,
          y = Math.max(W.height(X, Z) + 0.9, v.y + 0.5);
        return !W.collide([X, y, Z], [0, 0, 0], 0.6) && W.sees(X, y, Z, v.x, v.y + s * 0.3, v.z);
      }) || l[0]
    );
  }
  // half the diagonal of the view, and what kind of picture it is
  look(u) {
    const on = !!this.cam.on,
      t = this.t - this.hit,
      hot = on && this.pose && t >= 0,
      n = clamp(t / (this.cut - this.hit), 0, 1);
    u.mode.value = on ? 0 : 2;
    u.an.value = on ? 0.6 : 0;
    u.q.value = hot ? 0.9 - 0.62 * n * n : on ? 0.98 : 1;
    u.hit.value = hot ? 0.75 * Math.exp(-t * 20) + 0.5 * n * n * n : 0;
    // it is blinded for a moment, and then too dark before it finds the light again
    if (hot) u.expo.value *= 1 + 1.5 * Math.exp(-t * 38) - 0.3 * Math.exp(-(((t - 0.14) / 0.07) ** 2));
    u.osdA.value = 0;
    u.dark.value = 0;
    // the colour drains out of it
    u.sat.value *= on ? (this.cam.sat ?? 0.75) : 1 - 0.85 * clamp((this.t - this.hit * 0.5) / 1.1, 0, 1);
    return this.cam.fov || (on ? 0.72 : 0.46);
  }

  // ---- static and words ----
  draw() {
    if (this.full) pass(this.G).render(this.t - this.cut, 1, this.seed);
  }
  get box() {
    let e = $('#fail');
    if (!e) {
      e = document.createElement('div');
      e.id = 'fail';
      document.body.append(e);
    }
    return e;
  }
  words() {
    const o = this.o,
      e = this.box;
    e.innerHTML = `<h2 class="sr" data-plain>Mission failed</h2><p>${o.text}</p>${o.hint ? `<small>${o.hint}</small>` : ''}<div class="bar" style="visibility:hidden"><button class="go">${o.back || 'From the checkpoint'} <kbd>${this.G.input.hasRadio ? 'Any button' : 'Enter'}</kbd></button><button>Back to the menu</button></div>`;
    e.hidden = false;
    const [a, b] = e.querySelectorAll('button');
    a.onclick = () => (this.go = true);
    b.onclick = () => (this.home = true);
  }
  choice() {
    document.body.classList.remove('flying'); // the mouse is needed now
    this.box.querySelector('.bar').style.visibility = '';
    this.open = true;
  }
  // A button on the radio, a key. When the choice is on the screen: also a flick on a stick, from the middle and all the way out.
  pressed() {
    const I = this.G.input,
      L = this.G.lost,
      c = I.cal || {},
      safe = ['arm', 'load'].map((k) => (c[k] && c[k].k === 'b' ? c[k].i : -1)),
      b = I.hasRadio ? I.buttons : [],
      was = this.btn;
    this.btn = b.slice();
    let go = b.some((q, i) => q && !was[i] && !safe.includes(i)) || (L && L.t > 50); // R, or the switch for a new drone
    if (L && L.t > 50) L.t = 0;
    for (const k of ['Enter', 'NumpadEnter', 'Space', 'KeyR']) if (I.hitKey(k)) go = true;
    if (!this.open) return go;
    if (Object.keys(I.edge).some((k) => I.edge[k] && !FLYING.test(k))) go = true;
    if (I.hasRadio) {
      const s = I.read(0);
      for (const k of ['r', 'p', 'y']) {
        const v = Math.abs(s[k] || 0);
        if (v < 0.3) this.mid[k] = true;
        else if (v > 0.8 && this.mid[k]) go = true;
      }
    }
    return go;
  }
  end() {
    if (this.h) this.h.stop();
    this.h = null;
    this.G.snd.slow = 0;
    this.G.snd.mute && this.G.snd.mute(false);
    const e = $('#fail');
    if (e) e.hidden = true;
    if (this.G.state === 'fly') $('#hud').hidden = false;
    if (!window.ui.cur) document.body.classList.add('flying');
  }
}
const basis = (c) => {
  const e = c.matrixWorld.compose(c.position, c.quaternion, c.scale).elements;
  return { p: c.position.clone(), q: c.quaternion.clone(), r: { x: e[0], y: e[1], z: e[2] }, u: { x: e[4], y: e[5], z: e[6] }, f: { x: -e[8], y: -e[9], z: -e[10] } };
};
// what is left of the static when the new picture comes. Called after the picture is drawn
export function tail(G, t) {
  if (t < LEFT) pass(G).render(9, 1 - t / LEFT, t, true);
}
// a vehicle that the story has protected until now
export function blow(S, v) {
  delete v.damage;
  v.hp = 0;
  Vehicle.prototype.damage.call(v, 1e3, [v.x, v.y, v.z]);
  if (S.stage) S.stage.fireball(v.x, v.y + 0.8, v.z, 1.25);
  else S.G.fx.blast(v.x, v.y + 0.8, v.z, 1.2);
}

// ---- the static, full screen ----
const VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
  // The noise is the same as after a strike (post.js). Under the words it is darker.
  FRAG = `
precision highp float; varying vec2 u; uniform sampler2D txt; uniform float time,t,a,seed,calm,bare; uniform vec2 box;
float h(vec2 p){ vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float vn(float x,float s){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(vec2(i,s)),h(vec2(i+1.,s)),f); }
void main(){
 float f2=floor(time*mix(30.,7.,calm)), ln=floor(u.y*288.), gx=u.x*330.+h(vec2(ln,f2))*41., cx=floor(gx), sd=f2*13.7+seed*50.;
 float n=mix(h(vec2(cx,ln+sd)),h(vec2(cx+1.,ln+sd)),smoothstep(0.,1.,gx-cx)), n2=h(vec2(floor(gx*.31),ln*1.3+sd+7.)), sp=0.;
 for(int i=0;i<4;i++) sp=max(sp,step(.965,h(vec2(cx-float(i),ln*1.7+sd+3.)))*(1.-.24*float(i)));
 float band=.8+.55*(vn(u.y*4.-time*1.3,seed+4.)-.5)+.35*(vn(u.y*23.+f2*.6,3.)-.5);
 float s=.36+(n*.66+n2*.34-.5)*1.15*band*mix(1.,.5,calm)+sp*.5*band*(1.-calm)-.1*smoothstep(.5,1.,vn(u.x*2.+u.y*7.-time*.7,9.));
 // it settles: full strength when the picture goes, then darker so that the words can be read
 float rest=smoothstep(.05,.9,t)*(1.-bare), y=(u.y-.52)/.3; s*=1.-rest*(.42+.33*exp(-y*y));
 vec3 c=mix(vec3(.052,.048,.075),vec3(.97,.965,1.),clamp(s,0.,1.));
 c+=vec3(.05,-.02,.06)*(vn(u.x*9.+sd,floor(u.y*50.)+sd)-.5)*(1.-.6*rest);
 if(bare<.5){
  // the words grow a little, and the lines lose their hold in one zone, like in the logo
  float grow=1.+.05*(1.-exp(-t*.7)), l=floor(u.y*262.), fr=floor(time*24.);
  float in0=exp(-t*7.), slip=max(in0,step(.72,h(vec2(floor(time*1.6),seed)))*step(.35,h(vec2(floor(time*18.),3.))))*(1.-calm);
  float z0=.42+.2*h(vec2(floor(time*1.6),seed+2.)), zu=(z0+.05-u.y)/.1, torn=zu>0.&&zu<1.?pow(1.-zu,2.2):0.;
  float dx=(h(vec2(l,fr))-.5)*(.0035+.09*in0)*(1.-calm)+torn*.09*slip;
  vec2 q=vec2((u.x-.5-dx)/grow/box.x+.5,(u.y-.55)/grow/box.y+.5);
  float m=q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.?texture2D(txt,q).a:0.; float gap=torn>0.&&slip>.3?step(.3,fract(u.y*66.)):1.;
  float on=smoothstep(0.,.05,t);
  vec2 sh=q-vec2(.004,-.03); float d=sh.x>0.&&sh.x<1.&&sh.y>0.&&sh.y<1.?texture2D(txt,sh,3.).a:0.; c*=1.-.7*d*on;
  c=mix(c,vec3(.93,.92,.96)*(.9+.16*n),m*gap*on);
 }
 vec2 p=u*2.-1.; c*=1.-.3*pow(length(p)*.72,3.); gl_FragColor=vec4(clamp(c,0.,1.),a); }`;
let P = null;
const pass = (G) => (P ||= new Pass(G));
export { pass as staticPass };
class Pass {
  constructor(G) {
    this.r = G.r;
    const w = letters('MISSION', 26),
      f = letters('FAILED', 26),
      W = w.w + 330 + f.w,
      c = document.createElement('canvas'),
      k = 2048 / (W + 60);
    c.width = 2048;
    c.height = Math.ceil(800 * k);
    const g = c.getContext('2d');
    g.scale(k, k);
    g.translate(30, 50);
    g.fillStyle = '#fff';
    g.fill(new Path2D(w.d));
    g.translate(w.w + 330, 0);
    g.fill(new Path2D(f.d));
    this.ratio = c.height / c.width;
    const x = new T.CanvasTexture(c);
    x.colorSpace = T.NoColorSpace;
    this.u = { txt: { value: x }, time: { value: 0 }, t: { value: 0 }, a: { value: 1 }, seed: { value: 0 }, calm: { value: CALM ? 1 : 0 }, bare: { value: 0 }, box: { value: new T.Vector2() } };
    this.s = new T.Scene();
    this.c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false }));
    m.frustumCulled = false;
    this.s.add(m);
  }
  render(t, a, seed, bare) {
    const u = this.u,
      A = innerWidth / innerHeight,
      w = Math.min(0.86, 1.5 / A); // of the width of the picture
    u.time.value = window.G.post.u.time.value;
    u.t.value = t;
    u.a.value = a;
    u.seed.value = seed;
    u.bare.value = bare ? 1 : 0;
    u.box.value.set(w, w * A * this.ratio);
    this.r.setRenderTarget(null);
    this.r.render(this.s, this.c);
  }
}

// The picture of the end, made ready beforehand, so that nothing has to be made when it is needed
export function ready(G) {
  const p = pass(G),
    was = p.r.getRenderTarget();
  p.r.setRenderTarget(null);
  p.r.initTexture(p.u.txt.value);
  p.r.compile(p.s, p.c);
  p.r.setRenderTarget(was);
}

// ---- sound ----
// Its own way out, past the game's limiter and past the slow motion.
function bus(snd) {
  const X = snd.x;
  if (!snd.last) {
    const c = X.createDynamicsCompressor();
    c.threshold.value = -5;
    c.ratio.value = 14;
    c.attack.value = 0.002;
    (snd.last = X.createGain()).connect(c).connect(X.destination);
  }
  snd.last.gain.value = snd.vol * 0.8;
  return snd.last;
}
const grain = (X, snd, out, t, dur, vol, type, f0, f1, speed = 1, up = 0.005) => {
    const s = X.createBufferSource(),
      b = X.createBiquadFilter(),
      g = X.createGain();
    s.buffer = snd.nb;
    s.loop = true;
    s.playbackRate.value = speed;
    b.type = type;
    b.frequency.setValueAtTime(f0, t);
    b.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
    g.gain.setValueAtTime(0.0005, t);
    g.gain.exponentialRampToValueAtTime(vol, t + up);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(b).connect(g).connect(out);
    s.start(t, Math.random() * 2);
    s.stop(t + dur + 0.02);
  },
  low = (X, out, t, dur, vol, f0, f1, type = 'sine') => {
    const o = X.createOscillator(),
      g = X.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
    g.gain.setValueAtTime(0.0005, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  };
const SOUNDS = {
  // on top of it: less than half a second, and the microphone gives up
  bang(X, snd, o, t) {
    // the crack
    grain(X, snd, o, t, 0.045, 2, 'highpass', 2600, 1500, 1.6, 0.0008);
    grain(X, snd, o, t, 0.09, 1.3, 'bandpass', 3400, 900, 1, 0.001);
    // then the pressure, and more of it than the membrane can take: clipped flat, with things knocking against the housing
    const d = X.createWaveShaper(),
      g = X.createGain(),
      c = new Float32Array(257);
    for (let i = 0; i < 257; i++) c[i] = Math.tanh(((i - 128) / 128) * 7);
    d.curve = c;
    g.gain.value = 0.5;
    d.connect(g).connect(o);
    grain(X, snd, d, t + 0.035, 0.43, 1.5, 'lowpass', 1500, 260, 0.8, 0.012);
    low(X, d, t + 0.03, 0.44, 1, 96, 38);
    for (const [a, f] of [[0.12, 900], [0.21, 1400], [0.3, 640]]) grain(X, snd, d, t + a, 0.05, 0.8, 'bandpass', f, f * 0.6, 1, 0.001);
  },
  // from outside, in slow motion: a long, dark push of air
  slow(X, snd, o, t) {
    grain(X, snd, o, t, 2.4, 1.7, 'lowpass', 620, 60, 0.35, 0.05);
    low(X, o, t, 2.2, 0.9, 62, 21);
    grain(X, snd, o, t + 0.1, 1.9, 0.22, 'bandpass', 420, 130, 0.3, 0.2);
  },
  // the picture is gone: one hit, very low, and a long tail
  cut(X, snd, o, t) {
    low(X, o, t, 2.6, 1, 74, 27);
    low(X, o, t, 1.4, 0.34, 111, 41, 'triangle');
    grain(X, snd, o, t, 0.09, 0.7, 'bandpass', 1700, 500, 1, 0.002);
    grain(X, snd, o, t, 1.6, 0.5, 'lowpass', 260, 50, 0.5, 0.01);
  },
};
// a checkpoint: two soft tones upwards, like a radio that has found its station
export function chime(snd) {
  if (!snd.on) return;
  const X = snd.x,
    o = bus(snd),
    t = X.currentTime + 0.01;
  low(X, o, t, 0.3, 0.11, 523, 523, 'triangle');
  low(X, o, t + 0.13, 0.6, 0.13, 784, 784, 'triangle');
}
function play(snd, k) {
  if (snd.on) SOUNDS[k](snd.x, snd, bus(snd), snd.x.currentTime + 0.004);
}
// an empty channel. Loud at first, then only just there
function hiss(snd) {
  if (!snd.on) return null;
  const X = snd.x,
    t = X.currentTime,
    s = X.createBufferSource(),
    f = X.createBiquadFilter(),
    g = X.createGain();
  s.buffer = snd.nb;
  s.loop = true;
  f.type = 'highpass';
  f.frequency.value = 1300;
  g.gain.setValueAtTime(0.13, t);
  g.gain.setTargetAtTime(0.022, t + 0.12, 0.5);
  s.connect(f).connect(g).connect(bus(snd));
  s.start(t, Math.random() * 2);
  return {
    stop() {
      g.gain.cancelScheduledValues(X.currentTime);
      g.gain.setTargetAtTime(0, X.currentTime, 0.05);
      s.stop(X.currentTime + 0.4);
    },
  };
}
