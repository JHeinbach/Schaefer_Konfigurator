# =====================================================================
# SCHÄFER Konfigurator Live – Räume für den Kleiderspind KL26
# ---------------------------------------------------------------------
# Vier gestaltete Räume im echten Maßstab, passend zu den Umgebungen der Seite (szenen.js). Nicht fotorealistisch, sondern
# wie ein ruhiges Interior-Rendering: wenige, abgestimmte Farben je Raum, weiche Oberflächen, Designerstücke statt Fundstücke
# (Jakob, 03.12.2026: „eher ästhetisch, eingerichtet mit vielen Designs … schön mit Designerstücken“, ohne Vergleichsperson).
#   umkleide    Spa-Umkleide: Terrazzo, schmale Wandfliesen Salbei, Eichenbank, Garderobenleiste mit Jacken, Kugelleuchte,
#               Korb mit Handtüchern, Bogenspiegel über Wandkonsole, Bogenhanf und Paradiesvogelpflanze
#   werkstatt   Werkhalle wie ein Atelier: polierter Estrich, Wand unten Petrol und oben weiß gestrichener Ziegel, Stütze in Ocker,
#               Regal mit Stapelboxen, Werkbank mit Birken-Lochwand und Werkzeug, Emaille-Pendelleuchten, runder Rollwagen, Hocker
#   buero       Personalraum: Fischgrät-Eiche, Akustikpaneel, Tulpentisch mit Schalenstühlen, Papierleuchte, Sideboard mit
#               Rillenfronten, Kunstdruck, Pilzleuchte, Bouclé-Sessel mit Bogenleuchte
#   beton       Galerie: weicher Sichtbeton, Mikrozement, Stahlfenster mit Bank, Pampas in Bodenvase, Bouclé-Sessel,
#               Travertin-Beistelltisch, schwebendes Eichenbord mit Keramik
# Alles ist echte Geometrie aus diesem Skript, die Texturen rechnet es selbst (numpy, kachelbar) – keine fremden Modelle.
# Die Designerstücke sind freie Formen in der Art bekannter Klassiker, keine Nachbauten bestimmter Produkte.
# Die gestaltete Ecke steht bis gut 1 m neben dem Spind: so viel zeigt der Bildausschnitt der Seite; weiter außen geht es
# ruhiger weiter, damit auch beim Herauszoomen ein ganzer Raum entsteht.
#
# Aufbau jeder Datei (glTF: Y oben, Vorderseite +Z, Meter; Ursprung = Boden unter der Mitte der Spindrückseite):
#   raum-<name>          Wurzel; extras: wandZ (Vorderfläche der Rückwand, −0,30 m), hoehe, spindTiefe
#     ├─ feststehend      Boden und Rückwand (16 m breit), Sockelleiste – bleiben stehen
#     ├─ links            Ausstattung links vom Spind; Ursprung = rechte Kante der Gruppe
#     └─ rechts           Ausstattung rechts vom Spind; Ursprung = linke Kante der Gruppe
#   Gruppen „links“/„rechts“ tragen extras { anker, abstand }: x = ∓(Spindbreite / 2 + abstand). Gespeichert sind sie für
#   900 mm Spindbreite (3 × 300); abstand je Raum und Seite (wurzel()). Vor dem Spind bleibt der Boden frei (Türen öffnen
#   100° und ragen dabei bis 5 cm über die Spindseite): Wandmöbel bleiben flacher als der Spind, Stücke im Raum halten Abstand.
# Inhalt
#   1. Aufruf  2. Koordinaten, Geometrie-Bausteine  3. Texturen (numpy)  4. Werkstoffe  5. Designerstücke  6. Räume  7. Schreiben
# Aufruf: Blender -b --python tools/ba26-raeume.py -- <zielordner> [umkleide,werkstatt,buero,beton]
#         (Jacken der Garderobe aus <zielordner>/inhalt-roh.glb: node tools/ba26-zubehoer.mjs entpacken <zielordner>)
# =====================================================================
import bpy, bmesh, math, sys, os, random
import numpy as np
from mathutils import Vector, Matrix

# ---------- 1. Aufruf ----------
ARGS = sys.argv[sys.argv.index('--') + 1:]
ZIEL = os.path.abspath(ARGS[0])
RAEUME = ARGS[1].split(',') if len(ARGS) > 1 else ['umkleide', 'werkstatt', 'buero', 'beton']
TMP = os.path.join(ZIEL, '_texturen'); os.makedirs(TMP, exist_ok=True)
WAND_Z = -0.30            # Vorderfläche der Rückwand: Spind (Rückseite −0,252) steht 48 mm davor
SPIND_HALB = 0.45         # gespeichert für 900 mm Spindbreite
BREITE = 16.0             # Boden und Rückwand

# ---------- 2. Koordinaten und Geometrie-Bausteine ----------
# Gebaut wird in glTF-Koordinaten; vor dem Speichern ins Blender-System gedreht: (x, y, z) → (x, −z, y)
CONV = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))

class Teil:
    """Ein Netz im Aufbau (glTF-Koordinaten) mit Werkstoffliste; Flächen tragen den Werkstoffindex"""
    def __init__(self, name):
        self.name, self.bm, self.mats = name, bmesh.new(), []
        self.uv = self.bm.loops.layers.uv.verify()
    def mat(self, m):
        if m not in self.mats: self.mats.append(m)
        return self.mats.index(m)
    def neu(self, fn):
        vor = set(self.bm.faces); fn(); return [f for f in self.bm.faces if f not in vor]
    def setzen(self, faces, m, skala=None, uv=True, ursprung=(0, 0, 0)):
        i = self.mat(m)
        if skala is None: skala = (tuple(m['skala']) if hasattr(m['skala'], '__len__') else float(m['skala'])) if 'skala' in m else 1.0
        for f in faces:
            f.material_index = i
            if uv: uv_box(f, self.uv, skala, ursprung)
        return faces

def uv_box(f, lay, s, o=(0, 0, 0)):
    f.normal_update(); n = f.normal
    ax = max(range(3), key=lambda k: abs(n[k]))
    for l in f.loops:
        p = l.vert.co - Vector(o)
        if ax == 1: u, v = p.x, -p.z * (1 if n.y > 0 else -1)
        elif ax == 0: u, v = (-p.z if n.x > 0 else p.z), p.y
        else: u, v = (p.x if n.z > 0 else -p.x), p.y
        if isinstance(s, tuple): l[lay].uv = (u / s[0], v / s[1])
        else: l[lay].uv = (u / s, v / s)

def kasten(t, x0, x1, y0, y1, z0, z1, m, r=0.0, seg=2, skala=None, ursprung=(0, 0, 0)):
    """Quader, Kanten auf Wunsch gerundet (r)"""
    def bau():
        g = bmesh.ops.create_cube(t.bm, size=1.0)
        vs = g['verts']
        for v in vs: v.co = Vector((x0 + (v.co.x + .5) * (x1 - x0), y0 + (v.co.y + .5) * (y1 - y0), z0 + (v.co.z + .5) * (z1 - z0)))
        if r > 0:
            es = list({e for v in vs for e in v.link_edges})
            bmesh.ops.bevel(t.bm, geom=es + vs, offset=min(r, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2), segments=seg,
                            profile=0.5, affect='EDGES', clamp_overlap=True)
    return t.setzen(t.neu(bau), m, skala, True, ursprung)

def drehkoerper(t, cx, cz, profil, m, n=32, y0=0.0, skala=None, deckel=True, glatt=True):
    """Drehteil um die senkrechte Achse bei (cx, cz); profil = [(radius, höhe)] von unten nach oben"""
    def bau():
        ringe = []
        for r, y in profil:
            ringe.append([t.bm.verts.new((cx + r * math.cos(2 * math.pi * k / n), y0 + y, cz + r * math.sin(2 * math.pi * k / n))) for k in range(n)])
        for a, b in zip(ringe, ringe[1:]):
            for k in range(n):
                t.bm.faces.new((a[k], b[k], b[(k + 1) % n], a[(k + 1) % n]))
        if deckel:
            if profil[0][0] > 1e-5: t.bm.faces.new(ringe[0])
            if profil[-1][0] > 1e-5: t.bm.faces.new(ringe[-1][::-1])
    fs = t.neu(bau)
    bmesh.ops.remove_doubles(t.bm, verts=list({v for f in fs for v in f.verts}), dist=1e-6)
    fs = [f for f in fs if f.is_valid]
    for f in fs: f.smooth = glatt
    return t.setzen(fs, m, skala)

def stab(t, a, b, r, m, n=12, skala=None):
    """Rundstab von a nach b"""
    a, b = Vector(a), Vector(b); d = b - a
    fs = drehkoerper(t, 0, 0, [(r, 0), (r, d.length)], m, n, skala=skala)
    q = Vector((0, 1, 0)).rotation_difference(d.normalized())
    M = Matrix.Translation(a) @ q.to_matrix().to_4x4()
    bmesh.ops.transform(t.bm, matrix=M, verts=list({v for f in fs for v in f.verts}))
    for f in fs: f.smooth = True
    return fs

def strang(t, profil, x0, x1, m, skala=None, geschlossen=True, glatt=False):
    """Profil [(z, y)] entlang x von x0 bis x1 gezogen (Sockelleisten, Trapezblech, Kabelrinne)"""
    def bau():
        a = [t.bm.verts.new((x0, y, z)) for z, y in profil]
        b = [t.bm.verts.new((x1, y, z)) for z, y in profil]
        n = len(profil)
        for k in range(n if geschlossen else n - 1):
            t.bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
        if geschlossen and n > 2: t.bm.faces.new(a[::-1]); t.bm.faces.new(b)
    fs = t.neu(bau)
    bmesh.ops.recalc_face_normals(t.bm, faces=fs)
    for f in fs: f.smooth = glatt
    return t.setzen(fs, m, skala)

def flaeche(t, pts, m, skala=None, ursprung=(0, 0, 0)):
    return t.setzen(t.neu(lambda: t.bm.faces.new([t.bm.verts.new(p) for p in pts])), m, skala, True, ursprung)

def schrift(t, text, x, y, z, groesse, m, dicke=0.0015, ausrichtung='CENTER'):
    """Beschriftung als echte Geometrie (Blender-Schrift), stehend auf der Wand, Vorderseite +z"""
    cu = bpy.data.curves.new('schrift', 'FONT'); cu.body = text; cu.size = groesse; cu.extrude = dicke / 2; cu.align_x = ausrichtung
    cu.align_y = 'CENTER'; cu.resolution_u = 4
    ob = bpy.data.objects.new('schrift', cu); bpy.context.scene.collection.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob); bpy.data.curves.remove(cu)
    def bau():
        tmp = bmesh.new(); tmp.from_mesh(me)
        # Blender-Schrift liegt in x/y mit Dicke in z – genau die glTF-Lage einer Wandschrift
        bmesh.ops.translate(tmp, verts=tmp.verts, vec=(x, y, z + dicke / 2))
        tmp.to_mesh(me); tmp.free(); t.bm.from_mesh(me)
    fs = t.neu(bau); bpy.data.meshes.remove(me)
    return t.setzen(fs, m, 1.0, False)

def objekt(t, eltern, glatt_winkel=40):
    bmesh.ops.transform(t.bm, matrix=CONV, verts=t.bm.verts)
    me = bpy.data.meshes.new(t.name); t.bm.to_mesh(me); t.bm.free()
    for m in t.mats: me.materials.append(m)
    if any(p.use_smooth for p in me.polygons): me.set_sharp_from_angle(angle=math.radians(glatt_winkel))
    o = bpy.data.objects.new(t.name, me); bpy.context.scene.collection.objects.link(o); o.parent = eltern
    return o

def gruppe(name, eltern=None, x=0.0, **extras):
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e)
    e.parent = eltern; e.location = (x, 0, 0)
    for k, v in extras.items(): e[k] = v
    return e


def bei(t, x, z, fn, dreh=0.0, y=0.0, kipp=0.0):
    """Teilstück am Ursprung bauen (fn), dann um die Hochachse drehen (Grad, + = Vorderseite nach rechts), kippen und versetzen"""
    fs = t.neu(fn)
    vs = list({v for f in fs for v in f.verts})
    M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(dreh), 4, 'Y') @ Matrix.Rotation(math.radians(kipp), 4, 'X')
    bmesh.ops.transform(t.bm, matrix=M, verts=vs)
    return fs

def kreis(r, n=16):
    return [(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)]

def abgerundet(w, h, r, n=5, ab=0.0):
    """Rechteck w × h mit Eckradius r als Profil (a, b); ab verschiebt es längs a"""
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4); pts = []
    for cx, cy, a0 in ((h / 2 - r, w / 2 - r, 0), (-h / 2 + r, w / 2 - r, 90), (-h / 2 + r, -w / 2 + r, 180), (h / 2 - r, -w / 2 + r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n); pts.append((cx + r * math.cos(a) + ab, cy + r * math.sin(a)))
    return pts

def spline(pts, n):
    """Catmull-Rom durch die Punkte, n Stützstellen (gleichmäßig je Abschnitt)"""
    P = [Vector(p) for p in pts]; P = [P[0] + (P[0] - P[1])] + P + [P[-1] + (P[-1] - P[-2])]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n):
            s = k / n
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (-p0 + 3 * p1 - 3 * p2 + p3) * s ** 3))
    out.append(P[-2]); return out

