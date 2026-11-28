# =====================================================================
# SCHÄFER Produktwelt – Landkarte (reine Daten und Mathematik, ohne bpy)
# ---------------------------------------------------------------------
# Inhalt
#   1. Grundwerte (Bildrate, Schleifenlänge, Achsen)
#   2. Gelände: Höhe an jeder Stelle (Tal, Siegerländer Hügel, Flussbett)
#   3. Fluss, Straßen, Bezirke (Grundstücke) als Linien und Rechtecke
#   4. Linien-Hilfen: Länge, Punkt und Richtung an Stelle s, Abstand
#   5. Verkehr: Fahrzeuge je Fahrspur, nahtlos periodisch in SCHLEIFE_S
#
# Achsen: X Osten, Y Norden, Z oben, Meter. Die Übersicht blickt von Süden nach Norden.
# Wird von welt.py (Szene bauen) und rendern.py (Bilder/Fahrten) gemeinsam benutzt,
# damit Verkehr und Gelände in jeder Ansicht exakt gleich sind.
# =====================================================================
import math

# ---------- 1. Grundwerte ----------
FPS = 24
SCHLEIFE_S = 12.0                      # alles Bewegte wiederholt sich exakt nach dieser Zeit
SCHLEIFE_BILDER = int(FPS * SCHLEIFE_S)


def _smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ---------- 3. Fluss, Straßen, Bezirke ----------
FLUSS = [(-2500, 120), (-1400, 170), (-900, 230), (-600, 215), (-300, 195), (0, 212), (300, 215), (600, 195),
         (900, 220), (1400, 170), (2500, 240)]
FLUSS_BREITE = 34.0
# Hafenbecken: Rechteck (x0, y0, x1, y1) am Nordufer, Wasser bis zur Kaikante y1
BECKEN = [(-120, 222, 240, 295)]

# Straßen: Name → (Punkte, Breite, Fahrspuren [(Versatz quer, Richtung +1/-1, Tempo m/s)])
STRASSEN = {
    'autobahn': ([(-2600, -470), (-1500, -390), (-700, -335), (0, -350), (700, -335), (1500, -385), (2600, -465)], 26.0,
                 [(-8.6, 1, 27.0), (-4.6, 1, 31.0), (4.6, -1, 31.0), (8.6, -1, 27.0)]),
    'hauptstrasse': ([(-2600, 40), (-1400, 70), (-800, 100), (-400, 110), (0, 114), (400, 110), (800, 100), (1400, 60),
                      (2600, 90)], 10.0,
                     [(-2.3, 1, 15.0), (2.3, -1, 15.0)]),
    'nordstrasse': ([(-2600, 560), (-1300, 525), (-700, 505), (-300, 500), (100, 505), (500, 500), (900, 520), (1400, 560),
                     (2600, 620)], 9.0,
                    [(-2.2, 1, 14.0), (2.2, -1, 14.0)]),
    'west': ([(-440, -1200), (-440, -335), (-445, -60), (-440, 110), (-440, 212), (-440, 330), (-440, 500), (-480, 600),
              (-950, 640), (-1300, 1200), (-1600, 2200)], 9.0,
             [(-2.2, 1, 13.0), (2.2, -1, 13.0)]),
    'ost': ([(288, -1200), (288, -335), (288, -60), (288, 110), (270, 212), (265, 330), (265, 500), (300, 600), (700, 662),
             (1150, 615), (1700, 568), (2600, 610)], 9.0,
            [(-2.2, 1, 13.0), (2.2, -1, 13.0)]),
    'flughafenstrasse': ([(-470, 600), (-300, 628), (-150, 640)], 8.0, []),
    'villenstrasse': ([(-340, -245), (-240, -245), (-145, -245), (-145, -190)], 6.5,
                      [(-1.8, 1, 8.0), (1.8, -1, 8.0)]),
}
# Bahnstrecke durchs Tal (zweigleisig) zwischen Hauptstraße und Fluss, Bahnhof bei x ≈ 0
BAHN = [(-2600, 40), (-1400, 95), (-800, 145), (-400, 152), (0, 152), (400, 152), (800, 145), (1400, 110), (2600, 150)]
STRASSE_KREUZUNGEN = []  # Kreuzungsflächen ergeben sich durch überlappende Bänder
KREUZUNGEN = [(-440.0, 110.0), (288.0, 110.0), (-440.0, 500.0), (265.0, 500.0)]

