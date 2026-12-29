// The nine as the game draws them, in the poses of src/nine.js: node photo/export.mjs OUT.json. Read by photo/render.py
import { build } from 'esbuild';
import fs from 'fs';
const r = await build({ stdin: { contents: "export * as T from 'three'; export {Soldiers} from './src/soldier.js'; export {AT,HOW} from './src/nine.js';", resolveDir: new URL('..', import.meta.url).pathname }, bundle: true, write: false, format: 'esm' });
globalThis.document ||= { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const { T, Soldiers, AT, HOW } = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64')),
  S = new Soldiers(Object.assign(new T.Scene(), {}), { height: () => 0 }),
  cam = new T.PerspectiveCamera(40, 1.5),
  // and Teague, who takes it. Only her shadow is in the picture
  T0 = { x: +(process.argv[3] || 0), z: +(process.argv[4] || 7.3), yaw: 180, h: 0.97 },
  H0 = { hips: [0, 0.93, 0], spine: [4, 0, 0], head: [6, 0, 0], left: [0.1, 0.36, 0.2], right: [-0.1, 0.36, 0.2], elbows: [1.6, 1.6], foot: [0.2, 0, 0.1, 0, 12, 0], foot2: [-0.18, 0, 0.1, 0, -12, 0] },
  men = Object.entries({ ...AT, teague: T0 }).map(([id, a]) => ({ id, h: a.h, x: a.x, y: 0, z: a.z, yaw: (a.yaw * Math.PI) / 180, alive: true, own: 1, s: 'stand', pose: 'stand', burst: 0 }));
S.men = men;
for (const m of men) Object.assign(S.init(m), { how: HOW[m.id] || H0, h: m.h, opt: 0, look: 0 });
cam.position.set(0, 1.5, 7);
cam.updateMatrixWorld();
S.all = true;
S.lod = 0;
S.update(men, 1, { active: false });
S.draw(cam);
S.update(men, 1, { active: false });
S.draw(cam);
const g = S.mesh[0].geometry,
  at = (k) => g.attributes[k],
  P = at('position'),
  N = at('normal'),
  A = at('aA'),
  U = at('aU'),
  C = at('aC'),
  out = { n: P.count, index: [...g.index.array], uv: [...U.array], mat: [], bone: [], sh: [], opt: [], rest: [...P.array], men: {} };
for (let i = 0; i < P.count; i++) out.mat.push(A.getW(i)), out.bone.push(A.getZ(i) > 0.5 ? A.getY(i) : A.getX(i)), out.sh.push(C.getX(i)), out.opt.push(C.getY(i));
men.forEach((m, k) => {
  const B = S.data.subarray(k * 24 * 12, (k + 1) * 24 * 12),
    M = new T.Matrix4(),
    p = [],
    v = new T.Vector3(),
    row = (b, r, q) => B[b * 12 + r * 4] * q[0] + B[b * 12 + r * 4 + 1] * q[1] + B[b * 12 + r * 4 + 2] * q[2] + B[b * 12 + r * 4 + 3];
  S.mesh[0].getMatrixAt(k, M);
  for (let i = 0; i < P.count; i++) {
    const q = [P.getX(i), P.getY(i), P.getZ(i)],
      w = A.getZ(i),
      [a, b] = [A.getX(i), A.getY(i)];
    v.set(...[0, 1, 2].map((r) => row(a, r, q) * (1 - w) + row(b, r, q) * w)).applyMatrix4(M);
    p.push(+v.x.toFixed(5), +v.y.toFixed(5), +v.z.toFixed(5));
  }
  const bones = [];
  for (let b = 0; b < 24; b++) {
    const X = new T.Matrix4().set(...B.subarray(b * 12, b * 12 + 12), 0, 0, 0, 1).premultiply(M);
    bones.push(X.elements.slice());
  }
  out.men[m.id] = { p, bones };
});
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(P.count, 'points', S.mesh[0].count, 'people');
