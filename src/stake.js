import { clamp, lerp } from './util.js';
import { C, FONT } from './brand.js';
import { Failed, tail } from './story/fail.js';
const TEST = location.hash.includes('test'); // there the end goes straight to the report, unless `film` is set
// What can be lost right now, and how it is going. A mission answers with stake(G) => null or
//   { name, hold, trend, near, left, at }
//   name   two or three words, "The trench"        hold  1 safe to 0 lost
//   trend  -1 falling fast to 1 recovering (left out: worked out here from hold)
//   near   a plain fact, "Five men, 60 m", or ''    left  seconds until it is lost, or null
//   at     [x, z], where it is. The shells, the smoke and the last picture go there. Without it there are none
//   look   [x, z], where the enemy comes from: a camera among our people looks that way when they are lost
// When it is over, this.fin is { r: 'win' or the reason, hint, p, eye, dead }. The reason is one sentence of at most 45 letters,
// straight to the player. hint: what to do differently, when he has failed the same way twice. dead: the camera there is destroyed.
// This file shows it, always in the same place, lets the radio and the ground around it follow, tells a turning point, and
// holds the mission back for a few seconds at the end, so that you see it happen.
//
// Every number that decides how hard a mission is stands in this table.
export const TUNE = {
  // hold under these is "under pressure" and "breaking". back: how much better it must be to leave the state again
  state: { press: 0.62, brk: 0.3, back: 0.05 },
  // a jump of at least this much within 6 s is a turning point
  turn: 0.09,
  end: 4.6, // seconds of the last picture
  // press: hold lost per second for each enemy who fires. rest: won back per second when nobody does. hit: won for each one taken,
  // broke: for the whole group. stun: seconds the others keep their heads down. own: our people. first, gap: seconds to the first
  // wave and between waves. breath: seconds of peace at least when a wave is beaten. waves: groups in each. idle: seconds before it
  // starts when the pilot does not take off
  forest: { press: 0.0021, rest: 0.011, hit: 0.018, broke: 0.05, stun: 5, own: 7, first: 6, gap: 42, breath: 9, waves: [2, 2, 2, 3], idle: 20, spare: 5 },
  ruins: { press: 0.0034, rest: 0.011, hit: 0.03, broke: 0.09, stun: 7, own: 6, first: 6, gap: 48, breath: 10, waves: [1, 1, 2, 2], idle: 20 },
  // speed of the trucks, seconds they stop when one is hit, and speed after that
  convoy: { speed: 4.3, halt: 10, after: 5.3 },
  // adv: added to the balance of the level. tide: how much worse it gets through each act. lost: seconds with two trenches gone.
  // help: factor on everything the pilot does for a lane. retake: seconds before we try to take a lost trench back
  // force: how much an attacking soldier weighs when a position is about to change hands.
  // fierce: how much one man in a squad that the pilot has not hit weighs, so that such a squad always takes the position.
  // nerve: how many of the six the pilot must take before the squad loses it.
  // lost: seconds they may stand in our trench. crowd: men the pilot must take from a gathering, or from those in our trench.
  // gather: seconds before they spread out. tank: seconds from when it stops until it has shot the position to pieces.
  // over: how long a part may go on after its time.
  // drones: what a breather brings, on top of what is left. Never less than the mission starts with, and at most `over` more.
  // least: the worst balance a lane can start a new part with
  // tough: how much of our fire counts against an attack that the pilot has not hit yet
  front: { adv: 0, force: 1.6, grow: 0.1, fierce: 6, nerve: 3, tough: 0.15, tide: { build: -0.4, peak: -1, breath: 0, again: -1.3, storm: -1.7, storm2: -2, final: -2.3 }, least: -0.4, drones: { strike: 3, seven: 1, bomber: 0, over: 1 }, lost: 24, crowd: 2, gather: 38, tank: 22, over: 150, help: 0.6, retake: 75 },
};
const STATE = ['HOLDING', 'UNDER PRESSURE', 'BREAKING'],
  rr = (a, b) => a + Math.random() * (b - a),
  clock = (s) => ((s / 60) | 0) + ':' + String((s | 0) % 60).padStart(2, '0');
