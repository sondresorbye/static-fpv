# python3 cut.py <folder with pictures and sound> <pictures a second> <film.mp4> [sheet.jpg]
# Puts the film together: hard cuts, 8 ms fades on the sound so that nothing clicks, black at the end, -16 LUFS with a true peak under -1 dB.
import sys, os, re, glob, json, subprocess as sp
import numpy as np
D, FPS, OUT = sys.argv[1], int(sys.argv[2]), sys.argv[3]
SHEET = sys.argv[4] if len(sys.argv) > 4 else None
HERE = os.path.dirname(os.path.abspath(__file__))
SR, BLACK = 48000, .5
src = open(HERE + '/shots.js').read()
FILM = [(n, round(float(a) * 30), round(float(b) * 30)) for n, a, b in re.findall(r"\['(\w+)', ([\d.]+), ([\d.]+)\]", src[src.index('window.FILM'):])]
pics, snd, t = [], [], 0
for n, a, b in FILM:
    p = [f'{D}/{n}/{i:04d}.jpg' for i in range(a, b, 30 // FPS)]
    miss = [f for f in p if not os.path.exists(f)]
    if miss: sys.exit(f'{n}: {len(miss)} pictures are missing')
    s = np.fromfile(f'{D}/{n}.f32', np.float32).reshape(-1, 2)[a * SR // 30:]
    m = len(p) * SR // FPS
    s = s[:m]; s = np.pad(s, ((0, m - len(s)), (0, 0))).copy()
    # the game goes from a quiet corridor to a fuel fire: half of the difference in loudness between the cuts is taken out
    s *= 10 ** (.5 * (-17 - 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9)) / 20)
    k = int(SR * .008); r = np.linspace(0, 1, k)[:, None]
    s[:k] *= r; s[-k:] *= r[::-1]
    print(f'{t:5.2f} s  {n:7s} {len(p) / FPS:.2f} s   rms {20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9):.1f} dB  peak {abs(s).max():.2f}')
    pics.append(p); snd.append(s); t += len(p) / FPS
x = np.concatenate(snd + [np.zeros((int(BLACK * SR), 2), np.float32)]).astype(np.float32)
tmp = f'{D}/mix.f32'; x.tofile(tmp)
raw = ['-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', tmp]
def lufs(f, pre=''):
    e = sp.run(['ffmpeg', '-hide_banner', *f, '-af', pre + 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    e = e[e.rindex('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+)', e)[1]), float(re.search(r'Peak:\s+(-?[\d.inf]+)', e)[1])
g = -16 - lufs(raw)[0]
lim = lambda g: f'volume={g}dB,aresample=192000,alimiter=limit=0.68:attack=2:release=60:level=false,aresample=48000'
for _ in range(4): g += -16 - lufs(raw, lim(g) + ',')[0]
from PIL import Image
Image.new('RGB', Image.open(pics[0][0]).size).save(f'{D}/black.jpg')
# one numbered row of pictures, at an exact rate (a list with durations is rounded to 1/25 s and repeats pictures)
seq = f'{D}/seq'; [os.remove(f) for f in glob.glob(seq + '/*')]; os.makedirs(seq, exist_ok=True)
for i, p in enumerate(sum(pics, []) + [f'{D}/black.jpg'] * round(BLACK * FPS)): os.symlink(os.path.abspath(p), f'{seq}/{i:05d}.jpg')
v = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-maxrate', '17M', '-bufsize', '20M', '-pix_fmt', 'yuv420p', '-vf', f'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
sp.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', seq + '/%05d.jpg', *raw, *v, '-af', lim(g), '-c:a', 'aac', '-b:a', '256k', '-t', f'{t + BLACK:.3f}', '-movflags', '+faststart', OUT], check=True)
i, pk = lufs(['-i', OUT])
print(f'{OUT}: {t + BLACK:.2f} s, {os.path.getsize(OUT) / 1e6:.1f} MB, {i} LUFS, true peak {pk} dB, gain {g:.1f} dB')
if SHEET:
    U = np.linspace(.03, 1, 6) if FPS == 30 else (.04, .36, .68, 1)
    pick = [p[round((len(p) - 1) * u)] for p in pics for u in U]
    sp.run(['python3', HERE + '/../sheet.py', SHEET, str(len(U)), '640', *pick], check=True)
