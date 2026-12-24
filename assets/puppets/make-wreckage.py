"""
Cuts the pictures of what is in the way out of their grey, and lays the pieces
out on a few small sheets: colour (with its outline) and relief.

    python3 make-wreckage.py PICTURES          (the folder with lobby-5-barrier.jpg and the rest)

Writes textures/art/wreck*-c.webp, -n.webp and wreckage-map.js, which says where
each piece is and what point of it goes where it is put. Places are in pixels of
the picture at 1500 wide.

A barrier for another floor: all eight were painted over the same drawing, so
add its name to BEAMS, with the extra pieces that hang from it, and give it its
bars in wreckage.js.
"""
import json, math, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
PICTURES = sys.argv[1]
PAD = 4
pictures = {}


def picture(name):
    if name not in pictures:
        im = Image.open(os.path.join(PICTURES, name + '.jpg')).convert('RGB')
        pictures[name] = (np.asarray(im, np.float32), im.width / 1500)
    return pictures[name]


def grey(a):
    """How far each pixel is from the paper it was painted on."""
    d = np.abs(a - 128).max(axis=2)
    spread = a.max(axis=2) - a.min(axis=2)
    return np.maximum(d, spread * 2)


def resize(a, w, h):
    return np.stack([np.asarray(Image.fromarray(a[..., k]).resize((w, h), Image.LANCZOS if a.shape[1] > w else Image.BICUBIC)) for k in range(a.shape[2])], axis=2)


def cut(src, box, scale, keep=None, wipe=None, opaque=False, holes=60, blank=None):
    """A piece with its outline. `keep`: polygons that are all there is of it. `wipe`: what is not of it. `blank`: painted dark."""
    a, f = picture(src)
    x0, y0, x1, y1 = box
    p = a[round(y0 * f):round(y1 * f), round(x0 * f):round(x1 * f)].copy()
    h, w = p.shape[:2]
    m = np.ones((h, w), bool)
    if not opaque:
        m = nd.binary_opening(nd.gaussian_filter(grey(p), 1) > 15, iterations=1)
        lab, n = nd.label(~m)
        size = nd.sum(~m, lab, range(1, n + 1)) if n else []
        for i, s in enumerate(size):
            if s < holes * f * f:
                m[lab == i + 1] = True
        m = nd.binary_erosion(m, iterations=1)
    from PIL import ImageDraw
    def region(polys):
        im = Image.new('1', (w, h)); d = ImageDraw.Draw(im)
        for q in polys:
            d.polygon([((x - x0) * f, (y - y0) * f) for x, y in q], fill=1)
        return np.asarray(im)
    if keep: m &= region(keep)
    if wipe: m &= ~region(wipe)
    if blank: p[region(blank)] = (24, 17, 14)
    if not opaque:
        # The nearest colour of its own runs out under the edge, so that no grey is ever mixed in.
        at = nd.distance_transform_edt(~nd.binary_erosion(m, iterations=2), return_distances=False, return_indices=True)
        p = p[tuple(at)]
    W, H = max(2, round((x1 - x0) * scale)), max(2, round((y1 - y0) * scale))
    return resize(np.dstack([p, m * 255.0]), W, H)


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def unroll(src, a, b, wide, size, pale=False):
    """Something long and round, from `a` to `b`, laid out flat between its own two edges: along x, and its left side on top."""
    pic, f = picture(src)
    (ax, ay), (bx, by) = a, b
    W, H = size
    d = np.array([bx - ax, by - ay]); l = np.hypot(*d); d = d / l; n = np.array([d[1], -d[0]])
    t = np.linspace(0, 1, W)[:, None]; s = np.linspace(-wide, wide, 200)[None, :]
    X = (ax + (bx - ax) * t + n[0] * s) * f; Y = (ay + (by - ay) * t + n[1] * s) * f
    strip = np.stack([nd.map_coordinates(pic[..., k], [Y, X], order=1) for k in range(3)], axis=2)
    # On dark, it is what is light.
    on = nd.gaussian_filter(strip.mean(axis=2) - 62 if pale else grey(strip) - 18, (2, 1)) > 0
    lo = np.full(W, 1e9); hi = np.full(W, -1e9)
    for i in range(W):
        lab, k = nd.label(on[i])
        if not k: continue
        best = max(range(1, k + 1), key=lambda j: (lab == j).sum() - abs(np.nonzero(lab == j)[0].mean() - 100) * .3)
        q = np.nonzero(lab[i] if lab.ndim > 1 else lab == best)[0]
        lo[i], hi[i] = q.min(), q.max()
    good = hi > lo + 2
    idx = np.arange(W); lo = np.interp(idx, idx[good], lo[good]); hi = np.interp(idx, idx[good], hi[good])
    lo, hi = nd.gaussian_filter1d(lo, 2), nd.gaussian_filter1d(hi, 2)
    v = np.linspace(.1, .9, H)[None, :]
    S = hi[:, None] + (lo - hi)[:, None] * v
    out = np.stack([nd.map_coordinates(strip[..., k], [np.repeat(idx[:, None], H, 1), S], order=1) for k in range(3)], axis=2).transpose(1, 0, 2)
    return np.dstack([out, np.full(out.shape[:2], 255.0)])


