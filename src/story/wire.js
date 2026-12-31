// The Long Wire. Day thirteen, two o'clock. A jammer has taken every radio and every drone. Bram has one that is steered through a glass fiber.
// 1 blind: an ordinary drone, a frame, and two trucks behind it that have to be hit on the line and the speed one has left. 2 wire: the first flight on the fiber, to the generator that
// holds the gate. 3 inside: one line through ten openings and up to the small jammer, while two men follow the old fiber to the reel. 4 nightjar: a red drone that cuts fibers, and has to be rammed. 5 smoke: nothing to see but an
// old thread of glass, and that shows the way. 6 big: the jammer in the trees. Then it is quiet.
// The fiber is in fibre.js, the place in wiresite.js, the numbers and the clips in wireplan.js, the rival in wirerival.js, what is said in lines.js (lw.).
// While the big jammer is on the air only Bram is heard: he sits beside the pilot. Everybody else is on the radio.
import { site, PATH, LAMPS, GATES, GATE, RACK } from './wiresite.js';
import { jammer, wreck as torn, smoker, generator, Leaf, mast, flight, Hum, Demo } from './wirekit.js';
import { NUM, CLIPS, at, FIRST, SECOND, FAR, EDGE, YARD, GLADE, GEN, TRACK, BARN, FENCE, HOUSE, WAY, BIG, rack, FIELD, FIELDGATE, SMOKER, THREAD } from './wireplan.js';
import { Nightjar } from './wirerival.js';
import { FIBRE } from '../fibre.js';
import { lerp, smooth } from '../util.js';
const DAY = { top: [0.045, 0.13, 0.35], hor: [0.43, 0.5, 0.56], air: [0.34, 0.41, 0.48], sun: [1, 0.92, 0.78], sky: [0.76, 0.86, 1], i: 5.2, h: 1.35, fog: 0.0006, cov: 0, cum: 0.5, wisp: 0.7, cl: [0.75, 0.42], az: 2.2, el: 0.66, wind: 2, turb: 0.35, exp: 1.3, sat: 1.05 },
  LIGHT = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: DAY.air, d: DAY.fog, mist: 0, exp: DAY.exp, murk: 1e9, wind: DAY.wind, turb: DAY.turb };
const ORDER = ['blind', 'wire', 'inside', 'nightjar', 'smoke', 'big', 'silence'],
  after = (id, than) => ORDER.indexOf(id) > ORDER.indexOf(than);
