# Inhalt: Binnenhafen, Containerbrücken und zwei Binnenschiffe für die SCHÄFER Produktwelt.
"""Blender 4.5 LTS, headless. Einheiten in Metern. Alle drei Bausteine einzeln am Ursprung."""
import argparse
from itertools import product
import math
import os
from pathlib import Path
import random
import sys

import bpy
from mathutils import Vector

ORDNER = Path(__file__).resolve().parent
LIVE = ORDNER.parents[3]
ZIEL = ORDNER / "hafen.blend"
BILDER = ORDNER / "vorschau"
M = {}
BOX_MESHES = {}
CONTAINER = {}
H = 2.591
B = 2.438
L = {20: 6.058, 40: 12.192}


def rgba(code):
    c = [int(code[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c) + (1,)


def lack(name, farbe, metall=0, rau=.45, glas=0):
    mat = bpy.data.materials.new("hafen_" + name)
    mat.diffuse_color = rgba(farbe)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    for key, value in (("Base Color", mat.diffuse_color), ("Roughness", rau),
                       ("Metallic", metall), ("Transmission Weight", glas)):
        shader.inputs[key].default_value = value
    M[name] = mat
    return mat


def koernung(mat, skala, tiefe, staerke):
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = skala
    noise.inputs["Detail"].default_value = 2
    links.new(nodes.new("ShaderNodeTexCoord").outputs["Object"], noise.inputs["Vector"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Distance"].default_value = tiefe
    bump.inputs["Strength"].default_value = staerke
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], nodes.get("Principled BSDF").inputs["Normal"])


def materialien():
    for args in (
        ("beton", "B6B2A9", 0, .83), ("belag", "A7A7A0", 0, .84),
        ("fuge", "92948D", 0, .86), ("asphalt", "686E70", 0, .88), ("ballast", "777677", 0, .91),
        ("anthrazit", "29353A", .38), ("gummi", "282C2D", 0, .78),
        ("stahl", "ADB5B8", 1, .35), ("dunkelstahl", "606970", 1, .42),
        ("gelb", "ECB740", .24), ("weiss", "EEEDE3", .15),
        ("meerblau", "176984", .28), ("kranblau", "237F9D", .25),
        ("signal", "DF7045", .18), ("blau", "009FE3", .22),
        ("rumpf", "202C35", .35, .35), ("mennige", "92473E", .22, .48),
        ("deck", "727E7E", .32, .62), ("dach", "A5B6BA", .58, .4),
        ("glas", "527D8F", .18, .16, .36), ("licht", "E7E5D0", .05),
        ("holz", "8F7257", 0, .78), ("fassade", "D5D9D4", .3),
        ("rackgrau", "CAD0CE", .18), ("seegruen", "316C68", .22),
        ("ziegel", "A9503D", .24), ("ocker", "C8974B", .22),
        ("nachtblau", "354F67", .26), ("silber", "9DA9A7", .33),
        ("weinrot", "884A47", .22), ("aquamarin", "42878D", .22),
    ):
        lack(*args)
    for key, freq in (("belag", 1.8), ("beton", 3.0), ("asphalt", 14), ("ballast", 9)):
        koernung(M[key], freq, .04, .21)
    logo = lack("zeichen", "F2F1E6", .12)
    nodes, links = logo.node_tree.nodes, logo.node_tree.links
    pic = nodes.new("ShaderNodeTexImage")
    pic.image = bpy.data.images.load(str(LIVE / "public/assets/img/schaefer-zeichen-180.png"))
    pic.extension = "CLIP"
    mix = nodes.new("ShaderNodeMixRGB")
    mix.inputs[1].default_value = M["weiss"].diffuse_color
    links.new(pic.outputs["Alpha"], mix.inputs[0])
    links.new(pic.outputs["Color"], mix.inputs[2])
    links.new(mix.outputs[0], nodes.get("Principled BSDF").inputs["Base Color"])


def sammlung(name, szene=True):
    col = bpy.data.collections.new(name)
    if szene:
        bpy.context.scene.collection.children.link(col)
    return col


def objekt(col, name, data, pos=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, data)
    col.objects.link(obj)
    obj.parent = parent
    obj.location = pos
    return obj


def gruppe(col, name, pos, parent=None):
    ob = objekt(col, name, None, pos, parent)
    ob.empty_display_size = .45
    return ob


# Ein gefaster Quader hat sechs Hauptflächen, zwölf Fasen und acht Eckdreiecke.
# Die Topologie ist für alle Abmessungen und Materialien dieselbe.
ECKEN = list(product((-1, 1), repeat=3))
KNOTEN = [(s, a) for s in ECKEN for a in range(3)]


def box_topologie():
    muster = [Vector(tuple(s[i] * (1 if i == a else .8) for i in range(3))) for s, a in KNOTEN]
    flaechen = []
    for normal in product((-1, 0, 1), repeat=3):
        achsen = [i for i, n in enumerate(normal) if n]
        if not achsen:
            continue
        ids = [k for k, (s, a) in enumerate(KNOTEN)
               if a in achsen and all(s[i] == normal[i] for i in achsen)]
        mitte = sum((muster[i] for i in ids), Vector()) / len(ids)
        n = Vector(normal).normalized()
        u = (muster[ids[0]] - mitte).normalized()
        v = n.cross(u)
        flaechen.append(sorted(ids, key=lambda i: math.atan2((muster[i]-mitte).dot(v),
                                                             (muster[i]-mitte).dot(u))))
    return flaechen


FASEN = box_topologie()
QUADER = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1),
          (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]


class Bau:
    """Fasst feste Teile als ein Mesh zusammen, bewegliche Teile erhalten eigene Objekte."""
    def __init__(self):
        self.punkte, self.flaechen, self.kanaele, self.slots = [], [], [], []
        self.uvs = {}

    def teil(self, punkte, flaechen, mat):
        start = len(self.punkte)
        self.punkte.extend(punkte)
        if mat not in self.slots:
            self.slots.append(mat)
        slot = self.slots.index(mat)
        for face in flaechen:
            self.flaechen.append(tuple(start + i for i in face))
            self.kanaele.append(slot)

    def box(self, pos, mass, mat, fase=.025, rotation=None):
        halb = [v/2 for v in mass]
        r = min(fase, min(halb)*.44)
        if r:
            punkte = [tuple(s[i] * (halb[i] if i == a else halb[i]-r) for i in range(3))
                      for s, a in KNOTEN]
        else:
            punkte = [tuple(s[i]*halb[i] for i in range(3)) for s in ECKEN]
        if rotation is not None:
            punkte = [rotation @ Vector(p) for p in punkte]
        self.teil([tuple(p[i]+pos[i] for i in range(3)) for p in punkte],
                  FASEN if r else QUADER, mat)

    def balken(self, von, bis, breite, tiefe, mat, fase=.018):
        a, b = Vector(von), Vector(bis)
        self.box((a+b)/2, (breite, tiefe, (b-a).length), mat, fase, (b-a).to_track_quat("Z", "Y"))

    def rohr(self, von, bis, radius, mat, n=12):
        a, b = Vector(von), Vector(bis)
        q = (b-a).to_track_quat("Z", "Y")
        offsets = [q @ Vector((radius*math.cos(math.tau*i/n), radius*math.sin(math.tau*i/n), 0))
                   for i in range(n)]
        pts = [p+o for p in (a, b) for o in offsets]
        faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
        faces.extend((i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n))
        self.teil(pts, faces, mat)

    def mesh(self, name):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.punkte, [], self.flaechen)
        for mat in self.slots:
            data.materials.append(M[mat])
        data.polygons.foreach_set("material_index", self.kanaele)
        if self.uvs:
            uv = data.uv_layers.new(name="Zeichen")
            for i, coords in self.uvs.items():
                for loop, co in zip(data.polygons[i].loop_indices, coords):
                    uv.data[loop].uv = co
        data.update()
        return data

    def bauen(self, col, name, pos=(0, 0, 0), parent=None, vorlage=None):
        data = bpy.data.meshes.get(vorlage) if vorlage else None
        return objekt(col, name, data or self.mesh(vorlage or name), pos, parent)


