"""The Static alphabet. Units: cap height 700, y down, baseline at 700.

Wide, tube-shaped letters. A to W come unchanged from brand/src/letters.py (direction A). J, Q, X, Z, the digits and the
marks are drawn here with the same numbers: stem 186, bar 140, corners as a superellipse with power 3.1.
"""
import math
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from shapely import affinity as af

H = 700
S, B, N, NI, R, r, OS = 186, 140, 3.1, 3.4, 250, 74, 9
W = dict(I=190, L=575, T=670, E=620, F=600, N=750, M=900, H=745, V=800, A=810, Y=770, K=750, O=800, D=750, P=680, R=710, B=720,
         U=740, S=700, G=780, C=750, W=1130, J=610, Q=800, X=800, Z=690)
W |= {'0': 720, '1': 390, '2': 690, '3': 690, '4': 770, '5': 690, '6': 710, '7': 660, '8': 710, '9': 710}


def poly(*p): return Polygon(p)
def rect(x0, y0, x1, y1): return box(min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1))
def U(*g): return unary_union([x for x in g if x is not None]).buffer(0)


def arc(cx, cy, rx, ry, a0, a1, n=2, k=40):
    o = []
    for i in range(k + 1):
        a = math.radians(a0 + (a1 - a0) * i / k)
        c, s = math.cos(a), math.sin(a)
        c, s = (0 if abs(c) < 1e-9 else c), (0 if abs(s) < 1e-9 else s)
        q = (abs(c) ** n + abs(s) ** n) ** (-1 / n)
        o.append((cx + rx * c * q, cy + ry * s * q))
    return o


def sell(cx, cy, rx, ry, n=2, k=200): return Polygon(arc(cx, cy, rx, ry, 0, 360, n, k)[:-1]).buffer(0)


def cbox(x0, y0, x1, y1, tl=0, tr=0, br=0, bl=0, n=2.5):
    """a box with rounded corners, each a number or (rx, ry)"""
    f = lambda v: v if isinstance(v, tuple) else (v, v)
    o = []
    for (rx, ry), cx, cy, a in ((f(tl), x0, y0, 180), (f(tr), x1, y0, 270), (f(br), x1, y1, 0), (f(bl), x0, y1, 90)):
        if rx <= 0 or ry <= 0:
            o.append((cx, cy))
            continue
        o += arc(cx + (rx if cx == x0 else -rx), cy + (ry if cy == y0 else -ry), rx, ry, a, a + 90, n, 26)
    return Polygon(o).buffer(0)


def lobe(y0, y1, x):
    """the bowl of B, D, P, R"""
    a, c = min(R, x * .62), min(R, (y1 - y0) / 2)
    i = (r, min(r * 1.2, (y1 - y0 - 2 * B) / 2))
    return cbox(0, y0, x, y1, tr=(a, c), br=(a, c)).difference(cbox(S * .99, y0 + B, x - S * .98, y1 - B, tr=i, br=i))


def ring(w, y0, y1, rx=None, b=B):
    """a closed bowl between two heights"""
    rx = rx or w / 2
    return sell(w / 2, (y0 + y1) / 2, rx, (y1 - y0) / 2, N).difference(sell(w / 2, (y0 + y1) / 2, rx - S, (y1 - y0) / 2 - b, NI))


