// What a picture of The Front Line costs to paint, in turns with another build. The card here is the processor, so only the ratio means anything.
//   OTHER=folder node test/frontpace.mjs [part,part]     Q=low|med|high, VIEW=3: only that one
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright'),
  ROOT = path.resolve(new URL('..', import.meta.url).pathname),
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
  EYES = { attack: [[[22, 7, 440], [10, 2, 300]], [[-10, 4, 350], [20, 2, 250]], [[30, 34, 400], [10, 0, 270]]], dig: [[[-37, 9, 440], [-48, 1, 410]], [[20, 6, 400], [60, 2, 330]]], duel: [[[-118, 6, 392], [-150, 3, 335]], [[20, 5, 380], [60, 3, 330]]] },
  want = (process.argv[2] || 'attack,duel').split(',');
const open = async (dir) => {
  const g = await b.newPage({ viewport: { width: 640, height: 360 } });
  g.setDefaultTimeout(280000);
  await g.addInitScript('window.now0=performance.now.bind(performance);' + fs.readFileSync(ROOT + '/test/sim/clock.js', 'utf8') + `;simSeed(5);localStorage.setItem('frontlinje.set',JSON.stringify({quality:'${process.env.Q || 'med'}'}));`);
  await g.goto('file://' + dir + '/static.html#test');
  await g.waitForFunction('window.ready');
  await g.evaluate('simWatch(G);G.snd.start=()=>{};0');
  return g;
};
const P = [await open(process.env.OTHER), await open(process.env.DIST || ROOT + '/dist')];
const med = (l) => l.sort((a, b) => a - b)[l.length >> 1];
for (const beat of want) {
  for (const g of P)
    await g.evaluate((beat) => {
      simSeed(5);
      G.camp.from = { id: 'front', beat, m: {} };
      G.camp.mem.d.facts.over = 1;
      G.start('front');
      for (let i = 0; i < 22 * 60; i++) {
        G.q.p = [22, G.world.height(22, 470) + 30, 480];
        G.q.v = [0, 0, 0];
        G.q.vbat = 16;
        if (G.story.film && i > 60) G.story.film.end?.();
        G.ops.launch.air = 9;
        G.ops.launch.hold = null;
        G.fly(1 / 60);
        if (i % 2) G.world.update(1 / 30, G.cam.position), G.fx.update(1 / 30, G.cam.position);
      }
      window.cam0 ||= G.camera;
    }, beat);
  for (const [i, eye] of EYES[beat].entries()) {
    if (process.env.VIEW && +process.env.VIEW !== i + 1) continue;
    const T = [[], []];
    for (let n = 0; n < 5; n++)
      for (const k of n % 2 ? [1, 0] : [0, 1])
        T[k].push(
          ...(await P[k].evaluate((eye) => {
            G.camera = function (dt) {
              cam0.call(G, dt);
              G.obsOn = false;
              const [p, q] = eye;
              G.cam.position.set(p[0], G.world.height(p[0], p[2]) + p[1], p[2]);
              G.cam.up.set(0, 1, 0);
              G.cam.lookAt(q[0], G.world.height(q[0], q[2]) + q[1], q[2]);
              G.cam.updateMatrixWorld();
            };
            const gl = G.r.getContext(),
              px = new Uint8Array(4),
              out = [];
            for (let i = 0; i < 3; i++) {
              G.camera(1 / 60);
              G.world.update(1 / 60, G.cam.position);
              G.state = 'fly';
              G.lost = null;
              const t = now0();
              G.draw(1 / 60);
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
              if (i) out.push(now0() - t);
            }
            return out;
          }, eye)),
        );
    const [a, c] = T.map(med);
    console.log(beat, 'view', i + 1, 'other', a.toFixed(1), 'ms  this', c.toFixed(1), 'ms ', ((c / a - 1) * 100).toFixed(1) + ' %');
  }
}
await b.close();
