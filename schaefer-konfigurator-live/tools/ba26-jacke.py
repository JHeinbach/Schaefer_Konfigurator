# =====================================================================
# SCHÄFER Konfigurator Live – Arbeitsjacke und Schutzhelm für die Beispielbestückung (Kleiderspind BA26)
# ---------------------------------------------------------------------
# Eigene Modelle ohne fremde Vorlagen: Die Jacke wird als Schnitt (Vorder- und Rückenteil) genäht und in Blender
# als Stoff simuliert – ordentlich auf einem Kleiderbügel, schräg zwischen den Seitenwänden eines 300-mm-Abteils.
# Der Helm ist eine Schale mit Schirm, Regenrinne und drei Längsrippen.
# Inhalt
#   1. Schnitt der Jacke  2. Stoffsimulation  3. Verschattung backen  4. Schutzhelm  5. Schreiben
# Aufruf: Blender -b --python tools/ba26-jacke.py -- <zielordner>      (danach: node tools/ba26-inhalt.mjs …)
# =====================================================================
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix, geometry

ZIEL = sys.argv[sys.argv.index('--') + 1]
os.makedirs(ZIEL, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------- 1. Schnitt der Jacke (Meter; x = Breite, y = Höhe, Nullpunkt = Nacken) ----------
HALB = [(0, .052, 'kragen'), (.074, .052, 'naht'), (.088, 0, 'naht'), (.228, -.052, 'naht'), (.30, -.175, 'naht'), (.50, -.575, 'offen'),
        (.395, -.625, 'naht'), (.268, -.255, 'naht'), (.272, -.45, 'naht'), (.268, -.70, 'offen'), (0, -.70, None)]
SCHRITT = .0095
rand = []                                   # (x, y, Art der Kante zum nächsten Punkt)
voll = [(x, y, a) for x, y, a in HALB[:-1]] + [(0, -.70, None)]
rechts = []
for (x0, y0, a), (x1, y1, _) in zip(voll, voll[1:]):
    n = max(1, round(math.hypot(x1 - x0, y1 - y0) / SCHRITT))
    for k in range(n): rechts.append((x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, 'offen' if a in ('offen', 'kragen') else 'naht'))
rechts.append((0, -.70, 'offen'))
links = [(-x, y, a) for x, y, a in rechts[1:-1]][::-1]
rand = rechts + links
poly = [Vector((x, y)) for x, y, _ in rand]
def drin(p):
    c = False; j = len(poly) - 1
    for i in range(len(poly)):
        a, b = poly[i], poly[j]
        if (a.y > p.y) != (b.y > p.y) and p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x: c = not c
        j = i
    return c
def abstand(p):
    return min((geometry.intersect_point_line(p, a, b)[0] - p).length if 0 <= geometry.intersect_point_line(p, a, b)[1] <= 1 else min((p - a).length, (p - b).length)
               for a, b in zip(poly, poly[1:] + poly[:1]))
punkte = list(poly)
zeile = 0; y = -.695
while y < .05:
    x = -.55 + (zeile % 2) * SCHRITT / 2
    while x < .55:
        p = Vector((x, y))
        if drin(p) and abs(p.x) > SCHRITT * .6 and abstand(p) > SCHRITT * .55: punkte.append(p)
        x += SCHRITT
    y += SCHRITT * .866; zeile += 1
mitte = [Vector((0, .052 - .752 * k / 80)) for k in range(1, 80)]
m0 = len(punkte); punkte += mitte
kanten = [(i, (i + 1) % len(poly)) for i in range(len(poly))] + [(m0 + k, m0 + k + 1) for k in range(len(mitte) - 1)] + [(0, m0)]
v2, _, f2, *_ = geometry.delaunay_2d_cdt(punkte, kanten, [list(range(len(poly)))], 1, 1e-6)
v2 = [Vector(v) for v in v2]
# Reißverschluss geschlossen, nur der Kragen steht vorn einen Spalt offen: dort gibt es die Punkte links und rechts getrennt
OFFEN_BIS = -.015
# Randpunkte an Nähten teilen sich Vorder- und Rückenteil; Saum, Ärmelenden und Kragenkante bleiben offen
NR = len(poly)
art = {}
for i in range(NR):
    vor, nach = rand[i - 1][2], rand[i][2]
    art[i] = vor == 'naht' or nach == 'naht'     # an der Ecke Naht/offen bleibt der Punkt geschlossen
me = bpy.data.meshes.new('Jacke'); bm = bmesh.new()
def tiefe(p): return .062 * (1 - math.exp(-abstand(p) / .05))
vorn, hinten, spalt = [], [], []   # spalt: Punkte der linken Vorderkante, wo der Reißverschluss offen ist
for i, p in enumerate(v2):
    t = 0 if i < NR and art[i] else max(.004, tiefe(p))
    a = bm.verts.new((p.x, -t, p.y)); vorn.append(a)
    spalt.append(bm.verts.new((p.x, -t, p.y)) if abs(p.x) < 1e-6 and p.y > OFFEN_BIS else a)
    hinten.append(a if i < NR and art[i] else bm.verts.new((p.x, t, p.y)))
bm.verts.index_update()
uvl = bm.loops.layers.uv.new('UVMap')
def uv(p, seite): return ((p.x + .55) / 1.1 * .5 + (.5 if seite else 0), (p.y + .72) / .80)
for f in f2:
    a, b, c = f[:3]
    for seite, vs in ((0, vorn), (1, hinten)):
        folge = (a, b, c) if seite == 0 else (c, b, a)
        if seite == 0 and (v2[a].x + v2[b].x + v2[c].x) < 0: vs = spalt
        try: fl = bm.faces.new([vs[k] for k in folge])
        except ValueError: continue
        fl.smooth = True
        for l, k in zip(fl.loops, folge): l[uvl].uv = uv(v2[k], seite)
bm.normal_update()
# Halt: Schulternaht liegt auf dem Bügel (fest), Kragen und Schulterpartie behalten weitgehend ihre Form
SCHULTER = (Vector((.088, 0)), Vector((.196, -.0395)))
def zur_naht(p):
    q = Vector((abs(p.x), p.y)); a, b_ = SCHULTER; t = max(0, min(1, (q - a).dot(b_ - a) / (b_ - a).length_squared)); return (q - (a + (b_ - a) * t)).length
halt = {}
for i, p in enumerate(v2):
    d_ = zur_naht(p); g_ = 1. if d_ < .006 else .30 * max(0, 1 - d_ / .05)
    if p.y > -.004 and abs(p.x) < .1: g_ = max(g_, .55)
    if g_ > .01:
        for v_ in {vorn[i].index, spalt[i].index, hinten[i].index}: halt[v_] = max(halt.get(v_, 0), g_)
WINKEL = math.radians(56)                       # Bügel steht schräg im Abteil, die Vorderseite bleibt gut sichtbar
bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(WINKEL, 3, 'Z'))
bm.to_mesh(me); bm.free()
jacke = bpy.data.objects.new('jacke', me); sc.collection.objects.link(jacke)
vg = jacke.vertex_groups.new(name='pin')
for k_, g_ in halt.items(): vg.add([k_], g_, 'REPLACE')
print('Jacke: Punkte', len(me.vertices), 'Flächen', len(me.polygons), 'gehalten', len(halt))

