# =====================================================================
# SCHÄFER Produktwelt – Hauptskript für Stadt- & Welt-Ausstattung (stadt.py)
# ---------------------------------------------------------------------
# Inhalt
#   1. Kompletter Neuaufbau (factory-startup) aller 36 Sammlungen in stadt.blend
#   2. Packen aller Texturen & sauberes Speichern (ohne Licht/Kamera außerhalb _hilfe)
#   3. Cycles-Vorschaubilder (1600 × 1000) nach vorschau/*.png
#   4. Abschließende automatisierte Prüfung via pruefen.py
#
# Aufruf:
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python welt/blender/assets/stadt/stadt.py
# Optionale Argumente nach '--':
#   --nur-blend        nur stadt.blend erzeugen und prüfen (keine Vorschaubilder)
#   --bilder 01,04     nur passende Vorschaubilder rendern (Teilstring-Filter)
#   --samples 48       Cycles-Samples für Vorschaubilder (Standard: 48)
# =====================================================================
import os
import sys
import time
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from _werkzeug import MaterialBibliothek
from _natur import baue_alle_natur
from _gebaeude import baue_alle_grossgebaeude
from _stadt import baue_alle_stadt_elemente
from _mobil import baue_alle_fahrzeuge_und_menschen
from _vorschau import rendere_alle_vorschauen
import pruefen


def _parse_args():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    nur_blend = '--nur-blend' in args
    bilder_filter = None
    samples = 48
    for i, a in enumerate(args):
        if a == '--bilder' and i + 1 < len(args):
            bilder_filter = [x.strip() for x in args[i + 1].split(',') if x.strip()]
        elif a == '--samples' and i + 1 < len(args):
            samples = int(args[i + 1])
    return nur_blend, bilder_filter, samples


def _szene_leeren():
    """Räumt Standard-Startszene (Würfel, Kamera, Licht) rückstandslos leer."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Metrisches Einheitensystem (1 Blender-Einheit = 1 Meter)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0


def main():
    t0 = time.time()
    nur_blend, bilder_filter, samples = _parse_args()
    blend_pfad = os.path.join(HERE, 'stadt.blend')
    vorschau_dir = os.path.join(HERE, 'vorschau')

    print('[stadt.py] Starte Neuaufbau aller 36 Sammlungen ...')
    _szene_leeren()

    mats = MaterialBibliothek()
    baue_alle_natur(mats)
    baue_alle_grossgebaeude(mats)
    baue_alle_stadt_elemente(mats)
    baue_alle_fahrzeuge_und_menschen(mats)

    # Alle Bilder in die .blend packen (SPEC.md)
    try:
        bpy.ops.file.pack_all()
    except Exception as exc:
        print(f'[stadt.py] Hinweis pack_all: {exc}')

    # Saubere stadt.blend speichern (keine Lampen, Kameras, Welteinstellungen!)
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=blend_pfad, compress=True)
    t_build = time.time() - t0
    print(f'[stadt.py] Gespeichert: {blend_pfad} ({t_build:.1f} s)')

    # Direktprüfung auf der gebauten Szene vor dem Vorschau-Setup
    ok_build = pruefen.pruefe_szene()
    if not ok_build:
        print('[stadt.py] WARNUNG: Prüfung nach Bau hat Abweichungen gemeldet!')

    if not nur_blend:
        t_r0 = time.time()
        print(f'[stadt.py] Rendere Vorschaubilder nach {vorschau_dir} (Samples={samples}) ...')
        rendere_alle_vorschauen(vorschau_dir, nur_filter=bilder_filter, samples=samples)
        print(f'[stadt.py] Vorschaubilder fertig ({time.time() - t_r0:.1f} s)')

    print(f'[stadt.py] Gesamtzeit: {time.time() - t0:.1f} s')
    if not ok_build:
        sys.exit(1)


if __name__ == '__main__':
    main()
