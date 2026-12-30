// 1. Last Light. Evening, four minutes. The first half, the way home in the pickup, is in pursuit.js and bed.js. The script is in docs/campaign.md. What people say is in lines.js (ll.).
// The internal names (tur, jordet, tunet) are older than the English text. Saved games use them.
import { THEM } from '../names.js';
import { EVENING } from './clipplan.js';
import { roadX } from '../world.js';
import { clamp, Geo } from '../util.js';
import { word, Word } from './crew.js';
import { rr, R } from './stage.js';
import { PARTS, START, LOOP, stock } from './pursuit.js';
import { RedLight } from './redlight.js';
import { WetDay, WEATHER, LIGHT } from './wetday.js';
import { fuelTank, drums, shed, waterTower, bags, boxes, hose, hulk } from './sets.js';
const CAME = 18; // vehicles that came through in the night
const TOP = [100, 742];
// Every number that decides how hard it is, for Low, Normal and High. The times are the same each time it is flown.
const NUM = {
  colver: {
    away: [105, 76, 64], // the tank is over the hill. The others leave before it, at these parts of that time:
    order: { truck: 0.42, ifv: 0.55, load: 0.67, tank: 0.8 },
    guns: [58, 70, 80], // how far the two machine guns reach
    watch: [30, 35, 48], // and the three men in front
    net: 4.6, // a drone has to go off closer than this to a fuel tank. The net hangs further out
    drones: [7, 6, 5],
  },
};
const lv = (S) => (S.G.set.danger > 1 ? 2 : S.G.set.danger > 0.6 ? 1 : 0),
  num = (S, a) => a[lv(S)];
const dist = (a, b) => Math.hypot(a.x - (b.x ?? b[0]), a.z - (b.z ?? b[2]));

