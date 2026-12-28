import { SITES, BASE, WOODS, roadX, woodAt } from './world.js';
import { RUINS } from './ruins.js';
import { FRONT } from './frontplan.js';
import { STORIES } from './campaign.js';
const near = (R, s, r) => {
  const a = R() * 6.283,
    d = Math.sqrt(R()) * r;
  return [s.x + Math.cos(a) * d, s.z + Math.sin(a) * d];
};
export function garrison(U, W, R, o = {}) {
  // people that are always there, on both sides
  const L = W.enemyLine,
    O = W.ownLine;
  for (let i = 0; i < (o.line ?? 16); i++) {
    const p = L[(R() * L.length) | 0];
    U.man(p[0], p[1], { trench: 1 });
  }
  for (let i = 0; i < (o.own ?? 14); i++) {
    const p = O[(R() * O.length) | 0];
    if (Math.abs(p[0] - (o.clear ?? 9999)) > 14) U.man(p[0], p[1], { trench: 1, own: 1 });
  }
  for (let i = 0; i < (o.village ?? 9); i++) {
    const [x, z] = near(R, SITES.village, 120);
    U.man(x, z);
  }
}
const front = (x) => ({ x, z: 478, yaw: 0 }),
  at = (v, label, main) => ({ x: v.x, y: v.y + 3, z: v.z, label, main, u: v }),
  // the soldiers' marker: the last place the search drone reported, or the area to go to before that
  known = (G, x, z, r, label) => [G.uav.main || { x, y: G.world.base(x, z) + 3, z, r, label, main: true }],
  clock = (s) => Math.max(0, (s / 60) | 0) + ':' + String(Math.max(0, (s % 60) | 0)).padStart(2, '0');
const FX = 585,
  FW = WOODS[1];
// a point in the ruined town's own frame, and the middle of a building there
const inTown = (x, z) => ({
    x: RUINS.town.x + x * Math.cos(RUINS.town.yaw) + z * Math.sin(RUINS.town.yaw),
    z: RUINS.town.z - x * Math.sin(RUINS.town.yaw) + z * Math.cos(RUINS.town.yaw),
  }),
  hideMark = (n) =>
    inTown(...{ 'Blokk 1': [7, 16], 'Blokk 2': [-54, 16], 'Blokk 3': [50, 29], Skolen: [-70, -42], Butikkene: [7, -17], Kulturhuset: [55, -46] }[n]);
// start on the road east of the ruined town, facing it
const TOWN = RUINS.town,
  ruinBase = (d) => ({ x: TOWN.x + d * Math.cos(TOWN.yaw), z: TOWN.z - d * Math.sin(TOWN.yaw), yaw: Math.PI / 2 + TOWN.yaw });
