"""Makes the layer that hangs in the shaft, out of a sheet of loose parts: rails and cables, what each floor has hung from them, and her silk.

  python3 assets/hotel/make-rails.py --floor 0 --results <folder of results> --own <folder from own.js> [--sheet NAME.jpg]

Each part is found on its sheet by where the guide had it, cut out along its own outline, and put where src/render/hotel
draws the same thing. Needs the "rails" and "silk" layers from own.js. See README.md in this folder.
"""
import argparse
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from shelf import FLOORS, LUMA, PX, cut, grey, ship, smooth, to_linear

W, H, CX = 24, 40, 12
# Every sheet is this many units across, whatever its size in pixels.
SHEET = 30
# The guides were made in two lots. For each: where the middle of the rail is, its two brackets, how much bigger it is than in the game, and the cables.
LOTS = {
    "a": {"rail": 2.06, "brackets": (6.15, 13.8), "cables": (6.22, 6.77), "ends": (1.55, 18.45)},
    "b": {"rail": 2.4, "brackets": (5.46, 14.25), "cables": (7.7, 8.5), "ends": (1.4, 18.6)},
}
LOT = dict(zip(FLOORS, "aaaabbbb"))
# box: where the guide has it. at: its middle, from the middle of the shaft and down from the top of the tile. across: how wide it is there.
# tall: only if it is not to keep its proportions. turn: degrees, against the clock. foot: hang it up from here instead, over and over, to the top.
part = lambda box, at, across, **more: {"box": box, "at": at, "across": across, **more}
PAN, POT, RAIL = (17.48, 5.92, 21.25, 12.93), (17.3, 13.6, 21.45, 18.38), (8.9, 14.43, 15.7, 17.0)
pan = lambda x, r: part(PAN, (x, 13.05 + 1.86 * r), 2 * r)
pot = lambda x, r: part(POT, (x, 13.05 + 1.27 * r), 2.2 * r)
PARTS = {
    "lobby": [
        part((8.68, 2.08, 28.55, 7.9), (0, 7.2), 17.3),
        part((19.5, 8.43, 28.07, 13.62), (-5.5, 16.6), 6.5),
        part((8.88, 16.57, 13.57, 18.05), (7.8, 28.8), 2.1, flip=True),
    ],
    "linen": [
        part((8.43, 1.7, 13.4, 8.32), (-5.3, 5.7), 5.4),
        part((14.18, 1.32, 18.4, 6.17), (5.7, 5.4), 4.6),
        part((22.65, 1.07, 28.52, 8.55), (4.6, 17.5), 6.4),
        part((19.15, 1.68, 21.9, 6.22), (-6.1, 15.1), 3),
    ],
    "kitchens": [
        part((9.05, 1.88, 27.32, 4.45), (-3.7, 6), 10.4, turn=8.9),
        *(part(RAIL, (x, 13.6), 5.95) for x in (-5.8, 0, 5.8)),
        pan(-7, 0.9), pot(-5.2, 0.7), pan(-3.7, 0.6), pan(3.4, 0.7), pot(5, 0.95), pan(6.9, 0.8),
    ],
    "ballroom": [
        part((8.32, 0.95, 18.12, 7.6), (-3.85, 4.9), 10),
        part((13.03, 11.43, 20.5, 17.75), (1, 14.2), 7),
        *(part((21.57, 1.52, 22.12, 9.38), (3.2 + i * 1.15, 0), 0.27, foot=l) for i, l in enumerate((5, 7.6, 10.2, 6.3, 8.9))),
        part((8.15, 16.48, 13.62, 18.52), (-5.9, 14.1), 5.5),
    ],
    "garden": [
        part((9.82, 0.62, 22.0, 11.53), (-4.75, 8), 9.3),
        part((22.75, 3.27, 29.57, 9.0), (5.6, 14.3), 7.6, flip=True),
        part((22.75, 16.62, 29.57, 19.02), (6.6, 4.3), 5.2, flip=True),
    ],
    "nursery": [],
    "loom": [
        part((9.8, 1.68, 29.2, 7.83), (0, 7.6), 17.6, tall=4.4),
        part((13.4, 10.45, 28.6, 13.35), (4.4, 16), 3.4, turn=4.6),
    ],
    "roof": [
        part((9.93, 2.12, 29.27, 3.08), (0, 6), 18.6, turn=-18.8),
        part((10.03, 6.22, 22.77, 6.97), (4.9, 4.3), 8.5, turn=23.5),
        part((9.97, 10.45, 22.1, 15.7), (-5.4, 16), 7),
    ],
}
# The guests who hang there are all on the Nursery's sheet: how wide each is against `r`, and where. As in shaft/rails.ts.
GUESTS = [((9.93, 1.32, 13.3, 7.7), -7, 24, 0.9), ((16.88, 1.32, 20.7, 7.7), 7.2, 30, 0.8), ((24.32, 1.32, 26.07, 8.9), -6.6, 34, 0.7)]
HAVE_GUESTS = ("ballroom", "garden", "nursery", "loom")
# Cords that no sheet has: points, width, how pale.
CORDS = {
    "linen": [([(-8.6, 2.2), (0, 3.6), (8.6, 2.6)], 0.07, 0.2), ([(-8.6, 12.4), (1, 14.2), (8.6, 12.8)], 0.07, 0.2)],
    "ballroom": [([(1, -1), (1, 2)], 0.12, 0.13), ([(1, 4.8), (1, 12)], 0.09, 0.08)],
    "loom": [([(-8.2 + i * 0.365, -1), (-8.2 + i * 0.365, 41)], 0.035, 0.12) for i in range(46) if abs(-8.2 + i * 0.365) >= 3.2 or i % 3 == 0],
}
CABLES = {"roof": [(-7.4, -1, 41), (-7, -1, 41), (6.2, -1, 41)]}
USUAL = [(7.1, -1, 41), (7.45, -1, 41), (-4.6, -1, 15)]


