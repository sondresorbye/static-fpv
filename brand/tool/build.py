"""Writes src/brand.js from brand.src.js and the alphabet in letters.py.

    pip install shapely
    python brand/tool/build.py           writes src/brand.js
    python brand/tool/build.py check     also compares with the first drawings in brand/src/logos.json, if that file is there
"""
import gzip, json, os, re, sys
from letters import *
import curves

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../src/brand.js')
G = {c: glyph(c) for c in ALL}
# every letter starts at x 0
G = {c: af.translate(g, -g.bounds[0], 0) for c, g in G.items()}
PR = {c: (prof(g, 'r'), prof(g, 'l')) for c, g in G.items()}
K = {(a, b): step(G[a], G[b], PR[a][0], PR[b][1]) - round(G[a].bounds[2]) for a in ALL for b in ALL}
lo = math.floor(min(K.values()))
Q = max(1, math.ceil((max(K.values()) - lo) / 86))
code = lambda v: chr(40 + round((v - lo) / Q))
kern = ''.join(code(K[a, b]) for a in ALL for b in ALL)


def word(s):
    x, o = 0, []
    for i, c in enumerate(s):
        if i: x += round(G[s[i - 1]].bounds[2]) + K[s[i - 1], c]
        o.append(af.translate(G[c], x, 0))
    return U(*o)


def vb(g, pad=6):
    b = g.bounds
    return [round(b[0] - pad), round(b[1] - pad), round(b[2] - b[0] + 2 * pad), round(b[3] - b[1] + 2 * pad)]


def sym(s):
    g = symbol(s)
    b = g.bounds
    w = max(b[2], 1000)
    return [' '.join(map(str, [round((b[0] + b[2]) / 2 - w / 2) - 10, round((b[1] + b[3]) / 2 - w / 2) - 10, round(w) + 20, round(w) + 20])), curves.path(g)]


logo = tear(word('STATIC'))
parts = {
    'HEAD': '// MADE BY brand/tool/build.py from brand/tool/brand.src.js and letters.py. Change those and run it again, not this file.\n'
            '// The brand "Static": colours, logo, symbol, tab icon and the headline letters. No imports, and node can read it (build.mjs).\n'
            '// How it is used: docs/static.md.',
    'ORDER': json.dumps(ALL),
    'GLYPH': json.dumps('|'.join(str(round(G[c].bounds[2])) + curves.path(G[c]) for c in ALL)),
    'KERN': json.dumps(kern),
    'SPACE': str(SPACE), 'QUANT': str(Q), 'KMIN': str(lo),
    'TORN': json.dumps(curves.path(logo)),
    'LOGOBOX': ' '.join(map(str, vb(logo))),
    'SYMBOL': json.dumps([sym(s) for s in (0, 32, 16)]),
}
src = open(os.path.join(HERE, 'brand.src.js')).read()
for k, v in parts.items(): src = src.replace(f'/*{k}*/', v)
assert not re.search(r'/\*[A-Z]+\*/', src)
open(OUT, 'w').write(src)
print('kern', lo, Q, max(map(ord, kern)))
print(f'src/brand.js {len(src) / 1024:.1f} kB, gzip {len(gzip.compress(src.encode())) / 1024:.1f} kB, {len(ALL)} glyphs')
print({k: len(v) for k, v in parts.items()})

if 'check' in sys.argv:
    def shape(d):
        """a path back to a shape: straight pieces and cubic curves"""
        t = re.findall(r'[a-zA-Z]|-?\d+', d)
        i, x, y, cmd, rings, P = 0, 0, 0, '', [], []
        while i < len(t):
            if t[i].isalpha(): cmd = t[i]; i += 1
            n = {'m': 2, 'M': 2, 'l': 2, 'h': 1, 'v': 1, 'c': 6, 'z': 0}[cmd]
            v = [int(q) for q in t[i:i + n]]
            i += n
            if cmd == 'z': rings.append(P); x, y = P[0]; continue
            if cmd == 'M': x, y = v; P = [(x, y)]; continue
            if cmd == 'm': x += v[0]; y += v[1]; P = [(x, y)]; cmd = 'l'; continue
            if cmd == 'c':
                q = [(x, y)] + [(x + v[j], y + v[j + 1]) for j in (0, 2, 4)]
                P += [curves.bez(q, j / 16) for j in range(1, 17)]
            else: P.append((x + (v[0] if cmd != 'v' else 0), y + (v[-1] if cmd != 'h' else 0)))
            x, y = P[-1]
        g = Polygon()
        for r in rings:
            if len(r) > 2: g = g.symmetric_difference(Polygon(r).buffer(0))
        return g
    off = lambda a, b: max(a.difference(b.buffer(2.6)).area, b.difference(a.buffer(2.6)).area)
    bad = [c for c in ALL if off(G[c], shape(curves.path(G[c]))) > 1]
    print('letters where the curves are more than 2.6 units off:', bad or 'none')
    f = os.path.join(HERE, '../src/logos.json')
    if len(sys.argv) > 2: f = sys.argv[2]
    if os.path.exists(f):
        A = json.load(open(f))['A']
        for n, w in A['h'].items():
            g, x = [], 0
            for p in n.upper().split(' '):
                q = word(p); g.append(af.translate(q, x, 0)); x = g[-1].bounds[2] + SPACE
            print('same as the first drawing:', n, off(U(*g), shape(w['l'][0][1])) < 1)
        print('same logo:', off(shape(curves.path(logo)), shape(A['w']['Static']['l'][0][1])) < 1)
        for s in (0, 32, 16): print('same symbol', s, off(shape(curves.path(symbol(s))), shape(A['s'][str(s)]['l'][0][1])) < 1)
    else: print('no logos.json here, first drawings not compared')
