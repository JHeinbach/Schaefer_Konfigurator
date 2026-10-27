# Produkt- und Kombinationsanalyse – SCHÄFER Betriebseinrichtungen

Stand: 06.10.2026 · Grundlage für die SCHÄFER Konfigurator-Plattform

> **Kurzfassung**
> - Das Sortiment besteht aus **Baukästen**: Ein Grundartikel (Maße × Ausführung × Farbe) und dazu passendes Zubehör. Genau diese Struktur bildet die Plattform ab: Auswahlmöglichkeiten (SAP: Merkmale), Artikeltabelle für den Grundartikel, Zusatzpositionen für Zubehör und Regeln für technische Ausschlüsse.
> - **10 Produktfamilien** wurden analysiert und angelegt. 8 sind live (AST31, FS-Werkstattschrank, FS-Material-/Magazinschrank, MS Betrieb, Umwelt-/Gefahrstoffschrank, Kleiderspind, MS Büro, Hängeregistratur). Dazu kommen 2 Entwürfe ohne Artikeldaten (Büro-Container, Lochblech) und die angebundenen IT-Racks.
> - Es gibt **zwei Nummernsysteme**: die SAS-/SAP-Materialnummer (9 Stellen + 3-stelliger Farbschlüssel, z. B. `845600720` + `120`) und die SCHÄFER-Shop-Nummer (5–6 Stellen + Farbziffer). Die Plattform führt beide und exportiert bevorzugt die SAP-Nummer.
> - Rechnerisch ergeben sich je Produkt bis zu **2,9 Mrd. Kombinationen** (AST31). Bestellbar sind nur die Kombinationen, die die Artikeltabelle und die Regeln zulassen. Ungültige Kombinationen werden für Kundinnen und Kunden automatisch gesperrt und mit einer Begründung erklärt.
> - Die Katalogdaten enthalten **12 Widersprüche** (doppelte Materialnummern, Nummern mit falscher Stellenzahl, abweichende Strukturen zwischen Katalog, Web-Konfigurator und Shop) – Liste in Kapitel 6. Sie sollten vor dem Livebetrieb in SAP geklärt werden.

---

## 1. Quellen und Vorgehen

| Quelle | Inhalt | Verwendung |
|---|---|---|
| Typenkatalog AST31 (Stand 07/2025) | Tische, Gestelle, Platten, Portale, Zubehör mit SAS-Nummern | Artikeltabellen AST31 |
| Produktinfo AST31, Beispielkonfiguration AST31 | Maße, Lasten, Höhenbereiche, Stückliste eines Arbeitsplatzes | Regeln, Mengen, 3D-Maße |
| AST31-Web-Konfigurator (config.xml, article-list.xml, logic.js) | Artikel, Preise, Logikregeln des bestehenden Online-Konfigurators | Regeln (Portal/Lochwand/Boden), Preisvergleich |
| Typenkatalog FS-Serie (24 S.) und Produktinfo FS | Werkstatt-, Schwerlast-, Organisations-, Magazin-, Ölschränke, Zubehör | Artikeltabelle FS (280 Zeilen), Zubehör |
| Typenkatalog MS-Serie Betrieb (19 S., Stand 02/2025) | Regale, Flügeltür-, Aufsatz-, Schwerlast-, Großraum-, Lager-, Gefahrstoff-, Umweltschränke | MS Betrieb, Umwelt-/Gefahrstoff |
| Typenkatalog MS-Serie Büro (13 S., Stand 02/2025) | Büroregale, Büroschränke (Türen innen-/aufliegend), Schiebetür-, Rollladenschränke | MS Büro |
| Website schaefer-betriebseinrichtungen.com (Betrieb, Büro, Mediathek) | Produktbilder, Texte zu Spinden, Containern, Registratur | 3D-Gestaltung, Texte, Entwürfe |
| SCHÄFER Shop (Auszug 06.10.2026) | 1.062 Artikel des Herstellers „Schäfer Ausstattungssysteme GmbH“ mit Preis, GTIN, Lieferzeit, technischen Daten | Preise, Shop-Nummern, Spinde/Umwelt/Registratur |

