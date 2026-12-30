// What people do when they hear a drone: look up, turn, shout to each other, get behind something, lie down, change the magazine, and look for
// it when it is gone. And what a driver does with one on his tail. Which missions have it, and how much of it, is in ON below: a mission
// that is not there is flown exactly as before.
// Nothing here is drawn by lot, and nothing asks R() for a number: what a man does follows from who he is (nature()) and from the time.
// It has three layers, and only the last two change a flight:
//   mind()   who has noticed it, and where he thinks it is. soldier.js turns his head there
//   ready()  asked by threats.engage(): a gunner who has lost it must first turn to where it came out again
//   act()    a man on the stage with a.wary leaves what he was doing and gets behind something. drive() does the same for a driver
import { clamp } from './util.js';
import { cuts } from './world.js';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// ear: m, how far away four motors are heard at full speed. turn: how long it takes to find it again, 1 is normal, 0 not at all.
// duck: m, how close it comes before those who do not shoot make themselves small. swerve: m to the side for a driver, haste: how much faster.
// keen: how much of his time to react is left when he has heard it coming, 0.4 if it is not said. A man can have his own, m.keen.
export const ON = {
  tur: { ear: 60, turn: 1, duck: 9, swerve: 1.6, haste: 1.12 },
  daggry: { ear: 55, turn: 0.3, keen: 0.7, duck: 9, swerve: 1.1, haste: 1 },
  blokk: { ear: 34, turn: 0.35, keen: 0.45, duck: 6 },
  blood: { ear: 60, turn: 1, duck: 9, swerve: 0.6, haste: 1 },
  front: { ear: 65, turn: 1, duck: 11, swerve: 1.4, haste: 1.25 },
};
const TICK = 0.15, // s between two thoughts of one man
  KEEP = 3.4, // s he goes on looking after the last sound
  STILL = { idle: 1, aim: 1, kneel: 1 },
  P = [0, 0, 0];
// 0 to 1, the same for this man every time. n: another number for another habit
const nature = (m, n) => {
  const k = m.ph * 97.31 + m.brave * 41.7 + n * 0.618;
  return k - Math.floor(k);
};

