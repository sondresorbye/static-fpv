// The music of the menu, and the sound of the opening. How they are made: music/README.md.
// The files are packed into the page as text (build.mjs) and are not decoded before they are to be heard.
import { SOUNDS, play } from './hitsound.js';
import { tunes, when, all } from './blocks.js';
const HEAD = 0.5, // the loop has half a second of its own end before it, and of its own start after it, so that the codec makes no seam
  LOOP = 80,
  RAIN = 0.02, // the rain behind the menus
  HISS = 0.035, // static when the logo loses its signal
  R = Math.random;
// How loud, from Volume and Music in the settings. 0 in either is silence, and nothing is decoded
export const loud = (set, vol) => 2.7 * vol * ((set.music ?? 55) / 100) ** 1.2;
const has = (id) => (all(), tunes.has(id));
// it may still be on its way: the menu is shown before its music has come
const load = async (X, id) => {
  const e = await when(tunes, id);
  const s = atob(e.textContent),
    a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return X.decodeAudioData(a.buffer);
};
const gain = (X, v, to) => {
  const g = X.createGain();
  g.gain.value = v;
  if (to) g.connect(to);
  return g;
};
const filter = (X, type, f, q = 0.7) => {
  const b = X.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
};

// nothing gets louder than full, also with everything at 100
const limiter = (X) => {
  const c = X.createDynamicsCompressor();
  c.threshold.value = -4;
  c.knee.value = 3;
  c.ratio.value = 14;
  c.attack.value = 0.002;
  c.release.value = 0.2;
  c.connect(X.exit);
  return c;
};

