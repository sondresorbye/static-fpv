# The photograph itself: people from export.mjs, heads from heads.py, a trench and low sun. python render.py NINE.json OUT.png WIDTH SAMPLES
import sys, os, json, bpy, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import heads
from heads import noise, ell, uni, sub, cap, grid, mesh
from scene import reset, obj, cycles, mats

J = json.load(open(sys.argv[1]))
W, SPP = int(sys.argv[3]), int(sys.argv[4])
rng = np.random.default_rng(9)
reset()
I = np.array(J['index']).reshape(-1, 3)
MAT, BONE, OPT, SH = (np.array(J[k]) for k in ('mat', 'bone', 'opt', 'sh'))
REST = np.array(J['rest']).reshape(-1, 3)
CLOTH, VEST, SKIN, TAPE, DARK, BOOT, HELM, GLOVE, GAIT, LENS, SOLE, PACK, STRAP, EYE = 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15
HEA, GUN = 4, 23
# how they are dressed. cloth, vest: brightness. pack: 1 a rucksack, 2 a flat one
WEAR = {
    'ask': dict(cloth=.13, vest=.09, novest=1, coat=.62, gloves=.05), 'myr': dict(cloth=.13, vest=.10, wide=1.13, bare=1, rolled=1), 'rim': dict(cloth=.21, vest=.12, bare=1), 'tinde': dict(cloth=.14, vest=.10, bare=1),
    'lo': dict(cloth=.19, vest=.13, bare=1), 'eik': dict(cloth=.18, vest=.115, bare=1), 'siv': dict(cloth=.165, vest=.1, novest=1, bare=1), 'vik': dict(cloth=.10, vest=.1, novest=1, bare=1), 'berg': dict(cloth=.075, vest=.1, novest=1, coat=.55, bare=1, open=1), 'teague': dict(cloth=.2, vest=.1),
}


def split(V, F, X):
    # every triangle becomes four
    n = len(V)
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
    u, i = np.unique(e, axis=0, return_inverse=True)
    i = i.reshape(3, -1) + n
    a, b, c = F.T
    G = np.concatenate([np.stack(t, 1) for t in ((a, i[0], i[2]), (b, i[1], i[0]), (c, i[2], i[1]), (i[0], i[1], i[2]))])
    return np.concatenate([V, (V[u[:, 0]] + V[u[:, 1]]) / 2]), G, [np.concatenate([x, (x[u[:, 0]] + x[u[:, 1]]) / 2]) for x in X]


def normals(V, F):
    n = np.zeros_like(V)
    c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def weld(V, F, X):
    k = np.round(V * 4000).astype(np.int64)
    _, a, b = np.unique(k, axis=0, return_index=True, return_inverse=True)
    F = b.ravel()[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0])]
    return V[a], F, [x[a] for x in X]


ARM = (5, 6, 7, 9, 10, 11)
LEG = (13, 14, 15, 18, 19, 20)


def part(name, V, tri, val, kind, amp, seed, times=2, look=None):
    if not tri.any(): return
    F = I[tri]
    used, inv = np.unique(F, return_inverse=True)
    v, f, X = weld(V[used], inv.reshape(-1, 3), [REST[used], SH[used][:, None]])
    for _ in range(times): v, f, X = split(v, f, X)
    R, sh = X[0], X[1][:, 0]
    if times and amp:
        N = normals(v, f)
        P = R.T
        # folds run across the limb, and are deepest where it bends
        h = noise((P[0] * 1, P[1] * 2.3 + .8 * P[0], P[2]), 13, seed) * .6 + (1 - np.abs(noise((P[0], P[1] * 2.0 - 1.1 * np.abs(P[0]), P[2]), 24, seed + 1)) * 2) * .55 + noise(P, 60, seed + 2) * .18
        if kind == 'cloth' and amp > .01:
            X, y = np.abs(P[0]), P[1]
            arm = heads.sm(.150, .165, X) * (y > .84)
            leg = (y < .93) * 1.
            h = h - .95 * arm * heads.sm(1.46, 1.34, y) - .35 * leg
            # sharp creases that fan out from the inside of elbow and knee, and over the belt
            s = np.sign(P[0])
            for yj, w, q, on in ((1.11, .10, 1.5, arm), (.50, .11, 1.1, leg), (.90, .07, .9, leg), (.20, .07, 1.0, leg), (1.09, .05, .6, 1 - arm)):
                e = np.exp(-((y - yj) / w) ** 2) * on
                t = (y - yj) * (1 + 7 * np.maximum(0, P[2] + .03)) * 1.0 + .25 * (X - .15) * q + .018 * noise(P, 16, seed + int(yj * 50))
                r = 1 - np.abs(np.sin(t * 74 + 1.6 * noise(P, 9, seed + 8))) ** .7
                h = h - e * r * 1.15 + e * .35
            h = h - 1.1 * np.exp(-((y - 1.035) / .022) ** 2) * (1 - arm) + .5 * np.exp(-((y - 1.085) / .025) ** 2) * (1 - arm)
        v = v + N * (h * amp)[:, None]
    c = val * (.62 + .42 * np.clip(sh, .3, 1.2)) * (1 + .16 * noise(R.T, 9, seed) + .10 * noise(R.T, 45, seed + 3))
    mud = np.clip(.75 - R[:, 1] + .35 * noise(R.T, 11, seed + 5), 0, 1) if name != 'x' else 0
    c = c * (1 - .55 * mud) + .19 * .55 * mud
    if look: v, c = look(R, v, c)
    obj(name, v, f, c, kind)


def xf(id, bone):
    return np.array(J['men'][id]['bones'][bone]).reshape(4, 4).T


