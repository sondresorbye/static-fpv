// The people on the radio. Names, how they sound, and who is still alive. See docs/campaign.md for who they are.
// The keys are the internal ids, from before the people got their English names. Saved games use them, so they stay. by: the key in
// SPEAKERS (lines.js), where the name on the screen is and what the recordings are called.
import { store } from '../input.js';
import { SPEAKERS } from '../lines.js';
export { word, Word } from '../lines.js';
// rate, pitch and vol: for the browser's own voice, when a line is not recorded
export const CREW = {
  orre: { by: 'odell', rate: 1.04, pitch: 0.92 }, // observer. Never raises her voice
  eik: { by: 'tully', rate: 1.24, pitch: 1.12 }, // squad leader, young, a little too fast
  krok: { by: 'bram', rate: 0.98, pitch: 0.55 }, // mechanic, dry
  hald: { by: 'hollis', rate: 1.02, pitch: 0.74 }, // command
  lo: { by: 'joss', rate: 1.1, pitch: 1.4, vol: 0.5 }, // listener, 19, whispers
  siv: { by: 'sabine', rate: 1.16, pitch: 1.3 }, // medic
  myr: { by: 'duggan', rate: 0.94, pitch: 0.42 }, // machine gun
  berg: { by: 'kemp', rate: 0.92, pitch: 0.62 }, // the oldest
  rim: { by: 'rafferty', rate: 1.2, pitch: 0.95 },
  tinde: { by: 'pike', rate: 1.2, pitch: 0.8 },
  ask: { by: 'linden', rate: 1.02, pitch: 1.05 }, // marksman
  vik: { by: 'vance', rate: 1.14, pitch: 1.2 }, // radio
  marlow: { by: 'marlow', rate: 0.9, pitch: 0.6 }, // drives the bus, thirty years on the same line
};
export const TONE = {}; // by speaker
for (const k in CREW) (CREW[k].name = SPEAKERS[CREW[k].by].name), (TONE[CREW[k].by] = CREW[k]);
export const SQUAD = ['eik', 'lo', 'siv', 'myr', 'berg', 'rim', 'tinde', 'ask', 'vik'];
const FRESH = () => ({ v: 1, done: {}, lost: {}, facts: {}, at: null, open: false, kept: {}, struck: {}, news: 0 });
// What the campaign remembers between missions. lost: {name: mission}. facts: small numbers and words from the missions.
// done: {mission: {n, t, ...}}. at: the last checkpoint of a mission that is not finished. kept: missions that stay open although one that
// came later stands before them in the list. struck: {name: mission}, the lines that are drawn in the photograph, see photo.js.
export class Memory {
  constructor() {
    const d = store.get('camp'),
      f = FRESH();
    this.d = f;
    if (d && typeof d === 'object' && d.v === 1) for (const k in f) if (d[k] !== undefined && (d[k] === null ? k === 'at' : typeof d[k] === typeof f[k] || k === 'at')) f[k] = d[k];
    for (const k of ['done', 'lost', 'facts', 'kept', 'struck']) if (!f[k] || Array.isArray(f[k])) f[k] = {};
    // Sabine cannot be lost before The Front Line: The Last Bus and Blood Run need her. Older saves may have her among the dead
    delete f.lost.siv;
    delete f.struck.siv;
    if (f.at && f.at.m && f.at.m.lost) delete f.at.m.lost.siv;
    // High Rise came in 0.9.0, between Block 9 and Blind Them. Whoever had Blind Them open keeps it
    if (d && !d.kept && f.done.blokk) f.kept.blind = 1;
    // the photograph came later: whoever was dead already has a line
    if (d && !d.struck) Object.assign(f.struck, f.lost);
    // and The Long Wire came between Blind Them and The Bridge. news: which of these a save has been through
    if (d && !(d.news >= 1) && f.done.blind) f.kept.bro = 1;
    f.news = 1;
  }
  save() {
    store.set('camp', this.d);
  }
  alive(id, before) {
    const m = this.d.lost[id];
    return !m || m === before; // somebody lost in this very mission is there again when it is flown again
  }
}
