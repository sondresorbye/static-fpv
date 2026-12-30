# Puts the promo video together from cut.json: python3 cut.py <lie|stand> <width> <pictures a second> <film.mp4> [sheet.jpg]
# First: node film.mjs shot (pictures and sound of the cuts) and python3 music.py out (or music_stand.f32 for the standing one).
# A flight of Sondre's own goes in by name: own/<cut id>.mp4 (made with test/replayfilm.mjs) replaces the cut with that id, from the second in "own" in cut.json (0 if it is not there).
import sys, os, re, json, glob, subprocess as sp
import numpy as np
from PIL import Image
WHAT, W, FPS, OUT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
SHEET = sys.argv[5] if len(sys.argv) > 5 else None
HERE = os.path.dirname(os.path.abspath(__file__)); D = f'{HERE}/out/{WHAT}_{W}_{FPS}'; SR = 48000
os.makedirs(D, exist_ok=True)
STAND = WHAT == 'stand'; H = W * 16 // 9 if STAND else W * 9 // 16; H -= H % 2
J = json.load(open(HERE + '/cut.json')); BUILDS = json.load(open(HERE + '/builds.json')); CUTS = J[WHAT]; VOICE = J['standvoice' if STAND else 'voice']
END = CUTS[-1]['at'] + CUTS[-1]['len']; n = round(END * SR); rng = np.random.default_rng(3)
t = 0
for c in CUTS:
    if abs(c['at'] - t) > 1e-6: sys.exit(f"{c['id']}: begins at {c['at']}, the one before ends at {t}")
    t = round(t + c['len'], 6)
sp.run(['node', HERE + '/cards.mjs', D, str(W), str(H), str(FPS), str(CUTS[-1]['len'])], check=True)
def pcm(f, af='anull', start=0, sec=None):
    r = sp.run(['ffmpeg', '-v', 'error', '-ss', str(start), *(['-t', str(sec)] if sec else []), '-i', f, '-af', af, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, 2).copy()
rms = lambda s: 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9)
def edge(s, a=.008, b=.008):
    s = s.copy(); i, j = int(SR * a), int(SR * b); s[:i] *= np.linspace(0, 1, i)[:, None]; s[-j:] *= np.linspace(1, 0, j)[:, None]; return s
