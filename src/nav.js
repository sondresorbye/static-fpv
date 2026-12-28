import { clamp } from './util.js';
import { WOODS, S, HALF, roadX } from './world.js';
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
    for (const t of targets) {
      const p = this.proj(t.x, t.y, t.z),
        col = t.own ? BLUE : RED,
        big = t.main;
      let x = p.x * W,
        y = p.y * H;
      const mx = 70,
        my = 60,
        off = x < mx || x > W - mx || y < my || y > H - my;
      if (off && !big) continue;
      if (off) {
        const dx = x - W / 2,
          dy = y - H / 2,
          k = Math.min((W / 2 - mx) / Math.abs(dx || 1e-6), (H / 2 - my) / Math.abs(dy || 1e-6));
        x = W / 2 + dx * k;
        y = H / 2 + dy * k;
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
        const s = big ? 12 : 6;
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
          ty = clamp(y + 32, 20, H - 12);
        g.font = '600 15px "Avenir Next","Helvetica Neue",Arial,sans-serif';
        const hw = Math.max(110, g.measureText(s).width / 2 + 14),
          tx = clamp(x, hw, W - hw);
        g.lineWidth = 4;
        g.strokeStyle = 'rgba(0,0,0,.8)';
        g.strokeText(s, tx, ty);
        g.fillStyle = BONE;
        g.fillText(s, tx, ty);
      }
    }
    this.k -= dt;
    if (this.k > 0) return;
    this.k = 0.06;
    this.map(targets);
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
    line(G.world.enemyLine, RED, 5);
    line(G.world.ownLine, BLUE, 5);
    const b = P(G.base.x, G.base.z);
    g.fillStyle = BLUE;
    g.fillRect(b[0] - 5, b[1] - 5, 10, 10);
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
  line(W.enemyLine, RED);
  line(W.ownLine, BLUE);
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
  const el = W.enemyLine[3],
    ol = W.ownLine[3];
  // names of the lines, when they are inside this map
  if (el[1] > z0) txt('Fiendens linje', X(Math.max(el[0], x0 + w * 0.16)), Z(el[1]) - 14, RED);
  if (ol[1] > z0) txt('Vår linje', X(Math.max(ol[0], x0 + w * 0.13)), Z(ol[1]) - 14, BLUE);
}
