// The Last Bus. A town falls this evening, and one bus with wounded is left in it. It follows your drone through the streets.
// The plan is docs/town.md, the streets are townmap.js, the driver is follow.js, the houses are town.js.
import { clamp, Geo } from '../util.js';
import { rr } from './stage.js';
import { town, townLight } from './town.js';
import { CX, CZ, STREETS, NODES, BUS, Rig, pointOn } from './townmap.js';
import { Bus, inside } from './bus.js';
import { Ambush } from './ambush.js';
import { ready } from './fail.js';
import { TOWN } from './clipplan.js';
// low sun in the west and north-west: it comes in along the roofs and over the square, and most streets are in the shade
const DAY = { top: [0.045, 0.095, 0.19], hor: [0.85, 0.38, 0.16], air: [0.36, 0.23, 0.16], sun: [1, 0.5, 0.22], sky: [0.62, 0.68, 0.9], i: 4.6, h: 0.66, fog: 0.0018, cov: 0.1, cum: 0.42, wisp: 1, cl: [0.4, 0.26], az: 3.62, el: 0.13, wind: 2.5, turb: 0.3, exp: 1.08, sat: 0.98 };
const EVENING = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: DAY.air, d: DAY.fog, mist: 0.08, exp: DAY.exp, murk: 1e9, wind: DAY.wind, turb: DAY.turb };
const level = (S, a, b, c) => ({ low: a, high: c })[S.G.set.danger] ?? b,
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  world = (n) => ({ x: CX + n[0], z: CZ + n[1] });
const WOUNDED = 11;