function farm(S) {
  const s = S.stage;
  S.G.world.ruins['Farm'].half = 13.6; // from the middle of the barn to its doors
  // things that make it a place where somebody lives and works
  const g = boxes(s, [[199, 1040, 0.2, 1.1, 0.5, 0.8, '#5f5b3b'], [199.3, 1040.2, 0.4, 1, 0.45, 0.7, '#6e6140', 0.5], [201, 1038.6, -0.3, 0.9, 0.5, 0.9, '#5f5b3b']]);
  s.mesh(g);
}
// Colver: the gas station on the hill, in use again
function kvern(S) {
  const s = S.stage,
    U = S.U,
    W = S.G.world,
    K = (S.k = { men: [], v: {}, lit: false });
  W.clearing(100, 742, 17);
  W.clearing(60, 716, 6);
  const start = (what) => () => {
    K.lit = K.lit || what;
    S.hush = true;
  };
  K.tanks = [-4.4, 0, 4.4].map((d, i) => fuelTank(s, 100 + d, 742 + (i % 2) * 0.5, 0.06 * (i - 1), {
    col: ['#b9b6a8', '#c2bca9', '#a9a79b'][i],
    hit(t, k, near) {
      if (near < NUM.colver.net) return start('tank' + i)();
      const p = s.props.find((p) => p.x === t.x && p.z === t.z && !p.live);
      if (p) p.live = true; // the net took it
    },
  }));
  K.net = [net(s, [90.8, 736.5], [90.8, 748.8]), net(s, [90.8, 748.8], [108.6, 748.8])];
  K.shed = shed(s, 100, 742, 0, 14.5, 9.5, 4.6);
  s.prop({ name: 'Fuel pump', x: 71, y: W.height(71, 742) + 1, z: 742, r: 5, need: 0.6, hit() {
    // the two that are filling stand in it
    s.fireball(71, W.height(71, 742) + 1, 742, 1.6);
    s.burn(71, 742, 1.6, W.height(71, 742) + 0.6, 1e9, 9);
    for (const v of [K.v.tank, K.v.ifv]) if (v.alive && Math.hypot(v.x - 71, v.z - 742) < 14) v.damage(1e3, [v.x, v.y, v.z]);
    S.note('pump');
  } });
  K.drums = [drums(s, 91, 731, 9), drums(s, 63.5, 722.5, 6, { hit: () => K.drums[1].go() }), drums(s, 111.5, 752, 6)];
  K.tower = waterTower(s, 58, 714);
  const veh = (id, type, x, z, yaw) => ((K.v[id] = U.vehicle(type, x, z, yaw)), rest(K.v[id]), K.v[id]);
  veh('tank', 'tank', 63.5, 737.5, 0.1);
  veh('ifv', 'ifv', 62, 749.5, 0.05);
  veh('load', 'flatbed', 93, 723, 1.9);
  veh('truck', 'truck', 54, 731, 0.2);
  veh('car', 'uaz', 88, 757, -0.9);
  hose(s, [71, W.height(71, 740) + 1.1, 740], [65.4, W.height(65, 737) + 1.4, 737]);
  hose(s, [71, W.height(71, 746) + 1.1, 746], [63.7, W.height(64, 749) + 1.3, 749]);
  hose(s, [100, W.height(100, 737) + 0.8, 737.6], [94.4, W.height(94, 726) + 1.3, 726]);
  // people at work. They do not look up before somebody shoots
  const work = (x, z, pose, yaw) => {
    const a = s.man(x, z, { yaw });
    a.rest = pose;
    a.m.deaf = 1; // there are engines and pumps all around him
    K.men.push(a);
    return a;
  };
  work(66.6, 738, 'tend', -1.5);
  work(65.2, 747.4, 'tend', -1.2);
  work(95.4, 728, 'tend', 2.8);
  work(58, 742, 'point', 1.2);
  work(56, 744, 'idle', -2);
  work(89, 727, 'idle', 0.6);
  for (const [a, b] of [[[90, 733], [94, 727]], [[73, 736], [66, 733]]]) {
    // back and forth with cans
    const m = s.man(a[0], a[1], {});
    m.m.deaf = 1;
    m.hold(new Geo().at(0, 0, 0).box(-0.2, 0, 0, 0.17, 0.46, 0.36, '#4f5a3a').box(0.2, 0, 0, 0.17, 0.46, 0.36, '#4f5a3a'));
    const lap = () => m.go(...b, 1.5, 'carry').wait(1.4).go(...a, 1.5, 'carry').wait(1).then(lap);
    lap();
    K.men.push(m);
  }
  // those who watch the slope
  for (const [x, z] of [[52, 757], [70, 766], [84, 763]]) {
    const a = s.man(x, z, { yaw: 0 });
    a.idle = (dt, dr) => (S.beat.id === 'kvern' && a.air(dt, dr, num(S, NUM.colver.watch))) || (a.m.pose = a.m.s = 'idle');
    a.wary = 12;
    a.far = () => num(S, NUM.colver.watch);
    K.men.push(a);
  }
  // the machine gun by the sign. It sees the road and the west side, nothing behind the building
  const n = U.vehicle('nest', 57, 763, -0.5);
  n.d = { ...n.d, range: num(S, NUM.colver.guns), arc: 0.95 };
  n.crew = U.man(57, 762.4, { nest: n });
  K.nest = n;
  // and one that sees the east side. Nobody watches the north
  const e = U.vehicle('nest', 124, 752, 1.25);
  e.d = { ...e.d, range: num(S, NUM.colver.guns), arc: 0.95 };
  e.crew = U.man(123.5, 752, { nest: e });
  K.east = e;
  bags(s, 98, 757, 107, 756, 3);
  hulk(s, 'truck', roadX(835) - 7, 835, 0.5, 0.5);
}
// engine off and nobody at the gun, until they get in and start it
const rest = (v) => ((v.off = true), (v.kept = v.d), (v.d = { ...v.d, range: 0 }));
const wake = (v) => ((v.off = false), v.kept && (v.d = v.kept));
// a net against drones, hung on poles. The first one that hits it goes off there and takes it down
function net(s, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
    x = (a[0] + b[0]) / 2,
    z = (a[1] + b[1]) / 2,
    y = s.h(x, z),
    yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]),
    H = 5.2,
    wire = s.spray ? '#d3d8bd' : '#8b8f78', // it has to be seen against wet earth
    n = s.spray ? 0.045 : 0.03,
    g = new Geo().at(0, 0, 0),
    p = new Geo().at(0, 0, 0);
  for (let i = 0; i <= 3; i++) p.cyl((i / 3 - 0.5) * L, H / 2, 0, 0.06, H, '#4b3b2c', 6);
  for (let i = 0.5; i < L / 0.55; i++) g.box(i * 0.55 - L / 2, H / 2, 0, n, H, n, wire);
  for (let i = 0; i <= H / 0.55; i++) g.box(0, i * 0.55, Math.sin(i) * 0.04, L, n, n, wire);
  for (let i = 0; i < 26; i++) g.box((R() - 0.5) * L, R() * H, 0.03, rr(0.3, 0.8), rr(0.2, 0.5), 0.01, i % 2 ? '#5f6b45' : '#756f4c'); // rags in it
  const m = s.mesh(g, [x, y, z, yaw]),
    c = s.solid(x, y, z, L, H, 0.12, yaw),
    o = { x, z, open: false };
  s.mesh(p, [x, y, z, yaw]);
  const go = () => {
    if (o.open) return;
    o.open = true;
    m.visible = false;
    s.drop(c);
    for (let i = 0; i < 40; i++) s.fx.emit(x + (R() - 0.5) * L * Math.cos(yaw), y + R() * H, z - (R() - 0.5) * L * Math.sin(yaw), rr(-3, 3), rr(0, 4), rr(-3, 3), 0.25, 0.2, rr(0.8, 2), [0.3, 0.33, 0.2], [0.2, 0.2, 0.14], 0.9, { g: 5, drag: 1.5, wind: 0.6 });
  };
  for (let i = 0; i < 4; i++) {
    const t = (i + 0.5) / 4 - 0.5;
    s.prop({ x: x + t * L * Math.cos(yaw), y: y + H / 2, z: z - t * L * Math.sin(yaw), r: 3.6, need: 0.5, hit: go });
  }
  return o;
}
const wrecks = (S) => S.U.vehicles.filter((v) => !v.alive && !v.own && !v.old && v.type !== 'nest').length;