def put(M, v):
    v = np.asarray(v, float)
    return v @ M[:3, :3].T + M[:3, 3]


def frame(a, b, up=(0, 1, 0)):
    # local z from a to b, y as near up as it gets
    a, b = np.array(a, float), np.array(b, float)
    z = (b - a) / np.linalg.norm(b - a)
    x = np.cross(up, z)
    x /= np.linalg.norm(x)
    M = np.eye(4)
    M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = x, np.cross(z, x), z, a
    return M


def box(M, c, s, val, kind='dull', bev=.006, name='box'):
    # with worn edges
    n = 6
    d = np.linspace(-1, 1, n + 1)
    v, f = [], []
    for ax in range(3):
        for sg in (-1, 1):
            u, w = np.meshgrid(d, d, indexing='ij')
            p = np.zeros((n + 1, n + 1, 3))
            p[..., ax] = sg
            p[..., (ax + 1) % 3], p[..., (ax + 2) % 3] = u, w
            i = np.arange((n + 1) ** 2).reshape(n + 1, n + 1)
            q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4) + sum(len(a) for a in v)
            f.append(q if sg > 0 else q[:, ::-1])
            v.append(p.reshape(-1, 3))
    v = np.concatenate(v)
    h = np.array(s) / 2
    b = min(bev, h.min() * .8)
    q = v * h
    inner = np.clip(q, -(h - b), h - b)
    e = q - inner
    L = np.linalg.norm(e, axis=1, keepdims=True)
    q = inner + np.where(L > 1e-9, e / np.maximum(L, 1e-9) * np.minimum(L, b), 0)
    return obj(name, put(M, q + np.array(c)), np.concatenate(f), val, kind, smooth=False)


def tube(pts, r, val, kind='dull', n=10, name='tube', closed=True):
    P = np.array(pts, float)
    r = np.broadcast_to(np.asarray(r, float), (len(P),))
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    u = np.cross(t[0], (0.31, .9, .2))
    V = []
    for p, d, q in zip(P, t, r):
        u = u - d * (u @ d)
        u /= np.linalg.norm(u)
        w = np.cross(d, u)
        a = np.linspace(0, 2 * np.pi, n, endpoint=False)[:, None]
        V.append(p + q * (np.cos(a) * u + np.sin(a) * w))
    m = len(P)
    V = np.concatenate(V + [P[:1], P[-1:]])
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)]
    F += [(m * n, (j + 1) % n, j) for j in range(n)] + [(m * n + 1, (m - 1) * n + j, (m - 1) * n + (j + 1) % n) for j in range(n)]
    v = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
    me = bpy.data.meshes.new(name)
    me.from_pydata(v.tolist(), [], F)
    a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.tile([val, val, val, 1], len(v)).astype(np.float32))
    from scene import matte
    me.materials.append(matte(kind))
    me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def curve(pts, n=24):
    # smooth through the points
    P = np.array(pts, float)
    P = np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]])
    o = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, n, endpoint=i == len(P) - 3):
            a, b, c, d = P[i - 1:i + 3]
            o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(o)


def sdf(f, lo, hi, h, val, kind, M=None, name='sdf'):
    P, l, h = grid(lo, hi, h)
    v, t = mesh(f(P).astype(np.float32), l, h)
    c = val(v) if callable(val) else val
    return obj(name, put(M, v) if M is not None else v, t, c, kind)


def shade(v, o, kind):
    # what a helmet, a cap or a brow keeps from the light, more than the low sun would
    top = {'helmet': .128, 'cap': .108, 'knit': .142}.get(o.get('hat'), .165)
    return .30 + .70 * heads.sm(top + .012, top - .022, v[:, 1] / o['long']) if kind != 'hair' else 1


