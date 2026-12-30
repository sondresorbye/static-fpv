// Developer mode, put together: the recorder, the place where the flights lie, and the list in Settings. Called once by boot() in main.js.
// Whether it is on is decided when the page is loaded (STEADY.on), because the map must be made with the repeatable functions too.
import { Recorder } from './recorder.js';
import { remember, fresh } from './fresh.js';
import { Store } from './store.js';
const $ = (s) => document.querySelector(s),
  two = (n) => String(n).padStart(2, '0'),
  BACK = 'static.dev'; // set while the page is loaded again from Settings
const el = (tag, text, o = {}) => Object.assign(document.createElement(tag), { textContent: text }, o);
export function developer(G, MISSIONS, set) {
  const ui = window.ui,
    pick = $('[data-set="dev"]'),
    box = $('#dev');
  // after ui.settings() has had its turn: the page is loaded again, but never in the middle of a mission
  pick.addEventListener('change', () => {
    if (!!set.dev === STEADY.on) return void (box.textContent = '');
    if (G.state !== 'menu') return void (box.textContent = 'From the next time the game is opened.');
    try {
      sessionStorage[BACK] = 1;
    } catch {}
    location.reload();
  });
  let again = false;
  try {
    again = !!sessionStorage[BACK];
    delete sessionStorage[BACK];
  } catch {}
  if (again) setTimeout(() => ui.show('settings'), 0);
  if (!STEADY.on) return null;
  STEADY.ready();
  remember(G, MISSIONS);
  if (globalThis.REPLAY) return Object.assign(REPLAY, { MISSIONS, fresh }), null; // a recorded flight is flown again: that one is not recorded
  let gpu = '';
  try {
    const c = G.r.getContext(),
      e = c.getExtension('WEBGL_debug_renderer_info');
    gpu = e ? String(c.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
  } catch {}
  const browser = (/(Edg|Chrome|Firefox|Version)\/\d+/.exec(navigator.userAgent) || [''])[0],
    version = $('#m-ver').textContent,
    R = new Recorder(G, MISSIONS, globalThis.recordTo || new Store(), () => ({ version, browser, gpu, quality: set.quality, mode: set.mode }));
  if (globalThis.recordTo) return R;
  list(R, box, G);
  return R;
}
function list(R, box, G) {
  const S = R.sink,
    ui = window.ui,
    rec = el('i', 'REC', { id: 'recmark', title: 'Developer mode is on: every mission is recorded on this Mac' });
  $('#ui').append(rec);
  // the report of a mission that was just flown: the star
  const good = el('button', '', { id: 'd-good' });
  $('#d-menu').after(good);
  let last = null;
  const mark = (on) => {
    good.textContent = on ? '★ Marked as good' : '☆ Mark as good';
    good.setAttribute('aria-pressed', on);
  };
  good.onclick = () => {
    if (!last) return;
    last.star = last.star ? 0 : 1;
    mark(last.star);
    S.star(last.key, last.star);
  };
  const show = ui.show;
  ui.show = function (n, ...a) {
    if (n === 'debrief') {
      if (R.on) R.stop();
      last = S.key ? { key: S.key, star: 0 } : null;
      good.hidden = !last;
      mark(0);
    }
    show.call(this, n, ...a);
    if (n === 'settings') draw();
  };
  const save = async (keys, name) => {
    const u = URL.createObjectURL(await S.blob(keys)),
      a = el('a', '', { href: u, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  };
  const name = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`;
  async function draw() {
    let l = [];
    try {
      await S.last;
      l = await S.list();
    } catch {}
    const at = box.querySelector('.scroll')?.scrollTop || 0,
      mb = l.reduce((a, f) => a + f.bytes, 0) / 1e6;
    box.replaceChildren(
      el('p', S.bad
        ? 'The recordings cannot be saved in this browser: ' + S.bad
        : l.length
          ? `Every mission is recorded, on this Mac only. ${l.length} ${l.length === 1 ? 'flight' : 'flights'}, ${mb.toFixed(1)} MB. Mark the good ones with the star.`
          : 'Every mission you fly from now on is recorded, on this Mac only. Nothing is sent anywhere until you save a file and send it yourself.'),
    );
    if (!l.length) return;
    const bar = el('div', '', { className: 'bar' }),
      all = el('button', 'Save all', { className: 'go' }),
      stars = el('button', 'Save those with a star', { disabled: !l.some((f) => f.star) }),
      none = el('button', 'Delete all without a star', { disabled: !l.some((f) => !f.star) });
    all.onclick = () => save(l.map((f) => f.key), `static-all-${name(new Date())}.rec`);
    stars.onclick = () => save(l.filter((f) => f.star).map((f) => f.key), `static-good-${name(new Date())}.rec`);
    let sure = 0;
    none.onclick = async () => {
      if (!sure) return (sure = 1), void (none.textContent = 'Click again to delete them');
      for (const f of l) if (!f.star && !S.live.has(f.key)) await S.drop(f.key);
      draw();
    };
    bar.append(all, stars, none);
    const wrap = el('div', '', { className: 'scroll' }),
      t = el('table', '');
    wrap.append(t);
    for (const f of l) {
      const m = f.meta,
        d = new Date(m.at),
        tr = el('tr', ''),
        cell = (x) => {
          const c = el('td', typeof x === 'string' ? x : '');
          if (typeof x !== 'string') c.append(...x);
          tr.append(c);
        },
        star = el('button', f.star ? '★' : '☆', { className: 'star', title: 'Mark as good' }),
        one = el('button', 'Save'),
        out = el('button', 'Delete');
      star.setAttribute('aria-pressed', !!f.star);
      star.setAttribute('aria-label', 'Mark as good');
      star.onclick = async () => (await S.star(f.key, f.star ? 0 : 1), draw());
      one.onclick = () => save([f.key], `static-${m.id}-${name(d)}.rec`);
      out.onclick = async () => (await S.drop(f.key), draw());
      out.disabled = S.live.has(f.key);
      cell([star]);
      cell(`${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${two(d.getHours())}:${two(d.getMinutes())}`);
      cell(m.name);
      cell(`${Math.floor(m.sec / 60)}:${two(Math.floor(m.sec % 60))}`);
      cell(S.live.has(f.key) ? 'Now' : !m.done ? 'Closed in the middle' : m.won === 1 ? 'Won' : m.won === 0 ? 'Failed' : m.why === 'started again' ? 'Started again' : 'Left');
      cell([one, out]);
      t.append(tr);
    }
    box.append(bar, wrap);
    wrap.scrollTop = at;
  }
  S.onchange = () => ui.cur === 'settings' && draw();
}
