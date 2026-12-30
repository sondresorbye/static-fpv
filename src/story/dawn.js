// Two parts of Daybreak: the lights in the fog, and the run along the line. The rest is in daggry.js. The script is in docs/campaign.md.
import { clamp, Geo } from '../util.js';
import { SOUNDS, play } from '../hitsound.js';
import { rr } from './stage.js';
import { hulk } from './sets.js';
import { NUM, num, tz, F, trench, cannon, flare } from './daggry.js';
const hyp = Math.hypot,
  flat = (a, b) => hyp(a.x - b[0], a.z - b[2]);

// ---- 2. lights in the fog ----
// Five pairs of lamps, and engines under two of them. Which ones changes with every try, always in the same order, and the times never change.
const EAST = [[84, 192], [86, 236], [92, 266], [89, 294], [82, 320], [74, 352]],
  WEST = [[-74, 192], [-68, 240], [-46, 270], [-42, 293], [-34, 322], [-30, 352]],
  MID = [[24, 192], [27, 250], [27, 292], [26, 326], [22, 352]],
  P = { w: [-62, 318, 0.35], e: [97, 331, -0.3], m: [30, 304, 0.1], n: [-36, 300, 0.2] },
  // men: the way of the lorry with men in it. push: the way of the empty one, and the carrier behind it
  DEAL = [
    { men: EAST, push: WEST, poles: [P.w, P.e], car: P.m },
    { men: WEST, push: EAST, poles: [P.m, P.e], car: P.w },
    { men: MID, push: EAST, poles: [P.w, P.n], car: P.e },
    { men: EAST, push: MID, poles: [P.n, P.e], car: P.w },
  ],
  FLARES = [11, 27, 43, 59], // s. The same every try
  // what stands between them. The ways of the two that drive go through the openings
  WRECKS = [
    ['lorry', -60, 297, 0.6], ['uaz', -24, 285, 0.4], ['ifv', -14, 311, 1.9], ['tank', 10, 325, 2.4], ['lorry', 46, 321, 1.1], ['ifv', 2, 268, 0.2],
    ['lorry', 50, 270, 2.8], ['uaz', 68, 312, 0.9], ['tank', 77, 291, 0.5], ['lorry', 101, 299, 1.7], ['ifv', 116, 343, 2.2], ['lorry', -76, 340, 1.3],
  ],
  AHEAD = 11.2; // m from the carrier to the truck it pushes
// two lamps on a cross of sticks, with a counterweight. They swing, and that is how you know them from far away
function poles(S, x, z, yaw) {
  const s = S.stage,
    y = s.h(x, z),
    g = new Geo().at(0, 0, 0),
    b = new Geo().at(0, 0, 0);
  for (const e of [-1, 1]) g.at(e * 1.05, 0.75, 0, 0, 0, e * 0.06).box(0, 0, 0, 0.07, 1.7, 0.07, '#5b4a36').at(e * 1.05, 0.55, -0.5, 0, -0.7).box(0, 0, 0, 0.05, 1.4, 0.05, '#5b4a36');
  g.at(0, 0, 0).box(0, 1.55, 0, 2.7, 0.07, 0.07, '#6d5a42').box(0, 0.2, -0.95, 0.5, 0.32, 0.34, '#2c2d28').box(0.6, 0.12, -0.6, 1.3, 0.03, 0.03, '#141412');
  for (const e of [-1, 1]) b.box(e * 0.85, -0.17, 0, 0.02, 0.32, 0.02, '#1b1a18').cyl(e * 0.85, -0.38, 0, 0.13, 0.12, '#3c3d36', 10, 'z').cyl(e * 0.85, -0.38, 0.07, 0.11, 0.02, '#e9e2c6', 10, 'z');
  const m = [s.mesh(g, [x, y, z, yaw]), s.mesh(b, [x, y + 1.55, z, yaw])],
    L = { x, z, y: y - 0.1, yaw, alive: true, d: { size: [2, 1.6, 0.2] }, sway: 0, lone: true };
  s.moves.push(() => {
    if (!L.alive) return true;
    L.sway = 0.2 * Math.sin(S.t * 1.9 + x) + 0.08 * Math.sin(S.t * 3.1);
    m[1].rotation.x = L.sway;
    return false;
  });
  s.prop({ name: 'Lamps', x, y: y + 1.2, z, r: 4, need: 0.4, hit: () => ((L.alive = false), m.forEach((q) => (q.visible = false)), s.dust(x, z, 8, 0.7), wrong(S)) });
  s.solid(x, y, z, 2.2, 1.6, 0.25, yaw);
  S.lamps.push(L);
  return { kind: 'poles', u: L, r: 21 };
}
// a car that burned last week, with a lantern hung in each lamp hole
function lanterns(S, x, z, yaw) {
  const v = hulk(S.stage, 'uaz', x, z, yaw, 0),
    L = { x, z, y: v.y - 0.25, yaw, alive: true, d: { size: [1.9, 1.9, 3.8] }, warm: 0.62, flick: 1, lone: true };
  S.stage.prop({ name: 'Burnt-out car', x, y: v.y + 1, z, r: 4.2, need: 0.4, hit: () => ((L.alive = false), wrong(S)) });
  S.lamps.push(L);
  return { kind: 'car', u: L, r: 20 };
}
const wrong = (S) => {
  S.wasted = (S.wasted || 0) + 1;
  S.note('wrong light');
  S.say(S.wasted > 1 ? 'db.wrong2' : 'db.wrong', { old: 4 });
};
// what gave the wrong ones away, for the card after a failure and for Odell when he tries again
const CLUES = {
  push: 'Nobody drives the empty truck. Hit the carrier behind it.',
  sway: 'Lamps on sticks sway, and make no sound. A truck bounces.',
  ear: 'Only two of the five have an engine. Listen, then look.',
};
export const clue = (S) => {
  const [a, b] = S.real || [];
  S.tell = b && b.v.alive && (!a.v.alive || S.duped) ? 'push' : S.wasted ? 'sway' : 'ear';
  return { hint: CLUES[S.tell], always: true };
};
const lo = (S, id) => id + (S.m.lost.lo ? '.o' : '.j'); // Odell has to listen if Joss is gone

