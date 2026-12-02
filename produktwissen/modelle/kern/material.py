"""Inhalt: Materialien nach Modellvertrag – RAL-Pulverlack als Farbzonen (ZONE_*), feste Werkstoffe (MAT_*),
prozedural erzeugte, exportierbare Bildtexturen (Holz, Feinstruktur) und Umfärben für Prüf-Renderings.

Farbzonen tragen die Standard-RAL-Farbe als Grundfarbe; Struktur nur über Normal-/Rauheitskarte, damit die Plattform
korrekt umfärben kann. Hex-Werte stammen aus `kern/ral_farben.json` (= Plattform `RAL_COLORS`, surface-library.js).
"""
import json
import math
import os

import bpy

RAL_DATEI = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ral_farben.json")  # = Plattform RAL_COLORS

# Ergänzungen, die in der Plattformliste fehlen (Hex nach RAL-Referenz, Belegklasse C)
RAL_ZUSATZ = {
    "1015": {"name": "Hellelfenbein", "hex": "#E6D2B5"},
    "2000": {"name": "Gelborange", "hex": "#DA6E00"},
    "3004": {"name": "Purpurrot", "hex": "#6B1C23"},
    "5002": {"name": "Ultramarinblau", "hex": "#00387B"},
    "5017": {"name": "Verkehrsblau", "hex": "#005B8C"},
    "6005": {"name": "Moosgrün", "hex": "#0F4336"},
    "6029": {"name": "Minzgrün", "hex": "#00693C"},
    "7001": {"name": "Silbergrau", "hex": "#8C969D"},
    "7004": {"name": "Signalgrau", "hex": "#9EA0A1"},
    "7015": {"name": "Schiefergrau", "hex": "#51565C"},
    "7030": {"name": "Steingrau", "hex": "#939388"},
    "7032": {"name": "Kieselgrau", "hex": "#B9B9A8"},
    "7038": {"name": "Achatgrau", "hex": "#B0B0A9"},
    "7040": {"name": "Fenstergrau", "hex": "#9DA3A6"},
    "9002": {"name": "Grauweiß", "hex": "#D7D5CB"},
    "9011": {"name": "Graphitschwarz", "hex": "#1C1C1F"},
    "9017": {"name": "Verkehrsschwarz", "hex": "#1E1E20"},
}


def ral_tabelle():
    farben = {}
    try:
        with open(RAL_DATEI, encoding="utf-8") as f:
            farben.update(json.load(f)["colors"])
    except OSError:
        pass
    for k, v in RAL_ZUSATZ.items():
        farben.setdefault(k, v)
    return farben


def hex_zu_linear(hexwert):
    """sRGB-Hex (#RRGGBB) -> lineares RGBA (für Principled BSDF / glTF baseColorFactor)."""
    h = hexwert.lstrip("#")
    rgb = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]

    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (lin(rgb[0]), lin(rgb[1]), lin(rgb[2]), 1.0)


