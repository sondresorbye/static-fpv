// The Last Bus. A town falls this evening, and one bus with wounded is left in it. It drives by itself, and you clear the road ahead of it.
// The plan is docs/town.md, the streets are townmap.js, the driver is follow.js, the houses are town.js.
import { RedLight } from './redlight.js';
import { clamp, Geo } from '../util.js';
import { rr } from './stage.js';
import { town, townLight } from './town.js';
import { CX, CZ, STREETS, NODES, BUS, EVENINGS, evening, Rig, pointOn, track } from './townmap.js';
import { Bus } from './bus.js';
import { Ambush } from './ambush.js';
import { FAILS, WOUNDED, aboard, dist, goal, level, lose, mend, told } from './busride.js';
import { RAID, stock } from './raids.js';
import { gate, GATE } from './gate.js';
import { GunTruck } from './trucks.js';
import { TOWN } from './clipplan.js';
// low sun in the west and north-west: it comes in along the roofs and over the square, and most streets are in the shade
const DAY = { top: [0.045, 0.095, 0.19], hor: [0.85, 0.38, 0.16], air: [0.36, 0.23, 0.16], sun: [1, 0.5, 0.22], sky: [0.62, 0.68, 0.9], i: 4.6, h: 0.66, fog: 0.0018, cov: 0.1, cum: 0.42, wisp: 1, cl: [0.4, 0.26], az: 3.62, el: 0.13, wind: 2.5, turb: 0.3, exp: 1.08, sat: 0.98 };
const EVENING = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: DAY.air, d: DAY.fog, mist: 0.08, exp: DAY.exp, murk: 1e9, wind: DAY.wind, turb: DAY.turb };

