# Inhalt: Vertrag der 17 Pflanzen, Blattatlanten und gespeicherte Blender-Bibliothek prüfen.
"""python3 -B pruefen.py prüft die Quelldaten. In Blender wird die .blend erneut geöffnet."""
import math
import runpy
import struct
import zlib
from pathlib import Path

HERE = Path(__file__).resolve().parent
# (Art, Sollhöhe min/max in Metern, maximale Dreieckszahl).
SOLL = {
    "linde_1": ("linde", 14, 18, 60_000), "linde_2": ("linde", 14, 18, 60_000),
    "ahorn_1": ("ahorn", 12, 16, 60_000), "ahorn_2": ("ahorn", 12, 16, 60_000),
    "eiche_1": ("eiche", 16, 20, 60_000), "birke_1": ("birke", 12, 15, 60_000),
    "birke_2": ("birke", 12, 15, 60_000), "kastanie_1": ("kastanie", 14, 14, 60_000),
    "platane_1": ("platane", 18, 18, 60_000), "strassenbaum_1": ("linde", 8, 10, 30_000),
    "strassenbaum_2": ("ahorn", 8, 10, 30_000), "obstbaum_1": ("apfel", 5, 5, 60_000),
    "busch_1": ("hasel", 1.5, 3, 12_000), "busch_2": ("hartriegel", 1.5, 3, 12_000),
    "busch_3": ("liguster", 1.5, 3, 12_000), "hecke_10m": ("hainbuche", 1.6, 1.6, 15_000),
    "nadelbaum_1": ("fichte", 18, 18, 60_000),
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def check_geometry(name, wood, foliage, triangles):
    _, min_h, max_h, budget = SOLL[name]
    points = wood + foliage
    require(all(math.isfinite(v) for point in points for v in point), name + ": ungültiger Koordinatenwert")
    axes = list(zip(*points))
    lo, hi = tuple(map(min, axes)), tuple(map(max, axes))
    dx, dy, dz = (b-a for a, b in zip(lo, hi))
    require(abs(lo[2]) < 1e-5 and min_h-.001 <= dz <= max_h+.001, name + ": Boden oder Höhe")
    require(0 < triangles <= budget, f"{name}: {triangles} Dreiecke, Grenze {budget}")
    if name == "hecke_10m":
        require(abs(dx-10) < .001 and abs(dy-.8) < .001, name + ": Schnittmaße")
        require(abs(lo[0]+hi[0]) < .001 and abs(lo[1]+hi[1]) < .001, name + ": Bodenmitte")
    else:
        # Erster Stammfuß-Ring liegt waagerecht auf Z=0 und umschließt den Ursprung.
        n = 7 if name.startswith("busch") else 11 if name.startswith("nadel") else 12
        ring = wood[:n]
        require(all(abs(p[2]) < 1e-5 for p in ring) and
                max(abs(sum(p[i] for p in ring)/n) for i in (0, 1)) < .001, name + ": Stammfuß")
    if name.startswith("strassenbaum"):
        require(min(z for x, y, z in foliage) > 2.7, name + ": Lichtraum")
    if name.startswith(("birke", "nadelbaum")):
        require(max(dx, dy) < .57*dz, name + ": schlanke Silhouette")
    if name.startswith("eiche"):
        require(min(dx, dy) > .85*dz, name + ": breite Krone")
    return dx, dy, dz


def check_atlases(core):
    tile = core["TILE"]
    side = 2*tile
    for species in sorted({v[0] for v in SOLL.values()}):
        pixels = core["atlas"](species)
        require(len(pixels) == 4*side*side, species + ": RGBA-Größe")
        variants = set()
        fractions = []
        for j in range(4):
            alpha = bytearray()
            for y in range(tile):
                pos = 4*((y+(j//2)*tile)*side + (j%2)*tile)
                alpha.extend(pixels[pos+3:pos+4*tile:4])
            fill = sum(alpha)/(255*tile*tile)
            fractions.append(fill)
            require(.09 < fill < .72 and {0, 255}.issubset(alpha), species + ": Deckung")
            require(set(alpha) - {0, 255}, species + ": Kantenglättung")
            border = alpha[:tile] + alpha[-tile:] + alpha[::tile] + alpha[tile-1::tile]
            require(not any(border), species + ": ungenügender Rand zwischen Motiven")
            variants.add(bytes(alpha))
        require(len(variants) == 4, species + ": wiederholtes Motiv")
        print(f"{species:12} vier Motive, mittlere Alpha-Deckung {sum(fractions)/4:.1%}")


def check_source():
    core = runpy.run_path(str(HERE / "realbaum.py"))
    require([p.name for p in core["PLANTS"]] == list(SOLL), "Auswahl der 17 Pflanzen")
    print("Sammlung              X/m     Y/m     Z/m    Dreiecke   Blattkarten")
    for p in core["PLANTS"]:
        require(p.species == SOLL[p.name][0], p.name + ": Art")
        m = core["grow"](p)
        require(m == core["grow"](p), p.name + ": Geometrie bei Wiederholung verändert")
        tri = 0
        for mesh in (m.wood, m.foliage):
            for f in mesh.faces:
                require(3 <= len(f) == len(set(f)) and min(f) >= 0 and max(f) < len(mesh.vertices),
                        p.name + ": Polygonindizes")
                a, b, c = (mesh.vertices[j] for j in f[:3])
                normal = core["cross"](core["sub"](b, a), core["sub"](c, a))
                require(core["dot"](normal, normal) > 1e-26, p.name + ": entartetes Polygon")
                tri += len(f)-2
        require(len(m.wood.vertices) == len(m.wood.radii) and min(m.wood.radii) > 0, p.name + ": Rinde")
        require(len(m.foliage.tiles) == len(m.foliage.faces) and set(m.foliage.tiles) == set(range(4))
                and all(len(f) == 4 for f in m.foliage.faces), p.name + ": Blattkarten")
        x, y, z = check_geometry(p.name, m.wood.vertices, m.foliage.vertices, tri)
        print(f"{p.name:18} {x:7.3f} {y:7.3f} {z:7.3f} {tri:10d} {len(m.foliage.faces):12d}")
    check_atlases(core)


def check_scene(bpy):
    scene = bpy.context.scene
    require(scene.world is None and scene.camera is None and not scene.collection.objects, "Szenenwurzel")
    require(scene.unit_settings.system == "METRIC" and scene.unit_settings.scale_length == 1, "Metermaß")
    require({c.name for c in scene.collection.children} == set(SOLL)
            and {c.name for c in bpy.data.collections} == set(SOLL), "Sammlungsliste")
    require(all(o.type == "MESH" and len(o.users_collection) == 1 for o in bpy.data.objects),
            "Fremdobjekt in der Bibliothek")
    for name, (species, _, _, _) in SOLL.items():
        col = bpy.data.collections[name]
        require(not col.children and not col.hide_render and col.instance_offset.length < 1e-6,
                name + ": Sammlungsstruktur")
        require({o.name for o in col.objects} == {name+"_holz", name+"_triebe"}, name + ": Objektliste")
        vertices = []
        tris = 0
        for suffix in ("holz", "triebe"):
            obj = col.objects[name + "_" + suffix]
            require(not obj.hide_render and obj.matrix_world.is_identity and not obj.modifiers,
                    obj.name + ": Transformation oder Modifier")
            mesh = obj.data
            mesh.calc_loop_triangles()
            tris += len(mesh.loop_triangles)
            vertices.append([tuple(v.co) for v in mesh.vertices])
            material = mesh.materials[0]
            leaf = suffix == "triebe"
            require(material.name == "realbaum_"+species+("_laub" if leaf else "_rinde"), obj.name + ": Material")
            bsdf = material.node_tree.nodes.get("Principled BSDF")
            require(bsdf and bsdf.inputs["Base Color"].is_linked, obj.name + ": Principled-Farbe")
            if leaf:
                require(all(len(f.vertices) == 4 for f in mesh.polygons), obj.name + ": Blattquads")
                uvs = mesh.uv_layers.get("Blattatlas")
                require(uvs and len(uvs.uv) == len(mesh.loops), obj.name + ": UV-Ebene")
                corners = set()
                for poly in mesh.polygons:
                    coords = [tuple(uvs.uv[i].vector) for i in poly.loop_indices]
                    x, y = coords[0]
                    require(coords == [(x,y), (x+.5,y), (x+.5,y+.5), (x,y+.5)], obj.name + ": UV-Rechteck")
                    corners.add((x,y))
                require(corners == {(0,0), (.5,0), (0,.5), (.5,.5)}, obj.name + ": Atlasbelegung")
                links = bsdf.inputs["Alpha"].links
                require(len(links) == 1 and links[0].from_socket.name == "Alpha" and
                        links[0].from_node.type == "TEX_IMAGE", obj.name + ": Alpha-Verbindung")
                image = links[0].from_node.image
                require(image and image.name == "realbaum_"+species and image.packed_file and
                        tuple(image.size) == (512, 512) and image.filepath == "//texturen/"+species+".png",
                        obj.name + ": gepackter Atlas")
                require(image.packed_file.data == (HERE / "texturen" / (species+".png")).read_bytes(),
                        obj.name + ": eingebettete PNG-Daten")
                require(bsdf.inputs["Transmission Weight"].default_value > 0 and
                        any(n.type == "OBJECT_INFO" and n.outputs["Random"].is_linked for n in material.node_tree.nodes),
                        obj.name + ": Transmission oder Instanzfarbe")
            else:
                require(mesh.attributes.get("astradius") and bsdf.inputs["Normal"].is_linked,
                        obj.name + ": Rindenstruktur")
        check_geometry(name, *vertices, tris)
    print("17 Blender-Sammlungen, Maße, Dreiecke, UVs, Rinde und gepackte Materialien geprüft.")


def check_png(path, size, color_types):
    with path.open("rb") as f:
        require(f.read(8) == b"\x89PNG\r\n\x1a\n", str(path) + ": PNG-Signatur")
        first = True
        compressed = 0
        while True:
            header = f.read(8)
            require(len(header) == 8, str(path) + ": unvollständiger PNG-Chunk")
            length, kind = struct.unpack(">I4s", header)
            data = f.read(length)
            require(len(data) == length and f.read(4) == struct.pack(">I", zlib.crc32(kind+data)),
                    str(path) + ": CRC")
            if first:
                require(kind == b"IHDR" and length == 13 and struct.unpack(">II", data[:8]) == size and
                        data[9] in color_types, str(path) + ": PNG-Abmessungen oder Kanäle")
                first = False
            if kind == b"IDAT":
                compressed += length
            if kind == b"IEND":
                require(length == 0 and compressed and not f.read(1), str(path) + ": PNG-Ende")
                break


def check_pngs():
    for name in SOLL:
        check_png(HERE / "vorschau" / (name+".png"), (1600, 1000), {2, 6})
    for species in {v[0] for v in SOLL.values()}:
        check_png(HERE / "texturen" / (species+".png"), (512, 512), {6})
    print("17 Vorschau-PNGs und 12 RGBA-Texturen geprüft.")


if __name__ == "__main__":
    try:
        import bpy
    except ModuleNotFoundError:
        check_source()
    else:
        bpy.ops.wm.open_mainfile(filepath=str(HERE / "realbaum.blend"))
        check_scene(bpy)
        check_pngs()
