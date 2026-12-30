// The pages Service Record and Workshop, the status line in the menu and the line after a mission.
import { FRAMES } from './quad.js';
import { PARTS, PAINTS, PROPS, SLOTS, numbers, buildFrame, tidy } from './parts.js';
import { Career, RANKS, STEPS, AT, GOALS, itemName } from './career.js';
import { Stage } from './drone3d.js';
import { store } from './input.js';
import { SLUG } from './title.js';
import { headline, setHead } from './brand.js';
import { watch } from './report.js';
import { jamEdge } from './signal.js';
const $ = (s, e = document) => e.querySelector(s),
  $$ = (s, e = document) => [...e.querySelectorAll(s)],
  esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
  dec = (v, n = 1) => v.toFixed(n);
const HTML = `
<section class="panel" id="service" hidden></section>
<section class="panel" id="shop" hidden><h2>Workshop</h2><div class="tabs" id="sh-t"></div><div id="sh-o"></div><div class="bar" id="sh-b"><button class="go" id="sh-fly">Try it in free flight</button><button id="sh-std">Back to standard</button><button id="sh-back">Done</button></div><div id="sh-n" aria-live="polite"></div></section>`;
// the best of the two tempos
const best = (id) => Math.max(store.get('best.' + id) || 0, store.get('rapport.' + id) || 0);
const SHORT = { five: '5" freestyle', strike: '5" kamikaze', seven: '7" kamikaze', bomber: 'Grenade drone' };

export class Pages {
  constructor(G, ui) {
    this.G = G;
    this.ui = ui;
    this.c = G.career;
    $('#ui').insertAdjacentHTML('beforeend', HTML);
    setHead($('#shop h2'), 'Workshop');
    watch(G);
    this.size();
    addEventListener('resize', () => this.size());
    this.id = 'strike';
    this.from = 'menu';
    $('#sh-fly').onclick = () => {
      ui.frame = this.id;
      $$('#b-pick button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.f === this.id));
      ui.ready(this.again || 'free', () => G.start(this.again || 'free', this.id));
    };
    $('#sh-std').onclick = () => {
      this.c.standard(this.id);
      this.shop();
    };
    $('#sh-back').onclick = () => this.back();
    addEventListener('keydown', (e) => this.key(e));
    const cv = $('#gl');
    let d = null;
    // drag to turn the drone
    addEventListener('pointerdown', (e) => {
      if (this.on && e.target === cv) d = [e.clientX, e.clientY];
    });
    addEventListener('pointermove', (e) => {
      if (!d || !this.stage) return;
      this.stage.turn = 0;
      this.stage.yaw -= (e.clientX - d[0]) * 0.008;
      this.stage.pitch = Math.max(0.05, Math.min(1.45, this.stage.pitch + (e.clientY - d[1]) * 0.006));
      d = [e.clientX, e.clientY];
    });
    addEventListener('pointerup', () => (d = null));
    addEventListener(
      'wheel',
      (e) => {
        if (this.on && e.target === cv) this.stage.dist = Math.max(0.45, Math.min(1.5, this.stage.dist * Math.exp(e.deltaY * 0.001)));
      },
      { passive: true },
    );
  }
  size() {
    this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize); // the page is smaller on low screens
  }
  get on() {
    return this.ui.cur === 'shop' && !!this.stage;
  }
  // called by ui.show after every change of page
  shown(n, was) {
    if ((n === 'shop' || n === 'service') && was !== 'shop' && was !== 'service') this.from = was || 'menu';
    if (n !== 'shop' && n !== 'service') this.again = null;
    if (n === 'shop') this.shop();
    else if (this.stage && this.stage.model) this.stage.hide();
    if (n === 'service') this.service();
    if (n === 'menu') this.menu();
  }
  back() {
    this.ui.show(this.from === 'shop' || this.from === 'service' ? 'menu' : this.from);
  }
  key(e) {
    const p = this.ui.cur;
    if (p !== 'shop' && p !== 'service') return;
    if (e.code === 'Escape' && !e.repeat) return this.back();
    if (!e.code.startsWith('Arrow') || e.target.tagName === 'TEXTAREA') return;
    // arrow keys: left and right in a row, up and down between rows
    const rows = $$('.tabs,.op,.bar', $('#' + p)).map((r) => $$('button', r)).filter((r) => r.length),
      a = document.activeElement,
      i = rows.findIndex((r) => r.includes(a));
    e.preventDefault();
    if (i < 0) return rows[p === 'shop' ? 1 : 0]?.[0].focus();
    const j = rows[i].indexOf(a);
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') rows[i][(j + (e.code === 'ArrowRight' ? 1 : -1) + rows[i].length) % rows[i].length].focus();
    else {
      const r = rows[Math.max(0, Math.min(rows.length - 1, i + (e.code === 'ArrowDown' ? 1 : -1)))];
      if (r !== rows[i]) (r.find((b) => b.getAttribute('aria-pressed') === 'true') || r[0]).focus();
    }
  }

