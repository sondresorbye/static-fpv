// 10. The Front Line. The night to day eighteen, and dawn. Four parts: the last attack, the trench, the duel, the end.
// What people say is in lines.js (fr2.).
import { SQUAD, word } from './crew.js';
import { Habit } from './nightjar.js';
import { DUEL } from './duelend.js';
import { END } from './end.js';
// just before the sun: the sky is light, the ground is not
const SKYS = { top: [0.012, 0.024, 0.062], hor: [0.46, 0.2, 0.09], air: [0.075, 0.078, 0.1], sun: [1, 0.56, 0.3], sky: [0.55, 0.7, 1], i: 0.5, h: 0.34, fog: 0.0016, cov: 0.35, cum: 0.1, wisp: 1, cl: [0.22, 0.15], az: 0.35, el: 0.035, wind: 1.6, turb: 0.2, exp: 1.3, sat: 1 },
  LIGHT = { sun: SKYS.sun, i: SKYS.i, sky: SKYS.sky, h: SKYS.h, fog: SKYS.air, d: 0.0026, mist: 0.1, exp: SKYS.exp, murk: 1e9, wind: 1.6, turb: 0.2 };
export const FRONTLINE = {
  id: 'front',
  name: 'The Front Line',
  line: 'The last night, and nine people in a trench dug for thirty.',
  brief: 'The night to day eighteen. The relief is a few hours away, and the others know it. Everything they have left is coming tonight.',
  base: { x: 22, z: 452, yaw: 0 },
  range: 110,
  hit: 0.8,
  grain: 0.45,
  tilt: 24,
  empty: 'any.empty',
  fails: {
    empty: { text: 'It followed your picture home.', hint: 'It aims where you usually turn. Turn the other way, then point your nose at it.' },
  },
  start: () => ({}),
  build(S) {
    S.G.base = this.base;
    S.sky.start(SKYS, LIGHT);
    S.habit = new Habit(S);
  },
  tick(S, dt) {
    if (S.jar) S.jar.update(dt);
    if (S.beat.id !== 'duel') S.habit.update(dt);
  },
  close(S) {
    if (S.jar) S.jar.free();
    if (S.black) S.black.remove();
  },
  beats: [
    DUEL,
    END,
  ],
  report(S) {
    const n = SQUAD.filter((id) => S.mem.alive(id)).length;
    return { text: 'The relief is here.', top: [[n === 9 ? 'All nine are alive' : `${word(n)[0].toUpperCase() + word(n).slice(1)} of the nine ${n === 1 ? 'is' : 'are'} alive`, 0]] };
  },
};
