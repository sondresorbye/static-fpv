// What build.mjs and test/sim/bundle.mjs do alike to the code of the game, so that a flight can be flown again: see src/rec/steady.js.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { transformSync } from 'esbuild';
const root = fileURLToPath(new URL('.', import.meta.url)),
  read = (f) => fs.readFileSync(root + f, 'utf8');
// What a file of the game keeps for the whole life of the page: every row of random numbers, the noise in the drone's sensors, the plan of
// the next battle on the front
const KEPT = {
  'util.js': [/^export function rng\((\w+)\) \{/m, 'export function rng(s) { return simRng(s, rng0); }\nfunction rng0($1) {'],
  'quad.js': [/^let seed = (\d+);/m, 'let seed = $1; simKept((n) => (seed = $1 + n));'],
  // the shape of a stack of crates is made the first time, with the same row of numbers as the men
  'units.js': [/^let geoCache = \{\};/m, 'let geoCache = {}; simKept(() => (geoCache = {}));'],
  'frontplan.js': [/^let P = null;/m, "let P = null; simVar('plan', () => P, (v) => (P = v));"],
};
// Sound takes as many random numbers as it likes, when it likes
const SOUND = /src[\\/](audio|hitsound|threatsnd|voice|music|story[\\/]sound)\.js$/;
export const steady = {
  name: 'steady',
  setup(b) {
    b.onLoad({ filter: /src[\\/](util|quad|frontplan|units)\.js$/ }, (a) => {
      const s = fs.readFileSync(a.path, 'utf8'),
        [from, to] = KEPT[path.basename(a.path)],
        t = s.replace(from, to);
      if (s === t) throw new Error(a.path + ' has changed, see KEPT in steady.mjs');
      return { contents: t };
    });
    b.onLoad({ filter: SOUND }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8').replaceAll('Math.random', 'simLoose') }));
  },
};
// three.js takes four random numbers for the name of every object it makes. Some things are made the first time they are needed, so the
// flight would depend on what was flown before. The names get numbers of their own
export function names(js) {
  let n = 0;
  js = js.replace(/Math\.random\(\)( ?\* ?(?:4294967295|0xffffffff))/g, (m, r) => (n++, 'simId()' + r));
  if (n !== 4 && (js.match(/simId\(\) ?\*/g) || []).length !== 4) throw new Error('generateUUID() in three.js looks different, see steady.mjs');
  return js;
}
// options for esbuild: a ** b becomes Math.pow(a, b), which can be exchanged, and this comes before everything else
export const options = {
  supported: { 'exponent-operator': false },
  banner: { js: transformSync(`globalThis.steadyMath=()=>{${read('src/rec/math.js')}};${read('src/rec/steady.js')}`, { minify: true, target: 'chrome110', legalComments: 'none' }).code },
};
