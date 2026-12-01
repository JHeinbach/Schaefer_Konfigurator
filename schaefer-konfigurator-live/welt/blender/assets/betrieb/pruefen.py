# =====================================================================
# SCHÄFER Produktwelt – Prüfskript für Bezirk „Produktion & Werkstatt“
# ---------------------------------------------------------------------
# Inhalt
#   1. Laden der erzeugten betrieb.blend und Prüfung der Sammlungen
#   2. Prüfung von Ursprung, Bodenlage (min Z ≈ 0), Maßen und Dreiecken
#   3. Prüfung von Instanz-Datenteilung, Material-Slot `tuer_farbe`,
#      abnehmbaren Dächern (`dach*` + `abnehmbar=True`) und Pflichtobjekten
#   4. Prüfung auf gepackte Bilder, saubere Licht-/Kamera-Trennung (`_hilfe`)
#      und vollständige Vorschaubilder (1600 × 1000 PNG)
#
# Ausführung (Blender 4.5 LTS headless):
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
#     --python welt/blender/assets/betrieb/pruefen.py
# =====================================================================

import struct
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ASSET_DIR = Path(__file__).resolve().parent
BLEND_PATH = ASSET_DIR / "betrieb.blend"
VORSCHAU_DIR = ASSET_DIR / "vorschau"

EINZELPRODUKTE = [
    "spind_ba26",
    "spind_reihe",
    "werkbank",
    "werkzeugschrank",
    "werkstattwagen",
    "materialschrank",
    "umweltschrank",
    "schliessfach",
]
ALLE_SAMMLUNGEN = EINZELPRODUKTE + ["fabrik"]

# Erwartete Soll-Maße (Breite X, Tiefe Y, Höhe Z) mit Toleranzbereichen in Metern
SOLL_MASSE = {
    "spind_ba26":      ((0.58, 0.63), (0.48, 0.55), (1.88, 1.94)),
    "spind_reihe":     ((3.55, 3.65), (0.82, 0.92), (2.15, 2.26)),
    "werkbank":        ((1.98, 2.04), (0.73, 0.80), (0.98, 1.08)),  # inkl. Schraubstock
    "werkzeugschrank": ((0.98, 1.04), (0.58, 0.65), (1.92, 1.98)),
    "werkstattwagen":  ((0.70, 0.88), (0.46, 0.56), (0.88, 0.96)),  # inkl. Schiebegriff
    "materialschrank": ((0.98, 1.04), (0.48, 0.56), (1.92, 1.98)),
    "umweltschrank":   ((0.98, 1.04), (0.48, 0.56), (1.92, 1.98)),
    "schliessfach":    ((1.18, 1.24), (0.48, 0.55), (1.82, 1.88)),
    "fabrik":          ((80.0, 110.0), (55.0, 80.0), (10.0, 13.0)),
}

ERWARTETE_VORSCHAU = [
    "spind_ba26.png",
    "spind_reihe.png",
    "werkbank.png",
    "werkzeugschrank.png",
    "werkstattwagen.png",
    "materialschrank.png",
    "umweltschrank.png",
    "schliessfach.png",
    "fabrik_luftbild.png",
    "fabrik_aufschnitt.png",
    "fabrik_umkleide.png",
    "fabrik_werkstatt.png",
]


def mesh_tris(mesh: bpy.types.Mesh) -> int:
    mesh.calc_loop_triangles()
    return len(mesh.loop_triangles)


def collection_stats(col: bpy.types.Collection) -> dict:
    pts = []
    seen_meshes: dict[str, int] = {}
    total_tris = 0
    mesh_obj_count = 0
    for obj in col.all_objects:
        if obj.type != "MESH":
            continue
        mesh_obj_count += 1
        t = mesh_tris(obj.data)
        total_tris += t
        seen_meshes[obj.data.name] = t
        for c in obj.bound_box:
            pts.append(obj.matrix_world @ Vector(c))
    if not pts:
        bmin = bmax = Vector((0, 0, 0))
    else:
        bmin = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        bmax = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return {
        "bmin": bmin,
        "bmax": bmax,
        "size": bmax - bmin,
        "center_xy": ((bmin.x + bmax.x) / 2.0, (bmin.y + bmax.y) / 2.0),
        "unique_tris": sum(seen_meshes.values()),
        "total_tris": total_tris,
        "unique_meshes": len(seen_meshes),
        "mesh_objs": mesh_obj_count,
    }


