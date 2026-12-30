// The service record: experience, levels, what is unlocked, statistics, and moving it all between copies of the game.
// Everything is read straight from the game when a mission ends. Events from the bus fill in what cannot be read, and where both
// know the same number the larger one counts, so nothing is counted twice.
import { store } from './input.js';
import { bestKey } from './report.js';
import { cleanBest, cleanTally, LIMITS } from './medals.js';
import { combat } from './ops.js';
import { MISSIONS } from './missions.js';
import { FRAMES } from './quad.js';
import { PARTS, PAINTS, PROPS, SLOTS, STD, tidy, buildFrame, numbers } from './parts.js';
export const RANKS = [
  'Recruit',
  'Trainee',
  'Reserve pilot',
  'Pilot',
  'Line pilot',
  'Seasoned pilot',
  'First pilot',
  'Strike pilot',
  'Precision pilot',
  'Pair leader',
  'Team leader',
  'Mentor',
  'Instructor',
  'Chief pilot',
  'Deputy platoon leader',
  'Platoon leader',
  'Operations officer',
  'Head of training',
  'Second in command',
  'Commander, drone unit',
];
// experience needed for each level. The first mission always gives level 2, then about one level per mission in the first hour.
export const STEPS = [0, 40, 220, 420, 640, 880, 1150, 1450, 1780, 2150, 2570, 3050, 3600, 4250, 5000, 5900, 6950, 8150, 9550, 11200];
// one new thing per level, from level 2
export const AT = ['prop.soft', 'paint.olive', 'batt.light', 'motor.quick', 'cam.wide', 'load.frag', 'paint.earth', 'prop.hard', 'link.far', 'motor.lift', 'load.shaped', 'blades.smoke', 'cam.clear', 'load.light', 'paint.sand', 'blades.green', 'paint.winter', 'blades.signal', 'paint.night'];
// and these come from what you do
export const GOALS = [
  { id: 'inside', text: 'Hit five targets inside buildings', n: 5, get: (r) => r.inside, gives: 'paint.ruin' },
  { id: 'jam', text: 'Complete Daybreak', n: 1, get: (r) => Math.max(r.kinds.jammer || 0, r.per.daggry ? r.per.daggry.w : 0), gives: 'link.anti' },
  { id: 'home', text: 'Bring the drone home three times', n: 3, get: (r) => r.home, gives: 'batt.long' },
  // it was The Forest that gave this one. That mission is gone, and those who flew it keep the paint
  { id: 'canopy', text: 'Complete Under the Canopy', n: 1, get: (r) => Math.max(r.per.kroner ? r.per.kroner.w : 0, r.per.forest ? r.per.forest.w : 0), gives: 'paint.leaf' },
  { id: 'heavy', text: 'Destroy three armored vehicles', n: 3, get: (r) => (r.kinds.tank || 0) + (r.kinds.ifv || 0), gives: 'paint.rust' },
  { id: 'lap', text: 'Fly a full lap of Ruin Run', n: 1, get: (r) => r.laps, gives: 'paint.drill' },
  { id: 'far', text: 'Hit a target 800 meters from the start', n: 800, unit: ' m', get: (r) => Math.round(r.longest), gives: 'paint.haze' },
  { id: 'won', text: 'Complete ten missions', n: 10, get: (r) => r.won, gives: 'paint.worn' },
];
const GROUP = { paint: ['Paint', PAINTS], blades: ['Prop color', PROPS] };
export const itemName = (k) => {
  const [a, b] = k.split('.');
  return GROUP[a] ? `${GROUP[a][0].toLowerCase()} "${GROUP[a][1][b].name}"` : `${PARTS[a].name.toLowerCase()} "${PARTS[a].opts[b].name}"`;
};
const SAME = { mortarpit: 'mortar', mgpost: 'nest' };
const KINDS = { tank: 40, ifv: 30, jammer: 40, gun: 20, truck: 15, uaz: 10, crates: 15, nest: 20, flatbed: 15, lorry: 15, mortar: 20, moto: 20, railgun: 40 };
const NUM = ['xp', 'missions', 'won', 'sec', 'dist', 'sent', 'lost', 'home', 'attacks', 'hits', 'men', 'inside', 'longest', 'requests', 'dodged', 'marked', 'laps', 'lap'];
const num = (v, hi = 1e9) => (typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(v, hi) : 0),
  obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// Takes anything, gives a valid record. Damaged fields become zero, the rest is kept.
