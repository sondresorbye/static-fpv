#!/usr/bin/env python3
"""STATIC opening film: three music sketches, synthesised from nothing.
Usage: python3 music.py A|B|C out.wav      (needs python3 + numpy only)

Every sketch: calm 0 to 5 s, drop at exactly 5.0 s, drive to 18.5 s, dead stop,
then only the out of tune motor note to 20 s. The bass riff is the enemy drone:
it sits DETUNE cents flat of everything else and its pitch is slightly uneven.
"""
import sys, wave
import numpy as np

SR = 48000
OS = 4                    # oversampling for every distortion stage
TAU = 2 * np.pi
DROP, STOP, END = 5.0, 18.5, 20.0


# ---------------------------------------------------------------- basics
def n_(t): return int(round(t * SR))
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def db(x): return 10 ** (x / 20)

def fgain(x, fn):
    """Zero phase filter: multiply the spectrum by fn(freq)."""
    n = len(x); m = 1 << int(np.ceil(np.log2(n + 8192)))
    return np.fft.irfft(np.fft.rfft(x, m) * fn(np.fft.rfftfreq(m, 1 / SR)), m)[:n]

def hp(f, o=4): return lambda q: 1 / np.sqrt(1 + (f / np.maximum(q, 1e-3)) ** (2 * o))
def lp(f, o=4): return lambda q: 1 / np.sqrt(1 + (q / f) ** (2 * o))
def bell(f, g, w):
    """Peak or dip of g dB at f, w octaves wide."""
    return lambda q: db(g * np.exp(-0.5 * (np.log2(np.maximum(q, 1) / f) / w) ** 2))
def chain(*fs):
    def g(q):
        r = np.ones_like(q)
        for f in fs: r = r * f(q)
        return r
    return g

