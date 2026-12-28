// Packs assets/cards/*.jpg into src/cards.js. Run by cards.py, or alone after a picture is swapped: node brand/tool/cards.mjs
import fs from 'fs';
const root = new URL('../../', import.meta.url),
  dir = new URL('assets/cards/', root),
  LIMIT = 450000,
  files = fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort(),
  rows = files.map((f) => `  ${f.slice(0, -4)}: 'data:image/jpeg;base64,${fs.readFileSync(new URL(f, dir)).toString('base64')}',\n`),
  size = rows.reduce((n, r) => n + r.length, 0);
if (size > LIMIT) throw new Error(`the pictures are ${size} characters, at most ${LIMIT}`);
fs.writeFileSync(new URL('src/cards.js', root), `// Made by brand/tool/cards.py, do not edit. The picture on each mission card, by mission id.\nexport const CARDS = {\n${rows.join('')}};\n`);
console.log(`src/cards.js: ${files.length} pictures, ${(size / 1000) | 0} kB`);
