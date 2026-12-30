// A film of the way home in Last Light with the sound of the game: the pilot from chasepilot.js, picture by picture.
// node test/chasefilm.mjs out.mp4 part:from:seconds[:skill[:seed]] ...     The pictures stay in /tmp/chase/film/<n>/. All parts are made at the same time.
// NIGHT=1: The Night Drive instead, with nightpilot.js. Its pictures are in /tmp/chase/night/.
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(new URL('..', import.meta.url).pathname),
  NIGHT = process.env.NIGHT,
  D = NIGHT ? '/tmp/chase/night/' : '/tmp/chase/film/',
  FPS = 30,
  [out, ...want] = process.argv.slice(2);
const PILOT = fs.readFileSync(ROOT + '/test/chasepilot.js', 'utf8') + (NIGHT ? fs.readFileSync(ROOT + '/test/nightpilot.js', 'utf8') : '');
const AUDIO = `window.LEN=${Math.max(40, ...want.map((w) => +w.split(':')[2] + 2))};const OA=window.OfflineAudioContext;window.AudioContext=window.webkitAudioContext=function(){const c=new OA(2,48000*LEN,48000);window.AC=c;c.realResume=c.resume.bind(c);c.resume=()=>Promise.resolve();return c};`;
const NEXT = `window.FR=0;window.sound=()=>{delete G.snd.start;G.snd.start();FR=0};
window.next=async()=>{step();step();pic();FR++;const p=AC.suspend(FR/30);if(FR===1)window.DONE=AC.startRendering();else AC.realResume();await p};
window.wav=async()=>{AC.realResume();const b=await DONE,n=Math.round(FR/30*48000),o=new Int16Array(n*2);for(const c of [0,1]){const d=b.getChannelData(c);for(let i=0;i<n;i++)o[i*2+c]=Math.max(-1,Math.min(1,d[i]))*32767}let s='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
window.pic=()=>{G.world.update(1/30,G.cam.position);G.fx.update(1/30,G.cam.position);G.draw(1/30);ui.tick(1/30)};0`;
const file = fs.readdirSync(ROOT + '/dist').find((f) => f.endsWith('.html')),
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
await Promise.all(
  want.map(async (w, k) => {
    const [part, from, sec, skill = 'knows', seed = 1] = w.split(':'),
      dir = `${D}${k}/`;
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const g = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
    g.setDefaultTimeout(280000);
    g.on('pageerror', (e) => console.log('ERR', e.message));
    await g.addInitScript(AUDIO);
    await g.goto('file://' + (process.env.DIST || ROOT + '/dist') + '/' + file + '#test');
    await g.waitForFunction('window.ready');
    await g.evaluate('G.snd.start=()=>{};G.post.rt.samples=0;G.post.rt.dispose();0'); // no smoothing of edges: a third faster without a graphics card
    await g.evaluate(PILOT);
    await g.evaluate(`chasePilot('${skill}',${seed});window.step=chaseStep;0`);
    await g.evaluate(NEXT);
    await g.evaluate(
      ([part, from]) => {
        G.camp.mem.d.facts.intro = 1; // the opening has been seen
        const night = !!window.chaseMind;
        G.camp.from = night ? { id: 'nightdrive', beat: part, m: { harm: 0 } } : part === 'jordet' ? null : { id: 'tur', beat: part, m: { krok: 0, harm: 1, barn: 0, fled: 0, down: 0 } };
        G.start(night ? 'nightdrive' : 'tur');
        for (let i = 0; i < from * 60; i++) step();
        pic();
        pic();
        sound();
      },
      [part, +from],
    );
    if (process.env.SCAN) {
      // what would happen, without drawing it: SCAN=1 node test/chasefilm.mjs - pair:0:20:knows:1 pair:0:20:knows:2
      await g.evaluate(async (n) => {
        window.pic = () => (G.world.update(1 / 30, G.cam.position), G.fx.update(1 / 30, G.cam.position), ui.tick(1 / 30));
        window.L = G.story.log;
        for (let i = 0; i < n && G.state === 'fly' && G.story; i++) await next(); // with the sound, or whoever speaks would never be done
      }, Math.round(sec * FPS));
      return console.log(w, await g.evaluate('L.filter(l=>/kill|lost|rocket|near miss|ram|board|lit|Bram|Odell/.test(l[2])).map(l=>l[0].toFixed(1)+" "+l[2]).join(" | ")'));
    }
    const n = Math.round(sec * FPS);
    for (let i = 0; i < n; i++) {
      if (await g.evaluate("G.state !== 'fly' || !G.story")) break; // the mission is over
      await g.evaluate('next()');
      await g.screenshot({ path: `${dir}${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
    }
    fs.writeFileSync(`${D}${k}.pcm`, Buffer.from(await g.evaluate('wav()'), 'base64'));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', dir + '%04d.jpg', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', `${D}${k}.pcm`, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '23', '-c:a', 'aac', '-b:a', '160k', '-shortest', `${D}${k}.mp4`]);
    console.log(w, n, 'pictures', await g.evaluate('(G.story||{log:[]}).log.slice(-4).map(l=>l.join(" ")).join(" | ")'));
  }),
);
await b.close();
if (process.env.SCAN) process.exit(0);
fs.writeFileSync(D + 'list.txt', want.map((_, k) => `file '${D}${k}.mp4'`).join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', D + 'list.txt', '-c', 'copy', '-movflags', '+faststart', out]);
