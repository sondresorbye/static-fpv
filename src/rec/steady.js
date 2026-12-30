// Runs before everything else in the page (steady.mjs puts it there). In developer mode it makes the game repeatable: the same start and the
// same sticks give the same flight, also in another browser and in Node. Without developer mode nothing is changed.
//   Math.random      known numbers while the game takes a step, a row of its own while it draws. The browser's own at all other times
//   Math.sin and so on   math.js, because each engine has its own last digit
//   simId, simLoose  numbers for names in three.js and for sound: how many are used there depends on the machine
//   simRng, simKept, simVar  what a file of the game keeps for as long as the page lives is started over with every flight, or saved with it
// STEADY.on        developer mode was on when the page was loaded. Only then can flights be recorded
{
  const G = globalThis,
    native = Math.random;
  let on = false;
  try {
    on = !!JSON.parse(localStorage.getItem('frontlinje.set')).dev;
  } catch {}
  if (!on) {
    // test/sim/clock.js may have made its own before this
    G.simId ||= native;
    G.simLoose ||= native;
    G.simRng ||= (s, make) => make(s);
    G.simKept ||= () => {};
    G.simVar ||= (name, get, set) => G.simKept(() => set(null));
    G.STEADY = { on: false };
  } else {
    G.steadyMath();
    const kept = [],
      vars = {},
      next = (s) => {
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    let a = 1,
      b = 7,
      id = 99,
      step = 1, // the page itself is made with known numbers too
      pic = 0,
      count = 0,
      open = true;
    Math.random = () => {
      if (!step) return native();
      if (pic) return next((b = (b + 0x6d2b79f5) | 0));
      count++;
      return next((a = (a + 0x6d2b79f5) | 0));
    };
    G.simId = () => next((id = (id + 0x6d2b79f5) | 0));
    G.simLoose = native;
    G.simKept = (f) => void (open && kept.push(f));
    G.simRng = (s, make) => {
      if (!open) return make(s);
      const k = kept.length;
      let r = make(s);
      kept.push((n) => (r = make((n + k * 7919) | 0)));
      return () => r();
    };
    G.simVar = (name, get, set) => (vars[name] = { get, set });
    G.STEADY = {
      on: true,
      vars,
      get count() {
        return count;
      },
      get state() {
        return a;
      },
      get stepping() {
        return step > 0;
      },
      // the page is ready: from here on only what is inside enter() and leave() is part of a flight
      ready() {
        open = false;
        step = 0;
      },
      begin(seed) {
        a = (seed * 2654435761) | 0;
        b = ~a;
        id = a ^ 0x5bd1e995;
        count = 0;
        for (const f of kept) f(seed);
      },
      enter: () => void step++,
      leave: () => void step--,
      draw: (n) => void (pic += n),
    };
  }
}
