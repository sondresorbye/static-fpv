// The picture after a hit: does it show what was hit? Every enemy, vehicle and named target in every part of every story, as if it had just been hit.
// The place is found by the game (ops.js, cutin.js). Whether it is open is asked of what is really drawn: rays against the meshes, and the trees of the world.
//   node test/hitview.mjs [mission ...] [v: every covered one] [sides=1: from how many sides] [max=N: covered ones allowed in all, 0 without]
import { Raycaster, Vector3 } from 'three';
import { boot, errors } from './sim/sim.mjs';
const A = process.argv.slice(2),
  opt = Object.fromEntries(A.filter((a) => a.includes('=')).map((a) => a.split('='))),
  only = A.filter((a) => !a.includes('=') && a !== 'v'),
  say = A.includes('v'),
  SIDES = +(opt.sides || 1); // how many sides each of them is hit from
await boot({ seed: 1, code: process.env.SIMPACK, hash: '#test' });
G.snd.start = () => {};
G.camp.mem.d.facts.intro = 1;
const ray = new Raycaster(),
  a = new Vector3(),
  b = new Vector3(),
  step = (n) => {
    for (let i = 0; i < n; i++) sim.wait(1000 / 60), G.input.poll(1 / 60), G.fly(1 / 60);
  };
// what is drawn and can stand in the way: no smoke, light, people, plants or ground
const solid = () => {
  const l = [],
    skip = new Set([G.world.veg && G.world.veg.group, G.fx.group, G.nose]);
  G.scene.updateMatrixWorld(true);
  const go = (o) => {
    if (!o.visible || skip.has(o)) return;
    const m = o.material;
    if (o.isMesh && !(o.isInstancedMesh && o.count > 40) && !o.isSkinnedMesh && m && !Array.isArray(m) && !m.isShaderMaterial && !(m.transparent && m.opacity < 0.7) && m.blending !== 2 && o.geometry.attributes.position && !o.geometry.isInstancedBufferGeometry) l.push(o);
    for (const c of o.children) go(c);
  };
  go(G.scene);
  return l;
};
const open = (l, at, p, near, own, dug) => {
  if (dug && at.y < G.world.base(at.x, at.z)) {
    // down there with them
    for (let k = 0; k < 20; k++) if (G.world.collide([0, 1, 2].map((i) => [at.x, at.y, at.z][i] + (p[i] - [at.x, at.y, at.z][i]) * (k / 20)), [0, 0, 0], 0.05)) return (open.why = 'walls in the trench'), false;
    return true;
  }
  if (dug) {
    // the world knows no trench: over the middle of it, and only from steeply above
    if ((at.y - p[1]) / Math.hypot(at.x - p[0], at.z - p[2]) < 1.7) return (open.why = 'the edge of the trench'), false;
    p = [p[0], Math.max(p[1], G.world.base(p[0], p[2]) + 0.1), p[2]];
  }
  const d = Math.hypot(at.x - p[0], at.y - p[1], at.z - p[2]);
  const f = Math.min(0.5, near / d); // to its outside
  if (!G.world.sees(at.x, at.y, at.z, p[0] + (at.x - p[0]) * f, p[1] + (at.y - p[1]) * f, p[2] + (at.z - p[2]) * f)) return (open.why = 'walls'), false;
  const m = Math.ceil(d / 0.25);
  for (let k = 0; k < m; k++) {
    const q = k / m,
      t = (1 - q) * d > 1.5 && G.world.tree([at.x + (p[0] - at.x) * q, at.y + (p[1] - at.y) * q, at.z + (p[2] - at.z) * q], 0);
    if (t) return (open.why = 'a tree'), false;
  }
  a.set(at.x, at.y, at.z);
  b.set(p[0], p[1], p[2]).sub(a).normalize();
  ray.set(a, b);
  ray.near = 0.05;
  ray.far = Math.max(0.1, d - near);
  for (const o of l) {
    if (own) {
      let q = o;
      while (q && q !== own) q = q.parent;
      if (q) continue;
    }
    let h = [];
    try {
      h = ray.intersectObject(o, false);
    } catch (e) {}
    if (h.length) return (open.why = `drawn, ${h[0].distance.toFixed(1)} of ${d.toFixed(1)} m`), false;
  }
  return true;
};
let all = 0,
  bad = 0,
  slow = 0;
