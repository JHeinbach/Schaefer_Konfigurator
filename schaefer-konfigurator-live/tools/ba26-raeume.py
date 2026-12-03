# =====================================================================
# SCHÄFER Konfigurator Live – Räume für den Kleiderspind BA26
# ---------------------------------------------------------------------
# Vier Räume im menschlichen Maßstab, passend zu den Umgebungen der Seite (room-scenes.js):
#   umkleide    Wandfliesen 60 × 30 cm bis 2,10 m, Bodenfliesen 30 × 30 cm R10, Garderobenleiste, Sitzbank, Spiegel, Oberlicht
#   werkstatt   Epoxidboden mit Gehwegmarkierung, Trapezblechwand, Stahlstütze mit Anfahrschutz, Feuerlöscher, Werkbank, Lochwand
#   buero       Personalraum: Eichenboden, Akustikpaneel aus Eichenlamellen, Bistrotisch mit Stühlen, Sideboard, Wanduhr, Bild
#   beton       Sichtbeton mit Schalungsstößen und Ankerlöchern, geschliffener Estrich, Stahlfenster, Sitzbank, Regal
# Raumhülle, Einbauten und Fliesen sind echte Geometrie mit kachelbaren PBR-Karten, die dieses Skript selbst berechnet
# (Laminat und Estrich: Poly Haven CC0 aus public/assets/materials/rooms). Ausstattung, die von Hand gemacht wirken soll
# (Pflanzen, Stühle, Sessel, Uhr, Regal, Werkzeugwagen, Sackkarre, Kisten, Stiefel, Leuchten), sind Poly-Haven-Modelle (CC0,
# echte Größe; Liste POLYHAVEN), vorher geholt mit: node tools/polyhaven-holen.mjs <zielordner>/polyhaven
# (Jakob, 03.12.2026: „maximal hochqualitativ und detailreich … sinnvolle pieces“). Schwere Teile werden ausgedünnt.
#
# Aufbau jeder Datei (glTF: Y oben, Vorderseite +Z, Meter; Ursprung = Boden unter der Mitte der Spindrückseite):
#   raum-<name>          Wurzel; extras: wandZ (Vorderfläche der Rückwand, −0,30 m), hoehe, spindTiefe
#     ├─ feststehend      Boden und Rückwand (16 m breit), Sockelleiste – bleiben stehen
#     ├─ links            Ausstattung links vom Spind; Ursprung = rechte Kante der Gruppe
#     └─ rechts           Ausstattung rechts vom Spind; Ursprung = linke Kante der Gruppe
#   Gruppen „links“/„rechts“ tragen extras { anker, abstand }: x = ∓(Spindbreite / 2 + abstand). Gespeichert sind sie für
#   900 mm Spindbreite (3 × 300). Vor dem Spind bleibt der Boden frei (Türen öffnen 100°, Sitzbank ragt 55 cm vor).
# Inhalt
#   1. Aufruf  2. Koordinaten, Geometrie-Bausteine  3. Texturen (numpy)  4. Werkstoffe  5. Räume  6. Schreiben
# Aufruf: Blender -b --python tools/ba26-raeume.py -- <zielordner> [umkleide,werkstatt,buero,beton]
#         (Poly-Haven-Modelle in <zielordner>/polyhaven, siehe oben)
# =====================================================================
import bpy, bmesh, math, sys, os, random
import numpy as np
from mathutils import Vector, Matrix

# ---------- 1. Aufruf ----------
ARGS = sys.argv[sys.argv.index('--') + 1:]
ZIEL = os.path.abspath(ARGS[0])
RAEUME = ARGS[1].split(',') if len(ARGS) > 1 else ['umkleide', 'werkstatt', 'buero', 'beton']
HIER = os.path.dirname(os.path.abspath(__file__))
TEXTUR_ORDNER = os.path.join(HIER, '..', 'public', 'assets', 'materials', 'rooms')
TMP = os.path.join(ZIEL, '_texturen'); os.makedirs(TMP, exist_ok=True)
WAND_Z = -0.30            # Vorderfläche der Rückwand: Spind (Rückseite −0,252) steht 48 mm davor
SPIND_HALB = 0.45         # gespeichert für 900 mm Spindbreite
BREITE = 16.0             # Boden und Rückwand
PH = os.path.join(ZIEL, 'polyhaven')
POLYHAVEN = ['potted_plant_02', 'potted_plant_04', 'wall_clock', 'rubber_boots', 'steel_frame_shelves_02', 'metal_tool_chest', 'tool_cart',
             'plastic_crate_03', 'cardboard_box_01', 'hand_truck', 'metal_toolbox', 'modern_arm_chair_01', 'dining_chair_02',
             'ceramic_vase_02', 'hanging_industrial_lamp']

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
        if skala is None: skala = tuple(m['skala']) if 'skala' in m else 1.0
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

