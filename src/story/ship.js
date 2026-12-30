// Dead Water. A freighter with weapons for the other side, in a storm at dusk. So far only the sea, the ship and the weather (sea.js,
// freighter.js), so that what they cost can be measured: see test/ship/. It is not in the row of missions yet.
import { Sea, Gale, LEVEL } from './sea.js';
import { Freighter } from './freighter.js';
const DAY = { top: [0.045, 0.06, 0.08], hor: [0.4, 0.34, 0.29], air: [0.2, 0.2, 0.2], sun: [1, 0.62, 0.36], sky: [0.62, 0.74, 0.9], i: 1.7, h: 1.05, fog: 0.0016, cov: 0.72, cum: 0.9, wisp: 1, cl: [0.24, 0.13], az: 0.75, el: 0.12, wind: 9, turb: 0.5, exp: 1.35, sat: 1 },
  LIGHT = { sun: DAY.sun, i: DAY.i, sky: DAY.sky, h: DAY.h, fog: [0.17, 0.18, 0.185], d: 0.0021, mist: 0.12, exp: DAY.exp, murk: 1e9, wind: 9, turb: 0.5 };
export const SHIP = {
  id: 'ship',
  name: 'Dead Water',
  line: '',
  brief: '',
  base: { x: 0, z: -260, yaw: 0 },
  range: 60,
  hit: 0.8,
  grain: 0.4,
  plan: { high: 1 },
  tilt: 30,
  fails: {},
  start: () => ({}),
  verdict: (S) => (S.why === 'sea' ? { hold: 0.55, title: 'LOST IN THE SEA', sub: '' } : { hold: 0.55 }),
  build(S) {
    S.fx = S.G.fx;
    S.G.base = this.base;
    S.why = '';
    S.sky.start(DAY, LIGHT);
    S.snd.ambience({ wind: 1, muffle: 0 });
    S.sea = new Sea(S);
    S.ship = new Freighter(S, S.sea);
    S.storm = new Gale(S, { base: 7, peak: 12, dir: [0.42, -0.9], rain: 0.45 });
  },
  tick(S, dt) {
    S.sea.step(dt);
    S.ship.step(dt);
    S.storm.update(dt);
    const q = S.G.q;
    // a drone that touches a wave is gone
    if (!q.dead && !S.G.lost && !S.G.ops.launch.hold && q.p[1] < S.sea.h(q.p[0], q.p[2]) + 0.12) (S.why = 'sea'), S.G.lose('crash');
  },
  beats: [
    {
      id: 'sea',
      name: 'the sea',
      cp: true,
      drones: 9,
      *run(S) {
        S.launch = () => ({ exact: 1, x: -34, y: LEVEL + 5, z: -165, yaw: Math.PI, v: 15 });
        yield () => false;
      },
    },
  ],
};
