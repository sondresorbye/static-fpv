// The observer's clips for Last Light, Under the Canopy, Blind Them, The Bridge and The Front Line. One entry for each part: what an entry can hold is
// in clip.js. Block 9 has its own file (block9plan.js), because there one sees through the house.
// They show the place, not the answer: neither where the second rider sits, the hunter, the way in from the north at Colver, nor what
// happens to the wreck on the bridge, nor how large the last plane over the farm is.
import * as T from 'three';
import { pin } from './clip.js';
const line = (at, to, ...p) => Object.assign(p, { at, to }),
  // the same as a soft curve through the points
  bend = (at, to, ...p) => line(at, to, ...new T.CatmullRomCurve3(p.map((q) => new T.Vector3(...q)), false, 'centripetal').getPoints(40).map((q) => [q.x, q.y, q.z]));
// a place a few metres up in the world
const up = (G, x, z, h) => [x, G.world.height(x, z) + h, z];

// ---- Last Light ----
export const EVENING = {
  jordet: (S) => {
    const p = S.pick,
      j = S.uaz;
    // on the line from him to the jeep: s metres past him, h up
    const l = Math.hypot(j.x - p.x, j.z - p.z),
      along = (s, h) => up(S.G, p.x + ((j.x - p.x) / l) * s, p.z + ((j.z - p.z) / l) * s, h);
    return {
      len: 6,
      title: 'The fields by the farm',
      look: 'day',
      keys: [
        [0, along(l + 74, 40), along(l * 0.78, 0), 0.47],
        [6, along(l + 64, 37), along(l * 0.74, 0), 0.47],
      ],
      cues: [[0.2, (S) => ((S.told = true), S.say('ll.picture'), S.say('ll.pickup'))]], // the part does not say it again
      spots: [
        { u: p, r: 3.4, t: 0.7, col: 'own', text: 'Bram', to: [-46, -30] },
        { u: j, r: 3.4, t: 1.7, col: 'goal', ink: 'foe', text: 'The jeep', to: [46, -30] },
      ],
    };
  },
  veien: (S) => {
    if (!S.l || !S.guns) return false;
    const B = S.G.world.ruins['Farm'],
      a = S.l[0].v,
      b = S.l[1].v,
      far = [(a.x + b.x) / 2, (a.y + b.y) / 2 + 2, (a.z + b.z) / 2],
      eye = B.w(-52, 18, 31),
      // the same camera turns to the hill they come down from
      l = Math.hypot(far[0] - eye[0], far[2] - eye[2]),
      t = eye.map((v, i) => v + ((far[i] - v) * 60) / l); // as far away as the barn, or the turn would swing out
    return {
      len: 4.4,
      title: 'The farm',
      ease: 1,
      look: 'day',
      keys: [
        [0, B.w(-58, 17, 30), B.w(2, 2.5, 0), 0.4],
        [2.3, B.w(-54, 17, 31), B.w(4, 2.5, 0), 0.38],
        [3.2, eye, t, Math.min(0.3, 36 / l)],
        [4.4, eye, t, Math.min(0.28, 33 / l)],
      ],
      way: line(0.7, 1.7, B.w(-B.half - 26, 4, 0), B.w(-B.half - 8, 2.4, 0), B.w(-B.half, 1.9, 0), B.w(B.half + 2, 1.9, 0)),
      open: { in: B, x: -B.half, y: 1.9, z: 0, w: 3.8, h: 3.7, side: 1, t: 0.4 },
      tags: [{ at: B.w(-B.half, 3.6, 0), text: 'Through the barn', t: 0.7, col: 'goal', to: [-40, -70] }, { at: far, text: 'Two trucks', t: 2.9, col: 'foe', to: [0, -100] }],
      spots: [{ u: b, r: 4, t: 2.7, col: 'goal' }, { u: a, r: 4, t: 2.7, col: 'goal', up: 1.2 }],
    };
  },
  hill: (S) =>
    S.l && {
      h: pin(S.l[1].v),
      live: 1,
      corner: 1,
      len: 3.6,
      look: 'day',
      keys: [
        [0, [12, 9, -20], [0, 1.4, 3], 0.36],
        [3.6, [9, 8, -17], [0, 1.4, 3], 0.32],
      ],
      spots: [{ u: S.l[1].v, r: 3.6, t: 0.3, col: 'goal' }],
    },
  kvern: (S) => {
    const G = S.G,
      K = S.k,
      n = [];
    if (K.nest.alive) n.push({ u: K.nest, r: 3, t: 1.8, col: 'foe', text: 'Machine gun', to: [-40, 50] });
    if (K.east.alive) n.push({ u: K.east, r: 3, t: 2.1, col: 'foe', text: 'Machine gun', to: [40, 50] });
    return {
      len: 4.2,
      title: 'Colver, the gas station',
      look: 'day',
      keys: [
        [0, up(G, 60, 846, 26), up(G, 90, 746, 1), 0.52],
        [4.2, up(G, 74, 838, 27), up(G, 91, 746, 1), 0.49],
      ],
      spots: [{ at: up(G, 100, 742, 2.5), r: 8, t: 0.7, col: 'goal', text: 'The fuel tanks', to: [30, -60] }, ...n],
    };
  },
};

