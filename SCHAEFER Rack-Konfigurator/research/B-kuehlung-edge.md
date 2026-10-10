# B – Kühlung (Cooling) & Edge – SCHÄFER IT-Systems

Stand: 2026-09-29 · Recherche-Agent B · STATUS: IN ARBEIT (Zwischenstand 3 – Web DE/EN, Cooling-Katalog, Gesamtkatalog 12/2021, Netzwerk-Katalog 12/2021, Datenblätter, Manuals DLC/BackCooler, Edge-Konfigurator, Produktbilder visuell ausgewertet)

Legende: **[V]** = verifiziert (Quelle genannt) · **[I]** = abgeleitet/inferiert (nicht offiziell, für 3D-Modell) · **n. g.** = nicht gefunden
Basis-URL für alle Bild-/PDF-Pfade: `https://www.schaefer-it-systems.de` · Edge-Konfigurator-Assets: `https://www.schaefer-it-systems.de/edge-configurator/assets/...`

Hauptquellen (Kürzel):
- **[W-xxx]** Webseite `/de/angebot/cooling/xxx/` bzw. `/de/edge-computing/...` (abgerufen 2026-09-28)
- **[KAT-C]** Prospekt „IT-Cooling – Intelligente Klimatisierung für Ihr Rechenzentrum", 80 S.: `/fileadmin/Redakteur/IT/PDFs_Mediathek/IT_Cooling_DE.pdf` (älterer Stand, noch „In-RackCooler", Kaltwassersätze R410A)
- **[DB-FL]** Produktdatenblatt Filterlüfter & Austrittsfilter (Stand 21.03.2019): `/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Filterluefter/filterluefter-und-austrittsluefter_pdb201905.pdf`
- **[DB-DLC]** Technische Daten InRack DLC Standard/Extreme (Dr.-Nr. 0223/03.25): `/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/InRackcooler/IT_Datenblatt-DLC-System-D.pdf`
- **[FL-DLC]** Flyer InRack DLC (Dr.-Nr. 0174/03.25): `.../InRackcooler/IT_Flyer_DLC-Systeme_D_FINAL_28.02.2025.pdf`
- **[MAN-DLC]** Manual InRack DLC: `.../InRackcooler/SCHAEFER_IT_Systems_Manual_In-Rack-DLC.pdf`
- **[DB-KWS]** Technische Daten Kaltwassersatz mit natürlichem Kältemittel (Dr.-Nr. 0226/04.25): `.../Kaltwassersaetze/IT_Datenblatt-Kaltwasser-D.pdf`
- **[FL-PCR]** Flyer ProtectaCool Rack (Dr.-Nr. 0238/05.26): `.../ProtectaCool_Rack/SCHAEFER_IT-Systems_Flyer_PROTECTA_COOL_RACK_DE.pdf`
- **[FS-DLC-TK]** Factsheet Direct Liquid Cooling (SCHÄFER + Thomas-Krenn): `.../Direct_Liquid_Cooling/SCHAEFER_IT-Systems_factsheet_direct_liquid_cooling_DE.pdf`
- **[BR-EDGE]** Broschüre Edge Computing (Dr.-Nr. 0093/04.26): `/fileadmin/Redakteur/IT/PDFs_Mediathek/SCHAEFER_IT-Systems_Edge_UEbersichtsbroschuere-DE.pdf`
- **[EK]** Edge-Konfigurator (Angular-App) `https://www.schaefer-it-systems.de/edge-configurator/` – Daten aus `assets/i18n/de.json` und Chunk `652.1a4c749855f78729.js` (Objekt `p_configuration`)

---

## 0. Portfolio-Übersicht Cooling [V]

