# =====================================================================
# SCHÄFER Produktwelt – Landkarte (reine Daten und Mathematik, ohne bpy)
# ---------------------------------------------------------------------
# Inhalt
#   1. Grundwerte (Bildrate, Schleifenlänge, Achsen)
#   2. Gelände: Höhe an jeder Stelle (Tal, Siegerländer Hügel, Flussbett)
#   3. Fluss, Straßen, Bezirke (Grundstücke) als Linien und Rechtecke
#   4. Linien-Hilfen: Länge, Punkt und Richtung an Stelle s, Abstand
#   3b. Ausbau 11/2026: Ufer-Allee mit Kreisverkehr, Schrägseilbrücke, Autobahnüberführungen, Kai
#   3c. Stadtmitte am Nordufer; 3d. Flussmündung: Kurve nach Süden, Südmeer mit Strand (kuesten_abstand)
#   5. Verkehr: Fahrzeuge je Fahrspur, nahtlos periodisch in SCHLEIFE_S
#
# Achsen: X Osten, Y Norden, Z oben, Meter. Die Übersicht blickt von Südosten über die Mündung nach Nordwesten.
# Wird von welt.py (Szene bauen) und rendern.py (Bilder/Fahrten) gemeinsam benutzt,
# damit Verkehr und Gelände in jeder Ansicht exakt gleich sind.
# =====================================================================
import bisect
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


# ---------- 3b. Ausbau 11/2026: Ufer-Allee, Ufer-Quartier, Flussvillen, Autobahnüberführungen ----------
# Die Allee hat zwei getrennte Richtungsfahrbahnen (je 8 m, zwei Spuren) mit 6 m Mittelstreifen. Jede Fahrbahn ist
# eine eigene Einbahnlinie, so umrunden die Autos die Mittelinsel des Kreisverkehrs richtig (gegen den Uhrzeigersinn).
# Im Süden laufen beide Linien wie West- und Oststraße aus dem Bild, im Norden münden sie in die Oststraße.
ALLEE_X = 900.0                         # Achse der Allee (Nord-Süd)
ALLEE_ACHSE = 7.0                       # Abstand Fahrbahnachse ↔ Alleeachse
ALLEE_NORD_Y = 596.0                    # bis hier Mittelstreifen, danach Einmündung in die Oststraße
KREISEL = (900.0, 380.0, 18.5)          # Kreisverkehr im Ufer-Quartier: Mitte x, y, Fahrradius (Baustein Ø 48 m)
ALLEE_BRUECKE = (900.0, 220.0, 56.0)    # Schrägseilbrücke: Mitte x, y, halbe Länge
ALLEE_BRUECKE_DREH = 0.0
BRUECKE_DECK = 1.2 + 0.2                # Fahrbahnoberkante auf Flussbrücken (strassen_hoehe + Spuraufschlag)
UEBERFUEHRUNG_H = 7.0                   # Fahrbahn über der Autobahn (lichte Höhe ≈ 5,3 m unter dem Hohlkasten)


def _y_auf(pkte, x):
    lin = Linie(pkte, 4.0)
    return min((lin.an(s)[0] for s in range(0, int(lin.L), 2)), key=lambda p: abs(p[0] - x))[1]


def _ost_spur(versatz, ab_x):
    """Punkte der Oststraße östlich von ab_x, quer versetzt (Spurmitte), in Fahrtrichtung Osten."""
    lin = Linie(STRASSEN['ost'][0], 6.0)
    s0 = next(s for s in range(0, int(lin.L), 2) if lin.an(s)[0][1] > 600 and lin.an(s)[0][0] > ab_x)
    return [lin.quer(float(s), versatz)[0] for s in list(range(s0, int(lin.L), 40)) + [lin.L]]


