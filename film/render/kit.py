# Small tools for building things in Blender from numbers. Used by shot1.py
import bpy, bmesh, math, os
import numpy as np
from mathutils import Matrix, Vector, Euler
from scipy.ndimage import map_coordinates, zoom

ASSETS = os.environ.get('ASSETS', os.path.join(os.path.dirname(__file__), 'assets'))

# ---- numbers ----
_R = {}
def noise(p, scale, seed=0):
    """smooth noise 0..1 in 2 or 3 dimensions. p: (n, d)"""
    d = p.shape[1]
    n = 256 if d == 2 else 48
    k = (seed, d)
    if k not in _R: _R[k] = np.random.default_rng(seed).random((n,) * d).astype(np.float32)
    return map_coordinates(_R[k], ((p / scale) % n).T, order=1 if len(p) > 3e5 else 3, mode='grid-wrap')
def fbm(p, scale, seed=0, o=4, g=.5):
    a, s, t = 1., 0., 0.
    for i in range(o):
        s = s + a * noise(p, scale / 2 ** i, seed + i); t += a; a *= g
    return s / t
def ss(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
_T = {}
def tex(name, kind, p, size):
    """a scanned picture as numbers, one tile is size metres"""
    k = (name, kind)
    if k not in _T:
        from PIL import Image
        im = Image.open(f'{ASSETS}/textures/{name}/{name}_{kind}_2k.jpg').convert('L')
        _T[k] = np.asarray(im, np.float32) / 255
    a = _T[k]
    return map_coordinates(a, np.stack([(-p[:, 1] / size % 1) * a.shape[0], (p[:, 0] / size % 1) * a.shape[1]]), order=1, mode='grid-wrap')

# ---- shapes: a pile of triangles with a material each ----
class Pile:
    def __init__(s): s.v, s.f, s.m, s.n = [], [], [], 0
    def add(s, v, f, m=0):
        s.v.append(np.asarray(v, np.float32)); s.f.append(np.asarray(f, np.int32) + s.n); s.m.append(np.full(len(f), m, np.int32)); s.n += len(v); return s
    def bm(s, b, m=0, M=None):
        bmesh.ops.triangulate(b, faces=b.faces[:])
        b.verts.index_update()
        v = np.array([x.co[:] for x in b.verts], np.float32).reshape(-1, 3)
        f = np.array([[x.index for x in y.verts] for y in b.faces], np.int32)
        b.free()
        if M is not None: v = v @ np.array(M.to_3x3()).T + np.array(M.translation)
        return s.add(v, f, m)
    def box(s, size, at, rot=(0, 0, 0), bevel=.012, m=0, taper=None):
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
        for x in b.verts:
            x.co = Vector((x.co.x * size[0], x.co.y * size[1], x.co.z * size[2]))
            if taper and x.co.z > 0: x.co.x *= taper[0]; x.co.y *= taper[1]
        if bevel: bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bevel, min(size) * .45), segments=2, profile=.6, affect='EDGES')
        return s.bm(b, m, Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4())
    def cyl(s, r, h, at, axis='z', r2=None, n=24, bevel=.008, m=0, rot=None):
        b = bmesh.new(); bmesh.ops.create_cone(b, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
        if bevel: bmesh.ops.bevel(b, geom=[e for e in b.edges if e.calc_face_angle(0) > .7], offset=bevel, segments=2, profile=.6, affect='EDGES')
        R = Euler(rot) if rot else Euler({'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0), 'z': (0, 0, 0)}[axis])
        return s.bm(b, m, Matrix.Translation(at) @ R.to_matrix().to_4x4())
    def ball(s, r, at, sub=2, m=0, rot=(0, 0, 0), rough=0, seed=0):
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1)
        v = np.array([x.co[:] for x in b.verts]); 
        if rough: v = v * (1 + rough * (fbm(v + 9 + seed * 3.7, .7, 5, 3)[:, None] - .5) * 2)
        for x, c in zip(b.verts, v): x.co = Vector(c)
        r = (r,) * 3 if np.isscalar(r) else r
        return s.bm(b, m, Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*r, 1)))
    def slab(s, prof, x0, x1, bevel=.015, m=0):
        """a side view (y, z) pulled out from x0 to x1"""
        b = bmesh.new()
        A = [b.verts.new((x0, y, z)) for y, z in prof]; B = [b.verts.new((x1, y, z)) for y, z in prof]
        b.faces.new(A[::-1]); b.faces.new(B)
        for i in range(len(prof)): j = (i + 1) % len(prof); b.faces.new((A[i], A[j], B[j], B[i]))
        bmesh.ops.recalc_face_normals(b, faces=b.faces[:])
        if bevel: bmesh.ops.bevel(b, geom=b.edges[:], offset=bevel, segments=2, profile=.6, affect='EDGES')
        return s.bm(b, m)
    def tube(s, pts, r, n=8, m=0):
        pts = np.asarray(pts, float); T = np.gradient(pts, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
        up = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0]); v = []
        r = np.broadcast_to(r, len(pts))
        for p, t, q in zip(pts, T, r):
            a = np.cross(t, up); a /= np.linalg.norm(a) + 1e-9; c = np.cross(a, t)
            w = np.linspace(0, 2 * math.pi, n, endpoint=False); v.append(p + q * (np.cos(w)[:, None] * a + np.sin(w)[:, None] * c))
        f = [(i * n + j, i * n + (j + 1) % n, i * n + n + j) for i in range(len(pts) - 1) for j in range(n)] + [(i * n + (j + 1) % n, i * n + n + (j + 1) % n, i * n + n + j) for i in range(len(pts) - 1) for j in range(n)]
        return s.add(np.concatenate(v), f, m)
    def join(s, o, M=None):
        v, f, m = o.done()
        if M is not None: v = v @ np.array(M.to_3x3()).T + np.array(M.translation)
        s.v.append(v.astype(np.float32)); s.f.append(f + s.n); s.m.append(m); s.n += len(v); return s
    def done(s): return np.concatenate(s.v), np.concatenate(s.f), np.concatenate(s.m)

