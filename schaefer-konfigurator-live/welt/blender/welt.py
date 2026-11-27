# =====================================================================
# SCHÄFER Produktwelt – Gesamtszene bauen (Blender 4.5, headless)
# ---------------------------------------------------------------------
# Aufruf:  Blender -b --factory-startup --python welt/blender/welt.py
# Ergebnis: welt/blender/welt.blend (nicht eingecheckt, jederzeit neu erzeugbar)
#
# Inhalt
#   1. Pfade, Hilfen
#   2. Materialien (Wiese, Wasser, Asphalt mit Markierung, Beton)
#   3. Gelände, Fluss, Straßen, Grundstücke
#   4. Bausteine laden (assets/<name>/<name>.blend) – fehlt einer: Platzhalter
#   5. Bezirke bestücken (Gebäude, Produkte, Fahrzeuge auf dem Hof)
#   6. Wald und Bäume (Geometry Nodes, Instanzen)
#   7. Verkehr (Fahrzeuge anlegen – Bewegung setzt rendern.py je Auftrag)
#   8. Licht, Himmel, Dunst, Farbmanagement
#   9. Kameras (Übersicht + je Bezirk) aus ansichten.ANSICHTEN
#  10. Speichern
# =====================================================================
import bpy
import bmesh
import math
import os
import random
import sys
from mathutils import Vector, Matrix, noise

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
import karte as K          # noqa: E402
import ansichten as A      # noqa: E402

ASSETS = os.path.join(HIER, 'assets')
ZIEL = os.environ.get('WELT_ZIEL') or os.path.join(HIER, 'welt.blend')
SCHNELL = os.environ.get('WELT_SCHNELL') == '1'   # Testlauf: weniger Bäume, gröberes Gelände


# ---------- 1. Hilfen ----------
def rauschen(a, b):
    return noise.noise(Vector((a, b, 0.37)))


def H(x, y):
    return K.hoehe(x, y, rauschen)


def sammlung(name, eltern=None):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    ziel = eltern or bpy.context.scene.collection
    if c.name not in [x.name for x in ziel.children]:
        ziel.children.link(c)
    return c


def neues_objekt(name, daten, coll):
    o = bpy.data.objects.new(name, daten)
    coll.objects.link(o)
    return o


def knoten(nt, typ, x=0, y=0, **werte):
    n = nt.nodes.new(typ)
    n.location = (x, y)
    for k, v in werte.items():
        setattr(n, k, v)
    return n


def principled(mat):
    return next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')


