# =====================================================================
# SCHÄFER Konfigurator Live – Räume für den Kleiderspind KL26
# ---------------------------------------------------------------------
# Vier geschlossene Räume im echten Maßstab (Rückwand, Seitenwände, Decke, Sockelleisten), je nach einem Referenzraum
# nachgebaut (Jakob, 08.12.2026: „Referenzräume suchen und 1 zu 1 nachbauen“, nicht ultrarealistisch, aber stimmig und ohne Fehler):
#   umkleide   AJ Products „Warm & Vibrant“ (Umkleide für Mitarbeiter): altrosa-beiger Putz, senfgelbe Filz-Akustikpaneele in
#              Pillenform, helle Holzbank mit Korb, Pflanztrog, dunkelrote Lamellenwand, Samtsessel mit Pouf und Marmortisch,
#              grau gesprenkelter Boden, Tür und Schuhregal am Eingang, Einbauleuchten
#   werkstatt  Werkstatt von Dave Rome (Escape Collective, „Dream workshop“): anthrazitfarbene Werkzeugwand mit Werkzeug in Reihen,
#              Arbeitsplatte Buche-Massivholz, schwarze Schubladenschränke und Hängeschränke mit LED-Leiste; dazu Stahlregale mit
#              SCHÄFER-Sichtlagerkästen im Fachbodenregal, Epoxid-Boden, weiß gestrichener Ziegel,
#              Pendelleuchten (Rolltor entfernt, Jakob 09.12.2026)
#   buero      AJ Products „Quiet & Natural“ (Pausenraum): helle Eichendielen, salbeigrüne Wände, dunkelgrünes Filzpaneel, weißer
#              runder Tisch mit Schalenstühlen, Pflanztrog, Fenster mit zartgrünen Vorhängen, Sideboard, schwarze Trommelleuchte
#   beton      Loft St John's Street (Emil Eve Architects, Dezeen 2023) in Sichtbeton: großes schwarzes Stahlfenster, Betondecke
#              mit Unterzug, Fischgrätparkett, große Pflanzen, Sideboard aus Nussbaum, Ledersessel, Papier-Stehleuchte, Bouclé-Sofa
# Werkstoffe: Texturen von Poly Haven (CC0), in der Farbe an die Vorlage angepasst (Helligkeitsverlauf bleibt, Farbton neu);
# Modelle von Poly Haven (CC0): Pflanzen, Vasen, Sessel, Sideboard, Leuchte, Regale, Uhr, Bilderrahmen, Korb, Werkzeug.
# ast31() setzt bei Bedarf den Arbeitstisch AST31 ein (fotobasiert, „3D Modelle/AST31_1500_Multiplex_mit_Aufbau.glb“, Pfad über
# AST31_GLB); seit 09.12.2026 auf Jakobs Wunsch in keinem Raum.
# Klare, moderne Stücke (Paneele, Lamellen, Bänke, Tische, Stühle, Schränke, Fenster, Tür, Vorhänge) baut dieses Skript selbst.
#
# Aufbau jeder Datei (glTF: Y oben, Vorderseite +Z, Meter; Ursprung = Boden unter der Mitte der Spindrückseite):
#   raum-<name>          Wurzel; extras: wandZ (Vorderfläche der Rückwand, −0,30 m), hoehe, spindTiefe
#     ├─ feststehend      Boden („boden“), Rückwand, Decke – bleiben stehen
#     ├─ links            Ausstattung und Seitenwand links vom Spind; Ursprung = rechte Kante der Gruppe
#     └─ rechts           Ausstattung und Seitenwand rechts vom Spind; Ursprung = linke Kante der Gruppe
#   Gruppen „links“/„rechts“ tragen extras { anker, abstand }: x = ∓(Spindbreite / 2 + abstand); gebaut für 900 mm Spindbreite.
#   Wände, Decke und Boden: extras { schatten: false } (werfen keinen Schatten), nur von innen sichtbar (einseitig) – die Kamera
#   sieht von außen hindurch. Vor dem Spind bleibt der Boden frei (Türen öffnen 100°).
# Inhalt
#   1. Aufruf  2. Koordinaten und Bausteine  3. Werkstoffe (Poly-Haven-Texturen, getönt)  4. Poly-Haven-Modelle
#   5. Eigene Stücke  6. Raumhülle  7. Räume  8. Schreiben
# Aufruf: node tools/ba26-polyhaven.mjs <ordner>; node tools/ba26-zubehoer.mjs entpacken <ordner>  (Schuhe, Jacken)
#         Blender -b --python tools/ba26-raeume.py -- <ordner> [umkleide,werkstatt,buero,beton]
#         node tools/ba26-zubehoer.mjs packen <ordner>
# =====================================================================
import bpy, bmesh, math, sys, os, glob, json, random
import numpy as np
from mathutils import Vector, Matrix

# ---------- 1. Aufruf ----------
ARGS = sys.argv[sys.argv.index('--') + 1:]
ZIEL = os.path.abspath(ARGS[0])
RAEUME = ARGS[1].split(',') if len(ARGS) > 1 else ['umkleide', 'werkstatt', 'buero', 'beton']
PH = os.path.join(ZIEL, 'polyhaven')
TMP = os.path.join(ZIEL, '_texturen'); os.makedirs(TMP, exist_ok=True)
WAND_Z = -0.30            # Vorderfläche der Rückwand; Spind (Rückseite −0,252) steht 48 mm davor
SPIND_HALB = 0.45         # gebaut für 900 mm Spindbreite

# ---------- 2. Koordinaten und Bausteine ----------
# Maße in glTF-Sicht: x rechts, h Höhe, z zum Betrachter. Blender: (x, −z, h)
def P(x, h, z): return Vector((x, -z, h))
GRUPPEN = {'fest': [], 'links': [], 'rechts': []}
AKT = ['fest']
# Befestigung (Sichtregel): woran ein Teil hängt – 'links', 'rechts', 'hinten' (Wände) oder 'decke'. Ist diese Fläche aus der
# Kamera nicht zu sehen, fiele das Teil herunter – die Seite blendet es dann aus. Auf dem Boden stehende Teile bekommen nichts.
HAENGT = [None]
class haengt:
    def __init__(self, an): self.an = an
    def __enter__(self): self.alt = HAENGT[0]; HAENGT[0] = self.an
    def __exit__(self, *a): HAENGT[0] = self.alt
def merken(o, schatten=True):
    if not schatten: o['schatten'] = False
    if HAENGT[0] and 'sicht' not in o: o['sicht'] = HAENGT[0]
    GRUPPEN[AKT[0]].append(o); return o

def lebt(o):
    try: o.name; return True
    except ReferenceError: return False

def flaeche(name, ecken, mat, innen, kachel=None, schatten=False):
    """Einseitige Fläche (Wand, Boden, Decke) aus vier Ecken (glTF-Sicht); innen = Richtung, in die sie zeigt (glTF-Sicht)"""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new(P(*e)) for e in ecken]); f.normal_update()
    if f.normal.dot(P(*innen)) < 0: f.normal_flip()
    o = neu_obj(name, bm, mat)
    if kachel: uv_welt(o, kachel); o['kachel'] = list(kachel)
    return merken(o, schatten)

def neu_obj(name, bm, mat):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o

def glaetten(o, winkel=35):
    for p in o.data.polygons: p.use_smooth = True
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(winkel))
    o.select_set(False)

def anwenden(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.select_set(False)

def uv_welt(o, kachel=(1.0, 1.0), versatz=(0.0, 0.0)):
    """Texturkoordinaten aus der Lage (Würfelprojektion in Metern; kachel = Größe der Textur in m)"""
    me = o.data
    uv = me.uv_layers.get('UV') or me.uv_layers.new(name='UV')
    mw = o.matrix_world
    for p in me.polygons:
        n = (mw.to_3x3() @ p.normal); ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            co = mw @ me.vertices[me.loops[li].vertex_index].co
            a, b = [(co.y, co.z), (co.x, co.z), (co.x, co.y)][ax]
            if ax == 0 and n[0] < 0: a = -a
            if ax == 1 and n[1] > 0: a = -a
            uv.data[li].uv = ((a + versatz[0]) / kachel[0], (b + versatz[1]) / kachel[1])

def kasten(name, x0, x1, h0, h1, z0, z1, mat, r=0.0, seg=3, kachel=None, schatten=True):
    """Quader mit exakten Grenzen (glTF-Sicht), Kanten auf r gerundet"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), -((z0 + z1) / 2) + v.co.y * (z1 - z0), (h0 + h1) / 2 + v.co.z * (h1 - h0)))   # nicht spiegeln: Flächen bleiben außen
    o = neu_obj(name, bm, mat)
    if r > 0:
        bv = o.modifiers.new('rund', 'BEVEL'); bv.width = min(r, (x1 - x0) / 2.05, (h1 - h0) / 2.05, (z1 - z0) / 2.05); bv.segments = seg; bv.limit_method = 'ANGLE'
        anwenden(o)
    glaetten(o)
    if kachel: uv_welt(o, kachel); o['kachel'] = list(kachel)
    return merken(o, schatten)

def zylinder(name, x, h0, z, r, hoehe, mat, seg=40, r_oben=None, kachel=None, schatten=True, rund=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r_oben is None else r_oben, depth=hoehe)
    for v in bm.verts: v.co = v.co + Vector((x, -z, h0 + hoehe / 2))
    o = neu_obj(name, bm, mat)
    if rund > 0:
        bv = o.modifiers.new('rund', 'BEVEL'); bv.width = rund; bv.segments = 3; bv.limit_method = 'ANGLE'; anwenden(o)
    glaetten(o, 40)
    if kachel: uv_welt(o, kachel)
    return merken(o, schatten)

def rohr(name, punkte, r, mat, seg=12, schatten=True):
    """Rohr entlang Punkten (glTF-Sicht) – Stuhlbeine, Gestelle, Kabel"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = max(1, seg // 4); cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(punkte) - 1)
    for q, p in zip(sp.points, punkte): q.co = (*P(*p), 1)
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
    glaetten(o, 50)
    return merken(o, schatten)

def umriss_platte(name, umriss, dicke, mat, ebene, ort, r=0.004, kachel=None, schatten=True):
    """Flache Platte aus einem 2D-Umriss (Liste (u, v) in m); ebene 'wand' (u=x, v=Höhe, Dicke nach +z), 'boden' (u=x, v=z)"""
    bm = bmesh.new()
    vs = []
    for u, v in umriss:
        if ebene == 'wand': vs.append(bm.verts.new(P(ort[0] + u, ort[1] + v, ort[2])))
        elif ebene == 'seite': vs.append(bm.verts.new(P(ort[0], ort[1] + v, ort[2] + u)))
        else: vs.append(bm.verts.new(P(ort[0] + u, ort[1], ort[2] + v)))
    f = bm.faces.new(vs)
    richtung = {'wand': Vector((0, -dicke, 0)), 'seite': Vector((dicke, 0, 0)), 'boden': Vector((0, 0, dicke))}[ebene]
    if ebene == 'seite' and ort[3] < 0: richtung = -richtung
    r_ = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [g for g in r_['geom'] if isinstance(g, bmesh.types.BMVert)]: v.co += richtung
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = neu_obj(name, bm, mat)
    if r > 0:
        bv = o.modifiers.new('rund', 'BEVEL'); bv.width = r; bv.segments = 3; bv.limit_method = 'ANGLE'; anwenden(o)
    glaetten(o, 40)
    if kachel: uv_welt(o, kachel)
    return merken(o, schatten)

def bogen_pts(cx, cy, r, a0, a1, n=16):
    return [(cx + r * math.cos(a0 + (a1 - a0) * k / n), cy + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]

def pille(w, h, links_rund=True, rechts_rund=True, r_ecke=0.02):
    """Umriss eines Filzpaneels: Enden halbrund (Radius h/2) oder eckig mit kleinem Radius; Ursprung unten links"""
    r = h / 2; pts = []
    if rechts_rund: pts += bogen_pts(w - r, r, r, -math.pi / 2, math.pi / 2, 18)
    else: pts += bogen_pts(w - r_ecke, r_ecke, r_ecke, -math.pi / 2, 0, 4) + bogen_pts(w - r_ecke, h - r_ecke, r_ecke, 0, math.pi / 2, 4)
    if links_rund: pts += bogen_pts(r, r, r, math.pi / 2, 3 * math.pi / 2, 18)
    else: pts += bogen_pts(r_ecke, h - r_ecke, r_ecke, math.pi / 2, math.pi, 4) + bogen_pts(r_ecke, r_ecke, r_ecke, math.pi, 3 * math.pi / 2, 4)
    return pts

def zusammen(name, objs):
    """Teile mit gleichem Werkstoff zu einem Netz (weniger Zeichenaufrufe); Gruppe bleibt"""
    objs = [o for o in objs if o and lebt(o)]
    if len(objs) < 2: return objs[0] if objs else None
    gruppe = next(k for k, v in GRUPPEN.items() if objs[0] in v)
    schatten = objs[0].get('schatten', True); sicht = objs[0].get('sicht')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name
    for k in GRUPPEN: GRUPPEN[k] = [x for x in GRUPPEN[k] if lebt(x) and x != o]
    GRUPPEN[gruppe].append(o)
    if not schatten: o['schatten'] = False
    if sicht: o['sicht'] = sicht
    return o

# ---------- 3. Werkstoffe ----------
def srgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)
def lin(h):
    c = srgb(h); return tuple(float(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c)

BILDER = {}
def bild_laden(pfad, farbe=True):
    key = (pfad, farbe)
    if key in BILDER: return BILDER[key]
    img = bpy.data.images.load(pfad); img.colorspace_settings.name = 'sRGB' if farbe else 'Non-Color'
    name = os.path.basename(os.path.dirname(pfad)) + '-' + os.path.splitext(os.path.basename(pfad))[0]   # z. B. plastered_wall-nor
    # unter eindeutigem Namen neu speichern: Der Export übernimmt sonst den Dateinamen („nor“, „rough“), und der Packer
    # erkennt Wand- und Bodentexturen nicht mehr als groß (1024 px) – sie würden auf 512 px verkleinert
    if not farbe or os.path.basename(pfad).split('.')[0] in ('nor', 'rough', 'diff', 'arm'):
        neu = bild_neu(name, pixel(img), farbe); bpy.data.images.remove(img); img = neu
    else: img.name = name
    BILDER[key] = img; return img

def pixel(img):
    a = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32); img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)

def bild_neu(name, arr, farbe=True):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    if not farbe: img.colorspace_settings.name = 'Non-Color'
    a = np.ones((h, w, 4), dtype=np.float32); a[..., :3] = np.clip(arr[..., :3], 0, 1)
    img.pixels.foreach_set(a.ravel())
    img.filepath_raw = os.path.join(TMP, name + '.jpg'); img.file_format = 'JPEG'; img.save()
    return img

def getoent(tex, hexfarbe, kontrast=1.0, erhalt=0.0):
    """Farbe einer Poly-Haven-Textur auf einen Zielton bringen: Helligkeitsverlauf bleibt (kontrast streckt ihn),
    erhalt = Anteil der ursprünglichen Farbe (Maserung, Sprenkel)"""
    name = f'{tex}-{hexfarbe.lstrip("#")}-{int(kontrast * 100)}-{int(erhalt * 100)}'
    if name in BILDER: return BILDER[name]
    src = pixel(bild_laden(os.path.join(PH, 'texturen', tex, 'diff.jpg')))[..., :3]
    L = src @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    rel = np.clip(L / max(L.mean(), 1e-4), 0, 4) ** kontrast
    ziel = srgb(hexfarbe)[None, None, :] * rel[..., None]
    if erhalt: ziel = ziel * (1 - erhalt) + src * (srgb(hexfarbe) / max(src.reshape(-1, 3).mean(0).mean(), 1e-4)).mean() * erhalt
    img = bild_neu(name, ziel); BILDER[name] = img
    return img

def rauheit(tex, faktor=1.0, plus=0.0):
    name = f'{tex}-rau-{int(faktor * 100)}-{int(plus * 100)}'
    if name in BILDER: return BILDER[name]
    src = bild_laden(os.path.join(PH, 'texturen', tex, 'rough.jpg'), False)
    if faktor == 1.0 and plus == 0.0: BILDER[name] = src; return src
    a = pixel(src)[..., :3] * faktor + plus
    img = bild_neu(name, a, False); BILDER[name] = img
    return img

def kachel(tex):
    try:
        d = json.load(open(os.path.join(PH, 'texturen', tex, 'info.json'))).get('dimensions') or [2000, 2000]
        return (d[0] / 1000, d[1] / 1000)
    except Exception: return (2.0, 2.0)

def werkstoff(name, farbe='#cccccc', rau=0.6, metall=0.0, tex=None, ton=None, kontrast=1.0, erhalt=0.0, normal=1.0, rau_faktor=1.0, rau_plus=0.0,
              beidseitig=False, alpha=None, leuchten=None, bild=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*lin(farbe), 1); b.inputs['Roughness'].default_value = rau; b.inputs['Metallic'].default_value = metall
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = getoent(tex, ton, kontrast, erhalt) if ton else bild_laden(os.path.join(PH, 'texturen', tex, 'diff.jpg'))
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        r = nt.nodes.new('ShaderNodeTexImage'); r.image = rauheit(tex, rau_faktor, rau_plus); nt.links.new(r.outputs['Color'], b.inputs['Roughness'])
        if normal:
            n = nt.nodes.new('ShaderNodeTexImage'); n.image = bild_laden(os.path.join(PH, 'texturen', tex, 'nor.jpg'), False)
            nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal
            nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    if bild is not None:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bild; nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if leuchten:
        b.inputs['Emission Color'].default_value = (*lin(leuchten[0]), 1); b.inputs['Emission Strength'].default_value = leuchten[1]
        if bild is not None: nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
    if alpha is not None:
        b.inputs['Alpha'].default_value = alpha
        for k, v in (('surface_render_method', 'BLENDED'), ('blend_method', 'BLEND')):
            try: setattr(m, k, v)
            except Exception: pass
    m.use_backface_culling = not beidseitig
    return m

