// The first twenty seconds of the opening: a lamp, a map of the valley, and a pencil. In between two looks at the real thing: their
// column on the road, and a street in Ostrey with lights in the windows and then without.
// The map is drawn from the ground of the game itself, so what the pencil shows is where the missions are.
import { clamp, smooth, rng } from '../util.js';
import { THEM, US, PRINTED } from '../names.js';
import { town, townLight } from './town.js';
import { neighbours } from './neighbours.js';
import { roadX } from '../world.js';
import './bus.js';
const DAY = { top: [0.05, 0.07, 0.12], hor: [0.26, 0.2, 0.17], air: [0.1, 0.09, 0.095], sun: [1, 0.6, 0.35], sky: [0.7, 0.75, 1], i: 0.5, h: 0.5, fog: 0.0022, cov: 0.3, cum: 0.3, wisp: 0.6, cl: [0.3, 0.3], az: 3.7, el: 0.05, wind: 2, turb: 0.2, exp: 1.1, sat: 0.7 },
  state = (w, o) => ({ sun: w.sun, i: w.i, sky: w.sky, h: w.h, fog: w.air, d: w.fog, mist: 0, exp: w.exp, murk: 1e9, wind: w.wind, turb: w.turb, ...o }),
  COLUMN = 8.4, // the cuts, in seconds
  WARM = 10.3,
  EMPTY = 12.9,
  BACK = 15.4,
  LEN = 20,
  KINDS = ['tank', 'ifv', 'truck', 'truck', 'tank', 'flatbed', 'truck', 'uaz', 'ifv', 'truck', 'truck', 'tank', 'truck', 'flatbed', 'truck', 'ifv', 'truck', 'truck'];