# Südlich der Autobahn biegt die Allee nach Südwesten ab und läuft als Küstenstraße am Strand entlang aus dem Bild
# (Achse von Süden nach Norden; ab y −347 gerade auf ALLEE_X)
ALLEE_SUED = [(400.0, -1650.0), (455.0, -1300.0), (515.0, -1050.0), (585.0, -870.0), (675.0, -735.0), (770.0, -630.0),
              (850.0, -540.0), (893.0, -460.0), (ALLEE_X, -400.0)]


def _versetzt(pkte, v):
    """Polylinie quer versetzt (v > 0: rechts der Laufrichtung)."""
    out = []
    for i, (x, y) in enumerate(pkte):
        (ax, ay), (bx, by) = pkte[max(0, i - 1)], pkte[min(len(pkte) - 1, i + 1)]
        L = math.hypot(bx - ax, by - ay) or 1e-9
        out.append((x + (by - ay) / L * v, y - (bx - ax) / L * v))
    return out


def _allee_linie(richtung):
    """Fahrbahnlinie in Fahrtrichtung. richtung +1: nordwärts (östliche Fahrbahn), −1: südwärts (westliche)."""
    x = ALLEE_X + ALLEE_ACHSE * richtung
    kx, ky, r = KREISEL
    dx = x - kx
    dy = math.sqrt(r * r - dx * dx)
    if richtung > 0:
        a0, a1 = math.atan2(-dy, dx), math.atan2(dy, dx)
    else:
        a0, a1 = math.atan2(dy, dx), math.atan2(-dy, dx) + math.tau
    bogen = [(kx + r * math.cos(a0 + (a1 - a0) * k / 14), ky + r * math.sin(a0 + (a1 - a0) * k / 14)) for k in range(15)]
    gerade = [(ALLEE_X, y) for y in (-347.0, -280.0, -100.0, 60.0, 93.0, 130.0, 220.0, 300.0, ky - dy - 24)]
    sued = _versetzt(ALLEE_SUED + gerade, ALLEE_ACHSE * richtung)
    nord = [(x, ky + dy + 24), (x, 470.0), (x, 520.0), (x, 560.0), (x, 590.0)]
    if richtung > 0:
        band = sued + bogen + nord + [(x + 6.0, 618.0)]
        return band + _ost_spur(-2.2, x + 22.0), len(band)
    zufahrt = list(reversed(_ost_spur(2.2, x + 30.0)))
    band = [(x + 8.0, 624.0)] + list(reversed(nord)) + bogen + list(reversed(sued))
    return zufahrt + band, len(zufahrt)


_an, _n_an = _allee_linie(1)
_as, _n_as = _allee_linie(-1)
STRASSEN['allee_n'] = (_an, 8.0, [(-1.9, 1, 14.0), (1.9, 1, 15.0)])
STRASSEN['allee_s'] = (_as, 8.0, [(-1.9, 1, 14.0), (1.9, 1, 15.0)])
# Quartierstraße (ohne Durchgangsverkehr, Parkstreifen): West-Arm, Ost-Arm weiter als Anliegerstraße der Flussvillen
STRASSEN['quartier_west'] = ([(690.0, 381.0), (780.0, 380.5), (877.0, 380.0)], 9.0, [])
STRASSEN['quartier_ost'] = ([(923.0, 380.0), (1000.0, 380.0), (1090.0, 379.0), (1118.0, 360.0), (1132.0, 326.0),
                             (1160.0, 312.0), (1300.0, 312.0), (1440.0, 314.0)], 8.0, [])
# Nur diese Punkte bekommen ein Fahrbahnband (der Rest liegt auf der Oststraße)
BAND_PKTE = {'allee_n': _an[:_n_an], 'allee_s': _as[_n_as:]}
ALLEE_KREUZUNGEN_Y = [_y_auf(STRASSEN['hauptstrasse'][0], ALLEE_X), _y_auf(STRASSEN['nordstrasse'][0], ALLEE_X)]


def _kreuzung_mit_autobahn(name):
    lin = Linie(STRASSEN[name][0], 4.0)
    ab = glatt(STRASSEN['autobahn'][0], 10.0)
    s = min(range(0, int(min(lin.L, 2400)), 2), key=lambda q: abstand_linie(*lin.an(q)[0], ab))
    return lin.an(s)[0]


