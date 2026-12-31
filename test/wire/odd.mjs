// The Long Wire, flown the way people fly it: gates at a slant, near the edge, backwards, too fast, past one and on, out of order, and with a new drone. And the red drone:
// every touch must take it, whatever it is doing. The drone is moved by the script, so that each pass is exactly the one meant.
//   node test/wire/odd.mjs [n=60] [seed=3]     n: flights into the red drone for each level
import { boot } from '../sim/sim.mjs';
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.includes('=')).map((a) => a.split('='))),
  N = +(opt.n || 60);
await boot({ seed: +(opt.seed || 3) });
let bad = 0;
const ok = (what, good, more = '') => (good || bad++, console.log((good ? 'ok    ' : 'FAIL  ') + what + (good ? '' : '  ' + more)));
const len = (a) => Math.hypot(...a),
  sub = (a, b) => a.map((c, i) => c - b[i]);
const put = (p, v) => (G.q.p.splice(0, 3, ...p), G.q.v.splice(0, 3, ...v));
function begin(beat, danger = 1) {
  G.set.danger = danger;
  G.camp.mem.d.facts.intro = 1;
  G.camp.from = { id: 'wire', beat, m: {} };
  G.start('wire');
  ready();
  for (const m of G.units.men) m.alive = false; // nobody shoots: only the way counts here
}
function ready() {
  for (let i = 0; i < 2400 && (G.story.film || G.story.view || G.q.dead || G.ops.launch.hold); i++) G.fly(1 / 60);
  for (let i = 0; i < 10; i++) G.fly(1 / 60);
}
// from a to b at v m/s. yaw: which way the nose points, roll: how it leans
function go(a, b, v, yaw = 0, roll = 0) {
  const d = sub(b, a),
    n = Math.max(1, Math.ceil((len(d) / v) * 60)),
    q = G.q;
  put(a, [0, 0, 0]);
  G.gaps.pp = null;
  for (let i = 0; i <= n && !q.dead; i++) {
    put(a.map((c, k) => c + (d[k] * i) / n), d.map((c) => (c / len(d)) * v));
    const [cy, sy, cr, sr] = [Math.cos(yaw / 2), Math.sin(yaw / 2), Math.cos(roll / 2), Math.sin(roll / 2)];
    q.q.splice(0, 4, cy * cr, sy * sr, sy * cr, cy * sr);
    G.gaps.update(1 / 60);
  }
}
const row = () => G.gaps.rows[0],
  now = () => (row() && row().next ? row().next.id || row().list.indexOf(row().next) : 'none'),
  off = (g, x, y, z) => [g.x + x, g.y + y, g.z + z];
let rang = 0;
G.bus.on('gap', (e) => e.ok && rang++);

// ---- the gates ----
for (const beat of ['blind', 'wire', 'inside']) {
  begin(beat);
  const L = () => row().list,
    last = L().length - 1;
  const WAYS = [
    ['straight', [0, 0, 6], [0, 0, -1], 11],
    ['35 degrees across', [-1.4, 0, 2], [0.7, 0, -1], 14],
    ['near the edge', [L()[0].w / 2 - 0.1, L()[0].h / 2 - 0.1, 5], [L()[0].w / 2 - 0.1, L()[0].h / 2 - 0.1, -1], 14],
    ['100 km/h', [0, 0, 9], [0, 0, -1], 28],
    ['backwards', [0, 0, 5], [0, 0, -1], 6, Math.PI],
    ['on its side', [0, 0, 5], [0, 0, -1], 14, 0.4, 1.5],
    ['very slow', [0, 0, 0.6], [0, 0, -0.3], 0.5],
  ];
  for (let i = 0; i <= last; i++) {
    const miss = [];
    for (const [name, a, b, ...o] of WAYS) {
      row().reset();
      for (let k = 0; k < i; k++) L()[k].ok = true;
      const g = L()[i],
        fit = (p) => [Math.max(-g.w / 2, Math.min(g.w / 2, p[0])), Math.max(-g.h / 2, Math.min(g.h / 2, p[1])), p[2]];
      rang = 0;
      go(off(g, ...fit(a)), off(g, ...fit(b)), ...o);
      if (!g.ok || rang !== 1) miss.push(name);
    }
    ok(`${beat}, opening ${i + 1} of ${last + 1}: every way through takes the mark and rings once`, !miss.length, miss.join(', '));
  }
  row().reset();
  rang = 0;
  go(off(L()[0], 0, 0, -1), off(L()[0], 0, 0, 5), 10);
  ok(beat + ': the wrong way through does not count', !L()[0].ok && !rang);
  row().reset();
  go(off(L()[0], 12, 6, 8), off(L()[0], 12, 6, -4), 20);
  ok(beat + ': past the first one, and its mark is gone without a sound', L()[0].ok && !rang, now());
  if (last > 1) {
    row().reset();
    go(off(L()[0], 12, 6, 8), off(L()[0], 12, 6, -1.5), 20);
    const g = L()[1];
    go(off(g, 0, 0, 3), off(g, 0, 0, -1), 12);
    ok(beat + ': past one and through the next: both are gone', L()[0].ok && g.ok && rang === 1, now());
    row().reset();
    go(off(L()[0], 30, 20, 8), off(L()[last], 30, 20, -4), 30);
    ok(beat + ': past all of them, and nothing stays behind him', row().done, now());
  }
  // a new drone: all of them again, and the first is the next one
  L().forEach((g) => (g.ok = true));
  G.ops.launch.t = 30; // the first moments are protected
  G.lose('shot');
  for (let i = 0; i < 600 && G.lost; i++) G.fly(1 / 60);
  ready();
  ok(beat + ': a new drone has all of them in front of it', row() && row().next === L()[0], now());
  const M = G.story.targets();
  ok(beat + ': no other mark while more than one is left', last < 1 ? !M.length : !M.length, M.map((t) => t.label).join());
}
begin('wire');
for (const z of [-855, -866]) for (let i = 0; i < 20; i++) put([-266, G.world.height(-266, z) + 9, z], [0, 0, 0]), G.fly(1 / 60); // he is past the timber
G.story.stage.blast(G.story.genOn.x, G.story.genOn.y, G.story.genOn.z, 1);
for (let i = 0; i < 90; i++) G.fly(1 / 60);
ok('the generator is hit: no gate is left', !G.gaps.rows.length || G.story.beat.id !== 'wire');

