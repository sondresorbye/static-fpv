import { Vector3 } from 'three';
import { Radio } from './radiotalk.js';
import { pool, LINES } from './lines.js';
import { Support } from './support.js';
import { Launch } from './launch.js';
import { CutIn } from './cutin.js';
import { OpsHud } from './opshud.js';
import { Stake } from './stake.js';
import { play } from './hitsound.js';
import { Strike } from './strike.js';
import { clamp } from './util.js';
import { renamed } from './units.js';
// The course of an operation: who was hit and how, what the observer says about it, what comes next, and the numbers for the report.
const WEIGHT = { uaz: 2, truck: 2, crates: 2, gun: 3, ifv: 3, jammer: 3, tank: 4 }; // a vehicle counts as this many hits in a row
export const BONUS = {
  first: ['First hit', 50],
  two: ['Two in one hit', 50],
  three: ['Three in one hit', 100],
  four: ['Four or more in one hit', 200],
  long: ['Long range hit', 75],
  inside: ['Hit inside a building', 75],
  dug: ['Grenade in the trench', 75],
  fast: ['Hit at over 90 km/h', 50],
  late: ['Stopped right at the trench', 100],
  back: ['Hit right after being shot down', 50],
};
export const combat = (id, m) => !!m.ops;
// The quick missions use more drones at high tempo, since the next one is always on its way.
export const supply = (id, m, tempo) => (tempo !== 'real' && m.quick && combat(id, m) ? m.fast ?? Math.ceil(m.drones * 1.25) : m.drones);
const NEARMISS = { bullet: 5, missile: 40, hunter: 25 },
  DODGE = { burst: 10, shotgun: 10, missile: 100, hunter: 75 };
