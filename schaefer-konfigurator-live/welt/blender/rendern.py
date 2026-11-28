# =====================================================================
# SCHÄFER Produktwelt – Rendern: Standbilder, Schleifen, Kamerafahrten, Hotspots
# ---------------------------------------------------------------------
# Aufruf:  Blender -b welt/blender/welt.blend --python welt/blender/rendern.py -- <auftrag> [<name>] [--vorschau]
#   standbild <ansicht>      → welt/.render/standbild/<ansicht>.png   (3840 × 2160)
#   schleife <ansicht>       → welt/.render/schleife/<ansicht>/0001…  (2560 × 1440, SCHLEIFE_BILDER Bilder, nahtlos; „alles“ nur für die Übersicht)
#   fahrt <bezirk>           → welt/.render/fahrt/<bezirk>-hin/…  und  …/<bezirk>-zurueck/…
#   anker                    → welt/daten/anker.json (Hotspot-Lagen in jeder Ansicht, 0…1)
#   alles                    → alles oben, nacheinander
#   --vorschau               → klein und schnell nach welt/.render/vorschau/ (zum Prüfen)
#
# Inhalt
#   1. Zeit und Bewegung (Fahrzeuge, Rotoren, Lüfter) als Schlüsselbilder für einen Bildbereich
#   2. Dächer: abheben und ausblenden (Materialien mit Objekt-Eigenschaft dach_alpha)
#   3. Kamera: Pose aus Ansicht, Flug Übersicht ↔ Bezirk (weich, logarithmischer Zoom)
#   4. Qualität und Ausgabe
#   5. Aufträge
#
# Zeit: Jede Schleife zeigt t = 0 … SCHLEIFE_S. Die Hinfahrt endet bei t = 0 (= erstes Bild der Bezirksschleife),
# die Rückfahrt beginnt bei t = 0 und endet bei t = FAHRT_S (dort setzt die Übersichtsschleife ein: currentTime = FAHRT_S).
# =====================================================================
import bpy
import json
import math
import os
import sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
import karte as K      # noqa: E402
import ansichten as A  # noqa: E402
import welt as W       # noqa: E402

WELT = os.path.abspath(os.path.join(HIER, '..'))
RENDER = os.path.join(WELT, '.render')
FAHRT_S = 3.0
FAHRT_BILDER = int(FAHRT_S * K.FPS)
SC = bpy.context.scene
_neu = W.pbr.bilder_neu_verknuepfen()      # Fotomaterialien auf diesem Gerät finden (assets/polyhaven/)
if _neu:
    print(f'  Fotomaterialien neu verknüpft: {_neu}')


def ease(t):
    t = min(1.0, max(0.0, t))
    return t * t * t * (t * (6 * t - 15) + 10)


# ---------- 1. Bewegung ----------
_LINIEN = {k: K.Linie(v[0]) for k, v in K.STRASSEN.items()}
_LINIEN['bahn'] = K.Linie(K.BAHN)
_FZ = {f['name']: f for f in K.fahrzeuge() + K.zuege()}
STRASSEN_Z = {'autobahn': 0.22, 'hauptstrasse': 0.18, 'nordstrasse': 0.18, 'villenstrasse': 0.16}


def loesche_animation(o):
    if o.animation_data:
        o.animation_data_clear()


def _basis_vec(o, key, wert):
    v = o.get(key)
    if v is None:
        v = list(wert)
        o[key] = v
    return list(v)