// ---- Under the Canopy ----
// w: { onPath, GAPS, SPAN, NEST } from canopy.js
export const WOOD = (w) => ({
  road: (S) => {
    const r = S.first,
      at = (s, side, h) => {
        const p = r.c.getPointAt(Math.min(0.999, (r.at + s) / r.len)),
          a = r.dir(r.at + s);
        return up(S.G, p.x + Math.cos(a) * side, p.z - Math.sin(a) * side, h);
      };
    return {
      len: 5,
      title: 'The forest road',
      look: 'day',
      keys: [
        [0, at(-19, 1.2, 5.2), at(3, 0, 1), 0.5],
        [5, at(-14, 0.8, 4.6), at(3, 0, 1), 0.46],
      ],
      cues: [[0.2, (S) => ((S.told = true), S.say('uc.there'), S.say('uc.hear'), S.say('uc.three'))]],
      spots: [{ u: r.v, r: 1.6, up: 0.9, t: 0.7, col: 'goal', ink: 'foe', text: 'The first of three', to: [44, -50] }],
    };
  },
  still: (S) => {
    const r = S.r;
    if (!r || r.n !== 2) return false;
    const x = r.v.x + 9,
      z = r.v.z + 6,
      a = w.onPath(r.at - 62),
      b = w.onPath(r.at - 50);
    return {
      len: 3.6,
      title: 'The footpath',
      look: 'grey',
      hide: [r.v, r.m],
      keys: [
        [0, up(S.G, a.x, a.z, 17), up(S.G, x, z, 1), 0.52],
        [3.6, up(S.G, b.x, b.z, 16), up(S.G, x, z, 1), 0.5],
      ],
      area: { at: [x, 0, z], r: 22, t: 0.6, text: 'Somewhere here', to: [0, -90] },
    };
  },
  // the last of the three gaps, and who stands behind it. Not a word about what comes from behind
  hunter: () => {
    const g = w.GAPS[2],
      c = w.CREW,
      h = { yaw: g.yaw, w: (x, y, z) => [g.x + Math.cos(g.yaw) * x + Math.sin(g.yaw) * z, g.y + y, g.z - Math.sin(g.yaw) * x + Math.cos(g.yaw) * z] };
    return {
      h,
      corner: 1,
      len: 3.4,
      title: 'The last of three gaps',
      look: 'day',
      keys: [
        [0, [2, 3.4, -15], [0, 1.4, 0], 0.4],
        [3.4, [1, 2.6, -10], [0, 1.4, 0], 0.38],
      ],
      open: { x: 0, y: g.h / 2, z: 0, w: g.w, h: g.h, t: 0.3 },
      spots: [{ at: [c.x, g.y + 1.2, c.z], r: 2.4, t: 1.1, col: 'goal', text: 'Launch crew', to: [44, -56] }],
    };
  },
  bridge: (S) => {
    if (!S.r || S.r.n !== 3) return false;
    const G = S.G,
      { SPAN: b, NEST: n } = w,
      // on the track, s metres past the bridge
      at = (s, h) => up(G, b.x + Math.sin(b.yaw) * s, b.z + Math.cos(b.yaw) * s, h);
    return {
      len: 4,
      title: 'The logging track',
      look: 'day',
      keys: [
        [0, at(-30, 3.4), at(4, 0.6), 0.5],
        [4, at(-23, 3.2), at(4, 0.6), 0.5],
      ],
      spots: [
        { at: [b.x, S.top + 0.4, b.z], r: 4, t: 0.7, col: 'goal', text: 'He has to cross here', to: [-40, 56] },
        { at: up(G, n[0], n[1], 0.8), r: 2, t: 1.6, col: 'foe', text: 'Machine gun', to: [40, -50] },
      ],
    };
  },
});