# ---- the people ----
hidden = []
for k, id in enumerate(J['men']):
    w = WEAR[id]
    V = np.array(J['men'][id]['p']).reshape(-1, 3)
    if w.get('wide'):  # broad: further from his own middle, the legs less
        m = xf(id, 0)
        c = put(m, [[0, 1, 0]])[0]
        s = 1 + (w['wide'] - 1) * np.clip((REST[:, 1] - .5) / .4, .2, 1)
        for a in (0, 2): V[:, a] = c[a] + (V[:, a] - c[a]) * s
    t = lambda m: m[I].all(1)
    off = (OPT > 0) & ~((OPT.astype(int) & w.get('opt', 0)) > 0)
    head = BONE == HEA
    body = t(~off & ~head & (BONE != GUN))
    T3 = MAT[I].max(1), MAT[I].min(1)
    is_ = lambda *m: np.isin(MAT[I], m).all(1)
    chest = np.isin(BONE, (1, 2))[I].all(1)
    before = set(bpy.data.objects)
    fore = t(np.isin(BONE, (6, 7, 10, 11)) & (REST[:, 1] < 1.115)) if w.get('rolled') else t(REST[:, 1] < -9)
    look = None
    if w.get('open'):  # a coat that hangs open over a pale shirt
        mm = xf(id, 2)

        def look(R, v, c):
            gap = .030 + .055 * np.clip((R[:, 1] - 1.02) / .45, 0, 1) + .006 * noise(R.T, 9, 3)
            on = (R[:, 2] > .02) & (np.abs(R[:, 0]) < .13) & (R[:, 1] > .99)
            i = heads.sm(gap + .006, gap - .004, np.abs(R[:, 0])) * on
            edge = np.exp(-((np.abs(R[:, 0]) - gap - .016) / .013) ** 2) * on
            v = v + mm[:3, 2] * (-.018 * i + .011 * edge)[:, None]
            return v, c * (1 - i) + i * .15 * (1 + .25 * noise(R.T * 1., 45, 5)) - .02 * np.exp(-((np.abs(R[:, 0]) - gap) / .004) ** 2) * on
    part(id + 'cloth', V, body & is_(CLOTH, TAPE) & ~fore, w['cloth'], 'cloth', .0125, 20 + k * 7, look=look)
    if fore.any():
        A2 = V.copy()
        for b in (6, 7, 10, 11):  # the arm itself is thinner than the sleeve was
            i = (BONE == b) & (REST[:, 1] < 1.115)
            x = .2 * np.sign(REST[i, 0]).mean()
            A2[i] += (put(xf(id, b), np.stack([np.full(i.sum(), x), REST[i, 1], np.full(i.sum(), -.005)], 1)) - V[i]) * .2
        part(id + 'fore', A2, body & is_(CLOTH, TAPE) & fore, .21 * heads.WHO[id]['skin'] / .4, 'skin', .0015, 5)
        for b, sx in ((5, 1), (9, -1)):
            a = np.linspace(0, 2 * np.pi, 40)
            for q, r in ((0, .013), (.017, .015), (.034, .012)):
                tube(put(xf(id, b), np.stack([sx * .2 + .046 * np.cos(a), 1.118 + q + .006 * np.sin(a * 2 + q * 90), -.008 + .048 * np.sin(a)], 1)), r + .002 * np.sin(a * 5 + q * 200), w['cloth'] * .95, 'cloth')
    if not w.get('novest'):
        part(id + 'vest', V, body & is_(VEST), w['vest'], 'coarse', .0045, 21 + k * 7)
        part(id + 'dark', V, body & is_(DARK), .035, 'dull', 0, 3, 0)
    part(id + 'strap', V, body & is_(STRAP) & ~t(REST[:, 1] < .7), .06, 'coarse', .001, 22 + k)
    part(id + 'boot', V, body & is_(BOOT, SOLE), .055, 'leather', .002, 23 + k, 1)
    g = .21 * heads.WHO.get(id, {}).get('skin', .4) / .4 if w.get('bare') else w.get('gloves', .06)
    part(id + 'hand', V, body & is_(GLOVE), g, 'skin' if w.get('bare') else 'leather', .0008, 24 + k, 1)
    # the collar: wider and softer than in the game, so that the neck comes out of something
    C = V.copy()
    ax = put(xf(id, 3), [[0, 1.52, -.01]])[0]
    r = (np.abs(REST[:, 1] - 1.52) < .09) & (BONE == 3)
    C[r] = ax + (C[r] - ax) * [1.12, 1.25, 1.12] + [0, .012, 0]
    part(id + 'collar', C, body & is_(GAIT), w['cloth'] * (.6 if id in ('ask', 'myr', 'berg') else 1.05), 'cloth', .004, 25 + k)
    if id == 'teague':
        part('teaguehead', V, t(~off & head), .1, 'cloth', 0, 1, 0)
        hidden += [o for o in bpy.data.objects if o not in before]
        continue
    # head
    o, L, K = heads.make(id, .0014 if W > 1200 else .002)
    M = xf(id, HEA) @ np.array([[1.05, 0, 0, 0], [0, 1.05, 0, 1.532], [0, 0, 1.05, 0], [0, 0, 0, 1.]])
    for kind, v, f, c in L: obj(id + kind, put(M, v), f, c * (1 if kind == 'hair' else .66) * shade(v, o, kind), kind)
    H = heads.hat(id, o, K)
    if H is not None:
        v, f = mesh(H.astype(np.float32), K[1], K[2])
        val = {'ask': .055, 'berg': .13}[id]
        obj(id + 'hat', put(M, v), f, val * (1 + .2 * noise(v.T, 40, 3)), 'cloth' if id == 'berg' else 'coarse')
    helm = t(~off & head) & is_(HELM, TAPE, DARK, STRAP, PACK)
    ear = t((np.abs(REST[:, 0]) > .06) & (REST[:, 1] < 1.70) & (MAT == DARK))
    chinstrap = t((MAT == STRAP) & (REST[:, 1] < 1.70) & (REST[:, 2] > .02))
    if o.get('hat') == 'helmet' or id == 'eik':
        s = {'lo': 1.12, 'tinde': 1.06, 'eik': 1.05}[id]
        q = (REST - [0, 1.70, 0]) * s + [0, 1.70 + {'lo': -.006, 'tinde': .012, 'eik': 0}[id], .004]
        if id == 'eik':  # under his arm
            h = put(xf(id, 12), [[-.2, .82, 0]])[0]
            a = math.radians(-70)
            Rz = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
            q = (q - [0, 1.72, 0]) @ Rz.T + h + [.045, .06, -.05]
        else: q = put(xf(id, HEA), q)
        part(id + 'helm', q, helm & is_(HELM, TAPE), .12, 'cloth', .0012, 40 + k, 1)
        part(id + 'helm2', q, helm & is_(DARK, STRAP, PACK) & ~ear & ~chinstrap, .04, 'dull', 0, 1, 0)
        if id == 'lo':  # the strap hangs loose
            for sx in (-1, 1): tube(put(xf(id, HEA), curve([[sx * .083, 1.70, .02], [sx * .080, 1.62, .035], [sx * .066, 1.55, .055], [sx * .05, 1.50, .075]])), .0035, .04)
        if id == 'tinde':
            for sx in (-1, 1): tube(put(xf(id, HEA), curve([[sx * .085, 1.70, .02], [sx * .078, 1.62, .03], [sx * .055, 1.562, .06], [0, 1.545, .088]])), .0035, .04)
    if o.get('glasses'):
        for sx in (-1, 1):
            a = np.linspace(0, 2 * np.pi, 33)
            tube(put(M, np.stack([sx * .0325 + .0215 * np.cos(a), .111 + .0175 * np.sin(a), .1015 - .05 * np.abs(.0215 * np.cos(a)) * 1 - .02 * 0 * a], 1)), .0013, .03, 'metal')
            tube(put(M, [[sx * .054, .114, .098], [sx * .073, .112, .05], [sx * .080, .108, -.012]]), .0013, .03, 'metal')
        tube(put(M, [[-.011, .114, .102], [0, .116, .105], [.011, .114, .102]]), .0013, .03, 'metal')
    if id == 'vik':  # the headphones of a radio man, one ear free
        a = np.linspace(-.15, np.pi + .15, 40)
        tube(put(M, np.stack([.090 * np.cos(a), .105 + .127 * np.sin(a), 0 * a - .006], 1)), .0055, .05)
        for sx in (-1, 1): tube(put(M, [[sx * .078, .1, -.006], [sx * .092, .1, -.006], [sx * .108, .1, -.006], [sx * .112, .1, -.006]]), [.032, .036, .034, .024], .035, n=20)
    if id == 'siv':  # a braid over the shoulder
        c = curve([[.03, .1, -.10], [.075, .03, -.07], [.088, -.05, .0], [.085, -.12, .075], [.075, -.20, .105]], 14)
        tube(put(M, c), .0135 + .0045 * np.abs(np.sin(np.arange(len(c)) * .62)), .09, 'hair', 12)
    if w.get('coat'):  # the skirt of a long coat
        m = xf(id, 0)
        n, y0, y1 = 96, 1.04, w['coat']
        a, y = np.meshgrid(np.linspace(-np.pi + (.42 if w.get('open') else .10), np.pi - (.34 if w.get('open') else .04), n), np.linspace(y0, y1, 40), indexing='ij')
        s = (y0 - y) / (y0 - y1)
        fold = .018 * s * np.sin(a * 9 + 2 * np.sin(a * 2)) + .010 * noise((np.cos(a), y * .6, np.sin(a)), 5, k)
        a2 = a + np.pi
        r = 1 + .28 * s
        v = np.stack([(.185 * r + fold) * np.sin(a), y, (.140 * r + fold) * np.cos(a) + .02 * s], -1)
        # opens in front
        v[..., 2] *= 1
        i = np.arange(n * 40).reshape(n, 40)
        f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        ca = w['cloth'] * (1 + .15 * noise(v.reshape(-1, 3).T, 12, k))
        obj(id + 'coat', put(m, v.reshape(-1, 3)), f, ca * (1 - .3 * np.clip(s.ravel() - .5, 0, 1)), 'cloth')
        # belt, when it is buttoned
        a = np.linspace(0, 2 * np.pi, 60)
        for dy in (-.012, 0, .012) if not w.get('open') else (): tube(put(m, np.stack([.188 * np.sin(a), 0 * a + 1.03 + dy, .146 * np.cos(a)], 1)), .009, .05, 'leather')
        for yy in (1.12, 1.22, 1.32) if not w.get('open') else (): tube(put(xf(id, 2), [[.012, yy, .128], [.012, yy, .138]]), .009, .03, 'metal')

