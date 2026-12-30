// The game in Node, without a picture: boot() once per process, then G, ui, MISSIONS and everything a test page has are globals.
//   import { boot, evaluate } from './sim/sim.mjs';  await boot({ seed: 1 });  G.start('front'); for (...) { G.input.poll(); G.fly(1 / 60); }
import fs from 'fs';
import vm from 'vm';
import { install, timers, real } from './browser.mjs';
import { bundle } from './bundle.mjs';
import { sound } from './sound.mjs';

export { timers, real };
export const errors = [];
// o: seed, width, height, hash ('#test'), calm (less motion), store (what is saved from before), init (scripts to run first),
//    steady (the game keeps its own order, as in developer mode: clock.js only holds the time), sound (AudioContext that is silent), voice (the lengths
//    of the recorded lines, [[id, seconds]]), code ({js, html} from bundle(), or a file with that, to pack only once for many processes), deep (pictures walk through the scene)
export async function boot(o = {}) {
  const c = typeof o.code === 'string' ? JSON.parse(fs.readFileSync(o.code, 'utf8')) : o.code || (await bundle());
  install({ ...o, html: c.html });
  globalThis.sim = { deep: !!o.deep, timers, wait: (ms) => timers.wait(ms) };
  if (o.sound) sound();
  if (o.voice) for (const [id, d] of o.voice) document.body.insertAdjacentHTML('beforeend', `<script type="text/voice" data-v="${id}" data-d="${d}"></script>`);
  globalThis.simSeed(o.seed || 1);
  for (const s of [].concat(o.init || [])) vm.runInThisContext(s, 'init.js');
  vm.runInThisContext(c.js, { filename: 'static-sim.js' });
  timers.wait(60); // the page gives the loading text a moment before it calls boot()
  if (!globalThis.ready) throw new Error('the game did not start');
  if (!o.steady) globalThis.simWatch(globalThis.G);
  tally();
  return globalThis.G;
}
// As in Playwright: an expression or a program. If it gives a function, that is called with arg
export async function evaluate(code, arg) {
  let v;
  try {
    v = vm.runInThisContext('(' + code.replace(/;?\s*$/, '') + '\n)', 'evaluate.js');
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e;
    v = (0, eval)(code + '\n//# sourceURL=evaluate.js'); // as Playwright: let and const stay inside
  }
  if (typeof v === 'function') v = v(arg);
  v = await v;
  timers.run();
  return v;
}

// TALLY=1: what the medals counted for every mission or part flown, on stderr: id, failed or ok, seconds, drones lost, then part:seconds:lost:done. Works with every scripted pilot, see medals.py
export function tally() {
  const M = globalThis.G && G.medals;
  if (!process.env.TALLY || !M) return;
  const say = (r) => r && r.t && process.stderr.write('TALLY ' + r.id + ' ' + (M.S && M.S.failed ? 'failed' : 'ok') + ' ' + r.t.toFixed(1) + ' ' + r.lost + ' ' + Object.keys(r.spent).map((k) => `${k}:${r.spent[k].toFixed(1)}:${r.gone[k] || 0}:${r.parts[k] ? 'done' : 'not'}`).join(' ') + '\n'),
    old = M.begin,
    won = M.won;
  G.career.r.tally = null;
  M.begin = function (S) {
    say(this.run);
    G.career.r.tally = null;
    return old.call(this, S);
  };
  M.won = function () {
    won.call(this);
    say(this.done);
  };
  process.on('exit', () => say(M.run));
}