// ---- the carrier that comes after the bus, on the same streets ----
class Hunter {
  constructor(S, o = {}) {
    this.S = S;
    this.rig = new Rig([[STREETS.north, true], ...S.bus.f.rig.route.slice(1)], 6);
    this.rig.move((o.s || 6) - 6);
    const v = (this.v = S.U.vehicle('ifv', CX, CZ, 0));
    v.d = { ...v.d, range: 85 };
    this.sp = 0;
    this.aim = 0;
    this.burst = 0;
    this.hold = o.hold || 0;
    this.pace = o.pace || 0;
    const up = Object.getPrototypeOf(v).update;
    v.update = (dt, drone) => {
      if (v.alive && !S.stage.held) this.step(dt);
      v.v = 0;
      // it looks at the bus when it sees it, and at you when it does not
      up.call(v, dt, this.sees && this.aim > 0.4 ? null : drone);
      v.v = this.sp;
    };
    this.put();
  }
  put() {
    const p = this.rig.pose(),
      v = this.v;
    v.x = CX + p.u;
    v.z = CZ + p.v;
    v.yaw = p.yaw;
    v.place();
  }
  step(dt) {
    const S = this.S,
      B = S.bus,
      v = this.v,
      R1 = this.rig,
      d = dist(v, B.v);
    // the way the bus went
    if ((this.t = (this.t || 0) - dt) < 0) {
      this.t = 0.4;
      const r = [[STREETS.north, true], ...B.f.rig.route.slice(1)],
        i = R1.leg;
      if (r.length > i + 1 && R1.route.slice(0, i + 1).every((l, k) => l[0] === r[k][0]) && R1.s <= R1.tr.free[i] + 0.3) R1.reroute(r);
      else if (R1.route.length === r.length - 1 && R1.route.every((l, k) => l[0] === r[k][0])) R1.reroute(r);
      this.sees = d < 62 && S.G.world.sees(v.x, v.y + 2.3, v.z, B.v.x, B.v.y + 2, B.v.z);
    }
    const stop = this.sees && d < 46,
      want = stop || d < 24 || this.hold > 0 ? 0 : this.pace || level(S, 4.2, 5.8, 6.6);
    this.hold -= dt;
    this.sp += clamp(want - this.sp, -4 * dt, 1.6 * dt);
    if (this.sp > 0.02) R1.move(Math.min(this.sp * dt, Math.max(0, R1.tr.free[R1.route.length - 1] - R1.s))), this.put();
    shootBus(S, this, v, dt, level(S, 2.6, 1.9, 1.4));
  }
}
// A burnt-out carrier in the street. It slews to the wall while it dies, and what still sticks out the bus shoulders aside, slowly
function wreck(S, h, dt) {
  const v = h.v,
    B = S.bus,
    p = h.rig.pose(),
    c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  h.gone = (h.gone || 0) + dt;
  if (h.gone < 1.1) {
    const k = 1.8 * dt * (1.1 - h.gone) * 1.8;
    v.x += c * k + s * h.sp * dt * 0.5;
    v.z += -s * k + c * h.sp * dt * 0.5;
    v.yaw += 0.22 * dt;
    v.place();
  }
  // the bus in its own frame: x across, z along
  const bc = Math.cos(B.v.yaw),
    bs = Math.sin(B.v.yaw),
    dx = v.x - B.v.x,
    dz = v.z - B.v.z,
    x = dx * bc - dz * bs,
    z = dx * bs + dz * bc,
    over = BUS.W / 2 + v.d.size[0] / 2 + 0.05 - Math.abs(x);
  h.near = Math.abs(z) < BUS.L / 2 + v.d.size[2] / 2 + 0.6 && over > -0.4;
  if (Math.abs(z) > BUS.L / 2 + v.d.size[2] / 2 || over <= 0) return;
  const k = Math.min(over, 2.2 * dt) * (x < 0 ? -1 : 1);
  v.x += bc * k;
  v.z -= bs * k;
  v.place();
  if ((h.grind = (h.grind || 0) - dt) < 0) {
    h.grind = 0.22;
    S.snd.noise(v.x, v.y + 1, v.z, 900 + rr(0, 500), 380, 0.3, 0.22, 'bandpass', 3, 30);
    S.G.threats.fx.sparks((v.x + B.v.x) / 2, v.y + 0.8, (v.z + B.v.z) / 2);
  }
}
// A gun that has the bus in sight: the turret comes round, then short bursts. who: {aim, burst, sees}
function shootBus(S, who, v, dt, wait) {
  const B = S.bus;
  if (!who.sees || B.life <= 0) return void (who.aim = Math.max(0, who.aim - dt));
  who.aim += dt;
  const a = Math.atan2(B.v.x - v.x, B.v.z - v.z) - v.yaw - v.tur.rotation.y,
    w = Math.atan2(Math.sin(a), Math.cos(a));
  v.tur.rotation.y += clamp(w, -1.5 * dt, 1.5 * dt);
  if (who.aim < wait || Math.abs(w) > 0.12) return;
  who.burst -= dt;
  if (who.burst > 0) return;
  who.n = (who.n || 0) + 1;
  who.burst = who.n % 5 ? 0.13 : level(S, 1.5, 1.1, 0.9);
  const b = v.yaw + v.tur.rotation.y,
    x = v.x + Math.sin(b) * 2.6,
    y = v.y + 2.3,
    z = v.z + Math.cos(b) * 2.6,
    t = B.at(rr(-1.2, 1.2), rr(0.6, 2.6), rr(-4.5, 4.5));
  S.stage.shot(x, y, z, ...t, false);
  S.stage.flash(x, y, z, 0.8);
  S.snd.cannon(x, y, z, 0.5);
  S.G.fx.strike?.(...t, 'metal');
  B.hurt(level(S, 0.016, 0.022, 0.028), 'carrier');
  S.G.threats.fx.sparks(...t);
}

