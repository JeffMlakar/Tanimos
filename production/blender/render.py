"""Tanimos 3D shots, built from the game's own geometry (production/build/scene.json).

    blender -b -P production/blender/render.py -- <shot> [--samples N] [--scale PCT] [--out file.png]

Shots: table, banner, cover, closeup, cards, box, stl.
Everything in the scene is generated here: lacquered wooden shapes with inlaid dots, printed cards
(textures from production/build/cards), a felt table, three lights. Units are metres; one game unit
is 25 mm, the size of the print-and-play shapes.
"""
import bpy, bmesh, json, math, os, random, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BUILD = os.path.join(ROOT, 'build')
U = 0.025          # metres per game unit
TH = 0.006         # thickness of a shape
COL = {'L': (0.016, 0.150, 0.630), 'M': (0.012, 0.330, 0.070), 'S': (0.660, 0.020, 0.045), 'Q': (0.012, 0.012, 0.014), 'P': (0.900, 0.880, 0.830)}
DOTCOL = {'L': (0.95, 0.95, 0.93), 'M': (0.95, 0.95, 0.93), 'S': (0.95, 0.95, 0.93), 'Q': (0.95, 0.95, 0.93), 'P': (0.012, 0.012, 0.014)}

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(name, default):
    return type(default)(argv[argv.index(name) + 1]) if name in argv else default
SHOT = argv[0] if argv else 'table'
SAMPLES = opt('--samples', 220)
SCALE = opt('--scale', 100)
OUT = opt('--out', os.path.join(ROOT, 'build', 'renders', SHOT + '.png'))
SCENE = json.load(open(os.path.join(BUILD, 'scene.json')))
rnd = random.Random(7)

# ---------------------------------------------------------------------------------- basics
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in [k for k in opt('--device', 'CPU').split(',') if k != 'CPU']:
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == kind
                sc.cycles.device = 'GPU'
                break
        except Exception:
            pass
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 8
    sc.view_settings.view_transform = 'Filmic'
    sc.view_settings.look = 'Medium High Contrast'
    sc.render.resolution_percentage = SCALE
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    return sc

