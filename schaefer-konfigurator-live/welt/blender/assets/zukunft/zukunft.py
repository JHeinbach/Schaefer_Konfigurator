"""
SCHÄFER Produktwelt – Baustein „zukunft“: moderne, leicht futuristische Stadtbausteine

Inhalt
  1. Hilfen (Sammlungen, bmesh-Formen: Prisma aus Umriss, Kasten, Rohr zwischen zwei Punkten)
  2. Materialien (Poly-Haven-Fotomaterialien über pbr.py, Fassadenglas mit Innenräumen, Grün, Stahl, LED)
  3. Hochhäuser: zk_turm_helix (gedrehter Glasturm), zk_turm_garten (begrünte Terrassen), zk_turm_klinge
  4. Sockel: zk_podium (Einkaufs-/Bürosockel mit Gründach und Oberlichtern)
  5. Brücken und Knoten: zk_schraegseilbruecke (Straße, Mittelmast), zk_fussgaengerbruecke (S-Kurve mit Schrägbogen),
     zk_kreisverkehr (Ø 48 m, Mittelinsel mit Bäumen und Skulptur), zk_ueberfuehrung_2/_4 (über die Autobahn)
  6. Straßenmöbel: zk_leuchte (LED-Mastleuchte), zk_ladesaeule
  7. Vorschau (Cycles, nur in _hilfe) und Speichern

Vertrag (SPEC.md): je Baustein eine Sammlung, Boden Z = 0, Front −Y, Meter, keine Lampen/Kameras außerhalb _hilfe.
Brücken: Fahrbahnoberkante = Z 0, Längsrichtung = Y (Querung von Süd nach Nord), Mitte = Ursprung.

Aufruf:  Blender -b --factory-startup --python welt/blender/assets/zukunft/zukunft.py
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HIER = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.environ.get('WELT_ASSETS') or os.path.dirname(HIER)
sys.path.insert(0, os.path.join(ASSETS, 'polyhaven'))
import pbr  # noqa: E402

ZIEL = os.environ.get('ZK_ZIEL') or os.path.join(HIER, 'zukunft.blend')
VORSCHAU = os.environ.get('ZK_VORSCHAU') or os.path.join(HIER, 'vorschau')
NUR = [n for n in os.environ.get('ZK_NUR', '').split(',') if n]
VORSCHAU_KLEIN = os.environ.get('ZK_KLEIN') == '1'


# ---------- 1. Hilfen ----------
def neu():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def sammlung(name, eltern=None):
    c = bpy.data.collections.new(name)
    (eltern or bpy.context.scene.collection).children.link(c)
    return c


def objekt(name, bm, mats, coll, glatt=False, fase=0.0, fase_winkel=40):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    if glatt:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    if fase > 0:
        b = o.modifiers.new('fase', 'BEVEL')
        b.width = fase
        b.segments = 2
        b.limit_method = 'ANGLE'
        b.angle_limit = math.radians(fase_winkel)
        b.harden_normals = False
    return o


def rrect(w, d, r, seg=4):
    """Umriss eines Rechtecks mit abgerundeten Ecken (gegen den Uhrzeigersinn)."""
    r = min(r, w / 2 - 0.01, d / 2 - 0.01)
    pts = []
    for cx, cy, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def ellipse(rx, ry, n=48, spitz=0.0):
    """Ellipse; spitz > 0 zieht die Enden in Y zu einer Linse (Klingenturm)."""
    out = []
    for k in range(n):
        a = math.tau * k / n
        x, y = rx * math.cos(a), ry * math.sin(a)
        x *= 1.0 - spitz * (abs(math.sin(a)) ** 3) * 0.0
        y *= 1.0 + spitz * (1 - abs(math.cos(a))) * 0.0
        if spitz:
            x *= (1 - spitz * abs(math.sin(a)) ** 0.5 * 0.35)
        out.append((x, y))
    return out


def dreh2(pts, grad, skala=1.0, dx=0.0, dy=0.0):
    c, s = math.cos(math.radians(grad)), math.sin(math.radians(grad))
    return [((x * c - y * s) * skala + dx, (x * s + y * c) * skala + dy) for x, y in pts]


def prisma(bm, pts, z0, z1, mi=0, seiten_mi=None, deckel=True, boden=True):
    """Senkrechtes Prisma aus einem 2D-Umriss (CCW)."""
    unten = [bm.verts.new((x, y, z0)) for x, y in pts]
    oben = [bm.verts.new((x, y, z1)) for x, y in pts]
    n = len(pts)
    for i in range(n):
        f = bm.faces.new((unten[i], unten[(i + 1) % n], oben[(i + 1) % n], oben[i]))
        f.material_index = mi if seiten_mi is None else seiten_mi
    if deckel:
        f = bm.faces.new(oben)
        f.material_index = mi
    if boden:
        f = bm.faces.new(list(reversed(unten)))
        f.material_index = mi
    return unten, oben


def prisma_schraeg(bm, pts_unten, pts_oben, z0, z1, mi=0, deckel=True, boden=True):
    """Prisma mit verschiedenem Umriss unten/oben (gleiche Punktzahl) – Verjüngung, Drehung."""
    unten = [bm.verts.new((x, y, z0)) for x, y in pts_unten]
    oben = [bm.verts.new((x, y, z1)) for x, y in pts_oben]
    n = len(unten)
    for i in range(n):
        f = bm.faces.new((unten[i], unten[(i + 1) % n], oben[(i + 1) % n], oben[i]))
        f.material_index = mi
    if deckel:
        bm.faces.new(oben).material_index = mi
    if boden:
        bm.faces.new(list(reversed(unten))).material_index = mi


def kasten(bm, mitte, groesse, mi=0, dreh=0.0):
    sx, sy, sz = (g / 2 for g in groesse)
    pts = dreh2([(-sx, -sy), (sx, -sy), (sx, sy), (-sx, sy)], dreh, 1.0, mitte[0], mitte[1])
    prisma(bm, pts, mitte[2] - sz, mitte[2] + sz, mi)


def rohr(bm, a, b, r, mi=0, n=6):
    """Zylinder von Punkt a nach Punkt b (Seile, Stützen, Hänger)."""
    a, b = Vector(a), Vector(b)
    achse = b - a
    L = achse.length
    if L < 1e-4:
        return
    q = achse.normalized().to_track_quat('Z', 'Y')
    M = Matrix.Translation(a) @ q.to_matrix().to_4x4()
    ring_a, ring_b = [], []
    for k in range(n):
        w = math.tau * k / n
        p = Vector((r * math.cos(w), r * math.sin(w), 0))
        ring_a.append(bm.verts.new(M @ p))
        ring_b.append(bm.verts.new(M @ (p + Vector((0, 0, L)))))
    for k in range(n):
        bm.faces.new((ring_a[k], ring_a[(k + 1) % n], ring_b[(k + 1) % n], ring_b[k])).material_index = mi


def kugel(bm, mitte, r, mi=0, unterteilung=1, quetsch=0.8):
    m = Matrix.Translation(mitte) @ Matrix.Diagonal((r, r, r * quetsch, 1))
    erg = bmesh.ops.create_icosphere(bm, subdivisions=unterteilung, radius=1.0, matrix=m)
    for v in erg['verts']:
        for f in v.link_faces:
            f.material_index = mi


def versatz_umriss(pts, d):
    """Umriss nach außen (d > 0) oder innen versetzen (einfach über Normalen der Nachbarkanten)."""
    n = len(pts)
    out = []
    for i in range(n):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        e1 = (p1 - p0).normalized()
        e2 = (p2 - p1).normalized()
        n1 = Vector((e1.y, -e1.x))
        n2 = Vector((e2.y, -e2.x))
        nn = (n1 + n2)
        if nn.length < 1e-6:
            nn = n1
        nn.normalize()
        k = max(0.4, nn.dot(n1))
        q = p1 + nn * d / k
        out.append((q.x, q.y))
    return out


# ---------- 2. Materialien ----------
def hexf(h):
    return pbr._hex(h)


def einfach(name, hexwert, rau=0.5, metall=0.0, emission=None, staerke=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = hexf(hexwert)
    p.inputs['Roughness'].default_value = rau
    p.inputs['Metallic'].default_value = metall
    if emission:
        p.inputs['Emission Color'].default_value = hexf(emission)
        p.inputs['Emission Strength'].default_value = staerke
    m.diffuse_color = hexf(hexwert)
    return m


def gruen_material():
    """Laub für Terrassen und Gründächer: Fotomaterial der Sträucher, sonst sattes Grün mit Rauschen."""
    m = bpy.data.materials.get('zk_laub')
    if m:
        return m
    m = bpy.data.materials.new('zk_laub')
    m.use_nodes = True
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    no = nt.nodes.new('ShaderNodeTexNoise')
    no.inputs['Scale'].default_value = 2.6
    no.inputs['Detail'].default_value = 8
    nt.links.new(tc.outputs['Object'], no.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = hexf('#1f3a14')
    ramp.color_ramp.elements[1].color = hexf('#6d9a3a')
    ramp.color_ramp.elements.new(0.55).color = hexf('#3d6224')
    nt.links.new(no.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], p.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.6
    nt.links.new(no.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    p.inputs['Roughness'].default_value = 0.75
    if 'Subsurface Weight' in p.inputs:
        p.inputs['Subsurface Weight'].default_value = 0.08
    m.diffuse_color = hexf('#3d6224')
    return m


def materialien():
    return {
        'weiss': pbr.material('painted_plaster_wall', 'zk_weissbeton', farbe='#f2f0ea', farb_anteil=0.9, schwankung=0.06,
                              ersatz='#ecebe6'),
        'beton': pbr.material('concrete_panels', 'zk_sichtbeton', farbe='#d9d6cf', farb_anteil=0.7, ersatz='#bdbab3'),
        'glas': pbr.glas('zk_glas_wohnen', toenung='#101a22', innen_hell=0.14, licht_anteil=0.14, licht_staerke=0.30),
        'glas_blau': pbr.glas('zk_glas_blau', toenung='#1b3a52', innen_hell=0.12, licht_anteil=0.08, licht_staerke=0.22),
        'laden': pbr.glas_warm_laden('ph_ladenglas', staerke=0.6),
        'alu': einfach('zk_alu', '#c9ccce', 0.32, 1.0),
        'alu_dunkel': einfach('zk_alu_dunkel', '#3a3e42', 0.4, 1.0),
        'stahl_weiss': einfach('zk_stahl_weiss', '#f4f4f1', 0.35, 0.0),
        'seil': einfach('zk_seil', '#d8dadc', 0.3, 1.0),
        'holz': pbr.material('oak_wood_planks', 'zk_holz', ersatz='#9a7552'),
        'gruen': gruen_material(),
        'rasen': pbr.material('leafy_grass', 'zk_rasen', farbe='#8fb060', farb_anteil=0.85, ersatz='#6b8c3a'),
        'erde': einfach('zk_erde', '#4a3a2c', 0.9),
        'asphalt': pbr.material('asphalt_02', 'zk_asphalt', farbe='#8a8a8a', ersatz='#4b4e51'),
        'pflaster': pbr.material('concrete_pavement', 'zk_pflaster', farbe='#d4cfc4', ersatz='#c8c3b8'),
        'led': einfach('zk_led', '#ffffff', 0.3, 0.0, '#e8f4ff', 6.0),
        'led_blau': einfach('zk_led_blau', '#009fe3', 0.3, 0.0, '#009fe3', 4.0),
        'markierung': einfach('zk_markierung', '#f2f2ee', 0.6),
        'glas_klar': glas_gelaender(),
        'wasser': einfach('zk_wasserbecken', '#2a6c78', 0.03, 0.0),
    }


def glas_gelaender():
    m = bpy.data.materials.get('zk_glas_gelaender')
    if m:
        return m
    m = bpy.data.materials.new('zk_glas_gelaender')
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = hexf('#d8eef2')
    p.inputs['Roughness'].default_value = 0.02
    p.inputs['Transmission Weight'].default_value = 1.0
    p.inputs['Alpha'].default_value = 0.35
    m.diffuse_color = hexf('#d8eef2')
    return m


# ---------- 3. Hochhäuser ----------
GESCHOSS = 3.6


def turm_helix(M):
    """Gedrehter Glasturm, 42 Geschosse (≈ 155 m). Jede Decke dreht sich um 1,7°; weiße Deckenbänder
    stehen vor der Glashaut, Lisenen aus Aluminium gliedern die Fassade, oben offene Krone mit Dachgarten."""
    c = sammlung('zk_turm_helix')
    n = 42
    grund = rrect(34, 34, 8, 5)
    bm_glas, bm_decke, bm_fin, bm_gruen = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    # Sockel (Lobby, 2 Geschosse) mit Ladenglas
    lobby = rrect(30, 30, 6, 5)
    prisma(bm_glas, lobby, 0, 8.0, 1)
    for i in range(n + 1):
        z = 8.0 + i * GESCHOSS
        w = i * 1.7
        aussen = dreh2(versatz_umriss(grund, 0.9), w)
        prisma(bm_decke, aussen, z - 0.42, z, 0)
        if i == n:
            break
        innen = dreh2(grund, w + 0.85)
        prisma(bm_glas, innen, z, z + GESCHOSS - 0.42, 0, deckel=False, boden=False)
        # Lisenen: jede zweite Umrisskante eine Alu-Finne
        pts = dreh2(grund, w + 0.85)
        for k in range(0, len(pts), 1):
            if k % 2:
                continue
            x, y = pts[k]
            x2, y2 = pts[(k + 1) % len(pts)]
            nx, ny = (y2 - y), -(x2 - x)
            L = math.hypot(nx, ny) or 1
            nx, ny = nx / L * 0.35, ny / L * 0.35
            kasten(bm_fin, ((x + nx), (y + ny), z + (GESCHOSS - 0.42) / 2), (0.12, 0.7, GESCHOSS - 0.42), 0,
                   math.degrees(math.atan2(ny, nx)) + 90)
    # Krone: offener Rahmen über 3 Geschosse und Dachgarten
    ztop = 8.0 + n * GESCHOSS
    wtop = n * 1.7
    rahmen_a = dreh2(versatz_umriss(grund, 0.9), wtop)
    rahmen_i = dreh2(versatz_umriss(grund, -0.6), wtop)
    for k, (p, q) in enumerate(zip(rahmen_a, rahmen_i)):
        if k % 3 == 0:
            kasten(bm_fin, ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, ztop + 5.5), (0.5, 0.5, 11.0), 0)
    prisma(bm_decke, rahmen_a, ztop + 10.6, ztop + 11.2, 0)
    rng = random.Random(7)
    for k in range(18):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(3, 12)
        kugel(bm_gruen, Vector((math.cos(a) * r, math.sin(a) * r, ztop + 0.9)), rng.uniform(1.0, 2.2), 0, 1)
    objekt('helix_glas', bm_glas, [M['glas_blau'], M['laden']], c)
    objekt('helix_decken', bm_decke, [M['stahl_weiss']], c, fase=0.12)
    objekt('helix_lisenen', bm_fin, [M['alu']], c)
    objekt('helix_dachgarten', bm_gruen, [M['gruen']], c, glatt=True)
    # Vordach am Eingang (Süd)
    bm = bmesh.new()
    kasten(bm, (0, -17.5, 8.4), (16, 7, 0.5), 0)
    objekt('helix_vordach', bm, [M['stahl_weiss']], c, fase=0.1)
    return c


def turm_garten(M):
    """Wohnturm mit begrünten Terrassen (≈ 108 m): Kern aus hellem Sichtbeton und Glas, je Geschoss
    versetzt auskragende Terrassen mit Pflanztrögen, Sträuchern und kleinen Bäumen."""
    c = sammlung('zk_turm_garten')
    n = 30
    w = 28.0
    T = 2.8                     # Balkontiefe
    rng = random.Random(11)
    bm_kern, bm_glas, bm_platte, bm_trog, bm_gruen, bm_gel = (bmesh.new() for _ in range(6))
    prisma(bm_glas, rrect(w - 2, w - 2, 2), 0, 6.0, 1)
    prisma(bm_kern, rrect(w, w, 1.5), 5.6, 6.0, 0)
    for i in range(n):
        z = 6.0 + i * GESCHOSS
        prisma(bm_glas, rrect(w - 1.0, w - 1.0, 1.2), z, z + GESCHOSS - 0.35, 0, deckel=False, boden=False)
        ns = i % 2 == 0                         # gerade Geschosse: Balkone Nord/Süd, ungerade: Ost/West
        bx, by = (w, w + 2 * T) if ns else (w + 2 * T, w)
        prisma(bm_platte, rrect(bx, by, 1.4), z - 0.35, z, 0)
        for s in (-1, 1):
            # durchgehender Pflanztrog an der Balkonkante, Glasbrüstung dazwischen
            if ns:
                ty = s * (by / 2 - 0.4)
                kasten(bm_trog, (0, ty, z + 0.4), (bx - 1.0, 0.8, 0.8), 0)
                kasten(bm_gel, (0, s * (by / 2 - 0.02), z + 0.55), (bx - 1.0, 0.04, 1.1), 0)
                punkte = [(-bx / 2 + 1.2 + k * 1.75, ty) for k in range(int((bx - 2.4) / 1.75) + 1)]
            else:
                tx = s * (bx / 2 - 0.4)
                kasten(bm_trog, (tx, 0, z + 0.4), (0.8, by - 1.0, 0.8), 0)
                kasten(bm_gel, (s * (bx / 2 - 0.02), 0, z + 0.55), (0.04, by - 1.0, 1.1), 0)
                punkte = [(tx, -by / 2 + 1.2 + k * 1.75) for k in range(int((by - 2.4) / 1.75) + 1)]
            for k, (x, y) in enumerate(punkte):
                if (k + i) % 5 == 2:
                    kugel(bm_gruen, Vector((x, y, z + 2.2)), rng.uniform(1.05, 1.35), 0, 2, 1.1)    # kleiner Baum
                    rohr(bm_kern, (x, y, z + 0.8), (x, y, z + 1.4), 0.07, 0, 5)
                else:
                    kugel(bm_gruen, Vector((x, y, z + 1.05)), rng.uniform(0.6, 0.8), 0, 1, 0.75)
    ztop = 6.0 + n * GESCHOSS
    prisma(bm_platte, rrect(w + 0.6, w + 0.6, 1.5), ztop - 0.35, ztop + 0.5, 0)
    prisma(bm_kern, rrect(11, 8, 1), ztop + 0.5, ztop + 4.2, 0)
    for k in range(16):
        a, r = rng.uniform(0, math.tau), rng.uniform(7, 12)
        kugel(bm_gruen, Vector((math.cos(a) * r, math.sin(a) * r, ztop + 1.4)), rng.uniform(0.9, 1.6), 0, 2, 1.0)
    objekt('garten_kern', bm_kern, [M['beton']], c, fase=0.06)
    objekt('garten_glas', bm_glas, [M['glas'], M['laden']], c)
    objekt('garten_platten', bm_platte, [M['weiss']], c, fase=0.08)
    objekt('garten_troege', bm_trog, [M['beton']], c, fase=0.05)
    objekt('garten_gruen', bm_gruen, [M['gruen']], c, glatt=True)
    objekt('garten_gelaender', bm_gel, [M['glas_klar']], c)
    return c


def turm_klinge(M):
    """Schlanker Büroturm (≈ 182 m) mit linsenförmigem Grundriss, der sich nach oben verjüngt und schräg
    abgeschnitten endet; senkrechte Glasbänder zwischen hellen Aluminiumrippen, LED-Kante an der Krone."""
    c = sammlung('zk_turm_klinge')
    n = 48
    grund = ellipse(16, 27, 40, spitz=0.6)
    bm_glas, bm_rippe, bm_decke, bm_led = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    prisma(bm_glas, dreh2(grund, 0, 0.92), 0, 9.0, 1)
    for i in range(n):
        z = 9.0 + i * GESCHOSS
        s0 = 1.0 - 0.18 * (i / n) ** 1.6
        s1 = 1.0 - 0.18 * ((i + 1) / n) ** 1.6
        prisma_schraeg(bm_glas, dreh2(grund, 0, s0), dreh2(grund, 0, s1), z, z + GESCHOSS, 0, deckel=False, boden=False)
        prisma(bm_decke, dreh2(versatz_umriss(grund, 0.25), 0, s0), z - 0.25, z + 0.05, 0)
    # Rippen: durchlaufende Profile an jedem zweiten Umrisspunkt
    zt = 9.0 + n * GESCHOSS
    for k in range(0, len(grund), 2):
        x, y = grund[k]
        r = math.hypot(x, y) or 1
        ux, uy = x / r, y / r
        for i in range(0, n, 4):
            z0 = 9.0 + i * GESCHOSS
            z1 = 9.0 + min(n, i + 4) * GESCHOSS
            s0 = 1.0 - 0.18 * (i / n) ** 1.6
            s1 = 1.0 - 0.18 * (min(n, i + 4) / n) ** 1.6
            a = (x * s0 + ux * 0.35, y * s0 + uy * 0.35, z0)
            b = (x * s1 + ux * 0.35, y * s1 + uy * 0.35, z1)
            rohr(bm_rippe, a, b, 0.22, 0, 4)
    # Schräge Krone: Glasschild, das nach Norden ansteigt (18 m)
    s = 1.0 - 0.18
    top = dreh2(grund, 0, s)
    unten = [bm_glas.verts.new((x, y, zt)) for x, y in top]
    oben = [bm_glas.verts.new((x, y, zt + 9 + 9 * (y / 27))) for x, y in top]
    for i in range(len(top)):
        bm_glas.faces.new((unten[i], unten[(i + 1) % len(top)], oben[(i + 1) % len(top)], oben[i])).material_index = 0
    bm_glas.faces.new(oben).material_index = 0
    # LED-Kante entlang der schrägen Krone
    for i in range(len(top)):
        a = oben[i].co + Vector((0, 0, 0.1))
        b = oben[(i + 1) % len(top)].co + Vector((0, 0, 0.1))
        rohr(bm_led, a, b, 0.18, 0, 4)
    objekt('klinge_glas', bm_glas, [M['glas_blau'], M['laden']], c)
    objekt('klinge_rippen', bm_rippe, [M['alu']], c)
    objekt('klinge_decken', bm_decke, [M['alu_dunkel']], c)
    objekt('klinge_led', bm_led, [M['led_blau']], c)
    return c


# ---------- 4. Sockel ----------
def podium(M):
    """Sockelgebäude 92 × 60 m, zwei Ebenen: unten umlaufendes Ladenglas unter weitem Vordach, oben
    zurückgesetzt mit Holzlamellen; Gründach mit Wegen, Oberlichtern und Bäumen."""
    c = sammlung('zk_podium')
    W, D = 92.0, 60.0
    bm_glas, bm_dach, bm_holz, bm_gruen, bm_weg, bm_ober, bm_trog = (bmesh.new() for _ in range(7))
    prisma(bm_glas, rrect(W - 4, D - 4, 6), 0, 5.6, 1)
    prisma(bm_dach, versatz_umriss(rrect(W - 4, D - 4, 6), 3.0), 5.6, 6.3, 0)       # weites Vordach
    oben = rrect(W - 14, D - 14, 6)
    prisma(bm_glas, oben, 6.3, 11.6, 0, deckel=False)
    # Holzlamellen vor der oberen Ebene
    pts = versatz_umriss(oben, 0.5)
    for k in range(len(pts)):
        p, q = Vector(pts[k]), Vector(pts[(k + 1) % len(pts)])
        L = (q - p).length
        m = int(L / 1.2)
        for j in range(m):
            t = (j + 0.5) / max(1, m)
            x, y = p + (q - p) * t
            kasten(bm_holz, (x, y, 8.95), (0.12, 0.6, 5.3), 0, math.degrees(math.atan2(q.y - p.y, q.x - p.x)) + 90)
    prisma(bm_dach, versatz_umriss(oben, 0.8), 11.6, 12.2, 0)
    # Gründach unten (Ring zwischen Vordach und oberer Ebene) und oben
    prisma(bm_gruen, versatz_umriss(rrect(W - 4, D - 4, 6), 2.6), 6.3, 6.45, 0)
    prisma(bm_gruen, versatz_umriss(oben, 0.5), 12.2, 12.4, 0)
    # Wege und Oberlichter auf dem Dach
    kasten(bm_weg, (0, 0, 12.45), (W - 18, 2.6, 0.12), 0)
    kasten(bm_weg, (0, 0, 12.45), (2.6, D - 18, 0.12), 0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            kasten(bm_ober, (sx * 18, sy * 11, 12.9), (12, 6, 0.9), 0)
    rng = random.Random(5)
    for k in range(22):
        x, y = rng.uniform(-36, 36), rng.uniform(-20, 20)
        if abs(x) < 3 or abs(y) < 3:
            continue
        kugel(bm_gruen, Vector((x, y, 14.3)), rng.uniform(1.6, 2.6), 0, 2, 1.0)
        rohr(bm_trog, (x, y, 12.4), (x, y, 13.4), 0.18, 0, 5)
    objekt('podium_glas', bm_glas, [M['glas'], M['laden']], c)
    objekt('podium_daecher', bm_dach, [M['stahl_weiss']], c, fase=0.1)
    objekt('podium_lamellen', bm_holz, [M['holz']], c)
    objekt('podium_gruendach', bm_gruen, [M['rasen']], c)
    objekt('podium_wege', bm_weg, [M['pflaster']], c)
    objekt('podium_oberlichter', bm_ober, [M['glas']], c, fase=0.05)
    objekt('podium_staemme', bm_trog, [M['holz']], c)
    return c


# ---------- 5. Brücken ----------
def schraegseilbruecke(M):
    """Straßenbrücke 112 m (Y), 25 m breit: Hohlkasten-Deck, ein geneigter Pylon (78 m) am Südufer,
    Seilfächer in der Mittelachse, Geh- und Radwege mit Glasgeländer. Fahrbahnoberkante Z 0."""
    c = sammlung('zk_schraegseilbruecke')
    L, B = 112.0, 25.0
    bm_deck, bm_asph, bm_weg, bm_pylon, bm_seil, bm_gel, bm_mark, bm_led = (bmesh.new() for _ in range(8))
    # Deck: trapezförmiger Hohlkasten, entlang Y extrudiert
    quer = [(-B / 2, 0.0), (-B / 2 - 0.4, -0.5), (-B / 2 + 2.5, -2.0), (B / 2 - 2.5, -2.0), (B / 2 + 0.4, -0.5), (B / 2, 0.0)]
    va = [bm_deck.verts.new((x, -L / 2, z)) for x, z in quer]
    vb = [bm_deck.verts.new((x, L / 2, z)) for x, z in quer]
    for i in range(len(quer) - 1):
        bm_deck.faces.new((va[i + 1], va[i], vb[i], vb[i + 1]))
    bm_deck.faces.new(list(reversed(va)))
    bm_deck.faces.new(vb)
    # Fahrbahn (4 Spuren) und Mittelstreifen mit Seilverankerung
    kasten(bm_asph, (-6.75, 0, 0.02), (9.5, L, 0.04), 0)
    kasten(bm_asph, (6.75, 0, 0.02), (9.5, L, 0.04), 0)
    kasten(bm_weg, (0, 0, 0.2), (4.0, L, 0.4), 0)
    kasten(bm_weg, (-B / 2 + 0.75, 0, 0.12), (1.5, L, 0.24), 0)
    kasten(bm_weg, (B / 2 - 0.75, 0, 0.12), (1.5, L, 0.24), 0)
    # Markierung: Mittellinien je Richtungsfahrbahn (gestrichelt) und Randlinien
    for sx in (-1, 1):
        for y in range(int(-L / 2) + 2, int(L / 2) - 2, 9):
            kasten(bm_mark, (sx * 6.75, y + 1.5, 0.045), (0.15, 3.0, 0.01), 0)
        kasten(bm_mark, (sx * 11.2, 0, 0.045), (0.15, L, 0.01), 0)
        kasten(bm_mark, (sx * 2.3, 0, 0.045), (0.15, L, 0.01), 0)
    # Glasgeländer außen mit Edelstahl-Handlauf
    for sx in (-1, 1):
        kasten(bm_gel, (sx * (B / 2 - 0.1), 0, 0.75), (0.04, L, 1.1), 0)
        rohr(bm_seil, (sx * (B / 2 - 0.1), -L / 2, 1.32), (sx * (B / 2 - 0.1), L / 2, 1.32), 0.05, 0, 6)
    # Pylon: ein Mittelmast im Mittelstreifen, nach Süden geneigt (Gegengewicht zum Seilfächer über dem Fluss)
    fuss_y = -L / 2 + 16.0
    fuss = Vector((0, fuss_y, -8.0))
    spitze = Vector((0, fuss_y - 14.0, 80.0))
    for k in range(10):
        t0, t1 = k / 10, (k + 1) / 10
        r = 2.6 - 1.4 * (t0 + t1) / 2
        rohr(bm_pylon, fuss.lerp(spitze, t0), fuss.lerp(spitze, t1), r, 0, 12)
    kugel(bm_pylon, spitze, 1.25, 0, 2, 1.0)
    # Seile: Fächer nach Norden über den Fluss (zwei Seile je Anker, Mittelseilebene)
    for k in range(11):
        y = fuss_y + 9 + k * 7.5
        a = fuss.lerp(spitze, 0.97 - k * 0.034)
        for sx in (-0.6, 0.6):
            rohr(bm_seil, (sx, y, 0.4), (a.x + sx * 0.5, a.y, a.z), 0.17, 0, 6)
    kasten(bm_deck, (0, fuss_y - 1.0, -6.0), (12, 7, 8.0), 0)      # Pylonsockel
    # Pfeiler unter dem Deck (Ufer) und LED-Band unter der Deckkante
    for y in (-L / 2 + 6, L / 2 - 6):
        kasten(bm_deck, (0, y, -5.0), (14, 4, 6.0), 0)
    for sx in (-1, 1):
        kasten(bm_led, (sx * (B / 2 + 0.25), 0, -0.45), (0.06, L, 0.08), 0)
    objekt('ssb_deck', bm_deck, [M['beton']], c, fase=0.1)
    objekt('ssb_fahrbahn', bm_asph, [M['asphalt']], c)
    objekt('ssb_wege', bm_weg, [M['pflaster']], c, fase=0.05)
    objekt('ssb_markierung', bm_mark, [M['markierung']], c)
    objekt('ssb_pylon', bm_pylon, [M['stahl_weiss']], c, glatt=True)
    objekt('ssb_seile', bm_seil, [M['seil']], c)
    objekt('ssb_gelaender', bm_gel, [M['glas_klar']], c)
    objekt('ssb_led', bm_led, [M['led']], c)
    return c


def fussgaengerbruecke(M):
    """Geh- und Radwegbrücke 96 m als flaches S, 6 m breit, leicht gewölbt (+3,5 m), einseitiger
    weißer Schrägbogen mit Hängern, Holzbelag, Glasgeländer, LED im Handlauf. Ursprung = Mitte auf Gehniveau."""
    c = sammlung('zk_fussgaengerbruecke')
    L, B = 96.0, 6.0
    n = 64
    bm_deck, bm_holz, bm_bogen, bm_gel, bm_led, bm_seil = (bmesh.new() for _ in range(6))

    def achse(t):
        y = -L / 2 + L * t
        x = 7.0 * math.sin(math.tau * (t - 0.5) * 0.5) * (1 if t > 0.5 else 1)
        x = 6.0 * math.sin(math.pi * (2 * t - 1))      # S-Kurve
        z = 3.5 * math.sin(math.pi * t)
        return Vector((x, y, z))

    def quer_richtung(t):
        a, b = achse(max(0, t - 0.01)), achse(min(1, t + 0.01))
        d = (b - a)
        d.z = 0
        d.normalize()
        return Vector((d.y, -d.x, 0))

    links, rechts, ul, ur = [], [], [], []
    for k in range(n + 1):
        t = k / n
        p, q = achse(t), quer_richtung(t)
        links.append(bm_deck.verts.new(p - q * B / 2))
        rechts.append(bm_deck.verts.new(p + q * B / 2))
        ul.append(bm_deck.verts.new(p - q * (B / 2 - 1.0) + Vector((0, 0, -1.1))))
        ur.append(bm_deck.verts.new(p + q * (B / 2 - 1.0) + Vector((0, 0, -1.1))))
    for k in range(n):
        bm_deck.faces.new((links[k], rechts[k], rechts[k + 1], links[k + 1]))
        bm_deck.faces.new((ul[k + 1], ur[k + 1], ur[k], ul[k]))
        bm_deck.faces.new((links[k + 1], ul[k + 1], ul[k], links[k]))
        bm_deck.faces.new((rechts[k], ur[k], ur[k + 1], rechts[k + 1]))
    # Holzbelag (etwas schmaler, 4 cm über dem Deck)
    hl, hr = [], []
    for k in range(n + 1):
        t = k / n
        p, q = achse(t), quer_richtung(t)
        hl.append(bm_holz.verts.new(p - q * (B / 2 - 0.3) + Vector((0, 0, 0.04))))
        hr.append(bm_holz.verts.new(p + q * (B / 2 - 0.3) + Vector((0, 0, 0.04))))
    for k in range(n):
        bm_holz.faces.new((hl[k], hr[k], hr[k + 1], hl[k + 1]))
    # Glasgeländer beidseitig + LED-Handlauf
    for seite in (-1, 1):
        for k in range(n):
            t0, t1 = k / n, (k + 1) / n
            p0 = achse(t0) + quer_richtung(t0) * seite * (B / 2 - 0.1)
            p1 = achse(t1) + quer_richtung(t1) * seite * (B / 2 - 0.1)
            v = [bm_gel.verts.new(p0), bm_gel.verts.new(p1), bm_gel.verts.new(p1 + Vector((0, 0, 1.15))),
                 bm_gel.verts.new(p0 + Vector((0, 0, 1.15)))]
            bm_gel.faces.new(v)
            rohr(bm_led, p0 + Vector((0, 0, 1.18)), p1 + Vector((0, 0, 1.18)), 0.05, 0, 5)
    # Schrägbogen auf der Ostseite (geneigt nach außen), Hänger zur Deckkante
    bogen_pkte = []
    for k in range(25):
        t = 0.08 + 0.84 * k / 24
        p = achse(t) + quer_richtung(t) * (B / 2 + 1.2)
        h = 16.0 * math.sin(math.pi * (t - 0.08) / 0.84)
        p = p + quer_richtung(t) * (h * 0.30) + Vector((0, 0, h))
        bogen_pkte.append((t, p))
    for k in range(24):
        r = 0.75 if 3 < k < 21 else 0.95
        rohr(bm_bogen, bogen_pkte[k][1], bogen_pkte[k + 1][1], r, 0, 10)
    for k in range(2, 23, 2):
        t, p = bogen_pkte[k]
        d = achse(t) + quer_richtung(t) * (B / 2)
        rohr(bm_seil, d, p, 0.05, 0, 5)
    # Widerlager
    for t in (0.0, 1.0):
        p = achse(t)
        kasten(bm_bogen, (p.x, p.y + (2.0 if t == 0 else -2.0), -1.5), (B + 4, 4, 3.0), 0)
    objekt('fgb_deck', bm_deck, [M['stahl_weiss']], c, glatt=False)
    objekt('fgb_belag', bm_holz, [M['holz']], c)
    objekt('fgb_bogen', bm_bogen, [M['stahl_weiss']], c, glatt=True)
    objekt('fgb_gelaender', bm_gel, [M['glas_klar']], c)
    objekt('fgb_led', bm_led, [M['led']], c)
    objekt('fgb_haenger', bm_seil, [M['seil']], c)
    return c


def kreisverkehr(M):
    """Kreisverkehr Ø 48 m: Asphaltring (zwei Spuren) mit Rand- und Leitlinien, überfahrbarer Pflasterring,
    begrünte Mittelinsel mit Bäumen und einer Edelstahl-Skulptur (Schleife). Fahrbahnoberkante Z 0."""
    c = sammlung('zk_kreisverkehr')
    R, r_innen, r_insel = 24.0, 13.0, 11.0
    bm_asph, bm_mark, bm_pfl, bm_rasen, bm_bord, bm_gruen, bm_kunst, bm_stamm = (bmesh.new() for _ in range(8))

    def ring(bm, r0, r1, z0, z1, n=72, mi=0):
        a0 = [bm.verts.new((r0 * math.cos(math.tau * k / n), r0 * math.sin(math.tau * k / n), z1)) for k in range(n)]
        a1 = [bm.verts.new((r1 * math.cos(math.tau * k / n), r1 * math.sin(math.tau * k / n), z1)) for k in range(n)]
        for k in range(n):
            bm.faces.new((a0[k], a1[k], a1[(k + 1) % n], a0[(k + 1) % n])).material_index = mi
        if z0 != z1:
            b1 = [bm.verts.new((v.co.x, v.co.y, z0)) for v in a1]
            b0 = [bm.verts.new((v.co.x, v.co.y, z0)) for v in a0]
            for k in range(n):
                bm.faces.new((a1[k], b1[k], b1[(k + 1) % n], a1[(k + 1) % n])).material_index = mi
                bm.faces.new((b0[k], a0[k], a0[(k + 1) % n], b0[(k + 1) % n])).material_index = mi

    ring(bm_asph, r_innen, R, -0.2, 0.0)
    ring(bm_pfl, r_insel, r_innen, -0.2, 0.08)
    ring(bm_bord, r_insel - 0.3, r_insel, -0.2, 0.22)
    # Mittelinsel: Rasenscheibe
    n = 72
    mitte = bm_rasen.verts.new((0, 0, 0.2))
    rand = [bm_rasen.verts.new(((r_insel - 0.3) * math.cos(math.tau * k / n), (r_insel - 0.3) * math.sin(math.tau * k / n), 0.2)) for k in range(n)]
    for k in range(n):
        bm_rasen.faces.new((mitte, rand[k], rand[(k + 1) % n]))
    # Markierung: Randlinie außen, gestrichelte Leitlinie zwischen den Spuren
    ring(bm_mark, R - 0.45, R - 0.3, 0.0, 0.012, 96)
    for k in range(48):
        if k % 2:
            continue
        a0, a1 = math.tau * k / 48, math.tau * (k + 1) / 48
        v = [bm_mark.verts.new((rr * math.cos(a), rr * math.sin(a), 0.012)) for rr, a in
             (((r_innen + R) / 2 - 0.07, a0), ((r_innen + R) / 2 + 0.07, a0), ((r_innen + R) / 2 + 0.07, a1), ((r_innen + R) / 2 - 0.07, a1))]
        bm_mark.faces.new(v)
    # Bäume auf der Insel und Skulptur in der Mitte (geschwungenes Band, SCHÄFER-Schleife angedeutet)
    rng = random.Random(3)
    for k in range(6):
        a = math.tau * k / 6 + 0.3
        x, y = 7.2 * math.cos(a), 7.2 * math.sin(a)
        rohr(bm_stamm, (x, y, 0.2), (x, y, 2.6), 0.16, 0, 6)
        kugel(bm_gruen, Vector((x, y, 4.2)), rng.uniform(1.9, 2.4), 0, 2, 1.0)
    pts = []
    for k in range(41):
        t = k / 40 * math.tau
        pts.append(Vector((3.2 * math.sin(t), 1.6 * math.sin(2 * t), 4.0 + 3.6 * math.cos(t) * -1 + 0.2)))
    for k in range(40):
        rohr(bm_kunst, pts[k], pts[k + 1], 0.32, 0, 10)
    kasten(bm_kunst, (0, 0, 0.4), (2.4, 2.4, 0.4), 0)
    objekt('kreis_fahrbahn', bm_asph, [M['asphalt']], c)
    objekt('kreis_pflaster', bm_pfl, [M['pflaster']], c)
    objekt('kreis_bord', bm_bord, [M['beton']], c)
    objekt('kreis_rasen', bm_rasen, [M['rasen']], c)
    objekt('kreis_markierung', bm_mark, [M['markierung']], c)
    objekt('kreis_baumkronen', bm_gruen, [M['gruen']], c, glatt=True)
    objekt('kreis_staemme', bm_stamm, [M['holz']], c)
    objekt('kreis_skulptur', bm_kunst, [M['alu']], c, glatt=True)
    return c


def ueberfuehrung(M, name, B, spuren):
    """Autobahnüberführung: Deck 60 m (Y), Breite B, schlanker Hohlkasten (1,5 m) ohne Mittelpfeiler über die
    Autobahn, Widerlager mit Flügelwänden bis 7,4 m unter die Fahrbahn, Glasgeländer, LED-Band unter der Kante.
    Fahrbahnoberkante Z 0; welt.py legt die Rampen als Dämme an."""
    c = sammlung(name)
    L = 60.0
    bm_deck, bm_asph, bm_weg, bm_mark, bm_gel, bm_wand, bm_led, bm_hand = (bmesh.new() for _ in range(8))
    fb = B - 4.0                                    # Fahrbahn zwischen zwei 2-m-Kappen
    quer = [(-B / 2, 0.0), (-B / 2 - 0.3, -0.45), (-B / 2 + 2.0, -1.5), (B / 2 - 2.0, -1.5), (B / 2 + 0.3, -0.45), (B / 2, 0.0)]
    va = [bm_deck.verts.new((x, -L / 2, z)) for x, z in quer]
    vb = [bm_deck.verts.new((x, L / 2, z)) for x, z in quer]
    for i in range(len(quer) - 1):
        bm_deck.faces.new((va[i + 1], va[i], vb[i], vb[i + 1]))
    bm_deck.faces.new(list(reversed(va)))
    bm_deck.faces.new(vb)
    kasten(bm_asph, (0, 0, 0.02), (fb, L, 0.04), 0)
    for sx in (-1, 1):
        kasten(bm_weg, (sx * (B / 2 - 1.0), 0, 0.12), (2.0, L, 0.24), 0)
        kasten(bm_mark, (sx * (fb / 2 - 0.3), 0, 0.045), (0.15, L, 0.01), 0)
        kasten(bm_gel, (sx * (B / 2 - 0.08), 0, 0.85), (0.04, L, 1.2), 0)
        rohr(bm_hand, (sx * (B / 2 - 0.08), -L / 2, 1.48), (sx * (B / 2 - 0.08), L / 2, 1.48), 0.05, 0, 6)
        kasten(bm_led, (sx * (B / 2 + 0.2), 0, -0.4), (0.06, L, 0.08), 0)
    if spuren == 4:
        kasten(bm_weg, (0, 0, 0.15), (1.2, L, 0.3), 0)      # Mitteltrennung
        for sx in (-1, 1):
            for y in range(int(-L / 2) + 2, int(L / 2) - 2, 9):
                kasten(bm_mark, (sx * fb / 4, y + 1.5, 0.045), (0.15, 3.0, 0.01), 0)
    else:
        for y in range(int(-L / 2) + 2, int(L / 2) - 2, 9):
            kasten(bm_mark, (0, y + 1.5, 0.045), (0.15, 3.0, 0.01), 0)
    # Widerlager: Wand quer unter den Deckenden, Flügelwände schräg nach außen
    for sy in (-1, 1):
        kasten(bm_wand, (0, sy * (L / 2 - 1.5), -4.4), (B + 1.0, 3.0, 6.0), 0)
        for sx in (-1, 1):
            p0 = Vector((sx * (B / 2 + 0.2), sy * (L / 2 - 1.5), 0))
            kasten(bm_wand, (p0.x, p0.y + sy * 4.0, -3.4), (0.8, 8.0, 7.6), 0)
    objekt(name + '_deck', bm_deck, [M['beton']], c, fase=0.08)
    objekt(name + '_fahrbahn', bm_asph, [M['asphalt']], c)
    objekt(name + '_kappen', bm_weg, [M['beton']], c, fase=0.04)
    objekt(name + '_markierung', bm_mark, [M['markierung']], c)
    objekt(name + '_gelaender', bm_gel, [M['glas_klar']], c)
    objekt(name + '_handlauf', bm_hand, [M['alu']], c)
    objekt(name + '_widerlager', bm_wand, [M['beton']], c, fase=0.1)
    objekt(name + '_led', bm_led, [M['led']], c)
    return c


def ueberfuehrung_2(M):
    return ueberfuehrung(M, 'zk_ueberfuehrung_2', 14.0, 2)


def ueberfuehrung_4(M):
    return ueberfuehrung(M, 'zk_ueberfuehrung_4', 26.0, 4)


# ---------- 6. Straßenmöbel ----------
def leuchte(M):
    c = sammlung('zk_leuchte')
    bm_mast, bm_led = bmesh.new(), bmesh.new()
    rohr(bm_mast, (0, 0, 0), (0, 0, 8.0), 0.09, 0, 8)
    kasten(bm_mast, (0, 0, 0.3), (0.35, 0.35, 0.6), 0)
    rohr(bm_mast, (0, 0, 7.6), (0, -1.8, 8.3), 0.06, 0, 6)
    kasten(bm_mast, (0, -2.2, 8.32), (0.32, 1.1, 0.08), 0)
    kasten(bm_led, (0, -2.2, 8.27), (0.24, 0.95, 0.02), 0)
    objekt('leuchte_mast', bm_mast, [M['alu_dunkel']], c, glatt=True)
    objekt('leuchte_led', bm_led, [M['led']], c)
    return c


def ladesaeule(M):
    c = sammlung('zk_ladesaeule')
    bm, bm_led = bmesh.new(), bmesh.new()
    kasten(bm, (0, 0, 0.8), (0.5, 0.3, 1.6), 0)
    kasten(bm_led, (0, -0.152, 1.2), (0.3, 0.01, 0.06), 0)
    objekt('ladesaeule', bm, [M['stahl_weiss']], c, fase=0.04)
    objekt('ladesaeule_led', bm_led, [M['led_blau']], c)
    return c


# ---------- 7. Vorschau und Speichern ----------
def vorschau(sammlungen):
    os.makedirs(VORSCHAU, exist_ok=True)
    sc = bpy.context.scene
    hilfe = sammlung('_hilfe')
    try:
        sc.render.engine = 'CYCLES'
    except TypeError:
        pass
    sc.cycles.samples = 24 if VORSCHAU_KLEIN else 64
    sc.cycles.use_denoising = True
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        sc.cycles.device = 'GPU'
    except Exception:
        pass
    sc.render.resolution_x, sc.render.resolution_y = (800, 500) if VORSCHAU_KLEIN else (1600, 1000)
    sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('vorschau')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    hdri = os.path.join(ASSETS, 'polyhaven', 'kloofendal_48d_partly_cloudy_puresky')
    hdr = sorted(f for f in (os.listdir(hdri) if os.path.isdir(hdri) else []) if f.endswith(('.hdr', '.exr')))
    if hdr:
        env = w.node_tree.nodes.new('ShaderNodeTexEnvironment')
        env.image = bpy.data.images.load(os.path.join(hdri, hdr[-1]))
        w.node_tree.links.new(env.outputs['Color'], bg.inputs['Color'])
    else:
        bg.inputs['Color'].default_value = (0.6, 0.7, 0.85, 1)
    sonne = bpy.data.objects.new('sonne', bpy.data.lights.new('sonne', 'SUN'))
    sonne.data.energy = 3.4
    sonne.data.angle = math.radians(1.0)
    sonne.rotation_euler = (math.radians(58), 0, math.radians(225 - 180))
    hilfe.objects.link(sonne)
    boden = bpy.data.objects.new('boden', bpy.data.meshes.new('boden'))
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=600)
    bm.to_mesh(boden.data)
    bm.free()
    boden.data.materials.append(pbr.material('concrete_pavement', 'zk_vorschau_boden', ersatz='#c8c3b8'))
    hilfe.objects.link(boden)
    cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera'))
    hilfe.objects.link(cam)
    sc.camera = cam
    cam.data.lens = 40
    cam.data.clip_end = 5000
    for c in sammlungen:
        for andere in sammlungen:
            andere.hide_render = andere is not c
        mn = Vector((1e9, 1e9, 1e9))
        mx = -mn
        for o in c.all_objects:
            for v in o.bound_box:
                p = o.matrix_world @ Vector(v)
                mn = Vector(map(min, mn, p))
                mx = Vector(map(max, mx, p))
        mitte = (mn + mx) / 2
        r = (mx - mn).length / 2
        fov = 2 * math.atan(18.0 * sc.render.resolution_y / sc.render.resolution_x / cam.data.lens)
        d = Vector((0.55, -1.0, 0.42)).normalized() * (r / math.sin(fov / 2)) * 1.02
        cam.location = mitte + d
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(VORSCHAU, f'{c.name}.png')
        bpy.ops.render.render(write_still=True)
        print('  Vorschau', sc.render.filepath)
    for c in sammlungen:
        c.hide_render = False
    return hilfe


def pruefen(sammlungen):
    ok = True
    for c in sammlungen:
        mn = Vector((1e9, 1e9, 1e9))
        mx = -mn
        tris = 0
        dg = bpy.context.evaluated_depsgraph_get()
        for o in c.all_objects:
            if o.type != 'MESH':
                continue
            ev = o.evaluated_get(dg)
            me = ev.to_mesh()
            tris += sum(len(p.vertices) - 2 for p in me.polygons)
            ev.to_mesh_clear()
            for v in o.bound_box:
                p = o.matrix_world @ Vector(v)
                mn = Vector(map(min, mn, p))
                mx = Vector(map(max, mx, p))
        g = mx - mn
        brücke = any(k in c.name for k in ('bruecke', 'kreisverkehr', 'ueberfuehrung'))    # Fahrbahn-Bausteine reichen unter Z 0
        boden_ok = brücke or abs(mn.z) < 0.05
        if not boden_ok or tris > 300000:
            ok = False
        print(f'PRUEF {c.name}: {g.x:.1f} × {g.y:.1f} × {g.z:.1f} m, min z {mn.z:.2f}, {tris} Dreiecke'
              f'{"" if boden_ok else "  BODEN!"}{"  ZU VIELE DREIECKE" if tris > 300000 else ""}')
    for o in bpy.data.objects:
        if o.type in ('LIGHT', 'CAMERA') and not any(c.name == '_hilfe' for c in o.users_collection):
            ok = False
            print('PRUEF Lampe/Kamera außerhalb _hilfe:', o.name)
    print('PRUEF Ergebnis:', 'OK' if ok else 'FEHLER')
    return ok


BAUSTEINE = [turm_helix, turm_garten, turm_klinge, podium, schraegseilbruecke, fussgaengerbruecke, kreisverkehr,
             ueberfuehrung_2, ueberfuehrung_4, leuchte,
             ladesaeule]


def main():
    neu()
    M = materialien()
    sammlungen = []
    for f in BAUSTEINE:
        if NUR and f.__name__ not in NUR:
            continue
        sammlungen.append(f(M))
    pruefen(sammlungen)
    if os.environ.get('ZK_OHNE_VORSCHAU') != '1':
        vorschau([c for c in sammlungen if c.name not in ('zk_ladesaeule',)])
    try:
        bpy.ops.file.pack_all()
    except RuntimeError as e:
        print('Packen:', e)
    bpy.ops.wm.save_as_mainfile(filepath=ZIEL, compress=True)
    print('Gespeichert', ZIEL)


if __name__ == '__main__':   # als Modul (stadtkern.py) nur die Hilfen laden
    main()
