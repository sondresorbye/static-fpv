// Pictures of Whiteout from chosen places. node test/snow/look.mjs name [beat sec "x,y,z" "x,y,z" [t|m] fov] ...   sets are in SETS. Out: /tmp/snow, or OUT=folder/. DIST=folder: another build. CLEAN=1: without the marks and the text
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname),
  OUT = process.env.OUT || '/tmp/snow/',
  DIST = process.env.DIST || ROOT + '/dist';
fs.mkdirSync(OUT, { recursive: true });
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
    ['works', 1, [2.4, 1.7, -478], [2.2, 1.3, -486], 80],
    ['works', 1, [-3.4, 1.9, -376.5], [-6.5, 1, -379], 80],
  ],
};
const [name = 'storm', pick] = process.argv.slice(2),
  list = SETS[name].filter((_, i) => !pick || pick.split(',').includes(String(i)));
const file = fs.readdirSync(DIST).find((f) => f.endsWith('.html')),
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
  g = await b.newPage({ viewport: { width: 960, height: 540 } });
g.setDefaultTimeout(280000);
g.on('pageerror', (e) => console.log('ERR', e.message));
g.on('console', (m) => /error/i.test(m.type()) && console.log(m.text().slice(0, 300)));
await g.goto('file://' + DIST + '/' + file + '#test');
await g.waitForFunction('window.ready');
let last = '';
for (const [i, [beat, sec, p, q, fov]] of list.entries()) {
  const r = await g.evaluate(
    ([beat, sec, p, q, fov, same]) => {
      if (!same) {
        G.camp.from = { id: 'snow', beat, m: {} };
        G.start('snow');
        G.set.mode = 'acro';
        if (G.story.film) G.story.film.end();
        G.story.due = null;
        G.story.film = G.story.view = null;
        for (let i = 0; i < sec * 60; i++) {
          if (beat === 'works') (G.q.p = [p[0], p[1], p[2]]), (G.q.v = [0, 0, -8]);
          if (window.step2) step2();
          G.input.poll();
          G.ops.launch.air = 9;
          G.fly(1 / 60);
        }
        window.cam0 ||= G.camera;
      }
      const a = p,
        c = q;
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
        G.camera(0);
        G.fly(1 / 60);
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
    [beat, sec, p, q, fov, last === beat + sec],
  );
  last = beat + sec;
  await g.screenshot({ path: `${OUT}${name}${pick ? pick.split(',')[i] : i}.png` });
  console.log(name, i, JSON.stringify(r));
}
await b.close();
