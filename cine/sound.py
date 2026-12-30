# The sound of the rough film: rain, engines, blows and motors made here, the lines that are recorded, and a simple bed of music.
#   python3 sound.py out/sound.wav old_film.mp4 ../voice/ cuts music.wav
import numpy as np, subprocess as sp, sys, wave
SR = 48000; END = 60.334
N = int(SR * END); M = np.zeros((N, 2)); rg = np.random.default_rng(4); T = np.arange(N) / SR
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
Q = 60 / 128; F1, F2, F3 = 12.5, 18.125, 25.625; S5, S6, S7, S8, S9, S10 = 21.875, 28.458, 34.083, 37.833, 44.333, 49.833
rain = hp(lp(nz(N), 6500), 700) * .02 + lp(nz(N), 500) * .02
add(rain * env([(0, 1.5), (4.9, 1.5), (5, 1), (S8 + 2.2, 1), (S8 + 2.6, 1.3), (S9 - .35, .9), (S9 - .22, 0), (S9 + 2.6, 0), (S9 + 3.2, .9), (S10 - .2, .9), (S10, 0), (END, 0)]), 0)
# shot 1: the ground shakes, and it grows. Loose earth ticks, a tin cup rattles
e = lp(nz(N), 95) * 2.6 * (1 + .5 * np.sign(np.sin(2 * np.pi * 21 * T))) + hp(lp(nz(N), 900), 200) * .16 * (1 + np.sin(2 * np.pi * 13 * T)); add(e * env([(0, .005), (1.5, .03), (3.5, .16), (4.95, .42), (5, .6), (7, .4), (8.75, .1), (28, .05), (28.5, 0), (END, 0)]), 0)
for k in range(150): u = rg.random() ** .5 * 3.9 + 1.1; n = 900; add(hp(nz(n), 2500) * np.exp(-np.arange(n) / 90) * .1 * (u / 5) ** 2, u, 1, rg.random() * 1.6 - .8)
for k in np.arange(2.4, 5, .043): x = np.arange(3000) / SR; add((np.sin(2 * np.pi * 2310 * x) + .6 * np.sin(2 * np.pi * 3870 * x) + .3 * np.sin(2 * np.pi * 6120 * x)) * np.exp(-x * 90), k + rg.random() * .012, .035 * ((k - 2.2) / 2.8) ** 2 * (rg.random() > .3), .15)
add(hp(nz(SR * 2), 3000) * np.exp(-np.arange(SR * 2) / SR * 1.8) * .16, 5.0)  # the flare
KICK = [(.75, .1, -.5), (2.65, .13, .5), (5.0, .5, 0), (5.94, .7, .4), (6.89, 1, -.3)] + [(8.75 + 2 * Q, .3, .5), (8.75 + 5 * Q, .3, -.4), (8.75 + 7 * Q, .35, .3)]
for s, B in [(F1, [(1, -.6), (2.5, .6), (4, -.3), (6, .5)]), (F2, [(.6, .4), (2, -.5), (3, .1), (6, .5)]), (F3, [(.6, -.6), (2, .4), (3.5, .6), (4.6, -.4)])]: KICK += [(s + b * Q, .62, p) for b, p in B]
KICK += [(F1 + 3.65, .8, 0), (16.27, 1, 0), (16.25 + 2 * Q, .5, .5), (F2 + 3.65, .8, 0), (F3 + 2.7, .8, 0)] + [(S5 + b * Q, .42, .4) for b in (2, 4, 5, 7)]
for t, g, p in KICK: add(blow(3 if g > .6 else 1.6, k=2.2 if g > .6 else 3.4), t, g * .62, p)
for a, b, g in [(5.2, 6.1, .6), (8.9, 28.4, .3)]:
    for t in np.arange(a, b, .1): add(hp(lp(nz(2400), 3800), 500) * np.exp(-np.arange(2400) / 380) * g * (rg.random() > .5), t + rg.random() * .02, .5, rg.random() - .5)
