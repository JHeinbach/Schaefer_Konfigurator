"""Inhalt: Beschläge und Normteile als parametrische Bauteile mit Extras (Belegklasse, Quelle):
Schrauben (ISO 7380, ISO 4762), Muttern (ISO 4032), Scheiben (ISO 7089), Käfigmutter M6, Stellfuß, Gummipuffer,
Bolzenscharnier, Drehmuschelschloss (Griff + Schließkern + Riegel, mit Bewegungen und Sperre), Türbegrenzer (Gelenkarm,
folgt der Tür), Rasterleiste (echte Lochung), Kugelauszug (3-teilig, Mittelschiene halber Weg), Hubsäule (3 Stufen),
Handschalter mit 7-Segment-Anzeige.

Normteile = Belegklasse A (Normmaße). Herstellerspezifische Teile tragen die Klasse, die der Aufrufer belegt
(Standard C/D mit Hinweis) – Maße als Parameter, damit belegte Werte einfach eingesetzt werden können.
"""
import math

import bmesh
from mathutils import Matrix, Vector

from . import geo, lochung, material, szene

S = geo.S

# ISO 7380-1 Linsenkopf mit Innensechskant: d -> (dk, k, s)
ISO7380 = {3: (5.7, 1.65, 2.0), 4: (7.6, 2.2, 2.5), 5: (9.5, 2.75, 3.0), 6: (10.5, 3.3, 4.0), 8: (14.0, 4.4, 5.0),
           10: (17.5, 5.5, 6.0)}
# ISO 4762 Zylinderkopf: d -> (dk, k, s)
ISO4762 = {3: (5.5, 3.0, 2.5), 4: (7.0, 4.0, 3.0), 5: (8.5, 5.0, 4.0), 6: (10.0, 6.0, 5.0), 8: (13.0, 8.0, 6.0),
           10: (16.0, 10.0, 8.0)}
# ISO 4032 Sechskantmutter: d -> (s, m)
ISO4032 = {3: (5.5, 2.4), 4: (7.0, 3.2), 5: (8.0, 4.7), 6: (10.0, 5.2), 8: (13.0, 6.8), 10: (16.0, 8.4),
           12: (18.0, 10.8)}
# ISO 7089 Scheibe: d -> (d1, d2, h)
ISO7089 = {3: (3.2, 7.0, 0.5), 4: (4.3, 9.0, 0.8), 5: (5.3, 10.0, 1.0), 6: (6.4, 12.0, 1.6), 8: (8.4, 16.0, 1.6),
           10: (10.5, 20.0, 2.0), 12: (13.0, 24.0, 2.5)}


def extras(cid, name, gruppe, klasse, quelle, mat):
    return {"component_id": cid, "component_name": name, "part_group": gruppe, "verification_level": klasse,
            "source_reference": quelle, "material": mat}


def _richtung_matrix(ort, richtung):
    """Matrix, die +Z (lokale Bauteilachse) auf `richtung` dreht und nach `ort` (mm) schiebt."""
    q = Vector(richtung).normalized().to_track_quat("Z", "Y")
    m = q.to_matrix().to_4x4()
    m.translation = Vector(ort)
    return m


# ---------------------------------------------------------------------------
# Normteile
# ---------------------------------------------------------------------------

