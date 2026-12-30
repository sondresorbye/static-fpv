// Everything the game remembers, as lines "path value", to find what one flight leaves behind for the next. For recfly.mjs and replay.mjs (DEEP=folder).
import fs from 'fs';
const SKIP = /^(map|brief|info|uuid|id|version|parent|_listeners|el|canvas|ctx|rec|r|renderer|input|snd|post|perf|career|camp|bus|clock|onBeforeCompile|onBeforeRender|matrix|matrixWorld|modelViewMatrix|normalMatrix|programCache|cache|clips|log)$/;
export function deep(G, name) {
  const dir = process.env.DEEP;
  if (!dir) return;
  const seen = new Set(),
    out = [],
    q = [['G', G]];
  out.push('CAM ' + G.cam.position.toArray(), 'CNT ' + STEADY.count + ' ' + STEADY.state);
  for (const v of G.units.vehicles) out.push(['VEH', v.type, v.x, v.y, v.z, v.yaw, v.alive, v.hp].join(' '));
  for (const m of G.units.men) out.push(['MAN', m.x, m.y, m.z, m.yaw, m.alive].join(' '));
  while (q.length) {
    const [p, o] = q.shift();
    for (const k of o instanceof Map ? [] : Object.keys(o)) {
      if (SKIP.test(k)) continue;
      let v;
      try {
        v = o[k];
      } catch {
        continue;
      }
      const w = p + '.' + k;
      if (v === null || typeof v !== 'object') {
        if (typeof v !== 'function') out.push(w + ' ' + (typeof v === 'number' && Object.is(v, -0) ? '-0' : String(v).slice(0, 80)));
        continue;
      }
      if (seen.has(v) || v.nodeType || v.isBufferGeometry || v.isTexture || v.isMaterial || v.isObject3D || v.isWebGLRenderTarget || k === 'u' || k === 'uniforms') continue;
      seen.add(v);
      if (ArrayBuffer.isView(v)) {
        let h = 0;
        for (let i = 0; i < v.length; i++) h = (Math.imul(h, 31) + Math.round(v[i] * 1e6)) | 0;
        out.push(w + ' #' + v.length + ' ' + h);
        continue;
      }
      if (v instanceof Map || v instanceof Set) {
        out.push(w + ' size ' + v.size);
        continue;
      }
      if (Array.isArray(v)) out.push(w + '.length ' + v.length);
      if (w.split('.').length < 9) q.push([w, v]);
    }
  }
  fs.writeFileSync(dir + '/' + name, out.join('\n'));
}
