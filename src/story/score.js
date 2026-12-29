// The music of the opening. play(name) starts a cue now, stop() lets go of everything within a tenth of a second.
// These cues are a sketch, until the ones from play/music are here: the same names and lengths, so that only this file has to change.
//   map 20 s, night 26 s, hit, pickup 20 s
const D = 36.708; // the lowest D. The five notes of the theme: D A Bb Eb D
const N = { D: 1, A: 1.4983, Bb: 1.5874, Eb: 1.0595 };
export class Score {
  constructor(G) {
    this.G = G;
  }
  get x() {
    return this.G.snd.on ? this.G.snd.x : null;
  }
  open() {
    const X = this.x;
    if (!X) return null;
    if (!this.out) {
      const l = X.createDynamicsCompressor();
      l.threshold.value = -16;
      this.end = l;
      l.connect(X.destination);
      const v = (this.G.set.music ?? 55) / 100;
      this.vol = v * v * 1.5 * this.G.snd.vol;
    }
    const g = (this.out = X.createGain());
    g.gain.value = this.vol;
    g.connect(this.end);
    return X;
  }
  stop(s = 0.03) {
    if (!this.out || !this.x) return;
    this.out.gain.cancelScheduledValues(this.x.currentTime);
    this.out.gain.setTargetAtTime(0, this.x.currentTime, s);
    const o = this.out;
    setTimeout(() => o.disconnect(), 4000);
    this.live && this.live.forEach((k) => k.stop(this.x.currentTime + s * 8));
    this.live = [];
  }
  play(name) {
    this.stop(0.2);
    if (this.open()) this.live = this.live || [];
    if (this.x) this[name](this.x.currentTime + 0.01);
  }
  // one tone. env: [[seconds, strength], ...]. f: Hz, or [[seconds, Hz], ...]
  tone(at, f, env, o = {}) {
    const X = this.x,
      a = X.createOscillator(),
      g = X.createGain(),
      q = X.createBiquadFilter(),
      F = Array.isArray(f) ? f : [[0, f]],
      last = env[env.length - 1][0];
    a.type = o.type || 'sine';
    a.detune.value = o.off || 0;
    a.frequency.setValueAtTime(F[0][1], at);
    for (const [t, h] of F.slice(1)) a.frequency.exponentialRampToValueAtTime(h, at + t);
    q.type = 'lowpass';
    q.frequency.value = o.cut || 9000;
    if (o.cut2) q.frequency.exponentialRampToValueAtTime(o.cut2, at + last);
    g.gain.setValueAtTime(0, at);
    for (const [t, v] of env) g.gain.linearRampToValueAtTime(v, at + t);
    a.connect(q).connect(g).connect(this.out);
    a.start(at);
    a.stop(at + last + 0.05);
    this.live.push(a);
  }
  noise(at, env, f0, f1, type = 'lowpass') {
    const X = this.x,
      s = X.createBufferSource(),
      q = X.createBiquadFilter(),
      g = X.createGain(),
      last = env[env.length - 1][0];
    s.buffer = this.G.snd.nb;
    s.loop = true;
    q.type = type;
    q.frequency.setValueAtTime(f0, at);
    q.frequency.exponentialRampToValueAtTime(f1, at + last);
    g.gain.setValueAtTime(0, at);
    for (const [t, v] of env) g.gain.linearRampToValueAtTime(v, at + t);
    s.connect(q).connect(g).connect(this.out);
    s.start(at);
    s.stop(at + last + 0.05);
    this.live.push(s);
  }
  // a stroke far down, like a door in the next house
  low(at, k = 1) {
    this.tone(at, [[0, 82], [0.22, 37]], [[0.006, 0.9 * k], [0.9, 0]]);
    this.noise(at, [[0.004, 0.25 * k], [0.25, 0]], 500, 90);
  }
  map(at) {
    this.noise(at, [[3, 0.05], [18, 0.05], [20, 0]], 320, 260);
    this.tone(at, D * 2, [[6, 0.03], [17, 0.09], [20, 0.02]], { type: 'triangle', cut: 200 });
    // Morse, far away: S T A T I C
    let t = 1.2;
    for (const c of ['...', '-', '.-', '-', '..', '-.-.']) {
      for (const s of c) {
        const l = s === '-' ? 0.27 : 0.09;
        this.tone(at + t, 587.3, [[0.006, 0.03], [l, 0.03], [l + 0.008, 0]]);
        t += l + 0.09;
      }
      t += 0.24;
    }
  }
  night(at) {
    // the bed, and strokes that come closer to each other
    for (const [r, v, d] of [[N.D, 0.3, -6], [N.D, 0.3, 7], [N.A, 0.13, 3]]) this.tone(at, D * r, [[2, v * 0.5], [12, v], [13, v * 0.16], [17, v * 0.2], [21, v * 0.7], [23.5, v * 1.5], [26, v * 1.5]], { type: 'sawtooth', off: d, cut: 130, cut2: 520 });
    for (let t = 0.2, g = 1.55; t < 12.6; t += g, g *= 0.93) this.low(at + t, 0.45 + t * 0.03);
    this.noise(at, [[10, 0.03], [12, 0.12], [12.2, 0.02]], 400, 5200, 'bandpass');
    // The low note that is no note: from here on it is a motor, and the high one comes nearer with it
    for (const o of [-9, 8]) this.tone(at + 13, [[0, 73.4], [5, 77.8], [9, 110], [10.2, 164]], [[1.5, 0.07], [6, 0.12], [9.4, 0.24], [10.4, 0.05], [11.4, 0]], { type: 'sawtooth', off: o, cut: 420, cut2: 1500 });
    for (const o of [-7, 6]) this.tone(at + 13, [[0, 1174.7], [8, 1244.5], [11.5, 1318.5]], [[4, 0.012], [8, 0.04], [11, 0.12], [11.5, 0.12], [11.6, 0]], { off: o });
    for (const [t, k] of [[13.4, 0.5], [16.3, 0.7], [18.4, 0.55], [20.3, 0.8], [21.3, 0.9], [21.9, 1]]) this.low(at + t, k);
  }
  hit(at) {
    this.tone(at, [[0, 110], [0.12, 41], [3.2, 34]], [[0.004, 1.3], [0.5, 0.85], [4.2, 0]]);
    this.noise(at, [[0.003, 0.8], [0.09, 0.3], [2.6, 0]], 2600, 70);
    for (const [r, o] of [[N.D * 2, -5], [N.D * 2, 6], [N.A * 2, 0], [N.D * 4, 3]]) this.tone(at, D * r, [[0.01, 0.17], [1, 0.12], [4.4, 0]], { type: 'sawtooth', off: o, cut: 900, cut2: 120 });
  }
  pickup(at) {
    for (const o of [-6, 6]) this.tone(at, D * 2, [[3, 0.1], [9, 0.09], [12, 0]], { type: 'sawtooth', off: o, cut: 260 });
    [['D', 0], ['A', 1.5], ['Bb', 3.2], ['Eb', 5.1], ['D', 7.2]].forEach(([n, t]) => {
      for (const [k, v] of [[8, 0.12], [16, 0.03]]) this.tone(at + 1 + t, D * N[n] * k, [[0.02, v], [0.5, v * 0.55], [2.6, 0]], { type: 'triangle', cut: 1500 });
    });
  }
}
