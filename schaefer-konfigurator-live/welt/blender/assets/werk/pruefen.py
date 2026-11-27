# ==============================================================================
# SCHAEFER Produktwelt – Pruefskript fuer Bezirk "SCHAEFER WERKE" (werk.blend)
# ------------------------------------------------------------------------------
# Inhalt:
#   1. Laedt werk.blend headless in Blender 4.5 LTS
#   2. Prueft Sammlungen, Objekte ausserhalb, Lampen/Kameras, Umlaute in Namen
#   3. Prueft Masse, Bodenlage (min Z ≈ 0), Zentrierung & abnehmbare Daecher
#   4. Prueft Dreieckszahlen je Sammlung (eindeutige Meshes <= 300 000 + gesamt)
#   5. Prueft gepackte Bilder (keine fehlenden Bilder, kein it-systems-logo)
#   6. Prueft Vorschaubilder in vorschau/*.png (Existenz & Aufloesung 1600x1000)
# ==============================================================================

import bpy
import sys
import struct
from pathlib import Path
from mathutils import Vector

SCRIPT_DIR = Path(__file__).resolve().parent
BLEND_PATH = SCRIPT_DIR / "werk.blend"
VORSCHAU_DIR = SCRIPT_DIR / "vorschau"

EXPECTED_COLLECTIONS = {
    "werk_halle": {
        "dx": (88.0, 96.0), "dy": (44.0, 50.0), "dz": (14.5, 17.5),
        "roof": "dach_werk_halle", "roof_z": (11.5, 12.5),
    },
    "stahl_service": {
        "dx": (78.0, 86.0), "dy": (34.0, 38.0), "dz": (15.0, 17.5),
        "roof": "dach_stahl_service", "roof_z": (13.5, 14.5),
    },
    "coil": {
        "dx": (1.25, 1.40), "dy": (1.55, 1.66), "dz": (1.55, 1.66),
        "roof": None,
    },
    "blechpaket": {
        "dx": (2.45, 2.60), "dy": (1.20, 1.32), "dz": (0.34, 0.45),
        "roof": None,
    },
    "verwaltung_lochblech": {
        "dx": (39.5, 43.0), "dy": (18.0, 22.0), "dz": (16.5, 19.5),
        "roof": None,
    },
    "werk_aussen": {
        "dx": (28.0, 42.0), "dy": (14.0, 22.0), "dz": (8.5, 10.0),
        "roof": None,
    },
}

EXPECTED_PREVIEWS = [
    "werk_halle_luft_mit_dach.png",
    "werk_halle_nah_ohne_dach.png",
    "werk_halle_innen_detail.png",
    "stahl_service_luft_mit_dach.png",
    "stahl_service_nah_ohne_dach.png",
    "verwaltung_lochblech_luft.png",
    "verwaltung_lochblech_nah.png",
    "coil.png",
    "blechpaket.png",
    "werk_aussen.png",
]

UMLAUTS = set("äöüÄÖÜß")


