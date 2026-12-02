"""Inhalt: Gesamttest des 3D-Kerns – Mini-Schrank (Korpus, gekantete Tür, Scharniere, Drehmuschelschloss, Türbegrenzer,
Puffer, Stellfüße, Rasterleiste) und Hubsäule mit Handschalter-Display; Clips, GLB-Export, Prüfung, Rendering.
Start: ~/.venv-pw/bin/python kern/tests/test_kern.py <ausgabeordner> [--render]"""
import os, sys, json
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
import bpy, bmesh
from kern import geo, lochung, blech, beschlaege as bs, material, szene, export, pruefung, render

aus = sys.argv[1]
szene.neu()
w = szene.produkt("TESTSCHRANK", {"produkt": "Kerntest"})
B, T, H, t = 500.0, 400.0, 900.0, 0.8
korpus = material.ral("7035", "ZONE_BODY")
front = material.ral("5010", "ZONE_DOOR")
ex = lambda cid, name, kl="D": bs.extras(cid, name, "korpus", kl, "Kerntest", "Stahlblech")
# Seitenwände (Kantung vorn/hinten nach innen), Boden, Dach
for seite, x0, aw in (("L", -B / 2, "X"), ("R", B / 2, "-X")):
    bm = bmesh.new()
    blech.schale(bm, T, H - 40, t, {"u-": 25, "u+": 20}, 1.0,
                 matrix=blech.lage("Y", "Z", aw, (x0, -T / 2, 40)))
    geo.objekt(f"SEITE_{seite}", bm, korpus, eltern=w, extras=ex("SEITE", "Seitenwand"))
for name, z, rich in (("BODEN", 40.0, "Z"), ("DACH", H, "-Z")):
    bm = bmesh.new()
    blech.schale(bm, B - 2 * t, T - 2, t, {"u-": 30, "u+": 30, "v-": 30}, 1.0,
                 matrix=blech.lage("X", "Y", rich, (-B / 2 + t, -T / 2 + 1, z)))
    geo.objekt(name, bm, korpus, eltern=w, extras=ex(name, name.title()))
bm = bmesh.new()
bs.rasterleiste(bm, H - 120, 25, 1.0, 25.0, (5, 10), matrix=blech.lage("Y", "Z", "X", (-B / 2 + 2, -T / 2 + 40, 80)))
geo.objekt("RASTERLEISTE_L", bm, material.werkstoff("MAT_ZINC"), eltern=w, extras=ex("RASTER", "Rasterleiste", "C"))
for i, (x, y) in enumerate(((-B / 2 + 30, -T / 2 + 30), (B / 2 - 30, -T / 2 + 30), (-B / 2 + 30, T / 2 - 30), (B / 2 - 30, T / 2 - 30))):
    bs.stellfuss(f"FUSS{i + 1}", (x, y, 0.0), eltern=w)
# Tür (Anschlag links): Drehachse innen hinter der Front
tb, th = B - 4, H - 46
achse = (-B / 2 + 3, -T / 2 - 3, 40 + 3 + th / 2)
tuer = szene.bewegung("tuer", "Tür", "door", "TUER_DREH", w, achse, "rotate", "Z", 0.0, -110.0,
                      anschlag="Türbegrenzer 110°")
bm = bmesh.new()
wabe = lochung.wabenfeld_in_bereich(60, 60, tb - 60, th / 2 - 40, 7.2, 6.235, {"form": "sechseck", "sw": 6.0})
schloss_aus = [geo.abgerundetes_rechteck(41, 131, 3, 4, tb - 40, th / 2 + 60)]
blech.schale(bm, tb, th, t, {"u-": 20, "u+": 20, "v-": 20, "v+": 20}, 1.0, felder=[wabe], ausschnitte=schloss_aus,
             matrix=blech.lage("X", "Z", "Y", (-B / 2 + 2, -T / 2 - 22, 43)))
