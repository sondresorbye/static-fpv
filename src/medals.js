// Best times and medals for the story missions, and the best flight of each part as a faint outline to fly after. It only reads the game.
// Time is the time of the story: clips, pauses and MISSION FAILED are not in it, flying a part again is. A drone is lost when it hit nothing.
// The record is career.r.best, the run that goes on is career.r.tally: it is kept, so going on from a checkpoint another day is the same run.
import * as T from 'three';
import { store } from './input.js';
// What it takes. t: seconds, lost: drones that hit nothing. Bronze is to win at all. Silver is about every other flight that is won
// by a scripted pilot who knows the mission, gold at most about one in five of all he flies, and never none. Made with test/medals.py. To be set again when there are real flights: test/analyse.mjs
export const LIMITS = {
  //                 silver                   gold            how many flights of the pilot who knows the mission got silver or better, and gold
  tur: { silver: { t: 240, lost: 1 }, gold: { t: 186, lost: 1 } }, // 10, 2 of 16
  daggry: { silver: { t: 450, lost: 15 }, gold: { t: 345, lost: 11 } }, // 7, 2 of 16
  kroner: { silver: { t: 204, lost: 2 }, gold: { t: 185, lost: 1 } }, // 37, 15 of 64
  blokk: { silver: { t: 335, lost: 7 }, gold: { t: 290, lost: 6 } }, // 29, 8 of 64
  bro: { silver: { t: 420, lost: 7 }, gold: { t: 275, lost: 3 } }, // 37, 4 of 64
  tower: { silver: { t: 200, lost: 2 }, gold: { t: 137, lost: 1 } }, // 22, 5 of 40 (test/tower/pilot.mjs whole knows)
  blind: { silver: { t: 290, lost: 2 }, gold: { t: 230, lost: 0 } }, // 8, 2 of 16 (test/blind.py whole B)
  wire: { silver: { t: 150, lost: 1 }, gold: { t: 112, lost: 0 } }, // 55, 27 of 120 (test/wire/whole.mjs knows)
  ship: { silver: { t: 200, lost: 7 }, gold: { t: 150, lost: 2 } }, // 8, 3 of 20 (test/ship/pilot.mjs whole knows)
  train: { silver: { t: 400, lost: 8 }, gold: { t: 275, lost: 3 } }, // put together from 100 flights of each part, a new try after each failure: 32, 6 of 100 (test/train.mjs B)
  lastbus: { silver: { t: 215, lost: 6 }, gold: { t: 178, lost: 2 } }, // 13, 2 of 46 (test/bus.mjs B whole)
  blood: { silver: { t: 105, lost: 3 }, gold: { t: 69, lost: 1 } }, // 24, 3 of 40 (test/blood/pilot.mjs whole knows)
  nightdrive: { silver: { t: 175, lost: 5 }, gold: { t: 121, lost: 3 } }, // 52, 7 of 100 (test/night.mjs whole knows acro). Two and three fewer than before, with the same result for the same flights: those the mission takes back are no longer counted
  front: { silver: { t: 400, lost: 10 }, gold: { t: 305, lost: 6 } }, // 12, 2 of 27 (test/frontpilot.js, weave=1, to the landing)
  snow: { silver: { t: 170, lost: 2 }, gold: { t: 100.8, lost: 0 } }, // 32, 6 of 40 (test/snow/pilot.mjs whole knows)
};
const NAMES = ['', 'Bronze', 'Silver', 'Gold'],
  STEP = 0.1, // seconds between two places of the outline
  num = (v) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0),
  obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}),
  KEY = /^[a-z0-9_]{1,16}$/i,
  clock = (t) => ((t / 60) | 0) + ':' + String((t | 0) % 60).padStart(2, '0'),
  many = (n) => (n ? n + (n === 1 ? ' drone' : ' drones') : 'no drones'),
  nums = (o) => Object.fromEntries(Object.entries(obj(o)).filter(([k, v]) => KEY.test(k) && num(v)).slice(0, 30));
