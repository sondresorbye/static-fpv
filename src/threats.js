import { Euler, Matrix4 } from 'three';
import { clamp } from './util.js';
import { roadX } from './world.js';
import { RUINS } from './ruins.js';
import { TYPES } from './units.js';
import { ThreatFX } from './threatfx.js';
import { ThreatSound } from './threatsnd.js';
import { Air } from './airthreats.js';
import { LEVEL, WEAPON, EYES, HEAT, RANGE, HEARD, GRACE } from './danger.js';
// Everything that is fired at the drone. Nothing here is decided by dice: a round hurts only if it goes through the drone.
//
// You dodge the aim, not the bullet. A gun needs a firing solution: where the drone will be if it keeps its course. The first
// rounds snap past, then the stream walks onto that point. Break hard, change height or speed, or get behind something, and
// the solution is gone: the stream goes on to where you would have been, and the gunner needs a while to find you again.
// Few guns may aim at the same time (the tokens), the rest only fire in your direction.
//
// Height is what gives you away. EYES says how far they notice you, as a factor on every range in the game: down in the grass a
// rifleman has you at 70 m, at 30 m height at over 200, and then more guns are allowed to aim as well. Before the first shot of a
// drone somebody sees it, points and whistles. Those who climb and stay up get a missile (airthreats.js).
const R = Math.random,
  rr = (a, b) => a + R() * (b - a),
  gauss = () => (R() + R() + R() + R() - 2) * 1.73; // standard deviation 1
const HIT = 0.17, // a round closer than this plus the drone's own radius goes through it
  LOOK = 0.4, // s ahead, for judging whether the drone keeps its course
  ORANGE = [3.4, 0.95, 0.16],
  HOT = [2.1, 0.36, 0.02], // the wall of fire around a gap: red enough to be seen against a white sky
  MOTORS = ['rr', 'fr', 'rl', 'fl']; // rear right, front right ... the lines dmg.rr and so on

// the machine-gun nest is a vehicle that stands still: sandbags, and a gun with a limited arc
TYPES.nest = {
  hp: 13,
  name: 'Machine gun nest',
  size: [2.9, 1.15, 2.5],
  pts: 120,
  range: 165,
  gun: 1,
  wpn: 'mg',
  arc: 1.05, // rad to each side
  rate: 1.0, // rad/s
  steep: 0.95, // rad, cannot fire higher than this
  boom: 0.6,
  make(h, t) {
    const c = ['#8a7c5c', '#7c7052', '#958767'];
    const M = new Matrix4();
    let k = 0;
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 9; i++) {
        const a = -2.25 + (i + (j % 2) * 0.5) * 0.5;
        if (a > 2.2 || (j === 4 && Math.abs(a) < 0.45)) continue;
        // a filled bag: a flat, slightly crooked sausage
        M.makeRotationFromEuler(new Euler(((k % 3) - 1) * 0.05, a + Math.PI / 2 + (k % 5) * 0.03 - 0.06, 0, 'YXZ')).setPosition(Math.sin(a) * 1.22, 0.11 + j * 0.2, Math.cos(a) * 1.05);
        h.set(M.multiply(new Matrix4().makeScale(1, 0.62, 1)));
        h.cyl(0, 0, 0, 0.19, 0.42, c[k++ % 3], 8, 'z');
        for (const e of [-1, 1]) h.cyl(0, 0, e * 0.26, e < 0 ? 0.12 : 0.19, 0.1, c[(k + 2) % 3], 8, 'z', e < 0 ? 0.19 : 0.12);
      }
    h.at(0, 0, 0);
    for (const [x, z] of [
      [-0.3, 0.75],
      [0.3, 0.75],
      [0, 0.1],
    ])
      h.box(x * 0.6, 0.5, z * 0.8, 0.05, 1, 0.05, '#2b2c26');
    h.box(0.75, 0.16, -0.5, 0.42, 0.3, 0.26, '#4a5136').box(-0.8, 0.16, -0.35, 0.42, 0.3, 0.26, '#4a5136');
    t.box(0, 0, 0.05, 0.12, 0.16, 0.72, '#2a2b27').cyl(0, 0.02, 0.85, 0.028, 0.95, '#1f201d', 8, 'z').cyl(0, 0.02, 0.6, 0.05, 0.42, '#2f302b', 8, 'z').box(-0.17, -0.05, 0.1, 0.2, 0.2, 0.26, '#4a5136');
  },
  ty: 1.08,
  tz: 0.35,
};

const town = (x, z) => {
    const t = RUINS.town,
      c = Math.cos(t.yaw),
      s = Math.sin(t.yaw);
    return [t.x + x * c + z * s, t.z - x * s + z * c];
  },
  FRONT = [
    [-128, -26, 0.15],
    [172, -20, -0.15],
  ].map((n) => [...n, { range: 120 }]); // the crossing has gaps between their arcs
// What waits where. hit: under 1 makes the whole mission calmer. nests: x, z, heading (0 is south), other numbers than the usual. team: where the two missile men are. when: not before this is true.
const PLAN = {
  forest: { hunter: { first: 55 } },
  ruins: {
    nests: [
      // they cover the streets, and a drone that comes in just over the roofs
      [...town(38, 3), Math.PI / 2 + RUINS.town.yaw, { range: 125, steep: 0.6 }],
      [...town(-20, -66), Math.PI + RUINS.town.yaw, { range: 110, steep: 0.6 }],
    ],
    guards: [town(66, 1), town(40, -7), town(20, -3), town(8, -30)], // men in the street, who look up
  },
  convoy: {
    nests: [...FRONT, [roadX(-430) - 26, -430, 0.3]],
    missile: { first: 9, by: 'ifv' },
  },
  front: { missile: { first: 70, by: 'ifv' }, hunter: { first: 150 } }, // the nests come from frontplan.js
  free: { nests: [[-40, 236, 0.1]], team: [96, 262], missile: { first: 0, call: true } },
};