def block(col, name, pos, mass, mat, fase=.035, parent=None):
    key = (mass, mat, fase)
    if key not in BOX_MESHES:
        g = Bau()
        g.box((0, 0, 0), mass, mat, fase)
        BOX_MESHES[key] = g.mesh(name)
    return objekt(col, name, BOX_MESHES[key], pos, parent)


def instanz(col, name, quelle, pos, parent=None):
    ob = gruppe(col, name, pos, parent)
    ob.instance_type, ob.instance_collection = "COLLECTION", quelle
    return ob


def schrift(col, name, inhalt, pos, grad, mat, parent=None, winkel=0):
    curve = bpy.data.curves.new(name, "FONT")
    curve.body, curve.size, curve.align_x, curve.align_y = inhalt, grad, "CENTER", "CENTER"
    curve.materials.append(M[mat])
    ob = objekt(col, name, curve, pos, parent)
    ob.rotation_euler = (math.pi/2, 0, winkel)
    return ob


def container_mesh(fuss, zeichen):
    dx, dy = L[fuss]/2, B/2
    g = Bau()
    g.box((0, 0, H/2), (2*dx-.09, 2*dy-.10, H-.09), "weiss", .035)
    rillen = 22 if fuss == 20 else 44
    for s in (-1, 1):
        # Sicken als geschlossenes Trapezprofil auf beiden Längswänden.
        kontur = []
        for i in range(rillen):
            for anteil, einzug in ((0, .0), (.32, .0), (.46, .048), (.83, .048)):
                x = -dx+.11 + (2*dx-.22)*(i+anteil)/rillen
                kontur.append((x, s*(dy-.018-einzug)))
        kontur.append((dx-.11, s*(dy-.018)))
        pts = [(x, y, z) for x, y in kontur for z in (.085, H-.085)]
        faces = [(2*i, 2*i+2, 2*i+3, 2*i+1) for i in range(len(kontur)-1)]
        g.teil(pts, faces if s < 0 else [f[::-1] for f in faces], "weiss")
        for z in (.065, H-.065):
            g.box((0, s*(dy-.042), z), (2*dx-.06, .084, .13), "weiss", .013)
        for x in (-dx+.075, dx-.075):
            g.box((x, s*(dy-.06), H/2), (.15, .12, H), "weiss", .015)
            for z in (.08, H-.08):
                g.box((x, s*(dy-.066), z), (.16, .132, .16), "dunkelstahl", .021)
        if zeichen:
            cx, k = -s*(dx-1.25), .41
            y, z = s*(dy+.003), H*.60
            corners = [(cx-k, y, z-k), (cx+k, y, z-k), (cx+k, y, z+k), (cx-k, y, z+k)]
            g.uvs[len(g.flaechen)] = [(0, 0), (1, 0), (1, 1), (0, 1)]
            if s > 0:
                corners = [corners[i] for i in (1, 0, 3, 2)]
            g.teil(corners, [(0, 1, 2, 3)], "zeichen")
    for i in range(rillen):
        x = -dx+.20 + (2*dx-.40)*(i+.5)/rillen
        g.box((x, 0, H-.039), (.095, B-.28, .064), "weiss", .014)
    for s in (-1, 1):
        g.box((dx-.026, s*dy*.48, H/2), (.046, dy*.92, H-.16), "weiss", .018)
        for y in (.20, .86):
            g.rohr((dx-.006, s*y, .14), (dx-.006, s*y, H-.14), .023, "stahl", 8)
            g.box((dx+.006, s*y-.055, .80), (.038, .18, .044), "dunkelstahl", .008)
    return g.mesh(f"ISO_{fuss}_{'zeichen' if zeichen else 'lack'}")


def container(col, pos, fuss, farbe, parent=None):
    key = (fuss, farbe == "weiss")
    if key not in CONTAINER:
        CONTAINER[key] = container_mesh(*key)
    ob = objekt(col, f"container_{fuss}ft_{farbe}", CONTAINER[key], pos, parent)
    ob.material_slots[0].link = "OBJECT"
    ob.material_slots[0].material = M[farbe]
    return ob


FARBEN = ("ziegel", "meerblau", "nachtblau", "seegruen", "weinrot", "weiss", "ocker", "aquamarin", "silber")


def ladung(col, x, y, z, index, parent=None, geteilt=None):
    # Zwei 20-Fuß-Positionen bilden mit mittlerer Fuge dieselbe Zelle wie ein 40-Füßer.
    rng = random.Random(431 + index)
    if geteilt is None:
        geteilt = index % 4 == 0
    if geteilt:
        for delta in (-3.067, 3.067):
            container(col, (x+delta, y, z), 20, rng.choice(FARBEN), parent)
    else:
        container(col, (x, y, z), 40, rng.choice(FARBEN), parent)


def bibliothek(datei, name):
    if datei.is_file():
        try:
            with bpy.data.libraries.load(str(datei), link=False) as (src, dst):
                if name in src.collections:
                    dst.collections = [name]
            if dst.collections and dst.collections[0]:
                return dst.collections[0]
        except (OSError, RuntimeError) as exc:
            print(f"[Hafen] {datei.name} / {name} nicht verfügbar: {exc}")
    return None


def stahlcoil():
    col = bibliothek(ORDNER.parent / "werk/werk.blend", "coil")
    if col:
        return col
    col = sammlung("coil", False)
    g = Bau()
    # Dickwandiger Wickel mit offenem Auge, zwei Stahlbändern und konzentrischen Blechkanten.
    profil = [(-.65, .25), (-.65, .77), (-.64, .8), (-.42, .8), (-.42, .808),
              (-.385, .808), (-.385, .8), (.385, .8), (.385, .808), (.42, .808),
              (.42, .8), (.64, .8), (.65, .77), (.65, .25)]
    n = 64
    ringe = [[(x, r*math.cos(math.tau*i/n), .808+r*math.sin(math.tau*i/n))
              for i in range(n)] for x, r in profil]
    for j in range(len(profil)):
        k = (j+1)%len(profil)
        faces = [(i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n)]
        g.teil(ringe[j]+ringe[k], faces, "dunkelstahl" if j in (4, 8, 13) else "stahl")
    for seite in (-1, 1):
        for radius in (.32, .40, .48, .56, .64, .72):
            pts = [(seite*.651, r*math.cos(math.tau*i/n), .808+r*math.sin(math.tau*i/n))
                   for r in (radius, radius+.004) for i in range(n)]
            faces = [(i, n+i, n+(i+1)%n, (i+1)%n) for i in range(n)]
            g.teil(pts, faces if seite > 0 else [f[::-1] for f in faces], "dunkelstahl")
    g.bauen(col, "coil_gewickelt")
    return col


