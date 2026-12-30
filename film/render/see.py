# The models in plain light, to check them: python see.py out.png tank|men|drone
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shot1 import *
from mathutils import Vector
out, what = sys.argv[1:3]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = 24; c.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 1600, 900
M = materials(); TM = [M[x] for x in ('paint', 'steel', 'rubber', 'canvas', 'glass', 'lamp', 'wood')]
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .7, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
d = bpy.data.lights.new('s', 'SUN'); d.energy = 4; o = bpy.data.objects.new('s', d); o.rotation_euler = (.7, .3, .4); sc.collection.objects.link(o)
if what == 'tank':
    v, f, m = MO.tank_hull(); mesh('hull', v, f, TM, m, rest=v, sharp=35); v, f, m = MO.tank_turret(); mesh('tur', v + [0, .25, 1.4], f, TM, m, rest=v + [0, 0, 1.4], sharp=35); v, f, m, r = MO.tracks(.3); mesh('tr', v, f, [M['track'] if x is M['steel'] else x for x in TM], m, rest=r, sharp=35); at, to, L = (3.6, 7.6, 1.5), (0, 1.2, 1.1), 35
if what == 'men':
    P = [MO.man_parts(i) for i in range(5)]
    for i in range(5): v, f, m, r = MO.man(P[i], MO.run_pose(i / 5, .45, 1.05, crouch=.1), Tr(i * 1.1 - 2.2, 0, .95) @ Z(-.9)); mesh(f'm{i}', v, f, [M[x] for x in ('skin', 'uni', 'gear', 'gun')], m, rest=r, sharp=50)
    at, to, L = (0, 6, 1.2), (0, 0, .95), 40
if what == 'drone':
    v, f, m, q = MO.drone(); mesh('d', v, f, [M[x] for x in ('carbon', 'plastic', 'wrap', 'glass', 'led', 'prop')], m, rest=v, sharp=35); at, to, L = (.3, .42, .22), (0, 0, 0), 40
mesh('g', np.array([[-20, -20, 0], [20, -20, 0], [20, 20, 0], [-20, 20, 0.]]) - ([0, 0, .1] if what == 'drone' else [0, 0, 0]), [[0, 1, 2, 3]], [M['black']])
cd = bpy.data.cameras.new('c'); cd.lens = L; cd.clip_start = .01; o = bpy.data.objects.new('c', cd); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o); sc.camera = o
sc.view_settings.view_transform = 'Filmic'; sc.view_settings.exposure = 1.6; sc.render.filepath = out; bpy.ops.render.render(write_still=True); sys.stdout.flush(); os._exit(0)
