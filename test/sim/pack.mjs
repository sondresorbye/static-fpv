// node pack.mjs FILE: the game for Node in one file, so that many processes can start from the same one
// node pack.mjs FILE plain [PAGE.html OUT.html]: for same.py, with a ** b as Math.pow(a, b), and the same done to a built page
import fs from 'fs';
import { transform } from 'esbuild';
import { bundle, names } from './bundle.mjs';
const [f, plain, page, out] = process.argv.slice(2),
  t = f + '.' + process.pid;
fs.writeFileSync(t, JSON.stringify(await bundle({ plain: !!plain })));
fs.renameSync(t, f);
if (page) {
  const html = fs.readFileSync(page, 'utf8'),
    a = html.indexOf('<script>') + 8,
    b = html.indexOf('</script>', a),
    js = names((await transform(html.slice(a, b), { supported: { 'exponent-operator': false }, target: 'chrome110', legalComments: 'none' })).code);
  fs.writeFileSync(out, html.slice(0, a) + js.replace(/<\/script/gi, '<\\/script') + html.slice(b));
}
