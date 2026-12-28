import * as T from 'three';
import { Quad, FRAMES, DEFAULT_RATES, rateCurve, throttleCurve, DEG } from './quad.js';
import { Input, Wizard, presetFor, store, isRadio } from './input.js';
import { World, BASE, SITES } from './world.js';
import { FX } from './fx.js';
import { Units } from './units.js';
import { Link } from './signal.js';
import { Sound } from './audio.js';
import { Post, Osd } from './post.js';
import { MISSIONS } from './missions.js';
import { Nav, briefMap } from './nav.js';
import { Uav } from './uav.js';
import { Bus } from './bus.js';
import { clamp, lerp, rng, Geo, matte } from './util.js';
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)],
  TEST = location.hash.includes('test');
const QUAL = {
  low: { msaa: 0, shadow: 1024, trees: 0.55, grass: 7000, particles: 1300, height: 720, lod: 0.6 },
  med: { msaa: 2, shadow: 2048, trees: 1, grass: 20000, particles: 2200, height: 900, lod: 1 },
  high: { msaa: 4, shadow: 2048, trees: 1.35, grass: 42000, particles: 3000, height: 1300, lod: 1.5 },
};
const DEF = {
  quality: 'med',
  video: 0,
  mode: 'auto',
  weather: 'summer',
  vol: 60,
  fov: 140,
  tiltfive: 28,
  tiltseven: 22,
  danger: 1,
  nav: 1,
  noise: 1,
  season: 'summer',
  thrMid: 12, // percent, gentle around hover without taking anything from full throttle
  thrExpo: 25,
  rates: JSON.parse(JSON.stringify(DEFAULT_RATES)),
};
const set = Object.assign({}, DEF, store.get('set') || {});
if (set.look !== 4) Object.assign(set, { look: 4, weather: 'summer', season: 'summer' }); // the summer look replaced the grey one
const saveSet = () => store.set('set', set);
const RK = ['r', 'p', 'y', 't']; // sticks glide between frames
const cfg = (f) => (f === 'strike' ? 'five' : f); // both 5" drones share rates and camera angle
const AIM = { 0: 0, 0.5: 0.06, 1: 1, 2: 2.8 }; // the setting for enemy accuracy -> hit chance
const FATAL = [0, 0.3, 0.6, 1], // the first hit only damages, the fourth always brings the drone down
  FATALHI = [0.25, 0.5, 0.8, 1]; // same, on the highest setting
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Where the horizon sits in the picture: offset as a share of the half diagonal, and the roll angle.
const horizon = (cam, diag) => {
  const e = cam.matrixWorld.elements,
    f = -e[9],
    l = Math.hypot(e[1], e[5]) || 1;
  return { off: Math.asin(clamp(f, -1, 1)) / diag, roll: Math.atan2(e[1], e[5]), l };
};
const V = (x, y, z) => new T.Vector3(x, y, z),
  UP = V(0, 1, 0);

