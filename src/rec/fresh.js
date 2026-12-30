// What one flight leaves behind for the next, and what the menu leaves behind: numbers that nobody sets when a mission starts, because it makes
// no difference to the player. It makes one to a recording, so before every recorded flight, and before it is flown again, they are put back to
// what they were when the page had just been loaded. test/rec.mjs finds it if something is missing here.
const KEEP = /^(last|state|low|mid|cur|job|whole|back|frontEar)$/, // the page's own business
  // the parts of the game to put back. Only plain values are, not what they point at
  parts = (G, M) => [
    G,
    G.nav,
    G.nav.v,
    G.nav.iq,
    G.link,
    G.q,
    G.view,
    G.fx,
    G.uav,
    G.bomb,
    G.ops,
    G.ops.hud,
    G.ops.launch,
    G.ops.radio,
    G.ops.stake,
    G.ops.tv,
    G.ops.tv.air,
    G.ops.support,
    G.ops.cut,
    G.threats,
    G.threats.L,
    G.threats.right,
    ...Object.values(G.threats.levels || {}),
    G.units,
    G.units.soldiers,
    G.units.soldiers.aimAt,
    ...Object.values(M),
  ];
let was = null;
const plain = (v) => v === null || (typeof v !== 'object' && typeof v !== 'function'),
  field = (o, k) => 'value' in Object.getOwnPropertyDescriptor(o, k);
export function remember(G, M) {
  was = parts(G, M)
    .filter((o) => o && typeof o === 'object')
    .map((o) => [o, Object.keys(o), Object.fromEntries(Object.keys(o).filter((k) => field(o, k) && plain(o[k]) && !KEEP.test(k)).map((k) => [k, o[k]]))]);
  was.time = G.world.time;
  was.free = G.fx.free.slice();
}
export function fresh(G) {
  G.leave(); // the last mission clears up after itself, before the numbers are known
  if (G.ops.stake.seq) G.ops.stake.seq.end(); // MISSION FAILED on the front: its page and the silence go away, it is not only forgotten
  G.world.weather(G.set.weather);
  for (const [o, keys, v] of was) {
    for (const k of Object.keys(o)) if (!keys.includes(k) && !KEEP.test(k) && field(o, k) && plain(o[k])) delete o[k];
    Object.assign(o, v);
  }
  G.m = G.story = G.rcNow = null;
  // who has which place in the trenches, see front.js
  const C = G.world.cover;
  if (C) for (const q of [...C.nodes.flat(2), ...[...C.grid.values()].flat()]) q.who = null;
  G.world.sh = undefined;
  G.world.time = was.time;
  G.units.clear();
  G.units.soldiers.men.length = 0;
  G.fx.clear();
  G.fx.free = was.free.slice();
  G.link.trace && G.link.trace.a && G.link.trace.a.fill(0);
  G.ops.radio.last = {};
  G.threats.free.length = 0; // shots that are used again
  G.cam.position.set(0, 20, 0);
  G.cam.quaternion.set(0, 0, 0, 1);
  G.cam.updateMatrixWorld();
}
