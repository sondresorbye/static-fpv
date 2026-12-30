import { clamp } from './util.js';
import { Combat, ceiling } from './sound/combat.js';
export class Sound {
  constructor() {
    this.vol = 0.6;
    this.on = false;
    this.fx = 1; // Effects volume: everything but the radio, the music and the confirmations
    this.c = new Combat(this); // shots, rounds, blasts, echo, see sound/combat.js
    this.slow = 0; // the speed of time while a failure is shown, 0 is normal. Everything is then deeper, longer and duller
  }
  start() {
    if (this.on) {
      this.x.resume();
      return;
    }
    let X;
    try {
      X = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return;
    }
    this.x = X;
    this.on = true;
    // everything that sounds goes in here, and through one ceiling to the loudspeaker. A film puts a limiter in between, see film()
    X.exit = X.createGain();
    this.top = ceiling(X);
    (this.pass = X.createGain()).connect(this.top);
    X.exit.connect(this.pass);
    const M = (this.m = X.createGain());
    M.gain.value = this.vol * this.fx;
    const own = X.createGain(); // his own motors and the wind
    const lim = X.createDynamicsCompressor();
    lim.threshold.value = -14;
    lim.ratio.value = 8;
    const dull = (this.dull = X.createBiquadFilter());
    dull.type = 'lowpass';
    dull.frequency.value = 20000;
    dull.connect(lim).connect(X.exit);
    const n = X.sampleRate * 3,
      B = (this.nb = X.createBuffer(1, n, X.sampleRate)),
      d = B.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const noise = () => {
      const s = X.createBufferSource();
      s.buffer = B;
      s.loop = true;
      s.start(0, Math.random() * 2);
      return s;
    };
    this.mo = [0, 1, 2, 3].map(() => {
      const a = X.createOscillator(),
        b = X.createOscillator(),
        g = X.createGain(),
        g2 = X.createGain();
      a.type = 'sawtooth';
      b.type = 'triangle';
      g.gain.value = 0;
      g2.gain.value = 0.5;
      const f = X.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 2200;
      f.Q.value = 0.8;
      a.connect(f);
      b.connect(g2).connect(f);
      f.connect(g).connect(own);
      a.start();
      b.start();
      return { a, b, g, f };
    });
    const ch = (type, f, q, out = own) => {
      const s = noise(),
        b = X.createBiquadFilter(),
        g = X.createGain();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      g.gain.value = 0;
      s.connect(b).connect(g).connect(out);
      return { b, g };
    };
    this.air = ch('bandpass', 700, 0.5);
    this.prop = ch('bandpass', 1800, 0.9);
    this.hiss = ch('highpass', 2500, 0.3, M); // in the headset, not in the air
    this.c.build(own, dull);
    this.c.ready();
  }
  setVol(v) {
    this.vol = v;
    this.level();
  }
  setFx(v) {
    this.fx = v;
    this.level();
  }
  level() {
    if (this.on) this.m.gain.setTargetAtTime(this.vol * this.fx, this.x.currentTime, 0.05);
  }
  drone(q, link, fpv) {
    if (!this.on) return;
    const t = this.x.currentTime,
      big = q.id === 'seven' ? 0.85 : 1;
    let s = 0;
    for (let i = 0; i < 4; i++) {
      const o = q.om[i],
        f = Math.max(20, (o / 6.283) * 3 * (1 + i * 0.004) * (1 + (1 - q.eff[i]) * 0.22 * Math.sin(t * 41 + i))), // a damaged motor whines
        m = this.mo[i];
      m.a.frequency.setTargetAtTime(f, t, 0.012);
      m.b.frequency.setTargetAtTime(f * 2, t, 0.012);
      const v = clamp(o / 3000, 0, 1.2);
      s += v;
      m.g.gain.setTargetAtTime(fpv ? 0.016 + v * v * 0.075 : 0, t, 0.03);
      if (o < 20) m.g.gain.setTargetAtTime(0, t, 0.05);
      m.f.frequency.setTargetAtTime(900 + v * 3600 * big, t, 0.03);
    }
    const sp = q.speed;
    this.air.g.gain.setTargetAtTime(fpv ? clamp(sp / 45, 0, 1) ** 1.6 * 0.5 * (this.gale || 1) : 0, t, 0.06);
    this.gale = 1; // more wind for one picture: close along a wall, see story/towerfall.js
    this.air.b.frequency.setTargetAtTime(350 + sp * 22, t, 0.06);
    this.prop.g.gain.setTargetAtTime(fpv ? clamp(s / 4, 0, 1) ** 2 * 0.1 + q.wash * 0.35 : 0, t, 0.02);
    this.hiss.g.gain.setTargetAtTime(fpv ? (1 - link.v) ** 2 * 0.09 : 0, t, 0.04);
    this.c.frame(q, fpv);
  }
  quiet() {
    if (!this.on) return;
    this.onquiet?.(); // the hunter drone's motors, see threatsnd.js
    this.onjam?.(); // see jam.js
    this.onfibre?.(); // see fibre.js
    const t = this.x.currentTime;
    for (const m of this.mo) m.g.gain.setTargetAtTime(0, t, 0.04);
    for (const k of [this.air, this.prop, this.hiss]) k.g.gain.setTargetAtTime(0, t, 0.05);
    this.c.quiet();
  }
  // In a film music, words and guns are loud at the same time, and together they are more than a computer can play. While it runs a limiter
  // holds them down before the ceiling. In play everything goes straight to it
  film(on) {
    const X = this.x;
    if (!X || !!on === !!this.tight) return;
    if (on) {
      const l = X.createDynamicsCompressor(),
        g = (this.tight = X.createGain());
      l.threshold.value = -4;
      l.knee.value = 0;
      l.ratio.value = 20;
      l.attack.value = 0.001;
      l.release.value = 0.12;
      g.gain.value = 0;
      X.exit.connect(l).connect(g).connect(this.top);
      this.untie = () => (X.exit.disconnect(l), g.disconnect());
    }
    const t = X.currentTime;
    this.pass.gain.setTargetAtTime(on ? 0 : 1, t, 0.02);
    this.tight.gain.setTargetAtTime(on ? 0.77 : 0, t, 0.02); // the limiter lifts the level afterwards by this much
    if (!on) setTimeout(this.untie, 400), (this.tight = null);
  }
  mute(on) {
    if (this.on) this.m.gain.setTargetAtTime(on ? 0 : this.vol * this.fx, this.x.currentTime, on ? 0.004 : 0.06);
  }
  set slow(v) {
    if (this._slow === v) return;
    this._slow = v;
    if (this.on) this.dull.frequency.setTargetAtTime(v && v < 0.9 ? 700 : 20000, this.x.currentTime, 0.05);
  }
  get slow() {
    return this._slow;
  }
  burst(dist, k, f0, dur, vol, type = 'lowpass') {
    if (!this.on) return;
    if (this.slow) (f0 *= 0.45), (dur *= 2.2);
    const X = this.x,
      t = X.currentTime + dist / 343,
      s = X.createBufferSource(),
      b = X.createBiquadFilter(),
      g = X.createGain(),
      a = vol / (1 + dist / 45);
    if (a < 0.004) return;
    s.buffer = this.nb;
    b.type = type;
    b.frequency.setValueAtTime(f0 / (1 + dist / 260), t);
    b.frequency.exponentialRampToValueAtTime(Math.max(40, f0 * 0.06), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(a, t + 0.006 + dist * 0.00004);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(b).connect(g).connect(this.c.near);
    s.start(t, Math.random() * 1.5);
    s.stop(t + dur + 0.05);
  }
  // An explosion somewhere: x, y, z, how big, and what fx.blast() was told about it
  blast(x, y, z, k, o) {
    this.c.blast(x, y, z, k, o);
  }
  // The same when only the distance is known
  boom(dist, k = 1, pan = 0) {
    this.c.boom(dist, k, pan);
  }
  // A gun: [x, y, z, weapon]
  shot(s) {
    this.c.fired(s);
  }
  crash() {
    this.burst(0, 1, 4200, 0.35, 1.3);
    this.burst(0, 1, 900, 0.5, 1);
  }
  // The search drone's pulse: a soft double tick, and under it a breath of noise that rises for as long as the ring runs (sec).
  sweep(sec = 1.9) {
    if (!this.on) return;
    const X = this.x,
      t = X.currentTime;
    this.tick(1320, 0.05, 0, 0.16);
    this.tick(990, 0.03, 0.09, 0.16);
    const s = X.createBufferSource(),
      b = X.createBiquadFilter(),
      g = X.createGain();
    s.buffer = this.nb;
    b.type = 'bandpass';
    b.Q.value = 5;
    b.frequency.setValueAtTime(420, t);
    b.frequency.exponentialRampToValueAtTime(2300, t + sec);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.075, t + 0.12);
    g.gain.linearRampToValueAtTime(0.04, t + sec * 0.6);
    g.gain.linearRampToValueAtTime(0, t + sec);
    s.connect(b).connect(g).connect(this.m);
    s.start(t, Math.random());
    s.stop(t + sec + 0.05);
  }
  // A pencil on photographic paper: sec long, from now or later. It bites, slides and trembles, and the paper lies on something hollow.
  pencil(sec = 0.6, later = 0) {
    if (!this.on) return;
    const X = this.x,
      t = X.currentTime + later + 0.01,
      n = 48,
      v = new Float32Array(n).map((_, i) => {
        const a = i / (n - 1);
        return i === n - 1 ? 0 : Math.min(1, a * 9) * Math.pow(1 - a, 0.35) * (0.62 + 0.38 * Math.random());
      });
    for (const [f, q, k] of [[3100, 0.9, 0.2], [6200, 1.6, 0.09], [420, 1.4, 0.12]]) {
      const s = X.createBufferSource(),
        b = X.createBiquadFilter(),
        g = X.createGain();
      s.buffer = this.nb;
      b.type = 'bandpass';
      b.Q.value = q;
      b.frequency.setValueAtTime(f * 0.8, t);
      b.frequency.linearRampToValueAtTime(f * 1.25, t + sec * 0.4);
      b.frequency.linearRampToValueAtTime(f * 0.9, t + sec);
      g.gain.setValueAtTime(0, 0);
      g.gain.setValueCurveAtTime(v.map((a) => a * k), t, sec);
      s.connect(b).connect(g).connect(this.m);
      s.start(t, Math.random());
      s.stop(t + sec + 0.05);
    }
  }
  // it has found somebody
  lock() {
    this.tick(2050, 0.042, 0, 0.045);
    this.tick(2050, 0.03, 0.065, 0.045);
  }
  tick(f, v, d, len) {
    if (!this.on) return;
    const X = this.x,
      o = X.createOscillator(),
      g = X.createGain(),
      t = X.currentTime + d;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.8, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g).connect(this.m);
    o.start(t);
    o.stop(t + len + 0.02);
  }
  beep(f = 900, d = 0.09, v = 0.12, n = 1) {
    if (!this.on) return;
    const X = this.x;
    for (let i = 0; i < n; i++) {
      const o = X.createOscillator(),
        g = X.createGain(),
        t = X.currentTime + i * d * 1.7;
      o.type = 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(v, t);
      g.gain.setValueAtTime(0, t + d);
      o.connect(g).connect(this.m);
      o.start(t);
      o.stop(t + d + 0.02);
    }
  }
}
