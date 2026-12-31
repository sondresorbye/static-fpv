// Is there a part that is won by only being there? A gap is the way in, never the deed. In every story, from every checkpoint, a pilot flies
// through the openings, goes to what is marked, and does no harm to anything: his load never goes off. He can be shot down, and gets the
// drones the part gives. If the mission goes on to the next checkpoint all the same, the part is won by passing or arriving, and that is wrong.
//   node sim/pass.mjs [missions, all without] [part=hunter] [heap=0/4] [how=hang,pass,idle] [all: also the known ones] [trace]
// idle: does nothing. hang: hangs in the air where the mark is. pass: flies past the marks, to and fro, low and close.
import { boot, errors, timers } from './sim.mjs';
// Known exceptions, by mission id: reported but not counted. None now. A mission that is being rebuilt can stand here for a while. Take it
// out when its new parts are in: a line for a part that is fine is a FAIL too.
const KNOWN = [];
const A = process.argv.slice(2),
  opt = Object.fromEntries(A.filter((a) => a.includes('=')).map((a) => a.split('='))),
  only = A.filter((a) => !a.includes('=') && !['all', 'trace'].includes(a)),
  trace = A.includes('trace'),
  HOW = (opt.how || 'hang,pass').split(','),
  [heap, heaps] = (opt.heap || '0/1').split('/').map(Number),
  LIMIT = +(opt.sec || 170), // s in one part. Those that are lost end before that
  hyp = Math.hypot;
await boot({ code: process.env.SIMPACK || undefined, seed: 1, hash: '#test' });
let bad = 0;
const ok = (n, c, x = '') => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + n, x), c);
G.set.danger = +(opt.lv || 1);
G.input.poll = () => {};
G.draw = () => {};
G.controls = function (dt) {
  this.mode = 'acro';
  this.stick = 0;
  this.rc = { r: 0, p: 0, y: 0, t: 0, mode: 'acro' };
  this.loadLive = false; // nothing goes off, whatever happens to him
  this.link.v = this.link.c = 1;
  this.ops.launch.t += dt; // the protection of a new drone runs out, as it does for everybody
};
// he flies in straight lines, and no wall stops him: the question is what the mission asks for, not whether he can fly
const W = G.world,
  U = G.units,
  own = (o, k, no) => {
    const f = o[k];
    o[k] = function (p, ...a) {
      return p === G.q.p ? no : f.call(this, p, ...a);
    };
  };
