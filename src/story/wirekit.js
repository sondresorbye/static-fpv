// The things of The Long Wire that somebody has built and that can be hit: made here so that the test and the mission have the same.
import { Geo } from '../util.js';
// A jammer indoors: a rack of amplifiers with fans and cables, and three aerials that go up to the ceiling. at: place on the floor and heading
export function jammer(st, at) {
  const g = new Geo();
  g.box(0, 0.06, 0, 1.5, 0.12, 0.8, '#3a3d38');
  for (const [x, c] of [[-0.45, '#4c5548'], [0.3, '#454d42']]) {
    g.box(x, 0.85, 0, 0.66, 1.5, 0.62, c);
    for (let i = 0; i < 5; i++) {
      g.box(x, 0.28 + i * 0.27, 0.32, 0.56, 0.21, 0.03, i % 2 ? '#23272a' : '#2d3230');
      for (let k = 0; k < 3; k++) g.box(x - 0.18 + k * 0.08, 0.28 + i * 0.27, 0.34, 0.035, 0.035, 0.02, k === 0 ? '#e8a13c' : '#7d8a86');
      g.box(x + 0.16, 0.28 + i * 0.27, 0.34, 0.17, 0.13, 0.015, '#14171a');
    }
  }
  for (const [x, h] of [[-0.6, 2.5], [-0.05, 2.75], [0.5, 2.6]]) {
    g.box(x, 1.6 + (h - 1.6) / 2, -0.1, 0.07, h - 1.6, 0.07, '#b9bcb4');
    g.box(x, h - 0.25, -0.1, 0.16, 0.5, 0.16, '#d7d8ce');
  }
  const m = st.mesh(g, at);
  m.cols = [st.solid(at[0], at[1], at[2], 1.5, 1.65, 0.7, at[3] || 0), st.solid(at[0], at[1] + 1.65, at[2], 1.3, 1.1, 0.25, at[3] || 0)];
  return m;
}

// What is left of it: one half stands open and leans, the other has come apart over the floor, and the aerials are down. Pale where the metal is torn
export function wreck(st, at) {
  const g = new Geo(),
    A = '#5b6456',
    IN = '#8f928b',
    T = '#c4c6bd',
    B = '#2a2a28';
  g.at(0, 0, 0).box(0, 0.06, 0, 1.5, 0.12, 0.8, '#4a4a44');
  // left: the frame, with three of its five drawers blown out
  g.at(-0.5, 0, -0.05, 0.12, -0.14, 0.13);
  for (const [x, z] of [[-0.3, -0.28], [0.3, -0.28], [-0.3, 0.28], [0.3, 0.28]]) g.box(x, 0.8, z, 0.06, 1.45, 0.06, A);
  g.box(0, 0.8, -0.3, 0.6, 1.4, 0.03, B).box(0, 1.5, 0, 0.62, 0.05, 0.56, A).box(0, 0.28, 0, 0.56, 0.22, 0.5, IN).box(0.04, 1.08, 0.08, 0.54, 0.2, 0.5, IN).box(0.04, 1.08, 0.34, 0.5, 0.18, 0.02, B);
  g.at(-0.98, 0.75, 0.42, 1.15, 0, 0.16).box(0, 0, 0, 0.62, 1.4, 0.03, A).box(0.2, 0.3, 0.02, 0.3, 0.5, 0.02, T);
  // right: torn open from inside, its plates bent out like petals
  for (const [x, y, z, a, p, r, w, h] of [[0.1, 0.55, 0.3, 0.5, 0.75, 0.1, 0.5, 0.9], [0.66, 0.6, 0.1, 1.3, -0.5, 0.3, 0.55, 1], [0.35, 0.65, -0.36, 0, -0.35, -0.1, 0.62, 1.2], [0.42, 0.24, 0.62, 0.2, 1.35, 0.2, 0.5, 0.5]])
    g.at(x, y, z, a, p, r).box(0, 0, 0, w, h, 0.03, A).box(0, h / 2 - 0.05, 0.005, w * 0.9, 0.09, 0.035, T).box(w * 0.2, 0, 0.02, w * 0.3, h * 0.5, 0.01, B);
  g.at(0.34, 0.3, 0, 0.3, 0.1, -0.1).box(0, 0, 0, 0.5, 0.3, 0.44, B).box(0, 0.17, 0, 0.44, 0.03, 0.4, IN);
  // drawers and fans on the floor, and the aerials over all of it
  for (const [x, z, a, r] of [[-0.9, 1.1, 0.7, 0.06], [0.7, 1.35, -0.5, -0.05], [1.5, 0.5, 1.2, 0.3], [-1.6, 0.4, 0.2, -0.2]]) g.at(x, 0.12, z, a, 0, r).box(0, 0, 0, 0.55, 0.2, 0.46, IN).box(0, 0, 0.24, 0.5, 0.17, 0.02, B).box(0.1, 0.11, 0, 0.3, 0.03, 0.3, T);
  g.at(-0.2, 0.62, 0.75, 0.9, 0, 1.25).box(0, 0, 0, 0.07, 1.9, 0.07, '#b9bcb4').box(0, 0.8, 0, 0.16, 0.5, 0.16, '#d7d8ce');
  g.at(0.9, 0.5, 0.2, -0.4, 0.5, -0.9).box(0, 0, 0, 0.07, 1.7, 0.07, '#b9bcb4').box(0, 0.7, 0, 0.16, 0.5, 0.16, '#d7d8ce');
  const m = st.mesh(g, at);
  m.visible = false;
  return m;
}
// A machine on a small trailer that makes smoke: a tank, a burner and a wide mouth, which points up at a slant
export function smoker(st, at) {
  const g = new Geo();
  g.box(0, 0.45, 0, 1.2, 0.12, 2.3, '#2c2d29').cyl(0, 0.95, -0.45, 0.42, 1.2, '#626a50', 14, 'z').box(0, 0.8, 0.65, 0.8, 0.6, 0.7, '#4b523e');
  for (const s of [-1, 1]) g.cyl(s * 0.68, 0.34, -0.1, 0.34, 0.18, '#1c1c1a', 14, 'x');
  g.at(0, 1.35, 0.85, 0, 0.7, 0).cyl(0, 0.2, 0, 0.24, 0.9, '#3a3631', 12).cyl(0, 0.68, 0, 0.32, 0.12, '#c96a2c', 12);
  const m = st.mesh(g, at);
  m.cols = [st.solid(at[0], at[1], at[2], 1.3, 1.7, 2.4, at[3] || 0)];
  return m;
}