def _animiere_maschine(o, rng, zeit_von_bild):
    """Nahtlos 12-s-periodische Animation von Produktions- und Abfüllmaschinen."""
    name = o.name
    loesche_animation(o)
    bloc = _basis_vec(o, 'basis_loc', o.location)
    brot = _basis_vec(o, 'basis_rot', o.rotation_euler)
    if '__maschine_haspel_dreh_x' in name:
        for f in rng:
            o.rotation_euler = (brot[0] + math.tau * 2 * zeit_von_bild(f) / K.SCHLEIFE_S, brot[1], brot[2])
            o.keyframe_insert('rotation_euler', index=0, frame=f)
    elif '__maschine_presse_hub_z' in name or '__maschine_abkant_hub_z' in name:
        z_hub = 0.36 if 'presse' in name else 0.32
        zyklen = 3 if 'presse' in name else 2
        for f in rng:
            ph = math.tau * zyklen * zeit_von_bild(f) / K.SCHLEIFE_S
            o.location = (bloc[0], bloc[1], bloc[2] - z_hub * 0.5 * (1.0 - math.cos(ph)))
            o.keyframe_insert('location', index=2, frame=f)
    elif '__maschine_presse_schieb_x' in name:
        for f in rng:
            ph = math.tau * 3 * zeit_von_bild(f) / K.SCHLEIFE_S
            o.location = (bloc[0] + 0.50 * math.sin(ph), bloc[1], bloc[2])
            o.keyframe_insert('location', index=0, frame=f)
    elif '__maschine_rob' in name and name.endswith('_z'):
        vers = 0.0 if 'rob1' in name else 1.2
        for f in rng:
            ph = math.tau * 2 * zeit_von_bild(f) / K.SCHLEIFE_S + vers
            o.rotation_euler = (brot[0], brot[1], brot[2] + 0.55 * math.sin(ph))
            o.keyframe_insert('rotation_euler', index=2, frame=f)
    elif '__maschine_rob' in name and name.endswith('_y'):
        vers = 0.0 if 'rob1' in name else 1.2
        for f in rng:
            ph = math.tau * 4 * zeit_von_bild(f) / K.SCHLEIFE_S + vers
            o.rotation_euler = (brot[0], brot[1] + 0.25 * math.sin(ph), brot[2])
            o.keyframe_insert('rotation_euler', index=1, frame=f)
    elif '__maschine_kran_y' in name:
        for f in rng:
            ph = math.tau * zeit_von_bild(f) / K.SCHLEIFE_S
            o.location = (bloc[0], bloc[1] + 3.6 * math.sin(ph), bloc[2])
            o.keyframe_insert('location', index=1, frame=f)
    elif '__maschine_lochblech_band_x_' in name:
        schritt = 2.75
        for f in rng:
            u = (3.0 * zeit_von_bild(f) / K.SCHLEIFE_S) % 1.0
            o.location = (bloc[0] + schritt * u, bloc[1], bloc[2])
            o.keyframe_insert('location', index=0, frame=f)
    elif '__brauerei_fueller_dreh_z' in name:
        for f in rng:
            o.rotation_euler = (brot[0], brot[1], brot[2] + math.tau * 2 * zeit_von_bild(f) / K.SCHLEIFE_S)
            o.keyframe_insert('rotation_euler', index=2, frame=f)
    elif '__brauerei_keg_band_x_' in name:
        schritt = 2.2
        for f in rng:
            u = (3.0 * zeit_von_bild(f) / K.SCHLEIFE_S) % 1.0
            o.location = (bloc[0] + schritt * u, bloc[1], bloc[2])
            o.keyframe_insert('location', index=0, frame=f)
    if o.animation_data and o.animation_data.action:
        for fc in o.animation_data.action.fcurves:
            pts = fc.keyframe_points
            for i, kp in enumerate(pts):
                if ('band_x_' in name) and i + 1 < len(pts) and pts[i + 1].co[1] < kp.co[1] - 0.5:
                    kp.interpolation = 'CONSTANT'
                else:
                    kp.interpolation = 'LINEAR'


