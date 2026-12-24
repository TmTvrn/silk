"""Makes the files the game loads for the loose pieces: what turns, slides or swings by itself, cut out of the sheets they were painted on.

  python3 assets/hotel/make-piece.py --results <folder of results> [--only fan,needle] [--sheet NAME.jpg]

There is no height picture of these. They are thin and round-edged, so the height comes from the outline and the grain.
See README.md in this folder.
"""
import argparse

import numpy as np
from PIL import Image
from scipy import ndimage

from shelf import LUMA, PX, backing, grey, ship, smooth, to_linear

# Which layer it is, where it is on its sheet (as if that were 1400 across), and how many world units its width is.
# fine: texels to a unit, against a wall. round: how far in from its edge it goes on rising, in units. light: the middle of its albedo.
# The middle of the box is where the piece turns, so a box may be bigger than what is in it.
PIECES = {
    "kitchens-fan": {"from": "moving-parts", "box": (30, 30, 456, 456), "across": 426 / 194, "fine": 3.1, "round": 0.09, "light": 0.05, "gloss": 0.3},
    "roof-spokes": {"from": "moving-parts", "box": (620, 32, 1042, 454), "across": 422 / 193, "fine": 3.4, "round": 0.06, "light": 0.065, "gloss": 0.35},
    "loom-shuttle": {"from": "moving-parts", "box": (74, 530, 654, 664), "across": 580 / 550, "fine": 3.2, "round": 0.05, "light": 0.13, "gloss": 0.4},
    "loom-bar": {"from": "moving-parts", "box": (64, 745, 1336, 889), "across": 1272 / 1243 * 8.8, "fine": 1.1, "round": 0.1, "light": 0.1, "gloss": 0.2},
    "house-needle": {"from": "moving-parts", "box": (1276, 48, 1356, 540), "across": 80 / 205, "fine": 2.6, "round": 0.05, "light": 0.03, "gloss": 0.4},
}
# What is close to the lens has no grain left in it, and may not come between you and her.
CLOSE = {"from": "foreground", "across": 26, "fine": 0.3, "blur": 0.3, "light": 0.02, "sides": 5.2}


def cut(colour):
    """How much of each texel is the thing, and the colours of the thing carried on past its edge."""
    bare = backing(colour, 14, 7)
    named, n = ndimage.label(bare)
    size = ndimage.sum(bare, named, range(1, n + 1))
    edge = np.unique(np.concatenate([named[0], named[-1], named[:, 0], named[:, -1]]))
    # Not counting its edge, where it is a little of both.
    clean = lambda hole: np.std(colour[ndimage.binary_erosion(hole, iterations=6)].astype(np.float32)) < 2.2
    # A worn patch may be just as grey. It is a hole only if it is a clean one.
    holes = [i + 1 for i in range(n) if size[i] > 900 and clean(named == i + 1)]
    bare = np.isin(named, np.union1d(edge[edge > 0], holes))
    solid = ndimage.binary_erosion(~bare, iterations=2)
    nearest = ndimage.distance_transform_edt(~ndimage.binary_erosion(solid, iterations=2), return_distances=False, return_indices=True)
    return ndimage.gaussian_filter(solid.astype(np.float32), 1.0), colour[tuple(nearest)]


def sized(v, w, h):
    if v.ndim == 2:
        return np.asarray(Image.fromarray(v.astype(np.float32)).resize((w, h), Image.BOX))
    return np.stack([sized(v[..., i], w, h) for i in range(v.shape[-1])], -1)


def paint_of(colour, light):
    """Its albedo, about a middle of our choosing. The light in these pictures is flat already."""
    lin = to_linear(colour / 255) + 1e-4
    L = lin @ LUMA
    return lin, L, light / np.exp(np.log(L).mean())


def piece(name, spec, folder, out):
    print(name)
    im = Image.open(f"{folder}/{spec['from']}.jpg").convert("RGB")
    k = im.width / 1400
    im = im.crop([int(round(v * k)) for v in spec["box"]])
    cover, colour = cut(np.asarray(im))
    texels = PX * spec["fine"]
    w = int(round(spec["across"] * texels / 4)) * 4
    h = int(round(w * im.height / im.width / 4)) * 4
    units = (spec["across"], spec["across"] * h / w)
    cover, colour = sized(cover, w, h), sized(colour.astype(np.float32), w, h)
    on = cover > 0.5
    lin, L, _ = paint_of(colour, 1)
    gain = spec["light"] / np.exp(np.log(L[on]).mean())
    # Pale thread and worn edges are let down gently.
    albedo = lin * gain
    lum = albedo @ LUMA
    albedo = albedo / (1 + np.maximum(0, lum - 0.16) * 2.4)[..., None]
    deep = np.clip(ndimage.distance_transform_edt(on) / (spec["round"] * w / units[0]), 0, 1)
    round_ = np.sqrt(1 - (1 - deep) ** 2)
    luma = np.sqrt(L)
    grain = luma - ndimage.gaussian_filter(luma, 0.1 * w / units[0] / spec["fine"])
    height = np.where(on, 0.3 + 0.42 * round_ + np.clip(grain * 0.9, -0.12, 0.12), 0.3)
    gloss = np.clip(spec["gloss"] * (1 + grain * 3), 0, 1)
    ship(name, out, units, albedo, height, gloss, cover=cover)
    return Image.fromarray((np.sqrt(np.clip(albedo, 0, 1)) * cover[..., None] * 255 + 60 * (1 - cover[..., None])).astype(np.uint8)), grey(height)