def shape(x, fn):
    """Run a waveshaper oversampled, then band-limit on the way down (no aliasing)."""
    n = len(x); m = 1 << int(np.ceil(np.log2(n + 4096)))
    X = np.fft.rfft(x, m)
    U = np.zeros(m * OS // 2 + 1, complex); U[:len(X)] = X; U[len(X) - 1] = 0
    y = fn(np.fft.irfft(U, m * OS) * OS)
    return np.fft.irfft(np.fft.rfft(y)[:m // 2 + 1], m)[:n] / OS

def conv(x, h):
    m = 1 << int(np.ceil(np.log2(len(x) + len(h))))
    return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(h, m), m)[:len(x)]

def smooth_noise(rng, n, rate):
    """Slow random curve, about -1 to 1, rate points per second."""
    k = int(n / SR * rate) + 4
    return np.interp(np.arange(n) / SR * rate, np.arange(k), rng.uniform(-1, 1, k))

def put(bus, t, x, g=1.0):
    i = n_(t); j = min(len(bus), i + len(x))
    if i < j: bus[i:j] += g * x[:j - i]

def curve(points, n):
    t, v = zip(*points)
    return np.interp(np.arange(n) / SR, t, v)


# ---------------------------------------------------------------- drums
def kick(f0=46.0, sweep=190.0, decay=0.22, drive=2.6, click=0.5, seed=1):
    n = n_(decay * 2.2 + 0.1); t = np.arange(n) / SR
    f = f0 + sweep * np.exp(-t / 0.018) + 900 * np.exp(-t / 0.0022)
    body = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-(t / decay) ** 1.7)
    nz = np.random.default_rng(seed).standard_normal(n) * np.exp(-t / 0.0035)
    nz = fgain(nz, chain(hp(1800, 2), lp(9000, 2)))
    x = shape(body * drive + click * nz, np.tanh)
    x = fgain(x, chain(hp(28, 2), bell(48, -2.5, .5), bell(110, 2.5, .5), bell(3500, 5, .8), lp(11000, 2)))
    x *= np.minimum(1, (n - np.arange(n)) / 400)
    return x / np.abs(x).max()

def metal(base, decay, seed, ring=0.0, lo=250.0, hi=9000.0, count=26, hard=1.5):
    """Struck cold plate: inharmonic partials, optional ring modulation."""
    rng = np.random.default_rng(seed)
    n = n_(decay * 5); t = np.arange(n) / SR
    r = np.sort(rng.uniform(1, 24, count)) ** 1.08
    x = np.zeros(n)
    for k in r:
        f = base * k
        if f > hi: continue
        x += np.sin(TAU * f * t + rng.uniform(0, TAU)) * rng.uniform(.4, 1) \
             * np.exp(-t / (decay * (k ** -0.35) * rng.uniform(.6, 1.2)))
    if ring: x = x * (0.35 + np.sin(TAU * ring * t))
    x += 3 * rng.standard_normal(n) * np.exp(-t / 0.004)
    x = shape(x / np.abs(x).max() * hard, np.tanh)
    # keep the voice band open: energy below 600 and above 3000 Hz
    x = fgain(x, chain(hp(lo, 2), lp(hi, 2), bell(1300, -9, .8)))
    x *= np.minimum(1, np.arange(n) / 24) * np.minimum(1, (n - np.arange(n)) / 800)
    return x / np.abs(x).max()

def hat(decay, seed, lo=6500, hi=13000):
    n = n_(decay * 6); t = np.arange(n) / SR
    rng = np.random.default_rng(seed)
    x = rng.standard_normal(n)
    for f in (6130, 7411, 8893, 10177): x += .8 * np.sin(TAU * f * t)
    x = fgain(x * np.exp(-t / decay), chain(hp(lo, 3), lp(hi, 2)))
    return x / np.abs(x).max()

def boom(f=43.0, decay=1.1):
    n = n_(decay * 4); t = np.arange(n) / SR
    p = np.cumsum(f + 60 * np.exp(-t / .05)) / SR
    x = np.sin(TAU * p) * np.exp(-t / decay) * np.minimum(1, t / .002)
    return shape(1.6 * x, np.tanh)

def crash(decay, seed):
    """Wide burst of cold air and splinters for the drop."""
    n = n_(decay * 5); t = np.arange(n) / SR; out = []
    for s in (0, 1):
        x = np.random.default_rng(seed + s).standard_normal(n)
        x = fgain(x, chain(hp(3200, 2), lp(10000, 1))) * np.exp(-t / decay)
        out.append(x / np.abs(x).max())
    return np.array(out)


# ---------------------------------------------------------------- space
def room(decay, seed, pre=0.008, bright=5500, low=300):
    """Stereo impulse response: early reflections plus diffuse tail."""
    n = n_(decay * 1.6 + pre); t = np.arange(n) / SR; out = []
    for s in (0, 1):
        rng = np.random.default_rng(seed + s)
        a = rng.standard_normal(n) * np.exp(-6.9 * t / decay)
        d = fgain(rng.standard_normal(n), lp(1800, 1)) * np.exp(-3.8 * t / decay)
        h = .6 * a + d
        h[:n_(pre)] = 0
        for _ in range(9): h[n_(pre + rng.uniform(0, .035))] += rng.uniform(-5, 5)
        h = fgain(h, chain(hp(low, 2), lp(bright, 1), bell(1300, -4, .8)))
        out.append(h / np.sqrt((h ** 2).sum()))
    return out


# ---------------------------------------------------------------- the motor
def motor(notes, dur, detune=-32, beat=9, partials=110, drive=4.0, fold=0.0,
          q=4.0, base=180, wobble=7, square=.35, bright=1.0, seed=5, glide=.012):
    """Mono synth: additive saw pair through a moving resonant low pass, then
    distortion. notes: (t, len, midi, vel, env amount Hz, env decay, from midi or None).
    Returns stereo with everything under about 1 kHz in mono."""
    n = n_(dur); K = 64; nc = n // K + 2; tc = np.arange(nc) * K / SR
    rng = np.random.default_rng(seed)
    pitch = np.full(nc, float(notes[0][2])); cut = np.full(nc, float(base))
    gate = np.zeros(n); env = np.zeros(nc)
    for (t, ln, m, v, amt, dec, frm) in notes:
        k = tc >= t - .004
        pitch[k] = m if frm is None else m + (frm - m) * np.exp(-(tc[k] - t).clip(0) / (ln * .3))
        w = (tc >= t - .002) & (tc < t + ln + .02)
        e = np.exp(-(tc[w] - t).clip(0) / dec)
        cut[w] = base + 1.7 * amt * e; env[w] = e * min(1, amt / 1800)
        i, j = n_(t), min(n, n_(t + ln))
        g = np.full(j - i, float(v)); r = min(n_(.0025), (j - i) // 3); f = min(n_(.007), (j - i) // 3)
        g[:r] *= np.linspace(0, 1, r); g[-f:] *= np.linspace(1, 0, f) ** 1.5
        gate[i:j] = np.maximum(gate[i:j], g)
    a = np.exp(-K / SR / glide)                      # small glide between notes
    for i in range(1, nc): pitch[i] = a * pitch[i - 1] + (1 - a) * pitch[i]
    N = np.arange(n); up = lambda c: np.interp(N, np.arange(nc) * K, c)
    uneven = wobble * (.6 * smooth_noise(rng, n, 9) + .4 * np.sin(TAU * 6.3 * N / SR))
    p = up(pitch) + (detune + uneven) / 100
    f0c = hz(p[::K]); voices = []
    for cents in (-beat / 2, beat / 2):
        ph = TAU * np.cumsum(hz(p + cents / 100)) / SR + (0 if cents < 0 else 1.1)
        x = np.zeros(n)
        for h in range(1, partials + 1):
            f = f0c * h
            if f.min() > 9000: break
            r = f / cut[:len(f)]
            G = 1 / np.sqrt((1 - r * r) ** 2 + (r / q) ** 2) / np.sqrt(1 + r ** 2)
            G = G / (1 + (f / 8500) ** 12)
            amp = (1 / h) * (1 if h % 2 else 1 - square)
            x += amp * np.interp(N, np.arange(len(G)) * K, G) * np.sin(h * ph)
        voices.append(x)
    def dist(x):
        def fn(u):
            u = np.tanh(drive * u + .25) - np.tanh(.25)
            if fold: u = (1 - fold) * u + fold * np.sin(3.6 * u + .8 * u * np.abs(u))
            return np.tanh(1.5 * u)
        return shape(x, fn)
    mono = dist(.55 * (voices[0] + voices[1]))
    side = dist(.8 * voices[0]) - dist(.8 * voices[1])
    # second moving filter after the distortion: crossfade a dark and an open copy
    e = up(env) * bright
    eq = chain(hp(72, 3), bell(1300, -5, .7), bell(210, 2, .6), bell(4600, 9, .75), lp(8600, 3))
    dark, op = fgain(mono, chain(eq, lp(520, 2))), fgain(mono, eq)
    sd = fgain(side, chain(hp(2600, 3), lp(8500, 3)))
    m = (dark * (1 - .75 * e) + op * (.2 + 1.0 * e)) * gate
    s = sd * (.05 + .35 * e) * gate
    return np.array([m + s, m - s])


def subline(notes, dur, g=1.0):
    """Clean sine under the riff, IN tune, mono: the motor beats against it."""
    n = n_(dur); x = np.zeros(n)
    for (t, ln, m, v, *_) in notes:
        k = n_(ln); tt = np.arange(k) / SR
        e = np.minimum(1, tt / .004) * np.minimum(1, (ln - tt) / .012)
        put(x, t, (np.sin(TAU * hz(m) * tt) + .12 * np.sin(TAU * 2 * hz(m) * tt)) * e, v * g)
    return x


def duck(kicks, dur, depth=.85, rel=.13):
    n = n_(dur); g = np.ones(n); t = np.arange(n_(rel * 2.5)) / SR
    d = 1 - depth * np.exp(-(t / rel) ** 2)
    for k, v in kicks:
        i = n_(k); j = min(n, i + len(t)); g[i:j] = np.minimum(g[i:j], 1 - (1 - d[:j - i]) * v)
        a = max(0, i - 96); g[a:i] = np.minimum(g[a:i], np.linspace(1, 1 - depth * v, i - a))
    return g


# ---------------------------------------------------------------- calm part
def calm(dur, root, seed, tremble_hz, tick, motor_note):
    """One deep note, something faintly trembling, a far motor coming closer."""
    n = n_(dur); t = np.arange(n) / SR; rng = np.random.default_rng(seed)
    f = hz(root)
    swell = curve([(0, 0), (.7, .75), (2.5, .6), (4.3, 1), (4.78, 1.1), (4.84, 0), (END, 0)], n)
    deep = np.zeros(n)
    for h, a in ((1, 1), (2, .5), (3, .28), (4, .2), (5, .16), (7, .1), (9, .06)):
        deep += a * np.sin(TAU * f * h * (1 + .0007 * (h - 1)) * t + h) * (1 + .3 * smooth_noise(rng, n, 1.3))
    deep = shape(deep * .9, np.tanh) * swell
    # trembling thin metal, uneven shake
    shake = np.clip(np.sin(TAU * np.cumsum(tremble_hz * (1 + .25 * smooth_noise(rng, n, 3))) / SR), 0, 1) ** 3
    tr = sum(np.sin(TAU * q * t + q) * a for q, a in ((3271, .5), (4418, 1), (5923, .7), (7340, .4)))
    tr = tr * shake * swell * np.clip(.4 + .6 * smooth_noise(rng, n, 2), 0, 1)
    air = np.array([fgain(np.random.default_rng(seed + 7 + s).standard_normal(n), chain(hp(200, 1), lp(500, 1))) for s in (0, 1)]) * swell
    ticks = np.zeros(n)
    for i, (tt, v) in enumerate(tick):
        put(ticks, tt, metal(410 + 37 * (i % 4), .035, seed + 20 + i % 5, lo=1500), v)
    far = motor([(0.4, 4.42, motor_note, 1, 260, 60, motor_note + 1.2)], dur, drive=1.6, base=120, q=2, bright=.4, wobble=14, seed=seed)
    far = far * curve([(0, 0), (1, .05), (3.5, .28), (4.8, 1), (END, 1)], n) ** 1.3
    dry = np.array([deep * .36 + tr * .035 + ticks * .16] * 2) + air * .05 + far * .3
    return dry, tr * .05 + ticks * .45 + far.mean(0) * .05


def last_motor(dur, note, seed):
    """The lonely motor after the stop: pitch sags, beating pair, dies at 20 s."""
    x = motor([(STOP + .0, END - STOP - .02, note, 1, 420, 9, None)], dur, detune=-34, beat=26,
              drive=2.2, base=150, q=2.5, bright=.8, wobble=16, seed=seed)
    n = n_(dur)
    return x * curve([(0, 0), (STOP, 0), (STOP + .05, .42), (19.2, .5), (19.75, .28), (19.98, 0), (END, 0)], n)


# ---------------------------------------------------------------- master
def k_weight(x):
    def biq(b, a):
        def g(q):
            z = np.exp(-1j * TAU * q / SR)
            return np.abs((b[0] + b[1] * z + b[2] * z * z) / (1 + a[0] * z + a[1] * z * z))
        return g
    return fgain(x, chain(biq((1.53512485958697, -2.69169618940638, 1.19839281085285), (-1.69065929318241, .73248077421585)),
                          biq((1, -2, 1), (-1.99004745483398, .99007225036621))))

def lufs(st, a, b):
    s = sum((k_weight(c)[n_(a):n_(b)] ** 2).mean() for c in st)
    return -.691 + 10 * np.log10(s + 1e-12)

def limiter(st, ceil_db=-1.6, rel=.07):
    """Look-ahead limiter driven by the oversampled peak of both channels."""
    B = 32; n = st.shape[1] // B * B; pk = np.zeros(n // B)
    for c in st:
        u = np.abs(shape_up(c))[:n * OS]
        pk = np.maximum(pk, u.reshape(-1, B * OS).max(1))
    need = np.minimum(1, db(ceil_db) / np.maximum(pk, 1e-9))
    L = 5; pad = np.pad(need, (L, L), constant_values=1)
    need = np.lib.stride_tricks.sliding_window_view(pad, 2 * L + 1).min(1)
    a = np.exp(-B / SR / rel); g = need.copy()
    for i in range(1, len(g)): g[i] = min(need[i], 1 - (1 - g[i - 1]) * a)
    w = np.hanning(2 * L + 1)[1:-1]; g = np.convolve(np.pad(g, L - 1, mode='edge'), w / w.sum(), 'valid')
    return st * np.interp(np.arange(st.shape[1]), np.arange(len(g)) * B + B / 2, g)

def shape_up(x):
    n = len(x); m = 1 << int(np.ceil(np.log2(n + 64))); X = np.fft.rfft(x, m)
    U = np.zeros(m * OS // 2 + 1, complex); U[:len(X)] = X
    return np.fft.irfft(U, m * OS)[:n * OS] * OS

def master(st, target=-10.5, calm_gain=None):
    out = []
    mid, side = st.mean(0), (st[0] - st[1]) / 2
    side = fgain(side, hp(220, 3))                          # mono below, wide only on top
    mid = fgain(mid, chain(hp(27, 3), bell(1400, -2, .8)))
    st = np.array([mid + side, mid - side])
    for _ in range(4):                                      # settle on the target loudness
        g = db(target - lufs(st if not len(out) else out, DROP, STOP))
        st = st * g
        out = np.array([shape(c, lambda u: np.where(np.abs(u) < .5, u, np.sign(u) * (.5 + .5 * np.tanh((np.abs(u) - .5) / .5)))) for c in st])
        out = limiter(out)
    n = out.shape[1]; f = n_(.01)
    out[:, -f:] *= np.linspace(1, 0, f); out[:, :f] *= np.linspace(0, 1, f)
    return out


# ---------------------------------------------------------------- arrangement
def seq(bars, step, swing=0.0):
    """Turn [(bar, step, len, semis, vel, env, decay, from)] into timed notes."""
    out = []
    for (b, s, ln, m, v, e, d, fr) in bars:
        t = DROP + (b * 16 + s) * step + (swing * step if s % 2 == 1 else 0)
        ln = min(ln * step, STOP - t)
        if ln > .01: out.append((t, ln, m, v, e, d, fr))
    return out

def grid(pattern, step, bar, char='x'):
    """'x...x...' to (time, velocity). x = full, o = soft."""
    return [(DROP + (bar * 16 + i) * step, {'x': 1, 'o': .55}[c]) for i, c in enumerate(pattern)
            if c in 'xo' and DROP + (bar * 16 + i) * step < STOP - .01]

def assemble(cfg):
    dur = END; n = n_(dur); st = cfg['step']; rng = np.random.default_rng(cfg['seed'])
    dry = np.zeros((2, n)); send = np.zeros(n); wide = np.zeros((2, n))
    # drums
    k = kick(**cfg['kick']); kb = np.zeros(n)
    for t, v in cfg['kicks']: put(kb, t, k, v)
    mb = np.zeros((2, n))
    for (t, v, snd, pan) in cfg['hits']:
        v *= rng.uniform(.9, 1.05)
        put(mb[0], t, snd, v * (1 - max(0, pan))); put(mb[1], t, snd, v * (1 + min(0, pan)))
        put(send, t, snd, v * cfg.get('hit_send', .5))
    # motor and sub
    riff = cfg['riff']; g = duck(cfg['kicks'], dur, cfg.get('duck', .85), cfg.get('rel', .12))
    mot = motor(riff, dur, **cfg['motor'])
    mot = np.array([shape(c, lambda u: 1.1 * np.tanh(u / 1.1)) for c in mot]) * g   # tame peaks so the kick stays on top
    grow = curve([(0, .68), (DROP, .68), (STOP, 1.0), (END, 1)], n)        # coming closer
    sub = subline([(a, b, m - cfg.get('suboct', 12), v) for (a, b, m, v, *_) in riff], dur) * g
    # in tune thin cold tone, so the ear hears that the motor is off
    t = np.arange(n) / SR; cold = np.zeros((2, n))
    for i, (semi, a) in enumerate(cfg['cold']):
        f = hz(cfg['root'] + semi)
        for c, d in ((0, .9992), (1, 1.0008)): cold[c] += a * np.sin(TAU * f * d * t + i)
    cold *= curve([(0, 0), (DROP, 0), (DROP + .01, .35), (STOP - .02, 1), (STOP, 0), (END, 0)], n) * (.35 + .65 * g)
    # the drop
    cr = crash(.35, cfg['seed'] + 3); bm = boom(hz(cfg['root']), .5); big = metal(118, .5, cfg['seed'] + 9, ring=61, lo=160)
    imp = np.zeros((2, n))
    for c in (0, 1):
        put(imp[c], DROP, cr[c], .3); put(imp[c], DROP, bm, .35); put(imp[c], DROP, big, .45)
    put(send, DROP, big, .8)
    drive = kb * cfg.get('kick_g', 1.5) + sub * cfg.get('sub_g', .2)
    dry += np.array([drive] * 2) + mot * cfg.get('mot_g', .95) * grow + mb * cfg.get('hit_g', .95) + cold * .02 + imp
    send += mot.mean(0) * cfg.get('mot_send', .05)
    # rooms: short plate everywhere, a longer hall only for the calm part
    ir = room(cfg.get('room', .45), cfg['seed'] + 40)
    wet = np.array([conv(send, h) for h in ir]) * .22
    m = dry + wet
    # true silences: hard mutes across everything, tails included
    mute = np.ones(n); f = n_(.004)
    for a, b in cfg.get('mutes', []) + [(STOP, END)]:
        i, j = n_(a), n_(b); mute[i:j] = 0; mute[max(0, i - f):i] = np.linspace(1, 0, f)
    m *= mute; m[:, :n_(DROP)] = 0
    # calm
    cd, cs = calm(dur, cfg['root'], cfg['seed'] + 60, cfg['tremble'], cfg['ticks'], cfg['far'])
    hall = room(2.4, cfg['seed'] + 80, .03, 3200, 180)
    calmm = cd + np.array([conv(cs, h) for h in hall]) * .5
    calmm *= curve([(0, 1), (4.80, 1), (4.86, 0), (END, 0)], n)            # breath of silence before the drop
    out = m + calmm * cfg.get('calm_g', .5) + last_motor(dur, cfg['far'], cfg['seed'] + 90) * cfg.get('last_g', .3)
    return master(out, cfg.get('target', -11.0))


# ---------------------------------------------------------------- A: sparse and slow
def sketch_a():
    step = 13.5 / 22 / 4; r = 41                       # 22 beats in 13.5 s = 97.8 bpm, F
    R = []
    for b in range(6):
        o = 1 + .12 * b                                # opens bar by bar
        R += [(b, 0, 2.6, r, 1, 1500 * o, .16, None), (b, 3, .8, r, .8, 900 * o, .06, None)]
        if b % 2 == 0: R += [(b, 6, 2.2, r + 1, .95, 1900 * o, .14, None), (b, 10, .8, r, .8, 800 * o, .06, None), (b, 11, .7, r, .7, 700 * o, .05, None)]
        else: R += [(b, 7, .8, r, .8, 1000 * o, .06, None), (b, 8, 3.4, r + 6, .8, 2400 * o, .22, r + 8), (b, 13, 1.6, r - 2, .9, 1200 * o, .1, None)]
    R = [x for x in R if not (x[0] == 3 and x[1] >= 13) and not (x[0] == 5 and x[1] > 3)]
    R += [(5, s, .55, r + (1 if s > 5 else 0), .95, 2600, .05, None) for s in (4, 5, 6, 7)]   # stutter into the stop
    pats = ['x.....x...x.....', 'x.....x.........', 'x.....x...x....o', 'x.....x...x.x...', '......x...x.....', 'x...x.x.']
    ks = sum((grid(p, step, b) for b, p in enumerate(pats)), [])
    clang, thin, h = metal(173, .16, 3, ring=97), metal(431, .06, 8, lo=2500), hat(.018, 4)
    H = []
    for b in range(6):
        H += [(t, .9 * v, clang, .15) for t, v in grid('....x.......x...' if b != 3 else '....x...........', step, b)]
        H += [(t, .3 * v, thin, -.5) for t, v in grid('.........o.....x' if b % 2 else '..............x.', step, b)]
        if b >= 2: H += [(t + .006, .22 * v, h, .3) for t, v in grid('..x...x...x...x.', step, b)]
        if b >= 4: H += [(t + .004, .16 * v, h, -.4) for t, v in grid('.o.o.o.o.o.o.o.o', step, b)]
    return dict(seed=11, step=step, root=29, riff=seq(R, step), kicks=ks, hits=H,
                kick=dict(f0=44, sweep=190, decay=.185, drive=2.8), motor=dict(drive=4.2, fold=.25, base=190, q=4.5),
                cold=((36, 1), (43, .5), (49, .25)), mutes=[(DROP + (3 * 16 + 14) * step, DROP + 64 * step)],
                tremble=9, ticks=[(1.3, .7), (2.62, .4), (2.8, .3), (3.9, .8), (4.35, .5)], far=41, room=.55, rel=.13)

# ---------------------------------------------------------------- B: driving
def sketch_b():
    step = 13.5 / 28 / 4; r = 43                       # 28 beats = 7 bars, 124.4 bpm, G
    R = []
    one = [(2, 0), (3, 0), (5, 0), (7, 1), (10, 0), (11, 0), (14, 3)]
    two = [(2, 0), (3, 0), (5, 0), (7, 1), (9, 0), (10, 12), (13, -2), (14, -2)]
    for b in range(7):
        o = .8 + .13 * b
        for s, m in (two if b % 2 else one):
            if b == 3 and s > 9: continue
            if b == 6 and s > 7: continue
            acc = s in (3, 7, 14)
            R.append((b, s, 1.5 if acc else .72, r + m, 1 if acc else .82, (2300 if acc else 1100) * o, .11 if acc else .05, None))
    R += [(0, 0, 1.4, r, 1, 2400, .15, None), (4, 0, 1.4, r, 1, 2600, .15, None)]
    R += [(3, 12, 3.6, r + 6, .85, 3000, .3, r + 13)]
    R += [(6, 8 + i, .5, r + (0 if i < 4 else 1), .95, 2200 + 200 * i, .045, None) for i in range(8)]
    R.sort()
    pats = ['x...x...x...x...'] * 7; pats[1] = 'x...x...x...x..o'; pats[3] = 'x...x...x.......'; pats[5] = 'x...x.......x.o.'; pats[6] = 'x...x...x.x.xxxx'
    ks = sum((grid(p, step, b) for b, p in enumerate(pats)), [])
    clang, thin, h, oh = metal(211, .09, 13, ring=143), metal(523, .045, 18, lo=2800), hat(.013, 14), hat(.045, 15)
    H = []
    for b in range(7):
        H += [(t, .75 * v, clang, -.12) for t, v in grid('....x.......x...', step, b)]
        H += [(t, .28 * v, thin, .5) for t, v in grid('...x......x.....' if b % 2 else '......x........x', step, b)]
        H += [(t + .003, .26 * v, oh, .15) for t, v in grid('..x...x...x...x.', step, b)]
        if b >= 2: H += [(t + .005, .17 * v, h, -.35) for t, v in grid('oxoooxoooxoooxoo', step, b)]
    return dict(seed=23, step=step, root=31, riff=seq(R, step, .06), kicks=ks, hits=H,
                kick=dict(f0=48, sweep=210, decay=.135, drive=3, click=.6), motor=dict(drive=5, fold=.3, base=200, q=5.5, detune=-28),
                cold=((36, 1), (39, .3), (48, .4)), mutes=[(DROP + (3 * 16 + 11) * step, DROP + (3 * 16 + 12) * step)],
                tremble=13, ticks=[(1 + i * step * 2, .15 + .035 * i * (1 if i % 3 else 1.5)) for i in range(15)], far=43, room=.32, rel=.1)

# ---------------------------------------------------------------- C: the most brutal
def sketch_c():
    step = 13.5 / 32 / 4; r = 40                       # 32 beats = 8 bars, 142.2 bpm in half time, E
    R = []
    for b in range(8):
        o = 1 + .1 * b
        if b % 4 == 0: R += [(b, 0, 6.5, r, 1, 2600 * o, .4, r + 12), (b, 10, .6, r, .9, 1900, .05, None), (b, 11, .6, r, .9, 1900, .05, None), (b, 12, 2.6, r + 1, 1, 2600, .2, None)]
        if b % 4 == 1: R += [(b, 0, 3.4, r, 1, 2400 * o, .25, None)] + [(b, 6 + i * 4 / 3, .8, r + 3, .95, 2300, .06, None) for i in range(3)] + [(b, 12, 1.6, r + 1, .9, 1700, .1, None)]
        if b % 4 == 2: R += [(b, 0, 5.2, r, 1, 2800 * o, .35, r - 5), (b, 7, .6, r, .9, 1900, .05, None), (b, 10, 3.5, r + 7, 1, 3000 * o, .3, r + 6)]
        if b == 3: R += [(b, 0, 2.5, r, 1, 2600, .2, None), (b, 4, .7, r, .9, 2000, .05, None)]
        if b == 7: R += [(b, i, .55, r + (0 if i < 8 else 1 if i < 12 else 6), 1, 2400 + 100 * i, .05, None) for i in range(16) if i not in (3, 7)]
    pats = ['x.........x.....', 'x.....x.........', 'x......x..x.....', 'x...x...........', 'x...x...x.x.x...', 'x...x.x.x...x...', 'x...x...x.x.x.x.', 'x...x...x.x.xxxx']
    ks = sum((grid(p, step, b) for b, p in enumerate(pats)), [])
    slam, saw_, h = metal(97, .22, 33, ring=71, lo=180, hard=4), metal(347, .07, 38, ring=211, lo=2400, hard=3), hat(.02, 34)
    H = []
    for b in range(8):
        H += [(t, 1.1 * v, slam, 0) for t, v in grid('........x.......', step, b)]
        H += [(t, .35 * v, saw_, .45 if b % 2 else -.45) for t, v in grid('.....x........x.' if b % 2 else '...x.........x..', step, b)]
        if b >= 4: H += [(t + .003, .24 * v, h, .25) for t, v in grid('..x...x...x...x.', step, b)]
        if b >= 5: H += [(t, .16 * v, h, -.4) for t, v in grid('.o.o.o.o.o.o.o.o', step, b)]
    return dict(seed=37, step=step, root=28, riff=seq(sorted(R, key=lambda q: (q[0], q[1])), step), kicks=ks, hits=H,
                kick=dict(f0=42, sweep=230, decay=.17, drive=5, click=.9), motor=dict(drive=9, fold=.5, base=230, q=6, detune=-38, beat=14, wobble=11),
                cold=((36, 1), (37, .6), (42, .4)), mutes=[(DROP + (3 * 16 + 11) * step, DROP + 64 * step)],
                tremble=17, ticks=[(1.9, .6), (3.4, .4), (3.48, .3), (3.56, .5), (4.5, .9)], far=40, room=.5, rel=.11)

SKETCHES = dict(A=sketch_a, B=sketch_b, C=sketch_c)

def write(path, st):
    d = np.random.default_rng(0).uniform(-.5, .5, st.shape) + np.random.default_rng(1).uniform(-.5, .5, st.shape)
    x = np.clip(np.round(st * 32767 + d), -32768, 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(x.T.tobytes())

if __name__ == '__main__':
    write(sys.argv[2], assemble(SKETCHES[sys.argv[1].upper()]()))
