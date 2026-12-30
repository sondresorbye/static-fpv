// How a recorded flight is written down. The same file writes in the game and reads in test/replay.mjs and test/analyse.mjs.
// A flight is a row of pictures (steps of the game). Each one: a byte that says what follows, then only what is new since the last one:
//   1 the length of the step in microseconds   2 the sticks   4 the buttons   8 ms the picture really took, if it was cut   16 notes
// Notes are JSON: ['k', code] key down, ['u', code] key up, ['m'] mouse, ['b'] window left, ['a', what, ...] something chosen on a page,
// ['c', sum, seconds, x, y, z, ...] check sum and place, ['e', what, ...] an event. replay.js does what they say, all but c and e.
export const FORMAT = 1,
  FULL = 32767;
const zig = (v) => (v < 0 ? -v * 2 - 1 : v * 2),
  zag = (v) => (v % 2 ? -(v + 1) / 2 : v / 2),
  enc = new TextEncoder(),
  dec = new TextDecoder();
export class Writer {
  constructor() {
    this.b = new Uint8Array(1 << 14);
    this.n = 0;
    this.last = { dt: 0, axes: [], buttons: 0 };
  }
  byte(v) {
    if (this.n === this.b.length) {
      const b = new Uint8Array(this.n * 2);
      b.set(this.b);
      this.b = b;
    }
    this.b[this.n++] = v;
  }
  int(v) {
    while (v > 127) {
      this.byte((v % 128) | 128);
      v = Math.floor(v / 128);
    }
    this.byte(v);
  }
  // us: whole microseconds. axes: whole numbers up to FULL. buttons: bits. raw: ms, only when the picture took longer than the step
  frame(us, axes, buttons, raw, notes) {
    const L = this.last;
    let mask = 0;
    for (let i = 0; i < axes.length && i < 16; i++) if (axes[i] !== (L.axes[i] || 0)) mask |= 1 << i;
    this.byte((us !== L.dt ? 1 : 0) | (mask ? 2 : 0) | (buttons !== L.buttons ? 4 : 0) | (raw ? 8 : 0) | (notes.length ? 16 : 0));
    if (us !== L.dt) this.int(zig(us - L.dt)), (L.dt = us);
    if (mask) {
      this.int(mask);
      for (let i = 0; i < axes.length && i < 16; i++)
        if (mask & (1 << i)) {
          this.int(zig(axes[i] - (L.axes[i] || 0)));
          L.axes[i] = axes[i];
        }
    }
    if (buttons !== L.buttons) this.int((L.buttons = buttons));
    if (raw) this.int(raw);
    if (notes.length) {
      const t = enc.encode(JSON.stringify(notes));
      this.int(t.length);
      for (const c of t) this.byte(c);
    }
  }
  // what has been written since the last time
  take() {
    const b = this.b.slice(0, this.n);
    this.n = 0;
    return b;
  }
}
// all pictures of a flight, one by one: { us, axes, buttons, raw, notes }. axes is the same list every time. Stops where the bytes end,
// also in the middle of one, as when the page was closed
export function* frames(b) {
  let i = 0;
  const axes = [],
    int = () => {
      let v = 0,
        k = 1,
        c;
      do {
        if (i >= b.length) throw 0;
        c = b[i++];
        v += (c & 127) * k;
        k *= 128;
      } while (c & 128);
      return v;
    };
  let us = 0,
    buttons = 0;
  try {
    while (i < b.length) {
      const f = b[i++];
      let raw = 0,
        notes = [];
      if (f & 1) us += zag(int());
      if (f & 2) {
        const m = int();
        for (let k = 0; k < 16; k++) if (m & (1 << k)) axes[k] = (axes[k] || 0) + zag(int());
      }
      if (f & 4) buttons = int();
      if (f & 8) raw = int();
      if (f & 16) {
        const n = int();
        if (i + n > b.length) return;
        notes = JSON.parse(dec.decode(b.subarray(i, i + n)));
        i += n;
      }
      yield { us, axes, buttons, raw, notes };
    }
  } catch (e) {
    if (e !== 0) throw e;
  }
}

// ---- files ----
// "STATICREC1", four bytes with the length of the index, the index as JSON, then the pieces. The index: [{ ...meta, parts: [bytes, ...] }].
// The first piece of a flight is what it starts from, as JSON, the others are pictures. All of them are packed (deflate-raw).
const MAGIC = 'STATICREC1',
  pipe = async (b, S) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer());
export const pack = (b) => pipe(b, new CompressionStream('deflate-raw')),
  unpack = (b) => pipe(b, new DecompressionStream('deflate-raw')),
  json = (o) => enc.encode(JSON.stringify(o));
// l: [{ meta, parts: [Uint8Array, ...] }]. Gives a list of pieces for a Blob
export function file(l) {
  const x = json(l.map((f) => ({ ...f.meta, parts: f.parts.map((p) => p.length) }))),
    n = new Uint8Array(4);
  new DataView(n.buffer).setUint32(0, x.length, true);
  return [enc.encode(MAGIC), n, x, ...l.flatMap((f) => f.parts)];
}
// gives [{ meta, start, bytes }]
export async function read(b) {
  if (dec.decode(b.subarray(0, 10)) !== MAGIC) throw new Error('This is not a recording from the game.');
  const n = new DataView(b.buffer, b.byteOffset).getUint32(10, true),
    out = [];
  let at = 14 + n;
  for (const { parts, ...meta } of JSON.parse(dec.decode(b.subarray(14, at)))) {
    const l = [];
    for (const p of parts) l.push(await unpack(b.subarray(at, (at += p))));
    const bytes = new Uint8Array(l.slice(1).reduce((a, p) => a + p.length, 0));
    let k = 0;
    for (const p of l.slice(1)) bytes.set(p, k), (k += p.length);
    out.push({ meta, start: JSON.parse(dec.decode(l[0])), bytes });
  }
  return out;
}
