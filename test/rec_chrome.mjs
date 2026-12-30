// Records in Chrome with a pilot who holds a radio, through the menus, and flies it again in Node and in Chrome: is it the same flight?
// Also the list in Settings, a page that is closed in the middle, and what a recorded picture costs.
// node rec_chrome.mjs [mission:seconds ...]      needs a built game: node build.mjs
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { chrome, listen, replay, PAGE } from './sim/recpage.mjs';
import { read } from '../src/rec/pack.js';
const here = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8'),
  a = process.argv.slice(2),
  LIST = (a.length ? a : ['blokk:25', 'blind:25', 'train:25', 'front:30']).map((x) => x.split(':')),
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'static-rec-'));
const FEW = `window.few=()=>{const r=G.r,f=r.render;r.render=function(...a){const k=G.rec&&G.rec.on?G.rec.on.n:window.RP?RP.n:0;if(k%20===0)f.apply(this,a)}};`;
let bad = 0;
const ok = (t, v, x = '') => (console.log(`${v ? 'OK  ' : 'FAIL'} ${t} ${x}`), v || bad++),
  errors = [],
  b = await chrome(),
  c = await b.newContext({ viewport: { width: 640, height: 400 } }),
  open = async () => {
    const g = await c.newPage();
    g.setDefaultTimeout(240000);
    listen(g, errors);
    await g.goto(PAGE);
    await g.waitForFunction('window.ready');
    return g;
  };
// developer mode is off until he turns it on, and the page then comes back to the settings
let g = await open();
ok('off by default', await g.evaluate(() => !STEADY.on && !G.rec && !document.querySelector('#recmark')));
ok('nothing of the page is changed when it is off', await g.evaluate(() => Math.sin.toString().includes('native') && Math.random.toString().includes('native')));
await g.evaluate(() => ui.show('settings'));
await Promise.all([g.waitForNavigation(), g.selectOption('[data-set="dev"]', '1')]);
await g.waitForFunction('window.ready && ui.cur === "settings"');
ok('on after it was chosen, back in Settings', await g.evaluate(() => STEADY.on && !!G.rec && document.querySelector('#dev').textContent.includes('Every mission')));
await g.evaluate(() => localStorage.setItem('frontlinje.camp', JSON.stringify({ open: true, done: {}, facts: {} })));
await g.evaluate(() => localStorage.setItem('frontlinje.set', JSON.stringify({ ...JSON.parse(localStorage['frontlinje.set']), quality: 'low' })));
// this machine has no graphics card: one picture in 20 is really drawn. All the rest of the game runs as it is
await c.addInitScript(FEW + here('sim/recpilot.js') + ';const go=()=>{window.G&&G.state&&pilot();requestAnimationFrame(go)};requestAnimationFrame(go);');
await g.close();
g = await open();
await g.evaluate(() => {
  few();
  // what the recorder adds to a picture: the time of its own work, without the game's
  const R = G.rec;
  for (const k of ['write', 'sticks']) {
    const f = R[k];
    R[k] = function (...a) {
      const t = performance.now();
      f.apply(this, a);
      window.spent = (window.spent || 0) + performance.now() - t;
      if (k === 'write') window.pics = (window.pics || 0) + 1;
    };
  }
});
for (const [id, sec] of LIST) {
  await g.evaluate((id) => ui.brief(id), id);
  await g.click('#b-start');
  await g.waitForFunction(() => G.state === 'fly');
  ok(id + ': no mark while he flies', await g.evaluate(() => !document.querySelector('#recmark').offsetParent && document.querySelector('#ui').hidden));
  await g.waitForTimeout(sec * 400);
  // the pause, with the page's own keys and buttons
  if (await g.evaluate(() => G.state === 'fly')) {
    await g.keyboard.press('p');
    await g.waitForTimeout(700);
    if (await g.evaluate(() => G.state === 'pause')) {
      ok(id + ': the mark in the pause', await g.evaluate(() => getComputedStyle(document.querySelector('#recmark')).visibility === 'visible' && !document.querySelector('#ui').hidden));
      await g.click('#p-resume');
    }
  }
  await g.waitForTimeout(sec * 600);
  if (await g.evaluate(() => G.state === 'fly')) await g.keyboard.press('Escape'), await g.waitForTimeout(300), await g.evaluate(() => G.state === 'pause' && document.querySelector('#p-quit').click());
  await g.waitForTimeout(2500);
  if (await g.evaluate(() => ui.cur === 'debrief')) ok(id + ': the star in the report', await g.evaluate(() => (document.querySelector('#d-good').click(), document.querySelector('#d-good').textContent.includes('Marked'))));
  await g.evaluate(() => G.state !== 'menu' && G.toMenu());
}
// closed in the middle
await g.evaluate(() => ui.brief('tur'));
await g.click('#b-start');
await g.waitForTimeout(8000);
const n = await g.evaluate(() => G.rec.on.n);
console.log('recorder: ' + (await g.evaluate(() => ((window.spent / window.pics) * 1000).toFixed(0))) + ' microseconds per picture');
await g.close({ runBeforeUnload: false });
g = await open();
await g.evaluate(() => ui.show('settings'));
await g.waitForSelector('#dev table');
const rows = await g.$$eval('#dev tr', (l) => l.map((e) => e.innerText.replace(/\s+/g, ' ')));
console.log(rows.join('\n'));
ok('every flight is in the list', rows.length >= LIST.length + 1, rows.length);
ok('the one that was closed is there', /Closed in the middle/.test(rows[0]));
await g.screenshot({ path: dir + '/list.png' });
await g.click('#dev tr:last-child .star');
await g.waitForFunction(() => document.querySelector('#dev tr:last-child .star').textContent === '★');
const save = async (sel) => {
  const [d] = await Promise.all([g.waitForEvent('download'), g.click(sel)]),
    f = path.join(dir, d.suggestedFilename());
  await d.saveAs(f);
  return f;
};
const f = await save('#dev .bar button'),
  l = await read(new Uint8Array(fs.readFileSync(f)));
