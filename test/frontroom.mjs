// The Front Line: do the burnt wrecks and the broken trunks (story/wetfront.js) stand in anything? node test/frontroom.mjs     no Chrome, under a minute
// Against walls, vehicles that stand there, trees and craters when each part is built, and against everybody who walks, drives or flies while it goes on.
import { boot } from './sim/sim.mjs';
await boot({ code: process.env.SIMPACK || undefined, seed: 3, hash: '#test' });
let bad = 0;
const W = G.world,
  U = G.units,
  // how far a point is from the box of a relic, seen from above
  off = ([x, z, hx, hz, yaw], px, pz) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), dx = px - x, dz = pz - z,
      a = Math.max(0, Math.abs(dx * c - dz * s) - hx), b = Math.max(0, Math.abs(dx * s + dz * c) - hz);
    return Math.hypot(a, b);
  },
  corners = (x, z, hx, hz, yaw) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), o = [];
    for (const i of [-1, -0.5, 0, 0.5, 1]) for (const j of [-1, -0.5, 0, 0.5, 1]) o.push([x + i * hx * c + j * hz * s, z - i * hx * s + j * hz * c]);
    return o;
  };
G.set.danger = 1;
G.input.poll = () => {};
G.draw = () => {};
for (const [beat, sec] of [['attack', 150], ['dig', 60], ['duel', 60], ['waits', 60], ['hunt', 60], ['end', 90]]) {
  G.camp.from = { id: 'front', beat, m: {} };
  G.camp.mem.d.facts.over = 1;
  G.start('front');
  const S = G.story,
    L = S.front.relics,
    say = new Map(),
    hit = (r, what, d) => { const k = what + ' at ' + r[0].toFixed(0) + ',' + r[1].toFixed(0); if (!say.has(k) || say.get(k) > d) say.set(k, d); };
  const mine = new Set(L.map((r) => r[0] + ',' + r[1]));
  for (const r of L) {
    for (const [x, z] of corners(r[0], r[1], r[2], r[3], r[4])) {
      for (const c of W.solids.get(x, z) || []) if (!mine.has(c.x + ',' + c.z) && c.y1 > -900) {
        const dx = x - c.x, dz = z - c.z;
        if (Math.abs(dx * c.c - dz * c.s) < c.hx + 0.3 && Math.abs(dx * c.s + dz * c.c) < c.hz + 0.3) hit(r, 'a wall', 0);
      }
      for (const t of W.trunks.get(x, z) || []) if (Math.hypot(t.x - x, t.z - z) < (t.r || 0.3) + 0.4) hit(r, 'a tree', 0);
    }
    for (const q of L) if (q !== r && corners(...q).some(([x, z]) => off(r, x, z) < 0.3)) hit(r, 'another one', 0);
  }
  let who = 0;
  for (let i = 0; i < sec * 60 && !S.failed; i++) {
    G.q.p = [22, W.height(22, 470) + 40, 480];
    G.q.v = [0, 0, 0];
    G.q.vbat = 16;
    if (S.film && i > 60) S.film.end?.();
    G.ops.launch.air = 9;
    G.ops.launch.hold = null;
    G.fly(1 / 60);
    if (i % 6) continue;
    for (const v of U.vehicles) {
      const [w, , l] = v.d.size || [3, 3, 7];
      who++;
      for (const r of L) if (Math.hypot(v.x - r[0], v.z - r[1]) < 14) { const d = Math.min(...corners(v.x, v.z, w / 2, l / 2, v.yaw).map(([x, z]) => off(r, x, z))); if (d < 0.6) hit(r, 'vehicle ' + (v.type || ''), d); }
    }
    for (const m of U.men) { who++; for (const r of L) if (Math.abs(m.x - r[0]) < 8 && Math.abs(m.z - r[1]) < 8) { const d = off(r, m.x, m.z); if (d < 0.45) hit(r, 'a man', d); } }
  }
  bad += say.size;
  console.log((say.size ? 'FAIL ' : 'OK   ') + beat.padEnd(7), L.length + ' relics,', who + ' looks at men and vehicles' + (S.failed ? ' (lost after ' + S.t.toFixed(0) + ' s)' : ''), [...say].slice(0, 12).map(([k, d]) => k + ' ' + d.toFixed(1) + ' m').join('; '));
  G.toMenu?.();
}
process.exit(bad ? 1 : 0);