# Bezirke: Kennung → Mitte, Grundstück (halbe Breite x, halbe Tiefe y), Belag, optional Plateauhöhe – dicht an dicht
BEZIRKE = {
    'werk':          {'mitte': (-620, -60), 'halb': (125, 82), 'dreh': 0, 'belag': 'beton'},
    'betrieb':       {'mitte': (-330, -80), 'halb': (72, 62), 'dreh': 0, 'belag': None},
    'villen':        {'mitte': (-240, -245), 'halb': (78, 52), 'dreh': 0, 'belag': None},
    'stadt':         {'mitte': (40, -60), 'halb': (220, 125), 'dreh': 0, 'belag': None},
    'stadion':       {'mitte': (520, -80), 'halb': (210, 110), 'dreh': 0, 'belag': None},
    'logistik':      {'mitte': (790, -250), 'halb': (90, 55), 'dreh': 0, 'belag': 'beton'},
    'brauerei':      {'mitte': (-560, 400), 'halb': (82, 70), 'dreh': 0, 'belag': None},
    'rechenzentrum': {'mitte': (-280, 390), 'halb': (56, 44), 'dreh': 0, 'belag': None},
    'hafen':         {'mitte': (60, 340), 'halb': (175, 45), 'dreh': 0, 'belag': 'beton'},
    'chemie':        {'mitte': (390, 380), 'halb': (95, 80), 'dreh': 0, 'belag': None},
    'flughafen':     {'mitte': (-100, 790), 'halb': (720, 140), 'dreh': 0, 'belag': None, 'hoehe': 80.0},
}
WINDPARK = [(-560, 1080), (-260, 1120), (-860, 1060), (-1120, 960), (-420, 1340),
            (-240, 1560), (-1250, 1240), (-780, 1320), (-100, 1460)]
# See im Nordosten (Ellipse: Mitte, Halbachsen) – offener Horizont mit Wasser wie an der Küste
SEE = ((1700.0, 1500.0), 1400.0, 850.0)
KUESTE_Y = 1900.0   # Nordküste: dahinter offenes Wasser bis zum Horizont


# ---------- 4. Linien-Hilfen ----------
def laenge(pkte):
    return sum(math.dist(pkte[i], pkte[i + 1]) for i in range(len(pkte) - 1))


def glatt(pkte, schritt=8.0):
    """Catmull-Rom-Glättung → dichte Punktliste (für weiche Kurven)."""
    p = [pkte[0]] + list(pkte) + [pkte[-1]]
    out = []
    for i in range(1, len(p) - 2):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        n = max(2, int(math.dist(p1, p2) / schritt))
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in range(2)))
    out.append(tuple(pkte[-1]))
    return out


class Linie:
    """Dichte Polylinie mit Bogenlänge – Punkt/Richtung an Stelle s."""

    def __init__(self, pkte, schritt=6.0):
        self.p = glatt(pkte, schritt)
        self.s = [0.0]
        for i in range(1, len(self.p)):
            self.s.append(self.s[-1] + math.dist(self.p[i - 1], self.p[i]))
        self.L = self.s[-1]

    def an(self, s):
        s = min(max(s, 0.0), self.L)
        lo, hi = 0, len(self.s) - 1
        while hi - lo > 1:
            m = (lo + hi) // 2
            if self.s[m] <= s:
                lo = m
            else:
                hi = m
        a, b = self.p[lo], self.p[hi]
        d = (self.s[hi] - self.s[lo]) or 1e-9
        t = (s - self.s[lo]) / d
        x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        return (x, y), math.atan2(b[1] - a[1], b[0] - a[0])

    def quer(self, s, versatz):
        (x, y), w = self.an(s)
        return (x - math.sin(w) * versatz, y + math.cos(w) * versatz), w


