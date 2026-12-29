import { Reel } from './story/clip.js';
import { LINE } from './story/clipplan.js';
import { clamp, rng } from './util.js';
import { roadX } from './world.js';
import { FRAMES } from './quad.js';
import { store } from './input.js';
import { LANES, nodeZ, place } from './frontpos.js';
import { Front, NEST, MAXMEN } from './front.js';
import { Dressing } from './fronttypes.js';
import { frontMap } from './frontmap.js';
import { TUNE } from './stake.js';
import { save, load, saved, forget, numbers } from './frontsave.js';
import { TrenchEnd } from './trench.js';
import { jamSide, jamSpot } from './jam.js';
import { LINES, spot, LANEVOICE, textOf, cap } from './lines.js';
// "The Front Line": about ten minutes on a front that lives. front.js runs the battle, this file is the director: it keeps
// something that matters going on, asks for help on the radio, and lets the answer (or the silence) have consequences.
export const LEVELS = [
  // adv: the balance without help. pool: our reserves. cap: most enemies at once. air: how many shoot at the drone at once.
  // time: factor on the time limits. back: seconds before the enemy fills a gap. stock: drones to start with.
  { name: 'Calm', adv: -0.24, pool: 80, cap: 36, air: 3, time: 1.3, back: 32, stock: { strike: 9, seven: 3, bomber: 1 }, hit: 0.5, wave: 0 },
  { name: 'Normal', adv: -0.38, pool: 62, cap: 42, air: 5, time: 1, back: 24, stock: { strike: 6, seven: 2, bomber: 1 }, hit: 0.7, wave: 0.35 },
  { name: 'Hard', adv: -0.52, pool: 50, cap: 48, air: 7, time: 0.85, back: 18, stock: { strike: 4, seven: 2, bomber: 1 }, hit: 0.9, wave: 0.7 },
];
export const LENGTH = 600;
const level = () => clamp(store.get('front.level') ?? 1, 0, 2),
  WEATHER = ['summer', 'summer', 'gray', 'gold', 'wind'],
  KEYS = [
    ['strike', '5"', 'Digit1'],
    ['seven', '7"', 'Digit2'],
    ['bomber', 'Grenade', 'Digit3'],
  ],
  clock = (s) => Math.max(0, (s / 60) | 0) + ':' + String(Math.max(0, (s % 60) | 0)).padStart(2, '0');
const newPlan = () => {
  const seed = (Math.random() * 1e9) | 0,
    R = rng(seed),
    any = (a) => a[(R() * a.length) | 0];
  return { seed, start: any([[1, 1, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1], [1, 1, 1]]), effort: (R() * 3) | 0, weather: any(WEATHER), used: false };
};

// What is said about a request: ids in lines.js. k: where ("w1"), l: whose voice ("west"), what: the kind of vehicle, n: squads
const TEXT = {
  mg: {
    ask: [(q) => 'fr.mg.ask.a.' + q.k, (q) => 'fr.mg.ask.b.' + q.k, (q) => 'fr.mg.ask.c.' + q.k],
    ok: [(q) => 'fr.mg.ok.a.' + q.l, (q) => 'fr.mg.ok.b.' + q.l, () => 'fr.mg.ok.c'],
    no: [(q) => 'fr.mg.no.a.' + q.l, () => 'fr.mg.no.b'],
  },
  assault: {
    ask: [(q) => 'fr.as.ask.a.' + q.k, (q) => `fr.as.ask.b.${q.l}.${q.k}`, (q) => ['fr.squads.n' + q.n, 'fr.to.' + q.k]],
    ok: [(q) => 'fr.as.ok.a.' + q.l, (q) => 'fr.as.ok.b.' + q.l, () => 'fr.as.ok.c'],
    no: [],
  },
  gather: {
    ask: [(q) => 'fr.ga.ask.' + q.l],
    ok: [() => 'fr.ga.ok'],
    no: [],
  },
  breach: { ask: [], ok: [], no: [] },
  probe: { ask: [(q) => 'fr.pr.ask.' + q.l], ok: [], no: [] },
  armour: {
    ask: [(q) => ['fr.ar.ask.a.' + q.what, 'fr.to.' + q.k], (q) => `fr.ar.ask.b.${q.what}.${q.l}`, (q) => ['fr.ar.ask.t.' + q.what, 'fr.ar.ask.c.' + q.k]],
    ok: [(q) => 'fr.ar.ok.a.' + q.what, (q) => `fr.ar.ok.b.${q.what}.${q.l}`],
    no: [(q) => 'fr.ar.no.' + q.l],
  },
  mortar: {
    ask: [(q) => `fr.mo.ask.a.${q.what}.${q.l}`, (q) => `fr.mo.ask.b.${q.what}.${q.l}`],
    seen: [(q) => 'fr.mo.seen.' + q.what],
    ok: [(q) => 'fr.mo.ok.' + q.l, (q) => 'fr.mo.ok.b.' + q.what],
    no: [(q) => 'fr.mo.no.' + q.l],
  },
  trucks: { ask: [() => 'fr.tr.ask.a', () => 'fr.tr.ask.b'], ok: [() => 'fr.tr.ok.a', () => 'fr.tr.ok.b'], no: [() => 'fr.tr.no'] },
  wounded: { ask: [(q) => 'fr.wo.ask.a.' + q.l, (q) => 'fr.wo.ask.b.' + q.l], ok: [() => 'fr.wo.ok.a', () => 'fr.wo.ok.b'], no: [() => 'fr.wo.no'] },
  jammer: { ask: [() => 'fr.jm.ask.a', () => 'fr.jm.ask.b'], ok: [() => 'fr.jm.ok'], no: [() => 'fr.jm.no'] },
  carrier: { ask: [() => 'fr.ca.ask.a', () => 'fr.ca.ask.b'], ok: [() => 'fr.ca.ok'], no: [() => 'fr.ca.no'] },
};
const isSquad = (ids) => LANEVOICE.includes(LINES[ids[0]].by);
const WHAT = { tank: 'Tank', ifv: 'Carrier', mortarpit: 'Mortar', gun: 'Field gun' };
// The battle in six parts, each with its own task. In each there is one thing that decides it, and it is not the nearest one. Command says
// which when the part begins. rest: a breather with a checkpoint in it. script: [seconds into the part, what, where, more]. where: e the
// lane of the main attack, a and b the two others, c the center, s and t the two sides. id: another entry can lean on it (needs).
// kinds: what may come when everything else is done.
const REST = { id: 'breath', max: 0, gap: [99, 99], kinds: {}, rest: 1 },
  QUIET = { max: 4, gap: [99, 99], kinds: { wounded: 2, mortar: 1 } };
const ACTS = [
  // break open: the gun pins the squad that could have stopped the attack. With the gun gone they do it alone
  { id: 'build', key: 'gun', name: 'Break the gun', to: 78, ...QUIET, script: [[1, 'probe', 'b'], [2, 'mg', 'a', { id: 'gun' }], [5, 'assault', 'a', { n: 2, needs: 'gun', at: 150 }]] },
  { ...REST, to: 94 },
  // choose: a carrier with two squads in it, or people on foot. One drone stops the carrier while they still sit in it
  { id: 'peak', key: 'two', name: 'The full carrier', to: 176, ...QUIET, script: [[1, 'probe', 'a'], [2, 'armour', 'e', { load: 2, tank: 0 }], [14, 'probe', 'b']] },
  { ...REST, to: 194 },
  // race: they gather, and trucks are on the road behind them. The first truck blocks the road. If they get through, a tank comes later
  { id: 'again', key: 'trucks', name: 'The trucks', to: 280, ...QUIET, script: [[1, 'gather', 'a', { n: 2 }], [3, 'trucks', 'b'], [4, 'probe', 'e']] },
  { ...REST, to: 298 },
  // escort: our carrier brings men who hold the center for the rest of the battle, if the road is cleared in time
  { id: 'storm', key: 'carrier', name: 'Our carrier', to: 388, ...QUIET, hard: 1, script: [[1, 'gather', 's', { n: 3 }], [8, 'carrier', 'c'], [10, 'probe', 't']] },
  { ...REST, to: 406 },
  // bring down: two tanks, one on each side. Only the big drones stop them from the front, and there are not many
  { id: 'storm2', key: 'tanks', name: 'Two tanks', to: 492, ...QUIET, kinds: { ...QUIET.kinds, jammer: 2 }, hard: 1, script: [[1, 'armour', 's', { tank: 1 }], [5, 'probe', 'c'], [22, 'armour', 't', { tank: 1 }]] },
  { ...REST, to: 508 },
  // hold off: three attacks, one after the other. The men from the carrier take care of the one in the center
  { id: 'final', key: 'last', name: 'Until the relief', to: LENGTH, ...QUIET, hard: 1, script: [[1, 'gather', 's', { n: 2 }], [15, 'gather', 'c', { n: 3 }], [30, 'gather', 't', { n: 2 }]] },
];
export const PARTS = ACTS.filter((a) => !a.rest).length;