// A generator on two wheels, with its cables. at: place on the ground and heading
export function generator(st, at) {
  const g = new Geo();
  g.box(0, 0.95, 0, 1.25, 1.05, 2.1, '#59614a').box(0, 1.52, 0, 1.15, 0.1, 1.9, '#4b523e').box(0, 0.4, 0, 1, 0.12, 2.5, '#2c2d29');
  for (const s of [-1, 1]) {
    g.cyl(s * 0.72, 0.36, 0, 0.36, 0.2, '#1c1c1a', 14, 'x');
    for (let i = 0; i < 6; i++) g.box(s * 0.635, 0.75 + i * 0.11, -0.45, 0.03, 0.06, 0.8, '#2f342a');
  }
  g.cyl(0.35, 1.85, -0.6, 0.06, 0.7, '#3a3631', 8).box(0, 0.42, 1.55, 0.1, 0.1, 0.8, '#2c2d29').box(-0.25, 1.1, 1.06, 0.5, 0.4, 0.05, '#23272a').box(-0.36, 1.18, 1.09, 0.06, 0.06, 0.03, '#e8a13c');
  const m = st.mesh(g, at);
  m.cols = [st.solid(at[0], at[1], at[2], 1.3, 1.6, 2.2, at[3] || 0)];
  return m;
}
// A leaf that turns on its hinge: the steel gate in the palisade and the door of the house. o: x, y, z of the hinge, w, h, col.
// shut: 0 open, 1 closed. set(k) says where it is going, and it can only be run into when it is all the way there.
export class Leaf {
  constructor(st, o) {
    const g = new Geo(),
      { w, h, col } = o;
    g.box(w / 2, h / 2, 0, w, h, 0.06, col);
    for (const y of [0.12, 0.5, 0.88]) g.box(w / 2, h * y, 0.045, w * 0.96, 0.1, 0.05, o.rib || '#4a4d48');
    g.box(w - 0.14, h * 0.45, 0.07, 0.06, 0.2, 0.06, '#1f2120');
    this.st = st;
    this.o = o;
    this.m = st.mesh(g, [o.x, o.y, o.z, 0]);
    this.c = st.solid(o.x + w / 2, o.y, o.z, w, h, 0.12);
    this.y = [this.c.y0, this.c.y1];
    this.k = this.to = o.shut ? 1 : 0;
    this.put();
  }
  set(k) {
    this.to = k;
  }
  put() {
    const e = this.k * this.k * (3 - 2 * this.k);
    this.m.rotation.y = (1 - e) * (this.o.open || -1.9);
    const on = this.k > 0.97;
    [this.c.y0, this.c.y1] = on ? this.y : [-999, -999];
  }
  update(dt) {
    if (this.k === this.to) return;
    const d = dt / (this.o.sec || 1.4);
    this.k = this.to > this.k ? Math.min(1, this.k + d) : Math.max(0, this.k - d);
    this.put();
  }
}
// The mast of the big jammer, beside its truck: a lattice with panels at the top, and what falls when it is hit
export function mast(st, at, h = 11) {
  const g = new Geo();
  for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [0.35, 0.35], [-0.35, 0.35]]) g.box(x, h / 2, z, 0.07, h, 0.07, '#8f938b');
  for (let y = 0.6; y < h; y += 0.9) g.box(0, y, -0.35, 0.7, 0.04, 0.04, '#7d8179').box(0, y, 0.35, 0.7, 0.04, 0.04, '#7d8179').box(-0.35, y, 0, 0.04, 0.04, 0.7, '#7d8179').box(0.35, y, 0, 0.04, 0.04, 0.7, '#7d8179');
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    g.at(Math.sin(a) * 0.65, h - 1.1, Math.cos(a) * 0.65, a).box(0, 0, 0, 0.75, 1.9, 0.14, '#c9cbc2').box(0, 0, 0.09, 0.6, 1.7, 0.04, '#e0e1d8').at(0, 0, 0);
  }
  const m = st.mesh(g, at);
  m.cols = [st.solid(at[0], at[1], at[2], 0.8, h, 0.8)];
  return m;
}
// For the observer's clip: one of ours hangs on its fiber, the red drone comes down and through it, and ours falls. reel, craft: where the two ends are.
// CUT: when, in seconds. The red one is the hunter of the game (threatfx.js), which nobody uses while the mission stands still
export class Demo {
  constructor(S, reel, craft) {
    const st = S.stage,
      d = new Geo(),
      f = new Geo();
    d.box(0, 0, 0, 0.14, 0.09, 0.36, '#2b2e2c').box(0, -0.1, 0, 0.11, 0.1, 0.34, '#5c6146').box(0, -0.06, 0.26, 0.13, 0.13, 0.13, '#c9c4b0');
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) d.box(a * 0.11, 0, b * 0.11, 0.18, 0.03, 0.18, '#1a1b1c').cyl(a * 0.21, 0.05, b * 0.21, 0.13, 0.008, '#6d6f6a', 10);
    f.box(0, 0, 0.5, 0.035, 0.035, 1, '#f2f4ee');
    Object.assign(this, { S, a: reel, b: craft, mid: reel.map((c, i) => (c + craft[i]) / 2), craft: st.mesh(d, [...craft, 0]), f: [st.mesh(f, [0, 0, 0, 0]), st.mesh(f, [0, 0, 0, 0])] });
    this.red = { x: this.mid[0], y: this.mid[1] + 9, z: this.mid[2], alive: true };
    this.show(false);
  }
  show(on) {
    this.craft.visible = this.f[0].visible = this.f[1].visible = on;
  }
  // a piece of fiber from p to q
  span(m, p, q) {
    m.position.set(...p);
    m.lookAt(...q);
    m.scale.z = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  }
  play() {
    const G = this.S.G,
      H = G.threats.fx.hunter,
      CUT = 2.5,
      { a, b, mid, red } = this,
      from = [mid[0] - 5, mid[1] + 10, mid[2] + 3],
      floor = G.world.height(b[0], b[2]) + 0.15;
    let cut = false,
      on = true;
    this.show(true);
    return {
      set() {},
      step: (dt, t) => {
        const s = (t - CUT) / 1.5, // -1 up there, 0 at the fiber
          k = Math.max(-1, s),
          e = k < 0 ? k * k : -k * k * 0.5 - k * 0.2; // steep down, flatter out
        red.x = mid[0] + (mid[0] - from[0]) * k;
        red.z = mid[2] + (mid[2] - from[2]) * k;
        red.y = mid[1] + (k < 0 ? (from[1] - mid[1]) * e : -e * 5);
        H.visible = on;
        H.position.set(red.x, red.y, red.z);
        H.rotation.set(-0.7 * (k < 0 ? -k : 0) - 0.25, Math.atan2(from[0] - mid[0], from[2] - mid[2]), 0, 'YXZ');
        this.S.sky.glow.add(red.x, red.y + 0.1, red.z, 0.22, [3, 0.2, 0.1], 0.7);
        this.S.sky.glow.add(red.x, red.y + 0.1, red.z, 0.8, [0.3, 0.016, 0.008], 0.7);
        const l = Math.max(0, t - CUT);
        if (l && !cut) {
          cut = true;
          for (let i = 0; i < 26; i++) G.fx.emit(...mid, (Math.random() - 0.5) * 7, Math.random() * 4, (Math.random() - 0.5) * 7, 0.05, 0.02, 0.5 + Math.random() * 0.4, [8, 7, 5], [3, 1.4, 0.5], 1, { add: 1, g: 9, drag: 0.6, wind: 0, fade: 0 });
          this.S.stage.flash(...mid, 1.2);
        }
        const c = [b[0], Math.max(floor, b[1] - 4.9 * Math.max(0, l - 0.25) ** 2), b[2] - Math.min(1.2, l)],
          low = Math.max(G.world.height(mid[0], mid[2]) + 0.05, mid[1] - 3 * l * l);
        this.craft.position.set(...c);
        this.craft.rotation.set(Math.min(0.5, l), 0, Math.min(2.4, Math.max(0, l - 0.25) * 3));
        this.span(this.f[0], a, [mid[0], low, mid[2] + Math.min(1.5, l * 2)]);
        this.span(this.f[1], c, [mid[0], low, mid[2] - Math.min(1.5, l * 2)]);
      },
      end: () => {
        on = H.visible = false;
        this.show(false);
      },
    };
  }
}
// Six drones of ours in one shape, seen from far away. They go up together
export function flight(st, at, seed) {
  const g = new Geo();
  for (let i = 0; i < 6; i++) {
    const x = ((i % 3) - 1) * 3.4 + ((seed * 7 + i * 13) % 5) * 0.3,
      z = (i > 2 ? 2.2 : -2.2) + ((seed * 3 + i * 5) % 4) * 0.35,
      y = ((seed * 5 + i * 11) % 6) * 0.22;
    g.box(x, y, z, 0.12, 0.08, 0.32, '#2b2e2c').box(x, y - 0.09, z, 0.09, 0.09, 0.3, '#5c6146');
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.box(x + a * 0.1, y, z + b * 0.1, 0.16, 0.025, 0.16, '#1a1b1c').cyl(x + a * 0.19, y + 0.045, z + b * 0.19, 0.12, 0.006, '#6d6f6a', 10);
  }
  const m = st.mesh(g, at);
  m.visible = false;
  return m;
}
// What the big jammer does to every radio here: a dry tearing hum that is always there, until it is not
export class Hum {
  constructor(G) {
    this.G = G;
    this.k = 0;
  }
  set(k) {
    this.k = k;
  }
  update(quiet) {
    const S = this.G.snd;
    if (!S.on) return;
    const X = S.x;
    if (!this.n) {
      if (!this.k) return;
      const b = X.createBufferSource(),
        f = X.createBiquadFilter(),
        o = X.createOscillator(),
        a = X.createGain(),
        g = X.createGain();
      b.buffer = S.nb;
      b.loop = true;
      f.type = 'bandpass';
      f.frequency.value = 1900;
      f.Q.value = 1.4;
      o.type = 'square';
      o.frequency.value = 47;
      a.gain.value = 0.5;
      g.gain.value = 0;
      const m = X.createGain();
      m.gain.value = 0.5;
      o.connect(m).connect(a.gain);
      b.connect(f).connect(a).connect(g).connect(S.m);
      b.start();
      o.start();
      this.n = { b, o, g };
    }
    this.n.g.gain.setTargetAtTime(quiet ? 0 : this.k * 0.05, X.currentTime, this.k ? 0.3 : 0.02);
  }
  stop() {
    if (!this.n) return;
    this.n.b.stop();
    this.n.o.stop();
    this.n.g.disconnect();
    this.n = null;
  }
}
