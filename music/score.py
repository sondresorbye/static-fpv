#!/usr/bin/env python3
"""STATIC opening film, full score, 60.334 s, 128 bpm, in the character of sketch B.
Usage: python3 score.py out.wav     (needs music.py beside it, python3 + numpy)

To change it: BLOWS holds the film hits (exact seconds), HOLES the silences, and
each part of the film is one block in parts(). Step = 1/16 note, 16 steps a bar,
bar 0 starts at the drop. Drums and riff within 70 ms of a blow move onto it.
"""
import sys
from multiprocessing import Pool
import numpy as np
import music as M
from music import SR, TAU, n_, put, curve, hz, db

LENGTH, DROP, CUT = 60.334, 5.0, 40.10       # after CUT there is nothing at all
STEP = 60 / 128 / 4
DUR = CUT + .1                               # rendered length, padded to LENGTH
ROOT = 43                                    # G

# film hits: time, size
BLOWS = [(5.0, 1.15), (5.94, .95), (6.89, 1.6),
         (12.97, .7), (13.67, .7), (14.38, .75), (15.31, .8), (16.27, 1.05), (17.19, 1.05),
         (18.41, .75), (19.06, .75), (19.53, .8), (20.94, .9),
         (22.81, .9), (23.75, .9), (24.22, .9), (25.16, 1.0), (25.625, 1.0)]
HOLES = [(7.6, 8.5), (CUT, DUR)]             # everything muted, tails too
FULL = [(12.5, 16.25), (18.125, 21.875), (25.625, 28.43), (34.07, 37.81)]   # -11 LUFS here


def T(bar, s=0): return DROP + (bar * 16 + s) * STEP

def snap(t):
    for b, _ in BLOWS:
        if abs(t - b) < .07: return b
    return t