// everything on the hill, one after the other
function* fire(S) {
  const K = S.k,
    G = S.G,
    s = S.stage;
  S.wait = true;
  S.marks = [];
  S.goal('');
  S.sky.to({ wind: 4.5 }, 3); // the smoke leans over
  S.snd.music('off');
  S.q.length = 0;
  S.hush = true;
  G.msgs.length = 0;
  G.showMsgs();
  const k0 = +(/tank(\d)/.exec(K.lit) || [0, 1])[1],
    order = [k0, ...[1, 2, 0].filter((i) => i !== k0)],
    gone = (v) => {
      if (!v || !v.alive) return;
      v.driver = null;
      v.damage(1e3, [v.x, v.y, v.z]);
      G.ops.tally({ men: 0, own: 0, kills: [v] }, [v.x, v.y, v.z], 'arty');
    },
    men = (x, z, r) => {
      const who = S.U.men.filter((m) => m.alive && !m.own && !m.gone && Math.hypot(m.x - x, m.z - z) < r);
      S.U.soldiers.blast([x, 0, z]);
      for (const m of who) (m.alive = false), (m.by = 'drone');
      if (who.length) G.ops.tally({ men: who.length, own: 0, kills: [], who }, [x, 0, z], 'arty');
    },
    near = (v, x, z, r) => v && Math.hypot(v.x - x, v.z - z) < r;
  const y = G.world.height(74, 735),
    a0 = Math.atan2(-58, 56);
  S.shot({
    len: 11.5,
    min: 5.5,
    fov: 0.47,
    shake: 1.1,
    from: (t) => [76 + Math.sin(a0 + t * 0.012) * (84 - t * 0.7), y + 9 + t * 0.35, 735 + Math.cos(a0 + t * 0.012) * (84 - t * 0.7)],
    to: (t) => [clamp(82 - t * 2.6, 68, 82), y + 7 - clamp(t - 6, 0, 3) * 1.1, 732 - clamp(t, 0, 5)],
  });
  if (K.lit === 'pump' || K.lit === 'drums') {
    // it takes a moment before it reaches the tanks
    s.fireball(71, y + 1, 742, 1.3);
    if (K.lit === 'drums') for (const d of K.drums) d.go();
    yield 0.55;
  }
  K.tanks[order[0]].burst(2.4);
  men(100, 742, 12);
  gone(K.v.load);
  yield 0.45;
  K.shed.lift(-3.4, 15.5, 1.5);
  K.tanks[order[1]].burst(2.9);
  s.burn(97, 736, 1.6);
  yield 0.5;
  K.drums[0].go();
  gone(K.v.car);
  yield 0.42;
  s.fireball(71, y + 1, 742, 1.8);
  G.fx.blast(71, y + 1, 744, 1.5, { metal: 1, kind: 'fuel' });
  s.burn(71, 744, 1.5);
  men(68, 742, 15);
  yield 0.28;
  if (near(K.v.tank, 71, 742, 22)) gone(K.v.tank);
  yield 0.34;
  if (near(K.v.ifv, 71, 742, 22)) gone(K.v.ifv);
  yield 0.3;
  K.tanks[order[2]].burst(3.3);
  if (K.nest.alive) K.nest.damage(1e3, [0, 0, 0]);
  men(57, 763, 4);
  yield 0.5;
  K.drums[1].go();
  if (near(K.v.truck, 63, 730, 26)) gone(K.v.truck);
  men(60, 735, 26);
  // those who can, run
  for (const a of K.men) a.m.deaf = a.wary = 0;
  for (const a of K.men) if (a.alive) a.stop().then(() => (a.idle = null)).go(a.m.x + (a.m.x > 80 ? 60 : -30), a.m.z + rr(25, 60), rr(4.4, 5.6));
  for (const f of G.fx.fires) if (!f.far && f.life === 150) (f.rate = 6), (f.s = 0.9), (f.life = 1e9);
  // it could have ended there
  yield 1.15;
  S.snd.creak(58, y + 8, 714, 1.4);
  K.tower.fall(0.82, {
    lean: 1.35,
    onland: (p) => {
      G.snd.boom(70, 1.5);
      S.snd.clank(p[0], p[1], p[2], 2);
      S.note('tower');
      if (S.view) S.view.shake = 1.4 * Math.exp(S.view.t * 0.7);
    },
  });
  yield 0.75;
  S.snd.creak(58, y + 8, 714, 1.8);
  yield 0.8;
  S.snd.creak(58, y + 6, 714, 2);
  yield [() => !S.view, 4.4];
  S.hush = false;
}

