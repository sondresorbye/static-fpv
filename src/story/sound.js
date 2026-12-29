// What you hear before you see it: engines and tracks with a direction, shouts, wind, birds, steel that gives way,
// and a very sparse bed of low tones. All of it is made here. Goes through the game's own volume, the bed also through "Musikk".
import { clamp } from '../util.js';
const R = Math.random,
  rr = (a, b) => a + R() * (b - a);
// f: how fast it fires when idling and at full speed (Hz). low: how dark. track: rattle and squeal. v: loudness.
const ENG = {
  truck: { f: [27, 62], v: 0.8, low: 900 },
  flatbed: { f: [27, 62], v: 0.8, low: 900 },
  lorry: { f: [26, 60], v: 0.85, low: 900 },
  bus: { f: [23, 58], v: 1.25, low: 1000 },
  uaz: { f: [38, 96], v: 0.62, low: 1400 },
  pickup: { f: [40, 104], v: 0.62, low: 1500 },
  moto: { f: [34, 168], v: 0.62, low: 2300 },
  ifv: { f: [24, 50], v: 1, low: 700, track: 0.8 },
  tank: { f: [19, 41], v: 1.35, low: 520, track: 1.2 },
};
const BED = {
  // gains: root, fifth, octave, second (the uneasy one), warm, air. cut: how bright. beat: seconds between low beats, 0 none
  off: { g: [0, 0, 0, 0, 0, 0], cut: 200, beat: 0, in: 1.5 },
  low: { g: [0.5, 0.18, 0, 0, 0, 0.05], cut: 170, beat: 0, in: 4 },
  tense: { g: [0.5, 0.2, 0.1, 0.1, 0, 0.09], cut: 260, beat: 0, in: 3 },
  pulse: { g: [0.55, 0.26, 0.14, 0.05, 0, 0.06], cut: 330, beat: 1.5, in: 2 },
  rise: { g: [0.62, 0.32, 0.24, 0.2, 0, 0.16], cut: 620, beat: 0.75, in: 5 },
  hush: { g: [0, 0, 0, 0, 0, 0], cut: 160, beat: 0, in: 0.35 },
  dawn: { g: [0.26, 0.28, 0.16, 0, 0.42, 0.05], cut: 780, beat: 0, in: 7 },
};
const NOTES = [36.7, 55, 73.4, 77.8, 146.8, 587];
export class StorySound {
  constructor(G) {
    this.G = G;
    this.s = G.snd;
    this.src = new Map(); // engine sounds by vehicle
    this.want = 'off';
    this.birds = 0;
    this.wind = 0;
    this.rain = 0;
    this.muffle = 0; // 0 clear air, 1 thick fog
  }
  get on() {
    return this.s.on;
  }
  build() {
    if (this.X || !this.on) return !!this.X;
    const X = (this.X = this.s.x),
      out = (this.out = X.createGain());
    out.connect(this.s.m);
    // a short room for shouts and steel, made from noise that dies out
    const len = (X.sampleRate * 1.6) | 0,
      ir = X.createBuffer(2, len, X.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 900 ? 0.2 : 1);
    }
    const cv = (this.far = X.createConvolver());
    cv.buffer = ir;
    const cg = X.createGain();
    cg.gain.value = 0.32;
    cv.connect(cg).connect(out);
    // wind
    const n = X.createBufferSource();
    n.buffer = this.s.nb;
    n.loop = true;
    const f = X.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 340;
    f.Q.value = 0.7;
    this.wg = X.createGain();
    this.wg.gain.value = 0;
    this.wf = f;
    n.connect(f).connect(this.wg).connect(out);
    // rain: the drops far away are a hiss, those on the frame are close and lower
    const rh = X.createBiquadFilter(),
      rl = X.createBiquadFilter();
    rh.type = 'highpass';
    rh.frequency.value = 2600;
    rl.type = 'bandpass';
    rl.frequency.value = 900;
    rl.Q.value = 0.5;
    this.rg = X.createGain();
    this.rg.gain.value = 0;
    const rq = X.createGain();
    rq.gain.value = 0.5;
    n.connect(rh).connect(this.rg);
    n.connect(rl).connect(rq).connect(this.rg);
    this.rg.connect(out);
    n.start();
    // the bed
    const M = (this.mus = X.createGain());
    M.gain.value = 0;
    const lim = X.createDynamicsCompressor();
    lim.threshold.value = -20;
    M.connect(lim).connect(X.destination);
    const lp = (this.mlp = X.createBiquadFilter());
    lp.type = 'lowpass';
    lp.frequency.value = 200;
    lp.Q.value = 0.9;
    lp.connect(M);
    const lfo = X.createOscillator(),
      lg = X.createGain();
    lfo.frequency.value = 0.07;
    lg.gain.value = 40;
    lfo.connect(lg).connect(lp.frequency);
    lfo.start();
    this.bed = NOTES.map((h, i) => {
      const g = X.createGain();
      g.gain.value = 0;
      for (const d of [-1, 1]) {
        const o = X.createOscillator();
        o.type = i > 3 ? 'triangle' : 'sawtooth';
        o.frequency.value = h;
        o.detune.value = d * (i === 5 ? 9 : 5 + i);
        o.connect(g);
        o.start();
      }
      if (i === 5) {
        // the high one trembles, and stays out of the low pass
        const t = X.createOscillator(),
          tg = X.createGain(),
          q = X.createGain();
        t.frequency.value = 5.3;
        tg.gain.value = 0.35;
        q.gain.value = 0.12;
        t.connect(tg).connect(q.gain);
        t.start();
        g.connect(q).connect(M);
      } else g.connect(lp);
      return g;
    });
    this.level();
    return true;
  }
  level() {
    if (!this.X) return;
    const v = (this.G.set.music ?? 55) / 100;
    this.mus.gain.setTargetAtTime(this.quiet ? 0 : v * v * 0.7 * this.s.vol, this.X.currentTime, 0.1);
  }
  // off low tense pulse rise hush dawn
  music(k) {
    this.want = k;
    const b = BED[k];
    this.beat = b.beat;
    if (!this.build()) return;
    const t = this.X.currentTime,
      c = b.in / 3;
    b.g.forEach((v, i) => this.bed[i].gain.setTargetAtTime(v * 0.5, t, c));
    this.mlp.frequency.setTargetAtTime(b.cut, t, c);
  }
  ambience(o) {
    for (const k of ['birds', 'wind', 'muffle', 'rain']) if (o[k] !== undefined) this[k] = o[k];
  }
  // every vehicle on the stage that has an engine running
  engines(list) {
    if (!this.X) return;
    const c = this.G.cam.position,
      near = list
        .map((v) => ({ v, d: Math.hypot(v.x - c.x, v.y + 1 - c.y, v.z - c.z) }))
        .filter((e) => e.d < 420 && ENG[e.v.type])
        .sort((a, b) => a.d - b.d)
        .slice(0, 6),
      keep = new Set(near.map((e) => e.v));
    for (const [v, s] of this.src) if (!keep.has(v) || !v.alive || v.off) this.silence(v, s);
    for (const { v, d } of near) if (v.alive && !v.off) this.engine(v, d);
  }
  silence(v, s) {
    const t = this.X.currentTime;
    s.g.gain.cancelScheduledValues(t);
    s.g.gain.setTargetAtTime(0, t, 0.12);
    for (const o of s.o) o.stop(t + 0.9);
    this.src.delete(v);
  }
  engine(v, d) {
    const X = this.X,
      t = X.currentTime,
      E = ENG[v.type];
    let s = this.src.get(v);
    if (!s) {
      const g = X.createGain(),
        lp = X.createBiquadFilter(),
        p = X.createStereoPanner(),
        a = X.createOscillator(),
        b = X.createOscillator(),
        n = X.createBufferSource(),
        nf = X.createBiquadFilter(),
        ng = X.createGain(),
        am = X.createGain();
      g.gain.value = 0;
      lp.type = 'lowpass';
      a.type = 'sawtooth';
      b.type = 'square';
      const bg = X.createGain();
      bg.gain.value = 0.4;
      n.buffer = this.s.nb;
      n.loop = true;
      nf.type = 'bandpass';
      nf.frequency.value = 240;
      nf.Q.value = 0.8;
      ng.gain.value = 0.5;
      am.gain.value = 0.9; // the noise breathes with every stroke
      a.connect(am).connect(ng.gain);
      a.connect(lp);
      b.connect(bg).connect(lp);
      n.connect(nf).connect(ng).connect(lp);
      s = { g, lp, p, a, b, nf, o: [a, b, n], sq: rr(0.5, 3) };
      if (E.track) {
        const k = X.createBufferSource(),
          kf = X.createBiquadFilter(),
          kg = X.createGain(),
          l = X.createOscillator(),
          lg = X.createGain();
        k.buffer = this.s.nb;
        k.loop = true;
        kf.type = 'bandpass';
        kf.frequency.value = 1500;
        kf.Q.value = 1.4;
        kg.gain.value = 0;
        l.type = 'square';
        lg.gain.value = 0;
        l.connect(lg).connect(kg.gain);
        k.connect(kf).connect(kg).connect(lp);
        k.start();
        l.start();
        s.o.push(k, l);
        Object.assign(s, { kg, l, lg });
      }
      lp.connect(g).connect(p).connect(this.out);
      a.start();
      b.start();
      n.start(0, R() * 2);
      this.src.set(v, s);
    }
    const sp = v.v || 0,
      r = clamp(sp / 14, 0, 1),
      rev = v.rev || 0, // the scene can let it roar standing still
      f = E.f[0] + (E.f[1] - E.f[0]) * clamp(r + rev, 0, 1.1) + Math.sin(t * 3 + v.x) * 0.6,
      m = this.muffle;
    s.a.frequency.setTargetAtTime(f, t, 0.09);
    s.b.frequency.setTargetAtTime(f / 2, t, 0.09);
    s.nf.frequency.setTargetAtTime(200 + f * 5, t, 0.1);
    s.lp.frequency.setTargetAtTime((E.low * (1 + r) * 1.4) / (1 + d / (110 - 60 * m)) + 70, t, 0.1);
    s.g.gain.setTargetAtTime((((v.loud || 1) * E.v * 0.62) / (1 + d / 42)) * (0.55 + 0.6 * clamp(r + rev, 0, 1)), t, 0.1);
    s.p.pan.setTargetAtTime(this.pan(v.x, v.y, v.z), t, 0.06);
    if (s.kg) {
      const k = clamp(sp / 6, 0, 1) * E.track * 0.5;
      s.kg.gain.setTargetAtTime(k, t, 0.1);
      s.lg.gain.setTargetAtTime(k * 0.9, t, 0.1);
      s.l.frequency.setTargetAtTime(2 + sp * 2.1, t, 0.1);
      s.sq -= 1 / 60;
      if (s.sq < 0 && sp > 1) {
        s.sq = rr(0.5, 2.4);
        this.tone(v.x, v.y, v.z, rr(1500, 2500), rr(1300, 2900), rr(0.1, 0.35), 0.1 * E.track, 'triangle', 26);
      }
    }
  }
  pan(x, y, z) {
    return clamp(this.G.threats.pan(x, y, z), -1, 1) * 0.9;
  }
  // loudness and brightness of something at a place
  place(x, y, z, ref = 25) {
    const c = this.G.cam.position,
      d = Math.hypot(x - c.x, y - c.y, z - c.z);
    return { d, k: 1 / (1 + d / ref), cut: 9000 / (1 + d / (70 - 35 * this.muffle)) + 260, pan: this.pan(x, y, z), wait: d / 343 };
  }
  chain(P, wet = 0) {
    const X = this.X,
      f = X.createBiquadFilter(),
      p = X.createStereoPanner();
    f.type = 'lowpass';
    f.frequency.value = P.cut;
    p.pan.value = P.pan;
    f.connect(p).connect(this.out);
    if (wet) {
      const w = X.createGain();
      w.gain.value = wet;
      p.connect(w).connect(this.far);
    }
    return f;
  }
  tone(x, y, z, f0, f1, dur, vol, type = 'sine', vib = 0, ref = 25) {
    if (!this.build()) return;
    const X = this.X,
      P = this.place(x, y, z, ref),
      t = X.currentTime + P.wait,
      o = X.createOscillator(),
      g = X.createGain();
    if (vol * P.k < 0.002) return;
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    if (vib) {
      const l = X.createOscillator(),
        lg = X.createGain();
      l.frequency.value = vib;
      lg.gain.value = f0 * 0.04;
      l.connect(lg).connect(o.frequency);
      l.start(t);
      l.stop(t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * P.k, t + Math.min(0.03, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g).connect(this.chain(P, 0.4));
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  noise(x, y, z, f0, f1, dur, vol, type = 'bandpass', q = 1, ref = 25, wait = 0, wet = 0.4) {
    if (!this.build()) return;
    const X = this.X,
      P = this.place(x, y, z, ref),
      t = X.currentTime + P.wait + wait,
      s = X.createBufferSource(),
      b = X.createBiquadFilter(),
      g = X.createGain();
    if (vol * P.k < 0.002) return;
    s.buffer = this.s.nb;
    s.loop = true;
    b.type = type;
    b.Q.value = q;
    b.frequency.setValueAtTime(f0, t);
    b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * P.k, t + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(b).connect(g).connect(this.chain(P, wet));
    s.start(t, R() * 2);
    s.stop(t + dur + 0.03);
  }
  // A shout you cannot make out: a voice through two vowels, with the consonants as breath. us: our side, higher and closer.
  shout(x, y, z, us, n = 2 + ((R() * 3) | 0), vol = 0.5) {
    if (!this.build()) return;
    const X = this.X,
      P = this.place(x, y, z, 55);
    if (vol * P.k < 0.012) return;
    const V = [[760, 1250], [520, 1750], [460, 880], [350, 720], [620, 1450]],
      o = X.createOscillator(),
      f1 = X.createBiquadFilter(),
      f2 = X.createBiquadFilter(),
      g = X.createGain(),
      end = this.chain(P, 0.6),
      f0 = us ? rr(170, 225) : rr(115, 165);
    let t = X.currentTime + P.wait;
    o.type = 'sawtooth';
    f1.type = f2.type = 'bandpass';
    f1.Q.value = 7;
    f2.Q.value = 9;
    g.gain.setValueAtTime(0, t);
    const t0 = t;
    for (let i = 0; i < n; i++) {
      const v = V[(R() * V.length) | 0],
        d = i === n - 1 ? rr(0.22, 0.42) : rr(0.1, 0.2),
        a = vol * P.k * rr(2, 3);
      f1.frequency.setTargetAtTime(v[0], t, 0.02);
      f2.frequency.setTargetAtTime(v[1], t, 0.02);
      o.frequency.setTargetAtTime(f0 * rr(0.95, 1.35), t, 0.03);
      o.frequency.setTargetAtTime(f0 * rr(0.8, 1), t + d * 0.6, 0.06);
      g.gain.setTargetAtTime(a, t, 0.012);
      g.gain.setTargetAtTime(0, t + d * 0.7, 0.03);
      if (R() < 0.6) this.noise(x, y, z, 2600, 3400, 0.05, vol * 0.3, 'bandpass', 1.5, 30, t - X.currentTime - P.wait);
      t += d + rr(0.02, 0.07);
    }
    o.connect(f1).connect(g);
    o.connect(f2).connect(g);
    g.connect(end);
    o.start(t0);
    o.stop(t + 0.3);
  }
  bird() {
    if (!this.build()) return;
    const X = this.X,
      k = this.birds * 0.1,
      p = X.createStereoPanner(),
      f = X.createBiquadFilter();
    p.pan.value = rr(-0.9, 0.9);
    f.type = 'lowpass';
    f.frequency.value = rr(3500, 9000);
    f.connect(p).connect(this.out);
    p.connect(this.far);
    let t = X.currentTime + 0.02;
    const kind = R(),
      n = kind < 0.4 ? 2 + ((R() * 3) | 0) : kind < 0.75 ? 5 + ((R() * 5) | 0) : 3,
      b = kind < 0.4 ? rr(1700, 2500) : rr(3200, 4700);
    for (let i = 0; i < n; i++) {
      const o = X.createOscillator(),
        g = X.createGain(),
        d = kind < 0.4 ? rr(0.14, 0.3) : rr(0.035, 0.08),
        a = b * rr(0.86, 1.2);
      o.frequency.setValueAtTime(a, t);
      o.frequency.linearRampToValueAtTime(a * rr(0.82, 1.24), t + d);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(k * rr(0.5, 1), t + d * 0.3);
      g.gain.linearRampToValueAtTime(0, t + d);
      o.connect(g).connect(f);
      o.start(t);
      o.stop(t + d + 0.01);
      t += d + (kind < 0.4 ? rr(0.03, 0.12) : rr(0.02, 0.05));
    }
  }
  // steel that is about to give: long groans on notes that do not belong together
  creak(x, y, z, k = 1) {
    for (const [f, d] of [[rr(90, 130), 0.9], [rr(210, 300), 0.6], [rr(420, 700), 0.35]]) this.tone(x, y, z, f, f * rr(0.6, 1.5), d * rr(0.8, 1.4), 0.3 * k, 'sawtooth', rr(9, 23), 70);
  }
  clank(x, y, z, k = 1) {
    for (const f of [310, 523, 881, 1390]) this.tone(x, y, z, f * rr(0.96, 1.04), f * 0.97, rr(0.12, 0.5), 0.3 * k, 'triangle', 0, 70);
    this.noise(x, y, z, 1800, 900, 0.06, 1 * k, 'bandpass', 2, 70);
  }
  // a wire that parts: a whip and a falling string
  snap(x, y, z) {
    this.noise(x, y, z, 6500, 1600, 0.09, 1.6, 'highpass', 1, 40);
    this.tone(x, y, z, 1150, 190, 0.7, 0.5, 'sawtooth', 31, 40);
    this.noise(x, y, z, 3300, 5200, 0.5, 0.5, 'bandpass', 5, 40, 0.05);
  }
  hiss(x, y, z, dur = 2) {
    this.noise(x, y, z, 5200, 3000, dur, 0.5, 'bandpass', 1.2, 50);
  }
  // a mortar tube, or a flare on its way
  thunk(x, y, z) {
    this.tone(x, y, z, 240, 70, 0.16, 1.4, 'sine', 0, 60);
    this.noise(x, y, z, 900, 240, 0.16, 1.1, 'lowpass', 1, 60);
  }
  cannon(x, y, z, k = 1) {
    this.noise(x, y, z, 5200, 500, 0.12, 3 * k, 'lowpass', 0.6, 130);
    this.noise(x, y, z, 420, 60, 1.3, 3.6 * k, 'lowpass', 0.8, 130, 0.01);
    this.tone(x, y, z, 88, 34, 0.7, 2 * k, 'sine', 0, 130);
  }
  low() {
    if (!this.X) return;
    // the beat under the bed
    const X = this.X,
      t = X.currentTime,
      o = X.createOscillator(),
      g = X.createGain();
    o.frequency.setValueAtTime(74, t);
    o.frequency.exponentialRampToValueAtTime(36, t + 0.16);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.75, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    o.connect(g).connect(this.mus);
    o.start(t);
    o.stop(t + 0.45);
  }
  // a single tone that swells and is gone, for what you see for the first time
  swell(up = 3.2, f = 55) {
    if (!this.build()) return;
    const X = this.X,
      t = X.currentTime,
      g = X.createGain(),
      l = X.createBiquadFilter();
    l.type = 'lowpass';
    l.frequency.setValueAtTime(90, t);
    l.frequency.exponentialRampToValueAtTime(900, t + up);
    l.frequency.exponentialRampToValueAtTime(110, t + up * 1.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.7, t + up);
    g.gain.exponentialRampToValueAtTime(0.0005, t + up * 2);
    for (const k of [1, 1.5, 2.02, 2.12]) {
      const o = X.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f * k;
      const q = X.createGain();
      q.gain.value = 0.22;
      o.connect(q).connect(l);
      o.start(t);
      o.stop(t + up * 2 + 0.05);
    }
    l.connect(g).connect(this.mus);
  }
  update(dt, vehicles) {
    if (!this.on || !this.build()) return;
    if (this.quiet) {
      this.quiet = false;
      this.music(this.want);
      this.level();
      this.out.gain.setTargetAtTime(1, this.X.currentTime, 0.05);
    }
    this.engines(vehicles);
    const t = this.X.currentTime;
    this.wg.gain.setTargetAtTime(this.wind * 0.24 * (0.75 + 0.25 * Math.sin(t * 0.43) + 0.2 * Math.sin(t * 1.1)), t, 0.4);
    this.rg.gain.setTargetAtTime(this.rain * 0.075, t, 0.25);
    this.wf.frequency.setTargetAtTime(300 + 90 * Math.sin(t * 0.31), t, 0.5);
    if (this.birds > 0) {
      this.bt = (this.bt ?? 0.6) - dt;
      if (this.bt < 0) {
        this.bt = rr(0.25, 1.9) / (0.4 + this.birds);
        this.bird();
      }
    }
    if (this.beat) {
      this.mt = (this.mt || 0) - dt;
      if (this.mt < 0) {
        this.mt += this.beat;
        if (this.mt < 0) this.mt = this.beat;
        this.low();
      }
    }
  }
  // pause, end of a mission, back to the menu
  hush() {
    if (!this.X || this.quiet) return;
    this.quiet = true;
    const t = this.X.currentTime;
    for (const [v, s] of [...this.src]) this.silence(v, s);
    this.wg.gain.setTargetAtTime(0, t, 0.1);
    this.rg.gain.setTargetAtTime(0, t, 0.1);
    this.rain = 0;
    this.out.gain.setTargetAtTime(0, t, 0.1);
    this.level();
  }
}