def parts():
    """Returns kicks, hits (time, vel, sound, pan) and riffs {name: notes}."""
    r = ROOT; K, H = [], []; R = dict(main=[], held=[], hunter=[], home=[], under=[])
    def kicks(bar, pat, v=1.0):
        K.extend((T(bar, i), v * {'x': 1, 'o': .6}[c]) for i, c in enumerate(pat) if c in 'xo')
    def hits(bar, pat, snd, v, pan=0.0):
        H.extend((T(bar, i), v * {'x': 1, 'o': .6}[c], snd, pan) for i, c in enumerate(pat) if c in 'xo')
    def riff(name, bar, notes, o=1.0):
        # note: step, length, semitones, velocity, filter opening Hz, decay, slide from
        for (s, ln, m, v, e, d, fr) in notes:
            R[name].append((T(bar, s), ln * STEP, r + m, v, e * o, d, None if fr is None else r + fr))
    def short(name, bar, seq, o=1.0, accents=(), ln=.72):
        riff(name, bar, [(s, 1.45 if s in accents else ln, m, 1 if s in accents else .84,
                          2300 if s in accents else 1150, .11 if s in accents else .05, None) for s, m in seq], o)
    clang = M.metal(211, .09, 13, ring=143); thin = M.metal(523, .045, 18, lo=2800)
    slam = M.metal(97, .2, 33, ring=71, lo=180, hard=4)
    hat, oh = M.hat(.013, 14), M.hat(.045, 15)

    # 5.0 the drop: only blows and torn off answers, then the hole, then a pick up
    riff('main', 0, [(0, 3.2, 0, 1, 2700, .25, None), (4, .7, 0, .85, 1300, .05, None), (6, .7, 0, .85, 1300, .05, None),
                     (8, 2.6, 1, 1, 2500, .2, None), (12, .7, 0, .85, 1500, .05, None), (14, 1.2, -2, .9, 1500, .08, None)])
    kicks(1, '..............xx')
    short('main', 1, [(14, 0), (15, 1)], 1.4)

    # 8.75 wide view over the enemy: steady march, the riff only breathes between the kicks
    for b in (2, 3):
        kicks(b, 'x...x...x...x...')
        m = (0, 0, 0, 3) if b == 2 else (0, 0, 1, -2)
        riff('main', b, [(2 + 4 * i, 1.9, m[i], .9, 700 + 180 * i, .2, None) for i in range(4)])
        hits(b, '............x...', slam, .45, .2)
    hits(3, '.........x.x.xxx', thin, .3, -.4)

    # 12.5 first flight: full drive
    one = [(0, 0), (2, 0), (3, 0), (5, 0), (7, 1), (10, 0), (11, 0), (14, 3)]
    two = [(0, 0), (2, 0), (3, 0), (5, 0), (7, 1), (9, 0), (10, 12), (13, -2), (14, -2)]
    for b, q in ((4, one), (5, two)):
        kicks(b, 'x...x...x...x...'); short('main', b, q, 1.15, (3, 7, 14))
        hits(b, '....x.......x...', clang, .75, -.12); hits(b, '..x...x...x...x.', oh, .3, .15)
        hits(b, '......x........x', thin, .3, .5)

    # 16.25 the tank burns: half time, one long roar falling
    riff('main', 6, [(0, 6.6, 0, 1, 2900, .45, 12), (8, 5.2, -2, 1, 2600, .4, 1), (14, .6, 0, .9, 1800, .05, None), (15, .6, 0, .9, 1800, .05, None)])
    kicks(6, '..............ox')

    # 18.125 second flight: harder, riff higher and denser
    a = [(0, 0), (1, 0), (3, 3), (4, 0), (6, 0), (7, 0), (9, 3), (10, 1), (12, 0), (13, 0), (15, 6)]
    c = [(0, 0), (1, 0), (3, 3), (4, 0), (6, 0), (7, 0), (8, 12), (10, 0), (11, 6), (13, 5), (14, 3), (15, 1)]
    for b, q in ((7, a), (8, c)):
        kicks(b, 'x...x..ox...x.o.' if b == 7 else 'x...x...x...x.xx'); short('main', b, q, 1.4, (3, 9, 15))
        hits(b, '....x.......x..x', clang, .85, .12); hits(b, '..x...x...x...x.', oh, .32, .15)
        hits(b, 'oxoooxoooxoooxoo', hat, .24, -.35); hits(b, '...x......x.....', thin, .32, .5)

    # 21.875 alone in the trench: kick and one held snarl, nothing else
    R['held'] = [(T(9), 15.6 * STEP, r, 1, 900, 2.2, None), (T(10), 15.2 * STEP, r + 1, 1, 1300, 2.6, r)]
    kicks(9, 'x...x...x...x...'); kicks(10, 'x...x...x...x...')

    # 25.625 third flight, the peak: everything on
    p = [(0, 0), (1, 0), (2, 12), (3, 0), (5, 0), (6, 3), (8, 0), (9, 0), (10, 12), (11, 1), (13, 6), (14, 5), (15, 3)]
    for b, q in ((11, p), (12, [x for x in p if x[0] < 6] + [(6, 13), (7, 13)])):
        kicks(b, 'x...x.x.x...x.x.' if b == 11 else 'x...x.xx'); short('main', b, q, 1.7, (2, 6, 10, 13))
        hits(b, '....x..x....x..x'[:16 if b == 11 else 8], clang, 1.0, -.1); hits(b, '..x...x...x...x.'[:16 if b == 11 else 8], oh, .42, .15)
        hits(b, 'oxoxoxoxoxoxoxox'[:16 if b == 11 else 8], hat, .3, -.35); hits(b, '...x..x...x..x..'[:16 if b == 11 else 8], thin, .4, .5)

    # 28.44 red light, the hunter: half time, the riff alone, slow and close
    B = 12.5
    hunter = [[(0, 3.4, 0), (6, 1.5, 0), (10, 3.6, 1)], [(0, 3.4, 0), (6, 1.5, 0), (10, 2.2, -2), (13, 1.2, 0)],
              [(0, 3.4, 0), (5, 1.4, 0), (8, 1.4, 1), (11, 1.4, 1), (13, 2.6, 3)]]
    R['under'] = [(T(B + i), 15.9 * STEP, r + (0, 0, 1)[i], .3, 260 + 90 * i, 3, None) for i in range(3)]    # it never rests
    for i, q in enumerate(hunter):
        riff('hunter', B + i, [(s, ln, m, .95, 800 + 260 * i, .3, None) for s, ln, m in q])
        kicks(B + i, 'x.........o.....' if i < 2 else 'x.......o.......', .8)
        hits(B + i, '........x.......', slam, .4, 0); hits(B + i, '...x..x....x..x.', thin, .1, .5 - i * .5)

    # 34.06 flying home: full drive again under a riser
    B = 15.5
    h1 = [(0, 0), (2, 0), (3, 7), (5, 0), (6, 0), (8, 5), (10, 0), (11, 3), (13, 0), (14, 1)]
    h2 = [(0, 0), (2, 0), (3, 7), (5, 0), (6, 0), (8, 8), (10, 0), (11, 7), (13, 5), (14, 6), (15, 6)]
    for b, q in ((B, h1), (B + 1, h2)):
        kicks(b, 'x...x...x...x...' if b == B else 'x...x...x...x.xx'); short('home', b, q, 1.3 if b == B else 1.7, (3, 8, 11))
        hits(b, '....x.......x...', clang, .8, .1); hits(b, '..x...x...x...x.', oh, .34, .15); hits(b, 'oxoooxoooxoooxoo', hat, .22, -.35)

    # 37.81 still building over broken drums, cut dead at 40.10
    B = 17.5
    kicks(B, 'x..x..x...x..x.x'); kicks(B + 1, 'xxxx')
    short('home', B, [(0, 0), (1, 0), (3, 1), (4, 1), (6, 3), (7, 3), (8, 3), (10, 5), (11, 5), (13, 6), (14, 6), (15, 6)], 1.9, (3, 6, 10, 13))
    riff('home', B + 1, [(0, 4, 12, 1, 3400, .6, 7)])
    hits(B, '..x..x..x.x.xxxx', clang, .7, -.2); hits(B, 'oxoxoxoxoxoxoxox', hat, .3, .35); hits(B + 1, 'xxx', clang, .9, .2)

    # line up with the film
    K = sorted({snap(t): v for t, v in K if not any(abs(t - b) < .07 for b, _ in BLOWS)}.items())
    H = [(snap(t), v, s, q) for t, v, s, q in H]
    for k in R: R[k] = sorted((snap(x[0]),) + tuple(x[1:]) for x in R[k])
    return K, H, R


