// The Performance readout, for the owner's own machine: pictures per second and the longest one while flying, and a short summary when a
// mission ends or fails, with a button that copies it as text. Off by default (Settings, or I while flying). Off means that nothing here
// exists: main.js asks once per picture whether there is one. Nothing is sent anywhere.
const HITCH = 33, // ms: a picture that took longer is one the eye can catch
  N = 1000, // half milliseconds counted one by one, everything longer in the last
  NAMES = { spawn: 'new drone', boom: 'explosion', kill: 'target hit', lost: 'drone lost', checkpoint: 'new part', gap: 'gap', hurt: 'target damaged', reward: 'support', request: 'call for help' };
let G,
  P = null;
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'),
  ms = (v) => (v < 10 ? v.toFixed(1) : Math.round(v)) + ' ms',
  esc = (s) => String(s).replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;'));
let heard = false;
// turns it on or off. Gives back the readout, or null
export function perf(game, on) {
  G = game;
  if (on && !P) P = new Perf();
  if (!on && P) P = P.close();
  return P;
}
class Perf {
  constructor() {
    this.few = new Uint32Array(N + 1);
    this.box = document.createElement('div');
    this.box.id = 'perf';
    this.end = document.createElement('div');
    this.end.id = 'perfsum';
    this.end.hidden = true;
    // a press here is not a press on the mission behind it, where any button means to fly again
    for (const k of ['mousedown', 'pointerdown']) this.end.addEventListener(k, (e) => e.stopPropagation());
    document.body.append(this.box, this.end);
    this.reset();
    if (heard) return;
    heard = true;
    for (const k in NAMES) G.bus.on(k, () => P && P.mark(NAMES[k]));
    G.bus.on('start', () => P && P.reset());
    G.fx.listeners.push(() => P && P.mark('explosion'));
  }
  close() {
    this.box.remove();
    this.end.remove();
    return null;
  }
  reset() {
    this.few.fill(0);
    this.n = this.sum = this.work = this.max = 0;
    this.hits = [];
    this.many = 0; // hitches, also those that are not in the list
    this.low = G.post.scale;
    this.t = this.sn = this.sm = 0;
    this.ev = 'take-off';
    this.evT = 0;
    this.shown = false;
    this.end.hidden = true;
    this.where = '';
    this.last = this.ago = 0;
  }
  mark(s) {
    // several things often happen at once
    const near = this.t - this.evT < 0.1 && this.ev.length < 40;
    this.ev = !near ? s : this.ev.includes(s) ? this.ev : this.ev + ' and ' + s;
    this.evT = this.t;
  }
  // which part of the mission
  part() {
    const S = G.story;
    return S ? S.beat.name || '' : G.front ? 'part ' + G.front.part : '';
  }
  // raw: ms since the last picture. work: ms the game's own code took for this one
  frame(raw, work) {
    const F = G.story ? G.story.failed : G.ops.stake.seq;
    if (G.state === 'fly' && raw < 2000) {
      if (this.shown && !F) this.reset(); // flying again from the checkpoint
      this.n++;
      this.t += raw / 1000;
      this.sum += raw;
      this.work += work;
      this.few[Math.min(N, Math.round(raw * 2))]++;
      if (raw > this.max) this.max = raw;
      if (G.post.scale < this.low) this.low = G.post.scale;
      this.sn++;
      if (raw > this.sm) this.sm = raw;
      if (raw > HITCH + 0.5) {
        this.many++;
        if (this.hits.length < 200) this.hits.push({ t: G.t, ms: raw, work: this.last || 0, part: this.part(), at: this.what(F) });
      }
      this.ago += raw;
      if (this.ago > 500) {
        this.box.textContent = `${Math.round((this.sn * 1000) / this.ago)} pictures a second   longest ${Math.round(this.sm)} ms`;
        this.ago = this.sn = this.sm = 0;
      }
      this.where = this.part() || this.where;
    }
    this.last = work; // a long picture is seen in the time to the next
    if (!this.shown && this.n > 60 && ((F && (F.open || F.go)) || (G.state === 'end' && document.querySelector('#debrief:not([hidden])')))) this.show(!!F || !G.result || !G.result.win);
    if (this.shown && G.state === 'menu') this.end.hidden = true;
  }
  what(F) {
    if (F) return 'mission failed picture';
    if (this.t - this.evT < 0.5) return this.ev;
    return G.obsOn ? 'observer picture' : G.ops.cut.on ? 'corner picture' : 'flying';
  }
  // the mean of the slowest hundredth
  worst() {
    let k = Math.max(1, Math.round(this.n / 100)),
      left = k,
      s = 0;
    for (let i = N; i >= 0 && left > 0; i--) {
      const q = Math.min(left, this.few[i]);
      s += (i === N ? Math.max(this.max, N / 2) : i / 2) * q;
      left -= q;
    }
    return s / k;
  }
  text(failed) {
    const a = this.sum / this.n,
      w = Math.max(a, this.worst()),
      where = [G.m.name, this.where].filter(Boolean).join(', ');
    let gpu = '';
    try {
      const x = G.r.getContext(),
        e = x.getExtension('WEBGL_debug_renderer_info');
      gpu = e ? x.getParameter(e.UNMASKED_RENDERER_WEBGL) : '';
    } catch {}
    return {
      head: [`${where}${failed ? ' (failed)' : ''}`, `Average: ${Math.round(1000 / a)} pictures a second (${ms(a)})`, `Worst 1 %: ${Math.round(1000 / w)} pictures a second (${ms(w)})`, `Longest: ${ms(this.max)}`, `Hitches over ${HITCH} ms: ${this.many}`],
      list: this.hits.map((h) => `${clock(h.t)}  ${ms(h.ms)}  ${h.at}${h.part ? ', ' + h.part : ''}`),
      more: this.hits.map((h) => `${clock(h.t)}  ${ms(h.ms)} (game code ${ms(h.work)})  ${h.at}${h.part ? ', ' + h.part : ''}`),
      foot: [`Flown: ${clock(this.t)}, ${this.n} pictures`, `Game code: ${ms(this.work / this.n)} a picture`, `Graphics: ${G.set.quality}, picture ${G.post.rt.width} x ${G.post.rt.height}, lowest sharpness ${Math.round(this.low * 100)} %`, `Window: ${innerWidth} x ${innerHeight}, pixel ratio ${devicePixelRatio}`, gpu && `Graphics chip: ${gpu}`, document.querySelector('#m-ver')?.textContent].filter(Boolean),
    };
  }
  show(failed) {
    this.shown = true;
    const x = this.text(failed),
      e = this.end,
      long = [...this.hits.keys()].sort((a, b) => this.hits[b].ms - this.hits[a].ms).slice(0, 5).sort((a, b) => a - b),
      all = ['Performance', ...x.head, ...x.more, ...x.foot].join('\n');
    e.innerHTML = `<b>Performance</b>${x.head.map((l) => `<p>${esc(l)}</p>`).join('')}${long.length ? `<small>${long.map((i) => esc(x.list[i])).join('<br>')}</small>` : ''}<button>Copy as text</button>`;
    e.hidden = false;
    const b = e.querySelector('button');
    b.onclick = async (v) => {
      v.stopPropagation();
      try {
        await navigator.clipboard.writeText(all);
      } catch {
        const t = document.createElement('textarea');
        t.value = all;
        document.body.append(t);
        t.select();
        document.execCommand('copy');
        t.remove();
      }
      b.textContent = 'Copied';
      b.blur(); // Enter belongs to the mission
    };
    this.all = all;
  }
}
