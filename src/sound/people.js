// What the enemy shouts when he hears or sees the drone. Silent until it is recorded: put voice/<id>.mp3 in place and build, and it is heard.
// The words are in shouts.js. Nothing here decides anything: the game says what a man has noticed, and this gives it a voice.
import { SHOUTS } from './shouts.js';
import { rr, one } from './dice.js';
import { TASTE } from './taste.js';

const REF = 16; // m, half as loud. A shout carries, but not far over four motors
export class People {
  constructor(combat) {
    this.c = combat;
    this.next = 0;
    this.last = {};
    this.log = []; // what would have been said, for the test
    this.cache = new Map();
    this.pools = {};
    for (const id in SHOUTS) (this.pools[SHOUTS[id].when] ||= []).push(id);
  }
  frame(dt) {
    this.next -= dt;
    const G = this.c.G,
      q = G.q;
    if (!this.bus && G.bus) (this.bus = G.bus).on('lost', (e) => e.why === 'shot' && this.close(q.p, 90, (m) => ((this.next = 0), this.say('down', m))));
    // straight at somebody, and fast
    if ((this.t = (this.t || 0) - dt) > 0 || this.next > 0 || q.dead || q.speed < 7) return;
    this.t = 0.2;
    this.close(q.p, 17, (m, dx, dy, dz, d) => (dx * q.v[0] + dy * q.v[1] + dz * q.v[2]) / d > 6 && this.say('near', m));
  }
  // the nearest living enemy on foot within r metres
  close(p, r, f) {
    let b = null,
      D = r;
    for (const m of this.c.G.units.men) {
      if (!m.alive || m.own || m.gone || m.yields) continue;
      const d = Math.hypot(m.x - p[0], m.y + 1 - p[1], m.z - p[2]);
      if (d < D) (D = d), (b = m);
    }
    if (b) f(b, b.x - p[0], b.y + 1 - p[1], b.z - p[2], D || 1);
  }
  clip(id) {
    if (!this.clips) {
      this.clips = new Map();
      for (const e of document.querySelectorAll('script[data-v^="ru."]')) this.clips.set(e.dataset.v, e);
    }
    return this.clips.get(id);
  }
  // when: which kind of moment, see shouts.js. m: who
  say(when, m, x = m.x, y = (m.y || 0) + 1.6, z = m.z) {
    const c = this.c,
      G = c.G;
    if (!c.s.on || !G || this.next > 0 || G.state !== 'fly') return;
    const p = G.cam.position,
      d = Math.hypot(x - p.x, y - p.y, z - p.z);
    if (d > 110) return;
    const list = this.pools[when].filter((i) => i !== this.last[when]),
      id = one(list.length ? list : this.pools[when]);
    this.last[when] = id;
    this.next = rr(1.1, 2.4);
    this.log.push([id, Math.round(d)]);
    if (this.log.length > 40) this.log.shift();
    const e = this.clip(id);
    if (e) this.play(id, e, x, y, z);
  }
  async play(id, e, x, y, z) {
    const c = this.c,
      X = c.X;
    let b = this.cache.get(id);
    if (!b) {
      const s = atob(e.textContent),
        a = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
      b = await X.decodeAudioData(a.buffer).catch(() => null);
      if (!b) return;
      this.cache.set(id, b);
    }
    c.b[id] = [b];
    const P = c.from(x, y, z),
      v = ((1.5 * TASTE.shouts) / (1 + P.d / REF)) * (P.hid ? 0.5 : 1);
    c.play(id, { t: P.t, v, rate: P.pitch * rr(0.96, 1.05), pan: P.pan, cut: (12000 * P.dull * (P.hid ? 0.25 : 1)) / (1 + (P.d / 60) ** 1.3), wet: P.hid || P.d > 30, rank: 1.5 });
  }
}
