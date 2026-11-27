# =====================================================================
# SCHÄFER Produktwelt – Prüfskript für Branchen-Bausteine (`branchen.blend`)
# ---------------------------------------------------------------------
# Inhalt
#   1. Prüfung aller 7 Pflicht-Sammlungen und Ausschluss loser Objekte
#   2. Prüfung von Ursprung, Bodenlage (min Z ≈ 0) und Sollmaßen (inkl. Instanzen)
#   3. Prüfung der Dreieckszahlen (≤ 300 000 je Sammlung, ohne Instanzen)
#   4. Prüfung abnehmbarer Dächer (`dach_*` mit `obj["abnehmbar"] == True` und Kindern)
#   5. Prüfung auf verbotene Lampen/Kameras außerhalb `_hilfe` und fehlende Bilder
#   6. Prüfung der Vorschaubilder (Vollständigkeit & Auflösung 1600 × 1000)
#
# Aufruf:
#   /Applications/Blender.app/Contents/MacOS/Blender -b \
#       welt/blender/assets/branchen/branchen.blend \
#       --python welt/blender/assets/branchen/pruefen.py
# =====================================================================

import json
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
PREVIEW_DIR = HERE / "vorschau"

MAX_TRIS_PER_COLLECTION = 300_000

# Sollmaße: (min_x, max_x), (min_y, max_y), (min_z_h, max_z_h), max_center_xy_dev
EXPECTED_DIMS = {
    "keg":         ((0.39, 0.43),   (0.39, 0.43),   (0.58, 0.62),  0.02),
    "keg_palette": ((1.15, 1.30),   (0.78, 0.92),   (1.30, 1.45),  0.05),
    "ibc":         ((1.15, 1.26),   (0.95, 1.06),   (1.30, 1.40),  0.04),
    "ibc_stapel":  ((1.15, 1.26),   (0.95, 1.06),   (2.58, 2.75),  0.04),
    "brauerei":    ((68.0, 74.0),   (48.0, 54.0),   (14.0, 20.0),  2.00),
    "biergarten":  ((16.0, 20.0),   (10.0, 14.0),   (3.0,  5.0),   1.00),
    "chemiepark":  ((78.0, 84.0),   (58.0, 64.0),   (20.0, 30.0),  2.00),
}

EXPECTED_ROOFS = {
    "brauerei": ["dach_keghalle"],
    "chemiepark": ["dach_abfuellhalle"],
}

EXPECTED_PREVIEWS = [
    "keg_studio.png",
    "keg_detail_oben.png",
    "keg_palette.png",
    "ibc_studio.png",
    "ibc_detail.png",
    "ibc_stapel.png",
    "brauerei_luftbild.png",
    "brauerei_innen_ohne_dach.png",
    "biergarten.png",
    "chemiepark_luftbild.png",
    "chemiepark_innen_ohne_dach.png",
]


def eval_collection_bounds_and_tris(col, depsgraph):
    """
    Berechnet rekursiv (inkl. Collection-Instanzen) die reale Welt-BoundingBox sowie
    eindeutige Dreiecke (ohne Instanz-Doppelzählung) und Gesamtdreiecke (mit Instanzen).
    """
    min_v = Vector((1e18, 1e18, 1e18))
    max_v = Vector((-1e18, -1e18, -1e18))
    unique_meshes = {}     # mesh_ptr -> evaluated tri count
    total_tris = 0
    inst_count = 0
    mesh_obj_count = 0

    def walk_col(c, parent_mat, is_instanced=False):
        nonlocal total_tris, inst_count, mesh_obj_count
        for obj in c.all_objects:
            mw = parent_mat @ obj.matrix_world
            if obj.type == "MESH" and obj.data is not None:
                mesh_obj_count += 1
                obj_eval = obj.evaluated_get(depsgraph)
                me = obj_eval.to_mesh()
                me.calc_loop_triangles()
                tris = len(me.loop_triangles)
                # Welt-Grenzen aus ausgewerteten Vertices
                for v in me.vertices:
                    p = mw @ v.co
                    if p.x < min_v.x: min_v.x = p.x
                    if p.y < min_v.y: min_v.y = p.y
                    if p.z < min_v.z: min_v.z = p.z
                    if p.x > max_v.x: max_v.x = p.x
                    if p.y > max_v.y: max_v.y = p.y
                    if p.z > max_v.z: max_v.z = p.z
                obj_eval.to_mesh_clear()

                total_tris += tris
                if not is_instanced:
                    key = obj.data.as_pointer()
                    if key not in unique_meshes:
                        unique_meshes[key] = tris
            elif obj.type == "EMPTY" and obj.instance_type == "COLLECTION" and obj.instance_collection is not None:
                inst_count += 1
                walk_col(obj.instance_collection, mw, is_instanced=True)

    walk_col(col, Matrix.Identity(4), is_instanced=False)
    unique_tris = sum(unique_meshes.values())
    return min_v, max_v, unique_tris, total_tris, mesh_obj_count, inst_count


