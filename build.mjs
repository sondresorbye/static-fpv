import { build } from 'esbuild';
import fs from 'fs';
import { TITLE, SLUG } from './src/title.js';
import { LINES } from './src/lines.js';
import { seconds } from './voice/length.mjs';
const r = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: 'chrome110',
  legalComments: 'none',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
// the recorded lines, from voice/ or from another folder: VOICE=/tmp/clips node build.mjs
const dir = process.env.VOICE || 'voice',
  files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(mp3|ogg|wav)$/.test(f)).sort() : [];
let size = 0,
  sec = 0;
const clips = files.map((f) => {
  const id = f.replace(/\.\w+$/, ''),
    b = fs.readFileSync(dir + '/' + f),
    d = seconds(b);
  if (!LINES[id]) console.warn('no line with this name, left out: ' + f);
  if (!LINES[id] || !d) return '';
  size += b.length;
  sec += d;
  return `<script type="text/voice" data-v="${id}" data-d="${d.toFixed(2)}">${b.toString('base64')}</script>`;
});
fs.mkdirSync('dist', { recursive: true });
for (const f of fs.readdirSync('dist')) if (f.endsWith('.html')) fs.rmSync('dist/' + f); // the name follows the title
fs.writeFileSync(
  `dist/${SLUG}.html`,
  fs
    .readFileSync('src/index.html', 'utf8')
    .replaceAll('{{TITLE}}', TITLE)
    .replace('<!--VOICE-->', () => clips.join('\n'))
    .replace('/*BUNDLE*/', () => js),
);
console.log(`dist/${SLUG}.html: ${(js.length / 1024) | 0} kB code, ${clips.filter(Boolean).length} of ${Object.keys(LINES).length} lines recorded (${sec.toFixed(0)} s, ${(size / 1024) | 0} kB)`);
