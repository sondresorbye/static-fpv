// The Front Line: the wrecks the last attack left on the field, and the picture of Nightjar's drone in the mud. The duel itself is in passes.js.
import * as T from 'three';
import { clamp, Geo } from '../util.js';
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
// What is on the wreck and can only be seen from close by: the number in chalk, straps, wires, mud
const NUMBER = '112';
export function trim(S) {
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
    e = new T.Mesh(new T.PlaneGeometry(0.13, 0.075), m);
  // on the battery, which lies on top. The model is one and a half times as large as it is measured
  e.rotation.set(-Math.PI / 2, 0, -Math.PI / 2, 'XYZ');
  e.position.set(0, 0.1125, 0.075);
  e.receiveShadow = true;
  // what you only see from this close: the strap round the battery, the wires, the antenna, the mud on it
  const h = new Geo().at(0, 0, 0);
  h.box(0, 0.075, -0.045, 0.098, 0.066, 0.022, '#14130f').box(0, 0.075, 0.115, 0.098, 0.066, 0.022, '#14130f');
  h.cyl(0.03, 0.055, 0.2, 0.007, 0.12, '#7a1c14', 6, 'z').cyl(0.012, 0.05, 0.2, 0.007, 0.12, '#121212', 6, 'z');
  h.cyl(-0.035, 0.12, 0.17, 0.004, 0.2, '#0f0f0f', 6).cyl(-0.035, 0.225, 0.17, 0.009, 0.035, '#1c1c1c', 8);
  for (const x of [-1, 1]) for (const z of [-1, 1]) h.cyl(x * 0.21, 0.062, z * 0.21, 0.012, 0.022, '#a59f8d', 8);
  for (let i = 0; i < 26; i++) h.box(Math.sin(i * 7.1) * 0.17, 0.035 + (i % 3) * 0.004, Math.cos(i * 5.3) * 0.17, 0.02 + (i % 4) * 0.008, 0.012, 0.018 + (i % 3) * 0.008, i % 2 ? '#3a2e20' : '#2c2318');
  const M = S.stage.mesh(h, [0, 0, 0, 0]);
  S.stage.g.add(e);
  e.visible = M.visible = false;
  return [e, M];
}

// ---- it lies in the mud ----
// Close to the ground beside it. A red lamp, a number in chalk on the battery: over there too somebody writes numbers on them
export class Mud {
  // of: the film it belongs to, when it is the last picture of another one
  constructor(S, J, of) {
    this.of = of || this;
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
    J.m.geometry = S.pieces.broken; // the propellers stand still now, and most of them are broken
    J.m.scale.setScalar(1.5);
    for (const e of S.pieces.trim) (e.visible = true), J.m.add(e);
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
    if (J.lamp > 0) J.light(J.lamp * 0.5, 0.11, 1);
    const l = this.G.fx.lights[1];
    if (l) (l.position.set(J.p[0] + Math.sin(J.yaw) * -0.75, J.p[1] + 0.16, J.p[2] + Math.cos(J.yaw) * -0.75), l.color.set(0xff1208), (l.distance = 4), (l.intensity = 0.1 * J.lamp));
    if (was(6.8)) S.say('fr2.hu.alone', { now: 1 });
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
    if (this.S.film !== this.of) return;
    this.S.film = this.S.view = null;
    const l = this.G.fx.lights[1];
    if (l) (l.intensity = 0), l.color.set(0xffa040);
    document.querySelector('#hud').classList.remove('cut');
  }
}
