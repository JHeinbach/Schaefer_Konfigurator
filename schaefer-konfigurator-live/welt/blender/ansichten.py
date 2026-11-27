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
        ('werk_halle', -60, 35, 0, {'echt': True, 'id': 'halle'}),
        ('stahl_service', 85, 45, 0, {'echt': True, 'id': 'stahl'}),
        ('verwaltung_lochblech', -55, -62, 0, {'id': 'verwaltung'}),
        ('werk_aussen', -128, -88, 0),
        ('lkw_sattelzug_it', -5, 18, 90, {'id': 'lkw1'}),
        ('lkw_sattelzug_be', -5, 32, 90, {'id': 'lkw2'}),
        ('lkw_sattelzug_werke', 132, 45, 0, {'id': 'lkw3'}),
    ] + [('keg_palette', 22 + (i % 6) * 1.6, -70 - (i // 6) * 1.2, 0, {'id': f'kegp{i}'}) for i in range(24)]
      + [('ibc_stapel', 70 + (i % 5) * 1.6, -72 - (i // 5) * 1.4, 0, {'id': f'ibc{i}'}) for i in range(15)]
      + [('coil', 128 + (i % 3) * 2.2, -5 - (i // 3) * 2.4, 90, {'id': f'coil{i}'}) for i in range(9)],
    'betrieb': [
        ('fabrik', 0, 12, 0, {'echt': True, 'id': 'fabrik'}),
        ('micro_dc', 44, 18, 90, {'echt': True, 'id': 'microdc'}),
        ('lkw_sattelzug_be', -52, 10, 0, {'id': 'lkw1'}),
        ('transporter', 20, -38, 0, {'id': 'van'}),
    ] + [(f'pkw_{1 + i % 4}', -40 + i * 3.0, -46, 0, {'id': f'pkw{i}'}) for i in range(14)],
    'rechenzentrum': [
        ('rz_gebaeude', 0, 12, 0, {'echt': True, 'id': 'rz'}),
        ('container_rz', 52, -36, 0, {'id': 'cont1'}),
        ('micro_dc', 30, -40, 0, {'id': 'microdc'}),
        ('transporter', -30, -40, 90, {'id': 'van'}),
    ] + [(f'pkw_{1 + i % 4}', -58 + i * 3.0, -48, 0, {'id': f'pkw{i}'}) for i in range(10)],
    'brauerei': [
        ('brauerei', 0, 12, 0, {'echt': True, 'id': 'brauerei'}),
        ('biergarten', -40, -48, 0, {'id': 'biergarten'}),
        ('lkw_keg', 50, -44, 90, {'id': 'lkw1'}),
    ],
    'chemie': [
        ('chemiepark', 0, 12, 0, {'echt': True, 'id': 'chemie'}),
        ('lkw_sattelzug_it', -62, -58, 90, {'id': 'lkw1'}),
    ],
    'stadt': [
        ('klinik', -90, 40, 0, {'echt': True, 'id': 'klinik'}),
        ('buero_1', 40, 48, 0, {'echt': True, 'id': 'buero1'}),
        ('buero_2', 100, 55, 0, {'id': 'buero2'}),
        ('buero_3', 70, -45, 0, {'id': 'buero3'}),
        ('schule', -85, -62, 0, {'id': 'schule'}),
    ],
    'logistik': [
        ('logistik', 0, 0, 0, {'id': 'logistik'}),
        ('lkw_sattelzug_it', -30, -45, 0, {'id': 'lkw1'}),
        ('lkw_sattelzug_be', 10, -45, 0, {'id': 'lkw2'}),
    ],
}

# ---------- 3. Wohngebiete ----------
WOHNGEBIETE = [
    (-1330, -330, -960, 20),
    (760, -260, 1150, 150),
    (-300, 640, -60, 900),
    (1060, 380, 1400, 660),
    (-20, -390, 200, -60),
    (-260, 30, 160, 140),
]

# ---------- 4. Ansichten ----------
ANSICHTEN = {
    'uebersicht':    {'ziel': (40, 190, 0), 'azimut': 6, 'neigung': 23, 'entfernung': 2600, 'brennweite': 40},
    'werk':          {'ziel': (-760, -110, 4), 'azimut': 18, 'neigung': 44, 'entfernung': 330, 'brennweite': 40},
    'betrieb':       {'ziel': (-120, -163, 2), 'azimut': 12, 'neigung': 52, 'entfernung': 150, 'brennweite': 40},
    'rechenzentrum': {'ziel': (60, 533, 2), 'azimut': 10, 'neigung': 52, 'entfernung': 150, 'brennweite': 40},
    'brauerei':      {'ziel': (-570, 615, 4), 'azimut': 16, 'neigung': 46, 'entfernung': 190, 'brennweite': 40},
    'chemie':        {'ziel': (900, 580, 4), 'azimut': 4, 'neigung': 46, 'entfernung': 220, 'brennweite': 40},
    'stadt':         {'ziel': (560, -50, 6), 'azimut': 14, 'neigung': 42, 'entfernung': 330, 'brennweite': 40},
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
        ('logistik', {'bezirk': 'logistik', 'dz': 48}), ('windpark', {'objekte': 'wind1__*', 'dz': -40}),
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
        ('colocation', {'objekte': 'rechenzentrum_rz__*colo*'}),
        ('kaltgang', {'objekte': 'rechenzentrum_rz__*kaltgang*'}),
        ('dlc', {'objekte': 'rechenzentrum_rz__*dlc*'}),
        ('leitwarte', {'objekte': 'rechenzentrum_rz__*leitwarte*'}),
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
        ('gefahrstoff', {'objekte': 'chemie_chemie__*umweltschrank*'}),
        ('ip54', {'objekte': 'chemie_chemie__*rack_ip54*'}),
    ],
    'stadt': [
        ('klinik', {'objekte': 'stadt_klinik__*umkleide*'}),
        ('buero', {'objekte': 'stadt_buero1__*schreibtisch*'}),
        ('serverraum', {'objekte': 'stadt_buero1__buero_rack*'}),
        ('shop', {'objekte': 'stadt_buero2', 'dz': 2}),
    ],
}
