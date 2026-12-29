// The fiber test, flown by a pilot who only has the sticks. node test/wire/pilot.mjs [skill: clean | knows | first | angle] [way: best | wide | loop] [n=10] [seed=1] [v]
import fs from 'fs';
import { boot } from '../sim/sim.mjs';
const A = process.argv.slice(2),
  opt = Object.fromEntries(A.filter((a) => a.includes('=')).map((a) => a.split('='))),
  [skill = 'knows', way = 'best'] = A.filter((a) => !a.includes('=') && a !== 'v'),
  say = A.includes('v'),
  N = +(opt.n || 10),
  seed = +(opt.seed || 1);
await boot({ seed, code: process.env.SIMPACK });
const D = new URL('..', import.meta.url).pathname;
export const code = (skill, seed) => {
  const t = fs.readFileSync(D + 'tower/pilot.mjs', 'utf8');
  return `const skill='${skill}',seed=${seed};` + t.slice(t.indexOf('export const SKILL'), t.indexOf('// ---- the four parts')).replace('export ', '').replace("skill === 'angle'", "/angle/.test(skill)").replace('SKILL[skill]', "SKILL[skill.replace('angle-','')]") + 'let B=null;' + fs.readFileSync(D + 'wire/hands.js', 'utf8') + ';globalThis.step=step;globalThis.pilotSeq=()=>seq;';
};
(0, eval)(`{${code(skill, seed)}}`);
globalThis.WAYNAME = way;
G.start('wiretest');
G.set.mode = /angle/.test(skill) ? 'angle' : 'acro';
const T = {},
  L = [];
let last = 0,
  down = 0,
  n = 0;
G.bus.on('lost', (e) => {
  const w = G.wt.down > down ? 'jammer' : G.link.felled ? 'fibre' : e.why;
  down = G.wt.down;
  T[w] = (T[w] || 0) + 1;
  n++;
  L.push(`${w} ${(G.t - G.wt.t).toFixed(0)}s top ${G.fibre.top.toFixed(2)} at ${G.q.p.map((v) => v.toFixed(1)).join(' ')} seq ${pilotSeq()}`);
});
if (say) G.bus.on('fibre', (e) => console.log((G.t - G.wt.t).toFixed(1), e.what, e.strain.toFixed(2), G.q.p.map((v) => v.toFixed(1)).join(' ')));
for (let i = 0; i < 60 * 900 && n < N; i++) {
  const t = performance.now();
  step();
  globalThis.busy = (globalThis.busy || 0) + performance.now() - t;
}
console.log(skill, way, JSON.stringify(T));
if (say || N < 12) console.log(L.join('\n'));
process.exit(0);