export class Threats {
  constructor(G) {
    this.G = G;
    this.fx = new ThreatFX(G.scene, G.fx);
    this.snd = new ThreatSound(G.snd);
    this.air = new Air(this);
    G.units.threats = this;
    this.free = [];
    this.live = [];
    this.traces = []; // faint lines that show for a moment where a round went
    this.hist = [];
    this.t = 0;
    this.agl = 9;
    this.eye = 1;
    this.right = [1, 0, 0];
    this.marks = []; // directions shown at the edge of the picture
    this.told = {};
    this.jo = { p: 0, r: 0, vp: 0, vr: 0 };
    this.levels = LEVEL; // the test measures with other numbers too
    this.L = LEVEL[1];
    this.ease = 1;
    this.off = [0, 0, 0];
    this.fresh();
  }
  // a new mission
  start() {
    this.stop();
    this.told = {};
    this.stat = { hits: 0, fired: 0, streams: 0, near: 0 };
    this.fresh();
    const G = this.G,
      U = G.units,
      P = (this.plan = PLAN[G.mid] || G.m.plan || {});
    for (const [x, z, yaw, o] of P.nests || []) {
      const v = U.vehicle('nest', x, z, yaw);
      if (o) v.d = { ...v.d, ...o };
      v.crew = U.man(x - Math.sin(yaw) * 0.55, z - Math.cos(yaw) * 0.55, { nest: v });
      v.crew.yaw = yaw;
    }
    if (RANGE[G.mid]) U.range *= RANGE[G.mid];
    for (const p of P.guards || []) U.man(p[0], p[1]);
    if (P.shotgun) U.man(...P.shotgun).shotgun = 1;
    this.air.start(P);
  }
  // back to the menu
  stop() {
    this.live.length = this.traces.length = 0;
    this.fx.missile.visible = this.fx.hunter.visible = false;
    this.fx.gear([]);
    this.fx.begin();
    this.fx.end();
    this.air.start({});
  }
  // a new drone
  fresh() {
    this.hits = 0;
    this.hurtT = -9;
    this.vid = 0; // how damaged the video is, 0 to 1
    this.glT = 2;
    this.leak = 0;
    this.err = 0;
    this.hist.length = 0;
    this.quiet = this.t + 1.2;
    this.calm = false;
    this.aimed = new Set(); // guns that hold a token
    this.nextAim = 0;
    this.nearT = 0;
    this.dodgeT = 0;
    this.pp = null;
    this.marks.length = 0;
    this.spotT = this.seenT = -99; // when somebody first pointed at this drone, and when anybody last saw it
    this.even = 0; // seconds it has held its course
    this.air.fresh();
  }
  // the crew at home has repaired the drone
  mend() {
    this.hits = this.vid = this.leak = 0;
  }
  // Every second group brings a man with a shotgun, never more than one in a group.
  recruit(m) {
    if (m.lead && !m.own && m.g % 2 === 1 && !this.G.units.men.some((o) => o.shotgun && o.g === m.g)) m.shotgun = 1;
  }
  // A calm voice on the radio, once per mission and line.
  say(k) {
    if (this.told[k]) return;
    this.told[k] = 1;
    this.G.line('th.' + k);
  }

