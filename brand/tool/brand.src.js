/*HEAD*/
// Colours, by role. The same values are custom properties in brand.css. Canvas code takes them from here.
export const C = {
  tube: '#16141d', // the picture when it is off: page background, dark text on light
  deck: '#221f2c', // sheets and boxes on top of the tube
  panel: '#3b3650', // fields, buttons, rules
  snow: '#e6e3ec', // text, and the one thing to press
  dim: '#b4aec6', // second text
  off: '#928ba8', // locked, not available
  sky: '#b3a3e6', // names on the radio, curves, our own work in the air
  jam: '#f08a98', // lost signal and danger
  foe: '#ff5a3c', // the enemy. Only on maps, markers and lists that belong to a map. Never anything else there
  own: '', // our side, same rule. From MARKS
  goal: '', // the mission: where to go, and the frame round an enemy who is the mission. Same rule. From MARKS
  osd: '#ffffff', // the camera's own letters
};
// The mission and our own side, on every map and marker. This is the one place to change them: USE says which pair the game has.
// Light enough for grass, wood and a grey sky, and drawn with a dark edge because the blue one is weak against a clear sky.
export const MARKS = {
  blue: { goal: '#55c8ff', own: '#a9f0b0' },
  yellow: { goal: '#ffe21c', own: '#5aa2ff' },
};
const USE = 'blue';
export function marks(name = USE) {
  Object.assign(C, MARKS[name]);
  if (typeof document !== 'undefined') document.documentElement.style.setProperty('--own', C.own);
}
marks();
export const FONT = {
  body: 'Verdana,"DejaVu Sans",Geneva,sans-serif',
  osd: 'Menlo,Consolas,"DejaVu Sans Mono",monospace',
};

const ORDER = /*ORDER*/,
  GLYPH = /*GLYPH*/.split('|').map((s) => [parseInt(s), s.slice(s.indexOf('m'))]),
  // how far from one letter to the next, for every pair: one character each
  KERN = /*KERN*/,
  SPACE = /*SPACE*/,
  TORN = /*TORN*/,
  SYMBOL = /*SYMBOL*/;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// only what the alphabet has: capitals without accents, straight quotes, "and" for &
const plain = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s*&\s*/g, ' and ')
    .toUpperCase()
    .trim();

// One word as a path. Cap height 700, baseline at y 700. air: extra space between the letters.
export function letters(word, air = 0) {
  let x = 0,
    d = '',
    p = -1,
    w = 0;
  for (const c of plain(word)) {
    if (c === ' ') {
      x = w + SPACE;
      p = -1;
      continue;
    }
    const i = ORDER.indexOf(c);
    if (i < 0) return null;
    if (p >= 0) x += GLYPH[p][0] + (KERN.charCodeAt(p * ORDER.length + i) - 40) * /*QUANT*/ + /*KMIN*/ + air;
    d += `M${x} 0${GLYPH[i][1]}`;
    w = x + GLYPH[i][0];
    p = i;
  }
  return { d, w };
}

// A headline as HTML. The font size is the height of the capitals, the colour is the text colour. Every word is a drawing of its
// own, so a long name wraps like text. The words themselves are there too, for screen readers and for the tests.
export function headline(text, { air = 22 } = {}) {
  const words = plain(text)
    .split(/\s+/)
    .map((w) => letters(w, air));
  if (!text || words.includes(null)) return `<span class="hl-t">${esc(text)}</span>`; // a mark we do not have: plain text
  const em = (v) => +(v / 700).toFixed(3) + 'em';
  return (
    `<span class="hl"><span class="sr">${esc(text)}</span>` +
    words.map((l) => `<svg aria-hidden="true" viewBox="0 0 ${l.w} 700" style="width:${em(l.w)};height:1em"><path d="${l.d}"/></svg>`).join('') +
    '</span>'
  );
}
// Puts a headline in an element, only when the text is a new one.
export function setHead(el, text) {
  if (el.dataset.hl === text) return;
  el.dataset.hl = text;
  el.innerHTML = headline(text);
}
// Turns the text of h1 and h2 in a page into lettering. data-plain leaves one alone (whole sentences).
export function dress(root = document) {
  for (const e of root.querySelectorAll('h2:not([data-plain]):not([data-hl])')) if (e.textContent.trim()) setHead(e, e.textContent.trim());
}

// The word STATIC with the torn zone, standing still.
export const logo = ({ title = 'Static', cls = 'logo' } = {}) =>
  `<svg class="${cls}" role="img" aria-label="${esc(title)}" viewBox="/*LOGOBOX*/"><path fill="currentColor" d="${TORN}"/></svg>`;