// ---- the one in the tower ----
class Sniper {
  constructor(S) {
    this.S = S;
    const T0 = S.town.at.belfry;
    this.p = [T0[0] + 0.25, T0[1] + 0.62, T0[2] - 2.1];
    this.a = S.stage.man(this.p[0], this.p[2] + 0.4, { floor: T0[1], room: 2, yaw: Math.PI });
    this.a.rest = 'kneel';
    this.m = this.a.m;
    this.t = 2;
    this.aim = 0;
  }
  get alive() {
    return this.a.alive;
  }
  update(dt) {
    if (!this.alive) return;
    const S = this.S,
      G = S.G,
      q = G.q,
      p = this.p;
    if ((this.look = (this.look || 0) - dt) < 0) {
      this.look = 0.3;
      this.see = !q.dead && G.flown > 1.5 && this.front(q.p) && G.world.sees(p[0], p[1] + 0.3, p[2] - 0.9, ...q.p);
    }
    this.t -= dt;
    if (!this.see || this.t > 0) return void (this.aim = Math.max(0, this.aim - dt * 2));
    // the glint of the lens grows, and then it comes. Whoever changes his course after the flash is not where he aimed
    const need = level(S, 1.5, 1.1, 0.85);
    this.aim += dt;
    const k = clamp(this.aim / need, 0, 1);
    S.sky.glow.add(p[0], p[1] + 0.25, p[2] - 0.7, 0.5 + 2.4 * k * k, [3 * k, 3.1 * k, 3.4 * k], 0.15);
    if (this.aim > need - 0.12 && !this.at) {
      const d = Math.hypot(q.p[0] - p[0], q.p[1] - p[1], q.p[2] - p[2]),
        f = 0.12 + d / 380;
      this.at = [0, 1, 2].map((i) => q.p[i] + q.v[i] * f);
    }
    if (this.aim >= need) {
      this.fire(this.at, { who: this.m, aim: true, hurt: 2, hit: 0 });
      this.at = null;
      this.aim = 0;
      this.t = level(S, 3, 2.1, 1.6);
    }
  }
  // what he sees from the opening towards the square
  front(p) {
    return p[2] < this.p[2] - 1;
  }
  fire(aim, s) {
    const [x, y, z] = [this.p[0], this.p[1] + 0.3, this.p[2] - 1],
      S = this.S;
    if (s) S.G.threats.bullet(x, y, z, aim, 380, 0.07, s, true);
    else S.stage.shot(x, y, z, ...aim, false);
    S.stage.flash(x, y, z, 1);
    S.snd.cannon(x, y, z, 0.35);
    S.G.fx.emit(x, y, z - 0.4, 0, 0.6, -3, 0.2, 1.4, 0.9, [0.5, 0.48, 0.44], [0.4, 0.38, 0.35], 0.4, { drag: 3 });
  }
}

// ---- the bell ----
// It still goes by its clockwork. It swings up for two seconds, rings, and dies out.
class Bell {
  constructor(S) {
    this.S = S;
    const p = S.town.at.bell,
      g = new Geo().at(0, 0, 0);
    const prof = [[0.12, 0], [0.34, -0.1], [0.42, -0.42], [0.5, -0.72], [0.68, -0.98], [0.62, -1.0]];
    for (let i = 0; i < 18; i++)
      for (let j = 0; j < prof.length - 1; j++) {
        const P = (a, k) => [Math.cos((a / 18) * 6.2832) * prof[k][0], prof[k][1], -Math.sin((a / 18) * 6.2832) * prof[k][0]];
        g.quad(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j), j === 3 ? '#7d6a3a' : '#5c4f30');
      }
    g.cyl(0, -0.55, 0, 0.05, 0.9, '#2a2724', 6, 'y').cyl(0, -0.98, 0, 0.12, 0.16, '#2a2724', 8, 'y').box(0, 0.06, 0, 0.7, 0.16, 0.2, '#3a3024');
    this.o = S.stage.mesh(g, [p[0], p[1], p[2], 0]);
    this.p = p;
    this.a = 0;
    this.w = 0;
    this.t = 0;
    this.every = 21;
    this.len = level(S, 11, 9, 8);
    this.k = 0;
  }
  // seconds until the next time, 0 while it rings
  get left() {
    return this.ringing ? 0 : this.every - this.t;
  }
  get ringing() {
    return this.t >= this.every && this.t < this.every + this.len;
  }
  update(dt) {
    this.t += dt;
    if (this.t > this.every + this.len) this.t = 0;
    const on = this.t > this.every - 1.6 && this.t < this.every + this.len - 1.2;
    this.k += (on - this.k) * Math.min(1, dt * (on ? 1.6 : 0.8));
    this.ph = (this.ph || 0) + dt * 3.3;
    const a = Math.sin(this.ph) * 0.85 * this.k;
    if (this.ringing && Math.sign(Math.cos(this.ph)) !== this.side) {
      this.side = Math.sign(Math.cos(this.ph));
      this.toll();
    }
    this.o.rotation.x = a;
  }
  toll(v = 1) {
    const s = this.S.snd,
      p = this.p;
    for (const [f, k, d] of [[196, 0.5, 3.4], [392, 0.28, 2.4], [466, 0.22, 1.9], [588, 0.14, 1.4], [784, 0.12, 1], [1176, 0.06, 0.5]]) s.tone(...p, f, f * 0.998, d, k * 0.5 * v, 'sine', 0, 60);
    s.noise(...p, 2400, 900, 0.06, 0.12 * v, 'bandpass', 2, 60);
  }
}

