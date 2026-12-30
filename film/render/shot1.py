# Shot 1 of the opening: the edge. Every picture is worked out by itself from its number, so several machines can share the work.
#   python shot1.py out_dir 90            one picture        python shot1.py out_dir 0:180:4   every fourth    python shot1.py out_dir 1:180:4 on the next machine
#   W=1920 SPP=64 ASSETS=folder with textures/ hdris/ models/
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import models as MO
from models import Tr, X, Y, Z
E = os.environ.get
FPS, LEN = 24, 180
SHUT = .22 # short, as in war films: hard and sharp, and what it is made of can be seen
G9 = np.array([0, 0, -9.81])

# ---- when and where ---- metres and seconds. The field and the enemy are towards +y, the trench runs along x
T_FLARE, T_SHELL, T_DRONE = .55, 5.0, 6.25
SHELL = np.array([4.6, 11.5, 0.])
TANK_X = -2.42
def nose(t): # where the front of the hull is
    return np.interp(t, *NOSE)
_t = np.linspace(-2, 12, 1400); _v = 9.4 - 2.6 * ss(2.7, 3.5, _t) + 1.2 * ss(4.0, 5.2, _t); _y = -np.cumsum(_v) * (_t[1] - _t[0]); NOSE = (_t, _y - np.interp(3.35, _t, _y) + 2.9)
def tank_m(t):
    y = float(nose(t)); n = lambda s: .012 * math.sin(t * 9 + s) + .008 * math.sin(t * 23 + s * 2)
    # up the bank, over, down on the near side, and level
    up = float(.16 * ss(3.6, 1.5, y) * ss(-3.0, -.6, y) - .16 * ss(-.2, -2.2, y) * ss(-5.8, -3.6, y)); lift = float(.34 * ss(4.2, .8, y) - .12 * ss(-1.2, -3.5, y))
    roll = .03 * math.sin(t * 2.1) + n(3)
    return Tr(TANK_X, y + 3.42, lift + n(0)) @ Z(math.pi + .02 * math.sin(t * 1.3)) @ X(up + n(1)) @ Y(roll)
def turret_m(t): return tank_m(t) @ Tr(0, .25, 1.40) @ Z(.10 - .22 * float(ss(1, 4.6, t))) 
def shake(t):
    d = max(0, abs(float(nose(t)) + .5) - 1); near = float(ss(16, 1, abs(float(nose(t)) + 2.5))); k = .0045 * near; s = max(0, t - T_SHELL - .05)
    b = (.075 * math.exp(-s * 3.2) if t > T_SHELL + .05 else 0); hit = max(0, t - 4.12); k += .02 * math.exp(-hit * 6) * (t > 4.12)
    f = lambda a, q: math.sin(t * a + q) + .6 * math.sin(t * a * 1.73 + q * 2.1)
    return (k + b) * f(41, .3), (k + b) * f(47, 1.9), (k * .7 + b * .8) * f(37, 4.1)
CAM = np.array([.30, -2.55, .34])
def cam_m(t):
    # low, looking out; it follows the tank a little, and then what flies away
    yaw = np.interp(t, [0, 1.5, 3.4, 4.3, 5.2, 6.1, 6.7, 7.5], [.10, .12, .17, .30, .22, -.02, -.06, -.05]); pit = np.interp(t, [0, 1.5, 3.4, 4.3, 5.2, 6.1, 7.5], [.06, .05, .10, .15, .12, .10, .14])
    k = np.ones(9) / 9
    a, b, c = shake(t); s = .5 * (1 + math.sin(t * 1.1))
    return Tr(CAM[0] + .012 * s + a * .25, CAM[1] + .1 * float(ss(0, 7, t)), CAM[2] + b * .3) @ Z(float(yaw) + a) @ X(math.pi / 2 + float(pit) + b) @ Z(c)
_cm = cam_m
def cam_m(t): # softened, so that no turn starts or ends with a jerk
    return _cm(t)
def flare_p(t):
    s = t - T_FLARE; a = 1.9 * s
    return np.array([-9 + 1.8 * s + .9 * math.sin(a), 38 - .5 * s, 25.5 - 1.05 * s + .3 * math.sin(a * 2)])
def flare_k(t):
    if t < T_FLARE: return .0
    return float(ss(0, .22, t - T_FLARE)) * (1 + .5 * math.exp(-(t - T_FLARE) * 5)) * (.93 + .05 * math.sin(t * 31) + .04 * math.sin(t * 53 + 1)) * float(1 - .45 * ss(5.5, 7.5, t))
def drone_m(t):
    s = t - T_DRONE; y = -3.1 + 4.6 * s + 11 * max(0, s) ** 2.2
    x = .58 + .10 * s + .5 * math.sin(max(0, s) * 2.2) * s; z = .66 + .16 * s + 1.1 * s * s
    return Tr(x, y, z) @ Z(.02 - .1 * s) @ X(-.62 - .15 * float(ss(0, .5, s))) @ Y(.30 * math.cos(s * 4))

# men: from, to, when they start, speed, phase. They run for the trench and along it
MEN = [((3.6, 9.5), (1.3, 2.0), .5, 3.9, .1, 1), ((8.8, 6.6), (1.7, 2.2), 1.75, 4.2, .55, 2), ((-6.6, 9.8), (-5.0, 2.2), .7, 4.4, .3, 3), ((11.2, 8.6), (3.5, 2.3), 2.45, 4.3, .8, 4), ((9.6, 3.9), (2.5, 3.1), 4.55, 4.5, .2, 5)]

# ---- the ground ----
def trench(x, y): # how deep in the trench, 0 to 1
    c = -.12 + .22 * np.sin(x * .55 + 1) + .1 * np.sin(x * 1.7); w = 1.02 + .1 * np.sin(x * .9)
    return ss(1.36, .74, np.abs(y - c) / w)