def edelstahl_ibc():
    col = bibliothek(ORDNER.parent / "branchen/branchen.blend", "ibc")
    if col:
        return col
    col = sammlung("ibc", False)
    g = Bau()
    g.box((0, 0, .70), (1.08, .88, 1.03), "stahl", .10)
    for x in (-.55, .55):
        for y in (-.45, .45):
            g.box((x, y, .65), (.08, .08, 1.30), "dunkelstahl", .01)
        for z in (.11, 1.26):
            g.box((x, 0, z), (.09, 1, .08), "stahl")
    for y in (-.45, .45):
        for z in (.11, 1.26):
            g.box((0, y, z), (1.18, .08, .08), "stahl")
    g.rohr((0, 0, 1.2), (0, 0, 1.29), .21, "dunkelstahl")
    g.rohr((0, -.40, .25), (0, -.52, .25), .055, "stahl")
    g.bauen(col, "ibc_edelstahl")
    return col


def gelaender(g, a, b, hoehe=1.03, mat="gelb"):
    a, b = Vector(a), Vector(b)
    oben = Vector((0, 0, hoehe))
    for z in (.5, 1.0):
        g.rohr(a+oben*z, b+oben*z, .033, mat, 8)
    n = max(1, math.ceil((b-a).length/2.1))
    for i in range(n+1):
        p = a.lerp(b, i/n)
        g.rohr(p, p+oben, .035, mat, 8)


def fachwerk(g, y1, y2, z, halb, hoch, n):
    for x in (-halb, halb):
        for h in (0, hoch):
            g.balken((x, y1, z+h), (x, y2, z+h), .37, .38, "kranblau")
        for i in range(n):
            a, b = y1+(y2-y1)*i/n, y1+(y2-y1)*(i+1)/n
            za, zb = (z, z+hoch) if i%2 == 0 else (z+hoch, z)
            g.balken((x, a, za), (x, b, zb), .23, .23, "kranblau")
    for i in range(n+1):
        y = y1+(y2-y1)*i/n
        g.box((0, y, z), (2*halb, .28, .30), "meerblau")
        if i%2 == 0:
            g.box((0, y, z+hoch), (2*halb, .20, .20), "kranblau")


def containerbruecke(col, x, nr, ausladung, hub):
    basis = gruppe(col, f"kran_{nr}_portal", (x, 0, 0))
    g = Bau()
    for y in (3.2, 18.2):
        for seite in (-1, 1):
            f = seite*6.7
            for d in (-1.05, -.38, .38, 1.05):
                g.rohr((f+d, y-.28, .58), (f+d, y+.28, .58), .44, "dunkelstahl")
            g.box((f, y, 1.07), (3.05, 1.0, .75), "meerblau", .1)
            for s in (-1, 1):
                yy = y+s*.506
                for i in range(5):
                    xx = f-.83+i*.34
                    streifen = [(xx-.22, yy, .85), (xx-.052, yy, .85),
                                (xx+.22, yy, 1.28), (xx+.052, yy, 1.28)]
                    g.teil(streifen, [(0, 1, 2, 3) if s < 0 else (3, 2, 1, 0)], "gelb")
                for dx in (-1.05, -.38, .38, 1.05):
                    g.rohr((f+dx, y+s*.28, .58), (f+dx, y+s*.32, .58), .18, "stahl", 12)
            g.balken((f, y, 1.39), (seite*3.25, y, 32.2), 1.28, 1.46, "kranblau", .09)
        for z, w in ((2.6, 13.25), (15.0, 10.8), (31.65, 7.7)):
            g.box((0, y, z), (w, 1, 1.1), "kranblau", .06)
        for s in (-1, 1):
            g.balken((s*5.3, y, 15.5), (-s*3.4, y, 30.9), .32, .40, "meerblau")
    for s in (-1, 1):
        g.balken((s*5.2, 3.2, 15), (s*5.2, 18.2, 15), .8, .94, "kranblau")
        g.balken((s*5.2, 3.2, 15.4), (s*3.4, 18.2, 31.1), .32, .43, "kranblau")
        g.balken((s*3.4, 3.2, 32.6), (s*2.3, 5.8, 50.3), .86, .94, "kranblau")
        g.balken((s*3.4, 21.8, 33.8), (s*2.3, 5.8, 50.3), .60, .66, "kranblau")
        g.rohr((s*2.3, 5.8, 49.6), (s*3.25, 28, 34.5), .12, "dunkelstahl")
    g.box((0, 5.8, 50.25), (5.5, 1.75, .95), "signal", .09)
    fachwerk(g, 3.2, 28, 32, 3.25, 2.8, 6)
    g.box((0, 19.5, 35.35), (8.35, 10, .46), "meerblau")
    g.box((0, 19.5, 37), (6.85, 7.75, 2.95), "weiss", .14)
    g.box((0, 19.5, 38.52), (7.2, 8.1, .24), "dach")
    for y in (17, 18.25, 19.5, 20.75, 22):
        g.box((-3.445, y, 37.15), (.08, .93, 1.19), "glas")
    for s in (-1, 1):
        gelaender(g, (s*3.96, 14.6, 35.57), (s*3.96, 24.4, 35.57))
    # Wartungstreppe in neun gegenläufigen Läufen am landseitigen Portalbein.
    for flug in range(9):
        z0 = 1.55+flug*3.46
        y0, y1 = (14.5, 18.9) if flug%2 == 0 else (18.9, 14.5)
        xs = 6.35 if flug%2 == 0 else 7.45
        for s in (-.48, .48):
            g.balken((xs+s, y0, z0), (xs+s, y1, z0+3.46), .10, .16, "stahl")
            g.balken((xs+s, y0, z0+1), (xs+s, y1, z0+4.46), .055, .055, "gelb", 0)
        for i in range(14):
            t = (i+.5)/14
            g.box((xs, y0+(y1-y0)*t, z0+3.46*t), (1.02, .33, .09), "stahl", 0)
        g.box((6.90, y1, z0+3.46), (2.3, 1.00, .15), "meerblau")
    g.bauen(col, f"kran_{nr}_stahlbau", parent=basis, vorlage="sts_portal_stahlbau")
    block(col, "brueckenschild", (0, 2.62, 15), (4.80, .20, 1.65), "nachtblau", .045, basis)
    schrift(col, "brueckennummer", f"BR  {nr}", (0, 2.51, 15), 1.02, "weiss", basis)
    boom = gruppe(col, f"kran_{nr}_ausleger", (0, 3.2, 32), basis)
    g = Bau()
    fachwerk(g, 0, -38.2, 0, 3.25, 2.8, 10)
    for s in (-1, 1):
        g.box((s*3.25, -37.9, 1.39), (.5, .55, 3.2), "signal")
    g.box((-3.61, -19.1, .25), (.77, 38.2, .14), "stahl")
    gelaender(g, (-3.92, 0, .33), (-3.92, -38.2, .33))
    g.bauen(col, f"kran_{nr}_ausleger_fachwerk", parent=boom, vorlage="sts_ausleger_fachwerk")
    for s in (-1, 1):
        for j, end in enumerate((-16.0, -32.4)):
            start = Vector((s*2.3, 5.8, 49.9))
            ziel = (s*3.25, end, 2.8)
            auge = gruppe(col, f"kran_{nr}_seilauge", ziel, boom)
            laenge = (Vector(ziel)+boom.location-start).length
            g = Bau()
            g.rohr((0, 0, 0), (0, laenge, 0), .105, "dunkelstahl", 10)
            seil = g.bauen(col, f"kran_{nr}_abspannung_{j}", start, basis)
            zug = seil.constraints.new("STRETCH_TO")
            zug.target, zug.rest_length, zug.volume = auge, laenge, "NO_VOLUME"
    lauf = gruppe(col, f"kran_{nr}_laufkatze", (0, -ausladung-3.2, -.65), boom)
    g = Bau()
    g.box((0, 0, 0), (6.9, 3.25, 1.05), "gelb", .10)
    g.box((-3.5, 0, -.95), (1.85, 2.38, 1.50), "weiss", .12)
    g.box((-3.5, -.38, -1.05), (1.9, 1.69, .92), "glas", .12)
    for sx, sy in product((-1, 1), repeat=2):
        g.rohr((sx*2.85, sy*1.08, -.48), (sx*4.8, sy*.98, -hub), .056, "dunkelstahl", 8)
    g.box((0, 0, -hub-.23), (11.85, 1.94, .48), "gelb", .07)
    for sx in (-5.75, 5.75):
        g.box((sx, 0, -hub-.25), (.46, 2.44, .64), "signal")
    g.bauen(col, f"kran_{nr}_spreader_und_hubwerk", parent=lauf)