export class Stake {
  constructor(G) {
    this.G = G;
    this.table = TUNE; // for the tests
    G.bus.on('kill', (e) => {
      if (e.how !== 'swarm' && e.how !== 'arty') this.struck = { t: G.t, h: this.now ? this.now.hold : 1, e };
    });
    G.bus.on('checkpoint', (e) => {
      this.cp = { t: 0, name: (e.name || '').toUpperCase() };
      G.snd.beep(1320, 0.07, 0.09, 2);
    });
    this.film = !TEST;
    this.shut = 9; // seconds since the way back in
    this.fails = {}; // how many times in a row he has failed each way
    this.reset();
  }
  reset() {
    if (this.seq) this.seq.end();
    if (this.scene) this.scene.end();
    this.seq = this.scene = null; // the MISSION FAILED sequence and what it shows
    this.now = null; // what the mission said last
    this.h = null; // the same, moving smoothly, for the picture
    this.trend = 0;
    this.lv = 0; // index in STATE
    this.past = [];
    this.curve = []; // hold once a second, for the tests and the report
    this.struck = null;
    this.turns = [];
    this.low = [1, 0]; // the worst moment
    this.said = -99;
    this.fin = null;
    this.fxT = { shell: 6, smoke: 0, shot: 1 };
    this.flare = null;
    this.cp = null;
  }
  // ---- every step ----
  update(dt) {
    const G = this.G,
      m = G.m;
    this.burn(dt);
    this.shut += dt;
    if (this.cp && (this.cp.t += dt) > 2.6) this.cp = null;
    if (this.fin) return this.ending(dt);
    const s = m.stake ? m.stake(G) : null;
    if (!s) {
      this.now = this.h = null;
      this.past.length = 0;
      return;
    }
    s.hold = clamp(s.hold, 0, 1);
    this.now = s;
    this.h = this.h === null || Math.abs(this.h - s.hold) > 0.5 ? s.hold : this.h + (s.hold - this.h) * (1 - Math.exp(-dt * 2.5));
    const P = this.past;
    if (!P.length || G.t - P[P.length - 1][0] > 0.5) {
      P.push([G.t, s.hold]);
      if (P.length > 12) P.shift();
      if (this.curve.length <= G.t) this.curve.push(+s.hold.toFixed(3));
      // over the last five seconds
      const o = P.find((p) => G.t - p[0] < 5.2) || P[0];
      this.auto = clamp(((s.hold - o[1]) / Math.max(1, G.t - o[0])) * 40, -1, 1);
      if (s.hold < this.low[0]) this.low = [s.hold, G.t];
    }
    this.trend = s.trend ?? this.auto ?? 0;
    const T = TUNE.state,
      was = this.lv,
      h = this.h;
    if (h < T.brk) this.lv = 2;
    else if (h < T.press) this.lv = was === 2 && h < T.brk + T.back ? 2 : 1;
    else this.lv = was > 0 && h < T.press + T.back ? 1 : 0;
    if (m.story) return; // the people in the stories say it themselves
    this.turning(s);
    if (this.lv !== was) this.change(was);
    if (s.at) this.ground(dt, s);
  }
  // A strike that mattered: say what it bought.
  turning(s) {
    const G = this.G,
      k = this.struck;
    if (!k) return;
    if (G.t - k.t > 6) return void (this.struck = null);
    if (s.hold - k.h < TUNE.turn) return;
    this.struck = null;
    this.turns.push({ t: k.t, n: s.hold - k.h, from: k.h, e: k.e });
    if (k.h < TUNE.state.press && G.t - this.said > 9) this.say('turn', 1);
  }
  // Said once when it changes, never again while it stays. Nothing about getting better when it got worse in the meantime.
  change(was) {
    const G = this.G;
    if (this.lv > was) {
      if (this.lv === 2) {
        this.say('brk', 2);
        if (this.now.at) this.light(...this.now.at);
      } else if (G.t - this.said > 14) this.say('press', 1);
    } else if (this.lv === 0 && G.t - this.said > 14) this.say('ease', 1);
  }
  say(k, rank) {
    const m = this.G.m;
    if (!m.voice) return;
    this.said = this.G.t;
    // after the observer has said what was hit
    this.G.ops.radio.say(this.G.ops.radio.pick(`st.${m.voice.by}.${k}`), { rank, who: m.voice.who, wait: k === 'turn' ? 1.8 : 0.4 });
  }
  // The worse it is, the more falls close to our people, and the nearer the guns sound.
  ground(dt, s) {
    const G = this.G,
      [x, z] = s.at,
      W = G.world,
      p = G.cam.position,
      f = this.fxT,
      bad = clamp((TUNE.state.press - this.h) / TUNE.state.press, 0, 1);
    if (!bad || (this.trend > 0.5 && this.lv < 2)) return;
    if ((f.shell -= dt) < 0) {
      f.shell = lerp(11, 2.6, bad) * rr(0.7, 1.3);
      const a = rr(0, 6.28),
        r = lerp(48, 17, bad) * rr(0.9, 1.4),
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r;
      // never where the drone is, and never on people: this is noise, not a weapon
      if (Math.hypot(p.x - X, p.z - Z) > 48 && !G.units.men.some((m) => m.alive && Math.hypot(m.x - X, m.z - Z) < 8)) G.fx.blast(X, W.height(X, Z), Z, rr(0.7, 1.1));
    }
    if ((f.smoke -= dt) < 0) {
      f.smoke = lerp(0.9, 0.22, bad);
      const X = x + rr(-16, 16),
        Z = z + rr(-16, 16);
      G.fx.emit(X, W.height(X, Z) + 0.3, Z, rr(-0.3, 0.3), rr(0.8, 1.8), rr(-0.3, 0.3), 1.1, rr(4, 7), rr(5, 9), [0.16, 0.15, 0.14], [0.3, 0.29, 0.27], 0.34 * bad, { drag: 0.6, wind: 0.8, g: -0.08, fade: 0.15 });
    }
    if (this.lv === 2 && (f.shot -= dt) < 0) {
      f.shot = Math.random() < 0.7 ? 0.1 : rr(0.5, 1.6);
      const a = Math.atan2(x - p.x, z - p.z),
        d = Math.min(75, Math.hypot(x - p.x, z - p.z));
      G.units.shots.push([p.x + Math.sin(a) * d, p.y, p.z + Math.cos(a) * d]);
    }
  }
  // A flare over our own people: they need help now.
  light(x, z) {
    this.flare = { x, z, y: this.G.world.height(x, z), y0: this.G.world.height(x, z), t: 0, p: 0 };
  }
  burn(dt) {
    const f = this.flare;
    if (!f) return;
    f.t += dt;
    if (f.t > 11) return void (this.flare = null);
    f.y = f.t < 1.6 ? f.y0 + 34 * (1 - (1 - f.t / 1.6) ** 2) : f.y - dt * 1.4;
    if ((f.p -= dt) > 0) return;
    f.p = 0.05;
    const k = clamp((11 - f.t) / 2, 0, 1),
      F = this.G.fx;
    F.emit(f.x, f.y, f.z, 0, 0, 0, 0.8 * k, 0.6 * k, 0.11, [9 * k, 2.6 * k, 1.6 * k], [7 * k, 1.6 * k, 1 * k], 1, { add: 1, fade: 0, wind: 0 });
    if (Math.random() < 0.35) F.emit(f.x, f.y, f.z, 0, -0.6, 0, 0.3, 1.6, 2.4, [0.42, 0.34, 0.32], [0.34, 0.31, 0.3], 0.3, { drag: 0.5 });
  }