export class Director {
  constructor(G, plan, lv) {
    this.G = G;
    this.lv = lv;
    this.F = new Front(G, plan, lv);
    this.F.onflip = (l, d, side) => this.flipped(l, d, side);
    this.plan = plan;
    this.R = this.F.R;
    this.rr = this.F.rr;
    this.req = [];
    this.act = -1;
    this.todo = [];
    this.t0 = 0;
    this.debt = 0;
    this.k = 0; // the clock of the parts
    this.slip = 0;
    this.in_ = [];
    this.part = 1; // the one that is played now
    this.done = -1; // the breather whose checkpoint is taken
    this.level = level();
    this.next = 9;
    this.id = 0;
    this.last = {};
    this.said = {};
    this.queue = [];
    this.qt = 0;
    this.tally = { asked: 0, ok: 0, no: 0 };
    this.rockets = [];
    this.stock = { ...lv.stock };
    if (!FRAMES.bomber) delete this.stock.bomber;
    this.pick = 'strike';
    this.supply = 60;
    this.pickT = 26;
    this.quiet = 0;
    this.quietMax = 0;
    this.line = []; // time line for the tests: [t, what]
    this.lostT = 0;
  }
  keyHint() {
    return { gun: 'Take the machine gun first. Then our squad stops them.', two: 'Hit the carrier before the men get out of it.', trucks: 'Hit them while they gather, then the first truck.', carrier: 'Hit them while they gather, then clear the road.', tanks: 'Save the big drones for the tanks.', last: 'Hit each attack while it is still gathering.' }[(ACTS.filter((a) => !a.rest)[this.part - 1] || {}).key];
  }
  note(s) {
    this.line.push([Math.round(this.F.t), s]);
  }
  one(a, k) {
    // never the same sentence twice in a row
    let i = (this.R() * a.length) | 0;
    if (a.length > 1 && this.said[k] === i) i = (i + 1) % a.length;
    this.said[k] = i;
    return a[i];
  }
  // ids: a line in lines.js, or a few for one message. who: the squad that speaks, for the screen
  radio(ids, urgent, who) {
    if (!ids || this.G.ops.stake.fin) return; // it is decided, and that has been said
    const s = { ids: [].concat(ids), who };
    // only calls for help and what decides something may wait their turn. Other news is said now or not at all.
    if (urgent) this.queue.push({ ...s, t: this.F.t, rank: 2 });
    else if (!this.queue.length) this.queue.push({ ...s, t: this.F.t, rank: 1 });
    if (this.queue.length > 3) this.queue.splice(this.queue.findIndex((q) => q.rank < 2) < 0 ? 0 : this.queue.findIndex((q) => q.rank < 2), 1);
  }
  // the words for a request
  words(r, k) {
    const T = TEXT[r.type][k];
    return T && T.length ? [].concat(this.one(T, r.type + k)({ k: spot(r.l, r.d), l: LANEVOICE[r.l], n: Math.min(4, r.n || 1), what: r.what })) : null;
  }
  // the squad that talks for this part of the front, on the screen
  squadName(r) {
    const L = this.F.squads.find((s) => s.side && s.n && s.l === r.l && s.alive);
    return r.squad || (L ? 'Squad ' + L.n : undefined);
  }
  say(r, k, urgent) {
    const ids = this.words(r, k);
    if (ids) this.radio(ids, urgent, isSquad(ids) ? this.squadName(r) : undefined);
    return ids;
  }

  // ---- every step ----
  update(dt) {
    const F = this.F,
      t = (this.t = F.t);
    F.update(dt);
    this.qt -= dt;
    if (this.queue.length && this.qt < 0) {
      const q = this.queue[0],
        R = this.G.ops.radio;
      if (t - q.t > (q.rank > 1 ? 9 : 4)) this.queue.shift(); // no longer news
      else if (R.rank && R.voice.left > 0.2) this.qt = 0.2; // somebody is in the middle of a sentence
      else if (R.say(q.ids, { rank: q.rank, wait: 0.1, who: q.who })) {
        this.queue.shift();
        this.qt = Math.max(2.8, R.voice.length(q.ids) + 0.4);
      } else this.qt = 0.2;
    }
    this.fly(dt);
    // the clock of the parts stands still while something that decides this part is still going on
    const N = ACTS[this.act];
    if (!N || this.k + dt < N.to) this.k += dt;
    else if (this.busy() && this.slip < TUNE.front.over) this.slip += dt;
    else this.k = N.to + 0.001;
    const k = this.k;
    let a = ACTS.findIndex((x) => k < x.to);
    if (a < 0) a = ACTS.length - 1;
    if (a !== this.act) this.enter(a);
    this.script(dt);
    for (const r of this.req) this.follow(r, dt);
    this.req = this.req.filter((r) => !r.over);
    this.next -= dt;
    const A = ACTS[a];
    F.tide = TUNE.front.tide[A.id];
    F.force = TUNE.front.force * (1 + TUNE.front.grow * (this.part - 1)); // every wave is heavier than the last
    if (A.rest && this.done !== a && !this.G.ops.stake.fin) {
      // the checkpoint comes when it is quiet, or at the latest when the breather is over. Never when the trench is falling
      const calm = !this.req.some((r) => r.told) && !F.squads.some((s) => !s.side && s.order === 'attack' && s.alive),
        left = A.to - k;
      if (left < 3) F.rest(left, true);
      if ((calm && left < (this.rested || 0) - 3) || left < 1.5) {
        this.done = a;
        F.steady(true);
        this.deliver();
        this.lostT = 0;
        this.part++;
        save(this, this.part, ACTS[a + 1].name);
        this.note('CHECKPOINT ' + this.part);
        this.G.bus?.emit('checkpoint', { part: this.part, of: PARTS, name: ACTS[a + 1].name });
      }
    }
    if (this.next < 0 && this.req.length < A.max && k < LENGTH - 28) {
      const k = this.choose(A);
      this.next = k ? this.rr(...A.gap) : 2;
    }
    // is anything going on?
    const live = this.req.some((r) => r.told) || F.squads.some((s) => s.order === 'attack' && s.alive);
    this.quiet = live ? 0 : this.quiet + dt;
    this.quietMax = Math.max(this.quietMax, this.quiet);
    if (this.quiet > 12 && !A.rest && !this.todo.length && this.req.length < A.max) this.next = Math.min(this.next, 0.5);
    this.logistics(dt);
    this.breach(dt);
  }
  // is something going on that this part is about?
  busy() {
    return !ACTS[this.act]?.rest && (this.F.f.some((f) => f < 0) || this.req.some((r) => r.main && !r.over));
  }
  // They are in our trench. There is a short time to throw them out: the pilot must hit them there.
  breach(dt) {
    const F = this.F;
    let t = 0;
    for (let l = 0; l < 3; l++) {
      if (F.f[l] >= 0) {
        this.in_[l] = null;
        continue;
      }
      const S = F.squads.filter((s) => !s.side && s.l === l && !s.kind),
        n = S.reduce((a, s) => a + (s.lost || 0), 0),
        B = (this.in_[l] ||= { t: 0, n });
      if (!B.t) this.start('breach', l, { quiet: 1, wait: 0.4 });
      B.t += dt;
      t = Math.max(t, B.t);
      if (n - B.n >= TUNE.front.crowd) {
        for (const s of S) s.fierce = s.roll = false;
        F.flip(l, 1);
        F.help(l, 0.3);
      }
    }
    this.lostT = t;
  }
  // what belongs to this part comes when it should, or a little later if there is no room for it yet
  script(dt) {
    const e = this.plan.effort,
      F = this.F,
      at = this.t - this.t0;
    this.todo = this.todo.filter((q) => {
      const [t, type, w, o] = q;
      if (at < t || (q.w = (q.w || 0) - dt) > 0) return true;
      q.w = 1;
      let l = { e, a: (e + 1) % 3, b: (e + 2) % 3, c: 1, s: e === 1 ? (this.plan.seed & 1) * 2 : e, t: e === 1 ? 2 - (this.plan.seed & 1) * 2 : 2 - e }[w];
      if (type !== 'carrier' && type !== 'trucks' && F.f[l] < 0) return at < t + 16; // that trench is lost for the moment
      return !this.start(type, l, { ...o }) && at < t + 16;
    });
  }
  enter(a) {
    this.act = a;
    this.t0 = this.t;
    this.todo = (ACTS[a].script || []).map((q) => q.slice());
    // the trucks that got through have brought it
    if (this.debt && ACTS[a].id === 'storm') this.todo.push([14, 'armour', 't', { tank: 1 }]);
    this.slip = 0;
    this.next = ACTS[a].gap[0] + (this.todo.length ? 0 : -6); // the same each time
    const F = this.F,
      id = ACTS[a].id;
    this.note('ACT ' + id);
    // what decides this part, and what it costs to leave it
    const key = ACTS[a].key;
    if (key) this.radio(key === 'last' && F.garr ? 'fr.part.last.g' : 'fr.part.' + key, true);
    if (id === 'breath') {
      if (!this.lostT) this.radio('fr.act.breath');
      this.rested = ACTS[a].to - this.t;
      F.rest(this.rested);
      F.steady();
      this.pickT = Math.min(this.pickT, 1); // the pickup with the drones
      // calls that are open are finished, new ones are not made
      this.soon = null;
    }
  }
  counter(l) {
    const F = this.F;
    F.pool += 8;
    F.help(l, 0.35);
    const z = nodeZ(l, Math.min(3, F.f[l] + 1)); // all three lanes may be at the last step already
    F.screen(LANES[l].x, (z + nodeZ(l, F.f[l])) / 2 - 10, 34);
    F.barrage(1, LANES[l].x, z, 6, 26, 1.5);
    this.start('mg', l, {});
    const o = [0, 1, 2].filter((i) => i !== l && F.f[i] < 3 && Math.abs(i - l) === 1)[0];
    if (o !== undefined) F.push(o);
    this.next = 14;
  }
  // which request comes next
  choose(A) {
    const F = this.F,
      t = this.t,
      c = [];
    const busy = (k, l) => this.req.some((r) => r.type === k && (l === undefined || r.l === l)),
      tanks = F.guns.filter((g) => !g.side && g.v.alive && (g.kind === 'tank' || g.kind === 'ifv')).length,
      room = F.men() < MAXMEN - 12 && F.count(0) < this.lv.cap - 6;
    for (const [k, w] of Object.entries(A.kinds))
      for (let l = 0; l < 3; l++) {
        let q = w * (this.last[k] !== undefined ? clamp((t - this.last[k]) / 70, 0.12, 1) : 1.3) * (l === this.plan.effort ? 1.5 : 1);
        if (k === 'mg') {
          if (busy('mg') || busy('assault', l) || !F.lead(l, 4) || F.f[l] > 2 || F.guns.some((g) => g.crew && g.l === l && g.v.alive && !g.quiet)) continue;
        } else if (k === 'assault') {
          if (busy('assault', l) || F.f[l] < 0 || (!room && !F.squads.some((s) => !s.side && !s.kind && s.l === l && s.order === 'hold' && s.alive >= 4))) continue;
          if (busy('assault')) q *= 0.35;
        } else if (k === 'armour') {
          if (tanks > 1 || t < 60 || F.f[l] < 0 || busy('armour')) continue;
        } else if (k === 'mortar') {
          if (busy(k) || F.f[l] < 0 || l !== 1 + ((this.id % 3) - 1)) continue;
        } else if (k === 'trucks') {
          if (l || busy(k) || t > 470) continue;
        } else if (k === 'jammer') {
          if (l || F.guns.some((g) => g.kind === 'jammer' && g.v.alive)) continue;
        } else if (k === 'wounded') {
          if (busy(k) || F.f[l] < 1 || F.f[l] > 1 || !room) continue;
        } else if (k === 'carrier') {
          if (l !== 1 || busy(k) || F.f[1] < 1 || F.f[1] > 2 || !F.ifv || !F.ifv.v.alive || F.ifv.out) continue;
        }
        c.push([q, k, l]);
      }
    let s = 0;
    for (const x of c) s += x[0];
    s *= this.R();
    for (const x of c) if ((s -= x[0]) <= 0) return this.start(x[1], x[2], {});
    return null;
  }