  // ---- the drone as the guns see it ----
  // position and speed D seconds ago
  past(D) {
    const H = this.hist,
      t = this.t - D;
    for (let i = H.length - 1; i >= 0; i--) if (H[i].t <= t) return H[i];
    return H[0] || { p: this.G.q.p, v: this.G.q.v };
  }
  watch() {
    const q = this.G.q,
      H = this.hist;
    const h = H.length > 70 ? H.shift() : { p: [0, 0, 0], v: [0, 0, 0] };
    for (let i = 0; i < 3; i++) {
      h.p[i] = q.p[i];
      h.v[i] = q.v[i];
    }
    h.t = this.t;
    H.push(h);
    // how far it is from where its course of a moment ago would have taken it
    const o = this.past(LOOK),
      d = Math.min(LOOK, this.t - o.t);
    this.err = Math.hypot(q.p[0] - o.p[0] - o.v[0] * d, q.p[1] - o.p[1] - o.v[1] * d, q.p[2] - o.p[2] - o.v[2] * d);
    this.agl = q.p[1] - this.G.world.height(q.p[0], q.p[2]);
    let k = 1;
    while (k < EYES.length - 1 && EYES[k][0] < this.agl) k++;
    const [a, b] = [EYES[k - 1], EYES[k]];
    this.eye = a[1] + (b[1] - a[1]) * clamp((this.agl - a[0]) / (b[0] - a[0]), 0, 1);
    this.even = this.err < this.L.lose ? this.even + (this.t - (this.evenT ?? this.t)) : 0;
    this.evenT = this.t;
  }
  // The first one to see the drone points at it, and nobody fires until the others have looked up.
  spotted(who, x, y, z) {
    if (this.t - this.seenT > 7) {
      this.spotT = this.t;
      // a gun or a vehicle saw it: the nearest man points, so that there is somebody to see
      let m = who;
      if (!who.brave) {
        let n = 45;
        for (const o of this.G.units.men) {
          const d = o.alive && !o.own && !o.gone && !o.yields ? Math.hypot(o.x - x, o.z - z) : n;
          if (d < n) (n = d), (m = o);
        }
      }
      m.point = this.t + this.L.spot + 0.5;
      this.snd.whistle(this.pan(x, y, z), this.far(x, y, z));
    }
    this.seenT = this.t;
    return this.t - this.spotT > this.L.spot;
  }
  // In fog they hear it coming long before they see it, and stand ready.
  listen(dt) {
    this.ear = (this.ear || 0) - dt;
    if (this.ear > 0 || this.calm) return;
    this.ear = 0.3;
    const p = this.G.q.p;
    for (const m of this.G.units.men)
      if (m.alive && !m.own && !m.gone && !m.yields && Math.hypot(m.x - p[0], m.z - p[2]) < HEARD * this.G.units.hear) {
        if (this.t - this.seenT > 7) this.spotT = this.t;
        this.seenT = this.t;
        return;
      }
  }
  // First thing a straight line meets. u is a unit vector. Returns the distance, and this.what says what it was.
  cast(x, y, z, ux, uy, uz, max) {
    const w = this.G.world,
      C = 16;
    this.what = null;
    let best = max;
    // the cells of the map along the line
    let s = 0;
    for (let g = 0; g < 80 && s < best; g++) {
      const e = s + 0.01,
        cx = x + ux * e,
        cz = z + uz * e,
        nx = ux > 0 ? (Math.floor(cx / C) + 1) * C : Math.floor(cx / C) * C,
        nz = uz > 0 ? (Math.floor(cz / C) + 1) * C : Math.floor(cz / C) * C,
        tx = Math.abs(ux) > 1e-6 ? (nx - x) / ux : 1e9,
        tz = Math.abs(uz) > 1e-6 ? (nz - z) / uz : 1e9,
        n = Math.min(Math.max(e, Math.min(tx, tz)), best),
        so = w.solids.get(cx, cz),
        tr = w.trunks.get(cx, cz);
      if (so)
        for (const c of so) {
          const d = enter(c, x, y, z, ux, uy, uz);
          if (d < best) {
            best = d;
            this.what = 'wall';
          }
        }
      if (tr)
        for (const c of tr) {
          // the trunk leans, so the line is seen from the trunk's own axis
          const lx = c.lx || 0,
            lz = c.lz || 0,
            ox = x - c.x - lx * (y - c.y),
            oz = z - c.z - lz * (y - c.y),
            vx = ux - lx * uy,
            vz = uz - lz * uy,
            a = vx * vx + vz * vz,
            b = ox * vx + oz * vz,
            q = b * b - a * (ox * ox + oz * oz - c.r * c.r);
          if (q < 0 || a < 1e-6) continue;
          const d = (-b - Math.sqrt(q)) / a,
            h = y + uy * d;
          if (d > 0 && d < best && h < c.y + c.h && h > c.y - 1) {
            best = d;
            this.what = 'tree';
          }
        }
      s = n;
    }
    for (let d = 6, p = 4; d < best + 2.5; p = d, d += 2.5) {
      // the first metres are skipped: a man in a trench fires over its edge
      const e = Math.min(d, best);
      if (w.height(x + ux * e, z + uz * e) > y + uy * e) {
        let a = p,
          b = e;
        for (let i = 0; i < 4; i++) {
          const m = (a + b) / 2;
          w.height(x + ux * m, z + uz * m) > y + uy * m ? (b = m) : (a = m);
        }
        this.what = 'ground';
        return b;
      }
    }
    return best;
  }
  // Can someone here see the drone? Walls and ground block the view, and so do two or three crowns in a row.
  clear(x, y, z, p = this.G.q.p) {
    const w = this.G.world;
    if (Math.hypot(p[0] - x, p[1] - y, p[2] - z) > w.murk) return false; // fog
    if (!w.sees(x, y, z, ...p)) return false;
    let n = 0,
      last = null;
    const d = Math.hypot(p[0] - x, p[2] - z);
    for (let s = 2; s < d; s += 2.5) {
      const k = s / d,
        a = w.trunks.get(x + (p[0] - x) * k, z + (p[2] - z) * k);
      if (!a) continue;
      const X = x + (p[0] - x) * k,
        Y = y + (p[1] - y) * k,
        Z = z + (p[2] - z) * k;
      for (const t of a)
        if (t !== last && t.cr && Math.abs(Y - t.cy) < (t.ch || t.cr) && (X - t.x) ** 2 + (Z - t.z) ** 2 < t.cr * t.cr * 0.6) {
          last = t;
          if (++n > 2) return false;
          break;
        }
    }
    return true;
  }

