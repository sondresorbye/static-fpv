// The Front Line, part 2: they are inside. Three small groups come along our own trench from the west, bay by bay, and stop under the covers.
// From above nothing reaches them there. You have to come down into the trench, in under a cover and round the corner, and hit them clean.
import { Geo } from '../util.js';
import { rr } from './stage.js';
import { line } from './attack.js';
import { field } from './duelend.js';
import { num } from './nightjar.js';
import { WIDE } from '../yard.js';
export const NUM = {
  drones: [7, 5, 4],
  stay: [14, 8, 6.5], // s under each cover
  run: 3.3, // m/s between them
  sees: [13, 17, 21], // m along the trench they see a drone that is down there with them
  first: [7, 4, 3], // s more under the first one
};
export const COVERS = [-104, -76, -48, -20], // x, the middle of each
  HALF = 6.4;
const END = 9; // x: here they are among our own

// ---- the trench as one line ----
// s: metres along it from the west. at(s): [x, z, heading]
export class Way {
  constructor(L) {
    this.p = L.filter(([x]) => x > -150 && x < 60).map(([x, z]) => [x, z + (x < 8 ? WIDE / 2 : 0)]);
    this.s = [0];
    for (let i = 1; i < this.p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(this.p[i][0] - this.p[i - 1][0], this.p[i][1] - this.p[i - 1][1]));
  }
  at(s) {
    let i = 1;
    while (i < this.p.length - 1 && this.s[i] < s) i++;
    const a = this.p[i - 1],
      b = this.p[i],
      t = (s - this.s[i - 1]) / (this.s[i] - this.s[i - 1]);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1]), i];
  }
  // where on it something is: [s, metres to the side, which piece]
  near(x, z) {
    let r = [0, 1e9, 0];
    for (let i = 1; i < this.p.length; i++) {
      const a = this.p[i - 1],
        b = this.p[i],
        l = this.s[i] - this.s[i - 1],
        ux = (b[0] - a[0]) / l,
        uz = (b[1] - a[1]) / l,
        k = Math.max(0, Math.min(l, (x - a[0]) * ux + (z - a[1]) * uz)),
        d = Math.hypot(x - a[0] - ux * k, z - a[1] - uz * k);
      if (d < r[1]) r = [this.s[i - 1] + k, d, i];
    }
    return r;
  }
  x(x) {
    let s = 0;
    while (s < 400 && this.at(s)[0] < x) s += 0.25;
    return s;
  }
}

// logs, planks and earth over the trench, and a lamp that somebody has hung up
function cover(S, W, c) {
  const st = S.stage,
    base = S.G.world.base,
    g = new Geo();
  for (let s = c.s - HALF; s < c.s + HALF; s += 0.42) {
    const [x, z, a] = W.at(s),
      y = base(x, z) + 0.34;
    g.at(x, y, z, a + 0.05 * Math.sin(s * 9)).box(0, 0, 0, 4.9, 0.17, 0.38, Math.sin(s * 13) > 0 ? '#54432d' : '#463823', 0.95, 0.8);
    if (Math.sin(s * 5.3) > -0.35) g.box(Math.sin(s * 7) * 0.6, 0.15, 0, 3.4, 0.2, 0.44, Math.sin(s * 3) > 0 ? '#4a3f2b' : '#57523a', 0.8, 0.7);
  }
  for (let s = c.s - HALF + 1; s < c.s + HALF; s += 2) {
    const [x, z, a] = W.at(s);
    st.solid(x, base(x, z) + 0.24, z, 4.9, 0.42, 2.25, a);
  }
  // posts at both ends, and sandbags on the edge: that is the way in
  for (const e of [-1, 1]) {
    const [x, z, a] = W.at(c.s + e * HALF);
    g.at(x, base(x, z), z, a);
    for (const k of [-1, 1]) g.box(k * 1.75, -0.7, 0, 0.13, 2.1, 0.13, '#3a2f20').box(k * 2.2, 0.52, 0, 0.7, 0.24, 0.5, '#8c7f61', 0.86, 0.75);
    g.box(0, 0.2, 0, 3.8, 0.16, 0.18, '#3a2f20');
  }
  // a storm lamp on a piece of wire at each end
  c.lamp = [-0.5, 0.5].map((e) => {
    const [x, z, a] = W.at(c.s + e * HALF * 0.9),
      y = base(x, z) - 0.02;
    g.at(x, y, z, a).box(0, 0.2, 0, 0.008, 0.2, 0.008, '#15130f').box(0, 0.095, 0, 0.12, 0.03, 0.12, '#1c1a17', 0.5, 0.5).box(0, -0.09, 0, 0.12, 0.03, 0.12, '#1c1a17');
    for (const i of [-1, 1]) for (const j of [-1, 1]) g.box(i * 0.052, 0, j * 0.052, 0.01, 0.17, 0.01, '#1c1a17');
    return [x, y, z];
  });
  g.at(0, 0, 0);
  st.mesh(g);
}