def close(folder, out):
    """The cables in front of everything: only the two that hang at the sides, out of focus, and nothing across the middle."""
    print("house-foreground")
    c = CLOSE
    im = Image.open(f"{folder}/{c['from']}.jpg").convert("RGB")
    im = im.resize((im.width // 4, im.height // 4), Image.BOX)
    colour = np.asarray(im)
    cover, colour = cut(colour)
    w = int(round(c["across"] * PX * c["fine"] / 4)) * 4
    h = int(round(w * im.height / im.width / 4)) * 4
    units = (c["across"], c["across"] * h / w)
    cover = np.asarray(Image.fromarray(cover).resize((w, h), Image.BOX))
    side = np.abs((np.arange(w) + 0.5) / w * units[0] - units[0] / 2)
    # An upright cable is the only thing at the sides that is still there however far up and down you look.
    tall = ndimage.minimum_filter1d(ndimage.gaussian_filter(cover, (0, 1)), 5, axis=1)
    blur = c["blur"] * w / units[0]
    cover = cover * smooth(units[0] / 2 - c["sides"], units[0] / 2 - c["sides"] + 1.2, side)[None]
    upright = np.zeros_like(cover)
    for half in (slice(0, w // 2), slice(w // 2, w)):
        part = cover[:, half]
        # Where the crossing cable meets it, it is as wide as it was just above.
        middle = (part * np.arange(part.shape[1])).sum(1) / np.maximum(part.sum(1), 1e-3)
        wide = part.sum(1)
        for _ in range(4):
            good = np.abs(wide - np.median(wide)) < 0.2 * np.median(wide)
            turn = np.arange(h) / h * 2 * np.pi
            basis = np.stack([np.ones(h), np.cos(turn), np.sin(turn), np.cos(2 * turn), np.sin(2 * turn)], 1)
            middle = basis @ np.linalg.lstsq(basis[good], middle[good], rcond=None)[0]
        reach = np.median(wide) / 2 + 0.8
        x = np.arange(part.shape[1])[None]
        upright[:, half] = part * np.clip(reach - np.abs(x - middle[:, None]) + 0.5, 0, 1)
    cover = ndimage.gaussian_filter(upright, blur, mode=("wrap", "nearest"))
    lin = to_linear(np.asarray(Image.fromarray(colour.astype(np.uint8)).resize((w, h), Image.BOX)) / 255) + 1e-4
    lin = np.stack([ndimage.gaussian_filter(lin[..., i], blur, mode=("wrap", "nearest")) for i in range(3)], -1)
    albedo = lin * c["light"] / np.exp(np.log(lin @ LUMA).mean())
    height = 0.3 + 0.3 * cover
    ship("house-foreground", out, units, np.minimum(albedo, 0.05), height, np.full_like(cover, 0.1), cover=cover)
    return Image.fromarray((np.sqrt(np.clip(albedo, 0, 1)) * cover[..., None] * 255 + 60 * (1 - cover[..., None])).astype(np.uint8)), grey(cover)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--results", required=True)
    p.add_argument("--out", default="public/hotel")
    p.add_argument("--only", help="some of them: fan,spokes,shuttle,bar,needle,foreground")
    p.add_argument("--sheet")
    o = p.parse_args()
    want = o.only.split(",") if o.only else None
    shown = [piece(n, s, o.results, o.out) for n, s in PIECES.items() if not want or n.split("-")[1] in want]
    if not want or "foreground" in want:
        shown.append(close(o.results, o.out))
    if o.sheet:
        shown = [[v.resize((max(1, int(v.width * min(500 / v.width, 400 / v.height))), max(1, int(v.height * min(500 / v.width, 400 / v.height)))), Image.LANCZOS) for v in pair] for pair in shown]
        page = Image.new("RGB", (1000, 400 * len(shown)))
        for i, pair in enumerate(shown):
            for j, v in enumerate(pair):
                page.paste(v.convert("RGB"), (j * 500, i * 400))
        page.save(o.sheet, quality=90)


main()
