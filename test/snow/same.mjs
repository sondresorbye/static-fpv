// Is Whiteout still the same place to fly in? Compares everything that stops a drone, and the height of the ground, with another build.
//   OTHER=folder node test/snow/same.mjs
import { createRequire } from 'module';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname),
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const read = async (dir) => {
  const g = await b.newPage({ viewport: { width: 320, height: 180 } });
  await g.goto('file://' + dir + '/static.html#test');
  await g.waitForFunction('window.ready', null, { timeout: 120000 });
  const r = await g.evaluate(() => {
    const out = {};
    for (const beat of ['storm', 'fence', 'hangar', 'works']) {
      G.camp.from = { id: 'snow', beat, m: {} };
      G.start('snow');
      const all = new Set();
      for (const l of G.world.solids.m.values()) for (const c of l) all.add(c);
      const num = (v) => JSON.stringify(v, (k, e) => (typeof e === 'number' ? Math.round(e * 1e4) / 1e4 : typeof e === 'function' || (e && e.isObject3D) ? undefined : e));
      out[beat] = [...all].map((c) => { try { return num(c); } catch { return num([c.x, c.y, c.z, c.w, c.h, c.d]); } }).sort();
      const h = [];
      for (let x = -40; x <= 40; x += 4) for (let z = 100; z >= -500; z -= 10) h.push(+G.world.height(x, z).toFixed(3));
      out[beat + ' ground'] = h.map(String);
    }
    return out;
  });
  await g.close();
  return r;
};
const [a, c] = [await read(process.env.OTHER), await read(ROOT + '/dist')];
let bad = 0;
for (const k in a) {
  const A = new Set(a[k]), C = new Set(c[k]), gone = a[k].filter((v) => !C.has(v)), extra = c[k].filter((v) => !A.has(v)),
    ok = JSON.stringify(a[k]) === JSON.stringify(c[k]);
  if (!ok) bad++, console.log('  gone', gone.length, gone.slice(0, 3), 'new', extra.length, extra.slice(0, 3));
  console.log(ok ? 'OK  ' : 'FAIL', k, a[k].length, 'against', c[k].length);
}
await b.close();
process.exit(bad ? 1 : 0);
