#!/usr/bin/env python3
"""Photographic Cycles render of the Weaver puppet on flat #808080.

  python3 render.py --glb weaver.glb --maps textures/maps --view hero --size 1600x2400 --out weaver-hero.png
  python3 render.py --glb weaver.glb --maps textures/maps --view face --size 1800x1200 --out weaver-face.png

Needs `pip install bpy pillow numpy`. For a quick look, use a small --size with --samples 32.
Each surface has three maps: -c color, -n OpenGL normal, -m (red cavity, green roughness, blue metalness).
On the mesh, vertex color is dirt and vertex alpha is wear (0 to 1), not opacity.
Blender is Z up: the puppet's front faces -Y, and the camera looks along +Y.
"""
import argparse, math, os, time
import bpy
from mathutils import Vector

A = argparse.ArgumentParser()
A.add_argument('--glb', required=True)
A.add_argument('--maps', required=True)
A.add_argument('--out', required=True)
A.add_argument('--view', default='hero', choices=['hero', 'front', 'back', 'face'])
A.add_argument('--size', default='1600x2400')
A.add_argument('--samples', type=int, default=192)
A.add_argument('--noise', type=float, default=.012, help='adaptive sampling threshold')
A.add_argument('--threads', type=int, default=0)
A = A.parse_args()
W, H = map(int, A.size.split('x'))

# turn: degrees she turns toward image right. mid, tall: height of the frame's middle and its height, in scene units.
# lens is for a 36 mm frame's long side. blur: f-stop, or None for everything sharp. aim: point kept in focus.
VIEWS = {
    'hero':  dict(turn=35,  x=0, mid=.42, tall=12.9, lens=100, blur=None),
    'front': dict(turn=0,   x=0, mid=.42, tall=12.9, lens=100, blur=None),
    'back':  dict(turn=180, x=0, mid=.42, tall=12.9, lens=100, blur=None),
    'face':  dict(turn=16,  x=.12, mid=-.78, tall=3.35, lens=110, blur=.6, aim=(0, -1.12, -1.42)),
}
VIEW = VIEWS[A.view]


# ---------------------------------------------------------------- surfaces

class Tree:
    """A small helper for writing node trees as expressions."""
    def __init__(self, mat):
        mat.use_nodes = True
        self.t = mat.node_tree
        self.t.nodes.clear()

    def node(self, kind, props={}, **inputs):
        n = self.t.nodes.new('ShaderNode' + kind)
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in inputs.items():
            self.plug(n.inputs[k.replace('_', ' ')], v)
        return n

    def plug(self, socket, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, socket)
        elif v is not None:
            if socket.type == 'RGBA' and len(v) == 3:
                v = (*v, 1)
            socket.default_value = v

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.node('Math', dict(operation=op, use_clamp=clamp))
        for s, v in zip(n.inputs, (a, b, c)):
            self.plug(s, v)
        return n.outputs[0]

    def vec(self, op, a, b=None, scale=None):
        n = self.node('VectorMath', dict(operation=op))
        self.plug(n.inputs[0], a)
        self.plug(n.inputs[1], b)
        if scale is not None:
            self.plug(n.inputs['Scale'], scale)
        return n.outputs['Value' if op == 'DOT_PRODUCT' else 'Vector']

    def mix(self, f, a, b, kind='RGBA', blend='MIX'):
        n = self.node('Mix', dict(data_type=kind, **(dict(blend_type=blend) if kind == 'RGBA' else {})))
        live = [s for s in n.inputs if s.enabled]
        for s, v in zip(live, (f, a, b)):
            self.plug(s, v)
        return next(s for s in n.outputs if s.enabled)

    def ramp(self, v, lo, hi, a=0., b=1., smooth=True):
        n = self.node('MapRange', dict(interpolation_type='SMOOTHSTEP' if smooth else 'LINEAR'))
        for s, x in zip(n.inputs, (v, lo, hi, a, b)):
            self.plug(s, x)
        return n.outputs[0]

    def noise(self, at, scale, detail=4., rough=.55):
        return self.node('TexNoise', Vector=at, Scale=scale, Detail=detail, Roughness=rough).outputs[0]


def image(name, kind):
    im = bpy.data.images.load(os.path.join(os.path.abspath(A.maps), f'{name}-{kind}.jpg'), check_existing=True)
    im.colorspace_settings.name = 'sRGB' if kind == 'c' else 'Non-Color'
    return im


