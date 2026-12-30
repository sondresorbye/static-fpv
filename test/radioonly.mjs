// The whole game with nothing but the sticks of a radio that has no switches: every mission from its card to the next one, and The Front
// Line flown to the end. And no words in a mission that ask for another drone. node radioonly.mjs [words] [stories] [front] (part of quick.mjs)
import { boot, errors, timers } from './sim/sim.mjs';
import { LINES, textOf } from '../src/lines.js';
const only = process.argv.slice(2),
  want = (k) => !only.length || only.includes(k);
let bad = 0;
const ok = (n, c, x = '') => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)), c),
  $ = (s) => document.querySelector(s);
await boot({ code: process.env.SIMPACK || undefined, seed: 3, deep: true });
const axes = [0, 0, -1, 0, 0, 0, 0, 0],
  stick = (r, p, t, y = 0) => ((axes[0] = r), (axes[1] = p), (axes[2] = t * 2 - 1), (axes[3] = y));
navigator.getGamepads = () => [{ id: 'EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)', index: 0, connected: true, mapping: '', timestamp: simClock.now, axes: axes.slice(), buttons: Array.from({ length: 24 }, (_, i) => ({ pressed: i === btn, value: +(i === btn) })) }];
let n = 0,
  btn = -1;
const draw = G.draw;
G.draw = function (dt) {
  if (n++ % 15 === 0) draw.call(this, dt);
};
const frame = () => {
    G.frameStep(1 / 60);
    timers.run();
  },
  run = (sec, f, by) => {
    let i = 0;
    for (; i < sec * 60 && !(f && f()); i++) by && by(), frame();
    return f ? !!f() : true;
  },
  // the two answers: from the middle, over, and back
  answer = (r, sec) => {
    stick(0, 0, 0);
    run(0.1);
    stick(r, 0, 0);
    run(sec);
    stick(0, 0, 0);
    run(0.05);
  },
  yes = () => answer(1, 0.4),
  no = () => answer(-1, 0.7);
// a real key or the mouse would be counted here
const hands = { n: 0 };
for (const k of ['keydown', 'mousedown', 'pointerdown']) addEventListener(k, (e) => /^Arrow/.test(e.code || '') || hands.n++);
G.input.poll();
G.set.mode = 'angle';
G.set.danger = 0;

// flies: towards a point, over what is in the way, and down on it at the end
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
function fly(to) {
  const q = G.q,
    p = q.p;
  if (q.dead) return stick(0, 0, 0);
  if (G.ops.launch.hold) return stick(0, 0, q.hover);
  const f = q.rotate(0, 0, -1, []),
    hd = Math.atan2(f[0], -f[2]),
    dx = to[0] - p[0],
    dz = to[2] - p[2],
    d = Math.hypot(dx, dz),
    a = Math.atan2(dx, -dz),
    e = Math.atan2(Math.sin(a - hd), Math.cos(a - hd)),
    v = Math.abs(e) > 0.6 ? 6 : 17,
    vf = q.v[0] * Math.sin(hd) - q.v[2] * Math.cos(hd),
    vs = q.v[0] * Math.cos(hd) + q.v[2] * Math.sin(hd);
  let g = -99;
  for (const s of [0, 0.5, 1, 1.5]) g = Math.max(g, G.world.height(p[0] + q.v[0] * s, p[2] + q.v[2] * s));
  const vy = d < 38 && Math.abs(e) < 0.5 ? cl(((to[1] - p[1]) / Math.max(d, 3)) * Math.max(8, vf), -14, 6) : cl((g + 15 - p[1]) * 1.5, -7, 8),
    up = Math.max(0.4, q.rotate(0, 1, 0, [])[1]);
  stick(cl(-vs * 0.12, -0.7, 0.7), cl((v - vf) * 0.12 + v * 0.026, -0.8, 0.9), q.armed ? cl(q.hover / up + (vy - q.v[1]) * 0.09, 0.07, 1) : 0, cl(e * 1.4, -0.8, 0.8));
}

