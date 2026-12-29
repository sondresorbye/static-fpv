// High Rise: the clips from the observer drone. One for each part, the first time it is flown. Places are in the frame of the tower (S.h)
// or of the market (S.mk).
import { FH, TOP, CRANE, ROOF, DECK, BACK, WIDE, POST } from './towerhouse.js';
const Y = TOP * FH,
  line = (at, to, ...p) => Object.assign(p, { at, to });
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
  drop: (S) => ({
    h: S.h,
    len: 4.4,
    title: 'The square',
    look: 'day',
    keys: [
      [0, [-74, 74, 78], [4, 47, 26], 1.0],
      [4.4, [-70, 52, 92], [6, 42, 30], 0.96],
    ],
    way: line(0.8, 2.4, [7, Y + 1.7, 2], [7, Y + 1.7, 14], [7, Y - 4, 20], [7, 50, 32], [6, 12, 42], [6, 2.6, 45]),
    tags: [
      { at: [7, 2, 45], text: 'Tank. Thin on the roof', t: 0.7, col: 'foe', to: [70, 40], align: 'left' },
      { at: [7, Y + 1.7, 14], text: 'You start here', t: 0.9, col: 'goal', to: [60, -40], align: 'left' },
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