  // ---- the end ----
  // Stands between the mission's own check and the report. r: null, 'win' or why it was lost.
  verdict(r) {
    const m = this.G.m;
    if (this.fin) return !this.seq && this.fin.t > TUNE.end ? this.fin.r : null;
    if (!r || m.story || !m.stake) return r;
    this.finish(r);
    return null;
  }
  finish(r) {
    const G = this.G,
      win = r === 'win',
      L = G.lost,
      at = (this.now && this.now.at) || (G.m.stake && (G.m.stake(G) || {}).at);
    // the picture of the last strike is allowed to end first
    const id = G.mid + r;
    if (win) this.fails = {};
    else this.fails[id] = (this.fails[id] || 0) + 1;
    this.fin = { r, win, t: 0, wait: L && L.boom ? Math.max(0.2, 1.5 - L.t) : 0.7, at, look: this.now && this.now.look, hint: this.fails[id] > 1 ? (/drones/.test(r) ? 'Fly low, and turn all the way in.' : G.m.hint || '') : '' };
    if (this.now) this.h = this.now.hold = win ? Math.max(this.now.hold, TUNE.state.press + 0.1) : 0;
    this.lv = win ? 0 : 2;
    this.trend = win ? 1 : -1;
    if (this.now) Object.assign(this.now, { near: '', left: null });
    G.m.finish && G.m.finish(G, win);
    this.struck = null;
  }
  // MISSION FAILED (story/fail.js) for a mission that is not a story and has a picture of its own: G.m.film(G) => { end(), film }
  failing() {
    const f = this.fin,
      G = this.G,
      p = G.q.p.slice();
    this.scene = G.m.film(G);
    G.ops.radio.clear();
    G.ops.cut.stop();
    G.msgs.length = 0;
    G.showMsgs();
    G.q.dead = true;
    G.q.armed = false;
    G.lost = { why: 'fail', t: 0, p, dir: [0, 0, 0], boom: false };
    this.seq = new Failed({ G, snd: { hush() {} } }, { text: f.r, hint: f.hint, back: G.m.checkpoint && G.m.checkpoint() ? '' : 'Try again', ...this.scene.film });
  }
  get rate() {
    return this.seq ? this.seq.rate : 1;
  }
  // the pilot has chosen: again from the checkpoint, or the menu. True when the mission has been left
  chosen() {
    const s = this.seq,
      G = this.G;
    if (!s || !(s.go || s.home)) return false;
    if (s.home) return this.reset(), G.toMenu(), true;
    if (G.m.checkpoint && G.m.checkpoint()) G.m.resume(G);
    else G.start(G.mid);
    this.shut = 0;
    return true;
  }
  // after the picture is drawn: the static, or what is left of it
  over() {
    if (this.seq) this.seq.draw();
    else if (this.shut < 1) tail(this.G, this.shut);
  }
  ending(dt) {
    const f = this.fin,
      G = this.G;
    if (this.seq) return this.seq.update(dt / this.seq.rate);
    if (f.wait > 0) {
      f.wait -= dt;
      if (f.wait > 0) return;
      if (!f.win && this.film && G.m.film) return this.failing();
      this.say(f.win ? 'win' : 'lost', 2);
      if (f.at) {
        const [x, z] = f.at;
        f.p = [x, G.world.height(x, z) + 1, z];
        f.eye = G.ops.cut.stand(f.p, G.base, false);
        const l = (this.now && this.now.look) || f.look;
        if (!f.win && l) {
          // a camera on one of our own, turned to where they come from
          const d = Math.hypot(l[0] - x, l[1] - z) || 1,
            X = x - ((l[0] - x) / d) * 5,
            Z = z - ((l[1] - z) / d) * 5;
          f.eye = { x: X, y: Math.max(G.world.height(X, Z), G.world.base(X, Z) - 0.4) + 1.7, z: Z };
          f.p = [l[0], G.world.base(...l) + 1.2, l[1]];
          f.own = true;
        }
      }
    }
    f.t += dt;
    if (f.own && !f.dead && f.t > TUNE.end - 0.8) {
      // the last one lands on the camera, and what is left is noise
      f.dead = true;
      const { x, y, z } = f.eye;
      G.fx.blast(x + 0.6, y - 1.4, z + 0.4, 1.2);
    }
    if (f.at && !f.win) {
      // it falls: shells where our people were
      if ((this.fxT.shell -= dt) < 0) {
        this.fxT.shell = rr(0.5, 1);
        const a = rr(0, 6.28),
          r = f.own ? rr(9, 26) : rr(5, 22),
          X = f.at[0] + Math.cos(a) * r,
          Z = f.at[1] + Math.sin(a) * r;
        G.fx.blast(X, G.world.height(X, Z), Z, rr(0.7, 1.2));
      }
    }
  }
  // For the MISSION FAILED sequence (story/fail.js, new Failed(S, o)): the reason, the hint, what is lost and the camera on it.
  failed() {
    const f = this.fin;
    if (!f || f.win) return null;
    const e = f.own && f.eye;
    return { why: f.r, tip: f.hint, at: f.at ? [f.at[0], this.G.world.height(...f.at) + 1, f.at[1]] : null, cam: e ? { on: { ...e, yaw: 0 }, offset: [0, 0, 0], look: () => f.p } : {} };
  }
  // The observer drone looks at what was won or lost. main.js asks before it places the pilot's own camera.
  shoot(c) {
    if (this.seq) return this.seq.shoot(c), true;
    const f = this.fin;
    if (!f || !f.eye) return false;
    const e = f.eye,
      [x, y, z] = f.p,
      k = f.t * 0.035;
    if (f.own) {
      // on a helmet: it breathes, and it ducks when something lands
      c.position.set(e.x + Math.sin(f.t * 1.3) * 0.05, e.y + Math.sin(f.t * 2.6) * 0.04, e.z);
      c.lookAt(x + Math.sin(f.t * 0.9) * 2.5, y + Math.sin(f.t * 7) * 0.12, z);
      return true;
    }
    c.position.set(lerp(e.x, x, k) + Math.sin(f.t * 0.7) * 0.2, e.y + Math.sin(f.t * 1.1) * 0.12 + f.t * 0.25, lerp(e.z, z, k));
    c.lookAt(x, y, z);
    return true;
  }
  // One sentence for the report: what decided it.
  why() {
    const T = this.turns,
      name = this.name || 'it';
    if (!this.fin || !this.curve.length) return '';
    if (this.fin.win) {
      const b = T.slice().sort((a, b) => b.n - a.n)[0],
        w = this.low;
      if (b && b.from < TUNE.state.press) return `The strike at ${clock(b.t)} turned it, when ${name} was ${b.from < TUNE.state.brk ? 'about to fall' : 'under pressure'}.`;
      return w[0] < TUNE.state.press ? `The worst moment was at ${clock(w[1])}, and it held.` : `They never got close to breaking ${name}.`;
    }
    // the last time it still held
    let i = this.curve.length - 1;
    while (i > 0 && this.curve[i] < TUNE.state.press) i--;
    if (this.fin.hint) return this.fin.hint;
    if (/drones/.test(this.fin.r)) return '';
    return T.length ? `It turned for good at ${clock(i)}. After that nothing stopped them for long.` : `Nothing stopped them, from ${clock(i)} on.`;
  }
  get name() {
    const n = this.now && this.now.name;
    return n ? n[0].toLowerCase() + n.slice(1) : '';
  }

