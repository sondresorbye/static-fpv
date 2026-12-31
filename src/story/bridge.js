// 7. The Bridge. Storm, day fourteen, six minutes. The script is in docs/campaign.md. What people say is in lines.js (br.).
// The bridge itself is in span.js, the weather and the river in storm.js. Here: the column, what the player does, and when.
import { THEM } from '../names.js';
import * as T from 'three';
import { CROSSING } from './clipplan.js';
import { clamp, lerp, Geo } from '../util.js';
import { word } from './crew.js';
import { R, rr, pick } from './stage.js';
import { Bridge, X, Z, Z0, Z1, L, WATER, RAMP } from './span.js';
import { Storm } from './storm.js';

// the light behind the cloud: low in the west, behind the bridge when you come up the river
const DAY = { top: [0.03, 0.04, 0.052], hor: [0.24, 0.25, 0.24], air: [0.17, 0.2, 0.22], sun: [1, 0.86, 0.66], sky: [0.72, 0.84, 1], i: 0.8, h: 1.5, fog: 0.0022, cov: 0.93, cum: 0.4, wisp: 0.2, cl: [0.4, 0.5], az: 3.32, el: 0.16, wind: 6, turb: 0.8, exp: 1.5, sat: 0.95 };
const SKY = {
  storm: { sun: [1, 0.86, 0.68], i: 1.05, sky: [0.66, 0.8, 1], h: 1.2, fog: [0.074, 0.092, 0.108], d: 0.0027, mist: 0.5, exp: 1.0, murk: 260 },
  worse: { i: 0.7, h: 1.05, fog: [0.056, 0.071, 0.085], d: 0.0033, mist: 0.6, exp: 1.0, murk: 220 },
  after: { sun: [1, 0.72, 0.44], i: 3.2, sky: [0.78, 0.86, 1], h: 0.85, fog: [0.34, 0.26, 0.19], d: 0.0019, mist: 0.12, exp: 1.35, murk: 1e9 },
};
const LIMIT = 3, // so many may get away. One more, and it is lost
  // down from the field in the north-west, up the ramp, over, and into the trees in the south
  LANE = [[-800, -158], [-742, -146], [-690, -134], [-640, -122], [-598, -106], [-570, -88], [X, -68], [X, -40], [X, Z0], [X, 60], [X, 170], [X, 280], [X, 300], [X + 6, 318], [X + 22, 338], [X + 36, 366], [X + 41, 398], [X + 44, 432]],
  TYPES = ['ifv', 'tank', 'lorry', 'truck', 'ifv', 'truck', 'lorry', 'tank', 'truck', 'lorry', 'truck', 'truck'],
  FRAMED = 7, // the second tank has a frame against drones over its turret. One is enough: no part needs it gone
  REACH = { tank: 95, ifv: 105 },
  EAST = { x: X + 126, z: 122, yaw: Math.PI / 2, v: 17, h: 9 }, // up the river, from behind our own hill
  dist = (a, b) => Math.hypot(a.x - (b.x ?? b[0]), a.z - (b.z ?? b[2] ?? b[1])),
  E = new T.Euler(),
  Q = new T.Quaternion(),
  V = new T.Vector3();

// the wind in each part: how hard, and how long it is calm between the gusts
const WIND = {
  marks: { base: 6, peak: 13, gap: [5, 6.5] },
  ring: { base: 6, peak: 13.5, gap: [5, 6.5], seed: 77 },
  house: { base: 6, peak: 12, every: 0 },
};