// The symbol. It is drawn three times: eight lines, six lines up to 40 px, four lines up to 22 px.
export function symbol(px = 64, { title = '', cls = 'symbol', fill = 'currentColor' } = {}) {
  const [box, d] = SYMBOL[px > 40 ? 0 : px > 22 ? 1 : 2];
  return `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" ${title ? `role="img" aria-label="${esc(title)}"` : 'aria-hidden="true"'} width="${px}" height="${px}" viewBox="${box}"><path fill="${fill}" d="${d}"/></svg>`;
}
// Tab icon, as an address for <link rel="icon">. Dark on a light tab, light on a dark one.
export const favicon = () =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SYMBOL[2][0]}"><style>path{fill:${C.tube}}@media(prefers-color-scheme:dark){path{fill:${C.snow}}}</style><path d="${SYMBOL[2][1]}"/></svg>`,
  );

// The signal of a flight as a curve, for the report. v: values from 0 to 1, evenly spaced. lost: the picture was lost at the end.
export function signalCurve(v, { lost = false, title = 'Signal' } = {}) {
  const n = Math.max(1, v.length - 1),
    X = (i) => ((i / n) * (lost ? 378 : 400)).toFixed(1),
    Y = (q) => (106 - Math.min(1, Math.max(0, q)) * 100).toFixed(1),
    line = (c, d) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
  return `<svg class="curve" role="img" aria-label="${esc(title)}" viewBox="0 0 400 110" preserveAspectRatio="none"><path d="M0 109H400" stroke="#6a6286" vector-effect="non-scaling-stroke"/>${line(C.sky, 'M' + v.map((q, i) => X(i) + ' ' + Y(q)).join('L'))}${lost ? line(C.jam, `M378 ${Y(v[v.length - 1])}V109`) : ''}</svg>`;
}

// The logo that loses its hold: at rest for nine seconds, then sync slips for one. Between the slips nothing runs at all, only a
// timer. It waits while the page or the logo is out of sight, and stands still for people who have asked for less motion.
// o.slip(b): called with 0 to 1 while it slips and with 0 at the end, for a reading beside it. Returns {slip, stop}.
export function liveLogo(canvas, { every = 10000, len = 1000, color = C.snow, slip = null, title = 'Static' } = {}) {
  const X = -15,
    Y = -15,
    W = 4060, // the logo with room for the lines that slide out
    H = 730,
    path = new Path2D(letters('STATIC').d),
    off = document.createElement('canvas'),
    g = canvas.getContext('2d'),
    calm = matchMedia('(prefers-reduced-motion:reduce)');
  let k = 0,
    wide = 0,
    timer = 0,
    raf = 0,
    seen = true,
    dead = false;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', title);
  canvas.style.aspectRatio = W + '/' + H;
  const size = () => {
    const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
    if (!w || w === wide) return;
    wide = w;
    k = w / W;
    canvas.width = off.width = w;
    canvas.height = off.height = Math.round(H * k);
    const o = off.getContext('2d');
    o.scale(k, k);
    o.translate(-X, -Y);
    o.fillStyle = color;
    o.fill(path);
    draw(0);
  };
  // b 0: as in the logo. Up to 1: the zone grows upward and the lines shake
  const draw = (b) => {
    const w = canvas.width,
      h = canvas.height,
      y0 = 392 - b * 330,
      y1 = 560 + b * 150,
      n = Math.round((y1 - y0) / 21),
      r = (y1 - y0) / n,
      // from y a to y z, moved dx. Drawn on whole pixels, or the edges go grey
      row = (a, z, dx) => {
        a = Math.max(0, (a - Y) * k);
        z = Math.min(h, (z - Y) * k);
        if (z > a) g.drawImage(off, 0, a, w, z - a, dx * k, a, w, z - a);
      };
    g.clearRect(0, 0, w, h);
    row(Y, y0, 0);
    row(y1, H, 0);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      row(y0 + i * r + 3.5, y0 + (i + 1) * r - 3.5, (150 + b * 110) * (1 - u) ** 2.2 - 24 * Math.sin(u * Math.PI) + (b ? (Math.random() - 0.5) * 90 * b : 0));
    }
  };
  const wait = () => {
      clearTimeout(timer);
      if (!dead && seen && !document.hidden && !calm.matches) timer = setTimeout(go, every - len);
    },
    rest = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (k) draw(0);
      slip && slip(0);
      wait();
    },
    go = () => {
      clearTimeout(timer);
      if (raf || dead || !k) return;
      let t0 = 0,
        last = 0;
      const f = (t) => {
        t0 ||= t;
        if (t - t0 >= len || document.hidden || !seen) return rest();
        raf = requestAnimationFrame(f);
        if (t - last < 48) return; // twenty pictures a second, like the camera
        last = t;
        const b = Math.sin(((t - t0) / len) * Math.PI);
        draw(b);
        slip && slip(b);
      };
      raf = requestAnimationFrame(f);
    },
    ro = new ResizeObserver(size),
    io = new IntersectionObserver((e) => {
      seen = e[e.length - 1].isIntersecting;
      rest();
    }),
    vis = () => rest();
  size();
  ro.observe(canvas);
  io.observe(canvas);
  document.addEventListener('visibilitychange', vis);
  calm.addEventListener('change', vis);
  return {
    slip: go,
    draw, // one still picture, for tests
    stop() {
      dead = true;
      rest();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', vis);
      calm.removeEventListener('change', vis);
    },
  };
}
