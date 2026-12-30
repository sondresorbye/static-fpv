// How the next drone comes into play. High tempo: it is already in the air, low, with speed, on its way to the target.
// Only stick values are touched here, never the flight model.
import { clamp } from './util.js';
import { RHO, VD } from './quad.js';
export const NEAR = { front: 170 }; // metres from the target with a forward start
const HOW = {
  // speed m/s and height above the highest ground on the way
  front: [15, 8],
};
const LEAN = 0.52;
const GUARD = 1.5; // seconds nothing can take the drone
export const nearDefault = (id) => id === 'front';
export class Launch {
  constructor(G) {
    this.G = G;
    this.hold = '';
    this.t = 99;
    this.from = null;
  }
  get guard() {
    if (this.ride) return GUARD;
    return this.hold ? GUARD : GUARD - this.t;
  }
  near() {
    const G = this.G,
      s = (G.set.launch || {})[G.mid];
    return !!(G.m.near ?? NEAR[G.mid]) && (s ? s === 'near' : !!G.m.near || nearDefault(G.mid));
  }
  // What the next drone should fly towards.
  goal() {
    const G = this.G,
      t = G.m.targets ? G.m.targets(G).filter((t) => !t.own && !t.map) : [];
    return t.find((t) => t.main) || t[0] || { x: G.base.x - Math.sin(G.base.yaw) * 300, z: G.base.z - Math.cos(G.base.yaw) * 300 };
  }
  // Is the way ahead open? Returns the start height and a cost, or null.
  lane(x, z, yaw, v, h) {
    const W = this.G.world,
      fx = -Math.sin(yaw),
      fz = -Math.cos(yaw),
      L = v * (GUARD + 0.4) + 4;
    let top = -99,
      cost = 0;
    if (Math.max(Math.abs(x), Math.abs(z)) > 1150) return null;
    for (let s = 0; s <= L; s += 2) top = Math.max(top, W.height(x + fx * s, z + fz * s));
    const y = top + h;
    if (y - W.height(x, z) > 99) return null;
    for (let s = -1; s <= L; s += 0.8)
      for (const e of [-0.8, 0, 0.8]) {
        const p = [x + fx * s - fz * e, y, z + fz * s + fx * e];
        if (W.collide(p, [0, 0, 0], 0.7)) return null;
        const t = W.tree(p, 0.55);
        if (t && t.trunk) return null;
        if (t) cost += s < v ? 3 : 1;
      }
    // not under a roof, not on top of anyone
    for (const c of W.solids.get(x, z) || []) if (c.y0 > y && Math.hypot(c.x - x, c.z - z) < Math.max(c.hx, c.hz)) return null;
    for (const m of this.G.units.men)
      if (m.alive && !m.own && !m.gone) {
        const d = Math.hypot(m.x - x, m.z - z);
        if (d < 40) cost += 40 - d;
      }
    return { y, cost };
  }
  place() {
    const gap = this.G.gaps.from(); // the last one went round it: this one starts before it
    if (gap) return gap;
    const own = this.G.m.from && this.G.m.from(this.G);
    if (own) return own; // a story says where
    const G = this.G,
      b = G.base,
      t = this.goal(),
      heavy = G.frame === 'bomber', // comes in high and slow, further out
      [v, h] = heavy ? [12, 14] : G.m.fly || HOW[G.mid] || [14, 6],
      all = Math.hypot(b.x - t.x, b.z - t.z),
      near = this.near() ? Math.min((G.m.near ?? NEAR[G.mid]) * (heavy ? 1.4 : 1), all) : all,
      a0 = Math.atan2(b.x - t.x, b.z - t.z),
      dist = Math.min(all, G.jams.room(t, a0, near)); // outside a jammer's bubble
    let best = null;
    // over the roofs only when there is no open way between them
    for (const up of [1, 2.1, 3.2]) {
      if (best && Math.hypot(best.x - t.x, best.z - t.z) < dist * 1.15) break;
      for (const k of [1, 1.12, 0.9, 1.25, 1.4])
        for (const a of [0, 0.12, -0.12, 0.25, -0.25, 0.4, -0.4, 0.6, -0.6, 0.85, -0.85]) {
          // at the base the whole launch area is moved sideways instead
          const r = dist * k,
            far = dist === all,
            x = far ? b.x + a * 60 : t.x + Math.sin(a0 + a) * r,
            z = far ? b.z + (k - 1) * 40 : t.z + Math.cos(a0 + a) * r,
            to = Math.atan2(x - t.x, z - t.z);
          for (const o of [0, 0.1, -0.1, 0.2, -0.2, 0.32, -0.32]) {
            const l = this.lane(x, z, to + o, v, h * up);
            if (!l) continue;
            const c = l.cost + Math.abs(a) * 8 + Math.abs(k - 1) * 30 + Math.abs(o) * 16 + (up - 1) * 6;
            if (!best || c < best.c) best = { c, x, y: l.y, z, yaw: to + o, v };
          }
          if (best && best.c < Math.abs(a) * 8 + Math.abs(k - 1) * 30 + 1 + (up - 1) * 6) return best;
        }
    }
    if (best) return best;
    // nothing open near the target: over the base, above the trees
    return { x: b.x, y: G.world.height(b.x, b.z) + 22, z: b.z, yaw: b.yaw, v: 8 };
  }
  spawn(first) {
    const G = this.G,
      q = G.q,
      s = (this.from = this.place()),
      fx = -Math.sin(s.yaw),
      fz = -Math.cos(s.yaw),
      f = q.f,
      om = Math.sqrt((f.mass * 9.81) / (4 * f.kT));
    this.ride = this.clear = null;
    this.lift = 0;
    if (s.ride) return this.sit(s, first, om);
    // no faster than it can hold with the nose 30 degrees down, or it begins by staring into the ground
    const drag = (v) => q.drag * (4 * f.kH * om * v * (1 + v / VD) + 0.5 * RHO * f.cda[2] * v * v);
    while (drag(s.v) > f.mass * 9.81 * Math.tan(LEAN)) s.v -= 0.25;
    q.reset(s.x, s.y, s.z, s.yaw);
    q.v = [fx * s.v, 0, fz * s.v];
    q.om = [om, om, om, om];
    this.lean = drag(s.v) ? Math.atan(drag(s.v) / (f.mass * 9.81)) : 0;
    // lean into the wind so that it neither brakes nor jumps
    const a = -Math.atan(drag(s.v) / (f.mass * 9.81)),
      c = Math.cos(s.yaw / 2),
      n = Math.sin(s.yaw / 2),
      u = Math.cos(a / 2),
      w = Math.sin(a / 2);
    q.q = [c * u, c * w, n * u, -n * w];
    q.armed = true;
    this.t = 0;
    this.at = null; // where the sticks were at the hand-over
    this.help = this.nod = 1;
    this.first = first;
    // The first drone waits for the pilot, the next ones only if the arm switch is off.
    this.hold = first && !G.m.glide ? 'gas' : '';
    this.air = G.m.glide || 0; // seconds it keeps flying by itself before the pilot has touched the throttle
  }
  // It stands on something that moves, such as the bed of a truck, until s.go(): s.ride() says where it is now, {p, q, v}. The motors spin
  // up, and then it is let go with the speed it has from there. From that moment it is the flight model and the sticks, nothing else.
  sit(s, first, om) {
    this.ride = s.ride;
    this.go = s.go;
    this.clear = s.clear; // this vehicle does not touch it on the way out
    this.t = 0;
    this.sat = this.spun = 0;
    this.om = om;
    this.at = null;
    this.help = 1;
    this.nod = this.lean = 0;
    this.first = first;
    this.hold = '';
    this.air = this.G.m.glide || 0;
    this.G.q.armed = true;
    this.carry(0);
  }
  carry(k) {
    const q = this.G.q,
      s = this.ride();
    q.p = s.p.slice();
    q.q = s.q.slice();
    q.v = s.v.slice();
    q.w = [0, 0, 0];
    q.om = [k, k, k, k].map((v) => v * this.om);
  }
  // the vehicle has moved in this step too, and the picture must not lag behind it
  after() {
    if (this.ride && !this.G.q.dead) this.carry(this.spun || 0);
  }
  ground() {
    this.ride = this.clear = null;
    this.lift = 0;
    this.hold = '';
    this.t = 99;
    this.from = null;
  }
  // After the game has worked out this frame's sticks.
  control(c, thr, mode, dt) {
    const G = this.G,
      q = G.q;
    if (this.t > 20 || q.dead) return;
    if (this.ride) {
      this.sat += dt;
      const go = this.go(this.sat); // from 0 to 1 while the motors spin up
      q.armed = true;
      G.rc = { r: 0, p: 0, y: 0, t: 0, mode: G.rc.mode };
      this.carry((this.spun = clamp(go, 0, 1)));
      if (go < 1) return;
      q.v[1] += 1.2; // pushed off by hand
      this.ride = null;
      this.first = false;
      this.lift = 0.6;
      return;
    }
    if (!this.t && !this.hold && c.arm === false) this.hold = 'arm';
    if (this.hold) {
      const arm = c.arm !== false;
      this.hold = !arm ? 'arm' : this.first && mode !== 'assist' && G.rc.t < q.hover * 0.85 ? 'gas' : '';
      q.armed = arm;
      if (this.hold) return;
      if (this.first && mode !== 'assist') this.help = 0; // the throttle is where it should be, it is his from here
      this.first = false;
    }
    // Low throttle at the hand-over must not drop it: hold hover for 0.6 s, then let go over half a second.
    // The moment he moves a stick it is a real drone and nothing holds it up any more.
    const S = [thr, c.r, c.p, c.y],
      A = (this.at ||= S);
    if (this.help === 1 && S.some((v, i) => Math.abs(v - A[i]) > (i ? 0.08 : 0.04))) this.help = 0.99;
    if (this.help < 1) this.help = Math.max(0, this.help - dt * 10);
    if (this.air > 0) {
      if (mode === 'assist' || thr > 0.1 || this.help < 1) this.air = 0;
      else if ((this.air -= dt) > 0) this.t = Math.min(this.t, 0.5);
      else return void ((this.hold = 'gas'), (this.first = true));
    }
    if (this.lift > 0 && q.armed) {
      this.lift -= dt; // up and off the bed. More than that is up to him
      G.rc.t = Math.max(G.rc.t, q.hover * 1.22);
    }
    const k = Math.min(this.help, clamp(1.1 - this.t, 0, 0.5) / 0.5);
    // In a mode that levels itself, letting go of the stick lifts the camera to the sky. So it keeps the lean it starts with until he
    // has seen where he is going, or moves that stick.
    if (Math.abs(c.p - A[2]) > 0.08) this.nod = 0;
    const n = Math.min(this.nod, clamp(1.9 - this.t, 0, 0.6) / 0.6);
    if (n && q.armed && mode !== 'acro') G.rc.p += n * ((this.lean * 57.3) / (mode === 'assist' ? 38 : 58));
    this.t += dt;
    if (!k || !q.armed) return;
    const rc = G.rc;
    if (mode === 'assist') rc.t = Math.max(rc.t, 0.5 * k);
    else rc.t = Math.max(rc.t, (q.hover / Math.max(0.6, q.rotate(0, 1, 0, [])[1])) * k);
  }
  // Nothing takes the drone in the first moment, unless it hits what it came for.
  saves(why, direct) {
    const G = this.G;
    if (this.guard <= 0 || !/crash|tree|shot/.test(why)) return false;
    return !(G.loadLive && (direct || G.units.close(G.q.p, 2.4)));
  }
}
