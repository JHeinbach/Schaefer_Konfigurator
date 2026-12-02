# FS-Serie – Werkstatt-, Material-, Schwerlast-, Organisations-, Magazin- und Ölschränke

Inhalt: Wissensseite zur FS-Serie von SCHÄFER Betriebseinrichtungen (SCHÄFER Ausstattungssysteme GmbH, Betzdorf): Baukasten,
alle Varianten mit Maßen, Farben und Artikelnummern, Zubehör, Konfigurationsregeln, Konstruktion (für die 3D-Modelle), Belege,
Konflikte und offene Punkte. Stand 02.12.2026, erstellt offline aus lokalen Quellen. Maschinenlesbar: `daten.json`, Bilder: `bilder.json`.

## 1. Überblick

Die FS-Serie ist ein **Baukasten** aus Stahlschränken (Q2 S. 16, A):

- **Gehäuse** in 2 Höhen (1.105 / 1.950 mm), 3 Breiten (545 / 1.055 / 1.343 mm) und 3 Tiefen (420 / 520 / 620 mm).
- **Ausführung**: offenes Regal (Regalschrank) oder Flügeltürschrank mit **Vollblechtüren** oder **Sichtfenstertüren**.
- **6 Farbvarianten** (Korpus / Türen), **30 Jahre Garantie**.
- **Fachböden** verzinkt 50–150 kg, profiliert (Schwerlast) 200 kg, Gitterrost (nur Ölschrank).
- Zubehör: Schubladen (EcoSchub, Schublade FS), Tablarauszüge, Trennwände, Etikettenhalter, Orgaset, Kleiderstange,
  Gerätehalterleiste, Lochrasterwandset, Türregalböden, Haken/Halter, Abfallsammler, Abtropfschale, Elektronikschlösser QLEO.

Vorkonfigurierte Baureihen: **Werkstattschrank FS** (54 Gehäusetypen), **Schwerlastschrank FS** (6), **Organisationsschrank FS**
(Material- und Mehrzweckschrank, je Vollblech/Sichtfenster), **Magazinschrank FS** (4 Ausstattungen) und **Ölschrank FS** (1).

Kurz erklärt: *SAS-Nummer* = Bestellnummer des Herstellers (9 Ziffern + 3 Ziffern Farbschlüssel); *Shop-Nummer* = Artikelnummer
im SCHÄFER Shop (5 Ziffern + 1 Farbziffer, bei offenen Regalen teils eigene 6-stellige Nummern je Farbe).

## 2. Quellen und Belegklassen

| ID | Quelle | Bemerkung |
|---|---|---|
| Q1 | Typenkatalog FS-Serie (24 S., Bildseiten ohne Textebene) – Archivauswertung 06.10.2026, Abschnitt 'FS-Serie' – `archiv/SCHAEFER Rack-Konfigurator/research/betriebseinrichtungen-2026-10/NOTIZEN-ROHDATEN.md` – https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_FS-Serie_DE.pdf | Katalogseiten selbst nicht auf der VM (quellen/seiten fehlt); be-typen-fs enthält nur Seitenzahlen |
| Q2 | Produktinformation FS-Serie (17 S., Stand 01.02.2025) – `produktwissen/quellen/text/be-info-fs/seite-001.txt … seite-017.txt (identisch archiv/SCHAEFER Rack-Konfigurator/research/betriebseinrichtungen-2026-10/Info_FS-Serie.txt)` – https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf | 79 eingebettete Bilder (Detailfotos Rasterleiste, Bodenausgleich, Scharnier, Profilierung …) nicht auf der VM |
| Q3 | Live-Konfigurator, Produkt-Seeds FS (Stand 06.10.2026, aus Katalog und SCHÄFER Shop übertragen) – `schaefer-konfigurator-live/data/seed/products/02-fs-serie.json, 03-fs-material.json, 05-umwelt.json` | eigene Projektdaten, keine Herstellerquelle → Klasse C, wo nicht durch Q1/Q2 gedeckt |
| Q4 | BURG Qleo.Code Bedienungsanleitung 04-24 Rev. 01 (Zulieferer Elektronikschloss) – `produktwissen/quellen/text/be-ext-burg-qleo-code/` – https://bigboxx.de/media/pdf/48/cf/00/BURG_BAL_QleoCode_DE_04-24_Rev-01-komprimiert.pdf |  |
| Q5 | BURG Qleo.RFID Bedienungsanleitung 04-24 Rev. 01 – `produktwissen/quellen/text/be-ext-burg-qleo-rfid/` – https://bigboxx.de/media/pdf/db/42/f7/BURG_BAL_QleoRFID_DE_04-24_Rev-01-komprimiert.pdf |  |
| Q6 | Produktfotos im Live-Konfigurator (Freisteller, Herkunft nicht dokumentiert) – `schaefer-konfigurator-live/public/assets/img/fotos/fluegeltuerschrank.webp, fluegeltuerschrank-offen.webp, materialschrank.webp, materialschrank-offen.webp` |  |
| Q7 | Website-Header Betrieb (Sichtfenster- und Vollblechschrank 7035) – `schaefer-konfigurator-live/public/assets/img/fotos/welt-betrieb.webp, welt-betrieb-2.webp` – https://www.schaefer-betriebseinrichtungen.com/de/betrieb/ |  |
| Q8 | Register be-web.jsonl – Bildbeschreibungen der Website-Originalfotos FS (Bilder selbst nur auf dem Mac) – `produktwissen/quellen/register/be-web.jsonl` – https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Bilder/Betrieb/ |  |
| Q9 | Konfigurator-Generator, Standardwerte Schrank-Builder – `schaefer-konfigurator-live/shared/builders-meta.js` | Darstellungs-Standardwerte ohne Beleg → Klasse D |
| Q10 | Produktübersicht SCHÄFER Betriebseinrichtungen (Stand 09.07.2025) – `produktwissen/quellen/text/be-produktuebersicht/` – https://www.schaefer-betriebseinrichtungen.com/de/mediathek/ |  |

Belegklassen: **A** Herstellerangabe mit Fundstelle, **B** im Foto sichtbar/vermessen, **C** abgeleitet, **D** Annahme.
Wichtig: Der Typenkatalog FS besteht aus Bildseiten; auf der VM liegt nur seine Auswertung (Q1). Die Produktinformation (Q2) ist
als Text vorhanden, ihre 79 Detailfotos aber nicht.

## 3. Farben

| SAS-Schlüssel | Korpus | Türen | Name | Shop-Ziffer | Beleg |
|---|---|---|---|---|---|
| 020 | 7035 | 7035 | Lichtgrau / Lichtgrau | 1 | Q1, A; Q2 S. 16 (sechs Farbvarianten), A |
| 111 | 7035 | 5010 | Lichtgrau / Enzianblau | 2 | Q1, A |
| 120 | 7035 | 7016 | Lichtgrau / Anthrazitgrau | 5 | Q1, A |
| 023 | 9006 | 9006 | Weißaluminium / Weißaluminium | 9 | Q1, A |
| 211 | 9006 | 5010 | Weißaluminium / Enzianblau | 7 | Q1, A |
| 210 | 9006 | 7016 | Weißaluminium / Anthrazitgrau | 6 | Q1, A |
| 117 | offen (Q3: 7035) | offen, 'rot' (Q3: 3003) | Ölschrank rot | – | Schlüssel Q1, A; RAL-Werte unbelegt (Q3, C/D) |
| 000 | – | – | verzinkt / ohne Farbe (Fachböden, EcoSchub, Lochrasterwand, Haken) | – | Schlüsselbedeutung Q1 'Nummernsysteme', A; verzinkte Teile Q2 S. 7/9/12/15, A |

