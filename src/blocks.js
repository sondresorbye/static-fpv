// What lies in the page after the game itself: music, the pictures on the mission cards, and the recorded voices. The browser runs the game as
// soon as it has read that far, and the rest arrives while the menu is shown. build.mjs lays it out in groups, in the order below, and after each
// group stands <script>got("name")</script>. Nothing is unpacked before it is used.
// One element each: <script type="text/voice" data-v="id" data-d="seconds">, text/music data-m, text/card data-c

// The groups after "music" and "cards": a mission and how the names of its lines begin. A mission needs its own group and all before it.
// Lines that are in nobody's list (the observer, support, damage, shouts) are for every mission, and come in the first group
export const GROUPS = [
  ['tur', ['in', 'll']], // and the music of the opening
  ['daggry', ['db']],
  ['kroner', ['uc', 'cn']],
  ['blokk', ['bl']],
  ['tower', ['hr']],
  ['blind', ['bt']],
  ['wire', ['lw']],
  ['bro', ['br']],
  ['ship', ['dw']],
  ['train', ['tn']],
  ['lastbus', ['lb']],
  ['blood', ['bd']],
  ['nightdrive', ['nd']],
  ['front', ['fr', 'fr2']],
  ['snow', ['sn']],
];
const EARLY = ['db.m.n1', 'db.m.n2']; // said in the opening too
export const groupOf = (id) => (EARLY.includes(id) ? null : GROUPS.find((g) => g[1].includes(id.split('.')[0])))?.[0] || GROUPS[0][0];
const groupFor = (mission) => (GROUPS.some((g) => g[0] === mission) ? mission : GROUPS[0][0]); // free flight and the course need what all need

export const clips = new Map(), // id: {e, d}
  tunes = new Map(),
  cards = new Map(),
  here = new Set();
let asked = []; // [map, id, yes, no]
let whole = false;
function take(e) {
  const d = e.dataset;
  if (d.v) clips.set(d.v, { e, d: +d.d });
  else if (d.m) tunes.set(d.m, e);
  else if (d.c) cards.set(d.c, e);
}
function answer() {
  asked = asked.filter(([map, id, yes, no]) => {
    if (map.has(id)) return yes(map.get(id)), false;
    if (whole) return no(new Error('no ' + id)), false;
    return true;
  });
}
if (typeof window !== 'undefined') {
  window.got = (name) => {
    for (let e = document.currentScript.previousElementSibling; e && /^text\//.test(e.type); e = e.previousElementSibling) take(e);
    here.add(name);
    answer();
  };
  // the whole page is here, or the line broke: what has come is all there is
  document.addEventListener('DOMContentLoaded', () => all());
}
// true when nothing more will come
export function all() {
  if (whole) return true;
  if (document.readyState === 'loading') return false;
  whole = true;
  // Something always stands after a block. If nothing does, the line broke in the middle of it: half a file cannot be decoded, so it never came
  for (const e of document.querySelectorAll('script[data-v],script[data-m],script[data-c]')) if (e.nextSibling) take(e);
  answer();
  return true;
}
// the element when it is here. Fails if it never comes
export const when = (map, id) =>
  new Promise((yes, no) => {
    all();
    asked.push([map, id, yes, no]);
    answer();
  });

// A mission that is started before its voices are here waits for them, and only for them. Asked for again while it waits: it starts at once, with
// text only. It also starts if nothing more comes for STALL seconds, and is given up if he goes to another page.
const STALL = 8;
let wait = null;
export function ready(mission, go, ui, now) {
  const k = groupFor(mission),
    line = document.querySelector('#wait'),
    t = performance.now(),
    page = ui.cur;
  if (wait) {
    if (wait.mission === mission && t - wait.t < 700) return; // the same press twice
    const again = wait.mission === mission;
    wait.end();
    if (again) return go();
  }
  if (now || all() || here.has(k)) return go();
  const need = (window.BLOCKS || {})[k] || 1,
    count = () => document.querySelectorAll('script[type^="text/"]').length;
  let n = 0,
    since = t;
  const end = () => (clearInterval(timer), (line.hidden = true), (wait = null)),
    look = () => {
      if (ui.cur !== page) return end();
      const c = count(),
        s = performance.now();
      if (c !== n) (n = c), (since = s);
      if (all() || here.has(k) || s - since > STALL * 1000) return end(), go();
      line.textContent = `Loading the voices, ${Math.min(99, Math.floor((c / need) * 100))} %. Choose it again to start now, with text only.`;
      line.hidden = false;
    },
    timer = setInterval(look, 120);
  wait = { mission, t, end };
  look();
}
