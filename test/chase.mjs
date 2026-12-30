// The way home in Last Light, flown in Node with the sticks only, by somebody who errs like a person (hands and eyes from test/tower/pilot.mjs).
//   node test/chase.mjs [jordet pair bikes farm heavy | whole] [first | knows | clean | straight | idle] [n=20] [seed=1] [lv=0.5|1|2] [v: what happens]
// first: has never seen it. Takes what is nearest, comes in from where he is, and forgets that they turn away. knows: the order, the lead,
// and that the last one must be hit from the side. straight: as knows, but dives in a straight line and never corrects the last 25 metres.
// A part counts as done when it is done on the first try. whole: the five in a row without failing, and Colver is not in it (hard.py has it).
import fs from 'fs';
import { boot } from './sim/sim.mjs';
const A = process.argv.slice(2),
  opt = Object.fromEntries(A.filter((a) => a.includes('=')).map((a) => a.split('='))),
  say = A.includes('v'),
  skill = A.find((a) => /^(first|knows|clean|straight|idle)$/.test(a)) || 'knows',
  parts = A.filter((a) => /^(jordet|pair|bikes|farm|heavy|whole)$/.test(a)),
  N = +(opt.n || 20),
  seed = +(opt.seed || 1);
await boot({ seed, code: process.env.SIMPACK });
const src = fs.readFileSync(new URL('./chasepilot.js', import.meta.url), 'utf8');
(0, eval)(src);
G.snd.start = () => {};
const IDS = ['jordet', 'pair', 'bikes', 'farm', 'heavy'];
for (const part of parts.length ? parts : IDS) {
  const R = [];
  for (let i = 0; i < N; i++) {
    chasePilot(skill, seed * 1000 + i);
    G.set.danger = +(opt.lv || 1);
    G.camp.mem.d.at = null;
    G.camp.mem.d.facts.intro = 1; // the opening has been seen
    G.camp.from = part === 'whole' || part === 'jordet' ? null : { id: 'tur', beat: part, m: { krok: 0, harm: 1, barn: 0, fled: 0, down: 0 } };
    G.start('tur');
    const S = G.story,
      stop = part === 'whole' ? 'kvern' : IDS[IDS.indexOf(part) + 1] || 'kvern',
      s0 = G.sent;
    let n = 0;
    while (n < 60 * 260 && !S.failed && S.beat.id !== stop && G.state === 'fly') chaseStep(), n++;
    R.push({ ok: S.beat.id === stop, why: S.failed ? Object.keys(S.fails)[0] : S.beat.id === stop ? '' : 'time', beat: S.beat.id, t: n / 60, sent: G.sent - s0, harm: S.harm ? S.harm.n : -1, miss: S.log.filter((l) => l[2] === 'near miss').length });
    if (say) console.log(S.log.map((l) => l[0].toFixed(1) + ' ' + l[2]).join('\n'), R[R.length - 1]);
  }
  const ok = R.filter((r) => r.ok),
    md = (l) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1].toFixed(0) : '-'),
    why = {};
  for (const r of R) if (!r.ok) why[r.beat + ':' + r.why] = (why[r.beat + ':' + r.why] || 0) + 1;
  console.log(`${part.padEnd(7)} ${skill.padEnd(8)} ${ok.length}/${N}  t ok ${md(ok.map((r) => r.t))}  drones ${md(R.map((r) => r.sent))}  damage ${md(ok.map((r) => r.harm))}  near misses ${md(R.map((r) => r.miss))}  lost ${JSON.stringify(why)}`);
}
process.exit(0);
