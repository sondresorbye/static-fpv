// 10. The Front Line. The night to day eighteen, and dawn. Four parts: the last attack, the trench, the duel, the end.
// What people say is in lines.js (fr2.).
import { herPlace } from './magpie.js';
import { SQUAD, word } from './crew.js';
import { Habit } from './nightjar.js';
import { ATTACK } from './attack.js';
import { DIG } from './dig.js';
import { DUEL, WAITS, HUNT } from './passes.js';
import { farm } from './farm.js';
import { END } from './end.js';
// just before the sun: the sky is light, the ground is not
const SKYS = { top: [0.012, 0.024, 0.062], hor: [0.46, 0.2, 0.09], air: [0.075, 0.078, 0.1], sun: [1, 0.56, 0.3], sky: [0.55, 0.7, 1], i: 0.5, h: 0.34, fog: 0.0016, cov: 0.35, cum: 0.1, wisp: 1, cl: [0.22, 0.15], az: 0.35, el: 0.035, wind: 1.6, turb: 0.2, exp: 1.3, sat: 1 },
  LIGHT = { sun: SKYS.sun, i: SKYS.i, sky: SKYS.sky, h: SKYS.h, fog: SKYS.air, d: 0.0026, mist: 0.1, exp: SKYS.exp, murk: 1e9, wind: 1.6, turb: 0.2 };
// the attack begins in the last of the night, and while it lasts the sky comes
const NIGHT = { ...LIGHT, i: 0.12, sky: [0.42, 0.55, 1], h: 0.15, fog: [0.018, 0.022, 0.037], d: 0.0034, mist: 0.12, exp: 0.62 },
  GREY = { ...LIGHT, i: 0.3, h: 0.26, fog: [0.055, 0.06, 0.082], d: 0.003 };
const DARK = { ...SKYS, top: [0.006, 0.011, 0.03], hor: [0.05, 0.03, 0.03], air: [0.016, 0.02, 0.034], cl: [0.03, 0.025] };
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
    over: { text: 'They drove over the trench.', hint: 'Look at the label. Each of them is open in one place only.' },
    inside: { text: 'They reached the squad.', hint: 'Drop into the trench just before the cover, and go in low.' },
    away: { text: 'Nightjar got away.', hint: 'It cannot throw itself about inside the openings. Get close in there.' },
    empty: { text: 'That was the last drone.' },
  },
  noDrones: (S) =>
    ({
      attack: { hint: 'Look at the label. Each of them is open in one place only.' },
      dig: { hint: 'Drop into the trench just before the cover, and go in low.' },
      duel: { text: 'It followed your cable to you.', hint: 'Fly through something tight, and turn hard the moment you are out.' },
      waits: { text: 'It followed your cable to you.', hint: 'It aims where you usually turn. Turn the other way.' },
      hunt: { text: 'It followed your cable to you.', hint: 'Follow the way it flies through the openings.' },
    })[S.beat.id] || {},
  start: () => ({}),
  look: (S, V) => (S.beat.id === 'dig' && S.low ? S.low(V) : null),
  dawn: GREY,
  sky: { attack: [DARK, NIGHT], dig: [SKYS, GREY], duel: [SKYS, LIGHT] },
  build(S, id) {
    S.G.base = this.base;
    S.sky.start(...(this.sky[id] || this.sky.duel));
    farm(S);
    herPlace(S);
    S.habit = new Habit(S);
  },
  tick(S, dt) {
    if (S.jar) S.jar.update(dt);
    if (S.beat.id === 'attack' || S.beat.id === 'dig') S.habit.update(dt);
  },
  close(S) {
    if (S.jar) S.jar.free();
    if (S.black) S.black.remove();
  },
  // The Night Drive is played just before this one, as its own mission. Nothing here asks what came before, so it also stands alone.
  beats: [
    ATTACK,
    DIG,
    DUEL,
    WAITS,
    HUNT,
    END,
  ],
  report(S) {
    const n = SQUAD.filter((id) => S.mem.alive(id)).length;
    return { text: 'The relief is here.', top: [[n === 9 ? 'All nine are alive' : `${word(n)[0].toUpperCase() + word(n).slice(1)} of the nine ${n === 1 ? 'is' : 'are'} alive`, 0]] };
  },
};
