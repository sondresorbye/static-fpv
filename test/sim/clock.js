// Known random numbers and a clock that follows the flight. The same file runs in Node (test/sim/browser.mjs) and in Chrome
// (as an init script), before the game's own code, because some files of the game keep Math.random from the moment they load.
//   simSeed(n)      starts the random numbers over, those the game keeps for itself (G.R) too: three.js takes a few for every object it
//                   makes, and the real renderer makes some more of them at the start than the stand-in
//   simClock.now    milliseconds, performance.now() reads it. It moves by dt for every frameStep(dt), and for every fly(dt) outside of one
//   simWatch(G)     after the game is made: lets the clock follow it
// A picture also leaves the camera's matrix up to date. Without one, that is done before every step.
// Drawing gets random numbers of its own, so that a run with pictures and one without fly the same flight.
{
  let a = 1,
    b = 7,
    game = null;
  const next = (s) => {
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    clock = (globalThis.simClock = { now: 1000, real: performance.now.bind(performance), draw: 0, count: 0 });
  Math.random = () => {
    if (clock.draw) return next((b = (b + 0x6d2b79f5) | 0));
    clock.count++;
    return next((a = (a + 0x6d2b79f5) | 0));
  };
  globalThis.simSeed = (n) => {
    a = (n * 2654435761) | 0;
    b = ~a;
    clock.count = 0;
    let c = a ^ 0x5bd1e995;
    if (game) game.R = () => next((c = (c + 0x6d2b79f5) | 0));
  };
  performance.now = () => clock.now;
  globalThis.simWatch = (G) => {
    let deep = 0;
    game = G;
    const { frameStep, fly, draw, warm } = G;
    G.frameStep = function (dt) {
      deep++;
      clock.now += dt * 1000;
      try {
        return frameStep.call(this, dt);
      } finally {
        deep--;
      }
    };
    G.fly = function (dt) {
      if (!deep) clock.now += dt * 1000;
      this.cam.updateMatrixWorld(); // drawing does this, and a few things read it: which side a round passed on, leaves and fog ahead
      return fly.call(this, dt);
    };
    for (const [k, f] of [['draw', draw], ['warm', warm]])
      G[k] = function (dt) {
        clock.draw++;
        try {
          return f.call(this, dt);
        } finally {
          clock.draw--;
        }
      };
  };
}
