// Short clips from the observer drone: where the next thing is, and the way to it. One small entry each, kept with the mission.
//   def.clips = { beat: entry, beat: (S) => entry }   shown by itself the first time a part begins, never when it is flown again and not
//     when somebody comes back to it from the menu. If the drone is gone just then it waits for the next one.
//   S.show(entry)                                      in the middle of a part
// Full screen: the mission, its clock and the drone stand still. Afterwards it is the pilot's picture for LEAD seconds before anything
// moves, so that the hands are ready. In the corner: nothing stops. It uses the small picture that shows a strike (cutin.js), and like
// that one it is left out in fog.
// An entry. Places are [x, y, z] in the world, or in the frame h of a building: h.w(x, y, z) gives the place in the world, h.yaw its turn.
//   len      seconds. 5 to 8 for the start of a mission, 3 to 4 for a part
//   title    what the camera looks at, in its frame
//   corner   1: small, in the corner, and nothing stops
//   keys     the camera: [[seconds, place, what it looks at, half the diagonal of the view], ...], or
//            ease: 1: it comes to rest at each of them, for a camera that turns from one thing to another
//   circle   { at, r, up, from, to, fov }: round a place, r metres away and up over it, from one bearing to another in degrees
//   open     the target: { x, y, z, w, h, side } a frame of w by h metres. side: it lies along z. t: when, in seconds. each: a list of
//            such places that are framed instead, when it is one of several. in: another frame than h
//   way      the way in: points, drawn from way.at to way.to seconds. you: 1, it begins at the drone, which gets a name
//   then     the same for what comes later, only hinted at
//   frames   [{ x, y, z, w, h, side, t, col }] more openings
//   tags     [{ at, text, t, col, to: [pixels across, down] }] to: the text stands there, with a line to the place. col: a name in HUE
//   say      line ids, if the part itself says nothing that fits
//   spots    [{ at | u, r, t, col, text, ink, to }] square brackets round something r metres big. u: a vehicle, followed. col: whose it is,
//            'goal' for what the mission is about. ink: another colour for the words
//   area     { at, r, t, text, to } somewhere in here: a ring on the ground
//   hide     [vehicle, man or { o: mesh }] what must not be given away is left out of the picture, until a cue calls clip.bare()
//   live     1: what it looks at moves: the frame h (see pin), or keys, which may be a function then
//   moves    1: `see` drives something while the mission stands still, and puts it back in end()
//   cues     [[seconds, (S) => ...]] what happens on the way
//   look     'day', 'grey' or 'heat' (people are white, the rest is grey)
//   see      (G) => something that changes the scene for as long as it lasts: set(k) from 0 to 1 and back, and end(). To see through a
//     building: (G) => new Glass(G, h, ...), see xray.js. Full screen only. step(dt, t) and look(u) if it has them: a flash of lightning
// An entry that is a function may answer false: not yet, ask again in the next step.
//   fades    [in from, in to, out from, out to] seconds for that
// Skipped with Enter or a button on the radio, or a flick on a stick. Before the flight any key will do.
import * as T from 'three';
import { clamp } from '../util.js';
import { C, FONT } from '../brand.js';
import { CALM } from '../strike.js';
// The colours, by meaning: the ones from brand.js (MARKS), read when they are drawn. There is no second set here.
export const HUE = {
  get goal() {
    return C.goal;
  },
  get own() {
    return C.own;
  },
  foe: C.foe,
  text: C.osd,
};
const EDGE = 'rgba(10,9,14,.85)',
  OTHER = /^(Escape|Key[CFILMPTV]|Digit|Numpad\d|Page|Shift|Control|Alt|Meta|Tab|CapsLock|F\d)/, // these do something else, as in strike.js
  LEAD = 0.9,
  LOW = 0.76, // of the height of the picture: no words further down
  MIN = 0.4; // nothing skips it before this, or the button that started the mission would
export const step = (a, b, t) => ((t = clamp((t - a) / (b - a || 1e-6), 0, 1)), t * t * (3 - 2 * t)),
  mix = (a, b, k) => a + (b - a) * k,
  dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// the frame of a vehicle: x to its left, y up, z the way it drives
