// The field radio of the game (src/voice.js, rack() and play(), and the squelch in src/hitsound.js), worked out sample by sample, so that
// a scene can be mixed to a file that sounds the way it does in the game. If the radio in the game is changed, change it here too:
// radio_test.py plays both in Chrome and fails if they are not the same.
// The settings, the fading and the noise curves come from the game itself, so which version (A, B or C) is chosen in src/voice.js.
// node voice/tool/radio.mjs [set]     mixes the sample scene in all three versions: sample/radio-A.mp3, -B and -C. Free, needs the clips
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLIP, GAP, HOLD, LEAD, RADIO, RATE, VERSIONS, dial, placeOf, talk, weather } from '../../src/voice.js';
import { SR, decode, encode, loudness } from './audio.mjs';
const VOL = 0.6 * 1.5, // the volume the game starts with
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
// WaveShaperNode with oversample 4x: the bend is worked out at four times the rate, so that what it adds above hearing does not
// fold back as whistling. Chrome's own filters are 192 samples late in all
const WAIT = 192,
  TAPS = 32, // on each side
  SINC = [0, 1, 2, 3].map((p) =>
    Float64Array.from({ length: 2 * TAPS }, (_, i) => {
      const t = i - TAPS + 1 - p / 4;
      return Math.abs(t) >= TAPS ? 0 : (t ? Math.sin(Math.PI * t) / (Math.PI * t) : 1) * (0.42 + 0.5 * Math.cos((Math.PI * t) / TAPS) + 0.08 * Math.cos((TAU * t) / TAPS));
    }),
  );
