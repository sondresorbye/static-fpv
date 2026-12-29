// Every mission, a few seconds of each, the way the player gets there: card, Start, frames through the game's own frame step with a stand-in
// for the picture, a lost drone and the next one, MISSION FAILED and back to the checkpoint, the end, and the report, again, the menu.
// Part of quick.mjs. node sim/smoke.mjs [missions, all without] [seed=1] [sec=14] [heap=0/4: every fourth]     node sim/smoke.mjs saves NAME
import { boot, errors, timers } from './sim.mjs';
import { SAVES } from './saves.mjs';
const A = process.argv.slice(2),
  opt = Object.fromEntries(A.filter((a) => a.includes('=')).map((a) => a.split('='))),
  only = A.filter((a) => !a.includes('=')),
  code = process.env.SIMPACK || undefined;
let bad = 0;
const ok = (n, c, x = '') => {
    if (!c) bad++;
    console.log((c ? 'OK   ' : 'FAIL ') + n, c ? '' : typeof x === 'string' ? x : JSON.stringify(x));
    return c;
  },
  $ = (s) => document.querySelector(s);
// errors and warnings the game writes count as well
for (const k of ['error', 'warn']) {
  const f = console[k];
  console[k] = (...a) => {
    errors.push(a.map(String).join(' '));
    f(...a);
  };
}
process.on('unhandledRejection', (e) => errors.push('promise: ' + ((e && e.stack) || e)));

if (only[0] === 'saves') {
  // old saves: each one in a fresh game. One process each, the game can only start once in it
  const [id] = only.slice(1),
    s = SAVES[id];
  await boot({ code, store: s.store });
  let r;
  try {
    r = s.check();
    for (const p of ['service', 'shop', 'settings', 'menu']) ui.show(p);
    G.start('free', 'strike');
    for (let i = 0; i < 60; i++) frame();
    G.toMenu();
  } catch (e) {
    errors.push(e.stack);
  }
  ok('save: ' + id, r === true && !errors.length, [r, errors[0]]);
  process.exit(bad ? 1 : 0);
}

const radio = { axes: [0, 0, -1, 0, 0, 0, 0, 0], on: false };
await boot({ code, seed: +(opt.seed || 1), deep: true });
navigator.getGamepads = () => (radio.on ? [{ id: 'EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)', index: 0, connected: true, mapping: '', timestamp: simClock.now, axes: radio.axes.slice(), buttons: Array.from({ length: 24 }, () => ({ pressed: false, value: 0 })) }, null, null, null] : [null, null, null, null]);
let n = 0,
  path = 0; // metres flown
// a frame as the player gets it, timers and all. The stand-in for the picture is made four times a second
const draw = G.draw;
G.draw = function (dt) {
  if (n++ % 15 === 0) draw.call(this, dt);
};
function frame() {
  G.frameStep(1 / 60);
  timers.run();
}
const fly = (sec, f) => {
  for (let i = 0; i < sec * 60 && (!f || !f()); i++) {
    steer();
    frame();
    path += G.q.dead ? 0 : G.q.speed / 60;
  }
};
// forward at about 30 km/h, a few metres up, weaving a little
function steer() {
  const q = G.q,
    h = q.p[1] - G.world.height(q.p[0], q.p[2]),
    vy = Math.max(-3, Math.min(4, 9 - h)),
    w = Math.sin(G.t * 1.3) * 0.25;
  if (radio.on) {
    const up = q.rotate(0, 1, 0, [])[1];
    radio.axes = [w, q.speed < 9 ? 0.3 : 0, (!q.armed && !q.dead ? 0 : G.ops.launch.hold === 'gas' ? q.hover : Math.max(0, Math.min(1, q.hover / Math.max(0.5, up) + (vy - q.v[1]) * 0.08))) * 2 - 1, 0, 0, 0, 0, 0];
  } else {
    const K = G.input.keys;
    K.ArrowUp = q.speed < 9 ? 1 : 0;
    K.ArrowRight = w > 0.1 ? 1 : 0;
    K.ArrowLeft = w < -0.1 ? 1 : 0;
    K.KeyW = q.armed && vy > q.v[1] + 0.5 ? 1 : 0; // it does not arm with the throttle held up
    K.KeyS = vy < q.v[1] - 0.5 ? 1 : 0;
  }
}
// a drone that has just been handed over is protected for a moment, so it is tried until it counts
const crash = () => {
  for (let i = 0; i < 40 && !G.q.dead; i++) {
    G.lose('crash');
    if (!G.q.dead) fly(0.25);
  }
};
const sane = () => G.q.p.concat(G.q.v, G.q.q, G.q.w).every(isFinite) && G.units.men.every((m) => isFinite(m.x + m.y + m.z)),
  sec = +(opt.sec || 14),
  [heap, heaps] = (opt.heap || '0/1').split('/').map(Number),
  list = (only.length ? only : Object.keys(MISSIONS)).filter((m, i) => i % heaps === heap);