export const pin = (v) => ({
  w: (x, y, z) => [v.x + Math.cos(v.yaw) * x + Math.sin(v.yaw) * z, v.y + y, v.z - Math.sin(v.yaw) * x + Math.cos(v.yaw) * z],
  get yaw() {
    return v.yaw;
  },
});
const WORLD = { w: (x, y, z) => [x, y, z], yaw: 0 };
// ---- drawing on the picture ----
export class Ink {
  // cam, r: another camera, whose picture is in the rectangle r of the page
  constructor(G, cam, r) {
    this.G = G;
    this.W = innerWidth;
    this.H = innerHeight;
    this.u = this.H / 500;
    this.cam = cam;
    this.r = r;
    this.g = G.nav.c.getContext('2d');
    G.nav.iq = (G.nav.iq || new T.Quaternion()).copy(G.cam.quaternion).invert();
  }
  // [x, y, how far ahead it is (1 straight ahead, under 0 behind), metres]
  px(p) {
    if (this.cam) {
      const r = this.r,
        v = V.set(...p),
        d = v.distanceTo(this.cam.position),
        a = v.clone().applyMatrix4(this.cam.matrixWorldInverse).z / -d;
      v.project(this.cam);
      return [r.x + (v.x * 0.5 + 0.5) * r.w, r.y + (0.5 - v.y * 0.5) * r.h, a, d];
    }
    return this.G.gaps.px(...p);
  }
  // pts: places in the world, close together. dash: pixels on and off
  line(pts, col, w, al = 1, dash = null, off = 0) {
    const g = this.g,
      l = pts.map((p) => this.px(p));
    g.save();
    g.lineJoin = g.lineCap = 'round';
    if (dash) (g.lineCap = 'butt'), g.setLineDash(dash.map((v) => v * this.u)), (g.lineDashOffset = off);
    for (const [e, c, a] of [
      [w + 2.2, EDGE, al * 0.7],
      [w, col, al],
    ]) {
      g.globalAlpha = a;
      g.lineWidth = e * this.u;
      g.strokeStyle = c;
      g.beginPath();
      let on = false;
      for (const q of l) {
        if (q[2] < 0.06) on = false;
        else on ? g.lineTo(q[0], q[1]) : (g.moveTo(q[0], q[1]), (on = true));
      }
      g.stroke();
    }
    g.restore();
    return l;
  }
  // the head of an arrow from a to b, both on the picture
  head(a, b, col, r, al = 1) {
    const g = this.g,
      t = Math.atan2(b[1] - a[1], b[0] - a[0]);
    g.save();
    g.globalAlpha = al;
    g.translate(b[0], b[1]);
    g.rotate(t);
    g.beginPath();
    g.moveTo(r * 1.1, 0);
    g.lineTo(-r * 0.7, -r * 0.8);
    g.lineTo(-r * 0.7, r * 0.8);
    g.closePath();
    g.lineJoin = 'round';
    g.lineWidth = 2.4 * this.u;
    g.strokeStyle = EDGE;
    g.stroke();
    g.fillStyle = col;
    g.fill();
    g.restore();
  }
  text(s, x, y, col, z, align = 'center', al = 1) {
    const g = this.g;
    g.save();
    g.globalAlpha = al;
    g.font = `700 ${z * this.u}px ${FONT.osd}`;
    g.textAlign = align;
    g.lineJoin = 'round';
    g.lineWidth = 0.26 * z * this.u;
    g.strokeStyle = EDGE;
    g.strokeText(s, x, y);
    g.fillStyle = col;
    g.fillText(s, x, y);
    g.restore();
  }
}
const V = new T.Vector3();
// an opening as a closed line. grow: metres outside it
export const ring = (h, o, grow = 0) => {
  const a = o.w / 2 + grow,
    b = o.h / 2 + grow,
    l = [],
    c = [[-a, -b], [a, -b], [a, b], [-a, b], [-a, -b]];
  for (let i = 0; i < 4; i++)
    for (let k = 0; k < 6; k++) {
      const s = mix(c[i][0], c[i + 1][0], k / 6),
        y = o.y + mix(c[i][1], c[i + 1][1], k / 6);
      l.push(h.w(o.side ? o.x : o.x + s, y, o.side ? o.z + s : o.z));
    }
  l.push(l[0], l[1]);
  return l;
};
export const fill = (I, l, col, al) => {
  const g = I.g,
    q = l.map((p) => I.px(p));
  if (q.some((p) => p[2] < 0.06)) return;
  g.save();
  g.globalAlpha = al;
  g.fillStyle = col;
  g.beginPath();
  q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  g.fill();
  g.restore();
};
// points close together along a line, with how far along each one is
function trail(pts) {
  const l = [[...pts[0], 0]];
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i],
      d = dist(a, b),
      n = Math.max(1, Math.ceil(d / 0.7));
    for (let k = 1; k <= n; k++) l.push([...a.map((v, j) => mix(v, b[j], k / n)), s + (d * k) / n]);
    s += d;
  }
  return l;
}


