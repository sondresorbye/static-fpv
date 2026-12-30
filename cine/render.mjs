// node render.mjs still 4.1,4.3 [w] [samples]     single moments, in seconds
// node render.mjs film [w] [samples] [from] [to]  pictures out/film/0000.png, those that are there are kept
import { build } from 'esbuild';
import { createRequire } from 'module';
import fs from 'fs';
import http from 'http';
const { chromium } = createRequire('/')('playwright');
const [, , mode, ...a] = process.argv, D = new URL('.', import.meta.url).pathname, O = D + 'out/';
const js = (await build({ entryPoints: [D + 'start.js'], bundle: true, write: false, format: 'iife', target: 'chrome110' })).outputFiles[0].text;
const AS = process.env.ASSETS || D + 'assets'; // the branch media/assets, unpacked
const srv = http.createServer((q, s) => /^\/assets\/[\w./]+$/.test(q.url) && !q.url.includes('..') ? fs.createReadStream(AS + q.url.slice(7)).on('error', () => ((s.statusCode = 404), s.end())).pipe(s) : (s.setHeader('content-type', q.url.startsWith('/a.js') ? 'text/javascript' : 'text/html; charset=utf-8'), s.end(q.url.startsWith('/a.js') ? js : '<!doctype html><body style="margin:0"><script src=/a.js></script>'))).listen(0);
const DIR = process.env.DIR || 'film';
const still = mode === 'still', w = +(a[still ? 1 : 0] || 1920), n = +(a[still ? 2 : 1] || 32);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text()) && console.log(m.text().slice(0, 1500)));
p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 900)));
p.setDefaultTimeout(0);
await p.goto(`http://127.0.0.1:${srv.address().port}/?w=${w}&${process.env.OPT || ''}${process.env.SHOT ? '&shot=' + process.env.SHOT : ''}`);
console.log(JSON.stringify(await p.evaluate(() => window.ready)));
fs.mkdirSync(O + DIR, { recursive: true });
const jobs = still ? a[0].split(',').map((t) => [+t * 24, O + `${process.env.SHOT ? 't/' + process.env.SHOT + '_' : 'still_'}${(+t).toFixed(2)}.png`]) : Array.from({ length: +(a[3] || 180) - +(a[2] || 0) }, (_, i) => [i + +(a[2] || 0), O + `${DIR}/${String(i + +(a[2] || 0)).padStart(4, '0')}.png`]).filter(([, f]) => !fs.existsSync(f));
for (const [f, file] of jobs) { const t = Date.now(), d = await p.evaluate(([f, n]) => window.shot(f, n), [f, n]); fs.writeFileSync(file, Buffer.from(d.split(',')[1], 'base64')); console.log(file.split('/').pop(), ((Date.now() - t) / 1000).toFixed(1) + ' s'); }
await b.close(); srv.close();
