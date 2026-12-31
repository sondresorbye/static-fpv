// The pilot of The Long Wire, for Node (pilot.mjs, whole.mjs) and for Chrome (film.mjs, stills.mjs). The hands, the eyes and the mistakes are those of High
// Rise: the first half of test/tower/pilot.mjs is read in before this. Here is only where he wants to go.
// He flies a line, not points: he looks half a second ahead along it and keeps his speed through the openings. A line is [x, y, z, metres a second there]
const gy = (x, z) => G.world.height(x, z);
let LINE = [],
  at0 = 0, // how far along it he is
  legs = [],
  offs = [];
const ROUTES = {
  // through the wood: over the ground, between the stacks of timber
  wood: (v) => [[-269, 1.8, -812, 16], [-269, 1.7, -834, 15], [-268.2, 1.4, -845, 14], [-270.4, 1.4, -858, 13], [-267.2, 1.4, -871, 12]].map(([x, y, z, s]) => [x, gy(x, z) + y, z, s * v]),
  // from in front of the barn to the jammer: the middle of every opening
  // the clock asks for about 30 km/h on average: faster in the open, and what the stairs allow
  house: (v0) => {
    const v = v0 * +(globalThis.PACE || 1.22);
    const W = G.camp.stage.way,
      r = G.camp.stage.rack,
      [win, back, gap, door, hall, stairs, a, b, c, d] = W,
      f = door.y - door.h / 2,
      m = (o, s, y = o.y) => [o.x, y, o.z, s * v];
    return [[-266.4, win.y - 0.1, win.z + 6, 7.5 * v], m(win, 6.8), m(back, 7), m(gap, 8.5, gap.y - 0.2), [door.x, door.y + 0.1, door.z + 6, 8 * v], m(door, 7), m(hall, 6.8), [stairs.x, f + 1.3, stairs.z + 5.6, 6.4 * v], [stairs.x, f + 4.35, stairs.z - 1.2, 6.2 * v], m(a, 6.4), m(b, 6.4), m(c, 6.4), m(d, 5), [d.x + 0.9, d.y, d.z - 1.5, 3.6 * v], [r.x, r.y, r.z, 6 * v]]; // through the last door, then round to the right and at it
  },
  best: (v) => [...ROUTES.wood(v), ...ROUTES.house(v)],
  // the wide gate of the barn, round the wall in it and out at the back
  wide: (v) => {
    const h = ROUTES.house(v),
      y = h[1][1] - 0.6;
    return [...ROUTES.wood(v), [-273.8, y, -888, 6 * v], [-273.8, y, -899, 4 * v], [-271.2, y, -905.2, 2.4 * v], [-268, y, -905, 2.4 * v], ...h.slice(2)];
  },
  // round a tree on the way, all the way round, and on
  loop: (v) => {
    const t = [...G.world.trunks.m.values()].flat().filter((t) => t.h > 3 && t.z < -850 && t.z > -868).sort((a, b) => Math.hypot(a.x + 268, a.z + 860) - Math.hypot(b.x + 268, b.z + 860))[0],
      c = [];
    for (let i = 0; i <= 14; i++) c.push([t.x + 1.8 * Math.sin((i * Math.PI) / 5), gy(t.x, t.z) + 1.8, t.z + 1.8 * Math.cos((i * Math.PI) / 5), 3 * v]);
    return [...ROUTES.wood(v).slice(0, 3), ...c, ...ROUTES.wood(v).slice(4), ...ROUTES.house(v)];
  },
  // for the film: out of the barn, a look back at the fiber, and then all the way round the barn until it breaks
  round: (v) => {
    const y = gy(-266, -912) + 1.8;
    return [...ROUTES.wood(v), ...ROUTES.house(v).slice(0, 3), [-264, y, -911.5, 4 * v], [-260.2, y, -909, 4 * v], [-259.6, y, -897, 6 * v], [-262, y, -893.5, 5 * v], [-268, y, -893, 6 * v], [-277, y, -893.6, 6 * v], [-280, y, -897, 5 * v], [-280, y, -908, 5 * v], [-270, y, -910, 5 * v], [-262, y, -910, 5 * v]];
  },
};
function route(l) {
  LINE = [[...me0(), 6], ...l];
  legs = LINE.slice(1).map((p, i) => len(sub(p.slice(0, 3), LINE[i].slice(0, 3))));
  // how far beside the middle of each opening he goes. One standard deviation: 25 cm for one who knows it, 45 for a beginner
  offs = LINE.map(() => [gauss() * K.aim * 0.95, gauss() * K.aim * 0.5]);
  offs[0] = [0, 0];
  at0 = 0;
  old.length = 0;
}
const me0 = () => G.q.p.slice();
// the place s metres along the line, and how fast he wants to be there
function on(s) {
  let i = 0;
  while (i < legs.length - 1 && s > legs[i]) s -= legs[i++];
  const k = Math.max(0, Math.min(1, s / (legs[i] || 1))),
    a = LINE[i],
    b = LINE[i + 1],
    m = (j) => a[j] + (b[j] - a[j]) * k;
  return { p: [m(0) + offs[i][0] + (offs[i + 1][0] - offs[i][0]) * k, m(1) + offs[i][1] + (offs[i + 1][1] - offs[i][1]) * k, m(2)], v: m(3), i };
}
const begin = (name) => route(ROUTES[name](K.v));
function follow() {
  see();
  // where along the line he is: the nearest place, never backwards
  let b = 1e9,
    s0 = at0;
  for (let s = at0; s < at0 + 3; s += 0.1) {
    const d = len(sub(on(s).p, me.p));
    if (d < b) (b = d), (s0 = s);
  }
  at0 = s0;
  const v = len(me.v),
    here = on(at0),
    want = Math.min(here.v, on(at0 + 0.35 * v + 0.6).v + 1.2, on(at0 + 2.5 + v * 0.5).v + 3),
    a = on(at0 + Math.max(1.1, v * 0.33)).p,
    look = on(at0 + Math.max(2.2, v * 0.7)).p,
    d = sub(a, me.p),
    l = len(d) || 1,
    off = sub(here.p, me.p);
  fly([(d[0] / l) * want + off[0] * 1.6, (d[1] / l) * want + off[1] * 2.2, (d[2] / l) * want], sub(look, me.p), { k: 3.6, lean: 16 });
}
const done = () => at0 > legs.reduce((a, b) => a + b, 0) - 0.3;
function sticks() {
  if (!G.q.dead && !G.ops.launch.hold && G.fibre.gone < 0) {
    if (G.sent !== globalThis.mySent) {
      globalThis.mySent = G.sent;
      const n = globalThis.WAYNAME || 'best';
      G.q.p[2] < -875 ? route(ROUTES.house(K.v)) : begin(n);
    }
    if (!G.q.armed) st.r = st.p = st.y = st.t = 0;
    else follow(), hands();
  } else st.r = st.p = st.y = st.t = 0;
}
function step() {
  G.input.poll();
  sticks();
  if (globalThis.after) globalThis.after();
  G.fly(1 / 60);
}
