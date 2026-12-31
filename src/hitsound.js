// Dry confirmations and radio noise. They bypass the game's limiter, or the player's own explosion would swallow them.
// Every sound takes (X, out, t), so a test can render it offline.
const noiseBuf = (X) => {
  const b = X.createBuffer(1, X.sampleRate * 0.5, X.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
};
const noise = (X, out, t, dur, vol, type, f, q = 0.7) => {
  const s = X.createBufferSource(),
    b = X.createBiquadFilter(),
    g = X.createGain();
  s.buffer = X._nb || (X._nb = noiseBuf(X));
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
  s.connect(b).connect(g).connect(out);
  s.start(t, Math.random() * 0.3);
  s.stop(t + dur + 0.01);
};
// noise as a radio lets it through: level all the way, then gone at once
const rush = (X, out, t, dur, vol) => {
  const s = X.createBufferSource(),
    a = X.createBiquadFilter(),
    b = X.createBiquadFilter(),
    g = X.createGain();
  s.buffer = X._nb || (X._nb = noiseBuf(X));
  a.type = 'highpass';
  a.frequency.value = 450;
  b.type = 'lowpass';
  b.frequency.value = 2600;
  a.Q.value = b.Q.value = 0.7;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.002);
  g.gain.setValueAtTime(vol, t + dur - 0.002);
  g.gain.linearRampToValueAtTime(0, t + dur);
  s.connect(a).connect(b).connect(g).connect(out);
  s.start(t, Math.random() * 0.2);
  s.stop(t + dur + 0.01);
};
// the switch itself. The pitch stands still
const tick = (X, out, t, dur, vol, f) => {
  const o = X.createOscillator(),
    g = X.createGain();
  o.type = 'triangle';
  o.frequency.value = f;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur);
};
const tone = (X, out, t, dur, vol, f0, f1 = f0, type = 'sine') => {
  const o = X.createOscillator(),
    g = X.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.01);
};
const knock = (X, o, t, v = 1, f = 640) => {
  noise(X, o, t, 0.022, 0.5 * v, 'highpass', 3200);
  tone(X, o, t, 0.05, 0.3 * v, f, f * 0.66, 'triangle');
  tone(X, o, t, 0.12, 0.62 * v, 172, 74);
};
export const SOUNDS = {
  man: (X, o, t) => knock(X, o, t),
  // one dry knock per man, close together, the last one heaviest
  multi(X, o, t, n = 3) {
    n = Math.min(4, n);
    for (let i = 0; i < n; i++) knock(X, o, t + i * 0.062, i === n - 1 ? 1.1 : 0.62, 560 + i * 85);
    tone(X, o, t + (n - 1) * 0.062, 0.26, 0.4, 92, 46);
  },
  // sheet metal: partials that do not belong to one note, over a heavy thud
  vehicle(X, o, t) {
    noise(X, o, t, 0.045, 0.5, 'bandpass', 2300, 1.2);
    for (const [f, v, d] of [
      [410, 0.2, 0.24],
      [655, 0.15, 0.19],
      [1013, 0.1, 0.13],
      [1570, 0.05, 0.08],
    ])
      tone(X, o, t, d, v, f, f * 0.985, 'triangle');
    tone(X, o, t, 0.34, 0.72, 118, 44);
  },
  hurt(X, o, t) {
    noise(X, o, t, 0.03, 0.28, 'bandpass', 1500, 1);
    tone(X, o, t, 0.08, 0.34, 240, 130, 'triangle');
  },
  // a miss: earth thrown up and falling back, and nothing that rings
  miss(X, o, t) {
    tone(X, o, t, 0.2, 0.42, 96, 48);
    noise(X, o, t + 0.01, 0.16, 0.3, 'lowpass', 520, 0.5);
    noise(X, o, t + 0.15, 0.2, 0.1, 'bandpass', 1100, 0.6);
  },
  // our own people: two low tones that grate against each other, twice
  own(X, o, t) {
    for (const d of [0, 0.19])
      for (const f of [208, 221]) tone(X, o, t + d, 0.17, 0.2, f, f, 'square');
  },
  // through an opening in a story: air along the frame, and nothing that sounds like something is done
  slip(X, o, t) {
    rush(X, o, t, 0.12, 0.3);
  },
  // the drone is gone: what was left of its motors runs out
  lost(X, o, t) {
    noise(X, o, t, 0.06, 0.4, 'highpass', 2400);
    tone(X, o, t, 0.34, 0.16, 760, 95, 'sawtooth');
  },
  // The key of a field radio goes down: a switch, then the channel is open
  open(X, o, t) {
    noise(X, o, t, 0.012, 0.9, 'bandpass', 1900, 0.8);
    tick(X, o, t, 0.02, 0.35, 720);
    rush(X, o, t + 0.02, 0.07, 0.42);
  },
  // and up again: the switch, a rush of noise with nobody in it, and the squelch shuts
  close(X, o, t) {
    tick(X, o, t, 0.018, 0.3, 560);
    rush(X, o, t + 0.006, 0.17, 0.5);
    noise(X, o, t + 0.178, 0.012, 0.7, 'bandpass', 1500, 0.8);
  },
  // support is available: two low, short tones like a field radio
  ready(X, o, t) {
    tone(X, o, t, 0.09, 0.12, 610, 610, 'triangle');
    tone(X, o, t + 0.12, 0.13, 0.12, 815, 815, 'triangle');
  },
  deny(X, o, t) {
    tone(X, o, t, 0.12, 0.16, 210, 190, 'square');
  },
};
if (typeof window !== 'undefined' && location.hash.includes('test')) window.HS = () => SOUNDS; // for the sound test
// The noise of an empty channel: wide hiss, and the buzz of a picture that has lost its hold. hard: it is torn off. lock: the
// next picture catches at the end. Returns something that can be stopped.
export function hiss(snd, dur, o = {}) {
  if (!snd.on) return null;
  dryBus(snd);
  const X = snd.x,
    t = X.currentTime + 0.004,
    g = X.createGain(),
    s = X.createBufferSource(),
    hi = X.createBiquadFilter(),
    b = X.createOscillator(),
    bg = X.createGain(),
    bf = X.createBiquadFilter(),
    e = t + dur,
    v = o.lock ? 0.09 : 0.13;
  s.buffer = snd.nb;
  s.loop = true;
  hi.type = 'highpass';
  hi.frequency.setValueAtTime(o.hard ? 500 : 1500, t);
  hi.frequency.linearRampToValueAtTime(o.lock ? 5200 : 1100, e);
  b.type = 'sawtooth';
  b.frequency.setValueAtTime(o.lock ? 71 : 58, t);
  b.frequency.linearRampToValueAtTime(o.lock ? 50 : 63, e);
  bf.type = 'bandpass';
  bf.frequency.value = 900;
  bg.gain.value = 0.32;
  g.gain.setValueAtTime(0.0006, t);
  g.gain.exponentialRampToValueAtTime(v * (o.hard ? 1.5 : 1), t + (o.hard ? 0.004 : 0.05));
  if (dur > 0.2) g.gain.exponentialRampToValueAtTime(v, t + 0.12);
  g.gain.setValueAtTime(v, Math.max(t + 0.13, e - 0.14));
  g.gain.exponentialRampToValueAtTime(0.0006, e + 0.02);
  s.connect(hi).connect(g);
  b.connect(bf).connect(bg).connect(g);
  g.connect(snd.dry);
  for (const n of [s, b]) {
    n.start(t, ...(n === s ? [Math.random() * 2] : []));
    n.stop(e + 0.04);
  }
  if (o.lock) SOUNDS.close(X, snd.dry, e - 0.1);
  return {
    stop() {
      const n = X.currentTime;
      if (n > e) return;
      g.gain.cancelScheduledValues(n);
      g.gain.setTargetAtTime(0, n, 0.012);
    },
  };
}
function dryBus(snd) {
  const X = snd.x;
  if (!snd.dry) {
    const c = X.createDynamicsCompressor();
    c.threshold.value = -6;
    c.ratio.value = 12;
    c.attack.value = 0.001;
    (snd.dry = X.createGain()).connect(c).connect(X.exit);
  }
  snd.dry.gain.value = snd.vol * 0.9;
}
export function play(snd, name, arg, delay = 0) {
  if (!snd.on) return;
  const X = snd.x;
  dryBus(snd);
  SOUNDS[name](X, snd.dry, X.currentTime + 0.004 + delay, arg);
}
// shells on the way in: a falling whistle that ends at the first impact
export function whistle(snd, dur) {
  if (!snd.on || !snd.dry) return;
  const X = snd.x,
    t = X.currentTime,
    o = X.createOscillator(),
    g = X.createGain();
  o.frequency.setValueAtTime(1700, t);
  o.frequency.exponentialRampToValueAtTime(420, t + dur);
  g.gain.setValueAtTime(0.0005, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + dur * 0.85);
  g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(snd.dry);
  o.start(t);
  o.stop(t + dur + 0.02);
}