// ---- The Bridge ----
// It is dark, and then it is not: the lightning shows how many they are
const night = (S) => (G) => {
  const e = { k: 0, base: G.world.hemi.intensity };
  return {
    set() {},
    step(dt, t) {
      if (S.storm) S.storm.update(dt);
      e.t = t;
    },
    look(u) {
      const f = S.storm.flash;
      u.expo.value *= S.lit ? 0.5 + 0.8 * Math.min(1, Math.max(f, Math.exp(-Math.max(0, e.t - S.lit) * 0.25))) : 0.3;
    },
    end() {},
  };
};
export const CROSSING = (w) => ({
  first: (S) => {
    const { X, top } = w(S);
    S.lit = 0;
    S.told = false;
    return {
      len: 6.4,
      title: 'The viaduct',
      hide: [...S.col.l.map((c) => c.v), ...S.G.units.men.filter((m) => !m.own), { o: S.col.beams.m }], // they come out of the dark with the lightning
      look: 'day',
      see: night(S),
      keys: [
        [0, [X + 74, top + 17, 96], [X - 10, top - 4, -20], 0.5],
        [6.4, [X + 66, top + 19, 84], [X - 26, top - 3, -46], 0.46],
      ],
      cues: [
        [3, (S, clip) => {
          clip.bare();
          S.lit = 3;
          S.told = true; // the part does not do it again
          S.storm.strike(1.25, [X - 330, -60], 640);
          S.say('br.all', { old: 5 });
          S.say('br.wait', { old: 8 });
        }],
      ],
      spots: S.col.front ? [{ u: S.col.front.v, r: 4.4, up: 1.6, t: 3.7, col: 'goal', ink: 'foe', text: 'The first one', to: [44, 50] }] : [],
    };
  },
  last: (S) =>
    !!S.col.tail && {
      h: pin(S.col.tail.v),
      live: 1,
      corner: 1,
      len: 3.6,
      look: 'day',
      keys: [
        [0, [20, 9, -14], [0, 1.4, 1], 0.36],
        [3.6, [17, 8, -13], [0, 1.4, 1], 0.33],
      ],
      spots: [{ u: S.col.tail.v, r: 4, up: 1.6, t: 0.3, col: 'goal' }],
    },
  // where it is, and not what is about to happen to it
  banks: (S) => {
    const { X, top } = w(S),
      f = S.col.wrecks[0] || S.col.front,
      z = f ? f.v.z : 180;
    return {
      len: 3.8,
      title: 'The south end',
      look: 'grey',
      keys: [
        [0, [X + 46, top + 15, z + 34], [X, top, z - 6], 0.42],
        [3.8, [X + 42, top + 14, z + 26], [X, top, z - 6], 0.4],
      ],
      spots: [{ at: [X, top + 1.4, z], r: 5, t: 0.6, col: 'goal', text: 'The wreck blocks the road', to: [40, -56] }],
    };
  },
  marks: (S) => {
    const { X, top, Z } = w(S),
      r = S.B.ring;
    return {
      len: 4.2,
      title: 'The piers',
      look: 'grey',
      keys: [
        [0, [X + 34, top - 5, Z(5) + 16], r[0].at, 0.4],
        [1.7, [X + 33, top - 5, Z(5) + 12], r[0].at, 0.36],
        [2.6, [X + 33, top - 5, Z(5) - 12], r[1].at, 0.36],
        [4.2, [X + 34, top - 5, Z(5) - 16], r[1].at, 0.36],
      ],
      ease: 1,
      spots: [0, 1].filter((i) => r[i].hp > 0).map((i) => ({ at: r[i].at, r: 2.4, t: i ? 2.4 : 0.5, col: 'goal', text: 'Ring ' + (i + 1), to: [44, -56] })),
    };
  },
  ring: (S) => {
    const { X, top, Z, WATER, n } = w(S),
      r = S.B.ring[2],
      z = (Z(n) + Z(n + 1)) / 2;
    return {
      len: 4.4,
      title: 'The far side',
      look: 'grey',
      keys: [
        [0, [X - 74, top + 13, z + (r.at[2] - z) * 0.5 - 20], [X, top - 12, z + (r.at[2] - z) * 0.45], 0.56],
        [4.4, [X - 68, top + 11, z + (r.at[2] - z) * 0.5 + 6], [X, top - 12, z + (r.at[2] - z) * 0.45], 0.56],
      ],
      way: bend(1.3, 3, [X + 34, WATER + 8, z], [X + 4, WATER + 6.5, z], [X - 14, WATER + 7, z], [X - 26, WATER + 7.5, z + (r.at[2] - z) * 0.4], [X - 20, r.at[1], r.at[2]], [r.at[0] - 1, r.at[1], r.at[2]]),
      open: { x: X, y: WATER + 6.5, z, w: 15, h: 9, side: 1, t: 1 },
      spots: [{ at: r.at, r: 2.4, t: 0.5, col: 'goal', text: 'The last ring', to: [-40, -60] }],
    };
  },
});