export class Clip {
  constructor(S, o) {
    this.S = S;
    this.G = S.G;
    this.o = o;
    this.h = o.h || WORLD;
    this.len = o.len || 3.5;
    this.min = MIN;
    this.t = 0;
    this.k = 0;
    this.fov = 0.5;
    this.was = []; // how they stood
  }
  // At the first step, when it is known where the drone hangs
  open() {
    const { o, h, G } = this,
      q = G.q.p,
      f = G.ops.launch;
    this.on = true;
    this.air = !f.hold && !G.q.dead; // he has a drone in the air
    this.start = !(this.S.t > 0.2);
    if (o.see && !o.corner) {
      this.glass = o.see(G);
      if (this.start)
        // nobody has been told how to stand yet
        for (const { m, alive } of this.S.stage.actors) {
          this.was.push([m, m.pose, m.s]);
          m.pose = m.s = m.pose && m.pose !== 'idle' ? m.pose : alive && m.own && m.ph > 0.5 ? 'kneel' : 'aim';
        }
    }
    this.hid = (o.hide || []).filter(Boolean);
    for (const e of this.hid) if (e.o) e.o.visible = false;
    this.todo = (o.cues || []).slice();
    const pts = (o.way || []).map((p) => h.w(...p));
    if (o.you) pts.unshift([q[0], q[1], q[2]]);
    this.way = pts.length > 1 ? trail(pts) : null;
    this.later = o.then && trail(o.then.map((p) => h.w(...p)));
    this.aim();
  }
  // where the camera is to be
  aim() {
    const { o, h } = this;
    if (o.circle) {
      const { at, r, up, from, to, fov } = o.circle,
        a = h.w(...at),
        D = Math.PI / 180,
        n = 4;
      this.keys = [];
      for (let i = 0; i <= n; i++) {
        const b = (from + ((to - from) * i) / n) * D + h.yaw;
        this.keys.push([(this.len * i) / n, [a[0] + Math.sin(b) * r, a[1] + up, a[2] + Math.cos(b) * r], a, fov || 0.4]);
      }
    } else this.keys = (typeof o.keys === 'function' ? o.keys() : o.keys).map(([t, p, l, v]) => [t, h.w(...p), h.w(...l), v]);
  }
  // one step. dt: seconds in the world outside
  update(dt) {
    const G = this.G,
      o = this.o;
    if (!this.on) this.open();
    if (this.lead !== undefined) {
      this.pressed(); // nothing done now counts afterwards
      if ((this.lead -= dt) <= 0) this.end();
      return;
    }
    this.t += dt;
    const t = this.t;
    while (this.todo[0] && t >= this.todo[0][0]) this.todo.shift()[1](this.S, this);
    if (o.corner) {
      if (G.ops.cut.film !== this) return this.end(); // something was hit, and that is shown instead
    } else {
      G.units.soldiers.update(this.hid.length ? G.units.men.filter((m) => !this.hid.includes(m)) : G.units.men, dt, { active: false });
      const [a, b, c, d] = o.fades || [0.1, 0.6, this.len - 0.5, this.len - 0.05];
      this.k = step(a, b, t) * (1 - step(c, d, t));
      if (this.glass) this.glass.set(this.k), this.glass.step && this.glass.step(dt, t);
      if (o.look === 'heat') G.units.soldiers.plan(1, '#ffffff', '#ffffff', 3);
      else if (this.glass && this.glass.gone) G.units.soldiers.plan(this.k, HUE.foe, HUE.own, 0.75);
    }
    if (t > MIN && this.pressed()) (this.skipped = true), this.G.bus.emit('skip', { id: this.S.beat && this.S.beat.id }), this.over();
    else if (t >= this.len) this.over();
  }
  // The picture is over. He gets his own back, and a moment to find the sticks
  over() {
    if (this.o.corner || !this.air) return this.end();
    this.clean();
    this.lead = LEAD;
  }
  pressed() {
    const I = this.G.input,
      c = I.read(0),
      cal = I.cal || {},
      safe = ['arm', 'load'].map((k) => (cal[k] && cal[k].k === 'b' ? cal[k].i : -1)),
      b = I.hasRadio ? I.buttons : [],
      was = this.btn || b,
      n = I.count || 0,
      key = this.n !== undefined && n !== this.n && (this.start ? !OTHER.test(I.code || '') : /Enter$/.test(I.code || '')), // in the air his fingers are on the others
      full = !this.o.corner;
    let go = key || b.some((q, i) => q && !was[i] && !safe.includes(i)) || (full && c.reset && this.rs === false);
    this.btn = b.slice();
    this.n = n;
    this.rs = !!c.reset;
    this.mid ||= {};
    if (!c.keys && full && (this.start || this.t > 0.8))
      for (const k of ['r', 'p', 'y']) {
        const v = Math.abs(c[k] || 0);
        if (v < 0.35) this.mid[k] = true;
        else if (v > 0.75 && this.mid[k]) go = true;
      }
    if (full) I.edge = {}; // or Space would disarm the drone he is about to get
    return go;
  }
  // The camera now. Returns false when it is the pilot's turn again.
  shoot(c) {
    if (!this.on) this.open();
    if (this.lead !== undefined) return false;
    if (this.o.live) this.aim();
    const K = this.keys,
      t = Math.min(this.t, this.len);
    let i = 0;
    while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const a = K[i],
      b = K[i + 1] || a,
      d = b[0] - a[0] || 1,
      s = clamp((t - a[0]) / d, 0, 1),
      p = K[i - 1],
      n = K[i + 2],
      still = this.o.ease,
      // a smooth curve through the points
      cur = (f) => {
        const A = f(a),
          B = f(b),
          m0 = still ? 0 : p ? ((B - f(p)) / (b[0] - p[0])) * d : B - A,
          m1 = still ? 0 : n ? ((f(n) - A) / (n[0] - a[0])) * d : B - A,
          s2 = s * s,
          s3 = s2 * s;
        return (2 * s3 - 3 * s2 + 1) * A + (s3 - 2 * s2 + s) * m0 + (3 * s2 - 2 * s3) * B + (s3 - s2) * m1;
      },
      // it hangs in the wind, and the camera is never quite still
      w = CALM ? 0 : 1,
      at = [0, 1, 2].map((j) => cur((k) => k[1][j])),
      to = [0, 1, 2].map((j) => cur((k) => k[2][j])),
      far = dist(at, to) * 0.0022 * w;
    this.fov = cur((k) => k[3]);
    c.position.set(at[0] + Math.sin(t * 0.7) * 0.2 * w, at[1] + Math.sin(t * 1.1) * 0.12 * w, at[2]);
    c.lookAt(to[0] + (Math.sin(t * 2.3) + Math.sin(t * 5.1) * 0.4) * far, to[1] + (Math.sin(t * 1.9 + 1) + Math.sin(t * 6.3) * 0.3) * far, to[2]);
    return true;
  }
  // the same for the small picture
  lens(c) {
    this.shoot(c);
    // it is taken a few times a second, and what follows a vehicle is drawn where the vehicle is in it
    this.seen = new Map((this.o.spots || []).filter((m) => m.u).map((m) => [m, [m.u.x, m.u.y + (m.up ?? 1.2), m.u.z]]));
    c.fov = (2 * Math.atan(Math.tan(this.fov) / Math.hypot(1, c.aspect)) * 180) / Math.PI;
    c.updateProjectionMatrix();
  }
  // half the height of the view, as an angle
  up_() {
    return this.o.corner ? (this.G.ops.cut.cam.fov * Math.PI) / 360 : Math.atan(Math.tan(this.fov) / Math.hypot(1, innerWidth / innerHeight));
  }
  // the camera's own picture, before it is shown. u: post.js
  look(u) {
    if (this.lead !== undefined) return;
    if (this.glass && this.glass.look) this.glass.look(u);
    u.sat.value *= this.glass && this.glass.gone ? 0.75 : { grey: 0.15, heat: 0 }[this.o.look] ?? 0.6; // on a plan the two sides need their colours
  }
  draw() {
    if (!this.on) return;
    const { o, h, t, G } = this;
    if (this.lead !== undefined) return this.ready();
    let I;
    if (o.corner) {
      const c = G.ops.cut;
      if (c.film !== this || !c.on || G.obsOn || G.lost) return;
      I = new Ink(G, c.cam, c.rect(innerWidth, innerHeight));
      I.g.save();
      I.g.beginPath();
      I.g.rect(I.r.x, I.r.y, I.r.w, I.r.h);
      I.g.clip();
      I.u *= 0.72;
    } else I = new Ink(G);
    const end = this.glass && this.glass.gone ? 1 - step((o.fades || [0, 0, this.len - 0.5])[2] - 0.1, (o.fades || [0, 0, this.len - 0.5])[2] + 0.5, t) : 1,
      part = (l, a, b) => {
        const m = l[l.length - 1][3] * step(a, b, t);
        return l.filter((p) => p[3] <= m);
      },
      put = [];
    if (this.later && t > o.then.at) {
      const l = part(this.later, o.then.at, o.then.to);
      if (l.length > 1) {
        const q = I.line(l, HUE.goal, 2, 0.85 * end, [6, 5]);
        I.head(q[q.length - 2], q[q.length - 1], HUE.goal, 5 * I.u, 0.85 * end);
      }
    }
    if (o.open) {
      const a = o.open.t ?? (o.way && o.way.at) ?? 0.4,
        k = step(a, a + 0.4, t);
      if (k > 0) {
        for (const e of o.open.each || [o.open]) {
          const r = ring(o.open.in || h, e, 0.12 + (1 - k) * 2);
          fill(I, r, HUE.goal, 0.26 * k);
          I.line(r, HUE.goal, 2.4, k);
        }
      }
    }
    if (this.way) {
      const l = part(this.way, o.way.at, o.way.to);
      if (l.length > 1) {
        const q = I.line(l, HUE.goal, 2.8, 1),
          n = q.length;
        if (end > 0) I.head(q[n - 2], q[n - 1], HUE.goal, 7 * I.u, end);
        const d = q[0];
        if (o.you && d[2] > 0.1 && end > 0.01) {
          I.g.beginPath();
          I.g.arc(d[0], d[1], 5 * I.u, 0, 7);
          I.g.fillStyle = HUE.goal;
          I.g.globalAlpha = end;
          I.g.fill();
          I.g.globalAlpha = 1;
          put.push(['You', d[0], d[1] - 11 * I.u, HUE.goal, 13, 'center', end]);
        }
      }
    }
    for (const m of o.frames || []) I.line(ring(h, m, 0.1), HUE[m.col] || HUE.text, 1.8, step(m.t, m.t + 0.35, t) * end);
    const tags = (o.tags || []).slice(),
      list = (o.spots || []).slice();
    if (o.area) {
      const m = o.area,
        k = step(m.t || 0.4, (m.t || 0.4) + 0.5, t),
        [x, , z] = h.w(...m.at),
        r = m.r * (1.25 - 0.25 * k),
        l = [];
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2,
          px = x + Math.cos(a) * r,
          pz = z + Math.sin(a) * r;
        l.push([px, Math.max(G.world.height(px, pz), m.y ?? -1e9) + 0.5, pz]);
      }
      fill(I, l, HUE.goal, 0.16 * k * end);
      I.line(l, HUE.goal, 2.4, k * end, [9, 6], -t * 8);
      if (m.text) tags.push({ t: (m.t || 0.4) + 0.2, col: 'goal', to: [40, -60], ...m, at: m.at, px: null });
    }
    for (const m of list) {
      const at = (o.corner && this.seen && this.seen.get(m)) || (m.u ? [m.u.x, m.u.y + (m.up ?? 1.2), m.u.z] : h.w(...m.at)),
        q = I.px(at),
        k = step(m.t, m.t + 0.35, t) * end;
      if (k < 0.01 || q[2] < 0.1) continue;
      // so many pixels is a metre there
      const s = Math.max(9 * I.u, ((o.corner ? I.r.h : I.H) / 2 / Math.tan(this.up_())) * ((m.r || 3) / Math.max(1, q[3] * q[2]))) * (1.6 - 0.6 * k),
        g = I.g,
        c = s * 0.45;
      g.save();
      g.lineJoin = 'round';
      for (const [w, l] of [[4.6, EDGE], [2.4, HUE[m.col] || HUE.text]]) {
        g.globalAlpha = k * (l === EDGE ? 0.7 : 1);
        g.lineWidth = w * I.u;
        g.strokeStyle = l;
        g.beginPath();
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.moveTo(q[0] + a * (s - c), q[1] + b * s), g.lineTo(q[0] + a * s, q[1] + b * s), g.lineTo(q[0] + a * s, q[1] + b * (s - c));
        g.stroke();
      }
      g.restore();
      if (m.text) tags.push({ px: [q[0] + Math.sign((m.to || [0])[0]) * s, q[1] + Math.sign((m.to || [0, -1])[1]) * s, q[2]], text: m.text, t: m.t + 0.15, col: m.ink || m.col, to: m.to || [0, -14] });
    }
    for (const m of tags) {
      const al = step(m.t, m.t + 0.35, t) * end * (m.dim || 1);
      if (al < 0.01) continue;
      const q = m.px || I.px(h.w(...m.at)),
        col = HUE[m.col] || HUE.text;
      if (q[2] < 0.1 || (!o.corner && (q[0] < -30 || q[0] > I.W + 30 || q[1] < -30 || q[1] > I.H + 30))) continue;
      const [dx, dy] = (m.to || [0, 0]).map((v) => v * I.u),
        x = q[0] + dx,
        y = clamp(q[1] + dy, o.corner ? -1e4 : 66 * I.u, I.H * LOW); // over the place where the radio is written
      if (m.to && Math.hypot(...m.to) > 6) {
        const g = I.g;
        g.save();
        for (const [w, c] of [[3.4, EDGE], [1.4, col]]) {
          g.globalAlpha = al * 0.9;
          g.lineWidth = w * I.u;
          g.strokeStyle = c;
          g.beginPath();
          g.moveTo(q[0], q[1]);
          g.lineTo(x, y);
          g.stroke();
        }
        g.restore();
      }
      put.push([m.text, x + (m.align === 'left' ? 4 : m.align === 'right' ? -4 : 0) * I.u, y + (dy > 0 ? 12 : dy < 0 ? -4 : 4) * I.u, col, m.size || 13, m.align || 'center', al]);
    }
    // all of it inside the frame
    const box = o.corner ? I.r : { x: 24 * I.u, w: I.W - 48 * I.u };
    for (const p of put) {
      I.g.font = `700 ${p[4] * I.u}px ${FONT.osd}`;
      const w = I.g.measureText(p[0]).width,
        l = { left: 0, right: w }[p[5]] ?? w / 2;
      p[1] = clamp(p[1], box.x + l, Math.max(box.x + l, box.x + box.w - w + l));
      I.text(...p);
    }
    if (o.corner) I.g.restore();
    else this.face(I);
  }
  // what the observer's camera writes in its own picture
  face(I) {
    const { G, o } = this,
      { W, H, u, g } = I,
      c = G.cam.position,
      m = 17 * u,
      l = 26 * u;
    g.save();
    g.lineWidth = Math.max(1, 1.1 * u);
    g.strokeStyle = C.osd;
    g.globalAlpha = 0.3;
    g.strokeRect(m, m, W - 2 * m, H - 2 * m);
    g.globalAlpha = 0.9;
    g.lineWidth = Math.max(1.5, 2 * u);
    g.beginPath();
    for (const [x, y, a, b] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) g.moveTo(x + a * l, y), g.lineTo(x, y), g.lineTo(x, y + b * l);
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.moveTo(W / 2 + x * 5 * u, H / 2 + y * 5 * u), g.lineTo(W / 2 + x * 13 * u, H / 2 + y * 13 * u);
    g.stroke();
    g.restore();
    const x = m + 9 * u,
      y = m + 17 * u;
    I.text('OBSERVER DRONE', x, y, C.osd, 11, 'left');
    if (o.title) I.text(o.title.toUpperCase(), x, y + 15 * u, C.osd, 10, 'left', 0.85);
    I.text(`ALT ${Math.max(0, Math.round(c.y - G.world.height(c.x, c.z)))} m   ZOOM ${(1 / Math.tan(this.fov)).toFixed(1)}x`, W - x, y, C.osd, 10, 'right', 0.85);
    if (this.t > MIN) I.text(G.input.hasRadio ? 'ANY BUTTON: SKIP' : 'ENTER: SKIP', W - x, H - m - 9 * u, C.osd, 10, 'right', 0.85);
  }
  // his own picture again: a ring that closes, and then he flies
  ready() {
    const I = new Ink(this.G),
      { W, H, u, g } = I,
      k = clamp(this.lead / LEAD, 0, 1),
      r = (16 + 44 * k) * u;
    g.save();
    for (const [w, c] of [[5, EDGE], [2.4, C.osd]]) {
      g.lineWidth = w * u;
      g.strokeStyle = c;
      g.beginPath();
      g.arc(W / 2, H / 2, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      g.stroke();
    }
    g.restore();
  }
  // what was hidden is there again
  bare() {
    for (const e of this.hid || []) if (e.o) e.o.visible = true;
    this.hid = [];
  }
  // everything in the scene as it was
  clean() {
    const S = this.S;
    if (S.view === this) S.view = null;
    if (!this.o.corner) document.querySelector('#hud').classList.remove('cut'), (document.querySelector('#h-obs').hidden = true);
    this.bare();
    if (this.glass) this.glass.end();
    this.glass = null;
    if (!this.o.corner) this.G.units.soldiers.plan(0);
    for (const [m, p, s] of this.was) (m.pose = p), (m.s = s);
    this.was = [];
  }
  // Called when it is over, when it is skipped, and when the scene is taken down in the middle of it.
  end() {
    const S = this.S,
      G = this.G;
    if (S.film === this) S.film = null;
    if (S.side === this) S.side = null;
    if (this.o.corner) {
      if (G.ops.cut.film === this) G.ops.cut.stop();
      return;
    }
    this.clean();
    G.rcOld = null; // the sticks count from where they are now
    G.input.edge = {};
  }
}