def mobilkran(col):
    g = Bau()
    for x in (-3, -1.5, 1.5, 3):
        for s in (-1, 1):
            g.rohr((x, s*1.53, .74), (x, s*2.07, .74), .71, "gummi", 16)
            g.rohr((x, s*2.07, .74), (x, s*2.10, .74), .36, "stahl", 12)
    g.box((0, 0, 1.67), (9.7, 3.7, 1.35), "gelb", .16)
    for x, s in product((-3.5, 3.5), (-1, 1)):
        g.box((x, s*2.9, 1.05), (.7, 3.1, .56), "dunkelstahl")
        g.rohr((x, s*4.15, .11), (x, s*4.15, 1.25), .21, "stahl")
        g.box((x, s*4.15, .10), (.95, .95, .20), "anthrazit")
    g.rohr((0, 0, 2.29), (0, 0, 2.78), 1.66, "dunkelstahl", 32)
    g.box((0, .55, 3.70), (4.9, 6.2, 2.10), "gelb", .24)
    g.box((0, 3.25, 4.2), (4.8, 1.55, 2.53), "anthrazit", .24)
    g.box((-2.55, -1.18, 4.36), (1.65, 2.4, 2.18), "gelb", .15)
    g.box((-2.55, -1.48, 4.65), (1.68, 1.92, 1.20), "glas", .12)
    fusspunkt = Vector((0, -.9, 4.1))
    spitze = Vector((0, -21.4, 29.2))
    for i in range(4):
        g.balken(fusspunkt.lerp(spitze, i/4), fusspunkt.lerp(spitze, (i+1)/4),
                 1.49-i*.20, 1.38-i*.20, "gelb" if i == 0 else "dunkelstahl", .085)
    g.rohr((0, -3.2, 3.8), (0, -6.3, 11.0), .37, "gelb")
    g.rohr((0, -6.3, 11.0), (0, -8.1, 13), .22, "stahl")
    for x in (-.28, .28):
        g.rohr((x, spitze.y, spitze.z), (x, spitze.y, 6.2), .053, "dunkelstahl")
    g.box((0, spitze.y, 5.95), (1.05, .45, .70), "signal")
    # C-Haken für durch das Coilauge aufgenommene Ladung.
    for z in (5.45, 3.75):
        g.box((0, spitze.y, z), (1.73, .30, .30), "gelb")
    g.box((.73, spitze.y, 4.60), (.30, .30, 1.7), "gelb")
    g.bauen(col, "mobilkran_coilverladung", (90, 11.0, 0))


def kai_infrastruktur(col):
    block(col, "kaiplatte_320x90", (0, 45, -.42), (320, 90, .84), "belag", .065)
    block(col, "kaimauer", (0, .74, -2.27), (320, 1.48, 4.50), "beton", .07)
    # Ortbetonfugen und scheuerfeste Kantenschiene, getrennt von der Belagsoberfläche.
    g = Bau()
    g.box((0, .035, -.09), (319.96, .12, .15), "dunkelstahl")
    for x in range(-152, 153, 8):
        g.box((x, -.006, -2.22), (.035, .015, 4.40), "dunkelstahl", 0)
    g.bauen(col, "kaimauer_fugen_und_kante")
    fugen = Bau()
    for k in range(-24, 25):
        fugen.box((k*6.5, 17.5, .002), (.023, 35, .004), "fuge", 0)
    for k in range(1, 6):
        fugen.box((0, k*6.5, .002), (319.97, .023, .004), "fuge", 0)
    fugen.bauen(col, "dehnfugen_vorfeld")
    for y in (3.2, 18.2):
        g = Bau()
        g.box((0, y, .034), (318, .42, .068), "dunkelstahl")
        g.box((0, y, .105), (318, .12, .12), "stahl", .013)
        g.bauen(col, "kranschiene")
    poller = Bau()
    poller.box((0, 0, .07), (.97, .71, .14), "dunkelstahl")
    for x in (-.23, .23):
        poller.rohr((x, 0, .12), (x*1.23, 0, .70), .16, "gelb", 16)
        poller.rohr((x*1.23, 0, .65), (x*1.23, 0, .79), .21, "gelb", 16)
    pmesh = poller.mesh("doppelpoller")
    fender = Bau()
    for x in (-.44, .44):
        fender.balken((x, .06, .84), (x*.64, -.55, .4), .40, .50, "gummi")
        fender.balken((x, .06, -.84), (x*.64, -.55, -.4), .40, .50, "gummi")
    fender.box((0, -.57, 0), (1.6, .28, 2), "gummi", .13)
    for x in (-.56, 0, .56):
        fender.box((x, -.73, 0), (.27, .10, 1.88), "anthrazit")
    fmesh = fender.mesh("v_fender")
    leiter = Bau()
    for x in (-.29, .29):
        leiter.rohr((x, -.31, -2.5), (x, -.31, .65), .043, "gelb")
        leiter.balken((x, -.31, .65), (x, .19, .65), .08, .08, "gelb")
        leiter.rohr((x, .19, 0), (x, .19, .65), .043, "gelb")
    for i in range(11):
        z = -2.45+i*.28
        leiter.rohr((-.29, -.30, z), (.29, -.30, z), .036, "stahl", 8)
    lmesh = leiter.mesh("kaileiter")
    for i, x in enumerate(range(-152, 153, 16)):
        objekt(col, "poller", pmesh, (x, 1.15, 0))
        objekt(col, "fender", fmesh, (x+1.2, 0, -1.50))
        if i%3 == 0:
            objekt(col, "kaileiter", lmesh, (x+4.3, 0, 0))
    mark = Bau()
    for x in range(-156, 157, 4):
        mark.box((x, .64, .012), (2.9, .18, .024), "gelb", 0)
    for x in range(-144, 150, 24):
        for y in (21, 32):
            mark.box((x, y, .013), (1.2, .13, .026), "weiss", 0)
    mark.bauen(col, "kaimarkierung")
    # Lkw-Wartebuchten am Leitstand, mit Wende- und Fahrgasse zur Hauptspur.
    block(col, "wartehof", (99, 63, .012), (30, 39, .024), "asphalt", 0)
    striche = Bau()
    for x in (88, 92, 96, 100, 104, 108):
        striche.box((x, 65, .037), (.13, 18, .025), "weiss", 0)
    striche.box((98, 74, .037), (20.13, .15, .025), "weiss", 0)
    for i in range(8):
        striche.box((109+i*.82, 55.1, .038), (.43, 2.45, .025), "weiss", 0)
    striche.bauen(col, "wartebuchten_und_fussweg")
    lkw = bibliothek(ORDNER.parent / "lkw/lkw.blend", "lkw_sattelzug_be")
    if lkw is not None:
        instanz(col, "lkw_wartebucht", lkw, (90, 65, .026))
        fahrend = instanz(col, "lkw_kaispur", lkw, (-105, 45.75, .035))
        fahrend.rotation_euler.z = math.pi/2
    block(col, "lkw_spur", (0, 44, .016), (320, 7.4, .032), "asphalt", 0)
    g = Bau()
    for y in (40.55, 47.45):
        g.box((0, y, .043), (319.2, .14, .021), "weiss", 0)
    for x in range(-154, 155, 10):
        g.box((x, 44, .043), (4, .13, .02), "weiss", 0)
    for x, s in ((-110, -1), (-44, 1), (44, -1), (110, 1)):
        y = 44+s*1.7
        g.box((x, y, .045), (2.9, .22, .02), "weiss", 0)
        g.teil([(x+s*2.4, y, .06), (x+s*1.2, y+.57, .06), (x+s*1.2, y-.57, .06)],
               [(0, 1, 2) if s > 0 else (0, 2, 1)], "weiss")
    g.bauen(col, "lkw_spur_markierung")