  // ---- guns ----
  // Called every step by a gun that has the drone in its sights. Returns the number of rounds fired in this step.
  engage(who, kind, x, y, z, see, dt) {
    if (who.gap) return 0; // laid on the ground around a gap, see barrage()
    const W = WEAPON[kind],
      L = this.L,
      g = who.gun || (who.gun = { t: rr(0.1, 0.7), seen: 0, last: -9, warm: 0, s: null }),
      away = this.t - g.last;
    g.last = this.t;
    if (away > 0.3) {
      if (g.s) this.done(g, W);
      g.seen = 0;
      g.warm = Math.max(0, g.warm - away * 0.25);
    }
    const up = see && this.spotted(who, x, y, z);
    if (this.t < this.quiet) return 0;
    g.seen = up ? g.seen + dt : 0;
    let s = g.s;
    if (!s) {
      g.t -= dt;
      if (g.t > 0 || g.seen < L.react / this.ease) return 0;
      const a = !L.never && !this.calm && this.aimed.size < Math.max(1, Math.round((L.tok + (L.tok > 1 && this.eye > 1.2 ? (this.eye > 1.7 ? 2 : 1) : 0)) * this.ease)) && this.t > this.nextAim && this.err < L.lose;
      if (a) {
        this.aimed.add(g);
        this.nextAim = this.t + L.rest / this.ease + 0.25;
        this.stat.streams++;
      }
      this.dist = Math.hypot(this.G.q.p[0] - x, this.G.q.p[1] - y, this.G.q.p[2] - z);
      // the first rounds go wide by this much, in a direction across the line of fire
      const d = R() * 6.28;
      s = g.s = {
        aim: a,
        n: a ? W.n : 3 + ((R() * 3) | 0),
        k: a ? g.warm : 0,
        walk: (rr(...L.walk) * (W.walk || 1) * clamp(this.dist / 75, 0.55, 1)) / this.ease, // quicker when it is close
        cx: Math.cos(d),
        cy: Math.sin(d) * 0.8,
        off: a ? rr(3, 4.6) : rr(3, 8),
        lost: null,
        t: 0,
        hit: 0,
        gap: 0,
        who,
        hurt: W.hurt,
      };
      if (kind === 'mg') this.say('mg');
    }
    s.t += dt;
    if (s.aim && !s.lost) this.mark('aim', who, 0.3).k = s.k;
    if (s.aim && !s.lost) {
      // err is measured against the course the drone had, so a hard break shows here after about a third of a second
      if (this.calm || (s.t > 0.2 && this.err > L.lose * (0.6 + 0.4 * this.ease)) || (!see && (s.blind = (s.blind || 0) + dt) > 0.12)) {
        s.lost = { p: [...this.past(0.3).p], v: [...this.past(0.3).v], t: this.t - 0.3 };
        s.n = Math.min(s.n, Math.ceil(rr(0.35, 0.7) / W.gap));
        s.jink = see && !this.calm;
      } else s.k = Math.min(1, s.k + (dt / s.walk) * clamp(1.3 - this.err / L.lose, 0.2, 1));
    }
    let n = 0;
    s.gap -= dt;
    while (s.gap <= 0 && s.n > 0) {
      s.gap += W.gap;
      s.n--;
      this.round(s, W, x, y, z);
      n++;
    }
    if (s.n <= 0) this.done(g, W, x, y, z);
    return n;
  }
  // Guns that have been laid on a piece of ground before anybody came (gaps.js). They need no solution and no token: all of them fire
  // at once, straight at him, until he is down. down false: a warning. The same guns fire across his way, and nobody is hit.
  // guns: [{who, x, y, z, gap}], the muzzles.
  barrage(guns, down, dt) {
    const q = this.G.q,
      p = this.pp || q.p,
      V = WEAPON.mg.v,
      o = this.past(0.05),
      s0 = Math.max(0.02, this.t - o.t),
      sp = q.speed || 1,
      u = q.v.map((c) => c / sp),
      never = this.L.never,
      n = Math.ceil((this.L.hp + 1) / 2); // two hits, whatever the setting
    const G = this.G,
      cp = G.cam.position,
      up = p[1] - G.world.height(p[0], p[2]);
    for (const g of guns) {
      const s = (g.s = g.s && g.s.down === down ? g.s : { down, aim: true, who: g.who, warn: !down, hurt: n, hit: 0, i: 0, t: 0 });
      s.t += dt;
      g.gap -= dt;
      while (g.gap <= 0) {
        g.gap += down ? 0.02 : 0.03;
        const d = Math.hypot(p[0] - g.x, p[1] - g.y, p[2] - g.z) || 1,
          i = s.i++,
          aim = [0, 0, 0];
        // Two rounds for him in every five, and only after a moment: first he sees it close around him, then it hits.
        // The rest are slow, heavy tracers that fill the air around him and tear up the ground in front.
        const hit = down && s.t > 0.2 && i % 5 < 2,
          v = hit ? V : 175,
          t = d / v;
        if (hit) {
          const e = never ? 2.6 : 0.22 + d * 0.0022;
          for (let i = 0; i < 3; i++) {
            const a = clamp((q.v[i] - o.v[i]) / s0, -60, 60);
            aim[i] = p[i] + q.v[i] * t + 0.5 * a * t * t + gauss() * e;
          }
          if (never && Math.hypot(...aim.map((c, i) => c - p[i] - q.v[i] * t)) < 1.5) aim[1] += 3;
        } else {
          // a row from side to side across his way (the warning), or all around where he is going
          // those for the ground land so far ahead that the camera sees it
          const dirt = up < 30 && i % 3 > 0,
            a = down ? (dirt ? up * 1.7 + rr(3, 24) : rr(2, 16)) : Math.max(8, sp * 0.45, dirt ? up * 2 + 3 : 0) + rr(0, 2),
            w = down ? rr(1.6, dirt ? 12 : 6) * (R() < 0.5 ? -1 : 1) : ((i * 3) % 8) * 2.2 - 7.7,
            h = Math.hypot(u[0], u[2]) || 1;
          for (let i = 0; i < 3; i++) aim[i] = p[i] + q.v[i] * t + u[i] * a;
          aim[0] -= (u[2] / h) * w;
          aim[2] += (u[0] / h) * w;
          aim[1] += down ? rr(-1.5, 2.5) : rr(-0.8, 0.8);
          if (dirt) aim[1] = G.world.height(aim[0], aim[2]); // into the ground there
        }
        this.bullet(g.x, g.y, g.z, aim, v, 0.055, s, true, true);
        if (i % 2) {
          this.fx.flash(g.x, g.y, g.z, rr(2, 3.2));
          this.snd.gun((clamp((g.x - cp.x) * this.right[0] + (g.z - cp.z) * this.right[2], -d, d) / d) * 0.8, d); // one heavy roar
        }
      }
    }
    if (down) for (const g of guns) this.G.uav.shot(g.who);
    if (down && guns[0]) this.mark('fire', guns[0].who, 0.55);
  }
  done(g, W, x, y, z) {
    const s = g.s,
      L = this.L;
    g.s = null;
    g.warm = s.lost || !s.aim ? 0 : s.k * 0.6;
    g.t = s.lost ? rr(...L.find) / this.ease : rr(...W.pause) / this.ease;
    if (s.aim) {
      this.aimed.delete(g);
      this.nextAim = Math.max(this.nextAim, this.t + L.rest / this.ease);
      if (s.lost && s.jink && s.k > 0.3 && !s.hit) this.dodged('burst');
    }
    if (W.belt && x !== undefined && s.aim) this.snd.reload(this.pan(x, y, z), this.far(x, y, z));
  }
  round(s, W, x, y, z) {
    const L = this.L,
      q = this.G.q,
      P = this.past(0.06),
      aim = [0, 0, 0];
    let d = Math.hypot(q.p[0] - x, q.p[1] - y, q.p[2] - z) || 1;
    if (s.lost) {
      const t = this.t - s.lost.t + d / W.v;
      for (let i = 0; i < 3; i++) aim[i] = s.lost.p[i] + s.lost.v[i] * t;
    } else {
      const t = 0.06 + d / W.v;
      for (let i = 0; i < 3; i++) aim[i] = P.p[i] + P.v[i] * t;
    }
    // walking in: wide at first, on the drone at the end
    const w = s.aim ? s.off * Math.pow(1 - s.k, 1.15) : s.off,
      sp = (0.1 + d * L.tight * (1 + 0.3 * clamp(1 - this.agl / 4, 0, 1))) * (s.aim ? 1 : 1.6) * (2 - this.ease),
      hx = (q.p[2] - z) / d,
      hz = -(q.p[0] - x) / d;
    let a = s.cx * w + gauss() * sp,
      b = s.cy * w + gauss() * sp;
    if (L.never || !s.aim) {
      const m = Math.hypot(a, b) || 1,
        k = Math.max(1, 1.5 / m);
      a *= k;
      b *= k;
    }
    aim[0] += hx * a;
    aim[1] += b;
    aim[2] += hz * a;
    this.bullet(x, y, z, aim, W.v, W.r, s, (s.i = (s.i || 0) + 1) % 2 === 1 || s.aim); // an aimed stream is all tracers, so it can be read
    this.fx.flash(x, y, z, W.r * 22);
    this.G.units.shots.push([x, y, z]);
    this.G.uav.shot(s.who);
  }
  // A single round on its way. show: a tracer, otherwise it is only heard and felt.
  bullet(x, y, z, aim, v, r, s, show = true, hot = false) {
    const b = this.free.pop() || {},
      d = Math.hypot(aim[0] - x, aim[1] - y, aim[2] - z) || 1;
    b.x = x;
    b.y = y;
    b.z = z;
    b.ux = (aim[0] - x) / d;
    b.uy = (aim[1] - y) / d;
    b.uz = (aim[2] - z) / d;
    b.v = v;
    b.r = r;
    b.s = s;
    b.show = show;
    b.hot = hot;
    b.d = 0;
    b.max = this.cast(x, y, z, b.ux, b.uy, b.uz, Math.min(420, d + 170));
    b.what = this.what;
    b.passed = false;
    this.live.push(b);
    this.stat.fired++;
  }
  // Moves the rounds and tests each of them against the drone's own movement in the same step.
  bullets(dt, on) {
    const q = this.G.q,
      pp = this.pp || q.p,
      F = this.fx,
      L = this.live,
      rad = HIT + q.f.radius;
    let k = 0,
      dust = 3,
      hot = 4;
    for (let i = 0; i < L.length; i++) {
      const b = L[i],
        x = b.x + b.ux * b.d,
        y = b.y + b.uy * b.d,
        z = b.z + b.uz * b.d,
        st = Math.min(b.v * dt, b.max - b.d);
      let gone = false;
      if (on && !b.passed) {
        const ax = x - pp[0],
          ay = y - pp[1],
          az = z - pp[2],
          f = st / (b.v * dt),
          vx = b.ux * st - (q.p[0] - pp[0]) * f,
          vy = b.uy * st - (q.p[1] - pp[1]) * f,
          vz = b.uz * st - (q.p[2] - pp[2]) * f,
          t = -(ax * vx + ay * vy + az * vz) / (vx * vx + vy * vy + vz * vz || 1);
        if (t < 1 && t > -0.5) {
          b.passed = true;
          const c = clamp(t, 0, 1),
            cx = ax + vx * c,
            cy = ay + vy * c,
            cz = az + vz * c,
            m = Math.hypot(cx, cy, cz);
          if (m < rad) {
            if (this.strike(b, cx, cy, cz)) gone = true;
          } else if (m < 6) this.near(b, cx, cy, cz, m);
        }
      }
      b.d += st;
      if (b.show) {
        const len = Math.min(b.d, Math.max(9, b.v * dt * 1.15));
        F.streak(b.x + b.ux * b.d, b.y + b.uy * b.d, b.z + b.uz * b.d, b.x + b.ux * (b.d - len), b.y + b.uy * (b.d - len), b.z + b.uz * (b.d - len), b.r, b.hot ? 1.9 : 0.85, b.hot ? HOT : ORANGE, 1);
      }
      if (gone || b.d >= b.max - 0.01) {
        if (!gone && b.what && (b.hot ? hot : dust) > 0 && this.far(b.x + b.ux * b.d, b.y + b.uy * b.d, b.z + b.uz * b.d) < 120) {
          b.hot ? hot-- : dust--;
          F.strike(b.x + b.ux * b.d, b.y + b.uy * b.d, b.z + b.uz * b.d, b.what);
          if (b.hot && b.what === 'ground' && (this.dug = !this.dug)) F.spout(b.x + b.ux * b.d, b.y + b.uy * b.d, b.z + b.uz * b.d);
        }
        if (b.show) this.traces.push({ x: b.x, y: b.y, z: b.z, ux: b.ux, uy: b.uy, uz: b.uz, d: b.d, r: b.r, t: 0, k: b.hot ? 0.35 : 0.2 });
        this.free.push(b);
      } else L[k++] = b;
    }
    L.length = k;
    k = 0;
    for (const t of this.traces) {
      t.t += dt;
      if (t.t > 0.16) continue;
      this.traces[k++] = t;
      const a = Math.max(0.5, t.d * 0.12);
      F.streak(t.x + t.ux * t.d, t.y + t.uy * t.d, t.z + t.uz * t.d, t.x + t.ux * a, t.y + t.uy * a, t.z + t.uz * a, t.r * 0.5, 0.6, [1.6, 0.7, 0.3], t.k * (1 - t.t / 0.16));
    }
    this.traces.length = k;
  }
  strike(b, cx, cy, cz) {
    if (this.L.never || (b.s && b.s.warn)) return false;
    if (b.s && b.s.cloud) {
      b.s.cloud.hit++;
      b.s.cloud.at = [cx, cy, cz, b];
      return true;
    }
    const ok = this.hurt({ x: b.x, z: b.z, who: b.s ? b.s.who : null, n: b.s && b.s.hurt, off: [cx, cy, cz], dir: [b.ux, b.uy, b.uz] });
    if (ok && b.s) b.s.hit++;
    return ok;
  }
  near(b, x, y, z, d) {
    this.stat.near++;
    if (b.s && b.s.cloud) return;
    const pan = clamp((x * this.right[0] + y * this.right[1] + z * this.right[2]) / 2.5, -1, 1);
    if (this.t - this.crackT > 0.045 || !this.crackT) {
      this.crackT = this.t;
      this.snd.crack(pan, d);
    }
    if (d < 4) {
      const k = 0.35 * (1 - d / 4);
      this.kick(k * (R() - 0.5), -k * Math.sign(pan || 1) * 0.8);
    }
    if (b.s && b.s.aim) this.mark('fire', b.s.who, 0.55);
    this.passed('bullet', d);
  }
  passed(kind, d) {
    if (this.t - this.nearT < 0.34) return;
    this.nearT = this.t;
    this.G.bus.emit('nearmiss', { kind, d });
  }
  dodged(kind, o) {
    if (kind === 'burst' && this.t - this.dodgeT < 1.5) return;
    this.dodgeT = this.t;
    this.stat[kind] = (this.stat[kind] || 0) + 1;
    this.G.bus.emit('dodged', { kind, ...o });
    if (kind === 'burst' && this.stat.burst === 1) this.say('burst');
  }