def ground(x, y, fine=True):
    p = np.stack([x, y], 1); T = trench(x, y); c = -.12 + .22 * np.sin(x * .55 + 1) + .1 * np.sin(x * 1.7)
    z = .34 * (fbm(p, 9, 1, 4) - .5) + .20 * (fbm(p, 1.7, 2, 4) - .5)
    d = np.abs(y - c) - 1.35; far = y > c
    z += np.where(far, .46, .22) * np.exp(-((d - .35) / .55) ** 2) * (.65 + .7 * fbm(p, 1.3, 7, 3))       # what was thrown up when it was dug
    for s in (-1, 1): # the ruts it makes, behind it
        r = np.abs(x - TANK_X - s * MO.TX); z -= .13 * ss(.42, .24, r) * ss(2, 4, y); z += .08 * np.exp(-((r - .43) / .11) ** 2) * ss(2, 4, y)
    for cx, cy, r, q in ((6.5, 21, 2.6, .8), (-9, 17, 2.2, .7), (1.8, 27, 3, .8), (14, 14, 2.4, .8), (3.1, 7.6, 1.1, .3), (-13, 30, 3.4, 1.), (1.05, -1.72, .62, .24), (-.45, -1.68, .55, .24)): # holes
        e = np.hypot(x - cx, y - cy) / r; z += q * (-ss(1, .1, e) + (.32 if cy > 0 else 0) * np.exp(-((e - 1.08) / .2) ** 2))
    if fine:
        a = tex('mud_forest', 'disp', p, 2.6); b = tex('brown_mud_rocks_01', 'disp', p + 3.3, 1.9); k = ss(.35, .65, fbm(p, 2.3, 11, 3))
        q = 1 - .45 * ss(-.8, -1.6, y); z += q * (.15 * (a - .5) * k + .10 * (b - .5) * (1 - k)) * (1 - .4 * T); z += .028 * (fbm(p, .22, 12, 4) - .5)
        z += .05 * (tex('muddy_tracks', 'disp', p, 2.2) - .5) * ss(4, 1.5, np.abs(x - TANK_X)) * ss(1.8, 3.5, y)
    # where the camera lies: trodden flat, with water standing in it
    k = ss(-1.15, -1.45, y); z = z * (1 - .72 * k) + k * (-.055 + .10 * (fbm(p, .55, 21, 4) - .42))
    return z * (1 - T) - T * 1.72 + T * .16 * (fbm(p, .8, 13, 4) - .5)