// A drone still in the air from the part before is in the wrong place: the next one takes over where this part begins
export function relay(S, far, stock) {
  const G = S.G,
    l = S.launch();
  if (S.newAt === S.t || G.q.dead || G.lost || G.flown < 1 || hyp(G.q.p[0] - l.x, G.q.p[2] - l.z) < far) return;
  G.obsOn = false;
  G.vidHit = 1;
  G.spawn();
  G.left = stock - 1; // one of them is in the air
  S.note('relay');
}
// While the picture is somewhere else his own drone hangs where it was, and goes on as if nothing had happened
function hang(S, done) {
  const q = S.G.q,
    was = [[...q.p], [...q.v], [...q.q], [...q.w]];
  if (q.dead) return;
  S.stage.moves.push(() => {
    if (q.dead || done()) return true;
    [q.p, q.v, q.q, q.w].forEach((a, i) => a.forEach((_, k) => (a[k] = was[i][k])));
    return false;
  });
}
// From above the trench, three quarters of the way along the line. Used twice, the same picture: when they stand there, and when it lands.
// at(t): how far along the line to look, 0 to 1
function overlook(S, A, len, at, o = {}) {
  const w = A[A.length - 1].x - A[0].x,
    x = A[0].x + w * 0.74,
    z = front(x) + 62,
    h = (x, z) => S.G.world.height(x, z),
    done = S.shot({ len, fov: 0.74, from: [x, h(x, z) + 11, z], to: (t) => ((t = A[0].x + w * clamp(at(t), 0.16, 0.86)), [t, h(t, front(t)) + 4, front(t)]), ...o });
  hang(S, done);
  return done;
}

