// Practice: The Long Wire, fiber test. The place of the mission without the war: the fiber (fibre.js), a wood, a barn, a palisade, a house, and a jammer
// upstairs to end it with. No enemies and no clock. The first drone starts in the field, and when the barn is behind him the next one starts there.
import { FIBRE } from '../fibre.js';
import { site, WAY, rack, HOUSE, BARN } from './wiresite.js';
import { jammer } from './wirekit.js';
const FIELD = { x: -269, z: -796, yaw: 0 },
  YARD = { x: -266.4, z: -910.5, yaw: 0 };
// where the reel is let out from: a peg in the ground beside the drone
export const peg = (G) => {
  const b = G.base;
  return [b.x + 0.4, G.world.height(b.x + 0.4, b.z + 0.7) + 0.05, b.z + 0.7];
};
export const TEST = {
  name: 'The Long Wire, fiber test',
  sub: 'Practice. A drone on an optical fiber: through a wood, a barn and a house.',
  drones: Infinity,
  pick: true,
  frame: 'strike',
  pulse: 'off',
  race: true, // its own way, not the gates in the field
  base: FIELD,
  safe: 12, // the second start is 30 m from the house
  brief:
    'No enemies. This drone is steered through a thin glass fiber that it lets out behind itself, so nothing can jam it. The fiber lies the shortest way round everything you have flown around. Every corner strains it. Add them up: one full turn is all it can take, and then it breaks. Fly back round a corner and you get it back. The tight openings lie in a straight line. The wide ones do not. A jammer stands upstairs in the house: hit it.',
  map: { view: [-268, -876, 240], marks: [{ x: BARN.x, z: BARN.z, r: 8, label: 'Barn' }, { x: HOUSE.x, z: HOUSE.z, r: 9, label: 'House' }] },
  setup(G) {
    const st = G.camp.stage,
      T = (G.wt = { i: 0, best: 0, t: 0, down: 0, sent: 0 });
    st.strike();
    st.open();
    site(st);
    this.base = { ...FIELD };
    T.set = () => {
      const p = rack();
      T.jam = jammer(st, [p.x, p.y - 0.9, p.z, -1.2]);
      T.up = true;
      st.props.length = 0;
      st.prop({
        ...p,
        r: 3.4,
        name: 'jammer',
        hit: () => {
          T.up = false;
          T.down++;
          T.last = { t: G.t - T.t, top: G.fibre.top };
          T.i = 0;
          T.again = true;
          G.log('Jammer down in ' + T.last.t.toFixed(0) + ' s. The fiber was at ' + Math.round(T.last.top * 100) + '% at the most.');
          st.g.remove(T.jam);
          st.drop(...T.jam.cols);
        },
      });
    };
    T.set();
    G.obj = [
      ['Next', () => ['The barn window', 'The gap in the palisade', 'The front door', 'The jammer upstairs'][T.i]],
      ['Corners', () => (G.fibre.on ? Math.round(G.fibre.strain * FIBRE.limit) + ' of ' + FIBRE.limit + ' degrees' : 'none')],
      ['Jammers down', () => T.down],
    ];
  },
  // the next drone. After the barn he does not have to fly the wood again
  sortie(G) {
    const T = G.wt;
    if (T.again) {
      T.again = false;
      T.i = 0;
      T.set();
    }
    T.i = Math.min(T.i, 1);
    G.base = T.i ? YARD : FIELD;
    T.t = G.t;
    G.fibre.lay(peg(G));
  },
  tick(G) {
    const T = G.wt,
      q = G.q,
      g = WAY[T.i];
    if (g && !q.dead && q.p[2] < g.z - 0.6 && Math.abs(q.p[0] - g.x) < 12 && (T.i < 2 || q.p[1] < G.world.height(g.x, g.z) + 3)) T.i++;
  },
  targets(G) {
    const T = G.wt,
      g = WAY[T.i];
    if (g) return [{ x: g.x, y: G.world.height(g.x, g.z) + g.y, z: g.z, label: ['Window', 'Gap', 'Door'][T.i], main: true, kind: 'gap' }];
    if (!T.up) return [];
    const p = rack();
    return [{ ...p, label: 'Jammer', main: true, d: 1 }];
  },
  close(G) {
    G.camp.stage.strike();
    G.fibre.off();
  },
};
