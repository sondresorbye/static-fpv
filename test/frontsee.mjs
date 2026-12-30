// How easy the ones on the field of The Front Line are to see: the picture with and without them, from 15 and 45 m, front, side and behind.
//   node test/frontsee.mjs [json file]     DIST=folder: another build. Q=low|med|high
// c: how far the thing is from what is right around it, in the light and colour of the finished picture (0 to 255, mean over what it covers). %: how much
// of it is at least 12 away, which is about what an eye needs in a moving picture. For each kind the mean, and the worst single view.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright'),
  ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const run = async (when) => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    g = await b.newPage({ viewport: { width: 960, height: 540 } });
  g.setDefaultTimeout(280000);
  g.on('pageerror', (e) => console.log('ERR', e.message));
  await g.addInitScript(fs.readFileSync(ROOT + '/test/sim/clock.js', 'utf8') + ';simSeed(5);' + `localStorage.setItem('frontlinje.set',JSON.stringify({quality:'${process.env.Q || 'med'}'}));`);
  await g.goto('file://' + (process.env.DIST || ROOT + '/dist') + '/static.html#test');
  await g.waitForFunction('window.ready');
  await g.evaluate('simWatch(G);G.snd.start=()=>{};0');
  const r = await g.evaluate(([beat, sec]) => {
    simSeed(5);
    G.camp.from = { id: 'front', beat, m: {} };
    G.camp.mem.d.facts.over = 1;
    G.start('front');
    const S = G.story;
    for (let i = 0; i < sec * 60; i++) {
      G.q.p = [22, G.world.height(22, 470) + 30, 480];
      G.q.v = [0, 0, 0];
      G.q.vbat = 16;
      if (S.film && i > 60) S.film.end?.();
      G.ops.launch.air = 9;
      G.ops.launch.hold = null;
      G.fly(1 / 60);
      if (i % 2) G.world.update(1 / 30, G.cam.position), G.fx.update(1 / 30, G.cam.position);
    }
    const cam0 = G.camera,
      out = [],
      cv = document.createElement('canvas'),
      x = cv.getContext('2d', { willReadFrequently: true });
    let eye, to;
    G.camera = function (dt) {
      cam0.call(G, dt);
      G.obsOn = false;
      G.cam.position.set(...eye);
      G.cam.up.set(0, 1, 0);
      G.cam.lookAt(...to);
      G.cam.updateMatrixWorld();
    };
    const snap = () => {
      // the lens, the grain and the rain are the same in both pictures, or away
      const t = G.t;
      G.camera(0);
      G.lost = null;
      G.ops.tv.card = null;
      G.state = 'fly';
      G.draw(0);
      cv.width = G.r.domElement.width;
      cv.height = G.r.domElement.height;
      x.drawImage(G.r.domElement, 0, 0);
      return x.getImageData(0, 0, cv.width, cv.height).data;
    };
    const look = (kind, o, yaw, at, hide, eyes) => {
      for (const d of eyes ? [9] : [15, 45])
        for (const [side, a] of eyes ? [['along it', 0]] : [['front', 0], ['side', Math.PI / 2], ['behind', Math.PI]]) {
          const X = o.x + Math.sin(yaw + a) * d,
            Z = o.z + Math.cos(yaw + a) * d;
          eye = [X, Math.max(G.world.height(X, Z) + 2, o.y + at + 1), Z];
          if (eyes) eye = eyes[0];
          to = [o.x, o.y + at, o.z];
          G.camera(0), G.world.update(1 / 60, G.cam.position), G.units.soldiers.update(G.units.men, 1e-4, G.q);
          const A = snap(),
            u = hide(),
            B = snap();
          u();
          const W = cv.width,
            H = cv.height,
            M = new Uint8Array(W * H);
          let n = 0,
            x0 = W, x1 = 0, y0 = H, y1 = 0;
          for (let i = 0; i < W * H; i++) {
            const k = i * 4;
            if (Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]) > 9) {
              const px = i % W, py = (i / W) | 0;
              if (Math.abs(px - W / 2) > (W * 3.2) / d + 20 || Math.abs(py - H / 2) > (W * 3) / d + 20) continue;
              (M[i] = 1), n++, (x0 = Math.min(x0, px)), (x1 = Math.max(x1, px)), (y0 = Math.min(y0, py)), (y1 = Math.max(y1, py));
            }
          }
          if (n < 12) { out.push([kind, d, side, 0, 0, n]); continue; }
          // what is around it: the picture without it, in the box around it
          let s = 0, far = 0;
          const m = Math.max(3, Math.round((x1 - x0) * 0.25));
          let bg = [0, 0, 0], bn = 0;
          for (let py = Math.max(0, y0 - m); py <= Math.min(H - 1, y1 + m); py++) for (let px = Math.max(0, x0 - m); px <= Math.min(W - 1, x1 + m); px++) {
            const k = (py * W + px) * 4;
            if (!M[k / 4]) { bg[0] += A[k]; bg[1] += A[k + 1]; bg[2] += A[k + 2]; bn++; }
          }
          bg = bg.map((v) => v / Math.max(1, bn));
          for (let i = 0; i < W * H; i++) if (M[i]) {
            const k = i * 4,
              e = Math.sqrt(0.3 * (A[k] - B[k]) ** 2 + 0.59 * (A[k + 1] - B[k + 1]) ** 2 + 0.11 * (A[k + 2] - B[k + 2]) ** 2);
            s += e;
            far += e > 12;
          }
          const mean = [0, 0, 0];
          for (let i = 0; i < W * H; i++) if (M[i]) for (let j = 0; j < 3; j++) mean[j] += A[i * 4 + j] / n;
          out.push([kind, d, side, s / n, (100 * far) / n, n, Math.hypot(...mean.map((v, j) => v - bg[j])) / 1.73]);
        }
    };
    const v3 = (o) => ({ x: o.x, y: o.y ?? G.world.height(o.x, o.z), z: o.z });
    const men = (list, kind) => {
      for (const m of list.filter((m) => m.alive).slice(0, 3)) look(kind, v3(m), m.yaw || 0, 1, () => (G.units.soldiers.mesh.forEach((q) => (q.layers.mask = 0)), () => G.units.soldiers.mesh.forEach((q) => (q.layers.mask = 1))));
    };
    for (const v of (S.armor || []).filter((v) => v.alive).slice(0, 3)) look(v.type || 'vehicle', v3(v), v.yaw, 1.5, () => ((v.o.visible = false), () => (v.o.visible = true)));
    const all = G.units.men;
    if (beat === 'dig') {
      // in the trench he comes along it, not from the side
      for (const a of S.inside.filter((a) => a.alive).slice(0, 3)) for (const [n, k] of [['from the east', 1], ['from the west', -1]]) {
        const p = a.W.at(a.at), q = a.W.at(a.at + 9 * k);
        look('in the trench, ' + n, { x: p[0], y: G.world.height(...p), z: p[1] }, 0, 1, () => (G.units.soldiers.mesh.forEach((m) => (m.layers.mask = 0)), () => G.units.soldiers.mesh.forEach((m) => (m.layers.mask = 1))), [[q[0], G.world.height(...q) + 1.2, q[1]]]);
      }
      return { out };
    }
    if (S.jar) {
      // in the open, where he meets it between two passes
      const m = S.jar.m, y = G.world.height(20, 380) + 6;
      m.position.set(20, y, 380);
      m.visible = true;
      look('Nightjar', { x: 20, y, z: 380 }, 0, 0, () => ((m.visible = false), () => (m.visible = true)));
    }
    men(all.filter((m) => !m.own && !m.seat), 'enemy');
    men(all.filter((m) => m.own), 'ours');
    return { out };
  }, when);
  await b.close();
  return r;
};
const R = await Promise.all([['attack', 24], ['dig', 5], ['duel', 4]].map(run));
const rows = R.flatMap((r) => r.out),
  by = {};
for (const r of rows) (by[r[0] + ' ' + r[1] + ' m ' + r[2]] ||= []).push(r);
for (const k in by) {
  const l = by[k];
  console.log(k.padEnd(40), 'c', (l.reduce((s, r) => s + r[3], 0) / l.length).toFixed(1).padStart(5), ' worst', Math.min(...l.map((r) => r[3])).toFixed(1).padStart(5), '  %', (l.reduce((s, r) => s + r[4], 0) / l.length).toFixed(0).padStart(3), '  against what is around', (l.reduce((s, r) => s + (r[6] || 0), 0) / l.length).toFixed(1), ' n', l.map((r) => r[5]).join('/'));
}
if (process.argv[2]?.endsWith('.json')) fs.writeFileSync(process.argv[2], JSON.stringify(rows));
