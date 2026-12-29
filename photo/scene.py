# What the picture and the test pictures share. Everything comes in with y up, as in the game, and is turned here
import bpy, numpy as np, math
mats = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats.clear()


def matte(kind):
    if kind in mats: return mats[kind]
    rough, bump, scale, spec = {'skin': (.55, .15, 900, .35), 'eye': (.12, 0, 1, .5), 'hair': (.6, .3, 1500, .3), 'cloth': (.95, .5, 420, .1), 'coarse': (.95, .7, 180, .1), 'metal': (.38, .1, 300, .5), 'dull': (.7, .3, 200, .25),
                                'earth': (1, 1, 25, .05), 'glass': (.05, 0, 1, .8), 'wood': (.9, .5, 60, .1), 'leather': (.55, .4, 250, .3)}[kind]
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    a = t.nodes.new('ShaderNodeVertexColor')
    a.layer_name = 'c'
    t.links.new(a.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    if kind == 'skin':
        b.inputs['Subsurface Weight'].default_value = .12
        b.inputs['Subsurface Radius'].default_value = (.006, .006, .006)
        b.inputs['Subsurface Scale'].default_value = .5
    if bump:
        n = t.nodes.new('ShaderNodeTexNoise')
        g = t.nodes.new('ShaderNodeNewGeometry')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = 4
        p = t.nodes.new('ShaderNodeBump')
        p.inputs['Strength'].default_value = bump
        p.inputs['Distance'].default_value = .5 / scale
        t.links.new(g.outputs['Position'], n.inputs['Vector'])
        t.links.new(n.outputs[0], p.inputs['Height'])
        t.links.new(p.outputs[0], b.inputs['Normal'])
    mats[kind] = m
    return m


def obj(name, v, f, c, kind, smooth=True):
    v = np.asarray(v, np.float64)
    v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)
    me = bpy.data.meshes.new(name)
    me.from_pydata(v.tolist(), [], np.asarray(f).tolist())
    a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
    c = np.broadcast_to(np.asarray(c, np.float32), (len(v),))
    a.data.foreach_set('color', np.stack([c, c, c, np.ones_like(c)], 1).ravel())
    me.materials.append(matte(kind))
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def sun(el=26, az=-32, power=4.2, sky=.55, size=.9, seen=None):
    # az: degrees to the left of the camera's back
    l = bpy.data.lights.new('sun', 'SUN')
    l.energy = power
    l.angle = math.radians(size)
    o = bpy.data.objects.new('sun', l)
    o.rotation_euler = (math.radians(90 - el), 0, math.radians(az))
    bpy.context.scene.collection.objects.link(o)
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = sky
    if seen:  # the sky the camera sees is brighter than the light it gives
        t = w.node_tree
        l = t.nodes.new('ShaderNodeLightPath')
        m = t.nodes.new('ShaderNodeMapRange')
        m.inputs['To Min'].default_value, m.inputs['To Max'].default_value = sky, seen
        t.links.new(l.outputs['Is Camera Ray'], m.inputs['Value'])
        t.links.new(m.outputs[0], t.nodes['Background'].inputs[1])
    bpy.context.scene.world = w


def cycles(w, h, samples, path, exr=False):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 5
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.view_settings.view_transform = 'Standard'
    s.render.image_settings.file_format = 'OPEN_EXR' if exr else 'PNG'
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