own(W, 'collide', 0);
own(W, 'tree', null);
own(U, 'close', null);
own(U, 'touch', null);
let want = [0, 0, 0];
const step = () => {
  const q = G.q;
  q.step = function (h) {
    for (let i = 0; i < 3; i++) (this.v[i] += (want[i] - this.v[i]) * Math.min(1, h * 6)), (this.p[i] += this.v[i] * h);
    const y = Math.atan2(-(this.look || want)[0], -(this.look || want)[2]);
    this.q = [Math.cos(y / 2), 0, Math.sin(y / 2), 0];
    this.om = [900, 900, 900, 900];
    this.w = [0, 0, 0];
    this.soc = 1;
  };
  if (G.ops.launch.hold) G.ops.launch.hold = '';
  q.armed = !q.dead;
  G.fly(1 / 60);
  timers.run();
};
// towards a point that may move, vt: how fast it does
const to = (p, v, vt = [0, 0, 0]) => {
  const q = G.q,
    d = p.map((a, i) => a - q.p[i]),
    l = hyp(...d) || 1,
    k = Math.min(v, l * 2.5) / l;
  want = d.map((a, i) => a * k + vt[i]);
  const g = W.height(q.p[0] + want[0] * 0.3, q.p[2] + want[2] * 0.3);
  if (q.p[1] < g + 1) want[1] = Math.max(want[1], 5);
  return l;
};
const was = new Map(); // where a thing was a step ago
const speed = (k, p) => {
  const o = was.get(k),
    v = o ? p.map((a, i) => Math.max(-30, Math.min(30, (a - o[i]) * 60))) : [0, 0, 0];
  was.set(k, p);
  return v;
};
function pilot(S, how, M) {
  const q = G.q;
  q.look = null;
  if (q.dead) return;
  if (M.sent !== G.sent) (M.sent = G.sent), (M.gap = null), (M.out = 0), (M.past = 0), (M.t = 0), (M.dir = q.rotate(0, 0, -1, []).map((a, i) => (i === 1 ? 0 : a * 9)));
  // a moment straight ahead with every drone, as it is handed over
  if ((M.t += 1 / 60) < 1.6) return void (want = M.dir);
  if (how === 'idle') return void (want = [0, 0, 0]);
  // first the openings
  const row = G.gaps.rows.find((r) => !r.done);
  if (M.out > 0) {
    // straight on for a while after the last one
    M.out -= 1 / 60;
    return void (want = M.dir);
  }
  if (row) {
    const g = row.next,
      v = speed(g, [g.x, g.y, g.z]),
      [a, u, f] = row.at(g, q.p),
      V = 11;
    if (M.gap !== g) (M.gap = g), (M.in = false);
    if (!M.in && f < -4 && hyp(a, u) < 0.6) M.in = true;
    if (f > 2) M.in = false;
    M.dir = [g.fx * V + v[0], v[1], g.fz * V + v[2]];
    if (M.in) {
      want = [M.dir[0] - g.rx * a * 4, v[1] - u * 4, M.dir[2] - g.rz * a * 4];
      if (row.list.at(-1) === g && f > -0.6) M.out = 0.7;
      return;
    }
    return void to([g.x - g.fx * 9, g.y, g.z - g.fz * 9], 17, v);
  }
  // then what is marked. Without a mark he stays where he is
  const l = S.targets(),
    m = l.find((t) => t.main) || l[0];
  if (!m) return void (want = [0, 0, 0]);
  const p = [m.x, m.y, m.z],
    v = m.u ? speed(m.u, [m.u.x, m.u.y || 0, m.u.z]) : speed(m.label || 'place', p);
  if (how === 'hang') {
    // beside it, on the side he comes from, looking at it
    const d = hyp(p[0] - q.p[0], p[2] - q.p[2]) || 1,
      // well clear of an aircraft: to fly into it is to hit it
      air = G.threats.air.h && hyp(m.x - G.threats.air.h.p[0], m.y - G.threats.air.h.p[1], m.z - G.threats.air.h.p[2]) < 2, // the red drone of The Long Wire, also when it is low
      r = air || p[1] - W.height(p[0], p[2]) > 25 ? 16 : m.u && !m.own ? 7 : 3;
    to([p[0] - ((p[0] - q.p[0]) / d) * r, p[1] + 0.5, p[2] - ((p[2] - q.p[2]) / d) * r], 17, v);
    q.look = [p[0] - q.p[0], 0, p[2] - q.p[2]];
    return;
  }
  // close past it and on, then round and back
  const d = hyp(p[0] - q.p[0], p[2] - q.p[2]);
  if (M.past > 0 && !(S.targets().length > 5)) return void (M.past -= 1 / 60);
  if (d < 5) M.past = 1.3;
  const s = M.side || (M.side = 1);
  to([p[0] - ((p[2] - q.p[2]) / (d || 1)) * 4 * s, p[1] - 0.6, p[2] + ((p[0] - q.p[0]) / (d || 1)) * 4 * s], 19, v);
  const h = hyp(want[0], want[2]);
  if (h > 0.1 && h < 19) (want[0] *= 19 / h), (want[2] *= 19 / h);
}
// what he would see and hear of it: the letters with their two tones, and the words an opening can have on its own (THROUGH n OF m)
let letters = [];
for (const [o, k] of [[G.camp, 'reached'], [G.gaps, 'show']]) {
  const f = o[k];
  o[k] = function (t, ...a) {
    if (k === 'reached' || /THROUGH|CHECKPOINT|CLEAR|DONE/i.test(t)) letters.push(k + ' ' + t);
    return f.call(this, t, ...a);
  };
}
const list = Object.keys(MISSIONS);
const jobs = [];
for (const id of list) {
  if (only.length && !only.includes(id)) continue;
  if (!only.length && KNOWN.includes(id) && !A.includes('all')) {
    if (heap === 0) console.log(`     ${id}: a known exception, not flown. See KNOWN in sim/pass.mjs`);
    continue;
  }
  G.camp.from = null;
  G.start(id);
  const D = G.story && G.story.def;
  G.toMenu();
  if (D) for (const b of D.beats) if (b.cp && (!opt.part || opt.part === b.id)) jobs.push([id, D, b]);
}
// a part that asks for nothing by design: it is quiet, nothing can be lost there, and the mission ends with it
const QUIET = ['daggry opprop', 'bro house'];
// The deed here is to save somebody: Joss runs for the trench, and whoever flies close to those who shoot at him draws their fire. That does
// no harm to them, takes a pilot who is shot at all the way, and is the point of the part. So only doing nothing and hanging still must lose it
// And the red drone of The Long Wire: to fly into it is the deed, and one who flies to and fro past it at speed does just that. A drone that is parked, or hangs near it, must not win
const DRAWN = ['daggry lytteposten', 'wire nightjar'];
// The front of the house comes down here whatever he does, and that is saved without a word (still). So it is flown on into the part after it,
// and that one must be lost
const CALM = ['blokk wall'];
for (const [i, [id, D, b]] of jobs.entries()) {
  if (i % heaps !== heap || QUIET.includes(id + ' ' + b.id)) continue;
  const at = D.beats.indexOf(b),
    next = D.beats.findIndex((e, k) => k > at + (CALM.includes(id + ' ' + b.id) ? 1 : 0) && e.cp),
    end = next < 0 ? D.beats.length : next,
    out = [];
  let won = 0;
  for (const how of DRAWN.includes(id + ' ' + b.id) ? ['idle', 'hang'] : HOW) {
    const m = { m: {} };
    D.skip && D.skip(m, b.id);
    simSeed(+(opt.seed || 7));
    was.clear();
    G.camp.mem.d.at = null;
    G.camp.from = { id, beat: b.id, m: m.m };
    G.start(id);
    letters = [];
    const S = G.story,
      M = {},
      harm = () => U.men.filter((a) => !a.alive && !a.own && a.by === 'drone').length;
    let n = 0,
      near = 999; // how close he came to the mark
    for (; n < LIMIT * 60 && !S.failed && !S.over && G.story === S && G.state === 'fly' && D.beats.indexOf(S.beat) < end && !(next < 0 && S.beat !== b && S.wait); n++) {
      pilot(S, how, M);
      step();
      if (trace && !G.q.dead) for (const e of S.targets()) if (e.main) near = Math.min(near, hyp(e.x - G.q.p[0], e.y - G.q.p[1], e.z - G.q.p[2]));
    }
    const t = (n / 60).toFixed(0),
      w = !S.failed && n < LIMIT * 60;
    won += w;
    out.push(`${how}: ${w ? 'WON' : S.failed ? 'lost (' + Object.keys(S.fails)[0] + ')' : 'goes on'} ${t} s${trace ? ` (${G.sent} drones, ${near.toFixed(0)} m)` : ''}`);
    if (trace) console.log(S.log.map((l) => l[0].toFixed(1) + ' ' + l[2]).slice(-45).join(' | '));
    // The Long Wire is being worked on elsewhere and says its own words
    if (letters.length && id !== 'wire') won++, out.push('he is told: ' + letters.join(', '));
    if (harm()) out.push('did harm: ' + harm());
    G.toMenu();
  }
  ok(`${id} ${b.id}: not won by being there`, !won, out.join(', '));
}
ok('no errors', !errors.length, errors.slice(0, 3).join('\n'));
process.exit(bad ? 1 : 0);