def mesh(name, v, f, mats, mi=None, vel=None, rest=None, attrs=None, sharp=None, smooth=True):
    """an object from arrays. vel: metres a second for each corner, for the motion blur"""
    old = bpy.data.objects.get(name)
    if old: d = old.data; bpy.data.objects.remove(old); bpy.data.meshes.remove(d)
    me = bpy.data.meshes.new(name); f = np.asarray(f, np.int32); k = f.shape[1]
    me.vertices.add(len(v)); me.vertices.foreach_set('co', np.asarray(v, np.float32).ravel())
    me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype=np.int32))
    for m in mats: me.materials.append(m)
    if mi is not None: me.polygons.foreach_set('material_index', np.asarray(mi, np.int32))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', np.full(len(f), smooth))
    if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
    for n, a in {**({'velocity': vel} if vel is not None else {}), **({'rest': rest} if rest is not None else {}), **(attrs or {})}.items():
        a = np.asarray(a, np.float32); t = 'FLOAT_VECTOR' if a.ndim == 2 else 'FLOAT'
        me.attributes.new(n, t, 'POINT').data.foreach_set('vector' if a.ndim == 2 else 'value', a.ravel())
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

# ---- materials ----
class Mat:
    """nodes in few words"""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name)
        if not s.m.node_tree: s.m.use_nodes = True
        s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.n('ShaderNodeOutputMaterial'); s.cache = {}
    def n(s, kind, inp=None, **kw):
        x = s.t.nodes.new(kind)
        for k, v in kw.items(): setattr(x, k, v)
        for k, v in (inp or {}).items(): s.put(x.inputs[k], v)
        return x
    def put(s, i, v):
        if hasattr(v, 'is_output'): s.t.links.new(v, i)
        else: i.default_value = v
    def math(s, op, a, b=0., c=0., clamp=False):
        return s.n('ShaderNodeMath', {0: a, 1: b, 2: c}, operation=op, use_clamp=clamp).outputs[0]
    def rng(s, v, a, b, c=0., d=1.): return s.n('ShaderNodeMapRange', {'Value': v, 'From Min': a, 'From Max': b, 'To Min': c, 'To Max': d}, interpolation_type='SMOOTHSTEP').outputs[0]
    def mix(s, f, a, b):
        x = s.n('ShaderNodeMix', data_type='RGBA'); s.put(x.inputs[0], f); s.put(x.inputs[6], a); s.put(x.inputs[7], b); return x.outputs[2]
    def mul(s, a, b, f=1.):
        x = s.n('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); s.put(x.inputs[0], f); s.put(x.inputs[6], a); s.put(x.inputs[7], b); return x.outputs[2]
    def attr(s, name, out='Vector'): return s.n('ShaderNodeAttribute', attribute_name=name).outputs[out]
    def scale(s, v, k, off=(0, 0, 0)): return s.n('ShaderNodeMapping', {'Vector': v, 'Scale': (k,) * 3 if np.isscalar(k) else k, 'Location': off}).outputs[0]
    def img(s, name, kind, vec, size, box=True):
        im = bpy.data.images.load(f'{ASSETS}/textures/{name}/{name}_{kind}_2k.jpg', check_existing=True)
        if kind != 'diff': im.colorspace_settings.name = 'Non-Color'
        x = s.n('ShaderNodeTexImage', {'Vector': s.scale(vec, 1 / size)}, image=im)
        if box: x.projection = 'BOX'; x.projection_blend = .3
        return x.outputs['Color']
    def noise(s, vec, scale, detail=4., rough=.55, **kw): return s.n('ShaderNodeTexNoise', {'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough}, **kw).outputs[0]
    def bump(s, h, dist, strength=1., nrm=None):
        x = s.n('ShaderNodeBump', {'Height': h, 'Distance': dist, 'Strength': strength}); 
        if nrm: s.put(x.inputs['Normal'], nrm)
        return x.outputs[0]
    def bsdf(s, **kw):
        x = s.n('ShaderNodeBsdfPrincipled', {k.replace('_', ' '): v for k, v in kw.items()}); s.t.links.new(x.outputs[0], s.out.inputs['Surface']); return x
    def glow(s, col, k):
        x = s.n('ShaderNodeEmission', {'Color': (*col, 1), 'Strength': k}); s.t.links.new(x.outputs[0], s.out.inputs['Surface']); return s

def keys(o, f, M):
    """where o is just before, at and just after picture f, for the motion blur. M(f): a matrix"""
    o.animation_data_clear(); o.rotation_mode = 'QUATERNION'; q0 = None
    for k in (f - 1, f, f + 1):
        l, q, _ = M(k).decompose()
        if q0 and q0.dot(q) < 0: q.negate()
        q0 = q; o.location, o.rotation_quaternion = l, q
        o.keyframe_insert('location', frame=k); o.keyframe_insert('rotation_quaternion', frame=k)
