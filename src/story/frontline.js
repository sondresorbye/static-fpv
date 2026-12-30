// 10. The Front Line. The night to day eighteen, and dawn. Four parts: the last attack, the trench, the duel, the end.
// What people say is in lines.js (fr2.).
import { SQUAD, word } from './crew.js';
import { Habit } from './nightjar.js';
import { ATTACK } from './attack.js';
import { DIG } from './dig.js';
import { DUEL, WAITS, HUNT } from './passes.js';
import { farm } from './farm.js';
import { END } from './end.js';
import { WetFront, ready } from './wetfront.js';
// It rains, as in the opening film: heavy cloud with a cold light under it, in the north where they are. What is baked into the sky (`slit`), and the
// light that moves. flare: a white flare instead of a yellow one
const SKYS = { top: [0.05, 0.055, 0.066], hor: [0.15, 0.158, 0.172], air: [0.115, 0.122, 0.135], sun: [0.86, 0.9, 1], sky: [0.74, 0.85, 1], i: 1.3, h: 0.6, fog: 0.0022, cov: 1, cum: 0, wisp: 0, slit: 1, cl: [0.12, 0.3], az: 4.55, el: 0.13, wind: 1.6, turb: 0.2, exp: 1, sat: 0.74 },
  LIGHT = { sun: SKYS.sun, i: SKYS.i, sky: SKYS.sky, h: SKYS.h, fog: SKYS.air, d: 0.0026, mist: 0, exp: SKYS.exp, murk: 1e9, wind: 1.6, turb: 0.2, flare: [0.86, 0.94, 1], haze: [0.6, 0.67, 0.76] };
// the attack begins in the last of the night, and while it lasts the sky comes
const NIGHT = { ...LIGHT, i: 0.34, h: 0.2, fog: [0.026, 0.029, 0.035], d: 0.0034, mist: 0.04, exp: 0.8 },
  GREY = { ...LIGHT, i: 0.6, h: 0.34, fog: [0.062, 0.067, 0.076], d: 0.003, exp: 0.9 };
const DARK = { ...SKYS, top: [0.011, 0.013, 0.017], hor: [0.042, 0.046, 0.054], air: [0.026, 0.029, 0.035], sun: [0.8, 0.88, 1], i: 0.55, el: 0.13 };
// and in the morning the sun comes up under the cloud, in the east
const DAWN = { ...SKYS, top: [0.05, 0.055, 0.068], hor: [0.11, 0.097, 0.094], air: [0.108, 0.1, 0.1], sun: [1, 0.6, 0.32], i: 1.5, az: 0.35, el: 0.05 },
  DAY = { ...LIGHT, sun: DAWN.sun, i: 1.1, fog: DAWN.air };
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
      duel: { text: 'It followed your picture home.', hint: 'Fly through something tight, and turn hard the moment you are out.' },
      waits: { text: 'It followed your picture home.', hint: 'It aims where you usually turn. Turn the other way.' },
      hunt: { text: 'It followed your picture home.', hint: 'Follow the way it flies through the openings.' },
    })[S.beat.id] || {},
  start: () => ({}),
  look: (S, V) => (S.beat.id === 'dig' && S.low ? S.low(V) : null),
  ready, // made in the menu, see campaign.js
  dawn: GREY,
  sky: { attack: [DARK, NIGHT], dig: [SKYS, GREY], duel: [DAWN, DAY] },
  build(S, id) {
    S.G.base = this.base;
    S.sky.start(...(this.sky[id] || this.sky.duel));
    farm(S);
    S.habit = new Habit(S);
    S.front = new WetFront(S, (this.sky[id] || this.sky.duel)[0]);
    this.air(S, id);
  },
  // the light and the rain of each part. It is over when the relief comes
  air(S, id) {
    S.front.now = id;
    S.front.part((this.sky[id] || this.sky.duel)[0], { rain: id === 'end' ? 0 : id === 'attack' ? 1 : 0.7, glow: id === 'attack' ? [0.022, 0.026, 0.032] : 0, war: id === 'attack' ? 1 : id === 'end' ? 0 : 0.4, mist: id === 'end' ? 0.7 : 1 });
  },
  tick(S, dt) {
    if (S.jar) S.jar.update(dt);
    if (S.front.now !== S.beat.id) this.air(S, S.beat.id);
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
