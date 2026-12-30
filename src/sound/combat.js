// The sound of the fight: where every shot, round and explosion is heard from, when, how loud, and what is allowed to drown what.
//
//   guns, blasts, rounds -> near / far -> world -.
//        '-> the rooms (room.js) -------> world -+-> ear -> Sound.m (Sound and Effects volume) -> duck -> limiter -> end
//   his own motors and what the walls throw back -'                                           radio, confirmations -> end
//
// near, far  what is close is mostly heard straight, what is far away mostly by way of the land and the walls
// ear        closes for a moment when something goes off very near
// duck       everything gives way while somebody talks on the radio
// end        the last thing before the loudspeaker: whatever comes in, nothing goes over full scale
//
// The waves are made in make.js and kept as buffers, so one shot costs four small nodes and no arithmetic. At most VOICES are heard at once.
// Everything here only listens: it reads where things are, writes nothing in the game and has random numbers of its own (dice.js).
import { LIST } from './make.js';
import { rnd, rr, one } from './dice.js';
import { TASTE } from './taste.js';
import { Room } from './room.js';
import { People } from './people.js';
import { Front } from './front.js';

export const C = 343, // m/s
  VOICES = 34;
// How loud, and how it falls with distance. ref: metres at which half is left. cut: metres at which the treble is half gone
// near: how loud it is close by. wet: how much of it comes by way of the walls
export const GUN = {
  rifle: { v: 1.1, ref: 34, cut: 130 },
  mg: { v: 1.15, ref: 46, cut: 150 },
  cannon: { v: 1.6, ref: 62, cut: 170 },
  tank: { v: 2.6, ref: 130, cut: 170 },
};
const kindOf = (r) => (r > 0.05 ? 'mg' : r > 0.03 ? 'cannon' : r > 0.024 ? 'mg' : r > 0.015 ? 'rifle' : 'shot'); // from the size of the round, see WEAPON
const unit = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class Combat {
  constructor(snd) {
    this.s = snd;
    this.raw = {}; // the waves, made before there is any sound
    this.b = {}; // the same as buffers
    this.job = 0;
    this.live = [];
    this.due = []; // what comes later than a moment from now waits here, so that it takes no voice before it is heard
    this.count = 0; // voices started, for the tests
    this.most = 0;
    this.seen = new Map(); // which places are behind something, asked a few times a second
    this.v = [0, 0, 0];
    this.fwd = [0, 0, -1];
    this.crackT = this.gunT = this.hitT = -9;
    this.people = new People(this);
    this.front = new Front(this);
  }
  get G() {
    return this.s.G;
  }
  get X() {
    return this.s.x;
  }
  // ---- making the waves: a little at a time while the menu is on, the rest at once when a mission starts ----
  step() {
    let n = this.job;
    for (const [id, many, make, sr = 48000] of LIST) {
      if (n < many) {
        (this.raw[id] ||= []).push([make(sr), sr]);
        this.job++;
        return true;
      }
      n -= many;
    }
    return false;
  }
  idle() {
    if (this.step()) setTimeout(() => this.idle(), 70);
  }
  buf(id) {
    if (!this.b[id]) {
      while (!this.raw[id] || this.raw[id].length < LIST.find((l) => l[0] === id)[1]) this.step();
      this.b[id] = this.raw[id].map(([x, sr]) => {
        const b = this.X.createBuffer(1, x.length, sr);
        b.getChannelData(0).set(x);
        return b;
      });
    }
    return one(this.b[id]);
  }
  ready() {
    while (this.step());
    for (const [id] of LIST) this.buf(id);
  }

  // ---- the wires ----
  // own: where his motors go. out: the game's limiter. Everything in here is made once
  build(own, out) {
    const X = this.X,
      gain = (v, to) => {
        const g = X.createGain();
        g.gain.value = v;
        if (to) g.connect(to);
        return g;
      },
      pass = (type, f, q = 0.7) => {
        const b = X.createBiquadFilter();
        b.type = type;
        b.frequency.value = f;
        b.Q.value = q;
        return b;
      };
    this.duck = gain(1, out);
    this.mid = pass('peaking', 1250, 0.55); // the pitches of a voice give way more than the rest
    this.mid.connect(this.duck);
    this.s.m.connect(this.mid);
    this.ear = pass('lowpass', 20000);
    this.ear.connect(this.s.m);
    this.world = gain(1, this.ear);
    this.near = gain(1, this.world);
    this.far = gain(1, this.world);
    this.own = gain(1, this.ear);
    own.connect(this.own);
    this.room = new Room(this, own);
    this.room.build(gain, pass);
    const o = (this.ring = X.createOscillator());
    o.frequency.value = 3420;
    this.ringG = gain(0, this.s.m);
    o.start(); // it is joined for as long as it rings, see shut()
    this.ringOn = false;
  }

  // ---- one voice ----
  // t: seconds from now. v: how loud. cut: treble. pan: -1 to 1. wet: by way of the land. rank: how much it matters, over how loud it is
  play(id, o) {
    const { t = 0, v = 1, rate: r0 = 1, pan = 0, cut: c0 = 20000, wet = false, rank = 1, up = 0 } = o;
    if (!this.s.on || v < 0.004) return null;
    const X = this.X,
      now = X.currentTime;
    if (t > 0.3) {
      if (this.due.length < 90) this.due.push({ id, at: now + t, o });
      return null;
    }
    let rate = r0,
      cut = c0;
    const slow = this.s.slow; // the picture of a failure runs slowly
    if (slow) (rate *= 0.5), (cut *= 0.6);
    const L = this.live,
      w = v * rank;
    let k = 0,
      low = null;
    for (const e of L) if (e.end > now) (L[k++] = e), (!low || e.w < low.w) && (low = e);
    L.length = k;
    if (k >= VOICES) {
      if (low.w > w * 0.8) return null; // there is louder in the air already
      low.g.gain.cancelScheduledValues(now);
      low.g.gain.setTargetAtTime(0, now, 0.006);
      low.src.stop(now + 0.04);
      L[L.indexOf(low)] = L[L.length - 1];
      L.length--;
    }
    const b = this.buf(id),
      src = X.createBufferSource(),
      g = X.createGain(),
      p = X.createStereoPanner(),
      at = now + t;
    src.buffer = b;
    src.playbackRate.value = rate;
    if (up) {
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(v, at + up);
    } else g.gain.value = v;
    p.pan.value = pan < -1 ? -1 : pan > 1 ? 1 : pan;
    if (cut < 15000) {
      const f = X.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = 0.5;
      f.frequency.value = Math.max(90, cut);
      src.connect(f).connect(g);
    } else src.connect(g);
    g.connect(p).connect(wet ? this.far : this.near);
    src.start(at);
    const e = { src, g, w, end: at + b.duration / rate };
    L.push(e);
    this.count++;
    if (L.length > this.most) this.most = L.length;
    return e;
  }
  // Where a place is, seen from the camera. pitch: he flies towards it, and it is higher and comes sooner
  from(x, y, z) {
    const c = this.G.cam.position,
      e = this.G.cam.matrixWorld.elements,
      dx = x - c.x,
      dy = y - c.y,
      dz = z - c.z,
      d = Math.hypot(dx, dy, dz) || 0.01,
      to = (dx * this.v[0] + dy * this.v[1] + dz * this.v[2]) / d,
      back = (dx * e[8] + dy * e[9] + dz * e[10]) / d; // 1 straight behind him
    const o = this.o || (this.o = {});
    o.d = d;
    o.pan = ((dx * e[0] + dy * e[1] + dz * e[2]) / d) * 0.92 * unit(d / 3);
    o.pitch = (C + to) / C;
    o.t = d / (C + to);
    o.dull = 1 - 0.38 * unit(back); // behind his head: less treble
    o.hid = d > 6 && this.hidden(x, y, z);
    return o;
  }
  // a wall or a hill in between
  hidden(x, y, z) {
    const now = this.X.currentTime,
      k = (Math.round(x / 3) + 2000) * 4096 + Math.round(z / 3) + 2000,
      s = this.seen.get(k);
    if (s && now - s.t < 0.35) return s.h;
    if (this.seen.size > 60) this.seen.clear();
    const c = this.G.cam.position,
      h = !this.G.world.sees(x, y + 0.6, z, c.x, c.y, c.z);
    this.seen.set(k, { t: now, h });
    return h;
  }

  // ---- guns ----
  // a: [x, y, z, weapon]. The weapon is a WEAPON from danger.js or a name. Without one it is a rifle
  fired(a, k = 1) {
    if (!this.s.on) return;
    const w = a[3];
    this.report(!w ? 'rifle' : typeof w === 'string' ? w : kindOf(w.r), this.from(a[0], a[1], a[2]), k);
  }
  report(kind, P, k) {
    const G = GUN[kind],
      now = this.X.currentTime,
      v = ((k * TASTE.guns * G.v) / (1 + P.d / G.ref)) * (P.hid ? 0.62 : 1);
    if (v < 0.012) return;
    // a whole line that fires at once is a rattle, not a hundred guns
    if (now - this.gunT < 0.012 && v < this.gunV * 1.1) return;
    this.gunT = now;
    this.gunV = v;
    const cut = (17000 * P.dull * (P.hid ? 0.22 : 1)) / (1 + (P.d / G.cut) ** 1.35);
    this.play(kind, { t: P.t, v: v * rr(0.88, 1.08), rate: P.pitch * rr(0.96, 1.04), pan: P.pan, cut, wet: P.d > 70 || P.hid, rank: 1.2 });
  }
  // The wall of fire at a gap: threats.barrage() says side and distance only
  gun(pan, d) {
    if (!this.s.on) return;
    const v = (TASTE.guns * GUN.mg.v) / (1 + d / 80);
    this.play('mg', { t: d / C, v, rate: rr(0.86, 1), pan, cut: 17000 / (1 + (d / 150) ** 1.35), wet: d > 70 });
  }

  // ---- rounds ----
  // One that passes d metres away, u: which way. Closer is louder, brighter and more to the side, so a stream that walks in is heard coming.
  // The crack is there at once. The gun that fired it is heard later, from where it stands.
  passed(pan, d, b) {
    if (!this.s.on) return;
    const now = this.X.currentTime,
      v = (3 * TASTE.cracks) / (1 + (d / 1.6) ** 1.15);
    if (now - this.crackT < 0.028 && v < this.crackV * 1.25) return;
    this.crackT = now;
    this.crackV = v;
    const kind = kindOf(b.r),
      size = kind === 'cannon' ? 0.74 : kind === 'rifle' ? 1.16 : kind === 'shot' ? 1.4 : 1,
      side = Math.max(-0.88, Math.min(0.88, pan * 2)); // a round just past his right ear is at the right
    // slower than sound there is no crack, only the hiss
    if (b.v > C) this.play('crack', { t: d / C, v: v * (kind === 'cannon' ? 1.25 : 1), rate: size * rr(0.94, 1.06), pan: side, cut: 19000 / (1 + (d / 6) ** 1.3), rank: 1.6 });
    if (d < 2.6 || b.v <= C) this.play('whiz', { t: b.v > C ? 0.004 : 0, v: 0.62 * TASTE.cracks * unit(1.15 - d / (b.v > C ? 3 : 9)), rate: size * rr(0.85, 1.15), pan: side, rank: 1.2 });
  }
  // One that ends somewhere near
  landed(x, y, z, what) {
    if (!this.s.on) return;
    const now = this.X.currentTime;
    if (now - this.hitT < 0.03) return;
    const P = this.from(x, y, z),
      v = (what === 'wall' ? 0.85 : 0.7) / (1 + P.d / 9);
    if (v < 0.03) return;
    this.hitT = now;
    this.play('at.' + (what === 'wall' || what === 'tree' ? what : 'ground'), { t: P.t, v, rate: P.pitch * rr(0.86, 1.18), pan: P.pan, cut: (17000 * P.dull) / (1 + (P.d / 60) ** 1.3) });
    if (what === 'wall' && P.d < 45 && rnd() < 0.2) this.play('ricochet', { t: P.t + 0.01, v: v * 0.5, rate: rr(0.85, 1.25), pan: P.pan + rr(-0.4, 0.4) });
  }
  // His own frame is hit: everything else steps back for a moment, and the motors stumble
  struck(pan) {
    if (!this.s.on) return;
    const t = this.X.currentTime;
    this.play('struck', { v: 2.3 * TASTE.hit, rate: rr(0.94, 1.06), pan: pan * 0.35, rank: 9 });
    this.dip(this.world, 0.35, 0.09, 0.12, t);
    this.dip(this.own, 0.25, 0.07, 0.09, t);
  }
  dip(g, to, hold, back, t) {
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(to, t + 0.03, 0.012);
    g.gain.setTargetAtTime(1, t + 0.04 + hold, back);
  }

  // ---- explosions ----
  // What went off: o.kind says it, or a vehicle that died just there, or metal
  what(x, y, z, k, o) {
    if (o.kind) return o.kind;
    const V = this.G.units ? this.G.units.vehicles : [];
    for (const v of V) if (!v.alive && v.x === x && v.z === z) return v.type === 'crates' ? 'ammo' : v.type === 'nest' ? 'small' : 'metal';
    return o.metal ? 'metal' : k < 0.75 ? 'small' : 'charge';
  }
  blast(x, y, z, k = 1, o = {}) {
    if (!this.s.on || !this.G) return;
    this.bang(this.what(x, y, z, k, o), k, this.from(x, y, z), y - this.G.world.height(x, z) > 6);
  }
  // Only a distance is known
  boom(d, k = 1, pan = 0) {
    if (this.s.on) this.bang(k < 0.75 ? 'small' : 'charge', k, { d, pan, pitch: 1, t: d / C, dull: 1, hid: false }, true);
  }
  bang(kind, k, P, air) {
    const { d, pan, t, pitch, dull, hid } = P,
      s = k ** 0.7,
      rate = rr(0.95, 1.05) * Math.min(1.25, k ** -0.22) * pitch,
      metal = kind === 'metal' || kind === 'ammo',
      cut = (19000 * dull * (hid ? 0.14 : 1)) / (1 + (d / 75) ** 1.45),
      v = (TASTE.blasts * (kind === 'fuel' ? 2.4 : 2.8) * s * (hid ? 0.6 : 1)) / (1 + d / 24);
    this.play('bang.' + (kind === 'ammo' ? 'metal' : kind), { t, v, rate, pan: pan * 0.8, cut, wet: d > 110 || hid, rank: 4 });
    // what the land makes of it. It takes over with distance
    this.play('roll', { t: t + 0.01, v: (0.75 * TASTE.rumble * s * (0.1 + 0.9 * unit((d - 25) / 160))) / (1 + d / 330), rate: rate * rr(0.85, 1), pan: pan * 0.55, cut: 900 / (1 + d / 1400), wet: false, rank: 3 });
    if (kind === 'metal' && k > 0.9) this.play('bang.fuel', { t: t + 0.09, v: v * 0.42, rate: rate * 1.1, pan: pan * 0.7, cut, wet: d > 110, rank: 2 }); // and then its tank
    if (d < 95 && !air && kind !== 'fuel') {
      // it comes down on both sides of him
      const w = (0.75 * TASTE.debris * s * unit(1.2 - d / 95)) / (1 + d / 26);
      for (const e of [-0.45, 0.45]) this.play(metal && e > 0 ? 'debris.metal' : 'debris', { t: t + 0.25 + rnd() * 0.3, v: w * rr(0.8, 1.1), rate: rr(0.8, 1.15), pan: pan * 0.6 + e, cut: cut * 0.9, rank: 0.8 });
    }
    if (kind === 'ammo') {
      // the rest goes in the fire, one by one and then many
      const n = d < 400 ? 24 : 0,
        u = (1.15 * s) / (1 + d / 45);
      for (let i = 0; i < n; i++) {
        const at = 0.35 + 5.5 * rnd() ** 0.8;
        this.play('pop', { t: Math.max(0.31, t + at), v: u * rr(0.25, 1) * (1 - at / 8), rate: rr(0.6, 1.3), pan: pan + rr(-0.2, 0.2), cut, wet: d > 60, rank: 0.7 });
      }
      for (const at of [rr(0.5, 1), rr(1.4, 2.6)]) this.play('bang.small', { t: t + at, v: v * rr(0.3, 0.5), rate: rr(0.8, 1), pan, cut, wet: d > 60, rank: 1.5 });
    }
    const R = 17 * Math.sqrt(k);
    if (d < R && !hid) TASTE.ears && this.shut(unit((1.15 - d / R) * TASTE.ears), t);
  }
  // Too near: the ears close, and come back over a second. The blow itself is heard first. The radio sits in the headset and is not touched
  shut(k, wait) {
    const now = this.X.currentTime,
      t = now + wait;
    if (now < this.shutT && k < this.shutK) return;
    this.shutK = k;
    this.shutT = t + 0.6;
    const f = this.ear.frequency,
      hold = (0.18 + 0.4 * k) * TASTE.earsTime,
      to = 5200 * 0.1 ** k;
    f.cancelScheduledValues(now);
    f.setTargetAtTime(to, t + 0.07, 0.02);
    f.setTargetAtTime(20000, t + 0.07 + hold, (0.55 + 0.5 * k) * TASTE.earsTime);
    this.dip(this.own, 1 - 0.75 * k, hold, 0.28, t);
    const r = this.ringG.gain;
    r.cancelScheduledValues(now);
    r.setTargetAtTime(0.02 * TASTE.ring * k * k, t + 0.09, 0.03);
    r.setTargetAtTime(0, t + 0.09 + hold, 0.4);
    this.ringT = t + hold + 3;
    if (!this.ringOn) (this.ringOn = true), this.ring.connect(this.ringG);
  }
  // A new drone, or a new mission: his ears are open
  open() {
    if (!this.s.on || !this.ear) return;
    const t = this.X.currentTime;
    this.shutT = 0;
    for (const [p, v] of [[this.ear.frequency, 20000], [this.own.gain, 1], [this.world.gain, 1], [this.ringG.gain, 0]]) {
      p.cancelScheduledValues(t);
      p.setTargetAtTime(v, t, 0.05);
    }
  }

  // ---- once for every picture ----
  // Called by Sound.drone(), which is also called while the observer has the picture. fpv: he sees through his own drone
  frame(q, fpv) {
    const G = this.G;
    if (!G || !G.cam || !this.duck) return;
    const t = this.X.currentTime,
      dt = Math.min(0.1, Math.max(0, t - (this.last || t)));
    this.last = t;
    // in the opening film the motors belong to a drone that is only heard: it has no speed and no place but the camera's
    const film = !q.v;
    for (let i = 0; i < 3; i++) this.v[i] = fpv && !film ? q.v[i] : 0;
    let k = 0;
    for (const e of this.due) {
      if (e.at > t + 0.06) this.due[k++] = e;
      else (e.o.t = Math.max(0, e.at - t)), this.play(e.id, e.o);
    }
    this.due.length = k;
    if (this.ringOn && t > this.ringT) (this.ringOn = false), this.ring.disconnect();
    // the radio. Down fast, back slowly, and not between two words
    const V = G.ops && G.ops.radio && G.ops.radio.voice,
      talk = !!(V && V.busy && G.set.voice !== 'off');
    if (talk !== this.talk) {
      this.talk = talk;
      this.duck.gain.setTargetAtTime(talk ? TASTE.radioDuck : 1, t, talk ? 0.035 : 0.3);
      this.mid.gain.setTargetAtTime(talk ? -9 : 0, t, talk ? 0.035 : 0.3);
    }
    if (fpv && !this.fpv) this.open();
    this.fpv = fpv;
    this.room.frame(q, fpv, dt);
    if (film) return; // and nobody shouts there, and no far guns come into its music
    this.people.frame(dt);
    this.front.frame(dt);
  }
  // pause, the end, the menu: what is heard now rings out, what has not begun does not come
  quiet() {
    this.due.length = 0;
  }
}
// The end of the line: straight up to 0.7, and then softer and softer towards full scale, which is never reached
export function ceiling(X) {
  const w = X.createWaveShaper(),
    g = X.createGain(),
    n = 4097,
    c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = (i / (n - 1)) * 16 - 8,
      a = Math.abs(v);
    c[i] = Math.sign(v) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27));
  }
  g.gain.value = 1 / 8;
  w.curve = c;
  g.connect(w).connect(X.destination);
  return g;
}
