#!/usr/bin/env python3
"""it-pdf-rack: Bestelltabellen aus den digitalisierten Rack-Katalogen ziehen.

Liest quellen/text/<dok>/seite-NNN.txt (pdftotext -layout) der Dokumente it-rack und it-netzwerk
und schreibt quellen/berichte/it-pdf-rack-tabellen.json.

Aufruf:  python3 -I werkzeuge/it-pdf-rack_tabellen.py <PW-Wurzel> [<Vorarbeit-data-Ordner>]

Alles hier ist Klasse A (Herstellerkatalog) bis auf die Nomenklatur-Dekodierung der PX-Nummern
(Klasse C, aus dem Muster abgeleitet, im Katalog nicht abgedruckt).
"""
import json, os, re, sys, collections, datetime

PW = sys.argv[1]
VOR = sys.argv[2] if len(sys.argv) > 2 else None
TXT = os.path.join(PW, 'quellen', 'text')

def seiten(dok):
    d = os.path.join(TXT, dok)
    out = {}
    for f in sorted(os.listdir(d)):
        m = re.match(r'seite-(\d+)\.txt$', f)
        if m:
            out[int(m.group(1))] = open(os.path.join(d, f), encoding='utf-8').read()
    return out

def zahl(s):
    s = s.strip()
    if s in ('–', '-', ''):
        return None
    s = s.replace('.', '').replace(',', '.')
    try:
        return float(s) if '.' in s else int(s)
    except ValueError:
        return s

# ---------------------------------------------------------------- Bestellnummern
RX_NR = re.compile(
    r'B5\d{10}'                       # IS-1 Komplettschrank
    r'|B7[05] ?\d{5} ?\d{3} ?\d'      # PX Komplettschrank (mit Leerzeichen gedruckt)
    r'|\b70[1-5] \d{4} \d{2}\b'       # PX Zubehör "701 1612 00"
    r'|\b5\d{8}\b'                    # 9-stellig (IS-1 Zubehör, 5077..., 557...)
    r'|\b[67]\d{6}\b\*?'              # 7-stellig (allgemeines Zubehör, NT)
)

def nummern(zeile):
    return [re.sub(r'\s', '', m.group(0)).rstrip('*') for m in RX_NR.finditer(zeile)]

# Kontakt-/Firmenseiten ohne Produkte (Personendaten werden nicht verarbeitet)
SKIP = {'it-rack': set(range(1, 14)) | {88, 89, 90, 91, 92}, 'it-netzwerk': {1, 2, 3, 4, 5, 6, 7, 44, 45, 46, 47, 48}}

# Überschriften, die im Text als eigene Zeile vorkommen (aus der Sichtung der Seitenbilder)
UEBERSCHRIFTEN = [
    'Netzwerkschränke ohne Belüftung', 'Netzwerkschränke mit Aktivlüfter im Dachblech',
    'Colocationracks mit Schutzart IP20', 'Schutzschränke mit Schutzart IP54',
    'Dach geschlossen IP54', 'Distanzbolzen', 'Dach, 2-teilig mit Kabeleinführung und Lüftervorbereitung IP20',
    'Bürstenleisten für Dach (VE = 2)', 'Türen geschlossen', 'Sichttüren', 'Passiv belüftete Türen',
    'Innenverriegelung', 'Trennwände', 'Seitenwände', 'Sockel', 'Bodenmodule', 'Stellfüße', 'Lenkrollen',
    'Filterlüfter und Austrittsfilter', 'Austrittsfilter', '482,6 mm (19")-Lochwinkel', '19"-Einbausätze', 'Erdungsset',
    'Anreihsatz', 'Schottsets', 'C-Profilschienen', 'Systemstreben 75 mm', 'Systemprofil', 'Kabelrinne',
    'Kabelführungsbügel SnapIn für Kabelrinne', 'Systemträger für Kabeltrassen', 'Kabelmanager vertikal',
    'Traverse', '19"-Kabelmanager', '19"-Überlängenablage', 'Schottset', 'Bürsten', 'Abdeckplatten',
    'Kabelführungssprossen', 'e-lock Wireless 13,56 MHz', 'e-lock Wired 13,56 MHz', 'e-lock 1150',
    'e-lock Stand-Alone 13,56 MHz', 'Access Unit Wireless EU', 'Access Unit Wired EU', 'Locking Unit 1150',
    'Control Unit', 'e-lock Software', 'CAN-Tastatur', 'Türkontakt', 'Transponderkarte RFID',
    'Türen', 'Seiten- und Rückwände', 'NT Boxen vormontiert', 'NT Boxen Flat-Pack', 'NT Boxen 3-teilig',
    'NT Mini Rack', 'NT Boxen Slimline', 'Griff für Profilhalbzylinder', 'Montageset für Wandbefestigung',
    'Standfüße', 'Flanschplatte, geschlossen', 'Flanschplatte mit Aktivlüftern', 'Kabelabfangschienen',
    '482,6 mm (19“)-Lochwinkel', 'Slimline Lüfter', '19"-Rangierpanel mit Kunststoffrangierbügeln',
    '19"-Rangierpanel mit pulverbeschichteten Rangierbügeln', '19"-Rangierpanel mit Stahlrangierbügeln verchromt',
    '19"-Rangier-Durchführpanel', '19"-Rangier- Durchführpanel', '19"-Rangierpanel mit Überlängenablage',
    'Kabelführungsbügel, Stahl', 'Kabelführungsbügel Stahl', 'Kabelführungsbügel, Kunststoff',
    'Kabelführungsbügel Kunststoff', 'Bügelschellen', 'Kabelclips', 'Klettverschluss-Kabelbinder', 'Aktivlüfter',
    'Thermostat für Lüfteransteuerung', 'Innenleuchte, 0,5 HE', 'Innenleuchte 0,5 HE', 'Innenleuchte 1 HE',
    'Potentialausgleichsschiene', 'Zentraler Erdungsbolzen', '19"-Blindblenden SnapIn, Metall',
    '19"-Blindblenden SnapIn, Kunststoff', '19"-Kabeleinführblende SnapIn mit Bürstenleiste',
    'Befestigungsset 19"-Lochraster', 'Schraubenset', '19"-Fachboden fest mit Frontbefestigung',
    '19"-Fachboden Vollauszug mit Frontbefestigung', '19"-Fachboden fest 1 HE', '19"-Fachboden Vollauszug',
    '19"-Schwerlastfachboden Vollauszug', '19"-Dokumentenschublade 1 HE', '19"-Dokumentenschublade 2 HE',
    'Schaltplantasche', 'Gleitschienen', 'Universal-Montagewinkel 1 + 2 HE', 'Montagewinkel für iFlex PDU',
    'PDUs', 'Basic PDU', 'Master PDU', '19"-Temperaturanzeige 1 HE', 'Fachböden', 'Dokumentenschubladen',
    'Leiteranschlussklemmen', 'Ausführung mit einflügligen Türen', 'Ausführung mit geteilten Türen',
    'Rücktür einflüglig', 'Rücktür zweiflüglig', 'Sockel H100, passiv belüftet', 'Sockel H100, geschlossen',
    'Sockel H200, passiv belüftet',
]
UE_SET = sorted(set(UEBERSCHRIFTEN), key=len, reverse=True)