Offene Regalschränke (Werkstatt und Schwerlast) gibt es nur in **020** und **023** (der Katalog nennt nur zwei Shop-Nummern, Q1, A).
Fachböden, EcoSchub, Lochrasterwände und Haken sind **verzinkt** (Q2, A).

## 4. Werkstattschrank FS – alle 54 Gehäuse

Fachböden serienmäßig: H1105 = 2, H1950 = 4; Traglast je Boden: B545 = 50 kg, B1055 = 100 kg, B1343 = 150 kg (Q1, A).
SAS = Grundnummer + Farbschlüssel (z. B. `845600720` + `120`). Shop-Nummern je Farbe aus Q3, gegen die Grundnummern in Q1 geprüft
(alle 252 passen).

| T | H | Ausführung | B545 SAS / Shop-Katalog | B1055 SAS / Shop-Katalog | B1343 SAS / Shop-Katalog |
|---|---|---|---|---|---|
| 420 | 1105 | offen | 845600700 / 40255 | 845600702 / 40256 | 845600703 / 40257 |
| 420 | 1105 | Vollblech | 845600710 / 40264 | 845600712 / 40265 | 845600713 / 40266 |
| 420 | 1105 | Sichtfenster | 845600714 / 40267 | 845600716 / 40268 | 845600717 / 40269 |
| 420 | 1950 | offen | 845600704 / 406281(1)/407249(9) | 845600706 / 40622 | 845600707 / 40623 |
| 420 | 1950 | Vollblech | 845600720 / 40270 | 845600722 / 40271 | 845600723 / 40272 |
| 420 | 1950 | Sichtfenster | 845600724 / 40273 | 845600726 / 40274 | 845600727 / 40275 |
| 520 | 1105 | offen | 845600130 / 401730(1)/401731(9) | 845600110 / 401734/401735 | 845600100 / 401736/401737 |
| 520 | 1105 | Vollblech | 845600210 / 40178 | 845600190 / 40176 | 845600180 / 40175 |
| 520 | 1105 | Sichtfenster | 845600290 / 40186 | 845600270 / 40184 | 845600260 / 40183 |
| 520 | 1950 | offen | 845600170 / 401738/401739 | 845600150 / 401742/401743 | 845600140 / 401744/401745 |
| 520 | 1950 | Vollblech | 845600250 / 40182 | 845600230 / 40180 | 845600220 / 40179 |
| 520 | 1950 | Sichtfenster | 845600330 / 40190 | 845600310 / 40188 | 845600300 / 40187 |
| 620 | 1105 | offen | 845600735 / 406411/401649 | 845600734 / 409981/401569 | 845600732 / 401951/401629 |
| 620 | 1105 | Vollblech | 845600755 / 40276 | 845600750 / 40277 | 845600740 / 40278 |
| 620 | 1105 | Sichtfenster | 845600775 / 40279 | 845600770 / 40280 | 845600760 / 40281 |
| 620 | 1950 | offen | 845600335 / 40006 | 845600334 / 401746/401747 | 845600332 / 401748/401749 |
| 620 | 1950 | Vollblech | 845600355 / 40282 | 845600350 / 40192 | 845600340 / 40191 |
| 620 | 1950 | Sichtfenster | 845600375 / 40283 | 845600370 / 40194 | 845600360 / 40193 |

Shop-Nummern je Farbe (Vollblech/Sichtfenster: Katalognummer + Farbziffer 020→1, 111→2, 120→5, 023→9, 211→7, 210→6;
offene Regale: eigene Nummern):

| Gehäuse | Ausführung | Shop-Nummern (Farbe) |
|---|---|---|
| 545 × 420 × 1105 | offen | 402551 (020), 402559 (023) |
| 545 × 420 × 1105 | Sichtfenster | 402671 (020), 402672 (111), 402675 (120), 402679 (023), 402677 (211), 402676 (210) |
| 545 × 420 × 1105 | Vollblech | 402641 (020), 402642 (111), 402645 (120), 402649 (023), 402647 (211), 402646 (210) |
| 1055 × 420 × 1105 | offen | 402561 (020), 402569 (023) |
| 1055 × 420 × 1105 | Sichtfenster | 402681 (020), 402682 (111), 402685 (120), 402689 (023), 402687 (211), 402686 (210) |
| 1055 × 420 × 1105 | Vollblech | 402651 (020), 402652 (111), 402655 (120), 402659 (023), 402657 (211), 402656 (210) |
| 1343 × 420 × 1105 | offen | 402571 (020), 402579 (023) |
| 1343 × 420 × 1105 | Sichtfenster | 402691 (020), 402692 (111), 402695 (120), 402699 (023), 402697 (211), 402696 (210) |
| 1343 × 420 × 1105 | Vollblech | 402661 (020), 402662 (111), 402665 (120), 402669 (023), 402667 (211), 402666 (210) |
| 545 × 420 × 1950 | offen | 406281 (020), 407249 (023) |
| 545 × 420 × 1950 | Sichtfenster | 402731 (020), 402732 (111), 402735 (120), 402739 (023), 402737 (211), 402736 (210) |
| 545 × 420 × 1950 | Vollblech | 402701 (020), 402702 (111), 402705 (120), 402709 (023), 402707 (211), 402706 (210) |
| 1055 × 420 × 1950 | offen | 406221 (020), 406229 (023) |
| 1055 × 420 × 1950 | Sichtfenster | 402741 (020), 402742 (111), 402745 (120), 402749 (023), 402747 (211), 402746 (210) |
| 1055 × 420 × 1950 | Vollblech | 402711 (020), 402712 (111), 402715 (120), 402719 (023), 402717 (211), 402716 (210) |
| 1343 × 420 × 1950 | offen | 406231 (020), 406239 (023) |
| 1343 × 420 × 1950 | Sichtfenster | 402751 (020), 402752 (111), 402755 (120), 402759 (023), 402757 (211), 402756 (210) |
| 1343 × 420 × 1950 | Vollblech | 402721 (020), 402722 (111), 402725 (120), 402729 (023), 402727 (211), 402726 (210) |
| 545 × 520 × 1105 | offen | 401730 (020), 401731 (023) |
| 545 × 520 × 1105 | Sichtfenster | 401861 (020), 401862 (111), 401865 (120), 401869 (023), 401867 (211), 401866 (210) |
| 545 × 520 × 1105 | Vollblech | 401781 (020), 401782 (111), 401785 (120), 401789 (023), 401787 (211), 401786 (210) |
| 1055 × 520 × 1105 | offen | 401734 (020), 401735 (023) |
| 1055 × 520 × 1105 | Sichtfenster | 401841 (020), 401842 (111), 401845 (120), 401849 (023), 401847 (211), 401846 (210) |
| 1055 × 520 × 1105 | Vollblech | 401761 (020), 401762 (111), 401765 (120), 401769 (023), 401767 (211), 401766 (210) |
| 1343 × 520 × 1105 | offen | 401736 (020), 401737 (023) |
| 1343 × 520 × 1105 | Sichtfenster | 401831 (020), 401832 (111), 401835 (120), 401839 (023), 401837 (211), 401836 (210) |
| 1343 × 520 × 1105 | Vollblech | 401751 (020), 401752 (111), 401755 (120), 401759 (023), 401757 (211), 401756 (210) |
| 545 × 520 × 1950 | offen | 401738 (020), 401739 (023) |
| 545 × 520 × 1950 | Sichtfenster | 401901 (020), 401902 (111), 401905 (120), 401909 (023), 401907 (211), 401906 (210) |
| 545 × 520 × 1950 | Vollblech | 401821 (020), 401822 (111), 401825 (120), 401829 (023), 401827 (211), 401826 (210) |
| 1055 × 520 × 1950 | offen | 401742 (020), 401743 (023) |
| 1055 × 520 × 1950 | Sichtfenster | 401881 (020), 401882 (111), 401885 (120), 401889 (023), 401887 (211), 401886 (210) |
| 1055 × 520 × 1950 | Vollblech | 401801 (020), 401802 (111), 401805 (120), 401809 (023), 401807 (211), 401806 (210) |
| 1343 × 520 × 1950 | offen | 401744 (020), 401745 (023) |
| 1343 × 520 × 1950 | Sichtfenster | 401871 (020), 401872 (111), 401875 (120), 401879 (023), 401877 (211), 401876 (210) |
| 1343 × 520 × 1950 | Vollblech | 401791 (020), 401792 (111), 401795 (120), 401799 (023), 401797 (211), 401796 (210) |
| 545 × 620 × 1105 | offen | 406411 (020), 401649 (023) |
| 545 × 620 × 1105 | Sichtfenster | 402791 (020), 402792 (111), 402795 (120), 402799 (023), 402797 (211), 402796 (210) |
| 545 × 620 × 1105 | Vollblech | 402761 (020), 402762 (111), 402765 (120), 402769 (023), 402767 (211), 402766 (210) |
| 1055 × 620 × 1105 | offen | 409981 (020), 401569 (023) |
| 1055 × 620 × 1105 | Sichtfenster | 402801 (020), 402802 (111), 402805 (120), 402809 (023), 402807 (211), 402806 (210) |
| 1055 × 620 × 1105 | Vollblech | 402771 (020), 402772 (111), 402775 (120), 402779 (023), 402777 (211), 402776 (210) |
| 1343 × 620 × 1105 | offen | 401951 (020), 401629 (023) |
| 1343 × 620 × 1105 | Sichtfenster | 402811 (020), 402812 (111), 402815 (120), 402819 (023), 402817 (211), 402816 (210) |
| 1343 × 620 × 1105 | Vollblech | 402781 (020), 402782 (111), 402785 (120), 402789 (023), 402787 (211), 402786 (210) |
| 545 × 620 × 1950 | offen | 400061 (020), 400069 (023) |
| 545 × 620 × 1950 | Sichtfenster | 402831 (020), 402832 (111), 402835 (120), 402839 (023), 402837 (211), 402836 (210) |
| 545 × 620 × 1950 | Vollblech | 402821 (020), 402822 (111), 402825 (120), 402829 (023), 402827 (211), 402826 (210) |
| 1055 × 620 × 1950 | offen | 401746 (020), 401747 (023) |
| 1055 × 620 × 1950 | Sichtfenster | 401941 (020), 401942 (111), 401945 (120), 401949 (023), 401947 (211), 401946 (210) |
| 1055 × 620 × 1950 | Vollblech | 401921 (020), 401922 (111), 401925 (120), 401929 (023), 401927 (211), 401926 (210) |
| 1343 × 620 × 1950 | offen | 401748 (020), 401749 (023) |
| 1343 × 620 × 1950 | Sichtfenster | 401931 (020), 401932 (111), 401935 (120), 401939 (023), 401937 (211), 401936 (210) |
| 1343 × 620 × 1950 | Vollblech | 401911 (020), 401912 (111), 401915 (120), 401919 (023), 401917 (211), 401916 (210) |

