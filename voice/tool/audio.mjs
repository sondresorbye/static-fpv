// Sound work for generate.mjs: ffmpeg decodes and encodes, everything in between is plain arithmetic on 48 kHz mono samples.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
export const SR = 48000;
const db = (x) => 10 * Math.log10(x + 1e-12);

let bin;
export function ffmpeg() {
  if (bin) return bin;
  const list = [process.env.FFMPEG, 'ffmpeg', '/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'];
  try {
    list.push(createRequire(import.meta.url)('ffmpeg-static'));
  } catch {}
  for (const f of list) if (f && spawnSync(f, ['-version']).status === 0) return (bin = f);
  throw new Error('ffmpeg is missing. On a Mac: brew install ffmpeg, or in this folder: npm install ffmpeg-static');
}
const run = (args, input) => {
  const r = spawnSync(ffmpeg(), ['-v', 'error', '-nostdin', ...args].filter((a) => a !== '-nostdin' || !input), { input, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('ffmpeg: ' + String(r.stderr).trim().split('\n')[0]);
  return r.stdout;
};
export function decode(file) {
  const b = run(['-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-']);
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3)));
}
export function encode(x, file, { rate = 22050, kbps = 32, title = '' } = {}) {
  const b = Buffer.from(x.buffer, x.byteOffset, x.byteLength),
    tmp = file.replace(/\.mp3$/, '.part.mp3');
  run(['-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-af', 'alimiter=limit=0.8:level=disabled:attack=2:release=40', '-ar', String(rate), '-c:a', 'libmp3lame', '-b:a', kbps + 'k', '-map_metadata', '-1', ...(title ? ['-metadata', 'title=' + title] : ['-id3v2_version', '0']), tmp], b);
  fs.renameSync(tmp, file);
}
const biquad = (x, [b0, b1, b2, a1, a2]) => {
  const y = new Float32Array(x.length);
  let p = 0,
    q = 0,
    r = 0,
    s = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * p + b2 * q - a1 * r - a2 * s;
    q = p;
    p = x[i];
    s = r;
    r = y[i] = v;
  }
  return y;
};
const K1 = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
  K2 = [1, -2, 1, -1.99004745483398, 0.99007225036621];
// Loudness in LUFS (BS.1770). "Yes." is shorter than the standard's 0.4 s window, so short clips get a shorter window.
export function loudness(x) {
  const y = biquad(biquad(x, K1), K2),
    w = Math.round(SR * (x.length < SR * 0.8 ? 0.1 : 0.4)),
    e = [];
  for (let i = 0; i + w <= y.length; i += w >> 2) {
    let s = 0;
    for (let k = i; k < i + w; k++) s += y[k] * y[k];
    e.push(s / w);
  }
  const mean = (a) => a.reduce((p, c) => p + c, 0) / (a.length || 1),
    L = (v) => -0.691 + db(v),
    a = e.filter((v) => L(v) > -70);
  if (!a.length) return -99;
  const g = L(mean(a)) - 10;
  return L(mean(a.filter((v) => L(v) > g)));
}
// level of each 10 ms, in dB, without rumble
export function frames(x) {
  const w = SR / 100,
    out = [];
  let lp = 0;
  for (let i = 0; i + w <= x.length; i += w) {
    let s = 0;
    for (let k = i; k < i + w; k++) {
      lp += 0.0104 * (x[k] - lp); // about 80 Hz
      s += (x[k] - lp) ** 2;
    }
    out.push(db(s / w));
  }
  return out;
}
export function speech(x) {
  const f = frames(x),
    top = [...f].sort((a, b) => a - b)[Math.floor(f.length * 0.95)] ?? -99,
    th = Math.max(top - 38, -62),
    on = f.map((v) => v > th);
  let a = on.findIndex((v, i) => v && on[i + 1] && on[i + 2]),
    b = f.length - 1;
  while (b > 1 && !(on[b] && on[b - 1] && on[b - 2])) b--;
  if (a < 0 || top < -62) return { from: 0, to: 0, top, pause: 0 };
  let pause = 0;
  for (let i = a, n = 0; i <= b; i++) (n = on[i] ? 0 : n + 1), (pause = Math.max(pause, n));
  return { from: a * 0.01, to: (b + 1) * 0.01, top, pause: pause * 0.01 };
}
const cut = (x, from, to) => {
  const y = x.slice(Math.max(0, Math.round(from * SR)), Math.round(to * SR)),
    a = SR * 0.005,
    b = SR * 0.025;
  for (let i = 0; i < a && i < y.length; i++) y[i] *= i / a;
  for (let i = 0; i < b && i < y.length; i++) y[y.length - 1 - i] *= i / b;
  return y;
};
const gain = (x, d) => x.map((v) => v * 10 ** (d / 20));