def setze_bewegung(bilder, zeit_von_bild):
    """Schlüsselbilder für alle bewegten Objekte im Bildbereich (inkl. je einem Bild davor/danach für Bewegungsunschärfe)."""
    rng = range(bilder[0] - 1, bilder[1] + 2)
    for o in bpy.data.objects:
        if o.get('fahrzeug'):
            fz = _FZ.get(o.name)
            if not fz:
                continue
            loesche_animation(o)
            lin = _LINIEN[fz['strasse']]
            for f in rng:
                x, y, w, sichtbar = K.fahrzeug_lage(fz, lin, zeit_von_bild(f))
                z = W.bahn_hoehe(x, y) + 0.55 if fz['strasse'] == 'bahn' else W.strassen_hoehe(x, y, fz['strasse']) + STRASSEN_Z.get(fz['strasse'], 0.2)
                o.location = (x, y, z)
                # Baustein-Front zeigt nach −Y; Fahrtrichtung w (0 = +X) → Drehung w + 90°
                o.rotation_euler = (0, 0, w + math.pi / 2)
                o.hide_render = not sichtbar
                o.keyframe_insert('location', frame=f)
                o.keyframe_insert('rotation_euler', index=2, frame=f)
                o.keyframe_insert('hide_render', frame=f)
            for fc in o.animation_data.action.fcurves:
                if fc.data_path == 'rotation_euler':
                    # Winkel stetig halten (kein Sprung über ±π)
                    pts = fc.keyframe_points
                    for i in range(1, len(pts)):
                        d = pts[i].co[1] - pts[i - 1].co[1]
                        pts[i].co[1] -= round(d / math.tau) * math.tau
                for kp in fc.keyframe_points:
                    kp.interpolation = 'CONSTANT' if fc.data_path == 'hide_render' else 'LINEAR'
        elif '__rotor' in o.name or '__luefter' in o.name:
            loesche_animation(o)
            basis = _basis_vec(o, 'basis_rot', o.rotation_euler)
            achse, umdrehungen = (1, 2) if '__rotor' in o.name else (2, 6)   # je Schleife
            for f in rng:
                r = list(basis)
                r[achse] = basis[achse] + math.tau * umdrehungen * zeit_von_bild(f) / K.SCHLEIFE_S
                o.rotation_euler = r
                o.keyframe_insert('rotation_euler', index=achse, frame=f)
            for fc in o.animation_data.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = 'LINEAR'
        elif o.get('ampel_phase_offset') is not None and any(s in o.name for s in ('ampel_rot', 'ampel_gelb', 'ampel_gruen')):
            loesche_animation(o)
            off = float(o['ampel_phase_offset'])
            for f in rng:
                st = K.ampel_zustand(zeit_von_bild(f), off)
                if 'ampel_rot' in o.name:
                    val = 1.0 if st in ('rot', 'rotgelb') else 0.0
                elif 'ampel_gelb' in o.name:
                    val = 1.0 if st in ('gelb', 'rotgelb') else 0.0
                else:
                    val = 1.0 if st == 'gruen' else 0.0
                o['ampel_an'] = val
                o.keyframe_insert('["ampel_an"]', frame=f)
            if o.animation_data and o.animation_data.action:
                for fc in o.animation_data.action.fcurves:
                    for kp in fc.keyframe_points:
                        kp.interpolation = 'CONSTANT'
        elif any(s in o.name for s in ('__maschine_', '__brauerei_fueller_', '__brauerei_keg_band_')):
            _animiere_maschine(o, rng, zeit_von_bild)


# ---------- 2. Dächer ----------
def daecher(bezirk=None):
    out = []
    for o in bpy.data.objects:
        if o.get('abnehmbar') and '__' in o.name:
            kenn = o.name.split('_')[0]
            if bezirk is None or kenn == bezirk:
                out.append(o)
    return out


def dach_material_vorbereiten(wurzel):
    """Alle Dachteile bekommen eigene Materialien mit Transparenz über die Objekt-Eigenschaft dach_alpha."""
    teile = [wurzel] + list(wurzel.children_recursive)
    for o in teile:
        o['dach_alpha'] = 1.0
        if o.type != 'MESH':
            continue
        for slot in o.material_slots:
            m = slot.material
            if not m or m.name.startswith('dach~'):
                continue
            neu = bpy.data.materials.get('dach~' + m.name)
            if not neu:
                neu = m.copy()
                neu.name = 'dach~' + m.name
                neu.use_nodes = True
                nt = neu.node_tree
                ausgang = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
                if ausgang and ausgang.inputs['Surface'].links:
                    quelle = ausgang.inputs['Surface'].links[0].from_socket
                    attr = nt.nodes.new('ShaderNodeAttribute')
                    attr.attribute_type = 'OBJECT'
                    attr.attribute_name = 'dach_alpha'
                    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
                    mix = nt.nodes.new('ShaderNodeMixShader')
                    nt.links.new(attr.outputs['Fac'], mix.inputs['Fac'])
                    nt.links.new(tr.outputs['BSDF'], mix.inputs[1])
                    nt.links.new(quelle, mix.inputs[2])
                    nt.links.new(mix.outputs['Shader'], ausgang.inputs['Surface'])
                try:
                    neu.blend_method = 'HASHED'
                except (AttributeError, TypeError):
                    pass
            slot.link = 'OBJECT'
            slot.material = neu