ok('all of them in one file', l.length === rows.length, `${path.basename(f)} ${(fs.statSync(f).size / 1000).toFixed(0)} kB`);
const one = await read(new Uint8Array(fs.readFileSync(await save('#dev tr:last-child td:last-child button'))));
ok('one alone', one.length === 1 && one[0].meta.id === LIST[0][0]);
ok('most of the closed flight is there', l[0].meta.n > n * 0.3, `${l[0].meta.n} of ${n}`);
const sec = l.reduce((s, r) => s + r.meta.sec, 0);
ok('under 1 MB for 10 minutes', (fs.statSync(f).size / sec) * 600 < 1e6, `${((fs.statSync(f).size / sec) * 600 / 1000).toFixed(0)} kB`);
await g.click('#dev tr:first-child td:last-child button:last-child');
await g.waitForFunction((n) => document.querySelectorAll('#dev tr').length === n - 1, rows.length);
ok('one deleted', true);
await c.close();
// ---- again ----
const r = spawnSync(process.execPath, [new URL('replay.mjs', import.meta.url).pathname, f, 'all', 'here'], { encoding: 'utf8' });
console.log(r.stdout + r.stderr.slice(0, 1500));
ok('the same in Node', r.status === 0);
for (const rec of l) {
  const g = await replay(b, rec, { bad: errors, init: FEW }),
    o = await g.evaluate(async () => {
      few();
      RP.begin();
      while (RP.step()) if (RP.n % 30 === 0) await new Promise((f) => setTimeout(f));
      return { n: RP.n, sums: RP.sums, bad: RP.bad.length, first: RP.bad[0], off: RP.off };
    });
  ok(`${rec.meta.name}: the same in Chrome`, !o.bad && o.sums > 1, `${o.n} pictures, ${o.sums} check sums, ${o.bad} different${o.bad ? `, first at ${o.first}, ${o.off} m` : ''}`);
  await g.context().close();
}
{
  // a short film of the first one, from two cameras. It says itself if the flight was another one
  const n = l.findIndex((r) => r.meta.id === LIST[0][0]) + 1,
    m = spawnSync(process.execPath, [new URL('replayfilm.mjs', import.meta.url).pathname, f, String(n), 'here', 'cam=pilot,ground', 'from=5', 'to=5.2', 'size=480x270', 'out=' + dir], { encoding: 'utf8' });
  ok('a film', m.status === 0 && fs.readdirSync(dir).filter((x) => x.endsWith('.mp4')).length === 2, m.status ? m.stdout + m.stderr : '');
}
ok('no errors', !errors.length, errors.slice(0, 3));
console.log('files in ' + dir);
await b.close();
process.exit(bad ? 1 : 0);
