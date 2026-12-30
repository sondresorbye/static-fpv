// Last Light from the first jeep to the end of the report, in Node: fails on any exception or error. Not whether it is won, chase.mjs and hard.py ask that.
//   node test/lastlight.mjs [n=6] [seed=1]
// Pictures are walked through (deep in sim.mjs) six times a second, for some code only runs when something is drawn. A part that is lost is left for the next one.
// At Colver nobody shoots: every other flight the fuel burns late, when the first ones drive out, and else never, until the tank is over the hill.
import fs from 'fs';
import { boot, errors } from './sim/sim.mjs';
const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))),
  N = +(opt.n || 6),
  seed = +(opt.seed || 1),
  err = console.error;
console.error = (...a) => (errors.push(a.map(String).join(' ')), err(...a));
await boot({ seed, code: process.env.SIMPACK, deep: true });
(0, eval)(fs.readFileSync(new URL('./chasepilot.js', import.meta.url), 'utf8'));
G.snd.start = () => {};
let bad = 0;
for (let i = 0; i < N; i++) {
  const n0 = errors.length,
    burn = i % 2 ? 0.45 + 0.09 * ((i >> 1) % 5) : 9, // of the time until the tank is away
    went = [];
  let n = 0,
    t0 = 0,
    out = 0,
    e = null;
  try {
    const start = (id) => {
      G.camp.mem.d.at = null;
      G.camp.mem.d.facts.intro = 1; // the opening has been seen
      G.camp.from = id ? { id: 'tur', beat: id, m: { krok: 0, harm: 1, barn: 0, fled: 0, down: 0 } } : null;
      G.start('tur');
    };
    chasePilot(i % 3 === 2 ? 'first' : 'knows', seed * 1000 + i);
    start();
    const B = G.story.def.beats.map((b) => b.id);
    for (; n < 60 * 600 && G.state === 'fly'; n++) {
      chaseStep();
      if (n % 10 === 0) G.draw(1 / 6), ui.tick(1 / 6);
      const S = G.story,
        b = S.beat.id;
      if (went[went.length - 1] !== b) went.push(b), (t0 = S.t);
      if (b === 'kvern') {
        out = Math.max(out, Object.values(S.k.v).filter((v) => v.driver).length);
        if (S.t - t0 > burn * 76 && !S.k.lit) (S.k.lit = 'tank' + (i % 3)), (S.hush = true); // as when a drone goes off at one of the fuel tanks
      }
      if (!S.failed || n % 60) continue;
      if (b === 'kvern') break;
      start(B[B.indexOf(b) + 1]);
    }
  } catch (x) {
    e = x.stack.split('\n').slice(0, 6).join('\n');
  }
  if (errors.length > n0) e = (e ? e + '\n' : '') + errors.slice(n0, n0 + 3).join('\n');
  if (!e && !out) e = 'nobody drove out of Colver'; // then the slow half of it was not tested
  if (!e && i % 2 && went[went.length - 1] !== 'tallet') e = 'it did not get to the end';
  bad += !!e;
  console.log(`${e ? 'FAIL' : 'OK  '} flight ${i + 1}  ${(n / 60).toFixed(0)} s  ${went.join(' ')}, ${out} drove out of Colver${e ? '\n' + e : ''}`);
}
process.exit(bad ? 1 : 0);
