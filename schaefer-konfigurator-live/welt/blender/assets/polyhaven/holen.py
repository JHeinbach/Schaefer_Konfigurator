"""
SCHÄFER Produktwelt – Poly-Haven-Lader (Texturen, Himmel, Modelle; alle CC0)

Inhalt:
  - LISTE: welche Poly-Haven-Assets die Welt braucht (Kennung, Art, Auflösung)
  - holen(): lädt fehlende Dateien über die öffentliche Poly-Haven-API nach
  - Ablage: welt/blender/assets/polyhaven/<kennung>/<kennung>_<karte>_<aufl>.<endung>
      Texturen: diff, nor, rough, ao, disp (nur vorhandene Karten)
      Himmel:   <kennung>_hdri_<aufl>.hdr
      Modelle:  <kennung>/<aufl>/… (Blender-Datei samt Texturen)
  Die geladenen Dateien sind groß und stehen in .gitignore; auf jedem Gerät einmal ausführen:
      python3 welt/blender/assets/polyhaven/holen.py
  Lizenz: CC0 (https://polyhaven.com/license), keine Namensnennung nötig.
"""
import json
import os
import ssl
import sys
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
API = 'https://api.polyhaven.com/files/'
KOPF = {'User-Agent': 'schaefer-produktwelt/1.0'}


def _tls():
    """TLS-Zertifikate: certifi, sonst die des Systems (macOS-Python bringt keine eigenen mit)."""
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        pass
    for pfad in ('/etc/ssl/cert.pem', '/etc/ssl/certs/ca-certificates.crt'):
        if os.path.exists(pfad):
            return ssl.create_default_context(cafile=pfad)
    return ssl.create_default_context()


TLS = _tls()

# (Kennung, Art, Auflösung)
LISTE = [
    # Himmel
    ('kloofendal_48d_partly_cloudy_puresky', 'hdri', '4k'),
    # Boden und Natur
    ('leafy_grass', 'tex', '2k'), ('grass_ground', 'tex', '2k'), ('forest_floor', 'tex', '2k'),
    ('dry_mud_field_001', 'tex', '2k'), ('coast_sand_01', 'tex', '2k'), ('aerial_beach_01', 'tex', '2k'),
    ('gravel_ground_01', 'tex', '2k'),
    # Straßen und Plätze
    ('aerial_asphalt_01', 'tex', '2k'), ('asphalt_02', 'tex', '2k'), ('brick_pavement_02', 'tex', '2k'),
    ('concrete_pavement', 'tex', '2k'), ('concrete_floor_01', 'tex', '2k'), ('cobblestone_floor_08', 'tex', '2k'),
    # Dächer
    ('clay_roof_tiles', 'tex', '2k'), ('clay_roof_tiles_02', 'tex', '2k'), ('clay_roof_tiles_03', 'tex', '2k'),
    ('ceramic_roof_01', 'tex', '2k'), ('bitumen', 'tex', '2k'), ('box_profile_metal_sheet', 'tex', '2k'),
    # Fassaden & Architektur
    ('beige_wall_001', 'tex', '2k'), ('beige_wall_002', 'tex', '2k'), ('painted_plaster_wall', 'tex', '2k'),
    ('grey_plaster', 'tex', '2k'), ('clay_plaster', 'tex', '2k'), ('brick_wall_001', 'tex', '2k'),
    ('brick_wall_003', 'tex', '2k'), ('red_brick_03', 'tex', '2k'), ('concrete_tile_facade', 'tex', '2k'),
    ('concrete_panels', 'tex', '2k'), ('oak_wood_planks', 'tex', '2k'), ('slate_driveway', 'tex', '2k'),
    ('slate_floor', 'tex', '2k'), ('marble_01', 'tex', '2k'), ('roof_slates_02', 'tex', '2k'),
    # Bäume, echtes 3D-Gras & Pflanzen
    ('fir_tree_01', 'model', '1k'), ('pine_tree_01', 'model', '1k'),
    ('grass_medium_01', 'model', '1k'), ('grass_medium_02', 'model', '1k'),
    ('grass_bermuda_01', 'model', '1k'), ('shrub_01', 'model', '1k'),
    ('shrub_02', 'model', '1k'), ('flower_gazania', 'model', '1k'),
    ('potted_plant_01', 'model', '1k'),
]
KARTEN = {'Diffuse': 'diff', 'nor_gl': 'nor', 'Rough': 'rough', 'AO': 'ao', 'Displacement': 'disp'}


def lade(url, ziel):
    if os.path.exists(ziel) and os.path.getsize(ziel) > 0:
        return False
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers=KOPF), timeout=120, context=TLS) as r, open(ziel + '.teil', 'wb') as f:
        while True:
            block = r.read(1 << 20)
            if not block:
                break
            f.write(block)
    os.replace(ziel + '.teil', ziel)
    return True


def dateien(kennung):
    with urllib.request.urlopen(urllib.request.Request(API + kennung, headers=KOPF), timeout=60, context=TLS) as r:
        return json.load(r)


def holen(nur=None):
    for kennung, art, aufl in LISTE:
        if nur and kennung not in nur:
            continue
        try:
            d = dateien(kennung)
        except Exception as e:                     # Kennung gibt es nicht (mehr): weiter mit den anderen
            print(f'  fehlt bei Poly Haven: {kennung} ({e})')
            continue
        ordner = os.path.join(HIER, kennung)
        neu = 0
        if art == 'hdri':
            neu += lade(d['hdri'][aufl]['hdr']['url'], os.path.join(ordner, f'{kennung}_hdri_{aufl}.hdr'))
        elif art == 'tex':
            for schluessel, kurz in KARTEN.items():
                if schluessel in d and aufl in d[schluessel]:
                    eintrag = d[schluessel][aufl].get('jpg') or d[schluessel][aufl].get('png')
                    endung = 'jpg' if 'jpg' in d[schluessel][aufl] else 'png'
                    neu += lade(eintrag['url'], os.path.join(ordner, f'{kennung}_{kurz}_{aufl}.{endung}'))
        else:
            b = d['blend'][aufl]['blend']
            neu += lade(b['url'], os.path.join(ordner, aufl, f'{kennung}_{aufl}.blend'))
            for pfad, inc in b.get('include', {}).items():
                neu += lade(inc['url'], os.path.join(ordner, aufl, pfad))
        print(f'  {kennung}: {"neu geladen" if neu else "vorhanden"}')


if __name__ == '__main__':
    holen(set(sys.argv[1:]) or None)
