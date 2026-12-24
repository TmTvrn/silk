"""What slime looks like, out of its picture: python3 make-slime.py FOLDER, where slime.jpg is.
One sheet: on the left its colour by which way it faces, taken from the round end of the drop;
on the right the specks, bubbles and threads in it, as so much lighter or darker than the middle grey."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SIDE = 256
picture = Image.open(Path(sys.argv[1]) / 'slime.jpg').convert('RGB')
K = picture.width / 1500  # everything below was measured on it at 1500 across

# The ball, a little inside its edge, for the grey behind it is not slime.
x, y, r = 1194, 688, 78
ball = picture.crop([round(v * K) for v in (x - r, y - r, x + r, y + r)]).filter(ImageFilter.GaussianBlur(r * K / 26)).resize((SIDE, SIDE), Image.LANCZOS)

fx, fy, w = 205, 335, 190
flesh = picture.crop([round(v * K) for v in (fx, fy, fx + w, fy + w)])
fine = np.asarray(flesh, float) - np.asarray(flesh.filter(ImageFilter.GaussianBlur(K * 7)), float)
fine = Image.fromarray(np.clip(128 + fine * 1.6, 0, 255).astype('uint8')).resize((SIDE, SIDE), Image.LANCZOS)

sheet = Image.new('RGB', (SIDE * 2, SIDE))
sheet.paste(ball, (0, 0))
sheet.paste(fine, (SIDE, 0))
sheet.save(Path(__file__).parent / 'textures/art/slime.webp', quality=88, method=6)
