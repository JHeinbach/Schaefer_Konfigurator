# =====================================================================
# SCHÄFER Produktwelt – Ansichten, Bestückung, Licht (Daten für welt.py/rendern.py)
# ---------------------------------------------------------------------
# Inhalt
#   1. Licht und Stimmung
#   2. Bestückung je Bezirk: (Sammlung, dx, dy, Drehung°, Optionen) relativ zur Bezirksmitte
#   3. Wohngebiete (Rechtecke x0, y0, x1, y1)
#   4. Ansichten: Kamera je Bezirk (Ziel, Azimut, Neigung, Entfernung, Brennweite)
# Optionen: echt=True → volle Kopie (abnehmbares Dach, Türen, Lüfter animierbar), id, skala, z
# =====================================================================

import math

# ---------- 1. Licht ----------
SONNE_HOEHE = 17.0        # Grad über dem Horizont (tief stehende Abendsonne wie in den Referenzbildern, 11/2026)
SONNE_DREHUNG = 128.0     # Richtung zur Sonne (0 = Norden, im Uhrzeigersinn) – Südosten: Südfassaden im Streiflicht
SONNE_STAERKE = 3.8
SONNE_FARBE = (1.0, 0.82, 0.62)   # goldenes Licht
HIMMEL_STAERKE = 1.0
HIMMEL_HDRI = 'kloofendal_48d_partly_cloudy_puresky'   # Poly Haven (assets/polyhaven/holen.py)
HIMMEL_KAPPE = 40.0       # Sonnenscheibe im HDRI kappen (die Lampe macht die Schatten)
BELICHTUNG = 0.04
DUNST = 0.24
DUNST_FARBE = '#e9dfd0'