export class Wits {
  constructor(U) {
    this.U = U;
    this.clear();
  }
  clear() {
    this.t = 0;
    this.on = null;
    this.known = false; // has the mission been looked up?
  }
  // Called every step before anybody moves
  update(dt, drone) {
    const T = this.U.threats;
    if (!this.known && T) (this.known = true), (this.on = ON[T.G.mid] || null);
    if (!this.on) return;
    this.t += dt;
    this.d = drone;
    const v = drone.v || [0, 0, 0];
    this.loud = this.on.ear * this.U.hear * (0.5 + 0.5 * clamp(Math.hypot(v[0], v[1], v[2]) / 18, 0, 1.3));
    for (const m of this.U.men) {
      if (m.own || !m.alive || m.gone || m.yields) continue;
      const w = m.wit || (m.wit = { next: this.t + nature(m, 1) * TICK, ear: 0, know: -9, told: 1e9, at: null, see: false, lookT: 0, eyed: -9, turn: 0, cool: 0, c: null, low: -9 });
      if (w.next <= this.t) (w.next = this.t + TICK), this.mind(m, w, drone);
    }
  }
  mind(m, w, drone) {
    if (!drone.active || m.deaf) {
      w.ear = 0;
      w.see = false;
      return;
    }
    const p = drone.p,
      dx = p[0] - m.x,
      dy = p[1] - m.y - 1.4,
      dz = p[2] - m.z,
      d = Math.hypot(dx, dy, dz),
      t = this.t;
    if (d > this.loud * 1.6 && w.know < t) return void ((w.ear = 0), (w.see = false));
    if (w.lookT <= t) {
      w.lookT = t + 0.3;
      w.see = d < 70 && this.U.threats.clear(m.x, m.y + 1.5, m.z);
    }
    const near = d < this.loud * (w.see ? 1 : 0.62); // a wall or a wood between takes a good part of it
    w.ear = near ? w.ear + TICK : 0;
    const told = w.told < t;
    if (told) w.told = 1e9;
    if (w.ear > 0.1 + 0.4 * nature(m, 2) || told || w.eyed > t - TICK * 2) {
      const first = w.know < t;
      w.know = t + (told && !near ? 2 : KEEP);
      // what he hears he can only place roughly, and a little late
      if (w.see || first || !w.at) w.at = [p[0], p[1], p[2]];
      else for (let i = 0; i < 3; i++) w.at[i] += (p[i] - w.at[i]) * 0.3;
      if (first) {
        w.born = t;
        if (!told) this.shout(m, w);
      }
    }
    // straight at him and close, and he is not the one who shoots
    const v = drone.v,
      c = v ? -(dx * v[0] + dy * v[1] + dz * v[2]) / (d || 1) : 0;
    w.c1 = c;
    w.d = d;
    if (w.see && d < this.on.duck && c > 5 && w.know > t && !(m.gun && m.gun.s) && nature(m, 3) < 0.75) w.low = t + 0.9;
  }
  // The others hear him, one after another
  shout(m, w) {
    const T = this.U.threats;
    T.G.snd.c.people.say(w.see ? 'seen' : 'heard', m);
    for (const o of this.U.men) {
      if (o === m || o.own || !o.alive || o.gone || !o.wit || o.wit.know > this.t) continue;
      const d = Math.hypot(o.x - m.x, o.z - m.z);
      if (d < 24) o.wit.told = Math.min(o.wit.told, this.t + 0.3 + d / 40 + 0.4 * nature(o, 4));
    }
  }
  // Has he noticed it? soldier.js asks, and turns the head to m.wit.at
  knows(m) {
    return !!(this.on && m.wit && m.wit.know > this.t && !m.deaf);
  }
  // Has he had time to turn to it? Every step from threats.engage(), for as long as it is his to shoot at
  ready(who, see) {
    const w = this.on && who.wit;
    if (!w || !see) return true;
    const t = this.t,
      p = this.d.p;
    if (t - w.eyed > 0.6) {
      const a = w.know > t && w.at ? Math.abs(wrap(Math.atan2(p[0] - who.x, p[2] - who.z) - Math.atan2(w.at[0] - who.x, w.at[2] - who.z))) : 1.4;
      w.turn = t + (0.08 + a * 0.22) * this.on.turn;
      w.keen = w.know > t && t - w.born > 0.8 && a < 0.7; // he heard it coming and stands with the rifle towards it
    }
    w.eyed = t;
    return t >= w.turn;
  }
  // How much of his usual time he needs before he fires, once it is in front of him
  quick(who) {
    return this.on && who.wit && who.wit.keen ? who.keen ?? this.on.keen ?? 0.4 : 1;
  }
  // The last word about how he stands, after the mission has said its own. Only what is seen: m.s, which the rest of the game reads, is left alone
  show(dt) {
    if (!this.on) return;
    const t = this.t;
    for (const m of this.U.men) {
      const w = m.wit;
      if (!w || !m.alive || m.gone || m.nest || !STILL[m.pose]) continue;
      if (m.act && (!m.act.q || m.act.q.length || m.act.on)) continue; // he has something to do
      const g = m.gun,
        late = g && this.U.threats.t - g.last < 0.3 && !g.s;
      if (late && g.dry && g.t > 0.25 && !(w.load > t)) w.load = t + Math.max(1.1, g.t); // he finishes it, also when it is gone meanwhile
      if (w.low > t) m.pose = 'cower';
      else if (w.load > t && !(g && g.s)) m.pose = 'reload';
      else if (w.know > t && w.at && !m.tgt && !m.trench && (!m.act || m.act.wary) && !(g && this.U.threats.t - g.last < 0.1)) {
        // turns to the sound, and when it is gone he looks to both sides of where it was
        const gone = !w.see && w.eyed > 0 ? Math.sin((t - w.eyed) * 1.9 + m.ph * 6) * 0.6 : 0,
          a = wrap(Math.atan2(w.at[0] - m.x, w.at[2] - m.z) + gone - m.yaw);
        if (t - w.born > 0.35) m.yaw += clamp(a, -3 * dt, 3 * dt); // the head first
        if (w.eyed > 0 && m.pose === 'idle') m.pose = 'aim';
      }
    }
  }