geo.objekt("TUERBLATT", bm, front, eltern=tuer.knoten, extras=ex("TUER", "Türblatt"))
for i, zz in enumerate((140.0, H - 160)):
    bs.bolzenscharnier(f"SCHARNIER{i + 1}", (achse[0] + 6, achse[1] + 1, zz), d=8.0, fest_eltern=w, tuer_eltern=tuer.knoten, fest_richtung=(0, 1, 0), tuer_richtung=(1, 0, 0))
for i, zz in enumerate((120.0, H - 120)):
    bs.gummipuffer(f"PUFFER{i + 1}", (B / 2 - 20, -T / 2 - 0.1, zz), (0, -1, 0), eltern=w)
schloss, griff, kern = bs.drehmuschelschloss("SCHLOSS", tuer.knoten, (-B / 2 + 2 + tb - 40, -T / 2 - 22, 43 + th / 2 + 60),
                                             -T / 2 - 22, t, 40.0)
szene.bedingung("tuer", {"bewegung": "schloss", "wert": 90.0}, "Tür nur bei geöffnetem Griff")
bs.tuerbegrenzer("BEGRENZER", tuer, w, achse, (-B / 2 + 40, -T / 2 + 60, 0), (-B / 2 + 60, -T / 2 - 4, 0))
# Hubsäule + Handschalter neben dem Schrank
hub, stufen = bs.hubsaeule("SAEULE", w, (B / 2 + 200, 0.0, 0.0), hub_id="hub")
anz = bs.handschalter("HS", hub.knoten, (B / 2 + 200, -60.0, 600.0), -60.0, hub, lambda w_: 720.0 + w_)
clips = [{"id": "tuer_auf", "label": "Tür öffnen", "kind": "door"}, {"id": "hub_fahren", "label": "Tisch fahren", "kind": "height"},
         {"id": "schloss_auf", "label": "Griff drehen", "kind": "custom"}]
szene.clip("schloss_auf", [("schloss", 0, 90)], 1.0)
szene.clip("tuer_auf", [("tuer", 0, -110)], 2.0)
szene.clip("hub_fahren", [("hub", 0, 420)], 4.0)
# Prüfung
erlaubt = ["scharnier", "schloss", "tuerbegrenzer", "hubsaeule", "steuerung", ("TUERBLATT", "BEGRENZER_GLIED2")]  # Arm ist an der Tür gelagert
bericht = pruefung.alles({"breite": None, "tiefe": None, "hoehe": None}, erlaubt=erlaubt)
# Anzeige-Test
werte = {}
for h in (0, 210, 420):
    szene.finde("hub").setzen(h)
    werte[h] = "".join("".join(s for s in "abcdefg" if anz.objekte[(i, s)].scale[0] > 0.5) + "|" for i in range(3))
szene.grundstellung()
glb = export.glb(os.path.join(aus, "testschrank.glb"))
daten = export.modell_json(os.path.join(aus, "testschrank.modell.json"), {"name": "Kerntest"}, clips)
print("PRUEFUNG", json.dumps({k: v for k, v in bericht.items() if k != "netz"}, ensure_ascii=False)[:1500])
print("NETZ", bericht["netz"][:8])
print("ANZEIGE 720/930/1140 ->", werte)
print("BEWEGUNGEN", json.dumps(daten["model"]["movements"], ensure_ascii=False)[:900])
print("GLB", os.path.getsize(glb), "Bytes; Masse", daten["masse_mm"]["breite"], daten["masse_mm"]["tiefe"], daten["masse_mm"]["hoehe"])
if "--render" in sys.argv:
    render.einrichten((480, 640), 24)
    szene.finde("tuer").setzen(-100); szene.finde("schloss").setzen(90); szene.finde("hub").setzen(300)
    geo.welt_aktualisieren()
    print("RENDER", render.ansicht(os.path.join(aus, "testschrank_offen.png"), -35, 15))
