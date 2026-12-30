// The pilot of the whole mission: what he does in each part. Read in after hands.js, which has the lines he flies.
let mode = '',
  blindT = 0,
  since = 0,
  B = null;
// Somebody who has never been here. He finds the way by flying it: with the first drone he takes the wide openings, or goes round a tree to look, and from the second
// he knows the line. He does not wait for anybody, and he understands late what the red light is up to
const NEW = () => skill.includes('first');
const been = {};
function plan(id) {
  const v = K.v,
    first = NEW() && !been[id],
    h = (x, z, y) => [x, gy(x, z) + y, z];
  been[id] = 1;
  mode = id;
  since = blindT = 0;
  old.length = 0;
  B = { off: [gauss() * K.aim * (id === 'blind' ? 1.6 : 0.5), gauss() * K.aim * (id === 'blind' ? 0.9 : 0.35)] };
  if (id === 'wire') {
    const g = G.story.genOn;
    route([...(first ? ROUTES[R() < 0.5 ? 'loop' : 'wide'](v) : ROUTES.best(v)).filter((p) => p[2] > -909), [g.x, g.y, g.z, 9 * v]]);
  }
  if (id === 'inside') route(ROUTES.house(v));
  if (id === 'nightjar') route([[...h(-262, -996, 2.4), 6 * v], [...h(-262, -1004, 2.6), 4 * v], [...h(-262, -1007, 2.6), 0.5]]);
  // he sees the thread and nothing else, and he is not fast
  if (id === 'smoke') route([...G.story.thread.map((p, i) => [p[0], p[1] + 0.25, p[2], (i < 2 ? 7 : 7.5) * v]), [G.story.smokerOn.x, G.story.smokerOn.y, G.story.smokerOn.z, 8 * v]]);
  if (id === 'big') route([...[[-262, -999], [-266.5, -1013], [-260.5, -1028], [-263, -1043]].map(([x, z]) => [...h(x, z, 1.8), 11 * v]), [...h(-263, -1057, 1.6), 10 * v]]);
}
function blindly() {
  see();
  const two = !G.story.first.alive,
    f = G.story.frame,
    F = two ? (me.p[2] > f.z + 6 ? { ...f, y: f.y - 2.6 } : G.story.second) : G.story.first,
    // level with it long before he is there: a line that goes down ends in the field
    up = F.y + 2.6 + B.off[1] - me.p[1],
    d = [F.x + B.off[0] - me.p[0], up, F.z - me.p[2]],
    l = len(d);
  // he sees nothing any more: the sticks stay where they are, more or less
  if (G.link.v < 0.16) {
    if (!blindT++) st.r *= 0.2, (st.p *= 0.2), (st.y = 0);
    return;
  }
  const v = (NEW() ? 20 : 26) * K.v;
  fly([(d[0] / l) * v, cl(up * 0.7, -4, 4), (d[2] / l) * v], d, { k: 2.4, lean: 12 });
}
// hangs still there
const hover = (p, look) => {
  const d = sub(p, me.p),
    n = Math.max(1, len(d) / 3);
  fly(d.map((c) => (c / n) * 1.5), look, { k: 3 });
};
function duel() {
  const R = G.story.rival;
  // he needs a moment to see that the light has begun to move
  if (R && R.h && R.dive) since += 1 / 60;
  else if (!R || R.mode !== 'you') since = 0;
  if (R && R.h && since > (NEW() ? 1.1 : 0.35) + K.think * 0.45) {
    see();
    const p = R.p,
      l = len(sub(p, me.p)),
      T = cl(l / 22, 0, 0.9),
      e = Math.min(1, l / 14),
      w = p.map((c, i) => c + R.v[i] * T + (i < 2 ? B.off[i] * e : 0));
    if (R.mode === 'you') return hover([me.p[0] + me.v[0], me.p[1], me.p[2] + me.v[2]], sub(p, me.p));
    {
      const d = sub(w, me.p),
        n = len(d) || 1;
      return fly(d.map((c) => (c / n) * 15 * K.v), sub(p, me.p), { k: 3.4, lean: 16 });
    }
  }
  follow();
}
function pilotAll() {
  const S = G.story;
  if (!S || S.film || S.view || G.q.dead || G.ops.launch.hold || G.fibre.gone >= 0) return void (st.r = st.p = st.y = 0, (st.t = G.q.hover));
  const id = S.beat.id;
  // a new drone can be in the air a step before the part has laid out the old thread: he holds his place, and plans when it is there. What else he reads
  // (genOn, smokerOn, first, second) is there from build(), and the frame is only used when the first jammer is gone
  if (id === 'smoke' && !S.thread) return see(), fly([0, 0, 0], null, {}), hands();
  if (G.sent !== globalThis.mySent || (id !== mode && !S.done)) (globalThis.mySent = G.sent), plan(id);
  if (S.done || id === 'silence') return see(), fly([0, 0, 0], null, {}), hands();
  if (id === 'blind') return blindly(), blindT || hands();
  if (id === 'nightjar') return duel(), hands();
  // the two by the barn: he waits behind the last timber until they have gone past
  if (id === 'wire' && !NEW() && G.q.p[2] < -858 && G.q.p[2] > -872 && S.men.some((m) => m.alive && !m.away())) return see(), hover([-267.4, gy(-267, -867) + 1.6, -867], [0, 0, -1]), hands();
  follow();
  hands();
}
