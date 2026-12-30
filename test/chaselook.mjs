// Pictures of the way home in Last Light, on one sheet. node test/chaselook.mjs out.jpg part skill seed t1 t2 t3 ... (seconds from the start of the part)
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(new URL('..', import.meta.url).pathname),
  [out, part, skill, seed, ...ts] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
  g = await (await b.newContext({ viewport: process.env.BIG ? { width: 1600, height: 900 } : { width: 960, height: 540 } })).newPage();
g.setDefaultTimeout(280000);
g.on('pageerror', (e) => console.log('ERR', e.message));
g.on('console', (m) => m.type() === 'error' && console.log('ERR', m.text()));
await g.goto('file://' + (process.env.DIST || ROOT + '/dist') + '/static.html#test');
await g.waitForFunction('window.ready');
await g.evaluate('G.snd.start=()=>{};' + (process.env.BIG ? '' : 'G.post.rt.samples=0;G.post.rt.dispose();') + '0');
await g.evaluate(fs.readFileSync(ROOT + '/test/chasepilot.js', 'utf8'));
if (process.env.NIGHT) await g.evaluate(fs.readFileSync(ROOT + '/test/nightpilot.js', 'utf8')); // The Night Drive instead
await g.evaluate(([part, skill, seed]) => {
  const night = !!window.chaseMind;
  chasePilot(skill, seed);
  G.camp.mem.d.facts.intro = 1; // the opening has been seen
  G.camp.from = night ? { id: 'nightdrive', beat: part, m: { harm: 0 } } : part === 'jordet' ? null : { id: 'tur', beat: part, m: { krok: 0, harm: 1, barn: 0, fled: 0, down: 0 } };
  G.start(night ? 'nightdrive' : 'tur');
  window.pic = () => (G.world.update(1 / 30, G.cam.position), G.fx.update(1 / 30, G.cam.position), G.draw(1 / 30), ui.tick(1 / 30));
}, [part, skill, +seed]);
const F = [];
let t = 0;
for (const w of ts.map(Number)) {
  await g.evaluate((n) => {
    for (let i = 0; i < n; i++) {
      chaseStep();
      if (i % 2) G.fx.update(1 / 30, G.cam.position);
    }
    pic();
    pic();
  }, Math.round((w - t) * 60));
  t = w;
  const f = `${out}.${F.length}.jpg`;
  await g.screenshot({ path: f, type: 'jpeg', quality: 90 });
  F.push(f);
}
console.log(await g.evaluate('G.story.log.map(l=>l[0].toFixed(1)+" "+l[2]).join(" | ")+" tris "+G.r?.info?.render?.triangles'));
await b.close();
const c = F.length > 4 ? 3 : 2;
execFileSync('montage', [...F, '-tile', c + 'x', '-geometry', '+4+4', out]);
if (!process.env.BIG) for (const f of F) fs.unlinkSync(f); // BIG=1: large, with smooth edges, and every picture is kept
