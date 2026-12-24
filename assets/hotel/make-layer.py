"""Makes the files the game loads for one painted layer of one floor, out of a finished picture and its height picture.

  python3 assets/hotel/make-layer.py --floor 0 --layer back --color FLOOR-1-back-wall.jpg --height FLOOR-1-back-wall-height.jpg --own <folder from own.js>

Leave out --height and the height is taken from the game's own painting of that layer, with the fine grain of the picture in it.
--out is where the files go (public/hotel); --sheet NAME.jpg also writes a page of everything side by side, to look at.
See README.md in this folder.
"""
import argparse
import hashlib
import io
import json
import os

import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None
FLOORS = ["lobby", "linen", "kitchens", "ballroom", "garden", "nursery", "loom", "roof"]
LUMA = np.array([0.3, 0.6, 0.1])
# Texels to a world unit of the shipped files. own.js paints at the same.
PX = 1536 / 28
# How each guide was laid out: how many world units its long side covers, where the layer sits, and whether it repeats.
LAYERS = {
    "back": {"across": None, "tall": 39, "at": "middle", "tiles": True},
    "landing": {"across": 28, "tall": None, "at": "middle", "tiles": False},
    "near": {"across": None, "tall": 39, "at": "left", "tiles": True},
}
# Nothing on a wall may be lighter than this, or you could not find the silk in front of it.
BRIGHTEST = 0.64

to_linear = lambda v: np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


