// The close shots of her. 20 front, goggles come down. 21 the hands. 22 from behind and the side. 23 she tears them off and looks up. 24 the goggles in the mud. 25 daylight
import { RC, NECK, body, goggles, head } from './her.js';
export function close(nr, C) {
  const { T, V3, scene, cam, U, VU, M, H, noise, smooth, lerp, clamp, blob, flare, boom, back, fill, lantern, head: lampT, bm, bw, men, tank, more, dr, trench } = C;
  const X = -16, Z = -2.45 + (noise(X * 0.35 + 9, 3.3) - 0.5) * 0.35, FL = -1.6, day = nr === 25;
  trench(scene, M, { seed: 23, x0: -30, x1: -11, all: false });
  bm.visible = bw.visible = dr.visible = tank.g.visible = false; for (const m of more) m.g.visible = false; men.length = 0;
  const her = new T.Group(); her.position.set(X, FL, Z); her.rotation.y = -Math.PI / 2; scene.add(her); // she looks along -x
  if (day) M.poncho = M.cloth;
  const arms = nr === 20 ? 'pull' : nr === 23 || day ? 'low' : 'hold', bd = body(M, { arms, crack: day }), hd = head(M, { gog: nr === 23 ? 'off' : 'on' }); hd.visible = !day; if (nr === 24) bd.visible = hd.visible = false;
  const lost = nr === 24 ? goggles(M, { crack: true }) : null; if (lost) { her.add(lost); lost.position.set(0.02, 0.03, 0.5); lost.rotation.set(-0.42, 0.28, 0.16); }
  her.add(bd, hd); hd.position.set(...NECK); hd.rotation.order = 'YXZ';
  const spot = (c, i, p, to, a = 0.5) => { const l = new T.SpotLight(c, i, 0, a, 0.7, 2); l.position.set(...p); l.target.position.set(...to); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = 0.1; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.004; her.add(l, l.target); return l; };
  const F = [0, 1.2, 0.08], L = {
    20: () => [spot(0xffb27a, 2.6, [0.72, 1.42, 0.62], F), spot(0xa9c4ff, 34, [-0.75, 2.2, -1.2], F), spot(0x7fa8ff, 0.35, [-0.3, 0.9, 0.7], F, 0.9)],
    21: () => [spot(0x8fb2ff, 1.4, [0, 1.12, 0.3], [0, 0.7, 0.36], 0.8), spot(0xffb27a, 6, [1.1, 1.3, 0.5], RC), spot(0xa9c4ff, 12, [-0.8, 1.9, 1.2], RC)],
    22: () => [spot(0xffb27a, 13, [-0.35, 2.0, -1.3], [0, 1, 0], 0.7), spot(0xa9c4ff, 60, [-0.8, 2.5, 1.3], F), spot(0xffb27a, 10, [1.0, 1.5, 1.4], F), spot(0x8fb2ff, 1.0, [0, 1.1, 0.5], RC, 0.9)],
    23: () => [spot(0xff2214, 46, [0.1, 2.5, 0.55], F, 0.45), spot(0xa9c4ff, 7, [-1.0, 1.9, -1.0], F), spot(0xffb27a, 1.2, [1.0, 1.3, 0.6], F)],
    24: () => [spot(0x8fb2ff, 1.3, [-0.35, 0.75, 0.9], [0, 0, 0.5], 0.6), spot(0xffb27a, 2.6, [0.6, 0.55, 0.15], [0, 0, 0.5], 0.7)],
    25: () => [spot(0xffe2b4, 170, [1.3, 3.2, 1.6], [0, 0.6, 0.4], 0.5), spot(0xbfd4ff, 60, [-1.2, 2.6, 0.2], [0, 0.6, 0.4], 0.7)],
    26: () => [spot(0xffb27a, 2.6, [0.72, 1.42, 0.62], F), spot(0xa9c4ff, 40, [-0.75, 2.2, -1.2], F), spot(0x7fa8ff, 0.7, [-0.2, 0.9, 0.7], F, 0.9), spot(0xff9a4a, 0, [-0.5, 2.4, 0.9], F, 0.6)],
  }[nr]?.() || [];
  if (day) for (let i = 0; i < 9; i++) { const b = new T.Mesh(new T.BoxGeometry(0.2, 0.04, 3), M.wood); b.position.set(-0.9 + i * 0.212, 0.12, 0.9); b.castShadow = b.receiveShadow = true; her.add(b); }
  // rain that has run down and hangs in drops on the edge of the hood is left to the material
  const hp = V3(0, 0, 0), at = V3(0, 0, 0), sm = (a, b, t) => smooth(a, b, t), n = (t, f, o) => (noise(t * f + o, o * 3.1) - 0.5) * 2;
  const look = (p, a, fov, t, sh = 0.0025) => { cam.fov = fov; her.localToWorld(hp.set(p[0] + n(t, 0.9, 4) * sh, p[1] + n(t, 1.1, 5) * sh, p[2])); her.localToWorld(at.set(a[0] + n(t, 1.2, 1) * sh, a[1] + n(t, 1, 2) * sh, a[2])); cam.position.copy(hp); cam.up.set(0, 1, 0); cam.lookAt(at); cam.updateMatrixWorld(true); return hp.distanceTo(at); };
  const run = {
    20(t) { const k = 1 - sm(1.35, 1.95, t); hd.setGog(k); hd.rotation.set(-0.06 * k + 0.1 * sm(1.7, 2.3, t), 0.1 * (1 - sm(0, 1.4, t)), 0.02); bd.position.y = 0.002 * Math.sin(t * 2.2); return look([0.36, 1.2, 0.98 - 0.05 * t], [0.0, 1.17, 0.08], 27, t); },
    21(t) { const f = t * 7; bd.sticks(0.7 * n(t, 3, 1), 0.8 * n(t, 3.3, 2), 0.9 * n(t, 4, 3), 0.8 * n(t, 3.6, 4)); return look([0.2, 1.06, 0.72], [0, 0.69, 0.35], 27, t, 0.003); },
    22(t) { hd.rotation.set(0.06 + 0.03 * n(t, 2, 1), 0.12 * n(t, 1.6, 2), 0.05 * n(t, 1.4, 3)); bd.sticks(0.7 * n(t, 3, 1), 0.8 * n(t, 3.3, 2), 0.9 * n(t, 4, 3), 0.8 * n(t, 3.6, 4)); return look([0.4, 1.62, -0.92 + 0.05 * t], [0.0, 0.93, 0.2], 42, t); },
    23(t) { hd.rotation.set(0.1 - 0.62 * sm(0.1, 0.7, t), 0.08, 0.02); return look([0.5, 1.1, 0.72], [0, 1.2, 0.07], 25, t); },
    24(t) { const v = 1 - sm(0.9, 1.7, t) * (0.6 + 0.4 * (noise(t * 31, 2) > 0.5 ? 1 : 0.2)); L[0].intensity = 1.6 * Math.max(0, v); L[1].intensity = 1.5 * (1 - 0.75 * sm(0.8, 2.2, t)); return look([0.16, 0.2, 1.0 - 0.02 * t], [0.02, 0.035, 0.5], 27, t, 0.001); },
    25(t) { const b = Math.abs(n(t, 3.4, 6)) * 0.02 + 0.006 * n(t, 11, 2); bd.position.y = b; return look([0.03, 1.17 + b * 1.4, 0.12], [0, 0.635 + b, 0.43], 31, t, 0.012); },
    26(t) { hd.setGog(0); L[3].intensity = 60 * Math.exp(-Math.max(0, t) * 5); hd.rotation.set(0.04, 0.16 * sm(0.15, 0.5, t) - 0.05, 0.03); return look([0.22, 1.13, 0.74], [0.0, 1.18, 0.08], 27, t); },
  }[nr];
  return Object.assign((t, dt, j1, j2) => {
    U.uT.value = t + 11 * nr; for (const b of blob) b.w = 0; U.uSc.value.setRGB(0, 0, 0); boom.intensity = 0; lampT.intensity = 0; VU.uHi.value = 0; VU.uGc.value.setRGB(0, 0, 0);
    const I = day ? 0.9 : 0.16, l = U.uFl.value.set(-0.5, 0.5, -0.7).normalize(); U.uFp.value.set(X - 60, 60, -90); flare.position.copy(l).multiplyScalar(60).add(V3(X, 0, Z)); flare.target.position.set(X, 0, Z); flare.target.updateMatrixWorld(); flare.intensity = 5 * I; U.uFc.value.setRGB(1, 0.97, 0.9).multiplyScalar(5 * I); Object.assign(flare.shadow.camera, { left: -4, right: 4, top: 3, bottom: -3 }); flare.shadow.camera.updateProjectionMatrix();
    fill.intensity = day ? 2.2 : 0.25; back.intensity = 0.05; lantern.intensity = 0; scene.environmentIntensity = day ? 0.9 : 0.12; U.uHor.value = 0.02; C.lampOn(0);
    her.updateMatrixWorld(true);
    return run(t);
  }, { over: (el) => el.toDataURL('image/png') });
}
