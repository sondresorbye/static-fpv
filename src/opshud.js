import { KINDS } from './support.js';
// What the operation needs on the picture: a short hit mark, a small strike log, and the state of the support.
const RED = '#ff5a3c',
  BLUE = '#5aa2ff',
  BONE = '#f1ecdd',
  SIG = '#e2562b',
  SANS = '"Avenir Next","Helvetica Neue",Arial,sans-serif',
  MONO = '"SF Mono",Menlo,Consolas,monospace';
export class OpsHud {
  constructor(G) {
    this.G = G;
    const c = (this.c = document.createElement('canvas'));
    c.id = 'ops';
    c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    document.querySelector('#hud').prepend(c);
    this.g = c.getContext('2d');
    this.was = '';
  }
  text(s, x, y, font, col, a = 'left', al = 1) {
    const g = this.g;
    g.font = font;
    g.textAlign = a;
    g.lineJoin = 'round';
    g.lineWidth = 3.5;
    g.globalAlpha = al;
    g.strokeStyle = 'rgba(0,0,0,.72)';
    g.strokeText(s, x, y);
    g.fillStyle = col;
    g.fillText(s, x, y);
    g.globalAlpha = 1;
  }
  // The areas taken, so that markers stay out of them. Also used by the layout test.
  zones(W, H) {
    const O = this.G.ops,
      z = [];
    if (O.log.length) z.push({ n: 'strike log', x: (46 / 500) * H, y: 0.195 * H, w: 178, h: 4 * 18 + 4 });
    if (O.fast && !this.G.m.story) z.push({ n: 'support', x: W - 0.2 * H - 219, y: H - 84, w: 222, h: 72 });
    if (O.cut.on && !this.G.obsOn) z.push({ n: 'observer', ...O.cut.rect(W, H) });
    return z;
  }
  busy(x, y, W, H) {
    return this.zones(W, H).some((z) => x > z.x - 12 && x < z.x + z.w + 12 && y > z.y - 12 && y < z.y + z.h + 12);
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
      obs = O.cut.on && !G.obsOn && G.world.murk > 100;
    // redraw only when something on it changes
    const now = [
      W,
      H,
      k,
      O.fast,
      obs,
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
    if (O.fast && !G.m.story) this.state(S, W, H);
    if (obs) {
      const r = O.cut.rect(W, H);
      this.text('OBSERVER DRONE', r.x + 8, r.y + 17, `600 11px ${MONO}`, BONE);
    }
    if (A && !G.obsOn) this.ring(A.x, A.z, A.ok ? BONE : RED, A.ok ? 'Let go to fire' : 'Too close to our own');
    if (S.salvo && !S.salvo.n && !G.obsOn && !G.lost) this.ring(S.salvo.x, S.salvo.z, SIG, 'Impact in ' + Math.max(1, Math.ceil(S.salvo.t)) + ' s');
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
      [2.2, M.big ? RED : BONE],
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
  strikes(O, H) {
    const x = (46 / 500) * H;
    let y = 0.195 * H + 13;
    for (const l of O.log) {
      const a = Math.min(1, Math.max(0, 9 - l.a));
      if (a <= 0) continue;
      const f = `500 13px ${MONO}`;
      this.text(l.at, x, y, f, '#b9b4a2', 'left', a * 0.9);
      this.text(l.s, x + 48, y, `600 13px ${SANS}`, l.own ? BLUE : BONE, 'left', a);
      y += 18;
    }
  }
  state(S, W, H) {
    const G = this.G,
      g = this.g,
      x = Math.round(W - 0.2 * H - 219), // left of the throttle reading
      sw = G.input.hasRadio && G.input.cal && G.input.cal.reward,
      best = S.best,
      next = KINDS.reduce((a, b) => {
        const p = S.progress(a),
          q = S.progress(b);
        return q.need - q.have < p.need - p.have ? b : a;
      });
    let y = H - 70;
    KINDS.forEach((q, i) => {
      const n = S.stock[q.id],
        p = S.progress(q),
        on = q.id === 'watch' ? G.uav.live > 0 : q.id === 'swarm' ? S.drones.length > 0 : !!S.salvo,
        lit = n > 0 || on,
        a = lit ? 1 : q === next ? 0.85 : 0.5,
        flash = S.fresh && S.fresh.id === q.id && S.fresh.t < 1.2 && ((S.fresh.t * 5) | 0) % 2 === 0;
      g.globalAlpha = a;
      g.fillStyle = n ? SIG : 'rgba(18,19,14,.55)';
      g.fillRect(x, y - 13, 18, 17);
      g.globalAlpha = 1;
      g.font = `700 12px ${MONO}`;
      g.textAlign = 'center';
      g.fillStyle = n ? '#160a05' : BONE;
      g.globalAlpha = a;
      g.fillText(i + 1, x + 9, y);
      g.globalAlpha = 1;
      this.text(q.name, x + 27, y, `600 13.5px ${SANS}`, flash ? '#fff' : BONE, 'left', a);
      const s = on
        ? q.id === 'watch'
          ? Math.ceil(G.uav.live) + ' s'
          : q.id === 'swarm'
            ? 'IN THE AIR'
            : 'FIRING'
        : n
          ? sw && best === q
            ? 'READY, SWITCH'
            : n > 1
              ? 'READY x2'
              : 'READY'
          : '';
      if (s) this.text(s, x + 219, y, `700 12px ${MONO}`, on ? BLUE : '#ff8a5e', 'right');
      else
        for (let j = 0; j < p.need; j++) {
          // one tick for every hit it takes
          g.globalAlpha = a;
          g.fillStyle = 'rgba(0,0,0,.6)';
          g.fillRect(x + 214 - (p.need - j - 1) * 8, y - 11, 6, 12);
          g.fillStyle = j < p.have ? BONE : 'rgba(241,236,221,.28)';
          g.fillRect(x + 215 - (p.need - j - 1) * 8, y - 10, 4, 10);
          g.globalAlpha = 1;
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
    if (m.x > 0.18 && m.x < 0.78 && ty > H * 0.2 && ty < H * 0.64)
      this.text(label, m.x * W, ty, `600 14px ${SANS}`, col === SIG ? '#ff8a5e' : col, 'center');
  }
}
