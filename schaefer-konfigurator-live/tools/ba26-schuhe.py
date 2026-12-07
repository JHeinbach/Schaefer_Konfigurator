# =====================================================================
# SCHÄFER Konfigurator Live – Arbeitsschuhe für die Beispielbestückung (Kleiderspind KL26)
# ---------------------------------------------------------------------
# Eigenes Modell ohne fremde Vorlagen: halbhoher Sicherheitsschuh mit Überkappe, Profilsohle, gepolstertem Schaftrand,
# Ösen, gekreuzten Schnürsenkeln und Nähten. Der Schaft entsteht aus Querschnitten (Leisten) als geschlossener Körper,
# Kappe, Fersenteil und Ösenleisten sind aufgesetzte Lagen desselben Körpers.
# Inhalt
#   1. Leisten (Querschnitte) und Schaft  2. Aufgesetzte Lagen und Nähte  3. Sohle  4. Schaftrand, Lasche, Schnürung
#   5. Werkstoffe und Textur-Koordinaten, zweiter Schuh  6. Schreiben und Vorschau
# Aufruf: Blender -b --python tools/ba26-schuhe.py -- <zielordner>      (danach: node tools/ba26-inhalt.mjs …)
# Achsen beim Bauen: x quer, y = −vorn, z hoch; im GLB (Y-oben) zeigt die Spitze nach +Z.
# =====================================================================
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

ZIEL = sys.argv[sys.argv.index('--') + 1]; os.makedirs(ZIEL, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
weich = lambda t: max(0., min(1., t)) ** 2 * (3 - 2 * max(0., min(1., t)))
def kurve(tab, x):
    if x <= tab[0][0]: return tab[0][1:]
    for a, b in zip(tab, tab[1:]):
        if x <= b[0]:
            t = weich((x - a[0]) / (b[0] - a[0])) * .5 + .5 * (x - a[0]) / (b[0] - a[0]); return tuple(p + (q - p) * t for p, q in zip(a[1:], b[1:]))
    return tab[-1][1:]
def objekt(name, bm, mat=None):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    if mat: me.materials.append(mat)
    return o
def anwenden(o, *mods):
    bpy.context.view_layer.objects.active = o
    for m in mods: bpy.ops.object.modifier_apply(modifier=m)
def werkstoff(name, farbe, rau, metall=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*farbe, 1); b.inputs['Roughness'].default_value = rau; b.inputs['Metallic'].default_value = metall; return m
lin = lambda h: tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5))
LEDER, KAPPE, TEXTIL = werkstoff('leder', lin('#303439'), .5), werkstoff('kappe', lin('#191B1E'), .72), werkstoff('textil', lin('#33383E'), .9)
SOHLE, MITTE, SENKEL = werkstoff('sohle', lin('#141517'), .82), werkstoff('zwischensohle', lin('#3C4147'), .78), werkstoff('senkel', lin('#3A3E43'), .88)
OESE, NAHT, AKZENT, INNEN = werkstoff('oese', lin('#8E9499'), .32, .9), werkstoff('naht', lin('#6F767D'), .8), werkstoff('akzent', lin('#009FE3'), .7), werkstoff('innen', lin('#1B1D20'), .95)

# ---------- 1. Leisten: f = vorn (m), (halbe Breite, Mitte quer, Höhe, Bodenhöhe) – linker Fuß ----------
SO = .030     # Oberkante Sohle
LEISTEN = [(-.146, .012, .000, .062, .000), (-.140, .0235, .000, .083, .000), (-.128, .0320, .000, .098, .000), (-.105, .0368, .000, .112, .000), (-.075, .0372, .000, .121, .000),
           (-.045, .0365, .001, .120, .000), (-.015, .0372, .002, .109, .000), (.015, .0402, .003, .0955, .000), (.045, .0440, .004, .0835, .000), (.075, .0470, .005, .0745, .000),
           (.100, .0468, .006, .0695, .002), (.122, .0420, .008, .0655, .005), (.137, .0335, .010, .0605, .008), (.147, .0215, .0115, .0540, .010), (.152, .008, .012, .046, .012)]
