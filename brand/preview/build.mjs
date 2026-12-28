// Builds brand/preview/static.html, one file with everything in it: the kit as it is in src/brand.js and src/brand.css.
//   node brand/preview/build.mjs
import { build } from 'esbuild';
import { execFileSync } from 'child_process';
import fs from 'fs';
process.chdir(new URL('../..', import.meta.url).pathname);
const r = await build({
  stdin: {
    resolveDir: 'src',
    contents: `import { logo, symbol, headline, dress, favicon, liveLogo, signalCurve } from './brand.js';
const $ = (s) => document.querySelector(s), put = (s, h) => ($(s).innerHTML = h), many = (l) => l.map((t) => '<div>' + headline(t) + '</div>').join('');
const M = ['Last Light', 'Daybreak', 'Under the Canopy', 'Block 9', 'The Bridge', 'The Front Line'], O = ['Free Flight', 'Ruin Run', 'The Forest', 'The Ruins', 'The Convoy', 'The Line Held', 'Workshop', 'Service record', 'Settings', 'Keys', 'Pause'];
dress(); put('#n1', many(M)); put('#n2', many(O)); put('#n3', many(M)); put('#n4', many(['ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', '0123456789', '.,:!?\\'"-+/()', 'Quiz, jinx & "vex": 5/7!']));
put('#sym', symbol(150)); for (const e of document.querySelectorAll('.lg')) e.innerHTML = logo();
put('#icons', '<div class="bar">' + symbol(32) + '32 px</div><div class="bar">' + symbol(16) + '16 px</div><div class="tab">' + symbol(16) + 'Static</div><div class="tab d">' + symbol(16) + 'Static</div>');
put('#curve', signalCurve([.88,.86,.9,.82,.87,.72,.77,.52,.78,.84,.79,.86,.66,.71,.48,.6,.33,.4,.13,.19], { lost: true }));
put('#hz', [...Array(9)].map((_, i) => '<circle cx="' + (52 + i * 7) + '" cy="' + (50 - i * .9) + '" r=".95"/>').join(''));
document.head.append(Object.assign(document.createElement('link'), { rel: 'icon', href: favicon() }));
const CH = [5658, 5695, 5732, 5769, 5806, 5843, 5880, 5917];
window.LIVE = liveLogo($('#live'), { slip: (b) => { $('#mhz').textContent = b ? CH[(performance.now() / 90 | 0) % 8] : 5843; $('#lq').textContent = String(Math.round(98 - b * 80)).padStart(2, '0'); } });
window.REST = liveLogo($('#rest'));`,
  },
  bundle: true, minify: true, write: false, format: 'iife', target: 'chrome110',
});
const img = (n) => {
  const f = `brand/src/img/${n}.jpg`; // the pictures from the brand page
  const b = fs.existsSync(f) ? fs.readFileSync(f) : execFileSync('git', ['show', 'main:' + f], { maxBuffer: 1e7 });
  return 'data:image/jpeg;base64,' + b.toString('base64');
};
const h = fs
  .readFileSync('brand/preview/static.src.html', 'utf8')
  .replace('/*CSS*/', () => fs.readFileSync('src/brand.css', 'utf8'))
  .replace('/*JS*/', () => r.outputFiles[0].text)
  .replace(/%(A\w)%/g, (_, n) => img(n));
fs.writeFileSync('brand/preview/static.html', h);
const css = await build({ entryPoints: ['src/brand.css'], minify: true, write: false });
console.log(`brand/preview/static.html ${(h.length / 1024) | 0} kB. In the game: brand.css ${(css.outputFiles[0].text.length / 1024).toFixed(1)} kB minified`);
