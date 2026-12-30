// What recorded flights say about the missions: node test/analyse.mjs FILE or FOLDER ... [out=report.html] [mission ...] [nopilots] [n=4] [limits=limits.json] [here]
// limits: also writes what the person does with speed and sticks, so that the scripted pilots can be held to it: meter.py ... limits=FILE
// Every flight is flown again in Node, on the version of the game it was recorded with, and measured by meter.js on the way. The scripted pilots
// (meter.py) fly the same missions n times each and are measured the same way. The result is a page with a map for each mission and a summary here.
// It needs python3 for the pilots only. PY=... another python.
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { createHash } from 'crypto';
import { execFile } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';
import { read } from '../src/rec/pack.js';
import { at } from './replay.mjs';
import { page, limits } from './report.mjs';
const ME = fileURLToPath(import.meta.url),
  HERE = path.dirname(ME),
  args = process.argv.slice(2),
  one = args[0] === '--one',
  load = async (f, n) => (await read(new Uint8Array(fs.readFileSync(f))))[n];
if (one) {
  // one flight in a program of its own
  const [, f, n, dir, box, out] = args,
    rec = await load(f, +n),
    { open, fly } = await import(pathToFileURL(dir + '/test/replay.mjs')),
    slow = [],
    skips = [],
    h = [0, 0, 0, 0, 0]; // pictures up to 18, 25, 34, 50 ms, and longer
  (0, eval)(fs.readFileSync(HERE + '/meter.js', 'utf8'));
  const r = await open(rec, { fix: true, onnote: (e, t) => (e[0] === 'e' && e[1] === 'slow' && slow.push([t, e[2], e[3], r.G.story && r.G.story.beat ? r.G.story.beat.id : '']), e[0] === 'e' && e[1] === 'skip' && skips.push(e[2])) }),
    M = METER.start(r.G);
  let sum = 0,
    res;
  if (box) {
    r.begin();
    r.step();
    res = M.ground(...box.split(',').map(Number));
  } else {
    await fly(r, (r) => {
      const ms = r.raw || 1000 / 60;
      sum += ms;
      h[ms < 18 ? 0 : ms < 25 ? 1 : ms < 34 ? 2 : ms < 50 ? 3 : 4] += ms;
    });
    res = { ...M.done(), meta: rec.meta, frames: { h, sum, slow: slow.sort((a, b) => b[1] - a[1]).slice(0, 12), n: r.n }, skips, sums: r.sums, bad: r.bad.length, off: r.off };
  }
  fs.writeFileSync(out, JSON.stringify(res));
  process.exit(0);
}
const opt = Object.fromEntries(args.filter((a) => /^\w+=/.test(a)).map((a) => a.split(/=(.*)/s))),
  files = args.filter((a) => fs.existsSync(a)).flatMap((a) => (fs.statSync(a).isDirectory() ? fs.readdirSync(a).filter((f) => f.endsWith('.rec')).map((f) => path.join(a, f)) : [a])),
  only = args.filter((a) => /^[a-z0-9]+$/.test(a) && !fs.existsSync(a) && !['nopilots', 'here'].includes(a));
if (!files.length) throw new Error('node test/analyse.mjs FILE or FOLDER ... [out=report.html] [mission ...] [nopilots] [n=4]');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'static-analyse-')),
  run = (cmd, a, env = {}) => new Promise((ok) => execFile(cmd, a, { cwd: HERE, env: { ...process.env, ...env }, maxBuffer: 1e8 }, (e, so, se) => ok(e ? (so + se).trim().split('\n').slice(-3).join(' ') || e.message : ''))),
  // so many at once
  pool = async (l, f) => {
    const q = l.map((x, i) => [x, i]),
      out = [];
    await Promise.all(
      Array.from({ length: Math.max(1, os.cpus().length - 1) }, async () => {
        for (let x; (x = q.shift()); ) out[x[1]] = await f(x[0], x[1]);
      }),
    );
    return out;
  };
// the flights. The same one can be in several files: once is enough
const todo = [],
  seen = new Set();