def modell(eltern, name, x, y, z, dreh=0.0, nur=None, max_dreiecke=12000):
    """Poly-Haven-Modell (CC0, echte Größe) laden und bei glTF-Koordinaten (x, y, z) der Gruppe abstellen: x/z = Mitte der
    Grundfläche, y = Unterkante (Hängeleuchte: Deckenhöhe minus Leuchtenhöhe). dreh in Grad um die Hochachse
    (0 = Vorderseite zum Betrachter). nur = Muster für die Teile, die bleiben (Modelle mit mehreren Varianten)."""
    import glob, re
    datei = glob.glob(os.path.join(PH, name, '*_1k.gltf'))
    if not datei: raise SystemExit(f'Poly-Haven-Modell fehlt: {name} – erst node tools/polyhaven-holen.mjs {PH}')
    vor = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=datei[0])
    neu = [o for o in bpy.data.objects if o not in vor]
    for o in list(neu):   # Hilfskörper (Rig, Platzhalter) und nicht gewählte Varianten weg
        if o.type != 'MESH' or (nur and not re.search(nur, o.name)) or o.name.startswith('Icosphere'):
            if o.type == 'MESH' or o.type == 'ARMATURE': neu.remove(o); bpy.data.objects.remove(o)
    netze = [o for o in neu if o.type == 'MESH']
    for o in netze:
        for m in [m for m in o.modifiers if m.type == 'ARMATURE']: o.modifiers.remove(m)
        n = sum(len(p.vertices) - 2 for p in o.data.polygons)
        if n > max_dreiecke:   # ausdünnen: Erde, Sohlenprofil u. Ä. tragen kaum zum Bild bei
            d = o.modifiers.new('ausduennen', 'DECIMATE'); d.ratio = max_dreiecke / n
            bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=d.name)
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in netze for c in o.bound_box]
    mn = [min(p[i] for p in pts) for i in range(3)]; mx = [max(p[i] for p in pts) for i in range(3)]
    # Netze unter einen eigenen Halter (Ursprung = Mitte der Grundfläche), Import-Hilfsknoten weg
    innen = bpy.data.objects.new(name + '-mitte', None); bpy.context.scene.collection.objects.link(innen)
    for o in netze:
        w = o.matrix_world.copy(); o.parent = innen; o.matrix_parent_inverse = Matrix.Identity(4); o.matrix_basis = w
    for o in [o for o in neu if o.type != 'MESH' and o.name in bpy.data.objects]: bpy.data.objects.remove(o)
    innen.location = (-(mn[0] + mx[0]) / 2, -(mn[1] + mx[1]) / 2, -mn[2])
    aussen = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(aussen)
    innen.parent = aussen; aussen.parent = eltern
    aussen.location = (x, -z, y); aussen.rotation_euler = (0, 0, math.radians(dreh))
    return aussen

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

def tex_epoxid(name, n, seed):
    w = fbm(n, n, seed, ((180, .5), (60, .3), (14, .2))) - 0.5
    fl = rauschen(n, n, 0.8, seed + 2)
    farbe = srgb((0.50, 0.54, 0.53))[None, None] * (1 + 0.07 * w[..., None]) + (np.where(fl > 0.86, 0.05, 0) - np.where(fl < 0.12, 0.04, 0))[..., None]
    kratzer = np.clip(rauschen(n, n, 0.5, seed + 8) - 0.8, 0, 1) * 2
    return bild(name + '_farbe', farbe), bild(name + '_rau', 0.28 + 0.12 * (w + .5) + 0.2 * kratzer, False), \
        bild(name + '_nor', normalen(0.35 * fbm(n, n, seed + 3, ((2, .7), (6, .3)))), False)

