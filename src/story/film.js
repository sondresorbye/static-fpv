// The opening as a finished film: one file beside the page. build.mjs writes its name and size into the page (window.OPENING, from opening.json).
// No name, no file, a line that is too slow, or a browser that says no: then the opening made in the game is shown, see intro.js.
// It comes by itself once (facts.film), and after that from "Watch the opening". It ends with the goggles on, so Last Light begins in the
// picture of the drone.
//   opening.look()     in the menu, every picture: gets the film when the page is whole and the menu has stood for a moment
//   opening.begins()   a mission starts: nothing is fetched while he flies
//   opening.wants()    shall it be shown now? See EVENING.jordet in clipplan.js
//   opening.scenes()   what the Intro runs
import { YES } from '../input.js';
import { all } from '../blocks.js';
import { word } from './intro.js';
const $ = (s) => document.querySelector(s),
  REST = 2, // seconds the menu stands before anything is fetched
  WAIT = 3, // the longest he looks at static before it
  STUCK = 1, // the picture stands still this long: the line has let go
  GONE = 2, // static after that, and then the mission
  HINT = 6, // how long the way to skip it is shown
  LOUD = -12; // LUFS with Sound at 60, as it is from the start. There the opening made in the game is -11.6, Last Light after it -10.7 and the
// music of the menu -21. film.mjs writes how loud a film is. A louder one is turned down, but a <video> cannot be turned up: at 60 it plays as it is
const off = () => !window.OPENING || (/test/.test(location.hash) && !/film/.test(location.hash)) || !!navigator.connection?.saveData;
class Opening {
  v = null; // the <video>, while there is one
  state = ''; // '' nothing yet, loading, ready, broken, late (it did not come, and is not asked for again before he has been in the menu)
  look(G, ui, now = performance.now()) {
    if (off()) return;
    if (this.state === 'late') this.state = '';
    this.since ??= now;
    if (this.state || document.readyState !== 'complete' || !all()) return;
    if (now - this.since > REST * 1000 && (!G.camp.mem.d.facts.film || (ui.cur === 'brief' && ui.mid === 'tur'))) this.load();
  }
  begins(id, from) {
    this.since = null;
    if (id !== 'tur' || from) this.drop();
  }
  load() {
    const v = (this.v = document.createElement('video')),
      f = window.OPENING;
    this.state = 'loading';
    v.preload = 'auto';
    v.playsInline = v.disableRemotePlayback = true;
    v.addEventListener('canplaythrough', () => this.v === v && (this.state = 'ready'));
    v.addEventListener('error', () => this.v === v && (this.state = 'broken'));
    v.src = f.file + (/^http/.test(location.protocol) ? '?' + f.sha256.slice(0, 8) : ''); // a new film is never the old one from the cache
    v.load();
  }
  drop(state = '') {
    const v = this.v;
    this.v = null;
    this.state = state;
    if (!v) return;
    v.pause();
    v.remove();
    v.removeAttribute('src');
    v.load(); // gives back the memory and the line
  }
  wants(G, asked) {
    return !off() && !/broken|late/.test(this.state) && (asked || !G.camp.mem.d.facts.film);
  }
  // old: makes the scenes of the opening in the game, or none when he has seen it
  scenes(F, asked, old) {
    if (!this.wants(F.G, asked)) return this.drop('late'), old();
    if (!this.state) this.load();
    return [this.state === 'ready' ? movie(F, old) : wait(F, old)];
  }
}
export const opening = new Opening();

// over the picture of the game and under everything else
const put = (e) => ((e.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;' + e.style.cssText), $('#nav').after(e), e);
// quiet static, with the logo when there is something to wait for
function snow(F, logo) {
  let W, c;
  return {
    open() {
      F.G.snd.mute(true);
      if (!logo) return;
      c = put(document.createElement('canvas'));
      c.style.opacity = 0;
      W = word(c);
    },
    look(u, t) {
      const on = !logo || t > 0.3; // most often it is ready before he sees any of this
      u.air.value.set(on ? 1 : 0, 0.1, 0, 0.4);
      u.dark.value = on ? 0.72 : 1;
      if (c && on) (c.style.opacity = 0.9), W(0);
    },
    close() {
      c && c.remove();
      F.G.snd.mute(false);
    },
  };
}
function wait(F, old) {
  const s = snow(F, true);
  let done = false;
  return {
    ...s,
    len: WAIT,
    over(t) {
      if (done || (opening.state === 'loading' && t < WAIT)) return done;
      const ready = opening.state === 'ready';
      if (!ready) opening.drop('late');
      F.scenes.push(...(ready ? [movie(F, old)] : old()));
      return (done = true);
    },
    close() {
      s.close();
      if (!done) opening.drop(F.skipped ? 'late' : '');
    },
  };
}
function movie(F, old) {
  const { G } = F;
  let v, box, hint,
    done = false,
    no = false, // the browser will not play it
    at = 0,
    still = 0;
  // Volume in the settings. Not through the game's mixer: from a page opened as a file the browser would give silence
  const level = () => {
      v.volume = Math.min(1, 10 ** ((LOUD - (window.OPENING.loud ?? LOUD)) / 20)) * Math.min(1, G.snd.vol / 0.6);
      v.muted = !G.snd.vol; // his own choice, and a silent film may always start
    },
    play = () => v.play()?.catch((e) => e.name !== 'AbortError' && (no = true)),
    me = {
      len: window.OPENING.sec || 62,
      handed: 1,
      covers: true, // nothing of the game is drawn behind it
      open() {
        v = opening.v;
        G.snd.mute(true);
        box = put(document.createElement('div'));
        box.id = 'h-film';
        box.style.background = '#000';
        v.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain';
        hint = document.createElement('p');
        hint.className = 'osd';
        hint.style.cssText = 'position:absolute;right:2.2rem;bottom:1.4rem;margin:0;font-size:.8rem;opacity:.8;transition:opacity .6s';
        hint.textContent = G.input.hasRadio ? YES + ': skip' : 'Enter: skip';
        box.append(v, hint);
        level();
        play();
      },
      // the film is the clock, not the steps of the game
      step(t, dt) {
        level();
        if (t > HINT) hint.style.opacity = 0;
        still = v.currentTime === at ? still + dt : 0;
        at = v.currentTime;
        if (at) F.seen = true;
        if (done || v.ended || !(no || still > STUCK || (v.error && !at))) return;
        me.handed = 0;
        F.seen = false;
        F.scenes.splice(F.i + 1, 0, ...(at ? [{ ...snow(F), len: GONE }] : old()));
        done = true;
      },
      over: () => done || v.ended,
      hold: (on) => (on ? v.pause() : play()),
      close() {
        opening.drop(done ? 'late' : '');
        box.remove();
        G.snd.mute(false);
      },
    };
  return me;
}
