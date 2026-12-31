// Whiteout. Three months later, winter, deep inside the other country. The land is in snowbase.js, the weather and the cold in snowfall.js, what
// people say in lines.js (sn.). Four parts, and every one ends with something you do:
//   storm   along the lamps through the drift, lower than their radar sees. Ends with the radar
//   fence   through the fence, the wall and the alley while two searchlights sweep. Ends with two generators: the reserve starts when the first is gone
//   hangar  the doors are closing. Under the aircraft and in, and the fuel truck drives away along the back wall. Ends when it is hit
//   works   the length of the hall where they build them, through the shelves, with fire doors coming down. Ends with the batteries
// No opening is the end of anything. What is to be hit stands in clear view behind the last one, off the line straight out of it. Flying
// straight on hits nothing: test/snow/straight.mjs. And every hit is seen from close by before anything else is shown: see bang().
// and then a picture from above, with one light in it too many.
import * as T from 'three';
import { clamp, Geo, sharedNoise } from '../util.js';
import { rr, R } from './stage.js';
import { winter, ground, OPEN, RADAR, GEN, SPARE, FUEL, FROM, STORE, STORE2, TOWERS, HANGAR, PLANES, BELTS, LU, K } from './snowbase.js';
import { THEM as LAND } from '../names.js';
import { Snow, indoors } from './snowfall.js';
import { Fine, PARTS, rays, tanker } from './snowfine.js';
const BASE = { top: [0.05, 0.08, 0.16], hor: [0.2, 0.26, 0.36], air: [0.2, 0.26, 0.36], sun: [0.7, 0.8, 1], sky: [0.6, 0.75, 1], i: 0.4, h: 1.2, fog: 0.02, cov: 0.95, cl: [0.1, 0.9], az: 2.417, el: 0.311, wind: 3, turb: 0.3, exp: 1, sat: 1 },
  SKY = {
    storm: { sun: [0.7, 0.82, 1], i: 0.5, sky: [0.66, 0.8, 1], h: 1.3, fog: [0.31, 0.375, 0.46], d: 0.05, mist: 0.98, exp: 1, murk: 120, wind: 3, turb: 0.3 },
    fence: { sun: [0.45, 0.6, 1], i: 0.4, sky: [0.4, 0.54, 1], h: 0.4, fog: [0.036, 0.054, 0.098], d: 0.017, mist: 0.95, exp: 0.8, murk: 160, wind: 3, turb: 0.3 },
    hangar: { sun: [0.4, 0.55, 1], i: 0.34, sky: [0.36, 0.5, 1], h: 0.27, fog: [0.02, 0.032, 0.062], d: 0.012, mist: 0.92, exp: 0.8, murk: 160, wind: 3, turb: 0.3 },
    works: { sun: [0.4, 0.55, 1], i: 0.34, sky: [0.4, 0.5, 0.9], h: 0.3, fog: [0.036, 0.034, 0.05], d: 0.011, mist: 0.92, exp: 0.85, murk: 160, wind: 3, turb: 0.3 },
  };
// all the numbers one tunes by
export const TUNE = {
  storm: 88, // seconds until the others are over the ridge
  high: 5.2, // metres over the snow where the radar sees
  crew: 2.4, // seconds behind the blast wall before the men at the radar hit him
  up: [0.35, 1.25], // seconds above it: until they shoot in front of him, and until they hit
  fence: 62, // seconds until the others are at the fence
  lit: 1, // seconds in a searchlight before the tower fires to hit
  spare: 30, // and then, with the reserve generator running
  back: 2.6, // seconds of dark before the reserve has started
  truck: 4.2, // m/s, how fast the fuel truck drives along the back wall
  sweep: 3.1, // seconds for the light from side to side
  doors: 10.4, // seconds until the hangar is shut, from 13 m
  fire: [[6.1, 11.2], [10.7, 16.1]], // the fire doors: when each begins to come down, and when it is shut
};
const SHOPZ = -366; // the front of the works
const HASTE = [0.8, 1, 1.12]; // how fast it goes, on Low, Normal and High
const pace = (S) => HASTE[S.G.set.danger > 1 ? 2 : S.G.set.danger > 0.6 ? 1 : 0];
const FAILS = {
  seen: { text: 'Their radar saw the others.', hint: 'Follow the lamps, and keep the speed up. Speed also keeps the glass clear.' },
  fence: { text: 'The others flew into the lights.', hint: 'Straight through, from lamp to lamp. The generators stand in the yard behind the houses.' },
  shut: { text: 'The hangar doors shut.', hint: 'Do not brake for the aircraft. The gap closes from both sides.' },
  fire: { text: 'The fire doors came down.', hint: 'The next opening is always lit. Look at it before you are through the last one.' },
  empty: { text: 'You ran out of drones.', hint: 'One lamp at a time. The openings are lit in red or amber.' },
};
const flying = (S) => !S.G.q.dead && !S.G.lost && !S.G.ops.launch.hold;
const start = (x, y, z, yaw, v) => ({ exact: 1, x, y: ground(x, z) + y, z, yaw, v });
export const START = {
  storm: () => start(0, 2, 598, 0, 15),
  fence: () => start(-7, 2, 92, -0.04, 13),
  spare: () => start(-9.4, 1.8, -71, 0.07, 11), // before the alley, so that the second one is a short flight
  second: () => start(1.4, 1.8, -444.6, 0.12, 8), // behind the last fire door
  hangar: () => start(-5, 2, -160, 0.06, 12),
  works: () => start(6, 1.7, -348, 0, 8),
};
// ---- things that move, made once ----
let M = null;
const geo = (f) => {
  const g = new Geo().at(0, 0, 0);
  f(g);
  const b = g.build();
  b.keep = true;
  return b;
};
function made() {
  if (M) return M;
  const beam = new T.BufferGeometry(),
    p = [],
    d = [],
    L = 66,
    r = Math.tan(0.088) * L,
    n = 20;
  for (let i = 0; i < n; i++) for (const [e, k] of [[i, 0], [i, 1], [i + 1, 1], [i, 0], [i + 1, 1], [i + 1, 0]]) {
    const a = (e / n) * 6.2832;
    p.push(Math.cos(a) * (k ? r : 0.3), Math.sin(a) * (k ? r : 0.3), k * L);
    d.push(Math.cos(a), Math.sin(a), k);
  }
  beam.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  beam.setAttribute('d', new T.Float32BufferAttribute(d, 3));
  beam.keep = true;
  M = {
    beam,
    bu: () => new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { uN: { value: sharedNoise() }, uSn: LU.uSn, g: { value: 0.4 } },
      vertexShader: 'attribute vec3 d; varying vec3 n,e,w; varying float k; void main(){ k=d.z; vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; n=mat3(modelMatrix)*vec3(d.xy,0.); e=cameraPosition-w; gl_Position=projectionMatrix*viewMatrix*q; }',
      fragmentShader: 'uniform sampler2D uN; uniform vec4 uSn; uniform float g; varying vec3 n,e,w; varying float k; void main(){ float r=length(e), f=abs(dot(normalize(n),e/r)), m=texture2D(uN,vec2(w.x-w.z-uSn.x*1.4,w.y*1.4+uSn.z*2.)*.07).r; gl_FragColor=vec4(vec3(1.,.93,.78)*g*pow(max(0.,1.-k),1.2)*f*f*(.3+1.2*m)*smoothstep(.6,5.,r),1.); }',
    }),
    blade: new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, side: T.DoubleSide }),
    prop: geo((g) => {
      for (let i = 0; i < 4; i++) g.at(0, 0, 0, 0, 0, i * 1.571).box(0, 0.85, 0, 0.2, 1.6, 0.05, '#20262c').box(0, 1.6, 0, 0.21, 0.16, 0.06, '#d8a21c');
      g.at(0, 0, 0).cyl(0, 0, 0.05, 0.22, 0.4, '#a5231c', 9, 'z', 0.06);
    }),
    van: geo((g) => {
      g.box(0, 1.1, 0, 2.6, 0.4, 7, '#2b3138').box(0, 2.2, -0.9, 2.5, 1.9, 4.8, '#4a5b50').box(0, 1.9, 2.7, 2.4, 1.6, 1.7, '#4a5b50').box(0, 2.3, 3.56, 2, 0.7, 0.05, '#10161b').cyl(0, 3.7, -0.9, 0.22, 1.3, '#39424a', 8);
      for (const z of [-2.4, -0.9, 2.5]) for (const x of [-1.2, 1.2]) g.cyl(x, 0.55, z, 0.55, 0.4, '#15181b', 10, 'x');
    }),
    dish: geo((g) => {
      for (let i = -4; i <= 4; i++) g.at(i * 0.62, 0, -0.05 * i * i, -i * 0.13).box(0, 0, 0, 0.6, 1.7, 0.07, i % 2 ? '#7f8d86' : '#728079').box(0, 0, -0.07, 0.06, 1.7, 0.1, '#39424a');
      g.at(0, 0, 0).box(0, -0.2, 0.75, 0.09, 0.09, 1.6, '#39424a').box(0, -0.1, 1.5, 0.3, 0.3, 0.3, '#2b3138');
    }),
    door: geo((g) => {
      g.box(0, 4.7, 0, 10, 9.4, 0.4, '#5d6a76');
      for (let i = -4; i <= 4; i++) g.box(i * 1.1, 4.7, 0.23, 0.12, 9.3, 0.1, '#475460');
      for (let y = 0; y < 5; y++) g.box(-4.8, 0.95 + y * 1.9, 0.26, 0.42, 0.95, 0.06, y % 2 ? '#15181b' : '#d8a21c').box(4.8, 0.95 + y * 1.9, 0.26, 0.42, 0.95, 0.06, y % 2 ? '#15181b' : '#d8a21c');
    }),
    fire: geo((g) => {
      for (let i = 0; i < 8; i++) g.box(0, 0.15 + i * 0.3, 0, 2.3, 0.28, 0.12, i ? '#7c8791' : '#d8a21c');
      g.box(0, 0.04, 0, 2.3, 0.08, 0.2, '#a5231c');
    }),
    // a generator as large as a truck, its long side towards him: x is the length
    gen: geo((g) => {
      g.box(0, 0.3, 0, 6.4, 0.5, 2.3, '#2b3138').box(-0.3, 1.65, 0, 4.4, 2.2, 1.9, '#c0901f').box(2.5, 1.5, 0, 1.3, 1.9, 1.7, '#59646e').box(-2.65, 1.6, 0, 0.4, 2.1, 1.8, '#20262c').box(-0.3, 2.83, 0, 4.6, 0.16, 2.1, '#8d6a16');
      for (let i = 0; i < 9; i++) g.box(-2.88, 0.75 + i * 0.21, 0, 0.06, 0.08, 1.7, '#8d969d');
      for (const x of [-1.6, -0.3, 1]) g.box(x, 1.6, 0.97, 1.05, 1.6, 0.05, '#20262c').box(x, 1.6, 1.0, 0.85, 1.4, 0.04, '#a87c19').box(x + 0.32, 1.6, 1.04, 0.06, 0.3, 0.05, '#d9dcd8');
      g.box(2.5, 1.7, 0.88, 0.8, 0.9, 0.05, '#e8e4d8').box(2.5, 1.7, 0.92, 0.5, 0.5, 0.04, '#a5231c').cyl(-1.2, 4.3, -0.4, 0.16, 2.8, '#74452c', 8).cyl(0.6, 4.3, -0.4, 0.16, 2.8, '#74452c', 8);
    }),
    rays: rays([[-0.8, 1.12, 3.95], [0.8, 1.12, 3.95]]),
    // a part for each of the programs indoors
    fuel: (() => {
      const f = new Fine();
      tanker(f.on(0, 0, 0));
      return [0, 2, 3].map((i) => [i, Object.assign(f.build(PARTS[i]), { keep: true })]);
    })(),
  };
  return M;
}
// a loud thing that is not a vehicle: burns, throws sparks, and its fire is a lamp from then on
function flame(S, p, k, sec = 1e9) {
  S.stage.burn(p[0], p[2], k, p[1], sec, 6);
  S.fires.push({ x: p[0], y: p[1] + 1.5 * k, z: p[2], r: 13 + 9 * k, k, t: R() * 9 });
}
const steam = (S, x, y, z, k = 1, v = 1) => S.fx.emit(x, y, z, rr(-0.3, 0.3), rr(0.4, 1) * v, rr(-0.3, 0.3), 0.16 * k, rr(0.7, 1.3) * k, rr(1, 2), [0.42, 0.45, 0.5], [0.3, 0.34, 0.4], 0.28, { drag: 0.9, g: -0.15, wind: 0.6 });

