# Heads for the nine, made of numbers: soft shapes melted together, then turned into a mesh. Nobody real, and no pictures behind them.
# Space: metres, chin at y 0, face towards +z, his left is +x. make(name) gives [(points, faces, brightness, roughness), ...]
import numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter, zoom

BASE = dict(w=1, long=1, jaw=1, chin=1, gaunt=0, nose=1, nosew=1, brow=1, lips=1, open=.45, smile=0, age=.2, neck=1, skin=.40, brows=.6, ears=1,
            hair=None, hd=.12, beard=None, bd=.12, stub=.15, seed=1)
WHO = {
    'ask': dict(w=.91, long=1.08, jaw=.92, gaunt=.8, nose=1.12, brow=1.1, open=.36, age=.45, stub=.5, hat='knit', skin=.38, seed=3),
    'myr': dict(w=1.09, jaw=1.2, chin=1.1, nose=1.08, nosew=1.25, brow=1.25, open=.34, age=.6, neck=1.22, hair='buzz', beard='full', bd=.07, skin=.36, seed=5),
    'rim': dict(w=.98, long=1.0, jaw=.96, nose=.98, open=.42, smile=1, age=.2, hair='mess', hd=.2, stub=.12, skin=.44, seed=8, ears=1.15),
    'tinde': dict(w=1.05, jaw=1.06, chin=1.08, nose=1.03, nosew=1.1, brow=1.2, lips=.7, open=.34, smile=-.7, age=.45, stub=.6, hat='helmet', skin=.33, seed=11),
    'lo': dict(w=.93, long=.95, jaw=.84, chin=.86, nose=.9, brow=.75, lips=1.1, open=.62, age=0, neck=.84, hat='helmet', skin=.46, stub=0, seed=14, ears=1.1, brows=.45),
    'eik': dict(w=.99, long=1.02, jaw=1.0, gaunt=.35, nose=1.0, brow=1, open=.44, age=.2, hair='short', hd=.09, stub=.3, skin=.4, seed=17),
    'siv': dict(w=.93, long=.95, jaw=.76, chin=.8, nose=.88, nosew=.85, brow=.62, lips=1.5, open=.56, age=.1, neck=.78, hair='tied', hd=.1, stub=0, skin=.44, seed=21, brows=.5, ears=.85),
    'vik': dict(w=.97, long=1.0, jaw=.92, nose=1.05, nosew=1.05, brow=.9, open=.46, smile=.35, age=.1, hair='short', hd=.05, stub=.2, skin=.2, seed=25, glasses=1),
    'berg': dict(w=1.0, long=1.03, jaw=.98, gaunt=.75, nose=1.18, nosew=1.2, brow=1.15, lips=.7, open=.32, age=1, beard='moustache', bd=.42, stub=.3, stubc=.4, hat='cap', hair='sides', hd=.4, skin=.38, seed=29, ears=1.2, brows=.35),
}
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def field(seed, n=48):
    r = np.random.default_rng(seed)
    return r.random((n, n, n)).astype(np.float32)


def noise(P, f, seed=0):
    # smooth value noise, about 0 in the middle, -1 to 1
    N = field(seed)
    n = N.shape[0]
    q = [p * f for p in P]
    i = [np.floor(a).astype(np.int32) for a in q]
    t = [a - b for a, b in zip(q, i)]
    t = [a * a * (3 - 2 * a) for a in t]
    o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                o = o + N[(i[0] + a) % n, (i[1] + b) % n, (i[2] + c) % n] * (t[0] if a else 1 - t[0]) * (t[1] if b else 1 - t[1]) * (t[2] if c else 1 - t[2])
    return o * 2 - 1


def ell(P, c, r):
    a = np.sqrt(sum(((p - q) / s) ** 2 for p, q, s in zip(P, c, r)))
    b = np.sqrt(sum(((p - q) / s ** 2) ** 2 for p, q, s in zip(P, c, r)))
    return a * (a - 1) / np.maximum(b, 1e-6)


def cap(P, a, b, r0, r1=None):
    r1 = r0 if r1 is None else r1
    d = [y - x for x, y in zip(a, b)]
    L = sum(x * x for x in d)
    t = np.clip(sum((p - x) * y for p, x, y in zip(P, a, d)) / L, 0, 1)
    return np.sqrt(sum((p - x - t * y) ** 2 for p, x, y in zip(P, a, d))) - (r0 + (r1 - r0) * t)


