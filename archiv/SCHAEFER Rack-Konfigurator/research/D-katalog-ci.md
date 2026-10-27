# D – Produktkatalog, Datenblätter & Corporate Design · SCHÄFER IT-Systems

Stand: 28./29.09.2026 · Status: IN ARBEIT – Abschnitte 1+2 fertig, 3–5 folgen

**Methodik:** Vollständiger Crawl (curl) aller internen Links ab `/de/` (183 Seiten) und `/en/` (155 Seiten), plus HTML-Sitemap (`/de/sitemap/`, `/en/sitemap/`), plus AJAX-Endpunkte der Mediathek (7 Kategorien je Sprache). Eine `/sitemap.xml` existiert **nicht** (HTTP 404 auf .de und .com), `robots.txt` ist leer (`User-agent: *`). CMS: TYPO3 (Kommentar im HTML-Kopf, Pfade `/fileadmin/`, `/typo3conf/ext/provider/`, `/typo3temp/`).

Domains: DE = `https://www.schaefer-it-systems.de/de/…`, EN = `https://www.schaefer-it-systems.com/en/…` (die .de-Root leitet auf `/de/` um).

Legende: **[S]** = in Haupt-Navigation/HTML-Sitemap, **[H]** = „versteckte“ Seite (nur per interner Verlinkung auffindbar, nicht im Menü), **[ERR]** = verlinkt, aber nicht erreichbar.

---

## 1) Vollständiger Produktbaum mit URLs

Schreibweisen exakt wie auf der Website (Menü-/Sitemap-Label; abweichende H1-Titel in Klammern „H1:“).

### 1.1 Modernes Rechenzentrum (Marke „iQdata“) – `/de/angebot/` · EN „Modern data centre“ `/en/offer/`

Claim auf Menü-Teaser: „Unsere Rechenzentrumslösungen iQdata bieten alles aus einer Hand: Rack, Cooling, Power, Monitoring, Security und Service.“

#### IT-Racks – `/de/angebot/rack/` (H1: „iQdata Rack – Intelligente Server- und Netzwerklösungen für Ihr Rechenzentrum“) · EN `/en/offer/rack/`
| Produkt (DE-Label) | DE-URL | EN-Label / EN-URL | Kerndaten laut Seite |
|---|---|---|---|
| Serverschränke [S] | `/de/angebot/rack/serverschraenke/` | Server cabinets `/en/offer/rack/server-cabinets/` | Ratgeber-/Übersichtsseite zum IS-1 Serverrack; HE-Stufen 25/38/43/47 HE erklärt; 19 Zoll (482,6 mm) nach IEC 60297 / DIN EN 60297; HE à 44,45 mm; „Stat. Belastbarkeit: bis 1.800 kg“ (sic, andere Seiten: 18.000 N) |
| Serverrack IS-1 [S] (H1: „iQdata Serverrack IS-1 – Wächst mit Ihren Anforderungen“) | `/de/angebot/rack/serverrack-is1/` | Server rack IS-1 `/en/offer/rack/server-rack-is-1/` | Front- und Rücktür passiv belüftet (perforiert); Sockel geschlossen; ein- oder zweiflügelige Türen; verzinkter Innenausbau; IP20; Rahmenabstand vorne 112 mm; stat. bis 18.000 N; **Lichtgrau RAL 7035 oder RAL 9005 Tiefschwarz**; Türen einflügelig 25/38/43/47 HE, geteilt 43/47 HE; Öffnungswinkel 240°/180° (angereiht); max. Ausbauhöhe 47 HE (Standard), 56 HE (Projekt) |
| Schutzschrank IP54 [S] (H1: „Schutzschrank IS-1 mit IP54 – Für anspruchsvolle Umgebungen“) | `/de/angebot/rack/schutzschrank-ip-54/` | Enclosure IP54 `/en/offer/rack/enclosure-ip54/` | passiv belüfteter Sockel; eintürig; IP54; 112 mm; 18.000 N; RAL 7035/9005; Türen einflügelig 25/47 HE; max. Ausbauhöhe 43 HE |
| Colocation-Rack IS-1 [S] (H1: „… Speziell für RZ-Betreiber“) | `/de/angebot/rack/colocation-rack-is1/` | Colocation rack IS-1 `/en/offer/rack/colocation-rack-is-1/` | 2 oder 3 Abteile, je Abteil Front- und Rücktür, alle Türen 2-Punkt-Verriegelung; Innenausbau pulverbeschichtet; IP20; 250 N/HE; RAL 7035/9005; Ausbauhöhe/Abteil: 3 Abteile 13–15 HE, 2 Abteile 20–23 HE; Türöffnung 240°/180° |
| IT-Schrank für Filialen [S] (H1: „IT-Schränke für Filialen – Höchster Anspruch auf kleinstem Raum“) | `/de/angebot/rack/it-schrank-fuer-filialen/` | IT cabinets for branch offices `/en/offer/rack/it-cabinets-for-branch-offices/` | IP20 oder IP54; Luft- oder Wasserkühlung; bis 1,5 kW passiv, bis 10 kW aktiv; HE 25–47; optional Zutrittskontrolle, Rammschutzpalette, Schalldämmung; Rollout-Logistik |
| Rack Systemzubehör [S] (H1: „Systemzubehör Rack IS-1“) | `/de/angebot/rack/rack-systemzubehoer/` | Rack system accessories `/en/offer/rack/rack-system-accessories/` | Zubehör-Kategorien: Standard-Kabelmanagement · Inrack-Kabelmanagement · Kabelmanagement im Rechenzentrum · Verkleidungsteile · Bodengruppen · Belüftung und Klimatisierung · 19" Innenausbau, allgemeines Zubehör |
| IS-1 Sockelgestell [S] (Menü „Edge“: „Zubehör IS-1 Sockelgestell“; H1: „IS-1 Sockelgestell – Höhenvariabler Sockel“) | `/de/angebot/rack/is-1-sockelgestell/` | IS-1 plinth frame `/en/offer/rack/is-1-plinth-frame/` | Höhen 200 mm und 300 mm; Traglast bis 2.000 kg*; Alternative zum Doppelboden; abnehmbare Blenden |
| Netzwerkrack IS-1 [H] (Dublette unter /angebot/) | `/de/angebot/rack/netzwerkrack-is1/` | Network rack IS-1 `/en/offer/rack/network-rack-is-1/` | siehe 1.2 |

#### IT-Cooling – `/de/angebot/cooling/` (H1: „Intelligente Serverkühlung für Ihr Rechenzentrum – iQdata Cooling“) · EN „Cooling“ `/en/offer/cooling/`
Unterkategorie-Übersichten: **Luftkühlung** `/de/angebot/cooling/luftkuehlung/` (EN Air Cooling `/en/offer/cooling/air-cooling/`), **Kaltwasserkühlung** `/de/angebot/cooling/kaltwasserkuehlung/` (EN Chilled water cooling `/en/offer/cooling/chilled-water-cooling/`).

