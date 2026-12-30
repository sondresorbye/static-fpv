// Shots 2 to 9 of the opening (12 and 13 are the second and third flight), for judging story and rhythm. The same ground, light, rain and smoke as shot 1. t is counted from the start of the shot.
// She sits at X in the trench, under the antenna with the green lamp. Red is the hunter, and nothing else is red.
import { burst } from './burst.js';
import { seat } from './ground.js';
import { START, red as RP, hers as HP0, SNAP } from './clock.js';
import { body, head as headOf, NECK } from './her.js';
export function film(nr, C) {
  const { T, V3, scene, cam, U, VU, M, tank, more, men, man, soldiers, dr, blob, binf, flare, boom, back, fill, lantern, head, bm, bw, H, noise, smooth, lerp, clamp, rng } = C;
  const X = -16, Z = -2.45 + (noise(X * 0.35 + 9, 3.3) - 0.5) * 0.35, FL = -1.6, r = rng(9);
  const mesh = (g, m, p = scene) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  C.trench(scene, M, { seed: 23, x0: -30, x1: -11, all: false });
  bm.count = bw.count = 0; bm.visible = bw.visible = false;
  // --- the antenna with its lamp, and the cable down to her box
  const AX = X - 0.45, AZ = -1.2, AH = 4.4, green = new T.MeshBasicMaterial({ color: new T.Color(0.6, 14, 2.4) }), white = new T.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.7 }), dark = new T.MeshStandardMaterial({ color: 0x14161a, roughness: 0.5 });
  const c0 = scene.children.length;
  mesh(new T.CylinderGeometry(0.028, 0.035, AH, 10), M.steel).position.set(AX, AH / 2, AZ);
  for (const [y, l] of [[AH - 0.25, 0.9], [AH - 0.55, 1.2], [AH - 0.85, 0.9]]) { const o = mesh(new T.CylinderGeometry(0.012, 0.012, l, 6), M.steel); o.rotation.z = Math.PI / 2; o.position.set(AX, y, AZ); }
  const gl = mesh(new T.SphereGeometry(0.055, 14, 10), green); gl.position.set(AX, AH + 0.05, AZ); gl.castShadow = false;
  const gL = new T.PointLight(0x30ff70, 2.2, 0, 2); gL.position.copy(gl.position); scene.add(gL);
  if (nr === 2) for (const [x, z] of [[-6.5, -2.6], [-11.5, -2.5], [-21, -2.6], [-26, -2.5]]) { const b = new T.Mesh(new T.SphereGeometry(0.05, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(14, 7, 2.4) })), l = new T.PointLight(0xffa862, 7, 0, 2); b.position.set(x, 0.3, z); l.position.set(x, 0.4, z - 0.1); scene.add(b, l); } // lamps along our trench
  const mast = new T.Group(), MK = scene.children.slice(c0); mast.position.set(AX, 0, AZ); scene.add(mast); mast.updateMatrixWorld(true); if (nr === 9) for (const o of MK) mast.attach(o);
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
  for (const [x, z, yaw, pose] of (nr === 14 || nr === 17 ? [] : nr === 16 ? [[-6.6, -4.5, Math.PI, 'aim'], [-9.6, -4.7, Math.PI + 0.1, 'aim'], [-13.2, -4.5, Math.PI, 'aim']] : [[-5, -4.6, Math.PI, 'aim'], [-9.5, -4.6, Math.PI, 'aim'], [-14.1, -4.6, Math.PI, nr === 6 ? 'stand' : 'aim'], [-20.5, -4.6, Math.PI + 0.2, nr === 6 ? 'stand' : 'aim'], [-24, -4.6, Math.PI, 'aim']])) man({ x, z: nr === 9 ? z - (x === -14.1 ? 0.05 : 0.2) : z, yaw, pose, s: pose });
  const help = { alive: true, own: true, x: X - 1.0, z: -0.85, yaw: Math.PI, pose: 'kneel', s: 'kneel', y: 0, burst: 0 };
  if (nr === 5) men.push(help);
  if (nr === 14) for (const [x, z, yaw] of [[-12.3, -4.5, Math.PI], [-14.6, -4.7, Math.PI + 0.1], [-17.6, -4.6, Math.PI - 0.1]]) man({ x, z, yaw, pose: 'aim', s: 'aim', win: 1 });
  // --- the army, far away: a simple shape, many times
  const hull = new T.MeshStandardMaterial({ color: 0x15170f, roughness: 1, envMapIntensity: 0.3 });
  const N = 57, L = [], q = new T.Matrix4(), S1 = V3(1, 1, 1), Q0 = new T.Quaternion(), E9 = V3(1, 1, 1), Q1 = new T.Quaternion(), E1 = new T.Euler();
  const parts = (() => { // hull and tracks from the side, a round turret, the gun, and a cage of bars: a tank also when it is small
    const G = (g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position') n.deleteAttribute(k); return n; }, side = (p, w, x) => { const s = new T.Shape(p.map(([z, y]) => new T.Vector2(z, y))), g = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(x + w / 2, 0, 0); return G(g); }, box = (w, h, d, x, y, z, a = 0) => { const g = new T.BoxGeometry(w, h, d); g.rotateX(a); g.translate(x, y, z); return G(g); }, out = [];
    out.push(side([[-3.2, 0.75], [-3.1, 1.45], [1.5, 1.5], [3.3, 0.95], [2.8, 0.55], [-2.7, 0.5]], 2.3, 0)); for (const s of [-1, 1]) { out.push(side([[-3.3, 0.7], [-2.7, 0.08], [2.4, 0.08], [3.3, 0.65], [3.2, 0.95], [2.7, 1.12], [-3.0, 1.1]], 0.58, s * 1.42)); for (let k = 0; k < 6; k++) { const c = new T.CylinderGeometry(0.36, 0.36, 0.12, 10); c.rotateZ(Math.PI / 2); c.translate(s * 1.75, 0.45, -2.2 + k * 0.88); out.push(G(c)); } out.push(box(0.05, 0.42, 4.6, s * 1.76, 1.15, -0.2, 0.03)); }
    const tu = new T.CylinderGeometry(0.85, 1.25, 0.72, 12); tu.scale(1, 1, 1.25); tu.translate(0, 1.85, -0.2); out.push(G(tu), box(0.9, 0.5, 0.9, 0, 1.8, 1.2), box(0.6, 0.35, 0.7, 0.5, 2.3, -0.6)); const gu = new T.CylinderGeometry(0.075, 0.1, 4.4, 8); gu.rotateX(Math.PI / 2 - 0.03); gu.translate(0, 2.0, 3.4); out.push(G(gu));
    for (let k = 0; k < 7; k++) out.push(box(0.035, 0.035, 2.7, -1.2 + k * 0.4, 3.0 + 0.05 * Math.sin(k * 2), -0.2, 0.05), box(2.5, 0.035, 0.035, 0, 3.0, -1.5 + k * 0.43)); for (const [x, z] of [[1.1, 0.9], [-1.1, 0.9], [1.1, -1.3], [-1.1, -1.3]]) out.push(box(0.05, 1.1, 0.05, x, 2.5, z));
    const g = new T.BufferGeometry(), n = out.reduce((a, o) => a + o.attributes.position.array.length, 0), P = new Float32Array(n); let o = 0; for (const x of out) { P.set(x.attributes.position.array, o); o += x.attributes.position.array.length; } g.setAttribute('position', new T.BufferAttribute(P, 3)); g.computeVertexNormals(); const m = new T.InstancedMesh(g, hull, N); m.frustumCulled = false; scene.add(m); return [m]; })();
  { const g = new T.PlaneGeometry(0.16, 0.16); g.translate(0, 1.3, 3.4); const m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color: new T.Color(16, 12, 7) }), N); m.frustumCulled = false; scene.add(m); parts.push(m); }
  for (let k = 0; k < 3; k++) for (let i = 0; i < 19; i++) L.push([-85 + i * 8.2 + r() * 3 + k * 3, [-44, -66, -94][k] - r() * 9]);
  if (nr === 7) for (const l of L) if (Math.abs(l[0] + 10) < 14) l[1] = -190;
  const TK = V3(14, 0, -53), TY = tank.turret.position.y;
  if ([4, 15].includes(nr)) for (const l of L) if (Math.abs(l[0] - TK.x + 7) < 42 && l[1] > -63) l[1] -= 70;
  // the flights. A path (even speed along it), the tanks that stand by it, the blows on the beat, and which tank is hit at the end
  if (nr === 16) for (const m of [tank, ...more]) for (const s of [-1, 1]) { const l = new T.Mesh(new T.PlaneGeometry(0.2, 0.2), new T.MeshBasicMaterial({ color: new T.Color(26, 20, 12) })); l.position.set(s * 1.2, 1.25, 3.75); m.g.add(l); }
  const BEAT = 60 / 124.4444, FLY = {
    3: { D: 6 * BEAT, P: [[-13, 4, -8], [-9, 1.5, -22], [-5, 1.1, -36], [-2.4, 1.0, -48], [1.5, 1.0, -54.6], [8, 1.2, -56], [13.5, 2.6, -62], [12.5, 3.4, -71], [6.5, 2.6, -73], [4.7, 2.1, -65.5]], K: [[-7.6, -41, 0.05], [1.6, -43, -0.06], [22, -64, -0.1], [-14, -58, 0.1], [15, -89, 0], [4.6, -60.5, 0]], B: [[-15, -28, 0.4], [6.5, -38, 1.6], [-7, -56, 2.8], [19, -72, 4]] },
    12: { D: 6 * BEAT, P: [[-19, 2.4, -14], [-13.5, 1.4, -29], [-5, 1.9, -40], [1.3, 1.9, -46], [2.6, 1.7, -53], [6.4, 1.1, -60], [8.7, 1.05, -64.5], [10.6, 1.05, -70.5], [12, 1.9, -80]], K: [[-2.6, -52.5, 0.1], [5, -67.4, 0.5], [-20, -44, 0.2], [18, -58, -0.2], [16.8, -85, 0], [12.2, -84, 0]], B: [[-22, -30, 0.3], [-3.4, -53, 1.2], [15, -62, 3], [2, -74, 4.4]] },
    13: { D: 4 * BEAT, P: [[-16, 27, -38], [-11, 30, -48], [-5, 28.5, -57], [-0.5, 19, -63.5], [1.4, 3, -65.8]], K: [[-12.5, -60.6, 0], [-22, -56, 0.1], [14, -62, -0.1], [11, -80, 0], [-9, -78, 0], [1.6, -66.2, 0]], B: [[-20, -44, 0.3], [12, -52, 1.4], [-9, -70, 2.5]] },
  }[nr];
  if (FLY) for (const l of L) { for (const k of FLY.K) if (Math.hypot(l[0] - k[0], l[1] - k[1]) < 7.5) l[1] = -190; for (let i = 0; i < 60; i++) { const p = new T.CatmullRomCurve3(FLY.P.map((p) => V3(...p))).getPoint(i / 59); if (Math.hypot(l[0] - p.x, l[1] - p.z) < 5) l[1] = -190; } }
  const curve = FLY && new T.CatmullRomCurve3(FLY.P.map((p) => V3(...p)), false, 'centripetal'); if (curve) curve.arcLengthDivisions = 600;
  const rag = (g, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + k * (noise(x * 2.3 + z * 1.7 + 5, y * 2.1 + 3) - 0.5) * 2; p.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals(); return g; };
  const plate = (() => { const g = new T.PlaneGeometry(2, 1.3, 5, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), e = 1 - 0.45 * noise(x * 2.7 + 9, y * 3.1) * (Math.abs(x) > 0.9 || Math.abs(y) > 0.6 ? 1.6 : 0.3); p.setXYZ(i, x * e, y * e, 0.42 * x * x - 0.3 * y * x + 0.22 * noise(x * 3, y * 3 + 4)); } g.computeVertexNormals(); const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0x24241f, roughness: 0.55, metalness: 0.6, side: T.DoubleSide }), 280); m.frustumCulled = false; scene.add(m); return m; })(); // torn and bent, from the tank
  const wave = new T.Mesh(new T.SphereGeometry(1, 48, 24), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 n,v,w; void main(){ w=position; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: 'uniform float k; varying vec3 n,v,w; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(vec3(.75,.82,.9)*pow(f,7.)*k*(.35+.65*smoothstep(-.4,.7,sin(w.x*7.+w.y*5.)*sin(w.y*11.-w.z*6.)))*smoothstep(-.1,.25,w.y),1.); }' })); wave.frustumCulled = false; scene.add(wave); // the shock through rain and mist
  const glow = new T.PointLight(0xff7a30, 0, 0, 1.7); scene.add(glow); // the fire on the ground and on their sides
  const mud = new T.InstancedMesh(rag(new T.IcosahedronGeometry(1, 1), 0.45), M.mud, 1400); mud.frustumCulled = false; scene.add(mud); mud.visible = !!FLY || [4, 9, 15, 16].includes(nr);
  const WD = Array.from({ length: 34 }, () => { const a = r() * 6.283, s = 3 + r() * 6; return [Math.cos(a) * s, 6 + r() * 11, Math.sin(a) * s, r() * 6, 3 + r() * 9, 2 + r() * 8]; }), planks = new T.InstancedMesh(new T.BoxGeometry(0.16, 0.035, 1.3), M.wood, 34); planks.frustumCulled = false; planks.visible = nr === 9; scene.add(planks);
  const MB = Array.from({ length: 350 }, () => { const a = r() * 6.283, u = 0.3 + 0.7 * r(), s = 6 + r() * 19; return [Math.cos(a) * s * Math.sqrt(1 - u * u), s * u, Math.sin(a) * s * Math.sqrt(1 - u * u), 0.02 + Math.pow(r(), 4) * 0.16, r() * 6]; });
  // Everything that stands or drives stands on the ground: the plane through both tracks, lifted until no more than a hand's breadth is in the mud
  const E0 = new T.Euler(0, 0, 0, 'YXZ');
  const off = new Set(), spot = (m, x, z, yaw) => { m.g.userData.at = [x, z, yaw]; seat(x, z, yaw, m.g.position, m.g.rotation); };
  const place = (t) => {
    for (let i = 0; i < N; i++) { const [x, z0] = L[i], turn = nr === 16 && i % 5 !== 1, late = 0.14 * (i % 4), go = Math.max(0, t - late - (turn ? 0.9 : 0.2)), z = z0 + army * t - (nr === 16 ? 2 + 14 * go * go / (go + 0.6) : 0), yaw = turn ? (i % 2 ? 1 : -1) * Math.PI * smooth(late, late + 1.5, t) : 0; FA[i] = [x, z, yaw]; if (off.has(i) || z0 < -180) q.makeScale(0, 0, 0); else { seat(x, z, yaw, E9, E0); q.compose(E9, Q1.setFromEuler(E0), S1.set(1, 1, 1)); E9.set(1, 1, 1); } for (const m of parts) m.setMatrixAt(i, q); }
    if (FLY) [tank, ...more].forEach((m, i) => spot(m, ...FLY.K[i]));
    if (nr === 7) [tank, ...more].forEach((m, i) => { const [x, z] = [[-15.5, -72], [-3.5, -80], [-13, -96], [-6, -58], [-19, -52], [-7, -108]][i]; spot(m, x, z - 2.5 * t, Math.PI + (i % 3 - 1) * 0.12); });
    if (nr === 16) [tank, ...more].forEach((m, i) => { const [x, z] = [[-17.6, -30], [-6.5, -31], [-26, -34], [2.5, -38], [-13, -44.5], [-22, -48]][i], u = smooth(0.15 + 0.12 * i, 1.35 + 0.12 * i, t), go = Math.max(0, t - 1 - 0.12 * i); spot(m, x, z - 11 * go * go / (go + 0.5), (i % 2 ? 1 : -1) * Math.PI * u); });
    if (nr === 4 || nr === 15) { spot(tank, TK.x, TK.z, 0); more.forEach((m, i) => spot(m, TK.x + [nr === 15 ? 5.4 : 11, -9, 20, 6, 29][i], TK.z + [nr === 15 ? -1.5 : -7, -13, -15, -24, -31][i] + 2.2 * Math.min(t, 0.8), m.yaw)); }
  }, FA = [];
  // room round a tank: circles along it, and small ones along its gun
  const rings = ([x, z, yaw]) => [[-2.2, 1.95], [0, 1.95], [2.2, 1.95], [4.1, 0.5], [5.3, 0.4]].map(([d, w]) => [x + d * Math.sin(yaw), z + d * Math.cos(yaw), w]), cars = (t, list) => { place(t); const o = []; if (list !== 'far' && tank.g.visible) for (const m of [tank, ...more]) o.push(rings(m.g.userData.at)); if (list !== 'near') FA.forEach((a, i) => !off.has(i) && L[i][1] > -180 && o.push(Object.assign(rings(a), { i }))); return o; };
  const TREES = [[-7.5, -19], [-12, -27], [9.5, -24], [16, -31], [-22, -40], [-3.5, -46], [25, -44], [-30, -52]], times = [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4, 2.9, 3.4, 4.6, 6.3];
  const army = nr === 16 ? 0 : nr === 14 ? -4.2 : nr === 2 ? 2.4 : 0;
  tank.g.visible = [4, 7, 15, 16].includes(nr) || !!FLY; for (const m of more) m.g.visible = [4, 7, 15, 16].includes(nr) || !!FLY;
  const deep = ([x, z, yaw]) => { seat(x, z, yaw, E9, E0); const p = V3(0, 0, 0); let d = 0; for (let a = -1.7; a < 1.8; a += 0.42) for (let b = -3.1; b < 3.2; b += 0.62) { p.set(a, Math.abs(b) > 2.6 ? 0.45 : 0.05, b).applyEuler(E0).add(E9); d = Math.max(d, H(p.x, p.z) - p.y); } E9.set(1, 1, 1); return d > 0.33; };
  if (![5, 6, 8, 9, 17].includes(nr)) for (let t = 0; t < 3.4; t += 0.08) { place(t); FA.forEach((a, i) => { if (!off.has(i) && L[i][1] > -180 && (deep(a) || rings(a).some(([x, z, w]) => TREES.some((c) => Math.hypot(c[0] - x, c[1] - z) < w + 0.3)))) off.add(i); }); } // one that would hang on the edge of a hole, or go through a tree: gone too
  if (![5, 6, 8, 9, 17].includes(nr)) for (const t of times) for (const o of cars(t, 'far')) if (!off.has(o.i)) for (const p of cars(t)) if (p.i !== o.i && !off.has(p.i) && !(p.i > o.i) && o.some((a) => p.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < a[2] + b[2] + 0.1))) { off.add(o.i); break; } // two that would stand in each other: one goes
  // their men on foot. Each gets a way that is free, at every moment: of tanks, trees, holes, each other, and of her drone
  if ([2, 3, 4, 12, 13, 15, 16].includes(nr)) { const hit = nr === 4 || nr === 15, rr = rng(77), CS = times.map((t) => cars(t).flat()), way = FLY ? new T.CatmullRomCurve3(FLY.P.map((p) => V3(...p)), false, 'centripetal').getSpacedPoints(160).filter((p) => p.y < 3) : [], got = [];
    for (let i = 0; i < (hit ? 14 : 46); i++) for (let k = 0; k < 900; k++) { const wide = 1 + k / 60, x = (nr === 2 ? -62 + i * 2.1 + rr() * 2 : hit ? -14 + i * 2.6 : -34 + i * 1.5 + rr() * 2) + (rr() - 0.5) * wide * 2, z = hit ? -46 - rr() * 14 : -30 - rr() * 50, dx = x - TK.x, dz = z - TK.z, d = Math.hypot(dx, dz) + 0.1, near = hit && d < 17, w = near ? 0 : 0.05 + 0.08 * (i % 4), how = near ? 'prone' : i % 2 ? 'cower' : 'run', ln = C.line([[0, x, z], nr === 16 ? [8, x + 1, z - 26] : [8, x + 1, z + 11]]);
      const f = !hit ? ln : (t) => { const u = Math.max(0, t - w), e = near ? 3.2 * (1 - Math.exp(-3.2 * u)) : how === 'cower' ? 0 : 3.6 * u; return [x + (dx / d) * e, z + (dz / d) * e]; }, P = times.map((t) => f(hit ? Math.min(t, 2.1) : Math.min(t, 3.4))), free = P.every(([a, b], n) => { for (const c of CS[n]) if (Math.hypot(c[0] - a, c[1] - b) < c[2] + (near ? 1.25 : 0.75)) return false; for (const c of TREES) if (Math.hypot(c[0] - a, c[1] - b) < 0.95) return false; for (const g of got) if (Math.hypot(g[n][0] - a, g[n][1] - b) < (hit ? 2.1 : 1.1)) return false; for (const c of way) if (Math.hypot(c.x - a, c.z - b) < 1.0) return false; return true; });
      let flat = free; if (free) for (let n = 0; n < 12 && flat; n++) { const [a, b] = f(hit ? n * 0.18 : n * 0.3), s = near ? 0.9 : 0.3, y = H(a, b); for (const [e, g] of [[s, 0], [-s, 0], [0, s], [0, -s], [s * 0.7, s * 0.7], [-s * 0.7, s * 0.7], [s * 0.7, -s * 0.7], [-s * 0.7, -s * 0.7]]) if (Math.abs(H(a + e, b + g) - y) > (near ? 0.09 : 0.12)) flat = false; } if (!flat) continue; got.push(P);
      man({ own: false, f, pose: hit ? how : nr === 16 ? 'run' : 'walk', s: hit ? how : nr === 16 ? 'run' : 'walk', act: hit && ((t) => { const m = men.find((m) => m.f === f), u = Math.max(0, t - w); m.yaw = Math.atan2(dx, dz); m.air = near && u < 0.5; if (near) m.y += (0.25 + 0.2 * (i % 3)) * Math.max(0, Math.sin(Math.min(1, (u + 0.12) / 0.5) * Math.PI)); }) }); break; } }
  // --- light and what blows up
  const fire = (t, p, k = 1) => { const u = t - p[3]; if (u < 0) return; const b = k * (u < 0.02 ? u / 0.02 : Math.exp(-(u - 0.02) * 9) * 0.94 + 0.1 * Math.exp(-u * 1.2)); U.uSp.value.set(p[0], p[1], p[2]); U.uSc.value.setRGB(1, 0.5, 0.19).multiplyScalar(420 * b); boom.position.set(p[0], p[1] + 0.9, p[2]); boom.intensity = 800 * b;
    burst(blob, binf, noise, 0, 9, p[0], p[1], p[2], p[4] || 1, u, 0.3, 1); };
  // several blows: the newest gives the light, and the two newest have fire and smoke
  const fires = (t, list) => { const on = list.filter((b) => b[3] <= t); on.slice(-4).forEach((b, k, all) => { const u = t - b[3], s = b[4] || 1; if (k === all.length - 1) { const e = 1.3 * (u < 0.02 ? u / 0.02 : Math.exp(-(u - 0.02) * 9) * 0.94 + 0.12 * Math.exp(-u * 1.2)); U.uSp.value.set(b[0], b[1], b[2]); U.uSc.value.setRGB(1, 0.5, 0.19).multiplyScalar(420 * e); boom.position.set(b[0], b[1] + 0.9, b[2]); boom.intensity = 900 * e; }
    const f = all.length - 1 - k; if (f < 2) burst(blob, binf, noise, f * 7, 7, b[0], b[1], b[2], s, u, b[5] ? 1 : 0.4, b[5] ? 1 : 0.6);
    const by = (![5, 6, 8, 9, 17].includes(nr) ? [...(tank.g.visible ? [tank, ...more].map((m) => m.g.userData.at) : []), ...FA.filter((a, i) => !off.has(i) && L[i][1] > -180)] : []).filter((a) => Math.hypot(a[0] - b[0], a[1] - b[2]) < 26).map(([x, z, w]) => [x, z, Math.cos(w), Math.sin(w), H(x, z)]), inside = (x, y, z) => by.some(([a, c, C1, S9, h]) => { const p = x - a, r = z - c, u = Math.abs(p * C1 - r * S9), v = Math.abs(p * S9 + r * C1); return y < h + 3.6 && u < 2.2 && v < 4; }); // dirt does not rain through steel
    MB.forEach((m, i) => { const e = (1 - Math.exp(-0.35 * u)) / 0.35, y = b[1] + m[1] * e - 4.9 * u * u; q.compose(V3(b[0] + m[0] * e, y, b[2] + m[2] * e), Q1.setFromEuler(E1.set(m[4] + u * m[4] * 2, m[4] * 3 + u * 5, 0)), S1.set(1.7, 0.8, 0.5).multiplyScalar(y < 0 || inside(b[0] + m[0] * e, y, b[2] + m[2] * e) ? 0 : m[3])); if (b[5] && i % 5 === 0) { plate.setMatrixAt(k * 70 + i / 5, q.scale(E9.set(0.9, 1.2, 1))); q.scale(E9.set(0, 0, 0)); } mud.setMatrixAt(k * 350 + i, q); }); if (k === all.length - 1) { wave.visible = u < 0.5; wave.position.set(b[0], b[1], b[2]); wave.scale.setScalar(1 + s * 3 * (1 - Math.exp(-u * 3)) + 34 * u); wave.material.uniforms.k.value = 0.3 * Math.exp(-u * 8); glow.position.set(b[0], b[1] + 1.4 + 2 * Math.min(1, u), b[2]); glow.intensity = 1100 * s * (b[5] ? 1 : 0.4) * Math.exp(-u * 1.5) * (0.75 + 0.5 * noise(u * 14, 6)); } plate.count = all.length * 70; plate.instanceMatrix.needsUpdate = true; S1.set(1, 1, 1); mud.count = all.length * 350; mud.instanceMatrix.needsUpdate = true; }); if (!on.length) mud.count = plate.count = 0; };
  const fly = (t, no) => { // through her eyes, fast and low
    const D = FLY.D - 0.12, k = (x) => { const v = clamp(x / D, 0, 1); return v * (0.8 + 0.2 * v); }, a = curve.getPointAt(k(t)), b = curve.getPointAt(Math.min(1, k(t + 0.17))), c = curve.getPointAt(Math.min(1, k(t + 0.36))), d1 = b.clone().sub(a), d2 = c.clone().sub(b), turn = (d1.x * d2.z - d1.z * d2.x) / (d1.length() * d2.length() + 1e-3), end = V3(FLY.K[5][0], 1.7, FLY.K[5][1]);
    const to = (t < D - 0.45 ? c.clone() : c.clone().lerp(end, sm(D - 0.45, D - 0.15, t))); if (to.distanceTo(a) < 1) to.copy(end);
    look(a, to, clamp(turn * 2.1, -1.1, 1.1) + 0.05 * Math.sin(t * 8), 80, 0.004 + 0.02 * sm(D - 0.5, D, t), t);
    fires(t, FLY.B.map(([x, z, n]) => [x, 0.5, z, n * BEAT, 1.7])); put(hers, null); put(hunt, null); gog = 1; lq = 94 - 13 * t / D - 4 * no; kmh = 96 + 40 * t / D + 5 * Math.sin(t * 5); wht = t > D - 0.02 ? 1 - 6 * (t - D + 0.02) : 0; hot = null; stat = t > D + 0.045 ? 0.5 : 0.03 + 0.4 * Math.exp(-t * 9); return [0.8, no === 2 ? V3(-90, 40, -30) : V3(-34, 40, -120), V3(a.x, 0, a.z - 6), 24, 14]; };
  const light = (t, I, fp, c, wide, j1, j2) => { U.uFp.value.copy(fp); const l = U.uFl.value.copy(fp).sub(c).normalize(); l.x += j1 * 0.011; l.y += j2 * 0.011; l.normalize(); flare.position.copy(l).multiplyScalar(90).add(c); flare.target.position.copy(c); flare.target.updateMatrixWorld(); flare.color.setRGB(1, 0.965, 0.88); flare.intensity = 5.2 * I; U.uFc.value.copy(flare.color).multiplyScalar(5.2 * I); Object.assign(flare.shadow.camera, { left: -wide, right: wide, top: wide * 0.8, bottom: -wide * 0.8 }); flare.shadow.camera.updateProjectionMatrix(); fill.intensity = 0.4 + 0.5 * I; back.intensity = 0.05 + 0.34 * I; scene.environmentIntensity = 0.04 + 0.16 * I; C.lampOn(I > 0.02 ? 1 : 0); };
  const at = V3(0, 0, 0), sm = (a, b, t) => smooth(a, b, t), mix = (a, b, k) => V3(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
  const look = (p, a, roll = 0, fov = 38, sh = 0.002, t = 0) => { const n = (f, o) => (noise(t * f + o, o * 3.1) - 0.5) * 2; cam.fov = fov; cam.position.copy(p).add(V3(n(9, 4), n(11, 5), n(8, 6)).multiplyScalar(sh)); at.copy(a).add(V3(n(13, 1), n(15, 2), n(12, 7)).multiplyScalar(sh * a.distanceTo(p))); const f = V3(0, 0, 0).copy(at).sub(cam.position).normalize(); cam.up.set(0, 1, 0).applyAxisAngle(f, roll); cam.lookAt(at); cam.updateMatrixWorld(true); };
  const put = (g, p, yaw = 0, tilt = -0.3, roll = 0) => { g.visible = !!p; if (p) { g.position.copy(p); g.rotation.set(tilt, yaw, roll); g.updateMatrixWorld(true); } };
  let rush = 0, gog = 0, stat = 0, wht = 0, hot = null, blk = 0, lq = 99, kmh = 0, txt = '', on = 1;
  const HP = V3(X - 0.8, 0.42, Z); // where the hunter hangs over her
  const run = {
    2(t) { // out over the field: first back at the few, then forward at the many
      const k = sm(1.6, 4.6, t), a = lerp(0.2, Math.PI, k), p = mix([-10.5, 3.4, -11], [-8, 15, -20], sm(0, 6.5, t)), d = 14;
      look(p, V3(p.x - Math.sin(a) * d * 0.6 - (1 - k) * 2.2, lerp(0.4, p.y - 4.4, k) + 1.4 * Math.sin(k * Math.PI), p.z + Math.cos(a) * d), 0.1 * Math.sin(k * Math.PI), lerp(38, 46, k), 0.004, t);
      const s = t * 11; put(hers, V3(-14 + s * 0.27, 1.05 + s * 0.17, -4 - s * 0.75), -0.3, -0.6, 0.1);
      put(hunt, null); fires(t, [[-31, 0.4, -30, 0.35, 1.5], [6, 0.4, -46, 1.2, 1.8], [-24, 0.4, -52, 2.05, 1.7]]); for (let i = 0; i < 7; i++) if (!blob[7 + i].w) { blob[7 + i].set([-24, -7, 3, -30, -15, -2, 12][i] + 0.5 * t, 0.9, [-22, -17, -33, -44, -58, -66, -52][i], [8, 7, 10, 12, 13, 14, 12][i]); binf[7 + i].set(0.05, 0, i * 0.17, 0); } return [1, V3(-95, 40, -80), V3(-14, 0, -12), 34, 16];
    },
    3: (t) => fly(t, 0), 12: (t) => fly(t, 1), 13: (t) => fly(t, 2),
    4(t) { look(V3(TK.x - 13, 1.4, TK.z + 9.5), V3(TK.x + 0.8, 2.6 + 0.9 * t, TK.z - 1), 0, 34, 0.003 + 0.03 * Math.exp(-t * 4), t); const u = Math.max(0, t - 0.03); tank.turret.position.y = TY + Math.max(0, 7.6 * u - 4.9 * u * u); tank.turret.rotation.set(-0.7 * u, 0.5 * u, 0.9 * u); fires(t, [[TK.x, 2.0, TK.z - 1.6, -0.02, 1.7, 4.2], [TK.x + 13, 0.5, TK.z - 9, 2 * BEAT, 1.7]]); put(hers, null); put(hunt, null);  return [0.7, V3(-34, 32, -120), V3(TK.x, 0, TK.z), 22, 15]; },
    15(t) { // two that stand together: the first takes the other with it
      look(V3(TK.x - 9, 0.8, TK.z + 13), V3(TK.x + 2.5, 2.3 + 0.4 * t, TK.z - 1), 0.02, 36, 0.003 + 0.03 * Math.exp(-(t % (2 * BEAT)) * 5), t); fires(t, [[TK.x, 2.0, TK.z - 0.5, -0.02, 1.5, 4.2], [TK.x + 5.4, 2.0, TK.z - 1.5, 2 * BEAT, 2, 3.6]]); put(hers, null); put(hunt, null);  return [0.7, V3(-34, 32, -120), V3(TK.x, 0, TK.z), 22, 16]; },
    16(t) { // the whole line stops, turns and goes back, and our own see it from the edge
      look(V3(-8.6 - 0.12 * t, 2.9 - 0.1 * t, 2.2), V3(-11.5, 1.9, -40), 0, 31, 0.003 + 0.02 * Math.exp(-t * 4), t); fires(t + 0.5, [[-4, 1.5, -47, 0.4, 2.4, 2.4], [-22, 0.8, -41, 0.5 + 2 * BEAT, 1.9, 2.8]]); put(hers, V3(-13.9 + 1.1 * t, 4.4 + 0.35 * t, -20 - 9 * t), 0, -0.4, 0.1); put(hunt, null);  men.forEach((m, i) => { if (m.own) m.pose = m.s = t < 1.7 + 0.35 * (i % 3) ? 'aim' : 'stand'; });
      return [0.6, V3(-85, 34, -95), V3(-10, 0, -30), 34, 26]; },
    17(t) { // the first picture: her lamp, and down the cable to her. The red one goes the same way later
      const k = sm(0.35, 1.95, t), p = cc.getPointAt(k * 0.97); put(hers, null); put(hunt, null); look(V3(X + lerp(1.35, 1.0, k), lerp(AH + 0.25, FL + 1.75, k), lerp(AZ + 1.0, Z + 0.72, sm(0.2, 0.9, k))), V3(p.x - 0.05, p.y + 0.1 * (1 - k), p.z), 0, 42, 0.002, t); return [0.3, V3(-70, 24, -100), V3(X, 0, -3), 12, lerp(1.7, 1.7, k)]; },
    14(t) { // they think they have won. And then one light, from where the others went
      look(V3(-10.6 - 0.12 * t, 1.25, 0.2), V3(-14.6 - 0.1 * t, 2.0, -12), 0, 40, 0.0015, t); men.forEach((m, i) => { const w = [0.3, 0, 0.15][i]; m.s = m.pose = t < w ? 'aim' : (i === 1 && t < 1.9) || (i === 2 && t > 0.45 && t < 1.7) ? 'stand' : 'stand'; if (m.A) m.A.how = (i === 1 && t > 0.15 && t < 1.7) || (i === 2 && t > 0.55 && t < 1.6) ? { left: [0.2, 0.74 + 0.07 * Math.sin(t * 9 + i), 0.08], elbows: [0.75], spine: [-6, 0, 3], head: [-14, 0, 0] } : {}; if (i === 0) m.yaw = Math.PI - 2.3 * sm(0.7, 1.3, t); if (i === 2) m.yaw = Math.PI - 0.1 + 1.0 * sm(1.6, 2.2, t); });
      put(hers, V3(-9.4 + 0.5 * t, 5.4 + 0.2 * t, -46 - 5 * t), 0, -0.3); const k = Math.max(0, t - 1.4); put(hunt, k > 0 ? V3(...RP(START[14] + t)) : null, Math.PI, 0); return [0.42 - 0.03 * t, V3(-40, 26, -120), V3(-14, 0, -6), 20, 5.6]; },
    5(t) { // she holds them alone
      const p = mix([X + 3.0, FL + 1.75, Z + 0.3], [X + 1.95, FL + 1.55, Z + 0.26], sm(0, 3.75, t)); look(p, V3(X - 1, FL + 1.0 + 0.05 * t, Z - 0.1), 0, 44, 0.0025, t);
      const T0 = [1, 3.5, 6].map((n) => n * BEAT); let h = null; for (const s of T0) { const u = t - s; if (u > -0.6 && u < 0.57) h = u < 0 ? V3(X - 1.5, 0.28 + 0.1 * sm(-0.35, 0, u), Z + 0.5) : V3(X - 1.5 - 9 * u * u, 0.38 + 1.1 * u + 0.8 * u * u, Z + 0.5 - 4.2 * u * u); }
      put(hers, h, 1.1, -0.35); put(hunt, null);
      const B = [[-52, 1.6, -20, 2 * BEAT], [-44, 1.4, -21, 4 * BEAT], [-60, 1.6, -17, 5 * BEAT], [-42, 1.4, -19, 7 * BEAT]]; let b = B[0]; for (const q of B) if (t > q[3]) b = q; fire(t, [...b, 1.5, 1.6], 1.6); return [0.55, V3(-60, 34, -80), V3(X, 0, -3), 14, 3.2]; },
    7(t) { // far out over those who run. The light comes, and it does not want her drone. She throws it round, and hunts it home
      const f = START[7] + t, p = V3(...HP0(f)), q = V3(...RP(f)), a = Math.PI * sm(35.42, 36.2, f), w = 0.8 * sm(33.2, 33.9, f) * (1 - sm(35.1, 35.36, f));
      look(p, V3(p.x - Math.sin(a) * 10, p.y - 1.1, p.z - Math.cos(a) * 10).lerp(q, w).lerp(V3(X + 1, 1.8, -2), sm(36.0, 36.6, f)), -1.3 * Math.sin(sm(35.42, 36.3, f) * Math.PI) + 0.05 * Math.sin(t * 7), 72, 0.006, t); put(hers, null); put(hunt, q, Math.PI + 0.1 * Math.sin(t * 5), 0.35); if (hunt.position.distanceTo(p) < 6) rush = 1;
      const v = V3(...HP0(f + 0.05)).distanceTo(p) / 0.05; gog = 1; lq = clamp(96 - p.z * -0.38, 60, 96); kmh = 24 + v * 4.6; stat = 0.05 + 0.45 * Math.exp(-Math.pow((f - 35.4) * 6, 2)); return a > 1.6 ? [0.62, V3(-62, 30, 60), V3(p.x, 0, p.z + 10), 24, 20] : [0.6, V3(-70, 24, -140), V3(p.x, 0, p.z - 8), 22, 20]; },
    6(t) { // past the soldiers, to the lamp, and down the cable. Nothing of it is slow
      const f = START[6] + t, p = V3(...RP(f)), v = V3(...RP(f + 0.04)).sub(p); men.forEach((m) => { if (m.x === -14.1) m.pose = m.s = f > 39.38 && f < 40.6 ? 'cower' : 'stand'; if (m.x === -20.5) { m.yaw = Math.PI + 1.2 * sm(39.9, 40.2, f); m.pose = m.s = f > 40.1 ? 'point' : 'stand'; } });
      put(hunt, p, f < 40.1 ? Math.PI + v.x * 2 : lerp(Math.PI, Math.PI + 1.7, sm(40.2, 40.5, f)), f < 39.7 ? 0.5 : f < 40.45 ? -0.7 : 0.75, clamp(-v.x * 3, -0.8, 0.8)); put(hers, null);
      const L0 = V3(...RP(Math.max(39.3, f - 0.12))); look(V3(X + 2.6, 0.95, 1.3), V3(X + 1.2, 1.9, -1.4).lerp(L0, 0.35 + 0.4 * sm(39.5, 40, f)), 0, 56, 0.005 + 0.02 * Math.exp(-Math.abs(f - 39.75) * 6), t); return [0.34, V3(-70, 24, -100), V3(X, 0, -5), 18, 4.5]; },
    8(t) { // over the edge, and there she sits herself. The light comes down behind the name
      const f = START[8] + t, p = V3(...HP0(f)), q = V3(...RP(f)); put(hunt, q, lerp(Math.PI + 1.7, Math.PI * 1.5, sm(SNAP - 0.14, SNAP, f)), f < 43 ? 0.55 : lerp(0.55, -0.05, sm(43.2, 43.45, f)) - 0.35 * Math.exp(-Math.pow((f - 43.22) * 9, 2)), 0.1 * Math.sin(f * 9)); put(hers, null); gog = 1;
      look(p, V3(X - 0.6, 0.3, -2.3).lerp(V3(X - 0.1, FL + 1.42 + 0.1 * sm(42.6, 43.3, f), Z), sm(41.3, 41.85, f)), 0.35 * Math.sin(sm(41.2, 41.95, f) * 3.14) + 0.015 * Math.sin(t * 5), 70 - 15 * sm(41.8, 43.4, f), 0.004, t);
      kmh = Math.max(0, V3(...HP0(f + 0.05)).distanceTo(p) * 72); lq = 96; stat = 0.04 + 0.12 * sm(43, 43.6, f); return [0.3, V3(-70, 24, -100), V3(X, 0, -3), 12, 2.4]; },
    9(t) { // the blast, seen from the field at the very instant
      put(hers, null); put(hunt, null); on = t < 0.75 && (t < 0.3 || noise(t * 40, 3) > 0.45) ? 1 : 0; her.visible = false; mast.rotation.set(0.5 * t * t * 1.4, 0, -Math.min(1.42, 0.25 * t + 1.1 * t * t)); mast.position.y = -0.3 * Math.min(1, t);
      fires(t, [[X - 1.8, -0.6, Z - 0.2, 0, 2.0, 2.3], [X + 0.7, -0.5, Z, 0, 3.0, 1.6]]); U.uSc.value.multiplyScalar(2.6); boom.intensity *= 3; WD.forEach((m, i) => { const e = (1 - Math.exp(-0.4 * t)) / 0.4, y = -0.6 + m[1] * e - 4.9 * t * t; q.compose(V3(X + m[0] * e, y, Z + m[2] * e), Q1.setFromEuler(E1.set(m[3] + t * m[4], m[3] * 2, t * m[5])), S1.set(1, 1, y < -0.5 ? 0 : 1)); planks.setMatrixAt(i, q); }); S1.set(1, 1, 1); planks.instanceMatrix.needsUpdate = true;
      men.forEach((m) => { if (Math.abs(m.x - X) < 12) m.pose = m.s = 'prone'; }); look(V3(-8.2, 1.5, -18.8), V3(X + 1.6, 4.6, -2), 0.05 * Math.exp(-t * 3) * Math.sin(t * 31), 44, 0.004 + 0.12 * Math.exp(-t * 3.2), t); wht = clamp(1 - t * 8.5, 0, 1); hot = [X, 1.6, -4]; return [0.42 * (1 - 0.5 * sm(1.2, 2.6, t)), V3(-60, 26, 70), V3(X, 0, -5), 20, 20]; },
  }[nr];
  
  const dir = (t, dt, j1, j2) => {
    U.uT.value = t + 20 * nr; for (const b of blob) b.w = 0; U.uSc.value.setRGB(0, 0, 0); boom.intensity = glow.intensity = 0; wave.visible = false; plate.count = 0; gog = stat = wht = blk = rush = 0; txt = ''; on = 1;
    const [I, fp, c, wide, focus] = run(t * ({ 2: 2.6 }[nr] || 1));
    light(t, I * (0.93 + 0.14 * noise(t * 17, 3)), fp, c, wide, j1, j2);
    boom.target.position.copy(cam.position); boom.target.updateMatrixWorld();
    U.uHor.value = 0.09 * Math.pow(Math.max(0, noise(t * 5.3 + nr * 9, 8) - 0.45) * 1.8, 2);
    const bk = nr === 5 || (nr === 8 && t > 3 && t < 4.15); lantern.position.set(bk ? X - 2.3 : X + 3.4, bk ? FL + 1.75 : -0.35, Z + (bk ? 0.55 : 0.5)); lantern.intensity = nr === 17 ? 6 : nr === 9 ? 1.5 : bk ? 5 : 2.4;
    gl.visible = on > 0; gL.intensity = 2.2 * on; her.visible = nr !== 9 && on > 0; gg.intensity = (0.55 + 0.25 * noise(t * 9, 1)) * on * (nr === 8 ? 2.2 : nr === 17 ? 5 : 1);
    rL.position.copy(hunt.position).add(V3(0, -0.12, 0)); wl.scale.setScalar(Math.max(1, cam.position.distanceTo(hers.position) * 0.16)); const dd = cam.position.distanceTo(hunt.position); rl.scale.setScalar(Math.max(1, dd * (0.13 + 0.09 * sm(15, 35, dd)))); gl.scale.setScalar(Math.max(1, cam.position.distanceTo(gl.position) * 0.13)); rL.intensity = hunt.visible ? (nr === 8 ? 2.6 : 5) : 0; VU.uG.value.copy(rL.position); VU.uGc.value.setRGB(1, 0.06, 0.03).multiplyScalar(hunt.visible ? (nr === 8 ? 5 : 26) : 0);
if (hh) { const up = nr === 8 ? sm(2.2, 2.9, t) : 0, n = (f, o) => (noise(t * f + o, o * 3.1) - 0.5) * 2; hh.rotation.set(0.1 + 0.05 * n(1.4, 3) - 0.28 * up, 0.14 * n(1.1, 1) * (1 - up), 0.04 * n(1, 2)); hb.sticks(0.8 * n(3, 1), 0.8 * n(3.3, 2), 0.9 * n(4, 3), 0.8 * n(3.6, 4)); }
    place(t); for (const m of parts) (m.instanceMatrix.needsUpdate = true), (m.visible = ![5, 6, 8, 9, 17].includes(nr)); if (tank.g.visible) tank.roll(t * 2);
    if (nr === 7) C.sky.position.set(cam.position.x, 0, cam.position.z);
    head.intensity = 0; VU.uHi.value = 0; head.position.set(TK.x - 0.92, 1.4, TK.z + 2.6); VU.uHp.value.copy(head.position); VU.uHd.value.set(0, -0.05, 1).normalize();
    for (const m of men) { if (m.f) { const [x, z] = m.f(t), [x2, z2] = m.f(t + 0.05); m.x = x; m.z = z; m.yaw = Math.atan2(x2 - x, z2 - z); } m.y = H(m.x, m.z);
      if (m.act) m.act(t), (m.y += m.pose === 'prone' ? 0.035 : 0);
      if (m.pose === 'aim') m.burst = Math.floor(t * 9) * (Math.sin(t * 3.1 + m.x) > 0 ? 1 : 0); }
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
    // the flash is a ball of fire with a shape, white only at its heart, and it grows as it fades. Never a white sheet
    if (wht > 0) { const p = hot ? V3(...hot).project(cam) : V3(0, 0, 0), cx = (p.x + 1) * w / 2, cy = (1 - p.y) * h / 2, S = w * (hot ? 0.17 + 0.2 * (1 - wht) : 0.2 + 0.34 * (1 - wht)), Q = rng(41 + nr), lick = (n, far, size, c0, c1) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + Q(), d = S * far * (0.45 + 0.75 * Q()), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.72, q = S * size * (0.6 + 0.8 * Q()), G = g.createRadialGradient(x, y, 0, x, y, q); G.addColorStop(0, c0); G.addColorStop(0.45, c1); G.addColorStop(1, 'rgba(120,34,8,0)'); g.fillStyle = G; g.fillRect(x - q, y - q, 2 * q, 2 * q); } };
      g.globalCompositeOperation = 'screen'; g.globalAlpha = Math.min(1, wht * 1.1); g.fillStyle = 'rgba(120,66,30,.55)'; g.fillRect(0, 0, w, h); lick(70, 1.0, 0.24, 'rgba(255,120,40,.5)', 'rgba(205,70,16,.3)'); lick(46, 0.62, 0.2, 'rgba(255,196,110,.6)', 'rgba(250,130,44,.34)'); lick(20, 0.3, 0.2, 'rgba(255,244,220,.8)', 'rgba(255,208,140,.45)'); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    if (blk) (g.globalAlpha = blk), (g.fillStyle = '#000'), g.fillRect(0, 0, w, h), (g.globalAlpha = 1);
    if (txt) (g.fillStyle = '#f2efe8'), (g.textAlign = 'center'), (g.font = `500 ${21 * k}px "DejaVu Sans",sans-serif`), g.fillText(txt, w / 2, h / 2 + 6 * k);
    return cv.toDataURL('image/png');
  };
  window.CKD = { dir: true, hers, hunt, army: parts[0], planks, plate, mud, wave, her: hb, her2: hh }; // for check.js
  return dir;
}
