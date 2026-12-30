import * as T from 'three';
import { clamp, lerp, rng, Geo, matte } from './util.js';
const R = rng(31),
  rr = (a, b) => a + R() * (b - a);
export class FX {
  constructor(scene, q, world) {
    this.world = world;
    const n = (this.n = q.particles);
    this.P = [];
    this.free = [];
    for (let i = n - 1; i >= 0; i--) {
      this.P.push(null);
      this.free.push(i);
    }
    this.live = [];
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.b = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.c = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    for (const k of [this.a, this.b, this.c]) k.setUsage(T.DynamicDrawUsage);
    g.setAttribute('pa', this.a);
    g.setAttribute('pb', this.b);
    g.setAttribute('pc', this.c);
    g.instanceCount = 0;
    this.g = g;
    const N = 128,
      c = document.createElement('canvas');
    c.width = c.height = N;
    const x = c.getContext('2d');
    for (let i = 0; i < 44; i++) {
      const a = R() * 6.28,
        d = Math.pow(R(), 0.7) * N * 0.27,
        s = N * rr(0.09, 0.24),
        X = N / 2 + Math.cos(a) * d,
        Y = N / 2 + Math.sin(a) * d,
        h = x.createRadialGradient(X, Y, 0, X, Y, s),
        w = 170 + R() * 85;
      h.addColorStop(0, `rgba(${w},${w},${w},.34)`);
      h.addColorStop(1, `rgba(${w},${w},${w},0)`);
      x.fillStyle = h;
      x.fillRect(0, 0, N, N);
    }
    const tex = new T.CanvasTexture(c);
    this.u = { map: { value: tex }, fogC: { value: scene.fog.color }, fogD: { value: 0 }, lit: { value: new T.Color(1, 1, 1) }, thin: { value: 1 } }; // thin: how much smoke and dust hides, 1 is all of it. Less in the observer's picture (main.js)
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: this.u,
      vertexShader:
        'attribute vec4 pa,pb; attribute vec2 pc; varying vec2 u; varying vec4 c; varying float ad,d; void main(){ u=position.xy*.5+.5; c=pb; ad=pc.y; vec4 p=viewMatrix*vec4(pa.xyz,1.); float s=sin(pc.x),k=cos(pc.x); p.xy+=mat2(k,s,-s,k)*position.xy*pa.w; d=-p.z; c.a*=smoothstep(.2,1.5,d); gl_Position=projectionMatrix*p; }',
      fragmentShader:
        'uniform sampler2D map; uniform vec3 fogC,lit; uniform float fogD,thin; varying vec2 u; varying vec4 c; varying float ad,d; void main(){ vec4 t=texture2D(map,u); float a=t.a*c.a*mix(thin,1.,ad); if(a<.004) discard; float f=exp(-fogD*d); vec3 k=mix(c.rgb*t.rgb*lit,c.rgb,ad); k=mix(fogC,k,mix(f,1.,ad*.6)); gl_FragColor=vec4(k*a,a*(1.-ad)); }',
    });
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = 5;
    scene.add(o);
    this.lights = [0, 1].map(() => {
      const l = new T.PointLight(0xffa050, 0, 90, 1.6);
      scene.add(l);
      l.t = 0;
      return l;
    });
    this.li = 0;
    // tracers
    this.tr = [];
    const tg = (this.tg = new T.BufferGeometry());
    this.tp = new T.BufferAttribute(new Float32Array(120 * 6), 3);
    this.tp.setUsage(T.DynamicDrawUsage);
    tg.setAttribute('position', this.tp);
    tg.setDrawRange(0, 0);
    const tl = new T.LineSegments(
      tg,
      new T.LineBasicMaterial({ color: new T.Color(6, 3.2, 1), blending: T.AdditiveBlending, transparent: true, fog: false, depthWrite: false }),
    );
    tl.frustumCulled = false;
    scene.add(tl);
    // flying bits
    this.debris = [];
    this.dm = new T.InstancedMesh(new T.BoxGeometry(1, 0.3, 0.7), new T.MeshLambertMaterial({ color: 0x2b2722 }), 90);
    this.dm.count = 0;
    this.dm.frustumCulled = false;
    scene.add(this.dm);
    // scorch marks
    const sc = document.createElement('canvas');
    sc.width = sc.height = 128;
    const s = sc.getContext('2d');
    for (let i = 0; i < 90; i++) {
      const a = R() * 6.28,
        d = R() * R() * 46,
        q = rr(6, 20),
        X = 64 + Math.cos(a) * d,
        Y = 64 + Math.sin(a) * d,
        h = s.createRadialGradient(X, Y, 0, X, Y, q);
      h.addColorStop(0, 'rgba(18,14,10,.32)');
      h.addColorStop(1, 'rgba(18,14,10,0)');
      s.fillStyle = h;
      s.fillRect(0, 0, 128, 128);
    }
    this.sm = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
      60,
    );
    this.sm.count = 0;
    this.sm.frustumCulled = false;
    this.si = 0;
    scene.add(this.sm);
    this.fires = [];
    this.listeners = [];
    this.M = new T.Matrix4();
    this.Q = new T.Quaternion();
    this.V = new T.Vector3();
    this.Z = new T.Vector3();
    this.E = new T.Euler();
  }
  emit(x, y, z, vx, vy, vz, s0, s1, life, c0, c1, a, o = {}) {
    if (!this.free.length) return;
    const i = this.free.pop();
    this.P[i] = {
      x,
      y,
      z,
      vx,
      vy,
      vz,
      s0,
      s1,
      life,
      t: 0,
      c0,
      c1,
      a,
      rot: R() * 6.28,
      vr: rr(-0.6, 0.6),
      add: o.add || 0,
      g: o.g || 0,
      drag: o.drag ?? 0.6,
      wind: o.wind ?? 0.6,
      fade: o.fade || 0.15,
      d: 0,
    };
    this.live.push(i);
  }
  blast(x, y, z, k = 1, o = {}) {
    const F = [
        [5.5, 3.6, 1.5],
        [3.2, 1.1, 0.25],
        [1.2, 0.35, 0.08],
      ],
      D = [0.17, 0.13, 0.09],
      Sm = [0.07, 0.066, 0.06];
    this.emit(x, y + 0.5, z, 0, 0, 0, 2.6 * k, 5.5 * k, 0.13, [9, 7.5, 5], [6, 3, 1], 1, { add: 1, fade: 0 });
    for (let i = 0; i < 12 * k; i++) {
      const a = R() * 6.28,
        e = R() * 1.4,
        v = rr(3, 11) * k;
      this.emit(
        x,
        y + 0.4,
        z,
        Math.cos(a) * Math.cos(e) * v,
        Math.sin(e) * v,
        Math.sin(a) * Math.cos(e) * v,
        0.8 * k,
        rr(1.8, 3.4) * k,
        rr(0.25, 0.6),
        F[0],
        F[2],
        0.9,
        { add: 0.85, drag: 4, fade: 0.02 },
      );
    }
    for (let i = 0; i < 24 * k; i++) {
      const a = R() * 6.28,
        v = rr(1, 8) * k;
      this.emit(
        x,
        y + 0.6,
        z,
        Math.cos(a) * v,
        rr(1, 7) * k,
        Math.sin(a) * v,
        1.1 * k,
        rr(3.5, 7) * k,
        rr(2.4, 6),
        Sm,
        [0.2, 0.19, 0.175],
        rr(0.55, 0.9),
        { drag: 1.7, wind: 0.8, g: -0.5 },
      );
    }
    const up = y - this.world.height(x, z) > 6; // high in the air there is no earth to throw
    for (let i = 0; i < 26 * k && !up; i++) {
      const a = R() * 6.28,
        v = rr(2, 9) * k;
      this.emit(x, y + 0.2, z, Math.cos(a) * v, rr(6, 19) * k, Math.sin(a) * v, 0.35, rr(0.9, 2.4) * k, rr(0.7, 1.9), D, [0.26, 0.21, 0.16], 0.85, {
        g: 11,
        drag: 0.7,
        wind: 0.2,
      });
    }
    for (let i = 0; i < 18 * k; i++) {
      const a = R() * 6.28,
        v = rr(8, 30);
      this.emit(x, y + 0.4, z, Math.cos(a) * v, rr(3, 24), Math.sin(a) * v, 0.09, 0.05, rr(0.3, 1), [9, 5, 1.6], [3, 0.8, 0.1], 1, {
        add: 1,
        g: 12,
        drag: 1.2,
        wind: 0,
        fade: 0,
      });
    }
    for (let i = 0; i < 9 * k; i++) {
      const a = R() * 6.28,
        v = rr(4, 16);
      this.debris.push({
        p: [x, y + 0.5, z],
        v: [Math.cos(a) * v, rr(6, 17), Math.sin(a) * v],
        s: rr(0.08, 0.38) * (o.metal ? 1.4 : 1),
        r: R() * 6,
        w: rr(-12, 12),
        t: 0,
      });
    }
    if (this.debris.length > 90) this.debris.splice(0, this.debris.length - 90);
    const l = this.lights[this.li++ % 2];
    l.position.set(x, y + 2, z);
    l.t = 1;
    l.k = 900 * k * (o.light ?? 1); // light: less of it in a small room
    if (!up) this.scorch(x, z, 5 * k);
    for (const f of this.listeners) f(x, y, z, k);
  }
  scorch(x, z, s) {
    const i = this.si++ % 60,
      n = this.world.slope(x, z, this.V).clone();
    this.Q.setFromUnitVectors(new T.Vector3(0, 1, 0), n);
    this.M.compose(new T.Vector3(x, this.world.height(x, z) + 0.07, z), this.Q, this.Z.set(s * 1.6, 1, s * 1.6));
    this.sm.setMatrixAt(i, this.M);
    this.sm.count = Math.max(this.sm.count, i + 1);
    this.sm.instanceMatrix.needsUpdate = true;
  }
  tracer(x, y, z, tx, ty, tz) {
    if (this.tr.length > 110) return;
    const d = Math.hypot(tx - x, ty - y, tz - z) || 1;
    this.tr.push({ x, y, z, d: [(tx - x) / d, (ty - y) / d, (tz - z) / d], s: 0, m: d + 160 });
  }
  clear() {
    for (const i of this.live) this.free.push(i);
    this.live.length = 0;
    this.fires.length = 0;
    this.debris.length = 0;
    this.tr.length = 0;
    this.sm.count = 0;
    this.si = 0;
  }
  update(dt, cam) {
    const w = this.world,
      W = w.wind;
    this.u.fogD.value = w.scene.fog.density;
    this.u.lit.value
      .copy(w.hemi.color)
      .multiplyScalar(w.hemi.intensity * 0.55)
      .add(this._s || (this._s = new T.Color()));
    this._s.copy(w.sun.color).multiplyScalar(w.sun.intensity * 0.22);
    for (const f of this.fires) {
      f.t += dt;
      f.acc = (f.acc || 0) + dt * f.rate;
      if (f.t > f.life) f.dead = true;
      while (f.acc > 1) {
        f.acc--;
        const s = f.s,
          big = f.far;
        if (!big && R() < 0.5)
          this.emit(
            f.x + rr(-1, 1) * s,
            f.y + rr(0, 0.6) * s,
            f.z + rr(-1, 1) * s,
            0,
            rr(1.5, 3.5),
            0,
            0.5 * s,
            0.9 * s,
            rr(0.3, 0.7),
            [4.5, 1.9, 0.4],
            [1.4, 0.3, 0.05],
            0.8,
            { add: 0.9, drag: 0.5, fade: 0.1 },
          );
        this.emit(
          f.x + rr(-0.6, 0.6) * s,
          f.y + s * 0.8,
          f.z + rr(-0.6, 0.6) * s,
          0,
          rr(2.4, 4.6) * (big ? 1.6 : 1),
          0,
          0.9 * s,
          rr(4, 7) * s,
          big ? rr(16, 26) : rr(4, 8),
          [0.022, 0.021, 0.02],
          big ? [0.2, 0.2, 0.2] : [0.11, 0.108, 0.105],
          big ? 0.6 : 0.8,
          { drag: 0.12, wind: 0.75, g: -0.12 },
        );
      }
    }
    this.fires = this.fires.filter((f) => !f.dead);
    let k = 0;
    const L = this.live,
      P = this.P;
    for (let i = 0; i < L.length; i++) {
      const id = L[i],
        p = P[id];
      p.t += dt;
      if (p.t >= p.life) {
        this.free.push(id);
        continue;
      }
      const e = Math.exp(-p.drag * dt);
      p.vx = p.vx * e + W[0] * p.wind * (1 - e);
      p.vz = p.vz * e + W[2] * p.wind * (1 - e);
      p.vy = p.vy * e - p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.vr * dt;
      p.d = (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2;
      L[k++] = id;
    }
    L.length = k;
    L.sort((a, b) => P[b].d - P[a].d);
    const A = this.a.array,
      B = this.b.array,
      C = this.c.array;
    for (let i = 0; i < k; i++) {
      const p = P[L[i]],
        t = p.t / p.life,
        q = Math.min(1, t * 2.2);
      A[i * 4] = p.x;
      A[i * 4 + 1] = p.y;
      A[i * 4 + 2] = p.z;
      A[i * 4 + 3] = lerp(p.s0, p.s1, 1 - (1 - t) * (1 - t));
      for (let j = 0; j < 3; j++) B[i * 4 + j] = lerp(p.c0[j], p.c1[j], q);
      B[i * 4 + 3] = p.a * (p.fade ? Math.min(1, t / p.fade) : 1) * (1 - t) * (1.6 - 0.6 * t) * 0.8;
      C[i * 2] = p.rot;
      C[i * 2 + 1] = p.add;
    }
    for (const q of [this.a, this.b, this.c]) {
      q.clearUpdateRanges();
      q.addUpdateRange(0, k * q.itemSize);
      q.needsUpdate = true;
    }
    this.g.instanceCount = k;
    for (const l of this.lights) {
      l.t = Math.max(0, l.t - dt * 3.2);
      l.intensity = (l.k || 0) * l.t * l.t;
    }
    const tp = this.tp.array;
    let n = 0;
    this.tr = this.tr.filter((t) => {
      t.s += 620 * dt;
      if (t.s > t.m) return false;
      const a = Math.max(0, t.s - 7);
      for (const s of [a, t.s]) {
        tp[n++] = t.x + t.d[0] * s;
        tp[n++] = t.y + t.d[1] * s;
        tp[n++] = t.z + t.d[2] * s;
      }
      return true;
    });
    this.tp.needsUpdate = true;
    this.tg.setDrawRange(0, n / 3);
    let m = 0;
    this.debris = this.debris.filter((d) => {
      d.t += dt;
      if (d.t > 9) return false;
      const g = w.height(d.p[0], d.p[2]) + 0.05;
      if (d.p[1] > g) {
        d.v[1] -= 9.8 * dt;
        for (let i = 0; i < 3; i++) d.p[i] += d.v[i] * dt;
        d.r += d.w * dt;
      } else d.p[1] = g;
      this.M.compose(this.V.set(...d.p), this.Q.setFromEuler(this.E.set(d.r, d.r * 0.7, 0)), this.Z.set(d.s, d.s, d.s));
      this.dm.setMatrixAt(m++, this.M);
      return true;
    });
    this.dm.count = m;
    this.dm.instanceMatrix.needsUpdate = true;
  }
}