def surface(mat, square, worn=None, tint=(1, 1, 1), gain=1., gamma=1., bump=1., cavity=.6, rough=1., mottle=.12,
            dust=0., grain=0., twist=False, strand=0., even=None, extra={}):
    """One painted square, a second worn square rubbed through it, dirt, mottling, dust and fine relief."""
    t = Tree(mat)
    uv = t.node('UVMap').outputs[0]
    where = t.node('TexCoord').outputs['Object']
    paint = t.node('VertexColor')           # the active color attribute: dirt in RGB, wear in alpha
    look = uv
    if twist:                               # lay the fibers at a slant, so the yarn reads as twisted
        s = t.node('SeparateXYZ', Vector=uv)
        slant = t.math('MULTIPLY_ADD', s.outputs[0], 4.5 / 57, s.outputs[1])
        look = t.node('CombineXYZ', X=s.outputs[0], Y=slant).outputs[0]
    pic = lambda n, k: t.node('TexImage', dict(image=image(n, k), interpolation='Cubic'), Vector=look).outputs[0]
    color, normal, m = pic(square, 'c'), pic(square, 'n'), t.node('SeparateColor', Color=pic(square, 'm')).outputs
    cav, ro, me = m[0], m[1], m[2]
    if worn:                                # same rule as the live version: rubbed places, high spots first
        high = t.math('MULTIPLY', t.math('SUBTRACT', cav, .9), 1.2)
        wear = t.ramp(t.math('ADD', paint.outputs['Alpha'], high), .22, .85)
        wm = t.node('SeparateColor', Color=pic(worn, 'm')).outputs
        color, normal = t.mix(wear, color, pic(worn, 'c')), t.mix(wear, normal, pic(worn, 'n'))
        ro, me = t.mix(wear, ro, wm[1], 'FLOAT'), t.mix(wear, me, wm[2], 'FLOAT')

    if even:                                # calm the blotches a little toward the square's own mean
        color = t.mix(even[0], color, even[1])
    if gamma != 1:
        color = t.node('Gamma', Color=color, Gamma=gamma).outputs[0]
    color = t.mix(1., color, tuple(c * gain for c in tint), blend='MULTIPLY')
    color = t.mix(1., color, paint.outputs['Color'], blend='MULTIPLY')
    shade = t.ramp(cav, 0., 1., 1 - cavity, 1., smooth=False)
    big = t.noise(where, 2.3, 5.)           # slow unevenness, so no surface is one flat value
    shade = t.math('MULTIPLY', shade, t.ramp(big, .3, .7, 1 - mottle, 1 + mottle))
    if strand:                              # each length of silk took the stain differently
        s = t.node('SeparateXYZ', Vector=uv)
        one = t.math('FLOOR', t.math('DIVIDE', t.math('MULTIPLY', s.outputs[1], 57.), 2.))
        pick = t.node('TexWhiteNoise', dict(noise_dimensions='1D'), W=one).outputs[0]
        shade = t.math('MULTIPLY', shade, t.ramp(pick, 0., 1., 1 - strand, 1 + strand * .5, smooth=False))
    color = t.vec('SCALE', color, scale=shade)

    ro = t.math('MULTIPLY', ro, t.ramp(t.noise(where, 7., 6.), .3, .7, rough * .85, rough * 1.18), clamp=True)
    if dust:                                # settles on what faces up
        up = t.node('SeparateXYZ', Vector=t.node('NewGeometry').outputs['Normal']).outputs[2]
        lay = t.math('MULTIPLY', t.ramp(up, .0, .95), t.ramp(t.noise(where, 9., 8., .7), .35, .7, .25, 1.))
        lay = t.math('MULTIPLY', lay, dust)
        color, ro = t.mix(lay, color, (.25, .23, .20)), t.mix(lay, ro, .9, 'FLOAT')
        me = t.mix(lay, me, 0., 'FLOAT')

    n = t.node('NormalMap', Strength=bump, Color=normal).outputs[0]
    if twist:                               # two plies: v holds two turns round each strand
        s = t.node('SeparateXYZ', Vector=uv)
        turn = t.math('ADD', t.math('MULTIPLY', s.outputs[1], 57.), t.math('MULTIPLY', s.outputs[0], 4.5))
        ply = t.math('ABSOLUTE', t.math('SINE', t.math('MULTIPLY', turn, math.pi)))
        n = t.node('Bump', Strength=.6, Distance=.012, Height=ply, Normal=n).outputs[0]
        a = t.math('MULTIPLY', turn, math.pi)   # fine fibers wound with the plies; a circle, so they meet without a seam
        ring = t.node('CombineXYZ', X=t.math('MULTIPLY', t.math('COSINE', a), 5.), Y=t.math('MULTIPLY', t.math('SINE', a), 5.),
                      Z=t.math('MULTIPLY', s.outputs[0], 4.)).outputs[0]
        fiber = t.noise(ring, 1.6, 5., .7)
        n = t.node('Bump', Strength=.5, Distance=.006, Height=fiber, Normal=n).outputs[0]
        color = t.vec('SCALE', color, scale=t.math('MULTIPLY', t.ramp(ply, 0., .5, .7, 1.), t.ramp(fiber, .3, .65, .78, 1.08)))
    if grain:                               # relief finer than the 512 px squares can hold
        n = t.node('Bump', Strength=grain, Distance=.004, Height=t.noise(where, 90., 5., .65), Normal=n).outputs[0]
    b = t.node('BsdfPrincipled', Base_Color=color, Roughness=ro, Metallic=me, Normal=n)
    for k, v in extra.items():
        t.plug(b.inputs[k], v)
    out = t.node('OutputMaterial')
    t.plug(out.inputs[0], b.outputs[0])
    return t, b