def schraube_iso7380(name, d, laenge, ort, richtung, eltern=None, mat="MAT_ZINC", gruppe="schrauben"):
    """Linsenkopfschraube: Kopfauflage bei `ort`, Schaft zeigt in `richtung` (in das Bauteil hinein)."""
    dk, k, s = ISO7380[d]
    bm = bmesh.new()
    prof = [(0.0, 0.0), (dk / 2, 0.0), (dk / 2, k * 0.18)]
    for i in range(1, 7):
        a = math.radians(90 * i / 6)
        prof.append((dk / 2 * math.cos(a) * 0.98 + 0.01, k * 0.18 + (k * 0.82) * math.sin(a)))
    prof[-1] = (0.0, k)
    geo.drehteil(bm, [(r, -z) for r, z in prof], seg=24)            # Kopf liegt auf −Z (Kopfseite)
    # Innensechskant als dunkle Vertiefung (eigenes Teil, gleiche Lage)
    geo.zylinder(bm, d / 2 * 0.94, laenge, (0, 0, laenge / 2), "Z", seg=16)
    geo.transformieren(bm, bm.verts, _richtung_matrix(ort, [-c for c in richtung]))
    ob = geo.objekt(name, bm, material.werkstoff(mat), eltern=eltern, ursprung=ort,
                    extras=extras(f"ISO7380-M{d}x{laenge}", f"Linsenkopfschraube ISO 7380 M{d}×{laenge}", gruppe, "A",
                                  "ISO 7380-1 (Kopfmaße)", mat), glatt_winkel=40)
    bm2 = bmesh.new()
    geo.platte(bm2, geo.sechseck(s), (), k * 0.55, "XY", -k - 0.01)
    geo.transformieren(bm2, bm2.verts, _richtung_matrix(ort, [-c for c in richtung]))
    geo.objekt(name + "_SK", bm2, material.werkstoff("MAT_BLACK_PLASTIC"), eltern=ob, ursprung=ort,
               extras=extras(f"ISO7380-M{d}-SK", "Innensechskant (Darstellung)", gruppe, "A", "ISO 7380-1", "dunkel"))
    return ob


def schraube_iso4762(name, d, laenge, ort, richtung, eltern=None, mat="MAT_ZINC", gruppe="schrauben"):
    dk, k, s = ISO4762[d]
    bm = bmesh.new()
    geo.drehteil(bm, [(0, 0), (dk / 2 - 0.3, 0), (dk / 2, -0.3), (dk / 2, -k + 0.4), (dk / 2 - 0.4, -k), (0, -k)],
                 seg=24)
    geo.zylinder(bm, d / 2 * 0.94, laenge, (0, 0, laenge / 2), "Z", seg=16)
    geo.transformieren(bm, bm.verts, _richtung_matrix(ort, [-c for c in richtung]))
    return geo.objekt(name, bm, material.werkstoff(mat), eltern=eltern, ursprung=ort,
                      extras=extras(f"ISO4762-M{d}x{laenge}", f"Zylinderschraube ISO 4762 M{d}×{laenge}", gruppe, "A",
                                    "ISO 4762", mat), glatt_winkel=40)


def mutter_iso4032(name, d, ort, richtung, eltern=None, mat="MAT_ZINC", gruppe="schrauben"):
    s, m = ISO4032[d]
    bm = bmesh.new()
    geo.platte(bm, geo.sechseck(s), [geo.kreis(d / 2, 16)], m, "XY", 0.0)
    geo.transformieren(bm, bm.verts, _richtung_matrix(ort, richtung))
    return geo.objekt(name, bm, material.werkstoff(mat), eltern=eltern, ursprung=ort,
                      extras=extras(f"ISO4032-M{d}", f"Sechskantmutter ISO 4032 M{d}", gruppe, "A", "ISO 4032", mat))


def scheibe_iso7089(name, d, ort, richtung, eltern=None, mat="MAT_ZINC", gruppe="schrauben"):
    d1, d2, h = ISO7089[d]
    bm = bmesh.new()
    geo.ring(bm, d2 / 2, d1 / 2, h, (0, 0, h / 2), "Z", 24)
    geo.transformieren(bm, bm.verts, _richtung_matrix(ort, richtung))
    return geo.objekt(name, bm, material.werkstoff(mat), eltern=eltern, ursprung=ort,
                      extras=extras(f"ISO7089-{d}", f"Scheibe ISO 7089 {d}", gruppe, "A", "ISO 7089", mat))