  // ---- menu and end page ----
  status() {
    const c = this.c,
      l = c.level;
    return `<div class="lv"><b>${RANKS[l - 1]}</b><span class="kick">Level ${l}</span><em title="Experience toward the next level"><i style="width:${(c.part * 100).toFixed(0)}%"></i></em></div>`;
  }
  // The level goes on the missions page. The buttons for these two pages belong to the title page, which campaign.js makes.
  menu() {
    const el = $('#m-car'),
      b = $('#m-sh'),
      n = this.c.all().some((k) => this.c.unseen(k));
    if (el) el.innerHTML = this.status();
    if (!b) return;
    b.classList.toggle('dot', n);
    b.title = n ? 'New parts' : '';
  }
  open(item, id, again) {
    if (id) this.id = id;
    this.again = again || null;
    this.hot = item || null;
    this.ui.show('shop');
  }
  // One calm line after the mission. Puts itself above the buttons, so the page around it can look any way it likes.
  report() {
    const D = $('#debrief'),
      n = this.c.news;
    let el = $('#d-car');
    if (!el) {
      el = document.createElement('div');
      el.id = 'd-car';
      const b = $$('.bar', D).pop();
      b ? b.before(el) : D.append(el);
    }
    el.hidden = !n;
    if (!n) return;
    const l = n.level,
      left = l < STEPS.length ? STEPS[l] - Math.floor(this.c.r.xp) : 0,
      g = n.got;
    el.innerHTML =
      `<p>${n.up ? `You are now <b>${RANKS[l - 1].toLowerCase()}</b>, level ${l}.` : `Experience +${n.xp}.`} ${left ? `${left} to level ${l + 1}.` : ''}</p>` +
      (g.length ? `<p>New in the workshop: ${g.map((k) => esc(itemName(k))).join(', ')}.</p>` : '') +
      '<div class="bar" style="gap:.5rem"></div>';
    const bar = $('.bar', el),
      btn = (t, f) => {
        const b = document.createElement('button');
        b.textContent = t;
        b.onclick = f;
        bar.append(b);
      };
    const fits = g.find((k) => k.split('.')[0] !== 'load' || FRAMES[n.frame].payload);
    if (fits)
      btn('Fit it and try', () => {
        const [s, v] = fits.split('.');
        this.c.choose(n.frame, s, v);
        this.open(fits, n.frame, this.G.mid);
      });
    else btn('Workshop', () => this.open(null, n.frame, this.G.mid));
    btn('Service record', () => this.ui.show('service'));
  }