# ---------- 4. Poly-Haven-Modelle ----------
def ph(id, x, h, z, dreh=0.0, skala=1.0, skala_xyz=None, max_dreiecke=None, ton=None, ohne=()):
    """Poly-Haven-Modell einsetzen: Unterkante auf h, Mitte der Grundfläche auf (x, z); dreh in Grad um die Hochachse
    (0 = Vorderseite zum Betrachter); zu feine Modelle werden vereinfacht"""
    vor = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glob.glob(os.path.join(PH, 'modelle', id, '*.gltf'))[0])
    neu = [o for o in bpy.data.objects if o not in vor]
    meshes = [o for o in neu if o.type == 'MESH']
    for o in meshes:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_parent_inverse.identity(); o.matrix_world = mw
    for o in neu:
        if o.type != 'MESH': bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes: o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = id
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if ohne:
        idx = {i for i, m in enumerate(o.data.materials) if m and any(w in m.name for w in ohne)}
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in idx], context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bm.to_mesh(o.data); bm.free()
    s = Vector(skala_xyz) if skala_xyz else Vector((skala, skala, skala))   # (x, Höhe, z) in glTF-Sicht
    o.scale = (s[0], s[2], s[1]); o.rotation_euler = (0, 0, math.radians(dreh))
    bpy.context.view_layer.update(); bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    # nur Pflanzen vereinfachen (Möbel würden löchrig)
    max_dreiecke = max_dreiecke or (16000 if 'plant' in id else 10 ** 9)
    if tris > max_dreiecke:
        d = o.modifiers.new('weniger', 'DECIMATE'); d.ratio = max_dreiecke / tris; anwenden(o)
    # Ausrichten an der Grundfläche – bei Topfpflanzen am Topf (die Blätter hängen ungleich über)
    topf = {i for i, m in enumerate(o.data.materials) if m and 'pot' in m.name and 'plant' in id}
    ecken = [o.data.vertices[i].co for p in o.data.polygons if not topf or p.material_index in topf for i in p.vertices]
    lo = Vector((min(v.x for v in ecken), min(v.y for v in ecken), min(v.co.z for v in o.data.vertices)))
    hi = Vector((max(v.x for v in ecken), max(v.y for v in ecken), 0))
    mitte = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    o.data.transform(Matrix.Translation(P(x, h, z) - mitte))
    vs = [v.co for v in o.data.vertices]
    print(f'  PH {id:26s} x {min(v.x for v in vs):6.2f}…{max(v.x for v in vs):6.2f}  h {min(v.z for v in vs):5.2f}…{max(v.z for v in vs):5.2f}  z {-max(v.y for v in vs):6.2f}…{-min(v.y for v in vs):6.2f}')
    for m in o.data.materials:
        if m and ton and m.use_nodes:
            bs = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); bs.inputs['Base Color'].default_value = (*lin(ton), 1)
            for l in list(bs.inputs['Base Color'].links): m.node_tree.links.remove(l)
    return merken(o)

def regal_boeden(o):
    """Höhen der Regalböden (Oberseiten) eines eingesetzten Regals in m"""
    hs = sorted({round(p.center.z, 2) for p in o.data.polygons if p.normal.z > 0.95 and p.area > 0.02})
    out = []
    for h in hs:
        if not out or h - out[-1] > 0.08: out.append(h)
    return out

def ph_masse(o):
    vs = [v.co for v in o.data.vertices]
    return (max(v.x for v in vs) - min(v.x for v in vs), max(v.z for v in vs) - min(v.z for v in vs), max(v.y for v in vs) - min(v.y for v in vs))

# Teile aus der Beispielbestückung des Spinds (Schuhe, Jacken) – ordnet tools/ba26-zubehoer.mjs entpacken bereit
def inhalt(knoten, x, h, z, dreh=0.0, skala=1.0):
    pfad = os.path.join(ZIEL, 'inhalt-roh.glb')
    if not os.path.exists(pfad): return None
    vor = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=pfad); neu = [o for o in bpy.data.objects if o not in vor]
    wurzel = next((o for o in neu if o.name.startswith(knoten)), None)
    behalten = [o for o in neu if wurzel and (o == wurzel or o in wurzel.children_recursive) and o.type == 'MESH']
    for o in behalten: mw = o.matrix_world.copy(); o.parent = None; o.matrix_parent_inverse.identity(); o.matrix_world = mw
    for o in neu:
        if o not in behalten: bpy.data.objects.remove(o)
    if not behalten: return None
    bpy.ops.object.select_all(action='DESELECT')
    for o in behalten: o.select_set(True)
    bpy.context.view_layer.objects.active = behalten[0]
    if len(behalten) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = knoten
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.scale = (skala,) * 3; o.rotation_euler = (0, 0, math.radians(dreh)); o.location = P(x, h, z)
    bpy.context.view_layer.update(); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return merken(o)

# ---------- 5. Eigene Stücke ----------
def latten(name, x0, x1, h0, h1, zwand, breite, tief, fuge, mat, r=0.003):
    """Senkrechte Lamellen vor der Wand (Lamellenwand): Breite, Tiefe und Fuge in m"""
    teile, x = [], x0
    while x + breite <= x1 + 1e-6:
        teile.append(kasten(f'{name}-{len(teile)}', x, x + breite, h0, h1, zwand, zwand + tief, mat, r=r, seg=2)); x += breite + fuge
    for t in teile: uv_welt(t, (0.6, 2.4), (random.random(), random.random()))
    return zusammen(name, teile)

def sockelleiste(name, punkte, hoehe, mat, tief=0.012):
    """Sockelleiste an den Wänden entlang: punkte = [(x, z), …] (Wandflächen), Leiste steht vor der Wand in den Raum"""
    teile = []
    for (xa, za), (xb, zb) in zip(punkte, punkte[1:]):
        if abs(za - zb) < 1e-6: teile.append(kasten(f'{name}{len(teile)}', min(xa, xb), max(xa, xb), 0, hoehe, za, za + tief, mat, r=0.002, seg=1))
        else:
            s = 1 if xa < 0 else -1
            x0, x1 = (xa, xa + tief) if s > 0 else (xa - tief, xa)
            teile.append(kasten(f'{name}{len(teile)}', x0, x1, 0, hoehe, min(za, zb), max(za, zb), mat, r=0.002, seg=1))
    for t in teile: t['schatten'] = False
    return zusammen(name, teile)

def bank(name, x0, x1, z0, tiefe, hoehe, holz, beine=None):
    """Sitzbank: Massivholzplatte 40 mm, Wangen aus demselben Holz (oder Stahlkufen)"""
    platte = kasten(name + '-platte', x0, x1, hoehe - 0.04, hoehe, z0, z0 + tiefe, holz, r=0.006, kachel=(0.6, 2.4))
    teile = [platte]
    for x in (x0 + 0.08, x1 - 0.12):
        teile.append(kasten(name + '-wange', x, x + 0.04, 0, hoehe - 0.04, z0 + 0.03, z0 + tiefe - 0.03, beine or holz, r=0.004, kachel=(0.6, 2.4)))
    return zusammen(name, teile)

def sessel_samt(name, x, z, dreh, bezug, fuss):
    """Gepolsterter Clubsessel (Schalenform) in Samt, vier konische Holzfüße"""
    teile = []
    sitz = kasten(name + '-sitz', -0.32, 0.32, 0.17, 0.42, -0.30, 0.34, bezug, r=0.06, seg=5)
    lehne = kasten(name + '-lehne', -0.36, 0.36, 0.17, 0.80, -0.38, -0.20, bezug, r=0.08, seg=6)
    armL = kasten(name + '-arm', -0.40, -0.26, 0.17, 0.62, -0.36, 0.33, bezug, r=0.065, seg=6)
    armR = kasten(name + '-arm2', 0.26, 0.40, 0.17, 0.62, -0.36, 0.33, bezug, r=0.065, seg=6)
    kissen = kasten(name + '-kissen', -0.26, 0.26, 0.40, 0.50, -0.22, 0.35, bezug, r=0.045, seg=5)
    teile += [sitz, lehne, armL, armR, kissen]
    fuesse = [zylinder(name + '-fuss', fx, 0, fz, 0.018, 0.17, fuss, 16, r_oben=0.024) for fx in (-0.32, 0.32) for fz in (-0.30, 0.28)]
    o = zusammen(name, teile); f = zusammen(name + '-fuesse', fuesse)
    for t in (o, f):
        t.data.transform(Matrix.Rotation(math.radians(dreh), 4, 'Z')); t.data.transform(Matrix.Translation(P(x, 0, z)))
    uv_welt(o, (0.5, 0.5))
    return kontaktschatten(zusammen(name, [o, f]))   # Sessel mit Füßen ein Teil, mit Kontaktschatten

def pouf(name, x, z, r, h, bezug):
    o = zylinder(name, x, 0, z, r, h, bezug, 48, rund=0.05); uv_welt(o, (0.5, 0.5)); return o

def tisch_rund(name, x, z, r, h, platte, gestell, beine=4, spreiz=0.06):
    teile = [zylinder(name + '-platte', x, h - 0.025, z, r, 0.025, platte, 64, rund=0.004)]
    for k in range(beine):
        a = 2 * math.pi * (k + 0.5) / beine; ri = r * 0.55
        teile.append(rohr(name + f'-bein{k}', [(x + math.cos(a) * ri, h - 0.03, z + math.sin(a) * ri), (x + math.cos(a) * (ri + spreiz), 0.0, z + math.sin(a) * (ri + spreiz))], 0.013, gestell))
    # Platte und Gestell als ein Teil: die Sichtregel blendet nie nur die Platte aus (kein Gestell ohne Platte)
    return zusammen(name, teile)

def schalenstuhl(name, x, z, dreh, schale, gestell):
    """Schalenstuhl: Kunststoffschale (Sitz und Rücken in einem Stück, geschwungen), vier Rundrohrbeine"""
    bm = bmesh.new(); nu, nv = 18, 22
    rows = []
    for j in range(nv + 1):
        t = j / nv
        # Profil: Sitz vorn (t=0) → Knick → Rücken oben (t=1)
        if t < 0.5: yy, zz = 0.45 + 0.012 * math.sin(t * math.pi * 2), 0.22 - t * 0.84
        else:
            k = (t - 0.5) / 0.5; yy = 0.45 + k * 0.40 + 0.015; zz = -0.20 - 0.08 * k - 0.04 * math.sin(k * math.pi / 2)
        breite = 0.22 + 0.025 * math.sin(t * math.pi) + (0.02 if t > 0.75 else 0)
        row = []
        for i in range(nu + 1):
            u = i / nu * 2 - 1
            schuessel = 0.035 * (u * u) * (1 if t > 0.45 else 0.6)
            row.append(bm.verts.new(P(u * breite, yy + (schuessel if t < 0.5 else 0), zz + (schuessel * 0.6 if t >= 0.5 else 0))))
        rows.append(row)
    for j in range(nv):
        for i in range(nu): bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    o = neu_obj(name, bm, schale)
    sol = o.modifiers.new('dicke', 'SOLIDIFY'); sol.thickness = 0.007; sol.offset = -1
    sub = o.modifiers.new('glatt', 'SUBSURF'); sub.levels = 1
    anwenden(o); glaetten(o, 60); merken(o)
    beine = [rohr(name + f'-bein{k}', [(sx * 0.19, 0.44, sz * 0.17), (sx * 0.24, 0.0, sz * 0.24)], 0.009, gestell, 10) for k, (sx, sz) in enumerate([(-1, 1), (1, 1), (-1, -1), (1, -1)])]
    b = zusammen(name + '-beine', beine)
    for t in (o, b):
        t.data.transform(Matrix.Rotation(math.radians(dreh), 4, 'Z')); t.data.transform(Matrix.Translation(P(x, 0, z)))
    return zusammen(name, [o, b])   # Schale und Beine ein Teil (nie Beine ohne Sitzschale)

def schrank(name, x0, x1, h0, h1, z0, z1, korpus, front, griff, faecher=1, schubladen=0, fuge=0.003, griff_art='leiste'):
    """Schrank mit Fronten (Türen oder Schubladen), Fugen 3 mm, Griffleisten"""
    teile = [kasten(name + '-korpus', x0, x1, h0, h1, z0, z1 - 0.019, korpus, r=0.002)]
    fronten, griffe = [], []
    if schubladen:
        hs = (h1 - h0) / schubladen
        for k in range(schubladen):
            a, b = h0 + k * hs + fuge / 2, h0 + (k + 1) * hs - fuge / 2
            fronten.append(kasten(name + f'-sch{k}', x0 + fuge, x1 - fuge, a, b, z1 - 0.019, z1, front, r=0.002))
            griffe.append(kasten(name + f'-gr{k}', (x0 + x1) / 2 - 0.12, (x0 + x1) / 2 + 0.12, b - 0.03, b - 0.018, z1, z1 + 0.022, griff, r=0.003))
    else:
        bw = (x1 - x0) / faecher
        for k in range(faecher):
            a, b = x0 + k * bw + fuge / 2, x0 + (k + 1) * bw - fuge / 2
            fronten.append(kasten(name + f'-tuer{k}', a, b, h0 + fuge, h1 - fuge, z1 - 0.019, z1, front, r=0.002))
            gx = b - 0.04 if k % 2 == 0 else a + 0.03
            griffe.append(kasten(name + f'-gr{k}', gx, gx + 0.012, h0 + 0.04, h0 + 0.22, z1, z1 + 0.025, griff, r=0.003))
    return zusammen(name, teile + fronten), zusammen(name + '-griffe', griffe)

def fachbodenregal(name, x0, x1, z0, z1, hoehen, mat):
    """Fachbodenregal: vier Winkelstützen 40 × 40 mm mit Lochreihe angedeutet, Fachböden 30 mm mit Abkantung, Kreuzverband hinten"""
    t, s_ = 0.04, 0.0025
    teile = []
    for xs, zs in ((x0, z1), (x1, z1), (x0, z0), (x1, z0)):
        sx = 1 if xs == x0 else -1; sz = -1 if zs == z1 else 1
        teile.append(kasten(f'{name}-st-a', min(xs, xs + sx * t), max(xs, xs + sx * t), 0, hoehen[-1] + 0.01, min(zs, zs + sz * s_), max(zs, zs + sz * s_), mat))
        teile.append(kasten(f'{name}-st-b', min(xs, xs + sx * s_), max(xs, xs + sx * s_), 0, hoehen[-1] + 0.01, min(zs, zs + sz * t), max(zs, zs + sz * t), mat))
    for k, h in enumerate(hoehen):
        teile.append(kasten(f'{name}-boden{k}', x0 + 0.003, x1 - 0.003, h - 0.03, h, z0 + 0.003, z1 - 0.003, mat, r=0.002))
    for a, b in (((x0 + 0.02, 0.12), (x1 - 0.02, hoehen[-1] - 0.05)), ((x1 - 0.02, 0.12), (x0 + 0.02, hoehen[-1] - 0.05))):
        teile.append(rohr(f'{name}-kreuz', [(a[0], a[1], z0 + 0.006), (b[0], b[1], z0 + 0.006)], 0.0035, mat, 8))
    return teile

def sichtlagerkasten(name, x, h, z, w, t, hoehe, mat, etikett):
    """Sichtlagerkasten wie im SCHÄFER-Shop (Jakob, 09.12.2026: „die originalen SCHÄFER-Kästen“): Polypropylen, leicht konisch,
    Seitenwände von hinten waagerecht und vorn in weichem Bogen zur niedrigen Front abfallend (große Griff- und Sichtöffnung),
    umlaufender Rand, vorn eine Griffleiste und ein eingelassener Etikettenhalter. Maße der Form nach Shopfotos GESCHÄTZT."""
    bm = bmesh.new()
    d, hf = 0.0035, hoehe * 0.46                          # Wandstärke, Höhe der Front
    zf, zb = z + t / 2, z - t / 2                          # Vorder- und Hinterkante (glTF-z)
    # Seitenprofil (z, Höhe): hinten volle Höhe, ab 45 % der Tiefe Bogen nach unten zur Front
    prof = [(zb, 0.0), (zb, hoehe)]
    knick = zb + t * 0.45
    prof.append((knick, hoehe))
    for k in range(1, 11):
        u = k / 10; s = 0.5 - 0.5 * math.cos(math.pi * u)
        prof.append((knick + (zf - knick) * u, hoehe - (hoehe - hf) * s))
    prof.append((zf, 0.0))
    def seite(xa, xb):
        va = [bm.verts.new(Vector((xa, -pz, h + ph_))) for pz, ph_ in prof]
        vb = [bm.verts.new(Vector((xb, -pz, h + ph_))) for pz, ph_ in prof]
        bm.faces.new(va[::-1]); bm.faces.new(vb)
        n = len(prof)
        for i in range(n): bm.faces.new((va[i], va[(i + 1) % n], vb[(i + 1) % n], vb[i]))
    def q(x0, x1, y0, y1, z0, z1):
        r = bmesh.ops.create_cube(bm, size=1.0)
        for v in r['verts']: v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), -((z0 + z1) / 2) + v.co.y * (z1 - z0), h + (y0 + y1) / 2 + v.co.z * (y1 - y0)))
    k = 0.006                                              # Konizität: unten je Seite schmaler (sieht man an der Front)
    seite(x - w / 2 + k * 0.3, x - w / 2 + d + k * 0.3); seite(x + w / 2 - d - k * 0.3, x + w / 2 - k * 0.3)
    q(x - w / 2 + k, x + w / 2 - k, 0, d, zb + 0.004, zf - 0.004)                     # Boden
    q(x - w / 2, x + w / 2, 0, hoehe, zb, zb + d)                                       # Rückwand
    q(x - w / 2, x + w / 2, 0, hf, zf - d, zf)                                          # Front
    q(x - w / 2 - 0.004, x + w / 2 + 0.004, hoehe - 0.008, hoehe, zb - 0.004, zb + 0.01)   # Rand hinten (Aufhängekante)
    q(x - w / 2 - 0.002, x + w / 2 + 0.002, hf - 0.012, hf + 0.004, zf - 0.006, zf + 0.012)  # Griffleiste vorn
    o = neu_obj(name, bm, mat); glaetten(o, 30)
    b = o.modifiers.new('kante', 'BEVEL'); b.width = 0.0012; b.segments = 2; b.limit_method = 'ANGLE'; anwenden(o)
    # Etikettenhalter: helles Feld in der Front, leicht eingelassen
    e = kasten(name + '-etikett', x - w * 0.3, x + w * 0.3, h + hf * 0.3, h + hf * 0.78, zf + 0.0005, zf + 0.0015, etikett, schatten=False)
    return merken(o), e

