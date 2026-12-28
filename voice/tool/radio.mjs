// The field radio of the game (src/voice.js, rack() and play(), and the squelch in src/hitsound.js), worked out sample by sample, so that
// a scene can be mixed to a file that sounds the way it does in the game. If the radio in the game is changed, change it here too:
// radio_test.py plays both in Chrome and fails if they are not the same.
import { SR, decode, encode, loudness } from './audio.mjs';
export const LEAD = 0.07, // as in src/voice.js: the squelch opens first
  HISS = 0.011, // while somebody talks
  BED = 0.004, // between the lines. The game is silent there
  VOL = 0.6 * 1.5, // the volume the game starts with
  TAU = 2 * Math.PI;
const lin = (d) => 10 ** (d / 20),
  dB = (v) => 20 * Math.log10(v);
// BiquadFilterNode. For highpass and lowpass the Web Audio Q is in dB
export function filter(x, type, f, q, g = 0) {
  const w = (TAU * f) / SR,
    c = Math.cos(w),
    A = 10 ** (g / 40),
    al = Math.sin(w) / (2 * (type === 'highpass' || type === 'lowpass' ? lin(q) : q)),
    [b0, b1, b2, a0, a1, a2] = {
      highpass: [(1 + c) / 2, -1 - c, (1 + c) / 2, 1 + al, -2 * c, 1 - al],
      lowpass: [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al],
      bandpass: [al, 0, -al, 1 + al, -2 * c, 1 - al],
      peaking: [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A],
    }[type],
    y = new Float32Array(x.length);
  for (let i = 0, p = 0, r = 0, s = 0, t = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * p + b2 * r - a1 * s - a2 * t) / a0;
    r = p;
    p = x[i];
    t = s;
    s = y[i] = v;
  }
  return y;
}
// DynamicsCompressorNode the way Chrome does it: soft knee of 30 dB, 6 ms of looking ahead, and the level lifted afterwards
export function compress(x, { threshold, ratio, attack, release = 0.25, knee = 30 }) {
  const lt = lin(threshold),
    end = lin(threshold + knee),
    bent = (v, k) => (v < lt ? v : lt + (1 - Math.exp(-k * (v - lt))) / k),
    slope = (k) => (dB(bent(end * 1.001, k)) - dB(bent(end, k))) / (dB(end * 1.001) - dB(end));
  let lo = 0.1,
    hi = 10000,
    k = 5;
  for (let i = 0; i < 15; i++) slope(k) < 1 / ratio ? (hi = k) : (lo = k), (k = Math.sqrt(lo * hi));
  const top = dB(bent(end, k)),
    curve = (v) => (v < end ? bent(v, k) : lin(top + (dB(v) - threshold - knee) / ratio)),
    lift = (1 / curve(1)) ** 0.6,
    af = Math.max(0.001, attack) * SR,
    rf = release * SR,
    [y1, y2, y3, y4] = [0.09, 0.16, 0.42, 0.98].map((z) => z * rf),
    poly = [y1, -1.5788320352845888 * y1 + 2.3305837032074286 * y2 - 0.9141194204840429 * y3 + 0.1623677525612032 * y4, 0.5334142869106424 * y1 - 1.272736789213631 * y2 + 0.9258856042207512 * y3 - 0.18656310191776226 * y4, 0.08783463138207234 * y1 - 0.1694162967925622 * y2 + 0.08588057951595272 * y3 - 0.00429891410546283 * y4, -0.042416883008123074 * y1 + 0.1115693827987602 * y2 - 0.09764676325265872 * y3 + 0.028494263462021576 * y4],
    ahead = Math.round(0.006 * SR),
    y = new Float32Array(x.length);
  let seen = 0,
    gain = 1,
    worst = -1;
  for (let n = 0; n < x.length; n += 32) {
    const want = Math.asin(Math.min(1, seen)) / (Math.PI / 2),
      up = want > gain,
      diff = want > 0 ? dB(gain / want) : 0;
    let rate;
    if (up) {
      worst = -1;
      const v = 0.25 * (Math.min(0, Math.max(-12, diff)) + 12);
      rate = lin(5 / poly.reduce((s, p, i) => s + p * v ** i, 0));
    } else {
      worst = Math.max(worst, diff);
      rate = 1 - (0.25 / Math.max(0.5, worst)) ** (1 / af);
    }
    for (let i = n; i < Math.min(n + 32, x.length); i++) {
      const a = Math.abs(x[i]),
        t = a <= 0.0001 ? 1 : curve(a) / a;
      seen = Math.min(1, seen + (t - seen) * (t > seen ? lin(Math.max(2, -dB(t)) / (0.0025 * SR)) - 1 : 1));
      gain = up ? Math.min(1, gain * rate) : gain + (want - gain) * rate;
      if (gain < 1e-5) gain = 1e-5;
      y[i] = (x[i - ahead] || 0) * lift * Math.sin((Math.PI / 2) * gain);
    }
  }
  return y;
}
const BEND = Float32Array.from({ length: 513 }, (_, i) => Math.tanh(((i - 256) / 256) * 2.6) / Math.tanh(2.6));
const bend = (x) =>
  x.map((v) => {
    const p = Math.min(512, Math.max(0, (v + 1) * 256)),
      i = Math.min(511, Math.floor(p));
    return BEND[i] + (BEND[i + 1] - BEND[i]) * (p - i);
  });