export function map(F) {
  const { G, S } = F,
    h = (x, z, a = 0) => G.world.height(x, z) + a,
    T0 = [-325, 562];
  let c, sheet, V, bus, folk,
    scratch = 0;
  const writes = (t) => (t > 0.25 && t < 7.9 && !(t > 3.4 && t < 3.6)) || (t > BACK + 0.1 && t < 19.3);
  return {
    len: LEN,
    sound: 'map',
    open() {
      F.clear();
      S.sky.start(DAY, state(DAY));
      S.snd.ambience({ birds: 0, wind: 0, muffle: 0, rain: 0 });
      S.town = town(G.world);
      S.town.raise(S.stage);
      V = KINDS.map((k, i) => {
        const v = G.units.vehicle(k, 0, 0, 0);
        v.i = i;
        return v;
      });
      bus = G.units.vehicle('bus', ...street(-41, 4.2), -1.2);
      bus.place();
      folk = neighbours(at, [-64.6, 12.1]);
      folk.g.visible = false;
      folk.g.name = 'opening';
      G.scene.add(folk.g);
      c = F.card = document.createElement('canvas');
      c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;background:#000';
      document.querySelector('#hud').before(c); // the words are written over it
      sheet = paper(G, c);
      column(0);
      G.warm();
    },
    cues: [
      [0.05, () => click(3)],
      [2.0, F.say('in.river')],
      [5.35, F.say('in.wants')], // the names are written while she says them
      [WARM, () => S.snd.ambience({ birds: 0.5, wind: 0.1 })],
      [11.4, F.say('in.ostrey')],
      [EMPTY, () => S.snd.ambience({ birds: 0, wind: 0.5 })],
      [BACK, () => S.snd.ambience({ wind: 0 })],
      [BACK + 0.5, F.say('in.nine')],
      [19.55, () => click(0.7)],
    ],
    step(t, dt) {
      const X = G.threats.fx;
      X.begin();
      if (t > COLUMN - 0.5 && t < WARM) column(t - 6.5, dt); // the first one is already close
      const warm = t < EMPTY,
        on = t >= WARM && t < BACK;
      folk.g.visible = on;
      if (on) {
        folk.step(warm ? t - WARM : null);
        // the same street twice. First somebody is at home
        const w = warm ? { i: 0.7, h: 0.4, sun: [1, 0.56, 0.3], sky: [0.6, 0.68, 1], fog: [0.13, 0.095, 0.085], d: 0.002, exp: 1.12 } : { i: 0.06, h: 0.5, sun: [0.6, 0.7, 0.8], sky: [0.66, 0.74, 0.84], fog: [0.1, 0.11, 0.125], d: 0.0045, exp: 1.02 };
        Object.assign(S.sky.now, w);
        townLight.uSunD.value.copy(G.world.sunDir);
        townLight.uSunC.value.setRGB(...w.sun.map((v) => v * w.i * 1.1));
        townLight.uSkyC.value.setRGB(...w.sky.map((v) => v * w.h));
        townLight.uLit.value = warm ? 1.1 : 0;
        townLight.uHome.value = warm ? 0.62 : 0;
        townLight.uLift.value = 1;
        const near = S.town.lamps
          .map((l) => [Math.hypot(l[0] - T0[0] + 55, l[2] - T0[1] - 10), l])
          .sort((a, b) => a[0] - b[0])
          .slice(0, 8);
        near.forEach(([, l], i) => {
          townLight.uWarm.value[i].set(l[0], l[1] - 0.4, l[2], warm ? 1.5 : 0);
          if (warm) S.sky.glow.add(l[0], l[1], l[2], 0.5, [1.6, 0.9, 0.35], 0.3);
        });
        bus.o.visible = !warm;
        if (!warm) {
          // the last bus stands there with its engine on
          for (const e of [-0.88, 0.88]) {
            const a = Math.sin(bus.yaw),
              b = Math.cos(bus.yaw),
              p = [bus.x + a * 5.3 + b * e, bus.y + 1, bus.z + b * 5.3 - a * e];
            S.sky.glow.add(...p, 0.2, [2.6, 2.2, 1.5], 0.3);
            S.sky.glow.add(...p, 1, [0.12, 0.1, 0.07], 0.3);
          }
        }
      }
      S.stage.update(dt);
      X.end();
      F.engines = t > COLUMN && t < WARM ? V : on && !warm ? [bus] : [];
      const flat = t < COLUMN || t > BACK;
      c.style.opacity = flat ? 1 : 0;
      if (flat) sheet(t);
      // the pencil on the paper: one short stroke after the other
      if (flat && dt && writes(t) && (scratch -= dt) < 0) {
        scratch = 0.09 + Math.random() * 0.1;
        S.snd.noise(...G.cam.position, 2300 + Math.random() * 1200, 3600, 0.1 + Math.random() * 0.06, 0.7, 'bandpass', 0.9, 60);
      }
    },
    shoot(cam, t) {
      if (t < WARM) {
        const u = t - 6.5,
          x = roadX(-120) + 8.5;
        cam.position.set(x, h(x, -112, 1.5), -112);
        cam.lookAt(roadX(-190) + 1, h(roadX(-190), -190, 2.2), -190);
        // the ground shakes when the first one comes near
        const k = 0.0035 * smooth(0, 3, u);
        cam.rotateX(k * Math.sin(u * 47));
        cam.rotateZ(k * Math.sin(u * 39 + 1));
        F.fov = 0.46;
      } else {
        const u = (t - WARM) * 0.12;
        cam.position.set(...at(-79.5 + u, 21 - u * 0.4, 2.0));
        cam.lookAt(...at(-40, 3, 4.4));
        F.fov = 0.6;
      }
    },
    look(u, t) {
      if (t < COLUMN || t > BACK) u.dark.value = 1;
    },
    close() {
      c.remove();
      G.scene.remove(folk.g);
      folk.free();
      townLight.uHome.value = 0;
      F.engines = null;
      S.town = null;
    },
  };
  function street(u, v) {
    return [T0[0] + u, T0[1] + v];
  }
  function at(u, v, y) {
    const [x, z] = street(u, v);
    return [x, h(x, z, y), z];
  }
  function click(k) {
    S.snd.noise(...G.cam.position, 3600, 1800, 0.03, k, 'bandpass', 2, 60);
  }
  function column(t, dt = 0) {
    for (const v of V) {
      const z = -171 - v.i * 14 + t * 11;
      v.x = roadX(z);
      v.z = z;
      v.yaw = Math.atan2(roadX(z + 4) - roadX(z), 4);
      v.v = 11;
      v.place();
      if (!dt) for (let i = 0; i < 12; i++) v.place();
      const a = Math.sin(v.yaw),
        b = Math.cos(v.yaw),
        l = v.d.size[2] / 2 + 0.05,
        w = v.d.size[0] * 0.36;
      for (const e of [-w, w]) {
        const p = [v.x + a * l + b * e, v.y + 1.05, v.z + b * l - a * e];
        S.sky.glow.add(...p, 0.15, [3, 2.6, 1.9], 0.4);
        S.sky.glow.add(...p, 0.8, [0.09, 0.075, 0.05], 0.3);
      }
      v.dust += dt * 11;
      if (v.dust > 2.2) (v.dust = 0), G.fx.emit(v.x + (Math.random() - 0.5) * 2, v.y + 0.4, v.z - 3, 0.6, 0.9, -1, 0.9, 4, 3, [0.3, 0.26, 0.2], [0.36, 0.32, 0.26], 0.34, { drag: 0.7 });
    }
  }
}
// ---- the map on the table ----
// Returns draw(t). The sheet with everything that is printed is made once, what the pencil does is drawn on it in every picture
function paper(G, c) {
  const d = Math.min(1, 1700 / innerWidth) * Math.min(1.5, devicePixelRatio || 1),
    W = (c.width = Math.round(innerWidth * d)),
    H = (c.height = Math.round(innerHeight * d)),
    g = c.getContext('2d'),
    k = Math.max(W / 2044, H / 1150),
    cx = -260,
    cz = 372,
    w = Math.ceil(W * 1.2),
    q = Math.ceil(H * 1.25),
    m = document.createElement('canvas'),
    R = rng(7),
    X = (x, z) => [(x - cx) * k, (z - cz) * k];
  m.width = w;
  m.height = q;
  const M = m.getContext('2d'),
    im = M.createImageData(w, q),
    st = 4,
    gw = Math.ceil(w / st) + 2,
    gh = Math.ceil(q / st) + 2,
    B = new Float32Array(gw * gh);
  const land = G.world.constructor.prototype.height; // without the floor of the town
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) B[j * gw + i] = land.call(G.world, (i * st - w / 2) / k + cx, (j * st - q / 2) / k + cz);
  const N = new Float32Array(130 * 80).map(R),
    soft = (A, s, n, x, y) => {
      const i = x | 0,
        j = y | 0,
        u = x - i,
        v = y - j,
        f = (a, b) => A[(b % n) * s + (a % s)];
      return (f(i, j) * (1 - u) + f(i + 1, j) * u) * (1 - v) + (f(i, j + 1) * (1 - u) + f(i + 1, j + 1) * u) * v;
    },
    e1 = 1.7 * k,
    row = new Int16Array(w + 4),
    old = new Int16Array(w + 4),
    fx = [w * 0.26, w * 0.5, w * 0.75],
    fy = [q * 0.36, q * 0.68];
  for (let y = 0; y < q; y++) {
    old.set(row);
    for (let x = 0; x < w; x++) row[x] = Math.floor(soft(B, gw, gh, x / st, y / st) / 2.5);
    for (let x = 0; x < w; x++) {
      const lv = row[x],
        a = lv * 2.5,
        edge = row[x + Math.ceil(e1)] !== lv || (y && old[x] !== lv),
        low = clamp((-6 - a) / 14, 0, 1),
        p = 0.8 + 0.1 * (soft(N, 130, 80, x / 90, y / 90) - 0.5) + 0.07 * (soft(N, 130, 80, x / 14, y / 14) - 0.5) + 0.05 * (R() - 0.5);
      let r = p - 0.09 * low,
        s = p * 0.955 - 0.05 * low,
        b = p * 0.83,
        f = 0;
      if (edge) {
        const n = lv % 4 === 0 ? 0.3 : 0.15;
        r -= n * 0.75;
        s -= n * 0.95;
        b -= n * 1.15;
      }
      for (const v of fx) f += fold(Math.abs(x - v - 3 * Math.sin(y * 0.02)));
      for (const v of fy) f += fold(Math.abs(y - v - 3 * Math.sin(x * 0.017)));
      const o = (y * w + x) * 4;
      im.data[o] = (r + f) * 255;
      im.data[o + 1] = (s + f) * 255;
      im.data[o + 2] = (b + f) * 255;
      im.data[o + 3] = 255;
    }
  }
  function fold(n) {
    return n < 2 * k ? -0.16 : n < 9 * k ? 0.05 : 0;
  }
  M.putImageData(im, 0, 0);
  M.translate(w / 2, q / 2);
  M.lineCap = M.lineJoin = 'round';
  // a line drawn by hand: the same shake every time it is drawn
  const path = (pts, o = {}) => {
      const n = o.n || 14,
        j = (o.j ?? 1.2) * k,
        P = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[Math.max(0, i - 1)],
          b = pts[i],
          e = pts[i + 1],
          z = pts[Math.min(pts.length - 1, i + 2)];
        for (let s = 0; s < n; s++) {
          const t = s / n,
            f = (v) => 0.5 * (2 * b[v] + (e[v] - a[v]) * t + (2 * a[v] - 5 * b[v] + 4 * e[v] - z[v]) * t * t + (3 * b[v] - a[v] - 3 * e[v] + z[v]) * t * t * t),
            p = X(f(0), f(1));
          P.push([p[0] + (R() - 0.5) * j, p[1] + (R() - 0.5) * j]);
        }
      }
      P.push(X(...pts[pts.length - 1]));
      return P;
    },
    ink = (Q, P, col, lw, o = {}) => {
      const L = (P.length - 1) * clamp(o.part ?? 1, 0, 1);
      if (L <= 0) return P[0];
      const n = L | 0,
        u = L - n,
        z = P[n + 1] ? [P[n][0] + (P[n + 1][0] - P[n][0]) * u, P[n][1] + (P[n + 1][1] - P[n][1]) * u] : P[n];
      Q.strokeStyle = col;
      Q.setLineDash(o.dash || []);
      Q.lineWidth = lw * k * 1.6;
      Q.globalAlpha = o.a || 1;
      Q.beginPath();
      Q.moveTo(...P[0]);
      for (let i = 1; i <= n; i++) Q.lineTo(...P[i]);
      Q.lineTo(...z);
      Q.stroke();
      Q.setLineDash([]);
      Q.globalAlpha = 1;
      return z;
    },
    word = (Q, t, x, z, px, col, rot = 0, al = 'left', font = 'italic') => {
      Q.save();
      Q.translate(...X(x, z));
      Q.rotate(rot);
      Q.scale(0.86, 1);
      Q.font = `${font} ${px * k * 1.28}px "DejaVu Sans","Helvetica Neue",Arial`;
      Q.fillStyle = col;
      Q.textAlign = al;
      Q.letterSpacing = px * 0.12 * k + 'px';
      Q.fillText(t, 0, 0);
      Q.restore();
    };
  const INK = '#2c2a2e',
    BLUE = '#2f5f86',
    GREEN = '#1f6b3a',
    RED = '#b02a1e',
    road = [];
  // printed: roads, the railway, the towns
  for (let z = -420; z <= 1200; z += 60) road.push([roadX(z), z]);
  const flat = { j: 0 },
    P1 = path(road, flat),
    P2 = path([[roadX(700), 700], [-150, 690], [-325, 600], [-420, 760], [-450, 900], [-430, 1150]], flat),
    P3 = path([[-575, -420], [-562, -150], [-560, 0], [-560, 300], [-548, 420], [-590, 640], [-640, 900], [-640, 1150]], flat);
  ink(M, P1, '#7d6248', 4, { a: 0.55 });
  ink(M, P1, '#e8dcc0', 2);
  ink(M, P2, '#7d6248', 2.4, { a: 0.6 });
  ink(M, P3, INK, 1.6);
  ink(M, P3, INK, 5, { dash: [1.5 * k, 12 * k] });
  for (const [x, z, r, n] of [[-325, 562, 95, 85], [-450, 900, 80, 45], [100, 742, 36, 9]])
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28,
        e = r * Math.sqrt(R());
      M.save();
      M.translate(...X(x + Math.cos(a) * e * 1.3, z + Math.sin(a) * e));
      M.rotate(0.2 + (R() < 0.5 ? 0 : 1.57) + R() * 0.2);
      M.fillStyle = '#4b4248';
      M.globalAlpha = 0.85;
      M.fillRect(-7 * k, -4.5 * k, (9 + R() * 9) * k, (7 + R() * 5) * k);
      M.restore();
    }
  word(M, 'Ostrey', -190, 545, 25, INK, -0.02);
  word(M, 'Tarn', -345, 925, 22, INK, -0.02);
  word(M, 'Colver', 150, 752, 20, INK, -0.02);
  // the corner of the sheet, as it was printed
  M.fillStyle = 'rgba(236,224,196,.75)';
  M.strokeStyle = INK;
  M.lineWidth = 1.4 * k;
  const [lx, ly] = X(395, 782);
  M.fillRect(lx, ly, 290 * k, 86 * k);
  M.strokeRect(lx, ly, 290 * k, 86 * k);
  word(M, PRINTED, 412, 818, 23, INK, 0, 'left', 'bold');
  word(M, 'SHEET 14     1:10 000', 412, 848, 14, INK, 0, 'left', 'normal');
  // drawn while we look
  const tz = (x) => 430 + 26 * Math.sin(x * 0.006),
    zig = (a, b, s, f) => {
      const l = [];
      for (let x = a, i = 0; x <= b; x += s, i++) l.push([x, f(x) + (i % 2 ? 7 : -7)]);
      return path(l, { n: 4 });
    },
    river = path([[-1330, 215], [-1000, 205], [-780, 160], [-560, 130], [-400, 95], [-230, 112], [-40, 160], [180, 232], [340, 268], [520, 236], [800, 190]]),
    ring = path([...Array(27)].map((_, i) => [-560 + Math.cos(i / 3.82 - 1) * 72 * (1 + i * 0.004), 145 + Math.sin(i / 3.82 - 1) * 62]), { n: 3 }),
    ours = zig(-235, 460, 28, tz),
    line = zig(-820, 560, 34, (x) => -40 + 16 * Math.sin(x * 0.01)),
    nine = [...Array(9)].map((_, i) => path([[-60 + i * 27, tz(-60 + i * 27) + 22], [-58 + i * 27, tz(-60 + i * 27) + 52]], { n: 3 })),
    A1 = path([[-300, -10], [-420, 30], [-520, 95]]),
    A2 = path([[-478, 88], [-522, 97], [-505, 58]], { n: 4 }),
    A3 = path([[330, -10], [370, 130], [330, 350]]),
    A4 = path([[300, 318], [330, 352], [362, 322]], { n: 4 }),
    A5 = path([[60, -20], [72, 120], [58, 300], [50, 372]]);
  // the light of the lamp and the grain of the film, made once
  const L = document.createElement('canvas'),
    GR = document.createElement('canvas');
  L.width = W >> 2;
  L.height = H >> 2;
  GR.width = GR.height = 256;
  const lg = L.getContext('2d'),
    r1 = lg.createRadialGradient(L.width * 0.47, L.height * 0.46, 0, L.width * 0.47, L.height * 0.46, L.width * 0.56);
  for (const [s, col] of [[0, '#ffebca'], [0.32, '#dcbc8e'], [0.68, '#57442f'], [1, '#0a0806']]) r1.addColorStop(s, col);
  lg.fillStyle = r1;
  lg.fillRect(0, 0, L.width, L.height);
  const gg = GR.getContext('2d'),
    gi = gg.createImageData(256, 256);
  for (let i = 0; i < gi.data.length; i += 4) (gi.data[i] = gi.data[i + 1] = gi.data[i + 2] = R() * 255), (gi.data[i + 3] = 22);
  gg.putImageData(gi, 0, 0);
  const pat = g.createPattern(GR, 'repeat');
  const pencil = (tip, col, rot) => {
    const u = k * 1.5;
    g.save();
    g.translate(...tip);
    g.rotate(rot);
    g.save();
    g.shadowColor = 'rgba(0,0,0,.6)';
    g.shadowBlur = 16 * u;
    g.shadowOffsetX = g.shadowOffsetY = 15 * u;
    g.fillStyle = '#c9a271';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(34 * u, -9 * u);
    g.lineTo(34 * u, 9 * u);
    g.fill();
    g.fillStyle = col;
    g.fillRect(33 * u, -9 * u, 430 * u, 18 * u);
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(33 * u, -9 * u, 430 * u, 5 * u);
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(33 * u, 4 * u, 430 * u, 5 * u);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(11 * u, -3 * u);
    g.lineTo(11 * u, 3 * u);
    g.fill();
    g.restore();
  };
  // a name by hand, as much of it as is written. Returns where the pencil is
  const write = (t, x, z, col, part) => {
    const f = 46 * k * 1.28,
      [a, b] = X(x, z);
    g.save();
    g.translate(a, b);
    g.rotate(-0.03);
    g.font = `italic bold ${f}px "DejaVu Sans","Helvetica Neue",Arial`;
    g.letterSpacing = 6 * k + 'px';
    const n = g.measureText(t).width;
    g.beginPath();
    g.rect(-f * 0.2, -f * 1.1, n * part + f * 0.2, f * 1.6);
    g.clip();
    g.fillStyle = col;
    g.fillText(t, 0, 0);
    g.restore();
    return [a + n * part, b - n * part * 0.03 - f * (0.36 + 0.3 * Math.sin(part * 60))];
  };
  return (t) => {
    const late = t > 10,
      // the lamp needs two tries
      on = t < 0.05 ? 0 : t < 0.12 ? 0.7 : t < 0.2 ? 0.15 : t > 19.55 ? 0 : 0.97 + 0.03 * Math.sin(t * 31) * Math.sin(t * 7),
      zoom = late ? 0.98 + 0.03 * smooth(15.4, 20, t) : 1.36 - 0.012 * t,
      hand = (a, b, p, q0) => p + (q0 - p) * smooth(a, b, t);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    if (!on) return;
    g.translate(W / 2 + (late ? 0 : W * (0.17 - 0.012 * t)), H / 2 + (late ? H * 0.045 : H * 0.16));
    g.rotate(late ? -0.035 : -0.05);
    g.scale(zoom, zoom);
    g.drawImage(m, -w / 2, -q / 2);
    g.lineCap = g.lineJoin = 'round';
    if (!late) {
      // along the river as far as the bridge, on to the other side, and then a ring round the bridge
      const p = t < 3.5 ? hand(-0.7, 3.3, 0.03, 0.3) : hand(3.5, 4.4, 0.3, 0.62);
      let tip = ink(g, river, BLUE, 5.5, { part: p, a: 0.85 });
      if (t > 4.5) tip = ink(g, ring, BLUE, 3.4, { part: smooth(4.5, 5.25, t), a: 0.9 });
      word(g, 'Viaduct', -660, 40, 23, INK, -0.03, 'right');
      let col = '#2c5578';
      // who is on which side of the river, written while she says it
      if (t > 5.3) (tip = write(THEM, -395, 10, RED, smooth(5.45, 6.6, t))), (col = '#a3281c');
      if (t > 6.85) (tip = write(US, -395, 290, GREEN, smooth(7.0, 8.0, t))), (col = '#1f5f36');
      pencil(tip, col, 0.5 + 0.05 * Math.sin(t * 2.3));
    } else {
      ink(g, river, BLUE, 5.5, { a: 0.85 });
      ink(g, ring, BLUE, 3.4, { a: 0.9 });
      word(g, 'Viaduct', -660, 40, 23, INK, -0.03, 'right');
      ink(g, ours, GREEN, 4.6, { a: 0.85 });
      nine.forEach((p, i) => ink(g, p, GREEN, 4, { part: smooth(15.9 + i * 0.12, 16.0 + i * 0.12, t) }));
      ink(g, line, RED, 3.6, { a: 0.85 });
      g.strokeStyle = RED;
      g.lineWidth = 4.5 * k;
      for (let i = 0; i < 20; i++) {
        const p = X(-90 + (i % 10) * 30, -128 + ((i / 10) | 0) * 40);
        g.strokeRect(p[0] - 8 * k, p[1] - 6 * k, 17 * k, 12 * k);
      }
      write(THEM, -470, -100, RED, 1);
      write(US, -20, 590, GREEN, 1);
      if (t > 17.2) word(g, '9', 205, tz(205) + 62, 34, GREEN, -0.04);
      ink(g, A1, RED, 7, { a: 0.8 });
      ink(g, A2, RED, 7, { a: 0.8 });
      let tip = ink(g, A3, RED, 7, { part: smooth(15.5, 16.6, t), a: 0.8 });
      if (t > 16.7) tip = ink(g, A4, RED, 7, { part: smooth(16.7, 17.1, t), a: 0.8 });
      // the last arrow is not finished
      if (t > 17.4) {
        const from = tip;
        tip = ink(g, A5, RED, 7, { part: Math.max(0.001, smooth(17.9, 19.3, t)), a: 0.8 });
        const u = smooth(17.4, 17.9, t);
        if (u < 1) tip = [from[0] + (A5[0][0] - from[0]) * u, from[1] + (A5[0][1] - from[1]) * u];
      }
      pencil(tip, '#a3281c', 0.62 + 0.04 * Math.sin(t * 2.7));
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 1;
    g.drawImage(L, 0, 0, W, H);
    g.fillStyle = `rgba(0,0,0,${1 - on})`;
    g.globalCompositeOperation = 'source-over';
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'overlay';
    g.translate(-Math.random() * 256, -Math.random() * 256);
    g.fillStyle = pat;
    g.fillRect(0, 0, W + 256, H + 256);
    g.globalCompositeOperation = 'source-over';
  };
}
