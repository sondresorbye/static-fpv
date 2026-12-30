# The sound of the rough film: rain, engines, blows and motors made here, the lines that are recorded, and a simple bed of music.
#   python3 sound.py out/sound.wav old_film.mp4
import numpy as np, subprocess as sp, sys, wave
SR = 48000; START = {1: 0, 2: 7.5, 3: 15, 4: 18, 5: 20.5, 6: 26, 7: 32, 8: 35.5, 9: 42, 10: 47.5, 11: 50}; END = 58
N = SR * END; M = np.zeros((N, 2)); rg = np.random.default_rng(4); T = np.arange(N) / SR
def add(x, t, g=1, pan=0):
    a = int(t * SR); x = x[:max(0, N - a)]; M[a:a + len(x), 0] += x * g * (1 - max(0, pan)); M[a:a + len(x), 1] += x * g * (1 + min(0, pan))
def lp(x, f):  # soft low pass, in the frequency domain
    F = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F / (1 + (q / f) ** 4) ** .5, len(x))
hp = lambda x, f: x - lp(x, f)
def env(pts, n=N): return np.interp(np.arange(n) / SR, *zip(*pts))
def load(f, ss=0, d=None):
    r = sp.run(['ffmpeg', '-v', 'error', '-ss', str(ss)] + (['-t', str(d)] if d else []) + ['-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout; return np.frombuffer(r, 'f4').astype(float)
nz = lambda n: rg.standard_normal(n)
def blow(d=3, f=150, k=2.2, sub=48): n = int(d * SR); t = np.arange(n) / SR; x = lp(nz(n), f) * 9 * np.exp(-t * k) + hp(lp(nz(n), 2600), 300) * 1.3 * np.exp(-t * 7) + 1.2 * np.sin(2 * np.pi * (sub * t - 7 * t * t * np.exp(-t))) * np.exp(-t * 2.4); return np.tanh(x * 1.1) * np.minimum(1, t * 900)
def motor(d, f0, f1, a, det=1):  # four propellers. f and a: points over time
    n = int(d * SR); t = np.arange(n) / SR; fr = np.interp(t, *zip(*f0)) * det; am = np.interp(t, *zip(*a)); x = 0
    for k, m in enumerate([1, 1.013, .991, 1.021]):
        p = 2 * np.pi * np.cumsum(fr * m * (1 + .006 * np.sin(t * (5 + k)))) / SR; x = x + np.sin(p) + .55 * np.sin(2 * p) + .4 * np.sin(3 * p) + .2 * np.sin(5 * p)
    return (x * .12 + hp(lp(nz(n), 5200), 900) * .13) * am
# rain, not when it is silent, and not in the light
rain = hp(lp(nz(N), 6500), 700) * .02 + lp(nz(N), 500) * .02
quiet = env([(0, 1), (35.4, 1), (37, .75), (41.6, .6), (41.72, 0), (44.6, 0), (45.2, .45), (47.3, .45), (47.5, 0), (58, 0)]); add(rain * quiet, 0)
# shot 1: the engine is felt first, then the blow
e = lp(nz(N), 95) * 2.6 * (1 + .5 * np.sign(np.sin(2 * np.pi * 21 * T))) + hp(lp(nz(N), 900), 200) * .16 * (1 + np.sin(2 * np.pi * 13 * T)); add(e * env([(0, .02), (2, .16), (3.9, .5), (4.4, .62), (5.6, .34), (7.5, .08), (20, .06), (24.5, .03), (26, 0), (58, 0)]), 0)
add(hp(nz(SR * 2), 3000) * np.exp(-np.arange(SR * 2) / SR * 1.5) * .12, .35)  # the flare
for t, g, p in [(1.6, .25, -.5), (4.0, .5, .4), (4.95, 1, -.2), (9, .22, .5), (10.6, .3, -.5), (12.3, .28, .4), (13.7, .24, -.3), (18.0, 1, 0), (22.35, .55, .4), (24.0, .6, .5), (25.4, .5, .4)]: add(blow(), t, g * .8, p)
for t in np.arange(9.5, 18, .115): add(hp(lp(nz(2400), 3800), 500) * np.exp(-np.arange(2400) / 380) * .35 * (rg.random() > .35), t + rg.random() * .02, .5, rg.random() - .5)
# her drones: out, dive, three launches, home
add(motor(1.7, [(0, 330), (.7, 520), (1.7, 400)], 0, [(0, 0), (.35, .9), (.5, .8), (1.7, .05)]), 5.6, .55)
add(motor(7.5, [(0, 400), (7.5, 450)], 0, [(0, .25), (1.5, .3), (4, .08), (7.5, .04)]), 7.5, .5)
add(motor(2.55, [(0, 420), (2.55, 690)], 0, [(0, .5), (2.4, .85), (2.55, .8)]), 15, .55)
for s in [.9, 2.6, 4.2]: add(motor(1.6, [(0, 300), (.3, 560), (1.6, 480)], 0, [(0, .5), (.3, .8), (1.6, 0)]), 20.5 + s, .4, -.2)
add(motor(3.5, [(0, 400), (.7, 390), (1.1, 720), (3.5, 660)], 0, [(0, .5), (1, .85), (3.5, .7)]), 32, .5)
add(motor(6.2, [(0, 620), (2.2, 380), (6.2, 372)], 0, [(0, .7), (2.2, .22), (5.4, .1), (6.2, .1)]), 35.5, .5)
# the hunter: lower, and out of tune with hers. It is nearly alone at the end
add(motor(6, [(0, 236), (3, 250), (3.3, 226), (6, 222)], 0, [(0, .03), (3, .6), (3.4, .45), (6, .55)], 1.06), 26, .62, .25)
add(motor(3.5, [(0, 222), (3.5, 228)], 0, [(0, .02), (3.5, .2)], 1.06), 32, .5)
add(motor(6.2, [(0, 224), (5.7, 222), (6.2, 470)], 0, [(0, .15), (2.3, .5), (5.7, .6), (6.2, 1)], 1.06), 35.5, .7)
# her breath. She holds it at the end
def breath(t, g=.1, d=.8): n = int(d * SR); x = np.arange(n) / n; add(hp(lp(nz(n), 1900), 350) * np.sin(np.pi * x) ** 2, t, g)
for i, t in enumerate([.2, 21, 22.6, 24.6, 32.4, 33.2, 33.9, 34.6, 35.3, 36.2, 37.2, 38.3]): breath(t, .28 if i else .2)
breath(39.5, .32, .5)
# music: low strings in d, a pulse, and one layer less for each step in shot 8
def pad(f, pts, g): p = 2 * np.pi * f * T; x = sum(np.sin(p * k * (1 + d)) / k ** 1.4 for k in range(1, 7) for d in (-.0021, 0, .0024)); add(x * env(pts), 0, g)
pad(36.71, [(0, 0), (7.5, 0), (10, 1), (17.5, 1.2), (17.7, 0), (18, 1.3), (26, 1), (27, .35), (31.5, .7), (35.4, 1.2), (37, .6), (38.4, .2), (39.2, 0), (58, 0)], .07)
pad(73.42, [(0, 0), (11, 0), (12.2, 1), (17.5, 1.2), (17.7, 0), (18, 1.3), (25.5, 1), (26.4, 0), (32, .3), (35.4, 1), (36.6, 0), (58, 0)], .05)
pad(87.31, [(0, 0), (18, 0), (18.3, 1), (25, 1), (26, 0), (32, 0), (35.3, .9), (36, 0), (58, 0)], .045)
pad(155.56, [(0, 0), (26.5, 0), (31.8, .5), (35.3, .9), (36.2, .3), (38.4, 0), (58, 0)], .022)  # the note that does not belong
for t0, t1, st in [(12.3, 17.5, .6), (18, 25.8, .6), (32, 35.4, .3)]:
    for t in np.arange(t0, t1, st): x = np.arange(int(.35 * SR)) / SR; add(np.sin(2 * np.pi * (52 * x + 3 * np.exp(-x * 30))) * np.exp(-x * 11), t, .42)
for t in [38.4, 39.4, 40.35]: x = np.arange(int(.4 * SR)) / SR; [add(np.sin(2 * np.pi * 46 * x) * np.exp(-x * 14), t + d, g) for d, g in ((0, .34), (.21, .22))]
# the title
n = SR * 4; x = np.arange(n) / SR; add(blow(4, 120, 1.2, 37), 47.5, 1); add(sum(np.sin(2 * np.pi * f * x) / (i + 1) for i, f in enumerate([36.71, 73.42, 110, 146.83])) * np.exp(-x * .9), 47.5, .2)
# the radio
V = sys.argv[3] if len(sys.argv) > 3 else '../voice/'
def say(f, t, g=1.0):
    v = load(V + f + '.mp3'); w = np.tanh(hp(lp(v, 3300), 320) * 2.4) * .33; w = w / (np.sqrt(np.mean(w[np.abs(w) > .02] ** 2)) + 1e-9) * .17; c = hp(nz(1700), 1500) * .05 * np.exp(-np.arange(1700) / 500)
    a, b = int((t - .05) * SR), int((t + len(w) / SR + .1) * SR); duck = np.ones(N); duck[a:b] = .5; k = np.ones(4800) / 4800; M[:] *= np.convolve(np.pad(duck, 2400, 'edge'), k, 'same')[2400:-2400, None]
    add(c, t - .06); add(w, t, g); add(c, t + len(w) / SR)
say('in.nine', 7.9); say('br.all', 13.0); say('lw.red', 28.9); say('bt.esc.on.1', 32.9); 
M[int(41.74 * SR):int(44.4 * SR)] = 0; say('in.magpie', 44.75)
# the truck, from the film that was there
for ss, d, t in [tuple(map(float, q.split(','))) for q in (sys.argv[4].split(';') if len(sys.argv) > 4 else [])]:
    o = load(sys.argv[2], ss, d); f = int(.04 * SR); o[:f] *= np.linspace(0, 1, f); o[-f:] *= np.linspace(1, 0, f); add(o, t, 1.0)
M = np.tanh(M * 1.05) * .89
w = wave.open(sys.argv[1], 'wb'); w.setparams((2, 2, SR, 0, 'NONE', '')); w.writeframes((M * 32767).astype('<i2').tobytes()); w.close()
