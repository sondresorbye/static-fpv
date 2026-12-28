import { store } from './input.js';
import { BONUS } from './ops.js';
import { briefMap } from './nav.js';
import { setHead, signalCurve } from './brand.js';
import { SPEAKERS, LINES, textOf, spot } from './lines.js';
import { LANES } from './frontpos.js';
// The mission report. The only place with points, statistics and a personal best.
// The two tempos score differently, so they keep a best each. Missions without support share the old one.
export const bestKey = (G, id, fast) => (fast ? 'rapport.' : 'best.') + id;
const $ = (s) => document.querySelector(s),
  clock = (t) => ((t / 60) | 0) + ':' + String((t | 0) % 60).padStart(2, '0');
// How each drone ended goes to the link, which draws the curve in the report. G.tally: drones (or grenades) that hit, and how many
// in a row. ops.js keeps a streak too, but there a tank counts as four, for earning support. What happens after the mission is over
// does not count.
export function watch(G) {
  const T = (G.tally = { hit: 0, row: 0, best: 0, seen: 0, lit: false }),
    count = (hit) => {
      T.hit += hit ? 1 : 0;
      T.row = hit ? T.row + 1 : 0;
      T.best = Math.max(T.best, T.row);
    };
  G.bus.on('start', () => Object.assign(T, { hit: 0, row: 0, best: 0, seen: 0, lit: false }));
  G.bus.on('lost', (e) => {
    if (G.result) return;
    // the fuel at Colver is no unit, but it is what the drone was sent for
    const lit = !!(G.story && G.story.k && G.story.k.lit),
      fire = lit && !T.lit && G.lost.boom;
    T.lit = lit;
    if (G.frame !== 'bomber') count(e.hit || fire);
    G.link.cut({ ...e, fire, boom: G.lost.boom }, G.t);
  });
  G.bus.on('boom', (e) => {
    if (G.result || e.frame !== 'bomber') return;
    count(G.hits > T.seen);
    T.seen = G.hits;
  });
}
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
  // many kinds become one line, so the report stays on one page
  if (B.length && (G.m.own || B.length > 3)) rows.push(['Outstanding hits', B.reduce((s, b) => s + S.bonus[b][0], 0), B.reduce((s, b) => s + S.bonus[b][1], 0)]);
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
  G.sheet = { rows, old, best: win ? Math.max(old || 0, s) : old, record: win && s > (old || 0), score: s, sig: G.link.flight() };
  return s;
}
// One line from somebody in the squad about the whole mission: ids in lines.js. Only lines that this result and the numbers beside
// it make true. Lines about one strike do not belong here. No line is better than a wrong one.
function quote(G) {
  const S = G.story,
    { win, why } = G.result;
  if (S) return !win ? null : { tur: S.m.wrecks === undefined ? null : ['ll.wrecks.n' + S.m.wrecks, 'll.counted'], daggry: 'db.rest' }[G.mid];
  if (G.ownLost) return 'own.2';
  if (G.front) {
    const { f, f0 } = G.front.F,
      g = G.front.F.gained(),
      by = [0, 1, 2].sort((a, b) => f[b] - f0[b] - (f[a] - f0[a])), // the lane that went best first
      top = by[0],
      low = by[2];
    // the same three results as the headline has. A place is only named when it changed hands and that is how it stands now
    if (!win || g < -45) return f[low] < f0[low] && f0[low] > 0 ? 'fr.lost.b.' + spot(low, f0[low]) : null;
    if (g > 45) return f[top] > f0[top] && f[top] > 0 ? 'fr.took.b.' + spot(top, f[top]) : null;
    return 'fr.act.build';
  }
  if (G.mid === 'convoy') {
    const through = G.trucks.filter((t) => t.alive && t.arrived).length;
    if (win && !through) return 'fr.tr.ok.b';
    if (!win && through > 1) return 'fr.tr.no';
  }
  return /out of drones/.test(why) ? 'any.empty' : null;
}
const BY = { hill: 'Lost behind terrain', wood: 'Lost behind trees', jam: 'Lost to jamming', far: 'Lost out of range' },
  ENDS = { shot: 'Shot down', crash: 'Crashed', tree: 'Flew into a tree', batt: 'Out of battery', reset: 'Given up' };
