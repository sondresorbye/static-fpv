// A film of The Long Wire in real flight with the sound of the game: the pilot from hands.js, picture by picture.
// node test/wire/film.mjs out.mp4 way:from:seconds[:skill[:seed]] ...     The pictures stay in /tmp/wire/film/<n>/. All parts are made at the same time.
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname),
  D = '/tmp/wire/film/',
  FPS = 30,
  [out, ...want] = process.argv.slice(2);
const T = fs.readFileSync(ROOT + '/test/tower/pilot.mjs', 'utf8'),
  PILOT = T.slice(T.indexOf('export const SKILL'), T.indexOf('// ---- the four parts')).replace('export ', '') + 'let B=null;' + fs.readFileSync(ROOT + '/test/wire/hands.js', 'utf8') + fs.readFileSync(ROOT + '/test/wire/whole.js', 'utf8') + ';window.step=step;window.pilotAll=pilotAll;';
const AUDIO = `window.LEN=40;const OA=window.OfflineAudioContext;window.AudioContext=window.webkitAudioContext=function(){const c=new OA(2,48000*LEN,48000);window.AC=c;c.realResume=c.resume.bind(c);c.resume=()=>Promise.resolve();return c};`;
const NEXT = `window.FR=0;window.sound=()=>{delete G.snd.start;G.snd.start();FR=0};
window.next=async()=>{step();step();pic();FR++;const p=AC.suspend(FR/30);if(FR===1)window.DONE=AC.startRendering();else AC.realResume();await p};
window.wav=async()=>{AC.realResume();const b=await DONE,n=Math.round(FR/30*48000),o=new Int16Array(n*2);for(const c of [0,1]){const d=b.getChannelData(c);for(let i=0;i<n;i++)o[i*2+c]=Math.max(-1,Math.min(1,d[i]))*32767}let s='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
window.pic=()=>{G.world.update(1/30,G.cam.position);G.fx.update(1/30,G.cam.position);G.draw(1/30);ui.tick(1/30)};0`;
const file = fs.readdirSync(ROOT + '/dist').find((f) => f.endsWith('.html')),
  ARGS = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] };
await Promise.all(
  want.map(async (w, k) => {
    const [part, from, sec, skill = 'knows', seed = 1] = w.split(':'),
      dir = `${D}${k}/`;
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const b = await chromium.launch(ARGS), // one for each: the drawing in one Chrome is done by a single thread
      g = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
    g.setDefaultTimeout(280000);
    g.on('pageerror', (e) => console.log('ERR', e.message));
    await g.addInitScript(AUDIO);
    await g.goto('file://' + (process.env.DIST || ROOT + '/dist') + '/' + file + '#test');
    await g.waitForFunction('window.ready');
    await g.evaluate('G.snd.start=()=>{};G.post.rt.samples=0;G.post.rt.dispose();0'); // no smoothing of edges: a third faster without a graphics card
    await g.evaluate(`{const skill='${skill}',seed=${seed};${PILOT}}0`);
    await g.evaluate(NEXT);
    await g.evaluate(
      ([part, from]) => {
        // a part of the mission, or a way through the fiber test
        if (/^(blind|wire|inside|shrike|big|silence)$/.test(part)) {
          G.camp.from = { id: 'wire', beat: part, m: {} };
          G.start('wire');
          window.step = () => (G.input.poll(), pilotAll(), G.fly(1 / 60));
        } else (window.WAYNAME = part), G.start('wiretest');
        G.set.mode = 'acro';
        for (let i = 0; i < from * 60; i++) step();
        pic();
        pic();
        sound();
      },
      [part, +from],
    );
    const n = Math.round(sec * FPS);
    for (let i = 0; i < n; i++) {
      await g.evaluate('next()');
      await g.screenshot({ path: `${dir}${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
    }
    fs.writeFileSync(`${D}${k}.pcm`, Buffer.from(await g.evaluate('wav()'), 'base64'));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', dir + '%04d.jpg', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', `${D}${k}.pcm`, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '23', '-c:a', 'aac', '-b:a', '160k', '-shortest', `${D}${k}.mp4`]);
    console.log(w, n, 'pictures', await g.evaluate('G.fibre.top.toFixed(2)+" "+G.q.p.map(v=>v.toFixed(1)).join(" ")'));
    await b.close();
  }),
);
fs.writeFileSync(D + 'list.txt', want.map((_, k) => `file '${D}${k}.mp4'`).join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', D + 'list.txt', '-c', 'copy', '-movflags', '+faststart', out]);
