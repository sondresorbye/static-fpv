// The Front Line, part 3: two drones left over the empty field, yours and Nightjar's. What it does is in nightjar.js, this is the field,
// what is said, and the picture of it in the mud.
import * as T from 'three';
import { clamp, Geo } from '../util.js';
import { Nightjar, expects, num } from './nightjar.js';
const X = 22, // m, the middle of the field, in front of the dugout
  START = 436,
  SIDE = 58, // how far out it waits
  DEEP = 334;
export const DUELNUM = { drones: [5, 4, 3] };
// the wrecks of the attack: something to hide behind, and to lead it into
const WRECKS = [['tank', 80, 338, 0.7], ['ifv', -36, 338, -0.5], ['truck', 8, 372, 1.9], ['tank', 38, 306, 2.6], ['ifv', -4, 288, 0.2], ['truck', 66, 382, -0.9], ['truck', -62, 366, 2.4], ['ifv', 112, 356, 1.2]];
export function field(S, fire = true) {
  for (const [i, [t, x, z, yaw]] of WRECKS.entries()) {
    const v = S.U.vehicle(t, x, z, yaw);
    v.quiet = v.old = true;
    v.damage(1e4, [v.x, v.y, v.z]);
    if (fire && i % 3 === 0) S.stage.burn(x, z, 0.7, undefined, 1e9, 5);
  }
}
const spot = (S) => (side) => {
  const x = X + side * SIDE,
    z = DEEP - 7;
  return [x, S.G.world.height(x, z) + 3.1, z];
};
const word = { left: 'fr2.du.left', right: 'fr2.du.right' };
export const DUEL = {
  id: 'duel',
  name: 'the empty field',
  cp: true,
  set(S) {
    S.jar = null;
    field(S);
  },
  *run(S) {
    const G = S.G,
      W = G.world;
    G.left = num(S, DUELNUM.drones);
    S.jar && S.jar.free();
    S.snd.music('hush');
    S.snd.ambience({ birds: 0, wind: 0.22, muffle: 0.1 });
    S.launch = { x: X, z: START, yaw: 0, v: 13, h: 7 };
    S.goal('Bring down Nightjar');
    let told = 0,
      hinted = false;
    const J = (S.jar = new Nightjar(S, {
      way: S.m.way,
      at: spot(S),
      to: [X, W.height(X, 392) + 9, 392],
      // it has just been past, and is in front of him
      miss: () => {
        S.snd.music('rise');
        S.hint('It is in front of you, and slow. <b>Point your nose at it</b>', 3);
      },
      take: (how) => {
        S.snd.music('hush');
        told = 0;
        if (how === 'same' || how === 'straight') S.say(how === 'same' && word[expects(S.m.way)] ? word[expects(S.m.way)] : 'fr2.du.same', { now: 1 });
      },
    }));
    S.mark(() => J.mark());
    if (!S.tries) S.say('fr2.du.here');
    let sent = -1,
      t0 = 0;
    S.go(
      (function* () {
        for (;;) {
          yield () => J.live && sent !== G.sent;
          sent = G.sent;
          t0 = S.t;
          if (!S.tries && G.sent && !told) S.say(word[expects(S.m.way)] || 'fr2.du.same', { old: 6 });
          told = 1;
          yield [() => J.s !== 'wait' || G.q.dead, 7];
          if (J.s === 'wait' && !G.q.dead && !S.told_waits) (S.told_waits = 1), S.say('fr2.du.waits', { old: 3 });
        }
      })(),
    );
    S.go(
      (function* () {
        yield () => J.s === 'hunt' && J.live && J.d < 60;
        S.snd.music('tense');
        if (!hinted) S.hint('It gets behind you. When its motor screams, <b>turn, but not the way it expects</b>', 6);
        hinted = true;
      })(),
    );
    yield () => !J.alive;
    S.wait = true;
    S.marks = [];
    S.goal('');
    S.hint('');
    S.snd.music('hush');
    S.m.jar = J.how;
    yield [() => J.down, 5];
    yield J.how === 'ram' ? 1.6 : 1.1;
    const f = new Mud(S, J);
    S.film = S.view = f;
    document.querySelector('#hud').classList.add('cut');
    yield () => S.film !== f;
    J.free();
    S.wait = false;
    return 'end';
  },
};

