# The tank, the men and the drone of the opening. All made here, nothing copied from a real one.
import math
import numpy as np
from mathutils import Matrix, Euler, Vector
from kit import *
PAINT, STEEL, RUBBER, CLOTH, GLASS, LAMP, WOOD = range(7)
R = np.random.default_rng(4)
rr = lambda a, b: R.uniform(a, b)

WHEELS = [(2.12 - .85 * i, .44, .37) for i in range(6)]
IDLER, SPROCKET = (3.02, .80, .30), (-3.02, .78, .31)
LINKS, TX = 86, 1.36

def track_path():
    P = []
    for y, z, r in [IDLER, SPROCKET, WHEELS[0], WHEELS[-1]]:
        a = np.linspace(0, 2 * math.pi, 90, endpoint=False); P.append(np.stack([y + (r + .05) * np.cos(a), z + (r + .05) * np.sin(a)], 1))
    P = np.concatenate(P)
    from scipy.spatial import ConvexHull
    h = P[ConvexHull(P).vertices]; h = np.concatenate([h, h[:1]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(h, axis=0), axis=1))]); u = np.linspace(0, s[-1], 3000)
    q = np.stack([np.interp(u, s, h[:, 0]), np.interp(u, s, h[:, 1])], 1)
    top = q[:, 1] > .95 # it hangs between the rollers
    q[top, 1] -= .035 * np.abs(np.sin(q[top, 0] * 1.75)) * ss(2.9, 2.2, np.abs(q[top, 0]))
    return u, q, s[-1]
PATH = track_path()

def link():
    p = Pile()
    p.box((.50, .125, .035), (0, 0, 0), bevel=.008, m=STEEL)
    for x in (-.135, .135): p.box((.2, .085, .03), (x, 0, -.03), bevel=.01, m=RUBBER)
    p.box((.52, .022, .03), (0, .055, -.022), bevel=.006, m=STEEL)
    for x in (-.275, .275): p.box((.06, .15, .05), (x, .02, 0), bevel=.014, m=STEEL)
    p.box((.05, .07, .085), (0, 0, .055), bevel=.012, m=STEEL, taper=(.6, .5))
    p.cyl(.017, .6, (0, .072, 0), axis='x', n=8, bevel=0, m=STEEL)
    return p.done()

def tracks(travel):
    """all links in the tank's own space"""
    v, f, m = link(); u, q, L = PATH; V, F, MM, REST = [], [], [], []
    for side in (-1, 1):
        for i in range(LINKS):
            s = (i * L / LINKS - travel) % L; e = .02
            y, z = np.interp(s, u, q[:, 0]), np.interp(s, u, q[:, 1])
            a = np.array([np.interp((s + e) % L, u, q[:, 0]) - np.interp((s - e) % L, u, q[:, 0]), np.interp((s + e) % L, u, q[:, 1]) - np.interp((s - e) % L, u, q[:, 1])]); a /= np.linalg.norm(a) + 1e-9
            # the way round is against the clock: inside is to the left, and the links lie still on the ground when it drives
            n = np.array([-a[1], a[0]]); w = np.empty_like(v); w[:, 0] = v[:, 0] + side * TX
            w[:, 1] = y + v[:, 1] * a[0] + v[:, 2] * n[0]; w[:, 2] = z + v[:, 1] * a[1] + v[:, 2] * n[1]
            F.append(f + len(V) * len(v)); V.append(w); MM.append(m); REST.append(v + [i * .37 + side, i * .61, 0])
    return np.concatenate(V), np.concatenate(F), np.concatenate(MM), np.concatenate(REST)

def bolts(p, at, nrm='y', r=.013):
    for q in at: p.cyl(r, .014, q, axis=nrm, n=6, bevel=0, m=STEEL)

