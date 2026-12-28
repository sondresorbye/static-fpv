import { play } from './hitsound.js';
// The radio net: who says what. One line at a time, and a line that is no longer news is dropped, never queued.
const NUM = ['ingen', 'én', 'to', 'tre', 'fire', 'fem', 'seks', 'sju', 'åtte', 'ni', 'ti', 'elleve', 'tolv'];
export const num = (n) => NUM[n] || String(n);
const Cap = (s) => s[0].toUpperCase() + s.slice(1);
export const LINES = {
  men1: ['Treff bekreftet. Én nede.', 'Én nede.', 'Godt treff. Én nede.', 'Bekreftet. En mann ute.'],
  men: ['Treff bekreftet. # nede.', '# nede.', 'Bekreftet. # ute.', 'Godt treff. # nede.'],
  group: ['Midt i gruppa. # nede.', 'Treff bekreftet. # nede.', '# nede på ett treff.', 'Bekreftet. # ute.'],
  room: ['Treff inne i bygget. # nede.', 'Du traff rommet. # nede.', 'Bekreftet inne i bygget. # nede.'],
  truck: ['Bilen er ute.', 'Treff bekreftet. Bilen brenner.', 'Forsyningsbilen er stanset.'],
  lorry: ['Lastebilen er ute.', 'Treff bekreftet. Lastebilen brenner.'],
  uaz: ['Terrengbilen er ute.', 'Treff bekreftet. Terrengbilen brenner.'],
  tank: ['Stridsvognen er ute.', 'Treff bekreftet. Stridsvognen brenner.'],
  ifv: ['Panservognen er ute.', 'Treff bekreftet. Panservognen brenner.'],
  jammer: ['Støysenderen er borte.', 'Treff bekreftet. Støysenderen er ute.'],
  gun: ['Kanonen er ute.', 'Treff bekreftet. Kanonen er ødelagt.'],
  nest: ['Maskingeværet er ute.', 'Treff bekreftet. Reiret er stille.'],
  mortar: ['Bombekasteren er ute.', 'Treff bekreftet. Bombekasteren er borte.'],
  crates: ['Lageret går i lufta.', 'Treff bekreftet. Lageret er borte.'],
  hurt: ['Treff @, men den holder ut.', 'Treff @. Den er skadet, ikke ute.', 'Treff @. Den må ha ett til.'],
  miss: ['Bom, @.', 'Ikke treff. @.', 'Bom. @.'],
  far: ['Bom. Ingen i nærheten.', 'Ikke treff. Ingen der.', 'Bom. Det var tomt der.'],
  wall: ['Bom. Veggen tok smellen.', 'Ikke treff. Det var en vegg imellom.'],
  own: ['Stans! Det var våre egne.', 'Du traff våre egne. Se etter blå bånd.'],
  shot: ['Dronen er skutt ned.', 'Vi mistet den. Skutt ned.', 'Skutt ned.'],
  tree: ['Dronen traff et tre.', 'Den satte seg i et tre.'],
  crash: ['Dronen krasjet.', 'Dronen er i bakken.'],
  link: ['Kontakten med dronen er tapt.'],
  reset: ['Forstått. Ny drone.'],
  batt: ['Tomt batteri.'],
  next: ['Neste drone er i lufta.', 'Neste er på vei inn.', 'Ny drone i lufta.'],
};
export class Radio {
  constructor(G) {
    this.G = G;
    this.last = {};
    this.want = null; // the line waiting for its moment
    this.S = window.speechSynthesis || null;
    const find = () => {
      const v = this.S ? this.S.getVoices().filter((v) => /^(nb|no|nn)\b/i.test(v.lang.replace('_', '-'))) : [];
      // the better downloaded voices first
      this.voice = v.sort((a, b) => /premium|enhanced|forbedret/i.test(b.name) - /premium|enhanced|forbedret/i.test(a.name))[0] || null;
    };
    find();
    if (this.S && this.S.addEventListener) this.S.addEventListener('voiceschanged', find);
  }
  // A line from a pool, never the same twice in a row.
  pick(k, n, at) {
    const p = LINES[k];
    let i = (Math.random() * p.length) | 0;
    if (i === this.last[k]) i = (i + 1) % p.length;
    this.last[k] = i;
    let s = p[i];
    if (n !== undefined) s = s.replace(/(^|\. )?#/, (m, a) => (a !== undefined ? a : '') + Cap(num(n)));
    if (at) s = s.replace(/(^|\. )?@/, (m, a) => (a ? a + Cap(at) : at));
    return s;
  }
  clear() {
    this.want = null;
    this.calm = 0;
    if (this.S) this.S.cancel();
  }
  // who: Observatør, Ledelsen. o.wait: seconds before it is said. o.low: only when nobody is talking. o.quiet: text only.
  // o.rank: 2 a call for help, 1 news from the front, 0 everything else. A line never pushes aside one of higher rank, and
  // small talk is dropped for a moment after a call for help. Returns whether it will be said.
  say(who, s, o = {}) {
    const k = o.rank || 0;
    if (this.want && (o.low || (this.want.rank || 0) > k)) return false;
    if (k < 1 && this.calm > 0) return false;
    if (this.G.m && this.G.m.cast && !(who = this.G.m.cast(who, k))) return false; // a story has names for the voices, and may want silence
    this.want = { who, s, t: o.wait ?? 0.3, ...o };
    return true;
  }
  update(dt) {
    this.calm = Math.max(0, (this.calm || 0) - dt);
    const w = this.want;
    if (!w || (w.t -= dt) > 0) return;
    this.want = null;
    const G = this.G;
    if (w.rank) this.calm = w.hold || (w.rank > 1 ? 2.6 : 1.4);
    G.msgs.push({ who: w.who, s: w.s, t: w.stay || (w.rank > 1 ? 6 : 4.5), rank: w.rank || 0 });
    G.trim();
    G.showMsgs();
    play(G.snd, 'open');
    if (w.quiet || G.set.voice === 'off' || !this.voice || (w.low && this.S.speaking)) return play(G.snd, 'close', 0, 0.13);
    this.S.cancel(); // news replaces old news
    const u = new SpeechSynthesisUtterance(w.s);
    u.voice = this.voice;
    u.lang = this.voice.lang;
    const o = w.voice || {};
    u.rate = o.rate || 1.18;
    u.pitch = o.pitch || 0.85;
    u.volume = Math.min(1, G.snd.vol * 0.75 * (o.vol || 1));
    u.onend = () => play(G.snd, 'close');
    this.S.speak(u);
  }
}
