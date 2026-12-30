import { KINDS } from './support.js';
import { C, FONT } from './brand.js';
// What the operation needs on the picture: a short hit mark, a small strike log, and the state of the support.
const RED = C.foe,
  SANS = FONT.body,
  MONO = FONT.osd,
  VEIL = 'rgba(20,20,20,.85)',
  // what is laid over the picture in the page itself
  PAGE = ['#h-top', '#map', '#h-hint', '#h-place', '#h-obs', '#h-cp'];
export class OpsHud {
  constructor(G) {
    this.G = G;
    const c = (this.c = document.createElement('canvas'));
    c.id = 'ops';
    c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    const hud = document.querySelector('#hud');
    hud.prepend(c);
    this.g = c.getContext('2d');
    this.was = '';
    // The boxes in the page are measured when something in them has changed, and never otherwise.
    this.page = [];
    this.stale = true;
    this.mo = new MutationObserver((l) => this.changed(l));
    this.mo.observe(hud, { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true, attributeFilter: ['hidden', 'class'] });
    document.fonts?.ready.then(() => (this.stale = true));
  }
  text(s, x, y, font, col, a = 'left', al = 1, lw = 3) {
    const g = this.g;
    g.font = font;
    g.textAlign = a;
    g.lineJoin = 'round';
    g.lineWidth = lw;
    g.globalAlpha = al;
    g.strokeStyle = 'rgba(10,10,10,.85)';
    g.strokeText(s, x, y);
    g.fillStyle = col;
    g.fillText(s, x, y);
    g.globalAlpha = 1;
  }
  changed(l) {
    if (l.some((r) => r.type !== 'attributes' || r.oldValue !== r.target.getAttribute(r.attributeName))) this.stale = true;
  }
  // Where the page has text now. What stands above something else is lifted when that needs more room.
  measure(W, H) {
    this.stale = false;
    this.size = W + 'x' + H;
    const l = (this.page = []),
      add = (n, r, solid = true) => r.width && l.push({ n, x: r.left, y: r.top, w: r.width, h: r.height, solid });
    let top = H;
    for (const p of document.querySelectorAll('#log p')) {
      const r = p.getBoundingClientRect();
      add('message', r);
      if (r.width) top = Math.min(top, r.top);
    }
    for (const id of PAGE) {
      const e = document.querySelector(id);
      if (!e || e.hidden) continue;
      if ((id === '#h-place' && !e.textContent) || (id === '#h-cp' && !e.classList.contains('on'))) continue;
      let r = e.getBoundingClientRect();
      // what these stand on: the messages, and the throttle reading in the corner under the map
      const floor = id === '#h-hint' ? top : id === '#map' ? 0.885 * H : 0;
      if (floor) {
        const up = Math.round(Math.max(0, (e.up || 0) + r.bottom + 6 - floor));
        if (up !== (e.up || 0)) {
          r = { left: r.left, top: r.top + (e.up || 0) - up, width: r.width, height: r.height };
          e.up = up;
          e.style.marginBottom = up ? up + 'px' : '';
        }
      }
      add(id.slice(1), r, id !== '#h-place' && id !== '#h-obs' && id !== '#h-cp');
    }
  }
  // Every area with text or a picture in it right now. Markers, labels and hints keep out of them. solid: nothing is seen through it.
  // Also used by the layout test.
  zones(W, H) {
    const G = this.G,
      O = G.ops,
      z = [];
    this.changed(this.mo.takeRecords());
    this.room(W, H);
    if (this.stale || this.size !== W + 'x' + H) this.measure(W, H);
    z.push(...this.page);
    if (G.post.u.osdA.value) for (const b of G.osd.box) z.push({ n: 'osd', x: b[0] * H, y: b[2] * H, w: (b[1] - b[0]) * H, h: (b[3] - b[2]) * H });
    if (O.stake.now) z.push({ n: 'stake', ...O.stake.box(W, H), solid: true });
    if (O.log.length) z.push({ n: 'strike log', x: this.left(H), y: 0.195 * H, w: this.logW(O.log), h: O.log.length * 19 + 4 });
    if (O.fast && !G.m.story) z.push({ n: 'support', ...this.box(W, H), solid: true });
    if (this.obs()) z.push({ n: 'observer', ...O.cut.rect(W, H), solid: true });
    if (G.story && G.story.feed && G.story.feed.shown) z.push({ n: 'their picture', ...O.cut.rect(W, H), solid: true });
    if (G.bomb.eyeOn) z.push({ n: 'grenade camera', ...G.bomb.eyeRect(H), solid: true });
    return z;
  }
  // the small observer picture is on
  obs() {
    const G = this.G;
    return G.ops.cut.on && !G.obsOn && G.world.murk > 100 && !G.bomb.eyeOn;
  }
  left(H) {
    return Math.round((46 / 500) * H);
  }
  // The messages at the bottom keep clear of the support box. In a narrow window they move to the left of it.
  room(W, H) {
    const e = document.getElementById('log'),
      G = this.G,
      on = G.ops.fast && !G.m.story,
      x = on ? this.box(W, H).x - 8 : 0,
      w = 2 * (x - W / 2),
      l = 0.28 * H, // the battery reading
      s = !on ? ['', ''] : w > 460 ? ['', Math.min(576, w) + 'px'] : [(l + x) / 2 + 'px', x - l + 'px'];
    if (e && this.roomy !== s.join()) {
      this.roomy = s.join();
      e.style.left = s[0];
      e.style.maxWidth = s[1];
    }
  }
  // the three kinds of support, left of the throttle reading
  box(W, H) {
    return { x: Math.round(W - 0.2 * H - 229), y: H - 90, w: 238, h: 80 };
  }
  logW(l) {
    let w = 0;
    for (const e of l) {
      if (e.of !== e.s) {
        e.of = e.s; // a salvo counts up in the same line
        this.g.font = `700 12.5px ${SANS}`;
        e.w = 50 + this.g.measureText(e.s).width;
      }
      w = Math.max(w, e.w);
    }
    return w;
  }
  draw() {
    const G = this.G,
      O = G.ops,
      S = O.support,
      W = innerWidth,
      H = innerHeight,
      k = Math.min(2, devicePixelRatio || 1),
      c = this.c,
      g = this.g,
      M = O.mark,
      A = S.aim,
      obs = this.obs();
    // the hint stands on the messages, also while no drone flies and no marker asks where there is room
    this.changed(this.mo.takeRecords());
    if (this.stale || this.size !== W + 'x' + H) this.measure(W, H);
    // redraw only when something on it changes
    const now = [
      W,
      H,
      k,
      O.fast,
      obs,
      O.stake.key,
      G.bomb.eyeOn,
      M && M.t,
      A && [A.x, A.z, A.ok, G.t],
      S.salvo && [Math.ceil(S.salvo.t), G.t],
      O.log.map((l) => l.s + l.at + Math.round(Math.min(1, Math.max(0, 9 - l.a)) * 12)),
      KINDS.map((q) => [S.stock[q.id], S.progress(q).have]),
      Math.ceil(G.uav.live || 0),
      S.drones.length,
      S.fresh && (S.fresh.t * 5) | 0,
      G.input.cal && !!G.input.cal.reward,
    ].join();
    if (now === this.was) return;
    this.was = now;
    if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) {
      c.width = Math.round(W * k);
      c.height = Math.round(H * k);
    }
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, W, H);
    if (M) this.hit(M, W / 2, H / 2);
    this.strikes(O, H);
    O.stake.draw(this, W, H);
    if (O.fast && !G.m.story) this.state(S, W, H);
    if (obs) {
      const r = O.cut.rect(W, H);
      this.text('OBSERVER DRONE', r.x + 8, r.y + 17, `700 11px ${MONO}`, C.osd);
    }
    if (G.bomb.eyeOn) {
      const r = G.bomb.eyeRect(H);
      this.text('DROP CAM', r.x + 8, r.y + 17, `700 11px ${MONO}`, C.osd);
    }
    if (A && !G.obsOn) this.ring(A.x, A.z, A.ok ? C.snow : C.jam, A.ok ? 'Let go to fire' : 'Too close to our own');
    if (S.salvo && !S.salvo.n && !G.obsOn && !G.lost) this.ring(S.salvo.x, S.salvo.z, C.sky, 'Impact in ' + Math.max(1, Math.ceil(S.salvo.t)) + ' s');
  }
  // Four short strokes. There at once, gone in a quarter of a second.
  hit(M, x, y) {
    const g = this.g,
      a = M.t < 0.15 ? 1 : Math.max(0, 1 - (M.t - 0.15) / 0.1),
      r = (M.big ? 13 : 10) + 4 * Math.max(0, 1 - M.t / 0.05),
      l = M.big ? 9 : 6;
    g.globalAlpha = a;
    g.lineCap = 'butt';
    for (const [w, s] of [
      [4.6, 'rgba(0,0,0,.7)'],
      [2.2, M.big ? RED : C.osd],
    ]) {
      g.lineWidth = w;
      g.strokeStyle = s;
      g.beginPath();
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          g.moveTo(x + i * r * 0.8, y + j * r * 0.8);
          g.lineTo(x + i * (r + l) * 0.8, y + j * (r + l) * 0.8);
        }
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  // What was hit, with the time in the letters of the camera.
  strikes(O, H) {
    const x = this.left(H);
    let y = 0.195 * H + 14;
    for (const l of O.log) {
      const a = Math.min(1, Math.max(0, 9 - l.a));
      if (a <= 0) continue;
      this.text(l.at, x, y, `700 12.5px ${MONO}`, C.dim, 'left', a);
      this.text(l.s, x + 50, y, `700 12.5px ${SANS}`, l.own ? C.own : C.snow, 'left', a);
      y += 19;
    }
  }
  state(S, W, H) {
    const G = this.G,
      g = this.g,
      b = this.box(W, H),
      x = b.x + 9,
      end = b.x + b.w - 10,
      sw = G.input.hasRadio && G.input.cal && G.input.cal.reward,
      best = S.best;
    g.fillStyle = VEIL;
    g.fillRect(b.x, b.y, b.w, b.h);
    let y = b.y + 21;
    KINDS.forEach((q, i) => {
      const n = S.stock[q.id],
        p = S.progress(q),
        on = q.id === 'watch' ? G.uav.live > 0 : q.id === 'swarm' ? S.drones.length > 0 : !!S.salvo,
        flash = S.fresh && S.fresh.id === q.id && S.fresh.t < 1.2 && ((S.fresh.t * 5) | 0) % 2 === 0,
        col = on ? C.osd : n ? C.snow : C.dim;
      // the key: light when it can be pressed
      g.fillStyle = n ? C.snow : C.panel;
      g.fillRect(x, y - 14, 18, 18);
      g.font = `700 12px ${MONO}`;
      g.textAlign = 'center';
      g.fillStyle = n ? C.tube : C.dim;
      g.fillText(i + 1, x + 9, y - 0.5);
      this.text(q.name, x + 27, y, `${n || on ? 700 : 400} 12.5px ${SANS}`, flash ? C.osd : col, 'left', 1, 1); // on the veil it needs next to no edge
      const s = on
        ? q.id === 'watch'
          ? Math.ceil(G.uav.live) + ' s'
          : q.id === 'swarm'
            ? 'IN THE AIR'
            : 'FIRING'
        : n
          ? sw && best === q
            ? 'SWITCH'
            : n > 1
              ? 'READY x2'
              : 'READY'
          : '';
      if (s) this.text(s, end, y, `700 12px ${MONO}`, col, 'right', 1, 1);
      else
        for (let j = 0; j < p.need; j++) {
          // one tick for every hit it takes
          g.fillStyle = j < p.have ? C.snow : '#6a6a6a';
          g.fillRect(end - 5 - (p.need - j - 1) * 8, y - 10, 5, 11);
        }
      y += 24;
    });
  }
  // A circle on the ground, seen through the camera.
  ring(x, z, col, label) {
    const G = this.G,
      g = this.g,
      W = innerWidth,
      H = innerHeight,
      N = G.nav;
    N.iq = (N.iq || G.cam.quaternion.clone()).copy(G.cam.quaternion).invert();
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * 6.2832,
        X = x + Math.cos(a) * 14,
        Z = z + Math.sin(a) * 14,
        p = N.proj(X, G.world.base(X, Z) + 0.6, Z);
      pts.push([p.x * W, p.y * H]);
    }
    for (const [w, s] of [
      [5, 'rgba(0,0,0,.6)'],
      [2.2, col],
    ]) {
      g.lineWidth = w;
      g.strokeStyle = s;
      g.beginPath();
      let pen = false;
      for (const [a, b] of pts) {
        if (a < -W || a > 2 * W || b < -H || b > 2 * H) {
          pen = false;
          continue;
        }
        pen ? g.lineTo(a, b) : g.moveTo(a, b);
        pen = true;
      }
      g.stroke();
    }
    const m = N.proj(x, G.world.base(x, z) + 0.6, z),
      ty = Math.max(...pts.map((p) => p[1])) + 20;
    if (m.x < 0 || m.x > 1 || ty < 0 || ty > H) return;
    g.font = `700 13px ${SANS}`;
    const at = N.spot(m.x * W, ty - 5, g.measureText(label).width / 2, 'ring');
    if (at) this.text(label, at[0], at[1], `700 13px ${SANS}`, col, 'center');
  }
}
