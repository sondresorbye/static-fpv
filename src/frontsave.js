import { store } from './input.js';
// The checkpoints of The Front Line. In every breather the true state of the battle is written down: who holds what, who is alive,
// the vehicles and the wrecks, the drones and the numbers. Setting it up again starts the chance in the battle from the same place
// each time, so the next part begins the same way however often you try it.
const KEY = 'front.cp';
export const saved = () => {
  const c = store.get(KEY);
  return c && c.v === 2 ? c : null;
};
export const forget = () => store.set(KEY, null);
export function save(D, part, name) {
  const G = D.G,
    F = D.F,
    r = (v) => Math.round(v * 10) / 10,
    copy = (o) => JSON.parse(JSON.stringify(o)),
    { seed, start, effort, weather } = D.plan;
  const c = {
    v: 2,
    part,
    name,
    level: D.level,
    plan: { seed, start, effort, weather },
    t: F.t,
    act: D.act,
    F: copy({ f: F.f, f0: F.f0, adv: F.adv, pool: F.pool, fallen: F.fallen, byDrone: F.byDrone || 0, events: F.events, lz: F.lz, garr: F.garr, start: F.start, pos0: F.pos0, tanks: F.tanks || 0 }),
    squads: F.squads.filter((s) => s.alive && !s.kind && !s.leave).map((s) => ({ side: s.side, l: s.l, n: s.n, first: s.first, size: s.size, alive: s.alive })),
    // guns that nobody has taken are still there
    guns: F.guns.filter((g) => !g.side && g.v.alive && !g.quiet && /^(tank|ifv|nest|mgpost)$/.test(g.v.type)).map((g) => [g.v.type, r(g.v.x), r(g.v.z), r(g.v.yaw), g.l, g.crew ? g.crew.filter((m) => m.alive).length : 0, g.v.net ? 1 : 0]),
    ifv: { alive: F.ifv.v.alive, x: r(F.ifv.v.x), z: r(F.ifv.v.z), out: !!F.ifv.out },
    wrecks: G.units.vehicles.filter((v) => !v.alive && !v.old && v !== F.ifv.v).slice(-9).map((v) => [v.type, r(v.x), r(v.z), r(v.yaw)]),
    D: copy({ tally: D.tally, stock: D.stock, last: D.last, id: D.id, debt: D.debt, k: D.k }),
    G: copy({ t: G.t, score: G.score, men: G.men, hits: G.hits, sent: G.sent, ownLost: G.ownLost }),
    st: copy(G.ops.st),
  };
  store.set(KEY, c);
  return c;
}
// Puts it all back into a battle that has just been made with plan.start as it was at the checkpoint.
export function load(D, c) {
  const F = D.F,
    G = D.G,
    U = G.units,
    old = new Set(F.squads.flatMap((s) => s.men));
  for (const m of old) m.gone = true; // gives up his place in cover
  U.men = U.men.filter((m) => !old.has(m));
  F.squads = [];
  Object.assign(F, JSON.parse(JSON.stringify(c.F)));
  F.t = D.t = c.t;
  for (const q of c.squads) {
    const s = F.squad(q.side, q.l, q.side ? (q.first ? F.f[q.l] : Math.max(Math.min(0, F.f[q.l]), F.f[q.l] - 1)) : F.f[q.l] + 1, q.alive);
    if (q.n) s.n = q.n;
    s.first = q.first;
    F.put(s);
    s.size = q.size;
  }
  // squads that are gone come back from the reserve, so they must be there as empty ones
  for (let n = 1; n < 7; n++)
    if (!F.squads.some((s) => s.n === n)) {
      const s = F.squad(1, (n - 1) % 3, Math.min(0, F.f[(n - 1) % 3]), n < 4 ? 6 : 5);
      s.n = n;
      s.first = n < 4;
      s.alive = 0;
    }
  for (const [type, x, z, yaw, l, crew, net] of c.guns) {
    if (type !== 'tank' && type !== 'ifv' && !crew) continue;
    const g = F.car(type, x, z, yaw, 0, { l, net: !!net });
    if (crew) {
      g.crew = D.crew(l, x - Math.sin(yaw) * 0.6, z - Math.cos(yaw) * 0.5, crew, 0.5).men;
      g.v.crew = g.crew[0];
    }
  }
  for (const [type, x, z, yaw] of c.wrecks) F.hulk(type, x, z, 1, yaw);
  const v = F.ifv.v;
  Object.assign(v, { x: c.ifv.x, z: c.ifv.z, y: undefined });
  v.place();
  F.ifv.out = c.ifv.out;
  if (!c.ifv.alive) {
    v.alive = false;
    v.hull.material = F.dead();
    if (v.tur) v.tur.material = v.hull.material;
  }
  Object.assign(D, JSON.parse(JSON.stringify(c.D)));
  if (D.stock.bomber !== undefined) D.stock = { strike: D.stock.strike + D.stock.bomber, seven: D.stock.seven }; // saved when there was a grenade drone here
  D.act = c.act;
  D.part = c.part;
  D.done = c.act; // this checkpoint is not reached twice
}
// the numbers of the game are set to zero when a mission starts, so they come last
export function numbers(D, c) {
  Object.assign(D.G, c.G);
  const r = D.G.career.run;
  if (r) r.from = { men: c.G.men, hits: c.G.hits, sent: c.G.sent };
  Object.assign(D.G.ops.st, JSON.parse(JSON.stringify(c.st)));
}
