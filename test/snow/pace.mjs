// What a picture of Whiteout costs to paint, in turns with another build. The card here is the processor, so only the ratio means anything.
//   OTHER=folder node test/snow/pace.mjs [hangar,works]     the places are those of look.mjs
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname);
const SETS = {
  storm: [
    ['storm', 1, [0, 2, 575], [0, 1.8, 540], 90],
    ['storm', 1, [2, 2.2, 518], [8, 2.2, 484], 90],
    ['storm', 1, [11, 2, 462], [19, 1.6, 428], 90],
    ['storm', 1, [18, 2, 405], [15, 1.4, 370], 90],
    ['storm', 1, [9, 2, 345], [1, 1.3, 312], 90],
    ['storm', 1, [-5, 2, 288], [-13, 1.5, 254], 90],
    ['storm', 1, [-13, 2, 190], [-14, 1.6, 150], 90],
    ['storm', 1, [-13, 2, 146], [-6, 2, 112], 90],
  ],
  fence: [
    ['fence', 1.5, [-7, 2, 72], [-5, 1.3, 40], 90],
    ['fence', 2.5, [-3, 2, 34], [3, 1.5, 7], 90],
    ['fence', 3, [4, 2, 2], [3, 1.5, -27], 90],
    ['fence', 3.5, [0, 2, -34], [-8, 1.5, -61], 90],
    ['fence', 4, [-10, 2, -66], [-11, 1.6, -94], 90],
    ['fence', 4.5, [-10.5, 2, -108], [-4, 1.4, -131], 90],
    ['fence', 2, [-45, 26, 70], [0, 0, -40], 80],
  ],
  hangar: [
    ['hangar', 0.5, [-5, 2, -160], [-7, 1.3, -190], 90],
    ['hangar', 2, [-5, 2, -200], [2, 1.5, -226], 90],
    ['hangar', 4, [2, 2, -232], [0, 2, -262], 90],
    ['hangar', 5, [0, 2, -265], [-3, 1.3, -285], 90],
    ['hangar', 5, [-2, 1.8, -291], [1, 1.2, -306], 90],
    ['hangar', 3, [26, 14, -200], [0, 3, -262], 80],
    ['hangar', 5, [4, 1.7, -325], [12, 1.7, -332], 80],
    ['hangar', 5, [-3, 2.2, -270], [-11, 3, -279], 90],
    ['hangar', 5, [6.5, 1.6, -300], [2, 1.4, -306], 90],
    ['hangar', 5, [18, 2, -312], [23, 1.2, -320], 90],
  ],
  works: [
    ['works', 0.5, [6, 1.8, -352], [6, 1.5, -372], 90],
    ['works', 1, [6, 1.6, -374], [4, 1.4, -385], 90],
    ['works', 1, [2, 2.2, -388], [1, 2.3, -397], 90],
    ['works', 5, [0, 1.8, -400], [-1, 1.5, -408], 90],
    ['works', 1, [-3, 1.6, -412], [-4, 1.4, -420], 90],
    ['works', 1, [3.6, 1.6, -457], [3.4, 1.4, -466], 90],
  ],
};
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
  med = (l) => l.sort((a, b) => a - b)[l.length >> 1];
const open = async (dir) => {
  const g = await b.newPage({ viewport: { width: 640, height: 360 } });
  g.setDefaultTimeout(280000);
  await g.addInitScript(`localStorage.setItem('frontlinje.set',JSON.stringify({quality:'${process.env.Q || 'med'}'}))`);
  await g.goto('file://' + dir + '/static.html#test');
  await g.waitForFunction('window.ready');
  return g;
};
const P = [await open(process.env.OTHER), await open(process.env.DIST || ROOT + '/dist')];
for (const name of (process.argv[2] || 'hangar,works').split(','))
  for (const [i, [beat, sec, p, q, fov]] of SETS[name].entries()) {
    const T = [[], []];
    for (const g of P)
      await g.evaluate(([beat, sec, p, q, fov]) => {
        G.camp.from = { id: 'snow', beat, m: {} };
        G.start('snow');
        if (G.story.film) G.story.film.end();
        G.story.due = G.story.film = G.story.view = null;
        for (let i = 0; i < sec * 60; i++) {
          if (beat === 'works') (G.q.p = [...p]), (G.q.v = [0, 0, -8]);
          G.ops.launch.air = 9;
          G.fly(1 / 60);
        }
        G.camera = () => {
          const C = G.cam;
          C.position.set(...p);
          C.up.set(0, 1, 0);
          C.lookAt(...q);
          C.fov = fov;
          C.updateProjectionMatrix();
          C.updateMatrixWorld();
        };
        G.camera(0), G.fly(1 / 60), G.world.update(1 / 30, G.cam.position), G.camera(0), G.draw(1 / 30);
      }, [beat, sec, p, q, fov]);
    for (let n = 0; n < 4; n++)
      for (const k of n % 2 ? [1, 0] : [0, 1])
        T[k].push(...(await P[k].evaluate(() => {
          const gl = G.r.getContext(),
            px = new Uint8Array(4),
            out = [];
          for (let i = 0; i < 3; i++) {
            const t = performance.now();
            G.draw(1 / 60);
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            if (i) out.push(performance.now() - t);
          }
          return out;
        })));
    const [a, c] = T.map(med);
    console.log(name, i, 'other', a.toFixed(0), 'ms  this', c.toFixed(0), 'ms ', ((c / a - 1) * 100).toFixed(1) + ' %');
  }
await b.close();