// the grenade drone needs longer in the forest
const time = (G) => G.m.limit + (G.frame === 'bomber' ? 80 : 0);
export const MISSIONS = {
  ...STORIES,
  front: FRONT,
  forest: {
    name: 'Skogen',
    sub: 'Fly fort og lavt mellom trærne. Høyt oppe blir du skutt ned.',
    bomber: true,
    frame: 'strike',
    drones: 24,
    fast: 15, // at high tempo
    quick: true,
    base: { x: FX, z: 462, yaw: 0 },
    ceiling: 18,
    bombers: 6,
    limit: 360,
    range: 55,
    hit: 0.8,
    brief:
      'Fienden har gått inn i skogen foran deg, i seks små grupper. Finn dem og slå ut nok av dem før tiden går ut. Søkedronen sirkler bak linjen vår og viser hvor de sist ble sett. Hold deg under tretoppene: over 18 meter ser luftvernet deg. Da får du et kort varsel før det begynner å skyte.',
    map: { view: [190, -130, 790], marks: [{ x: FW.x, z: FW.z, r: 215, label: 'Søk i skogen' }] },
    setup(G) {
      const { units: U, world: W, R } = G;
      garrison(U, W, R, { line: 10, village: 0 });
      G.all = [];
      G.gr = [];
      for (let k = 0, tries = 0; k < 6 && tries < 900; tries++) {
        const x = FW.x + (R() - 0.5) * 400,
          z = FW.z + (R() - 0.5) * 400;
        if (woodAt(x, z) < 0.8 || Math.hypot(x - FX, z - 462) < 120 || G.gr.some((g) => Math.hypot(g.x - x, g.z - z) < 85)) continue;
        const g = { x, z, m: [] };
        for (let i = 0; i < (k < 2 ? 3 : 2); i++) {
          const m = U.man(x + (R() - 0.5) * 5, z + (R() - 0.5) * 5, { roam: 17, g: k, lead: g.m[0] });
          g.m.push(m);
          G.all.push(m);
        }
        if (k === 1 || k === 4) U.vehicle('uaz', x + 5, z + 4, R() * 6);
        G.gr.push(g);
        k++;
      }
      G.need = Math.min(G.frame === 'bomber' ? 5 : G.set.tempo === 'real' ? 7 : 11, G.all.length);
      G.obj = [
        ['Tatt', () => G.all.filter((m) => !m.alive).length + ' av ' + G.need],
        ['Tid igjen', () => clock(time(G) - G.t)],
      ];
    },
    uav: { x: FX, z: 590, r: 100, h: 150 }, // behind our own line, out of reach of the air defence
    targets: (G) => known(G, FW.x, FW.z, 215, 'Søk i skogen'),
    // the group closest to the pilot, from what the search drone knows
    focus(G, seen) {
      const p = G.q.p,
        d = (e) => Math.hypot(e.x - p[0], e.z - p[2]),
        n = seen.reduce((a, b) => (d(b) < d(a) ? b : a));
      return { men: seen.filter((e) => e.m.g === n.m.g), label: 'Sist sett her', r: 18 };
    },
    check(G) {
      return G.all.filter((m) => !m.alive).length >= G.need ? 'win' : G.t > time(G) ? 'Tiden gikk ut.' : null;
    },
  },
  ruins: {
    name: 'Ruinene',
    tilt: 15,
    sub: 'Presisjonsflyging, 5". Fly inn gjennom vinduer og ganger og finn dem.',
    frame: 'strike',
    drones: 14,
    quick: true,
    base: ruinBase(165),
    limit: 420,
    range: 45,
    hit: 0.4,
    brief:
      'Fienden gjemmer seg i seks bygninger i den utbombede byen rett frem. Ta minst fem av skjulestedene før tiden går ut. Merket viser bygning og etasje, og når du er nær, viser et blått merke veien inn. Vegger og gulv stopper sprengladningen, så du må inn i riktig rom.',
    map: {
      view: [-590, 750, 370],
      marks: ['Blokk 1', 'Blokk 2', 'Blokk 3', 'Skolen', 'Butikkene', 'Kulturhuset'].map((n) => ({ ...hideMark(n), r: 7, label: n })),
    },
    setup(G) {
      const { units: U, world: W, R } = G;
      W.ruinGates.visible = false;
      garrison(U, W, R, { line: 6, own: 6, village: 0 });
      G.hides = W.ruinHides.map((h) => {
        const m = [];
        for (let i = 0; i < h.n; i++) m.push(U.man(h.x + (R() - 0.5) * h.r, h.z + (R() - 0.5) * h.r, { floor: h.y, room: h.r * 0.8 }));
        return { ...h, m };
      });
      for (let i = 0; i < 3; i++) U.man(G.m.base.x + 3 + i * 1.5, G.m.base.z + 4 + i, { own: 1 });
      G.need = 5;
      G.aimed = null;
      G.obj = [
        ['Skjulesteder tatt', () => G.hides.filter((h) => h.m.every((m) => !m.alive)).length + ' av ' + G.need],
        ['Tid igjen', () => clock(G.m.limit - G.t)],
      ];
    },
    tick(G) {
      for (const h of G.hides)
        if (!h.done && h.m.every((m) => !m.alive)) {
          h.done = true;
          G.log(h.name + ' er ryddet.');
        }
    },
    targets(G) {
      const p = G.q.p,
        o = [];
      let b = null,
        bd = 1e9;
      for (const h of G.hides) {
        if (h.done) continue;
        // stick to the one you are after unless another is clearly closer
        const d = Math.hypot(h.x - p[0], h.y - p[1], h.z - p[2]) - (h === G.aimed ? 30 : 0);
        if (d < bd) {
          bd = d;
          b = h;
        }
      }
      if (b && b === G.aimed) bd += 30;
      G.aimed = b;
      for (const h of G.hides) if (!h.done && h !== b) o.push({ x: h.x, y: h.y + 1, z: h.z, label: '' });
      if (b) {
        const l = b.m.filter((m) => m.alive),
          t = bd < 14 && l[0] ? l[0] : b,
          e = b.door,
          text = b.name + ', ' + b.label,
          // close by, but still outside: point at the way in instead
          out = bd < 95 && Math.hypot(e.x - p[0], e.y - p[1], e.z - p[2]) > 3 && bd > Math.hypot(e.x - b.x, e.y - b.y, e.z - b.z) - 1;
        o.push({ x: t.x, y: t.y + 1.2, z: t.z, label: text, main: !out });
        if (out) o.push({ x: e.x, y: e.y, z: e.z, label: 'Inn her: ' + text, main: true, own: true });
      }
      return o;
    },
    check(G) {
      return G.hides.filter((h) => h.m.every((m) => !m.alive)).length >= G.need ? 'win' : G.t > G.m.limit ? 'Tiden gikk ut.' : null;
    },
  },
  course: {
    name: 'Ruinløypa',
    tilt: 20,
    sub: 'Øvelse. Tolv porter gjennom ruinene, med rundetid.',
    drones: Infinity,
    pick: true,
    base: ruinBase(150),
    brief:
      'Ingen fiender. Fly gjennom de oransje portene i rekkefølge: gjennom bussen, butikken, sykehuskorridoren, kulturhuset og to boligblokker. Pilen viser neste port. Krasjer du, starter runden på nytt.',
    map: {
      view: [-590, 750, 370],
      marks: [
        { ...inTown(74, 2.5), r: 6, label: 'Bussen' },
        { ...inTown(4, -16), r: 8, label: 'Butikken' },
        { ...inTown(8, -58), r: 9, label: 'Sykehuset' },
        { ...inTown(66, -46), r: 9, label: 'Kulturhuset' },
        { ...inTown(0, 17), r: 8, label: 'Blokk 1' },
        { ...inTown(50, 36), r: 8, label: 'Blokk 3' },
      ],
    },
    gates: (G) => G.world.ruinCourse,
    setup(G) {
      G.world.ruinGates.visible = true;
      G.laps = 0;
      G.obj = [
        ['Port', () => (G.lap && G.lap.i >= 0 ? G.lap.i + 1 : 1) + ' av ' + G.world.ruinCourse.length],
        ['Rundetid', () => (G.lap && G.lap.i >= 0 ? (G.t - G.lap.t).toFixed(1) + ' s' : 'starter i første port')],
        ['Beste runde', () => (G.lap && G.lap.best ? G.lap.best.toFixed(1) + ' s' : 'ingen ennå')],
      ];
    },
    tick(G) {
      const l = G.lap;
      if (l && l.i >= 0 && G.lost) {
        l.i = -1;
        G.log('Runden starter på nytt i første port.');
      }
    },
    targets(G) {
      const i = Math.max(0, G.lap ? G.lap.i : 0),
        g = G.world.ruinCourse[i];
      return [{ x: g.x, y: g.y, z: g.z, label: 'Port ' + (i + 1), main: true, own: true }];
    },
  },
  free: {
    map: {
      view: [-470, 180, 900],
      marks: [
        { x: 260, z: 760, r: 85, label: 'Porter' },
        { x: -230, z: 700, r: 30, label: 'Betongbygg' },
        { x: 0, z: 280, r: 130, label: 'Mål' },
      ],
    },
    targets(G) {
      const o = [],
        l = G.lap;
      if (l && l.i >= 0) {
        const g = G.world.gates[l.i];
        o.push({ x: g.x, y: g.y, z: g.z, label: 'Port ' + (l.i + 1), main: true, own: true });
      }
      return o;
    },
    name: 'Fri flyging',
    sub: 'Porter, betongskjelett og stillestående mål. Ubegrenset med droner.',
    drones: Infinity,
    pick: true,
    base: { ...BASE, yaw: 0 },
    pad: { x: 20, z: 474 },
    brief: 'Ingen oppgave. Fly portene øst for basen, tren i betongbygget nordvest for den, eller finn målene i ingenmannsland. Trykk L for å øve på å riste av et missil.',
    setup(G) {
      const { units: U, world: W } = G;
      U.vehicle('truck', -30, 610, 0.6, { tag: 'mål' });
      U.vehicle('tank', 70, 300, 2.4, { tag: 'mål' });
      U.vehicle('ifv', -120, 240, 1.1, { tag: 'mål' });
      U.vehicle('uaz', 140, 560, 1.9, { tag: 'mål' });
      U.vehicle('crates', 40, 640, 0.3);
      garrison(U, W, G.R, { line: 8, village: 6 });
      G.obj = [
        [
          'Rundetid i portene',
          () =>
            G.lap && G.lap.i >= 0
              ? G.lap.best
                ? 'best ' + G.lap.best.toFixed(1) + ' s'
                : 'port ' + (G.lap.i + 1) + ' av 8'
              : 'fly gjennom første port',
        ],
      ];
    },
  },
  convoy: {
    name: 'Konvoien',
    sub: 'Angrep, 7". Stopp forsyningene før de når fronten.',
    bomber: true,
    bombers: 4,
    pad: { x: 62, z: 150 }, // resupply point for the grenade drone
    calm: { x: 62, z: 150, r: 80 },
    frame: 'seven',
    drones: 5,
    base: front(40),
    map: { view: [-980, -1130, 2000], marks: [{ x: roadX(-900), z: -900, r: 60, label: 'Konvoien kommer her' }] },
    targets(G) {
      return G.trucks
        .filter((t) => t.alive)
        .sort((a, b) => b.z - a.z)
        .slice(0, 1)
        .map((t) => at(t, 'Fremste bil', true));
    },
    brief:
      'Fire forsyningsbiler og en panservogn kjører sørover på hovedveien. Stopp minst tre av bilene før de når skyttergraven. Tyngre kjøretøy tåler mest forfra og minst bakfra og ovenfra. Panservognen kan skyte missil: bryt hardt når det er nær, eller gå bak noe.',
    setup(G) {
      const { units: U, world: W } = G,
        path = [];
      for (let z = -1100; z <= -62; z += 14) path.push([roadX(z), z]);
      G.trucks = [];
      ['ifv', 'truck', 'truck', 'truck', 'truck'].forEach((t, i) => {
        const z = -1020 - i * 19,
          v = U.vehicle(t, roadX(z), z, 0.1, { path: path.filter((p) => p[1] > z + 6), speed: 4.0 });
        if (t === 'truck') G.trucks.push(v);
      });
      garrison(U, W, G.R, { line: 13, village: 7 });
      G.obj = [
        ['Stoppede biler', () => G.trucks.filter((t) => !t.alive).length + ' av 3', () => G.trucks.filter((t) => !t.alive).length >= 3],
        [
          'Avstand til fronten',
          () => {
            const a = G.trucks.filter((t) => t.alive);
            return a.length ? Math.max(0, Math.round(-62 - Math.max(...a.map((t) => t.z)))) + ' m' : 'stoppet';
          },
        ],
      ];
    },
    check(G) {
      if (G.trucks.filter((t) => !t.alive).length >= 3) return 'win';
      if (G.trucks.filter((t) => t.alive && t.arrived).length >= 2) return 'To biler kom frem til fronten.';
      return null;
    },
  },
};
