import { clamp } from './util.js';
import { CLIMB } from './danger.js';
// The two things that come after you through the air: a missile, and a hunter drone. Never more than one of each.
const R = Math.random,
  rr = (a, b) => a + R() * (b - a),
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len = (a) => Math.hypot(a[0], a[1], a[2]),
  FLAME = [9, 6.4, 3.4],
  FUSE = 1.6; // m from the drone where the missile goes off
export class Air {
  constructor(T) {
    this.T = T;
    this.m = null; // the missile in the air
    this.h = null; // the hunter drone
    this.lock = null;
  }
  start(P) {
    const U = this.T.G.units;
    this.P = P;
    this.m = this.h = this.lock = null;
    this.mt = P.missile ? P.missile.first : 1e9;
    this.ht = P.hunter ? P.hunter.first : 1e9;
    this.team = null;
    this.up = 0; // seconds spent where the whole front can see you
    this.ct = 0;
    if (P.team && !(P.missile && P.missile.when)) this.crew(U);
  }
  // two men, one of them with a tube on his shoulder
  crew(U) {
    const [x, z] = this.P.team;
    this.team = [U.man(x, z), U.man(x + 1.7, z + 0.8)];
    this.team[0].tube = 1;
  }
  fresh() {
    this.lock = null;
    this.up = 0;
    // nothing that was after the last drone stays for the next one
    if (this.m) {
      this.T.fx.pop(...this.m.p, 1.1);
      this.m = null;
      this.T.fx.missile.visible = false;
      this.mt = this.T.L.mgap / this.T.ease;
    }
    if (this.h) this.end();
    this.mt = Math.max(this.mt || 0, 5);
    this.ht = Math.max(this.ht || 0, 8);
  }
  // who can launch now: [man or vehicle, x, y, z]
  source() {
    const P = this.P.missile,
      U = this.T.G.units;
    if (P && P.by) {
      const v = U.vehicles.find((u) => u.type === P.by && u.alive);
      if (v) return { u: v, x: v.x, y: v.y + 2.6, z: v.z };
    }
    const m = this.team && this.team[0];
    return m && m.alive ? { u: m, x: m.x, y: m.y + 1.6, z: m.z } : null;
  }
  // Anywhere on the front: whoever climbs above CLIMB and stays there gets a missile, from a man some way off who can see him.
  climber(dt) {
    const T = this.T,
      G = T.G,
      hot = T.agl > CLIMB && !T.calm && !T.L.never && !(this.P && this.P.high); // high: the mission itself takes place high up
    this.up = hot ? this.up + dt : Math.max(0, this.up - dt * 2);
    this.ct -= dt;
    if (this.up < T.L.climb || this.ct > 0 || this.m || this.lock) return;
    this.ct = 0.5;
    const p = G.q.p;
    let b = null,
      bd = 1e9;
    for (const m of G.units.men) {
      if (!m.alive || m.own || m.gone || m.nest || m.on || m.yields) continue;
      const d = Math.hypot(m.x - p[0], m.z - p[2]);
      if (d > 60 && d < 380 && Math.abs(d - 170) < bd && this.see({ x: m.x, y: m.y + 1.6, z: m.z })) {
        bd = Math.abs(d - 170);
        b = m;
      }
    }
    if (!b) return;
    this.ct = T.L.mgap * 0.6;
    this.aim({ u: b, x: b.x, y: b.y + 1.6, z: b.z });
  }
  see(s) {
    const p = this.T.G.q.p,
      d = Math.hypot(p[0] - s.x, p[1] - s.y, p[2] - s.z);
    return d > 45 && d < 430 && this.T.agl > 2.5 && this.T.clear(s.x, s.y, s.z);
  }
  // the key for practice in free flight
  call() {
    if (!this.P.missile || !this.P.missile.call || this.m || this.lock) return;
    const q = this.T.G.q,
      w = this.T.G.world,
      s = this.source();
    if (s && this.see(s)) return this.aim(s);
    // nobody has you in view: one is launched from open ground ahead
    const f = q.rotate(0, 0, -1, []),
      l = Math.hypot(f[0], f[2]) || 1;
    for (const d of [260, 200, 320, 140, 90]) {
      const x = q.p[0] + (f[0] / l) * d,
        z = q.p[2] + (f[2] / l) * d,
        o = { x, y: w.height(x, z) + 2, z };
      if (this.see(o)) return this.aim(o);
    }
    this.T.G.log('Nobody can see you from here. Fly higher and try again.');
  }
  aim(s) {
    this.lock = { s, t: 0, T: 2.2 / this.T.ease, beep: 0, blind: 0 };
    this.T.say('lock');
  }

