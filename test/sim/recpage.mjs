// The built game in Chrome for recorded flights: record() flies with recpilot.js and gives the file, replay() opens a page ready to fly one again.
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { build } from 'esbuild';
import { ROOT } from './bundle.mjs';
const require = createRequire(import.meta.url);
export const page = (dir) => 'file://' + fs.readdirSync(dir + '/dist').filter((f) => f.endsWith('.html')).map((f) => path.join(dir, 'dist', f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
export const PAGE = fs.existsSync(ROOT + '/dist') ? page(ROOT) : '';
export async function chrome(args = []) {
  let pw;
  try {
    pw = require('playwright');
  } catch {
    pw = require('/opt/node22/lib/node_modules/playwright');
  }
  const own = process.env.CHROME || { darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', linux: '/usr/bin/google-chrome' }[process.platform] || '',
    soft = process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : []; // on a Mac: its own graphics chip
  return pw.chromium.launch({ ...(fs.existsSync(own) ? { executablePath: own } : {}), args: [...soft, '--autoplay-policy=no-user-gesture-required', ...args] });
}
export function listen(g, bad) {
  g.on('console', (m) => {
    if (/GPU stall|GL Driver/.test(m.text())) return;
    if (m.type() === 'error') bad.push(m.text());
    console.log('CON', m.type(), m.text().slice(0, 500));
  });
  g.on('pageerror', (e) => (bad.push(e.message), console.log('ERR', e.stack.slice(0, 600))));
}
const code = {};
const player = async (dir) =>
  (code[dir] ||= (
    await build({
      stdin: { contents: "export * from './replayer.js'; export { read } from './pack.js';", resolveDir: dir + '/src/rec' },
      bundle: true,
      write: false,
      format: 'iife',
      globalName: 'REC',
    })
  ).outputFiles[0].text);
// rec: { meta, start, bytes }. In the page afterwards: window.RP, a Replay that has not begun
export async function replay(b, rec, { width = rec.start.size[0], height = rec.start.size[1], scale = 1, init = '', set = {}, bad = [], dir = ROOT } = {}) {
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: rec.start.calm ? 'reduce' : 'no-preference' }),
    g = await c.newPage();
  listen(g, bad);
  const { prepare } = await import(dir + '/src/rec/replayer.js'),
    store = prepare({ ...rec.start, set: { ...rec.start.set, ...set } });
  await g.addInitScript(`window.REPLAY={};for(const [k,v] of Object.entries(${JSON.stringify(store)}))localStorage[k]=v;` + init);
  await g.goto(page(dir), { timeout: 240000 });
  await g.waitForFunction('window.ready', null, { timeout: 240000 });
  await g.addScriptTag({ content: await player(dir) });
  await g.evaluate(({ start, b64 }) => {
    const s = atob(b64),
      bytes = Uint8Array.from(s, (c) => c.charCodeAt(0));
    window.RP = new REC.Replay(G, { start, bytes }, {});
  }, { start: { ...rec.start, set: { ...rec.start.set, ...set } }, b64: Buffer.from(rec.bytes).toString('base64') });
  return g;
}