def abstand_linie(x, y, pkte):
    best = 1e18
    for i in range(len(pkte) - 1):
        ax, ay = pkte[i]
        bx, by = pkte[i + 1]
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy or 1e-9
        t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / L2))
        px, py = ax + dx * t, ay + dy * t
        d = (x - px) ** 2 + (y - py) ** 2
        if d < best:
            best = d
    return math.sqrt(best)


_FLUSS_DICHT = glatt(FLUSS, 20.0)
_STRASSEN_DICHT = {k: glatt(v[0], 20.0) for k, v in STRASSEN.items()}


def bezirk_hoehe(kenn):
    return BEZIRKE[kenn].get('hoehe', 0.0) + 0.30


def im_bezirk(x, y, rand=0.0):
    for b in BEZIRKE.values():
        (mx, my), (hx, hy) = b['mitte'], b['halb']
        if abs(x - mx) < hx + rand and abs(y - my) < hy + rand:
            return True
    return False


def strassen_abstand(x, y):
    return min(abstand_linie(x, y, p) - STRASSEN[k][1] / 2 for k, p in _STRASSEN_DICHT.items())


def fluss_abstand(x, y):
    return abstand_linie(x, y, _FLUSS_DICHT)


# ---------- 2. Gelände ----------
def huegel_maske(x, y):
    """0 im flachen Tal, 1 an den Hängen. Tal elliptisch, nach Norden weiter offen (Windpark-Hügel)."""
    dx, dy = x / 1150.0, (y - 150) / (600.0 if y < 150 else 560.0)
    d = math.sqrt(dx * dx + dy * dy)
    (sx, sy), srx, sry = SEE
    sd = math.hypot((x - sx) / srx, (y - sy) / sry)
    return _smooth(0.86, 1.32, d) * _smooth(1.08, 1.75, sd) * (1 - _smooth(KUESTE_Y - 700, KUESTE_Y - 100, y))   # flach zu See und Küste


def hoehe(x, y, rauschen=None):
    """Geländehöhe. rauschen(x, y) → −1…1 (mathutils.noise in Blender); ohne: glatte Ersatzfunktion."""
    if rauschen is None:
        def rauschen(a, b):
            return math.sin(a * 1.7 + math.cos(b * 1.3)) * 0.5 + math.sin(b * 2.3 - a * 0.7) * 0.5
    m = huegel_maske(x, y)
    welle = rauschen(x / 260.0, y / 260.0) * 1.6 + rauschen(x / 520.0 + 11, y / 520.0 - 4) * 7.0
    berg = (rauschen(x / 900.0 + 3.1, y / 900.0 - 1.7) * 0.5 + 0.65) * 210 + rauschen(x / 260.0 + 9, y / 260.0) * 26
    h = welle * (1 - m) + berg * m
    # Bezirke eben (Grundstück plus Böschung)
    for b in BEZIRKE.values():
        (mx, my), (hx, hy) = b['mitte'], b['halb']
        ex = max(0.0, abs(x - mx) - hx)
        ey = max(0.0, abs(y - my) - hy)
        e = math.hypot(ex, ey)
        rand = 140.0 if b.get('hoehe') else 80.0
        if e < rand:
            k = _smooth(0, rand, e)
            h = (b.get('hoehe', 0.0) + 0.25) * (1 - k) + h * k
    # Straßen leicht eingeebnet
    sd = strassen_abstand(x, y)
    if sd < 30:
        k = _smooth(0, 30, max(0.0, sd))
        h = h * k + min(h, 0.3 + h * 0.25) * (1 - k) if m < 0.3 else h * (0.6 + 0.4 * k)
    # Flussbett
    fd = fluss_abstand(x, y) if 40 < y < 380 else 999.0
    if fd < 70:
        bett = -4.2 + 3.5 * _smooth(FLUSS_BREITE / 2 - 4, FLUSS_BREITE / 2 + 26, fd)
        k = _smooth(FLUSS_BREITE / 2, 70, fd)
        h = min(h, bett * (1 - k) + h * k)
    # See: Seegrund unter Wasser, flacher Strand am Ufer (ohne scharfe Kanten)
    (sx, sy), srx, sry = SEE
    sd = math.hypot((x - sx) / srx, (y - sy) / sry)
    if sd < 1.18:
        k = _smooth(0.96, 1.18, sd)
        tief = -7.0 * (1.0 - _smooth(0.88, 1.0, sd)) + (-0.8) * _smooth(0.88, 1.0, sd)
        h_see = tief if sd < 1.0 else min(h, 0.7 + (sd - 1.0) * 26.0)
        h = h_see * (1.0 - k) + h * k
    # Offenes Meer im Norden: sanfter, stetiger Übergang ohne Kante bis zum Horizont
    kueste = KUESTE_Y + rauschen(x / 600.0 - 5, 3.3) * 140
    if y > kueste - 340:
        k_drop = _smooth(kueste - 340, kueste + 120, y)
        ziel_h = 0.6 - 7.6 * _smooth(kueste - 60, kueste + 90, y)
        h = h * (1.0 - k_drop) + min(h, ziel_h) * k_drop
    # Hafenbecken
    for (x0, y0, x1, y1) in BECKEN:
        ex = max(0.0, x0 - x, x - x1)
        ey = max(0.0, y0 - y, y - y1)
        e = math.hypot(ex, ey)
        if e < 6:
            h = min(h, -4.2 + 4.45 * _smooth(0, 6, e))
    return h


