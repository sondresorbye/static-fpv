import { identify } from './controllers.js';
// Radio input. Two independent routes: the Gamepad API, and WebHID which reads the USB reports straight from the radio.
const store = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem('frontlinje.' + k));
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('frontlinje.' + k, JSON.stringify(v));
    } catch {}
  },
};
export { store };
// The one way to answer the game with nothing but the sticks. A normal radio sends no switches at all before it is set up for it.
// Throttle all the way down, then roll right: yes. Roll left: no, back, pause. It counts from the middle and held for a moment, so a
// stick that was already over when the question came is no answer. Nothing in the game listens for it while a drone is flying, except a
// question that stands on the screen. Yes is Enter as well, so whatever waits for Enter has it.
export const YES = 'Throttle down, roll right',
  NO = 'Throttle down, roll left';
const HOLD = { yes: 0.3, no: 0.6 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const isRadio = (id) => /1209|4f54|edgetx|opentx|radiomaster|pocket|boxer|tx16|jumper|frsky|taranis|betafpv|flysky|joystick/i.test(id || '');
const A = (i, inv = false, min = -1, mid = 0, max = 1) => ({ i, inv, min, mid, max });
// feel: the throttle of a gamepad springs back to the middle, so the middle is where the drone hovers. See read().
// EdgeTX sends channel 1 to 8 as X Y Z Rx Ry Rz Slider Dial, and the usual channel order is roll, pitch, throttle, yaw.
export const presetFor = (id, std) =>
  std && identify(id, std).kind === 'pad'
    ? { name: 'Gamepad', r: A(2), p: A(3, true), t: A(1, true), y: A(0), arm: null, load: null, reset: { k: 'b', i: 9, on: 1, off: 0 }, drop: { k: 'b', i: 0, on: 1, off: 0, mom: true }, pause: { k: 'b', i: 8, on: 1, off: 0, mom: true }, pad: true, feel: 1 }
    : { name: isRadio(id) ? 'EdgeTX' : 'Standard', r: A(0), p: A(1), t: A(2), y: A(3), arm: null, load: null, reset: null };

// ---- HID report parsing ----
export function hidLayout(collections) {
  const best = new Map();
  const walk = (c) => {
    for (const r of c.inputReports || []) {
      let bits = 0;
      for (const it of r.items) bits += it.reportSize * it.reportCount;
      const b = best.get(r.reportId);
      if (!b || bits > b.bits) best.set(r.reportId, { bits, items: r.items });
    }
    (c.children || []).forEach(walk);
  };
  collections.forEach(walk);
  const out = new Map();
  for (const [id, r] of best) {
    const f = [];
    let bit = 0,
      extra = 0;
    for (const it of r.items)
      for (let n = 0; n < it.reportCount; n++, bit += it.reportSize) {
        if (it.isConstant) continue;
        const u = it.isRange ? it.usageMinimum + n : (it.usages || [])[Math.min(n, (it.usages || []).length - 1)];
        if (u === undefined) continue;
        const page = u >>> 16,
          us = u & 0xffff;
        if (page === 9) f.push({ k: 'b', i: us - 1, bit, size: it.reportSize });
        else if (page === 1 && us >= 0x30 && us <= 0x38) {
          let i = us - 0x30;
          if (f.some((q) => q.k === 'a' && q.i === i)) i = 9 + extra++;
          f.push({ k: 'a', i, bit, size: it.reportSize, lo: it.logicalMinimum, hi: it.logicalMaximum });
        } else if (page === 2) f.push({ k: 'a', i: 9 + extra++, bit, size: it.reportSize, lo: it.logicalMinimum, hi: it.logicalMaximum });
      }
    out.set(id, f);
  }
  return out;
}
function bits(dv, at, n) {
  let v = 0;
  for (let i = 0; i < n; i++) {
    const b = at + i;
    if (b >> 3 >= dv.byteLength) break;
    v += ((dv.getUint8(b >> 3) >> (b & 7)) & 1) * 2 ** i;
  }
  return v;
}
export function hidParse(fields, dv, axes, buttons) {
  for (const f of fields) {
    let v = bits(dv, f.bit, f.size);
    if (f.k === 'b') {
      buttons[f.i] = v ? 1 : 0;
      continue;
    }
    if (f.lo < 0 && v >= 2 ** (f.size - 1)) v -= 2 ** f.size;
    axes[f.i] = clamp(((v - f.lo) / (f.hi - f.lo || 1)) * 2 - 1, -1, 1);
  }
}

export class Input {
  constructor() {
    this.axes = [];
    this.buttons = [];
    this.kind = 'keys';
    this.id = '';
    this.std = false;
    this.cal = null;
    this.keys = {};
    this.k = { t: 0, r: 0, p: 0, y: 0 };
    this.hid = null;
    this.hw = ''; // vendor:product, when it is read straight from the USB
    this.hover = 0.27; // the throttle that carries this drone, set before each read in flight. Only for a throttle that springs back
    this.rate = 0;
    this._cnt = 0;
    this._t0 = performance.now();
    this._ts = 0;
    this.lost = false;
    this.onlost = null;
    this.onfound = null;
    this.edge = {};
    this.count = 0; // keys and clicks so far, and the last one
    this.code = '';
    this.forceKeys = false;
    this.yes = this.no = false; // in this frame
    this.fresh();
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (!this.keys[e.code]) {
        this.edge[e.code] = 1;
        this.count++;
        this.code = e.code;
      }
      this.keys[e.code] = 1;
      if (/Arrow|Space|Page/.test(e.code) && this.captureKeys) e.preventDefault();
    });
    addEventListener('keyup', (e) => {
      this.keys[e.code] = 0;
    });
    addEventListener('mousedown', (e) => {
      if (e.button) return;
      this.edge.Mouse0 = 1;
      this.count++;
      this.code = 'Mouse0';
    });
    addEventListener('blur', () => {
      this.keys = {};
    });
    addEventListener('gamepaddisconnected', (e) => {
      if (this.kind === 'pad' && e.gamepad.index === this.idx) this._drop();
    });
    if (navigator.hid) {
      navigator.hid.addEventListener('disconnect', (e) => {
        if (this.hid === e.device) {
          this.hid = null;
          this._drop();
        }
      });
      navigator.hid
        .getDevices()
        .then((d) => {
          if (d[0]) this.openHid(d[0]).catch(() => {});
        })
        .catch(() => {});
    }
  }
  // what it is: name, kind (radio, pad, other), and if its axes are known
  get who() {
    if (!this._who || this._who.id !== this.id || this._who.hw !== this.hw) this._who = { id: this.id, hw: this.hw, ...identify(this.id, this.std, this.hw) };
    return this._who;
  }
  get hasRadio() {
    return this.kind !== 'keys';
  }
  _drop() {
    this.kind = 'keys';
    this.lost = true;
    this.idx = -1;
    this.onlost && this.onlost(this.id);
  }
  _use(kind, id, std) {
    this.kind = kind;
    this.id = id;
    this.std = std;
    this.lost = false;
    // the second name is what older versions called it
    this.cal = store.get('cal.' + id) || store.get('cal.' + id.replace('(direct USB)', '(USB direkte)').replace('USB radio', 'USB-radio')) || presetFor(id, std);
    if (this.cal.pad && !this.cal.feel) this.cal.feel = 1; // saved before gamepads got a throttle of their own
    this.onfound && this.onfound(id);
  }
  save() {
    store.set('cal.' + this.id, this.cal);
  }
  async askHid() {
    // needs a click
    if (!navigator.hid) throw new Error('This browser has no WebHID. Use Chrome.');
    const d = await navigator.hid.requestDevice({ filters: [{ vendorId: 0x1209 }, { usagePage: 1, usage: 4 }, { usagePage: 1, usage: 5 }] });
    if (!d.length) return false;
    await this.openHid(d[0]);
    return true;
  }
  async openHid(d) {
    if (!d.opened) await d.open();
    const lay = hidLayout(d.collections);
    this.hid = d;
    this.axes = [];
    this.buttons = [];
    d.addEventListener('inputreport', (e) => {
      const f = lay.get(e.reportId) || [...lay.values()][0];
      if (!f) return;
      hidParse(f, e.data, this.axes, this.buttons);
      this._cnt++;
    });
    this.hw = [d.vendorId, d.productId].map((n) => (n || 0).toString(16).padStart(4, '0')).join(':');
    this._use('hid', (d.productName || 'USB radio') + ' (direct USB)', false);
  }
  // a new question: the stick has to start from the middle again
  fresh() {
    this.ans = { mid: false, t: 0, was: '' };
    this.yes = this.no = false;
  }
  answer(dt) {
    if (this.yes) this.edge.Enter = 0; // nobody asked
    this.yes = this.no = false;
    if (!this.hasRadio || this.forceKeys || !this.cal) return;
    const A = this.ans,
      c = this.read(0),
      is = (c.spring ? c.tFull < 0.1 : c.t < 0.05) && Math.abs(c.r) > 0.8 && Math.abs(c.p) < 0.6 ? (c.r > 0 ? 'yes' : 'no') : '';
    if (Math.abs(c.r) < 0.35) A.mid = true;
    A.t = is && is === A.was ? A.t + dt : 0;
    A.was = is;
    if (!is || !A.mid || A.t < HOLD[is]) return;
    A.mid = false;
    this[is] = true;
    if (is === 'no') return;
    this.edge.Enter = 1;
    this.count++;
    this.code = 'Enter';
  }
  poll(dt = 1 / 60) {
    this.gather();
    this.answer(dt);
    this.halt();
  }
  // The switch for pause, true for one frame: this.pause. A spring button counts when it goes down, a switch that stays counts both ways.
  // Nothing chosen: any button that has no other job, and then only in the air (free), where no button does anything else.
  halt() {
    const c = this.cal,
      was = this.held;
    this.pause = this.free = false;
    if (!this.hasRadio || this.forceKeys || !c) return void (this.held = null);
    const s = c.pause,
      on = this.sw(s),
      own = ['arm', 'load', 'reset', 'drop', 'reward'].map((k) => (c[k] && c[k].k === 'b' ? c[k].i : -1));
    this.held = { s, on, b: this.buttons.slice() };
    if (!was || was.s !== s) return;
    if (s) this.pause = s.mom ? on && !was.on : on !== was.on;
    else if (!c.pad) this.pause = this.free = this.buttons.some((v, i) => v && !was.b[i] && !own.includes(i));
  }
  gather() {
    const now = performance.now();
    if (now - this._t0 > 1000) {
      this.rate = Math.round((this._cnt * 1000) / (now - this._t0));
      this._cnt = 0;
      this._t0 = now;
    }
    if (this.hid) return;
    let pads = [];
    try {
      pads = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((g) => g && g.connected && g.axes.length >= 2);
    } catch {}
    if (!pads.length) {
      if (this.kind === 'pad') this._drop();
      return;
    }
    let g = pads.find((p) => p.index === this.idx && p.id === this.id) || pads.find((p) => isRadio(p.id)) || pads[0];
    // the one that was flown with is gone and there is another: that is a loss first, or he would fly on with a thing that lies on the table
    if (this.kind === 'pad' && g.id !== this.id) return this._drop();
    if (this.kind !== 'pad') {
      this.hw = '';
      this.idx = g.index;
      this._use('pad', g.id, g.mapping === 'standard');
    }
    if (g.timestamp !== this._ts) {
      this._ts = g.timestamp;
      this._cnt++;
    }
    this.axes = Array.from(g.axes);
    this.buttons = g.buttons.map((b) => (b.pressed ? 1 : b.value > 0.5 ? 1 : 0));
  }
  ax(c) {
    if (!c) return 0;
    const v = this.axes[c.i] ?? 0;
    let n = v >= c.mid ? (v - c.mid) / Math.max(0.05, c.max - c.mid) : (v - c.mid) / Math.max(0.05, c.mid - c.min);
    n = clamp(n, -1, 1);
    return c.inv ? -n : n;
  }
  lin(c) {
    const v = this.axes[c.i] ?? 0;
    const n = clamp((v - c.min) / Math.max(0.05, c.max - c.min), 0, 1);
    return c.inv ? 1 - n : n;
  }
  sw(s) {
    if (!s) return null;
    const v = s.k === 'b' ? this.buttons[s.i] || 0 : (this.axes[s.i] ?? 0);
    return Math.abs(v - s.on) < Math.abs(v - s.off);
  }
  read(dt) {
    // roll, pitch, yaw in -1..1, throttle 0..1
    const c = this.cal,
      db = (v, d) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));
    if (this.kind !== 'keys' && c && !this.forceKeys) {
      const d = c.pad ? 0.08 : 0.004,
        lin = this.lin(c.t);
      if (c.pad && c.feel) return this.thumbs(c, lin);
      return {
        r: db(this.ax(c.r), d),
        p: db(this.ax(c.p), d),
        y: db(this.ax(c.y), d),
        t: c.pad ? Math.max(0, db(lin * 2 - 1, d)) : lin < 0.008 ? 0 : lin,
        tFull: lin,
        arm: this.sw(c.arm),
        load: this.sw(c.load),
        reset: this.sw(c.reset),
        drop: this.sw(c.drop),
        reward: this.sw(c.reward),
      };
    }
    const K = this.keys,
      k = this.k,
      h = (a, b) => (K[a] ? 1 : 0) - (K[b] ? 1 : 0),
      to = (n, v, s) => {
        k[n] += clamp(v - k[n], -s * dt, s * dt);
      };
    to('r', h('ArrowRight', 'ArrowLeft') * 0.75, 4);
    to('p', h('ArrowUp', 'ArrowDown') * 0.75, 4);
    to('y', h('KeyD', 'KeyA') * 0.7, 5);
    const tw = h('KeyW', 'KeyS');
    k.t = clamp(k.t + tw * dt * 0.8, 0, 1);
    to('v', 0.5 + tw * 0.4, 3);
    if (!(k.v >= 0)) k.v = 0.5;
    return { r: k.r, p: k.p, y: k.y, t: k.t, tFull: k.v, arm: null, load: null, reset: null, drop: null, reward: null, keys: true };
  }
  // Thumb sticks: short, and never quite still. A wider dead middle, slow round the middle and the whole way out at the end. The throttle in the
  // middle is hovering, all the way down is off and all the way up is full. main.js turns the rates down a little too (c.spring).
  thumbs(c, lin) {
    const D = 0.1,
      cut = (v) => (Math.abs(v) < D ? 0 : (v - Math.sign(v) * D) / (1 - D)),
      soft = (v) => ((v = cut(v)), v * (0.4 + 0.6 * v * v)),
      x = cut(lin * 2 - 1),
      h = this.hover;
    return {
      r: soft(this.ax(c.r)),
      p: soft(this.ax(c.p)),
      y: soft(this.ax(c.y)),
      t: x < 0 ? h * (1 + x) : h + (1 - h) * x * (0.45 + 0.55 * x * x),
      tFull: lin,
      spring: true,
      arm: this.sw(c.arm),
      load: this.sw(c.load),
      reset: this.sw(c.reset),
      drop: this.sw(c.drop),
      reward: this.sw(c.reward),
    };
  }
  hitKey(c) {
    const v = this.edge[c];
    this.edge[c] = 0;
    return !!v;
  }
}