MATS = {}
def principled(name, color, rough=0.3, clearcoat=0.0, metallic=0.0, sheen=0.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Clearcoat'].default_value = clearcoat
    b.inputs['Clearcoat Roughness'].default_value = 0.06
    b.inputs['Metallic'].default_value = metallic
    b.inputs['Sheen'].default_value = sheen
    MATS[name] = m
    return m

def lacquer(t):
    """Painted wood under a clear coat, with a faint grain in the gloss so it does not look like plastic."""
    name = 'lacquer_' + t
    if name in MATS:
        return MATS[name]
    m = principled(name, COL[t], rough=0.34, clearcoat=0.35)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tex = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (40, 900, 40)
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 3.0
    noise.inputs['Detail'].default_value = 6.0
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.035
    bump.inputs['Distance'].default_value = 0.0004
    nt.links.new(tex.outputs['Object'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], noise.inputs['Vector'])
    nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m

def felt():
    m = principled('felt', (0.020, 0.105, 0.058), rough=1.0, sheen=1.0)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Sheen Tint'].default_value = 0.6
    b.inputs['Specular'].default_value = 0.05
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 2600
    noise.inputs['Detail'].default_value = 3
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.5
    bump.inputs['Distance'].default_value = 0.0003
    nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    # large soft mottling so the cloth is not a flat colour
    big = nt.nodes.new('ShaderNodeTexNoise')
    big.inputs['Scale'].default_value = 9
    big.inputs['Detail'].default_value = 4
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.3
    ramp.color_ramp.elements[0].color = (0.016, 0.085, 0.047, 1)
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[1].color = (0.026, 0.125, 0.068, 1)
    nt.links.new(big.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    return m

def wood():
    """A walnut table top: long grain from stretched noise, a satin finish."""
    m = principled('wood', (0.2, 0.1, 0.05), rough=0.42)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.6, 26.0, 1.0)
    mp.inputs['Rotation'].default_value = (0, 0, 0.12)
    warp = nt.nodes.new('ShaderNodeTexNoise')            # slow waviness of the grain
    warp.inputs['Scale'].default_value = 1.4
    warp.inputs['Detail'].default_value = 2.0
    mix = nt.nodes.new('ShaderNodeMixRGB')
    mix.inputs['Fac'].default_value = 0.06
    grain = nt.nodes.new('ShaderNodeTexNoise')
    grain.inputs['Scale'].default_value = 5.5
    grain.inputs['Detail'].default_value = 9.0
    grain.inputs['Roughness'].default_value = 0.62
    fine = nt.nodes.new('ShaderNodeTexNoise')
    fine.inputs['Scale'].default_value = 70.0
    fine.inputs['Detail'].default_value = 4.0
    add = nt.nodes.new('ShaderNodeMath')
    add.operation = 'ADD'
    mul = nt.nodes.new('ShaderNodeMath')
    mul.operation = 'MULTIPLY'
    mul.inputs[1].default_value = 0.16
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.36, (0.030, 0.013, 0.006, 1)
    e[1].position, e[1].color = 0.74, (0.150, 0.068, 0.028, 1)
    mid = ramp.color_ramp.elements.new(0.55)
    mid.color = (0.085, 0.036, 0.015, 1)
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.12
    bump.inputs['Distance'].default_value = 0.0005
    L = nt.links.new
    L(tc.outputs['Object'], mp.inputs['Vector'])
    L(tc.outputs['Object'], warp.inputs['Vector'])
    L(mp.outputs['Vector'], mix.inputs['Color1'])
    L(warp.outputs['Color'], mix.inputs['Color2'])
    L(mix.outputs['Color'], grain.inputs['Vector'])
    L(mp.outputs['Vector'], fine.inputs['Vector'])
    L(fine.outputs['Fac'], mul.inputs[0])
    L(grain.outputs['Fac'], add.inputs[0])
    L(mul.outputs['Value'], add.inputs[1])
    L(add.outputs['Value'], ramp.inputs['Fac'])
    L(ramp.outputs['Color'], b.inputs['Base Color'])
    L(add.outputs['Value'], bump.inputs['Height'])
    L(bump.outputs['Normal'], b.inputs['Normal'])
    return m

def image_mat(name, path, rough=0.45, alpha=True, emission=0.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    img = nt.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(path, check_existing=True)
    img.extension = 'EXTEND'
    nt.links.new(img.outputs['Color'], b.inputs['Base Color'])
    if alpha:
        nt.links.new(img.outputs['Alpha'], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular'].default_value = 0.3
    m.blend_method = 'CLIP'
    MATS[name] = m
    return m

def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj

# ---------------------------------------------------------------------------------- shapes
def make_piece(p, loc=None, rot=0.0, z=0.0, lift=0.0, tilt=(0.0, 0.0)):
    """p: {t, verts, dots, c} in game units (y down). Placed where the data says unless loc is given."""
    cx, cy = p['c']
    pts = [((x - cx) * U, -(y - cy) * U) for x, y in p['verts']]
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0)) for x, y in pts]
    face = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, verts=[e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(0, 0, TH))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('piece_' + p['t'])
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    me.use_auto_smooth = True
    me.auto_smooth_angle = math.radians(40)
    ob = link(bpy.data.objects.new('piece_' + p['t'], me))
    ob.data.materials.append(lacquer(p['t']))
    bev = ob.modifiers.new('bevel', 'BEVEL')
    bev.width = 0.00075
    bev.segments = 4
    bev.limit_method = 'ANGLE'
    # dots: thin inlaid discs, proud of the surface by a hair
    bm = bmesh.new()
    for x, y in p['dots']:
        r = bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=0.0016, radius2=0.0016, depth=0.0003)
        bmesh.ops.translate(bm, verts=r['verts'], vec=((x - cx) * U, -(y - cy) * U, TH + 0.00002))
    dm = bpy.data.meshes.new('dots')
    bm.to_mesh(dm)
    bm.free()
    for poly in dm.polygons:
        poly.use_smooth = True
    dm.use_auto_smooth = True
    dots = link(bpy.data.objects.new('dots', dm))
    dots.data.materials.append(principled('dot_' + ('dark' if p['t'] == 'P' else 'light'), DOTCOL[p['t']], rough=0.35, clearcoat=0.3))
    dots.parent = ob
    if loc is None:
        loc = (cx * U, -cy * U)
    ob.location = (loc[0], loc[1], z + lift)
    ob.rotation_euler = (tilt[0], tilt[1], rot)
    return ob