  // ---- the requests ----
  start(type, l, o) {
    const F = this.F,
      r = { type, l, d: F.f[l], t0: this.t, t: 0, T: 80, wait: 5, label: '', over: false, ...o, id0: o && o.id, id: ++this.id };
    if (this['go_' + type](r) === false) return null;
    this.last[type] = this.t;
    r.T *= type === 'wounded' ? 1 : this.lv.time;
    this.req.push(r);
    this.note('+ ' + type + ' ' + LANES[l].id);
    return r;
  }
  follow(r, dt) {
    r.t += dt;
    if (!r.told && r.t > r.wait) {
      r.told = true;
      r.text = r.quiet ? '' : textOf(this.say(r, 'ask', true));
      if (!r.quiet) this.tally.asked++;
      this.G.bus?.emit('request', { id: r.id, text: r.text, p: this.where(r) });
      // what this part is about, once: in the corner, because the battle goes on
      const m = !r.quiet && r.main && this.part !== this.shown && r.marks()[0];
      if (m) (this.shown = this.part), this.part > 1 && this.reel.show(LINE.part(this.G, m));
    }
    if (r.run) r.run(dt);
    const s = r.test();
    if (s === null) return;
    r.over = true;
    r.won = s;
    if (r.id0 && s) this.freed = this.act; // the squad that was pinned is free, for the rest of this part
    this.note((s ? 'OK ' : 'LOST ') + r.type + ' ' + LANES[r.l].id + ' ' + Math.round(r.t) + ' s');
    if (!r.told) return;
    this.tally[s ? 'ok' : 'no']++;
    this.say(r, s ? 'ok' : 'no', true);
    if (s) {
      this.F.shaken[r.l] = Math.max(this.F.shaken[r.l], this.t + 40);
      this.G.score += 150;
      this.give(r);
    }
    this.G.bus?.emit('requestdone', { id: r.id, ok: s });
    (s ? r.ok : r.no)?.();
  }
  where(r) {
    const m = r.marks()[0];
    return m ? [m.x, m.y, m.z] : [LANES[r.l].x, 0, nodeZ(r.l, r.d)];
  }
  event(w, text, l) {
    // ground that changes hands again later was not decisive
    if (l !== undefined) for (const e of this.F.events) if (e.l === l) e.w = Math.sign(e.w) * 0.5;
    this.F.events.push({ t: this.t, w, text, l });
  }
  // New drones come up in the breathers, and only then. Whoever wastes them has none when the next wave comes.
  deliver() {
    const S = this.stock,
      A = this.lv.stock,
      N = TUNE.front.drones;
    for (const k in S) S[k] = Math.max(A[k], Math.min(A[k] + N.over, S[k] + N[k]));
  }
  // one more for every call that is answered
  give(r) {
    const S = this.stock;
    if (r.type === 'armour' || r.type === 'trucks' || r.type === 'carrier') S.seven = Math.min(this.lv.stock.seven + 2, S.seven + 1);
    else S.strike = Math.min(this.lv.stock.strike + 3, S.strike + 1);
  }
  mark(x, z, y, label, o = {}) {
    return { x, y: (y ?? this.G.world.base(x, z)) + 2.6, z, label, main: true, ...o };
  }
  left(r) {
    return ' ' + clock(r.T - r.t);
  }
  crew(l, x, z, n, r = 1.2, o = {}) {
    const s = this.F.squad(0, l, 0, n, { kind: 'crew', ...o });
    for (let i = 0; i < n; i++) {
      const m = this.F.recruit(s, x + this.rr(-r, r), z - this.rr(0.3, r + 0.6));
      m.deep = 1;
      m.brave = Math.max(m.brave, 0.4);
    }
    this.F.centre(s);
    return s;
  }
  // where a machine gun can see the ground our squad has to cross
  spot(l) {
    const F = this.F,
      W = this.G.world,
      f = F.f[l],
      z0 = nodeZ(l, f),
      z1 = nodeZ(l, f + 1),
      X = LANES[l].x;
    let b = null,
      bs = -1e9;
    for (let i = 0; i < 40; i++) {
      const x = X + this.rr(-42, 42),
        z = f === 1 ? this.rr(z0 - 165, z0 - 105) : z1 + this.rr(-16, 16),
        y = W.base(x, z);
      if (W.solids.get(x, z) || W.tree([x, y + 1, z], 2) || Math.abs(x - roadX(z)) < 7) continue;
      const n = F.C.nodes[l][f + 2].some((q) => Math.hypot(q.x - x, q.z - z) < 4) ? 1 : 0;
      let s = -n * 2 + (y - W.base(X, z0)) * 0.05 + this.R() * 0.5;
      for (const d of [8, 30, 55, 80]) for (const e of [-18, 18]) if (z0 - d > z + 20 && W.sees(x, y + 1.4, z, X + e, W.base(X + e, z0 - d) + 0.9, z0 - d)) s += 0.5;
      if (s > bs) {
        bs = s;
        b = [x, z];
      }
    }
    return b;
  }
  go_mg(r) {
    if (r.d > 2) return false; // there is no position ahead to cover
    const F = this.F,
      s = F.lead(r.l, 3),
      p = this.spot(r.l);
    if (!s || !p) return false;
    const yaw = Math.atan2(LANES[r.l].x - p[0], nodeZ(r.l, r.d) - p[1]),
      g = F.car(NEST(), p[0], p[1], yaw, 0, { l: r.l }),
      c = this.crew(r.l, p[0] - Math.sin(yaw) * 0.6, p[1] - Math.cos(yaw) * 0.5, 2, 0.5);
    g.crew = c.men;
    g.v.crew = c.men[0]; // the way threats.js mans its nests
    g.want = s;
    r.g = g;
    r.squad = 'Squad ' + s.n;
    r.T = 85;
    r.wait = 8;
    // the squad goes over the top and gets no further
    F.give(s, 'attack', r.d + 1);
    s.stop = 40;
    s.pin = g;
    r.marks = () => [this.mark(g.v.x, g.v.z, g.v.y, 'Machine gun' + this.left(r), { u: g.v })];
    r.test = () => (!g.v.alive || g.quiet ? true : r.t > r.T || F.f[r.l] !== r.d ? false : null);
    r.ok = () => {
      F.help(r.l, 0.34);
      F.barrage(1, LANES[r.l].x, nodeZ(r.l, r.d + 1), 3, 22);
      if (r.d === 1) F.screen(LANES[r.l].x, nodeZ(r.l, r.d) - 95);
      for (const m of s.men) m.sup = Math.min(m.sup, 0.4);
      // the squad that was pinned goes back to its place, and is there when the attack comes
      if (r.id0) s.alive && F.give(s, 'back', r.d);
      else if (s.alive && F.f[r.l] === r.d) {
        F.push(r.l);
        F.give(s, 'attack', r.d + 1);
        s.stop = 40;
        s.sx = LANES[r.l].x - 20;
      }
      this.event(3, `Machine gun at ${place(r.l, r.d).the} destroyed`);
    };
    r.no = () => {
      F.help(r.l, -0.22);
      if (s.alive) F.give(s, 'back', Math.max(-1, F.f[r.l]));
      this.event(-2, `${r.squad} had to turn back at ${place(r.l, r.d).the}`);
      // it stays, and covers the next attack
      if (F.count(0) < this.lv.cap - 6) this.soon = [this.t + 10, r.l];
    };
  }
  go_assault(r) {
    const F = this.F;
    if (r.d < 0) return false;
    r.n = r.n || 2;
    const A = r.men || F.assault(r.l, r.n, r.at ? { at: Array.isArray(r.at) ? r.at : [LANES[r.l].x, nodeZ(r.l, r.d) - r.at - 60] } : {});
    r.main = true;
    for (const s of A) s.roll = true;
    if (!A.length) return false;
    r.n = A.length;
    const n0 = A.reduce((a, s) => a + s.alive, 0);
    r.T = 230 / this.lv.time;
    r.wait = 6;
    r.due = () => {
      let z = -1e3;
      for (const s of A) if (s.alive && s.order === 'attack') z = Math.max(z, s.cz);
      return Math.max(0, nodeZ(r.l, Math.max(0, r.d)) - z) / 1.6; // they walk
    };
    r.marks = () => {
      const s = A.filter((q) => q.alive && q.order === 'attack').sort((a, b) => b.cz - a.cz)[0];
      return s ? [this.mark(s.cx, s.cz, undefined, 'Attack on ' + place(r.l, r.d).the, { r: 16, kind: 'goal' })] : [];
    };
    // Where our people are free to fight, or the men from the carrier are, they stop it without help when it gets close
    const free = () => (r.needs && this.freed === this.act) || (r.l === 1 && F.garr);
    r.run = () => {
      const on = A.filter((s) => s.fierce && s.alive > 1);
      if (free() && !r.free) for (const s of on) if (s.stage === 'fight' || s.stage === 'assault') (s.fierce = false), (s.broken = 3), (r.free = true), F.barrage(1, s.cx, s.cz, 2, 9, 0.5);
      if (r.free) for (const s of on) (s.fierce = false), (s.broken ||= 3);
      // it has taken a position, and goes on to the next
      if (F.f[r.l] < r.d) {
        r.d = F.f[r.l];
        r.roll = r.t + 5;
      }
      if (r.roll && r.t > r.roll && r.d >= 0 && on.length) {
        r.roll = 0;
        for (const s of on) F.give(s, 'attack', r.d);
      }
    };
    r.test = () => {
      if (F.f[r.l] < 0) return false;
      if (A.some((s) => s.fierce && s.alive > 1)) return null;
      return A.some((s) => s.order === 'attack' && s.alive > 1) && r.t < r.T ? null : true;
    };
    r.ok = () => {
      F.help(r.l, 0.16);
      this.event(2, `The attack on ${place(r.l, r.d).the} was stopped`);
      if (F.adv[r.l] > 0.05) this.chance(r.l);
    };
  }
  // They gather in dead ground first. One drone there stops all of them
  go_gather(r) {
    const F = this.F;
    if (r.d < 0) return false;
    const P = F.pack(r.l, r.n);
    if (!P) return false;
    r.main = true;
    r.wait = 3;
    r.T = 1e3;
    const go = TUNE.front.gather;
    r.due = () => go - r.t;
    r.marks = () => [this.mark(P.x + clamp(P.of[0].cx - P.x, -40, 40), Math.min(P.z, P.of[0].cz), undefined, 'Gathering ' + clock(Math.max(0, go - r.t)), { r: 9 })];
    r.test = () => {
      if (P.broken || !P.of.some((s) => s.alive > 1)) return true;
      if (r.t < go) return null;
      for (const s of P.of) {
        s.pack = null;
        F.give(s, 'attack', F.f[r.l]);
      }
      this.radio('fr.ga.go', true);
      this.start('assault', r.l, { men: P.of, n: P.of.length, quiet: 1 });
      r.told = false; // neither won nor lost yet
      return false;
    };
    r.ok = () => {
      F.help(r.l, 0.3);
      this.event(3, `The attack on ${place(r.l, r.d).the} was broken up before it began`);
      this.chance(r.l);
    };
  }
  // They are in the trench: where to hit them, and how long there is
  go_breach(r) {
    const F = this.F;
    r.T = 1e3;
    r.due = () => 0; // nothing is worse
    r.marks = () => {
      const s = F.squads.filter((q) => !q.side && q.l === r.l && q.alive && !q.kind).sort((a, b) => b.cz - a.cz)[0];
      return s ? [this.mark(s.cx, s.cz, undefined, 'In our trench ' + clock(Math.max(0, TUNE.front.lost - this.lostT)), { r: 14, kind: 'goal' })] : [];
    };
    r.test = () => (F.f[r.l] >= 0 ? true : null);
  }
  // A few men who feel their way forward. They take nothing. They are the nearest ones, and the worst place to spend a drone
  go_probe(r) {
    const F = this.F;
    if (r.d < 0) return false;
    const z = nodeZ(r.l, r.d),
      s = F.spawn(0, r.l, 4, { x: LANES[r.l].x + this.rr(-26, 26), z: z - this.rr(120, 135) });
    F.give(s, 'attack', r.d);
    s.stop = 62;
    s.probe = true;
    r.wait = 4;
    r.T = this.rr(38, 44);
    r.due = () => 500; // they take nothing
    r.marks = () => (s.alive ? [this.mark(s.cx, s.cz, undefined, 'Probe, ' + s.alive + (s.alive > 1 ? ' men' : ' man'), { r: 10, kind: 'goal' })] : []);
    r.run = () => {
      if (r.t > r.T && s.order === 'attack') F.give(s, 'back', Math.min(3, F.f[r.l] + 1));
    };
    r.test = () => (!s.alive ? true : r.t > r.T + 3 ? ((r.told = false), false) : null);
  }
  go_armour(r) {
    const F = this.F,
      X = [-96, roadX(150) + 2, 128][r.l],
      tank = r.tank ?? this.R() < (ACTS[this.act]?.hard ? 0.5 : 0.25),
      zs = r.d >= 2 ? -250 : -205,
      stop = r.d >= 2 ? -150 : r.d === 1 ? nodeZ(r.l, 1) - 82 : nodeZ(r.l, 0) - 95,
      path = [];
    if (r.d < 0) return false;
    for (let z = zs; z <= Math.min(stop, -70); z += 14) path.push([roadX(z), z]);
    if (stop > -70) {
      if (r.l === 1) for (let z = -56; z <= stop; z += 14) path.push([roadX(z), z]);
      else path.push([roadX(-50) + (X - roadX(-50)) * 0.35, -34], [X, 30], [X + this.rr(-14, 14), 110], [X, stop]);
    }
    r.what = tank ? 'tank' : 'ifv';
    const g = F.car(r.what, roadX(zs - 6), zs - 6, 0, 0, { path, speed: tank ? 7.5 : r.load ? 6 : 8.5, l: r.l });
    r.g = g;
    r.wait = 3;
    r.T = 400;
    const stay = r.load ? 40 : TUNE.front.tank;
    const lead = F.lead(r.l, 1);
    r.main = true;
    r.due = () => (r.arr ? r.arr + stay - r.t : stay + Math.max(0, stop - g.v.z) / (tank ? 7.5 : r.load ? 6 : 8.5));
    r.marks = () => [this.mark(g.v.x, g.v.z, g.v.y, WHAT[r.what] + (r.load && !r.arr ? ', ' + r.load * 6 + ' men in it' : r.arr ? ' ' + clock(r.arr + stay - r.t) : ''), { u: g.v })];
    r.run = () => {
      if (!g.v.arrived || r.arr) return;
      r.arr = r.t;
      // they get out, and from now on the carrier is the smaller problem
      if (r.load) {
        this.radio('fr.ar.out', true);
        this.start('assault', r.l, { n: r.load, at: [g.v.x, g.v.z - 6], quiet: 1 });
      }
    };
    r.test = () => (!g.v.alive ? true : F.f[r.l] < 0 || (r.arr && r.t > r.arr + stay) ? false : null);
    r.ok = () => {
      F.help(r.l, 0.36);
      for (const s of F.squads) if (!s.side && s.l === r.l && s.order === 'attack') s.alive < 5 && F.give(s, 'back', Math.min(3, F.f[r.l] + 1));
      F.shaken[r.l] = this.t + 40;
      this.event(3, `${WHAT[r.what]} at ${place(r.l, r.d).the} destroyed`);
      this.chance(r.l);
    };
    r.no = () => {
      F.help(r.l, -0.2);
      if (r.load) return;
      if (F.f[r.l] === r.d && r.d >= 0) {
        // it shoots the position to pieces
        for (let i = 0; i < 5; i++) F.barrage(0, LANES[r.l].x, nodeZ(r.l, r.d), 1, 30, 0.3);
        if (r.d > 0) F.flip(r.l, 0);
        // and those who came behind it go on to the trench
        this.start('assault', r.l, { n: 2, at: [g.v.x, g.v.z - 10], quiet: 1 });
      }
      this.event(-3, `${WHAT[r.what]} drove us out of ${place(r.l, r.d).the}`);
    };
    r.squad = lead && lead.n ? 'Squad ' + lead.n : undefined;
  }
  go_mortar(r) {
    const F = this.F,
      W = this.G.world;
    let p = null;
    for (let i = 0; i < 80 && !p; i++) {
      const x = this.rr(-190, 230),
        z = F.f[r.l] >= 2 ? this.rr(-250, -205) : this.rr(-150, -84),
        y = W.base(x, z);
      if (!W.solids.get(x, z) && !W.tree([x, y + 1, z], 3) && Math.abs(x - roadX(z)) > 9 && W.height(x, z) > y - 0.3) p = [x, z];
    }
    if (!p) return false;
    r.what = this.R() < 0.3 ? 'gun' : 'mortarpit';
    const g = F.car(r.what, p[0], p[1], this.rr(-0.25, 0.25), 0, { l: r.l });
    g.kind = 'mortarpit';
    g.on = true;
    const c = this.crew(r.l, p[0], p[1] - 0.6, 3, r.what === 'gun' ? 2 : 1);
    F.mortarL = r.l;
    r.g = g;
    r.T = 125;
    r.wait = 7;
    const off = [this.rr(-34, 34), this.rr(-22, 22)];
    F.arty[0] = 1.5;
    r.marks = () => (r.seen ? [this.mark(g.v.x, g.v.z, g.v.y, WHAT[r.what] + this.left(r), { u: g.v })] : [this.mark(p[0] + off[0], p[1] + off[1], undefined, 'Search here: ' + WHAT[r.what].toLowerCase() + this.left(r), { r: 62 })]);
    r.run = () => {
      const q = this.G.q.p;
      if (!r.seen && r.told && (r.t > 48 || (Math.hypot(q[0] - p[0], q[2] - p[1]) < 85 && !this.G.q.dead && W.sees(...q, p[0], g.v.y + 1.4, p[1])))) {
        r.seen = true;
        this.say(r, 'seen');
      }
    };
    r.test = () => (!g.v.alive || !c.men.some((m) => m.alive) ? true : r.t > r.T ? false : null);
    r.ok = () => {
      g.on = false;
      g.quiet = true;
      F.help(r.l, 0.26);
      this.event(2, `${WHAT[r.what]} behind their trench destroyed`);
      this.chance(r.l);
    };
    r.no = () => {
      F.help(r.l, -0.2);
      F.barrage(0, LANES[r.l].x, nodeZ(r.l, F.f[r.l]), 5, 32, 1.2);
      this.event(-2, `${WHAT[r.what]} kept shelling ${place(r.l, F.f[r.l]).the}`);
      r.g.until = this.t + 60;
    };
  }
  go_trucks(r) {
    const F = this.F,
      path = [];
    for (let z = -520; z <= -72; z += 14) path.push([roadX(z), z]);
    const T = [0, 1, 2].map((i) => {
      const z = -500 - i * 17;
      return F.car('truck', roadX(z), z, 0, 0, { path: path.filter((p) => p[1] > z + 6), speed: 6.2 });
    });
    r.T = 400;
    r.wait = 4;
    r.d = 1;
    r.main = true;
    const up = () => T.filter((g) => g.v.alive);
    r.due = () => Math.max(0, -110 - Math.max(...up().map((g) => g.v.z))) / 6.2;
    r.marks = () => {
      const g = up().sort((a, b) => b.v.z - a.v.z)[0];
      return g ? [this.mark(g.v.x, g.v.z, g.v.y, (g === T[0] ? 'First truck of ' : 'Truck, ') + up().length + (g === T[0] ? '' : ' left'), { u: g.v })] : [];
    };
    r.test = () => {
      const a = up().filter((g) => g.v.arrived || g.v.v < 0.2 && g.v.z > -110).length;
      if (!T[0].v.alive && T[0].v.z < -80) {
        // it burns across the road, and nobody gets past
        for (const g of up()) (g.v.want = 0), (g.home = this.t + 5);
        return true;
      }
      return !up().length ? true : a >= 2 || (a && a === up().length) ? a < 2 : null;
    };
    r.ok = () => {
      for (let l = 0; l < 3; l++) F.help(l, 0.17);
      F.need = [-26, -26, -26];
      this.event(3, 'Supply trucks stopped on the main road');
      this.chance(this.best());
    };
    r.no = () => {
      for (let l = 0; l < 3; l++) F.help(l, -0.12);
      this.event(-2, 'Supply trucks got through to the enemy');
      this.debt = 1;
      for (const g of up()) g.home = this.t + 25;
    };
  }
  // A jammer moves up behind their line. It covers their trench and what comes down the road until somebody takes it, or it is called back.
  go_jammer(r) {
    const F = this.F,
      G = this.G,
      foes = F.squads.filter((s) => !s.side && s.alive).map((s) => [s.cx, s.cz]).concat(F.guns.filter((g) => !g.side && g.v.alive).map((g) => [g.v.x, g.v.z])),
      p = jamSpot(G.world, this.R, [-300, 300, -270, Math.max(...F.f) >= 2 ? -190 : -140], foes, 170, 110);
    if (!p) return false;
    const x = roadX(p.z - 90),
      g = F.car('jammer', x, p.z - 90, 0, 0, { path: [[(x + p.x) / 2, p.z - 45], [p.x, p.z]], speed: 6, reach: 170 });
    g.quiet = true; // no weapon of its own
    const at = { x: p.x, y: G.world.base(p.x, p.z), z: p.z };
    r.g = g;
    r.d = 2;
    r.wait = 5;
    r.T = 150;
    r.marks = () => [this.mark(g.v.x, g.v.z, g.v.y, 'Jammer' + this.left(r), { u: g.v })];
    r.run = () => {
      g.v.known ||= r.told;
      if (!r.told || r.side !== undefined) return;
      // which way in is open, from where they stand as it is said
      const U = G.units,
        shoot = F.guns.filter((q) => q.v !== g.v && !q.quiet && q.v.alive).map((q) => q.v),
        men = F.squads.filter((s) => !s.side).flatMap((s) => s.men);
      r.side = jamSide({ ...at, reach: 170 }, [...shoot, ...men].map((q) => [q.x, q.z, U.reach(q, 5)]).filter((q) => q[2]), nodeZ(1, Math.max(0, F.f[1])));
      if (r.side) this.radio(['fr.jm.' + r.side], true);
    };
    r.test = () => (!g.v.alive ? true : r.t > r.T ? false : null);
    r.ok = () => {
      for (let l = 0; l < 3; l++) F.help(l, 0.12);
      this.event(2, 'Their jammer was taken off the air');
      this.chance(this.best());
    };
    r.no = () => {
      for (let l = 0; l < 3; l++) F.help(l, -0.07);
      this.event(-1, 'Their jammer covered them for minutes');
      g.home = this.t + 60;
    };
  }
  go_wounded(r) {
    const F = this.F,
      s = F.lead(r.l, 4);
    if (!s) return false;
    const L = LANES[r.l],
      z0 = nodeZ(r.l, 1) + 9,
      z1 = nodeZ(r.l, 0) + 9,
      x0 = L.x + this.rr(-14, 14),
      b = F.squad(1, r.l, 1, 2, { kind: 'bed' });
    for (const k of [0, 1]) {
      const m = F.recruit(b, x0, z0 + (k ? -1.25 : 1.25));
      m.carry = 2.15;
      m.run = 1;
      m.fast = 1;
    }
    F.centre(b);
    r.bed = { x: x0, z: z0, yaw: 0, risk: 0 };
    r.squad = 'Squad ' + s.n;
    // they come from the side, close enough to be a danger at once
    const w = r.l === 2 ? -1 : r.l === 0 ? 1 : this.R() < 0.5 ? -1 : 1,
      H = F.spawn(0, r.l, 5, { x: L.x + w * 62, z: z0 - 92, s: { why: 'hunt' } });
    F.give(H, 'attack', 1);
    H.sx = L.x + w * 38;
    H.stop = 22;
    r.T = 400;
    r.wait = 3;
    r.due = () => (H.alive ? 30 : 300); // he is being shot at, or he is on his way
    r.marks = () => {
      const o = [this.mark(r.bed.x, r.bed.z, undefined, 'Stretcher', { own: true })];
      if (H.alive) o.unshift(this.mark(H.cx, H.cz, undefined, 'Shooting at the stretcher', { r: 12, kind: 'goal' }));
      return o;
    };
    r.run = (dt) => {
      const B = r.bed,
        near = H.alive && Math.hypot(H.cx - B.x, H.cz - B.z) < 150 && H.sup < 0.6;
      if (near) B.risk += dt * (0.0075 + 0.004 * H.alive) * (this.lv.time > 1 ? 0.7 : 1);
      const [m, n] = b.men;
      if (!m.alive || !n.alive) return;
      const j = B.z + 2.15 * dt * (B.stop > 0 ? 0 : 1),
        dx = L.x + (r.l === 1 ? -16 : 0) - B.x;
      B.stop = (B.stop || 0) - dt;
      if (B.stop < -9 && near && this.R() < dt * 0.12) B.stop = this.rr(1, 2.2);
      const vx = clamp(dx, -0.35, 0.35) * dt * (B.stop > 0 ? 0 : 1);
      B.yaw = Math.atan2(vx, j - B.z || 1e-4);
      B.x += vx;
      B.z = j;
      [m, n].forEach((q, i) => {
        const e = (i ? -1 : 1) * 1.45;
        q.x = B.x + Math.sin(B.yaw) * e;
        q.z = B.z + Math.cos(B.yaw) * e;
        q.y = this.G.world.height(q.x, q.z);
        q.tx = q.x;
        q.tz = q.z + 9;
        q.runT = 0;
        q.yaw = B.yaw;
        q.run = B.stop > 0 ? 0 : 1;
        q.fast = 1;
        q.wait = 0;
      });
    };
    r.test = () => {
      const [m, n] = b.men;
      if (r.bed.risk > 1 && m.alive) F.kill(this.R() < 0.5 ? m : n);
      if (!m.alive || !n.alive) return false;
      return r.bed.z > z1 ? true : null;
    };
    const done = () => {
      r.bed.over = this.t;
      b.leave = 0;
      for (const m of b.men) {
        m.carry = 0;
        m.run = 0;
      }
      b.kind = '';
      b.d = 0;
      F.give(b, 'hold', Math.min(0, F.f[r.l]));
    };
    this.bed = r.bed;
    r.ok = () => {
      done();
      F.pool += 3;
      F.help(r.l, 0.2);
      this.event(1, `Stretcher from ${L.the} got in safely`);
    };
    r.no = () => {
      done();
      F.help(r.l, -0.14);
      this.event(-1, `Stretcher from ${L.the} did not make it`);
    };
  }
  go_carrier(r) {
    const F = this.F,
      W = this.G.world,
      v = F.ifv.v;
    // a crater or a hole beside the road, ahead of our position
    const z = nodeZ(1, F.f[1]) - this.rr(70, 105),
      x = roadX(z) + (this.R() < 0.5 ? -1 : 1) * this.rr(16, 30),
      p = F.near(x, z, { alive: false }),
      c = this.crew(1, p[0], p[1], 3, 1.6);
    F.ifv.out = true;
    const stop = nodeZ(1, F.f[1]) + 34,
      path = [];
    for (let q = 512; q > stop; q -= 14) path.push([roadX(q), q]);
    path.push([roadX(stop), stop]);
    v.path = path;
    v.pi = 0;
    v.arrived = false;
    v.want = 5;
    r.T = 64;
    r.wait = 3;
    r.main = true;
    r.d = F.f[1];
    r.marks = () => [this.mark(c.cx, c.cz, undefined, 'Anti-tank team' + this.left(r), { r: 9, kind: 'goal' }), this.mark(v.x, v.z, v.y, 'Our carrier', { own: true, main: false })];
    r.run = () => F.centre(c);
    r.test = () => (!c.men.some((m) => m.alive) ? true : r.t > r.T || !v.alive ? false : null);
    r.ok = () => {
      F.help(1, 0.32);
      const d = Math.min(3, F.f[1] + 1),
        z1 = nodeZ(1, d) + (d === 2 ? 70 : 44);
      v.path = [];
      for (let q = v.z - 10; q > z1; q -= 14) v.path.push([roadX(q), q]);
      v.pi = 0;
      v.arrived = false;
      v.want = 4.2;
      F.push(1);
      this.event(3, 'Our carrier brought men to the center, and they held it');
      F.garr = true;
      F.pool += 8;
      F.adv[1] = 1;
    };
    r.no = () => {
      const m = c.men.find((q) => q.alive);
      if (m && v.alive) this.rockets.push({ x: m.x, y: W.height(m.x, m.z) + 1.4, z: m.z, v, t: 0 });
      F.help(1, -0.25);
      F.garr = false;
      this.event(-3, 'Our carrier was knocked out, and the center got no help');
    };
  }
  best() {
    const F = this.F;
    return [0, 1, 2].filter((l) => F.f[l] >= 0 && F.f[l] < 3).sort((a, b) => F.adv[b] - F.adv[a])[0] ?? 1;
  }
  // Something gave way: if nobody holds us down in this lane, our squads take the chance.
  chance(l) {
    const F = this.F;
    if (F.f[l] > 2 || F.f[l] < 0 || F.adv[l] < (F.f[l] ? 0.12 : -0.12) || F.squads.some((s) => s.side && s.l === l && s.order === 'attack')) return;
    if (this.req.some((r) => !r.over && r.type === 'assault' && r.l === l)) return;
    if (F.squads.reduce((n, s) => n + (s.side && s.n && s.l === l ? s.alive : 0), 0) < 8) return;
    const S = F.push(l);
    if (!S) return;
    F.barrage(1, LANES[l].x, nodeZ(l, F.f[l] + 1), 3, 22);
    if (F.f[l] === 1) F.screen(LANES[l].x, nodeZ(l, 1) - 100, 30);
    this.radio(`fr.go.${LANEVOICE[l]}.${spot(l, F.f[l] + 1)}`, false, 'Squad ' + S[0].n);
    this.note('push ' + LANES[l].id);
  }
  flipped(l, d, side) {
    const P = place(l, d),
      k = spot(l, d),
      F = this.F,
      s = F.squads.filter((q) => q.side && q.n && q.l === l && q.alive).sort((a, b) => b.alive - a.alive)[0];
    this.note((side ? 'WE TOOK ' : 'THEY TOOK ') + P.name);
    this.dress?.set(F.f);
    if (side) {
      const own = s && this.one([true, false], 'took');
      this.radio(own ? `fr.took.a.${LANEVOICE[l]}.${k}` : 'fr.took.b.' + k, false, own ? 'Squad ' + s.n : undefined);
      this.event(4, `We took ${P.the}`, l);
      // our vehicle follows
      const v = F.ifv && F.ifv.v;
      if (l === 1 && v && v.alive && F.ifv.out) {
        v.path = [];
        for (let q = v.z - 12; q > nodeZ(1, d) + 26; q -= 14) v.path.push([roadX(q), q]);
        v.pi = 0;
        v.arrived = false;
        v.want = 4;
      }
    } else {
      this.radio(d === 0 ? 'fr.lost.t.' + LANEVOICE[l] : s ? `fr.lost.a.${LANEVOICE[l]}.${k}` : 'fr.lost.b.' + k, true, d && s ? 'Squad ' + s.n : undefined);
      this.event(-4, d === 2 ? `The enemy took back their ${LANES[l].adj} trench` : `The enemy took ${P.the}`, l);
    }
    this.G.bus?.emit('front', { pos: F.gained() });
  }