# Überführungen: Straße → Kreuzungspunkte mit der Autobahn (dort liegt die Fahrbahn UEBERFUEHRUNG_H höher)
UEBERFUEHRUNGEN = {'west': [_kreuzung_mit_autobahn('west')], 'ost': [_kreuzung_mit_autobahn('ost')],
                   'allee': [(ALLEE_X, _kreuzung_mit_autobahn('allee_n')[1])]}


def strassen_hoehe_extra(basis, x, y, strasse):
    """Höhe einer bestimmten Straße: Rampen der Flussbrücke (Allee) und der Autobahnüberführungen."""
    allee = strasse.startswith('allee')
    if allee:
        bx, by, bl = ALLEE_BRUECKE
        d = abs(y - by)
        if abs(x - bx) < 16 and d < bl + 24:
            k = _smooth(bl, bl + 24, d)
            basis = 1.2 * (1 - k) + basis * k
    for (xc, yc) in UEBERFUEHRUNGEN.get('allee' if allee else strasse, ()):
        d = math.hypot(x - xc, y - yc)
        if d < 150:
            basis += UEBERFUEHRUNG_H * (1 - _smooth(30, 150, d))
    return basis


# Flussufer mit senkrechter Kaimauer (x-Bereiche am Nordufer, Gelände: hoehe()) und Fußgängerbrücke (x, y, Drehung°)
KAI_NORD = [(440.0, 1430.0)]          # von der Bogenbrücke (x 420) bis hinter die Flussvillen
KAI_ABSTAND = FLUSS_BREITE / 2 + 1.5     # Kaikante ab Flussachse (Wasserband reicht darunter)
FUSSGAENGERBRUECKE = (1060.0, 204.0, -5.7)
# Parkstreifen: (Straße, ab s, bis s, Seite −1 rechts/+1 links, Abstand m)
PARKSTREIFEN = [('quartier_west', 12, 175, -1, 6.5), ('quartier_west', 12, 175, 1, 6.5),
                ('quartier_ost', 12, 165, -1, 6.5), ('quartier_ost', 12, 165, 1, 6.5)]
BEZIRKE['quartier'] = {'mitte': (900, 370), 'halb': (200, 130), 'dreh': 0, 'belag': None}
BEZIRKE['flussvillen'] = {'mitte': (1270, 275), 'halb': (155, 56), 'dreh': 0, 'belag': None}   # inkl. Anliegerstraße


# ---------- 3c. Neue Stadtmitte am Nordufer (Ausbau 11/2026, nach Referenzbildern; Bauten in stadtmitte.py) ----------
# Bogenbrücke in der Mittelachse → Uferkreisel → Boulevard zur Nordstraße. Die Uferstraße läuft hinter der Promenade
# von der Weststraße über beide Kreisel bis ins Ufer-Quartier. Straßen ohne Fahrspuren enden an den Kreiseln
# (kein Durchgangsverkehr über die Mittelinsel); bewegter Verkehr bleibt auf den Hauptstraßen.
MITTE_X = -30.0
KREISEL_MITTE = [(MITTE_X, 292.0), (330.0, 376.0)]      # Baustein zk_kreisverkehr, Fahrbahn bis r 24
_KR = 23.0
STRASSEN['mittelachse'] = ([(MITTE_X, 113.0), (MITTE_X, 160.0), (MITTE_X, 215.0), (MITTE_X, 292.0 - _KR)], 9.0, [])
STRASSEN['boulevard'] = ([(MITTE_X, 292.0 + _KR), (MITTE_X, 360.0), (MITTE_X, 430.0), (MITTE_X, 499.0)], 12.0, [])
STRASSEN['ufer_west'] = ([(-437.0, 274.0), (-380.0, 263.0), (-300.0, 260.0), (-200.0, 263.0), (-110.0, 275.0),
                          (MITTE_X - _KR, 292.0)], 9.0, [])
