# =====================================================================
# SCHÄFER Produktwelt – Großgebäude (Klinik, Büros 1–3, Logistikzentrum)
# ---------------------------------------------------------------------
# Inhalt
#   1. Gemeinsame Bau-Module (Fenster, Möbel, Spinde, Schließfächer, IT-Racks, 3D-Schrift)
#   2. Klinik (60×30 m, 5 Geschosse, Helipad, Notaufnahme, EG-Flügel 25×15 m mit abnehmbarem Dach)
#   3. Bürogebäude buero_1 (Glas-Raster + Dach abnehmbar, Großraumbüro + Serverraum buero_rack_*)
#   4. Bürogebäude buero_2 (Klinker, 6 Geschosse) und buero_3 (helle Lamellen, 8 Geschosse)
#   5. Logistikzentrum (Hochregallager 60×30×40 m „LOGISTIK“ + Versandhalle 10 Tore + Lkw-Hof)
# =====================================================================
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
from _werkzeug import (
    stelle_sammlung_bereit,
    leeres_objekt,
    neues_mesh_objekt,
    instanz,
    quader_bm,
    box_minmax_bm,
    zylinder_bm,
    zentriere_sammlung_auf_boden,
)

ASSETS_ROOT = Path(__file__).resolve().parents[1]
PRODUKTE_REAL_BLEND = ASSETS_ROOT / 'produkte_real' / 'produkte_real.blend'
RZ_BLEND = ASSETS_ROOT / 'rechenzentrum' / 'rechenzentrum.blend'


