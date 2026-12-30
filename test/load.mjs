// How fast the page opens on a slow line: node test/load.mjs [file.html] [Mbit/s ...]     Needs a built page and Chrome.
// A small server sends the page packed (gzip), as GitHub Pages does, at the speed of the line. Then it says when, in seconds:
//   menu     the menu is on the screen and can be used      music    the music of the menu is here
//   opening  the opening film has all of its sound          first    Last Light has all its voices
//   all      the last byte is here
// "the line alone" is what the bytes take by themselves. The other row is this machine, where the map is built without a graphics card.
// parsing: the longest the browser spent at a time on reading the late blocks after the menu came, in ms, and all of it together
// limits: what must be here before the menu, and in all. MB as they are sent. They are the size limits of the game
import { createRequire } from 'module';
import fs from 'fs';
import http from 'http';
import zlib from 'zlib';
export const FIRST = 1.3e6,
  TOTAL = 16e6;
const { chromium } = createRequire(import.meta.url)('playwright'),
  A = process.argv.slice(2),
  D = new URL('../dist/', import.meta.url).pathname,
  file = A.find((a) => a.endsWith('.html')) || D + fs.readdirSync(D).find((f) => f.endsWith('.html')),
  html = fs.readFileSync(file),
  zip = zlib.gzipSync(html, { level: 6 }),
  end = html.indexOf('<script type="text/'),
  first = zlib.gzipSync(html.subarray(0, end), { level: 6 }).length,
  MB = (n) => (n / 1e6).toFixed(2) + ' MB';
let bad = 0,
  rate = 0,
  cut = 1; // the line breaks here, 0 to 1. stop: it says no more, but does not break
let stop = false;
const ok = (n, c, x = '') => (console.log((c ? 'OK   ' : 'FAIL ') + n, x), c || bad++);
ok('before the menu', first < FIRST, `${MB(first)} sent (${MB(end)} unpacked), limit ${MB(FIRST)}`);
ok('in all', zip.length < TOTAL, `${MB(zip.length)} sent (${MB(html.length)} unpacked), limit ${MB(TOTAL)}`);
const server = http.createServer(async (q, r) => {
  if (q.url !== '/') return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-encoding': 'gzip', 'content-length': zip.length });
  const t0 = performance.now();
  let at = 0;
  while (at < zip.length && !r.destroyed) {
    if (at > zip.length * cut && !stop) return r.destroy();
    if (at > zip.length * cut) return;
    const to = Math.min(zip.length, Math.ceil(((performance.now() - t0) / 1000) * rate * 125000));
    if (to > at) r.write(zip.subarray(at, to)), (at = to);
    await new Promise((f) => setTimeout(f, 10));
  }
  r.end();
});
await new Promise((f) => server.listen(0, '127.0.0.1', f));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const seen = () => {
  const W = (window.LOAD = {});
  const s = (k, c) => W[k] || (c && (W[k] = performance.now() / 1000));
  const has = (q) => document.querySelector(q)?.nextSibling; // all of it, not only its start
  const f = () => {
    s('menu', window.ready);
    s('music', has('script[data-m="menu"]'));
    s('opening', has('script[data-m="hit"]') && has('script[data-m="static"]') && has('script[data-m="pickup-sound"]') && has('script[data-m="night-music"]'));
    s('first', has('script[data-v="ll.trucks"]') && has('script[data-v="ll.picture"]') && has('script[data-v="hit.1"]'));
    s('all', document.readyState === 'complete');
    W.all || setTimeout(f, 15);
  };
  f();
};
// where in the file each of them is complete
const pos = (q) => html.indexOf('</script>', html.indexOf(q)),
  AT = {
    menu: end,
    music: pos('data-m="menu"'),
    opening: Math.max(...['hit', 'static', 'pickup-sound', 'night-music', 'map-music'].map((m) => pos(`data-m="${m}"`))),
    first: Math.max(...[...html.toString('latin1').matchAll(/data-v="(ll|in|hit|veh|down|hurt)\.[^"]*"/g)].map((m) => m.index)),
    all: html.length,
  };
for (const k in AT) AT[k] = zlib.gzipSync(html.subarray(0, AT[k]), { level: 6 }).length;
const row = (f) => Object.keys(AT).map((k) => `${k} ${f(k).toFixed(1).padStart(4)}`).join('   ');
for (rate of A.map(Number).filter(Boolean).length ? A.map(Number).filter(Boolean) : [10, 30, 100]) {
  const c = await b.newContext({ viewport: { width: 640, height: 360 } }),
    g = await c.newPage();
  g.on('pageerror', (e) => ok('no errors', false, e.message));
  await g.addInitScript(seen);
  await b.startTracing(g, { categories: ['devtools.timeline'] });
  await g.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'commit' });
  await g.waitForFunction('LOAD.all', null, { timeout: 120000, polling: 300 });
  const r = await g.evaluate('LOAD'),
    ev = JSON.parse((await b.stopTracing()).toString()).traceEvents,
    t0 = Math.min(...ev.filter((e) => e.name === 'ParseHTML').map((e) => e.ts)),
    late = ev.filter((e) => e.name === 'ParseHTML' && e.dur && (e.ts - t0) / 1e6 > r.menu).map((e) => e.dur / 1000);
  console.log(`${String(rate).padStart(4)} Mbit/s, the line alone   ${row((k) => (AT[k] * 8) / rate / 1e6)}`);
  console.log(`               this machine     ${row((k) => r[k])}   parsing ${Math.max(0, ...late).toFixed(1)} (${late.reduce((a, v) => a + v, 0).toFixed(0)})`);
  await c.close();
}
// ---- a mission that is started before its voices are here. PICS=1: a picture of the line in /tmp/load.png ----
const open = async (r, c = 1, quiet = false) => {
  [rate, cut, stop] = [r, c, quiet];
  const g = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  g.on('pageerror', (e) => ok('no errors', false, e.message));
  await g.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'commit' });
  await g.waitForFunction('window.ready', null, { timeout: 120000, polling: 100 });
  return g;
};
const S = (g) => g.evaluate("({state:G.state,mid:G.mid,line:document.querySelector('#wait').hidden?'':document.querySelector('#wait').textContent,loading:document.readyState==='loading',cur:ui.cur,ids:[G.ops.radio.voice.length('sn.start'),G.ops.radio.voice.length('ll.picture')]})"),
  until = (g, f, sec) => g.waitForFunction(f, null, { timeout: sec * 1000, polling: 100 }).then(() => true, () => false);
