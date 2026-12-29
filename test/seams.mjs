// Where the missions meet what they share: The Front Line lost and back at its checkpoint with the same MISSION FAILED as the stories,
// one CHECKPOINT notice, Continue on the menu, and in every mission: silence and no new drone after it is lost. node seams.mjs (part of quick.mjs)
import fs from 'fs';
import { boot, errors, evaluate } from './sim/sim.mjs';
await boot({ code: process.env.SIMPACK || undefined, seed: 1 });
let bad = 0;
const ok = (n, c, x = '') => {
    if (!c) bad++;
    console.log((c ? 'OK   ' : 'FAIL ') + n, c ? '' : JSON.stringify(x));
  },
  $ = (s) => document.querySelector(s),
  st = (sec, f) => {
    let i = 0;
    for (; i < sec * 60 && !(f && f()); i++) {
      G.input.poll();
      G.fly(1 / 60);
    }
    return i / 60;
  },
  K = G.ops.stake,
  R = G.ops.radio;
G.input.poll = () => {};
G.set.danger = 0;
K.film = true;
const F = MISSIONS.front;

// ---- a checkpoint in The Front Line ----
F.another();
G.start('front');
st(4);
let D = G.front;
D.F.f = [1, 1, 1];
D.k = 92.9; // the end of the first breather, by the clock of the parts
D.F.squads.filter((s) => !s.side && s.order === 'attack').forEach((s) => D.F.give(s, 'back', 2));
D.req = [];
st(40, () => D.part > 1);
ok('checkpoint in The Front Line', D.part === 2 && !!F.checkpoint(), [D.part, D.k]);
ok('  one notice, the same as in the stories', $('#h-cp').classList.contains('on') && /CHECKPOINT/i.test($('#h-cp').textContent) && $('#h-cp').textContent.length > 12, $('#h-cp').textContent);
ok('  under the bar', $('#hud').classList.contains('stake'));
st(3);
// ---- lost ----
const lose = (why) => {
  let n = 0;
  const f = G.spawn;
  G.spawn = function (...a) {
    n++;
    return f.apply(this, a);
  };
  if (!G.q.dead) G.lose('crash');
  K.finish(why);
  const said = [];
  for (const id of ['hit.1', 'batt.1', 'sup.watch']) said.push(R.say(id, { wait: 0, rank: 2 }));
  const m = G.msgs.length;
  R.tell('dmg.fl');
  said.push(G.msgs.length > m);
  st(12, () => (K.seq ? K.seq.open : G.state !== 'fly'));
  delete G.spawn;
  return [n, said.some(Boolean)];
};
const men0 = F.checkpoint().G.men;
let r = lose('You failed to hold the trench.');
ok('The Front Line lost: MISSION FAILED, with the reason', !!K.seq && K.seq.open && !$('#fail').hidden && /hold the trench/.test($('#fail p').textContent), $('#fail') && $('#fail').textContent);
ok('  no new drone behind it, and nobody talks about the drone', r[0] === 0 && !r[1], r);
const tell = () => $('#fail .go').textContent;
ok('  the button says checkpoint', /From the checkpoint/.test(tell()), tell());
$('#fail .go').click();
st(3, () => !K.seq);
st(1);
ok('  back at the checkpoint', G.state === 'fly' && G.mid === 'front' && G.front.part === 2 && !K.fin && !K.mute && $('#fail').hidden && !$('#hud').hidden, [G.state, G.front && G.front.part]);
ok('  and the radio works again', R.say('hit.1', { wait: 0, rank: 2 }));
// lost for the second time in the same way: now with advice
lose('You failed to hold the trench.');
ok('  second time: a hint', !!$('#fail small'), $('#fail').textContent);
$('#fail .bar').querySelectorAll('button')[1].click();
st(1, () => G.state === 'menu');
ok('  back to the menu', G.state === 'menu' && $('#fail').hidden && !K.seq && !K.fin, G.state);
// ---- Continue ----
for (const id of ['tur', 'daggry', 'kroner', 'blokk', 'bro']) G.camp.mem.d.done[id] = { n: 1, t: 200 };
ui.show('menu');
ok('Continue: The Front Line, on the title page', new RegExp('^Continue: The Front Line' + F.checkpoint().name).test($('#c-go').textContent), $('#c-go').textContent);
const xp = { men: G.career.r.men };
$('#c-go').click();
st(1);
ok('  in the same part', G.state === 'fly' && G.mid === 'front' && G.front.part === 2, [G.state, G.mid]);
G.pause();
ok('  the pause page has the checkpoint too', !$('#p-cp').hidden && $('#p-skip').hidden);
$('#p-cp').click();
st(1);
ok('  and goes there', G.state === 'fly' && G.front.part === 2);
// what was counted before the checkpoint is not counted again
G.career.run.from.men = 30;
G.men = 34;
G.career.run.sec = 60;
G.toMenu();
ok('  men from before the checkpoint are counted once', G.career.r.men - xp.men <= 5, [xp.men, G.career.r.men]);
// ---- a story, with a part that has changed its name, comes first ----
G.camp.mem.d.at = { id: 'tur', beat: 'bakken', m: {}, left: 3 };
ui.show('menu');
$('#c-go').click();
st(1);
ok('an old save of Last Light: the hill', G.mid === 'tur' && G.story && G.story.beat.id === 'hill', G.story && G.story.beat.id);
G.toMenu();
G.camp.mem.d.at = null;
// ---- the others ----
// a mission that can be lost and has no checkpoint. None is left in the game, so this is the test mission
await evaluate(fs.readFileSync(new URL('legacy.js', import.meta.url), 'utf8'));
for (const id of ['storm']) {
  G.start(id);
  st(3);
  r = lose('You ran out of drones.');
  ok(id + ' lost: no new drone, no talk about it, then the report', r[0] === 0 && !r[1] && G.state === 'end', [r, G.state]);
  G.toMenu();
}
for (const id of ['tur', 'daggry', 'kroner', 'blokk', 'bro']) {
  G.start(id);
  st(3);
  const S = G.story,
    sent = G.sent;
  if (!S.failed) {
    if (!G.q.dead) G.lose('crash');
    S.fail(Object.keys(S.def.fails || { x: 1 })[0], { at: { x: G.q.p[0], y: G.q.p[1], z: G.q.p[2] } });
  }
  const s = R.say('hit.1', { wait: 0 });
  st(9, () => S.failed && S.failed.open);
  ok(id + ' lost: silence and no new drone', S.mute && !s && G.sent === sent && !!S.failed && S.failed.open, [S.mute, s, G.sent, sent]);
  S.failed.go = true;
  st(4, () => !S.failed && !G.q.dead);
  ok('  back, and the radio works', !S.mute && !G.q.dead && G.state === 'fly');
  G.toMenu();
}
ok('no errors', !errors.length, errors.slice(0, 2));
process.exit(bad ? 1 : 0);
