// A small page for Node: elements, text, classes, styles, events, selectors and innerHTML. Nothing has a size and nothing is drawn.
// It is only as large as the game needs. A test about how a page looks belongs in Chrome.
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' ')),
  BLOCK = new Set('ADDRESS ARTICLE DETAILS DIV DL DD DT FOOTER FORM H1 H2 H3 H4 H5 HEADER LI MAIN NAV OL P PRE SECTION SUMMARY TABLE TR UL'.split(' ')),
  RAW = new Set(['SCRIPT', 'STYLE']),
  ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', deg: '\u00b0', middot: '\u00b7' },
  decode = (s) => (s.includes('&') ? s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, k) => (k[0] === '#' ? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1)) : (ENT[k] ?? m))) : s),
  encode = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  dash = (k) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

// ---- events: Node has EventTarget, but no way up through the parents ----
export class Target {
  addEventListener(type, f, o) {
    if (!f) return;
    const l = ((this._on ||= new Map()).get(type) || this._on.set(type, []).get(type)),
      capture = !!(o === true || (o && o.capture));
    if (!l.some((e) => e.f === f && e.capture === capture)) l.push({ f, once: !!(o && o.once), capture });
  }
  removeEventListener(type, f, o) {
    const l = this._on && this._on.get(type),
      capture = !!(o === true || (o && o.capture)),
      i = l ? l.findIndex((e) => e.f === f && e.capture === capture) : -1;
    if (i >= 0) l.splice(i, 1);
  }
  _fire(e, phase) {
    e.currentTarget = this;
    const run = (f) => (typeof f === 'function' ? f.call(this, e) : f.handleEvent(e));
    for (const h of ((this._on && this._on.get(e.type)) || []).slice()) {
      if (e._now) return;
      if (phase === 'down' ? !h.capture : phase === 'up' ? h.capture : false) continue;
      if (h.once) this.removeEventListener(e.type, h.f, h.capture);
      run(h.f);
    }
    if (phase !== 'down' && !e._now && typeof this['on' + e.type] === 'function') run(this['on' + e.type]);
  }
  dispatchEvent(e) {
    e.target ||= this;
    const up = [];
    for (let n = this.parentNode; n; n = n.parentNode) up.push(n);
    if (up.length && globalThis.window !== this) up.push(globalThis.window);
    else if (this === globalThis.document) up.push(globalThis.window);
    for (const n of up.slice().reverse()) n._fire ? n._fire(e, 'down') : Target.prototype._fire.call(n, e, 'down');
    Target.prototype._fire.call(this, e, 'at');
    if (e.bubbles) for (const n of up) if (!e._stop) Target.prototype._fire.call(n, e, 'up');
    return !e.defaultPrevented;
  }
}
export class Event {
  constructor(type, o = {}) {
    this.bubbles = this.cancelable = this.defaultPrevented = false;
    Object.assign(this, o);
    this.type = type;
    this.target = null;
  }
  preventDefault() {
    this.defaultPrevented = true;
  }
  stopPropagation() {
    this._stop = true;
  }
  stopImmediatePropagation() {
    this._stop = this._now = true;
  }
}

