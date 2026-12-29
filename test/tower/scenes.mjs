// Pictures of High Rise at chosen moments, seen the way the player sees them: clips, the ways to lose and the end.
// node test/tower/scenes.mjs [clips] [fails] [end]    Out: /tmp/tower/sc_*.jpg
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname),
  OUT = '/tmp/tower/',
  dist = process.env.DIST || ROOT + '/dist',
  want = process.argv.slice(2),
  on = (k) => !want.length || want.includes(k);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async () => {
  const g = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  g.setDefaultTimeout(280000);
  g.on('pageerror', (e) => console.log('ERR', e.message));
  await g.goto('file://' + dist + '/' + fs.readdirSync(dist).find((f) => f.endsWith('.html')) + '#test');
  await g.waitForFunction('window.ready');
  await g.evaluate(() => {
    window.run = (s) => {
      for (let i = 0; i < s * 60; i++) G.input.poll(), G.fly(1 / 60);
    };
    window.pic = () => {
      for (let i = 0; i < 3; i++) G.world.update(1 / 30, G.cam.position), G.fx.update(1 / 30, G.cam.position), G.draw(1 / 30), ui.tick(1 / 30);
    };
    window.at = (beat) => ((G.camp.from = { id: 'tower', beat, m: { legs: 1 } }), G.start('tower'), (G.set.mode = 'acro'));
  });
  return g;
};
const shot = async (g, n) => (await g.evaluate('pic()'), await g.screenshot({ path: `${OUT}sc_${n}.jpg`, type: 'jpeg', quality: 88 }), console.log(n));
await Promise.all([
  on('clips') &&
    (async () => {
      const g = await open();
      for (const k of ['floors', 'drop', 'loop', 'fall']) {
        await g.evaluate(`at('${k}');run(.5);G.story.show(G.story.def.clips['${k}'](G.story));0`);
        for (const t of [1.2, 1.8]) await g.evaluate(`run(${t})`), await shot(g, `clip_${k}_${t}`);
      }
    })(),
  on('fails') &&
    (async () => {
      const g = await open();
      for (const [beat, id] of [['floors', 'pinned'], ['drop', 'tower'], ['loop', 'mines'], ['fall', 'road']]) {
        await g.evaluate(`at('${beat}');run(3);G.story.def.lose(G.story,'${id}');0`);
        for (const t of [0.8, 1.8, 2.2]) await g.evaluate(`run(${t})`), await shot(g, `fail_${id}_${t}`);
      }
    })(),
  on('end') &&
    (async () => {
      const g = await open();
      await g.evaluate(`at('fall');run(14.5)`);
      await shot(g, 'end_0');
      await g.evaluate(`G.story.truck.damage(999,[0,99,0]);run(4)`);
      for (const t of [0.1, 3, 5, 8]) await g.evaluate(`run(${t})`), await shot(g, `end_${t}`);
    })(),
]);
await b.close();