const up = (S, x, z, h) => [x, S.G.world.height(x, z) + h, z];
// where the reel stands: on the ground a step behind the drone
const reel = (S, p) => up(S, p.x + 0.5, p.z + 1.6, 0.1);
// hangs in front of the one who holds the box, nearly still
const box = (S, p) => ({ exact: 1, x: p.x, y: S.G.world.height(p.x, p.z) + 1.6, z: p.z, yaw: p.yaw, v: 3 });
// Somebody who walks to and fro and looks where he walks. A drone in front of him he points at first, and only then he fires: there is time to get behind something.
// Behind his back he only notices one that is very close.
function guard(S, a, b, { wait = 2.5, lag = 0 } = {}) {
  const m = S.stage.man(a[0], a[1], { yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }),
    N = NUM.men,
    M = m.m;
  let to = b,
    t = lag,
    look = 0,
    see = false,
    sure = 0,
    angry = 0;
  m.idle = (dt, drone) => {
    if (m.T.down > 0) return void ((m.T.down -= dt), (M.pose = M.s = 'prone'));
    if ((look -= dt) < 0) {
      look = 0.15;
      const dx = drone.p[0] - M.x,
        dz = drone.p[2] - M.z,
        d = Math.hypot(dx, drone.p[1] - M.y - 1.5, dz),
        front = (dx * Math.sin(M.yaw) + dz * Math.cos(M.yaw)) / (Math.hypot(dx, dz) || 1);
      see = drone.active && d < (front > N.cone || sure > 0 ? at(S, N.reach) : N.near) && S.G.threats.clear(M.x, M.y + 1.5, M.z);
    }
    sure = see ? sure + dt : Math.max(0, sure - dt * 0.7);
    if (sure > at(S, N.point)) angry = N.angry;
    if ((angry -= dt) > 0 && m.air(dt, drone, at(S, N.reach) * 1.4)) return;
    if (see && drone.active) {
      if (sure - dt <= 0 && !M.told) (M.told = 1), S.G.threats.spotted(M, M.x, M.y + 1.5, M.z);
      M.yaw = Math.atan2(drone.p[0] - M.x, drone.p[2] - M.z);
      M.pose = M.s = 'point';
      return;
    }
    if (!sure) M.told = 0;
    if ((t -= dt) > 0) return void (M.pose = M.s = 'idle');
    if (m.walk(to[0], to[1], N.pace, dt, 'walk')) (to = to === a ? b : a), (t = wait);
  };
  m.away = () => (to[0] - M.x) * (WAY[0].x - M.x) < 0 || Math.abs(M.x - WAY[0].x) > 15; // for the test: he has walked past
  return m;
}
// The two who have found the old fiber and follow it to the reel. When they are there it is over. The clock is theirs: they walk as fast as they must.
// They look at the ground. A drone can be spent on them, and then nobody comes
function trackers(S) {
  const T = { t: at(S, NUM.inside.clock) + (S.G.set.mode === 'angle' ? NUM.inside.angle : 0), dead: false, men: [] },
    way = TRACK,
    leg = way.slice(1).map((p, i) => Math.hypot(p[0] - way[i][0], p[1] - way[i][1])),
    all = leg.reduce((a, b) => a + b, 0),
    full = T.t,
    spot = (d) => {
      let i = 0;
      while (i < leg.length - 1 && d > leg[i]) d -= leg[i++];
      const k = Math.max(0, Math.min(1, d / leg[i]));
      return [way[i][0] + (way[i + 1][0] - way[i][0]) * k, way[i][1] + (way[i + 1][1] - way[i][1]) * k];
    };
  for (const back of [0, 3.2]) {
    const m = S.stage.man(way[0][0] - back, way[0][1] + back, { yaw: 2.4 });
    m.idle = (dt) => {
      const to = spot((1 - T.t / full) * all - back + 1.2);
      if (T.t > 0) m.walk(to[0], to[1], (all / full) * 1.35, dt, 'walk') && (m.m.pose = m.m.s = 'walk');
    };
    T.men.push(m);
  }
  T.update = (dt) => {
    if (T.dead || S.done || S.failed) return;
    if (T.men.every((m) => !m.m.alive)) return void ((T.dead = true), S.note('trail cut'));
    // it runs from when the drone does, and from three seconds in all the same
    const q = S.G.q.p;
    if (!T.on && (T.idle = (T.idle || 0) + dt) < 3 && Math.hypot(q[0] - YARD.x, q[2] - YARD.z) < 0.5) return;
    T.on = true;
    const was = T.t;
    T.t -= dt;
    if (was > 4 && T.t <= 4) S.say('lw.near', { now: 1 });
    if (T.t <= 0) S.fail('found', { at: up(S, YARD.x, YARD.z + 1.6, 0.6), cam: { on: up(S, YARD.x + 0.9, YARD.z - 8, 2.3), offset: [0, 0, 0], look: () => up(S, YARD.x - 2, YARD.z + 1.2, 0.9), fov: 0.4 }, bang: null, hit: 1.8 });
  };
  return T;
}
// The man upstairs. He sits at the table with his back to the way. He hears a drone in the house, and whoever is still on the way when he has got up meets him in the
// next doorway with the rifle up. Whoever does not stop is past him before that
function sentry(S) {
  const f = rack().y - 0.9,
    m = S.stage.man(HOUSE.x + 3.6, HOUSE.z - 8.6, { yaw: 1.5 }),
    M = m.m,
    X = HOUSE.x + 0.6,
    Z = HOUSE.z - 7.6;
  let t = 0;
  M.floor = M.y = f;
  m.idle = (dt, drone) => {
    M.y = f;
    const q = S.G.q,
      inside = drone.active && q.p[2] < WAY[3].z && q.p[2] > HOUSE.z - HOUSE.d / 2;
    t = inside ? t + dt : Math.max(0, t - dt * 0.5);
    const T = at(S, NUM.inside.hear);
    if (t < T - 1.6) return void (M.pose = M.s = 'idle');
    if (Math.hypot(M.x - X, M.z - Z) > 0.6) return void m.walk(X, Z, 2.2, dt, 'walk');
    if (t > T && m.air(dt, drone, 30)) return;
    M.yaw = Math.atan2(WAY[7].x - M.x, WAY[7].z - M.z);
    M.pose = M.s = inside ? 'aim' : 'idle';
  };
  return m;
}
// Smoke between the trees behind the house. k: how much of it there is. It begins a few metres in, so one can stand outside and look at it
const AIR = [0.36, 0.375, 0.38];
function smoke(S, dt) {
  const n = S.sky.now,
    G = S.G,
    k = (S.smoke = Math.max(0, S.smoke - (S.lift ? dt / 5 : 0)));
  if (!n || (!k && !S.smoky)) return;
  S.smoky = k > 0;
  const film = S.film || S.view,
    e = film ? 0.32 : G.obsOn ? 0.25 : smooth(-989, -1001, G.q.p[2]),
    a = k * e;
  n.d = lerp(DAY.fog, NUM.smoke.sight, a * a);
  n.fog = DAY.air.map((c, i) => lerp(c, AIR[i], Math.min(1, a * 1.6)));
  n.mist = Math.min(1, a * 1.3);
  n.i = lerp(DAY.i, 1.1, a);
  n.h = lerp(DAY.h, 1.05, a);
  // the edge of it, and what comes out of the machine
  if ((S.puff = (S.puff || 0) - dt) > 0 || k < 0.3) return;
  S.puff = 0.16;
  const w = 26 * Math.random() - 13,
    P = (x, z, v, s) => G.fx.emit(x, G.world.height(x, z) + 1 + Math.random() * 2, z, (Math.random() - 0.5) * 0.6, v, 0.3, s, s * 2.4, 7, [0.5, 0.51, 0.52], [0.42, 0.43, 0.44], 0.5 * k, { drag: 0.3, wind: 0.25, fade: 0.3 });
  if (e < 0.5 || film) for (let i = film ? 3 : 1; i--; ) P(-265 + w * (1 - i * 0.5), -1004 - Math.random() * (film ? 30 : 6), 0.25, film ? 6 : 4.4);
  P(SMOKER.x, SMOKER.z + 1.2, 1.6, 0.9);
}
// The big one switches on: from here on nothing that needs a radio works
function reign(S, on) {
  S.jam = S.hush = on; // the radio is dead: only Bram, who stands beside you, is heard
  S.hum.set(on ? 1 : 0);
}
// this part is flown on the fiber, from here
function wired(S, p) {
  S.from1 = p;
  S.launch = () => box(S, p);
}
const lose = (S, extra) => {
  S.onLost = (L) => {
    if (S.failed || S.done) return;
    const k = S.G.fibre.what;
    if (S.G.link.goneBy === 'fibre' && S.G.link.felled && k === 'broke') S.say(['lw.broke.1', 'lw.broke.2'][S.broke++ % 2], { old: 4 });
    else if (S.G.link.goneBy === 'cut' && S.G.link.felled) S.say('lw.cut', { old: 4 });
    extra && extra(L);
  };
};
// The openings on the way: the next one clear, the one after it faint, see gaps.js. Without a list there are none
const line = (S, list, o) => {
    S.G.gaps.clear();
    return (S.way = list ? S.gaps(list, { deny: false, line: '', skip: 1, ...o }) : null);
  },
  // only one opening is left, or none: then what lies behind it is marked
  last = (S) => !S.way || S.way.done || S.way.next === S.way.list[S.way.list.length - 1];
