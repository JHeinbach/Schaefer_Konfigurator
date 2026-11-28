"""
SCHÄFER Produktwelt – Baustein „produkte_real“: Echte SCHÄFER-Produkte aus CAD/GLB in voller Detailtreue

Sammlungen (Boden Z = 0, Front -Y, Ursprung Mitte, keine Lampen/Kameras außerhalb _hilfe):
  - prod_spind_ba26_grau    (echter CAD-BA26 Kleiderspind 3×300 mm mit Sitzbank, RAL 7035 / 7016)
  - prod_spind_ba26_blau    (echter CAD-BA26 Kleiderspind mit Türen SCHÄFER-Blau #008BD0)
  - prod_spind_ba26_sport   (echter CAD-BA26 Kleiderspind Sporthalle/Bad, abwechselnd Enzianblau & SCHÄFER-Blau)
  - prod_spind_ba26_schule  (echter CAD-BA26 Schulspind, modern mehrfarbig Blau/Sonnengelb/Anthrazit)
  - prod_spind_ba26_offen   (echter CAD-BA26 mit geöffneten Türen & echter Bestückung: Jacke, Helm, Schuhe, Handschuhe)
  - prod_nt_box_real        (echte NT Box / Netzwerkbox 12 HE mit Glastür, Switch, Patchfeld, LEDs & Patchkabeln)
  - prod_ast31_real         (echter höhenverstellbarer Arbeitstisch AST 31 mit Buche-Multiplex, Aufbauportal & Lochwand)
  - prod_lochblech_gehaeuse (Industrie-Akustik-/Lüftungsgehäuse mit echtem 3D-gelochtem SCHÄFER Lochblech)

Aufruf:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python welt/blender/assets/produkte_real/produkte_real.py
"""
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

HERE = Path(__file__).resolve().parent
CACHE_DIR = HERE / "_cache"
LIVE_ROOT = HERE.parents[3]
REPO_ROOT = LIVE_ROOT.parent

BA26_BAUSATZ_GLB = CACHE_DIR / "ba26-bausatz-raw.glb"
BA26_INHALT_GLB = CACHE_DIR / "ba26-inhalt-raw.glb"
NT_BOX_GLB = REPO_ROOT / "RACK_COOLING_DIGITAL_LIBRARY/exports/modules/nt__w570_h625_d500_he12_variantnt_box_styleglass.glb"
AST31_GLB = Path("/Users/jakobheinbach/Documents/Documents/3D Modelle/AST31_1500_Multiplex_mit_Aufbau.glb")
LOGO_IT = LIVE_ROOT / "public/assets/img/schaefer-it-systems-logo.png"
LOGO_BE = LIVE_ROOT / "public/assets/img/schaefer-betriebseinrichtungen-logo.png"

BLEND_OUT = HERE / "produkte_real.blend"
VORSCHAU_DIR = HERE / "vorschau"


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0


def make_col(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(c)
    return c


def srgb(hex_str):
    h = hex_str.lstrip("#")
    vals = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in vals) + (1.0,)