def relief(rgba, round_, bump):
    """Which way every bit of it faces: rounded off toward its outline, with its own dents and grain."""
    lum = rgba[..., :3].mean(axis=2)
    m = rgba[..., 3] > 127
    h = (nd.gaussian_filter(lum, .8) - nd.gaussian_filter(lum, 9)) * bump / 40
    if round_:
        d = np.minimum(nd.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1], round_)
        h = h + nd.gaussian_filter(np.sqrt(np.maximum(0, round_ ** 2 - (round_ - d) ** 2)), 1.2)
    gy, gx = np.gradient(h)
    n = np.dstack([-gx, gy, np.ones_like(h)])
    return n / np.linalg.norm(n, axis=2, keepdims=True) * 127.5 + 127.5


def sheet(name, width, pieces, places):
    """pieces: (name, rgba, small px -> sheet scale, box, origin, rounding, bump). Tallest first, in rows."""
    x = y = row = 0
    spots = {}
    for p in sorted(pieces, key=lambda p: -p[1].shape[0]):
        h, w = p[1].shape[:2]
        if x + w + 2 * PAD > width: x, y, row = 0, y + row, 0
        spots[p[0]] = (x + PAD, y + PAD); x += w + 2 * PAD; row = max(row, h + 2 * PAD)
    height = math.ceil((y + row) / 4) * 4
    colour = np.zeros((height, width, 4), np.float32); normal = np.zeros((height, width, 3), np.float32) + (127.5, 127.5, 255)
    for (n, a, box, origin, round_, bump) in pieces:
        (px, py), (h, w) = spots[n], a.shape[:2]
        edge = ((PAD, PAD), (PAD, PAD), (0, 0))
        colour[py - PAD:py + h + PAD, px - PAD:px + w + PAD] = np.pad(a, edge, mode='edge')
        normal[py - PAD:py + h + PAD, px - PAD:px + w + PAD] = np.pad(relief(a, round_, bump), edge, mode='edge')
        x0, y0, x1, y1 = box; ox, oy = origin
        places[n] = {'sheet': name, 'uv': [round(v, 5) for v in (px / width, 1 - (py + h) / height, (px + w) / width, 1 - py / height)], 'px': [round(v, 2) for v in (x0 - ox, oy - y1, x1 - ox, oy - y0)]}
    art = os.path.join(HERE, 'textures', 'art')
    Image.fromarray(colour.clip(0, 255).astype(np.uint8), 'RGBA').save(os.path.join(art, name + '-c.webp'), quality=84, method=6, exact=True)
    Image.fromarray(normal.clip(0, 255).astype(np.uint8), 'RGB').resize((width // 2, height // 2), Image.LANCZOS).save(os.path.join(art, name + '-n.webp'), quality=80, method=6)
    print(name, width, height, [os.path.getsize(os.path.join(art, name + k)) // 1024 for k in ('-c.webp', '-n.webp')], 'kB')


places = {}


def piece(name, src, box, origin, scale=1.0, round_=5, bump=1.0, **how):
    return (name, cut(src, box, scale, **how), box, origin, round_, bump)


def glass(name, src, x, span, beads, drop):
    """A string of cut glass. The paper shows through it, so its outline is given, not found: the wire, each bead's (height, size), and the drop's (height, half width, half length)."""
    ring = lambda y, r: [(x + r * math.cos(i / 10 * math.tau), y + r * math.sin(i / 10 * math.tau)) for i in range(10)]
    y, w, h = drop
    keep = [rect(x - 1.6, span[0], x + 1.6, y - h * .6), *(ring(*b) for b in beads), [(x, y - h * .75), (x + w, y), (x, y + h), (x - w, y)]]
    return piece(name, src, (x - 12, span[0], x + 12, span[1]), (x, 189), 1.6, 5, keep=keep, opaque=True)


def rolled(name, src, a, b, wide, size, bump=.6, pale=False):
    return (name, unroll(src, a, b, wide, size, pale), (0, 0, 1, 1), (0, 0), 0, bump)


# ---- the beams: the stretch in the middle, the broken end, and what hangs from it ----
BEAMS = {
    'lobby': {
        'top': 116, 'bottom': 202, 'mend': [],
        'hang': lambda src: [rolled('lobby.velvet', src, (437, 270), (474, 267), 13, (64, 24)), piece('lobby.ball', src, (555, 189, 580, 214), (567.5, 201.5), 2, 12)],
    },
    'linen': {
        'top': 122, 'bottom': 189, 'mend': [(174, 191), (314, 332), (456, 474), (598, 615), (740, 758), (881, 899), (1023, 1041), (1164, 1182), (1306, 1324)],
        'hang': lambda src: [piece('linen.towel0', src, (172, 184, 274, 300), (223, 186), 1.6, 3, 1.6), piece('linen.towel1', src, (588, 184, 692, 278), (640, 186), 1.6, 3, 1.6),
                             rolled('linen.ring', src, (464, 124), (464, 192), 11, (64, 16))],
    },
    'kitchens': {
        'top': 112, 'bottom': 200, 'mend': [],
        'wipe': [rect(195, 163, 213, 171), rect(195, 193, 213, 206), rect(380, 163, 395, 170), rect(380, 193, 395, 206), rect(558, 193, 572, 206), rect(928, 193, 942, 206), rect(1108, 193, 1124, 206)],
        'hang': lambda src: [piece('kitchens.hook', src, (194, 162, 248, 268), (203, 163), 1.6, 5, wipe=[rect(213, 160, 250, 206)]),
                             piece('kitchens.pan', src, (346, 166, 428, 294), (387, 166), 1.6, 5, holes=900, wipe=[rect(340, 160, 379, 212), rect(396, 160, 430, 212)]),
                             piece('kitchens.ladle', src, (534, 164, 596, 284), (565, 164), 1.6, 6, holes=900, wipe=[rect(530, 160, 558, 234), rect(573, 160, 600, 234)])],
    },
    # The chandelier's arm. Its bosses are not of the pole: they are put on it again, each with its candle.
    'ballroom': {
        'top': 135, 'bottom': 184, 'mend': [(211, 270), (466, 525), (721, 780), (976, 1035), (1232, 1291)],
        'hang': lambda src: [piece('ballroom.cup', src + ':whole', (464, 96, 527, 194), (495, 159), 1.3, 6, keep=[[(479, 98), (512, 98), (514, 130), (525, 148), (525, 172), (510, 189), (495, 193), (480, 189), (466, 172), (466, 148), (477, 130)]]),
                             glass('ballroom.drop0', src, 408, (187, 289), [(203, 6.5), (224, 6.5)], (262, 9, 24)),
                             glass('ballroom.drop1', src, 581, (187, 253), [(203, 6.5)], (232, 8, 18))],
    },
    'garden': {
        'top': 108, 'bottom': 208, 'mend': [],
        'hang': lambda src: [piece('garden.twig0', src, (202, 205, 292, 298), (249, 207), 1.3, 3, 1.4),
                             piece('garden.twig1', src, (716, 207, 798, 282), (758, 209), 1.3, 3, 1.4, wipe=[rect(764, 195, 800, 248)])],
    },
    # A cot side: two rails, and the spindles between.
    'nursery': {
        'top': 106, 'bottom': 208, 'mend': [],
        'hang': lambda src: [piece('nursery.star', src, (353, 207, 401, 320), (374, 209), 1.5, 4, 1.4, holes=5),
                             piece('nursery.moon', src, (480, 207, 518, 298), (503, 209), 1.5, 4, 1.4, holes=5, wipe=[rect(478, 200, 495, 262)])],
    },
}
# The middle of the first thorn on top, and how far on the next is, underneath: there the wire is round again too.
START, HALF_TURN, TURNS = 233.7, 79.4, 14
AXIS = 159

for floor, b in BEAMS.items():
    src = floor + '-5-barrier'
    a, f = picture(src)
    # As it was painted, for what is taken off it and put back.
    pictures[src + ':whole'] = (a.copy(), f)
    for x0, x1 in b['mend']:
        # The rings slide, so they are not of the pole: what is on either side of them is.
        l, r = round((x0 - 3) * f), round((x1 + 3) * f); n = r - l; y0, y1 = round(100 * f), round(196 * f)
        k = np.linspace(0, 1, n)[None, :, None]
        a[y0:y1, l:r] = a[y0:y1, l - n:l][:, ::-1] * (1 - k) + a[y0:y1, r:r + n][:, ::-1] * k
    body = (START - HALF_TURN / 2, b['top'], START - HALF_TURN / 2 + HALF_TURN * TURNS, b['bottom'])
    sheet('wreck-' + floor, 1152, [
        piece(floor + '.body', src, body, (body[0], AXIS), 1, 0, 1.4, wipe=b.get('wipe')),
        piece(floor + '.end', src, (1336, 106, 1448, 212), (1381, AXIS), 1.6, 5, wipe=[rect(1330, 100, 1352, 113), rect(1418, 170, 1450, 212)]),
        piece(floor + '.curl', src, (1392, 170, 1448, 268), (1433, 184), 1.6, 3, wipe=[rect(1390, 168, 1427, 212)]),
        *b['hang'](src),
    ], places)

T, S, W, L, D, C = 'sliding-barrier', 'sliding-shuttle', 'barbed-web', 'lift-parts', 'dumbwaiter', 'lift-car'
sheet('wreck', 1416, [
    rolled('thorn', 'lobby-5-barrier', (399.5, 128), (408, 64), 18, (160, 40), .5),
    # The track, and what runs on it.
    piece('bracket', T, (22, 48, 174, 280), (50, 163), 1.1, 6, keep=[rect(22, 48, 76, 280), [(50, 222), (92, 217), (152, 145), (166, 145), (174, 153), (110, 239), (50, 256)]]),
    piece('track', T, (251, 136, 393, 184), (322, 168), 1.2, 5),
    piece('cable', T, (262, 104, 390, 115), (326, 109.5), 1.2, 3),
    piece('clip', T, (215, 101, 251, 128), (233, 109.5), 1.6, 4),
    piece('foot', T, (168, 470, 235, 565), (201, 427), .8, 5),
    piece('knob', T, (190, 366, 213, 384), (201, 427), .8, 4),
    piece('post', T, (188, 474, 215, 540), (201, 507), .8, 5),
    piece('rod', T, (252, 418, 595, 436), (423.5, 427), .8, 5),
    piece('wheel', T, (874, 356, 1090, 572), (982, 464), .7, 0, 1),
    # Her thread.
    rolled('rope', W, (226, 330), (197, 636), 14, (256, 20), 1),
    piece('bundle', W, (212, 140, 264, 306), (238, 222), 1, 10, 1.4, wipe=[rect(260, 140, 266, 306), rect(212, 130, 236, 146)]),
    piece('knot', W, (890, 466, 957, 534), (924, 500), .7, 8, 1.4, holes=900),
    # The lift's works, its lamp, and what they had packed.
    piece('gear', L, (46, 74, 434, 447), (240, 260), .6, 0, 1),
    piece('rack', L, (732, 105.5, 810, 156.8), (736, 131), 1, 4, opaque=False),
    piece('pawl', L, (888, 214, 1072, 323), (921, 289), .6, 5),
    piece('mount', L, (1212, 53, 1348, 106), (1280, 56), .7, 5),
    piece('lamp', L, (1200, 98, 1360, 406), (1280, 98), .7, 12, holes=9000),
    piece('trunk', L, (66, 636, 454, 913), (260, 911), .7, 5, 1.4),
    piece('case', L, (770, 740, 1080, 912), (925, 909), .7, 5, 1.4),
    piece('hatbox', L, (1158, 636, 1394, 914), (1276, 911), .7, 8, 1.4),
    # The dumbwaiter, and the gate of the lift.
    piece('deck', D, (48, 184, 1452, 238), (750, 207), 1, 4, 1.4, opaque=True),
    piece('side', D, (56, 234, 114, 943), (85, 207), .7, 4, 1.4, opaque=True),
    piece('slats', D, (112, 238, 1390, 943), (751, 238), .7, 0, 1.6, opaque=True),
    piece('knife', D, (593, 95, 617, 188), (601, 186), 1.6, 3),
    piece('bar', C, (176, 244, 189, 782), (182.5, 513), .7, 4),
    piece('foot-beam', C, (112, 788, 1388, 857), (750, 822), .7, 4, 1.4, opaque=True),
    piece('stud', C, (504, 339, 522, 357), (513, 348), 1.6, 9),
    # The shuttle: one end of it, a stretch of its middle, and the thread on its pin.
    piece('prow', S, (66, 236, 432, 406), (90, 322), .7, 8, 1.2,
          keep=[[(66, 317), (140, 303), (270, 274), (330, 254), (356, 238), (392, 238), (396, 243), (433, 243), (433, 401), (396, 401), (392, 406), (356, 406), (330, 388), (270, 370), (140, 341), (66, 327)]], holes=9000, blank=None),
    piece('hollow', S, (432, 241, 562, 403), (497, 322), .7, 5, 1.2, holes=99999, blank=[rect(432, 267, 562, 378)], wipe=[]),
    rolled('bobbin', S, (464, 321), (1036, 321), 62, (384, 72), 1.4, pale=True),
    piece('string', S, (400, 221, 442, 247), (421, 243), 1, 4, 1.4, holes=5),
], places)

with open(os.path.join(HERE, 'wreckage-map.js'), 'w') as out:
    out.write("// Written by make-wreckage.py: which sheet each piece is on, where, and how far its edges are from the point it is put by, in pixels of its picture.\n")
    out.write('export const TURNS = %d, HALF_TURN = %s;\nexport const PIECES = {\n' % (TURNS, HALF_TURN))
    out.write(',\n'.join('  %s: %s' % (json.dumps(k), json.dumps(v)) for k, v in places.items()) + '\n};\n')