def zug(t, pfad, profil, m, skal=None, kappen=True, glatt=True, geschlossen=False):
    """Profil [(a, b)] entlang eines Pfads gezogen (Rohre, Bögen, Polster); profil darf eine Funktion i → Profil sein.
    a liegt in der Normalen (bei waagerechtem Pfad: oben), b quer dazu; skal = Maßstab je Pfadpunkt"""
    pfad = [Vector(p) for p in pfad]; n = len(pfad)
    tang = []
    for i in range(n):
        if geschlossen: a, b = pfad[i - 1], pfad[(i + 1) % n]
        else: a, b = pfad[max(i - 1, 0)], pfad[min(i + 1, n - 1)]
        tang.append((b - a).normalized())
    up = Vector((0, 1, 0)) if abs(tang[0].y) < 0.9 else Vector((1, 0, 0))
    N = (up - tang[0] * up.dot(tang[0])).normalized(); rahmen = []
    for i in range(n):
        N = (N - tang[i] * N.dot(tang[i])).normalized()
        rahmen.append((N.copy(), tang[i].cross(N)))
    def bau():
        ringe = []
        for i, p in enumerate(pfad):
            N, B = rahmen[i]; s = skal[i] if skal else 1.0
            pr = profil(i) if callable(profil) else profil
            ringe.append([t.bm.verts.new(p + (N * a + B * b) * s) for a, b in pr])
        k = len(ringe[0])
        paare = list(zip(ringe, ringe[1:])) + ([(ringe[-1], ringe[0])] if geschlossen else [])
        for r1, r2 in paare:
            for j in range(k): t.bm.faces.new((r1[j], r1[(j + 1) % k], r2[(j + 1) % k], r2[j]))
        if kappen and not geschlossen: t.bm.faces.new(ringe[0][::-1]); t.bm.faces.new(ringe[-1])
    fs = t.neu(bau)
    bmesh.ops.recalc_face_normals(t.bm, faces=fs)
    for f in fs: f.smooth = glatt
    return t.setzen(fs, m)

def rohr(t, pfad, r, m, n=12, kappen=True, geschlossen=False):
    return zug(t, pfad, kreis(r, n), m, kappen=kappen, geschlossen=geschlossen)

def bogen(cx, cy, r, a0, a1, n=24, ebene='xy', z=0.0):
    """Punkte auf einem Kreisbogen (Grad); ebene xy (senkrecht, z fest) oder xz (waagerecht, y = z-Argument)"""
    out = []
    for k in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * k / n)
        out.append((cx + r * math.cos(a), cy + r * math.sin(a), z) if ebene == 'xy' else (cx + r * math.cos(a), z, cy - r * math.sin(a)))
    return out

def flaechenstueck(t, fn, nu, nv, m, dicke=0.0, glatt=True):
    """Fläche aus fn(u, v) → (x, y, z), u, v in 0..1; mit dicke als Schale (Stuhlschale): zwei Lagen und Rand,
    die Lage fn zeigt nach du × dv, die zweite liegt dicke dahinter – so stimmen die Normalen ohne Nachrechnen"""
    P = [[Vector(fn(i / nu, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]
    def normale(i, j):
        du = P[j][min(i + 1, nu)] - P[j][max(i - 1, 0)]; dv = P[min(j + 1, nv)][i] - P[max(j - 1, 0)][i]
        n = du.cross(dv); return n.normalized() if n.length > 1e-9 else Vector((0, 1, 0))
    def bau():
        a = [[t.bm.verts.new(P[j][i]) for i in range(nu + 1)] for j in range(nv + 1)]
        for j in range(nv):
            for i in range(nu): t.bm.faces.new((a[j][i], a[j][i + 1], a[j + 1][i + 1], a[j + 1][i]))
        if not dicke: return
        b = [[t.bm.verts.new(P[j][i] - normale(i, j) * dicke) for i in range(nu + 1)] for j in range(nv + 1)]
        for j in range(nv):
            for i in range(nu): t.bm.faces.new((b[j][i], b[j + 1][i], b[j + 1][i + 1], b[j][i + 1]))
        rand = [(0, j) for j in range(nv + 1)] + [(i, nv) for i in range(1, nu + 1)] + [(nu, j) for j in range(nv - 1, -1, -1)] + [(i, 0) for i in range(nu - 1, 0, -1)]
        for k in range(len(rand)):
            (i1, j1), (i2, j2) = rand[k], rand[(k + 1) % len(rand)]
            t.bm.faces.new((a[j1][i1], b[j1][i1], b[j2][i2], a[j2][i2]))
    fs = t.neu(bau)
    for f in fs: f.smooth = glatt
    return t.setzen(fs, m)

def kugel(t, cx, cy, cz, r, m, n=32, sy=1.0):
    prof = [(r * math.sin(math.pi * k / 16), cy - r * sy * math.cos(math.pi * k / 16)) for k in range(17)]
    prof[0] = (0, prof[0][1]); prof[-1] = (0, prof[-1][1])
    return drehkoerper(t, cx, cz, prof, m, n)

def glatt01(a, b, x):
    s = min(1.0, max(0.0, (x - a) / (b - a))); return s * s * (3 - 2 * s)

def jacke(eltern, S, art, x, y, z, dreh=0.0):
    """Arbeitsjacke der Beispielbestückung (wie im Spind) auf dem Bügel; Nullpunkt = Nacken, Bügelhaken HAKEN_HOCH darüber.
    Quelle: <zielordner>/inhalt-roh.glb (node tools/ba26-zubehoer.mjs entpacken <zielordner>)."""
    datei = os.path.join(ZIEL, 'inhalt-roh.glb')
    if not os.path.exists(datei): raise SystemExit(f'Beispielbestückung fehlt: erst node tools/ba26-zubehoer.mjs entpacken {ZIEL}')
    vor = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=datei)
    neu = [o for o in bpy.data.objects if o not in vor]
    behalten = {'jacke-' + art, 'buegel', 'haken'}
    wurzeln = [o for o in neu if o.parent is None and o.name.split('.')[0] in behalten]
    teile = {o for w in wurzeln for o in [w, *w.children_recursive]}
    for o in [o for o in neu if o not in teile]: bpy.data.objects.remove(o)
    halter = bpy.data.objects.new('jacke-' + art, None); bpy.context.scene.collection.objects.link(halter)
    for w in wurzeln:
        w.parent = halter; w.location = (0, 0, 0)
        if not w.name.startswith('jacke'):   # Bügel schwarz, Haken Stahl wie im Spind
            for o in [w, *w.children_recursive]:
                if o.type == 'MESH': o.data.materials.clear(); o.data.materials.append(S['edelstahl'] if w.name.startswith('haken') else S['schwarz'])
    halter.parent = eltern; halter.location = (x, -z, y); halter.rotation_euler = (0, 0, math.radians(dreh))
    return halter


# ---------- 3. Texturen ----------
def glaetten(a, sigma):
    """Periodischer Gaußfilter über FFT – Ergebnis bleibt kachelbar"""
    if sigma <= 0: return a
    ky = np.fft.fftfreq(a.shape[0])[:, None]; kx = np.fft.fftfreq(a.shape[1])[None, :]
    return np.real(np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (math.pi ** 2) * (kx * kx + ky * ky) * sigma * sigma)))
def norm01(a): a = a - a.min(); return a / (a.max() or 1)
def rauschen(h, w, sigma, seed):
    return norm01(glaetten(np.random.default_rng(seed).standard_normal((h, w)), sigma))
def fbm(h, w, seed, stufen=((96, .45), (32, .25), (10, .17), (3, .09), (1, .04))):
    return norm01(sum(g * rauschen(h, w, s, seed + i) for i, (s, g) in enumerate(stufen)))
def normalen(hoehe_px):
    """Höhenfeld in Pixeleinheiten → Normalenkarte (OpenGL, +Y = +v)"""
    dx = (np.roll(hoehe_px, -1, 1) - np.roll(hoehe_px, 1, 1)) / 2
    dy = (np.roll(hoehe_px, -1, 0) - np.roll(hoehe_px, 1, 0)) / 2
    n = np.dstack((-dx, -dy, np.ones_like(dx))); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5
def bild(name, arr, farbe=True):
    """numpy (h, w, 3) oder (h, w) in 0..1, Zeile 0 = unten → PNG, im Werkstoff eingebunden"""
    if arr.ndim == 2: arr = np.dstack((arr, arr, arr))
    h, w, _ = arr.shape
    img = bpy.data.images.new(name, w, h, alpha=False)
    px = np.ones((h, w, 4), dtype=np.float32); px[..., :3] = np.clip(arr, 0, 1)
    img.pixels.foreach_set(px.ravel())
    pfad = os.path.join(TMP, name + '.png'); img.filepath_raw = pfad; img.file_format = 'PNG'; img.save()
    img.colorspace_settings.name = 'sRGB' if farbe else 'Non-Color'
    return img
def srgb(c): return np.array(c, dtype=np.float32)

