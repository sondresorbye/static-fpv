// The sounds of danger, on top of the game's own Sound: cracks and whooshes from the right side, and the hunter's motors.
export class ThreatSound {
  constructor(snd) {
    this.s = snd;
    snd.onquiet = () => this.hunter(0, 1, 0);
  }
  out(pan) {
    const p = this.s.x.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(this.s.m);
    return p;
  }
  // filtered noise that slides from f0 to f1
  noise(pan, vol, f0, f1, dur, type = 'bandpass', q = 0.8, wait = 0, rise = 0.004) {
    if (!this.s.on) return;
    const X = this.s.x,
      t = X.currentTime + wait,
      s = X.createBufferSource(),
      b = X.createBiquadFilter(),
      g = X.createGain();
    s.buffer = this.s.nb;
    b.type = type;
    b.Q.value = q;
    b.frequency.setValueAtTime(f0, t);
    b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0005, t);
    g.gain.exponentialRampToValueAtTime(vol, t + rise);
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    s.connect(b).connect(g).connect(this.out(pan));
    s.start(t, Math.random() * 2);
    s.stop(t + dur + 0.03);
  }
  // a round that passes: a dry crack, then a short tail that drops. d: how far away it passed.
  crack(pan, d) {
    const k = 1 / (1 + d * 0.45);
    this.noise(pan, 1.3 * k, 8200, 3400, 0.04, 'highpass', 0.7, 0, 0.002);
    this.noise(pan, 0.5 * k, 2600, 700, 0.14, 'bandpass', 2.2, 0.01);
  }
  // a heavy machine gun that fires at him: body and thump, close
  gun(pan, d) {
    const k = 1 / (1 + d / 90);
    this.noise(pan, 1.5 * k, 1500, 140, 0.13, 'lowpass', 0.9, 0, 0.002);
    this.noise(pan, 0.55 * k, 3600, 1300, 0.05, 'bandpass', 0.8, 0, 0.002);
  }
  whoosh(pan, vol = 0.9) {
    this.noise(pan, vol, 2600, 260, 0.55, 'bandpass', 1.1, 0, 0.09);
  }
  thud(pan) {
    this.noise(pan, 1.5, 2400, 160, 0.16, 'lowpass', 1);
    this.noise(pan, 0.7, 5200, 3000, 0.05, 'bandpass', 3);
  }
  // somebody has seen you: two fingers in the mouth, one rising note and one falling
  whistle(pan, d) {
    const k = 0.24 / (1 + d / 45);
    if (!this.s.on || k < 0.02) return;
    const X = this.s.x,
      t = X.currentTime + d / 343,
      o = X.createOscillator(),
      g = X.createGain();
    o.frequency.setValueAtTime(1500, t);
    o.frequency.exponentialRampToValueAtTime(2700, t + 0.13);
    o.frequency.setValueAtTime(2500, t + 0.2);
    o.frequency.exponentialRampToValueAtTime(1700, t + 0.42);
    g.gain.setValueAtTime(0.0005, t);
    for (const [v, s] of [[k, 0.03], [k, 0.12], [0.0008, 0.17], [k, 0.22], [k * 0.8, 0.34], [0.0005, 0.45]]) g.gain.exponentialRampToValueAtTime(v, t + s);
    o.connect(g).connect(this.out(pan));
    o.start(t);
    o.stop(t + 0.5);
  }
  // the gunner changes his belt: two metallic clicks, the sign that the stream is gone for a while
  reload(pan, d) {
    const k = 0.7 / (1 + d / 35);
    if (k < 0.12) return;
    this.noise(pan, k, 3400, 2500, 0.04, 'bandpass', 9);
    this.noise(pan, k, 2300, 1700, 0.05, 'bandpass', 9, 0.13);
  }
  // the shotgunner readies his weapon
  pump(pan) {
    this.noise(pan, 0.9, 1900, 1200, 0.06, 'bandpass', 5);
    this.noise(pan, 1, 2900, 2100, 0.06, 'bandpass', 5, 0.14);
  }
  launch(pan, d) {
    this.noise(pan, 2.2 / (1 + d / 120), 900, 220, 1.6, 'lowpass', 0.7, Math.min(0.6, d / 343), 0.05);
  }
  // k: 0 silent to 1 right behind you. f: pitch, from its speed towards you.
  hunter(k, f, pan) {
    if (!this.s.on) return;
    const X = this.s.x,
      t = X.currentTime;
    if (!this.h) {
      if (k <= 0) return;
      const g = X.createGain(),
        p = X.createStereoPanner(),
        w = X.createBiquadFilter();
      g.gain.value = 0;
      w.type = 'bandpass';
      w.frequency.value = 900;
      w.Q.value = 0.6;
      const o = [1, 1.013, 2.02].map((r) => {
        const a = X.createOscillator();
        a.type = 'sawtooth';
        a.connect(w);
        a.start();
        return { a, r };
      });
      w.connect(g).connect(p).connect(this.s.m);
      this.h = { g, p, w, o };
    }
    const h = this.h;
    h.g.gain.setTargetAtTime(k > 0 ? 0.32 * k * k : 0, t, 0.05);
    h.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, 0.05);
    h.w.frequency.setTargetAtTime(500 + 1500 * k, t, 0.05);
    for (const { a, r } of h.o) a.frequency.setTargetAtTime(150 * f * r, t, 0.03);
  }
}