for (const f of files) {
  const l = await read(new Uint8Array(fs.readFileSync(f)));
  l.forEach(({ meta: m }, n) => {
    const k = m.at + m.id;
    if (seen.has(k) || (only.length && !only.includes(m.id))) return;
    seen.add(k);
    todo.push({ f: path.resolve(f), n, m });
  });
}
if (!todo.length) throw new Error('No flights to look at');
todo.sort((a, b) => a.m.at - b.m.at);
const wrong = [];
for (const t of todo) {
  try {
    t.dir = (!args.includes('here') && at(t.m.version)) || path.dirname(HERE);
  } catch (e) {
    wrong.push(`${t.m.name}, ${new Date(t.m.at).toISOString().slice(0, 16)}: ${e.message}`);
  }
}
const flights = (
  await pool(
    todo.filter((t) => t.dir),
    async (t, i) => {
      const out = `${tmp}/${i}.json`,
        e = await run(process.execPath, [ME, '--one', t.f, String(t.n), t.dir, '', out]);
      if (!fs.existsSync(out)) return void wrong.push(`${t.m.name}: ${e}`);
      console.log(`flown again: ${t.m.name}, ${t.m.sec} s`);
      return { ...JSON.parse(fs.readFileSync(out)), t };
    },
  )
).filter(Boolean);
for (const w of wrong) console.log('NOT LOOKED AT  ' + w);
if (!flights.length) process.exit(1);
// by mission
const PILOTS = ['tur', 'daggry', 'bro', 'blokk', 'kroner', 'tower', 'blind', 'lastbus', 'train'],
  hash = createHash('md5'),
  walk = (d) => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).forEach((e) => (e.isDirectory() ? walk(d + '/' + e.name) : hash.update(fs.readFileSync(d + '/' + e.name))));
walk(path.dirname(HERE) + '/src');
for (const f of ['camp.py', 'hard.py', 'pilots.js', 'meter.js', 'meter.py', 'tower/pilot.mjs']) hash.update(fs.readFileSync(HERE + '/' + f));
const key = hash.digest('hex').slice(0, 10),
  missions = [];
for (const id of [...new Set(flights.map((f) => f.id))]) {
  const l = flights.filter((f) => f.id === id),
    m = { id, name: l[0].name, flights: l, pilots: [] };
  // the ground under all of it
  const P = l.flatMap((f) => f.parts.flatMap((p) => p.path));
  if (P.length) {
    const X = P.map((p) => p[0]).sort((a, b) => a - b),
      Z = P.map((p) => p[1]).sort((a, b) => a - b),
      size = Math.max(60, X.at(-1) - X[0], Z.at(-1) - Z[0]) * 1.12 + 20,
      x0 = (X[0] + X.at(-1) - size) / 2,
      z0 = (Z[0] + Z.at(-1) - size) / 2,
      out = tmp + '/ground.json';
    await run(process.execPath, [ME, '--one', l[0].t.f, String(l[0].t.n), l[0].t.dir, [x0, z0, size, 240].map((v) => +v.toFixed(1)).join(), out]);
    if (fs.existsSync(out)) (m.ground = JSON.parse(fs.readFileSync(out))), fs.rmSync(out);
  }
  if (!args.includes('nopilots') && PILOTS.includes(id)) {
    const d = l[0].danger ?? 1,
      n = opt.n || '4',
      out = path.join(os.tmpdir(), `static-pilots-${key}-${id}-${d}-${n}.json`);
    if (!fs.existsSync(out)) {
      console.log(`the scripted pilots fly ${m.name} ...`);
      const e = await run(process.env.PY || 'python3', ['meter.py', id, out, 'A', 'B', 'n=' + n], { DANGER: String(d) });
      if (e) console.log('  without them: ' + e);
    }
    if (fs.existsSync(out)) m.pilots = JSON.parse(fs.readFileSync(out));
  }
  missions.push(m);
}
const { html, text } = page(missions, wrong, (rgb, w, h) => png(rgb, w, h)),
  out = path.resolve(opt.out || 'report.html');
fs.writeFileSync(out, html);
if (opt.limits) fs.writeFileSync(path.resolve(opt.limits), JSON.stringify(limits(missions), null, 1));
console.log('\n' + text + '\n\nThe page with maps: ' + out);
fs.rmSync(tmp, { recursive: true, force: true });

// a small picture as a data address
function png(rgb, w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  const part = (t, d) => {
      const b = Buffer.concat([Buffer.from(t), d]),
        o = Buffer.alloc(b.length + 8);
      o.writeUInt32BE(d.length, 0);
      b.copy(o, 4);
      o.writeUInt32BE(zlib.crc32(b), b.length + 4);
      return o;
    },
    H = Buffer.alloc(13);
  H.writeUInt32BE(w, 0);
  H.writeUInt32BE(h, 4);
  H.set([8, 2, 0, 0, 0], 8);
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', H), part('IDAT', zlib.deflateSync(raw, { level: 9 })), part('IEND', Buffer.alloc(0))]).toString('base64');
}