def kaefigmutter_m6(name, ort, richtung, eltern=None, gruppe="19zoll"):
    """Käfigmutter M6 für 9,5-mm-Vierkantloch (Klasse C: übliche Bauform, Maße Marktüblich)."""
    bm = bmesh.new()
    geo.quader(bm, 12.5, 1.0, 12.5, (0, -0.5, 0))                      # Flansch vor dem Profil
    geo.quader(bm, 9.3, 3.2, 9.3, (0, 1.6, 0))                         # Käfig im Loch
    geo.quader(bm, 9.0, 5.2, 9.0, (0, 4.8, 0))                         # Mutter hinter dem Profil
    m = _richtung_matrix(ort, richtung) @ Matrix.Rotation(math.radians(-90), 4, "X")
    geo.transformieren(bm, bm.verts, m)
    return geo.objekt(name, bm, material.werkstoff("MAT_ZINC"), eltern=eltern, ursprung=ort,
                      extras=extras("KAEFIGMUTTER-M6", "Käfigmutter M6", gruppe, "C", "marktübliche Bauform", "Zink"))


# ---------------------------------------------------------------------------
# Füße, Puffer
# ---------------------------------------------------------------------------

def stellfuss(name, ort, gewinde=8, teller_d=30.0, hoehe=18.0, verstellweg=25.0, eltern=None, klasse="C",
              quelle="Bodenausgleich lt. Katalog; Bauform typ. Nivellierfuß"):
    """Nivellierfuß: Teller (Kunststoff) + Gewindebolzen + Kontermutter. `ort` = Unterkante Teller (Boden)."""
    bm = bmesh.new()
    geo.drehteil(bm, [(0, 0), (teller_d / 2, 0), (teller_d / 2, 3), (teller_d / 2 - 3, 7), (6, 9), (0, 9)], seg=32)
    for v in bm.verts:
        v.co += Vector(ort) * S
    fuss = geo.objekt(name, bm, material.werkstoff("MAT_BLACK_PLASTIC"), eltern=eltern, ursprung=ort,
                      extras=extras("STELLFUSS", "Stellfuß (Nivellierfuß)", "fuesse", klasse, quelle, "Kunststoff"),
                      glatt_winkel=35)
    bm = bmesh.new()
    geo.zylinder(bm, gewinde / 2, hoehe, (ort[0], ort[1], ort[2] + 9 + hoehe / 2 - 2), "Z", 16)
    geo.objekt(name + "_BOLZEN", bm, material.werkstoff("MAT_ZINC"), eltern=fuss,
               extras=extras("STELLFUSS-BOLZEN", f"Gewindebolzen M{gewinde}", "fuesse", klasse, quelle, "Zink"))
    s, m = ISO4032.get(gewinde, (13.0, 6.8))
    bm = bmesh.new()
    geo.platte(bm, geo.sechseck(s), [geo.kreis(gewinde / 2, 16)], m, "XY", ort[2] + 9.5,
               (ort[0], ort[1], 0))
    geo.objekt(name + "_MUTTER", bm, material.werkstoff("MAT_ZINC"), eltern=fuss,
               extras=extras(f"ISO4032-M{gewinde}", f"Kontermutter M{gewinde}", "fuesse", "C", quelle, "Zink"))
    fuss["verstellweg_mm"] = verstellweg
    return fuss


def gummipuffer(name, ort, richtung, d=10.0, h=4.0, eltern=None, klasse="C", quelle="Gummipuffer lt. Katalog"):
    bm = bmesh.new()
    geo.drehteil(bm, [(0, 0), (d / 2, 0), (d / 2, h * 0.5), (d / 2 * 0.7, h), (0, h)], seg=20)
    geo.transformieren(bm, bm.verts, _richtung_matrix(ort, richtung))
    return geo.objekt(name, bm, material.werkstoff("MAT_RUBBER"), eltern=eltern, ursprung=ort,
                      extras=extras("GUMMIPUFFER", "Gummipuffer (Türdämpfung)", "puffer", klasse, quelle, "Gummi"),
                      glatt_winkel=40)


# ---------------------------------------------------------------------------
# Scharnier
# ---------------------------------------------------------------------------