  // ---- the man with the shotgun ----
  // Waits until the drone is close, raises the weapon where it can be seen and heard, and fires one cloud.
  // Returns true while he is busy with it.
  shotgun(m, dt) {
    const p = this.G.q.p,
      g = m.sg || (m.sg = { t: 0, s: 0 }),
      x = m.x,
      y = m.y + 1.42,
      z = m.z,
      d = this.active ? Math.hypot(p[0] - x, p[1] - y, p[2] - z) : 999;
    g.t -= dt;
    if (g.s === 0) {
      if (g.t > 0 || d > 26 || this.t < this.quiet || !this.clear(x, y, z)) return false;
      g.s = 1;
      g.t = g.T = clamp(rr(0.55, 0.7) / this.ease, 0.5, 0.95);
      this.snd.pump(this.pan(x, y, z));
      this.say('shotgun');
    }
    m.yaw = Math.atan2(p[0] - x, p[2] - z);
    if (g.s === 1) {
      // the sun catches the barrel
      const k = Math.sin(clamp(1 - g.t / g.T, 0, 1) * Math.PI);
      this.fx.streak(x + Math.sin(m.yaw) * 0.75, y + 0.05, z + Math.cos(m.yaw) * 0.75, x + Math.sin(m.yaw) * 0.7, y + 0.05, z + Math.cos(m.yaw) * 0.7, 0.018 + 0.022 * k, 0.8 + 0.7 * k, [4, 4, 3.6], 0.3 + 0.6 * k);
      if (g.t < 0) {
        if (d < 32 && this.active) {
          const V = 380,
            o = this.past(0.17), // he cannot follow what you do in the last moment
            t = 0.17 + d / V,
            c = { hit: 0, n: 11, d },
            s = { cloud: c, who: m };
          for (let i = 0; i < c.n; i++) {
            const e = 0.034 * d;
            this.bullet(x, y, z, [o.p[0] + o.v[0] * t + gauss() * e * 0.6, o.p[1] + o.v[1] * t + gauss() * e * 0.6, o.p[2] + o.v[2] * t + gauss() * e * 0.6], V * rr(0.94, 1.04), 0.012, s, true);
          }
          this.cloud = { c, t: d / V + 0.05, m };
          this.fx.flash(x + Math.sin(m.yaw), y, z + Math.cos(m.yaw), 1);
          this.G.snd.burst(d, 1, 2600, 0.3, 1.6);
          m.burst++;
        }
        g.s = 2;
        g.t = 1.1;
      }
      return true;
    }
    if (g.t < 0) {
      g.s = 0;
      g.t = 1.6 / this.ease;
    }
    return g.s === 2;
  }