const bearing = (S, u, label) => () => u.alive && { u, label, up: 3.4, kind: 'goal' };

export const WIRE = {
  id: 'wire',
  name: 'The Long Wire',
  line: 'Every drone fell out of the sky. This one is on a wire.',
  brief:
    "Day thirteen, two o'clock. They have switched on a jammer, and every drone we had in the air fell down. Line up on the first one before the picture goes. For what is behind it, Bram has a drone on a glass fiber. Nothing can jam it, but every corner you fly round strains it.",
  base: { x: FAR.x, z: FAR.z, yaw: 0 },
  range: 60,
  grain: 0.7,
  clips: CLIPS,
  info: ' ',
  fails: {
    empty: { text: 'You ran out of drones.', hint: 'Look at the next opening, not at the one you are in.', say: 'any.empty' },
    found: { text: 'They followed the fiber to Bram.', hint: 'One line, no stops. The next opening can be seen from the last one.', say: 'lw.again' },
  },
  noDrones(S) {
    const by = S.G.link.felled && S.G.link.goneBy;
    if (by === 'fibre') return { text: 'The fiber broke, and it was the last one.', hint: 'Fewer corners. Never all the way round anything.' };
    if (S.beat.id === 'nightjar')
      return { text: by === 'cut' ? 'The red drone cut your last fiber.' : `You ran out of drones. Red drones rammed: ${S.rival ? S.rival.down : 0} of ${at(S, NUM.nightjar.downs)}.`, hint: 'Fly straight into the red drone when it dives. It costs you one drone, and it takes the red one with it.' };
    if (S.beat.id === 'smoke') return { text: 'You lost the glass in the smoke.', hint: 'Keep it close, just under you. It goes through every frame in there.' };
    if (S.beat.id === 'blind') return { text: 'The jammer took the last drone.', hint: 'Line up while you can still see, and come fast enough to be carried in.' };
    return {};
  },
  report: () => ({ text: 'The air is ours again. It was a wire that did it.' }),
  // The mission says what the next drone is: with a fiber or without
  sortie(G) {
    const S = G.story;
    if (!S) return;
    const p = S.from1;
    G.base = p ? { x: p.x, z: p.z + 1.6, yaw: p.yaw } : { x: FAR.x, z: FAR.z, yaw: 0 };
    G.m.safe = p ? 9 : 25;
    if (p) {
      const y = G.world.height(p.x, p.z) + 1.5;
      G.fibre.lay(reel(S, p), [p.x + 0.2, y - 0.3, p.z + 0.6]);
    } else G.fibre.off();
    S.sentAt = S.t;
  },
  build(S, id) {
    const st = S.stage,
      U = S.U,
      W = S.G.world;
    S.G.fibre.off();
    if (S.rival) S.rival.stop();
    S.rival = null;
    S.way = null;
    S.G.gaps.clear();
    S.done = false;
    S.broke = S.broke || 0;
    S.from1 = null;
    S.G.base = { ...this.base };
    S.sky.start(DAY, LIGHT);
    S.snd.ambience({ birds: id === 'blind' ? 0.3 : 0.12, wind: 0.3, muffle: 0 });
    S.hum = S.hum || new Hum(S.G);
    site(st);
    // the two trucks behind the frame. When they have been hit they stand there burnt out
    const a = (S.first = U.vehicle('jammer', FIRST.x, FIRST.z, FIRST.yaw, { reach: NUM.blind.reach }));
    a.known = true;
    if (after(id, 'blind')) burnt(S, a);
    const c = (S.second = U.vehicle('jammer', SECOND.x, SECOND.z, SECOND.yaw, { reach: 1 }));
    c.known = true;
    c.name = 'second';
    if (after(id, 'blind')) burnt(S, c);
    // the big one, in the trees behind the house. It is silent until the first is gone
    const b = (S.big = U.vehicle('jammer', BIG.x, BIG.z, 0.15, { reach: 1 }));
    S.mast = mast(st, [BIG.x - 3.4, W.height(BIG.x - 3.4, BIG.z - 1), BIG.z - 1, 0.2]);
    b.name = 'big';
    if (id === 'silence') burnt(S, b);
    // the generator, the gate it holds, and the door of the house
    S.gen = generator(st, [GEN.x, W.height(GEN.x, GEN.z), GEN.z, GEN.yaw]);
    const gy = W.height(FENCE.x, FENCE.z);
    S.gate = new Leaf(st, { x: FENCE.x - FENCE.gap / 2, y: gy + 0.05, z: FENCE.z, w: FENCE.gap, h: 3.2, col: '#5b5f58', shut: !after(id, 'wire'), sec: 1.6 });
    if (!after(id, 'wire')) S.genOn = st.prop({ x: GEN.x, y: W.height(GEN.x, GEN.z) + 1, z: GEN.z, r: 3.1, need: 0.3, name: 'Generator', hit: () => genDown(S) });
    else wreck(S);
    if (!after(id, 'inside')) {
      const r = rack();
      S.rack = jammer(st, [r.x, r.y - 0.9, r.z, RACK.yaw]);
      S.torn = torn(st, [r.x, r.y - 0.9, r.z, RACK.yaw]);
      S.rackOn = st.prop({ ...r, r: 2.9, need: 0.3, name: 'Jammer', hit: () => rackDown(S) });
    }
    S.smoker = smoker(st, [SMOKER.x, W.height(SMOKER.x, SMOKER.z), SMOKER.z, SMOKER.yaw]);
    S.smoke = S.lift = 0;
    S.haze = (dt) => smoke(S, dt);
    S.bare = false;
    S.dark = after(id, 'inside') ? 1 : 0; // the lamps in the house hang on the same cable as the jammer
    if (after(id, 'smoke')) S.smoker.material = st.burnt;
    else S.smokerOn = st.prop({ x: SMOKER.x, y: W.height(SMOKER.x, SMOKER.z) + 1, z: SMOKER.z, r: 3.2, need: 0.3, name: 'Smoke machine', hit: () => smokerDown(S) });
    // everything of ours that flies at the end. Made here, so that it is ready when it is needed
    S.fleet = [0, 1, 2, 3, 4].map((i) => {
      const x = -300 + i * 15,
        z = -778 + ((i * 7) % 3) * 9;
      return flight(st, [x, W.height(x, z) + 0.2, z, 0], i + 1);
    });
    if (!after(id, 'nightjar')) S.demo = new Demo(S, up(S, GLADE.x + 0.5, GLADE.z + 1.6, 0.3), up(S, GLADE.x - 0.6, GLADE.z - 13, 4.2));
    if (after(id, 'blind')) reign(S, id !== 'silence');
    else reign(S, false);
    crew(S, id);
  },
  tick(S, dt) {
    S.hum.update(S.failed || S.over);
    S.gate.update(dt);
    // the lamps in the house
    if (S.dark && S.dark < 1) S.dark = Math.min(1, S.dark + dt / 1.6);
    const lamp = S.dark ? (1 - S.dark) * (Math.random() > 0.45 ? 1 : 0.1) : 1;
    if (lamp > 0.02 && S.G.q.p[2] < -915 && S.G.q.p[2] > -990) for (const [x, y, z] of LAMPS) S.sky.glow.add(HOUSE.x + x, rack().y - HOUSE.fh - 0.9 + y - 0.05, HOUSE.z + z, 0.24, [2.2 * lamp, 1.6 * lamp, 0.8 * lamp], 0.25);
    smoke(S, dt);
    if (S.rival) S.rival.update(dt);
    if (S.each && !S.failed) S.each(dt);
  },
  close(S) {
    if (S.rival) S.rival.stop();
    S.hum && S.hum.stop();
    S.G.fibre.off();
    S.G.m.safe = 25;
  },
  // what somebody who skips gets
  skip() {},
  finish(S, D) {
    D.facts.wire = 1;
  },
  beats: [
    {
      id: 'blind',
      name: 'the edge of the wood',
      cp: true,
      drones: 3,
      *run(S) {
        const F = S.first,
          G = S.G;
        G.left = at(S, NUM.blind.drones);
        S.launch = { ...FAR };
        S.snd.music('tense');
        if (!S.tries) S.place('The Long Wire', "Day thirteen, two o'clock. South of the wood.");
        S.goal('Hit the jammer behind the frame');
        const F2 = S.second,
          frame = { x: FIELD[0][0], y: G.world.height(...FIELD[0]) + FIELDGATE.h / 2, z: FIELD[0][1], label: 'Frame', kind: 'gap' },
          both = () => F.alive && F2.alive;
        S.frame = frame; // for the test pilots
        // They stand side by side and hang on the same generator: one takes the other with it, in the same bang. blast() only counts the one it
        // hit itself, so the other is put in before the bang is added up: the card, the log and the score have both
        const ops = G.ops,
          also = (o) => {
            ops.tally = function (r, ...a) {
              delete ops.tally; // this one bang
              if (!r.kills.includes(o)) r.kills.push(o);
              return ops.tally(r, ...a);
            };
          };
        for (const [v, o] of [[F, F2], [F2, F]]) {
          const hurt = v.damage;
          v.damage = (...a) => {
            const gone = hurt.apply(v, a);
            if (gone && o.alive) o.damage(1e4, [o.x, o.y + 1, o.z]), also(o);
            return gone;
          };
        }
        // the mark is a part of the picture: when that goes, only the line he has is left
        const seen = () => both() && G.link.v > 0.42;
        line(S, [{ ...frame, name: 'Frame', w: FIELDGATE.w, h: FIELDGATE.h }], { seen });
        S.mark(() => seen() && S.way.done && { x: (F.x + F2.x) / 2, y: F.y + 3.4, z: F.z, label: 'Jammer', kind: 'goal' }); // first the frame, then what stands behind it
        S.chat = 1e9; // the usual reports are silent here: she says herself what was hit, and what was not
        if (!S.tries) S.say('lw.fall'), S.say('lw.where', { old: 12 }), S.say('lw.frame', { old: 17 });
        let n = 0;
        S.onLost = () => both() && S.say(['lw.miss.1', 'lw.miss.2'][n++ % 2], { old: 4 });
        let told = 0;
        S.each = () => {
          if (told < 3 && !G.q.dead && both() && G.link.jam > 88 && S.heard !== G.sent) (S.heard = G.sent), told++, S.say('lw.hold', { now: 1 });
        };
        yield () => !both();
        yield 0.35;
        S.note('both jammers');
        S.each = null;
        S.onLost = null;
        S.wait = true;
        S.goal('');
        S.marks = [];
        line(S);
        S.snd.music('off');
        yield 0.7;
        // and in the middle of her sentence the big one comes on
        S.say('lw.hit', { now: 1 });
        yield [() => !S.q.length && S.talk < 0.64, 9]; // while she is still saying it
        S.talk = 0;
        S.chat = 0;
        S.G.ops.radio.voice.stop();
        reign(S, true);
        S.G.snd.burst && S.G.snd.burst(0, 0.5, 2600, 0.5, 1.2, 'bandpass');
        yield 0.8;
        // Bram talks on over the picture of the way and the first metres of the next flight
        S.say('lw.dead');
        S.say('lw.glass', { old: 14 });
        crew(S, 'wire'); // now, so that they are in the clip too
        return 'wire';
      },
    },
    {
      id: 'wire',
      name: 'the reel',
      cp: true,
      drones: 2,
      *run(S) {
        const G = S.G;
        S.wait = false;
        G.left = at(S, NUM.wire.drones);
        wired(S, EDGE);
        reign(S, true);
        S.snd.music('low');
        S.goal('Hit the generator behind the barn');
        // three stacks of timber, the window and the door: the next one is marked, the one after it faintly, and then the generator
        line(S, [...GATES.map(([x, z]) => ({ x, y: G.world.height(x, z) + GATE.h / 2, z, ...GATE, name: 'Timber' })), ...WAY.slice(0, 2).map((g) => ({ ...g, name: g.label }))]);
        S.mark(() => S.genOn && S.genOn.live && last(S) && { x: GEN.x, y: G.world.height(GEN.x, GEN.z) + 1.2, z: GEN.z, label: 'Generator', kind: 'goal' });
        lose(S);
        if (!S.tries) {
          S.say('lw.gen');
          S.say('lw.rule', { old: 16 });
        }
        S.go(teach(S));
        yield () => !G.q.dead && !G.lost && G.fibre.on && G.q.p[2] < PATH[1][1] + 6;
        if (!S.tries) S.say('lw.turn', { old: 6 });
        yield () => !G.q.dead && !G.lost && G.q.p[2] < PATH[2][1] - 4;
        if (!S.tries) S.say('lw.patrol', { old: 4 });
        yield () => !S.genOn.live;
        S.note('generator');
        S.done = true;
        S.wait = true; // the next one starts where the next part does
        line(S);
        S.marks = [];
        S.goal('');
        yield 1.2;
        S.say('lw.open', { now: 1 });
        yield 1.6;
        crew(S, 'inside');
        return 'inside';
      },
    },
    {
      id: 'inside',
      name: 'the gate',
      cp: true,
      drones: 2,
      *run(S) {
        const G = S.G,
          p = rack();
        S.done = S.wait = false;
        G.left = at(S, NUM.inside.drones);
        wired(S, YARD);
        S.snd.music('tense');
        S.goal('Hit the jammer upstairs');
        // the next opening in the line. An opening is only a place to aim at: it gives nothing
        const way = line(S, WAY.map((g, i) => ({ ...g, name: i ? '' : g.label })));
        const T = (S.trail = trackers(S));
        G.obj.push(['They reach Bram in', () => (T.dead ? 'nobody left' : Math.ceil(Math.max(0, T.t)) + ' s')]);
        // The jammer has its mark when its door is the next one. No text in the house
        const z = () => (G.q.dead ? 1e9 : G.q.p[2]),
          home = () => z() < WAY[3].z + 5,
          roof = () => home() || (z() < WAY[0].z + 2 && z() > WAY[1].z - 1); // the barn is indoors too
        S.mark(() => S.rackOn.live && last(S) && { ...p, label: 'Jammer', kind: 'goal', mute: home() });
        lose(S);
        if (!S.tries && S.t > 5) S.say('lw.in', { old: 6 }); // whoever goes on from here another day has heard the way, and what matters is the clock
        S.say('lw.track', { old: 12 }); // the one before it takes seven seconds
        S.guard = sentry(S);
        let warned = 0;
        S.each = (dt) => {
          S.bare = roof();
          if (!warned && way.passed > 3) (warned = 1), S.say('lw.up', { now: 1 });
          T.update(dt);
        };
        S.go(teach(S));
        yield () => !S.rackOn.live;
        // the picture of it is taken in the room. From outside there is only a wall
        if (G.lost && G.lost.at) G.lost.at.set(p.x - 4.4, p.y + 1, p.z + 1.7);
        S.note('jammer upstairs');
        S.done = true;
        S.wait = true; // the next one starts where the next part does
        S.each = null;
        S.bare = false;
        line(S);
        S.marks = [];
        S.goal('');
        yield 1.4;
        S.say('lw.small', { now: 1 });
        yield 2.6;
        return 'nightjar';
      },
    },
    {
      id: 'nightjar',
      name: 'the red light',
      cp: true,
      drones: 2,
      *run(S) {
        const G = S.G,
          need = at(S, NUM.nightjar.downs),
          R = (S.rival = new Nightjar(S, need));
        S.done = S.wait = false;
        G.left = at(S, NUM.nightjar.drones);
        wired(S, GLADE);
        S.snd.music('low');
        S.goal('Ram the red drone before it cuts your fiber');
        G.obj.push(['Rammed', () => R.down + ' of ' + need], ['It is', () => (!R.h ? 'not here yet' : R.mode === 'you' ? 'coming at you' : R.dive ? `diving at your fiber, ${Math.round(R.left)} m` : 'circling')]);
        S.mark(() => R.h && { x: R.p[0], y: R.p[1], z: R.p[2], label: 'Red drone', kind: 'goal' });
        let n = 0;
        R.told = () => S.say(['lw.dive.1', 'lw.dive.2'][n++ % 2], { now: 1 });
        // it is about the red one here, not about how far away the nearest man was
        lose(S, (L) => {
          const V = G.ops.tv.V;
          if (V && V.L === L && V.hit === 'miss') V.title = 'MISSED THE RED DRONE';
        });
        yield () => G.fibre.on && G.flown > 1.5;
        for (let i = 0; i < need; i++) {
          if (i) yield 3;
          yield () => !G.q.dead && !G.lost;
          R.send();
          if (i) S.say('lw.ram.hit', { now: 1 });
          else if (!S.tries) S.say('lw.yours', { old: 5 }), S.say('lw.ram', { old: 9 });
          S.snd.music('rise');
          yield () => R.down > i;
        }
        S.done = true;
        S.marks = [];
        S.goal('');
        S.snd.music('low');
        yield 1.6;
        S.say('lw.out', { now: 1 });
        yield 2.4;
        return 'smoke';
      },
    },
    {
      id: 'smoke',
      name: 'the smoke',
      cp: true,
      drones: 2,
      *run(S) {
        const G = S.G,
          M = S.smokerOn;
        if (S.rival) S.rival.stop();
        S.rival = null;
        S.done = S.wait = false;
        S.smoke = 1;
        for (let i = 0; i < 30; i++) (S.puff = 0), smoke(S, 0.01); // it has been burning for a while
        G.left = at(S, NUM.smoke.drones);
        wired(S, GLADE);
        S.thread = THREAD.map(([x, z, h]) => up(S, x, z, h));
        G.fibre.thread(S.thread);
        S.snd.music('tense');
        S.goal('Follow the old glass');
        // nothing is marked in there but the machine itself, when it is so near that one would see it
        S.mark(() => M.live && Math.hypot(G.q.p[0] - M.x, G.q.p[2] - M.z) < 13 && { x: M.x, y: M.y, z: M.z, label: 'Smoke machine', kind: 'goal' });
        lose(S);
        if (!S.tries) S.say('lw.smoke', { old: 5 });
        S.say('lw.thread', { old: 12 });
        S.go(teach(S));
        yield () => !M.live;
        // seen from where the thread ends: there it is open all the way in
        if (G.lost && G.lost.at) G.lost.at.set(SMOKER.x + 3.4, M.y + 0.9, SMOKER.z + 7);
        S.note('smoke machine');
        S.done = S.wait = true;
        S.lift = 1;
        crew(S, 'big'); // they stood in it the whole time
        S.marks = [];
        S.goal('');
        yield 1.6;
        S.say('lw.lift', { now: 1 });
        yield 3.4;
        G.fibre.thread(null);
        return 'big';
      },
    },
    {
      id: 'big',
      name: 'the trees',
      cp: true,
      drones: 2,
      *run(S) {
        const G = S.G,
          B = S.big;
        if (S.rival) S.rival.stop();
        S.rival = null;
        S.done = S.wait = false;
        G.left = at(S, NUM.big.drones);
        wired(S, GLADE);
        S.snd.music('pulse');
        S.goal('Hit the big jammer');
        S.mark(bearing(S, B, 'The big jammer'));
        lose(S);
        if (!S.tries) S.say('lw.big', { old: 6 });
        S.go(teach(S));
        yield () => !B.alive;
        S.done = true;
        S.marks = [];
        S.goal('');
        S.wait = true;
        return 'silence';
      },
    },
    {
      id: 'silence',
      name: 'the silence',
      still: true,
      *run(S) {
        yield* silence(S);
      },
    },
  ],
};
// the creak, explained the first time it matters
function* teach(S) {
  yield () => S.G.fibre.on && S.G.fibre.gone < 0 && S.G.fibre.strain > FIBRE.creak + 0.12;
  if (!S.m.creak) (S.m.creak = 1), S.say('lw.creak', { now: 1 });
}
function crew(S, id) {
  const wood = BARN.z + 14;
  // whoever belongs to the part before goes home. It is called when a part begins, and by build() when it is set up again
  for (const m of S.men || []) if (m.alive) m.m.gone = true;
  S.men = [];
  if (id === 'wire') S.men.push(guard(S, [-287, wood], [-251, wood + 1], { lag: 6 }), guard(S, [-288.5, wood + 1.2], [-252.5, wood + 2.2], { lag: 6.4 }));
  if (id === 'big') S.men.push(guard(S, [BIG.x - 9, BIG.z + 9], [BIG.x + 11, BIG.z + 8]), guard(S, [BIG.x + 6, BIG.z - 5], [BIG.x + 5, BIG.z + 5], { wait: 4 }));
}
// somebody hit it before this part began
function burnt(S, v) {
  v.alive = false;
  v.still = 0;
  v.known = false;
  v.o.traverse((o) => o.isMesh && (o.material = S.stage.burnt));
}
function wreck(S) {
  S.gen.material = S.stage.burnt;
  S.gate.set(0);
}
function genDown(S) {
  const y = S.G.world.height(GEN.x, GEN.z);
  S.G.fx.blast(GEN.x, y + 0.8, GEN.z, 0.8, { metal: 1 });
  S.stage.burn(GEN.x, GEN.z, 0.7, y + 0.9, 60, 7);
  wreck(S);
}
function rackDown(S) {
  const p = rack();
  S.rack.visible = false;
  S.torn.visible = true;
  S.dark = 0.01; // the lamps flicker and die with it
  S.stage.drop(...S.rack.cols);
  S.G.fx.blast(p.x, p.y, p.z, 0.6, { metal: 1, light: 0.07 });
  S.stage.burn(p.x + 0.35, p.z, 0.28, p.y - 0.35, 60, 7);
  // sparks from what still has power in it, and smoke that finds the ceiling and runs along it
  const F = S.G.fx,
    r = (a, b) => a + Math.random() * (b - a);
  let t = 0,
    next = 0,
    s = 0;
  S.stage.moves.push((dt) => {
    t += dt;
    if ((next -= dt) < 0 && t < 9) {
      next = r(0.12, 0.6) * (1 + t * 0.15);
      const x = p.x + r(-0.8, 0.7),
        y = p.y + r(-0.4, 0.5);
      S.stage.flash(x, y, p.z + 0.4, 0.5);
      for (let i = 0; i < 9; i++) F.emit(x, y, p.z + 0.4, r(-2.6, 2.6), r(0.5, 3.4), r(0.3, 3), 0.035, 0.02, r(0.4, 0.9), [9, 6.5, 3], [4, 1.4, 0.3], 1, { add: 1, g: 9, drag: 0.6, wind: 0, fade: 0 });
    }
    if ((s -= dt) < 0) {
      s = 0.1;
      F.emit(p.x + r(-0.3, 0.6), p.y + 1.45, p.z + r(0, 0.5), r(-0.9, 0.9), 0.04, r(0.5, 1.6), 0.5, 1.5, 5, [0.1, 0.095, 0.09], [0.2, 0.195, 0.19], 0.5, { drag: 0.35, g: 0, wind: 0, fade: 0.15 });
    }
    return t > 25;
  });
}
function smokerDown(S) {
  const y = S.G.world.height(SMOKER.x, SMOKER.z);
  S.smoker.material = S.stage.burnt;
  S.stage.fireball(SMOKER.x, y + 0.8, SMOKER.z, 0.7);
  S.G.fx.blast(SMOKER.x, y + 0.8, SMOKER.z, 0.8, { metal: 1 });
  S.stage.burn(SMOKER.x, SMOKER.z, 0.7, y + 0.9, 60, 7);
}
// The mast falls, the hum stops in the middle of itself, and for a while there is nothing. Then one voice, then all of them, and then everything that can fly
function* silence(S) {
  const G = S.G,
    st = S.stage,
    y = (x, z) => G.world.height(x, z);
  S.wait = true;
  S.marks = [];
  S.goal('');
  S.snd.music('off');
  let a = 0;
  st.moves.push((dt) => {
    a = Math.min(1.5, a + dt * (0.12 + a * 1.5));
    S.mast.rotation.z = a;
    if (a >= 1.5) st.dust(BIG.x - 9, BIG.z - 1, 14, 1.2);
    return a >= 1.5;
  });
  yield 1.1;
  reign(S, false);
  S.hush = true;
  yield 1.4;
  S.shot({ len: 6, min: 2, fov: 0.62, from: (t) => [-262.4, y(-262, -1014) + 2.1 + t * 0.1, -1013 + t * 0.25], to: () => [BIG.x - 1.4, y(BIG.x, BIG.z) + 3.2, BIG.z] });
  S.say('lw.listen', { gap: 1.2 });
  S.say('lw.any', { gap: 0.3 });
  S.say('lw.back', { gap: 0.4 });
  yield S.said;
  S.view = null;
  S.snd.music('dawn');
  // the field where they fell. Now they stand there again, and go up
  const X = -270,
    Z = -752,
    g = y(X, Z);
  for (const f of S.fleet) f.visible = true;
  S.shot({ len: 11, min: 3, fov: 0.6, from: (t) => [X + 4 + t * 0.3, g + 1.7 + t * 0.12, Z + 6], to: (t) => [X - 1, g + 4 + Math.min(22, Math.max(0, t - 3.2) * 4.2), Z - 34 - Math.max(0, t - 5) * 3] });
  S.say('lw.all', { gap: 0.6 });
  yield 3.1;
  S.fleet.forEach((f, i) => {
    let v = 0,
      t = -i * 0.38;
    const y0 = f.position.y;
    st.moves.push((dt) => {
      if ((t += dt) < 0) return false;
      v = Math.min(8, v + dt * 4.2);
      f.position.y += v * dt * (f.position.y - y0 > 26 ? 0.25 : 1);
      if (t > 1.6) (f.rotation.x = -Math.min(0.42, (t - 1.6) * 0.3)), (f.position.z -= Math.min(19, (t - 1.6) * 6) * dt);
      if (((t * 60) | 0) % 5 === 0 && t < 1.2) st.dust(f.position.x, f.position.z, 2, 0.5);
      return t > 14;
    });
  });
  rotors(S);
  yield 3.6;
  S.say('lw.end', { gap: 1 });
  yield [() => S.said() || !S.view, 12];
  yield [() => !S.view, 1.6];
  S.over = true;
  yield 99;
}
// thirty drones at once, as a sound
function rotors(S) {
  const s = S.G.snd;
  if (!s.on) return;
  const X = s.x,
    t = X.currentTime,
    g = X.createGain(),
    f = X.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(700, t);
  f.frequency.linearRampToValueAtTime(2600, t + 3);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.13, t + 2.4);
  g.gain.linearRampToValueAtTime(0, t + 11);
  f.connect(g).connect(s.m);
  for (let i = 0; i < 9; i++) {
    const o = X.createOscillator(),
      a = t + i * 0.17,
      b = 150 + i * 9.5;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(b * 0.5, a);
    o.frequency.linearRampToValueAtTime(b * 1.5, a + 1.2);
    o.frequency.linearRampToValueAtTime(b * 1.2, a + 5);
    o.connect(f);
    o.start(a);
    o.stop(t + 11.2);
  }
}