Rohdaten mit allen abgelesenen Nummern liegen unter `SCHAEFER Rack-Konfigurator/research/betriebseinrichtungen-2026-10/NOTIZEN-ROHDATEN.md`, der Shop-Auszug unter `data/seed/quellen/schaefer-shop-2026-10-06.json`. Die Produktdefinitionen erzeugt `tools/build-seed.mjs` aus diesen Quellen. Dabei wird jede Definition mit der Engine geprüft, also mit derselben Logik wie später im Live-Betrieb.

**Vorgehen je Produktfamilie:**
1. Welche Merkmale unterscheiden die Grundartikel? (Breite, Höhe, Tiefe, Ausführung, Farbe)
2. Welche Kombinationen gibt es tatsächlich (Artikeltabelle mit SAP- und Shop-Nummer)?
3. Welches Zubehör passt, in welcher Menge und in welcher Variante (abhängig von Breite/Tiefe/Farbe)?
4. Welche technischen Ausschlüsse gibt es (Regeln mit Begründung)?
5. Wie sieht das Produkt aus (Bilder, Katalogzeichnungen) – und welcher 3D-Baukasten bildet es ab?

---

## 2. Unternehmens- und Markenstruktur

- **SCHÄFER Ausstattungssysteme GmbH (SAS)**, Industriestr. 41, 57518 Betzdorf – Hersteller, Marke **„SCHÄFER Betriebseinrichtungen“**. Teil der **SCHÄFER WERKE Gruppe** (Neunkirchen).
- **SCHÄFER Shop** verkauft dieselben Produkte mit eigenen Artikelnummern und Preisen (1.062 SAS-Artikel gefunden).
- **SCHÄFER IT-Systems**: Server- und Netzwerkschränke. Dafür gibt es einen eigenen Rack-Konfigurator, der unter `/it-racks/` angebunden ist.
- **SCHÄFER Lochbleche**: eigenes Sortiment. In der Plattform gibt es dafür nur einen Entwurf („Lochblech nach Maß“), der die technische Machbarkeit zeigt.

---

## 3. Nummernsysteme und Farbschlüssel

### 3.1 Materialnummern

| System | Aufbau | Beispiel | Verwendung in der Plattform |
|---|---|---|---|
| SAS-/SAP-Material | 9-stellige Grundnummer + 3-stelliger Farbschlüssel | `845600720` + `120` → `845600720120` (FS-Werkstattschrank, H1950, B545, Vollblech, Lichtgrau/Anthrazit) | Spalte „SAP-Material“ – maßgeblich für Export und IDoc |
| SAS-Zubehör AST31 | `B` + 9 Stellen + 3-stelliger Farbschlüssel | `B845220028020` (Lochwand 750, RAL 7035) | wie oben |
| AST31-Tische/-Portale | 6-stellig | `403881` (AST 31 15x8, G9006, D11) | wie oben (laut Typenkatalog) |
| SCHÄFER-Shop | 5 Stellen + Farbziffer oder 6 Stellen je Farbe | `40270` + `5`, `401730`/`401731` | Spalte „Shop-Nr.“ – Hilfe für den Vertrieb, Fallback wenn keine SAP-Nummer existiert |

**Endproduktnummer der Plattform.** Entspricht eine Zusammenstellung genau einem Katalogartikel (ein Grundartikel ohne Zubehör), dann ist die Endproduktnummer diese SAP-Nummer (z. B. `845600720120`). Andernfalls erzeugt die Plattform eine eindeutige Nummer im Format `PRÄFIX-XXXXXXXX-P`, z. B. `FS-0R53YMAW-9`. Gleiche Auswahl ergibt immer dieselbe Nummer. Das Prüfzeichen erkennt jeden einzelnen Tippfehler und jeden Zahlendreher. Details: `docs/TECHNIK.md`, Kapitel 5.

### 3.2 Farbschlüssel (Korpus / Türen)