## 5. Schwerlastschrank FS

Nur B1055 × H1950, T520 oder T620; 4 **profilierte** Fachböden à 200 kg (Q1, A).

| T | Ausführung | SAS | Shop-Katalog (Q1) | Shop je Farbe (Q3) |
|---|---|---|---|---|
| 520 | offen | 845600400 | 401726/401727 | 401726 (020), 401727 (023) |
| 620 | offen | 845600410 | 401728/401729 | 401728 (020), 401729 (023) |
| 520 | Vollblech | 845600420 | 40235 | 402351 (020), 402352 (111), 402355 (120), 402359 (023), 402357 (211), 402356 (210) |
| 620 | Vollblech | 845600430 | 40236 | 402361 (020), 402362 (111), 402365 (120), 402369 (023), 402367 (211), 402366 (210) |
| 520 | Sichtfenster | 845600450 | 40238 | 402371 (020), 402372 (111), 402375 (120), 402379 (023), 402377 (211), 402376 (210) |
| 620 | Sichtfenster | 845600450 | 40238 | 402381 (020), 402382 (111), 402385 (120), 402389 (023), 402387 (211), 402386 (210) |

Achtung: Für die Sichtfenster-Ausführung nennt der Katalog dieselbe SAS- und Shop-Nummer für beide Tiefen (siehe Konflikte).

## 6. Organisations-, Material-, Magazin- und Ölschränke (T520 × H1950)

| Typ | B | Ausstattung | Türen | SAS | Shop-Katalog | Shop je Farbe |
|---|---|---|---|---|---|---|
| Organisationsschrank FS (Materialschrank) 545: 2 Fachböden + 6 Schubladen | 545 | 2 × Fachboden verzinkt 50 kg; 6 × Schublade (EcoSchub, verzinkt, Vollauszug) | Vollblech | offen | 40288 | 402881 (020), 402882 (111), 402885 (120), 402889 (023), 402887 (211), 402886 (210) |
| Organisationsschrank FS (Materialschrank) 545: 2 Fachböden + 6 Schubladen | 545 | 2 × Fachboden verzinkt 50 kg; 6 × Schublade (EcoSchub, verzinkt, Vollauszug) | Sichtfenster | offen | offen | offen |
| Organisationsschrank FS (Materialschrank) 1055: 4 Fachböden + 12 Schubladen + Mitteltrennwand | 1055 | 4 × Fachboden verzinkt; 12 × Schublade (EcoSchub, verzinkt, Vollauszug); 1 × Mitteltrennwand | Vollblech | offen | 40290 | 402901 (020), 402902 (111), 402905 (120), 402909 (023), 402907 (211), 402906 (210) |
| Organisationsschrank FS (Materialschrank) 1055: 4 Fachböden + 12 Schubladen + Mitteltrennwand | 1055 | 4 × Fachboden verzinkt; 12 × Schublade (EcoSchub, verzinkt, Vollauszug); 1 × Mitteltrennwand | Sichtfenster | offen | offen | offen |
| Organisationsschrank FS (Mehrzweckschrank) 545: 2 Fachböden | 545 | 2 × Fachboden verzinkt 50 kg | Vollblech | offen | 40284 | 402841 (020), 402842 (111), 402845 (120), 402849 (023), 402847 (211), 402846 (210) |
| Organisationsschrank FS (Mehrzweckschrank) 545: 2 Fachböden | 545 | 2 × Fachboden verzinkt 50 kg | Sichtfenster | offen | offen | offen |
| Organisationsschrank FS (Mehrzweckschrank) 1055: 4 Fachböden + Mitteltrennwand | 1055 | 4 × Fachboden verzinkt; 1 × Mitteltrennwand | Vollblech | offen | 40286 | 402861 (020), 402862 (111), 402865 (120), 402869 (023), 402867 (211), 402866 (210) |
| Organisationsschrank FS (Mehrzweckschrank) 1055: 4 Fachböden + Mitteltrennwand | 1055 | 4 × Fachboden verzinkt; 1 × Mitteltrennwand | Sichtfenster | offen | offen | offen |
| Magazinschrank FS: 10 Fachböden | 1055 | 10 × Fachboden verzinkt (50/100 kg laut Katalog); 3 × Lochrasterwand an Rückwand und beiden Seitenwänden innen (serienmäßig) | Vollblech | 845600772 | 40292 | 402921 (020), 402922 (111), 402925 (120), 402929 (023), 402927 (211), 402926 (210) |
| Magazinschrank FS mit Sichtlagerkästen (Stücklistenartikel) | 1055 | 10 × Fachboden verzinkt; ? × Sichtlagerkasten PP | Vollblech | offen | 40391 | 403911 (020), 403912 (111), 403915 (120), 403919 (023), 403917 (211), 403916 (210) |
| Materialschrank FS: 3 Fachböden 100 kg + Türlochrasterwandset | 1055 | 3 × Fachboden verzinkt 100 kg; 1 × Lochrasterwandset an Türinnenseiten (2 Wände) | Vollblech | offen | 40294 | 402941 (020), 402942 (111), 402945 (120), 402949 (023), 402947 (211), 402946 (210) |
| Materialschrank FS: 2 Fachböden + 2 Schubladen + Türlochrasterwandset | 1055 | 2 × Fachboden verzinkt; 2 × Schublade; 1 × Lochrasterwandset an Türinnenseiten (2 Wände) | Vollblech | offen | 40293 | 402931 (020), 402932 (111), 402935 (120), 402939 (023), 402937 (211), 402936 (210) |
| Ölschrank FS 1055 × 520 × 1950 mm | 1055 | 1 × Auffangwanne GFK; 2 × Wanneneinlaufblech; 3 × Gitterrostfachboden verzinkt | Vollblech | 845600500117 | 401725 | 401725 (–) |