// ---- it lies in the mud ----
// Close to the ground beside it. A red lamp, a number in chalk on the battery: over there too somebody writes numbers on them
const NUMBER = '112';
class Mud {
  constructor(S, J) {
    this.S = S;
    this.G = S.G;
    this.J = J;
    this.t = 0;
    this.len = 11;
    this.fov = 0.36;
    const p = J.p,
      W = this.G.world,
      up = (a, r) => W.height(p[0] + Math.sin(a) * r, p[2] + Math.cos(a) * r);
    // from the side with the lowest ground in between, and the light behind it
    let b = null;
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.28,
        h = Math.max(up(a, 0.5), up(a, 0.9), up(a, 1.4)) + Math.abs(i) * 0.02;
      if (!b || h < b.h) b = { a, h };
    }
    this.a = b.a;
    J.yaw = this.a + 2.5;
    J.m.rotation.set(0.12, J.yaw, 0.1, 'YXZ');
    J.m.position.y = p[1] = Math.max(p[1], W.height(p[0], p[2]) + 0.09);
    // the propellers stand still now: two blades each, and three of them broken
    const g = new Geo().at(0, 0, 0);
    g.box(0, 0, 0, 0.13, 0.09, 0.34, '#26282a', 0.8, 0.8).box(0, 0.01, -0.22, 0.09, 0.07, 0.14, '#8d2f1c', 0.5, 0.6).box(0, 0.075, 0.03, 0.09, 0.06, 0.2, '#3a3d33');
    let i = 0;
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const r = [0.4, 1.9, 2.6, 1.1][i];
        g.at(x * 0.12, 0, z * 0.12, Math.atan2(x, z)).box(0, 0, 0.06, 0.03, 0.02, 0.24, '#191a1b').at(0, 0, 0).cyl(x * 0.21, 0.02, z * 0.21, 0.022, 0.05, '#4d4a42', 10);
        for (const e of [0, 1]) {
          const l = e ? [0.115, 0.05, 0.075, 0.03][i] : 0.115,
            q = r + e * Math.PI;
          g.at(x * 0.21 + (Math.sin(q) * l) / 2, 0.05, z * 0.21 + (Math.cos(q) * l) / 2, q).box(0, 0, 0, 0.021, 0.005, l, '#3c3b36', 0.7, 1);
        }
        i++;
      }
    J.m.geometry = g.build();
    this.chalk();
  }
  chalk() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 64);
    g.font = '600 50px "Comic Neue", "Chalkboard SE", "Segoe Print", cursive';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(226,224,214,.92)';
    g.save();
    g.translate(64, 34);
    g.rotate(-0.06);
    g.fillText(NUMBER, 0, 0);
    g.restore();
    // chalk does not reach into the cloth
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 700; i++) (g.fillStyle = `rgba(0,0,0,${0.3 + (i % 5) * 0.14})`), g.fillRect((i * 37.7) % 128, (i * 23.3) % 64, 1.6, 1.2);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    const m = new T.MeshLambertMaterial({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }),
      e = new T.Mesh(new T.PlaneGeometry(0.17, 0.085), m);
    // on the battery, which lies on top. The model is one and a half times as large as it is measured
    e.rotation.set(-Math.PI / 2, 0, -Math.PI / 2, 'XYZ');
    e.position.set(0, 0.1065, 0.03);
    e.receiveShadow = true;
    this.J.m.add(e);
    // what you only see from this close: the strap round the battery, the wires, the antenna, the mud on it
    const h = new Geo().at(0, 0, 0);
    h.box(0, 0.075, -0.045, 0.098, 0.066, 0.022, '#14130f').box(0, 0.075, 0.115, 0.098, 0.066, 0.022, '#14130f');
    h.cyl(0.03, 0.055, 0.2, 0.007, 0.12, '#7a1c14', 6, 'z').cyl(0.012, 0.05, 0.2, 0.007, 0.12, '#121212', 6, 'z');
    h.cyl(-0.035, 0.12, 0.17, 0.004, 0.2, '#0f0f0f', 6).cyl(-0.035, 0.225, 0.17, 0.009, 0.035, '#1c1c1c', 8);
    for (const x of [-1, 1]) for (const z of [-1, 1]) h.cyl(x * 0.21, 0.062, z * 0.21, 0.012, 0.022, '#a59f8d', 8);
    for (let i = 0; i < 26; i++) h.box(Math.sin(i * 7.1) * 0.17, 0.035 + (i % 3) * 0.004, Math.cos(i * 5.3) * 0.17, 0.02 + (i % 4) * 0.008, 0.012, 0.018 + (i % 3) * 0.008, i % 2 ? '#3a2e20' : '#2c2318');
    const M = new T.Mesh(h.build(), this.J.m.material);
    M.castShadow = M.receiveShadow = true;
    this.J.m.add(M);
  }
  update(dt) {
    const S = this.S,
      t0 = this.t,
      J = this.J,
      was = (a) => t0 < a && this.t >= a;
    this.t += dt;
    const t = this.t;
    // the lamp goes out: it falters first
    J.lamp = t < 4.4 ? 1 : t < 5.6 ? clamp(0.9 - (t - 4.4) * 0.55, 0, 1) * (Math.sin(t * 31) * Math.sin(t * 13) > -0.25 ? 1 : 0.15) : 0;
    if (J.lamp > 0) J.light(J.lamp * 0.45, 0.2);
    const l = this.G.fx.lights[1];
    if (l) (l.position.set(J.p[0] + Math.sin(J.yaw) * -0.75, J.p[1] + 0.16, J.p[2] + Math.cos(J.yaw) * -0.75), l.color.set(0xff1208), (l.distance = 4), (l.intensity = 0.1 * J.lamp));
    if (was(6.8)) S.say('fr2.du.alone', { now: 1 });
    if (t > this.len) this.end();
  }
  shoot(c) {
    const p = this.J.p,
      a = this.a + 0.14 - this.t * 0.02,
      r = 1.75 - Math.min(this.t, 9) * 0.05,
      x = p[0] + Math.sin(a) * r,
      z = p[2] + Math.cos(a) * r;
    c.position.set(x, Math.max(this.G.world.height(x, z) + 0.22, p[1] + 0.75), z);
    c.lookAt(p[0], p[1] + 0.06, p[2]);
    return true;
  }
  look() {}
  draw() {}
  end() {
    if (this.S.film !== this) return;
    this.S.film = this.S.view = null;
    const l = this.G.fx.lights[1];
    if (l) (l.intensity = 0), l.color.set(0xffa040);
    document.querySelector('#hud').classList.remove('cut');
  }
}