def board_pieces(pieces, centre=True, at=(0.0, 0.0), turn=0.0, explode=0.0, jitter=True):
    """A group of shapes laid as in the data, optionally moved, turned and pushed apart."""
    xs = [v[0] for p in pieces for v in p['verts']]
    ys = [v[1] for p in pieces for v in p['verts']]
    bx, by = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2) if centre else (0, 0)
    out = []
    for p in pieces:
        dx, dy = (p['c'][0] - bx) * U, -(p['c'][1] - by) * U
        d = math.hypot(dx, dy) or 1
        dx, dy = dx + explode * dx / d, dy + explode * dy / d
        c, s = math.cos(turn), math.sin(turn)
        x, y = at[0] + dx * c - dy * s, at[1] + dx * s + dy * c
        if jitter:
            x += rnd.uniform(-0.00015, 0.00015); y += rnd.uniform(-0.00015, 0.00015)
        out.append(make_piece(p, loc=(x, y), rot=turn + (rnd.uniform(-0.004, 0.004) if jitter else 0)))
    return out

def loose_piece(t, loc, rot, **kw):
    return make_piece(SCENE['types'][t], loc=loc, rot=rot, **kw)

def card(name, loc, rot=0.0, z=0.0004, tilt=(0.0, 0.0)):
    w, h = SCENE['cardSize'][0] / 1000, SCENE['cardSize'][1] / 1000
    bpy.ops.mesh.primitive_plane_add(size=1)
    ob = bpy.context.active_object
    ob.scale = (w, h, 1)
    ob.location = (loc[0], loc[1], z)
    ob.rotation_euler = (tilt[0], tilt[1], rot)
    ob.data.materials.append(image_mat(name, os.path.join(BUILD, 'cards', name + '.png')))
    return ob

def deck(loc, rot=0.0, n=30):
    """A stack of face-down cards: a block of paper with the card back on top."""
    w, h, t = SCENE['cardSize'][0] / 1000, SCENE['cardSize'][1] / 1000, n * 0.0003
    bpy.ops.mesh.primitive_cube_add(size=1)
    ob = bpy.context.active_object
    ob.scale = (w - 0.001, h - 0.001, t)
    ob.location = (loc[0], loc[1], t / 2)
    ob.rotation_euler = (0, 0, rot)
    ob.data.materials.append(principled('paper_edge', (0.80, 0.77, 0.70), rough=0.8))
    bev = ob.modifiers.new('bevel', 'BEVEL')
    bev.width = 0.0025
    bev.segments = 5
    bev.affect = 'EDGES'
    bev.limit_method = 'ANGLE'
    bev.angle_limit = math.radians(100)   # only the four vertical corners would exceed... keep it simple
    card('card_back', loc, rot, z=t + 0.0002)
    return ob

def table(size=6.0):
    bpy.ops.mesh.primitive_plane_add(size=size)
    ob = bpy.context.active_object
    ob.data.materials.append(felt() if opt('--surface', 'wood') == 'felt' else wood())
    return ob

