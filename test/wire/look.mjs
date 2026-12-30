// Pictures of The Long Wire from places one chooses, with the fiber lying through the places before it.
// node test/wire/look.mjs out/ name:x,y,z,yaw[,pitch][/x,y,z/x,y,z...] ...      y is above the ground, yaw 0 is north, degrees. After the slashes: where the fiber has been
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname),
  [out, ...want] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
  g = await (await b.newContext({ viewport: { width: 1120, height: 630 } })).newPage();
g.setDefaultTimeout(280000);
g.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 600)));
g.on('console', (m) => /GPU stall|GL Driver/.test(m.text()) || console.log('CON', m.text().slice(0, 900)));
await g.goto('file://' + ROOT + '/dist/static.html#test');
await g.waitForFunction('window.ready');
await g.evaluate(`G.start('${process.env.M || 'wiretest'}');G.ops.launch.ground();0`);
for (const w of want) {
  const [name, r] = w.split(':'),
    [at, ...on] = r.split('/').map((p) => p.split(',').map(Number));
  const s = await g.evaluate(
    ([a, on, o]) => {
      const h = (p) => [p[0], G.world.height(p[0], p[2]) + p[1], p[2]],
        q = G.q,
        p = h(a),
        y = a[3] / 57.3,
        t = (a[4] || 0) / 57.3 - G.tilt() / 57.3;
      if (on.length) G.fibre.lay(h(on[0]), ...on.slice(1).map(h), p);
      q.reset(p[0], p[1], p[2], y);
      q.q = [Math.cos(t / 2) * Math.cos(y / 2), Math.sin(t / 2) * Math.cos(y / 2), Math.cos(t / 2) * Math.sin(y / 2), -Math.sin(t / 2) * Math.sin(y / 2)];
      q.dead = false;
      G.lost = null;
      if (on.length) G.fibre.update(1 / 60);
      if (o !== null) G.fibre.strain = o;
      G.t += 1;
      for (let i = 0; i < 3; i++) {
        G.camera(0.01);
        G.world.update(1 / 30, G.cam.position);
        G.draw(0.3);
      }
      return JSON.stringify({ strain: G.fibre.strain, bends: G.fibre.bends.map((b) => [b.p.map((v) => +v.toFixed(1)).join(' '), Math.round(b.a)]), calls: G.r.info.render.calls });
    },
    [at, on, process.env.STRAIN ? +process.env.STRAIN : null],
  );
  await g.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 90 });
  console.log(name, s);
}
await b.close();