  // ---- damage ----
  // o: {x, z} where it came from, off: where it went through relative to the drone, dir: its direction, n: how many hits it counts as
  hurt(o) {
    const G = this.G,
      q = G.q,
      L = this.L;
    if (L.never || q.dead || G.state !== 'fly' || G.ops.launch.guard > 0 || this.t - this.hurtT < GRACE) return false;
    this.hurtT = this.t;
    this.stat.hits++;
    this.hits += o.n || 1;
    const max = L.hp + (this.ease < 0.8 ? 1 : 0),
      pan = this.pan(o.x, q.p[1], o.z);
    this.snd.thud(pan);
    this.fx.sparks(...q.p);
    G.vidHit = 1;
    this.mark('hit', { x: o.x, z: o.z }, 1.3);
    this.kick((R() - 0.5) * 1.6, -Math.sign(pan || 1) * 1.4);
    // the round pushes and turns the drone where it struck
    const b = toBody(q, o.off || [0, 0, 0]),
      d = toBody(q, o.dir || [0, 0, 0]);
    for (let i = 0; i < 3; i++) q.w[i] += clamp((b[(i + 1) % 3] * d[(i + 2) % 3] - b[(i + 2) % 3] * d[(i + 1) % 3]) * 32, -6, 6) + (R() - 0.5) * 3;
    if (this.hits >= max) {
      G.lose('shot');
      this.explain(o);
      G.bus.emit('hurt', { part: 'frame', fatal: true });
      return true;
    }
    // what was hit follows from where the round went through
    const r = Math.hypot(b[0], b[2]),
      i = (b[0] < 0 ? 2 : 0) + (b[2] < 0 ? 1 : 0),
      worst = Math.min(...q.eff);
    let part = r > 0.1 && q.eff[i] > 0.7 && (worst > 0.7 || q.eff[i] === worst) ? 'motor' : b[2] < 0 ? 'video' : 'battery';
    if (part === 'video' && this.vid > 0.3) part = 'battery';
    if (part === 'battery' && this.leak > 0.01) part = q.eff[i] > 0.6 ? 'motor' : 'frame';
    this.vid = Math.min(0.75, this.vid + 0.08);
    if (part === 'motor') {
      q.eff[i] = Math.max(0.55, q.eff[i] * rr(0.74, 0.82));
      G.line('dmg.' + MOTORS[i]);
    } else if (part === 'video') {
      this.vid = Math.min(0.75, this.vid + 0.27);
      G.line('dmg.video');
    } else if (part === 'battery') {
      q.used += q.f.capacity * 0.1;
      this.leak += q.f.capacity * 0.004;
      G.line('dmg.batt');
    } else G.line('dmg.frame');
    G.bus.emit('hurt', { part });
    return true;
  }