# Linden's scarf: twice round, and one end down the front
m = xf('ask', 3)
a = np.linspace(0, 4 * np.pi, 120)
tube(put(m, np.stack([(.078 + .008 * np.sin(a * .5)) * np.sin(a), 1.500 + .020 * a / 6.3 + .012 * np.sin(a + 1), (.080 + .006 * np.cos(a * 1.5)) * np.cos(a) - .012], 1)), .023 + .004 * np.sin(a * 7) + .002 * np.sin(a * 17), .17, 'coarse', 14)
for dx, L in ((.03, .27), (.052, .20)): tube(put(m, curve([[dx - .01, 1.50, .085], [dx, 1.45, .125], [dx + .012, 1.40, .142], [dx + .016, 1.50 - L, .150]], 10)), .019 + .003 * np.sin(np.arange(30)), .16, 'coarse', 12)

palm = lambda id, i: put(xf(id, 12 if i else 8), [[(-.2 if i else .2) * .86, .775, 0]])[0]


def rifle(M, long=False, wrap=True):
    # along z, muzzle forward, origin at the grip
    d, w = .03, .10
    box(M, (0, .03, .06), (.042, .066, .26), d, 'metal')
    box(M, (0, -.045, -.012), (.03, .1, .044), d)
    box(M, (0, -.075, .12), (.026, .15 if not long else .08, .06), d, 'metal')
    box(M, (0, .012, -.20), (.038, .085 if not long else .11, .27), w if long else d, 'wood' if long else 'dull', .012)
    L = .62 if long else .42
    tube(put(M, [[0, .035, .18], [0, .035, .2], [0, .035, .42 if long else .38], [0, .035, .43 if long else .39]]), [.02, .026, .024, .018], w if long else d, 'dull', 12)
    tube(put(M, [[0, .04, .3], [0, .04, L + .2], [0, .04, L + .205], [0, .04, L + .28]]), [.0095, .0095, .016, .015], .025, 'metal')
    if long:
        tube(put(M, [[0, .098, -.05], [0, .098, .0], [0, .098, .02], [0, .098, .19], [0, .098, .22], [0, .098, .29]]), [.021, .021, .015, .015, .024, .025], .03, 'metal', 14)
        for z in (.02, .17): box(M, (0, .078, z), (.018, .03, .02), .03, 'metal')
        c = np.stack([.028 * np.cos(np.arange(120) * .55), .037 + .028 * np.sin(np.arange(120) * .55), .22 + np.arange(120) * .0021], 1)
        tube(put(M, c), .006, .2, 'coarse', 6)  # strips of cloth round the barrel
    else:
        tube(put(M, [[0, .095, .02], [0, .095, .1]]), .019, .03, 'metal')
        box(M, (0, .08, .36), (.008, .05, .012), .03)


