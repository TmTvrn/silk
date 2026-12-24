"""What make-layer.py, make-piece.py and make-rails.py share: the floors by name, and how a finished layer is packed and put in public/hotel."""
import hashlib
import io
import json
import os

import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None
# The last is no floor: it has what is the same on all of them.
FLOORS = ["lobby", "linen", "kitchens", "ballroom", "garden", "nursery", "loom", "roof", "house"]
LUMA = np.array([0.3, 0.6, 0.1])
# Texels to a world unit of the shipped files. own.js paints at the same.
PX = 1536 / 28

to_linear = lambda v: np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


def grey(v):
    return Image.fromarray((np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8))


def backing(colour, near=20, flat=9):
    """Where a picture shows the plain grey it was made on."""
    there = (np.abs(colour.astype(np.float32) - 128).max(-1) < near) & (np.ptp(colour, axis=-1) < flat)
    return ndimage.binary_opening(there, iterations=2)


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


def packed(im, quality):
    b = io.BytesIO()
    im.save(b, "WEBP", quality=quality, method=6)
    return b.getvalue()


def ship(name, out, units, albedo, height, gloss, warm=None, firm=None, cover=None, most=690, best=84):
    """Writes one layer, as well as it can be had for `most` kB. The colour file holds the square root of the albedo.
    The other holds the height, and beside it, smaller, everything that is slow to change."""
    h, w = height.shape
    half, quarter = (w // 2, h // 2), (w // 4, h // 4)
    form = Image.new("L", (w + half[0], h))
    form.paste(grey(height), (0, 0))
    if warm is not None:
        form.paste(grey(warm).resize(half, Image.BOX), (w, 0))
    form.paste(grey(gloss).resize(quarter, Image.BOX), (w, half[1]))
    form.paste(grey(np.ones_like(height) if firm is None else firm).resize(quarter, Image.BOX), (w + quarter[0], half[1]))
    pictures = {"color": Image.fromarray((np.sqrt(np.clip(albedo, 0, 1)) * 255 + 0.5).astype(np.uint8)), "form": form}
    if cover is not None:
        pictures["cover"] = grey(cover)
    for quality in range(best, 20, -4):
        files = {k: packed(v, quality) for k, v in pictures.items()}
        if sum(map(len, files.values())) <= most * 1000:
            break
    os.makedirs(out, exist_ok=True)
    for k, v in files.items():
        with open(f"{out}/{name}-{k}.webp", "wb") as f:
            f.write(v)
    print("  " + ", ".join(f"{k} {len(v) // 1000} kB" for k, v in files.items()) + f" at quality {quality}")

    # The game asks this list what there is, and the mark at the end makes a browser fetch what has changed.
    path = f"{out}/list.json"
    have = json.load(open(path)) if os.path.exists(path) else {}
    mark = hashlib.sha1(b"".join(files.values())).hexdigest()[:8]
    have[name] = {"cols": w, "rows": h, "width": round(units[0], 3), "height": round(units[1], 3), "cover": cover is not None, "mark": mark}
    with open(path, "w") as f:
        json.dump(dict(sorted(have.items())), f, indent=2)
        f.write("\n")
