// The driver of the bus: he follows the drone through the streets. The rule he keeps, and the pilot can learn:
//   low in a street, where he can see you   he comes after you and stops ten metres behind the point you showed him
//   over the roofs                          he waits
//   out of his sight                        he goes to where he last saw you, and waits there
//   another street behind him               he backs to the crossing and takes that one instead
//   a street that is shut                   he stops, and backs out by himself when you turn round
// He never turns round, never drives to a place you have not shown him, and never guesses at a crossing.
import { stopOn, STREETS, NODES, OURS, AT, ends, nearest, pointOn, Rig, BUS, STEP } from './townmap.js';
export const ROOF = 11, // over this height above the street the drone is a scout, not a guide
  GAP = 10,
  SEE = 80, // he sees that far along a street
  NEARBY = 26; // and hears it anyway this close
const FAST = 8.2,
  BACK = 2.6,
  ACC = 1.9,
  DEC = 3.6,
  IN = 9; // metres into a street before it counts as the one you mean
export class Follow {
  // route: [[street, forward]...], s: metres along it
  constructor(route, s = BUS.base) {
    this.rig = new Rig(
      route.map(([id, f]) => [STREETS[id], f]),
      s,
    );
    this.sp = 0;
    this.lead = null; // { s, d } the last place he saw the drone
    this.state = 'wait';
    this.pause = 0;
    this.think = 0;
    this.shut = null; // the street he has found shut
    this.known = new Set();
    this.hold = false; // the mission can keep him where he is
    this.gone = 0; // metres driven, for the wheels
  }
  save() {
    return { r: this.rig.route.map(([s, f]) => [s.id, f]), s: this.rig.s, k: [...this.known] };
  }
  static load(d) {
    const f = new Follow(d.r, d.s);
    f.known = new Set(d.k);
    return f;
  }
  get street() {
    return this.rig.route[this.rig.leg][0];
  }
  // d: { u, v, h, sees } or null when there is no drone
  look(dt, d) {
    this.high = !!d && d.h > ROOF;
    // a lamp post between them is not enough to lose you
    this.blind = d && !this.high && d.sees ? 0 : (this.blind ?? 9) + dt;
    this.sees = !!d && !this.high && this.blind < 0.6;
    if (this.blind) return;
    let best = null,
      m = 1e9;
    for (const s of OURS) {
      const [a, x] = nearest(s, d.u, d.v);
      if (a > s.w / 2 + 4) continue;
      const k = a - (this.lead && this.lead.s === s ? 2.5 : 0) - (this.rig.route.some((r) => r[0] === s) ? 0.5 : 0);
      if (k < m) (m = k), (best = { s, d: x });
    }
    if (!best) return;
    this.lead = best;
    // at a crossing it is not a street yet
    best.node = best.d < IN ? best.s.a : best.d > best.s.len - IN ? best.s.b : null;
  }
  // the shortest way from the end of a street to the lead, without turning round. Returns { route, len } or null
  way(from) {
    const L = this.lead,
      Q = [{ r: [], n: ends(from)[1], by: from[0], len: 0 }],
      done = new Set();
    while (Q.length) {
      Q.sort((a, b) => a.len - b.len);
      const c = Q.shift();
      if (L.node === c.n) return { route: c.r, len: c.len };
      if (c.goal) return { route: c.r, len: c.len };
      const k = c.n + c.by.id;
      if (done.has(k) || c.r.length > 4) continue;
      done.add(k);
      for (const [s, f] of AT[c.n]) {
        if (s === c.by || s.id === 'yard') continue;
        if (s === L.s && !L.node) Q.push({ r: [...c.r, [s, f]], n: ends([s, f])[1], by: s, len: c.len + (f ? L.d : s.len - L.d), goal: true });
        else if (!this.known.has(s.id)) Q.push({ r: [...c.r, [s, f]], n: ends([s, f])[1], by: s, len: c.len + s.len });
      }
    }
    return null;
  }
  // decides where to: this.to is metres along the track, or behind it when he has to back
  plan() {
    const R = this.rig,
      L = this.lead,
      i = R.leg,
      [st, f] = R.route[i],
      start = i ? R.tr.end[i - 1] : 0,
      room = 4 + (this.sees ? GAP - 4 : 0);
    this.back = null;
    if (this.shut) {
      // out of it when you are behind him, or in another street
      const k = Math.max(0, R.route.findIndex(([s]) => s === this.shut) - 1);
      this.to = R.s;
      if (this.out) (this.back = this.to = Math.max(BUS.base, R.tr.free[k])), (this.leave = k);
      return;
    }
    if (!L) return void (this.to = R.s);
    const here = R.s - start,
      along = f ? L.d : st.len - L.d,
      far = Math.hypot(pointOn(L.s, L.d)[0] - R.pose().f[0], pointOn(L.s, L.d)[1] - R.pose().f[1]);
    // 1. in this street, or at the end of it
    if (L.s === st && !(L.node && L.node === ends(R.route[i])[1])) {
      return void (this.to = Math.max(R.s, start + along - room));
    }
    // 2. further on, by a street he can still choose
    const back = this.behind(i),
      cost = (w) => w.route.length < 3 && w.len < far * 1.6 + 30 && !(back && back.cost < w.len);
    if (R.s <= R.tr.free[i] + 0.3) {
      const w = this.way(R.route[i]);
      if (w && cost(w)) {
        this.set(R.route.slice(0, i + 1).concat(w.route));
        const e = w.route.length ? this.spot(i + w.route.length, L) : R.tr.free[i];
        return void (this.to = Math.max(R.s, w.route.length ? e - room : Math.min(R.tr.free[i], R.tr.end[i] - room)));
      }
    } else if (R.route[i + 1]) {
      const w = this.way(R.route[i + 1]),
        n = R.route[i + 1][0];
      if (n === L.s && !(L.node && L.node === ends(R.route[i + 1])[1])) return void (this.to = Math.max(R.s, this.spot(i + 1, L) - room));
      if (L.node === ends(R.route[i])[1]) return void (this.to = R.s);
      if (w && cost(w) && !this.known.has(n.id)) {
        this.set(R.route.slice(0, i + 2).concat(w.route));
        return void (this.to = Math.max(R.s, (w.route.length ? this.spot(i + 1 + w.route.length, L) : R.tr.free[i + 1] + room) - room));
      }
    }
    // 3. back to a crossing he came through. Not when you only fly behind him: then he waits for you
    if (back) return (this.leave = back.k), void (this.back = this.to = back.at);
    this.to = R.s;
  }
  // the best crossing behind him to take another street from
  behind(i) {
    const R = this.rig;
    let best = null;
    for (let k = i; k >= 0 && k > i - 3; k--) {
      if (k === i && R.s <= R.tr.free[k] + 0.3) continue;
      const w = this.way(R.route[k]);
      if (!w || !w.route.length || w.len > 90 || w.route[0][0] === (R.route[k + 1] || [])[0]) continue;
      const at = Math.max(BUS.base, R.tr.free[k]),
        cost = (R.s - at) * 2 + w.len;
      if (!best || cost < best.cost) best = { k, at, cost };
    }
    return best;
  }
  spot(i, L) {
    const R = this.rig,
      f = R.route[i][1];
    // the track is a little shorter than the street because of the curves
    const a = i ? R.tr.end[i - 1] : 0,
      b = R.tr.end[i];
    return a + ((f ? L.d : L.s.len - L.d) / L.s.len) * (b - a);
  }
  set(r) {
    const o = this.rig.route;
    if (r.length === o.length && r.every((x, i) => x[0] === o[i][0] && x[1] === o[i][1])) return;
    this.rig.reroute(r);
  }
  // how far he can go before something stops him
  wall() {
    const R = this.rig;
    if (this.at === R.tr) return this.end;
    this.at = R.tr;
    this.hits = null;
    // never further than where he still can turn into the next street
    let e = R.tr.free[R.route.length - 1];
    R.route.forEach(([s, f], i) => {
      if (!s.stop) return;
      const a = stopOn(R.tr, R.route, i);
      if (a < e || i === R.route.length - 1) (e = Math.min(e, a)), (this.hits = s);
    });
    return (this.end = e);
  }
  update(dt, d) {
    this.look(dt, d);
    if ((this.think -= dt) <= 0) {
      this.think = 0.2;
      this.plan();
    }
    const R = this.rig;
    let want = 0;
    const wall = this.wall();
    if (this.hits && R.s > wall - 1.2 && !this.shut) (this.shut = this.hits), this.known.add(this.hits.id);
    // a shut street and nobody in front of him: out of it again
    if (this.shut && !this.out && d) {
      const p = R.pose(),
        a = (d.u - p.f[0]) * Math.sin(p.yaw) + (d.v - p.f[1]) * Math.cos(p.yaw);
      if (a < -5 || nearest(this.shut, d.u, d.v)[0] > 14) (this.out = true), this.plan();
    }
    const back = !this.hold && this.back !== null && this.back < R.s - 0.2 && (!this.high || this.shut);
    if (this.hold) want = 0;
    else if (back) {
      want = -Math.min(BACK, Math.sqrt(2 * 1.2 * (R.s - this.back)) + 0.15);
    } else if (!this.high && this.to > R.s + 0.2) {
      const left = Math.min(this.to, wall) - R.s;
      want = Math.min(FAST, Math.sqrt(2 * DEC * 0.6 * Math.max(0, left)));
      want = Math.min(want, this.bend());
      if (left < 0.25) want = 0;
    }
    // from forward to back takes a moment, he has to look in the mirrors
    if (want * this.sp < 0 || (want && !this.sp && this.dir && want * this.dir < 0)) {
      if (this.sp) this.pause = 0.7;
      want = 0;
    }
    if (this.pause > 0) (this.pause -= dt), (want = 0);
    const s0 = this.sp,
      up = Math.abs(want) > Math.abs(s0);
    this.sp += Math.max(-(up ? ACC : DEC) * dt, Math.min((up ? ACC : DEC) * dt, want - s0));
    if (Math.abs(this.sp) < 0.02 && !want) this.sp = 0;
    if (this.sp) this.dir = Math.sign(this.sp);
    else if (this.pause <= 0) this.dir = 0;
    this.brake = Math.abs(want) < Math.abs(s0) - 0.05 || !this.sp;
    const was = R.s;
    if (this.sp > 0) R.move(Math.min(this.sp * dt, Math.max(0, wall - R.s)));
    else if (this.sp < 0) R.move(this.sp * dt);
    this.gone += R.s - was;
    // back at the crossing: that way is forgotten
    if (this.back !== null && R.s <= this.back + 0.35) {
      this.set(R.route.slice(0, this.leave + 1));
      this.back = this.shut = null;
      this.out = false;
      this.sp = 0;
      this.think = 0;
    }
    this.state = this.hold ? 'hold' : back ? 'back' : this.shut ? 'shut' : this.sp > 0.4 || (this.to > R.s + 1 && !this.high) ? (this.sees ? 'follow' : 'last') : this.high ? 'high' : !d ? 'none' : this.sees ? 'wait' : 'lost';
  }
  // slower in the curves, and before them
  bend() {
    const p = this.rig.tr.p,
      i = Math.floor(this.rig.s / STEP);
    let v = 99;
    for (let a = 0; a <= 12; a += 2) {
      const k = i + a / STEP,
        A = p[k],
        B = p[k + 10],
        C = p[k + 20];
      if (!C) break;
      const t = Math.abs(Math.sin(Math.atan2(B[0] - A[0], B[1] - A[1]) - Math.atan2(C[0] - B[0], C[1] - B[1]))) / 2.5;
      v = Math.min(v, Math.sqrt(1.7 / Math.max(t, 0.001) + 2 * 2 * a));
    }
    return Math.max(2.6, v);
  }
}
export { NODES, STREETS };