// ---- the menu ----
export class MenuMusic {
  constructor(G) {
    this.G = G;
    this.job = 0;
    this.pos = 0; // where in the loop it is, for when the page has been hidden
    this.seen = 0; // when the player last moved in the menu
    const wake = () => this.look(true);
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
    // pointerdown is not enough for every browser: a finger counts when it is lifted
    addEventListener('click', (e) => (wake(), this.click(e.target)), true);
    document.addEventListener('visibilitychange', () => this.look());
    addEventListener('pointermove', () => (this.seen = performance.now()), { capture: true, passive: true });
    addEventListener('keydown', (e) => {
      if (e.code.startsWith('Arrow')) this.seen = performance.now();
      if (e.code === 'Escape' && !e.repeat && this.here && window.ui.cur !== 'menu') this.ui('mback');
    }, true);
    document.addEventListener('focusin', (e) => {
      if (this.here && performance.now() - this.seen < 60 && e.target.closest('#ui button')) this.ui('mmove');
    });
  }
  get here() {
    return this.G.state === 'menu';
  }
  get want() {
    const G = this.G;
    return this.here && !document.hidden && loud(G.set, G.snd.vol) > 0.001;
  }
  // Called often in the menu, and at once when something happens. by: a key or a click, which is when the browser allows sound.
  // Sticks do not count for the browsers we know. One that says they do gets music from them too
  look(by) {
    const G = this.G,
      want = this.want;
    if (want && !this.on && (by || G.snd.on || navigator.userActivation?.hasBeenActive)) {
      G.snd.start();
      if (G.snd.on) this.start();
    }
    if (!this.on) return;
    if (!want) return this.stop(document.hidden ? 0.08 : 0.9);
    const t = G.snd.x.currentTime,
      v = loud(G.set, G.snd.vol),
      talk = G.ops.radio.voice.busy; // never over somebody who speaks
    if (v !== this.v || talk !== this.talk) this.out.gain.setTargetAtTime(talk ? 0 : v, t, talk ? 0.06 : this.talk ? 0.5 : 0.08);
    this.v = v;
    this.talk = talk;
    this.world(t);
  }
  start() {
    const G = this.G,
      X = G.snd.x,
      job = ++this.job;
    this.on = true;
    this.v = loud(G.set, G.snd.vol);
    this.talk = false;
    this.next = null;
    const lim = (this.lim = limiter(X)),
      o = (this.out = gain(X, 0, lim));
    o.gain.setValueAtTime(0, X.currentTime);
    o.gain.setTargetAtTime(this.v, X.currentTime + 0.05, 0.9); // softly
    this.air(X, o);
    (this.buf ? Promise.resolve(this.buf) : load(X, 'menu')).then(
      (b) => {
        if (job !== this.job) return;
        this.buf = b;
        const s = (this.src = X.createBufferSource());
        s.buffer = b;
        s.loop = true;
        s.loopStart = HEAD;
        s.loopEnd = HEAD + LOOP;
        s.connect(o);
        this.t0 = X.currentTime + 0.02 - this.pos;
        s.start(X.currentTime + 0.02, HEAD + this.pos);
      },
      (e) => has('menu') && console.warn('music', e.message),
    );
  }
  stop(sec = 0.9) {
    if (!this.on) return;
    const X = this.G.snd.x,
      t = X.currentTime,
      o = this.out,
      lim = this.lim;
    this.job++;
    this.on = false;
    // hidden: it goes on where it was. A mission: it starts again from the beginning, and the memory is given back
    this.pos = document.hidden && this.src ? (t - this.t0) % LOOP : 0;
    if (!document.hidden) this.buf = null;
    o.gain.cancelScheduledValues(t);
    o.gain.setTargetAtTime(0, t, sec / 4);
    for (const s of [this.src, ...this.airs]) s && s.stop(t + sec * 1.6);
    this.airs[0].onended = () => (o.disconnect(), lim.disconnect());
    this.src = null;
  }
  // The world behind the title: wind that never repeats, faint rain on the mud, the guns whose light
  // is seen behind the horizon (field.js), and now and then a drone. Under the music
  air(X, o) {
    const n = X.createBufferSource(),
      f = filter(X, 'bandpass', 300, 0.6),
      g = gain(X, 0.05, o);
    n.buffer = this.G.snd.nb;
    n.loop = true;
    n.connect(f).connect(g);
    n.start(0, R() * 2);
    this.airs = [n];
    // the rain: only the top of the noise, one voice for each ear so that it lies all round
    for (const side of [-0.8, 0.8]) {
      const s = X.createBufferSource(),
        p = X.createStereoPanner();
      s.buffer = this.G.snd.nb;
      s.loop = true;
      s.playbackRate.value = 0.93 + R() * 0.14;
      p.pan.value = side;
      s.connect(filter(X, 'highpass', 1900, 0.4)).connect(filter(X, 'lowpass', 5200, 0.3)).connect(gain(X, RAIN)).connect(p).connect(o);
      s.start(0, R() * 2);
      this.airs.push(s);
    }
    for (const [hz, to, k] of [
      [0.043, g.gain, 0.028],
      [0.11, f.frequency, 90],
    ]) {
      const l = X.createOscillator();
      l.frequency.value = hz;
      l.connect(gain(X, k)).connect(to);
      l.start();
      this.airs.push(l);
    }
  }
  world(t) {
    this.next ||= { drone: t + 34 + R() * 30 };
    if (t > this.next.drone) {
      this.next.drone = t + 45 + R() * 60;
      this.pass(t + 0.05);
    }
  }
  // a flash behind the horizon: the light first, then the sound, sec later. side: -1 to 1, k: how strong
  flash(sec, side, k) {
    this.on && this.gun(this.G.snd.x.currentTime + sec, 0.07 + 0.17 * k, side);
  }
  gun(t, v, side = 0) {
    const X = this.G.snd.x,
      s = X.createBufferSource(),
      f = filter(X, 'lowpass', 190 + R() * 160),
      g = gain(X, 0),
      p = X.createStereoPanner();
    s.buffer = this.G.snd.nb;
    s.loop = true;
    p.pan.value = side;
    f.frequency.setValueAtTime(f.frequency.value, t);
    f.frequency.exponentialRampToValueAtTime(60, t + 3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.05);
    g.gain.exponentialRampToValueAtTime(v * 0.35, t + 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
    s.connect(f).connect(g).connect(p).connect(this.out);
    s.start(t, R() * 2);
    s.stop(t + 3.5);
  }
  pass(t) {
    const X = this.G.snd.x,
      f = filter(X, 'lowpass', 420),
      g = gain(X, 0),
      p = X.createStereoPanner(),
      w = R() < 0.5 ? 1 : -1,
      D = 9;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.02, t + D * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + D);
    f.frequency.setValueAtTime(420, t);
    f.frequency.exponentialRampToValueAtTime(1500, t + D * 0.5);
    f.frequency.exponentialRampToValueAtTime(350, t + D);
    p.pan.setValueAtTime(-0.7 * w, t);
    p.pan.linearRampToValueAtTime(0.7 * w, t + D);
    f.connect(g).connect(p).connect(this.out);
    for (const h of [196, 201, 207, 211]) {
      const o = X.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(h * 1.05, t + D * 0.35);
      o.frequency.linearRampToValueAtTime(h * 0.95, t + D * 0.65);
      o.connect(f);
      o.start(t);
      o.stop(t + D + 0.05);
    }
  }
  // The logo loses its signal: a breath of static far down in the music. v: 0 to 1. Only while the music plays, so never before the first
  // key, and it goes through the same gain: Volume and Music in the settings, and gone while somebody speaks
  hiss(v, sec) {
    const X = this.G.snd.x;
    if (!this.on || !this.src || X.state !== 'running') return;
    const s = X.createBufferSource(),
      f = filter(X, 'bandpass', 2600, 0.5),
      g = gain(X, 0, this.out),
      t = X.currentTime + 0.01;
    s.buffer = this.G.snd.nb;
    s.connect(f).connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(HISS * v, t + 0.05);
    g.gain.setValueAtTime(HISS * v, t + 0.05 + sec * 0.25);
    g.gain.setTargetAtTime(0, t + 0.05 + sec * 0.25, sec * 0.2);
    s.start(t, R() * (s.buffer.duration - sec * 1.5 - 0.2));
    s.stop(t + sec * 1.5 + 0.1);
  }
  ui(name) {
    if (this.G.snd.on && this.G.snd.vol) play(this.G.snd, name);
  }
  click(e) {
    const b = e.closest?.('#ui button');
    if (!b || !this.here || b.disabled) return;
    this.ui(/^(b-start|b-cp)$/.test(b.id) ? 'mgo' : b.dataset.go === 'back' || b.id === 'm-back' ? 'mback' : 'mpick');
  }
}

