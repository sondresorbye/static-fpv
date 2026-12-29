// The way of the loop pilot, in the frame of the market. node test/tower/trace.mjs loop clean
const m = await import('./pilot.mjs');
const id = process.argv[2] || 'loop';
G.camp.from = { id: 'tower', beat: id, m: { legs: 1 } };
G.start('tower');
G.set.mode = 'acro';
let k = 0;
for (let i = 0; i < 60 * (+process.argv[4] || 14); i++) {
  m.step();
  const S = G.story, h = id === 'loop' ? S.mk : S.h, q = G.q, x = q.p[0] - h.x, z = q.p[2] - h.z, f = q.rotate(0, 0, -1, []);
  if (!G.ops.launch.hold && k++ % 9 === 0) console.log(S.t.toFixed(2), 'x', (x * h.c - z * h.s).toFixed(1), 'y', (q.p[1] - h.y).toFixed(1), 'z', (x * h.s + z * h.c).toFixed(1), 'v', q.speed.toFixed(1), 'nose', (Math.asin(f[1]) * 57.3).toFixed(0), 'st', m.st.p.toFixed(2), m.st.r.toFixed(2), m.st.t.toFixed(2), q.dead ? 'DEAD ' + JSON.stringify(G.lost && G.lost.why) : '');
  if (q.dead) break;
}
process.exit(0);