Hinweise:
- Magazinschränke haben **serienmäßig Lochrasterwände an Rückwand und Seitenwänden innen** (Q2 S. 12, A).
- Organisationsschränke gibt es laut Katalog „je Vollblech/Sichtfenster“; Nummern der Sichtfenster-Ausführung fehlen (offen).
- Schubladen der Organisationsschränke: laut Konfigurator EcoSchub (C); 6 bzw. 12 Schubladen passen zu 2 bzw. 4 EcoSchub-Blöcken à 3 (C).
- Ölschrank: rot, keine Farbvariation (Schlüssel 117), 1 Auffangwanne GFK, 2 Wanneneinlaufbleche, 3 Gitterrostfachböden (Q1, A).
  RAL-Töne und „2 Fässer à 60 l + 8 Kanister à 20 l“ stehen nur im Konfigurator (Q3, C).

## 7. Zubehör

| Zubehör | Shop-Nr. | passt zu | Beleg |
|---|---|---|---|
| Fachboden FS verzinkt 50 kg für B545 × T420 | 403866 | alle FS-Gehäuse B545 × T420 (ohne Schwerlast) | Q1, A; Material/Raster/Gewicht ≥ 0,8 kg Q2 S. 7, A; eigene Bodenmaße offen |
| Fachboden FS verzinkt 100 kg für B1055 × T420 | 403867 | alle FS-Gehäuse B1055 × T420 (ohne Schwerlast) | Q1, A; Material/Raster/Gewicht ≥ 0,8 kg Q2 S. 7, A; eigene Bodenmaße offen |
| Fachboden FS verzinkt 150 kg für B1343 × T420 | 403868 | alle FS-Gehäuse B1343 × T420 (ohne Schwerlast) | Q1, A; Material/Raster/Gewicht ≥ 0,8 kg Q2 S. 7, A; eigene Bodenmaße offen |
| Fachboden FS verzinkt 50 kg für B545 × T520 | 402399 | alle FS-Gehäuse B545 × T520 (ohne Schwerlast) | Q1, A; Material/Raster/Gewicht ≥ 0,8 kg Q2 S. 7, A; eigene Bodenmaße offen |
| Fachboden FS verzinkt 100 kg für B1055 × T520 | 402403 | alle FS-Gehäuse B1055 × T520 (ohne Schwerlast) | Q1, A; Material/Raster/Gewicht ≥ 0,8 kg Q2 S. 7, A; eigene Bodenmaße offen |
| Fachboden FS verzinkt 150 kg für B1343 × T520 | 402405 | alle FS-Gehäuse B1343 × T520 (ohne Schwerlast) | Q1, A; Material/Raster/Gewicht ≥ 0,8 kg Q2 S. 7, A; eigene Bodenmaße offen |
| Fachboden FS verzinkt 50 kg für B545 × T620 | 402400 | alle FS-Gehäuse B545 × T620 (ohne Schwerlast) | Q1, A; Material/Raster/Gewicht ≥ 0,8 kg Q2 S. 7, A; eigene Bodenmaße offen |
| Fachboden FS verzinkt 100 kg für B1055 × T620 | 402404 | alle FS-Gehäuse B1055 × T620 (ohne Schwerlast) | Q1, A; Material/Raster/Gewicht ≥ 0,8 kg Q2 S. 7, A; eigene Bodenmaße offen |
| Fachboden FS verzinkt 150 kg für B1343 × T620 | 402406 | alle FS-Gehäuse B1343 × T620 (ohne Schwerlast) | Q1, A; Material/Raster/Gewicht ≥ 0,8 kg Q2 S. 7, A; eigene Bodenmaße offen |
| Fachboden FS profiliert 200 kg für B1055 × T520 (Schwerlast) | 402407 | Schwerlastschrank FS 1055 × 520 × 1950 | Q1, A; Q3 identisch |
| Fachboden FS profiliert 200 kg für B1055 × T620 (Schwerlast) | 402408 | Schwerlastschrank FS 1055 × 620 × 1950 | Q3 (C); Q1 schreibt '42408' – siehe konflikte |
| Trennwand freistehend für Fachböden, Tiefe 400/500/600 × Höhe 100/175/275 mm (9 Größen) | 33989 … 33997 | Fachböden FS T420/T520/T620 | Q1, A; Funktion Q2 S. 8, A |
| Etikettenhalter 85 mm | 124640 | Fachböden FS | Q1, A; Q2 S. 8 |
| Etikettenhalter 135 mm | 124641 | Fachböden FS | Q1, A |
| Schubladenblock EcoSchub 3-fach verzinkt (Genius), für B545 × T520 | 403851 | FS T520 B545 | Q1, A; 3 Schubladen, Vollauszug, verzinkt, Raster 26,5 mm, Traglast 50 kg: Q2 S. 9–10, A (ob 50 kg je Schublade oder je Block offen) |
| Schubladenblock EcoSchub 3-fach verzinkt, für B1055 × T520 | 403853 | FS T520 B1055 | Q1, A; Q2 S. 9–10, A |
| EcoSchub H100 verzinkt (Einzelschublade), für B545 × T520 | 403852 | FS T520 B545 | Q1, A |
| EcoSchub H100 verzinkt (Einzelschublade), für B1055 × T520 | 403854 | FS T520 B1055 | Q1, A |
| Schublade FS H100 inkl. Doppelauszugssperre, für B1055 × T520 | 402391 | FS B1055 × T520 | Q1 (Nummer, 60 kg), A; pulverbeschichtet, Doppelverschließsystem (nur eine Schublade gleichzeitig offen) Q2 S. 10, A; Farbe RAL 9006 nur Q3 (C) |
| Schublade FS H200 inkl. Doppelauszugssperre, für B1055 × T520 | 402392 | FS B1055 × T520 | Q1 (Nummer, 60 kg), A; pulverbeschichtet, Doppelverschließsystem (nur eine Schublade gleichzeitig offen) Q2 S. 10, A; Farbe RAL 9006 nur Q3 (C) |
| Schublade FS H100 inkl. Doppelauszugssperre, für B1343 × T520 | 402393 | FS B1343 × T520 | Q1 (Nummer, 60 kg), A; pulverbeschichtet, Doppelverschließsystem (nur eine Schublade gleichzeitig offen) Q2 S. 10, A; Farbe RAL 9006 nur Q3 (C) |
| Schublade FS H200 inkl. Doppelauszugssperre, für B1343 × T520 | 402394 | FS B1343 × T520 | Q1 (Nummer, 60 kg), A; pulverbeschichtet, Doppelverschließsystem (nur eine Schublade gleichzeitig offen) Q2 S. 10, A; Farbe RAL 9006 nur Q3 (C) |
| Schublade FS H100 inkl. Doppelauszugssperre, für B1055 × T620 | 402395 | FS B1055 × T620 | Q1 (Nummer, 60 kg), A; pulverbeschichtet, Doppelverschließsystem (nur eine Schublade gleichzeitig offen) Q2 S. 10, A; Farbe RAL 9006 nur Q3 (C) |
| Schublade FS H200 inkl. Doppelauszugssperre, für B1055 × T620 | 402396 | FS B1055 × T620 | Q1 (Nummer, 60 kg), A; pulverbeschichtet, Doppelverschließsystem (nur eine Schublade gleichzeitig offen) Q2 S. 10, A; Farbe RAL 9006 nur Q3 (C) |
| Schublade FS H100 inkl. Doppelauszugssperre, für B1343 × T620 | 402397 | FS B1343 × T620 | Q1 (Nummer, 60 kg), A; pulverbeschichtet, Doppelverschließsystem (nur eine Schublade gleichzeitig offen) Q2 S. 10, A; Farbe RAL 9006 nur Q3 (C) |
| Schublade FS H200 inkl. Doppelauszugssperre, für B1343 × T620 | 402398 | FS B1343 × T620 | Q1 (Nummer, 60 kg), A; pulverbeschichtet, Doppelverschließsystem (nur eine Schublade gleichzeitig offen) Q2 S. 10, A; Farbe RAL 9006 nur Q3 (C) |
| Einsatz Kästenset für B545 | 403860 | FS B545 | Q1, A; Inhalt offen |
| Einsatz Kästenset für B1055 (WS) | 158197 | FS B1055 | Q1, A; 'WS' ungeklärt |
| Tablarauszug Stahl, für B1055 × T520 | 403861 | FS T520 B1055 | Q1, A; Stahlblech pulverbeschichtet, Vollauszug, 50 kg Q2 S. 9, A |
| Tablarauszug Stahl, für B1343 × T520 | 403862 | FS T520 B1343 | Q1, A; Q2 S. 9 |
| Tablarauszug Holz, für B1055 × T520 | 403863 | FS T520 B1055 | Q1, A; Holzart 'Buche geölt' nur Q3 (C) |
| Tablarauszug Holz, für B1343 × T520 | 403864 | FS T520 B1343 | Q1, A |
| Orgaset FS (2 Befestigungselemente) | 403850 | FS T520, alle Breiten (Putzmittelschränke) | Q1, A; Stahlblech pulverbeschichtet, 2 Befestigungselemente, 15 kg, Träger für Kleiderstange/Abfallsammler/Sichtlagerkästen LF Q2 S. 11, A |
| Kleiderstange FS | 403855 | FS B545/B1055 mit Orgaset | Q1, A; Montage nur mit Orgaset Q2 S. 11, A; '3 Haken' nur Q3 (C) |
| Gerätehalterleiste mit 4 Haltern (Aluminium) | 403856 | FS Putzmittelschrank | Q1, A; Aluminium, 4 Halter Q2 S. 11, A |
| Lochrasterwandset FS (2 Wände, verzinkt) – Türinnenseite oder Außenwand | 403858 | FS B545/B1055 | Q1, A; 2 Wände, verzinkt, Innentür- oder Außenwandmontage Q2 S. 12–13, A |
| Abtropfschale (Produktinfo: 'Ablageschale', Stahlblech pulverbeschichtet) | 403857 | FS B545/B1055 | Q1, A; Q2 S. 15 (Gleichsetzung Ablageschale = Abtropfschale C) |
| Abfallsammler (Stahlblech pulverbeschichtet) | 403865 | innen mit Orgaset, außen mit Lochrasterwandset | Q1, A; Q2 S. 15, A |
| Ablagebox FS | 400009 | FS | Q1, A |
| Türregalböden MS-M 2512 (Satz 10 Stück) | 155557 | Lochrasterwandset FS, Magazinschrank FS | Q1, A; 10 Stück, für Lochrasterwand Q2 S. 14, A |
| Sichtlagerkasten PP (stapelbar, verschiedene Farben) | offen | Türregalböden, Orgaset (Sichtlagerkästen LF), Magazinschrank FS | Q2 S. 14, A; Artikelnummern/Größen offen |
| Gitterrostfachboden verzinkt | offen | Ölschrank FS (exklusiv) | Q2 S. 8, A; Einzelnummer offen |
| Elektronikschloss QLEO.Code (BURG, PIN) statt Drehmuschel-Zylinderschloss | offen | alle FS mit Türen | Q2 S. 5, A; Maße Q4 S. 3–4, A; SAS-/Shop-Nummer offen |
| Elektronikschloss QLEO.RFID (BURG, MIFARE) statt Drehmuschel-Zylinderschloss | offen | alle FS mit Türen | Q2 S. 6, A; Maße Q5 S. 3–4, A; SAS-/Shop-Nummer offen |
| Haken schmal verzinkt (5 Stück) | 152591 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Doppelhaken breit | 152595 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Rohrhalter Ø 80 | 152605 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Rundhalter Ø 40 | 152609 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Bügelhaken L 100 | 152611 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Werkzeugklemme Ø 6 | 152615 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Zangenhalter | 152614 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Inbusschlüsselhalter | 152600 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Bohrerhalter | 152601 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Ablagekasten | 152613 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Schraubendreherhalter | 152599 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Schlauchhalter | 152603 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Schraubenschlüsselhalter | 152620 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |
| Dosenhalter | 153911 | Lochrasterwand (Magazinschrank, Lochrasterwandset) | Q1, A; verzinkt, in Lochplatte eingehängt + mit einer Schraube fixiert Q2 S. 15, A |

