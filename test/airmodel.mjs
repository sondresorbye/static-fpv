// The enemy's aircraft against what such machines do for real, and against the pilot's own drone. node airmodel.mjs. Exit code 1 if
// something is outside its bounds. The bounds are rules of thumb for model aircraft of this size, not a log from one of them.
import { WingModel, RotorModel, WINGS } from '../src/airmodel.js';
const D = 1 / 60;
let bad = 0;
const row = (n, v, lo, hi, u = '') => {
  const ok = v >= lo && v <= hi;
  bad += !ok;
  console.log((ok ? 'OK   ' : 'FAIL ') + n.padEnd(46), v.toFixed(1).padStart(7), u.padEnd(6), `(${lo} to ${hi})`);
};
const fly = (m, s, o, cb) => {
  for (let i = 0; i < s * 60; i++) {
    m.step(D, typeof o === 'function' ? o(m) : o);
    cb && cb(m, i * D);
  }
  return m;
};
for (const [id, B] of [
  ['scout', { v: 19, stall: [9, 12], top: [23, 27], turn: [20, 32], round: [6, 11], roll: [0.4, 1.1], up: [3, 6.5], sink: [-0.5, 6] }],
  ['big', { v: 22, stall: [11, 15], top: [25, 32], turn: [70, 120], round: [18, 34], roll: [1, 2.4], up: [2, 5], sink: [-0.5, 9] }],
]) {
  const f = WINGS[id],
    mk = (v = B.v) => new WingModel(id, 0, 500, 0, 0, v);
  console.log(`\n${id}, ${f.mass} kg, ${f.span} m`);
  row('stall speed', mk().stall(), ...B.stall, 'm/s');
  row('level top speed', fly(mk(), 30, { yaw: 0, climb: 0, v: 60 }).V, ...B.top, 'm/s');
  // a full turn at cruise
  let m = fly(mk(), 4, { yaw: 0, climb: 0, v: B.v }),
    x0 = 1e9,
    x1 = -1e9,
    t = 0,
    a = 0,
    y0 = m.p[1];
  let old = m.yaw;
  while (a < 6.283 && t < 60) {
    m.step(D, { yaw: m.yaw + 1.5, climb: 0, v: B.v });
    a += Math.atan2(Math.sin(m.yaw - old), Math.cos(m.yaw - old));
    old = m.yaw;
    t += D;
    if (a > 1) (x0 = Math.min(x0, m.p[0])), (x1 = Math.max(x1, m.p[0]));
  }
  row('radius of a hard turn', (x1 - x0) / 2, ...B.turn, 'm');
  row('  a whole turn takes', t, ...B.round, 's');
  row('  height lost in it', y0 - m.p[1], -3, 12, 'm');
  row('  speed lost in it', B.v - m.V, ...B.sink, 'm/s');
  m = fly(mk(), 3, { yaw: 0, climb: 0, v: B.v });
  t = 0;
  while (m.bank < 0.7 * f.bank && t < 9) m.step(D, { yaw: 3, climb: 0, v: B.v }), (t += D);
  row('time to roll into a turn', t, ...B.roll, 's');
  m = mk();
  fly(m, 20, (m) => ({ yaw: 0, climb: (m.V - 1.4 * m.stall()) * 0.12, v: 60 }));
  row('climbs at full power', (m.p[1] - 500) / 20, ...B.up, 'm/s');
  // heading may never jump: the most it turns in one step
  m = mk(24);
  let most = 0;
  old = m.yaw;
  fly(m, 20, (m) => ({ yaw: Math.floor(m.p[2] / 40) % 2 ? 2 : -2, climb: 0, v: 24 }), (m) => ((most = Math.max(most, Math.abs(Math.atan2(Math.sin(m.yaw - old), Math.cos(m.yaw - old))) / D)), (old = m.yaw)));
  row('fastest change of heading', (most * 180) / Math.PI, 15, 110, 'deg/s');
}
console.log('\neye, observer quadcopter');
const e = new RotorModel('eye', 0, 100, 0, 0);
let t2 = 0;
while (Math.hypot(e.v[0], e.v[2]) < 10 && t2 < 9) e.step(D, [30, 0, 0], 0), (t2 += D);
row('0 to 10 m/s', t2, 1.4, 3, 's');
fly({ step: () => e.step(D, [30, 0, 0], 0) }, 8, {});
row('top speed', e.v[0], 15, 18, 'm/s');
t2 = 0;
const x = e.p[0];
while (Math.abs(e.v[0]) > 0.5 && t2 < 9) e.step(D, [0, 0, 0], 0), (t2 += D);
row('stops from top speed in', e.p[0] - x, 10, 32, 'm');
process.exitCode = bad ? 1 : 0;
