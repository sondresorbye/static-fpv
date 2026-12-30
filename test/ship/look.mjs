// Pictures of the sea and the ship from fixed places. node test/ship/look.mjs out x,y,z,tx,ty,tz[,seconds] ...   y over the middle of the water
// PART=fast starts in that part. REL=own (or ship, fastB) reads the places in the frame of that hull
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , out, ...shots] = process.argv,
  ROOT = new URL('../..', import.meta.url).pathname;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const g = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
g.on('pageerror', (e) => console.log('ERR', e.message, (e.stack || '').split('\n')[1]));
g.on('console', (e) => e.type() === 'error' && console.log('LOG', e.text().slice(0, 900)));
await g.goto('file://' + (process.env.DIST || ROOT + 'dist') + '/static.html#test');
await g.waitForFunction('window.ready');
await g.evaluate(([p, r]) => ((window.REL = r), p && (G.camp.from = { id: 'ship', beat: p, m: {} }), G.start('ship'), 0), [process.env.PART, process.env.REL]);
fs.mkdirSync(out, { recursive: true });
let i = 0;
for (const s of shots) {
  const q = s.split(',').map(Number);
  const r = await g.evaluate((q) => {
    const S = G.story,
      see = () => {
        if (REL) {
          const H = S[REL];
          G.cam.position.set(...H.world(q[0], q[1], q[2]));
          G.cam.lookAt(...H.world(q[3], q[4], q[5]));
          G.cam.updateMatrixWorld(true);
          return;
        }
        G.cam.position.set(q[0], (q[7] ? S.ship.o.position.y : 80) + q[1], q[2]);
        G.cam.lookAt(q[3], 80 + q[4], q[5]);
        G.cam.updateMatrixWorld(true);
      };
    for (let i = 0; i < 60 * (q[6] || 2); i++) {
      see();
      S.def.tick(S, 1 / 60);
      for (const m of S.stage.moves) m(1 / 60);
      S.sky.update(1 / 60);
      G.fx.update(1 / 60, G.cam.position);
    }
    G.sceneTime = 1;
    G.world.update(1 / 30, G.cam.position);
    see();
    S.sea.look();
    G.draw(1 / 30);
    see();
    G.units.soldiers.draw(G.cam);
    G.draw(1 / 30);
    return [G.r.info.render.calls, G.r.info.render.triangles, S.sea.h(q[0], q[2]) - 80, (S.ship.roll * 57.3).toFixed(1)];
  }, q);
  await g.screenshot({ path: `${out}/${String(i++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 90 });
  console.log(s, r.join(' '));
}
await b.close();
