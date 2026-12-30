import { build, transform } from 'esbuild';
import fs from 'fs';
import { logo, favicon } from './src/brand.js';
import { TITLE, SLUG } from './src/title.js';
import { LINES as RADIO } from './src/lines.js';
import { SHOUTS } from './src/sound/shouts.js';
import { seconds } from './voice/length.mjs';
import { version } from './version.mjs';
import { steady, names, options } from './steady.mjs';
const LINES = { ...RADIO, ...SHOUTS }; // everything that can be recorded
const v = version();
const r = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: !process.env.PLAIN, // PLAIN=1: the names of the functions stay, for test/cost.py prof
  write: false,
  format: 'iife',
  target: 'chrome110',
  legalComments: 'none',
  plugins: [steady],
  ...options,
});
const js = names(r.outputFiles[0].text).replace(/<\/script/gi, '<\\/script');
const css = (await transform(fs.readFileSync('src/brand.css', 'utf8'), { loader: 'css', minify: true, target: 'chrome110' })).code;
// the recorded lines, from voice/ or from another folder: VOICE=/tmp/clips node build.mjs
const dir = process.env.VOICE || 'voice',
  files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(mp3|ogg|wav)$/.test(f)).sort() : [];
let size = 0,
  sec = 0;
const unused = [];
let kept = 0; // bytes of recordings whose line nobody says now (unused in lines.js)
const clips = files.map((f) => {
  const id = f.replace(/\.\w+$/, ''),
    b = fs.readFileSync(dir + '/' + f),
    d = seconds(b);
  if (!LINES[id]) unused.push(id); // the line is gone from the game. The recording stays in voice/, but not in the page
  if (LINES[id] && LINES[id].unused) kept += b.length;
  if (!LINES[id] || LINES[id].unused || !d) return '';
  size += b.length;
  sec += d;
  return `<script type="text/voice" data-v="${id}" data-d="${d.toFixed(2)}">${b.toString('base64')}</script>`;
});
// the music, from music/: the menu, and the parts of the opening
const tunes = ['music', 'music/intro'].flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.ogg')).map((f) => [f.slice(0, -4), fs.readFileSync(`${d}/${f}`)]) : []));
const out = process.env.OUT || 'dist';
fs.mkdirSync(out, { recursive: true });
if (out === 'dist') for (const f of fs.readdirSync(out)) if (f.endsWith('.html')) fs.rmSync(`${out}/${f}`); // the name follows the title
fs.writeFileSync(
  `${out}/${SLUG}.html`,
  fs
    .readFileSync('src/index.html', 'utf8')
    .replaceAll('{{TITLE}}', TITLE)
    .replace('{{VERSION}}', v)
    .replace('{{ICON}}', favicon)
    .replace('{{LOGO}}', () => logo({ title: TITLE }))
    .replace('/*CSS*/', () => css)
    .replace('<!--VOICE-->', () => [...clips, ...tunes.map(([id, b]) => `<script type="text/music" data-m="${id}">${b.toString('base64')}</script>`)].join('\n'))
    .replace('/*BUNDLE*/', () => js),
);
console.log(`${out}/${SLUG}.html: ${v}, ${(js.length / 1024) | 0} kB code, ${clips.filter(Boolean).length} of ${Object.values(LINES).filter((l) => !l.unused).length} lines recorded (${sec.toFixed(0)} s, ${(size / 1024) | 0} kB), music ${(tunes.reduce((n, t) => n + t[1].length, 0) / 1024) | 0} kB`);
if (kept) console.log(`${(kept / 1024) | 0} kB of recordings left out: nothing says those lines now`);
if (unused.length) console.log(`${unused.length} recordings without a line, left out: ${unused.join(' ')}`);