export const LIGHTS = {
  id: 'royken',
  name: 'lights in the fog',
  cp: true,
  drones: 4,
  set(S) {
    S.newAt = S.t; // built from nothing: a new drone comes anyway
    S.sq.fill();
    S.sky.now = { ...S.sky.now, ...F.white };
  },
  *run(S) {
    const G = S.G,
      s = S.stage,
      Q = NUM.lights;
    S.tilt = 30;
    S.fell = 0;
    S.wasted = 0;
    S.duped = false; // he spent a drone on the empty one
    G.left = num(S, Q.drones);
    S.wait = false;
    // in from the east, low, over the slope: nobody has flown here before
    S.launch = () => ({ x: 158, z: 369, yaw: 1.2, v: 15, h: 4 });
    relay(S, 60, num(S, Q.drones));
    S.marks = [];
    S.sky.to(F.white, 5);
    // the ear has to do half of it: nothing else is loud
    S.snd.music('hush');
    S.snd.ambience({ muffle: 0.25, wind: 0.2, birds: 0 });
    S.goal('');
    const deal = DEAL[S.tries % DEAL.length],
      MEN = deal.men,
      PUSH = deal.push;
    S.lit = 0;
    WRECKS.forEach(([t, x, z, a], i) => hulk(s, t, x, z, a, i % 5 === 1 ? 0.35 : 0));
    const L = [poles(S, ...deal.poles[0]), lanterns(S, ...deal.car), poles(S, ...deal.poles[1])],
      // somebody lies beside the lamps and waits for whoever comes to look
      n = S.U.vehicle('nest', 103, 319, 1.0);
    n.d = { ...n.d };
    n.crew = S.U.man(103 - Math.sin(1) * 0.5, 319 - Math.cos(1) * 0.5, { nest: n });
    const watch = [[-67, 326], [-52, 311], [44, 330]].map(([x, z]) => guard(S, x, z, 0.9, () => reach()));
    // One of them gets behind something when his magazine is empty, see wits.js. The one to the right stays: he is what makes the men hard to take
    for (const a of watch) a.m.keen = 0.5; // they stand and listen in the fog
    Object.assign(watch[1], { wary: 11, after: 1, far: () => reach() });
    // in the dark they see him late. Under a flare they all do, and then only something solid helps
    const reach = () => num(S, S.lit > 0 ? Q.lit : Q.gun);
    s.moves.push(() => {
      n.d.range = reach();
      if (S.real) S.real[1].v.d.range = reach();
      for (const r of S.real || []) for (const a of r.men) if (a.on) a.on.reach = reach();
      return S.beat.id !== 'royken';
    });
    // ---- the two that are real
    const R = [];
    const ride = (v, k, high) => {
      const a = s.man(v.x, v.z, {});
      if (high) a.ride(v, k % 2 ? 0.7 : -0.7, 1.62, -0.4 - ((k / 2) | 0) * 1.1, k < 2 ? 'aim' : 'kneel');
      else a.ride(v, k % 2 ? 0.62 : -0.62, 1.24, -0.2 - ((k / 2) | 0) * 1.35, k > 3 ? 'aim' : 'sit', k > 3 ? 0 : k % 2 ? -1.57 : 1.57);
      S.foes.push(a);
      return a;
    };
    const go = (v, pts, T, name) => {
        const d = s.drive(v, pts, { sp: 0, acc: 0.8, dec: 2, bounce: 1.1, loose: true });
        d.want = d.len / T;
        d.wary = name === 'men' ? 0.8 : 0;
        const r = { v, d, name, men: [] };
        R.push(r);
        return r;
      },
      a = go(S.U.vehicle('lorry', ...MEN[0], 0), MEN, num(S, Q.men), 'men'),
      b = go(S.U.vehicle('ifv', ...PUSH[0], 0), PUSH, num(S, Q.push), 'dark');
    for (let k = 0; k < 6; k++) a.men.push(ride(a.v, k));
    for (let k = 0; k < 5; k++) b.men.push(ride(b.v, k, true));
    S.lamps.push(a.v);
    b.v.dark = true;
    b.v.d = { ...b.v.d };
    a.v.loud = b.v.loud = 2.2;
    a.v.jolt = 1; // its lamps jump with the ground. Those of the empty one only slide along
    // nobody at the wheel: it goes where the carrier behind it pushes it
    const e = S.U.vehicle('lorry', ...PUSH[0], 0),
      ed = s.drive(e, PUSH, { sp: 0, bounce: 1.3, loose: true, acc: 9, dec: 9 }),
      g = new Geo().at(0, 0, 0).box(0, 0.8, -5.2, 0.16, 0.16, 3.4, '#3a3a34').box(0, 0.8, -4, 1.7, 0.14, 0.14, '#3a3a34');
    ed.at = AHEAD;
    ed.want = () => (b.v.alive ? clamp(b.d.sp + (b.d.at + AHEAD - ed.at) * 2, 0, 9) : 0);
    ed.move(0);
    s.mesh(g, [0, 0, 0], { to: e.o });
    e.off = true; // no engine to hear
    S.lamps.push(e);
    S.lights = L.concat({ kind: 'men', u: a.v, r: 25, real: a }, { kind: 'empty', u: e, r: 22 });
    const dark = { kind: 'dark', u: b.v, r: 20, real: b };
    S.real = R;

    // ---- what he has seen so far
    const seen = (l) => {
      const p = G.q.p,
        c = G.cam.matrixWorld.elements,
        dx = l.u.x - p[0],
        dy = l.u.y + 1.2 - p[1],
        dz = l.u.z - p[2],
        d = hyp(dx, dy, dz);
      return !G.q.dead && d < l.r && (-c[8] * dx - c[9] * dy - c[10] * dz) / d > 0.72 && G.world.sees(p[0], p[1], p[2], l.u.x, l.u.y + 2.6, l.u.z);
    };
    const know = (l) => {
      l.known = true;
      S.note('found ' + l.kind);
      play(G.snd, 'found');
      if (l.kind === 'poles') S.say(S.stick ? 'db.poles2' : 'db.poles', { old: 3 }), (S.stick = 1);
      if (l.kind === 'car') S.say('db.lanterns', { old: 3 });
      if (l.kind === 'men') S.say('db.men', { old: 3 });
      if (l.kind === 'empty' && b.v.alive && !dark.known) {
        S.say('db.nobody', { old: 3 });
        // the ear says it, but not at once: first he may find it himself
        S.go(
          (function* () {
            yield [() => dark.known, 3.4];
            if (!dark.known && b.v.alive) S.say(lo(S, 'db.behindit'), { old: 5 }), (dark.told = true);
          })(),
        );
      }
      if (l.kind === 'dark') S.say('db.pushing', { now: 1 });
    };
    S.stick = 0;
    S.mark(
      // where to look, until he is there. Then nothing but what he has found out himself
      () => near(G, [...S.lights, dark].filter((l) => l.real && l.known && l.u.alive), (l) => ({ u: l.u, label: l.kind === 'men' ? 'Troops' : 'Carrier' })) || (!G.q.dead && flat({ x: 20, z: 302 }, G.q.p) > 92 && { x: 20, y: s.h(20, 302) + 2, z: 302, r: 60, label: 'The lights' }),
      ...[...S.lights, dark].map((l) => () => l.real && l.known && l.u.alive && { u: l.u, side: 1, kind: 'goal' }),
    );
    S.go(
      (function* () {
        while (true) {
          yield 0.12;
          for (const l of [...S.lights, dark]) if (!l.known && l.u.alive && seen(l) && (l.n = (l.n || 0) + 1) > 4) know(l);
        }
      })(),
    );
    // men who are thrown off a burning lorry have had enough
    S.go(
      (function* () {
        while (true) {
          yield 0.3;
          for (const r of R)
            if (!r.v.alive && !r.out) {
              r.out = true;
              if (R.every((q) => !q.v.alive) && G.left < 1) G.left = 1; // the last drone took the last one: that is a win
              S.note('real one gone');
              for (const m of r.men) if (m.alive) m.off().wait(rr(1, 3), 'prone').go(m.m.x + rr(-8, 8), m.m.z - 70, 5).gone();
              S.say(R.some((q) => q.v.alive) ? lo(S, 'db.oneleft') : lo(S, 'db.noengine'), { gap: 0.6 });
            }
          // the empty truck is out of the way: the carrier goes round what is left of it
          if (!e.alive && b.v.alive && !b.round) {
            b.round = S.duped = true;
            if (!dark.known) S.say('db.stillruns', { old: 5 });
            const x = b.v.x,
              z = b.v.z;
            b.d.route([[x + 6, z + 9], [x + 6, z + 20], ...PUSH.filter((p) => p[1] > z + 30), ...(z > 318 ? [[x + 8, z + 34]] : [])]);
            S.snd.creak(x, 2, z);
          }
        }
      })(),
    );
    // how near the wire the nearest engine is. That is all the ear can tell
    const left = (r) => (r.v.alive ? Math.max(0, r.d.len - r.d.at) : 1e9),
      next = () => R.slice().sort((p, q) => left(p) - left(q))[0];
    S.G.obj = [['Find the two that are real', () => (left(next()) < 1e8 ? Math.ceil(left(next()) / 5) * 5 + ' m from the wire' : '')]];
    const t0 = S.t;
    yield 0.5;
    S.say(lo(S, 'db.five'));
    if (!S.tries) S.say('db.three');
    else if (S.tell) S.say('db.tell.' + S.tell, { old: 6 });
    S.go(
      (function* () {
        for (const at of FLARES) {
          yield () => S.t - t0 > at;
          if (!R.some((r) => r.v.alive)) return;
          // heard first, then one and a half second to get down behind something
          flare(S, 22, 296, { life: 6 });
          S.say(at === FLARES[0] ? 'db.flare1' : 'db.flare2', { now: 1 });
          yield 1.8;
          S.lit = 1;
          yield 4.6;
          S.lit = 0;
        }
      })(),
    );
    while (R.some((r) => r.v.alive)) {
      yield 0.1;
      const r = next(),
        d = left(r);
      if (d < 42 && !r.warned) {
        r.warned = true;
        S.say(lo(S, r.v.x > 50 ? 'db.nearright' : r.v.x < 0 ? 'db.nearleft' : 'db.nearmid'), { old: 4 });
      }
      if (d < 0.6) {
        const v = r.v,
          y = G.world.height(v.x + 2, v.z + 15);
        return void S.fail('lights', {
          at: [v.x, v.y, v.z],
          ...clue(S),
          hit: 1.7,
          cam: { on: [v.x + 2, y, v.z + 15], offset: [0, 1.1, 0], look: () => [v.x, v.y + 1.3, v.z], shake: 0.03, fov: 0.66 },
          bang: () => (s.flash(v.x + 1, v.y + 2, v.z + 9, 3), G.fx.blast(v.x + 3, y + 0.3, v.z + 11, 1)),
        });
      }
    }
    S.goal('');
    S.marks = [];
    yield 1;
    yield S.said;
    yield 0.6;
    return 'krateret';
  },
};
const near = (G, l, f) => {
  const p = G.q.p,
    b = l.sort((q, r) => flat(q.u, p) - flat(r.u, p))[0];
  return b ? f(b) : null;
};
// a man who lies still until a drone comes near
function guard(S, x, z, yaw, reach = 46) {
  const a = S.stage.man(x, z, { yaw });
  a.idle = (dt, dr) => a.air(dt, dr, typeof reach === 'function' ? reach() : reach) || (a.m.pose = a.m.s = 'kneel');
  S.foes.push(a);
  return a;
}
// a small sound for "now you know"
SOUNDS.found ||= (X, o, t) => {
  for (const [w, f] of [[0, 980], [0.07, 1310]]) {
    const a = X.createOscillator(),
      g = X.createGain();
    a.type = 'triangle';
    a.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + w);
    g.gain.exponentialRampToValueAtTime(0.4, t + w + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0006, t + w + 0.1);
    a.connect(g).connect(o);
    a.start(t + w);
    a.stop(t + w + 0.12);
  }
};
// measured: a shutter, hard and dry. k: how far along the line, the tone climbs with it
SOUNDS.fix ||= (X, o, t, k = 0) => {
  const a = X.createOscillator(),
    g = X.createGain();
  a.type = 'square';
  a.frequency.setValueAtTime(900 + 900 * k, t);
  a.frequency.setValueAtTime(1350 + 1350 * k, t + 0.035);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.32, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0006, t + 0.13);
  a.connect(g).connect(o);
  a.start(t);
  a.stop(t + 0.15);
};
SOUNDS.nofix ||= (X, o, t) => {
  const a = X.createOscillator(),
    g = X.createGain();
  a.type = 'sawtooth';
  a.frequency.setValueAtTime(190, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.25, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0006, t + 0.16);
  a.connect(g).connect(o);
  a.start(t);
  a.stop(t + 0.18);
};

