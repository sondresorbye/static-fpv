// Pictures of The Front Line from the same places each time, to hold two versions beside each other.
//   node test/frontlook.mjs OUT_FOLDER [shot,shot ...]      DIST=folder: another build. Q=low|med|high: the quality setting. CLEAN=1: no text over it
// A shot: which part, how many seconds into it, where the eye is and what it looks at, both found from the state of the mission
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { watch } from './sim/watch.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'),
  ROOT = path.resolve(new URL('..', import.meta.url).pathname),
  [out, pick] = process.argv.slice(2);
export const SHOTS = {
  launch: ['attack', 22, 'return [[16, h(16,452)+7, 452],[10, h(10,300)+2, 300]]'],
  field: ['attack', 34, 'const v=near(); return [[v.x+14, h(v.x+14,v.z+34)+2.6, v.z+34],[v.x-1, v.y+1.6, v.z]]'],
  behind: ['attack', 34, 'const v=near(), a=v.yaw+.5; return [[v.x-Math.sin(a)*15, v.y+3.4, v.z-Math.cos(a)*15],[v.x, v.y+1.4, v.z]]'],
  burning: ['attack', 40, 'const v=S.armor[0]; return [[v.x+17, h(v.x+17,v.z+17)+2.2, v.z+17],[v.x-2, v.y+2.6, v.z-3]]', 'S.armor[0].damage(1e3)', 5],
  ours: ['attack', 30, 'return [[-4, h(-4,437)+3.2, 446],[14, h(14,428)+1.2, 424]]'],
  low: ['attack', 30, 'return [[-20, h(-20,372)+1.5, 372],[14, h(14,300)+2, 280]]'],
  wreck: ['attack', 30, 'return [[-68, h(-68,266)+2.4, 266],[-80, h(-80,250)+1.4, 250]]'],
  wrecks: ['attack', 30, 'return [[112, h(112,330)+3, 332],[130, h(130,250)+1.4, 250]]'],
  back: ['attack', 30, 'return [[-20, h(-20,128)+6, 132],[36, h(36,96)+1.4, 90]]'],
  stumps: ['attack', 30, 'return [[-78, h(-78,230)+3, 236],[-110, h(-110,190)+2, 180]]'],
  high: ['attack', 30, 'return [[30, h(30,400)+34, 420],[10, 0, 270]]'],
  trench: ['dig', 5, 'const a=S.inside.filter(a=>a.alive)[0]||{at:20,W:S.inside[0]?.W}; if(!a.W) return [[-90,h(-90,410)+8,410],[-104,h(-104,414),414]]; const W=a.W,s=a.at,p=W.at(s+12),q=W.at(s); return [[p[0],h(p[0],p[1])+1.1,p[1]],[q[0],h(q[0],q[1])+1.2,q[1]]]'],
  duel: ['duel', 4, 'return [[-118, h(-118,392)+5, 392],[-150, h(-150,335)+2, 335]]'],
  farm: ['duel', 4, 'return [[-100, h(-100,352)+2.2, 366],[-128, h(-128,314)+1.6, 314]]'],
  // the dead pilot's place in the yard (story/magpie.js), as he sees it on the way down and when he is nearly there
  hers: ['end', 5, 'return [[18.6, h(20.4,433)+4.4, 426],[21.8, h(20.4,433)+.4, 435.4]]'],
  hers2: ['end', 5, 'return [[20, h(20.4,433)+2.5, 432],[22.3, h(20.4,433)+.6, 436]]'],
  end: ['end', 5, 'return [[23, h(23,446)+5, 452],[20.4, h(20,433)+.5, 433]]'],
};
const list = pick ? pick.split(',') : Object.keys(SHOTS),
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
  g = await b.newPage({ viewport: { width: +(process.env.W || 1280), height: +(process.env.H || 720) } });
fs.mkdirSync(out, { recursive: true });
g.setDefaultTimeout(280000);
watch(g);
const base = fs.readFileSync(ROOT + '/test/sim/clock.js', 'utf8') + ';simSeed(5);' + (process.env.Q ? `localStorage.setItem('frontlinje.set',JSON.stringify({quality:'${process.env.Q}'}));` : '');
await g.addInitScript(base);
await g.goto('file://' + (process.env.DIST || ROOT + '/dist') + '/static.html#test');
await g.waitForFunction('window.ready');
await g.evaluate('simWatch(G);G.snd.start=()=>{};0');
let last = '';
for (const name of list) {
  const [beat, sec, eye, prep, then = 0] = SHOTS[name],
    r = await g.evaluate(
      ([beat, sec, eye, prep, then, clean]) => {
        simSeed(5);
        G.camp.from = { id: 'front', beat, m: {} };
        G.camp.mem.d.facts.over = 1;
        G.start('front');
        G.set.mode = 'acro';
        const S = G.story;
        const run = (s) => {
          for (let i = 0; i < s * 60 && !S.failed; i++) {
            G.q.p = [22, G.world.height(22, 470) + 30, 480];
            G.q.v = [0, 0, 0];
            G.q.q = [1, 0, 0, 0];
            G.q.vbat = 16;
            if (S.film && i > 60) S.film.end?.();
            G.ops.launch.air = 9;
            G.ops.launch.hold = null;
            G.fly(1 / 60);
            if (i % 2) G.world.update(1 / 30, G.cam.position), G.fx.update(1 / 30, G.cam.position);
          }
        };
        run(sec);
        if (prep) new Function('S', prep)(S), run(then);
        const near = () => S.armor.filter((v) => v.alive).sort((p, q) => q.z - p.z)[0],
          [p, q] = new Function('S', 'h', 'near', eye)(S, (x, z) => G.world.height(x, z), near);
        window.eyes = [p, q];
        if (!window.cam0) {
          window.cam0 = G.camera;
          G.camera = function (dt) {
            cam0.call(G, dt);
            G.obsOn = false;
            const c = G.cam;
            c.position.set(...eyes[0]);
            c.up.set(0, 1, 0);
            c.lookAt(...eyes[1]);
            c.updateMatrixWorld();
          };
        }
        G.lost = null;
        G.ops.tv.card = null;
        for (let i = 0; i < 6; i++) {
          G.q.p = p.slice();
          G.q.v = [0, 0, 0];
          G.fly(1 / 60);
          G.camera(1 / 60);
          G.world.update(1 / 30, G.cam.position);
          G.fx.update(1 / 30, G.cam.position);
          G.lost = null;
          G.ops.tv.card = null;
          G.state = 'fly';
          if (i > 2) G.draw(1 / 30);
        }
        ui.tick(1 / 30);
        document.querySelectorAll('#hud,#ui,#fail').forEach((e) => (e.style.visibility = clean ? 'hidden' : ''));
        return [S.beat.id, S.t?.toFixed(1), G.r.info.render.calls, eyes.map((a) => a.map((v) => +v.toFixed(1)))];
      },
      [beat, sec, eye, prep, then, !!process.env.CLEAN],
    );
  await g.screenshot({ path: `${out}/${name}.png` });
  console.log(name, JSON.stringify(r));
}
await b.close();
