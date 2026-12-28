import { clamp } from './util.js';
import { WOODS, S, HALF, roadX } from './world.js';
import { FADE } from './uav.js';
import * as T from 'three';
const RED = '#ff5a3c',
  BLUE = '#5aa2ff',
  BONE = '#f1ecdd';
// Target markers over the video, and a map that turns with the drone.
export class Nav {
  constructor(G, main, map) {
    this.G = G;
    this.c = main;
    this.m = map;
    this.v = new T.Vector3();
    this.k = 0;
  }
  // World point to screen, through the same lens as the video. Angle over 90 degrees still gives a direction.
  proj(x, y, z) {
    const G = this.G,
      v = this.v.set(x, y, z).sub(G.cam.position).applyQuaternion(this.iq),
      l = v.length(),
      a = Math.acos(clamp(-v.z / l, -1, 1)),
      s = Math.hypot(v.x, v.y) || 1e-6,
      d = G.post.u.dim.value,
      V = G.view;
    const r = V.curve ? a / V.diag : a < 1.5 ? Math.tan(a) / Math.tan(V.diag) : 9;
    return { x: (((v.x / s) * r) / d.x + 1) / 2, y: (1 - ((v.y / s) * r) / d.y) / 2, d: l };
  }
  draw(dt, targets) {
    const G = this.G,
      c = this.c,
      W = innerWidth,
      H = innerHeight,
      g = c.getContext('2d');
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    g.clearRect(0, 0, W, H);
    if (!targets) return;
    this.iq = (this.iq || new T.Quaternion()).copy(G.cam.quaternion).invert();
    g.lineJoin = 'round';
    g.textAlign = 'center';
    this.pings(g, W, H, targets);
    const lab = []; // labels already written, so two marks close together can both be read
    for (const t of targets) {
      const p = this.proj(t.x, t.y, t.z),
        col = t.own ? BLUE : RED,
        big = t.main;
      let x = p.x * W,
        y = p.y * H;
      const mx = 70,
        my = 60,
        side = (a, b) => a > W - 240 && ((b > H - 335 && b < H - 90) || (b > 95 && b < 285)), // the map and the mission box
        off = x < mx || x > W - mx || y < my || y > H - my || side(x, y);
      if (off && !big) continue;
      if (off) {
        const dx = x - W / 2,
          dy = y - H / 2,
          k = Math.min((W / 2 - mx) / Math.abs(dx || 1e-6), (H / 2 - (dy > 0 ? 105 : my)) / Math.abs(dy || 1e-6));
        x = W / 2 + dx * k;
        y = H / 2 + dy * k;
        if (side(x, y)) x = W - 262;
        const a = Math.atan2(dy, dx);
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.beginPath();
        g.moveTo(20, 0);
        g.lineTo(-8, -13);
        g.lineTo(-3, 0);
        g.lineTo(-8, 13);
        g.closePath();
        g.lineWidth = 5;
        g.strokeStyle = 'rgba(0,0,0,.75)';
        g.stroke();
        g.fillStyle = col;
        g.fill();
        g.restore();
      } else {
        const s = big ? 12 + 9 * Math.max(0, 1 - (t.t ?? 1) / 0.35) : 6; // a small jump when it gets news
        g.beginPath();
        if (big) {
          g.moveTo(x, y - s);
          g.lineTo(x + s, y);
          g.lineTo(x, y + s);
          g.lineTo(x - s, y);
        } else {
          g.moveTo(x - s, y - s * 1.6);
          g.lineTo(x + s, y - s * 1.6);
          g.lineTo(x, y);
        }
        g.closePath();
        g.lineWidth = big ? 6 : 4;
        g.strokeStyle = 'rgba(0,0,0,.7)';
        g.stroke();
        if (big) {
          g.lineWidth = 2.5;
          g.strokeStyle = col;
          g.stroke();
        } else {
          g.fillStyle = col;
          g.fill();
        }
      }
      if (big) {
        const s = (t.label ? t.label + '  ' : '') + Math.round(p.d) + ' m',
          warn = Math.abs(x - W / 2) < H * 0.3; // the warnings in the OSD are in this column
        let ty = off ? (y > H - 130 ? y - 26 : y + 32) : y < 90 ? y + 32 : y - 24; // above the mark, so the man under it stays in view
        if (warn && ty > H * Math.min(0.66, 0.755 - 0.048 * (G.warnN || 0)) && ty < H * 0.82) ty = Math.max(H * 0.82, y + 32);
        if (warn && ty < H * 0.19) ty = H * 0.19;
        if (Math.abs(x - W / 2) < 300 && ty > H - 88) ty = H - 92; // the radio messages
        g.font = '600 15px "Avenir Next","Helvetica Neue",Arial,sans-serif';
        const tw = g.measureText(s).width / 2,
          u = H / 500,
          e =
            (ty > 218 * u && ty < 400 * u) || ty > 402 * u || ty < 84 * u
              ? (G.ops.cut.on && ty > 268 * u && ty < 405 * u ? 225 : ty > 272 * u && ty < 402 * u ? 0 : 145) * u
              : 0, // the numbers at both sides
          tx = clamp(x, tw + Math.max(14, e), W - tw - Math.max(side(W, ty) || side(W, y) ? 246 : 14, e));
        while (lab.some((q) => Math.abs(q[0] - tx) < q[2] + tw + 6 && Math.abs(q[1] - ty) < 18)) ty -= 18;
        lab.push([tx, ty, tw]);
        g.lineWidth = 4;
        g.strokeStyle = 'rgba(0,0,0,.8)';
        g.strokeText(s, tx, ty);
        g.fillStyle = BONE;
        g.fillText(s, tx, ty);
      }
    }
    this.k -= dt;
    if (this.k > 0) return;
    this.k = G.uav.r < 0 ? 0.06 : 0.015;
    this.map(targets);
  }
  // Where the OSD, the map, the mission box and the messages are. A hint never covers those.
  busy(x, y, W, H) {
    const u = H / 500,
      v = y / u,
      e = Math.min(x, W - x) / u;
    return (
      this.G.ops.hud.busy(x, y, W, H) ||
      (x > W - 250 && ((y > H - 345 && y < H - 80) || (y > 85 && y < 295))) || // map and mission box
      (e < 145 && (v < 84 || v > 405 || (v > 230 && v < 268))) || // the numbers at both sides
      (Math.abs(x - W / 2) / u < 45 && v < 90) || // home arrow
      (Math.abs(x - W / 2) / u < 105 && v > Math.min(330, 386 - 24 * (this.G.warnN || 0)) && v < 396) || // warnings
      (Math.abs(x - W / 2) < 300 && y > H - 100) // messages
    );
  }
  // Pings that are not already an objective, with how visible each still is (0 to 1).
  fresh(targets) {
    const s = new Set(targets.map((t) => t.u));
    return this.G.uav.pings.filter((e) => !s.has(e.m)).map((e) => ({ ...e, a: Math.min(1, ((FADE - e.t) / (FADE - 0.7)) ** 1.3) }));
  }
  // In the goggles: corner brackets around the place where the sweep found someone. They stay put and fade.
  pings(g, W, H, targets) {
    const used = [];
    for (const e of this.fresh(targets).sort((a, b) => a.t - b.t)) {
      if (e.m.trench) continue; // the lines are known, and marks along all of them only hide the view
      const h = e.v ? 2.6 : 1.8,
        p = this.proj(e.x, e.y + h / 2, e.z),
        x = p.x * W,
        y = p.y * H;
      if (p.d > 320 || x < 20 || x > W - 20 || y < 20 || y > H - 20) continue;
      if (this.busy(x, y, W, H)) continue;
      const q = this.proj(e.x, e.y + h, e.z),
        s = clamp(Math.hypot(q.x * W - x, q.y * H - y) * 1.5, 8, 34) * (1 + 1.1 * Math.max(0, 1 - e.t / 0.3)),
        c = s * 0.5;
      if (used.some((u) => Math.hypot(u[0] - x, u[1] - y) < (u[2] + s) * 0.75)) continue; // one mark for a tight group
      used.push([x, y, s]);
      g.globalAlpha = e.a;
      g.beginPath();
      for (const [i, j] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        g.moveTo(x + i * (s - c), y + j * s);
        g.lineTo(x + i * s, y + j * s);
        g.lineTo(x + i * s, y + j * (s - c));
      }
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(0,0,0,.65)';
      g.stroke();
      g.lineWidth = 2.4;
      g.strokeStyle = RED;
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  map(targets) {
    const G = this.G,
      c = this.m,
      g = c.getContext('2d'),
      n = c.width,
      h = n / 2,
      q = G.q,
      f = q.rotate(0, 0, -1, []),
      a = Math.atan2(f[0], -f[2]),
      R = 330,
      k = h / R,
      ca = Math.cos(-a),
      sa = Math.sin(-a),
      P = (x, z) => {
        const dx = (x - q.p[0]) * k,
          dz = (z - q.p[2]) * k;
        return [h + dx * ca - dz * sa, h + dx * sa + dz * ca];
      };
    g.save();
    g.clearRect(0, 0, n, n);
    g.beginPath();
    g.arc(h, h, h - 2, 0, 7);
    g.clip();
    g.fillStyle = 'rgba(20,22,15,.78)';
    g.fillRect(0, 0, n, n);
    g.fillStyle = 'rgba(96,120,66,.5)';
    for (const w of WOODS) {
      const p = P(w.x, w.z);
      g.beginPath();
      g.arc(p[0], p[1], w.r * k, 0, 7);
      g.fill();
    }
    const line = (pts, col, w) => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      pts.forEach((p, i) => {
        const s = P(p[0], p[1]);
        i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]);
      });
      g.stroke();
    };
    const road = this.road || (this.road = Array.from({ length: 60 }, (_, i) => [roadX(-HALF + i * 40), -HALF + i * 40]));
    line(road, 'rgba(200,190,165,.45)', 3);
    const live = G.m.lines && G.m.lines(G); // a front that moves
    line(live ? live.enemy : G.world.enemyLine, RED, 5);
    line(live ? live.own : G.world.ownLine, BLUE, 5);
    if (G.m.nodes)
      for (const [x, z, own] of G.m.nodes(G)) {
        const s = P(x, z);
        g.fillStyle = own ? BLUE : RED;
        g.strokeStyle = 'rgba(0,0,0,.7)';
        g.lineWidth = 3;
        g.beginPath();
        own ? g.rect(s[0] - 7, s[1] - 7, 14, 14) : g.arc(s[0], s[1], 8, 0, 7);
        g.stroke();
        g.fill();
      }
    const b = P(G.base.x, G.base.z);
    g.fillStyle = BLUE;
    g.fillRect(b[0] - 5, b[1] - 5, 10, 10);
    // the search drone's sweep: a front that runs out from it, with a fading wake
    const u = G.uav,
      up = P(u.model.position.x, u.model.position.z);
    if (u.r > 0) {
      const o = P(u.ox, u.oz),
        r = u.r * k,
        w = 95,
        gr = g.createRadialGradient(o[0], o[1], Math.max(0, r - w), o[0], o[1], r);
      gr.addColorStop(0, 'rgba(90,162,255,0)');
      gr.addColorStop(1, 'rgba(90,162,255,.5)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(o[0], o[1], r, 0, 7);
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = BONE;
      g.stroke();
    }
    for (const e of this.fresh(targets)) {
      const p = P(e.x, e.z),
        s = e.v ? 9 : e.m.trench ? 5 : 7;
      if (Math.hypot(p[0] - h, p[1] - h) > h - 8) continue;
      g.globalAlpha = e.a;
      g.beginPath();
      g.arc(p[0], p[1], s, 0, 7);
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0,0,0,.6)';
      g.stroke();
      g.fillStyle = RED;
      g.fill();
      if (e.t < 0.5) {
        g.globalAlpha = 1 - e.t * 2;
        g.beginPath();
        g.arc(p[0], p[1], s + e.t * 34, 0, 7);
        g.strokeStyle = RED;
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    g.save(); // the search drone itself
    g.translate(up[0], up[1]);
    g.rotate(u.a + Math.PI - a);
    g.fillStyle = 'rgba(0,0,0,.6)';
    g.fillRect(-15, -5, 30, 8);
    g.fillStyle = BLUE;
    g.fillRect(-13, -3, 26, 4);
    g.fillRect(-2, -8, 4, 20);
    g.fillRect(-6, 9, 12, 3);
    g.restore();
    for (const t of targets) {
      const p = P(t.x, t.z),
        dx = p[0] - h,
        dy = p[1] - h,
        l = Math.hypot(dx, dy),
        m = h - 10;
      if (l > m && !t.main) continue;
      const s = l > m ? m / l : 1;
      g.beginPath();
      g.arc(h + dx * s, h + dy * s, t.main ? 7 : 4, 0, 7);
      g.fillStyle = t.own ? BLUE : RED;
      g.fill();
      if (t.main) {
        g.lineWidth = 2;
        g.strokeStyle = BONE;
        g.stroke();
      }
      if (t.r) {
        g.beginPath();
        g.arc(p[0], p[1], t.r * k, 0, 7);
        g.lineWidth = 2;
        g.strokeStyle = RED;
        g.stroke();
      }
    }
    g.fillStyle = BONE;
    g.beginPath();
    g.moveTo(h, h - 11);
    g.lineTo(h + 8, h + 9);
    g.lineTo(h, h + 4);
    g.lineTo(h - 8, h + 9);
    g.closePath();
    g.fill();
    g.restore();
    g.beginPath();
    g.arc(h, h, h - 2, 0, 7);
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(241,236,221,.5)';
    g.stroke();
  }
}
// Map on the briefing page: the painted ground from above, with both lines, the start and the target.
export function briefMap(c, W, b) {
  const g = c.getContext('2d'),
    n = 2048 / S,
    [x0, z0, w] = b.view,
    h = (w * c.height) / c.width,
    k = c.width / w,
    X = (x) => (x - x0) * k,
    Z = (z) => (z - z0) * k;
  g.filter = 'brightness(1.5) saturate(.7)';
  g.drawImage(W.gcanvas, (x0 + HALF) * n, (z0 + HALF) * n, w * n, h * n, 0, 0, c.width, c.height);
  g.filter = 'none';
  g.fillStyle = 'rgba(52,72,34,.55)';
  for (const q of WOODS) {
    g.beginPath();
    g.arc(X(q.x), Z(q.z), q.r * k, 0, 7);
    g.fill();
  }
  g.lineJoin = 'round';
  const line = (p, col) => {
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))));
    g.lineWidth = 9;
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.stroke();
    g.lineWidth = 5;
    g.strokeStyle = col;
    g.stroke();
  };
  if (b.draw) {
    b.draw(g, X, Z, k); // the mission draws its own lines
    g.setLineDash([]);
  } else {
    line(W.enemyLine, RED);
    line(W.ownLine, BLUE);
  }
  const txt = (s, x, y, col) => {
    g.font = '600 21px "Avenir Next","Helvetica Neue",Arial,sans-serif';
    g.textAlign = 'center';
    const m = g.measureText(s).width / 2 + 8;
    x = clamp(x, m, c.width - m);
    y = clamp(y, 24, c.height - 10);
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(0,0,0,.8)';
    g.strokeText(s, x, y);
    g.fillStyle = col;
    g.fillText(s, x, y);
  };
  if (!b.start) return;
  const s = [X(b.start.x), Z(b.start.z)];
  for (const t of b.marks) {
    const e = [X(t.x), Z(t.z)],
      l = Math.hypot(e[0] - s[0], e[1] - s[1]),
      ux = (e[0] - s[0]) / l,
      uy = (e[1] - s[1]) / l,
      r = (t.r || 0) * k;
    g.setLineDash([10, 9]);
    g.lineWidth = 3;
    g.strokeStyle = BONE;
    g.beginPath();
    g.moveTo(s[0] + ux * 16, s[1] + uy * 16);
    g.lineTo(e[0] - ux * (r + 14), e[1] - uy * (r + 14));
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.arc(e[0], e[1], Math.max(9, r), 0, 7);
    g.lineWidth = 4;
    g.strokeStyle = RED;
    g.stroke();
    txt(t.label, e[0], e[1] - Math.max(9, r) - 10, '#fff');
  }
  g.fillStyle = BLUE;
  g.fillRect(s[0] - 9, s[1] - 9, 18, 18);
  txt('Start', s[0], s[1] + 32, '#fff');
  if (b.draw) return;
  const el = W.enemyLine[3],
    ol = W.ownLine[3];
  // names of the lines, when they are inside this map
  if (el[1] > z0) txt('Fiendens linje', X(Math.max(el[0], x0 + w * 0.16)), Z(el[1]) - 14, RED);
  if (ol[1] > z0) txt('Vår linje', X(Math.max(ol[0], x0 + w * 0.13)), Z(ol[1]) - 14, BLUE);
}
