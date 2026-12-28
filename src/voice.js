import { SOUNDS, play } from './hitsound.js';
import { textOf } from './lines.js';
// Plays recorded lines through a field radio. build.mjs packs voice/*.mp3 (or .ogg, .wav) into the page, one
// <script type="text/voice" data-v="id" data-d="seconds"> each, after the game itself, so they cost nothing at start-up.
// A clip is decoded when it is needed. If a line has no clip, the browser's own English voice says it, or nobody does.
const GAP = 0.09, // seconds between the parts of one message
  LEAD = 0.07, // the squelch opens first
  KEEP = 24; // decoded clips to keep
export class Voice {
  constructor(G) {
    this.G = G;
    this.clips = new Map();
    this.cache = new Map();
    this.job = 0;
    this.end = 0; // audio time when the clip now playing is over
    this.now = [];
    this.S = window.speechSynthesis || null;
    const find = () => {
      const v = this.S ? this.S.getVoices().filter((v) => /^en\b/i.test(v.lang.replace('_', '-'))) : [],
        // the better downloaded voices first, and none of the joke voices macOS comes with
        q = (v) => /premium|enhanced|natural|google/i.test(v.name) * 2 + /en.US|en.GB/i.test(v.lang) - /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox/i.test(v.name) * 5;
      this.synth = v.sort((a, b) => q(b) - q(a))[0] || null;
    };
    find();
    if (this.S && this.S.addEventListener) this.S.addEventListener('voiceschanged', find);
  }
  // the clips may still be on their way in from the file when the game starts
  clip(id) {
    if (!this.whole) {
      this.whole = document.readyState !== 'loading';
      for (const e of document.querySelectorAll('script[data-v]')) this.clips.set(e.dataset.v, { e, d: +e.dataset.d });
    }
    return this.clips.get(id);
  }
  get mode() {
    return this.G.set.voice; // on: recorded, or the browser's voice. rec: recorded or nothing. off
  }
  // How long a message takes, or 0 if some of it is not recorded
  length(ids) {
    if (this.mode === 'off') return 0;
    let t = LEAD;
    for (const id of [].concat(ids)) {
      const c = this.clip(id);
      if (!c) return 0;
      t += c.d + GAP;
    }
    return t;
  }
  get busy() {
    return !!(this.G.snd.on && this.G.snd.x.currentTime < this.end) || !!(this.S && this.S.speaking);
  }
  // Seconds left of the clip now playing
  get left() {
    return this.G.snd.on ? Math.max(0, this.end - this.G.snd.x.currentTime) : 0;
  }
  // A new message replaces the one before. Returns false if it is not going to be heard. tone: rate, pitch and volume for the synthesis.
  say(ids, tone) {
    ids = [].concat(ids);
    const len = this.length(ids);
    if (len && this.G.snd.on) {
      this.stop();
      this.end = this.G.snd.x.currentTime + len;
      this.play(ids, this.job);
      return true;
    }
    if (len || this.mode !== 'on' || !this.synth) return this.left && this.stop(), false;
    this.stop();
    play(this.G.snd, 'open');
    this.speak(textOf(ids), tone || {});
    return true;
  }
  speak(s, o) {
    const u = new SpeechSynthesisUtterance(s);
    u.voice = this.synth;
    u.lang = this.synth.lang;
    u.rate = o.rate || 1.12;
    u.pitch = o.pitch || 0.9;
    u.volume = Math.min(1, this.G.snd.vol * 0.75 * (o.vol || 1) * this.gain);
    u.onend = () => play(this.G.snd, 'close');
    this.S.speak(u);
  }
  async play(ids, job) {
    const G = this.G,
      X = G.snd.x;
    let b;
    try {
      b = await Promise.all(ids.map((id) => this.decode(id)));
    } catch (e) {
      console.warn('voice', ids.join(), e.message);
      this.end = 0;
      return;
    }
    if (job !== this.job) return; // something more important was said in the meantime
    const R = this.rack();
    let t = X.currentTime + 0.01;
    this.level();
    SOUNDS.open(X, R.out, t);
    R.hiss.gain.cancelScheduledValues(t);
    R.hiss.gain.setTargetAtTime(0.011, t, 0.012);
    t += LEAD;
    this.now = b.map((buf) => {
      const s = X.createBufferSource();
      s.buffer = buf;
      s.connect(R.in);
      s.start(t);
      t += buf.duration + GAP;
      return s;
    });
    this.end = t;
    R.hiss.gain.setTargetAtTime(0, t - 0.03, 0.01);
    this.tail = setTimeout(() => job === this.job && SOUNDS.close(X, R.out, X.currentTime), (t - X.currentTime - 0.05) * 1000);
  }
  stop() {
    this.job++;
    clearTimeout(this.tail);
    if (this.S && (this.S.speaking || this.S.pending)) this.S.cancel();
    const G = this.G;
    if (this.now.length && this.left) {
      // cut off in the middle of a word, without a click
      const t = G.snd.x.currentTime,
        R = this.rack();
      R.in.gain.cancelScheduledValues(t);
      R.in.gain.setTargetAtTime(0, t, 0.006);
      R.in.gain.setValueAtTime(1, t + 0.05);
      R.hiss.gain.cancelScheduledValues(t);
      R.hiss.gain.setTargetAtTime(0, t, 0.01);
      for (const s of this.now) s.stop(t + 0.045);
    }
    this.now = [];
    this.end = 0;
  }
  decode(id) {
    const k = this.cache.get(id);
    if (k) {
      this.cache.delete(id); // last used, last thrown away
      this.cache.set(id, k);
      return k;
    }
    const s = atob(this.clip(id).e.textContent),
      a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    const p = this.G.snd.x.decodeAudioData(a.buffer);
    this.cache.set(id, p);
    p.catch(() => this.cache.delete(id));
    if (this.cache.size > KEEP) this.cache.delete(this.cache.keys().next().value);
    return p;
  }
  get gain() {
    return (this.G.set.radioVol ?? 80) / 80;
  }
  level() {
    const R = this.r;
    if (!R) return;
    R.out.gain.value = this.G.snd.vol * this.gain * 1.5;
    R.pan.pan.value = this.G.set.radioSide || 0;
  }
  // The field radio: a narrow band, a little too loud for its small speaker, with a bed of noise under it.
  // The bass is cut again after the distortion, which makes it anew.
  rack() {
    if (this.r) return this.r;
    const X = this.G.snd.x,
      gain = (v) => {
        const g = X.createGain();
        g.gain.value = v;
        return g;
      },
      eq = (type, f, q, g) => {
        const b = X.createBiquadFilter();
        b.type = type;
        b.frequency.value = f;
        b.Q.value = q;
        if (g) b.gain.value = g;
        return b;
      },
      chain = (...n) => n.reduce((a, b) => (a.connect(b), b)),
      even = X.createDynamicsCompressor(),
      bend = X.createWaveShaper(),
      limit = X.createDynamicsCompressor(),
      R = (this.r = { in: gain(1), out: gain(1), hiss: gain(0), pan: X.createStereoPanner() });
    even.threshold.value = -26; // whispers and shouts come out nearly the same
    even.ratio.value = 4;
    even.attack.value = 0.004;
    even.release.value = 0.12;
    bend.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh(((i - 256) / 256) * 2.6) / Math.tanh(2.6));
    limit.threshold.value = -5;
    limit.ratio.value = 14;
    limit.attack.value = 0.001;
    chain(R.in, eq('highpass', 330, 0.8), eq('highpass', 300, 0.6), even, gain(1.6), bend, eq('highpass', 330, 0.8), eq('highpass', 300, 0.6), eq('peaking', 1750, 0.9, 5), eq('lowpass', 3300, 0.8), eq('lowpass', 3600, 0.6), R.out);
    const n = X.createBufferSource();
    n.buffer = this.G.snd.nb;
    n.loop = true;
    chain(n, eq('bandpass', 1700, 0.5), R.hiss, R.out);
    n.start();
    chain(R.out, R.pan, limit, X.destination);
    return R;
  }
}
