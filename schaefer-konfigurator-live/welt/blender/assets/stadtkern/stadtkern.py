"""
SCHÄFER Produktwelt – Baustein „stadtkern“: Gebäude der neuen Stadtmitte am Fluss (Ausbau 11/2026)

Inhalt
  1. Hilfen (aus zukunft.py), Umriss gegen den Uhrzeigersinn, Kanten mit Außennormale
  2. Materialien: Lochblech (Silber, Anthrazit), Putz und Fassaden in Grautönen, Sichtbeton, Kiesdach, Schiefer
  3. Stadthäuser mit Lochblechfassade: Glas-Erdgeschoss mit Läden, Geschossbänder, Lochblech-Schiebeläden,
     Staffelgeschoss, graues Kiesdach (sk_block_a … sk_block_e, sk_haus_a … sk_haus_e)
  4. SCHÄFER-Pavillon am Ufer mit geschwungenem Lochblechband, Kiesdach und Schriftzug (sk_pavillon),
     Ring-Skulptur (sk_ring) und Sitzstufen-Platz (sk_ringplatz)
  5. Sportplatz mit roter Laufbahn, Flutlicht und Tribüne (sk_sportplatz)
  6. Einfamilienhäuser grau mit dunklem Satteldach und Solardach (sk_efh_1 … sk_efh_4)
  7. Altstadthäuser, giebelständig, Putz in Grautönen, Schiefer (sk_altstadt_1 … sk_altstadt_6)
  7b. Weiße Brücken: Stabbogen (sk_bogenbruecke), Mittelbogen (sk_bruecke_mittelbogen), Pylon (sk_bruecke_pylon)
  7c. Glas-Bürohäuser mittelhoch (sk_buero_a … sk_buero_d), Autohaus mit weißem Flügeldach (sk_autohaus)
  8. Prüfen, Vorschau (nur _hilfe), Speichern
Vertrag (SPEC.md): je Baustein eine Sammlung, Boden Z = 0, Front −Y, Meter.

Aufruf:  Blender -b --factory-startup --python welt/blender/assets/stadtkern/stadtkern.py
         SK_NUR=sk_pavillon,sk_block_a  (nur diese bauen)   SK_OHNE_VORSCHAU=1
"""
import math
import os
import random
import sys

import bmesh
import bpy

HIER = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.dirname(HIER)
sys.path.insert(0, os.path.join(ASSETS, 'zukunft'))
sys.path.insert(0, os.path.join(ASSETS, 'polyhaven'))
import pbr  # noqa: E402
import zukunft as Z  # noqa: E402  Hilfen: prisma, rrect, kasten, rohr, kugel, objekt, sammlung, Materialien

ZIEL = os.environ.get('SK_ZIEL') or os.path.join(HIER, 'stadtkern.blend')
Z.VORSCHAU = os.environ.get('SK_VORSCHAU') or os.path.join(HIER, 'vorschau')
NUR = [n for n in os.environ.get('SK_NUR', '').split(',') if n]
LOGO = os.path.join(ASSETS, '..', '..', 'seite', 'bilder', 'schaefer-logo.png')
prisma, kasten, rohr, kugel, objekt, sammlung = Z.prisma, Z.kasten, Z.rohr, Z.kugel, Z.objekt, Z.sammlung


# ---------- 1. Hilfen ----------
def ccw(pts):
    a = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))
    return list(pts) if a > 0 else list(reversed(pts))


def kanten(pts):
    """(Anfang, Ende, Länge, Richtung, Außennormale) je Kante eines CCW-Umrisses."""
    out = []
    for i in range(len(pts)):
        (ax, ay), (bx, by) = pts[i], pts[(i + 1) % len(pts)]
        L = math.hypot(bx - ax, by - ay)
        if L < 0.5:
            continue
        ux, uy = (bx - ax) / L, (by - ay) / L
        out.append(((ax, ay), (bx, by), L, (ux, uy), (uy, -ux)))
    return out


def platte(bm, mitte, laenge, tiefe, z0, z1, richtung, mi):
    """Quader entlang einer Kante: mitte (x, y), Länge in Kantenrichtung, Tiefe quer."""
    ux, uy = richtung
    nx, ny = uy, -ux
    hl, ht = laenge / 2, tiefe / 2
    cx, cy = mitte
    pts = [(cx - ux * hl - nx * ht, cy - uy * hl - ny * ht), (cx + ux * hl - nx * ht, cy + uy * hl - ny * ht),
           (cx + ux * hl + nx * ht, cy + uy * hl + ny * ht), (cx - ux * hl + nx * ht, cy - uy * hl + ny * ht)]
    prisma(bm, ccw(pts), z0, z1, mi)


def flaeche(bm, pts, z, mi):
    vs = [bm.verts.new((x, y, z)) for x, y in ccw(pts)]
    bm.faces.new(vs).material_index = mi


