// The rail car: a small armoured car on the other track, with a searchlight on a mast and two barrels under it. It is faster than the train,
// and looks through wherever the train is low. What the light falls on it can shoot at. It is afraid of the dark like everybody else:
// outside the beam it sees nothing. Only real shadow counts, so a wagon with walls hides him, and a flat one does not.
import * as T from 'three';
import { clamp, Geo } from '../util.js';
import { TYPES } from '../units.js';
import { rr } from './stage.js';
const GREY = '#474b47',
  GREY2 = '#3c403c',
  DARK = '#1f2123',
  MAST = 5.15, // the lamp, over the rails: higher than any roof, so that it reaches down the bank on the other side
  CONE = 0.14, // half the angle of the beam, in radians
  REACH = 170,
  R = 2.1; // the free track
TYPES.railcar = {
  hp: 30,
  name: 'Rail car',
  size: [2.4, 2.9, 5.6],
  pts: 220,
  range: REACH,
  gun: 1,
  wpn: 'cannon',
  boom: 1.6,
  make(h, t) {
    // frame, wheels, sloping sides, an open top with a rail
    h.box(0, 0.8, 0, 2.3, 0.36, 5.6, DARK).box(0, 1.55, 0, 2.5, 1.2, 5.2, GREY, 0.88, 0.94).box(0, 2.18, -1.2, 2.24, 0.1, 2.4, GREY2);
    for (const s of [-1, 1]) {
      for (const z of [-1.6, 1.6]) h.cyl(s * 0.76, 0.46, z, 0.46, 0.12, '#3a332c', 14, 'x').cyl(s * 0.7, 0.46, z, 0.51, 0.03, '#6f6a63', 14, 'x');
      h.box(s * 1.2, 1.7, 0.6, 0.06, 0.16, 0.8, '#0e0f10').box(s * 1.24, 1.2, 0, 0.1, 0.5, 4.6, GREY2).cyl(s * 0.8, 1.0, 2.75, 0.13, 0.12, '#f3e6bf', 10, 'z');
      for (let i = 0; i < 6; i++) h.box(s * 1.17, 2.12, -2.2 + i * 0.86, 0.05, 0.05, 0.05, '#626760');
    }
    // the mast
    for (const [x, z] of [[-0.4, 0], [0.4, 0], [0, -0.45]]) h.box(x * 0.8, 3.15, z + 0.5, 0.08, 2.2, 0.08, '#54575a', 1, 1);
    for (let k = 0; k < 4; k++) h.box(0, 2.45 + k * 0.5, 0.4, 0.66, 0.05, 0.45, '#54575a');
    // what turns: gun, lamp, the man's plate
    t.cyl(0, 0, 0, 0.62, 0.12, GREY2, 14).box(0, 0.42, 0.42, 1.3, 0.8, 0.07, GREY).box(0, 0.3, -0.1, 0.4, 0.4, 0.7, '#2b2e2f');
    for (const s of [-1, 1]) t.cyl(s * 0.2, 0.34, 1.35, 0.045, 1.9, DARK, 7, 'z').cyl(s * 0.2, 0.34, 2.3, 0.075, 0.2, DARK, 7, 'z').box(s * 0.62, 0.95, -0.05, 0.07, 1.1, 0.12, GREY2);
    t.cyl(0, 0.98, 0, 0.44, 0.62, GREY2, 16, 'z').cyl(0, 0.98, 0.33, 0.4, 0.04, '#fff3d2', 16, 'z');
  },
  ty: MAST - 0.98,
};
export class RailCar {
  // d: metres in front of the middle of the train's own place `off`, see to()
  constructor(tr, o = {}) {
    const S = (this.S = tr.S);
    this.tr = tr;
    this.s = o.s;
    this.v = tr.v;
    this.goal = o.goal || (() => tr.s - 60);
    this.look = o.look || null;
    this.lit = 0; // seconds he has been in the light
    this.t = 0;
    this.hot = false;
    const v = (this.u = S.U.vehicle('railcar', 0, 0, 0));
    v.update = (dt, dr) => this.aim(dt, dr);
    v.damage = (n, p) => this.hurt(n, p);
    v.toss = null;
    this.yaw = o.yaw ?? -1.2;
    this.dip = 0.1;
    // the light itself, and the air it shines through
    const l = (this.lamp = new T.SpotLight(0xfff0dc, 0, REACH, CONE * 1.25, 0.45, 0.75));
    l.castShadow = true;
    l.shadow.mapSize.set(1024, 1024);
    l.shadow.camera.near = 1.5;
    l.shadow.camera.far = 42;
    l.shadow.bias = -0.002;
    S.stage.g.add(l, l.target);
    const n = 48,
      p = [],
      a = [];
    for (let i = 0; i < n; i++) for (const [e, z] of [[i, 0], [i, 1], [i + 1, 1], [i, 0], [i + 1, 1], [i + 1, 0]]) {
      const f = (e / n) * Math.PI * 2,
        r = z ? Math.tan(CONE) * 70 : 0.34;
      p.push(Math.cos(f) * r, Math.sin(f) * r, z * 70);
      a.push(z);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('k', new T.Float32BufferAttribute(a, 1));
    this.beam = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        uniforms: { a: { value: 0 } },
        vertexShader: 'attribute float k; varying float d; varying vec3 n,e; void main(){ d=k; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*vec3(position.xy/max(length(position.xy),.001),0.); e=-p.xyz; gl_Position=projectionMatrix*p; }',
        fragmentShader: 'uniform float a; varying float d; varying vec3 n,e; void main(){ float f=abs(dot(normalize(n),normalize(e))); gl_FragColor=vec4(vec3(1.,.86,.6)*a*pow(max(0.,1.-d),1.7)*smoothstep(0.,.75,f)*smoothstep(1.,14.,length(e)),1.); }',
      }),
    );
    this.beam.frustumCulled = false;
    this.beam.renderOrder = 6;
    S.stage.g.add(this.beam);
    this.place();
  }
  get alive() {
    return this.u.alive;
  }
  // the lamp, in the world
  eye() {
    const u = this.u,
      a = u.yaw + u.tur.rotation.y;
    return [u.x + Math.sin(a) * 0.4, u.y + MAST, u.z + Math.cos(a) * 0.4];
  }
  place() {
    const u = this.u,
      L = this.tr.line,
      p = L.at(this.s, R),
      f = L.at(this.s + 1.7, R),
      b = L.at(this.s - 1.7, R);
    u.x = p.x;
    u.y = p.y;
    u.z = p.z;
    u.yaw = Math.atan2(f.x - b.x, f.z - b.z);
    u.v = 0;
    u.o.position.set(u.x, u.y, u.z);
    u.o.rotation.set(-Math.asin(clamp((f.y - b.y) / 3.4, -1, 1)), u.yaw, 0, 'YXZ');
    Object.assign(u.box, { x: u.x, z: u.z, y0: u.y + 0.3, y1: u.y + 2.3, hx: 1.2, hz: 2.7, c: Math.cos(u.yaw), s: Math.sin(u.yaw) });
  }
  // in world headings. yaw: where the lamp points, dip: how far down
  point() {
    const u = this.u,
      on = this.alive ? 1 : 0,
      e = this.eye(),
      c = Math.cos(this.dip),
      d = [Math.sin(this.yaw) * c, -Math.sin(this.dip), Math.cos(this.yaw) * c];
    u.tur.rotation.y = wrap(this.yaw - u.yaw);
    u.tur.rotation.x = clamp(this.dip, -0.5, 0.35);
    const l = this.lamp;
    l.position.set(e[0] + d[0] * 0.6, e[1] + d[1] * 0.6, e[2] + d[2] * 0.6);
    l.target.position.set(e[0] + d[0] * 40, e[1] + d[1] * 40, e[2] + d[2] * 40);
    l.intensity = 80 * on;
    l.shadow.autoUpdate = !!on; // it goes on casting nothing: a light that comes or goes is a new shader for everything
    this.beam.position.copy(l.position);
    this.beam.lookAt(l.target.position);
    this.beam.material.uniforms.a.value = 0.05 * on;
    this.beam.visible = !!on;
    if (on) {
      // straight into the lamp it blinds him
      const q = this.S.G.cam.position,
        x = q.x - e[0],
        y = q.y - e[1],
        z = q.z - e[2],
        r = Math.hypot(x, y, z) || 1,
        k = (x * d[0] + y * d[1] + z * d[2]) / r,
        b = clamp((k - Math.cos(CONE * 1.7)) / (1 - Math.cos(CONE * 1.7)), 0, 1);
      this.S.sky.glow.add(l.position.x, l.position.y, l.position.z, 0.7 + 5 * b, [3 + 9 * b, 2.6 + 7.6 * b, 1.8 + 5 * b], 0.35);
    }
    this.dir = d;
    this.at = e;
  }
  // is this point in the light, with nothing between
  shines(p) {
    const e = this.at,
      d = this.dir,
      x = p[0] - e[0],
      y = p[1] - e[1],
      z = p[2] - e[2],
      r = Math.hypot(x, y, z) || 1;
    return r < REACH && (r < 1.5 || (x * d[0] + y * d[1] + z * d[2]) / r > Math.cos(CONE)) && this.S.G.threats.clear(...e, p);
  }
  step(dt) {
    if (this.asleep) return;
    this.t += dt;
    if (!this.alive) {
      // it burns, and rolls to a stop
      this.v = Math.max(0, this.v - 3.2 * dt);
      this.s += this.v * dt;
      this.place();
      this.point();
      if (this.smoke) Object.assign(this.smoke, { x: this.u.x, y: this.u.y + 1.6, z: this.u.z });
      return;
    }
    // to where it wants to be beside the train, never more than 13 m/s faster or slower than that
    const e = this.goal(dt) - this.s,
      w = this.tr.v + clamp(e * 0.8, -8, 13);
    this.v += clamp(w - this.v, -7 * dt, 6.5 * dt);
    this.s += Math.max(0, this.v) * dt;
    this.place();
    this.hum = (this.hum || 0) - dt;
    if (this.hum < 0) {
      this.hum = 0.38;
      const u = this.u;
      this.S.snd.tone(u.x, u.y + 1.4, u.z, 92, 88, 0.5, 0.5, 'sawtooth', 9, 22);
      this.S.snd.noise(u.x, u.y + 0.4, u.z, 900, 700, 0.5, 0.35, 'bandpass', 1, 14);
    }
  }
  aim(dt, dr) {
    if (!this.alive) return;
    const S = this.S,
      p = dr.p,
      on = dr.active && !S.cease && !S.over && !S.failed;
    let to = null,
      slew = 1.5;
    this.point();
    const see = on && this.shines(p);
    if (see) {
      this.lit += dt;
      this.seen = this.t;
      this.last = p.slice();
    } else this.lit = Math.max(0, this.lit - dt * 0.8);
    const e = this.at;
    if (see || (on && this.last && this.t - this.seen < 0.5)) {
      to = see ? p : this.last; // it follows him as well as a man can turn it
      slew = 1.25;
    } else to = this.look && this.look(this.t);
    if (to) {
      const x = to[0] - e[0],
        y = to[1] - e[1],
        z = to[2] - e[2];
      this.yaw += clamp(wrap(Math.atan2(x, z) - this.yaw), -slew * dt, slew * dt);
      this.dip += clamp(Math.atan2(-y, Math.hypot(x, z)) - this.dip, -0.5 * dt, 0.5 * dt);
    }
    if (see && this.lit > 0.12 && !this.hot) S.found && S.found(this);
    this.hot = see;
    const G = S.G;
    this.gun ||= [{ who: this.u, x: 0, y: 0, z: 0, gap: 0 }];
    const q = this.gun[0];
    q.x = e[0] + this.dir[0] * 2.4;
    q.y = e[1] - 0.64;
    q.z = e[2] + this.dir[2] * 2.4;
    // first it only shoots around him. Then it hits
    if (see && this.lit > 0.3) G.threats.barrage(this.gun, this.lit > S.live, dt), S.stage.flash(q.x, q.y, q.z, 0.6);
    else if (q.s) (q.s = null), (q.gap = 0);
  }
  // it is there from the start, behind the hills with its lamp off, so that nothing has to be built when it comes
  sleep() {
    this.asleep = true;
    this.u.alive = false;
    this.u.gone = true;
    this.u.o.visible = false;
    this.v = 0;
    this.s = 60;
    this.place();
    this.point();
  }
  wake(s) {
    if (!this.asleep) return;
    this.asleep = false;
    this.u.alive = this.u.o.visible = true;
    this.u.gone = false;
    this.s = s;
    this.v = this.tr.v;
    this.place();
    this.point();
  }
  // It was put out before this part began, and lies behind them somewhere
  gone() {
    this.u.alive = false;
    this.u.gone = true;
    this.v = 0;
    this.s = 2700;
    this.u.hull.material = this.u.tur.material = this.tr.st.burnt;
    this.place();
    this.point();
  }
  // Armour on the sides, open at the top
  hurt(n, p) {
    const u = this.u;
    if (!u.alive) return false;
    const k = p[1] - u.y > 1.75 ? 1 : 0.12;
    this.S.note(`rail car hit ${n.toFixed(0)} x ${k} ${k < 1 ? 'side' : ''}`);
    u.hp -= n * k;
    if (u.hp > 0) {
      if (n > 14) this.S.struck && this.S.struck(this, 'side');
      return false;
    }
    u.alive = false;
    u.hull.material = u.tur.material = this.tr.st.burnt;
    u.tur.rotation.set(0.5, 0.8, 0.25);
    this.S.U.fx.blast(u.x, u.y + 2, u.z, 1.6, { metal: 1 });
    this.smoke = { x: u.x, y: u.y + 1.6, z: u.z, s: 1.3, rate: 16, life: 1e9, t: 0 };
    this.S.U.fx.fires.push(this.smoke);
    this.S.dark && this.S.dark(this);
    return true;
  }
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
