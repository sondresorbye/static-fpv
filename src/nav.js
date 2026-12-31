import { clamp, lerp, smooth } from './util.js';
import { WOODS, S, HALF, roadX } from './world.js';
import { FADE } from './uav.js';
import { C, FONT } from './brand.js';
import { jamBrief } from './jam.js';
import * as T from 'three';
// The marks, in the picture and on the map. Colour and shape both say which one it is, so that it can be read without colour:
//   place  pin in the mission colour: where the mission is: somewhere to go. Name and distance, always shown
//   foe    red open diamond    an enemy, where the pulse saw him or he fired from. Never always: it fades (uav.js)
//   goal   red diamond in a square of the mission colour: an enemy who is the mission. Name and distance, always shown
//   gap    white corners       an opening to fly through (gaps.js draws them, except the practice gates)
//   own    ring                ours
// Nothing else on the markers may have the mission colour or red.
// The colours are in brand.js: C.goal the mission (blue), C.own ours (green), C.foe the enemy (red).
const RED = C.foe,
  col = (kind) => (kind === 'place' ? C.goal : kind === 'gap' ? C.osd : kind === 'own' ? C.own : RED),
  MOST = 8, // so many enemies are marked in the picture at once, the nearest first. The map shows all of them
  EDGE = 'rgba(10,10,10,.85)',
  HAZE = 'rgba(255,90,60,.17)', // RED, for a room
  COUNT = `700 12px ${FONT.body}`,
  LABEL = `700 13px ${FONT.body}`,
  // Where a label may stand, the best first: over the mark (the man under it stays in view), under it, beside it, then further
  // and further away. [times half its own width, across, down to the line of the text]
  SLOTS = [[0, 0, -22], [0, 0, 32], [1, 20, 5], [-1, -20, 5]];