// What he hit, and it is worth it: a white bang, fire that rolls up, and then the rest of it goes, twice. The observer drone stands close, on the
// side where nothing is in the way, and stays: he sees it before any letters come. eye: from where, size: metres in the height of the picture
const SEEN = 2.6; // seconds
function bang(S, x, y, z, eye, size, k = 1) {
  const l = [x, y + 0.6, z, size];
  l.eye = eye;
  S.G.ops.tv.follow = () => l;
  S.note('bang');
  S.fx.blast(x, y, z, 1.7 * k, { metal: 1 });
  S.stage.fireball(x, y, z, 1.7 * k);
  let t = 0,
    n = 0;
  const more = [[0.55, -1.7, 0.7, 1.3], [0.95, 1.9, 0.2, 1.6], [1.5, 0.2, 1.2, 1.1]];
  S.stage.moves.push((dt) => {
    t += dt;
    while (n < more.length && t > more[n][0]) {
      const [, a, b, q] = more[n++];
      S.fx.blast(x + a * k, y + b, z, q * k, { metal: 1 });
      S.stage.fireball(x + a * k, y + b, z, q * k);
      S.snd.cannon(x, y, z, 0.8);
    }
    // burning pieces thrown out of it
    if (t < 1.7) for (let i = 0; i < 2; i++) S.fx.emit(x + rr(-1.5, 1.5) * k, y + rr(0, 1.5), z + rr(-1, 1), rr(-9, 9), rr(4, 13), rr(-7, 9), 0.11, 0.05, rr(0.8, 1.7), [9, 5, 1.6], [3, 0.7, 0.1], 1, { add: 1, g: 11, drag: 0.3, wind: 0 });
    return n >= more.length && t > 1.7;
  });
}

