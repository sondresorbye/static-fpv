// node check.mjs [shots]: every picture of the film: is anything inside something it should not be in? See check.js. Prints a list: shot, first and last picture in film time, what, how deep in metres
import { build } from 'esbuild';
import { createRequire } from 'module';
import fs from 'fs';
import http from 'http';
import { CUT } from './edit.mjs';
const { chromium } = createRequire('/')('playwright'), D = new URL('.', import.meta.url).pathname, js = async (f) => (await build({ entryPoints: [D + f], bundle: true, write: false, format: 'iife', target: 'chrome110' })).outputFiles[0].text, A = await js('start.js'), B = await js('check.js'), want = process.argv[2]?.split(',');
const srv = http.createServer((q, s) => /^\/assets\/[\w./]+$/.test(q.url) && !q.url.includes('..') ? fs.createReadStream(D + q.url.slice(1)).on('error', () => ((s.statusCode = 404), s.end())).pipe(s) : (s.setHeader('content-type', 'text/html'), s.end('<body><script>' + A.replaceAll('</script', '<\\/script') + '</script>'))).listen(0, '127.0.0.1'); await new Promise((r) => srv.on('listening', r));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), rows = []; let pics = 0;
const one = async (c) => { const p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => console.log('ERR', c.s, e.stack.slice(0, 500))); await p.goto(`http://127.0.0.1:${srv.address().port}/?w=320&steps=4&rain=10&fine=1${c.s === 1 ? '' : '&shot=' + c.s}`); await p.evaluate(() => window.ready); await p.addScriptTag({ content: B });
  const open = new Map(); for (let i = 0; i < c.n; i++) { pics++; const L = await p.evaluate((f) => window.check(f), c.from + i), at = c.at + i / 24; for (const [k, who, what, d, see, pos] of L) { const id = k + who.replace(/ \(.*/, '').replace(/^\d+ of/, 'of') + what.replace(/ \(.*/, ''), o = open.get(id); if (o && at - o.b < 0.2) (o.b = at), (o.see += see), (d < o.d === k !== 'x') && (Math.abs(d) > Math.abs(o.d) && ((o.d = d), (o.pos = pos), (o.who = who))), o.n++; else { const r = { s: c.s, k, who, what, a: at, b: at, d, see, pos, n: 1 }; rows.push(r); open.set(id, r); } } } await p.close(); console.error('shot', c.s, 'done'); };
const todo = CUT.filter((c) => typeof c.s === 'number' && (!want || want.includes('' + c.s))); await Promise.all([0, 1, 2, 3].map(async () => { while (todo.length) await one(todo.shift()); }));
rows.sort((x, y) => x.a - y.a); for (const r of rows) console.log(`shot ${r.s}  ${r.a.toFixed(2)} to ${r.b.toFixed(2)} s  ${r.k}: ${r.who} / ${r.what}  ${r.d} m  at ${r.pos}  ${r.see ? 'IN PICTURE' : 'out of picture'}`);
console.log(pics, 'pictures checked,', rows.length, 'faults,', rows.filter((r) => r.see).length, 'of them in the picture'); await b.close(); srv.close();