  // ---- service record ----
  service() {
    const c = this.c,
      r = c.r,
      l = c.level,
      E = $('#service'),
      t = r.sec | 0,
      pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : 'none yet'),
      V = { tank: 'Tanks', ifv: 'Armored carriers', truck: 'Supply trucks', uaz: 'Jeeps', jammer: 'Jammers', gun: 'Field guns', crates: 'Ammo dumps', nest: 'Machine gun nests', railgun: 'Gun wagons', flatbed: 'Flatbed trucks', lorry: 'Troop trucks', mortar: 'Mortars', moto: 'Motorcycles' },
      dl = (a) => `<dl>${a.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`,
      M = this.ui.missions();
    const kinds = Object.entries(r.kinds).map(([k, n]) => [V[k] || k[0].toUpperCase() + k.slice(1), Math.round(n)]);
    const lo = Math.max(2, Math.min(l, 20 - 5)),
      list = [];
    for (let i = lo; i < lo + 6 && i <= 20; i++) list.push(i);
    E.innerHTML =
      `<div class="bar" style="justify-content:space-between"><h2>${headline('Service record')}</h2><div class="bar" id="s-end" style="gap:.6rem 1rem">${this.status()}<button id="sv-shop">Workshop</button><button id="sv-back">Back</button></div></div>` +
      `<div class="sv"><div><h3>Total</h3>${dl([
        ['Missions completed', `${r.won} of ${r.missions}`],
        ['Time in the air', t < 3600 ? `${(t / 60) | 0} min` : `${(t / 3600) | 0} h ${((t % 3600) / 60) | 0} min`],
        ['Distance flown', dec(r.dist / 1000, r.dist < 1e5 ? 1 : 0) + ' km'],
        ['Drones sent', Math.round(r.sent)],
        ['Drones brought home', Math.round(r.home)],
        ['Accuracy', pct(r.hits, r.attacks)],
        ['Longest hit from the start', r.longest ? Math.round(r.longest) + ' m' : 'none yet'],
        ['Soldiers', Math.round(r.men)],
        ['Targets inside buildings', Math.round(r.inside)],
        ...kinds,
        ...(r.requests ? [['Requests met', Math.round(r.requests)]] : []),
        ...(r.dodged ? [['Shots and missiles evaded', Math.round(r.dodged)]] : []),
      ])}</div>` +
      `<div><h3>${l < 20 ? 'Next levels' : 'Levels'}</h3><ol>${list
        .map((i) => `<li class="${i <= l ? 'on' : 'off'}${i === l + 1 ? ' now' : ''}"><span>${i}</span>${esc(RANKS[i - 1])}<em>${esc(cap(itemName(AT[i - 2])))}</em></li>`)
        .join('')}</ol>${
        l < 20 ? `<p style="font-size:.88rem;margin-top:.4rem">${STEPS[l] - Math.floor(r.xp)} experience to go until level ${l + 1}.</p>` : ''
      }<h3 style="margin-top:.7rem">Best results</h3>${dl([
        ...M.filter(([id]) => best(id)).map(([id, m]) => [m.name, Math.round(best(id)) + ' points']),
        ...(r.lap ? [['Ruin Run, lap', dec(r.lap) + ' s']] : []),
      ]) || ''}${M.some(([id]) => best(id)) || r.lap ? '' : '<p style="font-size:.93rem">Complete a mission, and the score is shown here.</p>'}</div>` +
      `<div><h3>Personal goals</h3><ol class="gl">${GOALS.map((g) => {
        const v = Math.min(g.get(r), g.n),
          ok = v >= g.n;
        return `<li class="${ok ? 'on' : ''}">${esc(g.text)}<em>${ok ? 'done' : g.n > 1 ? `${v} of ${g.n}${g.unit || ''}` : ''}</em><small>${esc(cap(itemName(g.gives)))}</small></li>`;
      }).join('')}</ol></div></div>` +
      `<div id="s-move"><button id="sv-out">Save to file</button><button id="sv-in">Load from file</button><button id="sv-txt">As text</button><input type="file" id="sv-file" accept=".txt,text/plain" hidden><p id="s-msg" style="flex:1 1 24rem;font-size:.88rem">${window.desktop ? 'Everything is saved on this computer, also when you install a new version. If you have played in the browser, save to a file there and load it here. Save to a file before you change computer.' : 'Everything is saved in the browser, and is still there when you open a new version of the game in the same Chrome. It is lost if you clear the browser data. Save to a file before you change computer, browser or profile.'}</p></div>` +
      `<div id="s-box" hidden><textarea id="s-txt" spellcheck="false" aria-label="Service record as text"></textarea><div class="bar" style="margin-top:.4rem"><button id="s-copy">Copy</button><button id="s-use">Load from the text</button></div></div>`;
    $('#sv-back').onclick = () => this.back();
    $('#sv-shop').onclick = () => this.open();
    $('#sv-out').onclick = () => {
      const a = document.createElement('a'),
        d = new Date(),
        z = (n) => String(n).padStart(2, '0');
      a.href = URL.createObjectURL(new Blob([c.pack()], { type: 'text/plain' }));
      a.download = `${SLUG}-service-record-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}.txt`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      this.say('The file is in your downloads folder. It holds the service record, drones, best results, settings and radio calibration.');
    };
    $('#sv-in').onclick = () => $('#sv-file').click();
    $('#sv-file').onchange = async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (f) this.offer(f.size < 2e6 ? await f.text() : '');
    };
    $('#sv-txt').onclick = () => {
      const b = $('#s-box');
      b.hidden = !b.hidden;
      if (!b.hidden) {
        $('#s-txt').value = c.pack();
        $('#s-txt').select();
        b.scrollIntoView();
      }
    };
    $('#s-copy').onclick = async () => {
      $('#s-txt').select();
      try {
        await navigator.clipboard.writeText($('#s-txt').value);
      } catch {
        document.execCommand('copy');
      }
      this.say('The text is copied.');
    };
    $('#s-txt').onkeydown = (e) => e.code !== 'Escape' && e.stopPropagation(); // F is fullscreen elsewhere
    $('#s-use').onclick = () => this.offer($('#s-txt').value);
  }
  say(s) {
    $('#s-msg').textContent = s;
  }
  // shows what is in the file before anything is replaced
  offer(txt) {
    const o = Career.unpack(txt);
    if (!o) return this.say('There is no complete service record in this file. Nothing has changed.');
    const n = o.service;
    let l = 1;
    while (l < STEPS.length && n.xp >= STEPS[l]) l++;
    this.say(`The file has level ${l} and ${n.missions} missions. You have level ${this.c.level} and ${this.c.r.missions} missions. Everything you have now will be replaced. `);
    const b = document.createElement('button');
    b.textContent = 'Replace with the file';
    b.id = 's-yes';
    b.className = 'go';
    b.onclick = () => {
      this.c.use(o);
      try {
        sessionStorage.setItem('frontlinje.got', '1');
      } catch {}
      location.reload();
    };
    $('#s-msg').append(b);
    b.focus();
  }

  // ---- workshop ----
  shop() {
    if (!this.stage) {
      this.stage = new Stage(this.G.r);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.stage.turn = 0;
    }
    const ids = Object.keys(FRAMES);
    if (!ids.includes(this.id)) this.id = ids[0];
    $('#sh-t').innerHTML = ids.map((i) => `<button data-f="${i}" aria-pressed="${i === this.id}">${esc(SHORT[i] || FRAMES[i].name)}</button>`).join('');
    $$('#sh-t button').forEach(
      (b) =>
        (b.onclick = () => {
          this.id = b.dataset.f;
          this.hot = null;
          this.shop();
          $(`#sh-t [data-f=${this.id}]`).focus();
        }),
    );
    const c = this.c,
      s = (this.sel = c.build(this.id)),
      box = $('#sh-o');
    box.innerHTML = '';
    const row = (k, name, opts, sw) => {
      const e = document.createElement('div');
      e.className = 'sl' + (sw ? ' c' : '');
      e.innerHTML = `<b>${name}</b><div class="op ${sw ? 'sw' : ''}" role="group" aria-label="${name}"></div><p></p>`;
      const p = $('p', e),
        tell = (v) => {
          const it = k + '.' + v,
            o = opts[v];
          p.textContent = c.has(it) ? (sw ? o.name : o.d) : `${sw ? o.name : 'Locked'}: ${lower(c.need(it))}.`;
        };
      for (const [v, o] of Object.entries(opts)) {
        const it = k + '.' + v,
          ok = c.has(it),
          b = document.createElement('button');
        b.dataset.i = it;
        b.className = (ok ? '' : 'no ') + (c.unseen(it) ? 'dot' : '');
        b.setAttribute('aria-pressed', s[k] === v);
        if (!ok) b.setAttribute('aria-disabled', 'true');
        if (sw) {
          b.setAttribute('aria-label', o.name);
          b.innerHTML = `<i style="background:${sw(o)}"></i>`;
        } else b.innerHTML = esc(o.name) + (ok ? '' : `<small>${AT.includes(it) ? c.need(it).toLowerCase() : 'goal'}</small>`);
        b.onmouseenter = b.onfocus = () => {
          tell(v);
          this.hint(k, v);
        };
        b.onmouseleave = b.onblur = () => {
          tell(this.sel[k]);
          this.hint();
        };
        b.onclick = () => {
          if (!c.has(it)) return tell(v);
          c.choose(this.id, k, v);
          this.hot = null;
          this.shop();
          const n = $(`[data-i="${it}"]`);
          n.focus();
        };
        $('.op', e).append(b);
      }
      tell(s[k]);
      box.append(e);
    };
    for (const k of SLOTS) if (k !== 'load' || FRAMES[this.id].payload) row(k, PARTS[k].name, PARTS[k].opts);
    row('paint', 'Paint', PAINTS, (o) =>
      o.raw ? 'repeating-linear-gradient(45deg,#2a2b2d 0 3px,#141516 3px 6px)' : `linear-gradient(115deg,${o.c[0]} 0 42%,${o.c[1]} 42% 70%,${o.c[2]} 70%)`,
    );
    row('blades', 'Prop color', PROPS, (o) => o.c);
    if (this.hot) {
      const b = $(`[data-i="${this.hot}"]`);
      b && setTimeout(() => b.focus(), 0);
    }
    this.buttons();
    const { f } = buildFrame(this.id, s),
      cf = this.id === 'strike' ? 'five' : this.id;
    this.stage.show(this.id, f, s, this.G.set['tilt' + cf]);
    this.hint();
  }
  buttons() {
    $('#sh-fly').textContent = this.again ? 'Fly the mission again' : 'Try it in free flight';
    $('#sh-std').disabled = !Object.entries(this.sel || {}).some(([, v]) => v !== 'std');
  }
  // The numbers for the drone on the bench, or for the choice under the pointer.
  hint(k, v) {
    const id = this.id,
      s = tidy(id, k ? { ...this.sel, [k]: v } : this.sel),
      n = numbers(id, s),
      b = numbers(id, {}),
      p = !!FRAMES[id].payload;
    const R = [
      ['Thrust to weight', n.twr, b.twr, dec(n.twr) + ' : 1', 1, 16],
      ['Top speed', n.top, b.top, Math.round(n.top) + ' km/h', 0, 220],
      ['Flight time at 60 km/h', n.time, b.time, dec(n.time) + ' min', 1, 18],
      ['Hover throttle', n.hover * 100, b.hover * 100, Math.round(n.hover * 100) + '%', 0, 40],
      ['Roll to 300°/s', n.flick, b.flick, Math.round(n.flick) + ' ms', 0, 60],
      ['Weight', n.mass * 1000, b.mass * 1000, Math.round(n.mass * 100) * 10 + ' g', 0, 3000],
      ['Heard from', n.x.hear * 100, b.x.hear * 100, Math.round(n.x.hear * 130) + ' m', 0, 150],
      ['Signal', 20 + n.x.db, 20, (n.x.db > 0 ? '+' : '') + n.x.db + ' dB', 0, 32],
      ['Jammed from', jamEdge({}, n.x.jam), jamEdge({}), Math.round(jamEdge({}, n.x.jam)) + ' m', 0, 300],
    ];
    if (p) R.push(['Reach against soldiers', n.x.men * 10, 60, dec(n.x.men) + ' m', 0, 90], ['Against vehicles', n.x.hard * 100, 100, Math.round(n.x.hard * 100) + '%', 0, 160]);
    R.push(['Field of view', this.fov(n), this.fov(b), this.fov(n) + '°', 0, 170]);
    $('#sh-n').innerHTML = R.map(([t, a, o, txt, d, max]) => {
      const q = a / o - 1;
      return `<div>${t}<b>${txt}${Math.abs(q) > 0.012 && !/dB|%$|°/.test(txt) ? `<small>${q > 0 ? '+' : '−'}${Math.abs(q * 100).toFixed(0)}%</small>` : ''}</b><em><i style="width:${Math.min(100, (100 * a) / max)}%"></i><u style="left:${Math.min(100, (100 * o) / max)}%"></u></em></div>`;
    }).join('');
  }
  fov(n) {
    return Math.max(90, Math.min(160, this.G.set.fov + n.x.fov));
  }
  draw(dt) {
    const W = innerWidth,
      rem = this.rem,
      n = $('#sh-n').offsetHeight;
    this.stage.draw(dt, this.G.post, W > 1000 ? (38 * rem) / W : 0.4, (n + 20) / innerHeight);
  }
}
const cap = (s) => s[0].toUpperCase() + s.slice(1),
  lower = (s) => s[0].toLowerCase() + s.slice(1); // names inside keep their capitals
