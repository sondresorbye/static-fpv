// The night in the opening, 26 seconds: three drones of the pilot before you, seen through their cameras. The first two take two of
// the twenty that attack. The third one meets another drone, and that one is not after the drone: it follows the signal home.
// Everything goes by one clock, t, seconds from the first picture. Where the vehicles are is a function of it, and the drones fly
// lines that are laid to meet them (path.js).
import * as T from 'three';
import { clamp, smooth, Geo } from '../util.js';
import { Flight } from './path.js';
const NIGHT = { top: [0.004, 0.006, 0.012], hor: [0.022, 0.027, 0.036], air: [0.016, 0.02, 0.026], sun: [0.55, 0.68, 1], sky: [0.6, 0.7, 1], i: 0.42, h: 0.12, fog: 0.0011, cov: 0, cum: 0, wisp: 0.35, cl: [0.3, 0.3], az: 2.2, el: 0.5, wind: 2, turb: 0.2, exp: 1, sat: 0.55 },
  R = Math.random,
  rr = (a, b) => a + R() * (b - a),
  trench = (x) => 430 + 26 * Math.sin(x * 0.006),
  // what comes: kind, x, z at t 0, metres a second
  ROWS = [
    ['tank', 4, 370, 7],
    ['ifv', -15, 366, 7],
    ['truck', -34, 323, 7],
    ['truck', 66, 352, 7.2],
    ['tank', 82, 336, 7.2],
    ['truck', -42, 300, 7.4],
    ['ifv', -56, 326, 7.6],
    ['truck', 72, 300, 7.8],
    ['truck', -66, 346, 7.4],
    ['uaz', 88, 300, 8],
    ['truck', -50, 276, 7.8],
    ['tank', 78, 270, 7.6],
    ['truck', -70, 296, 8],
    ['flatbed', 90, 262, 8],
    ['truck', -44, 252, 8],
    ['ifv', 70, 246, 8.2],
    ['truck', -60, 240, 8.2],
    ['truck', 84, 232, 8.2],
    ['tank', -48, 222, 8.2],
    ['truck', 74, 214, 8.2],
  ],
  // shells that fall round her, and none on anybody: when, x, z, how large
  SHELLS = [
    [0.3, -8, 452, 0.9],
    [0.9, 26, 448, 0.8],
    [1.6, 2.5, 456, 0.75],
    [2.3, 24, 412, 0.9],
    [2.9, -15, 417, 0.9],
    [3.6, 16, 388, 0.85],
    [4.4, 19, 366, 0.9],
    [5.0, -4, 353, 0.8],
    [5.8, -17, 357, 0.8],
    [7.9, -14, 381, 0.8],
    [9.3, -30, 396, 0.7],
    [10.4, -4, 408, 0.8],
    [11.2, 16, 446, 0.8],
  ],
  RUN = [[9.6, 390], [12, 386], [0.4, 384], [-1.5, 392], [15, 394], [-7, 388], [21, 391], [-22, 386], [26, 384], [30, 393], [-11, 394], [37, 388]],
  A = 7.0, // the first one hits
  B = 12.0, // the second
  C0 = 13, // the third is up
  PASS = 23.0, // it goes past her drone
  HOME = 24.2, // it is where the signal comes from
  END = 26.2,
  DUG = [30, 451]; // where she sits