export class Ops {
  constructor(G) {
    this.G = G;
    this.radio = new Radio(G);
    this.launch = new Launch(G);
    this.support = new Support(G);
    this.cut = new CutIn(G);
    this.stake = new Stake(G);
    this.tv = new Strike(G); // what the strike did, and the static until the next picture
    this.hud = new OpsHud(G);
    const b = G.bus;
    b.on('kill', (e) => this.kill(e));
    b.on('ownkill', (e) => {
      this.st.own += e.n;
      this.note(e.n + ' of ours', true);
    });
    b.on('lost', (e) => this.gone(e));
    b.on('nearmiss', (e) => {
      const n = this.st.near[1] < 500 ? NEARMISS[e.kind] || 0 : 0; // flying where they shoot is not a way to earn points
      this.st.near[0]++;
      this.st.near[1] += n;
      G.score += n;
    });
    b.on('dodged', (e) => {
      const n = DODGE[e.kind] || 0;
      this.st.dodge[0]++;
      this.st.dodge[1] += n;
      G.score += n;
    });
    b.on('hurt', () => this.st.hurt++);
    b.on('home', () => this.st.home++);
    this.reset();
  }
  // High tempo in a combat mission: the next drone is already flying, there is a forward start, and support can be earned.
  get fast() {
    const m = this.G.m;
    return this.high && !!m && combat(this.G.mid, m);
  }
  reset() {
    this.high = this.G.set.tempo !== 'real' || !!(this.G.m && this.G.m.story); // a change in the settings counts from the next mission
    this.st = {
      man: [0, 0],
      veh: [0, 0],
      bonus: {},
      near: [0, 0],
      dodge: [0, 0],
      own: 0,
      hurt: 0,
      home: 0,
      lost: 0,
      hit: 0,
      row: 0,
      best: 0,
      far: 0,
    };
    this.log = [];
    this.pack = null;
    this.mark = null;
    this.grudge = false;
    this.final = false;
    this.v = 0;
    this.launch.ground();
    this.tv.reset();
    this.cut.stop();
    this.radio.clear();
    this.support.reset();
    this.stake.reset();
  }
  stop() {
    this.told = undefined;
    this.radio.clear();
    this.tv.reset();
    this.cut.stop();
    this.support.reset();
    this.stake.reset();
  }
  // Counts what a blast took, for any weapon. how: direct, blast, drop, swarm, arty. Returns true if anybody was hit.
  // o.window: through a roof. o.trench: into a trench.
  tally(r, p, how, o = {}) {
    const G = this.G,
      b = G.base,
      dist = Math.hypot(p[0] - b.x, p[2] - b.z),
      by = {};
    G.men += r.men;
    G.score += r.men * 50;
    if (r.own) {
      G.ownLost += r.own;
      G.score -= r.own * 100;
      G.bus.emit('ownkill', { n: r.own });
      this.radio.say(this.radio.pick('own'));
      this.scold = true;
    }
    const who = r.who || [],
      window = o.window || who.some((m) => m.floor !== undefined),
      trench = !!o.trench && who.some((m) => m.trench);
    if (r.men) G.bus.emit('kill', { what: 'man', n: r.men, points: r.men * 50, p, dist, how, window, trench, who });
    for (const u of r.kills) {
      G.score += u.d.pts;
      const e = (by[u.type] ||= { what: u.type, n: 0, points: 0, p, dist, how, window: false, trench: false, who: [], name: u.d.name });
      e.n++;
      e.points += u.d.pts;
      e.who.push(u);
    }
    for (const e of Object.values(by)) G.bus.emit('kill', e);
    return r.men + r.kills.length > 0;
  }
  kill(e) {
    const s = this.st,
      man = e.what === 'man',
      own = e.how !== 'swarm' && e.how !== 'arty';
    s[man ? 'man' : 'veh'][0] += e.n;
    s[man ? 'man' : 'veh'][1] += e.points;
    s.far = Math.max(s.far, own ? e.dist : 0);
    this.note(man ? e.n + (e.n > 1 ? ' soldiers' : ' soldier') : (e.n > 1 ? `${e.n} ${e.name || e.what}s` : e.name || e.what), false, own ? '' : e.how);
    if (!own) return play(this.G.snd, man ? 'man' : 'vehicle', 0, 0.05);
    s.row += e.n * (WEIGHT[e.what] || 1);
    s.best = Math.max(s.best, s.row);
    if (this.fast && !this.G.m.story) this.support.add(e.n * (WEIGHT[e.what] || 1));
    (this.pack ||= []).push(e);
  }
  // One line in the strike log. A salvo is one line.
  note(s, own, how) {
    const l = this.log[0],
      n = parseInt(s) || 0;
    if (how && n && l && l.how === how && l.n && l.a < 6) {
      l.n += n;
      l.s = l.n + ' soldiers';
      l.a = 0;
      return;
    }
    const t = this.G.t | 0;
    this.log.unshift({
      s,
      own,
      how,
      n: / soldier/.test(s) ? n : 0,
      a: 0,
      at: String((t / 60) | 0).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'),
    });
    this.log.length = Math.min(4, this.log.length);
  }
  bonus(k) {
    const b = (this.st.bonus[k] ||= [0, 0]);
    b[0]++;
    b[1] += BONUS[k][1];
    this.G.score += BONUS[k][1];
  }
  // Everything from one detonation is in: weigh it and let the observer report.
  close() {
    const G = this.G,
      P = this.pack,
      R = this.radio,
      men = P.filter((e) => e.what === 'man').reduce((s, e) => s + e.n, 0),
      veh = P.filter((e) => e.what !== 'man'),
      n = men + veh.reduce((s, e) => s + e.n, 0),
      e = P[0],
      inside = P.some((q) => q.window);
    this.pack = null;
    if (this.fast) {
      if (this.st.man[0] + this.st.veh[0] === n) this.bonus('first');
      if (n > 1) this.bonus(n > 3 ? 'four' : n > 2 ? 'three' : 'two');
      if (e.dist > (G.m.long ?? 1e9)) this.bonus('long');
      if (inside) this.bonus('inside');
      if (P.some((q) => q.trench)) this.bonus('dug');
      if (this.v > 25 && e.how !== 'drop') this.bonus('fast');
      if (P.some((q) => q.what === 'man' && (q.who || []).some((m) => m.goal && this.trench(m) < 8))) this.bonus('late');
      if (this.grudge) this.bonus('back');
    }
    this.grudge = false;
    if (!G.lost) this.mark = { t: 0, big: true }; // the observer's picture says it better
    veh.length ? play(G.snd, 'vehicle', 0, 0.03) : n > 1 ? play(G.snd, 'multi', n, 0.03) : play(G.snd, 'man', 0, 0.03);
    // what was hit, and what it took: "Tank's burning. Two down."
    const cars = n - men,
      l = veh[0] ? [cars > 1 ? 'veh.n' + Math.min(4, cars) : this.named(veh[0]) ? R.pick('hit') : R.pick('veh.' + LINEOF(veh[0].what))] : [R.pick(inside ? 'room' : men > 2 ? 'group' : 'hit')];
    if (men) l.push(this.down(men));
    else if (Math.random() < 0.35) l.unshift(R.pick('hit'));
    if (!this.scold) R.say(l);
  }
  // a vehicle that has got another name in this mission, like the gun truck, which is a jeep underneath: the lines for its type would call it something else
  named(e) {
    return renamed((e.who || [])[0]);
  }
  down(n) {
    return n > 8 ? 'down.all' : n > 1 ? 'down.n' + n : this.radio.pick('down.one');
  }
  trench(m) {
    let d = 1e9;
    const L = this.G.world.ownLine;
    for (let i = 1; i < L.length; i++) {
      const [ax, az] = L[i - 1],
        x = L[i][0] - ax,
        z = L[i][1] - az,
        t = clamp(((m.x - ax) * x + (m.z - az) * z) / (x * x + z * z), 0, 1);
      d = Math.min(d, Math.hypot(m.x - ax - x * t, m.z - az - z * t));
    }
    return d;
  }
  gone(e) {
    const G = this.G,
      s = this.st,
      L = G.lost,
      V = this.tv.V,
      R = this.radio;
    if (L.why === 'fail') return; // the mission was lost, not the drone
    s.lost++;
    if (e.hit) s.hit++;
    else if (!e.hurt && G.frame !== 'bomber') {
      s.row = 0;
      this.support.row = 0;
    }
    if (e.why === 'shot') this.grudge = true;
    if (L.why === 'fail') return; // MISSION FAILED has both the picture and the words
    // where the observer drone stands. Nobody looks for the place where a drone was lost
    if (V.hit !== 'lost') this.eye(V, L);
    // the words on the radio follow the same verdict as the words on the picture
    if (V.net) this.framed(V.net);
    if (V.hit === 'hurt' && V.net && V.net === V.hurt) {
      // the picture and the text say it
    } else if (V.held && V.hit === 'hurt') play(G.snd, 'hurt', 0, 0.03); // the story says the rest
    else if (V.hit === 'hurt') {
      play(G.snd, 'hurt', 0, 0.03);
      R.say(this.hurt(V.hurt, e.zone));
    } else if (V.hit === 'miss') {
      play(G.snd, 'miss', 0, 0.03);
      R.say(this.missed(V.aim));
    } else if (V.hit === 'own') {
      play(G.snd, 'own', 0, 0.03);
      if (!e.own) R.say(R.pick('own')); // otherwise it is said already, in tally()
    } else if (V.hit === 'lost') {
      // taken by another drone: no line has that reason, so the picture says it and nobody blames a gun on the ground
      const l = V.by ? [] : [V.why === 'link' ? this.link() : (G.story && G.story.def.words && G.story.def.words[V.why]) || R.pick(V.why)];
      if (this.fast && G.left > 0 && e.why !== 'reset') l.push(R.pick('next'));
      if (l.length) R.say(l, { wait: 0.12 });
    }
    else if (!e.hit) {
      // something that is no soldier and no vehicle, like a fuel tank
      play(G.snd, 'vehicle', 0, 0.03);
      R.say(R.pick('hit'));
    }
  }
  // The link is gone. Range is only blamed when it was the range, as in the picture.
  link() {
    const l = pool('link').filter((id) => (this.G.link.goneBy || 'far') === 'far' || !/range/i.test(LINES[id].text));
    return l[(Math.random() * l.length) | 0];
  }
  // Damaged and not destroyed. No line about moving when it stands still.
  // It went off against the frame round a tank: steel that rings, and what to do about it, the first time and not again at once
  framed(u) {
    const G = this.G;
    play(G.snd, 'vehicle', 0, 0.02);
    if (this.told !== undefined && Math.abs(G.t - this.told) < 20) return;
    this.told = G.t;
    G.camp.hint(u.tip || 'Hit the frame. Come in under it, or from behind.', 7);
  }
  hurt(u, zone) {
    const l = pool('hurt.' + (zone || 'side')).filter((id) => u.v > 0.4 || !/moving|running/.test(LINES[id].text));
    return l[(Math.random() * l.length) | 0];
  }
  // Where the observer drone stands for this one. It has to see it: all that was hit, or else the nearest of them, or else the place of the bang.
  // When nothing helps the picture is short, see strike.js
  eye(V, L) {
    const G = this.G,
      p = L.p,
      far = (m) => Math.hypot(m.x - p[0], m.y - p[1], m.z - p[2]),
      all = V.veh.length ? V.veh : V.who,
      tries = [null, ...(all.length > 1 ? all.slice(0, 6).sort((a, b) => far(a) - far(b)).slice(0, 3).map((m) => [m]) : []), []];
    let first = null;
    for (const t of tries) {
      V.only = t;
      const l = this.tv.seen(V);
      if (l.eye) return void ((L.at = new Vector3(...l.eye)), (V.blind = false));
      const at = this.cut.stand(l, G.base, this.roof(t || !all.length ? [l[0], l[1], l[2]] : p), t ? (t.length && t[0].d ? 1.3 : 0) : V.veh.length ? 1.3 : V.thing ? Math.min(2.4, (V.wide || 4) * 0.6) : 0, !V.veh.length && !!all.length && all[0].y < G.world.base(all[0].x, all[0].z) - 0.4);
      if (at.clear) return void ((L.at = at), (V.blind = false));
      first ||= at;
    }
    V.only = null;
    this.tv.seen(V);
    L.at = first;
    V.blind = true;
  }
  // Something solid right above: inside a building.
  roof(p) {
    for (const c of this.G.world.solids.get(p[0], p[2]) || []) {
      if (c.y0 < p[1] || c.y0 > p[1] + 8 || c.hx < 0.8 || c.hz < 0.8) continue;
      const x = p[0] - c.x,
        z = p[2] - c.z;
      if (Math.abs(x * c.c - z * c.s) < c.hx && Math.abs(x * c.s + z * c.c) < c.hz) return true;
    }
    return false;
  }
  // The nearest of theirs, how far off it was and to which side, seen the way the drone flew. null when nobody is about.
  // gap: metres from the bang to the edge of him. n: the same, as it is written and said.
  aim({ p, dir }) {
    const G = this.G;
    let b = null;
    for (const m of [...G.units.enemies(), ...G.units.vehicles.filter((v) => v.alive && !v.own)]) {
      const dx = p[0] - m.x,
        dz = p[2] - m.z,
        q = m.box,
        out = m.d && q ? Math.hypot(Math.max(0, Math.abs(dx * q.c - dz * q.s) - q.hx), Math.max(0, Math.abs(dx * q.s + dz * q.c) - q.hz)) : Math.hypot(dx, dz),
        over = Math.max(0, p[1] - m.y - (m.d ? m.d.size[1] : 1.8), m.y - p[1]),
        gap = Math.hypot(out, over);
      if (!b || gap < b.gap) b = { m, gap, out, over, x: dx, z: dz };
    }
    if (!b || b.gap > 60) return null;
    const l = Math.hypot(dir[0], dir[2]) || 1,
      dx = dir[0] / l,
      dz = dir[2] / l,
      side = -b.x * dz + b.z * dx,
      on = b.x * dx + b.z * dz;
    b.wall = b.m.floor !== undefined && b.gap < 6.5 && G.units.covered(b.m, p);
    b.way = b.over > b.out && p[1] > b.m.y ? 'high' : Math.abs(side) > Math.abs(on) ? (side > 0 ? 'right' : 'left') : on > 0 ? 'long' : 'short';
    b.n = b.gap < 7.5 ? Math.max(1, Math.round(b.gap)) : Math.round(b.gap / 5) * 5;
    return b;
  }
  // The same on the radio. The distance is only said where that very number is recorded, so that she never says another than the picture.
  missed(b) {
    const R = this.radio;
    if (!b || b.gap > 28) return R.pick('far');
    if (b.wall) return R.pick('wall');
    const k = `off.${b.way}.m${b.n}`;
    return LINES[k] ? [R.pick('miss'), k] : R.pick('miss');
  }
  // Seconds from the loss until the next drone at the earliest, apart from the time the picture takes (strike.js).
  wait(L) {
    const G = this.G;
    if (G.story) return G.story.gap(L);
    if (G.left <= 0) return 1e9;
    if (!this.fast) return G.m.quick ? (L.boom ? 2.7 : 1.6) : L.boom ? 5.2 : 2.6;
    return G.m.wait || 0;
  }
  // After how many seconds the next drone starts, or the mission is over because there are no more.
  get next() {
    const G = this.G,
      L = G.lost;
    if (G.story && G.story.wait) return 1e9; // the part has been won, also with the last drone
    if (G.left > 0 || G.story) return this.tv.out ? 0 : 1e9;
    if (!this.fast) return G.m.quick ? (L.boom ? 2.7 : 1.6) : L.boom ? 5.2 : 2.6;
    return this.support.busy ? 1e9 : 2.4;
  }
  get last() {
    const L = this.G.lost;
    return L.boom ? (this.fast ? 2 : this.G.m.quick ? 2 : 3.2) : 1;
  }
  // Called once per game step. real is wall clock time, dt is game time.
  update(dt, real) {
    if (this.pack) this.close();
    this.scold = false;
    this.v = this.G.q.dead ? 0 : this.G.q.speed;
    this.radio.update(real);
    this.tv.update(real);
    this.support.update(dt, real);
    this.stake.update(dt);
    for (const l of this.log) l.a += real;
  }
  draw(dt) {
    const o = this.G.obsOn;
    this.cut.draw(dt, o);
    if (this.mark && (this.mark.t += dt) > 0.25) this.mark = null;
    this.hud.draw(dt);
  }
}
const ALIAS = { flatbed: 'truck', pickup: 'truck', mortarpit: 'mortar', mgpost: 'nest' },
  LINEOF = (t) => (pool('veh.' + (ALIAS[t] || t)).length ? ALIAS[t] || t : 'truck');
