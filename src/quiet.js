// While the title page stands and nobody touches anything, what every mission needs is made ready, in small bites between the pictures.
// Behind the menus the map is not drawn (field.js), so without this the first mission had to do all of it at once: build its shaders, paint the
// long shadows on the ground, send shapes and pictures to the graphics card. In bites():
//   what is only calculated goes in steps of a few milliseconds (surfacing in surface.js, baking in world.js)
//   then one of each kind of thing on the map: its shader is asked for (the browser builds it beside the game when it can), its pictures are
//   sent one by one, and it is drawn once into a picture of a few points, with the light, fog and shadows it has in a mission
// So these are the same shaders, shapes and pictures the mission uses, and nothing is there twice. warm.js does the rest when the mission starts.
//   G.quiet.step(ui, busy)   every picture in the menus. Does nothing most of the time. What only the next mission needs comes first (prep() in campaign.js)
//   G.quiet.stop()           a mission starts: never again, for then everything is there
import * as T from 'three';
import { surfacing } from './surface.js';
const REST = 1.5, // seconds without a key, a click or a stick before a bite is taken
  BITE = 6, // milliseconds for each picture. One thing that cannot be cut may take longer
  MINE = 31, // the layer only this uses, so that one thing alone is drawn
  HANDS = ['keydown', 'pointerdown', 'wheel'];
export class Quiet {
  constructor(G) {
    this.G = G;
    this.at = 0;
    this.done = false;
    this.job = null;
    this.touch = () => (this.at = performance.now());
    for (const e of HANDS) addEventListener(e, this.touch, { capture: true, passive: true });
  }
  stop() {
    if (this.done) return;
    this.done = true;
    for (const e of HANDS) removeEventListener(e, this.touch, { capture: true });
    if (this.half) this.G.world.dirty = true; // the shadows on the ground were not finished
    this.rt?.dispose();
    this.rt = this.cam = this.job = this.lights = null;
  }
  // busy: something else has worked in this picture already, see prep() in campaign.js
  step(ui, busy) {
    if (this.done) return;
    const I = this.G.input,
      a = document.activeElement,
      t = performance.now();
    // the sticks move what is chosen, and that is seen here
    if (ui.cur !== 'menu' || ui.page !== 'title' || I.yes || I.no || a !== this.was) this.touch();
    this.was = a;
    if (busy || t - this.at < REST * 1000) return;
    this.job ||= this.bites();
    // a bite that says 'wait' has nothing to do before the next picture
    for (let s; performance.now() - t < BITE; ) if ((s = this.job.next()).done) return this.stop();
    else if (s.value) return;
  }
  *bites() {
    const { world: W, r } = this.G;
    yield* surfacing();
    while (W.dirty) {
      this.half = true;
      // other weather in the settings meanwhile: once more
      for (const _ of W.baking(r)) if (W.dirty) break;
      else yield;
      this.half = false;
    }
    this.rt = this.G.post.rt.clone();
    this.rt.setSize(32, 20);
    this.cam = new T.PerspectiveCamera(60, 1.6, 0.3, 900);
    this.cam.position.copy(this.G.cam.position);
    this.cam.quaternion.copy(this.G.cam.quaternion);
    this.cam.layers.set(MINE);
    const sent = new Set();
    let first = true;
    for (const o of this.things()) {
      const l = this.ask(o);
      yield;
      while (!l.every((m) => this.ready(m))) yield 'wait';
      for (const t of this.pictures(l)) {
        if (sent.has(t)) continue;
        sent.add(t);
        r.initTexture(t);
        yield;
      }
      this.show(o, first);
      first = false;
      yield;
    }
  }
  // one of each kind, the one with the smallest shape
  things() {
    const kind = new Map(),
      size = (o) => o.geometry.attributes.position?.count ?? 0;
    this.lights = [];
    this.G.scene.traverse((o) => {
      if (o.isLight) this.lights.push(o);
      if (!o.geometry || !o.material || !(o.isMesh || o.isPoints || o.isLine)) return;
      const k = [].concat(o.material, o.customDepthMaterial || []).map((m) => m.uuid).join() + !!o.isInstancedMesh + o.castShadow,
        b = kind.get(k);
      if (!b || size(o) < size(b)) kind.set(k, o);
    });
    return [...kind.values()];
  }
  pictures(l) {
    const out = [];
    for (const m of l) {
      const u = this.G.r.properties.get(m).uniforms || {};
      for (const t of [...Object.values(m), ...Object.values(u).map((q) => q && q.value)]) if (t && t.isTexture && t.image && t.version && !t.isRenderTargetTexture) out.push(t);
    }
    return out;
  }
  ready(m) {
    const p = this.G.r.properties.get(m).currentProgram;
    return !p || p.isReady();
  }
  into(f) {
    const { r } = this.G,
      old = r.getRenderTarget();
    r.setRenderTarget(this.rt);
    try {
      f(r);
    } finally {
      r.setRenderTarget(old);
    }
  }
  ask(o) {
    const l = [o],
      d = o.castShadow && o.customDepthMaterial;
    if (d) l.push(Object.create(o, { material: { value: d } }));
    this.into((r) => r.compile({ traverse: (f) => l.forEach(f), traverseVisible() {} }, this.G.cam, this.G.scene));
    return [].concat(o.material, d || []);
  }
  show(o, first) {
    const S = this.G.scene,
      was = S.onBeforeRender,
      undo = [],
      put = (q, k, v) => (undo.push([q, k, q[k]]), (q[k] = v)),
      on = [o, ...this.lights];
    for (const q of on) q.layers.enable(MINE);
    // after the plants and the soldiers have said what is near this camera
    S.onBeforeRender = function (...a) {
      was.apply(this, a);
      for (let q = o; q; q = q.parent) put(q, 'visible', true);
      put(o, 'frustumCulled', false);
      if (o.isInstancedMesh && !o.count) put(o, 'count', 1);
    };
    try {
      this.into((r) => {
        const sh = r.shadowMap.autoUpdate;
        r.shadowMap.autoUpdate = o.castShadow || first; // the shadow map itself has to be there from the first one
        r.clear();
        r.render(S, this.cam);
        r.shadowMap.autoUpdate = sh;
      });
    } finally {
      for (const [q, k, v] of undo.reverse()) q[k] = v;
      for (const q of on) q.layers.disable(MINE);
      S.onBeforeRender = was;
    }
  }
}
