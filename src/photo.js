// The photograph of the nine: a page with one worn picture, their names in handwriting, and a pencil line through whoever is dead.
// Seen for a moment after a mission report, and from the mission list. The picture is made by photo/, the people are in nine.js.
import { NINE, SPOT } from './ninepic.js';
import { lineOf } from './nine.js';
import { CREW, SQUAD } from './story/crew.js';
const $ = (s, e = document) => e.querySelector(s);
// the print in its own units: the picture is 1500 by 1000, with a white edge that is wider below, where the names are
const W = 1620,
  H = 1262,
  X = 60,
  Y = 58;
const BACK = ['ask', 'rim', 'tinde', 'eik', 'siv', 'berg'], // the names stand in two rows, like the people
  ORDER = [...SQUAD].sort((a, b) => SPOT[a][0] - SPOT[b][0]); // from left to right

// ---- handwriting ----
// Every letter as the points the pencil passes, and how far it is to the next letter. A small letter is 10 high. | lifts the pencil
const HAND = {
  a: [11, '8,8 5,10 1.5,8 0,4 1.5,.6 4.5,.6 7.5,4 8.2,9 8,3 9,.5 11,1.5'],
  b: [10, '1,21 .6,10 .8,1 3.5,0 7,2 7.5,6 5,9 1.5,7'],
  c: [8.5, '7,8 4.5,10 1.2,7.5 .3,4 2,.6 5,.4 8.5,2.5'],
  d: [11, '8,8 5,10 1.5,8 0,4 1.5,.6 4.5,.6 7.5,4 9.5,21 8.3,6 8.8,.8 11,1.5'],
  e: [8.5, '.8,4.5 5,5.5 7,7.8 5,10 2,8.5 .4,4.5 2,.6 5,.4 8.5,2.5'],
  f: [7, '8,19.5 6,21 4,18 3,8 2,-4 1,-8|0,9.5 7,10.5'],
  g: [11, '8,8 5,10 1.5,8 0,4 1.5,1 4.5,1 7.5,4.5 8,9 7.4,-3 5.5,-8.5 2,-8.5 1,-6 5,-2.5 11,2'],
  h: [10, '1,21 .7,10 .5,0|.9,5 3.5,9 6,9.6 7,7 6.8,2 8,.5 9.8,1.5'],
  i: [4.5, '1,9.5 .8,3 1.6,.6 4,1.5|1.8,14 2.1,14.6'],
  k: [8.5, '1,21 .6,10 .5,0|7,9.5 3.5,6.5 1,4.6 4,3.6 8,.3'],
  l: [5, '.5,3 4,14 4.2,20 2.6,21 1.4,15 1.4,4 2.6,.6 5,1.5'],
  m: [14, '.5,9.5 1,5 .8,0|1,5 3,9 5,9.6 5.8,7 5.6,.2|5.8,5.5 8,9 10,9.6 11,7 10.8,2 12,.5 13.5,1.2'],
  n: [10, '.5,9.5 1,5 .8,0|1,5 3.5,9 6,9.6 7,7 6.8,2 8,.5 9.8,1.5'],
  o: [9, '5,10 1.5,8 .3,4 2,.4 5,.3 7.6,3.5 7.4,7.6 5,10 4.4,9'],
  p: [9.5, '1,9.5 1,0 .4,-9|1,5.5 3.5,9.6 7,9 8,5.5 6,1 3,.3 1,2'],
  r: [7.5, '.5,9.5 1,5 .8,0|1,5 3,8.8 5.6,9.8 7,9'],
  s: [8, '6.5,8.6 4,10 1.6,8.4 3.4,5.6 6,3 4.5,.3 1,.5 0,2'],
  t: [7.5, '3,17 2.2,8 2.4,2 4,.4 6.5,1.6|0,11 6.5,11.8'],
  u: [10, '.6,9.5 .4,3.5 2,.4 4.6,1.4 7.2,9.5 7,3 8,.5 10,1.5'],
  y: [9, '.6,9.5 .6,4.5 2.4,2.4 5,3.6 7.5,9.5 6.8,-2 4.5,-8.5 1.2,-8 1.6,-5.5 8,-.5'],
  T: [11, '0,19.5 6,20.5 14,21.5|7,20.5 6.4,10 6,0'],
  J: [12, '3,20 12,21|8,20.5 7.8,8 6,.5 2.5,-1 0,2.5'],
  S: [13, '11,18.5 8,21.5 3.5,20 2.6,15.5 7,11.5 10,7 8,1.5 3.5,0 0,3'],
  D: [14.5, '2,20 1.6,10 1.4,0|-.5,20 5,21 11,17 12.5,9.5 9,2 3.5,-.4 .2,.6'],
  K: [13, '1.6,21 1.4,10 1,0|11.5,20.5 6,13.5 1.6,9.5 6,6.5 12,0'],
  R: [13, '1.6,20.5 1.4,10 1,0|0,19.5 5,21.5 10,19 9.6,13.5 5,10.5 1.6,10.5|5,10.5 8,5 12.5,0'],
  P: [12, '1.6,20.5 1.4,10 1,0|0,19.5 5,21.5 10.2,19 9.8,13 5,10 1.5,10.5'],
  L: [12, '2,21 1.4,10 1.2,1 6,.3 11.5,1.4'],
  V: [12, '0,20.5 3,10 5.5,0 8.5,10 12.5,21'],
};
// the same every time: a hand that is a little unsteady, not a new hand for each look
const dice = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
const f1 = (v) => +v.toFixed(1);
// a soft curve through the points
const curve = (p) => {
  let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, e] = [p[i - 1] || p[i], p[i], p[i + 1], p[i + 2] || p[i + 1]];
    d += `C${f1(b[0] + (c[0] - a[0]) / 6)} ${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (e[0] - b[0]) / 6)} ${f1(c[1] - (e[1] - b[1]) / 6)} ${f1(c[0])} ${f1(c[1])}`;
  }
  return d;
};
// text with its middle at x and its feet at y. Returns [path, width]
export function write(text, x, y, k, seed) {
  const r = dice(seed);
  let w = 0;
  for (const c of text) w += c === ' ' ? 7 : HAND[c][0] + 0.6;
  let at = x - (w * k) / 2,
    d = '';
  const tip = r() * 0.03;
  for (const c of text) {
    if (c === ' ') {
      at += 7 * k;
      continue;
    }
    const [adv, pts] = HAND[c],
      up = r() * 0.7,
      big = 1 + r() * 0.05;
    for (const s of pts.split('|'))
      d += curve(
        s.split(' ').map((p) => {
          const [a, b] = p.split(',').map(Number);
          return [at + (a + b * 0.2 + r() * 0.25) * k * big, y - (b + up + r() * 0.25) * k * big + (at - x) * tip];
        }),
      );
    at += (adv + 0.6) * k;
  }
  return [d, w * k];
}
// a line drawn with a ruler nobody had: from a to b, a little bowed and not quite steady
const stroke = (a, b, seed, wild = 1) => {
  const r = dice(seed),
    n = 9,
    L = Math.hypot(b[0] - a[0], b[1] - a[1]),
    [u, v] = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L],
    bow = r() * L * 0.02;
  return curve(
    Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1),
        o = bow * 4 * t * (1 - t) + r() * L * 0.0035 * wild;
      return [a[0] + (b[0] - a[0]) * t + u * o, a[1] + (b[1] - a[1]) * t + v * o];
    }),
  );
};
// pencil: a pale edge where the paper gave way, the line, and a second pass that did not quite follow it
const pencil = (d, w, c = '') => `<g class="pn ${c}"><path pathLength="1" class="g" d="${d}" stroke-width="${w * 1.9}"/><path pathLength="1" d="${d}" stroke-width="${w}"/><path pathLength="1" class="t" d="${d}" stroke-width="${w * 0.5}" transform="translate(${f1(w * 0.35)} ${f1(-w * 0.3)})"/></g>`;