| Produkt | DE-URL | EN-Label / URL | Kerndaten |
|---|---|---|---|
| Direct Liquid Cooling [S] | `/de/angebot/cooling/direct-liquid-cooling/` | Direct Liquid Cooling `/en/offer/cooling/direct-liquid-cooling/` | Gemeinsame Lösung mit **Thomas-Krenn**; bis 50 kW/Rack; Hybridkühlung Wasser+Luft; InRack DLC Standard, Manifold-System, Sidecooler, redundante 3-phasige PDU, KI-gestütztes Monitoring |
| ProtectaCool Rack [S] | `/de/angebot/cooling/protectacool-rack/` | ProtectaCool Rack `/en/offer/cooling/protectacool-rack/` | Wasseraufbereitung im IT-Rack: Vakuumentgaser, Schlamm-/Magnetitabscheider, Druckhaltung, Entsalzung; GLT-/IP-Schnittstellen |
| Manifoldsystem [S] | `/de/angebot/cooling/manifoldsystem/` | Manifold system `/en/offer/cooling/manifoldsystem/` | OCP-konforme UQD-Kupplungen UQD02/04/06/08; Längen 1500 mm und 1800 mm; links/rechts; Edelstahl 304, bis 15 bar |
| Luftkühlung [S] (Übersicht) | `/de/angebot/cooling/luftkuehlung/` | Air Cooling | Filterlüfter + Einhausungen |
| Kaltwasserkühlung [S] (Übersicht) | `/de/angebot/cooling/kaltwasserkuehlung/` | Chilled water cooling | Übersicht CW-Modelle |
| Filterlüfter [S] | `/de/angebot/cooling/filterluefter/` | Fan filter `/en/offer/cooling/fan-filter/` | < 4 kW; IP54; Montage in Rackseite; für geschlossene Racks |
| Einhausung [S] (H1: „Einhausung für IT-Systeme: Individuell und energieeffizient“) | `/de/angebot/cooling/einhausung/` | Enclosures `/en/offer/cooling/enclosures/` | < 10 kW; modular; **Kalt- oder Warmgang**; versch. Türlösungen; opt. Löschdüsen, Strömungssensoren; herstellerunabhängig; Gangbreite < 1,8 m; Schrankhöhe < 2,6 m; Sandwichelemente |
| InRack DLC Systeme [S] | `/de/angebot/cooling/inrack-dlc-systeme/` | InRack DLC Systems `/en/offer/cooling/inrack-dlc-systems/` | **InRack DLC Standard** bis 50 kW, **InRack DLC Extreme** bis 150 kW; Wassertemp. bis ca. 60 °C; Plattenwärmeübertrager; Taupunkt-/Drucküberwachung |
| SideCooler Enterprise/HPC [S] (H1: „SideCooler Enterprise und HPC – Intelligent, skalierbar, stark“) | `/de/angebot/sidecooler-enterprise/` (!) nicht unter /cooling/ | SideCooler Enterprise/HPC `/en/offer/cooling/sidecooler-enterprise/hpc/` | Enterprise 30 kW (1–5 Vent.) / 40 kW (1–6 Vent.), B 300 mm, T 1.000/1.200 mm, H 2.000/2.200 mm; **HPC** 60 kW, 5 Vent., 8.000 m³/h, T 1.200/1.400 mm, H 2.200 mm; CW bis 30 °C; HTTP(S), SNMP, BACnet |
| SideCooler DX [S] | `/de/angebot/cooling/sidecooler-dx/` | SideCooler DX `/en/offer/cooling/sidecooler-1/` | Kältemittel (DX); 4,8–28 kW; HTTP(S), SNMP, BACnet |
| SideCooler Economy [H] (nicht im Menü, aber in Cooling-Matrix) | `/de/angebot/cooling/sidecooler-economy/` | SideCooler Economy `/en/offer/cooling/sidecooler-small/` | CW/Wasser-Glykol; 10 bzw. bis 30 kW; H 2.000/2.200 mm, **B 300 mm**, T 1.000/1.200 mm; IP54; 10 bar |
| Slot-InCooler [S] | `/de/angebot/cooling/slot-in-cooler/` | Slot-InCooler `/en/offer/cooling/slot-incooler/` | 10 kW; 4 Ventilatoren; H 1.710 mm, **B 105 mm**, T 934–1.134 mm; IP20; zwischen 19"-Ebene und Seitenwand |
| WallCooler [S] | `/de/angebot/cooling/wall-cooler/` | WallCooler `/en/offer/cooling/wallcooler/` | 4 kW; 2 Ventilatoren; H 1.500, B 300, T 1.000 mm; IP54; seitliche Montage am Serverrack; opt. Kippschutzkonsole |
| Kaltwassersätze [S] | `/de/angebot/cooling/kaltwassersaetze/` | Cold water Chillers `/en/offer/cooling/kaltwassersaetze/` | 11–47 kW (18/24 °C); 4 Leistungsstufen; R290 (Propan); L 1.700–2.330, H 2.121, B 1.025 mm; 600–950 kg |
| BackCooler [S] | `/de/angebot/cooling/backcooler/` | Backcooler `/en/offer/cooling/backcooler/` | Rücktürkühler (CW), passiv ohne Ventilatoren; < 30 kW; **B 120 mm**, T 600/700/800 mm, H 2.000/2.200 mm |
| Inside Ventilation-Unit [S] | `/de/angebot/cooling/inside-ventilation-unit/` | Inside Ventilation Unit `/en/offer/cooling/inside-ventilation-unit/` | für BackCooler; 4 EC-Axialventilatoren à 1.125 m³/h; max 4.500 m³/h; 570 W; C14; opt. A/B-Box |
| Freikühler [ERR] | `/de/angebot/cooling/freikuehler/` (verlinkt, **nicht erreichbar**) | – | nur Bedienungsanleitung/Inbetriebnahme-Formular in Mediathek; Glossar `/de/glossar/freikuehler/` |

Cooling-Auswahlmatrix auf `/de/angebot/cooling/` (Filter „Benötigte Kühlleistung“ / „Vorhandene IT-Infrastruktur“): 0–4 kW, 4–10 kW, 10–30 kW, 30–50 kW, 60 kW, bis 150 kW; Kategorien „Kühlen mit Kältemittel (DX)“, „Kühlen mit Kaltwasser (CW)“, „Offene Racks“, „Geschlossene Racks mit Kältemittel (DX)“, „Geschlossene Racks mit Kaltwasser (CW)“, „Direkte Kühlung im Rack“, „Kühlen über die Rackseite“.