export function night(F) {
  const { G, S } = F;
  let burnt = null,
    V, M, I, one, two, three, jar, own, left, fall, cam, beams, red, home, L0;
  const h = (x, z, a = 0) => G.world.height(x, z) + a,
    pt = (t, x, a, z) => [t, x, h(x, z, a), z],
    // where vehicle i is
    pos = (i, t) => {
      const [, x, z, s] = ROWS[i];
      return [x + 1.2 * Math.sin(t * 0.35 + i * 2), z + s * t];
    };
  // which of the three is flying, and where in its own time
  const now = (t) => (t < A + 0.75 ? [one, t, 1] : t < B + 0.95 ? [two, t, 2] : [three, t, 3]);
  return {
    len: END,
    sound: 'night',
    open() {
      F.clear();
      S.sky.start(NIGHT, { sun: NIGHT.sun, i: NIGHT.i, sky: NIGHT.sky, h: NIGHT.h, fog: NIGHT.air, d: NIGHT.fog, mist: 0, exp: NIGHT.exp, murk: 1e9, wind: NIGHT.wind, turb: NIGHT.turb });
      S.snd.ambience({ birds: 0, wind: 0.2, muffle: 0, rain: 0 });
      V = ROWS.map(([k, x, z], i) => {
        const v = G.units.vehicle(k, x, z, 0);
        v.i = i;
        v.phase = i * 1.7;
        return v;
      });
      // nine of us, in a trench that was dug for thirty
      for (let i = 0; i < 9; i++) {
        const x = -10 + i * 6.2 + rr(-1, 1),
          m = G.units.man(x, trench(x), { trench: 1, own: 1 });
        m.yaw = Math.PI + rr(-0.3, 0.3);
        m.pose = m.s = 'aim';
        if (i % 3 === 1) m.goes = [i < 5 ? 3.6 : -3.4, 3 + i * 0.3]; // to where he is needed: metres a second, and until when
      }
      M = G.units.men.slice();
      // and theirs, who run between the vehicles
      I = RUN.map(([x, z]) => {
        const m = G.units.man(x, z, {});
        m.yaw = 0;
        m.pose = m.s = 'run';
        m.pace = rr(4, 4.9);
        return m;
      });
      S.stage.lens = 1.5; // tracers may cross close to her camera
      F.shells = SHELLS.slice();
      dugout();
      beams = light(S.stage);
      red = false;
      home = left = false;
      const tk = pos(2, A),
        t2 = pos(0, B),
        q2 = pos(0, B - 0.5);
      one = new Flight(
        [pt(0, 13, 7, 508), pt(1.3, 10, 4.2, 473), pt(2.6, 7, 2.6, 437), pt(3.7, 6.5, 2.1, 407), pt(4.7, 8, 2.2, 381), pt(5.3, 3, 2.6, 368.5), pt(5.9, -9, 2.4, 367), pt(6.5, -21, 2.1, 370), [A, tk[0] + 3.3, h(tk[0], tk[1], 1.7), tk[1]]],
        { tilt: 34, seed: 1 },
      );
      two = new Flight(
        // past what the first one did, after the others from behind, and a hook to the left
        [pt(7.6, -29, 3.4, 341), pt(8.7, -29.2, 2.6, 370), pt(9.5, -30.5, 2.3, 392), pt(10.4, -25, 2.1, 416.5), pt(11.3, -11, 2, 436.5), [B, t2[0], h(t2[0], t2[1], 1.75), t2[1] - 5.4]],
        { tilt: 30, seed: 4 },
      );
      const wx = t2[0], // what is left of the tank
        wz = t2[1];
      three = new Flight(
        [pt(12.8, 45, 2.6, 474), pt(14.6, 31, 2.2, 469), pt(16.4, 22.5, 2, 465.5), pt(18.4, 16.5, 1.9, 464.5), pt(20, 12.4, 1.9, 465.6), pt(21, 9, 1.9, 467), pt(22, 5.8, 1.9, 468.2), pt(23.2, 3.2, 2, 468.9), pt(HOME + 0.15, 2.4, 2.1, 469.1), pt(HOME + 1, 2.2, 2.1, 469.2)],
        {
          tilt: -7,
          seed: 7,
          aim: [
            [12.8, 10, 0, 462],
            [16, 4, 0, 456],
            [18.5, 3, 0, 455],
            [20.2, 1, 0, 460],
            [21.2, -2.4, 0, 463.4],
            [22.4, -2.8, 0, 463.8],
            [PASS + 0.12, 4, 0, 461],
            [PASS + 0.5, 17, 0, 459],
            [HOME + 1, 31, 0, 451],
          ],
        },
      );
      fall = null;
      jar = G.threats.fx.hunter.clone();
      jar.visible = false;
      S.stage.g.add(jar);
      // it hangs behind the wreck, listens for a moment, and goes
      const by = three.at(PASS).p; // a hand's width from her camera
      own = new Flight(
        [pt(16, -2, 1.1, 451), pt(17.1, -1.5, 2.7, 451.5), pt(18.1, -2.5, 1.1, 452), pt(19.7, -4.6, 1.3, 458), pt(21, -3.3, 1.75, 463.5), pt(22, -3.5, 1.85, 463.6), pt(22.5, -3.2, 1.9, 464.2), [PASS, by[0] + 0.1, by[1] + 0.36, by[2] - 0.5], pt(23.4, 11, 2.6, 465.5), pt(23.8, 20.5, 2.3, 458.5), [HOME, DUG[0] - 1.5, h(...DUG, 0.9), DUG[1] + 0.4]],
        {
          tilt: 0,
          seed: 9,
          aim: [
            [16, 22, 0, 465],
            [20, 8, 0, 466],
            [22.5, 2.5, 0, 469],
            [PASS, 14, 0, 466],
            [23.4, 26, 0, 454],
            [HOME, 60, 0, 440],
          ],
        },
      );
      F.wreck = [wx, wz];
      L0 = G.fx.lights.map((l) => [l.color.clone(), l.distance]);
      S.sky.flare(-70, 300, { up: 52, life: 20, k: 0.13, core: 1 });
      G.warm();
    },
    cues: [
      [0.8, F.say('in.twenty')],
      [3.0, F.say('in.three')],
      // the light comes on over everything, and goes across, so that the shadows run
      [0.1, () => S.sky.flare(-26, 392, { up: 38, life: 5.2, k: 0.34, core: 1, dx: 9, dz: -2 })],
      [6.2, () => S.sky.flare(-6, 402, { up: 34, life: 6, k: 0.3, core: 1, dx: -8, dz: 3 })],
      [A - 0.05, () => boom(2)],
      [A + 0.35, F.say('db.m.n1')],
      [8.4, F.say('in.behind')],
      [8.0, () => S.stage.fireball(pos(2, A)[0], h(...pos(2, A), 1.4), pos(2, A)[1], 0.9)], // its tank goes when the next one comes past
      [B - 0.05, () => boom(0)],
      [B + 0.35, F.say('db.m.n2')],
      [16.8, F.say('in.alone')],
      [20.0, F.say('ll.yes')],
      [HOME, () => hitHome()],
      [HOME + 0.75, F.say('in.magpie')],
    ],
    step(t, dt) {
      const X = G.threats.fx,
        [f, , n] = now(t);
      X.begin();
      for (const v of V) {
        if (!v.alive) {
          if (v.toss) v.update(dt);
          continue;
        }
        const [x, z] = pos(v.i, t),
          b = pos(v.i, t + 0.1);
        v.x = x;
        v.z = z;
        v.yaw = Math.atan2(b[0] - x, b[1] - z);
        v.v = ROWS[v.i][3];
        v.place();
        v.o.position.y += 0.03 * Math.sin(t * 9 + v.phase) * Math.sin(t * 5.3 + v.phase);
        v.dust += dt * v.v;
        if (v.dust > 2.4) (v.dust = 0), G.fx.emit(v.x + rr(-1, 1), v.y + 0.4, v.z - 3, rr(-0.5, 0.5), 0.8, -1, 0.8, rr(2.6, 4), 2.8, [0.3, 0.26, 0.2], [0.34, 0.3, 0.24], 0.32, { drag: 0.8 });
      }
      fire(t, dt);
      people(t, dt);
      while (F.shells[0] && t >= F.shells[0][0]) {
        const [, x, z, k] = F.shells.shift();
        G.fx.blast(x, h(x, z, 0.2), z, k);
        G.snd.boom(Math.hypot(x - cam?.p[0] || 0, z - cam?.p[2] || 0), k);
      }
      G.units.soldiers.update(G.units.men, dt, { active: false });
      // the camera
      const s = f.at(clamp(t, f.t0, f.t1));
      cam = { p: s.p, q: s.cam, n, sp: s.sp, om: s.om, v: s.v };
      if (t > HOME + 0.1) drop(t, dt, s);
      // the other one
      jar.visible = t > 16 && t < HOME;
      if (jar.visible) {
        const j = own.at(t);
        jar.position.set(...j.p);
        jar.quaternion.copy(j.q);
        eyes(j, t);
        const d = Math.hypot(j.p[0] - cam.p[0], j.p[1] - cam.p[1], j.p[2] - cam.p[2]);
        if (!left && t > PASS - 0.04) (left = true), S.snd.noise(...cam.p, 1700, 420, 0.42, 1.1, 'bandpass', 1.4, 40);
        const near = own.at(t + 0.05),
          c = (d - Math.hypot(near.p[0] - cam.p[0], near.p[1] - cam.p[1], near.p[2] - cam.p[2])) / 0.05;
        G.threats.snd.hunter(clamp(0.98 - d / 75, 0, 1), clamp(1.2 + j.om * 0.5 + c * 0.006, 0.7, 2.1), G.threats.pan(...j.p));
      } else if (t > 14.5 && t < 16) G.threats.snd.hunter(0.16 + 0.05 * (t - 14.5), 0.98 + 0.03 * Math.sin(t * 2), -0.5);
      else G.threats.snd.hunter(0, 1, 0);
      lamps(t);
      S.stage.update(dt);
      X.end();
      // over the field with the third one it has gone quiet: only the last two of them are heard, on their way south
      F.engines = V.filter((v) => v.alive && (t < C0 || v.i > 17));
      const w = dead(t) ? 0 : cam.om * 2500;
      F.motors = { om: [w, w * 1.01, w * 0.985, w * 1.015], eff: [1, 1, 1, 1], speed: cam.sp, wash: 0, id: 'five' };
      F.hiss = { v: signal(t) };
    },
    shoot(c, t) {
      if (!cam) return;
      c.position.set(...cam.p);
      c.quaternion.copy(cam.q);
      // the blow of air when it goes past
      const k = Math.exp(-Math.max(0, t - PASS) * 5) * (t > PASS - 0.05 ? 1 : 0);
      if (k > 0.01) c.quaternion.multiply(new T.Quaternion().setFromEuler(new T.Euler(0.09 * k * Math.sin(t * 61), 0.07 * k * Math.sin(t * 47), 0.2 * k * Math.sin(t * 38))));
      c.position.y = Math.max(c.position.y, h(c.position.x, c.position.z, 0.16));
    },
    pic(t) {
      return { mode: 0, diag: t < B + 0.95 ? 0.92 : 0.86, curve: 1, osd: snow(t) < 0.6 ? (dt, hz) => osd(t, dt, hz) : null };
    },
    look(u, t) {
      const n = snow(t);
      u.an.value = 0.5;
      u.q.value = signal(t);
      u.air.value.set(n, n * 0.5, 0, 0.3 + (t % 1) * 0.01);
      u.dark.value = 1 - smooth(0.02, 0.12, t);
      u.expo.value *= 1.05;
      // two lamps are all there are in the game: one for what burns, one for the red eyes. A blast may borrow them
      const [a, b] = G.fx.lights,
        w = t > B ? F.wreck : t > A ? pos(2, A) : null;
      if (w && !a.t) near(a, w), a.color.set(0xff8038), (a.distance = 60), (a.intensity = 105 * (0.8 + 0.2 * Math.sin(t * 13) * Math.sin(t * 7.7)));
      if (red && !b.t) b.position.set(...red.p), b.color.set(0xff1208), (b.distance = 22), (b.intensity = red.k);
    },
    close() {
      G.threats.snd.hunter(0, 1, 0);
      G.fx.lights.forEach((l, i) => L0 && ((l.intensity = l.t = 0), l.color.copy(L0[i][0]), (l.distance = L0[i][1])));
      F.engines = F.motors = null;
      if (burnt) burnt[0].color.copy(burnt[1]), (burnt = null);
    },
  };
  // The fire lights the ground round it and the side of the wreck that is turned to her, so it is never only a black shape
  function near(a, w) {
    const x = cam ? cam.p[0] - w[0] : 0,
      z = cam ? cam.p[2] - w[1] : 1,
      d = Math.max(1, Math.hypot(x, z));
    a.position.set(w[0] + (x / d) * 6.5, h(...w, 3.3), w[1] + (z / d) * 6.5);
  }
  // ---- what happens ----
  function dead(t) {
    return (t > A && t < A + 0.75) || (t > B && t < B + 0.95) || t > HOME + 0.1;
  }
  function signal(t) {
    if (t < A) return 0.97 - 0.25 * smooth(A - 1.2, A, t);
    if (t < B) return 0.96 - 0.3 * smooth(B - 1, B, t);
    return t > PASS - 0.6 && t < PASS + 0.35 ? 0.55 : 0.93;
  }
  // static over the picture: between two drones, and at the end
  function snow(t) {
    if (t > A + 0.05 && t < A + 0.95) return t < A + 0.7 ? 1 : 1 - (t - A - 0.7) / 0.25;
    if (t > B + 0.05 && t < B + 1.2) return t < B + 0.9 ? 1 : 1 - (t - B - 0.9) / 0.3;
    if (t > HOME + 1.25) return Math.min(1, (t - HOME - 1.25) * 9);
    return 0;
  }
  function boom(i) {
    const v = V[i];
    v.damage(1e4, [v.x, v.y, v.z]);
    // burnt steel that shows its sides in the light of the fire. All wrecks share it, so it is set back in close()
    if (!burnt) (burnt = [v.hull.material, v.hull.material.color.clone()]), burnt[0].color.setRGB(0.12, 0.1, 0.088);
    G.snd.crash();
    S.note('intro hit ' + i);
  }
  function hitHome() {
    const [x, z] = DUG;
    G.fx.blast(x, h(x, z, 0.5), z, 0.55);
    S.stage.flash(x - 1.3, h(x, z, 0.9), z + 0.6, 2.4);
    G.snd.boom(48, 0.7);
    home = true;
    S.note('intro home');
  }
  // Nobody holds the sticks any more: the motors stop, and it falls where it was
  function drop(t, dt, s) {
    if (!fall) fall = { p: s.p.slice(), v: s.v.slice(), q: s.cam.clone(), w: [0.5, 0.3, 1.5], up: 0 };
    const f = fall,
      y = h(f.p[0], f.p[2], 0.17);
    f.v[1] -= 9.8 * dt;
    for (let i = 0; i < 3; i++) f.p[i] += f.v[i] * dt;
    if (f.p[1] < y) {
      f.p[1] = y;
      if (f.v[1] < -1) G.snd.burst(1, 1, 900, 0.16, 0.7);
      f.v = [f.v[0] * 0.3, f.v[1] < -1 ? -f.v[1] * 0.25 : 0, f.v[2] * 0.3];
      f.w = f.w.map((w) => w * 0.25);
    }
    f.q.multiply(new T.Quaternion().setFromEuler(new T.Euler(f.w[0] * dt, f.w[1] * dt, f.w[2] * dt)));
    cam.p = f.p;
    cam.q = f.q;
    cam.sp = Math.hypot(...f.v);
  }
  // rounds both ways, as long as there is somebody to fire at
  function fire(t, dt) {
    const st = S.stage;
    F.g = (F.g || 0) - dt;
    if (F.g > 0) return;
    F.g = t < B ? rr(0.02, 0.06) : rr(0.12, 0.5);
    // somebody has seen her, or fires at the noise. It goes past in front of the camera
    if (t < B && cam && R() < 0.4) {
      const near = V.filter((v) => v.alive && v.type !== 'truck' && Math.hypot(v.x - cam.p[0], v.z - cam.p[2]) > 14),
        g = near[(R() * near.length) | 0],
        k = 0.12 + Math.hypot(g.x - cam.p[0], g.z - cam.p[2]) / 560;
      st.flash(g.x, g.y + 2.5, g.z + 2, 0.7);
      for (let i = 0; i < 2; i++) st.shot(g.x, g.y + 2.5, g.z + 2, cam.p[0] + cam.v[0] * k + rr(-3, 3), cam.p[1] + rr(-0.6, 1.8), cam.p[2] + cam.v[2] * k + rr(-3, 3), 0);
      return;
    }
    const v = V[(R() * 12) | 0];
    if (!v.alive || v.z > 520) return;
    if (R() < 0.45 && v.z < trench(v.x) - 14) {
      const m = M[(R() * 9) | 0];
      st.flash(m.x, m.y + 1.5, m.z - 0.9, 0.35);
      st.shot(m.x, m.y + 1.5, m.z - 0.9, v.x + rr(-1.5, 1.5), v.y + rr(0.8, 2.2), v.z, 1);
    } else if (v.type !== 'truck' || R() < 0.4) {
      const x = -10 + rr(-8, 60),
        a = v.z < trench(v.x) ? 1 : R() < 0.5 ? 1 : -1,
        z = a > 0 ? Math.max(trench(x), v.z + 30) : v.z - 40;
      st.flash(v.x, v.y + 2.5, v.z + 2.6 * a, 0.7);
      for (let i = 0; i < 3; i++) st.shot(v.x, v.y + 2.5, v.z + 2.6 * a, x + rr(-2, 2), h(x, z) + rr(0, 1.6), z, 0);
    }
  }
  function people(t, dt) {
    for (const m of M) {
      if (!m.goes) continue;
      const run = t < m.goes[1];
      m.pose = m.s = run ? 'run' : 'aim';
      if (!run) m.yaw = Math.PI;
      else {
        m.x += m.goes[0] * dt;
        m.z = trench(m.x);
        m.yaw = m.goes[0] > 0 ? Math.PI / 2 : -Math.PI / 2;
        m.y = h(m.x, m.z);
      }
    }
    for (const m of I) {
      m.hide = t > A; // the next two see other parts of the field
      if (m.hide) continue;
      if (m.z < trench(m.x) - 16) {
        m.z += m.pace * dt;
        m.y = h(m.x, m.z);
      } else m.pose = m.s = 'aim';
      if (R() < dt * 2.5) {
        S.stage.flash(m.x, m.y + 1.3, m.z + 0.8, 0.35);
        S.stage.shot(m.x, m.y + 1.3, m.z + 0.8, m.x + rr(-6, 6), h(m.x, trench(m.x), 0.6), trench(m.x), 0);
      }
    }
  }
  // ---- light ----
  function lamps(t) {
    const g = S.sky.glow;
    for (const v of V) {
      if (!v.alive || v.type === 'uaz') continue;
      const a = Math.sin(v.yaw),
        b = Math.cos(v.yaw),
        l = v.d.size[2] / 2 + 0.05,
        w = v.d.size[0] * 0.36;
      for (const e of [-w, w]) {
        const p = [v.x + a * l + b * e, v.y + 1.05, v.z + b * l - a * e];
        g.add(...p, 0.15, [3, 2.6, 1.9], 0.4);
        g.add(...p, 0.8, [0.09, 0.075, 0.05], 0.3);
        g.add(v.x - a * l + b * e, v.y + 1, v.z - b * l - a * e, 0.07, [0.5, 0.05, 0.02], 0.4);
      }
    }
    beams(V, h, cam.p);
    if (!home) g.add(DUG[0] - 1.2, h(...DUG, 1), DUG[1] + 1.75, 0.5, [0.35, 0.2, 0.07], 0.5); // light through the blanket in her door
    if (!jar.visible) red = false;
  }
  function eyes(j, t) {
    const g = S.sky.glow,
      f = new T.Vector3(),
      // Behind the wreck there are two small points, once, for half a second. Whoever sees them has seen the film before. They grow when it comes
      d = Math.hypot(j.p[0] - cam.p[0], j.p[1] - cam.p[1], j.p[2] - cam.p[2]),
      k = 0.3 + 0.7 * smooth(20.6, 22.4, t),
      halo = smooth(9, 2, d);
    for (const e of [-0.085, 0.085]) {
      f.set(e, 0.0, -0.46).applyQuaternion(j.q);
      const p = [j.p[0] + f.x, j.p[1] + f.y, j.p[2] + f.z];
      g.add(...p, 0.036, [11 * k, 0.6 * k, 0.2 * k], 0.15);
      if (halo) g.add(...p, 0.16, [0.4 * halo, 0.01 * halo, 0.005 * halo], 0.15);
    }
    // and one behind, so that it can be followed home
    f.set(0, 0.05, 0.42).applyQuaternion(j.q);
    g.add(j.p[0] + f.x, j.p[1] + f.y, j.p[2] + f.z, 0.06, [9, 0.5, 0.18], 0.1);
    g.add(j.p[0] + f.x, j.p[1] + f.y, j.p[2] + f.z, 0.3, [0.3, 0.008, 0.004], 0.1);
    f.set(0, 0, -0.9).applyQuaternion(j.q);
    red = { p: [j.p[0] + f.x, j.p[1] + f.y + 0.1, j.p[2] + f.z], k: 11 * smooth(20.4, 22, t) };
  }
  // a roof of logs with earth on it, a door with a blanket, and two antennas: this is what it finds
  function dugout() {
    const [x, z] = DUG,
      y = h(x, z),
      g = new Geo().at(x, y, z);
    g.box(0, 0.75, 0, 5.4, 1.5, 3.2, '#4b4230', 0.72, 0.6);
    for (let i = 0; i < 7; i++) g.cyl(-2.1 + i * 0.7, 1.38, 1.5, 0.13, 0.7, '#5a4933', 8, 'z');
    g.box(-1.2, 0.62, 1.52, 0.95, 1.25, 0.12, '#1a1712').box(-1.2, 0.6, 1.6, 0.8, 1.15, 0.03, '#5b4c34');
    for (const [a, l] of [[1.4, 4.6], [2.1, 3.6]]) g.cyl(a, 1.3 + l / 2, -0.4, 0.028, l, '#2b2b28', 6).cyl(a, 1.4 + l, -0.4, 0.07, 0.34, '#1f1f1e', 8);
    S.stage.mesh(g);
  }
  function osd(t, dt, hz) {
    const n = cam.n,
      s = t - [0, 7.6, 12.8][n - 1],
      c = [DUG[0] - cam.p[0], DUG[1] - cam.p[2]],
      f = new T.Vector3(0, 0, -1).applyQuaternion(cam.q),
      lost = t > HOME + 0.1,
      E = (F.q ||= { f: { cells: 4 } });
    Object.assign(E, { speed: cam.sp, vbat: 16.1 - s * 0.05 - (n === 3 ? 0.4 : 0), amps: lost ? 0 : 8 + 95 * cam.om ** 3, used: s * 0.012 });
    G.osd.draw(dt, {
      q: E,
      link: { c: lost ? 0 : signal(t), rssi: lost ? -130 : Math.round(-54 - 30 * (1 - signal(t))) },
      time: t,
      mode: 'ACRO',
      clock: '0' + ((s / 60) | 0) + ':' + String((s | 0) % 60).padStart(2, '0'),
      alt: Math.max(0, cam.p[1] - h(cam.p[0], cam.p[2])),
      home: Math.hypot(...c),
      homeA: Math.atan2(c[0], -c[1]) - Math.atan2(f.x, -f.z),
      thr: lost ? 0 : cam.om * 0.9,
      warn: lost ? [['FAILSAFE', 1]] : [],
      hz,
      cam: null,
      note: null,
      extra: null,
    });
  }
}
// The light of the headlamps on the ground. It is a sheet that lies on the grass and makes what is under it brighter, as a lamp
// does, so it costs no light in the shaders. The eight nearest have one
function light(st) {
  const N = 9,
    W = 5,
    K = 8,
    P = new Float32Array(K * N * W * 3),
    U = new Float32Array(K * N * W * 2),
    I = [];
  for (let k = 0; k < K; k++)
    for (let i = 0; i < N; i++)
      for (let j = 0; j < W; j++) {
        const o = (k * N + i) * W + j;
        U[o * 2] = (j / (W - 1)) * 2 - 1;
        U[o * 2 + 1] = i / (N - 1);
        if (i < N - 1 && j < W - 1) I.push(o, o + 1, o + W, o + 1, o + W + 1, o + W);
      }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage));
  g.setAttribute('uv', new T.BufferAttribute(U, 2));
  g.setIndex(I);
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.DstColorFactor,
      blendDst: T.OneFactor,
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec2 u; void main(){ float x=abs(u.x), l=min(1.,abs(x-.32)*1.5), k=(1.-smoothstep(.55,1.,x))*(1.-.5*l)*smoothstep(0.,.09,u.y)*pow(max(0.,1.-u.y),1.7); gl_FragColor=vec4(vec3(26.,21.5,14.)*k,1.); }',
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 2;
  st.g.add(m);
  return (V, h, c) => {
    const l = V.filter((v) => v.alive && v.type !== 'uaz')
      .map((v) => [Math.hypot(v.x - c[0], v.z + 10 - c[2]), v])
      .sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < K; k++) {
      const v = l[k] && l[k][1];
      for (let i = 0; i < N; i++)
        for (let j = 0; j < W; j++) {
          const o = ((k * N + i) * W + j) * 3;
          if (!v) {
            P[o] = P[o + 1] = P[o + 2] = 0;
            continue;
          }
          const d = v.d.size[2] / 2 + 1.4 + 25 * (i / (N - 1)) ** 1.5,
            s = ((j / (W - 1)) * 2 - 1) * (1.5 + d * 0.2),
            a = Math.sin(v.yaw),
            b = Math.cos(v.yaw),
            x = v.x + a * d + b * s,
            z = v.z + b * d - a * s;
          P[o] = x;
          P[o + 1] = h(x, z, 0.1);
          P[o + 2] = z;
        }
    }
    g.attributes.position.needsUpdate = true;
  };
}