def plain(mat, color, rough, metal=0., **extra):
    t = Tree(mat)
    where = t.node('TexCoord').outputs['Object']
    ro = t.ramp(t.noise(where, 14.), .3, .7, rough * .8, min(1, rough * 1.25))
    b = t.node('BsdfPrincipled', Base_Color=color, Roughness=ro, Metallic=metal, **extra)
    t.plug(t.node('OutputMaterial').inputs[0], b.outputs[0])


def eye(mat):
    """Milky glass: clouds sit below the surface and shift with the view, under a sharp polished coat."""
    t = Tree(mat)
    g = t.node('NewGeometry').outputs
    where = t.node('TexCoord').outputs['Object']
    bend = t.node('VectorMath', dict(operation='REFRACT'))
    t.plug(bend.inputs[0], t.vec('SCALE', g['Incoming'], scale=-1.))
    t.plug(bend.inputs[1], g['Normal'])
    t.plug(bend.inputs['Scale'], 1 / 1.5)
    inward = t.node('VectorTransform', dict(vector_type='VECTOR', convert_from='WORLD', convert_to='OBJECT'), Vector=bend.outputs[0]).outputs[0]
    deep = lambda d: t.vec('ADD', where, t.vec('SCALE', inward, scale=d))
    cloud = t.math('ADD', t.math('MULTIPLY', t.noise(deep(.05), 9., 3.), .5), t.math('MULTIPLY', t.noise(deep(.14), 6., 4.), .5))
    face = t.vec('DOT_PRODUCT', g['Incoming'], g['Normal'])
    core = t.ramp(face, .45, 1.)            # looking straight in, you see further down
    milk = t.mix(t.ramp(cloud, .36, .64), (.46, .58, .67), (.93, .95, .93))
    color = t.mix(t.math('MULTIPLY', core, .5), milk, t.mix(t.ramp(cloud, .4, .62), (.18, .29, .40), (.79, .87, .90)))
    b = t.node('BsdfPrincipled', Base_Color=color, Roughness=.22, IOR=1.5)
    for k, v in {'Subsurface Weight': 1., 'Subsurface Radius': (.8, .95, 1.), 'Subsurface Scale': .04,
                 'Coat Weight': 1., 'Coat Roughness': .015, 'Coat IOR': 1.55}.items():
        t.plug(b.inputs[k], v)
    t.plug(t.node('OutputMaterial').inputs[0], b.outputs[0])


def soft(radius, scale, weight=1.):
    return {'Subsurface Weight': weight, 'Subsurface Radius': radius, 'Subsurface Scale': scale}


SURFACES = {
    'wood': lambda m: surface(m, 'legs', 'knees', gain=.85, bump=1.9, rough=.92, mottle=.25, dust=.07, grain=.35, extra={'Coat Weight': .08, 'Coat Roughness': .45}),
    'hood': lambda m: surface(m, 'hood', 'knees', dust=.10, grain=.2, cavity=.8),
    'face': lambda m: surface(m, 'hood', tint=(.153, .133, .127)),
    'metal': lambda m: surface(m, 'thimble', 'metal', bump=.65, dust=.12, grain=.15),
    'silk': lambda m: surface(m, 'silk', gain=1.65, gamma=.72, even=(.4, (.42, .33, .22)), tint=(1, .955, .86), twist=True, strand=.2, cavity=.5, mottle=.16,
                              extra={**soft((1, .75, .5), .03, .6), 'Sheen Weight': .25, 'Sheen Roughness': .5, 'Sheen Tint': (.69, .6, .4), 'Specular IOR Level': .3}),
    'mat': lambda m: surface(m, 'matted', extra=soft((1, .7, .45), .03, .3)),
    'bone': lambda m: surface(m, 'bone', tint=(.89, .80, .64), extra=soft((1, .7, .4), .02, .7)),
    'horn': lambda m: surface(m, 'horn', tint=(.9, .80, .62), extra={**soft((1, .62, .32), .035, .8), 'Coat Weight': .35, 'Coat Roughness': .2}),
    'pin': lambda m: surface(m, 'pins', 'metal', grain=.1),
    'peg': lambda m: surface(m, 'peg', tint=(.74, .46, .26)),
    'brass': lambda m: plain(m, (.39, .216, .045), .38, 1.),
    'thread': lambda m: plain(m, (.0037, .0033, .0033), .5),
    'fuzz': lambda m: plain(m, (.46, .38, .25), 1., Transmission_Weight=0.),
    'eye': eye,
}


