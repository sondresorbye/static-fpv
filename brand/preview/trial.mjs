// The real game in the new clothes, without touching a file in src/: swaps the style sheet, drops the CSS strings in campaign.js and
// service.js and puts lettering on the headings. For looking at the kit before it is wired in, and of no use afterwards.
//   node brand/preview/trial.mjs [folder]    writes <folder>/trial.html, default /tmp/static-trial
import { build } from 'esbuild';
import fs from 'fs';
import { logo } from '../../src/brand.js';
const out = process.argv[2] || '/tmp/static-trial';
const strip = {
  name: 'strip',
  setup(b) {
    b.onLoad({ filter: /src\/(campaign|service)\.js$/ }, (a) => {
      const s = fs.readFileSync(a.path, 'utf8'),
        t = s.replace(/\bCSS = `[^`]*`/, "CSS = ''");
      if (s === t) console.warn('no CSS string found in ' + a.path);
      return { contents: t };
    });
  },
};
const r = await build({
  stdin: {
    resolveDir: 'src',
    contents: `import './main.js';
import { setHead, liveLogo, favicon } from './brand.js';
document.head.append(Object.assign(document.createElement('link'), { rel: 'icon', href: favicon() }));
const HEADS = 'h2:not(#w-t), #camp .now b, #h-place b';
const dress = () => { for (const e of document.querySelectorAll(HEADS)) if (!e.querySelector('.hl') && e.textContent.trim()) { delete e.dataset.hl; setHead(e, e.textContent.trim()); } };
new MutationObserver(dress).observe(document.body, { childList: true, subtree: true });
dress();
const h = document.querySelector('#menu h1');
h.innerHTML = '<canvas class="logo"></canvas>';
document.querySelector('#w-t').dataset.plain = 1;
window.LOGO = liveLogo(h.firstChild);`,
  },
  bundle: true, minify: true, write: false, format: 'iife', target: 'chrome110', plugins: [strip],
});
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(
  out + '/trial.html',
  fs
    .readFileSync('src/index.html', 'utf8')
    .replace(/<style>[\s\S]*?<\/style>/, () => '<style>' + fs.readFileSync('src/brand.css', 'utf8') + '</style>')
    .replace('<b>{{TITLE}}</b>', logo())
    .replaceAll('{{TITLE}}', 'Static')
    .replace('<!--VOICE-->', '')
    .replace('/*BUNDLE*/', () => r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')),
);
console.log(out + '/trial.html');
