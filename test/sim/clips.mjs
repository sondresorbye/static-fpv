// Every clip from the observer drone, in every story and at the start of The Front Line, without a picture: how long it is, that the mission
// stands still meanwhile, that the camera is not in a wall or the ground and sees what it is there to show, that all is as before afterwards,
// that a second try does not show it again. node sim/clips.mjs [missions, all without]
import { boot, errors, timers } from './sim.mjs';
const only = process.argv.slice(2);
await boot({ code: process.env.SIMPACK || undefined, seed: 1, hash: '#test' });
const axes = [0, 0, -1, 0, 0, 0, 0, 0];
navigator.getGamepads = () => [{ id: 'EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)', index: 0, connected: true, mapping: '', timestamp: simClock.now, axes: axes.slice(), buttons: Array.from({ length: 24 }, () => ({ pressed: false, value: 0 })) }, null, null, null];
let bad = 0,
  n = 0;
const ok = (s, c, x = '') => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + s, c ? '' : JSON.stringify(x)), c),
  draw = G.draw;
G.draw = function (dt) {
  if (n++ % 6 === 0) draw.call(this, dt);
};
const step = () => {
    axes[2] = G.q.dead ? -1 : Math.min(1, G.q.hover / Math.max(0.6, G.q.rotate(0, 1, 0, [])[1])) * 2 - 1;
    G.frameStep(1 / 60);
    timers.run();
  },
  cam = G.cam.clone(),
  world = () => JSON.stringify([G.q.p, G.q.v, G.q.q, G.t, G.units.vehicles.map((v) => [v.x, v.z, v.yaw, v.hp, v.o.visible]), G.units.men.map((m) => [m.x, m.z, m.alive]), G.left]);
