// The film of Static. See the bottom of shots.js for the order of the cuts.
//   ROOT=<worktree> node film.mjs scout <shot> [from] [to] [stills] [width]   stills from the flight of one shot on one sheet: tmp/<shot>.jpg
//   ROOT=<worktree> OUT=<dir> W=960 FPS=10 node film.mjs shot <shot> ...        pictures of a shot. What is there already is not drawn again. LIMIT=90 stops after so many seconds
//   ROOT=<worktree> OUT=<dir> node film.mjs sound <shot> ...                    the sound of a shot, without pictures
// Built game: $DIST or ROOT/dist. The simulation is stepped with fixed steps and known random numbers, so a shot can be drawn in pieces.
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(new URL(import.meta.url).pathname),
  ROOT = process.env.ROOT || '/home/user/static-fpv',
  DIST = process.env.DIST || ROOT + '/dist',
  OUT = process.env.OUT || HERE + '/tmp/draft',
  rd = (f) => fs.readFileSync(HERE + '/' + f, 'utf8'),
  file = DIST + '/' + fs.readdirSync(DIST).find((f) => f.endsWith('.html')),
  [what, ...A] = process.argv.slice(2),
  T0 = Date.now(),
  LIMIT = +(process.env.LIMIT || 1e6) * 1000;
const AUDIO = `window.LEN=12;{const OA=window.OfflineAudioContext;window.AudioContext=window.webkitAudioContext=function(){const c=new OA(2,48000*LEN,48000);window.AC=c;c.realResume=c.resume.bind(c);c.resume=()=>Promise.resolve();return c}};`;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
async function open(w, name) {
  const g = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: w / 1920 })).newPage();
  g.setDefaultTimeout(900000);
  g.on('pageerror', (e) => console.log('ERR', e.message, (e.stack || '').slice(0, 300)));
  g.on('console', (m) => (m.type() === 'error' || process.env.SAY) && console.log('CON', m.text().slice(0, 600)));
  await g.addInitScript(rd('pilots/clock.js') + ';simSeed(5);' + AUDIO);
  await g.addInitScript(`localStorage.setItem('frontlinje.set',JSON.stringify({look:4,feel:2,cam:1,quality:'${process.env.QUALITY || 'high'}'}))`);
  await g.goto('file://' + file + '#test');
  await g.waitForFunction('window.ready');
  await g.evaluate('simWatch(G);0');
  await g.addStyleTag({ content: '#h-cp,#h-place{display:none!important}' }); // CHECKPOINT and the name of the place go by the real clock, and are not wanted in the film
  if (process.env.FAST) await g.evaluate('G.post.scale=.6;G.post.rt.samples=0;G.post.rt.dispose();0');
  for (const f of ['rig.js', 'pilots/tower.js', 'pilots/train.js', 'pilots/bus.js', 'shots.js']) await g.evaluate(rd(f) + ';0');
  if (!(await g.evaluate((n) => !!SHOTS[n], name))) throw new Error('no shot ' + name);
  return g;
}
const settle = async (g) => { for (let i = 0; i < 3; i++) await g.screenshot({ type: 'jpeg' }); };
const len = (g, n) => g.evaluate((n) => SHOTS[n].len, n);
// the part of a shot that is in the film: first picture and the one after the last. ALL=1: the whole shot
const part = (g, n) => g.evaluate(([n, all]) => { const c = !all && FILM.find((c) => c[0] === n); return c ? [Math.round(c[1] * 30), Math.round(c[2] * 30)] : [0, Math.round(SHOTS[n].len * 30)]; }, [n, !!process.env.ALL]);
if (what === 'scout') {
  const [name, from = 0, to = 0, n = 12, w = 640] = A,
    g = await open(+w, name),
    D = HERE + '/tmp/scout_' + name + '/';
  fs.rmSync(D, { recursive: true, force: true });
  fs.mkdirSync(D, { recursive: true });
  console.log(await g.evaluate((n) => RIG.begin(SHOTS[n]), name));
  await settle(g);
  const end = +to || (await len(g, name)),
    at = Array.from({ length: +n }, (_, i) => Math.round((+from + ((end - from) * i) / (n - 1 || 1)) * 30));
  let f = 0;
  for (const [i, k] of at.entries()) {
    const r = await g.evaluate(async (m) => {
      for (let i = 0; i < m; i++) await RIG.next(i >= m - 3, false);
      if (!m) G.draw(1 / 60);
      return RIG.info();
    }, k - f);
    f = k;
    await g.screenshot({ path: `${D}${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 92 });
    console.log(i, r);
  }
  execFileSync('python3', [HERE + '/../sheet.py', `${HERE}/tmp/${name}.jpg`, String(Math.min(4, +n)), '640', ...fs.readdirSync(D).sort().map((f) => D + f)]);
} else if (what === 'shot') {
  const W = +(process.env.W || 1920),
    every = Math.round(30 / (process.env.FPS || 30));
  for (const name of A) {
    const D = `${OUT}/${name}/`;
    fs.mkdirSync(D, { recursive: true });
    const has = (i) => fs.existsSync(`${D}${String(i).padStart(4, '0')}.jpg`);
    if (fs.existsSync(D + 'done')) continue;
    const g = await open(W, name),
      [a, n] = await part(g, name);
    console.log(name, await g.evaluate((n) => RIG.begin(SHOTS[n]), name), ((Date.now() - T0) / 1000).toFixed(0) + ' s');
    await settle(g);
    const t = Date.now();
    let made = 0;
    for (let i = 0; i < n; i++) {
      const need = i >= a && (i - a) % every === 0 && !has(i),
        // the light meter and the noise follow the pictures, so the ones just before are drawn too
        near = need || [1, 2, 3].some((k) => i + k >= a && (i + k - a) % every === 0 && i + k < n && !has(i + k));
      await g.evaluate((d) => RIG.next(d, false), near);
      if (!need) continue;
      const f = `${D}${String(i).padStart(4, '0')}.jpg`;
      await g.screenshot({ path: f + '.tmp', type: 'jpeg', quality: 95 });
      fs.renameSync(f + '.tmp', f);
      made++;
      if (Date.now() - T0 > LIMIT) {
        console.log(name, 'stopped at', i, 'of', n);
        await b.close();
        process.exit(3);
      }
    }
    console.log(name, n - a, 'pictures,', made, 'made,', ((Date.now() - t) / 1000 / Math.max(1, made)).toFixed(2), 's each', await g.evaluate('RIG.info()'));
    fs.writeFileSync(D + 'done', '');
    await g.close();
  }
} else if (what === 'sound') {
  fs.mkdirSync(OUT, { recursive: true });
  for (const name of A) {
    const g = await open(320, name);
    await g.evaluate((n) => RIG.begin(SHOTS[n]), name);
    await g.evaluate('RIG.sound()');
    const [, n] = await part(g, name);
    for (let i = 0; i < n; i++) await g.evaluate(() => RIG.next(false, true));
    fs.writeFileSync(`${OUT}/${name}.f32`, Buffer.from(await g.evaluate('RIG.wav()'), 'base64'));
    console.log('sound', name, await g.evaluate('RIG.info()'));
    await g.close();
  }
}
await b.close();