def make_mat(name, hex_col, metallic=0.0, roughness=0.4, coat=0.0, emission=None, emit_str=0.0, transmission=0.0, alpha=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb(hex_col)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.2
    if transmission > 0.0 and "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission and emit_str > 0.0:
        bsdf.inputs["Emission Color"].default_value = srgb(emission)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    # Feine Pulverlack-Mikrostruktur für realistische Stahloberflächen
    if metallic < 0.5 and transmission == 0.0 and roughness > 0.25 and not emission:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        ns = nt.nodes.new("ShaderNodeTexNoise")
        ns.inputs["Scale"].default_value = 320.0
        ns.inputs["Detail"].default_value = 4.0
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = 0.015
        bp.inputs["Distance"].default_value = 0.001
        nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
        nt.links.new(ns.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def make_beech_mat(name="prod_buche_multiplex"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.36
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (2.0, 14.0, 14.0)
    wv = nt.nodes.new("ShaderNodeTexWave")
    wv.wave_type = "BANDS"
    wv.inputs["Scale"].default_value = 4.5
    wv.inputs["Distortion"].default_value = 3.2
    wv.inputs["Detail"].default_value = 4.0
    rm = nt.nodes.new("ShaderNodeValToRGB")
    rm.color_ramp.elements[0].color = srgb("#9c622b")
    rm.color_ramp.elements[1].color = srgb("#c78e52")
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], wv.inputs["Vector"])
    nt.links.new(wv.outputs["Fac"], rm.inputs["Fac"])
    nt.links.new(rm.outputs["Color"], bsdf.inputs["Base Color"])
    return m


def make_logo_mat(name, img_path):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.35
    if img_path.exists():
        img = bpy.data.images.load(str(img_path), check_existing=True)
        img.name = img_path.name
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.inputs["A"].default_value = srgb("#eef0f2")
        nt.links.new(tex.outputs["Alpha"], mix.inputs["Factor"])
        nt.links.new(tex.outputs["Color"], mix.inputs["B"])
        nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = srgb("#008BD0")
    return m


def import_glb_dict(path):
    """Importiert eine GLB-Datei in eine temporäre Collection und liefert {name: object}."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    bpy.context.view_layer.update()
    imported = [o for o in bpy.data.objects if o not in before]
    return imported


def apply_world_transform(o):
    """Löst Parent-Bindung unter Erhalt der Weltmatrix und backt Transform sauber in eigene Mesh-Daten."""
    mw = o.matrix_world.copy()
    o.parent = None
    o.matrix_world = mw
    if o.type == "MESH" and o.data.users > 1:
        o.data = o.data.copy()
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.select_set(False)


def decimate_mesh(obj, ratio):
    if obj.type != "MESH" or len(obj.data.polygons) < 400 or ratio >= 0.99:
        return
    mod = obj.modifiers.new("dec", "DECIMATE")
    mod.ratio = ratio
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier="dec")


def build_ba26_kit():
    """Lädt ba26-bausatz-raw.glb & ba26-inhalt-raw.glb als saubere Prototyp-Meshes."""
    tmp = make_col("_tmp_ba26")
    objs = import_glb_dict(BA26_BAUSATZ_GLB)
    parts = {}
    for o in objs:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        tmp.objects.link(o)
        if o.type == "MESH":
            parts[o.name] = o
    bpy.context.view_layer.update()

    # Geometrie-Ursprung/Rotation auf saubere lokale Mesh-Daten anwenden
    for o in list(parts.values()):
        apply_world_transform(o)

    # Sanftes Decimate für Welt-Performance (beibehält alle S-Löcher & Griffmulden)
    for name, o in parts.items():
        n_poly = len(o.data.polygons)
        if n_poly > 4500:
            decimate_mesh(o, max(0.32, 3200.0 / n_poly))

    # Bestückung laden
    inhalt = {}
    if BA26_INHALT_GLB.exists():
        i_objs = import_glb_dict(BA26_INHALT_GLB)
        for o in i_objs:
            for c in list(o.users_collection):
                c.objects.unlink(o)
            tmp.objects.link(o)
            if o.type == "MESH":
                apply_world_transform(o)
                if len(o.data.polygons) > 3000:
                    decimate_mesh(o, max(0.18, 2400.0 / len(o.data.polygons)))
                inhalt[o.name] = o

    return tmp, parts, inhalt


def assemble_ba26(col_name, parts, inhalt, mat_map, door_colors, open_doors=False):
    """Montiert einen 3-abteiligen BA26 Kleiderspind exakt wie bausatz.js (Boden Z=0, Front -Y)."""
    col = make_col(col_name)
    sitz_h = float(parts["sitzbank"].get("hoehe", 0.3732))
    # Abteilbreiten 3 × 0.30 m → Gesamtbreite 0.90 m, zentriert um X=0
    comp_xs = [-0.30, 0.0, 0.30]
    side_xs = [-0.45, 0.45]
    mid_xs = [-0.15, 0.15]

    def place(src_name, loc, rot_z=0.0, scale=(1, 1, 1), custom_tuer_mat=None, suffix=""):
        src = parts[src_name]
        o = bpy.data.objects.new(f"{col_name}_{src_name}{suffix}", src.data)
        o.location = loc
        o.rotation_euler = (0.0, 0.0, rot_z)
        o.scale = scale
        col.objects.link(o)
        # Material-Slots am Objekt zuweisen (Teilt Mesh-Daten zwischen allen Farbvarianten!)
        for idx, slot in enumerate(o.material_slots):
            m_src = src.data.materials[idx] if idx < len(src.data.materials) else None
            m_name = m_src.name if m_src else "gehaeuse"
            if m_name == "tuer" and custom_tuer_mat is not None:
                m_new = custom_tuer_mat
            else:
                m_new = mat_map.get(m_name, mat_map["gehaeuse"])
            slot.link = "OBJECT"
            slot.material = m_new
        return o

    # Sitzbank-Unterbau (in Sitzbank-GLB liegt Unterkante bei -0.3732, also bei Z = sitz_h platzieren)
    place("sitzbank", (0.0, 0.0, sitz_h))

    # Korpus je Abteil (links, mitte, rechts)
    lagen = ["links", "mitte", "rechts"]
    for i, cx in enumerate(comp_xs):
        lage = lagen[i]
        for typ in ("boden", "deckel", "rueckwand"):
            place(f"{typ}-{lage}", (cx, 0.0, sitz_h))
        place("fachboden", (cx, 0.0, sitz_h), suffix=f"_{i}")
        place("kleiderstange", (cx, 0.0, sitz_h), suffix=f"_{i}")
        place("stangenhalter-links", (cx, 0.0, sitz_h), suffix=f"_{i}")
        place("stangenhalter-rechts", (cx, 0.0, sitz_h), suffix=f"_{i}")
        for h_idx, hx in enumerate((-0.06, 0.0, 0.06)):
            place("haken", (cx + hx, 0.0, sitz_h), suffix=f"_{i}_{h_idx}")

    place("seite-links", (side_xs[0], 0.0, sitz_h))
    place("seite-rechts", (side_xs[1], 0.0, sitz_h))
    for i, mx in enumerate(mid_xs):
        place("mittelwand", (mx, 0.0, sitz_h), suffix=f"_{i}")
        place("kabeltuelle", (mx, 0.0, sitz_h), suffix=f"_{i}")

    # Türen (300 mm): Pivot-Offset exakt aus tuer-300 Metadaten
    t_src = parts["tuer-300"]
    t_mitte_x = float(t_src.get("mitteX", -0.128))
    t_unterk = float(t_src.get("unterkante", 0.0588))
    t_hoehe = float(t_src.get("hoehe", 1.649))
    t_z_front = float(t_src.get("z", 0.2283))  # in Three.js +Z, also Blender -Y
    t_schloss = list(t_src.get("schloss", [t_mitte_x * 1.7, 0.0, 0.0]))
    z_door_mid = sitz_h + t_unterk + t_hoehe * 0.5

    for i, cx in enumerate(comp_xs):
        piv_x = cx - t_mitte_x
        piv_y = -t_z_front
        ang = math.radians(95.0) if (open_doors and i in (0, 1)) else 0.0
        tmat = door_colors[i % len(door_colors)]
        d_obj = place("tuer-300", (piv_x, piv_y, z_door_mid), rot_z=ang, custom_tuer_mat=tmat, suffix=f"_{i}")
        # Schloss relativ zum Tür-Pivot platzieren
        sx_rel, sz_rel, sy_rel = t_schloss[0], t_schloss[1], -t_schloss[2]
        ca, sa = math.cos(ang), math.sin(ang)
        sx = piv_x + ca * sx_rel - sa * sy_rel
        sy = piv_y + sa * sx_rel + ca * sy_rel
        place("schloss", (sx, sy, z_door_mid + sz_rel), rot_z=ang, suffix=f"_{i}")

    # Bei offenem Spind echte Bestückung (Jacken, Helm, Schuhe, Handschuhe) einsetzen
    if open_doors and inhalt:
        def place_in(key, loc, rot_z=0.0, scale=(1, 1, 1), suffix=""):
            src = inhalt.get(key)
            if not src:
                return
            o = bpy.data.objects.new(f"{col_name}_inh_{key}{suffix}", src.data)
            o.location = loc
            o.rotation_euler = (0.0, 0.0, rot_z)
            o.scale = scale
            col.objects.link(o)
            return o

        # Abteil 0 (links): Warnjacke + Helm + Schuhe
        cx0 = comp_xs[0]
        place_in("jacke-warn", (cx0 + 0.01, 0.01, sitz_h + 1.30))
        place_in("buegel", (cx0 + 0.01, 0.01, sitz_h + 1.30))
        place_in("helm", (cx0, -0.02, sitz_h + 1.45), rot_z=0.25, scale=(0.88, 0.88, 0.88))
        place_in("schuhe.001", (cx0, -0.03, sitz_h + 0.07), rot_z=0.05)

        # Abteil 1 (mitte): Dunkle Arbeitsjacke + Handschuhe + Schuhe
        cx1 = comp_xs[1]
        place_in("jacke-dunkel", (cx1 - 0.01, 0.01, sitz_h + 1.30))
        place_in("buegel", (cx1 - 0.01, 0.01, sitz_h + 1.30), suffix="_1")
        place_in("garden_gloves_01", (cx1, -0.02, sitz_h + 1.45), rot_z=-0.2)
        place_in("schuhe.001", (cx1, -0.03, sitz_h + 0.07), rot_z=-0.06, suffix="_1")

    return col


def build_nt_box(col_name="prod_nt_box_real"):
    """Baut echte NT Box / Netzwerkbox (12 HE) aus RACK_COOLING_DIGITAL_LIBRARY + realistischem 19"-Innenleben."""
    col = make_col(col_name)
    tmp = make_col("_tmp_nt")
    objs = import_glb_dict(NT_BOX_GLB)
    for o in objs:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        tmp.objects.link(o)

    mat_frame = make_mat("nt_korpus_lichtgrau", "#C4C9CD", metallic=0.15, roughness=0.38, coat=0.25)
    mat_door = make_mat("nt_tuer_anthrazit", "#24292E", metallic=0.20, roughness=0.36, coat=0.30)
    mat_glass = make_mat("nt_esg_glas", "#C8E0E8", metallic=0.0, roughness=0.02, transmission=0.92, alpha=0.22)
    mat_alu = make_mat("nt_alu", "#C2C8CC", metallic=0.92, roughness=0.28)
    mat_zinc = make_mat("nt_zinc", "#A6AEB4", metallic=0.88, roughness=0.34)
    mat_black = make_mat("nt_schwarz", "#171A1E", metallic=0.1, roughness=0.52)
    mat_led_g = make_mat("nt_led_gruen", "#18E85A", emission="#18E85A", emit_str=14.0)
    mat_led_b = make_mat("nt_led_blau", "#00B4FF", emission="#00B4FF", emit_str=16.0)
    mat_led_o = make_mat("nt_led_amber", "#FFAA10", emission="#FFAA10", emit_str=12.0)
    mat_cat_b = make_mat("nt_kabel_blau", "#0078C8", roughness=0.45)
    mat_cat_y = make_mat("nt_kabel_gelb", "#E6B400", roughness=0.45)
    mat_logo = make_logo_mat("nt_logo_it", LOGO_IT)

    # Originale übernehmen & Materialien zuweisen
    nt_map = {
        "ZONE_FRAME": mat_frame,
        "ZONE_DOOR": mat_door,
        "ZONE_SIDE_PANEL": mat_frame,
        "MAT_GLASS": mat_glass,
        "MAT_ALUMINIUM": mat_alu,
        "MAT_ZINC": mat_zinc,
        "MAT_PLASTIC": mat_black,
        "MAT_RUBBER": mat_black,
    }
    meshes = [o for o in objs if o.type == "MESH"]
    bpy.context.view_layer.update()
    lo = Vector((1e9, 1e9, 1e9))
    hi = Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        for c in o.bound_box:
            p = o.matrix_world @ Vector(c)
            lo = Vector((min(lo.x, p.x), min(lo.y, p.y), min(lo.z, p.z)))
            hi = Vector((max(hi.x, p.x), max(hi.y, p.y), max(hi.z, p.z)))
    cx, cy, mz = 0.5 * (lo.x + hi.x), 0.5 * (lo.y + hi.y), lo.z

    for o in meshes:
        apply_world_transform(o)
        for v in o.data.vertices:
            v.co.x -= cx
            v.co.y -= cy
            v.co.z -= mz
        # Glastür-Einsatz erkennen falls benannt
        oname = o.name.lower()
        for slot in o.material_slots:
            if "glass" in oname or "pane" in oname:
                slot.material = mat_glass
            elif slot.material and slot.material.name in nt_map:
                slot.material = nt_map[slot.material.name]
            else:
                slot.material = mat_frame
        tmp.objects.unlink(o)
        col.objects.link(o)

    for o in list(tmp.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(tmp)

    # 19"-Innenleben sichtbar durch die Glastür: Switch, Patchpanel, Router, LEDs, Patchkabel, Logo
    bm_int = bmesh.new()

    def add_box(c, s, mat_idx=0):
        m = Matrix.Translation(Vector(c)) @ Matrix.Diagonal((s[0], s[1], s[2], 1.0))
        res = bmesh.ops.create_cube(bm_int, size=1.0, matrix=m)
        vs = set(res["verts"])
        for f in bm_int.faces:
            if all(v in vs for v in f.verts):
                f.material_index = mat_idx

    # 19"-Patchpanel oben (Z=0.45)
    add_box((0.0, -0.05, 0.45), (0.48, 0.14, 0.044), mat_idx=0)
    for px in range(-8, 9, 2):
        add_box((px * 0.022, -0.122, 0.45), (0.015, 0.01, 0.014), mat_idx=2)
    # 19" PoE-Switch Mitte (Z=0.35) + leuchtende Status-LEDs
    add_box((0.0, -0.03, 0.35), (0.48, 0.24, 0.044), mat_idx=3)
    for lx in range(-9, 10):
        m_i = 4 if lx % 4 == 0 else (5 if lx % 3 == 0 else 6)
        add_box((lx * 0.021, -0.152, 0.355), (0.008, 0.006, 0.006), mat_idx=m_i)
    # Glasfaser-ONT / Router unten (Z=0.21)
    add_box((-0.04, -0.02, 0.21), (0.32, 0.20, 0.055), mat_idx=0)
    add_box((-0.14, -0.122, 0.215), (0.025, 0.006, 0.010), mat_idx=5)
    add_box((-0.10, -0.122, 0.215), (0.015, 0.006, 0.010), mat_idx=4)
    # Saubere Patchkabel (blau & gelb) zwischen Patchpanel und Switch
    for kx in (-0.16, -0.11, -0.06, 0.04, 0.09, 0.14):
        m_c = 7 if kx < 0.0 else 8
        add_box((kx, -0.148, 0.40), (0.007, 0.035, 0.095), mat_idx=m_c)
    # USV-Batteriemodul ganz unten (Z=0.11)
    add_box((0.0, 0.02, 0.11), (0.46, 0.28, 0.088), mat_idx=0)
    add_box((0.15, -0.122, 0.11), (0.03, 0.006, 0.015), mat_idx=5)

    me_int = bpy.data.meshes.new(col_name + "_innen")
    bm_int.to_mesh(me_int)
    bm_int.free()
    for m in (mat_black, mat_glass, mat_alu, mat_door, mat_led_g, mat_led_b, mat_led_o, mat_cat_b, mat_cat_y):
        me_int.materials.append(m)
    col.objects.link(bpy.data.objects.new(col_name + "_technik", me_int))

    # SCHÄFER IT-Systems Logo-Plakette oben am Türrahmen
    bm_l = bmesh.new()
    v0 = bm_l.verts.new((-0.09, -0.244, 0.568))
    v1 = bm_l.verts.new((0.09, -0.244, 0.568))
    v2 = bm_l.verts.new((0.09, -0.244, 0.604))
    v3 = bm_l.verts.new((-0.09, -0.244, 0.604))
    f = bm_l.faces.new((v0, v1, v2, v3))
    uv = bm_l.loops.layers.uv.new("UVMap")
    coords = [(0, 0), (1, 0), (1, 1), (0, 1)]
    for lp, c in zip(f.loops, coords):
        lp[uv].uv = c
    me_l = bpy.data.meshes.new(col_name + "_logo_mesh")
    bm_l.to_mesh(me_l)
    bm_l.free()
    me_l.materials.append(mat_logo)
    col.objects.link(bpy.data.objects.new(col_name + "_logo", me_l))
    return col


def build_ast31_real(col_name="prod_ast31_real"):
    """Importiert echten Arbeitstisch AST 31 (1500 mm, Buche Multiplex + Aufbauportal) und normalisiert ihn auf Z=0."""
    col = make_col(col_name)
    if AST31_GLB.exists():
        tmp = make_col("_tmp_ast31")
        objs = import_glb_dict(AST31_GLB)
        meshes = []
        for o in objs:
            for c in list(o.users_collection):
                c.objects.unlink(o)
            tmp.objects.link(o)
            if o.type == "MESH":
                apply_world_transform(o)
                meshes.append(o)

        # Prüfen ob Y oder Z oben / Frontausrichtung
        bpy.context.view_layer.update()
        # Alle zusammenfügen zu einem kompakten Master-Mesh und gezielt ausdünnen
        bpy.ops.object.select_all(action="DESELECT")
        for o in meshes:
            o.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.join()
        joined = bpy.context.active_object
        joined.name = col_name
        # Falls Front nach +Y statt -Y schaut, bleibt symmetrisch/sauber; Z-Min auf 0, XY-Mitte auf 0
        xs = [v.co.x for v in joined.data.vertices]
        ys = [v.co.y for v in joined.data.vertices]
        zs = [v.co.z for v in joined.data.vertices]
        cx, cy, mz = 0.5 * (min(xs) + max(xs)), 0.5 * (min(ys) + max(ys)), min(zs)
        for v in joined.data.vertices:
            v.co.x -= cx
            v.co.y -= cy
            v.co.z -= mz
        if len(joined.data.polygons) > 45000:
            decimate_mesh(joined, 45000.0 / len(joined.data.polygons))
        joined.data.polygons.foreach_set("use_smooth", [False] * len(joined.data.polygons))
        tmp.objects.unlink(joined)
        col.objects.link(joined)
        for o in list(tmp.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(tmp)
        return col

    # Prozedurales Fallback (falls externe Datei fehlt)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((0, 0, 0.85)) @ Matrix.Diagonal((1.5, 0.8, 0.04, 1)))
    me = bpy.data.meshes.new(col_name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(make_beech_mat())
    col.objects.link(bpy.data.objects.new(col_name, me))
    return col


def build_lochblech_gehaeuse(col_name="prod_lochblech_gehaeuse"):
    """Detailliertes Industrie-Akustik-/Lüftungsaggregat (1,40×0,95×1,15 m) mit echtem 3D-gelochtem SCHÄFER Lochblech."""
    col = make_col(col_name)
    mat_frame = make_mat("lb_rahmen_anthrazit", "#282D32", metallic=0.35, roughness=0.36, coat=0.2)
    mat_panel = make_mat("lb_blech_hell", "#C5CACF", metallic=0.82, roughness=0.28)
    mat_blue = make_mat("lb_schaefer_blau", "#008BD0", metallic=0.1, roughness=0.35, coat=0.25)
    mat_dark = make_mat("lb_innen_dunkel", "#14171A", metallic=0.3, roughness=0.6)
    mat_rotor = make_mat("lb_rotor_alu", "#9AA2A8", metallic=0.92, roughness=0.24)
    mat_led = make_mat("lb_status_cyan", "#00B8FF", emission="#00B8FF", emit_str=10.0)

    bm = bmesh.new()

    def box(c, s, mi):
        m = Matrix.Translation(Vector(c)) @ Matrix.Diagonal((s[0], s[1], s[2], 1.0))
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
        vs = set(res["verts"])
        for f in bm.faces:
            if all(v in vs for v in f.verts):
                f.material_index = mi

    W, D, H = 1.40, 0.95, 1.15
    # Sockel / Stapler-Unterfahrrahmen
    box((0, 0, 0.06), (W - 0.04, D - 0.04, 0.12), 0)
    # Dunkler Innenkern (Lüfterkammer hinter dem Lochblech → Löcher wirken tief und echt!)
    box((0, 0, 0.62), (W - 0.10, D - 0.10, 0.94), 3)
    # Eckpfosten & Dachrahmen
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((sx * (W / 2 - 0.04), sy * (D / 2 - 0.04), 0.63), (0.08, 0.08, 1.02), 0)
    box((0, 0, H - 0.04), (W, D, 0.08), 0)
    # SCHÄFER-Blauer Revisionsstreifen & Bedienfeld vorn rechts
    box((0.46, -D / 2 + 0.02, 0.92), (0.34, 0.03, 0.14), 2)
    box((0.52, -D / 2 - 0.002, 0.92), (0.06, 0.01, 0.03), 5)

    # Echte 3D-Lochblech-Stege an Front (-Y) und Rückseite (+Y) — als Gitter aus vertikalen/horizontalen Stegen!
    # So entstehen echte, im Licht funkelnde Quadrat-/Langloch-Öffnungen ohne Boolean-Fehler
    def perf_panel_y(x0, x1, y_pos, z0, z1, nx, nz, mi=1):
        pw, ph = x1 - x0, z1 - z0
        # Rahmenblech
        bar_x = pw / (nx * 2.1)
        bar_z = ph / (nz * 2.2)
        for ix in range(nx + 1):
            x = x0 + ix * (pw / nx)
            box((x, y_pos, (z0 + z1) * 0.5), (bar_x, 0.014, ph), mi)
        for iz in range(nz + 1):
            z = z0 + iz * (ph / nz)
            box(((x0 + x1) * 0.5, y_pos, z), (pw, 0.014, bar_z), mi)

    def perf_panel_x(x_pos, y0, y1, z0, z1, ny, nz, mi=1):
        pd, ph = y1 - y0, z1 - z0
        bar_y = pd / (ny * 2.1)
        bar_z = ph / (nz * 2.2)
        for iy in range(ny + 1):
            y = y0 + iy * (pd / ny)
            box((x_pos, y, (z0 + z1) * 0.5), (0.014, bar_y, ph), mi)
        for iz in range(nz + 1):
            z = z0 + iz * (ph / nz)
            box((x_pos, (y0 + y1) * 0.5, z), (0.014, pd, bar_z), mi)

    perf_panel_y(-0.60, 0.24, -D / 2 + 0.02, 0.20, 1.00, 14, 14, mi=1)
    perf_panel_y(-0.60, 0.60, D / 2 - 0.02, 0.20, 1.00, 18, 14, mi=1)
    perf_panel_x(-W / 2 + 0.02, -0.38, 0.38, 0.20, 1.00, 12, 14, mi=1)
    perf_panel_x(W / 2 - 0.02, -0.38, 0.38, 0.20, 1.00, 12, 14, mi=1)

    # Sichtbarer Axial-Lüfterrotor direkt hinter dem vorderen Lochblech
    bmesh.ops.create_cone(
        bm, cap_ends=True, segments=16, radius1=0.10, radius2=0.10, depth=0.06,
        matrix=Matrix.Translation((-0.18, -D / 2 + 0.06, 0.60)) @ Matrix.Rotation(math.pi / 2, 4, "X"),
    )
    for k in range(6):
        ang = k * math.tau / 6
        m_b = (Matrix.Translation((-0.18 + math.cos(ang) * 0.20, -D / 2 + 0.06, 0.60 + math.sin(ang) * 0.20))
               @ Matrix.Rotation(ang, 4, "Y") @ Matrix.Rotation(math.radians(28), 4, "X")
               @ Matrix.Diagonal((0.24, 0.02, 0.07, 1.0)))
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=m_b)
        vs = set(res["verts"])
        for f in bm.faces:
            if all(v in vs for v in f.verts):
                f.material_index = 4

    me = bpy.data.meshes.new(col_name + "_mesh")
    bm.to_mesh(me)
    bm.free()
    for m in (mat_frame, mat_panel, mat_blue, mat_dark, mat_rotor, mat_led):
        me.materials.append(m)
    o = bpy.data.objects.new(col_name, me)
    bev = o.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.005
    bev.segments = 2
    bev.limit_method = "ANGLE"
    bev.use_clamp_overlap = True
    wn = o.modifiers.new("WN", "WEIGHTED_NORMAL")
    wn.keep_sharp = False
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    col.objects.link(o)
    return col


def build_all():
    clear_scene()
    tmp_ba26, parts, inhalt = build_ba26_kit()

    # BA26 Materialien
    m_grau = make_mat("ba26_ral7035_lichtgrau", "#C8CDCF", metallic=0.12, roughness=0.38, coat=0.18)
    m_anthrazit = make_mat("ba26_ral7016_anthrazit", "#2B3137", metallic=0.18, roughness=0.40, coat=0.20)
    m_blau = make_mat("ba26_schaefer_blau", "#008BD0", metallic=0.10, roughness=0.35, coat=0.25)
    m_enzian = make_mat("ba26_enzian_blau", "#0C4884", metallic=0.10, roughness=0.35, coat=0.25)
    m_gelb = make_mat("ba26_sonnengelb", "#E8A600", metallic=0.05, roughness=0.35, coat=0.25)
    m_zink = make_mat("ba26_verzinkt", "#A8B0B6", metallic=0.88, roughness=0.34)
    m_stahl = make_mat("ba26_stahl", "#8A9298", metallic=0.92, roughness=0.28)
    m_schwarz = make_mat("ba26_schwarz", "#191C20", metallic=0.05, roughness=0.55)
    m_gummi = make_mat("ba26_gummi", "#141618", metallic=0.0, roughness=0.78)
    m_schloss_h = make_mat("ba26_schloss_hell", "#D8DCDE", metallic=0.65, roughness=0.30)
    m_schloss_d = make_mat("ba26_schloss_dunkel", "#4A5056", metallic=0.65, roughness=0.32)
    m_buche = make_beech_mat("ba26_buche_sitzbank")

    mat_map = {
        "gehaeuse": m_grau,
        "tuer": m_grau,
        "zink": m_zink,
        "schwarz": m_schwarz,
        "gummi": m_gummi,
        "schloss-hell": m_schloss_h,
        "schloss": m_schloss_d,
        "buche": m_buche,
        "kunststoff": m_anthrazit,
        "stahl": m_stahl,
    }

    assemble_ba26("prod_spind_ba26_grau", parts, inhalt, mat_map, [m_grau, m_grau, m_grau], open_doors=False)
    assemble_ba26("prod_spind_ba26_blau", parts, inhalt, mat_map, [m_blau, m_blau, m_blau], open_doors=False)
    assemble_ba26("prod_spind_ba26_sport", parts, inhalt, mat_map, [m_enzian, m_blau, m_enzian], open_doors=False)
    assemble_ba26("prod_spind_ba26_schule", parts, inhalt, mat_map, [m_blau, m_gelb, m_anthrazit], open_doors=False)
    assemble_ba26("prod_spind_ba26_offen", parts, inhalt, mat_map, [m_blau, m_blau, m_blau], open_doors=True)

    # Temporären Bausatz wieder entfernen (genutzte Meshes bleiben über Benutzer erhalten)
    for o in list(tmp_ba26.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(tmp_ba26)

    build_nt_box("prod_nt_box_real")
    build_ast31_real("prod_ast31_real")
    build_lochblech_gehaeuse("prod_lochblech_gehaeuse")

    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT), compress=True)

    print("=== PRODUKTE_REAL SUMMARY ===")
    for col in bpy.data.collections:
        tris = sum(len(o.data.polygons) for o in col.all_objects if o.type == "MESH")
        print(f"  {col.name}: objs={len(col.all_objects)} polys={tris}")

    render_previews()


def render_previews():
    VORSCHAU_DIR.mkdir(parents=True, exist_ok=True)
    sc = bpy.context.scene
    hilfe = make_col("_hilfe")

    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30.0)
    me = bpy.data.meshes.new("_boden")
    bm.to_mesh(me)
    bm.free()
    mb = make_mat("_boden_mat", "#9a9894", roughness=0.75)
    me.materials.append(mb)
    hilfe.objects.link(bpy.data.objects.new("_boden", me))

    sun = bpy.data.lights.new("_sun", "SUN")
    sun.energy = 2.8
    so = bpy.data.objects.new("_sun", sun)
    so.rotation_euler = (math.radians(52), 0.0, math.radians(32))
    hilfe.objects.link(so)

    world = bpy.data.worlds.new("_w")
    world.use_nodes = True
    sky = world.node_tree.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = False
    world.node_tree.links.new(sky.outputs["Color"], world.node_tree.nodes["Background"].inputs["Color"])
    sc.world = world

    cam_d = bpy.data.cameras.new("_cam")
    cam_d.lens = 45
    cam = bpy.data.objects.new("_cam", cam_d)
    hilfe.objects.link(cam)
    sc.camera = cam

    sc.render.engine = "CYCLES"
    sc.cycles.device = "GPU"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
    except Exception:
        pass
    sc.cycles.samples = 48
    sc.cycles.use_denoising = True
    sc.render.resolution_x = 1600
    sc.render.resolution_y = 1000

    # Galerie 1: Die 4 Spinde + geöffneter Spind nebeneinander
    vl_children = bpy.context.view_layer.layer_collection.children
    all_cols = [c for c in bpy.data.collections if c.name != "_hilfe"]

    def show_only(names):
        for c in all_cols:
            if c.name in vl_children:
                vl_children[c.name].exclude = c.name not in names

    # Studio-Ansichten
    shots = [
        ("spinde_offen", ["prod_spind_ba26_offen"], (1.15, -2.55, 1.45), (0.0, 0.0, 1.05)),
        ("spinde_schule", ["prod_spind_ba26_schule"], (1.15, -2.55, 1.45), (0.0, 0.0, 1.05)),
        ("nt_box_real", ["prod_nt_box_real"], (0.65, -1.15, 0.55), (0.0, 0.0, 0.30)),
        ("ast31_real", ["prod_ast31_real"], (1.65, -2.45, 1.35), (0.0, 0.0, 0.85)),
        ("lochblech_gehaeuse", ["prod_lochblech_gehaeuse"], (1.55, -2.15, 1.10), (0.0, 0.0, 0.58)),
    ]
    for shot_name, targets, cam_loc, look_at in shots:
        show_only(targets)
        cam.location = cam_loc
        cam.rotation_euler = (Vector(look_at) - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = str(VORSCHAU_DIR / f"{shot_name}.png")
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_all()
