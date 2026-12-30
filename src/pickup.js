import { C } from './brand.js';
import { TYPES } from './units.js';
// Bram's pickup. Game numbers, an invented design.
const wheels = (g, xs, zs, r, w) => {
  for (const x of xs) for (const z of zs) g.cyl(x, r, z, r, w, '#1d1b19', 12, 'x').cyl(x * 1.02, r, z, r * 0.5, w, '#4b4a40', 8, 'x');
};
const OURS = C.cloth;
Object.assign(TYPES, {
  pickup: {
    hp: 12,
    name: 'Our pickup',
    size: [1.95, 1.9, 5.2],
    pts: 0,
    make(h) {
      const c = '#5d6a55';
      wheels(h, [-0.8, 0.8], [1.6, -1.55], 0.42, 0.28);
      h.box(0, 0.85, 0, 1.85, 0.5, 5.0, c)
        .box(0, 1.2, 1.75, 1.75, 0.25, 1.4, c, 0.94, 0.9)
        .box(0, 1.5, 0.2, 1.7, 0.75, 1.75, c, 0.86, 0.8)
        .box(0, 1.55, 1.03, 1.45, 0.5, 0.06, '#14181a')
        .box(0.81, 1.55, 0.2, 0.05, 0.42, 1.3, '#14181a')
        .box(-0.81, 1.55, 0.2, 0.05, 0.42, 1.3, '#14181a')
        .box(0, 1.12, -1.55, 1.6, 0.06, 1.8, '#2d332a');
      for (const s of [-1, 1]) h.box(s * 0.88, 1.3, -1.55, 0.08, 0.45, 1.95, c);
      h.box(0, 1.3, -2.5, 1.8, 0.45, 0.08, c).box(0, 1.9, 0.2, 1.1, 0.04, 0.9, OURS);
      for (const s of [-1, 1]) h.box(s * 0.935, 1.0, 0.2, 0.03, 0.22, 1.5, OURS);
      h.box(0.3, 1.32, -1.2, 0.6, 0.34, 0.8, '#5f5b3b').box(-0.35, 1.3, -1.8, 0.55, 0.3, 0.7, '#4a5136');
    },
  },
});