// voice: everything that is said, dry. extra: hiss and clicks, which do not go through the narrow band
export function radio(voice, extra) {
  let x = filter(filter(voice, 'highpass', 330, 0.8), 'highpass', 300, 0.6);
  x = bend(compress(x, { threshold: -26, ratio: 4, attack: 0.004, release: 0.12 }).map((v) => v * 1.6));
  x = filter(filter(x, 'highpass', 330, 0.8), 'highpass', 300, 0.6); // the distortion makes the bass anew
  x = filter(filter(filter(x, 'peaking', 1750, 0.9, 5), 'lowpass', 3300, 0.8), 'lowpass', 3600, 0.6);
  return compress(x.map((v, i) => (v + (extra?.[i] || 0)) * VOL), { threshold: -5, ratio: 14, attack: 0.001 });
}
// The squelch, as open and close in src/hitsound.js. noise(n) gives n samples between -1 and 1
export function squelch(extra, name, at, noise) {
  const puff = (from, dur, vol, type, f, q = 0.7) => {
    const b = filter(noise(Math.round(dur * SR)), type, f, q),
      a = Math.round((at + from) * SR);
    for (let i = 0; i < b.length; i++) extra[a + i] += b[i] * vol * (0.0006 / vol) ** (i / b.length);
  };
  if (name === 'open') {
    puff(0, 0.014, 0.16, 'highpass', 2600);
    puff(0.016, 0.085, 0.11, 'bandpass', 1900, 0.9);
  } else {
    puff(0, 0.11, 0.12, 'bandpass', 1500, 0.8);
    puff(0.1, 0.012, 0.13, 'highpass', 2600);
  }
}
// the same noise each time, so that the same clips give the same file
function rnd(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 2147483648) - 1;
  };
}
// clips: [{file, gap}], gap: seconds of quiet before it
export function scene(clips, out, title) {
  const R = rnd(7);
  let t = 0;
  const when = clips.map((c) => {
      const x = decode(c.file),
        at = (t += c.gap);
      t += LEAD + x.length / SR + 0.09;
      return { x, at, end: t };
    }),
    n = Math.round((t + 1.2) * SR),
    voice = new Float32Array(n),
    level = new Float32Array(n).fill(BED),
    extra = filter(Float32Array.from({ length: n }, R), 'bandpass', 1700, 0.5),
    noise = (length) => Float32Array.from({ length }, R);
  for (const { at, end } of when) level.fill(HISS, Math.round(at * SR), Math.round(end * SR));
  let h = 0; // fades in at the start and out at the end
  for (let i = 0; i < n; i++) {
    h += ((i > n - SR * 0.5 ? 0 : level[i]) - h) / (SR * (i < SR ? 0.15 : 0.012));
    extra[i] *= h;
  }
  for (const { x, at, end } of when) {
    voice.set(x, Math.round((at + LEAD) * SR));
    squelch(extra, 'open', at, noise);
    squelch(extra, 'close', end - 0.05, noise);
  }
  const y = radio(voice, extra),
    g = lin(-17 - loudness(y));
  encode(y.map((v) => v * g), out, { rate: 44100, kbps: 128, title });
  const m = decode(out);
  return { sec: m.length / SR, lufs: loudness(m), when };
}
