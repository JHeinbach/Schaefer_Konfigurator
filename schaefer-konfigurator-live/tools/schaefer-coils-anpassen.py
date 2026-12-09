# =====================================================================
# SCHÄFER Konfigurator Live – SCHÄFER-Coils aus dem Logo in 3D rekonstruieren
# ---------------------------------------------------------------------
# Jakob, 09.12.2026: Die Coils-Skulptur im Personalraum soll gekippt sein wie im Logo. Dieses Skript passt zwei gerollte
# Bänder (Zylinderschalen, parallele Achsen, Enden schräg angeschnitten) und die Blickrichtung so an, dass ihre Ansicht
# (Silber/Blau mit Verdeckung) dem Emblem in public/welt/bilder/schaefer-logo.png entspricht. Durchdringungen der Bänder
# werden bestraft (sie greifen ineinander wie im Logo). tools/ba26-raeume.py (coils_skulptur) liest das Ergebnis aus
# tools/vorlagen/schaefer-coils-3d.json und dreht die Skulptur so, dass sie aus der Startansicht der Seite wie das Logo aussieht.
# Inhalt
#   1. Logo lesen (Silber/Blau trennen)  2. Bänder und Ansicht  3. Abweichung (IoU je Farbe + Strafen)  4. Anpassen
# Aufruf (Python 3 mit numpy, scipy, Pillow; etwa 10 Minuten je Saat):
#   python3 tools/schaefer-coils-anpassen.py <saat> [generationen]   → coils-anpassung-<saat>.json/.png im aktuellen Ordner
#   Beste Saat (kleinste Abweichung f) als „p“ in tools/vorlagen/schaefer-coils-3d.json übernehmen.
# =====================================================================
import os, sys, json
import numpy as np
from scipy.optimize import differential_evolution, minimize
from PIL import Image
HIER = os.path.dirname(os.path.abspath(__file__))
_im = np.asarray(Image.open(os.path.join(HIER, '..', 'public', 'welt', 'bilder', 'schaefer-logo.png')).convert('RGBA')).astype(float) / 255
_e = _im[:, 784:983]                                   # Emblem (Bildpunkte, siehe vorlagen/schaefer-logo.json „band“)
_blau = _e[..., 2] - _e[..., 0]                          # Blau minus Rot: Silber ≈ 0,1…0,2, SCHÄFER-Blau ≥ 0,45
lab_full = np.zeros(_e.shape[:2], np.uint8)
lab_full[(_e[..., 3] > 0.5) & (_blau < 0.33)] = 1; lab_full[(_e[..., 3] > 0.5) & (_blau >= 0.33)] = 2
N = 100
lab = np.asarray(Image.fromarray(lab_full).resize((N, int(N * lab_full.shape[0] / lab_full.shape[1])), Image.NEAREST))
H, W = lab.shape
NA, NZ = 260, 40

def rot(ax, ay, az):
    cx, sx, cy, sy, cz, sz = np.cos(ax), np.sin(ax), np.cos(ay), np.sin(ay), np.cos(az), np.sin(az)
    Rx = np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]); Ry = np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]); Rz = np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
    return Rz @ Ry @ Rx

def band_pts(c, r, z0, z1, a0, a1, s0, s1, na=NA, nz=NZ):
    z = np.linspace(z0, z1, nz)[None, :]; zm = (z - (z0 + z1) / 2) / max(z1 - z0, 1e-6)
    t = np.linspace(0, 1, na)[:, None]
    A0 = a0 + s0 * zm; A1 = a1 + s1 * zm
    a = np.radians(A0 + (A1 - A0) * t)
    x = c[0] + r * np.cos(a); y = c[1] + r * np.sin(a); zz = np.broadcast_to(z, a.shape)
    return np.stack([x, y, zz], -1).reshape(-1, 3), np.degrees(a).reshape(-1)

def teile(p):
    ax, ay, az, sc, tx, ty, D, r2, w, dz, a0, sp0, s0, s1, b0, sp1, t0, t1 = p
    B1 = dict(c=(0, D / 2), r=1.0, z0=-w / 2, z1=w / 2, a0=a0, a1=a0 + sp0, s0=s0, s1=s1)
    B2 = dict(c=(0, -D / 2), r=r2, z0=-w / 2 + dz, z1=w / 2 + dz, a0=b0, a1=b0 + sp1, s0=t0, s1=t1)
    return rot(ax, ay, az), sc, tx, ty, B1, B2