def strap(id, bone, pts, r=.0035, wd=5, val=.05):
    c = curve(pts, 12)
    for d in np.linspace(-1, 1, wd): tube(put(xf(id, bone), c + np.array([d * .010, d * .008, 0])), r + .002, val, 'coarse', 6)


# Linden: the long rifle beside him, and the scope is wrapped too
h = palm('ask', 1)
rifle(frame([h[0] - .03, .37, h[2] + .03], [h[0] + .012, 1.6, h[2] - .012], (0, 0, 1)), True)
# Duggan: the machine gun over his knees
a, b = palm('myr', 1), palm('myr', 0)
M = frame(a + [-.06, .015, .03], b + [.04, .06, .06])
box(M, (0, .02, .08), (.075, .11, .44), .035, 'metal', .008)
box(M, (0, .085, .06), (.085, .02, .3), .045, 'metal')
box(M, (0, -.0, -.26), (.05, .11, .26), .09, 'wood', .018)
box(M, (0, -.085, -.05), (.03, .1, .045), .03)
tube(put(M, [[0, .03, .3], [0, .03, .32], [0, .03, .70], [0, .03, .72]]), [.02, .031, .031, .02], .04, 'metal', 16)
tube(put(M, [[0, .03, .70], [0, .03, .92], [0, .03, .925], [0, .03, .99]]), [.013, .013, .021, .024], .03, 'metal')
for sx in (-1, 1): tube(put(M, [[sx * .02, .0, .66], [sx * .035, -.035, .42], [sx * .035, -.04, .38]]), .008, .035, 'metal')
tube(put(M, [[0, .12, .12], [0, .15, .16], [0, .15, .26], [0, .12, .3]]), .009, .04)
c = curve(put(M, [[.04, .06, .12], [.10, .05, .13], [.13, -.04, .15], [.12, -.18, .17], [.10, -.30, .2]]), 9)
for i, p in enumerate(c):  # the belt of rounds
    q = c[min(i + 1, len(c) - 1)] - c[max(i - 1, 0)]
    e = M[:3, 2]
    tube([p - e * .03, p + e * .012, p + e * .034], [.0062, .0062, .002], .42, 'metal', 8)
# Rafferty and Pike: rifles on their backs
for id in ('rim', 'tinde'):
    m = xf(id, 2)
    s = -1
    a, b = put(m, [[.12, .98, -.17]])[0], put(m, [[-.19, 1.72, -.15]])[0]
    rifle(frame(a, b, (0, 0, -1)))
strap('rim', 2, [[-.13, 1.50, -.03], [-.10, 1.44, .10], [0, 1.30, .185], [.10, 1.17, .185], [.19, 1.08, .06]])
# a pack of cards in his hand
h = palm('rim', 1)
M = frame(h + [.0, -.01, .02], h + [.25, .6, .35], (0, 0, 1))
for i in range(5): box(M @ np.array([[math.cos(i * .13 - .3), -math.sin(i * .13 - .3), 0, 0], [math.sin(i * .13 - .3), math.cos(i * .13 - .3), 0, 0], [0, 0, 1, 0], [0, 0, 0, 1.]]) if False else M @ np.array([[math.cos(i * .16 - .3), 0, math.sin(i * .16 - .3), 0], [0, 1, 0, .0012 * i], [-math.sin(i * .16 - .3), 0, math.cos(i * .16 - .3), 0], [0, 0, 0, 1.]]), (0, .02, .07), (.057, .0009, .088), .33, 'dull', .0003)
# Tully: a rifle in its sling across the back
m = xf('eik', 2)
strap('eik', 2, [[.13, 1.50, -.03], [.10, 1.44, .10], [0, 1.28, .185], [-.12, 1.12, .175], [-.19, 1.04, .04]])
# Sabine: the bag
h = palm('siv', 0)
c = put(xf('siv', 0), [[.20, .90, .10]])[0]
A = math.radians(-28)
M = np.eye(4)
M[:3, :3] = np.array([[math.cos(A), 0, -math.sin(A)], [0, 1, 0], [math.sin(A), 0, math.cos(A)]])
M[:3, 3] = c


