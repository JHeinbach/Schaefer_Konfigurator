# =====================================================================
# SCHÄFER Produktwelt – Ufer-Quartier, Ufer-Allee, Überführungen (wird von welt.py aufgerufen)
# ---------------------------------------------------------------------
# Inhalt
#   1. Ufer-Allee: Mittelstreifen (Rasen, Bäume, LED-Leuchten), Schrägseilbrücke, Kreisverkehr,
#      Ampeln und Zebrastreifen an Haupt- und Nordstraße
#   2. Autobahnüberführungen: Brückendeck (Baustein zk_ueberfuehrung_*) und begrünte Rampendämme
#   3. Uferpromenade: Kaimauer am Nordufer, Leuchten, Bänke (Menschen), Fußgängerbrücke
#   4. Parken: Autos am Straßenrand der Quartierstraße (Villen-Einfahrten und Ladesäulen: ansichten.BESTUECKUNG)
# Daten (Straßenlinien, Bezirke, Höhen) stehen in karte.py, Gebäude in ansichten.BESTUECKUNG.
# Alles nutzt die Hilfen aus welt.py (W): instanz, sammlung, H, strassen_hoehe, neues_objekt, pbr.
# =====================================================================
import math

import bpy

import karte as K


def _gras(W):
    return W.pbr.material('leafy_grass', 'welt_rasen', farbe='#8fb060', farb_anteil=0.85, ersatz='#6b8c3a')


def _streifen(W, name, pkte, breite, hoehe_fn, mat, coll, schritt=4.0):
    """Flaches Band (wie welt.band) mit eigener Höhenfunktion."""
    return W.band(name, pkte, breite, 0.0, mat, coll, schritt, hoehe_fn=hoehe_fn)


# ---------- 1. Ufer-Allee ----------
def mittelstreifen(W, coll):
    """Rasenstreifen zwischen den Richtungsfahrbahnen mit Bäumen und Leuchten (ohne Brücke, Kreuzungen, Kreisel)."""
    x = K.ALLEE_X
    kx, ky, _ = K.KREISEL
    abschnitte = []
    y = -1200.0
    sperren = [(K.ALLEE_BRUECKE[1], K.ALLEE_BRUECKE[2] + 6), (ky, 30.0)] + [(yy, 16.0) for yy in K.ALLEE_KREUZUNGEN_Y] \
        + [(yc, 150.0) for (xc, yc) in K.UEBERFUEHRUNGEN.get('allee', [])]
    stuecke = []
    # Achse: südlich der Autobahn als Küstenstraße geschwungen (karte.ALLEE_SUED), danach gerade auf ALLEE_X
    achse = K.Linie(getattr(K, 'ALLEE_SUED', [(x, y)]) + [(x, -347.0), (x, K.ALLEE_NORD_Y)], 4.0)
    for sv in range(0, int(achse.L), 4):
        (px, py), _ = achse.an(float(sv))
        frei = not any(abs(py - m) < r for m, r in sperren)
        if frei:
            stuecke.append((px, py))
        elif stuecke:
            abschnitte.append(stuecke)
            stuecke = []
    if stuecke:
        abschnitte.append(stuecke)
    rasen = _gras(W)
    bord = W.material_beton('welt_bord', '#c9c6be', '#bdbab2', 1000.0)
    baeume = leuchten = 0
    for i, st in enumerate(abschnitte):
        if len(st) < 3:
            continue
        pk = st
        W.band(f'allee_bord_{i}', pk, 6.4, 0.24, bord, coll, 4.0, hoehe_fn=lambda a, b: W.strassen_hoehe(a, b, 'allee_n'))
        W.band(f'allee_mitte_{i}', pk, 5.6, 0.32, rasen, coll, 4.0, hoehe_fn=lambda a, b: W.strassen_hoehe(a, b, 'allee_n'))
        for k, (x, yy) in enumerate(st[2:-2:4]):      # alle 16 m
            z = W.strassen_hoehe(x, yy, 'allee_n') + 0.32
            if k % 2 == 0:
                W.instanz(f'baum_strasse_{1 + k // 2 % 2}', (x, yy, z - 0.1), k * 47.0, coll, 0.95, f'allee_baum_{i}_{k}')
                baeume += 1
            else:
                W.instanz('zk_leuchte', (x, yy, z), 90.0, coll, 1.0, f'allee_leuchte_o_{i}_{k}')
                W.instanz('zk_leuchte', (x, yy, z), -90.0, coll, 1.0, f'allee_leuchte_w_{i}_{k}')
                leuchten += 2
    print(f'  Ufer-Allee: {baeume} Bäume, {leuchten} Leuchten im Mittelstreifen')


