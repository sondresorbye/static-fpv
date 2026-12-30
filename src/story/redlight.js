// The red light: Nightjar when it only watches. A small dark drone with a red lamp and a motor a little out of tune with yours. It never
// attacks here and nobody can hit it: come close and it leaves. Where it fights you, other files fly it.
//   S.red = new RedLight(S);              made with the scene, not seen yet
//   S.red.show([x, y, z])                 it hangs there and looks at you. o.sit: it stands on something, motor off. o.dim: less glow round the lamp, for far away
//   S.red.fly((t) => [x, y, z])           it follows a path, t seconds from now
//   S.red.go([x, y, z])                   it leaves in that direction, and is gone after a few seconds
import * as T from 'three';
import { clamp } from '../util.js';
const SHY = 26, // m: closer than this and it leaves
  AWAY = 7, // s until it is gone
  FAST = 24, // m/s when it leaves
  D = new T.Vector3();
export class RedLight {
  constructor(S) {
    const h = S.G.threats.fx.hunter; // the same drone as every hunter, so nothing new has to be made ready
    h.geometry.keep = true;
    this.S = S;
    this.o = new T.Mesh(h.geometry, h.material);
    this.o.scale.copy(h.scale);
    this.o.castShadow = true;
    this.o.visible = false;
    // the glass of the lamp. The glow alone turns pink against a pale sky
    this.lamp = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(1.1, 0.008, 0.004), fog: false }));
    this.o.add(this.lamp);
    S.stage.g.add(this.o);
    this.mode = '';
    this.met = false; // he has flown at it, and it left
    this.p = [0, 0, 0];
    this.v = [0, 0, 0];
    this.yaw = 0;
    S.stage.moves.push((dt) => (this.step(dt), false));
  }
  get on() {
    return this.mode !== '';
  }
  // there for him to see: hanging or on its way, not leaving
  get here() {
    return this.on && this.mode !== 'go';
  }
  show(at, o = {}) {
    this.at = at;
    this.sit = !!o.sit;
    this.dim = o.dim || 1;
    this.begin('hang', at);
  }
  fly(path) {
    this.path = path;
    this.sit = false;
    this.begin('fly', path(0));
  }
  begin(mode, p) {
    if (!this.on) (this.p = p.slice()), (this.v = [0, 0, 0]);
    this.mode = mode;
    this.t = 0;
    this.o.visible = true;
  }
  go(dir) {
    if (!this.here) return;
    const l = Math.hypot(...dir) || 1;
    this.dir = dir.map((c) => c / l);
    this.sit = false;
    this.mode = 'go';
    this.t = 0;
  }
  hide() {
    if (!this.on) return;
    this.mode = '';
    this.o.visible = false;
    this.sound(0, 1);
  }
  // the hunter that is after him has the same motor, and it goes first
  sound(k, f) {
    const T = this.S.G.threats;
    if (!T.air.h) T.snd.hunter(k, f, k ? T.pan(...this.p) : 0);
  }
  step(dt) {
    if (!this.on || !dt) return;
    const S = this.S,
      G = S.G,
      q = G.q,
      p = this.p,
      v = this.v,
      v0 = v.slice();
    this.t += dt;
    if (this.mode === 'go') {
      if (this.t > AWAY) return this.hide();
      const k = Math.min(1, dt * 1.6);
      for (let i = 0; i < 3; i++) (v[i] += (this.dir[i] * FAST - v[i]) * k), (p[i] += v[i] * dt);
    } else {
      const to = this.mode === 'fly' ? this.path(this.t) : this.at,
        t = S.t,
        sway = this.sit ? [0, 0, 0] : [Math.sin(t * 0.9) * 0.16, Math.sin(t * 1.7) * 0.1, Math.cos(t * 0.7) * 0.16];
      for (let i = 0; i < 3; i++) {
        const n = to[i] + sway[i];
        v[i] = (n - p[i]) / dt;
        p[i] = n;
      }
      const d = q.dead ? 1e9 : Math.hypot(q.p[0] - p[0], q.p[1] - p[1], q.p[2] - p[2]);
      if (d < SHY) {
        this.met = true;
        S.note('red light leaves');
        this.go([p[0] - q.p[0], 9 + Math.abs(p[1] - q.p[1]), p[2] - q.p[2]]);
      }
    }
    // it looks at him, or at the camera when he has no drone. On its way it looks where it goes
    const o = this.o,
      c = G.cam.position,
      e = q.dead ? [c.x, c.y, c.z] : q.p,
      far = Math.hypot(v[0], v[2]) > 3,
      want = far ? Math.atan2(-v[0], -v[2]) : Math.atan2(p[0] - e[0], p[2] - e[2]),
      turn = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
    this.yaw += clamp(turn, -2.5 * dt, 2.5 * dt);
    const cy = Math.cos(this.yaw),
      sy = Math.sin(this.yaw),
      a = [0, 1, 2].map((i) => clamp((v[i] - v0[i]) / dt, -12, 12)),
      sp = Math.hypot(v[0], v[2]);
    this.tilt = this.tilt || [0, 0];
    this.tilt[0] += (clamp(sp * 0.03 - (a[0] * sy + a[2] * cy) * 0.03, -0.4, 0.9) - this.tilt[0]) * Math.min(1, dt * 5);
    this.tilt[1] += (clamp((a[0] * cy - a[2] * sy) * 0.05, -0.7, 0.7) - this.tilt[1]) * Math.min(1, dt * 5);
    o.position.set(p[0], p[1], p[2]);
    o.rotation.set(-this.tilt[0], this.yaw, -this.tilt[1], 'YXZ');
    // the lamp: small, but never smaller in the picture than a point one can find
    D.set(p[0], p[1], p[2]);
    const d = D.distanceTo(c),
      w = S.view ? 1 : 3.4, // the camera of the drone sees wide, and everything in it is small
      k = 0.86 + 0.14 * Math.sin(S.t * 6.1);
    this.lamp.position.set(0, 0.12, -0.3).divide(o.scale);
    this.lamp.scale.setScalar(clamp(d * 0.0024 * w, 0.05, 1.2) / o.scale.x);
    D.set(0, 0.12, -0.3).applyQuaternion(o.quaternion).add(o.position);
    S.sky.glow.add(D.x, D.y, D.z, clamp(d * 0.0075 * w * (this.dim || 1), 0.16, 4), [(w > 1 ? 1.5 : 2.6) * k, 0.07 * k, 0.03 * k], 0.25);
    this.sound(this.sit ? 0 : clamp(0.8 - d / 130, 0, 0.8), 0.72 + sp / 60);
  }
}
