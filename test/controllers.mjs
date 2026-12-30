// Controllers of all kinds, made up: what they are called, that they work at once or are measured, the thumb sticks, falling out and coming back.
// No real controller is behind this. The first part proves that a RadioMaster Pocket that is set up already is read exactly as before.
import { boot } from './sim/sim.mjs';
import { identify, wrongMode } from '../src/controllers.js';
let bad = 0;
const ok = (n, c, x = '') => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + n, c ? '' : JSON.stringify(x))),
  $ = (s) => document.querySelector(s);
const POCKET = 'EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)';
// saved by the version before, with a throttle that is not quite whole, a turned axis and switches
const SAVED = { name: 'Kalibrert', r: { i: 0, inv: false, min: -0.98, max: 0.99, mid: 0.01 }, p: { i: 1, inv: true, min: -1, max: 0.97, mid: -0.02 }, t: { i: 2, inv: false, min: -0.99, max: 0.98, mid: -0.005 }, y: { i: 3, inv: false, min: -1, max: 1, mid: 0 }, arm: { k: 'a', i: 4, on: 1, off: -1 }, load: null, reset: { k: 'b', i: 3, on: 1, off: 0 }, drop: null, reward: null, pause: { k: 'b', i: 5, on: 1, off: 0, mom: true }, pad: false, done: true },
  text = JSON.stringify(SAVED);
await boot({ seed: 1, code: process.env.SIMPACK, store: { ['frontlinje.cal.' + POCKET]: text } });
const I = G.input,
  P = { on: true, id: POCKET, map: '', axes: [0, 0, -1, 0, -1, 0, 0, 0], b: Array(24).fill(0) };
navigator.getGamepads = () => (P.on ? [{ id: P.id, index: 0, connected: true, mapping: P.map, timestamp: performance.now(), axes: P.axes.slice(), buttons: P.b.map((v) => ({ pressed: !!v, value: v })) }] : []);
const plug = (id, map = '', n = 8) => {
    P.on = false;
    I.poll();
    Object.assign(P, { on: true, id, map, axes: Array(n).fill(0), b: Array(24).fill(0) });
    I.poll();
  },
  frame = (n = 1) => {
    for (let i = 0; i < n; i++) sim.wait(1000 / 60), G.frameStep(1 / 60), ui.tick(1 / 60);
  };