def schnitt(f, n=64, plus=0.):
    b, c, h, u = kurve(LEISTEN, f); b += plus; unten = SO - .010 + u; mitte = unten + (h - unten) * .36
    ring = []
    for i in range(n):
        a = 2 * math.pi * i / n; ca, sa = math.cos(a), math.sin(a)
        # oben rund, unten fast eben; außen (−x) etwas voller als innen
        e = .82 if sa < 0 else .96
        x = math.copysign(abs(ca) ** e, ca) * b * (1.02 if ca < 0 else .98)
        z = mitte + (math.copysign(abs(sa) ** .92, sa) * ((h + plus - mitte) if sa > 0 else (mitte - unten)))
        ring.append(Vector((c + x, -f, z)))
    return ring
bm = bmesh.new(); stationen = [-.146 + .298 * k / 90 for k in range(91)]
ringe = [[bm.verts.new(p) for p in schnitt(f)] for f in stationen]
for a, b in zip(ringe, ringe[1:]):
    for i in range(64): bm.faces.new((a[i], a[(i + 1) % 64], b[(i + 1) % 64], b[i]))
bm.faces.new(ringe[0][::-1]); bm.faces.new(ringe[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
fuss = objekt('schaft', bm)
# Schaftröhre: leicht nach hinten geneigt, vorn offen in die Lasche übergehend
def schaft(z0, z1, lang0, lang1, breit0, breit1, mitte0, mitte1, plus=0.):
    b = bmesh.new(); R = []
    for k in range(25):
        t = k / 24; z = z0 + (z1 - z0) * t; lang = lang0 + (lang1 - lang0) * t + plus; breit = breit0 + (breit1 - breit0) * t + plus; m = mitte0 + (mitte1 - mitte0) * t
        ring = []
        for i in range(64):
            a = 2 * math.pi * i / 64; heb = .010 * math.cos(a) * weich((t - .55) / .45)     # hinten niedriger, vorn höher
            ring.append(b.verts.new((math.sin(a) * breit, -(m + math.cos(a) * lang), z + heb)))
        R.append(ring)
    for p, q in zip(R, R[1:]):
        for i in range(64): b.faces.new((p[i], p[(i + 1) % 64], q[(i + 1) % 64], q[i]))
    b.faces.new(R[0][::-1]); b.faces.new(R[-1]); bmesh.ops.recalc_face_normals(b, faces=b.faces); return b
SCH = (.050, .150, .060, .0515, .0365, .0385, -.079, -.083)
roehre = objekt('roehre', schaft(*SCH))
bpy.ops.object.select_all(action='DESELECT'); fuss.select_set(True); roehre.select_set(True); bpy.context.view_layer.objects.active = fuss; bpy.ops.object.join()
r = fuss.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .0022
s = fuss.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 14
anwenden(fuss, 'r', 's')
# Gehfalten über dem Ballen, leichte Unruhe im Leder
for v in fuss.data.vertices:
    f, x, z = -v.co.y, v.co.x, v.co.z
    oben = weich((z - .055) / .02) * weich((f - .02) / .02) * weich((.082 - f) / .02)
    v.co += v.normal * (-.0016 * oben * (0.5 + 0.5 * math.cos((f + x * .12) * 2 * math.pi / .0125)) + .0005 * math.sin(f * 90 + x * 40) * math.sin(z * 120))
# aushöhlen
hohl = objekt('hohl', schaft(.062, .20, .0525, .0455, .0300, .0325, -.079, -.0845))
bo = fuss.modifiers.new('b', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = hohl; bo.solver = 'EXACT'; anwenden(fuss, 'b'); bpy.data.objects.remove(hohl)
fuss.data.materials.clear(); fuss.data.materials.append(LEDER); fuss.data.materials.append(INNEN)
for p in fuss.data.polygons:
    c = p.center; p.use_smooth = True; p.material_index = 0
    dx, dy = c.x / .0385, (-c.y + .083) / .052
    if c.z > .058 and dx * dx + dy * dy < .90 and (Vector((c.x, c.y + -.083, 0)).dot(Vector((p.normal.x, p.normal.y, 0))) < 0 or p.normal.z > .8): p.material_index = 1
deps = bpy.context.evaluated_depsgraph_get()
baum = BVHTree.FromObject(fuss, deps)

# ---------- 2. Aufgesetzte Lagen (Kappe, Fersenteil, Ösenleisten) ----------
def lage(name, drin, dick, mat, grob=.0017):
    """Teil der Schaftfläche, für den drin(f, x, z) gilt, als eigene Lage nach außen setzen"""
    b = bmesh.new(); b.from_mesh(fuss.data)
    weg = [p for p in b.faces if p.material_index != 0 or drin(*(lambda c: (-c.y, c.x, c.z))(p.calc_center_median())) < 0]
    bmesh.ops.delete(b, geom=weg, context='FACES')
    # Ränder glätten, damit die Kante sauber verläuft
    for _ in range(10):
        rand = [v for v in b.verts if v.is_boundary]; neu = {}
        for v in rand:
            nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(nb) == 2: neu[v] = v.co.lerp((nb[0].co + nb[1].co) / 2, .5)
        for v, c in neu.items(): v.co = c
    b.normal_update(); o = objekt(name, b, mat)
    so = o.modifiers.new('k', 'SOLIDIFY'); so.thickness = dick; so.offset = 1; so.use_even_offset = False
    be = o.modifiers.new('f', 'BEVEL'); be.width = grob * .4; be.segments = 2; be.limit_method = 'ANGLE'; be.angle_limit = math.radians(50)
    anwenden(o, 'k', 'f')
    for p in o.data.polygons: p.use_smooth = True
    return o
teile = [fuss]
kappe_f = lambda f, x, z: (f - (.080 + .022 * weich((z - .03) / .045) - .10 * (x - .006) ** 2 / .05)) if z < .085 else -1
teile.append(lage('kappe', kappe_f, .0019, KAPPE))
ferse_f = lambda f, x, z: min((-.098 - .020 * weich((z - .035) / .05)) - f, .096 - z)
teile.append(lage('ferse', ferse_f, .0015, KAPPE))
def leiste_f(f, x, z):
    m = .002 + .0025 * weich((f + .02) / .06); q = abs(x - m); innen = .0125 - .003 * weich((f + .0) / .05); aussen = innen + .0165 - .004 * weich((f - .02) / .04)
    return min(q - innen, aussen - q, .054 - f, f + .052, z - .074 + .012 * weich((f - .0) / .05))
teile.append(lage('oesenleiste', leiste_f, .0016, LEDER))
# Seitenteil (Quarter) mit geschwungener Kante
def quarter_f(f, x, z): return min(.030 - f + .20 * (z - .06), f + .118, z - .030, .100 - z + .10 * (f + .05), abs(x - .002) - .020)
teile.append(lage('quartier', quarter_f, .0011, LEDER))
# Nähte: Stiche entlang einer Linie auf der Fläche
def stiche(punkte, mat=NAHT, r=.00042, lang=.0021, luecke=.0012, heben=.0021):
    b = bmesh.new(); rest = 0
    for p, q in zip(punkte, punkte[1:]):
        d = q - p; L = d.length
        if L < 1e-6 or L > .012: continue
        t = rest
        while t < L:
            m = p + d * (t / L); hit, n, _, _ = baum.find_nearest(m)
            if hit and (hit - m).length < .006:
                ax = (d - n * d.dot(n)).normalized(); M = Matrix.Translation(hit + n * heben) @ ax.to_track_quat('Z', 'Y').to_matrix().to_4x4()
                bmesh.ops.create_cone(b, cap_ends=True, segments=4, radius1=r, radius2=r, depth=lang, matrix=M)
            t += lang + luecke
        rest = t - L
    return objekt('naht', b, mat)
def linie(fkt, f0, f1, n=160, seite=1, heben=.0):
    """Punkte, an denen fkt(f,x,z) = 0 auf der Außenfläche – Abtasten über den Umfang"""
    pts = []
    for k in range(n):
        a = math.pi * (k + .5) / n; ring = []
        for j in range(140):
            f = f0 + (f1 - f0) * j / 139
            c = kurve(LEISTEN, f)
            ziel = Vector((c[1] + math.cos(a) * .08, -f, SO + math.sin(a) * .09)); mitte = Vector((c[1], -f, SO + .004))
            hit = baum.ray_cast(ziel, (mitte - ziel).normalized())
            if hit[0] is None: continue
            ring.append((fkt(f, hit[0].x, hit[0].z), hit[0]))
        for (w0, p0), (w1, p1) in zip(ring, ring[1:]):
            if w0 < 0 <= w1 or w1 < 0 <= w0: pts.append(p0.lerp(p1, abs(w0) / (abs(w0) + abs(w1) + 1e-9))); break
    return pts
for ab in (.0035, .0062): teile.append(stiche(linie(lambda f, x, z: kappe_f(f, x, z) - ab + .0, .06, .13), heben=.0024))
for ab in (.0032,): teile.append(stiche(linie(lambda f, x, z: ferse_f(f, x, z) - ab, -.145, -.085), heben=.0020))

# ---------- 3. Sohle ----------
def umriss(plus, n=70):
    """Umriss der Sohle (x, f) im Uhrzeigersinn"""
    L, Rr = [], []
    for k in range(n + 1):
        f = -.1475 + .3015 * k / n; b, c, h, u = kurve(LEISTEN, f); b = max(b, .004)
        rund = math.sqrt(max(0, 1 - ((f - .0) / .156) ** 8)); bb = (b * .98 + plus) * rund
        L.append((c - bb * 1.02, f)); Rr.append((c + bb * .98 * (1 - .07 * math.exp(-((f + .015) / .035) ** 2)), f))
    pts = L + Rr[::-1]; pts = [Vector((x, f)) for x, f in pts]
    for _ in range(3): pts = [(pts[i - 1] + pts[i] * 2 + pts[(i + 1) % len(pts)]) / 4 for i in range(len(pts))]
    return pts
heb = lambda f: .010 * weich((f - .075) / .085) + .003 * weich((-f - .115) / .035)
def band(name, z0, z1, p0, p1, mat, wulst=0.):
    b = bmesh.new(); R = []; st = 5
    for k in range(st + 1):
        t = k / st; pl = p0 + (p1 - p0) * t + wulst * math.sin(t * math.pi); z = z0 + (z1 - z0) * t
        R.append([b.verts.new((p.x, -p.y, z + heb(p.y))) for p in umriss(pl)])
    n = len(R[0])
    for a, q in zip(R, R[1:]):
        for i in range(n): b.faces.new((a[i], a[(i + 1) % n], q[(i + 1) % n], q[i]))
    b.faces.new(R[0][::-1]); b.faces.new(R[-1]); bmesh.ops.recalc_face_normals(b, faces=b.faces); return objekt(name, b, mat)
teile += [band('laufsohle', .0075, .0165, .0046, .0052, SOHLE, .0004), band('zwischensohle', .0163, .0315, .0048, .0030, MITTE, .0011), band('rand', .0295, .0375, .0032, .0012, SOHLE, .0006)]
# Stollen am Rand und Querprofil unten
b = bmesh.new(); U = umriss(.0040); n = len(U); lauf = [0.]
for i in range(n): lauf.append(lauf[-1] + (U[(i + 1) % n] - U[i]).length)
gesamt, anz = lauf[-1], 40
for k in range(anz):
    w = gesamt * k / anz; i = max(j for j in range(n) if lauf[j] <= w); p = U[i].lerp(U[(i + 1) % n], (w - lauf[i]) / max(1e-6, lauf[i + 1] - lauf[i])); t = (U[(i + 1) % n] - U[i]).normalized(); nn = Vector((t.y, -t.x))
    c = sum((Vector((q.x, q.y)) for q in U), Vector((0, 0))) / n
    if (p - c).dot(nn) < 0: nn = -nn
    if -.062 < p.y < -.030: continue      # Gelenk ohne Profil
    M = Matrix.Translation((p.x - nn.x * .0055, -(p.y - nn.y * .0055), .0045 + heb(p.y))) @ Matrix(((t.x, nn.x, 0, 0), (-t.y, -nn.y, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
    res = bmesh.ops.create_cube(b, size=1, matrix=M @ Matrix.Diagonal((.0118, .0135, .009, 1)))
    for v in res['verts']:
        if v.co.z < .003 + heb(-v.co.y): v.co = v.co.lerp(Vector((p.x - nn.x * .0055, -(p.y - nn.y * .0055), v.co.z)), .14)
bmesh.ops.bevel(b, geom=b.edges[:], offset=.0009, segments=1, affect='EDGES'); teile.append(objekt('stollen', b, SOHLE))

# ---------- 4. Schaftrand, Lasche, Schnürung ----------
def rohr(punkte, r, mat, geschlossen=False, seg=10, name='rohr', flach=1.):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 1 if r < .003 else 3; cu.resolution_u = 2 if r < .003 else 3; cu.use_fill_caps = True
    sp = cu.splines.new('NURBS'); sp.points.add(len(punkte) - 1); sp.use_endpoint_u = not geschlossen; sp.use_cyclic_u = geschlossen; sp.order_u = 4
    for q, p in zip(sp.points, punkte): q.co = (*p, 1)
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.clear(); me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    return o
def rand_punkt(a, z=.150, breit=.0352, lang=.0482, m=-.0835): return Vector((math.sin(a) * breit, -(m + math.cos(a) * lang), z - .002 + .010 * math.cos(a)))
teile.append(rohr([rand_punkt(2 * math.pi * k / 40) for k in range(40)], .0072, TEXTIL, True, name='schaftrand'))
teile.append(rohr([rand_punkt(2 * math.pi * k / 40, .1385, .0378, .0512) for k in range(40)], .0030, TEXTIL, True, name='wulst'))
# Lasche: gewölbte Platte, ragt über den Rand
b = bmesh.new(); G = []
for i in range(19):
    t = i / 18; f = .040 - t * .078; row = []
    for j in range(13):
        s = (j / 12 - .5) * 2; x = .003 + s * (.0185 + .010 * t)
        hit = baum.ray_cast(Vector((x, -f, .3)), Vector((0, 0, -1)))
        z = (hit[0].z if hit[0] and hit[0].z > .07 else .118) + .0035
        if t > .62: z = .118 + (t - .62) / .38 * .058 - abs(s) ** 2 * .006; f2 = f
        row.append(b.verts.new((x, -f + (t - .62) * .0 if t > .62 else -f, z)))
    G.append(row)
for a, q in zip(G, G[1:]):
    for j in range(12): b.faces.new((a[j], a[j + 1], q[j + 1], q[j]))
lasche = objekt('lasche', b, TEXTIL)
for nme, typ, kw in (('g', 'SMOOTH', dict(factor=.5, iterations=8)), ('k', 'SOLIDIFY', dict(thickness=.006, offset=0)), ('u', 'DECIMATE', dict(ratio=.8))):
    md = lasche.modifiers.new(nme, typ)
    for k, v in kw.items(): setattr(md, k, v)
anwenden(lasche, 'g', 'k', 'u'); teile.append(lasche)
lb = BVHTree.FromObject(lasche, bpy.context.evaluated_depsgraph_get())
# Ösen: je sechs Reihen, auf der Ösenleiste
def auf_flaeche(x, f):
    h = baum.ray_cast(Vector((x, -f, .3)), Vector((0, 0, -1))); return (h[0], h[1]) if h[0] else (Vector((x, -f, .1)), Vector((0, 0, 1)))
reihen = [.044, .030, .015, -.001, -.018, -.036]; oesen = []
for k, f in enumerate(reihen):
    m = .002 + .0025 * weich((f + .02) / .06); q = .0185 + .0022 * k / 5; paar = []
    for s in (-1, 1):
        p, nrm = auf_flaeche(m + s * q, f); nrm = nrm.normalized(); p = p + nrm * .0022
        bpy.ops.mesh.primitive_torus_add(major_radius=.0030, minor_radius=.0009, major_segments=14, minor_segments=6, location=p, rotation=nrm.to_track_quat('Z', 'Y').to_euler()); o = bpy.context.object; o.data.materials.append(OESE)
        for pl in o.data.polygons: pl.use_smooth = True
        teile.append(o); paar.append((p, nrm))
    oesen.append(paar)
def ueber(p, q, hoch, n=9):
    out = []
    for i in range(n):
        t = i / (n - 1); x = p.lerp(q, t); z = x.z
        for bm_ in (baum, lb):
            h = bm_.ray_cast(Vector((x.x, x.y, .4)), Vector((0, 0, -1)))
            if h[0]: z = max(z, h[0].z)
        out.append(Vector((x.x, x.y, max(x.z, z) + hoch * math.sin(math.pi * t) ** .6 + .0006)))
    return out
SR = .00185
teile.append(rohr(ueber(oesen[0][0][0], oesen[0][1][0], .0022), SR, SENKEL, name='senkel'))
for a, c in zip(oesen, oesen[1:]):
    teile.append(rohr(ueber(a[0][0], c[1][0], .0026), SR, SENKEL, name='senkel')); teile.append(rohr(ueber(a[1][0], c[0][0], .0042), SR, SENKEL, name='senkel'))
# Schleife
oben = oesen[-1]; k0 = (oben[0][0] + oben[1][0]) / 2; kn = Vector((k0.x, k0.y, max(p.z for p in ueber(oben[0][0], oben[1][0], 0)) + .006))
for s in (0, 1): teile.append(rohr([oben[s][0], oben[s][0].lerp(kn, .5) + Vector((0, 0, .004)), kn], SR, SENKEL, name='senkel'))
bpy.ops.mesh.primitive_uv_sphere_add(radius=.0046, segments=16, ring_count=10, location=kn); o = bpy.context.object; o.scale = (1.25, .9, .8); o.data.materials.append(SENKEL); teile.append(o)
for s in (-1, 1):
    teile.append(rohr([kn, kn + Vector((s * .012, -.006, .007)), kn + Vector((s * .030, -.012, .001)), kn + Vector((s * .036, -.016, -.012)), kn + Vector((s * .024, -.014, -.010)), kn + Vector((s * .008, -.004, -.001)), kn], SR * .95, SENKEL, name='schleife'))
    ende = kn + Vector((s * .020, -.034, -.030)); teile.append(rohr([kn, kn + Vector((s * .007, -.012, -.001)), kn + Vector((s * .014, -.024, -.013)), ende], SR * .95, SENKEL, name='ende'))
# Fersenschlaufe
teile.append(rohr([Vector((-.0, .134, .120)), Vector((0, .1385, .134)), Vector((0, .1400, .146)), Vector((0, .1365, .1525)), Vector((0, .1300, .149)), Vector((0, .128, .142))], .0024, AKZENT, name='schlaufe'))
# Einlegesohle
b = bmesh.new(); bmesh.ops.create_circle(b, cap_ends=True, segments=40, radius=1, matrix=Matrix.Translation((0, .081, .064)) @ Matrix.Diagonal((.0305, .052, 1, 1))); teile.append(objekt('einlage', b, INNEN))

# ---------- 5. Zusammenfassen, Textur-Koordinaten (Würfelprojektion, 1 = 4 cm), zweiter Schuh ----------
red = fuss.modifiers.new('d', 'DECIMATE'); red.ratio = .17; anwenden(fuss, 'd')
for t in teile:
    if t.name.startswith(('kappe', 'ferse', 'oesenleiste', 'quartier')): m = t.modifiers.new('d', 'DECIMATE'); m.ratio = .16; anwenden(t, 'd')
bpy.ops.object.select_all(action='DESELECT')
for t in teile: t.select_set(True)
bpy.context.view_layer.objects.active = fuss; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join()
sch = bpy.context.object; me = sch.data
while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
uvl = me.uv_layers.new(name='UVMap')
for p in me.polygons:
    n = p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
    for li in p.loop_indices:
        c = me.vertices[me.loops[li].vertex_index].co; uvl.data[li].uv = [(c.y, c.z), (c.x, c.z), (c.x, c.y)][ax][0] / .04, [(c.y, c.z), (c.x, c.z), (c.x, c.y)][ax][1] / .04
z0 = min(v.co.z for v in me.vertices)
for v in me.vertices: v.co.z -= z0
mitte = (max(v.co.y for v in me.vertices) + min(v.co.y for v in me.vertices)) / 2
for v in me.vertices: v.co.y -= mitte
aussen, innen_ = min(v.co.x for v in me.vertices), max(v.co.x for v in me.vertices)
lks = sch; lks.name = 'schuh-links'
re = sch.copy(); re.data = me.copy(); re.name = 'schuh-rechts'; sc.collection.objects.link(re)
re.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); re.data.flip_normals()
lks.location.x, re.location.x = -(innen_ + .010), innen_ + .010
lks.rotation_euler.z, re.rotation_euler.z = math.radians(2.5), math.radians(-4); re.location.y = .008
eltern = bpy.data.objects.new('schuhe', None); sc.collection.objects.link(eltern); lks.parent = re.parent = eltern
print('Schuh: Dreiecke', sum(len(p.vertices) - 2 for p in me.polygons), 'Breite', innen_ - aussen, 'Höhe', max(v.co.z for v in me.vertices))

# ---------- 6. Schreiben und Vorschau ----------
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(ZIEL, 'schuhe.glb'), export_format='GLB', export_apply=True, export_yup=True)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .64, .66, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
for loc, e, g in (((-.6, -.7, .9), 9, .5), ((.8, -.3, .6), 5, .5), ((0, .7, .8), 6, .4)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = g; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 0, .05)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=4); bpy.context.object.data.materials.append(werkstoff('boden', (.6, .6, .6), .9))
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.render.resolution_x, sc.render.resolution_y = 1000, 720
for nm, loc, lens in (('vorn', (.25, -.75, .45), 62), ('seite', (-.95, .0, .16), 62), ('oben', (.12, -.42, .78), 60)):
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 0, .06)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.camera = o
    sc.render.filepath = os.path.join(ZIEL, 'schuh-' + nm + '.png'); bpy.ops.render.render(write_still=True)
