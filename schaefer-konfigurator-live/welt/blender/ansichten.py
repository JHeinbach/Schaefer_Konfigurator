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

# ---------- 1. Licht ----------
SONNE_HOEHE = 32.0        # Grad über dem Horizont (warmes Nachmittagslicht für tiefe architektonische Schatten)
SONNE_DREHUNG = 225.0     # Richtung zur Sonne (0 = Norden, im Uhrzeigersinn) – Südwesten
SONNE_STAERKE = 3.4
HIMMEL_STAERKE = 1.0
HIMMEL_HDRI = 'kloofendal_48d_partly_cloudy_puresky'   # Poly Haven (assets/polyhaven/holen.py)
HIMMEL_KAPPE = 40.0       # Sonnenscheibe im HDRI kappen (die Lampe macht die Schatten)
BELICHTUNG = 0.04
DUNST = 0.24
DUNST_FARBE = '#dce4ec'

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
