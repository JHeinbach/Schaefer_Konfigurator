# =====================================================================
# SCHÄFER Konfigurator Live – Beispielbestückung für Fachböden (Kleiderspind KL26)
# ---------------------------------------------------------------------
# Eigene Modelle für die Fächer der Spinde mit Fachböden (KL26-W4FB, -W8FB, frei eingeteilte Abteile), damit kein Fach leer
# bleibt. Alles echte Geometrie mit weichen Kanten; Stoffe tragen eine gerechnete Gewebe- bzw. Frotteestruktur (Normal Map)
# und leichte Farbschwankungen, damit nichts wie ein Block aussieht.
#   • stapel-arbeit   gefaltete Arbeitskleidung: Arbeitshose marine, Sweatshirt grau, T-Shirt orange
#   • stapel-dunkel   gefaltete Kleidung: zwei Hosen anthrazit, Poloshirt marine
#   • handtuecher     drei gefaltete Frotteehandtücher (weiß, sand, salbei), vorn die Lagen der Faltung sichtbar
#   • brotdose        Brotdose aus Kunststoff mit Deckel und zwei Klipsen (180 × 120 × 68 mm)
#   • thermo          Isolierflasche 0,5 l aus Edelstahl mit schwarzem Becherdeckel (Ø 70 × 232 mm)
# Maße: übliche Handelsgrößen (gefaltete Kleidung 240 × 300 mm, je Teil 28–40 mm hoch). Nullpunkt = Mitte der Aufstandsfläche,
# Vorderseite +Z (glTF), Meter.
# Inhalt
#   1. Aufruf  2. Hilfen (abgerundete Platte, Texturkoordinaten, Drehkörper)  3. Werkstoffe mit gerechneten Texturen
#   4. Modelle  5. Schreiben
# Aufruf: Blender -b --python tools/ba26-ablage.py -- <ziel-roh.glb> [<ordner>/polyhaven]   (Stoffe der Kleidung: Poly Haven
#         „cotton_jersey“ und „denim_fabric“, CC0 – geholt mit node tools/ba26-polyhaven.mjs; ohne Ordner gerechnetes Gewebe)
#   danach: node tools/ba26-zubehoer.mjs packen <ordner>  (schreibt public/assets/modelle/ba26-ablage.glb)
# =====================================================================
import bpy, bmesh, math, sys, random, os
import numpy as np
from mathutils import Vector, noise

