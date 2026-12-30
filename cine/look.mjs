// node look.mjs tank|ground x,y,z tx,ty,tz [fov] [w] [out.png]      ASSETS=folder of the branch media/assets
import { build } from 'esbuild'; import { createRequire } from 'module'; import fs from 'fs'; import http from 'http';
const { chromium } = createRequire('/')('playwright'), D = new URL('.', import.meta.url).pathname, [, , what, a, b, fov = 40, w = 1600, out = D + 'out/look.png'] = process.argv, A = process.env.ASSETS || D + 'assets';
const js = (await build({ entryPoints: [D + 'look.js'], bundle: true, write: false, format: 'iife', target: 'chrome110' })).outputFiles[0].text;
const srv = http.createServer((q, s) => { if (/^\/assets\/[\w./]+$/.test(q.url) && !q.url.includes('..')) return fs.createReadStream(A + q.url.slice(7)).on('error', () => ((s.statusCode = 404), s.end())).pipe(s); s.setHeader('content-type', q.url === '/a.js' ? 'text/javascript' : 'text/html'); s.end(q.url === '/a.js' ? js : '<!doctype html><body style="margin:0"><script src=/a.js></script>'); }).listen(0);
const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage(); p.setDefaultTimeout(0);
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text()) && console.log(m.text().slice(0, 1800))); p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 900)));
await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.evaluate(() => window.ready);
const v = (s) => s.split(',').map(Number), d = await p.evaluate((x) => window.view(...x), [what, v(a), v(b), +fov, +w]); fs.mkdirSync(D + 'out', { recursive: true }); fs.writeFileSync(out, Buffer.from(d.split(',')[1], 'base64')); await br.close(); srv.close();
