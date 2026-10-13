# C – IT-Power, Monitoring, DCIM & Security (SCHÄFER IT-Systems, iQdata)

Stand der Recherche: 2026-09-28 (Datei wird fortlaufend ergänzt)
Legende: **[V]** = verifiziert aus Hersteller-Quelle (Datenblatt/Broschüre/Website), **[I]** = abgeleitet/inferiert (Begründung angegeben), **nicht gefunden** = keine Quelle gefunden.

---

## 0. Portfolio-Übersicht (iQdata-Systemlösung) [V]

Quelle: Broschüre „Power Distribution Units" IT_Power_D.pdf (Dr.-Nr. 0106/04.24), S. 4–5.

| Bereich | Produktgruppen |
|---|---|
| Power | Basic Rack PDUs, Smart Rack PDUs, USV-Systeme, Stromschienensysteme |
| Monitoring | Rack Monitoring Systeme, Room Monitoring Systeme, DCIM |
| Security | Brandfrüherkennung, Rack-Löschsysteme, Türschließsysteme |

PDU-Produktreihen: **iFlex Rack PDU** (Rechenzentrum/Edge, Basic → Managed) und **EasyNet Rack PDU** (Basic, Netzwerktechnik). Zusätzlich existiert ein englisches Datenblatt **„xFlex Rack PDU"** (Druck-Nr. 0221/04.25) – technisch eine Plattform mit Schleifenbauer-kompatiblem Kommunikationsmodul (siehe 1.3).

---

## 1. Rack PDUs

### 1.1 Leistungsmatrix iFlex vs. EasyNet [V]
Quelle: IT_Power_D.pdf S. 6

| Merkmal | iFlex Managed | iFlex Switched | iFlex Output Metered | iFlex Input Metered | iFlex Basic | EasyNet Basic |
|---|---|---|---|---|---|---|
| Profilmaße (H x T) | 65 mm (1,5 HE) x 52,6 mm | ← | ← | ← | ← | 44 mm (1 HE) x 47 mm |
| Display | ja | ja | ja | ja | – | – |
| Netzwerkschnittstelle | ja | ja | ja | ja | – | – |
| Messen Eingangsebene | ja | ja | ja | ja | – | – |
| Messen pro Gruppe | optional/ja* | * | * | * | – | – |
| Messen pro Ausgang | ja | – | ja | – | – | – |
| Schalten pro Ausgang | ja | ja | – | – | – | – |
| Differenzstrommessung Eingang | optional* | * | * | * | – | – |
| Überspannungsschutz | optional* | * | * | * | * | * |
| Sensor-Anschluss | ja | ja | ja | ja | – | – |
| Individualisierbar (Gravur, Farbe, Locking) | ja | ja | ja | ja | ja | – |
| Montage | Toolless-Mounting-Knöpfe auf der Rückseite zum Einhängen in SCHÄFER IS-1 Montagewinkel; feste Haltewinkel bei 19"-PDUs | | | | | Haltewinkel an Endkappen, in 90°-Schritten drehbar |

*Symbole (vorhanden/optional) im PDF sind Grafiken, per Text nicht unterscheidbar; laut Datenblatt iFlex: Gruppenmessung = optional (bei 3x63 A Standard), RCM = optional, ÜSS = optional.

---

### 1.2 iFlex Rack PDU (Basic / Input Metered / Output Metered / Switched / Managed)

#### Überblick [V]
Modulare, in Betzdorf/Region gefertigte PDU aus Aluminiumprofil; 1- und 3-phasig bis max. 3 x 63 A (≈ 44 kVA); Klassen Basic, Input Metered („I"), Output Metered („O"), Switched („S"), Managed („M"). Smart-Varianten optional mit RCM Typ B. Bis zu 50 PDUs (Datenblatt 05.25) bzw. bis zu 100 PDUs (Broschüre 04.24) über eine IP-Adresse (Ring-Bus / Bridge-Modus).

#### Technische Daten (Datenblatt IT_Datenblatt_iFlex-PDU_D.pdf, Druck-Nr. 0087/05.25) [V]
| Parameter | Wert |
|---|---|
| Gehäuse | robustes 1,5 mm Aluminium-Profil, eloxiert |
| Breite / Tiefe | 65 mm / 52,5 mm (Broschüre: 52,6 mm) |
| Länge | variantenabhängig (Tabellen unten), 19"-Versionen 440 mm |
| Standardfarbe | RAL 9005 (Tiefschwarz) |
| Farboptionen | Schwarz, Grün, Orange, Blau, Rot, Gelb (weitere auf Anfrage) |
| Individualisierung | Lasergravur, individuelle Outlet-Anzahl (mit/ohne Locking), Position Ausgänge/Kommunikationsboard, Logo |
| Eigenverbrauch | < 3 W (Smart), ≈ 0 W (Basic) |
| PDUs pro IP (Ring-Bus) | bis 50 (Datenblatt 05.25); Broschüre 04.24: bis 100 |
| Eingangsstecker | CEE 7/4 (Schuko), IEC 320 C14/C20, IEC 60309 1ph/N/PE 6h, IEC 60309 3ph/N/PE 6h, Aderendhülsen (weitere a. A.) |
| Kabellänge | Standard 3 m |
| Kabeleinführung | oben, unten, hinten, vorne (Stirnseite, Rückseite, Seite der Ausgänge; auch Hardwired) |
| Nennströme | 16 A; 32 A (Portfolio bis 3 x 63 A) |
| Anschlusskabel | H05VV-F3G 2,5 mm² (16 A 1ph), H05VV-F5G 2,5 mm² (16 A 3ph), H05VV-F3G 6,0 mm² (32 A 1ph), H05VV-F5G 6,0 mm² (32 A 3ph), je 3 m; halogenfrei |
| Ausgangstypen | CEE 7/3 (Schuko), IEC 320 C13/C19, IEC 60309 1ph/3ph 6h, GST18, länderspezifisch (CH, UK, FR) |
| Auszugschutz | IEC LOCK®; kompatibel zu SecureLock®-Kabeln; Broschüre nennt auch P-LOCK |
| Schalten | Bistabile Relais, Schnellschaltfunktion, Einschaltverzögerung, n-ZVS (Near-Zero-Voltage-Switching) |
| Display | LCD mit Backlight, Ausrichtung 0/90/180/270°, Alarm-Signalisierung, Netzwerk-/Systemstatus-Anzeige (nur Smart) |
| Ethernet | 10/100 Mbit/s |
| Protokolle | IPv4, IPv6, DHCP, DNS, HTTP, HTTPS, SSL, SNMPv1/v2/v3, SNMP-Trap, Modbus TCP, IPAPI |
| Sicherheit | RSA, ECC, private keys; IP-Filter; DHCP mit Fallback |
| Verbindungsmodi | Ethernet, Bridge (1 Netzwerkanschluss für max. 100 PDUs), Hybrid, Colocation |
| Bootzeit | < 5 s (RTOS) |
| Messwerte | kWh gesamt/teil, VA, W, PF (%), True-RMS A mit Spitzenregistrierung, V mit Tiefpunktregistrierung, N-Leiter-Messung |
| Genauigkeit | ± 1 % (V, A) nach EN 50470-3 Klasse B, EN 62053-21 Klasse 1 |
| RCM (optional) | RCM Typ B mit Selbsttest (keine Unterbrechung bei DGUV-V3-Prüfung) |
| Sensor-Port | RJ12 (Temp./Feuchte-Kombisensor ODER 2 potentialfreie Digitaleingänge) |
| Sicherungen | LS-Schalter therm.-magn. / hydr.-magn.; thermischer Überlastschalter (rückstellbar per Taste); Schmelzsicherung (Glas, D-Fuse/DIAZED) hot-swap; 32-A-PDUs standardmäßig mit 16-A-thermischen Überlastschaltern pro Gruppe |
| Überspannungsschutz (opt.) | Typ 3 (DIN EN 61643-11), hot-swappable, 1-/3-ph. Module; UOC 6 kV (1ph) / 16 kV total (3ph); UP L/N-PE < 1,5 kV, L-N < 1,25 kV (1ph) / < 1 kV (3ph); UC 255 V AC; IL 32 A; Anzeige grün/rot; Fernmeldekontakt intern auf Controller |
| Umgebung | 0–60 °C; max. 2.000 m; IP20 |
| Normen | CE: 2014/35/EU, 2014/30/EU, 2011/65/EU; LVD EN 62368-1:2014; EMV EN/IEC 55032:2015, EN/IEC 55035:2017 |
| Lieferumfang | PDU, Bedienungsanleitung; Befestigungswinkel separat |

#### Variantentabelle iFlex Smart Rack PDU (Standardportfolio, Farbe BK) [V]
Quelle: IT_Power_D.pdf S. 24. Spalten: Typ | Spannung | Strom | Stecker | Sicherungen | C13 | C19 | Länge mm | Bestell-Nr. „19"" = 440 mm horizontaler Einbau.
Klassen-Kürzel: I = Input Metered (Eingangsmessung), S = Switched (Eingangsmessung + schaltbar), M = Managed (Eingangs- + Ausgangsmessung + schaltbar), O = Output Metered (Eingangs- + Ausgangsmessung).