  // ---- cover ----
  // The nearest place within r metres that something real hides from p: {x, z, ex, ez}, and beside it the place he can shoot from.
  cover(m, p, r = 12) {
    const W = this.U.world,
      y = m.y,
      L = [];
    const add = (o, x, z, hx, hz, c, s) => {
      let ux = x - p[0],
        uz = z - p[2];
      const e = Math.hypot(ux, uz);
      if (e < 3) return;
      ux /= e;
      uz /= e;
      // how far the thing reaches along that line, and across it
      const a = Math.abs(ux * c - uz * s),
        b = Math.abs(ux * s + uz * c),
        far = hx || hz ? Math.min(a > 0.01 ? hx / a : 99, b > 0.01 ? hz / b : 99) : 0,
        wide = hx * b + hz * a,
        X = x + ux * (far + 0.75),
        Z = z + uz * (far + 0.75),
        d = Math.hypot(X - m.x, Z - m.z);
      if (d > r) return;
      // the side he is on already
      const side = (m.x - x) * -uz + (m.z - z) * ux > 0 ? 1 : -1;
      L.push({ o, d, x: X, z: Z, ex: X - uz * side * (wide + 0.45), ez: Z + ux * side * (wide + 0.45) });
    };
    for (const v of this.U.vehicles) {
      const b = v.box;
      if (v.type === 'nest' || v.v > 1.5 || v.driver?.sp > 1.5 || Math.abs(v.x - m.x) > r + 5 || Math.abs(v.z - m.z) > r + 5) continue;
      add(b, b.x, b.z, b.hx, b.hz, b.c, b.s);
    }
    const seen = new Set();
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1]) {
        for (const b of W.solids.get(m.x + i * 16, m.z + j * 16) || [])
          if (!seen.has(b) && b.y1 - y > 0.8 && b.y0 - y < 0.5 && Math.max(b.hx, b.hz) > 0.4 && Math.max(b.hx, b.hz) < 9) seen.add(b), add(b, b.x, b.z, b.hx, b.hz, b.c, b.s);
        for (const q of W.trunks.get(m.x + i * 16, m.z + j * 16) || []) if (!seen.has(q) && q.r > 0.14 && q.h > 1.5) seen.add(q), add(null, q.x, q.z, q.r, q.r, 1, 0);
      }
    L.sort((a, b) => a.d - b.d);
    let n = 0;
    for (const c of L) {
      if (++n > 5) break;
      if (Math.abs(W.height(c.x, c.z) - y) > 1.2 || this.taken(m, c)) continue;
      if (!this.way(m, c.x, c.z) || (c.o && this.inside(c.x, y + 0.6, c.z))) continue;
      return c;
    }
    return null;
  }
  taken(m, c) {
    for (const o of this.U.men) if (o !== m && o.alive && !o.gone && Math.hypot((o.wit?.c?.x ?? o.x) - c.x, (o.wit?.c?.z ?? o.z) - c.z) < 0.9) return true;
    return false;
  }
  inside(x, y, z) {
    for (const b of this.U.world.solids.get(x, z) || []) {
      const dx = x - b.x,
        dz = z - b.z;
      if (y > b.y0 && y < b.y1 && Math.abs(dx * b.c - dz * b.s) < b.hx + 0.2 && Math.abs(dx * b.s + dz * b.c) < b.hz + 0.2) return true;
    }
    return false;
  }
  // nothing in the way at the height of his knees
  way(m, x, z) {
    const y = m.y + 0.6;
    if (!this.U.world.sees(m.x, y, m.z, x, y, z)) return false;
    for (const v of this.U.vehicles) if (Math.abs(v.x - m.x) < 22 && Math.abs(v.z - m.z) < 22 && cuts(v.box, m.x, y, m.z, x - m.x, 0, z - m.z)) return false;
    return true;
  }
  // A man on the stage who may leave his place: a.wary is how many metres. a.nerve: 0 to 1, how many of them do. a.after: he fires first, and
  // goes when the magazine is empty. a.stay: he does not walk back afterwards. a.far: m, how far he shoots from there. Returns true while he is busy with it.
  act(a, dt, drone) {
    const on = this.on;
    if (!on || !a.wary || a.inside) return false;
    const m = a.m,
      w = m.wit;
    if (!w || m.trench) return false;
    const t = this.t;
    let c = w.c;
    if (!c) {
      if (t < w.cool || w.know < t || !drone.active || !(w.d < 46) || (m.gun && m.gun.s)) return false;
      const dry = m.gun && m.gun.dry && m.gun.t > 0.6,
        bold = nature(m, 5) > (a.nerve ?? 0.6);
      if (a.after ? !dry : bold || (!dry && w.c1 < 4)) return false;
      w.cool = t + 2;
      c = this.cover(m, drone.p, a.wary);
      if (c) w.c = { ...c, s: 'run', till: t + 3.6, n: 0, hx: m.x, hz: m.z };
      else if (w.d < 24 && w.c1 > 4) w.c = { s: 'flat', till: t + 1.2 + nature(m, 6), x: m.x, z: m.z };
      else return false;
      c = w.c;
    }
    m.tgt = null;
    if (c.s === 'run' || c.s === 'home') {
      const [x, z] = c.s === 'run' ? [c.x, c.z] : [c.hx, c.hz];
      if (a.walk(x, z, c.s === 'run' ? 5.2 : 2.6, dt) || t > c.till) {
        if (c.s === 'home') return this.end(w);
        c.s = 'tuck';
        c.till = t + (a.after ? 0.4 : 0.8) + (a.after ? 0.6 : 1.3) * nature(m, 7);
      }
      return true;
    }
    if (c.s === 'flat') {
      m.pose = m.s = 'prone';
      m.yaw += clamp(wrap(Math.atan2(w.at[0] - m.x, w.at[2] - m.z) - m.yaw), -3 * dt, 3 * dt);
      return t < c.till || this.end(w);
    }
    if (c.s === 'tuck') {
      m.s = 'kneel';
      m.pose = m.gun && m.gun.dry && m.gun.t > 0.25 ? 'reload' : 'cower';
      m.yaw += clamp(wrap(Math.atan2(w.at[0] - m.x, w.at[2] - m.z) - m.yaw), -4 * dt, 4 * dt);
      if (m.gun) m.gun.t -= dt; // his hands go on with it
      if (t < c.till) return true;
      if (w.know < t || c.n > 2) {
        if (a.stay) return this.end(w);
        c.s = 'home';
        c.till = t + 6;
      } else (c.s = 'peek'), (c.till = t + 3.2), c.n++;
      return true;
    }
    // out beside it, one burst, and back
    if (Math.hypot(c.ex - m.x, c.ez - m.z) > 0.6 && !c.out) {
      if (a.walk(c.ex, c.ez, 2.4, dt)) c.out = 1;
    } else {
      c.out = 1;
      if (!a.air(dt, drone, (typeof a.far === 'function' ? a.far() : a.far) ?? 60)) m.pose = m.s = 'kneel';
      if (m.gun && m.gun.s) c.shot = 1;
    }
    if ((c.shot && !m.gun.s) || t > c.till) {
      c.s = 'run';
      c.out = c.shot = 0;
      c.till = t + 1.6;
      // it may be on the other side of him now
      const e = this.cover(m, drone.p, 5);
      if (e) (c.x = e.x), (c.z = e.z), (c.ex = e.ex), (c.ez = e.ez);
    }
    return true;
  }
  end(w) {
    w.c = null;
    w.cool = this.t + 3;
    return false;
  }

  // ---- drivers ----
  // d: what drives it, with sp in m/s. k: how much of it this one does. Sets d.off, metres to the side, and d.rush, a factor on the speed
  // he wants. He hears it behind him, and it takes him a moment. Away from the side it comes from, and every third time he brakes.
  drive(d, v, dt, k = 1) {
    d.off ??= 0;
    d.rush = 1;
    const on = this.on;
    if (!on || !on.swerve || !k) return;
    const w = (d.wit ||= { ear: 0, cool: 0, want: 0, till: 0, brake: 0, n: 0, know: 0 }),
      q = this.d,
      t = this.t;
    if (t > w.till) w.want = 0;
    d.off += (w.want - d.off) * Math.min(1, dt * 3);
    if (!q || !q.active || !q.v || (d.sp ?? 0) < 2.5) return void (w.ear = 0);
    const x = v.x - q.p[0],
      y = v.y + 1 - q.p[1],
      z = v.z - q.p[2],
      e = Math.hypot(x, y, z) || 1,
      c = (x * (q.v[0] - Math.sin(v.yaw) * d.sp) + y * q.v[1] + z * (q.v[2] - Math.cos(v.yaw) * d.sp)) / e;
    if (e < 60) w.know = t + 3;
    w.ear = c > 4 && e < 55 && e / c < 1.9 ? w.ear + dt : 0;
    d.rush = w.brake > t ? 0.5 : w.know > t ? on.haste : 1;
    if (w.ear < 0.3 || t < w.cool || e < 6) return;
    w.cool = t + 2.4;
    w.n++;
    const from = Math.sin(Math.atan2(-x, -z) - v.yaw);
    w.want = (Math.abs(from) > 0.15 ? -Math.sign(from) : w.n % 2 ? 1 : -1) * on.swerve * k;
    w.till = t + 1.1;
    if (w.n % 3 === 0) w.brake = t + 0.7;
  }
}