def tank_hull():
    p = Pile()
    # belly between the tracks, then the wide part over them
    p.slab([(3.05, .62), (3.42, .93), (3.3, 1.02), (-3.25, 1.02), (-3.3, .7), (-2.9, .42), (2.6, .42)], -1.05, 1.05, .02)
    p.slab([(3.42, .95), (2.05, 1.40), (-3.3, 1.44), (-3.36, 1.12), (2.7, 1.10)], -1.05, 1.05, .025)
    for s in (-1, 1):
        p.slab([(2.45, 1.17), (2.0, 1.39), (-3.3, 1.42), (-3.36, 1.17)], s * 1.04 if s > 0 else -1.72, 1.72 if s > 0 else -1.04, .02)
        # the fender in front, bent by something it met
        p.slab([(3.42, 1.02), (3.40, 1.05), (3.05, 1.19), (2.4, 1.21), (2.4, 1.17), (3.04, 1.155)], *sorted((s * 1.07, s * 1.70)), .008)
        p.box((.6, .02, .3), (s * 1.38, 3.44, .90), (rr(-.25, .1), 0, rr(-.06, .06)), .006, RUBBER)
        # skirts: rubber in pieces, each hangs its own way, and boxes on the front ones
        for i in range(7):
            y = 2.35 - i * .84
            if (s, i) == (1, 4): continue
            p.box((.028, .80, .50), (s * (1.75 + rr(0, .02)), y, .90 + rr(-.02, .02)), (rr(-.03, .03), s * rr(-.02, .10), rr(-.02, .02)), .008, RUBBER if i > 3 else PAINT)
            for k in (-.3, 0, .3): p.cyl(.02, .02, (s * 1.775, y + k, 1.10), axis='x', n=6, bevel=0, m=STEEL)
            if i < 4:
                for a in range(2):
                    for b in range(2): p.box((.09, .36, .20), (s * (1.83 + rr(0, .012)), y - .19 + a * .39, .80 + b * .22), (rr(-.03, .03), rr(-.05, .05), rr(-.03, .03)), .014)
        # wheels
        for j, (y, z, r) in enumerate(WHEELS):
            for q in (-.13, .13):
                p.cyl(r, .15, (s * TX + q, y, z), axis='x', n=40, bevel=.025, m=RUBBER); p.cyl(r * .78, .17, (s * TX + q, y, z), axis='x', n=32, bevel=.02)
            p.cyl(r * .5, .05, (s * (TX + .22), y, z), axis='x', r2=r * .3, n=24, m=STEEL); p.cyl(.09, .12, (s * (TX + .25), y, z), axis='x', n=16, m=STEEL)
            for k in range(8): a = k * math.pi / 4; p.cyl(.02, .03, (s * (TX + .225), y + math.cos(a) * r * .62, z + math.sin(a) * r * .62), axis='x', n=6, bevel=0, m=STEEL)
        for y, z, r in (IDLER, SPROCKET):
            for q in (-.13, .13): p.cyl(r, .06, (s * TX + q, y, z), axis='x', n=32, bevel=.012, m=STEEL)
            p.cyl(r * .45, .5, (s * TX, y, z), axis='x', n=20, m=STEEL)
            for k in range(12): a = k * math.pi / 6; p.box((.36, .05, .09), (s * TX, y + math.cos(a) * r * .97, z + math.sin(a) * r * .97), (a, 0, 0), .01, STEEL)
        for y in (1.6, .1, -1.5): p.cyl(.1, .4, (s * TX, y, 1.0), axis='x', n=16, m=STEEL)
        # lamps in a cage
        p.box((.05, .16, .16), (s * .86, 2.62, 1.38), (0, 0, 0), .01, STEEL)
        p.cyl(.095, .14, (s * .72, 2.70, 1.40), axis='y', n=24, bevel=.015); p.cyl(.080, .02, (s * .72, 2.775, 1.40), axis='y', n=24, bevel=0, m=LAMP)
        for k in (-.11, .11): p.tube([(s * .72 + k, 2.62, 1.26), (s * .72 + k, 2.88, 1.30), (s * .72 + k, 2.88, 1.52), (s * .72 + k, 2.6, 1.54)], .011, 6, STEEL)
        p.tube([(s * .60, 2.88, 1.41), (s * .84, 2.88, 1.41)], .011, 6, STEEL)
        # hooks and the wire that hangs from them
        p.box((.09, .2, .16), (s * .78, 3.32, .84), (.5, 0, 0), .02, STEEL); p.tube([(s * .78, 3.40 + .11 * math.sin(a), .83 + .11 * math.cos(a)) for a in np.linspace(.2, 5.6, 14)], .026, 8, STEEL)
        # boxes along the side
        for y, l in ((1.1, .9), (.1, .8), (-.9, .9), (-2.0, 1.0)): p.box((.46, l, .26), (s * 1.46, y, 1.55), (0, 0, rr(-.02, .02)), .025); p.box((.03, .1, .05), (s * 1.70, y, 1.58), bevel=.006, m=STEEL)
    w = np.linspace(-.76, .76, 24); p.tube(np.stack([w, 3.36 - .32 * (1 - (w / .76) ** 2) * 0 + .06 * np.sin(w * 3), .80 - .20 * (1 - (w / .76) ** 2)], 1), .02, 8, STEEL)
    # the sloping front: bricks, no two quite in line, one gone and its bolts left
    n = Vector((0, .3125, .95)).normalized(); tilt = -math.atan2(.45, 1.37)
    for i in range(8):
        for j in range(4):
            x, t = -.90 + i * .257, .13 + j * .245; y, z = 3.42 - t * 1.37, .95 + t * .45
            if (j == 3 and abs(x) > .55): continue
            if (i, j) in ((5, 1), (2, 2)):
                for a in (-.07, .07): p.cyl(.014, .05, (x + a, y, z + .02), n=6, bevel=0, m=STEEL)
                continue
            p.box((.235, .315, .085), (x + rr(-.005, .005), y + n.y * .065, z + n.z * .065), (tilt + rr(-.025, .025), rr(-.03, .03), rr(-.03, .03)), .014)
            for a in (-.085, .085): p.cyl(.011, .012, (x + a, y + n.y * .112 + .09, z + n.z * .112 - .03), n=6, bevel=0, m=STEEL)
    # low plate: spare links across it
    for i in range(7): p.box((.24, .07, .17), (-.78 + i * .26, 3.27, .77), (.85, 0, rr(-.05, .05)), .014, STEEL); p.cyl(.02, .27, (-.78 + i * .26, 3.32, .80), axis='x', n=8, bevel=0, m=STEEL)
    p.box((2.1, .05, .12), (0, 3.05, 1.17), (-.6, 0, 0), .01, STEEL) # the board that turns the water away
    # driver's hatch and his glass
    p.cyl(.29, .06, (0, 1.75, 1.45), n=28); p.box((.5, .1, .1), (0, 2.03, 1.44), (-.35, 0, 0), .015); p.box((.4, .02, .06), (0, 2.085, 1.455), (-.35, 0, 0), .003, GLASS)
    # behind: grilles, pipe, log
    for i in range(14): p.box((1.7, .05, .03), (0, -1.75 - i * .1, 1.465), (.5, 0, 0), .004, STEEL)
    p.box((.12, .6, .2), (-1.77, -2.3, 1.30), (0, 0, 0), .02, STEEL)
    b = [(-1.5 + i * .3, -3.52 + .02 * math.sin(i), 1.12 + .02 * math.sin(i * 2)) for i in range(11)]; p.tube(b, [.13 + .012 * math.sin(i * 2.2) for i in range(11)], 12, WOOD)
    for x in (-.9, .9): p.cyl(.27, .85, (x, -3.72, 1.42), axis='x', n=28, bevel=.02)
    return p.done()