def ueberschrift(zeile):
    z = zeile.strip()
    for u in UE_SET:
        if z == u or z.startswith(u + '  ') or z.startswith(u + ' |') or (z.startswith(u) and len(z) - len(u) > 25 and z[len(u):len(u)+2] == '  '):
            return u
    return None

def alle_zeilen(dok):
    rows = []
    for s, t in seiten(dok).items():
        if s in SKIP.get(dok, ()):
            continue
        akt = None
        for zeile in t.splitlines():
            u = ueberschrift(zeile)
            if u:
                akt = u
            nr = nummern(zeile)
            if nr:
                rest = RX_NR.sub(' ', zeile)
                tok = [x for x in re.split(r'\s{2,}', rest.strip()) if x]
                rows.append({'dok': dok, 'seite': s, 'abschnitt_vermutet': akt, 'zeile': re.sub(r'\s{2,}', ' | ', zeile.strip()),
                             'felder': tok, 'bestellnummern': nr})
    return rows

# ---------------------------------------------------------------- IS-1 Nomenklatur (S. 15, Klasse A)
IS1 = {
    'schrankart': {'0': 'Serverschrank', '1': 'Schutzschrank IP54', '2': 'Colo 2-fach', '3': 'Colo 3-fach', '5': 'Netzwerk', '6': 'Netzwerk belüftet'},
    'breite': {'6': 600, '7': 700, '8': 800},
    'hoehe': {'12': 1200, '18': 1800, '20': 2000, '22': 2200},
    'tiefe': {'06': 600, '08': 800, '09': 900, '10': 1000, '12': 1200},
    'tuer': {'0': 'ohne', '1': 'Sichttür', '2': 'geschlossen', '3': 'passiv belüftet', '4': 'Sichttür, 2-teilig', '5': 'geschlossen, 2-teilig', '6': 'passiv belüftet, 2-teilig', '7': 'Rückwand'},
    'seitenwaende': {'0': 'ohne', '2': 'beidseitig'},
    'farbe': {'0': 'RAL 7035 Lichtgrau', '5': 'RAL 9005 Tiefschwarz'},
}

def is1_decode(nr):
    m = re.fullmatch(r'B5(\d)(\d)(\d\d)(\d\d)(\d)(\d)(\d)(\d)', nr)
    if not m:
        return None
    a, b, h, t, f, r, s, c = m.groups()
    return {'schrankart': IS1['schrankart'].get(a, '?' + a), 'breite': IS1['breite'].get(b), 'hoehe_code': h,
            'hoehe_nenn': IS1['hoehe'].get(h), 'tiefe': IS1['tiefe'].get(t), 'fronttuer': IS1['tuer'].get(f),
            'ruecktuer': IS1['tuer'].get(r), 'seitenwaende': IS1['seitenwaende'].get(s), 'farbe': IS1['farbe'].get(c)}

def px_decode(nr):
    # Klasse C: aus Mustervergleich S. 55/57/59 abgeleitet; gleiche Tür-Ziffern wie IS-1 (S. 15)
    m = re.fullmatch(r'B7([05])(\d)(\d\d)(\d\d)(\d)(\d)(\d)(\d)', nr)
    if not m:
        return None
    a, b, h, t, f, r, s, e = m.groups()
    return {'reihe': 'PX Netzwerk' if a == '5' else 'PX Server', 'breite': IS1['breite'].get(b),
            'hoehe': {'12': 1200, '16': 1600, '20': 2000}.get(h), 'tiefe': IS1['tiefe'].get(t),
            'fronttuer': IS1['tuer'].get(f), 'ruecktuer': IS1['tuer'].get(r), 'seitenwaende': IS1['seitenwaende'].get(s),
            'letzte_ziffer': e, 'letzte_ziffer_deutung': '2 = zwei 19"-Ebenen (4 Lochwinkel), 1 = eine Ebene (2 Lochwinkel) – nur bei Rückwand-Racks S. 57 belegt'}

