import * as T from 'three';
import { Geo, matte, clamp } from './util.js';
// The friendly search drone. It circles over the area, and every few seconds a sweep runs out from it.
// Each enemy is pinged once, at the place he had when the sweep reached him. Nav draws the pings.
export const FADE = 3.1; // seconds a ping stays
const SWEEP = 1.1, // seconds a sweep takes to cross the map
  REACH = 335, // the map shows this far around the pilot
  NTH = { 3: 'tredje', 4: 'fjerde', 5: 'femte', 6: 'sjette', 8: 'åttende' };
export class Uav {
  constructor(G) {
    this.G = G;
    const g = new Geo().at(0, 0, 0),
      c = '#3d4448';
    g.box(0, 0, 0, 0.5, 0.45, 2.6, c).box(0, 0.24, -0.1, 6.4, 0.09, 0.62, c).box(0, -0.3, -0.7, 0.36, 0.3, 0.36, '#16181a');
    for (const s of [-1, 1]) g.box(s * 0.8, 0.2, 1.3, 0.09, 0.09, 2.6, c).box(s * 0.62, 0.55, 2.5, 0.08, 0.8, 0.4, c);
    g.box(0, 0.92, 2.5, 1.3, 0.07, 0.42, c);
    this.model = new T.Mesh(g.build(), matte({ local: true }));
    this.lamp = new T.Points(
      new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, -0.5, 0.2], 3)),
      new T.PointsMaterial({ color: new T.Color(1.6, 2, 2.6), size: 2.5, sizeAttenuation: false, fog: false }),
    );
    this.model.add(this.lamp);
    G.scene.add(this.model);
    this.stop();
  }
  stop() {
    this.model.visible = false;
    this.pings = []; // on the map now: {m, x, y, z, t (age), v (vehicle)}
    this.seen = new Map(); // last known place of everyone
    this.main = null; // the soldiers' objective marker, for missions with focus()
    this.r = -1; // radius of the running sweep, -1 between sweeps
    this.live = 0; // seconds left of live positions, called in as support
  }
  start() {
    this.stop();
    const G = this.G,
      o = (this.o = G.m.uav || {});
    this.every = o.every || 4;
    this.next = 1.6;
    this.told = false;
    this.a = -1.95; // ahead of the pilot at the start, so it is there to be seen
    this.c = [o.x ?? G.base.x, 0, o.z ?? G.base.z - 60];
    this.c[1] = G.world.height(this.c[0], this.c[2]);
    this.model.visible = true;
    this.fly(0);
  }
  fly(dt) {
    const G = this.G,
      o = this.o,
      c = this.c,
      k = 1 - Math.exp(-dt / 7),
      R = o.r || 110,
      p = this.model.position;
    if (o.x === undefined) {
      // no fixed area: it follows the pilot, slowly
      c[0] += (G.q.p[0] - c[0]) * k;
      c[2] += (G.q.p[2] - c[2]) * k;
      c[1] += (G.world.height(clamp(c[0], -1190, 1190), clamp(c[2], -1190, 1190)) - c[1]) * k;
    }
    this.a += (dt * 24) / R;
    p.set(c[0] + Math.cos(this.a) * R, c[1] + (o.h || 120), c[2] + Math.sin(this.a) * R);
    this.model.rotation.set(0, -this.a + Math.PI, -0.3, 'YXZ');
    this.lamp.visible = G.t % 1.2 < 0.13;
  }
  targets() {
    const U = this.G.units;
    return [...U.enemies(), ...U.vehicles.filter((v) => v.alive && !v.own)];
  }
  // Which soldiers the objective marker is about, chosen from known places only.
  focus(list) {
    const G = this.G,
      l = list.filter((e) => e.m.alive && !e.m.gone && G.all.includes(e.m));
    return l.length ? G.m.focus(G, l) : null;
  }
  mark(f) {
    const n = f.men.length,
      x = f.men.reduce((s, e) => s + e.x, 0) / n,
      z = f.men.reduce((s, e) => s + e.z, 0) / n;
    this.main = { x, y: this.G.world.base(x, z) + 3, z, label: f.label, r: f.r, main: true, men: f.men.map((e) => e.m), t: 0 };
  }
  // Stays on the area: everyone is shown where he is right now, no sweeps.
  watch(dt) {
    this.live = Math.max(0, this.live - dt);
    this.r = -1;
    this.next = 0; // an ordinary sweep follows at once
    this.pings = this.targets().map((m) => ({ m, x: m.x, y: m.y, z: m.z, t: 0.7, v: !!m.type }));
    for (const e of this.pings) this.seen.set(e.m, e);
    const f = this.G.m.focus && this.focus(this.pings);
    if (f) this.mark(f);
    if (this.main) this.main.t = 1;
  }
  update(dt) {
    const G = this.G,
      p = this.model.position,
      on = G.set.nav && G.state === 'fly';
    this.fly(dt);
    for (const e of this.pings) e.t += dt;
    this.pings = this.pings.filter((e) => e.t < FADE && e.m.alive && !e.m.gone);
    if (this.main) this.main.t += dt;
    if (this.live > 0) return this.watch(dt);
    this.next -= dt;
    if (this.next < 0) {
      this.next += this.every;
      this.r = 0;
      this.ox = p.x;
      this.oz = p.z;
      this.max = Math.hypot(p.x - G.q.p[0], p.z - G.q.p[2]) + REACH;
      this.todo = this.targets();
      this.pick = G.m.focus ? this.focus(this.todo.map((m) => ({ m, x: m.x, z: m.z }))) : null;
      if (on) {
        G.snd.sweep();
        if (!this.told) {
          this.told = true;
          G.log('Søkedronen er i lufta. Den melder posisjoner hvert ' + (NTH[this.every] || this.every + '.') + ' sekund.');
        }
      }
    }
    if (this.r >= 0) {
      this.r += (this.max / SWEEP) * dt;
      const end = this.r >= this.max;
      this.todo = this.todo.filter((m) => {
        if (!end && Math.hypot(m.x - this.ox, m.z - this.oz) > this.r) return true;
        if (!m.alive || m.gone) return false;
        const e = { m, x: m.x, y: m.y, z: m.z, t: 0, v: !!m.type };
        this.pings = this.pings.filter((q) => q.m !== m);
        this.pings.push(e);
        this.seen.set(m, e);
        return false;
      });
      // the objective marker moves when the sweep has passed all the men it is about
      const f = this.pick;
      if (f && !f.men.some((e) => this.todo.includes(e.m))) {
        f.men = f.men.map((e) => this.seen.get(e.m)).filter((e) => e && e.m.alive && !e.m.gone);
        if (f.men.length) this.mark(f);
        this.pick = null;
      }
      if (end) this.r = -1;
    }
    // everyone at the marker is gone: go on to the next known place, without news of anyone
    if (this.main && !this.main.men.some((m) => m.alive && !m.gone)) {
      this.main = null;
      const f = this.focus([...this.seen.values()]);
      if (f) this.mark(f);
    }
  }
}