def bahn(col):
    block(col, "gleisbett", (0, 37, .07), (320, 4.05, .14), "ballast", .05)
    g = Bau()
    for i in range(485):
        g.box((-159.7+i*.66, 37, .18), (.24, 2.56, .16), "beton", 0)
    for s in (-1, 1):
        g.box((0, 37+s*.765, .34), (320, .070, .17), "dunkelstahl", .012)
        g.box((0, 37+s*.765, .432), (320, .096, .035), "stahl", .006)
    g.bauen(col, "bahngleis")
    for x in (-154, 154):
        belag = Bau()
        for y1, y2 in ((35.65, 36.14), (36.32, 37.68), (37.86, 38.35)):
            belag.box((0, (y1+y2)/2, .275), (6.60, y2-y1, .324), "asphalt", .012)
        for y0, y1 in ((33.40, 35.65), (40.60, 38.35)):
            pts = [(-3.3, y0, .043), (3.3, y0, .043), (3.3, y1, .437), (-3.3, y1, .437)]
            belag.teil(pts, [(0, 1, 2, 3) if y1 > y0 else (3, 2, 1, 0)], "asphalt")
        belag.bauen(col, "gleisquerung_lkw", (x, 0, 0))
    g = Bau()
    for s in (-1, 1):
        g.box((0, s*1.18, 1.43), (18.82, .22, .46), "weinrot")
        g.box((0, s*.89, 1.34), (18.70, .14, .30), "dunkelstahl")
    for x in (-9.2, -6.6, -3.1, 0, 3.1, 6.6, 9.2):
        g.box((x, 0, 1.45), (.28, 2.73, .39), "weinrot")
    for x in (-7.45, -5.95, 5.95, 7.45):
        g.rohr((x, -1.10, .88), (x, 1.10, .88), .105, "dunkelstahl")
        for s in (-1, 1):
            g.rohr((x, s*.69, .88), (x, s*.84, .88), .43, "dunkelstahl", 20)
            g.box((x, s*.99, .93), (1.10, .22, .31), "anthrazit")
    for x in (-9.6, 9.6):
        g.box((x, 0, 1.20), (.63, .24, .25), "anthrazit")
    mesh = g.mesh("containertragwagen_60ft")
    for i in range(6):
        x = -63+i*19.7
        wagon = objekt(col, f"containertragwagen_{i+1:02}", mesh, (x, 37, 0))
        if i != 3:
            ladung(col, -2.98, 0, 1.68, 23+i, wagon)
        if i in (0, 2, 3, 5):
            container(col, (6.22, 0, 1.68), 20, FARBEN[i], wagon)


def lagerhalle(col, ibc):
    haus = gruppe(col, "lagerhalle", (-111, 69, 0))
    g = Bau()
    g.box((0, 0, .09), (80, 40, .18), "beton", .05)
    g.box((0, 19.83, 5.2), (80, .34, 10.4), "fassade")
    for s in (-1, 1):
        g.box((s*39.82, 0, 5.2), (.36, 39.92, 10.4), "fassade")
        for y in range(-18, 19, 3):
            g.box((s*39.99, y, 5.3), (.06, .095, 10.05), "dach", .008)
    # Vier echte Toröffnungen mit Lamellenstoren in unterschiedlichen Stellungen.
    for x in (-30, -10, 10, 30):
        for s in (-1, 1):
            g.box((x+s*6.63, -19.83, 3.15), (6.74, .34, 6.3), "fassade")
            g.box((x+s*3.28, -19.96, 2.65), (.22, .32, 5.30), "meerblau")
            g.box((x+s*3.68, -20.48, .57), (.19, .2, 1.14), "gelb")
        g.box((x, -19.83, 8.35), (19.99, .34, 4.10), "fassade")
        g.box((x, -19.83, 5.83), (6.54, .37, .96), "meerblau")
        for i in range(4 if x in (-10, 30) else 20):
            g.box((x, -19.80, 5.25-i*.254), (6.37, .17, .239), "dach", .015)
        for k in (-6, -2, 2, 6):
            g.box((x+k, -20.035, 8.22), (3.82, .12, 1.72), "glas", .035)
        g.box((x, -20.07, 5.85), (2.75, .11, .72), "nachtblau")
        schrift(col, "tor_nr", f"TOR   {int((x+50)/20):02}", (x, -20.138, 5.85), .45, "weiss", haus)
    for x in range(-39, 40, 13):
        for y in (-19.3, 0, 19.3):
            g.box((x, y, 5.24), (.36, .42, 10.12), "dunkelstahl")
    g.bauen(col, "lagerhalle_huelle", parent=haus)
    dach = gruppe(col, "dach_lagerhalle", (0, 0, 10.4), haus)
    dach["abnehmbar"] = True
    g = Bau()
    for k in range(4):
        y = -20+k*10
        # Dachfeld steigt nach Norden. Senkrechtes Lichtband an der hohen Kante.
        # In YZ geneigtes Profil über die gesamte Hallenbreite extrudieren.
        yz = [(y, 0), (y+10, 2.65), (y+10, 2.92), (y, .27)]
        pts = [(x, yy, zz) for x in (-40, 40) for yy, zz in yz]
        g.teil(pts, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
                     (2, 3, 7, 6), (3, 0, 4, 7)], "dach")
        g.box((0, y+9.93, 1.36), (79.95, .14, 2.65), "glas")
        for x in range(-40, 41, 4):
            g.balken((x*.997, y+.05, .30), (x*.997, y+9.95, 2.94), .075, .085, "stahl", .01)
            g.box((x*.997, y+9.98, 1.45), (.095, .15, 2.84), "dunkelstahl")
        for s in (-1, 1):
            pts = [(s*39.975, y, .05), (s*39.975, y+10, .05), (s*39.975, y+10, 2.72)]
            g.teil(pts, [(0, 1, 2) if s > 0 else (2, 1, 0)], "fassade")
    g.bauen(col, "shedfelder_mit_nordlicht", parent=dach)
    g = Bau()
    for f in range(4):
        x = -5.46+f*3.64
        for s in (-1, 1):
            g.box((x, s*.84, 3), (.135, .15, 5.65), "meerblau")
        for z in (1.65, 4.05):
            g.balken((x, -.8, z-.98), (x, .8, z+.98), .065, .07, "stahl")
    for z in (.42, 2.53, 4.64):
        for s in (-1, 1):
            g.box((0, s*.83, z-.11), (11.2, .15, .22), "signal")
        g.box((0, 0, z-.045), (11.1, 1.72, .09), "holz")
    regal = g.mesh("ibc_kragarmregal")
    for r, y in enumerate((-9, 1.5, 12)):
        for b, x in enumerate((-27, -9, 9, 27)):
            objekt(col, "lagerregal", regal, (x, y, .18), haus)
            for k, z in enumerate((.42, 2.53, 4.64)):
                for i in range(6):
                    if (i+2*k+r+b)%8:
                        instanz(col, "lager_ibc", ibc, (x-4.55+i*1.82, y, z+.18), haus)