// ---- who shows them ----
// Something is after him just now: a missile or a hunter. No second picture then
export const hunted = (G) => {
  const A = G.threats.air;
  return !!(A.m || A.lock || (A.h && !A.h.guards)); // guards: it stays with a plane and has not seen him
};
// The same for a mission that is not a story: The Front Line. Only what a clip needs of one
export class Reel {
  constructor(G) {
    this.G = G;
    this.t = 0;
    this.stage = { actors: [] };
    this.film = this.side = this.view = this.next = null;
  }
  // now, or a corner window as soon as nothing is after him, and not at all after some seconds
  show(o) {
    this.next = { o, t: 0 };
  }
  update(dt) {
    const G = this.G,
      n = this.next;
    this.t += dt;
    if (this.side) this.side.update(dt), this.side && hunted(G) && this.side.end();
    if (!n || G.lost || G.q.dead || G.ops.tv.busy) return;
    if ((n.t += dt) > 8) return void (this.next = null);
    if (n.o.corner && (hunted(G) || G.ops.cut.on || G.ops.launch.hold)) return;
    this.next = null;
    const f = new Clip(this, n.o);
    if (n.o.corner) (this.side = f), G.ops.cut.play(f);
    else (this.film = this.view = f), document.querySelector('#hud').classList.add('cut');
  }
  play(dt) {
    const G = this.G;
    this.film.update(dt);
    G.ops.radio.update(dt);
    G.ops.tv.update(dt);
    G.camera(dt);
    G.snd.drone(G.q, G.link, !G.obsOn && !G.q.dead);
  }
  shoot(c) {
    return !!this.film && !this.G.ops.tv.busy && this.film.shoot(c);
  }
  get diag() {
    return this.film ? this.film.fov : 0.8;
  }
  draw() {
    if (this.film) this.film.draw();
    else if (this.side) this.side.draw();
  }
  end() {
    if (this.film) this.film.end();
    if (this.side) this.side.end();
    this.next = null;
  }
}
