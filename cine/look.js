// The close parts in plain light, to check them: node look.mjs name x,y,z tx,ty,tz [fov] [w]
import * as T from 'three';
import { surf, photos } from './photo.js';
import { noiseTex } from './glsl.js';
import { rng } from '../src/util.js';
import { buildTank } from './tank.js';
import { body, head as headOf, NECK } from './her.js';
import { H, groundMesh, trench } from './ground.js';
window.ready = photos.then(() => {
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), U = { uNz: { value: noiseTex(512) } }, s = new T.Scene(); s.background = new T.Color(0.20, 0.23, 0.27);
  r.shadowMap.enabled = true; r.toneMapping = T.ACESFilmicToneMapping; document.body.appendChild(r.domElement);
  const M = Object.fromEntries(['mud', 'paint', 'rubber', 'steel', 'track', 'wood', 'cloth'].map((k) => [k, surf(k, U)])); M.rubber.side = T.DoubleSide; M.lamp = new T.MeshBasicMaterial();
  const sun = new T.DirectionalLight(0xfff4e0, 9); sun.position.set(-9, 8, 5); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); sun.shadow.normalBias = 0.01;
  s.add(sun, new T.HemisphereLight(0x9fb4d0, 0x30281f, 3.2));
  const e = new T.Scene(); e.background = new T.Color(0.5, 0.55, 0.6); e.add(new T.Mesh(new T.BoxGeometry(9, 9, 9), new T.MeshBasicMaterial({ side: T.BackSide, color: 0x555c66 }))); s.environment = new T.PMREMGenerator(r).fromScene(e).texture; s.environmentIntensity = 0.7;
  return (window.view = (what, a, b, fov, w) => {
    if (what === 'tank') { const t = buildTank(M, rng(3)); t.roll(0.3); s.add(t.g); const g = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({ color: 0x2a2622 })); g.rotation.x = -1.5708; g.receiveShadow = true; s.add(g); }
    else if (what === 'her') { for (const k of ['poncho', 'white', 'glove', 'skin', 'shell', 'scarf', 'web', 'knit', 'rubber', 'steel']) M[k] = surf(k, U); M.eye = new T.MeshStandardMaterial({ color: 0xccc8c0, roughness: 0.1 }); M.hair = new T.MeshStandardMaterial({ color: 0x14100c }); M.glass = new T.MeshStandardMaterial({ color: 0x050607, roughness: 0.2 }); M.screen = new T.MeshBasicMaterial({ color: 0x223344 }); const h = headOf(M); h.position.set(...NECK); s.add(h, body(M, { arms: window.ARMS || 'hold' })); const c = new T.Mesh(new T.BoxGeometry(0.62, 0.41, 0.42), M.wood); c.position.set(0, 0.22, -0.08); s.add(c); const g = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({ color: 0x2a2622 })); g.rotation.x = -1.5708; g.receiveShadow = true; s.add(g); sun.position.set(-4, 7, 6); }
    else { s.add(groundMesh(M.mud, 1)); trench(s, M); }
    const c = new T.PerspectiveCamera(fov, 16 / 9, 0.03, 300); c.position.set(...a); c.lookAt(...b); r.setSize(w, (w * 9) / 16); r.render(s, c); return r.domElement.toDataURL('image/png'); }) && 1;
});
