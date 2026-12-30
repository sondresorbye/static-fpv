# The sound of the rough film: rain, engines, blows and motors made here, the lines that are recorded, and a simple bed of music.
#   python3 sound.py out/sound.wav old_film.mp4 ../voice/ cuts music.wav
import numpy as np, subprocess as sp, sys, wave
SR = 48000; END = (lambda c: float(c[3]) + int(c[2]) / 24)([l.split() for l in sp.run(['node', 'edit.mjs', 'list'], capture_output=True, text=True).stdout.splitlines()][-1])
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
# where every shot begins, as edit.mjs says
CUTS = [l.split() for l in sp.run(['node', 'edit.mjs', 'list'], capture_output=True, text=True).stdout.splitlines()]; A = {c[0]: float(c[3]) for c in CUTS}
Q = 60 / 124.4444; D = 6.0; ONE = D - 5  # ONE: the zero of shot 1's own clock
DEAD = 43.42; BANG = 44.34; ON = A['25'] + 4.72  # clock.js: the hunter stands still, and the blast comes at 44.3 after a blink of nothing
# rain. Close to her it drums on the hood. Nothing where she dies
rain = hp(lp(nz(N), 6500), 700) * .02 + lp(nz(N), 500) * .02
add(rain * env([(0, .9), (1.4, 1.1), (2.0, 2.2), (A['1'] - .05, 2.2), (A['1'], 1.4), (D, 1), (DEAD, 1), (DEAD + .3, 2.0), (44.24, 2.0), (44.26, 0), (BANG + .6, 0), (A['24'], .5), (A['24'] + 1, 1.2), (A['snow'], .5), (A['snow'] + .3, 0), (END, 0)]), 0)
for k in range(110): n = 1400; x = np.arange(n) / SR; add((np.sin(2 * np.pi * (520 + 700 * rg.random()) * x) * .4 + lp(nz(n), 2500)) * np.exp(-x * 160) * .09 * rg.random(), 1.2 + rg.random() * 3, 1, rg.random() - .5)  # drops on the hood
# the goggles come down: a rub, and a dull click
add(hp(lp(nz(int(.6 * SR)), 1700), 300) * np.sin(np.pi * np.arange(int(.6 * SR)) / (.6 * SR)) ** 2 * .35, A['27'] - .3); add(lp(nz(2600), 1400) * np.exp(-np.arange(2600) / 380) * 1.1, A['27'] + .15); add(motor(1.3, [(0, 90), (1.3, 90)], 0, [(0, 0), (.05, .1), (1.3, .02)]) * .3, A['27'] + .2)
# shot 1: the ground shakes, and it grows
e = lp(nz(N), 95) * 2.6 * (1 + .5 * np.sign(np.sin(2 * np.pi * 21 * T))) + hp(lp(nz(N), 900), 200) * .16 * (1 + np.sin(2 * np.pi * 13 * T)); add(e * env([(0, .004), (1.5, .02), (3.4, .1), (5.95, .42), (D, .6), (8, .4), (A['2'], .1), (A['16'], .1), (A['14'], .06), (A['14'] + 1.5, 0), (END, 0)]), 0)
for k in range(150): u = rg.random() ** .6 * (D - A['1']) + A['1']; n = 900; add(hp(nz(n), 2500) * np.exp(-np.arange(n) / 90) * .1 * ((u - 2.5) / 3.5) ** 2, u, 1, rg.random() * 1.6 - .8)
for k in np.arange(A['1'], D, .043): x = np.arange(3000) / SR; add((np.sin(2 * np.pi * 2310 * x) + .6 * np.sin(2 * np.pi * 3870 * x)) * np.exp(-x * 90), k + rg.random() * .012, .035 * ((k - 3) / 3) ** 2 * (rg.random() > .3), .15)
add(hp(nz(SR * 2), 3000) * np.exp(-np.arange(SR * 2) / SR * 1.8) * .16, D)  # the flare
KICK = [(1.7, .07, -.5), (3.65, .13, .5), (D, .5, 0), (ONE + 5.94, .7, .4), (ONE + 6.89, 1, -.3), (A['2'] + 2 * Q, .3, .5), (A['2'] + 5 * Q, .35, -.4)]
for s, B in [('3', [(.4, -.6), (1.6, .6), (2.8, -.3), (4, .5)]), ('12', [(.3, -.5), (1.2, .1), (3, .5), (4.4, -.4)]), ('13', [(.3, -.6), (1.4, .4), (2.5, .6)])]: KICK += [(A[s] + b * Q, .6, p) for b, p in B]
KICK += [(A['4'] + .02, 1, 0), (A['4'] + 2 * Q, .5, .5), (A['15'] + .02, .9, -.1), (A['15'] + 2 * Q, 1, .3), (A['16'], 1, 0), (A['16'] + 2 * Q, .6, -.5)]
for t, g, p in KICK: add(blow(3 if g > .6 else 1.6, k=2.2 if g > .6 else 3.4), t, g * .62, p)
for a, b, g in [(6.2, 7.1, .6), (A['2'], A['16'] + .8, .28)]:
    for t in np.arange(a, b, .1): add(hp(lp(nz(2400), 3800), 500) * np.exp(-np.arange(2400) / 380) * g * (rg.random() > .5), t + rg.random() * .02, .5, rg.random() - .5)
