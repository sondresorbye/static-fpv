// The ground that is fought over in "Frontlinjen". world.js digs the short trenches in POSTS, front.js uses the rest.
// Three lanes (west, middle, east) and five steps from south to north in each:
// -1 behind our trench, 0 our trench, 1 the position in no man's land, 2 the enemy trench, 3 the edge of the village.
const zig = (x0, x1, z, k = 0) => {
  const p = [];
  let s = 1;
  for (let x = x0; x <= x1; x += 8.5) {
    p.push([x, z + s * 2.4 + (x - x0) * k]);
    s = -s;
  }
  return p;
};
export const POSTS = [[zig(-144, -72, 268, 0.04)], [zig(-36, 13, 258), zig(37, 72, 258)], [zig(184, 236, 246, 0.03)]];
export const LANES = [
  { id: 'vest', x: -108, z1: 269, name: 'Kraterfeltet', at: 'i kraterfeltet', to: 'mot kraterfeltet', the: 'kraterfeltet', side: 'i vest' },
  { id: 'midt', x: 22, z1: 258, name: 'Veisperringen', at: 'ved veisperringen', to: 'mot veisperringen', the: 'veisperringen', side: 'på midten' },
  { id: 'øst', x: 206, z1: 247, name: 'Trerekka', at: 'ved trerekka', to: 'mot trerekka', the: 'trerekka', side: 'i øst' },
];
export const curve = (x) => 26 * Math.sin(x * 0.006);
export const nodeZ = (l, d) => [505 + curve(LANES[l].x), 430 + curve(LANES[l].x), LANES[l].z1, -40 + curve(LANES[l].x), -168][d + 1];
// how a place is written: at = "i kraterfeltet", to = "mot kraterfeltet", the = "kraterfeltet"
export const place = (l, d) => {
  const L = LANES[l];
  if (d === 1) return L;
  if (d <= 0) return { name: 'Skyttergraven ' + L.side.slice(2), at: 'i skyttergraven ' + L.side, to: 'mot skyttergraven ' + L.side, the: 'skyttergraven ' + L.side };
  if (d === 2) return { name: 'Fiendens grav ' + L.side.slice(2), at: 'i graven deres ' + L.side, to: 'mot graven deres ' + L.side, the: 'graven deres ' + L.side };
  return { name: 'Landsbykanten', at: 'i landsbykanten', to: 'mot landsbykanten', the: 'landsbykanten' };
};
// Both lines from west to east, bent through o[lane] (ours) and e[lane] (theirs), and along the trenches outside the lanes.
export const bend = (o, e) => {
  const O = [],
    E = [];
  for (let x = -500; x <= 540; x += 13) {
    let a = 0,
      b = 0,
      w = 0;
    const put = (X, za, zb, r) => {
      const k = Math.exp(-(((x - X) / r) ** 2));
      a += k * za;
      b += k * zb;
      w += k;
    };
    for (let l = 0; l < 3; l++) put(LANES[l].x, o[l], e[l], l === 1 ? 52 : 60);
    for (const X of [-460, -380, -300, -222, 325, 405, 485]) put(X, 421 + curve(X), -31 + curve(X), 60);
    O.push([x, a / w]);
    E.push([x, b / w]);
  }
  return { own: O, enemy: E };
};