// Calibration: learns range, channel and direction by watching what moves.
// from: start at this step and keep the rest of the calibration, to add a switch later.
export class Wizard {
  constructor(inp, from = 0) {
    this.in = inp;
    this.step = this.from = from;
    this.t = 0;
    this.lo = [];
    this.hi = [];
    this.base = null;
    this.res = {};
    this.used = new Set();
    this.hold = 0;
    this.wait = false;
    this.done = false;
    const w = inp.who;
    // a gamepad's throttle rests in the middle. For one nobody knows, the second step finds out
    this.spring = w.kind === 'pad' || !!(from && inp.cal && inp.cal.pad);
    this.ask = w.kind === 'other';
    this.std = w.kind === 'pad' && inp.std; // its buttons are known, only the sticks are measured
    if (from)
      for (const [k, c] of Object.entries(inp.cal || {}))
        if (c && c.i !== undefined && Wizard.KEYS[from - 6] !== k) this.used.add(c.k === 'b' ? 'b' + c.i : c.i);
  }
  static KEYS = ['arm', 'load', 'reset', 'drop', 'reward', 'pause']; // the optional switches, from step 6
  static STEPS = [
    ['Move the sticks in big circles', 'Take both all the way out to every corner, a couple of times around.'],
    ['Let go of the sticks, throttle all the way down', 'Keep them still for a moment.'],
    ['Throttle all the way up', 'Push and hold.'],
    ['Yaw all the way right', 'Push and hold.'],
    ['Pitch all the way forward', 'Push and hold.'],
    ['Roll all the way right', 'Push and hold.'],
    ['Flip the switch you want to arm with', 'From off to on. Optional: if you skip this, the drone arms itself when the throttle is down.'],
    ['Flip the switch for the payload safety', 'From safe to live. Optional: if you skip this, the payload goes live 40 meters from the base.'],
    ['Flip or press for a new drone', 'Optional. When the drone lies still, throttle down and roll right does the same.'],
    ['Switch for dropping', 'A short press or a flip. Drops one grenade each time. Optional: E and the left mouse button always work.'],
    ['Switch for support', 'Optional. Calls in overwatch, drone swarm and artillery when they are ready. Without it, throttle down and roll right between two drones does the same.'],
    ['Press or flip for pause', 'Optional. Works while the drone is flying too. Without it, any free button pauses in the air.'],
  ];
  get text() {
    if (this.step === 1 && this.spring) return ['Let go of both sticks', 'Keep your thumbs off them for a moment.'];
    return Wizard.STEPS[this.step] || ['Done', ''];
  }
  get steps() {
    return this.std ? 6 : Wizard.STEPS.length;
  }
  // where the sticks go in this step, for the picture: [yaw, throttle, roll, pitch], or 'round'
  get way() {
    const t = this.spring ? 0 : -1;
    return ['round', [0, t, 0, 0], [0, 1, 0, 0], [1, t, 0, 0], [0, t, 0, 1], [0, t, 1, 0]][this.step] || null;
  }
  get optional() {
    return this.step >= 6;
  }
  next() {
    this.step++;
    this.t = 0;
    this.hold = 0;
    this.snap = null;
    if (this.from || this.step >= this.steps) this.finish();
  }
  update(dt) {
    if (this.done) return;
    const a = this.in.axes,
      b = this.in.buttons;
    this.t += dt;
    if (this.step === 0) {
      a.forEach((v, i) => {
        this.lo[i] = Math.min(this.lo[i] ?? v, v);
        this.hi[i] = Math.max(this.hi[i] ?? v, v);
      });
      this.moved = a.filter((_, i) => this.hi[i] - this.lo[i] > 1.1).length;
      this.progress = Math.min(1, this.moved / 4) * Math.min(1, this.t / 4);
      if (this.moved >= 4 && this.t > 4) return this.next();
      // some send only a part of the range. They are let through when they have had their time
      const part = a.filter((_, i) => this.hi[i] - this.lo[i] > 0.4).length;
      if (part >= 4 && this.t > 10) this.next();
      return;
    }
    if (this.step === 1) {
      if (!this.ref || a.some((v, i) => Math.abs(v - this.ref[i]) > 0.03)) {
        this.ref = a.slice();
        this.hold = 0;
      }
      this.hold += dt;
      this.progress = this.hold / 1.2;
      if (this.hold > 1.2) {
        this.base = a.slice();
        this.next();
      }
      return;
    }
    if (this.step <= 5) {
      const name = ['t', 'y', 'p', 'r'][this.step - 2];
      let bi = -1,
        bd = 0.55;
      a.forEach((v, i) => {
        const w = this.hi[i] - this.lo[i],
          d = Math.abs(v - this.base[i]) * (name === 't' && !this.spring && !this.ask ? 0.5 : 1) * (w > 0.4 && w < 1.1 ? 2 / w : 1);
        if (!this.used.has(i) && d > bd && w > 0.4) {
          bd = d;
          bi = i;
        }
      });
      if (bi >= 0 && bi === this.cand) this.hold += dt;
      else {
        this.cand = bi;
        this.hold = 0;
      }
      this.progress = this.hold / 0.4;
      if (this.hold > 0.4) {
        const up = a[bi] > this.base[bi];
        this.res[name] = { i: bi, inv: !up, min: this.lo[bi], max: this.hi[bi], mid: name === 't' ? (this.lo[bi] + this.hi[bi]) / 2 : this.base[bi] };
        // nobody knows this one: did the throttle rest in the middle of its way?
        if (name === 't' && this.ask) this.spring = Math.abs(this.base[bi] - (this.lo[bi] + this.hi[bi]) / 2) < 0.15 * (this.hi[bi] - this.lo[bi]);
        this.used.add(bi);
        this.next();
      }
      return;
    }
    if (!this.snap) {
      if (this.t < 0.5) return;
      this.snap = { a: a.slice(), b: b.slice() };
    }
    this.progress = 0;
    const key = Wizard.KEYS[this.step - 6];
    a.forEach((v, i) => {
      if (!this.used.has(i) && Math.abs(v - this.snap.a[i]) > 0.6) {
        this.f = { k: 'a', i, on: v, off: this.snap.a[i] };
      }
    });
    b.forEach((v, i) => {
      if (v !== (this.snap.b[i] || 0) && !this.used.has('b' + i)) this.f = { k: 'b', i, on: v, off: this.snap.b[i] || 0 };
    });
    if (this.f) {
      this.hold += dt;
      const now = (this.f.k === 'a' ? a : b)[this.f.i] || 0,
        back = /^(drop|pause)$/.test(key) && Math.abs(now - this.f.off) < 0.3; // let go again: a spring switch, where only the press counts
      if (back) this.f.mom = true;
      if (/^(drop|pause)$/.test(key) ? back || this.hold > 0.9 : this.hold > 0.25) {
        if (!back && this.f.k === 'a') this.f.on = a[this.f.i];
        this.res[key] = this.f;
        this.used.add(this.f.k === 'a' ? this.f.i : 'b' + this.f.i);
        this.f = null;
        this.next();
      }
    }
  }
  finish() {
    this.done = true;
    const r = this.res;
    if (this.from) {
      Object.assign(this.in.cal, r);
      return this.in.save();
    }
    const own = this.std ? presetFor(this.in.id, true) : {};
    this.in.cal = {
      name: 'Kalibrert',
      ...own,
      ...r,
      arm: r.arm || null,
      load: r.load || null,
      reset: r.reset || own.reset || null,
      drop: r.drop || own.drop || null,
      reward: r.reward || null,
      pause: r.pause || own.pause || null,
      pad: this.spring,
      ...(this.spring ? { feel: 1 } : {}),
      done: true,
    };
    this.in.save();
  }
}