# ---------- 2. Stoffsimulation: hängt auf dem Bügel, Seitenwände schieben sich auf Abteilbreite zusammen ----------
def wand(name, x0, x1, dreh, frames):
    bpy.ops.mesh.primitive_plane_add(size=2.4, location=(x0, 0, -.3), rotation=(0, dreh, 0))
    o = bpy.context.object; o.name = name
    o.keyframe_insert('location', frame=20); o.location.x = x1; o.keyframe_insert('location', frame=frames)
    m = o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .004; o.collision.cloth_friction = 3
    return o
wl = wand('wl', -.46, -.1265, math.pi / 2, 110); wr = wand('wr', .46, .1265, -math.pi / 2, 110)
# Rückwand und Tür begrenzen die Tiefe – so bleiben beide Ärmel seitlich am Körper
def platte(name, y0, y1, dreh):
    o = wand(name, 0, 0, 0, 110); o.animation_data_clear(); o.rotation_euler = (dreh, 0, 0); o.location = (0, y0, -.3)
    o.keyframe_insert('location', frame=10); o.location.y = y1; o.keyframe_insert('location', frame=90); return o
ph, pv = platte('ph', .60, .232, math.pi / 2), platte('pv', -.60, -.205, -math.pi / 2)
mod = jacke.modifiers.new('stoff', 'CLOTH'); s = mod.settings
s.quality = 14; s.mass = .35; s.air_damping = 4
s.tension_stiffness = s.compression_stiffness = 90; s.shear_stiffness = 30; s.bending_stiffness = 6.5
s.tension_damping = s.compression_damping = 12; s.shear_damping = 8; s.bending_damping = 2
s.vertex_group_mass = 'pin'; s.pin_stiffness = 1
s.use_pressure = True; s.uniform_pressure_force = .55; s.use_pressure_volume = False
c = mod.collision_settings; c.collision_quality = 6; c.distance_min = .003; c.use_self_collision = True; c.self_distance_min = .0035; c.self_friction = 6
mod.point_cache.frame_start = 1; mod.point_cache.frame_end = 190
sc.frame_start, sc.frame_end = 1, 190
for f in range(1, 191): sc.frame_set(f)
bpy.context.view_layer.objects.active = jacke; jacke.select_set(True)
bpy.ops.object.modifier_apply(modifier='stoff')
for o in (wl, wr, ph, pv): bpy.data.objects.remove(o)
# Oberfläche glätten: Simulationsnetz einmal unterteilen, dann auf handliche Größe verringern
g = jacke.modifiers.new('g', 'SMOOTH'); g.factor = .5; g.iterations = 3
d = jacke.modifiers.new('s', 'SUBSURF'); d.levels = 1
for n in ('g', 's'): bpy.ops.object.modifier_apply(modifier=n)
xs = [v.co for v in jacke.data.vertices]
print('Jacke hängt: x', min(v.x for v in xs), max(v.x for v in xs), 'Tiefe', min(v.y for v in xs), max(v.y for v in xs), 'Höhe', min(v.z for v in xs), max(v.z for v in xs), 'Dreiecke', len(jacke.data.polygons))