def im_see(x, y, rand=0.0):
    (sx, sy), srx, sry = SEE
    return math.hypot((x - sx) / (srx + rand), (y - sy) / (sry + rand)) < 1.0


def im_becken(x, y, rand=0.0):
    return any(x0 - rand < x < x1 + rand and y0 - rand < y < y1 + rand for (x0, y0, x1, y1) in BECKEN)


WASSER_Z = -1.4


# ---------- 5. Verkehr ----------
# Muster je Fahrspur: (Fahrzeugsammlung, Abstand ab Musteranfang in m). Musterlänge = Tempo × SCHLEIFE_S,
# dadurch steht nach genau einer Schleife jedes Fahrzeug dort, wo das gleiche Fahrzeug im nächsten Muster stand.
def ampel_zustand(zeit, phase_offset=0.0):
    """Deutscher Ampelphasen-Zyklus (12 s periodisch): gruen, gelb, rot, rotgelb."""
    t = (zeit + phase_offset) % SCHLEIFE_S
    if t < 4.5:
        return 'gruen'
    if t < 5.5:
        return 'gelb'
    if t < 11.2:
        return 'rot'
    return 'rotgelb'


VERKEHR_MUSTER = {
    ('autobahn', 0): [('lkw_sattelzug_it', 0), ('pkw_2', 70), ('pkw_4', 150), ('pkw_1', 240)],
    ('autobahn', 1): [('auto_coupe', 20), ('pkw_3', 90), ('transporter', 180), ('pkw_1', 260), ('pkw_2', 320)],
    ('autobahn', 2): [('pkw_4', 20), ('auto_coupe', 95), ('pkw_2', 175), ('pkw_1', 250), ('pkw_3', 315)],
    ('autobahn', 3): [('lkw_sattelzug_be', 0), ('pkw_1', 80), ('lkw_sattelzug_werke', 170), ('pkw_3', 260)],
    ('hauptstrasse', 0): [('transporter', 0), ('pkw_3', 48), ('bus', 88), ('pkw_1', 130)],
    ('hauptstrasse', 1): [('pkw_2', 10), ('bus', 42), ('lkw_keg', 82), ('pkw_4', 136)],
    ('nordstrasse', 0): [('pkw_1', 0), ('lkw_sattelzug_it', 70), ('pkw_3', 125)],
    ('nordstrasse', 1): [('pkw_4', 25), ('bus', 70), ('pkw_2', 115)],
    ('west', 0): [('lkw_sattelzug_werke', 0), ('pkw_3', 65), ('pkw_2', 120)],
    ('west', 1): [('pkw_1', 35), ('transporter', 95)],
    ('ost', 0): [('pkw_2', 10), ('lkw_keg', 75), ('pkw_4', 125)],
    ('ost', 1): [('lkw_sattelzug_be', 20), ('pkw_4', 95)],
    ('villenstrasse', 0): [('auto_coupe', 15), ('pkw_2', 65)],
    ('villenstrasse', 1): [('pkw_3', 35), ('pkw_1', 78)],
}