class Sheet:
    """One picture of loose parts, cut out."""

    def __init__(self, path):
        im = Image.open(path).convert("RGB")
        self.k = im.width / SHEET
        self.cover, self.colour = cut(np.asarray(im))
        self.named, n = ndimage.label(ndimage.binary_dilation(self.cover > 0.5, iterations=int(0.05 * self.k)))
        self.where = ndimage.find_objects(self.named)

    def rgba(self, x0, y0, x1, y1, only=None):
        s = tuple(slice(max(0, int(a * self.k)), int(b * self.k)) for a, b in ((y0, y1), (x0, x1)))
        cover = self.cover[s] * (np.isin(self.named[s], only) if only is not None else 1)
        return Image.fromarray(np.dstack([self.colour[s], (cover * 255)]).astype(np.uint8), "RGBA")

    def find(self, box):
        """Whatever lies where the guide had this part, all of it, whether or not it has been painted a little to one side."""
        x0, y0, x1, y1 = box
        slack, mine = 0.5, []
        for i, (y, x) in enumerate(self.where):
            cx, cy = (x.start + x.stop) / 2 / self.k, (y.start + y.stop) / 2 / self.k
            if x0 - slack < cx < x1 + slack and y0 - slack < cy < y1 + slack and x.stop - x.start < (x1 - x0 + 2.5) * self.k:
                mine.append(i)
        if not mine:
            print(f"  nothing at {box}")
            return None
        y = min(self.where[i][0].start for i in mine), max(self.where[i][0].stop for i in mine)
        x = min(self.where[i][1].start for i in mine), max(self.where[i][1].stop for i in mine)
        return self.rgba(x[0] / self.k, y[0] / self.k, x[1] / self.k, y[1] / self.k, [i + 1 for i in mine])


def carried_on(im, size, times, over):
    """A length of something, `size` texels to a repeat, put end to end. It is `over` too long, and each fades into the next."""
    v = np.asarray(im.resize((im.width, size + over), Image.LANCZOS)).astype(np.float32)
    # By how much there is of it, so that what is not there has no colour.
    v[..., :3] *= v[..., 3:] / 255
    k = np.linspace(0, 1, over)[:, None, None]
    one = v[:size].copy()
    one[:over] = one[:over] * k + v[size:] * (1 - k)
    one[..., :3] /= np.maximum(one[..., 3:], 1) / 255
    return Image.fromarray(np.tile(one, (times, 1, 1)).clip(0, 255).astype(np.uint8), "RGBA")


