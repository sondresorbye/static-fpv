// node pack.mjs FILE: the game for Node in one file, so that many processes can start from the same one
// node pack.mjs FILE plain [PAGE.html OUT.html]: for same.py, and a copy of a built page whose functions can be replaced
import fs from 'fs';
import { transform } from 'esbuild';
import { bundle, names } from './bundle.mjs';
const [f, plain, page, out] = process.argv.slice(2),
  t = f + '.' + process.pid;
if (!f) {
  console.error('FAIL no file name. node pack.mjs FILE');
  process.exit(1);
}
const code = JSON.stringify(await bundle());
try {
  fs.writeFileSync(t, code);
  fs.renameSync(t, f);
} catch (e) {
  fs.rmSync(t, { force: true }); // nothing half done is left behind
  throw e;
}
if (page) {
  const html = fs.readFileSync(page, 'utf8'),
    a = html.lastIndexOf('<script>', html.indexOf('globalThis.steadyMath')) + 8, // the game itself: a short list of blocks comes before it
    b = html.indexOf('</script>', a),
    js = names((await transform(html.slice(a, b), { supported: { 'exponent-operator': false }, target: 'chrome110', legalComments: 'none' })).code);
  fs.writeFileSync(out, html.slice(0, a) + js.replace(/<\/script/gi, '<\\/script') + html.slice(b));
}
