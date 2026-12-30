// The flight recorder: a pilot with a radio flies several missions one after another without loading the page again, with a pause, a part that is
// skipped, crashes and new tries. Each flight must come out the same when it is flown again from its recording. If one does not, something is
// left behind by the flight before it: see src/rec/fresh.js, and DEEP in sim/deep.js, which shows what.
// node rec.mjs [mission:seconds ...]      rec_chrome.mjs does the same in Chrome
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync, spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { read, Writer, frames } from '../src/rec/pack.js';
const here = (f) => fileURLToPath(new URL(f, import.meta.url)),
  a = process.argv.slice(2),
  f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'static-rec-')), 'all.rec');
let bad = 0;
const ok = (t, v, x = '') => (console.log(`${v ? 'OK  ' : 'FAIL'} ${t} ${x}`), v || bad++);
// the format alone, with numbers that are hard
const w = new Writer(),
  put = [];
for (let i = 0; i < 3000; i++) {
  const x = [1 + ((i * 7919) % 99999), [(i * 37) % 32767, -((i * 91) % 32767), i % 3 ? 5 : -32767, 0], i % 7 ? 0 : 2 ** (i % 48), i % 50 ? 0 : i, i % 40 ? [] : [['k', 'KeyA'], ['e', 'text ' + i, 1.5]]];
  put.push(x);
  w.frame(...x);
}
const b = w.take(),
  got = [...frames(b)].length;
let i = 0,
  same = got === 3000;
for (const q of frames(b)) {
  const [us, ax, bt, raw, notes] = put[i++];
  same &&= q.us === us && ax.every((v, k) => (q.axes[k] || 0) === v) && q.buttons === bt && q.raw === raw && JSON.stringify(q.notes) === JSON.stringify(notes);
}
ok('what is written is what is read', same, got);
const r = spawnSync(process.execPath, [here('sim/recfly.mjs'), f, ...(a.length ? a : ['blokk:30', 'front:110', 'train:30', 'front:25'])], { encoding: 'utf8', env: { ...process.env, SEED: process.env.SEED || '12' } });
if (r.status) console.log(r.stdout + r.stderr);
const l = await read(new Uint8Array(fs.readFileSync(f)));
ok('recorded', l.length > 3 || a.length, `${l.length} flights`);
const run = (n) =>
  new Promise((done) => {
    let t = '';
    const c = spawn(process.execPath, [here('replay.mjs'), f, String(n), 'here']);
    c.stdout.on('data', (d) => (t += d));
    c.stderr.on('data', (d) => (t += d));
    c.on('close', (code) => (process.stdout.write(t), code && bad++, done()));
  });
const left = l.map((_, i) => i + 1);
await Promise.all([1, 2].map(async () => { while (left.length) await run(left.shift()); }));
// and what the flights say: measuring must not change them
if (!a.length) {
  const o = f + '.html',
    r = spawnSync(process.execPath, [here('analyse.mjs'), f, 'blokk', 'here', 'nopilots', 'out=' + o], { encoding: 'utf8' });
  const page = fs.readFileSync(o, 'utf8'),
    v = l[0].meta.version;
  ok('the version stands once in it', !/Version\s+Version/.test(page) && page.includes(`. Version ${v.replace(/^Version /, '')}.</p>`), v);
  ok('the analysis', r.status === 0 && /Block 9: 1 flight/.test(r.stdout) && !/not fly again/.test(r.stdout) && /class="map"/.test(page), r.status ? r.stdout + r.stderr : '');
}
// it must be able to say no: the sticks, a little, for half a second. As near the middle as the sticks fly the drone: in the opening, on the
// truck bed or in a clip they do nothing, and there a change of the sticks is no change of the flight
{
  const rec = l[0],
    A = rec.meta.air,
    from = A.filter((n, i) => A[i + 60] === n + 60).sort((a, b) => Math.abs(a - rec.meta.n / 2) - Math.abs(b - rec.meta.n / 2))[0],
    w = new Writer();
  ok('the sticks fly the drone in it', from > 0, from ? `from picture ${from} of ${rec.meta.n}` : 'never for a second');
  let n = 0;
  for (const q of frames(rec.bytes)) w.frame(q.us, q.axes.map((v, i) => (n > from && n < from + 30 && i < 4 ? v + 900 : v)), q.buttons, q.raw, q.notes), n++;
  const { file, pack, json } = await import('../src/rec/pack.js'),
    g = f + '.changed';
  fs.writeFileSync(g, Buffer.concat(file([{ meta: rec.meta, parts: [await pack(json(rec.start)), await pack(w.take())] }])));
  const r = spawnSync(process.execPath, [here('replay.mjs'), g, '1', 'here'], { encoding: 'utf8' });
  ok('a flight that was changed is found out', r.status === 1 && /different, the first at/.test(r.stdout), r.stdout.trim().replace(/^FAIL /, ''));
}
fs.rmSync(path.dirname(f), { recursive: true });
process.exit(bad ? 1 : 0);
