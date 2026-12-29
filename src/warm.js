import * as T from 'three';
import { staticPass } from './story/fail.js';
// The first time a thing is drawn the browser builds its shader and sends its shape and pictures to the graphics card, and that can
// stop the picture for a tenth of a second. So everything there is in the scene is drawn once before the drone takes off, seen or not,
// into the same kind of targets as in play. Nobody sees that picture: the next one is drawn over it.
let done = false,
  kept = null; // the house that can be seen through: its shaders live as long as something is made of them
export function warm(G) {
  const { r, scene: S, post: P, cam } = G,
    was = S.onBeforeRender,
    undo = [],
    eye = new T.PerspectiveCamera(60, 1.6, 0.3, 900),
    sh = r.shadowMap.autoUpdate,
    old = r.getRenderTarget(),
    first = !done;
  done = true;
  const put = (o, k, v) => {
    if (o[k] === v) return;
    undo.push([o, k, o[k]]);
    o[k] = v;
  };
  S.userData.pre?.(r);
  eye.position.copy(cam.position);
  eye.quaternion.copy(cam.quaternion);
  // after the plants and the soldiers have said what is near this camera
  S.onBeforeRender = function (...a) {
    was.apply(this, a);
    S.traverse((o) => {
      if (!o.isLight) put(o, 'visible', true);
      if (o.isLOD && first) put(o, 'autoUpdate', false); // the ground, near and far. It never changes, so once is enough
      if (!o.geometry) return;
      put(o, 'frustumCulled', false);
      if (o.isInstancedMesh && !o.count) put(o, 'count', 1);
    });
  };
  const back = () => {
    for (const [o, k, v] of undo.splice(0).reverse()) o[k] = v;
  };
  try {
    for (const [t, c] of [[P.rt, cam], [G.ops.cut.rt, eye]]) {
      r.setRenderTarget(t);
      r.clear();
      r.render(S, c);
      back();
      r.shadowMap.autoUpdate = false; // the small pictures use the shadows of the large one
    }
    const s = G.story,
      see = s && s.def.glass && !kept && !(s.film && s.film.glass) && s.def.glass(s)(G);
    if (see) {
      see.set(0.5);
      r.setRenderTarget(P.rt);
      r.render(S, cam);
      back();
      see.end(1);
    }
    if (see) kept = see; // once is enough for as long as the page is open
    r.setRenderTarget(null);
    r.render(G.ops.cut.s, G.ops.cut.o);
    if (s && s.feed) s.feed.warm();
    staticPass(G).render(0, 1, 0);
  } finally {
    back();
    S.onBeforeRender = was;
    r.shadowMap.autoUpdate = sh;
    r.setRenderTarget(old);
  }
}
