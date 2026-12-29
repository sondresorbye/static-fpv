// Soldiers in the glades of a wood, who cannot see down between the trunks. Whoever flies over the crowns is seen from there: first
// they fire across his way, so that he can get down again, and then at him. Every round comes from somebody who stands there and has
// a clear line to him. Those who are gone do not fire, and under the crowns nobody does.
import { clamp } from '../util.js';
import { Row } from '../gaps.js';
import { rr } from './stage.js';
const { muzzle, lay, open } = Row.prototype, // a gun that is told where to fire works as it does around a gap
  FAR = 175,
  BACK = 1; // m he must come down below the limit before they lose him
// s from the first moment over the crowns until they fire at him, by the setting for how well they shoot
const WARN = { 0.5: 2.6, 1: 1.8, 2: 1.3 };

export class Watch {
  // posts: [x, z, heading]. high: m over the ground
  constructor(S, posts, high) {
    Object.assign(this, { S, G: S.G, high, guns: [], see: [], t: 0, look: 0, over: false, down: false, hitT: 9 });
    for (const [x, z, yaw] of posts) {
      const U = S.U,
        v = U.vehicle('nest', x, z, yaw),
        s = Math.sin(yaw),
        c = Math.cos(yaw);
      v.d = { ...v.d, range: 1, arc: 3.2, rate: 2 }; // the gun turns when this says so
      v.crew = U.man(x - s * 0.55, z - c * 0.55, { nest: v });
      v.crew.yaw = yaw;
      this.gun(v);
      for (const e of [-1, 1]) {
        const a = S.stage.man(x + c * e * 3.6 - s * 1.4, z - s * e * 3.6 - c * 1.4, { yaw: yaw + e * 0.7 });
        a.m.dug = 0.5;
        a.idle = () => (a.m.pose = a.m.s = this.see.some((g) => g.who === a.m) ? 'aim' : 'kneel');
        this.gun(a.m);
      }
    }
  }
  gun(who) {
    who.gap = this; // threats.engage() leaves the firing to this
    this.guns.push({ who, x: 0, y: 0, z: 0, gap: rr(0, 0.05) });
  }
  // Metres over the ground under the drone. A ditch, a brook or the lower side of a slope does not count against him.
  get agl() {
    const [x, y, z] = this.G.q.p,
      W = this.G.world;
    return y - Math.max(W.base(x, z), W.base(x + 7, z), W.base(x - 7, z), W.base(x, z + 7), W.base(x, z - 7));
  }
  quiet() {
    // what is in the air already does no harm any more
    for (const g of this.guns) if (g.s) (g.s.warn = true), (g.s = null);
    this.see = [];
    this.down = this.over = false;
  }
  update(dt) {
    const G = this.G,
      T = G.threats,
      q = G.q,
      warn = WARN[G.set.danger] || WARN[1];
    this.hitT += dt;
    if (q.dead || G.ops.launch.hold || G.ops.launch.guard > 0) {
      if (this.over) this.quiet();
      this.t = 0;
      return;
    }
    if (this.agl < this.high - (this.over ? BACK : 0)) {
      if (this.over) this.quiet();
      this.t = clamp(this.t - dt * 0.6, 0, warn * 0.6); // they remember, but there is always some warning
      return;
    }
    if ((this.look -= dt) < 0) {
      this.look = 0.1;
      const p = q.p,
        l = [];
      for (const g of this.guns) {
        if (!g.who.alive) continue;
        muzzle(g, p);
        g.far = Math.hypot(g.x - p[0], g.y - p[1], g.z - p[2]);
        if (g.far < FAR && open.call(this, g, p)) l.push(g);
      }
      this.see = l.sort((a, b) => a.far - b.far).slice(0, 5);
    }
    if (!this.see.length) return;
    if (!this.over) {
      this.over = true;
      const g = this.see[0];
      T.spotted(g.who, g.x, g.y, g.z); // somebody points and whistles
      this.S.note('high');
      this.seen && this.seen();
    }
    this.t += dt;
    for (const g of this.see) muzzle(g, q.p), lay(g, q.p);
    this.down = this.t > warn;
    if (this.down && T.t - T.hurtT < 0.05) this.hitT = 0;
    if (this.t > 0.15) T.barrage(this.see, this.down, dt);
    T.mark('aim', this.see[0].who, 0.3);
  }
  warn(W) {
    if (this.over && !this.G.lost) W.push(['ABOVE THE TREES, GET DOWN', 1]);
  }
  // Did these take the drone, or was it hit up there and fell?
  took(L) {
    return L.why === 'shot' ? this.over && /gun|rifle/.test(L.by || '') : /crash|tree/.test(L.why) && this.hitT < 1.5;
  }
}