# ---------- 1. Aufruf ----------
ARGS = sys.argv[sys.argv.index('--') + 1:]
ZIEL = ARGS[0]
PH = ARGS[1] if len(ARGS) > 1 else None   # Ordner polyhaven/ aus tools/ba26-polyhaven.mjs (Stoffstrukturen der Kleidung)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------- 2. Hilfen ----------
def platte(name, w, d, h, r_vorn, r_seite, r_hinten, seed=0, sack=0.0, rausch=0.0012, knitter=0.0, unten_flach=0.3, welle=0.0):
    """Weiche Platte (gefalteter Stoff): Breite w (x), Tiefe d (Blender −y = vorn), Höhe h; Rundung an der Vorderkante
    (Faltkante) r_vorn, seitlich r_seite, hinten r_hinten. Gitter aus n Punkten, jeder Punkt auf die abgerundete Form
    projiziert; oben leicht eingesunken (sack), feines Rauschen (rausch) gegen den Block-Eindruck."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=22, use_grid_fill=True)
    rnd = random.Random(seed)
    off = Vector((rnd.uniform(0, 100), rnd.uniform(0, 100), rnd.uniform(0, 100)))
    dicht = lambda t: math.copysign(0.5 * (1 - (1 - min(1.0, abs(2 * t))) ** 1.8), t)   # Gitter zu den Kanten hin dichter
    for v in bm.verts:
        x, y, z = dicht(v.co.x), dicht(v.co.y), v.co.z          # −0,5 … 0,5
        # Rundung je Seite: Abstand zur Kante als Superellipse
        rx = r_seite; ry = r_vorn if y < 0 else r_hinten; rz = h / 2
        px, py, pz = x * w, y * d, z * h
        # in die abgerundete Form ziehen: Ecken im Querschnitt (y, z) und (x, z) runden
        def runden(a, halb, r):
            if r <= 0: return a, 1.0
            innen = halb - r
            if abs(a) <= innen: return a, 1.0
            t = (abs(a) - innen) / r                 # 0 … 1 in der Rundung
            return a, math.sqrt(max(0.0, 1 - t * t))
        _, fy = runden(py, d / 2, ry); _, fx = runden(px, w / 2, rx)
        f = min(fy, fx)
        # Querschnitt an der Kante: oben voll gerundet (Faltkante), unten liegt der Stoff flacher auf
        pz = pz * (0.04 + 0.96 * f) if pz > 0 else pz * (unten_flach + (1 - unten_flach) * f)
        # oben leicht eingesunken zur Mitte, Knitter (großer Maßstab) und feines Rauschen
        q = Vector((px, py, 0)) * 9 + off
        if pz > 0:
            mitte = (1 - (2 * x) ** 2) * (1 - (2 * y) ** 2)
            pz -= sack * mitte
            pz += (noise.noise(q * 0.35) * 0.7 + noise.noise(q * 1.1 + Vector((3, 3, 0))) * 0.3) * knitter * (0.3 + 0.7 * f)
        pz += noise.noise(q + Vector((0, 0, pz * 40))) * rausch
        px += noise.noise(q + Vector((5, 0, 0))) * rausch * 0.8
        py += noise.noise(q + Vector((0, 7, 0))) * rausch * 0.8
        # Welle: Kanten nicht schnurgerade – Faltkante vorn und Seiten weich gewellt, Höhe entlang der Kante leicht verschieden
        if welle:
            rand = 1 - f
            py += (noise.noise(Vector((px * 6, 0.3, 0)) + off) * welle) * rand * (1 if abs(y) > 0.3 else 0.3)
            px += (noise.noise(Vector((0.7, py * 6, 0)) + off) * welle * 0.8) * rand * (1 if abs(x) > 0.3 else 0.3)
            pz += noise.noise(Vector((px * 3, py * 3, 5)) + off) * welle * 0.6 * (1 if pz > 0 else 0.2)
        v.co = Vector((px, py, pz + h / 2))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    return o

def uv_raster(o, kachel=0.1):
    """Texturkoordinaten aus der Lage (Würfelprojektion), eine Kachel = kachel Meter"""
    me = o.data
    uv = me.uv_layers.new(name='UV')
    for p in me.polygons:
        n = p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            co = o.matrix_world @ me.vertices[me.loops[li].vertex_index].co
            a, b = [(co.y, co.z), (co.x, co.z), (co.x, co.y)][ax]
            uv.data[li].uv = (a / kachel, b / kachel)

def drehkoerper(name, profil, seg=64):
    """Drehkörper um die Hochachse aus (Radius, Höhe)-Punkten von unten nach oben; Boden und Deckel geschlossen"""
    bm = bmesh.new(); ringe = []
    for r, z in profil:
        ringe.append([bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z)) for k in range(seg)])
    for a, b in zip(ringe, ringe[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(list(reversed(ringe[0]))); bm.faces.new(ringe[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(40)) if hasattr(me, 'set_sharp_from_angle') else None
    return o

def kiste(name, w, d, h, r, r_unten=0.004, seg=6):
    """Kasten mit gerundeten senkrechten Kanten (Radius r) und weicher Unterkante – Brotdose"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * d, v.co.z * h + h / 2))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    bv = o.modifiers.new('rund', 'BEVEL'); bv.width = r; bv.segments = seg; bv.limit_method = 'ANGLE'
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.modifier_apply(modifier='rund'); o.select_set(False)
    for p in o.data.polygons: p.use_smooth = True
    return o

# ---------- 3. Werkstoffe ----------
N = 512
def bild(name, rgb, nicht_farbe=False):
    h, w = (rgb.shape[0], rgb.shape[1]) if getattr(rgb, 'ndim', 0) == 3 else (N, N)
    img = bpy.data.images.new(name, w, h, alpha=False)
    if nicht_farbe: img.colorspace_settings.name = 'Non-Color'
    px = np.ones((h, w, 4), dtype=np.float32); px[..., :3] = rgb
    img.pixels.foreach_set(px.ravel()); img.pack()
    return img

