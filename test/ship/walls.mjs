// Do the walls follow the ship? node test/ship/walls.mjs
// 1. Points on both sides of every wall are taken out into the world at many moments of the roll: outside it must be free, inside it must hit.
// 2. A drone that lies still in the air is hit by a wall that comes at it. One that moves with the deck is not.
import { boot } from '../sim/sim.mjs';
await boot({ seed: 1, code: process.env.SIMPACK });
G.start('ship');
const S = G.story,
  F = S.ship,
  W = G.world,
  R = 0.1;
let n = 0,
  bad = 0,
  worst = 0,
  lean = 0;
const free = (l) => !F.boxes.some((b) => Math.abs(l[0] - b.x) < b.hx + R && Math.abs(l[2] - b.z) < b.hz + R && l[1] > b.y0 - R && l[1] < b.y1 + R);
for (let k = 0; k < 60; k++) {
  for (let i = 0; i < 23; i++) S.sea.step(1 / 60), F.place(1 / 60);
  lean = Math.max(lean, Math.abs(F.roll) * 57.3);
  for (const b of F.boxes)
    for (const s of [-1, 1])
      for (const [out, want] of [[0.03, 0], [-0.04, 1]]) {
        const l = [b.x + s * (b.hx + R + out), (b.y0 + b.y1) / 2, b.z + b.hz * 0.3];
        if (!free(want ? [l[0] + s * 0.08, l[1], l[2]] : l)) continue; // beside another wall
        const p = F.world(...l),
          v = [0, 0, 0],
          q = F.local(p),
          vel = F.vel(p, new (F.o.position.constructor)());
        worst = Math.max(worst, Math.hypot(q[0] - l[0], q[1] - l[1], q[2] - l[2]));
        // it flies at the wall at 5 m/s, seen from the ship
        const d = F.world(b.x, l[1], l[2]),
          m = Math.hypot(d[0] - p[0], d[1] - p[1], d[2] - p[2]) || 1;
        for (let j = 0; j < 3; j++) v[j] = vel.getComponent(j) + ((d[j] - p[j]) / m) * 5;
        const h = W.collide(p, v, R);
        n++;
        if (want ? h < 4.5 || h > 5.5 : h > 0) bad++;
      }
}
console.log(n, 'points,', bad, 'wrong, leaning up to', lean.toFixed(1), 'degrees, there and back', worst.toExponential(1), 'm');
// a drone that lies still beside the bulwark: she rolls into it
let hit = 0,
  top = 0;
const p0 = F.world(-10.2, 7, 0);
for (let i = 0; i < 600; i++) {
  S.sea.step(1 / 60), F.place(1 / 60);
  const h = W.collide([...p0], [0, 0, 0], R);
  if (h > 0) hit++, (top = Math.max(top, h));
}
console.log('still in the air beside the rail: hit in', hit, 'of 600 steps, at most', top.toFixed(2), 'm/s');
if (bad || !hit) process.exit(1);
process.exit(0);
