#!/usr/bin/env python3
"""STATIC opening film, full score with the sound of sketch B2. 67.8 s, 124.444 bpm.
Usage: python3 score2.py out.wav      also writes out_drums/_bass/_metal/_air.wav
Needs b2.py, music.py and samples/ beside it, python3 + numpy, ffmpeg.

To change it: PART holds where each part starts (in beats after the drop at 6.0 s),
BLOWS the film hits in exact seconds, HOLES the silences, VOICES where to make room.
Stems are 32 bit float and sum exactly to the mix before the final soft clip and limiter.
"""
import subprocess, sys
from multiprocessing import Pool
import numpy as np
import b2
import music as M
from b2 import RNG, bass_low, bass_middle, comp, concrete, decay, eq, follow, jit, kick, put2, pump, reverb, sat, scream, smp, vary
from music import SR, TAU, bell, chain, curve, db, fgain, hp, hz, lp, n_, put, shape, smooth_noise

LENGTH, DROP, CUT = 67.8, 6.0, 44.93
BEAT = 13.5 / 28; STEP = BEAT / 4
DUR = 46.0; N = n_(DUR); b2.N = N                # rendered part; silence after CUT
R = 43                                           # G
PART = dict(drop=0, wide=8, hands=14, one=16, burn=22, face=26, two=28, hits=34, behind=38, dive=40, turn=44, won=48, hunter=56, home=68, broken=76)

# seconds, size
BLOWS = [(6.0, 1.05), (6.96, .9), (7.93, 1.35), (13.90, .5), (14.49, .5), (15.06, .55), (15.64, .55), (16.61, 1.1), (17.57, 1.1),
         (19.64, .55), (20.08, .55), (20.95, .6), (21.62, .6), (22.39, 1.1), (23.36, 1.3), (25.43, .6), (25.96, .6), (26.49, .65), (27.21, 1.6), (28.18, .95)]
HOLES = [(8.6, 9.5), (CUT, DUR)]
VOICES = [(10.4, 12.1), (35.6, 38.5), (39.7, 41.0)]        # the riff steps back here
FULL = [(13.71, 16.6), (19.5, 22.38), (25.29, 27.2), (41.1, 42.6)]       # loudness is set here


def T(part, s=0): return DROP + PART[part] * BEAT + s * STEP
def snap(t):
    for b, _ in BLOWS:
        if abs(t - b) < .045: return b
    return t