  // ---- missile ----
  launch(s) {
    const T = this.T,
      p = T.G.q.p,
      d = Math.hypot(p[0] - s.x, p[2] - s.z) || 1,
      e = Math.atan2(p[1] - s.y, d) + 0.32,
      c = Math.cos(e),
      u = [((p[0] - s.x) / d) * c, Math.sin(e), ((p[2] - s.z) / d) * c];
    this.lock = null;
    this.m = { p: [s.x, s.y, s.z], v: u.map((a) => a * 24), a: [0, 0, 0], t: 0, guided: true, blind: 0, look: 0, puff: 0, min: 1e9, beep: 0, d: 1e9 };
    T.snd.launch(T.pan(s.x, s.y, s.z), T.far(s.x, s.y, s.z));
    for (let i = 0; i < 10; i++) T.fx.puff(s.x + rr(-1, 1), s.y + rr(-0.6, 0.6), s.z + rr(-1, 1), [rr(-30, 30), 0, rr(-30, 30)]);
    T.G.line(T.told.msl ? 'th.missile2' : 'th.missile');
    T.told.msl = 1;
  }
  missile(dt) {
    const T = this.T,
      G = T.G,
      q = G.q,
      m = this.m,
      E = T.L.mturn * (0.55 + 0.45 * T.ease),
      n = Math.max(1, Math.ceil(dt / 0.006)),
      h = dt / n,
      p0 = T.pp || q.p;
    m.look -= dt;
    if (m.look < 0) {
      m.look = 0.09;
      const see = !q.dead && T.clear(...m.p);
      m.blind = see ? 0 : m.blind + 0.09;
      if (m.guided && m.blind > 0.25) m.guided = false; // it has lost sight of you
    }
    const old = T.L.mslow / (0.4 + 0.6 * T.ease),
      s = T.past(old); // the seeker is behind, so it finds out about a late turn too late
    for (let i = 0; i < n; i++) {
      const f = (i + 1) / n,
        D = [p0[0] + (q.p[0] - p0[0]) * f, p0[1] + (q.p[1] - p0[1]) * f, p0[2] + (q.p[2] - p0[2]) * f];
      m.t += h;
      const v = len(m.v),
        u = m.v.map((a) => a / v),
        burn = m.t < 1.5;
      let c = [0, 0, 0];
      if (m.guided && m.t > 0.3) {
        // turns with the line of sight. The turn it can make grows with its speed, and turning costs speed.
        const r = [s.p[0] + s.v[0] * old - m.p[0], s.p[1] + s.v[1] * old - m.p[1], s.p[2] + s.v[2] * old - m.p[2]],
          d2 = dot(r, r),
          vr = sub(s.v, m.v),
          w = [(r[1] * vr[2] - r[2] * vr[1]) / d2, (r[2] * vr[0] - r[0] * vr[2]) / d2, (r[0] * vr[1] - r[1] * vr[0]) / d2],
          N = 3.6;
        c = [N * (w[1] * m.v[2] - w[2] * m.v[1]), N * (w[2] * m.v[0] - w[0] * m.v[2]), N * (w[0] * m.v[1] - w[1] * m.v[0])];
        // early on it is also pulled straight towards you
        const d = Math.sqrt(d2),
          k = clamp(d / 60, 0, 1) * 1.5;
        for (let j = 0; j < 3; j++) c[j] += ((r[j] / d) * v - m.v[j]) * k;
        const lim = 36 * E * clamp((v / 80) ** 2, 0.12, 1.2),
          l = len(c);
        if (l > lim) c = c.map((a) => (a * lim) / l);
        if (dot(r, u) < 0 && d < 30) m.guided = false;
      }
      const lag = Math.min(1, h / 0.2);
      for (let j = 0; j < 3; j++) m.a[j] += (c[j] - m.a[j]) * lag;
      const al = dot(m.a, u),
        side = Math.sqrt(Math.max(0, dot(m.a, m.a) - al * al)),
        push = (burn ? 62 : 0) - v * (0.05 + 0.0006 * v) - side * 0.12;
      for (let j = 0; j < 3; j++) m.v[j] += (m.a[j] - al * u[j] + push * u[j]) * h;
      // what it flies into
      const st = len(m.v) * h;
      if (m.t > 0.12) {
        const g = T.cast(m.p[0] - u[0] * 0.5, m.p[1] - u[1] * 0.5, m.p[2] - u[2] * 0.5, u[0], u[1], u[2], st + 0.6);
        if (T.what || (m.t > 0.4 && m.p[1] < G.world.height(m.p[0], m.p[2]) + 0.2)) {
          for (let j = 0; j < 3; j++) m.p[j] += u[j] * Math.min(st, g);
          return this.bang(false, T.what === 'tree' ? 'th.mtree' : T.what === 'wall' ? 'th.mwall' : 'th.mground');
        }
      }
      for (let j = 0; j < 3; j++) m.p[j] += m.v[j] * h;
      m.puff += st;
      while (m.puff > 2.3) {
        m.puff -= 2.3;
        T.fx.puff(m.p[0] - u[0] * (1 + m.puff), m.p[1] - u[1] * (1 + m.puff), m.p[2] - u[2] * (1 + m.puff), m.v);
      }
      if (q.dead) continue;
      const d = Math.hypot(m.p[0] - D[0], m.p[1] - D[1], m.p[2] - D[2]);
      if (d < FUSE && !T.L.never) return this.bang(true);
      m.min = Math.min(m.min, d);
      if (d > m.min + 0.8 && m.min < 16) return this.bang(false, 'th.mpast'); // it has passed: the fuse sets it off, too far away
      m.d = d;
    }
    if (m.t > 8 || (m.t > 2 && len(m.v) < 26) || (!m.guided && m.t > 0.5 && (m.off = (m.off || 0) + dt) > 1.4)) this.bang(false, 'th.mlost');
    const u = m.v.map((a) => a / len(m.v)),
      o = T.fx.missile,
      k = m.t < 1.5 ? 1 : 0.75;
    o.visible = true;
    o.position.set(...m.p);
    o.lookAt(m.p[0] + u[0], m.p[1] + u[1], m.p[2] + u[2]);
    T.fx.streak(m.p[0] - u[0], m.p[1] - u[1], m.p[2] - u[2], m.p[0] - u[0] * (1.8 + R()), m.p[1] - u[1] * (1.8 + R()), m.p[2] - u[2] * (1.8 + R()), 0.2 * k, 2.4 * k, FLAME, 1);
    if (this.m && !q.dead && m.guided) {
      // the tone gets faster as it closes in
      m.beep -= dt;
      const tg = m.d / Math.max(20, len(m.v));
      if (m.beep < 0) {
        m.beep = clamp(tg * 0.16, 0.07, 0.34);
        G.snd.beep(1850, 0.04, 0.085);
      }
    }
  }
  bang(hit, line) {
    const T = this.T,
      G = T.G,
      q = G.q,
      m = this.m,
      d = Math.hypot(m.p[0] - q.p[0], m.p[1] - q.p[1], m.p[2] - q.p[2]);
    this.m = null;
    T.fx.missile.visible = false;
    this.mt = T.L.mgap / T.ease;
    T.fx.pop(...m.p, 1.1);
    G.snd.boom(T.far(...m.p), 0.7);
    if (q.dead) return;
    if (hit) {
      T.stat.hits++;
      T.stat.mhit = (T.stat.mhit || 0) + 1;
      G.lose('shot');
      T.explain({ x: m.p[0], z: m.p[2], by: 'a missile' });
      G.bus.emit('hurt', { part: 'frame', fatal: true, kind: 'missile' });
      return;
    }
    if (d < 14) {
      // the blast shoves the drone, but does not break it
      const k = (1 - d / 14) * 5;
      for (let i = 0; i < 3; i++) {
        q.v[i] += ((q.p[i] - m.p[i]) / (d || 1)) * k * 0.7;
        q.w[i] += (R() - 0.5) * k;
      }
      T.kick(R() - 0.5, (R() - 0.5) * 2);
      T.snd.whoosh(T.pan(...m.p), 1);
      T.passed('missile', m.min);
    }
    T.dodged('missile', { d: m.min });
    if (line) G.line(line);
  }