def tank_turret():
    """round its own middle, the gun along +y"""
    p = Pile()
    b = bmesh.new(); N = 44
    ring = lambda k, z, dy=0: [b.verts.new((1.26 * k * math.sin(a) * (1 - .10 * max(0, math.cos(a)) ** 2), (1.22 + .22 * max(0, -math.cos(a))) * k * math.cos(a) + dy, z)) for a in np.linspace(0, 2 * math.pi, N, endpoint=False)]
    L = [ring(.93, 0), ring(1.0, .10), ring(1.0, .28), ring(.90, .47), ring(.72, .585, -.04), ring(.35, .63, -.06)]
    b.faces.new(L[-1]); b.faces.new(L[0][::-1])
    for A, B in zip(L, L[1:]):
        for i in range(N): b.faces.new((A[i], A[(i + 1) % N], B[(i + 1) % N], B[i]))
    bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); p.bm(b, PAINT)
    # wedges of bricks on both sides of the gun, two rows
    for s in (-1, 1):
        for i in range(5):
            a = s * (.30 + i * .25); d = 1.36 - .05 * i
            for z, t, h in ((.17, .28, .22), (.40, -.38, .22)):
                q = (d - (.07 if z > .3 else 0)); p.box((.32, .17, h), (math.sin(a) * q, math.cos(a) * q, z), Euler((t + rr(-.04, .04), rr(-.04, .04), -a + rr(-.05, .05)))[:], .018)
                for k in (-.1, .1): p.cyl(.013, .014, (math.sin(a) * (q + .09) + math.cos(a) * k, math.cos(a) * (q + .09) - math.sin(a) * k, z + .02), axis='z', n=6, bevel=0, m=STEEL)
        for i in range(4): # smoke pots
            a = s * (1.45 + i * .11); p.cyl(.043, .24, (math.sin(a) * 1.36, math.cos(a) * 1.36 + .05, .36 + .03 * i), rot=(-1.0, 0, -a * .75), n=16, bevel=.006, m=STEEL)
        for i in range(3): p.box((.30, .52, .32), (s * (1.12 - .16 * i), -.95 - .28 * i, .24), (0, 0, s * (.35 + .22 * i)), .03)
    p.box((.62, .30, .36), (0, 1.18, .24), (0, 0, 0), .05); p.box((.50, .26, .30), (0, 1.36, .24), (.06, 0, 0), .10, CLOTH)
    # the gun: sleeve in pieces with bands, the thick part in the middle, and the end
    y = 1.4; z = .25
    for l, r0, r1 in ((.75, .112, .108), (.95, .106, .102), (.42, .142, .142), (.95, .098, .094), (.9, .092, .088)):
        p.cyl(r0, l, (0, y + l / 2, z), axis='y', r2=r1, n=32, bevel=.012); p.cyl(r1 + .010, .05, (0, y + l - .02, z), axis='y', n=32, bevel=.006, m=STEEL); y += l
    p.cyl(.083, .42, (0, y + .2, z), axis='y', n=32, m=STEEL); p.cyl(.0625, .06, (0, y + .39, z), axis='y', n=24, bevel=0, m=GLASS)
    p.box((.05, .09, .05), (0, y + .30, z + .10), (0, 0, 0), .008, STEEL)
    # the round thing for the man on top, his gun, the sight
    p.cyl(.37, .16, (.50, -.10, .66), n=32, bevel=.02); p.cyl(.30, .06, (.50, -.12, .77), rot=(-.12, 0, 0), n=32, bevel=.02); p.cyl(.28, .05, (-.48, -.05, .65), n=32, bevel=.02)
    for i in range(6): a = i * .7 - 1.75; p.box((.13, .07, .08), (.50 + .37 * math.sin(a), -.10 + .37 * math.cos(a), .70), (0, 0, -a), .008, GLASS)
    p.box((.30, .36, .34), (-.42, .62, .70), (0, 0, 0), .03); p.box((.20, .02, .16), (-.42, .805, .74), (0, 0, 0), .004, GLASS)
    p.box((.12, .12, .26), (.50, .28, .87), (.1, 0, 0), .02, STEEL); p.box((.09, .62, .12), (.50, .35, 1.0), (.04, 0, 0), .015, STEEL); p.cyl(.02, .95, (.50, 1.12, 1.03), axis='y', n=12, bevel=0, m=STEEL); p.cyl(.03, .12, (.50, 1.60, 1.03), axis='y', n=12, bevel=.004, m=STEEL); p.box((.17, .24, .17), (.66, .28, .98), (0, 0, 0), .012)
    for x, h, k in ((-.75, 2.3, .10), (.82, 1.7, -.16)): p.tube([(x + k * (i / 9) ** 2, -.95 - .22 * (i / 9) ** 2, .5 + h * i / 9) for i in range(10)], np.linspace(.013, .004, 10), 6, STEEL)
    # rolls and sacks tied on behind
    for i in range(4): p.ball((.15, .34, .15), (-.75 + i * .5, -1.42 - .06 * (i % 2), .46), 3, CLOTH, (0, math.pi / 2 * (i % 2), rr(-.2, .2) + math.pi / 2), .25, i)
    # a net thrown over the front of it, in rags
    for i in range(150):
        a, k = rr(-2.6, 2.6), rr(.75, 1.05); z = np.interp(k, [.35, .72, .9, 1.05], [.66, .61, .5, .42])
        q = Vector((1.26 * k * math.sin(a), 1.26 * k * math.cos(a), z)); l = rr(.10, .34)
        d = [Vector((q.x * (1 + .05 * t), q.y * (1 + .05 * t), q.z + .03 - l * t * t + .02 * math.sin(i + 5 * t))) for t in np.linspace(0, 1, 5)]; w = rr(.012, .035); c = Vector((math.cos(a), -math.sin(a), 0)) * w
        v = [x for e in d for x in (e - c * rr(.5, 1), e + c * rr(.5, 1))]; p.add([x[:] for x in v], [t for j in range(4) for t in ((2 * j, 2 * j + 1, 2 * j + 3), (2 * j, 2 * j + 3, 2 * j + 2))], CLOTH)
    return p.done()

