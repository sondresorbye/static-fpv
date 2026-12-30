// Pictures from The Long Wire in flight, with the letters on the screen. node test/wire/stills.mjs outdir/ part:second[,second...][:skill[:seed]] ...
// film as second -1: the clip before the part, in the middle of it. One Chrome for each part.
import fs from 'fs';
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright'),
  ROOT = new URL('../..', import.meta.url).pathname,
  [out, ...L] = process.argv.slice(2),
  T = fs.readFileSync(ROOT + 'test/tower/pilot.mjs', 'utf8'),
  dist = process.env.DIST || ROOT + 'dist',
  file = fs.readdirSync(dist).find((f) => f.endsWith('.html'));
fs.mkdirSync(out, { recursive: true });
await Promise.all(
  L.map(async (w) => {
    const [part, secs, skill = 'clean', seed = 1] = w.split(':'),
      b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
      g = await b.newPage({ viewport: { width: 960, height: 540 } });
    g.setDefaultTimeout(100000);
    g.on('pageerror', (e) => console.log(part, 'ERR', e.message));
    await g.goto('file://' + dist + '/' + file + '#test');
    await g.waitForFunction('window.ready');
    await g.evaluate(`G.snd.start=()=>{};{const skill='${skill}',seed=${seed};` + T.slice(T.indexOf('export const SKILL'), T.indexOf('// ---- the four parts')).replace('export ', '') + fs.readFileSync(ROOT + 'test/wire/hands.js', 'utf8') + fs.readFileSync(ROOT + 'test/wire/whole.js', 'utf8') + ';window.pilotAll=pilotAll}window.PACE=' + +(process.env.PACE || 1.22) + ';0');
    await g.evaluate((part) => {
      G.camp.from = { id: 'wire', beat: part, m: {} };
      if (part === 'blind') G.camp.from = null;
      G.start('wire');
      G.set.mode = 'acro';
      window.T0 = null;
      window.fly1 = () => (G.input.poll(), pilotAll(), G.fly(1 / 60));
      window.pic = () => {
        for (let i = 0; i < 2; i++) G.world.update(1 / 30, G.cam.position), G.fx.update(1 / 30, G.cam.position), G.draw(1 / 30), (ui.ht = 0), ui.tick(1 / 30);
      };
    }, part);
    for (const s of secs.split(',')) {
      const info = await g.evaluate((w) => {
        const s = parseFloat(w),
          back = /b$/.test(w); // 13b: at 13 seconds, looking back
        const S = G.story;
        if (window.turned) G.q.q.splice(0, 4, ...window.turned);
        if (s < 0 && S.i) S.due = S.beat.id;
        if (s < 0) for (let i = 0; i < 60 * 9 && !(S.film && S.film.t > -s); i++) fly1();
        else for (let i = 0; i < 60 * 90 && S.t < s && G.state === 'fly'; i++) fly1();
        const q = G.q.q.slice();
        if (back) {
          const f = G.q.rotate(0, 0, -1, []),
            a = Math.atan2(-f[0], -f[2]) + Math.PI - 0.12,
            p = (G.tilt() + 14) * (Math.PI / 360), // the camera sits tilted up: down past that, to where the fiber lies
            [c, d, e, h] = [Math.cos(a / 2), Math.sin(a / 2), Math.cos(p), Math.sin(p)];
          G.q.q.splice(0, 4, c * e, -c * h, d * e, d * h);
          G.camera(0);
        }
        pic();
        window.turned = q; // the page draws once more before the picture is taken
        return [S.beat.id, S.t.toFixed(1), G.q.p.map((v) => v.toFixed(1)).join(' '), G.q.dead ? 'dead' : '', S.rival ? S.rival.mode + ' ' + S.rival.left.toFixed(0) : '', document.querySelector('#msgs, .msgs')?.textContent || ''].join(' | ');
      }, s);
      await g.screenshot({ path: `${out}/${part}_${String(s).replace('-', 'clip')}.jpg`, quality: 85, type: 'jpeg' });
      console.log(part, s, info);
    }
    await b.close();
  }),
);
