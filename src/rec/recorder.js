// Developer mode: every mission is written down from start to end, so that it can be flown again (test/replay.mjs), filmed (test/replayfilm.mjs)
// and looked into (test/analyse.mjs). Made by boot() in main.js, and only when developer mode is on: otherwise nothing here runs.
// It hangs itself on the game from outside: start, one step, the sticks, and what is chosen on a page while a mission is on.
import { Writer, FULL, FORMAT } from './pack.js';
import { sum, before, controls } from './state.js';
import { fresh } from './fresh.js';
const SOON = 5000, // ms between two pieces that are put away
  EVERY = 1, // seconds between two check sums
  // what is written down about an event, beside its name
  EV = {
    spawn: (e) => [e.frame],
    lost: (e) => [e.why, e.hit ? 1 : 0],
    strike: (e) => [e.hit ? 1 : 0, e.what || '', e.n || 0],
    kill: (e) => [e.what || '', e.n || 1, e.how || ''],
    hurt: (e) => [e.part || '', e.kind || '', e.fatal ? 1 : 0],
    request: (e) => [e.id],
    requestdone: (e) => [e.id, e.ok ? 1 : 0],
    home: () => [],
    nearmiss: (e) => [e.kind, e.d],
    dodged: (e) => [e.kind],
    checkpoint: (e) => [e.name || ''],
    end: (e) => [e.win ? 1 : 0],
  };
