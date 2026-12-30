// Has a change of The Front Line changed any other mission? The same picture from two builds, dot by dot. The Front Line is played first in the same
// page, so that what it leaves behind would show. Smoke and the first seconds of the light then differ a little in any case: a puff looks as its place
// in the row of puffs says, and the lens comes from another light. ALONE=1 leaves The Front Line out, and then every dot must be the same.
//   OTHER=folder node test/frontothers.mjs [missions]     OUT=folder: keep the pictures that differ
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright'),
  ROOT = path.resolve(new URL('..', import.meta.url).pathname),
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async (dir) => {
  const g = await b.newPage({ viewport: { width: 480, height: 270 } });
  g.setDefaultTimeout(280000);
  g.on('pageerror', (e) => console.log('ERR', e.message));
  await g.addInitScript(fs.readFileSync(ROOT + '/test/sim/clock.js', 'utf8') + ';simSeed(5);');
  await g.goto('file://' + dir + '/static.html#test');
  await g.waitForFunction('window.ready');
  await g.evaluate('simWatch(G);G.snd.start=()=>{};0');
  return g;
};
const shot = (g, id, sec) =>
  g.evaluate(
    ([id, sec]) => {
      simSeed(7);
      G.camp.from = null;
      G.camp.mem.d.at = null;
      G.start(id);
      const out = [],
        cv = document.createElement('canvas'),
        x = cv.getContext('2d', { willReadFrequently: true });
      for (let i = 1; i <= sec * 60; i++) {
        if (G.story?.film && i > 60) G.story.film.end?.();
        G.ops.launch.hold = null;
        G.fly(1 / 60);
        if (i % 2) G.camera(1 / 60), G.world.update(1 / 30, G.cam.position), G.fx.update(1 / 30, G.cam.position);
        if (i % (sec * 20) === 0) {
          G.state = 'fly';
          G.draw(1 / 60);
          cv.width = 480;
          cv.height = 270;
          x.drawImage(G.r.domElement, 0, 0, 480, 270);
          out.push(Array.from(x.getImageData(0, 0, 480, 270).data));
        }
      }
      return out;
    },
    [id, sec],
  );
const p0 = await open(process.env.OTHER),
  ids = process.argv.slice(2).length ? process.argv.slice(2) : (await p0.evaluate('G.camp.order')).filter((i) => i !== 'front');
await p0.close();
let bad = 0;
const todo = ids.slice();
await Promise.all(
  [0, 1].map(async () => {
    const P = [await open(process.env.OTHER), await open(process.env.DIST || ROOT + '/dist')];
    if (!process.env.ALONE) for (const g of P) await shot(g, 'front', 3);
    for (let id; (id = todo.shift()); ) {
      const [A, B] = await Promise.all(P.map((g) => shot(g, id, 6)));
      let most = 0,
        n = 0,
        lum = 0;
      A.forEach((a, k) => a.forEach((v, i) => ((n += Math.abs(v - B[k][i]) > 2), (most = Math.max(most, Math.abs(v - B[k][i]))), (lum += v))));
      if (n && process.env.OUT) fs.writeFileSync(process.env.OUT + '/' + id + '.json', JSON.stringify([A, B]));
      bad += n > 0;
      console.log((n ? 'FAIL ' : 'OK   ') + id.padEnd(10), A.length + ' pictures,', n + ' numbers differ, at most ' + most + ', mean light ' + (lum / A.length / A[0].length).toFixed(0));
    }
  }),
);
await b.close();
process.exit(bad ? 1 : 0);
