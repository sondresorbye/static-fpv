// What the parts of The Last Bus share: how it is lost, what stands on the screen, and what the driver says about the way you take him.
import { clamp } from '../util.js';
import { rr } from './stage.js';
import { CX, CZ, BUS } from './townmap.js';
import { inside } from './bus.js';
// Numbers for Low, Normal and High. The setting is 0 (never), 0.5, 1 or 2
export const level = (S, a, b, c) => (S.G.set.danger < 1 ? a : S.G.set.danger > 1 ? c : b),
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  world = (n) => ({ x: CX + n[0], z: CZ + n[1] });
export const WOUNDED = 11;

// ---- how it is lost ----
export const FAILS = {
  'lb.carrier': { text: 'The carrier caught up with the bus.', hint: 'Its front is armor. Fly over it, turn, and hit it from behind.' },
  'lb.truck': { text: 'A gun truck shot the bus to pieces.', hint: 'Hit them while they drive. Once they stop, they are already firing at it.' },
  'lb.rocket': { text: 'The launcher at the bend got the bus.', hint: 'Fly ahead of it and hit them first.' },
  'lb.tower': { text: 'The marksman saw you coming.', hint: 'Go round the tower, and straight in through the opening at the back.' },
  'lb.fpv': { text: 'An enemy drone got to the bus.', hint: 'Fly straight into them. If you miss, turn round and catch it from behind.' },
  'lb.gate': { text: 'You had one drone, and it did not open the gate.', hint: 'Go in over the carrier, turn on the other side, and hit it from behind.' },
  'lb.late': { text: 'The carrier got to the bus before the gate was open.', hint: 'Go straight for the gate. You have no drone for the one behind.' },
  'lb.you': { text: 'You hit the bus.', hint: 'Start turning away before you are over it.' },
  'lb.drones': { text: 'You ran out of drones.', hint: 'Take a second to aim. A miss costs more time than a turn.' },
};
export function lose(S, id) {
  if (S.failed) return;
  const B = S.bus,
    v = B.v;
  // you are in there with them, and look out through the front window
  const I = S.stage.mesh(inside(), [0, 0, 0, 0]);
  I.position.set(0, 0, 0);
  v.o.add(I);
  v.hull.visible = false; // its windows are painted on the outside
  let t0 = 0;
  S.fail(id, {
    at: v,
    cam: { on: v, offset: [0.25, 2.02, 1.4], look: [0.5, -0.12, 10], fov: 0.62, shake: 0.03 },
    hit: 1.7,
    bang: () => {
      S.G.fx.blast(...B.at(0, 1.5, BUS.L / 2 + 1), 1.4, { metal: 1 });
    },
    live: (dt) => {
      if ((t0 -= dt) < 0) {
        t0 = 0.16;
        const a = B.at(rr(-7, 7), rr(2, 7), 34);
        S.stage.shot(...a, ...B.at(rr(-1, 1), rr(1, 2.6), 4), false);
        S.G.threats.fx.sparks(...B.at(rr(-1, 1), rr(1, 2.4), 5.2));
      }
    },
  });
}

// ---- shared by the parts ----
export const SAY = { hold: 'waiting', follow: 'driving', held: 'stopped, clear the road', wait: 'waiting for you', lost: 'cannot see you', high: 'stopped, you are over the roofs', back: 'backing out', shut: 'the street is shut', none: 'waiting' };
export const chase = (S) => ['The carrier', () => (S.hunter && S.hunter.v.alive ? (S.hunter.sees ? 'firing at the bus' : `${Math.round(dist(S.hunter.v, S.bus.v))} m behind the bus`) : 'not in sight')];
// under the bar with the bus: what he does now, so that you never have to look back
export const told = (S) => {
  const f = S.bus.f,
    q = S.G.q.p,
    d = Math.round(Math.hypot(q[0] - S.bus.v.x, q[2] - S.bus.v.z)),
    t = SAY[f.state];
  return t[0].toUpperCase() + t.slice(1) + (/follow|wait|high/.test(f.state) && !S.G.q.dead ? `, ${d} m away` : '');
};
// it never goes up again, also when they have patched the bus together between two parts
export const aboard = (S) => (S.m.n = Math.min(S.m.n ?? WOUNDED, Math.max(1, Math.ceil(WOUNDED * clamp(S.bus.life * 1.15, 0, 1)))));
// A part begins with a bus that can take something, however it came there
export function mend(S) {
  aboard(S);
  S.bus.life = Math.max(S.bus.life, level(S, 1, 0.92, 0.75));
  S.m.bus = S.bus.save();
}
export function goal(S, text, ...more) {
  S.G.obj = [[text, () => ''], ...more];
}