def leitstand(col):
    haus = gruppe(col, "leitstand", (131, 67.5, 0))
    g = Bau()
    g.box((0, 0, .30), (26, 13.8, .60), "beton")
    g.box((0, .05, 3.45), (24, 12.7, 6.4), "fassade", .11)
    for s in (-1, 1):
        for x in (-9, -6.3, -3.6, -.9, 1.8, 4.5, 7.2, 9.9):
            for z in (2.1, 4.85):
                g.box((x, s*6.34+.05, z), (2.32, .16, 1.52), "glas", .05)
    g.box((0, 0, 6.58), (26.3, 14.4, .45), "meerblau", .11)
    g.box((0, -.6, 7.05), (23.4, 11.6, .70), "fassade")
    for s in (-1, 1):
        g.box((0, s*5.8-.6, 8.64), (23.40, .11, 2.50), "glas")
        g.box((s*11.7, -.6, 8.64), (.11, 11.60, 2.50), "glas")
        for x in range(-11, 12, 2):
            g.box((x, s*5.8-.6, 8.64), (.125, .16, 2.57), "dunkelstahl")
    for x in (-7, -2, 3, 8):
        g.box((x, -4.6, 7.97), (3.5, .80, .20), "holz")
        g.box((x, -4.79, 8.44), (1.1, .12, .68), "anthrazit")
        g.box((x, -3.55, 7.71), (.65, .66, .45), "nachtblau", .09)
    g.bauen(col, "leitstand_buero_und_kanzel", parent=haus)
    dach = gruppe(col, "dach_leitstand", (0, -.6, 9.91), haus)
    dach["abnehmbar"] = True
    g = Bau()
    g.box((0, 0, .20), (25.1, 13.15, .40), "dach", .09)
    g.box((7, 2.0, .90), (4.5, 2.3, 1.04), "anthrazit", .12)
    for x in (5.9, 8.1):
        g.rohr((x, 2, 1.41), (x, 2, 1.51), .70, "dunkelstahl", 24)
    g.rohr((9, 4, .39), (9, 4, 5.1), .06, "stahl")
    g.bauen(col, "leitstand_dachtechnik", parent=dach)
    schrift(col, "leitstand_schrift", "HAFENLEITUNG", (0, -7.24, 6.57), .42, "weiss", haus)


def freilager(col, coil):
    for r, y in enumerate((22.8, 28.2)):
        for b in range(17):
            x = -145.6+b*12.75
            stapel = 1+(b*7+r*3)%3
            if b in (4, 11):
                continue
            for k in range(stapel):
                ladung(col, x, y, .015+k*H, r*115+b*3+k, geteilt=(b+r)%4 == 0)
    for r in range(6):
        for b in range(11):
            if b == 5 or (b+2*r)%16 == 0:
                continue
            x, y = -56.5+b*13.05, 52.6+r*5.65
            for k in range(1+(r*3+b*7)%4):
                ladung(col, x, y, .015+k*H, 151+r*61+b*4+k, geteilt=(2*r+b)%3 == 0)
    for r, y in enumerate((22, 27.2, 32)):
        for x in range(82, 151, 7):
            for d in (0, 2.30):
                ob = instanz(col, "freilager_coil", coil, (x+d, y, .14))
                ob.rotation_euler.z = math.pi/2
            for dx in (-.55, .55, 1.75, 2.85):
                block(col, "coilmulde_kantholz", (x+dx, y, .12), (.30, 1.7, .24), "holz")


def ausstattung(col):
    g = Bau()
    g.box((0, 0, .14), (.98, .98, .28), "beton")
    g.rohr((0, 0, .23), (0, 0, 15.90), .175, "stahl", 16)
    g.box((0, 0, 15.90), (3.9, .32, .20), "dunkelstahl")
    for x in (-1.62, -.75, .75, 1.62):
        g.box((x, -.09, 15.68), (.58, .77, .29), "anthrazit")
        g.box((x, -.11, 15.51), (.48, .64, .055), "licht")
    mesh = g.mesh("flutlichtmast")
    for x in (-152, -83, -15, 53, 145):
        for y in (33.8, 87.8):
            if y < 80 or x > -70:
                objekt(col, "lichtmast", mesh, (x, y, 0))
    root = gruppe(col, "kranschrank", (-59+8.13, 4.62, 0))
    g = Bau()
    g.box((0, .031, 1), (.80, .538, 2.0), "rackgrau", .026)
    g.box((0, -.244, 1.035), (.743, .016, 1.82), "dunkelstahl", .015)
    g.box((0, -.259, 1.035), (.724, .023, 1.80), "rackgrau", .013)
    g.box((.25, -.2785, 1.12), (.054, .043, .22), "anthrazit", .009)
    g.box((-.22, -.276, 1.71), (.17, .012, .085), "gelb", .004)
    for z in (.43, 1.57):
        g.box((-.341, -.275, z), (.046, .032, .12), "stahl", .007)
    # Elektrisches Warnzeichen direkt auf dem Typenschild, lesbar in der Kranfußansicht.
    g.teil([(-.25, -.284, 1.68), (-.19, -.284, 1.68), (-.22, -.284, 1.737)],
           [(0, 1, 2)], "anthrazit")
    g.teil([(-.23, -.285, 1.71), (-.217, -.285, 1.725), (-.22, -.285, 1.710),
            (-.211, -.285, 1.710), (-.226, -.285, 1.688), (-.223, -.285, 1.706)],
           [(0, 1, 2), (0, 2, 5), (5, 2, 3), (5, 3, 4)], "gelb")
    g.bauen(col, "rack_ip54", parent=root)
    for x, zahl in ((-116, "01"), (8, "02"), (121, "03")):
        block(col, "liegeplatztafel", (x, -.047, -.63), (3.35, .092, 1.0), "nachtblau")
        schrift(col, "liegeplatz", zahl, (x, -.097, -.61), .81, "weiss")


def hafen(col, coil, ibc):
    kai_infrastruktur(col)
    bahn(col)
    containerbruecke(col, -59, "01", 13.0, 18.4)
    containerbruecke(col, -10, "02", 9.4, 13.1)
    mobilkran(col)
    lagerhalle(col, ibc)
    leitstand(col)
    freilager(col, coil)
    ausstattung(col)