// ---- the lamps ----
// The ten nearest light the snow, all of them have a halo. A lamp fades in before it is one of the ten, so nothing jumps
const order = [];
function lamps(S, dt) {
  const far = S.view && S.eye, // a picture from high up: the lamps that light are those he looks at
    c = S.G.cam.position,
    m = far || c,
    D = S.G.scene.fog.density;
  order.length = 0;
  for (const [o, f] of K.near) o.visible = f(m, D);
  for (const l of K.lamps) {
    l.k += ((l.on ? 1 : 0) - l.k) * Math.min(1, dt * 9);
    if (l.k < 0.01) continue;
    const e = Math.hypot(l.x - m.x, l.y - m.y, l.z - m.z);
    if (e > 190) continue;
    if (e < 110 && !l.dim) order.push([e, l, l.k]);
    const f = l.cone ? 1.1 : 1,
      b = l.k * (l.blink ? (S.t * 1.1 + l.blink) % 1 < 0.5 ? 1 : 0.15 : 1);
    S.sky.glow.add(l.x, l.y, l.z, l.size * f * (far ? 1.7 : 1), [l.col[0] * 1.7 * b, l.col[1] * 1.7 * b, l.col[2] * 1.7 * b], 0.32);
  }
  // an explosion lights what is indoors for a moment
  for (const l of S.G.fx.lights) if (l.intensity > 20) order.push([Math.hypot(l.position.x - c.x, l.position.y - c.y, l.position.z - c.z) * 0.3, { x: l.position.x, y: l.position.y, z: l.position.z, r: 26, col: [1, 0.66, 0.36] }, Math.min(2.2, l.intensity / 260)]);
  for (const f of S.fires) {
    f.t += dt;
    const e = Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z);
    if (e < 150) order.push([e * 0.7, f, 1.5 * (0.8 + 0.12 * Math.sin(f.t * 17) + 0.1 * Math.sin(f.t * 7.3))]);
  }
  order.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < 10; i++) {
    const q = order[i],
      P = LU.uLp.value[i],
      C = LU.uLc.value[i];
    if (!q) {
      C.set(0, 0, 0);
      continue;
    }
    const l = q[1],
      a = q[2] * clamp((95 - q[0]) / 30, 0, 1) * (i > 7 ? 0.5 : 1) * 2.3;
    P.set(l.x, l.y, l.z, l.r * 1.35);
    l.col ? C.set(l.col[0] * a, l.col[1] * a, l.col[2] * a) : C.set(a, a * 0.4, a * 0.1);
  }
  const cone = K.cone;
  K.cu.D.value = D;
  K.cu.g.value = 0.55;
  if (cone.was !== K.lamps.reduce((n, l) => n * 2.01 + (l.cone ? l.on : 0), 1) % 1e9) {
    cone.was = K.lamps.reduce((n, l) => n * 2.01 + (l.cone ? l.on : 0), 1) % 1e9;
    const a = cone.geometry.attributes.a;
    a.array.set(cone.a0);
    for (const l of K.lamps) if (l.cone && !l.on) a.array.fill(0, l.from * 3, l.to * 3);
    a.needsUpdate = true;
  }
}
const power = (grp, on) => {
  for (const l of K.lamps) if (l.grp === grp) l.on = on;
};