# SCHÄFER-Shop pure Arbeitstisch AST31 (Art. 403892, 1500 × 800 mm, Buche-Multiplex) mit Aufbauportal, Lochwand und Verstellboden –
# fotobasiertes Modell aus „3D Modelle/AST31_1500_Multiplex_mit_Aufbau.glb“ (README_AST31.md dort). Jakob, 09.12.2026: „angedeutet
# den AST31 daneben“; auf seinen Wunsch am selben Tag wieder entfernt, die Funktion bleibt für später. Für die Webseite verschlankt: Schrauben, Muttern, Scheiben und Kabel entfallen (aus dem Raum nicht zu sehen),
# die Innenwände der Stanzlöcher ebenfalls (Blech ≈ 1,5 mm) – die Lochbilder bleiben als echte Öffnungen.
AST31_GLB = os.environ.get('AST31_GLB', os.path.expanduser('~/Documents/Documents/3D Modelle/AST31_1500_Multiplex_mit_Aufbau.glb'))
def ast31(x, z_hinten, dreh=0.0):
    vor = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=AST31_GLB)
    neu = [o for o in bpy.data.objects if o not in vor]
    bpy.context.scene.frame_set(0)
    for o in neu: o.animation_data_clear()
    weg = ('Schraube', 'Kopf', 'Mutter', 'Scheibe', 'Schaft', 'Gewinde', 'Kabel', 'Erdung', 'Bolzen')
    meshes = []
    for o in neu:
        if o.type != 'MESH' or any(w in o.name for w in weg): continue
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_parent_inverse.identity(); o.matrix_world = mw; meshes.append(o)
    for o in neu:
        if o not in meshes: bpy.data.objects.remove(o)
    for o in meshes:
        if not any(k in o.name for k in ('Loch', 'Multifunktionsblende', 'Kabelkanal')): continue
        bm = bmesh.new(); bm.from_mesh(o.data)
        flaechen = {}
        for f in bm.faces:
            a = max(range(3), key=lambda i: abs(f.normal[i])); flaechen[a] = flaechen.get(a, 0) + f.calc_area()
        haupt = max(flaechen, key=flaechen.get)
        weg_f = [f for f in bm.faces if abs(f.normal[haupt]) < 0.3 and f.calc_area() < 4e-5]
        # Bleche parallel zur Wand (Lochwand, Blenden, Kabelkanal): die zur Wand zeigende Rückseite sieht man nie
        if haupt == 1: weg_f += [f for f in bm.faces if f.normal.y > 0.9 and f not in weg_f]
        bmesh.ops.delete(bm, geom=weg_f, context='FACES')
        bm.to_mesh(o.data); bm.free()
    # Glätten: Lochbleche flach schattieren (geglättet ergäben die vielen Lochkanten Streifen im Licht), alles andere nach Winkel
    for o in meshes:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00005); bm.to_mesh(o.data); bm.free()
        if any(k in o.name for k in ('Loch', 'Multifunktionsblende', 'Kabelkanal')):
            # eigene Normalen je Ecke = Flächennormale, auf die Achse gerundet: gleichgerichtete Flächen teilen sich ihre Ecken
            # (kleine Datei), und es gibt keine Streifen, wie sie gemittelte Normalen an den Lochkanten erzeugen
            me = o.data
            for p in me.polygons: p.use_smooth = True
            def achse(n):
                i = max(range(3), key=lambda k: abs(n[k]))
                if abs(n[i]) > 0.995: v = [0.0, 0.0, 0.0]; v[i] = 1.0 if n[i] > 0 else -1.0; return v
                return list(n)
            lnorm = [None] * len(me.loops)
            for p in me.polygons:
                n = achse(p.normal)
                for li in p.loop_indices: lnorm[li] = n
            me.normals_split_custom_set(lnorm)
        else: glaetten(o, 30)
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes: o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]; bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = 'ast31'
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.rotation_euler = (0, 0, math.radians(dreh)); bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    vs = [v.co for v in o.data.vertices]
    lo_z, hi_y = min(v.z for v in vs), max(v.y for v in vs)   # Blender +y = glTF −z = hinten
    cx = (min(v.x for v in vs) + max(v.x for v in vs)) / 2
    o.data.transform(Matrix.Translation(Vector((x - cx, -z_hinten - hi_y, -lo_z))))
    # Pulverlack ist seidenmatt: im Raum spiegelte das Weißaluminium sonst die Umgebung wie Chrom (die Lochbleche wirkten gläsern)
    for m in o.data.materials:
        b = m and m.use_nodes and next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if b and 'RAL 9006' in m.name: b.inputs['Metallic'].default_value = 0.2; b.inputs['Roughness'].default_value = 0.58
        if b and 'Eloxiert' in m.name: b.inputs['Metallic'].default_value = 0.6; b.inputs['Roughness'].default_value = 0.38
    print('  AST31 Dreiecke', sum(len(p.vertices) - 2 for p in o.data.polygons))
    return merken(o)

def pendel(name, x, z, decke, unten, r, schirm, kabel, leucht, form='kuppel', hoehe=0.22):
    """Pendelleuchte: Kabel von der Decke, Schirm (kuppel oder trommel), leuchtende Unterseite"""
    teile = [rohr(name + '-kabel', [(x, decke, z), (x, unten + hoehe, z)], 0.003, kabel, 8)]
    if form == 'trommel':
        s = zylinder(name + '-schirm', x, unten, z, r, hoehe, schirm, 64)
        teile.append(s)
        teile.append(zylinder(name + '-licht', x, unten + 0.02, z, r * 0.96, 0.002, leucht, 48, schatten=False))
    else:
        prof = [(r, 0.0), (r * 0.98, 0.02), (r * 0.85, hoehe * 0.55), (r * 0.45, hoehe * 0.9), (0.03, hoehe), (0.0, hoehe)]
        bm = bmesh.new(); seg = 48; ringe = []
        for rr, yy in prof: ringe.append([bm.verts.new(P(x + rr * math.cos(2 * math.pi * k / seg), unten + yy, z + rr * math.sin(2 * math.pi * k / seg))) for k in range(seg)])
        for a, b in zip(ringe, ringe[1:]):
            for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
        bm.faces.new(ringe[-1])
        o = neu_obj(name + '-schirm', bm, schirm); sol = o.modifiers.new('d', 'SOLIDIFY'); sol.thickness = 0.0015; anwenden(o); glaetten(o, 50); merken(o)
        teile.append(o)
        teile.append(zylinder(name + '-licht', x, unten + hoehe * 0.55, z, r * 0.5, 0.002, leucht, 32, schatten=False))
    return zusammen(name, teile)   # eine Leuchte = ein Teil (blendet als Ganzes aus, Sichtregel „decke“)

def einbauleuchte(name, x, z, decke, licht, ring):
    return [zylinder(name + '-ring', x, decke - 0.004, z, 0.065, 0.004, ring, 40, schatten=False),
            zylinder(name + '-licht', x, decke - 0.005, z, 0.05, 0.002, licht, 32, schatten=False)]

def tuer(name, x_wand, z0, breite, hoehe, blatt, zarge, griff, seite=1):
    """Tür in der Seitenwand: Zarge, glattes Türblatt, Drücker aus Edelstahl; seite = Richtung in den Raum (+1 links, −1 rechts)"""
    d = 0.018 * seite
    teile = [kasten(name + '-blatt', min(x_wand, x_wand + d), max(x_wand, x_wand + d), 0.005, hoehe, z0, z0 + breite, blatt, r=0.003)]
    zg = []
    for zz in (z0 - 0.06, z0 + breite):
        zg.append(kasten(name + '-zarge', min(x_wand, x_wand + 2 * d), max(x_wand, x_wand + 2 * d), 0, hoehe + 0.06, zz, zz + 0.06, zarge, r=0.004))
    zg.append(kasten(name + '-zarge-o', min(x_wand, x_wand + 2 * d), max(x_wand, x_wand + 2 * d), hoehe, hoehe + 0.06, z0 - 0.06, z0 + breite + 0.06, zarge, r=0.004))
    gx = x_wand + 2.6 * d
    gr = [rohr(name + '-druecker', [(gx, 1.05, z0 + breite - 0.07), (gx, 1.05, z0 + breite - 0.2)], 0.009, griff, 12),
          rohr(name + '-hals', [(x_wand + d, 1.05, z0 + breite - 0.07), (gx, 1.05, z0 + breite - 0.07)], 0.008, griff, 12),
          zylinder(name + '-rosette', 0, 0, 0, 0.026, 0.008, griff, 32)]
    ro = gr[-1]; ro.data.transform(Matrix.Rotation(math.radians(90), 4, 'Y')); ro.data.transform(Matrix.Translation(P(x_wand + d + 0.004 * seite, 1.05, z0 + breite - 0.07)))
    return zusammen(name, teile), zusammen(name + '-zarge', zg), zusammen(name + '-griff', gr)

def fenster_wand(name, x0, x1, h0, h1, zwand, rahmen, glas, aussen, sprossen=(4, 3), profil=0.05, laibung=0.22, laibung_mat=None, bank_mat=None):
    """Stahlfenster in der Rückwand: Laibung, Rahmen mit Sprossen, Glas, heller Außenraum dahinter; Rückwand hat dort ein Loch"""
    teile, rahmenteile = [], []
    z_r = zwand - laibung + 0.06
    HAENGT_ALT = HAENGT[0]; HAENGT[0] = 'hinten'   # Fenster sitzt in der Rückwand
    # Laibung (Wandstärke), Fensterbank
    if laibung_mat:
        teile.append(kasten(name + '-laibung-l', x0 - 0.01, x0, h0, h1, zwand - laibung, zwand, laibung_mat, schatten=False))
        teile.append(kasten(name + '-laibung-r', x1, x1 + 0.01, h0, h1, zwand - laibung, zwand, laibung_mat, schatten=False))
        teile.append(kasten(name + '-sturz', x0, x1, h1, h1 + 0.01, zwand - laibung, zwand, laibung_mat, schatten=False))
    if bank_mat: teile.append(kasten(name + '-bank', x0 - 0.04, x1 + 0.04, h0 - 0.03, h0, zwand - laibung, zwand + 0.05, bank_mat, r=0.004))
    # Rahmen und Sprossen
    nx, ny = sprossen
    rahmenteile.append(kasten(name + '-r-u', x0, x1, h0, h0 + profil, z_r - 0.04, z_r, rahmen, r=0.002))
    rahmenteile.append(kasten(name + '-r-o', x0, x1, h1 - profil, h1, z_r - 0.04, z_r, rahmen, r=0.002))
    rahmenteile.append(kasten(name + '-r-l', x0, x0 + profil, h0, h1, z_r - 0.04, z_r, rahmen, r=0.002))
    rahmenteile.append(kasten(name + '-r-r', x1 - profil, x1, h0, h1, z_r - 0.04, z_r, rahmen, r=0.002))
    for k in range(1, nx):
        xx = x0 + (x1 - x0) * k / nx; rahmenteile.append(kasten(name + f'-sx{k}', xx - 0.014, xx + 0.014, h0, h1, z_r - 0.035, z_r, rahmen, r=0.002))
    for k in range(1, ny):
        yy = h0 + (h1 - h0) * k / ny; rahmenteile.append(kasten(name + f'-sy{k}', x0, x1, yy - 0.014, yy + 0.014, z_r - 0.035, z_r, rahmen, r=0.002))
    g = kasten(name + '-glas', x0, x1, h0, h1, z_r - 0.022, z_r - 0.02, glas, schatten=False)
    za = zwand - laibung - 0.8
    # Außenraum: Bild hinter dem Fenster, nie höher als die Decke (sonst ragt es von oben gesehen als lose Wand über den Raum);
    # verschwindet, wenn die Kamera über der Decke oder hinter der Rückwand ist (Sichtregel „aussen“)
    oben = min(h1 + 0.5, RAUM.get('H', 9) - 0.12)
    a = flaeche(name + '-aussen', [(x0 - 0.6, max(0.02, h0 - 0.5), za), (x1 + 0.6, max(0.02, h0 - 0.5), za), (x1 + 0.6, oben, za), (x0 - 0.6, oben, za)], aussen, (0, 0, 1))
    a['aussen'] = True; a['sicht'] = 'aussen'
    erg = zusammen(name + '-laibung', teile), zusammen(name + '-rahmen', rahmenteile), g, a
    HAENGT[0] = HAENGT_ALT
    return erg

def vorhang(name, x0, x1, h0, h1, z, mat, falten=9, tiefe=0.05):
    """Gardine in Falten (Wellen), zartes Leinen, durchscheinend"""
    bm = bmesh.new(); nu, nv = falten * 8, 12; rows = []
    for j in range(nv + 1):
        yy = h0 + (h1 - h0) * j / nv
        rows.append([bm.verts.new(P(x0 + (x1 - x0) * i / nu, yy, z + tiefe * 0.5 * (1 + math.sin(i / nu * falten * 2 * math.pi)) * (0.85 + 0.15 * j / nv))) for i in range(nu + 1)])
    for j in range(nv):
        for i in range(nu): bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    o = neu_obj(name, bm, mat); glaetten(o, 80); uv_welt(o, (0.6, 0.6))
    return merken(o, False)

