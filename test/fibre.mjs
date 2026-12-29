// The rule of the fiber alone, without the game: node test/fibre.mjs    under a second. What the pilot is promised in src/fibre.js.
import { build } from 'esbuild';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  r = await build({ absWorkingDir: ROOT, entryPoints: ['src/fibre.js'], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'error' });
const { Line, FIBRE } = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
let bad = 0;
const box = (x, z, w, d, y0 = 0, y1 = 6, yaw = 0) => ({ x, z, hx: w / 2, hz: d / 2, y0, y1, c: Math.cos(yaw), s: Math.sin(yaw) }),
  sum = (l) => l.bends().reduce((a, b) => a + (b.a > FIBRE.least ? b.a : 0), 0),
  ok = (n, v, lo, hi) => {
    const good = v >= lo && v <= hi;
    if (!good) bad++;
    console.log((good ? 'OK   ' : 'FAIL ') + n.padEnd(58), v.toFixed(1), good ? '' : `should be ${lo} to ${hi}`);
  },
  fly = (B, ...p) => {
    const l = new Line(() => B).start(p[0]);
    for (const q of p.slice(1)) l.to(q);
    return l;
  };
const wall = [box(0, 0, 10, 0.3)];
ok('straight', sum(fly(wall, [0, 2, 20], [0, 2, 5])), 0, 0);
ok('round the end of a wall', sum(fly(wall, [0, 2, 10], [7, 2, 3], [7, 2, -3], [0, 2, -10])), 50, 60);
ok('and back the same way', sum(fly(wall, [0, 2, 10], [7, 2, 3], [7, 2, -3], [0, 2, -10], [7, 2, -3], [7, 2, 3], [0, 2, 9])), 0, 0.1);
ok('over a wall', sum(fly(wall, [0, 2, 10], [0, 8, 3], [0, 8, -3], [0, 2, -10])), 40, 60);
ok('once round a wall is a whole turn', sum(fly(wall, [0, 2, 10], [7, 2, 2], [7, 2, -3], [-7, 2, -3], [-7, 2, 3], [0, 2, 9])), 200, 360);
const tree = [box(0, 0, 0.3, 0.3, 0, 9, 0.78)];
const ring = (n) => [[0, 2, 12], ...Array.from({ length: n * 8 + 1 }, (_, i) => [2 * Math.sin((i * Math.PI) / 4), 2, 2 * Math.cos((i * Math.PI) / 4)])];
ok('a loop round a tree', sum(fly(tree, ...ring(1), [0, 2, 9], [1.5, 2, 11])), 170, 370);
ok('two loops round a tree', sum(fly(tree, ...ring(2))), 520, 725);
ok('the loop flown backwards', sum(fly(tree, ...ring(1), ...ring(1).slice(1).reverse(), [0, 2, 11])), 0, 0.1);
ok('past a tree on either side', sum(fly(tree, [0, 2, 12], [1.2, 2, 0], [1.2, 2, -12])), 0, 12);
// a house: in by the door in the south, right through a doorway, and up through a hole in the floor
const H = [box(-3.5, 5, 5, 0.3), box(3.5, 5, 5, 0.3), box(0, 5, 2, 0.3, 2.3), box(2, 2.5, 0.2, 5), box(2, -3.75, 0.2, 2.5), box(2, -1.25, 0.2, 2.5, 2.3), box(0, 0, 12, 10, 3, 3.2)];
ok('in and right through the next door', sum(fly(H, [0, 1.5, 20], [0, 1.5, 4], [0, 1.5, -1.2], [5, 1.5, -1.2])), 60, 110);
ok('and out again', sum(fly(H, [0, 1.5, 20], [0, 1.5, 4], [0, 1.5, -1.2], [5, 1.5, -1.2], [0, 1.5, -1.2], [0, 1.5, 4], [0, 1.5, 18])), 0, 0.1);
// a wall cut in many boxes is the same as one
const cutUp = [];
for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) cutUp.push(box(i - 4.5, 0, 1, 0.3, j * 2, j * 2 + 2));
const way = [[0, 2, 10], [7, 2.5, 3], [7, 3, -3], [0, 1, -10], [-1, 5, -4]];
ok('many boxes or one: the difference', Math.abs(sum(fly(cutUp, ...way)) - sum(fly(wall, ...way))), 0, 3);
// a wander through posts, and home again: whatever it did, it must be free afterwards
let worst = 0,
  most = 0,
  t0 = performance.now(),
  steps = 0;
for (let s = 1; s <= 40; s++) {
  let a = s * 7919;
  const R = () => (a = (a * 48271) % 2147483647) / 2147483647,
    B = Array.from({ length: 60 }, () => box((R() - 0.5) * 30, (R() - 0.5) * 30, 0.3 + R(), 0.3 + R(), -3, 9, R() * 3)),
    p = [[0, 2, 22]];
  const inside = (q) => B.some((b) => Math.hypot(q[0] - b.x, q[2] - b.z) < Math.hypot(b.hx, b.hz) + 0.15);
  let q = [0, 2, 22],
    v = 3.14;
  for (let i = 0; i < 300; i++) {
    for (let k = 0; k < 40; k++) {
      const w = v + (R() - 0.5) * (0.6 + k * 0.15),
        n = [q[0] + Math.sin(w) * 0.3, Math.max(1, Math.min(4, q[1] + (R() - 0.5) * 0.3)), q[2] + Math.cos(w) * 0.3];
      if (inside(n) || Math.hypot(n[0], n[2]) > 24) continue;
      (q = n), (v = w), p.push(n);
      break;
    }
  }
  const l = fly(B, ...p);
  most = Math.max(most, sum(l));
  for (const b of p.reverse()) l.to(b);
  worst = Math.max(worst, sum(l));
  steps += p.length * 2;
}
ok('40 wanders between 60 posts and home again: what is left', worst, 0, 0.1);
console.log('     the worst of them had', most.toFixed(0), 'degrees on the way.', ((performance.now() - t0) / steps * 1000).toFixed(0), 'microseconds a step');
process.exit(bad ? 1 : 0);
