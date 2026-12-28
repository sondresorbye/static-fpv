import { clamp, rng } from './util.js';
import { roadX } from './world.js';
import { FRAMES } from './quad.js';
import { store } from './input.js';
import { LANES, nodeZ, place } from './frontpos.js';
import { Front, NEST, MAXMEN } from './front.js';
import { Dressing } from './fronttypes.js';
import { frontMap } from './frontmap.js';
// "Frontlinjen": about ten minutes on a front that lives. front.js runs the battle, this file is the director: it keeps
// something that matters going on, asks for help on the radio, and lets the answer (or the silence) have consequences.
export const LEVELS = [
  // adv: the balance without help. pool: our reserves. cap: most enemies at once. air: how many shoot at the drone at once.
  // time: factor on the time limits. back: seconds before the enemy fills a gap. stock: drones to start with.
  { name: 'Rolig', adv: -0.24, pool: 80, cap: 36, air: 3, time: 1.3, back: 32, stock: { strike: 12, seven: 5, bomber: 2 }, hit: 0.5, wave: 0 },
  { name: 'Normal', adv: -0.38, pool: 62, cap: 42, air: 5, time: 1, back: 24, stock: { strike: 10, seven: 4, bomber: 2 }, hit: 0.7, wave: 0.35 },
  { name: 'Hard', adv: -0.52, pool: 50, cap: 48, air: 7, time: 0.85, back: 18, stock: { strike: 9, seven: 3, bomber: 1 }, hit: 0.9, wave: 0.7 },
];
export const LENGTH = 600;
const level = () => clamp(store.get('front.level') ?? 1, 0, 2),
  WEATHER = ['summer', 'summer', 'gray', 'gold', 'wind'],
  KEYS = [
    ['strike', '5"', 'Digit1'],
    ['seven', '7"', 'Digit2'],
    ['bomber', 'Granat', 'Digit3'],
  ],
  clock = (s) => Math.max(0, (s / 60) | 0) + ':' + String(Math.max(0, (s % 60) | 0)).padStart(2, '0');
const newPlan = () => {
  const seed = (Math.random() * 1e9) | 0,
    R = rng(seed),
    any = (a) => a[(R() * a.length) | 0];
  return { seed, start: any([[1, 1, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1], [1, 1, 1]]), effort: (R() * 3) | 0, weather: any(WEATHER), used: false };
};

