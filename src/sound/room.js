// The place he flies in, by ear. Two things:
//
// What the walls throw back of his own propellers. Every surface within REACH is found for every picture, and each side has its own answer:
// louder the closer it is, and late by the way there and back. Sound and answer together make a tone that rises as the wall comes nearer
// (half a metre: 343 Hz, a quarter: 686), the same thing one hears walking up to a wall with a hiss. It says how far, and on which side.
//
// What the place does with everything else: four kinds of echo, two at most at a time, turned up and down by what
// stands around him. A few lines are drawn from him to the nearest walls, two for every picture, so that a room is there within a tenth of a
// second of the window. In the open there is only the land: one late answer from each side.
import { ROOMS, room } from './make.js';
import { TASTE } from './taste.js';
const C = 343;
export const REACH = TASTE.wallsReach,
  RAYS = 8,
  FAR = 34; // m, walls further off than this do not make a street
const unit = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
// how loud the answer of a wall is, r metres away
export const answer = (r) => (1.6 * TASTE.walls) / (1 + (r / 0.6) ** 1.6);
// how loud each echo is, for the fight and for his own motors
const WET = { room: [1.8, 1.1], stair: [2.2, 1.4], street: [4, 0.35], wood: [1.8, 0.1] };

export class Room {
  constructor(combat, own) {
    this.c = combat;
    this.in = own;
    this.d = new Float32Array(RAYS).fill(FAR);
    this.up = 99;
    this.i = 0;
    this.w = { room: 0, stair: 0, street: 0, wood: 0, field: 1 };
    this.r = { l: 9, r: 9, v: 9 }; // metres to the nearest thing at the left, at the right, over or under him
    this.k = { l: 0, r: 0, v: 0 }; // how big it is: a post answers less than a wall
    this.cells = [];
  }
  build(gain, pass) {
    const { X, world, near, far, s } = this.c;
    // the wind of the propellers against a wall. In the open it is not heard, there is nothing for it to strike
    const n = (this.n = X.createBufferSource()),
      nf = pass('bandpass', 2300, 0.45);
    n.buffer = s.nb;
    n.loop = true;
    this.wash = gain(0);
    n.connect(nf).connect(this.wash);
    n.start();
    this.side = {};
    for (const [k, pan] of [['l', -0.9], ['r', 0.9], ['v', 0]]) {
      const d = X.createDelay(0.05),
        g = gain(0),
        p = X.createStereoPanner(),
        f = pass('lowpass', k === 'v' ? 3800 : 8000);
      p.pan.value = pan;
      this.wash.connect(g);
      this.wash.connect(d);
      this.in.connect(gain(0.55, g));
      this.in.connect(gain(0.55, d));
      d.connect(gain(0.92, g));
      g.connect(f).connect(p);
      this.side[k] = { d, g, p, on: false, off: 0 };
    }
    // the echoes
    const send = gain(1),
      a = gain(0.42, send),
      b = gain(0.65, send);
    near.connect(a);
    far.connect(b);
    this.e = {};
    for (const k in WET) {
      const [l, r] = room(X.sampleRate, k),
        ir = X.createBuffer(2, l.length, X.sampleRate),
        cv = X.createConvolver(),
        g = gain(0),
        o = gain(0),
        i = gain(1);
      ir.getChannelData(0).set(l);
      ir.getChannelData(1).set(r);
      cv.buffer = ir;
      send.connect(g).connect(i);
      this.in.connect(o).connect(i);
      this.wash.connect(o);
      cv.connect(world); // i joins it when the echo is wanted, see frame()
      this.e[k] = { g, o, i, cv, off: 0, on: false };
    }
    // two walls of a street that are far enough apart to be heard one by one. In the open they are the land itself, and all the echo there is
    this.slap = [-0.8, 0.8].map((pan) => {
      const d = X.createDelay(0.3),
        g = gain(0),
        p = X.createStereoPanner(),
        f = pass('lowpass', 3000);
      p.pan.value = pan;
      d.connect(f).connect(g).connect(p).connect(world);
      return { d, g, send, on: false, off: 0 };
    });
  }
  // sets a knob, but only when it has moved: a row of events for every picture costs more than the sound
  to(p, v, s, tol = 0.012) {
    if (p.was !== undefined && Math.abs(v - p.was) <= tol * Math.max(0.05, Math.abs(p.was))) return;
    p.was = v;
    p.setTargetAtTime(v, this.c.X.currentTime, s);
  }

