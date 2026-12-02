"""Inhalt: Szene, Produktwurzel, Bewegungen (Tür, Schublade, Hub, Schloss) mit Animationsclips, abhängige Teile
(Riegel, Türbegrenzer-Arme, Auszugsschienen), Bedingungen (Schloss sperrt Griff) und 7-Segment-Anzeigen, die beim Fahren
die aktuelle Höhe zeigen.

Achsen: Blender Z oben, Vorderseite −Y. glTF/Plattform: Y oben, Vorderseite +Z.
Umrechnung Punkt (mm): (x, y, z)_Blender -> (x, z, −y)_glTF. Achse: X -> x, Y -> −z, Z -> y (Vorzeichen wandert in von/bis).

Bewegungen werden doppelt beschrieben:
1. als Knoten + Grenzen (`movements` im Modellvertrag; die Plattform bewegt den Knoten selbst),
2. als Animationsclip (NLA-Spur gleichen Namens über alle beteiligten Objekte; enthält auch abhängige Teile und
   Anzeigen). Plattform-Animationen (`animations`) verweisen auf diesen Clip.
"""
import math

import bpy
from mathutils import Vector

from . import geo, material

S = geo.S
BILDER_JE_SEKUNDE = 25

_ZUSTAND = {"wurzel": None, "bewegungen": [], "anzeigen": [], "abhaengig": {}, "bedingungen": []}


# ---------------------------------------------------------------------------
# Szene und Produkt
# ---------------------------------------------------------------------------