PARAM = dict(main=dict(drive=5, fold=.3, base=200, q=5.5, detune=-28),
             home=dict(drive=5.5, fold=.35, base=220, q=5.5, detune=-28, seed=6),
             held=dict(drive=7, fold=.45, base=210, q=6, detune=-30, beat=16, wobble=12, seed=7),
             under=dict(drive=3, fold=.2, base=150, q=3, detune=-40, beat=40, wobble=20, seed=9),
             hunter=dict(drive=6, fold=.4, base=170, q=5, detune=-40, beat=24, wobble=16, seed=8, glide=.03))

def render(job):
    """One motor part, rendered only over its own stretch of time."""
    name, notes = job
    a = notes[0][0] - .02; b = max(x[0] + x[1] for x in notes) + .05
    x = M.motor([(q[0] - a,) + tuple(q[1:]) for q in notes], b - a, **PARAM[name])
    return a, np.array([M.shape(c, lambda u: 1.1 * np.tanh(u / 1.1)) for c in x])

def blow(size, seed):
    """Film hit: kick, falling boom, torn metal, splinters."""
    x = np.zeros((2, n_(.4 + 1.1 * size)))
    k = M.kick(46, 230, .15 + .07 * size, 4, .9, seed); bm = M.boom(38, .16 + .22 * size ** 2)
    m = M.metal(88 + 9 * (seed % 5), .1 + .14 * size, seed, ring=61, lo=150, hard=4); cr = M.crash(.05 + .14 * size, seed)
    for c in (0, 1): put(x[c], 0, k, 1.25); put(x[c], 0, bm, .5 * size); put(x[c], 0, m, .6); put(x[c], 0, cr[c], .4)
    f = n_(.05); x[:, -f:] *= np.linspace(1, 0, f)
    return x * (.75 + .3 * size)

def riser(a, b):
    """Air and an in tune glass tone climbing; most of it above the voice band."""
    n = n_(b - a); t = np.arange(n) / SR; u = t / (b - a); out = []
    for s in (0, 1):
        z = np.random.default_rng(70 + s).standard_normal(n)
        lo, hi = M.fgain(z, M.chain(M.hp(3000, 2), M.lp(4500, 2))), M.fgain(z, M.chain(M.hp(6000, 2), M.lp(12000, 2)))
        p = np.cumsum(hz(79 + 12 * u ** 1.3 + (.07 if s else -.07))) / SR
        tone = sum(np.sin(TAU * p * h) / h for h in (1, 2.01, 4.03, 5.4)) * (.6 + .4 * np.sin(TAU * np.cumsum(4 + 12 * u) / SR))
        out.append((lo * (1 - u) + hi * u) * .9 * u ** 1.5 + .16 * tone * u ** 2)
    return np.array(out)

def master(st, target=-11.0):
    mid, side = st.mean(0), M.fgain((st[0] - st[1]) / 2, M.hp(220, 3))
    mid = M.fgain(mid, M.chain(M.hp(27, 3), M.bell(1400, -2, .8)))
    out = np.array([mid + side, mid - side])
    knee = lambda u: np.where(np.abs(u) < .5, u, np.sign(u) * (.5 + .5 * np.tanh((np.abs(u) - .5) / .5)))
    for _ in range(4):
        now = 10 * np.log10(np.mean([10 ** (M.lufs(out, a, b) / 10) for a, b in FULL]))
        out = M.limiter(np.array([M.shape(c * db(target - now), knee) for c in out]))
    return out

