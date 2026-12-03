"""Inhalt: Abgleich des generierten BA26 (3 × 300, Sitzbank) mit dem Hersteller-CAD – je Baugruppe Abstand der
Oberflächenpunkte in beide Richtungen. Ausgabe: ausgabe/ba26_cad_vergleich.json (+ Kurzfassung auf der Konsole).
Aufruf: ~/.venv-pw/bin/python cad_vergleich.py [<pfad zum CAD-GLB>]
"""
import importlib.util
import json
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HIER, ".."))
import bpy  # noqa: E402
from mathutils import Matrix  # noqa: E402

from kern import vergleich  # noqa: E402

CAD = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    HIER, "../../../schaefer-konfigurator-live/data/cad/ba26/KL 3-300 S-Loch Sitzbank BA26.glb")
V = "Volumenkörper"
ZUORDNUNG = {   # Baugruppe: (CAD-Körper, Modell-Präfixe)
    "Seitenwände": ([V + "2.002", V + "2.003"], ["SEITENWAND_"]),
    "Mittelwände": ([V + "2.006", V + "2.007"], ["MITTELWAND_"]),
    "Grundboden": ([V + "2"], ["GRUNDBODEN"]),
    "Deckel": ([V + "2.001"], ["DECKEL"]),
    "Rückwand": ([V + "1"], ["RUECKWAND"]),
    "Türen": ([V + "3", V + "3.001", V + "3.002"], ["TUER_"]),
    "Hutböden": ([V + "1.001", V + "1.008", V + "1.015"], ["HUTBODEN_"]),
    "Kleiderstangen": ([V + "1.004", V + "1.011", V + "1.018"], ["KLEIDERSTANGE_"]),
    "Stangenhalter": ([V + s for s in ("1.002", "1.003", "1.009", "1.010", "1.016", "1.017")], ["STANGENHALTER_"]),
    "Haken": ([V + s for s in ("1.005", "1.006", "1.007", "1.012", "1.013", "1.014", "1.019", "1.020", "1.021")],
              ["HAKEN_"]),
    "Rosetten": ([V + s for s in ("1.023", "1.026", "1.029", "1.024", "1.027", "1.030")], ["SPS_ROSETTE_"]),
    "Knäufe": ([V + s for s in ("1.022", "1.025", "1.028")], ["SPS_KNAUF_"]),
    "Vorreiber": ([V + s for s in ("2.008", "2.009", "2.010")], ["SPS_VORREIBER_"]),
    "Muttern Drehverschluss": ([V + "1_1", V + "1_1.001", V + "1_1.002"], ["SPS_MUTTER_"]),
    "Tüllen": ([V + "2.004", V + "2.005"], ["TUELLE_"]),
    "Sitzbankgestell": ([V + s for s in ("1.034", "1.035", "1.036", "1.037", "1.038", "1.041", "1.042", "1.043",
                                         "1.046", "1.049")], ["SITZBANK_GESTELL"]),
    "Gleiter": ([V + s for s in ("1.039", "1.040", "1.044", "1.045")], ["GLEITER_"]),
    "Sitzlatten": ([V + s for s in ("1.031", "1.032", "1.033")], ["SITZLATTE_"]),
    "Schrauben Sitzbank": (["Solid1", "Solid1.001", "Solid1.002", "Solid1.003"], ["SB_SCHRAUBE_"]),
    "Kappen Sitzbank": ([V + s for s in ("3.003", "3.004", "3.005", "3.006")], ["SB_KAPPE_"]),
}
NICHT_MODELLIERT = {
    "Gewindeeinsätze Traversenenden": [V + s for s in ("1.047", "1.048", "1.050", "1.051")],
    "Klemmplatten Korpus/Sitzbank": [V + s for s in ("1.052", "1.053", "1.054", "1.055")],
    "Verbinder in den Fußrohren": [V + s for s in ("1.056", "1.057", "1.058", "1.059")],
    "Schrauben Korpus/Sitzbank": ["Solid1.004", "Solid1.005", "Solid1.006", "Solid1.007"],
}


def main():
    spec = importlib.util.spec_from_file_location("gen", os.path.join(HIER, "generator.py"))
    gen = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(gen)
    gen.Spind(3, 300.0, "sitzbank").bauen()
    modell = [o for o in bpy.data.objects if o.type == "MESH"]
    vorher = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=CAD)
    cad = {o.name: o for o in bpy.data.objects if o not in vorher and o.type == "MESH"}
    # Import (m, Blender) -> Modell (m): x = X − 0,95; y = Z + 0,2478; z = 0,3682 − Y
    M = Matrix(((1, 0, 0, -0.95), (0, 0, 1, 0.2478), (0, -1, 0, 0.3682), (0, 0, 0, 1)))
    for o in cad.values():
        o.data = o.data.copy()          # glTF-Import teilt Meshes zwischen gleichen Teilen (Instanzen)
        o.data.transform(M @ o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
    bpy.context.view_layer.update()
    erg = {"cad": os.path.basename(CAD), "toleranz_mm": 0.5, "gruppen": {}, "nicht_modelliert": NICHT_MODELLIERT}
    for gruppe, (cad_namen, praefixe) in ZUORDNUNG.items():
        c_obs = [cad[n] for n in cad_namen if n in cad]
        m_obs = [o for o in modell if any(o.name.startswith(p) for p in praefixe)]
        if not c_obs or not m_obs:
            erg["gruppen"][gruppe] = {"fehlt": {"cad": len(c_obs), "modell": len(m_obs)}}
            continue
        cad_zu_modell = vergleich.abweichung({gruppe: c_obs}, vergleich.bvh_aus(m_obs))[gruppe]
        modell_zu_cad = vergleich.abweichung({gruppe: m_obs}, vergleich.bvh_aus(c_obs))[gruppe]
        erg["gruppen"][gruppe] = {"cad_zu_modell": cad_zu_modell, "modell_zu_cad": modell_zu_cad}
        print(f"{gruppe:24s} CAD→Modell med {cad_zu_modell['median']:6.3f} p95 {cad_zu_modell['p95']:7.3f} "
              f"max {cad_zu_modell['max']:7.2f} | Modell→CAD med {modell_zu_cad['median']:6.3f} "
              f"p95 {modell_zu_cad['p95']:7.3f} max {modell_zu_cad['max']:7.2f}")
    aus = os.path.join(HIER, "ausgabe")
    os.makedirs(aus, exist_ok=True)
    with open(os.path.join(aus, "ba26_cad_vergleich.json"), "w", encoding="utf-8") as f:
        json.dump(erg, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
