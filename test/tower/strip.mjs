// Stills from real flight on one sheet each: node test/tower/strip.mjs part:from:seconds:per second[:skill[:seed]] ...   Out: /tmp/tower/strip_<part>.jpg
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname),
  src = fs.readFileSync(ROOT + '/test/tower/pilot.mjs', 'utf8'),
  PILOT = src.slice(src.indexOf('export const SKILL'), src.indexOf('export { step, st }')).replace('export ', ''),
  file = fs.readdirSync(ROOT + '/dist').find((f) => f.endsWith('.html')),
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all(
  process.argv.slice(2).map(async (w) => {
    const [part, from, sec, per, skill = 'clean', seed = 1] = w.split(':'),
      dir = `/tmp/tower/strip_${part}/`;
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const g = await (await b.newContext({ viewport: { width: 800, height: 450 } })).newPage();
    g.setDefaultTimeout(280000);
    g.on('pageerror', (e) => console.log('ERR', e.message));
    await g.goto('file://' + ROOT + '/dist/' + file + '#test');
    await g.waitForFunction('window.ready');
    await g.evaluate(`{const skill='${skill}',seed=${seed};${PILOT};window.step=step}0`);
    await g.evaluate(
      ([part, from]) => {
        window.pic = () => (G.world.update(1 / 30, G.cam.position), G.fx.update(1 / 30, G.cam.position), G.draw(1 / 30), ui.tick(1 / 30));
        window.go = (n) => {
          for (let i = 0; i < n; i++) step(), i % 2 || G.fx.update(1 / 30, G.cam.position);
          pic();
        };
        G.camp.from = { id: 'tower', beat: part, m: { legs: 1 } };
        G.start('tower');
        G.set.mode = 'acro';
        go(from * 60);
      },
      [part, +from],
    );
    const n = Math.round(sec * per);
    for (let i = 0; i < n; i++) {
      await g.evaluate(`go(${Math.round(60 / per)})`);
      await g.screenshot({ path: `${dir}${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 90 });
    }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', dir + '%03d.jpg', '-vf', `scale=533:300,tile=3x${Math.ceil(n / 3)}`, '-frames:v', '1', `/tmp/tower/strip_${part}.jpg`]);
  }),
);
await b.close();
