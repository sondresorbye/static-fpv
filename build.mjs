import { build, transform } from 'esbuild';
import fs from 'fs';
import { logo, favicon } from './src/brand.js';
import { TITLE, SLUG } from './src/title.js';
import { LINES as RADIO } from './src/lines.js';
import { SHOUTS } from './src/sound/shouts.js';
import { seconds } from './voice/length.mjs';
import { version } from './version.mjs';
import { steady, names, options } from './steady.mjs';
import { GROUPS, groupOf } from './src/blocks.js';
import { CARDS } from './src/cards.js';
const LINES = { ...RADIO, ...SHOUTS }; // everything that can be recorded
const v = version();
// the pictures on the cards come after the game, see src/blocks.js
const apart = { name: 'apart', setup: (b) => b.onLoad({ filter: /src[\\/]cards\.js$/ }, () => ({ contents: 'export const CARDS = {};' })) };
const r = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: !process.env.PLAIN, // PLAIN=1: the names of the functions stay, for test/cost.py prof
  write: false,
  format: 'iife',
  target: 'chrome110',
  legalComments: 'none',
  plugins: [steady, apart],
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
const block = (type, k, id, text, more = '') => `<script type="text/${type}" data-${k}="${id}"${more}>${text}</script>`;
let kept = 0; // bytes of recordings whose line nobody says now (unused in lines.js)
const clips = files.map((f) => {
  const id = f.replace(/\.\w+$/, ''),
    b = fs.readFileSync(dir + '/' + f),
    d = seconds(b);
  if (!LINES[id]) unused.push(id); // the line is gone from the game. The recording stays in voice/, but not in the page
  if (LINES[id] && LINES[id].unused) kept += b.length;
  if (!LINES[id] || LINES[id].unused || !d) return null;
  size += b.length;
  sec += d;
  return [groupOf(id), block('voice', 'v', id, b.toString('base64'), ` data-d="${d.toFixed(2)}"`)];
}).filter(Boolean);
// the music, from music/: the menu, and the parts of the opening
const music = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.ogg')).map((f) => [f.slice(0, -4), fs.readFileSync(`${d}/${f}`)]) : []),
  tunes = [music('music'), music('music/intro')],
  song = ([id, b]) => block('music', 'm', id, b.toString('base64'));
// Everything that is not the game, in the order it is wanted. Count: how many blocks there are up to the end of each group
const groups = [
  ['music', tunes[0].map(song)],
  ['cards', Object.entries(CARDS).map(([id, p]) => block('card', 'c', id, p))],
  ...GROUPS.map(([k], i) => [k, [...(i ? [] : tunes[1].map(song)), ...clips.filter((c) => c[0] === k).map((c) => c[1])]]),
];
// The opening film lies beside the page, not in it: opening.mp4 on the branch media/opening. No opening.json: the opening made in the game
const named = process.env.OPENING || 'src/story/opening.json',
  film = wanted(named);
// a film that is wrongly named must not hold back a repair of the game. test/publish.mjs fails on it
function wanted(f) {
  if (!fs.existsSync(f)) return null;
  try {
    const o = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (o.file === 'opening.mp4' && o.size > 0 && /^[0-9a-f]{64}$/.test(o.sha256)) return o;
  } catch {}
  console.log(`${f} is not right, so the page is built without the opening film. node film.mjs writes it`);
  return null;
}
let n = 0;
const count = groups.map(([k, l]) => `${k}:${(n += l.length)}`).join();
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
    .replace('/*COUNT*/', count)
    .replace('/*FILM*/0', () => (film ? JSON.stringify({ file: film.file, size: film.size, sha256: film.sha256, sec: +film.sec || 0, loud: film.loud }) : '0'))
    .replace('<!--BLOCKS-->', () => groups.map(([k, l]) => [...l, `<script>self.got&&got("${k}")</script>`].join('\n')).join('\n'))
    .replace('/*BUNDLE*/', () => js),
);
console.log(`${out}/${SLUG}.html: ${v}, ${(js.length / 1024) | 0} kB code, ${clips.length} of ${Object.values(LINES).filter((l) => !l.unused).length} lines recorded (${sec.toFixed(0)} s, ${(size / 1024) | 0} kB), music ${(tunes.flat().reduce((n, t) => n + t[1].length, 0) / 1024) | 0} kB`);
if (kept) console.log(`${(kept / 1024) | 0} kB of recordings left out: nothing says those lines now`);
if (unused.length) console.log(`${unused.length} recordings without a line, left out: ${unused.join(' ')}`);