def _bsdf(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def _setze(bsdf, namen, wert):
    for n in namen:
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = wert
            return True
    return False


def basis(name, farbe_lin, metallic=0.0, rauheit=0.5, alpha=1.0, extras=None, ersetzen=False):
    """Principled-Material mit glTF-tauglichen Parametern; vorhandenes Material gleichen Namens wird wiederverwendet."""
    mat = bpy.data.materials.get(name)
    if mat is not None and not ersetzen:
        return mat
    if mat is None:
        mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    b = _bsdf(mat)
    b.inputs["Base Color"].default_value = farbe_lin
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rauheit
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
        for attr, wert in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
            try:
                setattr(mat, attr, wert)
            except (AttributeError, TypeError):
                pass
    mat.diffuse_color = farbe_lin
    if extras:
        for k, v in extras.items():
            mat[k] = v
    return mat


def ral(ral_code, zone=None, glanz="feinstruktur", extras=None):
    """Pulverlack in RAL-Farbe. `zone` z. B. 'ZONE_DOOR' -> Materialname; ohne Zone 'RAL_<code>'.

    glanz: 'feinstruktur' (Rauheit 0,55, typischer Betriebseinrichtungslack), 'seidenmatt' (0,4), 'glatt' (0,3).
    """
    tab = ral_tabelle()
    code = str(ral_code)
    if code not in tab:
        raise KeyError(f"RAL {code} nicht in der Farbtabelle")
    eintrag = tab[code]
    rauh = {"feinstruktur": 0.55, "seidenmatt": 0.42, "glatt": 0.3}[glanz]
    metallic = 0.5 if eintrag.get("metallic") else 0.0
    name = zone or f"RAL_{code}"
    ex = {"ral": code, "ral_name": eintrag["name"], "hex": eintrag["hex"], "lack": glanz}
    if extras:
        ex.update(extras)
    return basis(name, hex_zu_linear(eintrag["hex"]), metallic, rauh, extras=ex)


def zone_umfaerben(zone, ral_code):
    """Färbt ein vorhandenes Zonenmaterial um (Prüf-Renderings, Farbvarianten)."""
    mat = bpy.data.materials[zone]
    eintrag = ral_tabelle()[str(ral_code)]
    b = _bsdf(mat)
    b.inputs["Base Color"].default_value = hex_zu_linear(eintrag["hex"])
    b.inputs["Metallic"].default_value = 0.5 if eintrag.get("metallic") else 0.0
    mat.diffuse_color = hex_zu_linear(eintrag["hex"])
    mat["ral"] = str(ral_code)
    mat["hex"] = eintrag["hex"]


# Feste Werkstoffe (MAT_*) – Werte als Belegklasse C (typische Erscheinung), Farbe je nach Foto anpassbar
WERKSTOFFE = {
    "MAT_ZINC": ("#B8BCC0", 1.0, 0.35),               # galvanisch verzinkt, blank
    "MAT_ZINC_YELLOW": ("#C9B467", 1.0, 0.35),        # gelb chromatiert
    "MAT_STAINLESS": ("#B4B7B9", 1.0, 0.25),          # Edelstahl gebürstet
    "MAT_CHROME": ("#E3E5E6", 1.0, 0.08),
    "MAT_ALU_ANODIZED": ("#C2C5C7", 1.0, 0.35),
    "MAT_ALU_BLANK": ("#BFC2C4", 1.0, 0.3),
    "MAT_STEEL_BLANK": ("#8E9194", 1.0, 0.4),
    "MAT_BRASS": ("#B5A06A", 1.0, 0.3),
    "MAT_BLACK_PLASTIC": ("#1B1C1E", 0.0, 0.45),
    "MAT_GREY_PLASTIC": ("#6E7173", 0.0, 0.5),
    "MAT_LIGHTGREY_PLASTIC": ("#BFC1BF", 0.0, 0.5),
    "MAT_RED_PLASTIC": ("#B0181C", 0.0, 0.45),
    "MAT_BLUE_PLASTIC": ("#1D4F91", 0.0, 0.45),
    "MAT_RUBBER": ("#161616", 0.0, 0.85),
    "MAT_FELT": ("#3A3A3A", 0.0, 0.95),
    "MAT_LED_GREEN": ("#22D04A", 0.0, 0.3),
    "MAT_LED_RED": ("#E02020", 0.0, 0.3),
    "MAT_DISPLAY_OFF": ("#20251F", 0.0, 0.2),
    "MAT_DISPLAY_ON": ("#FF3B2A", 0.0, 0.2),
    "MAT_LABEL_WHITE": ("#F2F2F0", 0.0, 0.6),
}


def werkstoff(name):
    if name not in WERKSTOFFE:
        raise KeyError(name)
    hx, met, rau = WERKSTOFFE[name]
    mat = basis(name, hex_zu_linear(hx), met, rau, extras={"werkstoff": name, "hex": hx})
    if name in ("MAT_LED_GREEN", "MAT_LED_RED", "MAT_DISPLAY_ON"):
        b = _bsdf(mat)
        _setze(b, ["Emission Color", "Emission"], hex_zu_linear(hx))
        _setze(b, ["Emission Strength"], 4.0)
    return mat


def glas(name="MAT_GLASS", farbe="#D8E2E4", alpha=0.25):
    mat = basis(name, hex_zu_linear(farbe), 0.0, 0.05, alpha=alpha, extras={"werkstoff": "ESG-Glas"})
    b = _bsdf(mat)
    _setze(b, ["Transmission Weight", "Transmission"], 0.0)
    return mat


# ---------------------------------------------------------------------------
# Prozedurale Bildtexturen (werden ins GLB eingebettet)
# ---------------------------------------------------------------------------

def _bild(name, groesse, pixel, nicht_farbe=False):
    img = bpy.data.images.get(name)
    if img is not None:
        bpy.data.images.remove(img)
    img = bpy.data.images.new(name, groesse, groesse, alpha=True)
    img.pixels.foreach_set(pixel)
    if nicht_farbe:
        img.colorspace_settings.name = "Non-Color"
    img.pack()
    return img


def holz_textur(name="TEX_BUCHE", groesse=512, hell="#D9B98C", dunkel="#B98F5E", maserung=38.0, seed=3):
    """Einfache, exportierbare Buchen-/Multiplex-Maserung (Streifen längs U, leichte Welle)."""
    import random
    rnd = random.Random(seed)
    h1, h2 = hex_zu_linear(hell), hex_zu_linear(dunkel)
    phasen = [rnd.uniform(0, 6.28) for _ in range(4)]
    px = []
    for y in range(groesse):
        for x in range(groesse):
            u, v = x / groesse, y / groesse
            welle = 0.015 * math.sin(6.28 * u * 2 + phasen[0]) + 0.006 * math.sin(6.28 * u * 7 + phasen[1])
            t = 0.5 + 0.5 * math.sin((v + welle) * maserung * 6.28 + 0.6 * math.sin(6.28 * u * 3 + phasen[2]))
            t = t ** 3 * 0.7 + 0.15 * (0.5 + 0.5 * math.sin(6.28 * (u * 40 + v * 3) + phasen[3]))
            t = max(0.0, min(1.0, t))
            px.extend([h1[i] * (1 - t) + h2[i] * t for i in range(3)] + [1.0])
    return _bild(name, groesse, px)


def holz(name="MAT_BEECH_MULTIPLEX_TOP", massstab_m=0.6, **kw):
    """Holzwerkstoff mit eingebetteter Maserung (UV in Metern -> 1 Kachel = massstab_m)."""
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = basis(name, (1, 1, 1, 1), 0.0, 0.55, extras={"werkstoff": "Holz"})
    nt = mat.node_tree
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = holz_textur("TEX_" + name, **kw)
    mapping = nt.nodes.new("ShaderNodeMapping")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping.inputs["Scale"].default_value = (1 / massstab_m, 1 / massstab_m, 1)
    nt.links.new(coord.outputs["UV"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
    nt.links.new(tex.outputs["Color"], _bsdf(mat).inputs["Base Color"])
    return mat


def kante(name="MAT_BEECH_MULTIPLEX_EDGE", hell="#D8BC92", dunkel="#A9804F", schichten=13, groesse=256):
    """Multiplex-Schichtkante: Furnierlagen als Streifen."""
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    h1, h2 = hex_zu_linear(hell), hex_zu_linear(dunkel)
    px = []
    for y in range(groesse):
        lage = int(y / groesse * schichten)
        f = h1 if lage % 2 == 0 else h2
        for _ in range(groesse):
            px.extend([f[0], f[1], f[2], 1.0])
    img = _bild("TEX_" + name, groesse, px)
    mat = basis(name, (1, 1, 1, 1), 0.0, 0.6, extras={"werkstoff": "Multiplex-Kante"})
    nt = mat.node_tree
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], _bsdf(mat).inputs["Base Color"])
    return mat


def anzeige_material(name, text_farbe="#FF3B2A"):
    """Leuchtsegment eines Displays (z. B. Hubtisch-Handschalter)."""
    mat = basis(name, hex_zu_linear(text_farbe), 0.0, 0.3, extras={"werkstoff": "LED-Segment"})
    b = _bsdf(mat)
    _setze(b, ["Emission Color", "Emission"], hex_zu_linear(text_farbe))
    _setze(b, ["Emission Strength"], 6.0)
    return mat


def alle_zonen():
    return sorted(m.name for m in bpy.data.materials if m.name.startswith("ZONE_"))


def ausgabe_ordner(pfad):
    os.makedirs(pfad, exist_ok=True)
    return pfad