def allee_bauwerke(W, coll):
    bx, by, bl = K.ALLEE_BRUECKE
    W.instanz('zk_schraegseilbruecke', (bx, by, K.BRUECKE_DECK + 0.03), K.ALLEE_BRUECKE_DREH, coll, 1.0, 'allee_schraegseilbruecke')
    kx, ky, _ = K.KREISEL
    W.instanz('zk_kreisverkehr', (kx, ky, W.strassen_hoehe(kx, ky) + 0.24), 0.0, coll, 1.0, 'quartier_kreisverkehr')
    # Ampeln und Zebrastreifen an den Einmündungen in Haupt- und Nordstraße
    if W.baustein_datei('ampel_mast'):
        ecken = [(-14.0, 7.6, -90.0, 0.0), (14.0, -7.6, 90.0, 0.0), (14.0, -9.0, 0.0, 6.0), (-14.0, 9.0, 180.0, 6.0)]
        for j, ky2 in enumerate(K.ALLEE_KREUZUNGEN_Y):
            z0 = W.strassen_hoehe(K.ALLEE_X, ky2) + 0.16
            for e, (dx, dy, dreh, phase) in enumerate(ecken):
                w = W.echte_kopie('ampel_mast', (K.ALLEE_X + dx, ky2 + dy, z0), dreh, coll, f'ampel_allee_{j}_{e}')
                w['ampel_phase_offset'] = phase
                W._ampel_zustand_setzen(w, 0.0)
    if W.baustein_datei('zebrastreifen_kreuzung'):
        for j, ky2 in enumerate(K.ALLEE_KREUZUNGEN_Y):
            for zi, (dx, dy, dreh) in enumerate([(-16.0, 0.0, 90.0), (16.0, 0.0, 90.0), (-7.0, 10.0, 0.0), (7.0, 10.0, 0.0),
                                                 (-7.0, -10.0, 0.0), (7.0, -10.0, 0.0)]):
                x, y = K.ALLEE_X + dx, ky2 + dy
                W.instanz('zebrastreifen_kreuzung', (x, y, W.strassen_hoehe(x, y) + 0.21), dreh, coll, 1.0, f'zebra_allee_{j}_{zi}')


# ---------- 2. Autobahnüberführungen ----------
def ueberfuehrungen(W, coll):
    erde = W.pbr.material('grass_ground', 'welt_damm', farbe='#93ad66', farb_anteil=0.8, ersatz='#6f8a45')
    n = 0
    for strasse, punkte in K.UEBERFUEHRUNGEN.items():
        namen = ('allee_n', 'allee_s') if strasse == 'allee' else (strasse,)
        breite = 26.0 if strasse == 'allee' else 14.0
        baustein = 'zk_ueberfuehrung_4' if strasse == 'allee' else 'zk_ueberfuehrung_2'
        for (xc, yc) in punkte:
            # Richtung der Straße am Kreuzungspunkt
            lin = K.Linie(K.STRASSEN[namen[0]][0], 4.0)
            s = min(range(0, int(lin.L), 2), key=lambda q: math.dist(lin.an(q)[0], (xc, yc)))
            (px, py), w = lin.an(s)
            mx = xc if strasse != 'allee' else K.ALLEE_X
            W.instanz(baustein, (mx, yc, W.strassen_hoehe(mx, yc, namen[0]) + 0.24),
                      math.degrees(w) - 90.0, coll, 1.0, f'ueberfuehrung_{strasse}_{n}')
            # Rampendämme beidseits: Krone = Straßenbreite + 4 m, Böschung 1 : 1,5 bis zum Gelände
            for seite in (-1, 1):
                stationen = [s + seite * d for d in range(28, 156, 4)]
                stationen = [q for q in stationen if 0 <= q <= lin.L]
                if seite < 0:
                    stationen.reverse()
                verts, faces = [], []
                for q in stationen:
                    (cx, cy), wq = lin.an(q)
                    if strasse == 'allee':
                        cx = K.ALLEE_X
                    h = W.strassen_hoehe(cx, cy, namen[0])
                    g = W.H(cx, cy)
                    nx, ny = -math.sin(wq), math.cos(wq)
                    krone = breite / 2 + 2.0
                    fuss = krone + max(0.0, h - g) * 1.5
                    for d, z in ((-fuss, g - 0.3), (-krone, h + 0.05), (krone, h + 0.05), (fuss, g - 0.3)):
                        verts.append((cx + nx * d, cy + ny * d, z))
                for k in range(len(stationen) - 1):
                    a, b = 4 * k, 4 * (k + 1)
                    faces += [(a, b, b + 1, a + 1), (a + 1, b + 1, b + 2, a + 2), (a + 2, b + 2, b + 3, a + 3)]
                if len(verts) < 8:
                    continue
                me = bpy.data.meshes.new(f'damm_{strasse}_{n}_{seite}')
                me.from_pydata(verts, [], faces)
                me.materials.append(erde)
                me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
                W.neues_objekt(me.name, me, coll)
            n += 1
    print(f'  Autobahnüberführungen: {n}')


