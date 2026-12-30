// High Rise: the clips from the observer drone. One for each part, the first time it is flown. Places are in the frame of the tower (S.h)
// or of the market (S.mk).
import { FH, TOP, CRANE, ROOF, DECK, BACK, WIDE, POST } from './towerhouse.js';
const Y = TOP * FH,
  line = (at, to, ...p) => Object.assign(p, { at, to });
const EYE = 78,
  // everything nearer than the middle of the shaft is left out: the near plane of the camera is the knife
  knife = (G) => {
    const n = G.cam.near;
    return {
      set: (k) => void (G.cam.near = n + (EYE - 0.4 - n) * k),
      end: () => ((G.cam.near = n), G.cam.updateProjectionMatrix()),
    };
  };
export const CLIPS = {
  floors: (S) => ({
    h: S.h,
    len: 5,
    title: 'Tarn, the office tower',
    look: 'day',
    keys: [
      [0, [-70, 60, 96], [-2, 58, 0], 0.62],
      [2.4, [-44, 104, 58], [0, Y + 1, 6], 0.42],
      [5, [-30, 103, 52], [2, Y + 1, 6], 0.38],
    ],
    tags: [
      { at: [11, Y + 1.4, 12], text: 'Your squad', t: 1.6, col: 'own', to: [60, 60], align: 'left' },
      { at: [-12, Y + 1.4, 11], text: 'They are all round them', t: 2.4, col: 'foe', to: [-20, -96] },
    ],
  }),
  // the house cut open from the side: a knife goes in as far as the shaft, and there is the way down
  drop: (S) => ({
    h: S.h,
    len: 5,
    title: 'The tower, cut open',
    look: 'day',
    keys: [
      [0, [EYE, 42, 15], [0, 41, 15], 1.02],
      [5, [EYE, 40, 16], [0, 39, 16], 1.0],
    ],
    see: knife,
    way: line(1.3, 3.1, [0, Y + 1.7, -10.5], [0, Y + 1.7, -4.6], [0, Y - 1, -1.6], [0, 74, 3.4], [0, 50, 7.4], [0, 27, 10], [0, 17, 12.6], [0, 9, 19], [0, 2.4, 29.5]),
    tags: [
      { at: [0, Y + 1.7, -10.5], text: 'You start here', t: 1.1, col: 'goal', to: [70, -20], align: 'left' },
      { at: [0, 97, -3], text: 'Loose. It falls when you do', t: 1.9, col: 'foe', to: [-90, 26], align: 'right' },
      { at: [0, 62, 5], text: 'Fall. Do not brake', t: 2.3, col: 'goal', to: [90, 0], align: 'left' },
      { at: [0, 2.4, 32], text: 'Tank. Thin at the back', t: 2.9, col: 'foe', to: [-30, -70], align: 'right' },
    ],
  }),
  loop: (S) => ({
    h: S.mk,
    len: 5.2,
    title: 'The market hall',
    look: 'day',
    keys: [
      [0, [34, 30, -2], [0, 7, -12], 0.5],
      [5.2, [30, 27, -10], [0, 8, -12], 0.48],
    ],
    way: line(0.7, 2.8, [0, ROOF - 1, -0.2], [0, ROOF + 2.4, 0.2], [0, ROOF + 5, -3], [0, ROOF + 5.6, -6.6], [0, ROOF + 4.4, -10.8], [0.2, ROOF + 1.6, BACK], [0.3, ROOF - 1.4, BACK]),
    tags: [
      { at: [0, ROOF, 0], text: 'Your way out', t: 0.6, col: 'goal', to: [84, 34], align: 'left' },
      { at: [0.3, ROOF, BACK], text: 'Your way in', t: 1.8, col: 'goal', to: [-40, -84] },
      { at: [POST[0], ROOF, POST[2]], text: 'Firing post, in the back', t: 3, col: 'foe', to: [-60, 40], align: 'right' },
    ],
  }),
  fall: (S) => ({
    h: S.h,
    len: 3.4,
    title: 'The square',
    look: 'day',
    keys: [
      [0, [-78, 62, 88], [8, 44, 16], 1.0],
      [3.4, [-74, 52, 96], [16, 38, 22], 1.0],
    ],
    tags: [
      { at: [7, Y + 1.7, 14], text: 'Your last drone, at the back', t: 0.4, col: 'goal', to: [-50, -40], align: 'right' },
      { at: [-30, 1.6, 10], text: 'Your squad', t: 0.8, col: 'own', to: [-40, 60], align: 'right' },
    ],
  }),
};
void [CRANE, DECK, WIDE];
