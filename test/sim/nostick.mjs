// Nobody touches the sticks: every new drone in every mission and every part, for the first two seconds. Does it fly into something, and does
// it do so because of the lean it keeps at the start (launch.js, nod)? Each start is flown with it and without it.
// And nobody loses a drone he has just been handed: the game itself takes none back, neither while the part is set up nor after.
// node sim/nostick.mjs [missions, all without] [mode=angle] [thr=0]     thr: 0 the throttle is down, 1 where it holds the drone up
import { boot, timers } from './sim.mjs';
const A = process.argv.slice(2),
  opt = Object.fromEntries(A.filter((a) => a.includes('=')).map((a) => a.split('='))),
  only = A.filter((a) => !a.includes('=')),
  mode = opt.mode || 'angle',
  up = +(opt.thr || 0),
  axes = [0, 0, -1, 0, 0, 0, 0, 0];
await boot({ code: process.env.SIMPACK || undefined, seed: 1, hash: '#test' });
navigator.getGamepads = () => [mode === 'assist' ? null : { id: 'EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)', index: 0, connected: true, mapping: '', timestamp: simClock.now, axes: axes.slice(), buttons: Array.from({ length: 24 }, () => ({ pressed: false, value: 0 })) }, null, null, null];
const step = () => {
  G.frameStep(1 / 60);
  timers.run();
};
const L = G.ops.launch,
  draw = G.draw;
let n = 0;
G.draw = function (dt) {
  if (n++ % 30 === 0) draw.call(this, dt);
};
const spawn = L.spawn;
let lean = true;
L.spawn = function (f) {
  spawn.call(this, f);
  if (!lean) this.nod = 0;
};
let taken = 0,
  mine = false; // the test itself lets go of the first one, to see the second
const lose = G.lose;
G.lose = function (why, ...a) {
  if (why === 'reset' && !mine) taken++;
  return lose.call(this, why, ...a);
};
let bad = 0,
  took = 0,
  runs = 0;
for (const id of Object.keys(MISSIONS)) {
  if (only.length && !only.includes(id)) continue;
  G.camp.from = null;
  G.start(id);
  // every part once by skipping, to have what is true at each checkpoint
  const S0 = G.story,
    parts = {};
  for (let i = 0; S0 && i < 12 && G.story === S0; i++) {
    for (let k = 0; k < 90; k++) step();
    if (G.story !== S0) break;
    if (S0.cp && !parts[S0.cp.id]) parts[S0.cp.id] = JSON.stringify(S0.cp.m);
    G.camp.skip();
  }
  const beats = S0 ? Object.keys(parts) : [null];
  G.toMenu();
  if (process.env.SHOW) console.log(id, beats.join(' '));
  for (const b of beats)
    for (const drone of [1, 2]) {
      const R = [];
      for (lean of [true, false]) {
        G.set.mode = mode;
        G.camp.from = b ? { id, beat: b, m: JSON.parse(parts[b]) } : null;
        axes[2] = -1;
        taken = 0;
        G.start(id);
        G.set.mode = mode;
        for (let i = 0; i < 900 && G.story && (G.story.film || i < 3); i++) step();
        if (drone === 2) {
          for (let i = 0; i < 40; i++) step();
          mine = true;
          if (!G.lost) G.lose('reset');
          mine = false;
          for (let i = 0; i < 1500 && (G.lost || G.q.dead); i++) step();
        }
        // from the moment it is his
        let t = 0,
          held = 0,
          low = 99,
          why = '';
        while (t < 2 && held < 240) {
          axes[2] = up || (L.hold && held > 20) ? Math.min(1, G.q.hover / Math.max(0.6, G.q.rotate(0, 1, 0, [])[1])) * 2 - 1 : -1;
          if (L.hold) held++;
          else t += 1 / 60;
          step();
          if (G.lost || G.q.dead) {
            why = (G.lost && G.lost.why) || 'dead';
            break;
          }
          low = Math.min(low, G.q.p[1] - G.world.height(G.q.p[0], G.q.p[2]));
        }
        if (taken && lean) took++, console.log('FAIL ' + [id, b, 'drone ' + drone].join(' '), 'the game took back a drone he had just been handed');
        R.push({ why, t: +t.toFixed(2), low: +low.toFixed(1), v: +G.q.speed.toFixed(0) });
        G.toMenu();
      }
      runs++;
      const worse = R[0].why && !R[1].why;
      if (worse) bad++;
      if (R[0].why || R[1].why) console.log((worse ? 'FAIL ' : '     ') + [id, b, 'drone ' + drone].join(' '), 'with', JSON.stringify(R[0]), 'without', JSON.stringify(R[1]));
    }
}
console.log((bad ? 'FAIL ' : 'OK   ') + `${mode} thr=${up}: ${runs} starts, ${bad} lost only because of the lean`);
console.log((took ? 'FAIL ' : 'OK   ') + `${took} drones taken back by the game`);
process.exit(bad || took ? 1 : 0);
