// Pictures of High Rise from chosen places. node test/tower/look.mjs name [beat sec "x,y,z" "x,y,z" [t|m] fov] ...   sets are in SETS. Out: /tmp/tower
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname),
  OUT = '/tmp/tower/';
fs.mkdirSync(OUT, { recursive: true });
const Y = 91.2,
  SETS = {
    site: [
      ['drop', 2, [-60, 50, 110], [0, 45, 0], 't', 70],
      ['drop', 2, [5, 3, 70], [0, 40, 0], 't', 75],
      ['drop', 2, [70, 110, 70], [0, 40, 10], 't', 60],
      ['drop', 2, [7, Y + 1.7, 11], [7, 0, 50], 't', 90],
      ['drop', 2, [7, 50, 25], [6, 0, 46], 't', 90],
    ],
    floors: [
      ['floors', 2, [7.2, Y + 1.8, 10.6], [-12, Y + 1, 9.6], 't', 90],
      ['floors', 2, [-11, Y + 2, -10], [6, Y + 1, -10], 't', 90],
      ['floors', 2, [8, Y + 1.6, 4], [10, Y + 5, -6], 't', 90],
      ['floors', 2, [-4, Y + 2.6, 12], [11.5, Y + 0.6, 5], 't', 80],
      ['floors', 2, [-25, Y + 9, 24], [0, Y, 4], 't', 70],
    ],
    way: [
      ['fall', 1.2, [9, Y + 1.8, -9.6], [-9, Y + 1.4, -9], 't', 95],
      ['fall', 1.2, [-8.4, Y + 1.8, -9], [-9.2, Y + 1.6, 12], 't', 95],
      ['fall', 5, [-9.2, Y + 1.9, -1], [-10, Y + 1.6, 12], 't', 95],
      ['fall', 5, [-8.2, Y + 1.9, 1.6], [-20, Y + 1.5, 3], 't', 95],
      ['fall', 5, [-7, Y + 1.9, 0], [-6, Y + 1.4, -12], 't', 95],
      ['fall', 6.9, [-7.4, Y + 1.9, -2], [-11, Y + 1.7, 8], 't', 95, 1],
      ['fall', 7.3, [-7.4, Y + 1.9, -2], [-12, Y + 1.7, 5], 't', 95, 1],
      ['fall', 9.5, [-26, Y - 12, 34], [-6, 60, 6], 't', 90],
    ],
    shaft: [
      ['drop', 2, [0, Y + 1.7, -10.8], [0, Y + 0.6, 0], 't', 95],
      ['drop', 2, [0, Y + 0.5, -3], [0, 0, 6], 't', 100],
      ['drop', 2, [0.5, 74, 2], [0, 0, 7], 't', 100],
      ['drop', 2, [0, 50, 4], [0, 0, 10], 't', 100],
      ['drop', 2, [0, 26, 7], [0, 2, 30], 't', 100],
      ['drop', 2, [0, 8, 5], [0, 3, 40], 't', 95],
      ['drop', 2, [16, 9, 46], [0, 6, 14], 't', 80],
    ],
    city: [
      ['drop', 2, [-60, 50, 110], [0, 45, 0], 't', 70],
      ['drop', 2, [90, 120, 130], [0, 30, 0], 't', 65],
      ['drop', 2, [7, 92.9, 11], [7, 0, 40], 't', 90],
      ['drop', 2, [9, 70, 17.5], [6, 0, 21], 't', 90],
      ['drop', 2, [-30, 4, 46], [30, 14, 40], 't', 80],
      ['drop', 2, [-12, 93, 7], [-58, 91, 3], 't', 60],
    ],
    market: [
      ['loop', 2, [0, 1.75, -39], [0, 2, 0], 'm', 90],
      ['loop', 2, [0, 1.8, -9], [0, 9, 2], 'm', 90],
      ['loop', 2, [28, 26, 14], [0, 8, -12], 'm', 60],
      ['loop', 2, [0, 16.5, -6.7], [0, 8, -13.5], 'm', 90],
      ['loop', 2, [0, 7, -9.5], [2, 6, -23], 'm', 90],
      ['loop', 2, [-4.9, 6.2, -25.4], [2.6, 5, -31.4], 'm', 90],
    ],
  };
const [name = 'site', pick] = process.argv.slice(2),
  list = SETS[name].filter((_, i) => !pick || pick.split(',').includes(String(i)));
const file = fs.readdirSync(ROOT + '/dist').find((f) => f.endsWith('.html')),
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
  g = await b.newPage({ viewport: { width: 960, height: 540 } });
g.setDefaultTimeout(280000);
g.on('pageerror', (e) => console.log('ERR', e.message));
g.on('console', (m) => /error/i.test(m.type()) && console.log(m.text().slice(0, 300)));
await g.goto('file://' + ROOT + '/dist/' + file + '#test');
await g.waitForFunction('window.ready');
let last = '';
for (const [i, [beat, sec, p, q, f, fov]] of list.entries()) {
  const r = await g.evaluate(
    ([beat, sec, p, q, f, fov, same]) => {
      if (!same) {
        G.camp.from = { id: 'tower', beat, m: { legs: 1 } };
        G.start('tower');
        G.set.mode = 'acro';
        if (G.story.film) G.story.film.end();
        G.story.due = null;
        G.story.film = G.story.view = null;
        for (let i = 0; i < sec * 60; i++) {
          if (window.step2) step2();
          G.input.poll();
          G.ops.launch.air = 9;
          G.fly(1 / 60);
        }
        window.cam0 ||= G.camera;
      }
      const S = G.story,
        h = f === 'm' ? S.mk : S.h,
        a = h.w(...p),
        c = h.w(...q);
      G.camera = () => {
        const C = G.cam;
        C.position.set(...a);
        C.up.set(0, 1, 0);
        C.lookAt(...c);
        C.fov = fov;
        C.updateProjectionMatrix();
        C.updateMatrixWorld();
      };
      for (let i = 0; i < 3; i++) {
        G.world.update(1 / 30, G.cam.position);
        G.fx.update(1 / 30, G.cam.position);
        G.camera(0);
        G.draw(1 / 30);
      }
      G.r.info.autoReset = true;
      const o = { calls: 0, tri: 0 },
        sh = G.r.shadowMap.autoUpdate;
      G.r.shadowMap.autoUpdate = false;
      G.r.render(G.scene, G.cam);
      G.r.shadowMap.autoUpdate = sh;
      o.calls = G.r.info.render.calls;
      o.tri = G.r.info.render.triangles;
      G.draw(1 / 30);
      return o;
    },
    [beat, sec, p, q, f, fov, last === beat],
  );
  last = beat;
  await g.screenshot({ path: `${OUT}${name}${pick ? pick.split(',')[i] : i}.png` });
  console.log(name, i, JSON.stringify(r));
}
await b.close();
