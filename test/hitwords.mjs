// What is said after a hit and a loss: the white card only for what is finished, no old card after a film, the right name and the right reason,
// no training gates in the war, a mark that is drawn on what the goal says to hit or cover, and the same number of missions in the record as in the menu.   node test/hitwords.mjs
import { boot, errors } from './sim/sim.mjs';
let bad = 0;
const ok = (n, c, x = '') => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)));
await boot({ seed: 1, code: process.env.SIMPACK });
G.snd.start = () => {};
G.camp.mem.d.facts.intro = 1;
const said = [],
  heard = [], // what really came out, and was not held back
  say = G.ops.radio.say;
G.ops.radio.say = function (l, o) {
  said.push(...[].concat(l));
  const r = say.call(this, l, o);
  if (r !== false) heard.push(...[].concat(l));
  return r;
};
const step = (n) => {
    for (let i = 0; i < n; i++) sim.wait(1000 / 60), G.input.poll(1 / 60), G.fly(1 / 60);
  },
  go = (id, beat) => {
    G.toMenu();
    const m = {};
    G.camp.from = null;
    if (beat) {
      G.start(id);
      G.story.def.skip && G.story.def.skip({ m }, beat);
      G.toMenu();
      G.camp.from = { id, beat, m };
    }
    G.start(id);
    G.set.danger = 0;
    for (let i = 0; i < 9 && G.story && G.story.film; i++) G.story.film.end(), step(1);
    step(60);
    G.ops.launch.saves = () => false;
    said.length = 0;
  },
  at = (x, y, z) => ((G.q.p = [x, y, z]), (G.loadLive = true)),
  card = () => (G.ops.tv.V ? [G.ops.tv.V.hit, G.ops.tv.V.title, G.ops.tv.V.sub] : []).join('|');
go('tur', 'kvern');
const tank = () => G.story.stage.props.find((p) => p.name === 'Fuel tank');
ok('no training gates in a mission', !G.world.gateMesh.visible && G.world.posts.every((c) => c.y1 < -900));
at(tank().x - 4.9, tank().y + 1, tank().z);
G.lose('crash');
ok('a tank behind its net: the net took it', card() === 'hurt|THE NET TOOK IT|FUEL TANK NOT DESTROYED' && tank().live, card());
ok('and nobody says it was a good hit', !said.some((id) => /^hit\./.test(id)), said);
go('tur', 'kvern');
at(tank().x - 2, tank().y + 1, tank().z);
G.lose('crash');
ok('a tank that burns: the white card', card() === 'kill|FUEL TANK HIT|', card());
go('blind', 'big');
const H = G.story.hunt;
at(...H.a.p);
H.hit({ p: H.a.p.slice(), zone: 'wing' });
ok('the plane that flies on', card() === 'hurt|DAMAGED, STILL FLYING|' + H.a.K.name.toUpperCase(), card());
// two jammers in one bang: the card, the log and the count have both, whichever of them he hits
const strikes = [];
G.bus.on('strike', (e) => strikes.push([e.hit, e.n, !!e.late]));
for (const [n, k, o] of [['the first', 'first', 0], ['the second', 'second', 0], ['the far side of the first', 'first', -4], ['the far side of the second', 'second', 4]]) {
  go('wire');
  const S = G.story,
    v = S[k],
    had = [G.ops.st.veh[0], G.score];
  strikes.length = 0;
  at(v.x + o, v.y + 1.2, v.z);
  G.lose('crash', o ? null : { u: v });
  ok('The Long Wire, ' + n + ': the card counts both', card() === 'kill|2 VEHICLES DESTROYED|' && !S.first.alive && !S.second.alive, card());
  ok('  and so do the log, the score and the record, as one hit', G.ops.log[0].s === '2 Jammers' && G.ops.st.veh[0] - had[0] === 2 && G.score - had[1] === 2 * v.d.pts && JSON.stringify(strikes) === '[["kill",2,false]]', [G.ops.log[0], G.ops.st.veh, had, G.score, strikes]);
  ok('  and nothing is left for the next bang', !Object.hasOwn(G.ops, 'tally'));
  heard.length = 0;
  for (let i = 0; i < 60 && !heard.includes('lw.hit'); i++) step(10);
  ok('  she says it is hit, and nobody else counts', heard.includes('lw.hit') && !heard.some((id) => /^(veh|hit)\./.test(id)), heard);
}
// what the goal tells him to hit or cover has a mark that is drawn, and the marks are of what it says now
const { kindOf } = await import('../src/nav.js'),
  text = () => String(G.obj[0] && G.obj[0][0]),
  drawn = () => G.story.targets().filter((t) => kindOf(t) !== 'foe' && !t.gap && !t.map).map((t) => t.label + (t.main ? '*' : '')).join(),
  bank = (big) => {
    const S = G.story;
    S.flying = big ? 'big' : 'small';
    step(1);
    return [text().replace(/\. Big.*/, ''), drawn()].join('|');
  };
