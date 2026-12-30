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
import { WetFront, ready } from './wetfront.js';
// It rains, as in the opening film, and the mission is a way from black night to morning. What is baked into the sky (`slit`: light under the cloud), and
// the light that moves. flare: a white flare instead of a yellow one
// the first grey, over the trench
const SKYS = { top: [0.026, 0.03, 0.038], hor: [0.078, 0.084, 0.096], air: [0.066, 0.072, 0.083], sun: [0.86, 0.9, 1], sky: [0.74, 0.85, 1], i: 1, h: 0.5, fog: 0.0022, cov: 1, cum: 0, wisp: 0, slit: 1, cl: [0.12, 0.3], az: 4.55, el: 0.13, wind: 1.6, turb: 0.2, exp: 0.9, sat: 0.74 },
  LIGHT = { sun: SKYS.sun, i: SKYS.i, sky: SKYS.sky, h: SKYS.h, fog: SKYS.air, d: 0.0026, mist: 0, exp: SKYS.exp, murk: 1e9, wind: 1.6, turb: 0.2, flare: [0.86, 0.94, 1], haze: [0.8, 0.9, 1.02] };
// the attack begins in the black of the night: what there is to see by is flares, fire and searchlights. While it lasts the night gets a little thinner
const NIGHT = { ...LIGHT, i: 0.26, h: 0.15, fog: [0.0135, 0.0155, 0.02], d: 0.0034, mist: 0.02, exp: 0.6 },
  GREY = { ...LIGHT, i: 0.42, h: 0.24, fog: [0.026, 0.029, 0.036], d: 0.003, exp: 0.68 };
const DARK = { ...SKYS, top: [0.0055, 0.0068, 0.0095], hor: [0.021, 0.024, 0.03], air: [0.0135, 0.0155, 0.02], sun: [0.78, 0.87, 1], i: 0.44, slit: 1, strip: [0.012, 0.0135, 0.016] };
// and in the morning the sun comes up under the cloud, in the east: one low warm strip, and the cloud over it is still dark
const DAWN = { ...SKYS, top: [0.026, 0.031, 0.043], hor: [0.062, 0.056, 0.062], strip: [0.54, 0.185, 0.045], air: [0.074, 0.062, 0.059], sun: [1, 0.5, 0.2], i: 1.9, az: 0.35, el: 0.045, exp: 1, sat: 0.9 },
  DAY = { ...LIGHT, sun: DAWN.sun, i: 1.2, h: 0.36, fog: DAWN.air, exp: 0.95 };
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
  ready, // made in the menu, see campaign.js
  dawn: GREY,
  sky: { attack: [DARK, NIGHT], dig: [SKYS, GREY], duel: [DAWN, DAY] },
  build(S, id) {
    S.G.base = this.base;
    S.sky.start(...(this.sky[id] || this.sky.duel));
    farm(S);
    herPlace(S);
    S.habit = new Habit(S);
    S.front = new WetFront(S, (this.sky[id] || this.sky.duel)[0]);
    this.air(S, id);
  },
  // the light and the rain of each part. It is over when the relief comes
  // lit: in the morning the nine are known by their outline, so there is no help from us on them
  air(S, id) {
    S.front.now = id;
    S.front.part((this.sky[id] || this.sky.duel)[0], { lit: id === 'end' ? [1, 1] : 0, rain: id === 'end' ? 0 : id === 'attack' ? 1 : 0.7, glow: id === 'attack' ? [0.012, 0.014, 0.018] : id === 'dig' ? [0.035, 0.04, 0.048] : [0.13, 0.062, 0.022], war: id === 'attack' ? 1 : id === 'end' ? 0 : 0.4, mist: id === 'end' ? 0.7 : 1 });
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