class Shaft:
    """The tile being made: its colour, its height and how much of it there is. What is put in last is in front."""

    def __init__(self):
        self.w, self.h = int(round(W * PX / 4)) * 4, int(round(H * PX / 4)) * 4
        self.colour = np.zeros((self.h, self.w, 3), np.float32)
        self.height, self.cover = np.zeros((self.h, self.w), np.float32), np.zeros((self.h, self.w), np.float32)

    def put(self, im, x, y, round_=0.12, face=0.45):
        """`im` by its middle, in units. It goes round the top and the bottom."""
        v = np.asarray(im).astype(np.float32)
        a = v[..., 3] / 255
        luma = np.sqrt(to_linear(v[..., :3] / 255) @ LUMA)
        deep = np.clip(ndimage.distance_transform_edt(np.pad(a, 1) > 0.5)[1:-1, 1:-1] / (round_ * PX), 0, 1)
        grain = luma - ndimage.gaussian_filter(luma, 0.1 * PX)
        high = face + 0.35 * np.sqrt(1 - (1 - deep) ** 2) + np.clip(grain * 0.9, -0.1, 0.1)
        left, top = int(round(x * PX - im.width / 2)), int(round(y * PX - im.height / 2))
        x0, x1 = max(0, left), min(self.w, left + im.width)
        if x1 <= x0:
            return
        s = slice(x0 - left, x1 - left)
        rows = (top + np.arange(im.height)) % self.h
        # Something longer than the tile covers itself.
        for begin in range(0, im.height, self.h):
            r, part_ = rows[begin:begin + self.h], slice(begin, begin + self.h)
            k = a[part_, s]
            for to, what in ((self.colour, v[part_, s, :3]), (self.height, high[part_, s])):
                m = k[..., None] if to.ndim == 3 else k
                to[r, x0:x1] = to[r, x0:x1] * (1 - m) + what * m
            self.cover[r, x0:x1] = np.maximum(self.cover[r, x0:x1], k)


def scaled(im, across, tall=None, flip=False, turn=0):
    w = max(1, int(round(across * PX)))
    im = im.resize((w, max(1, int(round((tall * PX) if tall else w * im.height / im.width)))), Image.LANCZOS)
    im = im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im
    return im.rotate(turn, Image.BICUBIC, expand=True) if turn else im