# ---------- 2. Materialien ----------
def lochblech(name, farbe, metall=0.85, rau=0.32, teilung=0.22, loch=0.36):
    """Gelochtes Blech: Rundlochraster als Alpha-Maske (Durchblick aufs Glas), leicht gebürstet."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], sep.inputs['Vector'])
    add = nt.nodes.new('ShaderNodeMath')
    add.operation = 'ADD'
    nt.links.new(sep.outputs['X'], add.inputs[0])
    nt.links.new(sep.outputs['Y'], add.inputs[1])
    comb = nt.nodes.new('ShaderNodeCombineXYZ')
    nt.links.new(add.outputs[0], comb.inputs['X'])
    nt.links.new(sep.outputs['Z'], comb.inputs['Y'])
    sk = nt.nodes.new('ShaderNodeVectorMath')
    sk.operation = 'SCALE'
    sk.inputs['Scale'].default_value = 1.0 / teilung
    nt.links.new(comb.outputs['Vector'], sk.inputs[0])
    fr = nt.nodes.new('ShaderNodeVectorMath')
    fr.operation = 'FRACTION'
    nt.links.new(sk.outputs['Vector'], fr.inputs[0])
    sub = nt.nodes.new('ShaderNodeVectorMath')
    sub.operation = 'SUBTRACT'
    sub.inputs[1].default_value = (0.5, 0.5, 0.0)
    nt.links.new(fr.outputs['Vector'], sub.inputs[0])
    ln = nt.nodes.new('ShaderNodeVectorMath')
    ln.operation = 'LENGTH'
    nt.links.new(sub.outputs['Vector'], ln.inputs[0])
    gt = nt.nodes.new('ShaderNodeMath')
    gt.operation = 'GREATER_THAN'
    gt.inputs[1].default_value = loch
    nt.links.new(ln.outputs['Value'], gt.inputs[0])
    nt.links.new(gt.outputs[0], p.inputs['Alpha'])
    p.inputs['Base Color'].default_value = Z.hexf(farbe)
    p.inputs['Metallic'].default_value = metall
    p.inputs['Roughness'].default_value = rau
    m.diffuse_color = Z.hexf(farbe)
    try:
        m.blend_method = 'HASHED'
    except Exception:
        pass
    return m


def materialien():
    M = Z.materialien()
    M.update({
        'lb_silber': lochblech('sk_lochblech_silber', '#c9cdd0'),
        'lb_bronze': lochblech('sk_lochblech_bronze', '#9a7a52', 0.9, 0.36),
        'lb_anthrazit': lochblech('sk_lochblech_anthrazit', '#3b3f43', 0.7, 0.4),
        'putz_weiss': pbr.material('painted_plaster_wall', 'sk_putz_weiss', farbe='#f1eee8', farb_anteil=0.9, ersatz='#eeebe5'),
        'putz_sand': pbr.material('beige_wall_001', 'sk_putz_sand', farbe='#e4d8c4', farb_anteil=0.75, ersatz='#ddd2bf'),
        'putz_grau': pbr.material('grey_plaster', 'sk_putz_grau', farbe='#d5d4d0', farb_anteil=0.7, ersatz='#cfcdc8'),
        'anthrazit': Z.einfach('sk_anthrazit', '#2c3034', 0.45, 0.25),
        'fassade_grau': pbr.material('grey_plaster', 'sk_fassade_grau', farbe='#a9adb0', farb_anteil=0.85, ersatz='#a4a8ab'),
        'fassade_hell': pbr.material('grey_plaster', 'sk_fassade_hell', farbe='#cdd0d2', farb_anteil=0.85, ersatz='#c8cbcd'),
        'beton_sicht': pbr.material('concrete_panels', 'sk_sichtbeton', farbe='#9a9c9c', farb_anteil=0.6, ersatz='#959797'),
        'glas_buero': pbr.glas('sk_glas_buero', toenung='#47667a', innen_hell=0.34, licht_anteil=0.16, licht_staerke=0.26),
        'band_grau': Z.einfach('sk_band_grau', '#868b90', 0.4, 0.3),
        'dach_kies': pbr.material('gravel_ground_01', 'sk_dach_kies', farbe='#7c7f82', farb_anteil=0.8, ersatz='#76797c'),
        'schiefer': pbr.material('roof_slates_02', 'sk_schiefer', farbe='#4a4f55', farb_anteil=0.85, ersatz='#3d4146'),
        'ziegel_braun': pbr.material('clay_roof_tiles_02', 'sk_ziegel_braun', farbe='#8a5a44', farb_anteil=0.75, ersatz='#7a4a36'),
        'solar': Z.einfach('sk_solar', '#14233a', 0.12, 0.6),
        'tartan': Z.einfach('sk_tartan', '#b2472f', 0.85),
        'kunstrasen': Z.einfach('sk_kunstrasen', '#3f7f35', 0.8),
        'kunstrasen_hell': Z.einfach('sk_kunstrasen_hell', '#4b8f3e', 0.8),
        'linie': Z.einfach('sk_linie', '#f4f4f0', 0.6),
        'edelstahl': Z.einfach('sk_edelstahl', '#d4d7da', 0.12, 1.0),
        'fachwerk': Z.einfach('sk_fachwerk', '#3b2a20', 0.7),
        'rahmen': Z.einfach('sk_fensterrahmen', '#f4f2ee', 0.5),
        'tuer': Z.einfach('sk_tuer', '#4a3b30', 0.6),
        'logo': logo_material(),
        'laden_sanft': pbr.glas_warm_laden('sk_ladenglas', staerke=0.28),
        'putz': {k: pbr.material('painted_plaster_wall', f'sk_putz_{k}', farbe=v, farb_anteil=0.85, ersatz=v)
                 for k, v in {'grau': '#b4b7b9', 'hellgrau': '#d3d5d6', 'taube': '#c3c7cb', 'dunkel': '#8e9295',
                              'weiss': '#ecebe8'}.items()},
    })
    return M


def logo_material():
    m = bpy.data.materials.get('sk_logo')
    if m:
        return m
    m = bpy.data.materials.new('sk_logo')
    m.use_nodes = True
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (1, 1, 1, 1)
    p.inputs['Emission Color'].default_value = (1, 1, 1, 1)
    p.inputs['Emission Strength'].default_value = 1.6
    if os.path.exists(LOGO):
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(LOGO)
        tex.extension = 'CLIP'
        nt.links.new(tex.outputs['Alpha'], p.inputs['Alpha'])
        try:
            m.blend_method = 'HASHED'
        except Exception:
            pass
    return m


# ---------- 3. Stadthäuser mit Lochblechfassade ----------
def stadthaus(M, name, umriss, geschosse, wand, blech, anteil=0.4, staffel=True, eg_h=4.6, og_h=3.3, seed=1,
              balkone=False):
    """Glas-Erdgeschoss (Läden, warm beleuchtet) unter Vordach, darüber Fensterbänder zwischen Geschossplatten
    und Lisenen; ein Teil der Felder trägt Lochblech-Schiebeläden. Staffelgeschoss, Gründach, Technik."""
    c = sammlung(name)
    rnd = random.Random(seed)
    U = ccw(umriss)
    top = eg_h + og_h * (geschosse - 1)
    bm_glas, bm_laden, bm_wand, bm_blech, bm_gruen, bm_alu, bm_solar, bm_rahmen = (bmesh.new() for _ in range(8))
    prisma(bm_laden, Z.versatz_umriss(U, -1.2), 0, eg_h, 0)
    prisma(bm_glas, Z.versatz_umriss(U, -0.35), eg_h, top, 0, deckel=False, boden=False)
    # Vordach über dem Erdgeschoss, Geschossplatten, Attika
    prisma(bm_wand, Z.versatz_umriss(U, 1.4), eg_h - 0.05, eg_h + 0.45, 0)
    for k in range(1, geschosse):
        z = eg_h + og_h * k
        prisma(bm_wand, Z.versatz_umriss(U, 0.12), z - 0.42, z, 0)
    prisma(bm_wand, Z.versatz_umriss(U, 0.12), top, top + 1.0, 0, deckel=False)
    prisma(bm_wand, Z.versatz_umriss(U, -0.25), top + 0.6, top + 0.62, 0)     # Dachfläche (unter dem Gründach)
    for (a, b, L, (ux, uy), (nx, ny)) in kanten(U):
        n = max(1, round(L / 3.6))
        feld = L / n
        for i in range(n + 1):     # Lisenen
            px, py = a[0] + ux * feld * i + nx * 0.2, a[1] + uy * feld * i + ny * 0.2
            platte(bm_wand, (px, py), 0.55, 0.55, eg_h, top, (ux, uy), 0)
        for i in range(n):
            mx, my = a[0] + ux * feld * (i + 0.5), a[1] + uy * feld * (i + 0.5)
            for k in range(geschosse - 1):
                z0 = eg_h + og_h * k
                if rnd.random() < anteil:   # Schiebeladen vor dem Fenster, leicht versetzt
                    sh = rnd.uniform(-0.25, 0.25) * feld
                    platte(bm_blech, (mx + ux * sh + nx * 0.62, my + uy * sh + ny * 0.62), feld * 0.62, 0.05,
                           z0 + 0.05, z0 + og_h - 0.45, (ux, uy), 0)
                elif balkone and k % 1 == 0 and i % 2 == 0:
                    platte(bm_wand, (mx + nx * 1.0, my + ny * 1.0), feld * 0.9, 1.9, z0 - 0.1, z0 + 0.12, (ux, uy), 0)
                    platte(bm_blech, (mx + nx * 1.92, my + ny * 1.92), feld * 0.9, 0.04, z0 + 0.12, z0 + 1.15, (ux, uy), 0)
                # Fensterpfosten (feine Teilung)
                platte(bm_rahmen, (mx + nx * 0.36, my + ny * 0.36), 0.12, 0.1, z0, z0 + og_h - 0.42, (ux, uy), 0)
    # Staffelgeschoss mit Dachterrasse, Gründach auf der übrigen Fläche
    gruen_umriss = Z.versatz_umriss(U, -0.9)
    prisma(bm_gruen, gruen_umriss, top + 0.62, top + 0.82, 0)
    if staffel:
        sx = [p[0] for p in U]
        sy = [p[1] for p in U]
        cx, cy = (min(sx) + max(sx)) / 2, (min(sy) + max(sy)) / 2
        w, d = (max(sx) - min(sx)) * 0.42, (max(sy) - min(sy)) * 0.36
        st = Z.rrect(w, d, 1.0)
        st = [(x + cx + rnd.uniform(-2, 2), y + cy + d * 0.15) for x, y in st]
        prisma(bm_glas, st, top + 0.8, top + 0.8 + og_h, 0, deckel=False)
        prisma(bm_wand, Z.versatz_umriss(st, 0.9), top + 0.8 + og_h, top + 1.3 + og_h, 0)
        for k in range(max(2, int(w / 3.2))):   # Solarmodule auf dem Staffeldach
            x = cx - w / 2 + 1.6 + k * 3.2
            if x < cx + w / 2 - 1.5:
                kasten(bm_solar, (x, cy + d * 0.15, top + 1.6 + og_h), (2.6, d * 0.7, 0.12), 0)
    mx_u = (min(p[0] for p in U) + max(p[0] for p in U)) / 2
    my_u = (min(p[1] for p in U) + max(p[1] for p in U)) / 2
    for k in range(2):   # Lüftungsgeräte
        kasten(bm_alu, (mx_u + (k - 0.5) * 6, my_u - 3, top + 1.5), (2.4, 1.6, 1.4), 0)
    objekt(f'{name}_laden', bm_laden, [M['laden_sanft']], c)
    objekt(f'{name}_glas', bm_glas, [M['glas']], c)
    objekt(f'{name}_wand', bm_wand, [wand], c, fase=0.03)
    objekt(f'{name}_blech', bm_blech, [blech], c)
    objekt(f'{name}_dach', bm_gruen, [M['dach_kies']], c)
    objekt(f'{name}_technik', bm_alu, [M['alu']], c)
    objekt(f'{name}_solar', bm_solar, [M['solar']], c)
    objekt(f'{name}_pfosten', bm_rahmen, [M['alu_dunkel']], c)
    return c   # graues Kiesdach, keine Dachbepflanzung (Gestaltung grau/anthrazit, 11/2026)
    bm_b = bmesh.new()
    for k in range(int(len(U) * 1.5)):
        p = gruen_umriss[k % len(gruen_umriss)]
        q = gruen_umriss[(k + 1) % len(gruen_umriss)]
        t = rnd.random()
        x, y = p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t
        cx = sum(a for a, _ in U) / len(U)
        cy = sum(b for _, b in U) / len(U)
        x, y = x + (cx - x) * 0.12, y + (cy - y) * 0.12
        kugel(bm_b, (x, y, top + 1.3), rnd.uniform(0.7, 1.3), 0, 1, 0.7)
    objekt(f'{name}_straeucher', bm_b, [M['gruen']], c, glatt=True)
    return c


def block_a(M):
    return stadthaus(M, 'sk_block_a', Z.rrect(46, 24, 2.0), 5, M['fassade_hell'], M['lb_anthrazit'], 0.25, seed=3)


def block_b(M):
    L = [(-21, -21), (21, -21), (21, -5), (-5, -5), (-5, 21), (-21, 21)]
    return stadthaus(M, 'sk_block_b', L, 6, M['anthrazit'], M['lb_silber'], 0.25, seed=7)


def block_c(M):
    return stadthaus(M, 'sk_block_c', Z.rrect(30, 22, 5.0), 4, M['fassade_grau'], M['lb_anthrazit'], 0.3, seed=11)


def block_d(M):
    return stadthaus(M, 'sk_block_d', Z.rrect(62, 17, 1.5), 5, M['fassade_hell'], M['lb_anthrazit'], 0.18, seed=13,
                     balkone=True)


def haus_a(M):
    return stadthaus(M, 'sk_haus_a', Z.rrect(22, 14, 0.6), 4, M['anthrazit'], M['lb_silber'], 0.25, staffel=False, seed=21)


def haus_b(M):
    return stadthaus(M, 'sk_haus_b', Z.rrect(18, 14, 0.6), 5, M['fassade_grau'], M['lb_anthrazit'], 0.25, staffel=False, seed=23)


def haus_c(M):
    return stadthaus(M, 'sk_haus_c', Z.rrect(26, 15, 0.6), 4, M['beton_sicht'], M['lb_anthrazit'], 0.2, seed=25)


def haus_d(M):
    return stadthaus(M, 'sk_haus_d', Z.rrect(20, 13, 0.6), 3, M['fassade_hell'], M['lb_anthrazit'], 0.2, staffel=False,
                     seed=27, balkone=True)


def haus_e(M):
    return stadthaus(M, 'sk_haus_e', Z.rrect(24, 14, 0.6), 6, M['anthrazit'], M['lb_silber'], 0.25, seed=29)


def block_e(M):
    U = [(-24, -14), (24, -14), (24, 14), (8, 14), (8, 2), (-8, 2), (-8, 14), (-24, 14)]   # U-Form, Hof nach Norden
    return stadthaus(M, 'sk_block_e', U, 5, M['anthrazit'], M['lb_silber'], 0.25, seed=17)


# ---------- 4. SCHÄFER-Pavillon, Ring-Skulptur, Platz ----------
def pavillon(M):
    """Flaggschiff am Ufer: 74 × 34 m, rundum warmes Ladenglas, weißes Dach mit weitem Überstand, darüber ein
    Lochblechband, das nach Osten aufschwingt, Gründach mit Sträuchern, SCHÄFER-Schriftzug zum Fluss."""
    c = sammlung('sk_pavillon')
    W, D, R = 74.0, 34.0, 16.0
    U = Z.rrect(W, D, R, 8)
    bm_glas, bm_dach, bm_stuetze, bm_gruen, bm_blech, bm_logo, bm_innen = (bmesh.new() for _ in range(7))
    prisma(bm_glas, Z.versatz_umriss(U, -1.8), 0, 7.6, 0)
    prisma(bm_innen, Z.versatz_umriss(U, -9.0), 3.6, 3.9, 0)                        # Galerie (innen sichtbar)
    prisma(bm_dach, Z.versatz_umriss(U, 2.6), 7.6, 8.3, 0)
    for (a, b, L, (ux, uy), (nx, ny)) in kanten(Z.versatz_umriss(U, -0.6)):
        n = max(1, int(L / 7.5))
        for i in range(n):
            x, y = a[0] + ux * L * (i + 0.5) / n, a[1] + uy * L * (i + 0.5) / n
            rohr(bm_stuetze, (x, y, 0), (x, y, 7.6), 0.22, 0, 10)
    # Lochblechband: Unterkante 8,3 m, Oberkante 10,6 m im Westen bis 14,5 m im Osten
    aussen = Z.versatz_umriss(U, 2.65)
    n = len(aussen)
    unten = [bm_blech.verts.new((x, y, 8.3)) for x, y in aussen]
    oben = [bm_blech.verts.new((x, y, 10.6 + 3.9 * Z_smooth(-W / 2, W / 2 + 4, x))) for x, y in aussen]
    for i in range(n):
        bm_blech.faces.new((unten[i], unten[(i + 1) % n], oben[(i + 1) % n], oben[i]))
    prisma(bm_gruen, Z.versatz_umriss(U, 2.2), 8.3, 8.6, 0)
    rnd = random.Random(5)
    for k in range(0):   # keine Dachbepflanzung mehr
        a = rnd.uniform(0, math.tau)
        rr = rnd.uniform(0.2, 0.85)
        x, y = math.cos(a) * (W / 2 - 4) * rr, math.sin(a) * (D / 2 - 3) * rr
        kugel(bm_gruen, (x, y, 8.9), rnd.uniform(0.8, 1.6), 0, 1, 0.65)
    # Schriftzug auf dem Band zum Fluss (−Y) und nach Osten
    lw, lh = 22.0, 22.0 * 195 / 983
    y0 = -(D / 2 + 2.65) - 0.08
    vs = [bm_logo.verts.new(v) for v in ((-lw / 2 + 10, y0, 8.9), (lw / 2 + 10, y0, 8.9), (lw / 2 + 10, y0, 8.9 + lh),
                                         (-lw / 2 + 10, y0, 8.9 + lh))]
    f = bm_logo.faces.new(vs)
    uv = bm_logo.loops.layers.uv.new()
    for loop, (u, v) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = (u, v)
    objekt('sk_pavillon_glas', bm_glas, [M['laden']], c)
    objekt('sk_pavillon_galerie', bm_innen, [M['holz']], c)
    objekt('sk_pavillon_dach', bm_dach, [M['stahl_weiss']], c, fase=0.08)
    objekt('sk_pavillon_stuetzen', bm_stuetze, [M['stahl_weiss']], c, glatt=True)
    objekt('sk_pavillon_band', bm_blech, [M['lb_anthrazit']], c)
    objekt('sk_pavillon_kiesdach', bm_gruen, [M['dach_kies']], c, glatt=True)
    objekt('sk_pavillon_schriftzug', bm_logo, [M['logo']], c)
    return c


def Z_smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def ring(M):
    """Edelstahl-Ring Ø 10 m (stehend), Sockel mit Lichtfuge."""
    c = sammlung('sk_ring')
    bm_r, bm_s, bm_l = bmesh.new(), bmesh.new(), bmesh.new()
    R, r, n, m = 5.0, 0.42, 72, 14
    ringe = []
    for i in range(n):
        a = math.tau * i / n
        cx, cz = R * math.cos(a), R * math.sin(a) + R + 0.9
        ringe.append([bm_r.verts.new((cx + r * math.cos(b) * math.cos(a), r * math.sin(b),
                                      cz + r * math.cos(b) * math.sin(a))) for b in (math.tau * j / m for j in range(m))])
    for i in range(n):
        for j in range(m):
            bm_r.faces.new((ringe[i][j], ringe[(i + 1) % n][j], ringe[(i + 1) % n][(j + 1) % m], ringe[i][(j + 1) % m]))
    prisma(bm_s, Z.ellipse(2.2, 1.4, 32), 0, 0.7, 0)
    prisma(bm_l, Z.ellipse(2.3, 1.5, 32), 0.05, 0.12, 0)
    objekt('sk_ring_ring', bm_r, [M['edelstahl']], c, glatt=True)
    objekt('sk_ring_sockel', bm_s, [M['beton']], c, fase=0.05)
    objekt('sk_ring_licht', bm_l, [M['led']], c)
    return c


def ringplatz(M):
    """Runder Platz Ø 44 m mit Ringen im Pflaster und Sitzstufen im Halbkreis (Rücken nach Norden)."""
    c = sammlung('sk_ringplatz')
    bm_p, bm_s, bm_i, bm_g = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    prisma(bm_p, Z.ellipse(22, 22, 96), -0.2, 0.06, 0)
    for r0 in (6.0, 11.0, 16.0):
        Z_ring(bm_i, r0, r0 + 0.35, 0.07)
    for k in range(4):   # Sitzstufen von Westen über Norden nach Osten
        r0, r1 = 17.0 + k * 1.1, 18.1 + k * 1.1
        Z_bogen(bm_s, r0, r1, 0.06, 0.06 + 0.45 * (k + 1), math.radians(10), math.radians(170))
    for k in range(6):
        a = math.radians(25 + k * 26)
        kugel(bm_g, (math.cos(a) * 25.5, math.sin(a) * 25.5, 0.9), 1.4, 0, 1, 0.7)
    objekt('sk_ringplatz_pflaster', bm_p, [M['pflaster']], c)
    objekt('sk_ringplatz_ringe', bm_i, [M['alu_dunkel']], c)
    objekt('sk_ringplatz_stufen', bm_s, [M['beton']], c, fase=0.04)
    objekt('sk_ringplatz_beete', bm_g, [M['gruen']], c, glatt=True)
    return c


def Z_ring(bm, r0, r1, z, n=96):
    a0 = [bm.verts.new((r0 * math.cos(math.tau * k / n), r0 * math.sin(math.tau * k / n), z)) for k in range(n)]
    a1 = [bm.verts.new((r1 * math.cos(math.tau * k / n), r1 * math.sin(math.tau * k / n), z)) for k in range(n)]
    for k in range(n):
        bm.faces.new((a0[k], a1[k], a1[(k + 1) % n], a0[(k + 1) % n]))


def Z_bogen(bm, r0, r1, z0, z1, w0, w1, n=48):
    pts = [(r1 * math.cos(w0 + (w1 - w0) * k / n), r1 * math.sin(w0 + (w1 - w0) * k / n)) for k in range(n + 1)] + \
          [(r0 * math.cos(w1 - (w1 - w0) * k / n), r0 * math.sin(w1 - (w1 - w0) * k / n)) for k in range(n + 1)]
    prisma(bm, ccw(pts), z0, z1, 0)


# ---------- 5. Sportplatz ----------
def sportplatz(M):
    """Rasenplatz 105 × 68 m in roter 400-m-Laufbahn (6 Bahnen), Flutlicht, überdachte Tribüne im Norden."""
    c = sammlung('sk_sportplatz')
    gerade, ri, bahnen, bw = 84.4, 36.5, 6, 1.22
    ra = ri + bahnen * bw

    def stadion(r, n=40):
        pts = []
        for k in range(n + 1):
            a = -math.pi / 2 + math.pi * k / n
            pts.append((gerade / 2 + r * math.cos(a), r * math.sin(a)))
        for k in range(n + 1):
            a = math.pi / 2 + math.pi * k / n
            pts.append((-gerade / 2 + r * math.cos(a), r * math.sin(a)))
        return pts

    bm_rasen, bm_hell, bm_bahn, bm_lin, bm_mast, bm_trib, bm_dach, bm_hecke, bm_licht = (bmesh.new() for _ in range(9))
    prisma(bm_rasen, Z.rrect(gerade + 2 * ra + 14, 2 * ra + 26, 3), -0.3, 0.02, 0)
    # Bahn als Ring zwischen zwei Stadionformen
    aus, inn = stadion(ra), stadion(ri)
    va = [bm_bahn.verts.new((x, y, 0.06)) for x, y in aus]
    vi = [bm_bahn.verts.new((x, y, 0.06)) for x, y in inn]
    for k in range(len(va)):
        bm_bahn.faces.new((vi[k], va[k], va[(k + 1) % len(va)], vi[(k + 1) % len(vi)]))
    for b in range(bahnen + 1):   # Bahnlinien
        r = ri + b * bw
        p0, p1 = stadion(r - 0.06), stadion(r + 0.06)
        v0 = [bm_lin.verts.new((x, y, 0.075)) for x, y in p0]
        v1 = [bm_lin.verts.new((x, y, 0.075)) for x, y in p1]
        for k in range(len(v0)):
            bm_lin.faces.new((v0[k], v1[k], v1[(k + 1) % len(v1)], v0[(k + 1) % len(v0)]))
    # Spielfeld mit Mähstreifen
    for k in range(10):
        x0 = -52.5 + k * 10.5
        (bm_hell if k % 2 else bm_rasen).faces.new([(bm_hell if k % 2 else bm_rasen).verts.new(v) for v in
                                                     ((x0, -34, 0.05), (x0 + 10.5, -34, 0.05), (x0 + 10.5, 34, 0.05), (x0, 34, 0.05))])

    def strich(x0, y0, x1, y1, w=0.14):
        L = math.hypot(x1 - x0, y1 - y0)
        platte(bm_lin, ((x0 + x1) / 2, (y0 + y1) / 2), L + w, w, 0.06, 0.08, ((x1 - x0) / L, (y1 - y0) / L), 0)

    for (a, b, cc, d) in ((-52.5, -34, 52.5, -34), (52.5, -34, 52.5, 34), (52.5, 34, -52.5, 34), (-52.5, 34, -52.5, -34),
                          (0, -34, 0, 34)):
        strich(a, b, cc, d)
    for s in (-1, 1):
        x = s * 52.5
        strich(x, -20.15, x - s * 16.5, -20.15)
        strich(x - s * 16.5, -20.15, x - s * 16.5, 20.15)
        strich(x - s * 16.5, 20.15, x, 20.15)
        strich(x, -9.16, x - s * 5.5, -9.16)
        strich(x - s * 5.5, -9.16, x - s * 5.5, 9.16)
        strich(x - s * 5.5, 9.16, x, 9.16)
        rohr(bm_mast, (x + s * 0.1, -3.66, 0), (x + s * 0.1, -3.66, 2.44), 0.07, 0, 6)
        rohr(bm_mast, (x + s * 0.1, 3.66, 0), (x + s * 0.1, 3.66, 2.44), 0.07, 0, 6)
        rohr(bm_mast, (x + s * 0.1, -3.66, 2.44), (x + s * 0.1, 3.66, 2.44), 0.07, 0, 6)
    pts = [(9.15 * math.cos(math.tau * k / 48), 9.15 * math.sin(math.tau * k / 48)) for k in range(49)]
    for k in range(48):
        strich(*pts[k], *pts[k + 1], 0.13)
    # Flutlicht
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (gerade / 2 + 10), sy * (ra + 6)
            rohr(bm_mast, (x, y, 0), (x, y, 24), 0.35, 0, 10)
            kasten(bm_mast, (x, y - sy * 0.6, 24.6), (4.2, 0.6, 2.2), 0)
            kasten(bm_licht, (x, y - sy * 0.92, 24.6), (3.8, 0.05, 1.9), 0)
    # Tribüne im Norden (Sitzstufen unter Dach)
    for k in range(6):
        kasten(bm_trib, (0, ra + 5 + k * 0.85, 0.3 + k * 0.45), (60, 0.85, 0.6 + k * 0.9), 0)
    kasten(bm_dach, (0, ra + 7.2, 7.4), (64, 9, 0.35), 0)
    for k in range(5):
        rohr(bm_mast, (-28 + k * 14, ra + 10.8, 0), (-28 + k * 14, ra + 10.8, 7.4), 0.2, 0, 8)
    # Hecke rundum
    for (a, b, L, u, nrm) in kanten(Z.rrect(gerade + 2 * ra + 12, 2 * ra + 24, 3)):
        platte(bm_hecke, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), L, 0.9, 0, 1.3, u, 0)
    objekt('sk_sportplatz_rasen', bm_rasen, [M['kunstrasen']], c)
    objekt('sk_sportplatz_rasen_hell', bm_hell, [M['kunstrasen_hell']], c)
    objekt('sk_sportplatz_bahn', bm_bahn, [M['tartan']], c)
    objekt('sk_sportplatz_linien', bm_lin, [M['linie']], c)
    objekt('sk_sportplatz_masten', bm_mast, [M['alu']], c, glatt=False)
    objekt('sk_sportplatz_licht', bm_licht, [M['led']], c)
    objekt('sk_sportplatz_tribuene', bm_trib, [M['beton']], c)
    objekt('sk_sportplatz_dach', bm_dach, [M['stahl_weiss']], c)
    objekt('sk_sportplatz_hecke', bm_hecke, [M['gruen']], c)
    return c


# ---------- 6. Einfamilienhäuser ----------
def satteldach(bm, x0, x1, y0, y1, z, neigung, ueber=0.5, first='x', mi=0):
    """Satteldach über dem Rechteck; First entlang x (Traufen ±Y) oder y. Dicke 0,25 m."""
    if first == 'x':
        hy = (y1 - y0) / 2
        hr = hy * math.tan(math.radians(neigung))
        ym = (y0 + y1) / 2
        X0, X1 = x0 - ueber, x1 + ueber
        Y0, Y1 = y0 - ueber, y1 + ueber
        zt = z - ueber * math.tan(math.radians(neigung))
        for (ya, yb) in ((Y0, ym), (Y1, ym)):
            v = [bm.verts.new(p) for p in ((X0, ya, zt), (X1, ya, zt), (X1, yb, z + hr), (X0, yb, z + hr))]
            v2 = [bm.verts.new((p.co.x, p.co.y, p.co.z + 0.25)) for p in v]
            f = bm.faces.new(v2 if ya > ym else list(reversed(v2)))
            f.material_index = mi
            bm.faces.new(list(reversed(v)) if ya > ym else v).material_index = mi
            for i in range(4):
                bm.faces.new((v[i], v[(i + 1) % 4], v2[(i + 1) % 4], v2[i])).material_index = mi
        return hr
    # First entlang y: dasselbe gedreht
    hx = (x1 - x0) / 2
    hr = hx * math.tan(math.radians(neigung))
    xm = (x0 + x1) / 2
    X0, X1 = x0 - ueber, x1 + ueber
    Y0, Y1 = y0 - ueber, y1 + ueber
    zt = z - ueber * math.tan(math.radians(neigung))
    for xa in (X0, X1):
        v = [bm.verts.new(p) for p in ((xa, Y0, zt), (xa, Y1, zt), (xm, Y1, z + hr), (xm, Y0, z + hr))]
        v2 = [bm.verts.new((p.co.x, p.co.y, p.co.z + 0.25)) for p in v]
        bm.faces.new(v2 if xa < xm else list(reversed(v2))).material_index = mi
        bm.faces.new(list(reversed(v)) if xa < xm else v).material_index = mi
        for i in range(4):
            bm.faces.new((v[i], v[(i + 1) % 4], v2[(i + 1) % 4], v2[i])).material_index = mi
    return hr


def giebelwand(bm, x0, x1, y0, y1, z, hr, first, mi=0):
    """Hauskörper bis zur Traufe z plus dreieckige Giebel bis zum First."""
    prisma(bm, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], 0, z, mi)
    if first == 'x':
        ym = (y0 + y1) / 2
        for x in (x0, x1):
            v = [bm.verts.new(p) for p in ((x, y0, z), (x, y1, z), (x, ym, z + hr))]
            bm.faces.new(v if x > x0 else list(reversed(v))).material_index = mi
    else:
        xm = (x0 + x1) / 2
        for y in (y0, y1):
            v = [bm.verts.new(p) for p in ((x0, y, z), (x1, y, z), (xm, y, z + hr))]
            bm.faces.new(list(reversed(v)) if y > y0 else v).material_index = mi


def fenster(bm_g, bm_r, x, y, z, b, h, normale):
    """Fenster als dunkle Glasscheibe knapp vor der Wand mit hellem Rahmen."""
    nx, ny = normale
    ux, uy = -ny, nx
    platte(bm_r, (x + nx * 0.04, y + ny * 0.04), b + 0.24, 0.08, z - 0.12, z + h + 0.12, (ux, uy), 0)
    platte(bm_g, (x + nx * 0.09, y + ny * 0.09), b, 0.04, z, z + h, (ux, uy), 0)


def efh(M, name, w, d, wand, first='x', neigung=38, garage=False, holz=False, seed=1):
    c = sammlung(name)
    rnd = random.Random(seed)
    bm_w, bm_d, bm_g, bm_r, bm_s, bm_t, bm_h = (bmesh.new() for _ in range(7))
    x0, x1, y0, y1 = -w / 2, w / 2, -d / 2, d / 2
    traufe = 5.9
    hr = (d if first == 'x' else w) / 2 * math.tan(math.radians(neigung))
    giebelwand(bm_w, x0, x1, y0, y1, traufe, hr, first)
    satteldach(bm_d, x0, x1, y0, y1, traufe, neigung, 0.55, first)
    # Fenster: zwei Geschosse auf Vorder- und Rückseite, Giebelseiten je eins
    for (yy, nrm) in ((y0, (0, -1)), (y1, (0, 1))):
        for k in range(3):
            x = x0 + w * (k + 0.5) / 3
            if not (yy == y0 and k == 1):
                fenster(bm_g, bm_r, x, yy, 0.9, 1.5, 1.4, nrm)
            fenster(bm_g, bm_r, x, yy, 3.8, 1.3, 1.3, nrm)
    for (xx, nrm) in ((x0, (-1, 0)), (x1, (1, 0))):
        fenster(bm_g, bm_r, xx, 0, 3.8, 1.2, 1.3, nrm)
        fenster(bm_g, bm_r, xx, -d * 0.2, 0.9, 1.6, 1.4, nrm)
    platte(bm_t, (0, y0 - 0.05), 1.1, 0.1, 0, 2.2, (1, 0), 0)     # Haustür
    platte(bm_w, (0, y0 - 0.9), 2.2, 1.8, 2.5, 2.7, (1, 0), 0)    # Vordach
    if holz:   # Holzverschalung im Obergeschoss
        prisma(bm_h, [(x0 - 0.06, y0 - 0.06), (x1 + 0.06, y0 - 0.06), (x1 + 0.06, y1 + 0.06), (x0 - 0.06, y1 + 0.06)],
               3.2, traufe, 0, deckel=False, boden=False)
    # Solarmodule auf der Südseite (−Y) bzw. Westseite
    if first == 'x':
        tn = math.tan(math.radians(neigung))
        for i in range(int((w - 1.5) / 1.75)):
            xa = x0 + 0.9 + i * 1.75
            for j in range(2):
                ya = y0 + 0.6 + j * 1.15
                za = traufe + (ya - y0) * tn + 0.32
                v = [bm_s.verts.new(p) for p in ((xa, ya, za), (xa + 1.65, ya, za), (xa + 1.65, ya + 1.05, za + 1.05 * tn),
                                                (xa, ya + 1.05, za + 1.05 * tn))]
                bm_s.faces.new(v)
    kasten(bm_w, (x1 - 1.6, 0.8, traufe + hr * 0.75), (0.7, 0.7, 2.6), 0)       # Schornstein
    if garage:
        kasten(bm_w, (x1 + 3.4, -d / 2 + 3.2, 1.5), (6.0, 6.4, 3.0), 0)
        kasten(bm_d, (x1 + 3.4, -d / 2 + 3.2, 3.1), (6.4, 6.8, 0.25), 0)
        platte(bm_t, (x1 + 3.4, -d / 2 - 0.02), 2.8, 0.06, 0, 2.3, (1, 0), 0)
    # Terrasse und Gartenhecke
    kasten(bm_r, (0, y1 + 2.0, 0.08), (w * 0.7, 3.6, 0.16), 0)
    objekt(f'{name}_wand', bm_w, [wand], c, fase=0.02)
    objekt(f'{name}_dach', bm_d, [M['schiefer']], c)
    objekt(f'{name}_glas', bm_g, [M['glas']], c)
    objekt(f'{name}_rahmen', bm_r, [M['rahmen']], c)
    objekt(f'{name}_solar', bm_s, [M['solar']], c)
    objekt(f'{name}_tuer', bm_t, [M['anthrazit']], c)
    objekt(f'{name}_holz', bm_h, [M['holz']], c)
    return c


def efh_1(M):
    return efh(M, 'sk_efh_1', 10.5, 9.0, M['fassade_hell'], seed=1)


def efh_2(M):
    return efh(M, 'sk_efh_2', 11.0, 8.6, M['putz_grau'], garage=True, seed=2)


def efh_3(M):
    return efh(M, 'sk_efh_3', 9.0, 10.5, M['putz_weiss'], first='y', neigung=42, holz=True, seed=3)


def efh_4(M):
    return efh(M, 'sk_efh_4', 12.5, 9.2, M['anthrazit'], neigung=35, garage=True, holz=True, seed=4)


# ---------- 7. Altstadthäuser ----------
def altstadthaus(M, name, w, geschosse, farbe, dach, laden=False, fachwerk=False, seed=1):
    """Giebelständiges Stadthaus (Giebel zur Straße −Y), 12 m tief, steiles Dach, Fensterraster."""
    c = sammlung(name)
    d = 12.0
    bm_w, bm_d, bm_g, bm_r, bm_f, bm_l = (bmesh.new() for _ in range(6))
    x0, x1, y0, y1 = -w / 2, w / 2, -d / 2, d / 2
    eg, og = 3.6, 3.0
    traufe = eg + og * (geschosse - 1)
    hr = giebel_h = w / 2 * math.tan(math.radians(52))
    giebelwand(bm_w, x0, x1, y0, y1, traufe, giebel_h, 'y')
    satteldach(bm_d, x0, x1, y0, y1, traufe, 52, 0.35, 'y')
    n = 3 if w < 8.5 else 4
    for (yy, nrm) in ((y0, (0, -1)), (y1, (0, 1))):
        for g in range(geschosse + 1):
            z = 0.9 if g == 0 else eg + og * (g - 1) + 0.8
            if g == geschosse:   # Giebelfenster
                z = traufe + 0.6
                fenster(bm_g, bm_r, 0, yy, z, 1.0, 1.2, nrm)
                continue
            if g == 0 and laden and yy == y0:
                platte(bm_l, (0, yy - 0.08), w - 1.6, 0.06, 0.3, 3.0, (1, 0), 0)
                continue
            for k in range(n):
                fenster(bm_g, bm_r, x0 + w * (k + 0.5) / n, yy, z, 0.95, 1.55 if g else 1.4, nrm)
    if fachwerk:
        for g in range(1, geschosse):
            z = eg + og * (g - 1)
            platte(bm_f, (0, y0 - 0.05), w, 0.06, z - 0.1, z + 0.12, (1, 0), 0)
            for k in range(n + 1):
                platte(bm_f, (x0 + w * k / n, y0 - 0.05), 0.2, 0.06, z, z + og, (1, 0), 0)
    objekt(f'{name}_wand', bm_w, [farbe], c, fase=0.02)
    objekt(f'{name}_dach', bm_d, [dach], c)
    objekt(f'{name}_glas', bm_g, [M['glas']], c)
    objekt(f'{name}_rahmen', bm_r, [M['rahmen']], c)
    objekt(f'{name}_fachwerk', bm_f, [M['fachwerk']], c)
    objekt(f'{name}_laden', bm_l, [M['laden']], c)
    return c


def altstadt_1(M):
    return altstadthaus(M, 'sk_altstadt_1', 8.0, 4, M['putz']['weiss'], M['schiefer'], laden=True)


def altstadt_2(M):
    return altstadthaus(M, 'sk_altstadt_2', 9.0, 3, M['putz']['grau'], M['schiefer'], laden=True)


def altstadt_3(M):
    return altstadthaus(M, 'sk_altstadt_3', 7.5, 4, M['putz']['weiss'], M['schiefer'], fachwerk=True)


def altstadt_4(M):
    return altstadthaus(M, 'sk_altstadt_4', 8.5, 3, M['putz']['hellgrau'], M['schiefer'])


def altstadt_5(M):
    return altstadthaus(M, 'sk_altstadt_5', 9.5, 4, M['putz']['taube'], M['schiefer'], laden=True)


def altstadt_6(M):
    return altstadthaus(M, 'sk_altstadt_6', 8.0, 3, M['putz']['dunkel'], M['schiefer'], fachwerk=True)


# ---------- 7b. Bogenbrücke für die Straße ----------
def bogenbruecke(M):
    """Weiße Stabbogenbrücke 88 m (Längsrichtung Y): Fahrbahnplatte 15 m breit mit Gehwegen und Glasgeländer,
    zwei parallele Bögen (Stich 17 m) mit Querriegeln, Hänger alle 4 m, Widerlager. Fahrbahnoberkante Z 0."""
    c = sammlung('sk_bogenbruecke')
    L, B, stich = 88.0, 15.0, 17.0
    bm_deck, bm_geh, bm_bogen, bm_haenger, bm_gel, bm_wl = (bmesh.new() for _ in range(6))
    kasten(bm_deck, (0, 0, -0.75), (B, L, 1.5), 0)
    for s in (-1, 1):
        kasten(bm_geh, (s * (B / 2 - 1.5), 0, 0.1), (3.0, L, 0.2), 0)
        kasten(bm_gel, (s * (B / 2 - 0.1), 0, 0.75), (0.06, L - 2, 1.1), 0)
    spann = L / 2 - 4.0

    def bogen_z(y):
        return 1.0 + stich * (1 - (y / spann) ** 2)

    n = 36
    for s in (-1, 1):
        x = s * (B / 2 + 0.6)
        pts = [(-spann + 2 * spann * k / n) for k in range(n + 1)]
        for k in range(n):
            y0, y1 = pts[k], pts[k + 1]
            rohr(bm_bogen, (x, y0, bogen_z(y0)), (x, y1, bogen_z(y1)), 0.55, 0, 10)
        for y in [(-spann + 4.0 * k) for k in range(1, int(2 * spann / 4.0))]:
            rohr(bm_haenger, (x, y, 0.1), (x, y, bogen_z(y) - 0.4), 0.05, 0, 5)
    for y in (-spann * 0.45, -spann * 0.15, spann * 0.15, spann * 0.45):
        rohr(bm_bogen, (-(B / 2 + 0.6), y, bogen_z(y)), (B / 2 + 0.6, y, bogen_z(y)), 0.32, 0, 8)
    for s in (-1, 1):
        kasten(bm_wl, (0, s * (L / 2 - 1.5), -2.5), (B + 3, 5.0, 5.0), 0)
    objekt('sk_bogenbruecke_deck', bm_deck, [M['beton']], c, fase=0.1)
    objekt('sk_bogenbruecke_gehweg', bm_geh, [M['pflaster']], c)
    objekt('sk_bogenbruecke_boegen', bm_bogen, [M['stahl_weiss']], c, glatt=True)
    objekt('sk_bogenbruecke_haenger', bm_haenger, [M['seil']], c)
    objekt('sk_bogenbruecke_gelaender', bm_gel, [M['glas_klar']], c)
    objekt('sk_bogenbruecke_widerlager', bm_wl, [M['beton']], c)
    return c


# ---------- 7c. Glas-Bürohäuser und Autohaus (Gestaltung grau/anthrazit, 11/2026) ----------
def _vorhang(bm_glas, bm_pf, bm_band, U, z0, z1, geschoss, raster=1.6):
    """Ganzglas-Vorhangfassade: Glasprisma, bündige anthrazitfarbene Geschossbänder, feine Pfosten."""
    prisma(bm_glas, U, z0, z1, 0, deckel=False, boden=False)
    n = int((z1 - z0) / geschoss + 0.01)
    for k in range(n + 1):
        z = z0 + k * geschoss
        prisma(bm_band, Z.versatz_umriss(U, 0.06), z - 0.32, z + 0.02, 0)
    for (a, b, L, (ux, uy), (nx, ny)) in kanten(U):
        m = max(1, round(L / raster))
        for i in range(m + 1):
            px, py = a[0] + ux * L * i / m + nx * 0.1, a[1] + uy * L * i / m + ny * 0.1
            platte(bm_pf, (px, py), 0.09, 0.22, z0, z1, (ux, uy), 0)


def buero_glas(M, name, U, geschosse, versatz=None, seed=1):
    """Mittelhohes Bürohaus: zurückgesetztes, hohes Glas-Erdgeschoss mit Stützen, darüber Ganzglasfassade mit
    Anthrazit-Bändern; optional zweiter, versetzter Baukörper (Staffelung). Kiesdach, Technik hinter Attika."""
    c = sammlung(name)
    rnd = random.Random(seed)
    bm_glas, bm_pf, bm_band, bm_eg, bm_st, bm_dach, bm_tech, bm_att = (bmesh.new() for _ in range(8))
    eg, og = 5.2, 3.7
    koerper = [(U, geschosse)] + ([versatz] if versatz else [])
    for (V, g) in koerper:
        top = eg + og * (g - 1)
        prisma(bm_eg, Z.versatz_umriss(V, -2.2), 0, eg, 0)
        for (a, b, L, (ux, uy), (nx, ny)) in kanten(V):
            m = max(1, round(L / 7.2))
            for i in range(m + 1):
                px, py = a[0] + ux * L * i / m - nx * 0.6, a[1] + uy * L * i / m - ny * 0.6
                platte(bm_st, (px, py), 0.6, 0.6, 0, eg, (ux, uy), 0)
        prisma(bm_band, Z.versatz_umriss(V, 0.06), eg - 0.6, eg, 0)
        _vorhang(bm_glas, bm_pf, bm_band, V, eg, top, og)
        prisma(bm_att, Z.versatz_umriss(V, 0.08), top, top + 1.1, 0, deckel=False)
        prisma(bm_dach, Z.versatz_umriss(V, -0.2), top + 0.2, top + 0.35, 0)
        sx = [p[0] for p in V]
        sy = [p[1] for p in V]
        cx, cy = (min(sx) + max(sx)) / 2, (min(sy) + max(sy)) / 2
        kasten(bm_tech, (cx + rnd.uniform(-3, 3), cy, top + 1.6), (min(12, (max(sx) - min(sx)) * 0.4), 5.0, 2.6), 0)
    objekt(f'{name}_glas', bm_glas, [M['glas_buero']], c)
    objekt(f'{name}_pfosten', bm_pf, [M['alu_dunkel']], c)
    objekt(f'{name}_baender', bm_band, [M['band_grau']], c, fase=0.02)
    objekt(f'{name}_eg', bm_eg, [M['laden_sanft']], c)
    objekt(f'{name}_stuetzen', bm_st, [M['anthrazit']], c)
    objekt(f'{name}_attika', bm_att, [M['anthrazit']], c)
    objekt(f'{name}_dach', bm_dach, [M['dach_kies']], c)
    objekt(f'{name}_technik', bm_tech, [M['alu']], c)
    return c


def buero_a(M):
    return buero_glas(M, 'sk_buero_a', Z.rrect(44, 20, 1.0), 7, seed=1)


def buero_b(M):
    U = Z.rrect(34, 22, 1.0)
    V = [(x + 14, y + 9, ) for x, y in Z.rrect(26, 18, 1.0)]
    return buero_glas(M, 'sk_buero_b', U, 5, versatz=(V, 9), seed=2)


def buero_c(M):
    return buero_glas(M, 'sk_buero_c', Z.rrect(28, 28, 9.0, 6), 8, seed=3)


def buero_d(M):
    L = [(-26, -12), (26, -12), (26, 12), (6, 12), (6, 22), (-26, 22)]
    return buero_glas(M, 'sk_buero_d', [(x, y - 5) for x, y in L], 6, seed=4)


def autohaus(M):
    """Autohaus 70 × 36 m: gläserner Schauraum mit schwebendem, weißem Flügeldach (vorn weit auskragend, zur
    Straße aufgeschwungen), anthrazitfarbener Werkstattriegel dahinter, Ausstellungsfläche mit Autos davor."""
    c = sammlung('sk_autohaus')
    W, D = 52.0, 26.0
    bm_glas, bm_dach, bm_st, bm_boden, bm_werk, bm_tor, bm_flaeche, bm_lin, bm_pyl, bm_led = (bmesh.new() for _ in range(10))
    U = Z.rrect(W, D, 6.0, 6)
    prisma(bm_boden, Z.versatz_umriss(U, 0.6), 0, 0.3, 0)
    prisma(bm_glas, U, 0.3, 8.0, 0, deckel=False, boden=False)
    # Flügeldach: Ellipsenplatte, zur Straße (−Y) und nach Westen ansteigend
    n = 64
    aussen = []
    for k in range(n):
        a = math.tau * k / n
        x, y = math.cos(a) * (W / 2 + 7), math.sin(a) * (D / 2 + 5) - 2.5
        aussen.append((x, y, 8.4 + 0.7 * Z_smooth(D / 2, -D / 2 - 5, y)))
    unten = [bm_dach.verts.new(v) for v in aussen]
    oben = [bm_dach.verts.new((x, y, z + 1.1 - 0.7 * Z_smooth(0, W / 2 + 7, abs(x)))) for x, y, z in aussen]
    bm_dach.faces.new(unten[::-1])
    bm_dach.faces.new(oben)
    for k in range(n):
        bm_dach.faces.new((unten[k], unten[(k + 1) % n], oben[(k + 1) % n], oben[k]))
    for (x, y) in ((-W / 2 + 4, -D / 2 - 1), (W / 2 - 4, -D / 2 - 1), (-W / 2 + 4, D / 2 - 3), (W / 2 - 4, D / 2 - 3), (0, -D / 2 - 1)):
        rohr(bm_st, (x, y, 0.3), (x, y, 9.0), 0.35, 0, 12)
    # Lichtband unter der Dachkante
    for k in range(n):
        a0, a1 = math.tau * k / n, math.tau * (k + 1) / n
        p0 = (math.cos(a0) * (W / 2 + 6.6), math.sin(a0) * (D / 2 + 4.6) - 2.5)
        p1 = (math.cos(a1) * (W / 2 + 6.6), math.sin(a1) * (D / 2 + 4.6) - 2.5)
        z0 = aussen[k][2] - 0.05
        rohr(bm_led, (p0[0], p0[1], z0), (p1[0], p1[1], aussen[(k + 1) % n][2] - 0.05), 0.08, 0, 4)
    # Werkstatt und Annahme hinten (+Y), anthrazit mit Rolltoren
    kasten(bm_werk, (4, D / 2 + 9, 3.6), (W - 8, 14, 7.2), 0)
    for i in range(5):
        kasten(bm_tor, (-16 + i * 8.4, D / 2 + 16.05, 2.4), (5.6, 0.1, 4.6), 0)
    # Ausstellungsfläche vorn mit Stellplatzlinien und Pylon
    kasten(bm_flaeche, (0, -D / 2 - 16, 0.08), (W + 18, 20, 0.16), 0)
    for i in range(12):
        x = -W / 2 - 6 + i * 5.6
        kasten(bm_lin, (x, -D / 2 - 16, 0.17), (0.12, 14, 0.02), 0)
    kasten(bm_pyl, (W / 2 + 12, -D / 2 - 22, 6.0), (1.4, 2.8, 12.0), 0)
    objekt('sk_autohaus_glas', bm_glas, [M['laden']], c)
    objekt('sk_autohaus_dach', bm_dach, [M['stahl_weiss']], c, glatt=False)
    objekt('sk_autohaus_stuetzen', bm_st, [M['stahl_weiss']], c, glatt=True)
    objekt('sk_autohaus_boden', bm_boden, [M['pflaster']], c)
    objekt('sk_autohaus_werkstatt', bm_werk, [M['anthrazit']], c, fase=0.05)
    objekt('sk_autohaus_tore', bm_tor, [M['alu']], c)
    objekt('sk_autohaus_flaeche', bm_flaeche, [M['asphalt']], c)
    objekt('sk_autohaus_linien', bm_lin, [M['markierung']], c)
    objekt('sk_autohaus_pylon', bm_pyl, [M['anthrazit']], c, fase=0.05)
    objekt('sk_autohaus_licht', bm_led, [M['led']], c)
    return c


def _deck(M, c, name, B, L):
    """Weiße Fahrbahnplatte mit schlankem Hohlkasten, Gehwegen, Glasgeländer und Widerlagern (Oberkante Z 0)."""
    bm_deck, bm_geh, bm_gel, bm_wl, bm_unter = (bmesh.new() for _ in range(5))
    kasten(bm_deck, (0, 0, -0.45), (B, L, 0.9), 0)
    kasten(bm_unter, (0, 0, -1.3), (B * 0.55, L - 6, 0.9), 0)          # Hohlkasten, schmaler: schlanke Kante
    for s in (-1, 1):
        kasten(bm_geh, (s * (B / 2 - 1.6), 0, 0.12), (3.2, L, 0.24), 0)
        kasten(bm_gel, (s * (B / 2 - 0.08), 0, 0.8), (0.05, L - 2, 1.1), 0)
        kasten(bm_wl, (0, s * (L / 2 - 1.5), -2.6), (B + 2, 5.0, 4.6), 0)
    objekt(f'{name}_deck', bm_deck, [M['stahl_weiss']], c, fase=0.12)
    objekt(f'{name}_kasten', bm_unter, [M['stahl_weiss']], c, fase=0.2)
    objekt(f'{name}_gehweg', bm_geh, [M['pflaster']], c)
    objekt(f'{name}_gelaender', bm_gel, [M['glas_klar']], c)
    objekt(f'{name}_widerlager', bm_wl, [M['beton']], c)


def bruecke_mittelbogen(M):
    """Breite Designbrücke 30 × 76 m (Längsrichtung Y): ein einziger weißer Bogen im Mittelstreifen, leicht geneigt,
    Hänger fächerförmig zu beiden Fahrbahnrändern. Für zwei nebeneinander laufende Straßen."""
    c = sammlung('sk_bruecke_mittelbogen')
    B, L, stich = 30.0, 76.0, 22.0
    _deck(M, c, 'sk_bruecke_mittelbogen', B, L)
    bm_bogen, bm_seil, bm_mitte = bmesh.new(), bmesh.new(), bmesh.new()
    spann = L / 2 - 3.0
    kasten(bm_mitte, (0, 0, 0.25), (2.4, L - 4, 0.5), 0)

    def p(t):   # t −1…1; Bogen neigt sich zur Mitte hin leicht nach Osten
        y = spann * t
        z = 0.5 + stich * (1 - t * t)
        return (1.6 * (1 - t * t), y, z)
    n = 40
    for k in range(n):
        a, b = p(-1 + 2 * k / n), p(-1 + 2 * (k + 1) / n)
        r = 0.9 - 0.35 * (1 - abs(-1 + 2 * (k + 0.5) / n))
        rohr(bm_bogen, a, b, r, 0, 12)
    for k in range(1, 16):
        t = -1 + 2 * k / 16
        top = p(t)
        for s in (-1, 1):
            rohr(bm_seil, (top[0], top[1], top[2] - 0.5), (s * (B / 2 - 3.4), top[1] * 1.08, 0.3), 0.045, 0, 5)
    objekt('sk_bruecke_mittelbogen_bogen', bm_bogen, [M['stahl_weiss']], c, glatt=True)
    objekt('sk_bruecke_mittelbogen_seile', bm_seil, [M['seil']], c)
    objekt('sk_bruecke_mittelbogen_mitte', bm_mitte, [M['stahl_weiss']], c, fase=0.1)
    return c


def bruecke_pylon(M):
    """Schrägseilbrücke 17 × 72 m (Längsrichtung Y): weißer, nach hinten geneigter Pylon am Südufer,
    Seile harfenförmig zur Fahrbahnmitte, schlankes weißes Deck."""
    c = sammlung('sk_bruecke_pylon')
    B, L = 17.0, 72.0
    _deck(M, c, 'sk_bruecke_pylon', B, L)
    bm_py, bm_seil = bmesh.new(), bmesh.new()
    fuss = (0.0, -L / 2 + 8.0, 0.0)
    kopf = (0.0, -L / 2 - 4.0, 34.0)       # Neigung vom Fluss weg
    for k in range(10):
        t0, t1 = k / 10, (k + 1) / 10
        a = tuple(fuss[i] + (kopf[i] - fuss[i]) * t0 for i in range(3))
        b = tuple(fuss[i] + (kopf[i] - fuss[i]) * t1 for i in range(3))
        rohr(bm_py, a, b, 1.25 - 0.55 * t0, 0, 14)
    for k in range(1, 10):
        t = 0.35 + 0.65 * k / 10
        top = tuple(fuss[i] + (kopf[i] - fuss[i]) * t for i in range(3))
        for s in (-1, 1):
            rohr(bm_seil, top, (s * 0.9, fuss[1] + 6 + k * 5.6, 0.4), 0.05, 0, 5)
    for k in range(1, 5):   # Rückhalteseile
        t = 0.55 + 0.45 * k / 5
        top = tuple(fuss[i] + (kopf[i] - fuss[i]) * t for i in range(3))
        rohr(bm_seil, top, (0, -L / 2 - 1.0 - k * 1.5, 0.2), 0.06, 0, 5)
    objekt('sk_bruecke_pylon_pylon', bm_py, [M['stahl_weiss']], c, glatt=True)
    objekt('sk_bruecke_pylon_seile', bm_seil, [M['seil']], c)
    return c


# ---------- 8. Ablauf ----------
BAUSTEINE = [block_a, block_b, block_c, block_d, block_e, haus_a, haus_b, haus_c, haus_d, haus_e, pavillon, ring, ringplatz, sportplatz, bogenbruecke, bruecke_mittelbogen, bruecke_pylon,
             buero_a, buero_b, buero_c, buero_d, autohaus,
             efh_1, efh_2, efh_3, efh_4, altstadt_1, altstadt_2, altstadt_3, altstadt_4, altstadt_5, altstadt_6]


def main():
    Z.neu()
    M = materialien()
    sammlungen = []
    for f in BAUSTEINE:
        name = 'sk_' + f.__name__
        if NUR and name not in NUR and f.__name__ not in NUR:
            continue
        sammlungen.append(f(M))
    Z.pruefen(sammlungen)
    if os.environ.get('SK_OHNE_VORSCHAU') != '1':
        Z.vorschau(sammlungen)
    try:
        bpy.ops.file.pack_all()
    except RuntimeError as e:
        print('Packen:', e)
    bpy.ops.wm.save_as_mainfile(filepath=ZIEL, compress=True)
    print('Gespeichert', ZIEL)


main()