# ---------- 3. Uferpromenade ----------
def promenade(W, coll):
    """Senkrechte Kaimauer aus hellem Naturstein am Nordufer (Quartier und Flussvillen), Promenade als Band entlang
    des Ufers, Leuchten, Fußgängerbrücke. Das Gelände bildet den Kai selbst (karte.hoehe, KAI_NORD)."""
    stein = W.pbr.material('concrete_tile_facade', 'welt_kaimauer', farbe='#d6d0c4', farb_anteil=0.8, ersatz='#c8c2b5')
    pflaster = W.material_beton('welt_pflaster', '#c8c3b8', '#b5afa3', 1000.0, 'concrete_pavement')
    oben = K.bezirk_hoehe('quartier') - 0.05
    for i, (x0, x1) in enumerate(K.KAI_NORD):
        kai = [_ufer_nord(x, K.KAI_ABSTAND) for x in _schritte(x0, x1, 6.0)]
        verts, faces = [], []
        for (px, py) in kai:
            verts += [(px, py, K.WASSER_Z - 0.8), (px, py, oben + 0.35)]
        for k in range(len(kai) - 1):
            faces.append((2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1))
        me = bpy.data.meshes.new(f'kaimauer_{i}')
        me.from_pydata(verts, [], faces)
        me.materials.append(stein)
        o = W.neues_objekt(me.name, me, coll)
        sol = o.modifiers.new('dicke', 'SOLIDIFY')
        sol.thickness = 0.9
        mitte = [_ufer_nord(x, K.KAI_ABSTAND + 9.5) for x in _schritte(x0, x1, 6.0)]
        W.band(f'promenade_{i}', mitte, 18.0, 0.0, pflaster, coll, 4.0, hoehe_fn=lambda a, b: oben + 0.04)
        for k, (px, py) in enumerate(_ufer_nord(x, K.KAI_ABSTAND + 2.5) for x in _schritte(x0, x1, 24.0)):
            if _in_luecke(px, 0.0):
                continue
            W.instanz('zk_leuchte', (px, py, oben + 0.05), 180.0, coll, 1.0, f'kai_leuchte_{i}_{k}')
        # Baumreihe und Bänke zwischen den Leuchten (Bänke nicht im Quartier, dort stehen eigene)
        for k, x in enumerate(_schritte(x0 + 12.0, x1, 24.0)):
            (px, py) = _ufer_nord(x, K.KAI_ABSTAND + 15.0)
            if _in_luecke(px, 4.0):
                continue
            W.instanz(f'baum_strasse_{1 + k % 2}', (px, py, oben + 0.05), k * 47.0, coll, 1.0, f'kai_baum_{i}_{k}')
            if not (700 < px < 1100) and not (-60 < px < 140):   # Quartier und Ring-Platz haben eigene Bänke
                (bx, by) = _ufer_nord(x + 5.0, K.KAI_ABSTAND + 11.0)
                W.instanz('stadtmoebel', (bx, by, oben + 0.05), 180.0, coll, 1.0, f'kai_bank_{i}_{k}')
    fx, fy, fdreh = K.FUSSGAENGERBRUECKE
    W.instanz('zk_fussgaengerbruecke', (fx, fy, oben + 0.05), fdreh, coll, 1.0, 'quartier_fussgaengerbruecke')


def _in_luecke(x, extra):
    """Keine Leuchten, Bäume, Bänke an Brücken und am Sportpark (karte.KAI_LUECKEN)."""
    return any(abs(x - lx) < hb + extra for lx, hb in getattr(K, 'KAI_LUECKEN', [(K.ALLEE_X, 20.0), (K.FUSSGAENGERBRUECKE[0], 8.0)]))


def _schritte(a, b, d):
    n = max(1, int((b - a) / d))
    return [a + (b - a) * k / n for k in range(n + 1)]


def _ufer_nord(x, d):
    """Punkt im Abstand d nördlich der Flussachse bei gegebenem x (stetig, ohne Einrasten auf Stützpunkte)."""
    y = K.fluss_y(x)
    w = math.atan2(K.fluss_y(x + 2.0) - K.fluss_y(x - 2.0), 4.0)
    return x - math.sin(w) * d, y + math.cos(w) * d


# ---------- 4. Parken ----------
def parken(W, coll):
    autos = ['pkw_1', 'pkw_2', 'pkw_3', 'pkw_4', 'auto_coupe', 'pkw_3', 'pkw_1']
    n = 0
    for (strasse, von, bis, seite, abstand) in K.PARKSTREIFEN:
        pkte, breite, _ = K.STRASSEN[strasse]
        lin = K.Linie(pkte, 4.0)
        s = von
        while s < min(bis, lin.L):
            (px, py), w = lin.quer(s, seite * (breite / 2 + 1.3))
            if math.hypot(px - K.KREISEL[0], py - K.KREISEL[1]) > 32:
                W.instanz(autos[n % len(autos)], (px, py, W.strassen_hoehe(px, py) + 0.2), math.degrees(w) - 90.0
                          + (180.0 if (n * 7) % 5 == 0 else 0.0), coll, 1.0, f'parker_{strasse}_{n}')
            s += abstand
            n += 1
    print(f'  Parken: {n} Autos am Straßenrand')


def baue(W):
    coll = W.sammlung('ufer_quartier')
    mittelstreifen(W, coll)
    allee_bauwerke(W, coll)
    ueberfuehrungen(W, coll)
    promenade(W, coll)
    parken(W, coll)