// ---- the column ----
class Column {
  constructor(S) {
    this.S = S;
    this.B = S.B;
    this.l = [];
    this.men = [];
    this.falls = [];
    this.v = 3.9;
    this.halt = 0;
    this.gap = 8;
    this.beams = new Beams(S);
  }
  // s: metres along the lane
  add(type, s, o = {}) {
    const S = this.S,
      B = this.B,
      v = S.U.vehicle(type, X, Z0, 0),
      c = { v, type, i: o.i ?? this.l.length, len: v.d.size[2], e: 0 };
    v.d = { ...v.d, hp: o.first ? 45 : v.d.hp, range: REACH[type] || v.d.range };
    v.hp = v.d.hp;
    // the deck is between them and what goes off under it
    v.damage = (n, p) => (p && p[1] < v.y - 1 ? false : Object.getPrototypeOf(v).damage.call(v, this.p && this.p.c === c && type === 'tank' && S.beat.id === 'banks' ? Math.min(n, v.hp - 1, 8) : n, p));
    c.d = S.stage.drive(v, LANE, { floor: (x, z) => B.floor(x, z), want: () => this.want(c), acc: 1.5, dec: 3.5, bounce: 0.6, loose: true });
    c.d.at = s;
    v.y = c.d.px = c.d.pz = undefined;
    c.d.move(0);
    c.first = !!o.first;
    if (o.net && type === 'tank' && !o.dead) v.fence();
    if (type === 'lorry' && !o.dead && !o.empty) this.seat(c);
    if (o.dead) {
      // burnt out before this scene began
      v.alive = false;
      v.old = 1;
      v.quiet = true;
      v.hull.material = S.stage.burnt;
      if (v.tur) v.tur.material = S.stage.burnt;
      c.d.wreck = { still: true, sp: 0, f: S.stage.burn(v.x, v.z, 1, v.y + 1.2, 1e9, 9) };
    }
    this.l.push(c);
    this.l.sort((a, b) => b.d.at - a.d.at);
    return c;
  }
  // where on the lane a place on the bridge is
  s(z) {
    if (!this.map) {
      const c = this.l.length ? this.l[0].d : null,
        d = c || new T.CatmullRomCurve3(LANE.map((p) => new T.Vector3(p[0], 0, p[1])), false, 'centripetal'),
        k = c ? c.c : d,
        len = k.getLength();
      this.map = [];
      for (let i = 0; i <= 600; i++) this.map.push([(i / 600) * len, k.getPointAt(i / 600).z]);
    }
    const m = this.map,
      i = m.findIndex((p, i) => i > 60 && p[1] >= z);
    if (i < 0) return m[m.length - 1][0];
    const a = m[i - 1],
      b = m[i];
    return a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1] || 1);
  }
  seat(c) {
    c.men = [];
    for (let k = 0; k < 6; k++) {
      const a = this.S.stage.man(c.v.x, c.v.z, {});
      a.ride(c.v, k % 2 ? 0.62 : -0.62, 1.24, -0.2 - ((k / 2) | 0) * 1.35, 'sit', k % 2 ? -1.57 : 1.57);
      c.men.push(a);
      this.men.push(a);
    }
  }
  get living() {
    return this.l.filter((c) => c.v.alive && !c.over && !c.gone);
  }
  get wrecks() {
    return this.l.filter((c) => !c.v.alive && !c.gone && c.v.z > Z0 - RAMP - 6 && c.v.z < Z1 + 4);
  }
  // how many of them are out on the bridge
  get on() {
    return this.living.filter((c) => c.v.z > Z0).length;
  }
  get front() {
    return this.living[0];
  }
  get tail() {
    const l = this.living;
    return l[l.length - 1];
  }
  // a wreck with nobody alive in front of it
  get stopped() {
    const w = this.wrecks[0],
      f = this.front;
    return !!w && (!f || f.d.at < w.d.at);
  }
  get shut() {
    const l = this.wrecks,
      w = l[l.length - 1],
      t = this.tail;
    return l.length > 1 && (!t || t.d.at > w.d.at);
  }
  ahead(c) {
    let b = null;
    for (const o of this.l) if (o !== c && !o.gone && !o.over && o.d.at > c.d.at && (!b || o.d.at < b.d.at)) b = o;
    return b;
  }
  want(c) {
    if (!c.d) return 0; // not on the road yet
    if (c.over) return c.park ? 3.5 : 6;
    if (this.halt > 0 || c.back || c.hold || (c.v.z > c.stay && c !== this.front)) return 0;
    if (c.nudge) return c.nudge;
    const f = this.ahead(c);
    let w = this.v * (this.B.broken && c.v.z > Z(2) && c.v.z < Z(8) ? 0.85 : 1);
    if (f) {
      const g = f.d.at - c.d.at - (f.len + c.len) / 2;
      w = clamp((g - (!f.v.alive ? 2.4 : f.v.v > 0.5 ? this.gap : this.space || 2.4)) * 0.7, 0, w);
    }
    return w;
  }
  step(dt) {
    const S = this.S,
      m = S.m;
    this.halt -= dt;
    this.l.sort((a, b) => b.d.at - a.d.at);
    for (const c of this.l) {
      if (c.gone) continue;
      const v = c.v;
      if (c.back && v.alive) {
        // out the way he came
        const o = this.l.find((q) => q !== c && !q.gone && q.d.at < c.d.at);
        c.bs = Math.min(this.vb || 2.3, (c.bs || 0) + dt * 0.7);
        if (!o || c.d.at - o.d.at > (c.len + o.len) / 2 + 1) c.d.at -= c.bs * dt;
        else c.bs = 0;
        v.v = 0.5;
        v.rev = 0.5;
        const n = this.living.filter((q) => q.d.at > c.d.at).pop();
        if (n && !n.back && n.d.at - c.d.at > (n.len + c.len) / 2 + 6 && n.d.at < (this.wrecks[0] || n).d.at) n.back = true;
        if (v.z < Z0 - RAMP - 16) this.away(c, true);
      }
      if (v.alive && !c.over && v.z > Z1 + 9) this.away(c);
      if (c.over && c.d.done && !c.park) this.clear(c);
    }
    if (this.B.down) this.slide(dt);
    if (m.push && !this.B.down) this.shove(dt);
    this.falls = this.falls.filter((f) => !this.drop(f, dt));
    for (const a of this.men) this.foot(a);
    this.lamps();
  }
  // the road goes down under them: they go with it, and slide towards the lowest place
  slide(dt) {
    const B = this.B;
    for (const c of this.l) {
      const v = c.v,
        i = Math.floor((v.z - Z0) / L);
      if (c.gone || c.fell || c.over || c.hang || i < 3 || i > 6 || B.span[i].gone) continue;
      if (!c.loose) {
        c.loose = true;
        c.slip = 0;
        v.driver = null;
        v.update = () => {};
      }
      const k = (B.off[i + 1] - B.off[i]) / L;
      if (Math.abs(k) > 0.09) c.slip -= k * 8 * dt;
      v.z += c.slip * dt;
      const y = B.floor(X, v.z);
      if (y < -90) continue;
      v.y = y;
      v.o.position.set(v.x, y, v.z);
      v.o.quaternion.setFromEuler(E.set(-Math.atan(k), v.yaw, 0, 'YXZ'));
      const f = c.d.wreck && c.d.wreck.f;
      if (f) (f.y = y + 1.1), (f.z = v.z);
    }
  }
  // over, or out: he is gone from here, and he is counted
  away(c, back) {
    const S = this.S,
      v = c.v;
    if (S.still) return;
    S.m.over++;
    S.note(back ? 'backed out' : 'across');
    if (back) {
      this.clear(c);
      S.say(S.m.over <= 5 ? ['br.out', 'br.away.n' + S.m.over] : 'br.out', { old: 6 });
      return;
    }
    c.over = true;
    if (c.men) for (const a of c.men) a.m.brave = 0;
    if (v.type === 'ifv' || v.type === 'tank') {
      // he stops on the south bank, and now he is behind you
      const n = (this.parked = (this.parked || 0) + 1);
      c.park = true;
      c.d.route([[X + 8, Z1 + 26], [X + 17 + n * 9, Z1 + 26 - n * 4]]);
      S.go(this.gun(S), true);
    }
    if (S.m.over <= 5) S.say('br.over.n' + S.m.over, { old: 6 });
  }
  *gun(S) {
    yield 3;
    S.aside('br.behind', 20);
  }
  clear(c) {
    c.gone = true;
    c.v.alive = false;
    c.v.off = true;
    c.v.remove();
    this.S.U.vehicles = this.S.U.vehicles.filter((v) => v !== c.v);
    for (const a of c.men || []) if (a.on) a.m.gone = true;
  }
  // The one in front puts his nose against the wreck and pushes. It takes a tank six seconds, and anybody else ten.
  shove(dt) {
    const S = this.S,
      B = this.B,
      c = this.front,
      w = c && this.ahead(c);
    if (this.p && this.p.c !== c) (this.p.c.nudge = 0), (this.p.c.v.rev = 0), (this.p = null);
    if (!c || !w || w.v.alive || w.tip) return;
    const g = w.d.at - c.d.at - (w.len + c.len) / 2,
      v = w.v,
      tank = c.type === 'tank';
    if (g > 3.2 || this.halt > 0) return;
    const p = (this.p ||= { c, w, t: 0 });
    p.t += dt;
    c.v.rev = 1;
    if (c.smoke > S.t && R() < dt * 16) {
      const e = engine(c.v);
      S.G.fx.emit(...e, rr(-0.5, 0.5), rr(1.5, 3), rr(-0.5, 0.5), 0.5, rr(1.6, 3), rr(1.5, 3), [0.06, 0.06, 0.06], [0.16, 0.16, 0.16], 0.7, { g: -0.4, drag: 1, wind: 0.8 });
    }
    if (g > 0.25) return void (c.nudge = tank ? 1.5 : 0.8);
    // a hit in front of him, or on him: he stops for a while
    if ((c.stun = (c.stun || 0) - dt) > 0 || p.t < (tank ? 1.6 : 3.4) || (S.beat.id === 'banks' && S.t - S.cpT < 10.4)) return void ((c.nudge = 0.0001), (c.v.rev = 0));
    const k = (tank ? 1 : 0.62) * (S.hard || 1);
    c.nudge = 0.75 * k;
    // it slides on its rims, sideways and turning
    w.e += 1.02 * k * dt;
    w.d.at += 0.75 * k * dt;
    w.d.c.getPointAt(clamp(w.d.at / w.d.len, 0, 1), V);
    v.x = V.x + w.e;
    v.z = V.z;
    v.yaw += 0.17 * k * dt;
    w.d.set();
    v.y = B.floor(X, v.z);
    v.o.position.y = v.y;
    const f = w.d.wreck && w.d.wreck.f;
    if (f) (f.x = v.x), (f.z = v.z), (f.y = v.y + 1.1);
    p.s = (p.s || 0) - dt;
    if (p.s < 0) {
      p.s = rr(0.12, 0.3);
      for (let i = 0; i < 4; i++) S.G.fx.emit(v.x + rr(-1.4, 1.4), v.y + 0.2, v.z + rr(-3, 3), rr(-1, 4), rr(0.5, 3), rr(-2, 2), 0.07, 0.03, rr(0.25, 0.6), [9, 5, 1.6], [4, 1, 0.2], 1, { add: 1, g: 9, wind: 0 });
      S.snd.tone(v.x, v.y, v.z, rr(240, 620), rr(180, 700), rr(0.2, 0.5), 0.5, 'sawtooth', rr(20, 44), 60);
      S.snd.noise(v.x, v.y, v.z, 1500, 700, 0.3, 0.7, 'bandpass', 2, 60);
    }
    if (w.e > 1.05 && !w.hole) {
      w.hole = true;
      B.knock(v.z, 1, 5.5);
      S.snd.clank(v.x, v.y, v.z, 1.6);
      S.snd.noise(v.x, v.y, v.z, 700, 120, 0.9, 1.8, 'lowpass', 0.7, 80);
      B.plume(v.x + 2, v.y, v.z, 9, 1);
    }
    if (w.e > 3.05) {
      w.tip = true;
      c.nudge = 0;
      c.v.rev = 0;
      this.p = null;
      S.note('over the edge');
      S.snd.creak(v.x, v.y, v.z, 1.3);
      this.let(w, { tip: 0, side: 1 });
    }
  }
  // c leaves the road. tip: it hangs on the edge first and rolls over it
  let(c, o = {}) {
    const v = c.v;
    if (c.fell) return;
    c.fell = true;
    c.gone = true;
    v.driver = null;
    v.update = () => {};
    v.box.y0 = v.box.y1 = -999;
    if (v.alive) (v.alive = false), (v.off = true), (c.lit = 2.2), this.S.felled.push(v);
    for (const a of c.men || []) if (a.on) (a.m.alive = false), (a.m.gone = true);
    this.falls.push({ c, v, p: [v.x, v.y, v.z], u: o.u || [0, 0, 0], w: o.w || [0, 0, 0], q: v.o.quaternion.clone(), t: 0, ...o });
  }
  drop(f, dt) {
    const v = f.v,
      S = this.S,
      B = this.B,
      W = S.G.world,
      o = v.o,
      fire = f.c.d.wreck && f.c.d.wreck.f;
    f.t += dt;
    if (f.tip !== undefined && f.tip < 1.05) {
      f.tip += dt * (0.16 + f.tip * 1.15);
      E.set(0, 0, -f.side * f.tip, 'YXZ');
      Q.setFromEuler(E);
      o.quaternion.copy(Q).multiply(f.q);
      const a = f.tip;
      o.position.set(f.p[0] + Math.sin(a) * 0.9 + a * 0.5, f.p[1] - (1 - Math.cos(a)) * 0.6 - a * 0.25, f.p[2]);
      if (fire) (fire.x = o.position.x), (fire.y = o.position.y + 1), (fire.z = o.position.z);
      if (f.tip >= 1.05) {
        f.p = [o.position.x, o.position.y, o.position.z];
        f.q = o.quaternion.clone();
        f.u = [2.4, -1.2, 0];
        f.w = [0.25, 0, -1.5];
        f.t = 0;
      }
      return false;
    }
    const wet = f.p[1] < WATER - 0.4;
    f.u[1] -= (wet ? 2.2 : 9.8) * dt;
    if (wet) for (let i = 0; i < 3; i++) (f.u[i] *= 1 - 2.6 * dt), (f.w[i] *= 1 - 2 * dt);
    for (let i = 0; i < 3; i++) f.p[i] += f.u[i] * dt;
    E.set(f.w[0] * dt, f.w[1] * dt, f.w[2] * dt);
    o.quaternion.premultiply(Q.setFromEuler(E));
    o.position.set(...f.p);
    if (f.c.lit > 0 && wet) f.c.lit -= dt;
    if (fire) (fire.x = f.p[0]), (fire.y = f.p[1] + 1), (fire.z = f.p[2]);
    const g = W.height(f.p[0], f.p[2]) + 0.9;
    if (!f.wet && f.p[1] < WATER + 0.7 && g < WATER) {
      f.wet = true;
      if (fire) fire.life = 0;
      B.splash(f.p[0], f.p[2], 2.3);
      B.splash(f.p[0] + 2, f.p[2] + 2, 1.5);
      S.note('splash');
      S.snd.noise(f.p[0], WATER, f.p[2], 300, 50, 1.4, 2.4, 'lowpass', 0.7, 110);
      S.snd.hiss(f.p[0], WATER, f.p[2], 2.4);
    }
    if (f.p[1] < g) {
      f.p[1] = g;
      if (!f.hit) {
        f.hit = true;
        if (!f.wet) S.snd.clank(...f.p, 1.5), B.plume(...f.p, 8, 1);
      }
      if (Math.abs(f.u[1]) < 3 || wet) {
        f.c.lit = 0;
        return true;
      }
      f.u = f.u.map((u) => u * -0.15);
      f.w = f.w.map((u) => u * 0.3);
    }
    return false;
  }
  // ---- men on the bridge ----
  off(c) {
    let k = 0;
    for (const a of c.men || []) {
      if (!a.alive || !a.on) continue;
      const s = k++ % 2 ? 1 : -1,
        z = c.v.z - 3 + k * 1.5 + rr(-0.5, 0.5);
      this.S.go(
        (function* (col) {
          yield rr(0.1, 2.2);
          if (a.alive && a.on && c.v.alive) col.stand(a, s, z);
        })(this),
        true,
      );
    }
  }
  stand(a, s, z) {
    const m = a.m;
    a.on = null;
    a.deck = true;
    m.floor = this.B.floor(X, z);
    m.y = m.floor;
    m.x = X + s * 2.1;
    a.stop().go(X + s * 2.35, z, 3.6);
    a.idle = (dt, dr) => {
      if (a.T.down > 0) return void ((a.T.down -= dt), (m.pose = m.s = 'prone'));
      if (a.air(dt, dr, 72)) return;
      m.pose = m.s = 'kneel';
      m.yaw = (s * Math.PI) / 2 + Math.sin(this.S.t * 0.5 + z) * 0.5;
    };
  }
  foot(a) {
    const m = a.m;
    if (!a.deck || m.gone) return;
    const y = this.B.floor(X, m.z);
    if (y > -90) return void (m.alive && (m.floor = y), (!m.alive || this.B.down) && (m.y = y));
    // nothing under him any more
    m.alive = false;
    a.deck = false;
    m.floor = undefined;
    m.gone = true;
  }
  // it moves under them: away from the middle
  panic() {
    for (const a of this.men)
      if (a.deck && a.alive && !a.flee) {
        a.flee = true;
        const s = a.m.z < Z(5) ? -1 : 1;
        a.idle = null;
        a.stop().wait(rr(0.1, 0.9), 'prone').go(X + rr(-2.2, 2.2), s < 0 ? Z0 - 40 : Z1 + 30, rr(4.6, 5.6)).gone();
      }
  }
  // ---- lamps ----
  lamps() {
    const S = this.S,
      G = S.sky.glow,
      c0 = S.G.cam.position,
      l = [];
    for (const c of this.l) {
      const v = c.v,
        on = c.lit > 0 || (v.alive && !c.gone);
      if (!on) continue;
      const d = Math.hypot(v.x - c0.x, v.z - c0.z);
      l.push([d, c]);
    }
    l.sort((a, b) => a[0] - b[0]);
    this.beams.begin();
    for (const [d, c] of l.slice(0, 14)) {
      const v = c.v,
        k = c.lit > 0 ? Math.min(1, c.lit) : 1,
        t = v.type === 'tank' || v.type === 'ifv',
        f = v.d.size[2] / 2,
        h = t ? 1.3 : v.type === 'uaz' ? 0.95 : 1.2,
        n = clamp(d / 60, 0.3, 1),
        m = clamp(d / 40, 0.45, 1);
      for (const s of [-1, 1]) {
        // small up close: you see the lamp, not a ball of light
        V.set(s * 0.82, h, f + 0.1).applyQuaternion(v.o.quaternion).add(v.o.position);
        G.add(V.x, V.y, V.z, 0.6 * n, [4.6 * k * m, 3.9 * k * m, 2.6 * k * m], 0.35);
        if (d < 130) {
          V.set(s * 0.95, h - 0.1, -f - 0.1).applyQuaternion(v.o.quaternion).add(v.o.position);
          G.add(V.x, V.y, V.z, 0.42 * n, [2.4 * k, 0.16 * k, 0.08 * k], 0.5);
        }
      }
      this.beams.add(v.o, h, f, k);
    }
    this.beams.end();
  }
  // as it is now, for the checkpoint
  save() {
    return this.l.filter((c) => !c.gone && !c.over && (c.v.alive || (c.v.z > Z0 - RAMP - 6 && c.v.z < Z1 + 4))).map((c) => [c.type, +c.d.at.toFixed(1), c.v.alive ? 0 : 1, c.first ? 1 : 0, 0, c.stay || 0, c.v.net ? 1 : 0]);
  }
}
// Headlights in the rain: a cone of light in front of each of them, and the light it leaves on the road. One draw call.
class Beams {
  constructor(S) {
    const p = [],
      a = [], // how bright: along and across
      n = 12,
      L = 15,
      r1 = 2.5,
      idx = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2;
      p.push(Math.cos(t) * 0.75, Math.sin(t) * 0.12, 0, Math.cos(t) * r1, Math.sin(t) * 1.25 - 0.75, L);
      a.push(1, 0, 0, 0);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const o = p.length / 3;
    for (const [x, z] of [[-2.7, 1], [2.7, 1], [2.7, 17], [-2.7, 17]]) p.push(x, -1.12, z), a.push((z - 1) / 16, 1 + (x > 0 ? 1 : 0));
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('k', new T.Float32BufferAttribute(a, 2));
    g.setIndex(idx);
    this.m = new T.InstancedMesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        uniforms: { D: { value: 0 } },
        vertexShader: 'attribute vec2 k; varying vec2 a; varying float f,e; uniform float D; void main(){ vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); a=k; f=exp(-D*-p.z*.5); e=smoothstep(.5,4.,-p.z); gl_Position=projectionMatrix*p; }',
        fragmentShader: 'varying vec2 a; varying float f,e; void main(){ float b; if(a.y>.5){ float x=(a.y-1.5)*2.; b=.42*smoothstep(0.,.16,a.x)*pow(max(0.,1.-a.x),1.6)*max(0.,1.-x*x); } else b=.085*a.x*a.x; gl_FragColor=vec4(vec3(1.,.86,.6)*b*f*e,1.); }',
      }),
      16,
    );
    this.m.frustumCulled = false;
    this.m.renderOrder = 5;
    this.S = S;
    S.stage.g.add(this.m);
    this.n = 0;
  }
  begin() {
    this.n = 0;
  }
  add(o, h, f, k) {
    if (this.n >= 16) return;
    M.compose(V.set(0, h, f).applyQuaternion(o.quaternion).add(o.position), o.quaternion, S1.setScalar(k));
    this.m.setMatrixAt(this.n++, M);
  }
  end() {
    this.m.count = this.n;
    this.m.visible = this.n > 0;
    this.m.instanceMatrix.needsUpdate = true;
    this.m.material.uniforms.D.value = this.S.G.world.scene.fog.density;
  }
}
const M = new T.Matrix4(),
  S1 = new T.Vector3();

