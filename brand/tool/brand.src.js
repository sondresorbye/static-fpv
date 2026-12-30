/*HEAD*/
// Colours, by role. The menus are black, grey and white: r = g = b, never a tint. Colour is only for what means something (jam, foe, own, goal). The same values are custom properties in brand.css. Canvas code takes them from here.
export const C = {
  tube: '#141414', // the picture when it is off: page background, dark text on light
  deck: '#1f1f1f', // sheets and boxes on top of the tube
  panel: '#383838', // fields, buttons, rules
  snow: '#e6e6e6', // text, and the one thing to press
  dim: '#b4b4b4', // second text
  off: '#919191', // locked, not available
  sky: '#c0c0c0', // names on the radio, curves, a level or a new part. Light grey
  jam: '#f08a98', // lost signal and danger
  foe: '#ff5a3c', // the enemy. Only on maps, markers and lists that belong to a map. Never anything else there
  own: '#a9f0b0', // our side, same rule
  goal: '#55c8ff', // the mission: where to go, and the frame round an enemy who is the mission. Same rule
  cloth: '#a9f0b0', // our side out in the world: bands on the soldiers, panels, flags. The same as own. As light as this because a man at 40 metres is a few pixels in green grass, and because who cannot tell red from green must still see which is which
  osd: '#ffffff', // the camera's own letters
};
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
  return `<svg class="curve" role="img" aria-label="${esc(title)}" viewBox="0 0 400 110" preserveAspectRatio="none"><path d="M0 109H400" stroke="#6a6a6a" vector-effect="non-scaling-stroke"/>${line(C.sky, 'M' + v.map((q, i) => X(i) + ' ' + Y(q)).join('L'))}${lost ? line(C.jam, `M378 ${Y(v[v.length - 1])}V109`) : ''}</svg>`;
}

