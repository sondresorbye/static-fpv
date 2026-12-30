# The darkroom: from the raw light to a picture. python grade.py in_dir out_dir [first:last]     png for each exr
import sys, os, glob
import numpy as np, OpenEXR
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
from PIL import Image
EXP = float(os.environ.get('EXP', 1.0))
def read(p):
    c = OpenEXR.File(p).channels(); return np.nan_to_num(np.asarray(c['RGB' if 'RGB' in c else 'RGBA'].pixels)[..., :3].astype(np.float32), posinf=1e4)
def blur(a, s): # wide ones on a small copy
    k = max(1, int(s / 4)); h, w = a.shape[:2]
    b = a[:h // k * k, :w // k * k].reshape(h // k, k, w // k, k, 3).mean((1, 3)); b = gaussian_filter(b, (s / k, s / k, 0))
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); return np.stack([map_coordinates(b[..., i], [(y + .5) / k - .5, (x + .5) / k - .5], order=1, mode='nearest') for i in range(3)], -1) if k > 1 else b
def tone(x): # a film curve: soft in the light, deep in the dark
    a, b, c, d, e = 2.51, .03, 2.43, .59, .14; return np.clip(x * (a * x + b) / (x * (c * x + d) + e), 0, 1)
def grade(a, f):
    h, w = a.shape[:2]; u = w / 1920; r = np.random.default_rng(f)
    a = a * EXP; l = np.minimum(a, 60.)
    g = .55 * blur(l, 5 * u) + .28 * blur(l, 24 * u) + .17 * blur(l, 110 * u); a = a * .90 + g * .13
    hot = np.maximum(l - 5, 0) # a thin streak across what is brightest, as in a wide film lens
    s = blur(np.repeat(gaussian_filter(hot, (1.6 * u, 0, 0)).mean(1, keepdims=True), w, 1) * 0 + gaussian_filter(hot, (1.4 * u, 130 * u, 0)), 1); a = a + s * [.10, .16, .26]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); X, Y = (x - w / 2) / (w / 2), (y - h / 2) / (w / 2); r2 = X * X + Y * Y
    for i, k in ((0, .0014), (2, -.0014)): a[..., i] = map_coordinates(a[..., i], [y + (y - h / 2) * k * r2 * 1.5, x + (x - w / 2) * k * r2 * 1.5], order=1, mode='nearest')
    a = a * (1 - .42 * np.clip(r2, 0, 1.4))[..., None]
    p = tone(a * .95); m = p.mean(-1, keepdims=True); p = m + (p - m) * .90
    p = p + (1 - m) ** 3 * np.array([-.004, .004, .012]) # cold in the dark, warm in the light
    p = np.clip(p, 0, 1) ** (1 / 2.2); p = np.clip(p, 0, 1); p = p * p * (3 - 2 * p) * .35 + p * .65
    n = gaussian_filter(r.normal(0, 1, (h, w, 1)), (.75 * u + .1, .75 * u + .1, 0)); n /= n.std(); c = gaussian_filter(r.normal(0, 1, (h, w, 3)), (.9 * u + .1, .9 * u + .1, 0)); c /= c.std()
    p = p + (n * .010 + c * .004) * (1.2 - .7 * m)
    return (np.clip(p, 0, 1) * 255 + r.random((h, w, 1))).clip(0, 255).astype(np.uint8)
if __name__ == '__main__':
    i, o = sys.argv[1:3]; os.makedirs(o, exist_ok=True); a, b = map(int, sys.argv[3].split(':')) if len(sys.argv) > 3 else (0, 10 ** 9)
    for p in sorted(glob.glob(i + '/*.exr')):
        f = int(os.path.basename(p)[:4]); q = f'{o}/{f:04d}.png'
        if a <= f < b and (os.environ.get('AGAIN') or not os.path.exists(q)): Image.fromarray(grade(read(p), f)).save(q)
