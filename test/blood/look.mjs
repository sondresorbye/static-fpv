// Pictures of Blood Run on the way to every opening, flown by the pilot from pilot.mjs.
// node test/blood/look.mjs /tmp/out part[:metres before] ...     One jpg for each opening, and a sheet with all of them.
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname),
  D = '/tmp/blood/film/',
  FPS = 30,
  [out, ...want] = process.argv.slice(2);
const src = fs.readFileSync(ROOT + '/test/blood/pilot.mjs', 'utf8'),
  PLAN = fs.readFileSync(ROOT + '/src/story/bloodplan.js', 'utf8'),
  PILOT = (PLAN + src.slice(src.indexOf('export const SKILL'), src.indexOf('export { step, st }'))).replace(/^export /gm, '');
const AUDIO = `window.LEN=40;const OA=window.OfflineAudioContext;window.AudioContext=window.webkitAudioContext=function(){const c=new OA(2,48000*LEN,48000);window.AC=c;c.realResume=c.resume.bind(c);c.resume=()=>Promise.resolve();return c};`;
const NEXT = `window.FR=0;window.sound=()=>{delete G.snd.start;G.snd.start();FR=0};
window.next=async()=>{step();step();pic();FR++;const p=AC.suspend(FR/30);if(FR===1)window.DONE=AC.startRendering();else AC.realResume();await p};
window.wav=async()=>{AC.realResume();const b=await DONE,n=Math.round(FR/30*48000),o=new Int16Array(n*2);for(const c of [0,1]){const d=b.getChannelData(c);for(let i=0;i<n;i++)o[i*2+c]=Math.max(-1,Math.min(1,d[i]))*32767}let s='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
window.pic=()=>{G.world.update(1/30,G.cam.position);G.fx.update(1/30,G.cam.position);G.draw(1/30);ui.tick(1/30)};0`;
const file = fs.readdirSync(ROOT + '/dist').find((f) => f.endsWith('.html')),
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
fs.mkdirSync(out, { recursive: true });
await Promise.all(
  want.map(async (w) => {
    const [part, m = 7] = w.split(':'),
      skill = 'clean',
      seed = 1,
      g = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
    g.setDefaultTimeout(280000);
    g.on('pageerror', (e) => console.log('ERR', e.message));
    g.on('console', (e) => e.type() === 'error' && console.log('LOG', e.text()));
    await g.goto('file://' + (process.env.DIST || ROOT + '/dist') + '/' + file + '#test');
    await g.waitForFunction('window.ready');
    await g.evaluate(`{const skill='${skill}',seed=${seed},opt={},A=[];${PILOT};window.step=step;window.PLAN=GATES}0`);
    await g.evaluate(NEXT);
    const l = await g.evaluate((part) => {
      G.camp.from = { id: 'blood', beat: part, m: { deg: 5.6 } };
      G.start('blood');
      G.set.mode = 'acro';
      return PLAN[part].map((q) => [q.id, ...q.at, q.dir, q.up]);
    }, part);
    let i = 0;
    for (const [id, x, y, z, dir, up] of l) {
      await g.evaluate(
        ([x, y, z, m, up]) => {
          const h = G.story.h;
          for (let t = 0; t < 900; t++) {
            step();
            if (t % 4 === 0) G.world.update(1 / 15, G.cam.position), G.fx.update(1 / 15, G.cam.position);
            if (Math.hypot(G.q.p[0] - h.x - x, G.q.p[1] - h.y - y - up * h.gy(x, z), G.q.p[2] - h.z - z) < m) break;
          }
          pic();
          pic();
        },
        [x, y, z, +m, up || 0],
      );
      await g.screenshot({ path: `${out}/${part}${String(i++).padStart(2, '0')} ${id}.jpg`, type: 'jpeg', quality: 88 });
      void dir;
    }
    console.log(part, l.length, 'pictures', await g.evaluate('JSON.stringify({calls:G.r.info.render.calls,tri:G.r.info.render.triangles})'));
  }),
);
await b.close();
for (const w of want) {
  const p = w.split(':')[0];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-pattern_type', 'glob', '-i', `${out}/${p}[0-9]*.jpg`, '-vf', 'scale=640:-1,tile=3x5', '-frames:v', '1', `${out}/sheet-${p}.jpg`]);
}
