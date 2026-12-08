# =====================================================================
# SCHÄFER Konfigurator Live – SCHÄFER-Logo als Vektor für die Räume des Kleiderspinds KL26
# ---------------------------------------------------------------------
# Zeichnet das SCHÄFER-Logo (public/welt/bilder/schaefer-logo.png: Schriftzug „SCHÄFER“ und Band-Emblem) mit potrace nach
# und legt zwei Umrisse ab, die tools/ba26-raeume.py in Blender als 3D-Logo extrudiert (Schriftzug und Band getrennt,
# damit jedes seinen eigenen Werkstoff bekommt). Das Band trägt vorn das Originalbild – sein Farbverlauf bleibt.
# Ergebnis (im Repository, einmalig erzeugt; nur neu nötig, wenn sich das Logo ändert):
#   tools/vorlagen/schaefer-logo-wort.svg   Schriftzug (Umriss mit Innenformen)
#   tools/vorlagen/schaefer-logo-band.svg   Band-Emblem (Umriss)
#   tools/vorlagen/schaefer-logo.json       Bildgröße und Lage beider Teile im Bild (Pixel) – für die Bildkoordinaten
# Inhalt
#   1. Aufruf  2. Masken  3. Nachzeichnen
# Aufruf: python3 tools/schaefer-logo-vektor.py   (braucht Pillow und potrace, z. B. brew install potrace)
# =====================================================================
import json, os, subprocess, tempfile
import numpy as np
from PIL import Image

# ---------- 1. Aufruf ----------
WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUELLE = os.path.join(WURZEL, 'public', 'welt', 'bilder', 'schaefer-logo.png')
ZIEL = os.path.join(WURZEL, 'tools', 'vorlagen')
FEIN = 4            # vor dem Nachzeichnen vergrößern: glattere Kurven
TRENN_X = 760       # Spalte zwischen Schriftzug und Band (Lücke im Bild 743–784)

# ---------- 2. Masken ----------
bild = Image.open(QUELLE).convert('RGBA')
gross = bild.resize((bild.width * FEIN, bild.height * FEIN), Image.LANCZOS)
alpha = np.array(gross)[..., 3]
os.makedirs(ZIEL, exist_ok=True)
lage = {'bild': [bild.width, bild.height]}

# ---------- 3. Nachzeichnen ----------
with tempfile.TemporaryDirectory() as tmp:
    for teil, spalten in (('wort', slice(0, TRENN_X * FEIN)), ('band', slice(TRENN_X * FEIN, None))):
        maske = np.zeros_like(alpha, dtype=bool); maske[:, spalten] = alpha[:, spalten] > 128
        ys, xs = np.nonzero(maske)
        lage[teil] = [float(xs.min()) / FEIN, float(ys.min()) / FEIN, float(xs.max() + 1) / FEIN, float(ys.max() + 1) / FEIN]   # x0, y0, x1, y1 in Bildpixeln
        pbm = os.path.join(tmp, teil + '.pbm')
        Image.fromarray(np.where(maske, 0, 255).astype(np.uint8)).convert('1').save(pbm)
        svg = os.path.join(ZIEL, f'schaefer-logo-{teil}.svg')
        subprocess.run(['potrace', '-s', '--turdsize', '20', '--alphamax', '1.0', '--opttolerance', '0.2', '-o', svg, pbm], check=True)
        print('nachgezeichnet:', svg)
with open(os.path.join(ZIEL, 'schaefer-logo.json'), 'w') as f: f.write(json.dumps(lage, indent=1) + '\n')
print('Lage:', lage)