  // ---- hunter drone ----
  // A light model: a point with a top speed and a limit to how hard it can turn. It looks a third of a second ahead for
  // obstacles, so at speed it does not manage to go round them.
  rise(x, z) {
    const w = this.T.G.world,
      p = [x, w.height(x, z) + 1, z];
    this.h = { p, v: [0, 5, 0], a: [0, 0, 0], s: 'rise', t: 0, tries: 0, min: 1e9, d: 1e9, ph: R() * 6 };
    this.T.fx.hunter.visible = true;
    this.T.say('hunter');
  }
  // a place out of sight behind you or to the side, on their side of the front
  field() {
    const T = this.T,
      q = T.G.q,
      w = T.G.world;
    for (let i = 0; i < 12; i++) {
      const a = R() * 6.28,
        r = rr(85, 130),
        x = clamp(q.p[0] + Math.cos(a) * r, -1150, 1150),
        z = clamp(q.p[2] + Math.sin(a) * r, -1150, 330);
      const o = w.solids.get(x, z);
      if (!o || !o.length) return [x, z];
    }
    return [q.p[0], Math.min(330, q.p[2] - 110)];
  }
  hunter(dt) {
    const T = this.T,
      G = T.G,
      q = G.q,
      w = G.world,
      h = this.h,
      E = T.L.hturn * (0.25 + 0.75 * T.ease),
      sp = q.speed;
    h.t += dt;
    if (h.led) {
      // a story flies it
      const v0 = h.v.slice();
      h.led(h, dt);
      if (this.h !== h) return;
      if (dt) for (let i = 0; i < 3; i++) h.a[i] += ((h.v[i] - v0[i]) / dt - h.a[i]) * Math.min(1, dt / 0.13);
      return this.pose(h, len(sub(q.p, h.p)));
    }
    const o = T.past(0.16),
      r = sub(q.p, h.p),
      d = len(r),
      v = len(h.v),
      dv = len(q.v);
    // Slightly faster than you in a straight line. It follows your own pace, so a slow pilot is not run down in a second.
    this.pace = (this.pace ?? 10) + (sp - (this.pace ?? 10)) * Math.min(1, dt * 0.8);
    const top = clamp(this.pace * 1.16 + 5, 14, 50) * (0.75 + 0.25 * T.ease);
    let to,
      lim = 13 * E,
      want = top;
    if (q.dead && h.s !== 'home') this.leave(false);
    if (h.s === 'rise') {
      to = [r[0] * 0.3, 14 + G.world.height(h.p[0], h.p[2]) - h.p[1], r[2] * 0.3];
      want = 9;
      if (h.t > 1.8) {
        h.s = 'chase';
        h.t = 0;
      }
    } else if (h.s === 'home') {
      to = [h.v[0], 12, h.v[2]];
      want = 22;
      if (h.t > 5) return this.end();
    } else if (h.s === 'over') {
      // it shot past and has to come round
      to = h.v;
      if (h.t > 1.1) {
        h.s = 'chase';
        h.t = 0;
      }
    } else {
      // first in behind you, then straight at you
      const back = dv > 5 && dot(r, q.v) / (d * dv) < 0.35 && d > 22 && h.s === 'chase',
        tg = clamp(d / Math.max(12, v), 0, 0.55);
      to = [0, 1, 2].map((i) => o.p[i] + o.v[i] * (0.16 + tg) - h.p[i] - (back ? (q.v[i] / dv) * 16 : 0));
      if (h.s === 'chase' && !back && d < 60) {
        h.s = 'ram';
        h.t = 0;
        h.min = 1e9;
        T.snd.whoosh(T.pan(...h.p), 0.4);
      }
      if (h.s === 'ram') {
        want = top * 1.06;
        h.min = Math.min(h.min, d);
        // a miss: it was close, and now the distance grows
        if ((h.min < 9 && d > h.min + 3) || h.t > 14) {
          h.tries++;
          if (h.min < 9) {
            T.snd.whoosh(T.pan(...h.p), 0.9);
            T.passed('hunter', h.min);
            T.dodged('hunter', { d: h.min });
            if (h.tries === 1) G.line('th.ram');
          }
          if (h.tries >= 3) {
            this.leave(true);
          } else {
            h.s = 'over';
            h.t = 0;
          }
        }
      }
    }
    const l = len(to) || 1;
    let a = [0, 1, 2].map((i) => ((to[i] / l) * want - h.v[i]) * (h.s === 'ram' ? 4.5 : 2.6));
    // up and away from the ground and from what is straight ahead, as far as it sees it in time
    const gh = w.height(h.p[0], h.p[2]),
      low = gh + 1.6 - h.p[1];
    if (low > -1) a[1] += (low + 1) * 14;
    const u = h.v.map((c) => c / (v || 1));
    if (v > 2 && h.s !== 'home') {
      const c = T.cast(...h.p, ...u, v * 0.33 + 1);
      if (T.what && T.what !== 'ground') {
        const k = 1 - c / (v * 0.33 + 1);
        a[0] += -u[2] * 16 * k;
        a[1] += 9 * k;
        a[2] += u[0] * 16 * k;
      }
    }
    // hard limit across, a softer one along
    const al = dot(a, u),
      s = a.map((c, i) => c - al * u[i]),
      sl = len(s),
      k = sl > lim ? lim / sl : 1,
      f = clamp(al, -11, 15);
    for (let i = 0; i < 3; i++) h.a[i] += (s[i] * k + f * u[i] - h.a[i]) * Math.min(1, dt / 0.13);
    const p0 = h.p.slice();
    for (let i = 0; i < 3; i++) {
      h.v[i] += h.a[i] * dt;
      h.p[i] += h.v[i] * dt;
    }
    const st = len(sub(h.p, p0)) || 1e-6,
      m = sub(h.p, p0).map((c) => c / st);
    // it hits something
    T.what = null;
    T.cast(...p0, ...m, st + 0.25);
    const tree = w.trunks.get(h.p[0], h.p[2]);
    if (tree) for (const t of tree) if (t.cr && Math.abs(h.p[1] - t.cy) < t.cr && Math.hypot(h.p[0] - t.x, h.p[2] - t.z) < t.cr * 0.8) h.v = h.v.map((c) => c * (1 - dt * 1.4)); // twigs
    if (T.what || h.p[1] < w.height(h.p[0], h.p[2]) + 0.15) {
      const near = d < 60 && h.s !== 'home';
      this.bust();
      if (near && !q.dead) {
        T.dodged('hunter', { crash: true });
        G.line(T.what === 'tree' ? 'th.htree' : 'th.hcrash');
      }
      return;
    }
    // contact, tested along the whole step
    if (!q.dead) {
      const p1 = T.pp || q.p,
        A = sub(p0, p1),
        B = sub(sub(h.p, p0), sub(q.p, p1)),
        t = clamp(-dot(A, B) / (dot(B, B) || 1), 0, 1),
        c = Math.hypot(A[0] + B[0] * t, A[1] + B[1] * t, A[2] + B[2] * t);
      if (c < 0.3 + q.f.radius * 1.3) {
        if (h.met) return void h.met(); // a story has its own rule for that
        const e = sub(h.p, q.p),
          el = len(e) || 1,
          mine = dot(q.v, e) / el,
          its = -dot(h.v, e) / el;
        this.bust();
        if (G.loadLive) G.lose('crash');
        else if (T.L.never) G.line('th.hbrush');
        else if (mine > its) {
          T.hurt({ x: h.p[0], z: h.p[2], off: e.map((v) => v * 0.3), dir: e.map((v) => -v / el) });
          G.line('th.hkill');
          G.bus.emit('dodged', { kind: 'hunter', kill: true });
        } else {
          T.stat.hits++;
          T.stat.ram = (T.stat.ram || 0) + 1;
          G.lose('shot', null, 'hunter');
          T.explain({ x: h.p[0], z: h.p[2], by: 'a hunter drone' });
          G.bus.emit('hurt', { part: 'frame', fatal: true, kind: 'hunter' });
        }
        return;
      }
    }
    this.pose(h, d);
  }
  // the picture and the sound of it
  pose(h, d) {
    const T = this.T,
      q = T.G.q,
      v = len(h.v),
      r = sub(q.p, h.p);
    h.d = d;
    const M = T.fx.hunter;
    M.visible = true;
    M.position.set(...h.p);
    const yaw = Math.atan2(-h.v[0], -h.v[2]),
      cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      fw = -(h.a[0] * sy + h.a[2] * cy) + v * 0.22,
      sd = h.a[0] * cy - h.a[2] * sy;
    M.rotation.set(-clamp(fw / 14, -0.5, 1), yaw, -clamp(sd / 12, -1.1, 1.1), 'YXZ');
    if ((h.t * 2.5) % 1 < 0.5) T.fx.streak(h.p[0], h.p[1] + 0.12, h.p[2], h.p[0], h.p[1] + 0.13, h.p[2], 0.03, 1.1, [7, 0.7, 0.3], 0.9);
    const cl = -dot(sub(h.v, q.v), r.map((c) => -c / (d || 1)));
    T.snd.hunter(h.s === 'home' ? clamp(1 - d / 90, 0, 1) * 0.5 : clamp(1.08 - d / 110, 0, 1), clamp(0.75 + v / 45 + cl * 0.004, 0.6, 2), T.pan(...h.p));
  }
  leave(done) {
    const h = this.h;
    if (!h) return;
    h.s = 'home';
    h.t = 0;
    if (done) this.T.G.line('th.hhome');
  }
  end() {
    this.h = null;
    this.T.fx.hunter.visible = false;
    this.T.snd.hunter(0, 1, 0);
    this.ht = this.T.L.hgap / this.T.ease;
  }
  bust() {
    const h = this.h;
    this.end();
    this.T.fx.pop(...h.p, 0.55);
    this.T.G.snd.boom(this.T.far(...h.p), 0.35);
  }
  // an explosion near the hunter takes it down
  blast(x, y, z, k) {
    const h = this.h;
    if (!h || h.led || Math.hypot(h.p[0] - x, h.p[1] - y, h.p[2] - z) > 5 * Math.sqrt(k)) return;
    this.bust();
    this.T.G.line('th.hgone');
    this.T.G.bus.emit('dodged', { kind: 'hunter', kill: true });
  }

