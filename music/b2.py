#!/usr/bin/env python3
"""STATIC opening film, sketch B2: the driving sketch as a finished record.
Usage: python3 b2.py out.wav [stems_dir]
Needs music.py and samples/ beside it, python3 + numpy, ffmpeg to read the samples.

Shape as sketch B: calm, drop at 5.0 s, 7 bars at 124.4 bpm, dead stop at 18.5 s,
the lonely motor to 20 s. Four stems: drums, bass, metal, air. They are summed and
mastered at the end; with stems_dir they are also written one by one (before mastering).
The hook is four notes, G D Bb Ab, on steps 0 3 6 10.
Samples: real recordings, CC0, see SOURCES.md. Everything else is synthesised here.
"""
import math, os, subprocess, sys
import numpy as np
import music as M
from music import SR, TAU, n_, put, hz, db, curve, fgain, hp, lp, bell, chain, shape, conv, smooth_noise

DROP, STOP, END = 5.0, 18.5, 20.0
STEP = 13.5 / 28 / 4
ROOT = 43                                    # G, the riff; sub one octave below
N = n_(END)
HERE = os.path.dirname(os.path.abspath(__file__))
RNG = np.random.default_rng(2024)
CLAPS = True                                 # b3.py turns the wood slap on two and four off


def T(bar, s=0): return DROP + (bar * 16 + s) * STEP
def jit(ms): return RNG.normal(0, ms / 1000 / 2)
def vary(d): return db(RNG.normal(0, d / 2))