# metal that comes down again after a hit
def scrap(t, g): [add(sum(np.sin(2 * np.pi * f * (1 + .1 * rg.random()) * np.arange(9000) / SR) / (i + 1) for i, f in enumerate([410, 977, 1630, 2710])) * np.exp(-np.arange(9000) / 1500), t + .5 + rg.random() * 1.1, g * rg.random(), rg.random() - .5) for _ in range(9)]
scrap(A['4'], .07); scrap(A['15'] + 1, .07); scrap(A['16'], .05)
# her drones: past the lens, three flights (each a dive), and home. Between them the sticks click under her thumbs
add(motor(1.5, [(0, 360), (.35, 560), (1.5, 380)], 0, [(0, .1), (.28, 1.3), (.45, 1), (1.5, .05)]), ONE + 7.6, .75)
add(motor(2.9, [(0, 400), (2.9, 450)], 0, [(0, .3), (2.9, .15)]), A['2'], .5)
def dive(t, d, bl): add(motor(d, [(0, 470), (d * .3, 560), (d * .55, 500), (d * .75, 610), (d, 760)], 0, [(0, .5), (d * .4, .7), (d - .1, 1), (d, .9)]), t, .52); [add(lp(nz(int(.5 * SR)), 1500) * np.sin(np.pi * np.arange(int(.5 * SR)) / (.5 * SR)) ** 3 * .9, t + x, .5, p) for x, p in bl]
dive(A['3'], 6 * Q - .12, [(.9, -.4), (1.4, .6)]); dive(A['12'], 6 * Q - .12, [(1.0, .2), (1.7, .5)]); dive(A['13'], 4 * Q - .12, [(1.0, .5)])
for s in ('21', '26', '22'):
    add(motor(2 * Q, [(0, 520), (2 * Q, 560)], 0, [(0, .16), (2 * Q, .2)]), A[s], .5)
    for t in np.arange(0, 2 * Q - .05, .09): n = 700; add(hp(lp(nz(n), 4200), 900) * np.exp(-np.arange(n) / 110), A[s] + t + rg.random() * .04, .22 if s == '21' else .1)
