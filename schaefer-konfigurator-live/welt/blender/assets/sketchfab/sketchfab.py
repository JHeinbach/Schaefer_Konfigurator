"""
SCHÄFER Produktwelt – Baustein „sketchfab“: heruntergeladene Sketchfab-Modelle als Bausteine

Inhalt
  1. MODELLE: Datei → Sammlung, Maßstab, Drehung (Front nach −Y), Rolle in der Welt
  2. Einlesen (TAUSCH: grelle Modellmaterialien → Poly-Haven-Fotomaterial): GLB importieren, alle Teile zu einem Objekt je Modell zusammenfassen, auf echte Meter
     bringen, Bodenmitte auf den Ursprung legen (Boden Z = 0)
  3. Prüfen, Vorschau (Cycles, nur _hilfe), Speichern
Die GLB-Dateien liegen in quellen/ (nicht eingecheckt, zu groß). Herkunft und Lizenz: QUELLEN.md
– bei CC BY 4.0 muss die Seite die Urheber nennen.

Aufruf:  Blender -b --factory-startup --python welt/blender/assets/sketchfab/sketchfab.py
"""
import json
import math
import os
import struct

import sys

import bpy
from mathutils import Matrix, Vector

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HIER), 'polyhaven'))
import pbr  # noqa: E402  Fotomaterialien (Poly Haven, CC0)
QUELLEN = os.environ.get('SF_QUELLEN') or os.path.join(HIER, 'quellen')
ZIEL = os.environ.get('SF_ZIEL') or os.path.join(HIER, 'sketchfab.blend')
VORSCHAU = os.environ.get('SF_VORSCHAU') or os.path.join(HIER, 'vorschau')

# Sammlung → (Datei, Maßstab, Drehung in Grad um Z, Beschreibung)
MODELLE = {
    'sf_buero_quadrat': ('big_square_commercial_building.glb', 1.0, 0, 'Bürohaus 40 × 40 m, 8 Geschosse, Dachgarten'),
    'sf_wohnanlage': ('residential_complex_modern_apartment_building.glb', 1.0, 0, 'Wohnanlage 33 × 67 m, 8 Geschosse'),
    'sf_villa_a': ('modern_luxury_villa_house_building.glb', 1.0, 0, 'Villa mit Garten'),
    'sf_villa_b': ('modern_luxury_villa_house_building_with_pool.glb', 1.0, 0, 'Villa mit langem Pool'),
    'sf_villa_c': ('modern_luxury_villa_house_building_with_pool-2.glb', 4.3, 0, 'Villa am Hang mit Pool (Datei im falschen Maßstab)'),
    'sf_villa_d': ('modern_luxury_villa_house_building_home.glb', 1.0, 0, 'Villa mit Pool und Natursteinwänden'),
    'sf_villa_e': ('modern_luxury_villa_house_building_home-2.glb', 1.0, 0, 'Villa, Kubus mit dunklen Glasbändern'),
    # Ausbau 11/2026 (Gestaltung grau/anthrazit): Datei über die Sketchfab-Kennung gefunden (uid:…), Maßstab nach Prüfung
    'sf_villa_f': ('uid:6757208506d941da8c6ed1758c7b7c8a', 1.0, 0, 'Villa mit Pool, Naturstein und Glas'),
    'sf_villa_g': ('uid:38c9a917bae042edbb54c62a2562c188', 1.0, 0, 'Villa L-Form mit Pool'),
    'sf_villa_h': ('uid:1dff9af9099d4a76ae95bd9d30ef71d2', 1.0, 0, 'Villa mit Terrassen'),
    'sf_villa_i': ('uid:488e91752da84e45809d56492a8464b6', 1.0, 0, 'Villa, gestaffelte Kuben'),
    'sf_villa_j': ('uid:10eaf594aa1a457cab216ec646b58910', 1.0, 0, 'Villa mit Natursteinwand und Pool'),
    'sf_villa_k': ('uid:8b4197c57f214cd9b069165ff2bb4bb3', 1.0, 0, 'Villa aus Sichtbeton mit langem Pool'),
    'sf_haus_beton': ('uid:e1569f887f254c49ba18d83a952cb1dc', 1.0, 0, 'Glas-Beton-Haus mit Pool (Hillside Retreat)'),
    'sf_buero_design': ('uid:3f54b8d7a7064b0da523c49187efcf60', 1.0, 0, 'Designbüro mit weißem Band und Glasfront'),
    'sf_buero_galerie': ('uid:5546323923cf4b539071809d87a3e3b8', 1.0, 0, 'Galerie-/Bürobau, Glas und Holz'),
    'sf_buero_schwarz': ('uid:b9771e5fed0e4b08abd96fd9aae7d379', 1.0, 0, 'Bürohaus, schwarzes Glas'),
    'sf_buero_atlanta': ('uid:d96380fb001345cca9a9be121f3e43d5', 1.0, 0, 'Bürohaus mit Rasterfassade'),
    'sf_buero_turm': ('uid:4480869188b64658aa8c69ed31a730df', 1.0, 0, 'Mittelhoher Büro-/Wohnturm, weiß'),
    'sf_autohaus_a': ('uid:71626d177d04404d84593f8ae5e27ba6', 1.0, 0, 'Autohaus mit Glas-Schauraum'),
    'sf_autohaus_b': ('uid:e39bf6c02eea478182acbc761af7a91f', 1.0, 0, 'Autohaus, langer Schauraum'),
}


