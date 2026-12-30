// In the back of Bram's pickup: what the pilot sees with his own eyes, his hands, the goggles, and the place every drone starts from.
//   const B = new Bed(S)          once S.pick is there. Everything on it is fastened to the pickup
//   B.launch(threat)              for S.launch: the next drone stands on the board, turned towards the threat, and lifts off within a second
//   yield* B.intro()              the start of Last Light: his own eyes, the goggles on, static, the camera of the drone on the board, off
//   yield* B.intro(1)             the same when the film before it has ended with the goggles on: at once the camera of the drone, up out of the static
//   B.eye(t)                      {p: [x, y, z], q: Quaternion, fov} where his eyes are, t seconds into that. A film before the mission ends in
//                                 B.eye(0): it is the first picture of intro(), so there is no cut. It belongs in EVENING.jordet (clipplan.js),
//                                 which is shown before the first try only: the mission stands still while it runs, and intro() goes on from there
// The flight begins with the speed of the truck and with nothing else, see sit() in launch.js.
import * as T from 'three';
import { clamp, Geo } from '../util.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rr, R } from './stage.js';
import { hand, glass } from './hands.js';
import { nameplate } from './magpie.js';
const BOARD = [0, 1.6, -1.78], // on the truck: across the bed, behind him. x is to the left of the truck
  FEET = 0.07, // from the board to the middle of the drone
  NOSE = 0.38, // radians: it stands with its tail up, so that the camera sees the field and not the sky
  EYE = [0.08, 2.16, -0.86], // he sits on a box with his back against the cab
  SPIN = 0.75; // seconds from the picture is there until it lifts
