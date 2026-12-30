// What is said after a hit and a loss: the white card only for what is finished, no old card after a film, the right name and the right reason,
// no training gates in the war, and the same number of missions in the record as in the menu.   node test/hitwords.mjs
import { boot, errors } from './sim/sim.mjs';
let bad = 0;
const ok = (n, c, x = '') => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)));
await boot({ seed: 1, code: process.env.SIMPACK });
G.snd.start = () => {};
G.camp.mem.d.facts.intro = 1;
const said = [],
  say = G.ops.radio.say;
G.ops.radio.say = function (l, o) {
  said.push(...[].concat(l));
  return say.call(this, l, o);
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