| Korpus | Front/Türen | SAS-Schlüssel | Shop-Ziffer |
|---|---|---|---|
| RAL 7035 Lichtgrau | RAL 7035 Lichtgrau | 020 | 1 |
| RAL 7035 Lichtgrau | RAL 5010 Enzianblau | 111 | 2 |
| RAL 7035 Lichtgrau | RAL 7016 Anthrazitgrau | 120 | 5 |
| RAL 9006 Weißaluminium | RAL 9006 Weißaluminium | 023 | 9 |
| RAL 9006 Weißaluminium | RAL 5010 Enzianblau | 211 | 7 |
| RAL 9006 Weißaluminium | RAL 7016 Anthrazitgrau | 210 | 6 |

Einfarbige Teile: 011 = RAL 5010, 020 = RAL 7035, 021 = RAL 7016, 023 = RAL 9006, 024 = schwarz (Halter), 050 = weiß (Energieleiste), 000 = verzinkt/ohne Farbe, 100 = Multiplex.

**Folge für die Plattform:** Farbe ist bei FS und MS **ein** Merkmal mit sechs Werten (Kombination Korpus/Tür). Jeder Wert trägt die Zusatzwerte `korpus` und `front` (RAL-Nummern) für das 3D-Modell sowie `sap` (Farbschlüssel) und `shop` (Shop-Ziffer). Neue Farbkombinationen lassen sich so ohne Programmierung ergänzen: einen Wert anlegen und die Artikelnummern eintragen.

---

## 4. Produktfamilien im Detail

Legende: **rechnerisch** = alle Kombinationen aller Auswahlmöglichkeiten. **Lieferbar** = durch Artikeltabelle und Regeln eingeschränkt. Im Konfigurator kann nur eine lieferbare Kombination entstehen.

### 4.1 Arbeitstisch AST31 (manuell und elektrisch)

**Aufbau des Baukastens**
- Gestell **manuell** (Rohr-in-Rohr, Arbeitshöhe 800–1.030 mm, 500 kg, RAL 7035 oder 9006) oder **elektrisch AST31-EL** (T-Fuß Aluminium, Spindelhub mit Synchronsteuerung, 725–1.150 mm, 400 kg, nur RAL 9006).
- Breite 750 / 1.500 / 2.000 mm, Tiefe 800 mm. Platte **D11** (Melaminharz 25 mm, lichtgrau/weiß) oder **MP** (Multiplex Buche 30 mm).
- Grundtische: 3 Breiten × 2 Gestellfarben × 2 Platten (manuell) + 3 × 2 (elektrisch) = **18 Artikel** (403871–403894).
- Aufbauportal **niedrig** (H 1.000) oder **hoch** (H 1.615) mit Säulen RAL 7016. Dazu Lochwände 380 mm (RAL 7035/9006), Verstellböden, Laufschienen, LED-Leuchte LightBar Matrix, Energieleiste.
- Unter der Platte: Schubladenblock 18x27E (2 Schübe H100) links/rechts/beidseitig in 6 Farbvarianten, Einsatzkastenset. Seitenblenden (Multifunktionsblende, 4 Farben), Ablageboden (nur manuell), Halter (Monitor, Tablet, Smartphone, Becher), Rollwagen.

**Technische Regeln** (aus logic.js des Web-Konfigurators und dem Typenkatalog):

| Wenn … | dann … | Begründung für Kunden |
|---|---|---|
| Gestell elektrisch | Gestellfarbe nur RAL 9006 | Das elektrische Gestell gibt es nur in Weißaluminium. |
| Gestell elektrisch | keine Seitenblenden, kein Ablageboden | passen nur an das manuelle Gestell |
| Gestell manuell | Arbeitshöhe 800–1.030 mm | Einstellbereich Rohr-in-Rohr |
| Breite 750 mm | Schubladenblock nicht beidseitig | Platz unter der Platte |
| Portal niedrig | höchstens 2 Lochwände | Säulenhöhe |
| Portal niedrig + 0/1 Lochwand | höchstens 2 Verstellböden | Platz |
| Portal niedrig + 2 Lochwände | keine Verstellböden | Portal voll |
| Portal hoch + 2 Lochwände | höchstens 2 Verstellböden | Platz |
| Portal hoch + 3 Lochwände | keine Verstellböden | Portal voll |
| ohne Portal | Lochwände, Böden, Energieleiste, Halter ausgeblendet | Sichtbarkeitsregeln |
| Laufschienen, LED-Leuchte | nur bei Portal hoch | Sichtbarkeitsregeln |