add(motor(3.8, [(0, 390), (3.8, 380)], 0, [(0, .02), (1, .12), (3.8, .1)]), A['14'], .5, .3)
H = A['7']; add(motor(A['8'] - H, [(0, 400), (2.2, 420), (2.6, 390), (2.75, 720), (3.4, 690), (5, 720), (7.4, 650), (8.2, 520)], 0, [(0, .5), (2.3, .5), (2.6, .85), (6.2, .75), (6.35, .25), (7.4, .5), (8.2, .8)]), H, .5)  # she throws hers round, and hunts it home
add(motor(BANG - A['8'], [(0, 560), (.8, 380), (3.1, 372)], 0, [(0, .8), (.8, .16), (3, .05)]), A['8'], .5)
# men who believe it is over: one shout, far away, without a word (only breath and body)
# the hunter: lower, and out of tune with hers. It is alone at the end
RED = A['14'] + 1.4
def by(t, g, p): n = int(.7 * SR); x = np.arange(n) / SR; add(lp(nz(n), 1900) * np.exp(-((x - .3) / .1) ** 2) * 1.6, t - .3, g, p); add(motor(.7, [(0, 520), (.26, 500), (.36, 330), (.7, 300)], 0, [(0, 0), (.3, 1.6), (.7, 0)], 1.06), t - .3, g, p)
add(motor(35.4 - RED, [(0, 250), (2.5, 300), (3.9, 420)], 0, [(0, 0), (.2, .03), (1.5, .1), (3, .3), (3.7, .9), (3.9, 1.1)], 1.06), RED, .6, -.1)
by(35.4, 1, .3); add(motor(3.95, [(0, 330), (1, 380), (3.95, 420)], 0, [(0, .5), (1, .14), (3, .12), (3.95, .4)], 1.06), 35.4, .5)
by(39.62, 1.1, -.3); add(motor(A['8'] - 39.25, [(0, 430), (.4, 500), (.6, 360), (.8, 300), (.95, 620), (1.15, 260), (1.3, 480), (1.95, 330)], 0, [(0, .5), (.4, 1.1), (.8, .6), (.95, 1), (1.3, .6), (1.95, .5)], 1.06), 39.25, .7, .1)
add(motor(44.26 - A['8'], [(0, 330), (1.3, 360), (1.75, 430), (1.95, 700), (2.15, 760), (2.3, 262), (2.72, 270), (2.8, 620), (3.06, 980)], 0, [(0, .25), (1.3, .4), (1.8, 1), (2.1, 1.3), (2.3, .8), (2.7, .8), (2.8, 1.3), (3.06, 1.7)], 1.06), A['8'], .85)
# her breath. She holds it at the end
def breath(t, g=.1, d=.8): n = int(d * SR); x = np.arange(n) / n; add(hp(lp(nz(n), 1900), 350) * np.sin(np.pi * x) ** 2, t, g)
breath(A['20'] + .1, .4, .9); breath(A['27'] + .3, .55, .8)
for s in ('21', '26', '22'): breath(A[s] + .1, .3, .6)
breath(A['14'] + .3, .4, 1.4)
for t in [.4, 1.4, 2.5, 3.1, 3.9, 4.7, 5.4]: breath(A['7'] + t, .24, .55)
for t in [.6, 1.4]: breath(A['8'] + t, .4, .6)
breath(43.5, .8, .4)
# music: it breaks off when she sees herself
st = np.frombuffer(sp.run(['ffmpeg', '-v', 'error', '-i', sys.argv[5], '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout, 'f4').reshape(-1, 2).astype(float)[:N] if len(sys.argv) > 5 else np.zeros((1, 2))
FX = M.copy(); M[:] = 0; k = int(.02 * SR); a = np.abs(FX).max(1); a = a[:len(a) // k * k].reshape(-1, k).max(1); a = np.convolve(a, np.ones(5) / 5, 'same'); d = 1 - .35 * np.clip(np.interp(np.arange(N), np.arange(len(a)) * k, a) - .35, 0, 1)
M += FX * .8; M[:len(st)] += st * .8 * d[:len(st), None]
M[int(DEAD * SR):, :] = FX[int(DEAD * SR):] * .8; M[int(44.26 * SR):int(BANG * SR)] = 0  # the music is cut dead. Then nothing at all, for a blink
def ring(d): n = int(d * SR); x = np.arange(n) / SR; return (np.sin(2 * np.pi * 3950 * x) + .6 * np.sin(2 * np.pi * 4170 * x)) * np.exp(-x * .85) * np.minimum(1, x * 6)
# the blow: a crack, the ground, and a long tail. After it her ears ring, and what comes down is heard as through wool
k = int(5 * SR); x = np.arange(k) / SR; big = np.tanh((blow(5, 210, .8, 41) * 1.5 + blow(5, 90, .55, 28) * 1.6 + hp(nz(k), 1200) * np.exp(-x * 30) * 1.6 + lp(nz(k), 700) * 1.6 * np.exp(-x * 2.4)) * 1.4); add(big, BANG, 1.05); add(ring(5), BANG + .15, .05)
for _ in range(46): n = 5200; add(lp(nz(n), 240 + 600 * rg.random()) * np.exp(-np.arange(n) / 900) * 2.2, BANG + .75 + 2.2 * rg.random() ** 1.3, .22 * rg.random(), rg.random() * 1.6 - .8)
for t, g in [(.36, 1.1), (.53, .4)]: n = 7000; add(lp(nz(n), 420) * np.exp(-np.arange(n) / 1000) * 3 + hp(lp(nz(n), 2600), 900) * np.exp(-np.arange(n) / 260) * .8, A['24'] + t, g * .5)  # her goggles in the mud
# static: hiss, a hum of the picture, and a tear when the lines lose their hold
hiss = hp(lp(nz(N), 9500), 500) * .16 + hp(nz(N), 5000) * .05 + .02 * np.sign(np.sin(2 * np.pi * 50 * T)); wob = 1 + .3 * np.interp(T, np.arange(0, END + 1, .11), rg.random(int((END + 1) / .11) + 1) - .5)
s0, t0, b0 = A['snow'], A['title'], A['boot']; add(hiss * wob * env([(0, 0), (s0 - .25, 0), (s0 - .2, .25), (s0 - .1, .05), (s0, .7), (s0 + .3, 1), (s0 + .5, .75), (t0 - .5, .7), (t0 - .02, 1.1), (t0, .35), (t0 + .9, .5), (t0 + 2.3, .9), (t0 + 2.5, 1), (A['25'] + .3, .3), (A['25'] + .42, 0), (b0 + .05, 0), (b0 + .15, .5), (b0 + .35, 1), (END - .4, .8), (END, .6)]), 0, 1.25)
for t in [s0 + .02, s0 + .55, t0 + 2.2, A['25'] + .05, b0 + .12, b0 + 1.2]: n = int(.22 * SR); x = np.arange(n) / SR; add(np.sign(np.sin(2 * np.pi * (70 + 900 * x) * x)) * lp(nz(n), 3000) * np.exp(-x * 11), t, .35)
# the voices. radio: as in her ear. Without: he sits beside you
V = sys.argv[3] if len(sys.argv) > 3 else '../voice/'
def say(f, t, g=1.0, radio=1):
    v = load(f if '/' in f else V + f + '.mp3'); w = np.tanh(hp(lp(v, 3300), 320) * 2.4) * .33 if radio else hp(v, 70); w = w / (np.sqrt(np.mean(w[np.abs(w) > .02] ** 2)) + 1e-9) * .2; c = hp(nz(1700), 1500) * .05 * np.exp(-np.arange(1700) / 500)
    a, b = int((t - .05) * SR), int((t + len(w) / SR + .1) * SR); duck = np.ones(N); duck[a:b] = .42; k = np.ones(4800) / 4800; M[:] *= np.convolve(np.pad(duck, 2400, 'edge'), k, 'same')[2400:-2400, None]
    if radio: add(c, t - .06); add(c, t + len(w) / SR)
    add(w, t, g)
say('in.twenty', A['20'] + .1, .8); say('br.all', A['2'] + .6); say('db.turning', A['16'] + 1.75, .85); say('lw.red', 33.15); say(sys.argv[7] if len(sys.argv) > 7 else 'bt.esc.on.1', A['6'] + .15); say('in.magpie', A['snow'] + .55, .95)
# the title
n = SR * 4; x = np.arange(n) / SR; add(blow(4, 120, 1.2, 37), A["title"], 1.0); add(sum(np.sin(2 * np.pi * f * x) / (i + 1) for i, f in enumerate([49, 98, 146.83, 196])) * np.exp(-x * .9), A['title'], .2)
# the truck bed before the old pictures begin: engine and wind
wv = env([(A['25'] - .02, 0), (A['25'] + .05, 1), (A['boot'] - .15, 1), (A['boot'], .22), (END, .22)]); add((lp(nz(N), 120) * 2.2 * (1 + .5 * np.sin(2 * np.pi * 31 * T)) + hp(lp(nz(N), 1800), 250) * .22) * wv, 0, .45)
# the truck, from the film that was there
for ss, d, t in [tuple(map(float, q.split(','))) for q in (sys.argv[4].split(';') if len(sys.argv) > 4 and sys.argv[4] else [])]:
    o = load(sys.argv[2], ss, d); f = int(.04 * SR); o[:f] *= np.linspace(0, 1, f); o[-f:] *= np.linspace(1, 0, f); add(o, t, .62)
# you put them on: a rub, a click, and the set wakes: hiss, two notes, and four motors
B = A['boot']; add(hp(lp(nz(int(.7 * SR)), 1700), 300) * np.sin(np.pi * np.arange(int(.7 * SR)) / (.7 * SR)) ** 2 * .5, B - .75); add(lp(nz(2600), 1400) * np.exp(-np.arange(2600) / 380) * 1.2, B - .04)
for f, a in [(880, 1.35), (1320, 1.47)]: x = np.arange(int(.1 * SR)) / SR; add(np.sin(2 * np.pi * f * x) * np.exp(-x * 9) * .16, B + a)
add(motor(END - B - 1.5, [(0, 180), (.8, 470), (1.2, 520)], 0, [(0, .1), (1.1, 1)]), B + 1.5, .7)
say(sys.argv[6] if len(sys.argv) > 6 else 'in.now', A['25'] + .25, 1.25, 0); say('ll.up', A['boot'] - .35, .95, 0)
M = np.tanh(M * 1.05) * .89
w = wave.open(sys.argv[1], 'wb'); w.setparams((2, 2, SR, 0, 'NONE', '')); w.writeframes((M * 32767).astype('<i2').tobytes()); w.close()
