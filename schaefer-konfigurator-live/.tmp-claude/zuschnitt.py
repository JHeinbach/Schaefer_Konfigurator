import sys, glob, os
from PIL import Image
import numpy as np
quelle, ziel = sys.argv[1], sys.argv[2]
os.makedirs(ziel, exist_ok=True)
for f in sorted(glob.glob(os.path.join(quelle, '*.jpg'))):
    name = os.path.splitext(os.path.basename(f))[0]
    im = Image.open(f).convert('RGB'); a = np.asarray(im).astype(int)
    weiss = (a.min(axis=2) >= 243)
    zeilen = (~weiss).mean(axis=1) > 0.35; spalten = (~weiss).mean(axis=0) > 0.35
    if zeilen.sum() < 50 or spalten.sum() < 50:
        # Zeichnung auf Weiß: Motiv mit Rand auf hellgrauen Grund
        ys, xs = np.where(~weiss); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        cx, cy, s = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0) * 1.7
        box = (int(cx - s / 2), int(cy - s / 2), int(cx + s / 2), int(cy + s / 2))
        bild = im.crop(box); g = np.asarray(bild).astype(float)
        grund = np.array([241, 242, 243.]); g = g / 255 * grund   # Weiß wird Hellgrau, Linien bleiben dunkel
        bild = Image.fromarray(g.clip(0, 255).astype('uint8'))
    else:
        y = np.where(zeilen)[0]; x = np.where(spalten)[0]
        y0, y1, x0, x1 = y.min() + 2, y.max() - 2, x.min() + 2, x.max() - 2
        w, h = x1 - x0, y1 - y0; s = min(w, h)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        box = (int(cx - s / 2), int(cy - s / 2), int(cx - s / 2) + s, int(cy - s / 2) + s)
        bild = im.crop(box)
    bild = bild.resize((400, 400), Image.LANCZOS)
    bild.save(os.path.join(ziel, name + '.webp'), 'WEBP', quality=84, method=6)
    print(name, box)