# her drones: past the lens, three flights (each a dive), three launches, and home
add(motor(1.5, [(0, 360), (.35, 560), (1.5, 380)], 0, [(0, .1), (.28, 1.3), (.45, 1), (1.5, .05)]), 7.6, .75)
add(motor(3.75, [(0, 400), (3.75, 450)], 0, [(0, .3), (3.75, .15)]), 8.75, .5)
def dive(t, d, bl): add(motor(d, [(0, 470), (d * .3, 560), (d * .55, 500), (d * .75, 610), (d, 760)], 0, [(0, .5), (d * .4, .7), (d - .1, 1), (d, .9)]), t, .52); [add(lp(nz(int(.5 * SR)), 1500) * np.sin(np.pi * np.arange(int(.5 * SR)) / (.5 * SR)) ** 3 * .9, t + x, .5, p) for x, p in bl]
dive(F1, 3.63, [(1.2, -.4), (1.9, .6)]); dive(F2, 3.63, [(.5, -.6), (2.1, .2), (2.5, .5)]); dive(F3, 2.69, [(1.1, .5), (1.9, -.4)])
for s in [1, 3.5, 6]: add(motor(1.3, [(0, 300), (.35, 380), (.6, 600), (1.3, 480)], 0, [(0, .3), (.45, .9), (1.3, 0)]), S5 + s * Q - .45, .42, -.2)
add(motor(3.75, [(0, 400), (.75, 390), (1.15, 720), (3.75, 660)], 0, [(0, .5), (1.05, .85), (3.75, .7)]), S7, .5)
add(motor(6.2, [(0, 620), (2.2, 380), (6.2, 372)], 0, [(0, .7), (2.2, .16), (5.4, .06), (6.2, .06)]), S8, .5)
# the hunter: lower, and out of tune with hers. It is alone at the end
add(motor(5.62, [(0, 236), (2.8, 250), (3.1, 226), (5.6, 222)], 0, [(0, .05), (2.8, .7), (3.2, .5), (5.6, .6)], 1.06), S6, .62, .25)
add(motor(3.75, [(0, 222), (3.75, 228)], 0, [(0, .02), (3.75, .2)], 1.06), S7, .5)
add(motor(6.26, [(0, 224), (5.72, 222), (6.2, 470), (6.26, 470)], 0, [(0, .1), (2.3, .5), (5.7, .75), (6.2, 1.2), (6.26, 1.2)], 1.06), S8, .8)
# her breath. She holds it at the end
def breath(t, g=.1, d=.8): n = int(d * SR); x = np.arange(n) / n; add(hp(lp(nz(n), 1900), 350) * np.sin(np.pi * x) ** 2, t, g)
for t in [.25, 2.0, 3.6]: breath(t, .3, 1.1)
for t in [S5 + .2, S5 + 1.6, S5 + 3, S7 + .4, S7 + 1.2, S7 + 2, S7 + 2.8, S7 + 3.5]: breath(t, .24, .6)
for t in [S8 + 2.7, S8 + 3.8]: breath(t, .42)
breath(S8 + 4.9, .5, .45)
# music, made by score.py: it breaks off when she sees herself
m = load(sys.argv[5]) if len(sys.argv) > 5 else np.zeros(1); st = np.frombuffer(sp.run(['ffmpeg', '-v', 'error', '-i', sys.argv[5], '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout, 'f4').reshape(-1, 2).astype(float)[:N] if len(sys.argv) > 5 else np.zeros((1, 2))
FX = M.copy(); M[:] = 0; k = int(.02 * SR); a = np.abs(FX).max(1); a = a[:len(a) // k * k].reshape(-1, k).max(1); a = np.convolve(a, np.ones(5) / 5, 'same'); d = 1 - .35 * np.clip(np.interp(np.arange(N), np.arange(len(a)) * k, a) - .35, 0, 1)
M += FX * .8; M[:len(st)] += st * .75 * d[:len(st), None]
# the radio
V = sys.argv[3] if len(sys.argv) > 3 else '../voice/'
def say(f, t, g=1.0):
    v = load(V + f + '.mp3'); w = np.tanh(hp(lp(v, 3300), 320) * 2.4) * .33; w = w / (np.sqrt(np.mean(w[np.abs(w) > .02] ** 2)) + 1e-9) * .2; c = hp(nz(1700), 1500) * .05 * np.exp(-np.arange(1700) / 500)
    a, b = int((t - .05) * SR), int((t + len(w) / SR + .1) * SR); duck = np.ones(N); duck[a:b] = .42; k = np.ones(4800) / 4800; M[:] *= np.convolve(np.pad(duck, 2400, 'edge'), k, 'same')[2400:-2400, None]
    add(c, t - .06); add(w, t, g); add(c, t + len(w) / SR)
say('in.nine', .7, .8); say('br.all', 10.55); say('lw.red', S6 + 2.55); say('bt.esc.on.1', S7 + .95)
M[int((S9 - .26) * SR):int((S9 + 2.4) * SR)] = 0; say('in.magpie', S9 + 2.75)
# the title
n = SR * 4; x = np.arange(n) / SR; add(blow(4, 120, 1.2, 37), S10, 1); add(sum(np.sin(2 * np.pi * f * x) / (i + 1) for i, f in enumerate([36.71, 73.42, 110, 146.83])) * np.exp(-x * .9), S10, .2)
# the truck, from the film that was there
for ss, d, t in [tuple(map(float, q.split(','))) for q in (sys.argv[4].split(';') if len(sys.argv) > 4 else [])]:
    o = load(sys.argv[2], ss, d); f = int(.04 * SR); o[:f] *= np.linspace(0, 1, f); o[-f:] *= np.linspace(1, 0, f); add(o, t, 1.0)
M = np.tanh(M * 1.05) * .89
w = wave.open(sys.argv[1], 'wb'); w.setparams((2, 2, SR, 0, 'NONE', '')); w.writeframes((M * 32767).astype('<i2').tobytes()); w.close()
