# Inhalt: Unabhaengiges Pruefskript fuer lkw.blend gemaess SPEC.md und Auftrag #32.
# Prueft alle 5 Sammlungen, Masse, Boden/Ursprung, Dreiecke, gepackte Bilder,
# Licht/Kamera-Freiheit ausserhalb _hilfe, Elternobjekte, Radachsen und seitenrichtige Logo-UVs.
#
# Aufruf:
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python pruefen.py

import math
import os
import sys

import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BLEND_PATH = os.path.join(SCRIPT_DIR, "lkw.blend")
PREVIEW_DIR = os.path.join(SCRIPT_DIR, "vorschau")

EXPECTED_COLLECTIONS = {
    "lkw_sattelzug_it": {
        "len": (16.1, 16.9),
        "wid": (2.50, 2.90),
        "hgt": (3.90, 4.10),
        "articulated": True,
        "min_wheels": 10,
        "max_tris": 150000,
    },
    "lkw_sattelzug_be": {
        "len": (16.1, 16.9),
        "wid": (2.50, 2.90),
        "hgt": (3.90, 4.10),
        "articulated": True,
        "min_wheels": 10,
        "max_tris": 150000,
    },
    "lkw_sattelzug_werke": {
        "len": (16.1, 16.9),
        "wid": (2.50, 2.90),
        "hgt": (3.50, 4.05),
        "articulated": True,
        "min_wheels": 10,
        "max_tris": 150000,
    },
    "lkw_keg": {
        "len": (9.6, 10.4),
        "wid": (2.50, 2.90),
        "hgt": (3.60, 4.05),
        "articulated": False,
        "min_wheels": 6,
        "max_tris": 150000,
    },
    "transporter": {
        "len": (5.7, 6.3),
        "wid": (1.95, 2.45),
        "hgt": (2.50, 2.80),
        "articulated": False,
        "min_wheels": 4,
        "max_tris": 150000,
    },
}


def eval_collection_stats(col, depsgraph):
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    total_tris = 0
    unique_meshes = {}
    wheel_objs = []
    logo_objs = []

    for obj in col.all_objects:
        if obj.name.startswith("rad_"):
            wheel_objs.append(obj)
        if obj.name.startswith("logo_"):
            logo_objs.append(obj)
        if obj.type != "MESH":
            continue
        eo = obj.evaluated_get(depsgraph)
        me = eo.to_mesh()
        me.calc_loop_triangles()
        n_tris = len(me.loop_triangles)
        total_tris += n_tris
        if obj.data.name not in unique_meshes:
            unique_meshes[obj.data.name] = n_tris
        mw = eo.matrix_world
        for v in me.vertices:
            p = mw @ v.co
            if p.x < min_v.x: min_v.x = p.x
            if p.y < min_v.y: min_v.y = p.y
            if p.z < min_v.z: min_v.z = p.z
            if p.x > max_v.x: max_v.x = p.x
            if p.y > max_v.y: max_v.y = p.y
            if p.z > max_v.z: max_v.z = p.z
        eo.to_mesh_clear()

    unique_tris = sum(unique_meshes.values())
    return {
        "min": min_v,
        "max": max_v,
        "size": max_v - min_v,
        "center": 0.5 * (min_v + max_v),
        "total_tris": total_tris,
        "unique_tris": unique_tris,
        "unique_mesh_count": len(unique_meshes),
        "wheel_objs": wheel_objs,
        "logo_objs": logo_objs,
    }


