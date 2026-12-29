// The things of The Long Wire that somebody has built and that can be hit: made here so that the test and the mission have the same.
import { Geo } from '../util.js';
// A jammer indoors: a rack of amplifiers with fans and cables, and three aerials that go up to the ceiling. at: place on the floor and heading
export function jammer(st, at) {
  const g = new Geo();
  g.box(0, 0.06, 0, 1.5, 0.12, 0.8, '#3a3d38');
  for (const [x, c] of [[-0.45, '#4c5548'], [0.3, '#454d42']]) {
    g.box(x, 0.85, 0, 0.66, 1.5, 0.62, c);
    for (let i = 0; i < 5; i++) {
      g.box(x, 0.28 + i * 0.27, 0.32, 0.56, 0.21, 0.03, i % 2 ? '#23272a' : '#2d3230');
      for (let k = 0; k < 3; k++) g.box(x - 0.18 + k * 0.08, 0.28 + i * 0.27, 0.34, 0.035, 0.035, 0.02, k === 0 ? '#e8a13c' : '#7d8a86');
      g.box(x + 0.16, 0.28 + i * 0.27, 0.34, 0.17, 0.13, 0.015, '#14171a');
    }
  }
  for (const [x, h] of [[-0.6, 2.5], [-0.05, 2.75], [0.5, 2.6]]) {
    g.box(x, 1.6 + (h - 1.6) / 2, -0.1, 0.07, h - 1.6, 0.07, '#b9bcb4');
    g.box(x, h - 0.25, -0.1, 0.16, 0.5, 0.16, '#d7d8ce');
  }
  const m = st.mesh(g, at);
  m.cols = [st.solid(at[0], at[1], at[2], 1.5, 1.65, 0.7, at[3] || 0), st.solid(at[0], at[1] + 1.65, at[2], 1.3, 1.1, 0.25, at[3] || 0)];
  return m;
}