def farbe(hexwert):
    hexwert = hexwert.lstrip('#')
    r, g, b = (int(hexwert[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in (r, g, b)]
    return (*lin, 1.0)


def einfaches_material(name, hexwert, rau=0.6, metall=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = principled(m)
    p.inputs['Base Color'].default_value = farbe(hexwert)
    p.inputs['Roughness'].default_value = rau
    p.inputs['Metallic'].default_value = metall
    return m


# ---------- 2. Materialien ----------
def material_wiese():
    m = bpy.data.materials.new('welt_wiese')
    m.use_nodes = True
    nt = m.node_tree
    p = principled(m)
    p.inputs['Roughness'].default_value = 0.92
    p.inputs['Specular IOR Level'].default_value = 0.25
    geo = knoten(nt, 'ShaderNodeNewGeometry', -1400, 0)
    grob = knoten(nt, 'ShaderNodeTexNoise', -1150, 200)
    grob.inputs['Scale'].default_value = 0.0035
    grob.inputs['Detail'].default_value = 4
    nt.links.new(geo.outputs['Position'], grob.inputs['Vector'])
    fein = knoten(nt, 'ShaderNodeTexNoise', -1150, -100)
    fein.inputs['Scale'].default_value = 0.09
    fein.inputs['Detail'].default_value = 6
    nt.links.new(geo.outputs['Position'], fein.inputs['Vector'])
    rampe = knoten(nt, 'ShaderNodeValToRGB', -900, 200)
    el = rampe.color_ramp.elements
    el[0].position, el[0].color = 0.32, farbe('#56762f')
    el[1].position, el[1].color = 0.68, farbe('#86a24a')
    e2 = el.new(0.5)
    e2.color = farbe('#6c8a39')
    nt.links.new(grob.outputs['Fac'], rampe.inputs['Fac'])
    # Felder und Wiesen als Flickenteppich (Voronoi-Zellen, je Zelle eigene Farbe), nur im Tal
    vor = knoten(nt, 'ShaderNodeTexVoronoi', -1150, 500)
    vor.inputs['Scale'].default_value = 0.0062
    vor.inputs['Randomness'].default_value = 0.85
    nt.links.new(geo.outputs['Position'], vor.inputs['Vector'])
    feld = knoten(nt, 'ShaderNodeValToRGB', -900, 500)
    feld.color_ramp.interpolation = 'CONSTANT'
    fe = feld.color_ramp.elements
    fe[0].position, fe[0].color = 0.0, farbe('#6f8f3c')
    fe[1].position, fe[1].color = 0.82, farbe('#a8a265')
    for pos, hx in ((0.22, '#87a24c'), (0.42, '#5f8034'), (0.58, '#9bb05a'), (0.72, '#7a9a43'), (0.9, '#8c9a55')):
        e = fe.new(pos)
        e.color = farbe(hx)
    sep = knoten(nt, 'ShaderNodeSeparateColor', -1000, 650)
    nt.links.new(vor.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs[0], feld.inputs['Fac'])
    kante = knoten(nt, 'ShaderNodeTexVoronoi', -1150, 800, feature='DISTANCE_TO_EDGE')
    kante.inputs['Scale'].default_value = 0.0062
    kante.inputs['Randomness'].default_value = 0.85
    nt.links.new(geo.outputs['Position'], kante.inputs['Vector'])
    rain = knoten(nt, 'ShaderNodeMapRange', -900, 800)
    rain.inputs['From Min'].default_value = 0.0
    rain.inputs['From Max'].default_value = 0.0015
    rain.inputs['To Min'].default_value = 0.0
    rain.inputs['To Max'].default_value = 1.0
    nt.links.new(kante.outputs['Distance'], rain.inputs['Value'])
    feldmix = knoten(nt, 'ShaderNodeMix', -700, 500, data_type='RGBA')
    feldmix.inputs['B'].default_value = farbe('#66843a')
    nt.links.new(feld.outputs['Color'], feldmix.inputs['A'])
    inv = knoten(nt, 'ShaderNodeMath', -700, 800, operation='SUBTRACT')
    inv.inputs[0].default_value = 1.0
    nt.links.new(rain.outputs['Result'], inv.inputs[1])
    nt.links.new(inv.outputs[0], feldmix.inputs['Factor'])
    tal = knoten(nt, 'ShaderNodeMix', -560, 300, data_type='RGBA')
    tal.inputs['Factor'].default_value = 0.22
    nt.links.new(rampe.outputs['Color'], tal.inputs['A'])
    nt.links.new(feldmix.outputs['Result'], tal.inputs['B'])
    # Wald-Maske (Hänge dunkler, Waldboden) und Uferzone
    attr = knoten(nt, 'ShaderNodeAttribute', -900, -250, attribute_name='wald')
    wald = knoten(nt, 'ShaderNodeMix', -650, 100, data_type='RGBA', blend_type='MIX')
    wald.inputs['B'].default_value = farbe('#3b4b25')
    nt.links.new(tal.outputs['Result'], wald.inputs['A'])
    nt.links.new(attr.outputs['Fac'], wald.inputs['Factor'])
    ufer_attr = knoten(nt, 'ShaderNodeAttribute', -900, -420, attribute_name='ufer')
    ufer = knoten(nt, 'ShaderNodeMix', -420, 100, data_type='RGBA', blend_type='MIX')
    ufer.inputs['B'].default_value = farbe('#7d725a')
    nt.links.new(wald.outputs['Result'], ufer.inputs['A'])
    nt.links.new(ufer_attr.outputs['Fac'], ufer.inputs['Factor'])
    detail = knoten(nt, 'ShaderNodeMix', -220, 100, data_type='RGBA', blend_type='OVERLAY')
    detail.inputs['Factor'].default_value = 0.35
    nt.links.new(ufer.outputs['Result'], detail.inputs['A'])
    nt.links.new(fein.outputs['Color'], detail.inputs['B'])
    nt.links.new(detail.outputs['Result'], p.inputs['Base Color'])
    bump = knoten(nt, 'ShaderNodeBump', -220, -250)
    bump.inputs['Strength'].default_value = 0.25
    nt.links.new(fein.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m


def material_wasser():
    m = bpy.data.materials.new('welt_wasser')
    m.use_nodes = True
    nt = m.node_tree
    p = principled(m)
    p.inputs['Base Color'].default_value = farbe('#21404a')
    p.inputs['Roughness'].default_value = 0.035
    p.inputs['IOR'].default_value = 1.33
    geo = knoten(nt, 'ShaderNodeNewGeometry', -900, -200)
    wellen = knoten(nt, 'ShaderNodeTexNoise', -650, -200)
    wellen.inputs['Scale'].default_value = 0.18
    wellen.inputs['Detail'].default_value = 3
    nt.links.new(geo.outputs['Position'], wellen.inputs['Vector'])
    bump = knoten(nt, 'ShaderNodeBump', -350, -200)
    bump.inputs['Strength'].default_value = 0.08
    nt.links.new(wellen.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m


def material_strasse(name, linien):
    """linien: Liste (u_mitte, u_breite, gestrichelt). UV: u quer 0…1, v längs in Metern."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = principled(m)
    p.inputs['Roughness'].default_value = 0.82
    uv = knoten(nt, 'ShaderNodeUVMap', -1600, 0)
    sep = knoten(nt, 'ShaderNodeSeparateXYZ', -1400, 0)
    nt.links.new(uv.outputs['UV'], sep.inputs['Vector'])
    summe = None
    for i, (mitte, breite, strich) in enumerate(linien):
        y = 300 - i * 180
        d = knoten(nt, 'ShaderNodeMath', -1200, y, operation='SUBTRACT')
        d.inputs[1].default_value = mitte
        nt.links.new(sep.outputs['X'], d.inputs[0])
        a = knoten(nt, 'ShaderNodeMath', -1050, y, operation='ABSOLUTE')
        nt.links.new(d.outputs[0], a.inputs[0])
        lt = knoten(nt, 'ShaderNodeMath', -900, y, operation='LESS_THAN')
        lt.inputs[1].default_value = breite / 2
        nt.links.new(a.outputs[0], lt.inputs[0])
        wert = lt
        if strich:
            f = knoten(nt, 'ShaderNodeMath', -1200, y - 70, operation='DIVIDE')
            f.inputs[1].default_value = 12.0
            nt.links.new(sep.outputs['Y'], f.inputs[0])
            fr = knoten(nt, 'ShaderNodeMath', -1050, y - 70, operation='FRACT')
            nt.links.new(f.outputs[0], fr.inputs[0])
            l2 = knoten(nt, 'ShaderNodeMath', -900, y - 70, operation='LESS_THAN')
            l2.inputs[1].default_value = 0.5
            nt.links.new(fr.outputs[0], l2.inputs[0])
            mul = knoten(nt, 'ShaderNodeMath', -750, y, operation='MULTIPLY')
            nt.links.new(lt.outputs[0], mul.inputs[0])
            nt.links.new(l2.outputs[0], mul.inputs[1])
            wert = mul
        if summe is None:
            summe = wert
        else:
            mx = knoten(nt, 'ShaderNodeMath', -600, y, operation='MAXIMUM')
            nt.links.new(summe.outputs[0], mx.inputs[0])
            nt.links.new(wert.outputs[0], mx.inputs[1])
            summe = mx
    geo = knoten(nt, 'ShaderNodeNewGeometry', -900, -600)
    kies = knoten(nt, 'ShaderNodeTexNoise', -700, -600)
    kies.inputs['Scale'].default_value = 0.6
    kies.inputs['Detail'].default_value = 8
    nt.links.new(geo.outputs['Position'], kies.inputs['Vector'])
    asph = knoten(nt, 'ShaderNodeValToRGB', -450, -600)
    asph.color_ramp.elements[0].color = farbe('#36393c')
    asph.color_ramp.elements[1].color = farbe('#4a4d50')
    nt.links.new(kies.outputs['Fac'], asph.inputs['Fac'])
    mix = knoten(nt, 'ShaderNodeMix', -250, 0, data_type='RGBA')
    mix.inputs['B'].default_value = farbe('#e8e8e4')
    nt.links.new(summe.outputs[0], mix.inputs['Factor'])
    nt.links.new(asph.outputs['Color'], mix.inputs['A'])
    nt.links.new(mix.outputs['Result'], p.inputs['Base Color'])
    rau = knoten(nt, 'ShaderNodeMapRange', -250, -250)
    rau.inputs['To Min'].default_value = 0.85
    rau.inputs['To Max'].default_value = 0.55
    nt.links.new(summe.outputs[0], rau.inputs['Value'])
    nt.links.new(rau.outputs['Result'], p.inputs['Roughness'])
    return m


def material_beton(name='welt_beton', hell='#b4b2ab', dunkel='#9c9a94', fuge=6.0):
    """Betonplatten mit Fugenraster (Weltkoordinaten) und leichter Fleckigkeit."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = principled(m)
    p.inputs['Roughness'].default_value = 0.88
    geo = knoten(nt, 'ShaderNodeNewGeometry', -1300, 0)
    n = knoten(nt, 'ShaderNodeTexNoise', -1000, 200)
    n.inputs['Scale'].default_value = 0.04
    n.inputs['Detail'].default_value = 6
    nt.links.new(geo.outputs['Position'], n.inputs['Vector'])
    r = knoten(nt, 'ShaderNodeValToRGB', -750, 200)
    r.color_ramp.elements[0].color = farbe(dunkel)
    r.color_ramp.elements[1].color = farbe(hell)
    nt.links.new(n.outputs['Fac'], r.inputs['Fac'])
    sep = knoten(nt, 'ShaderNodeSeparateXYZ', -1100, -200)
    nt.links.new(geo.outputs['Position'], sep.inputs['Vector'])
    fugen = None
    for i, achse in enumerate(('X', 'Y')):
        d = knoten(nt, 'ShaderNodeMath', -900, -150 - i * 150, operation='DIVIDE')
        d.inputs[1].default_value = fuge
        nt.links.new(sep.outputs[achse], d.inputs[0])
        f = knoten(nt, 'ShaderNodeMath', -750, -150 - i * 150, operation='FRACT')
        nt.links.new(d.outputs[0], f.inputs[0])
        lt = knoten(nt, 'ShaderNodeMath', -600, -150 - i * 150, operation='LESS_THAN')
        lt.inputs[1].default_value = 0.012 * 6.0 / fuge
        nt.links.new(f.outputs[0], lt.inputs[0])
        if fugen is None:
            fugen = lt
        else:
            mx = knoten(nt, 'ShaderNodeMath', -450, -220, operation='MAXIMUM')
            nt.links.new(fugen.outputs[0], mx.inputs[0])
            nt.links.new(lt.outputs[0], mx.inputs[1])
            fugen = mx
    mix = knoten(nt, 'ShaderNodeMix', -300, 100, data_type='RGBA')
    mix.inputs['B'].default_value = farbe('#6f6e6a')
    nt.links.new(r.outputs['Color'], mix.inputs['A'])
    nt.links.new(fugen.outputs[0], mix.inputs['Factor'])
    nt.links.new(mix.outputs['Result'], p.inputs['Base Color'])
    return m


# ---------- 3. Gelände, Fluss, Straßen, Grundstücke ----------
X0, X1, Y0, Y1 = -3400, 3400, -1700, 2800


def baue_gelaende(coll, mat):
    schritt = 24.0 if SCHNELL else 11.0
    nx, ny = int((X1 - X0) / schritt) + 1, int((Y1 - Y0) / schritt) + 1
    verts, wald, ufer = [], [], []
    for j in range(ny):
        y = Y0 + j * schritt
        for i in range(nx):
            x = X0 + i * schritt
            z = H(x, y)
            verts.append((x, y, z))
            wald.append(min(1.0, K.huegel_maske(x, y) * 1.4))
            ufer.append(1.0 - K._smooth(K.FLUSS_BREITE / 2 + 2, K.FLUSS_BREITE / 2 + 14, K.fluss_abstand(x, y)) if 120 < y < 420 else 0.0)
    faces = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    me = bpy.data.meshes.new('gelaende')
    me.from_pydata(verts, [], faces)
    me.attributes.new('wald', 'FLOAT', 'POINT').data.foreach_set('value', wald)
    me.attributes.new('ufer', 'FLOAT', 'POINT').data.foreach_set('value', ufer)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(mat)
    o = neues_objekt('gelaende', me, coll)
    return o


def band(name, pkte, breite, z_auf, mat, coll, schritt=4.0, hoehe_fn=None, uv_v_skala=1.0):
    lin = K.Linie(pkte, schritt)
    verts, faces, uvs = [], [], []
    for k, (x, y) in enumerate(lin.p):
        a = lin.p[max(0, k - 1)]
        b = lin.p[min(len(lin.p) - 1, k + 1)]
        w = math.atan2(b[1] - a[1], b[0] - a[0])
        nxv, nyv = -math.sin(w), math.cos(w)
        for seite in (-1, 1):
            px, py = x + nxv * breite / 2 * seite, y + nyv * breite / 2 * seite
            z = (hoehe_fn(px, py) if hoehe_fn else H(px, py)) + z_auf
            verts.append((px, py, z))
    for k in range(len(lin.p) - 1):
        faces.append((2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    uvl = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            k, seite = vi // 2, vi % 2
            uvl.data[li].uv = (float(seite), lin.s[k] * uv_v_skala)
    me.materials.append(mat)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return neues_objekt(name, me, coll)


def strassen_hoehe(x, y):
    # über dem Fluss: Brückendeck
    if K.fluss_abstand(x, y) < K.FLUSS_BREITE / 2 + 18:
        return 1.2
    return max(H(x, y), 0.0)


def baue_landschaft():
    coll = sammlung('landschaft')
    baue_gelaende(coll, material_wiese())
    band('fluss', K.FLUSS, K.FLUSS_BREITE + 12, 0.0, material_wasser(), coll, 10.0, hoehe_fn=lambda x, y: K.WASSER_Z)
    m_ab = material_strasse('welt_strasse_autobahn', [(0.03, 0.012, False), (0.97, 0.012, False), (0.47, 0.01, False),
                                                       (0.53, 0.01, False), (0.25, 0.008, True), (0.75, 0.008, True)])
    m_st = material_strasse('welt_strasse', [(0.06, 0.02, False), (0.94, 0.02, False), (0.5, 0.016, True)])
    for name, (pkte, breite, _) in K.STRASSEN.items():
        z = {'autobahn': 0.22, 'hauptstrasse': 0.18, 'nordstrasse': 0.18}.get(name, 0.2)
        band('strasse_' + name, pkte, breite, z, m_ab if name == 'autobahn' else m_st, coll, hoehe_fn=strassen_hoehe)
        band('bankett_' + name, pkte, breite + 4, z - 0.06, einfaches_material('welt_bankett', '#8f8c80', 0.95), coll, hoehe_fn=strassen_hoehe)
    beton = material_beton()
    pflaster = material_beton('welt_pflaster', '#c8c3b8', '#b5afa3', 1.2)
    for kenn, b in K.BEZIRKE.items():
        if not b.get('belag'):
            continue
        (mx, my), (hx, hy) = b['mitte'], b['halb']
        bpy.ops.mesh.primitive_cube_add(size=1, location=(mx, my, 0.12))
        o = bpy.context.active_object
        o.name = 'grund_' + kenn
        o.scale = (hx * 2, hy * 2, 0.36)
        bpy.ops.object.transform_apply(scale=True)
        bev = o.modifiers.new('fase', 'BEVEL')
        bev.width, bev.segments = 0.3, 2
        o.data.materials.append(pflaster if b['belag'] == 'pflaster' else beton)
        for c in o.users_collection:
            c.objects.unlink(o)
        coll.objects.link(o)
    # Gestaltete Flächen: Plätze, Wege, Vorfahrten, Parkplätze (A.FLAECHEN, relativ zur Bezirksmitte)
    stoffe = {'pflaster': pflaster, 'beton': beton, 'asphalt': einfaches_material('welt_asphalt', '#4b4e51', 0.8),
              'rasen': einfaches_material('welt_rasen', '#6b8c3a', 0.95)}
    for kenn, liste in getattr(A, 'FLAECHEN', {}).items():
        (mx, my) = K.BEZIRKE[kenn]['mitte']
        for i, (x0, y0, x1, y1, stoff) in enumerate(liste):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(mx + (x0 + x1) / 2, my + (y0 + y1) / 2, 0.27 + i * 0.002))
            o = bpy.context.active_object
            o.name = f'flaeche_{kenn}_{i}'
            o.scale = (abs(x1 - x0), abs(y1 - y0), 0.1)
            bpy.ops.object.transform_apply(scale=True)
            o.data.materials.append(stoffe[stoff])
            for c in o.users_collection:
                c.objects.unlink(o)
            coll.objects.link(o)


# ---------- 4. Bausteine laden ----------
BIB = None
PLATZHALTER_MASSE = {  # Sammlung → (x, y, z) in m, nur solange der echte Baustein fehlt
    'lkw_sattelzug_it': (2.55, 16.5, 4.0), 'lkw_sattelzug_be': (2.55, 16.5, 4.0), 'lkw_sattelzug_werke': (2.55, 16.5, 3.6),
    'lkw_keg': (2.5, 10, 3.6), 'transporter': (2.0, 6.0, 2.8),
    'werk_halle': (90, 45, 14), 'stahl_service': (70, 35, 14), 'verwaltung_lochblech': (40, 16, 16), 'werk_aussen': (12, 8, 4),
    'coil': (1.3, 1.6, 1.6), 'blechpaket': (2.5, 1.25, 0.4),
    'rz_gebaeude': (60, 32, 9), 'micro_dc': (2.4, 1.4, 2.5), 'container_rz': (6.1, 2.45, 3.5),
    'keg': (0.41, 0.41, 0.6), 'keg_palette': (1.2, 0.8, 1.4), 'ibc': (1.2, 1.0, 1.35), 'ibc_stapel': (1.2, 1.0, 2.7),
    'brauerei': (70, 50, 18), 'biergarten': (20, 14, 3), 'chemiepark': (80, 60, 28),
    'fabrik': (70, 40, 9), 'klinik': (60, 30, 20), 'buero_1': (32, 20, 26), 'buero_2': (24, 18, 18), 'buero_3': (40, 16, 14),
    'wohnhaus_1': (10, 12, 9), 'wohnhaus_2': (12, 10, 10), 'wohnhaus_3': (9, 11, 8), 'wohnhaus_4': (14, 12, 11),
    'schule': (50, 25, 9), 'logistik': (90, 60, 40), 'pkw_1': (1.8, 4.5, 1.45), 'pkw_2': (1.8, 4.7, 1.5), 'pkw_3': (1.9, 4.8, 1.7),
    'pkw_4': (1.7, 3.9, 1.45), 'gabelstapler': (1.2, 2.4, 2.1), 'windrad': (6, 6, 180), 'bruecke': (14, 44, 6),
}
PLATZHALTER_FARBE = {'lkw': '#f4f4f2', 'pkw': '#9aa3ab', 'transporter': '#f4f4f2', 'baum': '#3f5a2a'}
_geladen = {}


def baustein_datei(sammlung_name):
    for ordner in sorted(os.listdir(ASSETS)) if os.path.isdir(ASSETS) else []:
        pfad = os.path.join(ASSETS, ordner, ordner + '.blend')
        if os.path.exists(pfad):
            with bpy.data.libraries.load(pfad, link=False) as (src, _):
                if sammlung_name in src.collections:
                    return pfad
    return None


def platzhalter(name):
    c = bpy.data.collections.new(name)
    BIB.children.link(c)
    gx, gy, gz = PLATZHALTER_MASSE.get(name, (4, 4, 4))
    me = bpy.data.meshes.new('ph_' + name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(gx, gy, gz), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, gz / 2), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    farbton = next((v for k, v in PLATZHALTER_FARBE.items() if name.startswith(k)), '#d8d8d4')
    me.materials.append(einfaches_material('ph_' + farbton, farbton, 0.5))
    o = bpy.data.objects.new('ph_' + name, me)
    o.modifiers.new('fase', 'BEVEL').width = min(gx, gy, gz) * 0.04
    c.objects.link(o)
    c['platzhalter'] = True
    return c


def lade(name):
    """Sammlung aus einem Baustein holen (einmal je Datei-Lauf) oder Platzhalter liefern."""
    if name in _geladen:
        return _geladen[name]
    pfad = baustein_datei(name)
    if pfad:
        with bpy.data.libraries.load(pfad, link=False) as (src, dst):
            dst.collections = [name]
        c = dst.collections[0]
        BIB.children.link(c)
        print(f'  Baustein {name} ← {os.path.relpath(pfad, HIER)}')
    else:
        c = platzhalter(name)
        print(f'  Platzhalter {name}')
    _geladen[name] = c
    return c


def instanz(name, ort, dreh_grad=0.0, coll=None, skala=1.0, objname=None):
    c = lade(name)
    e = bpy.data.objects.new(objname or f'i_{name}', None)
    e.instance_type = 'COLLECTION'
    e.instance_collection = c
    e.location = ort
    e.rotation_euler = (0, 0, math.radians(dreh_grad))
    e.scale = (skala, skala, skala)
    e.empty_display_size = 2
    (coll or bpy.context.scene.collection).objects.link(e)
    return e


def echte_kopie(name, ort, dreh_grad, coll, praefix):
    """Volle Kopie mit eigenen Objekten (geteilte Netze) – für animierte Dächer, Türen, Lüfter."""
    c = lade(name)
    wurzel = bpy.data.objects.new(f'{praefix}_{name}', None)
    wurzel.location = ort
    wurzel.rotation_euler = (0, 0, math.radians(dreh_grad))
    coll.objects.link(wurzel)
    zuordnung = {}
    for o in c.all_objects:
        n = o.copy()
        n.name = f'{praefix}__{o.name}'
        zuordnung[o] = n
        coll.objects.link(n)
    for alt, neu in zuordnung.items():
        if alt.parent in zuordnung:
            neu.parent = zuordnung[alt.parent]
        else:
            neu.parent = wurzel
            neu.matrix_parent_inverse = Matrix.Identity(4)
    return wurzel


# ---------- 5. Bezirke bestücken ----------
def bezirk_ort(kenn, dx, dy, z=0.30):
    (mx, my) = K.BEZIRKE[kenn]['mitte']
    return (mx + dx, my + dy, z)


def bestuecke_bezirke():
    for kenn, liste in A.BESTUECKUNG.items():
        coll = sammlung('bezirk_' + kenn)
        for eintrag in liste:
            name, dx, dy, dreh = eintrag[:4]
            opt = eintrag[4] if len(eintrag) > 4 else {}
            ort = bezirk_ort(kenn, dx, dy, opt.get('z', 0.30))
            if opt.get('echt'):
                echte_kopie(name, ort, dreh, coll, f'{kenn}_{opt.get("id", name)}')
            else:
                instanz(name, ort, dreh, coll, opt.get('skala', 1.0), f'{kenn}_{opt.get("id", name)}')
    # Wohnsiedlungen: locker gestreut, Nachbarn ähnlich ausgerichtet (Rauschfeld), zum Rand hin dünner
    coll = sammlung('wohngebiete')
    rnd = random.Random(7)
    gesetzt = []
    for (x0, y0, x1, y1) in A.WOHNGEBIETE:
        mx, my, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
        for _ in range(int((x1 - x0) * (y1 - y0) / 420)):
            x, y = rnd.uniform(x0, x1), rnd.uniform(y0, y1)
            rand = ((x - mx) / rx) ** 2 + ((y - my) / ry) ** 2
            if rand > 1 or rnd.random() < rand * 0.8:
                continue
            if any((x - a) ** 2 + (y - b) ** 2 < 21 ** 2 for a, b in gesetzt):
                continue
            if K.im_bezirk(x, y, 14) or K.strassen_abstand(x, y) < 10 or K.fluss_abstand(x, y) < 45 or K.huegel_maske(x, y) > 0.5:
                continue
            gesetzt.append((x, y))
            ausrichtung = round(rauschen(x / 180.0, y / 180.0 + 5) * 2) * 90 + rauschen(x / 90.0 - 3, y / 90.0) * 25
            instanz(f'wohnhaus_{rnd.randint(1, 4)}', (x, y, H(x, y) - 0.2), ausrichtung + rnd.uniform(-5, 5), coll)
    print(f'  Wohnhäuser: {len(gesetzt)}')
    # Innenstadt und Gewerbe
    coll = sammlung('stadtbild')
    for name, x, y, dreh in A.STADTBILD:
        instanz(name, (x, y, H(x, y) + 0.05), dreh, coll)
    # Menschen auf den Grundstücken (Maßstab und Leben), nur auf freien Flächen nahe dem Rand
    coll = sammlung('menschen')
    rnd = random.Random(23)
    for i in range(A.MENSCHEN):
        kenn = rnd.choice([k for k in K.BEZIRKE if k != 'logistik'])
        (mx, my), (hx, hy) = K.BEZIRKE[kenn]['mitte'], K.BEZIRKE[kenn]['halb']
        x, y = mx + rnd.uniform(-hx, hx) * 0.92, my - hy + rnd.uniform(3, 14)
        instanz(f'mensch_{rnd.randint(1, 6)}', (x, y, 0.3), rnd.uniform(0, 360), coll)
    # Windpark auf den Hügeln
    coll = sammlung('windpark')
    for i, (x, y) in enumerate(K.WINDPARK):
        echte_kopie('windrad', (x, y, H(x, y)), 200 + i * 7, coll, f'wind{i}')
    # Brücken an den Flussquerungen
    coll = sammlung('bruecken')
    for name in ('west', 'ost'):
        lin = K.Linie(K.STRASSEN[name][0])
        best = min(range(0, int(lin.L), 4), key=lambda s: K.fluss_abstand(*lin.an(s)[0]))
        (x, y), w = lin.an(best)
        instanz('bruecke', (x, y, 0.0), math.degrees(w) - 90, coll)


# ---------- 6. Wald ----------
BAUM_TYPEN = ['baum_buche_1', 'baum_buche_2', 'baum_buche_3', 'baum_fichte_1', 'baum_fichte_2', 'baum_fichte_3']


def baum_platzhalter(name):
    c = bpy.data.collections.new(name)
    BIB.children.link(c)
    fichte = 'fichte' in name
    h = 22 if fichte else 15
    if fichte:
        bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=3.2, depth=h * 0.85, location=(0, 0, h * 0.85 / 2 + h * 0.15))
    else:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=4.5, location=(0, 0, h - 5))
    o = bpy.context.active_object
    o.name = 'ph_' + name
    o.data.materials.append(einfaches_material('ph_laub' if not fichte else 'ph_nadel', '#4d6b2e' if not fichte else '#2f4524', 0.9))
    for x in o.users_collection:
        x.objects.unlink(o)
    c.objects.link(o)
    _geladen[name] = c
    return c


def baue_wald():
    bib = bpy.data.collections.new('baeume_bib')
    BIB.children.link(bib)
    for t in BAUM_TYPEN:
        c = lade(t) if baustein_datei(t) else baum_platzhalter(t)
        if c.name not in [x.name for x in bib.children]:
            if c.name in [x.name for x in BIB.children]:
                BIB.children.unlink(c)
            bib.children.link(c)
    # Sperrraster (20 m Zellen) für Straßen, Fluss, Bezirke
    zelle = 10.0
    gesperrt = set()

    def sperre_linie(pkte, radius):
        lin = K.Linie(pkte, 4.0)
        r = int(math.ceil(radius / zelle))
        for (x, y) in lin.p:
            cx, cy = int(x // zelle), int(y // zelle)
            for i in range(-r, r + 1):
                for j in range(-r, r + 1):
                    gesperrt.add((cx + i, cy + j))
    for name, (pkte, breite, _) in K.STRASSEN.items():
        sperre_linie(pkte, breite / 2 + 7)
    sperre_linie(K.FLUSS, K.FLUSS_BREITE / 2 + 14)
    rnd = random.Random(11)
    pts, typ, skala, dreh = [], [], [], []
    abstand = 13.0 if SCHNELL else 7.5
    y = Y0
    while y < Y1:
        x = X0
        while x < X1:
            px, py = x + rnd.uniform(-3, 3), y + rnd.uniform(-3, 3)
            x += abstand
            if (int(px // zelle), int(py // zelle)) in gesperrt or K.im_bezirk(px, py, 22):
                continue
            if any(math.hypot(px - wx, py - wy) < 35 for wx, wy in K.WINDPARK):
                continue
            if any(x0 - 6 < px < x1 + 6 and y0 - 6 < py < y1 + 6 for (x0, y0, x1, y1) in A.WOHNGEBIETE):
                if rnd.random() > 0.05:
                    continue
            m = K.huegel_maske(px, py)
            hain = rauschen(px / 170.0 + 40, py / 170.0)
            p = 0.92 * K._smooth(0.12, 0.45, m) + (0.75 if hain > 0.32 else 0.0) * (1 - m)
            # Lichtungen am Hang
            if m > 0.3 and rauschen(px / 300.0 - 7, py / 300.0 + 3) > 0.38:
                p *= 0.15
            if rnd.random() > p:
                continue
            nadel = m > 0.35 and rnd.random() < 0.72 or (m <= 0.35 and rnd.random() < 0.2)
            t = (3 if nadel else 0) + rnd.randint(0, 2)
            pts.append((px, py, H(px, py) - 0.3))
            typ.append(t)
            skala.append(rnd.uniform(0.78, 1.22))
            dreh.append(rnd.uniform(0, math.tau))
        y += abstand
    me = bpy.data.meshes.new('baum_punkte')
    me.from_pydata(pts, [], [])
    me.attributes.new('typ', 'INT', 'POINT').data.foreach_set('value', typ)
    me.attributes.new('skala', 'FLOAT', 'POINT').data.foreach_set('value', skala)
    me.attributes.new('drehung', 'FLOAT', 'POINT').data.foreach_set('value', dreh)
    o = neues_objekt('wald', me, sammlung('landschaft'))
    gn = bpy.data.node_groups.new('wald_instanzen', 'GeometryNodeTree')
    gn.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    gn.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    ein = knoten(gn, 'NodeGroupInput', -800, 0)
    aus = knoten(gn, 'NodeGroupOutput', 400, 0)
    ci = knoten(gn, 'GeometryNodeCollectionInfo', -500, -200)
    ci.inputs['Collection'].default_value = bib
    ci.inputs['Separate Children'].default_value = True
    ci.inputs['Reset Children'].default_value = True
    iop = knoten(gn, 'GeometryNodeInstanceOnPoints', 100, 0)
    iop.inputs['Pick Instance'].default_value = True
    at_t = knoten(gn, 'GeometryNodeInputNamedAttribute', -500, -450, data_type='INT')
    at_t.inputs['Name'].default_value = 'typ'
    at_s = knoten(gn, 'GeometryNodeInputNamedAttribute', -500, -600, data_type='FLOAT')
    at_s.inputs['Name'].default_value = 'skala'
    at_r = knoten(gn, 'GeometryNodeInputNamedAttribute', -500, -750, data_type='FLOAT')
    at_r.inputs['Name'].default_value = 'drehung'
    kom = knoten(gn, 'ShaderNodeCombineXYZ', -250, -750)
    gn.links.new(at_r.outputs['Attribute'], kom.inputs['Z'])
    gn.links.new(ein.outputs[0], iop.inputs['Points'])
    gn.links.new(ci.outputs['Instances'], iop.inputs['Instance'])
    gn.links.new(at_t.outputs['Attribute'], iop.inputs['Instance Index'])
    gn.links.new(at_s.outputs['Attribute'], iop.inputs['Scale'])
    gn.links.new(kom.outputs['Vector'], iop.inputs['Rotation'])
    gn.links.new(iop.outputs['Instances'], aus.inputs[0])
    mod = o.modifiers.new('wald', 'NODES')
    mod.node_group = gn
    print(f'  Wald: {len(pts)} Bäume')


# ---------- 7. Verkehr ----------
def baue_verkehr():
    coll = sammlung('verkehr')
    for fz in K.fahrzeuge():
        e = instanz(fz['sammlung'], (0, 0, 0), 0, coll, objname=fz['name'])
        e['fahrzeug'] = True


# ---------- 8. Licht, Himmel, Dunst ----------
def baue_licht():
    sc = bpy.context.scene
    welt = bpy.data.worlds.new('welt_himmel')
    sc.world = welt
    welt.use_nodes = True
    nt = welt.node_tree
    bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
    sky = knoten(nt, 'ShaderNodeTexSky', -400, 0)
    for typ in ('NISHITA', 'SINGLE_SCATTERING', 'PREETHAM'):
        try:
            sky.sky_type = typ
            break
        except TypeError:
            continue
    for attr, wert in (('sun_disc', False), ('sun_elevation', math.radians(A.SONNE_HOEHE)), ('sun_rotation', math.radians(A.SONNE_DREHUNG)),
                       ('altitude', 400.0), ('air_density', 1.0), ('dust_density', 1.6), ('ozone_density', 1.0)):
        if hasattr(sky, attr):
            setattr(sky, attr, wert)
    nt.links.new(sky.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = A.HIMMEL_STAERKE
    welt.mist_settings.start = 350
    welt.mist_settings.depth = 6500
    welt.mist_settings.falloff = 'QUADRATIC'
    sonne = bpy.data.lights.new('sonne', 'SUN')
    sonne.energy = A.SONNE_STAERKE
    sonne.angle = math.radians(0.8)
    sonne.color = (1.0, 0.955, 0.9)
    o = neues_objekt('sonne', sonne, sc.collection)
    # Sonne von Südwesten (hinter der Kamera links), Schatten fallen nach Nordosten
    az = math.radians(A.SONNE_DREHUNG)
    el = math.radians(A.SONNE_HOEHE)
    richtung = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
    o.rotation_euler = richtung.to_track_quat('Z', 'Y').to_euler()
    # Farbmanagement und Render-Grundwerte
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'GPU'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
    except Exception as e:  # noqa: BLE001
        print('  GPU nicht verfügbar:', e)
    try:
        sc.view_settings.view_transform = 'AgX'
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        pass
    sc.view_settings.exposure = A.BELICHTUNG
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 6
    sc.cycles.transparent_max_bounces = 16
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.render.film_transparent = False
    sc.render.fps = K.FPS
    sc.view_layers[0].use_pass_mist = True
    # Dunst: Ferne leicht ins Himmelblau mischen (Luftperspektive)
    sc.use_nodes = True
    ct = sc.node_tree
    for n in list(ct.nodes):
        ct.nodes.remove(n)
    rl = knoten(ct, 'CompositorNodeRLayers', -500, 0)
    fak = knoten(ct, 'CompositorNodeMath', -250, -200, operation='MULTIPLY')
    fak.inputs[1].default_value = A.DUNST
    ct.links.new(rl.outputs['Mist'], fak.inputs[0])
    mix = knoten(ct, 'CompositorNodeMixRGB', 0, 0)
    mix.inputs[2].default_value = farbe(A.DUNST_FARBE)
    ct.links.new(fak.outputs[0], mix.inputs[0])
    ct.links.new(rl.outputs['Image'], mix.inputs[1])
    comp = knoten(ct, 'CompositorNodeComposite', 250, 0)
    ct.links.new(mix.outputs['Image'], comp.inputs['Image'])


# ---------- 9. Kameras ----------
def kamera_pose(ziel, azimut, neigung, entfernung):
    az, ne = math.radians(azimut), math.radians(neigung)
    zx, zy, zz = ziel
    pos = Vector((zx - math.sin(az) * math.cos(ne) * entfernung, zy - math.cos(az) * math.cos(ne) * entfernung, zz + math.sin(ne) * entfernung))
    rot = (Vector(ziel) - pos).to_track_quat('-Z', 'Y').to_euler()
    return pos, rot


def baue_kameras():
    coll = sammlung('kameras')
    for kenn, a in A.ANSICHTEN.items():
        cam = bpy.data.cameras.new('kam_' + kenn)
        cam.lens = a['brennweite']
        cam.sensor_width = 36
        cam.clip_start = 1.0
        cam.clip_end = 12000
        o = neues_objekt('kam_' + kenn, cam, coll)
        o.location, o.rotation_euler = kamera_pose(a['ziel'], a['azimut'], a['neigung'], a['entfernung'])
        if kenn == 'uebersicht':
            bpy.context.scene.camera = o


# ---------- 10. Ablauf ----------
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global BIB
    BIB = bpy.data.collections.new('_bib')
    bpy.context.scene.collection.children.link(BIB)
    print('Produktwelt: Landschaft …')
    baue_landschaft()
    print('Produktwelt: Bezirke …')
    bestuecke_bezirke()
    print('Produktwelt: Wald …')
    baue_wald()
    print('Produktwelt: Verkehr …')
    baue_verkehr()
    baue_licht()
    baue_kameras()
    # Bibliothek aus der Ansichtsebene nehmen (Instanzen rendern trotzdem)
    lc = bpy.context.view_layer.layer_collection.children.get('_bib')
    if lc:
        lc.exclude = True
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = 2560, 1440
    bpy.ops.file.pack_all() if any(i.filepath for i in bpy.data.images) else None
    bpy.ops.wm.save_as_mainfile(filepath=ZIEL, compress=True)
    print('Gespeichert:', ZIEL)


if __name__ == '__main__':
    main()