class Game {
  constructor() {
    this.set = set;
    this.input = new Input();
    this.bus = new Bus();
    this.snd = new Sound();
    this.snd.vol = set.vol / 100;
    this.state = 'menu';
    this.q = new Quad('five');
    this.R = rng((Math.random() * 1e9) | 0);
    this.t = 0;
    this.menuT = 0;
    this.msgs = [];
    this.fpsA = 16;
    this.obj = [];
    const r = (this.r = new T.WebGLRenderer({ canvas: $('#gl'), antialias: false, powerPreference: 'high-performance', stencil: false }));
    r.setPixelRatio(1);
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFShadowMap;
    r.autoClear = false;
    r.toneMapping = T.NoToneMapping;
    const q = (this.ql = { ...(QUAL[set.quality] || QUAL.med), season: set.season });
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(90, 1.6, 0.04, 6000);
    this.scene.add(this.cam);
    this.world = new World(this.scene, q);
    this.fx = new FX(this.scene, q, this.world);
    this.units = new Units(this.scene, this.world, this.fx);
    this.units.onhit = () => this.droneHit();
    this.link = new Link(this.world);
    this.post = new Post(r, q);
    this.osd = new Osd();
    this.post.u.osd.value = this.osd.t;
    this.world.weather(set.weather);
    this.fx.listeners.push((x, y, z, k) => {
      const c = this.cam.position,
        d = Math.hypot(x - c.x, y - c.y, z - c.z);
      this.snd.boom(d, k);
      if (this.state === 'fly' && this.q && !this.q.dead && d < 45) {
        const f = (1 - d / 45) ** 2 * k,
          p = this.q.p,
          u = this.q.v;
        for (let i = 0; i < 3; i++) this.q.w[i] += (Math.random() - 0.5) * 26 * f;
        u[0] += ((p[0] - x) / d) * 7 * f;
        u[1] += ((p[1] - y) / d) * 7 * f;
        u[2] += ((p[2] - z) / d) * 7 * f;
      }
    });
    this.nav = new Nav(this, $('#nav'), $('#map'));
    this.uav = new Uav(this);
    this.view = { diag: 1.2, curve: 1 };
    this.rig();
    this.input.onlost = () => {
      if (this.state === 'fly') {
        this.pause();
        toast('Radioen falt ut. Sjekk kabelen, så fortsetter du.');
      }
      ui.radio();
    };
    this.input.onfound = (id) => {
      ui.radio();
    };
    addEventListener('resize', () => this.resize());
    this.resize();
    this.scenery();
    this.smokeAt = 0;
    this.artT = 3;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'fly') this.pause();
    });
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    this.r.setSize(w, h, false);
    this.post.size(w, h);
    this.osd.aspect(w / h);
  }
  // nose of the payload in view, and an outside model of the drone
  rig() {
    const g = new Geo().at(0, 0, 0);
    g.cyl(0, -0.078, -0.16, 0.021, 0.14, '#4c5136', 14, 'z').cyl(0, -0.078, -0.245, 0.021, 0.035, '#8d5c33', 14, 'z', 0.004);
    for (const s of [-1, 1]) g.box(s * 0.016, -0.058, -0.14, 0.003, 0.003, 0.2, '#b9b19a');
    g.box(0, -0.062, -0.13, 0.05, 0.006, 0.012, '#e8e4d8').box(0, -0.062, -0.18, 0.05, 0.006, 0.012, '#e8e4d8');
    this.nose = new T.Mesh(g.build(), matte({ local: true }));
    this.cam.add(this.nose);
    this.nose.visible = false;
    this.models = {};
    for (const id of ['five', 'strike', 'seven']) {
      const f = FRAMES[id],
        a = f.arm,
        k = a / 0.0795,
        m = new Geo().at(0, 0, 0);
      m.box(0, 0, 0, 0.05 * k, 0.03, 0.15 * k, '#1a1b1c')
        .box(0, 0.035, 0.01, 0.042 * k, 0.035, 0.09 * k, '#22334d')
        .box(0, 0.012, -0.075 * k, 0.03, 0.03, 0.02, '#0c0c0c');
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          m.at((x * a) / 2, 0, (z * a) / 2, Math.atan2(x, z))
            .box(0, -0.004, 0, 0.012 * k, 0.006, a * 1.42, '#141414')
            .at(0, 0, 0)
            .cyl(x * a, 0.008, z * a, 0.013 * k, 0.02, '#77746c', 10)
            .cyl(x * a, 0.021, z * a, f.propD / 2, 0.0015, '#6d6a62', 18);
        }
      if (id !== 'five') m.cyl(0, -0.04, -0.02, 0.03, 0.2, '#4c5136', 12, 'z').cyl(0, -0.04, -0.15, 0.03, 0.06, '#8d5c33', 12, 'z', 0.006);
      const o = (this.models[id] = new T.Mesh(m.build(), matte({ local: true })));
      o.castShadow = true;
      o.visible = false;
      this.scene.add(o);
    }
  }
  scenery() {
    for (const [x, z, s] of [
      [-900, -1150, 7],
      [760, -1180, 8],
      [180, -1500, 9],
      [-1300, -300, 7],
      [1250, -420, 6],
    ])
      this.fx.fires.push({ x, y: this.world.height(clamp(x, -1190, 1190), clamp(z, -1190, 1190)), z, s, rate: 1.7, life: 1e9, t: 0, far: true });
    for (let i = 0; i < 260; i++) this.fx.update(0.1, this.cam.position);
  }

  // ---- mission flow ----
  start(id, frame) {
    this.snd.start();
    this.mid = id;
    this.leave();
    const m = (this.m = MISSIONS[id]);
    this.units.clear();
    this.fx.clear();
    this.scenery();
    this.msgs = [];
    this.input.edge = {};
    this.aim();
    this.units.range = m.range || 130;
    this.ownLost = 0;
    this.high = 0;
    this.jam = null;
    this.lap = null;
    this.marks = [];
    this.used = 0;
    this.left = m.drones;
    this.score = 0;
    this.men = 0;
    this.hits = 0;
    this.sent = 0;
    this.t = 0;
    this.result = null;
    this.frame = m.frame || frame || 'five';
    m.setup(this);
    this.base = m.base;
    this.log(m.pick ? 'Klar for start.' : 'Følg pilen til målet.');
    this.spawn();
    this.uav.start();
    ui.show(null);
    this.state = 'fly';
    $('#hud').hidden = false;
  }
  // the last mission may have changed the weather or put things on the map
  leave() {
    if (this.m && this.m.close) this.m.close(this);
    if (this.wx) this.world.weather(set.weather);
    this.wx = null;
  }
  // read every frame, so a change from the pause menu counts at once
  aim() {
    this.units.hitChance = (AIM[set.danger] ?? set.danger) * (this.m.hit ?? 1);
  }
  spawn() {
    if (this.m.sortie) this.m.sortie(this); // the mission says which drone is next
    const b = this.base;
    this.q.setFrame(this.frame);
    this.q.rates = set.rates[cfg(this.frame)];
    this.q.reset(b.x, this.world.height(b.x, b.z) + 0.04, b.z, b.yaw);
    this.left--;
    this.sent++;
    this.link.reset();
    this.lost = null;
    this.scanT = 0;
    this.scanV = null;
    this.loadLive = false;
    this.vidHit = 0;
    this.taken = 0;
    this.hitT = -9;
    this.high = 0;
    this.flown = 0;
    this.chase = false;
    this.input.k.t = 0;
    this.home = 0;
    this.beepT = 0;
    this.rc = { r: 0, p: 0, y: 0, t: 0, mode: 'acro' };
    this.rcOld = null;
    this.q.hover = { five: 0.16, strike: 0.18, seven: 0.26 }[this.frame];
    this.q.vi = 0;
  }
  log(s) {
    this.msgs.push({ s, t: 7 });
    if (this.msgs.length > 3) this.msgs.shift();
    this.snd.beep(620, 0.05, 0.05, 2);
    ui.msgs(this.msgs);
  }
  droneHit() {
    const q = this.q;
    if (q.dead || this.state !== 'fly' || this.t - this.hitT < 0.8) return;
    this.hitT = this.t;
    this.snd.crash();
    this.vidHit = 1;
    const r = Math.random();
    for (let i = 0; i < 3; i++) q.w[i] += (Math.random() - 0.5) * 16;
    if (Math.random() < (set.danger > 1 ? FATALHI : FATAL)[Math.min(3, this.taken++)]) this.lose('shot');
    else if (r < 0.57) {
      const i = (Math.random() * 4) | 0;
      q.eff[i] = Math.max(0.2, q.eff[i] - 0.12 - Math.random() * 0.22);
      this.log('Truffet: motor ' + (i + 1) + ' har skade.');
    } else if (r < 0.82) {
      q.used += q.f.capacity * 0.18;
      this.log('Truffet: batteriet er skadet.');
    } else this.log('Truffet i rammen.');
  }
  // The drone is gone. boom: the payload went off.
  lose(why, direct) {
    const q = this.q;
    if (q.dead) return;
    q.dead = true;
    q.armed = false;
    const p = q.p.slice(),
      sp = q.speed || 1,
      dir = q.v.map((v) => v / sp);
    this.lost = { why, t: 0, p, boom: false };
    const live = q.f.payload && this.loadLive && why !== 'link' && why !== 'reset';
    if (live) {
      this.lost.boom = true;
      const r = this.units.blast(p, dir, direct, q.f.payload);
      this.men += r.men;
      this.score += r.men * 50;
      if (r.kills.length || r.hurt || r.men) this.hits++;
      if (r.men) this.log('Observatør: ' + (r.men === 1 ? 'én soldat' : r.men + ' soldater') + ' tatt.');
      if (r.own) {
        this.ownLost += r.own;
        this.score -= r.own * 100;
        this.log('Du traff våre egne!');
      }
      for (const k of r.kills) {
        this.score += k.d.pts;
        this.log('Observatør: ' + k.d.name + ' er ødelagt' + (r.zone ? ', truffet ' + r.zone : '') + '.');
      }
      if (r.hurt && !r.kills.length) this.log('Observatør: treff ' + r.zone + ', men ' + r.hurt.d.name.toLowerCase() + ' holder ut.');
      if (!r.kills.length && !r.hurt && !r.men && !r.own) this.log('Observatør: bom.');
      let ox = this.base.x - p[0],
        oz = this.base.z - p[2];
      const l = Math.hypot(ox, oz) || 1;
      ox /= l;
      oz /= l;
      const c = V(p[0] + ox * 48 + oz * 22, 0, p[2] + oz * 48 - ox * 22);
      c.y = Math.max(this.world.height(c.x, c.z) + 13, p[1] + 21);
      this.obs = c;
    } else {
      this.snd.crash();
      this.log(
        {
          crash: 'Dronen krasjet.',
          tree: 'Dronen traff et tre.',
          shot: 'Dronen er skutt ned.',
          link: 'Kontakten med dronen er tapt.',
          reset: 'Ny drone.',
          batt: 'Tomt batteri.',
        }[why] || 'Dronen er tapt.',
      );
    }
  }
  end(win, why) {
    if (this.result) return;
    this.result = { win, why };
    this.state = 'end';
    this.snd.quiet();
    this.snd.beep(win ? 880 : 300, 0.12, 0.12, win ? 3 : 1);
    const s = win ? Math.round(this.score + Math.max(0, 600 - this.t) + Math.max(0, this.left) * 80) : this.score,
      b = store.get('best.' + this.mid);
    if (win && (!b || s > b)) store.set('best.' + this.mid, s);
    this.final = s;
    setTimeout(() => ui.debrief(), TEST ? 0 : 1600);
  }
  pause() {
    if (this.state !== 'fly') return;
    this.state = 'pause';
    this.snd.quiet();
    $('#hud').hidden = true;
    ui.show('pause');
  }
  resume() {
    this.state = 'fly';
    this.input.edge = {};
    $('#hud').hidden = false;
    ui.show(null);
    this.last = performance.now();
  }
  toMenu() {
    this.state = 'menu';
    this.snd.quiet();
    this.leave();
    this.units.clear();
    this.uav.stop();
    $('#hud').hidden = true;
    ui.show('menu');
  }

  // ---- one frame ----
  frameStep(dt) {
    this.input.poll();
    const I = this.input;
    I.captureKeys = this.state === 'fly';
    if (this.state === 'fly') {
      if (I.hitKey('Escape') || I.hitKey('KeyP')) this.pause();
      if (I.hitKey('KeyV')) {
        set.video = (set.video + 1) % 3;
        saveSet();
      }
      if (I.hitKey('KeyC')) this.chase = !this.chase;
      if (I.hitKey('KeyT')) {
        set.nav = set.nav ? 0 : 1;
        saveSet();
      }
      if (I.hitKey('KeyM')) {
        const o = ['auto', 'acro', 'angle', 'assist'];
        set.mode = o[(o.indexOf(set.mode) + 1) % 4];
        saveSet();
      }
    }
    if (this.state === 'fly' || (this.state === 'end' && !this.final_)) this.fly(dt);
    else if (this.state === 'menu') this.idle(dt);
    ui.tick(dt);
    if (this.state !== 'pause') {
      this.artillery(dt);
      this.world.update(dt, this.cam.position);
      this.fx.update(dt, this.cam.position);
    }
    this.draw(dt);
  }
  artillery(dt) {
    this.artT -= dt;
    if (this.artT > 0) return;
    this.artT = 4 + this.R() * 9;
    const c = this.cam.position;
    for (let i = 0; i < 8; i++) {
      const x = (this.R() - 0.5) * 1100,
        z = 90 + this.R() * 270;
      if (
        Math.hypot(x - c.x, z - c.z) > 170 &&
        Math.abs(z - 430) > 25 &&
        !(this.m && this.m.calm && this.state !== 'menu' && Math.hypot(x - this.m.calm.x, z - this.m.calm.z) < this.m.calm.r)
      ) {
        this.fx.blast(x, this.world.height(x, z), z, 1.5 + this.R());
        break;
      }
    }
  }
  idle(dt) {
    this.menuT += dt;
    const a = Math.sin(this.menuT * 0.05) * 0.5,
      x = -30 + Math.sin(a) * 90,
      z = -40 + Math.cos(a) * 62;
    this.cam.position.set(x, this.world.height(x, z) + 9 + Math.cos(this.menuT * 0.07) * 2, z);
    this.cam.lookAt(-64, this.world.height(-20, -110) + 5, -130);
    this.units.update(dt, { active: false, p: [0, 0, 0], v: [0, 0, 0] });
    if (!this.units.vehicles.length) {
      this.units.vehicle('tank', -14, -74, 0.5);
      this.units.vehicle('truck', 22, -150, 2);
      this.units.vehicle('ifv', -44, -112, -0.4);
      for (let i = 0; i < 12; i++) this.units.man(-10 + (this.R() - 0.5) * 70, -90 + (this.R() - 0.5) * 60);
    }
  }
  controls(dt) {
    const I = this.input,
      c = I.read(dt),
      q = this.q;
    let mode = set.mode;
    if (mode === 'auto') mode = c.keys ? 'assist' : 'acro';
    const thr = mode === 'assist' ? c.tFull : c.t;
    this.thr = thr;
    this.mode = mode;
    if (I.hitKey('KeyR') || (c.reset && !this._rs)) {
      if (!this.lost) {
        if (this.flown > 1) this.lose('reset');
      } else this.lost.t = 99;
    }
    this._rs = c.reset;
    if (!q.dead) {
      const low = mode === 'assist' ? thr < 0.6 : thr < 0.06;
      this.wantArm = c.arm === null ? true : c.arm;
      if (!q.armed && this.wantArm && low && !this.cut) {
        q.armed = true;
        this.snd.beep(1200, 0.07, 0.1, 2);
      }
      if (q.armed && c.arm === false) q.armed = false;
      if (this.input.hitKey('Space') && c.arm === null) {
        this.cut = q.armed;
        q.armed = !q.armed;
      }
      this.low = low;
    }
    const far = Math.hypot(q.p[0] - this.base.x, q.p[2] - this.base.z),
      ok = far > 25;
    this.loadLive = !!q.f.payload && ok && (c.load === null ? far > 40 : c.load);
    this.loadSw = c.load;
    if (this.link.failsafe) {
      this.rc = { r: 0, p: 0, y: 0, t: 0, mode: 'acro' };
      if (q.armed && !q.dead) {
        q.armed = false;
        this.fsT = 0;
      }
      this.fsT = (this.fsT || 0) + dt;
    } else {
      const t = mode === 'assist' ? thr : throttleCurve(set.thrMid / 100, set.thrExpo / 100, thr);
      this.rc = { r: c.r, p: c.p, y: c.y, t, mode };
    }
  }
  fly(dt) {
    const q = this.q,
      w = this.world;
    this.t += dt;
    for (const m of this.msgs) m.t -= dt;
    if (this.msgs[0] && this.msgs[0].t < 0) {
      this.msgs.shift();
      ui.msgs(this.msgs);
    }
    this.controls(dt);
    const jam = this.units.vehicles.filter((v) => v.type === 'jammer');
    if (!q.dead) this.link.update(dt, q.p, this.base, jam);
    this.home = Math.hypot(q.p[0] - this.base.x, q.p[2] - this.base.z);
    if (q.speed > 1) this.flown += dt;
    // physics at 4 kHz
    if (!q.dead) {
      const n = Math.max(1, Math.round(dt * 4000)),
        h = dt / n,
        agl = q.p[1] - w.height(q.p[0], q.p[2]),
        low = agl < 2 + q.speed * dt * 1.5,
        k = clamp(0.35 + agl / 40, 0.35, 1.5),
        air = k * w.shelter(q.p),
        env = { wind: w.wind.map((v) => v * air), turb: w.turb * air, ground: null, groundY: -999 };
      const rc = this.rc,
        r0 = this.rcOld || rc,
        rs = this.rcNow || (this.rcNow = {});
      this.rcOld = rc;
      if (low) env.ground = (x, z) => w.height(x, z);
      for (let i = 0; i < n && !q.dead; i++) {
        if (low && i % 8 === 0) env.groundY = w.height(q.p[0], q.p[2]);
        {
          const f = (i + 1) / n;
          for (const k of RK) rs[k] = r0[k] + (rc[k] - r0[k]) * f;
          rs.mode = rc.mode;
        }
        q.hit = 0;
        q.step(h, rs, env);
        if (q.hit > 0) {
          const hs = Math.hypot(q.v[0], q.v[2]);
          if (this.loadLive && (q.hit > 2.5 || hs > 6)) this.lose('crash');
          else if (q.hit > 8.5 || (hs > 15 && q.hit > 2)) this.lose('crash');
        }
        if (i % 16 === 0 && !q.dead && this.loadLive) {
          const m = this.units.close(q.p, 1.6);
          if (m) {
            this.lose('crash');
            break;
          }
        }
        if (i % 4 === 0 && !q.dead) {
          const v0 = q.speed,
            s = w.collide(q.p, q.v, q.f.radius * 0.75);
          if (s > 0.5) {
            if ((this.loadLive && s > 2.5) || s > 6.5) {
              this.lose('crash');
              break;
            }
            for (let j = 0; j < 3; j++) q.w[j] += (Math.random() - 0.5) * s * 3.2;
            if (s > 2.5) {
              this.snd.burst(0, 1, 3000, 0.08, 0.5);
              const e = (Math.random() * 4) | 0;
              q.eff[e] = Math.max(0.4, q.eff[e] - s * 0.012);
            }
          }
          const tu = this.units.touch(q.p, q.v, q.f.radius * 0.8);
          if (tu && tu.h > 0.5) {
            if ((this.loadLive && tu.h > 1.2) || tu.h > 6.5 || (this.loadLive && v0 > 6)) {
              this.lose('crash', tu);
              break;
            }
            for (let j = 0; j < 3; j++) q.w[j] += (Math.random() - 0.5) * tu.h * 3;
          }
          const tr = agl < 24 ? w.tree(q.p, q.f.radius * 0.7) : null;
          if (tr) {
            if (tr.trunk) {
              if (v0 > 4) {
                this.lose('tree');
                break;
              }
              const dx = q.p[0] - tr.t.x,
                dz = q.p[2] - tr.t.z,
                d = Math.hypot(dx, dz) || 1,
                vn = (q.v[0] * dx + q.v[2] * dz) / d;
              if (vn < 0) {
                q.v[0] -= (1.4 * vn * dx) / d;
                q.v[2] -= (1.4 * vn * dz) / d;
              }
            } else {
              // through the crown: twigs grab the props
              const pr = h * 4 * (1.2 + v0 * 0.5) * (tr.t.k === 3 ? 1.6 : 0.8);
              if (Math.random() < pr) {
                for (let j = 0; j < 3; j++) q.w[j] += (Math.random() - 0.5) * 13;
                for (let j = 0; j < 3; j++) q.v[j] *= 0.94;
                this.snd.burst(0, 1, 5000, 0.05, 0.25);
                if (Math.random() < 0.05) {
                  this.lose('tree');
                  break;
                }
              }
            }
          }
        }
      }
      if (q.soc < 0.0 && q.armed) {
        q.armed = false;
      }
      if (Math.max(Math.abs(q.p[0]), Math.abs(q.p[2])) > 1900) this.lose('link');
      if (q.p[1] - w.height(q.p[0], q.p[2]) < -3) this.lose('crash');
      if (this.fsT > 5 && !q.armed && q.speed < 1) this.lose('link');
      if (!this.link.failsafe) this.fsT = 0;
      if (q.soc < 0 && q.speed < 0.6 && !q.dead) this.lose('batt');
      const cell = q.vbat / q.f.cells;
      this.beepT -= dt;
      if (cell < 3.42 && this.beepT < 0) {
        this.snd.beep(2100, 0.06, 0.05);
        this.beepT = 0.7;
      }
    }
    this.vidHit = Math.max(0, this.vidHit - dt * 2.5);
    this.aim();
    this.units.update(dt, { active: !q.dead && q.armed, p: q.p, v: q.v });
    const cp = this.cam.position;
    for (const s of this.units.shots.splice(0)) this.snd.shot(Math.hypot(s[0] - cp.x, s[1] - cp.y, s[2] - cp.z));
    this.crackT = (this.crackT || 0) - dt;
    if (this.units.near && this.crackT < 0 && !q.dead) {
      this.snd.crack();
      this.crackT = 0.12;
    }
    this.units.near = 0;
    if (this.m.tick && this.state === 'fly') this.m.tick(this, dt);
    this.uav.update(dt);
    if (this.m.ceiling && !q.dead) this.ceiling(dt);
    if (this.m.scan && !q.dead) this.scan(dt);
    if (this.m.pick) this.gates();
    this.camera(dt);
    this.snd.drone(q, this.link, !q.dead && !this.obsOn);
    if (this.state !== 'fly') return;
    const r = this.m.check && this.m.check(this);
    if (r && (!this.lost || this.lost.t > (this.lost.boom ? (this.m.quick ? 2 : 3.2) : 1))) {
      this.end(r === 'win', r === 'win' ? '' : r);
      return;
    }
    if (this.lost) {
      this.lost.t += dt;
      if (this.lost.t > (this.m.quick ? (this.lost.boom ? 2.7 : 1.6) : this.lost.boom ? 5.2 : 2.6)) {
        if (this.left > 0) {
          this.spawn();
        } else this.end(false, 'Du er tom for droner.');
      }
    }
  }
  // Above the treetops the air defence sees you: 2.5 s of warning, then tracers that creep closer, and after 5 s hits.
  ceiling(dt) {
    const q = this.q,
      w = this.world,
      x0 = q.p[0],
      z0 = q.p[2],
      agl = q.p[1] - Math.max(w.base(x0, z0), w.base(x0 + 25, z0), w.base(x0 - 25, z0), w.base(x0, z0 + 25), w.base(x0, z0 - 25));
    this.agl = agl; // highest ground nearby, so a dip in the terrain is not punished
    if (agl > this.m.ceiling && this.flown > 1) this.high += dt;
    else this.high = Math.max(0, this.high - dt * 3);
    this.aaT = (this.aaT || 0) - dt;
    if (this.high > 0.05 && this.beepT < 0) {
      this.snd.beep(1500, 0.05, 0.09);
      this.beepT = this.high > 2.5 ? 0.16 : 0.4;
    }
    if (this.high > 2.5 && this.aaT < 0) {
      this.aaT = 0.07;
      const i = (Math.random() * 3) | 0,
        x = [380, 600, 800][i],
        z = [40, -90, 60][i],
        s = Math.max(1, 12 - (this.high - 2.5) * 3.4),
        j = () => (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5) * s;
      this.fx.tracer(x, w.height(x, z) + 2, z, q.p[0] + j(), q.p[1] + j(), q.p[2] + j());
      this.snd.shot(90);
      if (s < 3) this.units.near++;
      if (set.danger && this.high > 5 && Math.random() < 0.01 + (this.high - 5) * 0.03) this.droneHit();
    }
    if (set.danger && this.high > 12) this.lose('shot');
  }
  scan(dt) {
    const q = this.q,
      f = V(0, 0, -1).applyQuaternion(this.cam.quaternion),
      c = this.cam.position;
    let best = null;
    for (const m of this.marks) {
      if (m.marked || !m.alive) continue;
      const d = V(m.x, m.y + 1.2, m.z).sub(c),
        l = d.length();
      if (l > 150) continue;
      const a = Math.acos(clamp(d.dot(f) / l, -1, 1)) / DEG;
      if (a < 11 && this.world.sees(c.x, c.y, c.z, m.x, m.y + 2.2, m.z)) best = m;
    }
    if (best && this.link.v > 0.2) {
      if (this.scanV !== best) {
        this.scanV = best;
        this.scanT = 0;
      }
      this.scanT += dt / 1.6;
      if (this.scanT >= 1) {
        best.marked = true;
        this.score += 150;
        this.scanT = 0;
        this.log(best.tag + ' er merket.');
        this.snd.beep(1400, 0.08, 0.1, 2);
        if (this.marks.every((m) => m.marked)) this.log('Alle mål er merket. Kom hjem.');
      }
    } else this.scanT = Math.max(0, this.scanT - dt * 1.5);
  }
  gates() {
    const G = this.m.gates ? this.m.gates(this) : this.world.gates,
      n = G.length,
      p = this.q.p,
      L = this.lap || (this.lap = { i: -1, t: 0, best: null, pp: null });
    if (L.pp && !this.q.dead)
      for (let k = 0; k < n; k++) {
        if (L.i >= 0 ? k !== L.i : this.m.gates && k) continue;
        const g = G[k],
          a = (L.pp[0] - g.x) * g.nx + (L.pp[2] - g.z) * g.nz,
          b = (p[0] - g.x) * g.nx + (p[2] - g.z) * g.nz;
        if (a * b > 0 || a === b) continue;
        const s = Math.hypot(p[0] - g.x, p[2] - g.z),
          h = Math.abs(p[1] - g.y);
        if (s < 1.6 && h < 1.6) {
          this.snd.beep(1000, 0.06, 0.1);
          if (L.i < 0) {
            L.i = (k + 1) % n;
            L.s = k;
            L.t = this.t;
          } else {
            if (k === L.s) {
              const lt = this.t - L.t;
              if (!L.best || lt < L.best) L.best = lt;
              this.log('Runde: ' + lt.toFixed(1) + ' s');
              L.t = this.t;
            }
            L.i = (L.i + 1) % n;
          }
          break;
        }
      }
    L.pp = p.slice();
  }
  // Slow missions indoors use a flatter camera, or the picture is mostly ceiling.
  tilt() {
    return Math.min(set['tilt' + cfg(this.frame)], this.m.tilt ?? 90);
  }
  camera(dt) {
    const q = this.q,
      c = this.cam,
      L = this.lost;
    this.obsOn = false;
    const Q = new T.Quaternion(q.q[1], q.q[2], q.q[3], q.q[0]),
      P = V(...q.p),
      M = this.models[this.frame];
    M.position.copy(P);
    M.quaternion.copy(Q);
    M.visible = this.chase || (L && L.boom ? false : false);
    this.nose.visible = false;
    if (L && L.boom && L.t > (this.m.quick ? 0.3 : 0.55)) {
      this.obsOn = true;
      c.position.copy(this.obs);
      c.position.x += Math.sin(this.t * 0.7) * 0.25;
      c.position.y += Math.sin(this.t * 1.1) * 0.15;
      const s = Math.max(0, 0.25 - L.t * 0.05) * 0.4;
      c.lookAt(L.p[0] + Math.sin(this.t * 9) * s, L.p[1] + 2 + Math.cos(this.t * 11) * s, L.p[2]);
      return;
    }
    if (this.chase) {
      const v = V(...q.v),
        f = v.length() > 2 ? v.clone().setY(0).normalize() : V(0, 0, -1).applyQuaternion(Q).setY(0).normalize();
      this.cf = (this.cf || f).lerp(f, Math.min(1, dt * 4)).normalize();
      c.position
        .copy(P)
        .addScaledVector(this.cf, -1.7)
        .add(V(0, 0.55, 0));
      c.position.y = Math.max(c.position.y, this.world.height(c.position.x, c.position.z) + 0.25);
      c.lookAt(P);
      return;
    }
    const k = q.f.arm / 0.0795;
    c.position.copy(
      V(0, 0.035, -0.07 * k)
        .applyQuaternion(Q)
        .add(P),
    );
    c.quaternion.copy(Q).multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), this.tilt() * DEG));
    this.nose.visible = !!q.f.payload;
    this.nose.rotation.x = -this.tilt() * DEG;
    this.nose.scale.setScalar(this.frame === 'strike' ? 0.8 : 1);
  }
  draw(dt) {
    const p = this.post,
      u = p.u,
      q = this.q,
      fly = (this.state === 'fly' || this.state === 'pause' || this.state === 'end') && this.m,
      L = this.lost;
    u.time.value = (u.time.value + dt) % 1000;
    u.expo.value = this.world.exposure;
    u.sat.value = this.world.sat;
    p.sun = this.world.sunDir;
    p.glare = 1 - (this.world.w.cov || 0);
    u.hit.value = this.vidHit || 0;
    p.size(innerWidth, innerHeight);
    if (!fly) {
      u.mode.value = 2;
      u.q.value = 1;
      u.osdA.value = 0;
      u.dark.value = 0;
      p.render(this.scene, this.cam, 0.62, 0);
      this.nav.draw(dt, null);
      return;
    }
    let mode = set.video,
      sig = this.link.v,
      osdOn = 1,
      diag = (clamp(set.fov, 90, 160) / 2) * DEG,
      curve = 1;
    if (this.chase || this.obsOn) {
      mode = 2;
      diag = this.obsOn ? 0.33 : 0.8;
      curve = 0;
      osdOn = 0;
    }
    // a hard punch opens the view by a hair. Nothing happens under 5 g, so precision flying is untouched.
    const pull = q.armed && !q.dead && !CALM ? clamp((q.acc - 5) / 6, 0, 1) : 0;
    this.pull = (this.pull || 0) + (pull - (this.pull || 0)) * Math.min(1, dt * 7);
    if (curve) diag *= 1 + 0.022 * this.pull;
    if (L && !this.obsOn) {
      sig = L.boom || L.why !== 'reset' ? 0 : sig;
      if (L.why === 'reset') mode = Math.min(mode, 1);
    }
    u.mode.value = mode;
    u.an.value = set.noise;
    u.q.value = mode === 2 ? 1 : sig;
    u.osdA.value = osdOn;
    u.dark.value = L && !this.obsOn && L.boom && L.t < 0.06 ? 0.9 : 0;
    if (osdOn) {
      const f = V(0, 0, -1).applyQuaternion(this.cam.quaternion),
        dx = this.base.x - q.p[0],
        dz = this.base.z - q.p[2],
        a = Math.atan2(f.x, -f.z),
        b = Math.atan2(dx, -dz),
        W = [];
      const cell = q.vbat / q.f.cells;
      if (L) W.push([L.why === 'reset' ? 'NY DRONE' : 'INTET SIGNAL', 0]);
      else {
        if (this.link.failsafe) W.push(['FAILSAFE', 1]);
        else if (!q.armed)
          W.push([
            this.input.cal && this.input.cal.arm && !this.wantArm && this.input.hasRadio
              ? 'SLÅ PÅ ARM-BRYTEREN'
              : this.low
                ? 'DISARMET'
                : 'GASS NED FOR Å ARME',
            1,
          ]);
        if (q.f.payload && q.armed) W.push([this.loadLive ? 'LAST SKARP' : 'LAST SIKRET', 0]);
        if (cell < 3.42) W.push(['LANDE NÅ', 1]);
        else if (cell < 3.55) W.push(['LAVT BATTERI', 1]);
        if (this.link.jam > 6) W.push(['JAMMING', 1]);
        else if (this.link.c < 0.45) W.push(['SVAKT SIGNAL', 1]);
        if (this.m.ceiling) {
          if (this.high > 0.05) W.push([this.high > 2.5 ? 'LUFTVERNET SKYTER, GÅ NED' : 'FOR HØYT, GÅ NED', 1]);
          W.push(['HØYDE ' + Math.max(0, this.agl || 0).toFixed(0) + ' / ' + this.m.ceiling + ' m', 0]);
        }
      }
      const mm = this.t | 0;
      this.cam.updateMatrixWorld();
      this.osd.draw(dt, {
        q,
        link: this.link,
        time: this.t,
        mode: { acro: 'ACRO', angle: 'ANGLE', assist: 'ASSIST' }[this.mode],
        clock: String((mm / 60) | 0).padStart(2, '0') + ':' + String(mm % 60).padStart(2, '0'),
        alt: q.p[1] - this.world.height(this.base.x, this.base.z),
        home: this.home,
        homeA: b - a,
        thr: this.thr || 0,
        warn: W,
        scan: this.scanT || 0,
        hz: horizon(this.cam, diag),
      });
    }
    p.render(this.scene, this.cam, diag, curve);
    this.view = { diag, curve };
    this.cam.updateMatrixWorld();
    const nav = set.nav && this.m.targets && this.state === 'fly' && !this.obsOn && !L;
    $('#map').hidden = !nav;
    this.nav.draw(dt, nav ? this.m.targets(this) : null);
  }
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const raw = now - (this.last || now);
    this.last = now;
    const dt = clamp(raw / 1000, 0.0005, 0.05);
    this.frameStep(dt);
    // keep the frame rate by trading resolution
    if (raw < 200) {
      this.fpsA += (raw - this.fpsA) * 0.03;
      this.adT = (this.adT || 0) + raw;
      if (this.adT > 1200) {
        if (this.fpsA > 19.5 && this.post.scale > 0.5) {
          this.post.scale *= 0.88;
          this.capT = 0;
          this.adT = 0;
        } else {
          this.capT = (this.capT || 0) + 1;
          this.adT = 0;
          if (this.fpsA < 17.4 && this.capT > 12 && this.post.scale < 1) {
            this.post.scale = Math.min(1, this.post.scale * 1.06);
            this.capT = 0;
          }
        }
      }
    }
  }
}