for (const [beat, goal, ring, rings] of [['marks', 'Break both piers at the rings', 'Ring 1*,Ring 2', 2], ['ring', 'Break the last ring', 'Last ring*', 1]]) {
  go('bro', beat);
  for (let i = 0; i < 20 && (G.q.dead || G.ops.launch.hold); i++) step(30);
  const S = G.story,
    n = 'The Bridge, ' + beat + ': ';
  let b = bank();
  ok(n + 'both guns, and only them', b === 'Hit the guns on the bank|Machine gun*,Missile' && S.targets().filter((t) => t.map).length === rings, b);
  ok(n + 'the big one: the rings, and only them', (b = bank(1)) === goal + '|' + ring, b);
  S.nest.alive = false;
  ok(n + 'one gun left', (b = bank()) === 'Hit the guns on the bank|Missile*', b);
  S.crew[0].alive = false;
  ok(n + 'no gun left: the rings', (b = bank()) === 'Hit the ring with this one|' + ring, b);
}
go('blokk', 'gun');
{
  const S = G.story;
  G.stay = G.lose;
  G.lose = () => {}; // he hangs there and nothing takes him
  for (let i = 0; i < 99 && !S.stage.props.some((p) => p.name === 'Machine gun'); i++) step(10);
  S.stage.props.find((p) => p.name === 'Machine gun').hit();
  for (let i = 0; i < 99 && !/^Cover/.test(text()); i++) step(10);
  const left = () => S.foes.filter((a) => a.alive && !a.m.gone),
    m = S.targets();
  ok('Block 9, cover them: a mark that is drawn on everyone who can shoot', /^Cover/.test(text()) && left().length > 0 && m.length === left().length && m[0].main && m.every((t) => kindOf(t) === 'goal' && left().some((a) => a.m === t.u)), [text(), m.map((t) => [t.label, t.kind])]);
  for (const a of left()) a.m.alive = false;
  step(2);
  ok('  nobody left: the mark is on the squad', /^Cover/.test(text()) && drawn() === 'The squad*', [text(), drawn()]);
  G.lose = G.stay;
  delete G.stay;
}
// a film comes between
go('kroner', 'hunter');
const c = G.story.stage.props.find((p) => p.name === 'Launch crew');
at(c.x, c.y + 0.3, c.z + 0.4);
G.lose('crash');
step(20);
const before = !!G.ops.tv.card;
step(45);
G.story.view = { shoot: () => false, update() {} };
G.ops.tv.update(1 / 60);
G.story.view = null;
G.ops.tv.update(1 / 60);
ok('the card is there once, and not again after a film', before && !G.ops.tv.card, [before, card()]);
// the words
const U = { ...G.units.vehicle('uaz', 0, 0, 0) };
ok('a jeep is a jeep', !G.ops.named({ who: [U] }));
ok('a gun truck is not called a jeep', G.ops.named({ who: [{ ...U, d: { ...U.d, name: 'Gun truck' } }] }));
for (const [by, t] of [['nightjar', 'NIGHTJAR TOOK IT'], ['hunter', 'A HUNTER DRONE TOOK IT'], [undefined, 'SHOT DOWN']]) {
  go('front', 'duel');
  G.loadLive = false;
  G.lose('shot', null, by);
  ok(`lost to ${by || 'a gun'}: ${t}`, card() === `lost|${t}|` && said.some((id) => /^shot\./.test(id)) === !by, [card(), said]);
}
G.toMenu();
G.start('free', 'five');
ok('the gates stand in free flight', G.world.gateMesh.visible && G.world.posts.every((c) => c.y1 > -900));
G.toMenu();
G.camp.mem.d.done.tur = 1;
ui.show('service');
const t = document.querySelector('#service').textContent;
ok('the record counts missions like the menu', t.includes('Missions completed' + G.camp.tallied()) && /^1 of 15$/.test(G.camp.tallied()), t.slice(0, 200));
ok('no errors', !errors.length, errors.slice(0, 2));
process.exit(bad ? 1 : 0);
