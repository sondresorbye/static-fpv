// Part five of Daybreak: one tank is left. It winds its way out between the wrecks from the salvo and goes for the trench. A wall of scrap
// hangs on its turret, and the turret follows the drone for as long as it can be seen, so nobody gets round it in the open. Three times it lays
// smoke, always at the same moments. Then it is blind too, and the wall stays where the drone was last seen: that is when to change sides.
import { clamp } from '../util.js';
import { rr } from './stage.js';
import { hulk } from './sets.js';
import { NUM, num, tz, F, cage, cannon, trench, BACK } from './daggry.js';
import { relay, place } from './dawn.js';
const hyp = Math.hypot;
// The line as it stands after the salvo, when the part is built from nothing
export function wrecks(S) {
  const left = clamp(S.m.left ?? 2, 0, 5),
    A = (S.line = []);
  for (let i = 0; i < S.need; i++) {
    const p = place(S, i);
    // those that got away stand where nobody measured, at the far end
    if (i < left) {
      const v = S.U.vehicle(p.type, p.x, p.z, 0);
      v.off = true;
      v.d = { ...v.d, range: num(S, NUM.run.guns) };
      A.push(v);
    } else A.push(hulk(S.stage, p.type, p.x, p.z, rr(-0.5, 0.5), rr(0.7, 1.2)));
  }
}
// its way: out from behind the east end, from side to side between them, and then straight at us
function way(S) {
  const n = S.need,
    P = [];
  for (let i = n - 1; i > n - 9 && i >= 0; i--) {
    const p = place(S, i),
      e = (n - 1 - i) % 2 ? 1 : -1;
    P.push([p.x, p.z + e * 13]);
  }
  const a = place(S, n - 1),
    b = P[P.length - 1],
    x = clamp(b[0] - 14, -20, 40);
  return [[a.x + 30, a.z - 24], ...P, [x - 4, b[1] + 16], [x + 5, tz(x) - 52], [x - 3, tz(x) - 26], [x, tz(x) + 4], [x, tz(x) + 60]];
}
export const CHASE = {
  id: 'siste',
  name: 'the last one',
  cp: true,
  drones: 3,
  set(S) {
    S.newAt = S.t;
    S.sq.fill();
    S.sky.now = { ...S.sky.now, ...F.dust };
    wrecks(S);
  },
  *run(S) {
    const G = S.G,
      s = S.stage,
      Q = NUM.last;
    S.fell = 0;
    S.tilt = 34;
    S.see = 120;
    S.dusty = true;
    S.cease = false;
    S.hush = false;
    // whoever was still bleeding has been seen to, so that nobody dies of the part before
    for (const q of S.sq.men) if (q.state === 'hurt') (q.state = 'patched'), (q.a.idle = () => (q.a.m.pose = q.a.m.s = 'hurt'));
    S.sky.to(F.dust, 3);
    // what she hit still burns, and the smoke lies between them
    for (const v of S.line) if (!v.alive && !v.lit) (v.lit = 1), s.burn(v.x, v.z, 1.1, v.y + 1.2, 1e9, 9), S.fires.push({ x: v.x, y: v.y + 0.6, z: v.z, k: 0.5 });
    const W = way(S),
      v = (S.last = S.U.vehicle('tank', W[0][0], W[0][1], 0));
    v.d = { ...v.d, range: 0 }; // its own gun has the trench to look at
    v.loud = 1.4;
    cage(S, v);
    const d = s.drive(v, W, { sp: 6, want: () => (num(S, Q.speed)), acc: 2.4, dec: 9, bounce: 0.8, loose: true, dirt: [0.3, 0.22, 0.14] });
    // two men on the back. They have seen him all the way round, but only close by, and not through smoke
    for (const e of [-0.75, 0.75]) {
      const g = s.man(v.x, v.z, {}),
        air = g.air.bind(g);
      g.ride(v, e, 1.75, -2.8, 'aim', Math.PI);
      g.on.reach = num(S, Q.gun);
      S.foes.push(g);
      g.air = (dt, dr) => !S.blind && air(dt, dr, num(S, Q.gun));
    }
    // The next drone comes from ahead of it, whichever way it drives, and out of their reach
    S.launch = () => {
      const a = Math.sin(v.yaw),
        c = Math.cos(v.yaw),
        o = a > 0 ? -38 : 38, // the side of it that is nearest to our trench
        x = clamp(v.x + a * 26 + c * o, -90, 165),
        z = Math.min(tz(x) - 14, v.z + c * 26 - a * o);
      return { x, z, yaw: Math.atan2(x - v.x, z - v.z), v: 15, h: 5 };
    };
    G.left = num(S, Q.drones);
    S.blind = false;
    relay(S, 26, num(S, Q.drones));
    S.marks = [];
    S.mark(() => v.alive && { u: v, label: S.blind ? 'Tank, blind' : 'Tank' });
    G.obj = [['Hit it where the cage is not', () => `<b>${Math.max(0, Math.round(tz(v.x) - v.z))} m</b> to the trench`]];
    S.snd.music('rise');
    S.go(cannon(S, v), true);
    // The wall follows him, and the smoke comes always at the same times. Nobody sees through it
    let puff = 0,
      back = 0,
      last = -1;
    v.wall = 0; // where it points, in the world
    s.moves.push((dt) => {
      if (!v.alive) return true;
      const t = S.t - t0,
        i = Q.smoke.findIndex((q) => t > q - 1.1 && t < q + num(S, Q.puff)),
        on = i >= 0 && t > Q.smoke[i];
      // a second before: the canisters go off, and that can be heard and seen
      if (i > last) {
        last = i;
        S.note('canisters');
        for (let k = 0; k < 4; k++) S.snd.tone(v.x, v.y + 2, v.z, 240 - k * 25, 90, 0.16, 0.7, 'square', k * 0.13, 200);
        S.stage.flash(v.x, v.y + 2.6, v.z, 1.6);
      }
      if (on) back = t + num(S, Q.find); // when it has cleared they have to find him again
      if (on && !S.blind) S.note('blind');
      S.blind = on;
      const q = G.q;
      if (!on && t > back && !q.dead && G.flown > 0.3) {
        const e = Math.atan2(q.p[0] - v.x, q.p[2] - v.z) - v.wall;
        v.wall += clamp(Math.atan2(Math.sin(e), Math.cos(e)), -num(S, Q.turn) * dt, num(S, Q.turn) * dt);
      }
      v.tur.rotation.y = v.wall - v.yaw;
      if (on && (puff -= dt) < 0) {
        puff = 0.06;
        const a = Math.random() * 6.283,
          r = 2 + Math.random() * 9;
        G.fx.emit(v.x + Math.sin(a) * r, v.y + rr(0.4, 2.2), v.z + Math.cos(a) * r, Math.sin(a) * 2.4, rr(0.2, 0.9), Math.cos(a) * 2.4, 1.4, rr(4.5, 7), rr(3.4, 4.6), [0.5, 0.47, 0.43], [0.62, 0.57, 0.5], 0.42, { drag: 1.1, wind: 0.5, g: -0.02, fade: 0.15 });
      }
      return false;
    });
    const t0 = S.t;
    yield 0.3;
    S.say('db.alive', { now: 1 });
    S.say('db.rearonly', { gap: 0.2 });
    let gone = false,
      told = 0;
    while (v.alive) {
      yield 0.1;
      if (S.blind && !told) (told = 1), S.say('db.itsmoke', { old: 3 });
      const m = S.m.line === 2 ? BACK : tz(v.x);
      if (told < 2 && m - v.z < 62 && d.at > d.len * 0.5) (told = 2), S.say('db.straight', { old: 4 });
      if (!gone && v.z > m - 26) {
        gone = true;
        S.say('db.move', { now: 1 });
        for (const q of S.sq.fit) if (Math.abs(q.a.m.x - v.x) < 13) q.a.go(q.a.m.x + (q.a.m.x > v.x ? 13 : -13), q.a.m.z + 2, 5.4);
      }
      // the camera lies in the trench, about eight metres from the edge it comes to: it fills the picture just as everything ends
      if (v.z > m - 14) return void S.fail('last', { ...trench(S, v), hit: Math.min(1.7, 10.5 / Math.max(4, v.driver.sp)) });
    }
    S.note('tank stopped');
    if (G.left < 1) G.left = 1;
    G.obj = [];
    S.snd.music('hush');
    S.m.far = Math.max(1, Math.round(tz(v.x) - v.z));
    S.hush = true;
    yield 1.6;
    return 'opprop';
  },
};