// ---- the house on the hill, and the church beside it ----
const HOUSE = [X - 96, -46],
  CHURCH = [X - 128, -8];
// Odell's house. Seen here from below, and once more on the last morning, from the other side of the river (end.js)
export function whiteHouse(g, hx, y, hz, a) {
  const wall = '#d9d5c8',
    roof = '#4b3a36',
    gable = (w, h, d, y, c) => g.hexa([[-w / 2, y + h, 0.04], [w / 2, y + h, 0.04], [w / 2, y + h, -0.04], [-w / 2, y + h, -0.04], [-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y, -d / 2], [-w / 2, y, -d / 2]], c);
  g.at(hx, y, hz, a);
  g.box(0, 0.3, 0, 10.4, 0.6, 7, '#6f6a61').box(0, 2.1, 0, 10, 3.4, 6.6, wall);
  gable(9.96, 2.7, 6.5, 3.8, wall);
  gable(10.9, 3, 7.9, 3.75, roof);
  g.box(2.6, 6.6, 0.6, 0.7, 2.2, 0.7, '#7b4f43').box(-1, 1.65, 3.33, 1.05, 2.2, 0.08, '#8e2f28').box(-1, 0.55, 3.8, 1.8, 0.3, 1, '#77716a');
  for (const [x, z, w] of [[-3.4, 3.33, 1], [1.6, 3.33, 1], [3.7, 3.33, 1], [5.03, 1.2, 0], [5.03, -1.4, 0]]) w ? g.box(x, 2.3, z, 1.15, 1.25, 0.06, '#23292d').box(x, 2.3, z + 0.03, 0.07, 1.3, 0.05, wall) : g.box(x, 2.3, z, 0.06, 1.25, 1.1, '#23292d');
  g.at(hx - 12, y, hz - 5, 0.35).box(0, 1.5, 0, 5, 3, 4, '#7c3b30');
  gable(5.6, 1.6, 4.8, 3, roof);
}
function village(S) {
  const st = S.stage,
    g = new Geo(),
    wall = '#d9d5c8',
    roof = '#4b3a36',
    gable = (w, h, d, y, c) => g.hexa([[-w / 2, y + h, 0.04], [w / 2, y + h, 0.04], [w / 2, y + h, -0.04], [-w / 2, y + h, -0.04], [-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y, -d / 2], [-w / 2, y, -d / 2]], c),
    [hx, hz] = HOUSE,
    [cx, cz] = CHURCH,
    y = st.h(hx, hz) - 0.3,
    yc = st.h(cx, cz) - 0.5;
  whiteHouse(g, hx, y, hz, 0.35);
  for (let i = 0; i < 15; i++) {
    const x = hx - 9 + i * 1.7,
      z = hz + 11 - i * 0.6;
    g.at(x, st.h(x, z) + 0.5, z, 0.35).box(0, 0, 0, 0.12, 1.1, 0.12, wall).box(0.85, 0.3, 0, 1.7, 0.12, 0.05, wall).box(0.85, -0.1, 0, 1.7, 0.12, 0.05, wall);
  }
  g.at(cx, yc, cz, 0.2).box(0, 2.6, -6, 6.4, 5.2, 11, wall);
  g.at(cx + Math.sin(0.2) * -6, yc, cz + Math.cos(0.2) * -6, 0.2 + Math.PI / 2);
  gable(11.4, 3.6, 7.4, 5.2, roof);
  g.at(cx, yc, cz, 0.2).box(0, 5.2, 0.8, 3.8, 10.4, 3.8, wall).box(0, 9.4, 2.72, 0.9, 1.3, 0.1, '#2b3034').box(1.92, 9.4, 0.8, 0.1, 1.3, 0.9, '#2b3034').cyl(0, 13.6, 0.8, 2.8, 6.4, '#3d4a48', 4, 'y', 0.05).box(0, 17.4, 0.8, 0.12, 1.6, 0.12, '#c9b87a').box(0, 17.6, 0.8, 0.7, 0.12, 0.12, '#c9b87a');
  st.mesh(g);
  st.solid(hx, y, hz, 10, 6, 6.8, 0.35);
  st.solid(cx, yc, cz + 0.8, 4, 15, 4, 0.2);
  st.solid(cx - 1.2, yc, cz - 6, 6.6, 8, 11, 0.2);
  // one window with a light in it. Nobody has said who it is
  const a = 0.35,
    lx = 1.6,
    lz = 3.45;
  S.window = [hx + lx * Math.cos(a) + lz * Math.sin(a), y + 2.3, hz - lx * Math.sin(a) + lz * Math.cos(a)];
}

