// The close shots of her. 20 front, goggles come down. 21 the hands. 22 from behind and the side. 23 she tears them off and looks up. 24 the goggles in the mud. 25 daylight
import { START, red } from './clock.js';
import { RC, NECK, body, goggles, head } from './her.js';
export function close(nr, C) {
  const { T, V3, scene, cam, U, VU, M, H, noise, smooth, lerp, clamp, blob, flare, boom, back, fill, lantern, head: lampT, bm, bw, men, tank, more, dr, trench } = C;
  const X = -16, Z = -2.45 + (noise(X * 0.35 + 9, 3.3) - 0.5) * 0.35, FL = -1.6, day = nr === 25;
  trench(scene, M, { seed: 23, x0: -30, x1: -11, all: false });
  bm.visible = bw.visible = dr.visible = tank.g.visible = false; for (const m of more) m.g.visible = false; men.length = 0;
  const her = new T.Group(); her.position.set(X, FL, Z); her.rotation.y = -Math.PI / 2; scene.add(her); // she looks along -x
  if (day) { M.poncho.color.set(0x8a7d68); M.glove.color.set(0xb0a898); } // wet, so darker
  const arms = nr === 20 || nr === 23 || day ? 'low' : 'hold', bd = body(M, { arms, crack: day }), hd = head(M, { gog: nr === 23 ? 'off' : 'on' }); hd.visible = !day; if (nr === 24) bd.visible = hd.visible = false;
  const lost = nr === 24 ? goggles(M, { crack: true }) : null; if (lost) { her.add(lost); lost.position.set(0.02, 0.03, 0.5); lost.rotation.set(-0.42, 0.28, 0.16); }
  const embers = new T.PointLight(0xff9a50, 0, 0, 2); her.add(embers);
  if (nr === 24) { // wet, dark mud over the gravel, a hollow where they land, and water that has the fire in it
    const g = new T.PlaneGeometry(2.6, 2.6, 260, 260); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x - 0.02, (z + 0.0) * 1.2), w = Math.hypot((x + 0.3) / 1.5, z - 0.26); p.setY(i, 0.03 + 0.05 * (noise(x * 3.1 + 4, z * 3.1 + 2) - 0.5) + 0.022 * (noise(x * 11, z * 11 + 7) - 0.5) + 0.007 * (noise(x * 41, z * 41) - 0.5) - 0.035 * Math.exp(-d * d * 60) + 0.02 * Math.exp(-Math.pow((d - 0.2) * 14, 2)) - 0.06 * Math.exp(-w * w * 26)); } g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshPhysicalMaterial({ color: 0x1a110a, roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.16 })); m.position.z = 0.5; m.receiveShadow = m.castShadow = true; her.add(m);
    const w = new T.Mesh(new T.PlaneGeometry(2.6, 2.6, 160, 160).rotateX(-Math.PI / 2), new T.MeshPhysicalMaterial({ color: 0x050403, roughness: 0.07, metalness: 0 })), q = w.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, 0.0016 * noise(q.getX(i) * 26, q.getZ(i) * 34)); w.geometry.computeVertexNormals(); w.position.set(0, 0.0, 0.5); w.receiveShadow = true; her.add(w); embers.position.set(-0.5, 0.5, -0.75); }
  her.add(bd, hd); hd.position.set(...NECK); hd.rotation.order = 'YXZ';
  const spot = (c, i, p, to, a = 0.5) => { const l = new T.SpotLight(c, i, 0, a, 0.7, 2); l.position.set(...p); l.target.position.set(...to); l.castShadow = true; l.shadow.mapSize.setScalar(day ? 4096 : 1024); l.shadow.camera.near = day ? 1 : 0.1; if (day) l.shadow.camera.far = 9; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.004; her.add(l, l.target); spots.push([l, l.position.clone()]); return l; }, spots = [];
  const F = [0, 1.2, 0.08], L = {
    20: () => [spot(0xffb27a, 2.4, [0.7, 1.25, 0.9], [0, 0.62, 0.42], 0.5), spot(0xa9c4ff, 22, [-0.6, 2.0, -0.5], [0, 0.62, 0.42]), spot(0x8fb2ff, 0.9, [-0.5, 1.0, 1.2], [0, 0.62, 0.42], 0.6)],
    27: () => [spot(0xa9c4ff, 60, [-0.42, 2.2, 0.95], F, 0.25), spot(0xc7d8ff, 26, [-0.75, 1.6, -0.75], F, 0.27), spot(0xe6c4a8, 1.0, [0.6, 0.95, 0.95], F)],
    21: () => [spot(0x8fb2ff, 1.4, [0, 1.12, 0.3], [0, 0.7, 0.36], 0.8), spot(0xffb27a, 6, [1.1, 1.3, 0.5], RC), spot(0xa9c4ff, 12, [-0.8, 1.9, 1.2], RC)],
    22: () => [spot(0xffb27a, 13, [-0.35, 2.0, -1.3], [0, 1, 0], 0.7), spot(0xa9c4ff, 60, [-0.8, 2.5, 1.3], F), spot(0xffb27a, 10, [1.0, 1.5, 1.4], F), spot(0x8fb2ff, 1.0, [0, 1.1, 0.5], RC, 0.9)],
    23: () => [spot(0xff2214, 60, [0.12, 2.3, 0.95], F, 0.6), spot(0xa9c4ff, 5, [-0.7, 2.2, -0.9], F)],
    24: () => [spot(0x8fb2ff, 1.3, [-0.35, 0.75, 0.9], [0, 0, 0.5], 0.6), spot(0xffb27a, 2.6, [0.6, 0.55, 0.15], [0, 0, 0.5], 0.7)],
    25: () => [spot(0xffe8c8, 230, [1.3, 3.2, 1.6], [0, 0.6, 0.4], 1.0), spot(0xbfd4ff, 60, [-1.2, 2.6, 0.2], [0, 0.6, 0.4], 1.1)],
    26: () => [spot(0xffb27a, 2.6, [0.72, 1.42, 0.62], F), spot(0xa9c4ff, 40, [-0.75, 2.2, -1.2], F), spot(0x7fa8ff, 0.7, [-0.2, 0.9, 0.7], F, 0.9), spot(0xff9a4a, 0, [-0.5, 2.4, 0.9], F, 0.6)],
  }[nr]?.() || [];
  if (day) for (let i = 0; i < 9; i++) { const b = new T.Mesh(new T.BoxGeometry(0.2, 0.04, 3), M.wood); b.position.set(-0.9 + i * 0.212, 0.12, 0.9); b.castShadow = b.receiveShadow = true; her.add(b); }
  if (day) { const s = new T.Mesh(new T.SphereGeometry(0.1, 24, 16), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); s.scale.set(0.9, 0.25, 1.9); s.rotation.y = 0.35; s.position.set(0.435, 0.215, 0.45); s.castShadow = true; her.add(s); } // not seen: takes a frayed scrap of light under her left arm away
  const hot = new T.Mesh(new T.SphereGeometry(0.0035, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(30, 1.2, 0.6) })); hot.visible = false; her.add(hot);
  const hunt = nr === 23 ? dr.clone(true) : null; if (hunt) { hunt.visible = true; hunt.scale.setScalar(1.75); hunt.rotation.order = 'YXZ'; her.add(hunt); const b = new T.Mesh(new T.SphereGeometry(0.035, 16, 12), new T.MeshBasicMaterial({ color: new T.Color(26, 1, 0.5) })); b.position.set(0, -0.012, -0.11); hunt.add(b); }
  // rain that has run down and hangs in drops on the edge of the hood is left to the material
  // rain close to the lens, and her breath
  her.updateMatrixWorld(true);
  const rain = C.drops(520, `uniform float uLen,uPx,uTr,uFo,uAp; uniform vec3 uLo; attribute vec4 aR; varying vec2 vQ; varying float vA; void main(){ vec3 vel=normalize(vec3(-.09,-1.,.05)); float sp=6.4+3.*fract(aR.w*17.), h=2.9;
   vec3 p=vec3((aR.x-.5)*2.8,mod(aR.y*h-uTr*sp,h)-.2,aR.z*3.4-1.7); p.xz+=vel.xz/vel.y*p.y; p=(modelMatrix*vec4(p,1.)).xyz; vel=normalize(mat3(modelMatrix)*vel); vec3 e=normalize(cross(vel,normalize(p-cameraPosition)));
   float dz=-(viewMatrix*vec4(p,1.)).z, r=.0007+.0006*fract(aR.w*53.), w=max(r,uPx*dz*1.1)+1.5*uAp*abs(dz-uFo)/uFo; vA=.55*(.4+fract(aR.w*7.))*r/w*step(.2,dz)*2.; p+=uLo*(1.-dz/uFo); p+=e*position.x*w+vel*position.y*uLen*sp*(.35+1.1*fract(aR.w*41.)*fract(aR.w*29.)); vQ=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
   'varying vec2 vQ; varying float vA; void main(){ float a=1.-abs(vQ.x*2.); gl_FragColor=vec4(vec3(.44,.52,.66)*vA*a*a*(3.-2.*a)*smoothstep(.5,.1,abs(vQ.y)),1.); }');
  her.add(rain); rain.visible = !day;
  const puff = []; if (nr === 27 || nr === 26 || nr === 22) { const c = document.createElement('canvas'), k = c.getContext('2d'); c.width = c.height = 128; const im = k.createImageData(128, 128); for (let i = 0; i < 16384; i++) { const x = (i % 128) / 64 - 1, y = ((i / 128) | 0) / 64 - 1, d = Math.max(0, 1 - Math.hypot(x, y)), v = noise(x * 2.3 + 5, y * 2.3 + 9) * 0.65 + noise(x * 5 + 1, y * 5) * 0.35; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255 * Math.min(1, d * d * 2.2 * Math.max(0, v * 1.9 - 0.35)); } k.putImageData(im, 0, 0); const tx = new T.CanvasTexture(c);
    for (let i = 0; i < 26; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: tx, color: new T.Color(0.34, 0.42, 0.56), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, rotation: i * 2.4 })); her.add(s); puff.push(s); } }
  const wet = (t) => {
    puff.forEach((s, i) => { const T0 = 2.4, u = ((t + 1.35 - i * 0.034) % T0 + T0) % T0, e = 1 - Math.exp(-u * 2.2); s.position.set(0.02 * Math.sin(i * 2.1) * (1 + 3 * e), 1.135 + 0.02 * Math.cos(i * 1.7) * (1 + 2 * e) + 0.05 * u, 0.125 + 0.30 * e * (0.7 + 0.3 * noise(i * 2.2, 4))); s.scale.setScalar(0.035 + 0.24 * e); s.material.opacity = u < 1.7 ? (nr === 27 ? 0.62 : 0.15) * Math.min(1, u * 9) * Math.exp(-u * 3.1) : 0; s.material.rotation = i * 2.4 + u * 0.5; }); };
  const hp = V3(0, 0, 0), at = V3(0, 0, 0), sm = (a, b, t) => smooth(a, b, t), n = (t, f, o) => (noise(t * f + o, o * 3.1) - 0.5) * 2;
  const look = (p, a, fov, t, sh = 0.0025) => { cam.fov = fov; her.localToWorld(hp.set(p[0] + n(t, 0.9, 4) * sh, p[1] + n(t, 1.1, 5) * sh, p[2])); her.localToWorld(at.set(a[0] + n(t, 1.2, 1) * sh, a[1] + n(t, 1, 2) * sh, a[2])); cam.position.copy(hp); cam.up.set(0, 1, 0); cam.lookAt(at); cam.updateMatrixWorld(true); return hp.distanceTo(at); };
  const run = {
    20(t) { bd.position.y = 0.0015 * Math.sin(t * 2.2); const k = sm(1.2, 1.75, t); return look([0.1, 0.98 + 0.03 * k, 1.0 - 0.06 * t], [0, 0.62 + 0.07 * k, 0.43], 20, t, 0.0015); },
    27(t) { hd.setGog(0.35 * (1 - sm(0, 0.35, t))); hd.rotation.set(0.05 - 0.05 * sm(0.4, 1.2, t), -0.04, 0); const u = t - 0.45; if (u > 0) for (let i = 0; i < 4; i++) { const p = her.localToWorld(hp.set(-0.02 + 0.03 * i, 1.13 + 0.03 * i * u + 0.05 * u, 0.2 + (0.1 + 0.07 * i) * Math.sqrt(u))); blob[i].set(p.x, p.y, p.z, 0.03 + 0.09 * Math.sqrt(u)); VU.uBi.value[i].set(5 * Math.exp(-u * 2.2) * Math.min(1, u * 6), 0, i * 0.23, 0); } return look([0.9, 1.14, 0.5 + 0.03 * t], [0.0, 1.165, 0.2], 23, t); },
    20.5(t) { const k = 1 - sm(1.35, 1.95, t); hd.setGog(k); hd.rotation.set(-0.06 * k + 0.1 * sm(1.7, 2.3, t), 0.1 * (1 - sm(0, 1.4, t)), 0.02); bd.position.y = 0.002 * Math.sin(t * 2.2); return look([0.36, 1.2, 0.98 - 0.05 * t], [0.0, 1.17, 0.08], 27, t); },
    21(t) { const f = t * 7; bd.sticks(0.7 * n(t, 3, 1), 0.8 * n(t, 3.3, 2), 0.9 * n(t, 4, 3), 0.8 * n(t, 3.6, 4)); return look([0.2, 1.06, 0.72], [0, 0.69, 0.35], 27, t, 0.003); },
    22(t) { hd.rotation.set(0.06 + 0.03 * n(t, 2, 1), 0.12 * n(t, 1.6, 2), 0.05 * n(t, 1.4, 3)); bd.sticks(0.7 * n(t, 3, 1), 0.8 * n(t, 3.3, 2), 0.9 * n(t, 4, 3), 0.8 * n(t, 3.6, 4)); return look([0.4, 1.62, -0.92 + 0.05 * t], [0.0, 0.93, 0.2], 42, t); },
    23(t) { // she has torn them off, and looks up. It is there already
      const f = START[23] + t, d = sm(43.9, 44.3, f); her.worldToLocal(hunt.position.set(...red(f))); hunt.position.x += 0.02 * Math.sin(t * 23); hunt.rotation.set(0.1 + 0.9 * d, 0, 0.12 * Math.sin(t * 13) * (1 - d)); her.localToWorld(VU.uG.value.copy(hunt.position)); VU.uGc.value.setRGB(1, 0.06, 0.03).multiplyScalar(6 + 30 * d); hd.rotation.set(0.12 - 0.6 * sm(-0.05, 0.24, t), 0.08, 0.05 * n(t, 6, 1)); L[0].intensity = 60 + 160 * d;
      return look([-0.42, 0.93, -0.42], [0.04, lerp(1.4, 1.32, d), 0.34], 46 - 6 * d, t, 0.004 + 0.02 * d); },
    24(t) { // they fall, and lie. The light in them dies
      const g = 0.36, y = t < g ? 0.9 * (1 - (t / g) ** 2) : 0.07 * Math.max(0, Math.sin(((t - g) / 0.17) * Math.PI)) * (t < g + 0.17 ? 1 : 0), r = Math.max(0, 1 - t / (g + 0.12)); lost.position.set(0.02 - 0.1 * r, 0.012 + y, 0.5); lost.rotation.set(-0.42 - 2.2 * r, 0.28 + 1.4 * r, 0.16 + 1.1 * r);
      const v = 1 - sm(0.8, 1.7, t) * (0.55 + 0.45 * (noise(t * 31, 2) > 0.5 ? 1 : 0.2)); L[0].intensity = 3.4 * Math.max(0, v); embers.intensity = 0.16 * (0.75 + 0.5 * noise(t * 11, 5)) * (1 - 0.35 * sm(1, 1.9, t)); L[1].intensity = 1.6 * (1 - 0.6 * sm(0.8, 1.9, t)) + 14 * Math.exp(-t * 3.5); return look([0.16, 0.2, 1.0 - 0.02 * t], [0.02, 0.035, 0.5], 27, t, 0.001 + 0.004 * Math.exp(-t * 2)); },
    25(t) { const on = sm(4.25, 4.85, t); L[0].intensity = 230 * (0.55 + 0.75 * noise(t * 2.6, 4)); hot.visible = t > 2.9 && t < 4.4; hot.position.set(-0.05 + 0.055 * (t - 2.9), 0.672 + 0.004 * n(t, 5, 2), 0.405); const b = Math.abs(n(t, 3.4, 6)) * 0.02 + 0.006 * n(t, 11, 2); bd.position.set(0.03 * on, b + 0.5 * on, -0.3 * on); return look([0.03, 1.17 + b * 1.4, 0.12], [0, 0.635 + b, 0.43], 31, t, 0.012); },
    26(t) { hd.setGog(0); L[3].intensity = 60 * Math.exp(-Math.max(0, t) * 5); hd.rotation.set(0.04, 0.16 * sm(0.15, 0.5, t) - 0.05, 0.03); return look([0.2, 1.17, 0.72], [0.0, 1.2, 0.1], 17, t); },
  }[nr];
  window.CKD = { dir: true, her, hunt: nr === 23 ? hunt : null }; // for check.js
  return Object.assign((t, dt, j1, j2) => {
    U.uT.value = t + 11 * nr; for (const b of blob) b.w = 0; U.uSc.value.setRGB(0, 0, 0); boom.intensity = 0; lampT.intensity = 0; VU.uHi.value = 0; VU.uGc.value.setRGB(0, 0, 0);
    const I = day ? 0.9 : 0.16, l = U.uFl.value.set(-0.5, 0.5, -0.7).normalize(); U.uFp.value.set(X - 60, 60, -90); flare.position.copy(l).multiplyScalar(60).add(V3(X, day ? FL + 0.4 : 0, Z)).add(V3(j1, j2 * 0.7, j2 * 0.8).multiplyScalar(day ? 1.8 : 0.9)); flare.target.position.set(X, day ? FL + 0.4 : 0, Z); flare.target.updateMatrixWorld(); flare.intensity = 5 * I; U.uFc.value.setRGB(1, 0.97, 0.9).multiplyScalar(5 * I); Object.assign(flare.shadow.camera, day ? { left: -2, right: 2, top: 2, bottom: -2 } : { left: -4, right: 4, top: 3, bottom: -3 }); flare.shadow.camera.updateProjectionMatrix();
    if (nr === 27) blob[0].w = 0; fill.intensity = day ? 2.2 : 0.25; back.intensity = 0.05; lantern.intensity = 0; scene.environmentIntensity = day ? 0.9 : 0.12; U.uHor.value = 0.02; C.lampOn(0);
    for (const [l, p] of spots) { const k = (day ? 0.022 : 0.035) * p.distanceTo(l.target.position); l.position.set(p.x + j1 * k, p.y + j2 * k, p.z + j1 * j2 * k); } // a lamp has a size: soft shadows
    her.updateMatrixWorld(true); wet(t);
    return run(t);
  }, { over: (el) => el.toDataURL('image/png') });
}
