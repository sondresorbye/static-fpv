// Dead Water: the way through the ship, in her own frame. z is ahead, x is to port, y 0 is the waterline.
// The ship is built round these openings (freighter.js, shipin.js). They are not drawn and count for nothing. The scripted pilot flies them and
// test/ship/open.mjs checks that they are open.
export const T0 = 8.6; // seconds from one roll to the next. Everything that is loose follows it
export const DECK = 6.2,
  HALF = 9.4,
  LID = 7.3, // the top of the hatches: what the containers stand on
  FLOOR = -5.2; // in the hold and the engine room
export const HATCH = { x: 4, z0: 8, z1: 22 };
// what slides. x: the middle, amp: to each side, lag: seconds behind the roll, box: [w, h, d], y: the bottom, z: the middle
export const LOOSE = {
  stack: { x: -2.62, amp: 1.28, lag: 0.9, y: LID + 0.05, z: -12, box: [2.44, 5.2, 6] },
  sling: { x: 2.62, amp: 1.25, lag: 1.7, y: LID + 1.75, z: -1, box: [2.44, 2.6, 6] },
  door: { x: -0.45, amp: 0.55, lag: 0.6, y: FLOOR, z: -22, box: [2.1, 3.6, 0.16] },
};
export const TARGET = { mast: [0, 28, -46], gun: [0, 10.8, 24.6], turbo: [-0.7, 1.5, -47.2] };
// at: the middle, w, h: free. v: metres a second that are right there. side: the opening moves, see LOOSE
const g = (id, x, y, z, w, h, v, o) => ({ id, at: [x, y, z], w, h, v, ...o });
export const GATES = {
  lanes: [
    g('tunnel in', -3.93, 8.65, -28.6, 2.7, 2.5, 11),
    g('tunnel out', -3.93, 8.65, -23, 2.7, 2.5, 11),
    g('loose stack', -2.62, 9.1, -12, 2.6, 3, 10.5, { side: 'stack', off: 2.62, len: 6 }),
    g('sling', 2.62, 9, -1, 2.5, 3, 11, { side: 'sling', off: 2.62, len: 6 }),
  ],
  down: [
    g('hatch', 0, 6.6, 15, 4, 8, 10, { flat: 1 }),
    g('crates', 1.3, -1.5, -1.5, 2.6, 3.4, 10.5, { len: 6 }),
    g('nets', -2.2, -2, -12, 2.3, 2.8, 10.5, { len: 5 }),
    g('door', -2.2, -3.1, -22, 2.1, 2.5, 9.5, { side: 'door' }),
    g('pipes', -3.7, -2.7, -27.6, 2.6, 2.1, 9.5),
    g('catwalk', -4.5, 0.6, -35.6, 2.4, 2.2, 9.5),
    g('ladder', -4.5, 0.7, -41, 1.9, 2.2, 10),
  ],
};
export const roll = (t) => Math.sin((t * 2 * Math.PI) / T0);
// where a loose thing is at a time: it lies against one side, lets go, and slides across
export const slide = (o, t) => o.x - o.amp * Math.max(-1, Math.min(1, 1.7 * roll(t - o.lag)));