def check_logo_uv_orientation(obj, errors):
    """Prueft mathematisch, dass Seiten-, Heck- und Dachlogos nicht gespiegelt sind."""
    me = obj.data
    if not me.uv_layers:
        errors.append(f"{obj.name}: keine UVMap vorhanden")
        return
    uv_layer = me.uv_layers.active.data
    mw = obj.matrix_world
    for poly in me.polygons:
        if len(poly.loop_indices) < 4:
            continue
        pts = [mw @ me.vertices[me.loops[li].vertex_index].co for li in poly.loop_indices]
        uvs = [uv_layer[li].uv for li in poly.loop_indices]
        # Basisvektoren fuer u (v1-v0) und v (v3-v0) im Weltkoordinatensystem
        du_vec = pts[1] - pts[0]
        dv_vec = pts[3] - pts[0]
        nrm = du_vec.cross(dv_vec).normalized()
        # Sicherstellen: u0=(0,0), u1=(1,0), u2=(1,1), u3=(0,1)
        if not (uvs[1].x > uvs[0].x and uvs[3].y > uvs[0].y):
            errors.append(f"{obj.name}: unerwartete UV-Reihenfolge {uvs}")
            return

        if "_seite_l_" in obj.name:
            # Linke Wand (+X): Normale nach +X, u-Richtung muss nach +Y zeigen (Nase -Y links, Heck +Y rechts)
            if nrm.x < 0.7 or du_vec.y <= 0.0 or dv_vec.z <= 0.0:
                errors.append(f"{obj.name}: Seitenlogo links gespiegelt/falsch orientiert (nrm={nrm}, du={du_vec})")
        elif "_seite_r_" in obj.name:
            # Rechte Wand (-X): Normale nach -X, u-Richtung muss nach -Y zeigen (Heck +Y links, Nase -Y rechts)
            if nrm.x > -0.7 or du_vec.y >= 0.0 or dv_vec.z <= 0.0:
                errors.append(f"{obj.name}: Seitenlogo rechts gespiegelt/falsch orientiert (nrm={nrm}, du={du_vec})")
        elif "_heck_" in obj.name or "_stirnwand_" in obj.name:
            # Heck (+Y): Normale nach +Y, u-Richtung nach -X (Fahrerseite +X links, Beifahrerseite -X rechts)
            if nrm.y < 0.7 or du_vec.x >= 0.0 or dv_vec.z <= 0.0:
                errors.append(f"{obj.name}: Hecklogo gespiegelt/falsch orientiert (nrm={nrm}, du={du_vec})")
        elif "_front_" in obj.name:
            # Front (-Y): Normale nach -Y, u-Richtung nach +X
            if nrm.y > -0.7 or du_vec.x <= 0.0 or dv_vec.z <= 0.0:
                errors.append(f"{obj.name}: Frontlogo gespiegelt/falsch orientiert (nrm={nrm}, du={du_vec})")
        elif "_dach_" in obj.name:
            # Dach (+Z): Normale nach +Z, u nach -X, v nach -Y
            if nrm.z < 0.9 or du_vec.x >= 0.0 or dv_vec.y >= 0.0:
                errors.append(f"{obj.name}: Dachlogo gespiegelt/falsch orientiert (nrm={nrm}, du={du_vec}, dv={dv_vec})")


