// 1. Første tur. Evening, three minutes. The script is in docs/kampanje.md.
import { roadX } from '../world.js';
import { RUINS } from '../ruins.js';
import { clamp, Geo } from '../util.js';
import { word, Word } from './crew.js';
import { rr, R } from './stage.js';
import { poles, fuelTank, drums, shed, waterTower, bags, boxes, hose, hulk } from './sets.js';
const KVELD = { top: [0.05, 0.1, 0.25], hor: [0.8, 0.4, 0.18], air: [0.42, 0.26, 0.17], sun: [1, 0.56, 0.27], sky: [0.66, 0.76, 1], i: 5.6, h: 0.72, fog: 0.00095, cov: 0, cum: 0.3, wisp: 1, cl: [0.3, 0.24], az: 3.72, el: 0.15, wind: 1.6, turb: 0.2, exp: 1.12, sat: 1.12 },
  LIGHT = { sun: KVELD.sun, i: KVELD.i, sky: KVELD.sky, h: KVELD.h, fog: KVELD.air, d: KVELD.fog, mist: 0, exp: KVELD.exp, murk: 1e9 },
  CAME = 18; // vehicles that came through in the night
// the track over the field, through the barn, round the house
const TRACK = [[-206, 1085.5], [-166, 1088], [-104, 1096], [-48, 1101], [2, 1104], [66, 1081], [103, 1065.3], [140, 1049.6], [166, 1038.4], [184, 1029], [203, 1031], [207, 1046]],
  AROUND = [[-139, 1024], [-137, 1056], [-119, 1083], [-82, 1097.5], [-40, 1101.5], [2, 1103], [58, 1080], [92, 1050], [118, 1021], [152, 1005], [180, 1008], [196, 1019]],
  HOUSE = [190, 1041],
  DOWN = [...[765, 790, 815, 840, 865, 890, 915, 940, 965, 985].map((z) => [roadX(z), z]), [10, 1006], [52, 1030], [100, 1056], [138, 1071]],
  TOP = [100, 742];
const dist = (a, b) => Math.hypot(a.x - (b.x ?? b[0]), a.z - (b.z ?? b[2]));