def read_png_size(path: Path) -> tuple[int, int]:
    with path.open("rb") as f:
        sig = f.read(8)
        if sig != b"\x89PNG\r\n\x1a\n":
            raise ValueError(f"Keine gültige PNG-Datei: {path}")
        _length = f.read(4)
        chunk_type = f.read(4)
        if chunk_type != b"IHDR":
            raise ValueError(f"Ungültiger PNG-Header: {path}")
        w, h = struct.unpack(">II", f.read(8))
        return w, h


def main() -> None:
    errors: list[str] = []
    warnings: list[str] = []

    if not BLEND_PATH.exists():
        print(f"FEHLER: {BLEND_PATH} existiert nicht.")
        sys.exit(1)

    bpy.ops.wm.open_mainfile(filepath=str(BLEND_PATH))
    bpy.context.view_layer.update()
    scene = bpy.context.scene

    # 1. Sammlungen prüfen
    top_cols = {c.name: c for c in scene.collection.children}
    for name in ALLE_SAMMLUNGEN:
        if name not in top_cols:
            errors.append(f"Pflicht-Sammlung fehlt: {name}")
    erlaubt = set(ALLE_SAMMLUNGEN) | {"_hilfe"}
    for name in top_cols:
        if name not in erlaubt:
            errors.append(f"Unerwartete Top-Level-Sammlung: {name}")
    if len(scene.collection.objects) > 0:
        loose = [o.name for o in scene.collection.objects]
        errors.append(f"Lose Objekte direkt in Scene Collection: {loose}")

    # 2. Keine Lampen/Kameras außerhalb `_hilfe`, keine Welteinstellungen
    hilfe_objs = set(top_cols["_hilfe"].all_objects) if "_hilfe" in top_cols else set()
    for obj in bpy.data.objects:
        if obj.type in ("LIGHT", "CAMERA") and obj not in hilfe_objs:
            errors.append(f"{obj.type} außerhalb _hilfe gefunden: {obj.name}")
    if scene.world is not None:
        errors.append(f"Welt-Einstellung noch gesetzt: {scene.world.name}")

    # 3. Bilder geprüft & gepackt
    if len(bpy.data.images) == 0:
        warnings.append("Keine Bilder in bpy.data.images (keine Logos eingebunden?).")
    for img in bpy.data.images:
        if img.name == "Render Result" or img.name == "Viewer Node":
            continue
        if img.packed_file is None:
            errors.append(f"Bild nicht gepackt: {img.name} ({img.filepath})")

    # 4. Material-Slot `tuer_farbe` auf `spind_ba26`
    if "tuer_farbe" not in bpy.data.materials:
        errors.append("Material `tuer_farbe` fehlt.")
    if "spind_ba26" in top_cols:
        ba26_doors = [o for o in top_cols["spind_ba26"].all_objects if o.name.startswith("tuer_")]
        if len(ba26_doors) < 2:
            errors.append("`spind_ba26` hat weniger als 2 Tür-Objekte `tuer_*`.")
        for d in ba26_doors:
            if "tuer_farbe" not in [s.name for s in d.material_slots]:
                errors.append(f"Material-Slot `tuer_farbe` fehlt an {d.name}")

    # 5. Instanz-Teilung prüfen (`spind_reihe` muss Daten von `spind_ba26` teilen)
    if "spind_ba26" in top_cols and "spind_reihe" in top_cols:
        ba26_meshes = {o.data for o in top_cols["spind_ba26"].all_objects if o.type == "MESH"}
        reihe_meshes = {o.data for o in top_cols["spind_reihe"].all_objects if o.type == "MESH"}
        if not (ba26_meshes & reihe_meshes):
            errors.append("`spind_reihe` teilt keine Mesh-Daten mit `spind_ba26` (Instanzierung fehlt).")

    # 6. Abnehmbare Dächer & Pflichtobjekte in `fabrik`
    if "fabrik" in top_cols:
        fcol = top_cols["fabrik"]
        f_objs = {o.name: o for o in fcol.all_objects}
        roofs = [o for o in fcol.all_objects if o.type == "EMPTY" and o.name.startswith("dach") and o.get("abnehmbar") is True]
        roof_names = {r.name for r in roofs}
        for req_roof in ("dach", "dach_buero"):
            if req_roof not in roof_names:
                errors.append(f"Abnehmbares Dach-Leerobjekt fehlt oder ohne abnehmbar=True: {req_roof}")
        for r in roofs:
            if len(r.children) == 0:
                errors.append(f"Abnehmbares Dach hat keine Kinder: {r.name}")
        for req_obj in ("technik_rack_ip54", "technik_rack_netzwerk", "platz_micro_dc"):
            if req_obj not in f_objs:
                errors.append(f"Pflichtobjekt in `fabrik` fehlt: {req_obj}")
        if "platz_micro_dc" in f_objs:
            pobj = f_objs["platz_micro_dc"]
            ppts = [pobj.matrix_world @ Vector(c) for c in pobj.bound_box]
            px = max(p.x for p in ppts) - min(p.x for p in ppts)
            py = max(p.y for p in ppts) - min(p.y for p in ppts)
            dims = sorted([px, py])
            if not (1.8 <= dims[0] <= 2.6 and 2.8 <= dims[1] <= 3.3):
                errors.append(f"`platz_micro_dc` Maße außerhalb 3 × 2 m: {px:.2f} × {py:.2f} m")

    # 7. Maße, Ursprung/Boden und Dreiecke je Sammlung
    print("\n=== Übersicht Sammlungen (Maße in m, Dreiecke eindeutig / gesamt) ===")
    print(f"{'Sammlung':<18} {'B × T × H (m)':<24} {'min Z':>7} {'Mitte XY':<16} {'Obj/Mesh':>9} {'Tris uniq':>10} {'Tris ges':>10}")
    print("-" * 100)
    for name in ALLE_SAMMLUNGEN:
        if name not in top_cols:
            continue
        st = collection_stats(top_cols[name])
        sx, sy, sz = st["size"]
        cx, cy = st["center_xy"]
        print(
            f"{name:<18} {sx:5.2f} × {sy:5.2f} × {sz:5.2f}    "
            f"{st['bmin'].z:7.3f} ({cx:+5.2f},{cy:+5.2f})   "
            f"{st['mesh_objs']:>4}/{st['unique_meshes']:<4} {st['unique_tris']:>10,} {st['total_tris']:>10,}"
        )
        # Boden Z ≈ 0
        if abs(st["bmin"].z) > 0.03:
            errors.append(f"{name}: min Z = {st['bmin'].z:.3f} m (Soll ≈ 0.000 m)")
        # XY-Mitte nahe Ursprung
        tol_xy = 2.0 if name == "fabrik" else 0.12
        if abs(cx) > tol_xy or abs(cy) > tol_xy:
            errors.append(f"{name}: XY-Mitte ({cx:.2f}, {cy:.2f}) zu weit vom Ursprung (Toleranz ±{tol_xy} m)")
        # Sollmaße
        (x0, x1), (y0, y1), (z0, z1) = SOLL_MASSE[name]
        if not (x0 <= sx <= x1 and y0 <= sy <= y1 and z0 <= sz <= z1):
            errors.append(f"{name}: Maße {sx:.2f}×{sy:.2f}×{sz:.2f} m außerhalb Soll ({x0}-{x1} × {y0}-{y1} × {z0}-{z1})")
        # Dreieckslimits
        limit = 300_000 if name == "fabrik" else 40_000
        if st["unique_tris"] > limit:
            errors.append(f"{name}: eindeutige Dreiecke {st['unique_tris']:,} > Limit {limit:,}")
        if st["total_tris"] > limit:
            warnings.append(f"{name}: Gesamt-Dreiecke inkl. Instanzen {st['total_tris']:,} > {limit:,} (eindeutig: {st['unique_tris']:,})")

    # 8. Vorschaubilder prüfen (existierend + 1600 × 1000 PNG)
    print("\n=== Vorschaubilder ===")
    for fname in ERWARTETE_VORSCHAU:
        p = VORSCHAU_DIR / fname
        if not p.exists():
            errors.append(f"Vorschaubild fehlt: {p}")
            continue
        try:
            w, h = read_png_size(p)
            kb = p.stat().st_size / 1024.0
            print(f"  OK  {fname:<26} {w}×{h} px  ({kb:6.1f} KB)")
            if (w, h) != (1600, 1000):
                errors.append(f"Vorschaubild falsche Auflösung: {fname} ({w}×{h}, Soll 1600×1000)")
        except Exception as exc:
            errors.append(f"Vorschaubild defekt: {fname} ({exc})")

    print("\n=== Gepackte Bilder ===")
    for img in bpy.data.images:
        if img.name in ("Render Result", "Viewer Node"):
            continue
        status = "GEPACKT" if img.packed_file is not None else "NICHT GEPACKT"
        print(f"  [{status}] {img.name} ({img.size[0]}×{img.size[1]})")

    if warnings:
        print("\n=== Hinweise ===")
        for w in warnings:
            print(f"  WARN: {w}")

    if errors:
        print("\n=== FEHLER ===")
        for e in errors:
            print(f"  FAIL: {e}")
        sys.exit(1)

    print("\nPRÜFUNG BESTANDEN: Alle Vorgaben aus SPEC.md und Auftrag #36 erfüllt.")


if __name__ == "__main__":
    main()