// Raw take -> finished clip. Returns the measurements and a list of what looks wrong.
export function finish(raw, out, { from = 0, to = Infinity, text, lufs = -18, ...enc }) {
  const all = decode(raw),
    part = all.slice(Math.round(from * SR), Math.min(all.length, Math.round(Math.min(to, 1e6) * SR))),
    s = speech(part),
    bad = [];
  if (!s.to) return { sec: 0, bad: ['silent'] };
  let flat = 0;
  for (let i = 2; i < part.length; i++) if (Math.abs(part[i]) > 0.997 && Math.abs(part[i - 1]) > 0.997 && Math.abs(part[i - 2]) > 0.997) flat++;
  if (flat > 3) bad.push('clipped in the recording');
  const x = cut(part, s.from - 0.02, s.to + 0.06);
  let g = lufs - loudness(x),
    m;
  for (let i = 0; i < 2; i++) {
    encode(gain(x, g), out, enc);
    m = decode(out);
    const off = lufs - loudness(m);
    if (Math.abs(off) < 0.7) break;
    if (i === 0) g += off;
  }
  const L = loudness(m),
    peak = m.reduce((p, v) => Math.max(p, Math.abs(v)), 0),
    sec = s.to - s.from,
    // spoken letters per second. A one-word line has room for a breath, a long one does not
    n = text.replace(/\[[^\]]*\]/g, '').replace(/[^a-z0-9']/gi, '').length,
    slow = 0.9 + n / 6,
    fast = n / 26;
  if (sec > slow) bad.push(`slow: ${sec.toFixed(1)} s for ${n} letters`);
  if (sec < fast) bad.push(`too short: ${sec.toFixed(1)} s for ${n} letters`);
  if (Math.abs(L - lufs) > 1.5) bad.push(`loudness ${L.toFixed(1)}`);
  if (peak > 0.985) bad.push('peaks');
  if (s.pause > 0.9) bad.push(`pause of ${s.pause.toFixed(1)} s`);
  return { sec: +(x.length / SR).toFixed(2), lufs: +L.toFixed(1), peak: +(20 * Math.log10(peak)).toFixed(1), kb: +(fs.statSync(out).size / 1024).toFixed(1), rate: +(n / sec).toFixed(1), bad };
}
// The quietest moment between two times
export function quietest(f, a, b) {
  let best = 1e9,
    at = (a + b) / 2;
  for (let i = Math.max(0, Math.floor(a * 100) - 1); i <= Math.min(f.length - 1, Math.ceil(b * 100) + 1); i++) {
    const v = (f[i - 1] ?? f[i]) + f[i] * 2 + (f[i + 1] ?? f[i]) + Math.abs(i / 100 - (a + b) / 2);
    if (v < best) (best = v), (at = i / 100 + 0.005);
  }
  return at;
}
// The n longest pauses inside a recording, as times to cut at
export function pauses(x, n) {
  const f = frames(x),
    s = speech(x),
    th = Math.max(s.top - 34, -60),
    list = [];
  for (let i = Math.round(s.from * 100), a = -1; i <= s.to * 100; i++) {
    if (f[i] < th) a = a < 0 ? i : a;
    else if (a >= 0) list.push([i - a, (i + a) / 200]), (a = -1);
  }
  const p = list.sort((a, b) => b[0] - a[0]).slice(0, n);
  return p.length === n && (n === 0 || p[n - 1][0] >= 12) ? p.map((v) => v[1]).sort((a, b) => a - b) : null;
}
