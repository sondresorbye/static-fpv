// What is not flown: the title with its last lines, and the lines that are said. node cards.mjs <folder> <width> <height> <pictures a second> <seconds of the title>
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(new URL(import.meta.url).pathname), [D, W, H, FPS, LEN] = process.argv.slice(2).map((v, i) => (i ? +v : v)), STAND = H > W;
const js = (await build({ stdin: { contents: `import {letters,C} from './src/brand.js';window.letters=letters;window.C=C`, resolveDir: HERE + '/..' }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const b = await chromium.launch(), VW = STAND ? 1080 : 1920, VH = STAND ? 1920 : 1080, g = await (await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: W / VW })).newPage();
await g.setContent(`<style>*{margin:0}html,body{background:#050505;color:#e6e6e6;height:100%;overflow:hidden;font-family:Verdana,"DejaVu Sans",sans-serif}canvas{position:fixed;inset:0;width:100%;height:100%}
#end{position:fixed;left:0;right:0;top:${STAND ? 57 : 66}%;text-align:center;opacity:0}#end p{font-weight:700;font-size:${STAND ? 40 : 34}px;margin-bottom:18px}#end b{font:700 ${STAND ? 36 : 31}px Menlo,"DejaVu Sans Mono",monospace;color:#d2d2d2}
#say{position:fixed;left:6%;right:6%;bottom:${STAND ? 20 : 9}%;text-align:center;font-size:${STAND ? 42 : 34}px;line-height:1.35;display:none;text-shadow:0 0 3px #000,0 0 5px #000,2px 2px 0 #000}#say i{font-style:normal;color:#c0c0c0;font-weight:700;margin-right:.6em}</style>
<canvas id=c></canvas><div id=end><p>Play it in your browser</p><b>sondresorbye.github.io/static-fpv</b></div><div id=say></div>`);
await g.addScriptTag({ content: js });
// the same slide of the rows as the title in the opening (word() in src/story/intro.js), with a seed so that it is the same every time
await g.evaluate((share) => {
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), L = letters('STATIC'), c = document.getElementById('c'), d = devicePixelRatio, w = (c.width = Math.round(innerWidth * d)), h = (c.height = Math.round(innerHeight * d)), off = Object.assign(document.createElement('canvas'), { width: w, height: h }), o = off.getContext('2d'), g = c.getContext('2d'), k = (w * share) / L.w, top = h * 0.47 - 350 * k;
  o.translate((w - L.w * k) / 2, top); o.scale(k, k); o.fillStyle = C.snow; o.fill(new Path2D(L.d));
  window.word = (b) => {
    g.clearRect(0, 0, w, h);
    const r = 21 * k;
    for (let i = -1; i < 35; i++) {
      const y = top + i * r, u = (i * 21 - 392) / 168, z = u >= 0 && u < 1 ? 150 * (1 - u) ** 2.2 - 24 * Math.sin(u * Math.PI) : 0, q = b > 0.02 ? (rnd() - 0.5) * 900 * b * b + (rnd() < b * 0.4 ? (rnd() - 0.5) * 1800 * b : 0) : 0, a = z || b > 0.02 ? r * 0.17 : 0;
      if (rnd() > b * 0.5) g.drawImage(off, 0, y + a, w, r - 2 * a + (a ? 0 : 1), (z + q) * k, y + a, w, r - 2 * a + (a ? 0 : 1));
    }
  };
}, STAND ? 0.8 : 0.5);
fs.rmSync(D + '/title', { recursive: true, force: true });
fs.mkdirSync(D + '/title', { recursive: true });
for (let i = 0; i < Math.round(LEN * FPS); i++) {
  const t = i / FPS;
  await g.evaluate(([t, n]) => { word(Math.max(Math.exp(-t * 4.6), 0)); document.getElementById('end').style.opacity = Math.min(1, Math.max(0, (t - n) / 0.25)); }, [t, LEN > 3.5 ? 1.2 : 0.6]);
  await g.screenshot({ path: `${D}/title/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 96 });
}
await g.addStyleTag({ content: 'html,body{background:transparent}canvas,#end{display:none}#say{display:block}' });
const V = JSON.parse(fs.readFileSync(HERE + '/cut.json', 'utf8'))[STAND ? 'standvoice' : 'voice'] || [];
for (const [i, v] of V.entries()) {
  await g.evaluate((v) => (document.getElementById('say').innerHTML = `<i>${v.who}</i>${v.say}`), v);
  await g.screenshot({ path: `${D}/say${i}.png`, omitBackground: true });
}
await b.close();