// ---- how it is lost ----
const FAILS = {
  'lb.carrier': { text: 'The carrier caught up with the bus.', hint: 'Do not stop where it can see you. Hit it from behind to buy time.' },
  'lb.lane': { text: 'You led the bus in front of a parked carrier.', hint: 'School Lane is theirs. Try the narrow street with the washing.' },
  'lb.rocket': { text: 'You led the bus in front of a launcher.', hint: 'Fly ahead and look. Climb over the roofs and he stops, then take them first.' },
  'lb.tower': { text: 'He heard you coming.', hint: 'Go when the bell rings, straight in through the opening at the back.' },
  'lb.you': { text: 'You hit the bus.', hint: 'Start turning away before you are over it.' },
  'lb.drones': { text: 'You ran out of drones.', hint: 'Fly between the houses. Over the roofs everybody sees you.' },
};
function lose(S, id) {
  if (S.failed) return;
  const B = S.bus,
    v = B.v;
  // you are in there with them, and look out through the front window
  const I = S.stage.mesh(inside(), [0, 0, 0, 0]);
  I.position.set(0, 0, 0);
  v.o.add(I);
  v.hull.visible = false; // its windows are painted on the outside
  let t0 = 0;
  S.fail(id, {
    at: v,
    cam: { on: v, offset: [0.25, 2.02, 1.4], look: [0.5, -0.12, 10], fov: 0.62, shake: 0.03 },
    hit: 1.7,
    bang: () => {
      S.G.fx.blast(...B.at(0, 1.5, BUS.L / 2 + 1), 1.4, { metal: 1 });
    },
    live: (dt) => {
      if ((t0 -= dt) < 0) {
        t0 = 0.16;
        const a = B.at(rr(-7, 7), rr(2, 7), 34);
        S.stage.shot(...a, ...B.at(rr(-1, 1), rr(1, 2.6), 4), false);
        S.G.threats.fx.sparks(...B.at(rr(-1, 1), rr(1, 2.4), 5.2));
      }
    },
  });
}

// Everything goes to the graphics card in the first two pictures, also what is behind you: nothing may be made ready in the middle of a street
function warm(S) {
  const n = (S.warmed = (S.warmed || 0) + 1),
    l = S.town.meshes;
  if (n === 1) {
    for (const m of l) m.frustumCulled = false;
    ready(S.G);
    // made for the picture they are drawn in, or they would all be made again
    const r = S.G.r;
    if (r.compile && S.G.post.rt) {
      const was = r.getRenderTarget();
      r.setRenderTarget(S.G.post.rt);
      r.compile(S.G.scene, S.G.cam);
      r.setRenderTarget(was);
    }
  } else if (n === 4) for (const m of l) m.frustumCulled = true;
}

// ---- shared by the parts ----
const SAY = { hold: 'waiting at the corner', follow: 'on your trail', held: 'stopped short of the launcher', wait: 'waiting for you', lost: 'cannot see you', high: 'stopped, you are over the roofs', back: 'backing out', shut: 'the street is shut', none: 'waiting' };
const row = (S) => ['The bus', () => SAY[S.bus.f.state]],
  chase = (S) => ['The carrier', () => (S.hunter && S.hunter.v.alive ? (S.hunter.sees ? 'firing at the bus' : `${Math.round(dist(S.hunter.v, S.bus.v))} m behind the bus`) : 'not in sight')];
