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
FLUSS = [(-2900, 120), (-1800, 160), (-1150, 330), (-700, 300), (-350, 170), (0, 200), (300, 330), (560, 352),
         (900, 352), (1250, 300), (1600, 200), (2200, 300), (2900, 260)]
FLUSS_BREITE = 34.0
# Hafenbecken: Rechteck (x0, y0, x1, y1) am Nordufer, Wasser bis zur Kaikante y1
BECKEN = [(555, 340, 905, 400)]

# Straßen: Name → (Punkte, Breite, Fahrspuren [(Versatz quer, Richtung +1/-1, Tempo m/s)])
STRASSEN = {
    'autobahn': ([(-3400, -660), (-2000, -530), (-900, -425), (0, -445), (900, -405), (2000, -470), (3400, -610)], 26.0,
                 [(-8.6, 1, 27.0), (-4.6, 1, 31.0), (4.6, -1, 31.0), (8.6, -1, 27.0)]),
    'hauptstrasse': ([(-3100, -200), (-1800, -120), (-1100, 40), (-700, 40), (-350, -30), (0, -10), (350, 90), (700, 130),
                      (1100, 60), (1700, -20), (3100, 40)], 10.0,
                     [(-2.3, 1, 15.0), (2.3, -1, 15.0)]),
    'nordstrasse': ([(-3100, 520), (-1700, 560), (-1000, 690), (-560, 480), (-200, 420), (150, 425), (420, 540), (760, 560),
                     (950, 515), (1250, 480), (1700, 520), (3100, 600)], 9.0,
                    [(-2.2, 1, 14.0), (2.2, -1, 14.0)]),
    'west': ([(-420, -1500), (-400, -560), (-380, -200), (-430, 40), (-460, 300), (-420, 470), (-480, 800), (-1050, 900),
              (-1500, 1400), (-1900, 2600)], 9.0,
             [(-2.2, 1, 13.0), (2.2, -1, 13.0)]),
    'ost': ([(260, -1500), (250, -560), (230, -200), (290, 90), (330, 300), (300, 440), (400, 820), (620, 900), (820, 1300),
             (950, 2600)], 9.0,
            [(-2.2, 1, 13.0), (2.2, -1, 13.0)]),
    'flughafenstrasse': ([(-560, 812), (-430, 880), (-300, 905)], 8.0, []),
}
STRASSE_KREUZUNGEN = []  # Kreuzungsflächen ergeben sich durch überlappende Bänder

# Bezirke: Kennung → Mitte, Grundstück (halbe Breite x, halbe Tiefe y), Belag, optional Plateauhöhe
BEZIRKE = {
    'werk':          {'mitte': (-760, -120), 'halb': (125, 82), 'dreh': 0, 'belag': 'beton'},
    'betrieb':       {'mitte': (-120, -175), 'halb': (72, 62), 'dreh': 0, 'belag': None},
    'rechenzentrum': {'mitte': (60, 525), 'halb': (56, 44), 'dreh': 0, 'belag': 'beton'},
    'brauerei':      {'mitte': (-570, 610), 'halb': (82, 70), 'dreh': 0, 'belag': None},
    'chemie':        {'mitte': (1100, 600), 'halb': (95, 80), 'dreh': 0, 'belag': None},
    'hafen':         {'mitte': (730, 445), 'halb': (175, 55), 'dreh': 0, 'belag': 'beton'},
    'stadt':         {'mitte': (600, -80), 'halb': (230, 140), 'dreh': 0, 'belag': None},
    'stadion':       {'mitte': (1080, -130), 'halb': (210, 110), 'dreh': 0, 'belag': None},
    'logistik':      {'mitte': (1120, -340), 'halb': (90, 55), 'dreh': 0, 'belag': 'beton'},
    'flughafen':     {'mitte': (-250, 1060), 'halb': (720, 140), 'dreh': 0, 'belag': None, 'hoehe': 92.0},
}
WINDPARK = [(-380, 1400), (-60, 1470), (260, 1420), (580, 1500), (900, 1380), (-700, 1450)]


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
    dx, dy = x / 1300.0, (y - 140) / (840.0 if y < 140 else 820.0)
    d = math.sqrt(dx * dx + dy * dy)
    return _smooth(0.86, 1.32, d)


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
    fd = fluss_abstand(x, y) if 0 < y < 500 else 999.0
    if fd < 70:
        bett = -4.2 + 3.5 * _smooth(FLUSS_BREITE / 2 - 4, FLUSS_BREITE / 2 + 26, fd)
        k = _smooth(FLUSS_BREITE / 2, 70, fd)
        h = min(h, bett * (1 - k) + h * k)
    # Hafenbecken
    for (x0, y0, x1, y1) in BECKEN:
        ex = max(0.0, x0 - x, x - x1)
        ey = max(0.0, y0 - y, y - y1)
        e = math.hypot(ex, ey)
        if e < 6:
            h = min(h, -4.2 + 4.45 * _smooth(0, 6, e))
    return h


def im_becken(x, y, rand=0.0):
    return any(x0 - rand < x < x1 + rand and y0 - rand < y < y1 + rand for (x0, y0, x1, y1) in BECKEN)


WASSER_Z = -1.4


# ---------- 5. Verkehr ----------
# Muster je Fahrspur: (Fahrzeugsammlung, Abstand ab Musteranfang in m). Musterlänge = Tempo × SCHLEIFE_S,
# dadurch steht nach genau einer Schleife jedes Fahrzeug dort, wo das gleiche Fahrzeug im nächsten Muster stand.
VERKEHR_MUSTER = {
    ('autobahn', 0): [('lkw_sattelzug_it', 0), ('pkw_2', 70), ('pkw_4', 150), ('pkw_1', 240)],
    ('autobahn', 1): [('pkw_3', 30), ('pkw_1', 120), ('transporter', 210), ('pkw_2', 300)],
    ('autobahn', 2): [('pkw_4', 20), ('pkw_2', 110), ('pkw_1', 200), ('pkw_3', 290)],
    ('autobahn', 3): [('lkw_sattelzug_be', 0), ('pkw_1', 80), ('lkw_sattelzug_werke', 170), ('pkw_3', 260)],
    ('hauptstrasse', 0): [('transporter', 0), ('pkw_3', 60), ('pkw_1', 115)],
    ('hauptstrasse', 1): [('pkw_2', 10), ('lkw_keg', 80), ('pkw_4', 140)],
    ('nordstrasse', 0): [('pkw_1', 0), ('lkw_sattelzug_it', 70)],
    ('nordstrasse', 1): [('pkw_4', 30), ('pkw_2', 110)],
    ('west', 0): [('lkw_sattelzug_werke', 0), ('pkw_3', 90)],
    ('west', 1): [('pkw_1', 40), ('transporter', 120)],
    ('ost', 0): [('pkw_2', 10), ('lkw_keg', 100)],
    ('ost', 1): [('lkw_sattelzug_be', 20), ('pkw_4', 110)],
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


def fahrzeug_lage(fz, linie, zeit):
    """Lage (x, y, Winkel, sichtbar) eines Fahrzeugs zur Zeit in Sekunden."""
    s = (fz['s0'] + fz['tempo'] * zeit) % fz['kreis']
    sichtbar = s <= fz['L']
    if fz['richtung'] < 0:
        s = fz['L'] - s
    (x, y), w = linie.quer(min(s, fz['L']), fz['versatz'])
    if fz['richtung'] < 0:
        w += math.pi
    return x, y, w, sichtbar