# ---------- 3. Verschattung backen (Cycles, AO in die Schnitt-UV) ----------
sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.device = 'CPU'
sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = .16
mat = bpy.data.materials.new('jacke'); mat.use_nodes = True
bild = bpy.data.images.new('ao', 2560, 931); node = mat.node_tree.nodes.new('ShaderNodeTexImage'); node.image = bild
mat.node_tree.nodes.active = node; jacke.data.materials.append(mat)
sc.render.bake.margin = 6
bpy.ops.object.bake(type='AO')
bild.filepath_raw = os.path.join(ZIEL, 'jacke-ao.png'); bild.file_format = 'PNG'; bild.save()
mat.node_tree.nodes.remove(node)
# Stoffstärke mit eigenem Innenfutter, danach auf handliche Größe verringern
jacke.data.materials.append(bpy.data.materials.new('futter'))
so = jacke.modifiers.new('k', 'SOLIDIFY'); so.thickness = .0032; so.offset = -1; so.material_offset = 1
dz = jacke.modifiers.new('d', 'DECIMATE'); dz.ratio = .11
for n in ('k', 'd'): bpy.ops.object.modifier_apply(modifier=n)
for pl in jacke.data.polygons: pl.use_smooth = True
print('Jacke: Dreiecke', len(jacke.data.polygons))

# ---------- Kleiderbügel: schlanke Schulterbögen und Haken um die Stange (Nullpunkt = Nacken) ----------
def rohr(punkte, rad, name, mat, seg=3):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_resolution = seg; cu.resolution_u = 6; cu.use_fill_caps = True; cu.bevel_depth = 1
    sp = cu.splines.new('NURBS'); sp.points.add(len(punkte) - 1); sp.use_endpoint_u = True; sp.order_u = 4
    for q, (p, ra) in zip(sp.points, zip(punkte, rad)): q.co = (*p, 1); q.radius = ra
    o_ = bpy.data.objects.new(name, cu); sc.collection.objects.link(o_); me_ = bpy.data.meshes.new_from_object(o_.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o_)
    o_ = bpy.data.objects.new(name, me_); sc.collection.objects.link(o_); me_.materials.clear(); me_.materials.append(mat)
    for p_ in me_.polygons: p_.use_smooth = True
    return o_
BM, HM = bpy.data.materials.new('buegel'), bpy.data.materials.new('haken')
bogen = [(-.199, -.068), (-.185, -.0595), (-.15, -.0455), (-.10, -.026), (-.05, -.004), (0, .006), (.05, -.004), (.10, -.026), (.15, -.0455), (.185, -.0595), (.199, -.068)]
buegel = rohr([(x_, 0, z_) for x_, z_ in bogen], [.005, .0072, .0075, .007, .0065, .0065, .0065, .007, .0075, .0072, .005], 'buegel', BM)
R0 = .0125; mz = .0712
hk = [(0, 0, .002), (0, 0, .030), (0, 0, .050)] + [(math.sin(a_) * R0, 0, mz - math.cos(a_) * R0) for a_ in [math.radians(g_) for g_ in (-8, -50, -95, -140, -180, -220, -258)]]
hakenteil = rohr(hk, [.0017] * len(hk), 'haken', HM, 2)
for o_ in (buegel, hakenteil): o_.data.transform(Matrix.Rotation(WINKEL, 4, 'Z'))

