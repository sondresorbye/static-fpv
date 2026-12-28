"""Turns the many-cornered polygons from letters.py into short paths with real curves (Schneider's fit)."""
import math

TOL = 1.1  # units, of a cap height of 700
sub = lambda a, b: (a[0] - b[0], a[1] - b[1])
add = lambda a, b: (a[0] + b[0], a[1] + b[1])
mul = lambda a, k: (a[0] * k, a[1] * k)
dot = lambda a, b: a[0] * b[0] + a[1] * b[1]
ln = lambda a: math.hypot(*a)
unit = lambda a: mul(a, 1 / (ln(a) or 1))
bez = lambda b, t: tuple((1 - t) ** 3 * b[0][i] + 3 * t * (1 - t) ** 2 * b[1][i] + 3 * t * t * (1 - t) * b[2][i] + t ** 3 * b[3][i] for i in (0, 1))


def fit(P, t1, t2, out):
    if len(P) == 2 or max(abs(dot(sub(p, P[0]), (-u[1], u[0]))) for u in [unit(sub(P[-1], P[0]))] for p in P) < .5:
        out.append((P[0], None, None, P[-1]))
        return
    u = [0]
    for a, b in zip(P, P[1:]): u.append(u[-1] + ln(sub(b, a)))
    u = [x / u[-1] for x in u]
    for _ in range(12):
        c = [[0, 0], [0, 0]]
        x = [0, 0]
        for p, t in zip(P, u):
            b0, b1, b2, b3 = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3
            a1, a2 = mul(t1, b1), mul(t2, b2)
            c[0][0] += dot(a1, a1); c[0][1] += dot(a1, a2); c[1][1] += dot(a2, a2)
            q = sub(p, add(mul(P[0], b0 + b1), mul(P[-1], b2 + b3)))
            x[0] += dot(a1, q); x[1] += dot(a2, q)
        D = c[0][0] * c[1][1] - c[0][1] ** 2
        L = ln(sub(P[-1], P[0]))
        a = (x[0] * c[1][1] - x[1] * c[0][1]) / D if abs(D) > 1e-12 else 0
        b = (c[0][0] * x[1] - c[0][1] * x[0]) / D if abs(D) > 1e-12 else 0
        if a < 1e-3 * L or b < 1e-3 * L: a = b = L / 3
        Q = (P[0], add(P[0], mul(t1, a)), add(P[-1], mul(t2, b)), P[-1])
        e = [ln(sub(bez(Q, t), p)) for p, t in zip(P, u)]
        m = max(e)
        if m < TOL * .7:
            out.append(Q)
            return
        # move each parameter a step nearer (Newton)
        d1 = [mul(sub(Q[i + 1], Q[i]), 3) for i in range(3)]
        d2 = [mul(sub(d1[i + 1], d1[i]), 2) for i in range(2)]
        n = []
        for p, t in zip(P, u):
            q = sub(bez(Q, t), p)
            f = add(add(mul(d1[0], (1 - t) ** 2), mul(d1[1], 2 * t * (1 - t))), mul(d1[2], t * t))
            g = add(mul(d2[0], 1 - t), mul(d2[1], t))
            k = dot(f, f) + dot(q, g)
            n.append(min(1, max(0, t - dot(q, f) / k)) if k else t)
        u = sorted(n)
    i = max(1, min(len(P) - 2, e.index(m)))
    t = unit(sub(P[i - 1], P[i + 1]))
    fit(P[:i + 1], t1, t, out)
    fit(P[i:], mul(t, -1), t2, out)


def ring(pts):
    P = [pts[0]]
    for p in pts[1:]:
        if ln(sub(p, P[-1])) > .8: P.append(p)
    if ln(sub(P[0], P[-1])) <= .8: P.pop()
    n = len(P)
    turn = lambda i: abs(math.atan2(*(lambda a, b: (a[0] * b[1] - a[1] * b[0], dot(a, b)))(sub(P[i], P[i - 1]), sub(P[(i + 1) % n], P[i]))))
    side = lambda i: ln(sub(P[(i + 1) % n], P[i]))
    # corners, and both ends of every long straight side
    cut = [i for i in range(n) if turn(i) > .42 or side(i) > 45 or side(i - 1) > 45]
    if len(cut) < 2:  # a smooth ring: start at the four outermost points
        cut = sorted({*cut, *(f(range(n), key=lambda i: P[i][a]) for f in (min, max) for a in (0, 1))})
    out = []
    for a, b in zip(cut, cut[1:] + [cut[0] + n]):
        q = [P[i % n] for i in range(a, b + 1)]
        # the direction at a smooth end is that of the straight side it meets
        ends = []
        for i, x, y in ((a % n, q[0], q[1]), (b % n, q[-1], q[-2])):
            before = i == a % n
            s = side(i - 1) if before else side(i)
            t = unit(sub(y, x))
            if turn(i) < .42 and s > 45:
                o = P[i - 1] if before else P[(i + 1) % n]
                t = unit(sub(x, o))
            ends.append(t)
        fit(q, *ends, out)
    return out


num = lambda *v: ''.join((' ' if i and x >= 0 else '') + str(x) for i, x in enumerate(v))


def path(g, least=30):
    """relative from (0, 0), so letters can be put after each other with M x 0 in between"""
    o, at = '', (0, 0)
    rnd = lambda p: (round(p[0]), round(p[1]))
    for p in g.geoms if hasattr(g, 'geoms') else [g]:
        if p.geom_type != 'Polygon' or p.area < least: continue
        for c in [p.exterior, *p.interiors]:
            seg = ring(list(c.coords)[:-1])
            s = cur = rnd(seg[0][0])
            o += 'm' + num(s[0] - at[0], s[1] - at[1])
            last = ''
            for k, (_, b, d, e) in enumerate(seg):
                e = rnd(e)
                if b is None:
                    if e == cur or k == len(seg) - 1: continue
                    x, y = e[0] - cur[0], e[1] - cur[1]
                    cmd, v = ('h', (x,)) if not y else ('v', (y,)) if not x else ('l', (x, y))
                else: cmd, v = 'c', sum((sub(rnd(q), cur) for q in (b, d, e)), ())
                t = num(*v)
                o += (cmd if cmd != last or cmd in 'hv' else '' if t[0] == '-' else ' ') + t
                last, cur = cmd, e
            o += 'z'
            at = s
    return o