def datei_finden(datei):
    """Dateiname oder uid:… (dann die GLB in quellen/, deren Herkunft auf diese Sketchfab-Kennung zeigt)."""
    if not datei.startswith('uid:'):
        return os.path.join(QUELLEN, datei)
    uid = datei[4:]
    for f in sorted(os.listdir(QUELLEN)) if os.path.isdir(QUELLEN) else []:
        if f.lower().endswith('.glb') and uid in glb_herkunft(os.path.join(QUELLEN, f)).get('source', ''):
            return os.path.join(QUELLEN, f)
    return os.path.join(QUELLEN, datei)


# Materialien der Modelle, die gegen Fotomaterialien getauscht werden (Materialname → Erzeuger)
TAUSCH = {
    'landscape': lambda: pbr.material('leafy_grass', 'sf_rasen', farbe='#8fb060', farb_anteil=0.85, ersatz='#6b8c3a'),
}


def glb_herkunft(pfad):
    with open(pfad, 'rb') as f:
        f.read(12)
        laenge, = struct.unpack('<I', f.read(4))
        f.read(4)
        j = json.loads(f.read(laenge))
    return j.get('asset', {}).get('extras', {})


def einlesen(name, datei, skala, dreh):
    pfad = datei_finden(datei)
    if not os.path.exists(pfad):
        print(f'  fehlt: {datei}')
        return None
    vorher = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=pfad)
    neu = [o for o in bpy.data.objects if o not in vorher]
    meshes = [o for o in neu if o.type == 'MESH']
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    # Weltlage einbacken (glTF-Wurzeln drehen Y-oben nach Z-oben), dann zu einem Objekt zusammenfassen
    for o in meshes:
        if o.data.users > 1:
            o.data = o.data.copy()
        o.data.transform(o.matrix_world)
        o.parent = None
        o.matrix_world = Matrix.Identity(4)
    for o in neu:
        if o.type != 'MESH':
            bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name.replace('sf_', 'sf_') + '_modell'
    for coll in list(o.users_collection):
        coll.objects.unlink(o)
    c.objects.link(o)
    me = o.data
    me.transform(Matrix.Rotation(math.radians(dreh), 4, 'Z') @ Matrix.Scale(skala, 4))
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    me.transform(Matrix.Translation((-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, -min(zs))))
    # Glasmaterialien aus glTF (Alpha-Blend) in Cycles sauber: Alpha behalten, Schatten durchlassen
    for m in me.materials:
        if m and m.blend_method == 'BLEND':
            m.use_backface_culling = False
    # Knallgrüne Flächen (Dachgarten, Rasen) gegen echtes Gras tauschen
    for i, m in enumerate(me.materials):
        basis = m.name.split('.')[0] if m else ''
        if basis in TAUSCH:
            me.materials[i] = TAUSCH[basis]()
    h = glb_herkunft(pfad)
    c['quelle'] = h.get('source', '')
    c['urheber'] = h.get('author', '')
    c['lizenz'] = h.get('license', '')
    return c


