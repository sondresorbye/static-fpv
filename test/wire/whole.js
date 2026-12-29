// The pilot of the whole mission: what he does in each part. Read in after hands.js, which has the way through the wood and the house.
const BACKS = [[-262, 1.8, -974], [-266.5, 1.8, -988], [-261, 1.8, -1003], [-263, 1.9, -1018]];
let mode = '',
  blindT = 0,
  notice = 0,
  since = 0;
function route(l) {
  SCRIPT = l;
  seq = held = 0;
  B = { off: [gauss() * K.aim * 0.5, gauss() * K.aim * 0.35] };
  old.length = 0;
}
// Somebody who has never been here. He finds the way by flying it: with the first drone he takes the wide openings, or goes round a tree to look, and from the second
// he knows the short way. He does not wait for the patrol, and he understands late what the red light is up to
const NEW = () => skill.includes('first');
const been = {};
function plan(id) {
  const v = K.v * (NEW() ? 1.2 : 1),
    first = NEW() && !been[id],
    b = first && id !== 'inside' ? ROUTES[R() < 0.5 ? 'loop' : 'wide'](v) : ROUTES.best(v);
  been[id] = 1;
  mode = id;
  notice = since = blindT = 0;
  old.length = 0;
  if (id === 'blind') B = { off: [gauss() * K.aim * 1.6, gauss() * K.aim * 0.9] };
  if (id === 'wire') route([...b.filter((p, i) => i && p[2] > -909.5), [-265.4, 1.5, -910, 3 * v, 0.7], [-259.4, 1.1, -913.5, 6, 0.1]]);
  if (id === 'inside') route(b.filter((p) => p[2] < -909));
  if (id === 'shrike') route([[-262, 2.4, -968, 2.5 * v, 1], [-262, 2.6, -978, 2 * v, 1]]);
  if (id === 'big') route([...BACKS.map((p) => [...p, 5 * v, 1]), [-263, 1.6, -1031, 9, 0.1]]);
}
function blindly() {
  see();
  const F = G.story.first,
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
    if (R.mode === 'you') return to([me.p[0] + me.v[0], me.p[1], me.p[2] + me.v[2]], 6, { look: sub(p, me.p) });
    return to(w, 15 * K.v, { ram: 1, k: 3.2, lean: 14, look: sub(p, me.p) });
  }
  follow();
}
function pilotAll() {
  const S = G.story;
  if (!S || S.film || S.view || G.q.dead || G.ops.launch.hold || G.fibre.gone >= 0) return void (st.r = st.p = st.y = 0, (st.t = G.q.hover));
  const id = S.beat.id;
  if (G.sent !== globalThis.mySent || (id !== mode && !S.done)) (globalThis.mySent = G.sent), plan(id);
  if (S.done || id === 'silence') return see(), fly([0, 0, 0], null, {}), hands();
  if (id === 'blind') return blindly(), blindT || hands();
  if (id === 'shrike') return duel(), hands();
  // before the door: is it open?
  if (id === 'inside' && S.door.to && G.q.p[2] > -937.5 && SCRIPT[seq] && SCRIPT[seq][2] < -936) return see(), to([-268.3, G.world.height(-268, -936) + 1.4, -936.2], 1.5, { look: [0, 0, -1] }), hands();
  // the two by the barn: he waits among the last trees until they have gone past
  if (id === 'wire' && seq === 2 && G.q.p[2] < -851 && !NEW() && S.men.some((m) => m.alive && !m.away())) return see(), to([-269, G.world.height(-269, -854) + 1.8, -854], 2, { look: [0, 0, -1] }), hands();
  if (id === 'inside' && seq === 1 && G.q.p[2] > -920 && !NEW() && S.men.some((m) => m.alive && !m.away())) return see(), to([-266, G.world.height(-266, -916) + 1.6, -916], 2, { look: [0, 0, -1] }), hands();
  follow();
  hands();
}