// ---- The Last Bus ----
// Back over the town, from the bus to the road out: the three lie on one line. From now on he sees one street at a time
export const TOWN = (at, N) => ({
  way: (S) => {
    const G = S.G,
      y = (n, h) => G.world.height(at(n, 0)[0], at(n, 0)[2]) + h,
      p = (n, h) => at(n, y(n, h)),
      b = S.bus.v;
    return {
      len: 7.6,
      title: 'Ostrey',
      look: 'day',
      ease: 1,
      keys: [
        [0, p([98, 60], 21), p([107, 96], 1), 0.5],
        [2.1, p([97, 56], 24), p([106, 94], 1), 0.5],
        [4.7, p([66, 78], 66), p([-6, -16], 0), 0.46],
        [7.6, p([44, 176], 60), p([-16, 96], 0), 0.46],
      ],
      cues: [[0.3, (S) => ((S.shown = true), S.say('lb.eleven'))]],
      spots: [
        { u: b, r: 7.2, t: 0.5, col: 'own', text: 'The bus', to: [-64, -40] },
        { at: p([-12, -12], 2), r: 15, t: 3.7, col: 'goal', text: 'The square', to: [56, -60] },
        { at: p(N.gate, 3), r: 9, t: 6.1, col: 'goal', text: 'The road out', to: [-50, -56] },
      ],
    };
  },
  bell: (S) => {
    const b = S.town.at.belfry;
    return {
      len: 4,
      title: 'The bell tower',
      look: 'day',
      keys: [
        [0, [b[0] + 27, b[1] + 9, b[2] + 33], [b[0], b[1] - 1, b[2]], 0.4],
        [4, [b[0] + 20, b[1] + 8, b[2] + 35], [b[0], b[1] - 1, b[2]], 0.36],
      ],
      hide: [S.sniper.m],
      open: { x: b[0], y: b[1] + 1.6, z: b[2] + 3.2, w: 2.4, h: 3.2, t: 0.8, side: 0 },
      way: line(1.1, 2.6, [b[0] + 4, b[1] + 1.5, b[2] + 24], [b[0], b[1] + 1.5, b[2] + 9], [b[0], b[1] + 1.5, b[2] + 1]),
      tags: [{ at: [b[0], b[1] + 3.4, b[2] + 3.2], text: 'In from the back', t: 1.1, col: 'goal', to: [56, -50] }],
    };
  },
  // the street and the hall, not where they sit: finding them is the job
  market: (S) => {
    const p = (n, h) => at(n, S.G.world.height(at(n, 0)[0], at(n, 0)[2]) + h);
    return {
      len: 4.6,
      title: 'Market Street',
      look: 'day',
      keys: [
        [0, p([-4, -4], 36), p([-56, 16], 0), 0.62],
        [4.6, p([-10, -1], 35), p([-62, 19], 0), 0.58],
      ],
      hide: [...S.mktA.men, ...S.mktB.men].map((a) => a.m),
      spots: [{ u: S.bus.v, r: 7.2, t: 0.3, col: 'own', text: 'The bus', to: [60, -40] }],
      tags: [
        { at: p([-68, 14], 2), text: 'Market Street', t: 1.3, col: 'goal', to: [-60, -60] },
        { at: p([-66, 29.5], 9), text: 'The roof stops shells', t: 2.3, col: 'goal', to: [70, -56] },
      ],
    };
  },
  hunter: (S) => {
    const p = (n, h) => at(n, S.G.world.height(at(n, 0)[0], at(n, 0)[2]) + h);
    return {
      len: 4.2,
      title: 'Gate Road',
      look: 'day',
      keys: [
        [0, p([-52, -22], 62), p([-84, 42], 0), 0.74],
        [4.2, p([-48, -12], 66), p([-80, 54], 0), 0.76],
      ],
      spots: [
        { u: S.bus.v, r: 7.2, t: 0.3, col: 'own', text: 'The bus', to: [-60, -40] },
        { at: p([-68, 98], 2), r: 9, t: 1.8, col: 'goal', text: 'The last corner', to: [60, -46] },
      ],
    };
  },
  // from outside: what you have to do, once
  gate: (S) => {
    const g = S.town.at.gate,
      o = (x, y, z) => [g[0] + x, g[1] + y, g[2] + z];
    return {
      len: 5.2,
      title: 'The gate',
      look: 'day',
      keys: [
        [0, o(9, 7.5, 36), o(-0.5, 3, 4), 0.46],
        [5.2, o(6.5, 7, 35), o(-0.5, 3, 4), 0.43],
      ],
      way: line(1, 3.4, o(0, 4.1, 0), o(0, 4.1, 5), o(-2.4, 3.9, 11), o(-4.6, 3.2, 14), o(-4.2, 2.3, 16), o(-2, 1.7, 13), o(0, 1.4, 4.4)),
      tags: [{ at: o(0, 1.4, 3.3), text: 'Hit it here', t: 3.2, col: 'goal', to: [60, -40] }],
    };
  },
});

