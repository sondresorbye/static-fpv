// How hard is The Last Bus? node bus.mjs [A|B|straight|high] [way|bell|hunter|gate|whole] [n=20] [seed=1] [danger=1] [log]
// One process, no picture. A has good hands and does not know the town. B has flown it before. straight flies straight at the mark.
import { boot, timers } from './sim/sim.mjs';
const a = process.argv.slice(2),
  num = (k, d) => +((a.find((x) => x.startsWith(k + '=')) || '=' + d).split('=')[1]),
  who = a.find((x) => /^(A|B|straight|high)$/.test(x)) || 'B',
  part = a.find((x) => /^(way|bell|hunter|gate|whole)$/.test(x)) || 'way',
  N = num('n', 20),
  log = a.includes('log');
await boot({ seed: num('seed', 1) });
G.set.danger = num('danger', 1);
G.set.mode = 'angle';
navigator.getGamepads = () => [{ id: 'EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)', index: 0, connected: true, mapping: '', timestamp: simClock.now, axes: P.axes.slice(), buttons: Array.from({ length: 24 }, () => ({ pressed: false, value: 0 })) }];
import './buspilot.js';
G.start('lastbus');
const { P, fresh, fly, loc } = busPilot(who, num('seed', 1)),
  R = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
let dice = 7919 * num('seed', 1) + 11;
G.toMenu();
const count = {},
  add = (k) => (count[k] = (count[k] || 0) + 1),
  sum = { ok: 0, t: 0, sent: 0, life: 0 };
for (let i = 0; i < N; i++) {
  fresh();
  G.camp.mem.d.at = null;
  if (part !== 'way' && part !== 'whole') {
    G.story || G.start('lastbus');
    const m = {};
    G.story.def.skip({ m }, part);
    G.toMenu();
    G.camp.from = { id: 'lastbus', beat: part, m };
  }
  G.start('lastbus');
  simSeed(1 + ((R() * 1e6) | 0));
  const S = G.story;
  let t = 0,
    dead = 0,
    r = null,
    from = S.beat.id,
    said = '',
    why = [];
  for (; t < 60 * 420 && !r; t++) {
    try {
      fly(S);
    } catch (e) {
      console.log(e);
      process.exit(1);
    }
    G.input.poll();
    G.fly(1 / 60);
    timers.run();
    if (G.lost && !dead) add('drone ' + G.lost.why), why.push(S.beat.id + ':' + G.lost.why + '@' + loc().map((x) => x | 0) + ' ' + (t / 60).toFixed(0) + 's');
    dead = !!G.lost;
    if (log) {
      if (S.sniper && !S.sniper.alive && !why.k) (why.k = 1), why.push('tower ' + (t / 60).toFixed(0) + 's');
      const n = S.beat.id + ' ' + S.bus.f.state + '/' + S.bus.f.street.id + ' life ' + S.bus.life.toFixed(1);
      if (n !== said) console.log('  ' + (t / 60).toFixed(1), (said = n), 'drone', loc().map((x) => x | 0) + '', (G.q.p[1] - G.world.height(G.q.p[0], G.q.p[2])).toFixed(1), S.hunter ? 'hunter ' + Math.hypot(S.hunter.v.x - S.bus.v.x, S.hunter.v.z - S.bus.v.z).toFixed(0) + (S.hunter.sees ? ' sees' : '') + (S.hunter.v.alive ? '' : ' dead') : '');
    }
    if (S.failed) r = 'lost: ' + (Object.keys(S.def.fails).find((k) => S.def.fails[k].text === (S.failed.text || (S.failed.o && S.failed.o.text) || document.querySelector('#fail p').textContent)) || Object.keys(S.failed).join());
    else if (G.state !== 'fly') r = 'ok';
    else if ((part !== 'whole' && S.beat.id !== from) || S.wait) r = 'ok';
  }
  r ||= 'time';
  add(r);
  if (r === 'ok') sum.ok++;
  sum.t += t / 60;
  sum.sent += G.sent;
  sum.life += S.bus.life;
  if (log) console.log(S.log.filter((x) => /raid|dives|close|last corner|kill|gun|Truck|truck|Launcher|Carrier|square/.test(x[2])).map((x) => x[0].toFixed(1) + ' ' + x[2].slice(0, 40)).join(' | '));
  if (log) console.log(r, (t / 60).toFixed(0) + ' s', why.join(' | '));
  G.toMenu();
}
console.log(`${who} ${part}: passed ${Math.round((100 * sum.ok) / N)} %  time ${(sum.t / N).toFixed(0)} s  drones ${(sum.sent / N).toFixed(1)}  the bus ${(sum.life / N).toFixed(2)} `, JSON.stringify(count));
process.exit(0);