// what the camera sees on the way: the worst of some moments
function watch(f, was) {
  const W = G.world,
    r = { wall: [], hid: {} };
  let t = 0,
    last = was;
  while ((f.o.corner ? G.reel.side === f : G.reel.film === f && f.lead === undefined) && t < 12) {
    step();
    t += 1 / 60;
    if (!f.on || Math.round(t * 60) % 30) continue;
    f.o.corner ? f.lens(cam) : f.shoot(cam);
    const c = cam.position;
    if (c.y < W.height(c.x, c.z) + 0.5 || W.collide([c.x, c.y, c.z], [0, 0, 0], 0.5)) r.wall.push(+t.toFixed(1));
    const l = [...(f.o.spots || []).filter((s) => !(s.r > 7)).map((s) => [s.text || 'it', s.u ? [s.u.x, s.u.y + (s.up ?? 1.2) + 0.6, s.u.z] : f.h.w(...s.at)]), ...(f.o.open ? [['opening', (f.o.open.in || f.h).w(f.o.open.x, f.o.open.y, f.o.open.z)]] : [])];
    for (const [k, p] of l) if (!W.sees(c.x, c.y, c.z, p[0] + (c.x - p[0]) * 0.03, p[1] + (c.y - p[1]) * 0.03, p[2] + (c.z - p[2]) * 0.03)) (r.hid[k] = (r.hid[k] || 0) + 1);
    if (!f.o.corner && !f.o.moves) r.same = (r.same ?? true) && world() === last;
  }
  r.t = +t.toFixed(2);
  return r;
}
if (!only.length || only.includes('tur')) opening();
for (const id of Object.keys(MISSIONS)) {
  if (only.length && !only.includes(id)) continue;
  G.camp.from = null;
  G.start(id);
  const S = G.story;
  if (!(S ? S.def.clips : id === 'front')) {
    G.toMenu();
    continue;
  }
  if (S) {
    // again in the middle of the first one: at once, and without it
    for (let k = 0; k < 60; k++) step();
    const on = !!S.film || !S.def.clips[S.beat.id] || (id === 'tur' && G.camp.mem.d.facts.intro); // Last Light begins without one when the opening has been seen
    S.retry();
    let t = 0;
    while (S.again && t < 9) step(), (t += 1 / 60);
    for (let k = 0; k < 90; k++) step();
    ok(id + ': flown again during the clip, back in under a second', on && t < 1 && !S.film, [on, t, !!S.film]);
    G.toMenu();
    G.camp.from = null;
    G.start(id);
  }
  const S1 = G.story;
  run(id, S1);
}
// The opening of the game: by itself the first time, whole, skipped, and left in the middle. It ends in the first picture of Last Light
function opening() {
  const facts = () => G.camp.mem.d.facts,
    kids = document.body.childElementCount,
    mute = G.snd.mute,
    begin = (watch) => {
      G.camp.from = null;
      G.camp.watch = watch;
      G.start('tur');
      for (let i = 0; i < 20 && !G.story.film; i++) step();
      return G.story.film;
    },
    clean = (s) => {
      ok(s + ': nothing of it is left', document.body.childElementCount === kids && !muted && !G.scene.children.some((o) => o.name === 'opening'), [document.body.childElementCount, kids, muted]);
    };
  let muted = false;
  G.snd.mute = function (on) {
    muted = on;
    mute.call(this, on);
  };
  let f = begin();
  ok('opening: it comes by itself the first time', f && f.scenes);
  const S = G.story,
    low = [];
  let t = 0,
    seen = 0,
    a = null;
  while (S.film === f && t < 120) {
    step();
    t += 1 / 60;
    if (S.film !== f) break;
    if (f.shoot(cam)) {
      a = cam.position.toArray();
      seen = Math.max(seen, f.i + 1);
      if (a[1] < G.world.height(a[0], a[2]) + 0.02 && f.s.shoot) low.push([f.i, +f.t.toFixed(1)]);
    }
  }
  ok('opening: 60 to 90 seconds, all four parts', t > 60 && t < 90 && seen === 4, [t, seen]);
  ok('opening: the camera is over the ground', !low.length, low.slice(0, 5));
  const b = S.view && S.view.shoot(cam, 0) && cam.position.toArray();
  ok('opening: it ends where the mission begins', b && Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 0.6, [a, b]);
  ok('opening: the mission is at its start', S.beat.id === S.def.beats[0].id && S.pick && S.pick.alive && S.hunters.length && !S.failed && G.t < 0.2, [S.beat.id, G.t]);
  clean('opening, whole');
  for (let i = 0; i < 600; i++) step();
  ok('opening: and then he flies', !S.film && !S.failed && G.state === 'fly', [!!S.film, !!S.failed]);
  ok('opening: not the next time', facts().intro && !begin());
  // what leaves it, and what does not: [name, what happens, whether it leaves]
  const I = G.input,
    kind = [I.kind, I.cal, I.axes, I.buttons],
    radio = () => ((I.kind = 'pad'), (I.cal = { r: { i: 0, min: -1, mid: 0, max: 1 }, p: { i: 1, min: -1, mid: 0, max: 1 }, t: { i: 2, min: -1, max: 1 }, y: { i: 3, min: -1, mid: 0, max: 1 } }), (I.axes = [0, 0, -1, 0, -1]), (I.buttons = [0, 0]));
  for (const [name, act, leaves] of [
    ['a letter', () => (I.edge.KeyJ = 1), true],
    ['Space', () => (I.edge.Space = 1), true],
    ['Shift', () => (I.edge.ShiftLeft = 1), false],
    ['Escape', () => (I.edge.Escape = 1), false],
    ['a button on the radio', () => (I.buttons = [0, 1]), true],
    ['a switch that comes as a channel', () => (I.axes = [0, 0, -1, 0, 1]), true],
    ['yes on the sticks', () => (I.axes = [1, 0, -1, 0, -1]), true],
    ['sticks that are only moved', () => (I.axes = [0.6, 0.5, 0.4, -1, -1]), false],
  ]) {
    f = begin(true);
    const look = I.hasRadio;
    Object.defineProperty(I, 'hasRadio', { value: true, configurable: true });
    radio();
    f.pressed();
    f.pressed();
    act();
    let out = false;
    for (let k = 0; k < 40; k++) out = f.pressed() || out;
    ok(`opening: ${name} ${leaves ? 'leaves it' : 'does not leave it'}`, out === leaves, [out, look]);
    delete I.hasRadio;
    [I.kind, I.cal, I.axes, I.buttons] = kind;
    G.toMenu();
  }
  // in the middle of every part: skipped, and out to the menu
  for (const [i, sec] of [5, 11, 30, 48, 53].entries())
    for (const how of ['skipped', 'left']) {
      f = begin(true);
      ok(`opening: asked for on the page of the mission, ${sec} s, ${how}`, f && f.scenes);
      for (let k = 0; k < sec * 60; k++) step();
      if (how === 'skipped') {
        f.finish();
        for (let k = 0; k < 30; k++) step();
        ok(`opening, ${sec} s, skipped: the mission runs`, !G.story.film && G.story.view && !G.story.failed);
      } else G.toMenu();
      clean(`opening, ${sec} s, ${how}`);
    }
  G.toMenu();
}
function run(id, S) {
  const seen = new Set();
  for (let i = 0; i < 900 * 14 && G.state === 'fly' && (!S || G.story === S); i++) {
    const R = G.reel,
      f = R.film || R.side;
    if (f && !seen.has(f)) {
      seen.add(f);
      const b = S ? S.beat.id : 'start',
        was = f.o.hide || f.o.see ? null : world(),
        r = watch(f, was),
        name = `${id} ${b}: `;
      f.o.corner ? ok(name + 'in the corner', r.t > 2.4 && r.t < 4.5, r) : ok(name + 'length', r.t >= 3.4 && r.t <= 8, r);
      if (!f.o.corner && was) ok(name + 'everything stands still', r.same, r);
      ok(name + 'the camera is in the open', !r.wall.length, r.wall);
      if (!f.o.see || S.def.id !== 'blokk') ok(name + 'and sees what it shows', !Object.keys(r.hid).length, r.hid);
      for (let k = 0; k < 80; k++) step();
      ok(name + 'and then he flies', !G.reel || !G.reel.film, 0);
      // from a part without a checkpoint he would go back to the one before
      if (S && G.story === S && !G.lost && !S.over && S.beat.cp) {
        S.retry?.();
        for (let k = 0; k < 90; k++) step();
        ok(name + 'not on the second try', !G.reel.film && !G.reel.side);
      }
      i = 0;
    } else if (i > 100 && S) {
      i = 0;
      const b = S.beat.id;
      G.camp.skip();
      for (let k = 0; k < 240 && G.story === S && S.beat.id === b; k++) step();
      if (G.story === S && S.beat.id === b) break;
    } else if (!S && i > 300) break;
    step();
  }
  G.toMenu();
}
ok('no errors', !errors.length, errors.slice(0, 3));
process.exit(bad ? 1 : 0);
