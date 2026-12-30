// Flies a recorded flight again in Node and compares it with what was written down: node test/replay.mjs FILE [number, or all] [fix] [here]
// One flight per program, since a flight starts from a page that has just been loaded.
// It needs the game as it was when the flight was recorded. If that is another commit, it is put in a folder of its own and used from there
// (kept in the system's temporary folder for the next time). here: this version of the game, whatever the file says.
// fix: where the flight has come off its way, put the drone back in place once a second. Exit code 1 if it was not the same flight.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { seconds } from '../voice/length.mjs';
import { read } from '../src/rec/pack.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  ME = fileURLToPath(import.meta.url);
// how long each recorded line is, as build.mjs writes it into the page
export function voices() {
  const f = path.join(os.tmpdir(), 'static-voices.json'),
    dir = ROOT + '/voice',
    l = fs.readdirSync(dir).filter((x) => /\.(mp3|ogg|wav)$/.test(x)).sort(),
    key = l.map((x) => x + fs.statSync(dir + '/' + x).size).join();
  try {
    const c = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (c.key === key) return c.l;
  } catch {}
  const v = l.map((x) => [x.replace(/\.\w+$/, ''), seconds(fs.readFileSync(dir + '/' + x)).toFixed(2)]).filter((x) => +x[1]);
  fs.writeFileSync(f + process.pid, JSON.stringify({ key, l: v }));
  fs.renameSync(f + process.pid, f);
  return v;
}
// Starts the game in this program with what the flight started from. Returns a Replay, not begun
export async function open(rec, o = {}) {
  const { boot } = await import('./sim/sim.mjs'),
    { Replay, prepare } = await import('../src/rec/replayer.js'),
    s = rec.start;
  globalThis.REPLAY = {};
  const G = await boot({ code: process.env.SIMPACK, steady: true, hash: '', sound: true, voice: voices(), calm: s.calm, width: s.size[0], height: s.size[1], store: prepare(s) });
  o.size ||= (w, h) => ((globalThis.innerWidth = w), (globalThis.innerHeight = h), dispatchEvent(new Event('resize')));
  return new Replay(G, rec, o);
}
// all of it. A break now and then, so that promises get their turn as between two pictures
export async function fly(r, each) {
  const { real, timers } = await import('./sim/browser.mjs'),
    turn = () => new Promise((f) => real.setImmediate(f));
  r.begin();
  if (process.env.DEEP) (await import('./sim/deep.js')).deep(r.G, process.argv[3] + '.rep');
  await turn();
  while (r.step()) {
    each && each(r);
    if (process.env.DEEPAT && process.env.DEEPAT.split(',').includes(process.argv[3] + ':' + r.n)) (await import('./sim/deep.js')).deep(r.G, process.argv[3] + ':' + r.n + '.rep');
    globalThis.simClock.now += 1000 / 60;
    timers.run();
    await null;
    if (r.n % 60 === 0) await turn();
  }
  return r;
}
// The folder with the game as it was at the commit the page said it was made from, or null for this one
export function at(version) {
  const h = (/· ([0-9a-f]{7})/.exec(version) || [])[1],
    git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  if (/changed/.test(version)) console.log('The game had changes that were not saved in git when this was recorded. It may not come out the same.');
  if (!h) return null;
  const same = () => {
    try {
      git('diff', '--quiet', h, '--', 'src', 'voice', 'steady.mjs');
      return true;
    } catch (e) {
      if (e.status === 1) return false;
      throw new Error(`The commit ${h} is not here. Try: git fetch`);
    }
  };
  if (same()) return null;
  const dir = path.join(os.tmpdir(), 'static-at-' + h);
  if (!fs.existsSync(dir + '/package.json')) {
    git('worktree', 'prune');
    git('worktree', 'add', '--detach', dir, h);
    fs.symlinkSync(ROOT + '/node_modules', dir + '/node_modules');
  }
  return dir;
}
if (process.argv[1] === ME) {
  const [f, ...a] = process.argv.slice(2);
  if (!f) throw new Error('node test/replay.mjs FILE [number, or all] [fix] [here]');
  const l = await read(new Uint8Array(fs.readFileSync(f))),
    all = a.includes('all'),
    n = +(a.find((x) => /^\d+$/.test(x)) || 1);
  if (all || (l.length > 1 && !a.some((x) => /^\d+$/.test(x)))) {
    let bad = 0;
    for (let i = 1; i <= l.length; i++) bad += spawnSync(process.execPath, [ME, f, String(i), ...a.filter((x) => x !== 'all')], { stdio: 'inherit' }).status !== 0;
    process.exit(bad ? 1 : 0);
  }
  const rec = l[n - 1],
    dir = a.includes('here') ? null : at(rec.meta.version);
  if (dir) process.exit(spawnSync(process.execPath, [dir + '/test/replay.mjs', path.resolve(f), String(n), 'here', ...a.filter((x) => x === 'fix')], { stdio: 'inherit' }).status);
  const t = Date.now(),
    r = await fly(await open(rec, { fix: a.includes('fix') }));
  const ok = !r.bad.length && r.sums > 1;
  console.log(
    `${ok ? 'OK  ' : 'FAIL'} ${rec.meta.name.padEnd(17)} ${r.t.toFixed(1)} s of ${rec.meta.sec}, ${r.n} pictures, ${r.sums} check sums, ${r.bad.length} different${r.bad.length ? `, the first at ${r.bad[0]} s, picture ${r.badn}, up to ${r.off.toFixed(2)} m away${r.badstart ? ', different from the start' : ''}` : ''} (${((Date.now() - t) / 1000).toFixed(0)} s)`,
  );
  process.exit(ok ? 0 : 1);
}