**Plattform:** 23 Auswahlmöglichkeiten, 10 Regeln, 13 Sichtbarkeitsbedingungen, 18 Positionen (Grundtisch + 17 Zubehör) mit Mengenformeln (z. B. Seitenblende × 2 bei „links + rechts“, Säulenpaar je Portal). Rechnerisch **2,87 Mrd.** Kombinationen. 3D-Baukasten „Arbeitstisch“ mit Live-Höhenverstellung. 4 Vorlagen (Montagearbeitsplatz, Prüf- und Packplatz, Sitz-Steh-Platz, Grundtisch kompakt).

**Befund:** Typenkatalog und Web-Konfigurator/Shop verkaufen das Portal unterschiedlich. Der Katalog führt **komplette Portale** (403895–403910, mit Lochfüllung). Web-Konfigurator und Shop verkaufen „Aufbau niedrig/hoch“ (403808/403809) plus einzelne Lochrasterplatten und Böden. Die Plattform folgt der SAS-Struktur (Säulen + Lochwände + Böden einzeln). Wie das Portal in SAP angelegt werden soll, muss entschieden werden (siehe 6.5).

### 4.2 Werkstattschrank FS

**Aufbau:** 2 Höhen (1.105 / 1.950 mm) × 3 Breiten (545 / 1.055 / 1.343 mm) × 3 Tiefen (420 / 520 / 620 mm) × 3 Ausführungen (offenes Regal / Vollblechtür / Sichtfenstertür) × 6 Farben. Dazu der **Schwerlastschrank FS** (H 1.950, B 1.055, T 520/620, 4 Fachböden à 200 kg). Rasterleiste 26,5 mm, Türen 110° mit innenliegenden Scharnieren, Drehmuschelgriff mit Zylinderschloss, optional QLEO.Code (PIN) oder QLEO.RFID. Schränke sind seitlich verschraubbar.

**Grundartikel:** 280 Zeilen, alle mit SAP- und Shop-Nummer, 244 mit Preis. Offene Regale gibt es nur in 020/023.

**Zubehör** (abhängig von Breite und Tiefe): Zusatz-Fachboden (11 Varianten), EcoSchub-Block / EcoSchub H100 / Schublade FS H100/H200 (12 Varianten), Tablarauszug Stahl/Buche, Lochrasterwandset Türinnenseiten, Türregalböden, Orgaset, Kleiderstange, Gerätehalterleiste, Abfallsammler, Elektronikschloss.

**Regeln (12):** EcoSchub nur T520 und B545/1.055 · Schublade FS nur B1.055/1.343 und T520/620 · Tablarauszug nur T520, B1.055/1.343 · Lochrasterwandset nur T520, B545/1.055 · Orgaset/Gerätehalter/Abfallsammler nur T520 · Kleiderstange nicht bei B1.343 · Schwerlast nur Fachböden · offene Regale nur 020/023.

**Plattform:** 18 Auswahlmöglichkeiten (davon eine nur für die Darstellung: Beispiel-Inhalt), rechnerisch **67 Mio.** Kombinationen. 5 Vorlagen. Die Anzahl der Fachböden im 3D-Modell ergibt sich aus der Höhe plus den Zusatzböden (`{hoehe.fb} + {zusatzboeden}`).

### 4.3 Material- und Magazinschrank FS (Organisation, Garderobe, Putzmittel, Magazin, Öl)

Fertige Schranktypen auf FS-Basis (T 520, H 1.950): Organisationsschrank B545 (2 FB + 6 Schubladen) und B1.055 (4 FB + 12 Schubladen + Mitteltrennwand), Mehrzweckschränke B545/B1.055, Magazinschrank (10 FB, mit oder ohne Sichtlagerkästen), Materialschrank mit Lochrasterwänden (3 FB bzw. 2 Schübe + 2 FB), Ölschrank (rot, GFK-Wanne, Gitterrostböden).