// under the bar with the bus: what he does now, so that you never have to look back
const told = (S) => {
  const f = S.bus.f,
    q = S.G.q.p,
    d = Math.round(Math.hypot(q[0] - S.bus.v.x, q[2] - S.bus.v.z)),
    t = SAY[f.state];
  return t[0].toUpperCase() + t.slice(1) + (/follow|wait|high/.test(f.state) && !S.G.q.dead ? `, ${d} m away` : '');
};
const aboard = (S) => Math.max(1, Math.ceil(WOUNDED * clamp(S.bus.life * 1.15, 0, 1)));
function goal(S, text, ...more) {
  S.G.obj = [[text, () => ''], row(S), ...more];
}
// from the hatch in the roof of the bus, down the street it stands in
function launch(S) {
  const r = S.bus.f.rig,
    p = r.tr.p,
    at = (m) => p[Math.max(0, Math.min(p.length - 1, Math.round(m / 0.25)))];
  // the first one hangs outside the garage and looks at him: that is who you are going to lead
  if (r.s < 10 && S.G.sent < 2) {
    const a = at(r.s + 19),
      b = at(r.s + 4);
    return { x: CX + a[0], z: CZ + a[1], yaw: Math.atan2(a[0] - b[0], a[1] - b[1]), v: 0.6, h: 2.6 };
  }
  let l = null;
  // from the street behind him, so that you fly in over his roof and see that he is there. Or from the hatch when a line is in the way
  for (const m of [-13, -11, -15, -9, 1.5, 0, 3, -2, 5]) {
    if (r.s + m < 6) continue;
    const a = at(Math.max(r.s, 6) + m),
      b = at(Math.max(r.s, 6) + m + 6),
      yaw = b === a || Math.hypot(b[0] - a[0], b[1] - a[1]) < 2 ? r.pose().yaw + Math.PI : Math.atan2(a[0] - b[0], a[1] - b[1]);
    for (const h of [4.8, 5.4]) {
      const o = { x: CX + a[0], z: CZ + a[1], yaw, v: 3, h };
      l ||= o;
      if (S.G.ops.launch.lane(o.x, o.z, o.yaw, o.v, h)) return o;
    }
  }
  return l;
}
// what the driver and the others say about where you are leading him
function* chatter(S) {
  const f = S.bus.f;
  let was = f.state,
    since = 0;
  while (true) {
    yield 0.25;
    if (f.state !== was) (was = f.state), (since = S.t);
    const t = S.t - since;
    if (f.saw && !S.told[f.saw.id]) (S.told[f.saw.id] = 1), S.say('lb.seen', { old: 3 });
    else if (f.state === 'held' && !S.told.held) (S.told.held = 1), S.say('lb.held', { old: 4 });
    else if (f.shut && !S.told[f.shut.id]) (S.told[f.shut.id] = 1), S.say(f.shut.why === 'low' ? 'lb.low' : 'lb.fallen', { now: 1 });
    else if (f.state === 'lost' && t > 2.5) S.aside('lb.lost', 24);
    else if (f.state === 'high' && t > 2.5) S.aside('lb.high', 24);
    if (S.bus.hitT && S.t - S.bus.hitT < 0.5 && !S.told.hit) (S.told.hit = 1), S.say('lb.lie', { now: 1 }), S.say('lb.hit', { old: 5 });
  }
}