def uni(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def sub(a, b, k):
    return -uni(-a, b, k)


def grid(lo, hi, h):
    ax = [np.arange(a, b, h, dtype=np.float32) for a, b in zip(lo, hi)]
    return np.meshgrid(*ax, indexing='ij'), np.array(lo), h


def mesh(D, lo, h):
    v, f, _, _ = marching_cubes(D, 0, spacing=(h, h, h))
    return v + lo, f[:, ::-1]


def skull(P, o, bare=False):
    x, y, z = P
    X = np.abs(x)
    w, j, g = o['w'], o['jaw'], o['gaunt']
    S = (X, y, z)
    d = ell(S, (0, .148, -.012), (.0745 * w, .080, .094))
    d = uni(d, ell(S, (0, .168, .028), (.058 * w, .05, .058)), .02)  # forehead
    d = uni(d, ell(S, (0, .088, .03), (.055 * w, .062, .056)), .02)  # the middle of the face
    d = uni(d, cap(S, (.049 * w * j, .043, -.012), (.018 * j, .012, .062), .0155 + .003 * (j - 1), .014), .026)  # jaw
    d = uni(d, cap(S, (.056 * w, .09, -.012), (.050 * w * j, .043, -.012), .015), .02)
    d = uni(d, ell(S, (0, .038, .04), (.040 * w * j, .034, .045)), .022)
    d = uni(d, ell(S, (0, .0125, .070), (.018 * j, .0125, .0145 * o['chin'])), .014)
    d = uni(d, ell(S, (.046 * w, .092, .050), (.018, .011, .019)), .016)  # cheekbone
    d = uni(d, ell(S, (.034, .066, .062), (.017, .018, .013)), .018)
    if g:
        d = sub(d, ell(S, (.060 * w, .058, .046), (.015, .021, .022)), .024 * g + .004) * 1 if g > .1 else d
    b = o['brow']
    d = uni(d, cap(S, (.012, .1265, .0875), (.042 * w, .1295, .070), .0068 * b), .013)
    d = sub(d, ell(S, (.0315, .1125, .094), (.0175, .0115, .0145)), .012)  # eye socket
    n, nw = o['nose'], o['nosew']
    d = uni(d, cap(P, (0, .124, .084), (0, .0855, .098 + .012 * n), .0062, .0078 * nw), .011)
    d = uni(d, ell(P, (0, .0785, .1005 + .011 * n), (.0098 * nw, .0088, .0095)), .006)
    d = uni(d, ell(S, (.0125 * nw, .0755, .0955 + .003 * n), (.0066 * nw, .0072, .0095)), .005)
    d = sub(d, ell(S, (.0062 * nw, .0695, .1005 + .005 * n), (.0032, .0035, .0052)), .003)
    # mouth
    s = o['smile']
    mw = .0235 + .005 * max(0, s)
    curve = s * .006
    ly = .0475 + curve * (X / mw) ** 2
    lz = .0925 - .010 * (X / mw) ** 2 * 1.0
    d = uni(d, ell(P, (0, .049, .070), (.034, .021, .023)), .012)
    L = o['lips']
    up = np.sqrt((np.maximum(0, X - mw * .86) * 1.0) ** 2 + ((y - ly - .0042) / 1.0) ** 2 + (z - lz + .0005) ** 2) - .0056 * L * (1 - .55 * np.clip(X / mw, 0, 1) ** 2)
    dn = np.sqrt((np.maximum(0, X - mw * .8) * 1.0) ** 2 + ((y - ly + .0046) / 1.0) ** 2 + (z - lz + .0012) ** 2) - .0068 * L * (1 - .6 * np.clip(X / mw, 0, 1) ** 2)
    d = uni(d, up, .0045)
    d = uni(d, dn, .0045)
    slit = np.sqrt(np.maximum(0, X - mw) ** 2 + (y - ly) ** 2 + np.maximum(0, np.abs(z - lz - .002) - .006) ** 2) - (.0004 + .0009 * max(0, s))
    d = sub(d, slit, .0034)
    # folds from the nose to the mouth, deeper with age and in a smile
    k = .25 + .75 * o['age'] + .5 * max(0, s)
    f = cap(S, (.0185 * nw, .076, .0935), (.0315 + .003 * max(0, s), .046, .077), .0022 * k)
    d = sub(d, f, .007 * k)
    # eyelids: a shell round the eyeball with an opening
    c = (.0315, .1125, .0755)
    r = np.sqrt(sum((p - q) ** 2 for p, q in zip(S, c)))
    ox = (X - c[0]) / .0145
    hi, lo_ = .0058 * o['open'] * (1 - ox ** 2) + .0010, -.0036 * o['open'] * (1 - ox ** 2) - .0010
    lid = np.maximum(r - .0142, .0112 - r)
    op = np.maximum(np.maximum(y - c[1] - hi, lo_ - (y - c[1])), np.abs(ox) * .0145 - .0145)
    lid = np.maximum(lid, -op)
    d = np.minimum(np.maximum(d, -(np.maximum(op, .0745 - z) - .0004)), 9)
    d = uni(d, np.maximum(lid, .06 - z), .003)
    # bags under the eyes
    d = sub(d, ell(S, (.031, .0995, .0885), (.013, .0016, .004)), .003 * (.1 + o['age']))
    # ears
    e = o['ears']
    ez = -.012 - .3 * (X - .07)
    E = (X - (.0765 * w + .0045), y - .1, z - ez)
    ear = ell((E[0] - .35 * E[1] * 0 - .15 * (-E[2]), E[1], E[2]), (0, 0, 0), (.0068, .030 * e, .0175 * e))
    ear = sub(ear, ell((E[0] - .006, E[1] - .003, E[2] + .001), (0, 0, 0), (.006, .021 * e, .0105 * e)), .004)
    if not bare: d = uni(d, ear, .006)
    # neck
    m = o['neck']
    d = uni(d, cap((x, y, z), (0, .05, -.022), (0, -.12, -.036), .050 * m, .056 * m), .022)
    d = uni(d, cap(S, (.052 * w, .055, -.028), (.016, -.10, .018), .0125 * m), .02)
    d = uni(d, ell(P, (0, -.028, .018 * m), (.009, .012, .009)), .012)
    # age: lines in the forehead, round the eyes, loose skin
    a = o['age']
    if a > .3:
        ly = y + .004 * np.sin(X * 60) + .002 * noise(P, 60, 4)
        d = d + (a * .0011) * np.exp(-((((ly - .143) % .0105) - .005) / .0014) ** 2) * sm(.137, .145, y) * sm(.182, .168, y) * sm(.05, .03, X) * (z > 0)
        t = np.arctan2(y - .1125, X - .040)
        d = d + a * .0011 * np.exp(-((np.sin(t * 9)) / .3) ** 2) * sm(.042, .049, X) * sm(.066, .056, X) * sm(.028, .012, np.abs(y - .1125)) * (z > .02)
        d = d + a * .0009 * noise((x, y, z), 95, 9) * (z > 0)
    if a > .8:
        d = uni(d, ell(S, (.034, .024, .040), (.014, .013, .02)), .018)
    # nobody has two halves alike
    return d + .0011 * noise(P, 22, o['seed']) + .00035 * noise(P, 150, 7)


def paint(v, o):
    x, y, z = v.T
    X = np.abs(x)
    P = (x, y, z)
    c = np.full(len(v), o['skin'], np.float32)
    front = sm(.0, .03, z)
    c *= 1 + .10 * noise(P, 45, 2) + .07 * noise(P, 160, 3)
    s = o['smile']
    mw = .0235 + .005 * max(0, s)
    ly = .0475 + s * .006 * (X / mw) ** 2
    lips = np.exp(-((y - ly) / .0062) ** 4) * sm(mw + .002, mw - .004, X) * sm(.074, .082, z)
    c *= 1 - .30 * lips
    c *= 1 - .5 * np.exp(-((y - ly) / .0011) ** 2) * sm(mw + .002, mw - .002, X) * sm(.074, .082, z)
    c *= 1 - .12 * np.exp(-(((X - .0315) / .020) ** 2 + ((y - .1085) / .011) ** 2) ** 2) * front  # tired eyes
    c *= 1 - .5 * np.exp(-((((X - .0062) / .004) ** 2 + ((y - .0705) / .003) ** 2))) * sm(.09, .097, z)
    # eyebrows
    by = .1315 + .0035 * np.sin(np.clip((X - .012) / .038, 0, 1) * 2.4) - .06 * np.maximum(0, X - .036)
    hair = .7 + .5 * noise((x * 1, y * .5, z), 700, 12)
    br = np.exp(-((y - by) / (.0036 + .0012 * o['brow'])) ** 2) * sm(.009, .015, X) * sm(.052, .043, X) * front * hair
    c = c * (1 - np.clip(br * 1.25, 0, 1) * o['brows'] * 1.35 * .8) + .04 * np.clip(br, 0, 1) * o['brows']
    # lashes
    c *= 1 - .8 * np.exp(-((y - (.1125 + (.0062 * o['open'] * (1 - ((X - .0315) / .0145) ** 2) + .0016))) / .0011) ** 2) * sm(.0145, .012, np.abs(X - .0315)) * (z > .078)
    # stubble
    b = beardmask(P, o)
    st = o['stub'] * b * (.75 + .5 * noise(P, 600, 13))
    c = c * (1 - .62 * np.clip(st, 0, 1)) + np.clip(st, 0, 1) * .62 * o.get('stubc', .1) * .6
    if o['hair'] == 'buzz':
        h = hairmask(P, o) * (.8 + .3 * noise(P, 500, 5))
        c = c * (1 - .72 * np.clip(h, 0, 1)) + .05 * np.clip(h, 0, 1)
    # dirt
    c *= 1 - .22 * np.clip(noise(P, 30, 40 + o['seed']) - .1, 0, 1)
    return np.clip(c, .02, .9)


def beardmask(P, o):
    x, y, z = P
    X = np.abs(x)
    top = .064 + .55 * np.maximum(0, X - .030) + .0 * z
    m = sm(top + .006, top - .008, y + .004 * noise(P, 60, 31)) * sm(-.012, .012, z - .25 * np.maximum(0, .05 - y)) * sm(-.022, .004, y + .25 * z - .01)
    lipz = np.exp(-(((X) / .020) ** 4 + ((y - .0475) / .0085) ** 4))
    under = 1 - .5 * np.exp(-((X / .012) ** 2 + ((y - .033) / .006) ** 2))
    cheek = 1 - .7 * np.exp(-(((X - .034) / .013) ** 2 + ((y - .066) / .012) ** 2))
    return np.clip(m * (1 - lipz) * under * cheek, 0, 1)


def hairmask(P, o):
    x, y, z = P
    X = np.abs(x)
    n = .006 * noise(P, 70, 33 + o['seed'])
    line = np.where(z > .0, .182 - .9 * np.maximum(0, X - .040) + .02 * (o['age'] > .4) * sm(.05, .02, np.abs(X - .032)), .0)
    line = np.where(z <= .035, np.minimum(line, .13 - 0 * z + 1.4 * (z + .005)), line)
    side = np.where(z < .012, .118 - 1.1 * np.maximum(0, -.012 - z) + 1.2 * np.maximum(0, z - .0), line)
    side = np.maximum(side, .062)
    return sm(side - .003, side + .006, y + n)


def hair(P, o, D):
    # a shell over the skull, with locks
    x, y, z = P
    X = np.abs(x)
    k = o['hair']
    m = hairmask(P, o)
    if k == 'sides':
        m = m * sm(.15, .135, y)
    ang = np.arctan2(x, z + .02)
    if k == 'tied':
        q = noise((x * 1.0, (y - .1) * .35, z * .35), 260, 3) * .0016 + noise((x, y * .4, z * .4), 90, 5) * .0016
        t = .0095
        part = np.exp(-((x - .008) / .0022) ** 2) * sm(.17, .2, y) * sm(-.03, .02, z)
        d = D - (t + q - .005 * part) * m + .004 * (1 - m)
        bun = ell(P, (.0, .125, -.122), (.030, .030, .026)) + .002 * noise((x, y, z * .4), 180, 6)
        d = uni(d, bun, .012)
        for s, y0 in ((-1, .165), (1, .172)):  # loose strands
            d = np.minimum(d, cap(P, (s * .052, y0, .058), (s * .070, .095, .040), .0017, .0009))
            d = np.minimum(d, cap(P, (s * .070, .095, .040), (s * .064, .055, .036), .0009, .0005))
        return d
    if k == 'mess':
        q = noise((x + .02 * noise(P, 30, 2), y * .55, z * .7), 120, 3) * .008 + noise((x, y * .5, z), 240, 5) * .0035
        t = .006 + .014 * sm(.14, .20, y) + .010 * np.exp(-((x + .02) / .03) ** 2) * sm(.17, .2, y) * sm(.02, .06, z)
    elif k == 'sides':
        q, t = noise((x, y * .5, z), 260, 5) * .0014, .005
    else:
        q = noise((x, y * .6, z * .8), 200, 3) * .0026 + noise((x, y * .5, z), 420, 5) * .001
        t = .0045 + .0095 * sm(.15, .2, y)
    return D - (t + q) * m + .005 * (1 - m)


def beard(P, o, D):
    x, y, z = P
    X = np.abs(x)
    if o['beard'] == 'full':
        m = beardmask(P, o)
        t = .004 + .007 * sm(.05, .03, X) + .014 * sm(.03, .0, y) * sm(.02, .06, z) + noise((x, y * .35, z * .7), 170, 3) * .0035 + noise((x, y * .4, z), 400, 5) * .0012
        return D - t * m + .004 * (1 - m)
    # a moustache that covers the upper lip and hangs at the corners
    my = .0575 - .35 * np.maximum(0, X - .012) - 6 * np.maximum(0, X - .020) ** 2 * 6
    m = np.exp(-((y - my) / .0072) ** 4) * sm(.036, .029, X) * sm(.06, .07, z)
    return D - (.0085 + noise((x * 1, y * .3, z), 420, 3) * .0022) * m + .003 * (1 - m)


def make(name, h=.0016):
    o = {**BASE, **WHO[name]}
    P, lo, h = grid((-.105, -.105, -.15), (.105, .275, .145), h)
    q = (P[0], P[1] / o['long'], P[2])
    D = skull(q, o).astype(np.float32)
    v, f = mesh(D, lo, h)
    u = v.copy()
    u[:, 1] /= o['long']
    out = [('skin', v, f, paint(u, o))]
    for s in (-1, 1):  # eyeballs, looking at the camera
        t, a = np.meshgrid(np.linspace(0, np.pi, 24), np.linspace(0, 2 * np.pi, 33), indexing='ij')
        p = np.stack([np.sin(t) * np.cos(a), np.sin(t) * np.sin(a), np.cos(t)], -1).reshape(-1, 3)
        i = np.arange(23 * 33).reshape(23, 33)[:, :-1].ravel()
        fc = np.concatenate([np.stack([i, i + 33, i + 34], 1), np.stack([i, i + 34, i + 1], 1)])
        r = np.hypot(p[:, 0], p[:, 1])
        c = np.where(p[:, 2] < 0, .5, np.where(r < .24, .01, np.where(r < .54, .05 if o['skin'] < .43 else .10, .40)))
        c = np.where((p[:, 2] > 0) & (np.abs(r - .54) < .04), .03, c)
        out.append(('eye', p * .0122 + [s * .0315, .1125 * o['long'], .0755], fc, c))
    if o['hair'] and o['hair'] != 'buzz':
        H = hair(q, o, skull(q, o, True)).astype(np.float32)
        v, f = mesh(H, lo, h)
        c = o['hd'] * (1 + .35 * noise((v[:, 0], v[:, 1] * .4, v[:, 2] * .6), 300, 8))
        out.append(('hair', v, f, np.clip(c, .01, .8)))
    if o['beard']:
        H = beard(q, o, skull(q, o, True)).astype(np.float32)
        v, f = mesh(H, lo, h)
        c = o['bd'] * (1 + .4 * noise((v[:, 0], v[:, 1] * .4, v[:, 2]), 350, 8))
        out.append(('hair', v, f, np.clip(c, .01, .8)))
    return o, out, (P, lo, h, D)


def hat(name, o, K):
    # knitted caps and field caps follow the head they sit on
    P, lo, h, D = K
    x, y, z = P
    if o.get('hat') == 'knit':
        edge = .150 - .12 * np.maximum(0, -z) + .02 * np.maximum(0, z)
        rib = .0010 * np.sin(np.arctan2(x, z + .01) * 78)
        S = ell(P, (0, .158, -.013), (.0965 * o['w'], .100, .117)) + rib + .0022 * noise(P, 40, 5)
        roll = np.abs(y - edge - .018) - .018
        d = np.maximum(S, edge - y)
        r = np.maximum(np.maximum(S - .006, roll), -(S + .006))
        return uni(np.maximum(d, -(S + .008)), r, .004)
    if o.get('hat') == 'cap':
        S = ell(P, (0, .150, -.012), (.0905, .125, .112)) + .0015 * noise(P, 50, 5)
        top = y - .236 - .10 * (z + .0) - .004 * noise(P, 30, 6)
        d = -uni(-S, -top, .012)
        d = np.maximum(np.maximum(d, .148 - y), -(-uni(-S, -top, .012) + .005))
        Y = y - (.150 - 2.6 * x ** 2 - .42 * np.maximum(0, z - .08))
        brim = np.maximum(np.abs(Y) - .0018, ell((x, z, y * 0), (0, .080, 0), (.074, .078, 1)))
        return np.minimum(d, np.maximum(brim, .062 - z))
    return None