  // ---- small things around it ----
  fly(dt) {
    const F = this.F,
      W = this.G.world;
    if (this.soon && this.t > this.soon[0]) {
      const [, l, n] = this.soon;
      this.soon = null;
      if (F.f[l] >= 0 && !this.req.some((r) => r.type === 'assault' && r.l === l)) this.start('assault', l, { n: n || 2 });
    }
    for (const g of F.guns) {
      // spent mortars and trucks leave
      if (g.until && this.t > g.until) g.on = false;
      if (g.home && this.t > g.home && g.v.alive) {
        g.home = 0;
        g.v.path = [[g.v.x + 14, g.v.z + 4], [g.v.x + 18, g.v.z - 14]];
        for (let z = g.v.z - 30; z > -560; z -= 20) g.v.path.push([roadX(z), z]);
        g.v.pi = 0;
        g.v.arrived = false;
        g.v.want = 7;
        g.out = 1;
      }
      if (g.out === 1 && g.v.z < -540) this.drop(g);
    }
    this.rockets = this.rockets.filter((r) => {
      r.t += dt;
      const dx = r.v.x - r.x,
        dy = r.v.y + 1.2 - r.y,
        dz = r.v.z - r.z,
        d = Math.hypot(dx, dy, dz),
        s = 70 * dt;
      if (d < s + 1) {
        r.v.damage(1e3, [r.x, r.y, r.z]);
        return false;
      }
      r.x += (dx / d) * s;
      r.y += (dy / d) * s;
      r.z += (dz / d) * s;
      this.G.fx.emit(r.x, r.y, r.z, 0, 0.3, 0, 0.25, 1.1, 1.3, [0.5, 0.5, 0.5], [0.6, 0.6, 0.6], 0.5, { drag: 1 });
      this.G.fx.emit(r.x, r.y, r.z, 0, 0, 0, 0.35, 0.2, 0.08, [9, 5, 2], [5, 2, 0.5], 1, { add: 1, fade: 0 });
      return r.t < 6;
    });
    const B = this.bed,
      M = this.dress && this.dress.bed;
    if (M) {
      M.visible = !!B && !(B.over && this.t - B.over > 25);
      if (M.visible) {
        const y = W.height(B.x, B.z);
        M.position.set(B.x, y + (B.over || B.stop > 0 ? 0.18 : 0.72), B.z);
        M.rotation.y = B.yaw;
      }
    }
  }
  drop(g) {
    const U = this.G.units;
    g.v.remove();
    U.vehicles.splice(U.vehicles.indexOf(g.v), 1);
    this.F.guns.splice(this.F.guns.indexOf(g), 1);
  }
  // our pickup brings people and ammunition up to the trench
  logistics(dt) {
    const F = this.F;
    this.pickT -= dt;
    if (this.pickT < 0 && !this.car) {
      const g = (this.car = F.car('pickup', roadX(690), 690, Math.PI, 1, { speed: 9 })),
        x = roadX(470);
      g.v.path = [];
      for (let z = 676; z > 486; z -= 14) g.v.path.push([roadX(z) + 1.5, z]);
      g.v.path.push([x + 5, 474], [x + 14, 466]);
      this.stay = 7;
    }
    const c = this.car;
    if (!c) return;
    if (!c.v.alive) {
      this.car = null;
      this.pickT = 60;
    } else if (c.v.arrived && !c.back) {
      this.stay -= dt;
      if (this.stay < 0) {
        c.back = 1;
        F.pool += 2;
        const x = c.v.x,
          z = c.v.z;
        c.v.path = [[x + 9, z + 5], [x + 6, z + 18]];
        for (let q = z + 34; q < 700; q += 14) c.v.path.push([roadX(q) - 1.5, q]);
        c.v.pi = 0;
        c.v.arrived = false;
        c.v.want = 9;
      }
    } else if (c.back && c.v.z > 680) {
      this.drop(c);
      this.car = null;
      this.pickT = this.rr(40, 70);
    }
  }