Aus dem Katalog („Individuelle Gestaltung“) stammen zwei bewährte Kombinationen: der **Garderobenschrank** (Mehrzweckschrank 1.055 + Orgaset + Kleiderstange) und der **Putzmittelschrank** (Mehrzweckschrank + Orgaset + Haken + Gerätehalterleiste). Beide sind als Vorlagen angelegt.

**Plattform:** 8 Auswahlmöglichkeiten, 2 Regeln (Magazin/Lochraster nur Vollblech; Kleiderstange/Gerätehalter/Abfallsammler nur bei Mehrzweckschränken), 72 Artikelzeilen (6 mit SAP-, 48 mit Shop-Nummer). Lücke: Für die meisten Varianten fehlt die SAS-Nummer.

### 4.4 Stahlschrank MS (Betrieb)

Schranktypen: offenes Regal (H 1.215/1.585/1.935), Aufsatzregal H 800, Flügeltürenschrank (H 1.215/1.585/1.935), Aufsatzschrank H 800, Schwerlastschrank (T 500/600), Großraumschrank/-regal (T 500/600), Lagerschrank mit 6 FB (optional 12/20/24 Sichtlagerkästen). Breiten 800/950/1.200, Tiefen 400/500/600, Rasterleiste 25 mm. Regale nur 020/023.

**Plattform:** 8 Auswahlmöglichkeiten, 1 Regel, 144 Grundartikel (alle mit SAP-Nummer, 132 mit Shop-Nummer, **nur 24 mit Preis**, weil der Shop überwiegend Aktionsvarianten führt), Zusatzböden (9 Varianten), Sichtlagerkasten-Ausstattung. Rechnerisch **48.384** Kombinationen.

**Kombination mit Aufsatz:** Aufsatzregal und Aufsatzschrank (H 800) werden auf einen Schrank gleicher Breite und Tiefe gesetzt. Heute sind sie eigene Schranktypen. Empfehlung für Ausbaustufe 2: eine Auswahlmöglichkeit „Aufsatz“ am Grundschrank, die eine zweite Position in die Stückliste bringt und im 3D-Modell oben aufsetzt.

### 4.5 Umwelt- und Gefahrstoffschrank

Varianten: Gefahrstoffschrank MSI-US (gelbe Türen RAL 1004, T 500, H 1.585/1.935, B 600/950/1.200, Auffangwannen oder Fachboden), Umweltschrank blau (B 950, H 1.585/1.935, verzinkte Wannen 20 l), Umweltschrank grün (auch mit WHG-Wannen), Gefahrstoffschrank mit **Sicherheitsfach Typ 30** (rot), Ölschrank. Zubehör: Auffangwanne verzinkt 50 kg (B 600/950/1.200), Entlüftungsaufsatz.

**Plattform:** 7 Auswahlmöglichkeiten, 72 Grundartikel – davon nur **7 mit SAS-Nummer**, alle mit Shop-Nummer und Preis (Datenstand „Shopdaten“). 3D mit Warnschild, Lüftungsschlitzen, Wannen und T30-Fach.

**Hinweis:** Gefahrstoffschränke unterliegen Vorschriften (z. B. TRGS 510, DIN EN 14470-1 für Sicherheitsschränke). Ein Schrank mit „Sicherheitsfach Typ 30“ ist **kein** Sicherheitsschrank nach DIN EN 14470-1 Typ 90. Die Produkttexte sollte der Fachbereich freigeben.

### 4.6 Kleiderspind

1–4 Abteile à 300 oder 400 mm, Unterbau Füße/Sockel bzw. Sitzbank, Verschluss Drehriegel/Zylinder/Zahlenschloss, Korpusfarbe und Türfarbe getrennt (Website: „flexible Abteilbreiten, Türmotive, Unterbauten“).

**Plattform:** 6 Auswahlmöglichkeiten, 1 Regel (4 Abteile nur mit 300 mm), 151 Grundartikel – **ausschließlich Shop-Nummern** (Produktlinie „Genius“). 3D-Baukasten „Spind“ mit Lüftungsschlitzen, Namensschild und Sitzbank. Rechnerisch 540 Kombinationen.

### 4.7 Büroschrank und Regal MS (Büro)