// ---- The Front Line ----
export const LINE = {
  // x: the middle of the lane where the first gun is. own, foe: our end of it and theirs
  start: (G, x, own, foe) => ({
    len: 6,
    title: 'The front',
    look: 'day',
    keys: [
      [0, up(G, x + 40, own + 78, 48), up(G, x, own * 0.45 + foe * 0.55, 0), 0.46],
      [6, up(G, x + 26, own + 64, 44), up(G, x, own * 0.45 + foe * 0.55, 0), 0.43],
    ],
    cues: [
      [0.3, () => {
        // what the part begins with, said here. The battle, and with it his radio, stands still
        const q = G.front.queue.shift();
        G.msgs.length = G.later.length = 0;
        G.showMsgs();
        if (q) G.ops.radio.say(q.ids, { rank: q.rank, wait: 0.1, who: q.who });
      }],
    ],
    tags: [{ at: up(G, x, own, 1), text: 'Our trench', t: 0.7, col: 'own', to: [-60, -44] }],
    area: { at: [x, 0, foe], r: 24, t: 1.8, text: 'Their machine gun, somewhere here', to: [0, -80] },
  }),
  // what a part is about, the first time it is asked for. m: a mark of the request
  part: (G, m) => {
    const u = m.u && m.u.o ? m.u : null,
      p = () => (u ? [u.x, u.y + 1, u.z] : [m.x, G.world.height(m.x, m.z) + 1, m.z]),
      a = G.ops.cut.stand(p(), G.base).toArray(),
      r = u ? 6 : Math.min(12, m.r || 9), // half of what the picture has to hold, m
      fov = (k) => Math.min(1, 2 * Math.atan((r * k) / Math.hypot(...p().map((v, i) => v - a[i]))));
    return {
      corner: 1,
      len: 3.6,
      look: 'day',
      live: 1,
      keys: () => [
        [0, a, p(), fov(1.25)],
        [3.6, [a[0], a[1] - 1.5, a[2]], p(), fov(1.1)],
      ],
      ...(u ? { spots: [{ u, r: 4, up: 1.5, t: 0.3, col: 'goal' }] } : { area: { at: p(), r, t: 0.3 } }),
    };
  },
};