  // ---- what the pilot sees ----
  targets() {
    const o = [];
    const top = this.top();
    for (const r of this.req)
      if (r.told) for (const m of r.marks()) o.push(top.includes(r) ? m : { ...m, map: true });
    if (!o.length) {
      // nothing is asked for: the ground in front of us where he pushes hardest. Who is there is for the pulse to show
      const F = this.F,
        l = this.plan.effort,
        d = Math.min(3, F.f[l] + 1);
      o.push(this.mark(LANES[l].x, nodeZ(l, d), undefined, cap(place(l, d).the), { r: 40 }));
    }
    return o;
  }
  // Seconds until it is too late to help, about. It only decides which requests are shown.
  due(r) {
    if (r.due) return r.due();
    return r.T - r.t;
  }
  // The two requests in the picture and in the box: the most urgent one, and of the others the nearest to the drone. The rest wait on the
  // map. Another one must be clearly more urgent, or clearly nearer, to take a place, so that they do not jump back and forth.
  top() {
    const L = this.req.filter((r) => r.told && !r.over && r.marks().length),
      p = this.G.q.p,
      far = (r) => {
        const m = r.marks()[0];
        return Math.hypot(m.x - p[0], m.z - p[2]);
      },
      best = (l, of, was, edge) => {
        let b = null,
          v = 1e9;
        for (const r of l) {
          const n = of(r) - (r === was ? edge : 0);
          if (n < v) (b = r), (v = n);
        }
        return b;
      };
    const a = (this.first = best(L, (r) => this.due(r), this.first, 6)),
      b = (this.second = best(L.filter((r) => r !== a), far, this.second, 40));
    return [a, b].filter(Boolean);
  }
  goals() {
    const o = [
        ['Part', () => `${this.part} of ${PARTS}: ${ACTS.filter((a) => !a.rest)[this.part - 1].name}`],
        ['Relief in', () => clock(LENGTH - this.k)],
      ];
    for (const r of this.top()) {
      const m = r.marks()[0];
      o.push(['Help:', () => m.label]);
    }
    return o;
  }
}

