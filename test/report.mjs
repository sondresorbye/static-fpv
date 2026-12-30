// The page and the summary of analyse.mjs. missions: [{ id, name, flights, pilots, ground }], each flight as METER.done() in meter.js gives it
const sum = (l) => l.reduce((a, b) => a + b, 0),
  med = (l) => {
    const s = l.filter((v) => v !== null && v !== undefined).sort((a, b) => a - b);
    return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null;
  },
  pc = (a, b) => (b > 0 ? Math.round((100 * a) / b) : null),
  f0 = (v, u = '') => (v === null || v === undefined || Number.isNaN(v) ? '-' : Math.round(v) + u),
  many = (n, w) => n + ' ' + w + (n === 1 ? '' : 's'),
  esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
  WHY = { shot: 'shot down', crash: 'crashed', tree: 'hit a tree', link: 'lost the signal', batt: 'empty battery', reset: 'gave it up', late: 'too late', ours: 'hit our own', fail: 'mission failed', station: 'the station was hit', berg: 'hit the ground' },
  count = (l) => {
    const o = {};
    for (const k of l) o[k] = (o[k] || 0) + 1;
    return Object.entries(o).sort((a, b) => b[1] - a[1]);
  };
// the same part from several flights as one
function parts(flights) {
  const P = new Map();
  for (const f of flights)
    for (const p of f.parts) {
      let q = P.get(p.id);
      if (!q) P.set(p.id, (q = { id: p.id, name: p.name, tries: [], lost: [], hits: [], off: [], miss: [], gaps: [], n: 0, what: {} }));
      q.n++;
      for (const k of ['tries', 'lost', 'hits', 'off', 'miss', 'gaps']) q[k].push(...p[k]);
      for (const k of ['t', 'fly', 'straight', 'hover', 'back', 'far', 'full', 'low']) q[k] = (q[k] || 0) + p[k];
      for (const k of ['thr', 'stick', 'rate', 'speed', 'quick']) q[k] = p[k].map((v, i) => v + (q[k] ? q[k][i] : 0));
      for (const k in p.what) q.what[k] = (q.what[k] || 0) + p.what[k];
    }
  return [...P.values()].map((q) => {
    const done = q.tries.filter((t) => t.end === 'done'),
      failed = q.tries.filter((t) => t.end.startsWith('failed'));
    return { ...q, done: done.length, failed: failed.length, whyf: count(failed.map((t) => t.end.slice(8) || 'not known')), time: med(done.map((t) => t.t)), first: med(q.tries.map((t) => t.first)), quiet: q.tries.reduce((a, t) => (t.quiet > a.quiet ? t : a), { quiet: 0 }), causes: count(q.lost.map((l) => WHY[l.why] || l.why)), close: med(q.off.map((o) => o.m)), whistle: med(q.miss) };
  });
}
// The value that a share k of the time is under, from the time in steps of width w
const part = (h, w, k) => {
  let left = sum(h) * k;
  for (let i = 0; i < h.length; i++) {
    if (h[i] >= left && h[i]) return (i + left / h[i]) * w;
    left -= h[i];
  }
  return h.length * w;
};
// What a scripted pilot may do to fly like the person: meter.py ... limits=FILE. All the flights of a mission together
export function limits(missions) {
  const o = {};
  for (const m of missions) {
    const P = parts(m.flights),
      all = (k) => P.reduce((a, p) => p[k].map((x, i) => x + (a[i] || 0)), []),
      r = (v) => Math.round(v * 100) / 100;
    if (sum(all('speed')) < 10) continue;
    o[m.id] = {
      seconds: Math.round(sum(all('speed'))),
      speed: r(part(all('speed'), 15, 0.75) / 3.6), // m/s, under this three quarters of the time
      speedMost: r(part(all('speed'), 15, 0.98) / 3.6),
      stick: r(Math.min(1, part(all('stick'), 0.1, 0.98))), // of a full throw
      stickSpeed: r(part(all('quick'), 0.5, 0.98)), // full throws a second
      turn: Math.round(part(all('rate'), 60, 0.98)), // degrees a second
      parts: Object.fromEntries(P.map((p) => [p.id, { attempts: p.tries.length, through: p.done, lost: r(p.lost.length / p.tries.length), time: p.time, first: p.first }])),
    };
  }
  return o;
}
// One flight in plain words, always in the same order, so that two can be held against each other
const NOT = (l) => {
  const m = Math.max(...l.map((f) => f.off));
  return `${many(l.length, 'flight')} did not fly again exactly as recorded: at most ${m < 10 ? m.toFixed(1) : Math.round(m)} m away, put right once a second. ${m < 5 ? 'The numbers are nearly right.' : 'Do not trust the numbers of ' + (l.length > 1 ? 'these' : 'this one') + '.'}`;
};
const day = (at) => new Date(at).toISOString().slice(0, 16).replace('T', ' ');
function words(f) {
  const P = f.parts,
    l = P.flatMap((p) => p.lost),
    h = sum(P.map((p) => p.hits.length)),
    m = P.flatMap((p) => p.off),
    g = P.flatMap((p) => p.gaps),
    ok = g.filter((x) => x.ok),
    tight = ok.map((x) => x.m).filter((x) => x !== null).sort((a, b) => a - b)[0],
    fly = sum(P.map((p) => p.fly)),
    v = P.reduce((a, p) => p.speed.map((x, i) => x + (a[i] || 0)), []),
    end = P.at(-1);
  return [
    f.meta.won === 1 ? 'Won.' : `${f.meta.won === 0 ? 'Lost' : 'Left'} in ${end ? end.name : 'the start'}.`,
    `${P.filter((p) => p.tries.some((t) => t.end === 'done')).length} of ${many(P.length, 'part')} done in ${f0(f.sec, ' s')}, ${many(sum(P.map((p) => p.tries.length)), 'attempt')}.`,
    `${many(l.length, 'drone')} lost${l.length ? ` (${count(l.map((x) => WHY[x.why] || x.why)).map(([k, n]) => k + ' ' + n).join(', ')}), each after ${f0(med(l.map((x) => x.air)), ' s')} in the air` : ''}.`,
    `${many(h, 'hit')}, ${many(m.length, 'miss').replace('misss', 'misses')}${m.length ? `, half of them within ${f0(med(m.map((x) => x.m)), ' m')}` : ''}.`,
    g.length ? `Openings: ${ok.length} of ${g.length} flown through${tight !== undefined ? `, the tightest with ${tight.toFixed(1)} m to the edge` : ''}.` : '',
    fly > 5 ? `Usually ${f0(part(v, 15, 0.5))} km/h, at most ${f0(part(v, 15, 0.99))}.` : '',
    `Longest without anything happening: ${f0(Math.max(0, ...P.flatMap((p) => p.tries.map((t) => t.quiet))), ' s')}.`,
  ].filter(Boolean).join(' ');
}
// What is worth looking at. Each with the numbers it comes from
function findings(P, B) {
  const o = [];
  for (const p of P) {
    const b = B.find((x) => x.id === p.id),
      say = (w, s) => o.push([w, p.name, s]);
    if (p.failed >= 2 && p.failed > p.done) say(3 + p.failed, `too hard? Failed ${p.failed} of ${p.tries.length} attempts${p.whyf.length ? ` (${p.whyf.map(([k, n]) => k + ' ' + n).join(', ')})` : ''}${p.done ? '' : ' and never got through'}.`);
    const stop = p.tries.filter((t) => t.end === 'stopped' && t.t > 20);
    if (stop.length) say(3, `left ${stop.length === 1 ? 'here' : stop.length + ' times here'} after ${f0(stop.at(-1).t, ' s')}.`);
    if (p.lost.length >= 3 && p.lost.length / p.tries.length >= 2) say(2 + p.lost.length / p.tries.length, `${(p.lost.length / p.tries.length).toFixed(1)} drones lost for each attempt: ${p.causes.map(([k, n]) => k + ' ' + n).join(', ')}.${b && b.lost.length ? ` The scripted pilots: ${(b.lost.length / b.tries.length).toFixed(1)}.` : ''}`);
    if (p.quiet.quiet > 25) say(2 + p.quiet.quiet / 30, `dull? ${f0(p.quiet.quiet, ' s')} without anything happening, from ${f0(p.quiet.qat, ' s')} into the part.`);
    if (p.first !== null && p.first > 45) say(2, `the first hit comes after ${f0(p.first, ' s')}.`);
    if (p.far > 15 && p.back / p.far > 0.4) say(2 + (p.back / p.far) * 2, `unclear? ${pc(p.back, p.far)} % of the time the drone moves away from the mark.`);
    if (p.hover > 10 && p.hover / p.fly > 0.3) say(2, `stands still ${pc(p.hover, p.fly)} % of the time. Waiting, or not sure where to go?`);
    if (p.straight / p.fly > 0.5 && p.fly > 20) say(1.5, `flies straight ahead ${pc(p.straight, p.fly)} % of the time.`);
    if (p.off.length >= 3 && p.off.length > p.hits.length) say(2, `more misses than hits: ${p.off.length} misses, half of them within ${f0(p.close, ' m')}, ${many(p.hits.length, 'hit')}.`);
    const gm = p.gaps.filter((g) => !g.ok).length;
    if (gm >= 2) say(2 + gm / 2, `the opening is missed ${gm} of ${p.gaps.length} times.`);
    if (p.done >= 1 && !p.failed && !p.lost.length && p.fly > 20 && !p.miss.length) say(1, `no danger at all: no drone lost and no round close by.`);
  }
  return o.sort((a, b) => b[0] - a[0]);
}
const VS = [0, 30, 60, 90], // km/h
  VC = ['#84b9f3', '#338ced', '#1b64be', '#0e3d7e'],
  C = ['var(--s1)', 'var(--s2)', 'var(--s3)'];
