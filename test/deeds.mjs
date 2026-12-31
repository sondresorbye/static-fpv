// Does anything look or sound like a checkpoint before the deed is done? test/sim/pass.mjs flies every opening from every checkpoint, hits nothing,
// and must not get on. This one looks at how it is told: CHECKPOINT names what was done, and an opening has neither words nor tones.
//   node test/deeds.mjs
import { boot, errors } from './sim/sim.mjs';
import { DEEDS } from '../src/story/deeds.js';
await boot({ code: process.env.SIMPACK || undefined, seed: 1, hash: '#test' });
let bad = 0;
const ok = (n, c, x = '') => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + n, c ? '' : x));
const LATER = ['wire']; // being worked on elsewhere. Take it out when its deeds are in
const said = [];
G.camp.reached = (t) => said.push(t);
for (const id of Object.keys(MISSIONS)) {
  G.camp.from = null;
  G.start(id);
  const S = G.story,
    B = S && S.def.beats;
  if (!B) {
    G.toMenu();
    continue;
  }
  if (!LATER.includes(id)) {
    ok(`${id}: no words for parts that are not there`, Object.keys(DEEDS[id] || {}).every((k) => B.some((b) => b.id === k)), Object.keys(DEEDS[id] || {}));
    const wrong = [];
    for (let i = 1; i < B.length; i++) {
      if (!B[i].cp) continue;
      said.length = 0;
      S.beat = B[i - 1];
      try {
        S.begin(B[i].id);
      } catch (e) {
        wrong.push(B[i].id + ': ' + e.message);
      }
      const want = B[i].still ? [] : [DEEDS[id][B[i - 1].id]];
      if (said.join() !== want.join() || want.some((w) => !w)) wrong.push(`${B[i - 1].id} > ${B[i].id}: ${said.join() || 'nothing'}`);
    }
    ok(`${id}: CHECKPOINT says what was done`, !wrong.length, wrong);
  }
  // an opening: no number, no rising last tone. The row gets a sound of its own from Story.gaps, so its own words are never shown
  const add = G.gaps.add;
  let o = null;
  G.gaps.add = (l, q) => ((o = q), {});
  S.gaps([]);
  G.gaps.add = add;
  ok(`${id}: an opening says nothing`, typeof (o && o.pass) === 'function');
  G.toMenu();
}
ok('no errors', !errors.length, errors.slice(0, 3).join('\n'));
process.exit(bad ? 1 : 0);