export const LASTBUS = {
  id: 'lastbus',
  name: 'The Last Bus',
  line: 'It drives the street you lead it into.',
  brief: 'Day thirteen, evening. Ostrey falls tonight. One bus is still in there, with eleven wounded and Sabine. The driver cannot see around the corners. You can. Fly low and he drives your trail, however far ahead you are. Over the roofs he stops.',
  base: { x: CX + NODES.depot[0], z: CZ + NODES.depot[1], yaw: 0.7 },
  range: 110,
  hit: 0.85,
  grain: 0.6,
  tilt: 24,
  clips: TOWN((n, h) => [CX + n[0], h, CZ + n[1]], NODES),
  one: true, // one voice on the screen at a time
  fails: FAILS,
  start: () => ({}),
  build(S, id) {
    const st = S.stage,
      W = S.G.world;
    S.sky.start(DAY, EVENING);
    S.town = town(W);
    S.town.raise(st);
    townLight.uSunD.value.copy(W.sunDir);
    townLight.uSunC.value.setRGB(2.1, 0.98, 0.4);
    townLight.uSkyC.value.setRGB(0.36, 0.36, 0.42);
    townLight.uLift.value = 2.1;
    // the lamps that still burn: at the crossings where you have to choose
    S.lit = ['j1', 'j2', 'j3', 'ne', 'nw', 'j4', 'j7', 'j8'].map((n) => S.town.lamps.slice().sort((a, b) => Math.hypot(a[0] - CX - NODES[n][0], a[2] - CZ - NODES[n][1]) - Math.hypot(b[0] - CX - NODES[n][0], b[2] - CZ - NODES[n][1]))[0]).filter((l, i, a) => l && a.indexOf(l) === i);
    S.lit.forEach((l, i) => townLight.uWarm.value[i].set(l[0], l[1] - 0.4, l[2], 0.55));
    S.told = {};
    S.m.bus ||= { f: { r: [['yard', true]], s: 8, k: [] }, life: 1 };
    S.bus = new Bus(S, S.m.bus);
    S.launch = () => launch(S);
    // what you have seen waiting for him, he does not drive into. Unless he is in the middle of it already
    S.bus.f.halt = (R) => {
      const w = S.row;
      if (!w || !w.seen || !w.alive) return 1e9;
      const l = [w.a.m.x - CX, w.a.m.z - CZ],
        p = R.tr.p,
        near = (k) => Math.hypot(p[k][0] - l[0], p[k][1] - l[1]) < 41;
      let k = Math.min(p.length - 1, Math.ceil(R.s / 0.25));
      if (near(k)) return 1e9;
      while (k < p.length && !near(k)) k++;
      return k < p.length ? k * 0.25 : 1e9;
    };
    S.hunter = null;
    S.wrecks = [];
    // one of theirs, parked in School Lane with its gun towards the crossing
    const p = pointOn(STREETS.school, 50),
      v = S.U.vehicle('ifv', CX + p[0], CZ + p[1], Math.atan2(-p[2], -p[3]));
    v.d = { ...v.d, range: 95 };
    S.parked = { v, aim: 0, burst: 0, sees: false, t: 0 };
    S.bell = new Bell(S);
    S.sniper = id === 'done' ? null : new Sniper(S);
    // three at the end of Tanner's Row, behind what is left of a cart. They cover the row up to the bend
    S.row = id === 'way' ? new Ambush(S, { at: [9.5, -27.6], look: [28, -41], men: [[7.2, -29.2], [11.2, -25.6]], need: level(S, 2.4, 1.7, 1.3), rest: level(S, 8, 6, 5), hurt: level(S, 0.3, 0.4, 0.5) }) : null;
    // what burns
    for (const [u, w, k] of [[-58, -62, 1.3], [88, -50, 0.8], [20, 96, 1], [-104, -40, 0.7]]) st.burn(CX + u, CZ + w, k, W.height(CX + u, CZ + w) + 1, 1e9, 6);
    S.snd.ambience({ birds: 0.1, muffle: 0 });
  },
  tick(S, dt) {
    const B = S.bus;
    if (!B) return;
    if (S.failed) return;
    warm(S);
    S.bell.update(dt);
    S.sniper && S.sniper.update(dt);
    S.row && S.row.update(dt);
    // every carrier there has been
    if (S.hunter && !S.wrecks.includes(S.hunter)) S.wrecks.push(S.hunter);
    let slow = false;
    for (const h of S.wrecks) if (!h.v.alive) wreck(S, h, dt), (slow ||= h.near);
    B.f.slow = slow;
    const k = S.parked;
    if (k.v.alive) {
      if ((k.t -= dt) < 0) (k.t = 0.4), (k.sees = dist(k.v, B.v) < 70 && S.G.world.sees(k.v.x, k.v.y + 2.3, k.v.z, B.v.x, B.v.y + 2, B.v.z));
      shootBus(S, k, k.v, dt, 1.2);
    }
    for (const l of S.lit) S.sky.glow.add(...l, 0.6, [1.5, 0.85, 0.32], 0.35);
    if (B.life <= 0) lose(S, B.by === 'you' ? 'lb.you' : B.by === 'rocket' ? 'lb.rocket' : k.sees && B.by === 'carrier' && !(S.hunter && S.hunter.sees) ? 'lb.lane' : 'lb.carrier');
    else if (S.G.left <= 0 && S.G.lost && S.G.lost.t > 1.2 && !S.next && !S.wait) lose(S, 'lb.drones');
  },
  stake(S) {
    if (!S.bus) return null;
    const hit = S.bus.hitT && S.t - S.bus.hitT < 1;
    return { name: 'The bus', hold: S.bus.life, trend: hit ? -1 : 0, near: hit ? 'Under fire' : told(S), left: null };
  },
  skip(S, id) {
    if (id === 'bell') S.m.bus = { f: { r: [['yard', true], ['kiln', true], ['tanner', true], ['tanner2', true]], s: 126, k: [] }, life: 1 };
  },
  beats: [
    {
      // FIND A WAY. From the depot to the corner of the square. Three streets look right, one is.
      id: 'way',
      name: 'the way in',
      cp: true,
      drones: 4,
      *run(S) {
        const G = S.G,
          B = S.bus;
        S.place('Ostrey', 'Day 13, 18:40');
        S.snd.music('tense');
        goal(S, 'Lead the bus to the square', chase(S), ['Wounded on board', () => aboard(S)]);
        S.mark(() => S.row.seen && S.row.alive && { u: S.row.a.m, label: 'Launcher', up: 2 }, () => S.hunter && S.hunter.v.alive && S.seen && { u: S.hunter.v, label: 'Carrier', up: 3.2 }, () => ({ u: B.v, label: 'Bus', own: true, up: 3.6, side: true }), () => ({ ...world(NODES.ne), y: G.world.height(CX + NODES.ne[0], CZ + NODES.ne[1]) + 3, label: 'Square', side: true }));
        if (!S.shown) S.say('lb.eleven');
        S.say('lb.go');
        S.go(chatter(S), true);
        // the clock: they come down the north road
        S.go(
          (function* () {
            yield level(S, 12, 7, 5);
            S.hunter = new Hunter(S);
            S.seen = true;
            S.say('lb.behind', { old: 6 });
            S.say('lb.rear', { old: 5 });
            for (let n = 0; n < 2; n++) {
              yield () => !S.hunter.v.alive;
              yield level(S, 26, 19, 15);
              S.hunter = new Hunter(S);
              S.say('lb.another', { old: 6 });
            }
          })(),
        );
        S.go(
          (function* () {
            yield () => !G.q.dead && Math.hypot(G.q.p[0] - S.parked.v.x, G.q.p[2] - S.parked.v.z) < 62 && G.world.sees(...G.q.p, S.parked.v.x, S.parked.v.y + 2, S.parked.v.z);
            S.say('lb.school', { old: 4 });
            B.f.known.add('school');
            yield () => !S.parked.v.alive;
            B.f.known.delete('school');
          })(),
        );
        S.go(
          (function* () {
            yield () => S.row.seen;
            S.say('lb.row', { now: 1 });
            yield () => !S.row.alive;
            yield 0.5;
            S.say('lb.rowclear', { old: 5 });
          })(),
        );
        const r = B.f.rig;
        yield () => B.f.street.id === 'tanner2' && r.s > r.tr.end[r.leg] - 13;
        S.note('at the square');
        S.m.bus = B.save();
        yield 0.6;
      },
    },
    {
      // THE BELL. He sees the square and hears the rest. The opening at the back of the belfry is the only way to him.
      id: 'bell',
      name: 'the bell tower',
      cp: true,
      drones: 4,
      *run(S) {
        const G = S.G,
          B = S.bus,
          b = S.town.at.belfry;
        S.m.bus = B.save();
        S.snd.music('pulse');
        goal(S, 'Clear the bell tower', ['The bell', () => (S.bell.ringing ? 'ringing, go in' : `rings in ${Math.ceil(S.bell.left)} s`)], chase(S), ['Wounded on board', () => aboard(S)]);
        // the first ring is for the one who hurries. The next one comes after the carrier
        if (!S.bell.ringing) S.bell.t = S.bell.every - level(S, 16, 13, 12);
        S.mark(() => S.hunter && S.hunter.v.alive && { u: S.hunter.v, label: 'Carrier', up: 3.2 }, () => S.sniper.alive && { u: S.sniper.m, label: 'Marksman', up: 1.2 }, () => ({ u: B.v, label: 'Bus', own: true, up: 3.6, side: true }));
        S.say('lb.tower');
        S.say('lb.square');
        S.say('lb.bell', { old: 14 });
        // the clock: it comes on slowly, feeling its way round the corners
        B.f.hold = true;
        const slow = level(S, 1.5, 2.1, 2.5);
        if (S.hunter && S.hunter.v.alive) {
          S.hunter.pace = slow;
          S.hunter.hold = 5;
          if (dist(S.hunter.v, B.v) < 60 && !G.world.sees(...G.q.p, S.hunter.v.x, S.hunter.v.y + 2, S.hunter.v.z)) S.hunter.rig.move(dist(S.hunter.v, B.v) - 60), S.hunter.put();
        } else S.hunter = new Hunter(S, { s: 46, hold: 3, pace: slow });
        S.seen = true;
        if (!S.threads.some((t) => t.keep)) S.go(chatter(S), true);
        S.go(
          (function* () {
            while (S.sniper.alive) {
              yield () => S.bell.ringing;
              S.aside('lb.rings', 15);
              yield () => !S.bell.ringing;
              S.aside('lb.quiet', 30);
            }
          })(),
        );
        // from behind, through the opening away from the square. Whoever misses it is right in front of him
        S.gaps([{ id: 'belfry', x: b[0], y: b[1] + 1.6, z: b[2] + 3.2, yaw: 0, w: 2.4, h: 3.2, name: 'Belfry' }], {
          line: '',
          start: S.launch,
          deny: { half: 9, deep: 12, by: (g, p, dt) => heard(S, p, dt, 1) },
        });
        S.go(ears(S));
        yield () => !S.sniper.alive;
        G.gaps.clear();
        S.note('tower clear');
        G.left = Math.max(G.left, 2); // the one that took the tower may have been the last
        B.f.hold = false;
        B.f.forget();
        S.say('lb.clear', { now: 1 });
        S.say('lb.across', { old: 8 });
        S.snd.music('rise');
        goal(S, 'Lead the bus across the square', chase(S), ['Wounded on board', () => aboard(S)]);
        S.mark(() => ({ ...world(NODES.j7), y: G.world.height(CX + NODES.j7[0], CZ + NODES.j7[1]) + 3, label: 'Market Street' }), () => ({ u: B.v, label: 'Bus', own: true, up: 3.6, side: true }));
        const r = B.f.rig;
        yield () => /^sq/.test(B.f.street.id) && r.route[r.leg + 1] === undefined ? r.s > r.tr.len - 16 : /market|hall/.test(B.f.street.id);
        S.note('across');
        S.m.bus = B.save();
        yield 1.5;
      },
    },
  ],
};
// He has heard you: he turns round, and at that range he does not miss
function heard(S, p, dt, now) {
  const s = S.sniper;
  if (!s.alive || S.G.q.dead) return;
  s.turn = (s.turn || 0) + dt;
  s.m.yaw += clamp(Math.atan2(p[0] - s.p[0], p[2] - s.p[2]) - s.m.yaw, -7 * dt, 7 * dt);
  if (s.turn < (now ? 0.25 : 0.55)) return;
  s.turn = 0;
  s.fire(p.slice(), { who: s.m, aim: true, hurt: 9, hit: 0 });
  if (S.G.ops.launch.guard <= 0) S.G.lose('shot');
}
// Behind the tower he listens. The bell covers you, and so do the roofs when you are lower than them and far off
function* ears(S) {
  const G = S.G,
    s = S.sniper;
  let t = 0;
  while (s.alive) {
    yield 0.1;
    const q = G.q,
      d = Math.hypot(q.p[0] - s.p[0], q.p[1] - s.p[1], q.p[2] - s.p[2]);
    // straight at him from the square: he looks right at you, and at that range he does not miss
    const f = !q.dead && s.front(q.p) && d < 27 && G.world.sees(s.p[0], s.p[1] + 0.3, s.p[2] - 0.9, ...q.p);
    s.close = f ? (s.close || 0) + 0.1 : 0;
    if (s.close > level(S, 0.6, 0.4, 0.3)) {
      s.close = 0;
      heard(S, q.p, 1, 1);
      continue;
    }
    if (q.dead || S.bell.ringing || d > 34 || s.front(q.p) || !G.world.sees(s.p[0], s.p[1] + 0.8, s.p[2] + 1.6, ...q.p)) {
      t = Math.max(0, t - 0.1);
      continue;
    }
    t += 0.1;
    if (t > level(S, 0.9, 0.55, 0.4)) heard(S, q.p, 1, 1), (t = 0);
  }
}
