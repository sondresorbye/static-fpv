// Keeps the screen on, since the radio's sticks do not count as activity for the computer.
// busy() says when it must stay on whatever happens. Otherwise it stays on for IDLE after the last input of any kind.
const IDLE = 5 * 60e3,
  LOOK = 250, // how often the radio is looked at, ms
  AGAIN = 2000, // shortest time between two tries after a refusal, ms
  MOVED = 0.1; // a stick that jitters is not input

export function keepAwake(busy, input) {
  const api = navigator.wakeLock;
  if (!api) return;
  let lock = null,
    asking = false,
    last = performance.now(),
    ok = true, // false after a refusal, until the next input
    failed = -AGAIN,
    ref = [];
  const touch = () => {
    last = performance.now();
    ok = true;
  };
  const refused = () => {
    ok = false;
    failed = performance.now();
  };
  // sticks and switches, compared with where they were the last time they moved
  const moved = () => {
    const now = [...input.axes, ...input.buttons];
    if (now.length === ref.length && !now.some((v, i) => Math.abs((v || 0) - (ref[i] || 0)) > MOVED)) return false;
    ref = now;
    return true;
  };
  const wanted = () => !document.hidden && performance.now() - last < IDLE;
  const ask = async () => {
    asking = true;
    try {
      const l = await api.request('screen');
      if (l.released) refused();
      else {
        lock = l;
        l.addEventListener('release', () => {
          if (lock !== l) return; // we let go of it ourselves
          lock = null;
          if (!document.hidden) refused(); // the system took it, low battery for instance
        });
      }
    } catch {
      refused();
    }
    asking = false;
    look(); // things may have changed while we waited
  };
  const look = () => {
    if (moved()) touch();
    if (busy()) last = performance.now();
    if (wanted()) {
      if (!lock && !asking && ok && performance.now() - failed >= AGAIN) ask();
    } else if (lock) {
      const l = lock;
      lock = null;
      l.release().catch(() => {});
    }
  };
  for (const e of ['keydown', 'pointerdown', 'pointermove', 'wheel']) addEventListener(e, touch, { capture: true, passive: true });
  // the browser drops the lock when the page is hidden
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      touch();
      failed = -AGAIN;
    }
    look();
  });
  setInterval(look, LOOK);
  look();
}
