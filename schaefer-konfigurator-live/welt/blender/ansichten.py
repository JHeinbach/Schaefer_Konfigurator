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
SONNE_HOEHE = 36.0        # Grad über dem Horizont
SONNE_DREHUNG = 212.0     # Richtung zur Sonne (0 = Norden, im Uhrzeigersinn) – Südwesten
SONNE_STAERKE = 4.2
HIMMEL_STAERKE = 0.32
BELICHTUNG = 0.0
DUNST = 0.34
DUNST_FARBE = '#cddbe7'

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
    ] + [('keg_palette', -2 + (i % 10) * 1.5, -30 - (i // 10) * 1.3, 0, {'id': f'kegp{i}'}) for i in range(50)]
      + [('ibc_stapel', 26 + (i % 8) * 1.5, -30 - (i // 8) * 1.4, 0, {'id': f'ibc{i}'}) for i in range(40)]
      + [('coil', 64 + (i % 8) * 2.3, -8 - (i // 8) * 2.6, 90, {'id': f'coil{i}'}) for i in range(32)]
      + [('blechpaket', 64 + (i % 6) * 3.2, -32 - (i // 6) * 1.8, 0, {'id': f'blech{i}'}) for i in range(18)]
      + [('gabelstapler', x, y, r, {'id': f'stapler{i}'}) for i, (x, y, r) in enumerate([(16, -24, 80), (52, -20, 200), (40, -50, 20)])]
      + [('lkw_sattelzug_it', 20 + i * 5, -64, 180, {'id': f'park{i}'}) for i in range(3)]
      + [(f'pkw_{1 + i % 4}', -112 + i * 3.0, -78, 0, {'id': f'pkw{i}'}) for i in range(12)],
    'betrieb': [
        ('fabrik', 0, 12, 0, {'echt': True, 'id': 'fabrik'}),
        ('micro_dc', 44, 18, 90, {'echt': True, 'id': 'microdc'}),
        ('lkw_sattelzug_be', -52, 10, 0, {'id': 'lkw1'}),
        ('transporter', 20, -38, 0, {'id': 'van'}),
    ] + [(f'pkw_{1 + i % 4}', -40 + i * 3.0, -46, 0, {'id': f'pkw{i}'}) for i in range(14)],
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
        ('klinik', -158, 85, 0, {'echt': True, 'id': 'klinik'}),
        ('kirche', -60, 100, 0, {'id': 'kirche'}),
        ('rathaus', 20, 95, 0, {'id': 'rathaus'}),
        ('wohnhaus_lochblech', 100, 85, 0, {'echt': True, 'id': 'wohnhaus'}),
        ('buero_1', 180, 95, 0, {'echt': True, 'id': 'buero1'}),
        ('schule', -170, -10, 0, {'id': 'schule'}),
        ('buero_3', 115, 0, 0, {'id': 'buero3'}),
        ('sporthalle', -170, -88, 0, {'echt': True, 'id': 'sporthalle'}),
        ('schwimmbad', -60, -95, 0, {'echt': True, 'id': 'schwimmbad'}),
        ('freibad', 70, -90, 0, {'id': 'freibad'}),
        ('parkhaus_lochblech', 185, -92, 0, {'echt': True, 'id': 'parkhaus'}),
        ('mfh_2', -205, 122, 0, {'id': 'mfh_n1'}), ('mfh_4', 205, 0, 90, {'id': 'mfh_o1'}), ('mfh_1', 205, -40, 90, {'id': 'mfh_o2'}),
        ('mfh_3', -215, -55, 90, {'id': 'mfh_w1'}), ('buero_2', 82, -28, 0, {'id': 'buero_s'}), ('mfh_5', -10, -128, 0, {'id': 'mfh_s1'}),
        ('kita', -60, -40, 0, {'id': 'kita'}), ('hotel', 75, 122, 0, {'id': 'hotel'}), ('mfh_1', 120, 125, 0, {'id': 'mfh_n2'}),
        ('mfh_5', -80, 5, 90, {'id': 'mfh_f1'}), ('mfh_3', 175, 62, 0, {'id': 'mfh_f2'}), ('mfh_5', -90, 70, 0, {'id': 'mfh_f3'}),
        ('mfh_5', 60, 65, 0, {'id': 'mfh_f4'}), ('reihenhaus_zeile', -20, -65, 0, {'id': 'reihe1'}),
    ] + [(f'baum_strasse_{1 + i % 2}', -215 + i * 15, 52, i * 37, {'id': f'allee{i}'}) for i in range(30) if abs(-215 + i * 15 + 115) > 10 and abs(-215 + i * 15 - 150) > 10]
      + [(f'baum_buche_{1 + i % 3}', x, y, i * 53, {'id': f'park{i}', 'skala': 0.7}) for i, (x, y) in enumerate(
          [(-30, -22), (50, -22), (-30, 18), (50, 18), (10, -26), (-215, -130), (215, -130), (-215, 130), (220, 40), (140, -135),
           (-100, -30), (-135, -45), (-135, 20), (-210, 20), (165, 20), (225, -70), (-100, -125), (5, -105), (135, -45), (-40, 60),
           (-150, 125), (40, 125), (-5, 20), (95, 20), (-200, -130)])]
      + [(f'mensch_{1 + i % 6}', -30 + (i % 8) * 10, -18 + (i // 8) * 9, i * 67, {'id': f'leute{i}'}) for i in range(32)]
      + [(f'pkw_{1 + i % 4}', 160 + (i % 8) * 3.0, -126 - (i // 8) * 10, 0, {'id': f'pkw{i}'}) for i in range(16)],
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
        (-225, 32, 225, 48, 'pflaster'),           # Promenade
        (-122, -140, -108, 140, 'pflaster'),       # Querweg West
        (143, -140, 157, 140, 'pflaster'),         # Querweg Ost
        (-45, -35, 65, 28, 'pflaster'),            # Marktplatz
        (-195, 52, -125, 68, 'asphalt'),           # Vorfahrt Klinik
        (-5, 60, 45, 80, 'pflaster'),              # Rathausplatz
        (150, -140, 225, -112, 'asphalt'),         # Parkplatz am Parkhaus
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
    ('fabrik', -560, -262, 0), ('logistik', -820, -258, 0), ('buero_3', -380, -262, 90), ('feuerwehr', -240, -272, 0),
    ('supermarkt', 170, -278, 0), ('tankstelle', 330, -274, 0), ('fabrik', 960, -250, 0), ('buero_2', 1040, -180, 0),
    # Bahnhof zwischen Hauptstraße und Gleisen
    ('bahnhof', 0, 133, 0),
    # Höfe und Weiler am Hang
    ('wohnhaus_1', -1180, 300, 20), ('wohnhaus_2', -1150, 330, 10), ('wohnhaus_4', 1180, 80, -15), ('wohnhaus_1', 1215, 115, 5),
]
ZENTREN = [(40, -60, 680, 1.0), (-600, -40, 500, 0.95), (700, -60, 520, 0.95), (-250, 440, 480, 0.9), (430, 440, 470, 0.9),
           (-950, 120, 440, 0.75), (950, 200, 440, 0.75), (60, 580, 380, 0.75)]
ZENTREN_DREHUNG = [2, -4, 5, 8, -6, 10, -8, 3]
FUELLHAEUSER = ['wohnhaus_1', 'wohnhaus_2', 'wohnhaus_3', 'wohnhaus_4', 'mfh_1', 'mfh_2', 'mfh_3', 'mfh_4', 'mfh_5', 'reihenhaus_zeile']
MENSCHEN = 160   # Menschen auf Plätzen und an Eingängen der Bezirke (zufällig, fester Seed)

# ---------- 4. Ansichten ----------
ANSICHTEN = {
    'uebersicht':    {'ziel': (0, 210, 0), 'azimut': 6, 'neigung': 28, 'entfernung': 2150, 'brennweite': 40},
    'werk':          {'ziel': (-635, -62, 4), 'azimut': 14, 'neigung': 47, 'entfernung': 265, 'brennweite': 40},
    'betrieb':       {'ziel': (-338, -73, 2), 'azimut': 14, 'neigung': 50, 'entfernung': 112, 'brennweite': 40},
    'rechenzentrum': {'ziel': (-276, 383, 1), 'azimut': 12, 'neigung': 54, 'entfernung': 108, 'brennweite': 40},
    'brauerei':      {'ziel': (-558, 392, 4), 'azimut': 14, 'neigung': 50, 'entfernung': 140, 'brennweite': 40},
    'chemie':        {'ziel': (390, 391, 6), 'azimut': 8, 'neigung': 47, 'entfernung': 140, 'brennweite': 40},
    'hafen':         {'ziel': (60, 318, 4), 'azimut': 8, 'neigung': 42, 'entfernung': 330, 'brennweite': 40},
    'stadt':         {'ziel': (40, -78, 8), 'azimut': 12, 'neigung': 46, 'entfernung': 470, 'brennweite': 40},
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
        ('rechenzentrum', {'bezirk': 'rechenzentrum', 'dz': 22}), ('brauerei', {'bezirk': 'brauerei', 'dz': 26}),
        ('chemie', {'bezirk': 'chemie', 'dz': 34}), ('stadt', {'bezirk': 'stadt', 'dz': 40}),
        ('logistik', {'bezirk': 'logistik', 'dz': 40}), ('windpark', {'objekte': 'wind2__*', 'dz': -75}),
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
        ('umkleide', {'objekte': 'betrieb_fabrik__umkleide_spinde_*korpus*'}),
        ('werkstatt', {'objekte': 'betrieb_fabrik__werkstatt_wzschrank_*korpus*'}),
        ('umweltschrank', {'objekte': 'betrieb_fabrik__werkstatt_umweltschrank_*korpus*'}),
        ('montage', {'objekte': 'betrieb_fabrik__werkstatt_werkbank_*platte*'}),
        ('technikraum', {'objekte': 'betrieb_fabrik__technik_rack_*'}),
        ('buero', {'objekte': 'betrieb_fabrik__buero_schreibtisch*'}),
        ('microdc', {'objekte': 'betrieb_microdc__*'}),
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
