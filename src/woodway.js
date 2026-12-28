// The ways through the wood in the south-west, and the brook that runs across them. world.js keeps trees off them, digs the brook and
// paints the ground. Mission 3 (story/canopy.js) rides on them. All lines go from south to north, points are [x, z].
import * as T from 'three';
const line = (pts, step = 3) => {
  // the same curve through the points as the vehicles follow
  const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], 0, p[1])), false, 'centripetal');
  return c.getPoints(Math.round(c.getLength() / step)).map((p) => [p.x, p.z]);
};
export const WAYS = {
  // the forest road: wide, two ruts, long bends
  road: { w: 4.6, pts: [[-836, 768], [-800, 728], [-786, 684], [-812, 640], [-838, 598], [-826, 552], [-786, 518], [-772, 476], [-800, 436], [-832, 400], [-822, 356], [-784, 326], [-766, 290], [-772, 250], [-770, 214]] },
  // a footpath: narrow, between the trunks, and over the brook
  path: { w: 2.1, pts: [[-560, 748], [-592, 716], [-588, 682], [-622, 654], [-616, 618], [-576, 594], [-572, 558], [-606, 532], [-644, 512], [-640, 476], [-606, 452], [-606, 426], [-632, 398], [-656, 372], [-650, 340], [-622, 314], [-630, 280], [-648, 246], [-650, 212]] },
  // an old logging track: straight stretches and sharp bends
  ride: { w: 3.4, pts: [[-676, 772], [-690, 728], [-728, 696], [-742, 654], [-714, 620], [-684, 588], [-694, 550], [-732, 522], [-734, 486], [-706, 458], [-702, 428], [-716, 396], [-746, 366], [-742, 330], [-706, 306], [-694, 270], [-704, 232], [-706, 200]] },
};
for (const k in WAYS) WAYS[k].line = line(WAYS[k].pts);
export const BROOK = line([[-772, 456], [-738, 434], [-702, 428], [-668, 418], [-638, 404], [-614, 378], [-598, 344], [-588, 304], [-584, 262]], 4);
const DEEP = 1.3,
  X0 = -870,
  X1 = -530,
  Z0 = 205,
  Z1 = 785;
// metres to a line, and how far along it (0 to 1)
export function near(l, x, z) {
  let b = 1e9,
    s = 0;
  for (let i = 1; i < l.length; i++) {
    const p = l[i - 1],
      dx = l[i][0] - p[0],
      dz = l[i][1] - p[1];
    let t = ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t);
    if (d < b) (b = d), (s = (i - 1 + t) / (l.length - 1));
  }
  return [b, s];
}
// The last 30 m towards each of the three gaps on the footpath: who steers straight at what he sees must not hit a trunk on the way.
const SIGHT = [
  [[-619.5, 624.4], [-592.9, 604.8]],
  [[-594, 539], [-628.9, 522.3]],
  [[-607.4, 423.2], [-628.1, 401.9]],
];
// Nothing grows here. room: how much wider than the way itself.
export function wayClear(x, z, room = 0) {
  if (x < X0 || x > X1 || z < Z0 || z > Z1) return false;
  for (const k in WAYS) if (near(WAYS[k].line, x, z)[0] < WAYS[k].w + room) return true;
  for (const l of SIGHT) if (near(l, x, z)[0] < 1.9 + room) return true;
  return near(BROOK, x, z)[0] < 2.2 + room;
}
// How much the brook has taken off the ground here
export function brookAt(x, z) {
  if (x < -790 || x > -570 || z < 245 || z > 472) return 0;
  const [d, s] = near(BROOK, x, z);
  if (d > 3.4) return 0;
  const t = Math.min(1, Math.max(0, (d - 0.9) / 2.5)),
    e = Math.min(1, s / 0.12, (1 - s) / 0.1); // it begins and ends as nothing
  return DEEP * e * (1 - t * t * (3 - 2 * t));
}