# ---------------------------------------------------------------- notes
def score():
    K, B = [], dict(riff=[], up=[], hunter=[], home=[])
    def kicks(part, pat, v=1.0, off=0):
        K.extend((T(part, off + i), v * {'x': 1, 'o': .6}[c]) for i, c in enumerate(pat) if c in 'xo')
    def add(name, part, notes):
        for s, ln, m, v, op, sh, *fr in notes:
            t = T(part, s)
            B[name].append((snap(t), min(ln * STEP * RNG.uniform(.96, 1.02), CUT - t), R + m, min(1, v * vary(.5)), op * RNG.uniform(.93, 1.07), sh, R + fr[0] if fr else None))
    gh = lambda *ss: [(s, .55, m, .55, 750, 'pluck') for s, m in ss]

    # 6.0 the drop: blow, answer, blow, answer, biggest blow, hole
    add('riff', 'drop', [(0, 3.2, 0, 1, 2300, 'wow'), (4, .8, 0, .8, 1300, 'pluck'), (6, .8, 0, .8, 1300, 'pluck'), (8, 3.4, 3, 1, 2500, 'growl4'), (13, 2.2, 1, 1, 2300, 'wow'), (30, .7, 0, .9, 1800, 'pluck'), (31, .7, 1, .9, 2200, 'pluck')])
    kicks('drop', 'xx', 1, 30)
    # 9.86 the enemy, wide: a march, the bass only breathes between the kicks
    kicks('wide', 'x...x...x...x...x...x...')
    add('riff', 'wide', [(2 + 4 * i, 1.8, m, .9, 700 + 130 * i, 'wow') for i, m in enumerate((0, 0, 7, 3, 1, 1))])
    # 12.75 her hands: no kick, a tight whispering pulse
    add('riff', 'hands', [(i, .5, 0 if i < 6 else 1, .42 + .03 * i, 330 + 70 * i, 'pluck') for i in range(7)])
    # 13.71 first flight: the hook
    kicks('one', 'x...x...x...x...x...x...')
    add('riff', 'one', [(0, 2.6, 0, 1, 2400, 'growl4'), (3, 2.0, 7, .95, 2000, 'wow'), *gh((5, 0)), (6, 3.0, 3, 1, 2500, 'wow'), (10, 3.4, 1, 1, 2600, 'growl3'), *gh((14, 0), (15, 0)),
                        (16, 2.5, 0, 1, 2600, 'wow'), (19, 1.8, 7, 1, 2300, 'growl4'), (22, 1.7, 3, 1, 2700, 'growl6')])
    # 16.61 the tank burns: half time, long falling roars
    add('riff', 'burn', [(0, 6.6, 0, 1, 2900, 'growl3', 12), (8, 5.4, -4, 1, 2700, 'growl3', 1), (14, 1.6, -2, .8, 1300, 'wow')])
    # 18.54 her face: only a heart
    K.extend([(T('face'), .38), (T('face', 1.6), .24), (T('face', 5.0), .38)])
    # 19.50 second flight: harder, more notes, an octave on top
    kicks('two', 'x...x..ox...x...x.o.x.o.')
    q = [(0, 1.7, 0, 1, 2900, 'wow'), (2, .8, 0, .7, 1400, 'pluck'), (3, 1.9, 7, 1, 2600, 'growl4'), *gh((5, 0)), (6, 1.8, 3, 1, 3000, 'growl6'), *gh((8, 0), (9, 0)), (10, 2.7, 1, 1, 3000, 'growl4'), *gh((13, 0), (15, 0)), (14, .8, -2, .9, 1800, 'pluck'),
         (16, 1.7, 0, 1, 3000, 'wow'), (18, .8, 0, .7, 1600, 'pluck'), (19, 1.8, 7, 1, 2900, 'growl6'), (21, .8, 3, .9, 2600, 'pluck'), (22, 1.7, 6, 1, 3200, 'growl6')]
    add('riff', 'two', q); add('up', 'two', [(s, l, m + 12, v, o, f) for s, l, m, v, o, f in q if v > .85])
    # 22.39 two hits side by side: one roar thrown from the first to the second
    kicks('hits', 'x.......x...x.x.')
    add('riff', 'hits', [(2, 5, 0, 1, 2800, 'growl6', 7), (10, 5.6, 3, 1, 3200, 'growl6', -5)])
    # 24.32 her from behind: one held snarl opening up
    add('riff', 'behind', [(0, 7.4, 0, .8, 1500, 'rise')])
    # 25.29 the dive: everything, climbing by half steps
    kicks('dive', 'x...x...x...x.xx')
    q = [(i * 2, 1.6 if i % 2 == 0 else .9, m, 1, 2700 + 180 * i, ('growl6', 'pluck')[i % 2]) for i, m in enumerate((0, 1, 3, 4, 6, 7, 8, 10))] + gh((3, 0), (7, 3), (11, 6)) + [(15, .8, 11, 1, 3800, 'pluck')]
    add('riff', 'dive', q); add('up', 'dive', [(s, l, m + 12, v, o, f) for s, l, m, v, o, f in q if v > .85])
    # 27.21 the line turns: the riff falls apart, each piece lower and later
    add('riff', 'turn', [(1.5, 3.2, 0, 1, 2600, 'growl3', 3), (5.5, 1.0, 7, .8, 1700, 'pluck'), (8, 2.6, 1, .8, 1500, 'growl3', 3), (11.6, .8, 0, .55, 900, 'pluck'), (13.9, 1.6, -3, .4, 520, 'wow', 0)])
    # 33.0 the hunter: the hook at half speed, close and off key
    kicks('hunter', 'x.........o.....x.........o.....x.........o.o...', .85)
    add('hunter', 'hunter', [(0, 5.2, 0, 1, 1300, 'wow'), (6, 4.6, 7, .95, 1100, 'wow'), (12, 6.5, 3, 1, 1500, 'growl3'), (20, 9.5, 1, 1, 1300, 'growl3'),
                             (32, 4.8, 0, 1, 1500, 'wow'), (38, 3.6, 3, 1, 1600, 'wow'), (42, 5.6, 1, 1, 2100, 'rise')])
    # 38.79 flying home: the hook again, brighter, climbing
    kicks('home', 'x...x...x...x...x...x...x...x.xx')
    q = [(0, 2.6, 0, 1, 2700, 'growl4'), (3, 2.0, 7, 1, 2300, 'wow'), (6, 2.8, 3, 1, 2700, 'wow'), (10, 3.2, 1, 1, 2700, 'growl3'), *gh((14, 0), (15, 0)),
         (16, 1.7, 0, 1, 3000, 'growl6'), (18, .8, 0, .7, 1700, 'pluck'), (19, 1.8, 7, 1, 2900, 'wow'), *gh((21, 0)), (22, 1.8, 5, 1, 3100, 'growl6'), *gh((24, 0), (25, 0)), (26, 1.8, 8, 1, 3200, 'growl4'), (28, 1.8, 7, 1, 3300, 'growl6'), (30, 1.7, 6, 1, 3500, 'growl6')]
    add('home', 'home', q); add('up', 'home', [(s, l, m + 12, v, o, f) for s, l, m, v, o, f in q if v > .85 and s >= 16])
    # 42.64 still climbing over broken drums, cut dead
    kicks('broken', 'x..x..x...x..x.xx.x')
    q = [(0, 1.7, 0, 1, 3200, 'growl6'), (3, 1.7, 1, 1, 3200, 'growl6'), (6, 1.7, 3, 1, 3300, 'wow'), (8, .8, 3, .9, 2600, 'pluck'), (10, 1.7, 5, 1, 3400, 'growl6'), (13, 1.7, 6, 1, 3500, 'growl6'), (15, .8, 7, 1, 3600, 'pluck'), (16, 4, 8, 1, 3800, 'growl6', 7)]
    add('home', 'broken', q); add('up', 'broken', [(s, l, m + 12, v, o, f, *z) for s, l, m, v, o, f, *z in q])
    K = [(t, v) for t, v in sorted(K) if not any(abs(t - b) < .1 for b, _ in BLOWS)]
    return K, {k: sorted(v) for k, v in B.items()}


