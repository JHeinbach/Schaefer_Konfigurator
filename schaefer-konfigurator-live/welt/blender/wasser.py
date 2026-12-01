"""
SCHÄFER Produktwelt – fließendes Wasser (Shader, ohne Simulation)

Inhalt
  - fluss_material(name, …): Flusswasser, das entlang der UV-V-Richtung (Bogenlänge in m) strömt.
    Zwei gegeneinander versetzte Strömungsphasen werden überblendet („Flow-Map“-Verfahren), Periode
    = karte.SCHLEIFE_S → Fahrten und Schleifen bleiben nahtlos. Strömungsstreifen, Kräuselwellen, Schaum
    am Ufer (UV-U nahe 0/1), tiefes Blaugrün in der Mitte, hellere Uferzone.
  - see_material(name, …): stehendes Gewässer: Windwellen ziehen langsam in Windrichtung (gleiches
    Überblendverfahren in Weltkoordinaten), Fernglanz bleibt ruhig.
  - zeit_knoten(nt): Wertknoten mit Treiber „frame“ → Sekunden (einfacher Ausdruck, läuft ohne Python-Ausführung).
"""
import math

import bpy


def _hex(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1.0,)


def _k(nt, typ, x, y, **werte):
    n = nt.nodes.new(typ)
    n.location = (x, y)
    for k, v in werte.items():
        setattr(n, k, v)
    return n


def _math(nt, op, a, b=None, x=0, y=0, clamp=False):
    n = _k(nt, 'ShaderNodeMath', x, y, operation=op)
    n.use_clamp = clamp
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def _mad(nt, a, b, c, x=0, y=0, clamp=False):
    """a · b + c (Sockel oder Zahlen)."""
    n = _k(nt, 'ShaderNodeMath', x, y, operation='MULTIPLY_ADD')
    n.use_clamp = clamp
    for i, v in enumerate((a, b, c)):
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def zeit_knoten(nt, fps=24, x=-2600, y=0):
    """Sekunden seit Bild 0 (Treiber auf einem Wertknoten)."""
    v = _k(nt, 'ShaderNodeValue', x, y)
    v.label = 'zeit_s'
    fc = v.outputs[0].driver_add('default_value')
    fc.driver.type = 'SCRIPTED'
    fc.driver.expression = f'frame / {float(fps)}'
    return v.outputs[0]


def _phasen(nt, zeit, periode, x, y):
    """Zwei Sägezahn-Phasen (0…1, um 0,5 versetzt) und das Überblendgewicht von Phase B."""
    p = _math(nt, 'DIVIDE', zeit, periode, x, y)
    pa = _math(nt, 'FRACT', p, None, x + 160, y)
    pb = _math(nt, 'FRACT', _math(nt, 'ADD', p, 0.5, x + 160, y - 120), None, x + 320, y - 120)
    # Gewicht B = |2·pa − 1|  (A ist bei pa = 0/1 unsichtbar, dort springt es zurück)
    w = _math(nt, 'ABSOLUTE', _mad(nt, pa, 2.0, -1.0, x + 320, y + 120), None, x + 480, y + 120)
    return pa, pb, w


def _verschoben(nt, basis, phase, richtung, weg, x, y):
    """basis + richtung · (phase · weg) als Vektor."""
    s = _math(nt, 'MULTIPLY', phase, weg, x, y)
    vm = _k(nt, 'ShaderNodeVectorMath', x + 160, y, operation='SCALE')
    nt.links.new(richtung, vm.inputs[0])
    nt.links.new(s, vm.inputs['Scale'])
    add = _k(nt, 'ShaderNodeVectorMath', x + 320, y, operation='ADD')
    nt.links.new(basis, add.inputs[0])
    nt.links.new(vm.outputs[0], add.inputs[1])
    return add.outputs[0]


def _rauschen(nt, vek, skala, detail, x, y, verzerr=0.0, rau=0.55):
    n = _k(nt, 'ShaderNodeTexNoise', x, y)
    n.inputs['Scale'].default_value = skala
    n.inputs['Detail'].default_value = detail
    n.inputs['Roughness'].default_value = rau
    n.inputs['Distortion'].default_value = verzerr
    nt.links.new(vek, n.inputs['Vector'])
    return n.outputs['Fac']


def _mix(nt, a, b, w, x, y):
    m = _k(nt, 'ShaderNodeMix', x, y)
    m.data_type = 'FLOAT'
    nt.links.new(w, m.inputs['Factor'])
    nt.links.new(a, m.inputs['A'])
    nt.links.new(b, m.inputs['B'])
    return m.outputs['Result']


