import { SOUNDS, play } from './hitsound.js';
import { LINES, textOf } from './lines.js';
// Plays recorded lines through a field radio. build.mjs packs voice/*.mp3 (or .ogg, .wav) into the page, one
// <script type="text/voice" data-v="id" data-d="seconds"> each, after the game itself, so they cost nothing at start-up.
// A clip is decoded when it is needed. If a line has no clip it is text only,
// unless the player has chosen the computer voice: the browser's own English voice, without the radio.

// HOW ROUGH THE RADIO IS, from 0 (a good set close by) to 1 (barely there). A: rough, B: rougher, C: very rough, a weak signal.
// A is what the owner chose. To choose another version, change the last letter. voice/tool/radio.mjs takes it from here.
export const VERSIONS = { A: 0.3, B: 0.55, C: 0.85 },
  RADIO = VERSIONS.A;

export const LEAD = 0.13, // the channel opens first
  GAP = 0.09, // seconds between the parts of one message
  HOLD = 0.08, // from the last word until the key is let go
  RATE = 400; // points a second in the curves for fading and noise
const KEEP = 24, // decoded clips to keep
  lin = (d) => 10 ** (d / 20),
  unit = (v) => Math.min(1, Math.max(0, v));

// Where somebody talks from. rough: added to the number above. drive: how much harder he hits the transmitter, in dB.
// air: what the open microphone hears around him, in dB. low: where the bass ends, in Hz.
// level: how strong he comes in, in dB
export const PLACES = {
  command: { rough: -0.2, drive: -2, air: -70, low: 380, level: 4.5 }, // a good set and a proper antenna
  post: { rough: 0.08, drive: 3, air: -56, low: 420, level: 0.5 }, // whispers with the microphone at his lips, far out in front
  base: { rough: -0.06, drive: 0, air: -64, low: 400, level: 2 }, // observer, workshop, radio operator
  trench: { rough: 0.04, drive: 2, air: -52, low: 430, level: 0 },
  noise: { rough: 0.08, drive: 3, air: -47, low: 450, level: 0 }, // a squad in a fight, or beside an engine
};
// The place, from what the catalogue says about the line
export function placeOf(id) {
  const l = LINES[id] || {};
  if (/whisper/.test(l.tag)) return PLACES.post;
  if (l.by === 'hollis') return PLACES.command;
  if (l.by === 'driver' || /over noise/.test(l.dir)) return PLACES.noise;
  return /^(odell|bram|vance)$/.test(l.by) ? PLACES.base : PLACES.trench;
}
// The settings of the radio for a roughness q
export const dial = (q, p) => ({
  low: p.low,
  drive: lin(8.5 + 9 * q + p.drive),
  air: lin(p.air + 10 * q),
  level: lin(p.level + 4 - 5 * q),
  key: lin(4 - p.level + 5 * q), // clicks and squelch are as loud in all of them
  echo: 0.04 + 0.3 * q * q, // the same signal a moment later, by another way. The two cancel at some pitches: the warble of a weak signal
});
// The transmitter clips: straight in the middle, then a hard ceiling, a little lower on one side
const bent = (v) => v / (1 + Math.abs(v / (v > 0 ? 0.75 : 1)) ** 6) ** (1 / 6);
export const CLIP = Float32Array.from({ length: 1025 }, (_, i) => bent((i / 512 - 1) * 1.6 + 0.04) - bent(0.04));
// How loud the talk is, from 0 to 1, in RATE points a second. parts: [{at, x, sr}]
export function talk(parts, sec) {
  const y = new Float32Array(Math.ceil(sec * RATE) + 1);
  for (const { at, x, sr } of parts) {
    const w = sr / RATE;
    for (let i = 0; i * w < x.length; i++) {
      let s = 0,
        n = 0;
      for (let k = Math.floor(i * w); k < (i + 1) * w && k < x.length; k += 3, n++) s += x[k] * x[k];
      const j = Math.round(at * RATE) + i;
      if (j < y.length) y[j] = unit(Math.sqrt(s / n) * 14);
    }
  }
  for (let i = 1; i < y.length; i++) y[i] = y[i - 1] + (y[i] - y[i - 1]) * (y[i] > y[i - 1] ? 0.3 : 0.02);
  return y;
}
// The weather between two radios while the key is down, as curves. When the signal sinks, the noise comes up.
// voice, hiss: gain. late: seconds of delay of the second way. drops: [when, how long]
export function weather(level, q, rnd) {
  const n = level.length,
    voice = new Float32Array(n),
    hiss = new Float32Array(n),
    late = new Float32Array(n),
    hole = new Float32Array(n),
    spit = new Float32Array(n),
    drops = [],
    wave = (f, k) => {
      const w = (2 * Math.PI * f * (1 + k * rnd())) / RATE,
        p = rnd() * 7;
      return (i) => Math.sin(w * i + p);
    },
    [slow, slower, quick, quicker, turn] = [wave(0.5, 0.6), wave(0.17, 0.5), wave(5, 0.6), wave(9, 0.7), wave(0.3, 0.6)],
    end = (n - 1) / RATE;
  // never in the first word, and never in a message that is only a word
  for (let t = LEAD + 0.35; (t += (5.5 - 5 * q) * (0.3 + rnd())) < end - 0.25; ) {
    const d = 0.03 + 0.02 * rnd() + q * 0.06 * rnd();
    drops.push([t, d]);
    for (let i = Math.round(t * RATE); i <= (t + d) * RATE; i++) hole[i] = 1;
  }
  for (let t = 0; (t += (0.45 - 0.37 * q) * -Math.log(1 - rnd())) < end; ) spit[Math.round(t * RATE)] = 4 + 7 * rnd();
  for (let i = 0; i < n; i++) {
    const h = hole[i] * 0.7 + ((hole[i - 1] || 0) + (hole[i + 1] || 0)) * 0.15, // soft edges, no clicks
      sink = q * (2 * slow(i) + 1.5 * slower(i) + 1.6 * quick(i) + 1.6 * quicker(i)), // dB
      edge = Math.min(1, i / 3, (n - 1 - i) / 2);
    voice[i] = lin(-Math.max(0, sink) - h * (10 + 24 * q));
    hiss[i] = edge * lin(-15.5 + 21.5 * q + sink * 0.9 - 4 * level[i] + h * 6 + spit[i]);
    late[i] = 0.0007 + 0.00045 * turn(i) + q * 0.00005 * quick(i);
  }
  return { voice, hiss, late, drops };
}
export class Voice {
  constructor(G) {
    this.G = G;
    this.clips = new Map();
    this.cache = new Map();
    this.job = 0;
    this.end = 0; // audio time when the clip now playing is over
    this.now = [];
    this.S = window.speechSynthesis || null;
    if (G.set.voice === 'rec') G.set.voice = 'on'; // an old choice, which is what 'on' does now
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
    return this.G.set.voice; // on: recorded, or only text. synth: the browser's voice where there is no recording. off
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
    return t - GAP + HOLD;
  }
  // seconds. While a flight is recorded the clock of the flight, or who speaks when would depend on the machine (rec/recorder.js)
  get time() {
    return this.G.clock ? this.G.clock() / 1000 : this.G.snd.x.currentTime;
  }
  get busy() {
    return !!(this.G.snd.on && this.time < this.end) || !!(!this.G.clock && this.S && this.S.speaking);
  }
  // Seconds left of the clip now playing
  get left() {
    return this.G.snd.on ? Math.max(0, this.end - this.time) : 0;
  }
  // A new message replaces the one before. Returns false if it is not going to be heard. tone: rate, pitch and volume for the synthesis.
  say(ids, tone) {
    ids = [].concat(ids);
    const len = this.length(ids);
    if (len && this.G.snd.on) {
      this.stop();
      this.end = this.time + len;
      this.play(ids, this.job);
      return true;
    }
    if (len || this.mode !== 'synth' || !this.synth) return this.left && this.stop(), false;
    this.stop();
    play(this.G.snd, 'open');
    if (this.G.clock) this.end = this.time + 0.6 + textOf(ids).length / 15; // about as long as it takes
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
      if (!this.G.clock) this.end = 0;
      return;
    }
    if (job !== this.job) return; // something more important was said in the meantime
    const R = this.rack(),
      from = X.currentTime + 0.01,
      place = placeOf(ids[0]),
      q = this.rough(ids[0]),
      parts = [];
    let at = LEAD;
    for (const buf of b) {
      parts.push({ at, buf, x: buf.getChannelData(0), sr: buf.sampleRate });
      at += buf.duration + GAP;
    }
    at += HOLD - GAP;
    const W = weather(talk(parts, at), q, Math.random),
      sec = (W.hiss.length - 1) / RATE,
      L = (this.line = this.wire(dial(q, place)));
    this.level();
    L.voice.gain.setValueCurveAtTime(W.voice, from, sec);
    L.hiss.gain.setValueCurveAtTime(W.hiss, from, sec);
    L.late.delayTime.setValueCurveAtTime(W.late, from, sec);
    L.noise.start(from, Math.floor(Math.random() * L.noise.buffer.length) / L.noise.buffer.sampleRate);
    L.noise.stop(from + sec);
    this.now = parts.map((p) => {
      const s = X.createBufferSource();
      s.buffer = p.buf;
      s.connect(L.in);
      s.start(from + p.at);
      return s;
    });
    SOUNDS.open(X, L.key, from);
    SOUNDS.close(X, L.key, from + sec);
    if (!this.G.clock) this.end = from + sec;
    // when the squelch has shut there is nothing left that runs
    const rest = X.createBufferSource();
    rest.buffer = L.noise.buffer;
    rest.connect(L.end);
    rest.onended = () => {
      L.out.disconnect();
      if (this.line === L) this.line = null;
    };
    rest.start(from + sec);
    rest.stop(from + sec + 0.4);
    L.rest = rest;
  }
  // How rough a line is: as chosen, until the control link of the drone is nearly lost (signal.js, distance, hills and jammers).
  // From the moment the picture says WEAK SIGNAL it goes from A towards C, and stops half-way between B and C
  rough(id) {
    const G = this.G,
      weak = G.state === 'fly' && G.link && !(G.q && G.q.dead) ? unit((0.45 - G.link.c) / 0.4) : 0;
    return unit(RADIO + placeOf(id).rough + weak * Math.max(0, (VERSIONS.B + VERSIONS.C) / 2 - RADIO));
  }
  stop() {
    this.job++;
    if (this.S && (this.S.speaking || this.S.pending)) this.S.cancel();
    const L = this.line;
    if (L) {
      // cut off in the middle of a word, without a click
      const t = this.G.snd.x.currentTime;
      L.out.gain.setTargetAtTime(0, t, 0.006);
      for (const s of [...this.now, L.noise, L.rest]) s.stop(t + 0.045);
      this.line = null;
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
    R.out.gain.value = this.G.snd.vol * this.gain * 1.5 * (this.soft || 1); // soft: a film has music and guns under the words, see story/intro.js
    R.pan.pan.value = this.G.set.radioSide || 0;
  }
  // What all messages share: volume, side, and a limiter
  rack() {
    if (this.r) return this.r;
    const X = this.G.snd.x,
      limit = X.createDynamicsCompressor(),
      R = (this.r = { out: X.createGain(), pan: X.createStereoPanner(), end: X.createGain() });
    limit.threshold.value = -5;
    limit.ratio.value = 14;
    limit.attack.value = 0.001;
    R.end.gain.value = 0.8; // the limiter lifts the level afterwards, over the top of what the computer can play
    R.out.connect(R.pan).connect(limit).connect(R.end).connect(X.exit);
    return R;
  }
  // The field radio, made anew for each message and thrown away after it.
  // A transmitter: a headset microphone without bass or air, everything pressed to one level, and clipped.
  // The way here: fading, a second path, noise. A receiver: a steep narrow band and a small speaker that honks.
  wire(D) {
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
      press = X.createDynamicsCompressor(),
      clip = X.createWaveShaper(),
      drive = gain(D.drive),
      noise = X.createBufferSource(),
      late = X.createDelay(0.01),
      L = { in: gain(1), voice: gain(1), hiss: gain(0), mix: gain(1), key: gain(D.key), end: gain(0), out: gain(D.level), noise, late };
    press.threshold.value = -42; // whispers and shouts come out nearly the same
    press.knee.value = 10;
    press.ratio.value = 12;
    press.attack.value = 0.002;
    press.release.value = 0.09;
    drive.channelCount = 1; // the compressor makes two sides of one
    drive.channelCountMode = 'explicit';
    clip.curve = CLIP;
    clip.oversample = '4x';
    noise.buffer = this.G.snd.nb;
    noise.loop = true;
    chain(L.in, eq('highpass', D.low, -5.3), eq('highpass', D.low, 2.3), eq('peaking', 1700, 0.7, 7), eq('lowpass', 3000, 0), press, drive, clip, L.voice, L.mix);
    chain(L.voice, late, gain(D.echo), L.mix);
    chain(noise, L.hiss, L.mix);
    L.key.connect(L.mix);
    chain(noise, gain(D.air), press);
    chain(L.mix, eq('highpass', D.low, -5.3), eq('highpass', D.low, 2.3), eq('lowpass', 2700, -5.7), eq('lowpass', 2700, -3), eq('lowpass', 2700, 5.7), eq('peaking', 1400, 1, 5), L.out, this.r.out);
    L.end.connect(L.out);
    return L;
  }
}
