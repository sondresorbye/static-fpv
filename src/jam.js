// Everything about jammers that is not the radio link itself (signal.js): what the pilot sees and hears of one, its zone on both maps, who tells
// him about it, and where one can stand so that there is a way in. How to use one in a mission: "Jammers" in NOTES.md.
import * as T from 'three';
import { clamp, lerp } from './util.js';
import { JAM, jamEdge, jamPast } from './signal.js';
import { C, FONT } from './brand.js';
export { jamEdge, jamPast };
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches,
  TAU = Math.PI * 2,
  NB = 48, // the zone on the map is a disc of NB directions and NR distances
  NR = 11,
  LOW = 5, // metres over the ground: the maps show the zone for a drone that flies this low
  REACH = 'rgba(255,206,130,.17)'; // where their guns are, on the same map. Weaker than the zone, and yellow where that is pink

// ---- the picture: used by post.js ----
export const jamU = { jam: { value: new T.Vector4() } }; // how hard, side it comes from, the sweep's place, how much lines tear
export const JAMGL = `uniform vec4 jam;
float jh(vec2 p){ vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
// a band of interference that climbs slowly through the picture
float jband(vec2 u){ float e=(fract(u.y-jam.z)-.5)*4.6; return exp(-e*e); }
// lines that lose their hold: some alone, more of them inside the band
vec2 jamT(vec2 u,float fr){ if(jam.w<=0.) return u; float l=floor(u.y*262.),g=floor(u.y*262./7.); float a=step(1.-jam.w*(.10+.22*jband(u)),jh(vec2(l,fr))),b=step(1.-jam.w*.09,jh(vec2(g,floor(fr*.34)))); return vec2(u.x+(a*(jh(vec2(fr,l))-.5)*.16+b*(jh(vec2(g,floor(fr*.34)+3.))-.5)*.3)*jam.w,u.y); }
vec3 jamS(vec3 c,vec2 u,float fr){ if(jam.x<=0.) return c;
 float s=clamp(jam.x*(1.+.75*jam.y*(u.x*2.-1.)),0.,1.5), bd=jband(u), ln=floor(u.y*262.); vec2 g=vec2(floor(u.x*470.),ln);
 float n=jh(g+fr*vec2(13.,29.))*.62+jh(floor(g*vec2(.34,1.))+fr*vec2(7.,11.))*.38; n=clamp((n-.5)*1.5+.42,0.,1.);
 float l=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(l),clamp(s*1.35,0.,1.)); // colour goes first
 c+=(.035+.05*bd)*min(1.,s*1.6)*sin((u.x*150.+u.y*46.)*6.2832); // two transmitters at once: a fine slanted pattern
 float k=.05*min(1.,s*8.)+pow(s,2.8)*(.86+.3*bd); c=mix(c,vec3(n),min(.97,k)); // on top of what a weak link does by itself in post.js
 return c+step(1.-.10*s-.06*bd*s,jh(vec2(floor(u.x*26.+jh(vec2(ln,fr))*26.),ln+fr*5.)))*.3*s*s; }`;