def render(p, n=N, na=NA, nz=NZ):
    R, sc, tx, ty, B1, B2 = teile(p)
    h = int(n * H / W)
    img = np.zeros((h, n), np.uint8)
    P, L = [], []
    for k, B in ((1, B1), (2, B2)):
        q, _ = band_pts(B['c'], B['r'], B['z0'], B['z1'], B['a0'], B['a1'], B['s0'], B['s1'], na, nz)
        P.append(q @ R.T); L.append(np.full(len(q), k, np.uint8))
    P = np.concatenate(P); L = np.concatenate(L)
    f = n / W
    ix = np.round((P[:, 0] * sc + tx) * f * W / N).astype(int); iy = np.round((-P[:, 1] * sc + ty) * f * W / N).astype(int)
    ok = (ix >= 0) & (ix < n) & (iy >= 0) & (iy < h)
    o = np.argsort(P[ok, 2])            # fern (kleines z) zuerst, nah (großes z, zum Betrachter) zuletzt
    img[iy[ok][o], ix[ok][o]] = L[ok][o]
    return img, ok.mean()

def schnitt_strafe(p):
    # gleiche Stelle von beiden Bändern belegt (Durchdringung) → Strafe
    R, sc, tx, ty, B1, B2 = teile(p)
    q1, _ = band_pts(B1['c'], B1['r'], B1['z0'], B1['z1'], B1['a0'], B1['a1'], B1['s0'], B1['s1'], 120, 12)
    q2, _ = band_pts(B2['c'], B2['r'], B2['z0'], B2['z1'], B2['a0'], B2['a1'], B2['s0'], B2['s1'], 120, 12)
    # Punkte von Band 1, die auf dem Kreis von Band 2 liegen und innerhalb dessen Winkel-/z-Bereich
    d = np.linalg.norm(q1[:, :2] - np.array(B2['c']), axis=1) - B2['r']
    near = np.abs(d) < 0.03
    if not near.any(): return 0.0
    from scipy.spatial import cKDTree
    t = cKDTree(q2)
    dd, _ = t.query(q1[near])
    return float((dd < 0.05).sum()) / 50.0

def loss(p):
    img, ok = render(p)
    pen = (1 - ok) * 5
    s = 0
    for k in (1, 2):
        a, b = img == k, lab == k
        s += 1 - (a & b).sum() / max((a | b).sum(), 1)
    return s / 2 + pen + schnitt_strafe(p)

grenzen = [(-np.pi, np.pi), (-np.pi, np.pi), (-np.pi, np.pi), (15, 60), (20, 80), (20, 80), (0.4, 1.8), (0.8, 1.25), (0.5, 2.5), (-0.5, 0.5),
           (-360, 360), (150, 340), (-60, 60), (-60, 60), (-360, 360), (150, 340), (-60, 60), (-60, 60)]
if __name__ == '__main__':
    seed = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    r = differential_evolution(loss, grenzen, seed=seed, popsize=20, maxiter=int(sys.argv[2]) if len(sys.argv) > 2 else 400, tol=1e-7, mutation=(0.5, 1.0), recombination=0.8, polish=False, workers=1, updating='immediate')
    print('DE', r.fun)
    r2 = minimize(loss, r.x, method='Nelder-Mead', options=dict(maxiter=4000, xatol=1e-4, fatol=1e-6))
    print('NM', r2.fun)
    # Vergleichsbild (links Logo, rechts Anpassung) und Parameter; die beste von mehreren Saaten nach vorlagen/schaefer-coils-3d.json
    json.dump(dict(p=list(map(float, r2.x)), f=float(r2.fun)), open(f'coils-anpassung-{seed}.json', 'w'))
    img, _ = render(r2.x, 400, 600, 120)
    c = np.array([[255,255,255],[150,150,150],[0,100,220]], np.uint8)
    big = np.asarray(Image.fromarray(lab).resize((400, img.shape[0]), Image.NEAREST))
    Image.fromarray(np.concatenate([c[big], c[img]], 1)).save(f'coils-anpassung-{seed}.png')