for (const id of Object.keys(MISSIONS)) {
  if (!MISSIONS[id].story || id === 'wiretest' || (only.length && !only.includes(id))) continue;
  let n = 0,
    c = 0;
  const why = [];
  G.camp.from = null;
  G.start(id);
  for (const beat of G.story.def.beats.map((b) => b.id)) {
    try {
      const m = {};
      G.story.def.skip && G.story.def.skip({ m }, beat);
      if (id === 'tur') Object.assign(m, { krok: 0, harm: 1, barn: 0, fled: 0, down: 0 });
      if (id === 'blokk') Object.assign(m, { lost: {}, hurt: {}, own: 0, tank: 0 });
      G.toMenu();
      G.camp.from = { id, beat, m };
      G.start(id);
      for (let i = 0; i < 8 && G.story.film; i++) G.story.film.end(), step(1);
      step(50);
    } catch (e) {
      why.push(beat + ' did not start: ' + e.message);
      continue;
    }
    const S = G.story,
      l = solid(),
      T = [
        ...G.units.enemies().filter((m) => !m.gone).map((m) => ({ n: m.id || 'man', who: [m], veh: [], pts: [0.4, 1.0, 1.6].map((h) => [m.x, m.y + h, m.z]), p: [m.x, m.y + 0.9, m.z], near: 0.5 })),
        ...G.units.vehicles.filter((v) => v.alive && !v.own && v.o.visible && Math.abs(v.y) < 900).map((v) => ({ n: v.type, who: [], veh: [v], own: v.o, pts: [0.35, 0.7, 1].map((h) => [v.x, v.y + v.d.size[1] * h, v.z]), p: [v.x, v.y + v.d.size[1] * 0.6, v.z], near: 0.6 })),
        ...S.stage.props.filter((p) => p.name && p.y > -50).map((p) => ({ n: p.name, thing: p.name, wide: p.r, who: [], veh: [], pts: [0, 0.6].map((h) => [p.x, p.y + h, p.z]), p: [p.x, p.y, p.z], near: Math.min(2.4, p.r * 0.6) })),
      ];
    for (const t of T) for (let side = 0; side < SIDES; side++) {
      // the bang is beside it, on a side that is open, where a drone can have come from
      const p0 = t.p;
      let p = null;
      for (let j = 0; j < 12 && !p; j++) {
        const i = j + (side * 12) / SIDES,
          r = t.veh.length ? 2.6 : 1.1,
          e = [p0[0] + Math.sin(i * 0.524) * r, p0[1] + 0.3, p0[2] + Math.cos(i * 0.524) * r];
        if (!G.world.collide(e, [0, 0, 0], 0.25) && (t.veh.length || G.world.sees(...e, ...p0))) p = e;
      }
      if (!p) p = p0;
      const V = { hit: 'kill', p, men: t.who.length, who: t.who, veh: t.veh, thing: t.thing, wide: t.wide },
        L = { p, why: 'crash', boom: true },
        tv = G.ops.tv;
      tv.follow = null;
      if (id === 'ship' && t.thing === 'Main engine') S.ship.engine = 0; // as it is right after
      const t0 = process.hrtime.bigint();
      tv.seen(V);
      if (G.ops.eye) G.ops.eye(V, L);
      else L.at = G.ops.cut.stand(V.look, G.base, G.ops.roof(L.p));
      slow = Math.max(slow, Number(process.hrtime.bigint() - t0) / 1e6);
      if (V.look.eye) L.at = new Vector3(...V.look.eye);
      n++;
      if (t.pts.some((q) => open(l, L.at, q, t.near, t.own, t.who[0] && t.who[0].y < G.world.base(t.who[0].x, t.who[0].z) - 0.4))) continue;
      c++;
      why.push(`${beat} ${t.n} at ${t.p.map((v) => v.toFixed(0))}, from ${[L.at.x - t.p[0], L.at.y - t.p[1], L.at.z - t.p[2]].map((v) => v.toFixed(1))}: ${open.why}, dug ${(t.who[0] || {}).dug}${V.blind ? ', and the game knows: short picture' : ''}`);
    }
  }
  all += n;
  bad += c;
  console.log(`${c ? 'SEE ' : 'OK  '} ${id.padEnd(11)} ${String(c).padStart(3)} of ${n} covered`);
  if (say) for (const w of why) console.log('       ' + w);
}
console.log(`${bad} of ${all} covered, slowest search ${slow.toFixed(1)} ms${errors.length ? ', ERRORS ' + errors.slice(0, 2) : ''}`);
process.exit(bad > +(opt.max || 0) || errors.length ? 1 : 0);
