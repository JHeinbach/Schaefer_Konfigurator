# =====================================================================
# SCHÄFER Konfigurator Live – Unterbauten in Schwarz für den Kleiderspind KL26
# ---------------------------------------------------------------------
# Alle Unterbauten, die wir anbieten, in Tiefschwarz (RAL 9005, Werkstoff „unterbau“):
#   • fuss      Fußrohr 30 × 30 mm mit Verstellgleiter aus dem CAD (150 mm), Rohr schwarz
#   • sitzbank  Sitzbankgestell aus dem CAD, Gestell schwarz, Latten Buche, Kleinteile wie im CAD
#   • sockel    Blechsockel 100 mm: umlaufender Rahmen aus 1,5-mm-Blech mit gerundeten Ecken, Abkantung oben und
#               unten (15 mm), Front 25 mm zurückgesetzt, 5 mm schmaler als der Korpus je Seite; innen vier Stellfüße
# Koordinaten wie im Bausatz (glTF: Y oben, Vorderseite +Z, Meter, Ursprung Mitte Korpus-Unterkante). Sockel und Sitzbank
# sind für 3 Abteile à 300 mm (900 mm) gebaut und werden an „dehnung“ (x = 0) symmetrisch gedehnt – wie die Sitzbank im
# Bausatz; „spiel“ ist die eckpunktfreie Breite um die Ebene (so weit darf gekürzt werden).
# Inhalt
#   1. Aufruf  2. Werkstoffe  3. Füße und Sitzbank aus dem CAD  4. Sockel  5. Schreiben
# Aufruf: Blender -b --python tools/ba26-unterbau.py -- <bausatz-entpackt.glb> <ziel.glb>
# =====================================================================
import bpy, bmesh, math, sys
from mathutils import Vector

# ---------- 1. Aufruf ----------
QUELLE, ZIEL = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=QUELLE)
def B(x, y, z): return Vector((x, -z, y))       # glTF → Blender

# ---------- 2. Werkstoffe ----------
def werkstoff(name, farbe, rau, metall=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*farbe, 1); b.inputs['Roughness'].default_value = rau; b.inputs['Metallic'].default_value = metall
    return m
# RAL 9005 Tiefschwarz, Pulverbeschichtung Feinstruktur (seidenmatt); Kunststoff der Gleiter wie im Bausatz
UNTERBAU = werkstoff('unterbau', (0.0060, 0.0062, 0.0068), 0.5)
KUNSTSTOFF = bpy.data.materials.get('kunststoff') or werkstoff('kunststoff', (0.012, 0.012, 0.012), 0.6)
ZINK = bpy.data.materials.get('zink') or werkstoff('zink', (0.6, 0.62, 0.64), 0.35, 1.0)

# ---------- 3. Füße und Sitzbank aus dem CAD ----------
neu = []
for name in ('fuss', 'sitzbank'):
    o = bpy.data.objects[name]
    me = o.data
    for i, m in enumerate(me.materials):
        if m and m.name == 'gehaeuse': me.materials[i] = UNTERBAU      # Gestell und Rohr folgen nicht mehr der Gehäusefarbe
    o['farbe'] = 'RAL 9005'
    neu.append(o)
for o in list(bpy.data.objects):
    if o not in neu: bpy.data.objects.remove(o)

# ---------- 4. Sockel ----------
W, H, BLECH, LIPPE, R = 0.890, 0.100, 0.0015, 0.015, 0.003
VORN, HINTEN = 0.2478 - 0.025, -0.2522 + 0.005        # Front 25 mm zurückgesetzt, hinten 5 mm
def grundriss(inset, seg=6):
    """Rechteck mit gerundeten Ecken, um „inset“ nach innen versetzt (x, z) – gegen den Uhrzeigersinn von oben"""
    x0, x1, z0, z1 = -W / 2 + inset, W / 2 - inset, HINTEN + inset, VORN - inset
    r = max(0.0004, R - inset)
    pts = []
    for cx, cz, a0 in ((x1 - r, z1 - r, 0), (x1 - r, z0 + r, -90), (x0 + r, z0 + r, 180), (x0 + r, z1 - r, 90)):
        for k in range(seg + 1):
            a = math.radians(a0 - 90 * k / seg)
            pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return pts