// anything in, a valid record out
export const cleanBest = (d) =>
  Object.fromEntries(
    Object.entries(obj(d))
      .filter(([k, v]) => KEY.test(k) && num(obj(v).t))
      .slice(0, 40)
      .map(([k, v]) => [k, { t: num(v.t), lost: num(v.lost), hits: num(v.hits), medal: Math.min(3, num(v.medal) | 0), parts: nums(v.parts) }]),
  );
export const cleanTally = (d) => {
  d = obj(d);
  return KEY.test(d.id || '') ? { id: d.id, t: num(d.t), lost: num(d.lost), hits: num(d.hits), skip: !!d.skip, easy: !!d.easy, parts: nums(d.parts), gone: nums(d.gone), spent: nums(d.spent) } : null;
};
export const medalOf = (id, r) => {
  const L = LIMITS[id];
  if (!L || r.easy) return 1;
  return r.t <= L.gold.t && r.lost <= L.gold.lost ? 3 : r.lost <= L.silver.lost && r.t <= L.silver.t ? 2 : 1;
};
// A ring, a ring with a core, a full disc: told apart by the shape, not by a colour
export const mark = (n) =>
  n ? `<svg class="medal" viewBox="0 0 16 16" role="img" aria-label="${NAMES[n]}"><circle cx="8" cy="8" r="6.2" fill="${n > 2 ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6"/>${n === 2 ? '<circle cx="8" cy="8" r="2.9" fill="currentColor"/>' : ''}</svg>` : '';
