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
for (const id of ['tur', 'daggry', 'kroner', 'blokk', 'tower', 'blind', 'wire', 'bro', 'ship', 'train', 'lastbus', 'blood', 'nightdrive', 'snow']) G.camp.mem.d.done[id] = { n: 1, t: 200 };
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
ok('an old save of Last Light: the last one', G.mid === 'tur' && G.story && G.story.beat.id === 'heavy', G.story && G.story.beat.id);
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
for (const id of ['tur', 'daggry', 'kroner', 'blokk', 'tower', 'bro', 'train', 'lastbus', 'blood','nightdrive','snow']) {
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
// ---- a missed gap: the next drone starts at the mission's own place, with the first gap ahead of it and all of them to do ----
for (const [id, beat, n] of [['bro', 'ring', 1]]) {
  G.set.danger = 1;
  G.start(id);
  const S = G.story;
  let row = null;
  const gaps = S.gaps;
  S.gaps = function (...a) {
    return (row = gaps.apply(this, a));
  };
  for (let i = 0; i < 12 && !row && G.state === 'fly'; i++) {
    if (!beat || S.beat.id === beat) st(8, () => row);
    if (!row) G.camp.skip();
  }
  if (!row) {
    ok(id + ': found the gaps', false, S.beat.id);
    continue;
  }
  st(2, () => !G.q.dead && !G.ops.launch.hold);
  st(20, () => G.ops.launch.guard <= 0); // through the clip. A drone that has just started cannot be shot down, and then the shot below would not count
  const own = typeof S.launch === 'function' ? S.launch() : S.launch,
    g = row.list[0],
    // to the side, height, metres after it: a drone 6 m behind the opening, to the left of it
    p = [g.x + g.fx * 6 - g.rx * (g.w + 9), g.y + 3, g.z + g.fz * 6 - g.rz * (g.w + 9)];
  row.tried = true;
  row.doom = { t: 0, gap: g };
  G.q.p = p;
  const sent = G.sent;
  G.lose('shot');
  if (!G.lost) ok(id + ': the drone is lost', false);
  st(9, () => (S.failed && S.failed.open) || (G.sent > sent && !G.q.dead));
  if (S.failed) {
    S.failed.go = true;
    st(5, () => !S.failed && !G.q.dead);
  }
  const f = G.ops.launch.from || {},
    q = G.q.p,
    d = row.at(g, [own.x, g.y, own.z]),
    turn = Math.atan2(g.x - own.x, -(g.z - own.z)), // from the start to the gap
    off = Math.abs(Math.atan2(Math.sin(-own.yaw - turn), Math.cos(-own.yaw - turn)));
  ok(id + ': after a missed gap back to the start of the run', Math.hypot(q[0] - own.x, q[2] - own.z) < 25 && d[2] < -35 && row.passed === 0 && row.list.length === n, { q, own, f, d, passed: row.passed });
  console.log('       ' + S.beat.id + ', ' + Math.round(-d[2]) + ' m before the first gap, ' + Math.round(Math.abs(d[0])) + ' m to the side, turned ' + Math.round(off * 57.3) + ' degrees from it');
  G.toMenu();
}
// ---- the barn in Last Light: the start moves. Before the barn the next drone has both doors to do and lies in front of them, after it the row is off ----
for (const after of [false, true]) {
  G.set.danger = 1;
  G.camp.mem.d.at = null;
  G.camp.from = { id: 'tur', beat: 'farm', m: { krok: 0, harm: 0, barn: 0, fled: 0, down: 3 } };
  G.start('tur');
  const S = G.story;
  st(20, () => S.gate && !G.q.dead && !G.ops.launch.ride && G.ops.launch.t > 0.3);
  const row = S.gate,
    g = row.list[0];
  if (after) st(20, () => ((G.q.p = [S.pick.x, S.pick.y + 9, S.pick.z]), (G.q.v = [0, 0, 0]), S.pd.at > 990 || S.failed));
  g.ok = true;
  row.doom = { t: 0, gap: g };
  const sent = G.sent;
  G.lose('shot');
  st(9, () => G.sent > sent && !G.q.dead && !G.ops.launch.ride);
  const d = row.at(g, G.q.p);
  ok('Last Light, shot down ' + (after ? 'after the truck is through: the barn is behind us' : 'before the barn: both doors again'), after ? row.off : !row.off && !row.passed && row.list.length === 2 && d[2] < -35 && !S.failed, [row.off, row.passed, d, S.pd.at, !!S.failed]);
  G.toMenu();
}
// ---- Daybreak, part 1: our own hold their fire there, and once that silenced the enemy too. A drone that hangs in their light is shot down
G.set.danger = 1;
for (const hunt of [false, true]) {
  G.camp.mem.d.at = null;
  G.camp.from = { id: 'daggry', beat: 'lytteposten', m: { line: 1, lost: {}, krater: 0 } };
  G.start('daggry');
  const S = G.story,
    n = 'Daybreak, a drone that hangs in their light ' + (hunt ? 'while they chase Joss' : 'before they have found him');
  st(40, () => S.foes.length && !G.q.dead && !G.ops.launch.hold && G.flown > 1 && !S.film && (!hunt || S.hunt));
  const u = S.foes.find((a) => a.alive && a.torch).m,
    s0 = G.threats.stat.fired,
    hang = () => {
      G.q.p = [u.x + 5, G.world.height(u.x, u.z) + 3, u.z + 2]; // a new array every step, as after a new drone
      G.q.v = [0, 0, 0];
      return G.q.dead;
    },
    first = st(6, () => hang() || G.threats.stat.fired > s0),
    gone = first + st(8, hang);
  ok(n + ': shot at within 2 s', first < 2 && G.threats.stat.fired > s0, first);
  ok('  and lost within 6 s', G.q.dead && gone < 6, [gone, G.q.dead]);
  G.toMenu();
}
// ---- Whiteout lies on its own land and Dead Water at sea. The others have the woods and the lines on their map (away, and not bare: that hides the name)
for (const id of ['front', 'nightdrive', 'ship', 'snow']) {
  const own = id === 'snow' || id === 'ship';
  G.start(id);
  ok(id + ': ' + (own ? 'its own land' : 'on the common map'), !!G.m.away === own);
}
G.toMenu();
// ---- the fiber test under Practice is only for developer mode
for (const dev of [0, 1]) {
  G.set.dev = dev;
  ui.show('menu');
  ui.turn('missions');
  ok('the fiber test is ' + (dev ? 'there in' : 'not seen without') + ' developer mode', /fiber test/i.test($('#c-free').textContent) === !!dev && /Ruin Run/i.test($('#c-free').textContent));
}
G.set.dev = 0;
// ---- Sabine cannot be lost: killed by our own load the part fails and starts again with her in it, and the enemy never picks her
for (const [id, beat, m] of [
  ['daggry', 'royken', { line: 1, lost: {}, krater: 0 }],
  ['daggry', 'krateret', { line: 1, lost: {}, krater: 0 }],
  ['blokk', 'fourth', { lost: {}, hurt: {}, own: 0, tank: 0 }],
  ['blokk', 'cross', { lost: {}, hurt: {}, own: 0, tank: 0 }],
]) {
  G.camp.mem.d.at = null;
  G.camp.from = { id, beat, m };
  G.start(id);
  const S = G.story,
    q = () => S.sq && S.sq.q.siv;
  st(40, () => G.flown > 1 && q() && q().a && !S.film);
  q().a.m.alive = false;
  st(12, () => S.failed && S.failed.open);
  ok(id + ' ' + beat + ', our own load kills Sabine: the part is lost', !!S.failed && /Sabine/.test($('#fail p').textContent) && !S.m.lost.siv, [S.failing, $('#fail p') && $('#fail p').textContent, S.m.lost]);
  G.toMenu();
}
for (const lost of [{}, { myr: 1, berg: 1, rim: 1, tinde: 1, ask: 1, lo: 1 }]) {
  G.camp.from = { id: 'blokk', beat: 'fourth', m: { lost: { ...lost }, hurt: {}, own: 0, tank: 0 } };
  G.start('blokk');
  const S = G.story;
  let hit = 0;
  st(150, () => {
    if (S.sq && S.hold !== undefined) S.hold = Math.min(S.hold, 0.02);
    if (S.sq && S.sq.q.siv.state !== 'ok') hit++;
    return S.failing || S.failed;
  });
  ok('Block 9, ' + (lost.myr ? 'three left' : 'all nine') + ': somebody falls or it is lost, never Sabine', !hit && S.backs > 0, [hit, S.backs, S.failing]);
  G.toMenu();
}
ok('no errors', !errors.length, errors.slice(0, 2));
process.exit(bad ? 1 : 0);
