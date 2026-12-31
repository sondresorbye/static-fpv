# Puts the promo together from promo2.json (made by plan.py): python3 cut2.py <width> <film.mp4> [sheet.jpg]
# First: CUT=promo2.json W=<width> FPS=30 node film.mjs shot   and   python3 score/score3.py out/m/score.wav
# OPEN: the opening film. out/m/fx.wav: its effects alone (cine/sound.py without voices and music). GAME: folder with voice/
import sys, os, re, json, subprocess as sp
import numpy as np
from PIL import Image, ImageDraw
W, OUT = int(sys.argv[1]), sys.argv[2]; SHEET = sys.argv[3] if len(sys.argv) > 3 else None; H = W * 9 // 16; FPS = 30; SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__)); D = f'{HERE}/out/lie_{W}_{FPS}'; J = json.load(open(HERE + '/promo2.json')); CUTS, VOICE = J['lie'], J['voice']
OPEN = os.environ['OPEN']; GAME = os.environ['GAME']; END = CUTS[-1]['at'] + CUTS[-1]['len']; n = round(END * SR); NF = round(END * FPS)
if not os.path.exists(D + '/title') or os.environ.get('CARDS'): sp.run(['node', HERE + '/cards.mjs', D, str(W), str(H), str(FPS), str(CUTS[-1]['len'])], check=True)
def pcm(f, af='anull', start=0, sec=None):
    r = sp.run(['ffmpeg', '-v', 'error', '-ss', str(start), *(['-t', str(sec)] if sec else []), '-i', f, '-af', af, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, 2).copy()
rms = lambda s: 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9)
def edge(s, a=.008, b=.012):
    s = s.copy(); i, j = int(SR * a), int(SR * b); s[:i] *= np.linspace(0, 1, i)[:, None]; s[-j:] *= np.linspace(1, 0, j)[:, None]; return s
fx = pcm(HERE + '/out/m/fx.wav'); music = pcm(HERE + '/out/m/score.wav')[:n]; music = np.pad(music, ((0, n - len(music)), (0, 0)))
frames, game = [], np.zeros((n, 2), np.float32)
for c in CUTS:
    a = round(c['at'] * SR); k = round(c['len'] * SR); m = round((c['at'] + c['len']) * FPS) - round(c['at'] * FPS); s = None
    if 'film' in c:
        d = f"{D}/film_{c['id']}"; os.makedirs(d, exist_ok=True); tag = f"{c['film']} {c['len']}"
        if not os.path.exists(d + '/done') or open(d + '/done').read() != tag:
            sp.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(c['film']), '-i', OPEN, '-vf', f"scale={W}:-2,setsar=1,pad={W}:{H}:0:(oh-ih)/2,fps={FPS}", '-frames:v', str(m), '-q:v', '2', '-start_number', '0', d + '/%04d.jpg'], check=True); open(d + '/done', 'w').write(tag)
        frames += [f'{d}/{i:04d}.jpg' for i in range(m)]; i = round(c['film'] * SR); s = fx[i:i + k] * .9
    elif 'shot' in c:
        frames += [f"{D}/{c['id']}/{i:04d}.jpg" for i in range(m)]; s = np.fromfile(f"{D}/{c['id']}/sound.f32", np.float32).reshape(-1, 2)[:k]; r = rms(s); s = s * 10 ** (.6 * (-19 - r) / 20)
        if c['id'] == 'last': s = s * 1.5
        print(f"{c['at']:5.1f} {c['id']:8s} {c['len']:.2f} s  {r:6.1f} -> {rms(s):.1f} dB")
    elif c['card'] == 'title': frames += [f'{D}/title/{i:04d}.jpg' for i in range(m)]
    else: frames += [None] * m; s = pcm(HERE + '/out/m/fx.wav', start=.2, sec=c['len']) * np.linspace(0, .9, k)[:, None]
    if s is not None: s = np.pad(s, ((0, k - len(s)), (0, 0))); game[a:a + k] += edge(s)[:n - a]