def bolzenscharnier(name, achse_ort, laenge=60.0, d=10.0, fest_eltern=None, tuer_eltern=None, lasche=(18.0, 1.5),
                    fest_richtung=(0, 1, 0), tuer_richtung=(1, 0, 0), klasse="C",
                    quelle="innenliegendes Scharnier lt. Produktinformation; Bauform abgeleitet"):
    """Innenliegendes Bolzenscharnier (Achse senkrecht, Z): unterer Rollenteil fest am Korpus, oberer an der Tür.

    achse_ort: Mitte der Drehachse (mm). Die Laschen zeigen in fest_richtung bzw. tuer_richtung (Grundstellung).
    """
    x, y, z = achse_ort
    teile = []
    for teil, eltern, z0, z1, rtg in (("FEST", fest_eltern, z - laenge / 2, z, fest_richtung),
                                      ("TUER", tuer_eltern, z, z + laenge / 2, tuer_richtung)):
        bm = bmesh.new()
        geo.rohr(bm, d / 2, d / 2 - 1.5, (z1 - z0) - 0.4, (x, y, (z0 + z1) / 2), "Z", 24)
        lb, lt = lasche
        rv = Vector(rtg).normalized()
        mitte = Vector((x, y, (z0 + z1) / 2)) + rv * (d / 2 + lb / 2 - 1.0)
        bx = lb if abs(rv.x) > 0.5 else lt
        by = lb if abs(rv.y) > 0.5 else lt
        geo.quader(bm, bx, by, (z1 - z0) - 0.4, tuple(mitte))
        ob = geo.objekt(f"{name}_{teil}", bm, material.werkstoff("MAT_ZINC"), eltern=eltern,
                        extras=extras("SCHARNIER-BOLZEN", f"Bolzenscharnier ({teil.lower()})", "scharnier", klasse,
                                      quelle, "Stahl verzinkt"), glatt_winkel=40)
        teile.append(ob)
    bm = bmesh.new()
    geo.zylinder(bm, d / 2 - 1.6, laenge + 2, (x, y, z), "Z", 16)
    teile.append(geo.objekt(f"{name}_BOLZEN", bm, material.werkstoff("MAT_STEEL_BLANK"), eltern=fest_eltern,
                            extras=extras("SCHARNIER-STIFT", "Scharnierstift", "scharnier", klasse, quelle, "Stahl")))
    return teile


# ---------------------------------------------------------------------------
# Drehmuschelschloss
# ---------------------------------------------------------------------------