STRASSEN['ufer_mitte'] = ([(MITTE_X + _KR, 292.0), (60.0, 303.0), (160.0, 305.0), (250.0, 310.0), (298.0, 334.0),
                           (314.0, 358.0)], 9.0, [])
STRASSEN['ufer_ost'] = ([(353.0, 379.0), (420.0, 388.0), (520.0, 390.0), (620.0, 385.0), (690.0, 381.0)], 9.0, [])
STRASSEN['gewerbe'] = ([(330.0, 376.0 + _KR), (330.0, 450.0), (331.0, 498.0)], 8.0, [])
# Gassen der Mitte: teilen die Stadt in Blöcke (Blockrand mit Höfen, ansichten.py) – West: Gasse und Querstraße,
# Ost: Marktstraße und Nordgasse um den Brunnenplatz
STRASSEN['west_gasse'] = ([(-160.0, 266.0), (-160.0, 330.0), (-160.0, 420.0), (-160.0, 498.0)], 8.0, [])
STRASSEN['quer_west'] = ([(-288.0, 390.0), (-200.0, 390.0), (-100.0, 390.0), (-36.0, 390.0)], 8.0, [])
STRASSEN['markt_ost'] = ([(100.0, 309.0), (100.0, 380.0), (100.0, 450.0), (100.0, 499.0)], 8.0, [])
STRASSEN['markt_nord'] = ([(-24.0, 425.0), (40.0, 425.0), (180.0, 425.0), (261.0, 425.0)], 8.0, [])
# Kai und Promenade jetzt am ganzen Nordufer der Stadt; Lücken an Brücken und am Sportpark (x, halbe Breite)
KAI_NORD = [(-430.0, 1430.0)]
KAI_LUECKEN = [(-440.0, 14.0), (MITTE_X, 16.0), (270.0, 14.0), (ALLEE_X, 20.0), (FUSSGAENGERBRUECKE[0], 8.0), (452.0, 96.0)]
PARKSTREIFEN += [('boulevard', 14, 170, -1, 8.6), ('boulevard', 14, 170, 1, 8.6),
                 ('ufer_west', 30, 300, -1, 6.6), ('ufer_mitte', 70, 240, 1, 6.6)]
# Bezirke: Stadtmitte rückt ans Nordufer, Altstadt und Sportpark sind eigene ebene Flächen;
# Hafen und Chemiepark ziehen nach Westen, das Rechenzentrum nach Osten
BEZIRKE['stadt'] = {'mitte': (40, 380), 'halb': (330, 125), 'dreh': 0, 'belag': None}
BEZIRKE['altstadt'] = {'mitte': (-365, 355), 'halb': (68, 100), 'dreh': 0, 'belag': None}
BEZIRKE['sportpark'] = {'mitte': (452, 296), 'halb': (96, 60), 'dreh': 0, 'belag': None}
BEZIRKE['rechenzentrum'] = {'mitte': (440, 450), 'halb': (56, 44), 'dreh': 0, 'belag': None}
BEZIRKE['hafen'] = {'mitte': (-860, 360), 'halb': (175, 45), 'dreh': 0, 'belag': 'beton'}
BEZIRKE['chemie'] = {'mitte': (-930, -60), 'halb': (95, 80), 'dreh': 0, 'belag': None}
BECKEN = [(-1040, 242, -680, 315)]
# Wohnpark Süd auf der alten Stadtfläche: drei geschwungene Wohnwege, Querweg zur Hauptstraße, Ringwege an den Enden
BEZIRKE['wohnpark'] = {'mitte': (40, -60), 'halb': (225, 128), 'dreh': 0, 'belag': None}
WOHNWEGE = {
    'wohnweg_sued': [(-182.0, -138.0), (-90.0, -147.0), (0.0, -135.0), (90.0, -147.0), (180.0, -135.0), (262.0, -142.0)],
    'wohnweg_mitte': [(-182.0, -60.0), (-90.0, -68.0), (0.0, -56.0), (90.0, -68.0), (180.0, -56.0), (262.0, -62.0)],
    'wohnweg_nord': [(-182.0, 20.0), (-90.0, 12.0), (0.0, 24.0), (90.0, 12.0), (180.0, 24.0), (262.0, 18.0)],
    'wohnweg_quer': [(40.0, -140.0), (46.0, -62.0), (36.0, 18.0), (40.0, 70.0), (40.0, 112.0)],
    'wohnweg_west': [(-182.0, -138.0), (-188.0, -60.0), (-182.0, 20.0)],
    'wohnweg_ost': [(262.0, -142.0), (268.0, -62.0), (262.0, 18.0)],
}
for _n, _p in WOHNWEGE.items():
    STRASSEN[_n] = (_p, 6.0, [])