// ---- Blind Them ----
// An aircraft as something a clip can follow
const craft = (a) => ({
  get x() {
    return a.p[0];
  },
  get y() {
    return a.p[1];
  },
  get z() {
    return a.p[2];
  },
  get yaw() {
    return a.yaw;
  },
});
// In the corner, from beside and behind it, because a plane that stands still in the air is no plane
const beside = (a, o) => ({
  h: pin(craft(a)),
  live: 1,
  corner: 1,
  len: 3.8,
  look: 'day',
  keys: [
    [0, [o.r, o.r * 0.3, -o.r * 0.75], [0, 0, 0], o.fov],
    [3.8, [o.r * 0.9, o.r * 0.24, -o.r * 0.4], [0, 0, 0], o.fov],
  ],
  spots: [{ u: craft(a), up: 0, r: o.m, t: 0.3, col: 'goal' }, ...(o.also || [])],
});
export const SKY = (farm) => {
  const at = (S, x, z, h) => up(S.G, farm[0] + x, farm[1] + z, h),
    // our people, from the yard
    ours = (S, t) => S.crew.map((m, i) => ({ u: m, r: 1.3, up: 0.9, t: t + i * 0.4, col: 'own', text: ['Odell', 'Bram'][i], to: [i ? 44 : -44, -34] }));
  return {
    // who it is about, and then what looks at them. It hangs still, so it can stand still
    eye: (S) => {
      const p = S.hunt.a.p,
        a = at(S, 9, 15, 6),
        l = Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]),
        far = a.map((v, i) => v + ((p[i] - v) * 40) / l);
      return {
        len: 6.6,
        title: 'The farm',
        ease: 1,
        look: 'day',
        keys: [
          [0, at(S, 10, 16, 6.5), at(S, 1, 0, 1), 0.42],
          [3, at(S, 9.4, 15.4, 6.2), at(S, 1, 0, 1), 0.38],
          [4.4, a, far, Math.max(0.05, 9 / l)],
          [6.6, a, far, Math.max(0.04, 7 / l)],
        ],
        spots: [...ours(S, 0.7), { u: craft(S.hunt.a), up: 0, r: 1.6, t: 4.2, col: 'goal', ink: 'foe', text: 'Their eyes', to: [46, -34] }],
      };
    },
    wing: (S) => S.hunt.a.alive && beside(S.hunt.a, { r: 15, fov: 0.42, m: 2.6 }),
    // both of them, and that the small one goes round the other. Not what it does when it hears you
    escort: (S) => {
      const h = S.hunt.air.h;
      if (!S.hunt.a.alive || !h) return false;
      // from the other side of the plane, so that both are in it all the time
      const see = () => {
        const p = S.hunt.a.p,
          d = p.map((v, i) => v - h.p[i]),
          l = Math.hypot(...d) || 1;
        return [p.map((v, i) => v + (d[i] / l) * 13 + [2, 3.5, 2][i]), p.map((v, i) => v - (d[i] / l) * 6)];
      };
      return {
        ...beside(S.hunt.a, { r: 13, fov: 0.4, m: 2.4, also: [{ u: craft(h), up: 0, r: 1.4, t: 0.9, col: 'foe' }] }),
        h: undefined,
        keys: () => [[0, ...see(), 0.4], [3.8, ...see(), 0.4]],
      };
    },
    // only what is left to lose. What comes is seen when it comes
    big: (S) => ({
      len: 3.8,
      title: 'The farm',
      hide: [{ o: S.hunt.a.g }],
      look: 'day',
      keys: [
        [0, at(S, -26, 40, 22), at(S, 0, -4, 1), 0.5],
        [3.8, at(S, -16, 28, 14), at(S, 0, -2, 1), 0.42],
      ],
      spots: ours(S, 0.6),
    }),
  };
};