if (want('words')) {
  // ---- nobody asks for another drone ----
  const ASK = /\b(use|take|pick|choose|save|switch to|change to|need|want|bring)\b[^.?!]*\b(seven-inch|five-inch|[57]"|(big|small|heavy|light|grenade|other|another|bigger|smaller) (drones?|one|ones))\b/i,
    said = Object.keys(LINES)
      .filter((k) => ASK.test(textOf([k])))
      .map((k) => k + ': ' + textOf([k]));
  ok('no line on the radio asks for another drone', !said.length, said);
  const M = [];
  for (const id in MISSIONS) {
    if (MISSIONS[id].pick) continue; // free flight: the drone is picked on its card, before the mission
    for (const t of [MISSIONS[id].brief, MISSIONS[id].info, MISSIONS[id].hint]) if (t && (ASK.test(t) || /choose with/i.test(t))) M.push(id + ': ' + t);
  }
  ok('nor any card', !M.length, M);
}

if (want('stories')) {
  const list = Object.keys(MISSIONS).filter((id) => MISSIONS[id].story);
  ok('there are stories', list.length > 7, list);
  for (const id of list) {
    const e0 = errors.length;
    hands.n = 0;
    try {
      ui.brief(id);
      run(0.2);
      yes();
      ok(id + ': yes on the card starts it', G.state === 'fly' && G.mid === id, [G.state, G.mid]);
      if (run(3, () => G.reel && G.reel.film)) {
        run(0.6);
        yes();
        ok(id + ': yes skips the clip', run(1.2, () => !G.reel.film), G.reel.film && G.reel.film.t);
      }
      const S = G.story;
      run(0.5);
      S.failed || S.fail(Object.keys(S.def.fails || { x: 1 })[0], { at: { x: G.q.p[0], y: G.q.p[1], z: G.q.p[2] } });
      run(9, () => S.failed && S.failed.open);
      ok(id + ': MISSION FAILED says how', /roll right/i.test($('#fail').textContent) && /roll left/i.test($('#fail').textContent), $('#fail').textContent);
      stick(1, 0, 0); // over since before, then back
      yes();
      ok(id + ': yes tries again', run(5, () => !S.failed && !G.q.dead) && G.state === 'fly', [G.state, !!S.failed]);
      run(1.5);
      if (G.reel.film) yes(), run(1.5);
      // between two drones, or in a clip: pause and on again
      for (let i = 0; i < 60 && !G.q.dead; i++) G.lose('crash'), run(0.1);
      run(0.1);
      no();
      if (ok(id + ': no pauses when no drone flies', G.state === 'pause' && ui.cur === 'pause', [G.state, !!G.lost, !!S.failed])) {
        run(0.3);
        yes();
        ok(id + ': yes goes on', G.state === 'fly', G.state);
      }
      S.failed && S.failed.end();
      S.failed = null;
      G.end(true, '');
      run(4, () => ui.cur === 'debrief');
      const at = G.mid,
        last = document.querySelector('#c-next').hidden; // after the last mission there is no next one: the same again
      run(0.3);
      yes();
      // the photograph of the nine comes in between. After the last mission there is no next one: yes is the same again
      if (last) ok(id + ': yes on the last report flies it again', id === 'snow' && G.state === 'fly' && G.mid === at, [G.state, ui.cur, G.mid]);
      else {
        ok(id + ': yes on the report shows the nine', ui.cur === 'nine', ui.cur);
        run(0.3);
        yes();
        ok(id + ': and yes takes the next one', (G.state === 'fly' || ui.cur === 'brief') && (G.state === 'fly' ? G.mid : ui.mid) !== at, [G.state, ui.cur, G.mid]);
      }
      ok(id + ': no key, no mouse', !hands.n, hands.n);
    } catch (e) {
      errors.push(e.stack);
    }
    if (!ok(id + ': no errors', errors.length === e0)) console.log(errors.slice(e0, e0 + 2).join('\n'));
    G.toMenu();
    run(0.1);
  }
}

if (want('front')) {
  const T = G.ops.stake.table.front,
    keep = { ...T },
    e0 = errors.length;
  hands.n = 0;
  MISSIONS.front.another();
  G.toMenu();
  ui.brief('front');
  run(0.2);
  yes();
  ok('The Front Line: yes on the card starts it', G.state === 'fly' && G.mid === 'front', [G.state, G.mid]);
  // it goes by itself before a stick is moved
  run(1);
  if (G.reel.film) yes(), ok('  the clip is skipped', run(1.2, () => !G.reel.film));
  const kinds = {},
    st = { asked: 0, said: 0, got: 0, wrong: [], pause: 0 };
  let sent = 0,
    paused = false,
    lost = null,
    job = null;
  T.lost = 1e9; // the battle itself is for stake.py: here the way through it is what counts
  const pilot = () => {
    const D = G.front;
    if (!G.q.dead && G.sent !== sent) {
      sent = G.sent;
      kinds[G.frame] = (kinds[G.frame] || 0) + 1;
      if (G.frame !== (D.heavy ? 'seven' : 'strike') && G.q.t === undefined && G.ops.launch.t < 0.05) st.wrong.push([G.frame, D.heavy]);
    }
    const m = D.req.filter((r) => r.told && r.marks().some((m) => !m.own)).sort((a, b) => (b.type === 'armour') - (a.type === 'armour') || a.t0 - b.t0)[0],
      k = m && m.marks().find((q) => !q.own);
    if (!k) return fly([20, 0, 330]);
    if (k.u) {
      const s = Math.hypot(k.u.x - G.q.p[0], k.u.z - G.q.p[2]) / 18;
      return fly([k.u.x + Math.sin(k.u.yaw) * (k.u.v || 0) * s, k.u.y + 1, k.u.z + Math.cos(k.u.yaw) * (k.u.v || 0) * s]);
    }
    let b = null,
      bd = 40;
    for (const e of G.units.men) if (e.alive && !e.own && !e.gone && Math.hypot(e.x - k.x, e.z - k.z) < bd) (b = e), (bd = Math.hypot(e.x - k.x, e.z - k.z));
    fly(b ? [b.x, b.y + 0.7, b.z] : [k.x, k.y - 2, k.z]);
  };
  const S = G.ops.support;
  let guard = 0;
  while (G.state === 'fly' && guard++ < 60 * 900) {
    if (G.front.stock.strike < 2) G.front.stock.strike = 4; // what he has earned is for stake.py too
    if (G.lost && lost !== G.lost) {
      lost = G.lost;
      job = null;
      if (S.asks) {
        st.asked++;
        run(0.4);
        const w = S.asks && S.best.id;
        if (w && !$('#h-hint').hidden && /roll right.*(overwatch|swarm|artillery)/i.test($('#h-hint').textContent)) st.said++;
        yes();
        if (w && S.wish && S.wish.id === w) st.got++;
      } else if (!paused && G.front.part > 1) {
        paused = true;
        no();
        if (G.state === 'pause') run(0.2), yes(), (st.pause = +(G.state === 'fly'));
      }
      stick(0, 0, 0);
      continue;
    }
    pilot();
    frame();
  }
  ok('  flown to the end with the sticks', G.result && G.result.win, [G.result, Math.round(G.t), G.front && G.front.part]);
  console.log(`     ${sent} drones ${JSON.stringify(kinds)}, support ${JSON.stringify(st)}, ${G.men} men, ${Math.round(G.t)} s`);
  ok('  both kinds of drone came', kinds.strike > 0 && kinds.seven > 0 && !kinds.bomber, kinds);
  ok('  the kind that fits, every time', !st.wrong.length, st.wrong);
  ok('  support called with the sticks', st.asked > 0 && st.got >= st.asked * 0.7 && st.said >= st.got, st);
  ok('  pause and on again', st.pause === 1, st);
  run(4, () => ui.cur === 'debrief');
  run(0.3);
  yes();
  ok('  and once more from the report', G.state === 'fly' && G.sent === 1, [G.state, ui.cur, G.sent]);
  Object.assign(T, keep);
  // ---- never without the one that fits ----
  run(1);
  if (G.reel.film) yes(), run(1.5);
  const D = G.front,
    heavy = (v, s) => {
      Object.defineProperty(D, 'heavy', { value: v, configurable: true });
      D.stock = { ...s };
      G.sent++;
      MISSIONS.front.sortie(G);
      return [G.frame, D.stock.strike + D.stock.seven];
    };
  ok('  armor and no heavy ones left: a light one is traded', String(heavy(true, { strike: 3, seven: 0 })) === 'seven,2');
  ok('  men and no light ones left: the other way', String(heavy(false, { strike: 0, seven: 2 })) === 'strike,1');
  delete D.heavy;
  // ---- lost, and back ----
  G.ops.stake.film = true; // the picture of it, which the tests go without
  G.ops.stake.finish('You failed to hold the trench.');
  run(12, () => $('#fail') && !$('#fail').hidden && $('#fail .bar').style.visibility !== 'hidden');
  yes();
  ok('  lost: yes tries again', run(6, () => G.state === 'fly' && !G.q.dead && $('#fail').hidden), [G.state]);
  // ---- on the ground ----
  run(1);
  if (G.reel.film) yes(), run(1.5);
  stick(0, 0, 0.5);
  run(0.4);
  G.ops.launch.hold = '';
  G.ops.launch.t = 99;
  const q = G.q,
    b = [330, G.world.height(330, 600) + 0.06, 600];
  q.reset(...b, 0);
  G.flown = 5;
  stick(0, 0, 0);
  run(3.6);
  ok('  lying still: it says how', !G.q.dead && !$('#h-hint').hidden && /new drone/.test($('#h-hint').textContent), [G.q.dead, G.lain, $('#h-hint').textContent, q.speed]);
  const s0 = G.sent;
  yes();
  ok('  and yes brings a new one', run(4, () => G.sent > s0 && !G.q.dead), [G.sent, s0, G.lain]);
  // ---- in the air it does nothing ----
  run(1.6);
  G.ops.launch.hold = '';
  G.q.reset(330, G.world.height(330, 600) + 90, 600, 0);
  G.q.armed = true;
  G.flown = 5;
  const s1 = G.sent;
  stick(0, 0, 0);
  run(0.2);
  stick(1, 0, 0);
  run(0.7);
  stick(0, 0, 0);
  run(0.1);
  stick(-1, 0, 0);
  run(0.8);
  ok('  throttle cut and a roll in the air: no pause, no new drone', G.state === 'fly' && G.sent === s1 && !G.lost, [G.state, G.sent, s1, !!G.lost]);
  // ---- a button in the air ----
  const air = () => {
      run(1.6);
      for (let i = 0; i < 300 && (G.q.dead || G.ops.launch.hold); i++) stick(0, 0, G.q.hover || 0.3), frame();
      G.q.reset(330, G.world.height(330, 600) + 90, 600, 0);
      G.q.armed = true;
    },
    press = (i) => ((btn = i), run(0.1), (btn = -1), run(0.1));
  air();
  press(5);
  ok('  a free button pauses in the air', G.state === 'pause' && ui.cur === 'pause' && !G.lost, [G.state, !!G.lost]);
  press(5);
  ok('  and the same one goes on', G.state === 'fly', G.state);
  air();
  G.input.cal = { ...G.input.cal, reset: { k: 'b', i: 5, on: 1, off: 0 } };
  run(0.1);
  press(5);
  ok('  a button with another job does not', G.state === 'fly', G.state);
  air();
  G.input.cal = { ...G.input.cal, reset: null, pause: { k: 'b', i: 7, on: 1, off: 0 } }; // a switch that stays
  run(0.1);
  press(5);
  const other = G.state;
  btn = 7;
  run(0.2);
  const on = G.state;
  btn = -1;
  run(0.2);
  ok('  the chosen switch: on is pause, off goes on, and no other button', other === 'fly' && on === 'pause' && G.state === 'fly', [other, on, G.state]);
  G.input.cal = { ...G.input.cal, pause: null };
  run(0.1);
  ok('  no key, no mouse', !hands.n, hands.n);
  if (!ok('  no errors', errors.length === e0)) console.log(errors.slice(e0, e0 + 2).join('\n'));
}
process.exit(bad ? 1 : 0);
