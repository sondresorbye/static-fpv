import { play } from './hitsound.js';
import { LINES, SPEAKERS, pool, textOf } from './lines.js';
import { Voice } from './voice.js';
// The radio net: who says what. One line at a time, and a line that is no longer news is dropped, never queued.
// All words are in lines.js. A message is one id, or a few that are played one after another.
export class Radio {
  constructor(G) {
    this.G = G;
    this.last = {};
    this.want = null; // the line waiting for its moment
    this.voice = new Voice(G);
  }
  // A line from a pool, never the same twice in a row. A key that is no pool is a line itself.
  pick(k) {
    const p = pool(k);
    if (!p.length) return k;
    let i = (Math.random() * p.length) | 0;
    if (i === this.last[k]) i = (i + 1) % p.length;
    this.last[k] = i;
    return p[i];
  }
  clear() {
    this.want = null;
    this.calm = 0;
    this.voice.stop();
  }
  // ids: a line or a list of lines. o.wait: seconds before it is said. o.low: only when nobody is talking. o.quiet: text only.
  // o.who: a name for the screen, instead of the one in SPEAKERS ("Squad 3").
  // o.rank: 2 a call for help, 1 news from the front, 0 everything else. A line never pushes aside one of higher rank, and
  // small talk is dropped for a moment after a call for help. Returns whether it will be said.
  say(ids, o = {}) {
    ids = [].concat(ids);
    if (!ids.every((i) => LINES[i])) return console.error('no such line: ' + ids), false;
    const k = o.rank || 0,
      m = this.G.m;
    if (this.G.ops.stake.mute && !o.end) return false;
    if (this.want && (o.low || (this.want.rank || 0) > k)) return false;
    if (k < 1 && this.calm > 0) return false;
    if (m && m.cast && !m.cast(k)) return false; // a story may want silence
    const p = SPEAKERS[LINES[ids[0]].by];
    this.want = { t: o.wait ?? 0.3, ...o, ids, who: o.who || (m && m.story ? p.name : p.role) };
    return true;
  }
  // A warning or a report about the drone, k: a line or a pool. It is on the screen at once. It is heard too, if nobody is
  // in the middle of something that matters.
  // In a mission with a story it is short, and it is dropped while somebody in the story is talking or about to.
  tell(k) {
    const S = this.G.story;
    // S.jam: the radio is dead, so nobody can report anything (The Long Wire)
    if ((S && (S.mute || S.jam || S.talk > 0 || S.q.length)) || this.G.ops.stake.mute) return;
    const id = this.pick(k);
    if (!(this.rank && this.voice.busy) && this.say(id, { wait: 0.05, rank: 1, stay: S ? 2.5 : 7 })) return;
    const p = SPEAKERS[LINES[id].by];
    this.G.msgs.push({ who: this.G.m && this.G.m.story ? p.name : p.role, s: LINES[id].text, t: S ? 2.5 : 7, rank: 1 });
    this.G.trim();
    this.G.showMsgs();
  }
  // somebody presses the key and says nothing
  key(who, t) {
    this.voice.stop();
    this.want = null;
    this.G.msgs.push({ who, s: '...', t, rank: 0 });
    this.G.trim();
    this.G.showMsgs();
    this.click();
  }
  click() {
    play(this.G.snd, 'open');
    play(this.G.snd, 'close', 0, 0.13);
  }
  update(dt) {
    this.calm = Math.max(0, (this.calm || 0) - dt);
    const w = this.want;
    if (!w || (w.t -= dt) > 0) return;
    this.want = null;
    this.rank = w.rank || 0; // of what is said now
    const G = this.G,
      len = (!w.quiet && this.voice.length(w.ids)) || 0; // seconds, if it is recorded
    if (w.rank) this.calm = Math.max(w.hold || (w.rank > 1 ? 2.6 : 1.4), len);
    // the subtitle stays for as long as the voice lasts
    G.msgs.push({ who: w.who, s: textOf(w.ids), t: Math.max(w.stay || (w.rank > 1 ? 6 : 4.5), len + 0.6), rank: w.rank || 0, live: len ? performance.now() + len * 1000 : 0 });
    G.trim();
    G.showMsgs();
    if (w.quiet || (w.low && this.voice.busy) || !this.voice.say(w.ids, w.tone)) this.click(); // nobody speaks
  }
}
