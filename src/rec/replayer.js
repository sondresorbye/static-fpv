// Flies a recorded flight again, in a page that has just been loaded: in Node (test/replay.mjs) and in Chrome (test/replayfilm.mjs). Not part of
// the game's page. The page must have been loaded with what the flight started from, see prepare().
import { frames, FULL } from './pack.js';
import { sum } from './state.js';
export const prepare = (start) => {
  const store = { ...start.store };
  store['frontlinje.set'] = JSON.stringify({ ...start.set, dev: 1 });
  store['frontlinje.service'] = JSON.stringify(start.career);
  store['frontlinje.camp'] = JSON.stringify(start.camp);
  return store;
};
export class Replay {
  // o.fix: put the drone back where it was when it has come off the recorded way
  constructor(G, { start, bytes }, o = {}) {
    Object.assign(this, { G, M: REPLAY.MISSIONS, s: start, o, t: 0, n: 0, bad: [], sums: 0, done: false });
    this.it = frames(bytes);
    this.off = 0; // the furthest away from the recorded place, metres
    this.pic = 0;
    this.ax = [];
    this.bt = 0;
    const S = STEADY,
      I = G.input,
      me = this;
    for (const k of ['draw', 'warm']) {
      const f = G[k];
      G[k] = function (...a) {
        S.draw(1);
        try {
          return f.apply(this, a);
        } finally {
          S.draw(-1);
        }
      };
    }
    this.ms = 1e5;
    G.loop = () => {}; // nothing moves by itself
    window.ui.debrief = () => {}; // the recording is over before the report comes
    G.clock = () => this.ms;
    // only the reading is exchanged: what the sticks and the buttons mean is found out by the game itself
    I.gather = function () {
      this.axes = me.ax.map((v) => v / FULL);
      this.buttons = Array.from({ length: 48 }, (_, i) => Math.floor(me.bt / 2 ** i) % 2);
    };
    // it is the recording that says when, not the pages of the player who watches
    this.start0 = G.start;
    this.menu0 = G.toMenu;
    G.toMenu = () => void (this.done = true);
    G.start = () => void (this.done = true);
  }
  inside(f) {
    STEADY.enter();
    try {
      return f();
    } finally {
      STEADY.leave();
    }
  }
  input(c) {
    const I = this.G.input;
    I.kind = c.kind;
    I.id = c.id;
    I.std = c.std;
    I.cal = c.cal;
    Object.assign(I.k, c.k);
    I.keys = Object.fromEntries(c.keys.map((k) => [k, 1]));
    I.ans = { ...c.ans };
    I.held = c.held && { ...c.held };
  }
  begin() {
    const { G, s } = this,
      me = this,
      go = () => {
        this.start0.call(G, ...s.args);
        this.check(sum(G), null, 0);
      };
    Object.assign(G.set, s.set);
    G.career.r = JSON.parse(JSON.stringify(s.career));
    G.camp.mem.d = JSON.parse(JSON.stringify(s.camp));
    G.camp.from = s.from;
    this.M.front.back = s.back;
    G.ops.stake.fails = s.fails;
    for (const k in s.vars) if (STEADY.vars[k]) STEADY.vars[k].set(s.vars[k]);
    if (s.snd) G.snd.start();
    this.input(s.input);
    REPLAY.fresh(G);
    STEADY.begin(s.seed);
    G.ops.radio.voice.end = 0;
    if (!s.half) this.inside(go);
    else {
      // it was started again in the middle of a step: the rest of that step comes after it
      const fly = G.fly,
        [us, n] = s.half;
      let k = 0;
      this.ax = s.ax;
      this.bt = s.bt;
      G.state = 'fly';
      G.fly = function (dt) {
        if (k++ < n) return;
        G.fly = fly;
        me.input(s.input); // the reading of this step is in there already
        go();
      };
      this.inside(() => G.frameStep(us / 1e6));
    }
    return this;
  }
  check(now, want, t) {
    if (want === null) return (this.sum0 = now);
    this.sums++;
    if (now !== want) this.bad.push(t), (this.badn ||= this.n);
  }
  do([k, what, ...a]) {
    const { G } = this,
      I = G.input,
      F = () => (G.story ? G.story.failed : G.ops.stake.seq);
    if (k === 'k') {
      if (!I.keys[what]) (I.edge[what] = 1), I.count++, (I.code = what);
      I.keys[what] = 1;
    } else if (k === 'u') I.keys[what] = 0;
    else if (k === 'm') (I.edge.Mouse0 = 1), I.count++, (I.code = 'Mouse0');
    else if (k === 'b') I.keys = {};
    else if (k === 'a')
      this.inside(() => {
        if (what === 'pause' || what === 'resume') G[what]();
        else if (what === 'skip') G.camp.skip();
        else if (what === 'rewind') G.story.rewind();
        else if (what === 'weather') G.world.weather(...a);
        else if (what === 'fail') F() && (F()[a[0] ? 'home' : 'go'] = true);
        else if (what === 'set') Object.assign(G.set, a[0]);
        else if (what === 'input') this.input(a[0]);
        else if (what === 'size') this.o.size && this.o.size(...a);
      });
  }
  // one picture of the recording. Returns false when there are no more. onnote: every note as it comes, with the time
  step() {
    if (this.done) return false;
    const r = this.it.next();
    if (r.done) return (this.done = true), false;
    const { us, axes, buttons, raw, notes } = r.value,
      { G } = this;
    let i = notes.findIndex((n) => n[0] === '.');
    if (i < 0) i = notes.every((n) => /^[ce]$/.test(n[0])) ? 0 : notes.length;
    for (const n of notes.slice(0, i)) this.do(n), this.tell(n);
    this.raw = raw;
    if (us) {
      this.ax = axes;
      this.bt = buttons;
      this.ms += us / 1000;
      this.t += us / 1e6;
      this.n++;
      this.inside(() => G.frameStep(us / 1e6));
    }
    for (const n of notes) if (n[0] === 'c') this.compare(n);
    for (const n of notes.slice(i)) this.tell(n);
    return !this.done;
  }
  tell(n) {
    this.o.onnote && n[0] !== '.' && this.o.onnote(n, this.t);
  }
  compare([, want, t, x, y, z, ...rest]) {
    const q = this.G.q;
    if (x === undefined) return this.check(this.sum0, want, 0), void (this.sum0 !== want && (this.badstart = true));
    const now = sum(this.G);
    this.check(now, want, t);
    if (now === want) return;
    const d = Math.hypot(q.p[0] - x, q.p[1] - y, q.p[2] - z);
    this.off = Math.max(this.off, d);
    if (this.o.fix && !q.dead) {
      q.p = [x, y, z];
      q.v = rest.slice(0, 3);
      q.q = rest.slice(3, 7);
    }
  }
}
