// The opening as a film with its sound, or single pictures of it.
// node test/introfilm.mjs out.mp4 [from=0] [to=end]        seconds of the whole film, plus what follows it
// STILL=1 node test/introfilm.mjs folder 3 6.5 12          pictures at these times
// SOUND=1 node test/introfilm.mjs out.wav [from] [to]     only the sound
// W=1280 the width, N=4 pages at the same time, TAIL=4 seconds of the mission afterwards
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(new URL('..', import.meta.url).pathname),
  W = +(process.env.W || 960),
  H = Math.round((W * 9) / 16),
  FPS = 30,
  DIST = process.env.DIST || ROOT + '/dist',
  [out, ...rest] = process.argv.slice(2),
  D = (process.env.TMP || '/tmp') + '/introfilm/';
const AUDIO = `window.LEN=100;const OA=window.OfflineAudioContext;window.AudioContext=window.webkitAudioContext=function(){const c=new OA(2,48000*LEN,48000);window.AC=c;c.realResume=c.resume.bind(c);c.resume=()=>Promise.resolve();return c};`;
const file = fs.readdirSync(DIST).find((f) => f.endsWith('.html')),
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
async function page(sound) {
  const g = await (await b.newContext({ viewport: { width: W, height: H } })).newPage();
  g.setDefaultTimeout(280000);
  g.on('pageerror', (e) => console.log('ERR', e.message, (e.stack || '').slice(0, 400)));
  g.on('console', (m) => m.type() === 'error' && console.log('CON', m.text().slice(0, 300)));
  if (sound) await g.addInitScript(AUDIO);
  await g.goto('file://' + DIST + '/' + file + '#test');
  await g.waitForFunction('window.ready');
  await g.evaluate(`${sound ? '' : 'G.snd.start=()=>{};'}G.post.rt.samples=${process.env.STILL ? 4 : 0};G.post.rt.dispose();
    window.steps=()=>{for(let i=0;i<2;i++){G.input.poll();G.fly(1/60)}G.world.update(1/30,G.cam.position);G.fx.update(1/30,G.cam.position);ui.tick(1/30)};
    window.at=()=>{const f=G.story.film;return f&&f.scenes?f.scenes.slice(0,Math.max(0,f.i)).reduce((s,q)=>s+q.len,0)+f.t:G.story.t+window.TOTAL};0`);
  await g.evaluate(() => {
    G.start('tur');
    for (let i = 0; i < 20 && !G.story.film; i++) steps();
    window.TOTAL = G.story.film.scenes.reduce((s, q) => s + q.len, 0);
  });
  return g;
}
const skip = (g, n) =>
  g.evaluate((n) => {
    for (let i = 0; i < n; i++) steps();
  }, n);
const one = await page(0),
  all = Math.floor((await one.evaluate('TOTAL')) * FPS + (+(process.env.TAIL ?? 4)) * FPS);
if (process.env.STILL) {
  fs.mkdirSync(out, { recursive: true });
  const want = rest.map(Number).sort((a, b) => a - b),
    N = Math.min(+(process.env.N || 2), want.length);
  await Promise.all(
    [...Array(N)].map(async (_, k) => {
      const g = k ? await page(0) : one;
      let at = 0;
      for (const t of want.filter((_, i) => i % N === k)) {
        await skip(g, Math.max(0, Math.round(t * FPS) - at - 2));
        for (let i = 0; i < 2; i++) await g.evaluate('steps();G.draw(1/30);0');
        at = Math.round(t * FPS);
        await g.screenshot({ path: `${out}/${t.toFixed(2).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 });
      }
    }),
  );
  await b.close();
  process.exit(0);
}
fs.rmSync(D, { recursive: true, force: true });
fs.mkdirSync(D, { recursive: true });
const a = Math.round((+rest[0] || 0) * FPS),
  z = Math.min(all, rest[1] ? Math.round(+rest[1] * FPS) : all),
  N = +(process.env.N || 4),
  part = Math.ceil((z - a) / N);
// the sound is made once, without pictures, and the pictures in several pages at once
const sound = async () => {
  const g = await page(1),
    s = await g.evaluate(async (n) => {
      const run = AC.startRendering();
      // the first moments of the page are before the film
      for (let i = 0; i < n; i++) {
        const p = AC.suspend((i + 1) / 30);
        if (i) AC.realResume();
        await p;
        steps();
      }
      AC.realResume();
      const b = await run,
        o = new Int16Array(n * 1600 * 2);
      for (const c of [0, 1]) {
        const d = b.getChannelData(c);
        for (let i = 0; i < n * 1600; i++) o[i * 2 + c] = Math.max(-1, Math.min(1, d[i])) * 32767;
      }
      let s = '';
      const u = new Uint8Array(o.buffer);
      for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
      return btoa(s);
    }, z);
  fs.writeFileSync(D + 'a.pcm', Buffer.from(s, 'base64').subarray(a * 1600 * 4));
};
const film = async (k) => {
  const g = k ? await page(0) : one,
    from = a + k * part,
    to = Math.min(z, from + part);
  await skip(g, from);
  for (let i = from; i < to; i++) {
    await g.evaluate('steps();G.draw(1/30);0');
    await g.screenshot({ path: `${D}${String(i - a).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  await g.close();
};
const t0 = Date.now();
await sound();
if (process.env.SOUND) {
  await b.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', D + 'a.pcm', out]);
  process.exit(0);
}
await Promise.all([...Array(N)].map((_, k) => film(k)));
await b.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', D + '%05d.jpg', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', D + 'a.pcm', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '21', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out]);
console.log(out, z - a, 'pictures', ((Date.now() - t0) / 1000) | 0, 's');
