// Two small places for the gap tests, and the example for whoever writes a mission. lib.py does not load this, gap.py does.
// gapbarn: an open field, and a board wall with a barn door in it. Three nests see the whole field behind the wall.
// gaprow: the same, then a second and a third opening in a row, narrower each time.
(() => {
  const X = 60,
    Z = 640, // an open field south of our own line
    H = () => G.world.height(X, Z),
    mission = (name, setup) => ({
      name, sub: '.', brief: '.', frame: 'strike', drones: 99, quick: true, ops: true, base: { x: X, z: Z + 95, yaw: 0 }, uav: { x: 0, z: 2000, r: 1, h: 900 }, calm: { x: X, z: Z, r: 9000 },
      map: null,
      setup(G) {
        setup(G);
        G.obj = [['Gaps', () => G.row.passed + ' of ' + G.row.list.length]];
      },
      targets: () => [],
      check: () => null,
    });
  MISSIONS.gapbarn = mission('Gap Range', (G) => {
    // 1. the opening: the middle of it, the heading through it, how wide and how high
    const door = { id: 'door', x: X, y: H() + 1.7, z: Z, yaw: 0, w: 3.2, h: 3 };
    // 2. something real around it. A mission that has a barn or a window leaves this out
    G.gaps.wall(door, { w: 30, h: 7 });
    // 3. the guns, and what is said. In a story: S.gaps([door], {...})
    G.row = G.gaps.add([door], {
      deny: { from: [[X - 34, Z - 48], [X + 30, Z - 52], [X + 4, Z - 74]], half: 150 },
      line: 'gap.only.1',
    });
  });
  // an opening high up, with air under the wall as well
  MISSIONS.gaphigh = mission('Gap Range, high', (G) => {
    const g = { id: 'high', x: X, y: H() + 9, z: Z, yaw: 0, w: 3.2, h: 3 };
    G.gaps.wall(g, { w: 12, h: 12, lift: 6 });
    G.row = G.gaps.add([g], { deny: { half: 150 }, line: '' });
  });
  MISSIONS.gaprow = mission('Gap Range, three in a row', (G) => {
    const l = [[0, 0, 3.2, 3, 1.7], [4, -34, 2.6, 2.4, 1.6], [-3, -66, 2, 2, 1.8]].map(([x, z, w, h, y], i) => ({ id: 'g' + i, x: X + x, y: G.world.height(X + x, Z + z) + y, z: Z + z, yaw: 0, w, h }));
    l.forEach((g) => G.gaps.wall(g, { w: 14, h: 5 }));
    G.row = G.gaps.add(l); // without anything: the guns find their own places
  });
})();