// ---- the Pocket, as before: the numbers that input.js of 0.12 gave for the same sticks, worked out here with its own lines ----
const old = (c, a, b) => {
  const cl = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v),
    db = (v, d) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d)),
    ax = (c) => ((v) => ((v = cl(v >= c.mid ? (v - c.mid) / Math.max(0.05, c.max - c.mid) : (v - c.mid) / Math.max(0.05, c.mid - c.min), -1, 1)), c.inv ? -v : v))(a[c.i]),
    n = cl((a[c.t.i] - c.t.min) / Math.max(0.05, c.t.max - c.t.min), 0, 1),
    lin = c.t.inv ? 1 - n : n,
    sw = (s) => (s ? ((v) => Math.abs(v - s.on) < Math.abs(v - s.off))((s.k === 'b' ? b : a)[s.i]) : null);
  return { r: db(ax(c.r), 0.004), p: db(ax(c.p), 0.004), y: db(ax(c.y), 0.004), t: lin < 0.008 ? 0 : lin, tFull: lin, arm: sw(c.arm), load: sw(c.load), reset: sw(c.reset), drop: sw(c.drop), reward: sw(c.reward) };
};
I.poll();
let off = 0;
const same = (c) => {
  for (let i = 0; i < 4000; i++) {
    P.axes = P.axes.map((_, k) => Math.max(-1, Math.min(1, 1.1 * Math.sin(i * (0.013 + k * 0.007) + k))));
    P.b[3] = +(i % 50 > 40);
    I.poll();
    if (JSON.stringify(I.read(1 / 60)) !== JSON.stringify(old(c, P.axes, P.b))) off++;
  }
};
ok('the Pocket: the saved setup is used as it is', JSON.stringify(I.cal) === text && I.who.name === 'RadioMaster Pocket' && I.who.order, I.cal);
same(SAVED);
ok('the Pocket, set up before: 4000 stick positions read exactly as before', !off, off);
ok('and nothing is written over it', localStorage.getItem('frontlinje.cal.' + POCKET) === text);
ok('it is acro, with its own rates', ((P.axes = [1, 0, -1, 0, 1, 0, 0, 0]), G.set.mode === 'auto' && (G.start('free', 'five'), G.input.poll(), G.fly(1 / 60), G.mode === 'acro' && G.rc.r === 1)), [G.mode, G.rc]);
G.toMenu();
localStorage.removeItem('frontlinje.cal.' + POCKET);
plug(POCKET);
off = 0;
same({ r: { i: 0, min: -1, mid: 0, max: 1 }, p: { i: 1, min: -1, mid: 0, max: 1 }, t: { i: 2, min: -1, mid: 0, max: 1 }, y: { i: 3, min: -1, mid: 0, max: 1 } });
ok('the Pocket, never set up: the standard setup reads as before', !off, off);
// ---- names ----
for (const [id, std, name, kind, order] of [
  ['Radiomaster Boxer Joystick (Vendor: 1209 Product: 4f54)', 0, 'RadioMaster Boxer', 'radio', true],
  ['EdgeTX Radiomaster TX16S Joystick (Vendor: 1209 Product: 4f54)', 0, 'RadioMaster TX16S', 'radio', true],
  ['Radiomaster Zorro Joystick (Vendor: 1209 Product: 4f54)', 0, 'RadioMaster Zorro', 'radio', true],
  ['Jumper T-Pro Joystick (Vendor: 1209 Product: 4f54)', 0, 'Jumper T-Pro', 'radio', true],
  ['1209-4f54-Jumper T20 Joystick', 0, 'Jumper T20', 'radio', true],
  ['FrSky Taranis Joystick (Vendor: 0483 Product: 5710)', 0, 'FrSky radio', 'radio', true],
  ['Something New Joystick (Vendor: 1209 Product: 4f54)', 0, 'EdgeTX radio', 'radio', true],
  ['BETAFPV Joystick (Vendor: 0483 Product: 5750)', 0, 'BETAFPV radio', 'radio', false],
  ['DJI Virtual Joystick (STANDARD GAMEPAD Vendor: 2ca3 Product: 1020)', 1, 'DJI FPV Remote Controller 2', 'radio', false],
  ['Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', 1, 'Xbox controller', 'pad', true],
  ['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', 1, 'PlayStation controller', 'pad', true],
  ['Wireless Controller (Vendor: 054c Product: 09cc)', 0, 'PlayStation controller', 'pad', false],
  ['Odd Stick 3000 (Vendor: aaaa Product: 0001)', 0, 'Odd Stick 3000', 'other', false],
]) {
  const w = identify(id, !!std);
  ok('known as ' + name + ', ' + kind + (order ? ', works at once' : ', goes to the setup'), w.name === name && w.kind === kind && w.order === order, w);
}
ok('storage, serial, update mode and DJI RC 3 are told apart', /storage/.test(wrongMode(0x483, 0x5720)) && /serial/.test(wrongMode(0x483, 0x5740)) && /update/.test(wrongMode(0x483, 0xdf11)) && /RC 3/.test(wrongMode(0x2ca3, 0x1021)) && !wrongMode(0x1209, 0x4f54) && !wrongMode(0x483, 0x5710));
// ---- a gamepad ----
const PAD = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)';
plug(PAD, 'standard', 4);
P.axes = [0.06, -0.05, 0.07, 0.04];
I.hover = 0.3;
I.poll();
let c = I.read(0);
ok('a gamepad at rest: no turning, and the throttle hovers', c.r === 0 && c.p === 0 && c.y === 0 && c.t === 0.3 && c.spring, c);
P.axes = [0, 1, 0, 0];
I.poll();
ok('its throttle all the way down is off', I.read(0).t === 0);
P.axes = [1, -1, 1, -1];
I.poll();
c = I.read(0);
ok('its corners reach all the way: yaw right, throttle up, roll right, forward', Math.abs(c.t - 1) < 1e-9 && c.y === 1 && c.r === 1 && c.p === 1, c);
P.axes = [0, 0, 0.5, 0];
I.poll();
c = I.read(0);
ok('half way is softer than half', c.r > 0.1 && c.r < 0.35, c.r);
let up = true,
  last = -1;
for (let i = -100; i <= 100; i++) (P.axes = [0, -i / 100, 0, 0]), I.poll(), (up = up && I.read(0).t >= last), (last = I.read(0).t);
ok('more stick is never less throttle', up);
// hovering with nobody touching it: 6 seconds after a climb
G.set.danger = 0;
G.set.weather = 'gray';
P.axes = [0, 1, 0, 0];
G.start('free', 'five');
frame(20);
P.axes = [0, -1, 0, 0];
frame(90);
P.axes = [0, 0, 0, 0];
frame(120);
const h = G.q.p[1],
  v = G.q.v[1];
