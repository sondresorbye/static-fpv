import * as T from 'three';
import { Field } from './field.js';
import { Quiet } from './quiet.js';
import { Quad, FRAMES, HOVER, DEFAULT_RATES, rateCurve, throttleCurve, DEG } from './quad.js';
import { Input, Wizard, presetFor, store, isRadio, YES } from './input.js';
import { warm } from './warm.js';
import { Pace } from './pace.js';
import { perf } from './perf.js';
import { World, BASE, SITES } from './world.js';
import { FX } from './fx.js';
import { Units } from './units.js';
import { Link } from './signal.js';
import { Fibre } from './fibre.js';
import { MenuMusic, Score } from './music.js';
import { Sound } from './audio.js';
import { Post, Osd } from './post.js';
import { MISSIONS } from './missions.js';
import { Nav, briefMap } from './nav.js';
import { Uav } from './uav.js';
import { Bus } from './bus.js';
import { Bomber, BOMBERS, CHOICE } from './bomber.js';
import { Threats } from './threats.js';
import { Ops, combat, supply } from './ops.js';
import { settle, report, bestKey } from './report.js';
import { clamp, lerp, rng } from './util.js';
import { Plug } from './controllers.js';
import { Career } from './career.js';
import { Medals } from './medals.js';
import { Pages } from './service.js';
import { droneModel, droneMaterial, paintMaterial, noseMesh, leanNose } from './drone3d.js';
import { X0 } from './parts.js';
import { C, setHead, dress, liveLogo } from './brand.js';
import { TITLE } from './title.js';
import { CARDS } from './cards.js';
import { cards, when, ready } from './blocks.js';
import { Campaign, tail } from './campaign.js';
import { opening } from './story/film.js';
import { keepAwake } from './awake.js';
import { Gaps } from './gaps.js';
import * as jamT from './jam.js';
import { developer } from './rec/dev.js';
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)],
  TEST = location.hash.includes('test');
const QUAL = {
  low: { msaa: 0, shadow: 1024, trees: 0.55, grass: 7000, particles: 1300, height: 720, lod: 0.6 },
  med: { msaa: 2, shadow: 2048, trees: 1, grass: 20000, particles: 2200, height: 900, lod: 1 },
  high: { msaa: 4, shadow: 2048, trees: 1.35, grass: 42000, particles: 3000, height: 1300, lod: 1.3 },
};
const THUMB = 0.7; // how much of the turning rates a gamepad gets
const LAIN = 1; // seconds on the ground without moving before the sticks can ask for a new drone
const DEF = {
  quality: 'med',
  video: 0,
  mode: 'auto',
  weather: 'summer',
  vol: 60,
  fov: 140,
  tiltfive: 30,
  tiltseven: 30,
  tiltbomber: 12,
  danger: 1,
  nav: 1,
  gapmark: 1, // 0: no marks on the gaps when the enemy accuracy is High
  noise: 1,
  tempo: 'high', // high: next drone already flying, forward start, support. real: from the ground, longer wait, no support
  voice: 'on', // on: recorded, or the browser's voice where there is no recording. rec: only recorded. off
  radioVol: 80,
  radioSide: 0, // -0.8 left, 0 both, 0.8 right
  music: 55,
  fx: 100, // effects volume: shots, blasts, motors, everything but the radio and the music
  launch: {}, // start point per mission, near or base
  season: 'summer',
  perf: 0, // the Performance readout, see perf.js
  ghost: 0, // the best flight of the part as a faint outline, see medals.js
  dev: 0, // developer mode: every mission is recorded, see rec/dev.js
  thrMid: 25, // percent, about where it hovers. No expo: a straight line, as on a real drone out of the box
  thrExpo: 0,
  rates: JSON.parse(JSON.stringify(DEFAULT_RATES)),
};
const set = Object.assign({}, DEF, store.get('set') || {});
if (set.look !== 4) Object.assign(set, { look: 4, weather: 'summer', season: 'summer' }); // the summer look replaced the grey one
if (set.feel !== 2) {
  // the old throttle curve was the default for a while. A curve he chose himself stays.
  if (set.thrMid === 12 && set.thrExpo === 25) Object.assign(set, { thrMid: DEF.thrMid, thrExpo: DEF.thrExpo });
  set.feel = 2;
}
delete set.drag; // air resistance was a setting once, see AIR in quad.js
if (set.cam !== 1) {
  // the standard camera angle became 30. The old standards move with it, an angle he chose himself stays.
  if (set.tiltfive === 28) set.tiltfive = DEF.tiltfive;
  if (set.tiltseven === 22) set.tiltseven = DEF.tiltseven;
  set.cam = 1;
}
const saveSet = () => store.set('set', set);
const RK = ['r', 'p', 'y', 't']; // sticks glide between frames
const cfg = (f) => (f === 'strike' ? 'five' : f), // both 5" drones share rates and camera angle
  rate = (f) => (f === 'seven' ? 'seven' : 'five'); // the grenade drone borrows the 5" rates
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Where the horizon sits in the picture: offset as a share of the half diagonal, and the roll angle.
const horizon = (cam, diag) => {
  const e = cam.matrixWorld.elements,
    f = -e[9],
    l = Math.hypot(e[1], e[5]) || 1;
  return { off: Math.asin(clamp(f, -1, 1)) / diag, roll: Math.atan2(e[1], e[5]), l };
};
const FIELD = 0.74; // how long the shutter is open behind the menus, see field.js
const MONO = 1; // the picture behind the menus: 1 black and white, 2 nearly, with a little warm light left
const V = (x, y, z) => new T.Vector3(x, y, z),
  UP = V(0, 1, 0);