def drehmuschelschloss(name, tuer_knoten, mitte_mm, front_y, blech_t, riegel_bis_mm, mass=None, bewegungs_id="schloss",
                       kern_id="schliesskern", klasse="C", quelle="Funktion lt. Produktinformation MS (Drehmuschelschloss)",
                       spiegeln=False):
    """Rechteckiges Drehmuschelschloss: Gehäuse (Mulde) in der Tür, schwarzer Drehgriff (90°), Schließkern mit
    Schlüssel (sperrt den Griff), Riegel hinter der Tür, der beim Drehen hinter den Korpusrahmen greift.

    mitte_mm: Drehachse des Griffs auf der Türaußenseite (Weltkoordinaten in Grundstellung, Tür zu).
    front_y: Y der Türaußenfläche; riegel_bis_mm: wie weit der Riegel (ab Achse, Richtung Bandseite/außen) greift.
    mass: dict mit Gehäusebreite/-höhe/-tiefe, Griff etc. – Standard = Klasse-D-Annahme bis Fotomaß vorliegt.
    Bewegungen: <bewegungs_id> (Griff 0→90°, Riegel dreht mit), <kern_id> (Schlüssel 0→90°). Bedingung:
    Griff nur drehbar bei Kern = 0 (offen); Tür nur zu öffnen bei Griff = 90°.
    """
    m = dict(geh_b=40.0, geh_h=130.0, geh_t=14.0, mulde_t=10.0, griff_b=26.0, griff_h=95.0, griff_t=12.0,
             kern_d=17.0, kern_abstand=-38.0, riegel_b=22.0, riegel_t=3.0)
    m.update(mass or {})
    x, y, z = mitte_mm
    sg = -1.0 if spiegeln else 1.0
    teile = {}
    # Gehäuse/Mulde (Druckguss, schwarz) – liegt in einem Türausschnitt
    bm = bmesh.new()
    geo.platte(bm, geo.abgerundetes_rechteck(m["geh_b"] + 6, m["geh_h"] + 6, 4, 4), [], 1.6, "XZ", front_y - 1.6,
               (x, 0, z))
    geo.platte(bm, geo.abgerundetes_rechteck(m["geh_b"], m["geh_h"], 3, 4), [], m["mulde_t"], "XZ", front_y,
               (x, 0, z))
    teile["gehaeuse"] = geo.objekt(f"{name}_GEHAEUSE", bm, material.werkstoff("MAT_BLACK_PLASTIC"), eltern=tuer_knoten,
                                   extras=extras("DREHMUSCHEL-GEH", "Drehmuschelschloss Gehäuse", "schloss", klasse,
                                                 quelle, "Zinkdruckguss/Kunststoff schwarz"), glatt_winkel=35)
    # Griff dreht um Y (Normale der Türfläche)
    griff_b = szene.bewegung(bewegungs_id, "Drehgriff", "custom", f"{name}_GRIFF_DREH", tuer_knoten,
                             (x, front_y, z), "rotate", "Y", 0.0, 90.0 * sg,
                             anschlag="90° (Riegel frei)", hinweis="nur drehbar, wenn Schließkern offen")
    bm = bmesh.new()
    geo.platte(bm, geo.abgerundetes_rechteck(m["griff_b"], m["griff_h"], m["griff_b"] / 2 - 1, 6), [], m["griff_t"],
               "XZ", front_y - 1.6 - m["griff_t"], (x, 0, z + 6))   # liegt vor der Gehäuseblende
    teile["griff"] = geo.objekt(f"{name}_GRIFF", bm, material.werkstoff("MAT_BLACK_PLASTIC"), eltern=griff_b.knoten,
                                extras=extras("DREHMUSCHEL-GRIFF", "Drehgriff (Muschel)", "schloss", klasse, quelle,
                                              "Kunststoff schwarz"), glatt_winkel=35)
    # Schließkern mit Schlüsselschlitz – dreht um Y
    kz = z + m["kern_abstand"]
    kern_b = szene.bewegung(kern_id, "Schließkern (Schlüssel)", "custom", f"{name}_KERN_DREH", tuer_knoten,
                            (x, front_y, kz), "rotate", "Y", 0.0, 90.0, anschlag="90° = abgeschlossen")
    bm = bmesh.new()
    geo.zylinder(bm, m["kern_d"] / 2, 3.0, (x, front_y - 1.6 - 1.5, kz), "Y", 32)
    teile["kern"] = geo.objekt(f"{name}_KERN", bm, material.werkstoff("MAT_CHROME"), eltern=kern_b.knoten,
                               extras=extras("SCHLIESSKERN", "Schließzylinder", "schloss", klasse, quelle,
                                             "Messing vernickelt"), glatt_winkel=40)
    bm = bmesh.new()
    geo.quader(bm, 1.4, 0.6, 9.0, (x, front_y - 1.6 - 3.1, kz))
    geo.objekt(f"{name}_KERN_SCHLITZ", bm, material.werkstoff("MAT_BLACK_PLASTIC"), eltern=teile["kern"],
               extras=extras("SCHLIESSKERN-SCHLITZ", "Schlüsselschlitz (Darstellung)", "schloss", klasse, quelle,
                             "dunkel"))
    # Riegel hinter der Tür: dreht mit dem Griff (Vierkantwelle)
    bm = bmesh.new()
    ry = front_y + blech_t + m["mulde_t"] + 2
    geo.quader(bm, 8, 8, 8, (x, ry - 4, z))                                  # Welle/Nabe
    lang = abs(riegel_bis_mm)
    geo.quader(bm, m["riegel_b"], m["riegel_t"], lang + 10, (x, ry + m["riegel_t"] / 2, z - (lang + 10) / 2 + 10))
    riegel = geo.objekt(f"{name}_RIEGEL", bm, material.werkstoff("MAT_ZINC"), eltern=griff_b.knoten,
                        extras=extras("DREHMUSCHEL-RIEGEL", "Riegel (Schlosszunge)", "schloss", klasse, quelle,
                                      "Stahl verzinkt"))
    teile["riegel"] = riegel
    szene.bedingung(bewegungs_id, {"bewegung": kern_id, "wert": 0.0}, "Griff nur drehbar, wenn abgeschlossen = nein")
    return teile, griff_b, kern_b