// what happened to the last drone, in one sentence
function fate(e) {
  if (!e) return 'It was still flying at the end.';
  const at = ' at ' + clock(e.t);
  if (e.why === 'link') return BY[e.by] + at + '.';
  if (e.own) return 'It hit our own people' + at + '.';
  if (e.fire) return 'It set fire to the gas station' + at + '.';
  if (e.hit) return 'Delivered on target' + at + '.';
  if (e.hurt) return 'It hit a vehicle' + at + ', but did not stop it.';
  if (e.boom && e.why === 'crash') return 'It went off' + at + ' without a hit.';
  return ENDS[e.why] + at + '.';
}
// Two columns: what happened on the left, the numbers and the buttons on the right. Made once, from what index.html has.
function columns() {
  const D = $('#debrief');
  if ($('#d-sig')) return;
  const col = (l) => {
      const e = document.createElement('div');
      e.style.cssText = 'display:grid;gap:.8rem;align-content:start;min-width:0;grid-column:' + (l ? 1 : 2);
      return e;
    },
    a = col(true),
    b = col(false),
    add = (t, id) => Object.assign(document.createElement(t), { id }),
    bar = D.querySelector('.bar');
  D.style.cssText = 'width:min(92rem,100%);grid-template-columns:minmax(0,36rem) minmax(0,38rem);column-gap:2.6rem;background:linear-gradient(90deg,rgba(22,20,29,.9) 80rem,transparent 92rem)';
  a.append(D.querySelector('.kick'), $('#d-name'), add('p', 'd-say'), $('#d-why'), add('div', 'd-sig'), $('#d-map'), $('#d-top'));
  b.append($('#d-rows'), bar);
  D.append(a, b);
}
export function report(G) {
  const r = G.result,
    S = G.ops.st,
    N = G.tally,
    R = G.sheet,
    pay = !!G.q.f.payload,
    f = [
      ['Time', clock(G.t)],
      ['Drones used', G.sent],
    ];
  if (pay) {
    f.push(['Hits', N.hit + ' of ' + S.lost], ['Accuracy', S.lost ? Math.round((N.hit / S.lost) * 100) + '%' : 'none']);
    f.push(['Hits in a row', N.best], ['Longest hit', S.far ? Math.round(S.far) + ' m' : 'none']);
  }
  if (G.bomb.on) f.push(['Hits', G.hits], ...G.bomb.rows(), ['Hits in a row', N.best]);
  columns();
  $('#debrief .kick').textContent = r.win ? 'Mission complete' : 'Mission failed';
  setHead($('#d-name'), G.m.name);
  const how = G.ops.stake.why(), // what decided it
    cp = !r.win && G.m.checkpoint && G.m.checkpoint();
  $('#d-again').innerHTML = (cp ? 'From the checkpoint' : 'Fly again') + ' <kbd>Enter</kbd>';
  $('#d-why').textContent = [r.why, how].filter(Boolean).join(' ');
  $('#d-why').hidden = !r.why && !how && !G.story; // campaign.js writes it for a story
  let say = quote(G);
  if (say && ![].concat(say).every((i) => LINES[i])) say = null; // a number nobody has a line for
  const p = say && SPEAKERS[LINES[[].concat(say)[0]].by];
  $('#d-say').hidden = !say;
  if (say) $('#d-say').innerHTML = `<b style="color:var(--sky)">${G.story ? p.name : p.role}</b> ${textOf(say)}`;
  $('#d-sig').hidden = R.sig.v.length < 10;
  if (R.sig.v.length >= 10) $('#d-sig').innerHTML = signalCurve(R.sig.v, { lost: R.sig.lost, title: 'Signal on your last drone' }) + `<p style="margin-top:.4rem">Signal on your last drone. ${fate(R.sig.end)}</p>`;
  // a mission can write its own page, with a map
  const x = G.m.result && G.m.result(G);
  $('#d-map').hidden = $('#d-top').hidden = !x;
  if (x) {
    setHead($('#d-name'), x.name);
    $('#d-why').textContent = x.why;
    $('#d-why').hidden = !x.why;
    if (R.sig.v.length >= 10) $('#d-sig svg').style.height = '5rem'; // room for the map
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