| Typ | U | I | Stecker | Sicherungen | C13 | C19 | Länge (mm) | Bestell-Nr. |
|---|---|---|---|---|---|---|---|---|
| I-S-PDU I1-16/12-0-02_BK | 230 V | 16 A | IEC60320 C20 | – | 12 | – | 440 (19") | 7860200 |
| I-S-PDU I1-16/18-4-02_BK | 230 V | 16 A | IEC60320 C20 | – | 18 | 4 | 850 | 7860202 |
| I-S-PDU I1-32/24-4-0T_C_BK | 230 V | 32 A | IEC60309 1ph/N/PE 6h | 2 x 16 A | 24 | 4 | 1.045 | 7860204 |
| I-S-PDU I3-16/36-6-0C_BK | 230/400 V | 3x16 A | IEC60309 3ph/N/PE 6h | – | 36 | 6 | 1.380 | 7860206 |
| I-S-PDU I3-32/36-12-0T_C_BK | 230/400 V | 3x32 A | IEC60309 3ph/N/PE 6h | 6 x 16 A | 36 | 12 | 1.765 | 7860208 |
| I-S-PDU S1-16/12-0-02_BK | 230 V | 16 A | IEC60320 C20 | – | 12 | – | 440 (19") | 7860210 |
| I-S-PDU S1-16/16-2-02_BK | 230 V | 16 A | IEC60320 C20 | – | 16 | 2 | 1.035 | 7860212 |
| I-S-PDU S1-32/20-4-0T_C_BK | 230 V | 32 A | IEC60309 1ph/N/PE 6h | 2 x 16 A | 20 | 4 | 1.335 | 7860214 |
| I-S-PDU S3-16/24-6-0C_BK | 230/400 V | 3x16 A | IEC60309 3ph/N/PE 6h | – | 24 | 6 | 1.565 | 7860216 |
| I-S-PDU S3-32/24-6-0T_C_BK | 230/400 V | 3x32 A | IEC60309 3ph/N/PE 6h | 6 x 16 A | 24 | 6 | 1.745 | 7860218 |
| I-S-PDU M1-16/12-0-02_BK | 230 V | 16 A | IEC60320 C20 | – | 12 | – | 440 (19") | 7860220 |
| I-S-PDU M1-16/16-2-02_BK | 230 V | 16 A | IEC60320 C20 | – | 16 | 2 | 1.020 | 7860222 |
| I-S-PDU M1-32/20-4-0T_C_BK | 230 V | 32 A | IEC60309 1ph/N/PE 6h | 2 x 16 A | 20 | 4 | 1.335 | 7860224 |
| I-S-PDU M3-16/24-6-0C_BK | 230/400 V | 3x16 A | IEC60309 3ph/N/PE 6h | – | 24 | 6 | 1.565 | 7860226 |
| I-S-PDU M3-32/24-6-0T_C_BK | 230/400 V | 3x32 A | IEC60309 3ph/N/PE 6h | 6 x 16 A | 24 | 6 | 1.745 | 7860228 |
| I-S-PDU O1-16/12-0-02_BK | 230 V | 16 A | IEC60320 C20 | – | 12 | – | 440 (19") | 7860230 |
| I-S-PDU O1-16/16-2-02_BK | 230 V | 16 A | IEC60320 C20 | – | 16 | 2 | 870 | 7860232 |
| I-S-PDU O1-32/20-4-0T_C_BK | 230 V | 32 A | IEC60309 1ph/N/PE 6h | 2 x 16 A | 20 | 4 | 1.135 | 7860234 |
| I-S-PDU O3-16/24-6-0C_BK | 230/400 V | 3x16 A | IEC60309 3ph/N/PE 6h | – | 24 | 6 | 1.315 | 7860236 |
| I-S-PDU O3-32/24-6-0T_C_BK | 230/400 V | 3x32 A | IEC60309 3ph/N/PE 6h | 6 x 16 A | 24 | 6 | 1.495 | 7860238 |

Hinweis: Bei den 19"-Versionen (440 mm) ist in der Spalte „Doppelte Tiefe" ein Häkchen gesetzt [V: Häkchen-Glyph im PDF] → 19"-Smart-PDU hat doppelte Profiltiefe (≈105 mm, vgl. xFlex-Datenblatt „Chassis depth 52.5 / 105 mm") [I].

#### Variantentabelle iFlex Smart Rack PDU inkl. RCM [V]
Quelle: IT_Power_D.pdf S. 25 (Längen i. d. R. +50 mm gegenüber Nicht-RCM)

| Typ | U | I | Stecker | Sicherungen | C13 | C19 | Länge (mm) | Bestell-Nr. |
|---|---|---|---|---|---|---|---|---|
| I-S-PDU I1-16/12-0-0RCM_2_BK | 230 V | 16 A | C20 | – | 12 | – | 440 (19") | 7860300 |
| I-S-PDU I1-16/18-4-0RCM_2_BK | 230 V | 16 A | C20 | – | 18 | 4 | 900 | 7860302 |
| I-S-PDU I1-32/24-4-0T_RCM_C_BK | 230 V | 32 A | 60309 1ph 6h | 2x16 A | 24 | 4 | 1.095 | 7860304 |
| I-S-PDU I3-16/36-6-0RCM_C_BK | 230/400 V | 3x16 A | 60309 3ph 6h | – | 36 | 6 | 1.430 | 7860306 |
| I-S-PDU I3-32/36-12-0T_RCM_C_BK | 230/400 V | 3x32 A | 60309 3ph 6h | 6x16 A | 36 | 12 | 1.815 | 7860308 |
| I-S-PDU S1-16/12-0-0RCM_2_BK | 230 V | 16 A | C20 | – | 12 | – | 440 (19") | 7860310 |
| I-S-PDU S1-16/16-2-0RCM_2_BK | 230 V | 16 A | C20 | – | 16 | 2 | 1.085 | 7860312 |
| I-S-PDU S1-32/20-4-0T_RCM_C_BK | 230 V | 32 A | 60309 1ph 6h | 2x16 A | 20 | 4 | 1.385 | 7860314 |
| I-S-PDU S3-16/24-6-0RCM_C_BK | 230/400 V | 3x16 A | 60309 3ph 6h | – | 24 | 6 | 1.615 | 7860316 |
| I-S-PDU S3-32/24-6-0T_RCM_C_BK | 230/400 V | 3x32 A | 60309 3ph 6h | 6x16 A | 24 | 6 | 1.795 | 7860318 |
| I-S-PDU M1-16/12-0-0RCM_2_BK | 230 V | 16 A | C20 | – | 12 | – | 440 (19") | 7860320 |
| I-S-PDU M1-16/16-2-0RCM_2_BK | 230 V | 16 A | C20 | – | 16 | 2 | 1.070 | 7860322 |
| I-S-PDU M1-32/20-4-0T_RCM_C_BK | 230 V | 32 A | 60309 1ph 6h | 2x16 A | 20 | 4 | 1.385 | 7860324 |
| I-S-PDU M3-16/24-6-0RCM_C_BK | 230/400 V | 3x16 A | 60309 3ph 6h | – | 24 | 6 | 1.615 | 7860326 |
| I-S-PDU M3-32/24-6-0T_RCM_C_BK | 230/400 V | 3x32 A | 60309 3ph 6h | 6x16 A | 24 | 6 | 1.795 | 7860328 |
| I-S-PDU O1-16/12-0-0RCM_2_BK | 230 V | 16 A | C20 | – | 12 | – | 440 (19") | 7860330 |
| I-S-PDU O1-16/16-2-0RCM_2_BK | 230 V | 16 A | C20 | – | 16 | 2 | 920 | 7860332 |
| I-S-PDU O1-32/20-4-0T_RCM_C_BK | 230 V | 32 A | 60309 1ph 6h | 2x16 A | 20 | 4 | 1.185 | 7860334 |
| I-S-PDU O3-16/24-6-0RCM_C_BK | 230/400 V | 3x16 A | 60309 3ph 6h | – | 24 | 6 | 1.365 | 7860336 |
| I-S-PDU O3-32/24-6-0T_RCM_C_BK | 230/400 V | 3x32 A | 60309 3ph 6h | 6x16 A | 24 | 6 | 1.545 | 7860338 |

#### Variantentabelle iFlex Basic Rack PDU [V]
Quelle: IT_Power_D.pdf S. 27. Spalten C13 / C19 / CEE7/3 (Schuko).

| Typ | U | I | Stecker | Sicherungen | C13 | C19 | Schuko | Länge (mm) | Bestell-Nr. |
|---|---|---|---|---|---|---|---|---|---|
| I-B-PDU 1-16/24-3-0C_BK | 230 V | 16 A | 60309 1ph 6h | – | 24 | 3 | – | 805 | 7860100 |
| I-B-PDU 1-16/12-0-4C_BK | 230 V | 16 A | 60309 1ph 6h | – | 12 | – | 4 | 600 | 7860102 |
| I-B-PDU 3-16/18-3-0C_BK | 230/400 V | 3x16 A | 60309 3ph 6h | – | 18 | 3 | – | 700 | 7860106 |
| I-B-PDU 3-16/18-0-3C_BK | 230/400 V | 3x16 A | 60309 3ph 6h | – | 18 | – | 3 | 745 | 7860108 |
| I-B-PDU 3-16/0-0-15C_BK | 230/400 V | 3x16 A | 60309 3ph 6h | – | – | – | 15 | 900 | 7860110 |
| I-B-PDU 3-16/36-6-0C_BK | 230/400 V | 3x16 A | 60309 3ph 6h | – | 36 | 6 | – | 1.250 | 7860112 |
| I-B-PDU 3-16/36-6-6C_BK | 230/400 V | 3x16 A | 60309 3ph 6h | – | 36 | 6 | 6 | 1.550 | 7860114 |
| I-B-PDU 1-32/24-4-0T_C_BK | 230 V | 32 A | 60309 1ph 6h | 2x16 A | 24 | 4 | – | 910 | 7860116 |
| I-B-PDU 3-32/0-6-0T_C_BK | 230/400 V | 3x32 A | 60309 3ph 6h | 6x16 A | – | 6 | – | 535 | 7860118 |
| I-B-PDU 3-32/18-0-6T_C_BK | 230/400 V | 3x32 A | 60309 3ph 6h | 6x16 A | 18 | – | 6 | 1.100 | 7860120 |
| I-B-PDU 3-32/0-0-24T_C_BK | 230/400 V | 3x32 A | 60309 3ph 6h | 6x16 A | – | – | 24 | 1.530 | 7860122 |
| I-B-PDU 3-32/36-6-0T_C_BK | 230/400 V | 3x32 A | 60309 3ph 6h | 6x16 A | 36 | 6 | – | 1.425 | 7860124 |
| I-B-PDU 3-32/18-6-6T_C_BK | 230/400 V | 3x32 A | 60309 3ph 6h | 6x16 A | 18 | 6 | 6 | 1.305 | 7860126 |

Typenschlüssel [I, aus Tabellen abgeleitet]: `I-S-PDU <Klasse><Phasen>-<A>/<C13>-<C19>-<Schuko><Suffix>_<Farbe>`; `I-B` = iFlex Basic, `I-S` = iFlex Smart; Suffix `T` = thermische Überlastschalter, `C` = CEE-Stecker (IEC 60309), `2` = C20-Stecker, `RCM` = Differenzstrommodul; `_BK` = schwarz.

#### Zubehör iFlex [V]
| Bezeichnung | Bestell-Nr. | Details |
|---|---|---|
| iQdata Temp.-/Feuchtesensor für Smart PDU | 7869999 | RJ12-Anschluss; Temp. −40…125 °C, ±0,3 °C, 5 s, Drift < 0,02 °C/a; Feuchte 0–100 % rF, ±2 % typ./±3 % max. (20–80 %), 8 s, Drift < 0,25 %/a; Kabel 2,5 m; Befestigung am Schrankrahmen |
| Digitaleingang (Kabel) | – | 2 potentialfreie Kontakte an RJ12 (Standardkabel, PDU-Seite RJ12, andere Seite offen) |
| IS-1 Montageset Smart PDU 1 | 7782740 | Winkel für 1 vertikale PDU (2 Winkel oben/unten), Einhängen an Kunststoff-Montageknöpfen auf der Rückseite |
| IS-1 Montageset Smart PDU 2 | 7782840 | Winkel für 2 parallele PDUs |
| Inline-Meter-Module | – | Zwischen Einspeisung und Basic-PDU; 2 Ausführungen: (1) liegend/vertikal (Kabel seitlich), (2) 19"-Einbau (Kabel Rückseite); für 1ph 16/32 A, 3ph 16/32 A |

#### 3D-/Visuelle Details iFlex [V = aus Herstellerbild gesehen / I = abgeleitet]
Bildquellen: Broschüre IT_Power_D.pdf S. 20–21 (blaue iFlex mit nummerierten Individualisierungs-Punkten), Website-Produktbild `iFlex-PDU.png`.
- **Profil**: 65 mm (Front, Outlet-Seite) x 52,6 mm Tiefe, eloxiertes Alu, glatte seidenmatte Oberfläche, Kanten leicht gerundet; Standard RAL 9005 schwarz; auf Produktbild in **Blau, Rot, Gelb, Anthrazit/Dunkelgrau** gezeigt [V]. Laserbeschriftung erscheint hell/weiß auf farbigem Eloxal [V].
- **Endkappen**: silber/hellgrau (Alu natur), rechteckig; Einspeisekabel über schwarze **Kabelverschraubung (PG/M-Gland, groß, ca. Ø 30–35 mm [I])** an der Stirnseite; 19"-Varianten mit silbernem Haltewinkel mit 2 Langlöchern an der Endkappe [V].
- **Outlet-Layout**: Outlets einreihig entlang der 65-mm-Front, **schwarze** Buchsen (Schuko schwarz, C19 schwarz, C13 als Doppelblock schwarz); pro Sicherungsgruppe von einem **lasergravierten Rahmen** (dünne helle Linie) eingefasst, Gruppenlabel hochkant am Gruppenende, z. B. „B1 L1", „B2 L2" (Branch/Phase) [V]. Über jedem Outlet die Outlet-Nummer, darunter die Nennstrombelastung („10A"/„16A") graviert [V]. Beispielgruppe in Broschüre: Schuko – C19 – 2x C13 [V].
- **Gruppenschutz**: runde schwarze Rückstelltaste des thermischen Überlastschalters, mittig zwischen Gruppen, Gravur „B1 / L1 / 16A" daneben [V: Website-Bild xFlex/iFlex]. Alternativ Hutschienen-LS (weiß/blau) direkt im Profil (dunkelgraue PDU im Produktbild) [V].
- **Controller-Feld (Smart)**: rechteckig gravierter Rahmen mit (von links) 2 quadratischen Scroll-Tasten übereinander, **LCD (blau hinterleuchtet, ca. 50 x 25 mm [I])**, rechts daneben 3 **schwarze** RJ-Buchsen übereinander (oben „Sensor" RJ12, dann „Databus IN" / „OUT"), rechts daneben **silberne** Ethernet-RJ45 mit Link-LED (orange „lnk"), darunter USB-A (G3) [V]. Links vom Controller Typenschild-Gravur (CE, WEEE-Symbol, Warn-Dreieck, Text „Made in the Netherlands") [V: Zoom Broschüre S. 21].
- **Überspannungsschutz**: **rotes** Dehn-Steckmodul (hot-swap, ca. 18 x 45 mm Frontfläche [I]) mit weißem Etikett, sitzt nahe Controller [V].
- **RCM-Varianten**: Gravur „Residual Current Sensor"; großes „A"/„B"-Feed-Kennzeichen als Gravur möglich (rote PDU zeigt großes „A") [V].
- **Rückseite**: Kunststoff-Montageknöpfe (Einhängen in IS-1-Montagewinkel 7782740/7782840) [V]; Montagewinkel = verzinktes L-Blech mit Schlüsselloch-Langloch (Foto S. 39) [V].
- **SCHÄFER-Logo**: Wortmarke „SCHÄFER IT-SYSTEMS" + Logo-Signet, hochkant nahe Einspeiseende graviert [V].

---

### 1.3 xFlex Rack PDU (Datenblatt EN, Print no. 0221/04.25) [V]

Quelle: https://www.schaefer-it-systems.com/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Power/IT_Datenblatt-xFlex-PDU-EN.pdf

#### Klassen
| Klasse | Funktion |
|---|---|
| Basic | keine Messung |
| Input Metered | Messung pro Phase, optional pro Sicherung (Ausgangsgruppe) |
| Output Metered | pro Phase + pro Ausgang, optional pro Sicherung |
| Switched | pro Phase, Schalten pro Ausgang, optional pro Sicherung |
| Managed | pro Phase, Messung + Schalten pro Ausgang, optional pro Sicherung |
| Inline Meter | Messung für bestehende Basic-PDUs |

#### Technische Daten
| Parameter | Wert |
|---|---|
| Eingangsspannung | 230 VAC (1ph); 230/400 VAC (3ph) |
| Eingangsstrom | 10 / 16 / 32 / 63 A |
| Leistung | 1ph 16 A 3,7 kVA; 1ph 32 A 7,4 kVA; 3ph 16 A 11,1 kVA; 3ph 32 A 22,2 kVA; 3ph 63 A 43,6 kVA |
| Frequenz | 50/60 Hz |
| Kabellänge | 0,5–25 m (Standard 3 m); LSZH |
| Kabelquerschnitt | 1ph 16 A 3G2,5; 1ph 32 A 3G6; 3ph 16 A 5G2,5; 3ph 32 A 5G6; 3ph 63 A 5G10 |
| Eingangsposition | oben, unten, vorn, hinten |
| Stecker 1ph 16 A | IEC 60309 1P+N+PE 6h, CEE 7/3, C14, C20, BS 1363, Wieland GST18i3, T13, T23, Klemme, Phoenix QPD |
| Stecker 1ph 32 A | IEC 60309 1P+N+PE 6h, Klemme, Phoenix QPD |
| Stecker 3ph 16 A | IEC 60309 3P+N+PE 6h, Wieland GST18i5, Klemme, Phoenix QPD |
| Stecker 3ph 32 A | IEC 60309 3P+N+PE 6h, Klemme, Phoenix QPD |
| Stecker 3ph 63 A | IEC 60309 3P+N+PE 6h |
| Gehäuselänge | min. 209 mm bis max. 2.400 mm |
| Gehäusebreite | 65 mm |
| Gehäusetiefe | 52,5 mm / 105 mm |
| Gehäuse | eloxiertes Aluminium mit Lasergravur (optional Logo, Feed-Kennzeichnung, Artikel-Nr.) |
| Montage | vertikal 0 HE / horizontal 1,5 HE; herstellerunabhängig |
| Farben | Schwarz, Rot, Blau, Grün, Gelb, Orange, Silber |
| Ausgänge | IEC Lock C13, C19, Kombi (C13/C15/C19/C21); IEC 320 C13, C19, CEE 7/3 (Schuko), CEE 7/5 (UTE), BS 1363, GST18i3, T13, T23, IEC 60309 16 A 1P+N+PE; Exit-Lead mit IEC 60309 1P/3P |
| Max. Ausgänge | Basic & Metered bis 108; Monitored/Switched/Managed bis 60 |
| Schutzorgane | thermisch, hydraulisch-magnetisch, MCB oder Schmelzsicherung |
| Überspannungsschutz | Dehn Typ 3, hot-swappable |
| Kommunikationsmodul | 25 x 55 x 135 mm; ESD-sicher, werkzeuglos hot-swappable (3 Typen); NFC-Display via Smartphone-App „Rack PDU Display"; LED-Ring-Statuslicht; unterstützt 32 Sensoren |
| Gateway-Modul (xFlex insight) | 1x 1-Gbps-Ethernet RJ45, 2x Databus RJ45, 2x USB-A (2. Ethernet via USB) |
| Controller-Modul (embedded) | wie Gateway (1 GbE RJ45, 2 Databus RJ45, 2 USB-A) |
| Daisy-Chain-Modul | 2x Databus RJ45, 2x USB-A; Ring zu Gateway/Controller |
| Protokolle | HTTP/HTTPS, REST API, Modbus/TCP, SNMP v1/v2c/v3 + Traps, IPv4/IPv6, SMTP, Syslog, CLI, Export MS SQL/MySQL/MariaDB |
| Security | Rollen/Rechte, AD, LDAP/S, AES bis 256 bit, Secure Boot, SSH, TLS 1.3, HTTPS |
| Messwerte | V, V-Dip/Peak, A, A-Peak, N-Strom, W, VA, VAr, Wh, VAh, Fehlerstrom mA, THD %, Crest-Faktor, Hz, PF |
| RCM | optional RCM Typ B (AC + DC mA) |
| Genauigkeit | ± 0,5 % (Eingang, Zweige, Ausgänge) |
| Schalten | Einschaltsequenz mit Delays, Last-known-state, Gruppenschalten, bistabile Relais, N-ZVS |
| Performance | xFlex insight: 10.000 PDUs, 100 Ringe, 100 PDUs/Ring, 1 s Refresh; Controller embedded: 100 PDUs, 1 Ring, 5 s Refresh; unterstützt Schleifenbauer Gen. 2/3 (nur insight) |
| Umgebung | −5…60 °C; 5–95 % rF |
| Verpackung | max. 2 Stk./Karton; 12 x 32 cm x (PDU-Länge + 20 cm) |
| Normen | EN 55032, EN 55035, EN 61000-3-2/-3-3; RoHS, LVD, EMV; ISO 9001:2015 |

AdaptiveSensors (xFlex): Temperatur; Temperatur+Feuchte; 2 Digitaleingänge; 4 Digitaleingänge + 2 Ausgänge (potentialfrei oder DC). Erster Sensor per USB am Kommunikationsmodul, weitere per RJ45-Daisy-Chain; max. 16 Sensoren je USB-Port (32 gesamt). Status-LED grün/rot, USB-Kabel mit Schraubverriegelung.

[I] Die xFlex-Merkmale (Gateway/Controller/Daisy-Chain-Modul, NFC-App, Databus, „Supports Schleifenbauer generation 2 and 3", AdaptiveSensors) entsprechen der Schleifenbauer-„hPDU"-Plattform → xFlex ist sehr wahrscheinlich ein OEM/Partnerprodukt auf Schleifenbauer-Basis. Stützend [V]: Quickstart Guide xFlex trägt den Vermerk „Made in the Netherlands"; Controller-Hostname „Pdu5-<Seriennummer>.local".

Ergänzungen aus DE-Datenblatt / Flyer (Dr.-Nr. 0171/11.24) / Quickstart / Website [V]:
- **Montage**: „Werkzeuglose Montage durch Kunststoffknöpfe auf der Rückseite; Kompatibilität mit SCHÄFER Racks durch passenden Knopfabstand" (Knopfabstand-Maß: **nicht gefunden**).
- Intelligenz „extern verlagert": Kommunikationskarte hot-swappable (werkzeuglos, ESD-safe). Zwei Architekturen: **Option 1** Gateway-Modul + Daisy-Chain-Module + xFlex Insight Software (proprietäres verschlüsseltes Protokoll zwischen PDUs/Insight); **Option 2** Controller-Modul + Daisy-Chain-Module, Embedded-Webanwendung („Insight Lite"). Daisy Chain bis 100 PDUs.
- **xFlex Insight** im Lieferumfang; als VMware-OVA (vSphere/ESXi ≥ 4.1; 2 vCPU, 4 GB RAM, 32–48 GB Disk); Autoscan, Massen-Firmware; PUE-Berechnung.
- **Remote Display**: kein eingebautes Display – NFC-App „Rack PDU Display" (iOS/Android), nur lesend.
- Statische Fallback-IP Gateway 169.254.1.10.
- Weitere Features laut Flyer: N-Leiterüberwachung, 60 °C, RCM Typ B, Überspannungsmodule, bistabile Relais, **Quad-Stecker** (Quad-Outlet).
- Website: „Jetzt PDU konfigurieren" → https://www.schaefer-it-systems.de/de/pdu-konfigurator/ (eingebettetes Smartsheet-Formular, Optionen nicht ausgelesen).

#### 3D-/Visuelle Details xFlex [V aus Website-Bild `csm_SCHAEFER_IT_Systems_PDU_Sensoren_*.jpg`]
- Profil wie iFlex (65 mm, blau im Bild), ohne eingebautes Display.
- **Kommunikationsmodul** (25 x 55 x 135 mm) auf der Front aufgesetzt: dunkelgrau/schwarzes Kunststoffgehäuse mit **umlaufendem grünem LED-Leuchtring** an der Kante; oben 2x RJ45 („DATABUS"), 1x RJ45 „ETHERNET", 2x USB-A (Sensor-USB); mittig NFC-Symbol (Wellen) für App-Scan; unten Entriege­lungs-/Auswurfsymbol (werkzeuglos hot-swap).
- Unterhalb: Gruppenschalter rund schwarz mit Gravur „B1 / L1 / 16A"; Quad-/C19-Buchsen schwarz.
- AdaptiveSensor im Bild: schwarzes Kästchen mit Lüftungsschlitzen, am Rack-Profil verschraubt, per USB-Kabel mit Modul verbunden.

#### Quad-Outlet (xFlex) [V]
Quelle: IT_Flyer_Quad-Outlet_D.pdf (Dr.-Nr. 0168/11.24)
- „Four in one": eine Buchse nimmt die Gerätestecker **C14, C16, C20 und C22** auf (d. h. Buchsentypen C13, C15, C19, C21 in einem).
- IEC-Lock-Verriegelung im Standard, funktioniert mit jedem Standardkabel; Entriegeln per Druck auf eine Taste; „Erprobtes System eines namhaften Herstellers" [I: IEC Lock / Kombi-Outlet – im xFlex-Datenblatt als „IEC Lock … Kombi (C13/C15/C19/C21)" geführt].
- Visuell [I]: Kombi-Buchse hat die Außenkontur einer C19-Buchse (rechteckig) mit integrierter C13-Kontur; Entriegelungstaste neben der Buchse. Exakte Maße: **nicht gefunden**.

#### AdaptiveSensors (für xFlex) [V]
Quellen: IT_Flyer_Adaptive_Sensoren_D.pdf (Dr.-Nr. 0177/04.25), IT_Manual_AdaptiveSensors_DE.pdf (Stand 20.05.2026)

| Typ | Bestell-Nr. | Funktion | Messbereich / Genauigkeit | E/A | Max. Sensoren je PDU-USB-Port |
|---|---|---|---|---|---|
| AdaptiveSensors Temp | B7869996 | Temperatur | 0–70 °C, ±1 % | – | 16 |
| AdaptiveSensors Temp/Hum | B7869994 | Temperatur + Feuchte | 0–70 °C ±1 %; 0–100 % rF ±5 % (Manual: 20–85 % rF) | – | 16 |
| AdaptiveSensors 2 Input | B7869992 | 2 digitale Eingänge (Türkontakt/Status) | – | 2/– (Push-in-Federklemme 0,5 mm²) | 16 |
| AdaptiveSensors 4 Input / 2 Output | B7869990 | 4 DI + 2 Ausgänge (potentialfrei oder Türgriff-Ansteuerung mit ext. 12-V-Netzteil) | – | 4/2 (Push-in 0,5 mm²) | 5 |
Gemeinsam: **Maße 75 x 35 x 24,5 mm (L x B x H)**, Gewicht 30 g, Versorgung über Sensorbus der PDU, Eingang **USB-C** (primärer Sensor zur PDU, USB-A→USB-C-Kabel), 2x **RJ45** für Sensorkette (Reihe oder Ring), max. Kettenlänge 15 m, 0–70 °C, 20–85 % rF, Signal-LED (grün blinkend = OK, grün/rot wechselnd = Adressierung, rot blinkend = Kommunikationsfehler). Max. 32 Sensoren je PDU (2 USB-Ports x 16).
Zubehör: USB-A-auf-USB-C-Kabel **B7869986**; Türkontaktsensor 4 m **B507869980**; Befestigungsschrauben für Schäfer Rack (20 St.) **B507963150**.
Aufbau (Manual, Positionsnummern): 1/3 RJ45 Ein-/Ausgang Kette (beidseitig), 4 USB-C-Eingang (primärer Sensor), 5 Ausgänge, 6 Eingänge, 7 Signal-LED. Flyer zeigt zusätzlich Sensorsymbole für Staub, Bewegung, Wasseraustritt, Luftstrom, Vibration, Temperatur & Luftdruck als Systemumfang („zukünftig") – Artikel dazu **nicht gefunden**.

---

### 1.3b iQdata Power Smart/Basic PDU – Vorgängergeneration (Hauptkatalog Dr.-Nr. 0135/12.21) [V, Status: vermutlich abgekündigt]

Quelle: IT_Gesamtkatalog_D.pdf S. 105–120. Auf der aktuellen Website nicht mehr geführt (URL /iqdata-rack-pdu/ zeigt jetzt iFlex) [I].

#### Technische Daten Smart PDU (MI/MIS/MIO/MIOS) [V]
| Parameter | Wert |
|---|---|
| Profil | 44 mm breit (1 HE), 65 mm tief (Katalogtext S. 107: „schmales Design (44 mm) … Profileinbautiefe von 65 mm") |
| Gehäuse | Aluminium eloxiert; Multibefestigungsset |
| Display | RGB-OLED 128 x 128 Pixel |
| Eingang | 1-/3-phasig, 16/32 A, 230/400 V; H05VV-F 2,5 mm² (4 mm² bei 32 A), 3 m; CEE 3-pol. (blau, 230 V) / 5-pol. (rot, 400 V) |
| Schutz | nur 32 A: je Phase 2 LS-Schalter Char. C 16 A |
| Netzwerk | 10/100 Mbit/s nur Master (M); Slave (S) per Modbus über Master; bis 11 PDUs Daisy Chain |
| Protokolle Master | HTTP, HTTPS, SSL, SSH, NTP, Telnet, TCP/IP v4/v6, DHCP, DNS, Syslog, SNMP v1/v2c/v3, SMTP, Modbus TCP, Modbus RTU, LDAP |
| Messung | U (0,1 V), I 0–32 A (0,1 A), f, P, S, PF, Wirkenergie (2 Zähler), Genauigkeit 1 %; N-Leiter (400 V), Sicherungsüberwachung (32 A) |
| Schalten | MIS/MIOS: je Port, bistabile Relais; Port-Identifikation per LED; Schwellwert-/Alarmanzeige per LED |
| Sensoren | 2 Sensorports (Temp. 7800403 oder Temp./Feuchte 7800404, RJ45-Kabel 2 m); GPIO intern + externer GPIO Controller 7800402 (4 E/4 A, bistabile Relais 2 A/230 VAC bzw. 2 A/30 VDC, 7-V-Hilfsspannung) |
| RCM (Typ B) | 0,5–100 mA (0,1 mA); IΔn1 30 mA AC, IΔn2 3,5 mA AC, IΔn3 6 mA DC (Werk); DC…2000 Hz; pro Phase; Selbsttest > 50 mA |
| Umgebung | 0–60 °C; Lager −25…70 °C; 10–95 % rF; IP20; Schutzklasse 1; EN 60950-1 |
| Hinweis | Varianten mit * „nur in Schränke mit Höhe 2.200 mm einbaubar" (Längen ≥ 1.945 mm) |

Nomenklatur [V]: NI = Non Intelligent; MI = Monitoring Inlet; MIL = Monitoring Inlet Light; MII = Monitoring Inlet Inline; MIS = … Switched; MIO = … Outlet; MIOS = … Outlet Switched; `a-b-c` = Anzahl C13-C19-Schuko(SKS); (M) Master, (S) Slave, (RCM); ÜSSEF = Überspannungsschutz + Entstörfilter; S = Schalter; CH = Schweiz.

#### Variantentabelle Smart (Master/Slave, je ohne/mit RCM) [V]
Bestell-Nr.-Schema [V aus Tabellen]: 78040x0 MI, 78040x2 MIS, 78040x4 MIO, 78040x6 MIOS (Master); 78045x… entsprechend Slave; +10 = RCM-Variante.

| Grundtyp (C13/C19) | Eingang | LS | Länge MI (mm) | Länge MIS/MIO/MIOS (mm) | MI (M) / (M)(RCM) | MIS (M) / RCM | MIO (M) / RCM | MIOS (M) / RCM | Slave-Nummern |
|---|---|---|---|---|---|---|---|---|---|
| 1-16/24-3 | 230 V 16 A, 60309 1P+N+PE | – | 1.532 | 1.532 | 7804000 / 7804010 | 7804002 / 7804012 | 7804004 / 7804014 | 7804006 / 7804016 | 7804500…516 |
| 3-16/36-0 | 400 V 16 A, 3P+N+PE | – | 1.762 | 1.817,5 | 7804020 / 7804030 | 7804022 / 7804032 | 7804024 / 7804034 | 7804026 / 7804036 | 7804520…536 |
| 3-16/24-3 | 400 V 16 A | – | 1.532 | 1.762 | 7804040 / 7804050 | 7804042 / 7804052 | 7804044 / 7804054 | 7804046 / 7804056 | 7804540…556 |
| 3-16/42-0 | 400 V 16 A | – | 1.817,5 | 1.945* | 7804060 / 7804070 | 7804062 / 7804072 | 7804064 / 7804074 | 7804066 / 7804076 | 7804560…576 |
| 1-32/24-6 | 230 V 32 A, 1P+N+PE | 2 | 1.532 | 1.762 | 7804080 / 7804090 | 7804082 / 7804092 | 7804084 / 7804094 | 7804086 / 7804096 | 7804580…596 |
| 3-32/36-0 | 400 V 32 A, 3P+N+PE | 6 | 1.945* | 2.037* | 7804100 / 7804110 | 7804102 / 7804112 | 7804104 / 7804114 | 7804106 / 7804116 | 7804600…616 |
| 3-32/24-6 | 400 V 32 A | 6 | 1.817,5 | 1.945* | 7804120 / 7804130 | 7804122 / 7804132 | 7804124 / 7804134 | 7804126 / 7804136 | 7804620…636 |
| 3-32/42-0 | 400 V 32 A | 6 | 2.170* | 2.170* | 7804140 / 7804150 | 7804142 / 7804152 | 7804144 / 7804154 | 7804146 / 7804156 | 7804640…656 |

#### Monitoring Inlet Light (MIL) [V]
1-/3-phasig 3,6–22 kW; 1-HE-Profil **44 x 47 mm**; farbige Phasenzuordnung der Schuko- und IEC-Einsätze; TFT-Display (drehbar); Ethernet 10/100, HTTP, SNMP, Trap, DHCP, NTP; integrierter Temp.-Sensor + 2 externe Sensoren; ±1 %; Eigenverbrauch < 1 W; optional Powerline Communication.
| Typ | Eingang | LS | C13 | C19 | SKS | Länge | Bestell-Nr. |
|---|---|---|---|---|---|---|---|
| MIL1-16/24-3-0 | 230 V 16 A | – | 24 | 3 | – | 1.033 mm | 7804660 |
| MIL1-32/24-4-0 | 230 V 32 A | 2 | 24 | 4 | – | 1.331 mm | 7804670 |
| MIL3-16/36-6-0 | 400 V 16 A | – | 36 | 6 | – | 1.758 mm | 7804680 |
| MIL1-32/24-6-6 (lt. Katalog; Eingang 400 V 32 A 3P) | 400 V 32 A | 6 | 24 | 6 | 6 | 1.883 mm | 7804690 |

#### MI Inline (19") [V]
Zwischenstecker, 19"-Befestigung; Ein-/Ausgang je 3,0 m H05VV-F mit CEE-Stecker/-Kupplung: MI Inline 1-16 **7804700**, 1-32 **7804710**, 3-16 **7804720**, 3-32 **7804730**; mit RCM: **7804740 / 7804750 / 7804760 / 7804770**.

#### ÜSS Inline Module [V]
Citel SPD Typ 3, steckbares Schutzmodul, Fernmeldewechsler; Uc 275 V, In 5 kA, Imax 15 kA, Up L-N 0,9 kV / L/N-PE 1,5 kV, IL 32 A, IP20; Kabel je 1,0 m: 1P/16A **7803240** (261 mm), „3P/32A" **7803250** (261 mm), „1P/16A" **7803260** (303 mm), „3P/32A" **7803270** (303 mm) (Bezeichnungen im Katalog teils widersprüchlich).

#### Basic PDU NI (Vorgänger EasyNet) [V]
Profil 47 mm Einbautiefe (Katalog), 3,6–22 kW.
| Typ | Eingang | Stecker | Länge | LS | C13 | C19 | SKS | CH | Extras | Bestell-Nr. |
|---|---|---|---|---|---|---|---|---|---|---|
| NI1-16SKS/0-0-4 | 230 V 16 A | Schuko | 254 (10") | | | | 4 | | | 7805000 |
| NI1-16SKS/0-0-9 | 230 V 16 A | Schuko | 482,6 (19") | | | | 9 | | | 7805002 |
| NI1-16AEH/0-0-9 | 230 V 16 A | Aderendhülse | 482,6 | | | | 9 | | | 7805004 |
| NI1-16SKS/0-0-9/ÜSS | 230 V 16 A | Schuko | 566 | | | | 9 | | ÜSS | 7805006 |
| NI1-16SKS/0-0-6/ÜSS | 230 V 16 A | Schuko | 482,6 | | | | 6 | | ÜSS | 7805008 |
| NI1-16SKS/0-0-12 | 230 V 16 A | Schuko | 566 | | | | 12 | | | 7805010 |
| NI1-16SKS/0-0-8/S | 230 V 16 A | Schuko | 482,6 | | | | 8 | | Schalter | 7805012 |
| NI1-16SKS/12-0-0 | 230 V 16 A | Schuko | 482,6 | | 12 | | | | | 7805014 |
| NI1-16C20/12-0-0 | 230 V 16 A | C20 | 482,6 | | 12 | | | | | 7805038 |
| NI1-16CH/10CH | 230 V 16 A | CH | 482,6 | FS 10 A | | | | 10 | | 7805016 |
| NI1-16AEH/10CH | 230 V 16 A | Aderendhülse | 482,6 | | | | | 10 | | 7805018 |
| NI3-16/24-3-0 | 400 V 16 A | 60309 3P | 1.075 | | 24 | 3 | | | | 7805020 |
| NI3-16/48-0-0 | 400 V 16 A | 60309 3P | 1.713 | | 48 | | | | | 7805022 |
| NI1-32/24-0-0 | 230 V 32 A | 60309 1P | 817 | 2 | 24 | | | | | 7805024 |
| NI3-32/36-0-0 | 400 V 32 A | 60309 3P | 1.586 | 6 | 36 | | | | | 7805026 |
| NI3-32/0-6-0 | 400 V 32 A | 60309 3P | 820 | 6 | | 6 | | | | 7805028 |
| NI3-32/0-12-0 | 400 V 32 A | 60309 3P | 1.075 | 6 | | 12 | | | | 7805030 |
| NI3-32/18-6-0 | 400 V 32 A | 60309 3P | 1.775 | 6 | 18 | 6 | | | | 7805032 |
| NI2-3-16/36-0-12 | 400 V 16 A | 2x 5-pol. Aderendhülse | 1.840 | | 36 | | 12 | | | 7805034 |
| NI2-3-16/48-0-0 | 400 V 16 A | 2x 5-pol. Aderendhülse | 1.840 | | 48 | | | | | 7805036 |
| NI3-16/24-6-0 | 400 V 16 A | 60309 3P | 1.116 | | 24 | 6 | | | | 7805040 |
| NI3-16/36-6-0 | 400 V 16 A | 60309 3P | 1.457 | | 36 | 6 | | | | 7805042 |
| NI3-16/24-6-6 | 400 V 16 A | 60309 3P | 1.457 | | 24 | 6 | 6 | | | 7805044 |

Montagezubehör (Katalog 2021) [V]: Universal-Montagewinkel 1 HE **7782700**, 2 HE **7782800** (Stahlblech 1,5 mm verzinkt, für PDUs am Schrankrahmen oder seitlich an 19"-Lochwinkeln).

---

### 1.4 EasyNet Rack PDU (Basic) [V]
Quelle: IT_Power_D.pdf S. 28–37

#### Technische Daten
| Parameter | Wert |
|---|---|
| Gehäuse | 1,5 mm eloxiertes Aluminium-Profil; Abdeckung Kunststoff grau |
| Profil | 44,0 mm breit x 47,0 mm Einbautiefe (S. 32: „44,4 x 44 mm"); Matrix: 44 mm (1 HE) x 47 mm |
| Montage | vertikal oder horizontal (19"/1 HE; 10" = 254 mm); Befestigungswinkel an Endkappen in 90°-Schritten drehbar; 2 Winkel im Lieferumfang |
| Stromschiene | durchgehende Messing-Stromschiene |
| Max. Einspeisung | 3 x 16 A (einheitliches Profil) – Anschlusskabel-Angabe nennt auch 32 A (05VV-F3G 4 mm²) |
| Anschlusskabel | 19": 05VV-F3G 1,5 mm², 2 m; vertikal: 2,5 mm², 3 m (16 A) / 4 mm², 3 m (32 A) |
| Farben | 6 Farben lieferbar; farbige Steckdosen zur Phasenkennzeichnung |
| Max. Steckplätze | bis 42 pro PDU |
| Steckdosensysteme | IEC 60320, Schuko, Frankreich, GST18 |
| Optionen | externer Erdungsanschluss, Schalter, Schmelzsicherung, LS-Schalter B16, RCD 30 mA, Überspannungsschutz Typ 3 (UOC 6 kV, UP L/N-PE < 1,5 kV, L-N < 1,8 kV, UC 255 V, 16 A), Entstörfilter (250 V, 16 A, 0,47 µF + 2 x 0,027 µF X1Y2, 2 x 1 mH, −53 dB sym./−56 dB asym. @1 kHz) |
| Zulassung | CE; VDE-Zeichen bei vielen Modellen |

#### Variantentabelle EasyNet Basic 1-phasig (19"/10") [V]
| Typ | I | Stecker | C13 | C19 | Schuko | Länge (mm) | Merkmal | Bestell-Nr. |
|---|---|---|---|---|---|---|---|---|
| N-B-PDU1-16/0-0-8 CEE7/7 | 16 A | CEE 7/7 Schuko | – | – | 8 | 482,6 (19") | – | 7805100 |
| N-B-PDU1-16/12-0-0 CEE7/7 | 16 A | CEE 7/7 | 12 | – | – | 482,6 | – | 7805102 |
| N-B-PDU1-16/10-2-0 C20 | 16 A | C20 | 10 | 2 | – | 482,6 | – | 7805104 |
| N-B-PDU1-10/0-0-8 F C14 | 10 A | C14 | – | – | 8 | 482,6 | 10 A Schmelzsicherung | 7805106 |
| N-B-PDU1-16/0-0-8 C20 | 16 A | C20 | – | – | 8 | 482,6 | – | 7805108 |
| N-B-PDU1-16/0-0-7 S CEE7/7 | 16 A | CEE 7/7 | – | – | 7 | 482,6 | Schalter | 7805110 |
| N-B-PDU1-16/0-0-4 CEE7/7 | 16 A | CEE 7/7 | – | – | 4 | 254 (10") | – | 7805112 |
| N-B-PDU1-10/9-0-0 C14 Inlet | 10 A | C14 Einbaustecker | 9 | – | – | 482,6 | C14 Inlet | 7805114 |
| N-B-PDU1-16/7-2-0 C20 Inlet | 16 A | C20 Einbaustecker | 7 | 2 | – | 482,6 | C20 Inlet | 7805116 |
| N-B-PDU1-10/12-0-0 C14 | 10 A | C14 | 12 | – | – | 482,6 | – | 7805118 |
| N-B-PDU1-16/0-0-6 RCD CEE7/7 | 16 A | CEE 7/7 | – | – | 6 | 482,6 | RCD 30 mA | 7805120 |
| N-B-PDU1-16/0-0-7 ÜSS CEE7/7 | 16 A | CEE 7/7 | – | – | 7 | 482,6 | ÜSS | 7805122 |
| N-B-PDU1-16/0-0-7 ÜSS S CEE7/7 | 16 A | CEE 7/7 | – | – | 7 | 482,6 | ÜSS + Schalter | 7805124 |
| N-B-PDU1-16/0-0-6 ÜSSEF CEE7/7 | 16 A | CEE 7/7 | – | – | 6 | 482,6 | ÜSS + Netzfilter | 7805126 |
| N-B-PDU1-16/0-0-5 ÜSSEF S CEE7/7 | 16 A | CEE 7/7 | – | – | 5 | 482,6 | ÜSS + Filter + Schalter | 7805128 |
| N-B-PDU1-16/0-0-6 LS CEE7/7 | 16 A | CEE 7/7 | – | – | 6 | 482,6 | LS B16 A | 7805130 |
| N-B-PDU1-16/0-0-12 CEE7/7 | 16 A | CEE 7/7 | – | – | 12 | 671,4 | – | 7805132 |
| N-B-PDU1-16/0-0-12 ÜSS S CEE7/7 | 16 A | CEE 7/7 | – | – | 12 | n. a. | ÜSS + Schalter | 7805134 |

#### Variantentabelle EasyNet Basic 1-/3-phasig vertikal (CEE) [V]
| Typ | U | I | Stecker | C13 | C19 | Schuko | Bestell-Nr. |
|---|---|---|---|---|---|---|---|
| N-B-PDU1-16/24-3-0 CEE | 230 V | 16 A | 60309 1ph 6h | 24 | 3 | – | 7805200 |
| N-B-PDU1-16/16-0-4 CEE | 230 V | 16 A | 60309 1ph 6h | 16 | – | 4 | 7805202 |
| N-B-PDU3-16/0-6-0 CEE | 230/400 V | 3x16 A | 60309 3ph 6h | – | 6 | – | 7805204 |
| N-B-PDU3-16/24-3-0 CEE | 230/400 V | 3x16 A | 60309 3ph 6h | 24 | 3 | – | 7805206 |
| N-B-PDU3-16/0-0-15 CEE | 230/400 V | 3x16 A | 60309 3ph 6h | – | – | 15 | 7805210 |
| N-B-PDU3-16/36-6-0 CEE | 230/400 V | 3x16 A | 60309 3ph 6h | 36 | 6 | – | 7805212 |
| N-B-PDU3-16/24-6-6 CEE | 230/400 V | 3x16 A | 60309 3ph 6h | 24 | 6 | 6 | 7805214 |
Längen der vertikalen EasyNet-PDUs: **nicht gefunden** in der Broschüre.

#### 3D-/Visuelle Details EasyNet [V aus Website-Bild `EasyNet-Rack-PDU.png`]
- Profil hellgrau (≈ RAL 7035 [I]), Front als graue Kunststoffabdeckung mit einzeln abgesetzten Steckdosen-Einsätzen (Schuko hellgrau/weiß mit Metall-Schutzkontaktbügeln, frontal eingebaut; Schutzkontakte oben/unten, Steckdosen quadratisch im Raster aneinandergereiht) [V]. 19"-Variante zeigt 8 Schuko (ohne Schalter) bzw. 7 Schuko + Schalter [V].
- 19"-Version: 1 HE (44 mm), silberne Haltewinkel mit 3 Langlöchern an den Endkappen; Kippschalter rot beleuchtet (Varianten „S") am rechten Ende; SCHÄFER-Logo hochkant am Ende; graues Anschlusskabel [V].
- Farbige Steckdosen möglich (Phasenkennzeichnung) [V Text]; 6 Gehäusefarben [V Text], welche: **nicht gefunden**.

---

## 2. USV / Powerbox / Stromschienen

Aus Broschüre IT_Power_D.pdf S. 12–13 (Edge-Beispiel) [V]:
- **19"-Powerbox**: Differenzstrommessung Typ B, selektive Einzelabsicherung, USV-Bypassschalter; EN 50600.
- **Online-USV mit Batterieerweiterung**: kompakte 19"-Online-USV (VFI-SS-111), 15 min Autonomie bei 100 % Last.
- **Stromschienen**: zwei getrennte Schienen (Feed A/B).

Edge-Broschüre (Dr.-Nr. 0093/04.26) [V]: Micro DC 2/6/10/50 (2/6/10/50 kW) und Mini DC 10/15/20/30 (2–4 Racks) jeweils mit „Online USV", „A/B-Verteilung mit Bypass und RCM-Messung" (Mini DC inkl. Stromschienensystem), 2 Rack-PDUs je Rack (Basic/Monitored/Switched).

#### USV-Leistungsklassen in den Edge-Systemen (Website /de/edge-computing/…, Abruf 09/2026) [V]
| System | Schränke | Kühlung | USV (Online, IEC 62040-3 VFI-SS) | Einspeisung | Power-Verteilung | Security | max. nutzbare HE |
|---|---|---|---|---|---|---|---|
| Micro DC 2 | 1 | 2 kW Luft/Luft (Lüftermodul) | **3 kVA / 3 kW** | 1~ 230 V | 2 PDUs (1x USV, 1x Netz) mit RCM; manueller Bypass | e-lock Stand-Alone | 45 |
| Micro DC 6 | 1 | 6 kW Luft/Wasser (Slot-InCooler) | **6 kVA / 6 kW** | 1~ 230 V | Powerbox (19") mit Bypass + Fehlerstrommessung; 2 PDUs (opt. RCM) | e-lock Stand-Alone + Brandfrüherkennung/Racklöschung | 34 |
| Micro DC 10 | 1 | 10 kW Luft/Wasser (SideCooler) | **10 kVA / 10 kW** | 3~ 230/400 V | Powerbox + 2 PDUs | wie oben | 30 |
| Micro DC 50 | 1 | 50 kW (InRack DLC + SideCooler) | **50 kVA / 50 kW extern** | 3~ | 2 PDUs | wie oben | 38 |
| Mini DC 10 | 2 | 10 kW (2x Slot-InCooler) | 10 kVA / 10 kW | 3~ | Powerbox + 2 PDUs je Schrank | wie oben | 77 |
| Mini DC 15 | 2 | 15 kW SideCooler | 15 kVA / 15 kW | 3~ | dto. | dto. | 71 |
| Mini DC 20 | 3 | 20 kW SideCooler | 20 kVA / 20 kW | 3~ | dto. | dto. | 115 |
| Mini DC 30 | 4 | 30 kW SideCooler | 30 kVA / 30 kW | 3~ | dto. | dto. | 156 |
Micro-DC-Übersicht (EN): „UPS with at least 15 minutes of autonomy", „19" extinguishing system with integrated battery", „RFID/wireless door locking system" [V].

**USV-Einzelprodukte (Hersteller, Modell, HE-Bauhöhe, Artikelnummern): nicht gefunden.** Weder Hauptkatalog 12/21 noch aktuelle Website führen eine USV als Katalogartikel; USV wird nur projektbezogen im Systemverbund (Edge/Micro-DC) erwähnt. Für den Konfigurator: USV nur als generisches Projekt-Element (19"-Online-USV VFI-SS-111 + Batterieerweiterung) modellierbar [I].

---

## 3. Monitoring – iQdata RMS (Rack & Room Monitoring System)

Quellen: Broschüre „iQdata Monitoring" IT_Monitoring_06.12.22021_D.pdf (Stand 12/2021, S. 8–15); Produktdatenblätter 7808011 RMS 442 LTE / 7808021 RMS 842+ LTE (Stand 28.11.2022).

### 3.1 Überblick [V]
Modulare RMS-Familie: RMS 222 (klein) → RMS 442 (mittel, CAN-Bus) → RMS 842+ (groß, 19"/1 HE). Über CAN-Bus bis 128 Sensoren (mit Extension Unit 7808100). Webserver, Alarmierung per SNMP, E-Mail, SMS (LTE-Versionen), potentialfreies Relais, Sirene (12-V-Ausgang). Bis 4 USB-Webcams (640x480). Integrierter Temperatursensor (±1,0 °C). Konfigurierbare Logik, virtuelle Sensoren, Graphen, Export XML/CSV, Syslog/FTP. Watchdog + NTP. Drittanbieter-Sensoren unterstützt.

### 3.2 Zentraleinheiten – Variantentabelle [V]
| Modell | Bestell-Nr. | Maße H x B x T (mm) | Gewicht | Sensorports (RJ12, analog/digital, Auto-Sensing) | Potentialfreie Eingänge | Alarmausgänge 12 V DC / 0,25 A | Relais NO/NC | CAN | Versorgung | Montage |
|---|---|---|---|---|---|---|---|---|---|---|
| iQdata RMS 222 | 7808000 | 33,10 x 139,00 x 79,40 | 0,5 kg | 2 | 2 | 2 | – | – | 12 V DC 1 A Steckernetzteil | Standgerät |
| iQdata RMS 442 | 7808010 | 33,10 x 179,00 x 79,40 | 0,7 kg | 4 | 4 | 2 | – | 2 | 12 V DC 1 A Steckernetzteil | Standgerät oder 19" (Kit 7808600) |
| iQdata RMS 442 mit LTE-Modem | 7808011 | 33,10 x **206,00** x 79,40 (Datenblatt 2022) | 0,7 kg | 4 | 4 | 2 | – | 2 | 12 V DC 1 A Netzteil (Anschlussliste: „DC 12V 2A") | Standgerät oder 19" (Kit) |
| iQdata RMS 842+ | 7808020 | 44,45 x 440,00 x 79,40 (= 19", 1 HE) | 1,2 kg | 8 | 12 (4 + 8) | 2 | 2 | 2 | 90–240 V AC, IEC C14, Feinsicherung 2 A (5x20 mm) | Standgerät oder 19" |
| iQdata RMS 842+ mit LTE-Modem | 7808021 | 44,45 x 440,00 x 79,40 | 1,2 kg | 8 | 12 | 2 | 2 | 2 | 100–240 V 50/60 Hz, IEC C14 | Standgerät oder 19" |

Gemeinsame Daten [V]: Leistungsaufnahme 3–10 W; Stromaufnahme 120 mA; externer Erdungsanschluss (M4-Innengewinde); Betrieb 0–60 °C, Lagerung −25…85 °C; 5–80 % rF nicht kond.; max. 3.000 m; Gehäuse 1 mm Stahlblech, **RAL 9005**; Netzwerk 1x 10/100 Mbit/s; USB 1x Mini-AB HS-USB 2.0 (Webcam/Update); RMS 842+ zusätzlich SD-/microSD-Slot, 12-V-DC-Ausgang. LTE-Versionen: SIM-Slot mit Auswerfer, LTE-Antennenanschluss, „MODEM STATUS"-LED.
Protokolle [V]: DHCP, HTTP, HTTPS, SNMP v1/v2c/v3, SNMP TRAP/GET, SMTP, SSL, FTP, Syslog, TLS, RADIUS.
LEDs [V]: Power/ACT, Netzwerkaktivität, Alarmausgang E1/E2, Error, CAN-Status (langsam blinkend = keine Verbindung, schnell = Konfiguration, dauerhaft = verbunden); RMS 842+: Relais 1/2.
Bedienelemente [V]: RESTART-Taster, DIP-Schalter (Normal/Recovery), Klemmstecker 3,5 mm 3-pol. und 3,81 mm 3-pol.
Lieferumfang RMS 442 LTE [V]: Gerät, Stecker 3,5 mm 3-pol., Patchkabel RJ45 1 m, Stecker 3,81 mm 3-pol., Netzteil 12 V DC 1 A, Mini-USB-Kabel, Schnellstartanleitung, 4 Gummipuffer, LTE-Antenne. RMS 842+ LTE: statt Netzteil Kaltgerätezuleitung C13.
Normen [V]: 2014/35/EU, 2014/30/EU, 2011/65/EU, EN 55022, EN 55024, EN 62368-1, EN 50581 (842+: zusätzlich EN 60335-1).

Anschlussreihenfolge laut Datenblatt (Positionsnummern der Anschlussgrafik) [V]:
- RMS 442 LTE: 1 CAN (RJ12) · 2 LAN 10/100 · 3 USB · 4 MODEM STATUS · 5 LTE-Antenne · 6 LEDs ACT/E1/E2 · 7 RESTART · 8 LED CAN · 9 A1…A4 (RJ12) · 10 Erdung M4 · 13 DC 12V POWER · 14 DIP-Switch · 15 Thermosensor · 16 SIM · 17 DRY CONTACTS 1…4 · 18 OUTPUT 12V 0,25A (2x)
- RMS 842+ LTE: 1 CAN · 2 SD · 3 LTE-Antenne · 4 MODEM STATUS · 7 LEDs ACT · 8 LAN · 9 USB · 10 RESTART · 11 LED CAN · 12 A1…A8 (RJ12) · 13 LEDs Relais · 14 DC 12V Ausgang · 15 RELAYS 1,2 · 16 DRY CONTACTS 5…12 · 17 DRY CONTACTS 1…4 · 18 POWER INPUT C14 · 19 FUSE · 20 Erdung M4 · 21 DIP · 22 Thermosensor · 23 SIM · 24 OUTPUTS 12V
- Welche Anschlüsse auf Front- bzw. Rückseite liegen: **nicht gefunden** im Text (nur Grafik) – siehe Abschnitt 3D.

Hinweis Widerspruch: Breite RMS 442 = 179 mm (Broschüre 2021) vs. 206 mm (LTE-Datenblatt 2022) – LTE-Version vermutlich breiter [I].

### 3.3 Erweiterungsmodule [V]
| Modul | Bestell-Nr. | Funktion | Maße H x B x T (mm) | Gewicht | Anschlüsse | Versorgung | Montage |
|---|---|---|---|---|---|---|---|
| iQdata RMS extension unit | 7808100 | +8 analoge Sensorports; CAN-Bus max. 225 m; Sensoren 50–100 m abgesetzt | 40,00 x 110,00 x 68,00 | 0,5 kg | 8x RJ12, 2x CAN | 12 V DC 1 A (Netzteil beiliegend) | Standgerät / Wand |
| iQdata RMS 64DI unit | 7808110 (in Broschüre fälschlich als „dry output" betitelt) | CAN-Erweiterung mit 64 digitalen Eingängen | 40,00 x 215,00 x 40,00 (ohne 19"-Kit) | 0,6 kg | 2x RJ12 CAN, 64 DI | über CAN, 1 W | Wand, Tisch oder 19" (19"-Kit im Lieferumfang) |
| iQdata RMS dry output | 7808120 | potentialfreier Kontakt, geschaltet vom 12-V-Alarmausgang des RMS | 18 x 18 x 60 | 0,65 kg (lt. Broschüre) | 1x RJ11, 1x 2-pol. Klemme | vom RMS | Schraube |
| iQdata RMS mounting bracket | 7808600 | 19"-Adapterwinkel für RMS 442, 1 HE | 44,45 x 440,00 (H x B) | 0,2 kg | – | – | 19"-Profil, RAL 9005, 1 mm Stahlblech |

Gehäuse Extension/64DI: 1 mm Stahlblech RAL 9005 [V].

### 3.4 Sensoren (RMS) [V]
Alle Stab-Sensoren: PVC-Gehäuse **cremeweiß**, **18 x 18 x 60 mm**, Befestigung Universalmontage mit Schraube, Anschluss RJ11 (4-adriges Kabel 2 m), Auto-Erkennung.

| Sensor | Bestell-Nr. | Maße | Farbe | Messbereich / Genauigkeit | Verlängerbar | Kaskadierbar | Besonderheiten |
|---|---|---|---|---|---|---|---|
| RMS temp. probe | 7808200 | 18x18x60 | cremeweiß | −45…105 °C Betrieb, ±0,5 °C | bis 100 m | nein | Innenbereich |
| RMS humidity probe | 7808210 | 18x18x60 | cremeweiß | 10–95 % rF; −10…80 °C | bis 50 m | nein | |
| RMS door probe | 7808220 | 18x18x60 | cremeweiß | Reedkontakt | bis 50 m | Text widersprüchlich (Beschreibung: kaskadierbar; Tabelle: nein) | Montagewinkel beiliegend |
| RMS leak probe | 7808230 | 18x18x60 | cremeweiß | punktuell, Ansprech-/Rücksetzzeit 1 s | bis 100 m | nein | Metallfinger nach unten; Montagewinkel |
| RMS leak cable probe | 7808240 | 18x18x60 | cremeweiß | für 2-Draht-Sensorkabel, 1 s | – | – | 2-pol. Anschluss für leak cable |
| RMS leak cable 50 / 25 / 10 | 7808246 / 7808247 / 7808248 | 50 / 25 / 10 m, Ø 3 mm | cremeweiß | Wasser (sauber/schmutzig/destilliert), Säuren, Laugen; 7–12 s; −50…105 °C | – | – | vernickelter Cu-Draht, doppelte Glasfaserummantelung, 0,15 kg/m |
| RMS smoke probe | 7808250 | Ø 100 mm x 45 mm (rund) | weiß | Rauch-/Feuermelder | max. 150 m vom RMS | bis 10 in Reihe (Meldekette max. 150 m) | 2x RJ12; Versorgung über Sensorkabel; Wand oder 25-mm-Raster am Winkel; Reset via Web-GUI; 0–70 °C; 0,29 kg |
| RMS vibration probe | 7808260 | 18x18x60 | cremeweiß | Erschütterung; 60 mW | bis 100 m | ja, bis 10 (als 1 Sensor) | |
| RMS IR probe | 7808270 | 105 x 57 x 40 (H x B x T) | cremeweiß | PIR, 120°, max. 12 m; 100 mW | max. 50 m | nein | Status-LED; 0,13 kg |

Gewichte laut Broschüre (0,5–0,8 kg für 60-mm-Stabsensoren) erscheinen unplausibel hoch (vermutlich inkl. Verpackung) [I].

### 3.5 Sensoren für iFlex PDU / xFlex AdaptiveSensors → siehe 1.2 (7869999) / 1.3 (AdaptiveSensors)

### 3.6 Weitere RMS-Artikel laut EU-Konformitätserklärung (Datei „Stand 03.2026", unterzeichnet 31.08.2021) [V: Namen und Nummernliste; Zuordnung Nr.↔Name teils nicht eindeutig]
Typnummern: 7808010, 7808100, 7808110, 7808120, **7808130**, 7808200–7808270, **7808280**, **7808330**, **7808400, 7808410, 7808420**, 7808600, **7808610, 7808620, 7808630, 7808640, 7808650**.
Genannte Produkte: RMS 442; Erweiterungen: RMS dry output, **RMS GSM Modem**, **RMS LTE Modem**; Analogsensoren: temp., humidity, door, vibration, IR, **point leak probe**, leak cable probe, leak cable 10/25/50, smoke; CAN-Geräte: extension module, 64DI unit, **RMS smoke hum. temp. probe**, **RMS pir vibration temp. probe**, **RMS hum. temp. probe**; AC/DC-Sensoren: **RMS 4-20mA probe**, **RMS voltage probe**, **RMS AC monitor probe**; Zubehör: **RMS alarm beacon**, **RMS GSM 5m Antenne 2,5 dB**.
**Zuordnung laut RMS-Bedienungsanleitung (Bedienungsanleitung_RMS_DE.pdf, Stand 16.08.2019, Kap. 1.4, 4–9) [V]:**

| Artikel | Bestell-Nr. | Typ | Maße | Gewicht | Anschluss / Daten |
|---|---|---|---|---|---|
| iQdata RMS AC monitor probe | 7808280 | Analogsensor (Steckernetzteil-Form, steckt in Steckdose [V Händlertext]) | nicht gefunden | – | 90–240 V AC, Genauigkeit 2 %, USB-auf-RJ11-Kabel 1,8 m, verlängerbar bis 100 m (Quelle Händler dcorbis.com) |
| iQdata RMS 4-20mA probe | 7808620 | AC/DC-Transceiver an Analogport | nicht gefunden | – | 4–20 mA, Isolation 1 kV |
| iQdata RMS 0-75VDC probe (Konformitätserkl.: „voltage probe") | 7808630 | AC/DC-Transceiver | nicht gefunden | – | 0–75 V DC, Isolation 1 kV |
| iQdata RMS smoke – hum. – temp. probe | 7808400 | CAN-Kombimelder | Ø 100 x 45 mm (rund, weiß [I]) | 0,29 kg | 2x RJ12, bis 150 m, 10 in Reihe, Error-LED |
| iQdata RMS pir – vibr. – temp. probe | 7808410 | CAN-Kombisensor | 105 x 57 x 40 mm (H x B x T) | 133 g | CAN RJ12, TR-Schalter, LED grün/rot/orange; PIR 120°, 12 m |
| iQdata RMS humi. & tempe. probe | 7808420 | CAN-Kombisensor | 26 x 47 x 68 mm (H x B x T) | 160 g | 2x CAN, bis 10 an einer Kette, bis 225 m; −40…125 °C ±0,4 °C; 0–100 % rF ±3 % |
| iQdata RMS alarm beacon | 7808610 (Händler: B7808610, EAN 4051273621238) | Blitz-Sirene an 12-V-Alarmausgang | 70 x 36 x 56 mm (L x H x B) | 0,18 kg | 12 V DC, 108 dB, 3,8 kHz, 150 Blitze/min, −10…80 °C (Quelle Händler unielektro.de) |
| iQdata RMS GSM Modem | 7808640 | Einbau-Modem (intern im RMS) | 60 x 50 x 15 mm | 50 g | SMA-Antennenausgang, LED rot/grün |
| iQdata RMS LTE Modem | 7808650 | Einbau-Modem | nicht gefunden | – | – |
| (Konformitätserkl.) 7808130, 7808330 | – | nicht zugeordnet (evtl. GSM-Antenne 5 m 2,5 dB / weitere) | – | – | **nicht gefunden** |

Korrekturen aus dem Handbuch [V]: Stab-Sensoren wiegen **50–75 g** (Broschüre nennt fälschlich 0,5–0,8 kg); CAN-Bus max. **305 m** (Handbuch) vs. 225 m (Broschüre); Handbuch-Tabelle nennt ältere Gehäusemaße (842+: 440 x 44 x 80; 442: 180 x 35 x 80; 222: 95 x 35 x 80 mm, L x H x T) und Relais „bistabil 240 V 10 A"; RMS 842+ internes Modem 3G/4G, 442 GSM, 222 USB. Werkseinstellung IP 192.168.0.193 (DHCP aus).
Extension unit Anschlüsse [V]: A1–A8 (RJ12), POWER 12 V, TR (Terminierung)/FR (Reprogrammierung), CAN (RJ12), LEDs RUN/ERR. 64DI unit: Klemmen 1–32 und 33–64, Label, LEDs RUN/ERR, CAN, TR.
Hinweis: Website erwähnt „RMS 44" (Tippfehler, gemeint RMS 442) und führt aktuell nur noch RMS 442 und 842+ (RMS 222 7808000 nicht mehr gelistet).

### 3.7 3D-/Visuelle Details Monitoring [V aus Broschürenfotos / Anschlusszeichnungen der Datenblätter]
- **Gehäuse**: schwarzes Stahlblech RAL 9005, matt; SCHÄFER-Logo (weiß) oben rechts auf der Front, darunter Modellname „iQdata RMS 442" bzw. „iQdata RMS 842+" (weiß).
- **RMS 842+ (19", 1 HE)**: angeformte 19"-Ohren mit je 2 Langlöchern. **Front** (links→rechts): CAN (RJ12) · SD-Slot · LAN 10/100 (RJ45) mit LEDs ACT/ERR/E1/E2 · USB (Mini) · Restart-Taster + CAN-LED · Block 2x4 RJ12 (oben A5–A8, unten A1–A4) · 1-Wire (Blindstelle) · Relais-LEDs 1/2 · Lüftungslochfeld · Beschriftungsfeld · Logo. **Rückseite**: Kaltgeräte-Einbaustecker C14 + Sicherungshalter links · Erdungsschraube · grüne Steckklemmen: „DC 12V Backup Power" (2-pol.), „Relay Ports Relay 2/Relay 1" (6-pol. NO/COM/NC), „Dry Contacts (IN) 5…12", LTE-Antenne (SMA, Stabantenne schwarz), SIM-Slot, DIP-Schalter, Thermosensor-Öffnung, „Dry Contacts 1…4", „Outputs 12V 0,25A" (grüne Klemmen).
- **RMS 442**: flaches Tischgehäuse 33,1 mm hoch; **Front**: CAN (RJ12) · LAN 10/100 mit 4 LEDs (ACT, ERR, E1, E2) · USB · Modem-Status-LED · Restart · CAN-LED · 4x RJ12 A1–A4 nebeneinander · 2 Antennenbuchsen „Main"/„Auxiliary" (LTE) · Logo + „iQdata RMS 442". **Rückseite**: Erdung · 1-Wire (Blind) · DC-12V-Hohlstecker · SIM · DIP · Thermosensor · grüne Klemmen „Dry Contacts (IN)" 1–4 und „Output 12V 0,25A". Montage 19" über Adapterblech 7808600 (1 HE, 440 mm).
- **RMS 222**: wie 442, kürzer (139 mm), 2x RJ12.
- **Extension unit**: schwarzes Kästchen 40 x 110 x 68 mm; Front 2x4 RJ12 (A1–A8), Rückseite Power-Buchse + 2x CAN (RJ12) + LEDs.
- **Sensoren (Stab)**: cremeweiße rechteckige PVC-Gehäuse 18 x 18 x 60 mm, an beiden Stirnseiten flache Befestigungslaschen mit Schraubloch, RJ11/12-Buchse an einer Stirnseite, SCHÄFER-Logo-Aufkleber oben [V Foto S. 11].
- **Rauchmelder** smoke probe: rund, weiß, Ø 100 x 45 mm (klassische Deckenmelder-Form) [V Maß].
- **PIR** IR probe: 105 x 57 x 40 mm cremeweiß, Linsenfront [V Maß; Form I].
- **Leak cable**: cremeweißes Kabel Ø 3 mm.

Bild-URLs Monitoring:
- Teaser: https://www.schaefer-it-systems.de/fileadmin/_processed_/c/9/csm_Monitoring-Rack-Room_860x548px_582cb804ae.jpg
- DCIM: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/Bilder/Angebot/Monitoring/Monitoring-DCIM-860x548px.jpg
- Produktfotos RMS/Sensoren: nur in PDFs (IT_Monitoring_06.12.22021_D.pdf S. 8–15; Datenblätter 7808011/7808021 S. 1 und Anschlusszeichnung S. 4).

---

## 4. DCIM / Software

### 4.1 iQdata DCIM (Broschüre Monitoring 2021, S. 16–23) [V]
Module: **Asset Management** (grafische Doku, ITIL, mandantenfähig, Gerätebibliothek), **Kabelmanagement** (Ports, grafisches Patchen, Kabellängen), **Energiedatenmanagement** (PUE, CUE, EUE, DCE, CO₂, Prognosen), **Work Order** (IMAC-Prozesse, mobile Rückmeldung; Bezug „DAMS"), **Future Ressource Management** (Zeitslider Vergangenheit/Zukunft; „iQdata DCIM C Plattform"), **Reports**. Anbindung über SNMP, BACnet u. a.; Revisionssicherheit nach EN 50600; skalierbares Lizenzmodell (100 m² bis mehrere 1.000 m²).
Softwarehersteller/OEM-Basis: **nicht genannt / nicht gefunden** (Broschüre verwendet die Begriffe „DAMS" und „iQdata DCIM C Plattform"). Website 2026 (/de/angebot/monitoring/dcim/ und /data-center-monitoring/) beschreibt dieselben 6 Module; aktuelle iQdata-Broschüre 09/2025 nennt unter Monitoring „Data Center Energy Management (DCEM), Rack Monitoring Systeme, Umgebungssensoren" und „Nahtlose Integration ins DCIM-System" [V].
Für den 3D-Konfigurator: reine Software, kein physisches Objekt.

### 4.2 Energiemanagement-System (Broschüre Power 04.24, S. 14) [V]
DC-Automatisierungstool für PDUs, USVs, Klimageräte; Audits/Berichte (Excel-Export), EnEfG §13/§14, revisionssichere E-Mail-Reports, Blauer Engel, Failover-Simulation, dynamische Fehlerstrom-Schwellwerte, automatisches Backup/Restore, Zertifikats-Integration, Firmware-Rollout.

### 4.3 xFlex insight (siehe 1.3) [V]
Software-Plattform (Desktop/Server) für PDUs, USV, Kühlung; bis 10.000 PDUs.

### 4.4 iQdata e-lock Software (7809200) → siehe 5.

---

## 5. Security

### 5.1 Elektronische Türschließsysteme iQdata e-lock [V]
Quellen: Broschüre „iQdata Security" IT_Security_06.12.2021_D.pdf S. 9–18; Produktdatenblätter *_pdb201905.pdf (Stand 03.12.2018).

System: datenbankbasierte Steuersoftware + Module (Control Unit, Access Unit HID / Wireless, Locking Unit 1150, CAN-Tastatur) + elektromechanische Schwenkgriffe. Vier Griffsysteme (Leistungsmatrix Basic → Stand-alone → Wired → Wireless):

| Griff | Bestell-Nr. | ID-Technologie | Versorgung | Maße H x B x T (mm) | Material / Farbe | Besonderheiten |
|---|---|---|---|---|---|---|
| iQdata e-lock Wireless 13,56 MHz | 7809010 | RFID 13,56 MHz (ISO 7816 u. a. Frequenzen a. A.), Fernöffnung, 4-Augen-Prinzip (2 Karten) | Batterie (min. 3 Jahre) | 240 x 40 x 26 | Polyamid/Zinkdruckguss; Griffkorpus schwarz, Schwenkhebel weißaluminium (RAL 9006) | Funk zu Access Unit Wireless; bis 1.200 Griffe je Control Unit; Türkontakt-Option; mittlere LED im Sensorfeld ansteuerbar; Notöffnung via USB |
| iQdata e-lock Wired 13,56 MHz | 7809000 | RFID 13,56 MHz, Fernöffnung, 4-Augen-Prinzip | über Access Unit (RJ45) | 240 x 40 x 26 | wie oben | für SCHÄFER IS-1 optimiert; 2 Griffe je Access Unit; Notöffnung via USB |
| iQdata e-lock Stand Alone 13,56 MHz | 7809020 | RFID 13,56 MHz (Broschüre: 125 kHz oder 13,56 MHz) | 2x AAA-Batterie (min. 3 Jahre) | 240 x 40 x 26 | wie oben | Konfiguration per USB + Software (Karten, Zeitprofile, Protokolle); Speicher 2.000 Ereignisse (Broschüre S. 11: 500); LEDs grün/rot links/rechts; Notöffnung USB |
| iQdata e-lock 1150 (Basic) | 7809040 | keine – Freigabe durch 12-V-DC-Spannungssignal | 12 V DC, 180 mA; Kabel 4 m, RJ45 (Pin1 weiß +12 V, Pin2 braun 0 V, Pin3 gelb / Pin4 grün Reedkontakt) | 170 x 36 x 18 | Zinkdruckguss, schwarz | Mulden-Griff („kurz in die Mulde drücken"); grüne LED; Reedkontakt; Not-Schlüssel (Zylinderabdeckung wird zerstört); an Access Unit 7809100 oder Locking Unit 1150 7809140 |

RFID-Kartenstandard (MIFARE/DESFire/LEGIC/HID iCLASS): **nicht gefunden** – Hersteller nennt nur „13,56 MHz" bzw. „ISO 7816 auf Anfrage"; Broschüre S. 11 nennt für Stand-Alone zusätzlich 125-kHz-Option. „HID" in „Access Unit HID" deutet auf HID-kompatible Leser hin [I], nicht bestätigt. PIN: über CAN-Tastatur 7809340 bzw. PIN-Codes in e-lock Software.
Zubehör: iQdata RFID-Karte 13,56 MHz **7809300** (EAN 4051273616012, Händler tandmore.de); iQdata Türkontakt e-lock **7809320**; iQdata Türkontakt 1150 **507809330**; iQdata Steckernetzteil 12 V **7809350**; iQdata Tastaturkabel 3 m **7809370**; iQdata e-lock Software **7809200**.

#### 3D-/Visuelle Details e-lock-Griffe [V aus Maßzeichnung Datenblätter + Website-Bild `Security-Tuerschliesssysteme-860x548px.jpg`]
**Schwenkgriff Wireless / Wired / Stand Alone (gleiches Gehäuse)**
- Außenmaß **240 (H) x 40 (B) x 26 (T) mm**, Sockelplatte 2 mm (+0/−0,5) auf Türblatt; Kontur: Langloch-/Stadionform (oben und unten Halbkreis R = 20 mm), Front leicht gewölbt (dicker oben, flacher unten – Seitenansicht zeigt Keilform) [V].
- Griffkorpus **schwarz** (Polyamid, feinstrukturiert matt); eingesetzter **Schwenkhebel weißaluminium (≈ RAL 9006)**: länglich, oben halbrund, ca. 25 x 125 mm sichtbare Fläche [I aus Zeichnung], liegt in der unteren ~2/3 des Griffs [V].
- **Sensorfeld/RFID-Leser** oben: runde Taste/Sensorfläche Ø ≈ 16 mm [I] mit leuchtendem LED-Ring; horizontaler transparenter **Lichtstreifen** (LED-Lichtleiter) quer über die Griffbreite in Höhe des Sensors; darunter RFID-Symbol (Karte mit Funkwellen) aufgedruckt [V].
- Stand Alone: Sensor als Power-Taste (Symbol ⏻), unten QR-/DataMatrix-Code-Etikett [V]. Wired: Anschlusskabel unten aus dem Griff [V]. Wireless: ohne Kabel, sonst identisch [V].
- Position: Sensormitte 85 mm oberhalb der Hebeloberkante-Referenz; Türmitte („Mitte Tür") 50 mm unter der Schwenkhebel-Oberkante [V aus Zeichnung: Maße 85 und 50 bezogen auf Achse Sensor → Achse Hebelanfang → Türmitte].
- Kompatible Türausschnitte (Lochbilder) [V]: (a) 2 Rechteckausschnitte 25 x 50 mm mit 50 mm Steg, Bohrungen Ø 4,5 im Abstand 20 mm, 10 mm über/unter den Ausschnitten; (b) Langausschnitt 25 x 150 mm + 4x Ø 4,5 (20 mm Abstand, je 10 mm ober-/unterhalb); (c) 25 x 150 mm mit 9-mm-Rundkerben, Bohrungsabstand vertikal 171 mm. [I] Das entspricht dem Industriestandard-Ausschnitt 25 x 150 mm (EMKA/Rittal-kompatibel); in der Mediathek liegt ein EMKA-Zertifikat → Griffe vermutlich EMKA-OEM (nicht verifiziert).

**e-lock 1150 (Basic)**
- **170 (H) x 36 (B) x 18 (T) mm** Aufbau über Tür (GH = 18), Einbautiefe hinter der Tür 22 mm (Elektronikgehäuse), Türblattstärke Ts = 1–3 mm [V].
- Muldengriff: schwarzer Zinkdruckguss-Rahmen, rechteckig mit abgeschrägten Kanten, darin schwarzer ovaler Klappgriff; unten **grünes LED-Fenster** (rechteckig) im Griff; Schloss-Zylinderabdeckung; Vierkant-/Stangenschloss-Nocke hinten [V Foto].
- Ausschnitt: 2x 25 x 50 mm (Steg 50 mm) oder 25 x 150 mm [V]; Türmitte 50 mm unter Achse (30 mm von Oberkante) [V].

**Units (Control/Access/Locking)**: flache lichtgraue Metallgehäuse (33 mm hoch) mit seitlichen Befestigungslaschen, Front mit RJ45-Buchsen (CAN In/Out), DC-Buchse, LEDs; Access Unit Wireless mit schwarzer Stabantenne; Control Unit mit Sub-D9 (RS232) Front [V Foto S. 10].

Bild-URL Griffe: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/Bilder/Angebot/Security/Security-Tuerschliesssysteme-860x548px.jpg (v.l.n.r.: Stand Alone, Wired, Wireless, 1150).

### 5.2 Steuer-/Zugangsmodule [V]
| Modul | Bestell-Nr. | Funktion | Versorgung | Anschlüsse | Maße H x B x T (mm) | Farbe |
|---|---|---|---|---|---|---|
| iQdata Access Unit HID | 7809100 | 2 Griffe e-lock Wired direkt; LED-Ansteuerung über Klemmblock Rückseite; max. 32 Access Units/Control Unit; 64 Griffe/IP | 12–24 V DC, 200 mA + Ausgänge | 2x Griffausgang RJ45 (12 V/1 A oder 24 V/0,5 A); 2 Relais (10 V DC, 1 mA lt. Broschüre / 1 A lt. DB); 2x CAN (vorne) | 33 x 135 x 107 (Broschüre) – Datenblatt nennt 240 x 40 x 26 (offensichtlich Kopierfehler vom Griff) | lichtgrau |
| iQdata Access Unit Wireless EU | 7809120 | Funk 868 MHz (EU) / 922 MHz (USA/SG); bis 1.200 Funkgriffe; bis 15 weitere Units via RS485 (Reichweite) | 12–24 V DC (DB: 10–26 V), 200 mA | 2x CAN, 2x RS485, USB (Werksservice), ID-Switch, Antenne | 33 x 135 x 126 | lichtgrau |
| iQdata Control Unit | 7809130 | Zentrale; Web-Browser-Konfiguration; manipulationssicheres Ereignisprotokoll, RTC, NTP; SNMP v1/v2; 2 Alarm-Relais; redundante Versorgung | 12–24 V DC, 325 mA (DB: 12 V, 350 mA) | RS232 (Sub-D9, Front), USB, Ethernet 100 Mbit RJ45 (Rückseite), 2x CAN; 2 Relais 30 V DC/1 A bzw. 48 V AC/0,5 A | 33 x 140 x 123 (Broschüre) / 33 x 135 x 229 (Datenblatt) | lichtgrau |
| iQdata Locking Unit 1150 | 7809140 | bis 8 Griffe e-lock 1150 + 8 Statuskontakte; Öffnungsimpuls 40 V, max. 15 A, 30 ms | 12 V DC, 50 mA (300 mA kurz nach Öffnung) | 8 Griffausgänge, 2x CAN | 33 x 135 x 235 | lichtgrau |
| iQdata CAN Tastatur | 7809340 | PIN-Eingabe; 2-Faktor (PIN + Karte) | 12 V DC, 50 mA | CAN (Kabel 3 m RJ45/RJ11), DIP-Adressierung | 113 x 64 x 12 | Korpus schwarz, Tastenfeld weiß; Polyamid |
LED-Anzeigen Units [V]: CAN (normal an, blinkt bei Aktivität), STC bzw. NWR/NWT, CYC (Control Unit). Tastatur: rechte LED grün/rot (CAN), linke LED Status grün/gelb.
Hinweis: Die Units haben mit 33 mm Höhe und Montagewinkel das Format kleiner Hutschienen-/Rahmenmodule; alle 135 mm breit [V].

### 5.3 Brandfrüherkennung / Löschung – TITANUS RACK·SENS® (Wagner) [V]
Quelle: IT_Security_06.12.2021_D.pdf S. 21–24

| Modell | Bestell-Nr. | HE | Funktion | Maße B x H x T (mm) | Gewicht | Löschmittel |
|---|---|---|---|---|---|---|
| TITANUS RACK·SENS® 44,45 mm (1 HE) | 7809400 | 1 HE | Ansaugrauchmelder (Brandfrühesterkennung), bis 5 Schränke über 10 Ansaugöffnungen | 482,6 x 43,6 x 300 | 6,4 kg | – |
| TITANUS RACK·SENS® 88,90 mm (2 HE) | 7809410 | 2 HE | Detektion + integrierte Löschung | 482,6 x 88,1 x 670 | 6,4 kg (lt. Broschüre, identisch – vermutlich ohne Löschmittel/Fehler) | NOVEC™ 1230 (3M); Broschüre nennt alternativ Stickstoff |
3D/visuell [V Foto Broschüre S. 22]: 19"-Einschub, Gehäuse schwarzgrau RAL 7021 mit **silbernen 19"-Griffen** links/rechts; Frontblende schwarz mit Aufschrift „Fire Protection System" und „TITANUS RACK·SENS"; LED-Balkenanzeige (gelb/grün) + Status-LEDs (rot/gelb/grün) links, rundes Bedienkreuz, **rote 7-Segment-Anzeige** (2-stellig), rechts runde Schlüsselschalter/Taster; Ansaugrohr-Anschluss hinten [I]. 2-HE-Version 670 mm tief (Löschmittelbehälter integriert).
Website (Stand 2026): Seite „Brandfrüherkennung" nennt nur noch „Ansaugrauchmelder" und „Branddetektions- und Löschsystem" ohne Modell/Artikelnummer; Bild: https://www.schaefer-it-systems.de/fileadmin/_processed_/0/8/csm_Security_Brandfrueherkennung-860x548px_508c49e468.jpg. Aktuelle Produktbroschüre iQdata 09/2025 listet unter Security nur noch „Türschließsysteme, Zutrittssteuerung" [V] → TITANUS evtl. nur noch projektbezogen [I].
Gemeinsam: Betriebsspannung 15–30 V DC (Nenn 24 V); Ruhe 160 mA; Alarm 205 mA (1 HE) / 270 mA (2 HE); Anlaufstrom 190 / 300 mA; Kontakt 1 A/30 VA/30 V; 0–40 °C; Lager −5…45 °C; Stahlblech feuerverzinkt, **RAL 7021 schwarzgrau**; EN 54-20 Klassen A, B, C, VdS; LOGIC·SENS, PIPE·GUARD, 2 Alarmstufen; 6 optische Statusanzeigen Front („Betrieb", „Service/blocked", „Released", „Voralarm", „Alarm", „Störung"); potentialfreie Alarm-/Störungskontakte; VisuLAN-Ethernet-Modul vorbereitet; optionales Abschaltmodul; Löschmittelbehälter nach 97/23/EG, ADR, TRG-Rw.

---

### 5.4 Weitere Security-Bausteine (Systemebene) [V]
- Edge/Micro-DC: „19" extinguishing system with integrated battery" (Micro-DC-Übersicht EN), „Brandfrüherkennung und Racklöschung" in Micro DC 6/10/50 und Mini DC 10–30; Zutrittskontrolle stets „SCHÄFER e-lock stand-alone System" [V]. Modell der 19"-Löschanlage mit Batterie: **nicht gefunden** (evtl. TITANUS RACK·SENS 2 HE, nicht bestätigt).
- Mechanische Türschließsysteme: in Broschüren erwähnt („mechanischer oder elektronischer Basis") – gehören zum Rack-Zubehör (nicht Teil dieses Scopes).
- RMS-seitige Security-Sensoren: door probe 7808220, IR probe 7808270, vibration probe 7808260, alarm beacon 7808610 (siehe 3.4/3.6).

---

## 6. Kurzreferenz für den 3D-Konfigurator (Objekt → Einbaulage, Hüllmaß, Farbe)

| Objekt | Einbau | Hüllmaß (mm) | Farbe/Material | Status Daten |
|---|---|---|---|---|
| iFlex Smart/Basic vertikal | 0 HE, Rückseite/Seite neben 19"-Ebene, Einhängen an IS-1-Winkel | 65 (B) x 52,6 (T) x L (440–1.815 lt. Tabellen; Projekt bis ~2.400) | Alu eloxiert, Std. RAL 9005; opt. Blau/Rot/Gelb/Grün/Orange | [V] |
| iFlex 19" | horizontal 1,5 HE (65 mm hoch), 440 mm + Winkel | 65 x 105 („doppelte Tiefe") x 440 | wie oben | Tiefe 105 mm [I aus xFlex-DB] |
| xFlex | 0 HE vertikal / 1,5 HE horizontal | 65 x 52,5 (bzw. 105) x 209–2.400; Kommunikationsmodul 25 x 55 x 135 aufgesetzt | Schwarz/Rot/Blau/Grün/Gelb/Orange/Silber | [V] |
| EasyNet 19" | 1 HE | 44 (H) x 47 (T) x 482,6 inkl. Winkel (10": 254) | Alu, graue Kunststoffabdeckung | [V] |
| EasyNet vertikal | 0 HE | 44 x 47 x L (L **nicht gefunden**) | dto. | teilw. |
| iQdata Power MI/MIS/MIO/MIOS (alt) | 0 HE | 44 x 65 x 1.532–2.170 | Alu eloxiert | [V] |
| RMS 842+ | 1 HE 19" | 440 (+ Ohren → 482,6 [I]) x 44,45 x 79,4 | RAL 9005 Stahlblech | [V] |
| RMS 442 | Tischgerät / 1 HE mit Bracket 7808600 | 179 (LTE: 206) x 33,1 x 79,4 | RAL 9005 | [V] |
| RMS extension unit | Wand/Boden | 110 x 40 x 68 | RAL 9005 | [V] |
| RMS 64DI | Wand/Tisch/19" | 215 x 40 x 40 (ohne Kit) | RAL 9005 | [V] |
| Stab-Sensoren (temp/hum/door/leak/vibr./dry output) | am Rahmen verschraubt | 18 x 18 x 60 | cremeweiß PVC | [V] |
| Smoke probe / smoke-hum-temp | Decke/Winkel | Ø 100 x 45 | weiß | [V] |
| IR probe / pir-vibr-temp | Wand | 57 x 105 x 40 | cremeweiß | [V] |
| hum-temp CAN probe | Rahmen | 47 x 26 x 68 | – (Farbe nicht gefunden) | [V Maß] |
| Alarm beacon | Rahmen/Dach | 70 x 36 x 56 | Farbe nicht gefunden | [V Maß, Händler] |
| AdaptiveSensor | am Rack-Profil | 75 x 35 x 24,5 | schwarz (Bild) | [V] |
| iFlex Temp./Feuchte-Sensor 7869999 | Rahmen | Maße **nicht gefunden** | – | – |
| e-lock Wireless/Wired/Stand-Alone | Tür, Ausschnitt 25 x 150 | 40 x 240 x 26 | schwarz + Hebel RAL 9006 | [V] |
| e-lock 1150 | Tür | 36 x 170 x 18 (+22 hinter Tür) | schwarz | [V] |
| Control/Access/Locking Unit | Rahmen/Montagewinkel | 135–140 x 33 x 107–235 | lichtgrau | [V] (Widersprüche s. 5.2) |
| CAN-Tastatur | Tür/Rahmen | 64 x 113 x 12 | schwarz/weiß | [V] |
| TITANUS RACK·SENS 1 HE | 19" | 482,6 x 43,6 x 300 | RAL 7021 | [V] |
| TITANUS RACK·SENS 2 HE | 19" | 482,6 x 88,1 x 670 | RAL 7021 | [V] |
| Online-USV (Edge) | 19" | 3/6/10 kVA – HE/Maße **nicht gefunden** | – | – |

---

## 7. Bild-URLs (Herstellerwebsite)
- iFlex (Farbvarianten, Freisteller PNG 1200x610): https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/Bilder/Angebot/Power/iFlex-PDU.png
- EasyNet (Freisteller PNG 1200x750): https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/Bilder/Angebot/Power/EasyNet-Rack-PDU.png
- xFlex mit Kommunikationsmodul + AdaptiveSensor im Rack: https://www.schaefer-it-systems.de/fileadmin/_processed_/1/2/csm_SCHAEFER_IT_Systems_PDU_Sensoren_007cf1e2e0.jpg
- AdaptiveSensors Einsatzübersicht: https://www.schaefer-it-systems.de/fileadmin/_processed_/f/9/csm_AdaptiveSensors_34cced56f1.png
- IT-Power Teaser: https://www.schaefer-it-systems.de/fileadmin/_processed_/e/4/csm_It_Power_Teaser_f807f1f73b.png
- e-lock Griffe (Stand Alone, Wired, Wireless, 1150): https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/Bilder/Angebot/Security/Security-Tuerschliesssysteme-860x548px.jpg
- Brandfrüherkennung: https://www.schaefer-it-systems.de/fileadmin/_processed_/0/8/csm_Security_Brandfrueherkennung-860x548px_508c49e468.jpg
- Rack & Room Monitoring: https://www.schaefer-it-systems.de/fileadmin/_processed_/c/9/csm_Monitoring-Rack-Room_860x548px_582cb804ae.jpg
- DCIM: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/Bilder/Angebot/Monitoring/Monitoring-DCIM-860x548px.jpg
- Alarm beacon (Händler): https://webshop.unielektro.de/dasd/cv/media/WG_161lYe-OgQPk-BH6jNG-zVSDTN41whIMqZb3Dgno/item-medium/G97CQPOCHG5JPKJJAONKHNEGL0.jpg
- Detailfotos/Zeichnungen nur in PDFs: iFlex-Detail (Controller, Outlets, ÜSS) IT_Power_D.pdf S. 20–21; Inline-Meter + Montagewinkel S. 39; RMS-Fotos IT_Monitoring_06.12.22021_D.pdf S. 8–15; RMS-Anschlusszeichnungen 7808011/7808021 S. 4; e-lock-Maßzeichnungen e-lock-1150_pdb201905.pdf / e-lock-stand-alone-13_56-mhz_pdb201905.pdf S. 1; Units IT_Security_06.12.2021_D.pdf S. 10, 16–18; TITANUS S. 22–24.

---

## 8. Offene Punkte / Lücken („nicht gefunden")
1. USV: kein Katalogartikel (Hersteller, Modell, HE, Maße, Batterieerweiterung) – nur Leistungsklassen der Edge-Systeme (3/6/10/15/20/30/50 kVA, VFI-SS).
2. Powerbox 19" (Edge): HE, Maße, Artikelnummer nicht gefunden.
3. EasyNet: Längen der vertikalen Modelle, die 6 Gehäusefarben, Farbcode der Phasen-Steckdosen.
4. iFlex: Knopfabstand der Montageknöpfe, genaue Display-/Controllermaße, Maße Temp./Feuchte-Sensor 7869999; 19"-Tiefe (105 mm nur aus xFlex-DB abgeleitet).
5. xFlex: keine Standard-Artikelnummern (nur Konfigurator/Anfrage); Quad-Outlet-Maße.
6. RMS: Artikel 7808130, 7808330 nicht zuordenbar; LTE-Modem 7808650, 4-20mA/0-75VDC/AC-Probe-Maße fehlen; Front/Rück-Zuordnung RMS 222 nicht dokumentiert.
7. e-lock: RFID-Standard (MIFARE o. ä.) nicht genannt; Widersprüche Access Unit HID-/Control-Unit-Maße zwischen Broschüre und Datenblatt.
8. Fire: aktuelles Modell/Artikelnr. der „19"-Löschanlage mit integrierter Batterie" (Edge) nicht gefunden; TITANUS-2-HE-Gewicht offensichtlich fehlerhaft (6,4 kg identisch mit 1 HE).
9. Widersprüche dokumentiert: iFlex PDUs je IP 50 (DB 05.25) vs. 100 (Broschüre 04.24); RMS 442 Breite 179 vs. 206 mm (LTE); CAN-Bus 225 vs. 305 m; Stand-Alone-Ereignisspeicher 500 vs. 2.000.

---

## Quellen
Hersteller-PDFs (alle unter https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/…, abgerufen 28./29.09.2026):
- Datenblaetter/Power/IT_Datenblatt-xFlex-PDU-EN.pdf (Print 0221/04.25) – auch .com
- Datenblaetter/Power/IT_Datenblatt-xFlex-PDU-D.pdf
- Datenblaetter/Power/IT_Flyer_xFlex_PDU_D.pdf (Dr.-Nr. 0171/11.24)
- Datenblaetter/Power/Quickstart_Guide_xFlex_PDU.pdf
- IT_Flyer_Quad-Outlet_D.pdf (Dr.-Nr. 0168/11.24)
- Datenblaetter/Power/IT_Flyer_Adaptive_Sensoren_D.pdf (Dr.-Nr. 0177/04.25)
- Datenblaetter/Power/IT_Manual_AdaptiveSensors_DE.pdf (Stand 20.05.2026)
- Datenblaetter/Power/IT_Datenblatt_iFlex-PDU_D.pdf (Druck 0087/05.25)
- Datenblaetter/Power/SCHAEFER_IT_Systems_Bedienungsanleitung_iFlex_PDU_20240612.pdf
- Datenblaetter/Power/IT_Power_D.pdf (Dr.-Nr. 0106/04.24)
- Datenblaetter/Power/Bedienungsanleitung_EasyNet-PDU_Basic_DE.pdf
- IT_Gesamtkatalog_D.pdf (Dr.-Nr. 0135/12.21) – Vorgänger-PDUs iQdata Power, Monitoring, Security
- IT_Monitoring_06.12.22021_D.pdf (12/2021)
- Datenblaetter/Monitoring/7808011_iQdata_RMS_442_mit_LTE-Modem.pdf (28.11.2022)
- Datenblaetter/Monitoring/7808021_iQdata_RMS_842__mit_LTE-Modem.pdf (28.11.2022)
- Datenblaetter/Monitoring/Bedienungsanleitung_RMS_DE.pdf (16.08.2019)
- Konformitserserklaerungen/EU-Konformitaetserklaerung-SAS-7808010-7808650___Stand_03.2026_.pdf; …-SAS-7808020.pdf
- IT_Security_06.12.2021_D.pdf (12/2021)
- Datenblaetter/Security/access-unit-hid_pdb201905.pdf, access-unit-wireless-eu_pdb201905.pdf, can-tastatur_pdb201905.pdf, control-unit_pdb201905.pdf, e-lock-1150_pdb201905.pdf, e-lock-stand-alone-13_56-mhz_pdb201905.pdf (Stand 03.12.2018)
- iqdata-it-201607de.pdf (trotz Dateiname: Dr.-Nr. 0124/09.25)
- SCHAEFER_IT-Systems_Edge_UEbersichtsbroschuere-DE.pdf (Dr.-Nr. 0093/04.26)

Website-Seiten:
- https://www.schaefer-it-systems.de/de/angebot/it-power/ · …/it-power/iqdata-rack-pdu/ · …/it-power/xflex-rack-pdu/ · …/power/power-basic/ · https://www.schaefer-it-systems.de/de/pdu-konfigurator/
- https://www.schaefer-it-systems.de/de/angebot/monitoring/ · …/monitoring/rackroom/ · …/monitoring/dcim/ · …/monitoring/data-center-monitoring/
- https://www.schaefer-it-systems.de/de/angebot/security/ · …/security/brandfrueherkennung/ · …/security/intelligente-tuerschliesssysteme/
- https://www.schaefer-it-systems.de/de/edge-computing/micro-data-center/micro-dc-2/ (…-6, -10, -50) · …/mini-data-center/mini-dc-10/ (…-15, -20, -30) · https://www.schaefer-it-systems.com/en/offer/micro-data-centre/
- https://www.schaefer-it-systems.de/de/glossar/usv/
- Pressemeldung xFlex 08.04.2025: https://www.schaefer-it-systems.com/en/newsroom/detail/efficient-power-management-rethought/ ; https://www.hartware.de/2025/04/08/intelligentes-powermanagement-im-rack-die-neue-xflex-rack-pdu-serie/

Händler (nur ergänzend, markiert):
- https://www.unielektro.de/SCHAEFER-iQdata-RMS-alarm-beacon--item-22423683
- https://dcorbis.com/rz-infrastruktur/racks/zubehoer/rackmonitoring/iqdata-rms-ac-monitor-probe-de/
- https://www.tandmore.de/Installation/Schaefer-IT-Systems/Schaefer-IT-Systems-7809300-iQdata-RFID-Karte-13-56-MHz-Zubehoer::904890.html