export const TUR = {
  id: 'tur',
  pulse: { kvern: 'on' }, // not on the way home: those who are after you are marked
  name: 'Last Light',
  glare: 0.4, // he flies straight at the sun, and has to see who comes out of it
  brisk: true, // a line leaves the screen when it has been said: the next thing happens at once
  clips: EVENING,
  line: 'You are in the back of a pickup, and somebody is right behind you.',
  brief: 'Evening, day eleven. Last night Magpie died, and eighteen vehicles from ' + THEM + ' drove straight through our line, and nobody knows where they went. You are on the way home across the fields in the back of the mechanic\'s pickup, with the last drones, and you are not alone.',
  base: { x: 246, z: 1112, yaw: 0 }, // far enough from the yard that the load is live there
  range: 110,
  hit: 0.62,
  grain: 0.75,
  empty: 'll.empty',
  live: 6, // the drone starts from the bed, and whoever is after you may be close
  was: { tunet: 'jordet', bakken: 'heavy', hill: 'heavy', veien: 'farm' },
  fails: {
    jeep: { text: 'The jeep shot your truck to pieces.', hint: 'Aim a little ahead of it. It turns away when it hears you.', say: 'll.again.jeep' },
    own: { text: 'You hit your own truck.', hint: 'It has the green mark. Turn away from it before you dive.', say: 'll.again.own' },
    rocket: { text: 'The launcher got your truck.', hint: 'The jeep on the left has the launcher. Take it first.', say: 'll.again.rocket' },
    rifle: { text: 'The second jeep shot your truck to pieces.', hint: 'When the launcher is gone, go straight for the other one.', say: 'll.again.jeep' },
    gun: { text: 'The gun truck shot your truck to pieces.', hint: 'It waits behind the wall after the barn. Follow your truck through, and hit the side as it comes out.' },
    bikes: { text: 'The motorcycles blew up your truck.', hint: 'Hit them on the way in. Beside the truck, your own blast hurts it too.', say: 'll.again.bikes' },
    cannon: { text: "The carrier's gun got your truck.", hint: 'Steel in front. Fly past it, turn, and hit the side or the back.', say: 'll.again.side' },
    tank: { text: 'The tank got away from Colver.', hint: 'Nobody watches the north. Or open the net with one drone first.', say: 'll.again.tank' },
    empty: { text: 'You ran out of drones.', hint: 'Fly slower the last thirty meters.', say: 'll.empty' },
  },
  start: () => ({ krok: 0, harm: 0, barn: 0, fled: 0, down: 0 }),
  build(S, id) {
    S.G.base = this.base;
    S.riding = false;
    // from here on the drones start by the road below Colver
    S.fly = () => {
      S.G.base = this.base;
      S.launch = { x: roadX(966) - 1, z: 966, yaw: -0.17, v: 19, h: 5 }; // through the opening in the trees, and up
    };
    S.sky.start(WEATHER, LIGHT);
    S.wet = new WetDay(S, [...START, ...LOOP]);
    S.snd.ambience({ birds: 0.25, wind: 0.35, muffle: 0 });
    kvern(S);
    farm(S);
    stock(S);
  },
  beats: [
    { id: 'jordet', name: 'the fields', cp: true, drones: 5, ...PARTS.jordet },
    { id: 'pair', name: 'two behind you', cp: true, drones: 5, ...PARTS.pair },
    { id: 'bikes', name: 'the motorcycles', cp: true, drones: 6, ...PARTS.bikes },
    { id: 'farm', name: 'the farm', cp: true, drones: 4, ...PARTS.farm },
    { id: 'heavy', name: 'the last one', cp: true, drones: 4, ...PARTS.heavy },
    {
      id: 'kvern',
      name: 'Colver',
      cp: true,
      drones: 4,
      set(S) {
        S.m.set = 1;
      },
      *run(S) {
        const G = S.G,
          K = S.k;
        G.left = num(S, NUM.colver.drones);
        S.fly();
        S.goal('Set fire to the fuel tanks');
        S.mark({ x: TOP[0], y: G.world.height(...TOP) + 5.5, z: TOP[1], label: 'Fuel tanks' }, () => K.nest.alive && { u: K.nest, label: '', side: 1, up: 1.4 }, () => K.east.alive && { u: K.east, label: '', side: 1, up: 1.4 });
        S.snd.music('tense');
        S.go(leave(S));
        S.say('ll.lookup');
        yield 1.8;
        S.say('ll.looking');
        S.say('ll.station');
        S.say('ll.nothing');
        S.go(sideTalk(S));
        yield () => K.lit;
        return 'brannen';
      },
    },
    {
      id: 'brannen',
      *run(S) {
        yield* fire(S);
        return 'tallet';
      },
    },
    {
      id: 'tallet',
      *run(S) {
        const G = S.G,
          n = (S.m.wrecks = Math.min(10, (S.m.down || 0) + wrecks(S))), // recorded up to ten, and there are not more than eight to hit
          y = G.world.height(74, 735);
        S.wait = true;
        S.say('ll.water');
        S.shot({ len: 24, min: 0.8, fov: 0.5, from: (t) => [-14 + t * 1.5, y + 6 + t * 0.9, 812 - t * 1.1], to: (t) => [70, y + 9 + t * 0.3, 734] });
        yield () => !S.view || S.said();
        yield 1.6;
        // far behind the smoke, where nobody but you looks. Nobody says a word about it
        const red = new RedLight(S);
        red.show([192, y + 15, 640], { dim: 0.45 });
        S.say('ll.numbers');
        S.say(['ll.wrecks.n' + n, 'll.cameback']);
        S.say('ll.missing.n' + (CAME - n));
        S.say('ll.yes', { gap: 1 });
        S.say('ll.eaten');
        S.say('ll.asleep', { gap: 0.9 });
        yield () => !S.view || S.said();
        red.hide();
        S.say('ll.fog', { gap: 1.2 });
        yield () => !S.view || S.said();
        S.over = true;
        yield 99;
      },
    },
  ],
  finish(S, D) {
    D.facts.missing = CAME - (S.m.wrecks || (S.m.down || 0) + wrecks(S));
    D.facts.krok = S.m.krok;
  },
  report(S) {
    const n = S.m.wrecks || 0;
    return {
      text: `Colver is burning. ${Word(CAME - n)} vehicles are still out there somewhere, and there is fog coming in.`,
      top: [
        [`${Word(n)} of ${word(CAME)} vehicles wrecked`],
        [S.m.fled ? `${Word(S.m.fled)} got away from Colver` : 'Nobody got away from Colver', S.m.fled],
        [S.m.krok ? 'Bram has a wounded hand' : 'Bram got home without a scratch', S.m.krok],
      ],
    };
  },
};
// While you try, they get ready to go. The tank is the last one out, and when it is over the hill it is too late.
function* leave(S) {
  const K = S.k,
    s = S.stage,
    N = NUM.colver,
    T = num(S, N.away),
    t0 = S.t,
    at = (t) => () => S.t - t0 > t;
  yield at(T * 0.36);
  S.say('ll.engines', { old: 4 });
  for (const v of Object.values(K.v)) v.off = false; // engines first, and the guns are manned when each of them drives
  for (const id of ['truck', 'ifv', 'load', 'tank']) {
    yield at(T * N.order[id]);
    const v = K.v[id];
    if (!v.alive || K.lit) continue;
    wake(v);
    const p = id === 'load' ? [[82, 716], [66, 703]] : id === 'truck' ? [[50, 722]] : [[54, v.z - 12]];
    for (let z = 700; z > 560; z -= 28) p.push([roadX(z), z]);
    const d = s.drive(v, [[v.x, v.z], [v.x + Math.sin(v.yaw + Math.PI) * -1, v.z - 4], ...p], { sp: 0, want: 10, acc: 2.4, loose: true, end: () => {
        if (!v.alive || S.failed) return;
        S.m.fled++;
        v.alive = false;
        v.quiet = v.old = true;
        v.o.visible = false;
        v.x = 5000;
      } });
    d.wary = id === 'tank' ? 0.35 : 1;
    if (id === 'tank') d.want = () => clamp((110 - d.at) / Math.max(0.6, T - (S.t - t0)), 3, 11);
    S.say(id === 'truck' ? 'll.out' : 'll.another', { old: 4 });
    if (id === 'tank') {
      S.mark({ u: v, label: 'Tank' }, { x: TOP[0], y: S.G.world.height(...TOP) + 5.5, z: TOP[1], label: 'Fuel tanks' });
      S.goal('Stop the tank, or burn the fuel');
      while (v.alive && !K.lit) {
        yield 0;
        if (d.at >= 108) return void S.fail('tank', { at: v, bang: null });
      }
      if (!K.lit) S.goal('Set fire to the fuel tanks');
    }
  }
}
function* sideTalk(S) {
  const K = S.k;
  yield S.said;
  yield 0.6;
  S.say('ll.net');
  S.say('ll.sign');
  yield S.said;
  yield 12;
  let n = 0;
  while (!K.lit) {
    yield 1;
    if (S.G.lost && S.G.lost !== S.said1) {
      S.said1 = S.G.lost;
      n++;
      if (!K.lit) S.aside(['ll.lost.1', 'll.lost.2', 'll.lost.3'][n % 3], 18);
    }
  }
}
