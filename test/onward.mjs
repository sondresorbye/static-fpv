// As a player: he tilts the camera while he flies, goes to the menu and starts another mission, or starts again at once.
// What he touched in one mission must not stop the next. node test/onward.mjs (part of quick.mjs)
import { boot, errors, timers } from './sim/sim.mjs';
await boot({ code: process.env.SIMPACK || undefined, seed: 1 });
G.snd.start = () => {};
const draw = G.draw,
  K = G.input;
let bad = 0,
  n = 0;
G.draw = function (dt) {
  if (n++ % 30 === 0) draw.call(this, dt);
};
const step = (sec = 0) => {
  for (let i = 0; i < Math.max(1, sec * 60); i++) G.frameStep(1 / 60), timers.run();
};
const ok = (name, c, x) => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + name, c ? '' : JSON.stringify(x)));
// what is a function in the class and something else on the object: nobody can call it any more
const over = () => {
  const l = [];
  for (const [k, o] of [['G', G], ...Object.entries(G)]) {
    if (!o || typeof o !== 'object') continue;
    for (let P = Object.getPrototypeOf(o); P && P !== Object.prototype; P = Object.getPrototypeOf(P))
      for (const [m, d] of Object.entries(Object.getOwnPropertyDescriptors(P)))
        if (m !== 'constructor' && typeof d.value === 'function' && Object.hasOwn(o, m) && typeof o[m] !== 'function') l.push(k + '.' + m);
  }
  return l;
};
const press = (k) => ((K.edge[k] = 1), step());
const begin = (id, ...a) => {
  G.camp.from = G.camp.mem.d.at = null;
  G.camp.mem.d.facts.intro = true;
  G.start(id, ...a);
  step(1);
  // a film at the start: he presses it away, and the sticks are his
  for (let i = 0; G.story && G.story.film && i < 60; i++) press('Enter'), step(1);
};
const to = { free: ['five'] };
let what = '';
try {
  for (const [a, b, menu] of [['front', 'free', 1], ['free', 'tur', 1], ['tur', 'tur', 0], ['nightdrive', 'front', 1], ['blokk', 'free', 0]]) {
    what = `${a}, the camera, ${menu ? 'the menu, ' : ''}${b}`;
    begin(a, ...(to[a] || []));
    const seen = { film: !!(G.story && G.story.film), hold: G.ops.launch.hold, obs: G.obsOn, dead: G.q.dead },
      was = G.tilt(),
      tries = [];
    // the first press may be at the limit of the mission
    for (const k of ['PageUp', 'PageUp', 'PageDown']) press(k), tries.push(G.tilt());
    const turned = tries.some((v) => v !== was);
    if (menu) G.toMenu(), step(0.2);
    const there = !menu || G.state === 'menu';
    begin(b, ...(to[b] || []));
    ok(what, turned && there && G.state === 'fly' && G.mid === b, [was, tries, there, G.state, G.mid, seen]);
  }
} catch (e) {
  ok(what, false, String(e.stack).split('\n').slice(0, 3).join(' '));
}
const l = over();
ok('and no method of anything in the game is covered by a field', !l.length, l);
if (errors.length) bad++, console.log('FAIL ' + errors[0]);
process.exit(bad ? 1 : 0);