frame(360);
ok('a gamepad flies in angle, and let go it hangs: under 1.5 m/s up or down', G.mode === 'angle' && !G.q.dead && G.q.armed && Math.abs(G.q.v[1]) < 1.5, [G.mode, G.q.dead, G.q.armed, h, G.q.p[1], v, G.q.v[1]]);
// ---- it falls out and comes back ----
P.on = false;
frame(3);
ok('falls out in flight: the game stands still and says what to do', G.state === 'pause' && !$('#p-gone').hidden && /fell out/.test($('#p-gone').textContent), [G.state, $('#p-gone').textContent]);
frame(120);
ok('and waits', G.state === 'pause');
P.on = true;
frame(30);
ok('plugged in: it says so and counts down', G.state === 'pause' && /goes on in 3/.test($('#p-gone').textContent), $('#p-gone').textContent);
frame(200);
ok('and the flight goes on, with the controller', G.state === 'fly' && I.hasRadio && $('#p-gone').hidden, G.state);
G.pause();
P.on = false;
frame(3);
P.on = true;
frame(260);
ok('a pause he took himself does not end by itself', G.state === 'pause');
G.toMenu();
// ---- the guided setup ----
// w: which axis has roll, pitch, yaw, throttle, their direction and reach. rest: where the throttle is when he lets go
function setup(w, rest) {
  const put = (r, p, y, t) => {
      const v = { r, p, y, t };
      for (const k in w) P.axes[w[k][0]] = v[k] * w[k][1] + (w[k][2] || 0) + (Math.random() - 0.5) * 0.004;
    },
    go = (n, ...s) => {
      for (let i = 0; i < n; i++) put(...s), frame();
    };
  put(0, 0, 0, rest);
  frame(5);
  if (!ui.wz) (ui.cur === 'radio' || ui.go('radio'), $('#r-cal').click());
  const said = [];
  frame(2);
  for (let i = 0; i < 720 && ui.wz.step === 0; i++) {
    const a = i / 30,
      s = (v) => Math.max(-1, Math.min(1, v * 1.4));
    put(s(Math.cos(a)), s(Math.sin(a)), s(Math.cos(a)), s(Math.sin(a)));
    frame();
  }
  said.push($('#w-t').textContent);
  go(120, 0, 0, 0, rest);
  for (const s of [[0, 0, 0, 1], [0, 0, 1, rest], [0, 1, 0, rest], [1, 0, 0, rest]]) {
    if (!ui.wz) break;
    said.push($('#w-t').textContent);
    go(50, ...s);
    go(20, 0, 0, 0, rest);
  }
  for (let i = 0; ui.wz && i < 9; i++) $('#w-skip').click(), frame(3);
  put(0.5, -0.5, 1, 0);
  I.poll();
  return said;
}
const read = () => I.read(0),
  near = (a, b) => Math.abs(a - b) < 0.04;
plug('Odd Stick 3000 (Vendor: aaaa Product: 0001)', '', 6);
frame(3);
ui.show('menu');
ui.asked = false;
plug('Odd Stick 3000 (Vendor: aaaa Product: 0001)', '', 6);
frame(2);
ok('a new controller goes straight to its page', ui.cur === 'radio' && /new to the game/.test($('#r-tell').textContent), [ui.cur, $('#r-tell').textContent]);
let said = setup({ r: [4, -1], p: [0, 1], y: [5, 0.6, 0.1], t: [2, -1] }, -1);
c = read();
ok('unknown radio: axis, direction and reach are found', !ui.wz && I.cal.done && !I.cal.pad && I.cal.r.i === 4 && I.cal.p.i === 0 && I.cal.y.i === 5 && I.cal.t.i === 2 && near(c.r, 0.5) && near(c.p, -0.5) && near(c.y, 1) && near(c.t, 0.5), [said, I.cal, c]);
const kept = JSON.stringify(I.cal);
plug(POCKET);
ok('another controller has its own setup', I.cal.name === 'EdgeTX');
plug('Odd Stick 3000 (Vendor: aaaa Product: 0001)', '', 6);
ok('and the first one is remembered', JSON.stringify(I.cal) === kept);
plug('Strange Pad (Vendor: bbbb Product: 0002)', '', 6);
setup({ r: [2, 1], p: [3, -1], y: [0, 1], t: [1, -1] }, 0);
c = read();
ok('unknown gamepad: the setup finds that the throttle springs back', I.cal.done && I.cal.pad && I.cal.feel === 1 && c.spring && c.t === I.hover, [I.cal, c]);
plug(PAD, 'standard', 4);
said = setup({ r: [2, 0.9], p: [3, -0.9], y: [0, 0.9], t: [1, -0.9] }, 0);
ok('a known gamepad can be measured too, and keeps its buttons', I.cal.done && I.cal.pad && I.cal.pause.i === 8 && I.cal.drop.i === 0 && said[0] === 'Let go of both sticks', [said, I.cal]);
plug('DJI Virtual Joystick (STANDARD GAMEPAD Vendor: 2ca3 Product: 1020)', 'standard', 4);
setup({ r: [0, 0.3], p: [1, 0.3], y: [3, 0.3], t: [2, 0.3] }, -1);
c = read();
ok('a DJI controller that sends a third of the range is measured, as a radio', I.cal.done && !I.cal.pad && near(c.r, 0.5) && near(c.t, 0.5) && near(c.y, 1), [I.cal, c]);
process.exit(bad ? 1 : 0);