# ---------------------------------------------------------------- scene

def light(name, at, size, watts, color, toward=(0, 0, .3)):
    d = bpy.data.lights.new(name, 'AREA')
    d.shape, d.size, d.size_y, d.energy, d.color = 'RECTANGLE', *size, watts, color
    o = bpy.data.objects.new(name, d)
    o.location = at
    o.rotation_euler = (Vector(toward) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    bpy.context.scene.collection.objects.link(o)


def studio():
    light('key', (-7, -9, 8), (7, 7), 3700, (.90, .95, 1.))          # large cool softbox, upper left front
    light('fill', (10, -7, 0), (4, 9), 420, (1., .86, .70))          # weak and warm, right
    light('strip left', (-8, 7, 1), (2, 13), 2300, (.86, .92, 1.))   # pale rims from behind
    light('strip right', (8, 7, 1), (2, 13), 1700, (.86, .92, 1.))
    light('catch', (-2.6, -9, -3.4), (1.3, 1.3), 210, (.94, .97, 1.), (0, -1, -1.4))   # low: gets under the brow to the eyes
    w = bpy.context.scene.world = bpy.data.worlds.new('room')
    w.use_nodes = True
    bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.95, .97, 1., 1), .10


def puppet():
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(A.glb))
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    made = {}
    for o in meshes:
        kind = o.data.materials[0].name.split('.')[0]
        if kind not in made:
            made[kind] = bpy.data.materials.new('weaver ' + kind)
            SURFACES[kind](made[kind])
        o.data.materials[0] = made[kind]
        o.data.color_attributes.active_color_index = o.data.color_attributes.render_color_index = 0
    pivot = bpy.data.objects.new('turn', None)
    bpy.context.scene.collection.objects.link(pivot)
    for o in [o for o in bpy.context.scene.objects if o.parent is None and o is not pivot]:
        o.parent = pivot
    pivot.rotation_euler.z = math.radians(VIEW['turn'])
    return pivot


def camera(pivot):
    c = bpy.data.cameras.new('camera')
    o = bpy.data.objects.new('camera', c)
    bpy.context.scene.collection.objects.link(o)
    c.sensor_width, c.sensor_fit, c.lens = 36, 'AUTO', VIEW['lens']
    away = VIEW['tall'] * max(1, W / H) * c.lens / 36
    o.location, o.rotation_euler = (VIEW['x'], -away, VIEW['mid']), (math.pi / 2, 0, 0)
    c.clip_end = 500
    if VIEW['blur']:
        bpy.context.view_layer.update()
        c.dof.use_dof, c.dof.aperture_fstop = True, VIEW['blur']
        c.dof.focus_distance = (pivot.matrix_world @ Vector(VIEW['aim'])).y + away
    bpy.context.scene.camera = o


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    camera(puppet())
    studio()
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.device, c.samples, c.use_adaptive_sampling, c.adaptive_threshold = 'CPU', A.samples, True, A.noise
    c.use_denoising, c.denoiser = True, 'OPENIMAGEDENOISE'
    c.denoising_input_passes, c.denoising_prefilter = 'RGB_ALBEDO_NORMAL', 'ACCURATE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.sample_clamp_indirect = 8, 4, 4, 6
    c.caustics_reflective = c.caustics_refractive = False
    if A.threads:
        s.render.threads_mode, s.render.threads = 'FIXED', A.threads
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = W, H, 100
    s.render.film_transparent = True
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.render.image_settings.file_format, s.render.image_settings.color_mode = 'PNG', 'RGBA'
    s.render.image_settings.color_depth = '8'
    cut = os.path.abspath(A.out)[:-4] + '-cutout.png'
    s.render.filepath = cut
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'rendered {A.view} {W}x{H}, {A.samples} samples, in {time.time() - t:.0f} s')

    # The gray goes in after the view transform, so it is exactly 128.
    from PIL import Image
    top = Image.open(cut).convert('RGBA')
    Image.alpha_composite(Image.new('RGBA', top.size, (128, 128, 128, 255)), top).convert('RGB').save(A.out)
    os.remove(cut)


main()