def schiffsrumpf(col, laenge, breite):
    # Spanten von Steven zu Spiegel. Der mittlere Teil bleibt oben offen.
    # Koordinaten des Bausteins beziehen sich auf die Wasserlinie des Schiffs.
    halb = breite/2
    stationen = [(-.50, .022, .64, .50), (-.482, .31, .36, .77),
                 (-.45, .70, .14, .91), (-.415, .94, .05, .99),
                 (-.395, 1, 0, 1), (.295, 1, 0, 1), (.375, .995, .02, 1),
                 (.446, .94, .10, .91), (.490, .82, .21, .69), (.50, .74, .23, .62)]
    profil = [(-1, 1.83), (-1, .24), (-.998, .12), (-.996, -.045),
              (-.968, -1.62), (-.86, -2.70), (-.68, -3),
              (.68, -3), (.86, -2.70), (.968, -1.62), (.996, -.045),
              (.998, .12), (1, .24), (1, 1.83)]
    ringe = []
    for x, w, sprung, tiefgang in stationen:
        ringe.append([(x*laenge, y*halb*w, z+sprung if z > 1 else z*tiefgang)
                      for y, z in profil])
    g = Bau()
    for k, (vorne, hinten) in enumerate(zip(ringe, ringe[1:])):
        for i in range(len(profil)-1):
            farbe = "mennige" if 3 <= i <= 9 else "rumpf"
            if i in (2, 10):
                farbe = "mennige"
            g.teil([vorne[i], vorne[i+1], hinten[i+1], hinten[i]], [(0, 1, 2, 3)], farbe)
        if k != 4:
            g.teil([vorne[0], hinten[0], hinten[-1], vorne[-1]], [(0, 1, 2, 3)], "deck")
        # Scheuerleiste knapp unter Deck, dem Schiffsprofil folgend.
        for s in (-1, 1):
            a, b = vorne[0 if s < 0 else -1], hinten[0 if s < 0 else -1]
            g.rohr((a[0], a[1], a[2]-.25), (b[0], b[1], b[2]-.25), .085, "gummi", 8)
    for idx in (0, -1):
        # Bänder über den abgestuften Spiegel führen.
        ring = ringe[idx]
        for i in range(len(profil)//2-1):
            face = [ring[i], ring[-1-i], ring[-2-i], ring[i+1]]
            g.teil(face, [(0, 1, 2, 3) if idx == 0 else (3, 2, 1, 0)],
                   "rumpf" if i < 2 else "mennige")
    g.bauen(col, "schiffsrumpf_spanten")
    a, b = -.395*laenge, .295*laenge
    mitte, weit = (a+b)/2, b-a
    innen = halb-.56
    g = Bau()
    for s in (-1, 1):
        g.box((mitte, s*(halb-.28), 1.77), (weit, .56, .12), "deck")
        g.box((mitte, s*innen, 1.42), (weit, .15, 2.38), "dunkelstahl")
        g.box((mitte, s*innen, 2.64), (weit+.1, .22, .11), "rumpf")
        gelaender(g, (b+.8, s*(halb-.30), 1.9),
                  (.435*laenge, s*(halb*.91), 2), .85, "weiss")
        gelaender(g, (-.459*laenge, s*(halb*.53), 2.13),
                  (a-.60, s*(halb-.3), 1.91), .85, "weiss")
    for x in (a, b):
        g.box((x, 0, 1.39), (.18, 2*innen, 2.45), "dunkelstahl")
        g.box((x, 0, 2.65), (.22, 2*innen+.20, .10), "rumpf")
    g.box((mitte, 0, .18), (weit, 2*innen, .22), "deck")
    g.bauen(col, "laderaum_offen")
    return a, b


def aufbauten(col, laenge, breite, fracht):
    # Achtern Wohnräume mit Fensterband, separat erhöhtes Steuerhaus mit Rundumsicht.
    x = laenge*.398
    w = breite*.79
    g = Bau()
    g.box((x, 0, 2.98), (laenge*.129, w, 2.22), "weiss", .18)
    g.box((x, 0, 4.14), (laenge*.136, w+.30, .23), "meerblau", .07)
    for s in (-1, 1):
        for k in range(6):
            xx = x+(k-2.5)*laenge*.018
            g.box((xx, s*w*.501, 3.27), (laenge*.013, .11, .76), "glas", .07)
    hoch = 7.72 if fracht == "container" else 4.68
    g.box((x-.97, 0, (hoch+4.25)/2), (4.58, w*.55, hoch-4.25), "dach", .10)
    g.box((x-.97, 0, hoch+.16), (6.34, w+.42, .32), "weiss", .12)
    g.box((x-.97, 0, hoch+.98), (5.41, w-.36, 1.47), "anthrazit", .16)
    for s in (-1, 1):
        for j in range(5):
            yy = (j-2)*(w-.85)/5
            g.box((x-.97+s*2.704, yy, hoch+1.14), (.10, (w-.85)/5-.08, 1.13), "glas", .05)
        for j in range(3):
            g.box((x-.97+(j-1)*1.62, s*(w-.35)/2, hoch+1.14),
                  (1.50, .11, 1.13), "glas", .05)
    g.box((x-.97, 0, hoch+1.79), (5.99, w+.25, .25), "weiss", .11)
    g.rohr((x-.50, 0, hoch+1.9), (x-.50, 0, hoch+4.0), .09, "stahl")
    g.box((x-.50, 0, hoch+3.96), (.24, 2.54, .15), "weiss")
    g.rohr((x+1.30, .85, hoch+1.9), (x+1.30, .85, hoch+4.35), .032, "dunkelstahl", 8)
    for s, farbe in ((-1, "seegruen"), (1, "ziegel")):
        g.box((x-.97, s*(w+.30)/2, hoch+1.82), (.53, .19, .23), farbe)
    for s in (-1, 1):
        g.rohr((x+laenge*.048, s*w*.35, 4.25), (x+laenge*.048, s*w*.35, 5.72), .22, "dunkelstahl")
    for xx, y in ((-.455*laenge, breite*.19), (.454*laenge, breite*.31)):
        for s in (-1, 1):
            for dx in (-.25, .25):
                g.rohr((xx+dx, s*y, 2.04), (xx+dx, s*y, 2.68), .15, "dunkelstahl", 12)
                g.rohr((xx+dx, s*y, 2.64), (xx+dx, s*y, 2.77), .20, "weiss", 12)
    for s in (-1, 1):
        yy = s*breite*.16
        g.box((-.435*laenge, yy, 2.07), (1.9, 1.35, .24), "dunkelstahl")
        g.rohr((-.435*laenge, yy-.58, 2.58), (-.435*laenge, yy+.58, 2.58), .42, "dunkelstahl", 20)
        for dy in (-.56, .56):
            g.rohr((-.435*laenge, yy+dy, 2.58), (-.435*laenge, yy+dy+.07, 2.58), .50, "stahl", 20)
    g.rohr((-.477*laenge, 0, 2.23), (-.477*laenge, 0, 4.22), .055, "weiss")
    # Rettungsringe auf beiden Seiten des Wohnaufbaus, vier weiße Griffbänder.
    for s in (-1, 1):
        cx, cy, cz = x+laenge*.054, s*(w*.5+.09), 2.86
        for k in range(24):
            ringe = []
            for j in (k, k+1):
                a = math.tau*j/24
                for i in range(8):
                    b = math.tau*i/8
                    r = .30+.067*math.cos(b)
                    ringe.append((cx+r*math.cos(a), cy+.067*math.sin(b), cz+r*math.sin(a)))
            g.teil(ringe, [(i, 8+i, 8+(i+1)%8, (i+1)%8)[::-1] for i in range(8)],
                   "weiss" if k%6 == 0 else "signal")
    g.bauen(col, "steuerhaus_achtern_und_deckausruestung")
    name = "WESTHAFEN" if fracht == "container" else "STAHL I"
    for s in (-1, 1):
        schrift(col, "schiffsname", name, (x, s*(w/2+.063), 2.49),
                .53, "nachtblau", winkel=0 if s < 0 else math.pi)


def binnenschiff(col):
    schiffsrumpf(col, 110, 11.4)
    aufbauten(col, 110, 11.4, "container")
    for b in range(6):
        for r in range(4):
            lagen = 2 if (b, r) in {(0, 0), (0, 1), (3, 3), (5, 2), (5, 3)} else 3
            for k in range(lagen):
                ladung(col, -36.75+12.40*b, (r-1.5)*2.49, .29+k*H,
                       415+b*15+r*3+k, geteilt=(b+2*r)%4 == 0)


def coilschiff(col, coil):
    a, b = schiffsrumpf(col, 80, 9.5)
    aufbauten(col, 80, 9.5, "coil")
    g = Bau()
    for j in range(3):
        x0 = a+1.90+j*17.3
        for r in range(3):
            y = (r-1)*2.52
            for i in range(6):
                x = x0+i*2.64
                ob = instanz(col, "schiffsladung_coil", coil, (x, y, .455))
                ob.rotation_euler.z = math.pi/2
                for dx in (-.52, .52):
                    g.box((x+dx, y, .46), (.30, 1.56, .34), "holz")
        if j < 2:
            g.box((x0+15.4, 0, .66), (.18, 8.17, .78), "dunkelstahl")
    # Lukendeckel in Parkstellung lassen Ladung und Sättel sichtbar.
    for i in range(3):
        g.box((b-2.1, 0, 2.74+i*.15), (3.75, 8.57, .14), "dach")
    g.bauen(col, "coilmulden_und_lukendeckel")


def wasser(hilfe):
    mat = lack("vorschau_fluss", "477476", .23, .28)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    coord = nodes.new("ShaderNodeTexCoord")
    skala = nodes.new("ShaderNodeVectorMath")
    skala.operation = "MULTIPLY"
    skala.inputs[1].default_value = (.68, 3.8, 1)
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.25
    noise.inputs["Detail"].default_value = 2.7
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .16
    bump.inputs["Distance"].default_value = .10
    links.new(coord.outputs["Object"], skala.inputs[0])
    links.new(skala.outputs[0], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs[0], nodes.get("Principled BSDF").inputs["Normal"])
    return block(hilfe, "vorschau_fluss", (0, 0, -1.70), (2400, 1800, .20), "vorschau_fluss", 0)


def vorschau(cols, prozent, samples, auswahl):
    hilfe = sammlung("_hilfe")
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
    scene.render.resolution_percentage = prozent
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    welt = bpy.data.worlds.new("vorschau_himmel")
    welt.use_nodes = True
    scene.world = welt
    nodes, links = welt.node_tree.nodes, welt.node_tree.links
    himmel = nodes.new("ShaderNodeTexSky")
    himmel.sky_type = "NISHITA"
    himmel.sun_elevation = math.radians(42)
    himmel.sun_rotation = math.radians(228)
    himmel.sun_disc = False
    hintergrund = nodes.get("Background")
    hintergrund.inputs["Strength"].default_value = .23
    links.new(himmel.outputs["Color"], hintergrund.inputs["Color"])
    sun_data = bpy.data.lights.new("vorschau_sonne", "SUN")
    sun_data.energy, sun_data.angle = 3.2, math.radians(3.0)
    sun = objekt(hilfe, "vorschau_sonne", sun_data)
    sun.rotation_euler = Vector((.47, .66, -.80)).to_track_quat("-Z", "Y").to_euler()
    cam_data = bpy.data.cameras.new("vorschau_kamera")
    cam_data.type, cam_data.clip_end = "ORTHO", 1800
    cam = objekt(hilfe, "vorschau_kamera", cam_data)
    scene.camera = cam
    wasser(hilfe)
    land = block(hilfe, "vorschau_land", (0, 550, -.66), (2200, 1100, 1.0), "belag", 0)
    # Die drei Sammlungen liegen in der Bibliothek jede am Ursprung. Nur für die
    # Hafenansichten werden ihre Instanzen in echte Liegepositionen gebracht.
    for col in cols:
        scene.collection.children.unlink(col)
    kai = instanz(hilfe, "vorschau_kai", cols[0], (0, 0, 0))
    schiff = instanz(hilfe, "vorschau_binnenschiff", cols[1], (-41, -9.0, -1.6))
    frachter = instanz(hilfe, "vorschau_coilschiff", cols[2], (91, -8.1, -1.6))
    views = (
        ("hafen_kai", (0, 29, 5), (-206, -335, 239), 350, "hafen"),
        ("containerbruecken", (-35, -1, 20), (-108, -116, 93), 149, "hafen"),
        ("rack_ip54", (-51.48, 4.25, 1.20), (-44.08, -3.4, 4.15), 5.9, "hafen"),
        ("binnenschiff", (0, 0, 2), (-51, -105, 56), 117, "container"),
        ("coilschiff", (0, 0, 1), (-45, -85, 65), 88, "stahl"),
        ("lagerhalle_aufschnitt", (-111, 69, 2), (-143, -6, 98), 105, "innen"),
    )
    dach = bpy.data.objects["dach_lagerhalle"]
    BILDER.mkdir(exist_ok=True)
    for name, ziel, position, breite, art in views:
        if auswahl and name not in auswahl:
            continue
        kai.hide_render = land.hide_render = art not in ("hafen", "innen")
        schiff.hide_render = art not in ("hafen", "container")
        frachter.hide_render = art not in ("hafen", "stahl")
        schiff.location = (-41, -9, -1.6) if art == "hafen" else (0, 0, -1.6)
        frachter.location = (91, -8.1, -1.6) if art == "hafen" else (0, 0, -1.6)
        for teil in dach.children_recursive:
            teil.hide_render = art == "innen"
        cam.location = position
        # Zielwerte der Einzelansichten sind auf den Vorschau-Wasserspiegel bezogen.
        cam.rotation_euler = (Vector(ziel)-cam.location).to_track_quat("-Z", "Y").to_euler()
        cam_data.ortho_scale = breite
        scene.render.filepath = str(BILDER / (name + ".png"))
        bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--nur-modell", action="store_true")
    parser.add_argument("--ansichten", nargs="+", choices=("hafen_kai", "containerbruecken", "rack_ip54",
                        "binnenschiff", "coilschiff", "lagerhalle_aufschnitt"))
    parser.add_argument("--prozent", type=int, choices=range(1, 101), default=100)
    parser.add_argument("--samples", type=int, default=32)
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    scene.world = None
    scene.render.engine = "CYCLES"
    materialien()
    coil, ibc = stahlcoil(), edelstahl_ibc()
    cols = [sammlung(n) for n in ("hafen_kai", "binnenschiff", "coilschiff")]
    hafen(cols[0], coil, ibc)
    binnenschiff(cols[1])
    coilschiff(cols[2], coil)
    bpy.ops.file.pack_all()
    bpy.context.view_layer.update()
    # Vor dem Ersetzen prüfen. Der letzte gültige Stand bleibt bei Baufehlern erhalten.
    from runpy import run_path
    run_path(str(ORDNER / "pruefen.py"))["pruefe_szene"]()
    tmp = ORDNER / f".hafen-{os.getpid()}.blend"
    result = bpy.ops.wm.save_as_mainfile(filepath=str(tmp), compress=True)
    if "FINISHED" not in result:
        raise RuntimeError("Speichern fehlgeschlagen")
    os.replace(tmp, ZIEL)
    print(f"[Hafen] Bibliothek gespeichert: {ZIEL}", flush=True)
    if not args.nur_modell:
        vorschau(cols, args.prozent, args.samples, args.ansichten)


if __name__ == "__main__":
    main()
