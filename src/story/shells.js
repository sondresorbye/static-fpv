import { rr } from './stage.js';
import { CX, CZ } from './townmap.js';
import { level } from './busride.js';

// ---- the mortars ----
// They cannot see him, they have been told where he is. The first one is long, the second is closer, the third is on him.
export class Shells {
  constructor(S, o = {}) {
    this.S = S;
    this.o = { first: level(S, 6, 4.2, 3.4), gap: level(S, 5, 3.7, 3), hurt: level(S, 0.26, 0.36, 0.45), ...o };
    this.at = null; // where they think he is
    this.t = 0;
    this.n = 0;
    this.fly = []; // [{x, z, t, close}]
    this.on = true;
  }
  get roof() {
    const h = this.S.town.at.hall,
      v = this.S.bus.v,
      x = v.x - CX - h.u,
      z = v.z - CZ - h.v,
      c = Math.cos(h.yaw),
      s = Math.sin(h.yaw);
    return Math.abs(x * c - z * s) < h.w / 2 + 1 && Math.abs(x * s + z * c) < h.d / 2 + 1;
  }
  // he has stood here so long that the next one may hit
  get hot() {
    return this.on && this.n > 0 && !this.o.wild && !this.roof;
  }
  update(dt) {
    const S = this.S,
      B = S.bus,
      v = B.v,
      o = this.o;
    this.land(dt);
    if (!this.on || S.failed) return;
    if (!this.at || Math.hypot(v.x - this.at[0], v.z - this.at[1]) > 9) {
      // where he was a moment ago: that is where it comes down
      if (this.at && this.n > 0 && !this.fly.length) this.send(this.at[0], this.at[1], 3);
      this.at = [v.x, v.z];
      this.t = this.n = 0;
      return;
    }
    if ((this.t += dt) < (this.n ? o.gap : o.first)) return;
    this.t = 0;
    const r = o.wild ? rr(13, 22) : [12, 7, 1.2][Math.min(2, this.n)],
      a = v.yaw + (this.n % 2 ? Math.PI : 0) + rr(-0.5, 0.5);
    if (!this.roof) this.n++;
    this.send(v.x + Math.sin(a) * r, v.z + Math.cos(a) * r, 0);
  }
  send(x, z, spread) {
    this.fly.push({ x: x + rr(-spread, spread), z: z + rr(-spread, spread), t: 1.35 });
    this.S.snd.tone(x, this.S.stage.h(x, z) + 9, z, 1700, 520, 1.3, 0.5, 'sine', 5, 60);
    this.S.snd.noise(x, this.S.stage.h(x, z) + 9, z, 3000, 1100, 1.3, 0.35, 'bandpass', 4, 60);
  }
  land(dt) {
    const S = this.S,
      G = S.G;
    for (const f of this.fly) {
      if ((f.t -= dt) > 0) continue;
      f.gone = true;
      const l = G.world.solids.get(f.x, f.z) || [],
        y0 = S.stage.h(f.x, f.z),
        y = Math.max(y0, ...l.filter((q) => Math.abs((f.x - q.x) * q.c - (f.z - q.z) * q.s) < q.hx && Math.abs((f.x - q.x) * q.s + (f.z - q.z) * q.c) < q.hz).map((q) => q.y1)),
        d = Math.hypot(f.x - S.bus.v.x, f.z - S.bus.v.z),
        p = G.q.p;
      G.fx.blast(f.x, y + 0.4, f.z, 1.5);
      G.snd.boom(G.threats.far(f.x, y, f.z), 0.9);
      S.stage.dust(f.x, f.z, 16, 1.2);
      if (d < 5.5 && y < y0 + 3) S.bus.hurt(this.o.hurt * (1 - d / 14), 'shell');
      if (Math.hypot(p[0] - f.x, p[1] - y, p[2] - f.z) < 5) G.threats.hurt({ x: f.x, z: f.z, n: 1 });
    }
    this.fly = this.fly.filter((f) => !f.gone);
  }
}
