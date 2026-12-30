// The Front Line for the medals: the pilot in frontpilot.js, weaving, from the start to the landing, failures included. Prints seconds, drones lost and
// where, and the medal. The clock stands still after the landing, so the roll call is not waited for.   node medalfront.mjs [seed=1] [n=5]
import fs from 'fs';
import { boot } from './sim/sim.mjs';
import { medalOf } from '../src/medals.js';
const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))),
  seed = +(opt.seed || 1);
await boot({ seed });
window.PI = { weave: 1 };
(0, eval)(fs.readFileSync(new URL('./frontpilot.js', import.meta.url), 'utf8'));
G.set.mode = 'acro';
G.set.danger = 1;
for (let i = 0; i < +(opt.n || 5); i++) {
  simSeed(seed * 100 + i);
  G.camp.mem.d.at = G.camp.from = null;
  G.start('front');
  let fails = 0,
    end = 0;
  for (let t = 0; t < 60 * 1500 && G.state === 'fly' && fails < 13 && !(end && t > end + 2400); t++) {
    sim.timers.run();
    pilot();
    G.input.poll(1 / 60);
    G.fly(1 / 60);
    const F = G.story.failed;
    if (F && !F.met) (F.met = 1), fails++;
    if (F && F.open) F.go = true;
    if (!end && G.story.beat.id === 'end') end = t;
  }
  const r = G.medals.run;
  console.log(end ? ['', 'bronze', 'silver', 'gold'][medalOf('front', r)] : 'not won', Math.round(r.t), r.lost, JSON.stringify(r.gone));
  G.toMenu();
}
process.exit(0);