// ---- small sounds for the menu, from the same instruments: a muted low string and a relay ----
const pluck = (X, o, t, f, v, d = 0.13) => {
  const w = X.createOscillator(),
    l = filter(X, 'lowpass', 2400, 0.5),
    g = gain(X, 0, o);
  w.type = 'sawtooth';
  w.frequency.value = f;
  l.frequency.setValueAtTime(2400, t);
  l.frequency.exponentialRampToValueAtTime(220, t + d);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0006, t + d * 2.6);
  w.connect(l).connect(g);
  w.start(t);
  w.stop(t + d * 2.6 + 0.01);
};
const relay = (X, o, t, v, f) => {
  const s = X.createBufferSource(),
    b = filter(X, 'bandpass', f, 1.4),
    g = gain(X, 0, o),
    n = (relay.b ||= new WeakMap()).get(X) || X.createBuffer(1, 2048, X.sampleRate);
  if (!relay.b.has(X)) {
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    relay.b.set(X, n);
  }
  s.buffer = n;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0006, t + 0.022);
  s.connect(b).connect(g);
  s.start(t);
  s.stop(t + 0.024);
};
SOUNDS.mmove = (X, o, t) => relay(X, o, t, 0.17, 3100);
SOUNDS.mpick = (X, o, t) => (relay(X, o, t, 0.45, 2100), pluck(X, o, t, 146.8, 0.23));
SOUNDS.mback = (X, o, t) => (relay(X, o, t, 0.38, 1500), pluck(X, o, t, 110, 0.21));
// a mission starts: the low D, and a blow under it
SOUNDS.mgo = (X, o, t) => {
  relay(X, o, t, 0.36, 2100);
  pluck(X, o, t, 73.4, 0.3, 0.3);
  pluck(X, o, t, 146.8, 0.12, 0.2);
  const w = X.createOscillator(),
    g = gain(X, 0, o);
  w.frequency.setValueAtTime(96, t);
  w.frequency.exponentialRampToValueAtTime(34, t + 0.14);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.55, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0006, t + 0.62);
  w.connect(g);
  w.start(t);
  w.stop(t + 0.63);
};