class Group {
  constructor(S, W, i, k, wait) {
    Object.assign(this, { S, W, k, i, t: wait, run: false, at: S.covers[k].s, men: [] });
    for (let j = 0; j < 3; j++) {
      const [x, z, a] = W.at(this.at + 1.5 - j * 1.5),
        q = S.stage.man(x, z, { yaw: a });
      q.m.dug = 0.18;
      q.idle = () => {};
      this.men.push(q);
      q.T.hot = rr(0.25, 0.6);
    }
  }
  get left() {
    return this.men.filter((a) => a.alive);
  }
  get alive() {
    return this.left.length > 0;
  }
  // bay by bay: they wait under a cover, and run to the next one
  update(dt, drone) {
    const S = this.S,
      W = this.W;
    if (!this.alive) return;
    this.t -= dt;
    if (!this.run && this.t < 0) {
      this.run = true;
      this.k++;
      S.note(`group ${this.i} runs to ${this.k}`);
    }
    const c = S.covers[this.k],
      to = c ? c.s : W.x(END) + 3;
    if (this.run) {
      this.at = Math.min(to, this.at + NUM.run * dt);
      if (this.at >= to) (this.run = false), (this.t = num(S, NUM.stay));
    }
    const q = S.G.q,
      [s, d] = W.near(q.p[0], q.p[2]),
      low = q.p[1] < S.G.world.base(q.p[0], q.p[2]) + 0.2,
      down = !q.dead && drone && low && d < 2,
      away = Math.abs(s - this.at);
    let j = 0;
    for (const a of this.men) {
      const m = a.m;
      if (!a.alive) continue;
      const S1 = this.at + 1.5 - j++ * 1.5,
        [x, z, h] = W.at(S1);
      // down there with them it reaches all of them. From above only what is in the open
      m.dug = down && away < 8 ? 1 : this.run ? 0.5 : 0.18;
      m.t -= dt;
      if (Math.hypot(x - m.x, z - m.z) > 0.6) a.walk(x, z, NUM.run * 1.25, dt);
      else {
        m.x = x;
        m.z = z;
        m.y = S.stage.h(x, z);
        m.pose = m.s = j === 2 ? 'aim' : 'kneel';
        m.yaw = s < S1 ? h + Math.PI : h;
      }
      // he has seen what comes round the corner
      if (down && away < num(S, NUM.sees) && Math.abs(W.at(s)[3] - W.at(S1)[3]) < 2) {
        if ((a.T.hot -= dt) < 0) {
          m.yaw = Math.atan2(q.p[0] - m.x, q.p[2] - m.z);
          m.pose = m.s = j === 2 ? 'aim' : 'kneel';
          m.burst += S.G.threats.engage(m, 'rifle', m.x + Math.sin(m.yaw) * 0.7, m.y + 1.3, m.z + Math.cos(m.yaw) * 0.7, true, dt) || 0;
        }
      } else a.T.hot = Math.min(a.T.hot + dt, 0.6);
    }
  }
}

