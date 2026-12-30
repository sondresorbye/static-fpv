// The Long Wire from start to end, flown by scripted pilots. node test/wire/whole.mjs [clean|knows|first|angle-*] [from=beat] [only=1] [n=4] [seed=1] [danger=1] [v] [talk]
// Many at once: node test/wire/whole.mjs knows n=16 jobs=4. only: just that part. The last line counts who got through without running out of drones.
import fs from 'fs';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
const A = process.argv.slice(2),
  opt = Object.fromEntries(A.filter((a) => a.includes('=')).map((a) => a.split('='))),
  skill = A.find((a) => !a.includes('=') && a !== 'v') || 'knows',
  say = A.includes('v'),
  N = +(opt.n || 4),
  seed = +(opt.seed || 1),
  ORDER = ['blind', 'wire', 'inside', 'nightjar', 'smoke', 'big'];
const sum = (rows) => {
  const won = rows.filter((r) => r.won).length,
    P = {};
  for (const r of rows)
    for (const [b, o] of Object.entries(r.parts)) {
      const p = (P[b] ||= { n: 0, won: 0, sent: 0, t: 0, why: {} });
      p.n++;
      p.won += o.won;
      p.sent += o.lost.length;
      p.t += o.t;
      for (const w of o.lost) p.why[w] = (p.why[w] || 0) + 1;
    }
  for (const b of ORDER) if (P[b]) console.log(`  ${b.padEnd(7)} ${P[b].won}/${P[b].n} through   ${(P[b].sent / P[b].n).toFixed(1)} drones   ${(P[b].t / P[b].n).toFixed(0)} s   ${JSON.stringify(P[b].why)}`);
  console.log(`${skill}: ${won} of ${rows.length}`);
};
if (+opt.jobs > 1) {
  const J = +opt.jobs,
    rows = [];
  let bad = 0;
  await Promise.all(
    Array.from({ length: J }, (_, j) => new Promise((ok) => {
      const c = spawn(process.execPath, [fileURLToPath(import.meta.url), ...A.filter((a) => !/^(jobs|n|seed)=/.test(a)), `n=${Math.ceil(N / J)}`, `seed=${seed + j * 100}`, 'json=1'], { stdio: ['ignore', 'pipe', 'inherit'] });
      let s = '';
      c.stdout.on('data', (d) => (s += d));
      c.on('close', (code, sig) => (code !== 0 && (bad++, console.log(`FAIL process ${j + 1} of ${J} stopped with ${sig || code}: its flights are not all counted`)), s.split('\n').filter((l) => l.startsWith('ROW')).forEach((l) => rows.push(JSON.parse(l.slice(3)))), ok()));
    })),
  );
  sum(rows);
  process.exit(bad ? 1 : 0);
}
const { boot } = await import('../sim/sim.mjs');
await boot({ seed });
const D = new URL('..', import.meta.url).pathname,
  T = fs.readFileSync(D + 'tower/pilot.mjs', 'utf8');
(0, eval)(
  `{const skill='${skill}',seed=${seed};` +
    T.slice(T.indexOf('export const SKILL'), T.indexOf('// ---- the four parts')).replace('export ', '').replace("skill === 'angle'", '/angle/.test(skill)').replace('SKILL[skill]', "SKILL[skill.replace('angle-','')]") +
    fs.readFileSync(D + 'wire/hands.js', 'utf8') + fs.readFileSync(D + 'wire/whole.js', 'utf8') + ';globalThis.pilotAll=pilotAll;globalThis.forget=()=>{for(const k in been)delete been[k];mode="";legs.length=0;globalThis.mySent=-1};globalThis.pilotSeq=()=>mode+(legs.length?on(at0).i:0)}',
);
G.set.danger = +(opt.danger ?? 1);
if (opt.pace) globalThis.PACE = +opt.pace; // how fast he goes through the house
// while the big jammer is on, only Bram can be heard
const radio = G.ops.radio,
  heard = radio.say.bind(radio),
  { LINES } = await import('../../src/lines.js');
let wrong = 0;
const shown = {},
  before = new WeakSet(); // what was already on the screen when it came on may stay