def build_ground(M):
    n = int(E('GRID', 1500)); u = np.linspace(0, 1, n)
    ys = np.concatenate([np.linspace(-2.75, 2.4, int(n * .52)), 2.4 + (np.exp(np.linspace(0, 1, n - int(n * .52)) * 3.2) - 1) / (math.exp(3.2) - 1) * 95 + .004]); a = np.linspace(-1, 1, n)
    A, YY = np.meshgrid(a, ys); half = 3.0 + (YY + 2.75) * 1.25; XX = CAM[0] - .1 + half * (A * .6 + .4 * A ** 3) - .06 * np.clip(YY, 0, 99); x, y = XX.ravel(), YY.ravel()
    z = ground(x, y); i = np.arange(n * n).reshape(n, n); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    # the walls are cut with a spade: lumps, roots of clay and edges, pushed straight out of the wall
    p = np.stack([x, y], 1); T = trench(x, y); q = np.stack([x, z], 1); cut = ss(.0, .12, T) * ss(1., .7, T); c = -.12 + .22 * np.sin(x * .55 + 1)
    out = .20 * (fbm(q, .55, 31, 4) - .5) + .10 * (tex('excavated_soil_wall', 'disp', q, 1.5) - .5) + .05 * (fbm(q, .12, 32, 3) - .5) + .05 * np.abs(np.sin(x * 7 + 3 * fbm(q, .8, 33, 3)))
    gy = y - np.sign(y - c) * cut * out
    mesh('ground', np.stack([x, gy, z], 1), f, [M['mud']], attrs={'steep': trench(x, y), 'pat': fbm(p, 2.3, 11, 3)})
    # water: where the ground is lower than this
    n = 260; X_, Y_ = np.meshgrid(np.linspace(-60, 60, n), np.concatenate([np.linspace(-3, 6, n // 2), np.linspace(6.1, 90, n - n // 2)])); x, y = X_.ravel(), Y_.ravel()
    i = np.arange(len(x)).reshape(X_.shape); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    z = np.where(trench(x, y) > .01, -1.50, -.075); f = f[np.ptp(z[f], axis=1) < .01]; mesh('water', np.stack([x, y, z], 1), f, [M['water']])
    # behind it all: a low black ridge with broken trees
    x = np.linspace(-90, 90, 400); h = 2.2 + 4 * fbm(np.stack([x, x * 0], 1), 40, 3, 4); v = np.concatenate([np.stack([x, x * 0 + 92, x * 0 - 2], 1), np.stack([x, x * 0 + 96, h], 1)]); i = np.arange(399); mesh('ridge', v, np.stack([i, i + 1, i + 401, i + 400], 1), [M['black']])

# ---- things that fly: worked out from when they were thrown ----
def bases(k=7):
    out = []
    for i in range(k): v, f, m = Pile().ball((1, .8, .65), (0, 0, 0), 3, 0, (i, i * 2, 0), .8, i).done(); out.append((v, f))
    return out
BASE = None
def throw(name, mats, t, rows, floor=True, drag=.35, squash=1.):
    """rows: t0, position, speed, size, spin"""
    global BASE
    BASE = BASE or bases(); V, F, W, RS, n = [], [], [], [], 0
    for i, (t0, p, v, s, w) in enumerate(rows):
        a = t - t0
        if a < 0 or a > 4: continue
        e = math.exp(-drag * a); q = p + v * (1 - e) / drag + G9 * a * a * .5 * (1 - .12 * drag * a); u = v * e + G9 * a * (1 - .2 * drag * a)
        if floor and q[2] < -.1 and a > .1: continue
        b, f = BASE[i % len(BASE)]; r = w * a; ca, sa, cb, sb = math.cos(r), math.sin(r), math.cos(r * .7 + i), math.sin(r * .7 + i)
        R = np.array([[ca, -sa, 0], [sa, ca, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, cb, -sb], [0, sb, cb]])
        x = b @ R.T * s
        if squash != 1: d = u / (np.linalg.norm(u) + 1e-6); x = x + np.outer(x @ d, d) * (squash - 1)
        V.append(x + q); W.append(np.broadcast_to(u, x.shape)); F.append(f + n); RS.append(b + i); n += len(b)
    if V: return mesh(name, np.concatenate(V), np.concatenate(F), mats, vel=np.concatenate(W), rest=np.concatenate(RS))
    o = bpy.data.objects.get(name)
    if o: bpy.data.objects.remove(o)
def make_throws():
    r = np.random.default_rng(12); mud, wat = [], []
    size = lambda a, b: a * (b / a) ** (r.random() ** 2.2)
    # off the tracks, all the way
    for i in range(1500):
        t0 = r.uniform(.8, 6.0); y = float(nose(t0)); s = r.choice([-1, 1]); q = r.random()
        if q < .45: p = np.array([TANK_X + s * (MO.TX + r.uniform(-.3, .3)), y + r.uniform(-.1, .5), r.uniform(.3, 1.0)]); v = np.array([s * r.normal(.6, .9), -r.uniform(1, 6.), r.uniform(.6, 4.6)])
        else: p = np.array([TANK_X + s * (MO.TX + r.uniform(-.3, .3)), y + 6.6, r.uniform(.2, 1.1)]); v = np.array([r.normal(0, 1.4), r.uniform(1, 7), r.uniform(1, 6)])
        mud.append((t0, p, v, size(.006, .05), r.uniform(-14, 14)))
    # the edge breaks under it, and when it comes down on our side
    for t0, y, n, k in ((3.02, 3.4, 300, .9), (3.16, 3.0, 420, 1.), (3.28, 2.6, 520, 1.1), (3.42, 1.9, 420, 1.), (3.6, 1.5, 260, .8), (4.10, -1.7, 520, 1.15), (4.2, -1.9, 260, .8)):
        for i in range(int(n * 2.2)):
            s = r.choice([-1, 1, 1]); p = np.array([TANK_X + s * (MO.TX + r.uniform(-.55, .5)), y + r.uniform(-.4, .4), r.uniform(.05, .5)]); v = np.array([s * abs(r.normal(.8, 1.3)) + .5 * (s > 0), -abs(r.normal(1.4, 1.5)), abs(r.normal(2.4, 1.5))]) * k
            mud.append((t0 + r.uniform(0, .16), p, v, size(.007, .13), r.uniform(-12, 12)))
            if i % 2 == 0: wat.append((t0 + r.uniform(0, .16), p, v * r.uniform(.9, 1.5), size(.003, .012), 0))
    # the shell
    for i in range(2400):
        a = r.uniform(0, 2 * math.pi); e = r.uniform(.45, 1.5); u = r.uniform(5, 25) * (.5 + .5 * math.sin(e)); v = np.array([math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)]) * u
        mud.append((T_SHELL + r.uniform(0, .05), SHELL + [r.normal(0, .5), r.normal(0, .5), .2], v, size(.014, .19), r.uniform(-18, 18)))
    for i in range(520): # it drips from the wash of the drone
        t0 = T_DRONE + r.uniform(.12, .5); m = drone_m(t0).translation; wat.append((t0, np.array(m) + r.normal(0, .12, 3), np.array([r.normal(0, 1.6), r.normal(-3.5, 2), r.uniform(-3, .6)]), size(.0025, .007), 0))
    return mud, wat
def rain(M, t, f):
    r = np.random.default_rng(1000 + f); n = int(E('RAIN', 9000)); C = np.array(cam_m(t).translation); d = r.random(n) ** .62 * 17 + .9
    x = C[0] + r.uniform(-1, 1, n) * d * .95; y = C[1] + d; z = C[2] + r.uniform(-.45, .75, n) * d; ok = z > -.05; x, y, z, d = x[ok], y[ok], z[ok], d[ok]; n = len(x)
    v = np.array([1.5, -1.0, -8.6]) + r.normal(0, .35, (n, 3)); L = v * max(SHUT, .4) / FPS * r.uniform(.8, 1.05, (n, 1)); w = np.clip(.00085 + .00016 * d, .0008, .0035)[:, None]
    p = np.stack([x, y, z], 1); s = np.cross(v, p - C); s /= np.linalg.norm(s, axis=1)[:, None]; q = np.stack([p - s * w * .5, p + s * w * .5, p + L + s * w * .5, p + L - s * w * .5], 1).reshape(-1, 3)
    mesh('rain', q, np.arange(n * 4).reshape(n, 4), [M['rain']], smooth=False)
    # where it strikes: small crowns of drops
    n = 1500; a = r.random(n) ** .7 * 9 + .4; x = C[0] + r.uniform(-1, 1, n) * a * .9; y = C[1] + a; z = np.maximum(ground(x, y), np.where(trench(x, y) > .01, -1.5, -.075)); V, F, k = [], [], 0; b, bf = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1.]]), np.array([[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]])
    for X0, Y0, Z0 in zip(x, y, z):
        h = r.random()
        for j in range(5): g = r.uniform(0, 6.28); e = .05 * h * r.uniform(.5, 1.2); V.append(b * r.uniform(.0012, .0034) + [X0 + math.cos(g) * e, Y0 + math.sin(g) * e, Z0 + .055 * math.sin(h * 3.0) * r.uniform(.4, 1.2)]); F.append(bf + k); k += 6
    mesh('crowns', np.concatenate(V), np.concatenate(F), [M['drop']])