Vorschläge aus dem Katalog („Individuelle Gestaltung“, Q1, A):
- **Garderobenschrank** = Gehäuse B1055 mit Mitteltrennwand + 4 × 3er-Schubladenblock + Orgaset + Kleiderstange.
- **Putzmittelschrank** = Gehäuse + Orgaset + 2 × Haken schmal + Gerätehalterleiste.

## 8. Konfigurationsregeln

| Wenn | Dann | Beleg |
|---|---|---|
| Ausführung offen (Regalschrank) | nur Farben 020 und 023; keine Türen, kein Schloss | Q1 (nur zwei Shop-Nummern, Farbziffer 1/9), A; Q3 |
| Gehäuse H1105 | 2 Fachböden serienmäßig; H1950: 4 Fachböden | Q1, A |
| Gehäuse B545 / B1055 / B1343 | Fachboden-Traglast 50 / 100 / 150 kg | Q1, A |
| Schwerlastschrank | nur B1055, H1950, T520 oder T620; 4 profilierte Fachböden à 200 kg | Q1, A |
| Schwerlastschrank | Konfigurator bietet keine Schubladen/Tablarauszüge an | Q3, C (Katalog nennt kein Schwerlast-Zubehör außer Fachboden) |
| Fachboden, Orgaset, EcoSchub, Schublade FS einsetzen | Höhenposition im Raster 26,5 mm der Rasterleiste | Q2 S. 2, 7, 9, 10, A |
| Zusatz-Fachboden wählen | Artikel nach Korpustiefe × Korpusbreite (9 Nummern) bzw. Schwerlast-Boden nach Tiefe | Q1, A |
| EcoSchub (3-fach oder H100) | nur T520 und B545/B1055 | Q1, A |
| Schublade FS H100/H200 | nur T520/T620 und B1055/B1343 | Q1, A |
| Mehrere Schubladen FS in einem Schrank | Doppelauszugssperre: nur eine Schublade gleichzeitig ausziehbar | Q2 S. 10, A |
| Tablarauszug (Stahl oder Holz) | nur T520 und B1055/B1343 | Q1, A |
| Orgaset | T520, alle Breiten; nur in Putzmittelschränken der Serie FS | Q1, A; Q2 S. 11, A |
| Kleiderstange, Abfallsammler (innen), Sichtlagerkästen LF am Orgaset | Orgaset erforderlich | Q2 S. 11 und 15, A |
| Kleiderstange | nur B545/B1055 | Q1, A |
| Abfallsammler außen am Schrank | Lochrasterwandset erforderlich | Q2 S. 15, A |
| Lochrasterwandset FS | B545/B1055; Montage an Türinnenseiten oder Außenwänden | Q1, A; Q2 S. 12–13, A |
| Lochrasterwandset FS | Konfigurator lässt es nur bei T520 zu | Q3, C |
| Türregalböden | nur an Lochrasterwand (Lochrasterwandset oder Magazinschrank) | Q2 S. 14, A |
| Haken/Halter | an Lochrasterwand einhängen, mit einer Schraube sichern | Q2 S. 15, A |
| Abtropfschale | B545/B1055 | Q1, A |
| Gitterrostfachboden | nur im Ölschrank | Q2 S. 8, A |
| Ölschrank | keine Farbvariation (Farbschlüssel 117) | Q1, A |
| Magazinschrank oder Materialschrank mit Türlochrasterwandset | nur Vollblechtüren | Q1 (nur Vollblech genannt), A; Q3 |
| Organisationsschränke (Material/Mehrzweck) | Vollblech oder Sichtfenster | Q1 ('je Vollblech/Sichtfenster'), A |
| QLEO.Code oder QLEO.RFID | ersetzt den Drehmuschelgriff mit Zylinderschloss; nur bei Ausführungen mit Türen | Q2 S. 5–6, A; 'nur mit Türen' C |
| Mehrere FS-Schränke nebeneinander | seitlich verschraubbar (Seitenwände vorbereitet) | Q2 S. 3, A |
| Garderobenschrank (Vorschlag 'Individuelle Gestaltung') | Gehäuse B1055 mit Mitteltrennwand + 4 × 3er-Schubladenblock + Orgaset + Kleiderstange | Q1, A |
| Putzmittelschrank (Vorschlag) | Gehäuse + Orgaset + 2 × Haken schmal + Gerätehalterleiste | Q1, A |