#### IT-Power – `/de/angebot/it-power/` (H1: „IT Power – ideale PDU ins Rack integrieren“) · EN `/en/offer/it-power/`
| Produkt | DE-URL | EN-URL | Kerndaten |
|---|---|---|---|
| xFlex Rack PDU [S] (H1: „Intelligente PDU – xFlex Rack PDU von SCHÄFER IT-Systems“) | `/de/angebot/it-power/xflex-rack-pdu/` | `/en/offer/it-power/xflex-rack-pdu/` | Hot-swappable Kommunikationskarte, Quad-Stecker („Quad-Outlet“), Remote Display, externe Sensoren; Zusatzprodukt **AdaptiveSensors** („Adaptive Sensoren“); Management-Software **xFlex Insight** |
| PDU Konfigurator [S] | `/de/pdu-konfigurator/` | – (nicht in EN-Sitemap) | eingebettetes Smartsheet-Formular `https://app.smartsheet.eu/b/form/019f7ede951c77e78c45e176c71da879` |
| iFlex-Rack-PDU [S] (URL-Slug noch „iqdata-rack-pdu“) | `/de/angebot/it-power/iqdata-rack-pdu/` | `/en/offer/it-power/iqdata-rack-pdu/` | Typen: Managed · Switched · Output Metered · Input Metered · Basic; Differenzstrommessung Typ B; < 3 W Eigenverbrauch; 60 °C Betriebstemp. |
| EasyNet Rack PDU [S] (H1: „EasyNet Rack PDU für einfache Stromversorgung“) | `/de/angebot/power/power-basic/` | `/en/offer/power/basic-pdu/` | Basic PDUs; 1ph oder 3ph bis max. 3x16A; C14/C20-Eingänge für USV; Überspannungsschutz, Netzfilter, RCD, LS |