export function clean(d) {
  d = obj(d);
  const r = { v: 1 };
  for (const k of NUM) r[k] = num(d[k]);
  r.kinds = {};
  for (const [k, v] of Object.entries(obj(d.kinds)).slice(0, 40)) if (/^[a-z0-9_]{1,16}$/i.test(k) && num(v)) r.kinds[k] = num(v);
  r.per = {};
  for (const [k, v] of Object.entries(obj(d.per)).slice(0, 40)) if (/^[a-z0-9_]{1,16}$/i.test(k)) r.per[k] = { n: num(obj(v).n), w: num(obj(v).w) };
  r.builds = {};
  for (const id of Object.keys(obj(d.builds))) if (Object.hasOwn(FRAMES, id)) r.builds[id] = tidy(id, d.builds[id]);
  r.seen = Array.isArray(d.seen) ? d.seen.filter((x) => typeof x === 'string').slice(0, 80) : [];
  const l = obj(d.last);
  r.last = Array.isArray(l.rows) ? { name: String(l.name || '').slice(0, 40), rows: l.rows.filter((a) => Array.isArray(a) && a.length === 2).slice(0, 12).map((a) => [String(a[0]).slice(0, 60), num(a[1])]) } : null;
  r.best = cleanBest(d.best);
  r.tally = cleanTally(d.tally);
  return r;
}
const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
};
const HEAD = 'FRONTLINE-RECORD-1',
  OLD = 'FRONTLINJE-TJENESTE-1', // files from before the game was in English

  KEY = /^(service|set|alt|camp|(best|rapport)\.[a-z0-9_]{1,20}|cal\..{1,120})$/i;

export class Career {
  constructor(G) {
    this.G = G;
    let d = store.get('service');
    if (!d || typeof d !== 'object' || Array.isArray(d) || typeof d.xp !== 'number') d = store.get('service.old'); // damaged or gone: the copy from the mission before
    this.r = clean(d);
    this.run = null;
    this.fit = null;
    this.news = null;
    const b = G.bus,
      ev = (n, f) => b.on(n, (e) => this.run && f(this.run.ev, e || {}));
    ev('boom', (t) => t.booms++);
    ev('kill', (t, e) => {
      const n = num(e.n) || 1;
      if (e.what === 'man') t.men += n;
      else if (e.what) t.kinds[SAME[e.what] || e.what] = (t.kinds[SAME[e.what] || e.what] || 0) + n;
      if (e.window) t.inside += n;
      this.far(e.p);
    });
    b.on('home', () => this.homed());
    ev('dodged', (t) => t.dodged++);
    ev('requestdone', (t, e) => e.ok !== false && t.req++);
    // the game itself closes the mission. This is for modes that end in another way, and waits until they are done.
    b.on('end', (e) => {
      const t = this.run;
      queueMicrotask(() => t && this.run === t && ((t.done = true), this.close(!!(e && e.win))));
    });
    addEventListener('pagehide', () => this.close(false, true));
  }
  save() {
    store.set('service', this.r);
  }
  get level() {
    let l = 1;
    while (l < STEPS.length && this.r.xp >= STEPS[l]) l++;
    return l;
  }
  // 0..1 towards the next level
  get part() {
    const l = this.level;
    return l >= STEPS.length ? 1 : (this.r.xp - STEPS[l - 1]) / (STEPS[l] - STEPS[l - 1]);
  }
  has(k) {
    if (k.endsWith('.std')) return true;
    const i = AT.indexOf(k);
    if (i >= 0) return this.level >= i + 2;
    const g = GOALS.find((g) => g.gives === k);
    return g ? g.get(this.r) >= g.n : false;
  }
  // what it takes to get it
  need(k) {
    const i = AT.indexOf(k);
    if (i >= 0) return 'Level ' + (i + 2);
    const g = GOALS.find((g) => g.gives === k);
    return g ? `${g.text} (${Math.min(g.get(this.r), g.n)} of ${g.n}${g.unit || ''})` : '';
  }
  all() {
    return [...AT, ...GOALS.map((g) => g.gives)];
  }
  unseen(k) {
    return this.has(k) && !k.endsWith('.std') && !this.r.seen.includes(k);
  }
  see(k) {
    if (this.unseen(k)) {
      this.r.seen.push(k);
      this.save();
    }
  }

