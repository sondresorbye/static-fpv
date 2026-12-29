import * as T from 'three';
import { clamp } from './util.js';
import { woodAt } from './world.js';
import { play, whistle } from './hitsound.js';
import { droneModel, droneMaterial, paintMaterial } from './drone3d.js';
import { STD } from './parts.js';
import { FRAMES } from './quad.js';
import { YES } from './input.js';
// Support from command. Earned by hits, called in over the radio.
export const KINDS = [
  { id: 'watch', need: 3, name: 'Overwatch' },
  { id: 'swarm', need: 5, name: 'Drone swarm' },
  { id: 'arty', need: 8, name: 'Artillery' },
];
const CYCLE = 8, // after the last one it starts over
  WATCH = 20,
  FALL = 5, // seconds from the call to the first shell
  SHELLS = 8,
  SPREAD = 11,
  SAFE = 27; // metres from the mark to our own men
export class Support {
  constructor(G) {
    this.G = G;
    const skin = droneMaterial();
    paintMaterial(skin, 'std');
    const one = droneModel('strike', FRAMES.strike, STD, skin);
    one.spin(true);
    this.meshes = [0, 1, 2].map((i) => {
      const m = i ? one.clone() : one;
      m.visible = false;
      m.scale.setScalar(1.25);
      G.scene.add(m);
      return m;
    });
    this.reset();
  }
  reset() {
    this.stock = { watch: 0, swarm: 0, arty: 0 };
    this.row = 0;
    this.drones = [];
    this.salvo = null;
    this.aim = null;
    this.wish = null;
    this.sw = null;
    this.told = 0;
    this.G.uav && (this.G.uav.live = 0);
    for (const m of this.meshes) m.visible = false;
  }
  get busy() {
    return this.drones.length > 0 || !!this.salvo;
  }
  // The switch on the radio takes the heaviest that is ready.
  get best() {
    return [...KINDS].reverse().find((k) => this.stock[k.id]);
  }
  add(n) {
    const a = this.row,
      G = this.G;
    this.row += n;
    for (const k of KINDS)
      for (let s = k.need; s <= this.row; s += CYCLE)
        if (s > a) {
          this.stock[k.id] = Math.min(2, this.stock[k.id] + 1);
          play(G.snd, 'ready', 0, 0.55);
          G.bus.emit('reward', { id: k.id });
          this.fresh = { id: k.id, t: 0 };
        }
  }
  // {have, need} towards the next one of this kind
  progress(k) {
    let s = k.need;
    while (s <= this.row) s += CYCLE;
    return { have: clamp(this.row - (s - k.need), 0, k.need), need: k.need };
  }
  refuse(id) {
    play(this.G.snd, 'deny');
    this.G.ops.radio.say(id, { wait: 0 });
  }
  input(c) {
    const G = this.G,
      I = G.input,
      K = I.keys;
    if (this.asks) {
      // between two drones, with a radio that has no switch for it: he says yes to it, and it comes with the next drone
      if (G.lost.t > 0.35 && this.shown !== G.lost) {
        this.shown = G.lost;
        G.camp.hint(`<b>${YES}</b>: ${this.best.name.toLowerCase()}`, 3);
      }
      if (I.yes) {
        this.wish = { id: this.best.id, t: 0 };
        play(G.snd, 'ready', 0, 0.55);
        G.camp.hint('');
      }
    }
    // between two drones: keep the key press for the next one
    if (G.q.dead || G.ops.launch.hold) return void (this.aim = null);
    if (this.wish) this.grant();
    const key = (n) => [I.hitKey('Digit' + n), I.hitKey('Numpad' + n)].some(Boolean);
    const on = c.reward === true,
      up = on && this.sw === false,
      down = !on && this.sw === true;
    this.sw = c.reward === null || c.reward === undefined ? null : on;
    const b = up ? this.best : null;
    if (key(1) || (b && b.id === 'watch')) this.watch();
    if (key(2) || (b && b.id === 'swarm')) this.swarm();
    if (key(3) || (b && b.id === 'arty')) {
      if (this.stock.arty) this.aim = { sw: !!b, ok: false, t: 0 };
    }
    const A = this.aim;
    if (!A) return;
    A.t += 1;
    this.point(A);
    // hold to aim, let go to call it in. A tap marks what is in the sight right now.
    if (A.sw ? down : !K.Digit3 && !K.Numpad3) {
      this.aim = null;
      this.arty(A);
    }
  }
  // Is the question on the screen: something is ready, and he has no switch and no key at hand
  get asks() {
    const G = this.G,
      I = G.input;
    return !!(G.lost && G.left > 0 && !this.wish && this.best && I.hasRadio && !I.forceKeys && !(I.cal && I.cal.reward));
  }
  // What he said yes to between the drones. It waits for something to hit, and the shells go where the call is
  grant() {
    const G = this.G,
      W = this.wish;
    if (!W.t++) G.camp.hint('');
    if (!this.stock[W.id] || W.t > 900) return void (this.wish = null);
    if (W.t < 30) return;
    if (W.id === 'watch') {
      if (G.uav.live > 0) return;
      this.watch();
    } else if (W.id === 'swarm') {
      if (this.drones.length || !this.target({ p: G.q.p })) return;
      this.swarm();
    } else {
      const g = G.ops.launch.goal(),
        near = [...G.units.enemies(), ...G.units.vehicles.filter((v) => v.alive && !v.own)]
          .filter((m) => Math.hypot(m.x - g.x, m.z - g.z) < 90 && this.clear(m.x, m.z, SAFE))
          .sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0];
      if (this.salvo || !near) return;
      this.arty({ x: near.x, y: G.world.base(near.x, near.z), z: near.z, ok: true });
    }
    this.wish = null;
  }
  // Where the sight meets the ground or a building.
  point(A) {
    const G = this.G,
      W = G.world,
      c = G.cam.position,
      f = new T.Vector3(0, 0, -1).applyQuaternion(G.cam.quaternion),
      p = [c.x, c.y, c.z];
    let s = 4;
    for (; s < 340; s += 2.5) {
      for (let i = 0; i < 3; i++) p[i] = [c.x, c.y, c.z][i] + [f.x, f.y, f.z][i] * s;
      if (p[1] < W.base(p[0], p[2]) + 0.3 || W.collide(p.slice(), [0, 0, 0], 0.3)) break;
    }
    if (s > 260) {
      // Looking at the horizon, as a drone with a tilted camera mostly does: the closest enemies that way, or straight ahead.
      const l = Math.hypot(f.x, f.z) || 1,
        X = f.x / l,
        Z = f.z / l;
      let b = null,
        bd = 260;
      for (const m of [...G.units.enemies(), ...G.units.vehicles.filter((v) => v.alive && !v.own)]) {
        const x = m.x - c.x,
          z = m.z - c.z,
          on = x * X + z * Z;
        if (on > 25 && on < bd && Math.abs(x * Z - z * X) < 10 + on * 0.33 && this.clear(m.x, m.z, SAFE)) {
          bd = on;
          b = m;
        }
      }
      p[0] = b ? b.x : c.x + X * 130;
      p[2] = b ? b.z : c.z + Z * 130;
    }
    A.x = clamp(p[0], -1150, 1150);
    A.z = clamp(p[2], -1150, 1150);
    // a little help: the observer corrects onto a group close to the mark
    const e = G.units.enemies().filter((m) => Math.hypot(m.x - A.x, m.z - A.z) < 20);
    if (e.length > 1) {
      A.x += (e.reduce((s, m) => s + m.x, 0) / e.length - A.x) * 0.7;
      A.z += (e.reduce((s, m) => s + m.z, 0) / e.length - A.z) * 0.7;
    }
    A.y = W.base(A.x, A.z);
    A.ok = this.clear(A.x, A.z, SAFE);
  }
  clear(x, z, r) {
    return !this.G.units.men.some((m) => m.own && m.alive && Math.hypot(m.x - x, m.z - z) < r);
  }
  watch() {
    const G = this.G;
    if (!this.stock.watch) return;
    if (G.uav.live > 0) return this.refuse('no.watch');
    this.stock.watch--;
    G.uav.live = WATCH;
    G.ops.radio.say('sup.watch', { wait: 0.1 });
  }
  swarm() {
    const G = this.G,
      q = G.q;
    if (!this.stock.swarm) return;
    if (this.drones.length) return this.refuse('no.swarm');
    if (!this.target({ p: q.p })) return this.refuse('no.target');
    this.stock.swarm--;
    this.took = { men: 0, veh: 0, n: 0 };
    const f = q.rotate(0, 0, -1, []),
      l = Math.hypot(f[0], f[2]) || 1,
      fx = f[0] / l,
      fz = f[2] / l,
      W = G.world;
    this.drones = [-1, 1, 0].map((s, i) => {
      const x = q.p[0] - fx * (5 + (s ? 0 : 3)) - fz * s * 3.2,
        z = q.p[2] - fz * (5 + (s ? 0 : 3)) + fx * s * 3.2,
        p = [x, Math.max(q.p[1] + (s ? 0.4 : 1.6), W.height(x, z) + 1.5), z];
      W.collide(p, [0, 0, 0], 0.4);
      this.meshes[i].visible = true;
      return { p, v: [fx * (q.speed + 9), 1.5, fz * (q.speed + 9)], t: 0, wait: 0.7 + i * 0.35, m: this.meshes[i], s, tgt: null, stuck: 0 };
    });
    G.snd.burst(0, 1, 2600, 0.7, 0.35, 'bandpass');
    G.ops.radio.say('sup.swarm', { wait: 0.1 });
  }
  // The nearest enemy that nobody else in the swarm has, away from our own men.
  target(d) {
    const G = this.G,
      others = this.drones.filter((e) => e !== d && e.tgt).map((e) => e.tgt),
      free = (m) => !others.some((o) => o === m || Math.hypot(o.x - m.x, o.z - m.z) < 5.5) && this.clear(m.x, m.z, 9) && this.reach(m),
      l = [...G.units.enemies(), ...G.units.vehicles.filter((v) => v.alive && !v.own)].filter(free);
    let b = null,
      bd = 300;
    for (const m of l) {
      const e = Math.hypot(m.x - d.p[0], m.z - d.p[2]) + (m.trench ? 60 : 0);
      if (e < bd) {
        bd = e;
        b = m;
      }
    }
    return b;
  }
  // Men indoors are reached through the opening the mission already knows.
  reach(m) {
    const w = this.way(m),
      d = w[w.length - 1];
    return m.floor === undefined || (!!d && [1.5, 0.9, 0.4].some((h) => this.G.world.sees(d[0], d[1], d[2], m.x, m.y + h, m.z)));
  }
  way(m) {
    if (m.floor === undefined) return [];
    const h = (this.G.hides || []).find((h) => h.m.includes(m));
    if (!h) return [];
    const e = h.door,
      l = Math.hypot(e.x - h.x, e.z - h.z) || 1;
    return [
      [e.x + ((e.x - h.x) / l) * 9, e.y + 0.5, e.z + ((e.z - h.z) / l) * 9],
      [e.x, e.y, e.z],
    ];
  }
  fly(d, dt) {
    const G = this.G,
      W = G.world,
      p = d.p,
      v = d.v;
    d.t += dt;
    let to,
      sp = 25;
    if (d.t < d.wait) to = [p[0] + v[0], p[1] + 2, p[2] + v[2]];
    else {
      if (!d.tgt || !d.tgt.alive || d.tgt.gone) {
        d.tgt = null;
        if ((d.seek = (d.seek || 0) - dt) < 0) {
          d.seek = 0.25;
          d.tgt = this.target(d);
          d.path = d.tgt ? this.way(d.tgt) : [];
        }
        if (!d.tgt) {
          // nobody free: stay with the pilot for a while, somebody may turn up
          const q = G.q.p;
          to = [q[0] + d.s * 5, Math.max(q[1] + 2.5, W.height(p[0], p[2]) + 4), q[2] + 3];
          if ((d.idle = (d.idle || 0) + dt) > 8) return this.boom(d, true);
        }
      }
      if (d.tgt) {
        const m = d.tgt,
          end = [m.x, m.y + (m.type ? 1.3 : 0.9), m.z],
          w = d.path[0] || end,
          h = Math.hypot(w[0] - p[0], w[2] - p[2]);
        if (d.path.length && Math.hypot(h, w[1] - p[1]) < 1.6) d.path.shift();
        to = w.slice();
        if (d.path.length < 2 && m.floor !== undefined) sp = 11;
        d.look = (d.look || 0) - dt;
        if (d.look < 0) {
          d.look = 0.12;
          d.open = W.sees(p[0], p[1], p[2], w[0], w[1], w[2]);
        }
        const g = Math.max(W.height(p[0], p[2]), W.height(p[0] + v[0] * 0.7, p[2] + v[2] * 0.7)),
          wood = woodAt(p[0], p[2]) > 0.3;
        // low and level until the dive, over the trees in the forest, over the roof when a wall is in the way
        if (d.path.length !== 1 && (h > (wood ? 13 : 22) || !d.open)) to[1] = Math.max(to[1], g + (wood ? 17 : 6), d.open ? -99 : p[1] + 9);
        if (!d.open && d.path.length !== 1) sp = 14;
        const c = Math.hypot(end[0] - p[0], end[1] - p[1], end[2] - p[2]);
        if (c < (m.type ? 2.2 : 1.5) && !d.path.length) return this.boom(d);
      }
    }
    if (d.t > 17) return this.boom(d, true);
    const x = to[0] - p[0],
      y = to[1] - p[1],
      z = to[2] - p[2],
      l = Math.hypot(x, y, z) || 1,
      s = Math.min(sp, 5 + l * 1.6),
      k = 1 - Math.exp(-dt * 3.6),
      o = [...v];
    v[0] += ((x / l) * s - v[0]) * k;
    v[1] += ((y / l) * s - v[1]) * k;
    v[2] += ((z / l) * s - v[2]) * k;
    for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
    p[1] = Math.max(p[1], W.height(p[0], p[2]) + 0.35);
    d.stuck = W.collide(p, v, 0.2) ? d.stuck + dt : Math.max(0, d.stuck - dt);
    if (d.stuck > 1.6) return this.boom(d, true);
    const M = d.m,
      A = (d.a = d.a || [0, 0, 0]);
    for (let i = 0; i < 3; i++) A[i] += ((v[i] - o[i]) / dt - A[i]) * Math.min(1, dt * 8);
    M.position.set(p[0], p[1], p[2]);
    // lean with the acceleration, like a real one
    M.quaternion
      .setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(A[0] + v[0] * 0.25, 9.8 + A[1] * 0.3, A[2] + v[2] * 0.25).normalize())
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.atan2(-v[0], -v[2])));
  }
  boom(d, dud) {
    const G = this.G;
    d.gone = true;
    d.m.visible = false;
    if (dud || !this.clear(d.p[0], d.p[2], 7.5)) return;
    const l = Math.hypot(...d.v) || 1,
      m = d.tgt,
      r = G.units.blast(
        d.p,
        d.v.map((a) => a / l),
        m && m.type ? { u: m, h: l } : null,
        0.8,
      );
    this.count(r, d.p, 'swarm', this.took);
  }
  count(r, p, how, sum) {
    this.G.ops.tally(r, p, how);
    sum.men += r.men;
    sum.veh += r.kills.length;
  }
  arty(A) {
    const G = this.G;
    if (!A.ok) return this.refuse('no.close');
    if (this.salvo) return this.refuse('no.wait');
    this.stock.arty--;
    // men on the run are somewhere else in five seconds
    const e = G.units.enemies().filter((m) => m.goal && Math.hypot(m.x - A.x, m.z - A.z) < 22);
    if (e.length) {
      let x = A.x,
        z = A.z;
      for (const m of e) {
        const gx = m.goal[0] - m.x,
          gz = m.goal[1] - m.z,
          k = (m.sp * (FALL + 0.5) * 0.85) / (Math.hypot(gx, gz) || 1) / e.length;
        x += gx * k;
        z += gz * k;
      }
      if (this.clear(x, z, SAFE - 4)) {
        A.x = x;
        A.z = z;
      }
    }
    this.salvo = { x: A.x, z: A.z, y: G.world.base(A.x, A.z), t: FALL, n: 0, took: { men: 0, veh: 0 } };
    G.ops.radio.say('sup.arty', { wait: 0.05 });
  }
  shells(dt) {
    const S = this.salvo,
      G = this.G,
      W = G.world;
    if (!S) return;
    const a = S.t;
    S.t -= dt;
    if (a > 1.4 && S.t <= 1.4) whistle(G.snd, 1.4);
    while (S.t <= 0 && S.n < SHELLS) {
      // even spread: the first in the middle, the rest around it
      const i = S.n++,
        w = i * 2.4 + 0.7,
        r = SPREAD * Math.sqrt(i / SHELLS),
        x = S.x + Math.cos(w) * r,
        z = S.z + Math.sin(w) * r;
      S.t += 0.1 + Math.random() * 0.12;
      if (!this.clear(x, z, 8)) continue;
      let y = W.height(x, z);
      for (const c of W.solids.get(x, z) || []) {
        const dx = x - c.x,
          dz = z - c.z;
        if (Math.abs(dx * c.c - dz * c.s) < c.hx && Math.abs(dx * c.s + dz * c.c) < c.hz) y = Math.max(y, c.y1);
      }
      const p = [x, y + 0.4, z];
      this.count(G.units.blast(p, [0, -1, 0], null, 1.9), p, 'arty', S.took);
    }
    if (S.n < SHELLS) return;
    this.salvo = null;
    this.tell('done.arty', S.took);
  }
  tell(a, k) {
    const O = this.G.ops,
      l = [a];
    if (k.men) l.push(O.down(k.men));
    if (k.veh) l.push('veh.n' + Math.min(4, k.veh));
    O.radio.say(l.length > 1 ? l : [a, 'done.none'], { wait: 0.7 });
  }
  update(dt, real) {
    if (this.fresh && (this.fresh.t += real) > 4) this.fresh = null;
    if (this.drones.length) {
      for (const d of this.drones) this.fly(d, dt);
      this.drones = this.drones.filter((d) => !d.gone);
      if (!this.drones.length) this.tell('done.swarm', this.took);
    }
    this.shells(dt);
  }
}