def snow(k, m): # the search: black, then rows of static that come and go. k: 0 to 1
    r = rng.standard_normal((H // 2, W // 4)); r = r * .6 + np.roll(r, 1, 1) * .5
    row = np.repeat(rng.random(H // 14 + 1), 7)[:H // 2, None]
    a = np.clip(.42 + .3 * r, 0, 1) * (row < k * 1.15) * k
    return Image.fromarray((np.repeat(a[..., None], 3, 2) * 235).astype(np.uint8)).resize((W, H), Image.BILINEAR)
frames, game = [], np.zeros((n, 2), np.float32)
for c in CUTS:
    m = round(c['len'] * FPS); a = round(c['at'] * SR); k = round(c['len'] * SR); own = f"{HERE}/own/{c['id']}.mp4"
    if not STAND and os.path.exists(own):
        d = f"{D}/own_{c['id']}"; sp.run(['rm', '-rf', d]); os.makedirs(d); s0 = c.get('own', 0)
        sp.run(['ffmpeg', '-v', 'error', '-ss', str(s0), '-t', str(c['len']), '-i', own, '-vf', f'fps={FPS},scale={W}:{H}', '-q:v', '2', '-start_number', '0', d + '/%04d.jpg'], check=True)
        frames += [f'{d}/{i:04d}.jpg' for i in range(m)]; s = pcm(own, start=s0, sec=c['len'])
    elif c.get('card') == 'search': frames += [('snow', max(0, (i / m - .3) / .7) ** 1.4) for i in range(m)]; s = rng.standard_normal((k, 2)).astype(np.float32) * .1 * (np.clip(np.linspace(-.3 / .7, 1, k), 0, 1) ** 2)[:, None]
    elif c.get('card') == 'black': frames += [None] * m; continue
    elif c.get('card') == 'title': frames += [f'{D}/title/{i:04d}.jpg' for i in range(m)]; continue
    else:
        # dead: from this second the picture stays lost. The static is the game's own, from the first pictures of "again"
        frames += [f"{D}/{c['id']}/{i:04d}.jpg" if i / FPS < c.get('dead', 99) else f"{D}/again/{i % 5:04d}.jpg" for i in range(m)]; s = np.fromfile(f"{D}/{c['id']}/sound.f32", np.float32).reshape(-1, 2)
    s = s[:k]; s = np.pad(s, ((0, k - len(s)), (0, 0)))
    r0 = rms(s)
    if not c.get('card'): s = s * 10 ** ((.6 * (-19 - r0) + c.get('g', 0)) / 20) # the cuts are brought nearer to each other in loudness
    game[a:a + k] += edge(s)[:n - a]
    print(f"{c['at']:5.1f} {c['id']:8s} {c['len']:.1f} s   {r0:6.1f} -> {rms(s):.1f} dB  peak {abs(s).max():.2f}")
miss = [f for f in frames if isinstance(f, str) and not os.path.exists(f)]
if miss: sys.exit(f'{len(miss)} pictures are missing, the first is {miss[0]}')
music = np.fromfile(f"{HERE}/out/{'music_stand' if STAND else 'music'}.f32", np.float32).reshape(-1, 2)[:n]; music = np.pad(music, ((0, n - len(music)), (0, 0)))
voice = np.zeros((n, 2), np.float32); duck = np.ones(n); says = []
for i, v in enumerate(VOICE):
    s = pcm(f"{BUILDS[J['folders'].get(v['f'], 'next')]}/voice/{v['f']}.mp3", 'highpass=f=330,lowpass=f=3300,acompressor=threshold=0.1:ratio=4:makeup=2' if v.get('radio') else 'highpass=f=90', sec=v.get('to'))
    s = edge(s, .005, .06 if v.get('to') else .01); s *= 10 ** ((-15 - rms(s[abs(s).max(1) > .02])) / 20) * v['g']; a = round(v['at'] * SR); s = s[:n - a]; voice[a:a + len(s)] += s
    duck[a:a + len(s)] = .5; says.append((v['at'], v['at'] + len(s) / SR + .25, Image.open(f'{D}/say{i}.png').convert('RGBA')))
w = int(SR * .12); duck = np.convolve(np.pad(duck, w, 'edge'), np.hanning(2 * w + 1) / np.hanning(2 * w + 1).sum(), 'valid')[:, None]
x = (music * 1.0 + game * .8) * duck + voice
x[:, :] = x; x.astype(np.float32).tofile(D + '/mix.f32'); raw = ['-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', D + '/mix.f32']
def lufs(f, pre=''):
    e = sp.run(['ffmpeg', '-hide_banner', *f, '-af', pre + 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; e = e[e.rindex('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+)', e)[1]), float(re.search(r'Peak:\s+(-?[\d.inf]+)', e)[1])
lim = lambda g: f'volume={g}dB,aresample=192000,alimiter=limit=0.62:attack=2:release=60:level=false,aresample=48000'
g = -14.5 - lufs(raw)[0]
for _ in range(3): g += -14.5 - lufs(raw, lim(g) + ',')[0]
# the sound is packed first: packing can lift the peaks, so the limit is lowered until what comes out is under -1.2 dB
top = .62
while True:
    sp.run(['ffmpeg', '-y', '-v', 'error', *raw, '-af', lim(g).replace('0.62', f'{top:.2f}'), '-t', f'{END:.3f}', D + '/a.wav'], check=True)
    sp.run(['ffmpeg', '-y', '-v', 'error', '-i', D + '/a.wav', '-c:a', 'aac', '-b:a', '256k', D + '/a.m4a'], check=True)
    if lufs(['-i', D + '/a.m4a'])[1] < -1.2 or top < .4: break
    top -= .03
p = sp.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-framerate', str(FPS), '-i', '-', '-i', D + '/a.m4a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17' if FPS == 30 else '21', '-maxrate', '12M', '-bufsize', '16M', '-pix_fmt', 'yuv420p', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'copy', '-t', f'{END:.3f}', '-movflags', '+faststart', OUT], stdin=sp.PIPE)
still = {}; want = [round((c['at'] + c['len'] * u) * FPS) for c in CUTS for u in (.03, .35, .68, .97)]
for i, f in enumerate(frames):
    im = Image.new('RGB', (W, H)) if f is None else snow(f[1], i) if isinstance(f, tuple) else Image.open(f).convert('RGB')
    if im.size != (W, H): im = im.resize((W, H))
    for a, b, q in says:
        if a <= i / FPS < b: im.paste(q, (0, 0), q)
    if i in want: still[i] = im.resize((480, 480 * H // W) if not STAND else (240, 427))
    p.stdin.write(im.tobytes())
p.stdin.close(); p.wait()
i, pk = lufs(['-i', OUT]); print(f'{OUT}: {END:.1f} s, {os.path.getsize(OUT) / 1e6:.1f} MB, {i} LUFS, true peak {pk} dB, gain {g:.1f} dB')
if SHEET:
    s0 = next(iter(still.values())).size; R = -(-len(want) // 8); S = Image.new('RGB', (s0[0] * 8, s0[1] * R))
    for j, i in enumerate(want): S.paste(still[min(i, len(frames) - 1)] if i in still else list(still.values())[-1], (j % 8 * s0[0], j // 8 * s0[1]))
    S.save(SHEET, quality=88)
