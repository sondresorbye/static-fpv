import { SITES, BASE } from './world.js';
import { RUINS } from './ruins.js';
import { FRONT } from './frontplan.js';
import { STORIES } from './campaign.js';
import { Race } from './gaps.js';
import { TEST as WIRETEST } from './story/wiretest.js';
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
// a point in the ruined town's own frame
const inTown = (x, z) => ({
  x: RUINS.town.x + x * Math.cos(RUINS.town.yaw) + z * Math.sin(RUINS.town.yaw),
  z: RUINS.town.z - x * Math.sin(RUINS.town.yaw) + z * Math.cos(RUINS.town.yaw),
});
// start on the road east of the ruined town, facing it
const TOWN = RUINS.town,
  ruinBase = (d) => ({ x: TOWN.x + d * Math.cos(TOWN.yaw), z: TOWN.z - d * Math.sin(TOWN.yaw), yaw: Math.PI / 2 + TOWN.yaw });
export const MISSIONS = {
  ...STORIES,
  front: FRONT,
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
  wiretest: WIRETEST, // Practice: the drone on an optical fiber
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
};
