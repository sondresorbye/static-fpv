// The Long Wire: every number one tunes by, the places and the observer's clips. The rival's name is only said in the line lw.shrike. How the fiber works and what it stands is
// in the table FIBRE in fibre.js, and only there. The buildings are in wiresite.js.
import { BARN, FENCE, HOUSE, WAY, BIG, rack } from './wiresite.js';
// by level of danger: calm, normal, hard
export const NUM = {
  blind: { reach: 260, drones: [6, 3, 3] }, // metres to the edge of the first jammer's bubble in the open
  wire: { drones: [5, 3, 3] },
  inside: { drones: [5, 3, 3] },
  shrike: { drones: [6, 3, 3], downs: [1, 2, 2] }, // how many of his drones have to go
  big: { drones: [4, 2, 2] },
  // the door of the house, seconds: open when you are sent, then shut, and open again
  door: { first: [40, 30, 24], shut: 6, open: 14 },
  // soldiers. reach: metres at which they see a drone in front of them. near: behind their back. cone: how wide in front is, a cosine. point: seconds they
  // point at it before they fire. angry: seconds they go on after they have lost it. pace: how fast they walk
  men: { reach: [20, 24, 30], near: 4, cone: 0.35, point: [1.6, 0.9, 0.7], angry: 4, pace: 1.6 },
  hunt: {
    first: [9, 7, 5], // seconds before he goes for the fiber the first time
    gap: [9, 7, 5.5], // and between two attempts
    speed: [12, 17, 21], // m/s on the way down to it
    turn: [18, 24, 30], // m/s2, how sharply he can bend
    take: [11, 9, 7.5], // this close in front of him and he goes for you instead
    keep: [13, 11, 9], // seconds before he gives you up again
    back: 5, // seconds he waits at the most for you to look the other way
    high: 20, // metres over the ground when he waits
    wide: 42, // and how far out
    from: 0.4, // where he cuts, as a share of the way back from the drone
  },
};
export const level = (S) => Math.max(0, Math.min(2, S.G.set.danger ?? 1));
export const at = (S, l) => (Array.isArray(l) ? l[level(S)] : l);
export const FIRST = { x: -286, z: -806, yaw: 0.3 }, // the truck in the field
  FAR = { x: -262, z: -452, yaw: -0.02, v: 15, h: 9 }, // where the drones without a wire come from
  EDGE = { x: -269, z: -806, yaw: 0 }, // Bram with the reel: at the edge of the wood,
  YARD = { x: -266.4, z: -911, yaw: 0 }, // behind the barn,
  GLADE = { x: BIG.x + 1, z: -960, yaw: 0 }, // and behind the house
  GEN = { x: -259.4, z: -913.5, yaw: 0.5 };
const up = (S, x, z, h) => [x, S.G.world.height(x, z) + h, z];
const own = (S, p, text = 'Bram and you') => ({ at: up(S, p.x, p.z, 0.8), r: 1.6, t: 0.5, col: 'own', text, to: [-44, 36] });
// They show where it is and the way the day before looked. Not the patrol, and not him with the red light
export const CLIPS = {
  blind: (S) => ({
    len: 6.4,
    title: 'The edge of the wood',
    look: 'day',
    keys: [
      [0, up(S, -236, -742, 26), up(S, -281, -812, 1), 0.44],
      [6.4, up(S, -246, -750, 24), up(S, -283, -810, 1), 0.38],
    ],
    spots: [{ at: up(S, FIRST.x, FIRST.z, 1.8), r: 4, t: 0.8, col: 'goal', ink: 'foe', text: 'The jammer', to: [44, -40] }],
  }),
  wire: (S) => ({
    len: 5.2,
    title: 'Through the wood',
    look: 'day',
    keys: [
      [0, up(S, -259.3, -871.4, 25), up(S, -265, -896, 1.5), 0.5],
      [5.2, up(S, -255.8, -872, 25), up(S, -262, -905, 1.5), 0.44],
    ],
    open: { x: WAY[0].x, y: S.G.world.height(WAY[0].x, WAY[0].z) + WAY[0].y, z: WAY[0].z, w: WAY[0].w, h: WAY[0].h, t: 0.7 },
    spots: [{ at: up(S, GEN.x, GEN.z, 1), r: 2.4, t: 1.6, col: 'goal', text: 'The generator', to: [46, -34] }],
  }),
  inside: (S) => ({
    len: 5,
    title: 'The house',
    look: 'day',
    keys: [
      [0, up(S, -255.6, -907.5, 19), up(S, -265, -941, 2.6), 0.42],
      [5, up(S, -259, -906.5, 19), up(S, -265.4, -941, 2.6), 0.36],
    ],
    open: { x: WAY[2].x, y: S.G.world.height(WAY[2].x, WAY[2].z) + WAY[2].y, z: WAY[2].z, w: WAY[2].w, h: WAY[2].h, t: 0.6 },
    // the window of the room it stands in: it cannot be seen itself
    spots: [{ at: [HOUSE.x + 4, S.G.world.height(WAY[2].x, WAY[2].z) + HOUSE.fh + 1.9, HOUSE.z + HOUSE.d / 2 + 0.5], r: 1.2, t: 1.5, col: 'goal', text: 'The jammer, upstairs', to: [44, -40] }],
  }),
  shrike: (S) => ({
    len: 4,
    title: 'Behind the house',
    look: 'day',
    keys: [
      [0, up(S, -239.8, -935.4, 10), up(S, -262, -961, 1.4), 0.4],
      [4, up(S, -240.8, -935, 10.6), up(S, -261, -960, 1.6), 0.33],
    ],
    spots: [own(S, GLADE)],
  }),
  big: (S) => ({
    len: 4.6,
    title: 'The trees behind the house',
    look: 'day',
    keys: [
      [0, up(S, -238, -996, 36), up(S, -262, -1012, 2), 0.5],
      [4.6, up(S, -240, -1008, 32), up(S, -262, -1030, 3.4), 0.42],
    ],
    spots: [{ at: up(S, BIG.x, BIG.z, 3), r: 4.5, t: 0.9, col: 'goal', ink: 'foe', text: 'The big one', to: [46, -40] }],
  }),
};
export { BARN, FENCE, HOUSE, WAY, BIG, rack };
