// The order and the time of every shot. [shot, where in the shot it starts, seconds]. The beat is B's: 124.44 a minute, and it falls in at 6.0 s
const Q = 60 / 124.4444;
export const EDIT = [[17, 0, 2.0], [20, 0.4, 1.15], [27, 0.2, 1.05], [1, 3.2, 1.8 + 8 * Q], [2, 0, 6 * Q], [21, 0, 2 * Q], [3, 0, 6 * Q], [4, 0, 4 * Q], [26, 0, 2 * Q], [12, 0, 6 * Q], [15, 0, 4 * Q], [22, 0, 2 * Q], [13, 0, 4 * Q], [16, 0, 6 * Q], [14, 0, 6 * Q], [7, 0, 13 * Q], [6, 0, 4 * Q], [8, 0, 43.6 - 6 - 73 * Q], [23, 0, 0.7], [9, 0, 2.25], [24, 0, 1.9], ['snow', 0, 2.5], ['title', 0, 3.0], [25, 0, 4.75], ['boot', 0, 2.5]];
let t = 0; export const CUT = EDIT.map(([s, from, d]) => { const a = Math.round(t * 24), b = Math.round((t += d) * 24); return { s, from: Math.round(from * 24), n: b - a, at: a / 24 }; });
if (globalThis.process?.argv[2] === 'jobs') { const want = process.argv[3]?.split(','); for (const c of CUT) if (typeof c.s === 'number' && (!want || want.includes('' + c.s))) for (let i = 0; i < c.n; i += 12) console.log(c.s, c.from + i, c.from + Math.min(c.n, i + 12)); }
if (globalThis.process?.argv[2] === 'list') for (const c of CUT) console.log(c.s, c.from, c.n, c.at.toFixed(3));