# ---------- 2. Bestückung ----------
BESTUECKUNG = {
    'werk': [
        ('werk_halle', -55, 25, 0, {'echt': True, 'id': 'halle'}),
        ('stahl_service', 68, 30, 0, {'echt': True, 'id': 'stahl'}),
        ('verwaltung_lochblech', -60, -50, 0, {'id': 'verwaltung'}),
        ('werk_aussen', -112, -66, 0),
        ('lkw_sattelzug_it', -1.5, 12, 90, {'id': 'lkw1'}),
        ('lkw_sattelzug_be', -1.5, 26, 90, {'id': 'lkw2'}),
        ('lkw_sattelzug_werke', 112, 32, 0, {'id': 'lkw3'}),
        ('stahl_service', 106, -37, 90, {'id': 'stahl2'}),
    ] + [('keg_palette', -32 + (i % 16) * 1.5, -28 - (i // 16) * 1.3, 0, {'id': f'kegp{i}'}) for i in range(160)]
      + [('keg_palette', -32 + (i % 16) * 1.5, -28 - (i // 16) * 1.3, 0, {'id': f'kegq{i}', 'z': 0.30 + 1.42}) for i in range(64)]
      + [('ibc_stapel', 4 + (i % 20) * 1.5, -28 - (i // 20) * 1.4, 0, {'id': f'ibc{i}'}) for i in range(200)]
      + [('coil', 44 + (i % 15) * 2.3, -8 - (i // 15) * 2.6, 90, {'id': f'coil{i}'}) for i in range(120)]
      + [('blechpaket', 44 + (i % 11) * 3.2, -34 - (i // 11) * 1.8, 0, {'id': f'blech{i}'}) for i in range(66)]
      + [('gabelstapler', x, y, r, {'id': f'stapler{i}'}) for i, (x, y, r) in enumerate(
          [(16, -24, 80), (52, -20, 200), (40, -50, 20), (-12, -46, 120), (-30, -22, 270), (70, -48, 300), (84, -20, 160)])]
      + [((('lkw_sattelzug_it', 'lkw_sattelzug_werke', 'lkw_sattelzug_be', 'lkw_keg')[i % 4]), -24 + i * 5.2, -68, 180, {'id': f'park{i}'}) for i in range(16)]
      + [((('lkw_sattelzug_werke', 'lkw_sattelzug_it')[i % 2]), -96 + i * 6.5, 62, 0, {'id': f'rampe{i}'}) for i in range(12)]
      + [((('lkw_sattelzug_werke', 'lkw_keg')[i % 2]), 34 + i * 6.5, 62, 0, {'id': f'rampe_s{i}'}) for i in range(10)]
      + [(f'pkw_{1 + i % 4}', -112 + (i % 14) * 3.0, -78 + (i // 14) * 5.5, 0 if i // 14 == 0 else 180, {'id': f'pkw{i}'}) for i in range(28)]
      + [(f'mensch_{1 + i % 6}', -70 + (i * 37) % 150, -55 + (i * 23) % 40, i * 59, {'id': f'mensch{i}'}) for i in range(14)],
    'betrieb': [
        ('fabrik', 0, 12, 0, {'echt': True, 'id': 'fabrik'}),
        ('micro_dc', 44, 18, 90, {'echt': True, 'id': 'microdc'}),
        ('lkw_sattelzug_be', -52, 10, 0, {'id': 'lkw1'}),
        ('transporter', 20, -38, 0, {'id': 'van'}),
    ] + [(f'pkw_{1 + i % 4}', -40 + i * 3.0, -46, 0, {'id': f'pkw{i}'}) for i in range(14)],
    'villen': [
        ('villa_horizon', 0, 24, 0, {'echt': True, 'id': 'horizon'}),
        ('villa_atrium', -44, 24, 0, {'id': 'atrium_nw'}),
        ('villa_cantilever', 44, 24, 0, {'id': 'cantilever_no'}),
        ('villa_hang', -36, -24, 180, {'id': 'hang_sw'}),
        ('villa_pavillon', 36, -24, 180, {'id': 'pavillon_so'}),
    ] + [(f'mensch_{1 + i % 6}', -32 + i * 16, 4.8 if i % 2 == 0 else -4.8, i * 67, {'id': f'bewohner{i}'}) for i in range(5)],
    'rechenzentrum': [
        ('rz_gebaeude', 0, 8, 0, {'echt': True, 'id': 'rz'}),
    ] + [('rack_colocation', 7.4, 8 - 1.6 + i * 0.82, 90, {'id': f'colo{i}', 'z': 0.62}) for i in range(5)] + [
        ('container_rz', 40, -30, 0, {'id': 'cont1'}),
        ('micro_dc', 24, -31, 0, {'id': 'microdc'}),
        ('transporter', -22, -30, 90, {'id': 'van'}),
    ] + [(f'pkw_{1 + i % 4}', -52 + i * 3.0, -40, 0, {'id': f'pkw{i}'}) for i in range(14)]
      + [(f'baum_buche_{1 + i % 3}', x, y, i * 61, {'id': f'baum{i}', 'skala': 0.75}) for i, (x, y) in enumerate(
          [(-52, -10), (-52, 10), (-52, 30), (52, 10), (52, 30), (-20, 40), (20, 40), (45, -10), (-40, -22)])],
    'brauerei': [
        ('brauerei', 0, 12, 0, {'echt': True, 'id': 'brauerei'}),
        ('biergarten', -20, -24, 0, {'id': 'biergarten'}),
        ('lkw_keg', 34, -24, 90, {'id': 'lkw1'}),
    ] + [(f'baum_buche_{1 + i % 3}', x, y, i * 47, {'id': f'baum{i}', 'skala': 0.8}) for i, (x, y) in enumerate(
        [(-46, -20), (-44, -34), (-4, -36), (8, -34), (-52, 2), (-52, 24), (48, 40), (52, 10)])]
      + [(f'mensch_{1 + i % 6}', -28 + (i % 4) * 4.5, -26 - (i // 4) * 3.5, i * 71, {'id': f'gast{i}'}) for i in range(8)],
    'chemie': [
        ('chemiepark', 0, 12, 0, {'echt': True, 'id': 'chemie'}),
        ('umweltschrank', -34.2, 12 - 3.0, 0, {'id': 'umwelt1'}),
        ('umweltschrank', -32.9, 12 - 3.0, 0, {'id': 'umwelt2'}),
        ('rack_ip54', -3.6, 12 + 8.0, 90, {'id': 'ip54'}),
        ('lkw_sattelzug_it', -62, -58, 90, {'id': 'lkw1'}),
    ],
    'stadt': [
        ('klinik', -120, 72, 0, {'echt': True, 'id': 'klinik'}),
        ('kirche', -55, 82, 0, {'id': 'kirche'}),
        ('rathaus', 0, 76, 0, {'id': 'rathaus'}),
        ('wohnhaus_lochblech', 62, 72, 0, {'echt': True, 'id': 'wohnhaus'}),
        ('buero_1', 125, 76, 0, {'echt': True, 'id': 'buero1'}),
        ('hotel', 172, 100, 0, {'id': 'hotel'}), ('mfh_2', -160, 102, 0, {'id': 'mfh_n1'}), ('mfh_1', 110, 108, 0, {'id': 'mfh_n2'}),
        ('mfh_3', 176, 56, 0, {'id': 'mfh_f2'}), ('mfh_5', -90, 102, 0, {'id': 'mfh_f3'}), ('mfh_5', 25, 106, 0, {'id': 'mfh_f4'}),
        ('schule', -150, 0, 0, {'echt': True, 'id': 'schule'}),
        ('buero_3', 85, 5, 0, {'id': 'buero3'}),
        ('mfh_4', 152, 5, 90, {'id': 'mfh_o1'}),
        ('mfh_5', -92, 5, 90, {'id': 'mfh_f1'}),
        ('sporthalle', -150, -76, 0, {'echt': True, 'id': 'sporthalle'}),
        ('schwimmbad', -72, -80, 0, {'echt': True, 'id': 'schwimmbad'}),
        ('freibad', 55, -78, 0, {'id': 'freibad'}),
        ('parkhaus_lochblech', 160, -75, 0, {'echt': True, 'id': 'parkhaus'}),
        ('buero_2', 90, -27, 0, {'id': 'buero_s'}),
        ('kita', -20, -46, 0, {'id': 'kita'}),
        ('reihenhaus_zeile', -35, -112, 0, {'id': 'reihe1'}),
    ] + [(f'baum_strasse_{1 + i % 2}', -175 + i * 14, 31, i * 37, {'id': f'allee{i}'}) for i in range(26)]
      + [(f'baum_buche_{1 + i % 3}', x, y, i * 53, {'id': f'park{i}', 'skala': 0.7}) for i, (x, y) in enumerate(
          [(-52, -20), (34, -20), (-52, 20), (34, 20), (200, -110), (-190, 60), (205, 30), (100, -112),
           (-110, -115), (-180, -120), (-15, 52), (40, 52)])]
      + [('brunnen', -8, 0, 0, {'id': 'brunnen'}),
         ('marktstand_reihe', -12, 15, 0, {'id': 'markt1'}), ('marktstand_reihe', -12, -15, 180, {'id': 'markt2'}),
         ('cafe_terrasse', 24, 2, 90, {'id': 'cafe1'}), ('cafe_terrasse', 24, -12, 90, {'id': 'cafe3'}), ('cafe_terrasse', 24, 16, 90, {'id': 'cafe4'}), ('cafe_terrasse', -40, 2, -90, {'id': 'cafe2'}),
         ('spielplatz', -165, -40, 0, {'id': 'spielplatz'}), ('baustelle', 215, -22, 0, {'id': 'baustelle'})]
      + [('stadtmoebel', -160 + i * 48, 44, 0 if i % 2 else 180, {'id': f'moebel{i}'}) for i in range(8)]
      + [(f'mensch_{1 + i % 6}', -55 + (i * 37) % 95, -22 + (i * 17) % 46, i * 67, {'id': f'leute{i}'}) for i in range(64)]
      + [(f'mensch_{1 + i % 6}', -170 + (i * 53) % 380, 40 + (i * 7) % 8, i * 41, {'id': f'flanierer{i}'}) for i in range(30)]
      + [(f'pkw_{1 + i % 4}', 130 + (i % 8) * 3.0, -100 - (i // 8) * 10, 0, {'id': f'pkw{i}'}) for i in range(16)],
    'stadion': [
        ('stadion', -80, 0, 0, {'echt': True, 'id': 'stadion'}),
        ('konzert', 125, -10, 0, {'echt': True, 'id': 'konzert'}),
    ] + [(f'pkw_{1 + i % 4}', -190 + (i % 20) * 3.0, -100 - (i // 20) * 9, 0, {'id': f'pkw{i}'}) for i in range(40)]
      + [(f'baum_strasse_{1 + i % 2}', -205 + i * 18, -78, i * 31, {'id': f'baum{i}'}) for i in range(23)],
    'hafen': [
        ('hafen_kai', 0, -45, 0, {'echt': True, 'id': 'kai'}),
        ('binnenschiff', -40, -71, 0, {'id': 'schiff', 'z': -1.4}),
        ('coilschiff', 110, -73, 0, {'id': 'coilschiff', 'z': -1.4}),
        ('lkw_sattelzug_werke', -150, 30, 90, {'id': 'lkw1'}),
        ('lkw_sattelzug_it', -150, 15, 90, {'id': 'lkw2'}),
    ],
    'flughafen': [
        ('flughafen', 0, 40, 0, {'echt': True, 'id': 'fh'}),
        ('flugzeug_regional', -84, -93, 0, {'id': 'flieger_a01'}),
        ('flugzeug_regional', -6, -93, 0, {'id': 'flieger_a03'}),
        ('vorfeldfahrzeuge', -100, -90, 0, {'id': 'vorfeld_a01'}),
        ('vorfeldfahrzeuge', 20, -97, 9, {'id': 'vorfeld_a03'}),
        ('flugzeug_regional', -330, -31, 90, {'id': 'rollend'}),
        ('flugzeug_business', -580, 40, 90, {'id': 'startbereit'}),
        ('flugzeug_business', -205, -31, 90, {'id': 'vorfeld_jet'}),
    ],
    'logistik': [
        ('logistik', 0, 0, 0, {'id': 'logistik'}),
        ('lkw_sattelzug_it', -30, -45, 0, {'id': 'lkw1'}),
        ('lkw_sattelzug_be', 10, -45, 0, {'id': 'lkw2'}),
    ],
}

# Gestaltete Flächen je Bezirk: (x0, y0, x1, y1, Stoff) relativ zur Bezirksmitte; Stoff: pflaster, beton, asphalt, rasen
FLAECHEN = {
    'stadt': [
        (-180, 38, 220, 50, 'pflaster'),           # Promenade
        (-124, -120, -112, 38, 'pflaster'),        # Querweg West
        (112, -120, 124, 38, 'pflaster'),          # Querweg Ost
        (-60, -25, 40, 25, 'pflaster'),            # Marktplatz
        (-22, 52, 22, 62, 'pflaster'),             # Rathausplatz
        (128, -122, 180, -94, 'asphalt'),          # Parkplatz am Parkhaus
    ],
    'rechenzentrum': [
        (-36, -16, 40, 30, 'beton'),               # Vorfeld ums Gebäude
        (-55, -44, -5, -28, 'asphalt'),            # Parkplatz
        (5, -44, 16, -16, 'asphalt'),              # Zufahrt
        (18, -44, 52, -22, 'beton'),               # Edge-/Containerfläche
    ],
    'stadion': [
        (-210, -110, 210, -62, 'asphalt'),         # Parkplatz
        (30, -60, 210, 60, 'rasen'),               # Festwiese
    ],
    'villen': [
        (-76, -6.5, 76, -3.5, 'pflaster'),         # Gehweg Südseite Villenstraße
        (-76, 3.5, 76, 6.5, 'pflaster'),           # Gehweg Nordseite Villenstraße
    ],
}

# ---------- 3. Wohngebiete ----------
WOHNGEBIETE = [
    (-1330, -330, -960, 20),
    (880, 85, 1300, 270),
    (-300, 640, -60, 900),
    (1250, 330, 1500, 640),
    (-20, -230, 200, -70),
    (-260, 30, 160, 140),
    (-1150, 380, -820, 620),
    (380, 225, 560, 310),
    (-1150, 70, -700, 200),
    (130, 600, 280, 820),
    (420, 640, 720, 860),
    (1320, -260, 1650, 120),
    (-600, -260, -440, -120),
]

# Innenstadt und Gewerbe: (Sammlung, x, y, Drehung°) in Weltkoordinaten
STADTBILD = [
    # Gewerbe an der Autobahn
    ('fabrik', -560, -262, 0), ('logistik', -820, -258, 0), ('buero_3', -380, -262, 90), ('feuerwehr', 460, -270, 0),
    ('supermarkt', 170, -278, 0), ('tankstelle', 330, -274, 0), ('fabrik', 960, -250, 0), ('buero_2', 1040, -180, 0),
    # 3 Architektur-Leuchtturmprojekte
    ('arch_wellen_museum', 660, 295, -8),
    ('arch_helix_turm', 920, 680, 0),
    ('arch_innovations_bruecke', -80, -255, 0),
    # Seeviertel: Skyline am Ufer
    ('turm_glas_1', 965, 660, 0), ('turm_glas_2', 1035, 695, 0), ('wohnturm_balkon', 838, 655, 0),
    ('kulturzentrum', 1115, 700, -8), ('pavillon_glas', 990, 738, 0), ('bueroriegel_design', 790, 592, 0),
    ('wohnturm_balkon', 1180, 640, 15), ('turm_glas_1', 720, 715, 0),
    # Bahnhof zwischen Hauptstraße und Gleisen
    ('bahnhof', 0, 133, 0),
    # Höfe und Weiler am Hang
    ('wohnhaus_1', -1180, 300, 20), ('wohnhaus_2', -1150, 330, 10), ('wohnhaus_4', 1180, 80, -15), ('wohnhaus_1', 1215, 115, 5),
]
ZENTREN = [(40, -60, 680, 1.0), (980, 640, 320, 0.85), (-600, -40, 500, 0.95), (700, -60, 520, 0.95), (-250, 440, 480, 0.9), (430, 440, 470, 0.9),
           (-950, 120, 440, 0.75), (950, 200, 440, 0.75), (60, 580, 380, 0.75)]
ZENTREN_DREHUNG = [2, -6, -4, 5, 8, -6, 10, -8, 3]
FUELLHAEUSER = ['wohnhaus_1', 'wohnhaus_2', 'wohnhaus_3', 'wohnhaus_4', 'mfh_1', 'mfh_2', 'mfh_3', 'mfh_4', 'mfh_5', 'reihenhaus_zeile']
MENSCHEN = 160
# Anteil der freien Rasenfläche je Bezirk, der mit Bäumen und Büschen bepflanzt wird
# Bogenbrücken über den Fluss: (x, y, Drehung°) – Deck 3 m über dem Wasser
BRUECKEN_DESIGN = [(420, 208, 0), (-200, 200, 0)]
# Lücken in Bezirken mit Gebäuden schließen: Bezirk → (Bausteine, höchstens, Mindestabstand m)
BEZIRKSBEBAUUNG = {
    'stadt': (['modern_mfh_1', 'modern_mfh_2', 'modern_mfh_3', 'modern_mfh_4',
               'modern_eckhaus_1', 'modern_buero_1', 'buero_glas_1', 'buero_glas_2',
               'modern_mfh_2', 'modern_mfh_3', 'modern_buero_1']
              + [f'altbau_{i}' for i in range(1, 6)]
              + ['geschaeftshaus_1', 'geschaeftshaus_2', 'hotel'], 90, 2.0),
}
BEZIRKSGRUEN = {'stadt': 0.65, 'stadion': 0.45, 'brauerei': 0.5, 'chemie': 0.35, 'betrieb': 0.45, 'rechenzentrum': 0.4, 'villen': 0.55}   # Menschen auf Plätzen und an Eingängen der Bezirke (zufällig, fester Seed)

# ---------- 4. Ansichten ----------
ANSICHTEN = {
    'uebersicht':    {'ziel': (40, 190, 0), 'azimut': 40, 'neigung': 26, 'entfernung': 2050, 'brennweite': 34},
    'werk':          {'ziel': (-635, -62, 4), 'azimut': 14, 'neigung': 47, 'entfernung': 265, 'brennweite': 40},
    'betrieb':       {'ziel': (-338, -73, 2), 'azimut': 14, 'neigung': 50, 'entfernung': 112, 'brennweite': 40},
    'villen':        {'ziel': (-240, -236, 3), 'azimut': 18, 'neigung': 38, 'entfernung': 105, 'brennweite': 42},
    'rechenzentrum': {'ziel': (-276, 383, 1), 'azimut': 12, 'neigung': 54, 'entfernung': 108, 'brennweite': 40},
    'brauerei':      {'ziel': (-558, 392, 4), 'azimut': 14, 'neigung': 50, 'entfernung': 140, 'brennweite': 40},
    'chemie':        {'ziel': (390, 391, 6), 'azimut': 8, 'neigung': 47, 'entfernung': 140, 'brennweite': 40},
    'hafen':         {'ziel': (60, 318, 4), 'azimut': 8, 'neigung': 42, 'entfernung': 330, 'brennweite': 40},
    'stadt':         {'ziel': (40, -88, 8), 'azimut': 10, 'neigung': 48, 'entfernung': 470, 'brennweite': 40},
    'stadion':       {'ziel': (520, -78, 6), 'azimut': 12, 'neigung': 42, 'entfernung': 400, 'brennweite': 40},
    'flughafen':     {'ziel': (-100, 760, 82), 'azimut': 8, 'neigung': 36, 'entfernung': 620, 'brennweite': 40},
}

# ---------- 5. Hotspots (Anker) ----------
# Je Ansicht: (Kennung, Ort). Ort ist entweder (x, y, z) oder ein Suchmuster:
#   {'objekte': 'muster*'}  → Mitte der Begrenzung aller passenden Objekte, Höhe = Oberkante + dz (Standard 0,8 m)
#   {'bezirk': 'werk', 'dz': 35} → Bezirksmitte auf Geländehöhe + dz
# Kennungen müssen zu welt/daten/welt.json (punkte[].orte) passen.
ANKER = {
    'uebersicht': [
        ('werk', {'bezirk': 'werk', 'dz': 30}), ('betrieb', {'bezirk': 'betrieb', 'dz': 22}),
        ('villen', {'bezirk': 'villen', 'dz': 18}),
        ('rechenzentrum', {'bezirk': 'rechenzentrum', 'dz': 22}), ('brauerei', {'bezirk': 'brauerei', 'dz': 26}),
        ('chemie', {'bezirk': 'chemie', 'dz': 34}), ('stadt', {'bezirk': 'stadt', 'dz': 40}),
        ('logistik', {'bezirk': 'logistik', 'dz': 40}), ('windpark', {'objekte': 'wind1__*', 'dz': -75}),
        ('hafen', {'bezirk': 'hafen', 'dz': 30}), ('stadion', {'bezirk': 'stadion', 'dz': 36}),
        ('flughafen', {'bezirk': 'flughafen', 'dz': 24}),
    ],
    'werk': [
        ('fassade', {'objekte': 'werk_verwaltung', 'dz': 2}),
        ('coils', {'objekte': 'werk_stahl__stahl_service_coil*'}),
        ('zuschnitte', {'objekte': 'werk_stahl__stahl_service_blechpaket*'}),
        ('keg', {'objekte': 'werk_kegp*', 'dz': 1.0}),
        ('ibc', {'objekte': 'werk_ibc*', 'dz': 1.0}),
        ('versand', {'objekte': 'werk_lkw[12]', 'dz': 1.0}),
    ],
    'betrieb': [
        ('umkleide', {'objekte': 'betrieb_fabrik__umkleide_spind*'}),
        ('werkstatt', {'objekte': 'betrieb_fabrik__werkstatt_wzschrank_*korpus*'}),
        ('umweltschrank', {'objekte': 'betrieb_fabrik__werkstatt_umweltschrank_*korpus*'}),
        ('montage', {'objekte': 'betrieb_fabrik__werkstatt_ast31*'}),
        ('technikraum', {'objekte': 'betrieb_fabrik__technik_*'}),
        ('lochblechlinie', {'objekte': 'betrieb_fabrik__maschine_lochblech_band*', 'dz': 1.2}),
        ('buero', {'objekte': 'betrieb_fabrik__buero_schreibtisch*'}),
        ('microdc', {'objekte': 'betrieb_microdc__*'}),
    ],
    'villen': [
        ('netzwerkbox', {'objekte': 'villen_horizon__villa_nt_box*', 'dz': 0.8}),
        ('lochblech', {'objekte': 'villen_horizon__villa_lochblech*', 'dz': 1.0}),
    ],
    'rechenzentrum': [
        ('rackreihe', {'objekte': 'rechenzentrum_rz__rz_rack_p2*'}),
        ('colocation', {'objekte': 'rechenzentrum_colo*', 'dz': 1.2}),
        ('kaltgang', {'objekte': 'rechenzentrum_rz__rz_rack_p3*'}),
        ('dlc', {'objekte': 'rechenzentrum_rz__rz_rack_p1*'}),
        ('leitwarte', {'objekte': 'rechenzentrum_rz__rz_rack_p4*'}),
        ('netzraum', {'objekte': 'rechenzentrum_rz__rz_net*'}),
        ('edge', {'objekte': 'rechenzentrum_microdc', 'dz': 3}),
    ],
    'brauerei': [
        ('keglager', {'objekte': 'brauerei_brauerei__keghalle_pal*'}),
        ('ibc', {'objekte': 'brauerei_brauerei__brauerei_ibc*'}),
        ('biergarten', {'objekte': 'brauerei_biergarten', 'dz': 3}),
        ('lkw', {'objekte': 'brauerei_lkw1', 'dz': 4.5}),
    ],
    'chemie': [
        ('ibclager', {'objekte': 'chemie_chemie__freilager_ibc_stapel*'}),
        ('gefahrstoff', {'objekte': 'chemie_umwelt*', 'dz': 1.0}),
        ('ip54', {'objekte': 'chemie_ip54', 'dz': 1.0}),
    ],
    'stadt': [
        ('klinik', {'objekte': 'stadt_klinik__klinik_spind*'}),
        ('klinik_rz', {'objekte': 'stadt_klinik__klinik_rz_rack*'}),
        ('schule', {'objekte': 'stadt_schule__schule_spind*'}),
        ('sporthalle', {'objekte': 'stadt_sporthalle__*spind*'}),
        ('schwimmbad', {'objekte': 'stadt_schwimmbad__*spind*'}),
        ('wohnhaus', {'objekte': 'stadt_wohnhaus__*', 'dz': 2}),
        ('parkhaus', {'objekte': 'stadt_parkhaus__*', 'dz': 2}),
        ('buero', {'objekte': 'stadt_buero1__buero_1_tisch*'}),
        ('serverraum', {'objekte': 'stadt_buero1__buero_rack*'}),
        ('shop', {'objekte': 'stadt_buero3', 'dz': 2}),
    ],
    'stadion': [
        ('kabine', {'objekte': 'stadion_stadion__*spind*'}),
        ('technik', {'objekte': 'stadion_stadion__*rack*'}),
        ('kiosk', {'objekte': 'stadion_stadion__*keg*'}),
        ('fassade', {'objekte': 'stadion_stadion__*lochblech*', 'dz': 1}),
        ('konzert', {'objekte': 'stadion_konzert__*zapf*'}),
    ],
    'hafen': [
        ('kran', {'objekte': 'hafen_kai__*rack_ip54*'}),
        ('coils', {'objekte': 'hafen_kai__*coil*'}),
        ('schiff', {'objekte': 'hafen_coilschiff', 'dz': 2}),
        ('lager', {'objekte': 'hafen_kai__*lagerhalle*', 'dz': 1}),
    ],
    'flughafen': [
        ('personal', {'objekte': 'flughafen_fh__*spind*'}),
        ('server', {'objekte': 'flughafen_fh__*rack*'}),
        ('terminal', {'objekte': 'flughafen_fh__*lochblech*', 'dz': 1}),
    ],
}

# ---------- 2b. Ausbau 11/2026: Ufer-Quartier und Flussvillen (Lage in karte.py, Bauwerke in quartier.py) ----------
# Flussvillen, Mitte (1270, 275): Villen bei dy −15, Anliegerstraße bei dy ≈ +37
# Ufer-Quartier, Mitte (900, 370): Hochhausgruppe am Nordufer beiderseits der Ufer-Allee, Kreisverkehr bei (0, 10)
_VILLEN_FLUSS = [  # (Sammlung, dx, Drehung°, Auto 1, Auto 2) – Einfahrt zur Anliegerstraße im Norden, Pool zum Fluss
    ('sf_villa_a', -130, 180, 'pkw_3', 'auto_coupe'), ('sf_villa_d', -90, 0, 'pkw_1', None),
    ('sf_villa_c', -50, 180, 'auto_coupe', 'pkw_4'), ('sf_villa_e', -8, 180, 'pkw_2', None),
    ('sf_villa_b', 36, 0, 'pkw_3', 'pkw_1'), ('sf_villa_a', 78, 180, 'pkw_4', None), ('sf_villa_d', 120, 0, 'auto_coupe', 'pkw_3'),
]
BESTUECKUNG['quartier'] = [
    ('zk_turm_helix', -65, -70, 0, {'id': 'helix'}),
    ('sf_wohnanlage', -65, -18, 90, {'id': 'wohnen_sw'}),
    ('sf_buero_quadrat', -155, -40, 0, {'id': 'buero_w'}),
    ('zk_turm_klinge', 45, -65, 0, {'id': 'klinge'}),
    ('zk_podium', 140, -40, 0, {'id': 'podium'}),
    ('sf_wohnanlage', -50, 70, 0, {'id': 'wohnen_nw'}),
    ('sf_buero_quadrat', -125, 60, 0, {'id': 'buero_nw'}),
    ('zk_turm_garten', 50, 70, 0, {'id': 'garten'}),
    ('sf_buero_quadrat', 110, 70, 0, {'id': 'buero_no'}),
    ('sf_wohnanlage', 165, 110, 90, {'id': 'wohnen_no'}),
] + [('zk_ladesaeule', 67 + i * 3.6, -16, 0, {'id': f'laden{i}'}) for i in range(6)] \
  + [('stadtmoebel', -190 + i * 40, -112, 0, {'id': f'bank{i}'}) for i in range(10) if abs(-190 + i * 40) > 20] \
  + [(f'mensch_{1 + i % 6}', -195 + (i * 29) % 390, -122 + (i * 13) % 20, i * 61, {'id': f'promenade{i}'}) for i in range(48)] \
  + [(f'mensch_{1 + i % 6}', 100 + (i * 7) % 80, -82 + (i * 5) % 8, i * 83, {'id': f'platz{i}'}) for i in range(12)]
BESTUECKUNG['flussvillen'] = [e for i, (s, dx, dr, a1, a2) in enumerate(_VILLEN_FLUSS) for e in (
    [(s, dx, -15, dr, {'id': f'villa{i}'}), (a1, dx - 4, 20, 180, {'id': f'auto{i}a'})]
    + ([(a2, dx + 3, 20, 180, {'id': f'auto{i}b'})] if a2 else []))] \
  + [(f'mensch_{1 + i % 6}', -140 + i * 40, 12, i * 97, {'id': f'nachbar{i}'}) for i in range(7)]
FLAECHEN['quartier'] = [
    (-150, -15, -105, 5, 'pflaster'),             # Platz vor dem Bürohaus West
    (64, -22, 92, -8, 'pflaster'),                # Platz an den Ladesäulen
    (95, -92, 185, -72, 'pflaster'),              # Vorplatz Sockelgebäude zum Fluss
]
FLAECHEN['flussvillen'] = [(dx - 8, 3, dx + 7, 34, 'pflaster') for (_, dx, *_r) in _VILLEN_FLUSS]   # Einfahrten bis zur Straße
BEZIRKSGRUEN['quartier'] = 0.45
BEZIRKSGRUEN['flussvillen'] = 0.35
ANSICHTEN['quartier'] = {'ziel': (965, 330, 48), 'azimut': 18, 'neigung': 27, 'entfernung': 760, 'brennweite': 35}
ANSICHTEN['flussvillen'] = {'ziel': (1270, 262, 3), 'azimut': 8, 'neigung': 40, 'entfernung': 260, 'brennweite': 40}
# SCHÄFER-Produkte im Ufer-Quartier und an den Flussvillen (Hotspots unten in ANKER)
BESTUECKUNG['quartier'] += [
    ('rack_ip54', 90, -14, 0, {'id': 'ladetechnik'}),       # Schutzschrank für die Ladesäulen
    ('micro_dc', -120, -78, 0, {'id': 'edge'}),              # Edge-Rechenzentrum hinter dem Bürohaus West
    ('biergarten', 125, -84, 0, {'id': 'biergarten'}),       # Ausschank auf dem Vorplatz zum Fluss
] + [(f'mensch_{1 + i % 6}', 117 + (i % 4) * 4.5, -86 + (i // 4) * 3.5, i * 53, {'id': f'gast{i}'}) for i in range(8)]
BESTUECKUNG['flussvillen'] += [
    ('prod_nt_box_real', -8 + 4, -9, 180, {'id': 'netzwerkbox'}),    # Netzwerk-Box im Technikraum der Villa E (im Haus)
] + [('prod_lochblech_gehaeuse', dx + 9.5, 4.5, 90, {'id': f'waermepumpe{i}'})   # Wärmepumpe in Lochblech-Verkleidung
     for i, (_, dx, *_r) in enumerate(_VILLEN_FLUSS)]
ANKER['uebersicht'] += [('quartier', {'bezirk': 'quartier', 'dz': 70}), ('flussvillen', {'bezirk': 'flussvillen', 'dz': 16})]
ANKER['quartier'] = [
    ('ladepark', {'objekte': 'quartier_ladetechnik', 'dz': 1.0}),
    ('edge', {'objekte': 'quartier_edge', 'dz': 3}),
    ('biergarten', {'objekte': 'quartier_biergarten', 'dz': 3}),
]
ANKER['flussvillen'] = [
    ('netzwerkbox', {'objekte': 'flussvillen_netzwerkbox*', 'dz': 0.8}),
    ('waermepumpe', {'objekte': 'flussvillen_waermepumpe1*', 'dz': 1.0}),
]

# ---------- 2c. Neue Stadtmitte am Nordufer (11/2026, nach Referenzbildern; Lage in karte.py, Straßenraum in stadtmitte.py) ----------
# Stadtmitte (40, 380): Westquartier mit Klinik, Schule, Parkhaus; Brunnenplatz östlich des Boulevards zwischen
# Lochblech-Stadthäusern; Pavillon und Ring-Platz am Ufer. Gebäude mit Hotspots bleiben „echt“ (Kennungen wie bisher).
BESTUECKUNG['stadt'] = [
    ('klinik', -136, 75, 0, {'echt': True, 'id': 'klinik'}),
    ('schule', -270, 75, 0, {'echt': True, 'id': 'schule'}),
    ('parkhaus_lochblech', -270, -35, 0, {'echt': True, 'id': 'parkhaus'}),
    ('wohnhaus_lochblech', -155, -15, 0, {'echt': True, 'id': 'wohnhaus'}),
    ('buero_1', -110, -35, 0, {'echt': True, 'id': 'buero1'}),
    ('sporthalle', 185, -35, 0, {'echt': True, 'id': 'sporthalle'}),
    ('schwimmbad', 150, 85, 0, {'echt': True, 'id': 'schwimmbad'}),
    ('buero_3', 44, -35, 0, {'id': 'buero3'}),
    ('rathaus', -13, 23, 0, {'id': 'rathaus'}),
    ('sk_pavillon', 45, -112, 0, {'id': 'pavillon'}),
    ('sk_ringplatz', -30, -114, 0, {'id': 'ringplatz'}),
    ('sk_ring', -30, -110, 0, {'id': 'ring'}),
    # Brunnenplatz (−18 … 72 / 330 … 392): Brunnen, Cafés, Markt, Bäume, Bänke
    ('brunnen', -13, -20, 0, {'id': 'brunnen'}),
    ('cafe_terrasse', -52, -32, 90, {'id': 'cafe1'}), ('cafe_terrasse', -52, -14, 90, {'id': 'cafe2'}),
    ('cafe_terrasse', 26, -32, -90, {'id': 'cafe3'}), ('cafe_terrasse', 26, -14, -90, {'id': 'cafe4'}),
    ('cafe_terrasse', -40, 4, 0, {'id': 'cafe5'}), ('cafe_terrasse', 14, 4, 0, {'id': 'cafe6'}),
    ('marktstand_reihe', -13, -38, 0, {'id': 'markt1'}),
] + [(f'baum_strasse_{1 + i % 2}', x, y, i * 37, {'id': f'platzbaum{i}'}) for i, (x, y) in enumerate(
        [(-54 + 14 * k, -47) for k in range(7)] + [(-55, -2), (28, -2)])] \
  + [('stadtmoebel', -46 + k * 22, -44, 0, {'id': f'platzbank{k}'}) for k in range(4)] \
  + [(f'mensch_{1 + i % 6}', -56 + (i * 37) % 86, -48 + (i * 17) % 58, i * 67, {'id': f'leute{i}'}) for i in range(60)] \
  + [(f'mensch_{1 + i % 6}', -55 + (i * 23) % 150, -132 + (i * 11) % 30, i * 41, {'id': f'ufer{i}'}) for i in range(36)]
FLAECHEN['stadt'] = [
    (-58, -50, 32, 12, 'pflaster'),               # Brunnenplatz
    (-58, -75, 32, -50, 'pflaster'),              # Platzzugang von der Uferstraße (Blick zum Pavillon)
    (-170, 55, -100, 59, 'pflaster'),             # Klinik-Vorfahrt
]
BEZIRKSBEBAUUNG.pop('stadt', None)              # keine zufällig gestreuten Füllhäuser mehr in der Mitte
BEZIRKSGRUEN['stadt'] = 0.5

# Blockrand: Häuserzeilen entlang jeder Straße der Mitte, Front zur Straße, geschlossene Kanten, grüne Höfe
FUSS = {'klinik': (61, 32), 'schule': (50, 30), 'parkhaus_lochblech': (60, 32), 'wohnhaus_lochblech': (40, 16),
        'buero_1': (29, 22), 'sporthalle': (45, 28), 'schwimmbad': (60, 36), 'buero_3': (25, 24), 'rathaus': (40, 25),
        'sk_pavillon': (80, 40), 'sk_ringplatz': (49, 48), 'kirche': (30, 18),
        'sk_block_a': (52, 27), 'sk_block_b': (45, 45), 'sk_block_c': (35, 25), 'sk_block_d': (68, 21),
        'sk_block_e': (51, 31), 'sk_haus_a': (25, 17), 'sk_haus_b': (21, 17), 'sk_haus_c': (29, 18),
        'sk_haus_d': (23, 16), 'sk_haus_e': (27, 17)}
BLOCKRAND_TYPEN = ['sk_haus_c', 'sk_haus_b', 'sk_block_c', 'sk_haus_a', 'sk_haus_e', 'sk_block_a', 'sk_haus_d',
                   'sk_haus_b', 'sk_block_e', 'sk_haus_a', 'sk_haus_c', 'sk_block_d']


def _bbox(x, y, w, d, dreh):
    c, s = math.cos(math.radians(dreh)), math.sin(math.radians(dreh))
    pk = [(x + a * c - b * s, y + a * s + b * c) for a, b in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]
    return (min(p[0] for p in pk), min(p[1] for p in pk), max(p[0] for p in pk), max(p[1] for p in pk)), pk


def blockrand(kenn, strassen, rueck=None, seed=0):
    import karte as K
    mx, my = K.BEZIRKE[kenn]['mitte']
    hx, hy = K.BEZIRKE[kenn]['halb']
    belegt = [(mx + a, my + b, mx + c, my + d) for (a, b, c, d, _) in FLAECHEN.get(kenn, [])]
    for e in BESTUECKUNG.get(kenn, []):
        if e[0] in FUSS:
            w, d = FUSS[e[0]]
            belegt.append(_bbox(mx + e[1], my + e[2], w, d, e[3])[0])
    out, i = [], seed
    for name in strassen:
        pkte, breite, _ = K.STRASSEN[name]
        lin = K.Linie(pkte, 2.0)
        r0 = (rueck or {}).get(name, 4.0)
        for seite in (1, -1):
            s = 4.0
            while s < lin.L - 4.0:
                gesetzt = False
                for versuch in range(4):
                    typ = BLOCKRAND_TYPEN[(i + versuch) % len(BLOCKRAND_TYPEN)]
                    w, d = FUSS[typ]
                    (cx, cy), wd = lin.quer(min(s + w / 2, lin.L), seite * (breite / 2 + r0 + d / 2))
                    dreh = math.degrees(wd) + (0.0 if seite > 0 else 180.0)
                    bb, pk = _bbox(cx, cy, w, d, dreh)
                    if not (mx - hx + 2 < bb[0] and bb[2] < mx + hx - 2 and my - hy + 2 < bb[1] and bb[3] < my + hy - 2):
                        continue
                    if any(K.strassen_abstand(px, py) < 1.5 for px, py in pk + [(cx, cy)]):
                        continue
                    if any(math.hypot(cx - kx, cy - ky) < 24 + max(w, d) / 2 for kx, ky in K.KREISEL_MITTE):
                        continue
                    if K.fluss_abstand(cx, cy) < 45 + d / 2:
                        continue
                    if any(bb[0] < b[2] + 1.5 and b[0] < bb[2] + 1.5 and bb[1] < b[3] + 1.5 and b[1] < bb[3] + 1.5 for b in belegt):
                        continue
                    out.append((typ, cx - mx, cy - my, dreh, {'id': f'rand{len(out)}'}))
                    belegt.append(bb)
                    s += w + 1.6
                    i += versuch + 1
                    gesetzt = True
                    break
                if not gesetzt:
                    s += 3.0
    return out


BESTUECKUNG['stadt'] += blockrand('stadt', ['boulevard', 'ufer_mitte', 'markt_nord', 'markt_ost', 'ufer_west', 'west_gasse',
                                            'quer_west', 'nordstrasse', 'ost', 'gewerbe'], {'boulevard': 7.5}, seed=0)
# Altstadt (−365, 355): Häuserzeile zum Fluss, Zeile an der Uferstraße, Kirchplatz mit Häusern ringsum
_ALT = ['sk_altstadt_1', 'sk_altstadt_2', 'sk_altstadt_3', 'sk_altstadt_4', 'sk_altstadt_5', 'sk_altstadt_6']
_ALT_B = {'sk_altstadt_1': 8.0, 'sk_altstadt_2': 9.0, 'sk_altstadt_3': 7.5, 'sk_altstadt_4': 8.5, 'sk_altstadt_5': 9.5,
          'sk_altstadt_6': 8.0}


def _zeile(x0, x1, y, dreh, start, laengs='x'):
    out, t, i = [], x0, start
    while True:
        n = _ALT[(i * 5 + 3) % 6]
        b = _ALT_B[n] + 0.15
        if t + b > x1:
            return out
        m = t + b / 2
        out.append((n, m, y, dreh, {'id': f'haus{i}'}) if laengs == 'x' else (n, y, m, dreh, {'id': f'haus{i}'}))
        t += b
        i += 1


BESTUECKUNG['altstadt'] = (
    [('kirche', 0, 30, 0, {'id': 'kirche'})]
    + _zeile(-64, 64, -112, 0, 0)                 # zum Fluss
    + _zeile(-64, 64, -72, 0, 20)                 # an der Uferstraße
    + _zeile(-46, 58, -58, 90, 40, 'y')           # Westseite Kirchplatz (Front nach Osten)
    + _zeile(-46, 58, 58, -90, 60, 'y')           # Ostseite
    + _zeile(-44, 44, 86, 0, 80)                  # Nordseite
    + [(f'mensch_{1 + i % 6}', -40 + (i * 29) % 80, -50 + (i * 13) % 60, i * 59, {'id': f'leute{i}'}) for i in range(26)]
    + [(f'baum_buche_{1 + i % 3}', x, y, i * 41, {'id': f'linde{i}', 'skala': 0.7}) for i, (x, y) in enumerate(
        [(-30, -40), (30, -40), (-30, 0), (30, 0)])]
    + [('brunnen', 0, -20, 0, {'id': 'brunnen'})])
FLAECHEN['altstadt'] = [(-48, -60, 48, 22, 'pflaster'), (-68, -98, 68, -86, 'pflaster'), (-6, -86, 6, -60, 'pflaster')]
BEZIRKSGRUEN['altstadt'] = 0.1
BESTUECKUNG['sportpark'] = [('sk_sportplatz', 0, 0, 0, {'id': 'platz'})] + \
    [(f'mensch_{1 + i % 6}', -40 + i * 7, 4 + (i % 3) * 3, i * 31, {'id': f'spieler{i}'}) for i in range(12)]
BEZIRKSGRUEN['sportpark'] = 0.0
BRUECKEN_DESIGN = []                              # Querung jetzt über die Bogenbrücke der Mittelachse (stadtmitte.py)
STADTBILD = [e for e in STADTBILD if e[0] != 'bahnhof'] + [('bahnhof', 150, 133, 0)]
# Keine gestreuten Wohnhäuser mehr am Nordufer der Mitte; die alte Stadtfläche im Süden wird Wohnpark (stadtmitte.py)
_WEG = ((-250, 440), (430, 440), (60, 580), (40, -60))
ZENTREN_DREHUNG = [d for z, d in zip(ZENTREN, ZENTREN_DREHUNG) if z[:2] not in _WEG]
ZENTREN = [z for z in ZENTREN if z[:2] not in _WEG]
ANSICHTEN['stadt'] = {'ziel': (12, 372, 8), 'azimut': 10, 'neigung': 27, 'entfernung': 640, 'brennweite': 36}
ANSICHTEN['hafen'] = {'ziel': (-860, 338, 4), 'azimut': 8, 'neigung': 42, 'entfernung': 330, 'brennweite': 40}
ANSICHTEN['chemie'] = {'ziel': (-930, -49, 6), 'azimut': 8, 'neigung': 47, 'entfernung': 140, 'brennweite': 40}
ANSICHTEN['rechenzentrum'] = {'ziel': (444, 443, 1), 'azimut': 12, 'neigung': 54, 'entfernung': 108, 'brennweite': 40}
# Wohnpark Süd (40, −60): Einfamilienhäuser beidseits der geschwungenen Wohnwege, Front zum Weg, Gärten dahinter;
# an der Hauptstraße eine Zeile Stadthäuser
import karte as _K  # noqa: E402


def _wohnpark():
    mx, my = _K.BEZIRKE['wohnpark']['mitte']
    out, i = [], 0
    for name in ('wohnweg_sued', 'wohnweg_mitte', 'wohnweg_nord'):
        lin = _K.Linie(_K.WOHNWEGE[name], 4.0)
        s = 16.0
        while s < lin.L - 14.0:
            for seite in (1, -1):
                if name == 'wohnweg_nord' and seite > 0:
                    continue
                (x, y), w = lin.quer(s, seite * 13.5)
                if abs(x - 40.0) < 20.0:        # Querweg frei lassen
                    continue
                dreh = math.degrees(w) + (0.0 if seite > 0 else 180.0)
                typ = f'sk_efh_{1 + (i * 3 + (name == "wohnweg_mitte")) % 4}'
                out.append((typ, x - mx, y - my, dreh, {'id': f'efh{i}'}))
                g = (x - math.sin(w) * seite * 17.0 - mx, y + math.cos(w) * seite * 17.0 - my)
                out.append((f'baum_buche_{1 + i % 3}', g[0] + (i % 3 - 1) * 4.0, g[1], i * 47, {'id': f'garten{i}', 'skala': 0.7}))
                i += 1
            s += 19.0
    for k, x in enumerate((-130.0, -50.0, 125.0, 205.0)):     # Stadthäuser an der Hauptstraße, Front nach Norden
        out.append(('sk_block_d', x - mx, 76.0 - my, 180.0, {'id': f'zeile{k}'}))
    return out


BESTUECKUNG['wohnpark'] = _wohnpark()
BEZIRKSGRUEN['wohnpark'] = 0.3


# ---------- 2d. Neue Viertel und Gestaltung grau/anthrazit (11/2026) ----------
# Alte gestreute Siedlungen (rote Ziegeldächer) entfallen; stattdessen geplante Viertel. Platzhalter-Zentrum ohne Gewicht,
# damit die Streu-Logik in welt.py eine nicht leere Liste hat.
ZENTREN = [(0, -5000, 10, 0.0)]
ZENTREN_DREHUNG = [0]
STADTBILD = [e for e in STADTBILD if not (e[0] in ('fabrik', 'buero_2') and e[1] > 900) and e[0] not in ('wohnhaus_1', 'wohnhaus_2', 'wohnhaus_4')]
# Gewerbepark (1090, −95): Autohaus an der Allee, Glas-Bürohäuser beidseits des Boulevards, Parkplätze dazwischen
BESTUECKUNG['gewerbepark'] = [
    ('sk_autohaus', -112, 58, -90, {'id': 'autohaus'}),
    ('sk_buero_d', -95, -62, 0, {'id': 'buero_d'}), ('sk_buero_c', -22, -60, 0, {'id': 'buero_c'}),
    ('sk_buero_a', 50, -58, 0, {'id': 'buero_a'}), ('sk_buero_b', 118, -62, 0, {'id': 'buero_b'}),
    ('sf_buero_quadrat', 2, 62, 180, {'id': 'buero_quadrat'}), ('buero_glas_2', 72, 56, 180, {'id': 'buero_glas'}),
    ('modern_buero_1', 140, 58, 180, {'id': 'buero_holz'}),
] + [(f'baum_strasse_{1 + k % 2}', x, y, k * 37, {'id': f'gp_baum{k}'})
     for k, (x, y) in enumerate([(-60, 100), (-30, 100), (20, 100), (110, 100), (150, 100), (-150, -110), (-60, -110),
                                 (10, -110), (85, -110), (150, -110), (-160, 0), (160, 30), (160, -30)])]
BESTUECKUNG['gewerbepark'] += [('sk_buero_c', -48, 72, 0, {'id': 'buero_c2'})]
# Parkplätze mit Autos (Süden) und Ausstellungsautos vor dem Autohaus (Westen)
import random as _r  # noqa: E402
_rp = _r.Random(91)
for _row, _yy in enumerate((-100.0, -116.0)):
    for _i in range(90):
        _xx = -152 + _i * 3.4
        if _rp.random() < 0.72:
            BESTUECKUNG['gewerbepark'].append((f'pkw_{_rp.randint(1, 4)}', _xx, _yy, 90 + 180 * _row + _rp.uniform(-3, 3), {'id': f'gp_auto{_row}_{_i}'}))
for _i in range(10):
    for _c, _xx in enumerate((-150.0, -158.0)):
        BESTUECKUNG['gewerbepark'].append((['auto_coupe', 'pkw_1', 'pkw_3', 'pkw_4'][(_i + _c) % 4], _xx, 30 + _i * 5.6, 0, {'id': f'gp_schau{_c}_{_i}'}))
FLAECHEN['gewerbepark'] = [(-162, 24, -146, 88, 'pflaster'), (-75, 20, -40, 100, 'asphalt'), (24, 20, 52, 100, 'asphalt'), (95, 20, 125, 100, 'asphalt'),
                           (-160, -125, 160, -90, 'asphalt'), (-150, -40, 160, -15, 'pflaster')]
BEZIRKSGRUEN['gewerbepark'] = 0.75
# Villen: Architektenvillen dicht an dicht am Weg, Gärten mit Pool und Bäumen nach hinten
_VILLEN_TYPEN = ['sf_villa_a', 'sf_villa_d', 'modern_efh_1', 'sf_villa_b', 'sf_villa_e', 'modern_efh_2', 'sf_villa_c',
                 'sf_villa_a', 'sf_villa_e', 'sf_villa_d']


def _villenreihen(kenn, xs, abstand, seed):
    out = []
    for k, x in enumerate(xs):
        for r, (dy, dreh) in enumerate(((abstand, 0), (-abstand, 180))):
            typ = _VILLEN_TYPEN[(k * 2 + r + seed) % len(_VILLEN_TYPEN)]
            out.append((typ, x, dy, dreh, {'id': f'{kenn}_{k}_{r}'}))
            out.append((f'baum_buche_{1 + (k + r) % 3}', x + 18, dy + (26 if dy > 0 else -26), k * 41 + r * 13,
                        {'id': f'{kenn}_b{k}_{r}', 'skala': 0.8}))
            out.append((f'busch_{1 + (k + r) % 3}', x - 17, dy + (24 if dy > 0 else -24), k * 29, {'id': f'{kenn}_h{k}_{r}'}))
    return out


BESTUECKUNG['seevillen'] = [(n, x, y + 15, d, o) for (n, x, y, d, o) in _villenreihen('sv', [-150 + 43 * k for k in range(8)], 34, 0)]
BESTUECKUNG['seevillen'] += [(_VILLEN_TYPEN[(k * 3 + 1) % len(_VILLEN_TYPEN)], x, -86, 0, {'id': f'sv_q{k}'})
                             for k, x in enumerate([-140 + 44 * k for k in range(7)])]
FLAECHEN['seevillen'] = []
BEZIRKSGRUEN['seevillen'] = 0.6
BESTUECKUNG['villen_west'] = _villenreihen('vw', [-205 + 43 * k for k in range(10)], 32, 3)
BEZIRKSGRUEN['villen_west'] = 0.6
STADTBILD = [e for e in STADTBILD if not (e[0] in ('fabrik', 'logistik') and e[2] < -200 and e[1] < -500)]
ANSICHTEN['villen_west'] = {'ziel': (-760, -240, 4), 'azimut': 18, 'neigung': 36, 'entfernung': 420, 'brennweite': 38}
# Wohnpark: jedes dritte Haus ein moderner Kubus (Flachdach, grau) statt Satteldach
BESTUECKUNG['wohnpark'] = [(('modern_efh_1' if (i // 6) % 2 == 0 else 'modern_efh_2') if (i % 3 == 1 and str(o.get('id', '')).startswith('efh')) else t, dx, dy, d, o)
                           for i, (t, dx, dy, d, o) in enumerate(BESTUECKUNG['wohnpark'])]
ANSICHTEN['gewerbepark'] = {'ziel': (1075, -80, 8), 'azimut': 28, 'neigung': 34, 'entfernung': 430, 'brennweite': 38}
ANSICHTEN['seevillen'] = {'ziel': (1350, 450, 4), 'azimut': 20, 'neigung': 36, 'entfernung': 380, 'brennweite': 38}

