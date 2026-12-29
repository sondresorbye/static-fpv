// The music of the menu, and the sound of the intro film. How they are made: music/README.md.
// The files are packed into the page as text (build.mjs) and are not decoded before they are to be heard.
import { SOUNDS, play } from './hitsound.js';
import { clamp } from './util.js';
const HEAD = 0.5, // the loop has half a second of its own end before it, and of its own start after it, so that the codec makes no seam
  LOOP = 80,
  R = Math.random;
// How loud, from Volume and Music in the settings. 0 in either is silence, and nothing is decoded
export const loud = (set, vol) => 2.7 * vol * ((set.music ?? 55) / 100) ** 1.2;
const has = (id) => document.querySelector(`script[data-m="${id}"]`);
const load = (X, id) => {
  const e = has(id);
  if (!e) return Promise.reject(new Error('no ' + id));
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
  c.connect(X.destination);
  return c;
};

// ---- the menu ----
export class MenuMusic {
  constructor(G) {
    this.G = G;
    this.job = 0;
    this.pos = 0; // where in the loop it is, for when the page has been hidden
    this.film = false; // the intro film is on, and has its own sound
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
    return this.G.state === 'menu' && !this.film;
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
  // The world behind the title: wind that never repeats, guns far away, and now and then a drone. Under the music
  air(X, o) {
    const n = X.createBufferSource(),
      f = filter(X, 'bandpass', 300, 0.6),
      g = gain(X, 0.05, o);
    n.buffer = this.G.snd.nb;
    n.loop = true;
    n.connect(f).connect(g);
    n.start(0, R() * 2);
    this.airs = [n];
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
    this.next ||= { gun: t + 14 + R() * 14, drone: t + 34 + R() * 30 };
    if (t > this.next.gun) {
      this.next.gun = t + 11 + R() * 26;
      for (let i = 0, n = 1 + ((R() * 3) | 0), at = t + 0.05; i < n; i++, at += 0.5 + R() * 1.3) this.gun(at, 0.1 + R() * 0.12);
    }
    if (t > this.next.drone) {
      this.next.drone = t + 45 + R() * 60;
      this.pass(t + 0.05);
    }
  }
  gun(t, v) {
    const X = this.G.snd.x,
      s = X.createBufferSource(),
      f = filter(X, 'lowpass', 190 + R() * 160),
      g = gain(X, 0),
      p = X.createStereoPanner();
    s.buffer = this.G.snd.nb;
    s.loop = true;
    p.pan.value = R() * 1.6 - 0.8;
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

// ---- the intro film ----
// Everything that sounds in it, by time, after docs/intro.md. at: seconds into the film. from: how far into the file it starts, len: how much of it is
// used, vol: how loud (all three may be left out), out: how fast it dies when it is cut short. bus: what decides how loud it is, Music or Volume.
// To move a scene, change at. To make it shorter, change from or len: the night builds towards its end, so take from its start.
export const INTRO = {
  cues: [
    { id: 'map-music', at: 0, bus: 'music' },
    { id: 'map-sound', at: 0, bus: 'sound' },
    { id: 'line-music', at: 20, vol: 2.2, bus: 'music' }, // it stops dead at 43.2, when the red eyes have gone past her
    { id: 'static', at: 45.1, len: 1.1, vol: 1.2, bus: 'sound' }, // her drone lies in the grass. It grows until it is cut
    { id: 'title', at: 47.35, bus: 'music' }, // the blow, when the name comes
    { id: 'pickup-music', at: 52.4, vol: 1.6, bus: 'music' }, // its last chord is at 66.4, when it goes dark behind the goggles. The mission runs by then
  ],
  cuts: [46.2], // here everything is silenced at once
  calm: { from: 32.6, to: 41.5, v: 0.4 }, // over the field with the third drone the music is far away
};
// the speeds of the four motors where a flight begins, in radians a second. A film that ends in another flight sets carry and speed
const CARRY = [1187, 984, 1190, 988];
// Usage: const s = new FilmSound(G); await s.ready(); each picture: s.at(time). At the end s.stop(), and the game has the motors.
// at() may be called with any time: it catches up after a jump, and nothing is played twice.
export class FilmSound {
  constructor(G, plan = INTRO) {
    this.G = G;
    this.plan = plan;
    this.carry = CARRY;
    this.speed = 27; // m/s through the air at the end, for the wind
    this.bufs = new Map();
    this.live = new Map();
    this.done = new Set();
    this.last = -1;
  }
  // decodes what will be heard. Call it from a click or a key
  async ready() {
    const G = this.G;
    G.tune.film = true;
    G.tune.look();
    G.snd.start();
    if (!G.snd.on || G.snd.vol < 0.001) return;
    const X = G.snd.x,
      lim = limiter(X);
    this.bus = { music: gain(X, this.vol('music'), lim), sound: gain(X, this.vol('sound'), lim) };
    await Promise.all(
      this.plan.cues.map(async (c) => {
        if (this.vol(c.bus) > 0.001 && !this.bufs.has(c.id)) this.bufs.set(c.id, await load(X, c.id).catch(() => null));
      }),
    );
  }
  // at the standard settings the two are as in the mix that was approved
  vol(b) {
    const { set, snd } = this.G;
    return 0.9 * (b === 'music' ? loud(set, snd.vol) : loud({ music: 55 }, snd.vol));
  }
  get calm() {
    const c = this.plan.calm,
      t = this.last;
    return c && t > c.from && t < c.to ? c.v : 1;
  }
  level() {
    const talk = this.G.ops.radio.voice.busy; // the music steps back for the words
    for (const b in this.bus) this.bus[b].gain.setTargetAtTime(this.vol(b) * (b === 'music' ? this.calm : 1) * (talk ? (b === 'music' ? 0.45 : 0.7) : 1), this.G.snd.x.currentTime, 0.12);
  }
  at(t) {
    if (!this.bus) return;
    const X = this.G.snd.x,
      now = X.currentTime,
      P = this.plan;
    this.level();
    if (t < this.last - 0.05 || t > this.last + 1) this.silence(0.03), this.done.clear(); // a jump
    for (const c of P.cuts) if (this.last < c && t >= c && this.last >= 0) this.silence(0.003, true);
    this.last = t;
    for (const c of P.cues) {
      const b = this.bufs.get(c.id),
        from = c.from || 0;
      if (!b || this.done.has(c)) continue;
      const len = Math.min(c.len ?? 1e9, b.duration - from),
        cut = P.cuts.find((k) => k > c.at) ?? 1e9,
        end = Math.min(c.at + len, cut);
      if (t > end) this.done.add(c);
      else if (t > c.at - 0.15) {
        const s = X.createBufferSource(),
          v = c.vol || 1,
          g = gain(X, v, this.bus[c.bus]),
          late = Math.max(0, t - c.at),
          t0 = now + Math.max(0, c.at - t);
        s.buffer = b;
        s.connect(g);
        s.start(t0, from + late);
        if (c.len) {
          const e = t0 + len - late;
          g.gain.setValueAtTime(v, e - 0.03);
          g.gain.linearRampToValueAtTime(0, e + (c.out || 0.03));
          s.stop(e + (c.out || 0.03) + 0.01);
        }
        this.done.add(c);
        this.live.set(c, { s, g });
        s.onended = () => this.live.get(c)?.s === s && this.live.delete(c);
      }
    }
    if (P.motors && t >= P.motors.at) {
      const u = clamp((t - P.motors.at) / P.motors.up, 0, 1),
        s = u * u * (3 - 2 * u),
        r = 0.12 + 0.88 * s + 0.45 * Math.exp(-(((t - P.motors.at - P.motors.up * 0.65) / 0.75) ** 2)) * s; // a little more to get off the ground
      this.G.snd.drone({ id: 'five', om: this.carry.map((o, i) => o * r * (1 + 0.03 * (1 - u) * Math.sin(t * 9 + i * 2))), eff: [1, 1, 1, 1], speed: this.speed * s, wash: 0 }, { v: 1 }, true);
      this.spun = true;
    }
  }
  silence(sec, cut) {
    const t = this.G.snd.x.currentTime;
    for (const [c, l] of this.live) {
      l.g.gain.setTargetAtTime(0, t, sec / 3);
      l.s.stop(t + sec * 2 + 0.01);
      this.live.delete(c);
    }
    if (!cut && this.spun) this.G.snd.quiet(), (this.spun = false);
  }
  // the film is over, and what sounds may sound to its end. Returns what silences it, if he leaves before that
  leave() {
    this.G.tune.film = false;
    return () => this.bus && (this.silence(0.3), (this.bus = null));
  }
  // the film is over, or was skipped. fly: the player takes over, and the motors run on into the game
  stop(sec = 0.35, fly = true) {
    if (this.bus) {
      if (fly) this.spun = false;
      this.silence(sec);
      this.bufs.clear();
      this.bus = null;
    }
    this.G.tune.film = false;
  }
}
