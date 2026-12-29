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
      for (const k of ['floors', 'drop', 'loop', 'fall'].filter((k) => !process.env.ONLY || k === process.env.ONLY)) {
        await g.evaluate(`at('${k}');run(.5);G.story.show(G.story.def.clips['${k}'](G.story));0`);
        for (const t of [1.2, 1.8]) await g.evaluate(`run(${t})`), await shot(g, `clip_${k}_${t}`);
      }
    })(),
  on('fails') &&
    (async () => {
      const g = await open();
      for (const [beat, id] of [['drop', 'lift'], ['floors', 'pinned'], ['drop', 'tower'], ['loop', 'mines'], ['fall', 'road'], ['floors', 'own'], ['floors', 'empty']]) {
        await g.evaluate(`at('${beat}');run(3);G.story.def.lose(G.story,'${id}');0`);
        let i = 0;
        for (const t of [1, 1.6, 1.6]) await g.evaluate(`run(${t})`), await shot(g, `fail_${id}_${i++}`);
      }
    })(),
  // the truck gets there while nobody does anything about it
  on('road') &&
    (async () => {
      const g = await open();
      await g.evaluate(`at('fall');{let n=0;while(!G.story.failed&&n++<60*60){G.ops.launch.air=9;G.fly(1/60)}}0`);
      let i = 0;
      for (const t of [0.4, 0.6, 0.6, 1]) await g.evaluate(`run(${t})`), await shot(g, `road_${i++}`);
      console.log(await g.evaluate('G.story.failed&&G.story.failed.o.id'));
    })(),
  // a player in ANGLE presses Enter when he is told to
  on('enter') &&
    (async () => {
      const g = await open();
      for (const beat of ['drop', 'loop']) {
        await g.evaluate(`G.set.mode='angle';G.camp.from={id:'tower',beat:'${beat}',m:{legs:1}};G.start('tower');run(1.5);0`);
        const q = 'JSON.stringify([G.mode,G.set.mode,document.body.innerText.match(/[^\\n]*ACRO[^\\n]*/g)])';
        console.log(beat, 'before', await g.evaluate(q));
        await shot(g, `enter_${beat}`);
        await g.keyboard.press('Enter');
        await g.evaluate('run(.3)');
        console.log(beat, 'after', await g.evaluate(q));
      }
    })(),
  on('end') &&
    (async () => {
      let k = 0;
      const g = await open();
      // the pilot flies it, until the truck is hit
      const src = fs.readFileSync(ROOT + '/test/tower/pilot.mjs', 'utf8');
      await g.evaluate(`{const skill='clean',seed=3;${src.slice(src.indexOf('export const SKILL'), src.indexOf('export { step, st }')).replace('export ', '')};window.fly1=step}0`);
      await g.evaluate(`at('fall');for(let i=0;i<60*4.2;i++)fly1();0`);
      await shot(g, 'end_0');
      console.log(await g.evaluate(`{let n=0;while(G.story.ph!=='end'&&!G.story.failed&&n++<60*70)fly1();[G.story.ph,G.story.t,G.story.failed&&G.story.failed.o.id].join()}`));
      for (const t of [1, 1.2, 1.5, 1.5, 1.5, 3, 5, 8]) await g.evaluate(`for(let i=0;i<60*${t};i++)fly1();0`), await shot(g, `end_${++k}`);
      console.log(await g.evaluate('G.state'));
    })(),
]);
await b.close();
