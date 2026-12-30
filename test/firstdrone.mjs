// The first drone of Last Light, from the board on the pickup: it is let go when the start has said so, not before and not never, whether the
// opening film is seen to its end, skipped, or not shown. Nobody touches the sticks. node test/firstdrone.mjs (part of quick.mjs)
import { boot, errors, timers } from './sim/sim.mjs';
await boot({ code: process.env.SIMPACK || undefined, seed: 1 });
G.snd.start = () => {};
const L = G.ops.launch,
  F = G.camp.mem.d.facts,
  draw = G.draw;
let bad = 0,
  n = 0;
G.draw = function (dt) {
  if (n++ % 30 === 0) draw.call(this, dt);
};
const step = (sec = 0) => {
  for (let i = 0; i < Math.max(1, sec * 60); i++) G.frameStep(1 / 60), timers.run();
};
const start = (seen) => {
  G.camp.from = G.camp.mem.d.at = null;
  F.intro = seen;
  G.start('tur');
  step();
};
// film: what the opening is to do. 0: there is none, a number: a key after so many seconds, 99: it runs to its end
// from, to: seconds after it in which the drone must leave the board
const check = (name, film, from, to, line) => {
  const S = G.story,
    say = S.say;
  let lines = 0; // how often the first line of the mission is said here
  S.say = function (id, o) {
    if (id === 'll.up') lines++;
    return say.call(this, id, o);
  };
  let shown = 0,
    t = 0;
  for (; S.film && shown < 99; shown += 1 / 60) {
    if (shown >= film) G.input.edge.Enter = 1;
    step();
  }
  const cut = S.log.some((l) => l[2] === 'skipped'),
    right = !film ? !shown : film === 99 ? shown > 50 && !cut : cut && Math.abs(shown - film) < 0.1; // or it is not this case that is tested
  for (; L.ride && t < 12; t += 1 / 60) step();
  const left = !L.ride,
    said = line === undefined || !!lines === line; // the first line is said once: in the film, or here
  step(0.5);
  const up = G.q.p[1] - G.world.height(G.q.p[0], G.q.p[2]), // over the ground. Nobody holds it up, so it sinks a little
    ok = right && left && said && t >= from && t <= to && up > 1 && !G.q.dead && !G.lost && !S.bed.start && !S.view;
  bad += !ok;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}: ${shown.toFixed(1)} s of film, ${left ? `let go after ${t.toFixed(2)} s, ${up.toFixed(1)} m up half a second later` : 'never let go'}`);
};
const WHOLE = [6.3, 6.7], // his own eyes, the goggles on, the static
  SHORT = [0.6, 0.9]; // the motors spin up
start(0);
check('the opening to its end', 99, ...WHOLE);
// a film whose last scene ends with the goggles on: then the mission begins in the picture of the drone, but not if it was skipped before that
const PICTURE = [1.5, 1.9];
for (const [name, s, when, line] of [['handed, the film to its end', 99, PICTURE, false], ['handed, the film skipped', 20, WHOLE, true]]) {
  start(0);
  G.story.film.scenes.at(-1).handed = 1;
  check(name, s, ...when, line);
}
for (const s of [0.5, 20, 55]) start(0), check(`the opening skipped after ${s} s`, s, ...WHOLE);
G.camp.watch = true; // Watch the opening, on the page of the mission
start(1);
check('the opening seen once more', 99, ...WHOLE);
start(1);
check('without the opening', 0, ...WHOLE);
G.story.rewind();
check('back to the checkpoint', 0, ...SHORT);
for (const s of [0.5, 6.2]) {
  start(0);
  G.input.edge.Enter = 1;
  while (G.story.film) step();
  step(s);
  G.story.rewind();
  check(`back to the checkpoint ${s} s into the start`, 0, ...SHORT);
  start(1);
  step(s);
  start(1);
  check(`the mission again ${s} s into the start`, 0, ...WHOLE);
}
if (errors.length) bad++, console.log('FAIL ' + errors[0]);
process.exit(bad ? 1 : 0);
