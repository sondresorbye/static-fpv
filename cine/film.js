// Shots 2 to 9 of the opening (12 and 13 are the second and third flight), for judging story and rhythm. The same ground, light, rain and smoke as shot 1. t is counted from the start of the shot.
// She sits at X in the trench, under the antenna with the green lamp. Red is the hunter, and nothing else is red.
import { burst } from './burst.js';
import { body, head as headOf, NECK } from './her.js';
export function film(nr, C) {
  const { T, V3, scene, cam, U, VU, M, tank, more, men, man, soldiers, dr, blob, binf, flare, boom, back, fill, lantern, head, bm, bw, H, noise, smooth, lerp, clamp, rng } = C;
  const X = -16, Z = -2.45 + (noise(X * 0.35 + 9, 3.3) - 0.5) * 0.35, FL = -1.6, r = rng(9);
  const mesh = (g, m, p = scene) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  C.trench(scene, M, { seed: 23, x0: -30, x1: -11, all: false });
  bm.count = bw.count = 0; bm.visible = bw.visible = false;
  // --- the antenna with its lamp, and the cable down to her box
  const AX = X - 0.45, AZ = -1.2, AH = 4.4, green = new T.MeshBasicMaterial({ color: new T.Color(0.6, 14, 2.4) }), white = new T.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.7 }), dark = new T.MeshStandardMaterial({ color: 0x14161a, roughness: 0.5 });
  mesh(new T.CylinderGeometry(0.028, 0.035, AH, 10), M.steel).position.set(AX, AH / 2, AZ);
  for (const [y, l] of [[AH - 0.25, 0.9], [AH - 0.55, 1.2], [AH - 0.85, 0.9]]) { const o = mesh(new T.CylinderGeometry(0.012, 0.012, l, 6), M.steel); o.rotation.z = Math.PI / 2; o.position.set(AX, y, AZ); }
  const gl = mesh(new T.SphereGeometry(0.055, 14, 10), green); gl.position.set(AX, AH + 0.05, AZ); gl.castShadow = false;
  const gL = new T.PointLight(0x30ff70, 2.2, 0, 2); gL.position.copy(gl.position); scene.add(gL);
  const CB = [[AX, AH - 0.1, AZ], [AX + 0.06, 2.4, AZ - 0.05], [AX + 0.02, 0.4, AZ - 0.12], [AX, -0.1, AZ - 0.42], [AX + 0.05, -0.9, AZ - 0.55], [X - 0.35, FL + 0.35, Z + 0.35]].map((p) => V3(...p)), cc = new T.CatmullRomCurve3(CB);
  mesh(new T.TubeGeometry(cc, 60, 0.02, 8), new T.MeshStandardMaterial({ color: 0x77806f, roughness: 0.45 }));
  // her box, the case with the screen beside it, and three empty boxes
  const crate = new T.BoxGeometry(0.62, 0.42, 0.42);
  for (const [x, z, a] of [[X + 0.06, Z, 0], [X + 1.5, Z + 0.45, 0.2], [X + 2.35, Z + 0.4, -0.15], [X + 3.15, Z + 0.48, 0.1]]) { const o = mesh(crate, M.wood); o.position.set(x, FL + 0.2, z); o.rotation.y = a; }
  const kit = mesh(new T.BoxGeometry(0.3, 0.34, 0.24), dark); kit.position.set(X - 0.35, FL + 0.18, Z + 0.35);
  // --- the drones: hers with a white band, the hunter with a red lamp
  const copy = () => { const g = dr.clone(true); g.rotation.order = 'YXZ'; scene.add(g); return g; }, hers = copy(), hunt = copy();
  dr.visible = false; hers.scale.setScalar(1.3); hunt.scale.setScalar(1.75);
  { const b = mesh(new T.BoxGeometry(0.075, 0.05, 0.03), white, hers); b.position.set(0, 0.012, 0.02); const c = mesh(new T.BoxGeometry(0.2, 0.01, 0.018), white, hers); c.position.set(0, 0.004, 0.0); }
  const wl = mesh(new T.SphereGeometry(0.02, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(12, 13, 15) }), hers); wl.position.set(0, 0.03, 0.12); wl.castShadow = false;
  const red = new T.MeshBasicMaterial({ color: new T.Color(26, 1.0, 0.5) }), rl = mesh(new T.SphereGeometry(0.035, 14, 10), red, hunt); rl.position.set(0, -0.012, -0.11); rl.castShadow = false;
  const rL = new T.PointLight(0xff2010, 6, 0, 2); scene.add(rL);
  // --- she. Goggles, the light of them on her hands, a white band
  men.length = 0;
  const seen = [5, 6, 7, 8, 9, 17].includes(nr), her = new T.Group(); her.position.set(X, FL, Z); her.rotation.y = -Math.PI / 2; scene.add(her); let hh = null, hb = null;
  if (seen) { hb = body(M, { arms: nr === 17 ? 'low' : 'hold' }); hh = headOf(M, { gog: nr === 17 ? 'off' : 'on' }); hh.position.set(...NECK); hh.rotation.order = 'YXZ'; her.add(hb, hh); }
  const gg = new T.PointLight(0x6fa8ff, 0.5, 0, 2); gg.position.set(X - 0.42, FL + 0.98, Z); scene.add(gg);
  if (nr === 8) { const l = new T.PointLight(0xd8e4ff, 0.14, 0, 2); l.position.set(X - 0.62, FL + 0.98, Z + 0.24); scene.add(l); } // the lamp of her own drone, so that the name can be read
  for (const [x, z, yaw, pose] of (nr === 14 || nr === 17 ? [] : nr === 16 ? [[-6.6, -4.5, Math.PI, 'aim'], [-9.6, -4.7, Math.PI + 0.1, 'aim'], [-13.2, -4.5, Math.PI, 'aim']] : [[-5, -4.6, Math.PI, 'aim'], [-9.5, -4.6, Math.PI, 'aim'], [-14.1, -4.6, Math.PI, nr === 6 ? 'stand' : 'aim'], [-20.5, -4.6, Math.PI + 0.2, nr === 6 ? 'stand' : 'aim'], [-24, -4.6, Math.PI, 'aim']]).filter((m) => nr !== 9 || (m[0] !== -14.1 && m[0] !== -20.5))) man({ x, z, yaw, pose, s: pose });
  const help = { alive: true, own: true, x: X - 1.0, z: -0.85, yaw: Math.PI, pose: 'kneel', s: 'kneel', y: 0, burst: 0 };
  if (nr === 5) men.push(help);
  if (nr === 14) for (const [x, z, yaw] of [[-12.3, -4.5, Math.PI], [-14.6, -4.7, Math.PI + 0.1], [-17.6, -4.6, Math.PI - 0.1]]) man({ x, z, yaw, pose: 'aim', s: 'aim', win: 1 });
  if ([2, 3, 4, 12, 13, 15, 16].includes(nr)) for (let i = 0; i < ([4, 15].includes(nr) ? 14 : 46); i++) { const x = nr === 2 ? -62 + i * 2.1 + r() * 2 : [4, 15].includes(nr) ? -14 + i * 2.6 : -34 + i * 1.5 + r() * 2, z = [4, 15].includes(nr) ? -46 - r() * 12 : -30 - r() * 50; man({ own: false, f: C.line([[0, x, z], nr === 16 ? [8, x + 1, z - 26] : [8, x + 1, z + 11]]), pose: nr === 16 ? 'run' : 'walk', s: nr === 16 ? 'run' : 'walk' }); }
  // --- the army, far away: a simple shape, many times
  const hull = new T.MeshStandardMaterial({ color: 0x15170f, roughness: 1, envMapIntensity: 0.3 });
  const N = 57, L = [], q = new T.Matrix4(), S1 = V3(1, 1, 1), Q0 = new T.Quaternion(), Q1 = new T.Quaternion(), E1 = new T.Euler();
  const parts = [[3.5, 0.75, 6.6, 0, 1.15, 0], [3.3, 0.55, 5.8, 0, 0.55, 0], [2.3, 0.62, 2.7, 0, 1.85, -0.1], [0.2, 0.2, 4.6, 0, 1.95, 3.2], [2.5, 0.06, 2.6, 0, 3.0, -0.2], [0.06, 0.9, 0.06, 1.1, 2.6, 0.9], [0.06, 0.9, 0.06, -1.1, 2.6, 0.9]].map(([w, h, d, x, y, z]) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); const m = new T.InstancedMesh(g, hull, N); m.frustumCulled = false; scene.add(m); return m; });
  { const g = new T.PlaneGeometry(0.16, 0.16); g.translate(0, 1.3, 3.4); const m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color: new T.Color(16, 12, 7) }), N); m.frustumCulled = false; scene.add(m); parts.push(m); }
  for (let k = 0; k < 3; k++) for (let i = 0; i < 19; i++) L.push([-85 + i * 8.2 + r() * 3 + k * 3, [-44, -66, -94][k] - r() * 9]);
  const TK = V3(14, 0, -53), TY = tank.turret.position.y;
  if ([4, 15].includes(nr)) for (const l of L) if (Math.abs(l[0] - TK.x + 7) < 42 && l[1] > -63) l[1] -= 70;
  // the flights. A path (even speed along it), the tanks that stand by it, the blows on the beat, and which tank is hit at the end
  if (nr === 16) for (const m of [tank, ...more]) for (const s of [-1, 1]) { const l = new T.Mesh(new T.PlaneGeometry(0.2, 0.2), new T.MeshBasicMaterial({ color: new T.Color(26, 20, 12) })); l.position.set(s * 1.2, 1.25, 3.75); m.g.add(l); }
  const BEAT = 60 / 124.4444, FLY = {
    3: { D: 6 * BEAT, P: [[-13, 4, -8], [-9, 1.5, -22], [-5, 1.1, -36], [-2.4, 1.0, -48], [1.5, 1.0, -54.6], [8, 1.2, -56], [13.5, 2.6, -62], [12.5, 3.4, -71], [6.5, 2.6, -73], [4.7, 2.1, -65.5]], K: [[-7.6, -41, 0.05], [1.6, -43, -0.06], [22, -64, -0.1], [-14, -58, 0.1], [15, -89, 0], [4.6, -60.5, 0]], B: [[-15, -28, 0.4], [6.5, -38, 1.6], [-7, -56, 2.8], [19, -72, 4]] },
    12: { D: 6 * BEAT, P: [[-19, 2.4, -14], [-13.5, 1.4, -29], [-5, 1.9, -41], [1.5, 2.7, -49.5], [6, 1.1, -60], [10, 1.05, -70], [12, 1.9, -80]], K: [[1.5, -50.5, 0.1], [6.6, -67, 0], [-20, -44, 0.2], [18, -58, -0.2], [16.8, -85, 0], [12.2, -84, 0]], B: [[-22, -30, 0.3], [1.5, -50.5, 1.2], [15, -64, 3], [2, -74, 4.4]] },
    13: { D: 4 * BEAT, P: [[-16, 27, -38], [-11, 30, -48], [-5, 28.5, -57], [-0.5, 19, -63.5], [1.4, 3, -65.8]], K: [[-12.5, -60.6, 0], [-22, -56, 0.1], [14, -62, -0.1], [11, -80, 0], [-9, -78, 0], [1.6, -66.2, 0]], B: [[-20, -44, 0.3], [12, -52, 1.4], [-9, -70, 2.5]] },
  }[nr];
  if (FLY) for (const l of L) { for (const k of FLY.K) if (Math.hypot(l[0] - k[0], l[1] - k[1]) < 7.5) l[1] = -190; for (let i = 0; i < 60; i++) { const p = new T.CatmullRomCurve3(FLY.P.map((p) => V3(...p))).getPoint(i / 59); if (Math.hypot(l[0] - p.x, l[1] - p.z) < 5) l[1] = -190; } }
  const curve = FLY && new T.CatmullRomCurve3(FLY.P.map((p) => V3(...p)), false, 'centripetal'); if (curve) curve.arcLengthDivisions = 600;
  const mud = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), M.mud, 1400); mud.frustumCulled = false; scene.add(mud); mud.visible = !!FLY || [4, 15, 16].includes(nr);
  const MB = Array.from({ length: 350 }, () => { const a = r() * 6.283, u = 0.3 + 0.7 * r(), s = 6 + r() * 19; return [Math.cos(a) * s * Math.sqrt(1 - u * u), s * u, Math.sin(a) * s * Math.sqrt(1 - u * u), 0.02 + Math.pow(r(), 4) * 0.16, r() * 6]; });
  const army = nr === 16 ? 0 : nr === 14 ? -4.2 : nr === 2 ? 2.4 : 0;
  tank.g.visible = [4, 15, 16].includes(nr) || !!FLY; for (const m of more) m.g.visible = [4, 15, 16].includes(nr) || !!FLY;
  // --- light and what blows up
  const fire = (t, p, k = 1) => { const u = t - p[3]; if (u < 0) return; const b = k * (u < 0.02 ? u / 0.02 : Math.exp(-(u - 0.02) * 9) * 0.94 + 0.1 * Math.exp(-u * 1.2)); U.uSp.value.set(p[0], p[1], p[2]); U.uSc.value.setRGB(1, 0.5, 0.19).multiplyScalar(420 * b); boom.position.set(p[0], p[1] + 0.9, p[2]); boom.intensity = 800 * b;
    burst(blob, binf, noise, 0, 9, p[0], p[1], p[2], p[4] || 1, u, 0.3, 1); };
  // several blows: the newest gives the light, and the two newest have fire and smoke
  const fires = (t, list) => { const on = list.filter((b) => b[3] <= t); on.slice(-4).forEach((b, k, all) => { const u = t - b[3], s = b[4] || 1; if (k === all.length - 1) { const e = 1.3 * (u < 0.02 ? u / 0.02 : Math.exp(-(u - 0.02) * 9) * 0.94 + 0.12 * Math.exp(-u * 1.2)); U.uSp.value.set(b[0], b[1], b[2]); U.uSc.value.setRGB(1, 0.5, 0.19).multiplyScalar(420 * e); boom.position.set(b[0], b[1] + 0.9, b[2]); boom.intensity = 900 * e; }
    const f = all.length - 1 - k; if (f < 2) burst(blob, binf, noise, f * 7, 7, b[0], b[1], b[2], s, u, b[5] ? 1 : 0.4, b[5] ? 1 : 0.6);
    MB.forEach((m, i) => { const e = (1 - Math.exp(-0.35 * u)) / 0.35, y = b[1] + m[1] * e - 4.9 * u * u; q.compose(V3(b[0] + m[0] * e, y, b[2] + m[2] * e), Q1.setFromEuler(E1.set(m[4] + u * m[4] * 2, m[4] * 3 + u * 5, 0)), S1.set(1.7, 0.8, 0.5).multiplyScalar(y < 0 ? 0 : m[3])); mud.setMatrixAt(k * 350 + i, q); }); S1.set(1, 1, 1); mud.count = all.length * 350; mud.instanceMatrix.needsUpdate = true; }); if (!on.length) mud.count = 0; };
  const fly = (t, no) => { // through her eyes, fast and low
    const D = FLY.D - 0.12, k = (x) => { const v = clamp(x / D, 0, 1); return v * (0.8 + 0.2 * v); }, a = curve.getPointAt(k(t)), b = curve.getPointAt(Math.min(1, k(t + 0.17))), c = curve.getPointAt(Math.min(1, k(t + 0.36))), d1 = b.clone().sub(a), d2 = c.clone().sub(b), turn = (d1.x * d2.z - d1.z * d2.x) / (d1.length() * d2.length() + 1e-3), end = V3(FLY.K[5][0], 1.7, FLY.K[5][1]);
    const to = (t < D - 0.45 ? c.clone() : c.clone().lerp(end, sm(D - 0.45, D - 0.15, t))); if (to.distanceTo(a) < 1) to.copy(end);
    look(a, to, clamp(turn * 2.1, -1.1, 1.1) + 0.05 * Math.sin(t * 8), 80, 0.004 + 0.02 * sm(D - 0.5, D, t), t);
    fires(t, FLY.B.map(([x, z, n]) => [x, 0.5, z, n * BEAT, 1.7])); put(hers, null); put(hunt, null); gog = 1; lq = 94 - 13 * t / D - 4 * no; kmh = 96 + 40 * t / D + 5 * Math.sin(t * 5); wht = t > D - 0.02 ? 1 : 0; stat = t > D + 0.045 ? 1 : 0.03 + 0.4 * Math.exp(-t * 9); return [0.62, no === 2 ? V3(-90, 40, -30) : V3(-34, 40, -120), V3(a.x, 0, a.z - 6), 24, 14]; };
  const light = (t, I, fp, c, wide, j1, j2) => { U.uFp.value.copy(fp); const l = U.uFl.value.copy(fp).sub(c).normalize(); l.x += j1 * 0.011; l.y += j2 * 0.011; l.normalize(); flare.position.copy(l).multiplyScalar(90).add(c); flare.target.position.copy(c); flare.target.updateMatrixWorld(); flare.color.setRGB(1, 0.965, 0.88); flare.intensity = 5.2 * I; U.uFc.value.copy(flare.color).multiplyScalar(5.2 * I); Object.assign(flare.shadow.camera, { left: -wide, right: wide, top: wide * 0.8, bottom: -wide * 0.8 }); flare.shadow.camera.updateProjectionMatrix(); fill.intensity = 0.4 + 0.5 * I; back.intensity = 0.05 + 0.34 * I; scene.environmentIntensity = 0.04 + 0.16 * I; C.lampOn(I > 0.02 ? 1 : 0); };
  const at = V3(0, 0, 0), sm = (a, b, t) => smooth(a, b, t), mix = (a, b, k) => V3(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
  const look = (p, a, roll = 0, fov = 38, sh = 0.002, t = 0) => { const n = (f, o) => (noise(t * f + o, o * 3.1) - 0.5) * 2; cam.fov = fov; cam.position.copy(p).add(V3(n(9, 4), n(11, 5), n(8, 6)).multiplyScalar(sh)); at.copy(a).add(V3(n(13, 1), n(15, 2), n(12, 7)).multiplyScalar(sh * a.distanceTo(p))); const f = V3(0, 0, 0).copy(at).sub(cam.position).normalize(); cam.up.set(0, 1, 0).applyAxisAngle(f, roll); cam.lookAt(at); cam.updateMatrixWorld(true); };
  const put = (g, p, yaw = 0, tilt = -0.3, roll = 0) => { g.visible = !!p; if (p) { g.position.copy(p); g.rotation.set(tilt, yaw, roll); g.updateMatrixWorld(true); } };
  let gog = 0, stat = 0, wht = 0, blk = 0, lq = 99, kmh = 0, txt = '', on = 1;
  const HP = V3(X - 0.8, 0.42, Z); // where the hunter hangs over her
  const run = {
    2(t) { // out over the field: first back at the few, then forward at the many
      const k = sm(1.6, 4.6, t), a = lerp(0.2, Math.PI, k), p = mix([-10.5, 3.4, -11], [-8, 15, -20], sm(0, 6.5, t)), d = 14;
      look(p, V3(p.x - Math.sin(a) * d * 0.6 - (1 - k) * 2.2, lerp(0.4, p.y - 4.4, k) + 1.4 * Math.sin(k * Math.PI), p.z + Math.cos(a) * d), 0.1 * Math.sin(k * Math.PI), lerp(38, 46, k), 0.004, t);
      const s = t * 11; put(hers, V3(-14 + s * 0.27, 0.6 + s * 0.17, -4 - s * 0.75), -0.3, -0.6, 0.1);
      put(hunt, null); return [1, V3(-95, 40, -80), V3(-14, 0, -12), 34, 16];
    },
    3: (t) => fly(t, 0), 12: (t) => fly(t, 1), 13: (t) => fly(t, 2),
    4(t) { look(V3(TK.x - 13, 1.4, TK.z + 9.5), V3(TK.x + 0.8, 2.6 + 0.9 * t, TK.z - 1), 0, 34, 0.003 + 0.03 * Math.exp(-t * 4), t); const u = Math.max(0, t - 0.03); tank.turret.position.y = TY + Math.max(0, 7.6 * u - 4.9 * u * u); tank.turret.rotation.set(-0.7 * u, 0.5 * u, 0.9 * u); fires(t, [[TK.x, 2.0, TK.z - 1.6, 0.02, 1.7, 4.2], [TK.x + 13, 0.5, TK.z - 9, 2 * BEAT, 1.7]]); put(hers, null); put(hunt, null); wht = Math.max(0, 1 - t * 14); return [0.7, V3(-34, 32, -120), V3(TK.x, 0, TK.z), 22, 15]; },
    15(t) { // two that stand together: the first takes the other with it
      look(V3(TK.x - 9, 0.8, TK.z + 13), V3(TK.x + 2.5, 2.3 + 0.4 * t, TK.z - 1), 0.02, 36, 0.003 + 0.03 * Math.exp(-(t % (2 * BEAT)) * 5), t); fires(t, [[TK.x, 2.0, TK.z - 0.5, 0.02, 1.5, 4.2], [TK.x + 5.4, 2.0, TK.z - 1.5, 2 * BEAT, 2, 3.6]]); put(hers, null); put(hunt, null); wht = Math.max(0, 1 - t * 14); return [0.7, V3(-34, 32, -120), V3(TK.x, 0, TK.z), 22, 16]; },
    16(t) { // the whole line stops, turns and goes back, and our own see it from the edge
      look(V3(-8.6 - 0.12 * t, 2.9 - 0.1 * t, 2.2), V3(-11.5, 1.9, -40), 0, 31, 0.003 + 0.02 * Math.exp(-t * 4), t); fires(t + 0.5, [[-4, 1.5, -47, 0.4, 2.4, 2.4], [-22, 0.8, -41, 0.5 + 2 * BEAT, 1.9, 2.8]]); put(hers, V3(-12 + 0.5 * t, 5.4 - 0.3 * t, -26 + 5 * t), Math.PI, -0.35, 0.2); put(hunt, null); wht = Math.max(0, 1 - t * 14); men.forEach((m, i) => { if (m.own) m.pose = m.s = t < 1.7 + 0.35 * (i % 3) ? 'aim' : 'stand'; });
      return [0.6, V3(-85, 34, -95), V3(-10, 0, -30), 34, 26]; },
    17(t) { // the first picture: her lamp, and down the cable to her. The red one goes the same way later
      const k = sm(0.35, 1.95, t), p = cc.getPointAt(k * 0.97); put(hers, null); put(hunt, null); look(V3(X + lerp(1.35, 1.0, k), lerp(AH + 0.25, FL + 1.75, k), lerp(AZ + 1.0, Z + 0.72, sm(0.2, 0.9, k))), V3(p.x - 0.05, p.y + 0.1 * (1 - k), p.z), 0, 42, 0.002, t); return [0.3, V3(-70, 24, -100), V3(X, 0, -3), 12, lerp(1.7, 1.7, k)]; },
    14(t) { // they think they have won. And then one light, from where the others went
      look(V3(-10.6 - 0.12 * t, 1.25, 0.2), V3(-14.6 - 0.1 * t, 2.0, -12), 0, 40, 0.0015, t); men.forEach((m, i) => { const w = [0.3, 0, 0.15][i]; m.s = m.pose = t < w ? 'aim' : (i === 1 && t < 1.9) || (i === 2 && t > 0.45 && t < 1.7) ? 'stand' : 'stand'; if (m.A) m.A.how = (i === 1 && t > 0.15 && t < 1.7) || (i === 2 && t > 0.55 && t < 1.6) ? { left: [0.2, 0.74 + 0.07 * Math.sin(t * 9 + i), 0.08], elbows: [0.75], spine: [-6, 0, 3], head: [-14, 0, 0] } : {}; if (i === 0) m.yaw = Math.PI - 2.3 * sm(0.7, 1.3, t); if (i === 2) m.yaw = Math.PI - 0.1 + 1.0 * sm(1.6, 2.2, t); });
      put(hers, V3(-15.6 + 0.2 * Math.sin(t), 3.6 + 0.08 * Math.sin(t * 2.4), -7), Math.PI, -0.05); const k = Math.max(0, t - 1.4); put(hunt, k > 0 ? V3(-19 + 0.9 * k, 3.1 + 0.25 * k, -62 + 9 * k) : null, Math.PI, 0); if (k > 0) VU.uGc.value.multiplyScalar(1 + 5 * k); return [0.42 - 0.03 * t, V3(-40, 26, -120), V3(-14, 0, -6), 20, 5.6]; },
    5(t) { // she holds them alone
      const p = mix([X + 3.0, FL + 1.75, Z + 0.3], [X + 1.95, FL + 1.55, Z + 0.26], sm(0, 3.75, t)); look(p, V3(X - 1, FL + 1.0 + 0.05 * t, Z - 0.1), 0, 44, 0.0025, t);
      const T0 = [1, 3.5, 6].map((n) => n * BEAT); let h = null; for (const s of T0) { const u = t - s; if (u > -0.6 && u < 0.57) h = u < 0 ? V3(X - 1.5, 0.28 + 0.1 * sm(-0.35, 0, u), Z + 0.5) : V3(X - 1.5 - 9 * u * u, 0.38 + 1.1 * u + 0.8 * u * u, Z + 0.5 - 4.2 * u * u); }
      put(hers, h, 1.1, -0.35); put(hunt, null);
      const B = [[-52, 1.6, -20, 2 * BEAT], [-44, 1.4, -21, 4 * BEAT], [-60, 1.6, -17, 5 * BEAT], [-42, 1.4, -19, 7 * BEAT]]; let b = B[0]; for (const q of B) if (t > q[3]) b = q; fire(t, [...b, 1.5, 1.6], 1.6); return [0.55, V3(-60, 34, -80), V3(X, 0, -3), 14, 3.2]; },
    6(t) { // the red light comes, and it only wants her antenna
      const c = V3(X + 2.6, 0.95, 1.3), top = V3(AX - 0.55, AH + 0.35, AZ - 0.35); let p;
      if (t < 3.3) { const k = 1 - Math.pow(1 - t / 3.3, 1.7); p = V3(lerp(-15, -14.3, sm(0, 2.2, t)) + (top.x + 14.3) * sm(2.1, 3.3, t), lerp(3.4, 2.35, sm(0, 2, t)) + (top.y - 2.35) * sm(2.2, 3.3, t) + 0.1 * Math.sin(t * 2), lerp(-44, top.z, k)); men.forEach((m) => { if (m.x === -14.1) { m.pose = m.s = t > 1.35 && t < 3 ? 'cower' : 'stand'; } if (m.x === -20.5) { m.yaw = Math.PI + 1.2 * sm(2, 2.6, t); m.pose = m.s = t > 2.4 ? 'point' : 'stand'; } }); } else if (t < 4.2) p = top.clone().add(V3(0.05 * Math.sin(t * 5), 0.06 * Math.sin(t * 3.1), 0)); else { const k = sm(4.2, 6.2, t); p = cc.getPointAt(k * 0.62).add(V3(-0.5, 0.25, -0.3)); }
      put(hunt, p, lerp(Math.PI - 0.25, Math.PI + 1.3, sm(3.3, 4.2, t)), 0.05 + 0.3 * (1 - sm(2, 3.3, t)) - 0.35 * sm(4.2, 4.7, t));
      const u = t - 0.2; put(hers, u > 0 && u < 2.6 ? V3(X + 0.6 + u * 1.7, 0.3 + 2.1 * u, -3.2 - 6.2 * u * u - 2 * u) : null, -0.25, -0.5);
      look(c, V3(lerp(X + 0.6, X - 0.4, sm(2, 4, t)), lerp(1.75, 3.2, sm(1.7, 3.3, t)) - 1.6 * sm(4.4, 6, t), -1.4), 0, 50, 0.003, t); return [0.32, V3(-70, 24, -100), V3(X, 0, -5), 18, 5]; },
    7(t) { // far out, and home as fast as it goes
      const k = sm(0.7, 1.35, t), s = Math.max(0, t - 1.0), p = V3(-7 - 5 * sm(1, 3.5, t), 5.2 - 0.8 * sm(1.2, 3.4, t), -50 - 7 * Math.min(t, 1) + s * s * 8.6 + s * 3), a = Math.PI * (1 - k);
      look(p, V3(p.x + Math.sin(a) * 10 - 3 * k, p.y - 0.8 + 0.1 * k, p.z + Math.cos(a) * 10).lerp(V3(X + 1, 1.6, -2), sm(1.2, 1.9, t)), 1.45 * Math.sin(k * Math.PI) + 0.06 * Math.sin(t * 7), 72, 0.006, t); put(hers, null); put(hunt, V3(AX - 0.6, lerp(3.6, 1.6, t / 3.5), AZ - 0.7), 0); gog = 1; lq = 71 + 6 * t; kmh = 60 + 38 * s; stat = 0.05 + 0.5 * Math.exp(-Math.pow((t - 0.95) * 7, 2)); return [0.42, V3(-70, 24, -100), V3(X, 0, -5), 18, 20]; },
    8(t) { // she sees herself
      put(hunt, HP.clone().add(V3(0, 0.05 * Math.sin(t * 2.3) + 0.5 * (1 - sm(0, 2.4, t)) - 0.42 * sm(1.4, 4.4, t), 0)), Math.PI / 2 + Math.PI, -0.05);
      const own = V3(X - 1.4, FL + 1.12 + 0.03 * Math.sin(t * 3), Z + 0.05);
      if (t > 90) { put(hers, own.clone().add(V3(1.15, 0.12, 0)), -Math.PI / 2, -0.03); look(V3(X + 1.75, FL + 1.6, Z + 0.3), V3(X - 1.2, FL + 1.5, Z), 0, 52, 0.002, t); return [0.3, V3(-70, 24, -100), V3(X, 0, -3), 12, 3]; }
      put(hers, null); gog = 1; const k = sm(0, 2.3, t), p = t < 2.3 ? new T.CatmullRomCurve3([V3(-13, 4.2, -17), V3(-17.5, 2.6, -8), V3(X - 4.3, 1.0, -4.0), own]).getPoint(k) : own;
      look(p, mix([X - 1, 0.4, -2], [X - 0.1, FL + 1.42, Z], sm(0.6, 2.2, t)), 0.3 * Math.sin(k * 3.14) + 0.02 * Math.sin(t * 5), 70 - 20 * sm(1.4, 4.4, t), 0.004, t);
      if (t > 90) { const u = (t - 5.75) / 0.42; hunt.position.lerp(V3(X - 0.25, FL + 1.15, Z), Math.min(1, u * u)); hunt.rotation.x = -0.9; }
      kmh = Math.round(80 * (1 - k)); lq = 96; stat = 0.04 + 0.1 * sm(3.4, 4.8, t); return [0.3, V3(-70, 24, -100), V3(X, 0, -3), 12, 2.7]; },
    9(t) { // from outside, without a sound
      const k = clamp((t - 0.25) / 0.95, 0, 1); put(hers, null); put(hunt, t < 1.2 ? V3(X - 0.6, lerp(3.3, -0.7, k * k), Z) : null, 0); on = t < 1.24 ? 1 : 0; fire(t, [X, -0.9, Z, 1.2, 0.8, 5], 0.8); look(V3(-10.2, 1.7, -15.5), V3(X + 0.9, 1.7, -2), 0, 33, 0.0015, t); blk = sm(2.2, 2.45, t); txt = t > 3.75 ? "It doesn't hunt drones. It hunts pilots." : ''; return [0.2, V3(-70, 20, -60), V3(X, 0, -5), 16, 22]; },
  }[nr];
  
  const dir = (t, dt, j1, j2) => {
    U.uT.value = t + 20 * nr; for (const b of blob) b.w = 0; U.uSc.value.setRGB(0, 0, 0); boom.intensity = 0; gog = stat = wht = blk = 0; txt = ''; on = 1;
    const [I, fp, c, wide, focus] = run(t * ({ 2: 2.6, 6: 6 / 5.786, 7: 3.5 / 3.857 }[nr] || 1));
    light(t, I * (0.93 + 0.14 * noise(t * 17, 3)), fp, c, wide, j1, j2);
    boom.target.position.copy(cam.position); boom.target.updateMatrixWorld();
    U.uHor.value = 0.09 * Math.pow(Math.max(0, noise(t * 5.3 + nr * 9, 8) - 0.45) * 1.8, 2);
    const bk = nr === 5 || (nr === 8 && t > 3 && t < 4.15); lantern.position.set(bk ? X - 2.3 : X + 3.4, bk ? FL + 1.75 : -0.35, Z + (bk ? 0.55 : 0.5)); lantern.intensity = nr === 17 ? 6 : nr === 9 ? 1.5 : bk ? 5 : 2.4;
    gl.visible = on > 0; gL.intensity = 2.2 * on; her.visible = on > 0; gg.intensity = (0.55 + 0.25 * noise(t * 9, 1)) * on * (nr === 8 ? 2.2 : nr === 17 ? 5 : 1);
    rL.position.copy(hunt.position).add(V3(0, -0.12, 0)); wl.scale.setScalar(Math.max(1, cam.position.distanceTo(hers.position) * 0.16)); const dd = cam.position.distanceTo(hunt.position); rl.scale.setScalar(Math.max(1, dd * (0.13 + 0.09 * sm(15, 35, dd)))); gl.scale.setScalar(Math.max(1, cam.position.distanceTo(gl.position) * 0.13)); rL.intensity = hunt.visible ? (nr === 8 ? 2.6 : 5) : 0; VU.uG.value.copy(rL.position); VU.uGc.value.setRGB(1, 0.06, 0.03).multiplyScalar(hunt.visible ? (nr === 8 ? 5 : 26) : 0);
if (hh) { const up = nr === 8 ? sm(2.2, 2.9, t) : 0, n = (f, o) => (noise(t * f + o, o * 3.1) - 0.5) * 2; hh.rotation.set(0.1 + 0.05 * n(1.4, 3) - 0.28 * up, 0.14 * n(1.1, 1) * (1 - up), 0.04 * n(1, 2)); hb.sticks(0.8 * n(3, 1), 0.8 * n(3.3, 2), 0.9 * n(4, 3), 0.8 * n(3.6, 4)); }
    for (let i = 0; i < N; i++) { const [x, z0] = L[i], turn = nr === 16 && i % 3 === 0, late = 0.25 * (i % 4), go = Math.max(0, t - late - (turn ? 0.9 : 0.2)), z = z0 + army * t - (nr === 16 ? 2 + 9 * go * go / (go + 0.7) : 0), y = H(x, z); q.compose(V3(x, y, z), turn ? Q1.setFromEuler(E1.set(0, (i % 2 ? 1 : -1) * Math.PI * sm(late, late + 1.5, t), 0)) : Q0, S1); for (const m of parts) m.setMatrixAt(i, q); } for (const m of parts) (m.instanceMatrix.needsUpdate = true), (m.visible = ![5, 6, 8, 9, 17].includes(nr));
    if (tank.g.visible) { tank.g.position.set(TK.x, H(TK.x, TK.z), TK.z + 0); tank.g.rotation.x = 0; tank.roll(t * 2); }
    if (FLY) [tank, ...more].forEach((m, i) => { const [x, z, a] = FLY.K[i]; m.g.position.set(x, H(x, z) + 0.02, z); m.g.rotation.set(0, a, 0); });
    if (nr === 16) [tank, ...more].forEach((m, i) => { const [x, z] = [[-15.5, -27], [-8.5, -31], [-20.5, -34], [-4, -38], [-13, -40], [-25, -42]][i] || [0, -190], u = sm(0.15 + 0.12 * i, 1.35 + 0.12 * i, t), go = Math.max(0, t - 1 - 0.12 * i), zz = z - 5 * go * go / (go + 0.5) * 1.6; m.g.position.set(x, H(x, zz) + 0.02, zz); m.g.rotation.set(0, (i % 2 ? 1 : -1) * Math.PI * u, 0); });
    if (nr === 4 || nr === 15) more.forEach((m, i) => { m.g.position.set(TK.x + [nr === 15 ? 5.4 : 11, -9, 20, 6, 29][i], 0.1, TK.z + [nr === 15 ? -1.5 : -7, -13, -15, -24, -27][i] + 2.2 * Math.min(t, 0.8)); m.g.rotation.y = m.yaw; });
    head.intensity = 0; VU.uHi.value = 0; head.position.set(TK.x - 0.92, 1.4, TK.z + 2.6); VU.uHp.value.copy(head.position); VU.uHd.value.set(0, -0.05, 1).normalize();
    for (const m of men) { if (m.f) { const [x, z] = m.f(t), [x2, z2] = m.f(t + 0.05); m.x = x; m.z = z; m.yaw = Math.atan2(x2 - x, z2 - z); } m.y = H(m.x, m.z); if (m.pose === 'aim') m.burst = Math.floor(t * 9) * (Math.sin(t * 3.1 + m.x) > 0 ? 1 : 0); }
    if (dt > 0) soldiers.update(men, dt, { active: false });
    return focus;
  };
  // what the goggles write, static, the white and the black
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), nz = document.createElement('canvas'), ng = nz.getContext('2d'); nz.width = 320; nz.height = 134;
  dir.over = (el, t) => {
    const w = (cv.width = el.width), h = (cv.height = el.height), k = h / 402, R = rng(Math.round(t * 999) + 7);
    g.drawImage(el, 0, 0);
    if (gog) {
      g.fillStyle = '#e9efe6'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 3 * k; g.font = `600 ${15 * k}px monospace`;
      const T2 = (s, x, y, a = 'left') => { g.textAlign = a; g.strokeText(s, x, y); g.fillText(s, x, y); };
      T2('LQ ' + Math.round(lq), 34 * k, 34 * k); T2('ACRO', w - 34 * k, 34 * k, 'right'); T2(Math.round(kmh) + ' km/h', 34 * k, h - 26 * k); T2('15.' + (8 - (nr % 5)) + 'V', w - 34 * k, h - 26 * k, 'right'); T2('+', w / 2, h / 2 + 5 * k, 'center');
    }
    if (stat > 0) { const d = ng.createImageData(320, 134); for (let y = 0, i = 0; y < 134; y++) { const rw = R() < stat * 0.9 ? 1 : 0.25; for (let x = 0; x < 320; x++, i += 4) { const v = 40 + R() * 190; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = stat >= 1 ? 255 : R() < stat * 0.8 * rw ? 60 + 190 * Math.min(1, stat * 2) : 0; } } ng.putImageData(d, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(nz, 0, 0, w, h); }
    if (wht) (g.globalAlpha = wht), (g.fillStyle = '#fffaf0'), g.fillRect(0, 0, w, h), (g.globalAlpha = 1);
    if (blk) (g.globalAlpha = blk), (g.fillStyle = '#000'), g.fillRect(0, 0, w, h), (g.globalAlpha = 1);
    if (txt) (g.fillStyle = '#f2efe8'), (g.textAlign = 'center'), (g.font = `500 ${21 * k}px "DejaVu Sans",sans-serif`), g.fillText(txt, w / 2, h / 2 + 6 * k);
    return cv.toDataURL('image/png');
  };
  return dir;
}