export class Medals {
  constructor(G) {
    this.G = G;
    this.S = null;
    this.way = null;
    G.bus.on('strike', (e) => {
      const r = this.run;
      if (!r || G.story !== this.S) return;
      if (G.lost && G.lost.by === 'taken') return; // the mission took it back to hand him another, he did not lose it
      if (e.hit === 'kill' || e.hit === 'hurt') r.hits++;
      else (r.lost++, (r.gone[this.beat] = (r.gone[this.beat] || 0) + 1));
      G.career.save();
    });
    G.bus.on('end', (e) => e.win && this.won());
  }
  get run() {
    return this.G.career.r.tally;
  }
  // for the report: one time on the page, the one that counts
  get time() {
    return this.done && this.G.story === this.S ? this.done.t : this.G.t;
  }
  // after every step of the flight
  tick() {
    const G = this.G,
      S = G.story;
    if (!S || !S.beat || G.state !== 'fly') return;
    if (S !== this.S) this.begin(S);
    const r = this.run;
    if (!r) return;
    if (S.failed) return void (this.again = true);
    const id = S.beat.id;
    if (this.again || id !== this.beat) {
      if (!this.again) this.part();
      this.again = false;
      this.start(id);
    }
    const d = S.t - this.last;
    this.last = S.t;
    if (d > 0 && d < 1) {
      r.t += d;
      if (G.set.danger < 1) r.easy = true;
      r.spent[id] = (r.spent[id] || 0) + d;
    }
    const q = G.q,
      n = Math.floor((S.t - this.t0) / STEP);
    // no place while there is no drone: the outline is gone then too
    if (n < 6000) while (this.way.length <= n) this.way.push(q.dead ? null : [q.p[0], q.p[1], q.p[2]]);
  }
  begin(S) {
    const c = this.G.career.r,
      old = c.tally;
    this.S = S;
    this.done = null;
    if (!S.i || !old || old.id !== S.id) c.tally = { id: S.id, t: 0, lost: 0, hits: 0, skip: S.i > 0, easy: false, parts: {}, gone: {}, spent: {} };
    this.again = false;
    this.last = S.t;
    this.ghosts = null;
    this.start(S.beat.id);
  }
  start(id) {
    this.beat = id;
    this.t0 = this.last = this.S.t;
    this.way = [];
    this.jumped = false;
    this.G.career.save();
  }
  // a part is done. Its time is that of the attempt that got through
  part() {
    const r = this.run,
      t = this.S.t - this.t0;
    if (this.jumped) return;
    r.parts[this.beat] = t;
    const b = this.all();
    if (t > 1 && (!b[this.beat] || t < b[this.beat].t)) {
      b[this.beat] = { t, p: packWay(this.way) };
      store.set('ghost.' + this.S.id, b);
    }
  }
  all() {
    return (this.ghosts ||= obj(store.get('ghost.' + this.S.id)));
  }
  // the record is wiped: so are the outlines
  wipe(ids) {
    this.ghosts = null;
    for (const id of ids) store.set('ghost.' + id, null);
  }
  // he skipped the rest of a part: no best time and no medal for this run
  skipped() {
    if (this.run) this.run.skip = this.jumped = true;
  }
  won() {
    const G = this.G,
      r = this.run,
      c = G.career.r;
    if (!r || !this.S || G.story !== this.S) return;
    this.part();
    const id = r.id,
      old = (c.best ||= {})[id] || null;
    this.done = { ...r, old: old && { ...old }, medal: r.skip ? 0 : medalOf(id, r) };
    c.tally = null;
    if (!r.skip) {
      const parts = { ...(old ? old.parts : {}) };
      for (const k in r.parts) parts[k] = Math.min(parts[k] || 1e9, r.parts[k]);
      const b = !old || r.t < old.t ? r : old;
      c.best[id] = { t: b.t, lost: old ? Math.min(old.lost, r.lost) : r.lost, hits: Math.max(old ? old.hits : 0, r.hits), medal: Math.max(old ? old.medal : 0, this.done.medal), parts };
    }
    G.career.save();
  }
  // ---- pages ----
  // the medal and the time in the list. Won before there were medals: bronze
  short(id, before) {
    const b = (this.G.career.r.best || {})[id];
    return b ? mark(b.medal || 1) + clock(b.t) : before ? mark(1) + 'Done' : '';
  }
  // what is missing for the next one
  missing(r, m) {
    const L = LIMITS[r.id];
    if (!L || m > 2) return '';
    if (r.easy) return 'More than that needs enemy accuracy Normal or High.';
    const l = m === 2 ? L.gold : L.silver,
      w = [];
    if (r.t > l.t) w.push(`${Math.ceil(r.t - l.t)} s faster`);
    if (r.lost > l.lost) w.push(l.lost ? `at most ${many(l.lost)} lost, not ${r.lost}` : 'no drones lost');
    return w.length ? `For ${NAMES[m + 1].toLowerCase()}: ${w.join(', ')}.` : '';
  }
  report() {
    let e = document.querySelector('#d-medal');
    if (!e) {
      e = document.createElement('ul');
      e.id = 'd-medal';
      document.querySelector('#d-top').after(e);
    }
    const r = this.G.story && this.G.story === this.S ? this.done : null;
    e.hidden = !r;
    if (!r) return;
    const o = r.old,
      d = o ? Math.round(r.t - o.t) : 0,
      l = [];
    if (r.skip) l.push(`Time ${clock(r.t)}. Not flown from the start to the end, so it does not count.`);
    else l.push(`${mark(r.medal)}<b>${NAMES[r.medal]}</b> ${this.missing(r, r.medal)}`, `Time ${clock(r.t)}, ${many(r.lost)} lost. ${!o ? 'Your first time.' : d > 0 ? `Your best is ${clock(o.t)}, ${d} s faster.` : d < 0 ? `Your best, ${-d} s faster than before.` : 'The same as your best.'}`);
    // where it cost most: the drones first, then the time
    const w = Object.keys(r.spent).sort((a, b) => (r.gone[b] || 0) - (r.gone[a] || 0) || r.spent[b] - r.spent[a])[0],
      b = this.S.def.beats.find((b) => b.id === w);
    if (b && r.gone[w]) l.push(`It cost most here: ${b.name || b.id}, ${many(r.gone[w])} and ${clock(r.spent[w])}.`);
    e.innerHTML = l.map((x) => `<li>${x}</li>`).join('');
  }
  // ---- the outline ----
  // Called for each picture, after the step. Nothing here is read by the flight
  draw(scene) {
    const G = this.G,
      on = G.set.ghost && G.state !== 'menu' && this.S && G.story === this.S && !this.S.failed && !G.obsOn && !(this.S.view || (G.reel && G.reel.film)),
      g = on && this.all()[this.beat];
    let p = null,
      n = null;
    if (g) {
      if (this.of !== g) (this.of = g), (this.pts = unpackWay(g.p));
      const x = Math.max(0, this.S.t - this.t0) / STEP,
        i = Math.floor(x),
        a = this.pts[i];
      n = this.pts[i + 1];
      if (a && n && Math.hypot(a[0] - n[0], a[1] - n[1], a[2] - n[2]) < 6) p = a.map((v, k) => v + (n[k] - v) * (x - i));
    }
    if (!p) return void (this.o && (this.o.visible = false));
    const o = (this.o ||= outline());
    if (o.parent !== scene) scene.add(o);
    const d = Math.hypot(p[0] - G.cam.position.x, p[1] - G.cam.position.y, p[2] - G.cam.position.z);
    o.visible = d > 1.5; // not in his face
    const near = Math.min(1, (d - 1.5) / 4);
    o.pale.opacity = 0.85 * near;
    o.dark.opacity = 0.9 * near;
    o.position.set(...p);
    o.scale.setScalar(Math.max(1, d / 7)); // still seen far ahead
    const vx = n[0] - p[0],
      vz = n[2] - p[2];
    if (Math.hypot(vx, vz) > 0.02) o.rotation.set(-0.35, Math.atan2(-vx, -vz), 0, 'YXZ');
  }
}
// four rings and two bars, thin but with a body: lines of one pixel are lost in the picture of the camera
function outline() {
  const m = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false }),
    ring = new T.TorusGeometry(0.1, 0.011, 5, 16).rotateX(Math.PI / 2),
    bar = new T.BoxGeometry(0.016, 0.016, 0.45),
    // the same shape a little thicker and dark, drawn first: an edge that keeps the pale lines apart from bright leaves and sky
    dark = new T.MeshBasicMaterial({ color: 0x0c0c0c, transparent: true, depthWrite: false, fog: false }),
    edge = new T.TorusGeometry(0.1, 0.03, 5, 16).rotateX(Math.PI / 2),
    beam = new T.BoxGeometry(0.054, 0.054, 0.49),
    o = new T.Group();
  for (let i = 0; i < 4; i++) {
    for (const [g, k] of [[edge, dark], [ring, m]]) {
      const r = new T.Mesh(g, k);
      r.renderOrder = k === m ? 2 : 1;
      r.position.set(i & 1 ? 0.16 : -0.16, 0.02, i & 2 ? 0.16 : -0.16);
      o.add(r);
    }
  }
  for (const y of [1, -1]) {
    for (const [g, k] of [[beam, dark], [bar, m]]) {
      const r = new T.Mesh(g, k);
      r.renderOrder = k === m ? 2 : 1;
      r.rotation.y = (y * Math.PI) / 4;
      o.add(r);
    }
  }
  o.pale = m;
  o.dark = dark;
  return o;
}
// places in 5 cm, two bytes for each number. No drone: the lowest number there is
const packWay = (w) => {
  const a = new Int16Array(w.length * 3).fill(-32768);
  w.forEach((p, i) => p && p.forEach((v, k) => (a[i * 3 + k] = Math.max(-32767, Math.min(32767, Math.round(v * 20))))));
  let s = '';
  for (const b of new Uint8Array(a.buffer)) s += String.fromCharCode(b);
  return btoa(s);
};
const unpackWay = (s) => {
  try {
    const a = new Int16Array(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer);
    return Array.from({ length: a.length / 3 }, (_, i) => (a[i * 3] === -32768 ? null : [a[i * 3] / 20, a[i * 3 + 1] / 20, a[i * 3 + 2] / 20]));
  } catch {
    return [];
  }
};