def normal_aus_hoehe(h, kraft):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * kraft; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * kraft
    l = np.sqrt(dx * dx + dy * dy + 1)
    return np.stack([0.5 - dx / l * 0.5, 0.5 - dy / l * 0.5, 0.5 + 0.5 / l], -1)

yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
rng = np.random.default_rng(11)
def weich_rauschen(skala, seed):
    g = np.random.default_rng(seed).random((N // skala + 2, N // skala + 2)).astype(np.float32)
    # bilinear vergrößern, kachelbar
    gi = np.kron(g, np.ones((skala, skala), np.float32))[:N, :N]
    for _ in range(3): gi = (gi + np.roll(gi, skala // 2, 0) + np.roll(gi, skala // 2, 1) + np.roll(np.roll(gi, skala // 2, 0), skala // 2, 1)) / 4
    return (gi - gi.min()) / (gi.max() - gi.min() + 1e-6)

# Gewebe (Köper): diagonale Grate, eine Kachel (10 cm) = 512 px → ~ 0,8 mm Fadenabstand
koeper = 0.5 + 0.5 * np.sin((xx + yy) * 2 * np.pi / 4.0) * (0.75 + 0.25 * np.sin(yy * 2 * np.pi / 8.0))
koeper += (rng.random((N, N)) - 0.5) * 0.25
NORMAL_STOFF = bild('stoff-normal', normal_aus_hoehe(koeper, 0.9), True)
# Frottee: viele kleine Schlingen (Zufallsbuckel)
frot = np.zeros((N, N), np.float32)
for _ in range(9000):
    cx, cy, r = rng.integers(0, N), rng.integers(0, N), rng.uniform(1.6, 3.2)
    x0, x1, y0, y1 = int(cx - 4), int(cx + 5), int(cy - 4), int(cy + 5)
    ys, xs = np.mgrid[y0:y1, x0:x1]
    frot[ys % N, xs % N] += np.exp(-((xs - cx) ** 2 + (ys - cy) ** 2) / (2 * r * r))
frot = frot / frot.max()
NORMAL_FROTTEE = bild('frottee-normal', normal_aus_hoehe(frot, 2.2), True)
# Farbschwankung: grobe Flecken und feines Korn (multipliziert mit der Grundfarbe)
schwank = 0.9 + 0.1 * weich_rauschen(64, 3) + (rng.random((N, N)).astype(np.float32) - 0.5) * 0.05
SCHWANK = bild('schwankung', np.stack([schwank] * 3, -1), False)
SCHWANK_FROTTEE = bild('schwankung-frottee', np.stack([0.86 + 0.14 * frot + 0.04 * weich_rauschen(32, 5)] * 3, -1), False)

def werkstoff(name, farbe, rauh, metall=0.0, normal=None, schwankung=None, staerke=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*farbe, 1); b.inputs['Roughness'].default_value = rauh; b.inputs['Metallic'].default_value = metall
    if schwankung:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = schwankung
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1.0
        mix.inputs[6].default_value = (*farbe, 1); nt.links.new(t.outputs['Color'], mix.inputs[7]); nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    if normal:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = normal
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = staerke
        nt.links.new(t.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def ph_bild(tex, karte, farbe=False):
    if not PH: return None
    pfad = os.path.join(PH, 'texturen', tex, karte + '.jpg')
    if not os.path.exists(pfad): return None
    img = bpy.data.images.load(pfad); img.colorspace_settings.name = 'sRGB' if farbe else 'Non-Color'; img.name = tex + '-' + karte
    return img
def ph_getoent(tex, hexf):
    """Poly-Haven-Stoff im Farbton hexf: Helligkeitsverlauf (Maschen, Köper) bleibt"""
    src = ph_bild(tex, 'diff', True)
    if not src: return None
    a = np.empty(src.size[0] * src.size[1] * 4, dtype=np.float32); src.pixels.foreach_get(a); a = a.reshape(src.size[1], src.size[0], 4)[..., :3]
    L = a @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32); rel = np.clip(L / max(L.mean(), 1e-4), 0, 3) ** 0.8
    c = np.array([int(hexf.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)
    return bild(f'{tex}-{hexf.lstrip("#")}', c[None, None, :] * rel[..., None])
def STOFF(name, hexf, tex='cotton_jersey'):
    farbe, nor = ph_getoent(tex, hexf), ph_bild(tex, 'nor')
    if not farbe or not nor: return werkstoff(name, srgb(hexf), 0.92, normal=NORMAL_STOFF, schwankung=SCHWANK, staerke=0.8)
    m = werkstoff(name, srgb(hexf), 0.9, normal=nor, staerke=1.0)
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = farbe
    m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m
FROTTEE = lambda name, hexf: werkstoff(name, srgb(hexf), 1.0, normal=NORMAL_FROTTEE, schwankung=SCHWANK_FROTTEE, staerke=1.0)
W = {
    'marine': STOFF('stoff-marine', '#2A3650', 'denim_fabric'), 'grau': STOFF('stoff-grau', '#8E9296'), 'warn': STOFF('stoff-warn', '#E9692A'),
    'anthrazit': STOFF('stoff-anthrazit', '#3E4247', 'denim_fabric'), 'polo': STOFF('stoff-polo', '#24446B'),
    'weiss': FROTTEE('frottee-weiss', '#EEECE6'), 'sand': FROTTEE('frottee-sand', '#D8CBB4'), 'salbei': FROTTEE('frottee-salbei', '#A9B8A3'),
    'dose': werkstoff('dose', srgb('#E9ECEA'), 0.42), 'deckel': werkstoff('dose-deckel', srgb('#4F8F6E'), 0.38),
    'edelstahl': werkstoff('edelstahl', srgb('#C9CDD0'), 0.24, metall=1.0), 'schwarz': werkstoff('kappe', srgb('#1B1C1E'), 0.5),
}

def setze(o, mat):
    o.data.materials.clear(); o.data.materials.append(mat)

def gruppe(name, teile):
    e = bpy.data.objects.new(name, None); sc.collection.objects.link(e)
    for t in teile: t.parent = e
    return e

# ---------- 4. Modelle ----------
def stapel(name, lagen, seed):
    """Gefaltete Kleidung übereinander; jede Lage leicht versetzt und gedreht, Faltkante vorn rund"""
    rnd = random.Random(seed); teile = []; z = 0.0
    for k, (mat, w, d, h, streifen) in enumerate(lagen):
        dx, dy, dreh = rnd.uniform(-0.012, 0.012), rnd.uniform(-0.014, 0.006), rnd.uniform(-0.06, 0.06)
        w, d = w * rnd.uniform(0.96, 1.03), d * rnd.uniform(0.96, 1.02)
        # ein weiches Teil je Kleidungsstück: vorn die runde Faltkante über die ganze Höhe, oben leicht gewölbt mit Knittern
        o = platte(f'{name}-{k}', w, d, h, r_vorn=h * 0.5, r_seite=h * 0.45, r_hinten=h * 0.4, seed=seed + k * 5,
                   sack=-0.0018, rausch=0.0006, knitter=0.0034, unten_flach=0.45, welle=0.006)
        o.location = (dx, dy, z); o.rotation_euler = (rnd.uniform(-0.012, 0.012), rnd.uniform(-0.012, 0.012), dreh)
        bpy.context.view_layer.update(); o.data.transform(o.matrix_basis); o.matrix_basis.identity()
        uv_raster(o, 0.1); setze(o, W[mat]); teile.append(o)
        z += h * 0.9
    return gruppe(name, teile)

stapel('stapel-arbeit', [('marine', 0.245, 0.30, 0.044, False), ('grau', 0.238, 0.29, 0.040, False), ('warn', 0.232, 0.285, 0.030, False)], 21)
stapel('stapel-dunkel', [('anthrazit', 0.245, 0.30, 0.042, False), ('anthrazit', 0.242, 0.298, 0.040, False), ('polo', 0.232, 0.28, 0.032, False)], 33)

def handtuecher():
    """Gefaltete Frotteehandtücher: je Handtuch drei Lagen (vorn sichtbar), Lagen weich gerundet"""
    rnd = random.Random(7); teile = []; z = 0.0
    for k, mat in enumerate(['weiss', 'sand', 'salbei']):
        h = 0.031
        o = platte(f'handtuch-{k}', 0.232 * rnd.uniform(0.97, 1.03), 0.25 * rnd.uniform(0.97, 1.02), h, r_vorn=h * 0.5, r_seite=h * 0.48, r_hinten=h * 0.48, seed=70 + k * 3,
                   sack=-0.0015, rausch=0.0008, knitter=0.0026, unten_flach=0.5, welle=0.007)
        o.location = (rnd.uniform(-0.01, 0.01), rnd.uniform(-0.01, 0.008), z); o.rotation_euler = (rnd.uniform(-0.015, 0.015), rnd.uniform(-0.015, 0.015), rnd.uniform(-0.06, 0.06))
        bpy.context.view_layer.update(); o.data.transform(o.matrix_basis); o.matrix_basis.identity()
        uv_raster(o, 0.1); setze(o, W[mat]); teile.append(o); z += h * 0.88
    return gruppe('handtuecher', teile)
handtuecher()

def brotdose():
    unten = kiste('dose-unterteil', 0.18, 0.12, 0.052, 0.018)
    deckel = kiste('dose-deckel', 0.184, 0.124, 0.016, 0.02); deckel.location.z = 0.052
    bpy.context.view_layer.update(); deckel.data.transform(deckel.matrix_basis); deckel.matrix_basis.identity()
    setze(unten, W['dose']); setze(deckel, W['deckel'])
    teile = [unten, deckel]
    for s in (-1, 1):
        k = kiste(f'dose-klips{s}', 0.05, 0.008, 0.03, 0.003, seg=3); k.location = (0, s * 0.0635, 0.04)
        bpy.context.view_layer.update(); k.data.transform(k.matrix_basis); k.matrix_basis.identity(); setze(k, W['deckel']); teile.append(k)
    return gruppe('brotdose', teile)
brotdose()

def thermo():
    R = 0.035
    koerper = drehkoerper('thermo-koerper', [(0.0, 0.0), (R - 0.004, 0.0), (R - 0.0005, 0.0015), (R, 0.005), (R, 0.150), (R - 0.0005, 0.160),
                                             (R - 0.003, 0.172), (R - 0.006, 0.180), (R - 0.006, 0.182), (R - 0.0045, 0.183), (0.0, 0.183)])
    kappe = drehkoerper('thermo-kappe', [(0.0, 0.181), (R - 0.0015, 0.181), (R, 0.183), (R, 0.226), (R - 0.0015, 0.2295), (R - 0.004, 0.232), (0.0, 0.232)])
    setze(koerper, W['edelstahl']); setze(kappe, W['schwarz'])
    # Griffrillen am Becherdeckel
    teile = [koerper, kappe]
    for k in range(24):
        a = 2 * math.pi * k / 24
        r = kiste(f'thermo-rille{k}', 0.0026, 0.0026, 0.03, 0.001, seg=2)
        r.location = (math.cos(a) * (R + 0.0004), math.sin(a) * (R + 0.0004), 0.19)
        bpy.context.view_layer.update(); r.data.transform(r.matrix_basis); r.matrix_basis.identity(); setze(r, W['schwarz']); teile.append(r)
    return gruppe('thermo', teile)
thermo()

# Teile je Modell zu einem Netz je Werkstoff zusammenfassen (weniger Zeichenaufrufe)
for e in [o for o in sc.objects if o.type == 'EMPTY']:
    kinder = [k for k in e.children if k.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for k in kinder: k.select_set(True)
    bpy.context.view_layer.objects.active = kinder[0]
    bpy.ops.object.join()
    kinder[0].name = e.name + '-netz'

# ---------- 5. Schreiben ----------
bpy.ops.export_scene.gltf(filepath=ZIEL, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=True, export_normals=True,
                          export_materials='EXPORT', export_image_format='AUTO', export_animations=False)
for e in [o for o in sc.objects if o.type == 'EMPTY']:
    d = [k.dimensions for k in e.children][0]
    print(f'{e.name:16s} {d.x * 1000:5.0f} × {d.y * 1000:5.0f} × {d.z * 1000:5.0f} mm')
print('Ablage geschrieben:', ZIEL)
