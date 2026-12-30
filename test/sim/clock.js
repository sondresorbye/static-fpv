// Known random numbers and a clock that follows the flight. The same file runs in Node (test/sim/browser.mjs) and in Chrome
// (as an init script), before the game's own code, because some files of the game keep Math.random from the moment they load.
//   simSeed(n)      starts the random numbers over, those the game keeps for itself (G.R) too: three.js takes a few for every object it
//                   makes, and the real renderer makes some more of them at the start than the stand-in
//   simClock.now    milliseconds, performance.now() reads it. It moves by dt for every frameStep(dt), and for every fly(dt) outside of one
//   simWatch(G)     after the game is made: lets the clock follow it
//   simKeep()       Node only: remembers how the game is now, in the menu
//   simFresh(n)     Node only: puts it back like that and starts all random numbers over, so that a flight comes out the same whatever was
//                   flown before it in this process. test/order.py checks that
// A picture also leaves the camera's matrix up to date. Without one, that is done before every step.
// Drawing gets random numbers of its own, so that a run with pictures and one without fly the same flight.
{
  let a = 1,
    b = 7,
    id = 99,
    game = null,
    kept = [];
  const next = (s) => {
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    clock = (globalThis.simClock = { now: 1000, real: performance.now.bind(performance), draw: 0, count: 0 });
  const random = (Math.random = () => {
    if (clock.draw) return next((b = (b + 0x6d2b79f5) | 0));
    clock.count++;
    return next((a = (a + 0x6d2b79f5) | 0));
  });
  globalThis.simId = () => next((id = (id + 0x6d2b79f5) | 0)); // for the names three.js makes up
  globalThis.simSeed = (n) => {
    a = (n * 2654435761) | 0;
    b = ~a;
    clock.count = 0;
    let c = a ^ 0x5bd1e995;
    if (game) game.R = () => next((c = (c + 0x6d2b79f5) | 0));
  };
  // called by the game's code as bundle.mjs packs it. Only what is made while the page loads lives on
  globalThis.simKept = (f) => kept.push(f);
  globalThis.simRng = (s, make) => {
    let r = make(s);
    if (!game) kept.push((n) => (r = make(s + n)));
    return () => r();
  };
  // what is on a thing now: every field, and what lies in lists, up to the free particles in fx.js. Called again, the result puts it all back
  const own = (o) => {
      const f = new Map(Object.keys(o).map((k) => [k, o[k]])),
        l = [...f.values()].filter((v) => (Array.isArray(v) || ArrayBuffer.isView(v)) && v.length < 4000).map((v) => [v, v.slice()]);
      return () => {
        // not deleted if it can be avoided: that makes V8 slow with the thing from then on (a third more time for a flight)
        for (const k of Object.keys(o))
          if (!f.has(k)) {
            if (k in Object.getPrototypeOf(o)) delete o[k];
            else o[k] = undefined;
          }
        for (const [k, v] of f) if (o[k] !== v) o[k] = v;
        for (const [v, c] of l)
          if (Array.isArray(v)) v.splice(0, v.length, ...c);
          else v.set(c);
      };
    },
    // the parts of the game that live as long as the page, and what a test keeps in window
    parts = () => {
      const G = game,
        out = new Set([globalThis, G]);
      for (const o of [G.input, G.link, G.ops, G.camp, G.units, G.threats, G.fx, G.world, G.uav, G.career, G.q, G.bomb, G.set]) {
        if (!o) continue;
        out.add(o);
        if (o !== G.world) for (const k of Object.keys(o)) if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) && !ArrayBuffer.isView(o[k]) && !(o[k] instanceof Map || o[k] instanceof Set) && !o[k].isObject3D && !o[k].nodeType) out.add(o[k]);
      }
      for (const k of Object.keys(globalThis)) {
        const v = globalThis[k]; // the radio of the test and other plain things
        if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype && Object.keys(v).length < 60) out.add(v);
      }
      return [...out];
    };
  let back = null;
  globalThis.simKeep = () => {
    const l = parts().map(own),
      s = JSON.stringify([game.career.r, game.camp.mem.d]),
      m = Object.entries(localStorage);
    back = () => {
      for (const f of l) f();
      for (const c of game.world.craters) delete c.who; // a man of the last battle stays noted in his crater
      [game.career.r, game.camp.mem.d] = JSON.parse(s);
      localStorage.clear();
      for (const [k, v] of m) localStorage.setItem(k, v);
    };
  };
  globalThis.simFresh = (n) => {
    if (game.state !== 'menu') game.toMenu();
    sim.timers.wait(5000);
    if (back) back();
    Math.random = random; // some pilots bring their own
    simSeed(n);
    for (const f of kept) f(n);
    clock.now = 1e5;
  };
  performance.now = () => clock.now;
  globalThis.simWatch = (G) => {
    let deep = 0,
      live = 0;
    game = G;
    const { frameStep, fly, draw, warm, loop } = G;
    // the page's own loop (no #test) follows the clock, so its frames may not push it on as well
    G.loop = function (now) {
      live++;
      try {
        return loop.call(this, now);
      } finally {
        live--;
      }
    };
    G.frameStep = function (dt) {
      deep++;
      if (!live) clock.now += dt * 1000;
      try {
        return frameStep.call(this, dt);
      } finally {
        deep--;
      }
    };
    G.fly = function (dt) {
      if (!deep && !live) clock.now += dt * 1000;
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