# ---------- 4. Schutzhelm ----------
def helm():
    hm = bpy.data.meshes.new('Helm'); b = bmesh.new()
    NPHI, NT = 192, 64
    L, B, H = .128, .104, .128        # halbe Länge, halbe Breite, Höhe der Schale
    weich = lambda t: max(0, min(1, t)) ** 2 * (3 - 2 * max(0, min(1, t)))
    reihen = []
    for j in range(NT + 1):
        t = j / NT; w = t * math.pi / 2
        # Superellipse: steile Flanken, flache Krone
        r = math.sin(w) ** .86; z = math.cos(w) ** .92 * H if t < 1 else 0
        ring = []
        for i in range(NPHI):
            p = 2 * math.pi * i / NPHI; cx, cy = math.sin(p), -math.cos(p)   # −y = vorn
            x, y, zz = cx * r * B, cy * r * L, z
            # drei Längsrippen über die Krone, vorn und hinten auslaufend
            hoch = weich((zz / H - .38) / .3)
            for rx, st in ((0, 1), (-.034, .8), (.034, .8)):
                q = abs(x - rx * (1 - .12 * abs(y) / L)); zz += .0055 * st * hoch * (1 - weich((q - .0065) / .005))
            # untere Kante: vorn und hinten leicht tiefer als an den Schläfen
            zz -= .006 * (abs(cy) ** 2) * t ** 6
            ring.append(b.verts.new((x, y, zz)))
        reihen.append(ring)
    # Krempe: Regenrinne ringsum, vorn zum Schirm ausgezogen
    letzte = reihen[-1]
    for k, (aus, ab, schirm) in enumerate(((.003, .0035, .15), (.009, .005, .5), (.0125, .0045, .82), (.0145, .001, 1.0), (.0145, -.002, 1.0), (.0125, -.0025, .97), (.004, -.0005, .3), (-.002, .002, 0))):
        ring = []
        for i in range(NPHI):
            p = 2 * math.pi * i / NPHI; cx, cy = math.sin(p), -math.cos(p)
            vorn = max(0, math.cos(p)) ** 2.2
            o = letzte[i].co; n = Vector((cx / B, cy / L, 0)).normalized()
            a = aus + .031 * vorn * schirm
            ring.append(b.verts.new((o.x + n.x * a, o.y + n.y * a, -.006 * abs(cy) ** 2 - ab - .010 * vorn * schirm)))
        reihen.append(ring)
    for u, v in zip(reihen[1:], reihen[2:]):
        for i in range(NPHI): b.faces.new((u[i], v[i], v[(i + 1) % NPHI], u[(i + 1) % NPHI]))
    spitze = b.verts.new((0, 0, reihen[0][0].co.z))
    for v in reihen[0]: b.verts.remove(v)
    for i in range(NPHI): b.faces.new((spitze, reihen[1][i], reihen[1][(i + 1) % NPHI]))
    for f in b.faces: f.smooth = True
    bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(hm); b.free()
    o = bpy.data.objects.new('helm', hm); sc.collection.objects.link(o)
    m = bpy.data.materials.new('helm'); hm.materials.append(m)
    zmin = min(v.co.z for v in hm.vertices)
    for v in hm.vertices: v.co.z -= zmin
    # Innenausstattung: Kopfband und Nackenrad, dunkel – von unten und schräg sichtbar
    bpy.ops.mesh.primitive_torus_add(major_radius=.086, minor_radius=.011, major_segments=64, minor_segments=10, location=(0, .006, .016)); t = bpy.context.object
    t.scale = (1, 1.16, 1.25); t.name = 'helmband'; mb = bpy.data.materials.new('helmband'); t.data.materials.append(mb)
    for f in t.data.polygons: f.use_smooth = True
    t.parent = o
    return o
h = helm()
print('Helm: Dreiecke', len(h.data.polygons))

# ---------- 5. Schreiben ----------
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(ZIEL, 'eigen.glb'), export_format='GLB', export_apply=True, export_yup=True, export_materials='EXPORT')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ZIEL, 'eigen.blend'))