// ---- the mission ----
let P = null;
// the same battle again after a defeat, so that what he learned is worth something
const plan = () => (P && !P.used ? P : (P = P && P.lost ? { ...P, used: false, lost: false } : newPlan()));
const D = (G) => G.front;
export const FRONT = {
  name: 'The Front Line',
  sub: 'The main mission. Ten minutes on a front that never stands still.',
  frame: 'strike',
  drones: 14,
  quick: true,
  own: true, // chooses drone before each trip
  bare: true, // the box has the drones left, the part, the clock and two requests, without the name of the mission
  sites: [{ x: 34, z: 292 }, { x: 20, z: 566 }], // where the base can move
  base: { x: 20, z: 478, yaw: 0 },
  pad: { x: 20, z: 474 },
  calm: { x: 0, z: 200, r: 3000 },
  range: 120,
  uav: { every: 5, h: 130 },
  levels: LEVELS.map((l) => l.name),
  get level() {
    return level();
  },
  set level(v) {
    store.set('front.level', v);
  },
  get hit() {
    return LEVELS[level()].hit;
  },
  get brief() {
    const p = plan(),
      n = p.start.filter((v) => v).length;
    return `We (green bands) and the enemy (red bands) are fighting over the positions between the trenches. ${n === 3 ? 'We hold all three' : 'We have lost ' + LANES[p.start.indexOf(0)].the}. The squads call for help on the radio, and you choose who gets it. Remove what is stopping them, and they move up. Hold out for ten minutes, until the relief gets here. The main attack is expected ${LANES[p.effort].side}.`;
  },
  get map() {
    const p = plan();
    return { view: [-400, -225, 890], marks: [], plan: p, draw: (g, X, Z, k) => frontMap.brief(g, X, Z, k, p) };
  },
  get info() {
    const s = LEVELS[level()].stock;
    return `${s.strike} kamikaze drones with 5" props, ${s.seven} with 7"${FRAMES.bomber ? `, and ${s.bomber} grenade drone${s.bomber > 1 ? 's' : ''}` : ''}. The 7" is best against armor. Choose with 1${FRAMES.bomber ? ', 2 and 3' : ' and 2'} or the roll stick between flights. One more for every call you answer, and a new delivery in each breather. If you run out before that, it is over.`;
  },
  setup(G) {
    const c = this.back ? saved() : null;
    this.back = false;
    if (c) store.set('front.level', c.level);
    else forget();
    const p = c ? c.plan : plan();
    p.used = true;
    G.wx = p.weather;
    G.world.weather(p.weather);
    const L = LEVELS[level()],
      lv = G.set.tempo === 'real' ? L : { ...L, adv: L.adv - 0.14 + TUNE.front.adv }; // with the next drone always in the air the pilot gets more done
    G.front = new Director(G, c ? { ...p, seed: p.seed + c.part * 7919, start: c.F.f.slice() } : p, lv);
    if (c) {
      G.front.plan = P = p;
      load(G.front, c);
      G.front.fresh = c;
    }
    const f = G.front,
      e = (p.effort + 1) % 3; // the lane a in the script
    f.reel = new Reel(G);
    f.shown = c ? c.part : 0; // he has seen that one
    if (!c) f.reel.show(LINE.start(G, LANES[e].x, nodeZ(e, Math.min(0, f.F.f[e])), nodeZ(e, Math.min(3, f.F.f[e] + 1))));
    G.front.dress = this.dress = this.dress || new Dressing(G.scene, G.world);
    this.dress.show(G.front.F.f);
    G.obj = G.front.goals();
    G.ready = 0;
  },
  fleet: ['strike', 'seven', 'bomber'], // built before take-off
  // called by the game before each new drone: which one, and how many are left before it takes off
  sortie(G) {
    const S = D(G).stock,
      d = D(G);
    if (!S[d.pick]) d.pick = KEYS.map((k) => k[0]).find((k) => S[k]) || 'strike';
    const n = Object.values(S).reduce((a, b) => a + b, 0);
    S[d.pick] = Math.max(0, S[d.pick] - 1);
    // the launch site follows the front
    const f = d.F.f[1];
    G.base = { x: f === 2 ? 34 : 20, z: f === 2 ? 292 : f < 0 ? 566 : 478, yaw: 0 };
    G.left = Math.max(1, n);
    G.frame = d.pick;
  },
  tick(G, dt) {
    const d = D(G);
    if (d.fresh) {
      numbers(d, d.fresh);
      d.fresh = null;
    }
    d.update(dt);
    d.reel.update(dt);
    this.choice(G, d);
    d.ot = (d.ot || 0) - dt;
    if (d.ot < 0) {
      d.ot = 0.25;
      G.obj = d.goals();
    }
    G.left = Object.values(d.stock).reduce((a, b) => a + b, 0);
  },
  // The next drone: number keys or the roll stick while the picture is gone, or before take-off.
  choice(G, d) {
    const S = d.stock,
      have = KEYS.filter((k) => k[0] in S),
      // waiting to take off, on the ground or held in the air by the launch
      ground = !G.lost && !G.q.dead && (!!G.ops.launch.hold || (G.q.speed < 0.6 && Math.hypot(G.q.p[0] - G.base.x, G.q.p[2] - G.base.z) < 7)),
      free = G.lost || ground || !G.ops.fast; // in the air the same keys call in support
    let k = free ? have.find((q) => G.input.hitKey(q[2]) && S[q[0]] > 0) : null;
    if (G.lost || ground) {
      const r = G.stick || 0;
      if (Math.abs(r) < 0.25) d.stick = 1;
      else if (Math.abs(r) > 0.7 && d.stick) {
        d.stick = 0;
        const i = have.findIndex((q) => q[0] === d.pick) + Math.sign(r);
        if (have[i] && S[have[i][0]] > 0) k = have[i];
      }
    } else d.stick = 0;
    if (k && k[0] !== d.pick) {
      d.pick = k[0];
      if (G.lost) d.held = Math.min(1.6, Math.max(0, G.lost.t - 0.6)); // a little longer to look at what you chose
      if (ground) {
        S[G.frame]++;
        G.sent--;
        G.spawn();
      }
    }
    if (!G.lost) d.held = 0;
    d.show = G.lost || (ground && G.flown < 1);
    d.keys = have.map((q, i) => ({ k: i + 1, name: q[1], n: S[q[0]] + (ground && G.frame === q[0] ? 1 : 0), on: d.pick === q[0] }));
  },
  targets: (G) => D(G).targets(),
  lines: (G) => D(G).F.line(),
  nodes: (G) => frontMap.nodes(D(G).F),
  check(G) {
    const d = D(G);
    if (d.lostT > TUNE.front.lost) return 'You failed to hold the trench.';
    if (d.k >= LENGTH) return 'win';
    return null;
  },
  // the last checkpoint, and the way back to it
  checkpoint: () => saved(),
  resume(G) {
    this.back = true;
    G.start('front');
  },
  voice: { by: 'hollis' },
  // drones come with the checkpoint in every breather
  another() {
    P = null; // a new battle next time, for the tests
  },
  due(G) {
    const d = G.front;
    return !!(ACTS[d.act] && ACTS[d.act].rest && d.done !== d.act);
  },
  // the last picture when the trench is lost: where they broke through
  film(G) {
    const F = G.front.F,
      l = [0, 1, 2].sort((a, b) => F.f[a] - F.loss[a] - (F.f[b] - F.loss[b]))[0];
    return new TrenchEnd(G, l);
  },
  // after two equal failures: what decided the part he failed
  get hint() {
    return (window.G.front && window.G.front.keyHint()) || '';
  },
  // the squads say themselves when something stops or starts, so command only speaks about the whole line
  stake(G) {
    const d = D(G),
      F = d.F,
      gone = d.lostT > 0,
      l = [0, 1, 2].sort((a, b) => F.f[a] - F.loss[a] - (F.f[b] - F.loss[b]))[0],
      A = F.squads.filter((s) => !s.side && s.order === 'attack' && s.alive > 1),
      n = A.length,
      m = n && Math.min(...A.map((s) => Math.abs(s.cz - nodeZ(s.l, F.f[s.l])))),
      hold = gone ? 0.12 * (1 - d.lostT / TUNE.front.lost) : 0.12 + 0.88 * F.safe();
    return {
      name: 'The trench',
      hold,
      near: gone ? 'They are in the trench' : n ? `${n > 1 ? n + ' squads' : 'One squad'}, ${Math.max(5, Math.round(m / 10) * 10)} m` : '',
      left: gone ? TUNE.front.lost - d.lostT : null,
      at: [LANES[l].x, nodeZ(l, 0)],
      look: [LANES[l].x, nodeZ(l, 0) - 60],
    };
  },
  finish(G, win) {
    D(G).plan.lost = !win;
    D(G).queue = [];
    if (win) forget();
    const F = D(G).F;
    for (const s of F.squads) {
      if (s.kind) continue;
      if (win) {
        if (!s.side) F.give(s, 'back', 3);
      } else if (s.side) F.give(s, 'back', -1), (s.leave = 0);
      else F.give(s, 'attack', Math.max(-1, F.f[s.l]));
    }
  },
  close() {
    window.G.front?.reel?.end();
    this.dress?.show(null);
  },
  // the page after the battle
  result(G) {
    const d = D(G),
      F = d.F,
      g = F.gained(),
      lost = G.result && !G.result.win,
      E = F.events.slice().sort((a, b) => Math.abs(b.w) - Math.abs(a.w)),
      top = [];
    // what mattered most, both ways, in the order it happened
    for (const e of E) if (top.length < 4 && !top.some((q) => q.text === e.text || (Math.abs(q.t - e.t) < 3 && q.w > 0 === e.w > 0))) top.push(e);
    top.sort((a, b) => a.t - b.t);
    const head = lost || g < -45 ? 'We were pushed back' : g > 45 ? 'The front moved forward' : 'The line held';
    return {
      name: head,
      why: lost ? G.result.why : g > 45 ? `We took ${g} meters on average along the front.` : g < -45 ? `We lost ${-g} meters on average, but the relief got here in time.` : 'The relief is here. The positions are about where they were.',
      top: top.map((e) => [clock(e.t), e.text, e.w > 0]),
      rows: [
        ['Requests met', d.tally.ok + ' of ' + (d.tally.ok + d.tally.no)],
        ['Difficulty', d.lv.name],
      ],
      map: { view: [-400, -225, 890], marks: [], draw: (c, X, Z, k) => frontMap.result(c, X, Z, k, F) },
    };
  },
};
