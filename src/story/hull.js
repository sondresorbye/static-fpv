// Something that floats, with walls. Its walls never move in its own frame: whoever wants to know whether something touches it is taken into that
// frame first (`local`), so it is exact however far over it lies, and nothing has to be moved in any list.
import * as T from 'three';
import { boxHit } from '../world.js';
const CELL = 8,
  key = (i, j) => (i + 64) * 256 + j + 64,
  A = new T.Vector3(),
  Bv = new T.Vector3(),
  C = new T.Vector3(),
  QI = new T.Quaternion(),
  P = [0, 0, 0],
  VL = [0, 0, 0];
export class Hull {
  constructor(reach) {
    this.reach = reach; // metres from the middle, x and z, where something can touch it
    this.o = new T.Group();
    this.o.rotation.order = 'YXZ';
    this.boxes = [];
    this.grid = new Map();
    this.w = new T.Vector3(); // how fast it turns, and rises
    this.vy = 0;
  }
  // a point in the world in the frame of the ship, and back
  local(p, out = [0, 0, 0]) {
    A.set(p[0], p[1], p[2]).sub(this.o.position).applyQuaternion(QI.copy(this.o.quaternion).invert());
    out[0] = A.x;
    out[1] = A.y;
    out[2] = A.z;
    return out;
  }
  world(x, y, z, out = [0, 0, 0]) {
    A.set(x, y, z).applyQuaternion(this.o.quaternion).add(this.o.position);
    out[0] = A.x;
    out[1] = A.y;
    out[2] = A.z;
    return out;
  }
  // how fast the ship itself moves at a point in the world
  vel(p, out) {
    out.set(p[0], p[1], p[2]).sub(this.o.position).cross(this.w).multiplyScalar(-1);
    out.y += this.vy;
    return out;
  }
  // the same as world.collide, in the frame of the ship and with the speed against it
  hit(p, v, r) {
    if (Math.abs(p[0] - this.o.position.x) > this.reach[0] || Math.abs(p[2] - this.o.position.z) > this.reach[1]) return 0;
    const l = this.local(p, P),
      a = this.grid.get(key(Math.floor(l[0] / CELL), Math.floor(l[2] / CELL)));
    if (!a) return 0;
    const q = this.o.quaternion;
    this.vel(p, C);
    Bv.set(v[0], v[1], v[2]).sub(C).applyQuaternion(QI.copy(q).invert());
    VL[0] = Bv.x;
    VL[1] = Bv.y;
    VL[2] = Bv.z;
    let h = 0;
    for (let i = 0; i < a.length; i++) {
      const c = a[i];
      if (c.vx) VL[0] -= c.vx; // it slides
      h = Math.max(h, boxHit(c, l, VL, r));
      if (c.vx) VL[0] += c.vx;
    }
    if (h > 0) {
      this.world(l[0], l[1], l[2], p);
      Bv.set(VL[0], VL[1], VL[2]).applyQuaternion(q).add(C);
      v[0] = Bv.x;
      v[1] = Bv.y;
      v[2] = Bv.z;
    }
    return h;
  }
  // x, y, z: the middle of the bottom
  // far: how far it can move to each side
  wall(x, y, z, w, h, d, far = 0) {
    const c = { x, z, y0: y, y1: y + h, hx: w / 2, hz: d / 2, c: 1, s: 0 };
    this.boxes.push(c);
    this.lay(c, far);
    return c;
  }
  lay(c, far) {
    const { x, z } = c,
      w = (c.hx + far) * 2,
      d = c.hz * 2;
    for (let i = Math.floor((x - w / 2 - 0.6) / CELL); i <= Math.floor((x + w / 2 + 0.6) / CELL); i++)
      for (let j = Math.floor((z - d / 2 - 0.6) / CELL); j <= Math.floor((z + d / 2 + 0.6) / CELL); j++) {
        const k = key(i, j);
        this.grid.has(k) ? this.grid.get(k).push(c) : this.grid.set(k, [c]);
      }
  }
  drop(...cs) {
    for (const c of cs) c.y0 = c.y1 = -999;
  }
}
