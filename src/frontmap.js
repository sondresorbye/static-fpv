import { LANES, nodeZ, place, bend } from './frontpos.js';
// What "The Front Line" draws on the maps: the live line, the positions, and the map on the result page.
const RED = '#ff5a3c',
  BLUE = '#5aa2ff',
  BONE = '#f1ecdd',
  FONT = '"Avenir Next","Helvetica Neue",Arial,sans-serif';
const text = (g, s, x, y, col, size = 19, align = 'center') => {
  g.font = `600 ${size}px ${FONT}`;
  g.textAlign = align;
  g.lineJoin = 'round';
  g.lineWidth = 5;
  g.strokeStyle = 'rgba(0,0,0,.8)';
  g.strokeText(s, x, y);
  g.fillStyle = col;
  g.fillText(s, x, y);
};
const path = (g, pts, X, Z) => {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1]))));
};
const line = (g, pts, X, Z, col, w = 5, dash) => {
  path(g, pts, X, Z);
  g.setLineDash([]);
  g.lineWidth = w + 4;
  g.strokeStyle = 'rgba(0,0,0,.5)';
  if (!dash) g.stroke();
  if (dash) g.setLineDash(dash);
  g.lineWidth = w;
  g.strokeStyle = col;
  g.stroke();
  g.setLineDash([]);
};
const dot = (g, x, y, own, r = 8) => {
  g.beginPath();
  own ? g.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7) : g.arc(x, y, r, 0, 7);
  g.fillStyle = own ? BLUE : RED;
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = BONE;
  g.stroke();
};
// the lines before the battle, from the plan
const start = (f) => bend(f.map((d, l) => nodeZ(l, d) - 9), f.map((d, l) => nodeZ(l, Math.min(3, d + 1)) + 9));
const names = (g, X, Z, f) => {
  for (let l = 0; l < 3; l++) {
    const x = X(LANES[l].x),
      y = Z(LANES[l].z1);
    dot(g, x, y, f[l] >= 1);
    text(g, LANES[l].name, x, y + (l === 1 ? 40 : -20), '#fff', 27);
  }
};
export const frontMap = {
  // positions for the minimap: [x, z, own]
  nodes(F) {
    const o = [];
    for (let l = 0; l < 3; l++) for (let d = 0; d <= 3; d++) if (Math.abs(d - F.f[l] - 0.5) < 2) o.push([LANES[l].x, nodeZ(l, d), d <= F.f[l]]);
    return o;
  },
  brief(g, X, Z, k, p) {
    const L = start(p.start);
    line(g, L.enemy, X, Z, RED);
    line(g, L.own, X, Z, BLUE);
    names(g, X, Z, p.start);
    // where the main attack is expected
    const l = LANES[p.effort],
      x = X(l.x),
      y0 = Z(nodeZ(p.effort, 2) + 26),
      y1 = Z(nodeZ(p.effort, 2) + 118);
    g.beginPath();
    g.moveTo(x - 9, y0);
    g.lineTo(x + 9, y0);
    g.lineTo(x + 9, y1 - 24);
    g.lineTo(x + 24, y1 - 24);
    g.lineTo(x, y1);
    g.lineTo(x - 24, y1 - 24);
    g.lineTo(x - 9, y1 - 24);
    g.closePath();
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(0,0,0,.6)';
    g.stroke();
    g.fillStyle = RED;
    g.fill();
    text(g, 'Main attack expected', Math.min(x, 610), y0 - 46, '#fff', 27);
    text(g, 'Enemy line', X(p.effort ? -275 : 370), Z(p.effort ? -72 : -58), RED, 27);
    text(g, 'Our line', X(-315), Z(385), BLUE, 27);
  },
  result(g, X, Z, k, F) {
    const S = F.start,
      E = start(F.f); // what is held, not who is running where
    // ground won and lost between the two blue lines
    for (let i = 1; i < E.own.length; i++) {
      const a = S.own[i - 1],
        b = S.own[i],
        c = E.own[i],
        d = E.own[i - 1];
      if (Math.abs(b[1] - c[1]) + Math.abs(a[1] - d[1]) < 12) continue;
      g.beginPath();
      g.moveTo(X(a[0]), Z(a[1]));
      g.lineTo(X(b[0]) + 1, Z(b[1]));
      g.lineTo(X(c[0]) + 1, Z(c[1]));
      g.lineTo(X(d[0]), Z(d[1]));
      g.closePath();
      g.fillStyle = c[1] + d[1] < a[1] + b[1] ? 'rgba(90,162,255,.34)' : 'rgba(255,90,60,.34)';
      g.fill();
    }
    line(g, E.enemy, X, Z, RED);
    line(g, S.own, X, Z, BONE, 3, [9, 8]);
    line(g, E.own, X, Z, BLUE);
    for (let l = 0; l < 3; l++)
      for (let d = 0; d < 4; d++) {
        if (d !== 1 && F.f[l] !== d && F.f0[l] !== d) continue;
        dot(g, X(LANES[l].x), Z(nodeZ(l, d)), d <= F.f[l], d === 1 ? 8 : 6);
      }
    for (let l = 0; l < 3; l++) text(g, place(l, 1).name, X(LANES[l].x), Z(LANES[l].z1) + (l === 1 ? 40 : -20), '#fff', 27);
    // key
    const y = 24;
    g.fillStyle = 'rgba(18,19,14,.72)';
    g.fillRect(0, 0, 760, 48);
    [
      [18, BONE, 'Our line at the start', [9, 8]],
      [330, BLUE, 'Our line now'],
      [555, RED, 'Enemy now'],
    ].forEach(([x, c, s, dash]) => {
      line(g, [[x, y], [x + 40, y]], (v) => v, (v) => v, c, 4, dash);
      text(g, s, x + 50, y + 9, '#fff', 25, 'left');
    });
  },
};
