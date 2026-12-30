// The Night Drive, flown in Node with the sticks only (chasepilot.js has the hands, nightpilot.js knows where to go).
//   node test/night.mjs [passengers eyes way home lights | whole] [first | knows | idle] [n=20] [seed=1] [lv=0.5|1|2] [acro] [v: what happens]
import fs from 'fs';
import { boot } from './sim/sim.mjs';
const A = process.argv.slice(2),
  opt = Object.fromEntries(A.filter((a) => a.includes('=')).map((a) => a.split('='))),
  say = A.includes('v'),
  acro = (globalThis.chaseAcro = A.includes('acro')),
  skill = A.find((a) => /^(first|knows|clean|straight|idle)$/.test(a)) || 'knows',
  parts = A.filter((a) => /^(passengers|eyes|way|home|lights|whole)$/.test(a)),
  N = +(opt.n || 20),
  seed = +(opt.seed || 1);
await boot({ seed, code: process.env.SIMPACK });
const src = fs.readFileSync(new URL('./chasepilot.js', import.meta.url), 'utf8'),
  src2 = fs.readFileSync(new URL('./nightpilot.js', import.meta.url), 'utf8');
(0, eval)(src);
(0, eval)(src2);
G.snd.start = () => {};
const IDS = ['passengers', 'eyes', 'way', 'home', 'lights'];
for (const part of parts.length ? parts : IDS) {
  const R = [];
  for (let i = 0; i < N; i++) {
    chasePilot(skill, seed * 1000 + i);
    G.set.danger = +(opt.lv || 1);
    G.camp.mem.d.at = null;
    G.camp.from = part === 'whole' ? null : { id: 'nightdrive', beat: part, m: { harm: 0 } };
    G.start('nightdrive');
    const S = G.story,
      stop = part === 'whole' ? 'end' : IDS[IDS.indexOf(part) + 1] || 'end',
      done = () => S.beat.id === stop || (stop === 'end' && S.over),
      s0 = G.sent;
    let n = 0;
    while (n < 60 * 260 && !S.failed && !done() && G.state === 'fly') chaseStep(), n++;
    R.push({ ok: done(), why: S.failed ? Object.keys(S.fails)[0] : done() ? '' : 'time', beat: S.beat.id, t: n / 60, sent: G.sent - s0, harm: S.harm ? S.harm.n : -1, miss: S.log.filter((l) => l[2] === 'near miss').length });
    if (say) console.log(S.log.map((l) => l[0].toFixed(1) + ' ' + l[2]).join('\n'), R[R.length - 1]);
  }
  const ok = R.filter((r) => r.ok),
    md = (l) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1].toFixed(0) : '-'),
    why = {};
  for (const r of R) if (!r.ok) why[r.beat + ':' + r.why] = (why[r.beat + ':' + r.why] || 0) + 1;
  console.log(`${part.padEnd(7)} ${skill.padEnd(8)} ${acro ? 'acro ' : ''}${ok.length}/${N}  t ok ${md(ok.map((r) => r.t))}  drones ${md(R.map((r) => r.sent))}  damage ${md(ok.map((r) => r.harm))}  near misses ${md(R.map((r) => r.miss))}  lost ${JSON.stringify(why)}`);
}
process.exit(0);