// ---- 4. the line ----
// They stand in a long bend, front row and back row. Straight down the middle passes too few of them
const BEND = [0, 9, 14, 11, 2, -8, -13, -11, -2, 8, 13, 12, 3, -7],
  STEP = 26,
  WHO = ['lorry', 'tank', 'truck', 'ifv', 'lorry', 'tank', 'lorry', 'ifv', 'truck', 'tank', 'lorry', 'ifv', 'truck', 'tank'],
  front = (x) => tz(x) - 94;

// where number i of the line stands, and what it is
export function place(S, i) {
  const N = S.need,
    x = 10 - (STEP * (N - 1)) / 2 + i * STEP;
  return { x, z: front(x) + BEND[i], type: i === Math.round(N * 0.36) || i === Math.round(N * 0.7) ? 'lorry' : WHO[i] };
}
export const LINE = {
  id: 'lettingen',
  name: 'the line',
  cp: true,
  still: true,
  drones: 3,
  set(S) {
    S.newAt = S.t; // built from nothing: a new drone comes anyway
    S.sq.fill();
    S.sky.now = { ...S.sky.now, ...F.glow };
    S.cease = true;
    S.snd.ambience({ birds: 1, wind: 0.12 });
  },
  *run(S) {
    const G = S.G,
      s = S.stage,
      Q = NUM.run,
      N = S.need,
      X0 = 10 - (STEP * (N - 1)) / 2,
      need = Math.ceil(N * num(S, Q.need)),
      first = !S.tries;
    // he hangs still when they appear, and must see the ground. The camera comes up when it is time to fly
    S.tilt = first ? 3 : 30;
    S.fell = 0;
    G.left = num(S, Q.drones);
    G.ops.support.stock.arty = 0;
    S.marks = [];
    S.goal(first ? 'Hang still and listen' : '');
    S.cease = true;
    S.hush = true;
    let awake = !first;
    // from the west end, along it, with the sun ahead
    S.launch = () => ({ x: X0 - 74, z: front(X0 - 74) + 2, yaw: -Math.PI / 2, v: awake ? 18 : 3, h: awake ? 4 : 5 });
    if (first) relay(S, 20, num(S, Q.drones));
    awake = false;
    s.moves.push(() => {
      if (!awake) G.threats.quiet = G.threats.t + 0.5; // they have not seen anything yet either
      return awake;
    });
    // those who are left from before are called back, and gone in the fog
    for (const a of S.foes.filter((a) => a.alive)) a.stop().go(a.m.x, a.m.z - 45, 5).gone(), (a.idle = null);
    if (first) yield* silence(S);
    // ---- the line
    const A = (S.line = []),
      GUN = (S.gunAt = [Math.round(N * 0.36), Math.round(N * 0.7)]);
    for (let i = 0; i < N; i++) {
      const x = X0 + i * STEP,
        v = S.U.vehicle(GUN.includes(i) ? 'lorry' : WHO[i], x, front(x) + BEND[i], 0);
      v.off = true;
      v.d = { ...v.d, range: num(S, Q.guns) * (v.type === 'tank' ? 1.15 : 1) };
      v.i = i;
      A.push(v);
    }
    // Two who do not lie down. The first stands behind the cab and has everything in front of the lorry, the second has everything behind his.
    // So he has to change side, between two of them, in the middle of the run
    S.gunners = GUN.map((i, k) => {
      const v = A[i],
        a = s.man(v.x, v.z, {}),
        air = a.air.bind(a),
        side = k ? -1 : 1;
      a.ride(v, 0.2, 1.95, k ? -2.4 : 0.6, 'aim', k ? Math.PI : 0);
      a.on.reach = num(S, Q.gunner);
      a.m.keen = 0.87;
      a.air = (dt, dr) => awake && (dr.p[2] - v.z) * side > 0.4 && air(dt, dr, num(S, Q.gunner));
      S.foes.push(a);
      return { i, side, v, a };
    });
    const men = [];
    for (let i = 0; i < 20; i++) {
      const x = X0 + 11 + (i / 19) * STEP * (N - 1.2) + rr(-3, 3),
        a = s.man(x, front(x) + BEND[clamp(Math.round((x - X0) / STEP), 0, N - 1)] * -0.5 + rr(-4, 4), { yaw: 0 });
      a.rest = 'idle';
      a.m.keen = 0.87; // so many of them that they cannot also be quick
      men.push(a);
      S.foes.push(a);
    }
    S.see = 190;
    if (first) {
      S.sky.to(F.lift, 2.6);
      yield 0.5;
      overlook(S, A, 3.9, (t) => (t - 1.1) / 2.6);
      S.snd.swell(1.4, 41);
      yield 1.3;
      S.snd.ambience({ birds: 0 });
      S.note('the line');
    } else {
      S.sky.now = { ...S.sky.now, ...F.lift, d: 0.006 };
      S.sky.to(F.lift, 3);
      yield 0.35;
    }
    // all of them at once, from one end to the other
    S.lamps.push(...A);
    S.snd.music('rise');
    for (const v of A) {
      (v.off = false), (v.rev = 0.9);
      G.fx.emit(v.x, v.y + 1.8, v.z - 3, 0, 2, -1, 0.6, 3, 2.4, [0.05, 0.05, 0.05], [0.2, 0.19, 0.18], 0.6, { drag: 1 });
      if (first) yield 0.12;
    }
    if (first) {
      S.say('db.count.n' + S.need, { now: 1 });
      yield () => !S.view;
      S.say('db.battery1');
      S.say('db.along');
    } else S.say('db.along2', { old: 3 });
    S.hush = false;
    S.cease = false;
    awake = true;
    s.moves.push((dt = 1 / 60) => (S.tilt = Math.min(30, S.tilt + dt * 14)) >= 30);
    // they roll. Not fast: the line has to stay a line
    for (const v of A) {
      v.rev = 0.1;
      s.drive(v, [[v.x, v.z], [v.x, v.z + 30], [v.x, v.z + 74]], { sp: 0, want: num(S, Q.creep), acc: 0.6, bounce: 0.5, dirt: [0.2, 0.15, 0.1] });
      if (/tank|ifv/.test(v.type)) S.go(cannon(S, v));
    }
    for (const a of men)
      a.idle = (dt, dr) => {
        if (a.T.down > 0) return (a.T.down -= dt), void (a.m.pose = a.m.s = 'prone');
        // it comes straight at him, fast and low: he throws himself down. High or slow, and he stands and shoots
        const p = G.q.p;
        if (!G.q.dead && G.q.speed > num(S, Q.slow) && under(p) && hyp(p[0] - a.m.x, p[2] - a.m.z) < num(S, Q.duck)) return void (a.T.down = 2.6);
        if (a.air(dt, dr, num(S, Q.men))) return;
        a.walk(a.m.x, a.m.z + 9, num(S, Q.creep), dt, 'sneak');
      };
    // ---- the run
    const T = num(S, Q.clock),
      t0 = S.t,
      left = () => Math.max(0, T - (S.t - t0)),
      side = {}; // which side of each of them the drone was on a moment ago
    let warned = -1;
    let run = null, // the one that is going on: {got, last, dir}
      best = new Set(),
      fire = false,
      told = -9;
    S.runs = 0;
    // lower than their roofs: they have each other in the way
    const under = (p) => p[1] - s.h(p[0], p[2]) < num(S, Q.high);
    s.moves.push(() => {
      const k = under(G.q.p) ? 0.35 : 1;
      for (const v of A) v.d.range = num(S, Q.guns) * (v.type === 'tank' ? 1.15 : 1) * k;
      return fire;
    });
    const has = () => (run ? run.got : best),
      end = () => {
        const n = run.got.size;
        S.note('run ' + n);
        S.runs++;
        if (n > best.size) best = run.got;
        run = null;
        warned = -1;
        if (best.size === A.length) return void (fire = true);
        if (n >= need) S.say('db.markit', { now: 1 });
        else if (n > 1) S.say('db.notenough', { now: 1 });
      };
    G.obj = [
      [{ toString: () => (best.size < need ? 'Measure the line in one run' : 'Hit one of them. The battery fires on your smoke') }, () => `${has().size} of ${N}<br>${has().size < need ? need + ' are enough to fire' : best.size < need ? 'Enough. More is better' : ''}`],
      ['The battery moves in', () => left().toFixed(0) + ' s'],
    ];
    S.mark(
      () => {
        const p = G.q.p;
        if (best.size >= need && !run) return { u: A.filter((v) => v.alive).sort((a, b) => hyp(a.x - p[0], a.z - p[2]) - hyp(b.x - p[0], b.z - p[2]))[0], kind: 'goal', label: 'Mark it' };
        const
          d = run ? run.dir : p[0] < 10 ? 1 : -1,
          l = A.filter((v) => !has().has(v.i) && (v.x - p[0]) * d > 0).sort((a, b) => (a.x - b.x) * d)[0];
        return l && { u: l, kind: 'goal' };
      },
      ...A.map((v) => () => v.alive && (!run || !run.got.has(v.i)) && { u: v, side: 1, kind: 'goal' }),
    );
    const say = (id) => S.t - told > 1.1 && ((told = S.t), S.say(id, { now: 1, stay: 0.7, gap: 0 }));
    while (!fire) {
      yield 0;
      const q = G.q,
        p = q.p;
      if (q.dead) {
        for (const k in side) delete side[k];
        // He went into one of them. With enough measured, now or in an earlier run, that smoke is what the battery fires on
        const L = G.lost,
          got = run && run.got.size > best.size ? run.got : best,
          v = L && L.boom && L.why !== 'shot' && got.size >= need && A.find((v) => hyp(v.x - L.p[0], v.z - L.p[2]) < 6.5);
        if (v) {
          best = got;
          run = null;
          fire = true;
          S.note('smoke on ' + v.i);
          s.burn(v.x, v.z, 1.6, 0, 1e9, 12);
        }
        if (run) {
          if (run.got.size > 1) S.note('run lost ' + run.got.size), S.say('db.lostrun', { old: 4 });
          run = null;
        }
      } else {
        // the two that do not lie down, said in time to change side
        for (const g of S.gunners) {
          const e = (g.v.x - p[0]) * (run ? run.dir : 1);
          if (g.a.alive && run && warned !== g.i && e > 12 && e < 48) (warned = g.i), S.say(g.side > 0 ? 'db.gunfront' : 'db.gunback', { now: 1, stay: 0.9, gap: 0 });
        }
        for (const v of A) {
          const e = p[0] - v.x,
            was = side[v.i];
          side[v.i] = e;
          if (was === undefined || was * e > 0 || Math.abs(e - was) > 5) continue;
          // abeam of it, now
          const d = Math.abs(p[2] - v.z),
            h = p[1] - v.y,
            sp = q.speed;
          if (d > 34) continue;
          const dir = e > 0 ? 1 : -1;
          if (run && run.dir !== dir) end();
          run ||= { got: new Set(), dir };
          run.last = S.t;
          const why = !v.alive ? '' : h > num(S, Q.high) ? 'db.high' : d > num(S, Q.wide) ? 'db.wide' : sp < num(S, Q.slow) ? 'db.slow' : 'ok';
          if (why === 'ok') {
            if (run.got.has(v.i)) continue;
            run.got.add(v.i);
            S.note('fix ' + v.i);
            play(G.snd, 'fix', run.got.size / A.length);
            s.flash(v.x, v.y + 3.2, v.z, 0.5);
            S.say('db.m.n' + run.got.size, { now: 1, stay: 0.45, gap: 0 });
          } else if (why) {
            S.note('no fix ' + v.i + ' ' + why.slice(3) + ' ' + d.toFixed(1) + ' ' + h.toFixed(1));
            play(G.snd, 'nofix');
            say(why);
          }
        }
        if (run && (run.got.size === A.length || S.t - run.last > 2.6 || p[2] > tz(p[0]) - 34)) end();
      }
      if (left() <= 0 && !fire) {
        if (run) end();
        const v = A.filter((v) => v.alive && /tank|ifv/.test(v.type)).sort((a, b) => Math.abs(a.x - 14) - Math.abs(b.x - 14))[0] || A[0];
        return void S.fail(best.size >= need ? 'smoke' : 'short', trench(S, v));
      }
    }
    if (G.left < 1) G.left = 1; // a part that is won is not lost to an empty bench
    yield* barrage(S, A, best);
    S.m.left = A.filter((v) => v.alive).length;
    S.goal('');
    S.marks = [];
    for (const a of S.foes) if (a.alive) a.stop().wait(rr(0.5, 2.5), 'prone').go(a.m.x, a.m.z - 90, 5).gone(), (a.idle = null);
    yield 2;
    S.say('db.nothing');
    yield S.said;
    yield 0.8;
    return 'siste';
  },
};
// The shooting stops. He is out at the west end when the fog goes, and sees all of them from the side
function* silence(S) {
  const G = S.G;
  S.snd.music('hush');
  S.sky.to(F.glow, 6);
  S.snd.ambience({ wind: 0.12, birds: 0 });
  yield 0.8;
  S.snd.ambience({ birds: 0.8 });
  S.note('bird');
  S.say('db.stop');
  S.say('db.listen', { gap: 0.5 });
  yield [S.said, 4];
  yield 0.3;
}
// The salvo walks down the line, from the end he began at, on those she has measured
function* barrage(S, A, best) {
  const G = S.G;
  S.goal('');
  S.marks = [];
  S.note('salvo ' + best.size);
  S.say('db.heads', { now: 1 });
  S.snd.music('hush');
  for (const q of S.sq.men) q.sup = 8;
  // they have looked up and heard it. Nobody has time for a drone now
  const calm = S.t + 9;
  S.stage.moves.push(() => ((G.threats.quiet = G.threats.t + 0.4), S.t > calm));
  yield 2.6;
  for (let i = 0; i < 5; i++) S.snd.tone(A[0].x + i * 60, 60, front(0) - 40, 1500 - i * 130, 380, 1.5, 0.5, 'sine', 0, 160);
  yield 0.7;
  const roll = A.reduce((t, v) => t + (best.has(v.i) ? 0.22 : 0.08), 0);
  overlook(S, A, 0.55 + roll + 1.1, (t) => (t - 0.55) / roll, { shake: 0.1 });
  yield 0.55;
  for (const v of A) {
    const hit = best.has(v.i),
      n = hit ? 3 : 1;
    for (let k = 0; k < n; k++) {
      const on = hit && k === 1,
        x = v.x + (on ? rr(-1, 1) : rr(-13, 13)),
        z = v.z + (on ? rr(-1, 1) : hit ? rr(-11, 8) : rr(-34, -20)),
        e = [x, G.world.height(x, z) + 0.4, z],
        r = S.U.blast(e, [0, -1, 0], null, hit ? 2.3 : 1.4);
      if (on && v.alive && v.damage(1e3, e)) r.kills.push(v);
      G.ops.tally(r, e, 'arty');
      S.stage.dust(x, z, 6, 1.6, [0.3, 0.25, 0.19]);
      if (on) S.stage.fireball(x, e[1] + 1, z, 1.2);
      yield 0.06;
    }
  }
  yield 1.3;
  S.sky.to({ d: 0.0065, murk: 150 }, 4);
  S.see = 120;
  // those she did not get shoot back
  if (A.filter((v) => v.alive).length > 2 && S.sq.fit.length > 3) {
    const l = S.sq.fit.filter((q) => !/eik|siv/.test(q.id));
    if (l.length) S.sq.hit(l[(l.length / 2) | 0].id);
  }
}