// The logo that loses its hold: at rest for nine seconds, then sync slips for one. Between the slips nothing runs at all, only a
// timer. It waits while the page or the logo is out of sight, and stands still for people who have asked for less motion.
// o.slip(b): called with 0 to 1 while it slips and with 0 at the end, for a reading beside it. Returns {slip, stop, draw, live, beat}.
// live(true) makes it the picture of a video link instead, never quite still, until live(false): see onAir() below. Who draws
// pictures of his own beside it calls beat(t) in each of them, and the logo draws in the same ones instead of asking for more
export function liveLogo(canvas, { every = 10000, len = 1000, color = C.snow, slip = null, tear = null, title = 'Static' } = {}) {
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
    dead = false,
    on = false,
    air = null;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', title);
  canvas.style.aspectRatio = W + '/' + H;
  // Chrome pays for every canvas on the page by its size, in each picture, also when it is empty and nothing is drawn on it. So the still
  // word has no pixels while the one on the air covers for it. How large it is on the page is in its style
  const full = (v = true) => {
    canvas.width = v ? off.width : 1;
    canvas.height = v ? off.height : 1;
  };
  const size = () => {
    const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
    if (!w || w === wide) return;
    wide = w;
    k = w / W;
    off.width = w;
    off.height = Math.round(H * k);
    if (!(air && air.on)) full();
    const o = off.getContext('2d');
    o.scale(k, k);
    o.translate(-X, -Y);
    o.fillStyle = color;
    o.fill(path);
    if (!(air && air.on)) draw(0);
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
      if (dead || !seen || document.hidden || calm.matches) return;
      if (!on) timer = setTimeout(go, every - len);
      else if (k) (air ||= onAir(canvas, off, { X, Y, H, slip, tear, full })).run();
    },
    rest = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      air && air.halt(on && seen && !dead && !calm.matches); // a tab that is hidden keeps its last picture
      if (k && !(air && air.on)) draw(0);
      slip && slip(0);
      wait();
    },
    go = (kind) => {
      if (on && air && air.on) return air.fault(kind);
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
    slip: go, // now. On the air: 'tear', 'big' (as without a word) or 'loss'
    draw, // one still picture, for tests
    get air() {
      return air; // tears, losses and pictures so far, when the last fault began, and if it runs. For tests
    },
    live(v) {
      if (on === !!v) return;
      on = !!v;
      rest();
    },
    beat(t) {
      on && air && air.beat(t);
    },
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

// ---- the logo on the air ----
// Every number of it. Times in ms, lengths in points on the page, strengths 0 to 1
export const AIR = {
  pic: 40, // from one picture to the next: 25 a second
  lines: 288, // lines in the height of the window, the same as the static in post.js
  gap: [2000, 5000], // from the start of one tear to the start of the next
  twice: 0.22, // how often a second one follows at once
  again: [130, 420], // and how long after the end of the first
  len: [380, 1000], // how long a tear lasts
  amp: [0.45, 1], // how strong it is
  big: 0.82, // from here the readings beside the logo go with it, and the hiss is heard
  told: 7000, // but never two of them closer than this
  loss: 250, // the whole word breaks up
  far: [16000, 34000], // from one such loss to the next
  after: 420, // the tear that lasts while the picture finds its hold again
  grain: 0.7, // noise that is always there
  around: 0.85, // how much of it there is round the letters, where the letters have 1
  ghost: 0.1, // the echo of the word, from a wall somewhere
};
// Noise ready made: 512 points wide and 384 lines high, and it goes round sideways. Worked out once, one tile for each picture, so that
// nothing is felt. snow: an empty channel, the same sum as the static in post.js, 0 to 255 for how light. Without: only what is lighter
// and darker than the picture, -255 for quite black to 255 for quite white. Numbers and not a canvas, see grain() in onAir()
let TILES = null;
const TW = 512,
  TH = 384;
function tile(R, snow) {
  const d = new Int16Array(TW * TH),
    // grains of three lengths, and spikes with a tail behind them
    cells = snow ? [132, 41] : [300, 132, 41],
    part = snow ? [0.66, 0.34] : [0.56, 0.3, 0.14],
    v = cells.map((n) => new Float32Array(n)),
    line = new Float32Array(TW),
    spike = new Float32Array(TW);
  for (let y = 0; y < TH; y++) {
    line.fill(-0.5);
    spike.fill(0);
    for (let j = 0; j < cells.length; j++) {
      const n = cells[j],
        a = v[j],
        at = R() * n;
      for (let i = 0; i < n; i++) a[i] = R();
      for (let x = 0; x < TW; x++) {
        const q = at + (x * n) / TW,
          i = Math.floor(q),
          f = q - i,
          s = f * f * (3 - 2 * f);
        line[x] += part[j] * (a[i % n] * (1 - s) + a[(i + 1) % n] * s);
      }
    }
    for (let i = (snow ? 5 : 2) * R() * 1.6; i > 0.8; i--) {
      const x0 = Math.floor(R() * TW),
        l = 5 + R() * (snow ? 13 : 22),
        s = 0.45 + 0.55 * R();
      for (let x = 0; x < l; x++) spike[(x0 + x) % TW] = Math.max(spike[(x0 + x) % TW], s * (1 - x / l));
    }
    for (let x = 0; x < TW; x++) {
      const o = y * TW + x;
      if (snow) d[o] = 13 + 235 * Math.min(1, Math.max(0, 0.43 + line[x] * 1.15 * 0.85 + spike[x] * 0.42));
      else {
        const n = line[x] * 1.7,
          w = n + spike[x] > 0;
        d[o] = 255 * Math.min(1, Math.abs(n) ** 1.25 * (w ? 0.7 : 0.9) + spike[x] * 0.6) * (w ? 1 : -1);
      }
    }
  }
  return d;
}

// The word as a video link brings it: two canvases over the still one. The first has the word in full sharpness, cut in lines that never
// lie quite right. The second, a small one with one point for each video line, has the noise: over the letters, at their edges and around
// them, and it fades out before it ends. Nothing is made while it runs. The word is copied from a picture that is there already, and the
// noise is worked out point by point in one go: as four pictures laid over each other it took longer than the word
function onAir(canvas, off, { X, Y, H, slip, tear, full }) {
  const make = (px) => {
      const c = document.createElement('canvas');
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = `position:absolute;pointer-events:none;display:none;max-width:none${px ? ';image-rendering:pixelated' : ''}`;
      canvas.parentNode.append(c);
      return c;
    },
    word = make(),
    snow = make(true),
    g = word.getContext('2d'),
    a = snow.getContext('2d'),
    soft = document.createElement('canvas'), // the word as wide as the link can carry it: a little soft sideways, never up and down
    drift = new Float32Array(256), // slow bands of more and less, one number for each line, and round again
    A = AIR,
    me = { on: false, tears: 0, losses: 0, pics: 0, at: 0, run, beat, halt, fault, paint };
  // random numbers of its own: those of the game belong to the flight
  let seed = 1 + ((performance.timeOrigin + performance.now()) % 2147483000 | 0);
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    span = (p) => p[0] + (p[1] - p[0]) * R();
  let raf = 0, // not 0: it runs
    led = false, // by beat(), and not by pictures of its own
    due = 0,
    k = 0, // pixels for one unit of the letters
    dot = 1, // pixels for one point
    L = 5, // pixels for one line
    PX = 0,
    top = 0, // where in the noise the word begins, in lines
    N = 0,
    wide = null, // how much noise there is where, 0 to 255 for each point: it fades out all round
    mask = null, // and with most of it in the letters themselves
    edge = null, // from where to where on each line there is any
    im = null, // the noise of one picture
    pts = null, // the same, one number for each point
    was = '',
    kind = '', // what is wrong now: tear or loss
    t0 = 0,
    len = 0,
    amp = 0,
    way = 1,
    told = false,
    said = -1e9,
    next = 0,
    far = 0,
    slipAt = 0, // the small one: a few lines, for a picture or two
    slipY = 0,
    slipN = 0,
    slipX = 0,
    slipT = 0;
  for (let y = 0; y < 256; y++) {
    const p = (y / 256) * 2 * Math.PI;
    drift[y] = 0.76 + 0.12 * Math.sin(p * 3) + 0.08 * Math.sin(p * 7 + 1) + 0.04 * Math.sin(p * 19 + 2);
  }
  function size() {
    const now = off.width + ' ' + innerWidth + ' ' + innerHeight;
    if (now === was) return;
    was = now;
    const w = off.width,
      h = off.height,
      css = canvas.clientWidth;
    dot = w / css;
    k = w / 4060;
    L = Math.max(2, Math.round((innerHeight * dot) / A.lines));
    // out to the edge of the window on the left, and as far up and down as there is room for
    const side = Math.round(innerWidth * 0.05),
      up = Math.round((innerHeight * 0.12 * dot) / L);
    PX = Math.round(side * dot);
    top = up;
    N = Math.min(250, up * 2 + Math.ceil(h / L));
    word.width = w + PX * 2;
    word.height = soft.height = h;
    soft.width = w;
    snow.width = css + side * 2;
    snow.height = N;
    word.style.left = snow.style.left = canvas.offsetLeft - side + 'px';
    word.style.width = snow.style.width = css + side * 2 + 'px';
    word.style.top = canvas.offsetTop + 'px';
    word.style.height = h / dot + 'px';
    snow.style.top = canvas.offsetTop - (up * L) / dot + 'px';
    snow.style.height = (N * L) / dot + 'px';
    const s = soft.getContext('2d'),
      r = Math.max(1, Math.round(dot * 0.9));
    s.globalCompositeOperation = 'lighter';
    s.globalAlpha = 1 / (2 * r + 1);
    for (let i = -r; i <= r; i++) s.drawImage(off, i, 0);
    s.globalCompositeOperation = 'destination-over'; // and its echo under it
    s.globalAlpha = A.ghost;
    s.drawImage(off, Math.round(dot * 15), 0);
    const sw = snow.width,
      c = document.createElement('canvas'),
      m = c.getContext('2d'),
      ph = [R() * 7, R() * 7, R() * 7],
      ex = side + css * 0.26,
      ey = up + (h / L) * 0.5;
    c.width = sw;
    c.height = N;
    m.drawImage(off, side, up, css, h / L);
    const at = m.getImageData(0, 0, sw, N).data;
    im = a.createImageData(sw, N);
    pts = new Uint32Array(im.data.buffer);
    wide = new Uint8Array(sw * N);
    mask = new Uint8Array(sw * N);
    edge = new Uint16Array(N * 2);
    for (let y = 0; y < N; y++) {
      let from = sw,
        to = 0;
      for (let x = 0; x < sw; x++) {
        // how far in from the edge, with an edge that is nowhere straight
        const wave = 0.13 * Math.sin(x * 0.011 + ph[0]) + 0.09 * Math.sin(x * 0.029 + y * 0.05 + ph[1]) + 0.07 * Math.sin(y * 0.19 + ph[2]),
          qx = Math.max(0, 1 - Math.min(x, sw - 1 - x) / ex),
          qy = Math.max(0, 1 - Math.min(y, N - 1 - y) / ey),
          e = Math.max(0, 1 - Math.sqrt(qx * qx + qy * qy)),
          f = Math.min(1, e * (1 + wave) * (0.9 + 0.1 * e)),
          v = 255 * f * f * (3 - 2 * f),
          i = y * sw + x,
          l = at[i * 4 + 3] / 255;
        wide[i] = v;
        mask[i] = 255 * l + v * A.around * (1 - l);
        if (mask[i]) {
          from = Math.min(from, x);
          to = x + 1;
        }
      }
      edge[y * 2] = from;
      edge[y * 2 + 1] = to;
    }
  }
  // one line of the word or some of them, from pixel y to z, moved dx pixels
  const strip = (y, z, dx) => {
    if (z > y) g.drawImage(soft, 0, y, soft.width, z - y, PX + dx, y, soft.width, z - y);
  };
  // the noise from line y to line z. T: which tile, v: how strong, M: how much there is where, t: when, for the slow bands (-1: none)
  const grain = (T, y, z, v, M, t) => {
    const w = snow.width,
      p = pts,
      e = edge,
      sy = Math.floor(R() * (TH - (z - y))) - y,
      sx = Math.floor(R() * TW),
      roll = t < 0 ? 0 : 256 - Math.floor((t * 0.018) % 256);
    for (; y < z; y++) {
      const row = (y + sy) * TW,
        to = y * w + e[y * 2 + 1],
        q = Math.round(Math.min(1, v) * (t < 0 ? 1 : drift[(y + roll) % 256]) * 16448); // 2^22 / 255
      // whole numbers and no choice to make for a point: black or white is in the sign. Math.imul is twice as fast as * here
      for (let i = y * w + e[y * 2], x = e[y * 2] + sx; i < to; i++, x++) {
        const n = T[row + (x & (TW - 1))],
          s = n >> 31;
        p[i] = ((Math.imul(Math.imul((n ^ s) - s, M[i]), q) >>> 22) << 24) | (~s & 0xffffff);
      }
    }
  };
  // an empty channel over it. The grain that is there already shows through
  const empty = (T, y, z, v, M, t) => {
    const w = snow.width,
      p = pts,
      e = edge,
      sy = Math.floor(R() * (TH - (z - y))) - y,
      sx = Math.floor(R() * TW),
      roll = t < 0 ? 0 : 256 - Math.floor((t * 0.018) % 256);
    v = Math.min(1, v);
    for (; y < z; y++) {
      const row = (y + sy) * TW,
        d = t < 0 ? 1 : drift[(y + roll) % 256],
        to = y * w + e[y * 2 + 1];
      for (let i = y * w + e[y * 2], x = e[y * 2] + sx; i < to; i++, x++) {
        const all = M[i] * d;
        if (all < 1) continue;
        const under = Math.min(1, (p[i] >>> 24) / all) * (1 - v), // how much of the grain is left
          o = v + under,
          l = (T[row + (x & (TW - 1))] * v + (p[i] & 255) * under) / o;
        p[i] = ((o * all) << 24) | ((l | 0) * 0x10101);
      }
    }
  };
  // one picture. b: how torn, 0 to 1. gone: the word itself is lost, 0 to 1, and then b is 1
  function paint(t, b, gone) {
    const h = soft.height,
      y0 = 392 - b * 330,
      y1 = 560 + b * 150,
      za = Math.round((y0 - Y) * k),
      zb = Math.min(h, Math.round((y1 - Y) * k)),
      shake = dot * (0.45 + b * 1.6);
    me.pics++;
    g.clearRect(0, 0, word.width, h);
    if (gone) {
      // lines in bunches, thrown out along a curve that is another one in each picture, and some do not come at all
      const p = R() * 7,
        q = R() * 7;
      for (let y = 0; y < h; ) {
        const z = Math.min(h, y + L * (1 + Math.floor(R() * R() * 5))),
          u = y / h;
        if (R() > gone * 0.34) {
          g.globalAlpha = 1 - gone * 0.7 * R();
          strip(y, z, Math.round(way * gone * soft.width * (0.06 * Math.sin(u * 5 + p) + 0.035 * Math.sin(u * 17 + q) + (R() - 0.5) * (R() < 0.3 ? 0.3 : 0.07))));
        }
        y = z;
      }
      g.globalAlpha = 1;
    } else {
      // where it holds, every line is only a hair off, together with its neighbours
      let from = 0,
        dx = 0;
      for (let y = 0; y < h; y += L) {
        if (y + L > za && y < zb) {
          strip(from, Math.min(y, za), dx);
          y = from = Math.max(y, zb);
          y -= L;
          dx = 0;
          continue;
        }
        let o = 0.9 * Math.sin(y * 0.021 + t * 0.0033) + 0.6 * Math.sin(y * 0.071 - t * 0.0071) + (R() - 0.5) * 2;
        if (y >= slipY && y < slipY + slipN && t < slipT) o += slipX;
        o = Math.round(o * shake);
        if (o !== dx) {
          strip(from, y, dx);
          from = y;
          dx = o;
        }
      }
      strip(from, h, dx);
      // the torn zone, as in the logo
      const n = Math.round((y1 - y0) / 21),
        r = (y1 - y0) / n,
        turn = way > 0 ? 1 : 1 - 2 * Math.min(1, b * 1.6);
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1),
          s = (150 + b * 110) * turn * (1 - u) ** 2.2 - 24 * Math.sin(u * Math.PI) + (R() - 0.5) * (9 + 90 * b);
        strip(Math.max(0, Math.round((y0 + i * r + 3.5 - Y) * k)), Math.min(h, Math.round((y0 + (i + 1) * r - 3.5 - Y) * k)), Math.round(s * k));
      }
    }
    // the noise
    if (!TILES) TILES = [];
    if (TILES.length < 5) TILES.push(tile(R, TILES.length > 2));
    const M = b > 0.15 ? wide : mask, // when the letters have moved, the noise must not show where they were
      when = gone ? -1 : t,
      some = TILES[Math.min(TILES.length - 1, Math.floor(R() * 3))],
      full = TILES[Math.min(TILES.length - 1, 3 + Math.floor(R() * 2))];
    grain(some, 0, N, A.grain * (0.92 + 0.16 * R()) + b * 0.2, M, when);
    if (TILES.length > 3) {
      if (gone)
        // the empty channel comes and goes in bands, and what is left of the word is seen between them
        for (let y = 0; y < N; ) {
          const z = Math.min(N, y + 2 + Math.floor(R() * 12));
          empty(full, y, z, gone * (0.4 + 0.55 * R()), M, when);
          y = z;
        }
      else if (b) {
        // where the lines tear, the channel itself shows
        const from = top + za / L,
          high = (zb - za) / L;
        for (let i = 0; i < 5; i++) {
          const y = Math.max(0, Math.round(from + high * R() * R() - 1));
          empty(full, y, Math.min(N, y + 1 + Math.floor(R() * 4)), b * (0.25 + 0.45 * R()), M, when);
        }
      }
    }
    a.putImageData(im, 0, 0);
  }
  // what: tear, big or loss. Without a word it is a big one that is told at once
  function fault(what) {
    const t = performance.now();
    begin(t, what === 'loss' ? 'loss' : 'tear', what === 'tear' ? A.amp[0] + (A.big - A.amp[0]) * R() : 1, what !== 'tear');
  }
  function begin(t, what, v, must) {
    kind = what;
    t0 = t;
    amp = v;
    len = what === 'loss' ? A.loss + A.after : v >= A.big ? A.len[1] * (0.8 + 0.2 * R()) : span(A.len);
    way = R() < 0.8 ? 1 : -1;
    told = v >= A.big && (must || t - said > A.told);
    if (told) said = t;
    next = t + Math.max(len + A.again[0], span(A.gap));
    if (what === 'loss') me.losses++;
    else me.tears++;
    me.at = t;
    if (told && tear) tear(what === 'loss' ? 1 : v * 0.7, len / 1000);
  }
  // the page draws a picture now, and the logo comes with it: two that draw in turn have the whole page put together twice as often
  function beat(t) {
    if (!raf) return;
    if (!led) cancelAnimationFrame(raf);
    led = true;
    show(t);
  }
  function step(t) {
    raf = requestAnimationFrame(step);
    show(t);
  }
  function show(t) {
    if (t < due) return;
    due = Math.max(due + A.pic, t + A.pic / 2);
    size();
    if (!kind && t >= next) {
      if (t >= far) {
        far = t + span(A.far);
        begin(t, 'loss', 1, true);
      } else begin(t, 'tear', span(A.amp), false);
    }
    if (t >= slipAt) {
      slipAt = t + 160 + 900 * R();
      slipT = t + (R() < 0.6 ? 30 : 70);
      slipY = Math.floor(R() * N) * L;
      slipN = L * (1 + Math.floor(R() * 5));
      slipX = (R() - 0.4) * 16;
    }
    let b = 0,
      gone = 0;
    if (kind) {
      const e = t - t0; // can be a little below 0: the browser's time for a picture is from before it was asked for
      if (e >= len) {
        if (kind === 'tear' && R() < A.twice) next = Math.min(next, t + span(A.again));
        kind = '';
        if (told && slip) slip(0);
        told = false;
      } else if (kind === 'loss') {
        if (e < A.loss) gone = e < A.pic * 0.9 ? 0.75 : 1;
        b = gone ? 1 : 0.6 * (1 - (e - A.loss) / A.after);
      } else b = amp * Math.sin((Math.max(0, e) / len) * Math.PI) ** 0.75 * (0.88 + 0.12 * R());
      if (told && slip) slip(b);
    }
    paint(t, b, gone);
  }
  function run() {
    if (raf) return;
    const t = performance.now();
    full(false);
    word.style.display = snow.style.display = 'block';
    me.on = true;
    led = false;
    kind = '';
    due = slipAt = 0;
    next = t + 1200 + 1500 * R();
    far = Math.max(far, t + 9000 + 9000 * R());
    raf = requestAnimationFrame(step);
  }
  function halt(keep) {
    cancelAnimationFrame(raf);
    raf = 0;
    kind = '';
    told = false;
    if (keep || !me.on) return;
    me.on = false;
    full();
    word.style.display = snow.style.display = 'none';
  }
  return me;
}