let g = await open(4);
await g.evaluate("ui.brief('snow');document.querySelector('#b-start').click();0");
let s = await S(g);
ok('started too early: it waits, and says so', s.state === 'menu' && s.loading && /^Loading the voices, \d+ %/.test(s.line), s);
if (process.env.PICS) await g.screenshot({ path: '/tmp/load.png' });
await g.evaluate('ui.back();0');
await until(g, "document.querySelector('#wait').hidden", 5);
s = await S(g);
ok('another page: it is given up', !s.line && s.state === 'menu', s);
await g.evaluate("ui.brief('snow');document.querySelector('#b-start').click();0");
ok('it starts by itself when they are here', await until(g, "G.state==='fly'", 60), (s = await S(g)));
ok('and has its voices', s.mid === 'snow' && s.ids[0] > 1 && !s.line);
await g.context().close();
g = await open(2);
await g.evaluate("ui.brief('snow');document.querySelector('#b-start').click();0");
await g.waitForTimeout(1500);
await g.evaluate("document.querySelector('#b-start').click();0");
s = await S(g);
ok('pressed again: it starts at once with text only', s.state === 'fly' && s.loading && s.ids[0] === 0 && !s.line, s);
ok('what is said is on the screen', await until(g, "/Three months/.test(document.querySelector('#log').textContent)||G.msgs.some(m=>/Three months/.test(m.s))", 60));
ok('and the voices come while he flies', await until(g, "G.ops.radio.voice.length('sn.start')>1", 90), (await S(g)).state);
await g.context().close();
for (const [name, quiet] of [['the line breaks', false], ['nothing more comes', true]]) {
  g = await open(8, 0.45, quiet);
  await g.evaluate("ui.brief('snow');document.querySelector('#b-start').click();0");
  ok(name + ': the mission starts all the same', await until(g, "G.state==='fly'", 25), (s = await S(g)));
  ok(name + ': what came is used, the rest is text', s.ids[0] === 0 && s.ids[1] > 1);
  await g.context().close();
}
await b.close();
server.close();
server.closeAllConnections();
process.exit(bad ? 1 : 0);
