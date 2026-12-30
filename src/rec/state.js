// The state of a flight in one number, and what a flight starts from. The recorder writes them down, the replay compares.
const f = new Float64Array(1),
  u = new Uint32Array(f.buffer);
let a, b;
const put = (v) => {
  f[0] = typeof v === 'number' ? v : v ? 1 : 0;
  a = Math.imul(a ^ u[0], 0x01000193);
  a = Math.imul(a ^ u[1], 0x01000193);
  b = (Math.imul(b ^ (a >>> 7), 0x85ebca6b) + u[0]) | 0;
};
// The drone, every man and vehicle, the numbers, and how far the row of random numbers has come: one bit off anywhere gives another sum
export function sum(G) {
  a = 0x811c9dc5;
  b = 0x1234567;
  const q = G.q;
  for (const l of [q.p, q.v, q.q, q.w, q.om, q.eff]) for (const v of l) put(v);
  for (const v of [q.soc, q.vbat, q.dead, q.armed, G.link.v, G.t, G.left, G.sent, G.score, G.hits, G.men, G.units.men.length, STEADY.state]) put(v);
  for (const m of G.units.men) put(m.x), put(m.y), put(m.z), put(m.yaw), put(m.alive);
  for (const v of G.units.vehicles) put(v.x), put(v.y), put(v.z), put(v.yaw), put(v.alive), put(v.hp);
  const c = G.cam.position;
  put(c.x), put(c.y), put(c.z);
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
const copy = (o) => JSON.parse(JSON.stringify(o ?? null));
// Everything that is decided before the mission starts. Nothing about who plays: the type of the controller and its calibration, the settings,
// what is unlocked, and the checkpoints
export function before(G, M, args) {
  const I = G.input,
    store = {};
  for (const k of Object.keys(localStorage)) if (/^frontlinje\.(?!service\.old|got|rec)/.test(k)) store[k] = localStorage[k];
  return {
    args,
    seed: 0,
    set: copy(G.set),
    career: copy(G.career.r),
    camp: copy(G.camp.mem.d),
    from: copy(G.camp.from),
    fails: copy(G.ops.stake.fails), // the hint is shown the second time
    back: !!M.front.back,
    vars: Object.fromEntries(Object.entries(STEADY.vars).map(([k, v]) => [k, copy(v.get())])),
    input: controls(I),
    snd: !!G.snd.on,
    synth: !!G.ops.radio.voice.synth,
    size: [innerWidth, innerHeight],
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
    store,
  };
}
export const controls = (I) => ({ kind: I.kind, id: I.kind === 'keys' ? '' : I.id, std: I.std, cal: copy(I.cal), k: copy(I.k), keys: Object.keys(I.keys).filter((c) => I.keys[c]),
  // a stick on its way to an answer, and the buttons that are down: also what happened to them during a pause
  ans: copy(I.ans), held: copy(I.held) });
