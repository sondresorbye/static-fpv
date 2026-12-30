// Best times and medals: old and broken records, what is counted, the report lines, skipping, and that the outline does not touch the flight.
import { boot } from './sim/sim.mjs';
import { LIMITS } from '../src/medals.js';
let bad = 0;
const ok = (n, c, x = '') => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + n, x));
await boot({ seed: 1, code: process.env.SIMPACK, store: { 'frontlinje.service': JSON.stringify({ v: 1, xp: 500, won: 2, best: { tur: { t: 'x' }, bro: { t: 400, lost: -2, medal: 9 } }, tally: 7 }) } });
G.camp.mem.d.facts.intro = 1; // the opening film has been seen
const M = G.medals,
  r = () => G.career.r,
  fly = (n) => {
    for (let i = 0; i < n; i++) sim.wait(1000 / 60), G.input.poll(1 / 60), G.fly(1 / 60);
  };
ok('an old record is kept and a broken one is tidied', r().xp === 500 && !r().best.tur && r().best.bro.t === 400 && r().best.bro.lost === 0 && r().best.bro.medal === 3 && r().tally === null, JSON.stringify(r().best));
ok('every story mission has limits, and gold is harder than silver', Object.keys(MISSIONS).filter((id) => MISSIONS[id].story && id !== 'wiretest').sort().join() === Object.keys(LIMITS).sort().join() && Object.values(LIMITS).every((l) => l.gold.t < l.silver.t && l.gold.lost <= l.silver.lost));
// flown for a moment, two drones lost and one hit, then won
const run = (t, lost) => {
  G.start('tur');
  if (G.story.film) G.story.film.end();
  for (let i = 0; i < 40 && !r().tally?.t; i++) fly(30); // the clip and the start are not in the time
  for (let i = 0; i < lost; i++) G.bus.emit('strike', { hit: 'miss' });
  G.bus.emit('strike', { hit: 'kill' });
  r().tally.t = r().tally.spent[G.story.beat.id] = t;
  G.end(true, '');
  sim.wait(2000); // the report comes by itself
  return document.querySelector('#d-medal').textContent;
};
const L = LIMITS.tur;
const a = run(400, L.silver.lost + 1),
  A = { ...r().best.tur };
ok('won slowly: bronze', A.medal === 1 && A.lost === L.silver.lost + 1 && A.hits === 1 && Math.round(A.t) === 400, a);
ok('the report says what is missing for silver', a.includes(`For silver: ${400 - L.silver.t} s faster, at most 1 drone lost, not 2.`) && a.includes('Your first time.') && a.includes('It cost most here'));
const b = run(L.silver.t - 5, 1);
ok('faster and with one lost: silver', r().best.tur.medal === 2 && b.includes(`For gold: ${L.silver.t - 5 - L.gold.t} s faster${L.gold.lost ? '.' : ', no drones lost.'}`) && b.includes(`${405 - L.silver.t} s faster than before`), b);
const c = run(100, 0);
ok('fast and clean: gold, and nothing more to ask for', r().best.tur.medal === 3 && !c.includes('For '), c);
const d = run(300, 3);
ok('a worse run takes nothing away', r().best.tur.medal === 3 && Math.round(r().best.tur.t) === 100, d);
ok('the card and the list show it', M.short('tur').includes('<svg') && M.short('tur').endsWith('1:40') && M.short('kroner', 1).endsWith('Done') && M.short('kroner') === '');
G.start('bro');
fly(30);
G.camp.skip();
fly(5);
const was = JSON.stringify(r().best.bro);
G.end(true, '');
sim.wait(2000);
ok('a skipped part: no time and no medal', JSON.stringify(r().best.bro) === was && /does not count/.test(document.querySelector('#d-medal').textContent));
G.set.danger = 0;
ok('with an enemy that never hits it is bronze', /needs enemy accuracy/.test(run(100, 0)));
G.set.danger = 1;
r().best = {};
// the outline: the same flight with and without, and it is really there
const trip = (on) => {
  G.set.ghost = on;
  simSeed(5);
  simFresh && simFresh(5);
  G.start('tur');
  M.ghosts = null;
  let seen = 0;
  const id = G.story.beat.id;
  for (let i = 0; i < 900; i++) {
    if (i === 60) {
      const p = [];
      for (let k = 0; k < 300; k++) p.push([G.q.p[0] + k * 0.5, G.q.p[1] + 3, G.q.p[2]]);
      M.way = p;
      M.beat = id;
      M.t0 = G.story.t - 30;
      M.part();
      M.start(id);
    }
    sim.wait(1000 / 60);
    G.input.poll(1 / 60);
    G.fly(1 / 60);
    M.draw(G.scene);
    if (M.o && M.o.visible) seen++;
  }
  return [seen, JSON.stringify([G.q.p, G.q.v, G.units.men.map((m) => [m.x, m.z, m.hp]), G.story.t, Math.random()])];
};
const off = trip(0),
  on = trip(1);
ok('the outline is seen when it is on, and only then', !off[0] && on[0] > 100, off[0] + ' ' + on[0]);
ok('the flight, the enemy and the random numbers are the same with it', off[1] === on[1]);
G.career.wipe();
ok('a wiped record has no outline left', !Object.keys(M.S ? M.all() : {}).length);
process.exit(bad ? 1 : 0);
