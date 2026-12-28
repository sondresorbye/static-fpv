// node voice/csv.mjs         writes voice/lines.csv, one row for each line to record
// node voice/csv.mjs count   lines, characters and what is recorded, for each speaker
import fs from 'fs';
import { LINES, SPEAKERS } from '../src/lines.js';
const here = new URL('.', import.meta.url).pathname,
  done = new Set(fs.readdirSync(here).filter((f) => /\.(mp3|ogg|wav)$/.test(f)).map((f) => f.replace(/\.\w+$/, ''))),
  q = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
if (process.argv[2] === 'count') {
  const all = Object.values(LINES),
    row = (n, l) => console.log(n.padEnd(10), String(l.length).padStart(5), String(l.reduce((a, x) => a + (x.say || x.text).length, 0)).padStart(7), String(l.filter((x) => done.has(x.id)).length).padStart(9));
  console.log('speaker    lines   chars  recorded');
  for (const k in SPEAKERS) row(SPEAKERS[k].name, all.filter((l) => l.by === k));
  row('total', all);
} else {
  const rows = [['id', 'file', 'speaker', 'subtitle', 'spoken', 'spoken_with_tags', 'direction', 'context', 'characters']];
  // one speaker at a time, so that a whole part can be recorded in one go
  for (const k in SPEAKERS)
    for (const l of Object.values(LINES)) {
      if (l.by !== k) continue;
      const s = l.say || l.text;
      rows.push([l.id, l.id + '.mp3', SPEAKERS[k].name, l.text, s, (l.tag ? l.tag + ' ' : '') + s, l.dir, l.ctx, String(s.length)]);
    }
  fs.writeFileSync(here + 'lines.csv', rows.map((r) => r.map(q).join(',')).join('\n') + '\n');
  console.log('voice/lines.csv: ' + (rows.length - 1) + ' lines');
}
