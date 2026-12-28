import { store } from './input.js';
import { BONUS } from './ops.js';
import { briefMap } from './nav.js';
// The mission report. The only place with points, statistics and a personal best.
// The two tempos score differently, so they keep a best each. Missions without support share the old one.
export const bestKey = (G, id, fast) => (fast ? 'rapport.' : 'best.') + id;
const $ = (s) => document.querySelector(s),
  clock = (t) => ((t / 60) | 0) + ':' + String((t | 0) % 60).padStart(2, '0');
// Works out the final score. Called once, when the mission ends.
export function settle(G, win) {
  const S = G.ops.st,
    k = bestKey(G, G.mid, G.ops.fast),
    old = store.get(k),
    time = win && !G.m.own ? Math.max(0, Math.round(600 - G.t)) : 0,
    left = win && isFinite(G.left) && !G.m.own ? Math.max(0, G.left) * (G.bomb.on ? 300 : 80) : 0,
    rows = [];
  if (S.man[0]) rows.push(['Soldiers', S.man[0], S.man[1]]);
  if (S.veh[0]) rows.push(['Vehicles', S.veh[0], S.veh[1]]);
  const B = Object.keys(S.bonus);
  // a long battle gives many kinds: they become one line, so the report stays on one page
  if (G.m.own && B.length) rows.push(['Outstanding hits', B.reduce((s, b) => s + S.bonus[b][0], 0), B.reduce((s, b) => s + S.bonus[b][1], 0)]);
  else for (const b in BONUS) if (S.bonus[b]) rows.push([BONUS[b][0], S.bonus[b][0], S.bonus[b][1]]);
  if (S.near[0]) rows.push(['Rounds that passed close', S.near[0], S.near[1]]);
  if (S.dodge[0]) rows.push(['Threats evaded', S.dodge[0], S.dodge[1]]);
  if (S.own) rows.push(['Own people hit', S.own, -100 * S.own]);
  const rest = Math.round(G.score - rows.reduce((s, r) => s + r[2], 0));
  if (rest) rows.push([G.m.own ? 'Help to the squads' : 'Other', '', rest]);
  if (time) rows.push(['Time left over', '', time]);
  if (left) rows.push(['Drones left over', G.left, left]);
  const s = Math.round(G.score) + time + left;
  if (win && (!old || s > old)) store.set(k, s);
  G.sheet = { rows, old, best: win ? Math.max(old || 0, s) : old, record: win && s > (old || 0), score: s };
  return s;
}
export function report(G) {
  const r = G.result,
    S = G.ops.st,
    R = G.sheet,
    pay = !!G.q.f.payload,
    f = [
      ['Time', clock(G.t)],
      ['Drones used', G.sent],
    ];
  if (pay) {
    f.push(['Hits', S.hit + ' of ' + S.lost], ['Accuracy', S.lost ? Math.round((S.hit / S.lost) * 100) + '%' : 'none']);
    f.push(['Hits in a row', S.best], ['Longest hit', S.far ? Math.round(S.far) + ' m' : 'none']);
  }
  if (G.bomb.on) f.push(['Hits', G.hits], ...G.bomb.rows(), ['Hits in a row', S.best]);
  $('#d-name').textContent = r.win ? 'Mission complete' : 'Mission failed';
  $('#d-why').textContent = r.why ? G.m.name + '. ' + r.why : G.m.name;
  // a mission can write its own page, with a map
  const x = G.m.result && G.m.result(G);
  $('#d-map').hidden = $('#d-top').hidden = !x;
  if (x) {
    $('#d-name').textContent = x.name;
    $('#d-why').textContent = x.why;
    $('#d-top').innerHTML = x.top.map((a) => `<li class="${a[2] ? 'up' : ''}"><i>${a[0]}</i> ${a[1]}</li>`).join('');
    briefMap($('#d-map'), G.world, x.map);
    f.push(...x.rows);
  }
  $('#d-rows').innerHTML =
    `<div class="facts">${f.map((a) => `<div><span>${a[0]}</span><b>${a[1]}</b></div>`).join('')}</div>` +
    `<table class="sheet"><tbody>${R.rows.map((a) => `<tr><td>${a[0]}</td><td>${a[1]}</td><td>${a[2]}</td></tr>`).join('')}</tbody>` +
    `<tfoot><tr><td>Score</td><td></td><td>${R.score}</td></tr></tfoot></table>` +
    `<p class="best">${R.record ? (R.old ? 'New personal best. The last one was ' + R.old + '.' : 'First completed report. This is the number to beat.') : R.best ? 'Personal best: ' + R.best + '.' : 'No personal best yet. It is set when you complete the mission.'}</p>`;
}
