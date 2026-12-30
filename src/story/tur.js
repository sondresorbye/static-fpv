// 1. Last Light. Evening, three minutes. The script is in docs/campaign.md. What people say is in lines.js (ll.).
// The internal names (tur, jordet, tunet, KVELD) are older than the English text. Saved games use them.
import { THEM } from '../names.js';
import { EVENING } from './clipplan.js';
import { roadX } from '../world.js';
import { RUINS } from '../ruins.js';
import { clamp, Geo } from '../util.js';
import { word, Word } from './crew.js';
import { rr, R } from './stage.js';
import { JeepFront } from './closeup.js';
import { poles, fuelTank, drums, shed, waterTower, bags, boxes, hose, hulk } from './sets.js';
const KVELD = { top: [0.05, 0.1, 0.25], hor: [0.8, 0.4, 0.18], air: [0.42, 0.26, 0.17], sun: [1, 0.56, 0.27], sky: [0.66, 0.76, 1], i: 5.6, h: 0.72, fog: 0.00095, cov: 0, cum: 0.3, wisp: 1, cl: [0.3, 0.24], az: 3.72, el: 0.15, wind: 1.6, turb: 0.2, exp: 1.12, sat: 1.12 },
  LIGHT = { sun: KVELD.sun, i: KVELD.i, sky: KVELD.sky, h: KVELD.h, fog: KVELD.air, d: KVELD.fog, mist: 0, exp: KVELD.exp, murk: 1e9 },
  CAME = 18; // vehicles that came through in the night
// the track over the field, through the barn, round the house
const TRACK = [[-206, 1085.5], [-166, 1088], [-104, 1096], [-48, 1101], [2, 1104], [66, 1081], [103, 1065.3], [140, 1049.6], [166, 1038.4], [184, 1029], [203, 1031], [207, 1046]],
  AFTER = [[-139, 1024], [-137, 1056], [-119, 1083], [-82, 1097.5], [-40, 1101.5], [2, 1103.5], [66, 1081], [103, 1065.3], [140, 1049.6], [150, 1045]],
  HOUSE = [190, 1041],
  DOWN = [[132, 742], [190, 748], [262, 766], [322, 812], [349, 852], [351, 892], [322, 945], [276, 984], [238, 1003], [212, 1012], [196, 1019]], // from Colver, around the end of the trees, to the house from the east
  TOP = [100, 742];