def pruefen(sammlungen):
    for c in sammlungen:
        o = c.objects[0]
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        d = o.dimensions
        print(f'PRUEF {c.name}: {d.x:.1f} × {d.y:.1f} × {d.z:.1f} m, {tris} Dreiecke, {len(o.data.materials)} Materialien'
              f'{"  ZU VIELE DREIECKE" if tris > 300000 else ""}')


def quellen_md():
    zeilen = ['# Sketchfab-Modelle – Herkunft und Lizenz', '',
              'Die GLB-Dateien liegen in `quellen/` und sind nicht eingecheckt (zu groß). Auf einem neuen Gerät',
              'von den unten genannten Adressen laden (Download „glTF/GLB“) und unter dem Dateinamen ablegen.',
              'Bei **CC BY 4.0** muss die Welt-Seite die Urheber nennen (Abschnitt „3D-Modelle“ im Fuß).', '',
              '| Sammlung | Datei | Titel | Urheber | Lizenz | Quelle |', '|---|---|---|---|---|---|']
    for name, (datei, *_rest) in MODELLE.items():
        pfad = datei_finden(datei)
        h = glb_herkunft(pfad) if os.path.exists(pfad) else {}
        zeilen.append(f'| `{name}` | `{os.path.basename(pfad)}` | {h.get("title", "")} | {h.get("author", "")} | {h.get("license", "")} | {h.get("source", "")} |')
    return '\n'.join(zeilen) + '\n'


def vorschau(sammlungen):
    os.makedirs(VORSCHAU, exist_ok=True)
    sc = bpy.context.scene
    hilfe = bpy.data.collections.new('_hilfe')
    sc.collection.children.link(hilfe)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 32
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
    sc.render.resolution_x, sc.render.resolution_y = 900, 560
    sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('vorschau')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.65, 0.8, 1)
    sonne = bpy.data.objects.new('sonne', bpy.data.lights.new('sonne', 'SUN'))
    sonne.data.energy = 3.4
    sonne.rotation_euler = (math.radians(55), 0, math.radians(45))
    hilfe.objects.link(sonne)
    cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera'))
    cam.data.lens = 40
    hilfe.objects.link(cam)
    sc.camera = cam
    for c in sammlungen:
        for a in sammlungen:
            a.hide_render = a is not c
        o = c.objects[0]
        d = o.dimensions
        r = d.length / 2
        mitte = Vector((0, 0, d.z / 2))
        fov = 2 * math.atan(18.0 * 560 / 900 / 40)
        v = Vector((0.5, -1.0, 0.6)).normalized() * r / math.sin(fov / 2)
        cam.location = mitte + v
        cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(VORSCHAU, c.name + '.png')
        bpy.ops.render.render(write_still=True)
    for a in sammlungen:
        a.hide_render = False


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sammlungen = [c for c in (einlesen(n, *werte[:3]) for n, werte in MODELLE.items()) if c]
    pruefen(sammlungen)
    with open(os.path.join(os.path.dirname(ZIEL), 'QUELLEN.md'), 'w', encoding='utf-8') as f:
        f.write(quellen_md())
    if os.environ.get('SF_OHNE_VORSCHAU') != '1':
        vorschau(sammlungen)
    try:
        bpy.ops.file.pack_all()
    except RuntimeError as e:
        print('Packen:', e)
    bpy.ops.wm.save_as_mainfile(filepath=ZIEL, compress=True)
    print('Gespeichert', ZIEL)


main()
