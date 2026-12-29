// The observer's clips for Daybreak, one for each part. What an entry can hold is in clip.js. They show the place, and never the answer:
// not which lights are real, not the hunter by the farm, not what stands in the fog before the line, and not how the tank is taken.
import { pin } from './clip.js';
import { lamps } from './daggry.js';
const line = (at, to, ...p) => Object.assign(p, { at, to }),
  up = (S, x, z, h) => [x, S.G.world.height(x, z) + h, z],
  PIT = [-43, 397];
// a camera that sees some of the way through the fog, and the lamps, which are drawn anew in every picture. k: what is left of the fog
const through = (S, k) => () => ({
  set() {
    S.sky.thin = k;
  },
  step() {
    lamps(S);
  },
  end() {
    S.sky.thin = 1;
  },
});
export const GREY = {
  // three torches, and one man on the ground between them and us
  lytteposten: (S) => {
    if (!S.foes.length) return false;
    const L = S.sq.q.lo.a.m,
      side = [30, -30, 30];
    return {
      len: 6,
      title: 'The listening post',
      look: 'heat',
      see: through(S, 0.22),
      keys: [
        [0, up(S, 34, 452, 34), up(S, -9, 384, 0), 0.52],
        [6, up(S, 24, 446, 30), up(S, -9, 382, 0), 0.5],
      ],
      spots: [{ u: L, r: 2.2, t: 0.7, col: 'own', text: 'Joss', to: [-46, -30] }, ...S.foes.filter((a) => a.torch).map((a, i) => ({ u: a.m, r: 2.4, t: 1.8 + i * 0.35, col: 'goal', ink: 'foe', text: i ? '' : 'They are looking for him', to: [side[i], -34] }))],
    };
  },
  // lights in the fog from high up, and not a word about what they are
  royken: (S) => {
    if (!S.lights) return false;
    const n = S.lights.length,
      x = S.lights.reduce((t, l) => t + l.u.x, 0) / n,
      z = S.lights.reduce((t, l) => t + l.u.z, 0) / n;
    return {
      len: 4,
      title: 'East of the road',
      look: 'grey',
      see: through(S, 0.36),
      keys: [
        [0, up(S, x + 6, z + 176, 112), up(S, x, z - 4, 0), 0.66],
        [4, up(S, x - 2, z + 168, 109), up(S, x, z - 4, 0), 0.65],
      ],
    };
  },
  // the two in the crater, and the farm the rounds come from
  krateret: (S) => {
    if (!S.holes) return false;
    const h = S.holes[0],
      f = [h.x - PIT[0], h.z - PIT[1]],
      l = Math.hypot(...f),
      u = [f[0] / l, f[1] / l],
      p = (s, k, y) => up(S, PIT[0] + u[0] * s - u[1] * k, PIT[1] + u[1] * s + u[0] * k, y);
    return {
      len: 4.4,
      title: 'The burnt farm',
      ease: 1,
      look: 'heat',
      see: through(S, 0.6),
      keys: [
        [0, p(-24, 13, 11), p(4, 0, 0), 0.42],
        [1.7, p(-21, 12, 10), p(4, 0, 0), 0.42],
        [3, p(l - 34, 7, 8), [h.x, h.y, h.z], 0.36],
        [4.4, p(l - 31, 6, 7.4), [h.x, h.y, h.z], 0.35],
      ],
      spots: [{ at: p(0, 0, 0.6), r: 3, t: 0.5, col: 'own', text: 'Sabine and Kemp', to: [-46, -34] }],
      open: { in: pin(h), x: 0, y: 0, z: 0, w: h.w, h: h.h, t: 2.8 },
      tags: [{ at: [h.x, h.y + h.h / 2, h.z], text: 'The gun is behind this', t: 3, col: 'foe', to: [40, -76] }],
    };
  },
  // only fog. What stands in it he sees himself when it goes. Not shown when it has gone already
  lettingen: (S) => S.sky.now.d > 0.015 ? ({
    len: 3.2,
    title: 'No engines',
    look: 'grey',
    keys: [
      [0, up(S, 30, 452, 9), up(S, 14, 380, 3), 0.5],
      [3.2, up(S, 24, 450, 9.5), up(S, 14, 380, 3), 0.5],
    ],
  }) : null,
  siste: (S) =>
    S.last
      ? {
          h: pin(S.last),
          live: 1,
          len: 3.8,
          title: 'Between the wrecks',
          look: 'grey',
          keys: [
            [0, [17, 9, 30], [0, 1, 4], 0.42],
            [3.8, [15, 8, 27], [0, 1, 3], 0.38],
          ],
          spots: [{ u: S.last, r: 4.2, t: 0.9, col: 'goal', ink: 'foe', text: 'It keeps the scrap towards us', to: [-70, 60] }],
        }
      : false,
};