// ---- who shoots ----
function nest(S, x, y, z, yaw) {
  const a = S.stage.man(x, z, { yaw });
  Object.assign(a.m, { y, floor: y });
  a.rest = 'aim';
  a.gun = { who: a.m, x, y: y + 1.5, z, gap: 0 };
  return a;
}
const shut = (l) => l.forEach((a) => ((a.gun.s = null), (a.gun.gap = 0)));
// The radar: whoever flies over the drift is on it. It says so in his ears first, then tracers cross in front of him, then they hit
function radar(S) {
  const [x, , z] = RADAR,
    y = ground(x, z),
    m = made(),
    v = S.stage.mesh(m.van, [x, y, z, 0.35], { mat: K.made, shadow: false }),
    d = S.stage.mesh(m.dish, [x, y + 5, z, 0], { mat: K.made, shadow: false }),
    c = S.stage.solid(x, y + 0.2, z, 2.6, 5.4, 7, 0.35);
  const guns = [nest(S, x + 9, y, z + 6, 0), nest(S, x - 11, y, z + 5, 0)];
  let up = 0,
    beep = 0,
    on = 0,
    awake = false;
  const men = [[8, 9], [10, 4], [-9, 8], [3, -9]].map(([a, b]) => S.stage.man(x + a, z + b, { yaw: R() * 6 }));
  S.crew.push(...men);
  S.radar = { x, y: y + 3.4, z, alive: true };
  S.tickers.push((dt) => {
    if (!S.radar.alive) return;
    d.rotation.y += dt * 2.6;
    S.sky.glow.add(x, y + 6.3, z, 0.8, (S.t % 1) < 0.5 ? [4, 0.3, 0.1] : [0.6, 0.04, 0.02], 0.3);
    if (!flying(S) || S.G.ops.launch.guard > 0) return;
    const q = S.G.q.p,
      h = q[1] - ground(q[0], q[2]);
    up = h > TUNE.high ? up + dt * pace(S) : Math.max(0, up - dt * 1.6);
    S.high = up;
    if (up > 0.1 && (beep -= dt) < 0) {
      beep = up > TUNE.up[0] ? 0.09 : 0.18;
      S.G.snd.beep(1450, 0.04, 0.09, 1);
    }
    // the crew hears him behind the wall. In the slot he is on them, and they fire: beside him first, and then where he is
    if (q[2] < 196 && !awake) {
      awake = true;
      S.snd.tone(x, 5, z, 420, 640, 1.4, 0.8, 'square', 0, 26);
      S.snd.shout && S.snd.shout(x + 8, 1.6, z + 9);
      men.forEach((a, i) => a.go(x + [15, 19, -16, 12][i], z + [2, -6, 0, -14][i], 5.4));
    }
    const slot = q[2] < 149 && q[2] > z - 4;
    on = slot ? on + dt * pace(S) : 0;
    if (up > TUNE.up[0]) S.aside('sn.over', 6);
    if (up > TUNE.up[0] || slot) S.G.threats.barrage(guns.map((a) => a.gun), up > TUNE.up[1] || on > TUNE.crew, dt);
    else shut(guns);
  });
  S.stage.prop({
    name: 'Radar',
    x,
    y: y + 2.6,
    z,
    r: 3.4,
    hit: () => {
      S.radar.alive = false;
      S.stage.drop(c);
      v.material = d.material = S.stage.burnt;
      S.sky.to({ ...SKY.fence, d: 0.012 }, 0.3); // the storm opens for a moment, and he sees what he did
      bang(S, x, y + 2, z, [x + 9, y + 3.4, z + 15], 9.5);
      flame(S, [x, y + 1, z], 1.6);
      for (const a of guns) a.m.alive = false;
      let t = 0;
      S.stage.moves.push((dt) => {
        t += dt;
        d.rotation.z = Math.min(1.7, t * t * 2.4);
        d.position.y = Math.max(y + 1.2, y + 5 - t * t * 4.4);
        return t > 2;
      });
      S.snd.creak(x, y + 3, z, 1);
    },
  });
}
// Out of the white, straight at him: a truck on the track beside his line. It brakes when it sees him, and slides
function oncoming(S) {
  const from = 266,
    to = 302,
    x = (z) => 1 - ((312 - z) / 58) * 14 + 3.3,
    v = S.U.vehicle('truck', x(from), from, 0.23);
  let sent = 0,
    d = null;
  S.tickers.push((dt) => {
    const q = S.G.q.p;
    if (!v.alive) return;
    if (sent !== S.G.sent) {
      sent = S.G.sent;
      d = S.stage.drive(v, [[x(from), from], [x(284), 284], [x(to), to]], { sp: 0, want: 0, acc: 9, dec: 8, bounce: 0.6 });
    }
    if (d && !d.want && flying(S) && q[2] < 352 && q[2] > 300) {
      d.want = 13;
      d.sp = 7;
      S.snd.tone(v.x, 2, v.z, 233, 231, 1.5, 1, 'sawtooth', 0, 34);
      S.snd.tone(v.x, 2, v.z, 294, 291, 1.5, 0.8, 'sawtooth', 0, 34);
    }
    const c = Math.cos(v.yaw),
      s = Math.sin(v.yaw);
    for (const e of [-0.8, 0.8]) S.sky.glow.add(v.x + s * 3.3 + c * e, ground(v.x, v.z) + 1.1, v.z + c * 3.3 - s * e, 1.5, [5, 4.6, 3.8], 0.22);
    if (d && d.sp > 1) for (const e of [-1, 1]) S.fx.emit(v.x + c * e - s * 3, ground(v.x, v.z) + 0.2, v.z - s * e - c * 3, e * 1.5, rr(0.5, 1.6), 0, 0.5, rr(1.4, 2.4), rr(0.8, 1.4), [0.5, 0.56, 0.64], [0.4, 0.46, 0.54], 0.4, { drag: 1.5, wind: 0.6 });
  });
}
// The aircraft have started their engines: they want to get them out
function engines(S) {
  const g = new T.InstancedMesh(made().prop, made().blade, 8),
    M4 = new T.Matrix4(),
    N = new T.Matrix4();
  g.frustumCulled = false;
  S.stage.g.add(g);
  let a = 0,
    t = 0;
  S.tickers.push((dt) => {
    const p = S.G.q.p;
    a += dt * 31;
    if (p[2] > -330) PLANES.forEach(([x, z, yaw, up], i) => {
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      for (const e of [-1, 1]) {
        const X = e * 4.6,
          Z = 4.42;
        M4.makeRotationY(yaw).setPosition(x + X * c + Z * s, 2.9 + up + 0.5, z - X * s + Z * c);
        g.setMatrixAt(i * 2 + (e > 0), M4.multiply(N.makeRotationZ(a * e * (1 + i * 0.07))));
      }
    });
    g.instanceMatrix.needsUpdate = true;
    if ((t -= dt) < 0) {
      t = 0.3;
      for (const [x, z] of PLANES) if (Math.hypot(p[0] - x, p[2] - z) < 60) S.snd.tone(x, 3, z, 92, 90, 0.42, 0.7, 'sawtooth', 27, 13);
      const [x, z] = PLANES[(R() * 4) | 0];
      steam(S, x + rr(-3, 3), 3.4, z + rr(-3, 3), 1.3, 1.4);
    }
  });
}
// A pickup gets out while it can: through the doors, headlights on, and round to the side before the fence
function leaves(S) {
  const v = S.U.vehicle('pickup', 3.6, -284, 0),
    d = S.stage.drive(v, [[3.6, -284], [2.6, -268], [3, -256], [8, -245], [14.5, -240]], { sp: 0, want: 0, acc: 5, dec: 5 });
  let t = 0;
  S.tickers.push((dt) => {
    t += dt;
    if (t > 0.6 && !d.want) d.want = 9.5;
    if (!v.alive) return;
    const c = Math.cos(v.yaw),
      s = Math.sin(v.yaw);
    for (const e of [-0.6, 0.6]) S.sky.glow.add(v.x + s * 2.3 + c * e, 0.95, v.z + c * 2.3 - s * e, 0.36, [2.6, 2.3, 1.9], 0.3);
  });
}
// The works is awake: the lamp of every drone comes on row by row in front of him, drones ride across under the roof, and somebody welds
function awake(S) {
  const M4 = new T.Matrix4(),
    N = K.belt.count;
  let front = 0,
    n = 0,
    spark = 0,
    hum = 0;
  K.wake.value.set(SHOPZ, 0, 1);
  S.wakeTo = 0;
  S.tickers.push((dt) => {
    const p = S.G.q.p,
      w = K.wake.value;
    w.y = S.t;
    // it keeps ahead of him by the length of two racks
    front = Math.min(front, p[2] - 27);
    if (p[2] < -366) w.x += clamp(front - w.x, -44 * dt, 0);
    const r = OPEN.shop.filter((q) => q.id[0] === 'r' && q.z > w.x + 2).length;
    if (r > n) {
      n = r;
      const z = OPEN.shop.filter((q) => q.id[0] === 'r')[r - 1].z;
      for (let i = 0; i < 7; i++) S.snd.tone(rr(-9, 9), rr(0.5, 4), z, 1500 + 130 * i, 1500 + 130 * i, 0.07, 0.35, 'square', 0, 11, i * 0.045);
    }
    if ((hum -= dt) < 0) {
      hum = 0.35;
      if (n) S.snd.tone(p[0], 3, p[2] - 9, 118 + n * 14, 121 + n * 14, 0.5, 0.16 + 0.05 * n, 'sawtooth', 9, 12);
    }
    for (let i = 0; i < N; i++) {
      const b = i % BELTS.length,
        e = b % 2 ? -1 : 1,
        x = ((i / N) * 23 * BELTS.length + S.t * 1.7) % 23;
      M4.makeRotationY(1.57 * e + 0.05 * Math.sin(S.t * 3 + i)).setPosition(e * (x - 11.5), 3.75, BELTS[b]);
      K.belt.setMatrixAt(i, M4);
    }
    K.belt.instanceMatrix.needsUpdate = true;
    if ((spark -= dt) < 0) {
      spark = R() < 0.75 ? 0.05 : rr(0.3, 0.9);
      const [x, y, z] = p[2] > -402 ? [-7.5, 1.05, -391] : [6.6, 1.05, -426];
      for (let i = 0; i < 4; i++) S.fx.emit(x, y, z, rr(-2.4, 2.4), rr(0.8, 3.4), rr(-2, 2), 0.02, 0.012, rr(0.3, 0.7), [9, 6.5, 3], [5, 1.4, 0.2], 1, { add: 1, g: 9, drag: 0.4, wind: 0 });
      S.stage.flash(x, y + 0.1, z, 0.28);
    }
  });
}
// Two searchlights. They sweep across the way, stay on what they find, and the gun beside the lamp fires where the light is
const SWEEP = [[[-16, 30], [15, -6]], [[17, -20], [-15, -56]]];
function towers(S) {
  const m = made();
  S.tower = TOWERS.map(([x, z], i) => {
    const y = 8.9,
      a = nest(S, x, 7.4, z, 0),
      b = new T.Mesh(m.beam, m.bu());
    b.frustumCulled = false;
    b.renderOrder = 5;
    b.position.set(x, y, z);
    S.stage.g.add(b);
    return { a, b, x, y, z, i, t: i * 0.7, at: [...SWEEP[i][0]], lit: 0, on: 1, seen: -9 };
  });
  let sent = S.G.sent;
  S.tickers.push((dt) => {
    if (sent !== S.G.sent) {
      sent = S.G.sent; // every drone meets the lights in the same place, so what he learned holds
      for (const w of S.tower) Object.assign(w, { t: w.i * 0.7, at: [...SWEEP[w.i][0]], lit: 0, seen: -9 });
    }
    const q = S.G.q.p,
      T_ = S.G.threats,
      fly = flying(S) && S.G.ops.launch.guard <= 0;
    S.lit = 0;
    for (const w of S.tower) {
      const P = LU.uBp.value[w.i],
        D = LU.uBd.value[w.i];
      if (!w.on) {
        P.w = 0;
        w.b.visible = false;
        continue;
      }
      w.t += (dt / TUNE.sweep) * pace(S);
      const e = 0.5 - 0.5 * Math.cos(w.t * Math.PI),
        [A, B] = SWEEP[w.i],
        dx = q[0] - w.x,
        dy = q[1] - w.y,
        dz = q[2] - w.z,
        r = Math.hypot(dx, dy, dz) || 1,
        hit = fly && r < 80 && (dx * D.x + dy * D.y + dz * D.z) / r > 0.9945 && T_.clear(w.x, w.y, w.z);
      if (hit) w.seen = S.t;
      w.lit = hit ? w.lit + dt * pace(S) : Math.max(0, w.lit - dt * 0.9);
      // it follows him, but only as fast as a man turns it
      const on = S.t - w.seen < 0.45,
        to = on ? [q[0], q[2]] : [A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e],
        ex = to[0] - w.at[0],
        ez = to[1] - w.at[1],
        l = Math.hypot(ex, ez),
        s = Math.min(l, (on ? 8.5 : 34) * dt);
      if (l > 0.01) (w.at[0] += (ex / l) * s), (w.at[1] += (ez / l) * s);
      const X = w.at[0] - w.x,
        Y = (on ? q[1] : 0.6) - w.y,
        Z = w.at[1] - w.z,
        n = Math.hypot(X, Y, Z);
      D.set(X / n, Y / n, Z / n);
      P.set(w.x, w.y, w.z, 2.6);
      w.b.visible = true;
      w.b.lookAt(w.x + X, w.y + Y, w.z + Z);
      const c = S.G.cam.position,
        k = clamp((((c.x - w.x) * D.x + (c.y - w.y) * D.y + (c.z - w.z) * D.z) / (c.distanceTo(w.b.position) || 1) - 0.97) / 0.03, 0, 1);
      S.sky.glow.add(w.x, w.y, w.z, 1 + 4.5 * k, [4 + 9 * k, 3.7 + 8 * k, 3 + 6 * k], 0.3);
      S.lit = Math.max(S.lit, w.lit);
      if (hit && w.lit > 0.18) {
        S.aside('sn.light', 7);
        T_.barrage([w.a.gun], w.lit > TUNE.lit, dt);
        S.stage.flash(w.x + D.x * 2.4, w.y - 0.6, w.z + D.z * 2.4, 0.6);
      } else shut([w.a]);
    }
  });
}
// Two of them. The second one stands still until the first is gone, see the fence
function generator(S, [x, , z], name, on, eye) {
  const g = S.stage.mesh(made().gen, [x, 0.16, z, 0], { mat: K.made, shadow: false }),
    c = S.stage.solid(x, 0.16, z, 6.2, 2.7, 2),
    e = { x, y: 1.6, z, alive: true, on };
  let t = 0;
  S.tickers.push((dt) => {
    if (!e.alive || !e.on) return;
    if ((t -= dt) < 0) {
      t = 0.42;
      S.snd.tone(x, 1, z, 74, 70, 0.55, 0.55, 'sawtooth', 21, 13);
      steam(S, x - 1.2, 5.8, z - 0.4, 1.6, 2);
      steam(S, x + 0.6, 5.8, z - 0.4, 1.6, 2);
    }
    if (S.t % 0.9 < 0.45) S.sky.glow.add(x + 2.5, 3.1, z + 0.6, 0.7, [5, 0.4, 0.1], 0.4);
  });
  S.stage.prop({
    name,
    x,
    y: 1.6,
    z,
    r: 3.3,
    hit: () => {
      e.alive = false;
      S.stage.drop(c);
      g.material = S.stage.burnt;
      g.rotation.set(0.05, 0.12, -0.13);
      bang(S, x, 1.6, z, eye, 9);
      flame(S, [x, 1, z], 1.7);
    },
  });
  return e;
}
// Every light in the base at once, for as long as it takes to start the reserve
function* flicker(S) {
  S.snd.low();
  power('base', 0);
  LU.uPw.value = 0.03;
  for (const w of S.tower) w.on = 0;
  yield TUNE.back;
  S.spare.on = true;
  const { x, z } = S.spare;
  for (let i = 0; i < 5; i++) S.snd.tone(x, 1, z, 38 + i * 9, 46 + i * 9, 0.34, 1, 'sawtooth', 21, 20, i * 0.2);
  for (const k of [0.4, 0.05, 0.7, 0.2, 1]) {
    LU.uPw.value = k;
    power('base', k > 0.3 ? 1 : 0);
    yield 0.13;
  }
  for (const w of S.tower) w.on = 1;
}
// The base goes dark, one row of lamps after the other, from the generator and out
function* dark(S) {
  const away = (q) => Math.hypot(q.x - GEN[0], q.z - GEN[2]),
    l = K.lamps.filter((q) => q.grp === 'base').sort((a, b) => away(a) - away(b));
  // in steps, as if one fuse after the other goes
  for (let r = 34; r <= 238; r += 34) {
    LU.uDk.value = r;
    const q = l.filter((q) => q.on && away(q) < r);
    for (const e of q) e.on = 0;
    if (q[0]) S.snd.clank(q[0].x, q[0].y, q[0].z, 0.9);
    yield 0.36;
  }
  LU.uPw.value = 0.03;
  for (const w of S.tower || []) {
    w.on = 0;
    S.snd.clank(w.x, w.y, w.z, 0.8);
    yield 0.12;
  }
  S.snd.low();
}
// ---- the hangar ----
function hangar(S) {
  const H = HANGAR,
    q = OPEN.hangar[2],
    m = made();
  S.doors = [-1, 1].map((e) => {
    const g = S.stage.mesh(m.door, [e * 20, 0, H.z0 + 0.1, 0], { mat: K.made, shadow: false }),
      c = S.stage.solid(e * 20, 0, H.z0 + 0.1, 10, 9.4, 0.5);
    // outside them two more that stand still, so that the opening is 17 m and not 34
    S.stage.mesh(m.door, [e * 13.5, 0, H.z0 - 0.5, 0], { mat: K.made, shadow: false });
    S.stage.solid(e * 13.5, 0, H.z0 - 0.5, 10, 9.4, 0.5);
    return { g, c, e };
  });
  S.slot = 13;
  S.setDoors = (w) => {
    S.slot = w;
    for (const d of S.doors) (d.g.position.x = q.x + d.e * (w / 2 + 5)), (d.c.x = d.g.position.x);
  };
  // the walls are looked up by where they were put, so each door is put in all the places it can come to
  for (const d of S.doors) S.W.solids.add(d.c, q.x + d.e * 9, H.z0, 9);
  S.setDoors(13);
  // the fuel truck wants to get away from the fire that is coming. It drives along the back wall, towards the way out at the side
  const [, , z] = FUEL,
    f = S.stage.mesh(m.fuel[0][1], [FROM, 0, z, -Math.PI / 2], { mat: K.in[m.fuel[0][0]], shadow: false }),
    more = m.fuel.slice(1).map(([i, g]) => S.stage.mesh(g, [0, 0, 0], { mat: K.in[i], shadow: false, to: f })),
    ray = S.stage.mesh(m.rays, [0, 0, 0], { mat: K.ray, shadow: false, to: f }),
    c = S.stage.solid(FROM, 0.3, z, 8, 2.9, 2.3);
  ray.visible = false;
  for (let x = FUEL[0]; x < FROM; x += 7) S.W.solids.add(c, x, z, 8);
  const t = (S.fuel = { x: FROM, y: 1.9, z, alive: true, go: false, v: 0 }),
    p = S.stage.prop({
      name: 'Fuel truck',
      x: FROM,
      y: 1.9,
      z,
      r: 3.6,
      hit: () => {
        t.alive = false;
        S.stage.drop(c);
        for (const o of [f, ...more]) o.material = S.stage.burnt;
        ray.visible = false;
        f.rotation.x = 0.16;
        bang(S, t.x, 1.9, z, [clamp(t.x + 7, -20, 20), 3.2, z + 14], 10, 1.2);
        flame(S, [t.x, 1.5, z], 1.8);
      },
    });
  let hum = 0;
  S.tickers.push((dt) => {
    if (!t.alive) return;
    const left = t.x - FUEL[0];
    t.v += clamp((t.go ? Math.min(TUNE.truck, left * 1.2) : 0) * pace(S) - t.v, -5 * dt, 2.6 * dt);
    t.x -= t.v * dt;
    f.position.x = c.x = p.x = t.x;
    if (!t.go) return;
    ray.visible = true;
    for (const e of [-0.8, 0.8]) S.sky.glow.add(t.x - 3.95, 1.12, z + e, 0.25, [4.4, 4, 3.3], 0.2);
    if (S.t % 0.5 < 0.25) S.sky.glow.add(t.x - 2.75, 2.95, z, 0.26, [5, 2, 0.2], 0.3);
    if ((hum -= dt) < 0) (hum = 0.3), S.snd.tone(t.x, 1.5, z, 88 + 6 * t.v, 86 + 6 * t.v, 0.4, 0.8, 'sawtooth', 9, 13);
  });
}
function burnt(S) {
  power('hangar', 0);
  for (const [x, z, k] of [[-13, -280, 2.6], [14, -281, 2.6], [1, -306, 2.4], [S.fuel ? S.fuel.x : FUEL[0], FUEL[2], 3]]) flame(S, [x, 1.5, z], k);
}
// ---- the works ----
function fires(S) {
  const m = made();
  S.fd = ['s1', 's2'].map((id, i) => {
    const q = OPEN.shop.find((o) => o.id === id),
      top = q.y + q.h / 2,
      g = S.stage.mesh(m.fire, [q.x, top, q.z, 0], { mat: K.made, shadow: false }),
      c = S.stage.solid(q.x, top, q.z, q.w, 2.5, 0.16);
    return { q, g, c, top, i, k: 0 };
  });
  S.store = batteries(S, STORE, 'Batteries', 1);
  S.store2 = batteries(S, STORE2, 'Second rack', -1);
}
function batteries(S, [x, , z], name, side) {
  const b = { x, y: 1.4, z, alive: true };
  S.stage.prop({
    name,
    x,
    y: 1.4,
    z: z - 0.4,
    r: 4,
    hit: () => {
      b.alive = false;
      bang(S, x, 1.4, z, [x + side * 6.4, 3.4, z + 12.5], 9.5, 1.25);
      // one pack takes the next: white jets and sparks, first in the middle and then in the racks beside it
      let t = 0,
        n = 0;
      for (const e of [-3.2, 0, 3.2]) S.stage.burn(x + e, z - 0.3, e ? 0.8 : 1.1, 0.7, 9, 9);
      S.tickers.push((dt) => {
        t += dt;
        while (n < t * 26 && t < 6) {
          n++;
          const X = x + rr(-1, 1) * Math.min(4, 1 + t * 2),
            Y = rr(0.4, 2.8);
          S.fx.emit(X, Y, z + rr(-0.9, 0.7), rr(-3, 3), rr(1, 6), rr(0, 5), 0.03, 0.014, rr(0.4, 1.1), [12, 10, 7], [6, 2, 0.3], 1, { add: 1, g: 8, drag: 0.4, wind: 0 });
          if (n % 6 === 0) S.stage.flash(X, Y, z, 1.6), S.snd.clank(X, Y, z, 0.5);
        }
      });
    },
  });
  return b;
}
function fall(S, t, dt) {
  for (const d of S.fd) {
    const [a, b] = TUNE.fire[d.i],
      k = clamp((t - a) / (b - a), 0, 1);
    if (k > 0 && !d.k) S.snd.creak(d.q.x, 3, d.q.z, 0.8);
    d.k = k;
    d.g.position.y = d.top - k * d.q.h;
    d.c.y0 = d.g.position.y;
    d.c.y1 = d.c.y0 + 2.5;
  }
  if ((S.siren = (S.siren || 0) - dt) < 0) {
    S.siren = 1.1;
    S.snd.tone(0, 6, -400, 520, 760, 0.9, 0.35, 'square', 0, 30);
  }
}
// people who are there and do not wait
function crowd(S, list) {
  for (const [x, z, tx, tz, sp] of list) {
    const a = S.stage.man(x, z, { yaw: R() * 6 });
    if (indoors([x, 1, z])) Object.assign(a.m, { y: 0, floor: 0 });
    a.wait(rr(0, 1.2)).go(tx, tz, sp || 5);
    a.rest = 'kneel';
    S.crew.push(a);
  }
}
// only: the ids of those that are left to go through, all without
function row(S, part, only) {
  S.G.gaps.clear(); // the ones from the part before
  S.gaps(OPEN[part].filter((q) => !only || only.includes(q.id)).map((q, i) => ({ ...q, name: i < 2 && !only ? q.name : '' })), { deny: false, line: '', single: true });
}
const again = (S, why) => {
  if (S.again || S.failed || S.over) return;
  S.why = why;
  S.retry();
};
function told(S) {
  if (S.why) S.hint(S.why, 4);
  S.why = '';
}