const bend = (v) => {
  const p = Math.min(1, Math.max(0, (v + 1) / 2)) * (CLIP.length - 1),
    i = Math.min(CLIP.length - 2, Math.floor(p));
  return CLIP[i] + (CLIP[i + 1] - CLIP[i]) * (p - i);
};
export function clip(x) {
  const up = new Float32Array(x.length * 4),
    y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++)
    for (let p = 0; p < 4; p++) {
      let s = 0;
      for (let k = 0; k < 2 * TAPS; k++) s += (x[i + k - TAPS + 1] || 0) * SINC[p][k];
      up[i * 4 + p] = bend(s);
    }
  for (let i = WAIT; i < x.length; i++) {
    const m = (i - WAIT) * 4;
    let s = 0;
    for (let k = 1 - 4 * TAPS; k < 4 * TAPS; k++) s += (up[m + k] || 0) * SINC[(k + 4 * TAPS) % 4 && 4 - ((k + 4 * TAPS) % 4)][TAPS - 1 + Math.ceil(k / 4)];
    y[i] = s / 4;
  }
  return y;
}
const eq = (x, list) => list.reduce((v, a) => filter(v, ...a), x);
// A curve of RATE points a second, as setValueCurveAtTime reads it
const at = (c, i) => {
  const p = Math.min(c.length - 1, (i / SR) * RATE),
    k = Math.min(c.length - 2, Math.floor(p));
  return c[k] + (c[k + 1] - c[k]) * (p - k);
};
// One message, from the key goes down until the squelch has shut: Voice.play() and wire() in the game, before the volume and the limiter.
// clips: samples of each part. noise(n, where): n samples between -1 and 1 of a long noise, 'bed' or 'squelch'. rnd: from 0 to 1.
// only: 'voice' or 'noise', to measure them apart
export function transmit(clips, { q, place, rnd, noise, only }) {
  const D = dial(q, place),
    parts = [];
  let end = LEAD;
  for (const x of clips) {
    parts.push({ at: end, x, sr: SR });
    end += x.length / SR + GAP;
  }
  end += HOLD - GAP;
  const W = weather(talk(parts, end), q, rnd),
    sec = (W.hiss.length - 1) / RATE,
    on = Math.round(sec * SR),
    n = on + Math.round(0.4 * SR),
    x = new Float32Array(n),
    hum = noise(on, 'bed');
  for (const p of parts) x.set(p.x, Math.round(p.at * SR));
  let v = eq(x, [['highpass', D.low, -5.3], ['highpass', D.low, 2.3], ['peaking', 1700, 0.7, 7], ['lowpass', 3000, 0]]);
  for (let i = 0; i < on; i++) v[i] += hum[i] * D.air;
  v = clip(compress(v, { threshold: -42, knee: 10, ratio: 12, attack: 0.002, release: 0.09 }).map((s) => s * D.drive));
  for (let i = 0; i < n; i++) v[i] *= at(W.voice, i);
  const mix = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i - at(W.late, i) * SR,
      k = Math.floor(p),
      a = v[k] || 0;
    if (only !== 'noise') mix[i] = v[i] + D.echo * (a + ((v[k + 1] || 0) - a) * (p - k));
    if (only !== 'voice' && i < on) mix[i] += hum[i] * at(W.hiss, i);
  }
  if (!only) {
    const key = new Float32Array(n);
    squelch(key, 'open', 0, noise);
    squelch(key, 'close', sec, noise);
    for (let i = 0; i < n; i++) mix[i] += key[i] * D.key;
  }
  const y = eq(mix.map((v) => v * D.level), [['highpass', D.low, -5.3], ['highpass', D.low, 2.3], ['lowpass', 2700, -5.7], ['lowpass', 2700, -3], ['lowpass', 2700, 5.7], ['peaking', 1400, 1, 5]]);
  return { y, sec, drops: W.drops };
}
// The volume and the limiter all messages share: rack() in the game. A sound in the middle is 3 dB lower in each ear
export const speaker = (x) => compress(x.map((v) => v * VOL * Math.SQRT1_2), { threshold: -5, ratio: 14, attack: 0.001 }).map((v) => v * 0.8);
// The squelch, as open and close in src/hitsound.js
export function squelch(out, name, from, noise) {
  const add = (t, x, level) => {
      const a = Math.round((from + t) * SR);
      for (let i = 0; i < x.length && a + i < out.length; i++) out[a + i] += x[i] * level(i / SR);
    },
    len = (dur) => Math.round((dur + 0.01) * SR),
    fall = (vol, dur) => (t) => (t < dur ? vol * (0.0006 / vol) ** (t / dur) : 0.0006),
    puff = (t, dur, vol, f, q) => add(t, filter(noise(len(dur), 'squelch'), 'bandpass', f, q), fall(vol, dur)),
    rush = (t, dur, vol) => add(t, filter(filter(noise(len(dur), 'squelch'), 'highpass', 450, 0.7), 'lowpass', 2600, 0.7), (s) => vol * Math.max(0, Math.min(1, s / 0.002, (dur - s) / 0.002))),
    tick = (t, dur, vol, f) => {
      // OscillatorNode: a triangle
      const x = Float32Array.from({ length: Math.round(dur * SR) }, (_, i) => (8 / Math.PI ** 2) * [1, 3, 5, 7, 9, 11, 13, 15].reduce((s, k, j) => s + ((-1) ** j * Math.sin((k * TAU * f * i) / SR)) / (k * k), 0));
      add(t, x, fall(vol, dur));
    };
  if (name === 'open') {
    puff(0, 0.012, 0.9, 1900, 0.8);
    tick(0, 0.02, 0.35, 720);
    rush(0.02, 0.07, 0.42);
  } else {
    tick(0, 0.018, 0.3, 560);
    rush(0.006, 0.17, 0.5);
    puff(0.178, 0.012, 0.7, 1500, 0.8);
  }
}
// the same noise each time, so that the same clips give the same file
function dice(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// clips: [{file, gap, id}], gap: seconds of quiet before it. Between the messages the channel is shut and there is no sound, as in the game
export function scene(clips, out, title, rough = RADIO) {
  const R = dice(7),
    bed = Float32Array.from({ length: SR * 3 }, () => R() * 2 - 1),
    noise = (n) => {
      const a = Math.floor(R() * bed.length);
      return Float32Array.from({ length: n }, (_, i) => bed[(a + i) % bed.length]);
    },
    when = [];
  let t = 0;
  for (const c of clips) {
    const place = placeOf(c.id || path.basename(c.file).replace(/\.[^.]+\.mp3$/, '')),
      q = Math.min(1, Math.max(0, rough + place.rough)),
      m = transmit([decode(c.file)], { q, place, rnd: R, noise });
    t += c.gap;
    when.push({ ...m, at: t, end: t + m.sec, id: c.id, q });
    t += m.sec;
  }
  const x = new Float32Array(Math.round((t + 0.8) * SR));
  for (const { y, at } of when) for (let i = 0, a = Math.round(at * SR); i < y.length && a + i < x.length; i++) x[a + i] += y[i];
  const y = speaker(x);
  let g = lin(-17 - loudness(y)),
    m;
  for (let i = 0; i < 2; i++) {
    encode(y.map((v) => v * g), out, { rate: 44100, kbps: 128, title });
    m = decode(out);
    g *= lin(-17 - loudness(m)); // the encoder's limiter takes a little
  }
  return { sec: m.length / SR, lufs: loudness(m), game: loudness(y), when };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = path.dirname(process.argv[1]),
    set = process.argv[2] || 'default',
    S = JSON.parse(fs.readFileSync(path.join(dir, 'sample.json'), 'utf8')),
    clips = S.scene.map(([gap, id]) => ({ gap, id, file: path.join(dir, 'sample', `${id}.${set}.mp3`) }));
  for (const [name, rough] of Object.entries(VERSIONS)) {
    const out = path.join(dir, 'sample', `radio-${name}.mp3`),
      m = scene(clips, out, `${S.title}. Radio ${name}`, rough),
      holes = m.when.flatMap((w) => w.drops.map((d) => d[1] * 1000));
    console.log(`${path.relative(process.cwd(), out)}  roughness ${rough}, ${m.sec.toFixed(1)} s, ${m.lufs.toFixed(1)} LUFS, ${holes.length} dropouts of ${Math.min(...holes).toFixed(0)} to ${Math.max(...holes).toFixed(0)} ms${rough === RADIO ? '. This one is in the game' : ''}`);
  }
}