# ---- what things are made of ----
def materials():
    M = {}
    def new(n): M[n] = None; m = Mat(n); M[n] = m.m; return m
    m = new('mud'); g = m.n('ShaderNodeNewGeometry').outputs['Position']; pat = m.attr('pat', 'Fac'); k = m.rng(pat, .35, .65)
    c = m.mix(k, m.img('brown_mud_rocks_01', 'diff', g, 1.9), m.img('mud_forest', 'diff', g, 2.6)); wall = m.attr('steep', 'Fac'); w = m.math('MAXIMUM', m.rng(wall, .02, .3), m.rng(m.n('ShaderNodeSeparateXYZ', {0: m.n('ShaderNodeNewGeometry').outputs['Normal']}).outputs[2], .80, .50))
    c = m.mix(w, c, m.mul(m.img('excavated_soil_wall', 'diff', g, 2.4), (.34, .29, .25, 1))); wet = m.noise(g, .9, 5); z = m.n('ShaderNodeSeparateXYZ', {0: g}).outputs[2]
    low = m.rng(z, .22, -.07); r = m.math('ADD', m.math('MULTIPLY', m.rng(wet, .35, .7), .34), .16); r = m.math('SUBTRACT', r, m.math('MULTIPLY', low, .10), clamp=True)
    c = m.mul(c, (.13, .112, .098, 1)); h = m.math('ADD', m.math('MULTIPLY', m.noise(g, 38, 6, .65), .6), m.math('MULTIPLY', m.img('brown_mud_02', 'disp', g, .9), 1.))
    r = m.math('MAXIMUM', r, m.math('MULTIPLY', w, .48))
    m.bsdf(Base_Color=c, Roughness=r, Normal=m.bump(h, .014, .8), Specular_IOR_Level=.5, Coat_Weight=m.math('MULTIPLY', m.math('SUBTRACT', 1., w), m.math('ADD', m.math('MULTIPLY', low, .6), .12)), Coat_Roughness=.07)
    m = new('water'); g = m.n('ShaderNodeNewGeometry').outputs['Position']; m.rings = None
    rip = m.noise(m.scale(g, (1, 1, 1)), 9, 2); v = m.n('ShaderNodeTexVoronoi', {'Vector': g, 'Scale': 11.}, feature='F1'); d = m.math('SINE', m.math('MULTIPLY', v.outputs['Distance'], 60.)); d = m.math('MULTIPLY', d, m.rng(v.outputs['Distance'], .5, .05))
    m.bsdf(Base_Color=(.020, .015, .010, 1), Roughness=.025, IOR=1.33, Specular_IOR_Level=.6, Normal=m.bump(m.math('ADD', m.math('MULTIPLY', rip, .8), m.math('MULTIPLY', d, .35)), .006, .55))
    m = new('black'); m.bsdf(Base_Color=(.006, .007, .008, 1), Roughness=1.)
    def iron(name, paint, pic, tint, metal, rough, muddy):
        m = new(name); p = m.attr('rest'); c = m.mul(m.img(pic, 'diff', p, 1.35), tint); big = m.noise(p, 1.7, 5); fine = m.noise(p, 16, 5, .65)
        e = m.n('ShaderNodeNewGeometry').outputs['Pointiness']; edge = m.rng(m.math('ADD', e, m.math('MULTIPLY', fine, .05)), .545, .60) if paint else None
        if paint: c = m.mix(m.math('MULTIPLY', edge, .75), c, (.11, .10, .09, 1))
        # rain has drawn dirt down over it, and the lower it is the more mud
        st = m.noise(m.scale(p, (9, 9, .55)), 1., 4); c = m.mul(c, m.mix(m.rng(st, .42, .68), (1, 1, 1, 1), (.42, .38, .33, 1)))
        z = m.n('ShaderNodeSeparateXYZ', {0: p}).outputs[2]; k = m.rng(m.math('ADD', m.math('MULTIPLY', z, -.55 * (1 if muddy < 1 else 0)), m.math('ADD', m.math('MULTIPLY', big, 1.1), m.math('MULTIPLY', fine, .55))), .52 - .32 * muddy, .74 - .32 * muddy)
        mudc = m.mul(m.img('brown_mud_02', 'diff', p, .8), (.34, .30, .26, 1)); c = m.mix(k, c, mudc); mh = m.math('MULTIPLY', k, m.math('ADD', .5, m.math('MULTIPLY', m.img('brown_mud_02', 'disp', p, .5), 1.4)))
        # drops and runs of water on it
        dr = m.n('ShaderNodeTexVoronoi', {'Vector': m.scale(p, (1, 1, .6)), 'Scale': 75.}).outputs['Distance']; drop = m.rng(dr, .30, .06)
        r = m.math('ADD', rough, m.math('MULTIPLY', fine, .22)); r = m.mix(k, r, m.math('ADD', .20, m.math('MULTIPLY', fine, .35)))
        n = m.bump(m.math('ADD', m.math('MULTIPLY', mh, 1.), m.math('ADD', m.math('MULTIPLY', fine, .10), m.math('MULTIPLY', drop, .10))), .022, .9)
        m.bsdf(Base_Color=c, Roughness=r, Metallic=m.math('MULTIPLY', metal, m.math('SUBTRACT', 1., k)), Normal=n, Coat_Weight=.55, Coat_Roughness=.09, Coat_Normal=m.bump(drop, .003, .6))
    iron('paint', 1, 'green_metal_rust', (.42, .44, .34, 1), 0., .36, .22); iron('steel', 0, 'rusty_metal_02', (.34, .30, .27, 1), .75, .30, .45); iron('track', 0, 'rusty_metal_02', (.30, .27, .25, 1), .8, .26, 1.0); iron('rubber', 0, 'metal_plate_02', (.05, .05, .05, 1), 0., .45, .55)
    def cloth(name, col, rough=.75, wetk=.25, sc=90):
        m = new(name); p = m.attr('rest'); b = m.noise(p, 5, 5); f = m.noise(p, sc, 3); c = m.mix(m.rng(b, .4, .62), (*[x * .55 for x in col], 1), (*col, 1)); m.bsdf(Base_Color=c, Roughness=rough, Normal=m.bump(m.math('ADD', f, m.math('MULTIPLY', m.noise(p, 14, 3), 2.)), .008, .6), Coat_Weight=wetk, Coat_Roughness=.25)
    cloth('canvas', (.050, .046, .032)); cloth('uni', (.040, .044, .034)); cloth('gear', (.026, .027, .022), .6, .35); cloth('skin', (.05, .035, .028), .5, .3); cloth('gun', (.012, .012, .013), .35, .5); cloth('wood', (.06, .045, .032), .7, .4, 40)
    m = new('bag'); p = m.attr('rest'); wv = m.math('ADD', m.math('SINE', m.math('MULTIPLY', m.n('ShaderNodeSeparateXYZ', {0: p}).outputs[0], 900.)), m.math('SINE', m.math('MULTIPLY', m.n('ShaderNodeSeparateXYZ', {0: p}).outputs[2], 900.))); b = m.noise(p, 3, 5); c = m.mix(m.rng(b, .4, .65), (.030, .024, .017, 1), (.075, .062, .044, 1)); m.bsdf(Base_Color=c, Roughness=.6, Coat_Weight=.35, Coat_Roughness=.2, Normal=m.bump(m.math('ADD', m.math('MULTIPLY', wv, .12), m.math('MULTIPLY', m.noise(p, 11, 4), 3.)), .010, .7))
    m = new('board'); p = m.attr('rest'); c = m.n('ShaderNodeHueSaturation', {'Color': m.mul(m.img('raw_plank_wall', 'diff', p, 1.4), (.17, .175, .175, 1)), 'Saturation': .45}).outputs[0]; m.bsdf(Base_Color=c, Roughness=.35, Coat_Weight=.4, Coat_Roughness=.12, Normal=m.bump(m.img('raw_plank_wall', 'disp', p, 1.4), .02, .8))
    m = new('glass'); m.bsdf(Base_Color=(.01, .014, .014, 1), Roughness=.04, Coat_Weight=1.)
    m = new('lamp'); m.glow((1., .90, .74), 420.); m.m.cycles.emission_sampling = 'NONE'; e = m.t.nodes[-1]; lp = m.n('ShaderNodeLightPath'); m.t.links.new(m.math('MULTIPLY', lp.outputs['Is Camera Ray'], 420.), e.inputs['Strength'])
    m = new('carbon'); p = m.attr('rest'); m.bsdf(Base_Color=(.012, .012, .013, 1), Roughness=.28, Coat_Weight=.8, Coat_Roughness=.05, Normal=m.bump(m.n('ShaderNodeTexChecker', {'Vector': p, 'Scale': 420.}).outputs[1], .0004, .5))
    m = new('plastic'); m.bsdf(Base_Color=(.018, .018, .019, 1), Roughness=.35, Coat_Weight=.6, Coat_Roughness=.1); m = new('wrap'); p = m.attr('rest'); m.bsdf(Base_Color=(.045, .045, .040, 1), Roughness=.30, Coat_Weight=.6, Normal=m.bump(m.noise(p, 70, 4), .002, .8)); m = new('led'); m.glow((.75, .9, 1.), 60.)
    m = new('prop'); a = m.n('ShaderNodeBsdfPrincipled', {'Base Color': (.03, .03, .032, 1), 'Roughness': .3}); tr = m.n('ShaderNodeBsdfTransparent'); x = m.n('ShaderNodeMixShader', {0: .16, 1: tr.outputs[0], 2: a.outputs[0]}); m.t.links.new(x.outputs[0], m.out.inputs[0])
    m = new('clod'); p = m.attr('rest'); m.bsdf(Base_Color=(.030, .022, .016, 1), Roughness=.62, Coat_Weight=.14, Coat_Roughness=.25, Normal=m.bump(m.noise(p, 3, 6, .7), .6, 1.))
    m = new('drop'); m.bsdf(Base_Color=(.8, .85, .9, 1), Roughness=.05, Transmission_Weight=.85, IOR=1.33)
    m = new('rain'); a = m.n('ShaderNodeBsdfTranslucent', {'Color': (.8, .86, .95, 1)}); b = m.n('ShaderNodeBsdfDiffuse', {'Color': (.8, .86, .95, 1)}); s = m.n('ShaderNodeAddShader', {0: a.outputs[0], 1: b.outputs[0]}); tr = m.n('ShaderNodeBsdfTransparent'); x = m.n('ShaderNodeMixShader', {0: .30, 1: tr.outputs[0], 2: s.outputs[0]}); m.t.links.new(x.outputs[0], m.out.inputs[0])
    m = new('flare'); m.glow((1., .93, .80), 1.); M['_flare'] = m
    # the air: thin fog everywhere, thicker low down and in drifts. One box, so it is quick
    m = new('air'); g = m.n('ShaderNodeNewGeometry').outputs['Position']; mp = m.n('ShaderNodeMapping', {'Vector': g, 'Scale': (.11, .10, .28)}); a = m.noise(mp.outputs[0], 1., 3, .58); z = m.n('ShaderNodeSeparateXYZ', {0: g}).outputs[2]; hh = m.rng(z, 9., .0, .16, 1.)
    d = m.math('MULTIPLY', m.rng(a, .44, .66), hh); y = m.n('ShaderNodeSeparateXYZ', {0: g}).outputs[1]; d = m.math('MULTIPLY', d, m.rng(y, 2., 13., .08, 1.)); d = m.math('ADD', m.math('MULTIPLY', d, .135), .0022)
    v = m.n('ShaderNodeVolumeScatter', {'Color': (.86, .88, .92, 1), 'Density': d, 'Anisotropy': .45}); m.t.links.new(v.outputs[0], m.out.inputs['Volume']); M['_air'] = mp
    # smoke of a thing: a ball of noise. Own space -1..1
    def smoke(name, col, an=.2):
        m = new(name); g = m.n('ShaderNodeTexCoord').outputs['Object']; mp = m.n('ShaderNodeMapping', {'Vector': g}); w = m.noise(mp.outputs[0], 1.5, 3.5, .62); r = m.n('ShaderNodeVectorMath', {0: g}, operation='LENGTH').outputs['Value']
        k = m.math('SUBTRACT', m.math('ADD', 1.05, m.math('MULTIPLY', m.math('SUBTRACT', w, .5), 3.6)), m.math('MULTIPLY', r, 1.35)); k = m.rng(k, .0, .75); D = m.n('ShaderNodeValue'); H = m.n('ShaderNodeValue')
        v = m.n('ShaderNodeVolumePrincipled', {'Color': (*col, 1), 'Density': m.math('MULTIPLY', k, D.outputs[0]), 'Anisotropy': an, 'Emission Color': (1., .36, .09, 1), 'Emission Strength': m.math('MULTIPLY', m.math('POWER', m.math('MAXIMUM', m.math('SUBTRACT', k, m.math('MULTIPLY', r, .55)), 0.), 2.), H.outputs[0])}); m.t.links.new(v.outputs[0], m.out.inputs['Volume']); M['_' + name] = (mp, D, H)
    for n, c in (('blast', (.20, .17, .14)), ('blast2', (.26, .24, .22)), ('dust', (.30, .26, .22)), ('exh', (.16, .16, .17)), ('trail', (.8, .8, .82))): smoke(n, c)
    return M