def _lade_sammlung_kompakt_master(blend_pfad, quell_sammlung, ziel_name, ziel_col, offsets_x=(0.0,), max_polys=14000):
    """Importiert eine Sammlung, dupliziert sie an offsets_x und verschmilzt sie zu EINEM sauberen Master-Mesh."""
    if not blend_pfad.exists():
        return None
    with bpy.data.libraries.load(str(blend_pfad), link=False) as (src, dst):
        dst.collections = [quell_sammlung] if quell_sammlung in src.collections else []
    if not dst.collections:
        return None
    imp_col = dst.collections[0]
    src_meshes = [o for o in imp_col.all_objects if o.type == 'MESH']
    parts = []
    for ox in offsets_x:
        for src in src_meshes:
            me = src.data.copy()
            for s_idx, slot in enumerate(src.material_slots):
                if slot.link == 'OBJECT' and s_idx < len(me.materials):
                    me.materials[s_idx] = slot.material
            dup = bpy.data.objects.new(f'_tmp_{ziel_name}', me)
            dup.location = (src.location.x + ox, src.location.y, src.location.z)
            dup.rotation_euler = src.rotation_euler.copy()
            dup.scale = src.scale.copy()
            ziel_col.objects.link(dup)
            bpy.ops.object.select_all(action='DESELECT')
            dup.select_set(True)
            bpy.context.view_layer.objects.active = dup
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            parts.append(dup)
    for o in list(imp_col.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(imp_col)
    if not parts:
        return None
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    master = bpy.context.active_object
    master.name = ziel_name
    master.select_set(False)
    if len(master.data.polygons) > max_polys:
        dec = master.modifiers.new('Dec', 'DECIMATE')
        dec.ratio = max_polys / len(master.data.polygons)
        bpy.context.view_layer.objects.active = master
        bpy.ops.object.modifier_apply(modifier='Dec')
    return master


# ---------- 1. Gemeinsame wiederverwendbare Möbel-/Technik-Module ----------
def _erstelle_spind_block_master(name, col, mats, abteile=3, abteil_b=0.40, tiefe=0.50, hoehe=1.80):
    """Garderobenschrank-Block (lichtgrau Korpus, weiße Türen, exakt 1,80 m hoch, Ursprung Bodenmitte)."""
    bm = bmesh.new()
    gesamt_b = abteile * abteil_b
    # Sockel (0..0.10 m) zurückgesetzt
    box_minmax_bm(bm, -gesamt_b * 0.5 + 0.01, gesamt_b * 0.5 - 0.01,
                  -tiefe * 0.5 + 0.03, tiefe * 0.5 - 0.01, 0.0, 0.10, mat_idx=2)
    # Korpus lichtgrau RAL 7035 (0.10..1.80 m)
    box_minmax_bm(bm, -gesamt_b * 0.5, gesamt_b * 0.5,
                  -tiefe * 0.5 + 0.025, tiefe * 0.5, 0.10, hoehe, mat_idx=0)
    # Einzelne weiße Türen an der Front (-Y) mit Spaltfuge, Lüftungsschlitzen & Griff
    for i in range(abteile):
        x0 = -gesamt_b * 0.5 + i * abteil_b + 0.012
        x1 = x0 + abteil_b - 0.024
        # Türblatt weiß
        box_minmax_bm(bm, x0, x1, -tiefe * 0.5, -tiefe * 0.5 + 0.024, 0.115, hoehe - 0.015, mat_idx=1)
        # Griff / Drehriegel rechts
        gx = x1 - 0.045
        box_minmax_bm(bm, gx - 0.012, gx + 0.012, -tiefe * 0.5 - 0.018, -tiefe * 0.5, 0.96, 1.06, mat_idx=2)
        # Feine Lüftungsrillen oben & unten (dunkle Akzentstreifen)
        for lz in (hoehe - 0.14, hoehe - 0.18, 0.24, 0.20):
            box_minmax_bm(bm, x0 + 0.055, x1 - 0.055, -tiefe * 0.5 - 0.004, -tiefe * 0.5 + 0.002,
                          lz, lz + 0.014, mat_idx=2)
        # Dezentes blaues Etikettenfeld oben
        box_minmax_bm(bm, x0 + 0.11, x1 - 0.11, -tiefe * 0.5 - 0.004, -tiefe * 0.5 + 0.002,
                      hoehe - 0.27, hoehe - 0.23, mat_idx=3)
    return neues_mesh_objekt(
        name, bm, col,
        materialien=[mats['spind_korpus'], mats['spind_tuer'], mats['alu_dunkel'], mats['schaefer_blau']],
        bevel=0.006, bevel_seg=1,
    )


def _erstelle_schliessfach_master(name, col, mats, spalten=3, reihen=5, gesamt_b=1.20, tiefe=0.50, hoehe=1.80):
    """Besucher-Schließfachanlage (Raster kleiner Fächer, lichtgrau + weiß + blaue Akzenttüren)."""
    bm = bmesh.new()
    box_minmax_bm(bm, -gesamt_b * 0.5 + 0.01, gesamt_b * 0.5 - 0.01,
                  -tiefe * 0.5 + 0.03, tiefe * 0.5 - 0.01, 0.0, 0.10, mat_idx=2)
    box_minmax_bm(bm, -gesamt_b * 0.5, gesamt_b * 0.5,
                  -tiefe * 0.5 + 0.025, tiefe * 0.5, 0.10, hoehe, mat_idx=0)
    cw = gesamt_b / spalten
    ch = (hoehe - 0.12) / reihen
    for ix in range(spalten):
        for iz in range(reihen):
            x0 = -gesamt_b * 0.5 + ix * cw + 0.012
            x1 = x0 + cw - 0.024
            z0 = 0.11 + iz * ch + 0.010
            z1 = z0 + ch - 0.020
            # Akzentfarbe in mittlerer Reihe für gute Lesbarkeit aus 40 m
            m_tuer = 3 if (iz == reihen - 1 and ix == 1) else 1
            box_minmax_bm(bm, x0, x1, -tiefe * 0.5, -tiefe * 0.5 + 0.024, z0, z1, mat_idx=m_tuer)
            box_minmax_bm(bm, x1 - 0.045, x1 - 0.020, -tiefe * 0.5 - 0.014, -tiefe * 0.5,
                          (z0 + z1) * 0.5 - 0.018, (z0 + z1) * 0.5 + 0.018, mat_idx=2)
    return neues_mesh_objekt(
        name, bm, col,
        materialien=[mats['spind_korpus'], mats['spind_tuer'], mats['alu_dunkel'], mats['schaefer_blau']],
        bevel=0.005, bevel_seg=1,
    )


def _erstelle_sitzbank_master(name, col, mats, laenge=2.0, tiefe=0.40, hoehe=0.45):
    """Umkleide-Sitzbank mit Holzlatten und anthrazitfarbenem Stahlgestell."""
    bm = bmesh.new()
    # 3 Sitzlatten aus hellem Holz
    for iy in (-0.125, 0.0, 0.125):
        box_minmax_bm(bm, -laenge * 0.5, laenge * 0.5, iy - 0.048, iy + 0.048,
                      hoehe - 0.036, hoehe, mat_idx=0)
    # 2 Stahl-Fußgestelle + Längsstrebe
    for fx in (-laenge * 0.40, laenge * 0.40):
        for fy in (-tiefe * 0.40, tiefe * 0.40):
            box_minmax_bm(bm, fx - 0.022, fx + 0.022, fy - 0.022, fy + 0.022, 0.0, hoehe - 0.036, mat_idx=1)
        box_minmax_bm(bm, fx - 0.022, fx + 0.022, -tiefe * 0.42, tiefe * 0.42, hoehe - 0.072, hoehe - 0.036, mat_idx=1)
        box_minmax_bm(bm, fx - 0.022, fx + 0.022, -tiefe * 0.40, tiefe * 0.40, 0.08, 0.115, mat_idx=1)
    box_minmax_bm(bm, -laenge * 0.40, laenge * 0.40, -0.02, 0.02, 0.08, 0.115, mat_idx=1)
    return neues_mesh_objekt(
        name, bm, col,
        materialien=[mats['holz_hell'], mats['alu_dunkel']],
        bevel=0.005, bevel_seg=1,
    )


def _erstelle_schreibtisch_master(name, col, mats):
    """Moderner weißer Büroschreibtisch (1,60 × 0,80 × 0,74 m) mit 2 Monitoren & blauem Sichtschutz."""
    bm = bmesh.new()
    # Weiße Tischplatte
    box_minmax_bm(bm, -0.80, 0.80, -0.40, 0.40, 0.71, 0.745, mat_idx=0)
    # Seitliche Metall-Wangengestelle (C-Fuß)
    for sx in (-0.74, 0.74):
        box_minmax_bm(bm, sx - 0.022, sx + 0.022, -0.34, 0.34, 0.0, 0.035, mat_idx=1)
        box_minmax_bm(bm, sx - 0.022, sx + 0.022, -0.03, 0.03, 0.035, 0.71, mat_idx=1)
        box_minmax_bm(bm, sx - 0.022, sx + 0.022, -0.34, 0.34, 0.675, 0.71, mat_idx=1)
    # Akustik-Sichtblende in SCHÄFER-Blau an der Hinterkante (+Y)
    box_minmax_bm(bm, -0.78, 0.78, 0.36, 0.40, 0.745, 1.12, mat_idx=2)
    # Zwei schlanke Monitore
    for mx in (-0.28, 0.28):
        box_minmax_bm(bm, mx - 0.06, mx + 0.06, 0.14, 0.26, 0.745, 0.76, mat_idx=3)
        box_minmax_bm(bm, mx - 0.02, mx + 0.02, 0.20, 0.23, 0.76, 0.94, mat_idx=3)
        box_minmax_bm(bm, mx - 0.24, mx + 0.24, 0.18, 0.205, 0.86, 1.15, mat_idx=3)
        box_minmax_bm(bm, mx - 0.225, mx + 0.225, 0.176, 0.181, 0.875, 1.135, mat_idx=4)
    # Tastatur
    box_minmax_bm(bm, -0.20, 0.18, -0.14, -0.02, 0.745, 0.762, mat_idx=3)
    return neues_mesh_objekt(
        name, bm, col,
        materialien=[mats['buero_tisch'], mats['alu_silber'], mats['schaefer_blau'],
                     mats['alu_dunkel'], mats['monitor_screen']],
        bevel=0.005, bevel_seg=1,
    )


def _erstelle_buerostuhl_master(name, col, mats):
    """Ergonomischer Drehstuhl (dunkel, 5-Stern-Fuß, Sitz, Lehne, Armlehnen)."""
    bm = bmesh.new()
    # Fußkreuz (5 Ausleger + Mittelsäule)
    zylinder_bm(bm, 0.0, 0.0, 0.25, 0.032, 0.028, 0.36, seg=10, mat_idx=1)
    for k in range(5):
        ang = k * math.tau / 5.0
        cx = math.cos(ang) * 0.16
        cy = math.sin(ang) * 0.16
        quader_bm(bm, cx, cy, 0.065, 0.32, 0.036, 0.030, mat_idx=1, rot_z=ang)
        zylinder_bm(bm, math.cos(ang) * 0.30, math.sin(ang) * 0.30, 0.025, 0.025, 0.025, 0.05, seg=8, mat_idx=0)
    # Sitzpolster
    box_minmax_bm(bm, -0.24, 0.24, -0.23, 0.22, 0.43, 0.49, mat_idx=0)
    # Rückenlehne (an +Y oder -Y? Tisch ist bei +Y, Nutzer blickt +Y -> Lehne an -Y)
    box_minmax_bm(bm, -0.22, 0.22, -0.25, -0.19, 0.54, 1.00, mat_idx=0)
    box_minmax_bm(bm, -0.04, 0.04, -0.23, -0.17, 0.45, 0.58, mat_idx=1)
    # Armlehnen
    for sx in (-0.26, 0.26):
        box_minmax_bm(bm, sx - 0.02, sx + 0.02, -0.10, 0.14, 0.63, 0.66, mat_idx=0)
        box_minmax_bm(bm, sx - 0.018, sx + 0.018, -0.02, 0.03, 0.46, 0.63, mat_idx=1)
    return neues_mesh_objekt(
        name, bm, col,
        materialien=[mats['buero_stuhl'], mats['alu_silber']],
        bevel=0.008, bevel_seg=1,
    )


def _erstelle_aktenschrank_master(name, col, mats, breite=1.20, tiefe=0.45, hoehe=1.45):
    """Moderner Büro-Aktenschrank (weiß/lichtgrau, Schiebetüren, Holz-Deckplatte)."""
    bm = bmesh.new()
    box_minmax_bm(bm, -breite * 0.5, breite * 0.5, -tiefe * 0.5 + 0.02, tiefe * 0.5, 0.04, hoehe - 0.025, mat_idx=0)
    # Sockel
    box_minmax_bm(bm, -breite * 0.5 + 0.02, breite * 0.5 - 0.02, -tiefe * 0.5 + 0.04, tiefe * 0.5 - 0.02, 0.0, 0.04, mat_idx=2)
    # Deckplatte
    box_minmax_bm(bm, -breite * 0.5, breite * 0.5, -tiefe * 0.5, tiefe * 0.5, hoehe - 0.025, hoehe, mat_idx=3)
    # 2 weiße Türblätter vorn (-Y)
    for sx in (-breite * 0.25, breite * 0.25):
        box_minmax_bm(bm, sx - breite * 0.24, sx + breite * 0.24, -tiefe * 0.5, -tiefe * 0.5 + 0.022,
                      0.055, hoehe - 0.035, mat_idx=1)
    for gx in (-0.04, 0.04):
        box_minmax_bm(bm, gx - 0.008, gx + 0.008, -tiefe * 0.5 - 0.016, -tiefe * 0.5,
                      hoehe * 0.52, hoehe * 0.68, mat_idx=2)
    return neues_mesh_objekt(
        name, bm, col,
        materialien=[mats['spind_korpus'], mats['spind_tuer'], mats['alu_dunkel'], mats['holz_hell']],
        bevel=0.005, bevel_seg=1,
    )


def _erstelle_netzwerkrack(name, col, mats, loc=(0, 0, 0), rot_z=0.0):
    """Schwarzes 42HE-Netzwerkrack (0,8 × 1,0 × 2,0 m) mit SCHÄFER-Blau-Akzent & Status-LEDs."""
    bm = bmesh.new()
    b, t, h = 0.80, 1.00, 2.00
    # Sockel & Rahmen RAL 9005
    box_minmax_bm(bm, -b * 0.5, b * 0.5, -t * 0.5 + 0.03, t * 0.5, 0.0, 0.08, mat_idx=0)
    box_minmax_bm(bm, -b * 0.5, b * 0.5, -t * 0.5 + 0.03, t * 0.5, 0.08, h, mat_idx=0)
    # Perforierte Fronttür (-Y)
    box_minmax_bm(bm, -b * 0.5 + 0.035, b * 0.5 - 0.035, -t * 0.5, -t * 0.5 + 0.032, 0.09, h - 0.04, mat_idx=1)
    # SCHÄFER-Blau vertikale Akzentlinien links/rechts an der Front
    for sx in (-b * 0.5 + 0.018, b * 0.5 - 0.018):
        box_minmax_bm(bm, sx - 0.010, sx + 0.010, -t * 0.5 - 0.004, -t * 0.5 + 0.012, 0.12, h - 0.06, mat_idx=2)
    # Schwenkhebelgriff
    box_minmax_bm(bm, b * 0.5 - 0.085, b * 0.5 - 0.055, -t * 0.5 - 0.022, -t * 0.5, 0.96, 1.12, mat_idx=3)
    # Interne Switch-/Server-LEDs (dezentes grünes & blaues Leuchten durch Front)
    for k, lz in enumerate((0.55, 0.82, 1.15, 1.42, 1.68)):
        box_minmax_bm(bm, -0.28, -0.18, -t * 0.5 - 0.006, -t * 0.5 + 0.002, lz, lz + 0.014,
                      mat_idx=4 if k % 2 == 0 else 5)
    return neues_mesh_objekt(
        name, bm, col,
        materialien=[mats['rack_schwarz'], mats['rack_tuer'], mats['schaefer_blau'],
                     mats['alu_silber'], mats['emissiv_gruen'], mats['emissiv_blau']],
        loc=loc, rot=(0.0, 0.0, rot_z), bevel=0.006, bevel_seg=1,
    )


def _erstelle_topfpflanze_master(name, col, mats):
    """Architektur-Zimmerpflanze im weißen Kübel für Büros/Klinik-Foyer."""
    bm = bmesh.new()
    zylinder_bm(bm, 0.0, 0.0, 0.24, 0.18, 0.22, 0.48, seg=12, mat_idx=0)
    zylinder_bm(bm, 0.0, 0.0, 0.58, 0.025, 0.018, 0.34, seg=6, mat_idx=1)
    for ox, oy, oz, rad in ((0.0, 0.0, 0.95, 0.28), (0.14, 0.08, 0.82, 0.22),
                            (-0.13, 0.10, 0.84, 0.22), (0.04, -0.14, 0.80, 0.21)):
        res = bmesh.ops.create_icosphere(
            bm, subdivisions=2, radius=rad,
            matrix=Matrix.Translation((ox, oy, oz)) @ Matrix.Diagonal((1.0, 1.0, 1.15, 1.0)),
        )
        vs = set(res['verts'])
        for f in bm.faces:
            if all(v in vs for v in f.verts):
                f.material_index = 2
                f.smooth = True
    return neues_mesh_objekt(
        name, bm, col,
        materialien=[mats['putz_weiss'], mats['fachwerk_holz'], mats['hecke_kern']],
        smooth=False,
    )


def _erstelle_text_3d(name, text, col, material, groesse=3.2, tiefe=0.14, loc=(0, 0, 0), rot=(math.pi / 2, 0, 0)):
    """Erzeugt saubere 3D-Blockbuchstaben (ohne Fremdlogos) als echtes Mesh."""
    curve = bpy.data.curves.new(name=f'{name}_font', type='FONT')
    curve.body = text
    curve.size = groesse
    curve.extrude = tiefe
    curve.bevel_depth = 0.025
    curve.bevel_resolution = 1
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    curve.space_character = 1.12
    font_obj = bpy.data.objects.new(f'{name}_tmp', curve)
    col.objects.link(font_obj)
    font_obj.location = Vector(loc)
    font_obj.rotation_euler = Euler(rot, 'XYZ')
    bpy.context.view_layer.update()

    # In sauberes Mesh überführen (kein Font-Objekt in der .blend nötig, direkt prüfbar)
    deps = bpy.context.evaluated_depsgraph_get()
    eval_obj = font_obj.evaluated_get(deps)
    mesh = bpy.data.meshes.new_from_object(eval_obj)
    mesh.name = name
    mesh.materials.clear()
    mesh.materials.append(material)
    mesh_obj = bpy.data.objects.new(name, mesh)
    mesh_obj.location = Vector(loc)
    mesh_obj.rotation_euler = Euler(rot, 'XYZ')
    col.objects.link(mesh_obj)

    col.objects.unlink(font_obj)
    bpy.data.objects.remove(font_obj)
    bpy.data.curves.remove(curve)
    return mesh_obj


# ---------- 2. Klinik ----------
def baue_klinik(mats):
    """Krankenhaus ~60×30 m, 5 Geschosse, Helipad, Notaufnahme-Vordach + EG-Flügel 25×15 m mit abnehmbarem Dach."""
    col = stelle_sammlung_bereit('klinik')

    # Gesamtlayout (Z=0, Front -Y):
    #   Hauptbau (5 Geschosse): X = -30..+30 (60 m), Y = -0.5..+15.5 (16 m), H = 19.6 m
    #   EG-Flügel (abnehmbares Dach): X = +5.0..+30.0 (25 m), Y = -15.5..-0.5 (15 m), H = 3.9 m
    #   Notaufnahme-Vordach: X = -25.0..-5.0 (20 m), Y = -11.5..-0.5 (11 m), H = 4.4 m
    #   Gesamt-Grundriss: 60 × 31 m!

    # --- A. Hauptgebäude (5 Geschosse, weiß + Glasbänder + vertikale Lisenen) ---
    bm_haupt = bmesh.new()
    # Sockelplatte
    box_minmax_bm(bm_haupt, -30.2, 30.2, -0.7, 15.7, 0.0, 0.35, mat_idx=3)
    # 5 Geschosse à 3,85 m (0,35..19,60 m)
    etagen_h = 3.85
    for g in range(5):
        z0 = 0.35 + g * etagen_h
        z_br = z0 + 1.18          # Brüstungsband weiß
        z_fe = z0 + etagen_h - 0.35  # Fensterband-Oberkante
        # Brüstung rundum (weißer Putz)
        box_minmax_bm(bm_haupt, -30.0, 30.0, -0.5, 15.5, z0, z_br, mat_idx=0)
        # Sturzbalken oben
        box_minmax_bm(bm_haupt, -30.0, 30.0, -0.5, 15.5, z_fe, z0 + etagen_h, mat_idx=0)
        # Zurückgesetzter verglaster Kern dazwischen
        box_minmax_bm(bm_haupt, -29.65, 29.65, -0.18, 15.18, z_br, z_fe, mat_idx=1)
        # Vertikale weiße Fassadenpfeiler (alle 6 m)
        for px in range(-30, 31, 6):
            box_minmax_bm(bm_haupt, px - 0.42, px + 0.42, -0.52, -0.05, z_br, z_fe, mat_idx=0)
            box_minmax_bm(bm_haupt, px - 0.42, px + 0.42, 15.05, 15.52, z_br, z_fe, mat_idx=0)
        for py in (-0.5, 4.8, 10.2, 15.5):
            box_minmax_bm(bm_haupt, -30.02, -29.55, py - 0.40, py + 0.40, z_br, z_fe, mat_idx=0)
            box_minmax_bm(bm_haupt, 29.55, 30.02, py - 0.40, py + 0.40, z_br, z_fe, mat_idx=0)
        # Feine dunkle Fenstersprossen auf Süd-/Nordseite
        for px in range(-28, 29, 2):
            if px % 6 == 0:
                continue
            box_minmax_bm(bm_haupt, px - 0.05, px + 0.05, -0.26, -0.14, z_br, z_fe, mat_idx=2)
            box_minmax_bm(bm_haupt, px - 0.05, px + 0.05, 15.14, 15.26, z_br, z_fe, mat_idx=2)
        # Horizontale Aluminium-Fensterbank
        box_minmax_bm(bm_haupt, -30.06, 30.06, -0.58, -0.16, z_br - 0.06, z_br + 0.03, mat_idx=4)
        box_minmax_bm(bm_haupt, -30.06, 30.06, 15.16, 15.58, z_br - 0.06, z_br + 0.03, mat_idx=4)

    # Treppenhaus-/Aufzugs-Glasturm mittig-links an der Nord/Südachse (Akzent)
    box_minmax_bm(bm_haupt, -4.5, 1.5, -1.1, 0.2, 0.35, 21.8, mat_idx=0)
    box_minmax_bm(bm_haupt, -4.0, 1.0, -1.18, -0.8, 1.2, 21.0, mat_idx=1)
    for rz in range(4, 21, 4):
        box_minmax_bm(bm_haupt, -4.1, 1.1, -1.24, -0.75, rz, rz + 0.14, mat_idx=2)

    # Dachattika, Kiesdach & Technikaufbau auf Hauptbau (Z = 19,60..22,4 m)
    z_d = 19.60
    box_minmax_bm(bm_haupt, -30.0, 30.0, -0.5, 15.5, z_d, z_d + 0.45, mat_idx=5)   # Kiesfläche
    # Attika umlaufend
    box_minmax_bm(bm_haupt, -30.1, 30.1, -0.6, -0.1, z_d, z_d + 0.95, mat_idx=0)
    box_minmax_bm(bm_haupt, -30.1, 30.1, 15.1, 15.6, z_d, z_d + 0.95, mat_idx=0)
    box_minmax_bm(bm_haupt, -30.1, -29.6, -0.6, 15.6, z_d, z_d + 0.95, mat_idx=0)
    box_minmax_bm(bm_haupt, 29.6, 30.1, -0.6, 15.6, z_d, z_d + 0.95, mat_idx=0)
    # Attika-Blechabdeckung
    box_minmax_bm(bm_haupt, -30.16, 30.16, -0.66, -0.04, z_d + 0.95, z_d + 1.06, mat_idx=4)
    box_minmax_bm(bm_haupt, -30.16, 30.16, 15.04, 15.66, z_d + 0.95, z_d + 1.06, mat_idx=4)
    box_minmax_bm(bm_haupt, -30.16, -29.54, -0.66, 15.66, z_d + 0.95, z_d + 1.06, mat_idx=4)
    box_minmax_bm(bm_haupt, 29.54, 30.16, -0.66, 15.66, z_d + 0.95, z_d + 1.06, mat_idx=4)
    # Technikzentrale auf Osthälfte des Hauptdachs
    box_minmax_bm(bm_haupt, 8.0, 24.5, 3.0, 12.0, z_d + 0.4, z_d + 3.0, mat_idx=4)
    box_minmax_bm(bm_haupt, 8.6, 23.9, 2.92, 3.05, z_d + 0.9, z_d + 2.4, mat_idx=2)

    neues_mesh_objekt(
        'klinik_hauptbau', bm_haupt, col,
        materialien=[mats['putz_weiss'], mats['glas_fassade'], mats['alu_dunkel'],
                     mats['beton_sicht'], mats['alu_silber'], mats['kies_dach']],
        bevel=0.035, bevel_seg=1,
    )

    # --- B. Hubschrauberlandeplatz (Helipad) auf Hauptbau-Westseite ---
    bm_heli = bmesh.new()
    hx, hy, hz = -15.5, 7.5, z_d + 1.75
    # 8 Stahlstützen vom Dach zur Landeplattform
    for k in range(8):
        a = k * math.tau / 8.0
        zylinder_bm(bm_heli, hx + math.cos(a) * 5.2, hy + math.sin(a) * 5.2,
                    z_d + 0.95, 0.24, 0.24, 1.55, seg=10, mat_idx=1)
    # Zentrale Aufzugs- und Treppenverbindung unter dem Helipad
    box_minmax_bm(bm_heli, hx + 4.5, hx + 8.5, hy - 2.2, hy + 2.2, z_d + 0.3, hz - 0.1, mat_idx=0)
    # Plattform-Scheibe (Ø 13,6 m, dunkelgrauer rutschfester Belag + Alu-Rand)
    zylinder_bm(bm_heli, hx, hy, hz - 0.22, 6.95, 6.95, 0.36, seg=32, mat_idx=1)
    zylinder_bm(bm_heli, hx, hy, hz - 0.01, 6.65, 6.65, 0.06, seg=32, mat_idx=2)
    # Gelber Zielkreis (Ring aus 24 Segmenten)
    for k in range(24):
        a = k * math.tau / 24.0
        px = hx + math.cos(a) * 4.75
        py = hy + math.sin(a) * 4.75
        quader_bm(bm_heli, px, py, hz + 0.035, 0.42, 1.32, 0.03, mat_idx=3, rot_z=a)
    # Großes weißes "H" auf dem Landeplatz
    box_minmax_bm(bm_heli, hx - 2.15, hx - 1.35, hy - 2.55, hy + 2.55, hz + 0.02, hz + 0.06, mat_idx=4)
    box_minmax_bm(bm_heli, hx + 1.35, hx + 2.15, hy - 2.55, hy + 2.55, hz + 0.02, hz + 0.06, mat_idx=4)
    box_minmax_bm(bm_heli, hx - 1.40, hx + 1.40, hy - 0.42, hy + 0.42, hz + 0.02, hz + 0.06, mat_idx=4)
    # Umlaufendes Sicherheitsfangnetz-Gestell + grüne Randleuchten
    for k in range(16):
        a = k * math.tau / 16.0
        # schräger Netz-Ausleger nach außen
        ox = hx + math.cos(a) * 7.45
        oy = hy + math.sin(a) * 7.45
        quader_bm(bm_heli, ox, oy, hz + 0.05, 1.35, 0.08, 0.06, mat_idx=1, rot_z=a)
        if k % 2 == 0:
            zylinder_bm(bm_heli, hx + math.cos(a) * 6.82, hy + math.sin(a) * 6.82,
                        hz + 0.14, 0.11, 0.09, 0.18, seg=8, mat_idx=5)
    # Äußerer Sicherheitsring
    for k in range(24):
        a = k * math.tau / 24.0
        px = hx + math.cos(a) * 8.05
        py = hy + math.sin(a) * 8.05
        quader_bm(bm_heli, px, py, hz + 0.12, 0.08, 2.15, 0.08, mat_idx=1, rot_z=a)

    neues_mesh_objekt(
        'klinik_helipad', bm_heli, col,
        materialien=[mats['putz_weiss'], mats['alu_silber'], mats['asphalt'],
                     mats['warn_gelb'], mats['fahrbahn_weiss'], mats['emissiv_gruen']],
        bevel=0.015, bevel_seg=1,
    )

    # --- C. Notaufnahme-Vordach (Südwestfront -Y, X = -27.5..-5.0, lässt X = -5..+5 frei für Klinik-RZ!) ---
    bm_not = bmesh.new()
    # Vorfahrt-Belag & Bordstein
    box_minmax_bm(bm_not, -27.5, -5.0, -13.0, -0.5, 0.0, 0.08, mat_idx=5)
    box_minmax_bm(bm_not, -25.0, -5.0, -2.6, -0.5, 0.08, 0.22, mat_idx=4)
    # Auskragendes weißes Vordach mit roter Notaufnahme-Blende & Glasdachfeld
    box_minmax_bm(bm_not, -24.5, -5.5, -10.8, -0.5, 4.15, 4.75, mat_idx=0)
    box_minmax_bm(bm_not, -24.55, -5.45, -10.86, -10.72, 4.24, 4.66, mat_idx=3)   # Roter Signalstreifen vorn
    # Weißes Kreuz-Symbol auf rotem Grund (medizinisch neutral, keine Fremdmarke)
    box_minmax_bm(bm_not, -15.35, -14.65, -10.92, -10.84, 4.39, 4.51, mat_idx=0)
    box_minmax_bm(bm_not, -15.06, -14.94, -10.92, -10.84, 4.28, 4.62, mat_idx=0)
    # Glas-Oberlicht im Vordach
    box_minmax_bm(bm_not, -21.0, -9.0, -8.5, -2.5, 4.72, 4.82, mat_idx=1)
    # 4 schlanke Stahlstützen
    for sx in (-23.2, -17.8, -12.2, -6.8):
        zylinder_bm(bm_not, sx, -9.8, 2.10, 0.19, 0.19, 4.20, seg=12, mat_idx=2)
    # Verglaster Notaufnahme-Windfang
    box_minmax_bm(bm_not, -18.5, -11.5, -2.4, -0.5, 0.22, 3.85, mat_idx=1)
    for tx in (-18.5, -16.2, -13.8, -11.5):
        box_minmax_bm(bm_not, tx - 0.06, tx + 0.06, -2.45, -2.32, 0.22, 3.85, mat_idx=2)
    # Warnpoller vor dem Eingang
    for px in (-22.0, -19.5, -10.5, -8.0):
        zylinder_bm(bm_not, px, -3.2, 0.48, 0.08, 0.08, 0.88, seg=10, mat_idx=2)

    neues_mesh_objekt(
        'klinik_notaufnahme', bm_not, col,
        materialien=[mats['putz_weiss'], mats['glas_klar'], mats['alu_dunkel'],
                     mats['klinik_rot'], mats['beton_sicht'], mats['asphalt']],
        bevel=0.02, bevel_seg=1,
    )

    # --- D. Erdgeschoss-Flügel (25 × 15 m, X = +5..+30, Y = -15.5..-0.5) mit Innenausbau ---
    # Bodenplatte, Außenwände & Innenwände (bleiben stehen, wenn Dach abgehoben wird!)
    bm_fl = bmesh.new()
    fx0, fx1 = 5.0, 30.0
    fy0, fy1 = -15.5, -0.5
    wh = 3.70     # Oberkante Wände (leicht unter Dach 3,85 m)
    wt = 0.28     # Außenwanddicke

    # Bodenplatte + Fliesenboden (Z = 0..0.16)
    box_minmax_bm(bm_fl, fx0 - 0.15, fx1 + 0.15, fy0 - 0.15, fy1 + 0.10, 0.0, 0.10, mat_idx=4)
    box_minmax_bm(bm_fl, fx0 + wt, fx1 - wt, fy0 + wt, fy1 - 0.15, 0.10, 0.16, mat_idx=3)
    # Dezenter SCHÄFER-Blau-Leitstreifen im Boden zwischen Personal- und Besucherbereich
    box_minmax_bm(bm_fl, 21.1, 21.55, fy0 + 0.35, fy1 - 0.35, 0.155, 0.168, mat_idx=6)

    # Außenwände des EG-Flügels (mit Fensterbändern an Süd- & Ostseite)
    # Westwand (X = 5.0..5.28)
    box_minmax_bm(bm_fl, fx0, fx0 + wt, fy0, fy1, 0.10, wh, mat_idx=0)
    # Südwand (-Y): Brüstung + Fenster + Sturz + Besucher-Glaseingang bei X = 24..28
    box_minmax_bm(bm_fl, fx0, 23.8, fy0, fy0 + wt, 0.10, 1.20, mat_idx=0)
    box_minmax_bm(bm_fl, fx0, 23.8, fy0, fy0 + wt, 2.95, wh, mat_idx=0)
    box_minmax_bm(bm_fl, fx0 + 0.5, 23.6, fy0 + 0.08, fy0 + 0.20, 1.20, 2.95, mat_idx=1)
    for wx in (8.5, 12.5, 16.5, 20.5, 23.8):
        box_minmax_bm(bm_fl, wx - 0.18, wx + 0.18, fy0 - 0.02, fy0 + wt + 0.02, 1.15, 3.00, mat_idx=0)
    # Glaseingang Besucherfoyer (X = 23.8..28.0)
    box_minmax_bm(bm_fl, 23.8, 28.0, fy0 + 0.08, fy0 + 0.18, 0.16, 2.95, mat_idx=1)
    box_minmax_bm(bm_fl, 23.8, 28.0, fy0, fy0 + wt, 2.95, wh, mat_idx=0)
    box_minmax_bm(bm_fl, 28.0, fx1, fy0, fy0 + wt, 0.10, wh, mat_idx=0)
    # Ostwand (+X): Brüstung + Fensterband
    box_minmax_bm(bm_fl, fx1 - wt, fx1, fy0, fy1, 0.10, 1.20, mat_idx=0)
    box_minmax_bm(bm_fl, fx1 - wt, fx1, fy0, fy1, 2.95, wh, mat_idx=0)
    box_minmax_bm(bm_fl, fx1 - 0.20, fx1 - 0.08, fy0 + 0.5, fy1 - 0.5, 1.20, 2.95, mat_idx=1)
    for wy in (-11.5, -7.5, -3.5):
        box_minmax_bm(bm_fl, fx1 - wt - 0.02, fx1 + 0.02, wy - 0.18, wy + 0.18, 1.15, 3.00, mat_idx=0)

    # Dunkle Architektur-Schnittkappe auf den Außenwänden (sauberer Aufschnitt-Look!)
    box_minmax_bm(bm_fl, fx0, fx1, fy0, fy0 + wt, wh, wh + 0.04, mat_idx=5)
    box_minmax_bm(bm_fl, fx1 - wt, fx1, fy0, fy1, wh, wh + 0.04, mat_idx=5)
    box_minmax_bm(bm_fl, fx0, fx0 + wt, fy0, fy1, wh, wh + 0.04, mat_idx=5)

    # Trennwand zwischen Personalumkleide (X = 5.3..21.2) und Besucher-Schließfachfoyer (X = 21.4..29.7)
    box_minmax_bm(bm_fl, 21.25, 21.43, fy0 + wt, -4.2, 0.16, 3.45, mat_idx=2)
    box_minmax_bm(bm_fl, 21.25, 21.43, -2.2, fy1 - 0.1, 0.16, 3.45, mat_idx=2)
    box_minmax_bm(bm_fl, 21.25, 21.43, fy0 + wt, -4.2, 3.45, 3.49, mat_idx=5)
    # Kurze Sichtschutzwand innerhalb der Umkleide (Damen/Herren-Zonierung)
    box_minmax_bm(bm_fl, 5.28, 17.5, -8.1, -7.92, 0.16, 2.65, mat_idx=2)
    box_minmax_bm(bm_fl, 5.28, 17.5, -8.1, -7.92, 2.65, 2.69, mat_idx=5)

    # Waschbecken-Konsole entlang der Nordwand der Umkleide
    box_minmax_bm(bm_fl, 7.0, 15.5, -1.35, -0.60, 0.78, 0.90, mat_idx=0)
    box_minmax_bm(bm_fl, 7.2, 15.3, -0.68, -0.62, 1.15, 2.15, mat_idx=1)  # Spiegelband
    # Besucher-Info-Tresen im Foyer
    box_minmax_bm(bm_fl, 22.4, 25.4, -3.2, -2.35, 0.16, 1.12, mat_idx=0)
    box_minmax_bm(bm_fl, 22.4, 25.4, -3.24, -3.16, 0.25, 1.05, mat_idx=6)  # SCHÄFER-Blau Frontakzent

    neues_mesh_objekt(
        'klinik_eg_fluegel', bm_fl, col,
        materialien=[mats['putz_weiss'], mats['glas_klar'], mats['wand_innen'],
                     mats['boden_klinik'], mats['beton_sicht'], mats['wand_schnitt'],
                     mats['schaefer_blau']],
        bevel=0.015, bevel_seg=1,
    )

    # --- E. Innenausstattung EG-Flügel: Personalumkleide (echte SCHÄFER BA26 Spinde) & Schließfachanlage ---
    z_fl = 0.16
    spind_master = _lade_sammlung_kompakt_master(
        PRODUKTE_REAL_BLEND, 'prod_spind_ba26_grau', 'klinik_spind_00', col,
        offsets_x=(0.0,), max_polys=14000,
    )
    if spind_master is None:
        spind_master = _erstelle_spind_block_master('klinik_spind_00', col, mats, abteile=3, abteil_b=0.40, tiefe=0.50, hoehe=1.80)
    spind_master.location = Vector((6.5, -14.85, z_fl))
    spind_master.rotation_euler = Euler((0, 0, math.pi), 'XYZ')  # Türen blicken in den Raum (+Y)

    # Reihen von Garderobenschränken in der Personalumkleide (X = 5.5..20.5, Y = -15..-1.5)
    # 1) Wandzeile Süd (Türen nach +Y)
    idx_sp = 1
    for sx in (7.75, 9.0, 10.25, 11.5, 12.75, 14.0, 15.25, 16.5, 17.75, 19.0):
        instanz(f'klinik_spind_{idx_sp:02d}', spind_master, col,
                loc=(sx, -14.85, z_fl), rot=(0, 0, math.pi))
        idx_sp += 1

    # 2) Doppel-Inselzeile Süd-Bereich (Y = -11.5, Rücken an Rücken, Türen nach -Y und +Y)
    for sx in (7.2, 8.45, 9.70, 10.95, 12.20, 13.45, 14.70, 15.95):
        instanz(f'klinik_spind_{idx_sp:02d}', spind_master, col, loc=(sx, -11.78, z_fl), rot=(0, 0, 0.0))
        idx_sp += 1
        instanz(f'klinik_spind_{idx_sp:02d}', spind_master, col, loc=(sx, -11.24, z_fl), rot=(0, 0, math.pi))
        idx_sp += 1

    # 3) Doppel-Inselzeile Nord-Bereich (Y = -4.8, Rücken an Rücken)
    for sx in (7.2, 8.45, 9.70, 10.95, 12.20, 13.45, 14.70, 15.95):
        instanz(f'klinik_spind_{idx_sp:02d}', spind_master, col, loc=(sx, -5.08, z_fl), rot=(0, 0, 0.0))
        idx_sp += 1
        instanz(f'klinik_spind_{idx_sp:02d}', spind_master, col, loc=(sx, -4.54, z_fl), rot=(0, 0, math.pi))
        idx_sp += 1

    # 4) Seitenzeile an der Trennwand (X = 20.85, Türen nach -X)
    for sy in (-13.0, -11.75, -10.50, -9.25, -7.25, -6.00, -4.75):
        instanz(f'klinik_spind_{idx_sp:02d}', spind_master, col,
                loc=(20.85, sy, z_fl), rot=(0, 0, -math.pi / 2))
        idx_sp += 1

    # Sitzbänke in den Gängen zwischen den Spindreihen
    bank_master = _erstelle_sitzbank_master('klinik_bank_00', col, mats, laenge=2.2, tiefe=0.42, hoehe=0.46)
    bank_master.location = Vector((8.2, -13.3, z_fl))
    idx_bk = 1
    for by in (-13.3, -9.6, -6.6, -2.9):
        for bx in (8.2, 11.4, 14.6):
            if by == -13.3 and bx == 8.2:
                continue
            instanz(f'klinik_bank_{idx_bk:02d}', bank_master, col, loc=(bx, by, z_fl))
            idx_bk += 1

    # Besucher-Schließfachanlage im Ost-Foyer (X = 21.7..29.4, Y = -14.8..-4.5)
    sf_master = _erstelle_schliessfach_master('klinik_schliessfach_00', col, mats)
    sf_master.location = Vector((21.80, -12.6, z_fl))
    sf_master.rotation_euler = Euler((0, 0, math.pi / 2), 'XYZ')  # Türen nach +X ins Foyer
    idx_sf = 1
    # Westwand des Foyers (Türen nach +X)
    for sy in (-11.35, -10.10, -8.85, -7.60, -6.35):
        instanz(f'klinik_schliessfach_{idx_sf:02d}', sf_master, col,
                loc=(21.80, sy, z_fl), rot=(0, 0, math.pi / 2))
        idx_sf += 1
    # Freistehende Doppel-Schließfachinsel im Foyer (X = 26.2)
    for sy in (-11.2, -9.95, -8.70, -7.45):
        instanz(f'klinik_schliessfach_{idx_sf:02d}', sf_master, col,
                loc=(25.92, sy, z_fl), rot=(0, 0, -math.pi / 2))
        idx_sf += 1
        instanz(f'klinik_schliessfach_{idx_sf:02d}', sf_master, col,
                loc=(26.46, sy, z_fl), rot=(0, 0, math.pi / 2))
        idx_sf += 1
    # Wartebänke & Zimmerpflanzen im Besucherfoyer
    instanz(f'klinik_bank_{idx_bk:02d}', bank_master, col, loc=(28.5, -9.5, z_fl), rot=(0, 0, math.pi / 2))
    idx_bk += 1
    instanz(f'klinik_bank_{idx_bk:02d}', bank_master, col, loc=(28.5, -6.5, z_fl), rot=(0, 0, math.pi / 2))
    pfl_master = _erstelle_topfpflanze_master('klinik_pflanze_00', col, mats)
    pfl_master.location = Vector((22.6, -14.4, z_fl))
    instanz('klinik_pflanze_01', pfl_master, col, loc=(28.8, -14.4, z_fl))
    instanz('klinik_pflanze_02', pfl_master, col, loc=(28.8, -2.0, z_fl))

    # --- F. Abnehmbares Dach auf dem 25 × 15 m EG-Flügel (dach_klinik_fluegel, abnehmbar=True) ---
    dach_empty = leeres_objekt('dach_klinik_fluegel', col, loc=(17.5, -8.0, 3.80), abnehmbar=True)
    bm_dach = bmesh.new()
    # Hauptdachplatte + Kiesbett (Weltkoordinaten -> Ursprung am dach_empty)
    box_minmax_bm(bm_dach, fx0 - 0.10, fx1 + 0.10, fy0 - 0.10, fy1 + 0.05, 3.74, 4.02, mat_idx=0)
    box_minmax_bm(bm_dach, fx0 + 0.35, fx1 - 0.35, fy0 + 0.35, fy1 - 0.25, 4.00, 4.10, mat_idx=1)
    # Attika umlaufend (Süd, Ost, West)
    box_minmax_bm(bm_dach, fx0 - 0.10, fx1 + 0.10, fy0 - 0.10, fy0 + 0.35, 3.98, 4.48, mat_idx=0)
    box_minmax_bm(bm_dach, fx1 - 0.35, fx1 + 0.10, fy0 - 0.10, fy1 + 0.05, 3.98, 4.48, mat_idx=0)
    box_minmax_bm(bm_dach, fx0 - 0.10, fx0 + 0.35, fy0 - 0.10, fy1 + 0.05, 3.98, 4.48, mat_idx=0)
    # Alu-Abdeckung auf Attika
    box_minmax_bm(bm_dach, fx0 - 0.15, fx1 + 0.15, fy0 - 0.15, fy0 + 0.40, 4.48, 4.56, mat_idx=2)
    box_minmax_bm(bm_dach, fx1 - 0.40, fx1 + 0.15, fy0 - 0.15, fy1 + 0.08, 4.48, 4.56, mat_idx=2)
    box_minmax_bm(bm_dach, fx0 - 0.15, fx0 + 0.40, fy0 - 0.15, fy1 + 0.08, 4.48, 4.56, mat_idx=2)
    # 3 Lichtkuppeln + Lüftungshaube auf dem Flügeldach
    for lx in (10.5, 17.0, 24.5):
        box_minmax_bm(bm_dach, lx - 1.6, lx + 1.6, -9.4, -6.6, 4.08, 4.45, mat_idx=2)
        box_minmax_bm(bm_dach, lx - 1.45, lx + 1.45, -9.25, -6.75, 4.42, 4.65, mat_idx=3)
    box_minmax_bm(bm_dach, 8.0, 12.2, -4.0, -1.8, 4.08, 4.88, mat_idx=2)

    neues_mesh_objekt(
        'dach_klinik_fluegel_decke', bm_dach, col,
        materialien=[mats['putz_weiss'], mats['kies_dach'], mats['alu_silber'], mats['glas_milch']],
        parent=dach_empty, ursprung_welt=(17.5, -8.0, 3.80), bevel=0.025, bevel_seg=1,
    )

    # --- G. KLINIK-RECHENZENTRUM (X = -5.0..+5.0, Y = -12.5..-0.5, Z = 0..3.8 m) mit abnehmbarem Dach `dach_klinik_rz` ---
    bm_krz = bmesh.new()
    rx0, rx1, ry0, ry1 = -5.0, 5.0, -12.5, -0.5
    box_minmax_bm(bm_krz, rx0 - 0.05, rx1 + 0.05, ry0 - 0.05, ry1 + 0.05, 0.0, 0.14, mat_idx=4)
    box_minmax_bm(bm_krz, rx0 + 0.24, rx1 - 0.24, ry0 + 0.24, ry1 - 0.12, 0.14, 0.24, mat_idx=3)
    # Schnittwände West, Süd (-Y mit Sichtfenster zum Kaltgang!), Ost, Nord mit dunkler Schnittkappe
    box_minmax_bm(bm_krz, rx0, rx0 + 0.26, ry0, ry1, 0.10, 3.60, mat_idx=0)
    box_minmax_bm(bm_krz, rx1 - 0.26, rx1, ry0, ry1, 0.10, 3.60, mat_idx=0)
    box_minmax_bm(bm_krz, rx0, rx1, ry1 - 0.22, ry1, 0.10, 3.60, mat_idx=0)
    box_minmax_bm(bm_krz, rx0, rx1, ry0, ry0 + 0.26, 0.10, 1.15, mat_idx=0)
    box_minmax_bm(bm_krz, rx0, rx1, ry0, ry0 + 0.26, 2.95, 3.60, mat_idx=0)
    box_minmax_bm(bm_krz, rx0 + 0.8, rx1 - 0.8, ry0 + 0.08, ry0 + 0.18, 1.15, 2.95, mat_idx=1)
    box_minmax_bm(bm_krz, rx0, rx1, ry0, ry0 + 0.26, 3.60, 3.64, mat_idx=5)
    box_minmax_bm(bm_krz, rx0, rx0 + 0.26, ry0, ry1, 3.60, 3.64, mat_idx=5)
    # Verglaste Kaltgang-Einhausung + blauer IT-Bodenleitstreifen + Überkopfkabelpritsche & Kälterohre + NOC-Pult
    box_minmax_bm(bm_krz, -0.95, 0.95, -9.6, -2.6, 0.235, 0.25, mat_idx=6)
    box_minmax_bm(bm_krz, -0.98, 0.98, -9.6, -9.54, 0.24, 2.38, mat_idx=1)
    box_minmax_bm(bm_krz, -0.98, 0.98, -2.66, -2.6, 0.24, 2.38, mat_idx=1)
    box_minmax_bm(bm_krz, -0.98, 0.98, -9.6, -2.6, 2.36, 2.42, mat_idx=1)
    box_minmax_bm(bm_krz, -3.5, 3.5, -10.4, -10.0, 2.55, 2.65, mat_idx=6)
    box_minmax_bm(bm_krz, -4.3, -2.9, -11.4, -9.8, 0.24, 1.05, mat_idx=0)
    neues_mesh_objekt(
        'klinik_rz_bau', bm_krz, col,
        materialien=[mats['putz_weiss'], mats['glas_klar'], mats['wand_innen'],
                     mats['boden_klinik'], mats['beton_sicht'], mats['wand_schnitt'], mats['schaefer_blau']],
        bevel=0.012, bevel_seg=1,
    )

    # 8 echte SCHÄFER IS-1 Server- & Netzwerkracks aus rechenzentrum.blend
    rz_srv_m = _lade_sammlung_kompakt_master(RZ_BLEND, 'rack_is1_server', 'klinik_rz_rack_00', col, offsets_x=(0.0,), max_polys=8000)
    if rz_srv_m is not None:
        rz_srv_m.location = Vector((-1.65, -8.5, 0.24))
        rz_srv_m.rotation_euler = Euler((0, 0, -math.pi / 2), 'XYZ')
        rz_idx = 1
        for ry_r in (-8.5, -6.9, -5.3, -3.7):
            for rx_r, rot_r in ((-1.65, -math.pi / 2), (1.65, math.pi / 2)):
                if rz_idx == 1 and ry_r == -8.5 and rx_r < 0:
                    continue
                instanz(f'klinik_rz_rack_{rz_idx:02d}', rz_srv_m, col, loc=(rx_r, ry_r, 0.24), rot=(0, 0, rot_r))
                rz_idx += 1
    else:
        for i, (rx_r, ry_r, rot_r) in enumerate([
            (-1.65, -8.5, -math.pi / 2), (-1.65, -6.9, -math.pi / 2), (-1.65, -5.3, -math.pi / 2), (-1.65, -3.7, -math.pi / 2),
            (1.65, -8.5, math.pi / 2), (1.65, -6.9, math.pi / 2), (1.65, -5.3, math.pi / 2), (1.65, -3.7, math.pi / 2),
        ]):
            _erstelle_netzwerkrack(f'klinik_rz_rack_{i:02d}', col, mats, loc=(rx_r, ry_r, 0.24), rot_z=rot_r)

    dach_rz_empty = leeres_objekt('dach_klinik_rz', col, loc=(0.0, -6.5, 3.65), abnehmbar=True)
    bm_drz = bmesh.new()
    box_minmax_bm(bm_drz, rx0 - 0.10, rx1 + 0.10, ry0 - 0.10, ry1 + 0.05, 3.62, 3.92, mat_idx=0)
    box_minmax_bm(bm_drz, rx0 + 0.3, rx1 - 0.3, ry0 + 0.3, ry1 - 0.25, 3.90, 4.02, mat_idx=1)
    box_minmax_bm(bm_drz, -2.6, 2.6, -9.2, -5.0, 4.02, 5.15, mat_idx=2)
    box_minmax_bm(bm_drz, -2.2, 2.2, -9.25, -9.18, 4.35, 4.55, mat_idx=3)
    neues_mesh_objekt(
        'dach_klinik_rz_decke', bm_drz, col,
        materialien=[mats['putz_weiss'], mats['kies_dach'], mats['alu_silber'], mats['schaefer_blau']],
        parent=dach_rz_empty, ursprung_welt=(0.0, -6.5, 3.65), bevel=0.02, bevel_seg=1,
    )

    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


# ---------- 3. Bürogebäude 1 (Glas-Raster + abnehmbares Dach, Großraumbüro + Serverraum) ----------
def baue_buero_1(mats):
    """Büro 1: 4 Geschosse (28×18 m), Glas-Raster-Fassade, oberstes Geschoss mit Großraumbüro + Serverraum."""
    col = stelle_sammlung_bereit('buero_1')
    bx, by = 28.0, 18.0
    hx, hy = bx * 0.5, by * 0.5
    eg_h = 4.2
    og_h = 3.8
    z_top_boden = eg_h + 2 * og_h   # 11.8 m (Boden 4. Geschoss)
    z_traufe = z_top_boden + og_h   # 15.6 m

    # --- A. Unterbau (Geschosse 1–3) + umlaufende Glasfassade im 4. Geschoss ---
    bm = bmesh.new()
    # Sockel
    box_minmax_bm(bm, -hx - 0.25, hx + 0.25, -hy - 0.25, hy + 0.25, 0.0, 0.25, mat_idx=3)
    # 3 untere Geschosse: Deckenplatten + dunkler Rückkern + Glas-Raster
    for g in range(3):
        z0 = 0.25 if g == 0 else eg_h + (g - 1) * og_h
        z1 = eg_h if g == 0 else eg_h + g * og_h
        # Deckenband / Brüstungsblende anthrazit
        box_minmax_bm(bm, -hx, hx, -hy, hy, z1 - 0.55, z1, mat_idx=1)
        # Verglaster Körper
        box_minmax_bm(bm, -hx + 0.12, hx - 0.12, -hy + 0.12, hy - 0.12, z0, z1 - 0.55, mat_idx=0)
        # Innenliegende helle Geschossdecke sichtbar hinter Glas
        box_minmax_bm(bm, -hx + 0.45, hx - 0.45, -hy + 0.45, hy - 0.45, z0, z0 + 0.25, mat_idx=4)

    # Vertikale Fassaden-Pfosten über alle 4 Geschosse (Glas-Raster alle 2,0 m!)
    for px in range(-14, 15, 2):
        w = 0.18 if abs(px) == 14 else 0.10
        box_minmax_bm(bm, px - w * 0.5, px + w * 0.5, -hy - 0.08, -hy + 0.14, 0.25, z_traufe, mat_idx=1)
        box_minmax_bm(bm, px - w * 0.5, px + w * 0.5, hy - 0.14, hy + 0.08, 0.25, z_traufe, mat_idx=1)
    for py in range(-8, 9, 2):
        box_minmax_bm(bm, -hx - 0.08, -hx + 0.14, py - 0.05, py + 0.05, 0.25, z_traufe, mat_idx=1)
        box_minmax_bm(bm, hx - 0.14, hx + 0.08, py - 0.05, py + 0.05, 0.25, z_traufe, mat_idx=1)
    # Umlaufende Querriegel im 4. Geschoss (Brüstung 0,95 m + oberer Abschluss)
    z_og4_br = z_top_boden + 0.92
    box_minmax_bm(bm, -hx - 0.05, hx + 0.05, -hy - 0.05, -hy + 0.16, z_top_boden, z_og4_br, mat_idx=1)
    box_minmax_bm(bm, -hx - 0.05, hx + 0.05, hy - 0.16, hy + 0.05, z_top_boden, z_og4_br, mat_idx=1)
    box_minmax_bm(bm, -hx - 0.05, -hx + 0.16, -hy, hy, z_top_boden, z_og4_br, mat_idx=1)
    box_minmax_bm(bm, hx - 0.16, hx + 0.05, -hy, hy, z_top_boden, z_og4_br, mat_idx=1)
    # Klare Scheiben im 4. Geschoss (dünne Außenhaut, damit Innenraum hell bleibt)
    box_minmax_bm(bm, -hx + 0.04, hx - 0.04, -hy + 0.02, -hy + 0.08, z_og4_br, z_traufe - 0.12, mat_idx=2)
    box_minmax_bm(bm, -hx + 0.04, hx - 0.04, hy - 0.08, hy - 0.02, z_og4_br, z_traufe - 0.12, mat_idx=2)
    box_minmax_bm(bm, -hx + 0.02, -hx + 0.08, -hy + 0.04, hy - 0.04, z_og4_br, z_traufe - 0.12, mat_idx=2)
    box_minmax_bm(bm, hx - 0.08, hx - 0.02, -hy + 0.04, hy - 0.04, z_og4_br, z_traufe - 0.12, mat_idx=2)

    # Haupteingang-Vordach auf -Y Front
    box_minmax_bm(bm, -4.5, 4.5, -hy - 3.2, -hy, 3.75, 4.10, mat_idx=1)
    box_minmax_bm(bm, -4.4, 4.4, -hy - 3.1, -hy - 0.1, 4.05, 4.16, mat_idx=2)
    for sx in (-3.8, 3.8):
        zylinder_bm(bm, sx, -hy - 2.8, 2.0, 0.14, 0.14, 3.8, seg=12, mat_idx=5)
    # SCHÄFER-Blau Eingangsstele / Akzentstreifen am Vordach
    box_minmax_bm(bm, -4.52, 4.52, -hy - 3.24, -hy - 3.16, 3.88, 3.98, mat_idx=6)

    neues_mesh_objekt(
        'buero_1_fassade', bm, col,
        materialien=[mats['glas_fassade'], mats['alu_dunkel'], mats['glas_klar'],
                     mats['beton_sicht'], mats['putz_weiss'], mats['alu_silber'],
                     mats['schaefer_blau']],
        bevel=0.02, bevel_seg=1,
    )

    # --- B. Oberstes Geschoss (Z = 11,8 m): Großraumbüro + kleiner Serverraum ---
    zf = z_top_boden + 0.08  # 11.88 m Oberkante Bodenbelag
    bm_in = bmesh.new()
    # Großraumbüro-Boden (Teppichfliesen)
    box_minmax_bm(bm_in, -hx + 0.18, hx - 0.18, -hy + 0.18, hy - 0.18, z_top_boden - 0.06, zf, mat_idx=0)
    # Serverraum-Doppelboden dunkelgrau (Nordost-Ecke: X = +6.5..+13.7, Y = +1.5..+8.7)
    box_minmax_bm(bm_in, 6.5, 13.7, 1.5, 8.7, zf - 0.01, zf + 0.03, mat_idx=1)

    # Treppenhaus- / Aufzugskern (Nordwest-Ecke: X = -13.6..-7.5, Y = +2.5..+8.6)
    box_minmax_bm(bm_in, -13.6, -7.5, 2.5, 8.6, zf, z_traufe - 0.22, mat_idx=2)
    box_minmax_bm(bm_in, -13.6, -7.5, 2.5, 8.6, z_traufe - 0.22, z_traufe - 0.16, mat_idx=3)
    # Teeküche / Kaffeebar neben Kern
    box_minmax_bm(bm_in, -7.3, -2.5, 7.6, 8.5, zf, zf + 0.92, mat_idx=2)
    box_minmax_bm(bm_in, -7.3, -2.5, 7.55, 8.5, zf + 0.92, zf + 0.98, mat_idx=6)

    # Glas-Trennwand für den Serverraum (gut einsehbar im Aufschnitt!)
    # Westwand Serverraum (X = 6.5, Y = 1.5..8.7) + Südwand (Y = 1.5, X = 6.5..13.7)
    box_minmax_bm(bm_in, 6.42, 6.58, 1.5, 8.7, zf, zf + 0.20, mat_idx=4)
    box_minmax_bm(bm_in, 6.46, 6.54, 1.5, 8.7, zf + 0.20, z_traufe - 0.30, mat_idx=5)
    box_minmax_bm(bm_in, 6.42, 6.58, 1.5, 8.7, z_traufe - 0.30, z_traufe - 0.18, mat_idx=4)
    box_minmax_bm(bm_in, 6.5, 13.7, 1.42, 1.58, zf, zf + 0.20, mat_idx=4)
    box_minmax_bm(bm_in, 6.5, 13.7, 1.46, 1.54, zf + 0.20, z_traufe - 0.30, mat_idx=5)
    box_minmax_bm(bm_in, 6.5, 13.7, 1.42, 1.58, z_traufe - 0.30, z_traufe - 0.18, mat_idx=4)
    # Klimagerät & Kabelpritsche im Serverraum
    box_minmax_bm(bm_in, 12.6, 13.5, 6.8, 8.3, zf + 0.03, zf + 2.15, mat_idx=7)
    box_minmax_bm(bm_in, 8.0, 12.6, 5.1, 5.6, zf + 2.35, zf + 2.45, mat_idx=4)

    # Besprechungsraum (Glaswand Südost: X = +6.5..+13.7, Y = -8.7..-1.5)
    box_minmax_bm(bm_in, 6.42, 6.58, -8.7, -1.5, zf, zf + 0.18, mat_idx=4)
    box_minmax_bm(bm_in, 6.46, 6.54, -8.7, -1.5, zf + 0.18, z_traufe - 0.30, mat_idx=5)
    box_minmax_bm(bm_in, 6.42, 6.58, -8.7, -1.5, z_traufe - 0.30, z_traufe - 0.18, mat_idx=4)
    # Konferenztisch im Besprechungsraum
    box_minmax_bm(bm_in, 8.6, 11.8, -6.8, -3.4, zf + 0.71, zf + 0.76, mat_idx=6)
    box_minmax_bm(bm_in, 9.2, 11.2, -6.0, -4.2, zf, zf + 0.71, mat_idx=4)

    neues_mesh_objekt(
        'buero_1_innenraum', bm_in, col,
        materialien=[mats['boden_buero'], mats['boden_server'], mats['wand_innen'],
                     mats['wand_schnitt'], mats['alu_dunkel'], mats['glas_klar'],
                     mats['holz_hell'], mats['spind_korpus']],
        bevel=0.012, bevel_seg=1,
    )

    # 2 schwarze Netzwerkracks im Serverraum (exakter Präfix buero_rack_*)
    _erstelle_netzwerkrack('buero_rack_1', col, mats, loc=(9.2, 5.4, zf + 0.03), rot_z=0.0)
    _erstelle_netzwerkrack('buero_rack_2', col, mats, loc=(10.2, 5.4, zf + 0.03), rot_z=0.0)

    # Großraumbüro: weiße Schreibtische, Bürostühle, Aktenschränke (verknüpfte Instanzen!)
    tisch_m = _erstelle_schreibtisch_master('buero_1_tisch_00', col, mats)
    tisch_m.location = Vector((-10.5, -6.0, zf))
    stuhl_m = _erstelle_buerostuhl_master('buero_1_stuhl_00', col, mats)
    stuhl_m.location = Vector((-10.5, -6.72, zf))
    schrank_m = _erstelle_aktenschrank_master('buero_1_schrank_00', col, mats)
    schrank_m.location = Vector((-12.6, 0.2, zf))
    schrank_m.rotation_euler = Euler((0, 0, math.pi / 2), 'XYZ')

    # 3 Arbeitsplatz-Inseln (je 4er- oder 6er-Bench, Rücken an Rücken)
    t_idx = 1
    s_idx = 1
    inseln = [
        # (X-Positionen, Y-Süd-Tisch, Y-Nord-Tisch)
        ((-10.5, -8.5, -6.5), -6.0, -5.12),
        ((-2.5, -0.5, 1.5), -6.0, -5.12),
        ((-2.5, -0.5, 1.5), 1.8, 2.68),
    ]
    for xs, y_s, y_n in inseln:
        for tx in xs:
            # Süd-Reihe (blickt nach +Y)
            if not (tx == -10.5 and y_s == -6.0):
                instanz(f'buero_1_tisch_{t_idx:02d}', tisch_m, col, loc=(tx, y_s, zf), rot=(0, 0, 0.0))
                t_idx += 1
                instanz(f'buero_1_stuhl_{s_idx:02d}', stuhl_m, col, loc=(tx, y_s - 0.72, zf), rot=(0, 0, 0.0))
                s_idx += 1
            # Nord-Reihe (blickt nach -Y)
            instanz(f'buero_1_tisch_{t_idx:02d}', tisch_m, col, loc=(tx, y_n, zf), rot=(0, 0, math.pi))
            t_idx += 1
            instanz(f'buero_1_stuhl_{s_idx:02d}', stuhl_m, col, loc=(tx, y_n + 0.72, zf), rot=(0, 0, math.pi))
            s_idx += 1

    # Konferenzstühle um den Tisch im Besprechungsraum
    for cy in (-6.1, -5.1, -4.1):
        instanz(f'buero_1_stuhl_{s_idx:02d}', stuhl_m, col, loc=(8.0, cy, zf), rot=(0, 0, -math.pi / 2))
        s_idx += 1
        instanz(f'buero_1_stuhl_{s_idx:02d}', stuhl_m, col, loc=(12.4, cy, zf), rot=(0, 0, math.pi / 2))
        s_idx += 1

    # Aktenschränke entlang Kern, Westwand & Zonierung
    a_idx = 1
    for sy in (-1.2, -2.5):
        instanz(f'buero_1_schrank_{a_idx:02d}', schrank_m, col, loc=(-12.6, sy, zf), rot=(0, 0, math.pi / 2))
        a_idx += 1
    for sx in (-10.8, -9.5, -8.2):
        instanz(f'buero_1_schrank_{a_idx:02d}', schrank_m, col, loc=(sx, 2.05, zf), rot=(0, 0, 0.0))
        a_idx += 1
    for sx in (-1.2, 0.2, 1.6, 3.0):
        instanz(f'buero_1_schrank_{a_idx:02d}', schrank_m, col, loc=(sx, 7.9, zf), rot=(0, 0, 0.0))
        a_idx += 1

    pfl_m = _erstelle_topfpflanze_master('buero_1_pflanze_00', col, mats)
    pfl_m.location = Vector((4.8, -7.4, zf))
    instanz('buero_1_pflanze_01', pfl_m, col, loc=(4.8, 0.4, zf))
    instanz('buero_1_pflanze_02', pfl_m, col, loc=(-5.8, -1.5, zf))
    instanz('buero_1_pflanze_03', pfl_m, col, loc=(12.8, -7.8, zf))

    # --- C. Abnehmbares Dach für das oberste Geschoss (dach_buero_1, abnehmbar=True) ---
    dach_empty = leeres_objekt('dach_buero_1', col, loc=(0.0, 0.0, z_traufe), abnehmbar=True)
    bm_d = bmesh.new()
    # Dachplatte + Kies + umlaufende Attika
    box_minmax_bm(bm_d, -hx - 0.15, hx + 0.15, -hy - 0.15, hy + 0.15, z_traufe, z_traufe + 0.36, mat_idx=0)
    box_minmax_bm(bm_d, -hx + 0.4, hx - 0.4, -hy + 0.4, hy - 0.4, z_traufe + 0.34, z_traufe + 0.44, mat_idx=1)
    # Attika
    box_minmax_bm(bm_d, -hx - 0.15, hx + 0.15, -hy - 0.15, -hy + 0.35, z_traufe + 0.35, z_traufe + 0.92, mat_idx=0)
    box_minmax_bm(bm_d, -hx - 0.15, hx + 0.15, hy - 0.35, hy + 0.15, z_traufe + 0.35, z_traufe + 0.92, mat_idx=0)
    box_minmax_bm(bm_d, -hx - 0.15, -hx + 0.35, -hy - 0.15, hy + 0.15, z_traufe + 0.35, z_traufe + 0.92, mat_idx=0)
    box_minmax_bm(bm_d, hx - 0.35, hx + 0.15, -hy - 0.15, hy + 0.15, z_traufe + 0.35, z_traufe + 0.92, mat_idx=0)
    # Dach-Oberlicht über Großraumbüro + PV-Module + kompakte Lüftungszentrale
    box_minmax_bm(bm_d, -4.5, 3.5, -2.5, 2.5, z_traufe + 0.42, z_traufe + 0.92, mat_idx=2)
    box_minmax_bm(bm_d, -4.2, 3.2, -2.2, 2.2, z_traufe + 0.88, z_traufe + 1.04, mat_idx=3)
    box_minmax_bm(bm_d, -12.2, -7.2, 2.8, 7.2, z_traufe + 0.42, z_traufe + 1.85, mat_idx=2)
    # 2 Reihen PV-Paneele auf dem Dach
    for py in (-5.8, 5.2):
        for px in range(-8, 12, 3):
            if py > 0 and px < -4:
                continue
            quader_bm(bm_d, px, py, z_traufe + 0.68, 2.5, 1.5, 0.08, mat_idx=4)

    neues_mesh_objekt(
        'dach_buero_1_decke', bm_d, col,
        materialien=[mats['alu_dunkel'], mats['kies_dach'], mats['alu_silber'],
                     mats['glas_milch'], mats['solar_panel']],
        parent=dach_empty, ursprung_welt=(0.0, 0.0, z_traufe), bevel=0.025, bevel_seg=1,
    )

    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


# ---------- 4. Bürogebäude 2 (Klinker, 6 Geschosse) & Bürogebäude 3 (Lamellen, 8 Geschosse) ----------
def baue_buero_2(mats):
    """Büro 2: 6 Geschosse (~26×18 m, H ~23,6 m), rote Klinker-Fassade, Beton-Gesimse, Staffelgeschoss."""
    col = stelle_sammlung_bereit('buero_2')
    bx, by = 26.0, 18.0
    hx, hy = bx * 0.5, by * 0.5
    eg_h, og_h = 4.2, 3.65

    bm = bmesh.new()
    # Sockelplatte
    box_minmax_bm(bm, -hx - 0.25, hx + 0.25, -hy - 0.25, hy + 0.25, 0.0, 0.30, mat_idx=2)

    # Geschosse 1–5: Klinker-Pfeiler + Beton-Geschossbänder + tief eingeschnittene Fenster
    for g in range(5):
        z0 = 0.30 if g == 0 else eg_h + (g - 1) * og_h
        z1 = eg_h if g == 0 else eg_h + g * og_h
        z_br = z0 + (0.20 if g == 0 else 0.95)
        z_st = z1 - 0.45
        # Innerer Glas-Kern
        box_minmax_bm(bm, -hx + 0.42, hx - 0.42, -hy + 0.42, hy - 0.42, z_br, z_st, mat_idx=1)
        # Klinker-Brüstung & Sturz
        if g > 0:
            box_minmax_bm(bm, -hx, hx, -hy, hy, z0 + 0.22, z_br, mat_idx=0)
        box_minmax_bm(bm, -hx, hx, -hy, hy, z_st, z1 - 0.16, mat_idx=0)
        # Helles Sichtbeton-Gesimsband je Geschoss
        box_minmax_bm(bm, -hx - 0.08, hx + 0.08, -hy - 0.08, hy + 0.08, z1 - 0.18, z1 + 0.04, mat_idx=2)

        # Klinker-Fassadenpfeiler im strengen Rhythmus (alle 2,6 m)
        for i in range(11):
            px = -hx + i * (bx / 10.0)
            pw = 0.92 if i in (0, 10) else 0.68
            box_minmax_bm(bm, px - pw * 0.5, px + pw * 0.5, -hy, -hy + 0.50, z0, z1 - 0.16, mat_idx=0)
            box_minmax_bm(bm, px - pw * 0.5, px + pw * 0.5, hy - 0.50, hy, z0, z1 - 0.16, mat_idx=0)
        for j in range(7):
            py = -hy + j * (by / 6.0)
            pw = 0.92 if j in (0, 6) else 0.68
            box_minmax_bm(bm, -hx, -hx + 0.50, py - pw * 0.5, py + pw * 0.5, z0, z1 - 0.16, mat_idx=0)
            box_minmax_bm(bm, hx - 0.50, hx, py - pw * 0.5, py + pw * 0.5, z0, z1 - 0.16, mat_idx=0)

        # Dunkle Fensterrahmen-Profile
        for i in range(10):
            cx = -hx + (i + 0.5) * (bx / 10.0)
            box_minmax_bm(bm, cx - 0.04, cx + 0.04, -hy + 0.36, -hy + 0.46, z_br, z_st, mat_idx=3)
            box_minmax_bm(bm, cx - 0.04, cx + 0.04, hy - 0.46, hy - 0.36, z_br, z_st, mat_idx=3)

    # Eingangs-Vordach auf -Y
    box_minmax_bm(bm, -4.2, 4.2, -hy - 2.6, -hy, 3.85, 4.18, mat_idx=3)
    for sx in (-3.6, 3.6):
        zylinder_bm(bm, sx, -hy - 2.2, 2.0, 0.14, 0.14, 3.9, seg=10, mat_idx=3)

    # 6. Geschoss als zurückgesetztes Staffelgeschoss mit Dachterrasse & Glasgeländer
    z5 = eg_h + 4 * og_h  # 18.80 m
    z6 = z5 + 3.85        # 22.65 m
    # Kies-/Terrassenfläche
    box_minmax_bm(bm, -hx + 0.2, hx - 0.2, -hy + 0.2, hy - 0.2, z5 + 0.02, z5 + 0.22, mat_idx=4)
    # Glasbrüstung rund um Dachterrasse
    box_minmax_bm(bm, -hx + 0.15, hx - 0.15, -hy + 0.12, -hy + 0.20, z5 + 0.22, z5 + 1.25, mat_idx=5)
    box_minmax_bm(bm, -hx + 0.15, hx - 0.15, hy - 0.20, hy - 0.12, z5 + 0.22, z5 + 1.25, mat_idx=5)
    box_minmax_bm(bm, -hx + 0.12, -hx + 0.20, -hy + 0.15, hy - 0.15, z5 + 0.22, z5 + 1.25, mat_idx=5)
    box_minmax_bm(bm, hx - 0.20, hx - 0.12, -hy + 0.15, hy - 0.15, z5 + 0.22, z5 + 1.25, mat_idx=5)
    # Staffelgeschoss-Körper (zurückgesetzt um 2,8 m)
    shx, shy = hx - 2.8, hy - 2.4
    box_minmax_bm(bm, -shx, shx, -shy, shy, z5 + 0.20, z6 - 0.45, mat_idx=1)
    box_minmax_bm(bm, -shx - 0.3, shx + 0.3, -shy - 0.3, shy + 0.3, z6 - 0.45, z6 + 0.35, mat_idx=2)
    box_minmax_bm(bm, -shx + 0.4, shx - 0.4, -shy + 0.4, shy - 0.4, z6 + 0.30, z6 + 0.42, mat_idx=4)
    for px in range(-10, 11, 2):
        box_minmax_bm(bm, px - 0.06, px + 0.06, -shy - 0.04, -shy + 0.08, z5 + 0.20, z6 - 0.45, mat_idx=3)
        box_minmax_bm(bm, px - 0.06, px + 0.06, shy - 0.08, shy + 0.04, z5 + 0.20, z6 - 0.45, mat_idx=3)
    # Technikbox oben
    box_minmax_bm(bm, -4.5, 4.5, -2.5, 2.5, z6 + 0.38, z6 + 1.45, mat_idx=3)

    neues_mesh_objekt(
        'buero_2_gebaeude', bm, col,
        materialien=[mats['klinker_rotbraun'], mats['glas_dunkel'], mats['beton_sicht'],
                     mats['alu_dunkel'], mats['kies_dach'], mats['glas_klar']],
        bevel=0.03, bevel_seg=1,
    )
    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


def baue_buero_3(mats):
    """Büro 3: 8 Geschosse (~24×20 m, H ~31,4 m), helle vertikale Lamellen-Fassade (instanziert)."""
    col = stelle_sammlung_bereit('buero_3')
    bx, by = 24.0, 20.0
    hx, hy = bx * 0.5, by * 0.5
    lobby_h = 5.2
    og_h = 3.6
    gesamt_h = lobby_h + 7 * og_h  # 30.4 m

    bm = bmesh.new()
    # Sockelplatte
    box_minmax_bm(bm, -hx - 0.3, hx + 0.3, -hy - 0.3, hy + 0.3, 0.0, 0.30, mat_idx=3)
    # Zurückgesetzte doppelhohe Glas-Lobby im EG (Z = 0,3..5,2 m)
    box_minmax_bm(bm, -hx + 1.2, hx - 1.2, -hy + 1.2, hy - 1.2, 0.30, lobby_h, mat_idx=1)
    # 12 weiße Lobby-Stützen umlaufend
    for sx in (-hx + 0.5, -hx * 0.5, 0.0, hx * 0.5, hx - 0.5):
        box_minmax_bm(bm, sx - 0.32, sx + 0.32, -hy + 0.15, -hy + 0.80, 0.30, lobby_h, mat_idx=0)
        box_minmax_bm(bm, sx - 0.32, sx + 0.32, hy - 0.80, hy - 0.15, 0.30, lobby_h, mat_idx=0)
    for sy in (-hy * 0.45, 0.0, hy * 0.45):
        box_minmax_bm(bm, -hx + 0.15, -hx + 0.80, sy - 0.32, sy + 0.32, 0.30, lobby_h, mat_idx=0)
        box_minmax_bm(bm, hx - 0.80, hx - 0.15, sy - 0.32, sy + 0.32, 0.30, lobby_h, mat_idx=0)
    # Markantes weißes Eingangs-Vordach an -Y
    box_minmax_bm(bm, -5.5, 5.5, -hy - 3.6, -hy + 0.2, 4.65, 5.20, mat_idx=0)

    # Obergeschosse 2–8: dunkel verglaster Kern + helle horizontale Geschossbänder
    box_minmax_bm(bm, -hx + 0.35, hx - 0.35, -hy + 0.35, hy - 0.35, lobby_h, gesamt_h, mat_idx=1)
    for g in range(8):
        z_band = lobby_h + g * og_h
        box_minmax_bm(bm, -hx - 0.08, hx + 0.08, -hy - 0.08, hy + 0.08, z_band - 0.22, z_band + 0.22, mat_idx=0)

    # Dachkrone / Technik-Sichtschutz (30,4..32,2 m)
    box_minmax_bm(bm, -hx + 0.3, hx - 0.3, -hy + 0.3, hy - 0.3, gesamt_h + 0.15, gesamt_h + 0.30, mat_idx=4)
    box_minmax_bm(bm, -hx + 1.4, hx - 1.4, -hy + 1.4, hy - 1.4, gesamt_h + 0.25, gesamt_h + 2.05, mat_idx=2)

    neues_mesh_objekt(
        'buero_3_kern', bm, col,
        materialien=[mats['alu_weiss'], mats['glas_dunkel'], mats['alu_silber'],
                     mats['beton_sicht'], mats['kies_dach']],
        bevel=0.025, bevel_seg=1,
    )

    # Instanzierte helle vertikale Sonnenschutz-Lamellen rund um alle 4 Fassaden (Z = 5,2..30,6 m)
    lam_h = gesamt_h - lobby_h + 0.4
    bm_lam = bmesh.new()
    box_minmax_bm(bm_lam, -0.07, 0.07, -0.30, 0.30, 0.0, lam_h, mat_idx=0)
    lam_master = neues_mesh_objekt(
        'buero_3_lamelle_00', bm_lam, col,
        materialien=[mats['alu_weiss']],
        loc=(-hx + 0.8, -hy - 0.12, lobby_h),
        bevel=0.012, bevel_seg=1,
    )

    l_idx = 1
    # Süd- und Nordfassade (alle 1,20 m)
    n_x = 20
    for i in range(n_x):
        lx = -hx + 0.8 + i * ((bx - 1.6) / (n_x - 1))
        if i > 0:
            instanz(f'buero_3_lamelle_{l_idx:03d}', lam_master, col, loc=(lx, -hy - 0.12, lobby_h))
            l_idx += 1
        instanz(f'buero_3_lamelle_{l_idx:03d}', lam_master, col, loc=(lx, hy + 0.12, lobby_h))
        l_idx += 1
    # West- und Ostfassade (um 90° gedreht)
    n_y = 16
    for j in range(n_y):
        ly = -hy + 0.8 + j * ((by - 1.6) / (n_y - 1))
        instanz(f'buero_3_lamelle_{l_idx:03d}', lam_master, col,
                loc=(-hx - 0.12, ly, lobby_h), rot=(0, 0, math.pi / 2))
        l_idx += 1
        instanz(f'buero_3_lamelle_{l_idx:03d}', lam_master, col,
                loc=(hx + 0.12, ly, lobby_h), rot=(0, 0, math.pi / 2))
        l_idx += 1

    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


# ---------- 5. Logistikzentrum ----------
def baue_logistik(mats):
    """Logistikzentrum: Hochregallager (60×30×40 m, „LOGISTIK“) + Versandhalle mit 10 Andocktoren + Lkw-Hof."""
    col = stelle_sammlung_bereit('logistik')

    # Layout (vor Zentrierung):
    #   Hochregallager: X = -30..+30 (60 m), Y = +4..+34 (30 m), Z = 0..40.0 m
    #   Versandhalle:   X = -30..+30 (60 m), Y = -14..+4 (18 m), Z = 0..10.6 m
    #   Lkw-Hof:        X = -34..+34 (68 m), Y = -34..-14 (20 m) (+ Randumfahrt)

    # --- A. Hochregallager (exakt 60 × 30 × 40 m) ---
    bm_hrl = bmesh.new()
    # Sockel aus Sichtbeton (0..1,4 m)
    box_minmax_bm(bm_hrl, -30.1, 30.1, 3.9, 34.1, 0.0, 1.4, mat_idx=2)
    # Hauptkörper helle Sandwich-Fassade (1,4..40,0 m)
    box_minmax_bm(bm_hrl, -30.0, 30.0, 4.0, 34.0, 1.4, 39.7, mat_idx=0)
    # Feine vertikale Fassaden-Lisenen / Dehnfugen für architektonische Maßstäblichkeit
    for lx in range(-27, 28, 6):
        box_minmax_bm(bm_hrl, lx - 0.08, lx + 0.08, 3.90, 4.05, 1.4, 39.7, mat_idx=1)
        box_minmax_bm(bm_hrl, lx - 0.08, lx + 0.08, 33.95, 34.10, 1.4, 39.7, mat_idx=1)
    for ly in (9.0, 14.0, 19.0, 24.0, 29.0):
        box_minmax_bm(bm_hrl, -30.10, -29.95, ly - 0.08, ly + 0.08, 1.4, 39.7, mat_idx=1)
        box_minmax_bm(bm_hrl, 29.95, 30.10, ly - 0.08, ly + 0.08, 1.4, 39.7, mat_idx=1)
    # Dunkles Attika-Band oben (38,4..40,0 m) + neutraler hellgrauer/anthraziter Streifen
    box_minmax_bm(bm_hrl, -30.15, 30.15, 3.85, 34.15, 38.6, 40.0, mat_idx=3)
    box_minmax_bm(bm_hrl, -30.18, 30.18, 3.82, 34.18, 37.8, 38.25, mat_idx=1)
    # Dachkies + Rauchabzüge (RWA) auf 40 m Dach
    box_minmax_bm(bm_hrl, -29.4, 29.4, 4.6, 33.4, 39.85, 40.02, mat_idx=4)
    for rx in (-20.0, -7.0, 7.0, 20.0):
        for ry in (12.0, 26.0):
            box_minmax_bm(bm_hrl, rx - 1.8, rx + 1.8, ry - 1.4, ry + 1.4, 39.95, 40.45, mat_idx=1)
    # Fluchttreppenturm an der Ostseite
    box_minmax_bm(bm_hrl, 30.0, 32.8, 16.0, 22.0, 0.0, 38.6, mat_idx=1)

    neues_mesh_objekt(
        'logistik_hochregallager', bm_hrl, col,
        materialien=[mats['sandwich_hell'], mats['alu_silber'], mats['beton_sicht'],
                     mats['alu_dunkel'], mats['kies_dach']],
        bevel=0.04, bevel_seg=1,
    )

    # Neutraler 3D-Schriftzug „LOGISTIK“ an der oberen Südfront (-Y) des Hochregallagers (KEIN Fremdlogo)
    _erstelle_text_3d(
        'logistik_schriftzug', 'LOGISTIK', col, mats['alu_dunkel'],
        groesse=4.2, tiefe=0.18, loc=(0.0, 3.82, 33.2), rot=(math.pi / 2, 0.0, 0.0),
    )

    # --- B. Versandhalle (60 × 18 × 10,6 m) + 2-geschossiges Dispo-Büro West ---
    bm_vh = bmesh.new()
    # Betonsockel / Laderampenwand (0..1,25 m)
    box_minmax_bm(bm_vh, -30.0, 30.0, -14.0, 4.0, 0.0, 1.25, mat_idx=2)
    # Hallenkörper (1,25..10,6 m)
    box_minmax_bm(bm_vh, -30.0, 30.0, -14.0, 4.0, 1.25, 10.4, mat_idx=0)
    # Umlaufende dunkle Attika & Kiesdach
    box_minmax_bm(bm_vh, -30.12, 30.12, -14.12, 4.05, 10.1, 10.75, mat_idx=3)
    box_minmax_bm(bm_vh, -29.5, 29.5, -13.5, 3.5, 10.55, 10.68, mat_idx=4)
    # Durchgehendes Lichtband über den Andocktoren (Z = 7,2..9,0 m)
    box_minmax_bm(bm_vh, -20.0, 28.5, -14.06, -13.92, 7.2, 8.95, mat_idx=5)
    # Durchgehendes Wetterschutzdach über den 10 Toren (Z = 4,9..5,3 m)
    box_minmax_bm(bm_vh, -19.5, 29.0, -16.8, -14.0, 4.85, 5.25, mat_idx=1)
    # Dispo-/Verwaltungsecke auf Westseite der Versandhalle (X = -30..-20, 2-geschossig verglast)
    box_minmax_bm(bm_vh, -30.15, -20.2, -14.18, -13.85, 0.4, 3.8, mat_idx=5)
    box_minmax_bm(bm_vh, -30.15, -20.2, -14.18, -13.85, 4.8, 8.2, mat_idx=5)
    for dx in (-29.5, -27.0, -24.5, -22.0, -20.2):
        box_minmax_bm(bm_vh, dx - 0.14, dx + 0.14, -14.24, -13.85, 0.3, 8.5, mat_idx=3)
    # Dach-Lichtbänder auf Versandhalle
    for rx in (-15.0, 0.0, 15.0):
        box_minmax_bm(bm_vh, rx - 5.5, rx + 5.5, -7.2, -3.6, 10.65, 11.25, mat_idx=5)

    neues_mesh_objekt(
        'logistik_versandhalle', bm_vh, col,
        materialien=[mats['putz_hellgrau'], mats['alu_silber'], mats['beton_sicht'],
                     mats['alu_dunkel'], mats['kies_dach'], mats['glas_fassade']],
        bevel=0.03, bevel_seg=1,
    )

    # --- C. 10 instanzierte Andocktore (Torabdichtung, Sektionaltor, Rammpuffer, Einfahrhilfen) ---
    bm_tor = bmesh.new()
    # Sektionaltor (B 2,8 × H 3,1 m, ab Rampenhöhe Z = 1,2 m)
    box_minmax_bm(bm_tor, -1.40, 1.40, -0.08, 0.08, 1.22, 4.30, mat_idx=0)
    # Horizontale Sektionsfugen im Torblatt
    for tz in (1.75, 2.28, 2.81, 3.34, 3.87):
        box_minmax_bm(bm_tor, -1.40, 1.40, -0.10, -0.06, tz, tz + 0.03, mat_idx=1)
    # Schwarze Gummi-Torabdichtung (Dock Shelter) um das Tor herum (ragt nach -Y vor)
    box_minmax_bm(bm_tor, -1.78, -1.36, -0.78, 0.0, 1.15, 4.58, mat_idx=2)   # linkes Polster
    box_minmax_bm(bm_tor, 1.36, 1.78, -0.78, 0.0, 1.15, 4.58, mat_idx=2)     # rechtes Polster
    box_minmax_bm(bm_tor, -1.78, 1.78, -0.78, 0.0, 4.22, 4.65, mat_idx=2)    # oberer Lappen
    # Gelb-schwarze Sicherheitsstreifen an der Torabdichtung
    for sx in (-1.58, 1.58):
        box_minmax_bm(bm_tor, sx - 0.06, sx + 0.06, -0.81, -0.77, 1.50, 3.90, mat_idx=3)
    # 2 schwere Gummi-Rammpuffer auf Rampenhöhe
    for sx in (-1.22, 1.22):
        box_minmax_bm(bm_tor, sx - 0.16, sx + 0.16, -0.28, 0.0, 0.92, 1.38, mat_idx=2)
    # Gelbe Stahl-Einfahrhilfen (Radabweiser) auf dem Hofboden (Z = 0,06..0,38 m)
    for sx in (-1.55, 1.55):
        box_minmax_bm(bm_tor, sx - 0.10, sx + 0.10, -3.6, -0.35, 0.06, 0.34, mat_idx=3)
        zylinder_bm(bm_tor, sx, -3.6, 0.20, 0.10, 0.10, 0.28, seg=10, mat_idx=3)
    # Grüne Tor-Ampel über dem Tor
    box_minmax_bm(bm_tor, 1.85, 2.05, -0.18, 0.0, 4.25, 4.58, mat_idx=1)
    box_minmax_bm(bm_tor, 1.89, 2.01, -0.21, -0.17, 4.34, 4.48, mat_idx=4)

    tor_xs = [-17.2 + i * 4.8 for i in range(10)]   # 10 Tore gleichmäßig über X = -17.2 .. +26.0
    tor_master = neues_mesh_objekt(
        'logistik_andocktor_01', bm_tor, col,
        materialien=[mats['alu_silber'], mats['alu_dunkel'], mats['gummi_schwarz'],
                     mats['warn_gelb'], mats['emissiv_gruen']],
        loc=(tor_xs[0], -14.0, 0.0),
        bevel=0.012, bevel_seg=1,
    )
    for i, tx in enumerate(tor_xs[1:], start=2):
        instanz(f'logistik_andocktor_{i:02d}', tor_master, col, loc=(tx, -14.0, 0.0))

    # --- D. Lkw-Hof (Beton-/Asphaltfläche + 10 weiße Spurmarkierungen + gelber Fußweg) ---
    bm_hof = bmesh.new()
    # Asphalt-/Betonplatte rund um Gebäude & großer Rangierhof vorn (-Y)
    box_minmax_bm(bm_hof, -34.0, 34.0, -34.0, 35.5, 0.0, 0.06, mat_idx=0)
    # Hellerer Betonstreifen direkt vor den Laderampen (Lkw-Aufstellfläche)
    box_minmax_bm(bm_hof, -21.0, 30.0, -28.0, -14.0, 0.055, 0.072, mat_idx=1)
    # Weiße Trennlinien für alle 10 Lkw-Andockspuren
    for i in range(11):
        lx = -19.6 + i * 4.8
        box_minmax_bm(bm_hof, lx - 0.09, lx + 0.09, -27.5, -14.3, 0.070, 0.082, mat_idx=2)
    # Gelber Sicherheits-Fußweg zum Dispo-Büro
    box_minmax_bm(bm_hof, -32.5, -20.5, -16.8, -15.3, 0.058, 0.078, mat_idx=3)
    # Umlaufender Bordstein
    box_minmax_bm(bm_hof, -34.2, 34.2, -34.2, -33.8, 0.0, 0.16, mat_idx=1)
    box_minmax_bm(bm_hof, -34.2, -33.8, -34.2, 35.7, 0.0, 0.16, mat_idx=1)
    box_minmax_bm(bm_hof, 33.8, 34.2, -34.2, 35.7, 0.0, 0.16, mat_idx=1)
    box_minmax_bm(bm_hof, -34.2, 34.2, 35.3, 35.7, 0.0, 0.16, mat_idx=1)

    neues_mesh_objekt(
        'logistik_lkw_hof', bm_hof, col,
        materialien=[mats['asphalt'], mats['beton_sicht'], mats['fahrbahn_weiss'], mats['warn_gelb']],
        bevel=0.015, bevel_seg=1,
    )

    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


def baue_alle_grossgebaeude(mats):
    """Erstellt Klinik, Büros 1–3 und Logistikzentrum."""
    baue_klinik(mats)
    baue_buero_1(mats)
    baue_buero_2(mats)
    baue_buero_3(mats)
    baue_logistik(mats)