def setze_daecher(bezirk_offen, bilder=None, verlauf=None):
    """bezirk_offen: dessen Dächer sind ab (oder werden mit verlauf(f) → 0…1 abgenommen). Alle anderen bleiben drauf."""
    for w in daecher():
        loesche_animation(w)
        for t in w.children_recursive:
            loesche_animation(t)
        if 'basis_z' not in w:
            w['basis_z'] = w.location.z
        kenn = w.name.split('_')[0]
        if kenn != bezirk_offen:
            w.location.z = w['basis_z']
            w.hide_render = False
            for t in [w] + list(w.children_recursive):
                t['dach_alpha'] = 1.0
                t.hide_render = False
            continue
        if verlauf is None:
            w.hide_render = True
            for t in w.children_recursive:
                t.hide_render = True
            continue
        dach_material_vorbereiten(w)
        for f in range(bilder[0] - 1, bilder[1] + 2):
            v = verlauf(f)
            w.location.z = w['basis_z'] + 22.0 * ease(v)
            w.keyframe_insert('location', index=2, frame=f)
            for t in [w] + list(w.children_recursive):
                t['dach_alpha'] = 1.0 - ease(min(1.0, v * 1.25))
                t.keyframe_insert('["dach_alpha"]', frame=f)
                t.hide_render = v >= 0.999
                t.keyframe_insert('hide_render', frame=f)


# ---------- 3. Kamera ----------
def kamera():
    cam = bpy.data.objects.get('kam_flug')
    if not cam:
        cam = bpy.data.objects.new('kam_flug', bpy.data.cameras.new('kam_flug'))
        SC.collection.objects.link(cam)
        cam.data.sensor_width = 36
        cam.data.clip_start = 1.0
        cam.data.clip_end = 120000
    SC.camera = cam
    return cam


def setze_pose(cam, a):
    cam.location, cam.rotation_euler = W.kamera_pose(a['ziel'], a['azimut'], a['neigung'], a['entfernung'])
    cam.data.lens = a['brennweite']


def zwischen(a, b, t):
    """Flug: Ziel und Winkel weich, Entfernung logarithmisch – gleichmäßiges Heranzoomen."""
    e = ease(t)
    ziel = tuple(a['ziel'][i] + (b['ziel'][i] - a['ziel'][i]) * e for i in range(3))
    # Höhe der Bahn: in der Mitte etwas steiler, wirkt wie ein Anflug
    neigung = a['neigung'] + (b['neigung'] - a['neigung']) * e + math.sin(math.pi * e) * 6
    az = a['azimut'] + (b['azimut'] - a['azimut']) * e
    entf = math.exp(math.log(a['entfernung']) + (math.log(b['entfernung']) - math.log(a['entfernung'])) * ease(min(1.0, t * 1.08)))
    lens = a['brennweite'] + (b['brennweite'] - a['brennweite']) * e
    return {'ziel': ziel, 'azimut': az, 'neigung': neigung, 'entfernung': entf, 'brennweite': lens}


def setze_flug(cam, von, nach, n):
    loesche_animation(cam)
    loesche_animation(cam.data)
    for f in range(0, n + 2):
        p = zwischen(von, nach, (f - 1) / (n - 1))
        setze_pose(cam, p)
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_euler', frame=f)
        cam.data.keyframe_insert('lens', frame=f)


# ---------- 4. Qualität und Ausgabe ----------
ENTWURF = '--entwurf' in sys.argv