// The way from above, on the ground of the game
function map(m, P, png) {
  const G = m.ground;
  if (!G) return '';
  const { n, h, k, x0, z0, size } = G,
    rgb = new Uint8Array(n * n * 3),
    lo = Math.min(...h),
    hi = Math.max(...h, lo + 1);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * n + i,
        s = (h[a] - h[j * n + Math.min(n - 1, i + 1)] + h[a] - h[Math.min(n - 1, j + 1) * n + i]) / (size / n), // light from the north-west
        b = 196 + 34 * ((h[a] - lo) / (hi - lo)) + Math.max(-26, Math.min(22, s * 34)),
        c = k[a] === 1 ? [128, 128, 132] : k[a] === 3 ? [168, 190, 206] : k[a] === 2 ? [b - 40, b - 24, b - 44] : [b, b, b - 6];
      for (let q = 0; q < 3; q++) rgb[a * 3 + q] = Math.max(0, Math.min(255, c[q]));
    }
  const S = 620,
    X = (x) => (((x - x0) / size) * S).toFixed(1),
    Y = (z) => (((z - z0) / size) * S).toFixed(1);
  let o = `<image href="${png(rgb, n, n)}" width="${S}" height="${S}" preserveAspectRatio="none"/>`;
  for (const f of m.flights)
    for (const p of f.parts) {
      // the way is broken where a new drone starts somewhere else. The colour is the speed
      const d = VS.map(() => '');
      let was = null,
        old = -1;
      for (const q of p.path) {
        const c = VS.findLastIndex((v) => q[3] >= v),
          on = was && was[2] === q[2] && Math.hypot(was[0] - q[0], was[1] - q[1]) < 14;
        if (on) d[c] += (c === old ? '' : 'M' + X(was[0]) + ' ' + Y(was[1])) + 'L' + X(q[0]) + ' ' + Y(q[1]);
        old = on ? c : -1;
        was = q;
      }
      d.forEach((x, c) => x && (o += `<path d="${x}" class="way" style="stroke:${VC[c]}"/>`));
    }
  const dot = (p, s, t) => `<g transform="translate(${X(p[0])} ${Y(p[2])})"><title>${esc(t)}</title><circle r="11" fill="transparent"/>${s}</g>`,
    R = [];
  for (const p of P) {
    for (const l of p.off) o += dot(l.p, '<circle r="4.5" class="miss"/>', `${p.name}: missed by ${f0(l.m)} m${l.wall ? ', a wall in between' : ''}`);
    for (const l of p.lost) if (l.why !== 'crash' || !p.hits.some((q) => q.p[0] === l.p[0] && q.p[2] === l.p[2])) R.push([l.p, WHY[l.why] || l.why, p.name, l]);
    for (const l of p.hits) o += dot(l.p, '<circle r="5" class="hit"/>', `${p.name}: hit, ${l.what}, ${f0(l.t)} s into the part`);
  }
  for (const [p, w, name, l] of R) o += dot(p, '<path d="M-5-5L5 5M-5 5L5-5" class="x0"/><path d="M-5-5L5 5M-5 5L5-5" class="x"/>', `${name}: ${w}, ${f0(l.t)} s into the part, after ${f0(l.air)} s in the air${l.goal ? `, ${f0(l.goal)} m from the mark` : ''}`);
  const step = [5, 10, 20, 50, 100, 200, 500, 1000].find((s) => (s / size) * S > 60) || 1000;
  o += `<g transform="translate(16 ${S - 16})"><path d="M0-5V0H${((step / size) * S).toFixed(1)}V-5" class="scale"/><text x="4" y="-8" class="maptext">${step} m</text></g>`;
  return `<figure><svg viewBox="0 0 ${S} ${S}" class="map" role="img" aria-label="Map of the flights in ${esc(m.name)}">${o}</svg><figcaption class="key">${VS.map((v, i) => `<span><svg width="22" height="12"><path d="M1 6H21" class="way" style="stroke:${VC[i]}"/></svg>${i < 3 ? `${v} to ${VS[i + 1]}` : `over ${v}`} km/h</span>`).join('')}<span><svg width="14" height="14"><g transform="translate(7 7)"><path d="M-5-5L5 5M-5 5L5-5" class="x"/></g></svg>drone lost</span><span><svg width="14" height="14"><circle cx="7" cy="7" r="5" class="hit"/></svg>hit</span><span><svg width="14" height="14"><circle cx="7" cy="7" r="4.5" class="miss"/></svg>miss</span></figcaption></figure>`;
}
const axis = (max) => {
  const s = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].find((s) => max / s <= 4) || max;
  return Array.from({ length: Math.floor(max / s) + 1 }, (_, i) => i * s);
};
// How far it is to the mark, one line for each attempt. A break where a new drone starts
function goal(p, k = 1, unit = ' m') {
  const l = p.tries.map((t) => t.goal.filter((g) => g[k] !== null).map((g) => [g[0], g[k]])).filter((g) => g.length > 4);
  if (!l.length) return '';
  const W = 300,
    H = 110,
    T = Math.max(...l.map((g) => g.at(-1)[0]), 5),
    D = Math.max(...l.flatMap((g) => g.map((x) => x[1])), 10) * 1.05,
    X = (t) => 34 + (t / T) * (W - 40),
    Y = (d) => H - 18 - (d / D) * (H - 26);
  let o = '';
  for (const d of axis(D)) o += `<path d="M34 ${Y(d)}H${W - 6}" class="grid"/><text x="29" y="${Y(d) + 4}" class="tick" text-anchor="end">${d}</text>`;
  for (const t of axis(T)) o += `<text x="${X(t)}" y="${H - 3}" class="tick" text-anchor="middle">${t}</text>`;
  l.forEach((g, i) => {
    let d = '',
      w = null;
    for (const x of g) (d += (w && Math.abs(w[1] - x[1]) < 25 ? 'L' : 'M') + X(x[0]).toFixed(1) + ' ' + Y(x[1]).toFixed(1)), (w = x);
    o += `<path d="${d}" class="line" style="stroke:var(--s1);opacity:${i === l.length - 1 ? 1 : 0.4}"/>`;
  });
  return `<figure class="small"><h4>${esc(p.name)}</h4><svg viewBox="0 0 ${W} ${H}" data-tip="${esc(JSON.stringify({ T, x: [34, W - 6], l: l.map((g) => g.filter((_, i) => i % 3 === 0)), u: unit }))}">${o}</svg></figure>`;
}
// Share of the time in steps of something, for the player and the two scripted pilots
function shares(title, key, label, sets) {
  const rows = sets.map(([name, P]) => {
      const v = P.reduce((a, p) => p[key].map((x, i) => x + (a[i] || 0)), []),
        t = sum(v) || 1;
      return [name, v.map((x) => (100 * x) / t)];
    }),
    n = rows[0][1].length,
    W = 380,
    H = 170,
    top = Math.max(...rows.flatMap((r) => r[1])) * 1.08,
    X = (i) => 34 + (i / (n - 1)) * (W - 46),
    Y = (v) => H - 34 - (v / top) * (H - 44);
  let o = '';
  for (const v of axis(top)) o += `<path d="M34 ${Y(v)}H${W - 12}" class="grid"/><text x="29" y="${Y(v) + 4}" class="tick" text-anchor="end">${v} %</text>`;
  for (let i = 0; i < n; i += 2) o += `<text x="${X(i)}" y="${H - 19}" class="tick" text-anchor="middle">${label(i)}</text>`;
  [...rows].reverse().forEach(([, v], i) => (o += `<path d="${v.map((y, j) => (j ? 'L' : 'M') + X(j).toFixed(1) + ' ' + Y(y).toFixed(1)).join('')}" class="line" style="stroke:${C[rows.length - 1 - i]}"/>`));
  return `<figure class="small"><h4>${title[0]}</h4><svg viewBox="0 0 ${W} ${H}" data-bars="${esc(JSON.stringify({ x: [34, W - 12], n, k: Array.from({ length: n }, (_, i) => label(i)), r: rows.map(([a, v]) => [a, v.map((x) => Math.round(x))]) }))}">${o}<text x="${W / 2}" y="${H - 3}" class="tick" text-anchor="middle">${title[1]}</text></svg></figure>`;
}
export function page(missions, wrong, png) {
  const T = [];
  let body = '';
  for (const m of missions) {
    const P = parts(m.flights),
      A = parts(m.pilots.filter((f) => f.who === 'A')),
      B = parts(m.pilots.filter((f) => f.who === 'B')),
      F = findings(P, parts(m.pilots)),
      off = m.flights.filter((f) => f.bad),
      won = m.flights.filter((f) => f.meta.won === 1).length,
      time = sum(m.flights.map((f) => f.sec)),
      fr = m.flights.reduce((a, f) => ({ h: f.frames.h.map((v, i) => v + (a.h[i] || 0)), sum: a.sum + f.frames.sum, slow: a.slow.concat(f.frames.slow) }), { h: [], sum: 0, slow: [] }),
      smooth = pc(fr.h[0] + fr.h[1], fr.sum),
      worst = fr.slow.sort((a, b) => b[1] - a[1]).slice(0, 5),
      skips = count(m.flights.flatMap((f) => f.skips)),
      lost = sum(P.map((p) => p.lost.length));
    // in words
    T.push(`${m.name}: ${many(m.flights.length, 'flight')}, ${f0(time)} s in the air and on the ground, won ${won}, ${many(lost, 'drone')} lost`);
    for (const f of m.flights) T.push(`  ${day(f.meta.at)}: ${words(f)}`);
    if (off.length) T.push(`  ${NOT(off)}`);
    for (const p of P) T.push(`  ${p.name.padEnd(24)} attempts ${p.tries.length}, through ${p.done}, lost ${p.lost.length}${p.causes.length ? ' (' + p.causes.map(([k, n]) => k + ' ' + n).join(', ') + ')' : ''}, time ${f0(p.time, ' s')}, first hit ${f0(p.first, ' s')}, longest quiet ${f0(p.quiet.quiet, ' s')}`);
    F.slice(0, 8).forEach(([, a, b]) => T.push(`  > ${a}: ${b}`));
    T.push(`  pictures: ${smooth} % of the time smooth${worst.length ? `, the longest ${worst[0][1]} ms` : ''}`, '');
    // the page
    const cell = (v, t = '') => `<td${t ? ` title="${esc(t)}"` : ''}>${v}</td>`,
      row = (p, name, c) =>
        `<tr class="${c}"><th scope="row">${name}</th>` +
        cell(p.tries.length) +
        cell(p.done) +
        cell(p.lost.length ? (p.lost.length / p.tries.length).toFixed(1) : '0', p.causes.map(([k, n]) => k + ' ' + n).join(', ')) +
        cell(esc(p.causes.slice(0, 2).map(([k, n]) => `${k} ${n}`).join(', ')) || '-') +
        cell(f0(p.time, ' s')) +
        cell(f0(p.first, ' s')) +
        cell(f0(p.quiet.quiet, ' s'), p.quiet.quiet ? `from ${f0(p.quiet.qat)} s into the part` : '') +
        cell(p.off.length ? `${p.off.length}, ${f0(p.close, ' m')}` : '-') +
        cell(p.whistle === null ? '-' : p.whistle.toFixed(1) + ' m') +
        cell(f0(pc(p.straight, p.fly), ' %')) +
        cell(f0(pc(p.hover, p.fly), ' %')) +
        cell(f0(pc(p.back, p.far), ' %')) +
        '</tr>',
      sets = [['You', P], ...(A.length ? [['Pilot A', A]] : []), ...(B.length ? [['Pilot B', B]] : [])];
    body += `<section><h2>${esc(m.name)}</h2><p class="lead">${many(m.flights.length, 'flight')}, ${Math.round(time / 6) / 10} minutes, won ${won}. ${many(lost, 'drone')} lost.${skips.length ? ` Clips skipped: ${skips.map(([k, n]) => esc(k) + (n > 1 ? ' ' + n + ' times' : '')).join(', ')}.` : ''}${off.length ? ' ' + NOT(off) : ''}</p>`;
    body += `<h3>Flight by flight</h3><ul class="find">${m.flights.map((f) => `<li><b>${day(f.meta.at)}</b> ${esc(words(f))}</li>`).join('')}</ul>`;
    body += F.length ? `<h3>Worth looking at</h3><ul class="find">${F.slice(0, 10).map(([, a, b]) => `<li><b>${esc(a)}</b> ${esc(b)}</li>`).join('')}</ul>` : '<p>Nothing stands out.</p>';
    body += `<h3>The map</h3>${map(m, P, png)}`;
    body += `<h3>Part by part</h3><div class="wide"><table><thead><tr>${['Part', 'Attempts', 'Through', 'Lost each', 'Why', 'Time', 'First hit', 'Longest quiet', 'Misses, half within', 'Rounds pass at', 'Straight', 'Still', 'Away from mark'].map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>`;
    for (const p of P) {
      body += row(p, esc(p.name), 'me');
      for (const [n, L] of [['Pilot A', A], ['Pilot B', B]]) {
        const q = L.find((x) => x.id === p.id);
        if (q) body += row(q, n, 'bot');
      }
    }
    body += '</tbody></table></div>';
    const G = P.flatMap((p) => p.gaps.map((g) => [p, g]));
    if (G.length) body += `<h3>Openings</h3><div class="wide"><table><thead><tr>${['Opening', 'Part', 'Tried', 'Through', 'To the edge, half the times', 'Tightest', 'Speed through'].map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${count(G.map(([p, g]) => p.id + '|' + g.id)).map(([k, n]) => {
      const l = G.filter(([p, g]) => p.id + '|' + g.id === k),
        ok = l.filter(([, g]) => g.ok).map(([, g]) => g),
        e = ok.map((g) => g.m).filter((v) => v !== null);
      return `<tr><th scope="row">${esc((ok.find((g) => g.name) || {}).name || k.split('|')[1])}</th><td>${esc(l[0][0].name)}</td><td>${n}</td><td>${ok.length}</td><td>${e.length ? med(e).toFixed(1) + ' m' : '-'}</td><td>${e.length ? Math.min(...e).toFixed(1) + ' m' : '-'}</td><td>${ok.length ? f0(med(ok.map((g) => g.v)) * 3.6, ' km/h') : '-'}</td></tr>`;
    }).join('')}</tbody></table></div>`;
    body += `<h3>Attempt by attempt</h3><div class="wide"><table><thead><tr>${['Flight', 'Part', 'Time', 'How it ended', 'Where, x and z', 'Drones lost'].map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${m.flights.flatMap((f) => f.parts.flatMap((p) => p.tries.map((t) => `<tr><th scope="row">${day(f.meta.at)}</th><td>${esc(p.name)}</td><td>${f0(t.t, ' s')}</td><td>${esc(t.end)}</td><td>${t.p ? Math.round(t.p[0]) + ', ' + Math.round(t.p[2]) : '-'}</td><td>${esc(count(t.lost.map((w) => WHY[w] || w)).map(([k, n]) => k + ' ' + n).join(', ')) || '-'}</td></tr>`))).join('')}</tbody></table></div>`;
    const g = P.map((p) => goal(p)).join('');
    if (g) body += `<h3>Distance to the mark, metres over seconds</h3><p class="note">One line for each attempt, the last one is the strongest. A line that does not go down is time spent without getting closer.</p><div class="grid2">${g}</div>`;
    body += `<h3>Speed along the way, km/h over seconds</h3><div class="grid2">${P.map((p) => goal(p, 2, ' km/h')).join('')}</div>`;
    body += `<h3>How it is flown</h3><p class="key">${sets.map(([n], i) => `<span><svg width="22" height="12"><path d="M1 6H21" class="line" style="stroke:${C[i]}"/></svg>${n === 'You' ? 'you' : n === 'Pilot A' ? 'pilot A, first time' : 'pilot B, knows the mission'}</span>`).join('')}</p>${m.pilots.length ? '' : '<p class="note">No scripted pilots to compare with here.</p>'}<div class="grid2">`;
    body += shares(['Throttle', 'per cent of the stick'], 'thr', (i) => i * 10, sets) + shares(['The other sticks', 'per cent from the middle, the one that is furthest out'], 'stick', (i) => i * 10, sets) + shares(['Speed', 'km/h'], 'speed', (i) => i * 15, sets) + shares(['Turning', 'degrees a second'], 'rate', (i) => i * 60, sets) + '</div>';
    body += `<h3>Smoothness on your machine</h3><p>${smooth} % of the time with pictures under 25 ms, ${pc(fr.h[4], fr.sum)} % with pictures over 50 ms.</p>`;
    if (worst.length) body += `<div class="wide"><table><thead><tr><th scope="col">Longest pictures</th><th scope="col">Part</th><th scope="col">Into the flight</th><th scope="col">The game's own work before it</th></tr></thead><tbody>${worst.map(([t, ms, own, b]) => `<tr><th scope="row">${ms} ms</th><td>${esc((P.find((p) => p.id === b) || {}).name || b || '-')}</td><td>${f0(t, ' s')}</td><td>${own} ms</td></tr>`).join('')}</tbody></table></div>`;
    body += '</section>';
  }
  for (const w of wrong) T.push('NOT LOOKED AT  ' + w);
  const all = missions.flatMap((m) => m.flights),
    ver = [...new Set(all.map((f) => String(f.meta.version).replace(/^Version /, '')))]; // a recording has the whole line from the title page
  return { text: T.join('\n').trim(), html: HEAD + `<header><h1>What the flights say</h1><p class="lead">${many(all.length, 'flight')} in ${many(missions.length, 'mission')}. Version ${ver.map(esc).join(', ')}.</p>${wrong.length ? `<p class="note">Not looked at: ${wrong.map(esc).join('. ')}</p>` : ''}</header>${body}<section><h2>How to read it</h2><p>Quiet: no hit, no drone lost, no damage and no round close by. Voices on the radio are not counted, so a quiet stretch can still be a scene. Clips and pauses take no time here. Straight: turns less than 8 degrees a second at more than 14 km/h. Still: slower than 5 km/h. Away from mark: moves away from it, more than 25 m off. Pilot A meets the mission for the first time, pilot B knows it. Both are programs, and fly the present version of the game.</p></section><div id="tip" hidden></div>${TAIL}` };
}
const HEAD = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>What the flights say</title><style>
:root{--bg:#f9f9f9;--card:#fff;--ink:#191919;--dim:#666;--grid:#e7e7e7;--s1:#257de0;--s2:#f47230;--s3:#00b894;--bad:#dc3c3d}
@media(prefers-color-scheme:dark){:root{--bg:#0b0b0b;--card:#191919;--ink:#efefef;--dim:#9c9c9c;--grid:#303030;--s1:#338ced;--s2:#e76624;--s3:#00a888}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,sans-serif}header,section{max-width:1080px;margin:20px auto;padding:24px 28px;background:var(--card);border-radius:10px}
h1{font-size:28px;margin:0}h2{font-size:22px;margin:0 0 4px}h3{font-size:16px;margin:28px 0 8px}h4{font-size:13px;margin:0 0 2px;font-weight:600}.lead,.note{color:var(--dim);margin:0 0 8px}
.find{padding-left:18px}.find li{margin:5px 0}figure{margin:0}.map{width:min(620px,100%);border-radius:6px;display:block}.key{display:flex;gap:18px;flex-wrap:wrap;color:var(--dim);font-size:13px;margin:8px 0}.key span{display:flex;gap:6px;align-items:center}
.way{fill:none;stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round}.x{stroke:#dc3c3d;stroke-width:3;stroke-linecap:round}.x0{stroke:#fff;stroke-width:6;stroke-linecap:round}.hit{fill:#00a888;stroke:#fff;stroke-width:2}.miss{fill:#fff;stroke:#191919;stroke-width:2}.scale{fill:none;stroke:#191919;stroke-width:2}.maptext{font:12px system-ui;fill:#191919}
.line{fill:none;stroke-width:2;stroke-linejoin:round}.grid{stroke:var(--grid);stroke-width:1}.tick{font:11px system-ui;fill:var(--dim)}.grid2{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:20px}.small svg{width:100%;display:block}
.wide{overflow-x:auto}table{border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums;width:100%}th,td{text-align:left;padding:6px 10px 6px 0;vertical-align:top}td{white-space:nowrap}td:nth-child(5){white-space:normal}thead th{color:var(--dim);font-weight:500;vertical-align:bottom}tr.me td,tr.me th,tbody tr:not(.bot){border-top:1px solid var(--grid)}tr.bot{color:var(--dim)}tr.bot th{font-weight:400;padding-left:12px}
#tip{position:fixed;pointer-events:none;background:var(--ink);color:var(--card);padding:6px 9px;border-radius:5px;font-size:12px;white-space:pre-line;z-index:9}</style><body>`;
const TAIL = `<script>
const tip=document.querySelector('#tip'),show=(e,t)=>{tip.hidden=!t;if(!t)return;tip.textContent=t;tip.style.left=Math.min(innerWidth-tip.offsetWidth-8,e.clientX+14)+'px';tip.style.top=e.clientY+16+'px'};
for(const s of document.querySelectorAll('[data-tip],[data-bars]')){const d=JSON.parse(s.dataset.tip||s.dataset.bars),b=!!s.dataset.bars,L=document.createElementNS('http://www.w3.org/2000/svg','path');L.setAttribute('class','grid');s.append(L);
s.addEventListener('pointerleave',()=>{show();L.removeAttribute('d')});s.addEventListener('pointermove',e=>{const r=s.getBoundingClientRect(),V=s.viewBox.baseVal,x=(e.clientX-r.left)/r.width*V.width,u=Math.max(0,Math.min(1,(x-d.x[0])/(d.x[1]-d.x[0])));
if(b){const i=Math.round(u*(d.n-1));L.setAttribute('d','M'+(d.x[0]+i/(d.n-1)*(d.x[1]-d.x[0]))+' 8V'+(V.height-34));show(e,'from '+d.k[i]+'\\n'+d.r.map(r=>r[0]+': '+r[1][i]+' %').join('\\n'))}
else{const t=u*d.T;L.setAttribute('d','M'+(d.x[0]+u*(d.x[1]-d.x[0]))+' 8V'+(V.height-18));show(e,Math.round(t)+' s\\n'+d.l.map((g,i)=>{const p=g.reduce((a,b)=>Math.abs(b[0]-t)<Math.abs(a[0]-t)?b:a);return Math.abs(p[0]-t)<2?'attempt '+(i+1)+': '+p[1]+d.u:''}).filter(Boolean).join('\\n'))}})}
</script></body></html>`;