// ---- the zone, as it looks from above ----
// Which parts of the disc a low drone is jammed in: hills and houses cut pieces out of it. Worked out one direction at a time.
class Zone {
  constructor(u) {
    this.u = u;
    this.a = new Uint8Array(NB * NR);
    this.i = 0;
    this.c = document.createElement('canvas');
    this.c.width = this.c.height = 256;
    this.ok = false;
  }
  ray(w, k) {
    const u = this.u,
      i = this.i,
      E = jamEdge(u, k),
      a = (i / NB) * TAU;
    for (let j = 0; j < NR; j++) {
      const r = ((j + 0.5) / NR) * E,
        x = u.x + Math.sin(a) * r,
        z = u.z + Math.cos(a) * r,
        at = r / (E * jamPast(w, u, x, w.base(x, z) + LOW, z));
      this.a[i * NR + j] = at < JAM.core ? 2 : at < 1 ? 1 : 0;
    }
    if ((this.i = (i + 1) % NB)) return;
    this.paint();
    this.ok = true;
  }
  all(w, k) {
    this.i = 0;
    for (let i = 0; i < NB; i++) this.ray(w, k);
    return this;
  }
  // hatched, and hatched both ways where the picture is gone. The dashed ring is the edge for somebody who flies high.
  paint() {
    const c = this.c,
      g = c.getContext('2d'),
      h = 128,
      R = h - 4;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 256, 256);
    g.translate(h, h);
    const area = (min) => {
      g.beginPath();
      for (let i = 0; i < NB; i++)
        for (let j = 0; j < NR; j++) {
          let n = j;
          while (n < NR && this.a[i * NR + n] >= min) n++;
          if (n === j) continue;
          const a = Math.PI / 2 - ((i + 0.52) / NB) * TAU,
            b = Math.PI / 2 - ((i - 0.52) / NB) * TAU;
          g.moveTo(Math.cos(a) * (j / NR) * R, Math.sin(a) * (j / NR) * R);
          g.arc(0, 0, (n / NR) * R, a, b);
          g.arc(0, 0, (j / NR) * R, b, a, true);
          j = n;
        }
    };
    const hatch = (step, w, k) => {
      g.beginPath();
      for (let q = -2 * h; q < 2 * h; q += step) {
        g.moveTo(q, -h * k);
        g.lineTo(q + 2 * h, h * k);
        g.moveTo(q - 2 * h, -h * k);
        g.lineTo(q, h * k);
      }
      g.lineWidth = w;
      g.strokeStyle = C.jam;
      g.stroke();
    };
    for (const m of [1, 2]) {
      g.save();
      area(m);
      g.fillStyle = m > 1 ? 'rgba(240,138,152,.3)' : 'rgba(240,138,152,.1)';
      g.fill();
      g.clip();
      hatch(m > 1 ? 16 : 25, 2.7, m > 1 ? -1 : 1);
      g.restore();
    }
    g.beginPath();
    g.arc(0, 0, R, 0, 7);
    g.setLineDash([9, 8]);
    g.lineWidth = 4;
    g.strokeStyle = C.jam;
    g.stroke();
    g.setLineDash([]);
  }
  // x, y: its place on the map. r: the edge in pixels. a: how far the map is turned
  draw(g, x, y, r, a = 0, al = 1) {
    r *= 128 / 124;
    g.save();
    g.globalAlpha = al;
    g.translate(x, y);
    g.save();
    g.rotate(a);
    g.drawImage(this.c, -r, -r, r * 2, r * 2);
    g.restore();
    // the mast: a triangle with a line over it, the same however the map is turned
    g.lineJoin = 'round';
    for (const [w, s] of [
      [7, 'rgba(10,10,10,.85)'],
      [3, C.jam],
    ]) {
      g.beginPath();
      g.moveTo(-7, 9);
      g.lineTo(0, -8);
      g.lineTo(7, 9);
      g.moveTo(-9, -9);
      g.lineTo(9, -9);
      g.lineWidth = w;
      g.strokeStyle = s;
      g.stroke();
    }
    g.restore();
  }
}