for (const id of list) {
  if (!MISSIONS[id]) {
    ok(id + ' is a mission', false);
    continue;
  }
  const t0 = simClock.real(),
    e0 = errors.length,
    M = MISSIONS[id];
  try {
    radio.on = list.indexOf(id) % 2 === 0; // every other one with the keyboard
    G.set.mode = radio.on ? 'angle' : 'auto';
    for (const k in G.input.keys) G.input.keys[k] = 0;
    G.input.poll();
    ui.brief(id);
    ok(id + ': the card', ui.cur === 'brief' && $('#b-name').textContent.length > 2 && $('#b-text').textContent.length > 20, ui.cur);
    $('#b-start').click();
    ok(id + ': starts', G.state === 'fly' && G.mid === id && !G.q.dead && $('#ui').hidden, [G.state, G.mid]);
    // what is shown while it flies: pause and on again half way
    path = 0;
    fly(sec / 2);
    if (G.state === 'fly') {
      G.pause();
      for (let i = 0; i < 20; i++) frame();
      ok(id + ': pause', G.state === 'pause' && ui.cur === 'pause');
      $('#p-resume').click();
    }
    fly(sec / 2);
    ok(id + ': flies', sane() && path > 12, [G.q.p, path]);
    if (G.story) {
      const S = G.story;
      // to a checkpoint further on, so that going back is not the same as starting
      if (S.failed) fly(20, () => !S.failed);
      G.camp.skip();
      fly(1);
      const at = G.story.beat.id,
        sent = G.sent;
      if (!S.failed && !G.q.dead) {
        crash();
        fly(16, () => G.sent > sent && !G.q.dead);
        ok(id + ': a drone lost, and the next one', (G.sent > sent && !G.q.dead) || !!S.failed, [G.sent, sent]);
      }
      S.failed || S.fail(Object.keys(S.def.fails || { x: 1 })[0], { at: { x: G.q.p[0], y: G.q.p[1], z: G.q.p[2] } });
      ok(id + ': MISSION FAILED', !!S.failed);
      fly(9, () => S.failed && S.failed.open);
      ok(id + ':   says why, and gives a choice', !!S.failed && S.failed.open && !$('#fail').hidden && $('#fail p').textContent.length > 5 && !/undefined/.test($('#fail').textContent) && !G.result, $('#fail') && $('#fail').textContent);
      $('#fail .go').click();
      fly(4, () => !S.failed && !G.q.dead);
      ok(id + ':   back at the checkpoint', G.state === 'fly' && G.story === S && !S.failed && !G.q.dead && S.beat.id === at && $('#fail').hidden, [G.state, S.beat.id, at]);
      fly(2);
      // the button on the menu goes to the same part
      if (G.camp.at) {
        G.toMenu();
        frame();
        const b = $('#c-go');
        b.click();
        ok(id + ': Continue on the menu', G.state === 'fly' && G.mid === id && G.story.beat.id === G.camp.mem.d.at.beat, [G.state, G.mid, b.textContent]);
        fly(1);
      }
    } else {
      const sent = G.sent;
      if (G.q.dead) fly(16, () => !G.q.dead);
      if (G.state === 'fly') {
        const s1 = G.sent;
        crash();
        ok(id + ': a drone lost', G.q.dead && !!G.lost);
        fly(16, () => G.sent > s1 && !G.q.dead);
        ok(id + ': the next one', G.sent > s1 && !G.q.dead && !G.lost, [G.sent, s1, G.state]);
      }
      fly(3);
      if (isFinite(G.left)) {
        if (M.sortie) G.end(false, 'The trench is lost.'); // The Front Line always has one more drone
        else {
          G.left = 0;
          crash();
        }
        fly(20, () => G.state === 'end' && ui.cur === 'debrief');
        ok(id + ': the end, and the report', G.state === 'end' && ui.cur === 'debrief' && !!G.result && $('#d-rows').textContent.includes('Score'), [G.state, ui.cur, sent]);
        $('#d-again').click();
        ok(id + ': fly again', G.state === 'fly' && G.mid === id && G.sent === 1 && !G.q.dead, [G.state, G.sent]);
        fly(1);
      }
    }
    G.toMenu();
    for (let i = 0; i < 5; i++) frame();
    ok(id + ': the menu, with nothing left', G.state === 'menu' && ui.cur === 'menu' && !G.story && !G.units.men.length && !G.units.vehicles.length && !G.threats.live.length, [G.state, G.units.men.length]);
  } catch (e) {
    errors.push(e.stack);
  }
  if (!ok(id + ': no errors', errors.length === e0)) console.log(errors.slice(e0, e0 + 3).join('\n'));
  console.log(`     ${id} "${M.name}" ${((simClock.real() - t0) / 1000).toFixed(1)} s`);
}
process.exit(bad ? 1 : 0);
