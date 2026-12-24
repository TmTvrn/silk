"""Cut the three painted sheets into repeating material maps.

    python3 make-maps.py [size]

Reads sheets/color, height and roughness (any size, 4 by 3 squares, 4:3). Writes, for each square:
  maps/<name>-c.jpg  base color
  maps/<name>-n.jpg  normal, +Y up
  maps/<name>-m.jpg  red: cavity shade, green: roughness, blue: metalness
and all of them again at 256 px in small/, which is what the game loads
"""
import glob, os, sys
import numpy as np
from PIL import Image

os.chdir(os.path.dirname(os.path.abspath(__file__)))
SIZE = int(sys.argv[1]) if len(sys.argv) > 1 else 1024
#          even out light, relief, roughness (middle, spread), metal, color gain
SPEC = {
    'legs':     (.6, 1.8, .50, 1.0, 0, 1.0),
    'knees':    (.5, .7, .52, .5, 0, 1.0),
    'hood':     (.9, 1.1, .68, .5, 0, .9),
    'thimble':  (1., .75, .46, 1.0, .85, .80),
    'metal':    (1., .8, .40, 1.0, .95, .95),
    'silk':     (.6, .8, .82, .4, 0, .95),
    'matted':   (.8, 2.4, .92, .3, 0, .8),
    'horn':     (0., 1.0, .33, .7, 0, 1.0),
    'bone':     (.4, 1.6, .46, .7, 0, .95),
    'pins':     (1., .9, .34, .9, .95, 1.0),
    'peg':      (.7, 2.2, .72, .5, 0, 1.0),
    'eye':      (.8, 0., .08, .3, 0, .95),
}
FLIP = {'legs', 'metal', 'pins'}   # bright hairlines here are scratches, so they go in, not out


def sheet(name):
    return np.asarray(Image.open(glob.glob(f'sheets/{name}.*')[0]).convert('RGB'), np.float32) / 255


def mean(t):
    """In 64 bits: millions of 32-bit pixels drift, each channel its own way."""
    return t.mean((0, 1), dtype=np.float64).astype(np.float32)


def resize(t, s):
    ch = [np.asarray(Image.fromarray(c).resize((s, s), Image.LANCZOS)) for c in np.atleast_3d(t).transpose(2, 0, 1)]
    return np.stack(ch, -1)


def wide(t, r):
    """Heavy blur, done small."""
    z = resize(t, 96)
    k = np.exp(-.5 * (np.arange(-int(2.5 * r), int(2.5 * r) + 1) / r) ** 2)
    k /= k.sum()
    p = len(k) // 2
    z = np.pad(z, ((p, p), (p, p), (0, 0)), 'symmetric')
    for ax in (0, 1):
        z = np.apply_along_axis(np.convolve, ax, z, k, 'valid')
    return resize(z.astype(np.float32), t.shape[0])


def join(t, ax, b):
    """Fold the last b rows over the first b so the square repeats."""
    if ax:
        t = t.transpose(1, 0, 2)
    n = len(t) - b
    w = np.linspace(0, 1, b, dtype=np.float32)[:, None, None]
    w = w * w * (3 - 2 * w)
    o, m = t[:n].copy(), mean(t[:n])
    o[:b] = m + ((t[n:] - m) * (1 - w) + (t[:b] - m) * w) / np.sqrt(w * w + (1 - w) ** 2)
    return o.transpose(1, 0, 2) if ax else o


def repeat(t):
    n = t.shape[0]
    t = join(join(t, 0, round(n * .10)), 1, round(n * .10))
    return resize(t, SIZE)


def soft(t, r):
    """Small wrapped blur."""
    f = np.fft.fftfreq(t.shape[0])
    g = np.exp(-2 * (np.pi * r) ** 2 * (f[:, None] ** 2 + f[None] ** 2))
    return np.fft.ifft2(np.fft.fft2(t) * g).real


def save(name, a):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8'))
    im.save(f'maps/{name}.jpg', quality=85, subsampling=0)
    im.resize((256, 256), Image.LANCZOS).save(f'small/{name}.jpg', quality=88, subsampling=0)     # for the game


C, H, R = sheet('color'), sheet('height'), sheet('roughness')
os.makedirs('maps', exist_ok=True)
os.makedirs('small', exist_ok=True)
out = {}
for i, (name, (even, relief, rm, rs, metal, gain)) in enumerate(SPEC.items()):
    r, c = divmod(i, 4)

    def cut(a):
        k = a.shape[1] / 2000
        s, y, x = round(484 * k), round((r * 500 + 8) * k), round((c * 500 + 8) * k)
        return a[y:y + s, x:x + s]
    col, hei, rou = cut(C), cut(H).mean(2, keepdims=True), cut(R).mean(2, keepdims=True)
    lo = wide(col, 15)
    col = col * (1 + even * (mean(lo) / np.maximum(lo, .016) - 1))
    hei = hei - wide(hei, 12)
    rou = rou - wide(rou, 15) * .8
    if name in FLIP:
        fine = hei - resize(resize(hei, 80), hei.shape[0])
        hei = hei - 2 * np.maximum(fine, 0)
    col, hei, rou = repeat(col), repeat(hei)[..., 0], repeat(rou)[..., 0]
    out[name] = [np.clip(np.float32(col * gain), 0, 1), hei, np.clip(rm + (rou - rou.mean(dtype=np.float64)) * rs, .04, 1), np.full_like(hei, metal), relief]

# rubbed knees: dark brown bare wood between the painted patches, from the dry wood square
k, p = out['knees'][0], out['peg'][0]
bare = np.clip((k[..., :1] - k[..., 2:]) * 4.5, 0, 1)
out['knees'][0] = k * bare + (p * np.array([.60, .47, .37], np.float32)) * (1 - bare)
# rust and tarnish are not bare metal
q = out['pins'][0]
out['pins'][3] = out['pins'][3] * (1 - np.clip((q[..., 0] - q[..., 2]) * 3.2 - .15, 0, .85))

for name, (col, hei, rou, met, relief) in out.items():
    h = soft(hei, SIZE / 1400) * relief * SIZE / 80
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)), (np.roll(h, -1, 0) - np.roll(h, 1, 0))
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    cav = np.clip(1 + (hei - soft(hei, SIZE / 40)) * 2.2 * min(relief, 1.6), .25, 1)
    save(name + '-c', col)
    save(name + '-n', n * .5 + .5)
    save(name + '-m', np.stack([cav, rou, met], -1))
    print(f'{name:8} color {col.mean():.2f}  rough {rou.mean(dtype=np.float64):.2f}  slope {np.hypot(dx, dy).mean():.2f}  cavity {cav.mean():.2f}')
# how many strands the silk square holds, for wrapping one strand round one tube
f = np.abs(np.fft.rfft(out['silk'][1].mean(1)))
print('silk strands:', int(f[20:80].argmax()) + 20)