// ---- the opening ----
// What sounds in each scene of the film before Last Light (src/story/intro.js): [file, seconds into the scene, o].
// bus: which setting it follows, Music or Volume. from, len: how much of the file. vol: how loud.
// The film makes the rest itself: pencil, lamp, shots, engines, motors, the click of the radio key.
// The night builds towards its end, where the signal is lost, 24.2 s in. Make it shorter from its start: change from.
export const CUES = {
  map: [
    ['map-music', 0, { bus: 'music' }],
    ['map-sound', 0],
  ],
  night: [
    ['night-music', 0, { bus: 'music' }],
    ['night-sound', 0],
    ['static', 7, { len: 0.7 }], // drone one
    ['static', 12, { len: 0.9 }], // drone two
    ['static', 25.45, { vol: 1.5 }], // nobody is flying. It is cut off when the title comes
  ],
  hit: [['hit', 0, { bus: 'music' }]],
  pickup: [
    ['pickup-music', 0, { bus: 'music' }], // its last note falls 11.4 s in, where the mission begins
    ['pickup-sound', 0],
  ],
};
// play(scene) starts its cues now, stop(s) lets go of everything: s is the time constant, as in setTargetAtTime.
// The files are unpacked when it is made. One that is not ready in time comes in late, in the right place
export class Score {
  constructor(G) {
    this.G = G;
    this.live = [];
    this.job = 0;
    this.bufs = {};
    this.ready = this.load();
  }
  // the standard settings give the mix that was approved
  vol(bus) {
    const { set, snd } = this.G;
    return 0.9 * loud(bus === 'music' ? set : { music: 55 }, snd.vol);
  }
  load() {
    if (!this.G.snd.on) return Promise.resolve();
    const need = {};
    for (const [id, , o] of Object.values(CUES).flat()) if (has(id) && this.vol(o?.bus) > 0.001) need[id] = 1;
    return Promise.all(Object.keys(need).map(async (id) => (this.bufs[id] = await load(this.G.snd.x, id))));
  }
  play(scene) {
    this.stop(0.07);
    if (!this.G.snd.on) return;
    const X = this.G.snd.x,
      t0 = X.currentTime + 0.01,
      job = this.job,
      out = (this.out = gain(X, 1, (this.lim ||= limiter(X)))),
      go = () => {
        if (job !== this.job) return;
        for (const [id, at, o = {}] of CUES[scene]) if (this.bufs[id]) this.cue(this.bufs[id], t0 + at, o, out);
      };
    Object.keys(this.bufs).length ? go() : this.ready.then(go, (e) => console.warn('music', e.message));
  }
  cue(buf, at, { bus, from = 0, len = buf.duration - from, vol = 1 }, out) {
    const X = this.G.snd.x,
      late = Math.max(0, X.currentTime - at);
    if (late > len - 0.05) return;
    const s = X.createBufferSource(),
      v = vol * this.vol(bus),
      g = gain(X, v, out);
    s.buffer = buf;
    s.connect(g);
    s.start(at + late, from + late);
    g.gain.setValueAtTime(v, at + len - 0.02);
    g.gain.linearRampToValueAtTime(0, at + len);
    s.stop(at + len + 0.01);
    this.live.push(s);
  }
  stop(s = 0.03) {
    this.job++;
    if (!this.out) return;
    const t = this.G.snd.x.currentTime,
      o = this.out;
    this.out = null;
    o.gain.setTargetAtTime(0, t, s);
    for (const l of this.live) l.stop(t + s * 8);
    this.live = [];
    setTimeout(() => o.disconnect(), s * 8000 + 500);
  }
}
