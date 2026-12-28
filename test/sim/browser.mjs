// What the game asks of a browser, for Node: a canvas that keeps nothing, storage, media queries, timers on the simulated clock.
import fs from 'fs';
import vm from 'vm';
import * as D from './dom.mjs';

const none = () => {},
  size = (font) => +(/([\d.]+)px/.exec(font) || [0, 10])[1];
// every call is allowed and does nothing. Text has a width, so that code that fits text into a box ends
export class CanvasRenderingContext2D {
  constructor(canvas) {
    this.canvas = canvas;
    Object.assign(this, { font: '10px sans-serif', fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, lineWidth: 1, textAlign: 'start', textBaseline: 'alphabetic', filter: 'none', globalCompositeOperation: 'source-over' });
  }
  measureText(s) {
    const h = size(this.font),
      w = String(s).length * h * 0.6;
    return { width: w, actualBoundingBoxLeft: 0, actualBoundingBoxRight: w, actualBoundingBoxAscent: h * 0.75, actualBoundingBoxDescent: h * 0.2, fontBoundingBoxAscent: h * 0.8, fontBoundingBoxDescent: h * 0.2 };
  }
  createImageData(w, h) {
    if (w.data) return this.createImageData(w.width, w.height);
    return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  }
  getImageData(x, y, w, h) {
    return this.createImageData(w, h);
  }
  createLinearGradient() {
    return { addColorStop: none };
  }
  createRadialGradient() {
    return { addColorStop: none };
  }
  createConicGradient() {
    return { addColorStop: none };
  }
  createPattern() {
    return { setTransform: none };
  }
  getTransform() {
    return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  }
  getLineDash() {
    return [];
  }
  isPointInPath() {
    return false;
  }
}
for (const k of 'save restore scale rotate translate transform setTransform resetTransform clearRect fillRect strokeRect beginPath closePath moveTo lineTo quadraticCurveTo bezierCurveTo arc arcTo ellipse rect roundRect fill stroke clip fillText strokeText drawImage putImageData setLineDash'.split(' ')) CanvasRenderingContext2D.prototype[k] = function () {};

class Canvas extends D.Element {
  get width() {
    return this._w ?? +(this.getAttribute('width') || 300);
  }
  set width(v) {
    this._w = v | 0;
  }
  get height() {
    return this._h ?? +(this.getAttribute('height') || 150);
  }
  set height(v) {
    this._h = v | 0;
  }
  getContext(kind) {
    return kind === '2d' ? (this._c ||= new CanvasRenderingContext2D(this)) : null;
  }
  toDataURL() {
    return 'data:image/png;base64,';
  }
}
D.KINDS.canvas = Canvas;

class Storage {
  m = new Map();
  get length() {
    return this.m.size;
  }
  key(i) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k) {
    return this.m.get(String(k)) ?? null;
  }
  setItem(k, v) {
    this.m.set(String(k), String(v));
  }
  removeItem(k) {
    this.m.delete(String(k));
  }
  clear() {
    this.m.clear();
  }
}

// localStorage['a'], Object.keys(localStorage), delete localStorage.a
const storage = () =>
  new Proxy(new Storage(), {
    get: (t, k) => (k in t ? (typeof t[k] === 'function' ? t[k].bind(t) : t[k]) : (t.m.get(k) ?? undefined)),
    set: (t, k, v) => (t.setItem(k, v), true),
    has: (t, k) => k in t || t.m.has(k),
    deleteProperty: (t, k) => (t.m.delete(k), true),
    ownKeys: (t) => [...t.m.keys()],
    getOwnPropertyDescriptor: (t, k) => (t.m.has(k) ? { value: t.m.get(k), writable: true, enumerable: true, configurable: true } : undefined),
  });