bm = bmesh.new()
def schleife(pts, y): return [bm.verts.new(B(x, y, z)) for x, z in pts]
def band(a, b, flip=False):
    n = len(a)
    for k in range(n):
        q = (a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])
        bm.faces.new(q[::-1] if flip else q)
aussen, innen, rand = grundriss(0), grundriss(BLECH), grundriss(LIPPE)
au, ao = schleife(aussen, 0.0), schleife(aussen, H)                   # Außenwand
iu, io = schleife(innen, BLECH), schleife(innen, H - BLECH)           # Innenwand (zwischen den Abkantungen)
ru_u, ru_o = schleife(rand, 0.0), schleife(rand, BLECH)               # Abkantung unten: Unter- und Oberseite
ro_u, ro_o = schleife(rand, H - BLECH), schleife(rand, H)             # Abkantung oben
band(au, ao)                                     # Außenseite
band(io, iu)                                     # Innenseite
band(ru_u, au)                                   # Unterseite der unteren Abkantung
band(iu, ru_o)                                   # Oberseite der unteren Abkantung
band(ru_o, ru_u)                                 # Stirnkante unten
band(ao, ro_o)                                   # Oberseite der oberen Abkantung
band(ro_u, io)                                   # Unterseite der oberen Abkantung
band(ro_o, ro_u, flip=True)                      # Stirnkante oben
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
# Stellfüße innen an den Ecken: Gewindestange M10, Sechskantmutter, Teller mit Gleiter (Unterkante = Boden)
def zyl(cx, cz, y0, y1, r, n=20, mat=0):
    a = [bm.verts.new(B(cx + r * math.cos(2 * math.pi * k / n), y0, cz + r * math.sin(2 * math.pi * k / n))) for k in range(n)]
    b = [bm.verts.new(B(cx + r * math.cos(2 * math.pi * k / n), y1, cz + r * math.sin(2 * math.pi * k / n))) for k in range(n)]
    fs = [bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])) for k in range(n)]
    fs += [bm.faces.new(a[::-1]), bm.faces.new(b)]
    for f in fs: f.material_index = mat
    return fs
fuesse = []
for sx in (-1, 1):
    for z in (HINTEN + 0.04, VORN - 0.04):
        x = sx * (W / 2 - 0.04)
        fuesse += zyl(x, z, 0.0, 0.006, 0.019, 24, 1)       # Gleiter (Kunststoff)
        fuesse += zyl(x, z, 0.006, 0.012, 0.016, 24, 2)     # Teller (verzinkt)
        fuesse += zyl(x, z, 0.012, 0.045, 0.005, 16, 2)     # Gewindestange
        fuesse += zyl(x, z, 0.03, 0.038, 0.0095, 6, 2)      # Sechskantmutter
        fuesse += zyl(x, z, 0.085, H - BLECH, 0.012, 6, 0)  # Einschweißmutter am Eckwinkel
bmesh.ops.recalc_face_normals(bm, faces=fuesse)
for f in bm.faces: f.smooth = True
for e in bm.edges:
    e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(math.pi) < math.radians(40)
me = bpy.data.meshes.new('sockel'); bm.to_mesh(me); bm.free()
for m in (UNTERBAU, KUNSTSTOFF, ZINK): me.materials.append(m)
s = bpy.data.objects.new('sockel', me); bpy.context.scene.collection.objects.link(s)
xs = [v.co.x for v in me.vertices if abs(v.co.x) < W / 2 - 0.01]
spiel = 2 * min(abs(x) for x in xs) if xs else W - 0.02
s['dehnung'] = 0.0; s['spiel'] = round(min(spiel, W - 0.1), 4); s['hoehe'] = H; s['farbe'] = 'RAL 9005'
s['hinweis'] = 'Bezugsbreite 890 mm (Korpus 900 mm − 2 × 5 mm); symmetrisch an x = 0 dehnen'
print('sockel', len(me.vertices), 'Ecken, Spiel', s['spiel'])
for o in neu: print(o.name, len(o.data.vertices), 'Ecken', [m.name for m in o.data.materials])

# ---------- 5. Schreiben ----------
bpy.ops.export_scene.gltf(filepath=ZIEL, export_format='GLB', export_extras=True, export_yup=True, export_apply=False,
                          export_texcoords=True, export_normals=True, export_materials='EXPORT', export_animations=False)
print('Unterbau geschrieben:', ZIEL)
