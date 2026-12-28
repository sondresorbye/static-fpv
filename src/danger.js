// Every number that decides how dangerous it is to fly, in one place. How they are used: threats.js (guns), airthreats.js (missile
// and hunter drone), units.js (who sees what). After a change: python3 test/dodge.py table

// The setting for enemy accuracy: 0.5 Low, 1 Normal, 2 High. 0 is Never, which fires like Normal and does no harm.
// react: s before the first round. walk: s for the stream to close in. lose: m the drone must be off its course for the gun to
// lose it, the number that decides how hard you have to weave. find: s to find it again. tight: spread of a settled stream, m
// per m. tok: aimed streams at once. rest: s between them. hp: hits before the drone is lost. spot: s from the first man pointing
// until anybody fires. climb: s up high before the missile. The m.. values are for the missile, the h.. values for the hunter drone.
export const LEVEL = {
  0.5: { react: 0.75, walk: [1.2, 1.7], lose: 1, find: [2.4, 4], tight: 0.0065, tok: 2, rest: 0.6, hp: 5, spot: 1.1, climb: 5, mturn: 0.85, mslow: 0.6, mgap: 26, hturn: 0.8, hgap: 70 },
  1: { react: 0.35, walk: [0.75, 1.05], lose: 1.47, find: [1.8, 3], tight: 0.0036, tok: 3, rest: 0, hp: 4, spot: 0.45, climb: 2.5, mturn: 1, mslow: 0.5, mgap: 18, hturn: 1, hgap: 48 },
  2: { react: 0.25, walk: [0.6, 0.85], lose: 1.6, find: [1.4, 2.4], tight: 0.0032, tok: 4, rest: 0, hp: 3, spot: 0.4, climb: 1.5, mturn: 1.2, mslow: 0.42, mgap: 12, hturn: 1.15, hgap: 34 },
};
LEVEL[0] = { ...LEVEL[1], never: true };
export const GRACE = 0.34; // s between hits that count
// v: m/s. gap: s between rounds. n: rounds in an aimed stream. pause: s after it, the time to move. belt: the pause can be heard.
// walk: factor on the time to close in. hurt: how many hits one round counts as.
export const WEAPON = {
  rifle: { v: 640, gap: 0.1, n: 24, pause: [0.9, 1.6], r: 0.022 },
  mg: { v: 700, gap: 0.075, n: 36, pause: [1.8, 2.6], r: 0.026, belt: 1, walk: 1.2 },
  cannon: { v: 740, gap: 0.12, n: 21, pause: [1.5, 2.3], r: 0.034, belt: 1, walk: 1.2, hurt: 1.5 },
};
// How hot each mission is, on top of the setting: 1 is what LEVEL says, lower is calmer. A mission that is not here uses its own
// hit, or 1. front is multiplied with the chosen level of that mission (Calm, Normal, Hard).
export const HEAT = { tur: 1, daggry: 1, front: 1, forest: 1, ruins: 1, convoy: 0.5, free: 0.8 };
// How far the soldiers see and hear in a mission, as a factor on its own range. Not here: 1.
export const RANGE = { forest: 1.4, ruins: 1.7, convoy: 0.7 };
// Height over the ground in m, and how far they notice you from there.
export const EYES = [[2, 0.75], [4, 0.82], [8, 1], [15, 1.3], [30, 1.8], [60, 2.2]];
// The same number for a drone that flies at h m over the ground.
export function eyeAt(h) {
  let k = 1;
  while (k < EYES.length - 1 && EYES[k][0] < h) k++;
  const [a, b] = [EYES[k - 1], EYES[k]];
  return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0])));
}
export const CLIMB = 34; // m over the ground: above this for LEVEL.climb seconds, and a missile comes
export const HEARD = 95; // m, how far away the motors give the drone away in fog, when nobody can see it
// People who attack on foot in a story: how much further than the mission says they fire at the drone, how many more of them do,
// and for how many seconds.
export const FOOT = { far: 1.2, nerve: 0.1, burst: [2.4, 4.2] };