Büroregale (H 1.225/1.585/1.935, Aufsatzregal H 800), Büroschränke mit **innenliegenden** Türen (Drehmuschelgriff) oder **aufliegenden** Türen (Bügelgriffe, Sockelblende), Aufsatzschränke, Schiebetürenschrank und Rollladenschrank (nur B 1.200). Nur Farben 020/023. Zubehör: Fachböden, Hängerahmen (B 950/1.200).

**Plattform:** 7 Auswahlmöglichkeiten, 1 Regel, 68 Grundartikel (66 mit SAP-Nummer). Höhe in Ordnerhöhen (OH): 1.225 mm = 3 OH, 1.585 mm = 4 OH, 1.935 mm = 5 OH.

### 4.8 Hängeregistraturschrank MS

Einbahnig/zweibahnig, 3 oder 4 Schubladen, Farbe. Vollauszug kugelgelagert, Einzelauszugsperre, Zentralverschluss. **Plattform:** 8 Grundartikel (Shop-Nummern), 3D-Baukasten „Container/Registratur“.

### 4.9 Büro-Container (Entwurf)

Laut Website: Rollcontainer (9 HE), Standcontainer (13 HE, 720 mm), Hochcontainer mit Apothekerauszug (24 HE), grifflos mit Griffnut oder Bügelgriff, Abdeckplatten in Dekoren, Teilauszug mit Selbsteinzug oder gedämpfter Vollauszug. **Es liegen keine Artikelnummern und Preise vor.** In der Plattform ist das Produkt ein Entwurf mit 5 Auswahlmöglichkeiten und fertigem 3D-Modell. Die Freigabe ist gesperrt, bis die Artikeltabelle (z. B. per SAP-Import) gefüllt ist. Das ist bewusst so: Hier zeigt sich der No-Code-Weg für ein neues Produkt.

### 4.10 Lochblech nach Maß (Entwurf)

Werkstoff (Stahl, verzinkt, Edelstahl, Alu), Dicke, Format, Lochbild (z. B. Rv 5-8), Rand, Stückzahl. Der 3D-Baukasten „Lochblech“ rendert das Lochbild maßstäblich. **Die Werte sind Annahmen zur Demonstration.** Sie müssen mit dem Fachbereich Lochbleche abgestimmt werden. Preise entstehen dort üblicherweise über Kalkulation (Fläche × Material × Stückzahl), nicht über eine Artikeltabelle. Empfehlung: Positionen mit Formelpreisen (Ausbaustufe 2, siehe PLAN.md) oder „Preis auf Anfrage“.

### 4.11 Server- und Netzwerkschränke (IT-Racks)

Der bestehende Rack-Konfigurator (IS-1, PX, NT Box, 3D, Stromverteilung, Kühlung, Monitoring) ist unter `/it-racks/` eingebunden. Seine Anfragen landen über `/api/rack-anfrage` als Vorgang im Mitarbeiterbereich. Angemeldete Kundinnen und Kunden sehen sie in ihrem Portal.

---

## 5. Kombinationsarten (Systematik)

Alle Produkte lassen sich mit denselben sieben Bausteinen beschreiben. Deshalb reicht **ein** Editor für alle Produkte, ohne Programmierung:

| # | Kombinationsart | Beispiel | Abbildung in der Plattform |
|---|---|---|---|
| 1 | Maßvarianten | Breite × Höhe × Tiefe | Auswahlmöglichkeiten + Artikeltabelle des Grundartikels |
| 2 | Farbvarianten | 6 Korpus/Tür-Kombinationen | Auswahlmöglichkeit mit Zusatzwerten `korpus`/`front`; Farbschlüssel als SAP-Wert |
| 3 | Ausführung/Typ | Vollblech/Sichtfenster, Schranktyp, Gestell | Auswahlmöglichkeit; ggf. Spalte in der Artikeltabelle |
| 4 | Zubehör mit Menge | 0–8 Zusatzfachböden, 1–4 Schubladen | Zusatzposition mit Mengenformel (`{zusatzboeden}`, `{seitenblende.qty}`) |
| 5 | Zubehör passend zum Grundartikel | Fachboden je Breite/Tiefe, Schubladenblock je Farbe | Zusatzposition mit eigener Artikeltabelle (Spalten Breite, Tiefe, Farbe) |
| 6 | Technische Ausschlüsse | „EL nur RAL 9006“, „4 Abteile nur 300 mm“ | Regeln „Wenn … dann …“ mit Begründung; Sichtbarkeitsbedingungen |
| 7 | Darstellung | Beispielinhalt, Türen offen | Auswahlmöglichkeit „nur für die Darstellung“ (ohne Einfluss auf Nummer/Stückliste) |

