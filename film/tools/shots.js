// nav: 0 is the N key of the game: no marks over a vehicle that is the point of the picture.
// The shots. m, beat: mission and checkpoint. pre: seconds the mission runs first. go: puts the drone in the air run (1.2) seconds before the first picture.
// len: seconds of picture. fly: the sticks. safe: rounds do not take the drone. FILM at the bottom is the order.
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
  window.SHOTS = {
    // low behind the jeep that hunts Bram, over the field in the evening
    jeep: { m: 'tur', beat: 'jordet', pre: 7, run: 1.5, len: 7, tilt: 30, safe: 1, seed: 5, set: { nav: 0, fov: 125 },
      go: (S) => { const u = S.uaz; R.put([u.x - 34 * Math.sin(u.yaw) , 3, u.z - 34 * Math.cos(u.yaw)], [Math.sin(u.yaw) * 22, 0, Math.cos(u.yaw) * 22]); },
      fly: (S) => { let k = R.cl((RIG.t - 3.6) / 1.5, 0, 1); k *= k * (3 - 2 * k); R.tail(S.uaz, 6.4 - 1.4 * k, 5.6 - 2.6 * k, 1.9 - .5 * k, 11); } },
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
  };
  // the order: shot, from, to (seconds of the shot)
  window.FILM = [
    ['jeep', 4.4, 6.5],
    ['b9', .4, 2.6],
    ['front', .6, 2.6],
    ['train', 1.6, 3.9],
    ['drop', 1.2, 3.8],
    ['colver', 2, 4.8],
    ['bridge', 2.7, 5.2],
  ];
}