## 9. Konstruktion (Aufbau und Funktion)

### 9.1 Korpus, Sockel, Füße

- **Korpus**: Stahlblech-Gehäuse, Korpusfarbe 7035 oder 9006 (Q1/Q2, A). Blechstärke, Rückwand, Innenmaße: **offen**.
- **Sockel mit Lüftungslöchern**: „Belüftungslöcher im Sockelrand und Boden“ für Luftzirkulation (Q2 S. 2, A). Auf den Fotos sitzt
  eine **waagerechte Lochreihe mittig im Sockel**, etwa ein Drittel der Schrankbreite lang (B, Q6). Lochform (Langloch oder Rundloch)
  ist auf 450-px-Bildern nicht sicher zu erkennen (Registerbeschreibung Q8: „Langloch-/Rundlochreihe“).
- **Sockelhöhe**: Bildschätzung ≈ 100 ± 25 mm (B; Bezug Gesamthöhe 1.950 mm, `fluegeltuerschrank.webp`, Perspektive). Der Generator
  im Live-Konfigurator nimmt 75 mm an (Q9, D) → Konflikt, Katalogzeichnung nötig.
- **Bodenausgleich**: 25 mm hoch, mit **Stellschraube** (Gewindefuß zum Ausrichten auf unebenem Boden), für hohe Lasten (Q2 S. 3, A).
  Anzahl/Lage der Stellschrauben und ob die 25 mm in den Außenmaßen stecken: offen.
- **Seitliche Verschraubung**: Schränke lassen sich über Schraubverbindungen seitlich verbinden; die Seitenwände sind dafür
  vorbereitet (Q2 S. 3, A). Bohrbild offen.
- **Typenschild** oben links auf dem Korpusrahmen (B, Q6).

### 9.2 Rasterleiste (Lochreihe für die Inneneinrichtung)

- Fachböden und Orgasets (auch EcoSchub, Schubladen FS, Tablarauszug) sind im **Raster 26,5 mm** höhenverstellbar (Q2 S. 2/7/9/10, A).
- Eine **Zusatzlochung** dient zum Einsetzen von Befestigungsschrauben (Q2 S. 2, A).
- Im Foto sind Lochreihen an den **vorderen Innenkanten beider Seitenwände** zu sehen (B, Q6 `fluegeltuerschrank-offen.webp`);
  hintere Reihen werden vermutet (C).
- **Nicht verwechseln**: Die MS-Serie hat 25 mm Raster, die FS-Serie 26,5 mm.
- Für 3D fehlen: Lochform, Lochmaß, Abstand zur Kante, Startmaß über Boden (offen).
- Fotoschätzung Fachbodenabstand bei H1950 mit 4 Böden: gleichmäßig, ≈ 330 ± 30 mm (B) – passt zu 12–13 Rasterschritten (C).

### 9.3 Türen, Scharniere, Türbegrenzer, Puffer

- **Flügeltüren innenliegend**: Türen liegen im Korpusrahmen (flächenbündig), **Scharniere innenliegend**, von außen nicht sichtbar (Q2 S. 4, A; B).
- **Öffnungswinkel 110°**, begrenzt durch einen **Türbegrenzer** (Anschlag, der die Tür bei max. 110° stoppt) (Q2 S. 4, A).
- **Gummipuffer** an den Türen: elastisch, dämpfend, witterungs- und chemikalienbeständig, verhindern Lärm und Kratzer (Q2 S. 3, A).
- B1055 und B1343: 2 Flügel mit Mittelfuge (B, Fotos; Q3). B545: Türanzahl offen (vermutlich 1 Flügel, C).
- **Sichtfenstertür**: gleiche Ausstattung wie Vollblech (Q2 S. 4, A). In den Header-Fotos wirken die Fenster als **zwei Fenster
  übereinander je Tür mit Steg etwa auf Griffhöhe** (B, unsicher). Fenstermaße und Material offen.

