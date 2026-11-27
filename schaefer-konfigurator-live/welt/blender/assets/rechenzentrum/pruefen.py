"""
Inhalt: Automatisches Prüfskript für die Blender-Bausteine im Ordner
welt/blender/assets/rechenzentrum/ gemäß SPEC.md und Auftrag #34.

Aufruf (headless):
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        welt/blender/assets/rechenzentrum/rechenzentrum.blend \
        --python welt/blender/assets/rechenzentrum/pruefen.py
"""

from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Vector


SCRIPT_DIR = Path(__file__).resolve().parent
PREVIEW_DIR = SCRIPT_DIR / "vorschau"

EXPECTED_COLLECTIONS = {
    # name: (soll_x, soll_y, soll_z, tol_xy, tol_z)
    "rack_is1_server": (0.80, 1.20, 2.00, 0.06, 0.05),
    "rack_is1_netzwerk": (0.80, 0.80, 2.00, 0.06, 0.05),
    "rack_colocation": (0.80, 1.20, 2.20, 0.06, 0.05),
    "rack_ip54": (0.80, 0.80, 2.00, 0.06, 0.05),
    "micro_dc": (2.44, 1.44, 2.50, 0.25, 0.15),
    "rz_gebaeude": (60.70, 35.70, 9.50, 4.00, 1.00),
    "container_rz": (6.35, 2.95, 3.85, 0.50, 0.40),
}

REQUIRED_PREVIEWS = [
    "rack_is1_server.png",
    "rack_is1_server_rueck.png",
    "rack_is1_netzwerk.png",
    "rack_colocation.png",
    "rack_ip54.png",
    "micro_dc_geschlossen.png",
    "micro_dc_offen.png",
    "rz_gebaeude_luftbild.png",
    "rz_gebaeude_innen.png",
    "container_rz.png",
]

MAX_TRIS_PER_COLLECTION = 300_000


def mesh_tri_count(mesh: bpy.types.Mesh) -> int:
    mesh.calc_loop_triangles()
    return len(mesh.loop_triangles)


def world_bbox_of_collection(col: bpy.types.Collection) -> tuple[Vector, Vector]:
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    found = False
    for obj in col.all_objects:
        if obj.type == "MESH" and obj.data and len(obj.data.vertices) > 0:
            found = True
            for corner in obj.bound_box:
                wc = obj.matrix_world @ Vector(corner)
                mins.x = min(mins.x, wc.x)
                mins.y = min(mins.y, wc.y)
                mins.z = min(mins.z, wc.z)
                maxs.x = max(maxs.x, wc.x)
                maxs.y = max(maxs.y, wc.y)
                maxs.z = max(maxs.z, wc.z)
    if not found:
        return Vector((0, 0, 0)), Vector((0, 0, 0))
    return mins, maxs


def is_descendant_of(obj: bpy.types.Object, ancestor: bpy.types.Object) -> bool:
    cur = obj.parent
    while cur is not None:
        if cur == ancestor:
            return True
        cur = cur.parent
    return False


def png_dimensions(path: Path) -> tuple[int, int]:
    with open(path, "rb") as f:
        sig = f.read(8)
        if sig != b"\x89PNG\r\n\x1a\n":
            raise ValueError(f"Keine gueltige PNG-Datei: {path}")
        f.seek(16)
        return struct.unpack(">II", f.read(8))