export class Jams {
  constructor(G) {
    this.G = G;
    this.zones = new Map();
    this.fz = 0; // seconds the picture still stands
    this.fzT = 1;
    this.side = 0;
    G.snd.onjam = () => this.sound(0, 0);
    G.bus.on('start', () => {
      this.zones.clear();
      this.told = false;
      this.inT = 0;
    });
    // taken by something else than a drone of his own: nobody has said it yet
    G.bus.on('kill', (e) => /swarm|arty/.test(e.how) && e.what === 'jammer' && G.line('veh.jammer'));
  }
  get list() {
    return this.G.units.vehicles.filter((v) => v.type === 'jammer');
  }
  // every step of the game
  update(dt) {
    const G = this.G,
      L = G.link,
      fly = !G.q.dead && !G.ops.launch.hold;
    // a second inside the zone and it is found
    this.inT = fly && L.from && L.from.alive && L.press > 1.02 ? (this.inT || 0) + dt : 0;
    if (this.inT > 1) {
      L.from.known = true;
      if (!this.told) {
        this.told = true;
        G.line('jam.first');
      }
    }
    for (const u of this.list) {
      if (!u.known || !u.alive) continue;
      let z = this.zones.get(u);
      if (!z) this.zones.set(u, (z = new Zone(u)));
      const key = L.jamK + (u.v > 0.2 || !z.ok ? '' : '.' + Math.round(u.x) + '.' + Math.round(u.z));
      if (z.key === key && z.ok && u.v < 0.2) continue; // it stands still and all is known
      if (z.key !== key) z.i = 0;
      z.key = key;
      z.ray(G.world, L.jamK);
      if (z.ok && z.i) z.key = '';
    }
  }
  // The new drone starts outside every bubble that is on the air. t: the target, a: the way from it to the start, d: the distance it would have had
  room(t, a, d) {
    const x = Math.sin(a),
      z = Math.cos(a);
    for (const u of this.list) {
      if (!u.alive) continue;
      const E = jamEdge(u, this.G.link.jamK) + 25,
        ex = t.x - u.x,
        ez = t.z - u.z,
        b = ex * x + ez * z,
        q = b * b - (ex * ex + ez * ez - E * E);
      if (q > 0 && -b + Math.sqrt(q) > d && -b - Math.sqrt(q) < d) d = -b + Math.sqrt(q);
    }
    return d;
  }
  // every picture: how it breaks up, and what is heard. Called first in draw().
  look(dt) {
    const G = this.G,
      L = G.link,
      P = G.post,
      U = jamU.jam.value,
      on = G.state === 'fly' && !G.lost && !G.q.dead && !G.chase && !G.obsOn,
      j = on ? L.jam / 100 : 0;
    if (G.state !== 'pause') U.x = j;
    P.held = false;
    if (!on || j < 0.01) {
      this.fz = 0;
      if (this.heard) this.sound(0, 0);
      if (G.state !== 'pause') U.w = 0;
      return;
    }
    // where it comes from, seen the way the camera looks: strongest straight to one side
    let s = 0;
    if (L.from) {
      const e = G.cam.matrixWorld.elements,
        dx = L.from.x - G.q.p[0],
        dz = L.from.z - G.q.p[2];
      s = clamp(((dx * e[0] + dz * e[2]) / (Math.hypot(dx, dz) || 1)) * 1.5, -1, 1);
    }
    this.side += (s - this.side) * Math.min(1, dt * 6);
    U.y = this.side;
    U.z = (U.z + dt * (CALM ? 0.04 : 0.1 + 0.16 * j)) % 1;
    U.w = CALM ? 0 : j;
    // the picture stands still for a moment, longer and more often further in. Never a flash: it is the last picture that stays
    this.fz -= dt;
    if (this.fz > 0) P.held = true;
    else if (!CALM && j > 0.5 && (this.fzT -= dt) < 0) {
      this.fz = lerp(0.07, 0.3, clamp((j - 0.5) * 2, 0, 1)) * (0.6 + Math.random() * 0.8);
      this.fzT = lerp(1.1, 0.35, clamp((j - 0.5) * 2, 0, 1)) * (0.6 + Math.random() * 0.8);
      P.held = this.fz > 0;
    }
    this.sound(j, this.side * 0.8);
  }
  // Hiss, and under it the jammer's own sweep: faster and higher the closer it is, and from the side it stands on.
  sound(j, pan) {
    const S = this.G.snd;
    if (!S.on) return;
    const X = S.x,
      t = X.currentTime;
    if (!this.n) {
      if (!j) return;
      const n = (this.n = { p: X.createStereoPanner(), h: X.createGain(), s: X.createGain(), o: X.createOscillator(), l: X.createOscillator(), d: X.createGain(), f: X.createBiquadFilter(), hf: X.createBiquadFilter(), b: X.createBufferSource() });
      n.b.buffer = S.nb;
      n.b.loop = true;
      n.hf.type = 'highpass';
      n.hf.frequency.value = 1500;
      n.b.connect(n.hf).connect(n.h).connect(n.p);
      n.o.type = 'sawtooth';
      n.l.type = 'sawtooth';
      n.f.type = 'bandpass';
      n.f.Q.value = 1.2;
      n.l.connect(n.d).connect(n.o.frequency);
      n.o.connect(n.f).connect(n.s).connect(n.p);
      n.p.connect(S.m);
      n.h.gain.value = n.s.gain.value = 0;
      for (const o of [n.b, n.o, n.l]) o.start();
    }
    const n = this.n;
    this.heard = j > 0;
    n.h.gain.setTargetAtTime(j * j * 0.15 + (j ? 0.008 : 0), t, 0.05);
    n.s.gain.setTargetAtTime(j ? 0.012 + 0.05 * j : 0, t, 0.05);
    n.o.frequency.setTargetAtTime(150 + 190 * j, t, 0.08);
    n.d.gain.setTargetAtTime(60 + 90 * j, t, 0.08);
    n.l.frequency.setTargetAtTime(2 + 11 * j, t, 0.08);
    n.f.frequency.setTargetAtTime(700 + 900 * j, t, 0.08);
    n.p.pan.setTargetAtTime(pan, t, 0.08);
  }
  // Under the zone on the same map, for as long as a jammer is on the air: how far they reach against a drone that flies as low as the zone
  // is drawn for. Only those the search drone has shown, where it last saw them, so it stays when the dots fade. What is left dark is the way in.
  reach(g, P, k, targets) {
    const G = this.G,
      U = G.units;
    if (!this.list.some((u) => u.alive && u.known)) return;
    g.beginPath(); // one path, so that it does not get lighter where two of them see the same ground
    const add = (u, x, z) => {
      const r = u ? U.reach(u, LOW) * k : 0;
      if (!r) return;
      const p = P(x, z);
      g.moveTo(p[0] + r, p[1]);
      g.arc(p[0], p[1], r, 0, 7);
    };
    for (const [m, e] of G.uav.seen) add(m, e.x, e.z);
    for (const t of targets) if (!t.own) add(t.u, t.x, t.z);
    if (G.m.nodes) for (const [x, z, own] of G.m.nodes(G)) if (!own) add(U.men.find((m) => !m.own && m.alive && !m.gone && Math.hypot(m.x - x, m.z - z) < 30), x, z);
    g.fillStyle = REACH;
    g.fill();
  }
  // on the map that turns with the drone. P: world to map, k: pixels for each metre, a: how far it is turned
  map(g, P, k, a) {
    for (const [u, z] of this.zones) {
      const al = u.alive ? 1 : (u.still ?? 1) ** 2;
      if (!z.ok || !al) continue;
      const p = P(u.x, u.z);
      z.draw(g, p[0], p[1], jamEdge(u, this.G.link.jamK) * k * (0.5 + 0.5 * al), a, al);
    }
  }
}

