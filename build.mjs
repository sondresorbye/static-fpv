import { build } from 'esbuild';
import fs from 'fs';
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
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync(
  'dist/frontlinje-fpv.html',
  fs.readFileSync('src/index.html', 'utf8').replace('/*BUNDLE*/', () => js),
);
console.log(((js.length / 1024) | 0) + ' kB');