// the start, in seconds. Skipped: straight to `dark`
const AT = { lift: 2.95, cover: 3.95, dark: 4.4, snow: 4.8, picture: 5.3, spin: 5.75, go: 6.5 };
const V = new T.Vector3(),
  Q = new T.Quaternion(),
  Q2 = new T.Quaternion(),
  M = new T.Matrix4(),
  E = new T.Euler(),
  UP = new T.Vector3(0, 1, 0),
  st = (a, b, t) => ((t = clamp((t - a) / (b - a), 0, 1)), t * t * (3 - 2 * t)),
  mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export class Bed {
  constructor(S) {
    this.S = S;
    this.G = S.G;
    this.p = S.pick;
    this.n = 0; // the number on the next drone
    const s = S.stage,
      o = this.p.o,
      wood = '#8a7350';
    // the board, a box under each end, and what he has with him
    const g = new Geo().at(0, 0, 0);
    for (let i = 0; i < 3; i++) g.box(0, BOARD[1] - 0.02, BOARD[2] + (i - 1) * 0.155, 1.5, 0.035, 0.145, i % 2 ? '#7d6846' : wood);
    for (const x of [-0.55, 0.55]) g.box(x, 1.35, BOARD[2], 0.36, 0.44, 0.44, '#4a5136').box(x, 1.46, BOARD[2] + 0.23, 0.3, 0.03, 0.02, '#33391f');
    g.box(-0.62, 1.3, -1.05, 0.42, 0.34, 0.5, '#5f5b3b').box(-0.62, 1.48, -1.05, 0.44, 0.03, 0.52, '#6e6140');
    g.cyl(0.66, 1.3, -1.02, 0.11, 0.42, '#5b5a4c', 14).cyl(0.66, 1.53, -1.02, 0.05, 0.05, '#2a2a26', 10);
    // straps from side to side
    for (const z of [-2.28, -1.36]) g.box(0, 1.555, z, 1.72, 0.012, 0.05, '#2f3026');
    if (S.wet) worn(g);
    s.mesh(g, [0, 0, 0], { to: o, mat: S.wet?.boards });
    this.chalk = chalk(this.G);
    if (S.wet) this.chalk.material.color.setScalar(0.5), (this.chalk.material.opacity = 0.75);
    this.chalk.position.set(-0.36, BOARD[1] + 0.004, BOARD[2] + 0.02);
    o.add(this.chalk);
    // seen from the air somebody sits there
    this.me = s.man(this.p.x, this.p.z, { own: 1 });
    this.me.m.dug = 1e-6; // he goes with the truck, not before it
    this.me.ride(this.p, EYE[0], 1.12, -1.05, 'sit', Math.PI);
    // his hands and the goggles, only while we look with his eyes
    this.rig = new T.Group();
    this.rig.visible = false;
    s.g.add(this.rig);
    this.hands = new T.Group();
    this.rig.add(this.hands);
    const mat = new T.MeshLambertMaterial({ vertexColors: true });
    const gog = new T.Mesh(goggles(), mat),
      l = hand(1),
      r = hand(-1);
    for (const m of [gog, l, r]) (m.receiveShadow = false), this.hands.add(m);
    this.gog = gog;
    gog.add(glass(this.G), nameplate());
  }
  // a point on the truck, in the world
  at(x, y, z) {
    V.set(x, y, z).applyQuaternion(this.p.o.quaternion).add(this.p.o.position);
    return [V.x, V.y, V.z];
  }
  speed() {
    const p = this.p,
      v = this.S.pd.sp;
    return [Math.sin(p.yaw) * v, 0, Math.cos(p.yaw) * v];
  }
  // where the drone on the board is. face(): the bearing it is turned to, as the drone counts it
  stand(face) {
    const p = this.at(BOARD[0], BOARD[1] + FEET, BOARD[2]),
      off = this.S.ahead ? Math.PI : clamp(wrap(face() - this.p.yaw), -1.75, 1.75); // 0 is straight back over the tailgate. Not into the back of the cab
    // it leans with the truck
    Q.copy(this.p.o.quaternion).multiply(Q2.setFromEuler(E.set(-NOSE, off, 0, 'YXZ')));
    return { p, q: [Q.w, Q.x, Q.y, Q.z], v: this.speed() };
  }
  launch(threat) {
    const u = () => (typeof threat === 'function' ? threat() : threat),
      face = () => {
        const t = u();
        return t ? Math.atan2(this.p.x - t.x, this.p.z - t.z) : this.p.yaw;
      };
    const a = this.S.ahead ? this.p.yaw + Math.PI : face(), // turned before it is let go, not while it spins up
      off = wrap(a - this.p.yaw),
      s = this.stand(() => this.p.yaw + off),
      begun = this.start; // the start of the mission says when
    return {
      exact: 1,
      x: s.p[0],
      y: s.p[1],
      z: s.p[2],
      yaw: a,
      v: 0,
      clear: this.p,
      ride: () => this.stand(() => this.p.yaw + off),
      go: (t) => (begun ? begun.spin : t / SPIN),
    };
  }
  // ---- his own eyes ----
  eye(t, o = {}) {
    const S = this.S,
      j = S.j1 || S.uaz,
      sp = clamp(S.pd.sp / 16, 0, 1),
      n = S.G.t,
      // his neck takes the worst of it
      bob = [0.012 * Math.sin(n * 7.3), 0.02 * Math.sin(n * 17.1) + 0.014 * Math.sin(n * 11.9), 0.01 * Math.sin(n * 9.1)].map((v) => v * sp),
      p = this.at(EYE[0] + bob[0], EYE[1] + bob[1] - 0.05 * st(AT.lift - 1, AT.lift + 0.6, t), EYE[2] + bob[2]);
    // first the one who is after us, then down at the drone, then the goggles
    const far = j && j.alive ? [j.x, j.y + 1.3, j.z] : this.at(0, 1.5, -40),
      drone = this.at(0.02, 1.42, -1.72),
      lap = this.at(0.05, 1.5, -1.62);
    let a = mix(far, drone, st(1.0, 1.5, t));
    a = mix(a, lap, st(1.9, 2.4, t));
    a = mix(a, this.at(0, 1.75, -4), st(AT.lift + 0.1, AT.cover, t));
    M.lookAt(V.set(...p), V.clone().set(...a), UP);
    const q = (o.q || new T.Quaternion()).setFromRotationMatrix(M);
    q.multiply(Q2.setFromEuler(E.set(0.012 * Math.sin(n * 13.3) * sp, 0.009 * Math.sin(n * 8.7) * sp, 0.02 * Math.sin(n * 6.1) * sp + ((S.pd.pz || 0) + S.pd.lean) * 0.4)));
    return { p, q, fov: 0.78 };
  }
  // where the hands hold the goggles, in front of the eyes: [x, y, z] in metres and how far they are turned up
  hold(t) {
    const up = st(AT.lift, AT.cover, t),
      in1 = st(AT.cover - 0.3, AT.dark, t),
      idle = 0.006 * Math.sin(this.G.t * 5.1);
    const show = st(1.55, 2.1, t); // they come up into the picture
    let p = mix([0.02, -0.52, -0.5], [0.0, -0.1, -0.36], show);
    p = mix(p, [0, -0.035, -0.3], up);
    p = mix(p, [0, -0.004, -0.085], in1);
    p[1] += idle * (1 - in1);
    return { p, a: 0.35 * (1 - up), turn: 1.95 * (1 - st(AT.lift - 0.15, AT.cover - 0.25, t)) };
  }
  *intro(cut) {
    const S = this.S,
      G = this.G,
      me = this.me.m,
      B = (this.start ||= { spin: 0, t: 0 }); // the same one all the way: after the opening the drone is on the board already, and it waits for this one
    if (cut) B.t = AT.snow - 1e-4;
    me.hide = !cut;
    const v = (S.view = { eyes: 1, t: 0, fov: 0.78, len: 99 });
    document.querySelector('#hud').classList.add('cut');
    let told = 0;
    v.shoot = (c, dt) => {
      const t = B.t;
      if (t >= AT.dark + 0.1) {
        this.rig.visible = false;
        return !cut && t < AT.snow + 0.25; // from here on it is the drone that sees. There is static over the change
      }
      const e = this.eye(t, { q: c.quaternion }),
        h = this.hold(t);
      c.position.set(...e.p);
      this.rig.visible = true;
      this.rig.position.copy(c.position);
      this.rig.quaternion.copy(c.quaternion);
      this.hands.position.set(...h.p);
      this.gog.rotation.x = h.turn; // the glass towards him first, with the crack in it. Then he turns them round
      this.hands.rotation.set(h.a, 0, 0.02 * Math.sin(G.t * 3.7));
      G.models[G.frame].visible = true; // the drone in front of him
      return true;
    };
    v.look = (u) => {
      const t = B.t,
        dark = cut ? 0 : st(AT.cover - 0.05, AT.dark, t) * (1 - st(AT.snow - 0.05, AT.snow + 0.04, t)), // a film has ended in static already, and must not blink
        n = cut ? 1 - st(AT.snow, AT.snow + 0.5, t) : t < AT.snow ? 0 : 1 - st(AT.snow + 0.35, AT.spin + 0.25, t);
      u.dark.value = Math.max(u.dark.value, dark);
      if (t > AT.snow - 0.05) u.air.value.set(n, n * 0.8, 0, 0.37 + (u.time.value % 1) * 0.01);
    };
    const I = G.input;
    this.btn = (I.buttons || []).slice();
    const s = S.stage;
    s.moves.push((dt) => {
      if (S.view !== v || S.failed) return true;
      const old = B.t;
      B.t += dt;
      const was = (t) => old < t && B.t >= t;
      // Enter, Space or a button on the radio: the goggles go on at once
      if (B.t > 0.4 && B.t < AT.cover && this.pressed()) (B.t = AT.cover), S.note('skipped');
      if (was(AT.cover)) S.snd.noise(...this.at(...EYE), 500, 220, 0.22, 0.5, 'lowpass', 1, 60); // the foam against his face
      if (was(AT.snow)) G.snd.beep && G.snd.beep(1400, 0.05, 0.06, 1), S.snd.noise(...this.at(...EYE), 5200, 3000, 0.7, 0.5, 'highpass', 0.6, 60);
      if (was(AT.snow + 0.25)) document.querySelector('#hud').classList.remove('cut');
      if (was(AT.picture) && !told) (told = 1), S.note('picture');
      B.spin = clamp((B.t - AT.spin) / (AT.go - AT.spin), 0, 1);
      if (B.t < AT.go) return false;
      this.start = null;
      S.view = null;
      this.rig.visible = false;
      me.hide = false;
      S.note('control');
      return true;
    });
    yield () => S.view !== v;
  }
  pressed() {
    const I = this.G.input,
      b = I.hasRadio ? I.buttons || [] : [],
      c = I.cal || {},
      safe = ['arm', 'load'].map((k) => (c[k] && c[k].k === 'b' ? c[k].i : -1)), // switches that stand where they stand
      was = this.btn;
    this.btn = b.slice();
    return b.some((q, i) => q && !was[i] && !safe.includes(i)) || ['Enter', 'NumpadEnter'].some((k) => I.hitKey(k));
  }
  // The next one is on the board: he has written the number on it
  next(n) {
    this.chalk.material.map.offset.x = (clamp(n, 1, 8) - 1) / 8;
  }
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// ---- shapes ----
// smooth pieces with a colour each, put together to one
const piece = (g, col, m, bump = 0) => {
  const n = g.index ? g.toNonIndexed() : g,
    P = n.attributes.position,
    N = P.count,
    c = new Float32Array(N * 3),
    k = new T.Color(col);
  for (const a of Object.keys(n.attributes)) if (a !== 'position' && a !== 'normal') n.deleteAttribute(a);
  for (let i = 0; i < N; i++) {
    // worn on what stands out, dark where dirt sits
    const x = P.getX(i),
      y = P.getY(i),
      z = P.getZ(i),
      w = 0.86 + 0.16 * Math.sin(x * 310 + z * 170) * Math.sin(y * 260 + 1) + (bump ? 0.12 * Math.sin((x + y) * 900) : 0);
    c.set([k.r * w, k.g * w, k.b * w], i * 3);
  }
  n.setAttribute('color', new T.BufferAttribute(c, 3));
  return m ? n.applyMatrix4(m) : n;
};
const pose = (x, y, z, a = 0, b = 0, c = 0, s = [1, 1, 1]) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(a, b, c, 'YXZ')), new T.Vector3(...s));
// The goggles, a box of plastic with foam on the inside. They look the way he does, along -z. Metres
function goggles() {
  const L = [],
    round = (w, h, d, r) => {
      const s = new T.Shape(),
        x = w / 2 - r,
        y = h / 2 - r;
      s.absarc(x, y, r, 0, Math.PI / 2).absarc(-x, y, r, Math.PI / 2, Math.PI).absarc(-x, -y, r, Math.PI, Math.PI * 1.5).absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
      return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 7 }).translate(0, 0, -d / 2);
    };
  L.push(piece(round(0.162, 0.088, 0.05, 0.02), '#3b3d3a', pose(0, 0, 0)));
  L.push(piece(round(0.15, 0.072, 0.008, 0.016), '#141a22', pose(0, 0.002, -0.03))); // the glass in front
  L.push(piece(round(0.156, 0.084, 0.026, 0.024), '#141414', pose(0, 0, 0.036), 1)); // foam
  L.push(piece(round(0.12, 0.05, 0.004, 0.018), '#020203', pose(0, 0.002, 0.052)));
  for (const s of [-1, 1]) {
    L.push(piece(new T.CylinderGeometry(0.0035, 0.0035, 0.075, 8), '#1b1b1b', pose(s * 0.066, 0.078, 0.004, 0, 0, -s * 0.22))); // antennas
    L.push(piece(new T.SphereGeometry(0.0095, 12, 8), '#232323', pose(s * 0.0745, 0.119, 0.004, 0, 0, 0, [1, 1.3, 1])));
    // the strap, hanging
    for (let i = 0; i < 6; i++) L.push(piece(new T.BoxGeometry(0.003, 0.03, 0.026), i % 2 ? '#50523f' : '#474936', pose(s * (0.086 + 0.004 * Math.sin(i)), -0.004 - i * 0.004, 0.03 + i * 0.024, 0.12, s * 0.12 * i, 0)));
    L.push(piece(new T.CylinderGeometry(0.006, 0.006, 0.006, 12), '#5a5b52', pose(s * 0.05, -0.047, -0.006)));
  }
  L.push(piece(new T.BoxGeometry(0.034, 0.012, 0.0015), '#b9b39c', pose(0.044, -0.033, -0.0305))); // a strip of tape
  const g = mergeGeometries(L);
  g.computeBoundingSphere();
  return g;
}
// numbers in chalk, 1 to 8, written by a man with cold hands
let TEX = null;
// after the rain, close up: ribs, rope handles and catches on the boxes, screws are in the shader (wetday.js), and what lies about on the floor
function worn(g) {
  for (const x of [-0.55, 0.55]) {
    const f = BOARD[2] + 0.222;
    for (const e of [-0.13, 0.13]) g.box(x + e, 1.35, f, 0.035, 0.42, 0.018, '#3b412b').box(x + e, 1.35, f + 0.01, 0.012, 0.012, 0.012, '#6b675c');
    g.box(x, 1.5, f, 0.36, 0.012, 0.006, '#1c1f14').box(x, 1.5, f + 0.012, 0.05, 0.06, 0.012, '#5d5a50').box(x, 1.475, f + 0.02, 0.022, 0.035, 0.014, '#7b766a');
    for (let i = 0; i < 7; i++) {
      const u = (i - 3) / 3.5;
      g.at(x + u * 0.09, 1.3 - 0.035 * (1 - u * u), f + 0.03, 0, 0, u * 0.7).box(0, 0, 0, 0.032, 0.018, 0.018, i % 2 ? '#6f6a58' : '#5c5747');
    }
    g.at(0, 0, 0);
  }
  // a coil of rope, a battery on its side, a rag
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + k,
        r = 0.125 - k * 0.012 + 0.006 * Math.sin(i * 2.3 + k);
      g.at(0.2 + Math.cos(a) * r, 1.105 + k * 0.017, -1.3 + Math.sin(a) * r, -a, 0, 0).box(0, 0, 0, 0.018, 0.018, 0.05, (i + k) % 2 ? '#746e5b' : '#625d4c');
    }
  g.at(-0.2, 1.12, -1.42, 0.5, 0, 0).box(0, 0, 0, 0.15, 0.06, 0.07, '#23272b').box(0.02, 0.031, 0, 0.07, 0.002, 0.06, '#8d8a80').box(-0.08, 0.01, 0, 0.03, 0.02, 0.02, '#6e2a1e');
  g.at(0, 0, 0);
  // torn ends on the board, and earth from boots
  for (const [x, z, w] of [[0.753, -0.13, 0.03], [-0.756, 0.02, 0.04], [0.76, 0.17, 0.05]]) g.box(x, BOARD[1] - 0.022, BOARD[2] + z, w, 0.026, 0.05, '#6b5a40');
  for (let i = 0; i < 26; i++) {
    const a = i * 2.399,
      q = (i * 0.618) % 1;
    g.at(0.05 + Math.cos(a) * 0.5 * q, 1.1, -1.25 + Math.sin(a) * 0.3 * q, a, 0, 0).box(0, 0, 0, 0.02 + 0.03 * q, 0.014, 0.018 + 0.02 * (1 - q), '#2c241b', 0.6, 0.6);
  }
  g.at(0, 0, 0);
}
function chalk(G) {
  if (!TEX) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 128;
    const g = c.getContext('2d');
    g.strokeStyle = 'rgba(236,232,220,.8)';
    g.lineCap = g.lineJoin = 'round';
    const N = ['M50 24L66 12L64 112', 'M34 34Q60 0 86 32Q90 60 34 108L94 104', 'M36 20Q90 6 84 40Q78 58 54 60Q98 62 86 94Q70 122 32 102', 'M72 12L30 76L98 74M76 46L72 116', 'M88 14L42 18L38 56Q88 44 90 80Q84 118 34 106', 'M84 12Q32 50 38 88Q48 120 78 106Q98 82 74 66Q52 62 42 80', 'M32 18L94 14L54 114M44 64L86 60', 'M64 60Q28 44 46 20Q72 2 86 26Q90 46 64 60Q26 78 40 102Q66 124 90 98Q96 72 64 60'];
    for (let i = 0; i < 8; i++)
      for (let k = 0; k < 5; k++) {
        g.save();
        g.translate(i * 128 + Math.sin(k * 5 + i) * 2.4, Math.cos(k * 7 + i) * 2.4);
        g.lineWidth = 15 - k * 2;
        g.globalAlpha = 0.5;
        g.setLineDash([9 + k * 5, 2 + k]);
        typeof Path2D !== 'undefined' && g.stroke(new Path2D(N[i]));
        g.restore();
      }
    TEX = new T.CanvasTexture(c);
    TEX.colorSpace = T.SRGBColorSpace;
    TEX.repeat.x = 1 / 8;
    TEX.anisotropy = 4;
  }
  const m = new T.Mesh(new T.PlaneGeometry(0.36, 0.36), new T.MeshLambertMaterial({ map: TEX, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = 0; // read by him, who looks back
  return m;
}
export { rr, R };