SOUND = dict(riff=dict(), up=dict(detune=-22, base=320, res=3.0, seed=8, fold=.5, body=0), hunter=dict(detune=-40, base=135, res=2.9, seed=14, fold=.4, body=1.4), home=dict(detune=-28, base=170, seed=5, fold=.4),
             far=dict(base=120, res=1.8, seed=21, fold=.1), slide=dict(detune=-42, base=125, res=2.0, seed=23, fold=.12))

def play(job):
    name, notes = job
    a = notes[0][0] - .02; z = max(q[0] + q[1] for q in notes) + .05
    m, t = bass_middle([(q[0] - a,) + tuple(q[1:]) for q in notes], z - a, **SOUND[name])
    return name, a, m, t

def split(name, notes):
    """Cut a line into pieces at the long rests, so silence is not computed."""
    out, cur = [], [notes[0]]
    for q in notes[1:]:
        if q[0] - max(c[0] + c[1] for c in cur) > .5: out.append((name, cur)); cur = []
        cur.append(q)
    return out + [(name, cur)]


# ---------------------------------------------------------------- drums and iron
def blow(size, i):
    """A film hit in two halves: weight (drums) and iron (metal)."""
    n = n_(.5 + 1.3 * size); t = np.arange(n) / SR; low = np.zeros((2, n)); iron = np.zeros((2, n))
    k = kick(i); f = hz(26) * (1 + 2.6 * np.exp(-t / .03)); boom = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / (.10 + .26 * size ** 2)) * np.minimum(1, t / .003)
    put2(low, 0, np.array([k, k]), 1.25); put2(low, 0, np.array([shape(1.5 * boom, np.tanh)] * 2), .62 * size)
    put2(low, 0, decay(eq(smp('bd1', .72), hp(60, 2), lp(3500, 1)), .12 + .1 * size), .8); put2(low, .001, decay(eq(smp('slap3', .7), hp(300, 1), lp(7000, 1)), .08), .7 * size)
    x = np.zeros((2, n)); put2(x, 0, smp(('brakeA', 'brakeC', 'brakeB')[i % 3], (.377, .448, .564)[i % 3]), .8); put2(x, .003, smp('anvil3', .55), .35); put2(x, 0, decay(smp('clash1', .66), .12 + .2 * size), .5)
    x = eq(sat(x, 2.4), hp(150, 2), bell(280, 3, .6), bell(1500, -5, .8), bell(3500, -3, .5), lp(8500, 1)); put2(iron, 0, decay(x, .10 + .28 * size, .02), .75)
    if size > .8:
        put2(iron, 0, decay(eq(smp('crash', .82), hp(2400, 1), lp(9500, 1), bell(3600, -4, .5)), .2 + .3 * size), .34 * size); put2(iron, 0, decay(eq(smp('clash2', .72), hp(220, 1), bell(1500, -4, .8)), .2 + .2 * size), .4 * size)
        put2(iron, 0, decay(eq(smp('gong', .63), hp(80, 2), bell(1200, -4, 1)), .3 + .5 * size), .42 * size)
    g = .42 + .58 * min(size, 1.35); f = n_(.06)
    for y in (low, iron): y[:, -f:] *= np.linspace(1, 0, f)
    return low * g, iron * g