def glyph(ch):
    w = W.get(ch, 0)
    c, b2, m = w / 2, B / 2, H * .5
    st = lambda x=0, s=S: rect(x, 0, x + s, H)
    ms, e, bb = H * .485, .3, B * .97  # the middle, the openings and the bar of S and the digits
    h2 = bb / 2
    if ch == 'I': return st()
    if ch == 'L': return U(st(), rect(0, H - B, w, H))
    if ch == 'T': return U(rect(0, 0, w, B), rect(c - S / 2, 0, c + S / 2, H))
    if ch in 'EF': return U(st(), rect(0, 0, w, B), rect(0, m - b2, w * .88, m + b2), rect(0, H - B, w * 1.02, H) if ch == 'E' else None)
    if ch == 'N':
        s, d = S * .93, S * 1.12
        return U(st(0, s), st(w - s, s), poly((0, 0), (d, 0), (w, H), (w - d, H)))
    if ch == 'M':
        s, d, v = S * .9, S * .98, H * .74
        k = d * .5
        return U(st(0, s), st(w - s, s), poly((0, 0), (d, 0), (c + k, v), (c - k, v)), poly((w - d, 0), (w, 0), (c + k, v), (c - k, v)))
    if ch == 'H': return U(st(), st(w - S), rect(0, m - b2, w, m + b2))
    if ch == 'Y':
        d, j = S * 1.1, H * .56
        return U(rect(c - S / 2, j - 20, c + S / 2, H), poly((0, 0), (d, 0), (c, j - S * .55), (w - d, 0), (w, 0), (c + S / 2, j + 10), (c - S / 2, j + 10)))
    if ch in 'VA':
        d, f, an = S * 1.1, S * .6, S * .9
        g = poly((0, H), (c - f, 0), (c + f, 0), (w, H), (w - d, H), (c, an), (d, H)).buffer(0)
        if ch == 'V': return af.scale(g, 1, -1, origin=(c, H / 2))
        y = H * .67
        return U(g, rect(0, y - B * .45, w, y + B * .45).intersection(poly((0, H), (c - f, 0), (c + f, 0), (w, H))))
    if ch == 'W':
        d, f, q, an = S * .92, S * .52, w * .27, S
        v = lambda x0, x1, x2: poly((x0, 0), (x0 + d, 0), (x1, H - an), (x2 - d, 0), (x2, 0), (x1 + f, H), (x1 - f, H)).buffer(0)
        return U(v(0, q, c + f * .92), v(c - f * .92, w - q, w))
    if ch == 'K':
        d, x = S * 1.14, S + w * .09
        return U(st(), poly((w - d - S * .05, 0), (w - S * .05, 0), (S * .9, H * .70), (S * .9, H * .70 - d * .95)),
                 poly((x, H * .46), (x + d * .9, H * .34), (w + S * .03, H), (w + S * .03 - d, H)))
    if ch in 'OQ0':
        g = sell(c, H / 2, c, H / 2 + OS, N).difference(sell(c, H / 2, c - S, H / 2 - B + OS * .4, NI))
        if ch == 'Q': d = S * 1.1; g = U(g, poly((w * .50, H * .60), (w * .50 + d, H * .60), (w * 1.03, H), (w * 1.03 - d, H)))
        return g
    if ch == 'D': return U(st(), lobe(0, H, w))
    if ch in 'PR':
        j = H * .6 + b2
        g = U(st(), lobe(0, j, w))
        if ch == 'R': d, x = S * 1.1, w * .34; g = U(g, poly((x, j - B * .6), (x + d, j - B * .6), (w + S * .06, H), (w + S * .06 - d, H)))
        return g
    if ch == 'B': return U(st(), lobe(0, H * .485 + b2, w - S * .1), lobe(H * .485 - b2, H, w))
    if ch in 'UJ':
        g = cbox(0, 0, w, H + OS, br=(R, R), bl=(R, R)).difference(cbox(S, -9, w - S, H + OS - B, br=(r, r * 1.2), bl=(r, r * 1.2)))
        return g if ch == 'U' else g.difference(rect(-9, -9, S + 9, H * .63))
    if ch == 'S':
        up = ring(w, -OS, ms + h2, c - S * .03, bb).difference(rect(c, H * e, w + 50, ms + h2 + 9))
        return U(up, ring(w, ms - h2, H + OS, c, bb).difference(rect(-50, ms - h2 - 9, c, H * (1 - e))))
    if ch in 'CG':
        g = sell(c, H / 2, c, H / 2 + OS, N).difference(sell(c, H / 2, c - S, H / 2 - B + OS * .4, NI))
        if ch == 'C': return g.difference(rect(c + S * .1, H * .32, w + 50, H * .68))
        return U(g.difference(rect(c + S * .1, H * .32, w + 50, H * .56)), rect(w * .52, H * .48, w - S * .02, H * .48 + B), rect(w - S, H * .48, w - S * .02, H * .6))
    # ---- not in the source ----
    if ch == 'X': d = S * 1.2; return U(poly((0, 0), (d, 0), (w, H), (w - d, H)), poly((w - d - 12, 0), (w - 12, 0), (d + 12 - 12, H), (0, H)))
    if ch == 'Z': d = S * 1.42; return U(rect(0, 0, w, B), rect(0, H - B, w, H), poly((w - d, B - 1), (w, B - 1), (d, H - B + 1), (0, H - B + 1)))
    if ch in '25':
        up = ring(w, -OS, ms + h2, c - S * .03, bb).difference(rect(-50, H * e, c, ms + h2 + 9))
        lo = ring(w, ms - h2, H + OS, c, bb).intersection(rect(-50, 0, c, (ms + H) / 2))
        g = U(up, lo, rect(0, (ms + H) / 2 - 1, S, H), rect(0, H - B, w * .985, H))
        return g if ch == '2' else af.translate(af.scale(g, 1, -1, origin=(c, H / 2)), 0, 0)
    if ch == '3':
        x = w * .33
        up = ring(w, -OS, ms + h2, c - S * .03, bb).difference(rect(-50, H * e, x, ms + h2 + 9))
        return U(up, ring(w, ms - h2, H + OS, c, bb).difference(rect(-50, ms - h2 - 9, x, H * (1 - e))))
    if ch == '8': return U(ring(w, -OS, ms + h2, c - S * .08, bb), ring(w, ms - h2, H + OS, c, bb))
    if ch in '69':
        g = sell(c, H / 2, c, H / 2 + OS, N).difference(sell(c, H / 2, c - S, H / 2 - B + OS * .4, NI)).difference(rect(c, H * .3, w + 50, H * .66))
        y0 = H * .40
        g = U(g, ring(w, y0, H + OS, c, bb), rect(0, H * .45, S * .7, (y0 + H + OS) / 2))
        return g if ch == '6' else af.rotate(g, 180, origin=(c, H / 2))
    if ch == '1': x = w - S; return U(st(x), poly((0, H * .19), (x + 2, 0), (x + 2, B * 1.32), (0, H * .19 + B * 1.12)))
    if ch == '4':
        x, y = w * .60, H * .62
        return U(st(x), rect(0, y, w, y + B), poly((x - S * .32, 0), (x + 9, 0), (x + 9, B * .9), (S * 1.12, y + 1), (0, y + 1), (0, y - B * .35)))
    if ch == '7': d = S * 1.18; return U(rect(0, 0, w, B), poly((w - d, B - 1), (w, 0), (w, B * 1.05), (w * .24 + d, H), (w * .24, H)))
    dot = lambda x=0, y=H - 168: rect(x, y, x + S * .98, y + 168)
    if ch == '.': return dot()
    if ch == ',': return U(dot(), poly((S * .30, H - 9), (S * .98, H - 9), (S * .58, H + 118), (S * .06, H + 118)))
    if ch == ':': return U(dot(), dot(0, 170))
    if ch == '!': return U(dot(), poly((-6, 0), (S * .98 + 6, 0), (S * .86, H * .66), (S * .12, H * .66)))
    if ch == '?':
        g = glyph('2').intersection(rect(-9, -20, 760, ms + h2)).difference(rect(-9, H * e, 252, H))
        return U(g, rect(252, ms - h2, 252 + S, H * .665), dot(253))
    if ch == "'": return poly((0, 0), (S * .92, 0), (S * .76, H * .34), (S * .16, H * .34))
    if ch == '"': q = glyph("'"); return U(q, af.translate(q, S * 1.32, 0))
    if ch == '-': return rect(0, H * .5 - b2 * .92, 340, H * .5 + b2 * .92)
    if ch == '+': return U(rect(0, H * .5 - b2 * .9, 520, H * .5 + b2 * .9), rect(260 - S * .42, H * .5 - 255, 260 + S * .42, H * .5 + 255))
    if ch == '/': d = S * .95; return poly((290, 0), (290 + d, 0), (d, H), (0, H))
    if ch == '(': return sell(330, H / 2, 330, H * .5 + 60, 2.4).difference(sell(345, H / 2, 345 - S * .92, H * .5 - 30, 2.4)).intersection(rect(-9, -90, 285, H + 90))
    if ch == ')': g = glyph('('); return af.scale(g, -1, 1, origin=(142, 0))
    raise KeyError(ch)