radio.say = (ids, o) => {
  const said = heard(ids, o),
    id = [ids].flat()[0];
  if (said !== false && G.story && G.story.jam && LINES[id] && LINES[id].by !== 'bram' && !wrong++) console.log('ERR heard on a dead radio:', id, LINES[id].by);
  return said;
};
// talk: with the lengths of the recorded voices. Who speaks when, and who is cut off by whom
if (process.argv.includes('talk')) {
  const { voices } = await import('../replay.mjs'),
    V = radio.voice,
    len = new Map(voices());
  let T = 0,
    now = '';
  const fly = G.fly;
  G.fly = function (dt) {
    T += dt;
    return fly.call(this, dt);
  };
  Object.defineProperties(V, { time: { get: () => T }, left: { get: () => Math.max(0, V.end - T) }, busy: { get: () => T < V.end } });
  V.length = (ids) => [ids].flat().reduce((a, i) => a + +(len.get(i) || NaN), 0.21) || 0;
  const cut = (by) => V.left > 0.1 && console.log(`   CUT ${now} with ${V.left.toFixed(1)} s left, by ${by}`);
  V.stop = () => (cut('stop ' + (G.lost ? 'lost ' + G.lost.why : '')), (V.end = 0));
  V.say = (ids) => {
    cut(ids);
    now = [ids].flat().join();
    V.end = T + V.length(ids);
    console.log(`   ${T.toFixed(1)} ${G.story ? G.story.beat.id : ''} ${now} ${V.length(ids).toFixed(1)} s${V.length(ids) ? '' : ' NOT RECORDED'}`);
    return true;
  };
}
const rows = [];
for (let k = 0; k < N; k++) {
  if (opt.from) G.camp.from = { id: 'wire', beat: opt.from, m: {} };
  G.set.mode = /angle/.test(skill) ? 'angle' : 'acro';
  forget(); // a new man each time
  G.start('wire');
  if (G.fibre.gone >= 0 || G.story.done) console.log('ERR something of the last flight is left in this one');
  const S = G.story,
    r = { won: 0, parts: {} };
  let b = '',
    t0 = 0,
    held = null,
    lostAt = -9,
    was = false;
  for (let i = 0; i < 60 * 1500; i++) {
    G.input.poll();
    pilotAll();
    G.fly(1 / 60);
    for (const m of S.jam ? G.msgs : []) if (m.who && m.who !== 'Bram' && m.t > 6 / 60 && !shown[m.who + m.s]) (shown[m.who + m.s] = 1), before.has(m) || console.log('ERR on the screen with a dead radio:', m.who, m.s);
    if (!S.jam) for (const m of G.msgs) before.add(m);
    const id = S.beat.id;
    if (id !== b) {
      if (r.parts[b]) r.parts[b].won = 1;
      if ((id === 'silence' && !process.argv.includes('talk')) || (opt.only && b)) { r.won = 1; break; }
      b = id;
      r.parts[b] = { won: 0, lost: [], t: 0 };
      t0 = S.t;
    }
    r.parts[b].t = S.t - t0;
    if (G.lost && G.lost !== held && !S.done) {
      const w = G.link.felled ? G.link.goneBy : G.lost.why;
      r.parts[b].lost.push(w);
      if (say) console.log(`   ${b} ${(S.t - t0).toFixed(0)}s lost ${w} at ${G.q.p.map((v) => v.toFixed(1)).join(' ')} top ${G.fibre.top.toFixed(2)} ${pilotSeq()} left ${G.left}`);
    }
    // the drone that did it is not a lost one
    if (G.lost && G.lost !== held) lostAt = S.t;
    if (S.done && !was && S.t - lostAt < 0.5 && !r.parts[b].hit) r.parts[b].lost.pop(), (r.parts[b].hit = 1);
    was = S.done;
    held = G.lost;
    if (S.over && S.beat.id === 'silence') { r.won = 1; break; }
    if (S.failed || G.state !== 'fly') break;
  }
  if (say) console.log(k, r.won ? 'WON' : 'stopped in ' + b + (S.failed ? ' ' + S.failed.o.text : ''), Object.entries(r.parts).map(([b, p]) => `${b} ${p.t.toFixed(0)}s`).join(', '));
  if (opt.json) console.log('ROW' + JSON.stringify(r));
  rows.push(r);
  G.toMenu();
}
if (!opt.json) sum(rows);
process.exit(0);