### 9.4 Schloss und Griff

**Drehmuschelgriff mit Zylinderschloss** (Serie, 2 Schlüssel; Q2 S. 4–5, A) – so funktioniert er:
1. Rechteckige Griffmuschel (Griffschale) mit schwarzem Drehgriff, sitzt an der rechten Tür nahe der Mittelfuge, Mitte etwa auf
   halber Höhe (B: ≈ 935 ± 40 mm über Boden bei H1950).
2. **Griff drehen** → ein Riegel verriegelt die Türfront.
3. **Schlüssel drehen** (Schließkern) → der Griff lässt sich nicht mehr drehen, das Schloss ist gesichert.
4. **Aufschließen** → Griff frei; **90°-Drehung** gibt die Tür zum Öffnen frei.
5. Hinter dem Griff läuft an der Türinnenseite eine **senkrechte Schubstange** (B, Foto; Registerbeschreibung „Treibstange“),
   die vermutlich oben und unten am Korpus verriegelt (C). Riegelhub, Riegelpunkte und Arretierung des zweiten Flügels: offen.
   Das Schloss eignet sich laut Q2 für Einzel- und Doppelflügeltüren.

**Optional: Elektronikschlösser von BURG** (ersetzen die mechanische Griffschale; Q2 S. 5–6, Q4, Q5, A):

| Merkmal | QLEO.Code | QLEO.RFID |
|---|---|---|
| Bedienung | PIN-Tastatur, Master- + Benutzercode | RFID-Karten (Master max. 3, Manager max. 2, Benutzer max. 10), MIFARE Classic 1K / DESFire EV |
| Modi | Multiuser (Standard), Privat | Multiuser mit Besetztkennung (Standard), Privat |
| Gehäuse / Einbauausschnitt | 86 × 86 mm / 72 × 72 mm | 86 × 86 mm / 72 × 72 mm |
| Bautiefe (Seitenansicht), Griff-Ø laut Skizze | 36 mm, Ø 50 mm | 36 mm, Ø 50 mm |
| max. Türstärke, Befestigung | 22 mm, Clips | 22 mm, Clips |
| Riegel | Typ B, Zwei-Punkt-Riegel im Lieferumfang, Schraube M6 × 12, in 90°-Stufen verstellbar | gleich |
| Schließrichtung | 90° links bei Türanschlag DIN-rechts, 90° rechts bei DIN-links | gleich |
| Batterie | 2 × VARTA 1/2 AAH-R 850 mAh, externer Batteriezugang | gleich |
| Schließzyklen | ca. 30.000 | ca. 25.000 (BURG) – SCHÄFER nennt 30.000 (Konflikt) |
| Schutzart / Temperatur | IP30, 0–55 °C | IP30, 0–55 °C |
| Sonstiges | Sperre 45 s nach 3 Fehleingaben; Auto-Verriegelung im Privatmodus (Knauf zurück in Ausgangsstellung „Logo oben“) | Funktionskarten Modus/Reset |

Beide sind auch mit Schubstangen und Riegeln für **3-Punkt-Verriegelung** einsetzbar (Q2, A). Die übrigen Skizzenmaße
(5; 6,5; 4; 27,3; 31,3; 24,3; 84 mm; 135°) lassen sich ohne die Zeichnung nicht zuordnen (offen).

### 9.5 Fachböden

- **Fachboden verzinkt (gekantet)**: Stahlblech, auf der Abkantpresse geformt, 50/100/150 kg, Gewicht mind. 0,8 kg (Q2 S. 7, A).
  Vorderkante nach unten abgekantet (B, Foto).
- **Fachboden profiliert (Schwerlast)**: wird *profiliert* (in Längsrichtung durch Rollen geformt) statt gekantet; die profilierten
  Verkantungen erlauben höhere Lasten, 200 kg (Q1, A; Q2 nennt 100–200 kg). Der Profilquerschnitt ist in Q2 S. 7 als Bild
  dargestellt – lokal nicht vorhanden (offen).
- **Gitterrostfachboden** (nur Ölschrank): verzinkt, Trag- und Querstäbe, luft- und flüssigkeitsdurchlässig, rutschhemmend (Q2 S. 8, A).

### 9.6 Schubladen und Auszüge

- **Schublade FS H100 / H200**: Stahlblech pulverbeschichtet, 60 kg, **Doppelauszugssperre** („Doppelverschließsystem“): immer nur
  eine Schublade kann geöffnet sein (Q1, Q2 S. 10, A). Farbe RAL 9006 nur laut Konfigurator (C). Maße und Auszugsart offen.
- **EcoSchub** (Marke „Genius“ im SCHÄFER Shop): verzinkter Block mit 3 Schubladen, **Vollauszug** (Schublade ganz ausziehbar),
  50 kg, im Raster 26,5 mm einsetzbar; EcoSchub H100 = Einzelschublade (Q1, Q2 S. 9–10, A).
- **Tablarauszug**: ausziehbarer Boden, Stahl pulverbeschichtet oder Holz, Vollauszug, 50 kg (Q2 S. 9, A).

### 9.7 Inneneinrichtung Putzmittel-/Garderoben-/Magazinschrank

- **Mitteltrennwand** (B1055-Organisationsschränke) (Q1, A).
- **Orgaset**: 2 Befestigungselemente, Stahlblech pulverbeschichtet, 15 kg; Träger für Kleiderstange, Abfallsammler,
  Sichtlagerkästen LF; nur in FS-Putzmittelschränken (Q2 S. 11, A).
- **Gerätehalterleiste**: Aluminium, 4 Halter (Q2 S. 11, A).
- **Lochrasterwand**: verzinkte Lochplatte; Magazinschrank serienmäßig an Rück- und Seitenwänden; Lochrasterwandset (2 Wände)
  an Türinnenseiten oder Außenwänden; Haken werden **eingehängt und mit einer Schraube fixiert** (Q2 S. 12–15, A).
  Quadratlochung laut Website-Bildbeschreibung (Q8, B indirekt); Lochmaß/Teilung offen.
- **Türregalböden** (10 Stück) für Lochrasterwände, darin Sichtlagerkästen (PP, stapelbar) (Q2 S. 14, A).

### 9.8 Werte für die 3D-Generatoren (Zusammenfassung)

| Bauteil | Wert | Klasse |
|---|---|---|
| Außenmaße | B 545/1.055/1.343 × T 420/520/620 × H 1.105/1.950 mm | A |
| Rasterteilung | 26,5 mm | A |
| Bodenausgleich | 25 mm, Stellschraube | A |
| Öffnungswinkel Tür | 110°, Türbegrenzer | A |
| Griffdrehung | 90° | A |
| QLEO-Gehäuse / Ausschnitt / Tiefe | 86 × 86 / 72 × 72 / 36 mm | A |
| Sockelhöhe | ≈ 100 ± 25 mm | B |
| Griffmitte über Boden (H1950) | ≈ 935 ± 40 mm | B |
| Lochreihe Sockel | mittig, ≈ 35 % der Breite | B |
| Fachbodenabstand (H1950, 4 FB) | ≈ 330 ± 30 mm | B |
| Rahmen seitlich / oben | 8 / 14 mm | D (Generator) |

## 10. Konflikte

