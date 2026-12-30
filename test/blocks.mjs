// The order of what lies in the page after the game, src/blocks.js: every mission on the list has a group, in the order of the list, and every line
// that begins like a mission's lines lies in it. How fast the page opens: test/load.mjs
import fs from 'fs';
import { GROUPS, groupOf } from '../src/blocks.js';
import { LINES } from '../src/lines.js';
const src = fs.readFileSync(new URL('../src/campaign.js', import.meta.url), 'utf8'),
  list = [...src.slice(src.indexOf('export const LIST')).split('\n];')[0].matchAll(/^ {2}\{ id: '(\w+)'/gm)].map((m) => m[1]),
  have = GROUPS.map((g) => g[0]);
let bad = 0;
const ok = (n, c, x = '') => (console.log((c ? 'OK   ' : 'FAIL ') + n, c ? '' : x), c || bad++);
ok('the missions are found', list.length > 10, list);
ok('a group for every mission, in the same order', have.join() === list.join(), [have.join(), list.join()]);
const ids = Object.keys(LINES),
  p = new Set(ids.map((i) => i.split('.')[0]));
ok('and no group without lines', GROUPS.every((g) => g[1].every((k) => p.has(k))), GROUPS.filter((g) => !g[1].every((k) => p.has(k))));
ok('what everybody needs comes first', ['hit.1', 'down.n3', 'in.three', 'db.m.n1'].every((i) => groupOf(i) === have[0]));
process.exit(bad ? 1 : 0);
