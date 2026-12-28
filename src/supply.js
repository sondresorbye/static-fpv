import { roadX } from './world.js';
import { garrison } from './missions.js';
import { STORE } from './bomber.js';
// "Forsyningslinjen": made for the grenade drone. Twelve things to take behind the enemy trench, short trips from an outpost in
// no man's land, and a village that sends more people every time you come back for more.
const PAD = { x: 62, z: 150 },
  NEED = 10,
  WAVES = 5;
const SITES = [
  // [type, x, z, yaw, label], then how many soldiers there
  { at: [['mortar', -75, -98, 0.1, 'Bombekaster vest']], men: 3 },
  {
    at: [
      ['crates', -130, -128, 0.5, 'Kasser vest'],
      ['flatbed', -114, -142, 1.9, 'Lastebil vest'],
    ],
    men: 3,
  },
  { at: [['crates', 0, 0, STORE.yaw, 'Lageret, hull i taket']], store: true, men: 3 },
  {
    at: [
      ['flatbed', 196, -100, 0.4, 'Lastebil øst'],
      ['flatbed', 211, -112, 0.7, 'Lastebil øst'],
      ['crates', 199, -120, 0.2, 'Kasser øst'],
    ],
    men: 4,
  },
  { at: [['mortar', 112, -205, -0.1, 'Bombekaster øst']], men: 3 },
  {
    at: [
      ['flatbed', 30, -118, 1.2, 'Lastebil ved veien'],
      ['crates', 41, -126, 0.9, 'Kasser ved veien'],
    ],
    men: 3,
  },
  {
    at: [
      ['flatbed', -196, -112, 2.4, 'Lastebil lengst vest'],
      ['crates', -208, -118, 0.1, 'Kasser lengst vest'],
    ],
    men: 3,
  },
];
const inStore = (x, z) => {
  const c = Math.cos(STORE.yaw),
    s = Math.sin(STORE.yaw);
  return [STORE.x + x * c + z * s, STORE.z - x * s + z * c];
};
export const supply = {
  name: 'Forsyningslinjen',
  sub: 'Granatdrone. Slipp, fly hjem etter nye, og kom tilbake.',
  frame: 'bomber',
  drones: 3,
  base: { ...PAD, yaw: 0 },
  calm: { ...PAD, r: 95 },
  range: 115,
  hit: 0.5,
  brief:
    'Bak fiendens skyttergrav ligger ammunisjon, åpne lastebiler og to bombekastere. Ødelegg ti av tolv mål. Du flyr fra en fremskutt post i ingenmannsland og har fire granater om gangen. Hver tur hjem gir landsbyen tid til å sende flere folk frem. Lageret har hull i taket. Grav og vegger beskytter mot det som faller utenfor.',
  map: {
    view: [-330, -330, 720],
    marks: [
      { x: -202, z: -115, r: 18, label: 'Lengst vest' },
      { x: -106, z: -120, r: 40, label: 'Vest' },
      { x: 35, z: -122, r: 15, label: 'Veien' },
      { x: STORE.x, z: STORE.z, r: 16, label: 'Lager' },
      { x: 202, z: -110, r: 28, label: 'Lastebiler' },
      { x: 112, z: -205, r: 14, label: 'Bombekaster' },
    ],
  },
  uav: { x: 40, z: 70, r: 120 },
  setup(G) {
    const { units: U, world: W, R } = G;
    garrison(U, W, R, { line: 12, own: 14, village: 6 });
    G.goals = [];
    for (const s of SITES) {
      for (const [type, x, z, yaw, tag] of s.at) {
        const [X, Z] = s.store ? inStore(2.1, -1.5) : [x, z],
          v = U.vehicle(type, X, Z, yaw, { tag });
        v.roof = !!s.store;
        G.goals.push(v);
      }
      const [, x, z] = s.at[0];
      for (let i = 0; i < s.men; i++) {
        if (s.store) {
          const [a, b] = inStore(-2.6 + i * 1.5, 1.2 - (i % 2) * 1.6);
          U.man(a, b, { floor: STORE.floor, room: 1.1 });
        } else {
          const a = R() * 6.28,
            r = 2.6 + R() * 4;
          U.man(x + Math.cos(a) * r, z + Math.sin(a) * r);
        }
      }
    }
    for (let i = 0; i < 5; i++) U.man(PAD.x - 5 + i * 2.6, PAD.z + 5 + (i % 2) * 2, { own: 1 });
    G.wave = 0;
    G.quiet = 0;
    G.runs = 0;
    G.lorries = [];
    G.shells = [];
    G.mortarT = 5;
    G.obj = [
      ['Mål ødelagt', () => G.goals.filter((v) => !v.alive).length + ' av ' + NEED],
      ['Forsterkninger', () => (G.wave ? G.wave + (G.wave === 1 ? ' gruppe' : ' grupper') : 'ingen ennå')],
    ];
  },
  tick(G, dt) {
    const { units: U, world: W, R } = G;
    // the village answers every trip home, and every lost drone
    G.quiet += dt;
    const runs = G.bomb.stats.trips + G.sent - 1,
      goals = G.goals.filter((v) => v.alive);
    if (runs > G.runs && G.wave < WAVES && G.quiet > 20 && goals.length) {
      G.runs = runs;
      G.quiet = 0;
      G.wave++;
      const heavy = G.wave === 3 || G.wave === 5,
        t = goals[(R() * goals.length) | 0],
        x = t.x + (R() - 0.5) * 16,
        z = t.z - 14,
        path = [];
      for (let s = -300; s < z - 20; s += 14) path.push([roadX(s), s]);
      path.push([x, z]);
      const v = U.vehicle(heavy ? 'ifv' : 'uaz', roadX(-318), -318, 0, { path, speed: heavy ? 7 : 11 });
      v.crew = heavy ? 3 : 4;
      G.lorries.push(v);
      G.log(heavy ? 'Observatør: en panservogn er på vei fra landsbyen.' : 'Observatør: flere folk er på vei fra landsbyen.');
    }
    for (const v of G.lorries)
      if (v.alive && v.arrived && v.crew) {
        for (let i = 0; i < v.crew; i++) U.man(v.x + (i % 2 ? 2.4 : -2.4), v.z + 2 - i, { roam: 14 });
        v.crew = 0;
      }
    // the mortars keep shelling our line until they are gone
    G.mortarT -= dt;
    if (G.mortarT < 0) {
      G.mortarT = 5 + R() * 5;
      const m = goals.filter((v) => v.type === 'mortar'),
        v = m[(R() * m.length) | 0];
      if (v) {
        const c = G.cam.position;
        for (let i = 0; i < 7; i++) G.fx.emit(v.x, v.y + 1.5, v.z + 0.5, R() - 0.5, 5 + R() * 5, 1 + R(), 0.3, 2.2, 1.1, [0.5, 0.48, 0.44], [0.3, 0.3, 0.28], 0.5, { drag: 2.5 });
        G.snd.burst(Math.hypot(v.x - c.x, v.y - c.y, v.z - c.z), 1, 700, 0.3, 1.4);
        G.shells.push(4);
      }
    }
    G.shells = G.shells.map((t) => t - dt);
    while (G.shells[0] < 0) {
      G.shells.shift();
      const x = (R() - 0.5) * 420,
        z = 385 + R() * 25,
        c = G.cam.position;
      if (Math.hypot(x - c.x, z - c.z) > 70) G.fx.blast(x, W.height(x, z), z, 0.9);
    }
  },
  targets(G) {
    const p = G.q.p,
      d = (v) => Math.hypot(v.x - p[0], v.z - p[2]) - (v === G.aimed ? 25 : 0),
      l = G.goals.filter((v) => v.alive).sort((a, b) => d(a) - d(b));
    G.aimed = l[0];
    return l.map((v, i) => ({ x: v.x, y: v.y + 3 + (v.roof ? 1.5 : 0), z: v.z, label: v.tag, main: !i, u: v }));
  },
  check(G) {
    if (G.ownLost >= 4) return 'Du traff for mange av våre egne.';
    return G.goals.filter((v) => !v.alive).length >= NEED ? 'win' : null;
  },
};