// ---- how it is lost ----
// Every way has its own sentence, and a second line for those who have lost twice in the same way.
const FAILS = {
  over: ['Too many vehicles crossed the bridge.', 'Hold the one in front back with the small drones.'],
  early: ['You stopped them before they were on the bridge.', 'Wait under the arches until nearly all of them are on it.'],
  out: ['Too many vehicles backed off the bridge.', 'Everything behind the one you hit gets away.'],
  road: ['They opened the road before Bram was ready.', 'Its front is armour. Hit the engine, at the back.'],
  big: ['You used up the heavy drones.', 'It has to hit within four meters of the ring.'],
  drones: ['You ran out of drones.', 'Come in low over the water. They cannot shoot down through the deck.'],
};
// cam: at the south end, low on the road, looking back at the bridge. The one that got over drives across it.
function fail(S, id) {
  if (S.lostIt) return;
  S.lostIt = id;
  S.G.msgs.length = 0;
  S.G.showMsgs();
  const c = S.col.l.filter((q) => q.over && !q.gone && !q.park && q.v.alive).sort((a, b) => a.d.at - b.d.at)[0],
    B = S.B,
    d = c && c.d;
  let from = [X + 2.3, B.top + 0.7, Z1 + 12],
    look = [X, B.top + 1.4, Z1 - 60];
  if (id === 'early' || id === 'out') (from = [X + 1.8, B.floor(X, Z0 - 34) + 1.1, Z0 - 34]), (look = [X, B.top + 1.4, Z0 + 40]);
  else if (id === 'over' && c) {
    d.c.getPointAt(clamp((d.at + 17) / d.len, 0, 1), V);
    from = [V.x, Math.max(S.stage.h(V.x, V.z), B.floor(V.x, V.z)) + 0.55, V.z];
    look = [c.v.x, c.v.y + 1.5, c.v.z];
  } else if (id !== 'over') (from = [X + 58, WATER + 5, Z(5) + 46]), (look = [X, B.top, Z(5) + 14]);
  const [text, hint] = FAILS[id],
    eye = () => (id === 'over' && c ? [c.v.x, c.v.y + 1.4, c.v.z] : look),
    // a camera somebody left standing there. The one that got over drives across it
    o = { at: look, bang: null, cam: { on: { x: from[0], y: from[1], z: from[2] }, offset: [0, 0, 0], look: eye }, hit: id === 'over' && c ? clamp((dist(c.v, from) - c.len / 2) / 3.5, 1.2, 2.6) : 2.2, text, hint };
  S.note('failed ' + id);
  o.say = { over: 'br.toomany', out: 'br.toomany', early: 'br.early', road: 'br.road' }[id] || 'any.empty';
  S.fail('br.' + id, o);
}

// ---- the arches as the only way ----
// n: which arch. One that has come down is never used. src/gaps.js marks it and lets the guns take those who go around it.
const open = (S, ...l) => l.find((i) => S.B.span[i].arch && S.B.span[i].arch.visible) ?? l[0];
function gap(S, n, line, from) {
  const p = { id: 'arch' + n, x: X, y: WATER + 6.5, z: (Z(n) + Z(n + 1)) / 2, yaw: Math.PI / 2, w: 17, h: 10, name: 'Arch' };
  return S.gaps([p], { deny: { from, half: 130 }, line });
}

// ---- small things the beats share ----
// short rows: what to do now (text, or a function that gives it), anything that goes with it, and the count
const goal = (S, text, ...more) => (S.G.obj = text ? [[{ toString: typeof text === 'function' ? text : () => text }, () => ''], ...more, ['Got away', () => `${S.m.over} of ${S.cap}`]] : []);
const hurt = (S) => !!S.mem.d.facts.krok, // Bram's hand
  level = (S, a, b, c) => (S.G.set.danger > 1 ? c : S.G.set.danger < 1 ? a : b);
