// Pictures of what is shown after each deed: the target is destroyed at once, then one picture every so often.
// node test/snow/scenes.mjs part sec every      Goes to /tmp/snow/scene-<part>-<n>.png
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright'),
  ROOT = new URL('../..', import.meta.url).pathname,
  [part, sec, every] = process.argv.slice(2),
  T = { storm: 'radar', fence: 'gen', hangar: 'fuel', works: 'store' }[part];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
  g = await b.newPage({ viewport: { width: 960, height: 540 } });
g.on('pageerror', (e) => console.log('ERR', e.message));
g.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 400)));
await g.goto('file://' + ROOT + 'dist/' + fs.readdirSync(ROOT + 'dist').find((f) => f.endsWith('.html')) + '#test');
await g.waitForFunction('window.ready');
await g.evaluate(
  ([part, T]) => {
    G.camp.from = { id: 'snow', beat: part, m: {} };
    G.start('snow');
    for (let i = 0; i < 110; i++) G.fly(1 / 60);
    const t = G.story[T];
    G.q.p = [t.x, t.y + 0.3, t.z];
    G.q.v = [0, 0, -12];
    G.lose('crash');
  },
  [part, T],
);
for (let i = 0; i * every < sec; i++) {
  const s = await g.evaluate((n) => {
    for (let k = 0; k < n && G.state === 'fly'; k++) (G.fly(1 / 60), k % 2 || (G.world.update(1 / 30, G.cam.position), G.fx.update(1 / 30, G.cam.position), ui.tick(1 / 30)));
    G.draw(1 / 30);
    ui.tick(1 / 30);
    return [G.state, G.story && G.story.beat.id, G.t.toFixed(1), G.r.info.render.calls].join(' ');
  }, every * 60);
  console.log(i, s);
  await g.screenshot({ path: `${process.env.OUT || '/tmp/snow/'}scene-${part}-${String(i).padStart(2, '0')}.png` });
}
await b.close();
