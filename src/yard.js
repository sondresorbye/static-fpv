// The wide place in our own trench, behind the dugout end of it. The last mission ends here: the nine stand in it as in the photograph,
// and there is just room for a drone in front of them. world.js digs it: rows of trench side by side give one flat floor.
// u: metres along the trench towards the east, n: metres away from the enemy, 0 is the middle of the trench itself.
const C = [20.4, 433.15],
  U = [0.8514, 0.5244],
  N = [-0.5244, 0.8514];
export const at = (u, n) => [C[0] + U[0] * u + N[0] * n, C[1] + U[1] * u + N[1] * n];
export const inYard = (x, z) => [(x - C[0]) * U[0] + (z - C[1]) * U[1], (x - C[0]) * N[0] + (z - C[1]) * N[1]];
export const FACE = Math.atan2(-N[0], -N[1]); // the way they look: north, at whoever lands in front of them
// The western end of the same trench is wide enough to fly in: a second row beside the first. WIDE: how far apart they are
export const WIDE = 1.3;
export const wide = (line) => line.filter(([x]) => x > -150 && x < 8).map(([x, z]) => [x, z + WIDE]);
export const YARD = { half: 3, rows: [0, 1.5, 3].map((n) => [at(-3, n), at(3, n)]) };
