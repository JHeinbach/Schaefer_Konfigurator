"""Inhalt: Prüfungen für jedes Modell – Namen, Materialien, Extras/Belegklassen, Maße gegen Sollwerte, Netzqualität
(offene Kanten je Teil, Nullflächen) und Bewegungstests (Kollisionen zwischen bewegten und festen Teilen über den ganzen
Bewegungsweg, Endanschläge). Ergebnis als dict für den Prüfbericht.
"""
import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from . import export, geo, szene

S = geo.S
PFLICHT_EXTRAS = ("component_id", "component_name", "part_group", "verification_level", "source_reference")


def _meshes():
    return [o for o in bpy.data.objects if o.type == "MESH" and o.get("rolle") != "anzeige_segment"]


def vertrag():
    fehler, hinweise = [], []
    namen = [o.name for o in bpy.data.objects]
    if len(namen) != len(set(namen)):
        fehler.append("Knotennamen nicht eindeutig")
    for o in _meshes():
        if not o.data.materials or o.data.materials[0] is None:
            fehler.append(f"{o.name}: kein Material")
        else:
            m = o.data.materials[0].name
            if not m.startswith(("ZONE_", "MAT_", "RAL_")):
                fehler.append(f"{o.name}: Materialname '{m}' nicht nach Vertrag (ZONE_/MAT_/RAL_)")
        fehlt = [k for k in PFLICHT_EXTRAS if o.get(k) in (None, "")]
        if fehlt:
            fehler.append(f"{o.name}: Extras fehlen {fehlt}")
        elif o.get("verification_level") not in ("A", "B", "C", "D"):
            fehler.append(f"{o.name}: Belegklasse ungültig")
    return fehler, hinweise


def netz(geschlossen_erwartet=True):
    """Offene Kanten und Nullflächen je Teil (Blechteile sollen geschlossene Körper sein)."""
    out = []
    for o in _meshes():
        bm = bmesh.new()
        bm.from_mesh(o.data)
        offen = sum(1 for e in bm.edges if not e.is_manifold)
        null = sum(1 for f in bm.faces if f.calc_area() < 1e-12)
        bm.free()
        if (offen and geschlossen_erwartet and not o.get("offen_erlaubt")) or null:
            out.append({"teil": o.name, "offene_kanten": offen, "nullflaechen": null})
    return out


def masse(soll_mm, toleranz=0.5):
    """soll_mm: {'breite':…, 'tiefe':…, 'hoehe':…} -> Abweichungen über Toleranz."""
    lo, hi = export.huelle_mm()
    ist = {"breite": hi[0] - lo[0], "tiefe": hi[1] - lo[1], "hoehe": hi[2] - lo[2]}
    abw = {k: round(ist[k] - v, 2) for k, v in soll_mm.items() if v is not None and abs(ist[k] - v) > toleranz}
    return ist, abw


def _bvh(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.transform(o.matrix_world)
    t = BVHTree.FromBMesh(bm, epsilon=0.0)
    bm.free()
    return t


def _unter(knoten):
    out, stapel = [], [knoten]
    while stapel:
        k = stapel.pop()
        for c in k.children:
            stapel.append(c)
            if c.type == "MESH" and c.get("rolle") != "anzeige_segment":
                out.append(c)
    return out


def kollisionen(schritte=12, erlaubt=()):
    """Für jede Bewegung: Teile unter dem Knoten gegen alle übrigen Teile über den Weg von->bis.

    erlaubt: Paare (teilname_a, teilname_b) oder Gruppen-Namen (part_group), die sich berühren dürfen (Scharnierbolzen,
    Puffer im Anschlag). Gibt je Bewegung die Paare mit Durchdringung zurück (Dreiecks-Schnitt, Berührung zählt mit –
    darum Kontaktpaare gezielt freigeben).
    """
    erg = {}
    erlaubt = {frozenset(p) if isinstance(p, (tuple, list)) else p for p in erlaubt}
    for b in szene.bewegungen():
        beweglich = _unter(b.knoten)
        if not beweglich:
            continue
        fest = [o for o in _meshes() if o not in beweglich]
        treffer = {}
        for i in range(schritte + 1):
            szene.grundstellung()
            b.setzen(b.von + (b.bis - b.von) * i / schritte)
            geo.welt_aktualisieren()
            bw = [(o, _bvh(o)) for o in beweglich]
            for f in fest:
                tf = None
                for o, tb in bw:
                    if frozenset((o.name, f.name)) in erlaubt or o.get("part_group") in erlaubt and \
                            o.get("part_group") == f.get("part_group"):
                        continue
                    if not _boxen_ueberlappen(o, f):
                        continue
                    tf = tf or _bvh(f)
                    if tb.overlap(tf):
                        treffer.setdefault((o.name, f.name), []).append(round(b.von + (b.bis - b.von) * i / schritte, 2))
        if treffer:
            erg[b.id] = [{"bewegt": a, "fest": c, "bei": w} for (a, c), w in treffer.items()]
    szene.grundstellung()
    return erg


def _boxen_ueberlappen(a, b, rand=1e-4):
    def box(o):
        pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
        return Vector(map(min, *pts)) if False else (Vector([min(p[i] for p in pts) for i in range(3)]),
                                                     Vector([max(p[i] for p in pts) for i in range(3)]))
    (a0, a1), (b0, b1) = box(a), box(b)
    return all(a0[i] <= b1[i] + rand and b0[i] <= a1[i] + rand for i in range(3))


def alles(soll_mm=None, erlaubt=(), kollision=True):
    f, h = vertrag()
    bericht = {"vertrag_fehler": f, "hinweise": h, "netz": netz()}
    if soll_mm:
        ist, abw = masse(soll_mm)
        bericht["masse_ist"] = {k: round(v, 2) for k, v in ist.items()}
        bericht["masse_abweichung"] = abw
    if kollision:
        bericht["kollisionen"] = kollisionen(erlaubt=erlaubt)
    bericht["ok"] = not f and not bericht.get("masse_abweichung") and not bericht.get("kollisionen")
    return bericht