export class Photo {
  constructor(camp) {
    this.camp = camp;
    this.G = camp.G;
    this.el = null;
  }
  // made the first time it is looked at
  make() {
    if (this.el) return;
    const names = [],
      lines = [];
    ORDER.forEach((id, i) => {
      const [hx, hy, bx, by] = SPOT[id],
        name = CREW[id].name,
        nx = X + ((hx + bx) / 2) * 1500,
        ny = BACK.includes(id) ? 1126 : 1206,
        [d, w] = write(name, nx, ny, 1.95, 77 + i * 31),
        h = (by - hy) * 1000,
        px = X + hx * 1500,
        py = Y + hy * 1000;
      names.push(`<g data-n="${id}"><path class="un" d="${stroke([nx - w / 2, ny + 13], [nx + w / 2 + 6, ny + 10], 9 + i)}"/>${pencil(d, 3.1)}</g>`);
      // through the person, over the chest so that the face is left alone, and through the name. Two passes, pressed harder the first time
      const a = [px - h * 0.6, py + h * 0.72],
        b = [px + h * 0.66, py + h * 0.36];
      lines.push(`<g data-l="${id}">${pencil(stroke(a, b, 5 + i * 7, 2), 5.2, 'a')}${pencil(stroke([a[0] + h * 0.05, a[1] + 1], [b[0] - h * 0.09, b[1] + 3], 8 + i * 3), 2.6, 'a')}${pencil(stroke([nx - w / 2 - 14, ny - 11], [nx + w / 2 + 20, ny - 19], 3 + i * 5, 2), 4.2, 'b')}</g>`);
    });
    $('#ui').insertAdjacentHTML(
      'beforeend',
      `<section class="panel" id="nine" hidden><h2 class="sr">The nine</h2><div class="room"><div class="print"><img alt="Nine soldiers in front of a trench. The shadow of the one who took the picture lies in the foreground." src="${NINE}"><i class="grain"></i><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><filter id="lead" x="-10%" y="-40%" width="120%" height="180%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 4 0 -.95" result="m"/><feComposite in="d" in2="m" operator="in"/></filter>${names.join('')}${lines.join('')}</svg>${ORDER.map((id) => `<button data-id="${id}"></button>`).join('')}</div></div><p class="say" aria-live="polite"></p><div class="bar"><button class="go" id="n-on"></button></div></section>`,
    );
    const e = (this.el = $('#nine'));
    this.print = $('.print', e);
    for (const b of e.querySelectorAll('.print button')) {
      const id = b.dataset.id,
        [hx, hy, bx, by] = SPOT[id],
        h = by - hy;
      // front row on top, so that whoever sits in front is the one that is pointed at
      b.style.cssText = `left:${((X + (Math.min(hx, bx) - 0.036) * 1500) / W) * 100}%;top:${((Y + (hy - h * 0.32) * 1000) / H) * 100}%;width:${((Math.abs(hx - bx) + 0.072) * 1500 * 100) / W}%;height:${(h * 2.1 * 1000 * 100) / H}%;z-index:${BACK.includes(id) ? 1 : 2}`;
      b.onfocus = () => this.pick(id, true);
      // only a mouse that moves: the picture slides under one that lies still
      b.onmousemove = (e) => (e.movementX || e.movementY) && this.at !== id && this.pick(id, true);
      b.onclick = () => this.pick(id, true);
    }
    $('.print', e).onmouseleave = () => this.pick(null);
    $('#n-on').onclick = () => this.leave();
    $('.grain', e).style.backgroundImage = `url(${grain()})`;
  }
  // next: what comes after it (a function) and what the button says. Without it, it was opened from the list and Back closes it
  show(next, label) {
    this.make();
    const M = this.camp.mem,
      D = M.d;
    this.next = next || null;
    // a line that was drawn for somebody who is alive after all: that mission was flown again
    for (const id in D.struck) if (D.lost[id] !== D.struck[id]) delete D.struck[id];
    this.fresh = ORDER.filter((id) => D.lost[id] && !D.struck[id]);
    for (const id of this.fresh) D.struck[id] = D.lost[id]; // seen now, whatever he presses
    M.save();
    const order = this.camp.order;
    this.text = {};
    for (const id of ORDER) {
      const at = D.lost[id];
      this.text[id] = `<b>${CREW[id].name}</b> <span>${lineOf(id, M, order)}</span>${at ? `<em>Lost in ${this.camp.nameOf(at)}</em>` : ''}`;
      $(`[data-id=${id}]`, this.el).setAttribute('aria-label', CREW[id].name + '. ' + lineOf(id, M, order) + (at ? ' Lost in ' + this.camp.nameOf(at) + '.' : ''));
      const l = $(`[data-l=${id}]`, this.el);
      l.setAttribute('class', D.lost[id] ? (this.fresh.includes(id) ? 'wait' : 'on') : '');
    }
    $('#n-on').innerHTML = next ? `${label} <kbd>Enter</kbd>` : 'Back <kbd>Esc</kbd>';
    this.t = 0;
    this.i = -1;
    this.held = false; // he has begun to look for himself, so it waits for him
    this.pad = null;
    this.at = null;
    this.cam(null, 0);
    this.pick(null);
    window.ui.go('nine');
    $('#n-on').focus({ preventScroll: true });
    // when each thing happens: one after the other, quicker when they are many
    const n = this.fresh.length,
      each = n ? Math.max(0.95, 3 - n * 0.35) : 0;
    this.plan = this.fresh.map((id, i) => ({ id, t: 0.9 + i * each, draw: 0.9 + i * each + Math.min(1.15, each * 0.5) }));
    this.out = n ? 0.9 + n * each + 0.5 : 0; // the whole picture again
    this.end = next ? (n ? this.out + 2.6 : 3) : Infinity;
    if (!window.G || !/^#test/.test(location.hash)) this.run();
  }
  // its own clock, only while the page is on the screen
  run() {
    let last = performance.now();
    const f = (now) => {
      if (window.ui.cur !== 'nine') return;
      this.step(Math.min(0.25, (now - last) / 1000));
      last = now;
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }
  step(dt) {
    if (window.ui.cur !== 'nine') return;
    const a = this.t;
    this.t += dt;
    const on = (t) => a < t && this.t >= t;
    for (const p of this.plan) {
      if (on(p.t) && !this.held) this.cam(p.id, 1.15);
      if (on(p.draw)) this.draw(p.id);
    }
    if (this.out && on(this.out) && !this.held) this.cam(null, 1.6);
    this.radio();
    if (!this.held && this.t > this.end) this.leave();
  }
  // move in on one of them, or out again
  cam(id, sec) {
    const s = this.print.style;
    s.transitionDuration = sec + 's';
    if (!id) return void (s.transform = 'rotate(-.6deg)');
    const [hx, hy, bx, by] = SPOT[id],
      x = (X + ((hx + bx) / 2) * 1500) / W,
      y = (Y + (hy * 0.6 + by * 0.4) * 1000) / H,
      k = 2.5;
    s.transform = `translate(${((0.5 - x) * k * 100).toFixed(2)}%,${((0.5 - y) * k * 100).toFixed(2)}%) scale(${k}) rotate(-.6deg)`;
  }
  draw(id) {
    const l = $(`[data-l=${id}]`, this.el);
    l.setAttribute('class', 'on now');
    this.G.snd.pencil && this.G.snd.pencil(0.62);
    this.G.snd.pencil && this.G.snd.pencil(0.3, 0.8);
  }
  // the one that is looked at. own: he did it himself
  pick(id, own) {
    if (own && id) {
      if (this.t < 0.3 && !this.next) return;
      if (!this.held) {
        this.held = true;
        for (const p of this.plan) if (this.t < p.draw) this.plan = this.plan.filter((q) => q !== p), $(`[data-l=${p.id}]`, this.el).setAttribute('class', 'on');
        this.cam(null, 0.8);
      }
    }
    this.at = id;
    $('.say', this.el).innerHTML = id ? this.text[id] : '';
    for (const g of this.el.querySelectorAll('[data-n]')) g.classList.toggle('at', g.dataset.n === id);
  }
  // left or right along the row
  turn(d) {
    const i = ORDER.indexOf(this.at),
      id = ORDER[i < 0 ? (d > 0 ? 0 : ORDER.length - 1) : (i + d + ORDER.length) % ORDER.length];
    $(`[data-id=${id}]`, this.el).focus({ preventScroll: true });
    this.pick(id, true);
  }
  key(e) {
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') this.turn(e.code === 'ArrowRight' ? 1 : -1);
    else if (/^(Numpad)?Enter$|^Space$|^Escape$/.test(e.code)) !e.repeat && this.t > 0.25 && this.leave();
    else return;
    e.preventDefault();
  }
  // The radio: the roll stick goes from one to the next, any switch or button goes on
  radio() {
    const I = this.G.input;
    if (!I.hasRadio || !I.axes.length) return void (this.pad = null);
    const c = I.cal || {},
      sticks = ['r', 'p', 'y', 't'].map((k) => c[k] && c[k].i),
      now = [...I.axes.map((v, i) => (sticks.includes(i) ? 0 : Math.round(v))), ...I.buttons].join(),
      r = c.r ? I.ax(c.r) : 0;
    if (this.pad === null || this.t < 0.4) this.over = Math.abs(r) > 0.5;
    else if (now !== this.pad) return this.leave();
    this.pad = now;
    if (Math.abs(r) > 0.6 && !this.over) (this.over = true), this.turn(Math.sign(r));
    if (Math.abs(r) < 0.3) this.over = false;
  }
  leave() {
    if (window.ui.cur !== 'nine') return;
    const f = this.next;
    this.next = null;
    f ? f() : window.ui.back();
  }
}
// fine grain, made here because it costs too much to keep in the picture
function grain() {
  const c = document.createElement('canvas'),
    n = (c.width = c.height = 320),
    g = c.getContext('2d'),
    d = g.createImageData(n, n),
    r = dice(4711);
  let a = 0;
  for (let i = 0; i < n * n; i++) {
    a = a * 0.35 + (r() + r() + r()) * 0.33;
    const v = 128 + a * 120;
    d.data.set([v, v, v, 255], i * 4);
  }
  g.putImageData(d, 0, 0);
  return c.toDataURL();
}
