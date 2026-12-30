// Prints how far both drones are from her in every picture, and stops if a cut goes back in time
import { CUT } from './edit.mjs';
import { START, X, Z, red, hers } from './clock.js';
const D = (p) => Math.hypot(p[0] - X, p[1] + 0.4, p[2] - Z); let r0 = 1e9, h0 = 1e9, bad = 0, last = 0;
for (const c of CUT.filter((c) => START[c.s] && c.s !== 14)) { if (Math.abs(c.at - START[c.s]) > 0.03) (bad++, console.log('shot', c.s, 'starts at', c.at, 'and not', START[c.s])); for (let i = 0; i < c.n; i++) { const f = START[c.s] + i / 24, r = D(red(f)), h = D(hers(f)); if (f < last - 1e-3) (bad++, console.log('back in time', c.s, f)); if (r > r0 + (f < 40.6 ? 1.2 : 0.002)) (bad++, console.log('red goes away', f)); if (f > 36.3 && h > h0 + 0.02) (bad++, console.log('hers goes away', f)); r0 = r; h0 = h; last = f; if (i % 4 === 0) console.log(`shot ${c.s}  ${f.toFixed(2)} s  red ${r.toFixed(2)} m  hers ${h.toFixed(2)} m`); } }
console.log(bad ? bad + ' faults' : 'no cut goes back');