def bag(P):
    x, y, z = P
    q = [np.abs(x) - .13, np.abs(y) - .10, np.abs(z) - .045]
    d = np.sqrt(sum(np.maximum(a, 0) ** 2 for a in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - .028
    flap = np.maximum(d - .008, np.maximum(-.015 + .03 * np.cos(x * 9) * 0 - y, -z - .04))
    return uni(d, flap, .003) + .006 * noise(P, 14, 5) + .003 * noise(P, 40, 6)


sdf(bag, (-.19, -.16, -.12), (.19, .17, .12), .005, .055, 'coarse', M)
for dx in (-.06, .06): box(M, (dx, -.03, .087), (.022, .09, .006), .2, 'leather'), box(M, (dx, -.055, .092), (.03, .02, .006), .4, 'metal')
strap('siv', 2, [[-.13, 1.49, -.04], [-.10, 1.44, .09], [-.02, 1.32, .150], [.08, 1.17, .150], [.17, 1.03, .13]], wd=6, val=.05)
# Joss: a box to sit on, and Bram's food tin
at = lambda id: np.array([xf(id, 0)[0, 3], 0, xf(id, 0)[2, 3]])


def crate(c, s, yaw, val=.16, bands=True):
    M = np.eye(4)
    a = math.radians(yaw)
    M[:3, :3] = [[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]
    M[:3, 3] = c
    n = max(2, round(s[1] / .11))
    for i in range(n):
        for z in (-1, 1): box(M, (0, (i + .5) * s[1] / n, z * s[2] / 2), (s[0], s[1] / n - .006, .02), val * rng.uniform(.75, 1.2), 'wood', .003)
        for x in (-1, 1): box(M, (x * s[0] / 2, (i + .5) * s[1] / n, 0), (.02, s[1] / n - .006, s[2]), val * rng.uniform(.75, 1.2), 'wood', .003)
    box(M, (0, s[1], 0), (s[0] + .03, .022, s[2] + .03), val * 1.1, 'wood')
    for x in (-.36, .36): box(M, (x * s[0], s[1] / 2, s[2] / 2 + .014), (.05, s[1], .014), val * .8, 'wood')
    tube(put(M, curve([[-.1, s[1] * .62, s[2] / 2 + .012], [-.06, s[1] * .5, s[2] / 2 + .03], [.06, s[1] * .5, s[2] / 2 + .03], [.1, s[1] * .62, s[2] / 2 + .012]])), .008, .3, 'coarse')


def seat(id, dy=0):
    c = put(xf(id, 0), [[0, .86, -.03]])[0]
    return np.array([c[0], 0, c[2]]), c[1] + dy


c, y = seat('lo')
crate(c + [0, 0, 0], (.56, y, .34), 3)
c, y = seat('myr')
crate(c + [0, 0, -.02], (.66, y, .36), 14, .12)
a, b = palm('lo', 1), palm('lo', 0)
c = (a + b) / 2
sdf(lambda P: np.maximum(np.sqrt((np.sqrt((P[0] / 1.25) ** 2 + P[2] ** 2) - .042) ** 2 * (np.sqrt((P[0] / 1.25) ** 2 + P[2] ** 2) > .042) + np.maximum(np.abs(P[1]) - .035, 0) ** 2) - .006, -9), (-.08, -.06, -.07), (.08, .06, .07), .0025, .55, 'metal', frame(c + [0, .005, .01], c + [0, .01, 1]))
tube(c + np.array([[-.062, .03, .01], [-.05, .075, .01], [0, .09, .01], [.05, .075, .01], [.062, .03, .01]]), .0025, .4, 'metal')
# Vance: the set beside him, the whip of the antenna, and the handset
r0 = np.array([AT_X := 1.86, 0, 1.12])
M = np.eye(4)
a = math.radians(-20)
M[:3, :3] = [[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]
M[:3, 3] = r0
box(M, (0, .19, 0), (.34, .36, .15), .075, 'dull', .014)
box(M, (0, .19, .078), (.31, .33, .012), .11, 'metal', .004)
for i, (x, y, r) in enumerate([(-.10, .28, .026), (.02, .29, .018), (.10, .28, .022), (-.09, .16, .016), (-.03, .16, .016), (.03, .16, .016), (.10, .15, .03)]):
    tube(put(M, [[x, y, .08], [x, y, .10], [x, y, .104]]), [r, r, r * .8], .03, 'dull', 16)
box(M, (-.03, .075, .086), (.2, .05, .006), .2, 'metal')
for x in (-.12, .12): tube(put(M, [[x, .37, 0], [x, .40, 0], [x * .8, .415, 0]]), .008, .05)
tube(put(M, [[-.12, .415, 0], [0, .42, 0], [.12, .415, 0]]), .011, .05, 'leather')
tube(put(M, curve([[.13, .37, -.04], [.14, .9, -.05], [.17, 1.5, -.09], [.23, 2.0, -.16]])), np.linspace(.0055, .0022, 72 + 0)[:len(curve([[0, 0, 0], [1, 1, 1], [2, 2, 2], [3, 3, 3]]))], .05, 'metal', 8)
h = palm('vik', 1)
q = np.array([[-.01, -.09, .015], [0, -.075, .02], [.004, 0, .005], [0, .075, .02], [-.01, .09, .015]])
tube(h + curve(q, 8), .017, .035, 'dull', 12)
for e in (0, -1): tube([h + q[e], h + q[e] + [0, 0, .03]], .024, .035, 'dull', 14)
t = np.linspace(0, 1, 400)
cc = curve([h + q[0], h + [.04, -.22, .10], h + [.25, -.42, .15], put(M, [[-.13, .30, .10]])[0]], 134)[:400]
tt = np.gradient(cc, axis=0)
tt /= np.linalg.norm(tt, axis=1, keepdims=True)
u = np.cross(tt, [0, 0, 1.])
u /= np.linalg.norm(u, axis=1, keepdims=True)
vv = np.cross(tt, u)
ph = np.arange(len(cc)) * .9
tube(cc + .009 * (np.cos(ph)[:, None] * u + np.sin(ph)[:, None] * vv), .0028, .03, 'dull', 6)


# ---- the ground, and the trench dug for thirty ----
def height(x, z):
    y = .035 * noise((x, x * 0, z), .9, 60) + .022 * noise((x, x * 0, z), 3.1, 61) + .012 * noise((x, x * 0, z), 9, 62)
    b = np.exp(-(((z + 2.35 + .25 * np.sin(x * .7)) / .62) ** 2) ** 1.5)  # the bank in front of the trench
    gap = heads.sm(.55, .95, np.abs(x - 2.45))  # where they come out
    return y * np.clip(1.2 - .0 * z, .2, 1.4) + b * (.62 + .10 * noise((x, x * 0, z), 2.2, 63)) * gap - .25 * (1 - gap) * heads.sm(-1.3, -2.4, z)


def ground(x0, x1, z0, z1, d, name):
    x, z = np.meshgrid(np.arange(x0, x1, d), np.arange(z0, z1, d), indexing='ij')
    y = height(x, z)
    fine = 0
    if d < .03:
        n1 = noise((x, x * 0 + .5, z), 26, 64)
        fine = .007 * n1 + .004 * noise((x, x * 0, z), 60, 65) + .010 * np.maximum(0, noise((x, x * 0, z), 14, 66) - .35)
        # boot prints
        for _ in range(230):
            fx, fz, a = rng.uniform(-3.4, 3.4), rng.uniform(.2, 5), rng.uniform(-3.1, 3.1)
            if x0 < fx < x1 and z0 < fz < z1:
                u = (x - fx) * math.cos(a) + (z - fz) * math.sin(a)
                w = -(x - fx) * math.sin(a) + (z - fz) * math.cos(a)
                e = np.exp(-((u / .05) ** 4 + (w / .14) ** 4))
                fine = fine - .016 * e * (1 + .35 * np.sign(np.sin(w * 160))) + .006 * np.exp(-(((np.hypot(u / .07, w / .17) - 1) / .22) ** 2))
    i = np.arange(x.size).reshape(x.shape)
    f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    v = np.stack([x, y + fine, z], -1).reshape(-1, 3)
    c = .17 * (1 + .30 * noise((v[:, 0], v[:, 0] * 0, v[:, 2]), 1.7, 67) + .22 * noise((v[:, 0], v[:, 0] * 0, v[:, 2]), 11, 68)) - .8 * (fine.ravel() < -.01) * .03 if d < .03 else .17 * (1 + .3 * noise((v[:, 0], v[:, 0] * 0, v[:, 2]), 1.7, 67))
    obj(name, v, f, c, 'earth')


ground(-4.4, 4.4, -1.3, 5.2, .012, 'near')
ground(-14, 14, -6, -1.05, .035, 'bank')
for x0, x1 in ((-14, -4.37), (4.37, 14)): ground(x0, x1, -1.2, 5.2, .05, 'side')
# grass that nobody has stepped on
T = []
F = []
for _ in range(9000):
    x, z = rng.uniform(-7, 7), rng.uniform(-3.3, 2.6)
    if abs(x) < 3.1 and z > -1.5 and (z > .6 or rng.random() < .93): continue
    if noise((np.array([x]), np.array([0.]), np.array([z])), 1.1, 70)[0] < -.05: continue
    y = height(np.array([x]), np.array([z]))[0]
    for _ in range(9):
        a, L = rng.uniform(0, 6.3), rng.uniform(.04, .15)
        b = np.array([x + rng.normal(0, .035), y - .01, z + rng.normal(0, .035)])
        l = np.array([math.cos(a), 0, math.sin(a)]) * L * rng.uniform(.2, .9)
        s = np.array([-math.sin(a), 0, math.cos(a)]) * .0028
        k = len(T) * 5
        T.append([b - s, b + s, b + l * .4 + [0, L * .7, 0] + s * .8, b + l * .4 + [0, L * .7, 0] - s * .8, b + l + [0, L * .85, 0]])
        F += [[k, k + 1, k + 2, k + 3], [k + 3, k + 2, k + 4]]
T = np.array(T).reshape(-1, 3)
v = np.stack([T[:, 0], -T[:, 2], T[:, 1]], 1)
me = bpy.data.meshes.new('grass')
me.from_pydata(v.tolist(), [], F)
ca = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
ca.data.foreach_set('color', np.repeat(np.array([[.3, .3, .3, 1]], np.float32) * np.repeat(rng.uniform(.6, 1.25, (len(T) // 5, 1)), 5, 0), 1, 0).ravel().astype(np.float32))
from scene import matte
me.materials.append(matte('cloth'))
bpy.context.scene.collection.objects.link(bpy.data.objects.new('grass', me))


# sandbags: a few shapes, used many times
def sack(seed):
    def f(P):
        x, y, z = P
        k = 1 - .35 * np.clip((np.abs(x) - .16) / .1, 0, 1)
        q = ((np.abs(x) / .255) ** 3.2 + (np.abs(y) / (.078 * k)) ** 2.6 + (np.abs(z) / (.15 * k)) ** 2.8) ** (1 / 2.8) - 1
        return q * .075 + .012 * noise(P, 11, seed) + .004 * noise((P[0], P[1] * 2, P[2]), 32, seed + 1) + .002 * np.abs(noise(P, 70, seed + 2))
    P, l, h = grid((-.3, -.12, -.2), (.3, .12, .2), .008)
    return mesh(f(P).astype(np.float32), l, h)


S = [sack(80 + i * 4) for i in range(5)]
for row in range(3):
    for i in range(34):
        x = -7.6 + i * .455 + (row % 2) * .22 + rng.normal(0, .02)
        if abs(x - 2.45) < .82 - row * .02: continue
        if row == 2 and (rng.random() < .25 or -3.9 < x < -2.9): continue
        z = -1.98 - .25 * math.sin(x * .7) - row * .05 + rng.normal(0, .02)
        v, f = S[rng.integers(5)]
        a, b, c = rng.normal(0, .07), rng.normal(0, .05), rng.normal(0, .05)
        R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]) @ np.array([[math.cos(b), -math.sin(b), 0], [math.sin(b), math.cos(b), 0], [0, 0, 1]])
        y = .47 + row * .138
        q = v * rng.uniform(.93, 1.05, 3) @ R.T + [x, y, z]
        obj('sack', q, f, rng.uniform(.17, .29) * (1 + .2 * noise(q.T, 8, 7)), 'coarse')
for i, x in enumerate((1.72, 3.2)):  # posts and planks where they come out
    tube([[x, -.2, -1.75], [x + .02, .6, -1.76], [x + .01, 1.32 - i * .18, -1.78]], .055, .13, 'wood', 14)
for i in range(4): box(np.eye(4), (2.45, .02 - i * .055, -1.55 - i * .24), (1.25, .04, .18), .15 * rng.uniform(.8, 1.2), 'wood')
for sx, xx in ((-1, 1.66), (1, 3.27)):
    for i in range(4): box(np.eye(4), (xx, .12 + i * .17, -2.3), (.03, .15, 1.0), .12 * rng.uniform(.7, 1.2), 'wood')
# a spade in the bank, a kettle on the bags, a coat to dry
tube([[-3.35, .35, -1.72], [-3.28, 1.45, -1.9]], .017, .2, 'wood')
tube([[-3.38, 1.46, -1.9], [-3.18, 1.45, -1.9]], .017, .2, 'wood')


# what is left of the trees, a line of poles, a hill. Pale, because there is haze between
def pale(name, v, f, g):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree
    e = n.nodes.new('ShaderNodeEmission')
    e.inputs[0].default_value = (g, g, g, 1)
    n.links.new(e.outputs[0], n.nodes['Material Output'].inputs[0])
    v = np.asarray(v, float)
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], [list(q) for q in f])
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    o.visible_shadow = o.visible_diffuse = False
    bpy.context.scene.collection.objects.link(o)


pale('far', [[-60, -.05, -5.9], [60, -.05, -5.9], [60, .5, -60], [-60, .5, -60]], [[0, 1, 2, 3]], .33)


def ridge(z, y0, amp, freq, g, seed, rough=0):
    x = np.linspace(-45, 45, 900)
    y = y0 + amp * noise((x, x * 0, x * 0), freq, seed) + rough * noise((x, x * 0, x * 0), 2.6, seed + 1) + rough * .6 * noise((x, x * 0, x * 0), 7, seed + 2)
    v = np.concatenate([np.stack([x, y * 0 - 3, 0 * x + z], 1), np.stack([x, y, 0 * x + z], 1)])
    i = np.arange(899)
    pale('ridge', v, np.stack([i, i + 1, i + 901, i + 900], 1), g)


ridge(-70, 5.2, 2.6, .045, .68, 90)
ridge(-52, 2.6, 1.0, .06, .55, 93, .22)
ridge(-34, 1.35, .35, .1, .42, 96, .10)


def tree(x, z, h, g, seed):
    r = np.random.default_rng(seed)
    V, F = [], []

    def limb(p, d, L, w):
        n = 5
        q = p.copy()
        pts = [q.copy()]
        for _ in range(n):
            d = d + r.normal(0, .16, 2)
            d /= np.linalg.norm(d)
            q = q + d * L / n
            pts.append(q.copy())
        pts = np.array(pts)
        t = np.gradient(pts, axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        s = np.stack([-t[:, 1], t[:, 0]], 1) * (np.linspace(w, w * .45, n + 1) / 2)[:, None]
        k = sum(len(a) for a in V)
        V.append(np.concatenate([pts - s, pts + s]))
        for i in range(n): F.append([k + i, k + i + 1, k + n + 2 + i, k + n + 1 + i])
        if w > .035:
            for _ in range(r.integers(2, 5)):
                i = r.integers(2, n + 1)
                a = r.choice([-1, 1]) * r.uniform(.4, 1.1)
                e = t[i] @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])
                limb(pts[i], e, L * r.uniform(.3, .55), w * r.uniform(.3, .5))
    limb(np.array([x, -.5]), np.array([r.normal(0, .05), 1.]), h, h * .055)
    v = np.concatenate(V)
    pale('tree', np.stack([v[:, 0], v[:, 1], np.full(len(v), z)], 1), F, g)


for x, z, h, g, s in ((-9.5, -24, 5.5, .30, 3), (-4.4, -27, 3.6, .36, 21), (7.9, -25, 5.6, .32, 33), (10.5, -30, 4.5, .37, 12), (-14, -33, 6.5, .40, 14), (1.6, -36, 3.6, .45, 23)): tree(x, z, h, g, s)

# ---- light and camera ----
EL, AZ = 15.5, -11
from scene import sun
sun(EL, AZ, 5.0, .30, .7, .86)
for o in hidden: o.visible_camera = False
cam = bpy.data.cameras.new('c')
cam.sensor_width = 36
cam.lens = 43
cam.dof.use_dof = True
cam.dof.focus_distance = 7.0
cam.dof.aperture_fstop = 5.6
co = bpy.data.objects.new('c', cam)
co.location = (-.25, -7.15, 1.52)
co.rotation_euler = (math.radians(90 - 7.2), math.radians(.7), 0)
bpy.context.scene.collection.objects.link(co)
bpy.context.scene.camera = co
s = bpy.context.scene
s.render.film_transparent = False
if len(sys.argv) > 5: s.cycles.device = 'CPU'
s.view_settings.look = 'None'
# where everybody is in the picture, for the page: 0 to 1
from bpy_extras.object_utils import world_to_camera_view as wcv
from mathutils import Vector
s.render.resolution_x, s.render.resolution_y = W, W * 2 // 3
bpy.context.view_layer.update()
at = {}
for id in heads.WHO:
    q = lambda p: [round(c, 4) for c in (lambda a: (a[0], 1 - a[1]))(wcv(s, co, Vector((p[0], -p[2], p[1]))))]
    at[id] = [*q(put(xf(id, HEA), [[0, 1.66, .05]])[0]), *q(put(xf(id, 0), [[0, .95, 0]])[0])]
json.dump(at, open(sys.argv[2] + '.json', 'w'))
cycles(W, W * 2 // 3, SPP, sys.argv[2])