ALL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:!?\'"-+/()'
# ---- spacing: the same open area between every pair ----
GAP, CAP, SPACE = 104, 150, 430


def prof(g, side, n=36):
    x0, _, x1, _ = g.bounds
    o = []
    for i in range(n):
        y = H * (i + .5) / n
        s = g.intersection(box(x0 - 9, y - 6, x1 + 9, y + 6))
        o.append(None if s.is_empty else (s.bounds[0] if side == 'l' else s.bounds[2]))
    return o


def step(a, b, pa, pb):
    """from the origin of letter a to the origin of letter b"""
    ar, al = max(v for v in pa if v is not None), min(v for v in pb if v is not None)
    d = [min(CAP, ar - (v if v is not None else -1e9)) + min(CAP, (z if z is not None else 1e9) - al) for v, z in zip(pa, pb)]
    k = max(GAP - sum(d) / len(d) * .86, -min(d) + GAP * .28)
    return ar + k - al


# ---- logo: loss of sync. symbol: the picture as lines in the shape of a tube ----
def tear(g, y0=392, y1=560, amp=150, row=21, gap=7):
    x0, _, x1, _ = g.bounds
    b = [g.difference(rect(x0 - 9, y0, x1 + 9, y1))]
    n = max(2, round((y1 - y0) / row))
    h = (y1 - y0) / n
    for i in range(n):
        u = i / (n - 1)
        off = amp * ((1 - u) ** 2.2) - amp * .16 * math.sin(u * math.pi)
        b.append(af.translate(g.intersection(rect(x0 - 9, y0 + i * h + (gap if i == 0 else gap / 2), x1 + 9, y0 + (i + 1) * h - (gap if i == n - 1 else gap / 2))), off, 0))
    return U(*b)


def symbol(size=0):
    n, gp, off = {0: (8, 24, [300, 190, 115, 62, 28, 8, 0, 0]), 32: (6, 40, [280, 150, 70, 22, 0, 0]), 16: (4, 66, [260, 110, 25, 0])}[size]
    g, h = sell(500, 400, 500, 400, 4.4), (800 + gp) / n
    return U(*[af.translate(g.intersection(rect(-9, i * h, 1009, i * h + h - gp)), off[i], 0) for i in range(n)])