// Every number that decides how hard it is, for Low, Normal and High. The times are the same each time it is flown.
const NUM = {
  fields: {
    life: [28, 22, 19.5], // seconds from the first shot until Bram's pickup blows up
    gap: [46, 11], // metres between the two cars, at the first shot and at the end
    hand: 0.72, // saved later than this part of its life: his hand is hurt
    drones: [5, 4, 4],
  },
  // Every time here is in seconds from the start of the part
  barn: {
    house: [74, 67, 55], // the first truck is at the house
    between: 32, // metres from the first truck to the second
    drones: [5, 4, 4],
  },
  hill: {
    top: [54, 43, 36], // the truck is at Colver
    weave: [1.5, 2.8, 3.4], // metres to each side, always in the same rhythm
    start: 85, // metres behind it
    fire: [1.8, 2.2, 2.6], // the men at the back fire for so long, then duck to load, always in the same rhythm
    load: [3.4, 2.8, 2.4],
    drones: [5, 4, 3],
  },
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
  S.guns = null;
  S.thru = -1;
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
    m.hold(new Geo().at(0, 0, 0).box(-0.2, 0, 0, 0.17, 0.46, 0.36, '#4f5a3a').box(0.2, 0, 0, 0.17, 0.46, 0.36, '#4f5a3a'));
    const lap = () => m.go(...b, 1.5, 'carry').wait(1.4).go(...a, 1.5, 'carry').wait(1).then(lap);
    lap();
    K.men.push(m);
  }
  // those who watch the slope
  for (const [x, z] of [[52, 757], [70, 766], [84, 763]]) {
    const a = s.man(x, z, { yaw: 0 });
    a.idle = (dt, dr) => (S.beat.id === 'kvern' && a.air(dt, dr, num(S, NUM.colver.watch))) || (a.m.pose = a.m.s = 'idle');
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
const rest = (v) => ((v.off = true), (v.was = v.d), (v.d = { ...v.d, range: 0 }));
const wake = (v) => ((v.off = false), v.was && (v.d = v.was));
// a net against drones, hung on poles. The first one that hits it goes off there and takes it down
function net(s, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
    x = (a[0] + b[0]) / 2,
    z = (a[1] + b[1]) / 2,
    y = s.h(x, z),
    yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]),
    H = 5.2,
    g = new Geo().at(0, 0, 0),
    p = new Geo().at(0, 0, 0);
  for (let i = 0; i <= 3; i++) p.cyl((i / 3 - 0.5) * L, H / 2, 0, 0.06, H, '#4b3b2c', 6);
  for (let i = 0.5; i < L / 0.55; i++) g.box(i * 0.55 - L / 2, H / 2, 0, 0.03, H, 0.03, '#8b8f78');
  for (let i = 0; i <= H / 0.55; i++) g.box(0, i * 0.55, Math.sin(i) * 0.04, L, 0.03, 0.03, '#8b8f78');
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
  G.fx.blast(71, y + 1, 744, 1.5, { metal: 1 });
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
  if (S.l) for (const l of S.l) if (near(l.v, 71, 742, 30)) gone(l.v);
  men(60, 735, 26);
  // those who can, run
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
  pulse: { veien: 'on', hill: 'on', kvern: 'on' }, // not in the fields: there is one jeep, and you are behind it
  name: 'Last Light',
  clips: EVENING,
  line: 'A pickup coming home over the fields, and somebody behind it.',
  brief: 'Evening, day eleven. Last night eighteen vehicles from ' + THEM + ' drove straight through our line, and nobody knows where they went. The mechanic is on his way home across the fields with the last drones in the back, and he is not alone.',
  base: { x: 246, z: 1112, yaw: 0 }, // far enough from the yard that the load is live there
  range: 110,
  hit: 0.62,
  grain: 0.75,
  empty: 'll.empty',
  was: { tunet: 'jordet', bakken: 'hill' },
  fails: {
    jeep: { text: "You failed to protect Bram's truck.", hint: 'Hit the jeep before it gets close to him.', say: 'll.again.jeep' },
    own: { text: "You hit Bram's truck.", hint: 'His has the green roof. Come in on the jeep from the side.', say: 'll.again.own' },
    house: { text: 'The trucks reached the house.', hint: 'Go through the barn at once, and hit the first truck.', say: 'll.again.house' },
    warned: { text: 'The truck got back to Colver.', hint: 'The men in the back all load at once. Close in then.', say: 'll.again.warned' },
    tank: { text: 'The tank got away from Colver.', hint: 'Nobody watches the north. Or open the net with one drone first.', say: 'll.again.tank' },
    empty: { text: 'You ran out of drones.', hint: 'Fly slower the last thirty meters.', say: 'll.empty' },
  },
  start: () => ({ krok: 0, harm: 0, barn: 0, fled: 0 }),
  build(S, id) {
    S.G.base = this.base;
    S.sky.start(KVELD, LIGHT);
    S.snd.ambience({ birds: 0.25, wind: 0.35, muffle: 0 });
    kvern(S);
    farm(S);
    S.l = null;
  },
  beats: [
    {
      id: 'jordet',
      name: 'the fields',
      cp: true,
      drones: 8,
      set(S) {
        const U = S.U,
          s = S.stage,
          G = S.G;
        // behind the two cars while they drive, then from the field north of the yard
        S.launch = () => {
          const p = S.pick;
          if (S.t < 0.1) return { x: -231, z: 1086, yaw: -Math.PI / 2, v: 17.5, h: 3.6 };
          if (S.pd.done) return { x: 96, z: 1068, yaw: -Math.PI / 2, v: 15, h: 4 };
          const x = Math.min(p.x, S.uaz.alive ? S.uaz.x : 1e9) - 52;
          return { x: Math.min(84, Math.max(-196, x)), z: 1090 - 0.0016 * Math.max(0, x) ** 2, yaw: -Math.PI / 2, v: 17.5, h: 4 };
        };
        pickup(S);
        const u = (S.uaz = U.vehicle('uaz', -139, 1024, 0));
        S.ud = s.drive(u, AFTER, { sp: 0, want: 0, acc: 9, flip: 1, bounce: 1.3 });
        const man = (S.gunner = s.man(-139, 1024, {}));
        man.ride(u, 0, 0.95, -0.7, 'idle');
        S.close = new JeepFront(S, u, man);
        S.poles = poles(s, [[-128, 1083], [-88, 1087], [-47, 1090.5], [-8, 1092], [34, 1082], [70, 1068]]);
      },
      *run(S) {
        const G = S.G,
          N = NUM.fields;
        G.left = num(S, N.drones);
        S.told = false;
        S.place('Last Light', 'Evening, day eleven. The fields by the farm.');
        S.go(shells(S));
        S.go(hesitate(S));
        S.go(barn(S), true);
        yield 0.35;
        if (!S.told) S.say('ll.picture'), S.say('ll.pickup'); // or the clip has it
        S.mark({ u: S.pick, label: 'Bram', own: true });
        yield 0.75;
        S.go(chase(S));
        S.go(pole(S));
        yield 2.4;
        if (S.uaz.alive) {
          S.say('ll.notus', { old: 4 });
          S.goal('Stop the jeep before it stops Bram');
          S.mark({ u: S.uaz, label: 'Jeep' }, { u: S.pick, label: '', own: true, side: 1 });
        }
        yield () => !S.uaz.alive;
        // saved. He drives home through the barn, and there is time to go with him
        const h = S.harm;
        S.m.krok = h.k > N.hand ? 1 : 0;
        S.pace = h.n > 2 ? 11.5 : 16;
        S.goal('Follow Bram home');
        S.mark({ u: S.pick, label: 'Bram', own: true });
        yield 0.8;
        S.say(S.m.krok ? ['ll.hand'] : 'll.goodday', { old: 4 });
        if (S.m.krok) S.say('ll.coffee', { old: 7 });
        S.m.harm = h.n;
        yield [S.said, 5];
        yield () => S.pick.x > 60;
        return 'veien';
      },
    },
    {
      id: 'veien',
      name: 'the barn',
      cp: true,
      drones: 3,
      set(S) {
        pickup(S, 262);
        S.harm.to(S.m.harm || 0);
        S.pace = 19;
      },
      *run(S) {
        const G = S.G,
          N = NUM.barn;
        S.pace = 19; // well ahead of the drone, so that nobody flies into him in the dark
        G.left = num(S, N.drones);
        lorries(S);
        guns(S);
        const [a, b] = S.l,
          B = G.world.ruins['Farm'],
          T = num(S, N.house),
          t0 = S.t;
        a.d.at = Math.max(N.between + 6, a.d.len - T * 9);
        b.d.at = a.d.at - N.between;
        a.d.want = () => clamp((a.d.len - a.d.at) / Math.max(0.5, T - (S.t - t0)), 4, 14);
        b.d.want = () => (a.v.alive ? clamp(a.d.sp + (a.d.at - b.d.at - N.between) * 0.5, 3, 14) : a.d.want());
        for (const l of S.l) l.d.move(0);
        S.launch = { x: 40, z: 1089, yaw: -1.2, v: 17, h: 4 };
        if (S.pd.at < 400) S.go(barn(S), true);
        S.goal('Through the barn');
        const yaw = B.yaw - Math.PI / 2, // the heading through it
          door = (id, u) => {
            const p = B.w(u, 1.9, 0);
            return { id, x: p[0], y: p[1], z: p[2], yaw, w: 3.8, h: 3.7, kind: 'door' };
          };
        S.gate = S.gaps ? S.gaps([door('in', -B.half), door('out', B.half)], { deny: { from: S.guns, half: 130 }, line: 'll.covered' }) : null;
        S.mark(
          () => (S.thru === G.sent ? null : { x: door('in', -B.half).x, y: door('in', -B.half).y, z: door('in', -B.half).z, label: 'Barn' }),
          () => near(S, S.l.filter((l) => l.v.alive).map((l) => l.v), 'Troop truck'),
        );
        S.snd.music('pulse');
        if (!S.gate) S.say('ll.covered', { now: 1 });
        S.say('ll.trucks');
        S.say('ll.atfarm');
        S.say('ll.why');
        S.go(through(S, B));
        while (a.v.alive && b.v.alive) {
          yield 0;
          const l = S.l.find((l) => l.v.alive && l.d.done);
          if (l) return void house(S, l);
        }
        const l = a.v.alive ? a : b;
        S.snd.music('tense');
        if (l === a) {
          // the wrong one: the first is still on its way
          S.goal('Stop the other truck');
          while (l.v.alive) {
            yield 0;
            if (l.d.done) return void house(S, l);
          }
          yield 2;
          return 'kvern';
        }
        turn(S, l);
        yield 0.9;
        S.say('ll.turning', { now: 1 });
        S.goal('');
        yield [S.said, 3];
        return l.v.alive ? 'hill' : 'kvern';
      },
    },
    {
      id: 'hill',
      name: 'the hill',
      cp: true,
      drones: 3,
      set(S) {
        S.pick = S.U.vehicle('pickup', 207, 1046, 0);
        S.pick.own = 1;
        S.pick.damage = () => false;
        lorries(S);
        const [a, b] = S.l;
        for (const m of a.men) (m.m.alive = false), (m.m.gone = true);
        a.v.alive = false;
        a.v.o.visible = false;
        a.v.quiet = a.v.old = true;
        a.v.x = 5000;
        a.v.driver = null;
        hulk(S.stage, 'truck', 222, 1009, -1.2, 0.7);
        b.d.at = b.d.len - 70;
        b.d.move(0);
        turn(S, b);
      },
      *run(S) {
        const G = S.G,
          l = S.l[1],
          N = NUM.hill,
          T = num(S, N.top),
          t0 = S.t;
        G.left = num(S, N.drones);
        for (const n of S.guns || []) rest(n); // nobody is coming that way any more
        S.go(reload(S, l));
        l.d.want = () => clamp((l.d.len - l.d.at) / Math.max(0.5, T - (S.t - t0)), 5, 21);
        const set = l.v.place;
        l.v.place = () => {
          const k = Math.sin((S.t - t0) * 1.7) * num(S, N.weave) * clamp((l.d.sp - 6) / 6, 0, 1);
          if (l.v.alive) (l.v.x += Math.cos(l.v.yaw) * k), (l.v.z -= Math.sin(l.v.yaw) * k);
          set();
        };
        S.launch = () => {
          // some way behind it, where it has just been
          const p = l.d.at > N.start + 10 ? l.d.c.getPointAt((l.d.at - N.start) / l.d.len) : { x: 200, z: 1006 };
          return { x: p.x, z: p.z, yaw: Math.atan2(p.x - l.v.x, p.z - l.v.z), v: 20, h: 6 };
        };
        S.goal('Stop it before it gets home');
        S.mark({ u: l.v, label: 'Troop truck' }, () => S.k.east.alive && l.v.z < 850 && { u: S.k.east, label: '', side: 1, up: 1.4 });
        S.snd.music('pulse');
        S.say('ll.behind');
        S.say('ll.fewer');
        S.go(outback(S, l));
        while (l.v.alive) {
          yield 0;
          if (l.home) return void S.fail('warned', { at: l.v, bang: null });
        }
        yield 1.6;
        return 'kvern';
      },
    },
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
        S.launch = { x: roadX(966) - 1, z: 966, yaw: -0.17, v: 19, h: 5 }; // through the opening in the trees, and up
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
          n = (S.m.wrecks = Math.min(10, wrecks(S))), // recorded up to ten, and there are not more than eight to hit
          y = G.world.height(74, 735);
        S.wait = true;
        S.say('ll.water');
        S.shot({ len: 24, min: 0.8, fov: 0.5, from: (t) => [-14 + t * 1.5, y + 6 + t * 0.9, 812 - t * 1.1], to: (t) => [70, y + 9 + t * 0.3, 734] });
        yield () => !S.view || S.said();
        yield 1.6;
        S.say('ll.numbers');
        S.say(['ll.wrecks.n' + n, 'll.counted']);
        S.say('ll.missing.n' + (CAME - n));
        S.say('ll.yes', { gap: 1 });
        S.say('ll.eaten');
        S.say('ll.asleep', { gap: 0.9 });
        S.say('ll.fog', { gap: 1.2 });
        yield () => !S.view || S.said();
        S.over = true;
        yield 99;
      },
    },
  ],
  finish(S, D) {
    D.facts.missing = CAME - (S.m.wrecks || wrecks(S));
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
const near = (S, l, label) => {
  const q = S.G.q.p,
    v = l.sort((a, b) => dist(a, q) - dist(b, q))[0];
  return v && { u: v, label };
};
// mortar rounds around the two cars, never close enough to take the drone
function* shells(S) {
  const G = S.G;
  yield 0.9;
  for (let i = 0; i < 7; i++) {
    const p = S.pick,
      side = i % 2 ? 1 : -1,
      x = p.x + rr(10, 26),
      z = p.z + side * rr(17, 27),
      q = G.q.p;
    if (Math.hypot(x - q[0], z - q[2]) > 32) G.fx.blast(x, G.world.height(x, z), z, rr(0.7, 1));
    yield rr(1.6, 2.6);
    if (S.pick.x > 60) return;
  }
}
// one line about the keys, for somebody who has not touched them
function* hesitate(S) {
  const G = S.G;
  yield 3.5;
  if (G.input.hasRadio) return;
  const K = G.input.keys || {};
  if (!Object.values(K).some(Boolean)) S.hint('<kbd>W</kbd> <kbd>S</kbd> up and down &nbsp; <kbd>↑</kbd> speed &nbsp; <kbd>A</kbd> <kbd>D</kbd> turn', 7);
}
// did you follow him through?
function* barn(S) {
  const b = S.G.world.ruins['Farm'],
    c = Math.cos(b.yaw),
    n = Math.sin(b.yaw);
  let far = false;
  while (true) {
    yield 0.05;
    const q = S.G.q;
    if (S.pd.done && S.pdT === undefined) S.pdT = S.t;
    if (S.pdT !== undefined && S.t - S.pdT > 6) return;
    if (q.dead) continue;
    const x = q.p[0] - b.x,
      z = q.p[2] - b.z,
      u = x * c - z * n,
      v = x * n + z * c;
    if (Math.abs(v) < 5 && q.p[1] < b.w(0, 4.6, 0)[1]) {
      if (u < 0 && u > -14) far = true;
      if (far && u > 14.5 && u < 24) {
        S.m.barn = 1;
        S.note('barn');
        S.aside('ll.door', 1);
        return;
      }
    } else if (Math.abs(u) > 20) far = false;
  }
}
// What the pickup looks like as it goes: glass, smoke, a burning tire. k: 0 untouched to 1 gone.
function harm(S, p) {
  const F = S.G.fx,
    s = S.stage,
    h = { k: 0, n: 0, sway: 0, want: 0, calm: false },
    marks = [
      // holes with bare metal round them, and glass that has gone white
      [[0.6, 1.44, -2.55], [-0.35, 1.22, -2.55], [0.1, 1.38, -2.55], [0.45, 1.66, -0.64], [-0.4, 1.7, -0.64], [0.05, 1.62, -0.64]],
      [[0.94, 1.1, -1.9], [-0.94, 0.95, -1.2], [0.94, 1.0, 1.4], [-0.72, 1.62, -0.66], [0.7, 1.5, -0.66], [-0.75, 1.3, -2.55]],
      [[-0.94, 1.0, 1.7], [0.94, 0.8, 0.5], [0.3, 1.1, -2.55], [-0.94, 1.15, -2.1], [-0.15, 1.05, -2.55]],
    ];
  h.to = (n) => {
    while (h.n < n) {
      const g = new Geo().at(0, 0, 0);
      for (const [x, y, z] of marks[h.n]) {
        const w = Math.abs(x) > 0.9 ? 0.02 : 0.08,
          d = Math.abs(x) > 0.9 ? 0.08 : 0.02;
        g.box(x, y, z, w, 0.07, d, '#8f8c80').box(x, y, z, w + 0.012 - (w > 0.05 ? 0.035 : 0), 0.045, d + 0.012 - (d > 0.05 ? 0.035 : 0), '#0d0d0c');
      }
      if (!h.n) g.box(0, 1.6, -0.69, 1.3, 0.4, 0.02, '#c9d2d0'); // the window behind his head
      s.mesh(g, [0, 0, 0], { to: p.o });
      h.n++;
      const a = Math.sin(p.yaw),
        b = Math.cos(p.yaw);
      for (let i = 0; i < 26; i++) F.emit(p.x - a * 0.7, p.y + 1.7, p.z - b * 0.7, rr(-3, 3) + a * 8, rr(0.5, 4), rr(-3, 3) + b * 8, 0.07, 0.03, rr(0.4, 0.9), [2.2, 2.3, 2.2], [0.8, 0.8, 0.8], 1, { g: 9, drag: 0.8, wind: 0 });
      S.snd.clank(p.x, p.y + 1, p.z, 1.3);
    }
  };
  let e = 0;
  s.moves.push((dt) => {
    if (!p.alive) return true;
    h.sway += ((h.n > 2 ? 0.7 : h.n > 1 ? 0.22 : 0) * clamp(S.pd.sp / 8, 0, 1) - h.sway) * Math.min(1, dt * 1.5);
    e += dt;
    if (h.n < 2 || e < 0.045) return false;
    e = 0;
    const a = Math.sin(p.yaw),
      b = Math.cos(p.yaw),
      at = (x, y, z) => [p.x + b * x + a * z, p.y + y, p.z - a * x + b * z],
      k = h.calm ? 0.5 : 1; // he is home, and somebody has thrown sand on it
    // out of the hood, and it blows back over the bed. In front of a camera there it keeps to one side
    const c = at(S.failed ? 0.9 : rr(-0.5, 0.5), 1.35, 2.2);
    F.emit(...c, a * 3 + (S.failed ? b * 2.5 : 0), rr(1.2, 2.4), b * 3 - (S.failed ? a * 2.5 : 0), 0.35, rr(1.6, 2.8) * k, rr(1.2, 2.6), [0.16, 0.15, 0.14], [0.3, 0.29, 0.28], (S.failed ? 0.22 : 0.5) * k, { drag: 0.9, wind: 0.8 });
    if (h.n > 2 && !h.calm) {
      const w = at(-0.95, 0.45, -1.55);
      F.emit(...w, a * 3, rr(1, 2.6), b * 3, 0.3, rr(0.5, 0.95), rr(0.18, 0.4), [6, 2.6, 0.6], [1.6, 0.35, 0.05], 0.9, { add: 0.9, drag: 1 });
      if (R() < 0.7) F.emit(...w, a * 2 - b * 0.6, rr(1.4, 2.8), b * 2 + a * 0.6, 0.4, rr(1.4, 2.6), rr(1.4, 2.6), [0.03, 0.028, 0.025], [0.1, 0.095, 0.09], 0.7, { drag: 0.8, wind: 0.8, g: -0.4 });
    }
    return false;
  });
  return h;
}
// The jeep comes closer and its gunner takes the pickup apart. The clock is the same every time.
function* chase(S) {
  const N = NUM.fields,
    life = num(S, N.life),
    p = S.pick,
    u = S.uaz,
    h = S.harm,
    from = 58, // where on the track he is at the first shot, and at the last
    to = 338,
    mean = (to - from) / life;
  let t = -2.3, // seconds before the first shot
    last = S.t;
  S.ud.want = () => {
    if (p.x < u.x) return 9;
    if (S.failed) return clamp(S.pd.sp + (Math.hypot(p.x - u.x, p.z - u.z) - 6.6) * 1.6, 5, 25); // the last meters, right up to the camera
    const g = N.gap[0] + (N.gap[1] - N.gap[0]) * clamp(h.k * 1.15, 0, 1) ** 0.75;
    return clamp(S.pd.sp + (Math.hypot(p.x - u.x, p.z - u.z) - g) * 0.7, 5, 25);
  };
  S.go(shootAt(S), true);
  while (u.alive) {
    yield 0;
    t += S.t - last;
    last = S.t;
    if (t < 0) continue;
    h.k = clamp(t / life, 0, 1);
    // he slows down as it comes apart, and is always at the same place at the same time
    S.pace = clamp(((to - S.pd.at) / Math.max(0.6, life - t)) * (1.24 - 0.34 * h.k), 5, 19);
    if (h.k > 0.26 && h.n < 1) h.to(1), S.say('ll.glass', { old: 3 });
    if (h.k > 0.52 && h.n < 2) h.to(2), S.say('ll.smoking', { old: 3 });
    if (h.k > N.hand && h.n < 3) h.to(3), S.say('ll.tire', { old: 3, now: 1 });
    if (t >= life) return void lost(S);
  }
}
// It goes. The picture is from the camera on the bed, and it does not live through it.
function lost(S) {
  const p = S.pick,
    u = S.uaz,
    G = S.G;
  S.pace = 10.5;
  S.pd.du = -1e9; // no dust between the camera and the jeep
  S.fail('jeep', {
    at: p,
    live() {
      // his headlights, and what the bed throws up
      const a = Math.sin(u.yaw),
        b = Math.cos(u.yaw);
      for (const e of [-0.68, 0.68]) {
        const l = [u.x + a * 2.06 + b * e, u.y + 1.04, u.z + b * 2.06 - a * e];
        S.sky.glow.add(...l, 0.2, [3.4, 2.9, 2.1], 0.4);
        S.sky.glow.add(...l, 0.7, [0.16, 0.13, 0.08], 0.3);
      }
      if (R() < 0.25) G.fx.emit(p.x - Math.sin(p.yaw) * 2.4 + rr(-0.8, 0.8), p.y + 1.2, p.z - Math.cos(p.yaw) * 2.4 + rr(-0.8, 0.8), rr(-1, 1), rr(1, 3), rr(-1, 1), 0.05, 0.05, rr(0.3, 0.7), [0.2, 0.16, 0.1], [0.2, 0.16, 0.1], 1, { g: 9, wind: 0 });
    },
    cam: { on: p, offset: [0.12, 2.25, -0.5], look: () => (S.uaz.alive ? [S.uaz.x, S.uaz.y + 1.35, S.uaz.z] : [p.x - Math.sin(p.yaw) * 12, p.y + 0.6, p.z - Math.cos(p.yaw) * 12]), shake: 0.06, fov: 0.62 },
  });
}
// the man in the hatch fires at the pickup in front of him
function* shootAt(S) {
  const g = S.gunner,
    m = g.m,
    s = S.stage;
  let n = 0,
    turn = S.t + 5.5; // he has eyes only for the pickup at first. Then he notices who is behind him
  yield 2.3;
  while (g.alive && S.uaz.alive && S.pick.alive) {
    const p = S.pick,
      lens = S.failed, // then he fires right into the camera
      w = lens ? 0.55 : 1.3,
      q = S.G.q;
    if (g.on && !lens && S.t > turn && !q.dead && S.G.flown > 2 && Math.hypot(q.p[0] - m.x, q.p[2] - m.z) < 80) {
      // seat() lets him fire at the drone while he stands like this
      g.on.pose = 'aim';
      g.on.reach = 85;
      yield [() => S.failed, 2.4];
      turn = S.t + 2.1;
      continue;
    }
    if (g.on) {
      g.on.pose = 'kneel';
      g.on.yaw = Math.atan2(p.x - m.x, p.z - m.z) - S.uaz.yaw;
      m.tgt = { x: p.x, y: p.y, z: p.z };
      m.burst++;
      const y = p.y + (lens ? 2.1 : 1.1),
        c = S.close.g.visible ? S.close.fire() : null;
      if (c) s.shot(...c, p.x + rr(-w, w), y + rr(-w, w) * 0.6, p.z + rr(-w, w), 0), s.flash(...c, 0.24);
      else s.shot(m.x, m.y + 1.5, m.z, p.x + rr(-w, w), y + rr(-w, w) * 0.6, p.z + rr(-w, w), 0);
      if (!c) s.flash(m.x + Math.sin(g.on.yaw + S.uaz.yaw), m.y + 1.5, m.z + Math.cos(g.on.yaw + S.uaz.yaw), lens ? 0.55 : 0.3);
      if (R() < (lens ? 0.5 : 0.12 + 0.3 * S.harm.k)) {
        const a = Math.sin(p.yaw),
          b = Math.cos(p.yaw),
          x = rr(-0.8, 0.8);
        S.G.threats.fx.sparks(p.x - a * 2.6 + b * x, p.y + rr(0.8, 1.5), p.z - b * 2.6 - a * x, lens ? 9 : 4);
      }
    }
    yield ++n % (lens ? 9 : 5) ? (lens ? 0.075 : 0.1) : lens ? 0.16 : rr(0.35, 0.8);
  }
}
// the pole comes down between him and you
function* pole(S) {
  const G = S.G,
    px = -47;
  yield () => (S.uaz.alive ? S.uaz.x : S.pick.x) > px - 5;
  G.fx.blast(px + 1, G.world.height(px, 1086), 1086, 0.34);
  S.poles[2].fall(0.12, {
    from: 0.2,
    h: 5.2,
    snap: 0.5,
    onsnap: (p) => {
      S.snd.snap(...p);
      G.threats.fx.sparks(...p, 26);
      S.note('snap');
    },
    onland: (p) => {
      G.threats.fx.sparks(...p, 14);
      S.snd.clank(...p);
    },
  });
  yield 1.4;
  S.say('ll.power', { old: 3 });
}
// he is home: he carries what he can into the cellar
function* home(S) {
  const s = S.stage,
    k = s.man(204.5, 1044, { own: 1, yaw: -1.2 });
  S.krok = k;
  const box = () => new Geo().at(0, 0, 0).box(0, 0, 0, 0.62, 0.34, 0.46, '#5f5b3b').box(0, 0.18, 0, 0.64, 0.03, 0.48, '#4a5136');
  k.hold(box()).go(192, 1038.5, 3.2, 'carry').put().go(204.5, 1044, 4).then(() => k.hold(box())).go(192, 1039, 3.4, 'carry').put().wait(0.4, 'call').go(189.2, 1043, 3).gone();
  yield 0;
}
// two lorries down the road, five men on each
function lorries(S) {
  const s = S.stage;
  if (S.l) return;
  S.l = [0, 1].map((i) => {
    const v = S.U.vehicle('lorry', DOWN[0][0], DOWN[0][1], 0),
      d = s.drive(v, DOWN, { sp: 11, want: 11, acc: 2.6, flip: i ? 1 : -1, bounce: 1.1 });
    d.at = 34 - i * 30;
    d.move(0);
    v.y = undefined;
    v.place();
    const l = { v, d, i, men: [] };
    for (let k = 0; k < 5; k++) {
      const a = s.man(v.x, v.z, {});
      a.ride(v, k === 4 ? 0 : k % 2 ? 0.62 : -0.62, 1.24, k === 4 ? 0.3 : -0.4 - ((k / 2) | 0) * 1.6, k === 4 ? 'aim' : 'sit', k === 4 ? 0 : k % 2 ? -1.57 : 1.57);
      l.men.push(a);
    }
    return l;
  });
}
// Bram's pickup, somewhere on the track
function pickup(S, at = 0) {
  const s = S.stage,
    p = (S.pick = S.U.vehicle('pickup', -206, 1085.5, 1.5));
  p.own = 1;
  // a graze is nothing. A drone right in the back of it is the end of it
  p.damage = (n) => {
    if (n > 30) S.fail('own', { at: p });
    else S.aside('ll.wasme', 12);
    return false;
  };
  S.harm = harm(S, p);
  S.pace = 16.5;
  S.pd = s.drive(p, TRACK, { sp: 16.5, want: () => S.pace, acc: 5, bounce: 1.25, end: () => ((S.harm.calm = true), S.go(home(S), true)) });
  S.pd.at = at;
  const set = p.place;
  p.place = () => {
    // a tire that burns pulls him to the side, but not into the barn door
    const k = S.harm.sway * (p.x > 100 ? 0 : 1),
      a = Math.sin(S.t * 2.1) * k;
    p.x += Math.cos(p.yaw) * a * 1.3;
    p.z -= Math.sin(p.yaw) * a * 1.3;
    p.yaw += Math.cos(S.t * 2.1) * k * 0.2;
    set();
  };
  S.pd.move(0);
}
// The two machine guns that cover the field on both sides of the barn. The yard behind it is out of their sight
function guns(S) {
  if (S.guns) return;
  S.guns = [[122, 946, -0.15], [112, 1122, 2.3]].map(([x, z, yaw]) => {
    const n = S.U.vehicle('nest', x, z, yaw);
    n.d = { ...n.d, range: 150, arc: 0.95 };
    n.crew = S.U.man(x, z - 0.6 * Math.cos(yaw), { nest: n });
    return n;
  });
}
// the goal changes when this drone is through
function* through(S, B) {
  while (true) {
    yield 0;
    const q = S.G.q;
    if (q.dead || S.thru === S.G.sent) {
      if (S.thru !== S.G.sent) S.goal('Through the barn');
      continue;
    }
    const x = q.p[0] - B.x,
      z = q.p[2] - B.z;
    if (x * Math.cos(B.yaw) - z * Math.sin(B.yaw) > B.half) {
      S.thru = S.G.sent;
      S.goal('Stop the first truck before the house');
    }
  }
}
// they jump off at the house, and the camera there goes
function house(S, l) {
  const [x, z] = HOUSE,
    W = S.G.world;
  for (const a of l.men) if (a.alive) a.off().go(x + rr(-3, 1), z - 4 + rr(-2, 2), 4.6);
  S.fail('house', {
    at: [x, W.height(x, z), z],
    hit: 2.3,
    cam: { on: [x + 1, W.height(x, z), z - 7.5], offset: [0, 3.1, 0], look: () => [l.v.x, l.v.y + 1.2, l.v.z], shake: 0.01, fov: 0.72 },
    bang: () => S.stage.fireball(x, W.height(x, z) + 1.6, z - 8, 1.3),
  });
}
// They load at the same time, down behind the tailgate. That is when to close in.
function* reload(S, l) {
  const N = NUM.hill,
    all = (pose) => l.men.forEach((a, i) => i > 1 && a.on && (a.on.pose = pose));
  while (l.v.alive) {
    all('kneel');
    yield num(S, N.load);
    all('aim');
    yield num(S, N.fire);
  }
}
function* outback(S, l) {
  yield () => !l.v.alive || (!S.G.q.dead && dist(l.v, S.G.q.p) < 70 && S.G.flown > 1);
  if (l.v.alive) S.say('ll.outback', { old: 3 });
}
// a wide turn over the field, back on the road, and home as fast as it goes
function turn(S, l) {
  const v = l.v,
    d = l.d,
    a = Math.sin(v.yaw),
    b = Math.cos(v.yaw),
    q = [v.x, v.z];
  l.turned = true;
  // round to the side of the open field, and back the way it came
  const p = [[q[0] + a * 8 - b * 3, q[1] + b * 8 + a * 3], [q[0] + a * 11 - b * 13, q[1] + b * 11 + a * 13], [q[0] - b * 20, q[1] + a * 20], [q[0] - a * 16 - b * 14, q[1] - b * 16 + a * 14]],
    i = DOWN.findIndex((k) => (k[0] - q[0]) * a + (k[1] - q[1]) * b > -34);
  for (let k = Math.max(0, i - 1); k >= 0; k--) p.push(DOWN[k]);
  d.route(p);
  d.want = 11;
  d.acc = 4.5;
  d.end = () => {
    l.home = true;
    v.off = true;
  };
  l.men.forEach((a, i) => {
    if (!a.alive || !a.on || i > 3) return;
    if (i > 1) Object.assign(a.on, { pose: 'aim', yaw: Math.PI, reach: 105, x: a.on.x * 0.8 }); // two of them stand up at the back
  });
}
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