class Maker:
    def __init__(self, layer, own, floor, patch):
        self.patch = patch
        self.spec = LAYERS[layer]
        read = lambda what: Image.open(f"{own}/{floor}-{layer}-{what}.png").convert("RGB")
        form = read("form")
        # A multiple of four, so that the small maps are an exact half and quarter.
        self.w, self.h = (int(round(v / 4)) * 4 for v in form.size)
        self.units = (form.size[0] / PX, form.size[1] / PX)
        arr = lambda im: np.asarray(im.resize((self.w, self.h), Image.BICUBIC), dtype=np.float32) / 255
        a, t = arr(form), arr(read("stuff"))
        self.own_height, self.own_tone, self.own_warm = a[..., 0], a[..., 1], a[..., 2]
        self.own_hue, self.own_gloss = np.stack([t[..., 0] * 2, np.ones_like(t[..., 0]), t[..., 2] * 2], -1), t[..., 1]
        self.cover, self.firm = arr(read("cover"))[..., 0], arr(read("firm"))[..., 0]

    def blur(self, v, units):
        """Out of focus by so many world units, carrying on over the top and bottom if the layer does."""
        mode = ("wrap" if self.spec["tiles"] else "nearest", "nearest")
        s = units * PX
        if s < 4:
            return ndimage.gaussian_filter(v, s, mode=mode)
        # A small picture is enough for a large blur.
        k = max(1, int(s // 3))
        small = np.asarray(Image.fromarray(v.astype(np.float32)).resize((max(8, self.w // k), max(8, self.h // k)), Image.BOX))
        small = ndimage.gaussian_filter(small, (s * small.shape[0] / self.h, s * small.shape[1] / self.w), mode=mode)
        pad = np.pad(small, ((2, 2), (0, 0)), mode="wrap" if self.spec["tiles"] else "edge")
        whole = Image.fromarray(pad).resize((self.w, self.h), Image.BICUBIC, box=(0, 2, pad.shape[1], pad.shape[0] - 2))
        return np.asarray(whole)

    # ---- laying the picture over the wall

    def box(self, size, scale=(1, 1), shift=(0, 0)):
        """Which part of a picture this layer is, in its own pixels. `scale` and `shift` say how far it was painted off its guide."""
        W, H = size
        px = H / self.spec["tall"] if self.spec["tall"] else W / self.spec["across"]
        w, h = self.units[0] * px, self.units[1] * px
        x = 0 if self.spec["at"] == "left" else (W - w) / 2
        y = (H - h) / 2
        k = px / PX
        return (x + shift[0] * k, y + shift[1] * k, x + shift[0] * k + w * scale[0], y + shift[1] * k + h * scale[1])

    def crop(self, im, fit):
        """The wall and nothing else. A repeating picture is read round its edges."""
        x0, y0, x1, y1 = self.box(im.size, *fit)
        a = np.asarray(im)
        m = 96
        pad = ((m, m), (m, m)) + ((0, 0),) * (a.ndim - 2)
        a = np.pad(a, pad[:1] + ((0, 0),) * (a.ndim - 1), mode="wrap" if self.spec["tiles"] else "edge")
        a = np.pad(a, ((0, 0),) + pad[1:], mode="edge")
        return Image.fromarray(a).resize((self.w, self.h), Image.LANCZOS, box=(x0 + m, y0 + m, x1 + m, y1 + m))

    def register(self, im, against):
        """How far a picture is off what it was painted over: a scale and a shift each way, from the outlines of both."""
        k = 2
        w, h = self.w // k, self.h // k
        edges = lambda v: ndimage.gaussian_gradient_magnitude(np.asarray(v.resize((w, h), Image.BOX), dtype=np.float32), 1.2, mode="nearest")
        there = edges(Image.fromarray((against * 255).astype(np.uint8)))
        here = edges(self.crop(im.convert("L"), ((1, 1), (0, 0))))
        s, found = 192, []
        window = np.outer(np.hanning(s), np.hanning(s))
        for y in range(0, h - s + 1, s // 2):
            for x in range(0, w - s + 1, s // 2):
                a, b = (v[y:y + s, x:x + s] for v in (there, here))
                a, b = ((v - v.mean()) * window for v in (a, b))
                f = np.conj(np.fft.rfft2(a)) * np.fft.rfft2(b)
                c = np.fft.irfft2(f / (np.abs(f) ** 0.6 + 1e-6), (s, s))
                j, i = np.unravel_index(np.argmax(c), c.shape)
                dy, dx = ((v + s // 2) % s - s // 2 for v in (j, i))
                if max(abs(dx), abs(dy)) < 26:
                    found.append((x + s / 2, y + s / 2, dx, dy, c.max() / (c.std() + 1e-9)))
        found = np.array(found)
        out = []
        for axis in (0, 1):
            at, off = found[:, axis] * k, found[:, 2 + axis] * k
            keep = found[:, 4] > np.percentile(found[:, 4], 40)
            for _ in range(8):
                slope, start = np.polyfit(at[keep], off[keep], 1)
                miss = np.abs(off - slope * at - start)
                keep = miss < max(2.5, 2 * np.median(miss[keep]))
            out.append((1 + slope, start, np.median(miss[keep]), keep.mean()))
        (sx, dx, mx, kx), (sy, dy, my, ky) = out
        print(f"  off its guide by {dx:.1f}, {dy:.1f} texels, scale {sx:.4f}, {sy:.4f}; {min(kx, ky):.0%} of it agrees to within {max(mx, my):.1f}")
        if abs(sx - 1) > 0.03 or abs(sy - 1) > 0.03 or min(kx, ky) < 0.3:
            print("  that is not to be believed: left as it is")
            return (1, 1), (0, 0)
        if self.spec["tiles"]:
            # It has to go exactly once round.
            dy, sy = dy + (sy - 1) * self.h / 2, 1
        return (sx, sy), (dx, dy)

    def close_seam(self, v, name):
        """Makes the bottom run on into the top. Small differences are eased away; a real break is covered with the same ledge from another storey."""
        if not self.spec["tiles"]:
            return v
        v = v.astype(np.float32)
        flat = v.reshape(self.h, self.w, -1)
        step = lambda i: ndimage.gaussian_filter1d(np.abs(flat[i % self.h] - flat[(i + 1) % self.h]).mean(-1), 0.15 * PX)
        # A ledge has sharp edges of its own, so it is judged by the ledges of the other storeys.
        usual = np.max([step(int(round(self.h * n / 3)) + i) for n in (1, 2) for i in range(-6, 6)], axis=0)
        broken = step(-1) > 1.5 * usual + 2.5
        print(f"  {name} seam: {step(-1).mean():.1f} against {usual.mean():.1f} on other storeys")
        if self.patch and broken.mean() > 0.005:
            third, reach, feather = self.h / 3, int(1.5 * PX), int(0.35 * PX)
            rows = np.arange(-reach, reach)
            def strip(at):
                return flat[(int(round(at)) + rows) % self.h]
            here = strip(0)
            edge = np.r_[0:feather, 2 * reach - feather:2 * reach]
            def fits(n):
                return np.abs(strip(n * third)[edge] - here[edge]).mean()
            best = min((1, 2), key=fits)
            # Only where it breaks: something may hang across the join that no other storey has.
            broken = ndimage.gaussian_filter1d(ndimage.binary_dilation(broken, iterations=int(0.25 * PX)).astype(np.float32), 0.1 * PX)
            k = smooth(0, 1, np.minimum(np.arange(2 * reach), np.arange(2 * reach)[::-1]) / feather)[:, None, None] * broken[None, :, None]
            flat[(rows) % self.h] = here * (1 - k) + strip(best * third) * k
            print(f"    {broken.mean():.0%} of it patched with the ledge of storey {best}")
        # What is left goes over a hand's breadth, half from each side.
        reach = int(1.2 * PX)
        diff = ndimage.gaussian_filter1d(flat[0] - flat[-1], 3, axis=0)
        # But not what is only the edge of the ledge.
        diff = diff * np.clip(1 - usual / np.maximum(step(-1), 0.1), 0, 1)[:, None]
        ramp = (1 - smooth(0, 1, np.arange(reach) / reach))[:, None, None] * 0.5
        flat[:reach] -= diff[None] * ramp
        flat[self.h - reach:] += diff[None] * ramp[::-1]
        return np.clip(flat.reshape(v.shape), 0, 255)

    def cut_out(self, colour):
        """Trims the cover to the picture's own outline, and says for every texel off it which is the nearest one on it."""
        if self.cover.min() > 0.98:
            return None
        backing = (np.abs(colour - 128).max(-1) < 20) & (np.ptp(colour, axis=-1) < 9)
        backing = ndimage.binary_opening(backing, iterations=2)
        named, n = ndimage.label(backing)
        # Only what the game can see past as well: a grey stone is not a hole.
        past = ndimage.sum(self.cover < 0.5, named, range(1, n + 1)) / np.maximum(ndimage.sum(backing, named, range(1, n + 1)), 1)
        backing = np.isin(named, 1 + np.flatnonzero(past > 0.5))
        solid = 1 - ndimage.gaussian_filter(ndimage.binary_dilation(backing, iterations=3).astype(np.float32), 0.7)
        self.cover = np.minimum(self.cover, solid)
        on = ndimage.binary_erosion(self.cover > 0.95, iterations=1)
        return tuple(ndimage.distance_transform_edt(~on, return_distances=False, return_indices=True))

    # ---- what it is, apart from the light that was on it

    def height_of(self, picture, luma):
        fine = luma - self.blur(luma, 0.12)
        if picture is None:
            # The game's own, softened a hair so that it does not outline what the picture shows elsewhere.
            rough = np.clip(fine * 0.9, -0.09, 0.09)
            return np.clip(self.blur(self.own_height, 0.03) + rough * smooth(0.05, 0.2, self.own_height), 0, 1)
        # Edges in the height go where the colour has them.
        r = 0.1
        mg, mp = self.blur(luma, r), self.blur(picture, r)
        slope = (self.blur(luma * picture, r) - mg * mp) / (self.blur(luma * luma, r) - mg * mg + 0.0025)
        guided = self.blur(slope, r) * luma + self.blur(mp - slope * mg, r)
        high = picture * 0.75 + guided * 0.25
        # The scale of the game's own, which the shader is set for.
        a, b = (self.blur(v, 0.4).ravel()[::97] for v in (high, self.own_height))
        k, start = np.polyfit(a, b, 1)
        k = float(np.clip(k, 0.8, 1.1))
        # The middle where the game has it, unless that would press the nearest things flat.
        start = float(min(np.median(b) - k * np.median(a), 1 - k * np.percentile(high, 99)))
        print(f"  height: {k:.2f} of the picture's, from {start:.2f}")
        return np.clip(high * k + start + np.clip(fine * 0.35, -0.03, 0.03), 0, 1)

    def albedo_of(self, colour, height):
        """Takes the light out of a picture, and brings it to the lightness the floor was designed at."""
        lin = to_linear(colour / 255) + 1e-4
        L = lin @ LUMA
        log = np.log(L)
        near = self.blur(log, 0.8)
        h = self.blur(height, 0.025)
        dy, dx = np.gradient(h)
        hollow = self.blur(height, 0.3) - height
        # Whatever part of its light and dark follows from its shape was light, not paint.
        light = np.stack([np.clip(dy * PX, -4, 4), np.clip(dx * PX, -4, 4), np.clip(hollow, 0, 1), np.clip(-hollow, 0, 1)], -1)
        light = light - np.stack([self.blur(light[..., i], 0.8) for i in range(4)], -1)
        some = (slice(None, None, 5), slice(None, None, 5))
        A, b = light[some].reshape(-1, 4), np.clip(log - near, -1.2, 1.2)[some].ravel()
        fit = np.linalg.lstsq(A, b, rcond=None)[0]
        fit[2], fit[3] = min(fit[2], 0), max(fit[3], 0)
        print("  light found in the paint: above {:+.2f}, side {:+.2f}, hollows {:+.2f}, edges {:+.2f}".format(*fit))
        log = log - np.clip(light @ fit, -0.6, 0.6) * 0.7

        # Pools of light, and the whole of its brightness, against how light the game means each part to be.
        own = np.log(self.own_tone**2 + 0.004)
        low, low_own = self.blur(log, 2.2), self.blur(own, 2.2)
        rest, rest_own = log - low, own - low_own
        spread = lambda v: float(np.subtract(*np.percentile(v, [88, 12])))
        k = float(np.clip(1.15 * spread(rest_own) / spread(rest), 0.5, 1.15))
        print(f"  brightness moved by {np.exp((low_own - low).mean() / 2):.2f}, contrast by {k:.2f}")
        tone = np.exp((low_own + (low - low.mean() - low_own + low_own.mean()) * 0.15 + rest * k) / 2)
        knee = BRIGHTEST * 0.8
        tone = np.where(tone > knee, knee + (BRIGHTEST - knee) * np.tanh((tone - knee) / (BRIGHTEST - knee)), tone)

        # Hue against a middle of its own. It leans half way to the floor's, and gold and red belong to the fight.
        hue = np.log(lin / lin[..., 1:2])
        own_hue = np.log(np.maximum(self.own_hue, 0.05))
        weigh = lambda v: (v * tone[..., None]).mean((0, 1)) / tone.mean()
        hue = hue + (weigh(own_hue) - weigh(hue)) * 0.5
        soft = lambda v, most: np.where(v > 0, most * np.tanh(v / most), v)
        r, b = soft(hue[..., 0], 0.36), hue[..., 2]
        b = np.where(b < 0, -0.75 * np.tanh(-b / 0.75), soft(b, 0.5))
        return tone, np.exp(np.stack([r, np.zeros_like(r), b], -1))

    def gloss_of(self, tone, height):
        """What it is made of says how it shines; being rubbed adds to it, and dust and dirt take it away."""
        worn = np.log(tone + 0.02) - self.blur(np.log(tone + 0.02), 0.35)
        proud = height - self.blur(height, 0.3)
        return np.clip(self.blur(self.own_gloss, 0.05) * np.clip(0.95 + worn * 0.8 + proud * 2.2, 0.35, 1.4), 0, 1)

    def warm_of(self, height):
        """Lamplight is behind things. The game knows where it is and how bright, the new height knows what is in its way."""
        own = self.own_warm
        if own.max() < 0.02:
            return own
        lit = own > 0.04
        behind = np.clip(self.blur(own * lit, 0.25) / np.maximum(self.blur(lit.astype(np.float32), 0.25), 0.03), 0, 1)
        behind = np.where(lit, np.maximum(own, behind * 0.9), behind) * smooth(0.02, 0.2, self.blur(lit.astype(np.float32), 0.12))
        dark = (behind > 0.08) & (own < behind * 0.4)
        if dark.mean() < 0.0005:
            return own
        a, b = float(np.median(self.own_height[lit])), float(np.median(self.own_height[dark]))
        if b - a < 0.08:
            return own
        return behind * (1 - smooth(a + (b - a) * 0.3, a + (b - a) * 0.8, height))


def grey(v):
    return Image.fromarray((np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8))


def packed(im, quality):
    b = io.BytesIO()
    im.save(b, "WEBP", quality=quality, method=6)
    return b.getvalue()


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--floor", type=int, required=True)
    p.add_argument("--layer", default="back", choices=LAYERS)
    p.add_argument("--color", required=True)
    p.add_argument("--height")
    p.add_argument("--own", required=True)
    p.add_argument("--out", default="public/hotel")
    p.add_argument("--sheet")
    p.add_argument("--seam", default="patch", choices=["patch", "ease"], help="ease: never cover a break with another storey's ledge")
    p.add_argument("--most", type=int, default=690, help="kB for all of it")
    o = p.parse_args()
    name = f"{FLOORS[o.floor]}-{o.layer}"
    print(name)
    m = Maker(o.layer, o.own, o.floor, o.seam == "patch")

    picture = Image.open(o.color).convert("RGB")
    fit = m.register(picture, m.own_tone * 0.5 + m.own_height * 0.5)
    colour = m.close_seam(np.asarray(m.crop(picture, fit)), "colour")
    nearest = m.cut_out(colour)
    if nearest:
        colour = colour[nearest]
    luma = np.sqrt(to_linear(colour / 255) @ LUMA).astype(np.float32)
    deep = None
    if o.height:
        im = Image.open(o.height).convert("L")
        deep = m.close_seam(np.asarray(m.crop(im, m.register(im, luma))), "height") / 255
        if nearest:
            deep = deep[nearest]
    height = m.height_of(deep, luma).astype(np.float32)
    tone, hue = m.albedo_of(colour, height)
    gloss, warm = m.gloss_of(tone, height), m.warm_of(height)

    # The colour file holds the square root of the albedo. The other holds the height, and beside it, smaller, everything that is slow to change.
    os.makedirs(o.out, exist_ok=True)
    alb = np.sqrt(np.clip((tone**2)[..., None] * hue / (hue @ LUMA)[..., None], 0, 1))
    half, quarter = (m.w // 2, m.h // 2), (m.w // 4, m.h // 4)
    form = Image.new("L", (m.w + half[0], m.h))
    form.paste(grey(height), (0, 0))
    form.paste(grey(warm).resize(half, Image.BOX), (m.w, 0))
    form.paste(grey(gloss).resize(quarter, Image.BOX), (m.w, half[1]))
    form.paste(grey(m.firm).resize(quarter, Image.BOX), (m.w + quarter[0], half[1]))
    seen = m.cover.min() < 0.98
    pictures = {"color": Image.fromarray((alb * 255 + 0.5).astype(np.uint8)), "form": form}
    if seen:
        pictures["cover"] = grey(m.cover)
    for quality in range(84, 20, -4):
        files = {k: packed(v, quality) for k, v in pictures.items()}
        if sum(map(len, files.values())) <= o.most * 1000:
            break
    for k, v in files.items():
        with open(f"{o.out}/{name}-{k}.webp", "wb") as f:
            f.write(v)
    print("  " + ", ".join(f"{k} {len(v) // 1000} kB" for k, v in files.items()) + f" at quality {quality}")

    # The game asks this list what there is, and the mark at the end makes a browser fetch what has changed.
    path = f"{o.out}/list.json"
    have = json.load(open(path)) if os.path.exists(path) else {}
    mark = hashlib.sha1(b"".join(files.values())).hexdigest()[:8]
    have[name] = {"cols": m.w, "rows": m.h, "width": round(m.units[0], 1), "height": round(m.units[1], 1), "cover": bool(seen), "mark": mark}
    with open(path, "w") as f:
        json.dump(dict(sorted(have.items())), f, indent=2)
        f.write("\n")

    if o.sheet:
        w, h = m.w // 2, m.h // 2
        page = Image.new("RGB", (w * 5, h))
        views = [Image.fromarray(colour.astype(np.uint8)), Image.fromarray((alb * 255).astype(np.uint8)), grey(height), grey(gloss), grey(warm)]
        for i, v in enumerate(views):
            page.paste(v.convert("RGB").resize((w, h), Image.LANCZOS), (i * w, 0))
        page.save(o.sheet, quality=88)


main()