  // ---- what the pilot is told ----
  // Why it went down, in one line: what fired, from how far and which side, and what he did that made it easy.
  explain(o) {
    const G = this.G,
      q = G.q,
      w = o.who,
      f = q.rotate(0, 0, -1, []),
      a = Math.atan2(o.x - q.p[0], -(o.z - q.p[2])) - Math.atan2(f[0], -f[2]),
      side = ['ahead', 'the right', 'behind', 'the left'][Math.round((Math.atan2(Math.sin(a), Math.cos(a)) / Math.PI) * 2 + 4) % 4],
      by = o.by || (!w ? 'air defense' : w.shotgun ? 'a shotgun' : !w.d ? 'rifle fire' : w.type === 'nest' ? 'a machine gun' : w.type === 'tank' ? 'a tank' : 'an armored carrier'),
      d = Math.round(Math.hypot(o.x - q.p[0], o.z - q.p[2]) / 10) * 10,
      why = q.speed < 5 ? 'You stood still.' : this.agl > 12 ? `You were ${Math.round(this.agl)} m up, in full view.` : this.even > 1.2 ? `You flew straight for ${Math.round(this.even)} s.` : '';
    G.lost.by = by;
    if (G.lost.gap !== undefined) return; // gaps.js has given the reason
    G.log(`Shot down by ${by}, ${d > 9 ? d + ' m, ' : ''}from ${side}. ${why}`.trim());
  }
  mark(kind, src, life) {
    let m = this.marks.find((e) => e.kind === kind && e.src === src);
    if (!m) {
      if (this.marks.length > 5) this.marks.shift();
      this.marks.push((m = { kind, src }));
    }
    m.t = m.life = life;
    return m;
  }
  far(x, y, z) {
    const c = this.G.cam.position;
    return Math.hypot(x - c.x, y - c.y, z - c.z);
  }
  pan(x, y, z) {
    const c = this.G.cam.position,
      a = x - c.x,
      b = y - c.y,
      d = z - c.z;
    return (a * this.right[0] + b * this.right[1] + d * this.right[2]) / (Math.hypot(a, b, d) || 1);
  }
  kick(p, r) {
    this.jo.vp += p;
    this.jo.vr += r;
  }
  // The camera jumps a little in its mount. Only the picture moves, not the drone.
  jolt(cam, dt) {
    const j = this.jo;
    for (const [a, v] of [
      ['p', 'vp'],
      ['r', 'vr'],
    ]) {
      j[v] += (-900 * j[a] - 34 * j[v]) * Math.min(dt, 0.02);
      j[a] = clamp(j[a] + j[v] * Math.min(dt, 0.02), -0.05, 0.05);
    }
    if (Math.abs(j.p) + Math.abs(j.r) < 1e-4) return;
    cam.rotateX(j.p);
    cam.rotateZ(j.r);
  }
  // lines for the warning column of the OSD
  warn(W) {
    this.air.warn(W);
  }
  // Drawn into the OSD, so it goes through the same video link as everything else.
  osd(o) {
    const g = o.g,
      W = o.c.width,
      H = 500,
      G = this.G,
      e = G.cam.matrixWorld.elements,
      hd = Math.atan2(-e[8], e[10]),
      // the ring keeps clear of the map and the mission box at the right side
      kx = 500 / innerHeight,
      rx = Math.min(W * 0.33, W / 2 - 262 * kx),
      ry = (a) => (Math.cos(a) > 0 ? 138 : 175), // over the warnings, or under them
      ang = (s) => Math.atan2(s.x - G.q.p[0], -(s.z - G.q.p[2])) - hd,
      arc = (a, w, col, lw, al) => {
        g.globalAlpha = al;
        for (const [c, l] of [
          ['rgba(0,0,0,.7)', lw + 3],
          [col, lw],
        ]) {
          g.beginPath();
          for (let i = -6; i <= 6; i++) {
            const b = a + (i / 6) * w,
              x = W / 2 + Math.sin(b) * rx,
              y = H / 2 - 8 - Math.cos(b) * ry(b);
            i > -6 ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.lineWidth = l;
          g.strokeStyle = c;
          g.stroke();
        }
        g.globalAlpha = 1;
      };
    g.lineCap = 'butt';
    for (const m of this.marks) {
      if (m.t <= 0) continue;
      const a = Math.min(1, (m.t / m.life) * 1.6);
      // aim: a gun has a solution and is closing in. It grows until the stream is on you, and goes when you have shaken it off
      if (m.kind === 'aim') arc(ang(m.src), 0.03 + 0.09 * m.k, m.k > 0.7 ? '#ffb347' : '#ffe9c4', 2 + 2.5 * m.k, 0.35 + 0.5 * m.k);
      else if (m.kind === 'hit') arc(ang(m.src), 0.2, '#ff5434', 7, a);
      else arc(ang(m.src), 0.1, '#ffd9a0', 3, a * 0.75);
    }
    for (const s of this.air.show()) {
      const a = ang(s),
        x = W / 2 + Math.sin(a) * rx,
        y = H / 2 - 8 - Math.cos(a) * ry(a);
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(Math.sin(a) * rx, Math.cos(a) * ry(a)));
      g.beginPath();
      g.moveTo(0, -15);
      g.lineTo(11, 7);
      g.lineTo(0, 2);
      g.lineTo(-11, 7);
      g.closePath();
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(0,0,0,.85)';
      g.stroke();
      g.fillStyle = s.hot ? '#ff5434' : '#fff';
      g.fill();
      g.restore();
      // a frame around it when it is in the picture
      const n = G.nav;
      n.iq = (n.iq || G.cam.quaternion.clone()).copy(G.cam.quaternion).invert();
      const p = n.proj(s.x, s.y, s.z),
        px = p.x * W,
        py = p.y * H,
        z = clamp(260 / s.d, 9, 34);
      if (px > 20 && px < W - 20 && py > 20 && py < H - 20 && !n.busy(p.x * innerWidth, p.y * innerHeight, innerWidth, innerHeight)) {
        for (const [c, l] of [
          ['rgba(0,0,0,.7)', 5],
          ['#fff', 2],
        ]) {
          g.lineWidth = l;
          g.strokeStyle = c;
          g.beginPath();
          for (const i of [-1, 1])
            for (const j of [-1, 1]) {
              g.moveTo(px + i * z, py + j * z * 0.45);
              g.lineTo(px + i * z, py + j * z);
              g.lineTo(px + i * z * 0.45, py + j * z);
            }
          g.stroke();
        }
      }
    }
  }

