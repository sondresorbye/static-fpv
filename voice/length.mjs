// How long a sound file lasts, in seconds, read from the file itself. mp3, wav and ogg (opus or vorbis).
const RATE = [44100, 48000, 32000],
  BIT = { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
function mp3(b) {
  let i = 0,
    t = 0;
  if (b.toString('latin1', 0, 3) === 'ID3') i = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
  while (i + 4 < b.length) {
    const v = (b[i + 1] >> 3) & 3, // 3: MPEG 1, 2: MPEG 2, 0: MPEG 2.5
      l = (b[i + 1] >> 1) & 3,
      br = b[i + 2] >> 4,
      sr = (b[i + 2] >> 2) & 3;
    if (b[i] !== 255 || b[i + 1] >> 5 !== 7 || v === 1 || l !== 1 || !br || br > 14 || sr > 2) {
      i++;
      continue;
    }
    const f = RATE[sr] >> (v === 3 ? 0 : v === 2 ? 1 : 2),
      n = v === 3 ? 1152 : 576,
      size = Math.floor(((n / 8) * BIT[v === 3 ? 3 : 2][br] * 1000) / f) + ((b[i + 2] >> 1) & 1);
    // the first frame may hold only a table of contents
    const info = b.toString('latin1', i, Math.min(b.length, i + 60));
    if (!/Xing|Info/.test(info)) t += n / f;
    i += size;
  }
  return t;
}
function wav(b) {
  let rate = 0;
  for (let i = 12; i + 8 <= b.length; ) {
    const k = b.toString('latin1', i, i + 4),
      n = b.readUInt32LE(i + 4);
    if (k === 'fmt ') rate = b.readUInt32LE(i + 16);
    if (k === 'data') return Math.min(n, b.length - i - 8) / rate;
    i += 8 + n + (n & 1);
  }
  return 0;
}
function ogg(b) {
  const i = b.lastIndexOf('OggS'),
    v = b.indexOf('\x01vorbis', 0, 'latin1'),
    end = Number(b.readBigInt64LE(i + 6)),
    o = b.indexOf('OpusHead');
  return o >= 0 ? (end - b.readUInt16LE(o + 10)) / 48000 : end / b.readUInt32LE(v + 12);
}
export function seconds(b) {
  const h = b.toString('latin1', 0, 4);
  return h === 'RIFF' ? wav(b) : h === 'OggS' ? ogg(b) : mp3(b);
}