def png_dimensions(path: Path):
    with path.open("rb") as f:
        header = f.read(24)
    if len(header) < 24 or header[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    w, h = struct.unpack(">II", header[16:24])
    return (w, h)


def run_checks():
    errors = []
    warnings = []
    report = {"collections": {}, "images": [], "previews": [], "roofs": {}}

    scene = bpy.context.scene
    depsgraph = bpy.context.evaluated_depsgraph_get()

    # 1. Keine losen Objekte direkt in Scene Collection
    loose = [o.name for o in scene.collection.objects]
    if loose:
        errors.append(f"Lose Objekte direkt in Scene Collection: {loose}")

    # 2. Exakte Sammlungen vorhanden, keine fremden Sammlungen
    top_cols = {c.name: c for c in scene.collection.children}
    allowed = set(EXPECTED_DIMS.keys()) | {"_hilfe"}
    missing = set(EXPECTED_DIMS.keys()) - set(top_cols.keys())
    extra = set(top_cols.keys()) - allowed
    if missing:
        errors.append(f"Fehlende Sammlungen: {sorted(missing)}")
    if extra:
        errors.append(f"Unerwartete Sammlungen: {sorted(extra)}")

    # 3. Keine Lampen/Kameras außerhalb `_hilfe`, keine Umlaute in Objektnamen
    umlauts = set("äöüßÄÖÜ")
    for cname, col in top_cols.items():
        if cname == "_hilfe":
            continue
        for obj in col.all_objects:
            if obj.type in ("LIGHT", "CAMERA"):
                errors.append(f"Verbotene {obj.type} '{obj.name}' in Sammlung '{cname}'")
            if any(ch in umlauts for ch in obj.name):
                errors.append(f"Umlaut im Objektnamen '{obj.name}' in Sammlung '{cname}'")

    # 4. Je Sammlung: Maße, Ursprung, min Z ≈ 0, Dreiecke
    for cname, ((x_lo, x_hi), (y_lo, y_hi), (z_lo, z_hi), max_cdev) in EXPECTED_DIMS.items():
        if cname not in top_cols:
            continue
        col = top_cols[cname]
        min_v, max_v, u_tris, t_tris, n_mesh, n_inst = eval_collection_bounds_and_tris(col, depsgraph)
        dims = max_v - min_v
        cx = 0.5 * (min_v.x + max_v.x)
        cy = 0.5 * (min_v.y + max_v.y)

        report["collections"][cname] = {
            "size_m": [round(dims.x, 3), round(dims.y, 3), round(dims.z, 3)],
            "min_z_m": round(min_v.z, 4),
            "center_xy_m": [round(cx, 3), round(cy, 3)],
            "unique_tris": u_tris,
            "total_instanced_tris": t_tris,
            "mesh_objects": n_mesh,
            "collection_instances": n_inst,
        }

        if abs(min_v.z) > 0.015:
            errors.append(f"[{cname}] min Z = {min_v.z:.4f} m (Soll ≈ 0)")
        if abs(cx) > max_cdev or abs(cy) > max_cdev:
            errors.append(f"[{cname}] Mitte XY = ({cx:.3f}, {cy:.3f}) weicht > {max_cdev} m vom Ursprung ab")
        if not (x_lo <= dims.x <= x_hi):
            errors.append(f"[{cname}] Breite X = {dims.x:.3f} m außerhalb Soll [{x_lo}, {x_hi}]")
        if not (y_lo <= dims.y <= y_hi):
            errors.append(f"[{cname}] Tiefe Y = {dims.y:.3f} m außerhalb Soll [{y_lo}, {y_hi}]")
        if not (z_lo <= dims.z <= z_hi):
            errors.append(f"[{cname}] Höhe Z = {dims.z:.3f} m außerhalb Soll [{z_lo}, {z_hi}]")
        if u_tris > MAX_TRIS_PER_COLLECTION:
            errors.append(f"[{cname}] Eindeutige Dreiecke {u_tris} > Limit {MAX_TRIS_PER_COLLECTION}")
        if u_tris == 0 and n_inst == 0:
            errors.append(f"[{cname}] Sammlung ist leer!")

    # 5. Abnehmbare Dächer prüfen (`dach_*`, `obj["abnehmbar"] == True`, Kinder vorhanden)
    for cname, expected_roof_names in EXPECTED_ROOFS.items():
        if cname not in top_cols:
            continue
        col = top_cols[cname]
        found_roofs = []
        for obj in col.all_objects:
            if obj.name.startswith("dach") and obj.type == "EMPTY":
                abn = bool(obj.get("abnehmbar", False))
                kids = [ch.name for ch in obj.children_recursive]
                found_roofs.append(obj.name)
                report["roofs"][obj.name] = {
                    "collection": cname,
                    "abnehmbar": abn,
                    "origin_z": round(obj.location.z, 3),
                    "children": kids,
                }
                if not abn:
                    errors.append(f"[{cname}] Dach-Empty '{obj.name}' hat kein obj['abnehmbar']=True")
                if not kids:
                    errors.append(f"[{cname}] Dach-Empty '{obj.name}' hat keine Kind-Objekte")
        for rn in expected_roof_names:
            if rn not in found_roofs:
                errors.append(f"[{cname}] Erwartetes abnehmbares Dach '{rn}' fehlt")

    # 6. Bilder prüfen (alle `bpy.data.images` gepackt & vorhanden)
    for img in bpy.data.images:
        if img.source == "GENERATED" or img.name in ("Render Result", "Viewer Node"):
            continue
        packed = img.packed_file is not None
        size = list(img.size)
        report["images"].append({"name": img.name, "packed": packed, "size": size})
        if not packed:
            errors.append(f"Bild '{img.name}' ist nicht in der .blend gepackt!")
        if size[0] == 0 or size[1] == 0:
            errors.append(f"Bild '{img.name}' hat Größe {size} (fehlt oder beschädigt)!")

    # 7. Vorschaubilder prüfen (alle vorhanden, 1600 × 1000)
    for fname in EXPECTED_PREVIEWS:
        p = PREVIEW_DIR / fname
        if not p.exists():
            errors.append(f"Vorschaubild fehlt: {p}")
            continue
        dims = png_dimensions(p)
        report["previews"].append({"file": fname, "size_px": list(dims) if dims else None, "bytes": p.stat().st_size})
        if dims != (1600, 1000):
            errors.append(f"Vorschaubild '{fname}' hat Auflösung {dims} (Soll 1600x1000)")

    # Ausgabe
    print("\n================ PRÜFBERICHT branchen.blend ================")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    if warnings:
        print("\nWARNUNGEN:")
        for w in warnings:
            print("  -", w)
    if errors:
        print("\nFEHLER:")
        for e in errors:
            print("  -", e)
        print("============================================================\n")
        sys.exit(1)
    else:
        print("\nERGEBNIS: ALLE PRÜFUNGEN BESTANDEN (0 Fehler).")
        print("============================================================\n")


if __name__ == "__main__":
    run_checks()