  // ---- one step ----
  // Before the soldiers and vehicles move and fire.
  before(dt) {
    const G = this.G,
      q = G.q;
    this.t += dt;
    this.L = LEVEL[G.set.danger] || LEVEL[1];
    // the grenade drone is slow, heavy and has to fly level to aim: the guns are given less to work with, and it takes more
    const heavy = G.frame === 'bomber',
      k = (G.mid === 'front' ? HEAT.front * clamp((G.m.hit ?? 0.7) / 0.7, 0.7, 1.3) : (HEAT[G.mid] ?? this.plan.hit ?? G.m.hit ?? 1)) * (heavy ? 0.5 : 1);
    if (k !== 1) this.L = { ...this.L, tight: this.L.tight / k ** 0.5, rest: this.L.rest / k, react: this.L.react / k, lose: this.L.lose * clamp(k, 0.7, 1), tok: Math.max(1, Math.round(this.L.tok * Math.min(1, k + 0.2))), ...(heavy && { lose: this.L.lose * 0.6, hp: this.L.hp + 2, mgap: this.L.mgap * 1.7, hgap: this.L.hgap * 1.7, mturn: this.L.mturn * 0.85 }) }; // calmer missions
    this.ease = G.mode === 'assist' ? 0.62 : G.mode === 'angle' ? 0.9 : 1; // fewer chances to break hard, so more time
    const S = G.ops.launch;
    this.active = !q.dead && q.armed && !S.hold;
    if (S.guard > 0) this.quiet = Math.max(this.quiet, this.t + S.guard + 0.1); // nobody fires at a drone that has just been handed over, but they may look up
    const e = G.cam.matrixWorld.elements;
    this.right[0] = e[0];
    this.right[1] = e[1];
    this.right[2] = e[2];
    this.calm = !!(G.story && G.story.cease); // a pause in a story: they only fire in your direction
    this.fx.begin();
    if (this.active) this.watch();
    if (this.active && G.world.murk < 200) this.listen(dt);
    for (const g of this.aimed) if (this.t - g.last > 0.35) this.aimed.delete(g); // he turned away or fell
  }
  // After them: the rounds fly, and so do the missile and the hunter.
  update(dt) {
    const G = this.G,
      q = G.q;
    this.bullets(dt, !q.dead);
    if (this.cloud && (this.cloud.t -= dt) < 0) {
      const { c, m } = this.cloud;
      this.cloud = null;
      if (c.hit) {
        const a = c.at;
        this.hurtT = -9;
        this.hurt({ x: m.x, z: m.z, who: m, off: a.slice(0, 3), dir: [a[3].ux, a[3].uy, a[3].uz], n: c.hit > 3 ? 3 : c.hit > 1 ? 2 : 1 });
      } else if (!q.dead && !this.L.never) this.dodged('shotgun');
    }
    this.air.update(dt);
    if (!q.dead) {
      if (this.leak && q.armed) q.used += this.leak * dt;
      if (this.vid > 0.05 && (this.glT -= dt) < 0) {
        // a damaged transmitter drops out now and then
        this.glT = rr(0.5, 3) / (0.4 + this.vid);
        G.vidHit = Math.max(G.vidHit, rr(0.2, 0.9) * Math.min(1, this.vid * 1.8));
      }
      this.pp = this.pp || [0, 0, 0];
      for (let i = 0; i < 3; i++) this.pp[i] = q.p[i];
    } else this.pp = null;
    for (const m of this.marks) m.t -= dt;
    this.fx.gear(G.units.men);
    this.fx.end();
  }
  // One shell from the air defence at the forest. near, far: how wide it goes, in metres.
  shell(x, y, z, near, far) {
    const q = this.G.q,
      d = Math.hypot(q.p[0] - x, q.p[1] - y, q.p[2] - z),
      V = 720,
      a = R() * 6.28,
      r = near + Math.sqrt(R()) * (far - near),
      aim = q.p.map((p, i) => p + (q.v[i] * d) / V);
    aim[0] += (Math.cos(a) * r * (q.p[2] - z)) / d;
    aim[2] -= (Math.cos(a) * r * (q.p[0] - x)) / d;
    aim[1] += Math.sin(a) * r;
    this.bullet(x, y, z, aim, V, 0.04, null, true);
  }
}
// distance to where a ray enters a box, or Infinity. Thin posts do not count.
function enter(c, x, y, z, ux, uy, uz) {
  if (c.hx < 0.2 && c.hz < 0.2) return Infinity;
  const ox = x - c.x,
    oz = z - c.z;
  let a = 0,
    b = 1e9;
  for (const [o, u, lo, hi] of [
    [y, uy, c.y0, c.y1],
    [ox * c.c - oz * c.s, ux * c.c - uz * c.s, -c.hx, c.hx],
    [ox * c.s + oz * c.c, ux * c.s + uz * c.c, -c.hz, c.hz],
  ]) {
    if (Math.abs(u) < 1e-9) {
      if (o < lo || o > hi) return Infinity;
      continue;
    }
    const p = (lo - o) / u,
      q = (hi - o) / u;
    a = Math.max(a, Math.min(p, q));
    b = Math.min(b, Math.max(p, q));
    if (a >= b) return Infinity;
  }
  return a > 0 ? a : Infinity;
}
// world vector in the drone's own frame
function toBody(q, v) {
  const x = q.rotate(1, 0, 0, []),
    y = q.rotate(0, 1, 0, []),
    z = q.rotate(0, 0, 1, []),
    d = (a) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
  return [d(x), d(y), d(z)];
}
