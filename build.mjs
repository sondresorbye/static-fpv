import { build, transform } from 'esbuild';
import fs from 'fs';
import { logo, favicon } from './src/brand.js';
import { TITLE, SLUG } from './src/title.js';
import { LINES } from './src/lines.js';
import { seconds } from './voice/length.mjs';
import { version } from './version.mjs';
const v = version();
const r = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: !process.env.PLAIN, // PLAIN=1: the names of the functions stay, for test/cost.py prof
  write: false,
  format: 'iife',
  target: 'chrome110',
  legalComments: 'none',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = (await transform(fs.readFileSync('src/brand.css', 'utf8'), { loader: 'css', minify: true, target: 'chrome110' })).code;
// the recorded lines, from voice/ or from another folder: VOICE=/tmp/clips node build.mjs
const dir = process.env.VOICE || 'voice',
  files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(mp3|ogg|wav)$/.test(f)).sort() : [];
let size = 0,
  sec = 0;
const unused = [];
const clips = files.map((f) => {
  const id = f.replace(/\.\w+$/, ''),
    b = fs.readFileSync(dir + '/' + f),
    d = seconds(b);
  if (!LINES[id]) unused.push(id); // the line is gone from the game. The recording stays in voice/, but not in the page
  if (!LINES[id] || !d) return '';
  size += b.length;
  sec += d;
  return `<script type="text/voice" data-v="${id}" data-d="${d.toFixed(2)}">${b.toString('base64')}</script>`;
});
// the music, from music/. Of the parts for the opening only those that INTRO in src/music.js uses
const film = [...fs.readFileSync('src/music.js', 'utf8').matchAll(/\{ id: '([\w-]+)', at:/g)].map((m) => m[1] + '.ogg');
const tunes = ['music', 'music/intro'].flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => (d === 'music' ? f.endsWith('.ogg') : film.includes(f))).map((f) => [f.slice(0, -4), fs.readFileSync(`${d}/${f}`)]) : []));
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
console.log(`${out}/${SLUG}.html: ${v}, ${(js.length / 1024) | 0} kB code, ${clips.filter(Boolean).length} of ${Object.keys(LINES).length} lines recorded (${sec.toFixed(0)} s, ${(size / 1024) | 0} kB), music ${(tunes.reduce((n, t) => n + t[1].length, 0) / 1024) | 0} kB`);
if (unused.length) console.log(`${unused.length} recordings without a line, left out: ${unused.join(' ')}`);
