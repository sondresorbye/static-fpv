// The icon, from the mark in src/brand.js: node icon/make.mjs. Needs Playwright, so the three png files are kept in git.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright'),
  b = await chromium.launch(),
  mark = /SYMBOL = (\[\[[^;]*?\]\])/.exec(fs.readFileSync(new URL('../../src/brand.js', import.meta.url), 'utf8')),
  [box, d] = JSON.parse(mark[1])[2];
for (const n of [256, 512, 1024]) {
  const g = await b.newPage({ viewport: { width: n, height: n } });
  // a dark tile with round corners and air around it, as the Mac wants it
  await g.setContent(`<style>body{margin:0;background:transparent}i{position:absolute;inset:9.8%;border-radius:22.4%;background:linear-gradient(#2a2a2a,#0d0d0d);display:grid;place-items:center}svg{width:62%;height:62%}</style><i><svg viewBox="${box}"><path fill="#ebebeb" d="${d}"/></svg></i>`);
  await g.screenshot({ path: new URL(`${n}.png`, import.meta.url).pathname, omitBackground: true });
  await g.close();
}
await b.close();
