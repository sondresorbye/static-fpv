// A training ground for the tests: seven groups of four run across no man's land. This was the mission "Stormen" until "Daggry"
// replaced it, and many tests measure flying, shooting and drawing on it. lib.py puts it into the built game, only with #test.
(() => {
  const front = (x) => ({ x, z: 478, yaw: 0 }),
    ownZ = (x) => 430 + 26 * Math.sin(x * 0.006),
    known = (G, x, z, r, label) => [G.uav.main || { x, y: G.world.base(x, z) + 3, z, r, label, main: true }],
    garrison = (U, W, R, o) => {
      for (let i = 0; i < o.line; i++) {
        const p = W.enemyLine[(R() * W.enemyLine.length) | 0];
        U.man(p[0], p[1], { trench: 1 });
      }
    };
  MISSIONS.storm = {
    ops: true,
    near: 105,
    fly: [17, 6],
    long: 275,
    plan: {
      nests: [
        [-78, 158, 0.2],
        [122, 160, -0.25],
      ],
      team: [14, 128],
      missile: { first: 4, when: (G) => G.sq >= 4 },
      hunter: { first: 3, when: (G) => G.sq >= 5 },
    },
    name: 'Stormen',
    sub: 'De løper mot skyttergraven vår. Stopp dem.',
    bomber: true,
    bombers: 6, // machine guns and missiles take some of them
    frame: 'strike',
    drones: 16,
    fast: 18,
    quick: true,
    base: front(20),
    calm: { x: 20, z: 280, r: 210 },
    brief:
      'Fienden (røde bånd) løper over ingenmannsland mot vår skyttergrav (blå bånd). Fly rett frem, finn en gruppe og treff midt i den. Søkedronen melder hvor de er hvert fjerde sekund, så regn med at de har løpt videre. Slipper åtte gjennom, er graven tapt. Ikke treff våre egne. To maskingeværreir dekker feltet, og mot slutten kommer et missillag.',
    map: { view: [-360, -110, 760], marks: [{ x: 20, z: 190, r: 75, label: 'De løper herfra' }] },
    setup(G) {
      const { units: U, world: W, R } = G,
        O = W.ownLine;
      garrison(U, W, R, { line: 12, own: 0, village: 0 });
      for (const p of O) if (p[0] > -110 && p[0] < 150 && R() < 0.75) U.man(p[0], p[1], { trench: 1, own: 1 });
      G.sq = 0;
      G.next = 0.5;
      G.all = [];
      G.waves = G.set.tempo === 'real' ? 7 : 8; // with the next drone always in the air there are more of them, and closer together
      G.tot = G.waves * 4;
      G.gone = 0;
      G.obj = [
        ['Stoppet', () => G.all.filter((m) => !m.alive).length + ' av ' + G.tot],
        ['Kommet gjennom', () => G.all.filter((m) => m.through).length + ' av 8'],
      ];
    },
    tick(G, dt) {
      G.next -= dt;
      const left = G.all.filter((m) => m.alive && !m.gone).length;
      const real = G.set.tempo === 'real',
        gap = G.frame === 'bomber' ? (real ? 40 : 32) : real ? 22 : 14; // the grenade drone has to go home in between
      if (G.sq < G.waves && (G.next < 0 || (left === 0 && G.next < gap - 4))) {
        G.next = gap;
        const R = G.R,
          x = 20 + (R() - 0.5) * 170,
          z = (G.frame === 'bomber' ? 140 : 165) + R() * 30;
        let lead;
        const gx = (R() - 0.5) * 20;
        for (let i = 0; i < 4; i++) {
          const a = x + (i % 2 ? 1 : -1) * (1 + R() * 2),
            b = z - i * 1.2 - R() * 0.6;
          const m = G.units.man(a, b, { goal: [a + gx, ownZ(a) - 2], g: G.sq, lead });
          lead = lead || m;
          G.all.push(m);
        }
        G.sq++;
        if (G.sq > 1) G.log('Ny gruppe på vei!');
      }
      const n = G.all.filter((m) => m.through).length;
      if (n > G.gone) {
        G.gone = n;
        G.log('En av dem kom gjennom. ' + n + ' av 8.');
      }
    },
    uav: { x: 20, z: 330, r: 110 },
    targets: (G) => known(G, 20, 190, 75, 'De løper herfra'),
    // the one closest to our trench, from what the search drone knows
    focus: (G, seen) => ({ men: [seen.reduce((a, b) => (b.z > a.z ? b : a))], label: 'Fremst' }),
    check(G) {
      if (G.gone >= 8) return 'Åtte soldater kom gjennom til skyttergraven.';
      if (G.ownLost >= 4) return 'Du traff for mange av våre egne.';
      return G.sq >= G.waves && G.all.every((m) => !m.alive || m.gone) ? 'win' : null;
    },
  };
  // things for the grenade drone to hit, and a pad to go home to
  MISSIONS.supply = {
    name: 'Granatbanen', frame: 'bomber', drones: 3, ops: true, base: { x: 62, z: 150, yaw: 0 }, calm: { x: 62, z: 150, r: 95 }, range: 115, hit: 0.5, brief: '.',
    setup(G) {
      G.goals = [['mortar', -75, -98], ['crates', -130, -128], ['flatbed', -114, -142], ['flatbed', 196, -100], ['crates', 199, -120], ['mortar', 112, -205], ['flatbed', 30, -118], ['crates', 41, -126]].map(([t, x, z]) => G.units.vehicle(t, x, z, 0.4, { tag: t }));
      G.obj = [['Mål', () => G.goals.filter((v) => !v.alive).length + ' av 6']];
    },
    targets: (G) => G.goals.filter((v) => v.alive).map((v, i) => ({ x: v.x, y: v.y + 3, z: v.z, label: v.tag, main: !i, u: v })),
    check: (G) => (G.goals.filter((v) => !v.alive).length > 5 ? 'win' : null),
  };
})();