def qualitaet(art, vorschau):
    r = SC.render
    if ENTWURF and not vorschau:
        r.resolution_x, r.resolution_y, SC.cycles.samples = 1280, 720, 16
    elif vorschau:
        # WELT_VORSCHAU="1920x1080x96" für ein schärferes Probebild
        b, h, sp = (int(v) for v in os.environ.get('WELT_VORSCHAU', '1280x720x24').split('x'))
        r.resolution_x, r.resolution_y, SC.cycles.samples = b, h, sp
    elif art == 'standbild':
        r.resolution_x, r.resolution_y, SC.cycles.samples = 3840, 2160, 384
    elif art == 'fahrt':
        # Fahrten sind in Bewegung: Full HD genügt, startet schneller; das Ziel ist ein 4K-Standbild
        r.resolution_x, r.resolution_y, SC.cycles.samples = 1920, 1080, int(os.environ.get('WELT_SAMPLES', '64'))
    else:
        r.resolution_x, r.resolution_y, SC.cycles.samples = 2560, 1440, int(os.environ.get('WELT_SAMPLES', '64'))
    r.resolution_percentage = 100
    SC.cycles.adaptive_threshold = 0.01 if art == 'standbild' else 0.03
    SC.cycles.use_adaptive_sampling = True
    r.use_motion_blur = art != 'standbild'
    r.motion_blur_shutter = 0.45
    r.use_persistent_data = True
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGB'
    r.image_settings.color_depth = '8'


def ziel_ordner(*teile, vorschau=False):
    pfad = os.path.join(RENDER, 'vorschau' if vorschau else '', *teile)
    os.makedirs(pfad if not pfad.endswith('.png') else os.path.dirname(pfad), exist_ok=True)
    return pfad


def render_bild(pfad):
    SC.render.filepath = pfad
    bpy.ops.render.render(write_still=True)


def render_folge(ordner, n):
    SC.frame_start, SC.frame_end = 1, n
    SC.render.filepath = ordner.rstrip('/') + '/'
    bpy.ops.render.render(animation=True)


# ---------- 5. Aufträge ----------
def offen_in(ansicht):
    return None if ansicht == 'uebersicht' else ansicht


def standbild(ansicht, vorschau):
    qualitaet('standbild', vorschau)
    SC.frame_set(1)
    setze_bewegung((1, 1), lambda f: 1.0)
    setze_daecher(offen_in(ansicht))
    cam = kamera()
    loesche_animation(cam)
    loesche_animation(cam.data)
    setze_pose(cam, A.ANSICHTEN[ansicht])
    SC.frame_set(1)
    render_bild(ziel_ordner('standbild', f'{ansicht}.png', vorschau=vorschau))


def schleife(ansicht, vorschau, n=None):
    qualitaet('schleife', vorschau)
    n = n or K.SCHLEIFE_BILDER
    setze_bewegung((1, n), lambda f: (f - 1) / K.FPS)
    setze_daecher(offen_in(ansicht))
    cam = kamera()
    loesche_animation(cam)
    loesche_animation(cam.data)
    setze_pose(cam, A.ANSICHTEN[ansicht])
    render_folge(ziel_ordner('schleife', ansicht, vorschau=vorschau), n)


def fahrt(bezirk, vorschau, nur=None):
    n = FAHRT_BILDER
    qualitaet('fahrt', vorschau)
    cam = kamera()
    if nur in (None, 'hin'):
        # Hin: t = −FAHRT_S … 0, Dach geht ab 45 % bis 90 % des Flugs ab
        setze_bewegung((1, n), lambda f: (f - 1 - n) / K.FPS + 1 / K.FPS)
        setze_daecher(bezirk, (1, n), lambda f: (((f - 1) / (n - 1)) - 0.45) / 0.45)
        setze_flug(cam, A.ANSICHTEN['uebersicht'], A.ANSICHTEN[bezirk], n)
        render_folge(ziel_ordner('fahrt', f'{bezirk}-hin', vorschau=vorschau), n)
    if nur in (None, 'zurueck'):
        # Zurück: t = 0 … FAHRT_S, Dach kommt in den ersten 45 % zurück
        setze_bewegung((1, n), lambda f: (f - 1) / K.FPS)
        setze_daecher(bezirk, (1, n), lambda f: 1.0 - ((f - 1) / (n - 1)) / 0.45)
        setze_flug(cam, A.ANSICHTEN[bezirk], A.ANSICHTEN['uebersicht'], n)
        render_folge(ziel_ordner('fahrt', f'{bezirk}-zurueck', vorschau=vorschau), n)