def cord(points, width):
    """One made of nothing but a curve, twice as fine and then brought down, over the whole tile."""
    im = Image.new("L", (int(W * PX) * 2, int(H * PX) * 2))
    ImageDraw.Draw(im).line([((CX + x) * PX * 2, y * PX * 2) for x, y in points], fill=255, width=max(2, int(width * PX * 2)), joint="curve")
    return im


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--floor", type=int, required=True)
    p.add_argument("--results", required=True)
    p.add_argument("--own", required=True)
    p.add_argument("--out", default="public/hotel")
    p.add_argument("--sheet")
    p.add_argument("--most", type=int, default=95)
    o = p.parse_args()
    name = FLOORS[o.floor]
    print(f"{name}-rails")
    sheet, lot, shaft = Sheet(f"{o.results}/{name}-4-hanging.jpg"), LOTS[LOT[name]], Shaft()

    # Cords first: everything else hangs in front of them.
    for points, width, pale in CORDS.get(name, []):
        k = np.asarray(cord(points, width).resize((shaft.w, shaft.h), Image.BOX))
        tint = (np.array([1.02, 1, 0.94]) * pale) ** (1 / 2.2) * 255
        shaft.put(Image.fromarray(np.dstack([np.full(k.shape, c, np.uint8) for c in tint] + [k]).astype(np.uint8), "RGBA"), W / 2, H / 2, 0.03, 0.5)

    # The rail, one bracket's length of it at a time.
    first, second = lot["brackets"]
    big, over = (second - first) / 5, 0.3
    length = sheet.rgba(lot["rail"] - 0.92 * big, first - 1.5 * big, lot["rail"] + 0.52 * big, first + (3.5 + over) * big)
    rail = carried_on(length.resize((int(1.44 * PX), length.height), Image.LANCZOS), shaft.h // 8, 8, int(over * PX))
    for side in (-1, 1):
        im = rail if side < 0 else rail.transpose(Image.FLIP_LEFT_RIGHT)
        # Its brackets are 2.3 down from the top of each five, and the picture begins 1.5 above one.
        shaft.put(im, CX + side * (8.55 + 0.2), H / 2 + 0.8, 0.07)
    x, (y0, y1) = lot["cables"][0], lot["ends"]
    wide = 0.3 * big / 1.75
    one = sheet.rgba(x - wide, y0 + 0.4, x + wide, y1 - 0.4)
    lengths = 4
    rope = carried_on(one.resize((max(4, int(2 * wide / big * PX)), one.height), Image.LANCZOS), shaft.h // lengths, lengths, int(0.5 * PX))
    for x, top, foot in CABLES.get(name, USUAL):
        im = rope if foot > H else rope.crop((0, 0, rope.width, int(foot * PX)))
        shaft.put(im, CX + x, im.height / 2 / PX, 0.05)

    for q in PARTS[name]:
        im = sheet.find(q["box"])
        if im is None:
            continue
        im = scaled(im, q["across"], q.get("tall"), q.get("flip", False), q.get("turn", 0))
        x, y = q["at"]
        if "foot" not in q:
            shaft.put(im, CX + x, y)
            continue
        y = q["foot"]
        while y > 0.1:
            im = im if y * PX > im.height else im.crop((0, im.height - int(y * PX), im.width, im.height))
            shaft.put(im, CX + x, y - im.height / 2 / PX, 0.06)
            y -= im.height / PX
    if name in HAVE_GUESTS and os.path.exists(f"{o.results}/nursery-4-hanging.jpg"):
        guests = sheet if name == "nursery" else Sheet(f"{o.results}/nursery-4-hanging.jpg")
        for box, x, y, r in GUESTS:
            im = guests.find(box)
            if im is None:
                continue
            im = scaled(im, (box[2] - box[0]) * 0.46 * r)
            foot = y + 1.1 * r
            thread = Image.new("RGBA", (3, int(9 * PX)), (190, 186, 176, 170))
            shaft.put(thread, CX + x, foot - im.height / PX - 4.4, 0.03)
            shaft.put(im, CX + x, foot - im.height / 2 / PX)

    # What it is, about as light as the floor was designed, and darker than the wall is behind it.
    read = lambda layer, what: np.asarray(Image.open(f"{o.own}/{o.floor}-{layer}-{what}.png").convert("RGB").resize((shaft.w, shaft.h), Image.BICUBIC), dtype=np.float32) / 255
    own, silk = read("rails", "form"), read("silk", "form")
    on, had = shaft.cover > 0.5, read("rails", "cover")[..., 0] > 0.5
    lin = to_linear(shaft.colour / 255) + 1e-4
    lum = lin @ LUMA
    goal = float(np.median(own[..., 1][had] ** 2)) * 0.8
    gain = np.clip(goal / np.median(lum[on]), 0.25, 1.6)
    albedo = lin * gain
    albedo = albedo / (1 + np.maximum(0, albedo @ LUMA - 0.2) * 2.4)[..., None]
    print(f"  brightness moved by {gain:.2f}, to {goal:.2f}")
    # Her silk goes over all of it, thin and dull.
    k = read("silk", "cover")[..., 0]
    grey_silk = np.array([1.02, 1, 0.94]) * 0.3
    albedo = albedo * (1 - k)[..., None] + grey_silk * k[..., None]
    height = shaft.height * (1 - k) + silk[..., 0] * k
    cover = 1 - (1 - shaft.cover) * (1 - k)
    luma = np.sqrt(albedo @ LUMA)
    gloss = np.clip(0.22 + (luma - ndimage.gaussian_filter(luma, 0.1 * PX)) * 1.5, 0.05, 0.6)
    ship(f"{name}-rails", o.out, (W, H), albedo, height, gloss, firm=read("rails", "firm")[..., 0], cover=cover, most=o.most, best=78)
    if o.sheet:
        shown = np.sqrt(np.clip(albedo, 0, 1)) * cover[..., None] + 0.25 * (1 - cover[..., None])
        page = Image.new("RGB", (shaft.w * 3, shaft.h))
        for i, v in enumerate((Image.fromarray((shown * 255).astype(np.uint8)), grey(height * cover), grey(own[..., 1]))):
            page.paste(v.convert("RGB"), (i * shaft.w, 0))
        page.resize((page.width // 2, page.height // 2), Image.LANCZOS).save(o.sheet, quality=88)


main()