### 5.1 Produktübergreifende Kombinationen (Ausbaustufe)

Auf den Bildern und in den Katalogen tauchen Ensembles auf, die mehrere Produkte verbinden:

| Ensemble | Bestandteile | Status |
|---|---|---|
| Werkstatt-Arbeitsplatz | AST31 + Rollwagen + Schubladenblock | in AST31 enthalten |
| Werkstattzeile | mehrere FS-Schränke seitlich verschraubt | Ausbaustufe „Raumplaner“ |
| Schrank mit Aufsatz | MS-Schrank + Aufsatzregal/-schrank gleicher Breite | Ausbaustufe (siehe 4.4) |
| Umkleide | Spinde + Sitzbank | in Spind enthalten |
| Gefahrstofflager | Gefahrstoffschrank + Zusatzwannen + Entlüftung | in Umwelt enthalten |
| Büroarbeitsplatz | Schreibtisch + Container + Büroschrank | Ausbaustufe (Schreibtische fehlen im Datenbestand) |

Empfehlung: ein **„Projekt“** (mehrere Konfigurationen in einem Vorgang mit gemeinsamer Stückliste) und später ein einfacher **Raumplaner** (Produkte nebeneinander auf einer Fläche). Das Datenmodell ist darauf vorbereitet: Ein Vorgang verweist auf Produkt und Version, ein Projekt fasst mehrere Vorgänge zusammen.

### 5.2 Kombinationszahlen

| Produkt | Auswahlmöglichkeiten | Regeln | Grundartikel (Zeilen) | Zubehörpositionen | Kombinationen rechnerisch |
|---|---:|---:|---:|---:|---:|
| Arbeitstisch AST31 | 23 | 10 (+13 Sichtbarkeit) | 18 | 17 | 2.866.544.640 |
| Werkstattschrank FS | 18 | 12 (+4) | 280 | 10 | 67.184.640 |
| Material-/Magazinschrank FS | 8 | 2 | 72 | 5 | 2.304 |
| Stahlschrank MS Betrieb | 8 | 1 (+1) | 144 | 2 | 48.384 |
| Umwelt-/Gefahrstoffschrank | 7 | 0 | 72 | 2 | 24.000 |
| Kleiderspind | 6 | 1 | 151 | – | 540 |
| Büroschrank & Regal MS | 7 | 1 | 68 | 2 | 1.680 |
| Hängeregistraturschrank | 3 | 0 | 8 | – | 8 |
| Büro-Container (Entwurf) | 5 | 1 | 0 | – | 162 |
| Lochblech (Entwurf) | 6 | 0 | 0 | – | 576 |

Die Prüfung „Prüfen & Testen“ im Editor wertet bei jedem Produkt 500 zufällige Konfigurationen aus. Bei allen Live-Produkten führt jede davon zu einem lieferbaren Grundartikel, denn ungültige Eingaben passt die Engine automatisch an und erklärt die Änderung.

---

## 6. Datenqualität: gefundene Widersprüche

