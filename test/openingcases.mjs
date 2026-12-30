// The finished opening film with a pretend video, in Node: seen to its end, left early, missing, too late, stopped in the middle, refused, paused,
// left for the menu, seen once by everybody, and with the sticks alone. After each of them the first drone of Last Light must leave the board.
// The real one in Chrome: openingfile.mjs. The opening made in the game, and no film named: firstdrone.mjs. node test/openingcases.mjs [words of a case]
import { boot, errors, timers } from './sim/sim.mjs';
const LEN = 61.2,
  only = process.argv.slice(2).join(' ');
await boot({ code: process.env.SIMPACK || undefined, seed: 1, hash: '#test-film' });
window.OPENING = { file: 'opening.mp4', size: 36e6, sha256: 'a'.repeat(64), sec: LEN };
let how = {},
  made = [];
const make = document.createElement;
document.createElement = function (n) {
  const e = make.apply(this, arguments);
  if (n !== 'video') return e;
  Object.assign(e, { currentTime: 0, volume: 1, muted: false, paused: true, ended: false, error: null, age: 0, src: '' });
  e.load = () => {};
  e.pause = () => (e.paused = true);
  e.play = () => (how.refused && !e.muted ? Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' })) : ((e.paused = false), Promise.resolve()));
  e.tick = (dt) => {
    e.age += dt;
    if (how.missing && e.age > 0.05 && !e.error) (e.error = { code: 4 }), e.dispatchEvent(new Event('error'));
    if (!how.missing && !e.ok && e.age >= (how.after || 0)) (e.ok = 1), e.dispatchEvent(new Event('canplaythrough'));
    if (e.paused || e.currentTime >= (how.stop ?? 99)) return;
    e.currentTime = Math.min(LEN, e.currentTime + dt);
    e.ended = e.currentTime >= LEN;
  };
  made.push(e);
  return e;
};
const $ = (s) => document.querySelector(s),
  F = G.camp.mem.d.facts,
  L = G.ops.launch,
  axes = [0, 0, -1, 0, 0, 0, 0, 0],
  draw = G.draw;
let n = 0,
  drawn = 0,
  bad = 0;
G.snd.start = () => {};
G.draw = function (dt) {
  drawn++;
  if (n++ % 30 === 0) draw.call(this, dt);
};
const step = (sec = 0) => {
  for (let i = 0; i < Math.max(1, Math.round(sec * 60)); i++) {
    for (const v of made) v.tick(1 / 60);
    G.frameStep(1 / 60);
    timers.run();
  }
};
const settled = () => new Promise((f) => setImmediate(f)); // a promise that was refused is heard
const ok = (name, c, x) => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + name, c ? '' : JSON.stringify(x)));
const movie = () => !!$('#h-film');
// what he sees until the mission begins, and what comes then. key: seconds into it when he presses Enter
async function see(key = 1e9) {
  const S = G.story,
    say = S.say;
  let lines = 0;
  S.say = function (id, o) {
    if (id === 'll.up') lines++;
    return say.call(this, id, o);
  };
  const r = { movie: 0, old: 0, wait: 0, none: 0 };
  let t = 0;
  for (; S.film && t < 99; t += 1 / 60) {
    if (t >= key) G.input.edge.Enter = 1;
    const f = S.film,
      now = f.s;
    r[movie() ? 'movie' : now && now.len === 3 ? 'wait' : now && f.scenes.at(-1).len === 11.4 ? 'old' : 'none'] += 1 / 60;
    step();
    if (t < 1 || t % 1 < 0.02) await settled();
  }
  let go = 0;
  for (; L.ride && go < 12; go += 1 / 60) step();
  step(0.5);
  const up = G.q.p[1] - G.world.height(G.q.p[0], G.q.p[2]);
  Object.assign(r, { go, lines, flies: !L.ride && up > 1 && !G.q.dead && !G.lost && !S.bed.start && !S.view, left: movie() || made.some((v) => !v.paused || v.src) || !!document.querySelectorAll('canvas').filter?.((c) => c.id === 'h-title').length });
  for (const k in r) if (typeof r[k] === 'number') r[k] = +r[k].toFixed(2);
  return r;
}
const PICTURE = (r) => r.go >= 1.5 && r.go <= 1.9 && !r.lines, // it begins in the picture of the drone, and the line was in the film
  START = (r) => r.go >= 6.3 && r.go <= 6.7 && r.lines === 1, // his own eyes, and the line is said here
  AT_ONCE = (r) => r.go >= 6.3 && r.go <= 6.7 && !r.movie && !r.old && !r.wait, // no film at all
  near = (a, b, d = 0.15) => Math.abs(a - b) < d;
