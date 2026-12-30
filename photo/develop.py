# The darkroom: python develop.py IN.png OUT.webp [WIDTH]. Turns the clean picture into an old print. Fine grain is laid on in the game, it costs too much to store
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, map_coordinates, zoom
W = int(sys.argv[3]) if len(sys.argv) > 3 else 1800
r = np.random.default_rng(4)
im = Image.open(sys.argv[1]).convert('L')
H = W * 2 // 3
a = np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255
s = W / 1500
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
u, v = x / W - .5, (y / H - .5) * 2 / 3
q = u * u + v * v
# an old lens: soft in the corners, light that spills
blur = np.stack([G(a, k * s) for k in (.55, 1.25, 3.2)])
k = np.clip((q - .025) / .24 * 2, 0, 1.99)
i = k.astype(int)
f = k - i
yy, xx = y.astype(int), x.astype(int)
a = blur[i, yy, xx] * (1 - f) + blur[np.minimum(i + 1, 2), yy, xx] * f
hi = np.clip(a - .55, 0, 1)
a = a + .32 * G(hi, 9 * s) + .16 * G(hi, 50 * s)
a = np.clip((a - .055) / .80, 0, 1.2)
a = a ** .88
a = a * a * (3 - 2 * np.clip(a, 0, 1)) * .85 + a * .15
a = a * (1 - 1.05 * q)
n = lambda c, seed: (lambda z: zoom(z, (H / z.shape[0], W / z.shape[1]), order=3)[:H, :W])(np.random.default_rng(seed).normal(0, 1, (max(3, int(H / c / s)), max(3, int(W / c / s)))).astype(np.float32))
a += .013 * n(5, 1) + .008 * n(2.4, 2) + .025 * n(160, 3)  # uneven development
p = .03 + np.clip(a, 0, 1) * .82  # faded: no black and no white
# folded once each way, and carried in a pocket
def crack(d, along, seed, w=1.0, deep=1):
    g = np.random.default_rng(seed)
    m = np.interp(along, np.linspace(0, 1, 90), np.clip(g.normal(.55, .4, 90), .05, 1.2))
    return deep * m * (np.exp(-(d / (1.3 * w * s)) ** 2)), deep * np.exp(-np.abs(d) / (16 * s))
wob = lambda t, seed, amp: np.interp(t, np.linspace(0, 1, 40), np.cumsum(np.random.default_rng(seed).normal(0, amp, 40)))
d1 = (x - W * .343) + .012 * (y - H / 2) + wob(y / H, 5, .8 * s)
d2 = (y - H * .705) - .008 * (x - W / 2) + wob(x / W, 6, .8 * s)
for d, t, sd in ((d1, y / H, 11), (d2, x / W, 12)):
    c, g = crack(d, t, sd)
    p = p * (1 - .10 * g * np.sign(d) * -1) + c * .34 * (.95 - p) * 1.5
# a corner that was bent
d3 = (x - W) * .75 + (y) * -1 * -.66 + 118 * s
d3 = ((W - x) + y * 1.15 - 150 * s) / 1.52
c, g = crack(d3, np.clip(y / (140 * s), 0, 1), 13, 1.1)
p = p * (1 + .07 * g * np.sign(d3)) + c * .5 * (.95 - p)
# stains: a wet ring, and drops
t = np.hypot(x - W * .905, y - H * .93) / s + 6 * n(60, 21)
p *= 1 - .13 * np.exp(-((t - 152) / 5) ** 2) - .05 * (t < 152)
for _ in range(7):
    cx, cy, R = r.uniform(0, W), r.uniform(0, H), r.uniform(7, 26)
    t = np.hypot(x - cx, y - cy) / s + 1.5 * n(20, 30 + _)
    p *= 1 - .10 * np.exp(-((t - R) / 2) ** 2) - .04 * (t < R)
# scratches and dust
for _ in range(34):
    cx, cy, an, L = r.uniform(0, W), r.uniform(0, H), r.normal(1.3, .5), r.uniform(20, 190) * s
    dx, dy = np.cos(an), np.sin(an)
    al, ac = (x - cx) * dx + (y - cy) * dy, -(x - cx) * dy + (y - cy) * dx + .0006 * ((x - cx) * dx + (y - cy) * dy) ** 2 / s
    p += r.uniform(.03, .16) * np.exp(-(ac / (.6 * s)) ** 2) * (np.abs(al) < L / 2)
for _ in range(170):
    cx, cy, R = r.uniform(0, W), r.uniform(0, H), abs(r.normal(0, 1.1)) * s + .5 * s
    x0, x1, y0, y1 = int(max(0, cx - 6)), int(cx + 7), int(max(0, cy - 6)), int(cy + 7)
    p[y0:y1, x0:x1] += r.choice([.3, -.2]) * np.exp(-(((x[y0:y1, x0:x1] - cx) ** 2 + (y[y0:y1, x0:x1] - cy) ** 2) / R ** 2))
Image.fromarray((np.clip(p, 0, 1) * 255).astype(np.uint8)).save(sys.argv[2], quality=int(sys.argv[4]) if len(sys.argv) > 4 else 66, method=6)
