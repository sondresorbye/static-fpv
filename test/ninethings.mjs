// The things the nine carry (src/ninethings.js): every one of them is where it should be, for all nine and for a few. node test/ninethings.mjs
import { build } from 'esbuild';
const r = await build({ stdin: { contents: "export * as T from 'three'; export {Soldiers} from './src/soldier.js'; export {AT,HOW} from './src/nine.js'; export {NineThings} from './src/ninethings.js';", resolveDir: new URL('..', import.meta.url).pathname }, bundle: true, write: false, format: 'esm', platform: 'neutral', logLevel: 'error' });
globalThis.document ||= { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const { T, Soldiers, AT, HOW, NineThings } = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
let bad = 0;
const ok = (n, c, x = '') => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + n, x));
// how high the middle of each thing is over the ground, about
const HIGH = { 'ask rifle': 0.9, 'ask cap': 1.8, 'ask scarf': 1.5, 'ask coat': 0.9, 'myr gun': 0.35, 'rim rifle': 1.4, 'rim strap': 1.3, 'tinde rifle': 1.4, 'lo tin': 0.75, 'eik helmet': 1, 'eik strap': 1.3, 'siv bag': 0.85, 'siv strap': 1.25, 'siv braid': 1.4, 'vik set': 1, 'vik handset': 1, 'vik cord': 0.6, 'vik phones': 1.25, 'berg cap': 1.7, 'berg coat': 0.8, 'berg lapels': 1.3 };
for (const who of [Object.keys(AT), ['ask', 'vik']]) {
  const S = new Soldiers(new T.Scene(), { height: () => 0 }),
    cam = new T.PerspectiveCamera(40, 1.5),
    men = who.map((id) => ({ id, x: AT[id].x, y: 0, z: AT[id].z, yaw: (AT[id].yaw * Math.PI) / 180, alive: true, own: 1, s: 'stand', pose: 'stand', burst: 0 }));
  S.men = men;
  for (const m of men) Object.assign(S.init(m), { how: HOW[m.id], h: AT[m.id].h, look: 0 });
  cam.position.set(0, 1.5, 7);
  cam.updateMatrixWorld();
  S.all = true;
  const n = new NineThings(new T.Group(), Object.fromEntries(men.map((m) => [m.id, m])));
  for (let i = 0; i < 2; i++) S.update(men, 1, { active: false }), S.draw(cam);
  ok(who.length + ' people: ' + n.l.length + ' things, one material', new Set(n.l.map((o) => o.material)).size === 1 && n.triangles < 15000, n.triangles + ' triangles');
  for (const o of n.l) {
    const b = new T.Box3(),
      v = new T.Vector3(),
      P = o.geometry.attributes.position,
      m = men.find((m) => m.id === o.name.split(' ')[0]);
    for (let i = 0; i < P.count; i++) b.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld));
    const c = b.getCenter(v);
    if (!(o.visible && b.min.y > -0.06 && Math.hypot(c.x - m.x, c.z - m.z) < 0.75 && Math.abs(c.y - HIGH[o.name]) < 0.35)) ok(o.name, false, [c.toArray(), b.min.y, HIGH[o.name]].join(' '));
  }
}
process.exit(bad ? 1 : 0);