# ---------- 3d. Flussmündung ins Meer (Ausbau 11/2026) ----------
# Hinter den Flussvillen schwenkt der Fluss in einer weiten Kurve nach Süden, unterquert Bahn, Hauptstraße und Autobahn
# und mündet im Südosten ins Meer. Die Übersicht blickt seitdem von Südosten über die Mündung auf die Stadt.
FLUSS = [p for p in FLUSS if p[0] <= 900] + [(1150, 200), (1400, 176), (1505, 128), (1548, 30), (1522, -85), (1445, -195),
                                             (1330, -300), (1215, -400), (1110, -520), (1064, -608), (1047, -648), (1036, -684)]   # endet kurz hinter der Küstenlinie
# Küste des Südmeers von Südwesten nach Osten; das Meer liegt rechts der Laufrichtung (Südosten)
MEER_KUESTE = [(560, -3200), (610, -1700), (660, -1160), (760, -880), (905, -712), (1015, -645), (1110, -628),
               (1240, -610), (1500, -566), (2000, -620), (2800, -712), (4000, -820), (9000, -900), (80000, -900)]
_KUESTE_DICHT = glatt(MEER_KUESTE[:-1], 30.0) + [MEER_KUESTE[-1]]


_KUESTE_GROB = _KUESTE_DICHT[:-1:8] + [_KUESTE_DICHT[-2], _KUESTE_DICHT[-1]]