// facts: what he has seen before. menu: seconds in the menu first
async function start(h, facts = {}, menu = 3) {
  how = h;
  made = [];
  if (G.state !== 'menu') G.toMenu();
  G.camp.from = G.camp.mem.d.at = null;
  F.intro = F.film = 0;
  Object.assign(F, facts);
  step(menu);
  G.start('tur');
  step();
  await settled();
}
const test = async (name, f) => {
  if (only && !name.includes(only)) return;
  const e = errors.length;
  try {
    const [c, x] = await f();
    ok(name, c && errors.length === e, [x, ...errors.slice(e, e + 2)]);
  } catch (e) {
    ok(name, false, e.stack);
  }
};
const SEEN = { intro: 1 },
  BOTH = { intro: 1, film: 1 };

await test('the film to its end', async () => {
  await start({});
  const d = drawn,
    r = await see();
  return [near(r.movie, LEN) && !r.old && PICTURE(r) && r.flies && !r.left && F.film === 1 && F.intro === 1 && drawn - d < 200, [r, F, drawn - d]];
});
for (const s of [0.5, 20, 60])
  await test(`left after ${s} s`, async () => {
    await start({});
    const r = await see(s);
    return [near(r.movie, s) && !r.old && START(r) && r.flies && !r.left && F.film === 1, r];
  });