def build():
    K, H, R = parts(); n = n_(DUR); rng = np.random.default_rng(5)
    with Pool(3) as p: motors = p.map(render, list(R.items()), chunksize=1)
    g = M.duck(K, DUR, .85, .1) * M.duck([(t, 1) for t, _ in BLOWS], DUR, .95, .15)
    mot = np.zeros((2, n))
    for (a, x) in motors:
        for c in (0, 1): put(mot[c], a, x[c])
    # riff level through the film; the two voice lines at 31.0 and 35.0 get a little air
    lev = curve([(5, .8), (8.74, .8), (8.75, .62), (12.49, .66), (12.5, .82), (18.12, .85), (18.125, .93), (21.87, .95), (21.875, .5), (25.62, .68),
                 (25.625, 1.08), (28.43, 1.08), (28.44, .72), (30.9, .75), (31.05, .58), (33.85, .6), (34.0, .75), (34.06, .92), (34.9, .92), (35.05, .78),
                 (36.4, .78), (36.6, .95), (CUT, 1.1)], n)
    # a short breath before every blow, so it lands in air
    air = np.ones(n)
    for t, _ in BLOWS[1:]: air[n_(t - .05):n_(t)] = np.linspace(1, 0, n_(t) - n_(t - .05)) ** 2
    mot *= g * lev * air
    sub = M.subline([(a, b, m - 12, v) for k in R if k != 'under' for (a, b, m, v, *_) in R[k]], DUR) * g
    kb = np.zeros(n); k = M.kick(48, 210, .135, 3, .6)
    for t, v in K: put(kb, t, k, v)
    mb, send = np.zeros((2, n)), np.zeros(n)
    for t, v, s, pan in H:
        v *= rng.uniform(.9, 1.05)
        put(mb[0], t, s, v * (1 - max(0, pan))); put(mb[1], t, s, v * (1 + min(0, pan))); put(send, t, s, .5 * v)
    bb = np.zeros((2, n))
    for i, (t, size) in enumerate(BLOWS):
        x = blow(size, 50 + i)
        if i + 1 < len(BLOWS):                                  # ring out before the next one
            j = n_(BLOWS[i + 1][0] - t); f = n_(.05)
            if j < x.shape[1]: x = x[:, :j]; x[:, -f:] *= np.linspace(1, 0, f) ** 2
        for c in (0, 1): put(bb[c], t, x[c])
        put(send, t, x.mean(0), .35 * size)
    # cold tones in tune: a wide pad for the view, thinner under the flights, gone when she is alone
    t = np.arange(n) / SR; cold = np.zeros((2, n))
    for i, (semi, a) in enumerate(((24, .8), (36, 1), (39, .5), (48, .4), (61, .15))):
        for c, d in ((0, .9985), (1, 1.0015)): cold[c] += a * np.sin(TAU * hz(ROOT - 12 + semi) * d * t + i)
    cold *= curve([(5, 0), (8.6, 0), (9.5, 2.2), (12.3, 3.2), (12.5, .5), (18.1, .6), (21.86, .8), (21.875, 0), (25.62, 0), (25.63, 1.5),
                   (28.42, 1.8), (28.44, 0), (34.06, 0), (34.1, .6), (CUT, 1.8)], n) * (.35 + .65 * g)
    out = np.array([kb * 1.5 + sub * .2] * 2) + mot * .95 + mb * .95 + bb + cold * .022
    r0 = 34.0625; rs = riser(r0, CUT)
    for c in (0, 1): put(out[c], r0, rs[c] * g[n_(r0):n_(r0) + rs.shape[1]], .16)
    send += mot.mean(0) * .05
    out += np.array([M.conv(send, h) for h in M.room(.34, 63)]) * .22
    out[:, :n_(DROP)] = 0
    mute = np.ones(n)
    for a, b in HOLES:
        i, j = n_(a), n_(b); f = n_(.03 if a < 30 else .002); mute[i:j] = 0; mute[i - f:i] = np.linspace(1, 0, f)
    out *= mute
    # calm: the trembling grows, ticks stay out of the spoken line as far as possible
    m = n_(6); ticks = [(.35, .5), (2.7, .15), (4.2, .25), (4.45, .35), (4.7, .7)]
    cd, cs = M.calm(6, ROOT - 12, 83, 13, ticks, ROOT)
    cd += np.array([M.conv(cs, h) for h in M.room(2.4, 103, .03, 3200, 180)]) * .5
    out[:, :m] += cd * curve([(0, .55), (3, .7), (4.7, 1.15), (4.8, 1.15), (4.86, 0), (6, 0)], m) * .5
    out = master(out); out[:, n_(CUT):] = 0
    full = np.zeros((2, n_(LENGTH))); full[:, :n] = out[:, :n]
    return full

if __name__ == '__main__':
    M.write(sys.argv[1], build())