def _seitenabstand(x, y, pkte):
    best, seite = 1e18, 1.0
    for i in range(len(pkte) - 1):
        ax, ay = pkte[i]
        bx, by = pkte[i + 1]
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy or 1e-9
        t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / L2))
        d = (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2
        if d < best:
            best, seite = d, (1.0 if dx * (y - ay) - dy * (x - ax) > 0 else -1.0)
    return seite * math.sqrt(best)


def kuesten_abstand(x, y):
    """Abstand zur Südküste mit Vorzeichen: positiv an Land, negativ im Meer. Weit weg (> 1000 m): grob genähert."""
    if x < -400 or y > 400:
        return 9999.0
    grob = _seitenabstand(x, y, _KUESTE_GROB)
    return grob if abs(grob) > 1000 else _seitenabstand(x, y, _KUESTE_DICHT)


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


_I_OST = max(range(len(_FLUSS_DICHT)), key=lambda i: _FLUSS_DICHT[i][0])
_FLUSS_OBEN = _FLUSS_DICHT[:_I_OST + 1]          # West-Ost-Lauf bis zur Kurve (x steigt monoton)
_FLUSS_SUED = _FLUSS_DICHT[_I_OST - 12:]          # Kurve und Lauf zur Mündung
_FLUSS_X = [p[0] for p in _FLUSS_OBEN]


def fluss_sued_abstand(x, y):
    if x < 400 or y > 800:      # dort ohnehin > 600 m entfernt (stetig für Gelände und Hügel)
        return 9999.0
    return abstand_linie(x, y, _FLUSS_SUED)


def fluss_y(x):
    """y der Flussachse bei x auf dem West-Ost-Lauf (bis zur Kurve hinter den Flussvillen)."""
    i = min(max(1, bisect.bisect_left(_FLUSS_X, x)), len(_FLUSS_X) - 1)
    (ax, ay), (bx, by) = _FLUSS_OBEN[i - 1], _FLUSS_OBEN[i]
    return ay + (by - ay) * (x - ax) / ((bx - ax) or 1e-9)


def am_kai(x, y):
    """Nordufer mit senkrechter Kaimauer (Ufer-Quartier, Flussvillen)."""
    return y > fluss_y(x) and any(a <= x <= b for a, b in KAI_NORD)


# ---------- 2. Gelände ----------
def huegel_maske(x, y):
    """0 im flachen Tal, 1 an den Hängen. Tal elliptisch, nach Norden weiter offen (Windpark-Hügel)."""
    dx, dy = x / 1150.0, (y - 150) / (600.0 if y < 150 else 560.0)
    d = math.sqrt(dx * dx + dy * dy)
    (sx, sy), srx, sry = SEE
    sd = math.hypot((x - sx) / srx, (y - sy) / sry)
    m = _smooth(0.86, 1.32, d) * _smooth(1.08, 1.75, sd) * (1 - _smooth(KUESTE_Y - 700, KUESTE_Y - 100, y))   # flach zu See und Küste
    if m > 0 and x > -400 and y < 800:   # Flussebene zur Mündung und Küstenebene im Südosten
        m *= _smooth(170, 560, fluss_sued_abstand(x, y)) * _smooth(220, 900, kuesten_abstand(x, y))
    return m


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
    # Südmeer: Meeresgrund, flacher Sandstrand, Küstenebene ohne Senken unter dem Wasserspiegel
    kd = kuesten_abstand(x, y)
    if kd < 420:
        strand = -1.25 + 1.75 * _smooth(-8, 70, kd) - 6.0 * (1.0 - _smooth(-55, -3, kd))
        k = _smooth(70, 420, kd)
        h = strand * (1.0 - k) + max(h, 0.5) * k
    fsd = fluss_sued_abstand(x, y)
    if fsd < 600 and kd > 40:   # Flussebene eben, ohne Mulden unter dem Wasserspiegel (nur an Land)
        k = max(_smooth(320, 600, fsd), 1.0 - _smooth(40, 120, kd))
        h = max(h, 0.45 * (1.0 - k) + h * k)
    # Flussbett (am Nordufer des Ufer-Quartiers senkrechter Kai statt flacher Böschung)
    fd = fluss_abstand(x, y) if (40 < y < 380 or (x > 900 and -800 < y < 380)) else 999.0
    if fd < 70:
        if am_kai(x, y):
            if fd < KAI_ABSTAND:
                h = min(h, -4.2)
            else:   # Promenade eben auf Kaihöhe, dahinter sanft ins Gelände
                k = _smooth(KAI_ABSTAND + 22, 70, fd)
                h = 0.25 * (1 - k) + h * k
        else:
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
    """Im See, im Südmeer oder am Strand (rand: Abstand zum Ufer, der noch dazuzählt)."""
    (sx, sy), srx, sry = SEE
    return math.hypot((x - sx) / (srx + rand), (y - sy) / (sry + rand)) < 1.0 or kuesten_abstand(x, y) < rand + 30.0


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
    ('allee_n', 0): [('pkw_1', 0), ('pkw_3', 60), ('bus', 115)],
    ('allee_n', 1): [('pkw_2', 20), ('auto_coupe', 90)],
    ('allee_s', 0): [('pkw_4', 10), ('transporter', 70), ('pkw_1', 125)],
    ('allee_s', 1): [('pkw_3', 35), ('pkw_2', 110)],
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


_STADT_PHASEN = {'hauptstrasse': 0.0, 'nordstrasse': 0.0, 'west': math.pi, 'ost': math.pi,
                 'allee_n': math.pi, 'allee_s': math.pi}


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