// ---- the carrier that comes after the bus, on the same streets ----
export class Hunter {
  constructor(S, o = {}) {
    this.S = S;
    this.from = o.from || null; // the streets it comes by, when it is not from the depot
    this.rig = new Rig(this.way(), 6);
    this.rig.move((o.s || 6) - 6);
    const v = (this.v = S.U.vehicle('ifv', CX, CZ, 0));
    v.d = { ...v.d, range: 60 };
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
  way() {
    return this.from || [[STREETS.behind, true], ...this.S.bus.f.rig.route.slice(1)];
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
      const r = this.way(),
        i = R1.leg;
      if (r.length > i + 1 && R1.route.slice(0, i + 1).every((l, k) => l[0] === r[k][0]) && R1.s <= R1.tr.free[i] + 0.3) R1.reroute(r);
      else if (R1.route.length === r.length - 1 && R1.route.every((l, k) => l[0] === r[k][0])) R1.reroute(r);
      this.sees = !this.mute && d < 62 && S.G.world.sees(v.x, v.y + 2.3, v.z, B.v.x, B.v.y + 2, B.v.z);
    }
    const stop = this.sees && d < 46,
      want = stop || d < 24 || this.hold > 0 ? 0 : this.pace || level(S, 3.8, 4.7, 6);
    this.hold -= dt;
    this.sp += clamp(want - this.sp, -4 * dt, 1.6 * dt);
    if (this.sp > 0.02) R1.move(Math.min(this.sp * dt, Math.max(0, R1.tr.free[R1.route.length - 1] - R1.s))), this.put();
    shootBus(S, this, v, dt, level(S, 3.4, 2.6, 1.6));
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
  // the bus in its own frame: x across, z along. How much room it takes there depends on how it stands
  const bc = Math.cos(B.v.yaw),
    bs = Math.sin(B.v.yaw),
    dx = v.x - B.v.x,
    dz = v.z - B.v.z,
    x = dx * bc - dz * bs,
    z = dx * bs + dz * bc,
    a = v.yaw - B.v.yaw,
    ca = Math.abs(Math.cos(a)),
    sa = Math.abs(Math.sin(a)),
    [vw, , vl] = v.d.size,
    over = BUS.W / 2 + (ca * vw + sa * vl) / 2 + 0.05 - Math.abs(x),
    far = Math.abs(z) - BUS.L / 2 - (sa * vw + ca * vl) / 2;
  h.near = far < 0.7 && over > -0.4;
  // he stands with the bumper against it until it gives
  h.block = far < 0.7 && over > 0.12 && z > 0;
  if (far > 0.7 || over <= 0) return;
  h.side ||= x < 0 ? -1 : 1;
  const k = Math.min(over, 2.2 * dt) * h.side;
  v.x += bc * k;
  v.z -= bs * k;
  v.yaw -= Math.sin(2 * a) * 0.5 * dt * 0.8; // it turns along the bus as it slides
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
  B.hurt(level(S, 0.011, 0.016, 0.02) , 'carrier');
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
    this.every = 40;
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

// from the hatch in the roof of the bus, down the street it stands in
function launch(S) {
  if (S.fpv && S.fpv.on) return S.fpv.from();
  const r = S.bus.f.rig,
    p = r.tr.p,
    at = (m) => p[Math.max(0, Math.min(p.length - 1, Math.round(m / 0.25)))];
  // the first one hangs in front of the garage, looking down the road he will take
  if (r.s < 10 && S.G.sent < 2) {
    const a = at(r.s + 7),
      b = at(r.s + 20);
    return { x: CX + a[0], z: CZ + a[1], yaw: Math.atan2(a[0] - b[0], a[1] - b[1]), v: 0.6, h: 3 };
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
// the way he takes each evening, see EVENINGS
export const WAYS = [[['canal', true], ['rope', true]], [['canal', true], ['lane', true], ['kiln', true]], [['weir', true], ['school', false]]].map((w) => [['yard', true], ...w, ['tanner', true], ['tanner2', true]]);
// where he stands when a part begins, metres along his way
const SPOT = { bell: (t) => t.len - 9, hunter: (t) => t.len - 16, gate: (t) => t.end[0] + 112 };
// A street they have closed: blocks of concrete, beams and what they found. You go over it, the bus does not
function bar(S, s) {
  const W = S.G.world,
    [u, v, dx, dz] = pointOn(s, (s.stop + s.past) / 2),
    yaw = Math.atan2(dx, dz),
    y = W.height(CX + u, CZ + v),
    g = new Geo().at(0, 0, 0),
    n = Math.round(s.w / 1.7);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 1.7;
    g.box(x, 0.5, (i % 2) * 0.35, 1.5, 1.1, 0.9, i % 3 ? '#8d887c' : '#7b766b', 0.96, 0.6);
    if (i % 2) g.box(x - 0.8, 1.28, 0.1, 1.4, 0.5, 0.7, '#857f73', 0.96, 0.7);
  }
  for (const [x, a, r] of [[-1.4, 0.3, 0.7], [1.2, -0.4, -0.75], [0.1, 0.1, 0.68]]) {
    g.at(x, 1, -0.9, a, 0, r).box(0, 0, 0, 0.16, 2.6, 0.16, '#4a3b30').at(x, 1, -0.9, a + 1.2, 0, -r).box(0, 0, 0, 0.16, 2.6, 0.16, '#54382b');
  }
  g.at(0, 0, 0).box(0, 1.9, 0.2, s.w * 0.7, 0.22, 0.05, '#a63a26').box(0, 1.9, 0.235, s.w * 0.5, 0.08, 0.02, '#d8d2c2');
  S.stage.mesh(g, [CX + u, y, CZ + v, yaw]);
  S.stage.solid(CX + u, y - 0.3, CZ + v, s.w * 0.94, 1.8, 1.3, yaw);
}

export const LASTBUS = {
  id: 'lastbus',
  name: 'The Last Bus',
  line: 'It drives by itself. You clear the road.',
  brief: 'Day sixteen, evening. Ostrey falls tonight. One bus is still in there, with eleven wounded and Sabine. It drives by itself, and it stops for nothing but a gun. Fly ahead of it and take out what is in its way.',
  base: { x: CX + NODES.depot[0], z: CZ + NODES.depot[1], yaw: 0 },
  range: 110,
  hit: 0.85,
  grain: 0.6,
  tilt: 24,
  clips: TOWN((n, h) => [CX + n[0], h, CZ + n[1]], NODES),
  one: true, // one voice on the screen at a time
  fails: FAILS,
  map: { STREETS, CX, CZ, track }, // for the pilots in test/buspilot.js
  start: () => ({}),
  build(S, id) {
    S.red = new RedLight(S);
    const st = S.stage,
      W = S.G.world;
    S.sky.start(DAY, EVENING);
    S.town = town(W);
    S.town.raise(st);
    townLight.uSunD.value.copy(W.sunDir);
    townLight.uSunC.value.setRGB(2.1, 0.98, 0.4);
    townLight.uSkyC.value.setRGB(0.36, 0.36, 0.42);
    townLight.uLift.value = 2.1;
    townLight.uLit.value = 1;
    // the lamps that still burn, at the crossings
    S.lit = ['e0', 'e1', 'm1', 'j2', 'j3', 'ne', 'j7', 'j8'].map((n) => S.town.lamps.slice().sort((a, b) => Math.hypot(a[0] - CX - NODES[n][0], a[2] - CZ - NODES[n][1]) - Math.hypot(b[0] - CX - NODES[n][0], b[2] - CZ - NODES[n][1]))[0]).filter((l, i, a) => l && a.indexOf(l) === i);
    S.lit.forEach((l, i) => townLight.uWarm.value[i].set(l[0], l[1] - 0.4, l[2], 0.55));
    S.told = {};
    S.m.bus ||= { f: { r: [['yard', true]], s: 8 }, life: 1 };
    // which way he takes this evening, and which streets are barred. The same when a part is flown again
    S.m.eve ??= Math.floor(Math.random() * EVENINGS.length);
    const E = (S.eve = evening(S.m.eve)),
      nr = LASTBUS.beats.findIndex((b) => b.id === id);
    for (const s of [STREETS[E.bar], STREETS.school2]) bar(S, s);
    S.bus = new Bus(S, S.m.bus);
    S.launch = () => launch(S);
    // what waits for him he does not drive into. Unless he is in the middle of it already
    S.bus.f.halt = (R) => {
      const p = R.tr.p,
        k0 = Math.min(p.length - 1, Math.ceil(R.s / 0.25));
      let e = 1e9;
      for (const w of S.rows) {
        if (w.part !== S.beat.id || !w.alive) continue;
        const l = [w.a.m.x - CX, w.a.m.z - CZ],
          near = (k) => Math.hypot(p[k][0] - l[0], p[k][1] - l[1]) < w.o.reach + 10 && w.covers(p[k]);
        let k = k0;
        if (near(k)) continue;
        while (k < p.length && !near(k)) k++;
        if (k < p.length) e = Math.min(e, k * 0.25 - 3); // short of it: on the edge he would count as in it
      }
      // and not into the muzzle of a gun
      for (const t of S.trucks) if (t.v.alive) e = Math.min(e, Math.max(R.s, t.s - 24));
      return e;
    };
    S.hunter = null;
    S.leaving = false;
    S.wrecks = [];
    S.trucks = [];
    S.took = 0;
    S.bell = new Bell(S);
    S.sniper = nr > 1 ? null : new Sniper(S);
    // three at the end of Tanner's Row, behind what is left of a cart. They cover the row up to the bend
    S.rows = [];
    S.row = nr < 1 ? new Ambush(S, { part: 'way', at: [9.5, -27.6], look: [28, -41], men: [[7.2, -29.2], [11.2, -25.6]], need: level(S, 2.6, 2, 1.5), rest: level(S, 8, 6.5, 5), hurt: level(S, 0.3, 0.38, 0.5) }) : null;
    S.row && S.rows.push(S.row);
    S.fpv && S.fpv.free();
    S.shells = S.fpv = null;
    stock(st.g);
    gate(S);
    // what burns
    for (const [u, w, k] of [[-58, -62, 1.3], [88, -50, 0.8], [20, 96, 1], [-104, -40, 0.7]]) st.burn(CX + u, CZ + w, k, W.height(CX + u, CZ + w) + 1, 1e9, 6);
    S.snd.ambience({ birds: 0.1, muffle: 0 });
  },
  tick(S, dt) {
    const B = S.bus;
    if (!B) return;
    if (S.failed) return;
    S.bell.update(dt);
    S.sniper && S.sniper.update(dt);
    for (const w of S.rows) if (w.part === S.beat.id) w.update(dt);
    S.shells && S.shells.update(dt);
    S.fpv && S.fpv.update(dt);
    // a drone that takes one of theirs is well spent: another one is sent up for it
    const n = S.trucks.filter((t) => !t.v.alive).length + S.wrecks.filter((h) => h.pace !== undefined && !h.v.alive).length + (S.row && !S.row.alive ? 1 : 0);
    if (n > (S.took || 0) && S.G.lost) S.G.left++;
    S.took = n;
    // every carrier there has been
    if (S.hunter && !S.wrecks.includes(S.hunter)) S.wrecks.push(S.hunter);
    let slow = false;
    for (const h of S.wrecks) if (!h.v.alive) wreck(S, h, dt), (slow ||= h.block ? 2 : h.near && 1);
    if (!S.leaving) B.f.slow = slow;
    for (const l of S.lit) S.sky.glow.add(...l, 0.6, [1.5, 0.85, 0.32], 0.35);
    if (B.life <= 0) lose(S, { you: 'lb.you', rocket: 'lb.rocket', fpv: 'lb.fpv', truck: 'lb.truck' }[B.by] || (S.beat.id === 'gate' ? 'lb.late' : 'lb.carrier'));
    else if (S.G.left <= 0 && S.G.lost && S.G.lost.t > 1.2 && !S.next && !S.wait) lose(S, S.beat.id === 'gate' ? 'lb.gate' : 'lb.drones');
  },
  close(S) {
    S.fpv && S.fpv.free();
    S.fpv = null;
  },
  stake(S) {
    if (!S.bus) return null;
    const hit = S.bus.hitT && S.t - S.bus.hitT < 1;
    return { name: 'The bus', hold: S.bus.life, trend: hit ? -1 : 0, near: hit ? 'Under fire' : told(S), left: null };
  },
  skip(S, id) {
    S.m.eve ??= 0;
    const r = { bell: WAYS[S.m.eve], hunter: [...WAYS[S.m.eve], ['sqd', true]], gate: [['market', true], ['south', true]] }[id];
    if (r) S.m.bus = { f: { r, s: SPOT[id](track(r.map(([i, f]) => [STREETS[i], f]))) }, life: 1 };
  },
  beats: [
    {
      // CLEAR THE ROAD. He drives from the depot to the corner of the square, and does not stop unless he has to. Something new is on
      // his road every ten or fifteen seconds. Which streets he takes is dealt each evening.
      id: 'way',
      name: 'the way in',
      cp: true,
      drones: 8,
      *run(S) {
        const G = S.G,
          B = S.bus,
          f = B.f,
          r = f.rig;
        f.set(WAYS[S.m.eve].map(([i, d]) => [STREETS[i], d]));
        f.goal = SPOT.bell(r.tr);
        f.pace = level(S, 4, 4.6, 5.2);
        const L = f.goal,
          go = r.s;
        S.place('The Last Bus', 'Day sixteen, 18:40. Ostrey.');
        S.snd.music('tense');
        goal(S, 'Clear the road ahead of the bus', ['Wounded on board', () => aboard(S)]);
        S.mark(...threats(S), bus(S));
        S.say('lb.eleven');
        S.say('lb.drive');
        S.go(hits(S), true);
        const truck = (say, o) => (new GunTruck(S, 95), S.say(say, { now: 1, ...o }));
        S.go(
          (function* () {
            yield level(S, 6, 5, 4);
            truck('lb.g.first');
            // they come up the south road
            yield () => r.s > go + (L - go) * 0.27;
            S.hunter = new Hunter(S, { s: 14, pace: level(S, 3, 3.6, 4.6) });
            S.say('lb.behind', { now: 1 });
            S.say('lb.rear', { old: 5 });
            yield () => r.s > go + (L - go) * 0.5;
            yield [() => !S.trucks.some((t) => t.v.alive), 9];
            truck('lb.g.more');
          })(),
        );
        S.go(
          (function* () {
            const m = S.row.a.m;
            yield () => S.row.seen || Math.hypot(m.x - B.v.x, m.z - B.v.z) < 75;
            S.row.seen = true;
            S.say('lb.row', { now: 1 });
            yield () => !S.row.alive;
            yield 0.5;
            S.say('lb.rowclear', { old: 5 });
            yield 1.5;
            yield () => r.s > L - 24;
            f.set([...r.route, [STREETS.sqd, true]]); // it comes from the square
            truck('lb.g.square');
          })(),
        );
        // over when the last of them is out, and not when he is there
        yield () => S.trucks.length > 2 && r.s > L - 26 && !S.row.alive && !S.trucks.some((t) => t.v.alive);
        S.note('at the square');
        f.hold = true;
        yield 0.6;
        S.m.bus = B.save();
      },
    },
    {
      // THE TOWER. He sees the square and everything in front of him. The opening at the back of the belfry is the way to him.
      id: 'bell',
      name: 'the bell tower',
      cp: true,
      drones: 5,
      *run(S) {
        const G = S.G,
          B = S.bus,
          f = B.f,
          r = f.rig,
          b = S.town.at.belfry;
        mend(S);
        S.snd.music('pulse');
        goal(S, 'Hit the marksman from behind', ['Wounded on board', () => aboard(S)]);
        S.mark(...threats(S), bus(S)); // he has the frame around the opening
        S.say('lb.tower', { now: 1 });
        S.say('lb.t.back', { old: 9 });
        f.hold = true;
        f.set([...r.route.slice(0, r.leg + 1), [STREETS.sqd, true]]);
        // the clock: a carrier feels its way round the corners behind him
        const slow = level(S, 1.5, 2.1, 2.6);
        if (S.hunter && S.hunter.v.alive) {
          S.hunter.pace = slow;
          S.hunter.hold = 6;
          if (dist(S.hunter.v, B.v) < 62 && !G.world.sees(...G.q.p, S.hunter.v.x, S.hunter.v.y + 2, S.hunter.v.z)) S.hunter.rig.move(dist(S.hunter.v, B.v) - 62), S.hunter.put();
        } else {
          S.hunter = new Hunter(S, { s: 46, hold: 4, pace: slow });
          S.go(
            (function* () {
              yield 14;
              S.say('lb.another', { old: 6 });
            })(),
          );
        }
        if (!S.threads.some((t) => t.keep)) S.go(hits(S), true);
        // from behind, through the opening away from the square. Whoever misses it is right in front of him
        S.gaps([{ id: 'belfry', x: b[0], y: b[1] + 1.6, z: b[2] + 3.2, yaw: 0, w: 2.4, h: 3.2, name: 'Marksman' }], {
          line: '',
          start: S.launch,
          deny: { half: 9, deep: 12, by: (g, p, dt) => heard(S, p, dt, 1) },
        });
        S.go(front(S));
        yield () => !S.sniper.alive;
        G.gaps.clear();
        S.note('tower clear');
        G.left = Math.max(G.left, 3); // the one that took the tower may have been the last
        f.hold = false;
        f.pace = level(S, 5, 5.6, 6);
        f.goal = SPOT.hunter(r.tr);
        S.say('lb.clear', { now: 1 });
        S.say('lb.across', { old: 8 });
        S.snd.music('rise');
        goal(S, 'Clear the road across the square', ['Wounded on board', () => aboard(S)]);
        S.mark(...threats(S), bus(S));
        yield 1.5;
        const n = S.trucks.length;
        yield () => r.s > f.goal - 40;
        f.set([...r.route, [STREETS.market, true]]); // it comes up Market Street
        new GunTruck(S, 95);
        S.say('lb.g.square', { old: 4 });
        yield () => S.trucks.length > n && !S.trucks.some((t) => t.v.alive);
        S.note('across');
        S.m.bus = B.save();
        yield 0.5;
      },
    },
    RAID,
    GATE,
  ],
  finish(S, D) {
    // for the last morning: how many of them did not come out
    D.facts.left = Math.max(0, WOUNDED - aboard(S));
  },
  report: (S) => ({ text: S.failed ? 'The bus did not get out of Ostrey.' : 'The last bus is out of Ostrey.', top: [[`${S.failed ? 0 : aboard(S)} of ${WOUNDED} wounded brought out`, S.failed]] }),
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
// Straight at him from the square: he looks right at you, and at that range he does not miss
function* front(S) {
  const G = S.G,
    s = S.sniper;
  while (s.alive) {
    yield 0.1;
    const q = G.q,
      f = !q.dead && s.front(q.p) && Math.hypot(q.p[0] - s.p[0], q.p[1] - s.p[1], q.p[2] - s.p[2]) < 27 && G.world.sees(s.p[0], s.p[1] + 0.3, s.p[2] - 0.9, ...q.p);
    s.close = f ? (s.close || 0) + 0.1 : 0;
    if (s.close > level(S, 0.6, 0.4, 0.3)) (s.close = 0), heard(S, q.p, 1, 1);
  }
}
// ---- what stands on the picture: everything that is on his road, and him ----
function threats(S) {
  return [
    () => {
      const t = S.trucks.find((t) => t.v.alive);
      return t && { u: t.v, label: 'Gun truck', up: 3 };
    },
    () => S.row && S.beat.id === 'way' && S.row.seen && S.row.alive && { u: S.row.a.m, label: 'Launcher', up: 2 },
    () => S.hunter && S.hunter.v.alive && { u: S.hunter.v, label: 'Carrier', up: 3.2 },
  ];
}
const bus = (S) => () => ({ u: S.bus.v, label: 'Bus', own: true, up: 3.6, side: true });
// what they say in there when it is hit, and when he has to stop
function* hits(S) {
  const f = S.bus.f;
  while (true) {
    yield 0.25;
    if (S.bus.hitT && S.t - S.bus.hitT < 0.5 && !S.told.hit) (S.told.hit = 1), S.say('lb.lie', { old: 3 });
    else if (f.state === 'held' && !S.told.held) (S.told.held = 1), S.say('lb.held', { old: 4 });
  }
}