export class Recorder {
  // sink: open(meta, start), add(id, bytes), close(id, meta). See store.js
  constructor(G, MISSIONS, sink, info) {
    this.G = G;
    this.M = MISSIONS;
    this.sink = sink;
    this.info = info;
    this.on = null; // the flight that is written down now
    this.notes = [];
    this.deep = 0; // in a step, or in something that was chosen
    this.ms = 0; // the clock of the flight, for what must not follow the real one
    const S = STEADY,
      wrap = (o, k, f) => {
        const was = o[k];
        o[k] = function (...a) {
          return f.call(this, was, a);
        };
      },
      inside = (f) => {
        S.enter();
        this.deep++;
        try {
          return f();
        } finally {
          this.deep--;
          S.leave();
        }
      },
      // something the pilot chose on a page: done again at the same place
      act = (o, k, name = k) =>
        wrap(o, k, function (f, a) {
          const R = me;
          if (R.deep || !R.on) return f.apply(this, a);
          R.note('a', name, ...a.filter((x) => typeof x !== 'object' && typeof x !== 'function'));
          return inside(() => f.apply(this, a));
        }),
      me = this;
    this.inside = inside;
    for (const k of ['draw', 'warm'])
      wrap(G, k, function (f, a) {
        S.draw(1);
        try {
          return f.apply(this, a);
        } finally {
          S.draw(-1);
        }
      });
    wrap(G, 'start', function (f, a) {
      return me.start(() => f.apply(this, a), a);
    });
    wrap(G, 'toMenu', function (f, a) {
      me.stop();
      return f.apply(this, a);
    });
    act(G, 'pause');
    act(G, 'resume');
    act(G.camp, 'skip');
    act(G.world, 'weather');
    this.act = act;
    wrap(G, 'frameStep', function (f, a) {
      return me.step((dt) => f.call(this, dt), a[0]);
    });
    wrap(G, 'fly', function (f, a) {
      me.sub++;
      return f.apply(this, a);
    });
    // between the reading of the sticks and what they answer (Input.poll), so that the answer is given on the numbers that are written down
    wrap(G.input, 'gather', function (f, a) {
      f.apply(this, a);
      if (me.on) me.sticks(this);
    });
    G.clock = () => (this.on ? this.ms : performance.now());
    addEventListener('keydown', (e) => {
      if (!e.repeat && e.target.tagName !== 'INPUT' && e.target.tagName !== 'SELECT') this.note('k', e.code);
    });
    addEventListener('keyup', (e) => this.note('u', e.code));
    addEventListener('mousedown', (e) => !e.button && this.note('m'));
    addEventListener('blur', () => this.note('b'));
    addEventListener('resize', () => this.note('a', 'size', innerWidth, innerHeight));
    addEventListener(
      'click',
      (e) => {
        const b = e.target.closest && e.target.closest('#fail button');
        if (b) this.note('a', 'fail', [...b.parentElement.children].indexOf(b));
      },
      true,
    );
    addEventListener('pagehide', () => this.on && this.put(true));
    // a clip that he did not want to see
    G.bus.on('skip', (e) => this.note('e', 'skip', e.id || ''));
    for (const k in EV) G.bus.on(k, (e) => this.on && this.note('e', k, ...EV[k](e || {})));
  }
  note(...n) {
    if (this.on) this.notes.push(n);
  }
  start(go, args) {
    const me = this,
      G = this.G,
      half = this.on && this.now; // chosen in the middle of a step: the rest of that step belongs to the new flight
    if (this.on) this.stop('again');
    const s = before(G, this.M, args.filter((x) => typeof x === 'string')),
      dt = this.now ? this.now.us : 0;
    s.seed = 1 + Math.floor(Math.random() * 2e9);
    if (half) Object.assign(s, { half: [dt, this.sub - 1], ax: this.ax || [], bt: this.bt || 0 });
    s.t0 = Date.now();
    fresh(G);
    STEADY.begin(s.seed);
    this.ms = 1e5;
    G.ops.radio.voice.end = 0;
    this.notes = [];
    this.on = { s, w: new Writer(), t: 0, n: 0, c: 0, slow: 0, raw: 0, at: performance.now(), set: JSON.stringify(G.set), in: JSON.stringify(s.input), parts: 0, half: !!half, kind: G.input.kind };
    const r = this.inside(go);
    if (G.story && !this.story) {
      this.story = true;
      const P = Object.getPrototypeOf(G.story);
      this.act(P, 'rewind');
      // the parts, failures and new tries. Everything else a story notes can be had by flying it again
      const note = P.note;
      P.note = function (s) {
        if (me.on && /^(beat|fail|retry)/.test(s)) me.note('e', 'story', s);
        return note.call(this, s);
      };
    }
    this.on.id = this.sink.open(this.meta(), s);
    this.note('c', sum(G), 0);
    if (G.story && G.story.beat) this.note('e', 'story', 'beat ' + G.story.beat.id);
    this.on.at = performance.now(); // building the map is no slow picture
    return r;
  }
  sticks(I) {
    const A = I.axes,
      o = (this.ax ||= []);
    o.length = Math.min(16, A.length);
    for (let i = 0; i < o.length; i++) A[i] = (o[i] = Math.round((A[i] || 0) * FULL)) / FULL;
    let b = 0;
    for (let i = 0; i < I.buttons.length && i < 48; i++) if (I.buttons[i]) b += 2 ** i;
    this.bt = b;
  }
  step(go, dt) {
    const G = this.G,
      O = this.on;
    if (!O) return this.inside(() => go(dt));
    const T = performance.now(),
      raw = T - O.at;
    O.at = T;
    if (G.state !== 'fly' && G.state !== 'end') return go(dt); // the pause: nothing moves
    if (window.ui.cur === 'debrief') {
      this.stop();
      return go(dt);
    }
    // what may have been changed on the pages in the pause
    if (O.paused || O.kind !== G.input.kind) this.changed(O);
    const us = Math.max(1, Math.round(dt * 1e6)),
      now = (this.now = { us, raw: raw > us / 1000 + 4 && raw < 60000 ? Math.round(raw) : 0, notes: this.notes });
    this.notes = [];
    this.sub = 0;
    this.ms += us / 1000;
    this.ax ||= [];
    this.bt ||= 0;
    try {
      return this.inside(() => go(us / 1e6));
    } finally {
      this.now = null;
      if (this.on === O) this.write(O, now, raw);
      else if (this.on) this.on.half = false;
      this.took = performance.now() - T;
    }
  }
  write(O, now, raw) {
    const G = this.G;
    O.t += now.us / 1e6;
    O.n++;
    if (now.raw) O.slow++;
    O.raw = Math.max(O.raw, now.raw);
    if (G.state === 'pause') O.paused = true;
    if ((O.c += now.us / 1e6) >= EVERY) {
      O.c = 0;
      const q = G.q,
        r = (v) => Math.round(v * 1000) / 1000;
      this.notes.push(['c', sum(G), r(O.t), ...q.p.map(r), ...q.v.map(r), ...q.q.map(r)]);
    }
    // a slow picture: how long it was, and how much of the one before it was the game's own work
    if (raw > 30 && O.n > 2) this.notes.push(['e', 'slow', Math.round(raw), Math.round(this.took || 0)]);
    // what happened during the step stands after it, what was pressed before it stands before
    O.w.frame(now.us, this.ax, this.bt, now.raw, this.mix(now.notes));
    O.wait = (O.wait || 0) + Math.min(raw, 1000);
    if (O.wait > SOON) this.put();
  }
  // the notes of a step: first what was pressed before it, then what it led to
  mix(before) {
    const after = this.notes;
    this.notes = [];
    return after.length ? before.concat([['.']], after) : before;
  }
  changed(O) {
    const G = this.G,
      s = JSON.stringify(G.set),
      i = JSON.stringify(controls(G.input));
    const was = O.paused; // a key on a page of the pause was let go of by the game itself: say what is down now in any case
    O.paused = false;
    if (s !== O.set) this.note('a', 'set', JSON.parse((O.set = s)));
    if (was || i !== O.in || O.kind !== G.input.kind) this.note('a', 'input', JSON.parse((O.in = i)));
    O.kind = G.input.kind;
  }
  meta() {
    const G = this.G,
      O = this.on,
      F = G.result;
    return {
      ...this.info(),
      v: FORMAT,
      at: O.s.t0,
      id: G.mid,
      name: G.m.name,
      from: O.s.from && O.s.from.beat ? O.s.from.beat : '',
      sec: Math.round(O.t * 10) / 10,
      n: O.n,
      slow: O.slow,
      longest: O.raw,
      won: F ? (F.win ? 1 : 0) : null,
      why: F ? F.why || '' : O.why || '',
      part: G.story ? G.story.beat && G.story.beat.id : G.front ? G.front.part : '',
      tries: G.story ? Object.values(G.story.fails).reduce((a, b) => a + b, 0) : 0,
      danger: G.set.danger,
      controller: G.input.hasRadio ? G.input.id : 'Keyboard',
    };
  }
  put(now) {
    const O = this.on;
    O.wait = 0;
    const b = O.w.take();
    if (b.length) this.sink.add(O.id, b, this.meta(), now);
  }
  stop(why) {
    const O = this.on;
    if (!O) return;
    if (this.now) {
      // left in the middle of a step
      const n = this.now;
      O.t += n.us / 1e6;
      O.w.frame(n.us, this.ax, this.bt, n.raw, this.mix(n.notes).concat([['e', 'left', why || 'menu']]));
    } else if (this.notes.length) O.w.frame(0, this.ax || [], this.bt || 0, 0, this.mix([]));
    if (!this.G.result) O.why = why === 'again' ? 'started again' : 'left';
    this.put();
    this.sink.close(O.id, this.meta());
    this.on = null;
    this.notes = [];
  }
}