# ---------------------------------------------------------------- Komplettschränke IS-1
def is1_tabellen(t, seite):
    out = []
    ausf = None
    tabelle = None
    for zeile in t.splitlines():
        z = zeile.strip()
        if z.startswith('Netzwerkschränke ohne Belüftung'): tabelle = 'Netzwerkschrank ohne Belüftung'
        elif z.startswith('Netzwerkschränke mit Aktivlüfter'): tabelle = 'Netzwerkschrank mit Aktivlüfter im Dachblech'
        elif z.startswith('Colocationracks mit Schutzart'): tabelle = 'Colocationrack IP20'
        elif z.startswith('Schutzschränke mit Schutzart IP54'): tabelle = 'Schutzschrank IP54'
        if z.startswith('Ausführung mit einflügligen'): ausf = 'einflüglige Türen'
        elif z.startswith('Ausführung mit geteilten'): ausf = 'geteilte Türen'
        nrs = re.findall(r'B5\d{10}', z)
        if len(nrs) != 2:
            continue
        vor = z.split(nrs[0])[0]
        f = vor.split()
        rec = {'dok': 'it-rack', 'seite': seite, 'tabelle': tabelle or ('Serverschrank' if seite == 19 else None),
               'tueren': ausf, 'bestellnr_ral7035': nrs[0], 'bestellnr_ral9005': nrs[1]}
        if seite == 21:
            b, h, tf, abt, he, ra, ea = f[:7]
            rec.update(breite=zahl(b), hoehe_katalog=zahl(h), tiefe=zahl(tf), abteile=zahl(abt), he_je_abteil=zahl(he),
                       rahmenabstand_vorne=zahl(ra), ebenenabstand=zahl(ea), seitenwaende='•')
        else:
            b, h, tf, he, ea, sw = f[:6]
            rec.update(breite=zahl(b), hoehe_katalog=zahl(h), tiefe=zahl(tf), he=zahl(he), ebenenabstand=zahl(ea), seitenwaende=sw)
        if seite == 19 and rec['tabelle'] is None:
            rec['tabelle'] = 'Serverschrank'
        out.append(rec)
    return out

def is1_pruefen(rec):
    probleme = []
    for key in ('bestellnr_ral7035', 'bestellnr_ral9005'):
        d = is1_decode(rec[key])
        rec[key.replace('bestellnr', 'nomenklatur')] = d
        if not d:
            probleme.append(f'{key}: Muster nicht erkannt'); continue
        if d['breite'] != rec['breite']:
            probleme.append(f'{key}: Breite Code {d["breite"]} ≠ Tabelle {rec["breite"]}')
        if d['tiefe'] != rec['tiefe']:
            probleme.append(f'{key}: Tiefe Code {d["tiefe"]} ≠ Tabelle {rec["tiefe"]}')
        hn = d['hoehe_nenn']
        if hn is None:
            probleme.append(f'{key}: Höhencode {d["hoehe_code"]} nicht in Nomenklatur S. 15 (nur 12/18/20/22)')
        else:
            mit_sockel = rec['tabelle'] in ('Netzwerkschrank ohne Belüftung', 'Netzwerkschrank mit Aktivlüfter im Dachblech', 'Schutzschrank IP54')
            soll = hn + (100 if mit_sockel else 0)
            if soll != rec['hoehe_katalog']:
                probleme.append(f'{key}: Höhe Code {hn}{" + Sockel 100" if mit_sockel else ""} = {soll} ≠ Tabelle {rec["hoehe_katalog"]}')
        sw = '•' if d['seitenwaende'] == 'beidseitig' else '–'
        if rec.get('seitenwaende') and rec['seitenwaende'] != sw:
            probleme.append(f'{key}: Seitenwände Code {d["seitenwaende"]} ≠ Tabelle {rec["seitenwaende"]}')
        farbe = '7035' if key.endswith('7035') else '9005'
        if farbe not in (d['farbe'] or ''):
            probleme.append(f'{key}: Farbziffer {d["farbe"]} passt nicht zur Spalte RAL {farbe}')
    a, b = rec['bestellnr_ral7035'], rec['bestellnr_ral9005']
    if a[:-1] != b[:-1]:
        probleme.append('RAL-7035- und RAL-9005-Nummer unterscheiden sich nicht nur in der letzten Ziffer')
    rec['pruefung'] = probleme
    return rec