const TEXT = {
  mg: {
    ask: [
      (q) => `${q.lag}: Vi sitter fast ${q.front}. Ta maskingeværet!`,
      (q) => `${q.lag} kommer ikke videre ${q.front}. Et maskingevær holder dem nede. Ta det.`,
      (q) => `${q.lag}: Maskingevær rett foran oss, ${q.front}. Vi trenger det bort nå.`,
    ],
    ok: [(q) => `${q.lag}: Maskingeværet er stille. Vi rykker frem.`, (q) => `Maskingeværet er tatt. ${q.lag} går nå.`],
    no: [(q) => `${q.lag}: Vi kommer ikke forbi. Trekker oss tilbake.`, (q) => `${q.lag} måtte snu. Maskingeværet stoppet dem.`],
  },
  assault: {
    ask: [
      (q) => `Kommando: Angrep ${q.to}. ${q.n} lag på vei over åpent lende.`,
      (q) => `${q.lag}: De kommer ${q.to}. Stopp dem før de er fremme!`,
      (q) => `Observatør: ${q.n} lag går ${q.to}. Treff dem mens de løper.`,
    ],
    ok: [(q) => `${q.lag}: Angrepet er stanset. Vi holder ${q.the}.`, () => 'Observatør: De trekker seg tilbake. Godt arbeid.'],
    no: [],
  },
  armour: {
    ask: [
      (q) => `Observatør: ${q.what} på vei ${q.to}. Den må stoppes.`,
      (q) => `${q.lag}: Vi hører ${q.whatthe}. Ta den bakfra eller ovenfra.`,
      (q) => `Kommando: ${q.what} med infanteri ${q.to}. Bruk 7-tommeren.`,
    ],
    ok: [(q) => `Observatør: ${q.whatThe} brenner. Infanteriet deres nøler.`, (q) => `${q.lag}: ${q.whatThe} er ute av kampen. Takk.`],
    no: [(q) => `${q.lag}: ${q.whatThe} skyter oss ut av stillingen. Vi må ut!`],
  },
  mortar: {
    ask: [
      (q) => `${q.lag}: Vi får granater over oss ${q.at}. ${q.whatThe} står bak graven deres. Finn den.`,
      (q) => `Kommando: ${q.whatThe} deres må bort. Den skyter på ${q.lag.toLowerCase()} ${q.at}. Let bak graven deres.`,
    ],
    seen: [(q) => `Observatør: Der er ${q.whatthe}. Den er merket på kartet.`],
    ok: [(q) => `${q.lag}: Det er stille her nå. Takk.`, (q) => `Observatør: ${q.whatThe} er ødelagt.`],
    no: [(q) => `${q.lag}: Det faller fortsatt granater her. Vi har sårede.`],
  },
  trucks: {
    ask: [() => 'Observatør: Tre forsyningsbiler fra landsbyen. De følger hovedveien. Stopp dem.', () => 'Kommando: Nye folk og ammunisjon på vei sørover på hovedveien. Ta bilene.'],
    ok: [() => 'Kommando: Bilene er stoppet. Det merker de.', () => 'Observatør: Ingen biler kom frem. Bra.'],
    no: [() => 'Observatør: Bilene kom frem. Regn med et nytt angrep snart.'],
  },
  wounded: {
    ask: [(q) => `${q.lag}: Vi bærer ut en såret fra ${q.the}. De er etter oss. Dekk oss!`, (q) => `Sanitet: Båre på vei fra ${q.the} til graven. Ta dem som skyter på bærerne.`],
    ok: [() => 'Sanitet: Den sårede er inne. Takk for dekningen.', (q) => `Sanitet: Båren er i graven. ${q.lag} takker.`],
    no: [() => 'Sanitet: Bærerne kom ikke gjennom.'],
  },
  carrier: {
    ask: [() => 'Kommando: Panservognen vår kjører frem langs veien. Et panservernlag venter på den. Ta dem først.', () => 'Panservognen: Vi er på vei. Noen ligger klare med panservern foran oss. Rydd veien.'],
    ok: [() => 'Panservognen: Veien er fri. Vi kjører frem og støtter.'],
    no: [() => 'Kommando: Panservognen er truffet. Mannskapet kom seg ut.'],
  },
};
const WHAT = { tank: ['Stridsvogn', 'stridsvognen', 'Stridsvognen'], ifv: ['Panservogn', 'panservognen', 'Panservognen'], mortarpit: ['Bombekaster', 'bombekasteren', 'Bombekasteren'], gun: ['Feltkanon', 'feltkanonen', 'Feltkanonen'] };
// how much runs at once, and the pause between requests
const ACTS = [
  { id: 'build', to: 85, max: 1, gap: [7, 12], kinds: { mg: 3, assault: 2, wounded: 1 } },
  { id: 'peak', to: 225, max: 2, gap: [12, 22], kinds: { mg: 3, assault: 3, armour: 3, mortar: 2, wounded: 1, carrier: 1 } },
  { id: 'breath', to: 275, max: 1, gap: [7, 12], kinds: { wounded: 3, trucks: 4, mortar: 2, mg: 1 } },
  { id: 'storm', to: 455, max: 3, gap: [9, 17], kinds: { mg: 3, assault: 4, armour: 4, mortar: 2, carrier: 3, trucks: 1, wounded: 1 } },
  { id: 'final', to: LENGTH, max: 3, gap: [8, 15], kinds: { mg: 3, assault: 3, armour: 3, wounded: 1 } },
];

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
  radio(s, urgent) {
    if (!s) return;
    // only calls for help and what decides something may wait their turn. Other news is said now or not at all.
    if (urgent) this.queue.push({ s, t: this.F.t, rank: 2 });
    else if (!this.queue.length) this.queue.push({ s, t: this.F.t, rank: 1 });
    if (this.queue.length > 3) this.queue.splice(this.queue.findIndex((q) => q.rank < 2) < 0 ? 0 : this.queue.findIndex((q) => q.rank < 2), 1);
  }
  // the words for a request
  words(r, k) {
    const T = TEXT[r.type][k];
    if (!T || !T.length) return '';
    const P = place(r.l, Math.max(-1, r.d)),
      L = this.F.squads.find((s) => s.side && s.n && s.l === r.l && s.alive),
      w = WHAT[r.what] || [];
    return this.one(T, r.type + k)({
      lag: r.lag || (L ? 'Lag ' + L.n : 'Kommando'),
      at: P.at,
      to: P.to,
      the: P.the,
      front: r.d > 0 ? 'foran ' + P.the : 'foran graven ' + LANES[r.l].side,
      n: ['Ett', 'Ett', 'To', 'Tre', 'Fire'][r.n || 1],
      what: w[0],
      whatthe: w[1],
      whatThe: w[2],
    });
  }

  // ---- every step ----
  update(dt) {
    const F = this.F,
      t = (this.t = F.t);
    F.update(dt);
    this.qt -= dt;
    if (this.queue.length && this.qt < 0) {
      const q = this.queue[0],
        m = /^(Lag \d|Kommando|Observatør|Sanitet|Panservognen): (.*)$/s.exec(q.s);
      if (t - q.t > (q.rank > 1 ? 9 : 4)) this.queue.shift(); // no longer news
      else if (this.G.ops.radio.say(m ? m[1] : 'Kommando', m ? m[2] : q.s, { rank: q.rank, wait: 0.1 })) {
        this.queue.shift();
        this.qt = 2.8;
      } else this.qt = 0.2;
    }
    this.fly(dt);
    let a = ACTS.findIndex((x) => t < x.to);
    if (a < 0) a = ACTS.length - 1;
    if (a !== this.act) this.enter(a);
    for (const r of this.req) this.follow(r, dt);
    this.req = this.req.filter((r) => !r.over);
    this.next -= dt;
    const A = ACTS[a];
    if (this.next < 0 && this.req.length < A.max && t < LENGTH - 28) {
      const k = this.choose(A);
      this.next = k ? this.rr(...A.gap) : 2;
    }
    // is anything going on?
    const live = this.req.some((r) => r.told) || F.squads.some((s) => s.order === 'attack' && s.alive);
    this.quiet = live ? 0 : this.quiet + dt;
    this.quietMax = Math.max(this.quietMax, this.quiet);
    if (this.quiet > 12 && this.req.length < A.max) this.next = Math.min(this.next, 0.5);
    this.logistics(dt);
    let gone = 0;
    for (const f of F.f) if (f < 0) gone++;
    this.lostT = gone > 1 ? this.lostT + dt : 0;
  }
  enter(a) {
    this.act = a;
    const F = this.F,
      id = ACTS[a].id,
      side = LANES[this.plan.effort].side;
    this.note('AKT ' + id);
    if (id === 'build') this.radio('Kommando: Vi holder stillingene. Det er bevegelse på den andre siden, så vær klar.');
    if (id === 'peak') this.radio('Kommando: Nå kommer de. Hjelp der det haster mest.');
    if (id === 'breath') this.radio('Kommando: De samler seg igjen. Vi får et lite pusterom.');
    if (id === 'storm') {
      this.radio(`Kommando: De setter inn hovedstyrken ${side}. Alle på plass.`);
      this.start('assault', this.plan.effort, { n: 3 });
      this.next = 12;
    }
    if (id === 'final') {
      const ahead = this.tally.ok >= this.tally.no * (F.gained() > -40 ? 1 : 1.6);
      this.final = ahead ? 'own' : 'foe';
      if (ahead) {
        const l = [0, 1, 2].filter((i) => F.f[i] < 3).sort((x, y) => F.adv[y] - F.adv[x] + (F.f[x] - F.f[y]) * 0.4)[0] ?? 1;
        this.radio(`Kommando: Alle lag, vi går til motangrep ${LANES[l].side}. Dronene rydder vei.`, true);
        this.counter(l);
      } else {
        this.radio('Kommando: Dette er siste støt fra dem. Hold graven til avløsningen er her.', true);
        const l = [0, 1, 2].sort((x, y) => F.adv[x] - F.adv[y]);
        this.start('assault', l[0], { n: 3 });
        this.start('armour', l[0], {});
        this.next = 16;
      }
    }
  }
  counter(l) {
    const F = this.F;
    F.pool += 8;
    F.help(l, 0.35);
    const z = nodeZ(l, F.f[l] + 1);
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
      r = { id: ++this.id, type, l, d: F.f[l], t0: this.t, t: 0, T: 80, wait: 5, label: '', over: false, ...o };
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
      r.text = this.words(r, 'ask');
      this.radio(r.text, true);
      this.tally.asked++;
      this.G.bus?.emit('request', { id: r.id, text: r.text, p: this.where(r) });
    }
    if (r.run) r.run(dt);
    const s = r.test();
    if (s === null) return;
    r.over = true;
    this.note((s ? 'OK ' : 'TAPT ') + r.type + ' ' + LANES[r.l].id + ' ' + Math.round(r.t) + ' s');
    if (!r.told) return;
    this.tally[s ? 'ok' : 'no']++;
    this.radio(this.words(r, s ? 'ok' : 'no'), true);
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
  // more drones when the front does well
  give(r) {
    const S = this.stock;
    if (r.type === 'armour' || r.type === 'trucks' || r.type === 'carrier') S.seven = Math.min(6, S.seven + 1);
    else S.strike = Math.min(14, S.strike + 1);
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
    r.lag = 'Lag ' + s.n;
    r.T = 85;
    r.wait = 8;
    // the squad goes over the top and gets no further
    F.give(s, 'attack', r.d + 1);
    s.stop = 40;
    s.pin = g;
    r.marks = () => [this.mark(g.v.x, g.v.z, g.v.y, 'Maskingevær' + this.left(r), { u: g.v })];
    r.test = () => (!g.v.alive || g.quiet ? true : r.t > r.T || F.f[r.l] !== r.d ? false : null);
    r.ok = () => {
      F.help(r.l, 0.34);
      F.barrage(1, LANES[r.l].x, nodeZ(r.l, r.d + 1), 3, 22);
      if (r.d === 1) F.screen(LANES[r.l].x, nodeZ(r.l, r.d) - 95);
      for (const m of s.men) m.sup = Math.min(m.sup, 0.4);
      if (s.alive && F.f[r.l] === r.d) {
        F.push(r.l);
        F.give(s, 'attack', r.d + 1);
        s.stop = 40;
        s.sx = LANES[r.l].x - 20;
      }
      this.event(3, `Maskingeværet foran ${place(r.l, r.d).the} ble tatt`);
    };
    r.no = () => {
      F.help(r.l, -0.22);
      if (s.alive) F.give(s, 'back', Math.max(-1, F.f[r.l]));
      this.event(-2, `${r.lag} måtte snu foran ${place(r.l, r.d).the}`);
      // it stays, and covers the next attack
      if (F.count(0) < this.lv.cap - 6) this.soon = [this.t + 10, r.l];
    };
  }
  go_assault(r) {
    const F = this.F;
    if (r.d < 0) return false;
    r.n = r.n || (this.R() < this.lv.wave + (this.act > 2 ? 0.25 : 0) ? 3 : 2);
    const A = F.assault(r.l, r.n);
    if (!A.length) return false;
    r.n = A.length;
    const n0 = A.reduce((a, s) => a + s.alive, 0);
    r.T = 230 / this.lv.time;
    r.wait = 6;
    r.marks = () => {
      const s = A.filter((q) => q.alive && q.order === 'attack').sort((a, b) => b.cz - a.cz)[0];
      return s ? [this.mark(s.cx, s.cz, undefined, r.d ? 'Angrep ' + place(r.l, r.d).to : 'Angrep mot graven ' + LANES[r.l].side, { r: 16 })] : [];
    };
    r.test = () => {
      if (F.f[r.l] < r.d) return false;
      const n = A.reduce((a, s) => a + (s.order === 'attack' ? s.alive : 0), 0);
      return n <= n0 * 0.2 || r.t > r.T ? true : null;
    };
    r.ok = () => {
      F.help(r.l, 0.16);
      this.event(2, `Angrepet ${place(r.l, r.d).to} ble stanset`);
      if (F.adv[r.l] > 0.05) this.chance(r.l);
    };
  }
  go_armour(r) {
    const F = this.F,
      X = [-96, roadX(150) + 2, 128][r.l],
      tank = this.R() < (this.act > 2 ? 0.5 : 0.25),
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
    const g = F.car(r.what, roadX(zs - 6), zs - 6, 0, 0, { path, speed: tank ? 5.4 : 6.6, l: r.l });
    r.g = g;
    r.wait = 3;
    r.T = 400;
    const lag = F.lead(r.l, 1);
    if (F.count(0) < this.lv.cap - 5 && !this.req.some((q) => q.type === 'assault' && q.l === r.l)) r.men = F.assault(r.l, 1);
    r.marks = () => [this.mark(g.v.x, g.v.z, g.v.y, WHAT[r.what][0] + (r.arr ? ' ' + clock(r.arr + 60 * this.lv.time - r.t) : ''), { u: g.v })];
    r.run = () => {
      if (g.v.arrived && !r.arr) r.arr = r.t;
    };
    r.test = () => (!g.v.alive ? true : F.f[r.l] < r.d || (r.arr && r.t > r.arr + 60 * this.lv.time) ? false : null);
    r.ok = () => {
      F.help(r.l, 0.36);
      for (const s of F.squads) if (!s.side && s.l === r.l && s.order === 'attack') s.alive < 5 && F.give(s, 'back', F.f[r.l] + 1);
      F.shaken[r.l] = this.t + 40;
      this.event(3, `${WHAT[r.what][2]} ${place(r.l, r.d).to} ble ødelagt`);
      this.chance(r.l);
    };
    r.no = () => {
      F.help(r.l, -0.2);
      if (F.f[r.l] === r.d && r.d >= 0) {
        // it shoots the position to pieces
        for (let i = 0; i < 5; i++) F.barrage(0, LANES[r.l].x, nodeZ(r.l, r.d), 1, 30, 0.3);
        if (r.d > 0) F.flip(r.l, 0);
        else F.assault(r.l, 2);
      }
      this.event(-3, `${WHAT[r.what][2]} skjøt oss ut av ${place(r.l, r.d).the}`);
    };
    r.lag = lag && lag.n ? 'Lag ' + lag.n : undefined;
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
    r.marks = () => (r.seen ? [this.mark(g.v.x, g.v.z, g.v.y, WHAT[r.what][0] + this.left(r), { u: g.v })] : [this.mark(p[0] + off[0], p[1] + off[1], undefined, 'Let her: ' + WHAT[r.what][1] + this.left(r), { r: 62 })]);
    r.run = () => {
      const q = this.G.q.p;
      if (!r.seen && r.told && (r.t > 48 || (Math.hypot(q[0] - p[0], q[2] - p[1]) < 85 && !this.G.q.dead && W.sees(...q, p[0], g.v.y + 1.4, p[1])))) {
        r.seen = true;
        this.radio(this.words(r, 'seen'));
      }
    };
    r.test = () => (!g.v.alive || !c.men.some((m) => m.alive) ? true : r.t > r.T ? false : null);
    r.ok = () => {
      g.on = false;
      g.quiet = true;
      F.help(r.l, 0.26);
      this.event(2, `${WHAT[r.what][2]} bak graven deres ble tatt`);
      this.chance(r.l);
    };
    r.no = () => {
      F.help(r.l, -0.2);
      F.barrage(0, LANES[r.l].x, nodeZ(r.l, F.f[r.l]), 5, 32, 1.2);
      this.event(-2, `${WHAT[r.what][2]} fikk skyte i fred på ${place(r.l, F.f[r.l]).the}`);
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
    const up = () => T.filter((g) => g.v.alive);
    r.marks = () => {
      const g = up().sort((a, b) => b.v.z - a.v.z)[0];
      return g ? [this.mark(g.v.x, g.v.z, g.v.y, 'Forsyninger, ' + up().length + ' igjen', { u: g.v })] : [];
    };
    r.test = () => {
      const a = up().filter((g) => g.v.arrived || g.v.v < 0.2 && g.v.z > -110).length;
      return !up().length ? true : a >= 2 || (a && a === up().length) ? a < 2 : null;
    };
    r.ok = () => {
      for (let l = 0; l < 3; l++) F.help(l, 0.17);
      F.need = [-26, -26, -26];
      this.event(3, 'Forsyningsbilene ble stoppet på hovedveien');
      this.chance(this.best());
    };
    r.no = () => {
      for (let l = 0; l < 3; l++) F.help(l, -0.12);
      this.event(-2, 'Forsyningsbilene kom frem til fienden');
      this.soon = [this.t + 9, this.plan.effort, 3];
      for (const g of up()) g.home = this.t + 25;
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
    r.lag = 'Lag ' + s.n;
    // they come from the side, close enough to be a danger at once
    const w = r.l === 2 ? -1 : r.l === 0 ? 1 : this.R() < 0.5 ? -1 : 1,
      H = F.spawn(0, r.l, 5, { x: L.x + w * 62, z: z0 - 92, s: { why: 'hunt' } });
    F.give(H, 'attack', 1);
    H.sx = L.x + w * 38;
    H.stop = 22;
    r.T = 400;
    r.wait = 3;
    r.marks = () => {
      const o = [this.mark(r.bed.x, r.bed.z, undefined, 'Båren', { own: true })];
      if (H.alive) o.unshift(this.mark(H.cx, H.cz, undefined, 'De skyter på båren', { r: 12 }));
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
      this.event(1, `Båren fra ${L.the} kom trygt inn`);
    };
    r.no = () => {
      done();
      F.help(r.l, -0.14);
      this.event(-1, `Båren fra ${L.the} kom ikke gjennom`);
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
    r.T = 78;
    r.wait = 4;
    r.d = F.f[1];
    r.marks = () => [this.mark(c.cx, c.cz, undefined, 'Panservernlag' + this.left(r), { r: 9 }), this.mark(v.x, v.z, v.y, 'Vår panservogn', { own: true, main: false })];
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
      this.event(3, 'Panservognen vår kom frem langs veien');
    };
    r.no = () => {
      const m = c.men.find((q) => q.alive);
      if (m && v.alive) this.rockets.push({ x: m.x, y: W.height(m.x, m.z) + 1.4, z: m.z, v, t: 0 });
      F.help(1, -0.25);
      this.event(-3, 'Panservognen vår ble slått ut');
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
    this.radio(`Lag ${S[0].n}: Vi går ${place(l, F.f[l] + 1).to}.`);
    this.note('fremstøt ' + LANES[l].id);
  }
  flipped(l, d, side) {
    const P = place(l, d),
      F = this.F,
      s = F.squads.filter((q) => q.side && q.n && q.l === l && q.alive).sort((a, b) => b.alive - a.alive)[0];
    this.note((side ? 'VI TOK ' : 'DE TOK ') + P.name);
    this.dress?.set(F.f);
    if (side) {
this.radio(this.one([() => `${s ? 'Lag ' + s.n : 'Kommando'}: Vi er fremme ${P.at}. Stillingen er vår.`, () => `Kommando: Vi har tatt ${P.the}. Hold stillingen.`], 'took')());
      this.stock.strike = Math.min(14, this.stock.strike + 2);
      this.event(4, `Vi tok ${P.the}`, l);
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
      this.radio(d === 0 ? `Kommando: De er i ${P.the}! Slå dem ut igjen.` : `${s ? 'Lag ' + s.n : 'Kommando'}: Vi har mistet ${P.the}. Vi trekker oss til ${place(l, d - 1).the}.`, true);
      this.event(-4, d === 2 ? `Fienden tok tilbake graven sin ${LANES[l].side}` : `Fienden tok ${P.the}`, l);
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
    const F = this.F,
      S = this.stock;
    this.supply -= dt;
    let n = 0;
    for (const k in S) n += S[k];
    if (this.supply < 0) {
      this.supply = F.gained() >= 0 ? 48 : 75;
      if (S.strike < 12) S.strike++;
      if (S.seven < 3) S.seven++;
    }
    if (!n) S.strike += 2; // there is always one more, but only just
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
    for (const r of this.req) if (r.told) o.push(...r.marks());
    if (!o.length) {
      // nothing is asked for: point at the enemy in front of us where he pushes hardest
      const F = this.F,
        l = this.plan.effort,
        d = Math.min(3, F.f[l] + 1);
      o.push(this.mark(LANES[l].x, nodeZ(l, d), undefined, 'Fienden, ' + place(l, d).the, { r: 40 }));
    }
    return o;
  }
  goals() {
    const F = this.F,
      g = F.gained(),
      o = [
        ['Fronten', () => (g > 0 ? '+' : '') + g + ' m'],
        ['Avløsning om', () => clock(LENGTH - this.t)],
      ];
    for (const r of this.req)
      if (r.told) {
        const m = r.marks()[0];
        if (m) o.push(['Hjelp:', () => m.label]);
      }
    return o;
  }
}

// ---- the mission ----
let P = null;
const plan = () => (P && !P.used ? P : (P = newPlan()));
const D = (G) => G.front;
export const FRONT = {
  name: 'Frontlinjen',
  sub: 'Hovedoppdraget. Ti minutter på en front som lever.',
  frame: 'strike',
  drones: 14,
  quick: true,
  own: true, // chooses drone before each trip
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
return `Vi (blå bånd) og fienden (røde bånd) slåss om stillingene mellom skyttergravene. ${n === 3 ? 'Vi holder alle tre' : 'Vi har mistet ' + LANES[p.start.indexOf(0)].the}. Lagene ber om hjelp på radioen, og du velger hvem du hjelper. Fjern det som stopper dem, så rykker de frem. Hold ut i ti minutter til avløsningen kommer. Hovedangrepet ventes ${LANES[p.effort].side}.`;
  },
  get map() {
    const p = plan();
    return { view: [-400, -225, 890], marks: [], plan: p, draw: (g, X, Z, k) => frontMap.brief(g, X, Z, k, p) };
  },
  get info() {
    const s = LEVELS[level()].stock;
return `${s.strike} kamikazedroner på 5" og ${s.seven} på 7"${FRAMES.bomber ? `, og ${s.bomber} granatdroner` : ''}. 7" er best mot panser. Velg med 1${FRAMES.bomber ? ', 2 og 3' : ' og 2'} eller rullstikken mellom turene. Du får flere når det går bra.`;
  },
  setup(G) {
    const p = plan();
    p.used = true;
    G.wx = p.weather;
    G.world.weather(p.weather);
    const L = LEVELS[level()],
      lv = G.set.tempo === 'real' ? L : { ...L, adv: L.adv - 0.14 }; // with the next drone always in the air the pilot gets more done
    G.front = new Director(G, p, lv);
    G.front.dress = this.dress = this.dress || new Dressing(G.scene, G.world);
    this.dress.show(G.front.F.f);
    G.obj = G.front.goals();
    G.ready = 0;
  },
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
    d.update(dt);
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
    if (d.lostT > 24) return 'Skyttergraven er tapt på to steder. Vi trekker oss ut.';
    if (d.F.t >= LENGTH || d.F.f.filter((v) => v > 2).length > 1) return 'win';
    return null;
  },
  close() {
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
    const head = lost || g < -45 ? 'Vi ble presset tilbake' : g > 45 ? 'Fronten er rykket frem' : 'Linjen holdt';
    return {
      name: head,
      why: lost ? G.result.why : g > 45 ? `Vi tok i snitt ${g} meter langs fronten.` : g < -45 ? `Vi mistet i snitt ${-g} meter, men avløsningen kom frem i tide.` : 'Avløsningen er fremme. Stillingene er omtrent der de var.',
      top: top.map((e) => [clock(e.t), e.text, e.w > 0]),
      rows: [
        ['Oppdrag løst', d.tally.ok + ' av ' + (d.tally.ok + d.tally.no)],
        ['Nivå', d.lv.name],
      ],
      map: { view: [-400, -225, 890], marks: [], draw: (c, X, Z, k) => frontMap.result(c, X, Z, k, F) },
    };
  },
};
