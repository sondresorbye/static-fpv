// The game's own code from src/, packed for Node. One thing is different from the player's page: THREE.WebGLRenderer is the
// stand-in below, which draws nothing. Everything else is the same code in the same order.
import { build } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { logo, favicon } from '../../src/brand.js';
import { TITLE } from '../../src/title.js';
import { steady, names, options } from '../../steady.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const THREE = createRequire(import.meta.url).resolve('three').replace(/three\.cjs$/, 'three.module.js');
// sim.deep: a picture still walks through the scene once, so that code which waits for a picture is run and can fail
const GL = `export * from ${JSON.stringify(THREE)};
import { Color, Vector4 } from ${JSON.stringify(THREE)};
const none = () => {};
export class WebGLRenderer {
  constructor(o = {}) {
    this.domElement = o.canvas; this.autoClear = true; this.toneMapping = 0; this.coordinateSystem = 2000; this.xr = { enabled: false, isPresenting: false }; this.localClippingEnabled = false; this.toneMappingExposure = 1; this.outputColorSpace = 'srgb'; this.shadowMap = { enabled: false, autoUpdate: true, needsUpdate: false, type: 1, render: none };
    this.info = { autoReset: true, render: { calls: 0, triangles: 0, frame: 0 }, memory: { geometries: 0, textures: 0 }, reset: none, programs: [] };
    this.capabilities = { isWebGL2: true, maxSamples: 4, maxTextureSize: 16384, getMaxAnisotropy: () => 8, precision: 'highp' };
    this.extensions = { has: () => true, get: () => ({}) }; this.properties = { get: () => ({}) }; this.state = { reset: none };
    this._t = null; this._c = new Color(0); this._a = 1; this._w = 0; this._h = 0;
  }
  setSize(w, h) { this._w = w; this._h = h; if (this.domElement) { this.domElement.width = w; this.domElement.height = h; } }
  getSize(v) { return v.set(this._w, this._h); }
  getDrawingBufferSize(v) { return v.set(this._w, this._h); }
  getContext() { return new Proxy({}, { get: () => () => 0 }); }
  getRenderTarget() { return this._t; }
  getActiveCubeFace() { return 0; }
  getActiveMipmapLevel() { return 0; }
  setRenderTarget(t) { this._t = t; }
  getClearColor(c) { return c.copy(this._c); }
  getClearAlpha() { return this._a; }
  setClearColor(c, a = 1) { this._c.set(c); this._a = a; }
  getViewport(v) { return v.copy(new Vector4(0, 0, this._w, this._h)); }
  render(scene, cam) {
    this.info.render.frame++;
    if (!globalThis.sim || !globalThis.sim.deep) return;
    scene.updateMatrixWorld(); if (!cam.parent) cam.updateMatrixWorld();
    scene.onBeforeRender(this, scene, cam, this._t);
    this.shadowMap.render([], scene, cam); // units.js swaps shapes around it
    scene.traverseVisible((o) => { if (o.isMesh && o.onBeforeRender) o.onBeforeRender(this, scene, cam, o.geometry, o.material, null); });
    scene.onAfterRender(this, scene, cam, this._t);
  }
}
for (const k of ['setPixelRatio', 'clear', 'clearDepth', 'setViewport', 'setScissor', 'setScissorTest', 'compile', 'readRenderTargetPixels', 'initTexture', 'initRenderTarget', 'copyTextureToTexture', 'copyFramebufferToTexture', 'dispose', 'forceContextLoss', 'resetState', 'setAnimationLoop'])
  WebGLRenderer.prototype[k] = none;`;
export { names };
export async function bundle() {
  const r = await build({
    absWorkingDir: ROOT,
    entryPoints: ['src/main.js'],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'chrome110',
    legalComments: 'none',
    logLevel: 'error',
    ...options,
    plugins: [
      steady,
      {
        name: 'no-picture',
        setup(b) {
          b.onResolve({ filter: /^three$/ }, (a) => (a.namespace === 'gl' ? undefined : { path: 'three', namespace: 'gl' }));
          b.onLoad({ filter: /.*/, namespace: 'gl' }, () => ({ contents: GL, resolveDir: ROOT }));
        },
      },
    ],
  });
  return { js: names(r.outputFiles[0].text), html: page() };
}
// index.html as build.mjs fills it in, without the style sheet and the code
function page() {
  return fs
    .readFileSync(ROOT + '/src/index.html', 'utf8')
    .replaceAll('{{TITLE}}', TITLE)
    .replace('{{VERSION}}', 'Version sim')
    .replace('{{ICON}}', () => favicon)
    .replace('{{LOGO}}', () => logo({ title: TITLE }))
    .replace('/*CSS*/', '')
    .replace('/*BUNDLE*/', '')
    .replace('<!--VOICE-->', '');
}