# ---------------------------------------------------------------- PX
def px_tabellen(dok, t, seite):
    out = []
    rt = None
    for zeile in t.splitlines():
        z = zeile.strip()
        if z.startswith('Rücktür einflüglig'): rt = 'einflüglig'
        elif z.startswith('Rücktür zweiflüglig'): rt = 'zweiflüglig'
        m = re.search(r'B7[05] ?\d{5} ?\d{3} ?\d', z)
        if not m:
            continue
        nr = re.sub(r'\s', '', m.group(0))
        f = [x for x in re.split(r'\s+', z[:m.start()].strip()) if x]
        rec = {'dok': dok, 'seite': seite, 'bestellnr': nr, 'bestellnr_gedruckt': m.group(0), 'felder_roh': f, 'ruecktuer': rt}
        rec['breite'], rec['hoehe'], rec['tiefe'], rec['he'] = (zahl(x) for x in f[:4])
        rest = f[4:]
        if ('Rückwand' in t) and (seite in (57, 13)):
            rec['tabelle'] = 'PX Netzwerk mit Rückwand'
            rec['lochwinkel_anzahl'] = zahl(rest[0]); rec['ebenenabstand'] = zahl(rest[1]); rec['kabeleinfuehrung_seitlich'] = rest[2]; rec['luefter_max'] = zahl(rest[3])
        elif seite in (59, 15):
            rec['tabelle'] = 'PX Server'
            rec['ebenenabstand'] = zahl(rest[0]); rec['kabeleinfuehrung_seitlich'] = rest[1]
            if len(rest) > 2: rec['seitenwaende_oder_express'] = rest[2:]
        else:
            rec['tabelle'] = 'PX Netzwerk'
            rec['ebenenabstand'] = zahl(rest[0]); rec['kabeleinfuehrung_seitlich'] = rest[1]; rec['luefter_max'] = zahl(rest[2])
            if len(rest) > 3: rec['seitenwaende_oder_express'] = rest[3:]
        d = px_decode(nr)
        rec['nomenklatur_klasse_C'] = d
        p = []
        if d:
            if d['breite'] != rec['breite']: p.append(f'Breite Code {d["breite"]} ≠ Tabelle {rec["breite"]}')
            if d['tiefe'] != rec['tiefe']: p.append(f'Tiefe Code {d["tiefe"]} ≠ Tabelle {rec["tiefe"]}')
            if d['hoehe'] != rec['hoehe']: p.append(f'Höhe Code {d["hoehe"]} ≠ Tabelle {rec["hoehe"]}')
            if rec.get('lochwinkel_anzahl') and str(rec['lochwinkel_anzahl'] // 2) != d['letzte_ziffer']:
                p.append(f'Lochwinkel {rec["lochwinkel_anzahl"]} passt nicht zur letzten Ziffer {d["letzte_ziffer"]}')
        if ' ' not in m.group(0).strip()[3:] or m.group(0).count(' ') < 3:
            p.append(f'Nummer abweichend gedruckt: "{m.group(0)}"')
        rec['pruefung'] = p
        out.append(rec)
    return out

# ---------------------------------------------------------------- NT
def nt_tabellen(dok, t, seite):
    out = []
    for zeile in t.splitlines():
        z = zeile.strip()
        for m in re.finditer(r'\b7[34]\d{5}\b', z):
            out.append({'dok': dok, 'seite': seite, 'bestellnr': m.group(0), 'zeile': re.sub(r'\s{2,}', ' | ', z)})
    return out

NT_FAMILIE = {'73': 'NT Box vormontiert / 3-teilig / Mini Rack / Slimline', '74': 'NT Box Flat-Pack'}

# ---------------------------------------------------------------- Sonderfälle nebeneinander stehender Tabellen
def seitenwaende_is1(t):
    out = []
    for zeile in t.splitlines():
        m = re.findall(r'(\d\.\d{3})\s+(\d\.\d{3}|\d{3})\s+(51[01]\d{6})\s+(51[01]\d{6})', zeile)
        for h, tf, a, b in m:
            schutz = 'IP20' if a.startswith('510') else 'IP54'
            out.append({'dok': 'it-rack', 'seite': 26, 'teil': f'Seitenwand {schutz}', 'schrankhoehe': zahl(h), 'schranktiefe': zahl(tf),
                        'ausfuehrung': 'vertikal geteilt' if (zahl(h) >= 1800 and zahl(tf) >= 1000) else 'einteilig',
                        'ausfuehrung_herleitung': 'S. 26 Text: ab Höhe 1.800 und Tiefe 1.000 vertikal geteilt',
                        'bestellnr_ral7035': a, 'bestellnr_ral9005': b, 'lieferumfang': '2 Seitenwände'})
    return out

def sockel_is1(t):
    out = []
    for zeile in t.splitlines():
        m = re.findall(r'(\d{3})\s+(\d\.\d{3}|\d{3})\s+(100|200)\s+(5069\d{5})\s+(5069\d{5})', zeile)
        m += re.findall(r'(\d{3})\s+(\d\.\d{3}|\d{3})\s+(100|200)\s+(5065\d{5})\s+(5065\d{5})', zeile)
        # Reihenfolge im Text: links passiv belüftet, rechts geschlossen
        ms = sorted(m, key=lambda x: zeile.find(x[3]))
        for i, (b, tf, h, a, c) in enumerate(ms):
            out.append({'dok': 'it-rack', 'seite': 27, 'teil': f'Sockel H{h}', 'blenden': 'passiv belüftet' if i == 0 else 'geschlossen',
                        'breite': zahl(b), 'tiefe': zahl(tf), 'hoehe': zahl(h), 'bestellnr_ral7035': a, 'bestellnr_ral9005': c})
    return out

# ---------------------------------------------------------------- strukturierte Zubehörtabellen (Klasse A)
def zubehoer_struktur(rack):
    Z = []
    def add(**k):
        k.setdefault('dok', 'it-rack'); Z.append(k)
    t = rack
    # Dächer S. 24
    sec = None
    for zeile in t[24].splitlines():
        if 'Dach geschlossen IP54' in zeile: sec = 'Dach geschlossen IP54 (einteilig)'
        if 'Dach, 2-teilig' in zeile: sec = 'Dach 2-teilig mit Kabeleinführung und Lüftervorbereitung IP20'
        if 'Bürstenleisten für Dach' in zeile: sec = 'Bürstenleisten für Dach (VE 2)'
        m = re.search(r'(\d{3})\s+(\d\.\d{3}|\d{3})\s+(5\d{8})\s+(5\d{8})', zeile)
        if m and sec and sec.startswith('Dach'):
            add(seite=24, teil=sec, schrankbreite=zahl(m.group(1)), schranktiefe=zahl(m.group(2)), bestellnr_ral7035=m.group(3), bestellnr_ral9005=m.group(4))
        m = re.search(r'(\d{3})\s+(–|\d{3}|900 –1\.200)\s+(5077\d{5})', zeile)
        if m and sec and sec.startswith('Bürsten'):
            add(seite=24, teil=sec, schrankbreite=zahl(m.group(1)), schranktiefe=m.group(2), bestellnr=m.group(3))
    add(seite=24, teil='Distanzbolzen für Dach (VE 4, senkt Schutzart auf IP10)', bestellnr='506715000')
    # Türen S. 25
    sec = 'Tür geschlossen'
    for zeile in t[25].splitlines():
        if zeile.strip().startswith('Sichttüren') or 'Sichttüren' in zeile and 'Farben' in zeile: sec = 'Sichttür'
        if 'Passiv belüftete Türen' in zeile: sec = 'Tür passiv belüftet (Wabenlochung 81 %)'
        m = re.search(r'(\d{3})\s+(\d\.\d{3})\s+(\dteilig)\s+(5\d{8})\s+(5\d{8})', zeile)
        if m:
            add(seite=25, teil=sec, breite=zahl(m.group(1)), hoehe=zahl(m.group(2)), ausfuehrung=m.group(3), bestellnr_ral7035=m.group(4), bestellnr_ral9005=m.group(5))
        m = re.search(r'^\s*(\d\.\d{3})\s+(50600\d{4})\s*$', zeile)
        if m:
            add(seite=25, teil='Innenverriegelung für zweiteilige Türen', schrankhoehe=zahl(m.group(1)), bestellnr=m.group(2))
    # Trennwände S. 26
    for zeile in t[26].splitlines():
        m = re.search(r'(\d\.\d{3})\s+(\d\.\d{3}|\d{3})\s+(5\d{8})\s*$', zeile)
        if m:
            add(seite=26, teil='Trennwand (verzinkt 1,0 mm, je 6 Knock-outs Ø26 oben/unten)', schrankhoehe=zahl(m.group(1)), schranktiefe=zahl(m.group(2)), bestellnr=m.group(3))
    add(seite=26, teil='Innenverriegelung Seitenwand einteilig', bestellnr='506790800')
    add(seite=26, teil='Innenverriegelung Seitenwand vertikal geteilt', bestellnr='506790900')
    Z.extend(seitenwaende_is1(t[26]))
    Z.extend(sockel_is1(t[27]))
    for zeile in t[27].splitlines():
        m = re.search(r'(\d{3})\s+(\d\.\d{3}|\d{3})\s+(507\d{6})\s+(50\d{7})', zeile)
        if m:
            add(seite=27, teil='Bodenmodul', breite=zahl(m.group(1)), tiefe=zahl(m.group(2)), bestellnr_mit_kabeleinfuehrung=m.group(3), bestellnr_geschlossen=m.group(4))
    # Lochwinkel / Einbausätze S. 29
    for zeile in t[29].splitlines():
        m = re.search(r'(\d\.\d{3})\s+(\d\d)\s+(5067\d{5})', zeile)
        if m: add(seite=29, teil='19"-Lochwinkel IS-1 (2 Stück, 2,0 mm, verzinkt)', schrankhoehe=zahl(m.group(1)), he=zahl(m.group(2)), bestellnr=m.group(3))
        m = re.search(r'^\D*?(600|700|800)\s+(50\d254300)', zeile)
        if m: add(seite=29, teil='19"-Einbausatz', schrankbreite=zahl(m.group(1)), bestellnr=m.group(2))
    # C-Profil / Systemstreben / Systemprofil S. 31
    sec = None
    for zeile in t[31].splitlines():
        if 'C-Profilschienen' in zeile and 'So finden' not in zeile and 'und/oder' not in zeile: sec = 'C-Profilschiene IS-1 (2 Stück)'
        if zeile.strip().startswith('Systemstreben 75 mm'): sec = 'Systemstrebe 75 mm IS-1 (2 Stück)'
        if zeile.strip().startswith('Systemprofil'): sec = 'Systemprofil IS-1 (2 Stück)'
        m = re.search(r'\|?\s{2,}(\d\.\d{3}|\d{3})\s+(50[46]\d{6})\s*$', zeile)
        if m and sec:
            add(seite=31, teil=sec, mass=zahl(m.group(1)), mass_bedeutung='Schrankhöhe' if 'Systemprofil' in sec else 'Schrankbreite/-tiefe', bestellnr=m.group(2))
    # Kabelrinne S. 32
    for zeile in t[32].splitlines():
        m = re.search(r'(\d\.\d{3})\s+(100|150|200)\s+(5061\d{5}|5062\d{5})\s+(5061\d{5}|5062\d{5})', zeile)
        if m: add(seite=32, teil='Kabelrinne vertikal', schrankhoehe=zahl(m.group(1)), breite=zahl(m.group(2)), bestellnr_ral7035=m.group(3), bestellnr_ral9005=m.group(4))
    return Z

def px_zubehoer(dok, t, seite):
    out = []
    sec = None
    for zeile in t.splitlines():
        z = zeile.strip()
        for u in ('C-Profilschienen', 'Systemstreben 75 mm', 'Türen geschlossen', 'Sichttüren', 'Passiv belüftete Türen',
                  'Seiten- und Rückwände', 'Sockel', 'Bodenmodule', '482,6 mm (19")-Lochwinkel', 'Erdungsset'):
            if z.startswith(u) or ('| ' + u) in re.sub(r'\s{2,}', ' | ', z):
                sec = u
        for m in re.finditer(r'\b(70[1-5]) (\d{4}) (\d{2})\b', z):
            vor = z[:m.start()]
            f = [x for x in re.split(r'\s{2,}', vor.strip()) if x]
            nums = [x for x in f if re.fullmatch(r'(\d\.\d{3}|\d{3}|\d{1,2}|–|einteilig)', x)]
            out.append({'dok': dok, 'seite': seite, 'teil': sec, 'bestellnr': ''.join(m.groups()), 'bestellnr_gedruckt': m.group(0), 'werte': nums})
    return out

# ---------------------------------------------------------------- Fachboden-Kompatibilität (aus Seitenbild S. 74/75, Punkte im Text nicht lesbar)
FACHBODEN_KOMP = {
    'quelle': 'it-rack S. 74–75 (Seitenbild gesichtet), identisch it-netzwerk S. 26–27',
    'hinweis': '* = Einbau braucht eine weitere 19"-Ebene (zweite Lochwinkel, NT: 7100060…7100210)',
    'nt_vormontiert': {
        '6750000/6750050/6750500/6750550 (2 HE fest/Vollauszug, T 400)': 'Tiefe 500 und 600, alle HE (6–21)',
        '7750250/7750260 (1 HE fest, T 250)': 'alle 18 Boxen (Tiefe 400/500/600)',
        '6550400/6550450/6757500/6757550 (T 400, zweite Ebene nötig)': 'nur Tiefe 600, alle HE',
        '6550500/6550550/6550600/6550650/6758500/6758550/6760500/6760550/6796000/6796050': 'keine NT Box',
        '7963500/7963550 (Dokumentenschublade 1 HE)': 'keine NT Box',
        '7540500/7800015 (Dokumentenschublade 2 HE)': 'Tiefe 500 und 600, alle HE',
    },
    'nt_flatpack_3teilig_slimline': {
        '6750000/6750050/6750500/6750550/7750250/7750260': 'alle Flat-Pack (6–21 HE) und alle 3-teilig (6–18 HE); nicht Slimline',
        '7540500/7800015': 'alle Flat-Pack und alle 3-teilig; nicht Slimline',
        'übrige': 'keine',
    },
}

# ---------------------------------------------------------------- Maßtabellen
IS1_MASSE = {
    'quelle': 'it-rack S. 15 (Seitenbild geprüft)', 'klasse': 'A',
    'legende': {'A': 'Höhe außen', 'B': 'Höhe innen', 'C': 'Breite außen', 'D': 'Breite innen', 'E': 'Breite Abstand Stellfuß',
                'F': 'Tiefe außen', 'G': 'Tiefe innen', 'H': 'Tiefe Abstand Stellfuß'},
    'gestellbreite': [{'nenn': 300, 'C': 297, 'D': 210, 'E': 234.5}, {'nenn': 600, 'C': 597, 'D': 510, 'E': 534.5},
                      {'nenn': 700, 'C': 697, 'D': 610, 'E': 634.5}, {'nenn': 800, 'C': 797, 'D': 710, 'E': 734.5},
                      {'nenn': 1000, 'C': 997, 'D': 910, 'E': 934.5, 'nur_auf_anfrage': True}, {'nenn': 1200, 'C': 1197, 'D': 1110, 'E': 1134.5, 'nur_auf_anfrage': True}],
    'gestelltiefe': [{'nenn': 600, 'F': 597, 'G': 510, 'H': 534.5}, {'nenn': 800, 'F': 797, 'G': 710, 'H': 734.5},
                     {'nenn': 900, 'F': 897, 'G': 810, 'H': 834.5}, {'nenn': 1000, 'F': 997, 'G': 910, 'H': 934.5},
                     {'nenn': 1200, 'F': 1197, 'G': 1110, 'H': 1134.5}, {'nenn': 1400, 'F': 1397, 'G': 1310, 'H': 1334.5, 'nur_auf_anfrage': True}],
    'gestellhoehe_wie_gedruckt': [
        {'HE': '25', 'Nennmass': 1300, 'A': 600, 'B': 25}, {'HE': '34*', 'Nennmass': 2100, 'A': 800, 'B': 43},
        {'HE': '38', 'Nennmass': 2100, 'A': 900, 'B': 43}, {'HE': '43', 'Nennmass': 2100, 'A': 1000, 'B': 43},
        {'HE': '47', 'Nennmass': 2100, 'A': 1200, 'B': 43}, {'HE': '52*', 'Nennmass': 2100, 'A': 800, 'B': 43},
        {'HE': '56*', 'Nennmass': 2300, 'A': 1000, 'B': 43}],
    'gestellhoehe_bewertung': 'Tabelle im Original verschoben gedruckt (Spalten A/B enthalten offensichtlich Tiefen/HE-Werte einer anderen Tabelle). Nicht als Maß verwenden; Höhe außen A bleibt offen.',
    'zuschlaege': {'dach_ohne_schrauben': 4.5, 'dach_mit_schrauben': 10.5, 'stellfuesse_min': 16, 'je_seitenwand': 4.5, 'je_tuer': 6},
    'systemmerkmale': {'ausbauhoehe_max_he': 47, 'projekt_bis_he': 56, 'tiefe_max': 1400, 'tueroeffnung_freistehend_grad': 240,
                       'tueroeffnung_angereiht_grad': 180, 'statische_last_kg': 1800, 'rahmenabstand_vorne_mm': 112},
}
PX_MASSE = {
    'quelle': 'it-rack S. 53 (Zeichnung + Tabelle), it-netzwerk S. 9 (Ausgabe 2021)', 'klasse': 'A',
    'legende': {'NB': 'nutzbare Einbaubreite', 'NH': 'nutzbare Einbauhöhe', 'BF': 'Breite Abstand Stellfuß', 'TF': 'Tiefe Abstand Stellfuß',
                'LB': 'Länge Bürstenfeld im Dach (nur B 800)', '404': 'lichte Breite Sichtfenster Fronttür', '400': 'Länge seitliches Bürstenfeld im Dach'},
    'zeilen': [
        {'HE': 25, 'hoehe': 1210, 'breite': 600, 'tiefe': 600, 'NB': 491, 'NH': 1112.5, 'BF': 562.5, 'TF': 562.5, 'LB': None},
        {'HE': 25, 'hoehe': 1210, 'breite': 600, 'tiefe': 800, 'NB': 491, 'NH': 1112.5, 'BF': 562.5, 'TF': 762.5, 'LB': None},
        {'HE': 25, 'hoehe': 1210, 'breite': 600, 'tiefe': 1000, 'NB': 491, 'NH': 1112.5, 'BF': 562.5, 'TF': 962.5, 'LB': None},
        {'HE': 25, 'hoehe': 1210, 'breite': 800, 'tiefe': 600, 'NB': 691, 'NH': 1112.5, 'BF': 762.5, 'TF': 562.5, 'LB': 400},
        {'HE': 25, 'hoehe': 1210, 'breite': 800, 'tiefe': 800, 'NB': 691, 'NH': 1112.5, 'BF': 762.5, 'TF': 762.5, 'LB': 600},
        {'HE': 25, 'hoehe': 1210, 'breite': 800, 'tiefe': 1000, 'NB': 691, 'NH': 1112.5, 'BF': 762.5, 'TF': 962.5, 'LB': 600},
        {'HE': 34, 'hoehe': 1610, 'breite': 600, 'tiefe': 800, 'NB': 491, 'NH': 1512.5, 'BF': 562.5, 'TF': 762.5, 'LB': None},
        {'HE': 34, 'hoehe': 1610, 'breite': 800, 'tiefe': 800, 'NB': 691, 'NH': 1512.5, 'BF': 762.5, 'TF': 762.5, 'LB': 600},
        {'HE': 43, 'hoehe': 2010, 'breite': 600, 'tiefe': 600, 'NB': 491, 'NH': 1912.5, 'BF': 562.5, 'TF': 562.5, 'LB': None},
        {'HE': 43, 'hoehe': 2010, 'breite': 600, 'tiefe': 800, 'NB': 491, 'NH': 1912.5, 'BF': 562.5, 'TF': 762.5, 'LB': None},
        {'HE': 43, 'hoehe': 2010, 'breite': 600, 'tiefe': 1000, 'NB': 491, 'NH': 1912.5, 'BF': 562.5, 'TF': 962.5, 'LB': None},
        {'HE': 43, 'hoehe': 2010, 'breite': 800, 'tiefe': 600, 'NB': 691, 'NH': 1912.5, 'BF': 762.5, 'TF': 562.5, 'LB': 400},
        {'HE': 43, 'hoehe': 2010, 'breite': 800, 'tiefe': 800, 'NB': 691, 'NH': 1912.5, 'BF': 762.5, 'TF': 762.5, 'LB': 600},
        {'HE': 43, 'hoehe': 2010, 'breite': 800, 'tiefe': 1000, 'NB': 691, 'NH': 1912.5, 'BF': 762.5, 'TF': 962.5, 'LB': 600},
        {'HE': 43, 'hoehe': 2010, 'breite': 800, 'tiefe': 1200, 'NB': 691, 'NH': 1912.5, 'BF': 762.5, 'TF': 1162.5, 'LB': 600}],
    'netzwerk_2021_abweichung': 'it-netzwerk S. 9 druckt für Tiefe 800 „G 62,5“ (gemeint 762,5) und ordnet H (=LB) der Tiefe zu: T600→400, T800→600, T1000→600.',
}

def main():
    rack = seiten('it-rack'); netz = seiten('it-netzwerk')
    komplett = []
    for s in (17, 19, 21, 23):
        for r in is1_tabellen(rack[s], s):
            komplett.append(is1_pruefen(r))
    px = []
    for s in (55, 57, 59):
        px += px_tabellen('it-rack', rack[s], s)
    for s in (11, 13, 15):
        px += px_tabellen('it-netzwerk', netz[s], s)
    nt = []
    for s in (66, 68, 70, 72):
        nt += nt_tabellen('it-rack', rack[s], s)
    for s in (19, 21, 22, 23, 25):
        nt += nt_tabellen('it-netzwerk', netz[s], s)
    zub = zubehoer_struktur(rack)
    zub += px_zubehoer('it-rack', rack[60], 60) + px_zubehoer('it-rack', rack[61], 61)
    zub += px_zubehoer('it-netzwerk', netz[31], 31) + px_zubehoer('it-netzwerk', netz[32], 32)
    roh = alle_zeilen('it-rack') + alle_zeilen('it-netzwerk')

    index = collections.defaultdict(list)
    for r in roh:
        for n in r['bestellnummern']:
            index[n].append({'dok': r['dok'], 'seite': r['seite'], 'abschnitt': r['abschnitt_vermutet']})

    # Unterschiede zwischen den Ausgaben 2024 (it-rack) und 2021 (it-netzwerk) bei gleicher Nummer
    nr_rack = {n for n, v in index.items() if any(x['dok'] == 'it-rack' for x in v)}
    nr_netz = {n for n, v in index.items() if any(x['dok'] == 'it-netzwerk' for x in v)}

    abgleich = {}
    if VOR and os.path.isdir(VOR):
        rc = json.load(open(os.path.join(VOR, 'rack_configurations.json')))
        ac = json.load(open(os.path.join(VOR, 'accessory_configurations.json')))
        am = json.load(open(os.path.join(VOR, 'article_mentions.json')))
        vor_rack = {r['article'] for r in rc}
        vor_acc = {r['article'] for r in ac if r.get('source', {}).get('file') == 'IT_Rack_D.pdf'}
        vor_alle = set()
        for r in am:
            if r.get('source', {}).get('file') == 'IT_Rack_D.pdf':
                for n in nummern(r.get('original_line', '')):
                    vor_alle.add(n)
        for r in json.load(open(os.path.join(VOR, 'raw_table_rows.json'))):
            if r.get('source', {}).get('file') == 'IT_Rack_D.pdf':
                for c in r.get('cells', []):
                    for n in nummern(c or ''):
                        vor_alle.add(n)
        vor_alle |= vor_rack | vor_acc
        eigene = nr_rack
        komplett_nr = {r['bestellnr_ral7035'] for r in komplett} | {r['bestellnr_ral9005'] for r in komplett} | {r['bestellnr'] for r in px if r['dok'] == 'it-rack'}
        abgleich = {
            'vorarbeit': 'RACK_COOLING_DIGITAL_LIBRARY/data (rack_configurations, accessory_configurations, article_mentions, raw_table_rows; nur IT_Rack_D.pdf)',
            'nummern_vorarbeit_gesamt': len(vor_alle), 'nummern_hier_it_rack': len(eigene),
            'nur_hier': sorted(eigene - vor_alle), 'nur_vorarbeit': sorted(vor_alle - eigene),
            'komplettschraenke_vorarbeit': len(vor_rack), 'komplettschraenke_hier': len(komplett_nr),
            'komplettschraenke_nur_hier': sorted(komplett_nr - vor_rack), 'komplettschraenke_nur_vorarbeit': sorted(vor_rack - komplett_nr),
            'zubehoer_mit_modul_vorarbeit': len(vor_acc),
        }

    out = {
        'kennung': 'it-pdf-rack', 'erstellt': datetime.datetime.now().astimezone().isoformat(timespec='seconds'),
        'quellen': {'it-rack': 'IT_Rack_D.pdf (SCHÄFER IT-Systems Rack-Katalog, PDF erstellt 18.07.2024, Dr.-Nr. 0109/05.24)',
                    'it-netzwerk': 'IT_Netzwerk_D_06.12.2021.pdf (Katalog Netzwerktechnik, Dr.-Nr. 0132/12.21)'},
        'belegklasse': 'A (Katalogtabellen), Ausnahmen markiert',
        'is1_nomenklatur': {'quelle': 'it-rack S. 15', 'klasse': 'A', 'schema': 'B 5 [Schrankart] [Breite] [Höhe 2] [Tiefe 2] [Fronttür] [Rücktür] [Seitenwände] [Farbe]',
                            'codes': IS1, 'hinweis': 'Türcodes 4 und 6 (2-teilig mit Sicht/Perforation) erst ab Rackhöhe 2.000'},
        'px_nomenklatur': {'klasse': 'C', 'schema': 'B 7 [5 Netzwerk | 0 Server] [Breite] [Höhe 2] [Tiefe 2] [Fronttür] [Rücktür] [Seitenwände] [Anzahl 19"-Ebenen?]',
                           'herleitung': 'Katalog nennt „selbstsprechende Artikelnummern“ (S. 52), druckt das Schema aber nicht; Ziffern decken sich mit IS-1-Türcodes S. 15 und den Tabellen S. 55/57/59.'},
        'is1_gestellmasse': IS1_MASSE, 'px_masse': PX_MASSE,
        'komplettschraenke_is1': komplett, 'komplettschraenke_px': px, 'nt_gehaeuse_zeilen': nt,
        'zubehoer_strukturiert': zub, 'fachboden_kompatibilitaet_nt': FACHBODEN_KOMP,
        'alle_bestellzeilen_roh': roh,
        'bestellnummern_index': dict(sorted(index.items())),
        'ausgaben_vergleich': {'nur_2024_it_rack': sorted(nr_rack - nr_netz), 'nur_2021_it_netzwerk': sorted(nr_netz - nr_rack)},
        'abgleich_vorarbeit': abgleich,
        'statistik': {'komplettschraenke_is1_zeilen': len(komplett), 'is1_nummern': 2 * len(komplett), 'px_zeilen': len(px),
                      'nt_zeilen': len(nt), 'zubehoer_strukturiert': len(zub), 'bestellzeilen_roh': len(roh), 'bestellnummern_eindeutig': len(index),
                      'is1_zeilen_mit_pruefbefund': sum(1 for r in komplett if r['pruefung']),
                      'px_zeilen_mit_pruefbefund': sum(1 for r in px if r['pruefung'])},
    }
    ziel = os.path.join(PW, 'quellen', 'berichte', 'it-pdf-rack-tabellen.json')
    json.dump(out, open(ziel, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps(out['statistik'], ensure_ascii=False))
    for r in komplett:
        if r['pruefung']:
            print('IS1', r['seite'], r['bestellnr_ral7035'], r['pruefung'])
    for r in px:
        if r['pruefung']:
            print('PX', r['dok'], r['seite'], r['bestellnr'], r['pruefung'])
    print('abgleich', {k: (v if not isinstance(v, list) else len(v)) for k, v in abgleich.items()})

if __name__ == '__main__':
    main()