| # | Fundstelle | Befund | Empfehlung |
|---|---|---|---|
| 6.1 | MS Betrieb, Flügeltürenschrank H 1.935 B 1.200 | SAS `842153001` ist identisch mit Aufsatzschrank B 1.200 (H 800) | vermutlich `842133001` – in SAP prüfen |
| 6.2 | MS Betrieb, Gefahrstoff MSI-US H 1.585 B 950 | `842132001` = Grundnummer Flügeltürenschrank B 950 H 1.935 | in SAP prüfen |
| 6.3 | MS Betrieb, Gefahrstoff | `842640110900` für B 600 H 1.585 **und** H 1.935; `842642111901` für Gefahrstoff B 950 H 1.935 **und** Umweltschrank blau H 1.585; `842153001` auch für Gefahrstoff B 1.200 H 1.585 | Nummern bereinigen |
| 6.4 | MS Betrieb, Großraumregal T 500 B 950 | `84223101` hat nur 8 Stellen | vermutlich `842231101` |
| 6.5 | AST31 Aufbauportal | Katalog: komplette Portale (403895–403910); Web-Konfigurator/Shop: Aufbau 403808/403809 + Einzelteile | Struktur festlegen (SAP-Stückliste oder Einzelpositionen) |
| 6.6 | MS Betrieb, Großraum-/Schwerlast T 600 B 950 | Shop-Nr. `44023` doppelt, SAS `842132101` doppelt (T 500 und T 600) | prüfen |
| 6.7 | MS Büro, Aufsatzschrank B 950 | `8431520010` hat 10 Stellen | vermutlich `843152001` |
| 6.8 | MS Büro, Schiebetür-/Rollladenschrank H 1.225 | beide `842423001`; Schiebetür H 1.585 ohne SAS-Nummer; im Shop teils als H 1.935 geführt | Nummern und Höhen klären |
| 6.9 | FS Schwerlast Sichtfenster | `845600450` laut Katalog für T 520 und T 620 gleich | prüfen |
| 6.10 | FS Fachboden Schwerlast T 620 | `42408` hat 5 Stellen | vermutlich `402408` |
| 6.11 | Preise | Web-Konfigurator AST31 (z. B. Grundtisch 750 D11: 399 €) weicht vom Shop ab; MS Betrieb im Shop nur Aktionsvarianten | eine Preisquelle festlegen: SAP-Preisliste (Import „Preise aktualisieren“) |
| 6.12 | Spinde, Umwelt, Registratur, FS-Material | überwiegend nur Shop-Nummern | SAP-Materialnummern per Import ergänzen („Bestehendes Produkt ergänzen“) |

Alle Fundstellen sind im Editor sichtbar: Der Prüfbericht meldet fehlende SAP-Nummern, fehlende Preise und Kombinationen ohne Artikel.

---

## 7. Empfehlungen für die Datenpflege in SAP

1. **Variantenkonfiguration**: Die Merkmalsnamen der Plattform (`sapName`, z. B. `FS_BREITE`, `FS_FARBE`) sollten den SAP-Merkmalen (CT04) entsprechen. Dann lässt sich die Merkmalsbewertung im IDoc (E1CUVAL) direkt verarbeiten.
2. **Ein Materialstamm je lieferbarer Grundvariante** (wie heute bei FS/MS) – oder ein konfigurierbares Material (KMAT) je Baureihe mit Merkmalsbewertung. Die Plattform unterstützt beides: Artikeltabelle oder Basisartikel plus Merkmale.
3. **Preise zentral** als Preisliste (Material; Preis) aus den SAP-Konditionen exportieren. Die Plattform übernimmt sie mit einem Klick, und sie gelten sofort für alle Produkte.
4. **Shop-only-Artikel** (Spinde, Umwelt, Registratur) in SAP anlegen bzw. die vorhandenen SAS-Nummern als Liste liefern. Der Import ordnet sie über Merkmale zu.
5. **Widersprüche aus Kapitel 6** bereinigen, bevor die betroffenen Produkte bestellbar geschaltet werden.

---

## 8. Ergebnis

Alle Produktfamilien folgen demselben Muster: Grundartikel aus einer Tabelle, Zubehör mit Mengen, Regeln mit Begründung. Deshalb können Mitarbeiterinnen und Mitarbeiter **jedes weitere Produkt ohne Programmierung** anlegen. Die 3D-Darstellung entsteht entweder über einen der fünf Baukästen (Schrank, Spind, Arbeitstisch, Container, Lochblech), über ein eigenes GLB-Modell aus dem CAD oder über reine Produktfotos je Auswahl. Wie das im Alltag funktioniert, beschreiben `HANDBUCH-MITARBEITER.md` und `PLAN.md`.