// ---- nodes ----
export class Node extends Target {
  constructor() {
    super();
    this.childNodes = [];
    this.parentNode = null;
  }
  get parentElement() {
    return this.parentNode instanceof Element ? this.parentNode : null;
  }
  get firstChild() {
    return this.childNodes[0] || null;
  }
  get lastChild() {
    return this.childNodes.at(-1) || null;
  }
  get nextSibling() {
    const l = this.parentNode && this.parentNode.childNodes;
    return (l && l[l.indexOf(this) + 1]) || null;
  }
  get previousSibling() {
    const l = this.parentNode && this.parentNode.childNodes;
    return (l && l[l.indexOf(this) - 1]) || null;
  }
  get isConnected() {
    for (let n = this; n; n = n.parentNode) if (n === globalThis.document) return true;
    return false;
  }
  contains(n) {
    for (; n; n = n.parentNode) if (n === this) return true;
    return false;
  }
  remove() {
    const p = this.parentNode;
    if (p) p.childNodes.splice(p.childNodes.indexOf(this), 1);
    this.parentNode = null;
  }
  _put(i, list) {
    for (let n of list) {
      if (!(n instanceof Node)) n = new Text(n);
      for (const m of n instanceof Fragment ? n.childNodes.slice() : [n]) {
        const was = m.parentNode === this ? this.childNodes.indexOf(m) : -1;
        if (was >= 0 && was < i) i--;
        m.remove();
        this.childNodes.splice(i++, 0, m);
        m.parentNode = this;
      }
    }
  }
  append(...l) {
    this._put(this.childNodes.length, l);
  }
  prepend(...l) {
    this._put(0, l);
  }
  appendChild(n) {
    this.append(n);
    return n;
  }
  insertBefore(n, at) {
    this._put(at ? this.childNodes.indexOf(at) : this.childNodes.length, [n]);
    return n;
  }
  removeChild(n) {
    n.remove();
    return n;
  }
  before(...l) {
    this.parentNode._put(this.parentNode.childNodes.indexOf(this), l);
  }
  after(...l) {
    this.parentNode._put(this.parentNode.childNodes.indexOf(this) + 1, l);
  }
  replaceWith(...l) {
    this.after(...l);
    this.remove();
  }
  replaceChildren(...l) {
    for (const n of this.childNodes) n.parentNode = null;
    this.childNodes = [];
    this.append(...l);
  }
  get textContent() {
    return this.childNodes.map((n) => n.textContent).join('');
  }
  set textContent(s) {
    this.replaceChildren(...(s === '' || s === null || s === undefined ? [] : [new Text(s)]));
  }
  // elements below this one
  get children() {
    return this.childNodes.filter((n) => n instanceof Element);
  }
  get childElementCount() {
    return this.children.length;
  }
  get firstElementChild() {
    return this.children[0] || null;
  }
  get lastElementChild() {
    return this.children.at(-1) || null;
  }
  *_all() {
    for (const n of this.childNodes)
      if (n instanceof Element) {
        yield n;
        yield* n._all();
      }
  }
  querySelector(s) {
    const q = parseSel(s);
    for (const e of this._all()) if (q.some((c) => fits(e, c))) return e;
    return null;
  }
  querySelectorAll(s) {
    const q = parseSel(s);
    return [...this._all()].filter((e) => q.some((c) => fits(e, c)));
  }
}
export class Text extends Node {
  constructor(s) {
    super();
    this.data = String(s);
    this.nodeType = 3;
    this.nodeName = '#text';
  }
  get textContent() {
    return this.data;
  }
  set textContent(s) {
    this.data = String(s);
  }
  get nodeValue() {
    return this.data;
  }
  set nodeValue(s) {
    this.data = String(s);
  }
}
export class Fragment extends Node {}

class Style {
  constructor() {
    this._v = new Map();
  }
  setProperty(k, v) {
    v === '' || v === null ? this._v.delete(k) : this._v.set(k, String(v));
  }
  getPropertyValue(k) {
    return this._v.get(k) || '';
  }
  removeProperty(k) {
    this._v.delete(k);
  }
  get cssText() {
    return [...this._v].map(([k, v]) => `${k}: ${v};`).join(' ');
  }
  set cssText(s) {
    this._v.clear();
    for (const p of String(s).split(/;(?![^(]*\))/)) {
      const i = p.indexOf(':');
      if (i > 0) this._v.set(p.slice(0, i).trim(), p.slice(i + 1).trim());
    }
  }
}
const styleOf = () =>
  new Proxy(new Style(), {
    get: (t, k) => (typeof k === 'symbol' || k in t ? (typeof t[k] === 'function' ? t[k].bind(t) : t[k]) : t.getPropertyValue(dash(k))),
    set: (t, k, v) => (k === 'cssText' ? (t.cssText = v) : t.setProperty(dash(k), v), true),
  });