// what one part may cost. What is lost is never given back, but a part never begins with nothing to lose either
const allow = (S, n = 2) => (S.cap = Math.max(LIMIT, S.m.over + n));
// how it usually stands when a part begins, for those who start in the middle
function stock(S, id) {
  const m = S.m,
    n = m.n;
  m.over ??= 0;
  m.br ||= [100, 100, 100];
  m.order ||= [];
  const late = id === 'marks' || id === 'ring';
  m.push = late ? 1 : 0;
  m.big ??= 3;
  if (id === 'ring' && !m.order.length) (m.order = [0, 1]), (m.br = [0, 0, 100]);
  if (m.col || id === 'first' || id === 'house') return;
  const lead = 188;
  m.col = [];
  for (let i = 0; i < n; i++) {
    const z = lead - i * 11.6,
      dead = (i === 0 && !late) || (i === n - 1 && id !== 'last');
    if (i === 0 && late) continue;
    m.col.push([TYPES[i], z, dead ? 1 : 0, i ? 0 : 1, 'z', 0, i === FRAMED ? 1 : 0]);
  }
}
function setup(S, id) {
  const m = S.m,
    col = (S.col = new Column(S));
  if (id === 'first') {
    m.over = 0;
    m.col = null;
    for (let i = 0; i < m.n; i++) col.add(i === m.n - 1 ? 'truck' : TYPES[i], 0, { i, first: !i, net: i === FRAMED });
    col.l.forEach((c) => {
      // all but three are out on it already. The next two take ten seconds, and that is as long as a drone needs to get there
      c.d.at = Math.max(4, col.s(Z0 + (m.n - 4) * 21 + 5) - c.i * 21);
      c.v.y = undefined;
      c.d.move(0);
    });
    col.l.sort((a, b) => b.d.at - a.d.at);
    return;
  }
  const late = id === 'marks' || id === 'ring',
    l = (m.col || []).map(([t, at, dead, first, z, stay, net]) => ({ t, at: z ? col.s(at) : at, dead, first, stay, net })),
    f = l.filter((c) => !c.dead).sort((a, b) => b.at - a.at)[0],
    far = f ? Math.max(0, f.at - col.s(late ? 178 : 262)) : 0; // never with the first one almost over
  if (l.length && id !== 'house') for (const c of l) col.add(c.t, Math.max(4, c.at - far), { dead: c.dead, first: c.first, empty: id !== 'last', net: c.net }).stay = c.stay || undefined;
}
// the men on the bridge when the scene is set up again in the middle
function guards(S, n) {
  const c = S.col,
    l = c.living;
  for (let i = 0; i < n && l.length; i++) {
    const v = l[i % l.length].v,
      a = S.stage.man(v.x, v.z, {});
    c.men.push(a);
    c.stand(a, i % 2 ? 1 : -1, v.z + rr(-3, 3));
  }
}
function banks(S) {
  // a machine gun by the south end, and two men with a missile on the north bank
  const [x, z] = [X + 25, 262],
    n = (S.nest = S.U.vehicle('nest', x, z, 2.35));
  n.d = { ...n.d, range: 150, arc: 1.15 };
  n.crew = S.U.man(x - Math.sin(2.35) * 0.55, z - Math.cos(2.35) * 0.55, { nest: n });
  n.crew.yaw = 2.35;
}
const TEAM = [X + 27, 14];
const team = (S, first) => {
  const A = S.G.threats.air;
  A.start({ team: TEAM, missile: { first } });
  S.crew = A.team;
};
const crewed = (S) => !!(S.crew && S.crew[0] && S.crew[0].alive);
// the parts where Bram's big ones are used
const heavyPart = (S) => !!S.beat && (S.beat.id === 'marks' || S.beat.id === 'ring');
// which drone is next
function sortie(G) {
  const S = G.story;
  if (!S) return;
  const big = heavyPart(S) && S.ready;
  G.frame = big ? 'seven' : 'strike';
  if (G.fit.id !== G.frame) G.equip();
  S.flying = big ? 'big' : 'small';
  if (big) {
    G.fit = { ...G.fit, f: { ...G.fit.f, payload: 2.2 } };
    S.ready = false;
    S.note('big one');
  } else S.small--;
}
// what a drone did to the bridge
// the engine deck of a tank, in the world
const engine = (v) => [v.x - Math.sin(v.yaw) * v.d.size[2] * 0.36, v.y + 1.5, v.z - Math.cos(v.yaw) * v.d.size[2] * 0.36];
function struck(S, L) {
  const G = S.G,
    big = S.flying === 'big';
  // a bang close to the one that pushes: he waits a little before he goes on
  const p = S.col.p;
  if (L.boom && p && Math.hypot(L.p[0] - p.c.v.x, L.p[1] - p.c.v.y - 1, L.p[2] - p.c.v.z) < 6.5) {
    const v = p.c.v,
      e = engine(v),
      hold = S.beat.id === 'banks' && p.c.type === 'tank',
      back = Math.hypot(L.p[0] - e[0], L.p[1] - e[1], L.p[2] - e[2]) < 3 || (L.p[2] < v.z - 2 && L.p[1] > v.y - 1);
    if (hold) S.note(`tank ${back ? 'engine' : 'armour'}`);
    if (S.beat.id === 'banks' && (back || !hold)) S.halts = (S.halts || 0) + 1;
    // the hit that ends the part. The tank is still whole, but it is stopped, and that is what he was asked to do
    if (S.decides && (back || !hold) && G.ops.tv.V && G.ops.tv.V.hit === 'hurt') Object.assign(G.ops.tv.V, { title: `${hold ? 'TANK' : 'VEHICLE'} STOPPED IN TIME`, sub: '' });
    // the front is armour: it only shakes. The engine is at the back, and he has to get it going again
    p.c.stun = Math.max(p.c.stun || 0, !hold ? level(S, 6.5, 7.5, 7) : back ? level(S, 16, 11.5, 16) : level(S, 4, 2.6, 2.2));
    if (hold && !S.still) {
      if (back) (p.c.smoke = S.t + p.c.stun), S.say('br.stalled', { old: 4 });
      else (S.knows = true), S.say('br.armour', { old: 4 });
    }
  }
  if (!heavyPart(S)) return;
  if (big) {
    S.m.big = Math.max(0, S.m.big - 1);
    S.readyAt = S.m.big ? S.t + (hurt(S) ? 10 : 7) : 1e9;
    S.ready = false;
  }
  if (!L.boom) return big && S.say('br.wasted', { old: 5 });
  let r = null,
    d = 1e9;
  for (const q of S.B.ring) {
    if (q.hp <= 0 || (q.n === 2) !== (S.beat.id === 'ring')) continue;
    const e = Math.hypot(L.p[0] - q.at[0], L.p[1] - q.at[1], L.p[2] - q.at[2]);
    if (e < d) (d = e), (r = q);
  }
  const n = !r ? 0 : big ? (d < 4 ? 100 : d < 7.5 ? 55 : 0) : d < 4 ? 20 : d < 6 ? 10 : 0;
  S.note(`ring ${r ? r.n : '-'} ${d.toFixed(1)} m ${n}`);
  if (!n) {
    if (big) S.say(S.m.big > 1 ? 'br.wide' : 'br.wide2', { old: 5 });
    return;
  }
  r.hp -= n;
  S.m.br[r.n] = r.hp;
  G.ops.full = true; // see what it did
  G.ops.st.hit++;
  G.ops.radio.clear(); // not a miss, though nobody was hit
  S.B.plume(...r.at, 10, 1.2);
  if (r.hp > 0) return void S.say(big || r.hp < 50 ? 'br.half' : 'br.chip', { old: 5, now: big });
  S.m.order.push(r.n);
  if (S.B.broken < 3) {
    S.B.break(r.n);
    if (S.B.broken === 2) S.still = true; // both are down: the last big one cannot be missed any more
    S.col.halt = 6.5;
    S.col.v = S.v0 * [1, 0.8, 0.65][S.B.broken];
    S.col.panic();
    S.storm.strike(0.8, null, 420);
    S.say(S.B.broken === 1 ? 'br.moved' : 'br.arch', { now: 1 });
  } else {
    S.done = S.mute = true; // not a word until it lies in the river
    G.msgs.length = 0;
    G.showMsgs();
  }
}
// when the next big one is on the rail
function* bench(S) {
  let told = false;
  while (true) {
    if (!S.ready && S.flying !== 'big' && S.t >= S.readyAt) {
      S.ready = true;
      if (!told) S.say(S.beat.id === 'ring' ? 'br.ready3' : 'br.ready1', { old: 8 });
      else S.say(S.m.big > 1 ? 'br.ready2' : 'br.lastbig', { old: 6 });
      told = true;
    }
    // the last one is down, and nobody has taken its place yet
    if (S.flying === 'big' && S.G.lost && S.G.lost.t > 0.4) S.flying = 'none';
    // nothing small left either: he waits for the bench
    S.wait = S.small <= 0 && !S.ready && S.m.big > 0;
    yield 0.2;
  }
}
// somebody shoots from the banks, and that is what a small drone is for
const guns = (S) => (S.nest && S.nest.alive) || crewed(S),
  onGuns = (S) => S.m.big > 0 && S.flying === 'small' && !S.G.q.dead && guns(S);