  // ---- when they come, and what is told ----
  update(dt) {
    const T = this.T,
      G = T.G,
      P = this.P || {},
      on = T.active && T.t > T.quiet;
    if (on) this.climber(dt);
    if (this.lock && !P.missile) this.locked(dt, on);
    if (P.missile && !this.m) {
      const ready = !P.missile.when || P.missile.when(G);
      if (ready && P.team && !this.team) {
        this.crew(G.units);
        G.line('th.team');
      }
      const s = this.source();
      if (this.lock) this.locked(dt, on);
      else if (on && ready && !P.missile.call) {
        this.mt -= dt;
        if (this.mt < 0) {
          this.mt = 0.4;
          if (s && this.see(s)) this.aim(s);
        }
      }
    }
    if (this.m) this.missile(dt);
    if (P.hunter && !this.h && on && (!P.hunter.when || P.hunter.when(G)) && G.q.p[2] < 400) {
      this.ht -= dt;
      if (this.ht < 0) this.rise(...this.field());
    }
    if (this.h) this.hunter(dt);
  }
  // somebody has a missile on you: the tone, and then it comes, unless you get out of sight
  locked(dt, on) {
    const G = this.T.G,
      k = this.lock,
      o = k.s.u;
    if (o) {
      if (!o.alive) return void (this.lock = null);
      Object.assign(k.s, { x: o.x, z: o.z });
      if (o.tube) this.point(o);
    }
    k.t += dt;
    k.beep -= dt;
    k.look = (k.look || 0) - dt;
    if (k.look < 0) {
      k.look = 0.15;
      k.blind = this.see(k.s) ? 0 : k.blind + 0.15;
    }
    if (k.beep < 0) {
      k.beep = 0.42 - 0.24 * (k.t / k.T);
      G.snd.beep(1250, 0.05, 0.06);
    }
    if (!on || k.blind > 0.45) {
      this.lock = null; // you got out of sight in time
      this.mt = 3;
    } else if (k.t > k.T) this.launch(k.s);
  }
  // the man with the tube turns towards the drone
  point(m) {
    const p = this.T.G.q.p,
      dx = p[0] - m.x,
      dz = p[2] - m.z;
    m.yaw = Math.atan2(dx, dz);
    m.up = Math.atan2(p[1] - m.y - 1.5, Math.hypot(dx, dz)) + 0.12;
    m.s = m.pose = 'aim';
    m.t = 1;
  }
  busy(m) {
    return !!(this.lock && this.lock.s.u === m);
  }
  warn(W) {
    if (this.m && this.m.guided) W.push(['MISSILE  ' + Math.round(this.m.d < 1e8 ? this.m.d : 0) + ' m', 0]);
    else if (this.lock) W.push(['MISSILE LOCK', 1]);
    const h = this.h;
    if (h && !h.met && h.s !== 'home' && h.s !== 'rise' && h.d < 160) W.push(['HUNTER  ' + Math.round(h.d) + ' m', 0]);
  }
  // things to point at
  show() {
    const a = [],
      m = this.m,
      h = this.h;
    if (m && m.guided && m.d < 1e8) a.push({ x: m.p[0], y: m.p[1], z: m.p[2], d: m.d, hot: m.d < 90 });
    else if (this.lock) {
      const s = this.lock.s,
        p = this.T.G.q.p;
      a.push({ x: s.x, y: s.y, z: s.z, d: Math.hypot(s.x - p[0], s.y - p[1], s.z - p[2]) });
    }
    // met: a story that has a mark and words of its own for it
    if (h && !h.met && h.s !== 'home' && h.s !== 'rise' && h.d < 160) a.push({ x: h.p[0], y: h.p[1], z: h.p[2], d: h.d, hot: h.d < 14 });
    return a;
  }
}
