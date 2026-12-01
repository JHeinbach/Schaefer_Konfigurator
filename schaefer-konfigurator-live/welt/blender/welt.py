# =====================================================================
# SCHÄFER Produktwelt – Gesamtszene bauen (Blender 4.5, headless)
# ---------------------------------------------------------------------
# Aufruf:  Blender -b --factory-startup --python welt/blender/welt.py
# Ergebnis: welt/blender/welt.blend (nicht eingecheckt, jederzeit neu erzeugbar)
#
# Inhalt
#   1. Pfade, Hilfen
#   2. Materialien (Wiese, Wasser, Asphalt mit Markierung, Beton)
#   3. Gelände, Fluss, Straßen, Grundstücke (Ufer-Quartier, Allee und Brücken: quartier.py, Stadtmitte: stadtmitte.py,
#      Wasser: wasser.py)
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
sys.path.insert(0, os.path.join(HIER, 'assets', 'polyhaven'))
import pbr                 # noqa: E402  Fotomaterialien (Poly Haven, CC0)
import quartier            # noqa: E402  Ufer-Quartier, Allee, Brücken, Kai (Ausbau 11/2026)
import stadtmitte          # noqa: E402  Stadtmitte am Nordufer: Bogenbrücke, Kreisel, Alleen (Ausbau 11/2026)
try:
    import wasser as wasser_mod   # noqa: E402  fließendes Wasser (Flow-Map, nahtlos in SCHLEIFE_S)
except ImportError:
    wasser_mod = None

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
def foto(nt, kennung, karte, x, y, groesse=None, koord='Object', vektor=None):
    """Bildknoten einer Poly-Haven-Karte (Box-Projektion, Maßstab in Metern) oder None, wenn nicht geladen."""
    img = pbr._bild(kennung, karte)
    if img is None:
        return None
    if vektor is None:
        tc = knoten(nt, 'ShaderNodeTexCoord', x - 400, y)
        mp = knoten(nt, 'ShaderNodeMapping', x - 200, y)
        g = groesse or pbr.GROESSE.get(kennung, 2.5)
        mp.inputs['Scale'].default_value = (1 / g, 1 / g, 1 / g)
        nt.links.new(tc.outputs[koord], mp.inputs['Vector'])
        vektor = mp.outputs['Vector']
    t = knoten(nt, 'ShaderNodeTexImage', x, y)
    t.image = img
    t.projection = 'BOX'
    t.projection_blend = 0.3
    nt.links.new(vektor, t.inputs['Vector'])
    return t