# ---------------------------------------------------------------------------------- light and camera
def world(strength=0.35, rot=0.0, hdr='interior.exr', transparent=False):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('world')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    base = os.path.join(os.path.dirname(bpy.app.binary_path), '%d.%d' % bpy.app.version[:2], 'datafiles', 'studiolights', 'world', hdr)
    if os.path.exists(base):
        env = nt.nodes.new('ShaderNodeTexEnvironment')
        env.image = bpy.data.images.load(base)
        tc = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Rotation'].default_value = (0, 0, rot)
        nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
        nt.links.new(env.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = strength
    sc.render.film_transparent = transparent

def area(loc, target, power, size, color=(1, 1, 1)):
    d = bpy.data.lights.new('area', 'AREA')
    d.energy = power
    d.size = size
    d.color = color
    ob = link(bpy.data.objects.new('area', d))
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return ob

def camera(loc, target, lens=50, fstop=None, res=(1920, 1080), focus=None, shift=(0.0, 0.0)):
    sc = bpy.context.scene
    d = bpy.data.cameras.new('cam')
    d.lens = lens
    d.sensor_width = 36
    d.clip_start = 0.005
    d.shift_x, d.shift_y = shift
    ob = link(bpy.data.objects.new('cam', d))
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if fstop:
        d.dof.use_dof = True
        d.dof.focus_distance = (Vector(focus or target) - Vector(loc)).length
        d.dof.aperture_fstop = fstop
    sc.camera = ob
    sc.render.resolution_x, sc.render.resolution_y = res
    return ob

def studio_lights(key=45, fill=12, rim=30, k=0.16):
    key, fill, rim = key * k, fill * k, rim * k
    area((-0.55, -0.25, 0.85), (0, 0, 0), key, 0.7, (1.0, 0.95, 0.88))       # warm key, upper left
    area((0.75, -0.5, 0.45), (0, 0, 0), fill, 1.0, (0.9, 0.95, 1.0))          # cool fill, right
    area((0.25, 0.85, 0.5), (0, 0, 0), rim, 0.5, (1.0, 0.97, 0.92))           # rim from behind

def cname(i):
    return 'card_%02d' % i

# ---------------------------------------------------------------------------------- scenes
def game_table():
    """A real position from a bot game: the picture in the middle, my shapes and cards in front."""
    table()
    board_pieces(SCENE['board'], at=(0.0, 0.02))
    hand = SCENE['hands'][0]
    for i, cid in enumerate(hand):                                   # my three goal cards
        card(cname(cid), (-0.035 + i * 0.070, -0.165), rot=rnd.uniform(-0.03, 0.03))
    for i, t in enumerate(SCENE['caches'][0][:3]):                   # my three shapes
        loose_piece(t, (-0.215 + i * 0.058, -0.150 + (i % 2) * 0.014), rnd.uniform(0, 6.28))
    for i, t in enumerate(SCENE['offer']):                           # the offer
        loose_piece(t, (0.185, 0.095 - i * 0.062), rnd.uniform(0, 6.28))
    deck((-0.200, 0.085), rot=0.12)
    for i, cid in enumerate(SCENE['hands'][1]):                      # the other player's cards
        card(cname(cid), (0.0 + i * 0.070, 0.215), rot=math.pi + rnd.uniform(-0.04, 0.04))
    for i, t in enumerate(SCENE['caches'][1][:3]):
        loose_piece(t, (-0.19 + i * 0.058, 0.215), rnd.uniform(0, 6.28))
    for i, cid in enumerate(SCENE['completed'][0][:2]):              # a card I already scored
        card(cname(cid), (0.200 + i * 0.012, -0.160 - i * 0.004), rot=-0.25 + i * 0.2, z=0.0004 + i * 0.0004)

def shot_table():
    game_table()
    world(0.10, rot=1.2)
    studio_lights(55, 10, 34)
    camera((0.02, -0.56, 0.40), (0.0, -0.02, 0.0), lens=42, fstop=6.3, res=(2400, 1350), focus=(0, -0.02, 0))

def shot_banner():
    game_table()
    world(0.10, rot=1.2)
    studio_lights(60, 8, 45)
    camera((-0.30, -0.33, 0.135), (0.01, 0.045, 0.0), lens=70, fstop=2.8, res=(2772, 800), focus=(-0.03, 0.02, 0.004))

def shot_closeup():
    game_table()
    world(0.10, rot=1.2)
    studio_lights(60, 8, 45)
    camera((0.17, -0.19, 0.12), (0.005, 0.02, 0.0), lens=70, fstop=9.0, res=(2280, 1520), focus=(0.04, -0.03, 0.006))

def shot_cover():
    """The tangram square coming apart, for the box: room for the title above it."""
    table()
    board_pieces(SCENE['tangram'], at=(0.0, -0.022), turn=math.radians(45 + 12), explode=0.0045, jitter=False)
    for i, cid in enumerate([7, 3, 1]):
        a = -0.42 + i * 0.26
        card(cname(cid), (0.098 + i * 0.022, 0.058 - i * 0.014), rot=a, z=0.0004 + i * 0.0005)
    loose_piece('S', (-0.088, 0.030), 0.5)
    loose_piece('Q', (-0.100, -0.052), 0.35)
    loose_piece('P', (0.095, -0.062), 2.2)
    world(0.10, rot=1.2)
    studio_lights(75, 6, 42)
    camera((0.004, -0.30, 0.37), (0.004, 0.020, 0.0), lens=68, fstop=5.6, res=(2400, 2400), focus=(0, -0.02, 0.004))

def shot_cards():
    table()
    ids = [7, 3, 32, 1, 22]
    for i, cid in enumerate(ids):
        a = math.radians(26 - i * 13)
        card(cname(cid), (-0.118 + i * 0.059, 0.030 - abs(i - 2) ** 1.5 * 0.006), rot=a * 0.6, z=0.0004 + i * 0.0005)
    card('card_back', (0.205, 0.105), rot=-0.5, z=0.0004)
    loose_piece('L', (-0.125, -0.085), 0.6)
    loose_piece('S', (-0.060, -0.095), 2.3)
    loose_piece('Q', (0.005, -0.092), 0.3)
    loose_piece('P', (0.075, -0.090), 0.1)
    loose_piece('M', (0.150, -0.080), 4.0)
    world(0.10, rot=1.2)
    studio_lights(60, 10, 30)
    camera((0.0, -0.36, 0.42), (0.01, -0.012, 0.0), lens=50, fstop=6.3, res=(2280, 1520), focus=(0, -0.01, 0))

def shot_box():
    """The game box as in an online shop: transparent background, no shadow (BGA's box image)."""
    W, H, D = 0.200, 0.200, 0.045
    bpy.ops.mesh.primitive_cube_add(size=1)
    ob = bpy.context.active_object
    ob.scale = (W, D, H)
    ob.location = (0, 0, H / 2)
    side = principled('box_side', (0.007, 0.008, 0.011), rough=0.42)
    ob.data.materials.append(side)
    bev = ob.modifiers.new('bevel', 'BEVEL')
    bev.width = 0.0012
    bev.segments = 3
    def face(name, path, loc, rot, size):
        bpy.ops.mesh.primitive_plane_add(size=1)
        p = bpy.context.active_object
        p.scale = (size[0], size[1], 1)
        p.location = loc
        p.rotation_euler = rot
        p.data.materials.append(image_mat(name, path, rough=0.38, alpha=False))
    art = os.path.join(BUILD, 'box')
    e = 0.0002
    face('box_front', os.path.join(art, 'front.png'), (0, -D / 2 - e, H / 2), (math.pi / 2, 0, 0), (W - 0.0026, H - 0.0026))
    face('box_side_r', os.path.join(art, 'side.png'), (W / 2 + e, 0, H / 2), (math.pi / 2, 0, math.pi / 2), (D - 0.0026, H - 0.0026))
    face('box_top', os.path.join(art, 'top.png'), (0, 0, H + e), (0, 0, 0), (W - 0.0026, D - 0.0026))
    world(0.5, rot=0.6, hdr='studio.exr', transparent=True)
    area((-0.5, -0.8, 0.6), (0, 0, 0.1), 12, 0.8)
    area((0.7, -0.4, 0.4), (0, 0, 0.1), 9, 0.8)
    camera((0.30, -0.62, 0.29), (0.012, 0.0, 0.098), lens=70, res=(1600, 1600))
    bpy.context.scene.view_settings.look = 'None'
    bpy.context.scene.view_settings.view_transform = 'Standard'

def export_stl():
    """One printable solid per shape type, 25 mm per unit, 4 mm thick, with dimples for the dots on both faces."""
    out = os.path.join(ROOT, 'out', 'print', 'stl')
    os.makedirs(out, exist_ok=True)
    t3 = 0.004
    for t, p in SCENE['types'].items():
        cx, cy = p['c']
        bm = bmesh.new()
        vs = [bm.verts.new(((x - cx) * U, -(y - cy) * U, 0)) for x, y in p['verts']]
        face = bm.faces.new(vs)
        ext = bmesh.ops.extrude_face_region(bm, geom=[face])
        bmesh.ops.translate(bm, verts=[e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(0, 0, t3))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new('stl_' + t)
        bm.to_mesh(me)
        bm.free()
        ob = link(bpy.data.objects.new('tanimos_' + t, me))
        cutters = bmesh.new()
        for x, y in p['dots']:
            for z in (0.0, t3):
                r = bmesh.ops.create_cone(cutters, cap_ends=True, segments=32, radius1=0.0017, radius2=0.0017, depth=0.0016)
                bmesh.ops.translate(cutters, verts=r['verts'], vec=((x - cx) * U, -(y - cy) * U, z))
        cm = bpy.data.meshes.new('cut')
        cutters.to_mesh(cm)
        cutters.free()
        cut = link(bpy.data.objects.new('cut', cm))
        mod = ob.modifiers.new('dots', 'BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.object = cut
        mod.solver = 'EXACT'
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True)
        bpy.ops.object.modifier_apply(modifier='dots')
        bpy.data.objects.remove(cut)
        ob.scale = (1000, 1000, 1000)            # STL in millimetres
        bpy.ops.export_mesh.stl(filepath=os.path.join(out, 'tanimos_%s.stl' % {'S': 'small_triangle', 'M': 'medium_triangle', 'L': 'large_triangle', 'Q': 'square', 'P': 'parallelogram'}[t]), use_selection=True)
        bpy.data.objects.remove(ob)
    print('STL files written to', out)

# ---------------------------------------------------------------------------------- main
sc = reset()
if SHOT == 'stl':
    bpy.ops.preferences.addon_enable(module='io_mesh_stl')
    export_stl()
else:
    {'table': shot_table, 'banner': shot_banner, 'closeup': shot_closeup, 'cover': shot_cover, 'cards': shot_cards, 'box': shot_box}[SHOT]()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    sc.render.filepath = OUT
    bpy.ops.render.render(write_still=True)
    print('rendered', OUT)
