import { SITES, BASE, WOODS, roadX, woodAt } from './world.js';
import { RUINS } from './ruins.js';
import { FRONT } from './frontplan.js';
import { STORIES } from './campaign.js';
import { Race } from './gaps.js';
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
    inTown(...{ 'Block 1': [7, 16], 'Block 2': [-54, 16], 'Block 3': [50, 29], School: [-70, -42], Shops: [7, -17], Theater: [55, -46] }[n]);
// start on the road east of the ruined town, facing it
const TOWN = RUINS.town,
  ruinBase = (d) => ({ x: TOWN.x + d * Math.cos(TOWN.yaw), z: TOWN.z - d * Math.sin(TOWN.yaw), yaw: Math.PI / 2 + TOWN.yaw });
// the grenade drone needs longer in the forest
const time = (G) => G.m.limit + (G.frame === 'bomber' ? 80 : 0);
export const MISSIONS = {
  ...STORIES,
  front: FRONT,
  forest: {
    name: 'The Forest',
    sub: 'Fly fast and low between the trees. Up high you get shot down.',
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
      'The enemy has moved into the forest ahead of you, in six small groups. Find them and take out enough of them before time runs out. The search drone circles behind our line and shows where they were last seen. Stay below the treetops: above 18 meters the air defense can see you. You get a short warning before it opens fire.',
    map: { view: [190, -130, 790], marks: [{ x: FW.x, z: FW.z, r: 215, label: 'Search the forest' }] },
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
        ['Taken', () => G.all.filter((m) => !m.alive).length + ' of ' + G.need],
        ['Time left', () => clock(time(G) - G.t)],
      ];
    },
    uav: { x: FX, z: 590, r: 100, h: 150 }, // behind our own line, out of reach of the air defence
    targets: (G) => known(G, FW.x, FW.z, 215, 'Search the forest'),
    // the group closest to the pilot, from what the search drone knows
    focus(G, seen) {
      const p = G.q.p,
        d = (e) => Math.hypot(e.x - p[0], e.z - p[2]),
        n = seen.reduce((a, b) => (d(b) < d(a) ? b : a));
      return { men: seen.filter((e) => e.m.g === n.m.g), label: 'Last seen here', r: 18 };
    },
    check(G) {
      return G.all.filter((m) => !m.alive).length >= G.need ? 'win' : G.t > time(G) ? 'Time ran out.' : null;
    },
  },
  ruins: {
    name: 'The Ruins',
    tilt: 15,
    sub: 'Precision flying, 5". Go in through windows and hallways and find them.',
    frame: 'strike',
    drones: 14,
    quick: true,
    base: ruinBase(165),
    limit: 420,
    range: 45,
    hit: 0.4,
    brief:
      'The enemy is hiding in six buildings in the ruined town straight ahead. Clear at least five of the hiding places before time runs out. The marker shows building and floor, and when you are close a marker shows the way in. Walls and floors stop the blast, so you have to get into the right room.',
    map: {
      view: [-590, 750, 370],
      marks: ['Block 1', 'Block 2', 'Block 3', 'School', 'Shops', 'Theater'].map((n) => ({ ...hideMark(n), r: 7, label: n })),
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
        ['Hiding places cleared', () => G.hides.filter((h) => h.m.every((m) => !m.alive)).length + ' of ' + G.need],
        ['Time left', () => clock(G.m.limit - G.t)],
      ];
    },
    tick(G) {
      for (const h of G.hides)
        if (!h.done && h.m.every((m) => !m.alive)) {
          h.done = true;
          G.line('clear.' + h.name.toLowerCase().replace(' ', ''));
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
        if (out) o.push({ x: e.x, y: e.y, z: e.z, label: 'Way in: ' + text, main: true });
      }
      return o;
    },
    check(G) {
      return G.hides.filter((h) => h.m.every((m) => !m.alive)).length >= G.need ? 'win' : G.t > G.m.limit ? 'Time ran out.' : null;
    },
  },
  course: {
    name: 'Ruin Run',
    tilt: 20,
    sub: 'Practice. Twelve gates through the ruins, against the clock.',
    drones: Infinity,
    pick: true,
    base: ruinBase(150),
    brief:
      "No enemies. The squad has set up twelve gates in the ruins from what they found: posts, planks and barrier tape. Fly them in order, through the bus, the shop, the hospital corridor, the theater and two apartment blocks. The clock starts at gate 1 and stops when you are back there. If you miss a gate, the clock runs on until you have gone back through it. If you crash, a new run starts.",
    map: {
      view: [-590, 750, 370],
      marks: [
        { ...inTown(74, 2.5), r: 6, label: 'Bus' },
        { ...inTown(4, -16), r: 8, label: 'Shop' },
        { ...inTown(8, -58), r: 9, label: 'Hospital' },
        { ...inTown(66, -46), r: 9, label: 'Theater' },
        { ...inTown(0, 17), r: 8, label: 'Block 1' },
        { ...inTown(50, 36), r: 8, label: 'Block 3' },
      ],
    },
    gates: (G) => G.world.ruinCourse,
    pulse: 'off', // nobody is there
    race: true, // gaps.js has the gates, the clock and the record
    setup(G) {
      const R = new Race(G),
        L = R.lap;
      G.obj = [
        ['Gate', () => (L.i >= 0 ? L.i + 1 : 1) + ' of ' + G.world.ruinCourse.length],
        ['Lap time', () => (L.i >= 0 ? (G.t - L.t).toFixed(1) + ' s' : 'starts at gate 1')],
        ['Against your best', () => (R.delta === null ? 'no split yet' : (R.delta < 0 ? '-' : '+') + Math.abs(R.delta).toFixed(2) + ' s')],
        ['Best lap', () => (R.best < 1e8 ? R.best.toFixed(2) + ' s' : 'none yet')],
      ];
    },
    // only for the map: the gate itself is marked by gaps.js
    targets(G) {
      const g = G.world.ruinCourse[Math.max(0, G.lap ? G.lap.i : 0)];
      return [{ x: g.x, y: g.y, z: g.z, label: '', main: true, gap: true }];
    },
  },
  free: {
    map: {
      view: [-590, 90, 1060],
      jams: [{ x: -330, z: 330, label: 'Practice jammer' }],
      marks: [
        { x: 260, z: 760, r: 85, label: 'Gates' },
        { x: -230, z: 700, r: 30, label: 'Concrete frame' },
        { x: 0, z: 280, r: 130, label: 'Targets' },
      ],
    },
    targets(G) {
      const o = [],
        l = G.lap;
      if (l && l.i >= 0) {
        const g = G.world.gates[l.i];
        o.push({ x: g.x, y: g.y, z: g.z, label: 'Gate ' + (l.i + 1), main: true, kind: 'gap' });
      }
      return o;
    },
    name: 'Free Flight',
    sub: 'Gates, a concrete skeleton and targets that stand still. Unlimited drones.',
    drones: Infinity,
    pick: true,
    base: { ...BASE, yaw: 0 },
    pad: { x: 20, z: 474 },
    brief: 'No objective. Fly the gates east of the base, train in the concrete building northwest of it, or find the targets in no man\'s land. A jammer stands in the fields to the west, off your way: learn there how close you can go. Press L to practice shaking off a missile.',
    setup(G) {
      const { units: U, world: W } = G;
      U.vehicle('truck', -30, 610, 0.6, { tag: 'target' });
      U.vehicle('tank', 70, 300, 2.4, { tag: 'target' });
      U.vehicle('ifv', -120, 240, 1.1, { tag: 'target' });
      U.vehicle('uaz', 140, 560, 1.9, { tag: 'target' });
      U.vehicle('jammer', -330, 330, 0.8).known = true;
      U.vehicle('crates', 40, 640, 0.3);
      garrison(U, W, G.R, { line: 8, village: 6 });
      G.obj = [
        [
          'Lap through the gates',
          () =>
            G.lap && G.lap.i >= 0
              ? G.lap.best
                ? 'best ' + G.lap.best.toFixed(1) + ' s'
                : 'gate ' + (G.lap.i + 1) + ' of 8'
              : 'fly through the first gate',
        ],
      ];
    },
  },
  convoy: {
    name: 'The Convoy',
    sub: 'Strike, 7". Stop the supplies before they reach the front.',
    bomber: true,
    bombers: 5,
    pad: { x: 62, z: 150 }, // resupply point for the grenade drone
    calm: { x: 62, z: 150, r: 80 },
    frame: 'seven',
    drones: 6, // one of them for the jammer
    base: front(40),
    map: { view: [-980, -1130, 2000], marks: [{ x: roadX(-900), z: -900, r: 60, label: 'The convoy comes here' }], jams: [{ x: roadX(-1000), z: -1000, reach: 130, label: 'Jammer, last in the column' }] },
    targets(G) {
      return G.trucks
        .filter((t) => t.alive)
        .sort((a, b) => b.z - a.z)
        .slice(0, 1)
        .map((t) => at(t, 'Lead truck', true))
        .concat(G.jam && G.jam.alive ? { ...at(G.jam, 'Jammer'), kind: 'foe' } : []);
    },
    brief:
      'Four supply trucks and an armored carrier are driving south on the main road. Stop at least three of the trucks before they reach the trench. Heavy vehicles are toughest from the front and weakest from behind and from above. A jammer drives last and breaks up your picture near the rear trucks: take the lead trucks from the front, or take the jammer first. The carrier can fire a missile: break hard when it is close, or get behind something.',
    setup(G) {
      const { units: U, world: W } = G,
        path = [];
      for (let z = -1100; z <= -62; z += 14) path.push([roadX(z), z]);
      G.trucks = [];
      ['ifv', 'truck', 'truck', 'truck', 'truck', 'jammer'].forEach((t, i) => {
        const z = -1020 - i * 19,
          v = U.vehicle(t, roadX(z), z, 0.1, { path: path.filter((p) => p[1] > z + 6), speed: 4.0, reach: 130 });
        if (t === 'jammer') (G.jam = v).known = true; // drives last and shields the trucks in front of it
        if (t === 'truck') G.trucks.push(v);
      });
      garrison(U, W, G.R, { line: 13, village: 7 });
      G.obj = [
        ['Trucks stopped', () => G.trucks.filter((t) => !t.alive).length + ' of 3', () => G.trucks.filter((t) => !t.alive).length >= 3],
        [
          'Distance to the front',
          () => {
            const a = G.trucks.filter((t) => t.alive);
            return a.length ? Math.max(0, Math.round(-62 - Math.max(...a.map((t) => t.z)))) + ' m' : 'stopped';
          },
        ],
      ];
    },
    check(G) {
      if (G.trucks.filter((t) => !t.alive).length >= 3) return 'win';
      if (G.trucks.filter((t) => t.alive && t.arrived).length >= 2) return 'Two trucks reached the front.';
      return null;
    },
  },
};
