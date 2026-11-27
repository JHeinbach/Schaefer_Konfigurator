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
    ] + [(f'pkw_{1 + i % 4}', -48 + i * 3.0, -38, 0, {'id': f'pkw{i}'}) for i in range(8)],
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
        ('klinik', -62, 28, 0, {'echt': True, 'id': 'klinik'}),
        ('buero_1', 42, 34, 0, {'echt': True, 'id': 'buero1'}),
        ('buero_2', 92, 40, 0, {'id': 'buero2'}),
        ('buero_3', 62, -38, 0, {'id': 'buero3'}),
        ('schule', -58, -52, 0, {'id': 'schule'}),
    ] + [(f'baum_strasse_{1 + i % 2}', -112 + i * 16, -78, i * 37, {'id': f'baum{i}'}) for i in range(15)]
      + [(f'baum_strasse_{1 + i % 2}', -118 + i * 13, 10, i * 41, {'id': f'allee{i}'}) for i in range(19) if abs(-118 + i * 13) > 12]
      + [(f'baum_buche_{1 + i % 3}', x, y, i * 53, {'id': f'park{i}', 'skala': 0.65}) for i, (x, y) in enumerate([(-24, -46), (30, -46), (-24, -22), (30, -20), (-110, -40), (115, -30)])]
      + [(f'pkw_{1 + i % 4}', 95 + (i % 10) * 3.0, -66 - (i // 10) * 12, 0 if i < 10 else 180, {'id': f'pkw{i}'}) for i in range(18)],
    'logistik': [
        ('logistik', 0, 0, 0, {'id': 'logistik'}),
        ('lkw_sattelzug_it', -30, -45, 0, {'id': 'lkw1'}),
        ('lkw_sattelzug_be', 10, -45, 0, {'id': 'lkw2'}),
    ],
}

# Gestaltete Flächen je Bezirk: (x0, y0, x1, y1, Stoff) relativ zur Bezirksmitte; Stoff: pflaster, beton, asphalt, rasen
FLAECHEN = {
    'stadt': [
        (-125, -8, 125, 6, 'pflaster'),            # Promenade
        (-6, -88, 8, 88, 'pflaster'),              # Querweg
        (-30, -40, 36, 2, 'pflaster'),             # Platz
        (-98, -8, -26, 13, 'asphalt'),             # Vorfahrt Klinik / Notaufnahme
        (24, 6, 62, 24, 'pflaster'), (76, 6, 108, 31, 'pflaster'),
        (38, -62, 88, -46, 'pflaster'), (-88, -80, -28, -64, 'pflaster'),
        (92, -88, 126, -60, 'asphalt'),            # Parkplatz
    ],
}

# ---------- 3. Wohngebiete ----------
WOHNGEBIETE = [
    (-1330, -330, -960, 20),
    (930, -260, 1180, 160),
    (-300, 640, -60, 900),
    (1060, 380, 1400, 660),
    (-20, -230, 200, -70),
    (-260, 30, 160, 140),
    (-1150, 380, -820, 620),
]

# Innenstadt und Gewerbe: (Sammlung, x, y, Drehung°) in Weltkoordinaten
STADTBILD = [
    # Innenstadt östlich der Klinik
    ('buero_2', 770, -10, 0), ('buero_3', 780, -95, 90), ('buero_1', 845, -20, 0), ('buero_2', 850, -105, 180),
    ('buero_3', 760, -190, 0), ('schule', 860, -200, 0), ('buero_2', 915, -60, 90), ('wohnhaus_3', 905, 35, 0),
    ('wohnhaus_3', 935, 0, 90), ('buero_3', 700, 80, 0),
    # Gewerbegebiet West (an der Autobahnauffahrt)
    ('fabrik', -540, -320, 0), ('fabrik', -540, -375, 180), ('buero_3', -470, -335, 90), ('logistik', -700, -340, 0),
    # Gewerbegebiet Ost
    ('fabrik', 120, -320, 0), ('fabrik', 120, -372, 180), ('buero_2', 40, -330, 0),
    # Höfe und Weiler am Hang
    ('wohnhaus_1', -1420, 260, 20), ('wohnhaus_2', -1385, 300, 10), ('wohnhaus_4', 1500, 60, -15), ('wohnhaus_1', 1540, 100, 5),
]
MENSCHEN = 70   # Menschen auf Plätzen und an Eingängen der Bezirke (zufällig, fester Seed)

# ---------- 4. Ansichten ----------
ANSICHTEN = {
    'uebersicht':    {'ziel': (40, 190, 0), 'azimut': 6, 'neigung': 23, 'entfernung': 2600, 'brennweite': 40},
    'werk':          {'ziel': (-775, -122, 4), 'azimut': 14, 'neigung': 47, 'entfernung': 265, 'brennweite': 40},
    'betrieb':       {'ziel': (-128, -168, 2), 'azimut': 14, 'neigung': 50, 'entfernung': 112, 'brennweite': 40},
    'rechenzentrum': {'ziel': (64, 518, 1), 'azimut': 12, 'neigung': 54, 'entfernung': 108, 'brennweite': 40},
    'brauerei':      {'ziel': (-568, 602, 4), 'azimut': 14, 'neigung': 50, 'entfernung': 140, 'brennweite': 40},
    'chemie':        {'ziel': (900, 586, 6), 'azimut': 8, 'neigung': 47, 'entfernung': 140, 'brennweite': 40},
    'stadt':         {'ziel': (560, -62, 8), 'azimut': 14, 'neigung': 45, 'entfernung': 285, 'brennweite': 40},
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
        ('logistik', {'objekte': 'i_logistik', 'dz': 4}), ('windpark', {'objekte': 'wind1__*', 'dz': -40}),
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
        ('buero', {'objekte': 'stadt_buero1__buero_1_tisch*'}),
        ('serverraum', {'objekte': 'stadt_buero1__buero_rack*'}),
        ('shop', {'objekte': 'stadt_buero2', 'dz': 2}),
    ],
}