  // ---- builds ----
  build(id) {
    const s = tidy(id, this.r.builds[id]);
    for (const k of [...SLOTS, 'paint', 'blades']) if (!this.has(k + '.' + s[k])) s[k] = 'std';
    return s;
  }
  choose(id, k, v) {
    if (!this.has(k + '.' + v)) return false;
    this.r.builds[id] = tidy(id, { ...this.build(id), [k]: v });
    this.see(k + '.' + v);
    this.save();
    return true;
  }
  standard(id) {
    delete this.r.builds[id];
    this.save();
  }
  // the drone about to fly: frame, game effects, and hover throttle for the assisted mode
  ready(id) {
    const b = buildFrame(id, this.build(id)),
      o = { id, ...b, hover: b.std ? 1 : numbers(id, b.s).hover / numbers(id, {}).hover };
    return (this.fit = o);
  }

  // ---- one mission ----
  begin(id) {
    this.close(false); // restarted from the pause menu
    this.run = { id, sec: 0, dist: 0, booms: 0, home: 0, homeAt: 0, lost: 0, seen: null, far: 0, away: false, best: num(store.get(bestKey(this.G, id, this.G.set.tempo !== 'real' && combat(id, MISSIONS[id])))), ev: { booms: 0, men: 0, kinds: {}, inside: 0, req: 0, dodged: 0 } };
    this.news = null;
  }
  far(p) {
    const b = this.G.base;
    if (this.run && p && b) {
      const x = p[0] ?? p.x,
        z = p[2] ?? p.z;
      if (isFinite(x) && isFinite(z)) this.run.far = Math.max(this.run.far, Math.hypot(x - b.x, z - b.z));
    }
  }
  homed() {
    const t = this.run,
      G = this.G;
    if (!t || t.homeAt === G.sent) return; // one drone comes home once
    t.homeAt = G.sent;
    t.home++;
  }
  tick(dt) {
    const t = this.run,
      G = this.G,
      q = G.q;
    if (!t) return;
    if (G.lost && G.lost !== t.seen) {
      t.seen = G.lost;
      if (G.lost.boom) t.booms++;
      if (G.lost.why !== 'reset') t.lost++;
      t.away = false;
    }
    if (q.dead || !(q.speed > 0.5)) {
      if (t.away && !q.dead && G.home < 45 && q.p[1] - G.world.height(q.p[0], q.p[2]) < 0.4) {
        t.away = false;
        this.homed();
      }
      return;
    }
    t.sec += dt;
    t.dist += q.speed * dt;
    if (G.home > 150) t.away = true;
  }
  // The mission is over, won, lost or left. Safe to call more than once.
  close(win, quiet) {
    const t = this.run,
      G = this.G,
      r = this.r;
    if (!t) return null;
    this.run = null;
    // from a checkpoint of The Front Line the numbers of the battle go on where they were, but those were counted then
    const F = t.from || { men: 0, hits: 0, sent: 0 },
      hit = Math.max(0, num(G.hits) - F.hits),
      played = t.sec > 12 || t.booms || hit;
    if (!played && !win) return null;
    const lv = this.level,
      had = this.all().filter((k) => this.has(k)),
      U = G.units,
      done = !!G.result || !!win || !!t.done,
      men = Math.max(U.men.filter((m) => m.by === 'drone' && !m.own).length, num(G.men) - F.men, t.ev.men),
      inside = Math.max(U.men.filter((m) => m.by === 'drone' && !m.own && m.floor !== undefined).length, t.ev.inside),
      kinds = { ...t.ev.kinds };
    for (const u of U.vehicles)
      if (!u.alive && !u.quiet && !u.own && !u.old && !G.front) {
        kinds['.' + u.type] = (kinds['.' + u.type] || 0) + 1;
        if (t.booms) this.farIn(t, u);
      }
    for (const m of U.men) if (m.by === 'drone' && !m.own) this.farIn(t, m);
    for (const k of Object.keys(kinds))
      if (k[0] === '.') {
        kinds[k.slice(1)] = Math.max(kinds[k.slice(1)] || 0, kinds[k]);
        delete kinds[k];
      }
    const nk = Object.values(kinds).reduce((a, b) => a + b, 0),
      attacks = Math.max(t.booms, t.ev.booms, hit),
      hits = Math.min(attacks, hit),
      marked = (G.marks || []).filter((m) => m.marked).length,
      laps = G.lap && G.lap.best ? Math.max(1, Math.round((G.lap.n || 0) || 1)) : 0;
    // experience
    const rows = [],
      add = (n, v) => (v = Math.round(v)) > 0 && rows.push([n, v]);
    if (done) add(win ? 'Mission complete' : 'Mission flown', win ? 110 : 40);
    add('Time in the air', Math.min(30, (t.sec / 60) * 4));
    add('Soldiers', Math.min(110, men * 4));
    add('Vehicles and equipment', Math.min(200, Object.entries(kinds).reduce((a, [k, n]) => a + n * (KINDS[k] || 15), 0)));
    add('Targets inside buildings', Math.min(80, inside * 6));
    add('Targets marked', marked * 15);
    if (attacks >= 3) add('Precision', (hits / attacks) * 60);
    add('Drones brought home', Math.min(60, t.home * 20));
    add('Requests met', t.ev.req * 35);
    add('Laps of the course', Math.min(60, laps * 25));
    if (win && t.best && num(G.final) > t.best) add('Better than before', 20);
    const xp = rows.reduce((a, b) => a + b[1], 0);
    // statistics
    r.xp += xp;
    r.missions++;
    if (win) r.won++;
    r.sec += t.sec;
    r.dist += t.dist;
    r.sent += Math.max(0, num(G.sent) - F.sent);
    r.lost += t.lost;
    r.home += t.home;
    r.attacks += attacks;
    r.hits += hits;
    r.men += men;
    r.inside += inside;
    r.longest = Math.max(r.longest, t.far);
    r.requests += t.ev.req;
    r.dodged += t.ev.dodged;
    r.marked += marked;
    if (t.id === 'course' && laps) {
      r.laps += laps;
      r.lap = r.lap ? Math.min(r.lap, G.lap.best) : G.lap.best;
    }
    for (const [k, n] of Object.entries(kinds)) r.kinds[k] = (r.kinds[k] || 0) + n;
    const p = (r.per[t.id] ||= { n: 0, w: 0 });
    p.n++;
    if (win) p.w++;
    r.last = { name: (G.m && G.m.name) || '', rows };
    const got = this.all().filter((k) => this.has(k) && !had.includes(k));
    const old = store.get('service');
    if (old && typeof old.xp === 'number') store.set('service.old', old);
    this.save();
    this.news = quiet ? null : { xp, up: this.level > lv, level: this.level, got, frame: G.frame, vehicles: nk };
    return this.news;
  }
  farIn(t, m) {
    const b = this.G.base;
    if (b) t.far = Math.max(t.far, Math.hypot(m.x - b.x, m.z - b.z));
  }