// On the briefing map. l: [{x, z, reach, label}], what is known before the mission.
export function jamBrief(g, W, l, X, Z, k) {
  for (const j of l || []) {
    const u = { ...j, y: W.base(j.x, j.z) },
      r = jamEdge(u) * k,
      x = X(j.x),
      y = Z(j.z);
    new Zone(u).all(W, 1).draw(g, x, y, r);
    g.font = `700 19px ${FONT.body}`;
    g.textAlign = 'center';
    g.lineJoin = 'round';
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(10,10,10,.85)';
    const w = g.measureText(j.label).width / 2 + 8,
      wide = r > w, // inside a zone that has room for it, else beside it: the middle belongs to the target
      tx = wide ? x : x + r + 2 * w > g.canvas.width ? x - r - w : x + r + w,
      ty = clamp(y + (wide ? -24 : r * 0.3 + 26), 22, g.canvas.height - 10);
    g.strokeText(j.label, tx, ty);
    g.fillStyle = C.jam;
    g.fillText(j.label, tx, ty);
  }
}

// The directions, of twelve, that can be flown low with a picture to steer by down to a third of the edge, and not within `far` metres of anybody in avoid: 110 is about where soldiers notice a drone that low (EYES in danger.js).
export function jamWays(W, u, avoid = [], far = 110) {
  const E = jamEdge(u),
    o = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    let ok = true;
    for (const r of [0.75, 0.55, 0.36]) {
      const x = u.x + Math.sin(a) * E * r,
        z = u.z + Math.cos(a) * E * r;
      if (r < 0.5 * jamPast(W, u, x, W.base(x, z) + LOW, z) || avoid.some((q) => Math.hypot(q[0] - x, q[1] - z) < far)) {
        ok = false;
        break;
      }
    }
    if (ok) o.push(a);
  }
  return o;
}
// Which side the guns do not cover, for whoever comes from the south: 'right', 'left', 'both', or null when no side is open or nothing stands
// in front of it either. foes: [x, z, how far he reaches]. A side is open when one can fly low up along it from z0 and in towards the mast.
export function jamSide(u, foes, z0) {
  const E = jamEdge(u),
    free = (x, z) => !foes.some((f) => Math.hypot(f[0] - x, f[1] - z) < f[2]),
    line = (a, b) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8);
      for (let i = 0; i <= n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false;
      return true;
    },
    near = E * 0.36,
    side = (s) => {
      // up beside the zone, somewhere between its edge and a hundred metres further out, and then in along the ground
      for (let d = 1; d < 1.7; d += 0.1) {
        const x = u.x + s * E * d;
        if (line([x, z0], [x, u.z]) && line([x, u.z], [u.x + s * near, u.z])) return true;
      }
      return false;
    },
    r = side(1),
    l = side(-1);
  if (line([u.x, z0], [u.x, u.z + near])) return null;
  return r && l ? 'both' : r ? 'right' : l ? 'left' : null;
}
// A place for one inside x0..x1, z0..z1 that can be reached low without flying into the guns. Returns {x, z, ways}.
export function jamSpot(W, R, [x0, x1, z0, z1], avoid, reach, far) {
  let b = null;
  for (let i = 0; i < 24; i++) {
    const x = lerp(x0, x1, R()),
      z = lerp(z0, z1, R()),
      y = W.base(x, z);
    if (W.solids.get(x, z) || W.tree([x, y + 1.5, z], 4) || avoid.some((q) => Math.hypot(q[0] - x, q[1] - z) < 45)) continue;
    const n = jamWays(W, { x, y, z, reach }, avoid, far),
      s = Math.min(5, n.length) + R() * 0.5;
    if (!b || s > b.s) b = { x, z, s, ways: n };
  }
  return b;
}