// what the drone in the air is for, and when the big one comes
const bigline = (S, text) => {
  if (!S.m.big || (S.flying === 'big' && !S.G.lost)) return text;
  const next = S.ready ? 'Big drone next' : `Big drone in ${Math.max(1, Math.ceil(S.readyAt - S.t))} s`;
  if (S.G.q.dead || S.flying !== 'small') return next;
  return onGuns(S) ? `Hit the guns on the bank. ${next}` : `Hit the ring with this one. ${next}`;
};
// The marks say the same as the text: the guns while a small drone is in the air for them, otherwise the rings. The rings wait on the map meanwhile
const pier = (S, ...rings) => [
  () => onGuns(S) && S.nest && S.nest.alive && { u: S.nest, label: 'Machine gun', kind: 'goal' },
  () => onGuns(S) && crewed(S) && { u: S.crew[0], label: 'Missile', kind: 'goal', edge: 1 },
  ...rings.map((f) => () => ((t) => t && { ...t, map: onGuns(S) })(f())),
];
// Those who are left of the trucks and could still get over keep coming, as long as there is a bridge
function* more(S) {
  let n = 0;
  while (n < 9) {
    if (S.col.living.length < 4 && S.col.l.every((c) => c.gone || c.d.at > 40)) {
      S.col.add(TYPES[(3 + n * 2) % TYPES.length], 6, { empty: true });
      if (!n) S.say('br.more', { old: 6 });
      n++;
    }
    yield 1;
  }
}
export const BRIDGE = {
  id: 'bro',
  name: 'The Bridge',
  clips: CROSSING((S) => ({ X, WATER, Z, top: S.B.top, n: open(S, 3, 6) })),
  line: 'Stop the first one and the last one.',
  brief: 'Day fourteen, and a storm. Everything ' + THEM + ' has left here is crossing the old viaduct in one go, and they have started. Stop the first one and the last one, and the rest are stuck. Watch the rain: when it leans over, there is a gust behind it.',
  base: { x: X + 126, z: 122, yaw: Math.PI / 2 },
  range: 90,
  hit: 0.85,
  // off while the column is caught: which one is first and which is last is the task, and they are all in plain sight up there. Then it is
  // about those who shoot from the banks
  pulse: { banks: 'on', marks: 'on', ring: 'on' },
  grain: 0.62,
  tilt: 26,
  sortie,
  fleet: ['strike', 'seven'], // built before take-off
  start(S) {
    const n = S.mem.d.facts.missing || 11;
    return { n: clamp(9 + Math.round((n - 8) / 2), 9, 12), over: 0 };
  },
  build(S, id) {
    const st = S.stage;
    S.m.n ||= 10;
    stock(S, id);
    S.felled = [];
    S.still = S.done = S.ready = S.failed = S.lostIt = false;
    S.flying = 'small';
    S.early = S.soon = false;
    S.hard = 1;
    allow(S);
    S.readyAt = 1e9;
    S.nest = S.crew = null;
    S.sky.start(DAY, { ...SKY.storm, ...(id === 'first' || id === 'last' ? {} : SKY.worse) });
    S.B = new Bridge(S);
    for (const n of S.m.order) S.B.break(n, true);
    S.B.ring.forEach((r, i) => r.hp > 0 && (r.hp = S.m.br[i]));
    S.storm = new Storm(S, { every: [16, 27], ...WIND[id] });
    village(S);
    setup(S, id);
    S.snd.ambience({ birds: 0, muffle: 0.25 });
    S.onLost = (L) => S.lostIt || struck(S, L);
    S.cease = false;
    S.hush = false;
    // our own people are on the hill in the south-east, two of them, watching
    for (const [x, z] of [[X + 150, 196], [X + 152, 198]]) st.man(x, z, { own: 1, yaw: -1.9 }).rest = 'kneel';
  },
  tick(S, dt) {
    const G = S.G;
    S.storm.update(dt);
    S.col.step(dt);
    // rain in their eyes. The big ones cannot weave, and they are given a chance
    G.threats.plan.hit = S.flying === 'big' ? level(S, 0.13, 0.13, 0.07) : level(S, 0.45, 0.55, 0.1);
    if (S.lostIt) S.q.length = 0;
    if (S.window) S.sky.glow.add(...S.window, 1.5, [2.2, 1.5, 0.7], 0.25);
    // the river takes a drone that touches it
    if (!G.q.dead && G.q.p[1] < WATER + 0.12 && Math.abs(G.q.p[2] - 108) < 85 && G.world.height(G.q.p[0], G.q.p[2]) < WATER) {
      S.B.splash(G.q.p[0], G.q.p[2], 0.8);
      G.lose('crash');
    }
    S.sv = (S.sv || 0) - dt;
    if (S.sv < 0 && !S.still) {
      S.sv = 0.5;
      S.m.col = S.col.save();
    }
    if (S.still || S.done || S.failed) return;
    const L = G.lost;
    if (S.soon || S.m.over > S.cap) fail(S, S.beat.id === 'first' && S.early ? 'early' : S.beat.id === 'last' ? 'out' : 'over');
    else if (heavyPart(S) && S.m.big <= 0 && (S.flying !== 'big' || (L && L.t > 1.2))) fail(S, 'big');
    else if (G.left <= 0 && L && L.t > 0.9 && !S.wait && !S.next) fail(S, 'drones');
  },
  // For the line on the screen that says how it is going
  stake(S) {
    if (!S.col || S.still) return null;
    const f = S.col.front,
      left = f && !S.col.stopped ? Math.max(0, Z1 - f.v.z) : 999,
      hold = clamp(1 - S.m.over / (S.cap + 1), 0, 1);
    return { name: 'The Bridge', hold, trend: S.m.over !== S.wasOver ? -1 : left < 60 ? -0.5 : 0, near: left < 60 ? `${Math.round(left / 5) * 5} meters from the far side` : '', left: null };
  },
  skip(S, id) {
    const m = S.m;
    if (id !== 'house') m.col = null;
    if (id === 'ring') (m.br = [0, 0, 100]), (m.order = [0, 1]);
    if (id === 'house') (m.br = [0, 0, 0]), (m.order = [0, 1, 2]);
  },
  beats: [
    {
      // LIE IN WAIT. The first one must be stopped, but not until the others have followed it out. Under the arches nobody sees you.
      id: 'first',
      name: 'the first one',
      cp: true,
      drones: 6,
      set(S) {
        S.launch = { ...EAST };
      },
      *run(S) {
        const c = S.col,
          n = S.m.n;
        S.told = false;
        S.cap = LIMIT;
        c.v = level(S, 3.3, 3.4, 3.3); // they start further out than they used to, so they drive slower: as much time as before from the moment it is time
        S.snd.music('tense');
        S.place('The Bridge', 'Day fourteen, 16:20.');
        S.mark(() => c.front && !c.stopped && { u: c.front.v, label: 'First', up: 3.4 });
        // once it is time it stays that way, whatever is hit after that. The first one itself does not make it time: it is too early to hit it
        let out = false;
        const time = () => (out ||= c.on >= n - 1 || c.wrecks.some((w) => !w.first));
        S.stage.moves.push(() => (time(), out || c.stopped));
        goal(S, () => (time() || c.wrecks.length ? 'Stop the first one' : `Wait. ${c.on} of ${n} on the bridge`));
        S.say('br.there', { gap: 0.1 });
        yield 1.1;
        // the first thing you see of it, unless the clip has shown it already
        if (!S.told) {
          S.storm.strike(1, [X - 330, 30], 640);
          S.say('br.all', { old: 5 });
          S.say('br.wait', { old: 8 });
        }
        S.go(
          (function* () {
            yield () => c.on >= n - 1;
            if (!c.stopped) S.say('br.now', { now: 1 });
            yield 5;
            S.aside('br.under', 5);
            while (!c.stopped) {
              if (c.front && c.front.v.z > Z1 - 55) S.aside('br.close', 12);
              else if (c.wrecks.length) S.aside('br.notfirst', 12);
              yield 0.5;
            }
          })(),
        );
        yield () => c.stopped;
        S.note('first stopped');
        goal(S, '');
        S.marks = [];
        // those who were not out on it yet turn round, and they are gone
        const off = c.living.filter((q) => q.v.z < Z0 - 4);
        for (const q of off) {
          S.m.over++;
          turn(S, q);
        }
        S.early = off.length > 0;
        // the box said wait, and Odell too. Only three are not out on it when it starts, so counting them is not enough
        S.soon = S.early && !out;
        if (S.soon || S.m.over > S.cap) yield 1e9;
        S.say(off.length ? ['br.stopped', 'br.turned'] : 'br.stopped', { now: 1 });
        yield 2.4;
      },
    },
    {
      // CUT OFF. They all go backwards at once. What is behind the one you hit gets away, what is in front of it stays.
      id: 'last',
      name: 'the way back', // no checkpoint between the two: closing both ends is one job
      set(S) {
        S.launch = { ...EAST };
      },
      *run(S) {
        const c = S.col;
        allow(S);
        c.vb = level(S, 1.3, 2.3, 2.3);
        S.G.left = Math.max(S.G.left, 5);
        S.snd.music('pulse');
        goal(S, 'Stop the last one');
        S.mark(() => c.tail && !c.shut && { u: c.tail.v, label: 'Last', up: 3.8 });
        S.say('br.back', { old: 7 });
        yield [() => c.shut || (c.tail && c.tail.v.v < 0.4), 4];
        S.say('br.reverse', { old: 6 });
        S.go(
          (function* () {
            yield 10;
            S.aside('br.low', 8);
            yield 9;
            if (!S.tries) S.aside('br.nolight', 5);
          })(),
        );
        while (!c.shut && c.living.length) {
          if (c.tail && !c.tail.back) c.tail.back = true;
          yield 0.3;
        }
        for (const q of c.l) q.back = false;
        S.note('last stopped');
        S.say('br.shut', { now: 1 });
        yield 2.4;
      },
    },
    {
      // HOLD OFF. The tank pushes the wreck towards the edge. Two clocks: how far it is, and when Bram has his big ones ready.
      id: 'banks',
      name: 'the wreck',
      cp: true,
      drones: 6,
      set(S) {
        S.launch = { ...EAST };
      },
      *run(S) {
        const c = S.col,
          G = S.G,
          until = S.t + level(S, 42, 41, 42);
        allow(S);
        S.storm.deal();
        S.sky.to(SKY.worse, 14);
        S.snd.music('tense');
        for (const q of c.living) c.off(q);
        banks(S);
        team(S, 12);
        const w0 = () => c.p && c.p.w,
          left = () => Math.max(0, 3.05 - (w0() ? w0().e : c.wrecks[0] ? c.wrecks[0].e : 0));
        let last = (S.decides = false);
        goal(S, () => (last ? 'They are ready. Hit the engine once more' : `Hold the wreck for ${Math.max(0, Math.ceil(until - S.t))} s`), ['To the edge', () => left().toFixed(1) + ' m']);
        S.mark(
          // where the engine is shows once you have learned it the hard way
          () => {
            const f = c.front && c.front.v;
            if (!f) return false;
            if (c.front.type !== 'tank') return { u: f, label: 'Pushing', up: 3.2 };
            const e = engine(f);
            return S.knows ? { x: e[0], y: e[1] + 0.8, z: e[2], label: 'Engine', u: f } : { u: f, label: 'Tank', up: 3.2 };
          },
          () => S.nest.alive && { u: S.nest, label: 'Machine gun', side: true, kind: 'foe' },
          () => crewed(S) && { u: S.crew[0], label: 'Missile', side: true, kind: 'foe' },
        );
        c.space = 7; // room behind the tank for one who dares to fly in there
        S.knows = S.tries > 0;
        S.say('br.saving');
        yield 7;
        // it takes its time: 3 meters in about twenty seconds when nobody stops it
        S.m.push = 1;
        S.hard = level(S, 0.112, 0.133, 0.128);
        S.say('br.doing', { old: 6 });
        S.say('br.engine', { old: 9 });
        const w = () => S.log.some((l) => l[2] === 'over the edge' && l[0] > S.cpT);
        S.go(
          (function* () {
            yield 13;
            if (S.nest.alive) S.aside('br.guns', 8);
          })(),
        );
        yield () => w() || S.t >= until;
        // No clock ends this. He is ready, and needs the tank stopped once more, in the engine
        if (!w()) {
          const n = S.halts || 0;
          last = S.decides = true;
          S.say('br.isready', { now: 1 });
          G.left = Math.max(2, G.left);
          S.knows = true;
          if (c.p) c.p.c.stun = Math.min(c.p.c.stun || 0, 2);
          yield () => w() || (S.halts || 0) > n;
        }
        if (w()) {
          yield 1.2;
          fail(S, 'road');
          yield 1e9;
        }
        // It stands and burns, and he has seen it. Then the other one puts his weight behind it
        S.decides = false;
        S.note('stopped in time');
        yield 2.4;
        S.marks = [];
        goal(S, '');
        S.still = true; // nothing is lost from here to the checkpoint
        S.hard = 1.25;
        S.snd.music('rise');
        for (const q of c.l) q.stun = 0;
        if (c.living.length && c.living[0].v.hp < 40) c.living[0].v.hp = 40;
        const see = () => {
          const k = w0(),
            f = c.falls[0],
            v = f ? f.v : k ? k.v : (c.wrecks[0] || c.front || { v: { x: X, y: S.B.top, z: 188 } }).v,
            y = f ? v.o.position.y : v.y;
          return { x: f ? v.o.position.x : v.x, y: Math.max(y, WATER), z: v.z };
        };
        // if you have no drone in the air, she holds the picture on it
        yield [() => w() || G.lost, 5];
        if (G.lost) {
          const v = see(),
            eye = [X + 31, S.B.top + 1.5, v.z + 25];
          S.wait = true;
          S.shot({ len: 9, min: 3, fov: 0.5, from: (t) => [eye[0], eye[1] - t * 0.4, eye[2]], to: () => ((v.x += (see().x - v.x) * 0.09), (v.y += (see().y - v.y) * 0.09), [v.x, v.y, v.z]) });
        }
        yield [w, 14];
        S.say('br.no', { now: 1, gap: 0.5 });
        yield [() => S.log.some((l) => l[2] === 'splash' && l[0] > S.cpT), 6];
        S.storm.strike(0.7, null, 500);
        yield [() => !S.view, 5];
        S.wait = false;
        S.say('br.moving');
        S.m.col = S.col.save(); // without the wreck
        yield 1;
      },
    },
    {
      // BRING DOWN. Three big ones for two piers. Slow, in the calm between two gusts, or fast because they are getting over?
      id: 'marks',
      name: 'the piers',
      cp: true,
      set(S) {
        S.launch = { ...EAST };
        guards(S, 8);
      },
      *run(S) {
        const c = S.col,
          G = S.G;
        S.still = false;
        allow(S);
        S.hard = 1;
        S.m.push = 1;
        S.m.big = 3;
        S.small = hurt(S) ? 4 : 6;
        G.left = S.small + S.m.big;
        c.v = S.v0 = level(S, 2.3, 2.55, 2.7);
        // the two at the back stop out on the steel. They do not dare to go on, and they cannot go back
        if (c.living.length > 3) c.living.slice(-2).forEach((q, k) => (q.stay = Math.max(k ? 111 : 136, q.v.z)));
        c.gap = 19;
        c.space = 17; // nobody dares to stand close out here
        for (const q of c.l) q.back = false;
        Object.assign(S.storm.o, WIND.marks);
        S.storm.deal();
        if (!S.nest) banks(S);
        team(S, 16);
        S.snd.music('pulse');
        S.mark(...pier(S, ...S.B.ring.slice(0, 2).map((r) => () => r.hp > 0 && { x: r.at[0], y: r.at[1], z: r.at[2], label: 'Ring ' + (r.n + 1), side: r.n === 1 && S.B.ring[0].hp > 0 })));
        goal(S, () => bigline(S, 'Break both piers at the rings'));
        S.readyAt = S.t + 1;
        S.say('br.itself', { gap: 0.2 });
        S.say('br.three', { old: 9 });
        S.say('br.rest', { old: 14 });
        S.say('br.painted', { old: 13 });
        S.go(bench(S));
        S.go(more(S));
        S.go(
          (function* () {
            yield 21;
            S.aside('br.calm', 5);
            yield 16;
            S.aside('br.gust', 6);
            yield 14;
            S.aside('br.hold', 8);
          })(),
        );
        let near = 0;
        while (S.B.broken < 2) {
          const f = c.front;
          if (f && f.v.z > Z1 - 45 && S.t - near > 22 && c.halt < 0) (near = S.t), S.say('br.close', { old: 3 });
          yield 0.25;
        }
        yield 3;
      },
    },
    {
      // GET THROUGH. The last ring is on the far side. Under the deck, out over the river, round, and back in against the wind.
      id: 'ring',
      name: 'the last ring',
      cp: true,
      set(S) {
        S.launch = { ...EAST };
        guards(S, 4);
      },
      *run(S) {
        const c = S.col,
          G = S.G;
        S.still = false;
        allow(S);
        S.hard = 1;
        S.m.push = 1;
        S.m.big = 2; // with a bad hand Bram is slower, but there are just as many
        S.small = 4;
        G.left = S.small + S.m.big;
        c.v = S.v0 = level(S, 1.7, 2.1, 2.3);
        c.gap = 19;
        c.space = 17;
        Object.assign(S.storm.o, WIND.ring);
        S.storm.deal();
        if (!S.nest) banks(S);
        team(S, 14);
        S.snd.music('rise');
        const r = S.B.ring[2];
        S.mark(...pier(S, () => r.hp > 0 && { x: r.at[0], y: r.at[1], z: r.at[2], label: 'Last ring' }));
        goal(S, () => bigline(S, 'Break the last ring'));
        S.readyAt = S.t + 1;
        S.say('br.far', { old: 8 });
        // the arch that still stands. The other one lies in the river
gap(S, open(S, 3, 6), 'br.gap', [[X - 34, 252], [X + 30, 246], [X - 34, 18]]);
        S.go(bench(S));
        S.go(more(S));
        S.go(
          (function* () {
            yield 17;
            S.aside('br.turn', 6);
          })(),
        );
        let near = 0;
        while (!S.done) {
          const f = c.front;
          if (f && f.v.z > Z1 - 45 && S.t - near > 18 && c.halt < 0) (near = S.t), S.say('br.close', { old: 3 });
          yield 0.25;
        }
        S.still = true;
        S.wait = true;
      },
    },
    {
      id: 'fall',
      name: 'the fall',
      *run(S) {
        const c = S.col,
          B = S.B,
          G = S.G;
        S.wait = true;
        S.still = true;
        S.cease = S.hush = S.mute = true;
        S.marks = [];
        goal(S, '');
        S.q.length = 0;
        G.threats.air.start({});
        G.ops.radio.clear();
        S.snd.music('hush');
        c.halt = 1e9;
        S.storm.next = 1e9;
        // those who are past the middle make it
        const late = c.living.filter((q) => q.v.z > Z(7) - 2);
        S.m.over = Math.min(S.cap, S.m.over + late.length);
        for (const q of late) (q.over = true), (q.d.want = () => 6);
        const y = B.top,
          m = Z(5);
        // from above the road and from where the wind comes, so that the spray blows away from us and stays below and behind them
        S.shot({ len: 11.4, min: 6, fov: 0.56, from: (t) => [X + 47 - t * 0.8, y + 6 - t * 0.3, m + 25 - t * 0.5], to: (t) => [X, y - 3 - clamp(t - 2.5, 0, 5) * 1.3, m - clamp(t - 5.4, 0, 3.4) * 3.2] });
        B.break(B.ring.findIndex((r) => r.o.visible));
        yield 0.2;
        G.ops.radio.clear();
        yield 0.95;
        S.go(hang(S), true);
        B.collapse({
          span: (i) => {
            for (const q of c.l) {
              if (q.fell || q.over || q.hang || q.v.z < Z(i) - 1.5 || q.v.z > Z(i + 1) + 1.5) continue;
              const side = q.v.z < Z(5) ? 1 : -1;
              c.let(q, { u: [rr(-0.7, 0.7), Math.min(-2, B.vel[i] * 0.7), side * rr(0.5, 3)], w: [side * rr(0.25, 0.9), 0, rr(-0.5, 0.5)] });
            }
          },
        });
        S.note('collapse');
        yield 2.5;
        S.storm.strike(1.1, [X - 250, m - 40], 900);
        yield [() => !S.view, 12];
        // one is left on the edge
        if (S.hung) {
          const e = S.hung;
          S.shot({ len: 9.5, min: 2.5, fov: 0.42, from: (t) => [X + 23 - t * 0.35, y - 1.2 + t * 0.12, e.z + 20], to: () => [X, Math.max(WATER + 2, e.y - 1), e.z] });
          e.go = S.t + 5.2;
          yield () => !S.view;
        }
        const f = S.felled.filter((v) => v);
        if (f.length) G.ops.tally({ men: 0, own: 0, kills: f }, [X, y, m], 'arty');
        for (const q of c.l) if (!q.gone && !q.over) c.clear(q);
        for (const a of c.men) a.m.gone = true;
      },
    },
    {
      id: 'house',
      name: 'the house',
      cp: true,
      drones: 3,
      set(S) {
        const B = S.B;
        for (const i of [3, 4, 5, 6]) (B.span[i].gone = true), (B.span[i].o.visible = false);
        for (const e of B.cs) if (e.i > 2 && e.i < 7) S.stage.drop(e.c);
        for (const w of B.wall) if (w.i > 2 && w.i < 7) w.on = false;
        for (const i of [4, 6]) {
          for (const p of B.piers[i]) p.visible = false;
          S.stage.drop(B.piers[i].c);
        }
        B.tower.visible = false;
        S.stage.drop(B.towerC);
        B.tornEnds();
        B.place();
        for (let i = 0; i < 90; i++) B.bits.add(X + rr(-5, 5), 0, rr(Z(3) + 3, Z(7) - 3), rr(1.5, 3.2), rr(0.8, 1.6), rr(1.8, 4.4), 0, -9, { heap: 1.5 });
      },
      *run(S) {
        const G = S.G;
        S.still = S.cease = true;
        S.hush = true;
        S.launch = { x: X + 104, z: 118, yaw: Math.PI / 2 - 0.42, v: 12, h: 13 };
        G.threats.air.start({});
        S.wait = false;
        S.sky.to(SKY.after, 13);
        S.storm.o.every = 0;
        S.storm.next = 1e9;
        S.go(
          (function* () {
            const o = S.storm.o,
              r0 = o.rain;
            for (let i = 0; i <= 60; i++) {
              const k = i / 60;
              o.rain = lerp(r0, 0.1, k);
              o.base = lerp(6, 2.4, k);
              o.peak = lerp(12, 4, k);
              yield 0.2;
            }
          })(),
        );
        S.snd.music('dawn');
        S.marks = [];
        goal(S, '');
        if (G.left < 2) G.left = 2;
        yield [() => !G.q.dead, 4];
        yield 2.2;
        const n = S.m.over;
        S.say('br.howmany', { gap: 0.9 });
        S.say(n ? 'br.total.n' + n : 'br.none', { gap: 1 });
        if (S.mem.alive('eik')) S.say('br.heard', { gap: 1.3 });
        yield S.said;
        S.mark({ x: S.window[0], y: S.window[1] + 4, z: S.window[2], label: '' });
        S.say('br.house', { gap: 0.9 });
        S.say('br.yes', { gap: 1.1 });
        S.say('br.yours', { gap: 2.6 });
        S.say('br.light', { gap: 1.8 });
        yield S.said;
        S.marks = [];
        S.say('br.relief', { gap: 0.6 });
        S.say('br.foot', { gap: 1.6 });
        yield S.said;
        S.over = true;
        yield 99;
      },
    },
  ],
  finish(S, D) {
    // for The Front Line: how many of them it has to meet
    D.facts.over = S.m.over;
    D.facts.bridge = 1;
  },
  report(S) {
    const n = S.m.over;
    return {
      text: `The Viaduct is down. ${n ? `${n === 1 ? 'One' : word(n)[0].toUpperCase() + word(n).slice(1)} of them got away first.` : 'Nobody got over.'}`,
      top: [
        [n ? `${n} got away` : 'The whole column was stopped', n > 1],
        [S.m.big > 0 ? `Bram has ${word(S.m.big)} big one${S.m.big > 1 ? 's' : ''} left` : 'Bram has nothing left on the bench', 0],
        ["The light is still on in Odell's house", 0],
      ],
    };
  },
};
// he has not come out on the bridge yet. He turns off the ramp and goes back over the field
function turn(S, c) {
  const v = c.v;
  c.d.want = 0;
  c.over = c.park = true; // out of the row, and nobody waits for him
  S.stage.moves.push((dt) => {
    if (!v.alive) return true;
    c.bs = Math.min(4, (c.bs || 0) + dt);
    c.d.at = Math.max(4, c.d.at - c.bs * dt);
    v.v = 0.5;
    if (c.d.at < 8) return S.col.clear(c), true;
    return false;
  });
}
// The one that braked in time, almost. S.hung: where it is. go: when it lets go
function* hang(S) {
  const c = S.col,
    B = S.B,
    e = Z(3) + 3.6;
  yield 5.6;
  let q = c.living.filter((q) => q.v.z < e + 1 && !q.fell).sort((a, b) => b.v.z - a.v.z)[0];
  if (!q || q.v.z < Z(1)) {
    q = c.add('truck', c.s(Z(2) + 4), { empty: true });
  }
  q.hang = true;
  const v = q.v,
    h = (S.hung = { z: e, y: B.top, go: 1e9 }),
    z0 = v.z,
    x0 = v.x;
  v.driver = null;
  v.update = () => {};
  let t = 0,
    a = 0,
    s = -0.2,
    w = 0;
  S.stage.moves.push((dt) => {
    t += dt;
    if (q.fell) return true;
    const k = clamp(t / 2.6, 0, 1),
      in_ = 1 - (1 - k) * (1 - k);
    if (k < 1) {
      // on locked wheels, towards nothing
      v.z = lerp(z0, e - 0.2, in_);
      v.x = lerp(x0, X + 0.5, in_);
      v.y = B.top;
      E.set(0.05 * Math.sin(k * 3.1), 0.12 * in_, 0, 'YXZ');
      v.o.quaternion.setFromEuler(E);
      v.o.position.set(v.x, v.y, v.z);
      return false;
    }
    const go = S.t > h.go,
      to = go ? 2 : 0.2 + 0.055 * Math.sin(t * 1.35) + 0.02 * Math.sin(t * 3.1);
    w += ((to - a) * (go ? 0.7 + a * 2.4 : 2.2) - w * (go ? 0.2 : 1.6)) * dt;
    a += w * dt;
    if (go) s += dt * a * 2.6;
    if (R() < dt * 1.6 && !go) B.bits.add(X + rr(-2.5, 2.5), B.top - 1.1, e + 0.3, 0.3, 0.25, 0.4, 0, 0), S.snd.creak(v.x, v.y, v.z, 0.5);
    E.set(a, 0.12, 0, 'YXZ');
    v.o.quaternion.setFromEuler(E);
    v.o.position.set(X + 0.5, B.top - Math.sin(a) * s + 0.12 * Math.sin(a), e + Math.cos(a) * s);
    h.y = v.o.position.y;
    if (a > 1.15) {
      v.x = v.o.position.x;
      v.y = v.o.position.y;
      v.z = v.o.position.z;
      c.let(q, { u: [0, -3, 1.6], w: [0.5, 0, 0.2] });
      const f = c.falls[c.falls.length - 1];
      S.stage.moves.push(() => ((h.y = Math.max(WATER, f.p[1])), f.wet && f.t > 6));
      return true;
    }
    return false;
  });
}