def neu():
    """Leere Szene (Werkseinstellungen), metrisch, 25 Bilder/s."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"
    sc.unit_settings.scale_length = 1.0
    sc.render.fps = BILDER_JE_SEKUNDE
    sc.frame_start = 0
    _ZUSTAND.update({"wurzel": None, "bewegungen": [], "anzeigen": [], "abhaengig": {}, "bedingungen": []})
    return sc


def produkt(name, extras=None):
    """Produktwurzel (Ursprung = Boden unter der Mitte der Grundfläche)."""
    ob = geo.leer(name, (0, 0, 0), extras=dict(extras or {}, rolle="produkt"))
    _ZUSTAND["wurzel"] = ob
    return ob


def wurzel():
    return _ZUSTAND["wurzel"]


# ---------------------------------------------------------------------------
# Koordinaten Blender <-> glTF/Plattform
# ---------------------------------------------------------------------------

def punkt_gltf(p_mm):
    x, y, z = p_mm
    return [round(x, 3), round(z, 3), round(-y, 3)]


def achse_gltf(achse):
    """Blender-Achse -> (glTF-Achse, Vorzeichen)."""
    return {"X": ("x", 1), "Y": ("z", -1), "Z": ("y", 1)}[achse.upper()]


# ---------------------------------------------------------------------------
# Bewegungen
# ---------------------------------------------------------------------------

class Bewegung:
    def __init__(self, bid, label, art, knoten, typ, achse, von, bis, drehpunkt_mm, grund=0.0, anschlag=None,
                 hinweis=""):
        self.id, self.label, self.art, self.knoten = bid, label, art, knoten
        self.typ, self.achse, self.von, self.bis = typ, achse.upper(), float(von), float(bis)
        self.drehpunkt_mm = tuple(drehpunkt_mm)
        self.grund = float(grund)          # Ausgangswert im Modell (Bauzustand)
        self.anschlag = anschlag           # Beschreibung des Endanschlags (z. B. Türbegrenzer 110°)
        self.hinweis = hinweis

    def setzen(self, wert):
        """Stellt den Knoten auf `wert` (Grad bzw. mm, absolut im Sinne von von/bis)."""
        d = wert - self.grund
        i = "XYZ".index(self.achse)
        if self.typ == "rotate":
            r = list(self.knoten.rotation_euler)
            r[i] = math.radians(d)
            self.knoten.rotation_euler = r
        else:
            loc = list(self.knoten.get("_grundlage", self.knoten.location))
            loc[i] = loc[i] + d * S
            self.knoten.location = loc
        for f in _ZUSTAND["abhaengig"].get(self.id, []):
            f(wert)

    def vertrag(self):
        """Eintrag für `model.movements` (Plattform)."""
        ax, vz = achse_gltf(self.achse)
        return {"id": self.id, "label": self.label, "kind": self.art, "type": self.typ, "axis": ax,
                "name": self.knoten.name, "from": round(vz * (self.von - self.grund), 3) + 0.0,
                "to": round(vz * (self.bis - self.grund), 3) + 0.0, "pivot": punkt_gltf(self.drehpunkt_mm)}


def bewegung(bid, label, art, knoten_name, eltern, drehpunkt_mm, typ="rotate", achse="Z", von=0.0, bis=90.0,
             grund=None, anschlag=None, hinweis="", extras=None):
    """Legt einen Bewegungsknoten am Drehpunkt an (Teile danach mit eltern=knoten erzeugen) und registriert ihn.

    art: 'door' | 'slide' | 'height' | 'custom' (Modellvertrag); typ: 'rotate' (Grad) | 'translate' (mm)
    grund: Wert, den das Modell im Bauzustand hat (Standard: von)
    """
    if not (bid and bid[0].isalpha() and bid.replace("_", "").replace("-", "").isalnum() and bid == bid.lower()):
        raise ValueError(f"Bewegungs-ID ungültig: {bid}")
    if any(b.id == bid for b in _ZUSTAND["bewegungen"]):
        raise ValueError(f"Bewegungs-ID doppelt: {bid}")
    kn = geo.leer(knoten_name, drehpunkt_mm, eltern=eltern,
                  extras=dict(extras or {}, rolle="bewegung", bewegung_id=bid, bewegung_art=art))
    kn["_grundlage"] = list(kn.location)
    b = Bewegung(bid, label, art, kn, typ, achse, von, bis, drehpunkt_mm, von if grund is None else grund,
                 anschlag, hinweis)
    _ZUSTAND["bewegungen"].append(b)
    return b


def bewegungen():
    return list(_ZUSTAND["bewegungen"])


def finde(bid):
    return next(b for b in _ZUSTAND["bewegungen"] if b.id == bid)


def abhaengig(bid, funktion):
    """Registriert eine Folgebewegung: funktion(wert) stellt abhängige Teile passend zu Bewegung `bid`."""
    _ZUSTAND["abhaengig"].setdefault(bid, []).append(funktion)


def bedingung(bid, braucht, beschreibung):
    """Fachliche Sperre, z. B. Tür nur bei offenem Riegel: braucht = {'bewegung': 'riegel', 'wert': 90}."""
    _ZUSTAND["bedingungen"].append({"bewegung": bid, "braucht": braucht, "beschreibung": beschreibung})


def bedingungen():
    return list(_ZUSTAND["bedingungen"])


def grundstellung():
    for b in _ZUSTAND["bewegungen"]:
        b.setzen(b.grund)
    geo.welt_aktualisieren()


# ---------------------------------------------------------------------------
# Animationsclips (NLA-Spuren, im glTF je Spurname ein Clip)
# ---------------------------------------------------------------------------

def _alle_animierten():
    return [o for o in bpy.data.objects if o.animation_data is not None]


def clip(clip_id, schritte, dauer_s=2.0):
    """Erzeugt einen Animationsclip.

    schritte: Liste [(bewegungs_id, von, bis), ...] – mehrere Bewegungen laufen gleichzeitig (z. B. Schloss + Tür
              nacheinander: als zwei Clips anlegen). Abhängige Teile und Anzeigen werden mit abgetastet.
    Jede beteiligte Objekt-Aktion bekommt eine NLA-Spur `clip_id`; der glTF-Export fasst gleichnamige Spuren zusammen.
    """
    sc = bpy.context.scene
    n = max(2, int(round(dauer_s * BILDER_JE_SEKUNDE)))
    beteiligt = {}
    for bid, von, bis in schritte:
        b = finde(bid)
        for f in range(n + 1):
            t = f / n
            b.setzen(von + (bis - von) * t)
            geo.welt_aktualisieren()
            for ob in _mitbewegte(b):
                beteiligt[ob.name] = ob
                _schluessel(ob, f, clip_id)
    for ob in beteiligt.values():
        _in_nla(ob, clip_id)
    nla(False)
    grundstellung()
    sc.frame_end = max(sc.frame_end, n)
    return clip_id


def nla(an):
    """NLA-Auswertung an (für den Export) oder aus (damit gesetzte Stellungen beim Rendern/Prüfen gelten)."""
    for o in bpy.data.objects:
        if o.animation_data is not None:
            o.animation_data.use_nla = bool(an)


def _mitbewegte(b):
    obs = [b.knoten]
    for o in bpy.data.objects:
        if o.get("folgt_bewegung") == b.id:
            obs.append(o)
    return obs


def _schluessel(ob, frame, clip_id):
    if ob.animation_data is None:
        ob.animation_data_create()
    act_name = f"{clip_id}__{ob.name}"
    act = bpy.data.actions.get(act_name) or bpy.data.actions.new(act_name)
    ob.animation_data.action = act
    for pfad in ("location", "rotation_euler", "scale"):
        ob.keyframe_insert(pfad, frame=frame)
    _interpolation(act, "CONSTANT" if ob.get("schritt_interpolation") else "LINEAR")


def _interpolation(act, art):
    try:
        kurven = act.fcurves
    except AttributeError:
        kurven = [fc for lay in act.layers for st in lay.strips for cb in st.channelbags for fc in cb.fcurves]
    for fc in kurven:
        for kp in fc.keyframe_points:
            kp.interpolation = art


def _in_nla(ob, clip_id):
    ad = ob.animation_data
    act = ad.action
    if act is None:
        return
    slot = getattr(ad, "action_slot", None)
    spur = ad.nla_tracks.new()
    spur.name = clip_id
    strip = spur.strips.new(clip_id, int(act.frame_range[0]), act)
    if slot is not None and hasattr(strip, "action_slot"):
        try:
            strip.action_slot = slot
        except (AttributeError, TypeError, RuntimeError):
            pass
    ad.action = None


# ---------------------------------------------------------------------------
# 7-Segment-Anzeige (z. B. Handschalter Hubtisch: zeigt die Höhe)
# ---------------------------------------------------------------------------

SEGMENTE = {  # Segment a–g je Ziffer
    "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc",
    "8": "abcdefg", "9": "abcdfg", "-": "g", " ": "", "E": "afged", "r": "eg", "H": "fbgec", "L": "fed", "o": "gcde",
}


class Anzeige:
    def __init__(self, name, ziffern, objekte, formatierer):
        self.name, self.ziffern, self.objekte, self.formatierer = name, ziffern, objekte, formatierer

    def zeigen(self, text):
        text = text.rjust(self.ziffern)[-self.ziffern:] if "." not in text else text
        zeichen, punkte = [], []
        for ch in text:
            if ch == "." and zeichen:
                punkte[-1] = True
            else:
                zeichen.append(ch)
                punkte.append(False)
        zeichen = ([" "] * self.ziffern + zeichen)[-self.ziffern:]
        punkte = ([False] * self.ziffern + punkte)[-self.ziffern:]
        for i, ch in enumerate(zeichen):
            an = set(SEGMENTE.get(ch, ""))
            for seg in "abcdefg":
                ob = self.objekte[(i, seg)]
                ob.scale = (1, 1, 1) if seg in an else (0, 0, 0)
            dp = self.objekte.get((i, "dp"))
            if dp is not None:
                dp.scale = (1, 1, 1) if punkte[i] else (0, 0, 0)

    def wert(self, x):
        self.zeigen(self.formatierer(x))

    def vertrag(self):
        return {"name": self.name, "ziffern": self.ziffern,
                "segmentknoten": f"{self.name}_Z<ziffer 0..{self.ziffern - 1}>_<a..g|dp>",
                "kodierung": SEGMENTE, "an": "Skalierung 1", "aus": "Skalierung 0"}


def anzeige_7seg(name, eltern, mitte_mm, ziffern=3, ziffer_h=8.0, staerke=0.6, ebene="XZ", w=0.0,
                 farbe="#FF3B2A", formatierer=None, punkt=True):
    """Baut eine 7-Segment-Anzeige (Segmente als eigene Objekte) in der Ebene XZ (Front, Blick aus −Y).

    mitte_mm: Mittelpunkt der Anzeige; w: Lage in Normalenrichtung (Y) – Segmente liegen 0,1 mm vor w.
    formatierer: Funktion Wert -> Text (Standard: ganze Zahl).
    """
    import bmesh
    mat = material.anzeige_material(f"MAT_DISPLAY_SEG_{name}", farbe)
    zh, zb = ziffer_h, ziffer_h * 0.55
    sw = staerke
    abstand = zb * 1.45
    objekte = {}
    x0 = mitte_mm[0] - (ziffern - 1) * abstand / 2
    zc = mitte_mm[2]
    # Segmentlage relativ zur Ziffermitte (Breite, Höhe, dx, dz)
    lage = {"a": (zb, sw, 0, zh / 2), "g": (zb, sw, 0, 0), "d": (zb, sw, 0, -zh / 2),
            "f": (sw, zh / 2, -zb / 2, zh / 4), "b": (sw, zh / 2, zb / 2, zh / 4),
            "e": (sw, zh / 2, -zb / 2, -zh / 4), "c": (sw, zh / 2, zb / 2, -zh / 4)}
    for i in range(ziffern):
        xc = x0 + i * abstand
        teile = list(lage.items()) + ([("dp", (sw * 1.2, sw * 1.2, zb / 2 + sw * 1.6, -zh / 2))] if punkt else [])
        for seg, (b, h, dx, dz) in teile:
            mx, mz = xc + dx, zc + dz
            bm = bmesh.new()
            poly = geo.abgerundetes_rechteck(b * 0.92, h * 0.88, min(b, h) * 0.45, 2)
            geo.platte(bm, poly, (), 0.1, "XZ", 0.0, (0.0, mitte_mm[1] + w - 0.15, 0.0))
            # Ursprung in die Segmentmitte (Skalierung 0 lässt das Segment am Ort verschwinden)
            for v in bm.verts:
                v.co.x += mx * S
                v.co.z += mz * S
            ob = geo.objekt(f"{name}_Z{i}_{seg}", bm, mat, eltern=eltern, ursprung=(mx, mitte_mm[1] + w, mz),
                            extras={"rolle": "anzeige_segment", "anzeige": name, "ziffer": i, "segment": seg},
                            uv=False)
            ob["schritt_interpolation"] = True
            objekte[(i, seg)] = ob
    anz = Anzeige(name, ziffern, objekte, formatierer or (lambda x: f"{int(round(x))}"))
    _ZUSTAND["anzeigen"].append(anz)
    return anz


def anzeige_koppeln(anz, bid, wert_aus_bewegung):
    """Lässt die Anzeige der Bewegung folgen: wert_aus_bewegung(bewegungswert) -> angezeigter Zahlenwert."""
    for ob in anz.objekte.values():
        ob["folgt_bewegung"] = bid
    abhaengig(bid, lambda w: anz.wert(wert_aus_bewegung(w)))


def anzeigen():
    return list(_ZUSTAND["anzeigen"])


# ---------------------------------------------------------------------------
# Zusammenfassung für Export
# ---------------------------------------------------------------------------

def vertrag_bewegungen():
    return [b.vertrag() for b in _ZUSTAND["bewegungen"]]


def beschreibung():
    return {
        "bewegungen": [dict(b.vertrag(), anschlag=b.anschlag, hinweis=b.hinweis) for b in _ZUSTAND["bewegungen"]],
        "bedingungen": bedingungen(),
        "anzeigen": [a.vertrag() for a in _ZUSTAND["anzeigen"]],
    }
