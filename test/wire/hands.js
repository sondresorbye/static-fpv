// The pilot of The Long Wire, for Node (pilot.mjs) and for Chrome (film.mjs). The hands, the eyes and the mistakes are those of High Rise: the first half of
// test/tower/pilot.mjs is read in before this. Here is only where he wants to go.
// Places are world x, metres above the ground, z. v: metres a second on the way there. r: how near counts. look: where he looks. hold: seconds he hangs there
const gy = (x, z) => G.world.height(x, z);
let SCRIPT = [],
  seq = 0,
  held = 0,
  thinking = 0;
const HB = () => -946;
const ROUTES = {
  // the straight way. Upstairs heights are above the ground at the front door
  best: (v = 1) => [
    [-269, 1.9, -818, 9 * v, 3], [-269, 1.9, -836, 7 * v, 1.5], [-267.6, 1.9, -848, 6 * v, 1], [-271, 1.9, -860, 5 * v, 1], [-266.8, 1.9, -873, 5 * v, 1], [-266.4, 2.2, -888, 4 * v, 0.9], [-266.4, 2.27, -895, 2.6 * v, 0.35],
    [-266.4, 2, -902, 3 * v, 0.7], [-266.35, 1.5, -908, 3 * v, 0.6], [-266, 1.6, -916, 3.5 * v, 0.6], [-266, 1.6, -924, 3 * v, 0.7], [-267.8, 1.3, -934, 4 * v, 1],
    [-268.6, 1.4, -938.4, 2 * v, 0.3], [-268.6, 1.35, -942.5, 2 * v, 0.5], [-268.35, 2.7, -945.4, 1.7 * v, 0.45], [-268.3, 4.55, -949.3, 1.7 * v, 0.4],
    [-267.6, 4.6, -950.3, 1.3 * v, 0.4, [1, 0, 0]], [-264.8, 4.6, -950.2, 1.8 * v, 0.6, [1, 0, 0.3]], [-263.8, 4.5, -946.4, 1.8 * v, 0.5, [1, 0, 0.4]], [-261.2, 4.4, -945.4, 1.6 * v, 0.6, [1, 0, 0.6]], [-259, 4.3, -943.1, 5, 0.1],
  ],
  // the wide openings: the gate of the barn, round the wall in it, and over the palisade
  wide: (v = 1) => [
    ...ROUTES.best(v).slice(0, 4), [-271.5, 1.9, -873, 4 * v, 1], [-273.8, 1.7, -888, 6 * v, 1.2], [-273.8, 1.6, -900, 3.5 * v, 1], [-271, 1.6, -905.4, 2 * v, 0.6], [-267, 1.6, -905.2, 2 * v, 0.6], [-266.4, 1.5, -909, 3 * v, 0.7],
    [-262, 5, -918, 4 * v, 1], [-262, 5, -923, 4 * v, 1], ...ROUTES.best(v).slice(11),
  ],
  // for the film: out of the barn, a look back at the fiber, and then all the way round the barn until it breaks
  round: (v = 1) => [
    ...ROUTES.best(v).slice(0, 10), [-265.6, 1.9, -912.5, 2.5 * v, 0.6, [-0.1, 0, 1]], [-262.5, 1.9, -911.5, 2.5 * v, 0.6, [-0.45, 0, 1]], [-260, 1.9, -908, 4 * v, 0.7], [-259.6, 1.9, -897, 5 * v, 0.9], [-261.5, 1.9, -893.8, 4 * v, 0.8], [-268, 1.9, -893.4, 5 * v, 0.9],
    [-277, 1.9, -893.6, 5 * v, 0.9], [-280, 1.9, -897, 4 * v, 0.9], [-280, 1.9, -908, 4 * v, 0.9], [-270, 1.9, -910, 4 * v, 0.9], [-262, 1.9, -910, 4 * v, 0.9],
  ],
  // round a tree on the way, all the way round, and on
  loop: (v = 1) => {
    const t = [...G.world.trunks.m.values()].flat().filter((t) => t.h > 3).sort((a, b) => Math.hypot(a.x + 270, a.z + 862) - Math.hypot(b.x + 270, b.z + 862))[0],
      c = [];
    for (let i = 0; i <= 14; i++) c.push([t.x + 1.7 * Math.sin((i * Math.PI) / 5), 1.8, t.z + 1.7 * Math.cos((i * Math.PI) / 5), 3 * v, 0.6]);
    return [[t.x, 1.9, t.z + 10, 7 * v, 2], ...c, ...ROUTES.best(v).slice(4)];
  },
};
function begin(name) {
  SCRIPT = ROUTES[name](K.v);
  if (G.wt && G.wt.i) SCRIPT = SCRIPT.filter((p) => p[2] < -909);
  seq = held = 0;
  B = { off: [gauss() * K.aim * 0.5, gauss() * K.aim * 0.35] };
  old.length = 0;
}
function follow() {
  see();
  const p = SCRIPT[Math.min(seq, SCRIPT.length - 1)],
    up = p[2] < -938 && p[2] > -953,
    y = (up ? gy(-268.6, -940) : gy(p[0], p[2])) + p[1],
    near = p[4] < 0.8 ? 0.45 : 1, // he is more careful where it is tight
    w = [p[0] + B.off[0] * near, y + B.off[1] * near, p[2]],
    d = sub(w, me.p),
    n = SCRIPT[seq + 1],
    l = len(d);
  if ((l < p[4] + 0.12 + K.aim * 0.3 || (n && p[2] - me.p[2] > 0.2 && Math.hypot(d[0], d[1]) < 0.6 && seq < 9)) && n) {
    seq++;
    B.off = [gauss() * K.aim * 0.5, gauss() * K.aim * 0.35];
    if (p[4] < 0.45) thinking = K.think * (0.3 + 0.5 * R());
  }
  if ((thinking -= 1 / 60) > 0) return fly([d[0], d[1], d[2]].map((c) => cl(c, -0.6, 0.6)), p[5] || null, { k: 2.6 });
  const nx = n ? [n[0] - p[0], 0, n[2] - p[2]] : d,
    s = Math.min(p[3], n ? n[3] + l * 1.1 : 99);
  to(w, s, { ram: 1, k: 3, lean: 9, look: p[5] || (l < 1.4 ? nx : Math.hypot(d[0], d[2]) > 0.5 ? d : nx) });
}
function sticks() {
  if (!G.q.dead && !G.ops.launch.hold && G.fibre.gone < 0) {
    if (G.sent !== globalThis.mySent) (globalThis.mySent = G.sent), begin(globalThis.WAYNAME || 'best');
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