def stab(name, punkte, radien, mat, seg=20):
    """Gedrechselter Stab entlang Punkten (glTF-Sicht) mit Radius je Punkt (konisch, gebogen) – Stuhlbeine aus Massivholz"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = max(2, seg // 4)
    cu.use_fill_caps = True; cu.resolution_u = 6
    sp = cu.splines.new('NURBS'); sp.points.add(len(punkte) - 1); sp.use_endpoint_u = True; sp.order_u = min(4, len(punkte))
    for q, p, r in zip(sp.points, punkte, radien): q.co = (*P(*p), 1); q.radius = r
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
    glaetten(o, 50)
    return merken(o)

def leiste(name, p0, p1, breite, hoehe, mat, r=0.004):
    """Rechteckige Leiste (Zarge) zwischen zwei Punkten (glTF-Sicht), hochkant: breite quer, hoehe senkrecht"""
    a, b = P(*p0), P(*p1); d = b - a; laenge = d.length
    o = kasten(name, -laenge / 2, laenge / 2, -hoehe / 2, hoehe / 2, -breite / 2, breite / 2, mat, r=r)
    o.data.transform(Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z')); o.data.transform(Matrix.Translation((a + b) / 2))
    return o

def eichenstuhl(name, x, z, dreh, holz, polster, gleiter):
    """Esszimmerstuhl im skandinavischen Stil (Jakob, 09.12.2026: „schöne Designerstühle, die gut passen“): massive Eiche geölt,
    konisch gedrechselte Beine, die hinteren laufen in einem Zug nach hinten geneigt bis zur Lehne; Lehne ein gebogenes
    Formholz (Radius 0,52 m), Sitz gepolstert in hellem Bouclé auf einer Zarge, Filzgleiter unter den Beinen.
    Maße wie ein üblicher Esszimmerstuhl: Sitzhöhe 47 cm, Sitz 46 × 44 cm, Gesamthöhe 80 cm. Vorderseite +z."""
    G = 0.003                                                        # Filzgleiter
    teile_holz, teile_polster, teile_gleiter = [], [], []
    vorn, hinten = [], []
    for s in (-1, 1):
        # Vorderbein: unten leicht ausgestellt, oben 30 mm, unten 22 mm
        vb = [(s * 0.205, G, 0.195), (s * 0.200, 0.2, 0.186), (s * 0.195, 0.43, 0.175)]
        teile_holz.append(stab(f'{name}-vbein', vb, [0.011, 0.0135, 0.015], holz)); vorn.append(vb[-1])
        # Hinterbein: Fuß nach hinten ausgestellt, über dem Sitz in einem Zug nach hinten geneigt (Neigung ≈ 12°)
        hb = [(s * 0.190, G, -0.225), (s * 0.186, 0.2, -0.196), (s * 0.183, 0.43, -0.172), (s * 0.181, 0.6, -0.208), (s * 0.179, 0.80, -0.252)]
        teile_holz.append(stab(f'{name}-hbein', hb, [0.011, 0.0135, 0.0155, 0.014, 0.0115], holz)); hinten.append(hb[2])
        for (gx, gz) in ((vb[0][0], vb[0][2]), (hb[0][0], hb[0][2])):
            teile_gleiter.append(zylinder(f'{name}-gleiter', gx, 0.0, gz, 0.0112, G, gleiter, 20, rund=0.0008))
    # Zarge: vier Leisten 20 × 45 mm unter dem Sitz, bündig zwischen den Beinen
    zh = 0.4075
    teile_holz += [leiste(f'{name}-zarge-v', (vorn[0][0], zh, vorn[0][2] - 0.004), (vorn[1][0], zh, vorn[1][2] - 0.004), 0.02, 0.045, holz),
                   leiste(f'{name}-zarge-h', (hinten[0][0], zh, hinten[0][2] + 0.004), (hinten[1][0], zh, hinten[1][2] + 0.004), 0.02, 0.045, holz)]
    for k in (0, 1):
        sx = 1 if k else -1
        teile_holz.append(leiste(f'{name}-zarge-s', (vorn[k][0] - sx * 0.004, zh, vorn[k][2]), (hinten[k][0] - sx * 0.004, zh, hinten[k][2]), 0.02, 0.045, holz))
    # Sitzpolster: abgerundetes Trapez (vorn 46, hinten 42 cm), 45 mm dick, Kanten weich gerundet
    vB, hB, t0, t1 = 0.235, 0.215, -0.205, 0.235
    umriss = []
    for (cx, cz, a0, a1) in ((vB - 0.05, t1 - 0.05, 0, 90), (-vB + 0.05, t1 - 0.05, 90, 180), (-hB + 0.04, t0 + 0.04, 180, 270), (hB - 0.04, t0 + 0.04, 270, 360)):
        umriss += bogen_pts(cx, cz, 0.05 if cz > 0 else 0.04, math.radians(a0), math.radians(a1), 8)
    teile_polster.append(umriss_platte(f'{name}-sitz', umriss, 0.045, polster, 'boden', (0, 0.43, 0), r=0.016))
    # Lehne: Formholz 16 mm, 100 mm hoch, im Bogen nach hinten, folgt der Neigung der Hinterbeine; Enden ragen 30 mm über die Beine
    bm = bmesh.new(); nu, nv = 28, 3; R, sag = 0.52, 0.034
    zeilen = []
    for j in range(nv + 1):
        h = 0.665 + 0.105 * j / nv
        z_bein = -0.172 + (h - 0.43) * (-0.208 + 0.172) / 0.17 if h < 0.6 else -0.208 + (h - 0.6) * (-0.252 + 0.208) / 0.2
        zeile = []
        for i in range(nu + 1):
            u = (i / nu * 2 - 1) * 0.215
            bog = (R - math.sqrt(max(R * R - u * u, 0))) - (R - math.sqrt(R * R - 0.181 ** 2))   # 0 an den Beinen, −sag in der Mitte
            zeile.append(bm.verts.new(P(u, h, z_bein + bog)))
        zeilen.append(zeile)
    for j in range(nv):
        for i in range(nu): bm.faces.new((zeilen[j][i], zeilen[j][i + 1], zeilen[j + 1][i + 1], zeilen[j + 1][i]))
    lehne = neu_obj(f'{name}-lehne', bm, holz)
    sol = lehne.modifiers.new('dicke', 'SOLIDIFY'); sol.thickness = 0.016; sol.offset = 0
    bv = lehne.modifiers.new('rund', 'BEVEL'); bv.width = 0.0045; bv.segments = 3; bv.limit_method = 'ANGLE'
    anwenden(lehne); glaetten(lehne, 40); merken(lehne); teile_holz.append(lehne)
    holz_o = zusammen(name + '-holz', teile_holz); uv_welt(holz_o, (0.25, 0.9))
    pol_o = teile_polster[0]; uv_welt(pol_o, kachel_of(polster))
    gl_o = zusammen(name + '-gleiter', teile_gleiter)
    for t in (holz_o, pol_o, gl_o):
        t.data.transform(Matrix.Rotation(math.radians(dreh), 4, 'Z')); t.data.transform(Matrix.Translation(P(x, 0, z)))
    o = zusammen(name, [holz_o, pol_o, gl_o])   # ein Teil: Sichtregel blendet nie nur das Polster aus
    return kontaktschatten(o)

# ---------- Auflegen und Kontaktschatten ----------
def ablegen(o, auf, luft=0.0005):
    """Teil senkrecht absenken, bis es auf den Teilen „auf“ (oder dem Boden h = 0) aufliegt – nichts schwebt (Jakob, 09.12.2026)"""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get()
    baeume = [BVHTree.FromObject(t, dg) for t in auf if t and lebt(t)]
    unten = min(v.co.z for v in o.data.vertices)
    tief = unten   # bis zum Boden
    for v in o.data.vertices:
        if v.co.z > unten + 0.06: continue
        for b in baeume:
            hit = b.ray_cast(v.co + Vector((0, 0, 0.0002)), Vector((0, 0, -1)), 1.0)
            if hit[0] is not None: tief = min(tief, v.co.z - hit[0].z)
    o.data.transform(Matrix.Translation((0, 0, -(tief - luft))))
    return o

def kontaktschatten(o, hoehe_max=0.5, staerke=1.0):
    """Weicher Kontaktschatten unter einem stehenden Teil (Umgebungsverdeckung am Boden, vorberechnet): ohne ihn wirken dünne
    Stuhl- und Tischbeine im Browser, als schwebten sie – die Schattenkarte zeichnet 9-mm-Beine nicht.
    Dunkel, wo das Teil den Boden berührt (Füße, Gleiter), sanft auslaufend unter tiefen Flächen (Sitz, Platte). Eine Fläche 1 mm
    über dem Boden mit Alphabild; sie wird Teil des Möbels (Sichtregel blendet beide zusammen). Werkstoff „Kontaktschatten“:
    szenen.js lässt ihn weder Schatten werfen noch empfangen und schreibt keine Tiefe."""
    vs = np.array([v.co[:] for v in o.data.vertices], dtype=np.float32)
    vs = vs[vs[:, 2] < hoehe_max]
    if not len(vs): return o
    x0, x1 = vs[:, 0].min() - 0.12, vs[:, 0].max() + 0.12; y0, y1 = vs[:, 1].min() - 0.12, vs[:, 1].max() + 0.12
    N = 128; px = max(x1 - x0, y1 - y0) / N
    W, H = max(8, int(math.ceil((x1 - x0) / px))), max(8, int(math.ceil((y1 - y0) / px)))
    def raster(sel, gewicht):
        a = np.zeros((H, W), dtype=np.float32)
        ix = np.clip(((sel[:, 0] - x0) / px).astype(int), 0, W - 1); iy = np.clip(((sel[:, 1] - y0) / px).astype(int), 0, H - 1)
        np.add.at(a, (iy, ix), gewicht); return a
    def weich(a, sigma_m):
        s = max(0.6, sigma_m / px); r = int(s * 3) + 1; k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
        a = np.pad(a, r)                                             # Rand null: Kern darf länger sein als das Bild
        a = np.apply_along_axis(lambda z: np.convolve(z, k, 'valid'), 0, a)
        return np.apply_along_axis(lambda z: np.convolve(z, k, 'valid'), 1, a)
    # Berührung: Punkte bis 2 cm über dem Boden, eng; Verdeckung: alles bis hoehe_max, breit und schwach (tiefer = dunkler)
    nah = vs[vs[:, 2] < 0.02]
    kontakt = weich(raster(nah, 1.0), 0.016) if len(nah) else np.zeros((H, W), np.float32)
    kontakt = kontakt / max(np.percentile(kontakt[kontakt > 0], 98) if (kontakt > 0).any() else 1, 1e-6)
    verd = weich(raster(vs, np.exp(-vs[:, 2] / 0.45)), 0.09); verd = verd / max(np.percentile(verd[verd > 0], 97) if (verd > 0).any() else 1, 1e-6)
    alpha = np.clip(0.62 * np.minimum(kontakt, 1) + 0.38 * np.minimum(verd, 1), 0, 0.8) * staerke
    rand = np.minimum.outer(np.minimum(np.arange(H), np.arange(H)[::-1]), np.minimum(np.arange(W), np.arange(W)[::-1])) / 6.0
    alpha *= np.clip(rand, 0, 1)                                     # am Bildrand sicher null
    name = 'kontaktschatten-' + o.name
    img = bpy.data.images.new(name, W, H, alpha=True)
    rgba = np.zeros((H, W, 4), dtype=np.float32); rgba[..., 3] = alpha
    img.pixels.foreach_set(rgba.ravel()); img.filepath_raw = os.path.join(TMP, name + '.png'); img.file_format = 'PNG'; img.save()
    m = bpy.data.materials.get('Kontaktschatten') or werkstoff('Kontaktschatten', '#000000', 1.0, alpha=1.0)
    m = m.copy(); m.name = 'Kontaktschatten ' + o.name
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
    nt.links.new(t.outputs['Color'], b.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UV')
    ecken = [(x0, y0, 0, 0), (x0 + W * px, y0, 1, 0), (x0 + W * px, y0 + H * px, 1, 1), (x0, y0 + H * px, 0, 1)]
    f = bm.faces.new([bm.verts.new((ex, ey, 0.001)) for ex, ey, _, _ in ecken])
    for l, (_, _, u, v) in zip(f.loops, ecken): l[uvl].uv = (u, v)
    f.normal_update()
    if f.normal.z < 0: f.normal_flip()
    d = neu_obj(name, bm, m); merken(d, schatten=False)
    return zusammen(o.name, [o, d])   # zusammen() übernimmt Gruppe und Sichtregel des Möbels

def buecher(name, x, h, z, n, mats, liegend=False, seed=1):
    rnd = random.Random(seed); teile = []; pos = x
    for k in range(n):
        b = rnd.uniform(0.018, 0.035); hh = rnd.uniform(0.2, 0.26); t = rnd.uniform(0.14, 0.17)
        if liegend: teile.append(kasten(f'{name}{k}', x - hh / 2, x + hh / 2, h + k * 0.03, h + k * 0.03 + 0.028, z - t / 2, z + t / 2, mats[k % len(mats)], r=0.002))
        else: teile.append(kasten(f'{name}{k}', pos, pos + b, h, h + hh, z - t / 2, z + t / 2, mats[k % len(mats)], r=0.002)); pos += b + 0.002
    return teile

def handtuch_rolle(name, x, h, z, r, laenge, mat, dreh=0.0, drall=0.0, dicke=0.0065):
    """Gerolltes Frotteehandtuch: Querschnitt eine Spirale aus dem 6,5 mm dicken Tuch (an den Stirnseiten sichtbar), das äußere
    Ende liegt als Lasche auf; leicht abgeflacht wie unter seinem Gewicht. Achse waagerecht, dreh = Richtung (0: entlang x).
    h = Unterkante – die Rolle wird danach mit ablegen() auf ihre Unterlage gesetzt."""
    windungen = max(1.5, (r - dicke * 1.5) / dicke)
    n = int(windungen * 40)
    mitte = [(dicke * 0.9 + (r - dicke / 2 - dicke * 0.9) * k / n, 2 * math.pi * windungen * k / n + drall) for k in range(n + 1)]
    t = dicke * 0.43                                                 # halbe Tuchdicke; Steigung = dicke → feine Fuge zwischen den Lagen
    aussen = [((rr + t) * math.cos(a), (rr + t) * math.sin(a)) for rr, a in mitte]
    innen = [((rr - t) * math.cos(a), (rr - t) * math.sin(a)) for rr, a in mitte]
    umriss = aussen + innen[::-1]
    bm = bmesh.new()
    vs = [bm.verts.new((-laenge / 2, u, v)) for u, v in umriss]
    f = bm.faces.new(vs)
    r_ = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [g for g in r_['geom'] if isinstance(g, bmesh.types.BMVert)]: v.co.x += laenge
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.triangulate(bm, faces=[q for q in bm.faces if len(q.verts) > 4], quad_method='BEAUTY', ngon_method='EAR_CLIP')
    o = neu_obj(name, bm, mat)
    bv = o.modifiers.new('rund', 'BEVEL'); bv.width = 0.0022; bv.segments = 3; bv.limit_method = 'ANGLE'; bv.angle_limit = math.radians(50)
    anwenden(o)
    # Stoff statt Pappe: leicht unrunder Querschnitt, zur Mitte etwas bauchiger, an den Stirnseiten weich eingezogen
    rnd = random.Random(int(drall * 1000) + int(laenge * 1000))
    ph1, ph2 = rnd.uniform(0, 6.28), rnd.uniform(0, 6.28)
    for v in o.data.vertices:
        a_ = math.atan2(v.co.z, v.co.y); t_ = v.co.x / (laenge / 2)
        f = 1 + 0.035 * math.sin(2 * a_ + ph1) + 0.015 * math.sin(3 * a_ + ph2) + 0.025 * (1 - t_ * t_) - 0.04 * max(0.0, abs(t_) - 0.9) / 0.1
        v.co.y *= f; v.co.z *= f
    o.data.transform(Matrix.Diagonal((1.0, 1.05, 0.9, 1.0)))           # abgeflacht unter dem eigenen Gewicht
    o.data.transform(Matrix.Rotation(math.radians(dreh), 4, 'Z'))
    unten = min(v.co.z for v in o.data.vertices)
    o.data.transform(Matrix.Translation(P(x, h, z) - Vector((0, 0, unten))))
    glaetten(o, 50); uv_welt(o, (0.15, 0.15))
    return merken(o)

def gefaltet(name, x, h, z, w, t, dicke, mat):
    o = kasten(name, x - w / 2, x + w / 2, h, h + dicke, z - t / 2, z + t / 2, mat, r=dicke * 0.45, seg=4); uv_welt(o, (0.15, 0.15)); return o

def aussenbild(name, hell='#EEF2F0', gruen='#9DB59A'):
    """Heller Außenraum für Fenster: Himmel oben, weiche grüne Bäume unten (unscharf, wie überstrahlt)"""
    n = 512; yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) / n
    himmel = srgb(hell)[None, None, :] * (0.92 + 0.08 * (1 - yy))[..., None]
    rnd = np.random.default_rng(3); baum = np.zeros((n, n), np.float32)
    for _ in range(40):
        cx, cy, r = rnd.random(), rnd.uniform(0.0, 0.45), rnd.uniform(0.06, 0.16)
        baum += np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * r * r))
    baum = np.clip(baum / baum.max() * 1.6, 0, 1) * (yy < 0.55)
    img = himmel * (1 - baum[..., None] * 0.55) + srgb(gruen)[None, None, :] * baum[..., None] * 0.55
    return bild_neu(name, img)

# ---------- 5a. Pflanzen in modernen Töpfen ----------
# Jakob, 08.12.2026: moderne Töpfe statt Terrakotta, aber mit Erde. Die Poly-Haven-Pflanzen kommen ohne ihren Topf (samt Erde,
# Kieseln, Boden); dafür baut das Skript einen schlichten Topf (Zylinder, konisch oder flache Schale; matte Keramik, Faserzement)
# mit Erde. In Pflanztrögen stehen die Pflanzen ohne Topf direkt in der Erde des Trogs.
def pflanztrog(name, x0, x1, hoehe, z0, z1, mat, wand=0.022, kachel=None):
    """Pflanztrog: vier Wände und Boden aus Platten, innen Erde 3 cm unter dem Rand; gibt die Höhe der Erde zurück"""
    teile = [kasten(name + '-v', x0, x1, 0, hoehe, z1 - wand, z1, mat, r=0.004, kachel=kachel), kasten(name + '-h', x0, x1, 0, hoehe, z0, z0 + wand, mat, r=0.004, kachel=kachel),
             kasten(name + '-l', x0, x0 + wand, 0, hoehe, z0, z1, mat, r=0.004, kachel=kachel), kasten(name + '-r', x1 - wand, x1, 0, hoehe, z0, z1, mat, r=0.004, kachel=kachel)]
    t = zusammen(name, teile)
    erde = hoehe - 0.03
    e = kasten(name + '-erde', x0 + wand, x1 - wand, erde - 0.2, erde, z0 + wand, z1 - wand, erde_werkstoff(), schatten=False); uv_welt(e, (0.3, 0.3))
    TEILE_TROG[:] = [t, e]
    return erde
TEILE_TROG = []   # Trog und Erde des zuletzt gebauten Trogs: mit seinen Pflanzen zu einem Teil verbinden (trog_fertig)
def trog_fertig(name, pflanzen):
    """Trog, Erde und Pflanzen als ein Teil (Sichtregel: nie ein Trog ohne Pflanzen oder Pflanzen ohne Trog)"""
    return zusammen(name, TEILE_TROG + list(pflanzen))

def erde_werkstoff():
    """Blumenerde: dunkelbraun, feine Krümel, einzelne Rindenstücke und Perlite (Bild selbst erzeugt, kachelbar)"""
    if 'Erde' in bpy.data.materials: return bpy.data.materials['Erde']
    n = 512; rnd = np.random.default_rng(11)
    def weich(a, k):
        for ax in (0, 1): a = sum(np.roll(a, s, axis=ax) for s in range(-k, k + 1)) / (2 * k + 1)
        return a
    grob = weich(rnd.random((n, n)).astype(np.float32), 7); fein = weich(rnd.random((n, n)).astype(np.float32), 1)
    hell = (grob - grob.mean()) * 3.0 + (fein - fein.mean()) * 1.6
    img = srgb('#3A2B20')[None, None, :] * np.clip(1 + hell[..., None], 0.45, 1.8)
    rinde = weich((rnd.random((n, n)) > 0.9965).astype(np.float32), 3) > 0.07
    img[rinde] = srgb('#5C4030') * (0.8 + 0.4 * rnd.random((int(rinde.sum()), 1)).astype(np.float32))
    perlit = weich((rnd.random((n, n)) > 0.9988).astype(np.float32), 1) > 0.2
    img[perlit] = srgb('#D9D4CA')
    return werkstoff('Erde', '#3A2B20', 0.96, bild=bild_neu('erde', img))

TEILE_TOPF = []   # Topf und Erde der zuletzt gebauten Pflanze (pflanze() verbindet sie mit der Pflanze)
def topf(name, x, h0, z, r, hoehe, mat, form='zylinder', wand=0.012, erde_unter=0.025):
    """Moderner Topf als Drehkörper (Wand mit Rand, innen hohl bis zur Erde) und Erde; Mitte unten auf (x, h0, z).
    form: zylinder (gerade, kleine Fase unten), konisch (oben weiter) oder schale (niedrig, gerundet)"""
    if form == 'konisch': aussen = [(r * 0.70, 0.0), (r * 0.735, 0.004), (r * 0.995, hoehe - 0.004), (r, hoehe)]
    elif form == 'schale': aussen = [(r * 0.55, 0.0), (r * 0.62, 0.003)] + [(r * (0.62 + 0.38 * math.sin(t * math.pi / 2)), hoehe * t) for t in (0.2, 0.4, 0.6, 0.8, 1.0)]
    else: aussen = [(r * 0.955, 0.0), (r * 0.985, 0.004), (r, 0.014), (r, hoehe)]
    ri = aussen[-1][0] - wand; boden = hoehe - erde_unter - 0.02
    profil = [(0.0, 0.0)] + aussen + [(aussen[-1][0] - wand * 0.5, hoehe + 0.0015), (ri, hoehe), (ri * 0.985, boden), (0.0, boden)]
    bm = bmesh.new(); seg = 64; ringe = []
    for rr, hh in profil:
        if rr < 1e-6: ringe.append([bm.verts.new(P(x, h0 + hh, z))])
        else: ringe.append([bm.verts.new(P(x + rr * math.cos(2 * math.pi * k / seg), h0 + hh, z + rr * math.sin(2 * math.pi * k / seg))) for k in range(seg)])
    for a, b in zip(ringe, ringe[1:]):
        if len(a) == 1: [bm.faces.new((a[0], b[(k + 1) % seg], b[k])) for k in range(seg)]
        elif len(b) == 1: [bm.faces.new((a[k], a[(k + 1) % seg], b[0])) for k in range(seg)]
        else: [bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k])) for k in range(seg)]
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = neu_obj(name, bm, mat); glaetten(o, 28); uv_welt(o, (0.4, 0.4)); merken(o)
    e = zylinder(name + '-erde', x, h0 + hoehe - erde_unter - 0.004, z, ri * 0.995, 0.004, erde_werkstoff(), 48, r_oben=ri * 0.9, schatten=False)
    uv_welt(e, (0.3, 0.3))
    TEILE_TOPF[:] = [o, e]
    return o, h0 + hoehe - erde_unter   # Höhe der Erdoberfläche

def pflanze(id, x, h, z, dreh=0.0, skala=1.0, topf_mat=None, form='zylinder', topf_r=None, topf_h=None, im_trog=False):
    """Poly-Haven-Topfpflanze ohne ihren Topf: im modernen Topf (Unterkante auf h) oder direkt in einem Trog (im_trog: h = Erde)"""
    vor = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glob.glob(os.path.join(PH, 'modelle', id, '*.gltf'))[0])
    neu = [o for o in bpy.data.objects if o not in vor]
    meshes = [o for o in neu if o.type == 'MESH']
    for o in meshes:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_parent_inverse.identity(); o.matrix_world = mw
    for o in neu:
        if o.type != 'MESH': bpy.data.objects.remove(o)
    alt = [o for o in meshes if o.name.split('.')[0].endswith('_pot')]
    weg = [o for o in meshes if any(o.name.split('.')[0].endswith(s) for s in ('_pot', '_dirt', '_pebbles', '_ground'))]
    vs = [o.matrix_world @ v.co for o in alt for v in o.data.vertices]
    rand_h = max(v.z for v in vs); rr = max(max(v.x for v in vs) - min(v.x for v in vs), max(v.y for v in vs) - min(v.y for v in vs)) / 2
    cx, cy = (max(v.x for v in vs) + min(v.x for v in vs)) / 2, (max(v.y for v in vs) + min(v.y for v in vs)) / 2
    for o in weg: bpy.data.objects.remove(o)
    rest = [o for o in meshes if lebt(o)]
    bpy.ops.object.select_all(action='DESELECT')
    for o in rest: o.select_set(True)
    bpy.context.view_layer.objects.active = rest[0]
    if len(rest) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = id
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # Ursprung = Mitte des alten Topfrands (dort beginnt die Erde); drehen, skalieren, vereinfachen
    o.data.transform(Matrix.Translation(Vector((-cx, -cy, -rand_h))))
    o.data.transform(Matrix.Rotation(math.radians(dreh), 4, 'Z')); o.data.transform(Matrix.Scale(skala, 4))
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if tris > 16000:
        d = o.modifiers.new('weniger', 'DECIMATE'); d.ratio = 16000 / tris; anwenden(o)
    if im_trog: erde = h
    else:
        r = topf_r or rr * skala * 0.92; th = topf_h or rand_h * skala * 0.86
        _, erde = topf(id + '-topf', x, h, z, r, th, topf_mat, form)
    o.data.transform(Matrix.Translation(P(x, erde + 0.004, z)))
    print(f'  Pflanze {id:18s} Erde {erde:.2f}  Topf {"Trog" if im_trog else form}')
    merken(o)
    # Pflanze, Topf und Erde sind ein Teil: blendet die Sichtregel die Pflanze aus, bleibt kein leerer Topf mit Erde stehen
    if not im_trog: o = zusammen(id + '-im-topf', [o] + TEILE_TOPF)
    return o

# ---------- 5b. SCHÄFER-Logo in 3D ----------
# Jakob, 08.12.2026: in jedem Raum das SCHÄFER-Logo, je nach Raum farbig, silbern, schwarz oder weiß, damit es sich nicht mit der
# Einrichtung beißt, und dreidimensional. Umrisse aus tools/schaefer-logo-vektor.py (Schriftzug und Band getrennt), als
# Buchstaben mit Tiefe und Abstand zur Wand (Schattenfuge); das Band trägt vorn das Originalbild (farbig) bzw. dessen Helligkeit
# (silbern, schwarz, weiß), so bleibt seine Drehung lesbar.
VORLAGEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'vorlagen')
LOGO_FARBEN = {   # Schriftzug: Farbe, Rauheit, Metall; Band: Helligkeit des Originals von … bis
    'farbig': (('#009FE3', 0.32, 0.0), None),
    'silber': (('#D3D6D9', 0.3, 1.0), (0.42, 0.92)),
    'schwarz': (('#1C1D1F', 0.5, 0.0), (0.05, 0.42)),
    'edelstahl': (('#DADDDF', 0.36, 0.5), (0.58, 0.96)),   # gebürsteter Edelstahl: halbmetallisch, damit er im Raum hell bleibt (voll metallisch spiegelte er fast schwarz)
    'anthrazit': (('#4A4F54', 0.38, 0.55), (0.26, 0.62)),  # Anthrazit mit leichtem Metallglanz (nicht tiefschwarz)
    'weiss': (('#F2F1EE', 0.55, 0.0), (0.62, 0.98)),
}
def logo_band_bild(art):
    name = f'logo-band-{art}'
    if name in BILDER: return BILDER[name]
    src = pixel(bild_laden(os.path.join(os.path.dirname(VORLAGEN), '..', 'public', 'welt', 'bilder', 'schaefer-logo.png')))
    rgb, a = src[..., :3].copy(), src[..., 3]
    # Farben über den Rand hinaus fortsetzen: Kanten nehmen keine Hintergrundfarbe an
    voll = a > 0.5
    for _ in range(12):
        nb = np.zeros_like(rgb); cnt = np.zeros(a.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            m = np.roll(voll, (dy, dx), (0, 1)); nb += np.roll(rgb, (dy, dx), (0, 1)) * m[..., None]; cnt += m
        neu_ = (~voll) & (cnt > 0); rgb[neu_] = nb[neu_] / cnt[neu_][:, None]; voll = voll | neu_
    if LOGO_FARBEN[art][1]:
        lo, hi = LOGO_FARBEN[art][1]
        L = rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
        L = (L - L[a > 0.5].min()) / max(1e-4, L[a > 0.5].max() - L[a > 0.5].min())
        rgb = np.repeat((lo + (hi - lo) * np.clip(L, 0, 1))[..., None], 3, axis=2)
    img = bild_neu(name, rgb); BILDER[name] = img
    return img

def abstandhalter(name, teile, z, abstand, r=0.006):
    """Zwei Abstandhalter (Ø 12 mm) zwischen Wand (z) und Logo-Rückseite: Kandidaten im Raster über dem Logo, gültig nur, wo ein
    Strahl von vorn das Logo trifft; davon der linkeste und der rechteste in mittlerer Höhe"""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get()
    baeume = [BVHTree.FromObject(o, dg) for o in teile]
    vs = [v.co for o in teile for v in o.data.vertices]
    x0, x1, h0, h1 = min(v.x for v in vs), max(v.x for v in vs), min(v.z for v in vs), max(v.z for v in vs)
    gueltig = []
    for i in range(1, 24):
        for j in range(1, 10):
            px, ph_ = x0 + (x1 - x0) * i / 24, h0 + (h1 - h0) * j / 10
            start = P(px, ph_, z + 1.0)
            if any(b.ray_cast(start, Vector((0, 1, 0)), 2.0)[0] is not None for b in baeume):   # Blickrichtung −z (glTF) = +y (Blender)
                gueltig.append((px, ph_, abs(ph_ - (h0 + h1) / 2)))
    if len(gueltig) < 2: return
    links = min(gueltig, key=lambda g: g[0] + g[2] * 0.6); rechts = max(gueltig, key=lambda g: g[0] - g[2] * 0.6)
    mat = werkstoff('Abstandhalter Edelstahl', '#C3C7CB', 0.28, 1.0)
    for k, (px, ph_, _) in enumerate((links, rechts)):
        hl = zylinder(f'{name}-halter{k}', 0, -abstand / 2, 0, r, abstand, mat, 24)
        hl.data.transform(Matrix.Rotation(math.radians(90), 4, 'X')); hl.data.transform(Matrix.Translation(P(px, ph_, z + abstand / 2)))

def svg_kurve(datei):
    vor = set(bpy.data.objects)
    bpy.ops.import_curve.svg(filepath=datei)
    neu = [o for o in bpy.data.objects if o not in vor and o.type == 'CURVE']
    bpy.ops.object.select_all(action='DESELECT')
    for o in neu: o.select_set(True)
    bpy.context.view_layer.objects.active = neu[0]
    if len(neu) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4)   # 2D-Kurven lassen sich nicht per transform_apply festschreiben
    for c in list(o.users_collection):
        if c != bpy.context.scene.collection: c.objects.unlink(o)
    if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
    return o

def logo(name, x, h, z, breite, art, tiefe=0.01, abstand=0.025, ebene='wand', nur_band=False, nur_wort=False, halter=True):
    """3D-Logo: Mitte des Logos auf (x, h), Rückseite abstand vor der Wandfläche z (ebene 'wand': Rückwand, Blick nach +z;
    'links'/'rechts': an der Seitenwand bei x, Blick in den Raum); breite = ganze Logobreite (Schriftzug und Band) in m.
    nur_band: nur das Band-Emblem (die „Coils“), breite = Breite des Bands; nur_wort: nur der Schriftzug, breite = seine Breite.
    Standard (Jakob, 08.12.2026): freistehend ausgeschnitten, 1 cm dick, 2,5 cm vor der Wand auf zwei kleinen Abstandhaltern
    aus Edelstahl (halter) – sie sitzen nur dort, wo hinter ihnen Logo ist (Strahltest), möglichst weit auseinander"""
    import addon_utils
    addon_utils.enable('io_curve_svg', default_set=False)
    lage = json.load(open(os.path.join(VORLAGEN, 'schaefer-logo.json')))
    bw, bh = lage['bild']
    w = svg_kurve(os.path.join(VORLAGEN, 'schaefer-logo-wort.svg')); b = svg_kurve(os.path.join(VORLAGEN, 'schaefer-logo-band.svg'))
    # SVG-Einheiten → Bildpixel über die bekannte Lage des Schriftzugs im Bild
    bb = [w.matrix_world @ Vector(c) for c in w.bound_box]
    wx0, wx1, wy1 = min(v.x for v in bb), max(v.x for v in bb), max(v.y for v in bb)
    px0, py0, px1, _ = lage['wort']; s = (wx1 - wx0) / (px1 - px0)
    # Mitte (Bildpixel) und Breite: ganzes Logo oder nur das Band
    if nur_band:
        bx0, by0, bx1, by1 = lage['band']; cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2; f = breite / ((bx1 - bx0) * s)
        bpy.data.objects.remove(w); w = None
    elif nur_wort:
        cx, cy = (px0 + px1) / 2, (py0 + lage['wort'][3]) / 2; f = breite / ((px1 - px0) * s)
        bpy.data.objects.remove(b); b = None
    else: cx, cy = bw / 2, bh / 2; f = breite / (bw * s)
    # Bildpixel (px, py) → Logo-Ebene in m, Mitte = 0
    M = Matrix.Scale(f, 4) @ Matrix.Translation(Vector((-(wx0 + (cx - px0) * s), -(wy1 - (cy - py0) * s), 0)))
    teile = []
    farbe, rau, metall = LOGO_FARBEN[art][0]
    wort_mat = werkstoff(f'Logo Schriftzug {art}', farbe, rau, metall)
    band_mat = werkstoff(f'Logo Band {art}', '#9FB6C8', rau, 0.0 if art in ('farbig', 'schwarz', 'weiss') else metall, bild=logo_band_bild(art))
    for o, mat in ((w, wort_mat), (b, band_mat)):
        if o is None: continue
        o.data.transform(M)
        o.data.dimensions = '2D'; o.data.fill_mode = 'BOTH'; o.data.extrude = tiefe / 2
        # feine Kante (0,4 mm): die Fugen um die Punkte des Ä sind im Logo nur 2 Bildpunkte breit und blieben sonst zu
        o.data.bevel_depth = 0.0004; o.data.bevel_resolution = 1; o.data.resolution_u = 8
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.convert(target='MESH')
        o = bpy.context.view_layer.objects.active; o.name = f'{name}-{"band" if mat is band_mat else "wort"}'
        o.data.materials.clear(); o.data.materials.append(mat)
        # Bildkoordinaten: Logo-Ebene → Bildpixel (vor dem Drehen an die Wand)
        for l in list(o.data.uv_layers): o.data.uv_layers.remove(l)
        uv = o.data.uv_layers.new(name='UV')
        for p in o.data.polygons:
            for li in p.loop_indices:
                co = o.data.vertices[o.data.loops[li].vertex_index].co
                uv.data[li].uv = ((cx + co.x / (f * s)) / bw, 1 - (cy - co.y / (f * s)) / bh)
        # an die Wand: Logo-Ebene (x, y, Tiefe z) → Blender (x, −z, y), Tiefe zum Betrachter
        o.data.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
        if ebene == 'links': o.data.transform(Matrix.Rotation(math.radians(90), 4, 'Z'))
        if ebene == 'rechts': o.data.transform(Matrix.Rotation(math.radians(-90), 4, 'Z'))
        vor = abstand + tiefe / 2
        ort = P(x, h, z + vor) if ebene == 'wand' else P(x + vor, h, z) if ebene == 'links' else P(x - vor, h, z)
        o.data.transform(Matrix.Translation(ort))
        glaetten(o, 30); merken(o); teile.append(o)
    if halter and ebene == 'wand' and abstand > 0.004: abstandhalter(name, teile, z, abstand)
    vs = [v.co for o in teile for v in o.data.vertices]
    print(f'  Logo {art:8s} x {min(v.x for v in vs):6.2f}…{max(v.x for v in vs):6.2f}  h {min(v.z for v in vs):5.2f}…{max(v.z for v in vs):5.2f}')
    return teile

# ---------- 5c. SCHÄFER-Coils als echter 3D-Aufsteller ----------
# Jakob, 08.12.2026: auf einem Sideboard das Band-Emblem „wirklich 3D, so dass die Coils ineinander haken“. Zwei gerollte
# Blechbänder (Zylinderschalen) mit parallelen Achsen, Mitten um 1,1 Radien versetzt: Jedes Band hat dort eine Lücke, wo das
# andere hindurchläuft – so greifen beide ineinander wie im Logo, ohne sich zu schneiden. Die Enden laufen schräg spitz aus.
# Farbe entlang des Bands von Silber nach SCHÄFER-Blau (wie im Logo), Rückseite heller. Steht auf einem runden Sockel.
def coil_band(name, mitte, r, w0, w1, a0, a1, mat, dicke=0.0016, n=96):
    """Gerolltes Band: Zylinderschale um die z-Achse (Logo-Ebene x/y), Winkel a0…a1 (Grad), Breite längs z von w0 bis w1;
    an beiden Enden schräg spitz (Breite läuft auf 15 % aus, versetzt). UV: u längs des Bands (0 … 1)"""
    bm = bmesh.new(); reihen = []
    for k in range(n + 1):
        t = k / n; a = math.radians(a0 + (a1 - a0) * t)
        # Spitzen: auf den letzten 18 % schräg auslaufen (eine Kante bleibt, die andere läuft zu)
        sp0 = min(1.0, t / 0.18); sp1 = min(1.0, (1 - t) / 0.18)
        lo = w0 + (w1 - w0) * (1 - sp0) * 0.85
        hi = w1 - (w1 - w0) * (1 - sp1) * 0.85
        reihe = []
        for rr in (r, r - dicke):
            px, py = mitte[0] + rr * math.cos(a), mitte[1] + rr * math.sin(a)
            reihe.append((bm.verts.new((px, py, lo)), bm.verts.new((px, py, hi))))
        reihen.append(reihe)
    innen = set()   # Innenseite der Rolle: im Bild die obere Hälfte (hell), Außenseite unten (blau)
    for k in range(n):
        (ao_lo, ao_hi), (ai_lo, ai_hi) = reihen[k]; (bo_lo, bo_hi), (bi_lo, bi_hi) = reihen[k + 1]
        bm.faces.new((ao_lo, bo_lo, bo_hi, ao_hi)); innen.add(bm.faces.new((ai_hi, bi_hi, bi_lo, ai_lo)))
        bm.faces.new((ao_hi, bo_hi, bi_hi, ai_hi)); bm.faces.new((ai_lo, bi_lo, bo_lo, ao_lo))
    (a_lo, a_hi), (i_lo, i_hi) = reihen[0]; bm.faces.new((a_lo, a_hi, i_hi, i_lo))
    (a_lo, a_hi), (i_lo, i_hi) = reihen[-1]; bm.faces.new((i_lo, i_hi, a_hi, a_lo))
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    lay = bm.loops.layers.uv.new('UV')
    for f in bm.faces:
        for l in f.loops:
            # u längs des Bands aus dem Winkel des Eckpunkts
            ang = math.degrees(math.atan2(l.vert.co.y - mitte[1], l.vert.co.x - mitte[0]))
            while ang < a0 - 1: ang += 360
            while ang > a1 + 1: ang -= 360
            l[lay].uv = ((ang - a0) / (a1 - a0), 0.75 if f in innen else 0.25)
    o = neu_obj(name, bm, mat); glaetten(o, 50)
    return o

def coils_bild():
    """Verlauf längs des Bands: Silber → SCHÄFER-Blau (wie das Band im Logo)"""
    if 'coils-verlauf' in BILDER: return BILDER['coils-verlauf']
    # Außenseite (untere Bildhälfte): von hellem Blau an der Spitze zu SCHÄFER-Blau; Innenseite (obere Hälfte): Silber
    n = 256; t = np.linspace(0, 1, n, dtype=np.float32)[None, :, None]
    k = np.clip(t / 0.45, 0, 1) ** 0.7
    aussen = srgb('#9AD3F2')[None, None, :] * (1 - k) + srgb('#0077C2')[None, None, :] * k
    innen = srgb('#F4F6F8')[None, None, :] * (1 - k * 0.6) + srgb('#9DB4C4')[None, None, :] * (k * 0.6)
    img = np.concatenate([np.repeat(aussen, 8, axis=0), np.repeat(innen, 8, axis=0)], axis=0)   # Zeile 0 = unten (v = 0)
    BILDER['coils-verlauf'] = bild_neu('coils-verlauf', img); return BILDER['coils-verlauf']

def coils_aufsteller(name, x, h, z, hoehe=0.3, dreh=38.0, neigung=-24.0, sockel_mat=None):
    """3D-Aufsteller (Jakob, 08.12.2026): zwei ineinandergreifende Coils, geneigt wie das Emblem im Logo, stehen auf der Spitze
    des unteren Bands auf einem flachen runden Sockel. Unterkante Sockel auf (x, h, z); hoehe = Höhe der Coils; dreh = Drehung
    um die Hochachse, so dass das Emblem dem üblichen Blick auf den Spind (Perspektive von rechts vorn) zugewandt ist."""
    mat = werkstoff('Coils Metall', '#5BB8E6', 0.3, 0.25, bild=coils_bild(), beidseitig=True)
    r = 1.0   # Einheitsgröße, danach skaliert; Mitten 0,9 r versetzt, Lücken dort, wo das andere Band hindurchläuft
    teile = [coil_band(name + '-oben', (0.0, 0.45 * r), r, -0.6, 0.6, 16.0, 292.0, mat, dicke=0.05, n=200),
             coil_band(name + '-unten', (0.0, -0.45 * r), r, -0.6, 0.6, 196.0, 472.0, mat, dicke=0.05, n=200)]
    o = zusammen(name, [merken(t) for t in teile])
    # Logo-Ebene (x, y): wie im Logo geneigt, dann aufstellen (y nach oben, Bandbreite zum Betrachter), leicht eingedreht
    o.data.transform(Matrix.Rotation(math.radians(neigung), 4, 'Z'))
    o.data.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
    o.data.transform(Matrix.Rotation(math.radians(16), 4, 'Z'))
    vs = [v.co for v in o.data.vertices]
    o.data.transform(Matrix.Scale(hoehe / (max(v.z for v in vs) - min(v.z for v in vs)), 4))
    # auf die Spitze stellen: tiefster Punkt = Auflage
    tief = min((v.co for v in o.data.vertices), key=lambda c: c.z).copy()
    o.data.transform(Matrix.Translation(-tief))
    o.data.transform(Matrix.Rotation(math.radians(dreh), 4, 'Z'))
    d = 0.01    # Sockel (Ø 13 cm, 1 cm: der Aufsteller steht sichtbar sicher)
    o.data.transform(Matrix.Translation(P(x, h + d, z)))
    glaetten(o, 60)
    sm = sockel_mat or werkstoff('Sockel Edelstahl', '#C9CDD1', 0.3, 1.0)
    zylinder(name + '-sockel', x, h, z, 0.065, d, sm, 64, rund=0.0015)
    return o

# ---------- 5d. SCHÄFER-Coils als Skulptur, gekippt wie im Logo ----------
# Jakob, 09.12.2026: Der Aufsteller „muss so gekippt sein, damit es passt und gut aussieht … auf höchster Qualität“. Form und Lage
# kommen jetzt aus dem Logo selbst: tools/schaefer-coils-anpassen.py passt zwei gerollte Bänder (Zylinderschalen mit parallelen
# Achsen, Enden schräg angeschnitten) samt Blickrichtung so an, dass ihre Ansicht dem Emblem im Logo entspricht (Ergebnis
# tools/vorlagen/schaefer-coils-3d.json). Die Skulptur wird so gedreht, dass sie aus der Startansicht der Seite genau wie im
# Logo erscheint; sie sitzt auf einem schlanken Edelstahlstab über einer Bodenplatte. Silbernes Band Edelstahl, das andere
# SCHÄFER-Blau metallic (wie im Logo: links silbern, rechts blau), Blech 2,5 mm mit gerundeten Kanten.
COILS_3D = os.path.join(VORLAGEN, 'schaefer-coils-3d.json')
def coils_baender():
    """Die beiden Bänder in Objektkoordinaten (Achse z, Radius 1) und die Blickdrehung R aus der Anpassung"""
    d = json.load(open(COILS_3D)); p = d['p']
    ax, ay, az = p[0], p[1], p[2]
    Rx = Matrix.Rotation(ax, 3, 'X'); Ry = Matrix.Rotation(ay, 3, 'Y'); Rz = Matrix.Rotation(az, 3, 'Z')
    R = Rz @ Ry @ Rx
    D, r2, w, dz = p[6], p[7], p[8], p[9]
    b1 = dict(c=(0.0, D / 2), r=1.0, z0=-w / 2, z1=w / 2, a0=p[10], a1=p[10] + p[11], s0=p[12], s1=p[13])
    b2 = dict(c=(0.0, -D / 2), r=r2, z0=-w / 2 + dz, z1=w / 2 + dz, a0=p[14], a1=p[14] + p[15], s0=p[16], s1=p[17])
    return R, b1, b2

def coils_band_netz(bm, B, dicke, na=240, nz=12):
    """Gerolltes Band mit Blechdicke: Außenfläche (Radius r), Innenfläche (r − dicke), Kanten ringsum; Enden schräg angeschnitten
    (Anfangs- und Endwinkel ändern sich längs der Achse). Liefert die Eckpunkte (Objektkoordinaten) für die spätere Drehung."""
    def pkt(t, u, rr):
        zm = u - 0.5; z = B['z0'] + (B['z1'] - B['z0']) * u
        a0 = B['a0'] + B['s0'] * zm; a1 = B['a1'] + B['s1'] * zm
        a = math.radians(a0 + (a1 - a0) * t)
        return Vector((B['c'][0] + rr * math.cos(a), B['c'][1] + rr * math.sin(a), z))
    r = B['r']; aus, inn = [], []
    for i in range(na + 1):
        aus.append([bm.verts.new(pkt(i / na, j / nz, r)) for j in range(nz + 1)])
        inn.append([bm.verts.new(pkt(i / na, j / nz, r - dicke)) for j in range(nz + 1)])
    for i in range(na):
        for j in range(nz):
            bm.faces.new((aus[i][j], aus[i + 1][j], aus[i + 1][j + 1], aus[i][j + 1]))
            bm.faces.new((inn[i][j + 1], inn[i + 1][j + 1], inn[i + 1][j], inn[i][j]))
    for i in range(na):   # Längskanten (oben/unten)
        bm.faces.new((aus[i][0], inn[i][0], inn[i + 1][0], aus[i + 1][0]))
        bm.faces.new((aus[i + 1][nz], inn[i + 1][nz], inn[i][nz], aus[i][nz]))
    for j in range(nz):   # Stirnkanten (Bandenden)
        bm.faces.new((aus[0][j + 1], inn[0][j + 1], inn[0][j], aus[0][j]))
        bm.faces.new((aus[na][j], inn[na][j], inn[na][j + 1], aus[na][j + 1]))

def coils_skulptur(name, x, h, z, hoehe=0.3, kamera=(2.14, 1.44, 4.16), sockel_mat=None):
    """Coils-Skulptur auf (x, h, z) (Unterkante Bodenplatte, glTF-Sicht); hoehe = Höhe der Bänder; kamera = Startansicht der
    Seite (glTF-Sicht), aus der die Skulptur wie das Logo erscheint"""
    R, b1, b2 = coils_baender()
    edel = werkstoff('Coils Edelstahl', '#E4E9EE', 0.22, 0.7)      # hell, leicht bläulich wie im Logo
    blau = werkstoff('Coils SCHÄFER-Blau', '#0A9BE0', 0.26, 0.35)   # Logo-Blau #009FE3, Metalliclack
    # Blickrichtung → Lage im Raum: Ansicht (rechts, oben, zum Betrachter) der Kamera auf die Skulptur
    mitte = Vector((x, h + 0.06 + hoehe / 2, z)); kam = Vector(kamera)
    vorn = (kam - mitte).normalized()                         # zum Betrachter
    rechts = Vector((0, 1, 0)).cross(vorn).normalized(); oben = vorn.cross(rechts)
    B = Matrix((rechts, oben, vorn)).transposed()              # Spalten: Ansichtsachsen in Raumkoordinaten (glTF)
    M = B @ R
    teile, alle = [], []
    for k, (band, mat) in enumerate(((b1, edel), (b2, blau))):
        bm = bmesh.new(); coils_band_netz(bm, band, 0.0)       # Dicke folgt nach dem Skalieren (in m)
        bm.verts.ensure_lookup_table()
        o = neu_obj(f'{name}-band{k}', bm, mat); teile.append(o)
        for v in o.data.vertices: alle.append(M @ v.co)
    # Maßstab: Höhe der Bänder = hoehe
    hs = [v.y for v in alle]; s = hoehe / (max(hs) - min(hs))
    for o in teile: bpy.data.objects.remove(o)
    teile = []
    tief = None
    for k, (band, mat) in enumerate(((b1, edel), (b2, blau))):
        bm = bmesh.new(); coils_band_netz(bm, band, 0.0025 / s)
        for v in bm.verts:
            g = M @ v.co * s                                   # glTF-Sicht, noch ohne Lage
            v.co = Vector((g.x, -g.z, g.y))                    # → Blender
        bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        o = neu_obj(f'{name}-band{k}', bm, mat)
        b = o.modifiers.new('kante', 'BEVEL'); b.width = 0.0009; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(60)
        anwenden(o); glaetten(o, 50)
        teile.append(o)
        lo = min(o.data.vertices, key=lambda v: v.co.z).co.copy()
        if tief is None or lo.z < tief.z: tief = lo
    # Lage: Mitte der Bänder über (x, z), tiefster Punkt 6 cm über der Platte (Stab)
    vs = [v.co for o in teile for v in o.data.vertices]
    cx = (min(v.x for v in vs) + max(v.x for v in vs)) / 2; cy = (min(v.y for v in vs) + max(v.y for v in vs)) / 2
    stab_h = 0.06; platte = 0.012
    ziel = P(x, h + platte + stab_h, z)
    versatz = Vector((ziel.x - cx, ziel.y - cy, ziel.z - tief.z))
    for o in teile: o.data.transform(Matrix.Translation(versatz))
    tief = tief + versatz
    teile = [merken(t) for t in teile]
    # Stab Ø 8 mm vom tiefsten Punkt senkrecht auf die Bodenplatte; Platte darunter, mittig unter dem Stab
    sm = sockel_mat or werkstoff('Sockel Edelstahl gebürstet', '#BFC4C8', 0.32, 0.9)
    sx, sz = tief.x, -tief.y
    stab = zylinder(name + '-stab', sx, h + platte, sz, 0.004, stab_h + 0.004, sm, 24)
    sockel = kasten(name + '-platte', sx - 0.07, sx + 0.07, h, h + platte, sz - 0.05, sz + 0.05, sm, r=0.002)
    vs = [v.co for t in teile for v in t.data.vertices]
    print(f'  Coils-Skulptur x {min(v.x for v in vs):.3f}…{max(v.x for v in vs):.3f}  z {-max(v.y for v in vs):.3f}…{-min(v.y for v in vs):.3f}'
          f'  h {min(v.z for v in vs):.3f}…{max(v.z for v in vs):.3f}  Stab bei ({sx:.3f}, {sz:.3f})')
    # ein Teil (Sichtregel): Bänder, Stab und Platte verschwinden nur gemeinsam
    return zusammen(name, teile + [stab, sockel])

def logo_scheibe(name, x, h, z, d=0.85, abstand=0.025, dicke=0.01):
    """Rundes Logo-Schild (Jakob, 08.12.2026): flache Scheibe 1 cm dick, mit Abstand vor der Wand (verdeckter Abstandshalter),
    darauf die Coils und darunter der Schriftzug im Original-Blau, je 3 mm erhaben. Mitte auf (x, h), Wandfläche bei z"""
    schild = werkstoff('Schild weiß satiniert', '#F3F2EF', 0.5)
    halter = werkstoff('Abstandshalter', '#6E7378', 0.4, 0.6)
    vorn = z + abstand + dicke
    s = zylinder(name + '-scheibe', 0, -dicke / 2, 0, d / 2, dicke, schild, 96, rund=0.0025)
    s.data.transform(Matrix.Rotation(math.radians(90), 4, 'X')); s.data.transform(Matrix.Translation(P(x, h, z + abstand + dicke / 2)))
    hl = zylinder(name + '-halter', 0, -abstand / 2, 0, 0.09, abstand, halter, 32)
    hl.data.transform(Matrix.Rotation(math.radians(90), 4, 'X')); hl.data.transform(Matrix.Translation(P(x, h, z + abstand / 2)))
    logo(name + '-coils', x, h + 0.1 * d, vorn, 0.36 * d, 'farbig', tiefe=0.003, abstand=0.0, nur_band=True)
    logo(name + '-wort', x, h - 0.2 * d, vorn, 0.66 * d, 'farbig', tiefe=0.003, abstand=0.0, nur_wort=True)
    return s

# ---------- 6. Raumhülle ----------
def huelle(name, hoehe, links_x, rechts_x, tiefe, boden, wand, decke, wand_links=None, wand_rechts=None, sockel=None, sockel_h=0.06,
           fenster_loch=None):
    """Boden, Rückwand, Seitenwände, Decke – genau so groß wie der Raum (Jakob, 08.12.2026: nichts ragt über die Wände hinaus).
    links_x/rechts_x = Innenflächen der Seitenwände (gebaut für 900 mm Spind); die Seitenwände gehören zu den Gruppen links/rechts
    und rücken mit der Spindbreite, Boden, Rückwand und Decke tragen extras.dehnen: Die Seite zieht ihre Ecken links und rechts
    des Spinds mit (Texturkoordinaten mit, also ohne Verzerren). fenster_loch: (x0, x1, h0, h1) in der Rückwand – rückt mit nach links"""
    AKT[0] = 'fest'; RAUM.update(H=hoehe, L=links_x, R=rechts_x, T=tiefe)
    L, R = links_x, rechts_x
    b = flaeche('boden', [(L, 0, WAND_Z), (R, 0, WAND_Z), (R, 0, tiefe), (L, 0, tiefe)], boden, (0, 1, 0), kachel_of(boden))
    if fenster_loch:
        x0, x1, h0, h1 = fenster_loch
        ws = [flaeche(f'rueckwand{k}', [(a, c, WAND_Z), (b_, c, WAND_Z), (b_, d, WAND_Z), (a, d, WAND_Z)], wand, (0, 0, 1), kachel_of(wand))
              for k, (a, b_, c, d) in enumerate([(L, x0, 0, hoehe), (x1, R, 0, hoehe), (x0, x1, 0, h0), (x0, x1, h1, hoehe)])]
        rw = zusammen('rueckwand', ws); rw['kachel'] = list(kachel_of(wand))
    else:
        rw = flaeche('rueckwand', [(L, 0, WAND_Z), (R, 0, WAND_Z), (R, hoehe, WAND_Z), (L, hoehe, WAND_Z)], wand, (0, 0, 1), kachel_of(wand))
    de = flaeche('decke', [(L, hoehe, WAND_Z), (R, hoehe, WAND_Z), (R, hoehe, tiefe), (L, hoehe, tiefe)], decke, (0, -1, 0), kachel_of(decke))
    for o in (b, rw, de): o['dehnen'] = True
    AKT[0] = 'links'
    wl = wand_links or wand
    flaeche('wand-links', [(L, 0, WAND_Z), (L, 0, tiefe), (L, hoehe, tiefe), (L, hoehe, WAND_Z)], wl, (1, 0, 0), kachel_of(wl))
    with haengt('links'):
        if sockel: sockelleiste('sockel-links', [(L, WAND_Z), (L, tiefe)], sockel_h, sockel)
    with haengt('hinten'):
        if sockel: sockelleiste('sockel-hinten-l', [(L, WAND_Z), (-SPIND_HALB - 0.01, WAND_Z)], sockel_h, sockel)
    AKT[0] = 'rechts'
    wr = wand_rechts or wand
    flaeche('wand-rechts', [(R, 0, WAND_Z), (R, 0, tiefe), (R, hoehe, tiefe), (R, hoehe, WAND_Z)], wr, (-1, 0, 0), kachel_of(wr))
    with haengt('rechts'):
        if sockel: sockelleiste('sockel-rechts', [(R, WAND_Z), (R, tiefe)], sockel_h, sockel)
    with haengt('hinten'):
        if sockel: sockelleiste('sockel-hinten-r', [(SPIND_HALB + 0.01, WAND_Z), (R, WAND_Z)], sockel_h, sockel)
    AKT[0] = 'fest'
    for o in bpy.context.scene.objects:
        if o.name.split('.')[0] in ('boden', 'rueckwand', 'decke', 'wand-links', 'wand-rechts') or o.name.startswith('rueckwand'): o['huelle'] = True
    return b

KACHELN = {}
RAUM = {}   # Maße des gerade gebauten Raums (Höhe, Innenflächen links/rechts, Tiefe) für die Sichtregeln
def kachel_of(mat):
    return KACHELN.get(mat.name, (2.0, 2.0)) if mat else (2.0, 2.0)
def mit_kachel(mat, tex, faktor=1.0):
    k = kachel(tex); KACHELN[mat.name] = (k[0] * faktor, k[1] * faktor); return mat

# ---------- 7. Räume ----------
# Farben schlicht und modern (Jakob, 08.12.2026), damit das blaue SCHÄFER-Logo überall passt: helle Grau- und Weißtöne, Holz,
# Anthrazit; Akzente nur noch in gedämpftem Blaugrau.
def umkleide():
    H, L, R, T = 2.9, -3.3, 3.3, 5.2
    boden = mit_kachel(werkstoff('Boden Vinyl grau gesprenkelt', tex='concrete_floor_01', ton='#9D9B97', kontrast=0.4, rau_faktor=0.8, normal=0.3), 'concrete_floor_01', 0.45)
    wand = mit_kachel(werkstoff('Putz hellgrau', tex='plastered_wall', ton='#DAD7D1', kontrast=0.3, normal=0.5, rau_plus=0.1), 'plastered_wall')
    decke = mit_kachel(werkstoff('Decke weiß', tex='white_plaster_02', ton='#EEECE8', kontrast=0.3, normal=0.3, leuchten=('#F4F2EE', 0.35)), 'white_plaster_02')
    sockel = werkstoff('Sockelleiste grau', '#A7A49F', 0.5)
    filz = mit_kachel(werkstoff('Filz hellgrau', tex='rough_linen', ton='#BDBFBF', kontrast=0.5, normal=0.8), 'rough_linen', 0.5)
    ahorn = mit_kachel(werkstoff('Ahorn hell', tex='white_maple_veneer', ton='#D9C4A3', kontrast=0.9, erhalt=0.3, normal=0.5), 'white_maple_veneer')
    lamelle = werkstoff('Lamellen Eiche', tex='oak_veneer_01', ton='#B48B60', kontrast=0.9, erhalt=0.35, normal=0.5)
    samt = werkstoff('Samt blaugrau', tex='velour_velvet', ton='#5F6B75', kontrast=0.6, normal=0.6)
    eiche = werkstoff('Eiche Füße', tex='oak_veneer_01', ton='#8C6A48', kontrast=0.8, erhalt=0.3)
    frottee_w = werkstoff('Frottee weiß', tex='terry_cloth', ton='#EDEBE6', kontrast=0.6, normal=1.0)
    frottee_g = werkstoff('Frottee hellgrau', tex='terry_cloth', ton='#B4B8B9', kontrast=0.7, normal=1.0)
    stahl_s = werkstoff('Stahl anthrazit', '#2E3236', 0.45, 0.6)
    weiss = werkstoff('Tür weiß', '#F1F0EC', 0.35)
    zarge = werkstoff('Zarge grau', '#B9B7B3', 0.4, 0.3)
    edel = werkstoff('Edelstahl', '#C8CCCF', 0.25, 1.0)
    licht = werkstoff('Licht warm', '#FFF4E2', 0.5, leuchten=('#FFF1DC', 6.0))
    ring = werkstoff('Leuchtenring', '#F2F1EE', 0.4)
    keramik = mit_kachel(werkstoff('Keramik weiß matt', tex='white_plaster_02', ton='#E9E7E2', kontrast=0.2, normal=0.2, rau_plus=0.15), 'white_plaster_02', 0.3)
    huelle('umkleide', H, L, R, T, boden, wand, decke, sockel=sockel, sockel_h=0.06)
    # Decke: Einbauleuchten im Raster
    with haengt('decke'):
        for ix, x in enumerate((-2.2, -0.9, 0.0, 0.9, 2.2)):
            for z in (0.5, 1.9, 3.3):
                AKT[0] = 'fest'; einbauleuchte(f'downlight{ix}{z}', x, z, H, licht, ring)
    # ---- links: Bank mit Korb, Filzpaneele, Pflanztrog, Tür, Schuhregal
    AKT[0] = 'links'
    kontaktschatten(bank('bank', -2.15, -0.85, WAND_Z + 0.01, 0.38, 0.45, ahorn))
    korb = ph('wicker_basket_01', -1.15, 0.0, WAND_Z + 0.2, dreh=4, skala=1.0)
    # Handtuchrollen im Korb: drei unten nebeneinander, zwei oben in den Mulden dazwischen – jede liegt auf (ablegen), nichts schwebt
    unten = [ablegen(handtuch_rolle(f'handtuch{k}', -1.15 + dx, 0.06, WAND_Z + 0.2, 0.034, 0.2, f, dreh=90 + dz, drall=k * 1.7), [korb])
             for k, (dx, dz, f) in enumerate([(-0.074, 3, frottee_w), (0.0, -2, frottee_g), (0.074, 1, frottee_w)])]
    oben = [ablegen(handtuch_rolle(f'handtuch{k + 3}', -1.15 + dx, 0.16, WAND_Z + 0.2 + 0.006, 0.033, 0.2, f, dreh=90 + dz, drall=k * 2.3 + 0.6), [korb] + unten)
            for k, (dx, dz, f) in enumerate([(-0.037, -1, frottee_g), (0.037, 2, frottee_w)])]
    kontaktschatten(zusammen('korb-mit-handtuechern', [korb] + unten + oben))
    gefaltet('handtuch-gefaltet', -1.75, 0.45, WAND_Z + 0.2, 0.30, 0.22, 0.045, frottee_g)
    gefaltet('handtuch-gefaltet2', -1.75, 0.495, WAND_Z + 0.2, 0.29, 0.21, 0.04, frottee_w)
    # Statt der Filzpaneele: die SCHÄFER-Coils (Kreisform) im Original-Blau, freistehend auf zwei Abstandhaltern (Jakob, 08.12.2026)
    with haengt('hinten'):
        logo('logo-coils', -1.55, 1.52, WAND_Z, 0.6, 'farbig', tiefe=0.01, abstand=0.025, nur_band=True)
    # Pflanztrog aus Ahorn mit Pflanzen direkt in der Erde
    hoch = pflanztrog('trog', -3.24, -2.32, 0.62, WAND_Z + 0.01, WAND_Z + 0.53, ahorn, kachel=(0.6, 2.4))
    trog_fertig('trog-bepflanzt', [pflanze('potted_plant_02', -2.96, hoch, WAND_Z + 0.3, dreh=20, skala=0.76, im_trog=True),
                                   pflanze('potted_plant_01', -2.6, hoch, WAND_Z + 0.3, dreh=-30, skala=0.7, im_trog=True)])
    # Tür in der linken Wand und Schuhregal (steht auf dem Boden) davor
    with haengt('links'):
        tuer('zimmertuer', L, 2.3, 1.01, 2.11, weiss, zarge, edel, seite=1)
    regal = [kasten(f'schuhregal{k}', L, L + 0.32, 0.12 + k * 0.28, 0.14 + k * 0.28, 1.0, 2.0, stahl_s, r=0.003) for k in range(3)]
    regal += [kasten(f'schuhregal-w{k}', L, L + 0.32, 0.0, 0.7, zz, zz + 0.02, stahl_s, r=0.003) for k, zz in enumerate((1.0, 1.98))]
    zusammen('schuhregal', regal)
    for k, zz in enumerate((1.25, 1.7)):
        inhalt('schuhe', L + 0.17, 0.42, zz, dreh=90 - (k * 6), skala=1.0)
    # ---- rechts: Lamellenwand aus Eiche mit dem SCHÄFER-Logo, Sessel mit Pouf und Tisch, Pflanze, Filzpaneele an der Seitenwand
    AKT[0] = 'rechts'
    with haengt('hinten'):
        latten('lamellen', 0.95, 2.25, 0.0, H - 0.01, WAND_Z + 0.001, 0.045, 0.035, 0.018, lamelle)
    sessel_samt('sessel', 1.55, 0.75, -24, samt, eiche)
    kontaktschatten(pouf('pouf', 2.45, 0.9, 0.24, 0.42, samt))
    kontaktschatten(ph('coffee_table_round_01', 1.95, 0.0, 1.45, skala=0.56))
    pflanze('potted_plant_01', 2.85, 0.0, WAND_Z + 0.42, dreh=60, skala=1.05, topf_mat=keramik, form='zylinder', topf_r=0.2, topf_h=0.44)
    # Garderobe an der Seitenwand (gehört in eine Umkleide): Eichenleiste mit fünf mattschwarzen Haken, darüber eine Hutablage
    # auf zwei Konsolen. (Ein Spiegel wirkt im Browser ohne echte Spiegelung wie eine graue Tafel.)
    with haengt('rechts'):
        schwarz_m = werkstoff('Haken schwarz matt', '#1E2023', 0.6, 0.2)
        z0, z1 = 1.45, 2.75
        teile = [kasten('garderobe-leiste', R - 0.022, R, 1.52, 1.62, z0, z1, eiche, r=0.004, kachel=(0.6, 0.6)),
                 kasten('garderobe-ablage', R - 0.26, R, 1.86, 1.885, z0, z1, eiche, r=0.004, kachel=(0.6, 0.6))]
        for k in range(2):
            zk = z0 + 0.12 + k * (z1 - z0 - 0.24)
            teile.append(kasten(f'garderobe-konsole{k}', R - 0.22, R, 1.8, 1.86, zk - 0.01, zk + 0.01, schwarz_m))
        for k in range(5):
            zk = z0 + 0.15 + k * (z1 - z0 - 0.3) / 4
            teile.append(rohr(f'garderobe-haken{k}', [(R - 0.022, 1.58, zk), (R - 0.085, 1.565, zk), (R - 0.1, 1.6, zk)], 0.006, schwarz_m, 10))
        teile += [gefaltet('garderobe-tuch1', R - 0.13, 1.885, 2.42, 0.2, 0.3, 0.045, frottee_w),
                  gefaltet('garderobe-tuch2', R - 0.13, 1.93, 2.43, 0.19, 0.28, 0.04, frottee_w)]
        zusammen('garderobe', teile)

def werkstatt():
    H, L, R, T = 4.0, -3.6, 3.6, 5.6
    boden = mit_kachel(werkstoff('Epoxidboden grau', tex='garage_floor', ton='#9EA09F', kontrast=0.5, rau_faktor=0.55, normal=0.3), 'garage_floor')
    wand = mit_kachel(werkstoff('Ziegel weiß gestrichen', tex='painted_brick', ton='#E7E5E0', kontrast=0.45, normal=0.9), 'painted_brick', 1.0)
    decke = mit_kachel(werkstoff('Decke Beton hell', tex='concrete_slab_wall', ton='#D7D6D2', kontrast=0.4, normal=0.4), 'concrete_slab_wall')
    sockel = werkstoff('Sockel anthrazit', '#3B3F43', 0.6)
    anthrazit = werkstoff('Werkzeugwand anthrazit', '#2B2E31', 0.7)
    schwarz = werkstoff('Schrank anthrazit matt', '#272A2D', 0.8, 0.0)
    # Werkbank-Schränke in der typischen SCHÄFER-Werkstattausführung: Korpus Lichtgrau RAL 7035, Fronten Enzianblau RAL 5010
    korpus7035 = werkstoff('Werkstattschrank Korpus RAL 7035', '#C9CDC8', 0.6)
    front5010 = werkstoff('Werkstattschrank Front RAL 5010', '#1D4F86', 0.55)
    regal7035 = werkstoff('Fachbodenregal RAL 7035', '#CDD0CC', 0.55, 0.1)
    alu = werkstoff('Griff Aluminium', '#B8BCBF', 0.3, 1.0)
    buche = mit_kachel(werkstoff('Buche Massivholz', tex='kitchen_wood', ton='#C99D6B', kontrast=0.9, erhalt=0.4, normal=0.6), 'kitchen_wood', 0.5)
    led = werkstoff('LED-Leiste', '#FFFFFF', 0.5, leuchten=('#F4F7FF', 8.0))
    leucht = werkstoff('Leuchte innen', '#FFF6E8', 0.5, leuchten=('#FFF2DD', 6.0))
    kabel = werkstoff('Kabel schwarz', '#151617', 0.5)
    kasten_blau = werkstoff('Sichtlagerkasten blau', '#1E5AA8', 0.38)      # SCHÄFER-Shop-Blau (RAL 5015-nah)
    kasten_grau = werkstoff('Sichtlagerkasten grau', '#8E9396', 0.42)
    etikett = werkstoff('Etikett weiß', '#F4F4F2', 0.6)
    huelle('werkstatt', H, L, R, T, boden, wand, decke, sockel=sockel, sockel_h=0.1)
    # Wandsockel mittelgrau gestrichen bis 1,0 m (Ziegel bleibt sichtbar) – gehört zur jeweiligen Wand
    unten = mit_kachel(werkstoff('Ziegel anthrazit gestrichen', tex='painted_brick', ton='#6F777C', kontrast=0.5, normal=0.9), 'painted_brick', 1.0)   # mittelgrau: schwarze Spinde gehen nicht unter
    AKT[0] = 'fest'
    with haengt('hinten'):
        a = flaeche('anstrich-hinten', [(L, 0, WAND_Z + 0.001), (R, 0, WAND_Z + 0.001), (R, 1.0, WAND_Z + 0.001), (L, 1.0, WAND_Z + 0.001)], unten, (0, 0, 1), kachel_of(unten)); a['dehnen'] = True
        # SCHÄFER-Logo farbig, groß auf dem weiß gestrichenen Ziegel über dem Spind (wie ein Firmenschild in der Halle): Unterkante
        # 2,44 m über dem höchsten Spind (Sitzbank und Schrägdach ≈ 2,38 m), rechts 20 cm Luft zu den Hängeschränken (ab x 0,95)
        logo('logo', -0.1, 2.62, WAND_Z, 1.8, 'farbig', tiefe=0.01, abstand=0.025)
    AKT[0] = 'links'
    with haengt('links'): flaeche('anstrich-links', [(L + 0.001, 0, WAND_Z), (L + 0.001, 0, T), (L + 0.001, 1.0, T), (L + 0.001, 1.0, WAND_Z)], unten, (1, 0, 0), kachel_of(unten))
    AKT[0] = 'rechts'
    with haengt('rechts'): flaeche('anstrich-rechts', [(R - 0.001, 0, WAND_Z), (R - 0.001, 0, T), (R - 0.001, 1.0, T), (R - 0.001, 1.0, WAND_Z)], unten, (-1, 0, 0), kachel_of(unten))
    # ---- rechts: Werkbank (steht) mit Werkzeugwand und Hängeschränken (hängen an der Rückwand)
    AKT[0] = 'rechts'
    x0, x1, zt = 0.95, 3.15, WAND_Z + 0.70
    kasten('werkbank-platte', x0, x1, 0.86, 0.90, WAND_Z + 0.005, zt, buche, r=0.004, kachel=kachel_of(buche))
    for k, (a, b) in enumerate([(x0 + 0.02, x0 + 0.62), (x1 - 0.62, x1 - 0.02)]):
        schrank(f'unterschrank{k}', a, b, 0.04, 0.86, WAND_Z + 0.02, zt - 0.04, korpus7035, front5010, alu, schubladen=5)
        kasten(f'sockel-uk{k}', a + 0.02, b - 0.02, 0.0, 0.04, WAND_Z + 0.05, zt - 0.1, schwarz)
    kasten('werkbank-ablage', x0 + 0.62, x1 - 0.62, 0.18, 0.2, WAND_Z + 0.05, zt - 0.08, schwarz)
    HAENGT[0] = 'hinten'
    kasten('werkzeugwand', x0, x1, 0.9, 1.9, WAND_Z + 0.001, WAND_Z + 0.02, anthrazit, r=0.003)
    leisten = [kasten(f'leiste{k}', x0 + 0.05, x1 - 0.05, h, h + 0.03, WAND_Z + 0.02, WAND_Z + 0.045, schwarz, r=0.003) for k, h in enumerate((1.45, 1.8))]
    zusammen('werkzeugleisten', leisten)
    for k in range(2):
        schrank(f'haengeschrank{k}', x0 + k * 1.1, x0 + (k + 1) * 1.1, 2.0, 2.6, WAND_Z + 0.001, WAND_Z + 0.36, korpus7035, front5010, alu, faecher=2)
    kasten('led', x0 + 0.02, x1 - 0.02, 1.985, 2.0, WAND_Z + 0.25, WAND_Z + 0.27, led, schatten=False)
    # Werkzeug in Reihen an der Wand wie in der Vorlage (Poly Haven): Mitte jeder Reihe auf der Leiste, vor der Wand
    def an_wand(id, x, hm, s=1.0, dreh=0):
        o = ph(id, x, 1.0, WAND_Z + 0.2, dreh=dreh, skala=s, max_dreiecke=4000)
        w, hh, t = ph_masse(o)
        if t > hh:   # liegt flach (Länge nach vorn): aufstellen
            o.data.transform(Matrix.Rotation(math.radians(-90), 4, 'X'))
        vs = [v.co for v in o.data.vertices]
        cx, cy = (min(v.x for v in vs) + max(v.x for v in vs)) / 2, (min(v.z for v in vs) + max(v.z for v in vs)) / 2
        o.data.transform(Matrix.Translation(Vector((x - cx, (-(WAND_Z + 0.048)) - max(v.y for v in vs), hm - cy))))
        return o
    reihe1, reihe2 = 1.33, 1.67
    for k, x in enumerate((1.08, 1.32, 1.56)): an_wand('screwdrivers_02', x, reihe1, 1.0)
    for k in range(5): an_wand('pliers', 1.78 + k * 0.085, reihe1, 0.95 + 0.05 * (k % 2))
    for k in range(4): an_wand('screwdrivers_02', 2.3 + k * 0.17, reihe1 - 0.02, 0.8)
    for k, x in enumerate((1.08, 1.24)): an_wand('cross_pein_hammer', x, reihe2 + 0.02, 0.9 + 0.1 * k)
    an_wand('measuring_tape_01', 1.42, reihe2, 1.0)
    for k in range(9): an_wand('combination_wrench', 1.62 + k * 0.075, reihe2, 0.62 + 0.06 * k)
    for k in range(4): an_wand('pliers', 2.38 + k * 0.09, reihe2, 1.05)
    an_wand('cross_pein_hammer', 2.86, reihe2 + 0.02, 1.0)
    ph('wall_clock', 3.0, 2.85, WAND_Z + 0.024, skala=1.0, ohne=('glass',))
    HAENGT[0] = None
    ph('Drill_01', 2.55, 0.9, WAND_Z + 0.42, dreh=-30)
    # Pendelleuchten über der Werkbank
    with haengt('decke'):
        for k, x in enumerate((1.5, 2.6)):
            pendel(f'pendel{k}', x, WAND_Z + 0.9, H, 2.75, 0.2, schwarz, kabel, leucht, 'kuppel', 0.2)
    # ---- links: Fachbodenregal mit SCHÄFER-Sichtlagerkästen (steht); kein AST31 (Jakob, 09.12.2026)
    AKT[0] = 'links'
    # Fachbodenregal (Jakob, 09.12.2026: SCHÄFER statt fremdem Stahl-Holz-Regal): Winkelstützen und Fachböden mit Abkantung in
    # Lichtgrau RAL 7035, Kreuzverband hinten; darin Sichtlagerkästen, überwiegend SCHÄFER-Blau. Maße GESCHÄTZT nach Shopfotos.
    x0, x1, z0, z1 = -2.0, -0.72, WAND_Z + 0.03, WAND_Z + 0.53
    hoehen = [0.1, 0.48, 0.86, 1.24, 1.62, 2.0]
    teile = fachbodenregal('regal', x0, x1, z0, z1, hoehen, regal7035)
    farbe = lambda j, i: kasten_grau if (j * 3 + i * 5) % 7 == 3 else kasten_blau
    for j, h in enumerate(hoehen[1:5]):
        for i in range(4):
            teile += sichtlagerkasten(f'kasten{j}{i}', x0 + 0.17 + i * 0.313, h, (z0 + z1) / 2, 0.27, 0.44, 0.2, farbe(j, i), etikett)
    for i in range(3):   # unten große Kästen
        teile += sichtlagerkasten(f'kasten-gross{i}', x0 + 0.23 + i * 0.41, hoehen[0], (z0 + z1) / 2, 0.37, 0.46, 0.25, kasten_grau if i == 1 else kasten_blau, etikett)
    # Regal und Inhalt sind ein Teil: blendet die Sichtregel das Regal aus, verschwinden die Kästen mit (schweben nie frei)
    zusammen('regal', teile)
    # Links neben dem Regal (Jakob, 09.12.2026: „neben das Regal kann wieder was hin“, statt des AST31): Werkstatt-
    # Schubladenschrank wie unter der Werkbank (Korpus RAL 7035, Fronten RAL 5010, Buche-Arbeitsplatte), darauf drei kleine
    # Sichtlagerkästen. Maße GESCHÄTZT (übliche Schubladenschränke ≈ 1000 × 600 × 1000 mm), Schubladen von unten hoch nach oben flach.
    x0, x1, z0, z1 = -3.2, -2.18, WAND_Z + 0.02, WAND_Z + 0.62
    teile = [kasten('sschrank-sockel', x0 + 0.02, x1 - 0.02, 0.0, 0.05, z0 + 0.03, z1 - 0.06, schwarz),
             kasten('sschrank-platte', x0 - 0.01, x1 + 0.01, 0.96, 1.0, z0, z1 + 0.02, buche, r=0.004, kachel=kachel_of(buche))]
    korpus = kasten('sschrank-korpus', x0, x1, 0.05, 0.96, z0, z1 - 0.019, korpus7035, r=0.002)
    fronten, griffe, h = [], [], 0.05
    for k, hs in enumerate((0.27, 0.2, 0.15, 0.12, 0.09, 0.08)):
        a, b = h + 0.0015, h + hs - 0.0015; h += hs
        fronten.append(kasten(f'sschrank-sch{k}', x0 + 0.003, x1 - 0.003, a, b, z1 - 0.019, z1, front5010, r=0.002))
        griffe.append(kasten(f'sschrank-gr{k}', (x0 + x1) / 2 - 0.16, (x0 + x1) / 2 + 0.16, b - 0.03, b - 0.018, z1, z1 + 0.022, alu, r=0.003))
    for i in range(3):
        teile += sichtlagerkasten(f'sschrank-kasten{i}', x0 + 0.2 + i * 0.31, 1.0, z0 + 0.22, 0.27, 0.36, 0.17, kasten_grau if i == 1 else kasten_blau, etikett)
    zusammen('schubladenschrank', teile + [korpus] + fronten + griffe)

def buero():
    H, L, R, T = 2.9, -3.4, 3.4, 5.2
    boden = mit_kachel(werkstoff('Eiche hell Dielen', tex='laminate_floor_02', ton='#C2AE95', kontrast=0.85, erhalt=0.25, normal=0.6), 'laminate_floor_02')
    wand = mit_kachel(werkstoff('Putz warmweiß', tex='plastered_wall', ton='#E3E0DA', kontrast=0.3, normal=0.5, rau_plus=0.1), 'plastered_wall')
    decke = mit_kachel(werkstoff('Decke weiß', tex='white_plaster_02', ton='#EFEFEB', kontrast=0.3, normal=0.3, leuchten=('#F2F3EF', 0.35)), 'white_plaster_02')
    sockel = werkstoff('Sockelleiste hellgrau', '#C9C5BE', 0.5)
    weiss = werkstoff('HPL weiß', '#F2F2EE', 0.35)
    gestell = werkstoff('Rohr weiß', '#ECECE8', 0.3, 0.2)
    eiche_stuhl = werkstoff('Eiche massiv geölt', tex='oak_veneer_01', ton='#B39877', kontrast=0.9, erhalt=0.15, normal=0.35, rau_plus=0.05)
    boucle = mit_kachel(werkstoff('Bouclé greige', tex='wool_boucle', ton='#B9B1A4', kontrast=0.7, normal=1.0), 'wool_boucle')
    filz = werkstoff('Filzgleiter', '#3A3836', 0.9)
    schwarz = werkstoff('Stoffschirm anthrazit', '#2A2C2E', 0.85)
    kabel = werkstoff('Kabel', '#111111', 0.5)
    leucht = werkstoff('Licht warm', '#FFF4E2', 0.5, leuchten=('#FFF1DC', 5.0))
    rahmen = werkstoff('Fensterrahmen weiß', '#F4F4F1', 0.4)
    glas = werkstoff('Glas', '#DDE6E6', 0.05, alpha=0.18)
    aussen = werkstoff('Außen hell', '#FFFFFF', 1.0, leuchten=('#FFFFFF', 1.0), bild=aussenbild('aussen-buero'))
    gardine = mit_kachel(werkstoff('Gardine Leinen', tex='rough_linen', ton='#E2DFD8', kontrast=0.4, normal=0.6, beidseitig=True, alpha=0.62), 'rough_linen', 0.5)
    keramik = mit_kachel(werkstoff('Keramik weiß matt', tex='white_plaster_02', ton='#EEEDE8', kontrast=0.2, normal=0.2, rau_plus=0.15), 'white_plaster_02', 0.3)
    huelle('buero', H, L, R, T, boden, wand, decke, sockel=sockel, sockel_h=0.07)
    # ---- links: Fenster in der Seitenwand mit Gardinen (alles hängt an der linken Wand), Sideboard mit Deko, Pflanze
    AKT[0] = 'links'
    zf0, zf1, hf0, hf1 = 1.2, 3.0, 0.85, 2.55
    with haengt('links'):
        flaeche('fenster-aussen', [(L + 0.002, hf0, zf0), (L + 0.002, hf0, zf1), (L + 0.002, hf1, zf1), (L + 0.002, hf1, zf0)], aussen, (1, 0, 0))
        rt = [kasten('fr-u', L, L + 0.07, hf0 - 0.06, hf0, zf0 - 0.06, zf1 + 0.06, rahmen, r=0.004), kasten('fr-o', L, L + 0.07, hf1, hf1 + 0.06, zf0 - 0.06, zf1 + 0.06, rahmen, r=0.004),
              kasten('fr-v', L, L + 0.07, hf0, hf1, zf0 - 0.06, zf0, rahmen, r=0.004), kasten('fr-h', L, L + 0.07, hf0, hf1, zf1, zf1 + 0.06, rahmen, r=0.004),
              kasten('fr-m', L, L + 0.06, hf0, hf1, (zf0 + zf1) / 2 - 0.03, (zf0 + zf1) / 2 + 0.03, rahmen, r=0.004),
              kasten('fensterbank', L, L + 0.2, hf0 - 0.09, hf0 - 0.06, zf0 - 0.1, zf1 + 0.1, weiss, r=0.004)]
        zusammen('fensterrahmen', rt)
        kasten('fensterglas', L + 0.03, L + 0.032, hf0, hf1, zf0, zf1, glas, schatten=False)
        rohr('gardinenstange', [(L + 0.14, H - 0.12, zf0 - 0.45), (L + 0.14, H - 0.12, zf1 + 0.45)], 0.012, kabel)
        for k, (a, b) in enumerate([(zf0 - 0.42, zf0 + 0.2), (zf1 - 0.2, zf1 + 0.42)]):
            o = vorhang(f'gardine{k}', 0, b - a, 0.02, H - 0.13, 0, gardine, falten=6, tiefe=0.06)
            o.data.transform(Matrix.Rotation(math.radians(-90), 4, 'Z')); o.data.transform(Matrix.Translation(P(L + 0.12, 0, a)))
    kontaktschatten(ph('modern_wooden_cabinet', -1.75, 0.0, WAND_Z + 0.27, skala_xyz=(0.62, 1.0, 0.9)))
    ph('ceramic_vase_02', -2.3, 0.68, WAND_Z + 0.25, skala=0.9)
    ph('ceramic_vase_03', -2.12, 0.68, WAND_Z + 0.2, skala=0.85)
    # SCHÄFER-Coils als Skulptur auf dem Sideboard, gekippt wie im Logo (Blick aus der Startansicht der Seite)
    coils_skulptur('coils-3d', -1.5, 0.68, WAND_Z + 0.24, hoehe=0.3)
    pflanze('potted_plant_04', -1.15, 0.68, WAND_Z + 0.25, skala=1.2, topf_mat=keramik, form='zylinder', topf_r=0.075, topf_h=0.13)
    pflanze('potted_plant_01', -2.95, 0.0, 0.5, dreh=10, skala=1.15, topf_mat=keramik, form='zylinder', topf_r=0.21, topf_h=0.46)
    # ---- rechts: Pflanztrog, darüber (wo das grüne Filzpaneel hing) die SCHÄFER-Coils in gebürstetem Edelstahl, runder Tisch
    # mit Schalenstühlen, Trommelleuchte hoch genug, dass sie die Coils aus der Perspektive nicht verdeckt
    AKT[0] = 'rechts'
    hoch = pflanztrog('trog', 0.95, 2.35, 0.66, WAND_Z + 0.01, WAND_Z + 0.4, weiss)
    trog_fertig('trog-bepflanzt', [pflanze('potted_plant_02', x, hoch, WAND_Z + 0.25, dreh=d, skala=sk * 0.85, im_trog=True)
                                   for x, sk, d in [(1.22, 0.95, 0), (1.65, 0.8, 70), (2.08, 1.0, 140)]])
    with haengt('hinten'):
        logo('coils', 1.65, 1.72, WAND_Z, 0.74, 'edelstahl', tiefe=0.01, abstand=0.025, nur_band=True)
    kontaktschatten(tisch_rund('tisch', 1.75, 1.35, 0.45, 0.74, weiss, gestell, beine=4, spreiz=0.05))
    # Eichenstühle mit Bouclé-Polster statt der Kunststoff-Schalenstühle (Jakob, 09.12.2026: „schöne Designerstühle“)
    for k, d in enumerate((-60, 60, 180)):
        a = math.radians(d); eichenstuhl(f'stuhl{k}', 1.75 + math.sin(a) * 0.66, 1.35 + math.cos(a) * 0.66, d + 180, eiche_stuhl, boucle, filz)
    with haengt('decke'):
        pendel('trommel', 1.75, 1.35, H, 2.3, 0.26, schwarz, kabel, leucht, 'trommel', 0.22)

def beton():
    H, L, R, T = 3.3, -3.6, 3.6, 5.6
    boden = mit_kachel(werkstoff('Fischgrät Eiche', tex='herringbone_parquet', ton='#B09272', kontrast=0.9, erhalt=0.35, normal=0.6), 'herringbone_parquet')
    wand = mit_kachel(werkstoff('Sichtbeton', tex='concrete_wall_004', ton='#B4B1AB', kontrast=0.55, normal=0.7), 'concrete_wall_004')
    decke = mit_kachel(werkstoff('Betondecke', tex='concrete_slab_wall', ton='#ACA9A3', kontrast=0.5, normal=0.6), 'concrete_slab_wall')
    stahl = werkstoff('Stahl anthrazit', '#25272A', 0.5, 0.6)
    glas = werkstoff('Glas', '#DDE6E6', 0.05, alpha=0.15)
    aussen = werkstoff('Außen hell', '#FFFFFF', 1.0, leuchten=('#FFFFFF', 1.1), bild=aussenbild('aussen-beton', '#F2F1EC', '#A3B39A'))
    boucle = mit_kachel(werkstoff('Bouclé hell', tex='wool_boucle', ton='#D9D3C7', kontrast=0.3, normal=0.5), 'wool_boucle', 1.0)
    teppich = mit_kachel(werkstoff('Teppich Wolle', tex='poly_wool_herringbone', ton='#C2BBB0', kontrast=0.6, normal=0.8), 'poly_wool_herringbone', 0.5)
    papier = werkstoff('Papierleuchte', '#F5F1E8', 0.9, leuchten=('#FFEBD0', 0.6))
    buch = [werkstoff(f'Buch{k}', c, 0.7) for k, c in enumerate(('#C9B79B', '#4B5A57', '#8E9AA3', '#E7E1D4', '#2F3438'))]
    faserzement = mit_kachel(werkstoff('Faserzement anthrazit', tex='concrete_slab_wall', ton='#4B4D4F', kontrast=0.45, normal=0.5, rau_plus=0.1), 'concrete_slab_wall', 0.4)
    keramik_g = werkstoff('Keramik grau matt', '#8E9194', 0.7)
    huelle('beton', H, L, R, T, boden, wand, decke, sockel=None, fenster_loch=(-3.25, -1.05, 0.55, 2.85))
    # Unterzug quer durch den Raum (hängt an der Decke, genau so breit wie der Raum)
    with haengt('decke'):
        u = kasten('unterzug', L, R, H - 0.42, H, 2.0, 2.4, decke, kachel=kachel_of(decke), schatten=False); u['dehnen'] = True
    # ---- links: großes Stahlfenster (Rückwand), Pflanzen, Sofa an der Seitenwand (steht)
    AKT[0] = 'links'
    fenster_wand('fenster', -3.25, -1.05, 0.55, 2.85, WAND_Z, stahl, glas, aussen, sprossen=(4, 4), laibung=0.22, laibung_mat=wand, bank_mat=wand)
    pflanze('potted_plant_01', -1.45, 0.0, WAND_Z + 0.45, dreh=-20, skala=1.3, topf_mat=faserzement, form='konisch', topf_r=0.27, topf_h=0.5)
    pflanze('potted_plant_02', -2.7, 0.0, WAND_Z + 0.38, dreh=40, skala=1.2, topf_mat=faserzement, form='schale', topf_r=0.3, topf_h=0.3)
    sofa = [kasten('sofa-sitz', L + 0.1, L + 0.95, 0.12, 0.42, 1.3, 3.4, boucle, r=0.08, seg=5),
            kasten('sofa-lehne', L + 0.05, L + 0.3, 0.12, 0.82, 1.25, 3.45, boucle, r=0.1, seg=6),
            kasten('sofa-arm1', L + 0.05, L + 0.95, 0.12, 0.62, 1.2, 1.42, boucle, r=0.09, seg=6),
            kasten('sofa-arm2', L + 0.05, L + 0.95, 0.12, 0.62, 3.28, 3.5, boucle, r=0.09, seg=6),
            kasten('sofa-kissen1', L + 0.28, L + 0.93, 0.4, 0.56, 1.42, 2.34, boucle, r=0.09, seg=6),
            kasten('sofa-kissen2', L + 0.28, L + 0.92, 0.4, 0.545, 2.36, 3.28, boucle, r=0.09, seg=6)]
    for o in sofa: uv_welt(o, kachel_of(boucle))
    zusammen('sofa', sofa)
    kasten('sofa-sockel', L + 0.12, L + 0.9, 0.0, 0.12, 1.3, 3.4, stahl, r=0.01)
    # ---- rechts: Sideboard mit Büchern und Vasen, darüber das SCHÄFER-Logo farbig; Sitzgruppe statt des einzelnen Sessels
    AKT[0] = 'rechts'
    ph('modern_wooden_cabinet', 1.9, 0.0, WAND_Z + 0.27, skala_xyz=(0.78, 1.0, 0.9))
    zusammen('buecher', buecher('buch', 1.0, 0.68, WAND_Z + 0.2, 7, buch, seed=4))
    zusammen('buecher-liegend', buecher('buchl', 2.35, 0.68, WAND_Z + 0.22, 3, buch[2:], liegend=True, seed=6))
    ph('ceramic_vase_01', 1.75, 0.68, WAND_Z + 0.22, skala=0.9)
    ph('ceramic_vase_04', 2.05, 0.68, WAND_Z + 0.25, skala=0.8)
    pflanze('potted_plant_04', 2.62, 0.68, WAND_Z + 0.22, skala=1.1, topf_mat=keramik_g, form='zylinder', topf_r=0.075, topf_h=0.13)
    with haengt('hinten'):
        logo('logo', 1.9, 1.5, WAND_Z, 1.15, 'farbig', tiefe=0.01, abstand=0.02)
    # Sitzgruppe (Jakob, 08.12.2026: der einzelne Sessel stand „herrenlos“): zwei Sessel mit Eichengestell und Lederpolster
    # einander zugewandt um einen niedrigen runden Tisch auf dem Teppich, Papier-Stehleuchte in der Ecke, Bücher auf dem Tisch
    kasten('teppich', 1.35, 3.4, 0.0, 0.012, 1.0, 2.85, teppich, r=0.004, kachel=kachel_of(teppich))
    t = ph('coffee_table_round_01', 2.4, 0.012, 2.0, skala_xyz=(0.72, 0.62, 0.72))
    oben = max(v.co.z for v in t.data.vertices)
    ph('modern_arm_chair_01', 1.62, 0.012, 1.32, dreh=48, skala=0.92)
    ph('modern_arm_chair_01', 3.16, 0.012, 1.32, dreh=-48, skala=0.92)
    zusammen('tischbuecher', buecher('tbuch', 2.34, oben, 2.04, 2, buch[:2], liegend=True, seed=9))
    # schlanke Stehleuchte: Papierschirm auf Stahlrohr mit Tellerfuß (ein Teil)
    zusammen('stehleuchte', [zylinder('stehleuchte-schirm', 3.34, 0.92, 0.5, 0.11, 0.55, papier, 48),
                             rohr('stehleuchte-stab', [(3.34, 0.02, 0.5), (3.34, 0.93, 0.5)], 0.009, stahl, 12),
                             zylinder('stehleuchte-fuss', 3.34, 0.0, 0.5, 0.14, 0.02, stahl, 40, rund=0.004)])

# ---------- 8. Schreiben ----------
# Sichtregeln (Jakob, 08.12.2026): Was an einer Wand oder an der Decke hängt, fiele herunter, sobald diese Fläche aus der Kamera
# nicht zu sehen ist (Wände und Decke sind nur von innen sichtbar) – solche Teile blendet die Seite dann aus. Auf dem Boden
# stehende Teile bleiben; sie verschwinden nur, wenn sie viel vom Spind oder vom Bild verdecken (Regel in szenen.js).
# extras.sicht je Teil (aus haengt(…) beim Bauen):
#   links / rechts  hängt an der linken bzw. rechten Seitenwand (Tür, Fenster, Gardinen, Paneele, Rolltor, Sockelleiste)
#   hinten          hängt an der Rückwand (Bilder, Logo, Paneele, Lamellen, Werkzeugwand, Hängeschränke, Fenster)
#   decke           hängt an der Decke (Leuchten, Unterzug)
#   aussen          Außenraum hinter einem Fenster der Rückwand (weg, wenn die Kamera hinter der Rückwand oder über der Decke ist)
def sicht_markieren():
    n = {}
    for objs in GRUPPEN.values():
        for o in objs:
            if not lebt(o) or o.type != 'MESH': continue
            if o.get('sicht'): n[o['sicht']] = n.get(o['sicht'], 0) + 1
    print('  Sichtregeln:', n)

EINSTELLUNG = {   # Abstand der Gruppen links/rechts von der Spindkante (m)
    'umkleide': (0.25, 0.25), 'werkstatt': (0.25, 0.25), 'buero': (0.25, 0.25), 'beton': (0.25, 0.25),
}
HOEHE = {'umkleide': 2.9, 'werkstatt': 4.0, 'buero': 2.9, 'beton': 3.3}

def schreiben(name):
    abstand_l, abstand_r = EINSTELLUNG[name]
    wurzel = bpy.data.objects.new('raum-' + name, None); bpy.context.scene.collection.objects.link(wurzel)
    wurzel['wandZ'] = WAND_Z; wurzel['hoehe'] = HOEHE[name]; wurzel['spindTiefe'] = 0.5; wurzel['gespeichertFuerSpindbreite'] = 0.9
    wurzel['links'] = RAUM['L']; wurzel['rechts'] = RAUM['R']   # Innenflächen der Seitenwände (gebaut für 900 mm)
    sicht_markieren()
    gruppen = {}
    for k, anker, x in (('fest', None, 0.0), ('links', 'links', -(SPIND_HALB + abstand_l)), ('rechts', 'rechts', SPIND_HALB + abstand_r)):
        e = bpy.data.objects.new({'fest': 'feststehend', 'links': 'links', 'rechts': 'rechts'}[k], None); bpy.context.scene.collection.objects.link(e)
        e.parent = wurzel; e.location = (x, 0, 0)
        if anker: e['anker'] = anker; e['abstand'] = abstand_l if anker == 'links' else abstand_r
        gruppen[k] = e
    bpy.context.view_layer.update()
    for k, objs in GRUPPEN.items():
        for o in objs:
            if o.name not in bpy.data.objects: continue
            mw = o.matrix_world.copy(); o.parent = None; o.matrix_parent_inverse.identity(); o.matrix_world = mw
            o.parent = gruppen[k]; o.matrix_parent_inverse = gruppen[k].matrix_world.inverted()
    # alles, was keiner Gruppe zugeordnet ist (Reste von Importen), entfernen
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH' and o.parent is None: bpy.data.objects.remove(o)
    ziel = os.path.join(ZIEL, f'raum-{name}-roh.glb')
    bpy.ops.export_scene.gltf(filepath=ziel, export_format='GLB', export_extras=True, export_yup=True, export_apply=True, export_texcoords=True,
                              export_normals=True, export_materials='EXPORT', export_image_format='AUTO', export_animations=False, export_lights=False)
    n = sum(1 for o in bpy.context.scene.objects if o.type == 'MESH')
    d = sum(len(o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH')
    print(f'Raum {name}: {n} Netze, {d} Flächen → {ziel} ({os.path.getsize(ziel) / 1048576:.1f} MB)')

BAU = {'umkleide': umkleide, 'werkstatt': werkstatt, 'buero': buero, 'beton': beton}
for name in RAEUME:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    BILDER.clear(); KACHELN.clear(); RAUM.clear()
    for k in GRUPPEN: GRUPPEN[k] = []
    AKT[0] = 'fest'; random.seed(7)
    BAU[name]()
    schreiben(name)