#### IT-Monitoring – `/de/angebot/monitoring/` (H1: „iQdata Monitoring – Permanente Transparenz für Ihr Rechenzentrum“) · EN „Monitoring“ `/en/offer/monitoring/`
| Produkt | DE-URL | EN-URL | Kerndaten |
|---|---|---|---|
| Rack and Room Monitoring System [S] (H1: „Rack&Room Monitoring – Permanente Kontrolle aller relevanten Daten“) | `/de/angebot/monitoring/rackroom/` | `/en/offer/monitoring/rack-and-room-monitoring-system/` | Komponenten: RMS 442, 842+ · RMS extension unit · RMS 64DI unit · RMS dry output · RMS temp. probe · RMS humidity probe · RMS door probe · RMS leak probe · RMS leak cable probe |
| DCIM - Infrastructure Management [S] (H1: „iQdata Monitoring – DCIM“) | `/de/angebot/monitoring/dcim/` | `/en/offer/monitoring/dcim-infrastructure-management/` | Asset Management, Kabelmanagement, Energiedatenmanagement, Work Order, Future Ressource Management, Reportings; DIN EN 50600 |
| Data Center Monitoring [H] | `/de/angebot/monitoring/data-center-monitoring/` | – | SEO-Seite (RMS 442/842+) |
| Serverraum-Überwachung [H] (H1: „… iQdata RMS 842+“) | `/de/angebot/monitoring/serverraum-ueberwachung/` | – | RMS 842+: 44,45 × 440 × 79,4 mm (1 HE, 19"), 1,2 kg, Stahlblech, **RAL 9005** |
| Temperaturüberwachung Serverraum [H] | `/de/angebot/monitoring/temperaturueberwachung-serverraum/` | – | iQdata RMS temp. probe / humidity probe (RJ11) |

#### IT-Security – `/de/angebot/security/` (H1: „iQdata Security – Sicherheit ohne Kompromisse“) · EN `/en/offer/security/`
| Produkt | DE-URL | EN-URL | Kerndaten |
|---|---|---|---|
| Brandfrüherkennung [S] | `/de/angebot/security/brandfrueherkennung/` | Early fire detection `/en/offer/security/early-fire-detection/` | Ansaugrauchmelder; Branddetektions- und Löschsystem (Gaslöschung, Soft-Shutdown) |
| Intelligente Türschließsysteme [S] | `/de/angebot/security/intelligente-tuerschliesssysteme/` | Intelligent door locking systems `/en/offer/security/intelligent-door-locking-systems/` | e-lock Wireless · e-lock Wired · e-lock Stand-Alone · e-lock Basic; Datenblätter: iQdata Access Unit HID, Access Unit Wireless EU, CAN Tastatur, Control Unit, e-lock 1150, e-lock Stand Alone 13 (13,56 MHz); Partner EMKA (Konformitätserklärung) |

#### IT-Service – `/de/angebot/it-service/` (H1: „IT-Service – Die perfekte Rundumversorgung“) · EN `/en/offer/it-service/`
Portfolio: Planungsunterstützung · Energieeffizienzanalysen · Inbetriebnahme / Werksabnahme · Lasttests · Montagen · Störungsbehebung · Wartung / Ersatzteile · Wartungs- und Inspektionsverträge · Rechenzentrums-Reinigung · Modulares „Installation-Concept“.

#### Weitere Seiten unter „Modernes Rechenzentrum“
- **iQdata - Rechenzentrumslösungen** [S] `/de/angebot/iqdata-das-intelligente-rechenzentrum/` (H1: „Experten für IT-Infrastruktur“, „Mit iQdata RZ-Potenziale voll ausschöpfen“) · EN „iQdata“ `/en/offer/iqdata/`
- **Anwendungen** [S] `/de/angebot/anwendungen/` – verlinkt auf Referenzen im Newsroom: Media & Broadcast (ProSiebenSat.1), Cloud & Colocation (SUPRANET AG), Finanzen & Versicherung (Creditreform), Forschung & Lehre, Systemhaus, Telekommunikation, Flughafenbetrieb (mit RUL AG)
- **Lösung für Edge Computing: Mikro-Rechenzentrum** [H] `/de/angebot/mikro-rechenzentrum/`
- **Netzwerktechnik** (Dublette) [H] `/de/angebot/netzwerktechnik/`

### 1.2 Netzwerktechnik – `/de/netzwerktechnik/` · EN „Network technology“ `/en/offer/network-technology/`
Claim: „Wir sind der Spezialist für Produkte rund um die Netzwerktechnik – von der Entwicklung über die Produktion bis hin zur Kundenbetreuung vor Ort.“

- **Netzwerkschränke** [S] `/de/netzwerktechnik/netzwerkschraenke/` · EN Network cabinets `/en/offer/rack/network-cabinets/`
  - **Netzwerkrack IS-1** [S] (H1: „Netzwerkrack IS-1 – Nachhaltig und anpassbar“) `/de/netzwerktechnik/netzwerkschraenke/netzwerkrack-is-1/` · EN `/en/offer/rack/network-rack-is-1/` – **Sichttür vorne, Rücktür geschlossen**; passiv belüfteter Sockel; Verkabelung Boden oder Dach; IP20; 112 mm; 18.000 N; RAL 7035/9005; Türen einflügelig 25/38/43/47 HE, geteilt 43/47 HE; max. 47 HE (Std.)/56 HE (Projekt)
  - **PX Rack** [S] (H1: „PX Rack – Der standardisierte Netzwerkschrank“) `/de/netzwerktechnik/netzwerkschraenke/px-rack/` · EN `/en/offer/network-technology/px-rack/` – Schwenkhebelgriff; zerlegbar; 100 mm Sockel optional; **lichtgrau RAL 7035**; Türen an allen 4 Seiten möglich; IP20; 750 kg; Türen 25/43 HE; Tiefen 600/800/1.000 mm; Breiten 600/800 mm; Varianten laut Datenblatt: PX Netzwerkschrank, PX Netzwerkschrank mit Rückwand, PX Serverschrank
  - **NT Box** [S] (H1: „NT Box / NT Mini Rack – Montagefreundliche Kleingehäuse für Ihr Netzwerk“) `/de/netzwerktechnik/netzwerkschraenke/nt-box/` · EN `/en/offer/network-technology/nt-box/` – Varianten: **NT Box Flat-Pack · NT Box 3-teilig · NT Box Slimline · NT Mini Rack**; 6/9/12/15/18/21 HE; Türöffnung 110°
- **EasyNet Rack PDU** [S] (Querverweis auf `/de/angebot/power/power-basic/`)
- **Netzwerktechnik Zubehör** [S] (H1: „Systemzubehör Netzwerktechnik“) `/de/netzwerktechnik/netzwerktechnik-systemzubehoer/` · EN `/en/offer/network-technology/network-technology-system-accessories/` – Kategorien: Kabelmanagement · Zubehör NT Boxen · Stromversorgung · Belüftung und Klimatisierung · 19" Innenausbau und allgemeines Zubehör
  - PDU Steckdosenleisten `/de/netzwerktechnik/netzwerktechnik-systemzubehoer/pdu-steckdosenleisten/` · EN PDU power strips `…/pdu-power-strips/`
  - Lüfter Netzwerkschrank `/de/netzwerktechnik/netzwerktechnik-systemzubehoer/luefter-netzwerkschrank/` · EN Network cabinet fan `…/network-cabinet-fan/`
  - Serverschrank 19 Zoll `/de/netzwerktechnik/netzwerktechnik-systemzubehoer/serverschrank-19-zoll/` · EN 19-inch server cabinet `…/19-inch-server-cabinet/`
  - Rack Steckdosenleiste `/de/netzwerktechnik/netzwerktechnik-systemzubehoer/rack-steckdosenleiste/` · EN Rack power strip `…/rack-power-strip/`
  - Serverschrank Kabeleinführungen `/de/netzwerktechnik/netzwerktechnik-systemzubehoer/serverschrank-kabeleinfuehrungen-effizient-und-sicher/` · EN Server cabinet cable entry points `…/server-cabinet-cable-entry-points/`
  - (Hinweis: diese 5 Unterseiten sind SEO-/Ratgeberseiten, keine Einzelprodukt-Datenblätter)
- **Schrankkonfigurator** [S] `/de/netzwerktechnik/schrankkonfigurator/` – „Jetzt herunterladen“: **herunterladbare Konfigurator-Software** hinter Lead-Formular (Anrede, Vorname, Nachname, E-Mail). Text: „Konfigurieren Sie Netzwerkschränke, Wandboxen, NT-Boxen und Zubehör … Wählen Sie Größe, Ausstattung, Schutzart, Belüftung und vieles mehr.“ (kein EN-Pendant in Sitemap)
- **Handelspartner** [S] `/de/netzwerktechnik/handelspartner/` · EN Retail partners `/en/offer/network-technology/retail-partners/`

### 1.3 Edge Computing – `/de/edge-computing/` · EN `/en/edge-computing/`
- **Micro-Data-Center** [S] `/de/edge-computing/micro-data-center/` · EN Micro data centre `/en/edge-computing/micro-data-centre/` (je 1 Schrank)
  - Micro DC 2 – „Einschranklösung bis 2 kW“ `/de/edge-computing/micro-data-center/micro-dc-2/` – Luft-Luft, USV 3 kVA/3 kW, 1-ph 230 V
  - Micro DC 6 – „… bis 6 kW“ `/de/edge-computing/micro-data-center/micro-dc-6/` – Luft-Wasser, USV 6 kVA, 1-ph
  - Micro DC 10 – „… bis 10 kW“ `/de/edge-computing/micro-data-center/micro-dc-10/` – Luft-Wasser, USV 10 kVA, 3-ph 230/400 V
  - Micro DC 50 – „… bis 50 kW“ `/de/edge-computing/micro-data-center/micro-dc-50/` – Luft-Wasser und Wasser-Wasser, USV extern 50 kVA
- **Mini-Data-Center** [S] `/de/edge-computing/mini-data-center/` · EN Mini data centre `/en/edge-computing/mini-data-centre/`
  - Mini DC 10 – „Zweischranklösung bis 10 kW“ `…/mini-dc-10/`
  - Mini DC 15 – „Zweischranklösung bis 15 kW“ `…/mini-dc-15/`
  - Mini DC 20 – „Dreischranklösung bis 20 kW“ `…/mini-dc-20/`
  - Mini DC 30 – „Vierschranklösung bis 30 kW“ `…/mini-dc-30/`
  - Gemeinsame Ausstattung (Micro/Mini): Zutrittskontrolle „SCHÄFER e-lock stand-alone System“, Online-USV nach IEC 62040-3 (VFI-SS), 2 getrennte PDUs je Rack (USV / Normalnetz), RCM-Messung Typ B, Brandfrüherkennung & Löschsystem (ab 6 kW), Monitoring, Powerbox mit manuellem Bypass
  - Alte Slugs [H] (gleicher Inhalt): `/de/edge-computing/is-1-edge-rack/` (= Micro DC 2), `/is-1-edge-row-typ-2/` (= Mini DC 15), `/is-1-edge-row-typ-3/` (= Mini DC 20), `/is-1-edge-row-typ-4/` (= Mini DC 30) → früherer Produktname „IS-1 Edge Rack“ / „IS-1 Edge Row“
- Direct Liquid Cooling [S] (Querverweis) · Zubehör IS-1 Sockelgestell [S] (Querverweis)
- **Edge-Konfigurator** [S] `/de/edge-computing/edge-konfigurator/` · EN `/en/edge-computing/edge-configurator/` – iframe auf **eigene Angular-App** `https://www.schaefer-it-systems.de/edge-configurator/` (Title „Schäfer Edge Konfigurator“, Open Sans v15 lokal eingebunden) → **bestehender Online-Konfigurator von SCHÄFER, relevant als Referenz!**
- **Anwendungen** [S] `/de/edge-computing/anwendungen/` · EN Applications
  - Krankenhaus `/de/edge-computing/anwendungen/krankenhaus/` (Referenz Hermann-Josef-Krankenhaus Erkelenz; Detail [H] `…/krankenhaus/mikro-rechenzentrum/`)
  - Industrie `/de/edge-computing/anwendungen/industrie/` (Referenz EMW Stahl-Service-Center; Detail [H] `…/industrie/lagerlogistik-mit-mikro-rechenzentrumsloesungen/`)
  - Lebensmittel `/de/edge-computing/anwendungen/lebensmittel/`
  - Schulen und Universitäten `/de/edge-computing/anwendungen/schulen-und-universitaeten/`
- **Systemhauspartner** [S] `/de/edge-computing/systemhauspartner/` · EN System integrator partner `/en/edge-computing/system-integrator-partner/`
- Ratgeber/SEO-Seiten [H]: Edge Rack `/de/edge-computing/edge-rack/`, Edge Server, Edge Device, Edge Gateways, Edge Netzwerk, IIoT Edge Computing, Fog Computing, Cloud Computing, Netzwerk-Latenz, Power Factor, Patchpanel, **Höheneinheit** `/de/edge-computing/hoeheneinheit/`, **Blindplatte** `/de/edge-computing/blindplatte/`, **Kabelmanagement** `/de/edge-computing/kabelmanagement/`

### 1.4 Unternehmen, Service-Seiten, Sonstiges
- Newsroom `/de/newsroom/` · Mediathek `/de/mediathek/` (EN Media `/en/media/`) · Unternehmen `/de/unternehmen/` (EN Company) · Nachhaltigkeit `/de/nachhaltigkeit/` (EN `/en/company/sustainability/`) · Karriere → `https://www.schaefer-werke.de/de/karriere`
- Kontakt `/de/kontakt/`, Ansprechpartner [H] `/de/kontakt/ansprechpartner/` · Glossar `/de/glossar/` (≈45 Einträge, u. a. C13, C19, PDU, Kaltgang, Warmgang, SideCooler, WallCooler, USV, SNMP, DIN EN 50600) · Impressum · Datenschutz · Cookie-Einstellungen · AGB (→ Mediathek #Cat17)
- Registrierung für Firmware-Updates [H] `/de/update-registrierung/` · Messe [H] `/de/it-sa-expocongress-2026/`
- Newsletter „dialog“ → `https://www.schaefer-werke.de/de/dialog-anmeldung/`
- Social: LinkedIn `https://www.linkedin.com/company/sch%C3%A4fer-it-systems/`, YouTube `https://www.youtube.com/user/schaeferwerkegmbh/`
- Telefon/Mail auf allen Produktseiten: **+49 2741 283-770**, **beratung@schaefer-it-systems.de**; CTA „Jetzt anfragen“

### 1.5 Schreibweisen-Referenz (exakt so auf der Website)
- Marke: **iQdata** (klein i, groß Q) – „iQdata Rack“, „iQdata Cooling“, „iQdata Monitoring“, „iQdata Security“, „iQdata Serverrack IS-1“, „iQdata RMS 842+“, „iQdata Access Unit HID“
- Firma: **SCHÄFER IT-Systems** (SCHÄFER in Versalien, „IT-Systems“ mit Bindestrich); Gruppe: **SCHÄFER Werke Gruppe** / EN „SCHÄFER Werke Group“; im Fließtext vereinzelt „Schäfer IT-Systems“ (inkonsistent)
- Rackfamilie: **IS-1** (mit Bindestrich) – „Serverrack IS-1“, „Netzwerkrack IS-1“, „Colocation-Rack IS-1“, „Schutzschrank IS-1 mit IP54“, „IS-1 Sockelgestell“; URL-Slugs teils „is1“
- Höheneinheit: **HE** (z. B. „47 HE“, mit Leerzeichen); EN-Seiten nutzen „U“ (nicht verifiziert für jede Seite)
- Deutsche Gattungsbegriffe: **Serverschrank / Serverschränke**, **Netzwerkschrank / Netzwerkschränke**, **Netzwerkrack**, **Serverrack**, **Schutzschrank**, **Einhausung** (Singular im Menü), **Kaltgang/Warmgang**, „19 Zoll“ / „19"“
- Kühlgeräte (CamelCase!): **SideCooler**, **BackCooler** (EN-Menü: „Backcooler“), **WallCooler**, **Slot-InCooler**, **InRack DLC**, **ProtectaCool Rack**, „Inside Ventilation-Unit“ (EN: „Inside Ventilation Unit“), „Manifoldsystem“
- Power: **xFlex Rack PDU**, **iFlex-Rack-PDU** (mit Bindestrichen), **EasyNet Rack PDU**, „AdaptiveSensors“/„Adaptive Sensoren“, „Quad-Outlet“
- Edge: **Micro DC 2/6/10/50**, **Mini DC 10/15/20/30**, „Micro-Data-Center“, „Mini-Data-Center“ (Bindestriche im Menü)
- Farben der Racks: „Lichtgrau RAL 7035“, „RAL 9005 Tiefschwarz“ / „Tiefschwarz RAL 9005“

---

## 2) Datenblätter & Downloads (Titel + URL)

Basis-URL für alle Pfade: `https://www.schaefer-it-systems.de` (dieselben Dateien sind auch unter `.com` erreichbar). Mediathek-Kategorien werden per AJAX geladen: `/de/mediathek?…tx_ccmediathek_mediapluginajax[categorie]=<ID>&type=5008` (IDs: 8 Broschüren, 137 Bedienungsanleitungen, 70 Servicedokumente, 68 Software- & Firmwareupdates, 24 Videos, 16 Zertifikate, 17 AGBs).

### 2.1 Produkt-Datenblätter (von den Produktseiten, DE / EN)
| Produkt | Titel (DE) | DE-Datei | EN-Datei |
|---|---|---|---|
| Serverrack IS-1 / Serverschränke | Datenblatt IS-1 Serverschrank | `/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/serverrack_pdb201905.pdf` | `/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/server-rack_pdb201906en.pdf` |
| Serverrack IS-1 | Konformitätserklärung | `/fileadmin/Redakteur/IT/PDFs_Mediathek/Konformitserserklaerungen/Konformitaetserklaerung_IS-1.pdf` | `…/Konformitserserklaerungen/Konformitaetserklaerung_IS-1_en.pdf` |
| Netzwerkrack IS-1 | Datenblatt IS-1 Netzwerkschrank | `/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/netzwerkrack_pdb201905.pdf` | `…/Datenblaetter/Rack/network-rack_pdb201906en.pdf` |
| Schutzschrank IP54 | Datenblatt IS-1 Schutzschrank | `/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/schutzschrank-ip54_pdb201905.pdf` | `…/Datenblaetter/Rack/enclosure-ip54_pdb201906en.pdf` |
| Colocation-Rack IS-1 | Datenblatt Colocation-Rack IS-1 | `/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/colocation-rack_pdb201908.pdf` | `…/Datenblaetter/Rack/colocation-rack_pdb201908en.pdf` |
| IS-1 Sockelgestell | Factsheet IS-1 Sockelgestell | `/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/Zubehoer/SCHAEFER_IT-SYSTEMS_Flyer_IS-1-Sockelgestell_DE.pdf` | `…/Rack/Zubehoer/SCHAEFER_IT-SYSTEMS_Flyer_IS-1-Sockelgestell_EN.pdf` |
| Rack (Montage) | Checkliste Rack Montage | `/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/Checkliste_Standardmontage_Positionen.pdf` | – |
| PX Rack | Datenblatt PX Netzwerkschrank | `/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Netzwerktechnik/px-netzwerkschrank_pdb201905.pdf` | `…/Netzwerktechnik/px-network-cabinet_pdb201905en.pdf` |
| PX Rack | Datenblatt PX Netzwerkschrank mit Rückwand | `…/Datenblaetter/Netzwerktechnik/px-netzwerkschrank-rueckwand_pdb201905.pdf` | `…/Netzwerktechnik/px-network-cabinet-rear-panel_pdb201905en.pdf` |
| PX Rack | Datenblatt PX Serverschrank | `…/Datenblaetter/Netzwerktechnik/px-serverschrank_pdb201905.pdf` | `…/Netzwerktechnik/px-server-cabinet_pdb201905en.pdf` |
| NT Box | Datenblatt NT Box (Flat-Pack) | `…/Datenblaetter/Netzwerktechnik/nt-box-flat-pack_pdb201905.pdf` | `…/Netzwerktechnik/nt-box-flat-pack_pdb201905en.pdf` |
| NT Box | Montageanleitung | `…/Datenblaetter/Netzwerktechnik/montageanleitung-nt-box-it-201201de.pdf` | EN-Seite verlinkt `/fileadmin/Redakteur/IT/PDFs_Mediathek/montageanleitung-nt-box-it-201201de.pdf` (nur DE) |
| Filterlüfter | Datenblatt Filterlüfter & Austrittsfilter | `…/Datenblaetter/Cooling/Filterluefter/filterluefter-und-austrittsluefter_pdb201905.pdf` | `…/Cooling/Filterluefter/filter-fan-and-exhaust-filter_pdb201905en.pdf` |
| InRack DLC | Flyer InRack DLC Systeme | `…/Datenblaetter/Cooling/InRackcooler/IT_Flyer_DLC-Systeme_D_FINAL_28.02.2025.pdf` | `…/InRackcooler/IT_Flyer_DLC-Systeme_EN_FINAL_28.02.2025.pdf` |
| InRack DLC | Datenblatt InRack DLC Systeme | `…/Datenblaetter/Cooling/InRackcooler/IT_Datenblatt-DLC-System-D.pdf` | `…/InRackcooler/IT_Datasheet-DLC-System-EN.pdf` |
| InRack DLC | Bedienungsanleitung | `…/Datenblaetter/Cooling/InRackcooler/SCHAEFER_IT_Systems_Manual_In-Rack-DLC.pdf` | (gleich) |
| Direct Liquid Cooling | Factsheet | `…/Datenblaetter/Cooling/Direct_Liquid_Cooling/SCHAEFER_IT-Systems_factsheet_direct_liquid_cooling_DE.pdf` | `…_EN.pdf` |
| ProtectaCool Rack | Flyer ProtectaCool Rack | `…/Datenblaetter/Cooling/ProtectaCool_Rack/SCHAEFER_IT-Systems_Flyer_PROTECTA_COOL_RACK_DE.pdf` | `…_EN.pdf` |
| Inside Ventilation-Unit | Datenblatt IVU | `…/Datenblaetter/Cooling/IVU/Factsheet_IVU_D.pdf` | `…/IVU/Factsheet_IVU_EN.pdf` |
| Inside Ventilation-Unit | Bedienungsanleitung IVU | `…/Datenblaetter/Cooling/IVU/Manual_IVU_DE.pdf` | `…/IVU/Betriebsanleitung_IVU_EN.pdf` |
| Kaltwassersätze | Datenblatt Kaltwassersätze | `…/Datenblaetter/Cooling/Kaltwassersaetze/IT_Datenblatt-Kaltwasser-D.pdf` | `…/Kaltwassersaetze/IT_Datenblatt-Kaltwasser-EN.pdf` |
| SideCooler Enterprise | Datenblatt Sidecooler CS (CW, vergrößerter WÜ) | `…/Datenblaetter/Cooling/Sidecooler/sidecooler-cw-vergroesserter-wue_pdb201906.pdf` | – |
| SideCooler Enterprise | Schnellstartanleitung | `…/Datenblaetter/Cooling/Sidecooler/quickstartguide-sidecooler-cw_20170704de.pdf` | `…/Sidecooler/Quickstartguide_Sidecooler_cw_20230503.pdf` |
| SideCooler Enterprise | Bedienungsanleitung | `…/Datenblaetter/Cooling/Sidecooler/manual-sidecooler_cw-20220909.pdf` | `…/Sidecooler/manual-sidecooler_cw-en-20220909.pdf` |
| SideCooler DX | Bedienungsanleitung | `…/Datenblaetter/Cooling/Sidecooler/Manual_Sidecooler_DX_2022_DE.pdf` | `…/Sidecooler/Manual_SideCooler_DX_2022_EN_aktualisiert.pdf` |
| BackCooler | Bedienungsanleitung BackCooler Passiv | `…/Datenblaetter/Cooling/Backcooler/Bedienungsanleitung_BackCooler_Passiv_DE.pdf` | – |
| xFlex Rack PDU | Datenblatt xFlex Rack PDU | `…/Datenblaetter/Power/IT_Datenblatt-xFlex-PDU-D.pdf` | `…/Power/IT_Datenblatt-xFlex-PDU-EN.pdf` |
| xFlex Rack PDU | Flyer xFlex Rack PDU | `…/Datenblaetter/Power/IT_Flyer_xFlex_PDU_D.pdf` | `…/Power/IT_Flyer_xFlex_PDU_EN.pdf` |
| xFlex Rack PDU | Flyer Quad-Outlet | `/fileadmin/Redakteur/IT/PDFs_Mediathek/IT_Flyer_Quad-Outlet_D.pdf` | `…/IT_Flyer_Quad-Outlet_EN.pdf` |
| xFlex Rack PDU | Flyer Adaptive Sensoren | `…/Datenblaetter/Power/IT_Flyer_Adaptive_Sensoren_D.pdf` | `…_EN.pdf` |
| xFlex Rack PDU | Bedienungsanleitung Adaptive Sensoren | `…/Datenblaetter/Power/IT_Manual_AdaptiveSensors_DE.pdf` | `…/Power/IT_Manual_AdaptiveSensors_EN.pdf` |
| xFlex Rack PDU | Quickstart xFlex PDU | `…/Datenblaetter/Power/Quickstart_Guide_xFlex_PDU.pdf` | (gleich) |
| xFlex Rack PDU | xFlex API (Kurzanleitung zur Entwicklung) | `…/Datenblaetter/Power/xFlex_API_Kurzanleitung_zur_Entwicklung.pdf` | – |
| xFlex Rack PDU | Modbus Datenregister | `…/Datenblaetter/Power/Modbus_Datenregister_xFlex_DE.pdf` | `…/Power/Modbus_Datenregister_xFlex_EN.pdf` |
| xFlex Rack PDU | xFlex PDU und Insight (Manuals, ZIP) | `…/Datenblaetter/Power/SCHAEFER-IT-Systems_xFlex_PDU_Insight_Manuals.zip` | (gleich) |
| xFlex Rack PDU | Konformitätserklärung / (Adaptive Sensoren) | `…/Konformitserserklaerungen/Konformitaetserklaerung_xFlex_Smart-Rack-PDUs.pdf`, `…/Konformitaetserklaerung_AdaptiveSensors.pdf` | `…/Declaration_of_Conformity_xFlex_Smart-Rack-PDUs.pdf`, `…/Delcaration_of_Conformity_AdaptiveSensors.pdf` (sic) |
| iFlex-Rack-PDU | Datenblatt iFlex-Rack-PDU | `…/Datenblaetter/Power/IT_Datenblatt_iFlex-PDU_D.pdf` | `…/Power/IT_Datenblatt_iFlex-PDU_EN.pdf` |
| iFlex-Rack-PDU | Bedienungsanleitung iFlex-Rack-PDU | `…/Datenblaetter/Power/SCHAEFER_IT_Systems_Bedienungsanleitung_iFlex_PDU_20240612.pdf` | – |
| iFlex-Rack-PDU | Konformitätserklärung | `…/Konformitserserklaerungen/Konformitaetserklaerung_iQdata_Basic-_und_Smart-Rack-PDUs.pdf` | `…/Declaration_of_Conformity_iFlex_Smart-Rack-PDUs.pdf` |
| EasyNet Rack PDU | Bedienungsanleitung EasyNet PDU Basic | `…/Datenblaetter/Power/Bedienungsanleitung_EasyNet-PDU_Basic_DE.pdf` | `…/Power/Manual_EasyNet-PDU_Basic_EN.pdf` |
| RMS | Datenblatt iQdata RMS 442 (mit LTE-Modem) | `…/Datenblaetter/Monitoring/7808011_iQdata_RMS_442_mit_LTE-Modem.pdf` | `…/Monitoring/7808011_iQdata_RMS_442_with_LTE_modem.pdf` |
| RMS | Datenblatt iQdata RMS 842+ | `…/Datenblaetter/Monitoring/7808021_iQdata_RMS_842__mit_LTE-Modem.pdf` | `…/Monitoring/7808021_iQdata_RMS_842__with_LTE_modem.pdf` |
| RMS | Bedienungsanleitung RMS | `…/Datenblaetter/Monitoring/Bedienungsanleitung_RMS_DE.pdf` | `…/Monitoring/Manual_RMS_EN.pdf` |
| RMS | Konformitätserklärung (RMS 442) / (RMS 842+) | `…/Konformitserserklaerungen/EU-Konformitaetserklaerung-SAS-7808010-7808650___Stand_03.2026_.pdf`, `…/EU-Konformitaetserklaerung-SAS-7808020.pdf` | `…/EU-Declaration_of_Conformity-SAS-7808010-7808650___Stand_03.2026_.pdf`, `…/EU-Declaration_of_Conformity-SAS-7808020.pdf` |
| Türschließsysteme | Datenblatt iQdata Access Unit HID | `…/Datenblaetter/Security/access-unit-hid_pdb201905.pdf` | `…_pdb201905en.pdf` |
| Türschließsysteme | Datenblatt iQdata Access Unit Wireless EU | `…/Datenblaetter/Security/access-unit-wireless-eu_pdb201905.pdf` | `…_pdb201905en.pdf` |
| Türschließsysteme | Datenblatt iQdata CAN Tastatur | `…/Datenblaetter/Security/can-tastatur_pdb201905.pdf` | `…_pdb201905en.pdf` |
| Türschließsysteme | Datenblatt iQdata Control Unit | `…/Datenblaetter/Security/control-unit_pdb201905.pdf` | `…_pdb201905en.pdf` |
| Türschließsysteme | Datenblatt iQdata e-lock 1150 | `…/Datenblaetter/Security/e-lock-1150_pdb201905.pdf` | `…_pdb201905en.pdf` |
| Türschließsysteme | Datenblatt iQdata e-lock Stand Alone 13 | `…/Datenblaetter/Security/e-lock-stand-alone-13_56-mhz_pdb201905.pdf` | `…_pdb201905en.pdf` |
| Türschließsysteme | Konformitätserklärung (EMKA) | `…/Konformitserserklaerungen/EMKA_Zertifikat_REACH-SVHC-219_RoHS-III_IEC-62474_Konformitaet_DE.pdf` | `…/EMKA_EC-Declaration-of-Conformity_Program-3000_EN.pdf` |

(`…` = `/fileadmin/Redakteur/IT/PDFs_Mediathek`)

### 2.2 Mediathek – Broschüren (Kategorie 8), DE (27 Einträge)
| Titel | URL |
|---|---|
| IT-Edge Computing (Übersichtsbroschüre) | `/fileadmin/Redakteur/IT/PDFs_Mediathek/SCHAEFER_IT-Systems_Edge_UEbersichtsbroschuere-DE.pdf` (EN `…-EN.pdf`) |
| Direct Liquid Cooling | `…/Datenblaetter/Cooling/Direct_Liquid_Cooling/SCHAEFER_IT-Systems_factsheet_direct_liquid_cooling_DE.pdf` |
| ProtectaCool Rack | `…/Datenblaetter/Cooling/ProtectaCool_Rack/SCHAEFER_IT-Systems_Flyer_PROTECTA_COOL_RACK_DE.pdf` |
| Systemhauspartner | `…/Datenblaetter/SCHAEFER_IT_Systems_Flyer_Systemhaeuser_DE.pdf` (EN `…/SCHAEFER_IT-Systems_Flyer_Systemhaeuser_EN.pdf`) |
| IS-1 Sockelgestell | `…/Datenblaetter/Rack/Zubehoer/SCHAEFER_IT-SYSTEMS_Flyer_IS-1-Sockelgestell_DE.pdf` |
| Adaptive Sensoren | `…/Datenblaetter/Power/IT_Flyer_Adaptive_Sensoren_D.pdf` |
| Quad-Outlet | `…/IT_Flyer_Quad-Outlet_D.pdf` |
| xFlex Rack PDU | `…/Datenblaetter/Power/IT_Flyer_xFlex_PDU_D.pdf` |
| Rechenzentrums-Reinigung | `…/IT_Flyer_Reinigung_D.pdf` (EN `…_EN.pdf`) |
| Edge Computing in Unternehmen | `…/FLYER_Edge_Computing_Unternehmen_DE.pdf` (EN `…_EN.pdf`) |
| Edge Computing im Gesundheitswesen | `…/FLYER_Edge_Computing_im_Gesundheitswesen_Krankenhaus_Erkelenz_DE.pdf` (EN `…_EN.pdf`) |
| Edge Computing in der Logistik | `…/FLYER_Edge_Computing_Logistik_DE.pdf` (EN `…_EN.pdf`) |
| Edge Filiallösungen | `…/Datenblaetter/Edge_Computing/Edge-Filialloesungen-D.pdf` (EN `…-EN.pdf`) |
| Edge Lösungen aus Holz | `…/Datenblaetter/Edge_Computing/Flyer_Edge-Loesungen_Holz_DE.pdf` (nur DE) |
| Factsheet (SCHÄFER IT-Systems) | `…/SCHAEFER_IT-Systems_factsheet_DE.pdf` (EN `…_EN.pdf`) |
| SCHÄFER Werke Gruppe (Imagebroschüre) | `/fileadmin/Redakteur/SW/PDF/222911_Imagebroschuere_DE.pdf` (EN `/fileadmin/Redakteur/SW/PDF/222911_Imagebrochure_EN.pdf`) |
| IT Power | `…/Datenblaetter/Power/IT_Power_D.pdf` (EN `…/IT_Power_EN.pdf`) |
| Inside Ventilation-Unit | `…/Datenblaetter/Cooling/IVU/Factsheet_IVU_D.pdf` |
| iFlex-Rack-PDU | `…/Datenblaetter/Power/IT_Datenblatt_iFlex-PDU_D.pdf` |
| Netzwerktechnik | `…/IT_Netzwerk_D_06.12.2021.pdf` (EN `…/IT_Netzwerk_GB_06.12.2021.pdf`) |
| iQdata - Das intelligente Rechenzentrum | `…/iqdata-it-201607de.pdf` (EN `…/iqdata-it-201610en.pdf`) |
| IT Rack | `…/IT_Rack_D.pdf` (EN `…/IT_Rack_GB.pdf`) |
| IT Schrank für Filialen | `…/20210218-Flyer-IT-Schrank-Filialen-de.pdf` (EN verweist auf dieselbe DE-Datei) |
| IT Cooling | `…/IT_Cooling_DE.pdf` (EN `…/IT_Cooling_GB.pdf`) |
| IT Monitoring | `…/IT_Monitoring_06.12.22021_D.pdf` (sic, EN `…/IT_Monitoring_06.12.2021_GB.pdf`) |
| IT Security | `…/IT_Security_06.12.2021_D.pdf` (EN `…_GB.pdf`) |
| IT Service | `…/IT_Service_6.12.2021_D.pdf` (EN `…/IT_Service_06.12.2021_GB.pdf`) |
| **Hauptkatalog / Gesamtkatalog** (nur auf Produktseiten verlinkt, nicht in Mediathek) | `…/IT_Gesamtkatalog_D.pdf` (EN `…/IT_Gesamtkatalog_GB.pdf`) |

### 2.3 Mediathek – Bedienungsanleitungen (Kat. 137, DE 15 / EN 7)
InRack DLC `…/Datenblaetter/Cooling/InRackcooler/SCHAEFER_IT_Systems_Manual_In-Rack-DLC.pdf` · xFlex PDU und Insight (ZIP) · Quickstart Guide xFlex PDU · xFlex API · Adaptive Sensoren · iFlex-Rack-PDU · Monitoring RMS · EasyNet-PDU Basic (URLs s. 2.1) · außerdem nur in Mediathek:
- Freikühler `…/Servicedokumente/Bedienungsanleitung-Freikuehler.pdf`
- Kaltwassersatz `…/Servicedokumente/Bedienungsanleitung_Kaltwassersatz.pdf`
- In-RackCooler `…/Servicedokumente/Bedienungsanleitung_In-RackCooler.pdf`
- WallCooler `…/Servicedokumente/Bedienungsanleitung_WallCooler_Easy.pdf`
- BackCooler Passiv `…/Servicedokumente/Bedienungsanleitung_BackCooler_Passiv.pdf`
- SideCooler CW `…/Servicedokumente/Bedienungsanleitung_SideCooler_CW.pdf`
- SideCooler DX `…/Servicedokumente/Bedienungsanleitung_Sidecooler_DX.pdf`

### 2.4 Mediathek – Servicedokumente (Kat. 70, DE 23 / EN 1)
Checkliste Rack Montage `…/Datenblaetter/Rack/Checkliste_Standardmontage_Positionen.pdf` · xFlex Rack PDU (Modbus) · und unter `…/Servicedokumente/`: `Formular_Serviceprotokoll_Slot_in_Cooler.pdf`, `Formular_Serviceprotokoll_SideCooler_03.pdf`, `Formular_Serviceprotokoll_BackCooler_02.pdf`, `Formular_Unterweisungsnachweis_SideCooler.pdf`, `Formular_Servicebericht_02.06.2015_v01.pdf`, `Formular_Inbetriebnahmeprotokoll_WallCooler.pdf`, `Formular_Inbetriebnahmeprotokoll_Slot-InCooler.pdf`, `Formular_Inbetriebnahmeprotokoll_SideCooler_Economy.pdf`, `Formular_Inbetriebnahmeprotokoll_SideCooler_Enterprise.pdf`, `Formular_Inbetriebnahmeprotokoll_SideCooler_DX.pdf`, `FORMULAR_Abnahmeprotokoll_interaktiv_29.03.2022.pdf`, `Gewaehleistungsschreiben_Serviceeinsatz_ab_2024.pdf` (Service-Einsatz ab 2024), `Checkliste_fuer_Montagebedingungen.pdf`, `Checkliste_fuer_Anlieferbedingungen.pdf`, `Bereitstellungmeldung_Inbetriebnahme_Wallcooler.pdf`, `Bereitstellungmeldung_Inbetriebnahme_Slot-In-Cooler.pdf`, `Bereitstellungmeldung_Inbetriebnahme_SideCooler_DX.pdf`, `Bereitstellungmeldung_Inbetriebnahme_CW.pdf`, `Bereitstellungmeldung_Inbetriebnahme_Freikuehler.pdf`, `Bereitstellungmeldung_Inbetriebnahme_KWS.pdf`, `Bereitstellungsmeldung_Inbetriebnahme_Backcooler.pdf`

### 2.5 Software- & Firmwareupdates (Kat. 68)
- xFlex-Controller-PDU `/fileadmin/Redakteur/IT/Download/xFlex-controller-update-v5.156.1.zip`
- xFlex-Insight-Software `/fileadmin/Redakteur/IT/Download/xFlex-Insight-Software-v5.156.3.zip`
- Rack-Monitoring Systeme `/fileadmin/Redakteur/IT/Download/Update_SCHAEFER-IT-Systems_RMS_2.9.1-b246.zip`
- iFlex-Rack-PDU `/fileadmin/Redakteur/IT/Download/Update_SCHAEFER-IT-Systems_iFlex_PDU_v1.4.8.zip`

### 2.6 Videos (Kat. 24, YouTube-IDs aus Thumbnails)
Imagevideo `DNgtMWoS4DU` · Cloud und Colocation `LAiVVxi8XAs` · Edge Computing Video `Yp57IPDtfEU` (EN-Seite: `fnz9L8nWk4Y`) – Zuordnung Titel↔ID per Reihenfolge, nicht einzeln verifiziert.

### 2.7 Zertifikate (Kat. 16) & AGB (Kat. 17)
Zertifikate (`/fileadmin/Redakteur/SW/PDF/Zertifikate/`): ISO 50001:2018 gesamt `5029-407-HZ-DE.pdf`, ISO 50001:2018 `5029-407-UZ01-DE.pdf`, Anlage `5029-407-Anlage-DE.pdf`, Anlage 2 `5029-407-DE-Anlage2.pdf`, ISO 50001:2018 (SCHÄFER IT-Systems) `5029-407-UZ04-DE.pdf`, Ökostromzertifikat `Schaefer_Ausstattungssysteme_GmbH_2024_I_OEkostrom-Zertifikat_2024-2016-0001.pdf`, DIN EN ISO 9001:2015 `83019_100_DE_Zert.pdf` (EN jeweils `-EN`/`_EN_`).
AGB (`/fileadmin/Redakteur/SW/PDF/AGB/`): `AGB-SAS-dt-2011.pdf`, Einkaufsbedingungen `Einkauf-SAS-dt-2011.pdf`, `Vorschriften_und_Regelungen_fuer_Fremdfirmen_2023_06.pdf` (EN: `AGB-SAS-engl-2011.pdf`, `Einkauf-SAS-engl-2011.pdf`). → Rechtsträger laut Dateinamen: **Schäfer Ausstattungs-Systeme GmbH (SAS)**.

Auffälligkeit: Die EN-Seiten `/en/edge-computing/edge-gateways/` und `/edge-network/` verlinken fälschlich Lochblech-PDFs der Schwester-Sparte (`/fileadmin/Redakteur/LB/…perforated-metal…`).

---
(Abschnitte 3–5 folgen)