  // ---- moving to another copy, browser or machine ----
  pack() {
    const o = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k.startsWith('frontlinje.')) continue;
        const n = k.slice(11);
        if (KEY.test(n)) o[n] = store.get(n);
      }
    } catch {}
    o.service = this.r;
    const b = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));
    return `${HEAD}\n${b.replace(/(.{76})/g, '$1\n')}\n${hash(b)}\n`;
  }
  // Reads the text without changing anything. Returns null if it is not whole.
  static unpack(txt) {
    try {
      const s = String(txt).slice(0, 2e6).replace(/\s+/g, ' ').trim().split(' ');
      if (![HEAD, OLD].includes(s.shift())) return null;
      const h = s.pop(),
        b = s.join('');
      if (hash(b) !== h) return null;
      const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0))));
      const out = {};
      for (const [k, v] of Object.entries(obj(o))) if (KEY.test(k)) out[k] = v;
      if (!out.service) return null;
      out.service = clean(out.service);
      return out;
    } catch {
      return null;
    }
  }
  use(o) {
    this.run = null;
    store.set('service.old', this.r);
    for (const [k, v] of Object.entries(o)) store.set(k, v);
    this.r = clean(o.service);
  }
  wipe() {
    store.set('service.old', this.r);
    this.r = clean({});
    this.G.medals.wipe(Object.keys(LIMITS));
    this.save();
  }
}
export { STD };
