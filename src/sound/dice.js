// Random numbers for sound only. The game has its own, and a flight that is flown again must find them untouched: nothing in this folder
// may call Math.random.
let a = 0x2f6e2b1;
export const rnd = () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const rr = (lo, hi) => lo + rnd() * (hi - lo);
export const one = (list) => list[(rnd() * list.length) | 0];