// ---- what lies behind the last opening: straight on must not be enough, he has to aim ----
for (const [beat, name] of [['wire', 'Generator'], ['inside', 'Jammer']]) {
  begin(beat);
  const g = row().list.at(-1),
    t = G.story.stage.props.find((p) => p.name === name),
    res = [];
  for (const deg of [-20, -5, 0, 5, 20, 30, 40, 50, 60, 70]) {
    let n = 0,
      hit = 0;
    for (const a of [-0.4, -0.2, 0, 0.2, 0.4])
      for (const u of [-0.25, 0, 0.25]) {
        const d = [Math.sin((deg * Math.PI) / 180), 0, -Math.cos((deg * Math.PI) / 180)],
          p = [g.x + a * g.w + d[0] * 0.4, g.y + u * g.h, g.z + d[2] * 0.4];
        for (let i = 0; i < 600 && !G.world.collide(p.slice(), [0, 0, 0], 0.2); i++) (p[0] += d[0] * 0.1), (p[2] += d[2] * 0.1);
        n++;
        hit += len(sub(p, [t.x, t.y, t.z])) < t.r;
      }
    res.push([deg, Math.round((100 * hit) / n)]);
  }
  ok(`${beat}: straight on from the last opening hits nothing, ${name.toLowerCase()}: ${res.map((r) => r.join(' deg ') + ' %').join(', ')}`, res.every(([d, p]) => Math.abs(d) > 5 || !p) && res.some((r) => r[1] >= 75));
}

// ---- the red drone ----
let balls = 0;
for (const danger of [0, 1, 2]) {
  const T = { touched: 0, whole: 0, alone: 0, silent: 0, cut: 0, by: {} };
  for (let k = 0; k < N; k++) {
    begin('nightjar', danger);
    const S = G.story,
      q = G.q,
      home = [-262, G.world.height(-262, -1006) + 4, -1006],
      v = 4 + Math.random() * 31,
      side = (Math.random() - 0.5) * 2.4,
      late = k % 3 === 0, // he is after the red one until the fiber has just been cut
      wait = Math.random() * 1.2;
    put([-262, home[1], -990], [0, 0, 0]);
    balls = 0;
    const F = S.stage.fireball;
    S.stage.fireball = function (...a) {
      balls++;
      return F.apply(this, a);
    };
    let t = 0,
      before = 0,
      near = 9,
      how = '';
    for (let i = 0; i < 60 * 50 && !q.dead; i++) {
      const R = S.rival;
      if (R && R.h && R.dive) t += 1 / 60;
      let to = home,
        sp = 6;
      if (R && R.h && t > wait && (!late || G.fibre.gone >= 0)) {
        const T = Math.min(0.5, len(sub(R.p, q.p)) / (v + 10));
        to = R.p.map((c, j) => c + R.v[j] * T + (j === 1 ? 0 : side * (j ? 1 : -1)));
        sp = late ? 60 : v;
      }
      const d = sub(to, q.p),
        l = len(d) || 1,
        u = d.map((c) => (c / l) * Math.min(sp, sp > 6 ? sp : l));
      put(q.p.map((c, j) => c + u[j] / 60), u);
      how = R ? R.mode + (G.fibre.gone >= 0 ? ', the fiber just cut' : '') : '';
      before = R ? R.down : 0;
      const p = q.p.slice();
      G.fly(1 / 60);
      if (q.dead && R) near = len(sub(R.p, q.p));
      if (!q.dead) put(p, u);
    }
    if (!q.dead || (S.rival.down === before && near > 1.7)) continue;
    T.touched++;
    T.by[how] = (T.by[how] || 0) + 1;
    if (S.rival.down === before) T.whole++;
    if (!balls) T.silent++;
    for (let i = 0; i < 6; i++) G.fly(1 / 60);
    const V = G.ops.tv.V;
    if (!V || V.title !== 'RED DRONE HIT' || !/^\d OF \d$/.test(V.sub)) T.alone++, (T.ex = V && V.title + ' / ' + V.sub);
  }
  const lv = ['calm', 'normal', 'hard'][danger];
  ok(`${lv}: ${T.touched} touched it ${JSON.stringify(T.by)}, and every one took it`, T.touched > N / 4 && !T.whole, T.whole + ' whole');
  ok(`${lv}: a big blast, and the picture says RED DRONE HIT and how many`, !T.silent && !T.alone, `${T.silent} without a bang, ${T.alone} with other words: ${T.ex}`);
}
// it is won by ramming alone, and with drones to spare
begin('nightjar');
const spare = G.left + 1 - G.story.rival.need;
ok(`normal: ${spare} drones to spare when each ram costs one`, spare >= 2);
console.log(bad ? `FAIL: ${bad} wrong` : 'OK');
process.exit(bad ? 1 : 0);