# ---------------------------------------------------------------------------
# Türbegrenzer (Gelenkarm zwischen Korpus und Tür, folgt der Tür)
# ---------------------------------------------------------------------------

def tuerbegrenzer(name, tuer_bewegung, korpus_eltern, achse_mm, korpus_punkt_mm, tuer_punkt_mm, max_winkel=110.0,
                  breite=12.0, dicke=2.0, klasse="D", quelle="Begrenzung 110° lt. Produktinformation; Bauform angenommen"):
    """Zweigliedriger Gelenkarm in der Ebene z = konst.: Lagerpunkt K am Korpus, Lagerpunkt T an der Tür
    (dreht mit der Tür um die Scharnierachse). Die Armlängen werden so gewählt, dass der Arm bei `max_winkel`
    gestreckt ist (= mechanischer Anschlag). Beide Glieder folgen der Tür über die Kinematik (Clip + Plattform-Hinweis).
    """
    ax, ay, z = achse_mm
    K = Vector(korpus_punkt_mm[:2])
    A = Vector((ax, ay))
    T0 = Vector(tuer_punkt_mm[:2])
    sg = 1.0 if tuer_bewegung.bis >= tuer_bewegung.von else -1.0

    def T(w):
        return A + Matrix.Rotation(math.radians(w), 2) @ (T0 - A)

    gestreckt = (T(sg * max_winkel) - K).length
    l1 = l2 = gestreckt / 2.0
    glieder = []
    for i, (gname, ln) in enumerate((("GLIED1", l1), ("GLIED2", l2))):
        bm = bmesh.new()
        poly = geo.langloch(ln + breite, breite, 6)
        geo.platte(bm, poly, [geo.kreis(2.6, 12, -ln / 2), geo.kreis(2.6, 12, ln / 2)], dicke, "XY",
                   z + (i - 0.5) * (dicke + 0.2), (0, 0, 0))
        ob = geo.objekt(f"{name}_{gname}", bm, material.werkstoff("MAT_ZINC"), eltern=korpus_eltern,
                        ursprung=(0, 0, z),
                        extras=extras("TUERBEGRENZER", f"Türbegrenzer {gname.lower()}", "tuerbegrenzer", klasse,
                                      quelle, "Stahl verzinkt"))
        ob["folgt_bewegung"] = tuer_bewegung.id
        glieder.append(ob)

    def stellen(w):
        t = T(w)
        d = (t - K).length
        d = min(d, l1 + l2 - 1e-6)
        # Kniepunkt J: Kreisschnitt (K, l1) ∩ (t, l2), Knie zeigt nach innen (+Y-Seite der Verbindungslinie)
        a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
        h = math.sqrt(max(0.0, l1 * l1 - a * a))
        e = (t - K).normalized()
        nrm = Vector((-e.y, e.x))
        if nrm.y < 0:
            nrm = -nrm
        J = K + e * a + nrm * h
        for ob, p, q in ((glieder[0], K, J), (glieder[1], J, t)):
            mitte = (p + q) / 2
            ob.location = (mitte.x * S, mitte.y * S, z * S)
            ob.rotation_euler = (0, 0, math.atan2(q.y - p.y, q.x - p.x))
    szene.abhaengig(tuer_bewegung.id, stellen)
    tuer_bewegung.anschlag = f"Türbegrenzer: Arm gestreckt bei {max_winkel:g}°"
    stellen(tuer_bewegung.grund)
    return glieder


# ---------------------------------------------------------------------------
# Rasterleiste, Kugelauszug, Hubsäule, Handschalter
# ---------------------------------------------------------------------------