await test('missing: the old one, and the film is still to come', async () => {
  await start({ missing: 1 });
  const r = await see();
  return [!r.movie && r.old > 55 && START(r) && r.flies && !r.left && !F.film && F.intro === 1, r];
});
await test('missing, for somebody who has seen the old one: the mission at once', async () => {
  await start({ missing: 1 }, SEEN);
  const r = await see();
  return [AT_ONCE(r) && r.flies, r];
});
await test('a little late: static, then the film', async () => {
  await start({ after: 1.5 }, {}, 0.1);
  const r = await see();
  return [near(r.wait, 1.5) && near(r.movie, LEN) && PICTURE(r) && r.flies && F.film === 1, r];
});
await test('too late: 3 s of static, then the old one', async () => {
  await start({ after: 30 }, {}, 0.1);
  const r = await see();
  return [near(r.wait, 3) && !r.movie && r.old > 55 && START(r) && r.flies && !r.left && !F.film, r];
});
await test('too late, for somebody who has seen the old one, and not asked for again on a restart', async () => {
  await start({ after: 30 }, SEEN, 0.1);
  const r = await see();
  G.start('tur');
  step();
  const q = await see();
  return [near(r.wait, 3) && !r.old && !r.movie && START(r) && r.flies && AT_ONCE(q) && q.flies && made.length === 1, [r, q]];
});
await test('the static left at once', async () => {
  await start({ after: 30 }, {}, 0.1);
  const r = await see(0.5);
  return [near(r.wait, 0.5) && !r.old && !r.movie && START(r) && r.flies && !r.left, r];
});
await test('stopped in the middle: 1 s still, 2 s static, the mission from its normal start', async () => {
  await start({ stop: 25 });
  const r = await see();
  return [near(r.movie, 26, 0.3) && near(r.none, 2) && !r.old && START(r) && r.flies && !r.left && !F.film, r];
});
await test('refused sound: the old one', async () => {
  await start({ refused: 1 });
  const r = await see();
  return [r.movie < 0.1 && r.old > 55 && START(r) && r.flies && !r.left && !F.film, r];
});
await test('the sound turned off by himself: the film, silent', async () => {
  const v = G.snd.vol;
  G.snd.vol = 0;
  await start({ refused: 1 });
  step();
  const m = made[0].muted,
    r = await see();
  G.snd.vol = v;
  return [m && near(r.movie, LEN) && PICTURE(r), r];
});
await test('the volume follows the setting', async () => {
  await start({});
  step();
  const v = G.snd.vol,
    a = made[0].volume;
  G.snd.vol = v / 2;
  step();
  const b = made[0].volume;
  G.snd.vol = v;
  G.input.edge.Enter = 1;
  step();
  return [a > 0.1 && near(b, a / 2, 0.001), [a, b]];
});
await test('the pause holds the film, and it goes on from there', async () => {
  await start({});
  step(5);
  G.pause();
  const t = made[0].currentTime;
  step(3);
  const held = made[0].paused && made[0].currentTime === t && movie();
  G.resume();
  step(1);
  const on = near(made[0].currentTime, t + 1);
  const r = await see();
  return [held && on && PICTURE(r) && r.flies, [held, on, r]];
});
await test('left for the menu in the middle: nothing is left of it, and it comes again', async () => {
  await start({});
  step(5);
  G.pause();
  G.toMenu();
  const gone = !movie() && !made[0].src && !F.film;
  step(3);
  G.start('tur');
  step();
  const r = await see();
  return [gone && near(r.movie, LEN) && PICTURE(r) && r.flies, [gone, r]];
});
await test('started again from the pause in the middle: the film from its beginning', async () => {
  await start({});
  step(5);
  G.pause();
  G.start('tur');
  step(0.1);
  const r = await see();
  return [near(r.movie, LEN, 0.3) && PICTURE(r) && r.flies && made.length === 2 && !made[0].src, [r, made.length]];
});
await test('once by itself for somebody who has seen the old one, and then not again', async () => {
  await start({}, SEEN);
  const r = await see(),
    s = JSON.parse(localStorage.getItem('frontlinje.camp')).facts.film;
  G.start('tur');
  step();
  const q = await see();
  await start({}, BOTH);
  const p = await see();
  return [near(r.movie, LEN) && PICTURE(r) && s === 1 && AT_ONCE(q) && AT_ONCE(p) && !made.length, [r, s, q, p]];
});
await test('Watch the opening: the film again, and it is fetched when the card is opened', async () => {
  how = {};
  made = [];
  G.toMenu();
  G.camp.mem.d.at = null;
  Object.assign(F, BOTH);
  step(3);
  const before = made.length;
  ui.brief('tur');
  step(1);
  const after = made.length,
    b = $('#b-film');
  const shown = !b.hidden;
  b.click();
  step();
  const r = await see();
  return [!before && after === 1 && shown && near(r.movie, LEN) && PICTURE(r) && r.flies, [before, after, shown, r]];
});
await test('Watch the opening without the film: the old one', async () => {
  how = { missing: 1 };
  made = [];
  G.toMenu();
  G.camp.mem.d.at = null;
  Object.assign(F, BOTH);
  ui.brief('tur');
  step(3);
  $('#b-film').click();
  step();
  const r = await see(4);
  return [near(r.old, 4) && START(r) && r.flies, r];
});
await test('back to the checkpoint after the film: no film, and the short start', async () => {
  await start({});
  await see(1);
  G.story.rewind();
  step();
  const r = await see();
  return [!r.movie && !r.old && r.go > 0.6 && r.go < 0.9 && r.flies, r];
});
await test('nothing is fetched in the first two seconds, nor kept in another mission', async () => {
  how = { after: 30 };
  made = [];
  G.toMenu();
  F.film = 0;
  step(1.8);
  const a = made.length;
  step(0.5);
  const b = made.length;
  G.start('daggry');
  step(1);
  const c = !made[0].src;
  G.toMenu();
  return [!a && b === 1 && c && made.length === 1, [a, b, c]];
});
await test('nothing is fetched on a line that saves data', async () => {
  Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true });
  await start({}, {}, 4);
  const r = await see(2);
  Object.defineProperty(navigator, 'connection', { value: undefined, configurable: true });
  return [!made.length && near(r.old, 2) && START(r), [made.length, r]];
});
await test('no film named: as before', async () => {
  const f = window.OPENING;
  window.OPENING = 0;
  await start({}, SEEN, 3);
  const r = await see();
  window.OPENING = f;
  return [!made.length && AT_ONCE(r), r];
});
await test('started, seen and left with the sticks alone', async () => {
  const pads = navigator.getGamepads,
    stick = (r, t) => ((axes[0] = r), (axes[2] = t * 2 - 1)),
    yes = () => (stick(0, 0), step(0.1), stick(1, 0), step(0.4), stick(0, 0), step(0.05));
  navigator.getGamepads = () => [{ id: 'EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)', index: 0, connected: true, mapping: '', timestamp: simClock.now, axes: axes.slice(), buttons: Array.from({ length: 24 }, () => ({ pressed: false, value: 0 })) }];
  how = {};
  made = [];
  G.toMenu();
  G.camp.mem.d.at = null;
  F.intro = F.film = 0;
  step(3);
  ui.brief('tur');
  step(0.3);
  yes();
  step(3);
  const on = movie(),
    said = on && $('#h-film').textContent;
  yes();
  const r = await see();
  navigator.getGamepads = pads;
  return [on && /roll right/i.test(said) && !r.movie && r.lines + 1 && r.flies && F.film === 1, [on, said, r]];
});
if (errors.length) bad++, console.log('FAIL ' + errors[0]);
process.exit(bad ? 1 : 0);
