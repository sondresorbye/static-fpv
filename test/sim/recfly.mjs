// Plays the game in Node as somebody would, with developer mode on, and writes down what the recorder gives. For the tests of the recorder.
// node recfly.mjs OUT.rec [mission:seconds ...] [mode=angle]      several: one after another without loading the page again
import fs from 'fs';
import { boot, timers } from './sim.mjs';
import { file, pack, json } from '../../src/rec/pack.js';
import { voices } from '../replay.mjs';
import { deep } from './deep.js';
const [out, ...a] = process.argv.slice(2),
  l = a.filter((x) => /:/.test(x)).map((x) => x.split(':')),
  mode = (a.find((x) => x.startsWith('mode=')) || 'mode=angle').slice(5),
  got = [],
  air = []; // for each recording: the pictures where the sticks fly the drone. rec.mjs changes one that counts
const here = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
globalThis.recordTo = {
  open: (meta, start) => (deep(globalThis.G, got.length + 1 + '.rec'), got.push({ meta, start, l: [] }) - 1),
  add: (id, b, meta) => (got[id].l.push(b), (got[id].meta = meta)),
  close: (id, meta) => (got[id].meta = meta),
};
await boot({ code: process.env.SIMPACK, steady: true, sound: true, voice: voices(), hash: '', seed: +process.env.SEED || 1 + (Date.now() % 1e6), store: { 'frontlinje.set': { dev: 1, mode, look: 4, feel: 2, cam: 1, voice: 'on' }, 'frontlinje.camp': { open: true, done: {}, facts: {} } }, init: here('recpilot.js') });
const G = globalThis.G;
let k = 5,
  nth = 0;
const deepat = (f, n) => process.env.DEEPAT.split(',').forEach((x) => x === f + ':' + n && deep(G, x + '.rec'));
const R = () => (k = (k * 16807) % 2147483647) / 2147483647;
const film = () => G.story && G.story.film,
  flies = () => {
    const L = G.ops.launch,
      S = G.story;
    return G.state === 'fly' && !film() && !(S && (S.view || S.again || S.failed)) && G.q.armed && !G.q.dead && !L.ride && !L.hold && L.t > 1.2; // after that nothing helps him
  };
// the page's own loop, with pictures that are not equally long
const wait = async (sec, each, until) => {
  for (let t = 0; t < sec; ) {
    const dt = R() < 0.01 ? 0.03 + R() * 0.12 : 0.0166 + R() * 0.0002;
    t += dt;
    globalThis.simClock.now += dt * 1000;
    globalThis.pilot();
    if (until && until()) return;
    each && each(t);
    timers.run();
    if (G.rec.on && flies()) (air[got.length - 1] ||= []).push(G.rec.on.n);
    if (process.env.DEEPAT && G.rec.on) deepat(got.length, G.rec.on.n);
    if (Math.floor(t) !== Math.floor(t - dt)) await new Promise((r) => setImmediate0(r));
    if (window.ui.cur === 'debrief') return;
  }
};
const setImmediate0 = (await import('./browser.mjs')).real.setImmediate;
await wait(1.3);
for (const [id, sec] of l) {
  globalThis.simClock.now += R() * 9000;
  let did = 0,
    gone = 0;
  const how = nth++ % 3; // the start, the pause and the way back: 0 with a button on the radio, 1 on the page, 2 with the sticks
  window.ui.brief(id);
  if (how === 1) document.querySelector('#b-start').click();
  else {
    radio.roll = 1;
    await wait(2, null, () => G.state === 'fly');
    if (G.state !== 'fly') throw new Error('the sticks did not start ' + id);
  }
  await wait(+sec, (t) => {
    // the pause, a key, and the way on
    if (!did && t > +sec * 0.4 && how === 0 && (film() || t < gone)) {
      // a button in the opening ends the opening, and the pause comes after it
      if (t > gone) (gone = t + 1), (radio.press = 3);
    } else if (!did && t > +sec * 0.4 && how === 0 && (G.lost || G.q.dead)); // the button pauses only while a drone flies
    else if (!did && t > +sec * 0.4) (did = 1), how === 0 ? (radio.press = 3) : G.pause();
    else if (did && did < 20) did++;
    else if (did === 20) (did = 21), how === 0 ? (radio.press = 3) : how === 1 ? document.querySelector('#p-resume').click() : (radio.roll = -1);
    else if (did === 21 && t > +sec * 0.6 && G.story && G.state === 'fly') (did = 22), G.pause(), document.querySelector('#p-skip').onclick();
  });
  if (G.state === 'pause') throw new Error('still paused at the end of ' + id + ', so the rest was never recorded');
  if (G.state !== 'menu') G.toMenu();
  await wait(0.5);
}
const files = [];
for (const [i, g] of got.entries()) files.push({ meta: { ...g.meta, air: air[i] || [] }, parts: [await pack(json(g.start)), ...(await Promise.all(g.l.map(pack)))] });
fs.writeFileSync(out, Buffer.concat(file(files)));
for (const f of files) console.log(`${f.meta.id.padEnd(8)} ${f.meta.sec} s, ${f.meta.n} pictures, ${f.parts.reduce((a, p) => a + p.length, 0)} bytes, start ${f.parts[0].length}, sent ${''}${f.meta.why}`);
process.exit(0);