def drums_and_iron(K):
    kb = np.zeros(N); dry = np.zeros((2, N)); hats = np.zeros((2, N)); bl = np.zeros((2, N)); me = np.zeros((2, N)); ms = np.zeros((2, N)); far = np.zeros((2, N))
    for i, (t, v) in enumerate(K): put(kb, t, kick(i, v * vary(.5)))
    def slam(t, v, i):
        x = np.zeros((2, n_(.8))); put2(x, 0, smp(('brakeA', 'brakeC', 'brakeB', 'brakeD')[i % 4], (.564, .377, .448, .5)[i % 4] * RNG.uniform(.985, 1.015)), .9)
        put2(x, .002, smp(('anvil3', 'anvil1', 'anvil2')[i % 3], .62 * RNG.uniform(.95, 1.05)), .38); put2(x, 0, decay(smp('clash1', .7), .06), .35)
        x = decay(eq(sat(x, 2.2), hp(170, 2), bell(280, 3, .6), bell(1500, -5, .8), bell(3500, -3, .5), lp(8500, 1)), .075 + .03 * (i % 3), .02); put2(me, snap(t), x, v); put2(ms, t, x, v * .8)
    def clap(t, v, i): put2(dry, snap(t) + .004, decay(eq(smp(('slap1', 'slap2', 'slap3')[i % 3], RNG.uniform(.78, .84)), hp(320, 2), lp(8000, 1), bell(2600, -3, .7)), .06), v * vary(1), .06 * (-1) ** i)
    def hat(t, v, i, long=0):
        x = eq(smp((('hatA', 'hatC', 'hatB', 'hatD')[i % 4], ('openA', 'openB')[i % 2])[bool(long)], RNG.uniform(.96, 1.06)), hp(3800 if long else 5200, 2), lp(12500, 1), bell(4200, -3, .4))
        put2(hats, t + jit(4), decay(x, long or .02 + .02 * RNG.random()), v * vary(2), (.12, .3, -.35)[0 if long else 1 + i % 2])
    def ping(t, p, v, pan): 
        x = decay(eq(smp(('brakeE', 'anvil1', 'brakeC')[int(p * 100) % 3], p), hp(2800, 2), lp(9000, 1)), .05); put2(me, t, x, v, pan); put2(far, t, x, v, -pan)
    j = 0
    for part, beats, dense in (('one', 6, 0), ('two', 6, 1), ('dive', 4, 2), ('home', 8, 1)):
        for b in range(beats):
            if b % 2 or dense == 2: slam(T(part, 4 * b + (0 if b % 2 else 2)), .52 + .08 * dense, j); clap(T(part, 4 * b), .42 + .06 * dense, j); j += 1
            hat(T(part, 4 * b + 2), .34 + .05 * dense, b, .055 + .02 * dense)
            for s in ((1, 3) if dense < 2 else (0, 1, 3)):
                if dense or s == 3: hat(T(part, 4 * b + s) + .07 * STEP, .13 + .04 * dense + (.07 if s == 3 else 0), b + s)
    for i, s in enumerate((8, 20)): slam(T('wide', s), .34, i)                              # wide: far iron only
    for s, p, v, q in ((3, 1.4, .1, .6), (11, 1.7, .1, -.6), (18, 1.25, .12, .5)): ping(T('wide', s), p, v, q)
    for s in range(7): hat(T('hands', s), .06 + .022 * s, s)                                # hands: a dry tick
    ping(T('face', 3), 1.2, .1, -.5)
    for i, s in enumerate((8, 24, 40)): slam(T('hunter', s), .30 + .05 * i, i + 1)
    for s, p, v, q in ((5, 1.5, .09, -.6), (15, 1.3, .1, .6), (29, 1.7, .11, -.5), (37, 1.4, .12, .5), (45, 1.6, .15, -.4)): ping(T('hunter', s), p, v, q)
    for i, s in enumerate((2, 5, 8, 11, 13, 15, 16, 17, 18)): slam(T('broken', s), .42 + .03 * i, i); clap(T('broken', s), .34, i)
    for i in range(19): hat(T('broken', i), .16 + .008 * i, i)
    for t, v, p in ((T('one', 23), .6, 1.4), (T('hits', 14), .5, 1.5), (T('hits', 15), .62, 1.25), (T('home', 15), .5, 1.5), (T('broken', 5), .6, 1.3), (T('broken', 12), .6, 1.5)): put2(dry, t, decay(eq(smp('bd1', p), hp(110, 2), lp(5000, 1)), .09), v)
    for i, (t, size) in enumerate(BLOWS):
        a, b = blow(size, i); nx = min([q - t for q, _ in BLOWS if q > t] + [9])
        if n_(nx) < a.shape[1]:                                                             # ring out just before the next
            f = n_(.04); a = a[:, :n_(nx)]; a[:, -f:] *= np.linspace(1, 0, f)
        put2(bl, t, a); put2(me, t, b, .8); put2(ms, t, b, .35 * size); put2(far, t, b, .45 * size ** 1.5)
    # reversed iron leading into the big moments
    for t, d, nme, p, v in ((5.86, 1.7, 'gong', .8, .34), (5.86, .9, 'crash', .9, .24), (13.6, .7, 'clash2', .9, .3), (19.45, .6, 'crash', .95, .22), (25.2, .7, 'clash2', .8, .36), (27.17, .8, 'crash', 1, .22), (T('home') - .05, .9, 'gong', .9, .4), (CUT, 1.2, 'crash', .9, .25)):
        x = eq(decay(smp(nme, p, d), d / 3.2)[:, ::-1], hp(300, 1), lp(8000, 1), bell(1500, -3, .8)); put2(me, t - x.shape[1] / SR, x, v)
    kk = np.array([kb, kb]); clean = kk * 1.2 + dry * 1.5 + hats * 2.6 + bl
    dirty = eq(sat(comp(eq(kk * .7 + dry * 1.6 + 1.6 * hats + .5 * bl, hp(90, 2)), -26, 8, .002, .09) * 3, 1.6), lp(7500, 1), bell(2800, -3, .7), bell(190, 2, .5))
    return clean + .22 * dirty, dry * .8 + hats * .16 + kk * .05 + bl * .12, me, ms, far