  // a wall too far off to be heard is taken out of the wires, then it costs nothing
  wire(S, near, t) {
    if (near) {
      S.off = t;
      if (!S.on) (S.on = true), S.p.connect(this.c.own);
    } else if (S.on && t - S.off > 0.4) (S.on = false), S.p.disconnect();
  }
  // ---- what is close ----
  feel(p, e) {
    const W = this.c.G.world,
      r = this.r,
      k = this.k,
      rx = e[0],
      ry = e[1],
      rz = e[2],
      x = p[0],
      y = p[1],
      z = p[2],
      put = (d, dx, dy, dz, big) => {
        const s = (dx * rx + dy * ry + dz * rz) / d;
        if (Math.abs(dy) > 0.75 * d) (big > 0.99 || d < r.v) && d < r.v && ((r.v = d), (k.v = big));
        else {
          if (s < 0.3 && d < r.l) (r.l = d), (k.l = big * unit(1.1 - Math.max(0, s) * 2));
          if (s > -0.3 && d < r.r) (r.r = d), (k.r = big * unit(1.1 + Math.min(0, s) * 2));
        }
      };
    r.l = r.r = r.v = 9;
    k.l = k.r = k.v = 0;
    const g = y - W.height(x, z);
    if (g < REACH) put(Math.max(0.12, g), 0, -g, 0, 0.8);
    // boxes are listed in every cell they touch: only near a border are there more cells to look in
    const cells = this.cells;
    cells.length = 0;
    for (const a of [x - 3, x + 3])
      for (const b of [z - 3, z + 3]) {
        const l = W.solids.get(a, b);
        if (l && !cells.includes(l)) cells.push(l);
      }
    for (const l of cells)
      for (let i = 0; i < l.length; i++) {
        const c = l[i],
          dy = y < c.y0 ? c.y0 - y : y > c.y1 ? c.y1 - y : 0;
        if (dy > REACH || dy < -REACH) continue;
        const ox = x - c.x,
          oz = z - c.z,
          lx = ox * c.c - oz * c.s,
          lz = ox * c.s + oz * c.c,
          ax = lx < -c.hx ? -c.hx - lx : lx > c.hx ? c.hx - lx : 0,
          az = lz < -c.hz ? -c.hz - lz : lz > c.hz ? c.hz - lz : 0,
          d2 = ax * ax + dy * dy + az * az;
        if (d2 > REACH * REACH || d2 < 1e-6) continue;
        const big = unit(Math.max(c.hx, c.hz, (c.y1 - c.y0) / 2) * Math.max(Math.min(c.hx, c.hz), Math.min(Math.max(c.hx, c.hz), (c.y1 - c.y0) / 2)) * 4);
        if (big < 0.08) continue;
        put(Math.sqrt(d2), ax * c.c + az * c.s, dy, az * c.c - ax * c.s, 0.4 + 0.6 * big);
      }
    // trunks
    const T = W.trunks.get(x, z);
    if (T)
      for (let i = 0; i < T.length; i++) {
        const t = T[i],
          h = y - t.y;
        if (h > t.h) continue;
        const dx = t.x + (t.lx || 0) * h - x,
          dz = t.z + (t.lz || 0) * h - z,
          d = Math.hypot(dx, dz);
        if (d - t.r < REACH && d > 0.01) put(Math.max(0.12, d - t.r), dx, 0, dz, 0.35 + unit(t.r));
      }
  }
  // ---- what is further off ----
  ray(x, y, z, ux, uy, uz, max) {
    const S = this.c.G.world.solids,
      L = 16;
    let best = max;
    for (let s = 0, n = 0; s < best && n < 6; n++) {
      const cx = x + ux * (s + 0.01),
        cz = z + uz * (s + 0.01),
        l = S.get(cx, cz),
        tx = ux ? ((ux > 0 ? Math.floor(cx / L) + 1 : Math.floor(cx / L)) * L - x) / ux : 1e9,
        tz = uz ? ((uz > 0 ? Math.floor(cz / L) + 1 : Math.floor(cz / L)) * L - z) / uz : 1e9;
      if (l)
        for (let i = 0; i < l.length; i++) {
          const c = l[i];
          if (c.hx < 0.2 && c.hz < 0.2) continue;
          let a = 0,
            b = best;
          if (uy) {
            const p = (c.y0 - y) / uy,
              q = (c.y1 - y) / uy;
            a = Math.max(a, p < q ? p : q);
            b = Math.min(b, p < q ? q : p);
          } else if (y < c.y0 || y > c.y1) continue;
          const ox = x - c.x,
            oz = z - c.z,
            lx = ox * c.c - oz * c.s,
            lz = ox * c.s + oz * c.c,
            vx = ux * c.c - uz * c.s,
            vz = ux * c.s + uz * c.c;
          if (Math.abs(vx) > 1e-6) {
            const p = (-c.hx - lx) / vx,
              q = (c.hx - lx) / vx;
            a = Math.max(a, p < q ? p : q);
            b = Math.min(b, p < q ? q : p);
          } else if (Math.abs(lx) > c.hx) continue;
          if (Math.abs(vz) > 1e-6) {
            const p = (-c.hz - lz) / vz,
              q = (c.hz - lz) / vz;
            a = Math.max(a, p < q ? p : q);
            b = Math.min(b, p < q ? q : p);
          } else if (Math.abs(lz) > c.hz) continue;
          if (a < b && a > 0) best = a;
        }
      s = Math.max(s + 0.02, Math.min(tx, tz));
    }
    return best;
  }
  look(p) {
    // two of the eight for every picture, and what is over him
    for (let j = 0; j < 2; j++) {
      const i = this.i++ % RAYS,
        a = (i / RAYS) * 6.2832 + 0.2;
      this.d[i] = this.ray(p.x, p.y, p.z, Math.sin(a), 0, Math.cos(a), FAR);
    }
    this.up = this.ray(p.x, p.y, p.z, 0, 1, 0, 14);
  }
  judge(p) {
    const W = this.c.G.world,
      d = this.d,
      w = this.w;
    let close = 0,
      wall = 0,
      sum = 0,
      lo = 99;
    for (let i = 0; i < RAYS; i++) {
      close += unit((15 - d[i]) / 5);
      wall += d[i] < FAR ? 1 : 0;
      sum += Math.min(d[i], 15);
    }
    const m = sum / RAYS;
    for (let i = 0; i < RAYS / 2; i++) lo = Math.min(lo, d[i] + d[i + RAYS / 2]); // from wall to wall, where it is narrowest
    const roof = this.up < 13.5 ? 1 : 0,
      inside = roof * unit((close / RAYS - 0.35) / 0.3),
      narrow = inside * unit((4.4 - lo) / 1.4) * unit((6 - m) / 2);
    let n = 0;
    const g = p.y - W.height(p.x, p.z);
    if (g < 22)
      for (const a of [-12, 0, 12])
        for (const b of [-12, 0, 12]) {
          const T = W.trunks.get(p.x + a, p.z + b);
          if (T) n += T.length;
        }
    w.room = inside * (1 - narrow);
    w.stair = narrow;
    w.street = (1 - inside) * unit((wall / RAYS - 0.15) * 1.9);
    w.wood = (1 - inside) * unit((n - 8) / 40) * unit((24 - g) / 10);
    w.field = (1 - inside * 0.9) * (1 - unit(w.street * 1.2)) * (1 - w.wood * 0.6);
  }
  frame(q, fpv, dt) {
    const G = this.c.G,
      cam = G.cam,
      p = cam.position,
      X = this.c.X,
      t = X.currentTime;
    this.look(p);
    this.judge(p);
    // An echo is the dearest sound there is, so only the two that matter most are on. One that is on is not dropped for one that is hardly
    // more, and whoever leaves fades first: only then is it taken out of the wires, where it costs nothing
    let one = null,
      two = null;
    for (const k in this.e) {
      const E = this.e[k];
      E.v = this.w[k] * WET[k][0] * TASTE.echo;
      E.a = fpv ? this.w[k] * WET[k][1] * TASTE.indoors : 0;
      E.m = E.v + E.a < 0.12 ? 0 : (E.v + E.a) * (E.want ? 1.25 : 1);
      if (!one || E.m > one.m) (two = one), (one = E);
      else if (!two || E.m > two.m) two = E;
    }
    if (two.m < one.m * (two.want ? 0.45 : 0.6)) two = one; // drowned by the other one
    let n = 0;
    for (const k in this.e) if (this.e[k].on) n++;
    for (const k in this.e) {
      const E = this.e[k];
      E.want = E.m > 0 && (E === one || E === two);
      if (E.want && !E.on && n < 2) (E.on = true), n++, E.i.connect(E.cv);
      if (E.want) E.off = t;
      else if (E.on && t - E.off > (n > 1 && one.m && two.m && !(one.on && two.on) ? 0.3 : 0.9)) (E.on = false), n--, E.i.disconnect();
      this.to(E.g.gain, E.want ? E.v : 0, 0.06);
      this.to(E.o.gain, E.want ? E.a : 0, 0.06);
    }
    for (const [i, a] of [[0, 6], [1, 2]]) {
      // straight out to the left and to the right of the map, not of him: a wall does not move when he turns his head
      const d = Math.min(this.d[a], this.d[(a + 1) % RAYS]);
      this.to(this.slap[i].d.delayTime, d < FAR ? Math.min(0.29, (2 * d) / C) : i ? 0.29 : 0.23, 0.12, 0.05);
      const S = this.slap[i],
        v = (d < FAR ? (d > 5 ? this.w.street * 0.7 : 0) : this.w.field * 0.3) * TASTE.echo;
      this.to(S.g.gain, v, 0.1);
      if (v > 0.01) {
        S.off = t;
        if (!S.on) (S.on = true), S.send.connect(S.d);
      } else if (S.on && t - S.off > 1) (S.on = false), S.send.disconnect(S.d);
    }
    if (!fpv) return void this.still();
    this.feel(q.p || [p.x, p.y, p.z], cam.matrixWorld.elements);
    let om = 0;
    for (let i = 0; i < 4; i++) om += q.om[i];
    const th = unit(om / 4 / 2600);
    this.to(this.wash.gain, 0.03 + 0.5 * th * th, 0.03);
    for (const k of ['l', 'r', 'v']) {
      const r = this.r[k],
        a = r < REACH ? answer(r) * this.k[k] * unit((REACH - r) / 1.2) * (k === 'v' ? 0.7 : 1) : 0;
      if (a > 0.004) this.to(this.side[k].d.delayTime, (2 * r) / C, 0.014, 0.004);
      this.to(this.side[k].g.gain, a, 0.016);
      this.wire(this.side[k], a > 0.004, t);
    }
  }
  still() {
    if (!this.side) return;
    this.to(this.wash.gain, 0, 0.04);
    for (const k in this.side) this.to(this.side[k].g.gain, 0, 0.04), this.wire(this.side[k], false, this.c.X.currentTime);
  }
}
