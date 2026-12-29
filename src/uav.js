import * as T from 'three';
import { Geo, matte, clamp } from './util.js';
import { pulseU } from './look.js';
// The friendly search drone, and its pulse. Every five seconds a ring runs out over the ground from under the pilot, at the same time in
// the picture (a term in the ground's shader, pulseU in look.js) and on the map. Each enemy it reaches is marked where he stood just
// then. The mark never follows him, and fades. Nav draws the marks.
// Inside a building the pulse only tells which room he is in. Whoever fires at the drone shows himself at once, see shot().
// When it goes: G.m.pulse, or in a story Story.scan. 'on', 'weak' (seldom, and up to SLIP metres wrong) or 'off'.
export const FADE = 4.3, // seconds a mark stays
  RUN = 2.5; // seconds the ring takes out to REACH
const REACH = 335, // the map shows this far around the pilot
  EVERY = 5,
  SLIP = 9,
  // How far out the ring is, k from 0 to 1. It grows by the same share all the time, because that is an even speed in the picture:
  // from 8 to 80 metres, most of what a pilot sees of the ground, it takes 1.4 seconds.
  far = (k) => 6 * (REACH / 6) ** k;
const drop = (l, i) => {
  for (; i < l.length - 1; i++) l[i] = l[i + 1];
  l.length--;
};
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
    this.wipe();
    this.told = false;
    this.live = 0; // seconds left of live positions, called in as support
  }
  // nothing is known, and no ring on its way
  wipe() {
    this.pings = []; // on the map now: {m, x, y, z, t (age), v (vehicle), b and room (inside a building), weak}
    this.seen = new Map(); // last known place of everyone
    this.main = null; // the place to search, for missions with focus()
    this.todo = [];
    this.pick = null;
    this.r = -1; // radius of the running ring, -1 between two of them
    this.k = 0;
    this.next = 1;
    pulseU.uPu.value.w = 0;
  }
  start() {
    this.stop();
    const G = this.G,
      o = (this.o = G.m.uav || {});
    this.next = 1.6;
    this.a = -1.95; // ahead of the pilot at the start, so it is there to be seen
    this.c = [o.x ?? G.base.x, 0, o.z ?? G.base.z - 60];
    this.c[1] = G.world.height(this.c[0], this.c[2]);
    this.model.visible = true;
    this.fly(0);
  }
  get mode() {
    const G = this.G;
    return G.story ? G.story.scan : G.m.pulse || 'on';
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
    this.main = { x, y: this.G.world.base(x, z) + 3, z, label: f.label, r: f.r, main: true, kind: 'place', men: f.men.map((e) => e.m), t: 0 };
  }
  // Stays on the area: everyone is shown where he is right now, no sweeps.
  watch(dt) {
    this.live = Math.max(0, this.live - dt);
    this.r = -1;
    this.next = 0; // an ordinary sweep follows at once
    this.pings = this.targets().map((m) => ({ m, x: m.x, y: m.y, z: m.z, t: 0.7, v: !!m.type, b: null, room: null, weak: false }));
    for (const e of this.pings) {
      this.seen.set(e.m, e);
      if (e.m.floor !== undefined) this.inside(e);
    }
    const f = this.G.m.focus && this.focus(this.pings);
    if (f) this.mark(f);
    if (this.main) this.main.t = 1;
  }
  // Somebody is known to be here now.
  put(m, weak) {
    let e = null;
    for (let i = 0; i < this.pings.length; i++) if (this.pings[i].m === m) drop(this.pings, i--);
    e = { m, x: m.x, y: m.y, z: m.z, t: 0, v: !!m.type, b: null, room: null, weak: !!weak };
    if (weak) {
      const a = Math.random() * 6.283,
        d = Math.sqrt(Math.random()) * SLIP;
      e.x += Math.cos(a) * d;
      e.z += Math.sin(a) * d;
    } else if (m.floor !== undefined) this.inside(e);
    this.pings.push(e);
    this.seen.set(m, e);
    return e;
  }
  // which building and room
  inside(e) {
    const G = this.G,
      h = G.story && G.story.h;
    if (h && h.rf && this.find(e, h)) return;
    for (const b of G.world.blds || []) if (b !== h && Math.abs(b.x - e.x) < 60 && Math.abs(b.z - e.z) < 60 && this.find(e, b)) return;
  }
  find(e, b) {
    const x = e.x - b.x,
      z = e.z - b.z,
      r = b.at(x * b.c - z * b.s, e.y - b.y + 0.5, x * b.s + z * b.c);
    if (!r) return false;
    e.b = b;
    e.room = r;
    return true;
  }
  // He has fired at the drone, and is seen where the shot came from. Whether the pulse goes or not.
  shot(m) {
    const G = this.G,
      p = G.q.p;
    if (!m || m.own || !G.set.nav || Math.hypot(m.x - p[0], m.z - p[2]) > REACH) return;
    for (const e of this.pings)
      if (e.m === m && !e.room && !e.weak && Math.hypot(e.x - m.x, e.z - m.z) < 3) {
        if (e.t > 0.6) e.t = 0.6; // it was just marked here: it stays, and does not lock on again
        return;
      }
    const e = this.put(m, false);
    e.b = e.room = null;
  }
  update(dt) {
    const G = this.G,
      mode = this.mode,
      on = G.set.nav && G.state === 'fly',
      up = !G.lost && !G.q.dead && !G.ops.launch.hold; // while there is no picture there is nothing to show it in
    this.fly(dt);
    for (let i = 0; i < this.pings.length; i++) {
      const e = this.pings[i];
      e.t += dt;
      if (e.t >= FADE || !e.m.alive || e.m.gone) drop(this.pings, i--);
    }
    if (this.main) this.main.t += dt;
    if (this.live > 0) {
      pulseU.uPu.value.w = 0;
      return this.watch(dt);
    }
    if (mode === 'off') this.r = -1; // a ring on its way does not go on into a part without it
    if (mode === 'off' || !up) this.next = Math.max(this.next - dt, 0.8); // the first one comes soon after
    else this.next -= dt;
    if (this.next < 0 && this.r < 0) {
      this.next += (this.G.m.uav || this.o || {}).every || (mode === 'weak' ? EVERY * 1.5 : EVERY);
      this.next = Math.max(this.next, RUN + 0.5);
      this.weak = mode === 'weak';
      this.r = this.k = this.locks = 0;
      this.ox = G.q.p[0];
      this.oz = G.q.p[2];
      this.todo = this.targets();
      this.pick = G.m.focus ? this.focus(this.todo.map((m) => ({ m, x: m.x, z: m.z }))) : null;
      if (on) {
        G.snd.sweep(RUN);
        if (!this.told && !G.story) {
          this.told = true;
          G.line('uav.up');
        }
      }
    }
    if (this.r >= 0) this.ring(dt, on && up);
    else pulseU.uPu.value.w = 0;
    // everyone at the marker is gone: go on to the next known place, without news of anyone
    if (this.main && !this.main.men.some((m) => m.alive && !m.gone)) {
      this.main = null;
      const f = this.focus([...this.seen.values()]);
      if (f) this.mark(f);
    }
  }
  ring(dt, on) {
    const G = this.G,
      end = (this.k += dt / RUN) >= 1;
    this.r = far(Math.min(1, this.k));
    const c = G.scene.fog ? G.scene.fog.color : null,
      l = c ? 0.12 + 0.42 * (c.r * 0.25 + c.g * 0.65 + c.b * 0.1) : 0.4; // about as much light as the day has
    pulseU.uPi.value.setRGB(l * 0.82, l * 0.98, l * 1.12);
    pulseU.uPu.value.set(this.ox, this.oz, this.r, on ? (this.weak ? 0.6 : 1) * clamp((1 - this.k) * 8, 0, 1) : 0);
    let n = 0;
    for (let i = 0; i < this.todo.length; i++) {
      const m = this.todo[i];
      if (!end && Math.hypot(m.x - this.ox, m.z - this.oz) > this.r) continue;
      drop(this.todo, i--);
      if (!m.alive || m.gone || Math.hypot(m.x - this.ox, m.z - this.oz) > REACH + 60) continue;
      this.put(m, this.weak);
      n++;
    }
    if (n && on) {
      if (this.locks++ < 3) G.snd.lock();
      if (G.story && !this.weak) G.story.found();
    }
    // the place to search moves when the ring has passed all the men it is about
    const f = this.pick;
    if (f && !f.men.some((e) => this.todo.includes(e.m))) {
      f.men = f.men.map((e) => this.seen.get(e.m)).filter((e) => e && e.m.alive && !e.m.gone);
      if (f.men.length) this.mark(f);
      this.pick = null;
    }
    if (end) this.r = -1;
  }
}