for (let i = 1; i < 16; i++) SLOTS.push([0, 0, -22 - 18 * i], [0, 0, 32 + 18 * i]);
for (let i = 0; i < 16; i++) for (const k of [1, -1, 2, -2]) SLOTS.push([k, k * 24, -13 - 18 * i], [k, k * 24, 23 + 18 * i]);
// What kind of mark a target gets. Missions say it with kind ('threat': red brackets, for something in the air the pulse does not know). Otherwise: ours, an opening, an enemy who is the first or has a name (then
// he is the mission), any other enemy, and what is left is a place.
export const kindOf = (t) => t.kind || (t.gap ? 'gap' : t.own ? 'own' : t.u ? (t.main || t.label ? 'goal' : 'foe') : 'place');
// Target markers over the video, and a map that turns with the drone.
const ROOM = 57; // an opening this wide and high, in 500ths of the height of the picture, holds the mark of a target three times over
export class Nav {
  constructor(G, main, map) {
    this.G = G;
    this.c = main;
    this.m = map;
    this.v = new T.Vector3();
    this.k = 0;
    this.lab = []; // labels written in this picture
    this.held = {}; // the place each of them had
    this.dt = 0;
    this.hid = 0; // how hard it is to see the nearest target itself, 0 to 1
    this.z = null;
    this.hit = []; // what the marks of this picture cover, four numbers each: x0, x1, y0, y1. Names stay out of it
    this.used = new Float32Array(MOST * 3); // the marks drawn in this picture: x, y, size
    this.by = new Float32Array(MOST); // how near they are, 1 is close by
    this.many = new Uint8Array(MOST); // and how many men each of them stands for
    this.P = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, d: 0 }));
  }
  // World point to screen, through the same lens as the video. Angle over 90 degrees still gives a direction.
  proj(x, y, z, o = {}) {
    const G = this.G,
      v = this.v.set(x, y, z).sub(G.cam.position).applyQuaternion(this.iq),
      l = v.length(),
      a = Math.acos(clamp(-v.z / l, -1, 1)),
      s = Math.hypot(v.x, v.y) || 1e-6,
      d = G.post.u.dim.value,
      V = G.view;
    const r = V.curve ? a / V.diag : a < 1.5 ? Math.tan(a) / Math.tan(V.diag) : 9;
    o.x = (((v.x / s) * r) / d.x + 1) / 2;
    o.y = (1 - ((v.y / s) * r) / d.y) / 2;
    o.d = l;
    return o;
  }
  draw(dt, targets) {
    const G = this.G,
      c = this.c,
      W = innerWidth,
      H = innerHeight,
      g = c.getContext('2d');
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    g.clearRect(0, 0, W, H);
    this.z = null;
    this.lab.length = this.hit.length = 0;
    this.want = 0;
    this.led = false; // an opening on the way to the mission: the place says its name and how far, and the opening does not (gaps.js)
    this.dt = dt;
    if (!targets) return;
    this.iq = (this.iq || new T.Quaternion()).copy(G.cam.quaternion).invert();
    const u = H / 500,
      V = G.view,
      F = V.curve ? Math.hypot(W, H) / 2 / V.diag : Math.hypot(W, H) / 2 / Math.tan(V.diag); // pixels in a radian
    this.line = clamp(1.8 * u, 1.7, 3);
    g.save();
    this.free(g, W, H, u);
    this.pings(g, W, H, targets, F, u);
    g.restore();
    g.textAlign = 'center';
    const box = G.gaps.box,
      tags = [];
    if (box) this.hit.push(...box);
    const cp = this.areas.find((z) => z.n === 'h-cp'); // CHECKPOINT gives way to a marker that ends up behind it
    let dim = false;
    for (const t of targets) {
      const kind = kindOf(t);
      if (kind === 'foe' || t.gap || t.map) continue; // the pulse shows him, gaps.js marks the opening, and what has t.map waits on the map
      const m = t.u,
        body = kind === 'goal' && m && !t.pt, // the frame lies round him. A place, and one of ours, are pointed at from above
        p = this.proj(t.x, body ? m.y + (m.d ? m.d.size[1] * 0.55 : 0.9) : t.y, t.z),
        big = t.main;
      let x = p.x * W,
        y = p.y * H;
      // The opening comes first. But what he is to hit is seen through it, and stays marked from when the opening is large enough for both
      if (G.gaps.covers(x, y) && !(kind === 'goal' && big && Math.min(box[1] - box[0], box[3] - box[2]) > ROOM * u)) continue;
      const mx = 70,
        my = 60,
        out = x < mx || x > W - mx || y < my || y > H - my,
        off = out || this.busy(x, y, W, H, 12, true); // outside, or behind something you cannot see through
      if (off && !big && !t.edge) continue; // edge: always to be found again, even out of the picture
      if (cp && !off && x > cp.x - 14 && x < cp.x + cp.w + 14 && y > cp.y - 14 && y < cp.y + cp.h + 14) dim = true;
      let s = (big ? 9.5 : 7) * u;
      if (off) {
        const dx = x - W / 2,
          dy = y - H / 2;
        [x, y] = this.edge(dx, dy, out ? Math.min((W / 2 - mx) / Math.abs(dx || 1e-6), (H / 2 - my) / Math.abs(dy || 1e-6)) : 1, W, H);
        this.tip(g, x, y, Math.atan2(dy, dx), s * 1.75, kind);
        this.sign(g, kind, x, y, s, 0);
      } else {
        const near = clamp(2.2 - Math.hypot(x - W / 2, y - H / 2) / (11 * u), 0, 1); // what he aims at: the mark stands round the sight, never in it
        const n = kind === 'goal' ? smooth(16, 10, p.d) : 0; // so near that he can be seen himself: only thin corners round him, and they fade
        if (kind === 'goal' || kind === 'gap') s = Math.max(clamp((body && m.d ? m.d.size[2] * 0.42 : 1.1) * (F / p.d) * (1 + 0.25 * n), s, (34 + 86 * n) * u), near * 29 * u);
        if (n) this.want = Math.max(this.want, this.veiled(t.x, body ? m.y + 0.9 : t.y, t.z));
        const stem = kind === 'place' ? (13 + 14 * near) * u : 0;
        g.save();
        this.free(g, W, H, u);
        g.globalAlpha = lerp(1, lerp(0.6, 0.95, this.hid), n);
        this.sign(g, kind, x, y, s, stem, this.line * (1 - 0.4 * n), n);
        g.restore();
        if (stem) y -= stem + s;
        if (kind === 'place' && big && box && t.label && Math.hypot(x - (box[0] + box[1]) / 2, y - (box[2] + box[3]) / 2) < 120 * u) this.led = true;
      }
      this.hit.push(x - s, x + s, y - s, y + s);
      if (!t.mute && (big || (t.label && (!off || t.edge)))) tags.push([t, x, y, s, p.d]);
    }
    this.hid += (this.want - this.hid) * Math.min(1, dt * 5);
    // the names last, when it is known where all the marks are
    let n = 0;
    for (const [t, x, y, s, d] of tags) {
      const far = Math.round(d) + ' m',
        lift = Math.max(0, s - 12); // clear of a large frame
      let l = (t.label ? t.label + '  ' : '') + far;
      g.font = LABEL;
      let at = this.spot(x, y, g.measureText(l).width / 2, n, lift);
      // two of them in the same corner: no room for all of it, so the last one says how far, and at worst stands a little further in
      if (t.main) for (let k = 0; !at && k < 5; k++) at = this.spot(x + ((W / 2 - x) * k) / 8, y + ((H / 2 - y) * k) / 8, g.measureText((l = far)).width / 2, n, lift);
      n++;
      if (!at) continue;
      g.lineJoin = 'round';
      g.lineWidth = 3.6;
      g.strokeStyle = EDGE;
      g.strokeText(l, at[0], at[1]);
      g.fillStyle = C.snow;
      g.fillText(l, at[0], at[1]);
    }
    if (cp && dim !== this.dim) document.querySelector('#h-cp').classList.toggle('dim', (this.dim = dim));
    this.k -= dt;
    if (this.k > 0) return;
    this.k = G.uav.r < 0 ? 0.06 : 0.03;
    this.map(targets);
  }
  get areas() {
    return (this.z ||= this.G.ops.hud.zones(innerWidth, innerHeight));
  }
  // Is there text or a picture here? A hint never covers those. solid: only what cannot be seen through.
  busy(x, y, W, H, r = 10, solid = false) {
    for (const z of this.areas) if ((!solid || z.solid) && x > z.x - r && x < z.x + z.w + r && y > z.y - r && y < z.y + z.h + r) return true;
    return false;
  }
  // Does another mark stand here already?
  taken(x, y, r) {
    for (let i = 0, L = this.hit; i < L.length; i += 4) if (x + r > L[i] && x - r < L[i + 1] && y + r > L[i + 2] && y - r < L[i + 3]) return true;
    return false;
  }
  // The arrow for something out of sight: at the edge, or as near to it as there is room.
  edge(dx, dy, k, W, H) {
    const l = Math.hypot(dx, dy) || 1,
      ux = dx / l,
      uy = dy / l,
      x = W / 2 + dx * k,
      y = H / 2 + dy * k,
      ok = (a, b) => a > 24 && a < W - 24 && b > 24 && b < H - 24 && !this.busy(a, b, W, H, 22) && !this.taken(a, b, 14);
    for (let i = 0; i < 14 && l * k - i * 12 > 90; i++) if (ok(x - ux * i * 12, y - uy * i * 12)) return [x - ux * i * 12, y - uy * i * 12];
    for (const d of [0, 50, 100, 150])
      for (let i = 1; i < 30; i++)
        for (const s of [i * 20, -i * 20]) {
          const a = x - ux * d - uy * s,
            b = y - uy * d + ux * s;
          if (Math.hypot(a - W / 2, b - H / 2) > 90 && ok(a, b)) return [a, b];
        }
    return [x, y];
  }
  // A place for a label beside the mark at x, y: clear of all text on the picture, of the sight and of the other labels.
  // w: half its width. key: whose it is, so that it does not jump between two places. Returns the middle of its line, or null.
  // lift: so many pixels further away, up and down and to the sides.
  spot(x, y, w, key, lift = 0) {
    const W = innerWidth,
      H = innerHeight,
      u = H / 500,
      at = (i, free) => {
        const [k, dx, dy] = SLOTS[i],
          a = clamp(x + k * w + dx + Math.sign(k) * lift, w + 14, W - w - 14),
          b = y + dy + (k ? 0 : Math.sign(dy) * lift);
        if (b < 24 || b > H - 12) return null;
        const x0 = a - w - 7,
          x1 = a + w + 7,
          y0 = b - 15,
          y1 = b + 7;
        if (x0 < W / 2 + 24 * u && x1 > W / 2 - 24 * u && y0 < H / 2 + 15 * u && y1 > H / 2 - 15 * u) return null;
        for (const z of this.areas) if (x0 < z.x + z.w && x1 > z.x && y0 < z.y + z.h && y1 > z.y) return null;
        for (const q of this.lab) if (Math.abs(q[0] - a) < q[2] + w + 6 && Math.abs(q[1] - b) < 18) return null;
        if (free) for (let q = 0; q < this.hit.length; q += 4) if (x0 < this.hit[q + 1] && x1 > this.hit[q] && y0 < this.hit[q + 3] && y1 > this.hit[q + 2]) return null;
        return [a, b, w];
      };
    let i = 0,
      p = null;
    // near its mark and clear of the others. When it is too crowded for that, over another mark but never over text
    while (i < 16 && !(p = at(i, true))) i++;
    if (!p) for (i = 0; i < SLOTS.length && !(p = at(i)); ) i++;
    const h = (this.held[key] ||= { i: 0, t: 0 });
    if (p && h.i !== i) {
      const old = at(h.i);
      if (old && (h.t += this.dt) < 0.6) p = old;
      else h.i = i;
    } else h.t = 0;
    if (h.i === i) h.t = 0;
    if (p) this.lab.push(p);
    return p;
  }
  // ---- the marks ----
  // nothing is drawn in the sight from here to restore()
  free(g, W, H, u) {
    g.beginPath();
    g.rect(0, 0, W, H);
    g.rect(W / 2 - 25 * u, H / 2 - 16 * u, 50 * u, 32 * u);
    g.clip('evenodd');
  }
  // The path is on g: a dark edge under it, and then the thin line itself.
  ink(g, col, w = this.line) {
    g.lineWidth = w + 2.8;
    g.strokeStyle = EDGE;
    g.stroke();
    g.lineWidth = w;
    g.strokeStyle = col;
    g.stroke();
  }
  // Four corners. turn 0: of a square standing on its point (an enemy), 1: of an upright one (a gap). arm: how much of each side is
  // there, 0.5 is all of it.
  corners(g, x, y, s, arm, turn) {
    g.beginPath();
    let X = turn ? s : 0,
      Y = s;
    for (let i = 0; i < 4; i++) {
      g.moveTo(x + X + (Y - X) * arm, y + Y - (X + Y) * arm);
      g.lineTo(x + X, y + Y);
      g.lineTo(x + X - (X + Y) * arm, y + Y + (X - Y) * arm);
      const a = X;
      X = -Y;
      Y = a;
    }
  }
  diamond(g, x, y, s) {
    g.beginPath();
    g.moveTo(x, y - s);
    g.lineTo(x + s, y);
    g.lineTo(x, y + s);
    g.lineTo(x - s, y);
    g.closePath();
  }
  // How hard it is to see what stands at x, y, z from here: under a roof it is dark, and dust and smoke may lie in the way. The marks of
  // what is near fade to 60 % in clear light and hardly at all here.
  veiled(x, y, z) {
    const G = this.G,
      c = G.cam.position;
    return G.world.covered(x, y, z) || G.world.covered(c.x, c.y, c.z) ? 1 : clamp(G.fx.thick(c.x, c.y, c.z, x, y, z) * 1.4, 0, 1);
  }
  // One mark with its middle at x, y. stem: a pin stands this far over the point.
  // near: 1 when he is so close that the lines of an enemy who is the mission shorten to their corners, in both colours.
  sign(g, kind, x, y, s, stem = 0, w = this.line, near = 0) {
    g.lineJoin = 'miter';
    g.lineCap = 'butt';
    if (kind === 'place') {
      const h = stem ? y - stem : y + s * 0.75,
        t = h - s * 1.5;
      g.beginPath();
      if (stem) g.moveTo(x, y), g.lineTo(x, h);
      g.moveTo(x, h);
      g.lineTo(x + s, t);
      g.lineTo(x - s, t);
      g.closePath();
      this.ink(g, C.goal, w);
    } else if (kind === 'goal') {
      const arm = 0.5 - 0.38 * near;
      if (near) this.corners(g, x, y, s * (0.8 + 0.2 * near), arm, 0);
      else this.diamond(g, x, y, s * 0.8);
      this.ink(g, RED, w * 1.15);
      if (near) this.corners(g, x, y, s, arm, 1);
      else {
        g.beginPath();
        g.rect(x - s, y - s, 2 * s, 2 * s);
      }
      this.ink(g, C.goal, w);
    } else if (kind === 'own') {
      g.beginPath();
      g.arc(x, y, s * 0.8, 0, 7);
      this.ink(g, C.own, w * 1.2);
    } else {
      this.corners(g, x, y, s, kind === 'gap' ? 0.25 : 0.32, kind === 'gap');
      this.ink(g, col(kind), w);
    }
  }
  // out of the picture: a small point outside the mark says which way
  tip(g, x, y, a, r, kind) {
    const c = Math.cos(a),
      s = Math.sin(a),
      h = r * 0.34;
    g.beginPath();
    g.moveTo(x + c * (r + h * 1.5), y + s * (r + h * 1.5));
    g.lineTo(x + c * r - s * h, y + s * r + c * h);
    g.lineTo(x + c * r + s * h, y + s * r - c * h);
    g.closePath();
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.strokeStyle = EDGE;
    g.stroke();
    g.fillStyle = kind === 'goal' ? C.goal : col(kind);
    g.fill();
  }
  // Has he a mark of his own already, or is he the crew of something that has?
  own(m, targets, map) {
    for (const t of targets) if ((map || !t.map) && t.u && !t.own && kindOf(t) === 'goal' && (t.u === m || (t.u.d && Math.hypot(t.u.x - m.x, t.u.z - m.z) < 3))) return true;
    return false;
  }
  // how clear a mark still is: full for a second and a half, then it goes
  age(t) {
    return t < 1.6 ? 1 : Math.max(0, 1 - (t - 1.6) / (FADE - 1.6));
  }
  // Where the pulse saw them. The frame closes in on the place in a fifth of a second and stands still. Then its lines shorten and it
  // fades. Those who stand so close that the frames would cover each other share one, with their number.
  pings(g, W, H, targets, F, u) {
    const L = this.G.uav.pings,
      U = this.used,
      N = this.many,
      p = this.P[0];
    let n = 0;
    this.stamp = (this.stamp || 0) + 1;
    for (let pass = 0; pass < 3; pass++) // first who shares with whom, then the drawing: the number must be known. Corridors last
      for (let i = 0, k = 0; i < L.length; i++) {
        const e = L[i];
        if (this.own(e.m, targets)) continue;
        if (e.room) {
          if (pass === (e.room.k === 'corr' ? 2 : 1) && e.room.stamp !== this.stamp) (e.room.stamp = this.stamp), this.room(g, W, H, e);
          continue;
        }
        if (pass > 1 || (pass && e.at !== k)) continue;
        if (!pass) {
          e.at = -1;
          if (n >= MOST) continue;
          this.proj(e.x, e.y + (e.v ? e.m.d.size[1] * 0.55 : 0.9), e.z, p);
          const x = p.x * W,
            y = p.y * H;
          if (p.d > 320 || x < 16 || x > W - 16 || y < 16 || y > H - 16) continue;
          const near = clamp(2.2 - Math.hypot(x - W / 2, y - H / 2) / (12 * u), 0, 1), // in the sight: the frame stands round it
            by = e.weak ? 0 : smooth(16, 10, p.d),
            s = Math.max(clamp(((e.weak ? 9 : e.v ? 3.2 : 1.7) * F) / p.d, 8.5 * u, (44 + 66 * by) * u), near * 40 * u);
          if (by) this.want = Math.max(this.want, this.veiled(e.x, e.y + 0.9, e.z));
          if (this.busy(x, y, W, H, s * 0.7)) continue;
          let j = 0;
          while (j < n && Math.hypot(U[j * 3] - x, U[j * 3 + 1] - y) > (U[j * 3 + 2] + s) * 0.62) j++;
          if (j < n) {
            N[j]++;
            continue;
          }
          U[n * 3] = x;
          U[n * 3 + 1] = y;
          U[n * 3 + 2] = s;
          N[n] = 1;
          this.by[n] = by;
          e.at = n++;
          continue;
        }
        const x = U[k * 3],
          y = U[k * 3 + 1],
          t = Math.min(1, e.t / 0.2),
          a = this.age(e.t),
          by = this.by[k];
        g.globalAlpha = a * (0.35 + 0.65 * t) * lerp(1, lerp(0.6, 0.95, this.hid), by);
        g.lineJoin = 'miter';
        g.lineCap = 'butt';
        this.corners(g, x, y, U[k * 3 + 2] * (N[k] > 1 ? 1.15 : 1) * (1 + 1.5 * (1 - t) ** 3), e.weak ? 0.14 : (0.2 + 0.2 * a) * (1 - 0.6 * by), 0);
        this.ink(g, RED, this.line * (e.t > 0.2 && e.t < 0.34 ? 1.7 : 1.1) * (1 - 0.4 * by)); // one short beat when it has him
        if (N[k] > 1) {
          // to the right of the frame, or to the left when something is there: the sight, text or another number
          const out = U[k * 3 + 2] * 1.15 + 8,
            open = (r) =>
              !(Math.abs(r - W / 2) < 25 * u + 9 && Math.abs(y - H / 2) < 16 * u + 9) && !this.busy(r, y, W, H, 8) && r > 14 && r < W - 14 && !this.lab.some((q) => Math.abs(q[0] - r) < q[2] + 8 && Math.abs(q[1] - y - 4) < 16),
            r = open(x + out) ? x + out : x - out;
          if (open(r)) {
            this.lab.push([r, y + 4, 6]); // names stay clear of it
            g.font = COUNT;
            g.textAlign = 'center';
            g.lineJoin = 'round';
            g.lineWidth = 3;
            g.strokeStyle = EDGE;
            g.strokeText(N[k], r, y + 4);
            g.fillStyle = RED;
            g.fillText(N[k], r, y + 4);
          }
        }
        k++;
      }
    g.globalAlpha = 1;
  }
  // Inside a building only the room is known: its windows and doors on this side are outlined, and filled as faintly as it can be seen.
  room(g, W, H, e) {
    const b = e.b,
      r = e.room,
      c = this.G.cam.position,
      dx = c.x - b.x,
      dz = c.z - b.z,
      cx = dx * b.c - dz * b.s,
      cz = dx * b.s + dz * b.c;
    if (Math.hypot(dx, dz) > 150) return;
    g.globalAlpha = this.age(e.t);
    const k = 1 + 0.35 * (1 - Math.min(1, e.t / 0.2)) ** 2;
    let n = 0;
    if (r.k !== 'corr') {
      // one frame for a room: round all its windows in the wall he looks most straight at. face: 1 along x, 2 along z
      let best = 0,
        wall = 0,
        face = 0,
        a0 = 0,
        a1 = 0,
        y0 = 0,
        y1 = 0;
      for (const o of r.ops) {
        const along = o[4] ? 1 : 2,
          on = o[4] ? o[2] : o[0],
          A = o[4] ? r.z0 : r.x0,
          B = o[4] ? r.z1 : r.x1;
        if (Math.min(Math.abs(on - A), Math.abs(on - B)) > 0.5) continue;
        // the light comes in along o[3], o[4], so he looks in from the other way
        const X = o[0] - cx,
          Z = o[2] - cz,
          see = (X * o[3] + Z * o[4]) / Math.hypot(X, o[1] - (c.y - b.y), Z);
        if (see < 0.08 || (face && (face !== along || Math.abs(on - wall) > 0.5) && see <= best)) continue;
        const gone = b.dmg(o[0], o[1], o[2]) < 0.1, // the wall is gone here: the whole side of the room is the opening
          h = gone ? b.fh - 0.4 : Math.min(1.85, Math.sqrt(o[5] * 0.92)),
          w = o[5] / h / 2,
          m = o[4] ? o[0] : o[2],
          p0 = gone ? (o[4] ? r.x0 : r.z0) + 0.15 : m - w,
          p1 = gone ? (o[4] ? r.x1 : r.z1) - 0.15 : m + w,
          q = gone ? r.y + b.fh / 2 - 0.1 : o[1],
          same = face === along && Math.abs(on - wall) <= 0.5;
        a0 = same ? Math.min(a0, p0) : p0;
        a1 = same ? Math.max(a1, p1) : p1;
        y0 = same ? Math.min(y0, q - h / 2) : q - h / 2;
        y1 = same ? Math.max(y1, q + h / 2) : q + h / 2;
        best = Math.max(best, see);
        face = along;
        wall = on;
      }
      if (face) {
        const m = (a0 + a1) / 2;
        this.pane(g, W, H, b, face === 1 ? m : wall, (y0 + y1) / 2, face === 1 ? wall : m, face === 1, a1 - a0, y1 - y0, k);
        return void (g.globalAlpha = 1);
      }
    }
    // Nothing of it faces this way: its doors to the corridor. And a corridor is shown by its open ends, or from the side by corners.
    const f = b.rf[r.f];
    for (const q of f) {
      if (q.k !== 'corr') continue;
      for (const o of q.ops) {
        if (q === r ? !o[3] : !o[4] || o[0] < r.x0 || o[0] > r.x1 || Math.min(Math.abs(o[2] - r.z0), Math.abs(o[2] - r.z1)) > 0.5) continue;
        if (q === r && (o[0] - cx) * o[3] < Math.abs(o[2] - cz) * 0.35) continue; // the end is only an opening from near enough in front of it
        if (n && q !== r) continue; // one door is enough
        this.pane(g, W, H, b, o[0], r.y + 1.2, o[2], o[4], 1.5, 2.3, k);
        n++;
      }
    }
    if (!n && r.k === 'corr') {
      // it runs through the whole house, so only the stretch outside the room he is at
      const x = (e.x - b.x) * b.c - (e.z - b.z) * b.s;
      for (const q of f)
        if (q.k !== 'corr' && x >= q.x0 && x <= q.x1) return this.pane(g, W, H, b, q.x, r.y + 1.3, cz > 0 ? r.z1 : r.z0, 1, q.x1 - q.x0 - 0.4, 2.3, 1, true), void (g.globalAlpha = 1);
    }
    g.globalAlpha = 1;
  }
  // An upright rectangle in the wall of a building, w by h, along x when it faces z. bare: only its corners.
  pane(g, W, H, b, x, y, z, nz, w, h, k, bare) {
    const Q = this.P;
    for (let i = 0; i < 4; i++) {
      const a = ((i === 1 || i === 2 ? 1 : -1) * w * k) / 2,
        X = x + (nz ? a : 0),
        Z = z + (nz ? 0 : a);
      this.proj(b.x + X * b.c + Z * b.s, b.y + y + ((i > 1 ? 1 : -1) * h * k) / 2, b.z - X * b.s + Z * b.c, Q[i]);
      if (Q[i].x < -0.3 || Q[i].x > 1.3 || Q[i].y < -0.3 || Q[i].y > 1.3) return; // he is in it, or beside it
    }
    if (this.busy(((Q[0].x + Q[2].x) / 2) * W, ((Q[0].y + Q[2].y) / 2) * H, W, H, 6)) return;
    // Two rooms behind each other: only the first one drawn, the map has both. Everything in hit is a frame of a room here
    const x0 = Math.min(Q[0].x, Q[1].x, Q[2].x, Q[3].x) * W,
      x1 = Math.max(Q[0].x, Q[1].x, Q[2].x, Q[3].x) * W,
      y0 = Math.min(Q[0].y, Q[1].y, Q[2].y, Q[3].y) * H,
      y1 = Math.max(Q[0].y, Q[1].y, Q[2].y, Q[3].y) * H,
      L = this.hit;
    for (let i = 0; i < L.length; i += 4) if (x0 < L[i + 1] - 3 && x1 > L[i] + 3 && y0 < L[i + 3] - 3 && y1 > L[i + 2] + 3) return;
    L.push(x0, x1, y0, y1);
    g.beginPath();
    if (bare)
      for (let i = 0; i < 4; i++) {
        const o = Q[(i + 1) % 4],
          l = Q[(i + 3) % 4],
          m = i % 2 ? 0.3 : 0.04, // along to the next corner, and back to the last one
          m2 = i % 2 ? 0.04 : 0.3;
        g.moveTo((Q[i].x + (o.x - Q[i].x) * m) * W, (Q[i].y + (o.y - Q[i].y) * m) * H);
        g.lineTo(Q[i].x * W, Q[i].y * H);
        g.lineTo((Q[i].x + (l.x - Q[i].x) * m2) * W, (Q[i].y + (l.y - Q[i].y) * m2) * H);
      }
    else {
      g.moveTo(Q[0].x * W, Q[0].y * H);
      for (let i = 1; i < 4; i++) g.lineTo(Q[i].x * W, Q[i].y * H);
      g.closePath();
      g.fillStyle = HAZE;
      g.fill();
    }
    g.lineJoin = 'miter';
    this.ink(g, RED);
    if (bare) return;
    // the enemy's own shape, small, over it
    const s = clamp(Math.hypot((Q[1].x - Q[0].x) * W, (Q[1].y - Q[0].y) * H) * 0.12, 3, 6);
    this.diamond(g, ((Q[2].x + Q[3].x) / 2) * W, ((Q[2].y + Q[3].y) / 2) * H, s);
    g.lineWidth = 2;
    g.strokeStyle = EDGE;
    g.stroke();
    g.fillStyle = RED;
    g.fill();
  }
  map(targets) {
    const G = this.G,
      c = this.m,
      g = c.getContext('2d'),
      n = c.width,
      h = n / 2,
      q = G.q,
      f = q.rotate(0, 0, -1, []),
      a = Math.atan2(f[0], -f[2]),
      R = 330,
      k = h / R,
      ca = Math.cos(-a),
      sa = Math.sin(-a),
      P = (x, z) => {
        const dx = (x - q.p[0]) * k,
          dz = (z - q.p[2]) * k;
        return [h + dx * ca - dz * sa, h + dx * sa + dz * ca];
      };
    g.save();
    g.clearRect(0, 0, n, n);
    g.beginPath();
    g.arc(h, h, h - 2, 0, 7);
    g.clip();
    g.fillStyle = 'rgba(20,20,20,.82)';
    g.fillRect(0, 0, n, n);
    g.fillStyle = 'rgba(130,130,130,.3)';
    const bare = G.m.away; // a mission on its own land: nothing of this map is there
    for (const w of bare ? [] : WOODS) {
      const p = P(w.x, w.z);
      g.beginPath();
      g.arc(p[0], p[1], w.r * k, 0, 7);
      g.fill();
    }
    const line = (pts, col, w) => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      pts.forEach((p, i) => {
        const s = P(p[0], p[1]);
        i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]);
      });
      g.stroke();
    };
    const road = this.road || (this.road = Array.from({ length: 60 }, (_, i) => [roadX(-HALF + i * 40), -HALF + i * 40]));
    if (!bare) line(road, 'rgba(180,180,180,.5)', 3);
    const live = G.m.lines && G.m.lines(G); // a front that moves
    if (!bare) {
      line(live ? live.enemy : G.world.enemyLine, RED, 5);
      line(live ? live.own : G.world.ownLine, C.own, 5);
    }
    if (G.m.nodes)
      for (const [x, z, own] of G.m.nodes(G)) {
        const s = P(x, z);
        g.fillStyle = own ? C.own : RED;
        g.strokeStyle = 'rgba(0,0,0,.7)';
        g.lineWidth = 3;
        g.beginPath();
        own ? g.rect(s[0] - 7, s[1] - 7, 14, 14) : g.arc(s[0], s[1], 8, 0, 7);
        g.stroke();
        g.fill();
      }
    G.jams.reach(g, P, k, targets);
    G.jams.map(g, P, k, -a);
    const b = P(G.base.x, G.base.z);
    g.fillStyle = C.own;
    g.fillRect(b[0] - 5, b[1] - 5, 10, 10);
    // the pulse: the same ring as in the picture, with a short wake
    const u = G.uav,
      up = P(u.model.position.x, u.model.position.z);
    if (u.r > 0) {
      const o = P(u.ox, u.oz),
        r = u.r * k,
        gr = g.createRadialGradient(o[0], o[1], Math.max(0, r - 46), o[0], o[1], r);
      gr.addColorStop(0, 'rgba(205,220,245,0)');
      gr.addColorStop(1, 'rgba(205,220,245,.26)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(o[0], o[1], r, 0, 7);
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = C.snow;
      g.stroke();
    }
    for (const e of u.pings) {
      if (this.own(e.m, targets, true)) continue;
      const p = e.room ? P(e.b.x + e.room.x * e.b.c + e.room.z * e.b.s, e.b.z - e.room.x * e.b.s + e.room.z * e.b.c) : P(e.x, e.z),
        s = e.v || e.weak ? 11 : 8;
      if (Math.hypot(p[0] - h, p[1] - h) > h - 8) continue;
      g.globalAlpha = this.age(e.t);
      this.diamond(g, p[0], p[1], s * (1 + 1.6 * (1 - Math.min(1, e.t / 0.25)) ** 2));
      if (e.room || e.weak) this.ink(g, RED, 2.5); // hollow: only roughly here
      else {
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(0,0,0,.6)';
        g.stroke();
        g.fillStyle = RED;
        g.fill();
      }
    }
    g.globalAlpha = 1;
    if (u.model.visible) {
      g.save(); // the search drone itself
      g.translate(up[0], up[1]);
      g.rotate(u.a + Math.PI - a);
      g.fillStyle = 'rgba(0,0,0,.6)';
      g.fillRect(-15, -5, 30, 8);
      g.fillStyle = C.own;
      g.fillRect(-13, -3, 26, 4);
      g.fillRect(-2, -8, 4, 20);
      g.fillRect(-6, 9, 12, 3);
      g.restore();
    }
    for (const t of targets) {
      const kind = kindOf(t);
      if (kind === 'foe') continue;
      const p = P(t.x, t.z),
        dx = p[0] - h,
        dy = p[1] - h,
        l = Math.hypot(dx, dy),
        m = h - 16;
      if (l > m && !t.main) continue;
      const s = l > m ? m / l : 1;
      if (t.r && t.r * k > 14) {
        g.beginPath();
        g.arc(p[0], p[1], t.r * k, 0, 7);
        g.lineWidth = 2;
        g.strokeStyle = kind === 'own' ? C.own : C.goal;
        g.stroke();
      }
      this.sign(g, kind, h + dx * s, h + dy * s, t.main ? 11 : 8, 0, 3);
    }
    g.fillStyle = C.snow;
    g.beginPath();
    g.moveTo(h, h - 11);
    g.lineTo(h + 8, h + 9);
    g.lineTo(h, h + 4);
    g.lineTo(h - 8, h + 9);
    g.closePath();
    g.fill();
    g.restore();
  }
}
// Map on the briefing page: the painted ground from above, with both lines, the start and the target.
export function briefMap(c, W, b) {
  const g = c.getContext('2d'),
    n = 2048 / S,
    [x0, z0, w] = b.view,
    h = (w * c.height) / c.width,
    k = c.width / w,
    X = (x) => (x - x0) * k,
    Z = (z) => (z - z0) * k;
  g.filter = 'brightness(1.5) saturate(.7)';
  g.drawImage(W.gcanvas, (x0 + HALF) * n, (z0 + HALF) * n, w * n, h * n, 0, 0, c.width, c.height);
  g.filter = 'none';
  g.fillStyle = 'rgba(20,20,20,.12)';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(40,52,34,.55)';
  for (const q of WOODS) {
    g.beginPath();
    g.arc(X(q.x), Z(q.z), q.r * k, 0, 7);
    g.fill();
  }
  g.lineJoin = 'round';
  const line = (p, col) => {
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))));
    g.lineWidth = 9;
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.stroke();
    g.lineWidth = 5;
    g.strokeStyle = col;
    g.stroke();
  };
  if (b.draw) {
    b.draw(g, X, Z, k); // the mission draws its own lines
    g.setLineDash([]);
  } else {
    line(W.enemyLine, RED);
    line(W.ownLine, C.own);
  }
  const txt = (s, x, y, col) => {
    g.font = `700 19px ${FONT.body}`;
    g.textAlign = 'center';
    const m = g.measureText(s).width / 2 + 8;
    x = clamp(x, m, c.width - m);
    y = clamp(y, 24, c.height - 10);
    g.lineWidth = 5;
    g.strokeStyle = EDGE;
    g.strokeText(s, x, y);
    g.fillStyle = col;
    g.fillText(s, x, y);
  };
  jamBrief(g, W, b.jams, X, Z, k);
  if (!b.start) return;
  const s = [X(b.start.x), Z(b.start.z)];
  for (const t of b.marks) {
    const e = [X(t.x), Z(t.z)],
      l = Math.hypot(e[0] - s[0], e[1] - s[1]),
      ux = (e[0] - s[0]) / l,
      uy = (e[1] - s[1]) / l,
      r = (t.r || 0) * k;
    g.setLineDash([10, 9]);
    g.lineWidth = 3;
    g.strokeStyle = C.snow;
    g.beginPath();
    g.moveTo(s[0] + ux * 16, s[1] + uy * 16);
    g.lineTo(e[0] - ux * (r + 14), e[1] - uy * (r + 14));
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.arc(e[0], e[1], Math.max(9, r), 0, 7);
    g.lineWidth = 4;
    g.strokeStyle = t.own ? C.own : C.goal;
    g.stroke();
    txt(t.label, e[0], e[1] - Math.max(9, r) - 10, C.snow);
  }
  g.fillStyle = C.own;
  g.fillRect(s[0] - 9, s[1] - 9, 18, 18);
  txt('Start', s[0], s[1] + (s[1] + 42 > c.height ? -16 : 32), C.snow);
  if (b.draw) return;
  const el = W.enemyLine[3],
    ol = W.ownLine[3];
  // names of the lines, when they are inside this map
  if (el[1] > z0) txt('Enemy line', X(Math.max(el[0], x0 + w * 0.16)), Z(el[1]) - 14, RED);
  if (ol[1] > z0) txt('Our line', X(Math.max(ol[0], x0 + w * 0.13)), Z(ol[1]) - 14, C.own);
}
