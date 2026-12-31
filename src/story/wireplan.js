// The Long Wire: every number one tunes by, the places and the observer's clips. The rival's name is only said in the line lw.yours. How the fiber works and what it stands is
// in the table FIBRE in fibre.js, and only there. The buildings are in wiresite.js.
import { BARN, FENCE, HOUSE, WAY, BIG, rack, FIELD, FIELDGATE, SMOKED, SMOKER, THREAD } from './wiresite.js';
// by level of danger: calm, normal, hard
export const NUM = {
  blind: { reach: 150, drones: [8, 4, 3] }, // metres to the edge of the bubble in the open. So small that the picture is gone for three seconds at most: it goes as he goes through the frame
  wire: { drones: [5, 3, 3] },
  inside: { drones: [5, 3, 3], clock: [32, 17, 15], angle: 5, hear: [7, 4.5, 4] }, // seconds before the two who follow the old fiber are at the reel, all drones together. angle: so many more for whoever flies in ANGLE. hear: seconds from the front door until the man upstairs is at his door with the rifle up
  nightjar: { drones: [5, 4, 3], downs: [1, 2, 2] }, // how many of his drones have to go. Each of them costs one of yours: that many of the drones are spoken for
  smoke: { drones: [4, 2, 2], sight: 0.17 }, // how thick it is: one sees about 3 / sight metres
  big: { drones: [4, 2, 2] },
  // soldiers. reach: metres at which they see a drone in front of them. near: behind their back. cone: how wide in front is, a cosine. point: seconds they
  // point at it before they fire. angry: seconds they go on after they have lost it. pace: how fast they walk
  men: { reach: [20, 24, 30], near: 4, cone: 0.35, point: [1.6, 0.9, 0.7], angry: 4, pace: 1.6 },
  hunt: {
    first: [9, 7, 5], // seconds before he goes for the fiber the first time
    gap: [9, 6, 5], // and between two attempts
    speed: [12, 19, 23], // m/s on the way down to it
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
export const FIRST = { x: -236.4, z: -816.5, yaw: 0.3 }, // two trucks side by side, behind the frame
  SECOND = { x: -230.6, z: -815, yaw: -0.2 },
  FAR = { x: -258, z: -560, yaw: 0.1, v: 17, h: 9 }, // where the drones without a wire come from
  EDGE = { x: -269, z: -806, yaw: 0 }, // Bram with the reel: at the edge of the wood,
  YARD = { x: -266.4, z: -884.5, yaw: 0 }, // in front of the barn: the next flight goes through it,
  GLADE = { x: BIG.x + 1, z: -988, yaw: 0 }, // and behind the house
  TRACK = [[-300, -838], [-286, -853], [-274, -877], [-268.6, -884]], // the way the two come who follow the old fiber
  GEN = { x: -261.2, z: -918.4, yaw: 0.2 }; // to the right of the back door, so that one has to turn on to it
const up = (S, x, z, h) => [x, S.G.world.height(x, z) + h, z];
const own = (S, p, text = 'Bram and you') => ({ at: up(S, p.x, p.z, 0.8), r: 1.6, t: 0.5, col: 'own', text, to: [-44, 36] });
// They show where it is and the way the day before looked. Not the patrol, and not him with the red light
export const CLIPS = {
  blind: (S) => ({
    len: 6.4,
    title: 'The edge of the wood',
    look: 'day',
    keys: [
      [0, up(S, -205, -738, 26), up(S, -236, -800, 1), 0.5],
      [6.4, up(S, -211, -742, 24), up(S, -236, -799, 1), 0.44],
    ],
    spots: [{ at: up(S, (FIRST.x + SECOND.x) / 2, FIRST.z, 1.8), r: 6, t: 0.8, col: 'goal', ink: 'foe', text: 'The jammer', to: [44, -40] }, { at: up(S, FIELD[0][0], FIELD[0][1], FIELDGATE.h / 2), r: 2.6, t: 2.4, col: 'goal', text: 'The frame', to: [-50, -40] }],
  }),
  wire: (S) => ({
    len: 5.2,
    title: 'Through the wood',
    look: 'day',
    keys: [
      [0, up(S, -259.3, -871.4, 25), up(S, -265, -896, 1.5), 0.5],
      [5.2, up(S, -255.8, -872, 25), up(S, -262, -905, 1.5), 0.44],
    ],
    open: { x: WAY[0].x, y: WAY[0].y, z: WAY[0].z, w: WAY[0].w, h: WAY[0].h, t: 0.7 },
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
    open: { x: WAY[3].x, y: WAY[3].y, z: WAY[3].z, w: WAY[3].w, h: WAY[3].h, t: 0.6 },
    // the upper floor from the front: the jammer itself cannot be seen from here
    spots: [{ at: [rack().x, rack().y + 0.6, HOUSE.z + HOUSE.d / 2 + 0.3], r: 1.3, t: 1.5, col: 'goal', text: 'The jammer: upstairs, far corner', to: [44, -40] }],
  }),
  // what it does, before it does it to him: a drone of ours on its fiber, and the red one goes through the fiber
  nightjar: (S) => ({
    len: 5.4,
    title: 'What the red drone does',
    look: 'day',
    moves: 1,
    see: () => S.demo.play(),
    keys: [
      [0, up(S, -251.6, -986.6, 5), up(S, -262, -993.4, 2.4), 0.6],
      [5.4, up(S, -252.4, -987.6, 5.4), up(S, -262, -993.8, 1.8), 0.54],
    ],
    spots: [{ at: S.demo.mid, r: 0.5, t: 0.5, col: 'own', text: 'Your fiber', to: [-50, 44] }, { u: S.demo.red, up: 0, r: 0.9, t: 1.1, col: 'goal', ink: 'foe', text: 'The red drone', to: [46, -34] }],
  }),
  smoke: (S) => ({
    len: 4.4,
    title: 'Smoke',
    look: 'day',
    // the mission stands still while it lasts, and the smoke does not
    see: () => ({ set() { S.smoke = 1; }, step: (dt) => S.haze(dt), end() {} }),
    keys: [
      [0, up(S, -240, -994, 24), up(S, -266, -1012, 1), 0.62],
      [4.4, up(S, -243, -1000, 22), up(S, -272, -1020, 1), 0.56],
    ],
    spots: [{ at: up(S, THREAD[0][0], THREAD[0][1], 1.4), r: 1.5, t: 0.7, col: 'goal', text: 'The old glass begins here', to: [40, 40] }],
  }),
  big: (S) => ({
    len: 4.6,
    title: 'The trees behind the house',
    look: 'day',
    keys: [
      [0, up(S, -238, -1022, 36), up(S, -262, -1038, 2), 0.5],
      [4.6, up(S, -240, -1034, 32), up(S, -262, -1056, 3.4), 0.42],
    ],
    spots: [{ at: up(S, BIG.x, BIG.z, 3), r: 4.5, t: 0.9, col: 'goal', ink: 'foe', text: 'The big one', to: [46, -40] }],
  }),
};
export { BARN, FENCE, HOUSE, WAY, BIG, rack, FIELD, FIELDGATE, SMOKED, SMOKER, THREAD };