def anker_ort(spec):
    """Weltkoordinate eines Hotspots aus (x, y, z) oder Suchmuster (siehe ansichten.ANKER)."""
    import fnmatch
    if isinstance(spec, (tuple, list)):
        return Vector(spec)
    if 'bezirk' in spec:
        mx, my = K.BEZIRKE[spec['bezirk']]['mitte']
        return Vector((mx, my, W.H(mx, my) + spec.get('dz', 20)))
    treffer = [o for o in bpy.data.objects if fnmatch.fnmatchcase(o.name, spec['objekte']) and not o.hide_render]
    if not treffer:
        return None
    lo, hi = Vector((1e9, 1e9, 1e9)), Vector((-1e9, -1e9, -1e9))
    for o in treffer:
        pkte = [o.matrix_world @ Vector(c) for c in o.bound_box] if o.type == 'MESH' else [o.matrix_world.translation]
        if o.type == 'EMPTY' and o.instance_type == 'COLLECTION' and o.instance_collection:
            pkte = []
            for t in o.instance_collection.all_objects:
                if t.type == 'MESH':
                    pkte += [o.matrix_world @ (t.matrix_world @ Vector(c)) for c in t.bound_box]
            pkte = pkte or [o.matrix_world.translation]
        for p in pkte:
            lo = Vector((min(lo.x, p.x), min(lo.y, p.y), min(lo.z, p.z)))
            hi = Vector((max(hi.x, p.x), max(hi.y, p.y), max(hi.z, p.z)))
    return Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z + spec.get('dz', 0.8)))


def anker():
    """Hotspot-Lagen: A.ANKER[ansicht] → Anteil der Bildbreite/-höhe (0 = links/oben) für welt/daten/anker.json."""
    SC.render.resolution_x, SC.render.resolution_y = 2560, 1440
    cam = kamera()
    loesche_animation(cam)
    loesche_animation(cam.data)
    setze_bewegung((1, 1), lambda f: 0.0)
    SC.frame_set(1)
    out = {'erzeugt_mit': 'welt/blender/rendern.py', 'ansichten': {}}
    for ansicht, liste in getattr(A, 'ANKER', {}).items():
        setze_daecher(offen_in(ansicht))
        setze_pose(cam, A.ANSICHTEN[ansicht])
        bpy.context.view_layer.update()
        punkte = {}
        for kenn, spec in liste:
            co = anker_ort(spec)
            if co is None:
                print(f'  Hotspot {ansicht}/{kenn}: kein passendes Objekt – ausgelassen')
                continue
            v = world_to_camera_view(SC, cam, co)
            punkte[kenn] = {'x': round(v.x, 4), 'y': round(1 - v.y, 4), 'sichtbar': bool(0.02 <= v.x <= 0.98 and 0.04 <= v.y <= 0.96 and v.z > 0)}
        out['ansichten'][ansicht] = punkte
    pfad = os.path.join(WELT, 'daten', 'anker.json')
    with open(pfad, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('Hotspots:', pfad)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    vorschau = '--vorschau' in argv
    argv = [a for a in argv if not a.startswith('--')]
    if not argv:
        print(__doc__ if __doc__ else 'Auftrag fehlt: standbild|schleife|fahrt|anker|alles')
        return
    auftrag, name = argv[0], (argv[1] if len(argv) > 1 else None)
    extra = argv[2] if len(argv) > 2 else None
    if auftrag == 'standbild':
        standbild(name, vorschau)
    elif auftrag == 'schleife':
        schleife(name, vorschau, int(extra) if extra else None)
    elif auftrag == 'fahrt':
        fahrt(name, vorschau, extra)
    elif auftrag == 'anker':
        anker()
    elif auftrag == 'alles':
        anker()
        # Bezirke enden auf einem 4K-Standbild (schärfer als jedes Video); lebendig ist die Übersicht
        for ansicht in A.ANSICHTEN:
            standbild(ansicht, vorschau)
        schleife('uebersicht', vorschau)
        for ansicht in A.ANSICHTEN:
            if ansicht != 'uebersicht':
                fahrt(ansicht, vorschau)
    else:
        print('Unbekannter Auftrag:', auftrag)


main()