class Shot:
    def __init__(s):
        bpy.ops.wm.read_factory_settings(use_empty=True); s.sc = sc = bpy.context.scene; t0 = time.time()
        sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = int(E('SPP', 48)); c.use_adaptive_sampling = True; c.adaptive_threshold = float(E('NOISE', .03)); c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
        c.max_bounces = 5; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transmission_bounces = 4; c.volume_bounces = 0; c.transparent_max_bounces = 24; c.sample_clamp_indirect = 3; c.sample_clamp_direct = 0; c.caustics_reflective = c.caustics_refractive = False
        for k, v in (('volume_biased', True), ('volume_step_rate', float(E('STEP', 3))), ('volume_max_steps', int(E('STEPS', 48)))):
            if hasattr(c, k): setattr(c, k, v)
        w = int(E('W', 1920)); sc.render.resolution_x, sc.render.resolution_y = w, w * 9 // 16; sc.render.fps = FPS; sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = SHUT; sc.render.use_persistent_data = False
        sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'
        M = s.M = materials(); s.world(); build_ground(M); TM = [M[x] for x in ('paint', 'steel', 'rubber', 'canvas', 'glass', 'lamp', 'wood')]; s.track_mats = [M['track'] if x is M['steel'] else x for x in TM]
        s.hull = mesh('hull', *MO.tank_hull()[:2], TM, MO.tank_hull()[2]) if False else None
        np.random.seed(1); v, f, m = MO.tank_hull(); s.hull = mesh('hull', v, f, TM, m, rest=v, sharp=35); v, f, m = MO.tank_turret(); s.tur = mesh('turret', v, f, TM, m, rest=v + [0, 0, 1.4], sharp=35)
        s.parts = [MO.man_parts(i) for i in range(6)]; s.MM = [M[x] for x in ('skin', 'uni', 'gear', 'gun')]; v, f, m, s.props = MO.drone(); s.drone = mesh('drone', v, f, [M[x] for x in ('carbon', 'plastic', 'wrap', 'glass', 'led', 'prop')], m, rest=v, sharp=35)
        p = Pile()
        for q in s.props: p.cyl(.064, .002, q, n=40, bevel=0)
        v, f, m = p.done(); o = mesh('props', v, f, [M['prop']]); o.parent = s.drone
        s.mud, s.wat = make_throws(); s.props_of_war()
        cd = bpy.data.cameras.new('cam'); s.cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(s.cam); sc.camera = s.cam; cd.lens = 21; cd.sensor_width = 36; cd.dof.use_dof = True; cd.dof.aperture_fstop = 2.6; cd.clip_start = .02
        s.lights(); s.air(); print('built in', round(time.time() - t0, 1), 's', flush=True)
    def world(s):
        w = bpy.data.worlds.new('w'); s.sc.world = w
        if not w.node_tree: w.use_nodes = True
        t = w.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputWorld'); b = t.nodes.new('ShaderNodeBackground'); e = t.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(f'{ASSETS}/hdris/overcast_soil_puresky_2k.hdr'); h = t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .5
        x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[7].default_value = (.34, .52, .95, 1); t.links.new(e.outputs[0], h.inputs['Color']); t.links.new(h.outputs[0], x.inputs[6]); t.links.new(x.outputs[2], b.inputs[0]); b.inputs[1].default_value = float(E('SKY', .035)); t.links.new(b.outputs[0], o.inputs[0]); s.bg = b
    def lamp(s, name, kind, **kw):
        d = bpy.data.lights.new(name, kind); o = bpy.data.objects.new(name, d); s.sc.collection.objects.link(o)
        for k, v in kw.items(): setattr(d, k, v)
        return o
    def lights(s):
        s.fl = s.lamp('fl', 'POINT', color=(1., .92, .78), shadow_soft_size=.22); s.boom = s.lamp('boom', 'POINT', color=(1., .52, .20), shadow_soft_size=1.1)
        s.head = [s.lamp(f'h{i}', 'SPOT', color=(1., .90, .74), energy=1900, spot_size=math.radians(34), spot_blend=.8, shadow_soft_size=.07) for i in range(2)]
        s.far = s.lamp('far', 'POINT', color=(.86, .93, 1.), shadow_soft_size=1.8); s.far.location = (8.5, -8.5, 5.5) # another flare, far behind us
        # what the wet ground throws back at the tank: a low light for the tank alone
        s.key = s.lamp('key', 'POINT', color=(.90, .94, 1.), shadow_soft_size=.35); s.key.location = (3.4, -4.6, 1.1)
        L = bpy.data.collections.new('tank'); L.objects.link(s.hull); L.objects.link(s.tur); s.tank_only = L; s.key.light_linking.receiver_collection = L
        s.not_tank = N = bpy.data.collections.new('not_tank') # its own lamps do not light the gun
        for o in (s.hull, s.tur): N.objects.link(o)
        for q in N.collection_objects: q.light_linking.link_state = 'EXCLUDE'
        for h in s.head: h.light_linking.receiver_collection = N
        v, f, m = Pile().ball(.16, (0, 0, 0), 2).done(); s.star = mesh('star', v, f, [s.M['flare']]); s.star.visible_shadow = False
    def air(s):
        o = mesh('air', *Pile().box((120, 104, 40), (0, 47.6, 17.5), bevel=0).done()[:2], [s.M['air']], smooth=False); o.visible_shadow = True
        s.puffs = {}
        for n in ('blast', 'blast2', 'dust', 'exh', 'trail'): s.puffs[n] = mesh(n, *Pile().box((2.3, 2.3, 2.3), (0, 0, 0), bevel=0).done()[:2], [s.M[n]], smooth=False)
    def props_of_war(s):
        """free scanned things, CC0 from Poly Haven, and what the trench is held up by"""
        def load(name, at, rot, k=1.):
            a = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{ASSETS}/models/{name}/{name}_2k.gltf'); new = [o for o in bpy.data.objects if o not in a]; r = bpy.data.objects.new(name, None); s.sc.collection.objects.link(r)
            for o in new:
                if o.parent is None: o.parent = r
            r.location, r.rotation_euler, r.scale = at, rot, (k,) * 3; return r
        s.load = load; g = lambda x, y: float(ground(np.array([x]), np.array([y]))[0])
        for n, x, y, r, k in (('tree_stump_01', 6.4, 6.2, 2., .6), ('wooden_military_crate', 1.85, -1.55, .5, .8)):
            try: load(n, (x, y, g(x, y) - .05), (0, 0, r), k)
            except Exception as e: print('no', n, e)
        # posts and wire along the far edge
        p = Pile(); r = np.random.default_rng(3); tops = []
        for x in (-7.8, -5.3, .9, 3.3, 5.6, 8.1, 10.6):
            y = 3.2 + .25 * math.sin(x * 2); z = g(x, y); a, b = r.uniform(-.2, .2, 2); h = r.uniform(.75, 1.05); p.tube([(x, y, z - .2), (x + a * .5, y + b * .5, z + h * .5), (x + a, y + b, z + h)], [.045, .042, .036], 9); tops.append((x + a, y + b, z + h))
        for A, B in zip(tops, tops[1:]):
            if B[0] - A[0] > 4: continue
            for k in (.05, .35, .6):
                q = [np.array(A) * (1 - u) + np.array(B) * u - [0, 0, k + .13 * math.sin(math.pi * u)] for u in np.linspace(0, 1, 26)]; p.tube([c + [0, .012 * math.sin(i * 2.2), .012 * math.cos(i * 2.2)] for i, c in enumerate(q)], .0028, 5)
                for c in q[1::2]: p.tube([c + [-.01, -.018, -.02], c, c + [.01, .018, .02]], .0018, 4); p.tube([c + [.012, .016, -.02], c, c + [-.012, -.016, .02]], .0018, 4)
        v, f, m = p.done(); mesh('wire', v, f, [s.M['wood']], rest=v)
        # sandbags on the edge, wet and heavy, and boards that hold the wall
        p = Pile(); q = Pile()
        for x0, x1, rows in ((1.9, 6.6, 3), (-8.5, -5.2, 3), (1.7, 3.4, 1)):
            for j in range(rows):
                x = x0 + .22 * (j % 2) + j * .2
                while x < x1 - j * .25:
                    y = 1.72 + .10 * j + r.uniform(-.03, .03) + (.34 if rows == 1 else 0); p.ball((.27, .155, .085 + r.uniform(0, .02)), (x, y, max(g(x, y), .18) + .06 + j * .145 + r.uniform(-.012, .012)), 3, 0, (r.uniform(-.1, .1), r.uniform(-.10, .10), r.uniform(-.14, .14)), .16, int(r.integers(99))); x += .47 + r.uniform(-.02, .02)
        c = lambda x: -.12 + .22 * math.sin(x * .55 + 1) + .1 * math.sin(x * 1.7) + .86 * (1.02 + .1 * math.sin(x * .9))
        for x0 in np.arange(-9, 9.5, 1.5):
            q.tube([(x0, c(x0) - .10, -1.8), (x0 + r.uniform(-.05, .05), c(x0) - .02, .12 + r.uniform(-.1, .12))], .055, 10)
            for j in range(7):
                if r.random() < .10: continue
                a, b = c(x0) + .0, c(x0 + 1.5) + .0; q.box((1.56, .032, .185), (x0 + .75, (a + b) / 2 - .03 - r.uniform(0, .02), -1.42 + j * .205), (r.uniform(-.08, .08), r.uniform(-.018, .018), math.atan2(b - a, 1.5)), .006)
        v, f, m = p.done(); mesh('bags', v, f, [s.M['bag']], rest=v); v, f, m = q.done(); mesh('boards', v, f, [s.M['board']], rest=v, sharp=35)
        for i in range(26):
            x = r.uniform(-9, 9); y = r.uniform(2.2, 5.5) if i % 3 else r.uniform(-1.75, -1.5)
            if abs(x - TANK_X) < 2 or (y < 0 and abs(x) < 1.2): continue
            load('grass_medium_01', (x, y, g(x, y) - .02), (0, 0, r.uniform(0, 6)), r.uniform(.5, .95))
        for i, (x, y) in enumerate(((-4.2, 3.0), (5.0, 2.7))): load('dry_branches_medium_01', (x, y, g(x, y)), (0, .2, i * 2.), 1.)
    def men(s, t):
        e = .004
        for i, ((x0, y0), (x1, y1), t0, v, ph, k) in enumerate(MEN):
            L = math.hypot(x1 - x0, y1 - y0); a = math.atan2(-(x1 - x0), y1 - y0)
            def put(t):
                d = max(0., t - t0) * v; q = min(d / L, 1.); x, y = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q; z = float(ground(np.array([x]), np.array([y]), False)[0]); over = max(0., d - L) / v
                if over: x += -math.sin(a) * v * .8 * over; y += math.cos(a) * v * .8 * over - 1.5 * over; z += 1.0 * over - 4.9 * over * over # down into the trench
                c = .10 + .12 * math.sin(i * 2.); return MO.man(s.parts[k], MO.run_pose((ph + d / 2.45) % 1., .42 + .06 * i % .1, 1.05, crouch=c), Tr(x, y, z + .95) @ Z(a)), over, (x, y)
            (V, F, MM, RS), over, (x, y) = put(t); o = bpy.data.objects.get(f'man{i}')
            if over > .75 or t < t0 - .5:
                if o: bpy.data.objects.remove(o)
                continue
            mesh(f'man{i}', V, F, s.MM, MM, vel=(put(t + e)[0][0] - put(t - e)[0][0]) / (2 * e), rest=RS, sharp=50)
    def picture(s, f, out):
        sc, M, t = s.sc, s.M, f / FPS; T = lambda k: k / FPS; sc.frame_set(f); t0 = time.time()
        keys(s.hull, f, lambda k: tank_m(T(k))); keys(s.tur, f, lambda k: turret_m(T(k))); keys(s.cam, f, lambda k: cam_m(T(k))); keys(s.drone, f, lambda k: drone_m(T(k)))
        hid = t < T_DRONE - .3; s.drone.hide_render = hid; bpy.data.objects['props'].hide_render = hid
        e = .004
        def tr(t): v, F, m, r = MO.tracks(-float(nose(t))); Q = np.array(tank_m(t)); return v @ Q[:3, :3].T + Q[:3, 3], F, m, r
        v, F, m, r = tr(t); mesh('tracks', v, F, s.track_mats, m, vel=(tr(t + e)[0] - tr(t - e)[0]) / (2 * e), rest=r, sharp=35)
        o = bpy.data.objects['tracks']; o.name in s.tank_only.objects or s.tank_only.objects.link(o)
        s.men(t); throw('clods', [M['clod']], t, s.mud); throw('drops', [M['drop']], t, s.wat, squash=1.); rain(M, t, f)
        # light
        p, k = flare_p(t), flare_k(t); s.fl.location = s.star.location = p; s.fl.data.energy = 42000 * k; s.far.data.energy = 6500 * (.2 + .8 * k); s.key.data.energy = 6300 * (.15 + .85 * k); M['_flare'].t.nodes[-1].inputs['Strength'].default_value = 2600 * k; s.star.hide_render = k <= 0
        if t < T_FLARE: # it goes up as a spark
            a = t / T_FLARE; s.star.hide_render = False; s.star.location = (-10 + a, 40 - 2 * a, 3 + 23 * a ** .7); M['_flare'].t.nodes[-1].inputs['Strength'].default_value = 60; s.fl.location = s.star.location; s.fl.data.energy = 500
        q = t - T_SHELL; b = 0 if q < 0 else math.exp(-q * 9) + .10 * math.exp(-q * 2.2); s.boom.location = SHELL + [0, 0, .9 + 3 * max(0, q)]; s.boom.data.energy = 420000 * b
        for i, o in enumerate(s.head): keys(o, f, lambda k: tank_m(T(k)) @ Tr((-.72, .72)[i], 2.80, 1.40) @ X(math.pi / 2 - .035) @ Y((.04, -.03)[i]))
        M['_air'].inputs['Location'].default_value = (.05 * t + 3, .03 * t, -.03 * t)
        def puff(n, at, size, dens, heat=0., roll=0.):
            o = s.puffs[n]; mp, D, H = M['_' + n]; on = dens > 1e-3; o.hide_render = not on; o.location, o.scale = at, size; mp.inputs['Location'].default_value = (roll, roll * .4, -roll); D.outputs[0].default_value = dens; H.outputs[0].default_value = heat
        g = max(0., q); r = 1.2 + 3.9 * (1 - math.exp(-g * 3.4)) + .5 * g
        puff('blast', SHELL + [0, 0, r * .85], (r * .72, r * .72, r * 1.35), 0 if q < 0 else 5.5 / (1 + 1.6 * g), 90 * math.exp(-g * 6.5) if q >= 0 else 0, .35 * g)
        w = 1.5 + 10 * (1 - math.exp(-g * 2.2)); puff('blast2', SHELL + [0, 0, .7], (w, w, 1.0 + 1.3 * g), 0 if q < .02 else 1.5 / (1 + 2.0 * g), 0, .3 * g)
        y = float(nose(t)); puff('dust', (TANK_X, y + 9.0, 1.3), (4.6, 6.0, 2.8), .42 * float(ss(.2, 1.2, t)), 0, .5 * t); puff('exh', (TANK_X + 2.3, y + 6.8, 2.2), (2.4, 4.0, 2.5), .26, 0, .8 * t)
        a = max(0., t - T_FLARE); puff('trail', p + [.2, 0, 1.6 + .4 * a], (.7 + .2 * a, .7 + .2 * a, 1.7 + .5 * a), .5 * k, 0, .3 * t)
        d = s.cam.data.dof; near = 3.2 + 3.5 * float(ss(3.2, .5, t)) + 2.5 * float(ss(5.0, 6.2, t)); d.focus_distance = near
        sc.render.filepath = f'{out}/{f:04d}.exr'; a = time.time(); bpy.ops.render.render(write_still=True); print(f'picture {f}: set up {a - t0:.0f} s, drawn {time.time() - a:.0f} s', flush=True)

if __name__ == '__main__':
    out, want = sys.argv[1], sys.argv[2].split(':'); os.makedirs(out, exist_ok=True); w = [int(x) for x in want]; S = Shot(); L = [w[0]] if len(w) == 1 else range(w[0], w[1], w[2] if len(w) > 2 else 1)
    if E('BLEND'): bpy.ops.wm.save_as_mainfile(filepath=E('BLEND'))
    for f in L:
        if os.path.exists(f'{out}/{f:04d}.exr') and not E('AGAIN'): continue
        S.picture(f, os.path.abspath(out))
    sys.stdout.flush(); os._exit(0)