1. **Shop-Nummer Schwerlastschrank Sichtfenster T520**: SAS 845600450 und Shop 40238 'lt. Katalog für beide Tiefen gleich' (Q1) ↔ Shop T520 = 40237x, T620 = 40238x; SAS für beide 845600450 (Q3 02-fs-serie.json)
2. **Shop-Nummer Fachboden Schwerlast T620**: 42408 (Q1) ↔ 402408 (Q3 (wahrscheinlich richtig: Reihe 402399…402407))
3. **Schließzyklen QLEO.RFID**: bis zu 30.000 (Q2 S. 6) ↔ ca. 25.000 (Q5 S. 3 (Hersteller BURG))
4. **Traglast profilierter Fachboden**: 200 kg (nur B1055) (Q1) ↔ mindestens 100 kg bis 200 kg (Q2 S. 7)
5. **Sockelhöhe**: 75 mm (Generator-Standard, unbelegt) (Q9) ↔ ≈ 100 ± 25 mm (Bildschätzung) (Q6 fluegeltuerschrank.webp)
6. **Schwerlast-Gesamtlast**: 'bis 1.000 kg gesamt' (Q3) ↔ nicht genannt (nur 4 × 200 kg) (Q1, Q2)
7. **Farbe Ölschrank**: rot, keine Farbvariation, Schlüssel 117 (Q1) ↔ Korpus 7035, Türen RAL 3003 (Q3 05-umwelt.json)

## 11. Offene Punkte (für Klasse A nötig)

1. Katalog-Maßzeichnungen je Typ (Innenmaße, Türanzahl bei B545, Fugen, Sockel, Gewichte) – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_FS-Serie_DE.pdf (S. 1–24; Seitenbilder unter quellen/seiten/be-typen-fs/ auf dem Mac)
2. Rasterleiste: Lochform, Lochmaß, Abstand zur Vorder-/Hinterkante, Anzahl Reihen, Lage der Zusatzlochung, Startmaß der Teilung über Boden – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 2 (Detailfoto)
3. Sockel: Höhe, Lochform/-maß/Teilung der Lüftungslöcher, Bodenlochung – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 2; https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Bilder/Betrieb/SCHAEFER_Betriebseinrichtungen_Betrieb_FS_Schrank.png
4. Bodenausgleich: Anzahl/Lage der Stellschrauben, Gewinde, Verstellweg; zählen die 25 mm zur Gesamthöhe? – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 3
5. Scharnier: Typ, Anzahl je Tür, Lage (Abstand von oben/unten), Drehachse – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 4
6. Türbegrenzer: Bauform und Einbauort – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 4
7. Gummipuffer: Anzahl, Lage, Durchmesser – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 3
8. Drehmuschelgriff: Hersteller/Typ (vermutlich BURG Griffschale GSC, C), Außenmaße, Ausschnitt, Riegelhub, Schubstangen-Verriegelungspunkte, Standflügel-Arretierung – Quelle: https://burg.shop/Griffschale-Set-GSC-verschiedenschliessend/W-GRS-01; https://burg.shop/Riegel-Typ-B-Schubstangenaufnahme/W-ZRI-01; https://burg.shop/Schubstange/1-63-BX-HRST-1055; https://www.burg.de/files/downloads/Broschueren%20und%20Kataloge/BURG_catalog_standardprodukte-mechanik_mechanical-standard-products_DE_EN_12-23.pdf
9. QLEO: Zuordnung der Skizzenmaße (5; 6,5; 4; 27,3; 31,3; 24,3; 84 mm; 135°) und Einbaulochung – Quelle: Q4/Q5 S. 3–4 als Bild ansehen; https://www.burg.de/files/downloads/Broschueren%20und%20Kataloge/BURG_brochure_flexoQ-serie_148x148mm_25-04_DE_scroll.pdf
10. QLEO: SAS-/Shop-Artikelnummern bzw. Aufpreis-Positionen für FS – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_FS-Serie_DE.pdf
11. Sichtfenstertür: Fensteranzahl, Fenstermaße, Rahmenbreite, Material – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_FS-Serie_DE.pdf; https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 4
12. Fachboden: Außenmaße je Variante, Blechstärke, Kantungshöhe/-form, Einhängung – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 7; https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_FS-Serie_DE.pdf
13. Profilierter Fachboden: Profilquerschnitt – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 7 (Darstellung des Profilierungsverfahrens)
14. Schublade FS H100/H200: Maße, Auszugsart, Griff, Mechanik der Doppelauszugssperre – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 10; https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_FS-Serie_DE.pdf
15. EcoSchub: Blockmaße, Schubladenhöhen; gilt 50 kg je Schublade oder je Block? – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 9–10
16. Tablarauszug: Maße, Schienen, Holzart – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 9
17. Seitliche Verschraubung: Bohrbild, Schrauben – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 3
18. Lochrasterwand/Lochrasterwandset: Lochmaß, Teilung, Plattenmaße, Befestigung – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 12–13; https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Bilder/Betrieb/NEU_SCHAEFER_Betriebseinrichtungen_Betrieb_FS_Schrank_offen_2.png
19. Orgaset, Kleiderstange (Länge, Ø, Haken), Gerätehalterleiste, Abfallsammler, Abtropfschale, Ablagebox, Kästenset: Maße/Form – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf S. 11, 15; https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_FS-Serie_DE.pdf
20. Trennwand freistehend: Zuordnung der Nummern 33989–33997 zu Tiefe × Höhe – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_FS-Serie_DE.pdf
21. Organisations-/Mehrzweck-/Magazinschränke: SAS-Grundnummern (außer 845600772), Shop-Nummern der Sichtfenster-Ausführungen – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_FS-Serie_DE.pdf
22. Magazinschrank: Aufteilung '10 FB 50/100 kg'; Anzahl/Größe Sichtlagerkästen (Q3: 48, unbelegt) – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_FS-Serie_DE.pdf
23. Materialschrank 2 FB + 2 Schubladen: Schubladenart (EcoSchub oder Schublade FS) – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_FS-Serie_DE.pdf
24. Ölschrank: RAL-Farben (Schlüssel 117), Wannenvolumen, Gitterrostmaße, Fass-/Kanisterbelegung – Quelle: https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_FS-Serie_DE.pdf
25. Herkunft der Konfigurator-Fotos materialschrank*.webp (FS oder MS?) – Quelle: SCHÄFER Shop Bild-Sitemap https://www.schaefer-shop.de/product/sitemap/sitemap-image.xml
26. Shop-Produktbilder aller FS-Varianten (Farben, offen/geschlossen, Details) – Quelle: https://www.schaefer-shop.de/product/sitemap/sitemap-image.xml (Suche nach Shop-Nummern 40255…40294)
27. Korpus-Blechstärke, Rückwand, Türblatt-Aufbau (einwandig/doppelwandig), sichtbare Rahmenbreiten – Quelle: Anfrage an SCHÄFER (CAD/Fertigungszeichnung); White-Label-Factsheet nennt verfügbare 3D-Daten

## 12. Prüfung

- Alle 54 Werkstatt- und 6 Schwerlast-Gehäuse aus Q1 automatisch mit den Seeds (Q3) abgeglichen: SAS-Nummern identisch, 274 von
  280 Shop-Nummern passen zur Katalog-Grundnummer; Abweichung nur bei Schwerlast-Sichtfenster T520 (Konflikt 1).
- Jede Zahl stammt aus Q1, Q2, Q4/Q5 (A), aus Fotos (B, mit Bezug und Unsicherheit) oder ist als C/D markiert.
- Nicht verwendet: Internet (gesperrt), Blender.