export const SNOW = {
  id: 'snow',
  name: 'Whiteout',
  line: 'You see nothing. Neither do they.',
  brief: `Three months later, in winter. The drones that came for you at night were built in one place, deep inside ${LAND}, and the squad has found it. A storm lies over the base today. Their radar does not see below five meters, and nobody flies in this. Go in under it and open the door for the others: the radar, the lights, the hangar, and the works. Lamps and wires show you the way. Slow drones ice up.`,
  base: { x: 0, z: 640, yaw: 0 },
  range: 40,
  hit: 0.8,
  grain: 0.45,
  up: 24,
  away: 1,
  plan: { high: 1 },
  fails: FAILS,
  tune: TUNE,
  start: () => ({}),
  build(S, id) {
    const G = S.G;
    S.W = G.world;
    S.U = G.units;
    S.fx = G.fx;
    G.base = this.base;
    S.sky.start(BASE, SKY[id]);
    S.snd.ambience({ birds: 0, wind: 0.8, muffle: 0.3, rain: 0 });
    winter(S);
    // never seen: warm.js draws it before take-off, so that the shader of what burns is not built when the first thing blows up
    S.stage.mesh(made().gen, [0, -50, 0, 0], { mat: S.stage.burnt, shadow: false }).visible = false;
    for (const f of G.fx.fires) if (f.far) f.life = 0; // the far fires belong to the other war
    S.fires = [];
    S.tickers = [];
    S.crew = [];
    S.ph = id;
    S.hold = 1;
    S.sec = 0;
    S.near = '';
    S.high = S.lit = 0;
    S.tower = S.radar = S.gen = S.spare = S.fuel = S.store = S.store2 = S.doors = S.fd = null;
    for (const p of LU.uBp.value) p.w = 0;
    S.snow = new Snow(S, { storm: { base: 3, peak: 9, shut: 0.75, open: 0.38, free: 15.5, gap: [2.4, 4] }, fence: { base: 2, peak: 5, fall: 0.8, run: 1, free: 12.5 }, hangar: { base: 1.5, peak: 4, fall: 0.7, run: 1, free: 13 }, works: { base: 1, peak: 2.5, fall: 0.6, run: 0.5, free: 8.5 } }[id]);
    S.snow.warm.push([-8, 2.7, -61, 4], [GEN[0], 1.5, GEN[2], 5], [SPARE[0], 1.5, SPARE[2], 5]);
    const n = ['storm', 'fence', 'hangar', 'works'].indexOf(id);
    if (n === 0) {
      radar(S);
      oncoming(S);
      power('base', 0); // nobody has seen it yet
    }
    if (n > 0) flame(S, [RADAR[0], 1, RADAR[2]], 1.6);
    if (n <= 1) {
      towers(S);
      S.gen = generator(S, GEN, 'Generator', true, [GEN[0] + 5, 3.2, GEN[2] + 14]);
      S.spare = generator(S, SPARE, 'Reserve generator', false, [SPARE[0] - 6, 3.2, SPARE[2] + 13]);
    }
    if (n === 0) for (const w of S.tower) w.on = 0;
    LU.uPw.value = n > 1 ? 0.03 : 1;
    LU.uDk.value = 0;
    LU.uFi.value.set(-999, 0);
    if (n > 1) power('base', 0), flame(S, [GEN[0], 1, GEN[2]], 1.7), flame(S, [SPARE[0], 1, SPARE[2]], 1.7);
    if (n <= 2) hangar(S), engines(S);
    if (n > 2) burnt(S);
    fires(S);
    awake(S);
    S.eye = null;
    // the display says it once: the battery holds less in this cold
    S.cool = n === 0 && !S.tries ? -1 : 0;
    S.warn = (W) => {
      if (S.cool < 0 && S.t > 7) S.cool = S.t + 3.2;
      if (S.cool > S.t) W.push(['BATTERY COLD', 0]);
    };
    for (const o of K.rows) o.visible = n > 1; // the shelves are far behind walls until then
    lamps(S, 1);
  },
  tick(S, dt) {
    const G = S.G;
    S.snow.update(dt);
    lamps(S, dt);
    if (S.failed || S.over) return;
    if (S.snow.ice > 0.5 && !S.iced && flying(S)) (S.iced = 1), S.hint('Ice on the glass. Speed clears it.', 3);
    for (const f of S.tickers) f(dt);
    // everyone who breathes shows it, each in his own time. It takes the light of the lamps, or it would be as dark as the night. And the leak in the pipes
    const cam = G.cam.position;
    for (const a of S.crew) {
      if (!a.alive || (a.puff = (a.puff ?? rr(0, 2.4)) - dt) > 0) continue;
      a.puff = rr(1.7, 2.6);
      const m = a.m,
        sx = Math.sin(m.yaw),
        sz = Math.cos(m.yaw);
      const y = m.y + (m.pose === 'kneel' ? 1.22 : m.pose === 'prone' ? 0.4 : 1.62);
      if (Math.hypot(m.x - cam.x, m.z - cam.z) < 50) for (let i = 0; i < 5; i++) S.fx.emit(m.x + sx * 0.28, y, m.z + sz * 0.28, sx * rr(0.3, 1), rr(0.1, 0.35), sz * rr(0.3, 1), 0.07, rr(0.24, 0.5), rr(0.8, 1.5), [1.5, 1.6, 1.8], [1, 1.1, 1.25], 0.34, { add: 0.4, tear: 0.2, drag: 1.7, g: -0.12, wind: 0.12, shape: 0 });
    }
    if ((S.br = (S.br || 0) - dt) < 0) {
      S.br = 0.12;
      if (cam.z < 40 && cam.z > -90) for (let i = 0; i < 2; i++) steam(S, -8.6 + rr(-1, 1), 2.9, -61, 1.6, 2);
    }
    if (S.clock && !S.wait) {
      S.sec = Math.max(0, S.sec - dt * pace(S));
      S.hold = S.sec / S.clock;
      if (S.sec <= 0) S.late();
    }
  },
  stake(S) {
    if (!S.clock || S.wait) return null;
    return { name: S.what, hold: S.hold, near: S.near, left: S.sec };
  },
  noDrones: () => ({ bang: null }),
  beats: [
    {
      id: 'storm',
      name: 'the storm',
      cp: true,
      drones: 3,
      *run(S) {
        S.ph = 'storm';
        S.launch = START.storm;
        row(S, 'storm');
        S.what = 'The others';
        S.clock = S.sec = TUNE.storm;
        S.late = () => S.fail('seen', { at: [RADAR[0], 4, RADAR[2]], bang: null });
        S.snd.music('tense');
        S.goal('Follow the lamps. Destroy the radar');
        S.mark({ x: RADAR[0], y: 4, z: RADAR[2], label: 'Radar', kind: 'goal' });
        if (!S.tries) {
          S.place('Whiteout', `Three months later. Deep inside ${LAND}.`);
          S.say('sn.start');
        }
        S.say('sn.low', { old: 9 });
        S.go(
          (function* () {
            yield () => S.sec < 20;
            S.say('sn.time', { old: 3 });
          })(),
        );
        S.go(
          (function* () {
            yield () => S.G.q.p[2] < 236 && flying(S);
            S.say('sn.radar', { now: 1 });
          })(),
        );
        yield () => !S.radar.alive;
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.say('sn.blind', { now: 1 });
        S.sky.to(SKY.fence, 2.6);
        yield SEEN;
        return 'fence';
      },
    },
    {
      id: 'fence',
      name: 'the fence',
      cp: true,
      drones: 3,
      *run(S) {
        S.ph = 'fence';
        S.wait = false;
        S.launch = START.fence;
        S.sky.to(SKY.fence, 0.6);
        Object.assign(S.snow.o, { base: 2, peak: 5, fall: 0.8, run: 1, shut: 0.32, open: 0, free: 12.5, gap: [3.6, 6.4] });
        power('base', 1);
        for (const w of S.tower) w.on = 1;
        row(S, 'fence');
        S.what = 'The others';
        S.clock = S.sec = TUNE.fence;
        S.late = () => S.fail('fence', { at: [TOWERS[0][0], 9, TOWERS[0][1]], bang: null });
        S.snd.music('pulse');
        S.goal('Hit the generator in the yard');
        S.mark({ x: GEN[0], y: 2, z: GEN[2], label: 'Generator', kind: 'goal' });
        S.say('sn.fence', { now: 1 });
        crowd(S, [[8, 22, 24, 14], [12, -14, 28, -8], [-16, -40, -26, -50], [4, -72, 18, -80], [10, -120, 24, -112]]);
        yield () => !S.gen.alive;
        S.note('first generator');
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.G.gaps.clear();
        // It is not over. The lights go, and come back: there is a second one, beside the first, and he has to turn towards it out of the alley
        yield 0.5;
        yield* flicker(S);
        yield 0.5;
        row(S, 'fence', ['alley']);
        S.launch = START.spare;
        S.G.left = Math.max(2, S.G.left);
        S.clock = S.sec = TUNE.spare;
        S.goal('The reserve is running. Hit that one too');
        S.mark({ x: SPARE[0], y: 2, z: SPARE[2], label: 'Reserve generator', kind: 'goal' });
        S.wait = false;
        S.snd.music('rise');
        yield () => !S.spare.alive;
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.snd.music('hush');
        S.G.gaps.clear();
        yield SEEN;
        // from far away and high: the whole base with every lamp burning, then dark in waves, and only then the alarm
        S.eye = { x: -4, y: 6, z: -30 };
        S.sky.to({ ...SKY.hangar, d: 0.0042 }, 0.2);
        S.shot({ from: (t) => [52 - t * 1.2, 50 + t * 0.5, -196 + t * 1.5], to: [-6, 0, -52], len: 6.6, min: 0.8, fov: 0.62 });
        yield 0.9;
        S.go(dark(S), true);
        yield 3;
        for (let i = 0; i < 3; i++) S.snd.tone(20, 8, -110, 380, 610, 1.1, 0.9, 'square', 0, 90, i * 1.2);
        S.say('sn.dark', { now: 1 });
        yield () => !S.view;
        S.eye = null;
        return 'hangar';
      },
    },
    {
      id: 'hangar',
      name: 'the hangar',
      cp: true,
      drones: 1,
      *run(S) {
        S.ph = 'hangar';
        S.wait = false;
        S.G.left = Math.max(1, S.G.left);
        S.launch = START.hangar;
        S.sky.to(SKY.hangar, 0.4);
        Object.assign(S.snow.o, { base: 1.5, peak: 4, fall: 0.7, run: 1, free: 13 });
        S.tower && S.tower.forEach((w) => (w.on = 0));
        row(S, 'hangar');
        S.what = 'The hangar';
        S.clock = S.sec = TUNE.doors;
        S.late = () => 0;
        told(S);
        S.snd.music('rise');
        S.goal('In before the doors shut. Hit the fuel truck, it is driving off');
        S.mark(() => S.fuel.alive && { x: S.fuel.x, y: 2.4, z: S.fuel.z, label: 'Fuel truck', kind: 'goal' });
        S.say('sn.doors', { now: 1 });
        leaves(S);
        crowd(S, [[-7, -258, -9, -276], [8, -258, 10, -276], [4, -272, 18, -300], [-6, -298, -20, -310]]);
        let t = 0,
          in_ = false,
          grind = 0;
        S.tickers.push((dt) => {
          if (S.wait || S.again) return;
          t += dt * pace(S);
          S.setDoors(Math.max(0, 13 * (1 - t / TUNE.doors)));
          if ((grind -= dt) < 0 && S.slot > 0) (grind = 0.5), S.snd.noise(0, 1, HANGAR.z0, 240, 170, 0.6, 0.8, 'bandpass', 3, 22), S.snd.creak(R() < 0.5 ? -8 : 8, 4, HANGAR.z0, 0.25);
          const p = S.G.q.p;
          if (p[2] < HANGAR.z0 - 0.4 && Math.abs(p[0]) < 25) in_ = S.fuel.go = true;
          S.near = 'Doors closing';
          if (in_) S.clock = 0; // he made it: nothing counts down any more
          if (!in_ && S.slot < 0.3 && flying(S)) S.fail('shut', { at: [0, 4, HANGAR.z0], bang: null, hit: 0.3, cut: 0.7 });
        });
        S.onLost = () => S.fuel.alive && again(S, in_ ? 'It drives. Aim in front of the fuel truck.' : 'In while the gap is wide. Do not brake.');
        yield () => !S.fuel.alive;
        S.onLost = null;
        S.wait = true;
        S.marks = [];
        S.goal('');
        S.snd.music('hush');
        S.stage.fireball(S.fuel.x, 2, S.fuel.z, 3);
        yield SEEN - 0.4;
        // from outside: it comes out through the gap
        S.shot({ from: (t) => [20 - t, 5 + t * 0.6, -214 + t * 2], to: [0, 5, HANGAR.z0], len: 3.6, min: 1.2, shake: 0.6, fov: 0.62 });
        burnt(S);
        for (let i = 0; i < 5; i++) {
          S.fx.blast(rr(-14, 14), rr(1, 5), -270 - i * 13, 2.2);
          S.stage.fireball(rr(-10, 10), 3, -268 - i * 12, 2.6);
          for (let k = 0; k < 26; k++) S.fx.emit(rr(-1, 1) * (S.slot / 2 + 0.4), rr(0.5, 8), HANGAR.z0 + 1, rr(-3, 3), rr(0, 4), rr(10, 30), 1.2, rr(3, 5), rr(0.5, 1.1), [6.5, 3, 0.8], [1.2, 0.25, 0.04], 0.8, { add: 0.85, drag: 2 });
          S.snd.cannon(0, 3, -275, 1.2);
          yield 0.22;
        }
        S.say('sn.burn', { now: 1 });
        yield () => !S.view;
        return 'works';
      },
    },
    {
      id: 'works',
      name: 'the works',
      cp: true,
      drones: 1,
      *run(S) {
        S.ph = 'works';
        S.wait = false;
        S.G.left = Math.max(1, S.G.left);
        S.launch = START.works;
        S.sky.to(SKY.works, 0.4);
        Object.assign(S.snow.o, { base: 1, peak: 2.5, fall: 0.6, run: 0.5, free: 8.5 });
        for (const o of K.rows) o.visible = true;
        row(S, 'shop');
        S.what = 'The fire doors';
        S.clock = S.sec = TUNE.fire[1][1];
        S.late = () => 0;
        told(S);
        S.snd.music('pulse');
        S.goal('Hit the batteries at the far end');
        S.mark({ x: STORE[0], y: 1.6, z: STORE[2], label: 'Batteries', kind: 'goal' });
        S.say('sn.works', { now: 1 });
        crowd(S, [[2, -377, -9, -376], [-4, -391, -10, -390], [5, -402, 10, -402], [-7, -426, -10, -425], [6, -449, 10, -448], [-3, -461, -10, -460]]);
        // the last shift, outside by the long wall. They run when the first pack goes
        const out = [[14.5, -384], [15, -392], [14.2, -399], [15.5, -407], [14.6, -416], [15.2, -428], [14.4, -437]].map(([x, z]) => S.stage.man(x, z, { yaw: R() * 6 }));
        S.crew.push(...out);
        let t = 0;
        S.tickers.push((dt) => {
          if (S.wait || S.again) return;
          t += dt * pace(S);
          fall(S, t, dt);
          const z = S.G.q.p[2],
            n = z < OPEN.shop[6].z ? 2 : z < OPEN.shop[3].z ? 1 : 0;
          S.near = n ? 'One more door' : 'Two doors';
          if (n > 1) S.clock = 0;
          if (n < 2 && S.fd[n].k >= 1 && flying(S)) S.fail('fire', { at: [S.fd[n].q.x, 2, S.fd[n].q.z], bang: null, hit: 0.3, cut: 0.7 });
          if (n && !S.rows) (S.rows = 1), S.say('sn.rows', { old: 2 });
        });
        S.onLost = () => S.store.alive && again(S, 'Look at the next opening before you are through this one.');
        yield () => !S.store.alive;
        S.onLost = null;
        S.note('first rack');
        S.wait = true;
        S.clock = 0;
        S.marks = [];
        S.goal('');
        S.G.gaps.clear();
        // There is one more, on the other side of the room. He comes out of the last shelf with it to his right
        yield SEEN;
        row(S, 'shop', ['r5']);
        S.launch = START.second;
        S.G.left = Math.max(2, S.G.left);
        S.goal('Find the second rack, on the other side');
        S.mark({ x: STORE2[0], y: 1.6, z: STORE2[2], label: 'Second rack', kind: 'goal' });
        S.wait = false;
        S.snd.music('rise');
        yield () => !S.store2.alive;
        S.wait = true;
        S.clock = 0;
        S.marks = [];
        S.goal('');
        S.G.gaps.clear();
        S.snd.music('hush');
        out.forEach((a, i) => a.wait(0.1 * i).go(47 + 3 * i, -372 + 4 * i, rr(5.4, 6.6)));
        S.snow.o.dir = [-0.93, 0.36]; // the smoke leans away from where one looks at last
        Object.assign(S.snow.o, { base: 5, peak: 7 });
        yield SEEN;
        // The end. The hall goes from the far end to the near one, and then it is quiet
        const far = [46, 24, -352],
          F = LU.uFi.value;
        S.shot({ from: (t) => [far[0] + t * 0.8, far[1] + t * 0.7, far[2] - t * 0.5], to: (t) => {
          // from the fire and out into the dark beside it
          const k = clamp((t - 7) / 3.4, 0, 1),
            e = k * k * (3 - 2 * k),
            u = Math.min(t, 8);
          return [e * 26 + (1 - e) * 4, 5 + e * 22, -412 + u * (1 - e) - e * 88];
        }, len: 60, min: 14, fov: 0.6 }); // to the very end, so that nothing comes back after the red light
        F.set(STORE[2] - 6, 1);
        S.tickers.push((dt) => (F.y = Math.min(1, F.y + dt)));
        yield 1.1;
        for (let i = 0; i < 11; i++) {
          const z = STORE[2] + i * 11; // from rack to rack, the length of the hall
          F.x = z + 6;
          S.fx.blast(rr(-6, 6), 7.5, z, 2.2);
          S.stage.fireball(rr(-7, 7), 7, z, 2.6);
          flame(S, [rr(-7, 7), 7.8, z], 2.8);
          S.snd.cannon(0, 3, z, 1.3);
          yield 0.24;
        }
        F.x = -365;
        K.rows.forEach((o) => (o.visible = false)); // and all their lamps with them
        S.say('sn.done');
        let pop = 0.5;
        S.tickers.push((dt) => {
          if ((pop -= dt) > 0 || S.lone >= 0) return;
          pop = rr(0.35, 0.9);
          S.stage.fireball(rr(-9, 9), 7.6, rr(-480, -380), rr(0.6, 1.1));
        });
        yield S.said;
        yield 1.1; // nothing is said, and nothing more blows up
        // one red light, far out in the dark, where nobody of ours is
        S.lone = S.gone = 0;
        S.tickers.push((dt) => {
          S.lone += dt;
          const t = S.lone,
            k = clamp(t / 0.5, 0, 1) * (S.gone ? 0 : 1),
            x = 27 + Math.sin(t * 0.7) * 2,
            y = 29 + Math.sin(t * 1.3) * 0.5 + t * 0.2;
          S.sky.glow.add(x, y, -492, 0.7, [9 * k, 0.5 * k, 0.2 * k], 0.12);
          if (k && (S.hum = (S.hum || 0) - dt) < 0) {
            S.hum = 0.3;
            const c = S.G.cam.position;
            S.snd.tone(c.x - 6, c.y, c.z - 6, 187, 184, 0.42, 0.13, 'sawtooth', 6, 20);
            S.snd.tone(c.x - 6, c.y, c.z - 6, 197.5, 199, 0.42, 0.11, 'sawtooth', 7, 20);
          }
        });
        yield 2.6;
        S.say('sn.red');
        yield S.said;
        yield 1.2; // it hangs there and looks back, and then it is put out
        S.gone = 1;
        yield 1.8;
      },
    },
  ],
  finish(S, D) {
    D.facts.winter = 1;
  },
  report: () => ({ text: 'The works are gone, and so is everything they had built.' }),
};
