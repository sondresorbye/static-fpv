// MISSION FAILED. The same sequence for every mission, started with S.fail(id, o) in campaign.js:
//   a camera on what is lost, or close beside it, shows the loss. The loss kills the picture: it becomes static at once, with one deep
//   hit in the sound. MISSION FAILED, large, then the reason in one sentence, then the way back in: one button.
// o.at     what is lost: a vehicle, [x, y, z], {x, y, z}, or a function that gives one of them
// o.cam    where the camera is. {on, offset, look, fov, shake}
//            on      what it is fastened to: a vehicle, a soldier, a point, or a function. Without on: beside `at`, close and low
//            offset  [right, up, forward] metres on it, turned the way it is turned
//            look    [right, up, forward] from the camera, or what it looks at: a vehicle, a soldier, or a function that gives [x, y, z]
//            fov     half the diagonal of the view, in radians. shake: metres
//          With `on` the camera dies in the bang. Without it, it stands outside and sees it.
// o.hit    seconds from the cut to this camera until the bang (1.6 with a camera that dies, 0.5 from outside)
// o.bang   function called at the bang: blows up what is lost. Left out: `at` blows up if it is a vehicle. null: nothing explodes
// o.text, o.hint  the reason in one sentence, and what to do differently, shown from the second time. Else from def.fails[id]
// o.live   function(dt, t) called every step before the bang: who fires at it, dust and so on
import * as T from 'three';
import { clamp } from '../util.js';
import { C, letters } from '../brand.js';
import { Vehicle } from '../units.js';
const DIES = { hit: 1.6, cut: 0.1, slow: 1 }, // seconds: the bang, from the bang to the static, and the speed of time. Real time is stronger here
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
  E = new T.Euler();
// keys the pilot has his fingers on when it happens. They only count when the choice stands on the screen
const FLYING = /^(Key[ASWDEQ]|Arrow|Shift|Control|Alt|Meta|Tab|CapsLock|Digit|F\d|Key[CFLMPTV]|Escape)/;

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
    if (was(this.cut)) {
      play(G.snd, 'cut');
      this.h = hiss(G.snd);
      G.snd.mute && G.snd.mute(true);
      this.S.snd.hush();
    }
    if (was(this.cut + WHY)) this.words();
    if (was(this.cut + PICK)) this.choice();
    if (this.t > SKIP && this.pressed()) this.go = true;
  }
  bang() {
    const o = this.o,
      v = val(o.at);
    play(this.G.snd, this.cam.on ? 'bang' : 'slow');
    if (o.bang === null) return;
    if (o.bang) return o.bang();
    if (v && v.damage && v.alive) blow(this.S, v);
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
        b = Math.sin(t * 47 + 1) * Math.sin(t * 17.3 + 2),
        n = clamp((t - this.hit) / 0.1, 0, 1); // the blow throws it
      c.position.set(p.x + V.x, p.y + V.y + b * k + n * 0.35, p.z + V.z);
      const l = typeof o.look === 'function' ? place(o.look()) : o.look && o.look.x !== undefined ? o.look : null;
      if (l) V.set(l.x, l.y + (l.o ? 1.2 : l.act ? 1.3 : 0), l.z);
      else V.set(-(o.look || [0, 0, -1])[0], (o.look || [0, 0, -1])[1], (o.look || [0, 0, -1])[2]).applyQuaternion(Q).multiplyScalar(20).add(c.position);
      const d = V.distanceTo(c.position) || 1;
      V.x += b * k * d * 0.35;
      V.y += a * k * d * 0.5 + n * d * 0.25;
      c.lookAt(V);
      c.rotateZ((a - b) * k * 0.4 + n * 0.3);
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
      n = clamp((this.t - this.hit) / 0.1, 0, 1);
    u.mode.value = on ? 0 : 2;
    u.an.value = on ? 0.6 : 0;
    u.q.value = on ? 0.98 - 0.6 * n : 1;
    u.hit.value = on ? n * 0.45 : 0;
    u.osdA.value = 0;
    u.dark.value = 0;
    // the colour drains out of it
    u.sat.value *= on ? 0.75 : 1 - 0.85 * clamp((this.t - this.hit * 0.5) / 1.1, 0, 1);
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
    e.innerHTML = `<h2 class="sr" data-plain>Mission failed</h2><p>${o.text}</p>${o.hint ? `<small>${o.hint}</small>` : ''}<div class="bar" style="visibility:hidden"><button class="go">From the checkpoint <kbd>${this.G.input.hasRadio ? 'Any button' : 'Enter'}</kbd></button><button>Back to the menu</button></div>`;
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
// what is left of the static when the new picture comes. Called after the picture is drawn
export function tail(G, t) {
  if (t < LEFT) pass(G).render(9, 1 - t / LEFT, t, true);
}
// a vehicle that the story has protected until now
export function blow(S, v) {
  delete v.damage;
  v.hp = 0;
  Vehicle.prototype.damage.call(v, 1e3, [v.x, v.y, v.z]);
  S.stage.fireball(v.x, v.y + 0.8, v.z, 1.25);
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
  // on top of it: the microphone takes one tenth of a second and gives up
  bang(X, snd, o, t) {
    grain(X, snd, o, t, 0.34, 1.6, 'lowpass', 5200, 900, 1, 0.002);
    low(X, o, t, 0.5, 1, 110, 34);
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
