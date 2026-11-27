# =====================================================================
# SCHÄFER Produktwelt – Cycles-Vorschaurenderer (1600 × 1000, Metal GPU)
# ---------------------------------------------------------------------
# Inhalt
#   1. Cycles-Konfiguration (Metal GPU, AgX, Nishita-Tageslichthimmel in _hilfe)
#   2. Hilfsfunktionen für Kamera-Ausrichtung, Bodenfläche und Sammlungs-Instanzen
#   3. 16 Vorschaubilder (Baum-Galerie, Wald-Luftbild, alle Gebäude, Aufschnitte, Fahrzeuge, Menschen, Windrad, Brücke)
# =====================================================================
import os
import math
import random
import bpy
import bmesh
from mathutils import Vector, Euler
from _werkzeug import stelle_sammlung_bereit, neues_mesh_objekt, box_minmax_bm, hex_farbe


def _konfiguriere_cycles(samples=48, breite=1600, hoehe=1000):
    """Konfiguriert Cycles mit Apple Metal GPU, OIDN-Denoising und AgX-Farbmanagement."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.025
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 14   # wichtig für dichte Alpha-Laubkarten!
    scene.cycles.volume_bounces = 0

    # Apple Silicon Metal aktivieren, falls verfügbar
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        hat_gpu = False
        for d in prefs.devices:
            if d.type == 'METAL':
                d.use = True
                hat_gpu = True
            else:
                d.use = False
        scene.cycles.device = 'GPU' if hat_gpu else 'CPU'
    except Exception:
        scene.cycles.device = 'CPU'

    scene.render.resolution_x = breite
    scene.render.resolution_y = hoehe
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'

    # Natürliche Architektur-Tonemapping-Kurve (AgX)
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Punchy'
    except Exception:
        scene.view_settings.look = 'None'
    scene.view_settings.exposure = -0.35


def _setze_nishita_himmel(sun_elev_deg=34.0, sun_rot_deg=-38.0):
    """Richtet den Nishita-Tageslichthimmel (SPEC.md) für Vorschaubilder ein."""
    scene = bpy.context.scene
    if scene.world is None:
        scene.world = bpy.data.worlds.new('Vorschau_Welt')
    w = scene.world
    w.use_nodes = True
    nodes = w.node_tree.nodes
    links = w.node_tree.links
    nodes.clear()

    out = nodes.new('ShaderNodeOutputWorld')
    bg = nodes.new('ShaderNodeBackground')
    bg.inputs['Strength'].default_value = 0.32
    sky = nodes.new('ShaderNodeTexSky')
    sky.sky_type = 'NISHITA'
    sky.sun_disc = True
    sky.sun_elevation = math.radians(sun_elev_deg)
    sky.sun_rotation = math.radians(sun_rot_deg)
    sky.altitude = 320.0   # Siegerland-Höhenlage
    sky.air_density = 1.0
    sky.dust_density = 1.15
    sky.ozone_density = 1.2
    links.new(sky.outputs['Color'], bg.inputs['Color'])
    links.new(bg.outputs['Background'], out.inputs['Surface'])


def _vorschau_material(name, hex_code, roughness=0.85, transmission=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = hex_farbe(hex_code)
    bsdf.inputs['Roughness'].default_value = roughness
    if transmission > 0.0:
        bsdf.inputs['Transmission Weight'].default_value = transmission
        bsdf.inputs['IOR'].default_value = 1.333
    return mat


def _alle_asset_sammlungen_ausblenden(hilfe_name='_hilfe'):
    """Schaltet alle Asset-Sammlungen per LayerCollection.exclude aus (Instanzen rendern trotzdem!)."""
    root = bpy.context.view_layer.layer_collection
    for lc in root.children:
        lc.exclude = (lc.name != hilfe_name)


def _sammlung_einblenden(name):
    root = bpy.context.view_layer.layer_collection
    for lc in root.children:
        if lc.name == name:
            lc.exclude = False


def _setze_abnehmbar_sichtbar(sammlung_name, sichtbar=True):
    """Blendet alle abnehmbaren Dächer (Präfix dach_ + abnehmbar=True) inkl. Kinder ein/aus."""
    col = bpy.data.collections.get(sammlung_name)
    if col is None:
        return
    daecher = [o for o in list(col.objects) if o.name.startswith('dach') and o.get('abnehmbar')]
    for obj in daecher:
        obj.hide_render = not sichtbar
        for k in list(obj.children_recursive):
            k.hide_render = not sichtbar


def _leere_hilfe(hilfe_col):
    """Entfernt temporäre Vorschau-Objekte aus _hilfe."""
    for obj in list(hilfe_col.objects):
        data = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        if data is not None and data.users == 0:
            if isinstance(data, bpy.types.Mesh):
                bpy.data.meshes.remove(data)
            elif isinstance(data, bpy.types.Camera):
                bpy.data.cameras.remove(data)


def _erstelle_kamera(hilfe_col, pos, ziel, brennweite=45.0):
    cam_data = bpy.data.cameras.new('vorschau_cam')
    cam_data.lens = brennweite
    cam_data.clip_start = 0.1
    cam_data.clip_end = 2500.0
    cam_obj = bpy.data.objects.new('vorschau_cam', cam_data)
    cam_obj.location = Vector(pos)
    richtung = Vector(ziel) - Vector(pos)
    cam_obj.rotation_euler = richtung.to_track_quat('-Z', 'Y').to_euler()
    hilfe_col.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj
    return cam_obj


def _erstelle_boden(hilfe_col, mat, groesse=600.0, z=-0.015):
    bm = bmesh.new()
    box_minmax_bm(bm, -groesse * 0.5, groesse * 0.5, -groesse * 0.5, groesse * 0.5, z - 0.10, z, mat_idx=0)
    return neues_mesh_objekt('_hilfe_boden', bm, hilfe_col, materialien=[mat])


def _platziere_instanz(hilfe_col, col_name, loc, rot_z=0.0, scale=1.0):
    src = bpy.data.collections.get(col_name)
    if src is None:
        return None
    obj = bpy.data.objects.new(f'_inst_{col_name}', None)
    obj.instance_type = 'COLLECTION'
    obj.instance_collection = src
    obj.location = Vector(loc)
    obj.rotation_euler = Euler((0.0, 0.0, rot_z), 'XYZ')
    obj.scale = Vector((scale, scale, scale))
    hilfe_col.objects.link(obj)
    return obj


def _rendere_bild(ausgabe_pfad):
    bpy.context.view_layer.update()
    bpy.context.scene.render.filepath = ausgabe_pfad
    bpy.ops.render.render(write_still=True)


def rendere_alle_vorschauen(vorschau_dir, nur_filter=None, samples=48):
    """Rendert alle 16 geforderten Vorschaubilder (1600×1000, Cycles) in vorschau_dir."""
    os.makedirs(vorschau_dir, exist_ok=True)
    _konfiguriere_cycles(samples=samples, breite=1600, hoehe=1000)
    _setze_nishita_himmel(sun_elev_deg=34.0, sun_rot_deg=-38.0)

    hilfe_col = stelle_sammlung_bereit('_hilfe')
    mat_wiese = _vorschau_material('_hilfe_wiese', '#5B7244', roughness=0.92)
    mat_platz = _vorschau_material('_hilfe_platz', '#B9BCB8', roughness=0.82)
    mat_asphalt = _vorschau_material('_hilfe_asphalt', '#4F5358', roughness=0.80)
    mat_wasser = _vorschau_material('_hilfe_wasser', '#325E74', roughness=0.08, transmission=0.25)

    def aktiv(key):
        if not nur_filter:
            return True
        return any(f in key for f in nur_filter)

    # 1. Baum-Galerie (alle 12 Vegetations-Sammlungen nebeneinander)
    if aktiv('01_baeume_galerie'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_wiese, groesse=600.0)
        # Hinten: Fichten 1..3 + Buchen 1..3; Vorn: Straßenbäume 1..2 + Büsche 1..3 + 3x Hecke
        aufstellung = [
            ('baum_fichte_1', (-26.0, 8.0, 0.0), 0.2),
            ('baum_fichte_2', (-16.0, 9.0, 0.0), 1.4),
            ('baum_fichte_3', (-5.0, 10.0, 0.0), 2.5),
            ('baum_buche_1',  (8.0, 8.5, 0.0), 0.5),
            ('baum_buche_2',  (21.0, 9.5, 0.0), 1.9),
            ('baum_buche_3',  (35.0, 10.0, 0.0), 3.1),
            # Zweite Reihe weiter vorn
            ('baum_strasse_1', (-20.0, -7.0, 0.0), 0.4),
            ('baum_strasse_2', (-11.0, -7.0, 0.0), 1.8),
            ('busch_1', (-2.5, -9.5, 0.0), 0.3),
            ('busch_2', (2.0, -9.5, 0.0), 1.2),
            ('busch_3', (7.5, -9.5, 0.0), 2.1),
            ('hecke',   (15.0, -9.5, 0.0), 0.0),
            ('hecke',   (17.0, -9.5, 0.0), 0.0),
            ('hecke',   (19.0, -9.5, 0.0), 0.0),
        ]
        for cname, pos, rz in aufstellung:
            _platziere_instanz(hilfe_col, cname, pos, rot_z=rz)
        _erstelle_kamera(hilfe_col, pos=(4.0, -56.0, 21.0), ziel=(3.0, 3.0, 9.5), brennweite=38.0)
        _rendere_bild(os.path.join(vorschau_dir, '01_baeume_galerie.png'))

    # 2. Wald-Luftbild (Siegerländer Mischwald-Cluster aus ~130 m Entfernung -> Farbvariation & Luftbild-Realismus!)
    if aktiv('02_baeume_luftbild'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_wiese, groesse=900.0)
        rng = random.Random(901)
        fichten = ['baum_fichte_1', 'baum_fichte_2', 'baum_fichte_3']
        buchen = ['baum_buche_1', 'baum_buche_2', 'baum_buche_3']
        # Natürlicher Mischwald mit dichtem Fichtenbestand links und Buchenbestand rechts
        for i in range(42):
            gx = -38.0 + (i % 7) * 12.5 + rng.uniform(-3.6, 3.6)
            gy = -28.0 + (i // 7) * 11.5 + rng.uniform(-3.4, 3.4)
            ist_fichte = (gx < 4.0 and rng.random() < 0.78) or (gx >= 4.0 and rng.random() < 0.28)
            cname = rng.choice(fichten if ist_fichte else buchen)
            _platziere_instanz(hilfe_col, cname, (gx, gy, 0.0),
                               rot_z=rng.uniform(0.0, math.tau),
                               scale=rng.uniform(0.86, 1.14))
        _erstelle_kamera(hilfe_col, pos=(0.0, -118.0, 74.0), ziel=(0.0, 2.0, 10.0), brennweite=42.0)
        _rendere_bild(os.path.join(vorschau_dir, '02_baeume_luftbild.png'))

    # 3. Klinik Luftbild (mit Dach)
    if aktiv('03_klinik_luftbild'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_platz, groesse=600.0)
        _sammlung_einblenden('klinik')
        _setze_abnehmbar_sichtbar('klinik', True)
        _erstelle_kamera(hilfe_col, pos=(42.0, -68.0, 44.0), ziel=(0.0, 0.0, 8.0), brennweite=40.0)
        _rendere_bild(os.path.join(vorschau_dir, '03_klinik_luftbild.png'))

    # 4. Klinik Aufschnitt (ohne Dach auf EG-Flügel, schräg aus ~40 m)
    if aktiv('04_klinik_aufschnitt'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_platz, groesse=600.0)
        _sammlung_einblenden('klinik')
        _setze_abnehmbar_sichtbar('klinik', False)
        # Kamera ca. 36 m entfernt auf den 25×15 m EG-Flügel (Mitte bei ca. X=+17.5, Y=-8.0)
        _erstelle_kamera(hilfe_col, pos=(30.0, -34.0, 24.5), ziel=(17.2, -7.8, 1.4), brennweite=42.0)
        _rendere_bild(os.path.join(vorschau_dir, '04_klinik_aufschnitt.png'))
        _setze_abnehmbar_sichtbar('klinik', True)

    # 5. Büro 1 Luftbild (mit Dach)
    if aktiv('05_buero_1_luftbild'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_platz, groesse=500.0)
        _sammlung_einblenden('buero_1')
        _setze_abnehmbar_sichtbar('buero_1', True)
        _erstelle_kamera(hilfe_col, pos=(28.0, -40.0, 26.0), ziel=(0.0, 0.0, 7.5), brennweite=42.0)
        _rendere_bild(os.path.join(vorschau_dir, '05_buero_1_luftbild.png'))

    # 6. Büro 1 Aufschnitt (ohne Dach, schräg aus ~40 m -> Großraumbüro + Serverraum buero_rack_*)
    if aktiv('06_buero_1_aufschnitt'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_platz, groesse=500.0)
        _sammlung_einblenden('buero_1')
        _setze_abnehmbar_sichtbar('buero_1', False)
        # Schräg aus Süd-Ost (~38 m Distanz zum 4. OG bei Z=13 m) -> freier Blick in Büro + Serverraum!
        _erstelle_kamera(hilfe_col, pos=(17.0, -25.0, 38.5), ziel=(1.5, 0.5, 13.0), brennweite=44.0)
        _rendere_bild(os.path.join(vorschau_dir, '06_buero_1_aufschnitt.png'))
        _setze_abnehmbar_sichtbar('buero_1', True)

    # 7. Büro 2 Luftbild (Klinker, 6 Geschosse)
    if aktiv('07_buero_2_luftbild'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_platz, groesse=500.0)
        _sammlung_einblenden('buero_2')
        _erstelle_kamera(hilfe_col, pos=(30.0, -44.0, 30.0), ziel=(0.0, 0.0, 11.0), brennweite=42.0)
        _rendere_bild(os.path.join(vorschau_dir, '07_buero_2_luftbild.png'))

    # 8. Büro 3 Luftbild (helle Lamellen, 8 Geschosse)
    if aktiv('08_buero_3_luftbild'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_platz, groesse=500.0)
        _sammlung_einblenden('buero_3')
        _erstelle_kamera(hilfe_col, pos=(34.0, -50.0, 34.0), ziel=(0.0, 0.0, 14.5), brennweite=42.0)
        _rendere_bild(os.path.join(vorschau_dir, '08_buero_3_luftbild.png'))

    # 9. Wohnhäuser 1–4 Luftbild-Galerie (Siegerland-Straße)
    if aktiv('09_wohnhaeuser_luftbild'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_wiese, groesse=600.0)
        _platziere_instanz(hilfe_col, 'wohnhaus_1', (-28.0, 0.0, 0.0))
        _platziere_instanz(hilfe_col, 'wohnhaus_2', (-11.0, 0.0, 0.0))
        _platziere_instanz(hilfe_col, 'wohnhaus_3', (9.0, 0.0, 0.0))
        _platziere_instanz(hilfe_col, 'wohnhaus_4', (30.5, 0.0, 0.0))
        _erstelle_kamera(hilfe_col, pos=(14.0, -56.0, 29.0), ziel=(1.5, 0.0, 5.5), brennweite=40.0)
        _rendere_bild(os.path.join(vorschau_dir, '09_wohnhaeuser_luftbild.png'))

    # 10. Schule Luftbild (Klassentrakt + Turnhalle)
    if aktiv('10_schule_luftbild'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_platz, groesse=600.0)
        _sammlung_einblenden('schule')
        _erstelle_kamera(hilfe_col, pos=(30.0, -56.0, 30.0), ziel=(0.0, 0.0, 4.5), brennweite=42.0)
        _rendere_bild(os.path.join(vorschau_dir, '10_schule_luftbild.png'))

    # 11. Logistik Luftbild (40 m Hochregallager + Versandhalle mit 10 Toren + Lkw-Hof)
    if aktiv('11_logistik_luftbild'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_platz, groesse=700.0)
        _sammlung_einblenden('logistik')
        _erstelle_kamera(hilfe_col, pos=(54.0, -96.0, 56.0), ziel=(0.0, 0.0, 15.0), brennweite=38.0)
        _rendere_bild(os.path.join(vorschau_dir, '11_logistik_luftbild.png'))

    # 12. Fahrzeuge-Galerie (pkw_1..4 + gabelstapler)
    if aktiv('12_fahrzeuge_galerie'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_asphalt, groesse=300.0)
        _platziere_instanz(hilfe_col, 'pkw_1', (-6.4, 0.0, 0.0), rot_z=math.radians(24))
        _platziere_instanz(hilfe_col, 'pkw_2', (-3.0, 0.0, 0.0), rot_z=math.radians(24))
        _platziere_instanz(hilfe_col, 'pkw_3', (0.5, 0.0, 0.0), rot_z=math.radians(24))
        _platziere_instanz(hilfe_col, 'pkw_4', (3.9, 0.0, 0.0), rot_z=math.radians(24))
        _platziere_instanz(hilfe_col, 'gabelstapler', (7.1, 0.2, 0.0), rot_z=math.radians(24))
        _erstelle_kamera(hilfe_col, pos=(1.2, -14.5, 4.4), ziel=(0.4, 0.0, 0.9), brennweite=48.0)
        _rendere_bild(os.path.join(vorschau_dir, '12_fahrzeuge_galerie.png'))

    # 13. Menschen-Galerie (mensch_1..6)
    if aktiv('13_menschen_galerie'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_platz, groesse=200.0)
        for i in range(6):
            _platziere_instanz(hilfe_col, f'mensch_{i + 1}', (-2.5 + i * 1.0, 0.0, 0.0),
                               rot_z=math.radians(-18 + (i % 2) * 32))
        _erstelle_kamera(hilfe_col, pos=(0.4, -6.4, 1.65), ziel=(0.0, 0.0, 0.95), brennweite=52.0)
        _rendere_bild(os.path.join(vorschau_dir, '13_menschen_galerie.png'))

    # 14. Straßen-Teile (strasse_teile)
    if aktiv('14_strasse_teile'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_asphalt, groesse=300.0)
        _sammlung_einblenden('strasse_teile')
        _erstelle_kamera(hilfe_col, pos=(4.0, -24.5, 7.2), ziel=(0.5, 0.0, 2.4), brennweite=38.0)
        _rendere_bild(os.path.join(vorschau_dir, '14_strasse_teile.png'))

    # 15. Windrad (120 m Nabenhöhe, Ø 120 m Rotor)
    if aktiv('15_windrad'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_wiese, groesse=1200.0)
        _sammlung_einblenden('windrad')
        _erstelle_kamera(hilfe_col, pos=(95.0, -245.0, 92.0), ziel=(0.0, 0.0, 95.0), brennweite=38.0)
        _rendere_bild(os.path.join(vorschau_dir, '15_windrad.png'))

    # 16. Brücke (40 m Spannweite über temporärer Wasserfläche in _hilfe)
    if aktiv('16_bruecke'):
        _alle_asset_sammlungen_ausblenden()
        _leere_hilfe(hilfe_col)
        _erstelle_boden(hilfe_col, mat_wiese, groesse=500.0, z=-0.05)
        # Dekorative Fluss-Wasserfläche bei Z = 2,4 m in _hilfe (Flussbett Z=0, Fahrbahn Z=4,2 m)
        bm_w = bmesh.new()
        box_minmax_bm(bm_w, -180.0, 180.0, -16.5, 16.5, 0.0, 2.2, mat_idx=0)
        neues_mesh_objekt('_hilfe_fluss', bm_w, hilfe_col, materialien=[mat_wasser])
        _sammlung_einblenden('bruecke')
        _erstelle_kamera(hilfe_col, pos=(36.0, -40.0, 22.0), ziel=(0.0, 0.0, 3.6), brennweite=40.0)
        _rendere_bild(os.path.join(vorschau_dir, '16_bruecke.png'))