class Game {
  constructor() {
    this.set = set;
    this.input = new Input();
    this.bus = new Bus();
    this.career = new Career(this);
    this.medals = new Medals(this);
    this.snd = new Sound();
    this.snd.vol = set.vol / 100;
    this.snd.fx = set.fx / 100;
    this.snd.G = this;
    this.state = 'menu';
    this.tune = new MenuMusic(this);
    this.q = new Quad('five');
    this.R = rng((Math.random() * 1e9) | 0);
    this.t = 0;
    this.msgs = [];
    this.pace = new Pace();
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
    this.world.veg.bake(r);
    this.link = new Link(this.world);
    this.jams = new jamT.Jams(this); // what is seen, heard and known of jammers, see jam.js
    this.post = new Post(r, q);
    this.fibre = new Fibre(this); // the glass thread behind a drone that no jammer can touch, see fibre.js
    this.osd = new Osd();
    this.post.u.osd.value = this.osd.t;
    this.field = new Field(set.quality === 'low'); // the picture behind the menus. The map is not drawn there
    this.quiet = new Quiet(this); // what a mission needs is made ready while the title page stands
    this.field.onflash = (...a) => this.tune.flash(...a);
    this.world.weather(set.weather);
    this.fx.listeners.push((x, y, z, k, o) => {
      const c = this.cam.position,
        d = Math.hypot(x - c.x, y - c.y, z - c.z);
      this.snd.blast(x, y, z, k, o);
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
    this.threats = new Threats(this);
    this.fx.listeners.push((x, y, z, k) => this.threats.air.blast(x, y, z, k));
    this.gaps = new Gaps(this);
    this.view = { diag: 1.2, curve: 1 };
    this.rig();
    this.bomb = new Bomber(this);
    this.ops = new Ops(this);
    this.camp = new Campaign(this); // story missions, see campaign.js
    this.pages = new Pages(this, ui);
    this.input.onlost = () => {
      if (this.state === 'fly') {
        this.pause();
        ui.gone = { id: this.input.id, name: this.input.who.name, t: 0 };
      }
      ui.radio();
    };
    this.input.onfound = (id) => {
      ui.found(id);
      ui.radio();
    };
    this.plug = new Plug((s) => {
      ui.radio();
      if (s && !this.input.hasRadio && this.state !== 'fly' && ui.cur !== 'radio') toast(s); // that page says it on top
    });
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
  // the drones seen from outside, and the load in front of the camera, see drone3d.js
  rig() {
    this.skin = droneMaterial();
    this.models = {};
    this.nose = new T.Object3D();
  }
  // Everything the build from the workshop changes, just before a mission.
  equip() {
    const F = (this.fit = this.career.ready(this.frame)),
      s = F.s;
    this.link.db = F.x.db;
    this.link.jamK = F.x.jam;
    this.units.range *= F.x.hear / (this.heard || 1);
    this.heard = this.units.hear = F.x.hear;
    paintMaterial(this.skin, s.paint);
    for (const id in this.models) this.models[id].visible = false;
    this.build(this.frame, F);
  }
  // the model of a drone with the parts the pilot has chosen, kept until those change
  build(id, F) {
    const s = F.s,
      old = this.models[id],
      key = JSON.stringify(s);
    if (old && old.key === key) return;
    if (old) {
      this.scene.remove(old);
      old.free();
      this.cam.remove(old.nose);
      old.nose.geometry.dispose();
    }
    const m = (this.models[id] = droneModel(id, F.f, s, this.skin, { tilt: set['tilt' + cfg(id)] }));
    m.key = key;
    m.visible = false;
    m.nose = noseMesh(id, s.load, this.skin);
    m.nose.visible = false;
    if (id === 'bomber') this.bomb.mount(m);
    this.scene.add(m);
    this.cam.add(m.nose);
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
    this.tune.stop();
    opening.begins(id, this.camp.from);
    this.career.begin(id);
    this.snd.start();
    this.mid = id;
    this.leave();
    this.quiet.stop();
    this.field.close();
    const m = (this.m = MISSIONS[id]);
    this.units.clear();
    this.units.bigbox = m.bigbox;
    this.gaps.clear();
    this.fx.clear();
    this.scenery();
    this.msgs = [];
    this.input.edge = {};
    this.units.range = m.range || 130;
    this.world.veg.borders(...(m.trees || []));
    this.world.training(!!m.pick);
    this.ownLost = 0;
    this.jam = null;
    this.lap = null;
    this.marks = [];
    this.used = 0;
    this.left = supply(id, m, set.tempo);
    this.score = 0;
    this.men = 0;
    this.hits = 0;
    this.sent = 0;
    this.t = 0;
    this.result = null;
    this.frame = frame === 'bomber' && (m.bomber || m.pick) ? frame : m.frame || frame || 'five';
    if (this.frame === 'bomber' && !m.pick && m.frame !== 'bomber') this.left = m.bombers || BOMBERS;
    this.base = { ...m.base }; // its own copy: in Last Light it follows the pickup, and the mission must not remember where that ended
    m.setup(this);
    this.threats.start();
    this.heard = 1;
    this.equip();
    this.bomb.start();
    this.lost = null;
    this.lean = this.camT = null;
    this.ops.reset();
    this.bus.emit('start', { mission: id });
    this.later = [];
    if (!m.story) this.log(m.pick ? 'Ready for takeoff.' : 'Follow the arrow to the target.', true);
    this.spawn();
    this.uav.start();
    this.warm();
    ui.show(null);
    this.state = 'fly';
    this.last = performance.now(); // what all this took is not time in the air
    $('#hud').hidden = false;
  }
  // draws everything once, before the drone is in the air
  warm() {
    // the other drones of the mission, or they are built in the air when one of them is next
    const F = this.career.fit;
    for (const id of this.m.fleet || []) if (id !== this.frame) this.build(id, this.career.ready(id));
    this.career.fit = F;
    warm(this);
  }
  // the last mission may have changed the weather or put things on the map
  leave() {
    this.fibre.off();
    if (this.m && this.m.close) this.m.close(this);
    this.ownWeather();
  }
  // The player's own weather again. wx: a mission has put its own over the map, see Sky in story/sky.js. The sky itself is not drawn before a mission needs it
  ownWeather() {
    if (this.wx) this.world.weather(set.weather);
    this.wx = null;
  }
  spawn() {
    if (this.m.sortie) this.m.sortie(this); // the mission says which drone is next
    const b = this.base;
    if (this.fit.id !== this.frame) this.equip(); // a mission that changes drone on the way
    this.q.setFrame(this.frame, this.fit.f, this.fit.hover);
    this.q.rates = set.rates[rate(this.frame)];
    this.q.hover = HOVER[this.frame] * this.fit.hover;
    this.q.vi = 0;
    this.q.reset(b.x, this.world.height(b.x, b.z) + 0.04, b.z, b.yaw);
    this.bomb.spawn(); // full rack before the launch works out how much lift it needs
    this.left--;
    this.sent++;
    if (this.ops.fast) this.ops.launch.spawn(this.sent === 1);
    else this.ops.launch.ground();
    this.link.reset();
    if (this.lost) {
      this.link.v = 0.15; // the new picture tunes in
      this.ops.tv.tune();
    }
    this.lost = null;
    this.loadLive = false;
    this.vidHit = 0;
    this.threats.fresh();
    this.flown = this.lain = 0;
    this.chase = false;
    this.input.k.t = 0;
    this.home = 0;
    this.beepT = 0;
    this.rc = { r: 0, p: 0, y: 0, t: 0, mode: 'acro' };
    this.rcOld = null;
    this.bus.emit('spawn', { frame: this.frame });
  }
  // fly: about flying, so it waits while there is no drone in the air
  log(s, fly) {
    this.msgs.push({ s, t: 7, fly });
    this.trim();
    this.snd.beep(620, 0.05, 0.05, 2);
    ui.msgs(this.msgs);
  }
  // the same from somebody on the radio, by id (lines.js): on the screen at once, and heard if the net is free
  line(k) {
    this.ops.radio.tell(k);
  }
  // the oldest line goes, but a call for help stays the longest, and so does a line that is still being said
  // In a mission with a story there is only one at a time, and what the story says stays until it has been said
  trim() {
    const L = this.msgs;
    if (this.story && L.length > 1) {
      const n = L[L.length - 1],
        o = this.story.talk > 0 && n.rank !== 3 && L.find((m) => m.rank === 3);
      L.splice(0, 99, o || n);
      return;
    }
    while (L.length > (this.ops.fast ? 2 : 3)) {
      const i = L.slice(0, -1).findIndex((m) => !(m.rank > 1) && !(m.live > this.ms()));
      L.splice(Math.max(0, i), 1);
    }
  }
  ms() {
    return this.clock ? this.clock() : performance.now(); // a recorded flight has a clock of its own
  }
  showMsgs() {
    ui.msgs(this.msgs);
  }
  // The drone is gone. boom: the payload went off.
  // by: what took it when no gun did: nightjar or hunter, see strike.js. taken: the mission took it back itself, which medals.js does not count
  lose(why, direct, by) {
    const q = this.q;
    if (q.dead || this.ops.launch.saves(why, direct)) return;
    q.dead = true;
    q.armed = false;
    const p = q.p.slice(),
      sp = q.speed || 1,
      dir = q.v.map((v) => v / sp);
    this.lost = { why, by, t: 0, p, dir, boom: false };
    if (this.state === 'fly') this.input.fresh(); // behind the report it is nobody's question
    this.lain = 0;
    if (this.msgs.some((m) => m.fly)) {
      this.later = this.msgs.filter((m) => m.fly);
      this.msgs = this.msgs.filter((m) => !m.fly);
      ui.msgs(this.msgs);
    }
    let hit = false,
      r = {},
      thing = null, // a named target of a story that is no vehicle, see stage.js. It counts as a hit
      hp = null;
    if (q.f.payload && this.loadLive && why !== 'link' && why !== 'reset') {
      this.lost.boom = true;
      hp = this.ops.tv.open();
      r = this.units.blast(p, dir, direct, q.f.payload, this.fit.x);
      this.bus.emit('boom', { p, frame: this.frame });
      hit = this.ops.tally(r, p, direct || r.who.some((m) => Math.hypot(m.x - p[0], m.y + 0.8 - p[1], m.z - p[2]) < 1.8) ? 'direct' : 'blast');
      thing = this.ops.tv.prop;
      if (hit || r.hurt || thing) this.hits++;
    } else this.snd.crash();
    this.ops.tv.judge(r, this.lost, direct, hp); // sends 'strike'
    this.bus.emit('lost', { why, hit: hit || !!thing, hurt: !!r.hurt && !hit, zone: r.zone, own: r.own || 0 });
  }
  end(win, why) {
    if (this.result) return;
    this.result = { win, why };
    this.state = 'end';
    this.snd.quiet();
    this.snd.beep(win ? 880 : 300, 0.12, 0.12, win ? 3 : 1);
    this.final = settle(this, win);
    this.career.close(win);
    this.bus.emit('end', { win });
    setTimeout(() => ui.debrief(), TEST ? 0 : this.ops.fast ? 700 : 1600);
  }
  pause() {
    if (this.state !== 'fly') return;
    this.state = 'pause';
    this.ops.radio.clear();
    this.snd.quiet();
    this.story?.film?.hold?.(true);
    $('#hud').hidden = true;
    ui.show('pause');
  }
  resume() {
    this.state = 'fly';
    this.input.edge = {};
    this.story?.film?.hold?.(false);
    $('#hud').hidden = false;
    ui.show(null);
    this.last = performance.now();
  }
  toMenu() {
    this.career.close(false);
    this.state = 'menu';
    this.snd.quiet();
    if (this.m && this.m.close) this.m.close(this);
    this.ownWeather();
    this.units.clear();
    this.gaps.clear();
    this.bomb.clear();
    this.uav.stop();
    this.threats.stop();
    this.ops.stop();
    $('#hud').hidden = true;
    ui.page = 'title';
    ui.show('menu');
  }

  // ---- one frame ----
  frameStep(dt) {
    // the picture in which a mission is started or the pause ends is over right there: the flight begins with the next one
    const still = this.state !== 'fly';
    this.input.poll(dt);
    if (this.state !== 'fly') this.tune.look();
    const I = this.input;
    I.captureKeys = this.state === 'fly';
    if (I.pause) {
      const e = $('#fail'),
        air = !this.lost && !this.ops.launch.hold && !(this.reel && this.reel.film);
      if (this.state === 'pause') ui.cur === 'pause' && this.resume();
      else if ((!e || e.hidden) && (air || !I.free)) this.pause();
      if (still && this.state === 'fly') return;
    }
    if (this.state === 'fly') {
      // roll left with the throttle down pauses as well, when no drone is flying
      const bad = $('#fail');
      if (I.hitKey('Escape') || I.hitKey('KeyP') || (I.no && (!bad || bad.hidden) && (this.lost || this.lain > LAIN || this.ops.launch.hold || (this.reel && this.reel.film)))) this.pause();
      if (I.hitKey('KeyV')) {
        set.video = (set.video + 1) % 3;
        saveSet();
      }
      if (I.hitKey('KeyC')) this.chase = !this.chase;
      if (I.hitKey('KeyL')) this.threats.air.call();
      if (I.hitKey('KeyI')) {
        set.perf = set.perf ? 0 : 1;
        saveSet();
        this.perf = perf(this, set.perf);
      }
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
    if (this.state === 'menu') {
      opening.look(this, ui);
      // the trees of Last Light and the mud of The Front Line are made ready meanwhile, and then what every mission needs. Never both in one picture
      this.quiet.step(ui, dt > 0 && this.camp.prep(ui));
    }
    // A slow picture must not make time slow, that feels like the moon: long frames are flown in several steps.
    for (let i = 0, n = Math.ceil(dt / 0.034); i < n; i++) if (this.state === 'fly' || (this.state === 'end' && !this.final_)) this.fly(dt / n);
    ui.tick(dt);
    if (still && this.state === 'fly') return;
    if (this.covered) return;
    if (this.state === 'menu') CALM && (dt = 0); // a still picture. The map is not seen from the menus, so it stands still
    else if (this.state !== 'pause') {
      const k = dt * (this.story || this.ops.stake).rate;
      this.artillery(k);
      this.world.update(k, this.cam.position);
      this.fx.update(k, this.cam.position);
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
  controls(dt) {
    const I = this.input,
      q = this.q;
    I.hover = q.hover;
    const c = I.read(dt);
    let mode = set.mode;
    if (mode === 'auto') mode = c.keys ? 'assist' : c.spring ? 'angle' : 'acro';
    const thr = mode === 'assist' ? c.tFull : c.t;
    this.thr = thr;
    this.mode = mode;
    if (I.hitKey('KeyR') || (c.reset && !this._rs)) {
      if (!this.lost) {
        if (this.flown > 1) this.lose('reset');
      } else this.ops.tv.hurry();
    }
    this._rs = c.reset;
    this.lie(c, thr, dt);
    this.stick = c.r;
    if (this.lost) this.ops.tv.input(c);
    else this.angle(dt, c);
    if (this.ops.fast) this.ops.support.input(c);
    if (!q.dead) {
      const low = mode === 'assist' ? thr < 0.6 : thr < 0.06;
      this.wantArm = c.arm === null ? true : c.arm;
      if (!q.armed && this.wantArm && low && !this.cut) {
        q.armed = true;
        this.link.fell = false;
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
      safe = this.m.live ?? this.m.safe ?? 25, // metres from the people who sent it. Shorter where the way is short
      ok = far > safe && !(this.story && (this.story.safe || this.story.empty)); // safe: the last drone of all has nothing on it
    this.loadLive = !!q.f.payload && ok && (c.load === null ? far > (this.m.live ?? Math.min(40, safe * 1.6)) : c.load);
    this.loadSw = c.load;
    this.dropSw = c.drop;
    if (this.link.failsafe) {
      this.rc = { r: 0, p: 0, y: 0, t: 0, mode: 'acro' };
      if (q.armed && !q.dead) {
        q.armed = false;
        this.fsT = 0;
      }
      this.fsT = (this.fsT || 0) + dt;
    } else {
      const t = mode === 'assist' || c.spring ? thr : throttleCurve(set.thrMid / 100, set.thrExpo / 100, thr);
      const k = c.spring ? THUMB : 1,
        a = mode === 'acro' ? k : 1; // leaning is an angle in the other modes, and that is not made smaller
      this.rc = { r: c.r * a, p: c.p * a, y: c.y * k, t, mode };
    }
    this.ops.launch.control(c, thr, mode, dt);
  }
  // Down and not moving, with the throttle all the way down: it is stuck, or he is tired of it. The sticks bring the next one. What it does
  // while the stick is over does not count, as long as it stays where it is
  lie(c, thr, dt) {
    const q = this.q,
      p = q.p,
      L = this.lay;
    if (q.dead || this.lost || c.keys || thr > 0.05 || this.flown < 1 || this.ops.launch.hold || (L && Math.hypot(p[0] - L[0], p[1] - L[1], p[2] - L[2]) > 3) || (this.lain < LAIN && q.speed > 0.5)) {
      if (this.lain > 3) this.camp.hint('');
      this.lain = 0;
      this.lay = p.slice();
      return;
    }
    const was = this.lain;
    this.lain += dt;
    if (was < 3 && this.lain >= 3) this.camp.hint(`<b>${YES}</b>: new drone`, 5);
    if (this.lain > LAIN && this.input.yes) {
      this.camp.hint('');
      this.lose('reset');
    }
  }
  // a finished film lies over the whole picture, see story/film.js
  get covered() {
    return !!(this.story && this.story.film && this.story.film.covers);
  }
  // who shows clips from the observer drone: the story, or The Front Line
  get reel() {
    return this.story;
  }
  fly(dt) {
    dt *= (this.story || this.ops.stake).rate; // slow only while a failure is shown, and then nobody flies
    const q = this.q,
      w = this.world;
    const reel = this.reel,
      film = reel && reel.film; // a clip from the observer drone: the mission and its clock stand still
    if (!film) this.t += dt;
    if (this.later.length && !this.lost && this.ops.tv.now.n < 0.05) {
      this.msgs.push(...this.later.splice(0)); // the new drone's picture is up
      this.trim();
      ui.msgs(this.msgs);
    }
    for (const m of this.msgs) m.t -= dt;
    if (this.msgs[0] && this.msgs[0].t < 0) {
      this.msgs.shift();
      ui.msgs(this.msgs);
    }
    if (film) return reel.play(dt);
    this.controls(dt);
    const jam = this.units.vehicles.filter((v) => v.type === 'jammer');
    if (!q.dead) this.link.update(dt, q.p, this.base, jam);
    this.jams.update(dt);
    this.home = Math.hypot(q.p[0] - this.base.x, q.p[2] - this.base.z);
    if (q.speed > 1) this.flown += dt;
    // physics at 4 kHz
    if (!q.dead && !this.ops.launch.hold && !this.ops.launch.ride) {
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
            this.knock = Math.max(this.knock || 0, s); // a story may carry something that does not like it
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
          const tu = this.units.touch(q.p, q.v, q.f.radius * 0.8, this.ops.launch.t < 2 && this.ops.launch.clear);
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
    this.fibre.update(dt);
    this.vidHit = Math.max(0, this.vidHit - dt * 2.5);
    this.threats.before(dt);
    this.units.update(dt, { active: !q.dead && q.armed && !this.ops.launch.hold && !this.ops.launch.ride, p: q.p, v: q.v });
    this.gaps.update(dt);
    for (const s of this.units.shots.splice(0)) this.snd.shot(s);
    this.bomb.update(dt);
    if (this.m.tick && this.state === 'fly') this.m.tick(this, dt);
    this.uav.update(dt);
    this.ops.update(dt, dt);
    this.threats.update(dt);
    if (this.m.pick && !this.m.race) this.gates();
    this.career.tick(dt);
    this.ops.launch.after();
    this.medals.tick();
    this.camera(dt);
    this.bomb.camera();
    this.snd.drone(q, this.link, !q.dead && !this.obsOn);
    if (this.state !== 'fly' || this.ops.stake.chosen()) return;
    const K = this.ops.stake,
      r = K.verdict(this.m.check && this.m.check(this)), // it waits until you have seen how it ends
      L = this.lost;
    this.ops.final = !!r || !!K.fin;
    if (r && (!L || L.t > this.ops.last)) {
      this.end(r === 'win', r === 'win' ? '' : r);
      return;
    }
    if (L) {
      L.t += dt;
      if (L.t > this.ops.next && !(r && this.ops.fast) && !K.fin) {
        if (this.left > 0) {
          this.spawn();
        } else if (this.m.due && this.m.due(this)) {
          // more are on the way
        } else if (this.m.stake && !this.m.story) K.finish('You ran out of drones.');
        else this.end(false, 'You are out of drones.');
      }
    }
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
              this.log('Lap: ' + lt.toFixed(1) + ' s');
              L.t = this.t;
            }
            L.i = (L.i + 1) % n;
          }
          break;
        }
      }
    L.pp = p.slice();
  }
  // the least the mission tilts the camera. Not in assist, which does not lean far: there his own angle is right
  get up() {
    return (this.mode !== 'assist' && this.m.up) || 0;
  }
  // Slow missions indoors use a flatter camera, or the picture is mostly ceiling.
  tilt() {
    const s = set['tilt' + cfg(this.frame)],
      cap = this.m.tilt ?? 90,
      up = this.up;
    if (up > s) return Math.min(this.lean ?? up, cap); // a drone that hunts in the air has its camera turned up, or it only sees the ground at speed
    return cap < s ? Math.min(this.lean ?? cap, cap) : s;
  }
  // Tilts the camera in flight: the arrows when the sticks are on a radio, Page Up and Page Down always. A degree for each press,
  // and faster while it is held. Where the mission has a limit under his own angle, only this flight is changed and nothing is saved.
  angle(dt, c) {
    const I = this.input,
      K = I.keys,
      key = 'tilt' + cfg(this.frame),
      on = (a) => (a ? 1 : 0),
      dir = (f) => (c.keys ? 0 : on(f('ArrowUp')) - on(f('ArrowDown'))) + on(f('PageUp')) - on(f('PageDown')),
      held = clamp(dir((k) => K[k]), -1, 1);
    let n = clamp(dir((k) => I.hitKey(k)), -1, 1);
    if (this.camT && (this.camT.t -= dt) < 0) this.camT = null;
    this.camH = held ? (this.camH || 0) + dt : 0;
    while (this.camH > 0.35) {
      this.camH -= 1 / 14;
      n += held;
    }
    if (!n) return;
    const cap = Math.floor(this.m.tilt ?? 90),
      own = cap >= set[key] && !(this.up > set[key]),
      want = Math.round(this.tilt()) + n,
      v = clamp(want, 0, Math.min(60, cap));
    if (own) {
      this.own = this.m;
      set[key] = v;
      this.lean = null;
      saveSet();
    } else this.lean = v;
    this.camT = { t: 1.8, s: `CAM ${v}\u00b0` + (want > cap ? ', MISSION MAX' : want > 60 ? ', MAX' : '') };
  }
  camera(dt) {
    const q = this.q,
      c = this.cam,
      L = this.lost;
    this.obsOn = false;
    this.fx.u.thin.value = 1;
    const Q = new T.Quaternion(q.q[1], q.q[2], q.q[3], q.q[0]),
      P = V(...q.p),
      M = this.models[this.frame];
    M.position.copy(P);
    M.quaternion.copy(Q);
    M.visible = this.chase && !(L && L.boom);
    M.spin(q.armed && q.om[0] > 260);
    if (this.nose !== M.nose) this.nose.visible = false;
    this.nose = M.nose;
    this.nose.visible = false;
    if ((this.reel && this.reel.shoot(c, dt)) || this.ops.stake.shoot(c)) {
      this.obsOn = true;
      return;
    }
    if (L && L.at && this.ops.tv.obs) {
      this.obsOn = true;
      this.ops.cut.at = L.at;
      this.fx.u.thin.value = this.ops.tv.haze; // or the smoke would hide what he wants to know
      const l = this.ops.tv.seen(this.ops.tv.V);
      if (l.eye) L.at.set(...l.eye); // a camera on something that moves, like the ship
      this.ops.cut.aim(c, l, L.t);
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
    leanNose(this.nose, this.tilt());
    this.threats.jolt(c, dt);
  }
  // The height on the picture: over the place he took off from, and where that lies higher than he is, over what is right below him.
  // It changes over half a metre late, so that it does not jump back and forth. Only for the eye, nothing in a mission reads it.
  tall(p) {
    const h = p[1] - this.world.height(this.base.x, this.base.z);
    this.sunk = h < (this.sunk ? 0.5 : -0.5);
    return Math.max(0, this.sunk ? p[1] - this.world.under(p[0], p[1], p[2]) : h);
  }
  draw(dt) {
    this.jams.look(dt);
    if (this.pages.on) return void (this.post.u.mono.value = 0) || this.pages.draw(dt); // the workshop in colour: it shows the paint
    const p = this.post,
      u = p.u,
      q = this.q,
      fly = (this.state === 'fly' || this.state === 'pause' || this.state === 'end') && this.m,
      L = this.lost;
    if (fly || !CALM) u.time.value = (u.time.value + dt) % 1000;
    const X = (this.fit && this.fit.x) || X0;
    u.expo.value = this.world.exposure * (1 + X.gain * (1 - (this.world.sh ?? 1)));
    u.sat.value = this.world.sat;
    p.sun = this.world.sunDir;
    p.glare = (1 - (this.world.w.cov || 0)) * ((this.m && this.m.glare) ?? 1);
    u.hit.value = this.vidHit || 0;
    p.size(innerWidth, innerHeight);
    if (!fly) {
      // the camera at the farm, with a good signal and nothing that jumps: only the logo may slip
      if (u.burst) u.burst.value = 0;
      u.air.value.set(0, 0, 0, 0);
      u.card.value = 0;
      u.mode.value = 0;
      u.mono.value = MONO;
      u.an.value = 0.5;
      u.q.value = 1;
      u.osdA.value = 0;
      u.dark.value = 0;
      u.expo.value = FIELD;
      p.sun = null;
      p.slow = 0.02; // a flash must not make the field dark
      this.field.draw(p, dt);
      this.nav.draw(dt, null);
      return;
    }
    p.slow = 0;
    if (u.burst) u.burst.value = 1;
    u.mono.value = 0;
    let mode = set.video,
      sig = this.link.v * (1 - 0.5 * this.threats.vid), // a damaged transmitter
      osdOn = 1,
      diag = (clamp(set.fov + X.fov, 90, 160) / 2) * DEG,
      curve = 1;
    if (ui.cur) osdOn = 0; // behind a page only the picture, without the camera's text
    if (this.chase || this.obsOn) {
      mode = 2;
      diag = this.obsOn ? (this.reel && (this.ops.tv.view || this.reel.film || (this.reel.view && this.reel.view.eyes)) ? this.reel.diag : this.ops.tv.diag(this.cam)) : 0.8;
      curve = 0;
      osdOn = 0;
    }
    // the opening is seen through other cameras, see story/intro.js
    const own = this.story && this.story.film && this.story.film.pic;
    if (own) (mode = own.mode), (diag = own.diag), (curve = own.curve), (osdOn = own.osd ? 1 : 0);
    // a hard punch opens the view by a hair. Nothing happens under 5 g, so precision flying is untouched.
    const pull = q.armed && !q.dead && !CALM ? clamp((q.acc - 5) / 6, 0, 1) : 0;
    this.pull = (this.pull || 0) + (pull - (this.pull || 0)) * Math.min(1, dt * 7);
    if (curve) diag *= 1 + 0.022 * this.pull;
    if (L && !this.obsOn) {
      sig = L.boom || L.why !== 'reset' ? 0 : sig;
      if (L.why === 'reset') mode = Math.min(mode, 1);
    }
    if (this.ops.stake.fin && this.ops.stake.fin.dead) mode = sig = 0; // the camera that showed the end is gone
    u.mode.value = mode;
    u.an.value = set.noise * X.grain * (this.m.grain || 1);
    u.q.value = mode === 2 ? 1 : sig;
    u.osdA.value = osdOn;
    if (this.obsOn && this.reel && this.reel.film) this.reel.film.look(u);
    const tv = this.ops.tv,
      air = tv.now,
      card = ui.cur ? null : tv.card; // the result, in the camera's letters
    u.air.value.set(air.n, air.s, air.roll, air.k);
    u.calm.value = CALM ? 1 : 0;
    u.card.value = card ? 1 : 0;
    u.dark.value = L && ui.cur && !this.obsOn ? 0.4 : 0; // static behind a page is dimmed
    if (this.story && this.story.view && this.story.view.look) this.story.view.look(u); // his own eyes, see story/bed.js
    if (this.cardWas !== card) this.osd.k = 0; // at once, not at the next turn
    if (this.cardWas !== card) (this.cardWas = card), ui.clear(card ? (card.hit === 'lost' ? 0.6 : card.sub ? 0.84 : 0.79) * innerHeight : 0);
    const snow = air.n > 0.4;
    if (snow !== this.snowOn) $('#hud').classList.toggle('snow', (this.snowOn = snow)); // nothing lies over the static but what is said
    if (card) {
      osdOn = u.osdA.value = 1;
      this.osd.card(dt, card);
    } else if (L) osdOn = u.osdA.value = 0;
    if (own) {
      if (own.osd) this.cam.updateMatrixWorld(), own.osd(dt, horizon(this.cam, diag));
    } else if (osdOn && !card) {
      const f = V(0, 0, -1).applyQuaternion(this.cam.quaternion),
        dx = this.base.x - q.p[0],
        dz = this.base.z - q.p[2],
        a = Math.atan2(f.x, -f.z),
        b = Math.atan2(dx, -dz),
        W = [];
      const cell = q.vbat / q.f.cells;
      this.gaps.warn(W);
      if (this.ops.launch.hold) W.push([this.ops.launch.hold === 'arm' ? 'FLIP THE ARM SWITCH' : 'THROTTLE UP TO START', 1]);
      else {
        if (this.link.failsafe) W.push(['FAILSAFE', 1]);
        else if (!q.armed && !(this.story && this.story.landed))
          W.push([
            this.input.cal && this.input.cal.arm && !this.wantArm && this.input.hasRadio
              ? 'FLIP THE ARM SWITCH'
              : this.low
                ? 'DISARMED'
                : 'THROTTLE DOWN TO ARM',
            1,
          ]);
        if (q.f.payload && q.armed && !this.fibre.on && !(this.m.story && (this.m.bare || this.m.hushed || this.story.safe || this.story.empty || this.loadLive || this.ops.launch.ride || (this.ops.launch.clear && this.ops.launch.t < 2)))) W.push([this.loadLive ? 'PAYLOAD LIVE' : 'PAYLOAD SAFE', 0]);
        this.bomb.warn(W);
        if (cell < 3.42) W.push(['LAND NOW', 1]);
        else if (cell < 3.55) W.push(['LOW BATTERY', 1]);
        if (this.link.jam > 6) W.push(['JAMMING', 1]);
        else if (this.link.c < 0.45) W.push(['WEAK SIGNAL', 1]);
        this.fibre.warn(W);
        this.threats.warn(W);
        if (this.story && this.story.warn) this.story.warn(W);
      }
      const mm = this.t | 0;
      this.cam.updateMatrixWorld();
      this.osd.draw(dt, {
        q,
        link: this.link,
        time: this.t,
        mode: { acro: 'ACRO', angle: 'ANGLE', assist: 'ASSIST' }[this.mode],
        clock: String((mm / 60) | 0).padStart(2, '0') + ':' + String(mm % 60).padStart(2, '0'),
        alt: this.tall(q.p),
        home: this.home,
        homeA: b - a,
        thr: this.thr || 0,
        warn: ((this.warnN = W.length), W), // the markers keep clear of them
        hz: horizon(this.cam, diag),
        bare: this.story && this.story.bare, // indoors: a room shows by itself what is level
        cam: this.camT && this.camT.s,
        note: tv.note,
        extra: L ? null : (o) => this.threats.osd(o),
      });
    }
    this.fibre.look(u, dt);
    this.fibre.draw();
    const F = this.story ? this.story.failed : this.ops.stake.seq;
    if (F) diag = F.look(u);
    this.medals.draw(this.scene);
    if (!F || !F.full) p.render(this.scene, this.cam, diag, curve);
    if (!this.story) this.ops.stake.over();
    else if (F) F.draw();
    else if (this.story.shut < 1) tail(this, this.story.shut);
    if (this.story && this.story.feed) this.story.feed.draw(dt); // what the enemy sees, see story/feed.js
    this.view = { diag, curve };
    this.cam.updateMatrixWorld();
    const nav = set.nav && this.m.targets && this.state === 'fly' && !this.obsOn && !L;
    $('#map').hidden = !nav;
    this.nav.draw(dt, nav ? this.bomb.targets(this.m.targets(this)) : null);
    if (!ui.cur && this.reel) this.reel.draw();
    if (!ui.cur) this.gaps.draw(dt);
    if (!ui.cur) this.ops.draw(dt);
    this.bomb.draw(dt);
  }
  loop(now) {
    const again = () => requestAnimationFrame((t) => this.loop(t));
    // Behind the menus thirty pictures a second is plenty, like the camera itself, and the machine stays cool. Not where the sticks move.
    const slow = this.state === 'menu' && /^(menu|brief|settings|keys)$/.test(ui.cur);
    if (slow && now - this.last < (CALM ? 480 : 30)) return again();
    // and Chrome is not asked for the pictures in between: each of them costs, also when nothing is drawn in it
    if (slow) setTimeout(again, 20);
    else again();
    ui.logo && ui.logo.beat(now); // the logo on the title draws in the same ones
    // the photograph covers everything, so the world behind it is not drawn
    if (ui.cur === 'nine') {
      this.input.poll(clamp((now - this.last) / 1000, 0, 0.1));
      this.last = now;
      return ui.sticks();
    }
    const raw = now - (this.last || now);
    this.last = now;
    const dt = clamp(raw / 1000, 0.0005, 0.1); // real time down to 10 pictures a second
    if (this.perf) {
      const t = performance.now();
      this.frameStep(dt);
      this.perf.frame(raw, performance.now() - t);
    } else this.frameStep(dt);
    // keep the frame rate by trading resolution
    if (raw < 200 && !slow && !this.covered && this.pace.add(raw)) this.post.scale = this.pace.scale;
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
const SPRING = 'The throttle springs back, so the middle is hovering: push up to climb, pull down to sink.',
  BACK = 3; // seconds from the controller is back to the flight goes on
// The two sticks with where to push: a ring where it shall go, an arrow, and a dot that shows the way again and again
const drawWay = (cv, way, t) => {
  const g = cv.getContext('2d'),
    W = cv.width,
    H = cv.height,
    s = H - 60,
    u = CALM ? 1 : Math.min(1, (t % 1.8) / 0.7),
    e = u * u * (3 - 2 * u),
    round = way === 'round',
    a = t * 2.4,
    [y, th, r, p] = round ? [0, 0, 0, 0] : way,
    rest = [0, ui.wz && ui.wz.spring ? 0 : -1, 0, 0];
  g.clearRect(0, 0, W, H);
  g.lineCap = 'round';
  const L = set.thrRight ? [[y, p, 0, 0], [r, th, 0, rest[1]]] : [[y, th, 0, rest[1]], [r, p, 0, 0]];
  L.forEach(([x, z, x0, z0], i) => {
    const cx = W / 2 + (i ? 1 : -1) * (s / 2 + 34),
      cy = 14 + s / 2,
      R = s / 2,
      m = !round && (x !== x0 || z !== z0),
      at = (a, b) => [cx + a * R * 0.72, cy - b * R * 0.72];
    g.fillStyle = m || round ? C.panel : C.deck;
    g.beginPath();
    g.arc(cx, cy, R, 0, 7);
    g.fill();
    g.strokeStyle = C.snow;
    g.lineWidth = 3;
    let k = at(x0 + (x - x0) * e, z0 + (z - z0) * e);
    if (round) {
      g.setLineDash([2, 12]);
      g.beginPath();
      g.arc(cx, cy, R * 0.72, 0, 7);
      g.stroke();
      g.setLineDash([]);
      k = CALM ? at(0, 1) : at(Math.cos(a), Math.sin(a));
    } else if (m) {
      const [ex, ey] = at(x, z),
        [bx, by] = at(x0, z0),
        d = Math.atan2(ey - by, ex - bx);
      g.beginPath();
      g.arc(ex, ey, 21, 0, 7);
      g.stroke();
      g.beginPath();
      g.moveTo(bx, by);
      g.lineTo(ex - Math.cos(d) * 30, ey - Math.sin(d) * 30);
      for (const q of [2.5, -2.5]) {
        g.moveTo(ex - Math.cos(d) * 30, ey - Math.sin(d) * 30);
        g.lineTo(ex - Math.cos(d) * 30 + Math.cos(d + q) * 14, ey - Math.sin(d) * 30 + Math.sin(d + q) * 14);
      }
      g.stroke();
    }
    g.fillStyle = m || round ? C.snow : C.off;
    g.beginPath();
    g.arc(...k, 14, 0, 7);
    g.fill();
    g.font = '700 17px Verdana, "DejaVu Sans", sans-serif';
    g.textAlign = 'center';
    g.fillStyle = m || round ? C.snow : C.off;
    g.fillText(i ? 'RIGHT STICK' : 'LEFT STICK', cx, H - 12);
  });
};
const drawSticks = (cv, c, raw) => {
  const g = cv.getContext('2d'),
    W = cv.width,
    H = cv.height,
    s = H - 24;
  g.clearRect(0, 0, W, H);
  const R = set.thrRight;
  [
    [c.y, R ? c.p : c.tFull * 2 - 1, W / 2 - s - 14],
    [c.r, R ? c.tFull * 2 - 1 : c.p, W / 2 + 14],
  ].forEach(([x, y, ox, a]) => {
    g.strokeStyle = C.panel;
    g.lineWidth = 2;
    g.strokeRect(ox, 12, s, s);
    g.beginPath();
    g.moveTo(ox + s / 2, 12);
    g.lineTo(ox + s / 2, 12 + s);
    g.moveTo(ox, 12 + s / 2);
    g.lineTo(ox + s, 12 + s / 2);
    g.strokeStyle = C.panel;
    g.stroke();
    g.fillStyle = C.snow;
    g.beginPath();
    g.arc(ox + s / 2 + (x * s) / 2, 12 + s / 2 - (y * s) / 2, 9, 0, 7);
    g.fill();
  });
};
const ui = {
  cur: 'menu',
  frame: 'five',
  page: 'title', // which of the two menu pages: title or missions
  from: {}, // where Back leads from each page
  show(n) {
    const was = this.cur;
    this.cur = n;
    $('#ui').dataset.at = n || '';
    $$('.panel').forEach((p) => (p.hidden = p.id !== n));
    $('#ui').hidden = !n;
    document.body.classList.toggle('flying', !n);
    if (G) G.input.fresh();
    if (n === 'menu') this.menu();
    this.air();
    if (n === 'settings') this.settings();
    if (n === 'radio') this.radio();
    if (n === 'pause') G.camp.paused();
    if (n !== 'wizard') this.wz = null;
    if (G) G.pages.shown(n, was);
  },
  missions: () => Object.entries(MISSIONS),
  next: () => $('#c-next:not([hidden])') || $('#d-again'), // what Enter and the switch do on the end page
  menu() {
    G.camp.menu($('#missions'), (id) => {
      const m = MISSIONS[id],
        b = store.get(bestKey(G, id, set.tempo !== 'real' && combat(id, m))),
        e = document.createElement('button');
      e.className = 'row';
      e.dataset.id = id;
      e.innerHTML = `<b>${m.name}</b><span>${m.sub}</span><i>${b ? 'Best ' + b : ''}</i>`;
      e.onclick = () => this.brief(id);
      return e;
    });
    this.radio();
    this.turn(this.page);
  },
  // the logo is on the air on the title page only, and nowhere else does anything of it run
  air() {
    this.logo && this.logo.live(this.cur === 'menu' && this.page === 'title');
  },
  // title or missions
  turn(page) {
    this.page = page;
    $('#menu').dataset.page = page;
    this.air();
    $(page === 'title' ? '#m-title .on' : '#c-now').focus({ preventScroll: true });
    if (G && page === 'missions') G.camp.look();
  },
  go(n) {
    this.from[n] = this.cur;
    this.show(n);
  },
  // one page back. The same button is on every page, and Esc does the same.
  back() {
    const c = this.cur;
    if (c === 'menu') return this.page === 'missions' && this.turn('title');
    if (c === 'wizard') return this.show('radio');
    const to = this.from[c] || (G.state === 'pause' ? 'pause' : 'menu');
    if (to === 'brief') return this.brief(this.mid, this.from.brief);
    this.show(to);
  },
  // The pages with the sticks: pitch up and down, yaw to the sides, throttle down and roll right presses, roll left goes back.
  // Not where the sticks themselves are tried and measured.
  sticks() {
    const I = G.input,
      on = !!this.cur && I.hasRadio && !I.forceKeys && !/^(radio|wizard)$/.test(this.cur),
      box = $('#ui-pad');
    if (box.hidden === on) box.hidden = !on;
    if (!on) return void (this.nudge = false);
    const c = I.read(0),
      p = $('.panel:not([hidden])'),
      far = Math.max(Math.abs(c.p), Math.abs(c.y)),
      press = (code) => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
    if (far < 0.3) this.nudge = true;
    else if (far > 0.7 && this.nudge) {
      this.nudge = false;
      $('#ui').classList.add('stick');
      press(Math.abs(c.p) > Math.abs(c.y) ? (c.p > 0 ? 'ArrowUp' : 'ArrowDown') : c.y > 0 ? 'ArrowRight' : 'ArrowLeft');
      I.keys = {};
    }
    if (I.no || I.yes) $('#ui').classList.add('keys');
    if (I.no) {
      if (this.cur === 'pause') G.resume();
      else if (this.cur === 'debrief') $('#d-menu').click();
      else if (this.cur === 'shop' || this.cur === 'service') press('Escape');
      else this.back();
    } else if (I.yes && p) {
      const a = document.activeElement,
        b = this.cur === 'nine' ? $('#n-on') : p.contains(a) && /^(BUTTON|SUMMARY)$/.test(a.tagName) ? a : this.cur === 'debrief' ? this.next() : p.querySelector('.go:not([hidden]):not(:disabled),.on:not([hidden])');
      if (b) b.click();
    }
  },
  // Arrow keys: to the nearest thing to press in that direction, on every page but those that have their own (service.js).
  arrow(e) {
    const p = $('.panel:not([hidden])'),
      a = document.activeElement,
      d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code];
    if (!p || !d || /^(service|shop)$/.test(p.id) || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && (d[0] || a.type !== 'range')) return; // these use the arrows themselves
    const l = [...p.querySelectorAll('button:not(:disabled),summary,select,input')].filter((q) => q.offsetParent),
      mid = (q) => {
        const r = q.getBoundingClientRect();
        return [r.left, (r.top + r.bottom) / 2, r.right];
      };
    if (!l.length) return;
    e.preventDefault();
    if (!l.includes(a)) return (p.querySelector('.go:not([hidden]),.on') || l[0]).focus();
    const m = mid(a);
    let best = null;
    for (const q of G.camp.near(l, a, d[1])) {
      if (q === a) continue;
      const r = mid(q),
        gap = Math.max(0, r[0] - m[2], m[0] - r[2]), // sideways, nothing when one is over the other
        dy = r[1] - m[1],
        on = d[1] ? dy * d[1] : (r[0] - m[0]) * d[0];
      if (on < 4 || (d[0] && Math.abs(dy) > 60)) continue;
      const c = d[1] ? on + gap * 2 + Math.abs(r[0] - m[0]) * 0.02 : on + Math.abs(dy) * 4;
      if (!best || c < best.c) best = { q, c };
    }
    if (!best) return;
    best.q.focus({ preventScroll: !!best.q.closest('#camp ol') });
    G.camp.went(a, best.q, d[1]);
  },
  // does go when the voices of the mission are here, see blocks.js. A test has the whole page
  ready(id, go) {
    G.snd.start(); // while it is still his press that asks for sound
    ready(id, go, this, TEST);
  },
  brief(id, from) {
    this.from.brief = from || (this.cur === 'brief' ? this.from.brief : 'menu');
    this.mid = id;
    const m = MISSIONS[id];
    setHead($('#b-name'), m.name);
    $('#b-text').textContent = m.brief;
    $('#b-pick').hidden = !m.pick;
    this.alt(m);
    this.facts(id, m);
    $('#b-info').textContent = m.info || m.pick || m.bomber
      ? m.info || ''
      : m.tilt ? `The camera angle is at most ${m.tilt}° here, so that you can see ahead indoors.` : '';
    $('#b-info').hidden = !$('#b-info').textContent.trim();
    this.levels(m);
    const k = G.input.hasRadio;
    $('#b-ctl').innerHTML = k
      ? G.input.cal && G.input.cal.done
        ? 'The controller is calibrated and ready. ' +
          (set.tempo !== 'real' && combat(id, m) ? 'The first drone waits in the air until you throttle up.' : 'Throttle down to arm.') +
          ' Throttle down and roll right is yes everywhere, and roll left is back, or pause when no drone is flying.'
        : G.input.who.order
          ? `${G.input.who.name} is connected with the standard setup.` + (G.input.who.kind === 'pad' ? ' ' + SPRING : ' It is a good idea to calibrate it first.')
          : 'This controller is not set up yet. Open Controller in the main menu first.'
      : 'No controller found, so you fly with the keyboard: <kbd>W</kbd> <kbd>S</kbd> altitude, <kbd>A</kbd> <kbd>D</kbd> turn, arrow keys for speed and sideways.';
    $('#b-map').hidden = !m.map;
    if (m.map) briefMap($('#b-map'), G.world, { ...m.map, start: m.base });
    // the picture on top. Without one the map is the picture, and with both the map stands beside the text
    const show = (pic) => {
      $('#b-pic').hidden = !pic;
      if (pic) $('#b-img').src = pic;
    };
    show(CARDS[id] || cards.get(id)?.textContent);
    if ($('#b-pic').hidden) when(cards, id).then((e) => this.mid === id && show(e.textContent), () => {}); // it has not come yet, or there is none
    $('#brief').classList.toggle('map', !!m.map);
    G.camp.brief(id);
    this.show('brief');
    $('#b-cp:not([hidden])') ? $('#b-cp').focus({ preventScroll: true }) : $('#b-start').focus({ preventScroll: true });
  },
  // what is known before a mission. Nothing here is made up: a line without an answer is left out
  facts(id, m) {
    const S = G.camp.facts(id),
      plan = m.map && m.map.plan,
      sky = S ? S.sky : $(`[data-set=weather] [value="${plan ? plan.weather : set.weather}"]`)?.textContent,
      best = store.get(bestKey(G, id, set.tempo !== 'real' && combat(id, m))),
      n = S ? S.drones : m.levels ? 0 : supply(id, m, set.tempo),
      f = [];
    if (n) f.push(['Drones', n === Infinity ? 'Unlimited' : n]);
    if (!m.pick && !m.bomber && !m.levels) f.push(['Type', FRAMES[m.frame].name]);
    if (sky) f.push(['Weather', sky]);
    if (S ? S.best : best) f.push(S ? ['Best time', S.best] : ['Best score', best]);
    $('#b-facts').innerHTML = f.map((a) => `<div><span>${a[0]}</span><b>${a[1]}</b></div>`).join('');
    $('#b-cap').textContent = S ? S.cap : '';
  },
  // missions that can be flown with either drone
  alt(m) {
    const a = m.bomber ? store.get('alt') || '' : '';
    this.kind = a;
    $('#b-alt').hidden = $('#b-altt').hidden = !m.bomber;
    if (!m.bomber) return;
    $$('#b-alt button').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.a === a);
      b.onclick = () => {
        store.set('alt', b.dataset.a);
        this.alt(m);
      };
    });
    $('#b-altt').textContent = CHOICE[a](a ? m.bombers : supply(this.mid, m, set.tempo));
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
      if (m.who) p.prepend(Object.assign(document.createElement('b'), { textContent: m.who }));
      $('#log').append(p);
    }
    this.clear(this.under);
  },
  // while the result of a strike is on the picture, only the messages that have room under it are shown. The newest always is
  under: 0,
  clear(y) {
    this.under = y;
    const l = [...$('#log').children];
    for (const p of l) p.hidden = false;
    if (y) while (l.length > 1 && l[0].getBoundingClientRect().top < y) l.shift().hidden = true;
  },
  // the line on the pause page while the controller is away
  lost() {
    const f = this.gone,
      e = $('#p-gone'),
      s = !f ? '' : f.t ? `${f.name} is back. Put the throttle where it was: it goes on in ${Math.ceil(f.t)}.` : `${f.name} fell out. Check the cable, plug it in and move a stick. The game goes on by itself.`;
    if (e.textContent !== s) e.textContent = s;
    e.hidden = !s;
  },
  radio() {
    const I = G && G.input,
      on = I && I.hasRadio,
      w = on && I.who,
      cal = on && I.cal && I.cal.done,
      need = on && !cal && !w.order; // the axes are not known: nothing works as it should before the setup
    this.lost();
    $$('.rstat').forEach((e) => {
      e.classList.toggle('on', !!on);
      e.textContent = on
        ? `${w.name} connected${I.kind === 'hid' ? ', direct USB' : ''}, ${cal ? 'calibrated' : need ? 'not set up yet' : 'standard setup'}`
        : 'No controller found';
    });
    $('#m-st').innerHTML = on ? (w.kind === 'pad' ? 'GAMEPAD' : w.kind === 'radio' ? 'RADIO' : 'CONTROLLER') + ' CONNECTED<br>' + (cal ? 'CALIBRATED' : need ? 'NOT SET UP' : 'STANDARD SETUP') : 'NO CONTROLLER FOUND<br>KEYBOARD CONTROL';
    if ($('#r-id')) {
      setHead($('#r-h'), on ? w.name : 'Controller');
      $('#r-id').textContent = on ? I.id : '';
      const say = $('#r-tell');
      say.textContent = !on
        ? (G && G.plug && G.plug.bad) || 'No controller found. You can fly with the keyboard, but this game is made for sticks.'
        : cal
          ? 'Set up and saved for this controller.' + (I.cal.pad ? ' ' + SPRING : '')
          : need
            ? (w.kind === 'other' ? 'This controller is new to the game.' : 'We know this one, but not which stick is which.') + ' The setup takes half a minute and is remembered.'
            : w.kind === 'pad'
              ? 'Ready to fly. ' + SPRING
              : 'Ready to fly. The setup makes it more exact: it measures how far your sticks go.';
      $('#r-cal').textContent = cal ? 'Set up again' : 'Set up';
      $('#r-help').hidden = !!on;
      $('#r-live').hidden = !on;
      $('#r-cal').disabled = $('#r-sup').disabled = $('#r-pau').disabled = !on;
      $('#r-cal').classList.toggle('go', !!on); // the one light button is what to do now
      $('#r-usb').classList.toggle('go', !on);
      $('#r-usb').hidden = !!on;
    }
  },
  // which stick has the throttle, for the pictures only: what the sticks do is measured
  side() {
    $('#w-side').textContent = set.thrRight ? 'My throttle is on the left stick' : 'My throttle is on the right stick';
  },
  // A controller is there. The one that fell out in flight: the game goes on by itself, see tick(). One that nobody knows: straight to the setup
  found(id) {
    const I = G.input,
      w = I.who,
      f = this.gone;
    if (f) {
      if (f.id === id && this.cur === 'pause') f.t = BACK;
      else this.gone = null;
      return;
    }
    if (this.cur !== 'menu' || (I.cal && I.cal.done)) return;
    if (w.order) toast(w.name + ' connected.');
    else if (!this.asked) {
      this.asked = true; // once: he may want to look around first
      this.go('radio');
    }
  },
  debrief() {
    report(G);
    $('#hud').hidden = true;
    G.pages.report();
    G.camp.report();
    G.medals.report();
    this.show('debrief');
    this.next().focus({ preventScroll: true });
    this.dsw = null;
  },
  tick(dt) {
    const I = G.input;
    if (this.gone) {
      const f = this.gone;
      if (this.cur !== 'pause') this.gone = null;
      else if (f.t && !I.hasRadio) f.t = 0;
      else if (f.t && (f.t -= dt) <= 0) {
        this.gone = null;
        G.resume();
      }
      this.lost();
    }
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
            ? 'The sticks are steady.'
            : j < 0.2
              ? 'The sticks are jittering a little. If you are not touching them, calibrate them on the radio itself.'
              : 'You are moving the sticks.';
        const s = (k) => (cal[k] ? (I.sw(cal[k]) ? 'on' : 'off') : 'not set');
        $('#r-sw').textContent = `Arm: ${s('arm')}. Payload: ${s('load')}. New drone: ${s('reset')}. Drop: ${s('drop')}. Support: ${s('reward')}. Pause: ${cal.pause ? s('pause') : cal.pad ? 'not set' : 'any free button in the air'}. Buttons pressed: ${
          I.buttons
            .map((b, i) => (b ? i + 1 : 0))
            .filter(Boolean)
            .join(', ') || 'none'
        }.`;
      }
    }
    if (this.wz) {
      const w = this.wz;
      if (!I.hasRadio) {
        this.show('radio');
        toast('The controller dropped out. Connect it again.');
        return;
      }
      w.update(dt);
      if (w.done) {
        this.wz = null;
        this.show('radio');
        toast('Calibrated and saved. Try the sticks here.');
        return;
      }
      if (this.ws !== w.step) {
        this.ws = w.step;
        $('#w-step').textContent = `Step ${w.step + 1} of ${w.steps}`;
        $('#w-pic').hidden = $('#w-side').hidden = !w.way;
        this.side();
        this.wt = 0;
        $('#w-t').textContent = w.text[0];
        $('#w-s').textContent = w.text[1];
        $('#w-skip').hidden = !w.optional;
        G.snd.beep(900, 0.05, 0.06);
      }
      if (w.way) drawWay($('#w-pic'), w.way, (this.wt += dt), I.axes);
      $('#w-bar i').style.width = clamp(w.progress || 0, 0, 1) * 100 + '%';
      const el = $('#w-ch');
      if (el.childElementCount !== I.axes.length) el.innerHTML = I.axes.map(() => '<em><i></i></em>').join('');
      [...el.children].forEach((e, i) => {
        e.firstChild.style.height = ((I.axes[i] ?? 0) + 1) * 50 + '%';
      });
    }
    if (this.cur === 'debrief' && I.hasRadio) {
      // the switch for a new drone or for support starts again, so the hands can stay on the radio
      const c = I.read(dt),
        on = !!(c.reset || c.reward);
      if (on && this.dsw === false) this.next().click();
      this.dsw = on;
    }
    this.sticks();
    this.ht = (this.ht || 0) - dt;
    if (this.ht < 0 && !$('#hud').hidden) {
      this.ht = 0.2;
      $('#h-name').textContent = G.m.bare ? '' : G.m.name;
      $('#h-left').textContent = G.left === Infinity || (G.story && G.story.safe) ? '' : 'Drones left: ' + Math.max(0, G.left);
      $('#h-obj').innerHTML = G.obj.map((o) => `<li class="${o[2] && o[2]() ? 'ok' : ''}"><span>${o[0]}</span> ${o[1]()}</li>`).join('');
      $('#h-obs').hidden = !G.obsOn || !!(G.story && G.story.view && G.story.view.eyes);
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
        if (k === 'perf') G.perf = perf(G, set.perf);
        if (k === 'weather') G.world.weather(set.weather);
        if (k === 'vol') G.snd.setVol(set.vol / 100);
        if (k === 'vol' || k === 'music') G.tune.look(true);
        if (k === 'fx') G.snd.setFx(set.fx / 100);
        if (k === 'vol' || k === 'music') G.camp.snd.level();
        if (/^(vol|radio)/.test(k)) G.ops.radio.voice.level();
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
    $('#s-rh').innerHTML = (bf ? ['', 'RC rate', 'Super rate', 'Expo', 'Result'] : ['', 'Center', 'Max', 'Expo', 'Result'])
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
      const mx = () => (tr.querySelector('.mx').textContent = Math.round(rateCurve(r.type, r[k], 1)) + '°/s');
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
    dress();
    // when the logo tears badly, so do the readings beside it. The picture behind stays steady
    this.logo = liveLogo($('#m-logo'), {
      title: TITLE,
      tear: (v, sec) => G.tune.hiss(v, sec),
      slip: (b) => {
        $('#m-mhz').textContent = b ? 5843 + Math.round((Math.random() - 0.5) * 60 * b) : 5843;
        $('#m-lq').textContent = Math.round(98 - 71 * b);
      },
    });
    $('#m-st').onclick = () => this.go('radio');
    $('#m-back').onclick = () => this.back();
    // One light row at a time: the pointer takes the focus with it, but only when it really moves. Chrome also sends a move when the page
    // slides under a pointer that lies still. keys: what he uses now is not the pointer, so what lies under it is not lit (brand.css)
    const keys = (on) => $('#ui').classList.toggle('keys', on);
    addEventListener('keydown', () => keys(true), true);
    addEventListener('pointerdown', () => keys(false), true);
    addEventListener('pointermove', (e) => {
      if (!e.movementX && !e.movementY) return;
      keys(false);
      const b = this.cur === 'menu' && e.target.closest && e.target.closest('#menu button:not(:disabled)');
      if (b && b !== document.activeElement) G.camp.point(b);
    });
    const on = (s, f) => {
      $(s).onclick = f;
    };
    $$('[data-go]').forEach(
      (b) =>
        (b.onclick = () => {
          const d = b.dataset.go;
          d === 'back' ? this.back() : this.go(d);
        }),
    );
    on('#b-start', () => this.ready(this.mid, () => G.start(this.mid, MISSIONS[this.mid].pick ? this.frame : this.kind)));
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
    on('#d-again', () => (G.result && !G.result.win && G.m.checkpoint && G.m.checkpoint() ? G.m.resume(G) : G.start(G.mid, G.frame)));
    on('#d-menu', () => G.toMenu());
    on('#r-usb', async () => {
      const s = await G.plug.ask();
      if (s) $('#r-say').textContent = s;
      ui.radio();
    });
    on('#w-side', () => {
      set.thrRight = set.thrRight ? 0 : 1;
      saveSet();
      this.side();
    });
    on('#r-cal', () => {
      G.snd.start();
      this.show('wizard');
      this.ws = -1;
      this.wz = new Wizard(G.input);
    });
    on('#r-sup', () => {
      this.show('wizard');
      this.ws = -1;
      this.wz = new Wizard(G.input, 6 + Wizard.KEYS.indexOf('reward'));
    });
    on('#r-pau', () => {
      this.show('wizard');
      this.ws = -1;
      this.wz = new Wizard(G.input, 6 + Wizard.KEYS.indexOf('pause'));
    });
    on('#w-skip', () => this.wz && this.wz.next());
    on('#w-stop', () => this.show('radio'));
    on('#r-hid', async () => {
      try {
        const ok = await G.input.askHid();
        toast(ok ? 'The radio is open over USB.' : 'No radio selected.');
      } catch (e) {
        toast('Could not open the radio: ' + e.message);
      }
      this.radio();
    });
    on('#r-std', () => {
      G.input.cal = presetFor(G.input.id, G.input.std);
      G.input.save();
      this.radio();
      toast('Back to the standard setup.');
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
    addEventListener('pointerdown', () => $('#ui').classList.remove('stick'));
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !e.repeat) {
        if (this.cur === 'pause') setTimeout(() => G.resume(), 0);
        else if (/^(menu|brief|radio|wizard|settings|keys)$/.test(this.cur)) this.back();
      }
      if (this.cur === 'nine') return G.camp.photo.key(e);
      if (this.cur && e.code.startsWith('Arrow')) this.arrow(e);
      if (/^(Numpad)?Enter$/.test(e.code) && this.cur === 'debrief' && !e.repeat) {
        e.preventDefault();
        this.next().click();
      }
      if (e.code === 'KeyF' && !e.repeat && e.target.tagName !== 'INPUT') $('#fs').click();
    });
  },
};
let G;
window.boot = () => {
  try {
    G = window.G = new Game();
  } catch (e) {
    $('#load p').outerHTML = '<p>Could not start the 3D view. Open the file in Chrome and try again.</p><small>' + e.message + '</small>';
    throw e;
  }
  window.ui = ui;
  if (TEST) Object.assign(window, { MISSIONS, jamT, Score });
  ui.bind();
  $('#load').remove();
  ui.show('menu');
  keepAwake(() => G.state === 'fly' || !!ui.wz, G.input); // flying or calibrating
  G.perf = perf(G, set.perf);
  G.rec = developer(G, MISSIONS, set);
  if (!TEST) G.snd.c.idle(); // makes the waves of the fight, a little at a time
  if (!TEST) requestAnimationFrame((t) => G.loop(t));
  window.ready = 1;
};
setTimeout(() => window.boot(), 60);