# ---------------------------------------------------------------- air
def chord(level):
    """Low moving chord, G D Ab Bb."""
    out = np.zeros((2, N)); rng = np.random.default_rng(9)
    for m, a, r in ((31, .8, 0), (38, .5, 0), (43, .45, 0), (44, .32, .25), (46, .32, .2), (50, .22, 0)):
        am = np.clip(.5 + smooth_noise(rng, N, r), 0, 1) if r else 1 + .3 * smooth_noise(rng, N, .7)
        for c in (0, 1):
            ph = TAU * np.cumsum(hz(m + (.06 if c else -.06) + .05 * smooth_noise(rng, N, .8))) / SR + rng.uniform(0, 6); br = 1.6 + 1.2 * smooth_noise(rng, N, .5)
            for h in range(1, 14): out[c] += a * am * np.sin(h * ph) / h * np.exp(-(h - 1) / (2.2 + br))
    return eq(out, hp(34, 2), bell(1200, -3, 1)) * level

def held():
    """29.14 the one warm note, D. From 31.5 it bends down and splits: it turns wrong."""
    a, z = T('won') - .15, T('hunter') + .5; n = n_(z - a); t = np.arange(n) / SR + a; out = np.zeros((2, n)); rng = np.random.default_rng(4)
    bend = curve([(0, 0), (31.5, 0), (32.6, 1), (60, 1)], n_(60))[n_(a):n_(a) + n]
    for c in (0, 1):
        for m, g, d in ((62, 1.3, -.008), (62, .5, .012), (50, .55, 0), (74, .14, .01)):
            wrong = bend * (-1.0 if d < 0 else -.38)                            # one voice sinks a half step, the other only part of the way
            ph = TAU * np.cumsum(hz(m + d * (1 if c else -1) + wrong + .035 * np.sin(TAU * 4.6 * t) * np.clip(t - a - .8, 0, 1))) / SR + rng.uniform(0, 6)
            for h in range(1, 9): out[c] += g * np.sin(h * ph) / h ** (2.1 - .5 * bend)
    e = curve([(a, 0), (a + .9, .8), (31.4, 1), (32.4, .9), (z - .9, .75), (z, 0)], n_(60))[n_(a):n_(a) + n]
    return a, eq(out, lp(3200, 1), hp(90, 2)) * e