function farm(S) {
  const s = S.stage;
  // things that make it a place where somebody lives and works
  const g = boxes(s, [[199, 1040, 0.2, 1.1, 0.5, 0.8, '#5f5b3b'], [199.3, 1040.2, 0.4, 1, 0.45, 0.7, '#6e6140', 0.5], [201, 1038.6, -0.3, 0.9, 0.5, 0.9, '#5f5b3b']]);
  s.mesh(g);
}
// Kvern: the petrol station on the hill, in use again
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
  K.tanks = [-4.4, 0, 4.4].map((d, i) => fuelTank(s, 100 + d, 742 + (i % 2) * 0.5, 0.06 * (i - 1), { col: ['#b9b6a8', '#c2bca9', '#a9a79b'][i], hit: start('tank' + i) }));
  K.shed = shed(s, 100, 742, 0, 14.5, 9.5, 4.6);
  s.prop({ x: 71, y: W.height(71, 742) + 1, z: 742, r: 5, need: 0.6, hit: start('pump') });
  K.drums = [drums(s, 91, 731, 9, { hit: start('drums') }), drums(s, 63.5, 722.5, 6, { hit: () => K.drums[1].go() }), drums(s, 109.5, 750, 6, { hit: start('drums') })];
  K.tower = waterTower(s, 58, 714);
  const veh = (id, type, x, z, yaw) => ((K.v[id] = U.vehicle(type, x, z, yaw)), (K.v[id].off = true), K.v[id]);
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
    a.idle = (dt, dr) => (S.beat.id === 'kvern' && a.air(dt, dr, 78)) || (a.m.pose = a.m.s = 'idle');
    K.men.push(a);
  }
  // the machine gun by the sign. It sees the road and the west side, nothing behind the building
  const n = U.vehicle('nest', 57, 763, -0.5);
  n.d = { ...n.d, range: 135, arc: 0.95 };
  n.crew = U.man(57, 762.4, { nest: n });
  K.nest = n;
  bags(s, 98, 757, 107, 756, 3);
  hulk(s, 'truck', roadX(835) - 7, 835, 0.5, 0.5);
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
  name: 'Første tur',
  line: 'En pickup over jordet, og noen som følger etter.',
  brief: 'Kveld, dag elleve. I natt kjørte atten vogner gjennom linja vår. Ingen vet hvor de er blitt av. Mekanikeren er på vei hjem over jordene med de siste dronene på planet, og han er ikke alene.',
  base: { x: 246, z: 1112, yaw: 0 }, // far enough from the yard that the load is live there
  range: 110,
  hit: 0.62,
  grain: 0.75,
  empty: ['krok', 'Planet er tomt. Gi meg et øyeblikk, jeg har flere i låven.'],
  start: () => ({ krok: 0, barn: 0, fled: 0 }),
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
      name: 'jordet',
      cp: true,
      drones: 8,
      set(S) {
        const U = S.U,
          s = S.stage,
          G = S.G;
        // behind the pickup while it drives, then from the field north of the yard
        S.launch = () => {
          const p = S.pick;
          if (S.t < 0.1) return { x: -231, z: 1086, yaw: -Math.PI / 2, v: 17.5, h: 3.6 };
          return { x: Math.min(96, Math.max(-150, p.x - 48)), z: p.x > 100 ? 1068 : p.z - 1, yaw: -Math.PI / 2, v: 17.5, h: 4 };
        };
        // his pickup. It does not break: he only gets angry
        const p = (S.pick = U.vehicle('pickup', -206, 1085.5, 1.5));
        p.own = 1;
        p.damage = () => (S.aside('krok', 'Det der var meg.', 12), false);
        const lead = (d) => {
          const q = G.q.dead ? null : G.q.p,
            gap = q ? p.x - q[0] : 45;
          return d.at < 20 ? 17 : clamp(16.5 + (25 - gap) * 0.5, S.pd.at > 250 ? 13 : 9.5, 21.5);
        };
        S.pd = s.drive(p, TRACK, { sp: 16.5, want: lead, acc: 5, bounce: 1.25, end: () => S.go(home(S), true) });
        const u = (S.uaz = U.vehicle('uaz', -139, 1024, 0));
        S.ud = s.drive(u, AROUND, { sp: 0, want: 0, acc: 9, flip: R() < 0.5 ? 1 : -1, bounce: 1.3 });
        const man = (S.gunner = s.man(-139, 1024, {}));
        man.ride(u, 0, 0.95, -0.7, 'idle');
        S.poles = poles(s, [[-128, 1083], [-88, 1087], [-47, 1090.5], [-8, 1092], [34, 1082], [70, 1068]]);
      },
      *run(S) {
        const G = S.G,
          s = S.stage,
          W = G.world,
          U = S.U;
        S.place('Første tur', 'Kveld, dag elleve. Jordene ved Gården.');
        S.go(shells(S));
        S.go(hesitate(S));
        S.go(barn(S), true);
        yield 0.35;
        S.say('orre', 'Terne, bildet er inne. Den er din.');
        S.say('krok', 'Det er meg i pickupen. Heng på.');
        S.mark({ u: S.pick, label: 'Krok', own: true });
        yield 0.75;
        S.ud.want = (d) => {
          // keeps close behind him until the barn
          const g = S.pd.at - 62 - (d.at - 62);
          return S.pd.done ? 14 : clamp(S.pd.sp + (g - 0) * 0.35, 7, 24);
        };
        yield 1.7;
        const gun = S.go(shootAt(S), true);
        yield 0.9;
        if (S.uaz.alive) S.say('krok', 'Og han bak meg er ikke med oss.', { old: 4 });
        S.mark({ u: S.uaz, label: 'Terrengbil' }, { u: S.pick, label: '', own: true, side: 1 });
        // the pole comes down between him and you
        const px = -47;
        yield () => (S.uaz.alive ? S.uaz.x : S.pick.x) > px - 5;
        const P = S.poles[2];
        G.fx.blast(px + 1, W.height(px, 1086), 1086, 0.34);
        P.fall(0.12, {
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
        S.say('krok', 'Der røk strømmen.', { old: 3 });
        yield () => S.pick.x > 60;
        S.say('krok', 'Låven er åpen i begge ender. Hold deg i midten.', { old: 3 });
        yield () => S.pick.x > 150;
        S.stop(gun);
        return 'tunet';
      },
    },
    {
      id: 'tunet',
      name: 'tunet',
      cp: true,
      drones: 8,
      set(S) {
        const U = S.U,
          s = S.stage;
        S.pick = U.vehicle('pickup', 207, 1046, 0);
        S.pick.own = 1;
        S.pick.damage = () => false;
        S.pd = { done: true, at: 999, sp: 0 };
        S.uaz = U.vehicle('uaz', 118, 1021, 0);
        S.ud = s.drive(S.uaz, AROUND.slice(8), { sp: 12, want: 13, acc: 5, flip: 1, bounce: 1.3 });
        S.gunner = s.man(118, 1021, {}).ride(S.uaz, 0, 0.95, -0.7, 'kneel');
        S.go(home(S), true);
      },
      *run(S) {
        S.launch = { x: 112, z: 1002, yaw: -1.82, v: 17, h: 5 };
        const gun = S.go(shootAt(S), true);
        S.mark({ u: S.uaz, label: 'Terrengbil' }, { u: S.pick, label: '', own: true, side: 1 });
        // the lorries leave the hill while there is still something to do here
        lorries(S);
        if (S.uaz.alive) {
          S.say('orre', 'Han går rundt på nordsiden. Ta ham på tunet.', { old: 3 });
          yield [() => !S.uaz.alive, 16];
          if (S.uaz.alive) {
            S.m.krok = 1;
            S.say('krok', 'De har truffet bilen. Og hånda mi.');
            yield [() => !S.uaz.alive, 25];
          }
        }
        if (!S.uaz.alive) {
          yield 0.5;
          if (S.m.krok) S.say('krok', 'Takk. Den venstre bruker jeg mest til å holde kaffe.');
          else S.say('krok', 'Åtte droner på planet, og ingen bak meg. Bra dag så langt.');
        }
        S.stop(gun);
        return 'veien';
      },
    },
    {
      id: 'veien',
      name: 'veien',
      cp: true,
      drones: 8,
      set(S) {
        S.pick = S.U.vehicle('pickup', 207, 1046, 0);
        S.pick.own = 1;
        S.pick.damage = () => false;
        lorries(S);
        for (const l of S.l) (l.d.at = 55 - l.i * 26), l.d.move(0);
      },
      *run(S) {
        const G = S.G,
          [a, b] = S.l;
        S.launch = () => {
          const l = S.l.find((l) => l.v.alive && l.turned);
          if (!l) return { x: 116, z: 1043, yaw: 1.2, v: 17, h: 6 };
          const z = clamp(l.v.z + 62, 830, 1010);
          return { x: roadX(z) - 4, z, yaw: Math.atan2(roadX(z) - 4 - l.v.x, z - l.v.z), v: 20, h: 6 };
        };
        S.goal('Stans lastebilene');
        S.mark(
          () => near(S, S.l.filter((l) => l.v.alive).map((l) => l.v), 'Lastebil med folk'),
          { u: S.uaz, label: 'Terrengbil', side: 1 },
        );
        S.snd.music('pulse');
        yield S.said;
        S.say('orre', 'To lastebiler på vei ned fra høyden. Folk på planet. De skal til gården.');
        S.say('krok', 'Jeg er på gården.');
        S.say('orre', 'Det er derfor jeg sier det.');
        for (const l of S.l) S.go(arrive(S, l), true);
        yield () => !a.v.alive || !b.v.alive || S.k.lit;
        if (S.k.lit) return 'brannen';
        const l = a.v.alive ? a : b;
        if (l.v.alive && !l.in) {
          turn(S, l);
          yield 0.9;
          S.say('orre', 'Den andre snur. Ikke la den komme hjem.', { now: 1 });
          S.goal('Følg den opp bakken');
          S.say('eik', 'Orre, det er Eik i graven. Stemmer det at det er folk bak oss?');
          S.say('orre', 'Ja. Færre om litt.');
          yield S.said;
          yield [() => !l.v.alive || (!G.q.dead && dist(l.v, G.q.p) < 70 && G.flown > 1), 14];
          if (l.v.alive) S.say('krok', 'De skyter bakover. Vær urolig.', { old: 3 });
        }
        // up the hill after it, until it stops for good or is home
        yield [() => !l.v.alive || l.home || S.k.lit, 60];
        if (S.k.lit) return 'brannen';
        if (l.v.alive && !l.home) yield [() => !l.v.alive, 40];
        return 'kvern';
      },
    },
    {
      id: 'kvern',
      name: 'Kvern',
      cp: true,
      drones: 8,
      set(S) {
        S.m.set = 1;
      },
      *run(S) {
        const G = S.G,
          K = S.k;
        S.launch = { x: roadX(966) - 1, z: 966, yaw: -0.17, v: 19, h: 5 }; // through the opening in the trees, and up
        S.goal('');
        S.marks = [];
        S.snd.music('tense');
        yield S.said;
        S.say('orre', 'Se opp nå. På toppen.');
        yield 1.8;
        S.say('hald', 'Hva er det jeg ser på?');
        S.say('orre', 'Bensinstasjonen på Kvern. De fyller fra våre egne tanker.');
        S.say('hald', 'Da skal det ikke være mer å fylle.');
        S.mark({ x: TOP[0], y: G.world.height(...TOP) + 5.5, z: TOP[1], label: 'Tankene' }, () => K.nest.alive && { u: K.nest, label: '', side: 1, up: 1.4 });
        S.goal('Tenn på tankene');
        S.go(leave(S));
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
          n = (S.m.wrecks = wrecks(S)),
          y = G.world.height(74, 735);
        S.wait = true;
        S.say('krok', 'Der kom vannet.');
        S.shot({ len: 24, min: 0.8, fov: 0.5, from: (t) => [-14 + t * 1.5, y + 6 + t * 0.9, 812 - t * 1.1], to: (t) => [70, y + 9 + t * 0.3, 734] });
        yield () => !S.view || S.said();
        yield 1.6;
        S.say('hald', 'Orre. Tall.');
        S.say('orre', `${Word(n)} vrak. Jeg telte ${word(CAME)} som kjørte inn i natt.`);
        S.say('hald', `Så det mangler ${word(CAME - n)}.`);
        S.say('orre', 'Ja.', { gap: 1 });
        S.say('krok', 'Eik. Har Lo spist?');
        S.say('eik', 'Han sover, Krok.', { gap: 0.9 });
        S.say('eik', 'Det begynner å bli tåke her nede.', { gap: 1.2 });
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
      text: `Kvern brenner. ${Word(CAME - n)} vogner er fremdeles et sted der ute, og det blir tåke.`,
      top: [
        [`${Word(n)} av ${word(CAME)} vogner er vrak`],
        [S.m.fled ? `${Word(S.m.fled)} rakk å kjøre fra Kvern` : 'Ingen slapp unna fra Kvern', S.m.fled],
        [S.m.krok ? 'Krok er skadet i hånda' : 'Krok kom hjem uten en skramme', S.m.krok],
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
  if (!Object.values(K).some(Boolean)) S.hint('<kbd>W</kbd> <kbd>S</kbd> opp og ned &nbsp; <kbd>↑</kbd> fart &nbsp; <kbd>A</kbd> <kbd>D</kbd> sving', 7);
}
// did you follow him through?
function* barn(S) {
  const b = S.G.world.ruins['Gården'],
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
        S.aside('krok', 'Pent. Den døra har jeg bulket to ganger.', 1);
        return;
      }
    } else if (Math.abs(u) > 20) far = false;
  }
}
// the man in the hatch fires at the pickup in front of him, and at you if you come close
function* shootAt(S) {
  const g = S.gunner,
    m = g.m,
    s = S.stage;
  g.on && (g.on.pose = 'aim');
  let n = 0;
  while (g.alive && S.uaz.alive) {
    const p = S.pick;
    if (g.on) {
      g.on.pose = 'kneel';
      g.on.yaw = Math.atan2(p.x - m.x, p.z - m.z) - S.uaz.yaw;
      m.tgt = { x: p.x, y: p.y, z: p.z };
      if (S.ud.done) {
        // out of the car, and on foot after him
        g.off(1).then(() => (g.idle = (dt, dr) => g.air(dt, dr, 60) || g.fire(p, dt, 0, 1.4) || (m.pose = m.s = 'kneel')));
      }
      m.burst++;
      s.shot(m.x, m.y + 1.5, m.z, p.x + rr(-1.6, 1.6), p.y + rr(0.3, 2.4), p.z + rr(-1.6, 1.6), 0);
      s.flash(m.x + Math.sin(m.yaw), m.y + 1.5, m.z + Math.cos(m.yaw), 0.3);
    }
    yield ++n % 5 ? 0.1 : rr(0.35, 0.8);
  }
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
      d = s.drive(v, DOWN, { sp: 11, want: (d) => (!/jordet|tunet/.test(S.beat.id) || d.at < 95 - i * 26 ? 12.5 : 0), acc: 2.6, flip: i ? 1 : -1, bounce: 1.1 });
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
// it got there: they jump off and go for the house
function* arrive(S, l) {
  yield () => l.d.done || !l.v.alive || l.turned;
  if (!l.v.alive || l.turned) return;
  l.in = true;
  if (S.siege) return;
  S.siege = true;
  S.say('krok', 'De er på tunet. Jeg er i kjelleren. Den har bare én dør.', { now: 1 });
  l.v.off = true;
  const all = S.l.flatMap((l) => l.men);
  for (const a of l.men) if (a.alive) a.off().go(168 + rr(-6, 6), 1060 + rr(-5, 5), 4.4).then(() => (a.idle = (dt, dr) => a.air(dt, dr, 75) || a.fire({ x: HOUSE[0], y: S.G.world.height(...HOUSE) + 1, z: HOUSE[1] }, dt, 0) || (a.m.pose = a.m.s = 'kneel')));
  S.mark(() => near(S, [...l.men.filter((a) => a.alive).map((a) => a.m), ...(l.v.alive ? [l.v] : [])], 'På tunet'));
  S.goal('Rydd tunet');
  yield [() => l.men.every((a) => !a.alive), 25];
  if (l.men.some((a) => a.alive)) {
    S.m.krok = 1;
    S.say('krok', 'De kom inn. Jeg har slått igjen luka. Hånda er stygg.');
  }
}
// a wide turn over the field, back on the road, and home as fast as it goes
function turn(S, l) {
  const v = l.v,
    d = l.d,
    w = v.z > 800 ? -1 : 1,
    z = v.z;
  l.turned = true;
  const p = [[v.x + w * 7, z + 13], [v.x + w * 19, z + 13], [v.x + w * 25, z], [v.x + w * 19, z - 18]];
  for (let q = z - 44; q > 752; q -= 24) p.push([roadX(q) + (q > z - 60 ? w * 4 : 0), q]);
  p.push([roadX(748) + 1, 748], [50, 738], [52, 722]);
  d.route(p);
  d.want = (e) => {
    // quick, but not so quick that you never see it again
    const q = S.G.q,
      g = q.dead ? 60 : dist(v, q.p);
    return e.at < 48 ? 9 : clamp(17 - (g - 45) * 0.1, 10.5, 17.5);
  };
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
// while they fill, and you wait, they get ready to go
function* leave(S) {
  const K = S.k,
    s = S.stage;
  yield 34;
  S.say('orre', 'De starter motorene.', { old: 4 });
  for (const v of Object.values(K.v)) v.off = false;
  yield 10;
  for (const [id, sp] of [['truck', 11], ['ifv', 8], ['load', 10], ['tank', 7]]) {
    const v = K.v[id];
    if (!v.alive || K.lit) continue;
    const p = id === 'load' ? [[82, 716], [66, 703]] : id === 'truck' ? [[50, 722]] : [[54, v.z - 12]];
    for (let z = 700; z > 560; z -= 28) p.push([roadX(z), z]);
    s.drive(v, [[v.x, v.z], [v.x + Math.sin(v.yaw + Math.PI) * -1, v.z - 4], ...p], { sp: 0, want: sp, acc: 2, loose: true, end: (d) => {
      if (!v.alive) return;
      S.m.fled++;
      v.alive = false;
      v.quiet = v.old = true;
      v.o.visible = false;
      v.x = 5000;
    } });
    S.say('orre', id === 'truck' ? 'Den første kjører nordover.' : 'Én til kjører.', { old: 4 });
    yield 15;
  }
}
function* sideTalk(S) {
  const K = S.k;
  yield S.said;
  yield 0.6;
  S.say('orre', 'Maskingevær ved skiltet. Det ser veien, ikke baksiden. Kom fra øst om du vil ha det i fred.');
  yield S.said;
  yield 12;
  let n = 0;
  while (!K.lit) {
    yield 1;
    if (S.G.lost && S.G.lost !== S.said1) {
      S.said1 = S.G.lost;
      n++;
      if (!K.lit) S.aside('krok', ['Jeg skriver tall på dem. Den het fire.', 'Bruk den tid du trenger. Jeg har ikke noe annet å gjøre.', 'Det er bare å treffe huset. Jeg har sett det gjort.'][n % 3], 18);
    }
  }
}