def tex_sichtbeton(name, n, seed, groesse_m=2.5):
    """Sichtbeton: zwei Schaltafeln 2,50 × 1,25 m übereinander, Stöße als feine Grate, Ankerlöcher alle 62,5 cm, Lunker"""
    mm = groesse_m * 1000 / n
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    w = fbm(n, n, seed) - 0.5
    tafel = (y * mm // 1250).astype(int)
    ton = np.where(tafel % 2 == 0, 0.0, 0.035)
    flecken = glaetten((rauschen(n, n, 30, seed + 3) > 0.62).astype(np.float32), 25)
    basis = srgb((0.66, 0.66, 0.64))
    farbe = basis[None, None] * (1 + 0.09 * w[..., None] - ton[..., None] - 0.06 * flecken[..., None])
    lunker = rauschen(n, n, 0.7, seed + 5)
    lk = np.clip((lunker - 0.9) * 10, 0, 1)
    farbe *= (1 - 0.45 * lk)[..., None]
    h = -lk * 1.5 + 0.4 * fbm(n, n, seed + 6, ((1, .6), (4, .4)))
    # Stöße der Schalung: waagerecht alle 1,25 m, senkrecht am Rand (Kachel = 2,5 m breit)
    ly = (y * mm) % 1250; lx = (x * mm) % 2500
    stoss = np.minimum(np.minimum(ly, 1250 - ly), np.minimum(lx, 2500 - lx))
    grat = np.exp(-(stoss / 1.6) ** 2)
    h += grat * 0.9; farbe *= (1 - 0.08 * grat)[..., None]
    # Ankerlöcher: Ø 22 mm, Konus dunkel, heller Rand
    for ax in np.arange(312.5, 2500, 625):
        for ay in (312.5, 937.5, 1562.5, 2187.5):
            r = np.hypot(x * mm - ax, y * mm - ay)
            loch = np.clip((13 - r) / 2.5, 0, 1); rand = np.exp(-((r - 14) / 2.5) ** 2)
            farbe = farbe * (1 - 0.55 * loch)[..., None] + 0.05 * rand[..., None]
            h += -loch * 8 + rand * 0.3
    rau = 0.82 + 0.06 * w - 0.1 * flecken
    return bild(name + '_farbe', farbe), bild(name + '_rau', rau, False), bild(name + '_nor', normalen(h), False)

def tex_streifen(name, n=512):
    """Gelb-schwarze Warnmarkierung (45°)"""
    y, x = np.mgrid[0:n // 4, 0:n].astype(np.float32)
    s = ((x + y) // (n / 8)) % 2
    farbe = np.where(s[..., None] == 0, srgb((0.93, 0.71, 0.08))[None, None], srgb((0.09, 0.09, 0.09))[None, None])
    return bild(name + '_farbe', farbe)

def tex_lochwand(name, n=1024):
    """Werkzeuglochwand: Quadratloch 10 × 10 mm, Teilung 38 mm (Kachel 760 mm = 20 Löcher)"""
    mm = 760 / n
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    lx, ly = (x * mm) % 38, (y * mm) % 38
    loch = (np.abs(lx - 19) < 5) & (np.abs(ly - 19) < 5)
    farbe = np.where(loch[..., None], srgb((0.03, 0.03, 0.03))[None, None], srgb((0.24, 0.27, 0.29))[None, None])
    return bild(name + '_farbe', farbe), bild(name + '_nor', normalen(glaetten(np.where(loch, -3.0, 0.0), 0.8)), False)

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

def tex_bild(name):
    """Kunstdruck für den Rahmen: ruhige Linien auf Papier"""
    h, w = 1024, 768
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    papier = srgb((0.92, 0.90, 0.85))[None, None] * (1 + 0.02 * (fbm(h, w, 4) - 0.5))[..., None]
    farbe = papier.copy()
    for i in range(9):
        cx, cy, rx, ry = w * .52, h * .48, w * (.12 + i * .035), h * (.22 + i * .02)
        r = np.hypot((x - cx) / rx, (y - cy) / ry)
        linie = np.exp(-((r - 1) * rx / 2.2) ** 2) * (np.arctan2(y - cy, x - cx) > -2.4 + i * .1)
        ton = srgb((0.30, 0.40, 0.38)) if i % 3 else srgb((0.72, 0.45, 0.30))
        farbe = farbe * (1 - linie[..., None]) + ton[None, None] * linie[..., None]
    return bild(name + '_farbe', farbe)

def tex_filz(name, n=512):
    k = fbm(n, n, 21, ((0.8, .6), (2.5, .4)))
    return bild(name + '_farbe', srgb((0.24, 0.27, 0.25))[None, None] * (1 + 0.12 * (k[..., None] - .5))), bild(name + '_nor', normalen(k * 1.2), False)

def tex_datei(name, rolle, entsaettigen=False):
    img = bpy.data.images.load(os.path.join(TEXTUR_ORDNER, f'{name}_{rolle}.jpg'))
    if rolle != 'Diffuse': img.colorspace_settings.name = 'Non-Color'
    if entsaettigen:
        a = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)
        g = a[..., :3].mean(axis=2, keepdims=True); g = (g - g.mean()) * 0.45 + 0.60
        a[..., :3] = np.clip(g * srgb((0.98, 0.99, 1.0))[None, None], 0, 1)
        neu = bpy.data.images.new(name + '_ruhig', img.size[0], img.size[1]); neu.pixels.foreach_set(a.ravel())
        neu.filepath_raw = os.path.join(TMP, name + '_ruhig.png'); neu.file_format = 'PNG'; neu.save(); return neu
    return img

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
    return dict(
        edelstahl=werkstoff('Edelstahl gebürstet', lin('#B8BEC2'), 0.28, 1.0),
        alu=werkstoff('Aluminium eloxiert', lin('#C9CDD0'), 0.32, 1.0),
        schwarz=werkstoff('Stahl schwarz pulverbeschichtet', lin('#16171A'), 0.45),
        anthrazit=werkstoff('Stahl RAL 7016', lin('#383E42'), 0.42, 0.1),
        gummi=werkstoff('Gummi', lin('#1B1C1D'), 0.85),
        weiss=werkstoff('Weiß matt', lin('#ECECE7'), 0.6),
        glas=werkstoff('Milchglas Tageslicht', lin('#F4F7F8'), 0.4, leuchten=(lin('#EEF3F6'), 1.6)),
        spiegel=werkstoff('Spiegel', lin('#E9EEF0'), 0.02, 1.0),
        erde=werkstoff('Pflanzerde', lin('#3B342B'), 0.95),
        blatt=werkstoff('Blatt Bogenhanf', karten=(tex_blatt('blatt'),), rau=0.45, beidseitig=True),
        keramik=werkstoff('Keramik Sand', lin('#CDBBA3'), 0.55),
        beton_topf=werkstoff('Faserbeton', lin('#8E8E89'), 0.85),
        textil_salbei=werkstoff('Frottee Salbei', lin('#8E9C88'), 0.97),
        textil_weiss=werkstoff('Frottee Weiß', lin('#EEEDE8'), 0.97),
        rot=werkstoff('Feuerlöscher Rot', lin('#B0261E'), 0.3, 0.1),
    )

# ---------- 5. Räume ----------
def wurzel(name, hoehe):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    r = gruppe('raum-' + name, wandZ=WAND_Z, hoehe=hoehe, spindTiefe=0.5, gespeichertFuerSpindbreite=0.9,
               hinweis='Gruppen links/rechts: x = ∓(Spindbreite/2 + abstand); feststehend bleibt stehen')
    fest = gruppe('feststehend', r)
    links = gruppe('links', r, -(SPIND_HALB + 0.35), anker='links', abstand=0.35)
    rechts = gruppe('rechts', r, SPIND_HALB + 0.35, anker='rechts', abstand=0.35)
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

def umkleide():
    H = 3.0
    r, fest, links, rechts = wurzel('umkleide', H)
    S = grundstoffe()
    wf = werkstoff('Wandfliese glasiert 60 × 30', karten=tex_fliesen('wandfliese', 2048, 2, 4, 2.5, 1.2, (0.93, 0.94, 0.93), (0.80, 0.81, 0.80), 0.008, 5, rau=(0.08, 0.8), tiefe_mm=1.8, kante_mm=1.4), normal=1.0)
    bf = werkstoff('Bodenfliese Feinsteinzeug R10 30 × 30', karten=tex_fliesen('bodenfliese', 2048, 4, 4, 4, 1.2, (0.38, 0.39, 0.40), (0.25, 0.25, 0.25), 0.03, 9, rau=(0.55, 0.9), tiefe_mm=2.0, kante_mm=1.0, sprenkel=1.0))
    farbe = werkstoff('Wandfarbe Weiß', karten=tex_putz('putz_umkleide', 1024, 1.0, (0.92, 0.92, 0.90), 12))
    holz = werkstoff('Eiche geölt', karten=tex_holz('eiche', 1024, 256, 4), normal=0.5, skala=(0.9, 0.18))
    boden_und_wand(fest, bf, wf, H, 1.2, 1.2, 0.1, 2.1, farbe)
    # Sockelfliese 10 cm (Bodenfliese) und Abschlussprofil der Wandfliesen
    t = Teil('sockel-und-profil')
    kasten(t, -BREITE / 2, BREITE / 2, 0, 0.1, WAND_Z, WAND_Z + 0.009, bf, 0.0015, skala=1.2)
    kasten(t, -BREITE / 2, BREITE / 2, 2.1, 2.11, WAND_Z, WAND_Z + 0.011, S['alu'], 0.002)
    objekt(t, fest)
    # links: Seitenwand mit Fliesen, Garderobenleiste, Sitzbank, Handtücher, Spiegel, Oberlicht
    SX = -2.3
    seitenwand(links, SX, H, wf, 1.2, bis=2.1, v0=0.1, oben_m=farbe)
    t = Teil('links-ausbau')
    kasten(t, SX, SX + 0.009, 0, 0.1, WAND_Z, WAND_Z + 7, bf, 0.0015, skala=1.2)
    kasten(t, SX, SX + 0.011, 2.1, 2.11, WAND_Z, WAND_Z + 7, S['alu'], 0.002)
    kasten(t, -1.75, -0.25, 1.62, 1.74, WAND_Z, WAND_Z + 0.026, holz, 0.004, 3)
    for k in range(6):
        x = -1.6 + k * 0.24
        stab(t, (x, 1.68, WAND_Z + .026), (x, 1.68, WAND_Z + .09), .0055, S['edelstahl'])
        stab(t, (x, 1.68, WAND_Z + .09), (x, 1.735, WAND_Z + .1), .0055, S['edelstahl'])
        drehkoerper(t, x, WAND_Z + .1, [(0, 1.729), (.0085, 1.735), (.0085, 1.741), (0, 1.747)], S['edelstahl'], 16)
        drehkoerper(t, x, WAND_Z + .052, [(0, 1.62), (.0001, 1.62)], S['edelstahl'], 4, deckel=False)
    sitzbank(t, S, holz, -1.7, -0.3, WAND_Z + 0.06)
    for k, m in enumerate(('textil_weiss', 'textil_salbei', 'textil_weiss')):
        kasten(t, -1.55, -1.23, 0.45 + k * 0.045, 0.45 + (k + 1) * 0.045 - .002, WAND_Z + .14, WAND_Z + .38, S[m], 0.016, 3)
    drehkoerper(t, -0.55, WAND_Z + .25, [(0, .45), (.036, .45), (.037, .46), (.037, .67), (.03, .69), (.018, .70), (.018, .72), (0, .72)], S['edelstahl'], 32)
    # Spiegel an der Seitenwand
    kasten(t, SX, SX + 0.025, 1.15, 1.95, WAND_Z + 1.9, WAND_Z + 2.5, S['edelstahl'], 0.004)
    kasten(t, SX + 0.02, SX + 0.028, 1.17, 1.93, WAND_Z + 1.92, WAND_Z + 2.48, S['spiegel'], 0.001)
    oberlicht(t, S, -1.95, -0.65, 2.3, 2.75, S['alu'], sprossen=(-1.3,))
    objekt(t, links)
    modell(links, 'rubber_boots', -0.98, 0, WAND_Z + 0.2, dreh=8, nur=r'rubber_boots_(l|r)(\.|$)')   # Arbeitsstiefel unter der Bank
    jacke(links, S, 'warn', -1.6, 1.735 - 0.0745, WAND_Z + 0.12)                                       # Jacken an der Garderobe
    jacke(links, S, 'dunkel', -0.88, 1.735 - 0.0745, WAND_Z + 0.12, dreh=6)
    # rechts: Schild, Wanduhr, Treteimer, Zimmerpflanze, Bodenablauf
    t = Teil('rechts-ausstattung')
    kasten(t, 0.35, 0.83, 1.5, 1.62, WAND_Z, WAND_Z + 0.008, S['anthrazit'], 0.002)
    schrift(t, 'UMKLEIDE', 0.59, 1.56, WAND_Z + 0.008, 0.052, S['weiss'])
    drehkoerper(t, 0.35, WAND_Z + .2, [(0, .0), (.122, .0), (.128, .006), (.13, .02), (.13, .41), (.134, .412), (.134, .432), (.128, .438), (.09, .446), (0, .449)], S['edelstahl'], 48)
    kasten(t, 0.31, 0.39, 0.0, 0.025, WAND_Z + .32, WAND_Z + .38, S['schwarz'], .004)
    kasten(t, 0.55, 0.7, 0.0, 0.002, 1.15, 1.3, S['edelstahl'], 0.0005)
    for k in range(6): kasten(t, 0.565 + k * 0.022, 0.575 + k * 0.022, 0.0005, 0.0025, 1.165, 1.285, S['schwarz'])
    objekt(t, rechts)
    modell(rechts, 'wall_clock', 0.59, 1.95, WAND_Z + 0.025)
    modell(rechts, 'potted_plant_02', 1.2, 0, WAND_Z + 0.3, dreh=-20)
    return r

def werkstatt():
    H = 4.5
    r, fest, links, rechts = wurzel('werkstatt', H)
    S = grundstoffe()
    ep = werkstoff('Epoxidbeschichtung RAL 7032', karten=tex_epoxid('epoxid', 2048, 31), normal=0.4)
    sockelfarbe = werkstoff('Wandanstrich RAL 7012', karten=tex_putz('putz_werk', 1024, 1.0, (0.36, 0.39, 0.40), 14, 0.55), normal=1.0)
    blech = werkstoff('Trapezblech RAL 9002', lin('#E1E1DA'), 0.42, 0.25)
    gelb = werkstoff('Bodenmarkierung Gelb', lin('#E3B126'), 0.45)
    warn = werkstoff('Warnmarkierung', karten=(tex_streifen('warn'),), rau=0.4)
    buche = werkstoff('Buche Multiplex', karten=tex_holz('buche', 1024, 256, 8, (0.80, 0.64, 0.47), (0.68, 0.50, 0.34), 40), normal=0.4, skala=(0.9, 0.18))
    lw = tex_lochwand('lochwand')
    lochwand = werkstoff('Lochwand', karten=(lw[0], None, lw[1]), rau=0.45, metall=0.2)
    blaugrau = werkstoff('Werkstattschrank RAL 5014', lin('#637D96'), 0.4, 0.1)
    boden_und_wand(fest, ep, sockelfarbe, H, 2.0, 1.0, 0, 1.2)
    t = Teil('wand-und-markierung')
    # Trapezblech 35/207 oberhalb 1,20 m: Rippen senkrecht
    prof = []
    for k in range(int(BREITE / 0.207)):
        x = -BREITE / 2 + k * 0.207
        prof += [(x, 0), (x + 0.035, 0.0), (x + 0.055, 0.035), (x + 0.1, 0.035), (x + 0.12, 0)]
    def trapez():
        a = [t.bm.verts.new((x, 1.2, WAND_Z + d)) for x, d in prof]
        b = [t.bm.verts.new((x, H, WAND_Z + d)) for x, d in prof]
        for k in range(len(prof) - 1): t.bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    fs = t.neu(trapez); t.setzen(fs, blech, 1.0)
    kasten(t, -BREITE / 2, BREITE / 2, 1.18, 1.2, WAND_Z, WAND_Z + 0.045, blech, 0.003)
    for z in (1.55, 3.1):
        kasten(t, -BREITE / 2, BREITE / 2, 0, 0.0015, z - 0.05, z + 0.05, gelb)
    # Kabelrinne mit Leitungen auf 3,00 m
    strang(t, [(WAND_Z + .02, 3.0), (WAND_Z + .22, 3.0), (WAND_Z + .22, 3.06), (WAND_Z + .215, 3.06), (WAND_Z + .215, 3.005), (WAND_Z + .025, 3.005), (WAND_Z + .025, 3.06), (WAND_Z + .02, 3.06)], -BREITE / 2, BREITE / 2, S['edelstahl'])
    for k in range(5): stab(t, (-BREITE / 2, 3.02, WAND_Z + .05 + k * .035), (BREITE / 2, 3.02, WAND_Z + .05 + k * .035), .011, S['gummi'] if k % 2 else S['anthrazit'], 10)
    objekt(t, fest)
    # links: Stahlstütze HEA 240 mit Anfahrschutz, Feuerlöscher
    t = Teil('links-stuetze')
    cx, cz = -1.35, WAND_Z + 0.165
    for zz in (cz - 0.115, cz + 0.115):
        kasten(t, cx - .12, cx + .12, 0.02, H, zz - .006, zz + .006, S['anthrazit'], .002)
    kasten(t, cx - .004, cx + .004, 0.02, H, cz - .11, cz + .11, S['anthrazit'], .001)
    kasten(t, cx - .2, cx + .2, 0, 0.02, cz - .16, cz + .2, S['anthrazit'], .003)
    for dx in (-.15, .15):
        for dz in (-.12, .15):
            drehkoerper(t, cx + dx, cz + dz, [(0, .02), (.012, .02), (.012, .03), (.008, .035), (.008, .05), (0, .05)], S['edelstahl'], 6, glatt=False)
    # Anfahrschutz: Rohrbügel Ø 76 mm, 1,0 m hoch, gelb-schwarz
    for dx in (-.3, .3):
        stab(t, (cx + dx, 0.0, cz + .32), (cx + dx, 1.0, cz + .32), .038, warn, 24)
        drehkoerper(t, cx + dx, cz + .32, [(0, 0), (.08, 0), (.08, .01), (0, .01)], S['anthrazit'], 24)
    stab(t, (cx - .3, 1.0, cz + .32), (cx + .3, 1.0, cz + .32), .038, warn, 24)
    for dx in (-.3, .3): drehkoerper(t, cx + dx, cz + .32, [(.038, .962), (.038, 1.0), (.03, 1.03), (0, 1.038)], warn, 24)
    # Feuerlöscher 6 kg mit Wandhalter und Schild
    fx, fz = -0.55, WAND_Z + .1
    kasten(t, fx - .05, fx + .05, .92, 1.0, WAND_Z, WAND_Z + .03, S['schwarz'], .004)
    drehkoerper(t, fx, fz, [(0, .55), (.075, .55), (.08, .57), (.08, 1.05), (.07, 1.1), (.03, 1.12), (.02, 1.15), (0, 1.15)], S['rot'], 40)
    kasten(t, fx - .03, fx + .05, 1.15, 1.165, fz - .012, fz + .012, S['schwarz'], .003)
    stab(t, (fx + .02, 1.14, fz + .02), (fx + .09, 1.0, fz + .06), .007, S['schwarz'])
    stab(t, (fx + .09, 1.0, fz + .06), (fx + .07, 0.72, fz + .085), .007, S['schwarz'])
    drehkoerper(t, fx, fz, [(.081, .7), (.082, .7), (.082, .82), (.081, .82)], S['weiss'], 40, deckel=False)
    kasten(t, fx - .1, fx + .1, 1.45, 1.65, WAND_Z + .035, WAND_Z + .039, S['rot'], .002)
    schrift(t, 'F', fx, 1.55, WAND_Z + .039, .13, S['weiss'])
    seitenwand(links, -3.2, H, blech, 1.0)
    objekt(t, links)
    # Lagerecke: Stahlregal an der Wand, Kisten davor, Sackkarre an der Stütze
    RX, RZ = -2.75, WAND_Z + 0.27   # Regal 0,59 × 0,50 m, Böden oben bei 0,13 / 0,63 / 1,14 / 1,64 m
    modell(links, 'steel_frame_shelves_02', RX, 0, RZ)
    modell(links, 'plastic_crate_03', RX, 0.13, RZ + 0.05, dreh=2)
    modell(links, 'cardboard_box_01', RX + 0.02, 0.63, RZ + 0.02, dreh=90)
    modell(links, 'plastic_crate_03', RX - 0.02, 1.14, RZ + 0.04, dreh=-3)
    modell(links, 'metal_toolbox', RX, 1.64, RZ + 0.05, dreh=4)
    modell(links, 'cardboard_box_01', -2.1, 0, WAND_Z + 0.3, dreh=-8)
    modell(links, 'hand_truck', -2.05, 0, WAND_Z + 0.85, dreh=-20)
    modell(links, 'plastic_crate_03', -0.95, 0, WAND_Z + 0.2, dreh=3)
    # rechts: Werkbank mit Schubladenschrank, Lochwand mit Werkzeug, Schraubstock
    t = Teil('rechts-werkbank')
    x0, x1, z0, z1 = 0.25, 2.05, WAND_Z + 0.03, WAND_Z + 0.78
    kasten(t, x0, x1, 0.86, 0.9, z0, z1, buche, .003)
    for x in (x0 + .03, x1 - .03):
        for z in (z0 + .04, z1 - .04): kasten(t, x - .025, x + .025, 0, .86, z - .025, z + .025, S['anthrazit'], .003)
        kasten(t, x - .025, x + .025, .12, .16, z0 + .04, z1 - .04, S['anthrazit'], .003)
    kasten(t, x0 + .03, x1 - .03, .12, .16, z0 + .015, z0 + .065, S['anthrazit'], .003)
    sx0, sx1 = x1 - .62, x1 - .06
    kasten(t, sx0, sx1, .17, .84, z0 + .07, z1 - .02, blaugrau, .004)
    for k in range(4):
        y0 = .19 + k * .162
        kasten(t, sx0 + .012, sx1 - .012, y0, y0 + .152, z1 - .02, z1 - .004, blaugrau, .004)
        kasten(t, sx0 + .08, sx1 - .08, y0 + .118, y0 + .134, z1 - .004, z1 + .014, S['alu'], .004)
        kasten(t, sx0 + .03, sx0 + .1, y0 + .02, y0 + .045, z1 - .004, z1 - .002, S['weiss'], .001)
    # Lochwand über der Werkbank, auf Distanzhülsen vor den Trapezrippen
    LW = WAND_Z + .04
    kasten(t, x0 + .05, x1 - .05, 1.05, 1.81, LW, LW + .02, lochwand, .003, skala=0.76, ursprung=(x0 + .05, 1.05, 0))
    for k in range(6):
        x = x0 + .25 + k * .09
        stab(t, (x, 1.62, LW + .02), (x, 1.62, LW + .06), .003, S['edelstahl'], 8)
        stab(t, (x, 1.6, LW + .06), (x, 1.38 - k * .02, LW + .06), .008 - k * .0004, S['edelstahl'], 12)
        kasten(t, x - .016, x + .016, 1.38 - k * .02 - .02, 1.38 - k * .02 + .005, LW + .052, LW + .068, S['edelstahl'], .003)
        kasten(t, x - .02, x + .02, 1.6, 1.66, LW + .045, LW + .075, S['edelstahl'], .004)
    for k in range(3):
        x = x0 + .95 + k * .12
        stab(t, (x, 1.5, LW + .02), (x, 1.5, LW + .06), .003, S['edelstahl'], 8)
        kasten(t, x - .02, x + .02, 1.32, 1.47, LW + .045, LW + .08, S['rot'] if k == 1 else S['schwarz'], .012, 3)
        stab(t, (x, 1.47, LW + .062), (x, 1.68, LW + .062), .004, S['edelstahl'], 8)
    # Schraubstock
    vx = x0 + .25
    kasten(t, vx - .1, vx + .1, .9, .925, z1 - .2, z1 - .02, S['anthrazit'], .004)
    kasten(t, vx - .07, vx + .07, .925, 1.02, z1 - .17, z1 - .07, blaugrau, .006)
    for zz in (z1 - .17, z1 - .05): kasten(t, vx - .075, vx + .075, 1.0, 1.06, zz - .015, zz + .015, S['edelstahl'], .003)
    stab(t, (vx, .98, z1 - .05), (vx, .98, z1 + .08), .011, S['edelstahl'], 16)
    stab(t, (vx - .08, .98, z1 + .08), (vx + .08, .98, z1 + .08), .005, S['edelstahl'], 10)
    objekt(t, rechts)
    # Werkzeugkoffer auf der Bank, Werkzeugschrank und -wagen daneben
    modell(rechts, 'metal_toolbox', 0.95, 0.9, WAND_Z + 0.35, dreh=-8)
    modell(rechts, 'metal_tool_chest', 2.45, 0, WAND_Z + 0.24)
    modell(rechts, 'tool_cart', 3.45, 0, WAND_Z + 0.75, dreh=-18)
    return r

def buero():
    H = 2.8
    r, fest, links, rechts = wurzel('buero', H)
    S = grundstoffe()
    lam = werkstoff('Eichenparkett', karten=(tex_datei('laminate_floor_02', 'Diffuse'), tex_datei('laminate_floor_02', 'Rough'), tex_datei('laminate_floor_02', 'nor_gl')), normal=0.6)
    farbe = werkstoff('Wandfarbe Kalkweiß', karten=tex_putz('putz_buero', 1024, 1.0, (0.91, 0.89, 0.85), 15))
    eiche = werkstoff('Eiche natur', karten=tex_holz('eiche_buero', 1024, 256, 6), normal=0.5, skala=(0.9, 0.18))
    fk = tex_filz('filz'); filz = werkstoff('Akustikfilz', karten=(fk[0], None, fk[1]), rau=0.98)
    lack = werkstoff('Lack Weiß seidenmatt', lin('#EEEDE9'), 0.32)
    kunst = werkstoff('Kunstdruck', karten=(tex_bild('druck'),), rau=0.85)
    boden_und_wand(fest, lam, farbe, H, 2.0, 1.0)
    t = Teil('sockelleiste')
    strang(t, [(WAND_Z, 0), (WAND_Z + .014, 0), (WAND_Z + .014, .055), (WAND_Z + .01, .06), (WAND_Z, .06)], -BREITE / 2, BREITE / 2, eiche)
    objekt(t, fest)
    SX = -2.6
    seitenwand(links, SX, H, farbe, 1.0)
    t = Teil('links-lounge')
    # Fenster in der Seitenwand: Laibung und Glas mit Tageslicht
    for a, b, c, d in ((1.5, 2.9, .85, .9), (1.5, 2.9, 2.35, 2.4), (1.5, 1.55, .9, 2.35), (2.85, 2.9, .9, 2.35)):
        kasten(t, SX - .02, SX + .05, c, d, WAND_Z + a, WAND_Z + b, S['anthrazit'], .004)
    kasten(t, SX - .06, SX - .05, .9, 2.35, WAND_Z + 1.55, WAND_Z + 2.85, S['glas'])
    kasten(t, SX, SX + .09, .82, .85, WAND_Z + 1.45, WAND_Z + 2.95, lack, .004)
    kasten(t, SX, SX + .014, 0, .06, WAND_Z, WAND_Z + 7, eiche, .002)          # Sockelleiste entlang der Seitenwand
    # Akustikpaneel: Filz mit Eichenlamellen 27 mm, Fuge 13 mm
    px0, px1 = -2.1, -0.45
    kasten(t, px0, px1, .08, 2.48, WAND_Z, WAND_Z + .012, filz, .002, skala=0.5)
    n = int((px1 - px0) / .04)
    for k in range(n):
        x = px0 + .0065 + k * .04
        kasten(t, x, x + .027, .08, 2.48, WAND_Z + .012, WAND_Z + .034, eiche, .002)
    # Bistrotisch Ø 70 cm mit zwei Stühlen
    tx, tz = -1.3, WAND_Z + .75
    drehkoerper(t, tx, tz, [(0, 0), (.25, 0), (.25, .012), (.03, .03), (.028, .7), (.06, .712), (0, .712)], S['schwarz'], 48)
    drehkoerper(t, tx, tz, [(0, .712), (.35, .712), (.352, .714), (.352, .736), (.35, .738), (0, .738)], eiche, 64)
    drehkoerper(t, tx + .08, tz - .05, [(0, .738), (.04, .738), (.042, .75), (.041, .83), (.044, .835), (0, .835)], S['keramik'], 32)
    drehkoerper(t, tx - .1, tz + .08, [(0, .738), (.03, .738), (.045, .8), (.028, .9), (.012, .95), (.014, .97), (0, .97)], S['keramik'], 32)
    objekt(t, links)
    modell(links, 'dining_chair_02', tx - .5, 0, tz + .05, dreh=-90)
    modell(links, 'dining_chair_02', tx + .48, 0, tz + .15, dreh=95)
    modell(links, 'potted_plant_02', SX + .45, 0, WAND_Z + 1.2, dreh=30)
    # rechts: Sideboard mit Pflanze und Büchern, Wanduhr, Bild
    t = Teil('rechts-sideboard')
    x0, x1 = 0.25, 1.85
    kasten(t, x0, x1, .1, .74, WAND_Z + .005, WAND_Z + .45, lack, .004)
    kasten(t, x0 - .005, x1 + .005, .74, .765, WAND_Z, WAND_Z + .46, eiche, .003)
    for k in range(4):
        a = x0 + .006 + k * (x1 - x0) / 4
        kasten(t, a, a + (x1 - x0) / 4 - .006, .105, .735, WAND_Z + .45, WAND_Z + .468, lack, .003)
    for x in (x0 + .08, x1 - .08):
        for z in (WAND_Z + .06, WAND_Z + .4): stab(t, (x, 0, z), (x, .1, z), .012, S['schwarz'], 12)
    for k, c in enumerate(('#2E4A55', '#C9BFA8', '#8A5A3C', '#3B3F45', '#D8D3C6')):
        m = werkstoff('Buchrücken ' + str(k), lin(c), 0.8)
        kasten(t, x0 + .12 + k * .036, x0 + .12 + k * .036 + .032, .765, .765 + .2 + (k % 3) * .02, WAND_Z + .06, WAND_Z + .27, m, .003)
    # Wanduhr Ø 35 cm (bleibt als Reserve, gezeigt wird das Modell)
    ux, uy = 1.05, 1.75
    # Bild im Eichenrahmen
    kasten(t, 1.55, 2.05, 1.2, 1.88, WAND_Z, WAND_Z + .025, eiche, .003)
    def druck():
        vs = [t.bm.verts.new(p) for p in ((1.575, 1.225, WAND_Z + .027), (2.025, 1.225, WAND_Z + .027), (2.025, 1.855, WAND_Z + .027), (1.575, 1.855, WAND_Z + .027))]
        f = t.bm.faces.new(vs)
        for l, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[t.uv].uv = uv
    t.setzen(t.neu(druck), kunst, uv=False)
    objekt(t, rechts)
    modell(rechts, 'wall_clock', ux, uy - .16, WAND_Z + .025)
    modell(rechts, 'potted_plant_04', x1 - .28, .765, WAND_Z + .23)
    modell(rechts, 'ceramic_vase_02', x1 - .55, .765, WAND_Z + .2)
    modell(rechts, 'modern_arm_chair_01', 2.55, 0, WAND_Z + .75, dreh=-30)
    return r

def beton():
    H = 3.5
    r, fest, links, rechts = wurzel('beton', H)
    S = grundstoffe()
    wand = werkstoff('Sichtbeton SB3', karten=tex_sichtbeton('sichtbeton', 2048, 41), normal=1.0)
    est = werkstoff('Estrich geschliffen', karten=(tex_datei('concrete_floor_02', 'Diffuse', True), None, tex_datei('concrete_floor_02', 'nor_gl')), rau=0.38, normal=0.35)
    eiche = werkstoff('Eiche massiv geölt', karten=tex_holz('eiche_beton', 1024, 256, 12, (0.70, 0.53, 0.36), (0.50, 0.35, 0.22), 22), normal=0.6, skala=(0.9, 0.18))
    boden_und_wand(fest, est, wand, H, 3.0, 2.5)
    # links: hohes Stahlfenster in der Rückwand, Sitzbank aus Eiche auf Stahlwangen, großer Bogenhanf
    t = Teil('links-fenster')
    fx0, fx1, fy0, fy1 = -2.35, -0.75, 0.45, 2.95
    oberlicht(t, S, fx0, fx1, fy0, fy1, S['schwarz'], sprossen=((fx0 + fx1) / 2,), riegel=(fy0 + (fy1 - fy0) * .62,))
    bx0, bx1 = -2.2, -0.9
    kasten(t, bx0, bx1, .4, .46, WAND_Z + .05, WAND_Z + .43, eiche, .006, 3)
    for x in (bx0 + .08, bx1 - .08): kasten(t, x - .006, x + .006, 0, .4, WAND_Z + .08, WAND_Z + .4, S['schwarz'], .002)
    objekt(t, links)
    modell(links, 'potted_plant_02', -0.45, 0, WAND_Z + .45, dreh=60)
    # rechts: schwebendes Eichenregal, Keramik, Bücher, Betonhocker
    t = Teil('rechts-regal')
    kasten(t, .3, 1.5, 1.08, 1.12, WAND_Z, WAND_Z + .26, eiche, .004, 3)

    for k, c in enumerate(('#2F3B40', '#BFB6A2', '#6E4B36', '#1E2124')):
        m = werkstoff('Buch ' + str(k), lin(c), 0.8)
        kasten(t, 1.05 + k * .035, 1.05 + k * .035 + .03, 1.12, 1.12 + .21 + (k % 2) * .02, WAND_Z + .03, WAND_Z + .23, m, .003)
    kasten(t, 1.2, 1.62, 0, .42, WAND_Z + .2, WAND_Z + .62, S['beton_topf'], .012, 3, skala=1.0)
    objekt(t, rechts)
    modell(rechts, 'ceramic_vase_02', .55, 1.12, WAND_Z + .13)
    modell(rechts, 'potted_plant_04', .8, 1.12, WAND_Z + .13)
    modell(rechts, 'modern_arm_chair_01', 2.2, 0, WAND_Z + .75, dreh=-25)
    modell(rechts, 'hanging_industrial_lamp', 2.15, H - 1.36, WAND_Z + .85)
    return r

# ---------- 6. Schreiben ----------
BAU = {'umkleide': umkleide, 'werkstatt': werkstatt, 'buero': buero, 'beton': beton}
for name in RAEUME:
    r = BAU[name]()
    pfad = os.path.join(ZIEL, f'raum-{name}-roh.glb')
    bpy.ops.export_scene.gltf(filepath=pfad, export_format='GLB', export_extras=True, export_yup=True, export_apply=False,
                              export_texcoords=True, export_normals=True, export_materials='EXPORT', export_animations=False,
                              export_image_format='AUTO')
    n = sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH')
    print(f'Raum {name}: {n} Ecken, {len(bpy.data.images)} Bilder → {pfad}')