def tex_fliesen(name, n, nx, ny, fuge_mm, groesse_m, basis, fuge, streuung, seed, rau=(0.12, 0.85), tiefe_mm=1.6, kante_mm=1.2, sprenkel=0.0):
    """Fliesenraster: Farbe (sRGB), Rauheit, Normalen; Fugen vertieft, Kanten leicht gerundet, jede Fliese minimal anders"""
    mm = groesse_m * 1000 / n
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    tw, th = n / nx, n / ny
    lx, ly = x % tw, y % th
    d = np.minimum(np.minimum(lx, tw - lx), np.minimum(ly, th - ly)) * mm         # Abstand zur Fliesenkante in mm
    fuge_m = d < fuge_mm / 2
    hoch = np.sin(np.clip((d - fuge_mm / 2) / kante_mm, 0, 1) * math.pi / 2)
    rng = np.random.default_rng(seed)
    ix, iy = (x // tw).astype(int), (y // th).astype(int)
    var = rng.normal(0, streuung, (ny, nx))[iy, ix]
    wolke = fbm(n, n, seed + 7) - 0.5
    farbe = srgb(basis)[None, None, :] * (1 + var[..., None] + 0.03 * wolke[..., None])
    if sprenkel:
        s = rauschen(n, n, 0.7, seed + 11)
        farbe = farbe + (np.where(s > 0.83, 0.09, 0) - np.where(s < 0.17, 0.06, 0))[..., None] * sprenkel
    farbe = np.where(fuge_m[..., None], srgb(fuge)[None, None, :] * (1 + 0.05 * wolke[..., None]), farbe)
    r = np.where(fuge_m, rau[1], rau[0] + 0.06 * wolke)
    h = hoch * tiefe_mm / mm + 0.15 * fbm(n, n, seed + 3, ((2, .6), (1, .4)))
    return bild(name + '_farbe', farbe), bild(name + '_rau', r, False), bild(name + '_nor', normalen(h), False)

def tex_holz(name, w, h, seed, hell=(0.74, 0.57, 0.40), dunkel=(0.55, 0.39, 0.25), ringe=26):
    """Eiche/Buche: Maserung längs u (Faser), kachelbar"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    verz = fbm(h, w, seed, ((40, .6), (12, .3), (3, .1))) - 0.5
    phase = y / h * ringe + verz * 2.2
    jahr = 0.5 + 0.5 * np.sin(phase * 2 * math.pi)
    jahr = jahr ** 2.2
    poren = rauschen(h, w, 0.6, seed + 4); poren = np.clip((poren - 0.62) * 3, 0, 1) * (jahr > 0.3)
    t = np.clip(0.55 * jahr + 0.25 * (fbm(h, w, seed + 9) - 0.5) + 0.25 * poren, 0, 1)
    farbe = srgb(hell)[None, None] * (1 - t[..., None]) + srgb(dunkel)[None, None] * t[..., None]
    rau = 0.48 + 0.18 * poren + 0.05 * jahr
    nor = normalen(-poren * 0.6 + 0.4 * jahr)
    return bild(name + '_farbe', farbe), bild(name + '_rau', rau, False), bild(name + '_nor', nor, False)

def tex_putz(name, n, groesse_m, basis, seed, rau=0.9, relief=0.6):
    """Dispersionsfarbe auf Putz: feine Rollstruktur, kaum sichtbare Wolken"""
    k = fbm(n, n, seed, ((1.2, .55), (3, .3), (12, .15)))
    w = fbm(n, n, seed + 5, ((120, .7), (40, .3))) - 0.5
    farbe = srgb(basis)[None, None] * (1 + 0.018 * w[..., None] + 0.012 * (k[..., None] - 0.5))
    return bild(name + '_farbe', farbe), bild(name + '_rau', rau + 0.04 * (k - 0.5), False), bild(name + '_nor', normalen(k * relief), False)


def tex_blatt(name):
    """Bogenhanf: dunkelgrüne Querbänder, gelber Rand (u quer über das Blatt)"""
    h, w = 512, 128
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    u = x / w
    band = 0.5 + 0.5 * np.sin(y / h * 60 + 3 * fbm(h, w, 3, ((8, 1),)))
    gruen = srgb((0.17, 0.30, 0.16))[None, None] * (1 - 0.35 * band[..., None]) + srgb((0.30, 0.42, 0.22))[None, None] * 0.35 * band[..., None]
    rand = np.clip((np.abs(u - 0.5) - 0.42) * 14, 0, 1)
    farbe = gruen * (1 - rand[..., None]) + srgb((0.78, 0.72, 0.30))[None, None] * rand[..., None]
    return bild(name + '_farbe', farbe)


def tex_filz(name, n=512):
    k = fbm(n, n, 21, ((0.8, .6), (2.5, .4)))
    return bild(name + '_farbe', srgb((0.24, 0.27, 0.25))[None, None] * (1 + 0.12 * (k[..., None] - .5))), bild(name + '_nor', normalen(k * 1.2), False)


def weich(d, px=1.5):
    """Kantenglättung: d = vorzeichenbehafteter Abstand in Pixeln (innen < 0) → Deckung 0..1"""
    return np.clip(0.5 - d / px, 0, 1)

def tex_terrazzo(name, n, groesse_m, seed, platten=2):
    """Terrazzo, geschliffen: heller Grund mit Körnern in Salbei, Terrakotta, Anthrazit und Weiß; Platten 60 × 60 cm, Fuge fein"""
    mm = groesse_m * 1000 / n
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    w = fbm(n, n, seed, ((140, .6), (40, .4))) - 0.5
    farbe = srgb((0.90, 0.88, 0.84))[None, None] * (1 + 0.025 * w[..., None])
    for k, (c, sig, schwelle) in enumerate((((0.56, 0.63, 0.53), 9.0, 0.74), ((0.80, 0.50, 0.37), 7.0, 0.77), ((0.32, 0.32, 0.33), 5.0, 0.8),
                                            ((0.99, 0.98, 0.96), 10.0, 0.72), ((0.86, 0.71, 0.50), 5.0, 0.8), ((0.56, 0.63, 0.53), 16.0, 0.8))):
        korn = rauschen(n, n, sig, seed + 20 + k)
        maske = np.clip((korn - schwelle) * 30, 0, 1)
        farbe = farbe * (1 - maske[..., None]) + srgb(c)[None, None] * maske[..., None]
    p = 1000 * groesse_m / platten
    lx, ly = (x * mm) % p, (y * mm) % p
    d = np.minimum(np.minimum(lx, p - lx), np.minimum(ly, p - ly))
    fuge = np.clip(1.6 - d, 0, 1)
    farbe = farbe * (1 - 0.18 * fuge[..., None])
    return bild(name + '_farbe', farbe), bild(name + '_rau', 0.32 + 0.05 * w + 0.4 * fuge, False), bild(name + '_nor', normalen(-fuge * 0.8), False)

def tex_estrich(name, n, basis, seed, rau=0.42):
    """Geschliffener Estrich bzw. Mikrozement: weiche Wolken, Kellenschwung, kaum Körnung"""
    w = fbm(n, n, seed, ((200, .5), (70, .3), (20, .2))) - 0.5
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    schwung = np.sin((x * 0.7 + y + 40 * fbm(n, n, seed + 1, ((60, 1),))) / n * 2 * math.pi * 9) * 0.5 + 0.5
    farbe = srgb(basis)[None, None] * (1 + 0.06 * w[..., None] + 0.012 * schwung[..., None])
    return bild(name + '_farbe', farbe), bild(name + '_rau', rau + 0.08 * w, False), bild(name + '_nor', normalen(0.25 * fbm(n, n, seed + 3, ((1.5, .6), (5, .4)))), False)

def tex_ziegel(name, n, seed, basis=(0.93, 0.92, 0.89)):
    """Ziegel 240 × 71 mm im Läuferverband, weiß gestrichen; Kachel 1,00 × 0,972 m (4 Steine, 12 Schichten)"""
    gw, gh = 1000.0, 972.0
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    X, Y = x / n * gw, y / n * gh
    reihe = (Y // 81).astype(int)
    lx = (X + np.where(reihe % 2 == 1, 125.0, 0.0)) % 250; ly = Y % 81
    d = np.minimum(np.minimum(lx, 250 - lx), np.minimum(ly, 81 - ly))
    stein = np.clip((d - 5) / 3, 0, 1)
    idx = (reihe * 7 + ((X + np.where(reihe % 2 == 1, 125.0, 0.0)) // 250).astype(int)) % 97
    var = np.random.default_rng(seed).normal(0, 0.018, 97)[idx]
    k = fbm(n, n, seed + 4, ((1.2, .5), (4, .3), (14, .2)))
    farbe = srgb(basis)[None, None] * (1 + var[..., None] + 0.03 * (k[..., None] - 0.5)) * (0.86 + 0.14 * stein)[..., None]
    hoehe = stein * 3.0 + 0.5 * k
    return bild(name + '_farbe', farbe), bild(name + '_rau', 0.86 + 0.06 * (1 - stein), False), bild(name + '_nor', normalen(hoehe), False)

def tex_fischgraet(name, n, seed, k=6, hell=(0.82, 0.68, 0.52), dunkel=(0.70, 0.55, 0.40)):
    """Fischgrät-Parkett Eiche, Stäbe 70 × 420 mm (k = 6): Kachel 2k Stabbreiten = 0,84 m. Gitter aus H-Stäben (i, i) und
    V-Stäben (i + k, i + 1 − k), verschoben um m · (k, −k) – lückenlos."""
    P = 2 * k
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    X, Y = x / n * P, y / n * P
    stab_id = np.full((n, n), -1, dtype=np.int64); langs = np.zeros((n, n), dtype=np.float32); quer = np.zeros((n, n), dtype=np.float32)
    rand = np.zeros((n, n), dtype=np.float32); senk = np.zeros((n, n), dtype=bool)
    m0 = np.floor((X - Y) / (2 * k))
    for dm in (-2, -1, 0, 1, 2):
        m = m0 + dm
        i = np.floor(Y + m * k); u = X - i - m * k; v = Y + m * k - i          # H-Stab: u längs (0..k), v quer (0..1)
        treffer = (u >= 0) & (u < k) & (v >= 0) & (v < 1) & (stab_id < 0)
        stab_id[treffer] = ((i * 31 + m * 17) % 1013)[treffer].astype(np.int64); langs[treffer] = u[treffer]; quer[treffer] = v[treffer]
        i2 = np.floor(X - k - m * k); u2 = Y - (i2 + 1 - k) + m * k; v2 = X - i2 - k - m * k   # V-Stab
        treffer = (u2 >= 0) & (u2 < k) & (v2 >= 0) & (v2 < 1) & (stab_id < 0)
        stab_id[treffer] = ((i2 * 29 + m * 13 + 500) % 1013)[treffer].astype(np.int64); langs[treffer] = u2[treffer]; quer[treffer] = v2[treffer]; senk[treffer] = True
    stab_id[stab_id < 0] = 0
    rng = np.random.default_rng(seed); ton = rng.normal(0, 0.05, 1013)[stab_id]; versatz = rng.uniform(0, 50, 1013)[stab_id]
    mase = 0.5 + 0.5 * np.sin((quer * 9 + versatz + 0.6 * np.sin(langs * 1.3 + versatz)) * 2 * math.pi * 0.5)
    t = np.clip(0.35 * mase ** 2 + 0.5 + ton * 3, 0, 1)
    farbe = srgb(hell)[None, None] * (1 - t[..., None]) + srgb(dunkel)[None, None] * t[..., None]
    rand = np.minimum(np.minimum(langs, k - langs) * 70, np.minimum(quer, 1 - quer) * 70)   # in mm
    fuge = np.clip(1.2 - rand, 0, 1)
    farbe *= (1 - 0.35 * fuge)[..., None]
    return bild(name + '_farbe', farbe), bild(name + '_rau', 0.46 + 0.1 * fuge + 0.05 * mase, False), bild(name + '_nor', normalen(-fuge * 1.2 + 0.15 * mase), False)

def tex_beton_weich(name, n, seed, groesse_m=2.5):
    """Sichtbeton glatt (SB4): zwei Schaltafeln 2,50 × 1,25 m, Stöße als feine Linien, Ankerlöcher alle 62,5 cm; ohne Lunker"""
    mm = groesse_m * 1000 / n
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    w = fbm(n, n, seed, ((180, .5), (60, .3), (16, .2))) - 0.5
    tafel = (y * mm // 1250).astype(int)
    farbe = srgb((0.70, 0.69, 0.66))[None, None] * (1 + 0.08 * w[..., None] - np.where(tafel % 2 == 0, 0.0, 0.025)[..., None])
    ly = (y * mm) % 1250; lx = (x * mm) % 2500
    stoss = np.minimum(np.minimum(ly, 1250 - ly), np.minimum(lx, 2500 - lx))
    linie = np.exp(-(stoss / 1.2) ** 2)
    farbe *= (1 - 0.1 * linie)[..., None]; h = 0.3 * fbm(n, n, seed + 6, ((1.5, .6), (5, .4))) - 0.4 * linie
    for ax in np.arange(312.5, 2500, 625):
        for ay in (312.5, 937.5):
            r = np.hypot(x * mm - ax, (y * mm % 1250) - ay)
            loch = np.clip((11 - r) / 2, 0, 1)
            farbe *= (1 - 0.28 * loch)[..., None]; h += -loch * 4
    return bild(name + '_farbe', farbe), bild(name + '_rau', 0.8 + 0.05 * w, False), bild(name + '_nor', normalen(h), False)

def tex_travertin(name, n=1024, seed=51):
    """Travertin hell: waagerechte Adern und kleine Poren"""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    wel = fbm(n, n, seed, ((60, .7), (12, .3))) - 0.5
    adern = 0.5 + 0.5 * np.sin((y / n * 22 + wel * 3) * 2 * math.pi)
    poren = np.clip((rauschen(n, n, 0.9, seed + 3) - 0.88) * 12, 0, 1) * (adern > 0.6)
    farbe = srgb((0.88, 0.83, 0.75))[None, None] * (1 - 0.06 * adern[..., None] - 0.18 * poren[..., None] + 0.03 * wel[..., None])
    return bild(name + '_farbe', farbe), bild(name + '_rau', 0.55 + 0.2 * poren, False), bild(name + '_nor', normalen(-poren * 1.5 + 0.3 * adern), False)

def tex_boucle(name, n=512, seed=61):
    """Bouclé: dichte Schlingen (Höhenfeld aus feinen Knoten), Farbe kaum gesprenkelt"""
    k = fbm(n, n, seed, ((1.1, .6), (2.2, .4)))
    s = rauschen(n, n, 0.7, seed + 2)
    farbe = srgb((0.93, 0.91, 0.87))[None, None] * (1 - 0.08 * (1 - k[..., None]) + 0.03 * (s[..., None] - 0.5))
    return bild(name + '_farbe', farbe), bild(name + '_nor', normalen(k * 2.4), False)

def tex_birke_lochwand(name, n=1024):
    """Lochwand aus Birkensperrholz: Löcher Ø 6 mm im Raster 25 mm; Kachel 0,40 m (16 Löcher)"""
    mm = 400 / n
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    r = np.hypot((x * mm) % 25 - 12.5, (y * mm) % 25 - 12.5)
    loch = weich((r - 3) / mm)
    mase = fbm(n, n, 71, ((30, .6), (6, .4)))
    farbe = srgb((0.88, 0.80, 0.66))[None, None] * (1 + 0.04 * (mase[..., None] - 0.5))
    farbe = farbe * (1 - loch[..., None]) + srgb((0.12, 0.11, 0.10))[None, None] * loch[..., None]
    return bild(name + '_farbe', farbe), bild(name + '_nor', normalen(glaetten(-loch * 3, 0.8)), False)

def tex_kunst(name, formen, papier=(0.95, 0.93, 0.88), w=768, h=1024):
    """Kunstdruck aus ruhigen Flächen. formen: (art, werte, farbe) in Bildanteilen (x nach rechts, y nach oben):
    kreis (cx, cy, r) · bogen (cx, y0, breite, hoehe) = Rechteck mit Halbkreis oben · rechteck (x0, y0, x1, y1) · ring (cx, cy, r, dicke)"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    X, Y = x / w, y / h; s = w   # Abstände in Pixeln: · s
    farbe = srgb(papier)[None, None] * (1 + 0.015 * (fbm(h, w, 4, ((2, .5), (30, .5)))[..., None] - 0.5))
    for art, v, c in formen:
        if art == 'kreis': d = (np.hypot(X - v[0], (Y - v[1]) * h / w) - v[2]) * s
        elif art == 'ring': d = (np.abs(np.hypot(X - v[0], (Y - v[1]) * h / w) - v[2]) - v[3] / 2) * s
        elif art == 'rechteck': d = np.maximum(np.maximum(v[0] - X, X - v[2]), np.maximum((v[1] - Y) * h / w, (Y - v[3]) * h / w)) * s
        else:
            cx, y0, b, hh = v; r = b / 2; oben = y0 + hh - r * w / h
            rect = np.maximum(np.abs(X - cx) - r, np.maximum((y0 - Y) * h / w, (Y - oben) * h / w))
            halb = np.where(Y > oben, np.hypot(X - cx, (Y - oben) * h / w) - r, 1e3)
            d = np.minimum(rect, halb) * s
        a = weich(d)[..., None]
        farbe = farbe * (1 - a) + srgb(c)[None, None] * a
    return bild(name + '_farbe', farbe)

# ---------- 4. Werkstoffe ----------
def werkstoff(name, farbe=(0.8, 0.8, 0.8), rau=0.6, metall=0.0, karten=None, normal=1.0, beidseitig=False, leuchten=None, transparent=None, skala=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.use_backface_culling = not beidseitig
    if skala: m['skala'] = skala              # Meter je Texturkachel (u, v) für die Box-Abwicklung
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*farbe, 1); b.inputs['Roughness'].default_value = rau; b.inputs['Metallic'].default_value = metall
    if karten:
        f, r, n = (list(karten) + [None, None, None])[:3]
        if f is not None:
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = f; nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if r is not None:
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = r; nt.links.new(t.outputs['Color'], b.inputs['Roughness'])
        if n is not None:
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = n; nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal
            nt.links.new(t.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    if leuchten:
        b.inputs['Emission Color'].default_value = (*leuchten[0], 1); b.inputs['Emission Strength'].default_value = leuchten[1]
    if transparent is not None:
        b.inputs['Alpha'].default_value = transparent; m.blend_method = 'BLEND' if hasattr(m, 'blend_method') else None
    return m

def lin(hexfarbe):
    h = hexfarbe.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def grundstoffe():
    """Werkstoffe, die alle Räume teilen: ruhig, matt, wenige Töne"""
    B = tex_boucle('boucle'); T = tex_travertin('travertin')
    return dict(
        edelstahl=werkstoff('Edelstahl gebürstet', lin('#B8BEC2'), 0.3, 1.0),
        schwarz=werkstoff('Stahl schwarz matt', lin('#1E1E20'), 0.55),
        gummi=werkstoff('Gummi', lin('#1B1C1D'), 0.85),
        messing=werkstoff('Messing gebürstet', lin('#C4A56E'), 0.32, 1.0),
        weiss=werkstoff('Weiß matt', lin('#F1EFEA'), 0.55),
        lack=werkstoff('Lack Weiß seidenmatt', lin('#F3F1EC'), 0.3),
        glas=werkstoff('Glas Tageslicht', lin('#F4F7F8'), 0.35, leuchten=(lin('#F2F6F8'), 1.5)),
        spiegel=werkstoff('Spiegel', lin('#DDE4E6'), 0.03, 1.0),
        opal=werkstoff('Opalglas leuchtend', lin('#FFF6EA'), 0.25, leuchten=(lin('#FFE9CC'), 2.2)),
        papier=werkstoff('Reispapier leuchtend', lin('#F6F0E4'), 0.9, leuchten=(lin('#FFE6C4'), 1.1)),
        erde=werkstoff('Pflanzerde', lin('#4A3D30'), 0.95),
        blatt=werkstoff('Blatt Bogenhanf', karten=(tex_blatt('blatt'),), rau=0.45, beidseitig=True),
        gruen=werkstoff('Blatt Grün', lin('#4E6A48'), 0.5, beidseitig=True),
        gruen_dunkel=werkstoff('Blatt Dunkelgrün', lin('#3B5638'), 0.5, beidseitig=True),
        stiel=werkstoff('Stiel', lin('#5E6E45'), 0.6),
        pampas=werkstoff('Pampasgras', lin('#DCCDB0'), 1.0),
        halm=werkstoff('Halm', lin('#BCA57E'), 0.8),
        boucle=werkstoff('Bouclé Naturweiß', karten=(B[0], None, B[1]), rau=1.0, normal=1.0, skala=0.12),
        travertin=werkstoff('Travertin', karten=T, normal=0.6, skala=0.6),
        leinen=werkstoff('Leinen Sand', lin('#D8CDBB'), 0.95),
        frottee_weiss=werkstoff('Frottee Weiß', lin('#F1EFEA'), 0.98),
        frottee_salbei=werkstoff('Frottee Salbei', lin('#A3AE97'), 0.98),
        rattan=werkstoff('Rattan', lin('#B8925E'), 0.75),
        holz_dunkel=werkstoff('Nussbaum', lin('#5A3E2B'), 0.5),
        **{f'ton_{k}': werkstoff('Keramik ' + k, lin(c), 0.62) for k, c in (('sand', '#D9C8AE'), ('terrakotta', '#C1714F'), ('salbei', '#9EAB90'),
            ('creme', '#EEE8DC'), ('anthrazit', '#3C3D3F'), ('rosa', '#E2B9A5'), ('ocker', '#CE9C48'), ('blau', '#54718C'), ('oliv', '#7A7B55'))},
    )

def eiche_werkstoff(name='Eiche hell geölt', seed=4):
    return werkstoff(name, karten=tex_holz(name.replace(' ', '_'), 1024, 256, seed, (0.84, 0.71, 0.55), (0.74, 0.59, 0.43), 22), normal=0.35, skala=(0.9, 0.18))

# ---------- 5. Designerstücke ----------
# Alle bauen am Ursprung (Boden, Vorderseite +z) und werden mit bei() gedreht und gestellt.
def schalenstuhl(t, S, schale, holz, x, z, dreh=0.0):
    """Schalenstuhl: geformte Sitzschale, Holzbeine (Dübelgestell) mit schwarzem Drahtkreuz; Sitzhöhe 45 cm"""
    def bau():
        prof = spline([(0.23, 0.446), (0.12, 0.43), (0.0, 0.424), (-0.12, 0.432), (-0.2, 0.47), (-0.235, 0.57), (-0.245, 0.68), (-0.25, 0.80)], 4)
        L = len(prof) - 1
        def fn(u, v):
            q = 2 * u - 1; p = prof[min(L, round(v * L))]; s = v
            b = glatt01(0.38, 0.62, s)
            hb = 0.235 - 0.03 * math.sin(math.pi * glatt01(0.3, 0.75, s))
            return (q * hb, p.y + (1 - b) * 0.05 * q ** 4, p.x + b * 0.08 * q * q)
        flaechenstueck(t, lambda u, v: Vector(fn(u, v)), 26, L, schale, dicke=0.008)
        kasten(t, -0.12, 0.12, 0.40, 0.418, -0.12, 0.12, S['schwarz'], 0.004)
        oben, unten = 0.405, 0.0
        for sx in (-1, 1):
            for sz in (-1, 1):
                zug(t, [(sx * 0.11, oben, sz * 0.1), (sx * 0.2, unten, sz * 0.21)], kreis(0.0135, 12), holz, skal=[1.0, 0.72])
        for sx in (-1, 1):
            stab(t, (sx * 0.155, 0.2, -0.155), (sx * 0.155, 0.2, 0.155), 0.0025, S['schwarz'], 6)
            stab(t, (sx * 0.155, 0.2, -0.155), (-sx * 0.155, 0.2, 0.155), 0.0025, S['schwarz'], 6)
    return bei(t, x, z, bau, dreh)

def tulpentisch(t, S, platte, x, z, r=0.42, h=0.72):
    """Runder Tisch auf einem Fuß, der sich wie ein Stiel nach oben öffnet"""
    def bau():
        drehkoerper(t, 0, 0, [(0, 0), (0.27, 0), (0.275, 0.006), (0.265, 0.018), (0.19, 0.03), (0.09, 0.07), (0.05, 0.16), (0.04, 0.42),
                              (0.05, 0.58), (0.1, h - 0.045), (0.16, h - 0.028), (0, h - 0.028)], S['lack'], 64)
        drehkoerper(t, 0, 0, [(0, h - 0.03), (r - 0.012, h - 0.03), (r, h - 0.022), (r, h - 0.008), (r - 0.01, h), (0, h)], platte, 72)
    return bei(t, x, z, bau)

def papierleuchte(t, S, x, y_unten, z, decke, r=0.26):
    """Kugelleuchte aus Reispapier mit feinen Ringen, Stoffkabel zur Decke"""
    def bau():
        kugel(t, 0, y_unten + r * 0.92, 0, r, S['papier'], 48, sy=0.92)
        for k in range(1, 8):
            a = math.pi * k / 8; rr = r * math.sin(a) + 0.002; yy = y_unten + r * 0.92 - r * 0.92 * math.cos(a)
            rohr(t, bogen(0, 0, rr, 0, 360, 48, 'xz', yy)[:-1], 0.0012, S['weiss'], 5, geschlossen=True)
        stab(t, (0, y_unten + 2 * r * 0.92 - 0.01, 0), (0, decke, 0), 0.003, S['weiss'], 8)
        drehkoerper(t, 0, 0, [(0, decke - 0.02), (0.05, decke - 0.02), (0.05, decke), (0, decke)], S['weiss'], 24)
    return bei(t, x, z, bau)

def kuppelleuchte(t, S, aussen, x, y_unten, z, decke, r=0.2):
    """Emaille-Pendelleuchte: flache Kuppel, innen weiß, Opalscheibe, Kabel zur Decke"""
    def bau():
        prof = [(r, 0), (r - 0.005, 0.012), (r * 0.82, 0.06), (r * 0.55, 0.11), (r * 0.25, 0.14), (0.03, 0.15), (0.03, 0.2), (0, 0.2)]
        drehkoerper(t, 0, 0, prof, aussen, 48, y0=y_unten, deckel=False)
        drehkoerper(t, 0, 0, [(p[0] * 0.97, p[1] * 0.95) for p in prof[:6]], S['weiss'], 48, y0=y_unten + 0.003, deckel=False)
        drehkoerper(t, 0, 0, [(0, 0.02), (r * 0.6, 0.02)], S['opal'], 48, y0=y_unten, deckel=False)
        stab(t, (0, y_unten + 0.2, 0), (0, decke, 0), 0.003, S['schwarz'], 8)
        drehkoerper(t, 0, 0, [(0, decke - 0.02), (0.05, decke - 0.02), (0.05, decke), (0, decke)], S['schwarz'], 24)
    return bei(t, x, z, bau)

def bogenleuchte(t, S, sockel, x, z, dreh=0.0, reichweite=0.95, hoehe=1.3):
    """Bogenleuchte: runder Steinfuß, Stahlbogen, Kuppelschirm in Messing; der Bogen reicht nach −x"""
    def bau():
        drehkoerper(t, 0, 0, [(0, 0), (0.19, 0), (0.195, 0.01), (0.195, 0.045), (0.185, 0.055), (0, 0.055)], sockel, 64)
        pfad = [(0, 0.055, 0), (0, 0.6, 0)] + [(-reichweite + reichweite * math.cos(math.radians(a)), hoehe + reichweite * math.sin(math.radians(a)), 0) for a in range(0, 131, 5)]
        rohr(t, pfad, 0.011, S['edelstahl'], 12)
        ex, ey = pfad[-1][0], pfad[-1][1]
        sx, sy = ex - 0.02, ey - 0.06
        prof = [(0.2, 0), (0.195, 0.015), (0.17, 0.07), (0.12, 0.12), (0.05, 0.15), (0, 0.155)]
        drehkoerper(t, sx, 0, prof, S['messing'], 48, y0=sy - 0.1, deckel=False)
        drehkoerper(t, sx, 0, [(0, 0.03), (0.13, 0.03)], S['opal'], 48, y0=sy - 0.1, deckel=False)
    return bei(t, x, z, bau, dreh)

def pilzleuchte(t, S, farbe, x, y, z):
    """Tischleuchte in Pilzform, glänzend lackiert"""
    def bau():
        drehkoerper(t, 0, 0, [(0, 0), (0.085, 0), (0.09, 0.008), (0.06, 0.02), (0.022, 0.05), (0.017, 0.12), (0.017, 0.27), (0, 0.27)], farbe, 48, y0=y)
        drehkoerper(t, 0, 0, [(0, 0.26), (0.165, 0.26), (0.17, 0.268), (0.155, 0.31), (0.115, 0.345), (0.05, 0.362), (0, 0.364)], farbe, 64, y0=y)
        drehkoerper(t, 0, 0, [(0, 0.258), (0.14, 0.258)], S['opal'], 48, y0=y, deckel=False)
    return bei(t, x, z, bau)

def wandleuchte_kugel(t, S, x, y, z0):
    """Wandleuchte: Messingrosette, kurzer Arm, Opalkugel Ø 20 cm"""
    stab(t, (x, y, z0), (x, y, z0 + 0.02), 0.05, S['messing'], 32)
    stab(t, (x, y, z0 + 0.02), (x, y, z0 + 0.13), 0.008, S['messing'], 12)
    kugel(t, x, y, z0 + 0.22, 0.1, S['opal'], 40)

def sessel_rund(t, S, x, z, dreh=0.0, bezug=None):
    """Runder Polstersessel in Bouclé: weiches Sitzkissen, Lehne und Armlehnen als ein Bogen, niedrige Holzfüße"""
    bezug = bezug or S['boucle']
    def bau():
        R, zc, y0 = 0.36, 0.0, 0.14
        kasten(t, -0.34, 0.34, y0, 0.43, -0.28, 0.36, bezug, 0.12, 4)
        winkel = list(range(-28, 209, 6)); n = len(winkel)
        def hoehe(i):
            a = winkel[i]; m = math.sin(math.radians(min(max(a, 0), 180)))   # hinten hoch, vorn an den Armen niedriger
            return 0.42 + 0.3 * m ** 1.6
        def ende(i): return min(1.0, 0.45 + 0.55 * min(i, n - 1 - i) / 3)
        pfad = [(R * math.cos(math.radians(a)), y0, zc - R * math.sin(math.radians(a)) + 0.04) for a in winkel]
        zug(t, pfad, lambda i: [(a * (0.75 + 0.25 * ende(i)), b * ende(i)) for a, b in abgerundet(0.19, hoehe(i), 0.09, 5, ab=hoehe(i) / 2)], bezug)
        for sx in (-1, 1):
            for sz in (-1, 1):
                drehkoerper(t, sx * 0.27, sz * 0.24, [(0, 0), (0.018, 0), (0.024, 0.14), (0, 0.14)], S['holz_dunkel'], 16)
    return bei(t, x, z, bau, dreh)

def beistelltisch_stein(t, S, x, z, r=0.24, h=0.46):
    """Beistelltisch aus Travertin: Platte, kräftige Säule, Fußscheibe"""
    def bau():
        drehkoerper(t, 0, 0, [(0, 0), (r * 0.8, 0), (r * 0.8, 0.04), (0, 0.04)], S['travertin'], 48)
        drehkoerper(t, 0, 0, [(0, 0.04), (r * 0.55, 0.04), (r * 0.55, h - 0.05), (0, h - 0.05)], S['travertin'], 48)
        drehkoerper(t, 0, 0, [(0, h - 0.05), (r - 0.006, h - 0.05), (r, h - 0.044), (r, h - 0.006), (r - 0.006, h), (0, h)], S['travertin'], 64)
    return bei(t, x, z, bau)

def vase(t, art, m, x, y, z, s=1.0):
    """Vasen in Formen, wie sie Keramiker heute machen: mond, knospe, zylinder, bauch, schale, flasche"""
    P = {'mond': [(0, 0), (0.05, 0), (0.1, 0.03), (0.125, 0.1), (0.12, 0.17), (0.09, 0.225), (0.04, 0.255), (0.03, 0.275), (0.036, 0.285), (0, 0.285)],
         'knospe': [(0, 0), (0.03, 0), (0.045, 0.04), (0.04, 0.1), (0.016, 0.16), (0.012, 0.2), (0.017, 0.21), (0, 0.21)],
         'zylinder': [(0, 0), (0.06, 0), (0.066, 0.01), (0.066, 0.36), (0.058, 0.368), (0, 0.368)],
         'bauch': [(0, 0), (0.07, 0), (0.12, 0.06), (0.14, 0.16), (0.12, 0.27), (0.07, 0.33), (0.06, 0.36), (0.065, 0.37), (0, 0.37)],
         'schale': [(0, 0), (0.06, 0), (0.12, 0.03), (0.15, 0.07), (0.145, 0.075), (0.11, 0.045), (0, 0.04)],
         'flasche': [(0, 0), (0.05, 0), (0.055, 0.012), (0.055, 0.16), (0.03, 0.2), (0.014, 0.23), (0.014, 0.3), (0.018, 0.31), (0, 0.31)]}[art]
    glatt = [(max(0.0, p.x), p.y) for p in spline(P[1:-1], 3)]
    return drehkoerper(t, x, z, [(0, 0)] + [(r * s, h * s) for r, h in glatt] + [(0, P[-1][1] * s)], m, 48, y0=y)

def zweig(t, S, x, y, z, laenge, neigung, richtung, seed, blatt_r=0.022):
    """Eukalyptuszweig: dünner Stiel, runde Blätter paarweise"""
    rnd = random.Random(seed); a = math.radians(richtung); n = math.radians(neigung)
    pfad = [(x + math.sin(n) * laenge * s * s * math.cos(a), y + laenge * s, z + math.sin(n) * laenge * s * s * math.sin(a)) for s in (0, .25, .5, .75, 1)]
    rohr(t, pfad, 0.0025, S['stiel'], 6)
    pts = spline(pfad, 4)
    for k in range(4, len(pts), 2):
        p = pts[k]
        for seite in (-1, 1):
            w = rnd.uniform(0, 6.28); d = Vector((math.cos(w), 0.3 * seite, math.sin(w))).normalized()
            q = d.cross(Vector((0, 1, 0))).normalized(); rr = blatt_r * rnd.uniform(0.7, 1.1)
            c = p + d * rr
            flaechenstueck(t, lambda u, v, c=c, d=d, q=q, rr=rr: c + d * (rr * (2 * v - 1)) + q * (rr * (2 * u - 1) * math.sqrt(max(0, 1 - (2 * v - 1) ** 2))),
                           4, 4, S['gruen'] if seed % 2 else S['ton_salbei'], glatt=True)

def blatt(t, m, basis, richtung, laenge, breite, haengen=0.25, falz=0.25, rund=0.75):
    """Großes Blatt (Paradiesvogel, Bananen-, Feigenart): Mittelrippe gefalzt, Spitze hängt; richtung = Vector"""
    d = Vector(richtung).normalized(); sv = d.cross(Vector((0, 1, 0)))
    sv = sv.normalized() if sv.length > 1e-4 else Vector((1, 0, 0)); nv = sv.cross(d).normalized()
    def fn(u, v):
        q = 2 * u - 1; s = v; w = breite / 2 * (math.sin(math.pi * min(1, s)) ** rund)
        return Vector(basis) + d * (laenge * s) - Vector((0, 1, 0)) * (haengen * laenge * s * s) + sv * (w * q) + nv * (abs(q) * w * falz)
    return flaechenstueck(t, fn, 6, 14, m)

def paradiesvogel(t, S, topf, x, z, hoch=1.5, seed=7, topf_r=0.2):
    """Paradiesvogelpflanze (Strelitzia) im runden Topf: lange Stiele, große paddelförmige Blätter"""
    def bau():
        drehkoerper(t, 0, 0, [(0, 0), (topf_r * 0.75, 0), (topf_r * 0.95, topf_r * 0.5), (topf_r, topf_r * 1.2), (topf_r * 0.96, topf_r * 1.75),
                              (topf_r * 0.9, topf_r * 1.95), (topf_r * 0.84, topf_r * 1.92), (0, topf_r * 1.85)], topf, 48)
        drehkoerper(t, 0, 0, [(0, topf_r * 1.85), (topf_r * 0.86, topf_r * 1.85)], S['erde'], 40, deckel=False)
        rnd = random.Random(seed); y0 = topf_r * 1.85
        for i in range(9):
            a = 2 * math.pi * i / 9 + rnd.uniform(-0.3, 0.3); r0 = rnd.uniform(0, topf_r * 0.3)
            L = hoch * rnd.uniform(0.42, 0.62); neig = rnd.uniform(0.12, 0.3)
            b = Vector((r0 * math.cos(a), y0, r0 * math.sin(a)))
            spitze = b + Vector((math.cos(a) * neig * L, L, math.sin(a) * neig * L))
            rohr(t, [b, b.lerp(spitze, 0.5) + Vector((0, 0.02, 0)), spitze], 0.008, S['stiel'], 8)
            ri = Vector((math.cos(a) * rnd.uniform(0.25, 0.6), 1.0, math.sin(a) * rnd.uniform(0.25, 0.6)))
            blatt(t, S['gruen'] if i % 2 else S['gruen_dunkel'], spitze, ri, hoch * rnd.uniform(0.28, 0.36), rnd.uniform(0.15, 0.2), 0.18, 0.2, 0.7)
    return bei(t, x, z, bau)

def bogenhanf_topf(t, S, topf, x, z, hoch=0.9, topf_r=0.16, seed=3):
    """Bogenhanf (bogenhanf()) im Topf aus einem Werkstoff des Raums"""
    S2 = dict(S); S2['beton_topf'] = topf
    bogenhanf(t, S2, x, z, hoch, topf_r * 0.98, seed)

def pampas(t, S, x, y, z, hoch=1.0, seed=11, n=9, streuung=0.35):
    """Pampasgras: Halme aus der Vasenöffnung, weiche Rispen"""
    rnd = random.Random(seed)
    for i in range(n):
        a = 2 * math.pi * i / n + rnd.uniform(-0.4, 0.4); L = hoch * rnd.uniform(0.75, 1.0); neig = rnd.uniform(0.05, streuung)
        b = Vector((x + 0.01 * math.cos(a), y, z + 0.01 * math.sin(a)))
        e = b + Vector((math.cos(a) * neig * L, L, math.sin(a) * neig * L))
        rohr(t, [b, b.lerp(e, 0.5), e], 0.003, S['halm'], 6)
        rl = rnd.uniform(0.34, 0.5); d = (e - b).normalized(); d2 = (d + Vector((math.cos(a), 0, math.sin(a))) * 0.35 * rnd.uniform(0.3, 1)).normalized()
        pfad = [e + d2 * (rl * k / 8) - Vector((0, 1, 0)) * (0.04 * (k / 8) ** 2) for k in range(9)]
        zug(t, pfad, kreis(1.0, 10), S['pampas'], skal=[0.005, 0.018, 0.025, 0.028, 0.028, 0.026, 0.021, 0.014, 0.004])

def buecher(t, x, y, z, farben, liegend=True, dreh=0.0, seed=1):
    """Bücherstapel (liegend) oder Reihe (stehend); farben = Hex-Liste"""
    rnd = random.Random(seed)
    def bau():
        hh = 0.0
        for k, c in enumerate(farben):
            m = BUCH.setdefault(c, werkstoff('Buch ' + c, lin(c), 0.75))
            if liegend:
                w, d, h = rnd.uniform(0.17, 0.24), rnd.uniform(0.13, 0.17), rnd.uniform(0.018, 0.035)
                fs = t.neu(lambda: kasten(t, -w / 2, w / 2, hh, hh + h, -d / 2, d / 2, m, 0.003))
                vs = list({v for f in fs for v in f.verts})
                bmesh.ops.rotate(t.bm, verts=vs, cent=(0, hh, 0), matrix=Matrix.Rotation(rnd.uniform(-0.12, 0.12), 3, 'Y'))
                hh += h
            else:
                b, h, d = rnd.uniform(0.022, 0.04), rnd.uniform(0.2, 0.25), rnd.uniform(0.14, 0.17)
                kasten(t, hh, hh + b, 0, h, -d / 2, d / 2, m, 0.003); hh += b + 0.001
    return bei(t, x, z, bau, dreh, y)
BUCH = {}

def kunstdruck(t, S, druck, x0, x1, y0, y1, zwand, rahmen=None, tiefe=0.025, rand=0.06):
    """Gerahmter Druck an der Wand: schmaler Rahmen, Passepartout, Druckfläche mit eigener Abwicklung"""
    rahmen = rahmen or S['holz_dunkel']; z1 = zwand + tiefe; b = 0.022
    for a in ((x0, x0 + b, y0, y1), (x1 - b, x1, y0, y1), (x0 + b, x1 - b, y0, y0 + b), (x0 + b, x1 - b, y1 - b, y1)):
        kasten(t, a[0], a[1], a[2], a[3], zwand, z1, rahmen, 0.002)
    kasten(t, x0 + b, x1 - b, y0 + b, y1 - b, zwand, z1 - 0.008, S['weiss'])
    def druckflaeche():
        vs = [t.bm.verts.new(p) for p in ((x0 + rand, y0 + rand, z1 - 0.007), (x1 - rand, y0 + rand, z1 - 0.007), (x1 - rand, y1 - rand, z1 - 0.007), (x0 + rand, y1 - rand, z1 - 0.007))]
        f = t.bm.faces.new(vs)
        for l, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[t.uv].uv = uv
    t.setzen(t.neu(druckflaeche), druck, uv=False)

def bogenspiegel(t, S, x, y0, zwand, breite=0.55, hoehe=1.1):
    """Spiegel in Bogenform mit dünnem Messingrahmen"""
    r = breite / 2; umriss = [(x - r, y0), (x + r, y0)] + [(x + r * math.cos(math.radians(a)), y0 + hoehe - r + r * math.sin(math.radians(a))) for a in range(0, 181, 6)]
    def flaeche_():
        vs = [t.bm.verts.new((px, py, zwand + 0.012)) for px, py in umriss]; t.bm.faces.new(vs)
    t.setzen(t.neu(flaeche_), S['spiegel'])
    rohr(t, [(px, py, zwand + 0.012) for px, py in umriss], 0.009, S['messing'], 10, geschlossen=True)

def korb(t, S, x, z, r=0.2, h=0.26, inhalt=None):
    """Geflochtener Korb (Rippen im Profil) mit gerollten Handtüchern"""
    prof = [(0, 0), (r * 0.9, 0)] + [(r * (0.92 + 0.08 * k / 12) + 0.004 * (k % 2), h * k / 12) for k in range(13)]
    drehkoerper(t, x, z, prof + [(r - 0.012, h), (r * 0.9 - 0.012, 0.015), (0, 0.015)], S['rattan'], 48)
    for k, (dx, dy, m) in enumerate(inhalt or ()):
        stab(t, (x + dx - 0.16, h - 0.02 + dy, z + 0.03 * (k % 2) - 0.02), (x + dx + 0.16, h - 0.02 + dy, z + 0.03 * (k % 2) - 0.02), 0.055, S[m], 24)

def hocker_drei(t, holz, x, z, h=0.45, dreh=0.0):
    """Hocker mit runder Sitzscheibe auf drei Beinen"""
    def bau():
        drehkoerper(t, 0, 0, [(0, h - 0.025), (0.17, h - 0.025), (0.175, h - 0.02), (0.175, h - 0.005), (0.17, h), (0, h)], holz, 64)
        for k in range(3):
            a = 2 * math.pi * k / 3 + 0.5
            zug(t, [(0.13 * math.cos(a), h - 0.025, 0.13 * math.sin(a)), (0.155 * math.cos(a), 0, 0.155 * math.sin(a))], kreis(0.016, 12), holz, skal=[1.0, 0.85])
    return bei(t, x, z, bau, dreh)

def drehhocker(t, S, sitz, x, z, h=0.62):
    """Werkstatthocker: Tellerfuß, Säule, Fußring, runder Holzsitz"""
    drehkoerper(t, x, z, [(0, 0), (0.22, 0), (0.225, 0.012), (0.2, 0.03), (0.04, 0.05), (0, 0.05)], S['schwarz'], 48)
    stab(t, (x, 0.04, z), (x, h - 0.04, z), 0.025, S['edelstahl'], 20)
    rohr(t, bogen(x, z, 0.17, 0, 360, 40, 'xz', 0.3)[:-1], 0.008, S['schwarz'], 8, geschlossen=True)
    for k in range(3):
        a = 2 * math.pi * k / 3; stab(t, (x, 0.3, z), (x + 0.17 * math.cos(a), 0.3, z - 0.17 * math.sin(a)), 0.006, S['schwarz'], 6)
    drehkoerper(t, x, z, [(0, h - 0.04), (0.18, h - 0.04), (0.185, h - 0.03), (0.185, h - 0.008), (0.175, h), (0, h)], sitz, 64)

def rollwagen(t, S, farbe, x, z, dreh=0.0):
    """Runder Rollwagen mit drei Ebenen (Schalen) auf drei Stäben und Kugelrollen"""
    def bau():
        for k in range(3):
            a = 2 * math.pi * k / 3 + 0.3; px, pz = 0.17 * math.cos(a), 0.17 * math.sin(a)
            stab(t, (px, 0.05, pz), (px, 0.72, pz), 0.012, farbe, 16)
            kugel(t, px * 1.05, 0.025, pz * 1.05, 0.025, S['schwarz'], 16)
        for y in (0.08, 0.38, 0.68):
            drehkoerper(t, 0, 0, [(0, 0), (0.2, 0), (0.21, 0.005), (0.215, 0.045), (0.205, 0.05), (0.198, 0.012), (0, 0.012)], farbe, 64, y0=y)
    return bei(t, x, z, bau, dreh)

def sideboard(t, S, holz, x0, x1, zwand, tief=0.44, hoehe=0.68, beine=0.16):
    """Sideboard: Korpus Eiche, Fronten mit senkrechten Rillen, schlanke schwarze Beine"""
    z0, z1 = zwand + 0.01, zwand + 0.01 + tief
    kasten(t, x0, x1, beine, hoehe, z0, z1, holz, 0.006, 3)
    n = int((x1 - x0 - 0.04) / 0.03)
    for k in range(n):
        xx = x0 + 0.02 + k * (x1 - x0 - 0.04) / n
        kasten(t, xx + 0.002, xx + (x1 - x0 - 0.04) / n - 0.002, beine + 0.025, hoehe - 0.025, z1, z1 + 0.012, holz, 0.005, 2)
    for k in (1, 2, 3):
        xx = x0 + (x1 - x0) * k / 4; kasten(t, xx - 0.002, xx + 0.002, beine + 0.02, hoehe - 0.02, z1, z1 + 0.014, S['holz_dunkel'])
    for x in (x0 + 0.06, x1 - 0.06):
        for z in (z0 + 0.06, z1 - 0.06): zug(t, [(x, 0, z), (x, beine, z)], kreis(0.012, 12), S['schwarz'], skal=[0.7, 1.0])

def wandbord(t, holz, x0, x1, y, zwand, tief=0.24):
    kasten(t, x0, x1, y - 0.035, y, zwand, zwand + tief, holz, 0.004, 3)

# ---------- 6. Räume ----------
def wurzel(name, hoehe, abstand_l=0.35, abstand_r=0.35):
    """abstand = Lücke zwischen Spindseite und lokalem x = 0 der Gruppe; Wandmöbel flacher als der Spind dürfen nah heran"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    r = gruppe('raum-' + name, wandZ=WAND_Z, hoehe=hoehe, spindTiefe=0.5, gespeichertFuerSpindbreite=0.9,
               hinweis='Gruppen links/rechts: x = ∓(Spindbreite/2 + abstand); feststehend bleibt stehen')
    fest = gruppe('feststehend', r)
    links = gruppe('links', r, -(SPIND_HALB + abstand_l), anker='links', abstand=abstand_l)
    rechts = gruppe('rechts', r, SPIND_HALB + abstand_r, anker='rechts', abstand=abstand_r)
    return r, fest, links, rechts

def boden_und_wand(fest, boden_m, wand_m, hoehe, boden_skala, wand_skala, wand_v0=0.0, wand_bis=None, oben_m=None):
    t = Teil('boden'); flaeche(t, [(-BREITE / 2, 0, WAND_Z), (-BREITE / 2, 0, 9), (BREITE / 2, 0, 9), (BREITE / 2, 0, WAND_Z)], boden_m, boden_skala); objekt(t, fest)
    t = Teil('rueckwand')
    bis = wand_bis or hoehe
    flaeche(t, [(-BREITE / 2, 0, WAND_Z), (BREITE / 2, 0, WAND_Z), (BREITE / 2, bis, WAND_Z), (-BREITE / 2, bis, WAND_Z)], wand_m, wand_skala, (0, wand_v0, 0))
    if oben_m: flaeche(t, [(-BREITE / 2, bis, WAND_Z), (BREITE / 2, bis, WAND_Z), (BREITE / 2, hoehe, WAND_Z), (-BREITE / 2, hoehe, WAND_Z)], oben_m, 1.0)
    objekt(t, fest)

def seitenwand(gr, x, hoehe, m, skala, unten_m=None, bis=None, v0=0.0, oben_m=None, tiefe=7.0):
    """Linke Seitenwand (einseitig, zeigt nach +x) bei lokalem x"""
    t = Teil('seitenwand')
    b = bis or hoehe
    flaeche(t, [(x, 0, 9 - tiefe + WAND_Z), (x, 0, WAND_Z), (x, b, WAND_Z), (x, b, 9 - tiefe + WAND_Z)][::-1], m, skala, (0, v0, 0))
    if oben_m: flaeche(t, [(x, b, 9 - tiefe + WAND_Z), (x, b, WAND_Z), (x, hoehe, WAND_Z), (x, hoehe, 9 - tiefe + WAND_Z)][::-1], oben_m, 1.0)
    objekt(t, gr)

def bogenhanf(t, S, x, z, hoch=0.9, topf_r=0.16, seed=3):
    """Bogenhanf (Sansevieria) im Pflanzgefäß: aufrechte, leicht gedrehte Blätter mit V-Querschnitt"""
    drehkoerper(t, x, z, [(0, 0), (topf_r * .86, 0), (topf_r * .9, .01), (topf_r, topf_r * 2.1), (topf_r * .93, topf_r * 2.1), (topf_r * .9, topf_r * 1.95), (0, topf_r * 1.95)], S['beton_topf'], 40)
    drehkoerper(t, x, z, [(0, topf_r * 1.94), (topf_r * .9, topf_r * 1.94)], S['erde'], 40, deckel=False)
    rnd = random.Random(seed); y0 = topf_r * 1.93
    for i in range(14):
        a = rnd.uniform(0, 2 * math.pi); r0 = rnd.uniform(0, topf_r * .55); h = hoch * rnd.uniform(.55, 1.0); bw = rnd.uniform(.035, .055)
        neig = rnd.uniform(.02, .18); dreh = rnd.uniform(-.6, .6)
        bx, bz = x + r0 * math.cos(a), z + r0 * math.sin(a)
        def bau(bx=bx, bz=bz, h=h, bw=bw, neig=neig, dreh=dreh, a=a):
            seg = 10; reihen = []
            for k in range(seg + 1):
                s = k / seg; breite = bw * (math.sin(math.pi * min(1, s * 1.15 + .08)) ** .55 if s < 1 else 0.001)
                w = a + dreh * s; nx, nz = math.cos(w), math.sin(w)
                px, pz = bx + math.cos(a) * neig * h * s * s, bz + math.sin(a) * neig * h * s * s
                tx, tz = -nz, nx
                reihen.append([t.bm.verts.new((px + tx * breite / 2 * q, y0 + h * s, pz + tz * breite / 2 * q + 0)) if q != 0 else
                               t.bm.verts.new((px + nx * breite * .18, y0 + h * s, pz + nz * breite * .18)) for q in (-1, 0, 1)])
            for k in range(seg):
                for j in range(2):
                    f = t.bm.faces.new((reihen[k][j], reihen[k][j + 1], reihen[k + 1][j + 1], reihen[k + 1][j]))
                    for l, (uu, vv) in zip(f.loops, ((j / 2, k / seg), ((j + 1) / 2, k / seg), ((j + 1) / 2, (k + 1) / seg), (j / 2, (k + 1) / seg))):
                        l[t.uv].uv = (uu, vv)
        fs = t.neu(bau)
        for f in fs: f.smooth = True
        t.setzen(fs, S['blatt'], uv=False)

def sitzbank(t, S, holz, x0, x1, z0, tief=0.35, hoch=0.45):
    """Umkleidebank: Gestell 30 × 30 mm schwarz, drei Lattenleisten Buche/Eiche 90 × 22 mm"""
    for x in (x0 + 0.06, x1 - 0.06):
        for z in (z0 + 0.03, z0 + tief - 0.03):
            kasten(t, x - .015, x + .015, 0.012, hoch - .022, z - .015, z + .015, S['schwarz'], .002)
            drehkoerper(t, x, z, [(0, 0), (.014, 0), (.014, .012), (0, .012)], S['gummi'], 16)
        kasten(t, x - .015, x + .015, hoch - .052, hoch - .022, z0 + .015, z0 + tief - .015, S['schwarz'], .002)
        kasten(t, x - .015, x + .015, .12, .15, z0 + .015, z0 + tief - .015, S['schwarz'], .002)
    for z in (z0 + 0.03, z0 + tief - 0.03):
        kasten(t, x0 + .075, x1 - .075, hoch - .052, hoch - .022, z - .012, z + .012, S['schwarz'], .002)
    for k in range(3):
        zz = z0 + 0.025 + k * (tief - 0.05) / 3
        kasten(t, x0, x1, hoch - .022, hoch, zz + .004, zz + (tief - 0.05) / 3 - .004, holz, .004, 3)

def oberlicht(t, S, x0, x1, y0, y1, rahmen, sprossen=(), riegel=()):
    """Fensterelement auf der Rückwand (die Rückwand bleibt eine Fläche, damit die Gruppen frei verschiebbar sind):
    Blendrahmen 40 mm, Flügelrahmen, Milchglas mit Tageslicht, Fensterbank; sprossen/riegel = x- bzw. y-Lagen"""
    z0 = WAND_Z
    for a, b in ((x0 - .04, x0), (x1, x1 + .04)) + tuple((x - .02, x + .02) for x in sprossen):
        kasten(t, a, b, y0 - .04, y1 + .04, z0, z0 + .06, rahmen, .003)
    for a, b in ((y0 - .04, y0), (y1, y1 + .04)) + tuple((y - .02, y + .02) for y in riegel):
        kasten(t, x0, x1, a, b, z0, z0 + .06, rahmen, .003)
    kasten(t, x0, x1, y0, y1, z0 + .022, z0 + .03, S['glas'])
    kasten(t, x0 - .07, x1 + .07, y0 - .065, y0 - .04, z0, z0 + .12, S['weiss'], .003)


def wand_streifen(fest, m, y0, y1, skala, v0=0.0, name='rueckwand'):
    t = Teil(name)
    flaeche(t, [(-BREITE / 2, y0, WAND_Z), (BREITE / 2, y0, WAND_Z), (BREITE / 2, y1, WAND_Z), (-BREITE / 2, y1, WAND_Z)], m, skala, (0, v0, 0))
    objekt(t, fest)

def umkleide():
    H = 3.0
    r, fest, links, rechts = wurzel('umkleide', H, 0.15, 0.15)
    S = grundstoffe()
    fliese = werkstoff('Wandfliese Salbei 7,5 × 30', karten=tex_fliesen('wandfliese', 2048, 16, 4, 2.0, 1.2, (0.64, 0.70, 0.62), (0.88, 0.88, 0.85), 0.018, 5,
                                                                   rau=(0.16, 0.8), tiefe_mm=1.2, kante_mm=1.8), normal=0.8)
    terrazzo = werkstoff('Terrazzo hell', karten=tex_terrazzo('terrazzo', 2048, 1.2, 9), normal=0.5)
    putz = werkstoff('Wandfarbe Warmweiß', karten=tex_putz('putz_umkleide', 1024, 1.0, (0.94, 0.92, 0.88), 12, rau=0.92, relief=0.35))
    eiche = eiche_werkstoff()
    bernstein = werkstoff('Braunglas', lin('#7A3F17'), 0.15)
    boden_und_wand(fest, terrazzo, fliese, H, 1.2, 1.2, 0.0, 1.2, putz)
    t = Teil('fliesenabschluss')
    kasten(t, -BREITE / 2, BREITE / 2, 1.2, 1.21, WAND_Z, WAND_Z + 0.008, S['messing'], 0.002)
    objekt(t, fest)
    # links: Seitenwand, Eichenbank mit Korb und Handtüchern, Garderobenleiste mit Jacken, Kugelleuchte, Bogenhanf
    SX = -2.6
    seitenwand(links, SX, H, fliese, 1.2, bis=1.2, oben_m=putz)
    t = Teil('links-garderobe')
    kasten(t, SX, SX + 0.008, 1.2, 1.21, WAND_Z, WAND_Z + 7, S['messing'], 0.002)
    sitzbank(t, S, eiche, -1.8, -0.2, WAND_Z + 0.04, tief=0.38)
    korb(t, S, -1.0, WAND_Z + 0.24, 0.19, 0.24, [(0, 0, 'frottee_weiss'), (0, 0.075, 'frottee_salbei')])
    for k, m in enumerate(('frottee_salbei', 'frottee_weiss', 'frottee_weiss')):
        kasten(t, -0.62, -0.3, 0.45 + k * 0.04, 0.45 + (k + 1) * 0.04 - 0.002, WAND_Z + 0.1, WAND_Z + 0.36, S[m], 0.016, 3)
    kasten(t, -1.85, -0.15, 1.62, 1.7, WAND_Z, WAND_Z + 0.022, eiche, 0.004, 3)
    for x in (-1.65, -1.3, -0.95, -0.6, -0.3):
        stab(t, (x, 1.66, WAND_Z + 0.022), (x, 1.66, WAND_Z + 0.085), 0.011, eiche, 16)
        kugel(t, x, 1.66, WAND_Z + 0.092, 0.016, eiche, 20)
    wandleuchte_kugel(t, S, -1.0, 2.05, WAND_Z)
    bogenhanf_topf(t, S, S['ton_terrakotta'], -2.15, WAND_Z + 0.26, 1.05, 0.17, 3)
    objekt(t, links)
    jacke(links, S, 'warn', -1.3, 1.672 - 0.0745, WAND_Z + 0.06)
    jacke(links, S, 'dunkel', -0.6, 1.672 - 0.0745, WAND_Z + 0.06, dreh=4)
    # rechts: Wandkonsole mit Pflegeflaschen und Eukalyptus, Bogenspiegel, Hocker, Paradiesvogel, Handtuchstange
    t = Teil('rechts-konsole')
    wandbord(t, eiche, 0.02, 0.78, 0.95, WAND_Z, 0.26)
    bogenspiegel(t, S, 0.4, 1.12, WAND_Z, 0.5, 1.0)
    for x, s in ((0.12, 0.62), (0.2, 0.55)):
        vase(t, 'flasche', bernstein, x, 0.95, WAND_Z + 0.12, s)
        stab(t, (x, 0.95 + 0.31 * s, WAND_Z + 0.12), (x, 0.95 + 0.31 * s + 0.04, WAND_Z + 0.12), 0.006, S['schwarz'], 10)
        kasten(t, x - 0.006, x + 0.025, 0.95 + 0.31 * s + 0.032, 0.95 + 0.31 * s + 0.044, WAND_Z + 0.114, WAND_Z + 0.126, S['schwarz'], 0.003)
    vase(t, 'knospe', S['ton_creme'], 0.66, 0.95, WAND_Z + 0.13, 1.1)
    zweig(t, S, 0.66, 0.95 + 0.2, WAND_Z + 0.13, 0.32, 18, 30, 4)
    zweig(t, S, 0.66, 0.95 + 0.2, WAND_Z + 0.13, 0.26, 22, 200, 5)
    stab(t, (0.38, 1.005, WAND_Z + 0.14), (0.56, 1.005, WAND_Z + 0.14), 0.05, S['frottee_weiss'], 24)
    hocker_drei(t, eiche, 0.4, WAND_Z + 0.32)
    paradiesvogel(t, S, S['lack'], 1.25, WAND_Z + 0.36, 1.6, 7, 0.21)
    for x in (1.85, 2.55): stab(t, (x, 1.45, WAND_Z), (x, 1.45, WAND_Z + 0.08), 0.008, S['messing'], 12)
    stab(t, (1.8, 1.45, WAND_Z + 0.08), (2.6, 1.45, WAND_Z + 0.08), 0.009, S['messing'], 12)
    for x0, x1, m in ((1.92, 2.22, 'frottee_salbei'), (2.26, 2.5, 'frottee_weiss')):
        kasten(t, x0, x1, 0.95, 1.46, WAND_Z + 0.07, WAND_Z + 0.095, S[m], 0.008, 2)
    objekt(t, rechts)
    return r

def werkstatt():
    H = 4.5
    r, fest, links, rechts = wurzel('werkstatt', H, 0.25, 0.25)
    S = grundstoffe()
    est = werkstoff('Estrich poliert', karten=tex_estrich('estrich_werk', 2048, (0.76, 0.76, 0.74), 31, rau=0.3), normal=0.4)
    petrol = werkstoff('Wandfarbe Petrol', karten=tex_putz('putz_werk', 1024, 1.0, (0.20, 0.32, 0.36), 14, rau=0.85, relief=0.4))
    zg = tex_ziegel('ziegel', 2048, 17)
    ziegel = werkstoff('Ziegel weiß gestrichen', karten=zg, normal=0.9, skala=(1.0, 0.972))
    birke = tex_birke_lochwand('lochwand')
    lochwand = werkstoff('Lochwand Birke', karten=(birke[0], None, birke[1]), rau=0.6, skala=0.4)
    eiche = eiche_werkstoff('Eiche Werkbank', 8)
    ocker = werkstoff('Lack Ocker', lin('#C99A45'), 0.35)
    blau = werkstoff('Lack Taubenblau', lin('#54718C'), 0.35)
    emaille = werkstoff('Emaille Salbei', lin('#7E9384'), 0.22)
    rost = werkstoff('Lack Terrakotta', lin('#B9694A'), 0.3)
    innen = werkstoff('Box innen', lin('#2A2B2D'), 0.8)
    t = Teil('boden'); flaeche(t, [(-BREITE / 2, 0, WAND_Z), (-BREITE / 2, 0, 9), (BREITE / 2, 0, 9), (BREITE / 2, 0, WAND_Z)], est, 2.0); objekt(t, fest)
    wand_streifen(fest, petrol, 0, 1.2, 1.0)
    wand_streifen(fest, ziegel, 1.2, H, (1.0, 0.972), 1.2, 'rueckwand-oben')
    t = Teil('leitung')
    rohr(t, [(-BREITE / 2, 3.3, WAND_Z + 0.04), (BREITE / 2, 3.3, WAND_Z + 0.04)], 0.016, S['schwarz'], 12)
    for x in np.arange(-7.5, 8, 1.25): kasten(t, x - 0.012, x + 0.012, 3.27, 3.33, WAND_Z, WAND_Z + 0.062, S['schwarz'], 0.004)
    objekt(t, fest)
    # links: Stütze in Ocker, Regal mit Stapelboxen, großer Bogenhanf
    seitenwand(links, -3.3, H, petrol, 1.0, bis=1.2, oben_m=ziegel)
    t = Teil('links-regal')
    cx, cz = -1.55, WAND_Z + 0.165
    for zz in (cz - 0.115, cz + 0.115): kasten(t, cx - 0.12, cx + 0.12, 0.02, H, zz - 0.007, zz + 0.007, ocker, 0.003)
    kasten(t, cx - 0.005, cx + 0.005, 0.02, H, cz - 0.11, cz + 0.11, ocker, 0.001)
    kasten(t, cx - 0.19, cx + 0.19, 0, 0.02, cz - 0.17, cz + 0.19, ocker, 0.004)
    x0, x1, z0, z1 = -1.2, -0.08, WAND_Z + 0.02, WAND_Z + 0.44
    for x in (x0, x1 - 0.03):
        for z in (z0, z1 - 0.03): kasten(t, x, x + 0.03, 0, 1.95, z, z + 0.03, S['schwarz'], 0.003)
    boeden = (0.1, 0.58, 1.06, 1.54, 1.95)
    for y in boeden: kasten(t, x0 - 0.01, x1 + 0.01, y - 0.025, y, z0 - 0.005, z1 + 0.005, eiche, 0.003)
    boxen = {0.1: ('ton_salbei', 'ton_salbei', 'ton_sand'), 0.58: ('rost', 'ocker'), 1.06: ('blau', 'ton_sand', 'ton_salbei'), 1.54: ('ocker',)}
    lack = {'rost': rost, 'ocker': ocker, 'blau': blau}
    for y, reihe in boxen.items():
        for k, m in enumerate(reihe):
            bx = x0 + 0.04 + k * 0.36; mm = lack.get(m) or S[m]
            kasten(t, bx, bx + 0.33, y, y + 0.22, z0 + 0.04, z1 - 0.01, mm, 0.022, 3)
            kasten(t, bx + 0.02, bx + 0.31, y + 0.215, y + 0.222, z0 + 0.06, z1 - 0.03, innen, 0.004)
            kasten(t, bx + 0.12, bx + 0.21, y + 0.14, y + 0.17, z1 - 0.012, z1 - 0.004, innen, 0.008)
    buecher(t, -0.42, 1.54, z0 + 0.22, ['#2F3B40', '#D9C8AE', '#B9694A', '#54718C'], liegend=False, seed=2)
    bei(t, -0.75, z0 + 0.2, lambda: bogenhanf_topf(t, S, S['ton_creme'], 0, 0, 0.42, 0.11, 6), 0, 1.54)
    bogenhanf_topf(t, S, S['ton_anthrazit'], -2.3, WAND_Z + 0.35, 1.15, 0.2, 9)
    objekt(t, links)
    # rechts: Werkbank, Lochwand aus Birke mit Werkzeug, zwei Emaille-Leuchten, Hocker, Rollwagen
    t = Teil('rechts-werkbank')
    x0, x1, z0, z1 = 0.1, 1.95, WAND_Z + 0.03, WAND_Z + 0.65
    kasten(t, x0, x1, 0.86, 0.9, z0, z1, eiche, 0.004, 3)
    kasten(t, x0 + 0.04, x1 - 0.04, 0.14, 0.165, z0 + 0.03, z1 - 0.03, eiche, 0.003)
    for x in (x0 + 0.04, x1 - 0.04):
        for z in (z0 + 0.04, z1 - 0.04): kasten(t, x - 0.022, x + 0.022, 0, 0.86, z - 0.022, z + 0.022, S['schwarz'], 0.004)
        kasten(t, x - 0.02, x + 0.02, 0.8, 0.84, z0 + 0.04, z1 - 0.04, S['schwarz'], 0.003)
    sx0, sx1 = x1 - 0.66, x1 - 0.08
    kasten(t, sx0, sx1, 0.17, 0.84, z0 + 0.06, z1 - 0.03, blau, 0.006)
    for k in range(4):
        y0 = 0.19 + k * 0.162
        kasten(t, sx0 + 0.012, sx1 - 0.012, y0, y0 + 0.152, z1 - 0.03, z1 - 0.012, blau, 0.006)
        kugel(t, (sx0 + sx1) / 2, y0 + 0.11, z1 - 0.002, 0.014, S['messing'], 16)
    LW = WAND_Z + 0.03
    for x in (x0 + 0.1, x1 - 0.1):
        for y in (1.1, 1.85): stab(t, (x, y, WAND_Z), (x, y, LW), 0.01, S['messing'], 10)
    kasten(t, x0 + 0.04, x1 - 0.04, 1.02, 1.93, LW, LW + 0.018, lochwand, 0.003, skala=0.4, ursprung=(x0 + 0.04, 1.02, 0))
    v = LW + 0.018
    stab(t, (0.4, 1.24, v + 0.012), (0.4, 1.6, v + 0.012), 0.012, eiche, 14)                                 # Hammer
    kasten(t, 0.33, 0.47, 1.6, 1.645, v + 0.002, v + 0.032, S['schwarz'], 0.006)
    stab(t, (0.4, 1.66, v), (0.4, 1.66, v + 0.03), 0.004, S['edelstahl'], 8)
    for k, m in enumerate((ocker, rost, blau)):                                                             # Schraubendreher
        xx = 0.58 + k * 0.075
        stab(t, (xx, 1.3 - k * 0.03, v + 0.03), (xx, 1.46, v + 0.03), 0.0035, S['edelstahl'], 8)
        drehkoerper(t, xx, v + 0.03, [(0, 1.46), (0.014, 1.46), (0.016, 1.5), (0.015, 1.57), (0.01, 1.585), (0, 1.585)], m, 16)
        stab(t, (xx, 1.59, v), (xx, 1.59, v + 0.04), 0.003, S['edelstahl'], 6)
    stab(t, (0.86, 1.62, v + 0.02), (0.84, 1.36, v + 0.02), 0.009, rost, 10)                                # Zange
    stab(t, (0.9, 1.62, v + 0.02), (0.92, 1.36, v + 0.02), 0.009, rost, 10)
    kasten(t, 0.85, 0.91, 1.62, 1.7, v + 0.01, v + 0.03, S['edelstahl'], 0.008)
    for k in range(5):                                                                                       # Schlüssel
        xx = 1.04 + k * 0.05; ll = 0.16 + k * 0.025
        kasten(t, xx - 0.009, xx + 0.009, 1.66 - ll, 1.66, v + 0.004, v + 0.01, S['edelstahl'], 0.004)
        drehkoerper(t, xx, v + 0.007, [(0, 1.655), (0.018, 1.655), (0.018, 1.675), (0, 1.675)], S['edelstahl'], 12)
    stab(t, (1.4, 1.78, v + 0.02), (1.6, 1.78, v + 0.02), 0.016, eiche, 14)                                 # Zugsäge
    kasten(t, 1.6, 1.9, 1.745, 1.8, v + 0.017, v + 0.022, S['edelstahl'], 0.002)
    kasten(t, 1.48, 1.6, 1.36, 1.46, v + 0.002, v + 0.05, ocker, 0.02, 3)                                    # Bandmaß
    kasten(t, 1.7, 1.9, 1.2, 1.6, v, v + 0.008, eiche, 0.003)                                               # Winkel
    kasten(t, 1.7, 1.73, 1.2, 1.6, v + 0.008, v + 0.016, S['edelstahl'], 0.002)
    def kiste():
        kasten(t, -0.2, 0.2, 0, 0.16, -0.11, 0.11, rost, 0.02, 3)
        stab(t, (-0.1, 0.19, 0), (0.1, 0.19, 0), 0.008, S['schwarz'], 10)
        for x in (-0.1, 0.1): stab(t, (x, 0.16, 0), (x, 0.19, 0), 0.006, S['schwarz'], 8)
    bei(t, 0.55, z0 + 0.3, kiste, -6, 0.9)
    vase(t, 'zylinder', S['ton_creme'], 1.12, 0.9, z0 + 0.15, 0.45)
    for k in range(5): stab(t, (1.12, 0.92, z0 + 0.15), (1.12 + 0.015 * (k - 2), 1.13 + 0.01 * k, z0 + 0.15 + 0.01 * (k % 2)), 0.004, (ocker, S['schwarz'], eiche, rost, blau)[k], 8)
    buecher(t, 1.4, 0.9, z0 + 0.28, ['#D9C8AE', '#2F3B40', '#7A7B55'], seed=4)
    objekt(t, rechts)
    t = Teil('rechts-leuchten')
    for x in (0.65, 1.5): kuppelleuchte(t, S, emaille, x, 2.0, WAND_Z + 0.36, H, 0.21)
    drehhocker(t, S, eiche, 0.95, WAND_Z + 0.95)
    rollwagen(t, S, rost, 2.45, WAND_Z + 0.45, 20)
    vase(t, 'schale', S['ton_sand'], 2.45, 0.392, WAND_Z + 0.45, 0.9)
    bei(t, 2.45, WAND_Z + 0.45, lambda: bogenhanf_topf(t, S, S['ton_creme'], 0, 0, 0.34, 0.09, 12), 0, 0.692)
    objekt(t, rechts)
    return r

def buero():
    H = 2.8
    r, fest, links, rechts = wurzel('buero', H, 0.15, 0.1)
    S = grundstoffe()
    fg = werkstoff('Fischgrät Eiche', karten=tex_fischgraet('fischgraet', 2048, 21), normal=0.6)
    putz = werkstoff('Wandfarbe Greige', karten=tex_putz('putz_buero', 1024, 1.0, (0.88, 0.85, 0.80), 15, rau=0.92, relief=0.35))
    eiche = eiche_werkstoff('Eiche hell', 6)
    fk = tex_filz('filz'); filz = werkstoff('Akustikfilz', karten=(fk[0], None, fk[1]), rau=0.98)
    teppich = werkstoff('Wollteppich Hafer', lin('#E4DACA'), 1.0)
    glanz_terra = werkstoff('Lack Terrakotta glänzend', lin('#C1714F'), 0.18)
    schale_terra = werkstoff('Schale Terrakotta', lin('#C0704E'), 0.5)
    schale_sand = werkstoff('Schale Sand', lin('#DCCDB6'), 0.5)
    druck = werkstoff('Kunstdruck Bögen', karten=(tex_kunst('druck_buero', [
        ('rechteck', (0.0, 0.0, 1.0, 0.36), (0.89, 0.84, 0.76)),
        ('bogen', (0.34, 0.14, 0.38, 0.6), (0.76, 0.45, 0.32)),
        ('bogen', (0.7, 0.14, 0.24, 0.36), (0.60, 0.65, 0.55)),
        ('kreis', (0.7, 0.75, 0.11), (0.86, 0.67, 0.38)),
        ('rechteck', (0.12, 0.135, 0.88, 0.145), (0.24, 0.24, 0.25))]),), rau=0.85)
    boden_und_wand(fest, fg, putz, H, 0.84, 1.0)
    t = Teil('sockelleiste')
    strang(t, [(WAND_Z, 0), (WAND_Z + 0.014, 0), (WAND_Z + 0.014, 0.055), (WAND_Z + 0.01, 0.06), (WAND_Z, 0.06)], -BREITE / 2, BREITE / 2, putz)
    objekt(t, fest)
    SX = -2.8
    seitenwand(links, SX, H, putz, 1.0)
    t = Teil('links-essplatz')
    for a, b, c, d in ((1.5, 2.9, 0.85, 0.9), (1.5, 2.9, 2.35, 2.4), (1.5, 1.55, 0.9, 2.35), (2.85, 2.9, 0.9, 2.35)):
        kasten(t, SX - 0.02, SX + 0.05, c, d, WAND_Z + a, WAND_Z + b, S['schwarz'], 0.004)
    kasten(t, SX - 0.06, SX - 0.05, 0.9, 2.35, WAND_Z + 1.55, WAND_Z + 2.85, S['glas'])
    kasten(t, SX, SX + 0.09, 0.82, 0.85, WAND_Z + 1.45, WAND_Z + 2.95, S['lack'], 0.004)
    px0, px1 = -2.3, -0.4
    kasten(t, px0, px1, 0.06, 2.5, WAND_Z, WAND_Z + 0.012, filz, 0.002, skala=0.5)
    for k in range(int((px1 - px0) / 0.04)):
        x = px0 + 0.0065 + k * 0.04
        kasten(t, x, x + 0.027, 0.06, 2.5, WAND_Z + 0.012, WAND_Z + 0.034, eiche, 0.002)
    tx, tz = -1.15, WAND_Z + 0.78
    drehkoerper(t, tx, tz, [(0, 0), (0.85, 0), (0.86, 0.004), (0.85, 0.009), (0, 0.009)], teppich, 96)
    tulpentisch(t, S, S['travertin'], tx, tz, 0.42)
    schalenstuhl(t, S, schale_terra, eiche, tx - 0.6, tz + 0.04, 78)
    schalenstuhl(t, S, schale_sand, eiche, tx + 0.6, tz + 0.1, -95)
    vase(t, 'bauch', S['ton_creme'], tx - 0.08, 0.72, tz - 0.06, 0.6)
    pampas(t, S, tx - 0.08, 0.72 + 0.2, tz - 0.06, 0.46, 21, 7, 0.45)
    for dx, dz in ((0.16, 0.12), (0.24, -0.02)):
        drehkoerper(t, tx + dx, tz + dz, [(0, 0), (0.03, 0), (0.038, 0.01), (0.04, 0.085), (0.036, 0.088), (0, 0.084)], S['ton_sand'], 24, y0=0.72)
    papierleuchte(t, S, tx, 1.68, tz, H, 0.27)
    objekt(t, links)
    t = Teil('rechts-sideboard')
    sideboard(t, S, eiche, 0.1, 1.6, WAND_Z)
    pilzleuchte(t, S, glanz_terra, 0.3, 0.68, WAND_Z + 0.24)
    buecher(t, 0.6, 0.68, WAND_Z + 0.25, ['#D9C8AE', '#54718C', '#EEE8DC'], seed=3)
    kugel(t, 0.58, 0.68 + 0.085, WAND_Z + 0.25, 0.045, S['ton_anthrazit'], 32)
    bei(t, 1.0, WAND_Z + 0.115, lambda: kunstdruck(t, S, druck, -0.3, 0.3, 0, 0.8, -0.02, eiche), 0, 0.68, -7)
    vase(t, 'mond', S['ton_sand'], 1.42, 0.68, WAND_Z + 0.25, 1.0)
    zweig(t, S, 1.42, 0.68 + 0.27, WAND_Z + 0.25, 0.42, 20, 160, 6)
    zweig(t, S, 1.42, 0.68 + 0.27, WAND_Z + 0.25, 0.36, 25, 20, 7)
    zweig(t, S, 1.42, 0.68 + 0.27, WAND_Z + 0.25, 0.3, 15, 270, 9)
    sessel_rund(t, S, 2.4, WAND_Z + 0.78, -25)
    beistelltisch_stein(t, S, 1.86, WAND_Z + 0.85, 0.22, 0.46)
    vase(t, 'knospe', S['ton_terrakotta'], 1.86, 0.46, WAND_Z + 0.85, 0.9)
    bogenleuchte(t, S, S['travertin'], 3.05, WAND_Z + 0.32, 0, 0.75, 1.3)
    paradiesvogel(t, S, S['ton_creme'], 3.75, WAND_Z + 0.4, 1.7, 8, 0.22)
    objekt(t, rechts)
    return r

def beton():
    H = 3.5
    r, fest, links, rechts = wurzel('beton', H, 0.2, 0.15)
    S = grundstoffe()
    wand = werkstoff('Sichtbeton glatt', karten=tex_beton_weich('beton_glatt', 2048, 41), normal=0.8)
    mz = werkstoff('Mikrozement', karten=tex_estrich('mikrozement', 2048, (0.80, 0.77, 0.72), 44, rau=0.5), normal=0.3)
    eiche = eiche_werkstoff('Eiche massiv', 12)
    druck = werkstoff('Kunstdruck Formen', karten=(tex_kunst('druck_beton', [
        ('kreis', (0.42, 0.58, 0.3), (0.80, 0.62, 0.36)),
        ('rechteck', (0.5, 0.12, 0.86, 0.5), (0.33, 0.44, 0.52)),
        ('ring', (0.62, 0.64, 0.22, 0.012), (0.18, 0.18, 0.19)),
        ('rechteck', (0.14, 0.2, 0.5, 0.21), (0.18, 0.18, 0.19))], papier=(0.94, 0.92, 0.87)),), rau=0.85)
    boden_und_wand(fest, mz, wand, H, 2.0, 2.5)
    # links: Stahlfenster, Eichenbank mit Keramik, Bodenvase mit Pampas
    t = Teil('links-fenster')
    fx0, fx1, fy0, fy1 = -2.4, -0.85, 0.5, 2.95
    oberlicht(t, S, fx0, fx1, fy0, fy1, S['schwarz'], sprossen=((fx0 + fx1) / 2,), riegel=(fy0 + (fy1 - fy0) * 0.62,))
    bx0, bx1 = -2.3, -0.95
    kasten(t, bx0, bx1, 0.4, 0.46, WAND_Z + 0.05, WAND_Z + 0.45, eiche, 0.008, 3)
    for x in (bx0 + 0.1, bx1 - 0.1): kasten(t, x - 0.007, x + 0.007, 0, 0.4, WAND_Z + 0.08, WAND_Z + 0.42, S['schwarz'], 0.002)
    buecher(t, -2.0, 0.46, WAND_Z + 0.25, ['#2F3B40', '#D9C8AE', '#C1714F'], seed=5)
    vase(t, 'schale', S['ton_anthrazit'], -1.6, 0.46, WAND_Z + 0.24, 1.0)
    for k, (dx, art, m, s) in enumerate(((0, 'knospe', 'ton_creme', 1.2), (0.09, 'flasche', 'ton_sand', 0.9), (0.17, 'knospe', 'ton_rosa', 0.9))):
        vase(t, art, S[m], -1.3 + dx, 0.46, WAND_Z + 0.24, s)
    vase(t, 'bauch', S['ton_terrakotta'], -0.3, 0, WAND_Z + 0.26, 1.55)
    pampas(t, S, -0.3, 0.55, WAND_Z + 0.26, 1.15, 13, 11, 0.32)
    paradiesvogel(t, S, S['ton_creme'], -3.0, WAND_Z + 0.4, 1.8, 3, 0.22)
    objekt(t, links)
    # rechts: Eichenbord mit Keramik, Bouclé-Sessel, Travertin-Tisch, großer Druck, Hocker, Paradiesvogel
    t = Teil('rechts-lounge')
    wandbord(t, eiche, 0.08, 1.35, 1.4, WAND_Z, 0.24)
    vase(t, 'mond', S['ton_creme'], 0.3, 1.4, WAND_Z + 0.12, 0.9)
    buecher(t, 0.6, 1.4, WAND_Z + 0.12, ['#C1714F', '#D9C8AE', '#2F3B40', '#9EAB90'], liegend=False, seed=7)
    vase(t, 'knospe', S['ton_rosa'], 0.95, 1.4, WAND_Z + 0.12, 1.0)
    vase(t, 'zylinder', S['ton_anthrazit'], 1.15, 1.4, WAND_Z + 0.12, 0.6)
    zweig(t, S, 1.15, 1.4 + 0.22, WAND_Z + 0.12, 0.34, 22, 120, 8)
    sessel_rund(t, S, 0.98, WAND_Z + 0.8, -18)
    beistelltisch_stein(t, S, 0.3, WAND_Z + 0.5, 0.2, 0.42)
    buecher(t, 0.28, 0.42, WAND_Z + 0.5, ['#EEE8DC', '#54718C'], seed=9)
    vase(t, 'knospe', S['ton_terrakotta'], 0.38, 0.42 + 0.05, WAND_Z + 0.46, 0.8)
    kunstdruck(t, S, druck, 1.75, 2.75, 0.95, 2.25, WAND_Z, S['schwarz'], rand=0.08)
    hocker_drei(t, eiche, 2.25, WAND_Z + 0.55)
    vase(t, 'schale', S['ton_salbei'], 2.25, 0.45, WAND_Z + 0.55, 0.8)
    paradiesvogel(t, S, S['ton_anthrazit'], 3.2, WAND_Z + 0.4, 1.75, 5, 0.22)
    objekt(t, rechts)
    return r

# ---------- 7. Schreiben ----------
BAU = {'umkleide': umkleide, 'werkstatt': werkstatt, 'buero': buero, 'beton': beton}
for name in RAEUME:
    BUCH.clear()
    r = BAU[name]()
    pfad = os.path.join(ZIEL, f'raum-{name}-roh.glb')
    bpy.ops.export_scene.gltf(filepath=pfad, export_format='GLB', export_extras=True, export_yup=True, export_apply=False,
                              export_texcoords=True, export_normals=True, export_materials='EXPORT', export_animations=False,
                              export_image_format='AUTO')
    n = sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH')
    print(f'Raum {name}: {n} Ecken, {len(bpy.data.images)} Bilder → {pfad}')