# ---------------------------------------------------------------- samples
_cache = {}
def smp(name, pitch=1.0, dur=None, rev=False):
    """Stereo sample, optional speed change (pitch), length and reverse."""
    if name not in _cache:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, 'samples', name + '.ogg'), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                             capture_output=True, check=True).stdout
        _cache[name] = np.frombuffer(raw, '<f4').reshape(-1, 2).T.astype(float)
    x = _cache[name]
    if pitch != 1.0:
        k = np.arange(0, x.shape[1] - 1, pitch); x = np.array([np.interp(k, np.arange(x.shape[1]), c) for c in x])
    if dur: x = x[:, :n_(dur)].copy(); f = min(n_(.02), x.shape[1] // 3); x[:, -f:] *= np.linspace(1, 0, f)
    return x[:, ::-1].copy() if rev else x.copy()

def eq(x, *f): return np.array([fgain(c, chain(*f)) for c in x])
def sat(x, d): return np.array([shape(c * d, np.tanh) for c in x])
def put2(bus, t, x, g=1.0, pan=0.0):
    put(bus[0], t, x[0], g * min(1, 1 - pan)); put(bus[1], t, x[1], g * min(1, 1 + pan))
def mono(x): return np.array([x.mean(0)] * 2)
def decay(x, tau, hold=0.0):
    t = np.arange(x.shape[1]) / SR
    return x * np.exp(-np.maximum(t - hold, 0) / tau)

# ---------------------------------------------------------------- dynamics
def follow(x, att, rel, B=16):
    """Peak envelope of a stereo signal, smoothed, per sample."""
    n = x.shape[1]; k = n // B; p = np.abs(x[:, :k * B]).max(0).reshape(k, B).max(1).tolist()
    a, r = math.exp(-B / SR / att), math.exp(-B / SR / rel); e = 0.0; out = []
    for v in p:
        c = a if v > e else r
        e = c * e + (1 - c) * v; out.append(e)
    return np.interp(np.arange(n), np.arange(k) * B + B, out)

def comp(x, thr, ratio, att, rel, knee=.5):
    over = 20 * np.log10(follow(x, att, rel) / db(thr) + 1e-9)
    over = np.log1p(np.exp(over / knee / 2)) * knee * 2
    return x * db(-over * (1 - 1 / ratio))

def pump(kicks, depth, hold, rel):
    """Side chain curve: down in 2 ms, held, then an S shaped rise."""
    g = np.ones(N); L = n_(hold + rel); t = np.arange(L) / SR
    u = np.clip((t - hold) / rel, 0, 1); s = u * u * (3 - 2 * u)
    for k, v in kicks:
        i = n_(k); j = min(N, i + L); g[i:j] = np.minimum(g[i:j], 1 - depth * v * (1 - s[:j - i]))
        a = i - 96; g[a:i] = np.minimum(g[a:i], np.linspace(1, 1 - depth * v, 96))
    return g

# ---------------------------------------------------------------- space
def concrete(size, rt, seed, bright):
    """Synthetic concrete room: image source early reflections in a box, then a
    diffuse tail whose top dies faster than its bottom."""
    rng = np.random.default_rng(seed); n = n_(rt * 1.3); out = []
    src = np.array(size) * (.31, .42, .45)
    for ear in (.56, .64):
        h = np.zeros(n); lis = np.array(size) * (ear, .7, .4)
        for ix in range(-5, 6):
            for iy in range(-5, 6):
                for iz in range(-4, 5):
                    p = [(i * s if i % 2 == 0 else (i + 1) * s - 2 * q) + (q if i % 2 == 0 else q) for i, s, q in zip((ix, iy, iz), size, src)]
                    d = np.linalg.norm(np.array(p) - lis); k = d / 343 * SR + rng.uniform(-6, 6); o = abs(ix) + abs(iy) + abs(iz)
                    if o and k < n - 1: h[int(k)] += .86 ** o / d * rng.choice((-1, 1)) ** o
        h = fgain(h, lp(bright, 1)) * np.exp(-np.arange(n) / SR * 6.9 / rt)
        h /= np.sqrt((h ** 2).sum()); t = np.arange(n) / SR; tail = np.zeros(n)
        for lo, hi, r in ((90, 300, 1.15), (300, 900, 1.0), (900, 2600, .7), (2600, 7000, .42)):
            tail += fgain(rng.standard_normal(n), chain(hp(lo, 2), lp(hi, 2))) * np.exp(-6.9 * t / (rt * r))
        tail *= np.clip(t / (size[0] / 170), 0, 1); tail /= np.sqrt((tail ** 2).sum())
        out.append(fgain(.75 * h + .65 * tail, chain(hp(130, 2), bell(1500, -3, .8))))
    return out

def reverb(x, ir): return np.array([conv(c, h) for c, h in zip(x, ir)])

# ---------------------------------------------------------------- the bass
def ladder(x, fc, k, drive):
    """Saturating four pole low pass, run sample by sample at twice the rate."""
    fs = SR * 2; n = len(x); m = 1 << int(np.ceil(np.log2(n + 2048)))
    X = np.fft.rfft(x, m); U = np.zeros(m + 1, complex); U[:len(X)] = X; u = np.fft.irfft(U, 2 * m)[:2 * n] * 2
    idx = np.arange(2 * n) / 2; at = np.arange(n)
    g = (1 - np.exp(-TAU * np.minimum(np.interp(idx, at, fc), 16000) / fs)).tolist()
    q = np.interp(idx, at, k).tolist(); u = (u * np.interp(idx, at, drive)).tolist()
    a = b = c = d = 0.0; out = [0.0] * len(u); tanh = math.tanh
    for i, v in enumerate(u):
        r = q[i]; w = tanh(v * (1 + .4 * r) - r * d); f = g[i]
        a += f * (w - a); b += f * (a - b); c += f * (b - c); d += f * (c - d); out[i] = d
    m = 1 << int(np.ceil(np.log2(2 * n + 2048)))
    return np.fft.irfft(np.fft.rfft(out, m)[:m // 4 + 1], m // 2)[:n] / 2

def formant(x, fc, q):
    """Moving band pass (the throat of the growl)."""
    g = np.tan(np.pi * np.clip(fc, 60, 9000) / SR).tolist(); k = 1 / q; s1 = s2 = 0.0; out = [0.0] * len(x)
    for i, v in enumerate(x.tolist()):
        f = g[i]; b = (s1 + f * (v - s2)) / (1 + f * (f + k)); l = s2 + f * b
        s1 = 2 * b - s1; s2 = 2 * l - s2; out[i] = b * k
    return np.array(out)

def notes_to_curves(notes, n, base):
    """notes: (t, len, semis, vel, open Hz, shape, slide_from). shape: 'pluck', 'wow', 'growl3', 'growl4', 'rise'."""
    p, gate = np.full(n, np.nan), np.zeros(n); fc = np.full(n, float(base)); dr = np.ones(n); th = np.full(n, 300.0)
    for t, ln, m, v, op, sh, fr in notes:
        i, j = n_(t), min(n, n_(t + ln)); tt = np.arange(j - i) / SR; u = tt / ln
        p[i:] = m if fr is None else np.concatenate([m + (fr - m) * np.exp(-tt / (.18 * ln)), np.full(n - j, float(m))])
        g = np.full(j - i, float(v)); a, r = min(n_(.0025), (j - i) // 4), min(n_(.009), (j - i) // 3)
        g[:a] *= np.linspace(0, 1, a); g[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2; gate[i:j] = g
        if sh == 'pluck': e = np.exp(-tt / .055)
        elif sh == 'wow': e = np.sin(np.pi * np.minimum(1, u * 1.15 + .12)) ** 1.4 * .95
        elif sh == 'rise': e = .15 + .85 * u ** 1.6
        else:
            rate = {'growl3': 3 / (4 * STEP), 'growl4': 1 / STEP, 'growl6': 1.5 / STEP}[sh]
            e = (.35 + .65 * np.abs(np.cos(np.pi * rate * tt)) ** 1.6) * (1 - .35 * u)
        fc[i:j] = base + 1.7 * op * e; dr[i:j] = .75 + .9 * e * min(1.3, op / 2200) + .15 * v; th[i:j] = 260 + 620 * e * op / 2600
    p = np.where(np.isnan(p), notes[0][2], p)
    return p, gate, fc, dr, th

def osc(ph, f0, kind, top=8500):
    x = np.zeros(len(ph)); hi = f0.max()
    for h in range(1, int(top / f0.min()) + 1):
        if kind == 'sq' and h % 2 == 0: continue
        x += np.sin(h * ph) / h * (1 / (1 + (h * hi / top) ** 8))
    return x

def glide(p, tau): 
    k = np.arange(n_(tau * 5)) / SR; w = np.exp(-k / tau); w /= w.sum()
    return conv(np.concatenate([np.full(len(k), p[0]), p]), w)[len(k):]

def bass_middle(notes, dur, detune=-28, base=150, res=2.6, seed=3, fold=.35, body=1.0):
    """Distorted middle: each side has its own pair of uneven saws and its own ladder."""
    n = n_(dur); rng = np.random.default_rng(seed)
    p, gate, fc, dr, th = notes_to_curves(notes, n, base)
    sm = lambda c: glide(c, .0018)
    fc, dr, th = sm(fc), sm(dr), sm(th); wob = .07 * smooth_noise(rng, n, 8); ph0 = None; out = []
    p = glide(p, .007)
    fc = fc * (1 + .07 * smooth_noise(rng, n, 5))
    for ch in (0, 1):
        cents = (detune - 9, detune + 8) if ch == 0 else (detune - 6, detune + 11)
        x = np.zeros(n)
        for i, c in enumerate(cents):
            f = hz(p + c / 100 + wob); x += .5 * osc(TAU * np.cumsum(f) / SR + i * 1.3, f, 'saw')
        f = hz(p + detune / 100 + wob); q = TAU * np.cumsum(f) / SR
        x += .28 * osc(q * 1.0, f, 'sq', 4000)
        x *= 1 + .30 * np.sin(q / 2)                          # half speed throb: the uneven motor
        y = ladder(x, fc, np.full(n, res), 1.5 * dr)
        def ws(u):
            u = np.tanh(u + .22) - np.tanh(.22)
            return np.tanh(1.25 * ((1 - fold) * u + fold * np.sin(3.1 * u)))
        y = shape(y * 3.4 * dr, ws)
        y = .72 * y + .85 * formant(y, th * (1 if ch == 0 else 1.04), 2.4) + .32 * formant(y, th * 4.6, 3.0)
        # speaker box: gentle resonances, soft top
        y = fgain(y, chain(hp(88, 3), bell(175, 2.5 * body, .5), bell(420, 1.5, .6), bell(1500, -3.5, .7), bell(3000, -1.5, .5), bell(4800, 3, .6), lp(7800, 2)))
        out.append(shape(y * 1.3, np.tanh) * gate)
    st = np.array(out); m, s = st.mean(0), (st[0] - st[1]) / 2
    s = fgain(s, hp(420, 2)) * .7
    # thin top: noise that rides on the motor's own waveform, never by itself
    top = []
    env = np.abs(m); env = fgain(env, lp(900, 1)).clip(0)
    for ch in (0, 1):
        z = rng.standard_normal(n); top.append(fgain(z, chain(hp(4200, 3), lp(9500, 2))) * env * np.clip((fc - base) / 3700, .08, 1.2))
    top = np.array(top); top = .6 * top + .4 * top.mean(0)
    return np.array([m + s, m - s]), top

def bass_low(notes, g):
    """Clean mono low end, in tune, one octave down, always the same weight."""
    x = np.zeros(N)
    for t, ln, m, v, op, sh, fr in notes:
        k = n_(ln); tt = np.arange(k) / SR; e = np.minimum(1, tt / .005) * np.minimum(1, (ln - tt) / .014)
        q = m - 12 if fr is None else m - 12 + (fr - m) * np.exp(-tt / (.18 * ln))
        ph = TAU * np.cumsum(hz(q) * np.ones(k)) / SR
        put(x, t, np.sin(ph) * e, .55 + .45 * v)
    x = shape(1.25 * x, lambda u: np.tanh(u + .12) - np.tanh(.12))
    return fgain(x, chain(hp(30, 3), lp(170, 2))) * g

# ---------------------------------------------------------------- the kick
def kick(i, v=1.0):
    """Click (real wood slap), body (real big drum plus a knock), low tail on G."""
    n = n_(.42); t = np.arange(n) / SR; x = np.zeros(n)
    f = hz(31) * (1 + 3.4 * np.exp(-t / .014) + 1.1 * np.exp(-t / .045))
    tail = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-(t / .135) ** 1.5)
    knock = np.sin(TAU * np.cumsum(hz(43) * (1 + 1.6 * np.exp(-t / .02))) / SR) * np.exp(-t / .05)
    bd = fgain(smp(('bd1', 'bd2', 'bd3')[i % 3], 1.16)[:, :n].mean(0), chain(hp(85, 2), lp(2500, 1)))
    bd = np.pad(bd, (0, n - len(bd))) * np.exp(-t / .07)
    cl = fgain(smp(('slap2', 'slap3', 'slap1')[i % 3], RNG.uniform(.94, 1.06))[:, :n].mean(0), chain(hp(1600, 2), lp(9000, 2)))
    cl = np.pad(cl, (0, max(0, n - len(cl))))[:n] * np.exp(-t / .009)
    x = .85 * tail + .7 * knock + .75 * bd + 2.2 * RNG.uniform(.8, 1.15) * cl
    x = shape(1.7 * x, lambda u: np.tanh(u + .1) - np.tanh(.1))       # harmonics for small speakers
    x = fgain(x, chain(hp(30, 3), bell(98, 1.5, .4), bell(330, -2, .6), bell(3000, 5, .8)))
    f = n_(.02); x[-f:] *= np.linspace(1, 0, f)
    return x / np.abs(x).max() * v

# ---------------------------------------------------------------- the song
def pattern():
    K, B = [], []; r = ROOT
    pats = ['x...x...x...x...', 'x...x...x...x..o', 'x...x...x...x...', 'x...x...x..x....',
            'x...x...x...x...', 'x...x.....x.x.o.', 'x...x...x...xoxo']
    for b, p in enumerate(pats): K += [(T(b, i), {'x': 1.0, 'o': .62}[c]) for i, c in enumerate(p) if c in 'xo']
    def add(b, *q):
        for s, ln, m, v, op, sh, *fr in q:
            B.append((T(b, s) + (.05 * STEP if s % 2 else 0), ln * STEP * RNG.uniform(.96, 1.02), r + m, min(1, v * vary(.6)), op * RNG.uniform(.92, 1.08), sh, r + fr[0] if fr else None))
    gh = lambda *ss: [(s, RNG.uniform(.5, .62), m, .55, 700, 'pluck') for s, m in ss]
    add(0, (0, 2.6, 0, 1, 2100, 'wow'), (3, 2.3, 7, .95, 1700, 'wow'), (6, 3.2, 3, 1, 2300, 'wow'), (10, 4.6, 1, 1, 2300, 'growl3'), *gh((15, 0)))
    add(1, (0, 1.6, 0, .95, 1700, 'pluck'), *gh((2, 0), (3, 0), (5, 0)), (6, 1.5, 0, .9, 1500, 'pluck'), (7.75, 1.9, -2, 1, 2200, 'wow', 1), *gh((13, 0), (14, 0)))
    add(2, (0, 2.5, 0, 1, 2400, 'growl4'), (3, 1.8, 7, .95, 1900, 'wow'), *gh((5, 0)), (6, 2.7, 3, 1, 2500, 'wow'), *gh((9, 0)), (10, 2.8, 1, 1, 2600, 'growl4'), *gh((13, 0)), (14, 1.5, -2, .9, 1500, 'pluck'))
    add(3, (0, 2.5, 0, 1, 2500, 'wow'), (3, 2.2, 7, 1, 2100, 'growl4'), (6, 1.7, 3, 1, 2600, 'pluck'), *gh((8, 3), (9, 3)), (10, 2.7, 1, 1, 3000, 'growl6', 3))
    add(4, (0, 2.6, 0, 1, 2900, 'growl4'), *gh((2.95, 7)), (3, 1.9, 7, 1, 2400, 'wow'), *gh((5, 0)), (6, 1.8, 3, 1, 2900, 'wow'), *gh((8, 0), (9, 0)), (10, 2.7, 1, 1, 3100, 'growl3'), *gh((13, 0), (15, 0)), (14, .8, 0, .8, 1500, 'pluck'))
    add(5, (0, 2.4, 0, 1, 2800, 'wow'), (3, 1.9, 7, 1, 2500, 'growl4'), *gh((5, 0)), (6, 3.6, 3, 1, 3000, 'growl6'), (10, 5.2, -4, 1, 3100, 'rise', 1))
    add(6, (0, 1.7, 0, 1, 3000, 'pluck'), (2, 1.7, 7, 1, 2800, 'wow'), (4, 1.7, 3, 1, 3000, 'pluck'), (6, 1.7, 1, 1, 3000, 'wow'),
        (8, 1.7, 0, 1, 3200, 'growl6'), (10, 1.7, 7, 1, 3200, 'growl6'), (12, .8, 3, 1, 3400, 'pluck'), (13, .7, 3, 1, 3400, 'pluck'), (14, .8, 1, 1, 3600, 'pluck'), (15, .85, 1, 1, 3600, 'pluck'))
    return K, sorted(B)


def drums(K):
    dry = np.zeros((2, N)); hats = np.zeros((2, N)); kb = np.zeros(N)
    for i, (t, v) in enumerate(K): put(kb, t, kick(i, v * vary(.5)))
    clap = []
    for b in range(7):                                                   # wood and air on two and four
        for s in ((4, 12) if b not in (3,) else (4,)):
            if b == 6 and s == 12: continue
            x = eq(smp(('slap1', 'slap2', 'slap3')[(b + s // 8) % 3], RNG.uniform(.78, .84)), hp(320, 2), lp(8000, 1), bell(2600, -3, .7))
            put2(dry, T(b, s) + .004 + jit(3), decay(x, .06), .42 * vary(1) * CLAPS, .06 * (-1) ** b); clap.append(T(b, s))
    names = ('hatA', 'hatC', 'hatB', 'hatD')
    k = 0
    for b in range(7):
        for s in range(16):
            if b < 1 or (b == 3 and s > 11) or (b == 6 and s > 11 and s % 2): continue
            sw = .07 * STEP if s % 2 else 0
            if s % 4 == 2 and not (b == 1 and s < 8):
                x = eq(smp(('openA', 'openB')[k % 2], RNG.uniform(.97, 1.04)), hp(3800, 2), lp(12500, 1), bell(4200, -3, .4))
                put2(hats, T(b, s) + jit(3), decay(x, .055 if b < 4 else .08), .34 * vary(1.5), .12); k += 1
            elif b >= 2 and (s % 2 or b >= 4):
                acc = .10 if s % 4 == 3 else .062
                x = eq(smp(names[int(RNG.integers(4))], RNG.uniform(.95, 1.08)), hp(5200, 2), lp(13000, 1))
                put2(hats, T(b, s) + sw + jit(4), decay(x, .02 + .02 * RNG.random()), acc * 2.1 * vary(3), -.35 if s % 4 == 1 else .3)
    # fills: real big drum, short and different each time
    for t, v, p in ((T(1, 14.02), .5, 1.5), (T(1, 15), .62, 1.3), (T(3, 9.5), .5, 1.6), (T(5, 7), .55, 1.45), (T(5, 8), .7, 1.25), (T(5, 9), .5, 1.6), (T(6, 11), .6, 1.4)):
        put2(dry, t + jit(4), decay(eq(smp('bd1', p), hp(110, 2), lp(5000, 1)), .09), v * vary(1))
    x = np.array([kb] * 2) * 1.2 + dry * 1.5 + hats * 2.6
    # parallel: a crushed, dirty copy under the clean one
    crushed = sat(comp(eq(np.array([kb] * 2) * .7 + dry * 1.6 + 1.6 * hats, hp(90, 2)), -26, 8, .002, .09) * 3.0, 1.6)
    crushed = eq(crushed, lp(7500, 1), bell(2800, -3, .7), bell(190, 2, .5))
    return x + .22 * crushed, dry * .8 + hats * .16 + np.array([kb] * 2) * .05


def metal():
    """Struck iron (brake drums, anvil, clash), each hit a new mix. Tuned down, short, dirty."""
    out = np.zeros((2, N)); send = np.zeros((2, N)); far = np.zeros((2, N))
    A = ('brakeA', 'brakeC', 'brakeB', 'brakeD'); C = ('anvil3', 'anvil1', 'anvil2')
    def slam(t, v, i, big=False):
        p = (.564, .377, .448, .5)[i % 4] * RNG.uniform(.98, 1.02)
        x = np.zeros((2, n_(1.6 if big else .8)))
        a = smp(A[i % 4], p); b = smp(C[i % 3], .62 * RNG.uniform(.95, 1.05)); c = smp('clash1', .7)
        put2(x, 0, a, .9); put2(x, RNG.uniform(0, .004), b, .38); put2(x, 0, decay(c, .06 if not big else .3), .35)
        x = sat(x, 2.2); x = eq(x, hp(170, 2), bell(280, 3, .6), bell(1500, -5, .8), bell(3500, -3, .5), lp(8500, 1))
        x = decay(x, .5 if big else .075 + .03 * (i % 3), .02)
        put2(out, t, x, v); put2(send, t, x, v * .8)
        if big: put2(far, t, x, v * .7)
    i = 0
    for b in range(7):
        for s, v in ((4, .5), (12, .62)):
            if (b == 3 and s == 12) or (b == 6 and s == 12): continue
            slam(T(b, s) + jit(2), v * vary(1.2), i); i += 1
    for t, v in ((T(1, 9.9), .4), (T(2, 7), .3), (T(4, 15), .38), (T(5, 9), .5), (T(6, 7), .35)): slam(t + jit(3), v, i); i += 1
    for s in (12, 13, 14, 15): slam(T(6, s), .42 + .06 * (s - 12), s)
    # small bright pings answer in odd places, never the same twice
    for t, p, v, pan in ((T(0, 13), 1.5, .16, -.6), (T(1, 11), 1.2, .2, .6), (T(2, 13), 1.7, .16, -.5), (T(2, 15), 1.42, .2, .5), (T(4, 7), 1.6, .2, -.6),
                         (T(4, 11), 1.3, .17, .65), (T(5, 5), 1.8, .16, .4), (T(5, 15), 1.25, .22, -.6), (T(6, 3), 1.55, .2, .6), (T(6, 9), 1.7, .18, -.5)):
        x = decay(eq(smp(('brakeE', 'anvil1', 'brakeC')[int(RNG.integers(3))], p), hp(2800, 2), lp(9000, 1)), .05)
        put2(out, t + jit(5), x, v, pan); put2(far, t, x, v * .8, -pan)
    # the two big ones: the drop and the return after the stop
    for t, v in ((T(0), .95), (T(4), .85)):
        slam(t, v * .8, 0, True)
        put2(out, t, decay(eq(smp('crash', .86), hp(2600, 1), lp(9500, 1), bell(3600, -4, .5)), .55), .34 * v); put2(out, t, decay(eq(smp('clash2', .8), hp(250, 1), bell(1500, -4, .8)), .35), .3 * v)
        put2(out, t, decay(eq(smp('gong', .69), hp(90, 2), bell(1200, -4, 1)), .8), .42 * v); put2(far, t, eq(smp('gong', .69), hp(200, 2)), .4 * v)
    # reversed hits leading in
    for t, d, nme, p, v in ((4.86, 1.5, 'gong', .8, .34), (4.86, .8, 'crash', .9, .28), (T(4) - .03, .55, 'clash2', .9, .4), (T(2), .45, 'crash', 1.0, .16), (T(6), .5, 'crash', .92, .2)):
        x = decay(smp(nme, p, d), d / 3.2)[:, ::-1]; x = eq(x, hp(300, 1), lp(8000, 1), bell(1500, -3, .8)); put2(out, t - x.shape[1] / SR, x, v); put2(send, t - x.shape[1] / SR, x, v * .3)
    return out, send, far


def scream(t, ln, note, v, up=1.0):
    """The second voice: bowed iron and a cold siren tone, gliding, a bit flat, rare."""
    n = n_(ln); tt = np.arange(n) / SR; u = tt / ln; rng = np.random.default_rng(int(t * 100))
    p = note + up * u ** 2.2 - 3.5 * np.exp(-tt / .07) + (.12 + .25 * u) * np.sin(TAU * 5.6 * tt) + .1 * smooth_noise(rng, n, 11); e = np.minimum(1, tt / .06) * np.clip((1 - u) / .22, 0, 1) ** 1.3
    out = []
    for c in (-.07, .07):
        ph = TAU * np.cumsum(hz(p + c)) / SR
        out.append(np.sin(ph + (1.1 + 1.4 * u) * np.sin(ph * 1.414 + c * 9)) * .5 + .28 * np.sin(2.003 * ph + .7 * np.sin(ph * .5)))
    s = np.array(out)
    bow = smp('bowbrake2', 1); f = hz(p) / 1041; pos = n_(.5) + np.cumsum(f); pos = np.minimum(pos, bow.shape[1] - 2)
    b1 = np.array([np.interp(pos, np.arange(bow.shape[1]), c) for c in bow]); cy = smp('bowcymb', 1); q = np.minimum(n_(.7) + np.cumsum(f * .9), cy.shape[1] - 2)
    b2 = np.array([np.interp(q, np.arange(cy.shape[1]), c) for c in cy])
    x = sat((.45 * s + 1.3 * b1 + 1.0 * b2) * e, 1.6)
    return t, eq(x, hp(700, 2), bell(2800, -4, .6), lp(7000, 1)) * v


def drone_chord():
    """Low slowly moving chord with a filter that breathes: G D Ab, then Bb, then back."""
    t = np.arange(N) / SR; out = np.zeros((2, N)); rng = np.random.default_rng(9)
    for m, a, pts in ((31, .8, None), (38, .5, None), (43, .45, None), (44, .34, [(0, 0), (3, .6), (5, 1), (8, .2), (12, 1), (18, .5), (20, 1)]), (46, .32, [(0, .3), (4, .1), (8, 1), (11, .3), (14, 1), (20, .1)]), (50, .22, None)):
        am = curve(pts, N) if pts else 1 + .3 * smooth_noise(rng, N, .7)
        for c in (0, 1):
            f = hz(m + (.06 if c else -.06) + .05 * smooth_noise(rng, N, .8)); ph = TAU * np.cumsum(f) / SR + rng.uniform(0, 6)
            br = 1.6 + 1.2 * smooth_noise(rng, N, .5)
            for h in range(1, 14): out[c] += a * am * np.sin(h * ph) / h * np.exp(-(h - 1) / (2.2 + br))
    return eq(out, hp(34, 2), bell(1200, -3, 1))


def air():
    t = np.arange(N) / SR; rng = np.random.default_rng(12)
    def bed(name, p, off=0.0):
        x = smp(name, p)[:, n_(off):]; L = x.shape[1]; o = np.zeros((2, N)); f = min(n_(1.2), L // 3); w = np.ones(L); w[:f] = np.sin(np.linspace(0, np.pi / 2, f)); w[-f:] = np.cos(np.linspace(0, np.pi / 2, f)); s = 0
        while s < N: put2(o, s / SR, x * w); s += L - f
        return o
    wind = eq(bed('wind', .55), hp(160, 1), lp(3500, 1), bell(1500, -4, .8)) * (1 + .5 * smooth_noise(rng, N, .9))
    wind2 = eq(bed('wind', .9, 3), hp(3500, 2), lp(9000, 1)) * (1 + .6 * smooth_noise(rng, N, .7))
    rum = eq(bed('rumble', .62), hp(32, 2), lp(260, 1)); scr = eq(bed('gongscrape', .5), hp(110, 1), lp(2400, 1), bell(1300, -4, .8))
    bow = eq(bed('bowcymb2', .5, .3), hp(200, 1), lp(3000, 1), bell(1400, -4, .8)); mach = eq(bed('ratchet', .33), hp(250, 1), lp(3800, 1), bell(1500, -3, .8))
    hum = sum(np.sin(TAU * f * t + 1.3 * f + .4 * smooth_noise(rng, N, 2)) * a for f, a in ((50, .5), (100, 1), (150, .4), (200, .5), (300, .25), (400, .12)))
    chord = drone_chord()
    calm = curve([(0, .0), (.5, .24), (2.5, .30), (4.5, .56), (4.83, .72), (4.86, .02), (4.999, .02), (5, .62), (12.5, .72), (18.5, .8), (18.52, .32), (20, .22)], N)
    tens = curve([(0, .15), (2, .3), (4.8, 1), (4.86, 0), (5, .3), (18.5, .45), (18.52, .1), (20, .1)], N)
    x = (wind * .55 + wind2 * .13 + rum * .28 + np.array([hum] * 2) * .012) * calm + (scr * .5 + bow * .3) * calm * (.5 + .5 * tens) + mach * .22 * tens + chord * .075 * calm
    # calm: loose bolts shaking, faster and nearer, and a far iron blow
    bolts = eq(smp('bolts', .8), hp(2200, 2), lp(8000, 1)); shake = np.clip(np.sin(TAU * np.cumsum(curve([(0, 5), (4.8, 13)], N) * (1 + .3 * smooth_noise(rng, N, 3))) / SR), 0, 1) ** 2
    b = np.zeros((2, N)); put2(b, .2, bolts[:, :n_(4.62)]); x += b * shake * curve([(0, .02), (2, .05), (4.8, .22), (5, 0), (20, 0)], N)
    # risers into the return and into the end
    for a, z, v in ((T(3, 4), T(3, 13), .16), (T(5, 8), STOP, .3), (3.4, 4.85, .13)):
        n = n_(z - a); u = np.arange(n) / n; s = eq(smp('swell', .95)[:, :n], hp(900, 1), bell(2800, -3, .8), lp(9000, 1)); r = np.zeros((2, n)); r[:, :s.shape[1]] = s[:, :n]
        q = TAU * np.cumsum(hz(62 + 12 * u ** 1.5)) / SR
        for c in (0, 1): r[c] = .7 * r[c] + (.22 * np.sin(q + c) + .1 * np.sin(2.01 * q)) * u ** 2 + fgain(np.random.default_rng(31 + c).standard_normal(n), chain(hp(3500, 1), lp(8000, 1))) * .1 * u ** 2.5
        put2(x, a, r * u ** 1.3, v)
    return x


def build(stems=None):
    K, B = pattern(); K0 = [(t, v * (.75 if t == DROP else 1)) for t, v in K]; g = pump(K0, .93, .024, .225); g_air = pump(K, .6, .03, .3); g_met = pump(K, .35, .01, .1)
    room = concrete((9, 6, 3.4), .55, 5, 5200); hall = concrete((34, 19, 11), 2.6, 6, 3600)
    # --- bass
    a = DROP - .02; rel = [(q[0] - a,) + q[1:] for q in B]
    mid, top = bass_middle(rel, STOP - a)
    bm, bt = np.zeros((2, N)), np.zeros((2, N)); put2(bm, a, mid); put2(bt, a, top)
    # second half: the hook is doubled an octave up, thin and wide
    H = [(q[0], q[1], q[2] + 12, q[3], q[4] * 1.1, 'wow' if q[5] == 'pluck' else q[5], None) for q in rel if q[0] + a >= T(4) - .01 and q[3] > .8]
    hi, _ = bass_middle(H, STOP - a, detune=-22, base=320, res=3.0, seed=8, fold=.5, body=0)
    bh = np.zeros((2, N)); put2(bh, a, eq(hi, hp(330, 2), lp(5500, 2))); sw = np.array([1, -1])[:, None] * fgain((bh[0] - bh[1]) / 2, hp(500, 2)); bh = bh + .8 * sw
    grow = curve([(0, .84), (5, .84), (12.4, .92), (12.6, 1), (18.5, 1.06), (20, 1)], N)
    low = bass_low(B, pump(K, .97, .035, .19))
    bass = (comp(bm, -9, 2.5, .008, .09) * 1.12 + bt * .42 + bh * .42) * g * grow + np.array([low] * 2) * .42
    # the far motor in the calm and the lonely one at the end: same voice, other distance
    far, _ = bass_middle([(.3, 4.55, ROOT, 1, 420, 'rise', ROOT + 1.4)], 5, base=120, res=1.8, seed=21, fold=.1)
    fm = np.zeros((2, N)); put2(fm, 0, far); fm *= curve([(0, 0), (1, .01), (3, .045), (4.4, .15), (4.84, .28), (4.86, 0), (20, 0)], N)
    end, _ = bass_middle([(.0, 1.49, ROOT, 1, 330, 'growl3', ROOT + .1)], 1.5, detune=-34, base=170, res=2.0, seed=22, fold=.15)
    em = np.zeros((2, N)); put2(em, STOP, end); em *= curve([(0, 0), (STOP, 0), (STOP + .04, .2), (19.3, .24), (19.96, 0), (20, 0)], N)
    # --- the others
    dr, dsend = drums(K); me, msend, mfar = metal(); ai = air()
    sc = np.zeros((2, N))
    for t, x in (scream(T(1, 10), 5.2 * STEP, 79, .40, 1), scream(T(3, 12), 3.0 * STEP, 82, .42, -2), scream(T(5, 10), 5.6 * STEP, 86, .42, 1), scream(3.1, 1.3, 74, .07, 1)): put2(sc, t, x)
    # rooms: short concrete on drums and iron; the hall only opens where the bass leaves a gap
    gate = follow(bm, .004, .16); open_ = np.clip(1 - 1.5 * gate, .1, 1)
    r_dr = reverb(dsend, room) * .30; r_me = reverb(msend, room) * .5; h_me = reverb(mfar + .25 * msend, hall) * .55 * open_
    h_sc = reverb(sc, hall) * .75 * (.35 + .65 * open_); h_fm = reverb(fm, hall) * .35; h_em = reverb(em, hall) * .3
    h_bs = reverb(eq(bm, hp(250, 1)), room) * .05
    S = dict(drums=dr + r_dr, bass=bass + h_bs + fm * .5 + h_fm + em * .42 + h_em, metal=(me * .95 + r_me + h_me) * g_met[None], air=ai * g_air * (.75 + .5 * open_) + sc * (.5 + .5 * g) + h_sc)
    # cuts: near silence before the drop, a held breath before the return, the dead stop
    f = n_(.006)
    cut = curve([(0, 1), (4.85, 1), (4.865, .0), (4.9995, 0), (5, 1), (T(3, 14), 1), (T(3, 14.3), .10), (T(4) - .002, .05), (T(4), 1), (20, 1)], N)
    for k in S:
        S[k] = S[k] * (cut if k != 'air' else np.maximum(cut, .06))
        if k in ('drums', 'metal'): S[k][:, n_(STOP) - 60:] *= curve([(0, 1), (.0012, 0), (3, 0)], N - n_(STOP) + 60)
    S['air'][:, n_(STOP):] *= .8
    LEVEL = dict(drums=1.0, bass=1.0, metal=1.7, air=1.0)
    for k in S: S[k] = eq(S[k] * LEVEL[k], hp(28, 3))
    if stems:
        os.makedirs(stems, exist_ok=True); pk = max(np.abs(v).max() for v in S.values()) * 1.12
        for k, v in S.items(): M.write(os.path.join(stems, k + '.wav'), v / pk)
    return S


def master(S, target=-10.6):
    x = sum(S.values())
    mid, side = x.mean(0), fgain((x[0] - x[1]) / 2, chain(hp(160, 3), bell(6500, 2, 1))) * .72
    x = np.array([mid + side, mid - side]); x *= db(-13 - M.lufs(x, DROP, STOP))
    calm = x[:, :n_(DROP)].copy()
    x = comp(x, -10, 1.6, .025, .14)                                      # glue
    x = np.array([shape(c * 1.15, lambda u: .85 * np.tanh(u) + .15 * np.tanh(2 * u + .1) - .15 * np.tanh(.1)) for c in x])
    # soft de-harsh: 2 to 5 kHz leans back when it is loud
    band = eq(x, hp(2000, 2), lp(5200, 2)); e = follow(band, .003, .06); x = x - band * np.clip(1 - .3 / np.maximum(e, 1e-6), 0, .45)
    x = eq(x, hp(27, 3), bell(60, .8, .5), bell(1500, -1, .8), bell(4200, 1.5, .7), bell(10500, 2, .7))
    for _ in range(4):
        x = x * db(target - M.lufs(x, DROP, STOP))
        x = M.limiter(np.array([shape(c, lambda u: np.where(np.abs(u) < .6, u, np.sign(u) * (.6 + .4 * np.tanh((np.abs(u) - .6) / .4)))) for c in x]), -1.6, .09)
    f = n_(.012); x[:, :f] *= np.linspace(0, 1, f); x[:, -f:] *= np.linspace(1, 0, f)
    return x


if __name__ == '__main__':
    S = build(sys.argv[2] if len(sys.argv) > 2 else None)
    for k, v in S.items(): print('%-6s calm %6.1f  drive %6.1f  end %6.1f LUFS, peak %.2f' % (k, M.lufs(v, .5, 4.8), M.lufs(v, DROP, STOP), M.lufs(v, 18.6, 19.8), np.abs(v).max()))
    M.write(sys.argv[1], master(S))