def fahrzeuge():
    """Liste aller Fahrzeuge: dict(name, sammlung, strasse, spur, s0, tempo, versatz, richtung, kreis)."""
    out = []
    for (strasse, spur), muster in VERKEHR_MUSTER.items():
        pkte, breite, spuren = STRASSEN[strasse]
        versatz, richtung, tempo = spuren[spur]
        linie = Linie(pkte)
        P = tempo * SCHLEIFE_S
        n = int(math.ceil(linie.L / P))
        kreis = n * P                       # Umlauf ≥ Straßenlänge, Vielfaches der Musterlänge
        for k in range(n):
            for sammlung, ab in muster:
                if ab >= P:
                    continue
                out.append({'name': f'fz_{strasse}_{spur}_{k:02d}_{sammlung}', 'sammlung': sammlung, 'strasse': strasse,
                            'spur': spur, 's0': k * P + ab, 'tempo': tempo, 'versatz': versatz,
                            'richtung': richtung, 'kreis': kreis, 'L': linie.L})
    return out


# Züge auf der Bahnstrecke: je Gleis ein Zug pro Musterlänge (tempo × Schleife), Wagen einzeln am Gleis geführt
ZUEGE = [
    {'versatz': -2.25, 'richtung': 1, 'tempo': 42.0, 'ab': 0.0,
     'wagen': [('zw_kopf', 25.0)] + [('zw_personen', 25.0)] * 5},
    {'versatz': 2.25, 'richtung': -1, 'tempo': 30.0, 'ab': 185.0,
     'wagen': [('zw_lok', 19.0)] + [('zw_container', 18.0), ('zw_container', 18.0), ('zw_coils', 18.0)] * 4},
]


def zuege():
    """Alle Zugwagen als Fahrzeuge (strasse = 'bahn'); Ursprung je Wagen am hinteren Ende, Wagen zeigt nach vorn."""
    out = []
    L = Linie(BAHN).L
    for g, z in enumerate(ZUEGE):
        P = z['tempo'] * SCHLEIFE_S
        n = int(math.ceil(L / P))
        for k in range(n):
            vorne = k * P + z['ab']
            lauf = 0.0
            for j, (sammlung, laenge) in enumerate(z['wagen']):
                lauf += laenge
                out.append({'name': f'zug_{g}_{k:02d}_{j:02d}', 'sammlung': sammlung, 'strasse': 'bahn', 'spur': g,
                            's0': vorne - lauf, 'tempo': z['tempo'], 'versatz': z['versatz'], 'richtung': z['richtung'],
                            'kreis': n * P, 'L': L})
                lauf += 0.8
    return out


_STADT_PHASEN = {'hauptstrasse': 0.0, 'nordstrasse': 0.0, 'west': math.pi, 'ost': math.pi}


def _effektive_zeit(strasse, zeit):
    """Nahtlos 12-s-periodische Geschwindigkeitsmodulation an Ampelachsen (monoton vorwärts)."""
    phi = _STADT_PHASEN.get(strasse)
    if phi is None:
        return zeit
    # t_eff(0) = 0, t_eff(12) = 12, d/dt = 1 + 0.84*cos >= 0.16 (Grünphase zügig, Rotphase Bremsen)
    return zeit + 1.60 * (math.sin(math.tau * zeit / SCHLEIFE_S + phi) - math.sin(phi))


def fahrzeug_lage(fz, linie, zeit):
    """Lage (x, y, Winkel, sichtbar) eines Fahrzeugs zur Zeit in Sekunden."""
    t_eff = _effektive_zeit(fz['strasse'], zeit)
    s = (fz['s0'] + fz['tempo'] * t_eff) % fz['kreis']
    sichtbar = s <= fz['L']
    if fz['richtung'] < 0:
        s = fz['L'] - s
    (x, y), w = linie.quer(min(s, fz['L']), fz['versatz'])
    if fz['richtung'] < 0:
        w += math.pi
    return x, y, w, sichtbar