# ---- a man: parts that turn round their joints ----
SKIN, UNI, GEAR, GUN = range(4)
def _limb(a, b, r, m, seed, n=14, folds=.018):
    """from a to b, thickness r along it, with folds in the cloth"""
    p = Pile(); k = 15; a, b = np.array(a, float), np.array(b, float); T = np.linspace(-.04, 1.04, k)
    p.tube([a + (b - a) * t for t in T], np.interp(T, np.linspace(0, 1, len(r)), r) * np.where((T < 0) | (T > 1), .55, 1), n, m)
    p.ball(r[0] * .96, a, 2, m); p.ball(r[-1] * .96, b, 2, m)
    v, f, mm = p.done(); d = v - (a + (b - a) * np.clip(((v - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[:, None]); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-6
    v = v + d * ((fbm(v * [1, 1, 2.2] + seed * 1.7 + 5, .12, seed, 3) - .5) * folds * 2)[:, None]
    return v, f, mm
def _put(*a):
    p = Pile()
    for v, f, m in a: p.add(v, f, 0); p.m[-1] = m
    return p
def man_parts(seed=0):
    """each part in its own space, the joint in 0. Forward is +y"""
    r = np.random.default_rng(seed); P = {}
    t = _put(_limb((0, 0, .02), (0, .01, .46), [.150, .150, .168, .185, .150], UNI, 1 + seed, 18, .02)); v = t.v[0]; v[:, 0] *= 1.22
    for x in (-.15, .15): t.ball((.10, .10, .09), (x, 0, .44), 3, UNI)
    t.box((.36, .10, .34), (0, .145, .27), (-.04, 0, 0), .035, GEAR); t.box((.36, .09, .36), (0, -.145, .27), (.03, 0, 0), .035, GEAR)
    for i in range(4): t.box((.082, .055, .14), (-.135 + i * .09, .215, .17 + r.uniform(-.008, .008)), (0, 0, r.uniform(-.06, .06)), .014, GEAR)
    for x in (-.2, .2): t.box((.07, .13, .15), (x, .05, .12), (0, 0, 0), .025, GEAR); t.box((.055, .20, .05), (x * .62, 0, .475), (0, 0, 0), .018, GEAR)
    t.box((.30, .17, .40), (0, -.265, .28), (.05, 0, 0), .06, GEAR); t.ball((.17, .085, .085), (0, -.25, .52), 3, GEAR, (0, 0, 0), .2, seed); t.box((.07, .05, .16), (.15, .17, .40), (0, 0, .1), .012, GEAR); t.tube([(.17, .15, .46), (.18, .12, .62), (.21, .06, .78)], .005, 6, GEAR)
    t.tube([(0, .01, .46), (0, .025, .60)], .062, 12, SKIN); P['chest'] = t.done()
    t = _put(_limb((0, 0, .06), (0, 0, -.08), [.150, .160, .150], UNI, 9 + seed, 18, .015)); t.v[0][:, 0] *= 1.12; t.box((.38, .27, .05), (0, 0, .06), (0, 0, 0), .02, GEAR); t.box((.11, .07, .17), (.20, -.02, -.03), (0, 0, 0), .025, GEAR); t.box((.12, .09, .13), (-.18, -.07, -.01), (0, 0, .4), .025, GEAR); P['hips'] = t.done()
    t = Pile().ball((.082, .10, .118), (0, .02, .11), 3, SKIN); b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=28, v_segments=16, radius=1)
    bmesh.ops.delete(b, geom=[x for x in b.verts if x.co.z < -.12 and x.co.y > -.25 or x.co.z < -.42], context='VERTS'); 
    for x in b.verts: x.co = Vector((x.co.x * .128, x.co.y * .155 + .0, x.co.z * .135 + .150))
    t.bm(b, GEAR); t.tube([(.128 * math.sin(a), .153 * math.cos(a), .146 - .035 * max(0, -math.cos(a))) for a in np.linspace(0, 2 * math.pi, 30)], .009, 6, GEAR); t.box((.05, .03, .05), (0, .15, .2), (.3, 0, 0), .008, GEAR); t.box((.07, .03, .06), (0, -.158, .15), (0, 0, 0), .01, GEAR)
    for x in (-.11, .11): t.ball((.028, .05, .055), (x, .0, .09), 2, GEAR)
    P['head'] = t.done()
    for s, n in ((-1, 'L'), (1, 'R')):
        P['thigh' + n] = _put(_limb((0, 0, 0), (0, 0, -.43), [.098, .100, .088, .072], UNI, 20 + s + seed)).box((.045, .13, .17), (s * .095, 0, -.22), (0, 0, 0), .02, UNI).done()
        c = _put(_limb((0, 0, 0), (0, 0, -.34), [.072, .078, .066, .062], UNI, 30 + s + seed)).box((.11, .05, .13), (0, .066, -.01), (0, 0, 0), .025, GEAR); c.tube([(0, 0, -.27), (0, 0, -.42)], [.066, .058], 14, GEAR); P['calf' + n] = c.done()
        P['foot' + n] = Pile().box((.10, .20, .085), (0, .03, -.035), (0, 0, 0), .035, GEAR).ball((.052, .085, .048), (0, .12, -.035), 3, GEAR).box((.105, .30, .028), (0, .05, -.075), (0, 0, 0), .01, GEAR).done()
        P['arm' + n] = _put(_limb((0, 0, 0), (0, 0, -.29), [.072, .064, .056], UNI, 40 + s + seed)).done()
        P['fore' + n] = _put(_limb((0, 0, 0), (0, 0, -.25), [.055, .054, .040], UNI, 50 + s + seed)).ball((.042, .032, .055), (0, .005, -.31), 2, GEAR).done()
    g = Pile().box((.045, .42, .065), (0, .02, 0), (0, 0, 0), .01, GUN).box((.045, .26, .05), (0, .34, .0), (0, 0, 0), .012, GUN); g.cyl(.010, .36, (0, .60, .005), axis='y', n=10, bevel=0, m=GUN); g.cyl(.014, .07, (0, .80, .005), axis='y', n=10, bevel=0, m=GUN)
    g.box((.035, .06, .17), (0, .13, -.11), (.22, 0, 0), .008, GUN).box((.035, .05, .11), (0, -.10, -.075), (-.35, 0, 0), .01, GUN).box((.04, .22, .035), (0, -.28, .0), (0, 0, 0), .01, GUN).box((.045, .035, .12), (0, -.39, -.02), (0, 0, 0), .01, GUN).box((.05, .11, .06), (0, .06, .065), (0, 0, 0), .012, GUN); P['gun'] = g.done()
    return P
X = lambda a: Matrix.Rotation(a, 4, 'X'); Y = lambda a: Matrix.Rotation(a, 4, 'Y'); Z = lambda a: Matrix.Rotation(a, 4, 'Z'); Tr = lambda *a: Matrix.Translation(a)
def run_pose(ph, lean=.35, k=1., twist=.18, crouch=.0):
    """where every part is, the middle of the hips in 0. ph: 0..1, one whole step left and right. k: how hard he runs"""
    w = 2 * math.pi * ph; M = {}
    H = Tr(0, 0, .035 * k * math.sin(2 * w + .6) - crouch) @ Z(-twist * math.sin(w)) @ X(-lean * .35); M['hips'] = H
    C = H @ Tr(0, 0, .10) @ Z(2 * twist * math.sin(w)) @ X(-lean) @ Y(.05 * math.sin(w)); M['chest'] = C; M['head'] = C @ Tr(0, .02, .55) @ X(lean * 1.1)
    for s, n in ((-1, 'L'), (1, 'R')):
        a = w + (0 if s < 0 else math.pi)
        hip = (.12 + .78 * math.sin(a)) * k + crouch * 1.6; knee = -(.35 + .95 * max(0, math.sin(a - 1.25 + math.pi * .0) * .5 + .5) ** 1.5 * 1.35 * k) - crouch * 2.2
        T = H @ Tr(s * .10, 0, -.06) @ X(hip + lean * .35) @ Y(s * .04); M['thigh' + n] = T
        K = T @ Tr(0, 0, -.43) @ X(knee); M['calf' + n] = K; M['foot' + n] = K @ Tr(0, 0, -.42) @ X(-.25 - .35 * k * math.cos(a))
    # both hands on the rifle, across the chest, and it swings with him
    G = C @ Tr(.03, .30, .24 + .02 * math.sin(2 * w)) @ Z(.95 + .10 * math.sin(w)) @ X(.45) @ Y(.2); M['gun'] = G
    for s, n, q in ((1, 'R', (0, -.10, -.08)), (-1, 'L', (0, .34, -.03))):
        S = C @ Tr(s * .215, 0, .43); hand = G @ Vector(q); d = hand - S.translation; L = min(d.length, .575); u, l = .29, .31
        A = d.normalized(); e = math.acos(max(-1, min(1, (u * u + L * L - l * l) / (2 * u * L)))); pole = (C.to_3x3() @ Vector((s * .8, -.5, -.6))); pole = (pole - A * pole.dot(A)).normalized()
        el = S.translation + (A * math.cos(e) + pole * math.sin(e)) * u
        def aim(a, b):
            z = (a - b).normalized(); x = Vector((1, 0, 0)); y = z.cross(x).normalized(); x = y.cross(z); return Matrix((( x.x, y.x, z.x, a.x), (x.y, y.y, z.y, a.y), (x.z, y.z, z.z, a.z), (0, 0, 0, 1)))
        M['arm' + n] = aim(S.translation, el); M['fore' + n] = aim(el, S.translation + A * L)
    return M
def man(parts, M, W):
    V, F, MM, RS, n = [], [], [], [], 0
    for i, (k, (v, f, m)) in enumerate(parts.items()):
        Q = np.array(W @ M[k]); V.append(v @ Q[:3, :3].T + Q[:3, 3]); F.append(f + n); MM.append(m); RS.append(v + i * 1.31); n += len(v)
    return np.concatenate(V), np.concatenate(F), np.concatenate(MM), np.concatenate(RS)

# ---- the drone: about 34 cm across, forward is +y ----
CARBON, PLASTIC, WRAP, LENS, LED, PROP = range(6)
def drone():
    p = Pile(); H = .125
    for z in (0, .034): p.box((.052, .19, .0025), (0, 0, z), bevel=.0008, m=CARBON)
    for sx in (-1, 1):
        for sy in (-1, 1):
            a = math.atan2(sx, sy); p.box((.016, .175, .006), (sx * H * .5, sy * H * .5, .001), (0, 0, -a), .0015, CARBON); p.cyl(.0145, .017, (sx * H, sy * H, .013), n=24, bevel=.002, m=PLASTIC); p.cyl(.0135, .006, (sx * H, sy * H, .026), n=24, bevel=.002, m=LENS)
            p.tube([(sx * H, sy * H, .008), (sx * H * .55, sy * H * .55 + .004, .008), (sx * .02, sy * .02, .006)], .0022, 6, PLASTIC)
            for y in (-.07, .07): pass
    for x in (-.02, .02):
        for y in (-.085, -.03, .03, .085): p.cyl(.0032, .032, (x, y, .017), n=8, bevel=0, m=PLASTIC)
    p.box((.036, .036, .012), (0, 0, .014), (0, 0, 0), .002, PLASTIC); p.box((.026, .024, .026), (0, .092, .020), (.5, 0, 0), .004, PLASTIC); p.cyl(.0085, .016, (0, .108, .028), rot=(math.pi / 2 + .5, 0, 0), n=20, bevel=.001, m=PLASTIC); p.cyl(.0065, .003, (0, .1155, .032), rot=(math.pi / 2 + .5, 0, 0), n=20, bevel=0, m=LENS)
    p.box((.046, .125, .040), (0, -.012, .057), (0, 0, .03), .006, WRAP) # battery on top, straps over it
    for y in (-.045, .02): p.box((.050, .016, .0445), (0, y, .0565), (0, 0, .03), .006, PLASTIC)
    p.cyl(.031, .20, (0, .02, -.036), axis='y', n=28, bevel=.004, m=WRAP); p.cyl(.031, .09, (0, .165, -.036), axis='y', r2=.004, rot=(-math.pi / 2, 0, 0), n=28, bevel=0, m=WRAP) # what it carries
    for y in (-.05, .02, .08): p.cyl(.0325, .012, (0, y, -.036), axis='y', n=28, bevel=.002, m=PLASTIC)
    p.tube([(0, -.09, .035), (.004, -.12, .06), (.006, -.135, .10)], .0022, 6, PLASTIC); p.cyl(.008, .022, (.006, -.137, .11), n=14, bevel=.003, m=PLASTIC)
    for x in (-1, 1): p.tube([(x * .015, -.09, .01), (x * .05, -.125, .05)], .0018, 6, PLASTIC)
    p.box((.02, .004, .006), (0, -.097, .018), (0, 0, 0), .001, LED)
    v, f, m = p.done(); return v, f, m, [(sx * H, sy * H, .031) for sx in (-1, 1) for sy in (-1, 1)]