def main():
    errors = []
    warnings = []

    if not os.path.exists(BLEND_PATH):
        print(f"[FEHLER] {BLEND_PATH} existiert nicht!")
        sys.exit(1)

    bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()

    print("=" * 78)
    print(f"PRUEFBERICHT: {BLEND_PATH}")
    print("=" * 78)

    # 1) Pruefe: Keine Objekte direkt in der Szenen-Wurzel oder in unbekannten Sammlungen
    allowed_cols = set(EXPECTED_COLLECTIONS.keys()) | {"_hilfe"}
    scene_root_objs = list(bpy.context.scene.collection.objects)
    if scene_root_objs:
        errors.append(f"Objekte direkt in Scene Collection: {[o.name for o in scene_root_objs]}")

    for col in bpy.data.collections:
        if col.name not in allowed_cols:
            errors.append(f"Unerwartete Sammlung: {col.name}")

    # 2) Pruefe: Keine Lampen oder Kameras ausserhalb _hilfe; keine eigene World
    for obj in bpy.data.objects:
        cols = {c.name for c in obj.users_collection}
        if obj.type in ("LIGHT", "CAMERA") and not cols.issubset({"_hilfe"}):
            errors.append(f"{obj.type}-Objekt ausserhalb _hilfe: {obj.name} in {cols}")
        if not cols.issubset(allowed_cols):
            errors.append(f"Objekt {obj.name} ausserhalb erlaubter Sammlungen: {cols}")

    if bpy.context.scene.world is not None:
        errors.append(f"Szene enthaelt World-Einstellung '{bpy.context.scene.world.name}' (SPEC verbietet World im Baustein)")

    # 3) Pruefe: Alle Bilder gepackt und gueltig
    imgs = [img for img in bpy.data.images if img.name not in ("Render Result", "Viewer Node")]
    print(f"Gepackte Bilder ({len(imgs)}):")
    if len(imgs) < 3:
        errors.append(f"Erwartet >= 3 Logo-Bilder, gefunden: {len(imgs)}")
    for img in imgs:
        packed = img.packed_file is not None
        ok_size = img.size[0] > 0 and img.size[1] > 0
        print(f"  - {img.name}: {img.size[0]}x{img.size[1]}, packed={packed}, alpha_mode={img.alpha_mode}")
        if not packed:
            errors.append(f"Bild nicht gepackt: {img.name}")
        if not ok_size:
            errors.append(f"Bild hat Groesse 0: {img.name}")

    # 4) Pruefe jede der 5 Sammlungen
    print("\nSammlungs-Kennzahlen:")
    mesh_users_across_cols = {}
    for col_name, spec in EXPECTED_COLLECTIONS.items():
        if col_name not in bpy.data.collections:
            errors.append(f"Fehlende Sammlung: {col_name}")
            continue
        col = bpy.data.collections[col_name]
        if col.hide_render or col.hide_viewport:
            errors.append(f"Sammlung {col_name} ist ausgeblendet (hide_render={col.hide_render}, hide_viewport={col.hide_viewport})")

        st = eval_collection_stats(col, depsgraph)
        sx, sy, sz = st["size"].x, st["size"].y, st["size"].z
        print(
            f"  [{col_name:20s}] L={sy:5.2f}m B={sx:4.2f}m H={sz:4.2f}m | "
            f"minZ={st['min'].z:+.4f}m midXY=({st['center'].x:+.3f},{st['center'].y:+.3f}) | "
            f"Tris unique={st['unique_tris']:6d} total={st['total_tris']:6d} | "
            f"Raeder={len(st['wheel_objs']):2d}"
        )

        # Boden & Ursprung
        if abs(st["min"].z) > 0.015:
            errors.append(f"{col_name}: min Z = {st['min'].z:.4f} (Soll ~0.0)")
        if abs(st["center"].x) > 0.06:
            errors.append(f"{col_name}: X-Mitte = {st['center'].x:.3f} (Soll ~0.0)")
        if abs(st["center"].y) > 0.15:
            errors.append(f"{col_name}: Y-Mitte = {st['center'].y:.3f} (Soll ~0.0)")

        # Masse im Soll
        if not (spec["len"][0] <= sy <= spec["len"][1]):
            errors.append(f"{col_name}: Laenge {sy:.2f}m ausserhalb Soll {spec['len']}")
        if not (spec["wid"][0] <= sx <= spec["wid"][1]):
            errors.append(f"{col_name}: Breite {sx:.2f}m ausserhalb Soll {spec['wid']}")
        if not (spec["hgt"][0] <= sz <= spec["hgt"][1]):
            errors.append(f"{col_name}: Hoehe {sz:.2f}m ausserhalb Soll {spec['hgt']}")

        # Dreiecke
        if st["unique_tris"] > spec["max_tris"]:
            errors.append(f"{col_name}: unique Dreiecke {st['unique_tris']} > {spec['max_tris']}")
        if st["total_tris"] > spec["max_tris"]:
            warnings.append(f"{col_name}: total instanzierte Dreiecke {st['total_tris']} > {spec['max_tris']}")

        # Elternobjekte (zugmaschine / auflieger)
        if spec["articulated"]:
            zm = [o for o in col.objects if o.name.startswith("zugmaschine") and o.parent is None]
            af = [o for o in col.objects if o.name.startswith("auflieger") and o.parent is None]
            if len(zm) != 1 or len(af) != 1:
                errors.append(f"{col_name}: erwartet genau 1 Top-Level zugmaschine* und 1 auflieger*, gefunden zm={len(zm)}, af={len(af)}")
            else:
                kp = af[0].matrix_world.translation
                if abs(kp.x) > 0.01 or not (-4.5 <= kp.y <= -2.5) or not (0.9 <= kp.z <= 1.4):
                    errors.append(f"{col_name}: Auflieger-Ursprung (Koenigszapfen) unplausibel: {tuple(kp)}")

        # Raeder: Ursprung exakt in Radachse, Rotation = 0 (X-Achse), minZ == 0
        if len(st["wheel_objs"]) < spec["min_wheels"]:
            errors.append(f"{col_name}: nur {len(st['wheel_objs'])} Raeder, erwartet >= {spec['min_wheels']}")
        for w in st["wheel_objs"]:
            wp = w.matrix_world.translation
            rot = w.rotation_euler
            if abs(rot.x) > 1e-4 or abs(rot.y) > 1e-4 or abs(rot.z) > 1e-4:
                errors.append(f"{col_name}/{w.name}: Rad-Rotation nicht (0,0,0) -> {tuple(rot)}")
            # Pruefe, ob Unterkante des Rades genau auf Z=0 liegt und Mittelpunkt Z = Radius ist
            eo = w.evaluated_get(depsgraph)
            w_min_z = min((eo.matrix_world @ v.co).z for v in eo.data.vertices)
            w_max_z = max((eo.matrix_world @ v.co).z for v in eo.data.vertices)
            r_est = 0.5 * (w_max_z - w_min_z)
            if abs(w_min_z) > 0.012 or abs(wp.z - r_est) > 0.012:
                errors.append(f"{col_name}/{w.name}: Rad-Ursprung Z={wp.z:.4f}, minZ={w_min_z:.4f}, R={r_est:.4f}")

        # Logos seitenrichtig
        for lo in st["logo_objs"]:
            check_logo_uv_orientation(lo, errors)

        # Zaehle Mesh-Teilung
        for o in col.all_objects:
            if o.type == "MESH":
                mesh_users_across_cols.setdefault(o.data.name, set()).add(col_name)

    # 5) Pruefe Geometrie-Wiederverwendung zwischen it/be/werke und Instanzierung von KEGs/Coils
    shared_it_be = [m for m, cs in mesh_users_across_cols.items() if {"lkw_sattelzug_it", "lkw_sattelzug_be"}.issubset(cs)]
    print(f"\nGeteilte Meshes zwischen lkw_sattelzug_it & lkw_sattelzug_be: {len(shared_it_be)}")
    if len(shared_it_be) < 5:
        errors.append("Geometrie zwischen lkw_sattelzug_it und lkw_sattelzug_be wird nicht genuegend geteilt!")

    keg_instances = [o for o in bpy.data.collections["lkw_keg"].all_objects if o.name.startswith("keg_")]
    keg_meshes = {o.data.name for o in keg_instances}
    print(f"KEG-Instanzen: {len(keg_instances)} (geteilte Meshes: {len(keg_meshes)})")
    if len(keg_instances) < 40 or len(keg_meshes) != 1:
        errors.append(f"KEGs muessen 1 geteiltes Mesh nutzen (gefunden {len(keg_instances)} Instanzen, {len(keg_meshes)} Meshes)")

    coil_instances = [o for o in bpy.data.collections["lkw_sattelzug_werke"].all_objects if o.name.startswith("stahlcoil_")]
    coil_meshes = {o.data.name for o in coil_instances}
    print(f"Stahlcoil-Instanzen: {len(coil_instances)} (geteilte Meshes: {len(coil_meshes)})")
    if len(coil_instances) != 3 or len(coil_meshes) != 1:
        errors.append(f"Stahlcoils: erwartet 3 Instanzen auf 1 Mesh (gefunden {len(coil_instances)} / {len(coil_meshes)})")

    # 6) Pruefe Vorschaubilder
    if os.path.isdir(PREVIEW_DIR):
        pngs = sorted(f for f in os.listdir(PREVIEW_DIR) if f.endswith(".png"))
        print(f"Vorschaubilder in vorschau/: {len(pngs)}")
        for col_name in EXPECTED_COLLECTIONS:
            for req in ("schraeg_vorn", "seite", "luftbild_150m"):
                fn = f"{col_name}_{req}.png"
                if fn not in pngs:
                    errors.append(f"Fehlendes Vorschaubild: vorschau/{fn}")
    else:
        errors.append("Ordner vorschau/ existiert nicht!")

    print("\n" + "=" * 78)
    if warnings:
        print("HINWEISE:")
        for w in warnings:
            print(f"  [WARNUNG] {w}")
    if errors:
        print(f"PRUEFUNG FEHLGESCHLAGEN ({len(errors)} Fehler):")
        for e in errors:
            print(f"  [FEHLER] {e}")
        sys.exit(1)
    else:
        print("PRUEFUNG BESTANDEN: Alle Vorgaben aus SPEC.md und Auftrag #32 erfuellt.")
        sys.exit(0)


if __name__ == "__main__":
    main()