  // ---- the picture ----
  // Middle of the top, under the way home and over everything that happens.
  box(W, H) {
    const w = Math.round(clamp(0.46 * H, 300, 400));
    return { x: Math.round((W - w) / 2), y: Math.round(0.157 * H), w, h: 46 };
  }
  get key() {
    const s = this.now;
    return s ? [this.cp ? 1 : 0, s.name, Math.round(this.h * 300), this.lv, this.arrow(), s.near, this.sec()].join('|') : '';
  }
  arrow() {
    const t = this.trend;
    return t > 0.55 ? 2 : t > 0.12 ? 1 : t < -0.55 ? -2 : t < -0.12 ? -1 : 0;
  }
  // in steps of five, so that it can be read
  sec() {
    const l = this.now.left;
    return l === null || l === undefined || l > 95 ? '' : Math.max(5, Math.ceil(l / 5) * 5) + ' s';
  }
  draw(hud, W, H) {
    const s = this.now;
    if (this.cp) hud.text('CHECKPOINT', W / 2, 0.33 * H, `700 ${Math.round(0.046 * H)}px ${FONT.osd}`, C.osd, 'center', 1, 5);
    if (this.cp && this.cp.name) hud.text(this.cp.name, W / 2, 0.375 * H, `500 ${Math.round(0.024 * H)}px ${FONT.osd}`, C.osd, 'center', 1, 3);
    if (!s) return;
    const g = hud.g,
      b = this.box(W, H),
      y = b.y + 22,
      x = b.x + b.w * (0.04 + 0.92 * this.h),
      col = this.lv === 2 ? C.jam : C.osd;
    hud.text(s.name, b.x, b.y + 13, `700 12.5px ${FONT.body}`, C.snow);
    hud.text(STATE[this.lv], b.x + b.w, b.y + 13, `700 13.5px ${FONT.osd}`, col, 'right');
    // the ground between us and them: ours from the left, theirs from the right
    for (const [w, a, c, d] of [
      [7, C.tube, C.tube, 1],
      [3.4, C.own, C.foe, 0],
    ]) {
      g.lineWidth = w;
      g.lineCap = 'butt';
      for (const [p, q, k] of [
        [b.x - d, x - 2, a],
        [x + 2, b.x + b.w + d, c],
      ]) {
        g.strokeStyle = k;
        g.beginPath();
        g.moveTo(p, y);
        g.lineTo(Math.max(p, q), y);
        g.stroke();
      }
    }
    // the line itself, and which way it goes
    g.fillStyle = C.tube;
    g.fillRect(x - 3.5, y - 8, 7, 16);
    g.fillStyle = C.osd;
    g.fillRect(x - 1.7, y - 6.5, 3.4, 13);
    const n = this.arrow(),
      f = Math.sign(n);
    for (let i = 0; i < Math.abs(n); i++) {
      const X = x + f * (8 + i * 7);
      for (const [w, c] of [
        [5, C.tube],
        [2.4, f < 0 ? col : C.osd],
      ]) {
        g.lineWidth = w;
        g.strokeStyle = c;
        g.beginPath();
        g.moveTo(X, y - 5);
        g.lineTo(X + f * 5, y);
        g.lineTo(X, y + 5);
        g.stroke();
      }
    }
    if (s.near) hud.text(s.near, b.x, b.y + 42, `400 12px ${FONT.body}`, C.snow);
    const l = this.sec();
    if (l) hud.text(l, b.x + b.w, b.y + 42, `700 12.5px ${FONT.osd}`, col, 'right');
  }
}