def air():
    rng = np.random.default_rng(12); x = np.zeros((2, N)); t = np.arange(N) / SR
    def bed(name, p, off=0.0):
        y = smp(name, p)[:, n_(off):]; L = y.shape[1]; o = np.zeros((2, N)); f = min(n_(1.2), L // 3); w = np.ones(L); w[:f] = np.sin(np.linspace(0, np.pi / 2, f)); w[-f:] = np.cos(np.linspace(0, np.pi / 2, f)); s = 0
        while s < N: put2(o, s / SR, y * w); s += L - f
        return o
    P = lambda k, s=0: T(k, s)
    lev = curve([(0, .1), (.6, .24), (3.4, .3), (5.2, .58), (5.83, .74), (5.86, .02), (5.999, .02), (6, .6), (P('wide'), .85), (P('hands'), .8), (P('one') - .02, .3), (P('one'), .66), (P('burn'), .95), (P('face'), .8), (P('two') - .02, .5), (P('two'), .72),
                 (P('hits'), .95), (P('behind'), .6), (P('dive'), .8), (P('turn'), 1), (P('won'), .6), (31.5, .55), (P('hunter'), .7), (38.7, .55), (P('home'), .72), (CUT, .85)], N)
    low = curve([(0, .6), (3, .8), (6, 1), (P('wide'), 1.5), (P('hands'), 1.4), (P('hands') + .1, .5), (P('one'), .8), (P('burn'), 1.7), (P('face') - .1, 1.6), (P('face'), .35), (P('two'), .9), (P('hits'), 1.5), (P('behind'), .5), (P('dive'), 1), (P('turn', 8), 1.3), (P('won'), .25), (31.6, .15), (P('hunter'), .7), (P('home'), .9), (CUT, 1.3)], N)
    wind = eq(bed('wind', .55), hp(160, 1), lp(3500, 1), bell(1500, -4, .8)) * (1 + .5 * smooth_noise(rng, N, .9)); rain = eq(bed('wind', .9, 3), hp(3500, 2), lp(9000, 1)) * (1 + .4 * smooth_noise(rng, N, .7))
    rum = eq(bed('rumble', .62), hp(32, 2), lp(260, 1)); scr = eq(bed('gongscrape', .5), hp(110, 1), lp(2400, 1), bell(1300, -4, .8)); mach = eq(bed('ratchet', .33), hp(250, 1), lp(3800, 1), bell(1500, -3, .8))
    hum = sum(np.sin(TAU * f * t + 1.3 * f + .4 * smooth_noise(rng, N, 2)) * a for f, a in ((50, .5), (100, 1), (150, .4), (200, .5), (300, .25)))
    x += (wind * .55 + rain * .2 + rum * .26 * low + np.array([hum] * 2) * .01) * lev + scr * .38 * lev * low * .6 + mach * .13 * lev * low * (t > 6) + chord(.08 * lev * low)
    bolts = eq(smp('bolts', .8), hp(2200, 2), lp(8000, 1)); shake = np.clip(np.sin(TAU * np.cumsum(curve([(0, 5), (3.4, 6), (5.8, 14)], N) * (1 + .3 * smooth_noise(rng, N, 3))) / SR), 0, 1) ** 2
    b = np.zeros((2, N)); put2(b, 1.2, bolts[:, :n_(4.62)]); x += b * shake * curve([(0, 0), (3.2, .01), (3.6, .05), (5.8, .24), (6, 0), (N / SR, 0)], N)
    for a, z, v in ((4.2, 5.85, .13), (P('hands'), P('one') - .06, .16), (P('behind'), P('dive'), .2), (P('dive'), 27.2, .24), (P('home', 10), CUT, .32)):       # risers
        n = n_(z - a); u = np.arange(n) / n; s = eq(smp('swell', min(.95, 3.9 / (z - a))), hp(900, 1), bell(2800, -3, .8), lp(9000, 1))[:, :n]; r = np.zeros((2, n)); r[:, :s.shape[1]] = s; q = TAU * np.cumsum(hz(62 + 12 * u ** 1.5)) / SR
        for c in (0, 1): r[c] = .7 * r[c] + (.22 * np.sin(q + c) + .1 * np.sin(2.01 * q)) * u ** 2 + fgain(np.random.default_rng(31 + c).standard_normal(n), chain(hp(3500, 1), lp(8000, 1))) * .1 * u ** 2.5
        put2(x, a, r * u ** 1.3, v)
    a, h = held(); hb = np.zeros((2, N)); put2(hb, a, h, .062)
    sc = np.zeros((2, N))
    for s in (scream(22.45, .85, 82, .40, 1), scream(31.55, 1.5, 78, .075, -1)): put2(sc, *s)
    return x, hb, sc


# ---------------------------------------------------------------- mix
def mix():
    K, B = score(); hits = sorted(K + [(t, 1) for t, _ in BLOWS])
    soft = [(t, v * (.75 if t == DROP else 1)) for t, v in hits]; long = [(t, .97) for t, s in BLOWS if s > .8]
    g = pump(soft, .93, .024, .225) * pump(long, .9, .09, .30); ga = pump(hits, .55, .03, .3); gm = pump(K, .35, .01, .1)
    jobs = sum((split(k, v) for k, v in B.items()), [])
    jobs.append(('far', [(3.3, 2.55, R, 1, 460, 'rise', R + 1.4)])); jobs.append(('slide', [(31.5, T('hunter') - 31.5 + .1, R, 1, 420, 'growl3', R + 5)]))
    lines = {k: np.zeros((2, N)) for k in SOUND}; top = np.zeros((2, N))
    with Pool(3) as p:
        for name, a, m, t in p.imap_unordered(play, jobs):
            put2(lines[name], a, m)
            if name in ('riff', 'hunter', 'home'): put2(top, a, t)
    P = T
    lev = curve([(6, .86), (P('wide') - .01, .86), (P('wide'), .66), (P('hands') - .01, .7), (P('hands'), .5), (P('one') - .01, .55), (P('one'), .92), (P('burn') - .01, .94), (P('burn'), .95), (P('two') - .01, .9), (P('two'), 1.02), (P('behind') - .01, 1.02), (P('behind'), .5),
                 (P('dive') - .01, .9), (P('dive'), 1.3), (P('turn') - .01, 1.35), (P('turn'), 1.05), (P('won'), .6), (P('hunter'), .72), (P('home') - .01, .95), (P('home'), .96), (CUT, 1.1)], N)
    room_ = np.ones(N)
    for a, z in VOICES: room_ *= curve([(0, 1), (a - .15, 1), (a, .72), (z, .72), (z + .2, 1), (DUR, 1)], N)
    lev *= room_
    main = lines['riff'] + lines['home'] + lines['hunter'] * 1.1
    lows = [q for k in ('riff', 'home', 'hunter') for q in B[k] if not (P('hands') - .01 <= q[0] < P('one') - .01)]
    low = bass_low(sorted(lows), pump(hits, .97, .035, .19) * pump(long, .9, .10, .30)) * (.55 + .45 * lev)
    bass = (comp(main, -9, 2.5, .008, .09) * 1.12 + top * .42 + lines['up'] * .30) * g * lev + np.array([low] * 2) * .42
    fm = lines['far'] * curve([(0, 0), (3.3, 0), (4.3, .07), (5.3, .2), (5.84, .32), (5.86, 0), (DUR, 0)], N); sl = lines['slide'] * curve([(0, 0), (31.5, 0), (32.1, .1), (32.9, .3), (33.02, 0), (DUR, 0)], N)
    dr, dsend, me, msend, mfar = drums_and_iron(K); ai, hb, sc = air()
    room = concrete((9, 6, 3.4), .55, 5, 5200); hall = concrete((34, 19, 11), 2.6, 6, 3600); open_ = np.clip(1 - 1.5 * follow(main * lev, .004, .16), .1, 1)
    S = dict(drums=dr + reverb(dsend, room) * .3, bass=bass + reverb(eq(main, hp(250, 1)), room) * .05 + (fm + sl) * .55 + reverb(fm + sl, hall) * .4,
             metal=((me * .95 + reverb(msend, room) * .5 + reverb(mfar + .25 * msend, hall) * .6 * open_) * gm) * 1.7, air=ai * ga * (.75 + .5 * open_) + hb + reverb(hb, hall) * .5 + sc * (.5 + .5 * g) + reverb(sc, hall) * .75)
    # silences: before the drop, the drone passing, a short breath before the first flight and the dive, the cut
    q = curve([(0, 1), (5.845, 1), (5.862, 0), (5.9995, 0), (6, 1), (P('one', -1.1), 1), (P('one', -.8), .08), (P('one') - .002, .05), (P('one'), 1), (P('dive', -.9), 1), (P('dive', -.6), .1), (P('dive') - .002, .08), (P('dive'), 1), (DUR, 1)], N)
    for t, size in BLOWS[1:]:                                   # a held breath of 45 ms, so every blow lands in air
        i = n_(t); f = n_(.045); q[i - f:i] *= np.linspace(1, .05 if size > .8 else .12, f) ** .7
    h = np.ones(N)
    for a, z in HOLES: f = n_(.05 if a < 40 else .0015); h[n_(a):n_(z)] = 0; h[n_(a) - f:n_(a)] = np.linspace(1, 0, f); 
    for k in S: S[k] = eq(S[k] * (np.maximum(q, .05) if k == 'air' else q), hp(28, 3)) * (h if k != 'air' else np.where(t_axis() < 40, np.maximum(h, .06), h))
    return S

def t_axis(): return np.arange(N) / SR
def loud(x): return 10 * np.log10(np.mean([10 ** (M.lufs(x, a, z) / 10) for a, z in FULL]))

def finish(S, target=-10.8):
    """Everything but the last soft clip is linear or one shared gain, so the stems keep summing."""
    def tone(x):
        m, s = x.mean(0), fgain((x[0] - x[1]) / 2, chain(hp(160, 3), bell(6500, 2, 1))) * .72; x = np.array([m + s, m - s])
        return eq(x, hp(27, 3), bell(60, .8, .5), bell(1500, -1, .8), bell(4200, 1.5, .7), bell(10500, 2, .7))
    S = {k: tone(v) for k, v in S.items()}; g = db(-13 - loud(sum(S.values()))); S = {k: v * g for k, v in S.items()}
    x = sum(S.values()); e = follow(x, .025, .14)
    over = np.log1p(np.exp(20 * np.log10(e / db(-10) + 1e-9))); S = {k: v * db(-over * (1 - 1 / 1.6)) for k, v in S.items()}; x = sum(S.values())
    band = lambda y: eq(y, hp(2000, 2), lp(5200, 2)); d = np.clip(1 - .3 / np.maximum(follow(band(x), .003, .06), 1e-6), 0, .45); S = {k: v - band(v) * d for k, v in S.items()}
    clip = lambda y: np.array([shape(c, lambda u: np.where(np.abs(u) < .55, u, np.sign(u) * (.55 + .45 * np.tanh((np.abs(u) - .55) / .45)))) for c in y]); gain = 1.0; x = sum(S.values())
    for _ in range(6):
        out = M.limiter(clip(x * gain), -1.6, .09); gain *= db((target - loud(out)) * 1.2)
    out = M.limiter(clip(x * gain), -1.6, .09); S = {k: v * gain for k, v in S.items()}
    i = n_(CUT)
    def pad(y): z = np.zeros((2, n_(LENGTH))); z[:, :i] = y[:, :i]; z[:, :n_(.02)] *= np.linspace(0, 1, n_(.02)); return z
    return pad(out), {k: pad(v) for k, v in S.items()}

def save(path, x, fmt):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', fmt, path], input=x.T.astype('<f4').tobytes(), check=True)

if __name__ == '__main__':
    out, S = finish(mix()); save(sys.argv[1], out, 'pcm_s24le')
    for k, v in S.items(): save(sys.argv[1].replace('.wav', '_%s.wav' % k), v, 'pcm_f32le')