class ClassList {
  constructor(e) {
    this.e = e;
  }
  get _l() {
    return (this.e.getAttribute('class') || '').split(/\s+/).filter(Boolean);
  }
  get length() {
    return this._l.length;
  }
  contains(c) {
    return this._l.includes(c);
  }
  add(...c) {
    this.e.setAttribute('class', [...new Set([...this._l, ...c])].join(' '));
  }
  remove(...c) {
    this.e.setAttribute('class', this._l.filter((x) => !c.includes(x)).join(' '));
  }
  toggle(c, on = !this.contains(c)) {
    on ? this.add(c) : this.remove(c);
    return !!on;
  }
  toString() {
    return this._l.join(' ');
  }
  [Symbol.iterator]() {
    return this._l[Symbol.iterator]();
  }
}
const NONE = () => ({ x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
export class Element extends Node {
  constructor(tag) {
    super();
    this.tagName = this.nodeName = tag.toUpperCase();
    this.nodeType = 1;
    this.attrs = new Map();
    this.style = styleOf();
    this.classList = new ClassList(this);
    this.dataset = new Proxy(this, {
      get: (t, k) => (typeof k === 'string' ? (t.getAttribute('data-' + dash(k)) ?? undefined) : undefined),
      set: (t, k, v) => (t.setAttribute('data-' + dash(k), v), true),
      has: (t, k) => t.hasAttribute('data-' + dash(k)),
      deleteProperty: (t, k) => (t.removeAttribute('data-' + dash(k)), true),
    });
    this.scrollTop = this.scrollLeft = 0;
  }
  getAttribute(k) {
    return k === 'style' ? this.style.cssText : (this.attrs.get(k) ?? null);
  }
  setAttribute(k, v) {
    if (k === 'style') this.style.cssText = v;
    else this.attrs.set(k, String(v));
  }
  hasAttribute(k) {
    return this.attrs.has(k);
  }
  removeAttribute(k) {
    this.attrs.delete(k);
  }
  toggleAttribute(k, on = !this.attrs.has(k)) {
    on ? this.attrs.set(k, '') : this.attrs.delete(k);
    return on;
  }
  get attributes() {
    return [...this.attrs].map(([name, value]) => ({ name, value }));
  }
  get id() {
    return this.getAttribute('id') || '';
  }
  set id(v) {
    this.setAttribute('id', v);
  }
  get className() {
    return this.getAttribute('class') || '';
  }
  set className(v) {
    this.setAttribute('class', v);
  }
  get innerHTML() {
    return this.childNodes.map((n) => (n instanceof Text ? (RAW.has(this.tagName) ? n.data : encode(n.data)) : n.outerHTML)).join('');
  }
  set innerHTML(s) {
    this.replaceChildren(...parse(String(s ?? '')));
  }
  get outerHTML() {
    const t = this.tagName.toLowerCase(),
      css = this.style.cssText,
      a = [...this.attrs, ...(css ? [['style', css]] : [])].map(([k, v]) => ` ${k}="${encode(v).replace(/"/g, '&quot;')}"`).join('');
    return `<${t}${a}>` + (VOID.has(t) ? '' : this.innerHTML + `</${t}>`);
  }
  set outerHTML(s) {
    this.replaceWith(...parse(String(s)));
  }
  get innerText() {
    // a new line before and after what is a block, a tab between cells. There is no style sheet here: things side by side with no text of
    // their own between them are taken for a row (display: flex), as nearly all are in this game, and then each stands on its own line
    const go = (e) => {
      const row = e.childNodes.length > 1 && !e.childNodes.some((n) => n instanceof Text && n.data.trim());
      return e.childNodes.map((n) => (n instanceof Text ? n.data.replace(/\s+/g, ' ') : !(n instanceof Element) || n.hidden || n.style.display === 'none' ? '' : n.tagName === 'BR' ? '\n' : /^T[DH]$/.test(n.tagName) ? go(n) + '\t' : row || BLOCK.has(n.tagName) ? '\n' + go(n) + '\n' : go(n))).join('');
    };
    return go(this)
      .replace(/ *\n[ \n]*/g, '\n')
      .trim();
  }
  set innerText(s) {
    this.textContent = s;
  }
  insertAdjacentHTML(at, s) {
    this.insertAdjacentElement(at, ...parse(s));
  }
  insertAdjacentElement(at, ...l) {
    ({ beforebegin: () => this.before(...l), afterbegin: () => this.prepend(...l), beforeend: () => this.append(...l), afterend: () => this.after(...l) })[at.toLowerCase()]();
  }
  get nextElementSibling() {
    const l = this.parentNode ? this.parentNode.children : [];
    return l[l.indexOf(this) + 1] || null;
  }
  get previousElementSibling() {
    const l = this.parentNode ? this.parentNode.children : [];
    return l[l.indexOf(this) - 1] || null;
  }
  matches(s) {
    return parseSel(s).some((c) => fits(this, c));
  }
  closest(s) {
    for (let e = this; e instanceof Element; e = e.parentNode) if (e.matches(s)) return e;
    return null;
  }
  cloneNode(deep) {
    const e = make(this.tagName);
    for (const [k, v] of this.attrs) e.attrs.set(k, v);
    e.style.cssText = this.style.cssText;
    if (deep) e.append(...this.childNodes.map((n) => (n instanceof Text ? new Text(n.data) : n.cloneNode(true))));
    return e;
  }
  // nothing has a size. Shown or not is known, from [hidden] and an inline display: none
  get _shown() {
    for (let e = this; e instanceof Element; e = e.parentNode) if (e.hidden || e.style.display === 'none') return false;
    return this.isConnected;
  }
  get offsetParent() {
    return this._shown ? this.parentElement : null;
  }
  getBoundingClientRect() {
    return NONE();
  }
  getClientRects() {
    return this._shown ? [NONE()] : [];
  }
  scrollIntoView() {}
  animate() {
    return { cancel() {}, finish() {}, finished: Promise.resolve() };
  }
  setPointerCapture() {}
  releasePointerCapture() {}
  requestFullscreen() {
    return Promise.reject(new Error('no fullscreen here'));
  }
  focus() {
    const d = globalThis.document,
      was = d._focus;
    if (was === this || this.disabled || !this._shown) return;
    if (was) was.dispatchEvent(new Event('blur'));
    d._focus = this;
    this.dispatchEvent(new Event('focus'));
    this.dispatchEvent(new Event('focusin', { bubbles: true }));
  }
  blur() {
    const d = globalThis.document;
    if (d._focus !== this) return;
    d._focus = null;
    this.dispatchEvent(new Event('blur'));
  }
  click() {
    if (this.disabled) return;
    if (this.tagName === 'SUMMARY') this.parentNode.toggleAttribute('open');
    this.dispatchEvent(new Event('click', { bubbles: true, cancelable: true, button: 0 }));
  }
  // form fields
  get options() {
    return this.querySelectorAll('option');
  }
  get value() {
    if (this.tagName === 'SELECT') return (this._v !== undefined ? this._v : (this.options.find((o) => o.hasAttribute('selected')) || this.options[0] || { value: '' }).value);
    if (this.tagName === 'OPTION') return this.getAttribute('value') ?? this.textContent;
    if (this.tagName === 'TEXTAREA') return this._v ?? this.textContent;
    return this._v ?? this.getAttribute('value') ?? '';
  }
  set value(v) {
    v = String(v);
    if (this.tagName === 'SELECT') this._v = this.options.some((o) => o.value === v) ? v : '';
    else if (this.tagName === 'OPTION' || this.tagName === 'LI' || this.tagName === 'BUTTON') this.setAttribute('value', v);
    else {
      if (this.type === 'range' && v !== '') v = String(Math.min(+(this.getAttribute('max') || 100), Math.max(+(this.getAttribute('min') || 0), +v)));
      this._v = v;
    }
  }
  get selectedIndex() {
    return this.options.findIndex((o) => o.value === this.value);
  }
  select() {}
  get type() {
    return this.getAttribute('type') || { INPUT: 'text', BUTTON: 'submit', SELECT: 'select-one' }[this.tagName] || '';
  }
  set type(v) {
    this.setAttribute('type', v);
  }
}
for (const k of ['hidden', 'disabled', 'open', 'checked'])
  Object.defineProperty(Element.prototype, k, {
    get() {
      return this.attrs.has(k);
    },
    set(v) {
      this.toggleAttribute(k, !!v);
    },
  });
for (const k of ['title', 'src', 'href', 'alt', 'name', 'download', 'role', 'lang', 'placeholder'])
  Object.defineProperty(Element.prototype, k, {
    get() {
      return this.getAttribute(k) || '';
    },
    set(v) {
      this.setAttribute(k, v);
    },
  });
for (const k of ['clientWidth', 'clientHeight', 'offsetWidth', 'offsetHeight', 'offsetTop', 'offsetLeft', 'scrollWidth', 'scrollHeight']) Object.defineProperty(Element.prototype, k, { get: () => 0, configurable: true });

// other files put their own class in here, such as the canvas
export const KINDS = {};
export const make = (tag) => {
  const K = KINDS[tag.toLowerCase()];
  return K ? new K(tag) : new Element(tag);
};

// ---- innerHTML ----
export function parse(s) {
  const root = new Fragment(),
    rx = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/gi;
  let at = root,
    i = 0,
    m;
  const text = (t) => t && at.append(new Text(RAW.has(at.tagName) ? t : decode(t)));
  while ((m = rx.exec(s))) {
    text(s.slice(i, m.index));
    i = rx.lastIndex;
    if (m[1]) {
      const t = m[1].toUpperCase();
      let e = at;
      while (e !== root && e.tagName !== t) e = e.parentNode;
      if (e !== root) at = e.parentNode;
    } else if (m[2]) {
      const e = make(m[2]);
      for (const a of m[3].matchAll(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g)) e.setAttribute(a[1].toLowerCase(), decode(a[2] ?? a[3] ?? a[4] ?? ''));
      if (/^(li|option|tr|td|th|p)$/i.test(m[2]) && at.tagName === e.tagName) at = at.parentNode; // closed by the next one
      at.append(e);
      if (!VOID.has(m[2].toLowerCase()) && !m[4]) at = e;
      if (RAW.has(e.tagName)) {
        const end = s.toLowerCase().indexOf('</' + m[2].toLowerCase(), i);
        text(s.slice(i, end));
        i = rx.lastIndex = end;
      }
    }
  }
  text(s.slice(i));
  const l = root.childNodes.slice();
  for (const n of l) n.parentNode = null;
  return l;
}

// ---- selectors ----
const CACHE = new Map();
function parseSel(s) {
  let q = CACHE.get(s);
  if (!q) CACHE.set(s, (q = split(s, ',').map(chain)));
  return q;
}
function split(s, c) {
  const l = [''];
  let d = 0,
    quote = '';
  for (const ch of s) {
    if (quote) quote = ch === quote ? '' : quote;
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') d++;
    else if (ch === ')' || ch === ']') d--;
    if (ch === c && !d && !quote) l.push('');
    else l[l.length - 1] += ch;
  }
  return l.map((x) => x.trim());
}
// from the right: [what it must be, how it hangs on what stands to the left, ...]
function chain(s) {
  const out = [];
  let rel = ' ';
  const rx = /\s*([>+~])\s*|\s+|((?:[*]|[\w-]+|#[\w-]+|\.[\w-]+|\[(?:"[^"]*"|'[^']*'|[^\]])*\]|::?[\w-]+(?:\((?:\([^()]*\)|\[[^\]]*\]|[^()])*\))?)+)/gy;
  let m,
    i = 0;
  while (i < s.length && (rx.lastIndex = i, (m = rx.exec(s)))) {
    i = rx.lastIndex;
    if (m[2]) {
      out.unshift({ parts: m[2].match(/[*]|#[\w-]+|\.[\w-]+|\[(?:"[^"]*"|'[^']*'|[^\]])*\]|::?[\w-]+(?:\((?:\([^()]*\)|\[[^\]]*\]|[^()])*\))?|[\w-]+/g).map(simple), rel });
      rel = ' ';
    } else if (m[1]) rel = m[1];
  }
  if (i < s.length || !out.length) throw new Error('sim/dom.mjs does not know the selector ' + s);
  return out;
}
function simple(p) {
  if (p === '*') return () => true;
  if (p[0] === '#') return (e) => e.id === p.slice(1);
  if (p[0] === '.') return (e) => e.classList.contains(p.slice(1));
  if (p[0] === '[') {
    const [, k, op, , v] = p.match(/^\[\s*([\w-]+)\s*(?:([~^$*|]?=)\s*(["']?)([\s\S]*?)\3)?\s*\]$/);
    return (e) => {
      const a = e.getAttribute(k.toLowerCase());
      if (!op) return a !== null && (k !== 'style' || a !== '');
      return a !== null && { '=': a === v, '^=': a.startsWith(v), '$=': a.endsWith(v), '*=': a.includes(v), '~=': a.split(/\s+/).includes(v), '|=': a === v || a.startsWith(v + '-') }[op];
    };
  }
  if (p[0] === ':') {
    const [, k, a] = p.match(/^:([\w-]+)(?:\(([\s\S]*)\))?$/) || [],
      n = (e) => (e.parentNode ? e.parentNode.children : [e]);
    if (k === 'not' || k === 'is' || k === 'where') {
      const q = parseSel(a);
      return (e) => q.some((c) => fits(e, c)) === (k !== 'not');
    }
    if (k === 'disabled') return (e) => e.disabled;
    if (k === 'enabled') return (e) => !e.disabled;
    if (k === 'checked') return (e) => e.checked;
    if (k === 'focus') return (e) => globalThis.document.activeElement === e;
    if (k === 'empty') return (e) => !e.childNodes.length;
    if (k === 'first-child') return (e) => n(e)[0] === e;
    if (k === 'last-child') return (e) => n(e).at(-1) === e;
    if (k === 'nth-child' && /^\d+$/.test(a)) return (e) => n(e)[a - 1] === e;
    throw new Error('sim/dom.mjs does not know ' + p);
  }
  return (e) => e.tagName === p.toUpperCase();
}
function fits(e, c, i = 0) {
  if (!c[i].parts.every((f) => f(e))) return false;
  if (i === c.length - 1) return true;
  const rel = c[i].rel; // how it hangs on the next one to the left
  if (rel === '>') return e.parentNode instanceof Element && fits(e.parentNode, c, i + 1);
  if (rel === '+') return !!e.previousElementSibling && fits(e.previousElementSibling, c, i + 1);
  if (rel === '~') {
    for (let p = e.previousElementSibling; p; p = p.previousElementSibling) if (fits(p, c, i + 1)) return true;
    return false;
  }
  for (let p = e.parentNode; p instanceof Element; p = p.parentNode) if (fits(p, c, i + 1)) return true;
  return false;
}

export class Document extends Node {
  constructor(html) {
    super();
    this.nodeType = 9;
    this.append(...parse(html));
    this.documentElement = this.querySelector('html');
    this.head = this.querySelector('head');
    this.body = this.querySelector('body');
    this.hidden = false;
    this.visibilityState = 'visible';
    this.readyState = 'complete';
    this.fullscreenElement = null;
    this._focus = null;
    this.fonts = { ready: Promise.resolve(), load: () => Promise.resolve([]), check: () => true, status: 'loaded', addEventListener() {} };
  }
  get activeElement() {
    if (this._focus && !this._focus._shown) this._focus = null;
    return this._focus || this.body;
  }
  get title() {
    return this.querySelector('title').textContent;
  }
  set title(s) {
    this.querySelector('title').textContent = s;
  }
  createElement(t) {
    return make(t);
  }
  createElementNS(ns, t) {
    return make(t);
  }
  createTextNode(s) {
    return new Text(s);
  }
  createDocumentFragment() {
    return new Fragment();
  }
  getElementById(id) {
    for (const e of this._all()) if (e.id === id) return e;
    return null;
  }
  execCommand() {
    return false;
  }
  hasFocus() {
    return true;
  }
}
