# A quick look at the nine heads, for work on heads.py: python look.py OUT.png [names]
import sys, bpy, numpy as np, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import heads
from scene import reset, obj, sun, cycles, matte
names = sys.argv[2:] or list(heads.WHO)
reset()
for i, n in enumerate(names):
    o, L, K = heads.make(n, .0017)
    X = (i % 5) * .3
    Y = -(i // 5) * .4
    M = np.array([[1, 0, 0, X], [0, 1, 0, Y], [0, 0, 1, 0]])
    for k, v, f, c in L: obj(n + k, v @ M[:, :3].T + M[:, 3], f, c, k)
    H = heads.hat(n, o, K)
    if H is not None:
        v, f = heads.mesh(H.astype(np.float32), K[1], K[2])
        obj(n + 'hat', v + M[:, 3], f, np.full(len(v), .09), 'cloth')
w = min(5, len(names)); r = (len(names) + 4) // 5
sun()
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(w * .3, r * .4 * 1.0) * 1.02
co = bpy.data.objects.new('c', cam); bpy.context.scene.collection.objects.link(co); co.location = ((w - 1) * .15, -2, .09 - (r - 1) * .2); co.rotation_euler = (np.pi / 2, 0, 0); bpy.context.scene.camera = co
cycles(1500, int(1500 * r * .4 / (w * .3)), 48, sys.argv[1])
