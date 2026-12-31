// nav: 0 is the N key of the game: no marks over a vehicle that is the point of the picture.
// The shots. m, beat: mission and checkpoint. pre: seconds the mission runs first. go: puts the drone in the air run (1.2) seconds before the first picture.
// len: seconds of picture. fly: the sticks. safe: rounds do not take the drone. The order is in cut.json.
{
  const R = RIG,
    H = (x, z) => G.world.height(x, z),
    mem = {};
  let L, P;
  const quiet = () => ((G.msgs.length = 0), ui.msgs(G.msgs)),
    on = (pts, abs) => ((L = R.line(pts, abs)), R.start(L)),
    fol = (o) => () => R.follow(L, o),
    veh = (t) => G.units.vehicles.find((v) => v.type === t);
  // turns the drone in the air so that the camera looks at something
  const nose = (t) => {
    const T = G.cam.position.constructor, Q = G.cam.quaternion.constructor, c = G.cam.clone(), p = G.q.p;
    c.up.set(0, 1, 0);
    c.position.set(...p);
    c.lookAt(t.x ?? t[0], (t.y ?? t[1]) + 1, t.z ?? t[2]);
    const q = c.quaternion.clone().multiply(new Q().setFromAxisAngle(new T(1, 0, 0), (-G.tilt() * Math.PI) / 180));
    G.q.q = [q.w, q.x, q.y, q.z];
  };
  // who hunts him in Last Light: the vehicle of the first one that still drives
  const hunt = (S) => ((S.hunters || []).find((h) => h.v.alive) || { v: mem.u }).v;
  R.say = () => mem.say || '';
  window.SHOTS = {
    // low behind the jeep that hunts Bram, over the field in the evening
    jeep: { m: 'tur', beat: 'jordet', pre: 9, each: (S) => { const u = hunt(S); mem.say = u ? `jeep ${u.x.toFixed(0)},${u.z.toFixed(0)}` : 'none'; }, run: 1.5, len: 7, tilt: 30, safe: 1, seed: 5, set: { nav: 0, fov: 125 },
      go: (S) => { const u = (mem.u = hunt(S)); R.put([u.x - 34 * Math.sin(u.yaw) , 3, u.z - 34 * Math.cos(u.yaw)], [Math.sin(u.yaw) * 22, 0, Math.cos(u.yaw) * 22]); },
      fly: (S) => { let k = R.cl((RIG.t - 3.6) / 1.5, 0, 1); k *= k * (3 - 2 * k); R.tail((mem.u = hunt(S)), 6.4 - 1.4 * k, 5.6 - 2.6 * k, 1.9 - .5 * k, 11); } },
    // Colver: down on the fuel tanks from the north
    colver: { m: 'tur', beat: 'kvern', pre: 5, run: .8, len: 5, safe: 1, quiet: 1,
      go: () => { R.put([128, 15, 675], [-7.5, -5, 27]); nose([104, H(104, 742), 742]); },
      fly: () => { const y = H(100, 742) + 2.2; R.aim([104.4, y, 742], [0, 0, 0], { push: .02 }); } },
    hill: { m: 'tur', beat: 'hill', pre: 5, run: 1.4, len: 6, safe: 1,
      go: (S) => { const u = S.l[1].v; R.put([u.x - 40 * Math.sin(u.yaw), 4, u.z - 40 * Math.cos(u.yaw)], [Math.sin(u.yaw) * 24, 0, Math.cos(u.yaw) * 24]); },
      fly: (S) => R.tail(S.l[1].v, 6, 0, 3, 9) },
    // straight through Block 9, in at the end wall
    b9: { m: 'blokk', beat: 'third', pre: 12, run: 1, len: 3.2, safe: 1, tilt: 24,
      go: (S) => { G.units.close = () => null; on([[-54, 12, 12, 16], [-38, 10, 4, 16], [-25, 9.1, .4, 15.5], [-10, 8.95, 0, 15], [6, 8.95, 0, 15], [20, 8.9, 0, 15]].map(([x, y, z, v]) => [...S.h.w(x, y, z), v]), 1); }, fly: fol() },
    b9w: { m: 'blokk', beat: 'fourth', pre: 9, run: 1, len: 4.5, safe: 1,
      go: (S) => on([[4, 15, 34, 13], [-4, 13.5, 20, 12], [-6.6, 12.6, 9.5, 9], [-6.6, 12.4, 4, 6], [-7.6, 12.3, 1, 5.5], [-10.4, 12.3, .3, 7], [-13, 12.3, .2, 8]].map(([x, y, z, v]) => [...S.h.w(x, y, z), v]), 1), fly: fol() },
    // the pilot of High Rise, out of the window on the 24th floor and down on the tank
    drop: { m: 'tower', beat: 'drop', pre: 6, run: .5, len: 4.6, safe: 1, set: { nav: 0, fov: 118 },
      go: (S) => { const h = S.h, a = h.w(3, 58, 16), t = S.tank, d = R.sub([t.x, t.y + 2, t.z], a), l = R.len(d); R.put(a, d.map((c) => (c / l) * 15), 1); nose(S.tank); },
      fly: (S) => { const t = S.tank; R.aim([t.x, t.y + 2.4, t.z], [Math.sin(t.yaw) * t.v, 0, Math.cos(t.yaw) * t.v]); } },
    fall: { m: 'tower', beat: 'fall', pre: .5, len: 12, safe: 1, fly: () => { mem.t ||= towerPilot('clean', 1); mem.t.step1(); } },
    loop: { m: 'tower', beat: 'loop', pre: 1, len: 10, safe: 1, fly: () => { mem.t ||= towerPilot('clean', 1); mem.t.step1(); } },
    // up over the wall of the viaduct, on to the train and through the open wagon. The door in front swings open as he comes
    train: { m: 'train', beat: 'open', pre: 9, run: 1.2, len: 4.5, safe: 1, tilt: 42,
      go: (S) => { const T = S.train; mem.u = 0; T.door = () => R.cl((mem.u - 1.75) * 2.6, 0, 1); const p = T.world(T.open, 7.5, .2, -34), a = T.open.yaw; R.put(p, [Math.sin(a) * (T.v + 11), 1, Math.cos(a) * (T.v + 11)], 1); },
      fly: (S) => {
        const T = S.train, c = T.open, l = T.local(c, G.q.p), a = c.yaw, k = Math.cos(a), n = Math.sin(a), z = l[2],
          // where he wants to be across and up, by how far along he is
          way = [[-40, 7.5, .6], [-29, 6.4, 2.2], [-23, 2.4, 3.3], [-16, .5, 2.75], [-9, .46, 2.45], [0, 0, 2.42], [8, -.46, 2.4], [30, -.4, 3.4]],
          at = (z) => { let i = 0; while (i < way.length - 2 && way[i + 1][0] < z) i++; const [p, q] = [way[i], way[i + 1]], u = R.cl((z - p[0]) / (q[0] - p[0]), 0, 1), s = u * u * (3 - 2 * u); return [p[1] + (q[1] - p[1]) * s, p[2] + (q[2] - p[2]) * s]; },
          w = at(z + 2.2), rel = 11.5, x = (w[0] - l[0]) * 3.4, y = (w[1] - l[1]) * 3.6, f = T.v + rel;
        mem.u = 1.75 + (z + 4) / rel; // seconds
        R.hands([f * n + x * k, y, f * k - x * n], [n, 0, k], { k: 4.5, quick: .5 });
      } },
    hunt: { m: 'train', beat: 'hunt', pre: 2, len: 12, safe: 1, fly: (S) => { mem.f ||= trainPilot(); mem.f(S, 'B'); } },
    bus: { m: 'lastbus', beat: 'way', pre: 2, len: 14, safe: 1, fly: (S) => { if (!mem.b) (mem.b = busPilot('B', 1)), mem.b.fresh(); mem.b.fly(S); } },
    ruins: { m: 'course', pre: 2, run: 1, len: 12,
      go: () => { const g = G.world.ruinCourse, p = []; g.forEach((a) => p.push([a.x - a.nx * 5, a.y + .2, a.z - a.nz * 5, 11], [a.x, a.y, a.z, 10], [a.x + a.nx * 5, a.y + .2, a.z + a.nz * 5, 11])); on(p, 1); }, fly: fol() },
    // over our own squad as it runs forward, with shells coming down in front of it
    front: { m: 'front', pre: 30, run: 1.1, len: 4.5, safe: 1, setup: () => G.world.weather('gray'),
      each: (S, t) => {
        const F = G.front.F;
        if (t > -15 && !mem.q) {
          const l = [1, 0, 2].find((l) => F.f[l] === 1) ?? 1;
          F.adv[l] = .6;
          mem.q = F.push(l) || 1;
        }
        // the shells: seconds, metres ahead of the squad, metres to the side, size
        for (const e of (mem.sh ||= [[.05, 34, -13, 1.1], [.7, 22, 13, 1], [1.05, 24, -5, 1.2], [1.5, 20, 9, 1.1], [2.3, 46, 9, 1.4], [3, 60, -8, 1.2]])) if (t > e[0] && !e[4]) (e[4] = 1), F.shell(mem.c[0] + e[2], mem.c[1] - e[1], e[3], 0, 1);
      },
      go: () => {
        // both squads that attack, drawn together so that they are in the picture: a loose bunch in the field beside the road
        const m = mem.q.flatMap((s) => s.men).filter((m) => m.alive), c = mem.q[0].men.find((m) => m.alive), x = c.x - 16, z = c.z,
          at = [[-3.2, 0], [2.4, -3], [-1.2, -7.5], [4.2, -10], [-4.6, -13], [1.4, -15.5], [-2, -20], [3.4, -22.5], [-5, -26], [.8, -29], [5, -32], [-3, -36]];
        m.forEach((m, i) => { const p = at[i % 12]; m.x = x + p[0]; m.z = z + p[1] - 6 * (i > 11); m.yaw = Math.PI; if (m.floor === undefined) m.y = H(m.x, m.z); });
        mem.c = [x, z - 14];
        on([[x + 5, 4, z + 36, 18], [x + 2, 3, z + 20, 17], [x + 2.2, 2.3, z + 6, 16], [x + 4, 2.2, z - 12, 16], [x + 5, 2.4, z - 30, 17], [x + 6, 3, z - 50, 18], [x + 3, 5, z - 90, 20]]); }, fly: fol() },
    // the last cut: the missile comes off the bridge, straight at him. safe: rounds only shake the picture, the missile takes it
    // the last cut: the missile comes off the bridge, straight at him. safe: rounds only shake the picture, the missile takes it
    bridge: { m: 'bro', beat: 'ring', pre: 7, run: 1.5, len: 5.6, safe: 1, tilt: 44,
      go: () => on([[-498, 25, 0, 20], [-516, 23, 40, 20], [-530, 20, 80, 20], [-540, 17, 120, 20], [-548, 15, 160, 20], [-552, 14, 200, 20], [-552, 14, 240, 20]], 1),
      fly: () => { const a = G.threats.air, s = a.source(), o = a.m && a.m.t > .5 ? a.m.p : s && [s.x, s.y, s.z]; R.follow(L, { look: o && ((mem.b = o)) || mem.b || undefined }); },
      each: () => { const a = G.threats.air; if (a.m && a.m.d < 15) a.bang(true); } },
      // ---- the missions made since: their own test pilots fly them, with the sticks, in acro
    // beside and in front of the ship, and then the bow. Before: the way in to the radar mast, under fire
    bow: { b: 'ship', m: 'ship', beat: 'mast', pilot: 'ship', skill: 'clean', pre: 6, len: 12, safe: 1 },
    land: { b: 'ship', m: 'ship', beat: 'home', pilot: 'ship', skill: 'clean', pre: 2, len: 20, safe: 1 },
    blood: { m: 'blood', beat: 'in', mem: { deg: 5.6 }, pilot: 'blood', skill: 'clean', pre: 1, len: 14, safe: 1 },
    doors: { m: 'snow', beat: 'hangar', pilot: 'snow', skill: 'clean', pre: 2, len: 14, safe: 1 },
    rows: { m: 'snow', beat: 'works', pilot: 'snow', skill: 'clean', pre: 2, len: 16, safe: 1 },
    glass: { m: 'wire', beat: 'smoke', pilot: 'wire', skill: 'clean', pre: 1, len: 12, safe: 1 },
    duel: { b: 'front', m: 'front', beat: 'duel', pilot: 'front', pre: 1, len: 24 },
    attack: { m: 'front', beat: 'attack', pilot: 'front', pre: 1, len: 26, safe: 1 },
    dig: { m: 'front', beat: 'dig', pilot: 'front', pre: 1, len: 26, safe: 1 },
    waits: { b: 'front', m: 'front', beat: 'waits', pilot: 'front', pre: 1, len: 20 },
    hunter: { m: 'lastbus', beat: 'hunter', pilot: 'bus', skill: 'B', pre: 1, len: 24, safe: 1 },
    // the first seconds of the way home: off the back of the pickup
    launch: { m: 'tur', beat: 'jordet', pilot: 'chase', skill: 'knows', pre: 0, len: 12, safe: 1 },
    // the ship, head on: low between the waves, the bow stands up over him, and he goes in under the side of it as it comes down
    under: { b: 'ship', m: 'ship', beat: 'mast', hold: (S) => [16, S.sea.h(16, 420) + 1.5, 420], pre: 8.2, run: 1.6, len: 7, safe: 1, tilt: 34,
      go: (S) => { L = R.line([[14, 83, 176, 23], [9, 82, 140, 23], [4, 81.4, 104, 23], [-1, 81, 80, 22], [-7.5, 80.8, 65, 21], [-14.5, 81.2, 48, 21], [-18, 82, 14, 22], [-19, 83, -20, 23], [-20, 84, -60, 23]], 1); mem.h = L.map((p) => p[1]); mem.sea(S); R.start(L); },
      setup: () => { mem.sea = (S) => L.forEach((p, i) => (p[1] = Math.max(mem.h[i], ...[-6, 0, 6].map((d) => S.sea.h(p[0], p[2] + d) + 1.8)))); },
      each: (S) => { const b = S.ship.world(0, 3, 58); (mem.b ||= []).push((b[1] - S.sea.h(0, 60)).toFixed(0)); mem.say = mem.b.at(-1); },
      fly: (S) => { mem.sea(S); R.follow(L, { k: 3, look: G.q.p[2] > 74 ? S.ship.world(-3, 6, 56) : undefined }); } },
    // behind the bus, close. A drone comes down the street at it, and he goes over the roof to meet it
    meet: { m: 'lastbus', beat: 'hunter', hold: [-217, 60, 700], setup: () => (mem.first = 12.5), pre: 15.1, run: .7, len: 6, safe: 1, tilt: 26,
      each: (S) => { const v = S.bus.v; S.bus.f.pace = 8; if (S.fpv && !mem.f) (mem.f = 1), (S.fpv.t = mem.first); mem.sp = mem.x === undefined ? 0 : Math.hypot(v.x - mem.x, v.z - mem.z) * 60; mem.x = v.x; mem.z = v.z; const u = S.fpv && S.fpv.up[0]; mem.say = 'bus ' + mem.sp.toFixed(1) + (u ? ' drone ' + R.len(R.sub(u.a.p, G.q.p)).toFixed(0) + ' m' : ''); },
      go: (S) => { const v = S.bus.v, s = Math.sin(v.yaw), c = Math.cos(v.yaw); R.put([v.x - s * 12, 6.4, v.z - c * 12], [s * 6, 0, c * 6]); },
      fly: (S) => {
        const v = S.bus.v, u = S.fpv && S.fpv.up[0], s = Math.sin(v.yaw), c = Math.cos(v.yaw);
        if (u && (mem.on || R.len(R.sub(u.a.p, G.q.p)) < 46)) {
          mem.on = 1;
          const d = R.sub(u.a.p, G.q.p), l = R.len(d), over = (v.x - G.q.p[0]) * s + (v.z - G.q.p[2]) * c > -4; // the roof first
          return R.hands([(d[0] / l) * 17, over ? 1 : (d[1] / l) * 17, (d[2] / l) * 17], d, { k: 4, lean: 26 });
        }
        R.tail({ x: v.x, z: v.z, yaw: v.yaw, v: mem.sp || 0 }, 9, 0, 6.4, 8);
      } },
    // the new Front Line, before dawn: low between the tank and the men who run beside it, under a flare, with shells coming down
    assault: { m: 'front', beat: 'attack', pre: 30, run: 1, len: 4, safe: 1, tilt: 26,
      each: (S, t) => {
        const v = mem.v; mem.say = v ? `men ${mem.say2} ${S.foes.slice(0, 4).map((a) => { const m = a.m || a; return (m.x - v.x).toFixed(0) + '/' + (m.z - v.z).toFixed(0); })} tank ${v.x.toFixed(0)},${v.z.toFixed(0)}` : `men ${S.foes.length} armor ${S.armor.map((v) => v.z | 0)}`;
        if (!v) return;
        for (const e of (mem.sh ||= [[.3, 34, -11, .8], [.95, 14, 9, .7], [1.6, -8, -9, .8], [2.3, -14, 8, .9], [2.9, -44, -6, 1]])) if (t > e[0] && !e[4]) (e[4] = 1), G.fx.blast(v.x + e[2], H(v.x + e[2], v.z + e[1]), v.z + e[1], e[3]), G.snd.boom(18, .8);
      },
      go: (S) => {
        const v = (mem.v = S.armor.filter((v) => v.alive).sort((a, b) => b.z - a.z)[0]), at = [[4.4, 24], [11, 15], [3.8, 9], [11.2, 5], [3.7, -5], [11.6, 30], [10.6, -6], [3.6, -13], [10.4, -15], [2.6, -20], [10.4, -26], [1, -30]];
        S.foes.filter((a) => a.alive).forEach((a, i) => { const p = at[i], m = a.m || a; if (p) (m.x = v.x + p[0]), (m.z = v.z + p[1]), (m.y = H(m.x, m.z)); });
        S.sky.flare(v.x + 6, v.z - 34, { up: 44, life: 14, k: .4 });
        mem.say2 = S.foes.length; on([[v.x + 12, 3.2, v.z + 54, 17], [v.x + 9, 2.4, v.z + 36, 17], [v.x + 7.2, 1.9, v.z + 18, 16], [v.x + 7, 1.9, v.z + 4, 16], [v.x + 7.2, 1.9, v.z - 10, 16], [v.x + 7, 2, v.z - 26, 17], [v.x + 6, 2.6, v.z - 46, 18], [v.x + 6, 4, v.z - 80, 19]]);
      }, fly: fol() },
    // after the drone that flies at the bus: it is in the picture all the way, and he takes it just before it is there
    chase: { m: 'lastbus', beat: 'hunter', hold: [-217, 60, 700], setup: () => (mem.first = 12.5), pre: 15.1, run: .4, len: 7, safe: 1, tilt: 22,
      each: (S) => { const v = S.bus.v; S.bus.f.pace = 6; if (S.fpv && !mem.f) (mem.f = 1), (S.fpv.t = mem.first); const u = S.fpv && S.fpv.up[0]; G.threats.air.source = () => null; if (u) (u.v = 11.5), (u.sm = 9); mem.say = u ? `drone ${R.len(R.sub(u.a.p, G.q.p)).toFixed(1)} m, bus ${Math.hypot(u.a.p[0] - v.x, u.a.p[2] - v.z).toFixed(0)} m` : 'no drone'; },
      go: () => {},
      fly: (S) => {
        const u = S.fpv && S.fpv.up[0], v = S.bus.v;
        if (!u) return R.hands([0, 0, 0], null);
        const p = u.a.p, w0 = mem.pp ? R.sub(p, mem.pp).map((c) => c * 60) : [0, 0, 0], w = (mem.w = mem.w ? mem.w.map((c, i) => c + (w0[i] - c) * .06) : w0); mem.pp = p.slice(); if (!mem.in && Math.hypot(w0[0], w0[2]) > 4) mem.w = w0;
        const l = Math.hypot(w[0], w[2]) || 1, n = [w[0] / l, 0, w[2] / l], b = Math.hypot(p[0] - v.x, p[2] - v.z);
        if (!mem.in) { if (l < 9) return R.hands([0, 0, 0], null); mem.in = 1; R.put([p[0] - n[0] * 6.4, p[1] + .7, p[2] - n[2] * 6.4], [w[0], 0, w[2]], 1); mem.t = RIG.t; }
        const k = R.cl((RIG.t - mem.t) / 2, 0, 1), back = b < 19 ? 0 : 5.6 - 2.4 * k, d = R.sub(p, G.q.p), c = b < 19 ? 4 : 1.3;
        R.hands([0, 1, 2].map((i) => w[i] + (d[i] - n[i] * back) * c + (i === 1 && b >= 19 ? .5 * c : 0)), [n[0] * 9 + d[0], 0, n[2] * 9 + d[2]], b < 19 ? { k: 4, lean: 24 } : { k: 2, lean: 9, quick: .2 });
      } },
    // Colver: in low from the west between the water tower and the tank that is filling, past the pumps and the drums, and up into the fuel
    pumps: { m: 'tur', beat: 'kvern', pre: 5, run: .8, len: 5, safe: 1, quiet: 1, tilt: 34,
      go: () => on([[-22, 4, 744, 27], [8, 2.6, 741, 28], [34, 2.4, 738.5, 28], [45, 3.8, 735.5, 28], [54, 4.4, 733, 27], [64, 3, 730.8, 26], [76, 2, 730, 25], [87, 2.5, 733, 23], [94, 2.8, 737.6, 21], [100, 2.4, 742.3, 21], [106, 2.4, 746, 21]]),
      fly: () => R.follow(L, { k: 3.4, look: G.q.p[0] > 58 ? [100, H(100, 742) + 2.4, 742] : undefined }) },
    // Nightjar: it comes past him from behind, crosses close in front of the lens, turns round out there and comes back at him
    pass: { m: 'front', beat: 'waits', pre: 4, run: 1.2, len: 5.2, safe: 1, tilt: 24,
      go: () => on([[-146, 7, 432, 12], [-146, 5.6, 415, 12], [-145, 4.6, 398, 12], [-147, 4.2, 380, 12], [-148, 4, 362, 12], [-148, 5, 340, 12]]),
      each: (S, t) => {
        const J = S.jar, q = G.q;
        if (!J || t < -1.2) return;
        J.lit = true; J.take = J.kill = () => {};
        const f = q.rotate(0, 0, -1, []), l = Math.hypot(f[0], f[2]) || 1, n = [f[0] / l, 0, f[2] / l], r = [-n[2], 0, n[0]],
          at = (a, s, h) => [0, 1, 2].map((i) => q.p[i] + n[i] * a + r[i] * s + (i === 1 ? h : 0)),
          // seconds, ahead of him, to the right, over him
          way = [[-1.2, -16, -7, 2.5], [0, -5, -3.4, 1.2], [.75, .9, -1.4, .35], [1.15, 1.7, 0, .4], [1.6, 3, 1.3, .7], [2.3, 11, 1.2, 1.6], [2.9, 15, -2.4, 2.4], [3.5, 11, -1.4, 1.8], [4, 3.2, -.2, .7], [4.3, -1.5, .2, .75], [5.2, -14, 2, 3]];
        let i = 0; while (i < way.length - 2 && way[i + 1][0] < t) i++;
        const P = [way[i - 1] || way[i], way[i], way[i + 1], way[i + 2] || way[i + 1]], u = R.cl((t - P[1][0]) / (P[2][0] - P[1][0]), 0, 1),
          c = (k) => 0.5 * (2 * P[1][k] + (P[2][k] - P[0][k]) * u + (2 * P[0][k] - 5 * P[1][k] + 4 * P[2][k] - P[3][k]) * u * u + (3 * P[1][k] - P[0][k] - 3 * P[2][k] + P[3][k]) * u ** 3), g = at(c(1), c(2), c(3));
        J.want = () => {}; J.meet = () => {}; J.hunt = J.strike = J.over = J.wait = J.gone = () => {}; J.s = 'hunt';
        J.move = (dt) => { const o = J.p.slice(); for (const k of [0, 1, 2]) (J.p[k] = g[k]), (J.a[k] = R.cl(((g[k] - o[k]) / dt - J.v[k]) / dt, -18, 18) * .3 + J.a[k] * .7), (J.v[k] = (g[k] - o[k]) / dt); J.yaw = t > 2.6 ? Math.atan2(-(q.p[0] - J.p[0]), -(q.p[2] - J.p[2])) : Math.atan2(-J.v[0], -J.v[2]); };
        mem.say = `jar ${R.len(R.sub(J.p, q.p)).toFixed(1)} m`;
      }, fly: fol({ k: 3 }) },
    // another drone: the picture comes while it still lies on the pickup, he lifts it off and the jeep is right behind
    again: { m: 'tur', beat: 'jordet', pilot: 'chase', skill: 'knows', pre: 0, len: 12, safe: 1,
      fly: (S) => {
        if (G.ops.launch.ride || G.ops.launch.hold || RIG.t < 6.3) return;
        const u = (mem.u = hunt(S)), q = G.q, t = RIG.t - (mem.t ??= RIG.t), d = [u.x - q.p[0], 0, u.z - q.p[2]], l = Math.hypot(d[0], d[2]) || 1;
        R.hands([14 * (1 - Math.min(1, t)) + 4, t < 1 ? 5 : 1.5, 0], t > 0.35 ? d : null, { k: 3 });
        return true;
      } },
    // home: down on the boat of the one who waits for him, from behind it, with the deck in the picture all the way
    deck: { b: 'ship', m: 'ship', beat: 'home', hold: [-66, 120, -640], pre: 3, run: 1, len: 7, safe: 1, tilt: 2,
      go: (S) => { const B = S.own; R.put([B.x + 5, B.y + 9, B.z - 27], [-1, -1, 9], 1); },
      each: (S) => { const l = S.own.local(G.q.p); mem.say = l.map((v) => v.toFixed(1)).join(' ') + (S.landed ? ' LANDED' : ''); },
      fly: (S) => {
        const B = S.own, l = B.local(G.q.p), to = B.world(0, 0, 0), D = Math.max(0, -l[2] - 2.2), d = Math.hypot(l[0], l[2] + 2.2), h = d < .9 ? -1.4 : 1.1 + D * .3 + d * .1;
        R.hands([-(G.q.p[0] - to[0]) * 1.5, (to[1] + 1 + h - G.q.p[1]) * 2.4 + B.vy, 1.6 + Math.min(10, D * 1.15)], [0, 0, 1], { k: 3.2 });
      } },
    // ---- whole parts, flown by the pilots of the tests, to find the moments in: node film.mjs walk <name>
    // Block 9, flown by the pilot of test/camp.py
    w_b9: { m: 'blokk', beat: 'fourth', pilot: 'camp', pre: .5, len: 60, safe: 1 },
    w_b9s: { m: 'blokk', beat: 'stairs', pilot: 'camp', pre: .5, len: 60, safe: 1 },
    w_b9g: { m: 'blokk', beat: 'gun', pilot: 'camp', pre: .5, len: 60, safe: 1 },
    w_b9t: { m: 'blokk', beat: 'third', pilot: 'camp', pre: .5, len: 60, safe: 1 },
    w_attack: { m: 'front', beat: 'attack', pilot: 'front', pre: .5, len: 60, safe: 1 },
    w_dig: { m: 'front', beat: 'dig', pilot: 'front', pre: .5, len: 50, safe: 1 },
    w_hunt: { m: 'front', beat: 'hunt', pilot: 'front', pre: .5, len: 60, safe: 1 },
    w_waits: { m: 'front', beat: 'waits', pilot: 'front', pre: .5, len: 40, safe: 1 },
    w_works: { m: 'snow', beat: 'works', pilot: 'snow', skill: 'knows', pre: .5, len: 90, safe: 1 },
    w_hangar: { m: 'snow', beat: 'hangar', pilot: 'snow', skill: 'knows', pre: .5, len: 60, safe: 1 },
    w_fence: { m: 'snow', beat: 'fence', pilot: 'snow', skill: 'knows', pre: .5, len: 60, safe: 1 },
    w_floors: { m: 'tower', pilot: 'tower', skill: 'knows', pre: .5, len: 70, safe: 1 },
    w_drop: { m: 'tower', beat: 'drop', pilot: 'tower', skill: 'knows', pre: .5, len: 40, safe: 1 },
    w_loop: { m: 'tower', beat: 'loop', pilot: 'tower', skill: 'knows', pre: .5, len: 50, safe: 1 },
    w_fall: { m: 'tower', beat: 'fall', pilot: 'tower', skill: 'knows', pre: .5, len: 50, safe: 1 },
    w_open: { m: 'train', beat: 'open', pilot: 'train', pre: .5, len: 60, safe: 1 },
    w_hunt2: { m: 'train', beat: 'hunt', pilot: 'train', pre: .5, len: 60, safe: 1 },
    w_last: { m: 'train', beat: 'last', pilot: 'train', pre: .5, len: 90, safe: 1 },
    w_mast: { m: 'ship', beat: 'mast', pilot: 'ship', skill: 'knows', pre: .5, len: 50, safe: 1 },
    w_down: { m: 'ship', beat: 'down', pilot: 'ship', skill: 'knows', pre: .5, len: 60, safe: 1 },
    w_fast: { m: 'ship', beat: 'fast', pilot: 'ship', skill: 'knows', pre: .5, len: 60, safe: 1 },
    w_jar: { m: 'wire', beat: 'nightjar', pilot: 'wire', skill: 'knows', pre: .5, len: 50, safe: 1 },
    w_big: { m: 'wire', beat: 'big', pilot: 'wire', skill: 'knows', pre: .5, len: 50, safe: 1 },
    w_inside: { m: 'wire', beat: 'inside', pilot: 'wire', skill: 'knows', pre: .5, len: 50, safe: 1 },
    w_jordet: { m: 'tur', beat: 'jordet', pilot: 'chase', skill: 'knows', pre: .5, len: 110, safe: 1 },
    w_bikes: { m: 'tur', beat: 'bikes', pilot: 'chase', skill: 'knows', pre: .5, len: 60, safe: 1 },
    w_farm: { m: 'tur', beat: 'farm', pilot: 'chase', skill: 'knows', pre: .5, len: 60, safe: 1 },
    w_heavy: { m: 'tur', beat: 'heavy', pilot: 'chase', skill: 'knows', pre: .5, len: 60, safe: 1 },
    w_blood: { m: 'blood', pilot: 'blood', skill: 'knows', pre: .5, len: 60, safe: 1 },
    w_night: { m: 'nightdrive', pilot: 'night', skill: 'knows', pre: .5, len: 100, safe: 1 },
    // Under the Canopy: close behind the rider on the forest road
    canopy: { m: 'kroner', beat: 'road', pre: 3.5, run: 1.5, len: 16, safe: 1, tilt: 28, set: { nav: 0 },
      each: (S) => { const r = S.r; mem.say = r ? `rider ${R.len(R.sub([r.v.x, r.v.y, r.v.z], G.q.p)).toFixed(1)} m at ${r.at.toFixed(0)}` : 'no rider'; },
      go: (S) => { const u = S.r.v; R.put([u.x - 13 * Math.sin(u.yaw), 2.4, u.z - 13 * Math.cos(u.yaw)], [Math.sin(u.yaw) * 14, 0, Math.cos(u.yaw) * 14]); },
      fly: (S) => { const r = S.r, L = r.way.line, q = G.q.p; let i = 0, b = 1e9; L.forEach((p, k) => { const d = Math.hypot(p[0] - q[0], p[1] - q[2]); if (d < b) (b = d), (i = k); });
        const a = L[Math.min(L.length - 1, i + 3)], n = R.len([a[0] - q[0], 0, a[1] - q[2]]) || 1, d = Math.hypot(r.v.x - q[0], r.v.z - q[2]), v = R.cl((r.sp || 10) + (d - (mem.near || 6)) * .9, 5, 21), h = G.world.height(...a) + 2;
        R.hands([(a[0] - q[0]) / n * v, (h - q[1]) * 2.4, (a[1] - q[2]) / n * v], [r.v.x - q[0], 0, r.v.z - q[2]], { k: 3.2 }); } },
  };
}