def png_size(path: Path):
    with open(path, "rb") as f:
        header = f.read(24)
    if len(header) < 24 or header[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    w, h = struct.unpack(">II", header[16:24])
    return (w, h)


def mesh_tris(mesh) -> int:
    mesh.calc_loop_triangles()
    return len(mesh.loop_triangles)


def collection_bbox_world(col, depsgraph):
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    has_geo = False
    for obj in col.all_objects:
        if obj.type != 'MESH' or len(obj.data.vertices) == 0:
            continue
        has_geo = True
        eval_obj = obj.evaluated_get(depsgraph)
        mw = eval_obj.matrix_world
        for corner in eval_obj.bound_box:
            wc = mw @ Vector(corner)
            min_v.x = min(min_v.x, wc.x)
            min_v.y = min(min_v.y, wc.y)
            min_v.z = min(min_v.z, wc.z)
            max_v.x = max(max_v.x, wc.x)
            max_v.y = max(max_v.y, wc.y)
            max_v.z = max(max_v.z, wc.z)
    if not has_geo:
        return None
    return min_v, max_v


def main():
    errors = []
    warnings = []

    if not BLEND_PATH.exists():
        print(f"FEHLER: {BLEND_PATH} nicht gefunden!")
        sys.exit(1)

    bpy.ops.wm.open_mainfile(filepath=str(BLEND_PATH))
    depsgraph = bpy.context.evaluated_depsgraph_get()

    scene = bpy.context.scene
    root_col = scene.collection

    # 1. Keine losen Objekte direkt in der Szenen-Wurzelsammlung
    if len(root_col.objects) > 0:
        errors.append(f"Lose Objekte in Scene Collection: {[o.name for o in root_col.objects]}")

    # 2. Sammlungen pruefen
    allowed_cols = set(EXPECTED_COLLECTIONS.keys()) | {"_hilfe"}
    top_cols = {c.name: c for c in root_col.children}
    for cname in EXPECTED_COLLECTIONS:
        if cname not in top_cols:
            errors.append(f"Sammlung fehlt: {cname}")
    extra_cols = set(top_cols.keys()) - allowed_cols
    if extra_cols:
        errors.append(f"Unerwartete Sammlungen: {sorted(extra_cols)}")

    # 3. Lampen / Kameras ausserhalb _hilfe
    for cname, col in top_cols.items():
        if cname == "_hilfe":
            continue
        for obj in col.all_objects:
            if obj.type in ('LIGHT', 'CAMERA'):
                errors.append(f"Verbotenes Objekt {obj.type} '{obj.name}' in Sammlung '{cname}'")

    # 4. Umlaute in Objekten, Meshes, Materialien
    for grp_name, coll in [("Objekt", bpy.data.objects), ("Mesh", bpy.data.meshes), ("Material", bpy.data.materials)]:
        for item in coll:
            if any(ch in UMLAUTS for ch in item.name):
                errors.append(f"Umlaut im {grp_name}-Namen: '{item.name}'")

    # 5. Bilder geprueft & gepackt
    real_imgs = [img for img in bpy.data.images if img.type == 'IMAGE' and img.name not in ("Render Result", "Viewer Node")]
    if not real_imgs:
        errors.append("Kein Logo-Bild geladen (schaefer-zeichen-180.png erwartet).")
    for img in real_imgs:
        if "it-systems" in img.name.lower() or "it-systems" in img.filepath.lower():
            errors.append(f"Verbotenes Logo geladen: {img.name} ({img.filepath})")
        if img.packed_file is None:
            errors.append(f"Bild nicht in .blend gepackt: {img.name} ({img.filepath})")

    # 6. Jede Sammlung vermessen, Dreiecke & Daecher pruefen
    print("\n=== PRUEFBERICHT werk.blend ===")
    print(f"{'Sammlung':<22} | {'Masse (X x Y x Z m)':<23} | {'MinZ':>6} | {'Unique Tris':>11} | {'Total Tris':>10} | {'Obj':>4} | {'Dach'}")
    print("-" * 105)

    for cname, spec in EXPECTED_COLLECTIONS.items():
        col = top_cols.get(cname)
        if col is None:
            continue
        bb = collection_bbox_world(col, depsgraph)
        if bb is None:
            errors.append(f"Sammlung '{cname}' hat keine Geometrie")
            continue
        min_v, max_v = bb
        dx = max_v.x - min_v.x
        dy = max_v.y - min_v.y
        dz = max_v.z - min_v.z

        # Boden Z ≈ 0
        if not (-0.025 <= min_v.z <= 0.025):
            errors.append(f"{cname}: min Z = {min_v.z:.4f} (erwartet ≈ 0.0)")

        # Masse im Soll
        for axis_name, val, (lo, hi) in [("X", dx, spec["dx"]), ("Y", dy, spec["dy"]), ("Z", dz, spec["dz"])]:
            if not (lo <= val <= hi):
                errors.append(f"{cname}: Mass {axis_name}={val:.2f} m ausserhalb Soll [{lo:.2f}, {hi:.2f}]")

        # Dreiecke (eindeutige Meshes ohne Instanzen & gesamt inkl. Instanzen)
        seen_meshes = set()
        unique_tris = 0
        total_tris = 0
        for obj in col.all_objects:
            if obj.type == 'MESH' and obj.data is not None:
                t = mesh_tris(obj.data)
                total_tris += t
                if obj.data.name not in seen_meshes:
                    seen_meshes.add(obj.data.name)
                    unique_tris += t
        if unique_tris > 300_000:
            errors.append(f"{cname}: unique_tris={unique_tris} > 300 000")

        # Abnehmbares Dach pruefen
        roof_info = "-"
        if spec["roof"]:
            roof_obj = col.all_objects.get(spec["roof"])
            if roof_obj is None:
                errors.append(f"{cname}: Dach-Leerobjekt '{spec['roof']}' fehlt")
                roof_info = "FEHLT"
            else:
                if roof_obj.type != 'EMPTY':
                    errors.append(f"{cname}: '{spec['roof']}' ist kein Empty ({roof_obj.type})")
                if not bool(roof_obj.get("abnehmbar", False)):
                    errors.append(f"{cname}: '{spec['roof']}' hat kein obj['abnehmbar']=True")
                if len(roof_obj.children) == 0:
                    errors.append(f"{cname}: '{spec['roof']}' hat keine Dachteile als Kinder")
                rz = roof_obj.location.z
                rlo, rhi = spec["roof_z"]
                if not (rlo <= rz <= rhi):
                    errors.append(f"{cname}: '{spec['roof']}' Z={rz:.2f} nicht auf Traufhoehe [{rlo}, {rhi}]")
                roof_info = f"{roof_obj.name} (Z={rz:.1f}, {len(roof_obj.children)} Kinder)"

        print(f"{cname:<22} | {dx:5.2f} x {dy:5.2f} x {dz:5.2f} m | {min_v.z:6.3f} | {unique_tris:11,d} | {total_tris:10,d} | {len(col.all_objects):4d} | {roof_info}")

    # 7. Vorschaubilder pruefen
    print("\n=== VORSCHAUBILDER ===")
    for fname in EXPECTED_PREVIEWS:
        p = VORSCHAU_DIR / fname
        if not p.exists():
            errors.append(f"Vorschaubild fehlt: vorschau/{fname}")
            print(f"  FEHLT: {fname}")
        else:
            sz = png_size(p)
            if sz != (1600, 1000):
                errors.append(f"Vorschaubild {fname}: falsche Aufloesung {sz} (erwartet 1600x1000)")
            print(f"  OK: {fname:<34} {sz[0]}x{sz[1]} ({p.stat().st_size // 1024} KB)")

    print(f"\nGepackte Bilder: {[img.name for img in real_imgs]}")
    if warnings:
        print("\nWARNUNGEN:")
        for w in warnings:
            print("  -", w)
    if errors:
        print("\nFEHLER:")
        for e in errors:
            print("  -", e)
        sys.exit(1)

    print("\nALLE PRUEFUNGEN BESTANDEN!")


if __name__ == "__main__":
    main()