// timers on the simulated clock. They wait until the running piece of code is done, as in a browser
export const timers = {
  l: new Map(),
  n: 0,
  add(f, ms, every, args) {
    const id = ++this.n;
    this.l.set(id, { f, at: globalThis.simClock.now + Math.max(0, +ms || 0), every, id, args });
    return id;
  },
  due(t = globalThis.simClock.now) {
    let d = null;
    for (const e of this.l.values()) if (e.at <= t && (!d || e.at < d.at)) d = e;
    return d;
  },
  run() {
    for (let n = 0, d; n < 1000 && (d = this.due()); n++) this.fire(d);
  },
  fire(d) {
    if (d.every) d.at = Math.max(d.at + d.every, globalThis.simClock.now);
    else this.l.delete(d.id);
    d.f(...d.args);
  },
  // lets time pass without flying
  wait(ms) {
    const end = globalThis.simClock.now + ms;
    for (let n = 0, d; n < 1e5 && (d = this.due(end)); n++) {
      globalThis.simClock.now = Math.max(globalThis.simClock.now, d.at);
      this.fire(d);
      if (d.every && d.at <= globalThis.simClock.now) d.at += d.every;
    }
    globalThis.simClock.now = Math.max(globalThis.simClock.now, end);
  },
};
// what the program around the game needs of the real ones
export const real = { setTimeout, clearTimeout, setImmediate };

// o: { html, width, height, hash, calm, store }
export function install(o) {
  const g = globalThis,
    put = (k, v) => Object.defineProperty(g, k, { value: v, writable: true, configurable: true, enumerable: true });
  vm.runInThisContext(fs.readFileSync(new URL('clock.js', import.meta.url), 'utf8'), 'clock.js');
  put('window', g);
  put('self', g);
  for (const k of ['addEventListener', 'removeEventListener', 'dispatchEvent']) put(k, D.Target.prototype[k].bind(g));
  put('innerWidth', o.width || 1280);
  put('innerHeight', o.height || 800);
  put('devicePixelRatio', 1);
  put('localStorage', storage());
  put('sessionStorage', storage());
  for (const [k, v] of Object.entries(o.store || {})) g.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  put('location', { hash: o.hash ?? '#test', href: 'file:///static.html', protocol: 'file:', search: '', pathname: '/static.html', reload: none });
  put('navigator', { userAgent: 'sim', language: 'en-US', platform: 'sim', getGamepads: () => [null, null, null, null], hardwareConcurrency: 4, clipboard: { writeText: async () => {} } });
  put('matchMedia', (q) => ({ media: q, matches: /reduced-motion/.test(q) ? !!o.calm : false, addEventListener: none, removeEventListener: none, addListener: none }));
  put('getComputedStyle', (e) => new Proxy(e.style, { get: (t, k) => (k === 'fontSize' ? '16px' : k === 'display' ? (e._shown ? 'block' : 'none') : k === 'visibility' ? 'visible' : k === 'opacity' ? '1' : t[k]) }));
  for (const k of ['MutationObserver', 'ResizeObserver', 'IntersectionObserver'])
    put(k, class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    });
  put('Path2D', class {});
  put('Image', class extends D.Element {
    constructor() {
      super('img');
    }
  });
  Object.assign(g, { Element: D.Element, HTMLElement: D.Element, HTMLCanvasElement: Canvas, Node: D.Node, Text: D.Text, CanvasRenderingContext2D });
  for (const [k, T] of [
    ['Event', D.Event],
    ['CustomEvent', D.Event],
    ['KeyboardEvent', D.Event],
    ['MouseEvent', D.Event],
    ['PointerEvent', D.Event],
    ['EventTarget', D.Target],
  ])
    put(k, T);
  put('setTimeout', (f, ms, ...a) => timers.add(f, ms, 0, a));
  put('setInterval', (f, ms, ...a) => timers.add(f, ms, Math.max(1, +ms || 1), a));
  put('clearTimeout', (id) => timers.l.delete(id));
  put('clearInterval', (id) => timers.l.delete(id));
  put('requestAnimationFrame', (f) => timers.add(() => f(g.simClock.now), 16, 0, []));
  put('cancelAnimationFrame', (id) => timers.l.delete(id));
  put('scrollTo', none);
  put('focus', none);
  put('document', new D.Document(o.html));
}