miss = [f for f in frames if f and not os.path.exists(f)]
if miss: sys.exit(f'{len(miss)} pictures are missing, the first is {miss[0]}')
voice = np.zeros((n, 2), np.float32); duck = np.ones(n)
for v in VOICE:
    s = pcm(f"{GAME}/voice/{v['f']}.mp3", 'highpass=f=330,lowpass=f=3300,acompressor=threshold=0.1:ratio=4:makeup=2' if v['radio'] else 'highpass=f=90', sec=v.get('to'))
    s = edge(s, .005, .04); s *= 10 ** ((-14 - rms(s[abs(s).max(1) > .02])) / 20) * v.get('g', 1); a = round(v['at'] * SR); s = s[:n - a]; voice[a:a + len(s)] += s; duck[a:a + len(s)] = .5; print(f"voice {v['f']:14s} {v['at']:.2f} to {v['at'] + len(s) / SR:.2f}")
w = int(SR * .1); duck = np.convolve(np.pad(duck, w, 'edge'), np.hanning(2 * w + 1) / np.hanning(2 * w + 1).sum(), 'valid')[:, None]
x = ((music * 1.0 + game * .8) * duck + voice).astype(np.float32); x.tofile(D + '/mix.f32'); raw = ['-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', D + '/mix.f32']
def lufs(f, pre=''):
    e = sp.run(['ffmpeg', '-hide_banner', *f, '-map', '0:a', '-af', pre + 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; e = e[e.rindex('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+)', e)[1]), float(re.search(r'Peak:\s+(-?[\d.inf]+)', e)[1])
lim = lambda g, top: f'volume={g}dB,aresample=192000,alimiter=limit={top:.2f}:attack=2:release=60:level=false,aresample=48000'
g, top = -12.5 - lufs(raw)[0], .8
for _ in range(2): g += -12.5 - lufs(raw, lim(g, top) + ',')[0]
while True:
    sp.run(['ffmpeg', '-y', '-v', 'error', *raw, '-af', lim(g, top), '-t', f'{END:.3f}', '-c:a', 'aac', '-aac_pns', '0', '-b:a', '192k', D + '/a.m4a'], check=True)
    if lufs(['-i', D + '/a.m4a'])[1] < -1 or top < .5: break
    top -= .03
p = sp.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-framerate', str(FPS), '-i', '-', '-an', '-c:v', 'ffv1', D + '/pic.mkv'], stdin=sp.PIPE)
for f in frames:
    im = Image.new('RGB', (W, H)) if f is None else Image.open(f).convert('RGB'); p.stdin.write((im if im.size == (W, H) else im.resize((W, H))).tobytes())
p.stdin.close(); p.wait()
V = ['-c:v', 'libx264', '-preset', 'slow', '-b:v', os.environ.get('RATE', '2350k'), '-maxrate', '7M', '-bufsize', '10M', '-pix_fmt', 'yuv420p', '-passlogfile', D + '/pass']
sp.run(['ffmpeg', '-y', '-v', 'error', '-i', D + '/pic.mkv', *V, '-pass', '1', '-f', 'null', '-'], check=True)
sp.run(['ffmpeg', '-y', '-v', 'error', '-i', D + '/pic.mkv', '-i', D + '/a.m4a', *V, '-pass', '2', '-c:a', 'copy', '-movflags', '+faststart', OUT], check=True)
i, pk = lufs(['-i', OUT]); print(f'{OUT}: {END:.1f} s, {len(frames)} pictures of {NF}, {os.path.getsize(OUT) / 1e6:.1f} MB, {i} LUFS, true peak {pk} dB')
if SHEET: # four stills of every cut: just after it begins, two inside, just before it ends
    tw = 400; th = tw * H // W; cs = [c for c in CUTS if c['id'] != 'dark']; S = Image.new('RGB', (tw * 8, th * -(-len(cs) // 2)))
    for q, c in enumerate(cs):
        a, m = round(c['at'] * FPS), round(c['len'] * FPS)
        for j, u in enumerate((1, m * .35, m * .7, m - 2)):
            im = Image.open(frames[a + int(u)]).convert('RGB').resize((tw, th)); ImageDraw.Draw(im).text((6, th - 14), f"{(a + int(u)) / FPS:.2f}  {c['id'] if j == 0 else ''}", fill=(255, 230, 0)); S.paste(im, ((q % 2 * 4 + j) * tw, q // 2 * th))
    S.save(SHEET, quality=86)
