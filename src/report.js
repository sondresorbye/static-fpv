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
  if (S.man[0]) rows.push(['Soldater', S.man[0], S.man[1]]);
  if (S.veh[0]) rows.push(['Kjøretøy', S.veh[0], S.veh[1]]);
  const B = Object.keys(S.bonus);
  // a long battle gives many kinds: they become one line, so the report stays on one page
  if (G.m.own && B.length) rows.push(['Særlig gode treff', B.reduce((s, b) => s + S.bonus[b][0], 0), B.reduce((s, b) => s + S.bonus[b][1], 0)]);
  else for (const b in BONUS) if (S.bonus[b]) rows.push([BONUS[b][0], S.bonus[b][0], S.bonus[b][1]]);
  if (S.near[0]) rows.push(['Prosjektiler tett forbi', S.near[0], S.near[1]]);
  if (S.dodge[0]) rows.push(['Unnamanøvrer', S.dodge[0], S.dodge[1]]);
  if (S.own) rows.push(['Egne truffet', S.own, -100 * S.own]);
  const rest = Math.round(G.score - rows.reduce((s, r) => s + r[2], 0));
  if (rest) rows.push([G.m.scan ? 'Mål merket' : G.m.own ? 'Hjelp til lagene' : 'Annet', '', rest]);
  if (time) rows.push(['Tid til overs', '', time]);
  if (left) rows.push(['Droner til overs', G.left, left]);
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
      ['Tid', clock(G.t)],
      ['Droner brukt', G.sent],
    ];
  if (pay) {
    f.push(['Treff', S.hit + ' av ' + S.lost], ['Treffprosent', S.lost ? Math.round((S.hit / S.lost) * 100) + ' %' : 'ingen']);
    f.push(['Treff på rad', S.best], ['Lengste treff', S.far ? Math.round(S.far) + ' m' : 'ingen']);
  }
  if (G.bomb.on) f.push(['Treff', G.hits], ...G.bomb.rows(), ['Treff på rad', S.best]);
  $('#d-name').textContent = r.win ? 'Oppdraget er fullført' : 'Oppdraget er mislykket';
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
    `<tfoot><tr><td>Poeng</td><td></td><td>${R.score}</td></tr></tfoot></table>` +
    `<p class="best">${R.record ? (R.old ? 'Ny personlig rekord. Forrige var ' + R.old + '.' : 'Første fullførte rapport. Dette er tallet å slå.') : R.best ? 'Personlig rekord: ' + R.best + '.' : 'Ingen personlig rekord ennå. Den settes når du fullfører.'}</p>`;
}