def main() -> None:
    errors: list[str] = []
    report: dict = {"collections": {}, "images": [], "previews": [], "special": {}}

    bpy.context.view_layer.update()

    # 1. Keine losen Objekte direkt in der Master-Collection
    root_objs = list(bpy.context.scene.collection.objects)
    if root_objs:
        errors.append(f"Lose Objekte außerhalb der Sammlungen: {[o.name for o in root_objs]}")

    # 2. Keine unerwarteten Sammlungen im Root
    allowed_cols = set(EXPECTED_COLLECTIONS.keys()) | {"_hilfe"}
    top_cols = {c.name for c in bpy.context.scene.collection.children}
    extra_cols = top_cols - allowed_cols
    if extra_cols:
        errors.append(f"Unerwartete Top-Level-Sammlungen: {sorted(extra_cols)}")

    # 3. Keine Lampen/Kameras außerhalb _hilfe
    hilfe_col = bpy.data.collections.get("_hilfe")
    hilfe_objs = set(hilfe_col.all_objects) if hilfe_col else set()
    for obj in bpy.data.objects:
        if obj.type in ("LIGHT", "CAMERA") and obj not in hilfe_objs:
            errors.append(f"Licht/Kamera außerhalb _hilfe: {obj.name} ({obj.type})")

    # 4. Sammlungen prüfen: Existenz, Maße, min Z ≈ 0, Ursprung Mitte, Dreiecke ≤ 300 000
    for cname, (sx, sy, sz, txy, tz) in EXPECTED_COLLECTIONS.items():
        col = bpy.data.collections.get(cname)
        if col is None:
            errors.append(f"Sammlung fehlt: {cname}")
            continue
        mins, maxs = world_bbox_of_collection(col)
        dims = maxs - mins
        center_xy = ((mins.x + maxs.x) * 0.5, (mins.y + maxs.y) * 0.5)

        unique_meshes: set[bpy.types.Mesh] = set()
        total_tris = 0
        unique_tris = 0
        inst_counts: dict[str, int] = {}
        mesh_objs = 0
        for obj in col.all_objects:
            if obj.type == "MESH" and obj.data:
                mesh_objs += 1
                t = mesh_tri_count(obj.data)
                total_tris += t
                if obj.data not in unique_meshes:
                    unique_meshes.add(obj.data)
                    unique_tris += t
            elif obj.type == "EMPTY" and obj.instance_type == "COLLECTION" and obj.instance_collection:
                ic = obj.instance_collection.name
                inst_counts[ic] = inst_counts.get(ic, 0) + 1

        report["collections"][cname] = {
            "dims_m": [round(dims.x, 3), round(dims.y, 3), round(dims.z, 3)],
            "min_z": round(mins.z, 4),
            "center_xy": [round(center_xy[0], 3), round(center_xy[1], 3)],
            "unique_tris": unique_tris,
            "mesh_objs": mesh_objs,
            "collection_instances": inst_counts,
        }

        if abs(mins.z) > 0.01:
            errors.append(f"{cname}: min Z = {mins.z:.4f} m (Soll ≈ 0.0 m)")
        if abs(center_xy[0]) > 0.8 or abs(center_xy[1]) > 2.2:
            errors.append(f"{cname}: Bodenmitte weit verschoben: {center_xy}")
        if abs(dims.x - sx) > txy or abs(dims.y - sy) > txy or abs(dims.z - sz) > tz:
            errors.append(
                f"{cname}: Maße ({dims.x:.2f} x {dims.y:.2f} x {dims.z:.2f} m) weichen von Soll ({sx} x {sy} x {sz} m) ab"
            )
        if unique_tris > MAX_TRIS_PER_COLLECTION:
            errors.append(f"{cname}: Dreiecke {unique_tris} > Limit {MAX_TRIS_PER_COLLECTION}")
        if unique_tris == 0:
            errors.append(f"{cname}: keine Geometrie (0 Dreiecke)")

    # 5. Spezialobjekte prüfen
    # 5a) micro_dc -> tuer_front mit Ursprung im Scharnier
    mdc_col = bpy.data.collections.get("micro_dc")
    if mdc_col:
        tuer = next((o for o in mdc_col.all_objects if o.name == "tuer_front"), None)
        if tuer is None:
            errors.append("micro_dc: Objekt `tuer_front` fehlt")
        else:
            lmin_x = min(c[0] for c in tuer.bound_box)
            lmax_x = max(c[0] for c in tuer.bound_box)
            lmin_y = min(c[1] for c in tuer.bound_box)
            rot_deg = [round(r * 57.2958, 2) for r in tuer.rotation_euler]
            report["special"]["tuer_front"] = {
                "location": [round(v, 3) for v in tuer.location],
                "local_x_range": [round(lmin_x, 3), round(lmax_x, 3)],
                "local_y_min": round(lmin_y, 3),
                "rotation_deg": rot_deg,
            }
            if abs(lmin_x) > 0.04 or lmax_x < 0.6:
                errors.append(f"tuer_front: Ursprung liegt nicht am Scharnier (local X: {lmin_x:.3f}..{lmax_x:.3f})")
            if any(abs(r) > 0.01 for r in tuer.rotation_euler):
                errors.append(f"tuer_front: nicht geschlossen gespeichert (Rotation {rot_deg}°)")

    # 5b) rz_gebaeude -> dach (Empty, abnehmbar=True), luefter_* (Drehachse & Kind von dach), Rack-Instanzen
    rz_col = bpy.data.collections.get("rz_gebaeude")
    if rz_col:
        daecher = [o for o in rz_col.all_objects if o.type == "EMPTY" and o.name.startswith("dach") and o.get("abnehmbar") is True]
        if not daecher:
            errors.append("rz_gebaeude: abnehmbares Dach-Leerobjekt (`dach*` mit abnehmbar=True) fehlt")
        else:
            dach = daecher[0]
            luefter = [o for o in rz_col.all_objects if o.name.startswith("luefter_")]
            bad_parent = [o.name for o in luefter if not is_descendant_of(o, dach)]
            bad_axis = []
            fan_meshes = set()
            for lo in luefter:
                if lo.type != "MESH" or not lo.data:
                    bad_axis.append(lo.name)
                    continue
                fan_meshes.add(lo.data)
                cx = 0.5 * (min(c[0] for c in lo.bound_box) + max(c[0] for c in lo.bound_box))
                cy = 0.5 * (min(c[1] for c in lo.bound_box) + max(c[1] for c in lo.bound_box))
                if abs(cx) > 0.02 or abs(cy) > 0.02:
                    bad_axis.append(f"{lo.name}({cx:.3f},{cy:.3f})")
            rack_insts = [
                o for o in rz_col.all_objects
                if o.instance_type == "COLLECTION" and o.instance_collection and o.instance_collection.name == "rack_is1_server"
            ]
            report["special"]["rz_gebaeude"] = {
                "dach_name": dach.name,
                "dach_origin": [round(v, 3) for v in dach.location],
                "dach_abnehmbar": bool(dach.get("abnehmbar")),
                "dach_children_count": len(dach.children),
                "luefter_count": len(luefter),
                "luefter_shared_meshes": len(fan_meshes),
                "rack_is1_server_instances": len(rack_insts),
            }
            if len(luefter) < 16:
                errors.append(f"rz_gebaeude: zu wenige luefter_* ({len(luefter)}, erwartet >= 16 für 8 Rückkühler)")
            if bad_parent:
                errors.append(f"rz_gebaeude: Lüfter nicht unter dach eingehängt: {bad_parent[:5]}")
            if bad_axis:
                errors.append(f"rz_gebaeude: Lüfter-Ursprung nicht auf Drehachse: {bad_axis[:5]}")
            if len(fan_meshes) != 1:
                errors.append(f"rz_gebaeude: Lüfter teilen sich nicht dasselbe Mesh ({len(fan_meshes)} Meshes)")
            if len(rack_insts) < 96:
                errors.append(f"rz_gebaeude: zu wenige rack_is1_server Instanzen ({len(rack_insts)}, erwartet 96 = 4 x 2 x 12)")

    # 6. Alle Bilder gepackt und vorhanden
    for img in bpy.data.images:
        if img.name in ("Render Result", "Viewer Node"):
            continue
        packed = img.packed_file is not None
        size = list(img.size)
        report["images"].append({"name": img.name, "packed": packed, "size": size})
        if not packed:
            errors.append(f"Bild nicht gepackt: {img.name}")
        if size[0] == 0 or size[1] == 0:
            errors.append(f"Bild hat Größe 0: {img.name}")
    if not report["images"]:
        errors.append("Keine Bildtexturen (Logos) in der .blend gefunden")

    # 7. Vorschaubilder prüfen (existierend, 1600 x 1000)
    for pname in REQUIRED_PREVIEWS:
        p = PREVIEW_DIR / pname
        if not p.exists():
            errors.append(f"Vorschaubild fehlt: {pname}")
            continue
        try:
            w, h = png_dimensions(p)
            report["previews"].append({"name": pname, "size": [w, h], "bytes": p.stat().st_size})
            if (w, h) != (1600, 1000):
                errors.append(f"Vorschaubild {pname} hat falsche Auflösung {w}x{h} (Soll 1600x1000)")
        except Exception as exc:
            errors.append(f"Vorschaubild fehlerhaft {pname}: {exc}")

    print("\n=== PRUEFBERICHT RECHENZENTRUM ===")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    if errors:
        print("\nFEHLER:")
        for e in errors:
            print(f"  - {e}")
        sys.exit(1)
    print("\nALLE PRUEFUNGEN BESTANDEN.")


if __name__ == "__main__":
    main()