// ---- menus ----
const toast = (s) => {
  const e = $('#toast');
  e.textContent = s;
  e.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => e.classList.remove('on'), 4500);
};
const drawSticks = (cv, c, raw) => {
  const g = cv.getContext('2d'),
    W = cv.width,
    H = cv.height,
    s = H - 24;
  g.clearRect(0, 0, W, H);
  [
    [c.y, c.tFull * 2 - 1, W / 2 - s - 14, 'YAW', 'GASS'],
    [c.r, c.p, W / 2 + 14, 'ROLL', 'PITCH'],
  ].forEach(([x, y, ox, a]) => {
    g.strokeStyle = 'rgba(230,225,211,.35)';
    g.lineWidth = 2;
    g.strokeRect(ox, 12, s, s);
    g.beginPath();
    g.moveTo(ox + s / 2, 12);
    g.lineTo(ox + s / 2, 12 + s);
    g.moveTo(ox, 12 + s / 2);
    g.lineTo(ox + s, 12 + s / 2);
    g.strokeStyle = 'rgba(230,225,211,.13)';
    g.stroke();
    g.fillStyle = '#e2562b';
    g.beginPath();
    g.arc(ox + s / 2 + (x * s) / 2, 12 + s / 2 - (y * s) / 2, 9, 0, 7);
    g.fill();
  });
};
const ui = {
  cur: 'menu',
  frame: 'five',
  stack: [],
  show(n) {
    this.cur = n;
    $$('.panel').forEach((p) => (p.hidden = p.id !== n));
    $('#ui').hidden = !n;
    document.body.classList.toggle('flying', !n);
    if (n === 'menu') this.menu();
    if (n === 'settings') this.settings();
    if (n === 'radio') this.radio();
    if (n !== 'wizard') this.wz = null;
  },
  menu() {
    const L = $('#missions');
    L.innerHTML = '';
    for (const [id, m] of Object.entries(MISSIONS)) {
      const b = store.get('best.' + id),
        e = document.createElement('button');
      e.className = 'row';
      e.dataset.id = id;
      e.innerHTML = `<b>${m.name}</b><span>${m.sub}</span><i>${b ? 'Best ' + b : ''}</i>`;
      e.onclick = () => this.brief(id);
      L.append(e);
    }
    this.radio();
  },
  brief(id) {
    this.mid = id;
    const m = MISSIONS[id];
    $('#b-name').textContent = m.name;
    $('#b-text').textContent = m.brief;
    $('#b-pick').hidden = !m.pick;
    $('#b-info').textContent = m.info || m.pick ? m.info || '' : `Drone: ${FRAMES[m.frame].name}. Antall: ${m.drones === Infinity ? 'ubegrenset' : m.drones}.${m.tilt ? ` Kameravinkelen er høyst ${m.tilt}° her, så du ser fremover innendørs.` : ''}`;
    this.levels(m);
    const k = G.input.hasRadio;
    $('#b-ctl').innerHTML = k
      ? G.input.cal && G.input.cal.done
        ? 'Radioen er kalibrert og klar. Gass ned for å arme.'
        : 'Radioen er funnet og bruker standardoppsettet. Ta gjerne kalibreringen først.'
      : 'Ingen radio funnet, så tastaturet styrer: <kbd>W</kbd> <kbd>S</kbd> høyde, <kbd>A</kbd> <kbd>D</kbd> sving, piltastene for fart og sideveis.';
    $('#b-map').hidden = !m.map;
    if (m.map) briefMap($('#b-map'), G.world, { ...m.map, start: m.base });
    this.show('brief');
  },
  // difficulty, for missions that have it
  levels(m) {
    const e = $('#b-level');
    e.hidden = !m.levels;
    $('#b-map').classList.toggle('sm', !!m.levels);
    if (!m.levels) return;
    e.innerHTML = m.levels.map((n, i) => `<button aria-pressed="${i === m.level}">${n}</button>`).join('');
    [...e.children].forEach((b, i) => {
      b.onclick = () => {
        m.level = i;
        $('#b-info').textContent = m.info || '';
        this.levels(m);
      };
    });
  },
  msgs(l) {
    $('#log').innerHTML = '';
    for (const m of l) {
      const p = document.createElement('p');
      p.textContent = m.s;
      $('#log').append(p);
    }
  },
  radio() {
    const I = G && G.input,
      on = I && I.hasRadio;
    $$('.rstat').forEach((e) => {
      e.classList.toggle('on', !!on);
      e.textContent = on
        ? (I.kind === 'hid' ? 'Radio tilkoblet over USB direkte' : I.std ? 'Gamepad tilkoblet' : 'Radio tilkoblet') +
          (I.cal && I.cal.done ? ', kalibrert' : ', standardoppsett')
        : 'Ingen radio funnet';
    });
    if ($('#r-id')) {
      $('#r-id').textContent = on ? I.id : '';
      $('#r-help').hidden = !!on;
      $('#r-live').hidden = !on;
      $('#r-cal').disabled = !on;
    }
  },
  debrief() {
    const r = G.result;
    $('#d-name').textContent = r.win ? 'Oppdrag fullført' : 'Oppdraget mislyktes';
    $('#d-why').textContent = r.why || '';
    const t = G.t | 0,
      rows = [
        ['Tid', ((t / 60) | 0) + ':' + String(t % 60).padStart(2, '0')],
        ['Droner brukt', G.sent],
      ];
    if (FRAMES[G.frame].payload) rows.push(['Treff', G.hits]);
    if (G.men) rows.push(['Soldater tatt', G.men]);
    // a mission can write its own page, with a map
    const x = G.m.result && G.m.result(G);
    $('#d-map').hidden = $('#d-top').hidden = !x;
    if (x) {
      $('#d-name').textContent = x.name;
      $('#d-why').textContent = x.why;
      $('#d-top').innerHTML = x.top.map((a) => `<li class="${a[2] ? 'up' : ''}"><i>${a[0]}</i> ${a[1]}</li>`).join('');
      briefMap($('#d-map'), G.world, x.map);
      rows.push(...x.rows);
    }
    rows.push(['Poeng', G.final]);
    $('#d-rows').innerHTML = rows.map((a) => `<div><span>${a[0]}</span><b>${a[1]}</b></div>`).join('');
    $('#hud').hidden = true;
    this.show('debrief');
  },
  tick(dt) {
    const I = G.input;
    if (this.cur === 'radio' && I.hasRadio) {
      const c = I.read(dt);
      drawSticks($('#r-sticks'), c);
      const el = $('#r-ch');
      if (el.childElementCount !== I.axes.length) {
        el.innerHTML = I.axes.map((_, i) => `<div><span>${i + 1}</span><em><i></i></em><b></b></div>`).join('');
        this.nz = [];
      }
      this.nt = (this.nt || 0) + dt;
      [...el.children].forEach((e, i) => {
        const v = I.axes[i] ?? 0;
        e.querySelector('i').style.width = (v + 1) * 50 + '%';
        const z = this.nz[i] || (this.nz[i] = { a: v, b: v, s: 0 });
        z.a = Math.min(z.a, v);
        z.b = Math.max(z.b, v);
        if (this.nt > 0.5) {
          z.s = z.b - z.a;
          z.a = z.b = v;
        }
        e.querySelector('b').textContent = v.toFixed(2);
      });
      const cal = I.cal || {},
        quiet = ['r', 'p', 'y'].map((k) => (cal[k] && this.nz[cal[k].i] ? this.nz[cal[k].i].s : 0));
      if (this.nt > 0.5) {
        this.nt = 0;
        const j = Math.max(...quiet);
        $('#r-noise').textContent =
          j < 0.012
            ? 'Stikkene er rolige.'
            : j < 0.2
              ? 'Stikkene skjelver litt. Kalibrer dem på selve radioen hvis de er i ro nå.'
              : 'Du beveger stikkene.';
        const s = (k) => (cal[k] ? (I.sw(cal[k]) ? 'på' : 'av') : 'ikke valgt');
        $('#r-sw').textContent = `Arm: ${s('arm')}. Last: ${s('load')}. Ny drone: ${s('reset')}. Knapper inne: ${
          I.buttons
            .map((b, i) => (b ? i + 1 : 0))
            .filter(Boolean)
            .join(', ') || 'ingen'
        }.`;
      }
    }
    if (this.wz) {
      const w = this.wz;
      if (!I.hasRadio) {
        this.show('radio');
        toast('Radioen falt ut. Koble den til igjen.');
        return;
      }
      w.update(dt);
      if (w.done) {
        this.wz = null;
        this.show('radio');
        toast('Kalibrert og lagret. Prøv stikkene her.');
        return;
      }
      if (this.ws !== w.step) {
        this.ws = w.step;
        $('#w-step').textContent = `Steg ${w.step + 1} av ${Wizard.STEPS.length}`;
        $('#w-t').textContent = w.text[0];
        $('#w-s').textContent = w.text[1];
        $('#w-skip').hidden = !w.optional;
        G.snd.beep(900, 0.05, 0.06);
      }
      $('#w-bar i').style.width = clamp(w.progress || 0, 0, 1) * 100 + '%';
      const el = $('#w-ch');
      if (el.childElementCount !== I.axes.length) el.innerHTML = I.axes.map(() => '<em><i></i></em>').join('');
      [...el.children].forEach((e, i) => {
        e.firstChild.style.height = ((I.axes[i] ?? 0) + 1) * 50 + '%';
      });
    }
    this.ht = (this.ht || 0) - dt;
    if (this.ht < 0 && !$('#hud').hidden) {
      this.ht = 0.2;
      $('#h-name').textContent = G.m.name;
      $('#h-left').textContent = G.left === Infinity ? '' : 'Droner igjen: ' + Math.max(0, G.left);
      $('#h-obj').innerHTML = G.obj.map((o) => `<li class="${o[2] && o[2]() ? 'ok' : ''}"><span>${o[0]}</span> ${o[1]()}</li>`).join('');
      $('#h-obs').hidden = !G.obsOn;
      const c = G.front && G.m.choice && G.front.show && G.state === 'fly' && G.front.keys;
      $('#h-pick').hidden = !c;
      if (c) $('#h-pick').innerHTML = '<span>Neste drone</span>' + c.map((q) => `<b class="${q.on ? 'on' : ''}${q.n ? '' : ' no'}"><kbd>${q.k}</kbd> ${q.name} <i>${q.n}</i></b>`).join('');
    }
  },
  settings() {
    $$('[data-set]').forEach((e) => {
      const k = e.dataset.set;
      e.value = set[k];
      const o = e.parentElement.querySelector('output'),
        sh = () => {
          if (o) o.textContent = e.value + (e.dataset.unit || '');
        };
      sh();
      e.oninput = () => {
        set[k] = e.type === 'range' || e.dataset.num ? +e.value : e.value;
        sh();
        saveSet();
        if (k === 'weather') G.world.weather(set.weather);
        if (k === 'vol') G.snd.setVol(set.vol / 100);
        if (k === 'quality' || k === 'season') $('#s-reload').hidden = false;
      };
    });
    this.rates();
  },
  rates() {
    const id = this.rf || 'five',
      r = set.rates[id],
      bf = r.type !== 'actual';
    $('#s-rtype').value = r.type;
    $('#s-rframe').value = id;
    $('#s-rh').innerHTML = (bf ? ['', 'RC rate', 'Super rate', 'Expo', 'Resultat'] : ['', 'Senter', 'Maks', 'Expo', 'Resultat'])
      .map((x) => `<th>${x}</th>`)
      .join('');
    $('#s-rb').innerHTML = '';
    for (const [k, n] of [
      ['roll', 'Roll'],
      ['pitch', 'Pitch'],
      ['yaw', 'Yaw'],
    ]) {
      const tr = document.createElement('tr');
      tr.innerHTML =
        `<td>${n}</td>` +
        [0, 1, 2]
          .map((i) => `<td><input type="number" aria-label="${n} ${i + 1}" step="${bf || i === 2 ? 0.01 : 10}" value="${r[k][i]}"></td>`)
          .join('') +
        '<td class="mx"></td>';
      const mx = () => (tr.querySelector('.mx').textContent = Math.round(rateCurve(r.type, r[k], 1)) + ' °/s');
      mx();
      tr.querySelectorAll('input').forEach(
        (e, i) =>
          (e.oninput = () => {
            const v = parseFloat(e.value);
            if (isFinite(v)) {
              r[k][i] = clamp(v, 0, i === 1 && !bf ? 1900 : i === 0 && !bf ? 800 : i === 2 ? 1 : 3);
              mx();
              saveSet();
            }
          }),
      );
      $('#s-rb').append(tr);
    }
  },
  bind() {
    const on = (s, f) => {
      $(s).onclick = f;
    };
    $$('[data-go]').forEach(
      (b) =>
        (b.onclick = () => {
          const d = b.dataset.go;
          if (d === 'back') return this.show(G.state === 'pause' ? 'pause' : 'menu');
          this.show(d);
        }),
    );
    on('#b-start', () => G.start(this.mid, this.frame));
    $$('#b-pick button').forEach(
      (b) =>
        (b.onclick = () => {
          this.frame = b.dataset.f;
          $$('#b-pick button').forEach((x) => x.setAttribute('aria-pressed', x === b));
        }),
    );
    on('#p-resume', () => G.resume());
    on('#p-restart', () => G.start(G.mid, G.frame));
    on('#p-quit', () => G.toMenu());
    on('#d-again', () => G.start(G.mid, G.frame));
    on('#d-menu', () => G.toMenu());
    on('#r-cal', () => {
      G.snd.start();
      this.show('wizard');
      this.ws = -1;
      this.wz = new Wizard(G.input);
    });
    on('#w-skip', () => this.wz && this.wz.next());
    on('#w-stop', () => this.show('radio'));
    on('#r-hid', async () => {
      try {
        const ok = await G.input.askHid();
        toast(ok ? 'Radioen er åpnet over USB.' : 'Ingen radio valgt.');
      } catch (e) {
        toast('Fikk ikke åpnet radioen: ' + e.message);
      }
      this.radio();
    });
    on('#r-std', () => {
      G.input.cal = presetFor(G.input.id, G.input.std);
      G.input.save();
      this.radio();
      toast('Standardoppsettet er tilbake.');
    });
    $('#s-rtype').onchange = (e) => {
      const r = set.rates[this.rf || 'five'];
      r.type = e.target.value;
      const d = r.type === 'actual' ? DEFAULT_RATES[this.rf || 'five'] : null;
      for (const k of ['roll', 'pitch', 'yaw']) r[k] = d ? d[k].slice() : [1, 0.7, 0];
      saveSet();
      this.rates();
    };
    $('#s-rframe').onchange = (e) => {
      this.rf = e.target.value;
      this.rates();
    };
    on('#s-reload', () => location.reload());
    on('#fs', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {})));
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && G.state === 'pause' && !e.repeat && this.cur === 'pause') setTimeout(() => G.resume(), 0);
      if (e.code === 'KeyF' && e.target.tagName !== 'INPUT') $('#fs').click();
    });
  },
};
let G;
window.boot = () => {
  try {
    G = window.G = new Game();
  } catch (e) {
    $('#load').innerHTML = '<p>Fikk ikke startet 3D-visningen. Åpne filen i Chrome og prøv igjen.</p><small>' + e.message + '</small>';
    throw e;
  }
  window.ui = ui;
  ui.bind();
  $('#load').remove();
  ui.show('menu');
  if (!TEST) requestAnimationFrame((t) => G.loop(t));
  window.ready = 1;
};
setTimeout(() => window.boot(), 60);
