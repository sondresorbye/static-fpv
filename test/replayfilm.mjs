// Makes a film of a recorded flight, picture by picture, with the sound of the game:
// node test/replayfilm.mjs FILE [number] [cam=pilot,clean,follow,ground] [from=12] [to=30] [size=1920x1080] [fps=60] [out=folder] [graphics=high]
// cam     pilot: what was seen in the goggles. clean: the same without instruments and words. follow: a camera behind the drone. ground: cameras that stand still and turn, placed by themselves. all: the four.
//         spot=x,y,z puts the one on the ground there instead. One film for each, all equally long, so they can be cut together
// size    3840x2160 is drawn at 1920x1080 with two points for each, so the letters are as large as in the game
//         1080x1920 is a standing film, drawn that way and not cut out of a lying one. Best with clean, follow and ground
// graphics  the setting he flew with is kept, but drawn at the full size of the film. high: more trees and grass. It is told if the flight then changes
// It uses the version of the game it was recorded with, taken from git and built by itself. It needs ffmpeg and Chrome.
import fs from 'fs';
import path from 'path';
import { execFileSync, spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { chrome, replay } from './sim/recpage.mjs';
import { read } from '../src/rec/pack.js';
import { at } from './replay.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  [f, ...a] = process.argv.slice(2),
  o = Object.fromEntries(a.filter((x) => /=/.test(x)).map((x) => x.split('='))),
  n = +(a.find((x) => /^\d+$/.test(x)) || 1);
if (!f) throw new Error('node test/replayfilm.mjs FILE [number] [cam=all] [from=12] [to=30] [size=3840x2160] [out=folder]');
const l = await read(new Uint8Array(fs.readFileSync(f))),
  rec = l[n - 1],
  dir = (!a.includes('here') && at(rec.meta.version)) || ROOT,
  cams = (o.cam === 'all' ? 'pilot,clean,follow,ground' : o.cam || 'pilot').split(','),
  [W, H] = (o.size || '1920x1080').split('x').map(Number),
  scale = Math.min(W, H) > 1440 ? 2 : 1,
  fps = +(o.fps || 60),
  from = +(o.from || 0),
  to = Math.min(+(o.to || 1e9), rec.meta.sec),
  out = path.resolve(o.out || '.'),
  name = path.basename(f).replace(/\.\w+$/, '') + (l.length > 1 ? '-' + n : ''),
  shot = path.join(ROOT, 'test', 'filmpage.js'),
  set = o.graphics ? { quality: o.graphics } : {};
fs.mkdirSync(out, { recursive: true });
if (dir !== ROOT && !fs.existsSync(dir + '/dist')) console.log('Building the game as it was ...'), execFileSync(process.execPath, ['build.mjs'], { cwd: dir, stdio: 'ignore' });
console.log(`${rec.meta.name}, ${rec.meta.sec} s, from ${from} to ${to} s, ${W} x ${H}, ${cams.join(', ')}`);
const b = await chrome(),
  // the length is said before the page loads: the music of the menu starts the sound at once
  open = () => replay(b, rec, { width: W / scale, height: H / scale, scale, init: fs.readFileSync(shot, 'utf8') + `;FILM.length=${to + 2};`, set, dir });
let spots = [],
  bad = 0;
if (cams.includes('ground')) {
  if (o.spot) spots = [{ to: 1e9, p: o.spot.split(',').map(Number) }];
  else {
    const g = await open(),
      r = await g.evaluate(() => FILM.scout());
    spots = r.spots;
    console.log('cameras on the ground: ' + spots.map((s) => `until ${s.to.toFixed(0)} s at ${s.p.map((v) => v.toFixed(1))}`).join(', '));
    await g.context().close();
  }
}
await Promise.all(
  cams.map(async (cam) => {
    const g = await open(),
      t = Date.now(),
      file = path.join(out, `${name}-${cam}${H > W ? '-standing' : ''}.mp4`),
      ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', o.crf || '16', '-preset', o.preset || 'medium', '-pix_fmt', 'yuv420p', '-color_range', 'tv', file + '.v.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] }),
      end = new Promise((r) => ff.on('close', r));
    await g.evaluate(
      ({ len, o }) => {
        FILM.length = len;
        FILM.start(o);
        RP.begin();
      },
      { len: to + 2, o: { cam, fps, height: H, samples: 4, spots } },
    );
    // on the way there nothing is drawn, many at a time
    await g.evaluate(async (n) => {
      for (let i = 0; i < n; i++) if (!(await FILM.next(i > n - 3))) break;
    }, Math.round(from * fps));
    let k = 0;
    const N = Math.round((to - from) * fps);
    for (; k < N; k++) {
      if (!(await g.evaluate(() => FILM.next(true)))) break;
      const p = await g.screenshot({ type: 'jpeg', quality: 96, style: cam === 'pilot' ? '' : 'body > *:not(#gl) { visibility: hidden !important }' });
      if (!ff.stdin.write(p)) await new Promise((r) => ff.stdin.once('drain', r));
      if (k % 300 === 299) console.log(`${cam}: ${((k + 1) / fps).toFixed(0)} of ${(N / fps).toFixed(0)} s, ${((Date.now() - t) / (k + 1)).toFixed(0)} ms a picture`);
    }
    ff.stdin.end();
    await end;
    const pcm = Buffer.from(await g.evaluate(([a, b]) => FILM.wav(a, b), [from, from + k / fps]), 'base64');
    fs.writeFileSync(file + '.pcm', pcm);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file + '.v.mp4', ...(pcm.length ? ['-f', 's16le', '-ar', '48000', '-ac', '2', '-i', file + '.pcm', '-c:a', 'aac', '-b:a', '256k'] : []), '-c:v', 'copy', '-movflags', '+faststart', file]);
    for (const x of ['.v.mp4', '.pcm']) fs.rmSync(file + x);
    const r = await g.evaluate(() => ({ sums: RP.sums, bad: RP.bad.length, first: RP.bad[0], off: RP.off }));
    bad += r.bad;
    console.log(`${r.bad ? 'NOT the same flight' : 'OK'} ${file}: ${k} pictures, ${r.sums} check sums, ${r.bad} different${r.bad ? `, the first at ${r.first} s, up to ${r.off.toFixed(1)} m away` : ''} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
    await g.context().close();
  }),
);
await b.close();
process.exit(bad ? 1 : 0);