def foto_normal(nt, kennung, x, y, staerke=1.0, groesse=None):
    t = foto(nt, kennung, 'nor', x, y, groesse)
    if t is None:
        return None
    nm = knoten(nt, 'ShaderNodeNormalMap', x + 300, y)
    nm.inputs['Strength'].default_value = staerke
    nt.links.new(t.outputs['Color'], nm.inputs['Color'])
    return nm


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
    el[0].position, el[0].color = 0.32, farbe('#5b7e37')
    el[1].position, el[1].color = 0.68, farbe('#88a554')
    e2 = el.new(0.5)
    e2.color = farbe('#6c8f43')
    nt.links.new(grob.outputs['Fac'], rampe.inputs['Fac'])
    # Felder und Wiesen als Flickenteppich (Voronoi-Zellen, je Zelle eigene Farbe), nur im Tal
    vor = knoten(nt, 'ShaderNodeTexVoronoi', -1150, 500)
    vor.inputs['Scale'].default_value = 0.0062
    vor.inputs['Randomness'].default_value = 0.85
    nt.links.new(geo.outputs['Position'], vor.inputs['Vector'])
    feld = knoten(nt, 'ShaderNodeValToRGB', -900, 500)
    feld.color_ramp.interpolation = 'CONSTANT'
    fe = feld.color_ramp.elements
    fe[0].position, fe[0].color = 0.0, farbe('#5f8239')
    fe[1].position, fe[1].color = 0.82, farbe('#b9ab78')
    for pos, hx in ((0.22, '#7f9450'), (0.42, '#5a7535'), (0.58, '#94a160'), (0.72, '#728c47'), (0.9, '#a39a6a')):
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
    tal.inputs['Factor'].default_value = 0.5      # Felder deutlich sichtbar (keine kahlen Einheitswiesen)
    nt.links.new(rampe.outputs['Color'], tal.inputs['A'])
    nt.links.new(feldmix.outputs['Result'], tal.inputs['B'])
    # Fotodetail: echter Rasen über den großflächigen Farben (Overlay hält die Grundfarbe)
    gras = foto(nt, 'leafy_grass', 'diff', -900, -700)
    gras2 = foto(nt, 'grass_ground', 'diff', -900, -1000)
    basis = tal.outputs['Result']
    if gras:
        if gras2:
            wahl = knoten(nt, 'ShaderNodeMapRange', -650, -850)
            wahl.inputs['From Min'].default_value, wahl.inputs['From Max'].default_value = 0.45, 0.55
            nt.links.new(grob.outputs['Fac'], wahl.inputs['Value'])
            gmix = knoten(nt, 'ShaderNodeMix', -500, -800, data_type='RGBA')
            nt.links.new(wahl.outputs['Result'], gmix.inputs['Factor'])
            nt.links.new(gras.outputs['Color'], gmix.inputs['A'])
            nt.links.new(gras2.outputs['Color'], gmix.inputs['B'])
            gras_aus = gmix.outputs['Result']
        else:
            gras_aus = gras.outputs['Color']
        ov = knoten(nt, 'ShaderNodeMix', -350, 300, data_type='RGBA', blend_type='OVERLAY')
        ov.inputs['Factor'].default_value = 0.72
        nt.links.new(basis, ov.inputs['A'])
        nt.links.new(gras_aus, ov.inputs['B'])
        ruhig = knoten(nt, 'ShaderNodeHueSaturation', -250, 300)
        ruhig.inputs['Saturation'].default_value = 0.82
        ruhig.inputs['Value'].default_value = 0.97
        nt.links.new(ov.outputs['Result'], ruhig.inputs['Color'])
        basis = ruhig.outputs['Color']
    # Wald-Maske (Hänge: echter Waldboden) und Uferzone (echter Sand)
    attr = knoten(nt, 'ShaderNodeAttribute', -900, -250, attribute_name='wald')
    wald = knoten(nt, 'ShaderNodeMix', -200, 100, data_type='RGBA', blend_type='MIX')
    boden = foto(nt, 'forest_floor', 'diff', -650, -1200)
    if boden:
        bmix = knoten(nt, 'ShaderNodeMix', -350, -1200, data_type='RGBA', blend_type='OVERLAY')
        bmix.inputs['Factor'].default_value = 0.8
        bmix.inputs['A'].default_value = farbe('#43592a')
        nt.links.new(boden.outputs['Color'], bmix.inputs['B'])
        nt.links.new(bmix.outputs['Result'], wald.inputs['B'])
    else:
        wald.inputs['B'].default_value = farbe('#43592a')
    nt.links.new(basis, wald.inputs['A'])
    nt.links.new(attr.outputs['Fac'], wald.inputs['Factor'])
    ufer_attr = knoten(nt, 'ShaderNodeAttribute', -900, -420, attribute_name='ufer')
    ufer = knoten(nt, 'ShaderNodeMix', -50, 100, data_type='RGBA', blend_type='MIX')
    sand = foto(nt, 'coast_sand_01', 'diff', -650, -1500)
    if sand:
        nt.links.new(sand.outputs['Color'], ufer.inputs['B'])
    else:
        ufer.inputs['B'].default_value = farbe('#d8cba6')
    nt.links.new(wald.outputs['Result'], ufer.inputs['A'])
    nt.links.new(ufer_attr.outputs['Fac'], ufer.inputs['Factor'])
    # Stadtboden: dichte Viertel bekommen gepflasterte Höfe und Plätze, Kies, dazwischen Gartenflecken
    stadt_aus = ufer.outputs['Result']
    st_attr = knoten(nt, 'ShaderNodeAttribute', -900, -2100, attribute_name='stadt')
    hell = foto(nt, 'concrete_pavement', 'diff', -900, -2400)
    kopf = foto(nt, 'cobblestone_floor_08', 'diff', -900, -2700)
    kies = foto(nt, 'gravel_ground_01', 'diff', -900, -3000)
    if hell and kopf and kies:
        geo2 = knoten(nt, 'ShaderNodeNewGeometry', -1400, -2900)
        hof = knoten(nt, 'ShaderNodeTexVoronoi', -1150, -2900)     # je Hof eine Belagsart
        hof.inputs['Scale'].default_value = 0.035
        nt.links.new(geo2.outputs['Position'], hof.inputs['Vector'])
        hsep = knoten(nt, 'ShaderNodeSeparateColor', -1000, -2900)
        nt.links.new(hof.outputs['Color'], hsep.inputs['Color'])
        w1 = knoten(nt, 'ShaderNodeMath', -800, -2850, operation='GREATER_THAN')
        w1.inputs[1].default_value = 0.45
        nt.links.new(hsep.outputs[0], w1.inputs[0])
        w2 = knoten(nt, 'ShaderNodeMath', -800, -3000, operation='GREATER_THAN')
        w2.inputs[1].default_value = 0.8
        nt.links.new(hsep.outputs[0], w2.inputs[0])
        b1 = knoten(nt, 'ShaderNodeMix', -600, -2500, data_type='RGBA')
        nt.links.new(w1.outputs[0], b1.inputs['Factor'])
        nt.links.new(hell.outputs['Color'], b1.inputs['A'])
        nt.links.new(kopf.outputs['Color'], b1.inputs['B'])
        b2 = knoten(nt, 'ShaderNodeMix', -450, -2600, data_type='RGBA')
        nt.links.new(w2.outputs[0], b2.inputs['Factor'])
        nt.links.new(b1.outputs['Result'], b2.inputs['A'])
        nt.links.new(kies.outputs['Color'], b2.inputs['B'])
        grau = knoten(nt, 'ShaderNodeHueSaturation', -300, -2600)
        grau.inputs['Saturation'].default_value = 0.45
        grau.inputs['Value'].default_value = 0.82
        nt.links.new(b2.outputs['Result'], grau.inputs['Color'])
        # Gartenflecken: Rauschen entscheidet, wo trotz Stadt Grün bleibt (Innenhofgärten, Beete)
        garten = knoten(nt, 'ShaderNodeTexVoronoi', -1150, -3300)    # Parzellen: je Zelle Garten oder Pflaster
        garten.inputs['Scale'].default_value = 0.055
        garten.inputs['Randomness'].default_value = 0.7
        nt.links.new(geo2.outputs['Position'], garten.inputs['Vector'])
        gsep = knoten(nt, 'ShaderNodeSeparateColor', -1000, -3300)
        nt.links.new(garten.outputs['Color'], gsep.inputs['Color'])
        gstufe = knoten(nt, 'ShaderNodeMath', -850, -3300, operation='LESS_THAN')
        gstufe.inputs[1].default_value = 0.55                          # 55 % Pflaster, 45 % Garten
        nt.links.new(gsep.outputs[1], gstufe.inputs[0])
        anteil = knoten(nt, 'ShaderNodeMath', -650, -3200, operation='MULTIPLY')
        nt.links.new(st_attr.outputs['Fac'], anteil.inputs[0])
        nt.links.new(gstufe.outputs[0], anteil.inputs[1])
        smix = knoten(nt, 'ShaderNodeMix', 100, 100, data_type='RGBA')
        nt.links.new(anteil.outputs[0], smix.inputs['Factor'])
        nt.links.new(ufer.outputs['Result'], smix.inputs['A'])
        nt.links.new(grau.outputs['Color'], smix.inputs['B'])
        stadt_aus = smix.outputs['Result']
        # Pflaster ist glatter als Rasen
        rau = knoten(nt, 'ShaderNodeMapRange', 100, -150)
        rau.inputs['To Min'].default_value, rau.inputs['To Max'].default_value = 0.92, 0.7
        nt.links.new(anteil.outputs[0], rau.inputs['Value'])
        nt.links.new(rau.outputs['Result'], p.inputs['Roughness'])
    nt.links.new(stadt_aus, p.inputs['Base Color'])
    nm = foto_normal(nt, 'leafy_grass', -400, -1800, 0.7)
    if nm:
        nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
    else:
        bump = knoten(nt, 'ShaderNodeBump', -220, -250)
        bump.inputs['Strength'].default_value = 0.25
        nt.links.new(fein.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m


def material_wasser():
    """Wasser: dunkles, klares Blaugrün, spiegelt den Himmel; Wind- und Kräuselwellen als Normalen."""
    m = bpy.data.materials.new('welt_wasser')
    m.use_nodes = True
    nt = m.node_tree
    p = principled(m)
    p.inputs['Base Color'].default_value = farbe('#123036')
    p.inputs['Roughness'].default_value = 0.025
    p.inputs['IOR'].default_value = 1.333
    if 'Specular IOR Level' in p.inputs:
        p.inputs['Specular IOR Level'].default_value = 0.6
    geo = knoten(nt, 'ShaderNodeNewGeometry', -1300, -200)
    # Farbe: leicht fleckig (Tiefe, Strömung)
    fl = knoten(nt, 'ShaderNodeTexNoise', -1000, 250)
    fl.inputs['Scale'].default_value = 0.006
    fl.inputs['Detail'].default_value = 3
    nt.links.new(geo.outputs['Position'], fl.inputs['Vector'])
    fr = knoten(nt, 'ShaderNodeValToRGB', -750, 250)
    fr.color_ramp.elements[0].color = farbe('#0d262c')
    fr.color_ramp.elements[1].color = farbe('#1d4a4e')
    nt.links.new(fl.outputs['Fac'], fr.inputs['Fac'])
    nt.links.new(fr.outputs['Color'], p.inputs['Base Color'])
    # Wellen: lange Windwellen (verzerrte Wellentextur) + Kräuselung
    verz = knoten(nt, 'ShaderNodeTexNoise', -1000, -500)
    verz.inputs['Scale'].default_value = 0.02
    verz.inputs['Detail'].default_value = 2
    nt.links.new(geo.outputs['Position'], verz.inputs['Vector'])
    addv = knoten(nt, 'ShaderNodeVectorMath', -800, -400, operation='MULTIPLY_ADD')
    addv.inputs[1].default_value = (9.0, 9.0, 9.0)
    nt.links.new(verz.outputs['Color'], addv.inputs[0])
    nt.links.new(geo.outputs['Position'], addv.inputs[2])
    welle = knoten(nt, 'ShaderNodeTexWave', -600, -400)
    welle.inputs['Scale'].default_value = 0.11
    welle.inputs['Distortion'].default_value = 3.0
    welle.inputs['Detail'].default_value = 4.0
    nt.links.new(addv.outputs['Vector'], welle.inputs['Vector'])
    kraus = knoten(nt, 'ShaderNodeTexNoise', -600, -700)
    kraus.inputs['Scale'].default_value = 0.9
    kraus.inputs['Detail'].default_value = 6
    nt.links.new(geo.outputs['Position'], kraus.inputs['Vector'])
    summe = knoten(nt, 'ShaderNodeMath', -400, -500, operation='MULTIPLY_ADD')
    summe.inputs[1].default_value = 0.35
    nt.links.new(kraus.outputs['Fac'], summe.inputs[0])
    nt.links.new(welle.outputs['Fac'], summe.inputs[2])
    bump = knoten(nt, 'ShaderNodeBump', -200, -500)
    bump.inputs['Strength'].default_value = 0.12
    bump.inputs['Distance'].default_value = 0.4
    nt.links.new(summe.outputs[0], bump.inputs['Height'])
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
    asph_aus = asph.outputs['Color']
    gross = foto(nt, 'aerial_asphalt_01', 'diff', -700, -900)
    klein = foto(nt, 'asphalt_02', 'diff', -700, -1200)
    if gross and klein:
        am = knoten(nt, 'ShaderNodeMix', -450, -1000, data_type='RGBA', blend_type='OVERLAY')
        am.inputs['Factor'].default_value = 0.6
        nt.links.new(gross.outputs['Color'], am.inputs['A'])
        nt.links.new(klein.outputs['Color'], am.inputs['B'])
        dunkler = knoten(nt, 'ShaderNodeMix', -300, -1000, data_type='RGBA', blend_type='MULTIPLY')
        dunkler.inputs['Factor'].default_value = 1.0
        dunkler.inputs['B'].default_value = farbe('#9a9a9a')
        nt.links.new(am.outputs['Result'], dunkler.inputs['A'])
        asph_aus = dunkler.outputs['Result']
        nm = foto_normal(nt, 'asphalt_02', -450, -1400, 0.6)
        if nm:
            nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
    mix = knoten(nt, 'ShaderNodeMix', -250, 0, data_type='RGBA')
    mix.inputs['B'].default_value = farbe('#e3e3de')
    nt.links.new(summe.outputs[0], mix.inputs['Factor'])
    nt.links.new(asph_aus, mix.inputs['A'])
    nt.links.new(mix.outputs['Result'], p.inputs['Base Color'])
    rau = knoten(nt, 'ShaderNodeMapRange', -250, -250)
    rau.inputs['To Min'].default_value = 0.85
    rau.inputs['To Max'].default_value = 0.55
    nt.links.new(summe.outputs[0], rau.inputs['Value'])
    nt.links.new(rau.outputs['Result'], p.inputs['Roughness'])
    return m


def material_beton(name='welt_beton', hell='#b4b2ab', dunkel='#9c9a94', fuge=6.0, foto_kennung=None, foto_groesse=None):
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
    kennung = foto_kennung or 'concrete_floor_01'
    t = foto(nt, kennung, 'diff', -750, 500, groesse=foto_groesse, koord='Object')
    if t:
        ov = knoten(nt, 'ShaderNodeMix', -500, 300, data_type='RGBA', blend_type='OVERLAY')
        ov.inputs['Factor'].default_value = 0.9
        nt.links.new(r.outputs['Color'], ov.inputs['A'])
        nt.links.new(t.outputs['Color'], ov.inputs['B'])
        hs = knoten(nt, 'ShaderNodeHueSaturation', -400, 300)
        hs.inputs['Saturation'].default_value = 0.35
        hs.inputs['Value'].default_value = 1.08
        nt.links.new(ov.outputs['Result'], hs.inputs['Color'])
        r = hs
        nm = foto_normal(nt, kennung, -750, 800, 0.8, foto_groesse)
        if nm:
            nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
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
X0, X1, Y0, Y1 = -3400, 3600, -1700, 3200


def baue_gelaende(coll, mat):
    schritt = 24.0 if SCHNELL else 11.0
    nx, ny = int((X1 - X0) / schritt) + 1, int((Y1 - Y0) / schritt) + 1
    verts, wald, ufer, stadt = [], [], [], []
    for j in range(ny):
        y = Y0 + j * schritt
        for i in range(nx):
            x = X0 + i * schritt
            z = H(x, y)
            verts.append((x, y, z))
            wald.append(min(1.0, K.huegel_maske(x, y) * 1.4))
            u = 1.0 - K._smooth(K.FLUSS_BREITE / 2 + 2, K.FLUSS_BREITE / 2 + 14, K.fluss_abstand(x, y)) if (40 < y < 380 or (x > 1300 and 100 < y < 720)) else 0.0
            (sx, sy), srx, sry = K.SEE
            sd = math.hypot((x - sx) / srx, (y - sy) / sry)
            if 0.9 < sd < 1.08:
                u = max(u, 1.0 - K._smooth(1.02, 1.07, sd))
            if z < 1.6 and y > K.KUESTE_Y - 500:
                u = max(u, 1.0 - K._smooth(0.6, 1.6, z))
            ufer.append(u)
            dz = max(w_ * math.exp(-((x - zx) ** 2 + (y - zy) ** 2) / (r_ * r_)) for (zx, zy, r_, w_) in A.ZENTREN)
            st = K._smooth(0.6, 0.86, dz) * (1.0 - K._smooth(0.04, 0.18, K.huegel_maske(x, y))) * (1.0 - u)
            if K.fluss_abstand(x, y) < 45 or K.im_see(x, y, 80) or K.im_bezirk(x, y, 22):
                st = 0.0
            stadt.append(st)
    faces = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    me = bpy.data.meshes.new('gelaende')
    me.from_pydata(verts, [], faces)
    me.attributes.new('wald', 'FLOAT', 'POINT').data.foreach_set('value', wald)
    me.attributes.new('ufer', 'FLOAT', 'POINT').data.foreach_set('value', ufer)
    me.attributes.new('stadt', 'FLOAT', 'POINT').data.foreach_set('value', stadt)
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


def strassen_hoehe(x, y, strasse=None):
    """Fahrbahnhöhe. Mit Straßenname zusätzlich Rampen von Allee-Brücke und Autobahnüberführungen (karte.py)."""
    # über dem Fluss: Brückendeck
    if K.fluss_abstand(x, y) < K.FLUSS_BREITE / 2 + 18:
        basis = 1.2
    else:
        basis = max(H(x, y), 0.0)
    return K.strassen_hoehe_extra(basis, x, y, strasse) if strasse else basis


def bahn_hoehe(x, y):
    """Gleishöhe: Gelände, über dem Fluss auf Brückenhöhe mit flachen Rampen."""
    return max(H(x, y), 1.2 - 0.06 * max(0.0, K.fluss_abstand(x, y) - (K.FLUSS_BREITE / 2 + 18)))


def baue_landschaft():
    coll = sammlung('landschaft')
    baue_gelaende(coll, material_wiese())
    wasser = wasser_mod.see_material() if wasser_mod else material_wasser()
    fluss = wasser_mod.fluss_material(breite=K.FLUSS_BREITE + 12) if wasser_mod else wasser
    band('fluss', K.FLUSS, K.FLUSS_BREITE + 12, 0.0, fluss, coll, 10.0, hoehe_fn=lambda x, y: K.WASSER_Z)
    (sx, sy), srx, sry = K.SEE
    me = bpy.data.meshes.new('see')
    me.from_pydata([(sx - srx * 1.25, sy - sry * 1.2, K.WASSER_Z), (sx + 9000, sy - sry * 1.2, K.WASSER_Z), (sx + 9000, K.KUESTE_Y - 210, K.WASSER_Z),
                    (sx - srx * 1.25, K.KUESTE_Y - 210, K.WASSER_Z)], [], [(0, 1, 2, 3)])
    me.materials.append(wasser)
    neues_objekt('see', me, coll)
    me = bpy.data.meshes.new('meer')
    wz = K.WASSER_Z - 0.03     # minimal tiefer als der See, damit sich die Flächen nicht überlagern
    me.from_pydata([(-80000, K.KUESTE_Y - 300, wz), (80000, K.KUESTE_Y - 300, wz), (80000, 80000, wz), (-80000, 80000, wz)], [], [(0, 1, 2, 3)])
    me.materials.append(wasser)
    neues_objekt('meer', me, coll)
    for i, (x0, y0, x1, y1) in enumerate(K.BECKEN):
        me = bpy.data.meshes.new(f'becken_{i}')
        bz = K.WASSER_Z - 0.015    # minimal tiefer als Fluss, verhindert Z-Fighting am Beckenrand
        me.from_pydata([(x0 - 4, y0 - 20, bz), (x1 + 4, y0 - 20, bz), (x1 + 4, y1 + 2, bz), (x0 - 4, y1 + 2, bz)], [], [(0, 1, 2, 3)])
        me.materials.append(wasser)
        neues_objekt(f'becken_{i}', me, coll)
    m_ab = material_strasse('welt_strasse_autobahn', [(0.03, 0.012, False), (0.97, 0.012, False), (0.47, 0.01, False),
                                                       (0.53, 0.01, False), (0.25, 0.008, True), (0.75, 0.008, True)])
    m_st = material_strasse('welt_strasse', [(0.06, 0.02, False), (0.94, 0.02, False), (0.5, 0.016, True)])
    for name, (pkte, breite, _) in K.STRASSEN.items():
        z = {'autobahn': 0.22, 'hauptstrasse': 0.18, 'nordstrasse': 0.18}.get(name, 0.2)
        pkte = getattr(K, 'BAND_PKTE', {}).get(name, pkte)      # Allee: nur eigener Abschnitt, Rest liegt auf der Oststraße
        hf = (lambda x, y, n=name: strassen_hoehe(x, y, n))
        band('strasse_' + name, pkte, breite, z, m_ab if name == 'autobahn' else m_st, coll, hoehe_fn=hf)
        band('bankett_' + name, pkte, breite + 4, z - 0.06, pbr.material('gravel_ground_01', 'welt_bankett', farbe='#b8b4a8', ersatz='#8f8c80'), coll, hoehe_fn=hf)
    beton = material_beton()
    pflaster = material_beton('welt_pflaster', '#c8c3b8', '#b5afa3', 1000.0, 'concrete_pavement')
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
    stoffe = {'pflaster': pflaster, 'beton': beton,
              'asphalt': pbr.material('asphalt_02', 'welt_asphalt', farbe='#8a8a8a', ersatz='#4b4e51'),
              'rasen': pbr.material('leafy_grass', 'welt_rasen', farbe='#8fb060', farb_anteil=0.85, ersatz='#6b8c3a')}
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
    'stadion': (220, 180, 30), 'konzert': (150, 120, 18), 'hafen_kai': (320, 90, 50), 'binnenschiff': (110, 11.4, 9),
    'coilschiff': (80, 9.5, 7), 'flughafen': (1400, 250, 30), 'sporthalle': (45, 40, 11), 'schwimmbad': (60, 35, 10),
    'freibad': (120, 80, 4), 'wohnhaus_lochblech': (40, 16, 21), 'parkhaus_lochblech': (60, 32, 15),
    'mfh_1': (30, 14, 15), 'mfh_2': (36, 14, 18), 'mfh_3': (24, 16, 12), 'mfh_4': (42, 14, 20), 'mfh_5': (20, 14, 10),
    'reihenhaus_zeile': (40, 12, 9), 'supermarkt': (60, 35, 7), 'tankstelle': (30, 20, 6), 'kirche': (30, 18, 40),
    'hotel': (30, 20, 30), 'kita': (25, 18, 5), 'feuerwehr': (40, 25, 9), 'rathaus': (40, 25, 16), 'bahnhof': (60, 15, 8),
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


# Realistische Bausteine ersetzen die einfachen, sobald sie gebaut sind (gleicher Platz, gleiche Rolle)
ERSATZ = {
    'baum_fichte_1': 'fichte_real_a', 'baum_fichte_2': 'kiefer_real_a', 'baum_fichte_3': 'kiefer_real_c',
    'baum_buche_1': 'linde_1', 'baum_buche_2': 'ahorn_1', 'baum_buche_3': 'eiche_1',
    'baum_strasse_1': 'strassenbaum_1', 'baum_strasse_2': 'strassenbaum_2',
    'busch_1': 'busch_1', 'busch_2': 'busch_2', 'busch_3': 'busch_3', 'hecke': 'hecke_10m',
    'wohnhaus_1': 'modern_efh_1', 'wohnhaus_2': 'modern_efh_2', 'wohnhaus_3': 'efh_3', 'wohnhaus_4': 'efh_4',
    'mfh_1': 'modern_mfh_1', 'mfh_2': 'modern_mfh_2', 'mfh_3': 'modern_mfh_3', 'mfh_4': 'modern_mfh_4', 'mfh_5': 'modern_mfh_2',
    'reihenhaus_zeile': 'modern_reihe_1',
    'buero_2': 'modern_buero_1', 'buero_3': 'buero_glas_1',
    'pkw_1': 'auto_limousine', 'pkw_2': 'auto_kombi', 'pkw_3': 'auto_suv', 'pkw_4': 'auto_kompakt',
    'transporter': 'auto_transporter', 'bus': 'auto_bus',
    'zw_kopf': 'zug_ice_kopf', 'zw_personen': 'zug_ice_wagen',
    'zw_lok': 'zug_gueter_lok', 'zw_container': 'zug_gueter_container', 'zw_coils': 'zug_gueter_coils',
}


def lade(name):
    """Sammlung aus einem Baustein holen (einmal je Datei-Lauf) oder Platzhalter liefern."""
    if name in _geladen:
        return _geladen[name]
    echt = ERSATZ.get(name)
    if echt and echt != name and baustein_datei(echt):
        _geladen[name] = lade(echt)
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
    # Alle Objekte der Sammlung plus Ziele von Abhängigkeiten (z. B. Seilaugen, die nicht in der Sammlung hängen)
    objekte = list(c.all_objects)
    i = 0
    while i < len(objekte):
        o = objekte[i]
        for con in o.constraints:
            for attr in ('target', 'pole_target'):
                t = getattr(con, attr, None)
                if t is not None and t not in objekte:
                    objekte.append(t)
        i += 1
    for o in objekte:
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
        # Abhängigkeiten (z. B. Kranseile „Stretch To“, Hooks) auf die Kopien umbiegen, nicht auf die Bibliothek
        for c in neu.constraints:
            for attr in ('target', 'pole_target'):
                if getattr(c, attr, None) in zuordnung:
                    setattr(c, attr, zuordnung[getattr(c, attr)])
        for m in neu.modifiers:
            for attr in ('object', 'target', 'mirror_object', 'offset_object', 'start_cap', 'end_cap'):
                if getattr(m, attr, None) in zuordnung:
                    setattr(m, attr, zuordnung[getattr(m, attr)])
    return wurzel


# ---------- 5. Bezirke bestücken ----------
def bezirk_ort(kenn, dx, dy, z=None):
    (mx, my) = K.BEZIRKE[kenn]['mitte']
    return (mx + dx, my + dy, K.bezirk_hoehe(kenn) if z is None else z)


def realhaus_typen():
    """Gebäude aus realhaus.json + modernhaus.json (~70 % modern, ~30 % Bestand)."""
    import json
    pfad = os.path.join(ASSETS, 'realhaus', 'realhaus.json')
    if not (os.path.exists(pfad) and os.path.exists(os.path.join(ASSETS, 'realhaus', 'realhaus.blend'))):
        return None
    daten = json.load(open(pfad, encoding='utf-8'))
    liste = daten if isinstance(daten, list) else daten.get('sammlungen') or daten.get('gebaeude') or list(daten.values())[0]
    rollen = {'altbau': [], 'neubau_anbau': [], 'neubau_frei': [], 'reihe': [], 'efh': []}
    for e in liste:
        n, eintrag = e['name'], (e['name'], float(e['breite']), float(e['tiefe']))
        if n.startswith('altbau'):
            rollen['altbau'].append(eintrag)
        elif n.startswith('neubau'):
            rollen['neubau_anbau' if e.get('anbaubar') else 'neubau_frei'].append(eintrag)
        elif n.startswith('reihenhaus'):
            rollen['reihe'].append(eintrag)
        elif n.startswith('efh'):
            rollen['efh'].append(eintrag)
    mpfad = os.path.join(ASSETS, 'modernhaus', 'modernhaus.json')
    if os.path.exists(mpfad) and os.path.exists(os.path.join(ASSETS, 'modernhaus', 'modernhaus.blend')):
        mod = json.load(open(mpfad, encoding='utf-8'))
        for e in mod:
            n, eintrag = e['name'], (e['name'], float(e['breite']), float(e['tiefe']))
            if n.startswith('modern_mfh'):
                # Mehrfache Gewichtung → moderner Gesamtcharakter (~70 % modern in Kern & Neubaugebieten)
                for _ in range(3):
                    rollen['neubau_anbau' if e.get('anbaubar') else 'neubau_frei'].append(eintrag)
            elif n.startswith('modern_eckhaus'):
                rollen['neubau_anbau'].extend([eintrag, eintrag])
            elif n.startswith('modern_reihe'):
                rollen['reihe'].extend([eintrag, eintrag, eintrag])
            elif n.startswith('modern_efh'):
                rollen['efh'].extend([eintrag, eintrag, eintrag])
    return rollen


def bestuecke_bezirke():
    for kenn, liste in A.BESTUECKUNG.items():
        coll = sammlung('bezirk_' + kenn)
        for eintrag in liste:
            name, dx, dy, dreh = eintrag[:4]
            opt = eintrag[4] if len(eintrag) > 4 else {}
            ort = bezirk_ort(kenn, dx, dy, opt.get('z'))
            if opt.get('echt'):
                echte_kopie(name, ort, dreh, coll, f'{kenn}_{opt.get("id", name)}')
            else:
                instanz(name, ort, dreh, coll, opt.get('skala', 1.0), f'{kenn}_{opt.get("id", name)}')
    # Stadt und Dörfer flächig: dicht um die Zentren, lockerer zum Rand, Parks und Felder bleiben frei
    coll = sammlung('wohngebiete')
    rnd = random.Random(7)
    zelle = 10.0
    gesperrt = set()
    for pkte, breite in [(v[0], v[1]) for v in K.STRASSEN.values()] + [(K.FLUSS, K.FLUSS_BREITE + 40), (K.BAHN, 16)]:
        lin = K.Linie(pkte, 4.0)
        r = int(math.ceil((breite / 2 + 9) / zelle))
        for (x, y) in lin.p:
            cx, cy = int(x // zelle), int(y // zelle)
            for i in range(-r, r + 1):
                for j in range(-r, r + 1):
                    gesperrt.add((cx + i, cy + j))
    # Wohnstraßen: Raster je Siedlungszentrum (eigene Drehung), nur wo bebaut wird
    m_ws = pbr.material('asphalt_02', 'welt_wohnstrasse', farbe='#8c8c8c', ersatz='#56595c')
    m_gehweg = pbr.material('concrete_pavement', 'welt_gehweg', farbe='#d8d4cc', farb_anteil=0.6, ersatz='#b9b5ad')
    strassenpunkte = {}
    fronten = []
    ws_coll = sammlung('wohnstrassen')
    teile = 0
    for zi, (zx, zy, zr, zw) in enumerate(A.ZENTREN):
        dreh = math.radians(A.ZENTREN_DREHUNG[zi] if zi < len(A.ZENTREN_DREHUNG) else 0)
        ca, sa = math.cos(dreh), math.sin(dreh)
        abstand = 72.0
        n = int(zr / abstand)
        for achse in (0, 1):
            winkel = dreh + (0 if achse == 0 else math.pi / 2)
            for k in range(-n, n + 1):
                lauf = []
                t = -zr
                while t <= zr + 1:
                    u, v = (t, k * abstand) if achse == 0 else (k * abstand, t)
                    x, y = zx + u * ca - v * sa, zy + u * sa + v * ca
                    d = zw * math.exp(-((x - zx) ** 2 + (y - zy) ** 2) / (zr * zr))
                    herr = max(range(len(A.ZENTREN)), key=lambda q: A.ZENTREN[q][3] * math.exp(-((x - A.ZENTREN[q][0]) ** 2 + (y - A.ZENTREN[q][1]) ** 2) / (A.ZENTREN[q][2] ** 2)))
                    ok = (herr == zi and d > 0.3 and not K.im_see(x, y, 70) and y > K.Linie(K.STRASSEN['autobahn'][0], 40.0).an(max(0.0, x + 3400))[0][1] + 30 and not K.im_bezirk(x, y, 6) and not K.im_becken(x, y, 25) and K.fluss_abstand(x, y) > 40
                          and K.huegel_maske(x, y) < 0.3 and K.strassen_abstand(x, y) > -2)
                    if ok:
                        lauf.append((x, y))
                    if (not ok or t + 8 > zr) and len(lauf) >= 6:
                        band(f'wohnstrasse_{zi}_{achse}_{k}_{teile}', lauf, 7.0, 0.14, m_ws, ws_coll, 6.0)
                        band(f'gehweg_{zi}_{achse}_{k}_{teile}', lauf, 12.6, 0.11, m_gehweg, ws_coll, 6.0)
                        for (lx, ly) in lauf:
                            strassenpunkte.setdefault((int(lx // 20), int(ly // 20)), []).append((lx, ly))
                        fronten.append((lauf, winkel))
                        teile += 1
                    if not ok:
                        lauf = []
                    t += 8.0
    print(f'  Wohnstraßen: {teile}')
    raster = {}

    def strassennah(x, y, d=10.5):
        gx, gy = int(x // 20), int(y // 20)
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for (a, b) in strassenpunkte.get((gx + i, gy + j), ()):
                    if (x - a) ** 2 + (y - b) ** 2 < d * d:
                        return True
        return False

    def frei(x, y, d):
        gx, gy = int(x // 25), int(y // 25)
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for (a, b) in raster.get((gx + i, gy + j), ()):
                    if (x - a) ** 2 + (y - b) ** 2 < d * d:
                        return False
        return True

    def dichte(x, y):
        return max(w * math.exp(-((x - zx) ** 2 + (y - zy) ** 2) / (r * r)) for (zx, zy, r, w) in A.ZENTREN)

    anzahl = 0

    def typ_fuer(d, gross):
        if gross:
            return rnd.choice(['mfh_1', 'mfh_2', 'mfh_3', 'mfh_4', 'mfh_5', 'mfh_2', 'mfh_4', 'buero_2', 'buero_3', 'hotel'])
        if d > 0.3 and rnd.random() < 0.35:
            return rnd.choice(['mfh_3', 'mfh_5', 'reihenhaus_zeile', 'wohnhaus_3'])
        return f'wohnhaus_{rnd.randint(1, 4)}'

    # 0. Realistische Bebauung (Baustein realhaus): geschlossene Blockränder Haus an Haus, Reihenhäuser, Einfamilienhäuser
    real = realhaus_typen()
    belegt = set()          # 2-m-Zellen der realen Gebäude (Rechteckprüfung statt Punktabstand)

    def rechteck(cx, cy, w, breite, tiefe):
        ca, sa = math.cos(w), math.sin(w)
        return [(cx + ca * u - sa * v, cy + sa * u + ca * v) for u in (-breite / 2, 0, breite / 2) for v in (-tiefe / 2, 0, tiefe / 2)]

    def zellen(cx, cy, w, breite, tiefe):
        ca, sa = math.cos(w), math.sin(w)
        out = set()
        u = -breite / 2
        while u <= breite / 2 + 0.01:
            v = -tiefe / 2
            while v <= tiefe / 2 + 0.01:
                out.add((int((cx + ca * u - sa * v) // 2), int((cy + sa * u + ca * v) // 2)))
                v += 1.5
            u += 1.5
        return out

    def platz_frei(cx, cy, w, breite, tiefe, eigene_strasse_abstand):
        for (x, y) in rechteck(cx, cy, w, breite, tiefe):
            if (int(x // zelle), int(y // zelle)) in gesperrt or K.im_bezirk(x, y, 6) or K.im_becken(x, y, 20) or K.im_see(x, y, 60):
                return False
            if K.huegel_maske(x, y) > 0.36 or K.fluss_abstand(x, y) < 30:
                return False
            if strassennah(x, y, eigene_strasse_abstand):
                return False
        if any(abs(cx - qx) < 58 and abs(cy - qy) < 48 for (_, qx, qy, _) in A.STADTBILD):
            return False
        return not (zellen(cx, cy, w, breite, tiefe) & belegt)

    def setze(name, cx, cy, w, breite, tiefe):
        belegt.update(zellen(cx, cy, w, breite, tiefe))
        raster.setdefault((int(cx // 25), int(cy // 25)), []).append((cx, cy))
        instanz(name, (cx, cy, H(cx, cy) - 0.15), math.degrees(w), coll)

    hof_coll = sammlung('innenhoefe')

    def hof_beleben(cx, cy, w, breite, tiefe, r):
        """Hinter dem Haus (Hofseite): Hofbaum, Büsche, Hecke, geparktes Auto, Fahrräder – nie in Gebäuden."""
        hx, hy = -math.sin(w), math.cos(w)            # lokale +Y = weg von der Straße
        ux, uy = math.cos(w), math.sin(w)
        for _ in range(r.choice((1, 2, 2, 3))):
            a = r.uniform(-breite / 2 + 1.5, breite / 2 - 1.5)
            b = tiefe / 2 + r.uniform(3.5, 11.0)
            x, y = cx + ux * a + hx * b, cy + uy * a + hy * b
            if (int(x // 2), int(y // 2)) in belegt or (int(x // zelle), int(y // zelle)) in gesperrt or strassennah(x, y, 5.0):
                continue
            wahl = r.random()
            if wahl < 0.45:
                typ, sk, dr = r.choice(['baum_buche_1', 'baum_buche_2', 'baum_buche_3', 'baum_strasse_1']), r.uniform(0.55, 0.8), r.uniform(0, 360)
            elif wahl < 0.65:
                typ, sk, dr = r.choice(['busch_1', 'busch_2', 'busch_3']), 1.0, r.uniform(0, 360)
            elif wahl < 0.85:
                typ, sk, dr = f'pkw_{r.randint(1, 4)}', 1.0, math.degrees(w) + r.choice((0, 180))
            elif wahl < 0.93:
                typ, sk, dr = 'hecke', r.uniform(0.6, 1.0), math.degrees(w)
            else:
                typ, sk, dr = 'stadtmoebel', 1.0, math.degrees(w)
            instanz(typ, (x, y, H(x, y) - 0.1), dr, hof_coll, sk)
            belegt.add((int(x // 2), int(y // 2)))

    if real:
        rnd_r = random.Random(91)
        zahl = {'altbau': 0, 'reihe': 0, 'efh': 0, 'neubau': 0}
        for lauf, w in fronten:
            if len(lauf) < 3:
                continue
            (ax, ay), (bx, by) = lauf[0], lauf[-1]
            laenge = math.hypot(bx - ax, by - ay)
            ux, uy = (bx - ax) / laenge, (by - ay) / laenge
            for seite in (-1, 1):
                # Normale zur Straße (zur Hausseite), Häuser schauen mit −Y zur Straße
                nx, ny = -uy * seite, ux * seite
                dreh = math.atan2(ny, nx) - math.pi / 2                 # lokale −Y zeigt zur Straße
                t = 6.0
                while t < laenge - 6.0:
                    sx, sy = ax + ux * t, ay + uy * t
                    d = dichte(sx, sy)
                    if d > 0.72:
                        art, kandidaten = 'altbau', real['altbau'] + real['neubau_anbau']
                    elif d > 0.52:
                        art, kandidaten = ('reihe', real['reihe']) if rnd_r.random() < 0.5 else ('neubau', real['neubau_frei'] + real['altbau'])
                    elif d > 0.14:
                        art, kandidaten = 'efh', real['efh']
                    else:
                        t += 10.0
                        continue
                    if not kandidaten:
                        t += 10.0
                        continue
                    name, breite, tiefe = rnd_r.choice(kandidaten)
                    if art == 'efh':
                        breite, tiefe = max(breite, 18.0), max(tiefe, 26.0)
                    vorne = 8.0 if art == 'neubau' else 6.4          # hinter dem Gehweg (Straße 7 m + 2 × 2,8 m)
                    cx = sx + ux * breite / 2 + nx * (vorne + tiefe / 2)
                    cy = sy + uy * breite / 2 + ny * (vorne + tiefe / 2)
                    if platz_frei(cx, cy, dreh, breite, tiefe, vorne - 0.6):
                        setze(name, cx, cy, dreh, breite, tiefe)
                        zahl[art] += 1
                        if art in ('altbau', 'neubau', 'reihe'):
                            hof_beleben(cx, cy, dreh, breite, tiefe, rnd_r)
                        t += breite + (0.0 if art == 'altbau' else rnd_r.uniform(1.0, 4.0) if art != 'efh' else 0.5)
                    else:
                        t += 3.0
        anzahl = sum(zahl.values())
        print(f'  Reale Bebauung: {zahl}')
    # 1. Blockrand: Häuser in einer Flucht an beiden Seiten jeder Wohnstraße, Front zur Straße
    grund = {}
    for lauf, w in ([] if real else fronten):
        for i in range(1, len(lauf) - 1):
            sx, sy = lauf[i]
            for seite in (-1, 1):
                d = dichte(sx, sy)
                gross = d > 0.6 and rnd.random() < 0.65
                if i % (4 if gross else 3) or rnd.random() > d * 1.2 + 0.15:
                    continue
                abst = 17.0 if gross else 11.5
                if not gross and rnd.random() < 0.55:
                    # Hinterhaus in zweiter Reihe
                    qx, qy = sx - math.sin(w) * seite * (abst + 21), sy + math.cos(w) * seite * (abst + 21)
                    if ((int(qx // zelle), int(qy // zelle)) not in gesperrt and not K.im_bezirk(qx, qy, 10) and not K.im_see(qx, qy, 70)
                            and not K.im_becken(qx, qy, 25) and K.huegel_maske(qx, qy) < 0.36 and not strassennah(qx, qy, 10.5) and frei(qx, qy, 13)):
                        raster.setdefault((int(qx // 25), int(qy // 25)), []).append((qx, qy))
                        instanz(typ_fuer(d, False), (qx, qy, H(qx, qy) - 0.2), math.degrees(w) + (0 if seite > 0 else 180) + 90 * rnd.randint(0, 1), coll)
                        anzahl += 1
                px, py = sx - math.sin(w) * seite * abst, sy + math.cos(w) * seite * abst
                if (int(px // zelle), int(py // zelle)) in gesperrt:
                    grund['gesperrt'] = grund.get('gesperrt', 0) + 1
                    continue
                if K.im_bezirk(px, py, 10) or K.im_becken(px, py, 25) or K.im_see(px, py, 70):
                    grund['bezirk'] = grund.get('bezirk', 0) + 1
                    continue
                if K.huegel_maske(px, py) > 0.36:
                    grund['hang'] = grund.get('hang', 0) + 1
                    continue
                if strassennah(px, py, abst - 1.5):
                    grund['strasse'] = grund.get('strasse', 0) + 1
                    continue
                if any(abs(px - qx) < 58 and abs(py - qy) < 48 for (_, qx, qy, _) in A.STADTBILD):
                    continue
                if not frei(px, py, 23 if gross else 13):
                    grund['frei'] = grund.get('frei', 0) + 1
                    continue
                raster.setdefault((int(px // 25), int(py // 25)), []).append((px, py))
                ausrichtung = math.degrees(w) + (0 if seite > 0 else 180)
                instanz(typ_fuer(d, gross), (px, py, H(px, py) - 0.2), ausrichtung, coll)
                anzahl += 1
    print(f'  Blockrand: {anzahl}, abgelehnt: {grund}, Straßen: {len(fronten)}, Punkte: {sum(len(l) for l, _ in fronten)}')
    # 2. Rest locker auffüllen (Dörfer, Hinterhöfe)
    y = -430.0
    while y < 980 and not real:
        x = -1550.0
        while x < 1750:
            px, py = x + rnd.uniform(-5, 5), y + rnd.uniform(-5, 5)
            x += 12.0
            d = dichte(px, py)
            if rnd.random() > d * 0.95 + 0.08:
                continue
            if (int(px // zelle), int(py // zelle)) in gesperrt or K.im_bezirk(px, py, 16) or K.im_becken(px, py, 30) or K.im_see(px, py, 70):
                continue
            if K.huegel_maske(px, py) > 0.34 or rauschen(px / 230.0 + 21, py / 230.0 - 8) > 0.5:   # Hänge und Parks frei
                continue
            if any(abs(px - sx) < 58 and abs(py - sy) < 48 for (_, sx, sy, _) in A.STADTBILD):
                continue
            gross = d > 0.55 and rnd.random() < 0.75
            if strassennah(px, py, 15.0 if gross else 10.5):
                continue
            if not frei(px, py, 24 if gross else 15):
                continue
            typ = typ_fuer(d, gross)
            raster.setdefault((int(px // 25), int(py // 25)), []).append((px, py))
            # Ausrichtung am Straßenraster des nächstgelegenen Zentrums
            zi = max(range(len(A.ZENTREN)), key=lambda q: A.ZENTREN[q][3] * math.exp(-((px - A.ZENTREN[q][0]) ** 2 + (py - A.ZENTREN[q][1]) ** 2) / (A.ZENTREN[q][2] ** 2)))
            ausrichtung = (A.ZENTREN_DREHUNG[zi] if zi < len(A.ZENTREN_DREHUNG) else 0) + 90 * rnd.randint(0, 3)
            instanz(typ, (px, py, H(px, py) - 0.2), ausrichtung + rnd.uniform(-3, 3), coll)
            anzahl += 1
        y += 12.0
    print(f'  Gebäude in Stadt und Dörfern: {anzahl}')
    # Details: Gartenbäume rund um die Häuser (die Stadt soll grün wirken)
    gruen = sammlung('strassengruen')
    rnd3 = random.Random(41)
    garten = 0
    for liste in list(raster.values()):
        for (hx, hy) in list(liste):
            for _ in range(rnd3.choice((2, 3, 3, 4))):
                a = rnd3.uniform(0, math.tau)
                r = rnd3.uniform(10.0, 15.0)
                tx, ty = hx + math.cos(a) * r, hy + math.sin(a) * r
                if (int(tx // zelle), int(ty // zelle)) in gesperrt or strassennah(tx, ty, 5.5) or not frei(tx, ty, 8.5):
                    continue
                if K.im_bezirk(tx, ty, 3) or K.im_see(tx, ty, 60) or K.im_becken(tx, ty, 10):
                    continue
                typ = rnd3.choice(['baum_buche_1', 'baum_buche_2', 'baum_buche_3', 'baum_strasse_1', 'baum_strasse_2', 'busch_1', 'busch_2'])
                instanz(typ, (tx, ty, H(tx, ty) - 0.2), rnd3.uniform(0, 360), gruen, rnd3.uniform(0.6, 0.95) if typ.startswith('baum_buche') else 1.0)
                garten += 1
    print(f'  Gartenbäume: {garten}')
    # Freie Rasenflächen zwischen den Häusern: lockere Baumgruppen (Rauschfeld), nie in Häuser oder auf Straßen
    frei_b = 0
    gy = -420.0
    while gy < 900:
        gx = -1450.0
        while gx < 1700:
            tx, ty = gx + rnd3.uniform(-4, 4), gy + rnd3.uniform(-4, 4)
            gx += 11.0
            if dichte(tx, ty) < 0.22 or K.huegel_maske(tx, ty) > 0.36:
                continue
            gruppe = rauschen(tx / 70.0 + 3, ty / 70.0 - 9)
            if rnd3.random() > (0.75 if gruppe > 0.1 else 0.22):
                continue
            if (int(tx // zelle), int(ty // zelle)) in gesperrt or strassennah(tx, ty, 6.0) or not frei(tx, ty, 9.5):
                continue
            if K.im_bezirk(tx, ty, 4) or K.im_see(tx, ty, 60) or K.im_becken(tx, ty, 12):
                continue
            typ = rnd3.choice(['baum_buche_1', 'baum_buche_2', 'baum_buche_3', 'baum_buche_1', 'baum_strasse_1', 'baum_strasse_2', 'baum_fichte_2'])
            instanz(typ, (tx, ty, H(tx, ty) - 0.2), rnd3.uniform(0, 360), gruen, rnd3.uniform(0.65, 1.0))
            frei_b += 1
        gy += 11.0
    print(f'  Bäume auf freien Flächen: {frei_b}')
    # Details: Straßenbäume und parkende Autos an den Wohnstraßen, Alleen an Haupt- und Nordstraße
    rnd2 = random.Random(31)
    zahl_b = zahl_a = 0
    for zelle_pkte in strassenpunkte.values():
        for i, (sx, sy) in enumerate(zelle_pkte):
            if i % 3:
                continue
            seite = rnd2.choice((-1, 1))
            wx, wy = sx + seite * rnd2.uniform(5.2, 6.0), sy + rnd2.uniform(-2, 2)
            r = rnd2.random()
            if r < 0.28 and frei(wx, wy, 7):
                instanz(f'baum_strasse_{rnd2.randint(1, 2)}', (wx, wy, H(wx, wy) - 0.2), rnd2.uniform(0, 360), gruen, rnd2.uniform(0.75, 1.0))
                zahl_b += 1
            elif r < 0.55 and frei(wx, wy, 6):
                instanz(f'pkw_{rnd2.randint(1, 4)}', (wx - seite * 1.6, wy, H(wx, wy) + 0.1), rnd2.choice((0, 180)) + rnd2.uniform(-3, 3), gruen)
                zahl_a += 1
    for name in ('hauptstrasse', 'nordstrasse'):
        lin = K.Linie(K.STRASSEN[name][0], 5.0)
        for i in range(int(lin.L / 16)):
            for seite in (-1, 1):
                (wx, wy), _ = lin.quer(i * 16.0, seite * (K.STRASSEN[name][1] / 2 + 3.2))
                if (K.huegel_maske(wx, wy) > 0.3 or K.im_bezirk(wx, wy, 2) or K.fluss_abstand(wx, wy) < 28
                        or K.strassen_abstand(wx, wy) < 2.2
                        or any(math.hypot(wx - kx, wy - ky) < 18.0 for (kx, ky) in K.KREUZUNGEN)
                        or not frei(wx, wy, 6)):
                    continue
                instanz(f'baum_strasse_{1 + (i + (seite > 0)) % 2}', (wx, wy, H(wx, wy) - 0.2), i * 41.0, gruen)
                zahl_b += 1
    print(f'  Straßenbäume: {zahl_b}, parkende Autos: {zahl_a}')
    # Innenstadt und Gewerbe
    coll = sammlung('stadtbild')
    for name, x, y, dreh in A.STADTBILD:
        instanz(name, (x, y, H(x, y) + 0.05), dreh, coll)
    # Weiße Bogenbrücken über den Fluss
    for (x, y, dreh) in getattr(A, 'BRUECKEN_DESIGN', []):
        instanz('bogenbruecke', (x, y, K.WASSER_Z + 3.0), dreh, coll)
    # Menschen auf den Grundstücken (Maßstab und Leben), nur auf freien Flächen nahe dem Rand
    coll = sammlung('menschen')
    rnd = random.Random(23)
    for i in range(A.MENSCHEN):
        kenn = rnd.choice([k for k in K.BEZIRKE if k not in ('logistik', 'flughafen', 'hafen')])
        (mx, my), (hx, hy) = K.BEZIRKE[kenn]['mitte'], K.BEZIRKE[kenn]['halb']
        x, y = mx + rnd.uniform(-hx, hx) * 0.92, my - hy + rnd.uniform(3, 14)
        instanz(f'mensch_{rnd.randint(1, 6)}', (x, y, K.bezirk_hoehe(kenn)), rnd.uniform(0, 360), coll)
    # Windpark auf den Hügeln
    coll = sammlung('windpark')
    for i, (x, y) in enumerate(K.WINDPARK):
        echte_kopie('windrad', (x, y, H(x, y)), 200 + i * 7, coll, f'wind{i}')
    # Weiße Designbrücken an den Flussquerungen: Schrägseilbrücke mit geneigtem Pylon (West- und Oststraße),
    # breite Mittelbogenbrücke für Ost- und Nordstraße am Mündungslauf
    coll = sammlung('bruecken')
    for name in ('west', 'ost'):
        lin = K.Linie(K.STRASSEN[name][0])
        best = min(range(0, int(lin.L), 4), key=lambda s: K.fluss_abstand(*lin.an(s)[0]))
        (x, y), w = lin.an(best)
        instanz('sk_bruecke_pylon', (x, y, 1.36), math.degrees(w) - 90, coll, 1.0, f'bruecke_{name}')
    by = K.MUENDUNG_BRUECKE_Y
    bx = min((p for p in K._FLUSS_SUED), key=lambda p: abs(p[1] - by))[0]
    instanz('sk_bruecke_mittelbogen', (bx, by, 1.36), 90.0, coll, 1.0, 'bruecke_muendung')


def umrisse_2d(coll):
    """Grundrisse (x0, y0, x1, y1) aller Objekte einer Bezirkssammlung in Weltkoordinaten."""
    out = []
    bpy.context.view_layer.update()

    def punkte(c, m):
        for o in c.all_objects:
            if o.type == 'MESH':
                for co in o.bound_box:
                    yield m @ o.matrix_world @ Vector(co)
            elif o.type == 'EMPTY' and o.instance_type == 'COLLECTION' and o.instance_collection:
                yield from punkte(o.instance_collection, m @ o.matrix_world)
    for o in coll.all_objects:
        pk = []
        if o.type == 'MESH':
            pk = [o.matrix_world @ Vector(co) for co in o.bound_box]
        elif o.type == 'EMPTY' and o.instance_type == 'COLLECTION' and o.instance_collection:
            pk = list(punkte(o.instance_collection, o.matrix_world))
        if pk:
            out.append((min(p.x for p in pk), min(p.y for p in pk), max(p.x for p in pk), max(p.y for p in pk)))
    return out


def grundriss(name):
    """Grundriss (x0, y0, x1, y1) einer Baustein-Sammlung in ihren eigenen Koordinaten."""
    c = lade(name)
    pk = [o.matrix_world @ Vector(co) for o in c.all_objects if o.type == 'MESH' for co in o.bound_box]
    if not pk:
        return (-5, -5, 5, 5)
    return (min(p.x for p in pk), min(p.y for p in pk), max(p.x for p in pk), max(p.y for p in pk))


def bezirksbebauung():
    """Lücken innerhalb der Bezirke mit Gebäuden schließen (Blockrand an Wegen und Plätzen, Front zur Kamera)."""
    rnd = random.Random(67)
    anzahl = 0
    for kenn, (typen, hoechstens, abstand) in getattr(A, 'BEZIRKSBEBAUUNG', {}).items():
        coll = bpy.data.collections.get('bezirk_' + kenn)
        if not coll:
            continue
        typen = [t for t in typen if t in _geladen or baustein_datei(t)]
        if not typen:
            continue
        maße = {t: grundriss(t) for t in typen}
        boxen = [b for b in umrisse_2d(coll) if (b[2] - b[0]) * (b[3] - b[1]) > 4]
        (mx, my), (hx, hy) = K.BEZIRKE[kenn]['mitte'], K.BEZIRKE[kenn]['halb']
        flaechen = [(mx + a, my + b, mx + c, my + d) for (a, b, c, d, _) in A.FLAECHEN.get(kenn, [])]
        # Kandidaten: zuerst nah an Wegen/Plätzen (Blockrand), dann der Rest
        kand = []
        y = my - hy + 8
        while y < my + hy - 8:
            x = mx - hx + 8
            while x < mx + hx - 8:
                naehe = min([min(abs(x - f[0]), abs(x - f[2]), abs(y - f[1]), abs(y - f[3])) for f in flaechen] + [99])
                kand.append((naehe + rnd.uniform(0, 12), x, y))
                x += 4.0
            y += 4.0
        kand.sort()
        plaetze = 0
        for _, x, y in kand:
            if plaetze >= hoechstens:
                break
            t = rnd.choice(typen)
            dreh = 0 if t.startswith('altbau') else rnd.choice((0, 0, 0, 90, -90))
            g = maße[t]
            if dreh:
                g = (-g[3], g[0], -g[1], g[2]) if dreh == 90 else (g[1], -g[2], g[3], -g[0])
            b = (x + g[0], y + g[1], x + g[2], y + g[3])
            if b[0] < mx - hx + 4 or b[2] > mx + hx - 4 or b[1] < my - hy + 4 or b[3] > my + hy - 4:
                continue
            if any(b[0] - abstand < o[2] and o[0] < b[2] + abstand and b[1] - abstand < o[3] and o[1] < b[3] + abstand for o in boxen):
                continue
            if any(b[0] - 2 < f[2] and f[0] < b[2] + 2 and b[1] - 2 < f[3] and f[1] < b[3] + 2 for f in flaechen):
                continue
            instanz(t, (x, y, K.bezirk_hoehe(kenn) + 0.02), dreh, coll, 1.0, f'{kenn}_fuell{plaetze}')
            boxen.append(b)
            plaetze += 1
            # Altbauten nie einzeln: lückenlos zur Zeile ergänzen (Brandwand an Brandwand)
            if t.startswith('altbau') and dreh == 0:
                rechts = b[2]
                for _ in range(7):
                    t2 = rnd.choice([n for n in typen if n.startswith('altbau')])
                    g2 = maße[t2]
                    x2 = rechts - g2[0]
                    b2 = (rechts, y + g2[1], rechts + (g2[2] - g2[0]), y + g2[3])
                    if b2[2] > mx + hx - 4 or any(b2[0] - 0.5 < o[2] and o[0] < b2[2] + abstand and b2[1] - abstand < o[3] and o[1] < b2[3] + abstand
                                                  for o in boxen[:-1]):
                        break
                    if any(b2[0] - 2 < f[2] and f[0] < b2[2] + 2 and b2[1] - 2 < f[3] and f[1] < b2[3] + 2 for f in flaechen):
                        break
                    instanz(t2, (x2, y, K.bezirk_hoehe(kenn) + 0.02), 0, coll, 1.0, f'{kenn}_fuell{plaetze}')
                    boxen.append(b2)
                    plaetze += 1
                    rechts = b2[2]
        anzahl += plaetze
        print(f'  Bezirksbebauung {kenn}: {plaetze}')
    return anzahl


def bezirksgruen():
    """Freie Rasenflächen innerhalb der Bezirke mit Bäumen und Büschen füllen (wie eine belebte, grüne Stadt)."""
    rnd = random.Random(53)
    gruen = sammlung('bezirksgruen')
    anzahl = 0
    for kenn, dichte_b in A.BEZIRKSGRUEN.items():
        coll = bpy.data.collections.get('bezirk_' + kenn)
        if not coll:
            continue
        boxen = [b for b in umrisse_2d(coll) if (b[2] - b[0]) * (b[3] - b[1]) > 4]
        (mx, my), (hx, hy) = K.BEZIRKE[kenn]['mitte'], K.BEZIRKE[kenn]['halb']
        flaechen = [(mx + a, my + b, mx + c, my + d) for (a, b, c, d, _) in A.FLAECHEN.get(kenn, [])]
        y = my - hy + 4
        while y < my + hy - 4:
            x = mx - hx + 4
            while x < mx + hx - 4:
                tx, ty = x + rnd.uniform(-3, 3), y + rnd.uniform(-3, 3)
                x += 9.0
                if rnd.random() > dichte_b * (1.0 if rauschen(tx / 60.0, ty / 60.0 + 7) > -0.1 else 0.35):
                    continue
                if K.strassen_abstand(tx, ty) < 4.5:
                    continue
                if any(b[0] - 4 < tx < b[2] + 4 and b[1] - 4 < ty < b[3] + 4 for b in boxen):
                    continue
                if any(f[0] - 2 < tx < f[2] + 2 and f[1] - 2 < ty < f[3] + 2 for f in flaechen):
                    continue
                typ = rnd.choice(['baum_buche_1', 'baum_buche_2', 'baum_buche_3', 'baum_strasse_1', 'busch_1', 'busch_2', 'busch_3'])
                instanz(typ, (tx, ty, K.bezirk_hoehe(kenn) - 0.1), rnd.uniform(0, 360), gruen, rnd.uniform(0.6, 0.95) if typ.startswith('baum_buche') else 1.0)
                anzahl += 1
            y += 9.0
    print(f'  Bezirksgrün: {anzahl}')


# ---------- 5b. Bahn ----------
def zug_modell(name, wagen, farbe, band, laenge=25.0, ladung=None):
    """Einfacher Zug: Wagenkästen mit gerundetem Dach, Fensterband, Drehgestellen. Länge entlang −Y (vorn)."""
    if name in _geladen:
        return _geladen[name]
    c = bpy.data.collections.new(name)
    BIB.children.link(c)
    lack = einfaches_material(f'zug_{farbe}', farbe, 0.35)
    streif = einfaches_material(f'zug_band_{band}', band, 0.4)
    glas = einfaches_material('zug_glas', '#1d2a33', 0.08)
    dunkel = einfaches_material('zug_unten', '#2c2f33', 0.7)
    for i in range(wagen):
        y0 = -i * (laenge + 0.8)
        teile = [((2.85, laenge, 2.9), (0, y0 - laenge / 2, 1.55 + 1.45), lack, 0.35),
                 ((2.9, laenge - 1.0, 0.75), (0, y0 - laenge / 2, 3.05), glas, 0.05),
                 ((2.92, laenge - 0.6, 0.18), (0, y0 - laenge / 2, 2.45), streif, 0.02),
                 ((2.4, laenge - 3, 0.9), (0, y0 - laenge / 2, 0.9), dunkel, 0.1)]
        if ladung == 'container':
            teile = [((2.6, laenge - 1, 0.5), (0, y0 - laenge / 2, 1.2), dunkel, 0.05),
                     ((2.45, laenge - 3, 2.6), (0, y0 - laenge / 2, 2.75), einfaches_material(f'cont_{i}', ['#c0392b', '#2e6da4', '#e8e8e4', '#3d8b5a', '#d9a400'][i % 5], 0.5), 0.05)]
        elif ladung == 'coils':
            teile = [((2.6, laenge - 1, 0.6), (0, y0 - laenge / 2, 1.25), dunkel, 0.05)]
            for k in range(4):
                bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.8, depth=1.3, location=(0, y0 - 3 - k * (laenge - 6) / 3, 2.35), rotation=(0, math.radians(90), 0))
                o = bpy.context.active_object
                o.name = f'{name}_coil_{i}_{k}'
                o.data.materials.append(einfaches_material('zug_coil', '#b9bec2', 0.3, 1.0))
                for x in o.users_collection:
                    x.objects.unlink(o)
                c.objects.link(o)
        for j, (gr, ort, mat, fase) in enumerate(teile):
            bpy.ops.mesh.primitive_cube_add(size=1, location=ort)
            o = bpy.context.active_object
            o.name = f'{name}_{i}_{j}'
            o.scale = gr
            bpy.ops.object.transform_apply(scale=True)
            if fase:
                m = o.modifiers.new('fase', 'BEVEL')
                m.width, m.segments = fase, 3
            o.data.materials.append(mat)
            for x in o.users_collection:
                x.objects.unlink(o)
            c.objects.link(o)
    _geladen[name] = c
    return c


def baue_bahn():
    coll = sammlung('bahn')
    schotter = einfaches_material('welt_schotter', '#827b72', 0.95)
    stahl = einfaches_material('welt_schiene', '#9aa0a6', 0.25, 1.0)
    band('bahn_schotter', K.BAHN, 11.0, 0.32, schotter, coll, 5.0, hoehe_fn=bahn_hoehe)
    for gleis in (-2.25, 2.25):
        for schiene in (-0.72, 0.72):
            lin = K.Linie(K.BAHN, 5.0)
            pkte = [lin.quer(sv, gleis + schiene)[0] for sv in [i * 5.0 for i in range(int(lin.L / 5.0))]]
            band(f'bahn_schiene_{gleis}_{schiene}', pkte, 0.12, 0.52, stahl, coll, 5.0, hoehe_fn=bahn_hoehe)
    # Oberleitungsmasten
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.14, depth=7.5, location=(0, 0, 3.75))
    mast = bpy.context.active_object
    mast.name = 'bahn_mast'
    mast.data.materials.append(einfaches_material('welt_mast', '#8a8f94', 0.5, 0.6))
    for x in mast.users_collection:
        x.objects.unlink(mast)
    lin = K.Linie(K.BAHN, 5.0)
    for i in range(int(lin.L / 60)):
        (px, py), w = lin.quer(i * 60.0, 5.6)
        m = mast.copy()
        m.location = (px, py, bahn_hoehe(px, py) + 0.3)
        coll.objects.link(m)
    print('  Bahn: Strecke, Masten (Züge fahren, siehe baue_verkehr)')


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
    sperre_linie(K.BAHN, 12)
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
            if (int(px // zelle), int(py // zelle)) in gesperrt or K.im_bezirk(px, py, 22) or K.im_becken(px, py, 25) or K.im_see(px, py, 60):
                continue
            if any(abs(px - sx) < 50 and abs(py - sy) < 45 for (_, sx, sy, _) in A.STADTBILD):
                continue
            if any(math.hypot(px - wx, py - wy) < 35 for wx, wy in K.WINDPARK):
                continue
            if max(w * math.exp(-((px - zx) ** 2 + (py - zy) ** 2) / (r * r)) for (zx, zy, r, w) in A.ZENTREN) > 0.25 and K.huegel_maske(px, py) < 0.32:
                if rauschen(px / 230.0 + 21, py / 230.0 - 8) < 0.5:
                    continue                  # bebaut: Grün kommt als Garten-, Straßen- und Flächenbäume (ohne Überschneidung)
                elif rnd.random() > 0.55:     # Parks: dichte Baumgruppen
                    continue
                else:
                    p_park = True
            m = K.huegel_maske(px, py)
            hain = rauschen(px / 170.0 + 40, py / 170.0)
            p = 0.92 * K._smooth(0.12, 0.45, m) + (0.75 if hain > 0.32 else 0.07) * (1 - m)
            if locals().get('p_park'):
                p, p_park = 1.0, False
            # Lichtungen am Hang
            if m > 0.3 and rauschen(px / 300.0 - 7, py / 300.0 + 3) > 0.38:
                p *= 0.15
            if rnd.random() > p:
                continue
            hz = H(px, py)
            if hz < 0.9:                      # unter Wasser oder am Strand: keine Bäume
                continue
            nadel = m > 0.35 and rnd.random() < 0.72 or (m <= 0.35 and rnd.random() < 0.2)
            t = (3 if nadel else 0) + rnd.randint(0, 2)
            pts.append((px, py, hz - 0.3))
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
ZUGWAGEN = {  # Sammlung → (Farbe, Band, Länge, Ladung)
    'zw_personen': ('#eef0f2', '#009fe3', 25.0, None), 'zw_lok': ('#c8cdd2', '#2c3e50', 19.0, None),
    'zw_container': ('#5a5f66', '#5a5f66', 18.0, 'container'), 'zw_coils': ('#5a5f66', '#5a5f66', 18.0, 'coils'),
}


def baue_verkehr():
    coll = sammlung('verkehr')
    for name, (farbe_z, band_z, laenge, ladung) in ZUGWAGEN.items():
        echt = ERSATZ.get(name)
        if echt and baustein_datei(echt):
            continue
        zug_modell(name, 1, farbe_z, band_z, laenge, ladung)
    for fz in K.fahrzeuge() + K.zuege():
        e = instanz(fz['sammlung'], (0, 0, 0), 0, coll, objname=fz['name'])
        e['fahrzeug'] = True


def baue_gras():
    """Echtes 3D-Gras & Wiesenblumen (Geometry-Nodes-Streuung aus realgras.blend) auf freien Grünflächen."""
    arten = ('gras_bueschel_1', 'gras_bueschel_2', 'gras_bueschel_3', 'wiese_blumen_1')
    if not all(baustein_datei(n) for n in arten):
        return
    coll = sammlung('realgras_feld')
    arten_coll = bpy.data.collections.new('_gras_arten')
    BIB.children.link(arten_coll)
    for n in arten:
        src = lade(n)
        for o in src.all_objects:
            if o.type == 'MESH' and o.data is not None:
                k = bpy.data.objects.new(f'gras_proto_{n}_{o.name}', o.data)
                arten_coll.objects.link(k)

    # Gebäude-Grundrisse & versiegelte Flächen einmal rastern, damit kein Gras durch Fundamente/Pools sticht
    gesperrte_boxen = []
    for cname in ['stadtbild', 'wohngebiete', 'bruecken'] + [
        f'bezirk_{k}' for k in K.BEZIRKE if k not in ('werk', 'logistik', 'hafen', 'flughafen')
    ]:
        c = bpy.data.collections.get(cname)
        if c:
            gesperrte_boxen.extend(umrisse_2d(c))

    box_grid = {}
    z_g = 20.0
    for (x0, y0, x1, y1) in gesperrte_boxen:
        for gx in range(int((x0 - 0.5) // z_g), int((x1 + 0.5) // z_g) + 1):
            for gy in range(int((y0 - 0.5) // z_g), int((y1 + 0.5) // z_g) + 1):
                box_grid.setdefault((gx, gy), []).append((x0 - 0.5, y0 - 0.5, x1 + 0.5, y1 + 0.5))

    flaechen_hart = []
    for kenn, fls in A.FLAECHEN.items():
        mx, my = K.BEZIRKE[kenn]['mitte']
        for (a, b, c0, d, stoff) in fls:
            if stoff != 'rasen':
                flaechen_hart.append((mx + a - 0.5, my + b - 0.5, mx + c0 + 0.5, my + d + 0.5))

    bahn_dicht = K.glatt(K.BAHN, 4.0)
    # Straßen, Fluss und Bahntrasse einmalig in ein 5-m-Sperrgitter rastern → O(1) je Graspunkt
    linie_grid = set()
    z_l = 5.0
    for pkte, r_spur in [(K.glatt(v[0], 3.0), v[1] / 2.0 + 2.4) for v in K.STRASSEN.values()] + [
        (K.glatt(K.FLUSS, 5.0), K.FLUSS_BREITE / 2.0 + 4.0),
        (bahn_dicht, 6.0),
    ]:
        rr = int(math.ceil(r_spur / z_l))
        for (px, py) in pkte:
            if not (-1300.0 <= px <= 1300.0 and -660.0 <= py <= 1000.0):
                continue
            cx, cy = int(px // z_l), int(py // z_l)
            for di in range(-rr, rr + 1):
                for dj in range(-rr, rr + 1):
                    if (di * z_l) ** 2 + (dj * z_l) ** 2 <= (r_spur + z_l) ** 2:
                        linie_grid.add((cx + di, cy + dj))

    # Gepflasterte Flächen und versiegelte Bezirke einmal ins 20-m-Boxgrid aufnehmen
    for (x0, y0, x1, y1) in flaechen_hart:
        for gx in range(int(x0 // z_g), int(x1 // z_g) + 1):
            for gy in range(int(y0 // z_g), int(y1 // z_g) + 1):
                box_grid.setdefault((gx, gy), []).append((x0, y0, x1, y1))

    gesperrte_bez = [K.BEZIRKE[k] for k in ('werk', 'logistik', 'hafen', 'flughafen') if k in K.BEZIRKE]
    rnd = random.Random(404)
    pkt_ziel = 35000 if SCHNELL else 150000
    punkte = []
    versuche = 0
    max_versuche = pkt_ziel * 4

    while len(punkte) < pkt_ziel and versuche < max_versuche:
        versuche += 1
        u_zone = rnd.random()
        if u_zone < 0.50:
            # 50 % im direkten Bezirks- und Nahbereich (Villen, Betrieb, Stadt, RZ, Brauerei)
            x = rnd.uniform(-700.0, 750.0)
            y = rnd.uniform(-330.0, 560.0)
        elif u_zone < 0.80:
            x = rnd.uniform(-950.0, 1000.0)
            y = rnd.uniform(-450.0, 740.0)
        else:
            x = rnd.uniform(-1250.0, 1250.0)
            y = rnd.uniform(-620.0, 960.0)
        if K.im_see(x, y, 8.0) or K.im_becken(x, y, 5.0):
            continue
        if (int(x // z_l), int(y // z_l)) in linie_grid:
            continue
        if any(abs(x - b['mitte'][0]) < b['halb'][0] + 2 and abs(y - b['mitte'][1]) < b['halb'][1] + 2 for b in gesperrte_bez):
            continue
        gx, gy = int(x // z_g), int(y // z_g)
        if any(x0 <= x <= x1 and y0 <= y <= y1 for (x0, y0, x1, y1) in box_grid.get((gx, gy), ())):
            continue
        z = H(x, y)
        if z <= K.WASSER_Z + 0.45:
            continue
        punkte.append((x, y, z))

    me = bpy.data.meshes.new('gras_streu_punkte')
    me.from_pydata(punkte, [], [])
    obj = neues_objekt('gras_streufeld', me, coll)

    # Geometry Nodes Modifier: Instanziert realgras-Büschel mit Zufallsrotation und -skalierung
    mod = obj.modifiers.new('GrasStreuung', 'NODES')
    ng = bpy.data.node_groups.new('GN_GrasStreuung', 'GeometryNodeTree')
    ng.interface.new_socket(name='Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket(name='Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    mod.node_group = ng

    n_in = ng.nodes.new('NodeGroupInput')
    n_out = ng.nodes.new('NodeGroupOutput')
    c_info = ng.nodes.new('GeometryNodeCollectionInfo')
    c_info.inputs['Collection'].default_value = arten_coll
    c_info.inputs['Separate Children'].default_value = True
    c_info.inputs['Reset Children'].default_value = True

    inst = ng.nodes.new('GeometryNodeInstanceOnPoints')
    inst.inputs['Pick Instance'].default_value = True

    rnd_rot = ng.nodes.new('FunctionNodeRandomValue')
    rnd_rot.data_type = 'FLOAT'
    rnd_rot.inputs[2].default_value = 0.0
    rnd_rot.inputs[3].default_value = math.tau

    comb_rot = ng.nodes.new('ShaderNodeCombineXYZ')
    rnd_sk = ng.nodes.new('FunctionNodeRandomValue')
    rnd_sk.data_type = 'FLOAT'
    rnd_sk.inputs[2].default_value = 1.00
    rnd_sk.inputs[3].default_value = 1.75

    rnd_idx = ng.nodes.new('FunctionNodeRandomValue')
    rnd_idx.data_type = 'INT'
    rnd_idx.inputs[4].default_value = 0
    rnd_idx.inputs[5].default_value = max(0, len(arten_coll.objects) - 1)

    ng.links.new(n_in.outputs['Geometry'], inst.inputs['Points'])
    ng.links.new(c_info.outputs['Instances'], inst.inputs['Instance'])
    ng.links.new(rnd_idx.outputs[2], inst.inputs['Instance Index'])
    ng.links.new(rnd_rot.outputs[1], comb_rot.inputs['Z'])
    ng.links.new(comb_rot.outputs['Vector'], inst.inputs['Rotation'])
    ng.links.new(rnd_sk.outputs[1], inst.inputs['Scale'])
    ng.links.new(inst.outputs['Instances'], n_out.inputs['Geometry'])
    print(f'  Echtgras (realgras): {len(punkte)} Büschel auf freien Wiesen gestreut')


def _ampel_zustand_setzen(wurzel, zeit=0.0):
    off = float(wurzel.get('ampel_phase_offset', 0.0))
    st = K.ampel_zustand(zeit, off)
    rot_on = 1.0 if st in ('rot', 'rotgelb') else 0.0
    gelb_on = 1.0 if st in ('gelb', 'rotgelb') else 0.0
    gruen_on = 1.0 if st == 'gruen' else 0.0
    for c in wurzel.children_recursive:
        c['ampel_phase_offset'] = off
        if 'ampel_rot' in c.name:
            c['ampel_an'] = rot_on
        elif 'ampel_gelb' in c.name:
            c['ampel_an'] = gelb_on
        elif 'ampel_gruen' in c.name:
            c['ampel_an'] = gruen_on


def baue_ampeln_und_strassenleben():
    """Ampelmasten, Zebrastreifen an Kreuzungen und moderne LED-Straßenlaternen."""
    has_ampel = baustein_datei('ampel_mast')
    has_zebra = baustein_datei('zebrastreifen_kreuzung')
    has_laterne = baustein_datei('strassenlaterne_modern')
    if not (has_ampel or has_zebra or has_laterne):
        return
    coll = sammlung('strassenleben')

    # 1. Ampelanlagen + Zebrastreifen an den 4 Stadtkreuzungen
    ecken = [
        # (dx, dy, dreh_grad, phase_offset s): Ost-West = 0.0 s (t=0 Grün), Nord-Süd = 6.0 s (t=0 Rot)
        (-8.2, 6.8, -90.0, 0.0),    # Ostwärts-Verkehr (Haupt/Nordstraße)
        (8.2, -6.8, 90.0, 0.0),     # Westwärts-Verkehr
        (-6.8, -8.2, 0.0, 6.0),     # Nordwärts-Verkehr (West/Ost)
        (6.8, 8.2, 180.0, 6.0),     # Südwärts-Verkehr
    ]
    zebra_offsets = [(-7.5, 0.0, 90.0), (7.5, 0.0, 90.0), (0.0, -7.5, 0.0), (0.0, 7.5, 0.0)]
    ampel_n = 0
    for idx, (kx, ky) in enumerate(K.KREUZUNGEN):
        z0 = strassen_hoehe(kx, ky) + 0.16
        if has_ampel:
            for ei, (dx, dy, dreh, phase) in enumerate(ecken):
                w = echte_kopie('ampel_mast', (kx + dx, ky + dy, z0), dreh, coll, f'ampel_{idx}_{ei}')
                w['ampel_phase_offset'] = phase
                _ampel_zustand_setzen(w, 0.0)
                ampel_n += 1
        if has_zebra:
            for zi, (dx, dy, dreh) in enumerate(zebra_offsets):
                instanz('zebrastreifen_kreuzung', (kx + dx, ky + dy, strassen_hoehe(kx + dx, ky + dy) + 0.21), dreh, coll, 1.0, f'zebra_{idx}_{zi}')

    # Zebrastreifen auch am Villenbezirk-Übergang
    if has_zebra:
        instanz('zebrastreifen_kreuzung', (-240.0, -245.0, strassen_hoehe(-240.0, -245.0) + 0.21), 90.0, coll, 0.85, 'zebra_villen')

    # 2. Moderne LED-Straßenlaternen entlang der Stadtachsen und Villenstraße
    laternen_n = 0
    if has_laterne:
        achsen = ('hauptstrasse', 'nordstrasse', 'west', 'ost', 'villenstrasse')
        for sname in achsen:
            pkte, breite, _ = K.STRASSEN[sname]
            lin = K.Linie(pkte, 8.0)
            schritt = 26.0 if sname == 'villenstrasse' else 36.0
            vers = breite / 2.0 + 1.15
            seite = 1
            s = 12.0
            while s < lin.L - 12.0:
                (cx, cy), w = lin.an(s)
                s += schritt
                if not (-720.0 <= cx <= 680.0 and -310.0 <= cy <= 620.0):
                    continue
                if K.fluss_abstand(cx, cy) < 26.0:
                    continue
                if any(math.hypot(cx - kx, cy - ky) < 13.0 for (kx, ky) in K.KREUZUNGEN):
                    continue
                (px, py), w = lin.quer(s - schritt, seite * vers)
                z = strassen_hoehe(px, py, sname) + 0.14
                dreh = math.degrees(w) + (0.0 if seite > 0 else 180.0)
                instanz('strassenlaterne_modern', (px, py, z), dreh, coll, 1.0, f'laterne_{sname}_{laternen_n}')
                seite = -seite
                laternen_n += 1
    print(f'  Straßenleben: {ampel_n} Ampelmasten, {laternen_n} moderne Straßenlaternen')


# ---------- Materialveredelung: einfache Farbmaterialien der älteren Bausteine → Fototexturen ----------
# (Schlüsselwort im Materialnamen → Poly-Haven-Kennung, Anteil der Originalfarbe)
VEREDELUNG = [
    (('dach_metall', 'dachhaut'), 'box_profile_metal_sheet', 0.9),
    (('schiefer',), 'ceramic_roof_01', 0.85),
    (('ziegel_band', 'klinker'), 'brick_wall_003', 0.35),
    (('ziegel', 'terracotta'), 'clay_roof_tiles', 0.5),
    (('sandwich', 'trapez', 'stahlblech', 'falz'), 'box_profile_metal_sheet', 0.9),
    (('kies', 'bitumen', 'flachdach'), 'bitumen', 0.8),
    (('putz', 'kalk', 'sockel', 'weiss_arch', 'kalkstein', 'salbei', 'ocker', 'creme'), 'painted_plaster_wall', 1.0),
    (('beton', 'stufe'), 'concrete_floor_01', 0.6),
    (('asphalt',), 'asphalt_02', 0.7),
    (('pflaster', 'vorfeld'), 'concrete_pavement', 0.6),
]
NIE = ('ph_', 'welt_', 'zug_', 'cont_', 'haut', 'haar', 'kleidung', 'emissiv', 'led', 'logo', 'schaefer', 'schild', 'warn',
       'mark', 'monitor', 'screen', 'lack', 'gummi', 'blatt', 'laub', 'nadel', 'rinde', 'spind', 'rack')


def _hex_aus(farbe_lin):
    def s(c):
        c = max(0.0, min(1.0, c))
        return 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055
    return '#' + ''.join(f'{int(round(s(c) * 255)):02x}' for c in farbe_lin[:3])


def materialveredelung():
    getauscht = 0
    for m in list(bpy.data.materials):
        name = m.name.lower()
        if any(name.startswith(n) or n in name for n in NIE) or not m.use_nodes:
            continue
        if any(n.type == 'TEX_IMAGE' for n in m.node_tree.nodes):
            continue
        bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf is None:
            continue
        if 'glas' in name or 'fenster' in name:
            auslassen = (
                'kirchen', 'auto', 'karosserie', 'v_glas_klar', 'klar', 'tuer', 'kaltgang',
                'vitrine', 'sudhaus', 'bruecke', 'gelaender', 'vordach', 'dach',
                'lichtband', 'oberlicht', 'kuehl', 'esg', 'spind', 'rack', 'nt_',
            )
            transp = (
                ('Transmission Weight' in bsdf.inputs and not bsdf.inputs['Transmission Weight'].is_linked
                 and bsdf.inputs['Transmission Weight'].default_value > 0.25)
                or ('Alpha' in bsdf.inputs and not bsdf.inputs['Alpha'].is_linked
                    and bsdf.inputs['Alpha'].default_value < 0.85)
            )
            if not any(w in name for w in auslassen) and not transp:
                bsdf.inputs['Base Color'].default_value = farbe('#050910')
                bsdf.inputs['Roughness'].default_value = min(bsdf.inputs['Roughness'].default_value, 0.03)
                if 'Coat Weight' in bsdf.inputs:
                    bsdf.inputs['Coat Weight'].default_value = 0.90
                    bsdf.inputs['Coat Roughness'].default_value = 0.015
                if 'Emission Strength' in bsdf.inputs and not bsdf.inputs['Emission Strength'].is_linked:
                    nt = m.node_tree
                    geo = nt.nodes.new('ShaderNodeNewGeometry')
                    div = nt.nodes.new('ShaderNodeVectorMath')
                    div.operation = 'DIVIDE'
                    div.inputs[1].default_value = (3.2, 3.2, 3.1)
                    nt.links.new(geo.outputs['Position'], div.inputs[0])
                    flr = nt.nodes.new('ShaderNodeVectorMath')
                    flr.operation = 'FLOOR'
                    nt.links.new(div.outputs[0], flr.inputs[0])
                    wn = nt.nodes.new('ShaderNodeTexWhiteNoise')
                    nt.links.new(flr.outputs[0], wn.inputs['Vector'])
                    mr = nt.nodes.new('ShaderNodeMapRange')
                    mr.inputs['From Min'].default_value = 0.70
                    mr.inputs['From Max'].default_value = 0.78
                    mr.inputs['To Min'].default_value = 0.0
                    mr.inputs['To Max'].default_value = 0.48
                    nt.links.new(wn.outputs['Value'], mr.inputs['Value'])
                    bsdf.inputs['Emission Color'].default_value = farbe('#ffb658')
                    nt.links.new(mr.outputs['Result'], bsdf.inputs['Emission Strength'])
            continue
        treffer = next(((k, a) for worte, k, a in VEREDELUNG if any(w in name for w in worte)), None)
        if not treffer or not pbr.vorhanden(treffer[0]):
            continue
        kennung, anteil = treffer
        basis = bsdf.inputs['Base Color']
        farbe_lin = list(basis.default_value) if not basis.is_linked else [0.7, 0.7, 0.7]
        hell = [min(1.0, c * 1.25) for c in farbe_lin[:3]]       # Textur dunkelt etwas ab: ausgleichen
        neu = pbr.material(kennung, f'ph_ver_{kennung}_{_hex_aus(hell)[1:]}', farbe=_hex_aus(hell), farb_anteil=anteil)
        m.user_remap(neu)
        getauscht += 1
    print(f'  Materialveredelung: {getauscht} Materialien auf Fototexturen umgestellt')


# ---------- 8. Licht, Himmel, Dunst ----------
def baue_licht():
    sc = bpy.context.scene
    welt = bpy.data.worlds.new('welt_himmel')
    sc.world = welt
    welt.use_nodes = True
    nt = welt.node_tree
    bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
    hdri = pbr.datei(A.HIMMEL_HDRI, 'hdri') if getattr(A, 'HIMMEL_HDRI', None) else None
    if hdri:
        # Echter Himmel (Poly Haven): so gedreht, dass seine Sonne genau in Richtung der Sonnenlampe steht;
        # die Sonnenscheibe selbst wird gekappt, die Lampe liefert scharfe Schatten
        import numpy as np
        img = bpy.data.images.load(hdri, check_existing=True)
        w, h = img.size
        px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., :3].sum(-1)
        j, i = np.unravel_index(px.argmax(), px.shape)
        phi = math.pi * (1 - 2 * (i + 0.5) / w)
        tc = knoten(nt, 'ShaderNodeTexCoord', -1000, 0)
        mp = knoten(nt, 'ShaderNodeMapping', -800, 0)
        mp.inputs['Rotation'].default_value[2] = phi - math.radians(90 - A.SONNE_DREHUNG)
        nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
        env = knoten(nt, 'ShaderNodeTexEnvironment', -600, 0)
        env.image = img
        nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
        kappe = knoten(nt, 'ShaderNodeVectorMath', -350, 0, operation='MINIMUM')
        kappe.inputs[1].default_value = (A.HIMMEL_KAPPE,) * 3
        nt.links.new(env.outputs['Color'], kappe.inputs[0])
        nt.links.new(kappe.outputs['Vector'], bg.inputs['Color'])
        print(f'  Himmel: {os.path.basename(hdri)}')
    else:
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
    welt.mist_settings.start = 700
    welt.mist_settings.depth = 6500
    welt.mist_settings.falloff = 'QUADRATIC'
    sonne = bpy.data.lights.new('sonne', 'SUN')
    sonne.energy = A.SONNE_STAERKE
    sonne.angle = math.radians(2.2)
    sonne.color = getattr(A, 'SONNE_FARBE', (1.0, 0.955, 0.9))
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
        cam.clip_end = 120000
        o = neues_objekt('kam_' + kenn, cam, coll)
        o.location, o.rotation_euler = kamera_pose(a['ziel'], a['azimut'], a['neigung'], a['entfernung'])
        if kenn == 'uebersicht':
            bpy.context.scene.camera = o


# ---------- 10. Ablauf ----------
def daecher_grau():
    """Gestaltung grau/anthrazit (11/2026): Ziegeldächer aller Bausteine anthrazit, ohne Farbstich."""
    n = 0
    for m in bpy.data.materials:
        nm = m.name.lower()
        if not m.use_nodes or not any(k in nm for k in ('clay_roof', 'ziegel', 'roof_tiles')):
            continue
        nt = m.node_tree
        p = next((q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'), None)
        if p is None:
            continue
        ein = p.inputs['Base Color']
        if ein.is_linked:
            quelle = ein.links[0].from_socket
            hs = nt.nodes.new('ShaderNodeHueSaturation')
            hs.inputs['Saturation'].default_value = 0.06
            hs.inputs['Value'].default_value = 0.42
            nt.links.new(quelle, hs.inputs['Color'])
            nt.links.new(hs.outputs['Color'], ein)
        else:
            ein.default_value = (0.045, 0.05, 0.056, 1.0)
        n += 1
    print(f'  Dächer anthrazit: {n} Materialien')


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global BIB
    BIB = bpy.data.collections.new('_bib')
    bpy.context.scene.collection.children.link(BIB)
    print('Produktwelt: Landschaft …')
    baue_landschaft()
    print('Produktwelt: Bezirke …')
    bestuecke_bezirke()
    bezirksbebauung()
    bezirksgruen()
    print('Produktwelt: Ufer-Quartier, Allee, Brücken …')
    quartier.baue(sys.modules[__name__])
    print('Produktwelt: Stadtmitte am Nordufer …')
    stadtmitte.baue(sys.modules[__name__])
    print('Produktwelt: Bahn …')
    baue_bahn()
    print('Produktwelt: Wald & Gras …')
    baue_wald()
    baue_gras()
    print('Produktwelt: Verkehr & Straßenleben …')
    baue_verkehr()
    baue_ampeln_und_strassenleben()
    materialveredelung()
    daecher_grau()
    baue_licht()
    baue_kameras()
    # Bibliothek aus der Ansichtsebene nehmen (Instanzen rendern trotzdem)
    lc = bpy.context.view_layer.layer_collection.children.get('_bib')
    if lc:
        lc.exclude = True
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = 2560, 1440
    for img in bpy.data.images:          # Fotomaterialien (ph:…) nicht einpacken, sie liegen in assets/polyhaven/
        if img.filepath and not img.packed_file and not img.name.startswith('ph:'):
            try:
                img.pack()
            except RuntimeError:
                pass
    bpy.ops.wm.save_as_mainfile(filepath=ZIEL, compress=True)
    print('Gespeichert:', ZIEL)


if __name__ == '__main__':
    main()