export const DIG = {
  id: 'dig',
  name: 'inside the trench',
  cp: true,
  set(S) {
    S.sky.start(...S.def.sky.dig);
    field(S);
  },
  *run(S) {
    const G = S.G,
      W = new Way(G.world.ownLine);
    // what is left of the attack is not in it any more, except what lies there
    for (const a of S.foes || []) if (a.alive) a.m.gone = true;
    for (const v of S.U.vehicles) if (v.alive && (v.type === 'jammer' || v.type === 'nest')) (v.quiet = true), v.damage(1e4, [v.x, v.y, v.z]);
    S.covers = COVERS.map((x) => ({ s: W.x(x) }));
    // the picture after a hit down here: they lie under logs and earth, so it is seen from a little way along the trench
    S.low = (V) => {
      const m = V.who && V.who[0];
      if (!m || m.y > S.G.world.base(m.x, m.z) - 0.4) return null;
      const s = W.near(m.x, m.z)[0],
        side = V.who.reduce((k, q) => k + W.near(q.x, q.z)[0] - s, 0) > 0 ? -1 : 1, // from the end where nobody lies in front of it
        [x, z] = W.at(s + side * 3.6),
        l = [m.x, m.y + 0.5, m.z, 4.5];
      l.eye = [x, S.stage.h(x, z) + 1.15, z];
      return l;
    };
    for (const c of S.covers) cover(S, W, c);
    if (!S.ours) S.ours = line(S, false);
    for (const a of S.ours) if (a.m.x < 8) (a.m.x = 14 + (a.m.x + 40) * 0.2), (a.m.z = W.at(W.x(a.m.x))[1]);
    S.foes = [];
    G.left = num(S, NUM.drones);
    S.tilt = 12;
    S.snd.ambience({ birds: 0, wind: 0.2, muffle: 0.35 });
    S.snd.music('tense');
    S.launch = { x: 24, z: 447, yaw: Math.PI / 2, v: 11, h: 5 };
    const l = [new Group(S, W, 0, 2, num(S, NUM.stay) + num(S, NUM.first)), new Group(S, W, 1, 1, num(S, NUM.stay) * 1.6), new Group(S, W, 2, 0, num(S, NUM.stay) * 2.1)];
    S.inside = l;
    const first = () => l.filter((g) => g.alive).sort((a, b) => b.at - a.at)[0];
    S.go(
      (function* () {
        for (;;) {
          yield 0;
          for (const g of l) g.update(1 / 60, G.q.armed && !G.ops.launch.hold);
          for (const c of S.covers)
            for (const p of c.lamp) {
              const k = 0.85 + 0.15 * Math.sin(S.t * 9 + p[0]);
              // the observer's picture looks right into them: there they are only small lights
              if (S.G.obsOn) {
                S.sky.glow.add(...p, 0.12, [1.6 * k, 0.9 * k, 0.32 * k], 0.4);
                continue;
              }
              S.sky.glow.add(...p, 0.16, [4 * k, 2.3 * k, 0.8 * k], 0.5);
              S.sky.glow.add(...p, 1.5, [0.36 * k, 0.19 * k, 0.06 * k], 0.2);
            }
          // the two real lamps are where he is
          const p = G.q.p,
            n = S.covers.flatMap((c) => c.lamp).sort((a, b) => Math.hypot(a[0] - p[0], a[2] - p[2]) - Math.hypot(b[0] - p[0], b[2] - p[2]));
          for (const i of [0, 1]) {
            const L = G.fx.lights[i];
            if (L) L.position.set(n[i][0], n[i][1] - 0.15, n[i][2]), L.color.set(0xffa050), (L.distance = 9), (L.intensity = 5);
          }
        }
      })(),
    );
    S.mark(() => {
      const g = first(),
        m = g && g.left[0].m;
      return g && Math.hypot(m.x - G.q.p[0], m.z - G.q.p[2]) > 5 && { x: m.x, y: m.y + 1.1, z: m.z, label: g.run ? 'In the open' : 'Under the cover', kind: 'goal' };
    });
    G.obj = [
      ['Clear the trench', () => `<b>${l.filter((g) => g.alive).length}</b> left`],
      ['To the squad', () => ((g) => (g ? Math.max(0, Math.round(W.x(END) - g.at)) + ' m' : ''))(first())],
    ];
    if (!S.tries) {
      S.say('fr2.di.in');
      S.say('fr2.di.under', { old: 9 });
    }
    let n = 3;
    while (l.some((g) => g.alive)) {
      yield 0.05;
      const k = l.filter((g) => g.alive).length;
      if (k < n) {
        n = k;
        S.note('groups left ' + k);
        if (k) S.say(k === 2 ? 'fr2.di.two' : 'fr2.di.one', { old: 4 });
      }
      const g = first();
      if (g && g.at >= W.x(END)) {
        const [x, z] = W.at(W.x(END) + 7),
          m = g.left[0].m;
        return void S.fail('inside', { at: [x, S.stage.h(x, z), z], cam: { on: [x, S.stage.h(x, z), z], offset: [0, 1.4, 0], look: () => [m.x, m.y + 1.2, m.z], shake: 0.02, fov: 0.8 }, hit: 1 });
      }
    }
    S.goal('');
    S.marks = [];
    S.wait = true;
    if (G.left < 1) G.left = 1;
    S.snd.music('hush');
    yield 1.2;
    S.say('fr2.di.quiet');
    yield S.said;
    yield 0.8;
    for (const L of G.fx.lights) L && (L.intensity = 0);
    S.wait = false;
    return 'duel';
  },
};
