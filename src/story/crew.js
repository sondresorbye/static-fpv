// The people on the radio. Names, how they sound, and who is still alive. See docs/kampanje.md for who they are.
import { store } from '../input.js';
// rate and pitch for the speech synthesis, vol for those who whisper. words: characters a second, for how long a line stays.
export const CREW = {
  orre: { name: 'Orre', rate: 1.04, pitch: 0.92 }, // observer. Never raises her voice
  eik: { name: 'Eik', rate: 1.24, pitch: 1.12 }, // squad leader, young, a little too fast
  krok: { name: 'Krok', rate: 0.98, pitch: 0.55 }, // mechanic, dry
  hald: { name: 'Hald', rate: 1.02, pitch: 0.74 }, // command
  lo: { name: 'Lo', rate: 1.1, pitch: 1.4, vol: 0.5 }, // listener, 19, whispers
  siv: { name: 'Siv', rate: 1.16, pitch: 1.3 }, // medic
  myr: { name: 'Myr', rate: 0.94, pitch: 0.42 }, // machine gun
  berg: { name: 'Berg', rate: 0.92, pitch: 0.62 },
  rim: { name: 'Rim', rate: 1.2, pitch: 0.95 },
  tinde: { name: 'Tinde', rate: 1.2, pitch: 0.8 },
  ask: { name: 'Ask', rate: 1.02, pitch: 1.05 },
  vik: { name: 'Vik', rate: 1.14, pitch: 1.2 },
};
export const SQUAD = ['eik', 'lo', 'siv', 'myr', 'berg', 'rim', 'tinde', 'ask', 'vik'];
const FRESH = () => ({ v: 1, done: {}, lost: {}, facts: {}, at: null, open: false });
// What the campaign remembers between missions. lost: {name: mission}. facts: small numbers and words from the missions.
// done: {mission: {n, t, ...}}. at: the last checkpoint of a mission that is not finished.
export class Memory {
  constructor() {
    const d = store.get('camp'),
      f = FRESH();
    this.d = f;
    if (d && typeof d === 'object' && d.v === 1) for (const k in f) if (d[k] !== undefined && (d[k] === null ? k === 'at' : typeof d[k] === typeof f[k] || k === 'at')) f[k] = d[k];
    for (const k of ['done', 'lost', 'facts']) if (!f[k] || Array.isArray(f[k])) f[k] = {};
  }
  save() {
    store.set('camp', this.d);
  }
  alive(id, before) {
    const m = this.d.lost[id];
    return !m || m === before; // somebody lost in this very mission is there again when it is flown again
  }
}
const NUM = ['ingen', 'én', 'to', 'tre', 'fire', 'fem', 'seks', 'sju', 'åtte', 'ni', 'ti', 'elleve', 'tolv', 'tretten', 'fjorten', 'femten', 'seksten', 'sytten', 'atten', 'nitten', 'tjue'],
  TEN = { 20: 'tjue', 30: 'tretti', 40: 'førti', 50: 'femti', 60: 'seksti', 70: 'sytti', 80: 'åtti', 90: 'nitti' };
export const word = (n) => NUM[n] || (n < 100 ? TEN[n - (n % 10)] + (n % 10 ? NUM[n % 10].replace('én', 'en') : '') : String(n));
export const Word = (n) => word(n)[0].toUpperCase() + word(n).slice(1);
