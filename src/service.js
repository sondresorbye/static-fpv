// The pages Service Record and Workshop, the status line in the menu and the line after a mission.
import { FRAMES } from './quad.js';
import { PARTS, PAINTS, PROPS, SLOTS, numbers, buildFrame, tidy } from './parts.js';
import { Career, RANKS, STEPS, AT, GOALS, itemName } from './career.js';
import { Stage } from './drone3d.js';
import { store } from './input.js';
import { SLUG } from './title.js';
const $ = (s, e = document) => e.querySelector(s),
  $$ = (s, e = document) => [...e.querySelectorAll(s)],
  esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
  dec = (v, n = 1) => v.toFixed(n);
const CSS = `
#ui[data-at=service]{background:linear-gradient(90deg,rgba(18,19,14,.96) 0,rgba(18,19,14,.93) 66rem,rgba(18,19,14,.55) 84rem)}
#ui[data-at=shop]{background:linear-gradient(90deg,rgba(18,19,14,.97) 0,rgba(18,19,14,.94) 35rem,rgba(18,19,14,0) 43rem);pointer-events:none}#ui[data-at=shop] .panel{pointer-events:auto}
.lv{display:flex;align-items:center;gap:.7rem;font-size:.95rem}.lv b{font:700 1.3rem/1 var(--head)}.lv em{display:block;width:9rem;height:.3rem;background:#2b2d24}.lv i{display:block;height:100%;background:var(--bone)}
.dot:after{content:"";display:inline-block;width:.42rem;height:.42rem;border-radius:50%;background:var(--sig);margin-left:.45rem;vertical-align:.12rem}
#service{width:min(74rem,100%);gap:.8rem}#service h3{margin:0 0 .35rem;font:700 1.15rem var(--head)}.sv{display:grid;grid-template-columns:1fr 1.32fr 1.1fr;gap:1rem 2.2rem;align-items:start}
.sv dl{margin:0;display:grid;grid-template-columns:1fr auto;font-size:.93rem}.sv dt,.sv dd{margin:0;padding:.2rem 0;border-top:1px solid var(--line)}.sv dt{color:#cfcab9}.sv dd{font:600 .9rem/1.65 var(--mono);text-align:right}
.sv ol{list-style:none;padding:0;font-size:.93rem;column-gap:1.4rem}.sv ol li{margin:0;padding:.2rem 0;border-top:1px solid var(--line);display:grid;grid-template-columns:1.6rem 1fr auto;gap:.3rem}.sv ol li span{font:400 .82rem/1.75 var(--mono);color:var(--dim)}.sv ol li em{font-style:normal;color:var(--dim);text-align:right}.sv ol li.on{color:var(--bone)}.sv ol li.off{color:#8d8a7b}.sv ol li.now{box-shadow:inset 2px 0 0 var(--sig);padding-left:.5rem;margin-left:-.5rem}
.gl li{grid-template-columns:1fr auto!important}.gl small{grid-column:1/3;color:var(--dim);font-size:.85rem;line-height:1.2}
#s-move{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}#s-txt{width:100%;height:6.2rem;background:#1e2018;color:inherit;border:1px solid var(--line);font:400 .74rem/1.35 var(--mono);padding:.5rem;resize:none}#s-msg{max-width:none}
#shop{width:37rem;gap:.55rem;padding-top:1.2rem;padding-bottom:1rem;padding-right:1rem}#shop h2{font-size:2.1rem}.tabs{display:flex;gap:1.2rem;border-bottom:1px solid var(--line)}.tabs button{border:0;border-bottom:3px solid transparent;border-radius:0;padding:.3rem 0 .4rem;font-weight:600;color:var(--dim)}.tabs button[aria-pressed=true]{border-color:var(--sig);color:var(--bone)}
.sl{display:grid;grid-template-columns:7.6rem 1fr;gap:.15rem .7rem;padding:.6rem 0 .5rem;border-bottom:1px solid var(--line)}.sl>b{font-weight:600;font-size:.95rem;align-self:center}.op{display:flex;gap:.35rem;flex-wrap:wrap}.op button{padding:.2rem .62rem;font-size:.92rem;line-height:1.4}.op button[aria-pressed=true]{background:var(--bone);color:var(--ink);border-color:var(--bone)}.op button.no{color:#858171;border-style:dashed}.op button.no small{font:400 .74rem var(--mono);margin-left:.4rem}
.sl p{grid-column:2;font-size:.85rem;line-height:1.3;color:#b8b3a1;max-width:none;min-height:1.1rem;white-space:nowrap}
.sw{gap:.32rem}.sw button{width:1.78rem;height:1.5rem;padding:0;position:relative;overflow:hidden}.sw button i{position:absolute;inset:2px;display:block}.sw button[aria-pressed=true]{background:none;border-color:var(--bone);box-shadow:0 0 0 1px var(--bone)}.sw button.no{opacity:.34}
.sl.c{border:0;padding:.2rem 0}.sl.c p{min-height:1.15rem}
#sh-n{position:absolute;right:1.4rem;bottom:1.3rem;width:min(45rem,calc(100vw - 39.5rem));background:rgba(18,19,14,.72);padding:.8rem 1.1rem .75rem;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.65rem 1.3rem;pointer-events:none}
#sh-n div{font-size:.84rem;color:#cfcab9;line-height:1.25}#sh-n b{display:block;font:700 1.32rem/1.15 var(--head);color:var(--bone)}#sh-n b small{font:600 .8rem var(--mono);color:var(--dim);margin-left:.35rem}#sh-n em{display:block;position:relative;height:.3rem;background:#33352b;margin-top:.25rem}#sh-n em i{display:block;height:100%;background:var(--bone)}#sh-n em u{position:absolute;top:-.16rem;bottom:-.16rem;width:2px;background:var(--sig)}
#d-car{border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:.7rem 0;max-width:34rem;display:grid;gap:.55rem}
@media(max-height:740px){#shop{gap:.35rem;padding-top:.8rem;padding-bottom:.6rem}.sl{padding:.3rem 0 .26rem}.sl p{line-height:1.22}#shop h2{font-size:1.8rem}.sv dt,.sv dd,.sv ol li{padding:.11rem 0}#service{gap:.55rem;padding-top:1rem;padding-bottom:.8rem}}
@media(max-width:1000px){.sv{grid-template-columns:1fr}#sh-n{display:none}}`;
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
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    $('#ui').insertAdjacentHTML('beforeend', HTML);
    this.id = 'strike';
    this.from = 'menu';
    $('#sh-fly').onclick = () => {
      ui.frame = this.id;
      $$('#b-pick button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.f === this.id));
      G.start(this.again || 'free', this.id);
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
    return `<div class="lv"><b>${RANKS[l - 1]}</b><span style="color:var(--dim)">Level ${l}</span><em title="Experience toward the next level"><i style="width:${(c.part * 100).toFixed(0)}%"></i></em></div>`;
  }
  menu() {
    const el = $('#m-car');
    if (!el) return;
    const n = this.c.all().some((k) => this.c.unseen(k));
    el.innerHTML = `${this.status()}<button id="m-sv">Service record</button><button id="m-sh" class="${n ? 'dot' : ''}"${n ? ' title="New parts"' : ''}>Workshop</button>`;
    $('#m-sv').onclick = () => this.ui.show('service');
    $('#m-sh').onclick = () => this.open();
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
      `<p>${n.up ? `You are now <b>${RANKS[l - 1].toLowerCase()}</b>, level ${l}.` : `Experience +${n.xp}.`} ${left ? `${left} to go until level ${l + 1}.` : ''}</p>` +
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
      V = { tank: 'Tanks', ifv: 'Armored carriers', truck: 'Supply trucks', uaz: 'Jeeps', jammer: 'Jammers', gun: 'Field guns', crates: 'Ammo dumps', nest: 'Machine gun nests', flatbed: 'Flatbed trucks', lorry: 'Troop trucks', mortar: 'Mortars' },
      dl = (a) => `<dl>${a.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`,
      M = this.ui.missions();
    const kinds = Object.entries(r.kinds).map(([k, n]) => [V[k] || k[0].toUpperCase() + k.slice(1), Math.round(n)]);
    const lo = Math.max(2, Math.min(l, 20 - 5)),
      list = [];
    for (let i = lo; i < lo + 6 && i <= 20; i++) list.push(i);
    E.innerHTML =
      `<div class="bar" style="justify-content:space-between"><h2>Service record</h2><div class="bar" id="s-end" style="gap:.6rem 1rem">${this.status()}<button id="sv-shop">Workshop</button><button id="sv-back">Back</button></div></div>` +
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
      `<div id="s-move"><button id="sv-out">Save to file</button><button id="sv-in">Load from file</button><button id="sv-txt">As text</button><input type="file" id="sv-file" accept=".txt,text/plain" hidden><p id="s-msg" style="flex:1 1 24rem;font-size:.88rem">Everything is saved in the browser, and is still there when you open a new version of the game in the same Chrome. It is lost if you clear the browser data. Save to a file before you change computer, browser or profile.</p></div>` +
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
      ['Noise from jammers', n.x.jam * 100, 100, Math.round(n.x.jam * 100) + '%', 0, 160],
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
      rem = 16,
      n = $('#sh-n').offsetHeight;
    this.stage.draw(dt, this.G.post, W > 1000 ? (36 * rem) / W : 0.4, (n + 20) / innerHeight);
  }
}
const cap = (s) => s[0].toUpperCase() + s.slice(1),
  lower = (s) => s[0].toLowerCase() + s.slice(1); // names inside keep their capitals
