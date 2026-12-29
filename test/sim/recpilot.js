// A pilot who holds a radio, for the tests of the recorder: the same file in Node and in Chrome. He flies through navigator.getGamepads(), so
// everything goes the same way as with a real one. Not good, but he takes off, goes for the targets, crashes now and then and tries again.
{
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)),
    P = (globalThis.radio = { axes: [0, 0, -1, 0, 0, 0, 0, 0], buttons: Array(24).fill(0), t: 0, wild: 0 });
  navigator.getGamepads = () => [{ index: 0, id: 'Test Radio Joystick (Vendor: 1209 Product: 4f54)', connected: true, mapping: '', timestamp: P.t, axes: P.axes, buttons: P.buttons.map((v) => ({ pressed: !!v, value: v })) }];
  let r = 77;
  const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  globalThis.pilot = () => {
    const G = globalThis.G,
      q = G.q,
      a = P.axes;
    P.t++;
    P.buttons.fill(0);
    if (P.press > 0) P.press--, (P.buttons[6] = 1); // a button without a job: pause, and on again
    if (P.roll) {
      // an answer with the sticks: throttle down, from the middle and over. P.roll = 1 yes, -1 no
      P.rolled = (P.rolled || 0) + 1;
      a[0] = P.rolled < 12 ? 0 : 0.95 * P.roll;
      a[1] = a[3] = 0;
      a[2] = -1;
      if (P.rolled > 60 || (P.rolled > 12 && G.state === 'fly')) P.roll = P.rolled = 0;
      return;
    }
    if (G.state !== 'fly') return;
    const F = G.story ? G.story.failed : G.ops.stake.seq;
    if (F && F.open && G.sent % 2) {
      // the answer yes with the sticks: throttle down, from the middle and over to the right
      a[0] = P.t % 60 < 20 ? 0 : 0.95;
      a[1] = a[3] = 0;
      return void (a[2] = -1);
    }
    if (F && F.open && P.t % 40 === 0) P.buttons[3] = 1;
    if (q.dead) return void (a[2] = -1);
    let t = null;
    try {
      t = G.m.targets && G.m.targets(G)[0];
    } catch {}
    if (!P.at || P.t - P.at.n > 400 || Math.hypot(P.at.x - q.p[0], P.at.z - q.p[2]) < 6) P.at = t && P.t % 3 ? { x: t.x, y: t.y + 0.5, z: t.z, n: P.t } : { x: q.p[0] + (R() - 0.5) * 200, z: q.p[2] + (R() - 0.5) * 200, y: null, n: P.t };
    const dx = P.at.x - q.p[0],
      dz = P.at.z - q.p[2],
      d = Math.hypot(dx, dz),
      f = q.rotate(0, 0, -1, []),
      yaw = Math.atan2(-f[0], -f[2]),
      want = Math.atan2(-dx, -dz);
    let e = want - yaw;
    e = Math.atan2(Math.sin(e), Math.cos(e));
    const y = P.at.y !== null && d < 40 ? P.at.y : G.world.height(q.p[0], q.p[2]) + 9,
      up = q.rotate(0, 1, 0, [])[1],
      hov = 0.25;
    a[3] = cl(-e * 1.2, -0.9, 0.9) + (R() - 0.5) * 0.02;
    a[1] = Math.abs(e) < 0.7 ? cl(0.45 + d * 0.004, 0, 0.8) : 0.1;
    a[0] = cl(-e * 0.6, -0.5, 0.5) + (R() - 0.5) * 0.04;
    a[2] = cl((hov + (y - q.p[1]) * 0.035 - q.v[1] * 0.05) / Math.max(0.5, up), 0.02, 1) * 2 - 1;
    if (G.ops.launch.hold) a[2] = P.t % 90 < 30 ? -1 : -0.2;
  };
}
