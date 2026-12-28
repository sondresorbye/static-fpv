// Does it still fly the way it did? The measures of feel_phys.mjs against those written down in physics.json, 2 % either way.
// After a change that was meant: node physics.mjs save, and commit physics.json with it. feel_phys.mjs shows them beside real drones.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  file = here + '/physics.json',
  now = JSON.parse(execFileSync(process.execPath, [here + '/feel_phys.mjs', 'json'], { cwd: here, encoding: 'utf8' }));
if (process.argv[2] === 'save') {
  fs.writeFileSync(file, '{\n' + Object.entries(now).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
  console.log('written to physics.json');
  process.exit(0);
}
const was = JSON.parse(fs.readFileSync(file, 'utf8'));
let bad = 0;
for (const id of new Set([...Object.keys(was), ...Object.keys(now)])) {
  const a = was[id] || {},
    b = now[id] || {},
    off = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !(Math.abs(a[k] - b[k]) <= Math.max(0.02, Math.abs(a[k]) * 0.02)));
  if (off.length) bad++;
  console.log(`${off.length ? 'FAIL' : 'OK  '} ${id}: ${Object.keys(b).length} measures`, off.map((k) => `${k} ${a[k]} -> ${b[k]}`).join(', '));
}
if (bad) console.log('     Meant? node test/physics.mjs save');
process.exit(bad ? 1 : 0);