def _grund(m, farbe_tief):
    m.use_nodes = True
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = _hex(farbe_tief)
    p.inputs['Roughness'].default_value = 0.03
    p.inputs['IOR'].default_value = 1.333
    if 'Specular IOR Level' in p.inputs:
        p.inputs['Specular IOR Level'].default_value = 0.65
    m.diffuse_color = _hex(farbe_tief)
    return nt, p


def fluss_material(name='welt_wasser_fluss', tempo=1.4, periode=6.0, breite=46.0, richtung=-1.0, fps=24):
    """Flusswasser. UV: U quer (0…1), V = Bogenlänge in m. richtung −1 → Strömung zu kleineren V (nach Westen).
    periode (s) muss SCHLEIFE_S ganzzahlig teilen."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    if m.node_tree and len(m.node_tree.nodes) > 3:
        return m
    nt, p = _grund(m, '#10302f')
    uv = _k(nt, 'ShaderNodeUVMap', -2600, -400)
    sep = _k(nt, 'ShaderNodeSeparateXYZ', -2400, -400)
    nt.links.new(uv.outputs['UV'], sep.inputs['Vector'])
    # Koordinaten in Metern: X = quer (U · Breite), Y = längs (V)
    quer = _math(nt, 'MULTIPLY', sep.outputs['X'], breite, -2200, -300)
    komb = _k(nt, 'ShaderNodeCombineXYZ', -2000, -400)
    nt.links.new(quer, komb.inputs['X'])
    nt.links.new(sep.outputs['Y'], komb.inputs['Y'])
    basis = komb.outputs['Vector']
    # Strömung in der Mitte schneller als am Ufer: Versatz längs ∝ (1 − (2U−1)²)
    u2 = _mad(nt, sep.outputs['X'], 2.0, -1.0, -2200, -700)
    profil = _math(nt, 'SUBTRACT', 1.0, _math(nt, 'POWER', u2, 2.0, -2000, -700), -1850, -700)
    profil = _mad(nt, profil, 0.65, 0.35, -1700, -700)
    zeit = zeit_knoten(nt, fps, -2600, 300)
    pa, pb, w = _phasen(nt, zeit, periode, -2300, 300)
    rvec = _k(nt, 'ShaderNodeCombineXYZ', -1700, 100)
    nt.links.new(_math(nt, 'MULTIPLY', profil, richtung, -1550, -700), rvec.inputs['Y'])
    weg = tempo * periode
    lagen = []
    for i, ph in enumerate((pa, pb)):
        v = _verschoben(nt, basis, ph, rvec.outputs['Vector'], weg, -1500, 200 - i * 600)
        # zweite Phase zusätzlich quer versetzt, damit sich die Muster nicht decken
        if i == 1:
            v2 = _k(nt, 'ShaderNodeVectorMath', -1000, -400, operation='ADD')
            v2.inputs[1].default_value = (17.3, 5.1, 0.0)
            nt.links.new(v, v2.inputs[0])
            v = v2.outputs[0]
        # Längs gestreckte Strömungsstreifen (Y gestaucht) + Kräuselung
        streck = _k(nt, 'ShaderNodeVectorMath', -850, 200 - i * 600, operation='MULTIPLY')
        streck.inputs[1].default_value = (1.0, 0.22, 1.0)
        nt.links.new(v, streck.inputs[0])
        streifen = _rauschen(nt, streck.outputs[0], 0.35, 4.0, -650, 300 - i * 600, verzerr=0.6)
        kraus = _rauschen(nt, v, 1.1, 7.0, -650, 100 - i * 600, rau=0.62)
        welle = _rauschen(nt, v, 0.22, 4.0, -650, -100 - i * 600, verzerr=0.4)
        lagen.append((streifen, kraus, welle))
    streifen = _mix(nt, lagen[0][0], lagen[1][0], w, -400, 300)
    kraus = _mix(nt, lagen[0][1], lagen[1][1], w, -400, 100)
    welle = _mix(nt, lagen[0][2], lagen[1][2], w, -400, -100)
    hoehe = _mad(nt, kraus, 0.35, _mad(nt, welle, 0.6, -0.2, -360, -250), -220, 0)
    bump = _k(nt, 'ShaderNodeBump', 0, -300)
    bump.inputs['Strength'].default_value = 0.32
    bump.inputs['Distance'].default_value = 0.5
    nt.links.new(hoehe, bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    # Farbe: Mitte tief, Uferzone heller/grünlicher, Strömungsstreifen leicht heller
    ufer = _math(nt, 'ABSOLUTE', u2, None, -1700, -900)
    ufer_r = _k(nt, 'ShaderNodeMapRange', -1500, -900)
    ufer_r.inputs['From Min'].default_value = 0.55
    ufer_r.inputs['From Max'].default_value = 0.97
    nt.links.new(ufer, ufer_r.inputs['Value'])
    rampe = _k(nt, 'ShaderNodeValToRGB', -300, 600)
    rampe.color_ramp.elements[0].color = _hex('#0a1f22')
    rampe.color_ramp.elements[1].color = _hex('#33473a')
    rampe.color_ramp.elements.new(0.6).color = _hex('#132e2e')
    tiefe = _mad(nt, streifen, 0.25, ufer_r.outputs['Result'], -200, 800)
    nt.links.new(tiefe, rampe.inputs['Fac'])
    # Schaum: feine weiße Streifen am Ufer, wo die Strömung bricht
    schaum_r = _k(nt, 'ShaderNodeMapRange', -200, 450)
    schaum_r.inputs['From Min'].default_value = 0.6
    schaum_r.inputs['From Max'].default_value = 0.72
    nt.links.new(streifen, schaum_r.inputs['Value'])
    schaum = _math(nt, 'MULTIPLY', schaum_r.outputs['Result'],
                   _math(nt, 'POWER', ufer_r.outputs['Result'], 7.0, -200, 300), 0, 450)
    schaum = _math(nt, 'MULTIPLY', schaum, 0.45, 150, 450, clamp=True)
    farbe = _k(nt, 'ShaderNodeMix', 300, 600)
    farbe.data_type = 'RGBA'
    nt.links.new(schaum, farbe.inputs['Factor'])
    nt.links.new(rampe.outputs['Color'], farbe.inputs['A'])
    farbe.inputs['B'].default_value = _hex('#c9d3cf')
    nt.links.new(farbe.outputs['Result'], p.inputs['Base Color'])
    rau = _mad(nt, schaum, 0.5, 0.03, 300, 300)
    nt.links.new(rau, p.inputs['Roughness'])
    return m


def see_material(name='welt_wasser', wind=(0.7, 0.35), tempo=0.6, periode=12.0, fps=24):
    """Stehendes Gewässer (See, Meer, Hafenbecken): Windwellen in Weltkoordinaten, ziehen langsam."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    if m.node_tree and len(m.node_tree.nodes) > 3:
        return m
    nt, p = _grund(m, '#123036')
    geo = _k(nt, 'ShaderNodeNewGeometry', -2600, -400)
    zeit = zeit_knoten(nt, fps, -2600, 300)
    pa, pb, w = _phasen(nt, zeit, periode, -2300, 300)
    r = _k(nt, 'ShaderNodeCombineXYZ', -1700, 100)
    L = math.hypot(*wind)
    r.inputs['X'].default_value = wind[0] / L
    r.inputs['Y'].default_value = wind[1] / L
    lagen = []
    for i, ph in enumerate((pa, pb)):
        v = _verschoben(nt, geo.outputs['Position'], ph, r.outputs['Vector'], tempo * periode, -1500, 200 - i * 500)
        if i == 1:
            v2 = _k(nt, 'ShaderNodeVectorMath', -1000, -300, operation='ADD')
            v2.inputs[1].default_value = (31.0, -12.0, 0.0)
            nt.links.new(v, v2.inputs[0])
            v = v2.outputs[0]
        wind_lang = _rauschen(nt, v, 0.05, 3.0, -700, 200 - i * 500, verzerr=0.8)
        kraus = _rauschen(nt, v, 0.9, 6.0, -700, 0 - i * 500, rau=0.6)
        lagen.append((wind_lang, kraus))
    wl = _mix(nt, lagen[0][0], lagen[1][0], w, -400, 200)
    kr = _mix(nt, lagen[0][1], lagen[1][1], w, -400, 0)
    hoehe = _mad(nt, kr, 0.35, wl, -200, 0)
    bump = _k(nt, 'ShaderNodeBump', 0, -200)
    bump.inputs['Strength'].default_value = 0.12
    bump.inputs['Distance'].default_value = 0.4
    nt.links.new(hoehe, bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    fl = _rauschen(nt, geo.outputs['Position'], 0.006, 3.0, -700, 600)
    rampe = _k(nt, 'ShaderNodeValToRGB', -400, 600)
    rampe.color_ramp.elements[0].color = _hex('#0d262c')
    rampe.color_ramp.elements[1].color = _hex('#1d4a4e')
    nt.links.new(fl, rampe.inputs['Fac'])
    nt.links.new(rampe.outputs['Color'], p.inputs['Base Color'])
    return m
