// The driver of the bus. He knows the way: he drives his route by himself, at the pace of the part, to where the part ends (goal).
// He stops for one thing only: somebody ahead who can hit him (halt, from the mission). When they are gone he drives on.
import { STREETS, NODES, Rig, BUS, STEP } from './townmap.js';
const FAST = 12.2,
  ACC = 3.8,
  DEC = 4.6;
export class Follow {
  // route: [[street, forward]...], s: metres along it
  constructor(route, s = BUS.base) {
    this.rig = new Rig(
      route.map(([id, f]) => [STREETS[id], f]),
      s,
    );
    this.sp = 0;
    this.halt = null; // (rig) => metres along the track he will not pass, from the mission
    this.goal = null; // metres along the track where this part of the way ends. null: the end of it
    this.pace = 0; // m/s, 0 as fast as the street lets him
    this.state = 'hold';
    this.slow = false; // something in the way that he has to shoulder aside
    this.hold = false; // the mission can keep him where he is
    this.gone = 0; // metres driven, for the wheels
  }
  save() {
    return { r: this.rig.route.map(([s, f]) => [s.id, f]), s: this.rig.s };
  }
  static load(d) {
    return new Follow(d.r, d.s);
  }
  get street() {
    return this.rig.route[this.rig.leg][0];
  }
  set(r) {
    const o = this.rig.route;
    if (r.length === o.length && r.every((x, i) => x[0] === o[i][0] && x[1] === o[i][1])) return;
    this.rig.reroute(r);
  }
  update(dt) {
    const R = this.rig,
      to = Math.min(this.goal ?? 1e9, R.tr.len),
      stop = this.halt ? this.halt(R) : 1e9,
      left = Math.min(to, stop) - R.s;
    this.held = to > stop && R.s > stop - 1.5;
    let want = this.hold || left < 0.25 ? 0 : Math.min(this.pace || FAST, Math.sqrt(2 * DEC * 0.6 * left), this.bend());
    if (this.slow) want = this.slow > 1 ? 0 : Math.min(1.8, want); // past a wreck, or against it until it gives
    const s0 = this.sp;
    this.sp += Math.max(-DEC * dt, Math.min(ACC * dt, want - s0));
    if (this.sp < 0.02 && !want) this.sp = 0;
    this.brake = want < s0 - 0.05 || !this.sp;
    const d = Math.min(this.sp * dt, Math.max(0, left));
    if (d > 0) R.move(d), (this.gone += d);
    this.state = this.hold ? 'hold' : this.held ? 'held' : this.sp > 0.3 || to > R.s + 0.6 ? 'follow' : 'hold';
  }
  // slower in the curves, and before them
  bend() {
    const p = this.rig.tr.p,
      i = Math.floor(this.rig.s / STEP);
    let v = 99;
    for (let a = 0; a <= 28; a += 2) {
      const k = i + a / STEP,
        A = p[k],
        B = p[k + 10],
        C = p[k + 20];
      if (!C) break;
      const t = Math.abs(Math.sin(Math.atan2(B[0] - A[0], B[1] - A[1]) - Math.atan2(C[0] - B[0], C[1] - B[1]))) / 2.5;
      v = Math.min(v, Math.sqrt(5.2 / Math.max(t, 0.001) + 2 * 3.4 * a));
    }
    return Math.max(2.6, v);
  }
}
export { NODES, STREETS };