def rasterleiste(bm, laenge, breite, t, teilung, loch=(4.0, 8.0), erstes=None, matrix=None, kante=0.0):
    """Gelochte Leiste (Schlitze `loch` = (b, h) im Raster `teilung`) als Blech; optional seitliche Kantung."""
    from . import blech
    if breite <= loch[0] + 1.0:
        raise ValueError("Rasterleiste schmaler als Lochbreite + 1 mm")
    rand = erstes if erstes is not None else teilung
    n = int((laenge - 2 * rand) // teilung) + 1
    y0 = (laenge - (n - 1) * teilung) / 2 if erstes is None else erstes
    px = (breite + loch[0]) / 2                     # Feldbreite: Loch + halber Reststeg je Seite, Feld bleibt im Blech
    feld = lochung.Feld((breite - px) / 2, y0 - teilung / 2, 1, n, px, teilung,
                        {"form": "rechteck", "b": loch[0], "h": loch[1], "r": 0.4}, name="RASTER")
    kanten = {"u-": kante, "u+": kante} if kante else None
    return blech.schale(bm, breite, laenge, t, kanten, 1.0, felder=[feld], matrix=matrix)


def kugelauszug(name, eltern, start_mm, laenge, hub, hoehe=35.0, dicke=12.7, bewegung=None, auszug_teil=None,
                klasse="C", quelle="Kugelauszug (Vollauszug) marktübliche Bauform"):
    """3-teiliger Kugelauszug an einer Seite: Außenschiene fest, Mittelschiene folgt mit halbem Weg, Innenschiene
    hängt am Auszug (auszug_teil = Eltern-Knoten der Schublade). Achse: −Y = Auszugsrichtung (nach vorn).
    """
    x, y, z = start_mm
    teile = []
    for i, (teil, el) in enumerate((("AUSSEN", eltern), ("MITTE", eltern), ("INNEN", auszug_teil or eltern))):
        bm = bmesh.new()
        h = hoehe - i * 4
        geo.quader(bm, dicke / 3 - 0.3, laenge, h, (x + (i - 1) * dicke / 3, y + laenge / 2, z))
        ob = geo.objekt(f"{name}_{teil}", bm, material.werkstoff("MAT_ZINC"), eltern=el,
                        extras=extras("KUGELAUSZUG", f"Kugelauszug {teil.lower()}", "auszug", klasse, quelle,
                                      "Stahl verzinkt"))
        teile.append(ob)
    if bewegung is not None:
        mitte = teile[1]
        mitte["folgt_bewegung"] = bewegung.id
        grund = mitte.location.copy()

        def stellen(w):
            # Mittelschiene läuft den halben Weg der Schublade (Achse wie die Auszugsbewegung)
            i = "XYZ".index(bewegung.achse)
            loc = list(grund)
            loc[i] += (w - bewegung.grund) * S / 2
            mitte.location = loc
        szene.abhaengig(bewegung.id, stellen)
    return teile


def hubsaeule(name, eltern, fuss_mm, querschnitt=(80.0, 50.0), stufen=3, einfahr_hoehe=560.0, hub=420.0,
              hub_id="hub", min_h=None, klasse="C", quelle="Hubsäule (Teleskop) Bauform abgeleitet"):
    """Teleskop-Hubsäule mit `stufen` Rohren; die innerste trägt die Platte. Bewegung `hub_id` (translate Z, 0…hub).
    Zwischenstufen fahren anteilig (gleichmäßige Aufteilung, wie bei synchron laufenden Spindeln üblich).
    Rückgabe: (Bewegung, Kopfknoten) – Tischplatte an den Kopfknoten hängen.
    """
    x, y, z0 = fuss_mm
    b, t = querschnitt
    hb = szene.bewegung(hub_id, "Höhe", "height", f"{name}_HUB", eltern, (x, y, z0 + einfahr_hoehe), "translate",
                        "Z", 0.0, hub, anschlag=f"Hub {hub:g} mm")
    stufen_obs = []
    lang = einfahr_hoehe - 20
    for i in range(stufen):
        bm = bmesh.new()
        bi, ti = b - i * 8, t - i * 8
        aussen = geo.abgerundetes_rechteck(bi, ti, 3, 3, x, y)
        innen = geo.abgerundetes_rechteck(bi - 3, ti - 3, 1.5, 3, x, y)
        geo.platte(bm, aussen, [innen], lang - i * 10, "XY", z0 + 10 + i * 10)
        el = hb.knoten if i == stufen - 1 else eltern
        ob = geo.objekt(f"{name}_STUFE{i + 1}", bm, material.werkstoff("MAT_ALU_ANODIZED" if i else "MAT_ALU_BLANK"),
                        eltern=el,
                        extras=extras("HUBSAEULE", f"Hubsäule Stufe {i + 1}", "hubsaeule", klasse, quelle,
                                      "Aluminium/Stahl"))
        ob["offen_erlaubt"] = False
        stufen_obs.append(ob)
    if stufen > 2:
        for i in range(1, stufen - 1):
            ob = stufen_obs[i]
            ob["folgt_bewegung"] = hub_id
            grund = ob.location.copy()
            anteil = i / (stufen - 1)

            def stellen(w, ob=ob, grund=grund, anteil=anteil):
                ob.location = (grund.x, grund.y, grund.z + w * anteil * S)
            szene.abhaengig(hub_id, stellen)
    return hb, stufen_obs


def handschalter(name, eltern, mitte_mm, front_y, hub_bewegung, hoehe_aus_hub, tasten=("▲", "▼", "1", "2", "3", "M"),
                 mass=None, klasse="D", quelle="Handschalter mit Display – Bauform angenommen, bis Antriebsdoku vorliegt",
                 einheit_cm=True):
    """Bedienteil unter der Tischplatte (vorn): Gehäuse, Tasten, 3-stellige 7-Segment-Anzeige, die beim Fahren die
    Arbeitshöhe anzeigt (Standard: cm ohne Nachkommastelle; einheit_cm=False -> mm). Rückgabe: Anzeige.
    """
    m = dict(b=150.0, h=36.0, t=22.0)
    m.update(mass or {})
    x, y, z = mitte_mm
    bm = bmesh.new()
    geo.quader(bm, m["b"], m["t"], m["h"], (x, front_y + m["t"] / 2, z), fase=3.0, seg=3)
    geh = geo.objekt(f"{name}_GEHAEUSE", bm, material.werkstoff("MAT_BLACK_PLASTIC"), eltern=eltern,
                     extras=extras("HANDSCHALTER", "Handschalter (Bedienteil)", "steuerung", klasse, quelle,
                                   "Kunststoff schwarz"), glatt_winkel=35)
    bm = bmesh.new()
    geo.quader(bm, 34, 0.6, 15, (x - m["b"] / 2 + 26, front_y - 0.3, z))
    geo.objekt(f"{name}_DISPLAYFELD", bm, material.werkstoff("MAT_DISPLAY_OFF"), eltern=geh,
               extras=extras("HANDSCHALTER-DISPLAY", "Displayfenster", "steuerung", klasse, quelle, "Glas dunkel"))
    for i, _ in enumerate(tasten):
        bm = bmesh.new()
        tx = x - m["b"] / 2 + 54 + i * 15.5
        geo.quader(bm, 11, 2.0, 11, (tx, front_y - 1.0, z), fase=0.6, seg=2)
        geo.objekt(f"{name}_TASTE{i + 1}", bm, material.werkstoff("MAT_GREY_PLASTIC"), eltern=geh,
                   extras=extras("HANDSCHALTER-TASTE", f"Taste {tasten[i]}", "steuerung", klasse, quelle, "Kunststoff"),
                   glatt_winkel=40)
    anz = szene.anzeige_7seg(f"{name}_ANZEIGE", geh, (x - m["b"] / 2 + 26, front_y - 0.7, z), ziffern=3, ziffer_h=9.0,
                             formatierer=(lambda h: f"{h / 10:.0f}") if einheit_cm else (lambda h: f"{h:.0f}"),
                             punkt=False)
    szene.anzeige_koppeln(anz, hub_bewegung.id, hoehe_aus_hub)
    anz.wert(hoehe_aus_hub(hub_bewegung.grund))
    return anz