| Produkt | Kühlleistung | Medium | Montageort / Bauform | Quelle |
|---|---|---|---|---|
| Filterlüfter + Austrittsfilter | < 4 kW (Rack) | Luft, IP54 | Rack-Seitenwand (Ausschnitt) | W-filterluefter, DB-FL |
| Aktivlüfter (Dachlüfter-Modul 2-fach) | – | Luft | Rack-Dach (vorbereitetes Dachblech) | KAT-C S. 26 |
| 19"-Lüftereinschub 1 HE (6 Lüfter) | – (900 m³/h) | Luft | 19"-Ebene | KAT-C S. 27 |
| WallCooler | 4 kW | Kaltwasser/Glykol | seitlich am Rack (300 mm breit) | W-wall-cooler, KAT-C S. 29–31 |
| Einhausung Kalt-/Warmgang | < 10 kW/Rack | Luft | Gang zwischen Rackreihen | W-einhausung, KAT-C S. 14–27 |
| Slot-InCooler | 10 kW | Wasser/Glykol | IM Rack zwischen 19"-Ebene und Seitenwand (105 mm) | W-slot-in-cooler, KAT-C S. 33–35 |
| SideCooler Economy | 10 / 30 kW | Wasser/Glykol | neben Rack (300 mm) | KAT-C S. 37–39 |
| SideCooler Enterprise | 30 / 40 kW | Wasser/Glykol | neben Rack (300 mm) | W-sidecooler-enterprise, KAT-C S. 41–47 |
| SideCooler HPC | 60 kW | Wasser/Glykol | neben Rack (300 mm) | KAT-C S. 49 |
| SideCooler DX | 4,5 / 8 / 10 / 15 / 20 / 28 kW | Kältemittel R410A/R32 (+ Außengerät Mitsubishi) | neben Rack (300 mm) | W-sidecooler-dx, KAT-C S. 51–55 |
| BackCooler (passiv) | 19 / 23 / 30 kW | Kaltwasser | ersetzt Rücktür (120 mm tief) | W-backcooler, KAT-C S. 57–59 |
| Inside Ventilation-Unit (IVU) | (Zubehör BackCooler, bis 30 kW) | Luft | Innenseite BackCooler | W-inside-ventilation-unit, KAT-C S. 60–61 |
| InRack DLC Standard | 50 kW (@10 K) | Wasser (DLC) | 19"-Einschub 6 HE im Rack | DB-DLC |
| InRack DLC Extreme | 150 kW (@3 K) | Wasser (DLC) | 19"-Einschub 6 HE im Rack | DB-DLC |
| Manifoldsystem | – | Edelstahl-Verteiler | vertikal im Rack (1500/1800 mm) | W-manifoldsystem |
| Direct Liquid Cooling Rack (mit Thomas-Krenn) | bis 50 kW/Rack | hybrid Wasser+Luft | Komplett-Rack („Micro DC 44-Server") | W-direct-liquid-cooling, FS-DLC-TK |
| ProtectaCool Rack (mit Spirotech) | ausgelegt für bis 150 kW/Rack | Wasseraufbereitung | eigenes IS-1-Rack | W-protectacool-rack, FL-PCR |
| Kaltwassersätze (R290) | 11,3 / 14,9 / 26,9 / 47,0 kW | Propan R290 | Außenaufstellung | W-kaltwassersaetze, DB-KWS |
| Freikühler | 15 / 25 / 30 / 40 / 49 kW | Glykol 33 % | Außenaufstellung | KAT-C S. 70–71 |
| Heat Exchanger | < 300 kW (CW) | Wärmeübertragerstation | Raum | nur Kachel auf W-kaltwasserkuehlung (keine Detailseite gefunden) |

Leistungsmatrix aus KAT-C S. 3 (kW pro Rack, Skala 5/10/30/40/60/~150): Lüfter → WallCooler → Slot-InCooler → SideCooler Economy → SideCooler DX → BackCooler → SideCooler Enterprise → SideCooler HPC → In-RackCooler HPC; Einhausung separat. Kühlmedien-Farbcode in der Grafik: Luft / Kältemittel (R410A/R32) / Kaltwasser.

---

## 1. Luftkühlung (Air Cooling)

### 1.1 Filterlüfter & Austrittsfilter (IP54) [V: DB-FL, W-filterluefter]
Überblick: Energiesparende Basiskühlung mit Umgebungsluft, integrierte Luftfilterung → IP54 bleibt erhalten. Montage über die Rack-Seitenwand, für geschlossene Racks, Kühlleistung < 4 kW (Web). Teil von „iQdata Rack – Zubehör".

| Merkmal | Filterlüfter klein | Filterlüfter groß |
|---|---|---|
| Artikel-Nr. Filterlüfter | **7680000** | **7680500** |
| Artikel-Nr. Austrittsfilter (passend) | **7681000** | **7681500** |
| Abmessungen H × B × T (Lüfter) | 148 × 148 × 64,5 mm | 250 × 250 × 126 mm |
| Abmessungen H × B (Austrittsfilter) | 148 × 148 mm | 250 × 250 mm |
| Betriebsspannung | 230 V 50/60 Hz | 230 V 50/60 Hz |
| Stromaufnahme | 0,11 A | 0,3 A |
| Leistungsaufnahme | 19/18 W (50/60 Hz) | 45/39 W |
| Drehzahl | 2650/3100 U/min | 2760/3030 U/min |
| Temperaturbereich | –10 … +50 °C | –10 … +50 °C |
| Lebensdauer | 27.500 h | 40.000 h |
| Schallpegel | 42 dB(A) | 52 dB(A) |
| Luftfördermenge freiblasend | 63 m³/h | 250 m³/h |
| Staubabsorption (10 µm) | 85 % | 85 % |
| Zulassungen | CE / UL / CSA | CE / UL / CSA |
| Material | Kunststoff UL94 V0 | Kunststoff UL94 V0 |
| Farbe | RAL 7035 (Datenblatt: „pulverbeschichtet, RAL 7035") | RAL 7035 |
| Lieferumfang | 1× Filterlüfter, 1× Adapterkabel auf C13, 1× Montagematerial | dto. |

Ausschnittmaße für die Seitenwand: **n. g.** (Datenblatt nennt keine Ausschnittmaße). [I] Branchenüblich für 148er-Filterlüfter ca. 125 × 125 mm, für 250er ca. 224 × 224 mm – NICHT von SCHÄFER bestätigt.
Netzwerk-Katalog (S. 37): Filterlüfter „zur vertikalen Belüftung von geschlossenen Schalt-, Server- und Netzwerkschränken … durch mechanisches Drehen des Lüfters saugend und blasend verwendbar". [V]
3D/Visuell [V aus Produktfoto `Filterluefter_743x565px.jpg`, geprüft]: quadratischer Kunststoffrahmen lichtgrau (≈RAL 7035), leicht erhabener umlaufender Rahmen (~10 % der Kantenlänge), darin **ca. 16–17 horizontale, nach unten geneigte Lamellen**, mittig durch einen schmalen **senkrechten Steg in zwei Felder** geteilt; sitzt auf einer Rack-Seitenwand mit vertikalen Sicken/Prägungen. Austrittsfilter: gleiche Optik (ohne Motor, geringere Bautiefe [I]). Beim **Micro DC 2** ist ein solches Lamellengitter als **vorstehender Kasten unten an der Rack-Frontseite** zu sehen (Produktbild Micro-MDC2) – Konfigurator: „In der Fronttüre sind 2 aktive Lüftermodule integriert … Luftaustritt in der Rücktür".
Kompatibilität: IS-1 Seitenwände (Ausschnitt) [V Web: „Montage in Rackseite"]; PX: n. g.
Bilder: `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/Filterluefter_743x565px.jpg` · `/fileadmin/_processed_/c/e/csm_Filterluefter_860x548px_eebb2d2120.jpg` · `/fileadmin/_processed_/6/a/csm_Filterluefter-382x352px_4f9ae6c660.jpg`

### 1.2 Aktivlüfter (Dachlüfter), Thermostat [V: KAT-C S. 26]
- **Aktivlüfter Lüftermodul 2-fach: Bestell-Nr. 7719300**; Ersatzlüfter 7719100; Netzanschlussleitung 2,0 m 6763200.
- Vertikale Belüftung von Schränken, Montage in vorbereitetem Dachblech; ein Modul = 2 Lüfter; Module kaskadierbar; verschraubtes Gehäuse (Einzellüfter tauschbar).
- Gehäuse Stahlblech 0,75 mm verzinkt; Schutzgitter ABS.
- Lüfter: 230 VAC 50/60 Hz; 22/21 W; 162/195 m³/h freiblasend je Lüfter; –20…+70 °C; max. 45/50 dB(A) je Lüfter.
- **Thermostat für Lüfteransteuerung 6763000**: vorverdrahtet Plug&Play, Einstellbereich 0–60 °C, 6 A/230 VAC, IP30; Lieferumfang Thermostat + Anschlussbox.
- Modulmaße: **n. g.** im Cooling-Katalog (siehe ggf. Netzwerk-/Gesamtkatalog, Abschnitt 1.4).

### 1.3 19"-Lüftereinschub & Drehzahlregler 1 HE [V: KAT-C S. 27]
| | 19" Drehzahl-/Temperaturregler 1 HE | 19" Lüftereinschub 1 HE |
|---|---|---|
| Bestell-Nr. | **6670500** | **6670520** (6 Lüfter) |
| Einbautiefe | 210 mm | 375 mm |
| Frontplatte / Gehäuse | 482,6 mm (19") / 437 mm | 482,6 mm / 437 mm |
| Höhe | 1 HE | 1 HE |
| Spannung | 110–240 VAC 50/60 Hz | 230 VAC 50 Hz |
| Leistung | max. 250 W Schaltleistung / ~1 W Leerlauf | max. 124 W |
| Luftleistung | – | max. 900 m³/h, Axiallüfter kugelgelagert, 50.000 h @25 °C |
| Anzeige | LC-Display, Hintergrund grün → rot bei Sollwert-Überschreitung, blinkt rot bei Alarm | dto. |
| Alarm | 1 Wechsler 24 VUC/5 A | dto. |
| Sensor | PTC KTY81-2, 1,5 m | dto. |
| Material/Farbe | Gehäuse verzinkt; Frontblende pulverbeschichtet **RAL 9005** | dto. |
| Anschluss | rückseitig Kaltgerätekontakte | dto. |

### 1.4 Lüfter-Vorbereitung in Racks & Lüfter für PX / NT Box [V: Netzwerk-Katalog IT_Netzwerk_D_06.12.2021.pdf (NK), Gesamtkatalog IT_Gesamtkatalog_D.pdf Dr.-Nr. 0135/12.21 (GK)]
Webseite `/de/netzwerktechnik/netzwerktechnik-systemzubehoer/luefter-netzwerkschrank/` nennt Einschublüfter, Dachlüfter, Bodenventilatoren, 2-fach-Lüftereinheiten (ohne Daten).
- **IS-1 Netzwerkschrank (Komplettschrank)**: Dach zweiteilig mit Stanzungen für Kabeleinführungen seitlich (nicht bei B 600) und hinten sowie **für bis zu 6 Lüfter** (GK S. 14).
- **IS-1 Dach 2-teilig mit Kabeleinführung und Lüftervorbereitung IP20** (GK S. 40): vorgelaserte Ausbrüche für **max. 6 Lüfter** (bei Tiefe 600 nur **4 Lüfter**), Spaltmaß ca. 0,2 mm, Bürstenleiste TPE-V/PP, Stahl 1,5 mm. Bestell-Nr. (B×T, 7035/9005): 600×600 506705020/506705080; 600×800 506715020/506715060; 600×900 506720020/506720080; 600×1.000 506720120/506721120; 600×1.200 506720250/506720260; 700×1.000 506522120/506522150; 700×1.200 506523120/506523150; 800×600 506905030/506905060; 800×800 506915030/506915060; 800×900 506920030/506920080; 800×1.000 506920120/557006102; 800×1.200 506920220/506920250. (Dach geschlossen IP54 und Distanzbolzen 506715000 siehe Agent Rack.)
- **PX Rack**: Dach mit „Vorlaserungen für bis zu sechs Lüfter", Lüfterfeld zum Ausbrechen (NK S. 8–11). Max. Lüfteranzahl je Tiefe: **T 600 → 4 Lüfter, T 800/1.000 → 6 Lüfter** (gilt für B 600 und B 800, H 1.200 und 2.000). Die Lüfter selbst = Aktivlüfter-Modul 2-fach 7719300 (siehe 1.2; „Nicht für NT Box").
- **NT Box (Wandgehäuse)**: Bürstenleisten oben/unten gegen **Flanschplatte mit 2 Aktivlüftern 7100700** austauschbar: je Lüfter 50/60 m³/h, 230 V 50/60 Hz, 14,5/14 W, 35 dB(A); Flanschplatte geschlossen 7100800 (Stahl 1,5 mm, RAL 7035); Netzkabel Schuko-C13 6763200; Thermostat 6763000 (NK S. 33).
- **NT Box Slimline**: **Slimline Lüfter 7719400**: 230 V, 165 m³/h, 25 W, 45 dB(A), **B × H × T 120 × 20 × 120 mm**, 2 Schutzgitter, 100 mm Kabel mit C13 (nur NT Box Slimline) (NK S. 34). Dach/Boden „vorbereitet für Lüftermontage".
- **NT Mini Rack**: „vorbereitetes Dach für zusätzliche Bürstenleiste oder Lüfter" (NK S. 25).
- **19"-Temperaturanzeige 1 HE** 7976100 (7035) / 7976150 (9005): 2-stelliges LED-Display, 13 mm Ziffern, 2 NTC-Fühler, –49…+99 °C (NK S. 36).

3D-Hinweis Aktivlüfter/Dachlüfter [I]: Aktivlüfter-Modul sitzt in einem rechteckigen Ausbruch im Dachblech (2 Lüfter nebeneinander), Schutzgitter ABS schwarz; Lüfter-Nennmaß **n. g.** (Luftleistung 162/195 m³/h passt zu 120er-Lüftern [I]).

---

## 2. Einhausung (Kaltgang / Warmgang) [V: W-einhausung, KAT-C S. 14–25]

### 2.1 Überblick
- Kühlleistung < 10 kW pro Rack; modular; Kalt- ODER Warmgang; Einhausung gegen Decke oder Wand; herstellerunabhängig (optimiert für IS-1).
- Standardabmaße: **Gangbreite 1.000 – 1.800 mm** (Standardstufen 1.000 / 1.200 / 1.800), **Schrankhöhe 2.000 – 2.600 mm**; Racks 2.000 oder 2.200 mm + Sockel 100 oder 200 mm (über Türverlängerungen/Abdeckungen).
- Türen passend für alle IS-1 Racks **ab Tiefe 1.000 mm**.
- Farben aller Blechteile: **RAL 7035 Lichtgrau** oder **RAL 9005 Tiefschwarz** (pulverbeschichtet); Aluminiumprofile eloxiert (silber).
- Sandwichelement: 1 mm Stahlblechschalen + 20–30 mm Styrodurfüllung (Türen 30 mm, Dacherhöhung/Abschluss 20 mm).
- Dach: Polycarbonat 6 mm B1 (Katalogtext S. 16: „UL94 HB, halogenfrei"), transparent; Auflage Alu-T-Profil 50 × 50 × 2 mm.
- Regelung: Reglerbox „AREA Controller" (2 potenzialfreie Kontakte, 4 analoge Eingänge für Strömung, 4 digitale Eingänge für Türen/Rauchschalter/Leckage), steuert Drehzahl der Klimageräte (herstellerunabhängig).

### 2.2 Komponenten & Bestellnummern [V: KAT-C S. 18–24]

**Schiebetür zweiflügelig, mechanisch** (Muschelgriffe beidseitig, großes Sichtfenster, SmartStop, Selbstschließung; lichte Breite ≈ Gangbreite – 150 mm, lichte Höhe ≈ 2.000 mm; Türblatt 1 mm Stahlschale + 30 mm Styrodur, Fenster ESG 3 mm, Blenden 1,5 mm)
| Höhe | Gangbreite | RAL 7035 | RAL 9005 |
|---|---|---|---|
| 2.000 | 1.000/1.200 | 506340000 | 506340050 |
| 2.000 | 1.800 | 506340700 | 506340750 |
| 2.200 | 1.000 | 506340600 | 506340650 |
| 2.200 | 1.200 | 506340300 | 506340350 |
| 2.200 | 1.800 | 506340900 | 506340950 |

**Schiebetür zweiflügelig, elektrisch** (push-to-open/close, synchron, Offenhaltezeit 0–30 s, 230 VAC, Öffnen ≈ 0,4 m/s, Schließen ≈ 0,2 m/s, Zugkraft 30 N, externe Ansteuerung BMA/Taster)
| Höhe | Gangbreite | RAL 7035 | RAL 9005 |
|---|---|---|---|
| 2.000 | 1.000/1.200 | 509122000 | 509122050 |
| 2.000 | 1.800 | 509182000 | 509182050 |
| 2.200 | 1.000 | 509102200 | 509102250 |
| 2.200 | 1.200 | 509122200 | 509122250 |
| 2.200 | 1.800 | 509182200 | 509182250 |

**Türverlängerung für Schiebetür zweiflügelig** (für Sockel H100/H200; Paar re+li): H100 506345000 / 506345050 · H200 506346000 / 506346050
**Schiebetürabdeckung oben** (für Dacherhöhung H200; Stahlblech 1,5 mm): GB 1.000 506344000/506344050 · GB 1.200 506344100/506344150 · GB 1.800 506344200/506344250
**Schiebetür einflügelig** (Einhausung gegen Wand; Soft-Close):
| Höhe | Gangbreite | RAL 7035 | RAL 9005 |
|---|---|---|---|
| 2.000 | 1.000 | 506344650 | 506344670 |
| 2.000 | 1.200 | 506344660 | 506344680 |
| 2.200 | 1.000 | 506344690 | 506344720 |
| 2.200 | 1.200 | 506344710 | 506344730 |

**Türverlängerung Schiebetür einflügelig** (H100/H200 × GB 1.000/1.200): 100/1.000 506347000/506348000 · 100/1.200 506347010/506348010 · 200/1.000 506347050/506348050 · 200/1.200 506347060/506348060
**Flügeltür zweiflügelig** (Bügelgriffe, Türschließer mit Feststeller ≈120°; lichte Maße B 1.000 × H 2.000 mm; Rahmen Alu-Strangpressprofil 40 × 40 mm, Füllung Alu-Verbund 3 mm, Abdeckungen Stahl 2 mm, Fenster PC 4 mm B1). Tabellenzuordnung [I, Layout S. 20]:
| Höhe | Gangbreite | RAL 7035 | RAL 9005 |
|---|---|---|---|
| 2.000 | 1.000 | 6349000 | 6349050 |
| 2.000 | 1.200 | 6349100 | 6349150 |
| 2.000 | 1.800 | 6349300 | 6349350 |
| 2.200 | 1.000 | 6349400 | 6349450 |
| 2.200 | 1.200 | 6349500 | 6349550 |
| 2.200 | 1.800 | 6349700 | 6349750 |

**Gangdach** (PC-Platte 6 mm/B1 + Alu-T-Profil 50×50×2, 2 Vorreiber, Dichtmaterial). Länge L = Dachelementbreite passend zur Rackbreite [I] (L300 = Rasterelement, z. B. für LED-Tausch):
| Gangbreite | L 300 | L 600 | L 700 | L 800 |
|---|---|---|---|---|
| 1.000 | 506341300 | 506341600 | 506341000 | 506341920 |
| 1.200 | 506341700 | 506341100 | 506341900 | 506341400 |
| 1.800 | 506341800 | 506341200 | 506341910 | 506341500 |

**Dacherhöhung** (Sandwich L 2.400 mm + Alu-F- und L-Profil L 2.400): H100 506345100/506345150 · H200 506345200/506345250
**LED-Beleuchtung** (ersetzt ein Dachelement B 300): GB 1.200 → 506342100, GB 1.800 → 506342180; 50 W, 220–240 V, 4.000–4.500 K, Ra > 80, 4.450 lm, **1.197 × 297 × 50 mm**, Korpus Stahlblech, Abdeckung Acrylglas, IP20, 40.000 h.
**Wandauflagewinkel** L 2.400 mm (Alu-L 50×50×2): 506356250
**Gangabschlusselement** (3 Sandwichelemente H 800 × L 1.200/1.800, für Ganghöhe bis 2.400): bis GB 1.200 506349000/506349050 · bis GB 1.800 506350100/506350150
**Ausgleichselement** (2 Sandwich B 800 × H 1.200; Lücken/Säulen): bis 800 mm 506344300/506344350
**Installationsadapter** (in Dacherhöhung; Gummimembran DG53 bei H200 / DG36 bei H100): H100 506349100/506349150 · H200 506349200/506349250
**Dachinstallationsleiste** B 200 mm (Stahl 1,5 mm): GB 1.000 506349300/506349350 · 1.200 506349400/506349450 · 1.800 506349600/506349650
**Strömungssensor** bidirektional 506347100 (±5 m/s → 0–10 V, 12–26,4 V DC, IP65, Ø 9 × 110 mm, Kabel 5 m)
**Temperatursensor PT1000** 2 m 506347200 · 3 m 506347300 · 5 m 506347500 (V4A-Hülse Ø5 × 50 mm, IP65, –35…+105 °C)
**Rauchschalter** 506347600 (weiß RAL 9010, IP42, 18–28 V DC) · **Leckagesensor** 506347650 (64 × 15,6 × 12,7 mm, Kabel 3 m)
**Gitterrostplatte** 597 × 597 × 40 mm, 80 % frei, Masche 33 × 33 mm: 6351400 / 6351450
**19"-Blindblenden**: Kunststoff 1 HE (10 Stk) 7978400/7978450; SnapIn Stahl 1 HE (VE10) 507976000/…050, 2 HE (VE5) 507976500/…550, 3 HE (VE5) 507977000/…050, 5 HE (VE2) 507976800/…850; Kabeleinführblende SnapIn mit Bürste 1 HE 507977600/507977650
**AirTube / AirDuct** (Switch-Luftführung, RAL 9005, Stahl 1,5 mm): auf Anfrage; AirDuct 1/2/3 HE.

### 2.3 3D-Hinweise Einhausung
- [V Bild `Cooling-Einhausung.jpg`] Referenzdarstellung: **Kaltgangeinhausung** zwischen zwei Reihen schwarzer Racks (RAL 9005) auf Doppelboden mit Lochplatten; Gangdach aus transparenten, leicht bläulich getönten Platten mit dunklen Querprofilen; Stirnseite mit **zweiflügeliger Tür mit großen Glasfenstern**; Racks mit Glas-Fronttüren. Luftführung: Kaltluft blau aus Doppelboden in den Gang, Warmluft rot nach hinten/oben.
- [I] Gangdach = transparente, leicht milchige PC-Platten in Querrichtung, getragen von eloxierten Alu-T-Profilen auf den Rackdächern; Dachplatten-Teilung = Rackbreiten (600/700/800) bzw. 300-er Füllelement.
- Schiebetür: 2 Flügel, großflächige Sichtfenster (ESG klar), Muschelgriffe, Schienenträger/Blende oben über dem Türdurchgang; Farbe wie Racks.
- Dacherhöhung H100/H200 = umlaufendes Sandwichband über den Racks, wenn Gangdach höher liegen muss.
- Bilder: `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/Cooling-Einhausung.jpg` · `/fileadmin/_processed_/a/0/csm_Cooling-Einhausung_1720x548px_0c4aded469.jpg` · `/fileadmin/_processed_/e/3/csm_Einhausung-382x352px_e64f4f3d0c.jpg` · `/fileadmin/_processed_/e/9/csm_einhausung-kaeltemittelverordnung_828x450_a710dfabbb.jpg`

---

## 3. Wassergekühlte Rack-Kühlgeräte (CW)

### 3.1 WallCooler [V: KAT-C S. 29–31, W-wall-cooler]
| Parameter | Wert |
|---|---|
| Nennkühlleistung (VL 15 °C / RL 21 °C) | 4 kW |
| Kaltwasservolumenstrom | 0,57 m³/h |
| Medium | Wasser / Wasser-Glykol bis 33 % |
| Druckverlust wasserseitig | 30 kPa |
| Max. Betriebsdruck | 10 bar |
| Max. Luftvolumenstrom | 1.850 m³/h |
| Anschluss Kaltwasser / Kondensat | ¾" (DN20) / ½" (DN15) |
| B × T × H | **300 × 800 × 1.500 mm** (Katalog) – Web nennt T 1.000 mm (Widerspruch!) |
| Gewicht | 85 kg |
| Ventilatoren | 2 EC (n+1 redundant) |
| Max. Leistungsaufnahme | 340 W, 230 V/1~/50 Hz |
| Schutzart | IP54 (Web) |
Bestell-Nr.: IS-1 SC WallCooler links 4KW CL 300×1.500×800: **B57315082710003** (7035) / **B57315082715003** (9005); rechts: B57315082710004 / B57315082715004.
Zugehörige IS-1 WallCooler-Seitenwände (Rack H × T): 2.000×1.000 li 526201010/…015, re 526201020/…025; 2.000×1.200 li 526201210/…215, re 526201220/…225; 2.200×1.000 li 526221010/…015, re 526221020/…025; 2.200×1.200 li 526221210/…215, re 526221220/…225.
Funktion/3D: saugt warme Abluft hinten an, bläst gekühlt seitlich nach vorn; Bedienung/Wartung von vorn; Display in Tür integriert (Zulufttemperatur, LED Störung); Kippschutzkonsole bei Einzelrack. Kompatibilität: IS-1 (Seitenwand mit Ausschnitt).
Visuell [V Bild geprüft]: schwarzer (RAL 9005) quaderförmiger Kasten 300 breit, **nur ~1.500 mm hoch** (kürzer als das Rack), seitlich an ein schwarzes IS-1 Rack angebaut und **auf einem offenen Stahl-Untergestell/Konsole** (Beine) stehend, sodass Oberkante ≈ Rack-Oberkante [I]; Front mit kleinem rechteckigem Display-Fenster oben, Schwenkhebelgriff mittig, Scharniere schwarz. Bild: `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/wallcooler_743x565.jpg`

### 3.2 Slot-InCooler [V: KAT-C S. 33–35, W-slot-in-cooler]
| Parameter | Wert |
|---|---|
| Nennkühlleistung (15/21 °C) | 10 kW |
| Volumenstrom | 1,8 m³/h |
| Druckverlust | 85 kPa; max. 10 bar |
| Max. Luftvolumenstrom | 4.000 m³/h |
| Anschluss Kaltwasser / Kondensat | 1" (DN25) / ½" (DN15) |
| B × T × H | **105 × 934–1.134 × 1.710 mm** (2 Module, bis 150 mm ineinander verschiebbar) |
| Gewicht | ca. 85 kg |
| Ventilatoren | 4 (drehzahlgeregelt, im kalten Bereich) |
| Leistung | max. 650 W, 230 V/1~/50 Hz, IP20 |
Aufbau: Modul 1 Ventilatormodul + Elektrobox; Modul 2 Wärmeübertragermodul (Mikrowärmetauscher) + Regelventil + Wasseranschlüsse. Einbau zwischen 19"-Ebene und IS-1-Außenwand, keine HE-Verluste; symmetrische 19"-Ebene bei 800-mm-Rack möglich.
Bestell-Nr. (Rack H × T):
| Anschluss | Seite | 2.000×1.000 | 2.000×1.200 | 2.200×1.000 | 2.200×1.200 |
|---|---|---|---|---|---|
| oben | links | 503201011 | 503201211 | 503221011 | 503221211 |
| oben | rechts | 503201021 | 503201221 | 503221021 | 503221221 |
| unten | links | 503201010 | 503201210 | 503221010 | 503221210 |
| unten | rechts | 503201020 | 503201220 | 503221020 | 503221220 |
Visuell [V Bild geprüft]: schlanke, dunkel anthrazit/schwarze vertikale Einheit an der rechten Innenseite eines (im Bild verzinkt/silbernen) IS-1-Rahmens zwischen 19"-Ebene und Seitenwand; oben Elektrobox mit kleinem Display, darunter senkrecht angeordnete runde Ventilatoren (4), unten sichtbare **Kupferrohre** der Wasseranschlüsse. Bild: `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/slot-in_cooler_743x565.jpg`

### 3.3 SideCooler Economy [V: KAT-C S. 37–39]
| | Economy 10 kW | Economy 30 kW |
|---|---|---|
| Volumenstrom | 1,3 m³/h | 3,0 m³/h |
| Druckverlust | 85 kPa | 82 kPa |
| Luftvolumenstrom max. | 3.000 m³/h | 4.000 m³/h |
| Anschlüsse | 1" (DN25), Kondensat ½" | dto. |
| B × T × H | 300 × 1.000/1.200 × 2.000/2.200 | dto. |
| Gewicht | H2000: 140/150 kg; H2200: 145/155 kg | dto. |
| Ventilatoren | 3 | 4 |
| Leistung | 510 W | 680 W |
| Schutzart | IP54 | IP54 |
Zwei hydrophil beschichtete Wärmeübertrager, EC-Ventilatoren n+1, Display in Tür. Bestell-Nr. (7035/9005; 30 kW mit Suffix „030"): ohne Seitenwände 2.000×1.000 B57320102200/B57320102205 (30 kW B57320102200030/…05030); Seitenwand rechts z. B. 2.000×1.000 B57320102240/…245; Seitenwand links 2.000×1.000 B57320102230/…235 (vollständige Tabelle KAT-C S. 37). Bild: `/fileadmin/_processed_/0/6/csm_20210526-SideCooler-Economy_388x256px_a14ecc21ee.jpg`

### 3.4 SideCooler Enterprise / HPC [V: KAT-C S. 41–49, W-sidecooler-enterprise]
| | Enterprise 30 kW | Enterprise 40 kW | HPC 60 kW |
|---|---|---|---|
| Volumenstrom | 4,3 m³/h | 4,5 m³/h | 8,5 m³/h |
| Druckverlust | 68 kPa | 64 kPa | 102 kPa |
| Max. Betriebsdruck | 10 bar | 10 bar | 6 bar |
| Luftvolumenstrom | 5.000 m³/h | 6.000 m³/h | 8.000 m³/h |
| Anschluss KW / Kondensat | 1 ¼" / ½" | 1 ¼" / ½" | 1 ½" / ½" |
| Breite | 300 mm | 300 mm | 300 mm |
| Tiefe | 1.000/1.200 | 1.000/1.200 | 1.200/1.400 |
| Höhe | 2.000 (Web: 2.000/2.200) | 2.200 | 2.200 |
| Gewicht | 158 (T1000)/168 (T1200) kg | 175/182 kg | 195–210 kg |
| Ventilatoren | 1–5 | 1–6 | 5 (Hochleistung) |
| Leistung max. | 850 W | 1.020 W | 2.650 W |
| Schutzart | IP54 | IP54 | IP54 |
Merkmale: V-förmige Wärmeübertrager (patentiertes Rohr-in-Rohr-Konzept), KW bis 30 °C, Wasser/Elektro von oben oder unten, ausziehbare Steuerungsbox, **SCHÄFER Logic Interface** (Touchpanel, 13 Sensoren, Webserver, Modbus RTU/TCP, HTTP(S), SNMP v2c/v3, optional BACnet), 0–10 V Sollwertverschiebung für Kälteerzeuger, bis 64 Geräte Master-Slave. HPC optional mit automatischer Türnotöffnung und Isolierung.
Lüftungsarchitekturen: geschlossen / offen (mit Kaltgangeinhausung) / hybrid hinten geschlossen / hybrid vorne geschlossen.
Visuell [V Bild `IT-Cooling-Enterprise_743x565px.jpg` geprüft]: 300 mm schmaler, raumhoher Schrank (Rahmen/Türen schwarz), Fronttür als **Rahmentür mit großem schmalem Sichtfenster** (im Bild geöffnet), innen **senkrechter Stapel von 5–6 quadratischen EC-Ventilatormodulen** (silbergrau, runde Schaufelräder) an der Rackseite, dahinter/seitlich großflächiger **hellblauer Lamellen-Wärmeübertrager** (V-Anordnung), oben ausziehbare Steuerungsbox mit Touchpanel (SCHÄFER Logic Interface) – im Edge-Bild (Micro DC 10/50, Mini DC) ist das Touch-Display **von außen auf der schmalen Tür oben** sichtbar. Älteres Datenblatt Sidecooler CW (Stand 02.02.2017): EC-**Radial**ventilatoren, 7.300 m³/h mit 6 Vent., IP20, DN32 (G 1¼" AG), 6 bar, 3-Wege-Ventil umschaltbar auf 2-Wege, Kühlmedium 6–30 °C, Leistungsbereich 10–50 kW.
Älterer SideCooler CW (GK S. 79): Typen CW-N/CW-H (geschlossen), HW-N/HW-H (hybrid), OW-N/OW-H (offen); H 2.000/2.200, T 1.000/1.200, B 300; ohne Ventilatoren 20/25 kW, mit 5/6 Ventilatoren 32/38 kW; 6.300/7.100 m³/h; 5×/6× 170 W; Anschluss 1¼" AG; bis 4,8 m³/h; 80 kPa; 10 bar; KW-Eintritt 12–30 °C.
Typenschlüssel (KAT-C S. 47): 1 Bauform O/C/H/Y · 2 Medium W · 3 Höhe N=2.000/H=2.200 · 4 Tiefe 1=1.000/2=1.200/3=1.400 · 5 Farbe 1=7035/2=9005 · 6 Rahmen 0 ohne/1 Sockel 200/2 Sockel 100 · 7 Ventilatormodule 0–6 (6 nur H 2.200) · 8 Anschluss U unten/O oben/S durch Sockel · 9 Anschluss-Set U · 10 Kondensatpumpe 0/1 · 11 Wärmemengenzähler 0/1 · 12 Raucherkennung 0/1 · 13 Schnittstelle S/B(BACnet) · 14 Schrank-Temp.-Sensoren 0–4 · 15 Türüberwachung 0–4 · 16 I/O 0/1 · 17 Netz 0 einfach/1 A/B.
Bilder: `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/IT-Cooling-Enterprise_743x565px.jpg` · Architektur-Draufsichten `/fileadmin/_processed_/5/b/csm_Geschlossene-Lueftungsarchitektur_678x480px_86b4932a76.jpg`, `/fileadmin/_processed_/5/c/csm_Offene-Lueftungsarchitektur_678x480px_ba8b192127.jpg`, `/fileadmin/_processed_/7/c/csm_Hybride-Lueftungsarchitektur-Rueckseite-geschlossen_678x480px_71eb3a8ed7.jpg`, `/fileadmin/_processed_/d/0/csm_Hybride-Lueftungsarchitektur-Vorderseite-geschlossen_678x480px_883cb620d9.jpg`

### 3.5 BackCooler (passiver Rücktürkühler) [V: KAT-C S. 57–59, W-backcooler]
| | 19 kW | 23 kW | 30 kW |
|---|---|---|---|
| Nennkühlleistung (VL 18 / RL 24 °C) | 19 kW | 23 kW | 30 kW |
| Volumenstrom | 3,0 m³/h | 3,6 m³/h | 4,7 m³/h |
| Druckverlust | 19 kPa | 18 kPa | 29 kPa |
| Max. Luftvolumenstrom | 4.000 | 5.000 | 6.000 m³/h |
| Anschluss | 1 ¼" | 1 ¼" | 1 ¼" |
| Breite (Bautiefe) | 120 mm | 120 mm | 120 mm |
| „Tiefe" = Rackbreite | 600 mm | 700 mm | 800 mm |
| Höhe | 2.000/2.200 | 2.000/2.200 | 2.000/2.200 |
| Gewicht | 53 kg | 54 kg | 55 kg |
Merkmale: ersetzt Rücktür, öffnet bis **180°**, wasserführende Drehgelenk-Scharniere, Gleichrichter mit Filter (G3 / ISO Coarse 50 %, Spritzschutz), verschiebbare Lufttrennung mit Bürstenleisten und einhängbaren Schottblenden, ohne Ventilatoren, max. Raumfeuchte 8 g/kg.
Bestell-Nr. (Schema „IS-1 BackCooler 23 3R <Breite> x <Höhe>", 7035/9005): Anschluss oben/Anschlag links 60×200 512620100/512620150, 60×220 512622100/…150, 70×200 512720100/…150, 70×220 512722100/…150, 80×200 512820100/…150, 80×220 512822100/…150; Endziffern …300/…350 = oben/Anschlag rechts; …200/…250 = unten/links; …400/…450 = unten/rechts. Schottblende 506783950 / 506783960.
Regelventile: Temperaturdifferenzregelung (Belimo Energy Valve) 506789100; dto. mit 2 Flexschläuchen 1¼" 506789110; Standardanschlussset + Strangregulierventil + Kugelhahn 1¼" 506789120.
Manual (Bedienungsanleitung_BackCooler_Passiv_DE.pdf) [V]: Nennkühlleistung dort bei VL 15/RL 21 °C angegeben (30 kW/4,7 m³/h/20 kPa bei 800er; 23 kW/3,6 m³/h/18 kPa bei 700er) – Katalog nennt 18/24 °C (Widerspruch in Bezugstemperatur). Betriebsgeräusch bis 82 dB(A) bei geschlossener Racktür möglich. Anschluss Kühlwasser über **Flexschläuche flachdichtend 1¼" IG (DN32)**, Varianten „unten" (zum Doppelboden) und „oben" (zur Rohrtrasse); Vorlauf/Rücklauf je nach Türanschlag vorn/hinten. Anschlussbild: **2 Anschlüsse senkrecht übereinander, Achsabstand 50,5 mm**, 32,5 mm vom Rand, Drehgelenk Ø 60 mm, seitlicher Versatz 26/28,5/31 mm, 38,5 mm Höhe Anschlussblock. 2 Gleichrichter (Filter G3, mittl. Abscheidegrad 90 %). Lufttrennbleche 1 HE. Maßzeichnung: Racktiefe-Bezug „934,5/1.134,5" (Rack 1.000/1.200 [I]). Optional automatische Türnotöffnung.
Visuell [V Bild `Back-Cooler.jpg` geprüft]: BackCooler ersetzt die **Rücktür**, schwarzer Rahmen (RAL 9005), Füllung = **zwei große sandfarbene/beige Filter-/Gleichrichtermatten** (oben/unten, getrennt durch horizontalen Mittelriegel), Tür schwenkt um 180°; Schematik im Manual zeigt BackCooler-Tür dunkel petrol mit Glasoptik. Rack im Bild lichtgrau.
Bild: `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/Back-Cooler.jpg`

### 3.6 Inside Ventilation-Unit (IVU) [V: KAT-C S. 60–61, W-inside-ventilation-unit]
| Art.-Nr. | Rack H × B | IVU H × B × T |
|---|---|---|
| 506020600 | 2.000 × 600 | 1.702 × 403 × 153 mm |
| 506020700 | 2.000 × 700 | 1.702 × 503 × 153 mm |
| 506020800 | 2.000 × 800 | 1.702 × 603 × 153 mm |
| 506022600 | 2.200 × 600 | 1.902 × 403 × 153 mm |
| 506022700 | 2.200 × 700 | 1.902 × 503 × 153 mm |
| 506022800 | 2.200 × 800 | 1.902 × 603 × 153 mm |
Gehäuse Stahlblech pulverbeschichtet **RAL 9005**; 4 EC-Axialventilatoren je 1.125 m³/h @ 100 Pa (max. 4.500 m³/h); 1~230 V, C14 mit Auszugsicherung; max. 570 W; Vorsicherung 10 A; 24 V Steuerspannung; IP20; Luftstromsensor ±2,5 m/s an 1-HE-Schottblende, Sollwert i. d. R. 1,5 m/s. Option A/B-Box 160 × 145 × 77 mm, 450 g, 0,5 s, 2 × 230 V, 16 A, 3.600 VA.
Visuell [V Bild geprüft]: schmale, hohe schwarze Blechplatte (Hochformat) mit **4 runden Axialventilatoren** (schwarz, Schutzgitter; 2 oben, 2 unten), mittig Bedien-/Steuerfeld mit **rot-gelbem Hauptschalter** und kleinem Display. Montage innen am BackCooler, 153 mm tief.
Bild: `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/Inside_Ventilation_Unit.png`

---

## 4. Kältemittel-Kühlung: SideCooler DX [V: KAT-C S. 51–55, W-sidecooler-dx]
| | DX 4,5 | DX 8 | DX 10 | DX 15 | DX 20 | DX 25 |
|---|---|---|---|---|---|---|
| Nennkühlleistung (trocken) | 4,5 kW | 8 kW | 10 kW | 15 kW | 20 kW | 28 kW |
| Ventilatoren bei Nennleistung | 2 | 2 | 3 | 4 | 5 | 5/6 |
| Luftdurchsatz Nenn | 1.400 | 2.500 | 3.500 | 4.600 | 6.200 | 7.200 m³/h |
| Leistungsaufnahme Innengerät | 300 W | 300 W | 470 W | 650 W | 820 W | 1.050 W |
| WT-Oberfläche | 8,4 m² | 18,4 | 18,4 | 37,2 | 37,2 | 59,4 m² |
| Innengerät B × H × T | 300 × 2.000/2.200 × 1.000/1.200 mm (alle) |
| Gewicht Innengerät | 150/160 | 150/160 | 154/168 | 160/170 | 160/170 | 165/175 kg |
| Geräuschpegel innen (offen) | 79 | 79 | 85 | 85 | 87 | 90 dB(A) |
| Flüssig-/Gasleitung Ø | 10/16 | 10/16 | 10/16 | 10/16 | 10/22 | 12/28 mm |
| Außengerät B × H × T | 809×630×300 | 950×943×330 | 1.050×1.338×370 | 1.050×1.338×370 | 1.050×1.338×370 | 1.050×1.338×370 mm |
| Außengerät Gewicht | 43 | 71 | 121 | 129 | 129 | 135 kg |
| Kältemittelfüllung | 2,5 | 3,5 | 5,0 | 5,0 | 7,7 | 7,7 kg |
| Außengerät Einspeisung | 230 V/1 ph | 230 V/1 ph | 230 V/1 ph | 400 V/3 ph | 400 V/3 ph | 400 V/3 ph |
| Außengerät Schall (1 m) | 44 | 47 | 49 | 50 | 58 | 58 dB(A) |
Gemeinsam: Regelung stufenlos 40–100 %; R410A / R32; max. 5/6 Ventilatoren (H 2.000/2.200), max. 6.300/7.000 m³/h; 170 W / 1,4 A je EC-Ventilator; Innengerät 230 V/1 ph; Filter optional EU3/EU4; Cu-Rohr/Al-Lamellen; Leitungslänge 50/30 m; Außentemperatur –15 … +43 °C. Mindestlast 40 %, Sperrzeit Außeneinheit ≥ 6 min.
Freigegebene Außengeräte (nur Mitsubishi Electric): R410A: PUHZ-ZRP35VKA (4,5), PUHZ-ZRP71VHA (8), PUHZ-ZRP100YKA (10), PUHZ-ZRP140YKA1 (15), PUHZ-ZRP200YKA3 (20), PUHZ-ZRP250YKA (25); R32: PUZ-ZM50VKA, PUZ-ZM71VHA, PUZ-ZM100YKA, PUZ-ZM140YKA, PUZ-ZM200YKA, PUZ-ZM250YKA.
Gehäuse verzinktes Stahlblech + Polyester-Einbrennlack, innenliegende Schalldämmung; ausziehbare Steuerungsbox. EN-Seite nennt Mindestlast **30 %** (DE: 40 %) – Widerspruch.
Visuell [V Bild/Explosionszeichnung geprüft]: anthrazit/dunkelgrauer Rahmen, **6 quadratische schwarze EC-Ventilatormodule** senkrecht übereinander, großer dunkler Lamellen-Verdampfer mit sichtbaren Kupferbögen, Fronttür mit schmalem Sichtfenster; Explosionszeichnung: Dachblech mit Kabel-Ausschnitt, Seitenwände mit **dunkelblauen perforierten Einlagen** (Luftdurchlass), Touch-Display auf Tür. Bilder: `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/IT-Cooling-DX_743x565px.jpg` · Explosionszeichnung `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/Sidecooler-DX-expl.jpg`

---

## 5. Direct Liquid Cooling

### 5.1 InRack DLC Standard / Extreme [V: DB-DLC, FL-DLC, W-inrack-dlc-systeme]
| Parameter | Standard | Extreme |
|---|---|---|
| Kühlleistung bis | 50 kW | 150 kW |
| Volumenstrom | 4,5 m³/h | 15 m³/h |
| Primär VL / RL | 39 / 44 °C | 40 / 50 °C |
| Sekundär VL / RL | 50 / 55 °C | 43 / 55 °C |
| Differenzdruck für IT-Komponenten | 50 kPa | 170 kPa |
| Differenzdruck primär | 22 kPa | 80 kPa |
| Anschluss an Manifold | DN32 (1¼" ÜM flachdichtend) | dto. |
| Anschluss an IT-Komponenten | DN8 (¼" AG, leckfreie Kupplungen) | dto. |
| Netz | 1 ph 230 V / 50 Hz (A/B-Umschaltung integriert) | dto. |
| Leistungsaufnahme | max. 2 kW | max. 2 kW |
| Schnittstellen | Modbus TCP, HTTP/HTTPS, BACnet IP (opt.), SNMP v2/v3; 4 potenzialfreie Ausgänge | dto. |
| **Wärmeübertragereinschub** | **19", 6 HE, Tiefe 1.000 mm ohne Kupplungen** | dto. |
| Referenz-Rack | IS-1 Serverrack **B 800 × H 2.200 × T 1.400 mm** | dto. |
Web-Übersicht: „50 kW @ 10 K Spreizung" (Standard), „150 kW @ 3 K Spreizung" (Extreme); Wassertemperatur bis ca. 60 °C. Beim Standard Ausdehnungsgefäß integriert; Sicherheitsgruppe/Ausdehnungsgefäß sonst extern im Schrank. Leckagesensor, Drucksensoren (Pumpenabschaltung), Kombisensor Taupunkt, lose mitgelieferter Wärmemengenzähler primär.
**Manual InRack DLC (Stand 27.01.2026) [V – für 3D maßgeblich]:**
- Gehäuse **Stahlblech pulverbeschichtet RAL 9005**; Einschub **H 268 (6 HE) × B 442 (19") × T 1.002 mm**.
- Primär max. 55 °C, sekundär max. 65 °C, Betriebsdruck max. **3 bar** (Sicherheitsventil öffnet > 3,0 bar); Vorsicherung Standard 10 A / Extreme 12 A; Steuerspannung 24 V / 48 V.
- Pumpen: Standard **3× Speck MY3-MM** (1 redundant), Extreme **3× Speck MY20-60MM** (keine sekundäre Redundanz). Regelventil primär Belimo EP032R+MP (Std) / EP050R+MP (Ext). Sensoren PT1000 T1–T5, Kombi-Feuchte PCMini52, 2× Drucktransmitter DMP 331 (0–4 bar).
- **Wasseranschlüsse an der Rückseite: 4× BSP 1¼" Außengewinde** (1 Primär-VL, 2 Primär-RL, 3 Sekundär-VL, 4 Sekundär-RL); Entlüftungsventile Rückseite. Elektro/Daten: Standard seitlich an der vorne liegenden Steuereinheit; Extreme hinten an integrierter Elektroanschlussbox.
- **Maßzeichnung (S. 16):** Rack Tiefe **1.198 (50 kW) / 1.398 mm (150 kW)**, Höhe **2.020 / 2.220 mm**; Einschub sitzt **ganz unten im Rack** (unterste 6 HE); Einbautiefe 647–747 mm zzgl. 162,5 mm; Standard: Einschubfront 183 mm hinter Rack-Vorderkante, rückseitige Anschlüsse als **2×2-Raster, 106 / 132 mm horizontal, 109 mm vertikal, 44 mm über Bodenrahmen**; Extreme: Front 307/407 mm zurückversetzt, Anschlüsse rechts senkrecht übereinander (153 / 226 mm Höhe) plus einer links unten (55,58 mm), seitliche Abstände 192 / 185 / 192 mm. Anschlusskappen in der Zeichnung **rot/orange**.
- Visuell [V Bilder geprüft]: Einschub mit **hellgrauer Front mit querformatigem Touch-Display** und Lüftungsschlitz-Perforation; im Inneren Kupferrohrbögen und dunkelgrauer Plattenwärmeübertrager-Block. Im Rackbild: Einschub unten, darüber wassergekühlte Server (schwarz), **vertikales Manifold in Blau** an der hinteren linken Rackseite, verzinkte Lochschienen/Kabelträger.

Vorgänger „In-RackCooler" (KAT-C S. 63–65): 268 (6 HE) × 442 (19") × 1.002 mm; 26 kW @5 K / 30 kW @6 K / 50 kW @10 K; 3 drehzahlgeregelte Pumpen (1 redundant); prim. 1¼" (DN32), sek. max. 2,5 bar; max. 0,7 kW; 16 A.
Bilder: `/fileadmin/_processed_/c/8/csm_SCHAEFER_IT_Systems_DLC_Extreme_im_Rack_132b932e93.jpg` · `/fileadmin/_processed_/f/2/csm_SCHAEFER_IT_Systems_DLC_Extreme_6127de993f.jpg` · `/fileadmin/_processed_/4/f/csm_InRack-Cooler-382x352px_fbdb7fa024.jpg`

### 5.2 Manifoldsystem [V: W-manifoldsystem]
- Zentraler Kühlmittelverteiler (sekundär) für InRack DLC Standard/Extreme; **Edelstahl 304**, Betriebsdruck bis **15 bar**.
- **OCP-konforme UQD-Schnellkupplungen: UQD02, UQD04, UQD06, UQD08** (tropffrei).
- **Längen 1.500 mm und 1.800 mm**; linke und rechte Anschlussausführung; Anschluss unten (oben auf Anfrage); integriertes Entlüftungs- und Ablassventil; universelle Montagehalterung für Racks nach Industriestandard.
- Anzahl Abgänge / Teilung / Rohrdurchmesser: **n. g.** (Web: „zahlreiche Kombinationen aus Anschlussanzahlen").
- Visuell [V Bild geprüft]: Produktbild zeigt **zwei Manifold-Einheiten (links/rechts-Ausführung)**, jede aus **zwei parallelen, senkrechten Edelstahl-Vierkantrohren** (silber, gebürstet; VL + RL), mit **je ca. 35–40 seitlich abgehenden Kupplungen** in dichter Teilung (messing-/bronzefarben, UQD) über fast die gesamte Länge; oben und unten Montagelaschen/-winkel, unten Anschlussstutzen mit schwarzen Ventilen/Kugelhähnen. In den DLC-Rack-Renderings erscheint das Manifold **blau** (Abdeckung/Beschichtung? – nicht dokumentiert).
- Bild: `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/Manifoldsystem-745x670.png`

### 5.3 Direct Liquid Cooling Rack (SCHÄFER + Thomas-Krenn) [V: W-direct-liquid-cooling, FS-DLC-TK]
- Modulares Rack mit DLC + hybrider Luft-/Wasserkühlung, **bis 50 kW pro Rack**, steckerfertig; Komponenten: Direct Liquid Cooled Server (Thomas-Krenn), **InRack DLC Standard**, Manifold-System, **SideCooler**, **redundante 3-phasige PDU**, KI-gestütztes Monitoring/Predictive Maintenance, Remote Monitoring.
- Factsheet-Bezeichnung der Konfiguration: **„Micro DC 44-Server"**.
- Maße: n. g. (vermutlich IS-1 800 × 2.200 × 1.400 wie DB-DLC [I]).
- Visuell [V Bilder geprüft]: **lichtgraues (RAL 7035) IS-1 Rack + rechts angebauter SideCooler** (schmale Tür mit Touch-Display oben rechts, Schwenkhebelgriff); Rack-Fronttür mit **schmalem senkrechtem Glasstreifen** (nicht Vollglas) und Griff; offen: blaues vertikales Manifold links hinten, gestapelte DLC-Server (Kühlplatten/Schläuche sichtbar), InRack-DLC-Einschub schwarz mit Display ganz unten.
- Bilder: `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/Direct_Liquid_Cooling/SCHAEFER_IT-Systems_direct_liquid_cooling.png` (geschlossen) · `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/Direct_Liquid_Cooling/SCHAEFER_IT-Systems_direct_liquid_cooling_offen.png` (offen – ideal als 3D-Referenz)

### 5.4 ProtectaCool Rack (SCHÄFER + Spirotech) [V: W-protectacool-rack, FL-PCR]
- All-in-One-Wasseraufbereitung im **IS-1 Rack mit Stromversorgung und Beleuchtung**; „speziell für hohe Leistungsdichten **bis zu 150 kW pro Rack** ausgelegt" (FL-PCR).
- Komponenten: Vakuumentgaser; Schlamm- und Magnetitabscheider; Druckhaltungssystem; Entsalzungseinheit mit automatischer Nachspeisung; optimierte Verrohrung; Monitoring-Schnittstellen GLT + IP.
- Medium Wasser und Glykol-Wasser; Primär- bis Sekundärkreislauf; modular von Einzelrack bis redundante Architektur.
- Rackmaße, Anschlussgrößen, Gewicht: **n. g.**
- Presse: Markteinführung gemeinsam mit **Spirotech DACH** (tga-praxis.de, die-gebaeudetechnik.de, sysbus.eu, spirotech.de/produkte/protectacool-rack/).
- Edge-Konfigurator-Option „Wasseraufbereitung" beschreibt dieselben Funktionen (Schlamm-/Magnetitabscheider, Vakuumentgaser, Druckhaltung, Entsalzung, optimierte Verrohrung).
- Visuell [V Bild `IT-Systems_Protecta_Cool_Rack_745_x_670.png` geprüft]: **lichtgraues IS-1-Rack, deutlich niedriger als 2.000 mm** (Proportion H:B ≈ 1,7:1 – bei B 800 [I] ≈ 1.350 mm Höhe; NICHT bestätigt), Tür/Seiten **transparent (Glas/Acryl)**, Innenwand lichtgrau; innen: **gelbe Spirotech-Komponenten** (großer gelber Behälter = Vakuumentgaser [I], kleines gelbes Ausdehnungs-/Druckgefäß unten), **schwarzes Gehäuse mit Spirotech-Logo** (Entgaser-/Druckhaltungsmodul [I]), oben schwarz-gelbe Wandeinheit (Entsalzung/Steuerung [I]), weiße kleine Steuerbox; **Kupfer-Verrohrung** mit Messing-Armaturen und blauen/roten Ventilkappen; **verzinkte gelochte Montageschienen** (Strut-Profile) als Tragwerk.
- Bilder: `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/ProtectaCool_Rack/IT-Systems_Protecta_Cool_Rack_745_x_670.png`, Detailbilder `/fileadmin/_processed_/5/5/csm_IT-Systems_Protecta_Cool_Rack_4_dfbbf164e3.png`, `.../d/e/csm_IT-Systems_Protecta_Cool_Rack_7_0d65a53579.png`, `.../c/f/csm_IT-Systems_Protecta_Cool_Rack_6_e3abf5c09b.png`, `.../f/7/csm_IT-Systems_Protecta_Cool_Rack_5_feb88761b5.png`, `.../9/b/csm_IT-Systems_Protecta_Cool_Rack_3_4535c47c1c.png`, `.../c/7/csm_IT-Systems_Protecta_Cool_Rack_8_5b48abb563.png`, Banner `/fileadmin/_processed_/4/5/csm_IT-Systems_Protecta_Cool_Rack_1720x548_1727a1617e.png`

---

## 6. Rückkühlung

### 6.1 Kaltwassersätze R290 (aktuell) [V: DB-KWS, W-kaltwassersaetze]
| | Typ 1 | Typ 2 | Typ 3 | Typ 4 |
|---|---|---|---|---|
| Bestell-Nr. Slave (Stand-alone) | B7802700 | B7802710 | B7802720 | B7802730 |
| Bestell-Nr. Master (Redundanz) | B7802740 | B7802750 | B7802760 | B7802770 |
| Kühlleistung (24/18 °C) | 11,3 kW | 14,9 kW | 26,9 kW | 47,0 kW |
| Freie Kühlung (Glykol 24 °C, Außen 4 °C) | 11,0 kW | 14,0 kW | 22,0 kW | 40,0 kW |
| Gesamtleistungsaufnahme | 3,62 kW | 4,26 kW | 8,64 kW | 14,8 kW |
| Stromaufnahme | 9,33 A | 9,89 A | 18,00 A | 27,90 A |
| Luftvolumenstrom | 6.211 m³/h | 12.361 | 11.481 | 22.958 m³/h |
| Wasservolumenstrom | 1,806 m³/h | 2,364 | 4,247 | 7,474 m³/h |
| Kältemittel / Menge | R290 1,2 kg | 2,3 kg | 3,0 kg | 3,9 kg |
| Pufferspeicher | 30 L | 60 L | 60 L | 160 L |
| Schallleistung / Schalldruck 10 m | 74 / 42 dB(A) | 78 / 46 | 80 / 48 | 83 / 51 |
| L × B × H | 1.700 × 1.025 × 2.121 | 1.700 × 1.025 × 2.121 | 2.330 × 1.025 × 2.121 | 2.330 × 1.025 × 2.221 mm |
| Gewicht | 600 kg | 650 kg | 850 kg | 950 kg |
Spannung 3/400/50; GWP 3; halbhermetischer Hubkolbenverdichter, Axialventilatoren, ATEX-Komponenten, Außenaufstellung bis +45 °C. (Datenblatt schreibt Tausendertrennzeichen/Dezimal teilweise vertauscht: „6,211 m³/h" = 6.211 m³/h; „1.806 m³/h" = 1,806 m³/h – aus Plausibilität korrigiert [I].)
Visuell [V Bild geprüft]: freistehende **hellgraue/silberne Blechgehäuse** (quaderförmig, auf schwarzen Füßen/Kufen), Frontseite mit mehreren **dunklen quadratischen Lüftungsgittern**, kleines Display/Bedienfeld, **rot-gelber Hauptschalter**, 3 runde Rohranschlüsse (Wasser) seitlich/front; oben **1–2 runde Axialventilatoren mit silbernem Düsenring** (Luftaustritt nach oben). Zwei Baugrößen im Bild nebeneinander (kleiner = 1 Ventilator, größer = 2 Ventilatoren).
Bilder: `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/Kaltwassersaetze_1_743x565.jpg`, `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/Kaltwassersaetze_2_743x565.jpg`

### 6.2 Kaltwassersätze R410A (Vorgänger, KAT-C S. 69) [V]
Bestell-Nr. 7802840 / 7802800 / 7802810 / 7802820 / 7802830: Nenn 7/12 °C 4,7 / 7,6 / 13,5 / 16,9 / 22,5 kW; bei 20/25 °C 8,14 / 13,7 / 21,8 / 28,0 / 36,2 kW; H × B × T 790×1.008×463 / 910×953×445 / 1.320×996×395 / 1.592×1.175×400 / 1.600×1.174×400 mm; 95 / 110 / 148 / 219 / 240 kg; Farbe **RAL 9010**; Anschlüsse 1" / 1" / 1¼" / 1¼" / 1¼".

### 6.3 Freikühler [V: KAT-C S. 70–71]
Bestell-Nr. 7802900 / 7802910 / 7802980 / 7802920 / 7802960: 15 / 25 / 30 / 40 / 49 kW; Glykol 33 %; 1 / 1 / 1 / 2 / 2 Ventilatoren; H 1.333 mm; B 1.130 / 1.578 / 1.130 / 1.130 / 1.130; T 1.839 / 1.823 / 3.993 / 3.993 / 3.993 mm; leer 264 / 303 / 315 / 521 / 521 kg; Flansch DN20/25/25/32/32; 400 V/3~.

---

## 7. Edge – Micro-Data-Center & Mini-Data-Center [V: W-edge, BR-EDGE, EK]

### 7.1 Referenzmodelle
| Modell | Leistung | Racks | nutzbare HE (Produktseite) | freie HE (Konfigurator) | Kühlung | USV (Online, VFI-SS, IEC 62040-3) | Einspeisung | Überbrückung (EK) |
|---|---|---|---|---|---|---|---|---|
| Micro DC 2 | 2 kW | 1 | bis 45 | bis 41 | Luft/Luft: 2 aktive Lüftermodule in Fronttür, thermostatgesteuert, Luftaustritt in Rücktür; 2 kW bei ΔT 15 K | 3 kVA / 3 kW | 1~ 230 V | 6 min (cos φ 1) |
| Micro DC 6 | 6 kW | 1 | max. 34 | bis 34 | Luft/Wasser: Slot-InCooler | 6 kVA / 6 kW | 1~ 230 V | 12 min (cos φ 0,7) |
| Micro DC 10 | 10 kW | 1 | max. 30 | bis 38 | Luft/Wasser: SideCooler | 10 kVA / 10 kW | 3~ 230/400 V | 15 min (cos φ 0,7) |
| Micro DC 50 | 50 kW | 1 | max. 38 | bis 38 | Wasser/Wasser InRack DLC + SideCooler für Restwärme | **extern** 50 kVA / 50 kW (Standgerät außerhalb Rack) | 3~ 230/400 V | 8 min (cos φ 0,8) |
| Mini DC 10 | 10 kW | 2 | max. 77 | bis 77 | 2 × Slot-InCooler | 10 kVA / 10 kW | 3~ | 15 min |
| Mini DC 15 | 15 kW | 2 | max. 71 | bis 87 | SideCooler | 15 kVA / 15 kW | 3~ | 19 min (cos φ 0,8) |
| Mini DC 20 | 20 kW | 3 | max. 115 | bis 128 | SideCooler | 20 kVA / 20 kW | 3~ | 22 min |
| Mini DC 30 | 30 kW | 4 | max. 156 | bis 187 | SideCooler | 30 kVA / 30 kW | 3~ | n. g. |
HE-Werte zwischen Produktseite und Konfigurator widersprechen sich teilweise – beide Werte angegeben.
Gemeinsam: IS-1 Schranksystem; Zutrittskontrolle SCHÄFER e-lock stand-alone; 2 getrennte PDUs je Rack (1× USV, 1× Normalnetz); RCM Typ B; Powerbox (19"-Verteilung) mit manuellem Bypass + Fehlerstrommessung (außer DC 2: manueller Bypass; DC 50: externe USV); Brandfrüherkennung + Racklöschung (ab DC 6, Kompaktgerät 19" 2 HE mit Ansaugrauchsystem, Hersteller Wagner laut EK); einheitliche Monitoringschnittstelle (iQdata RMS, Web). Mini DC: A/B-Verteilung inkl. Stromschienensystem, 2 Rack-PDUs pro Rack.
Kaltwassersatz / Freikühlung / Wasseraufbereitung: Micro DC 2 nein; alle anderen ja (optional).

### 7.2 Konfigurator-Optionen (EK, alle Varianten) [V]
- Rackhöhe **43 HE (2.000 mm ohne Sockel)** oder **47 HE (2.200 mm ohne Sockel)**. Mini DC 10: 43 HE → 27 HE horizontal + 4 HE vertikal Einbauplatz; 47 HE → 31 HE + 4 HE vertikal (je Rack).
- Farbe: Lichtgrau RAL 7035 (**#c5c7c4**) / Tiefschwarz RAL 9005 (**#0e0e10**), strukturierte Pulverbeschichtung.
- Fronttür: Sichttür einflügelig (Stahlblech mit ESG-Sichteinsatz klar) oder einflügelig geschlossen; Anschlag rechts/links (Micro DC 10: „Sichtglas").
- Rücktür geschlossen Stahlblech: einflügelig (Anschlag re/li) – bei Micro DC 6 und Mini DC optional zweiflügelig.
- Sockel: nein / 100 mm / 200 mm / Sockelrahmengestell 300–600 mm.
- Schloss: elektronischer Schwenkhebel RFID 13,56 MHz („Hz" im Original) oder Profilhalbzylinder EK333 (40 mm PHZ, DIN 18252/EN 1303).
- Kühlung-Außeneinheit: nein / Kaltwassersatz + Freikühler (inverter, bis –15 °C). Wasseraufbereitung (= ProtectaCool-Funktionen) optional (DC 2 gesperrt).
- PDU: Basic / Metered / Switched (DC 2 & DC 50: nur Metered/Switched).
- RCM: am Systemeingang; Mini DC zusätzlich pro Rack (nur mit Metered PDU).
- Monitoring: Standard (RMS erfasst potenzialfreie Kontakte von Kühlung, USV, Brandfrüherkennung, PowerBox + Temp./Feuchte); „Advanced" bald verfügbar.
- Services: Planungshandbuch / Beratung vor Ort; Montage + Inbetriebnahme inkl.; Gewährleistung 2 Jahre (+1/+2/+3); Wartungsvertrag; 24×7 8 h Reaktionszeit; Reinigung.

### 7.3 Abmessungen Edge-Racks
Breite/Tiefe der Micro-/Mini-DC-Racks: **n. g.** auf Web/Broschüre/Konfigurator. [I] Micro DC 50 nach DB-DLC: IS-1 800 × 2.200 × 1.400 mm. Micro DC 6/Mini DC 10 mit Slot-InCooler → 800 mm breites Rack plausibel (KAT-C: „symmetrische 19"-Ebene bei 800 mm breitem Rack bzw. Micro Data Center"). Micro DC 10/Mini DC mit SideCooler: +300 mm Breite je SideCooler, Tiefe 1.000/1.200 [I].
Gewichte: **n. g.**

### 7.4 Bilder Edge
Produktseiten: `/fileadmin/Redakteur/IT/Bilder/Angebot/Edge_Computing/Mini_und_Micro/Micro-MDC2-743x565.png`, `.../Micro-MDC6-743x565.png`, `.../Micro-MDC10-743x565.png`, `.../Micro-MDC50-743x565.png`, `.../Mini-MDC10-743x565.png`, `.../Mini-MDC15-743x565.png`, `.../Mini-MDC20-743x565.png`, `.../Mini-MDC30-743x565.png`; Banner `/fileadmin/_processed_/b/b/csm_IT-Systems_Edge_Computing_Micro1720x548_e5e5f42c80.png`, `/fileadmin/_processed_/8/e/csm_IT-Systems_Edge_Computing_Mini_1720x548_2194720b96.png`.
Konfigurator: `/edge-configurator/assets/images/variants/micro_dc_2.png`, `micro_dc_6.png`, `micro_dc_10.png`, `micro_dc_50.png`, `mdc10.png`, `mdc15.png`, `mdc20.png`, `mdc30.png`; Tooltips `/edge-configurator/assets/images/tooltips/usv-2kw.png`, `edge_5kw_usv.jpg`, `edge_10kw_usv.jpg`, `edge_15kw_20kw_30kw_usv.jpg`, `usv-50kw.png`, `usv_ueberwachung.jpg`, `PDU.png`, `differenzstrommessung.jpg`, `RackSens_2HE_frei.jpg`, `iQdata-RMS_frei.jpg`, `Software-iQdata-RMS.jpg`, `cooling-unit.jpg`.

### 7.5 Visuelle Details Edge (für 3D) [V aus Produktbildern, geprüft]
- **Micro DC 2**: einzelnes lichtgraues IS-1 Rack, **Fronttür mit Sichtfenster nur im oberen Bereich (~obere Hälfte)**, darunter geschlossenes Blech; unten an der Front **vorstehender Lamellen-Lüfterkasten** (Filterlüfter-Optik, horizontale Lamellen); Schwenkhebelgriff links; Seitenwände mit vertikalen Teilungsfugen. Rack wirkt tief (≥ 1.000 mm) [I].
- **Micro DC 6**: lichtgraues Rack mit **Sockel**, Fronttür **Vollglas** (schmaler Rahmen), innen unten USV (schwarz, 19") mit orangem Detail; Slot-InCooler innen (nicht sichtbar außen).
- **Micro DC 10 / Micro DC 50**: lichtgraues Rack + rechts angebauter **SideCooler (300 mm, schmale Tür mit Touch-Display oben)**; Rack-Fronttür Glas; bei DC 50 unten InRack-DLC-Einschub (schwarz mit Display).
- **Mini DC 10**: 2 Racks, beide Glastüren; im 2. Rack Slot-InCooler-Ventilatoren seitlich sichtbar; oben auf den Racks **Dach-Stromschienensystem** (anthrazit, auf schwarzen Konsolen) mit **roten Abgangskästen**.
- **Mini DC 15 / 20 / 30**: 2 / 3 / 4 Racks + **ein SideCooler** zwischen den Racks (Touch-Display auf SideCooler-Tür), Vollglas-Fronttüren mit LED-Leiste/Statusanzeigen oben, erstes Rack mit USV-Modulen unten + rot-gelbem Hauptschalter, Dach-Stromschiene mit 1 roten Abgangskasten je Rack (Mini DC 30: 4 rote Kästen + Einspeisekasten grau).

### 7.6 Referenzprojekte (Flyer, Mediathek) [V]
- **Krankenhaus Erkelenz** (FLYER_Edge_Computing_im_Gesundheitswesen_Krankenhaus_Erkelenz_DE.pdf): „Edge Row Typ 4" (= heutiger Mini DC 30): IS-1 Serverschrank **800 × 1.200 × 2.000 mm**; **SideCooler Enterprise Kaltwasser 300 × 1.200 × 2.000 mm, 30 kW, 5 Lüftermodule**; Online-USV 30 kW, 15 min inkl. Batteriemodule; redundante PDUs iFlex 3 × 16 A 230/400 V; **Dach-Stromschienen**; Powerbox (selektive Einzelabsicherung, RCM, Bypass); Rack-Monitoring **842+** (12 potenzialfreie DI; Temperatur, Feuchte, Tür, Leckage, Vibration); Brandlöschsystem **RackSens mit NOVEC 1230, 4,4 m³ Löschvolumen** + Erweiterungssatz; e-lock Stand Alone RFID.
- **Unternehmen/Bürogebäude** (FLYER_Edge_Computing_Unternehmen_DE.pdf, Dr.-Nr. 0084/09.24): IS-1 Vierschrank-System 800 × 1.200 × 2.000 mm mit **redundanten SideCoolern CW 300 × 1.200 × 2.000 mm, 8 Lüftermodule à 0,20 kW**, geschlossene Kühlarchitektur, Online-USV 30 kW / 15 min, Kabelführung auf dem Dach.
- **Logistik/Lager** (FLYER_Edge_Computing_Logistik_DE.pdf, Dr.-Nr. 0082/09.24): IS-1 Serverschrank 800 × 1.200 × 2.000 mm **IP54**, **Slot-In-Cooler 10 kW** pro System, iQdata-Kaltwassersatz, 1,5 kVA USV inkl. Erweiterungseinheit, **Rammschutzpalette**.
- **Filiallösung** (Edge-Filialloesungen-D.pdf, Dr.-Nr. 0141/03.24): vorkonfektionierte Schranksysteme, passive Klimatisierung über drehzahlgeregelte Ventilatoren mit Filtern oder aktive Wasserkühlung; kombinierte Transport-/Rammschutzpalette.
- **Edge-Lösung aus Holz** (Flyer_Edge-Loesungen_Holz_DE.pdf, 10.23): Spanpressplatten P2/E1, Dekore Lichtgrau/Weiß/Graphit/Ahorn/Buche/Eiche/Kirsch, Stand- (opt. Rollen) oder Wandschrank, 19" oder ETSI 21", Flat-Pack; aktive CW-Kühlung auf Anfrage.

### 7.7 Frühere Produktnamen (EN-Seite noch verlinkt)
IS-1 Edge Rack (Einzelschrank bis 10 kW) · IS-1 Edge Row Typ 2 (bis 15 kW) · Typ 3 (bis 20 kW) · Typ 4 (bis 30 kW) – Links leiten auf die heutigen Micro-/Mini-DC-Seiten. EN-Text: USV „mit mindestens 15 Minuten Autonomie", Löschsystem „19" mit integrierter Batterie". Bilder: `/fileadmin/_processed_/e/b/csm_BD-IT-Edge_Rack-382x352px_35a70290ef.jpg`, `/fileadmin/_processed_/e/e/csm_BD-IT-Edge_Row_Typ_2-382x352px_cfa3bb785f.jpg`, `/fileadmin/_processed_/4/b/csm_BD-IT-Edge_Row_Typ_3-382x352px_9ad8a12218.jpg`, `/fileadmin/_processed_/e/c/csm_BD-IT-Edge_Row_Typ_4-382x352px_b8b07ea897.jpg`.
Weitere: **„Micro DC 44-Server"** = DLC-Rack mit Thomas-Krenn (FS-DLC-TK). Pressemitteilung „Wenn Daten nicht warten können" (`/de/newsroom/detail/wenn-daten-nicht-warten-koennen-schaefer-it-systems-bietet-ganzheitliche-edge-infrastrukturloesungen/`); Kooperation Thomas-Krenn (`/de/newsroom/detail/souveraene-it-komplett-gedacht-thomas-krennag-und-schaefer-it-systems-kooperieren/`); Messe it-sa 2026 (27.–29.10., Halle 7A, Stand 328, mit Data Center Group).

---

## 8. Ältere/weitere Kühlprodukte aus Gesamtkatalog 12/2021 (Status heute unklar – nicht mehr auf Website)

### 8.1 Wandanbaukühlgeräte (GK S. 96–97) [V]
Kältemittel R134a, IP54 innen, Kühlleistung L35/L35: 750 W (230 V, 780 W, **7710040**), 1.000 W (400 V, 700 W, **7710030**), 1.500 W (400 V, 880 W, **7710010**), 2.000 W (230 V, 1.260 W, **7710020**), 2.500 W (400 V, 990 W, **7710050**). Wasser-Variante (Luft/Wasser-WÜ): 4.800 W @200 l/h / 5.500 W @500 l/h, 230 V, 285 W, **7710060**. Maße: n. g.

### 8.2 Dachkühlgeräte (GK S. 99) [V]
Kältemittel R410, IP54 innen, Digitalthermostat; Kondensatverdunstung ab 6310110:
| Bestell-Nr. | Kühlleistung L35/L35 | Spannung | Leistung | H × B × T mm | Gewicht |
|---|---|---|---|---|---|
| 6310033 | 330 W | 230 V | 240 W | 180 × 476 × 324 | 17 kg |
| 6310060 | 600 W | 230 V | 411 W | 335 × 600 × 325 | 29,5 kg |
| 6310100 | 900 W | 230 V | 630 W | 335 × 600 × 325 | 31,5 kg |
| 6310110 | 1.400 W | 230 V | 950 W | 400 × 600 × 400 | 48 kg |
| 6310120 | 2.000 W | 230 V | 1.200 W | 450 × 600 × 400 | 51,5 kg |
| 6310130 | 2.700 W | 400 V | 1.580 W | 480 × 800 × 450 | 74,5 kg |
| 6310140 | 3.800 W | 400 V | 1.450 W | 480 × 800 × 450 | 79,5 kg |
| 6310150 | 5.200 W | 400 V | 2.540 W | 550 × 800 × 600 | 94 kg |

### 8.3 InRackcooler (GK S. 95, Vorgänger InRack DLC) [V]
27 kW; 4 HE (Einfachpumpe) / 6 HE (Doppelpumpe); 19"; T 1.000/1.200; 1~230 V; 0,3 kW; Ethernet + RS485; 4 pot.-freie Ausgänge.

### 8.4 Heat Exchanger (GK S. 101–103; Web-Kachel „< 300 kW") [V]
Wärmeübertragerstation zur Einbindung Freikühler/Latentspeicher/Kaltwassersatz/Wärmepumpe; taupunktgesteuert, redundante drehzahlgeregelte Pumpen, Leckageüberwachung. Leistungsstufen Direktkühler mit Außenkühler: 4 / 10 / 20 / 30 kW (ohne/mit adiabater Zusatzkühlung); mit 1 WÜ Wasser/Wasser: 50 / 75 / 100 / 200 kW; mit 2 WÜ bis 300 kW. Maße: n. g.

---

## 9. Kompatibilität IS-1 / PX (Zusammenfassung)
| Produkt | IS-1 | PX | Anmerkung |
|---|---|---|---|
| Filterlüfter/Austrittsfilter | ja (Seitenwand) [V] | n. g. (universell „Schalt-, Server-, Netzwerkschränke") | Ausschnittmaße n. g. |
| Aktivlüfter 2-fach (Dach) | ja, Dach mit Lüftervorbereitung max. 6 (T600: 4) [V] | ja, Dach vorgelasert bis 6 Lüfter (T600: 4) [V] | nicht für NT Box |
| 19"-Lüftereinschub / Regler 1 HE | ja (19") | ja (19") [I] | Einbautiefe 375 / 210 mm |
| Einhausung | ja, optimiert; Türen ab Racktiefe 1.000 [V] | herstellerunabhängig [V], PX n. g. | |
| WallCooler | IS-1 (eigene WallCooler-Seitenwände) [V] | n. g. | |
| Slot-InCooler | IS-1 (Typenbezeichnung „IS-1 Slot-InCooler"), laut Text „unabhängig vom Schranktyp und -hersteller" [V] | n. g. | Racktiefe 1.000/1.200, H 2.000/2.200 |
| SideCooler (alle) | IS-1 (Typ „IS-1 SC …"), H/T müssen zum Rack passen [V] | n. g. | |
| BackCooler / IVU | nur IS-1 („Rückseite des IS-1 Racks") [V] | nein [I] | Rackbreite 600/700/800 |
| InRack DLC | 19"-Einschub, Referenz IS-1 800 × 2.200 × 1.400 [V] | 19" [I] | |
| Manifold | „Racks nach Industriestandard" [V] | [I] ja | 1.500 / 1.800 mm |

## 10. Widersprüche & Lücken
Widersprüche: WallCooler Tiefe 800 (Katalog, Bestell-Nr.) vs. 1.000 mm (Web); Micro/Mini-DC nutzbare HE Produktseite vs. Konfigurator; SideCooler DX Mindestlast 40 % (DE) vs. 30 % (EN); BackCooler Bezugstemperatur 18/24 (Katalog) vs. 15/21 °C (Manual); Kaltwassersatz-Datenblatt vertauschte Dezimal-/Tausendertrennzeichen; Kaltwassersatz-Web „bis 47 kW", Kachel auf /kaltwasserkuehlung/ „< 36,2 kW" (= alte R410A-Reihe); InRack DLC Primär-Betriebsdruck 3 bar (Manual) vs. 10 bar (alter In-RackCooler); Enterprise 30 kW Höhe 2.000 (Katalog) vs. 2.000/2.200 (Web).
**Nicht gefunden:** Ausschnittmaße Filterlüfter; Lüfter-Nennmaß Aktivlüfter; Breite/Tiefe/Gewichte der Micro-/Mini-DC (nur Referenzprojekte 800 × 1.200 × 2.000); ProtectaCool Rack Maße/Anschlüsse/Gewicht; Manifold Abgangszahl/Teilung/Querschnitt; CDU als separates Produkt (SCHÄFER nutzt InRack DLC als CDU-Äquivalent); Rear-Door-Cooler aktiv außer IVU; Container-Edge-Lösungen (keine gefunden); Schallwerte Filterlüfter-Racks; Einhausungs-Dachelement-Gewichte; Freikühler aktuelle Website-Seite (nur Katalog).

## 11. Quellen (alle abgerufen 2026-09-28/29)
- https://www.schaefer-it-systems.de/de/angebot/cooling/ und Unterseiten: filterluefter, einhausung, luftkuehlung, kaltwasserkuehlung, backcooler, inside-ventilation-unit, slot-in-cooler, wall-cooler, sidecooler-dx, kaltwassersaetze, direct-liquid-cooling, protectacool-rack, manifoldsystem, inrack-dlc-systeme; /de/angebot/sidecooler-enterprise/
- https://www.schaefer-it-systems.de/de/edge-computing/micro-data-center/ (+ micro-dc-2/6/10/50), /de/edge-computing/mini-data-center/ (+ mini-dc-10/15/20/30), /de/edge-computing/edge-konfigurator/
- https://www.schaefer-it-systems.de/edge-configurator/assets/i18n/de.json und /edge-configurator/652.1a4c749855f78729.js (Konfigurator-Daten)
- https://www.schaefer-it-systems.com/en/offer/cooling/sidecooler-1/, /en/offer/micro-data-centre/, /en/edge-computing/edge-rack/
- PDFs unter https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/: IT_Cooling_DE.pdf; IT_Gesamtkatalog_D.pdf; IT_Netzwerk_D_06.12.2021.pdf; SCHAEFER_IT-Systems_Edge_UEbersichtsbroschuere-DE.pdf; Datenblaetter/Cooling/Filterluefter/filterluefter-und-austrittsluefter_pdb201905.pdf; Datenblaetter/Cooling/InRackcooler/IT_Datenblatt-DLC-System-D.pdf, IT_Flyer_DLC-Systeme_D_FINAL_28.02.2025.pdf, SCHAEFER_IT_Systems_Manual_In-Rack-DLC.pdf; Datenblaetter/Cooling/Kaltwassersaetze/IT_Datenblatt-Kaltwasser-D.pdf; Datenblaetter/Cooling/ProtectaCool_Rack/SCHAEFER_IT-Systems_Flyer_PROTECTA_COOL_RACK_DE.pdf; Datenblaetter/Cooling/Direct_Liquid_Cooling/SCHAEFER_IT-Systems_factsheet_direct_liquid_cooling_DE.pdf; Datenblaetter/Cooling/Backcooler/Bedienungsanleitung_BackCooler_Passiv_DE.pdf; Datenblaetter/Cooling/IVU/Factsheet_IVU_D.pdf, Manual_IVU_DE.pdf; Datenblaetter/Cooling/Sidecooler/sidecooler-cw-vergroesserter-wue_pdb201906.pdf, manual-sidecooler_cw-20220909.pdf, Manual_Sidecooler_DX_2022_DE.pdf; Datenblaetter/Edge_Computing/Edge-Filialloesungen-D.pdf, Flyer_Edge-Loesungen_Holz_DE.pdf; FLYER_Edge_Computing_*_DE.pdf
- Presse: https://www.tga-praxis.de/news/kuehl-rack-fuer-stabile-kuehlkreislaeufe-rechenzentren.html · https://die-gebaeudetechnik.de/protectacool-rack-fuer-stabile-kuehlkreislaeufe-in-high-density-rechenzentren/ · https://www.spirotech.de/produkte/protectacool-rack/ · https://www.sysbus.eu/?p=31272 · https://www.pressebox.de/pressemitteilung/data-center-group/Sichere-Rechenzentren-im-Fokus-SCHFER-IT-Systems-und-Data-Center-Group-gemeinsam-auf-der-it-sa-Expo-Congress-2026/boxid/1310823
