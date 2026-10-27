# Gesamtplan – SCHÄFER Konfigurator-Plattform

> **Fortschreibung 09.10.2026:** Der [ausführliche Umsetzungsplan](UMSETZUNGSPLAN-2026-10-09.md) ergänzt diesen historischen Stand um geprüfte Lücken, CAD-/SAP-Architektur, aktuelle Anforderungen und Umsetzungsetappen. Aussagen zu SAP-Anbindung oder Produktionsreife unten sind am neuen Prüfstand zu messen. Laufender Projektstatus: Obsidian-Notiz `SCHÄFER Konfigurator` in `/Users/jakobheinbach/Documents/Obsidian Vault/01 Projekte/`.

Stand: 06.10.2026 · Version 1.0

Dieser Plan beschreibt, was die Plattform heute kann, wie sie im Alltag betrieben wird, wie neue Produkte ohne Programmierung dazukommen, wie SAP angebunden wird und in welchen Schritten die Einführung erfolgt.

---

## 1. Ziel

Kundinnen und Kunden stellen **alle Produkte** der SCHÄFER Betriebseinrichtungen selbst zusammen – in 3D, mit geprüften Kombinationen, Preisen und einer eindeutigen Endproduktnummer. Sie speichern und übermitteln ihre Zusammenstellung unter ihrer Kundennummer. Vertrieb und Innendienst sehen jede Anfrage mit Status und übernehmen sie per Export nach SAP. Das Produktmanagement pflegt Produkte, Preise und Bilder **ohne Programmierung**, testet Änderungen vorab und schaltet sie dann live.

**Leitgedanken**
- *Ein Werkzeug für alle Produkte:* Arbeitstische, Schränke, Spinde, Büromöbel, Lochbleche. Die IT-Racks sind angebunden.
- *Nur Lieferbares ist bestellbar:* Jede Kombination wird gegen Artikeltabelle und Regeln geprüft. Ist etwas nicht möglich, steht eine Begründung dabei.
- *Für jede Kollegin und jeden Kollegen bedienbar:* Assistenten, große Schrift, Klartext statt Fachbegriffen, Entwurf + Vorschau + Freigabe, jede Version zurückholbar.
- *SAP bleibt führend:* Materialnummern, Preise und Kundennummern kommen aus SAP. Die Plattform liefert Vorgänge im SAP-Format zurück.

---

## 2. Was heute fertig ist (Ausbaustufe 1)

| Bereich | Umfang | Wo |
|---|---|---|
| Produktwelt | Übersicht aller Live-Produkte mit Titelbildern, Filter nach Bereich, Einstieg in Konfigurator oder Kundenportal | `/` |
| 3D-Konfigurator | 3D in hoher Qualität (Licht, Schatten, Umgebungsverdeckung, Materialien nach RAL), Ansichten, Türen/Schubladen öffnen, Maße, Bild- und 3D-Download; Vorlagen; Rückgängig/Wiederholen; „Was ändert sich?“-Hinweis bei gesperrten Werten; Stückliste mit SAP-Nummern und Preisen; Endproduktnummer und Typenschlüssel; Link teilen | `/konfigurator?p=…` |
| Kundenportal | Anmeldung mit **Kundennummer + Passwort** (Erstzugang über Zugangscode), Kundenrabatt, gespeicherte Konfigurationen, Status, Nachrichten, Kopieren, Export | `/portal` |
| Gast-Anfrage | Anfrage ohne Konto (mit Einwilligung, Spam-Schutz) | Konfigurator |
| Mitarbeiterbereich | Übersicht „Was ist zu tun?“, Vorgänge mit Status, Zuweisung, Rückfrage, interne Notizen, Export; Kunden anlegen mit Zugangscode; Benutzer & Rollen; Protokoll; Einstellungen; Hilfe | `/intern` |
| No-Code-Produktpflege | Editor in 8 Schritten, automatisches Speichern, Prüfbericht, Stichprobentest, Vorschau, Freigabe mit Versionen, „live ab“-Datum, Entwurf verwerfen, Version zurückholen | `/intern/produkte` |
| SAP-Import | Materialliste → neues Produkt; Produkt ergänzen/ersetzen; Preise eines Produkts; zentrale Preisliste; Merkmalsliste (XLSX/CSV) | `/intern/import` |
| Exporte | JSON (vollständig), SAP-CSV (Stückliste + Merkmale), Excel (3 Blätter), **SAP-IDoc ORDERS05** mit Variantenkonfiguration (E1CUCFG/E1CUVAL), Vorgangsliste als Excel | Vorgang / Portal |
| Produkte | 8 live, 2 Entwürfe, IT-Racks angebunden (siehe `ANALYSE-PRODUKTE.md`) | |
| Qualität | 12 automatische Tests der Regel-Engine (`npm test`), 30-Punkte-Gesamttest gegen den laufenden Server (`npm run smoke`), Datensicherung (`npm run backup`) | `tests/`, `tools/` |

---

## 3. Architektur im Überblick

```
          Kunde / Gast                         Mitarbeiterin / Mitarbeiter
               │                                          │
   ┌───────────▼────────────┐              ┌──────────────▼──────────────┐
   │ Produktwelt  Konfigurator│              │ Mitarbeiterbereich /intern  │
   │ Kundenportal  (Browser)  │              │ Vorgänge · Kunden · Editor  │
   │ 3D: Three.js, Baukästen  │              │ SAP-Import · Medien · Hilfe │
   └───────────┬────────────┘              └──────────────┬──────────────┘
               │      gleiche Regel-Engine (shared/engine.js) │
               └──────────────┬───────────────────────────────┘
                              │ HTTPS · JSON-API
                 ┌────────────▼─────────────┐        ┌───────────────────┐
                 │ Server (Node.js, ohne     │        │ Rack-Konfigurator │
                 │ Fremdpakete)              │◄──────►│ /it-racks/        │
                 │ Anmeldung · Rechte ·      │        └───────────────────┘
                 │ Vorgänge · Versionen ·    │
                 │ Import/Export · Protokoll │
                 └─────┬──────────────┬─────┘
                       │              │
             ┌─────────▼───┐   ┌──────▼──────────────┐
             │ SQLite-Datei │   │ Uploads (Bilder,GLB)│
             └─────────────┘   └─────────────────────┘
                       │  Datei- bzw. Online-Schnittstelle (Stufen 1–3)
                 ┌─────▼──────────────────────────────┐
                 │ SAP ERP / S/4HANA (Material, Preise,│
                 │ Kunden, Angebote/Aufträge, VC)      │
                 └────────────────────────────────────┘
```

**Wichtige Entscheidungen**
- **Eine Regel-Engine für Browser und Server.** Was die Kundin sieht, prüft der Server beim Speichern noch einmal. Preise und Nummern können also nicht manipuliert werden.
- **Produkte sind Daten, kein Programmcode.** Jedes Produkt ist eine Definition (Auswahlmöglichkeiten, Regeln, Artikeltabellen, 3D-Zuordnung), die der Editor bearbeitet. Programmiert werden muss nur, wenn eine **ganz neue Bauform** einen neuen 3D-Baukasten braucht. Für Bauformen ohne Baukasten gibt es GLB-Modelle aus dem CAD oder Fotos.
- **Versionen statt Überschreiben.** Jede Freigabe ist eine unveränderliche Version. Gespeicherte Konfigurationen merken sich ihre Version. Alte Angebote bleiben so nachvollziehbar.
- **Keine Fremdpakete, keine Datenbank-Installation.** Node.js 22+ genügt. Das ist einfach zu betreiben und zu prüfen.

---

## 4. Abläufe im Alltag

### 4.1 Kunde

1. Produkt wählen (oder Vorlage) → zusammenstellen. Nicht Kombinierbares ist gesperrt und wird erklärt. Wählt man es trotzdem, zeigt der Konfigurator, was sich dadurch ändern würde.
2. **Speichern** im Kundenkonto (Anmeldung mit Kundennummer) oder **Anfragen** als Gast.
3. **Übermitteln** → Status „übermittelt“. Im Portal sind Status, Nachrichten und Rückfragen sichtbar. Export als Excel, CSV oder JSON.

### 4.2 Vertrieb / Innendienst

```
übermittelt ──► in Bearbeitung ──► Angebot erstellt ──► bestellt
     │                │      ▲
     │                ▼      │
     │            Rückfrage ─┘ (Kunde antwortet / ändert / übermittelt erneut)
     └──────────► abgelehnt / archiviert
```

1. Übersicht → „neue Anfragen“ → Vorgang öffnen → **Mir zuweisen**.
2. Prüfen (3D, Stückliste, Kommentar) → ggf. **Rückfrage** stellen.
3. **Export SAP (CSV/IDoc)** → Angebot in SAP anlegen → Status **Angebot erstellt** (Angebotsnummer als Nachricht).
4. Für Telefonkunden: im Konfigurator zusammenstellen → **Als Vorgang anlegen** → Kunde wählen.
5. Neue Kundin oder neuen Kunden anlegen: Kundennummer aus SAP eintragen → Zugangscode per Telefon/E-Mail weitergeben.

### 4.3 Produktmanagement

Siehe Kapitel 5. Typische Aufgaben: Preisrunde importieren, neue Farbe/Breite ergänzen, neues Produkt aus SAP-Liste anlegen, Bilder/3D-Modell hochladen, Regeln pflegen, freigeben.

---

## 5. Neue Produkte und Änderungen – ganz ohne Programmierung

### 5.1 Vier Wege zu einem neuen Produkt

| Weg | Wann | Was die Kollegin/der Kollege tut | Ergebnis |
|---|---|---|---|
| **A · Kopie** | neue Baureihe ähnlich einer bestehenden | „Neues Produkt“ → „Kopie eines Produkts“ → Namen ändern → Werte/Nummern anpassen | vollständiges Produkt inkl. 3D in Minuten |
| **B · SAP-Liste** | Materialliste liegt in SAP vor | SAP-Auszug (Excel) hochladen → Spalten bestätigen → Baukasten wählen | Auswahlmöglichkeiten, Artikeltabelle, Preise, 3D-Verknüpfung automatisch |
| **C · Nur Bilder** | Produkt ohne passenden 3D-Baukasten | Fotos hochladen → je Auswahl ein Bild zuordnen | Konfigurator mit wechselnden Produktfotos |
| **D · Eigenes 3D-Modell** | CAD-Daten vorhanden | GLB aus CAD/Blender exportieren → hochladen → Bauteile und Farben den Auswahlmöglichkeiten zuordnen | individuelles 3D-Modell |

Dazu kommt der **Schrank-Baukasten** als Vorlage („Schrank (3D-Baukasten)“). Er deckt den Großteil der Stahlschränke ab: offen, Flügel-, Schiebe- und Rollladentüren, Schubladen, Wannen, T30-Fach, Lochraster.

### 5.2 Der Editor in 8 Schritten

1. **Grunddaten** – Name, Texte, Kennwerte, Quellen, Präfix der Endproduktnummer
2. **Bilder & 3D** – Titelbilder hochladen oder **aus der 3D-Ansicht erzeugen**; Baukasten wählen; jede Baukasten-Einstellung „fest“ oder „aus Auswahl“ (mit Live-Vorschau)
3. **Auswahlmöglichkeiten** – Kategorien, Fragen und Werte; Werte per Kopieren aus Excel einfügen; Zusatzwerte für 3D/Mengen; „nur sichtbar, wenn …“
4. **Regeln** – Satzbaukasten „Wenn … dann …“ mit Begründung; die Regel steht zur Kontrolle als ganzer Satz da
5. **Artikelnummern & Preise** – Artikeltabelle mit Filtern, Seiten, „Fehlende Kombinationen“, „Preise ändern (%)“; Zusatzpositionen mit Menge und Bedingung
6. **Vorlagen** – typische Zusammenstellungen
7. **Prüfen & Testen** – Prüfbericht (Fehler/Warnungen/Hinweise mit „Beheben“-Sprung), Stichprobe mit 500 Konfigurationen, Vorschau
8. **Freigeben & Versionen** – Änderungsübersicht gegenüber Live, Notiz, „live ab“, offline/archivieren, Versionen zurückholen

### 5.3 Sicherheitsnetz: erst ausprobieren, dann live

- **Entwurf:** Alles wird automatisch im Entwurf gespeichert. Kundinnen und Kunden sehen den Live-Stand.
- **Vorschau:** Der Entwurf ist im echten Konfigurator testbar (mit Hinweisbanner, nur für angemeldete Mitarbeiterinnen und Mitarbeiter). Testvorgänge aus der Vorschau rechnen mit dem Entwurfsstand.
- **Prüfbericht:** Produkte mit **Fehlern** (z. B. Voreinstellung ohne Artikel, widersprüchliche Regeln) lassen sich **nicht freigeben**.
- **Geplante Freigabe:** „live ab“ Datum/Uhrzeit, z. B. zur Messe oder zum 1. Januar (Preisrunde).
- **Versionen:** Jede Freigabe wird mit Person, Zeit und Notiz gespeichert und lässt sich mit einem Klick zurückholen.
- **Vier-Augen-Prinzip (empfohlen):** Rolle „Produktmanagement“ für die Pflege, Freigaberecht nur für benannte Personen (Rechte sind je Rolle einstellbar – siehe 9.2).

### 5.4 Wann doch Entwicklung nötig ist

Nur bei **neuen Bauformen**, die keiner der fünf Baukästen abbildet und für die kein CAD-Modell vorliegt (z. B. ein Schreibtisch mit Kabelkanal-Mechanik). Aufwand für einen neuen Baukasten: typischerweise 3–8 Tage. Danach pflegen die Fachabteilungen alle Varianten wieder selbst. Bis dahin gibt es die Wege C (Bilder) oder D (GLB).

---

## 6. Kundenzugang und Schnittstellen

### 6.1 Heute

- Anmeldung mit **SAP-Kundennummer + Passwort**. Den ersten Zugang erzeugt der Innendienst als Zugangscode (Form `WORT-1234-WORT`). Bei der ersten Anmeldung legt der Kunde ein eigenes Passwort fest (mindestens 10 Zeichen).
- Schutz: Passwörter mit scrypt gehasht, Sperre nach Fehlversuchen, Sitzung als HttpOnly-Cookie, Schutz gegen Cross-Site-Requests, strenge Content-Security-Policy.
- Rabatt je Kunde (%) wird im Konfigurator eingerechnet. Die Preisgruppe ist hinterlegt.

### 6.2 Ausbau

| Stufe | Funktion | Nutzen |
|---|---|---|
| 2 | **E-Mail-Benachrichtigungen** (SMTP): neue Anfrage → Vertrieb; Statuswechsel/Rückfrage → Kunde; Zugangscode per Mail | schnellere Reaktion |
| 2 | **Mehrere Ansprechpartner je Kundennummer** (eigene Logins, gemeinsame Vorgänge) | Einkauf + Technik beim Kunden |
| 2 | **Kundenstamm-Abgleich** aus SAP (Kundennummer, Name, Ort, Rabatt/Preisgruppe) per nächtlicher Datei | keine Doppelpflege |
| 3 | **Single Sign-on** mit dem SCHÄFER-Shop-Konto bzw. Microsoft Entra ID (B2B) über OpenID Connect; für Mitarbeiter Anmeldung mit dem Firmenkonto | ein Login für alles |
| 3 | **Kundenindividuelle Preise** online aus SAP (Preisfindung) | verbindliche Preise im Konfigurator |
| 3 | **Einbettung** in Website/Shop (iFrame/Web-Component), Rücksprung „In den Warenkorb“ (OCI/Punch-out für Großkunden) | mehr Reichweite |

---

## 7. SAP-Integration in drei Stufen

### Stufe 1 – Dateiaustausch (heute einsatzbereit)

**SAP → Plattform**
| Datei | Herkunft in SAP (Beispiel) | Import in der Plattform |
|---|---|---|
| Materialliste mit Merkmalsspalten | SE16N/MM60-Auszug, Klassifizierung (CL24N) | „Neues Produkt aus Materialliste“ bzw. „ergänzen/ersetzen“ |
| Preisliste (Material; Preis) | Konditionen VK13 / Preisliste | „Preise aktualisieren (alle Produkte)“ |
| Merkmalsliste (Merkmal; Wert; Bezeichnung) | CT04 | „Merkmalsliste“ |

**Plattform → SAP**
| Export | Inhalt | Verwendung |
|---|---|---|
| SAP-CSV | Stückliste (Material, Menge, Preis), Merkmalsbewertung, Endproduktnummer | Angebotserfassung (VA21) per LSMW/Batch-Input oder manuell |
| IDoc ORDERS05 (XML) | Kopf (Vorgang, Kunde AG, Auftragsart/VKORG/VTWEG/SPART aus den Einstellungen), Positionen (E1EDP01/E1EDP19), Endproduktnummer als Positionstext, **Variantenkonfiguration** E1CUCFG/E1CUINS/E1CUVAL | eingehendes IDoc (Port/Partnervereinbarung WE20) → Angebot/Auftrag |
| Excel | Übersicht, Stückliste, Merkmale | Innendienst, Kundenversand |

**Feldzuordnung (Auszug)**
| Plattform | SAP | IDoc-Segment |
|---|---|---|
| Vorgangsnummer (K26-00012) | Bestellnummer des Kunden / Referenz | E1EDK01-BELNR, E1EDK02 (QUALF 001) |
| Kundennummer | Auftraggeber (AG) | E1EDKA1 PARVW=AG |
| Stücklistenposition SAP-Material | Material | E1EDP19 QUALF 002 IDTNR |
| Menge | Auftragsmenge | E1EDP01-MENGE |
| Einzelpreis | Kondition (Preis) | E1EDP01-VPREI |
| Merkmal `sapName` + Wert `code` | Merkmalsbewertung | E1CUVAL CHARC/VALUE |
| Endproduktnummer, Typenschlüssel | Positionstext | E1EDPT1/E1EDPT2 |

### Stufe 2 – automatisierter Dateiaustausch (4–6 Wochen)

- Austauschordner (SFTP) – SAP legt nachts **Preisliste, Kundenstamm, Materialänderungen** ab. Die Plattform importiert sie automatisch und protokolliert das (gleicher Importer wie heute, nur zeitgesteuert).
- Übermittelte Vorgänge werden als **IDoc-Datei** in den Eingangsordner von SAP geschrieben (statt Download). Rückmeldung von SAP (Angebotsnummer, Status) über eine Rückdatei.
- Voraussetzungen: SAP-Basis (Port, Partnervereinbarung, Verarbeitungsfunktion), Abstimmung der Merkmalsnamen (`sapName`) mit der Variantenkonfiguration.

### Stufe 3 – Online-Schnittstelle (nach Bedarf)

- **OData/BAPI** (z. B. `API_SALES_QUOTATION_SRV` bzw. `BAPI_QUOTATION_CREATEFROMDATA2`): Angebot direkt anlegen, Nummer zurück.
- **Preisfindung online** (kundenindividuell), **Verfügbarkeit/Lieferzeit** (ATP).
- Optional **Konfigurationsabgleich** gegen SAP AVC/LO-VC: Die Plattform bleibt für 3D und Bedienung zuständig, SAP prüft dieselben Regeln (Knowledge Base) beim Anlegen.
- Technisch: eigener Schnittstellenbaustein im Server (`server/lib/sap.js`), Zugang über SAP-Cloud-Connector/API-Management, technischer Benutzer mit minimalen Rechten.

---

## 8. Endproduktnummer und Export

- **Katalogartikel** (genau ein Grundartikel ohne Zubehör): Endproduktnummer = SAP-Material, z. B. `845600720120`.
- **Zusammenstellung**: `PRÄFIX-XXXXXXXX-P`, z. B. `FS-0R53YMAW-9`. Die Nummer wird aus der Auswahl berechnet (SHA-256 → 40 Bit → 8 Zeichen Crockford-Base32, ohne verwechselbare Zeichen I/L/O/U). Das **Prüfzeichen nach dem Damm-Verfahren** erkennt jeden einzelnen Tippfehler und jeden Zahlendreher. Darstellungsoptionen (z. B. Beispielinhalt) und reine Einstellungen (z. B. Arbeitshöhe am Tisch) ändern die Nummer nicht.
- **Typenschlüssel**: lesbare Kurzform der Codes, z. B. `FS 1055 520 1950 VB 120`.
- Jede Nummer wird registriert (Produkt, Version, Auswahl). So lässt sich aus einer Nummer jederzeit die Konfiguration wiederherstellen. Für SAP kann sie als Positionstext, als Merkmal oder – bei Bedarf – als eigenes Material angelegt werden (Entscheidung 13.3).

---

## 9. Betrieb

### 9.1 Hosting

| Thema | Empfehlung |
|---|---|
| Server | 1 virtuelle Maschine (2 vCPU, 4 GB RAM, 20 GB SSD) im eigenen Rechenzentrum oder bei einem deutschen Hoster; Linux; Node.js 22 LTS |
| Erreichbarkeit | `konfigurator.schaefer-…de` hinter Reverse-Proxy (nginx/Apache/IIS) mit TLS (Let's Encrypt oder Firmenzertifikat); `SECURE_COOKIES=1` |
| Dienst | systemd-Dienst bzw. Windows-Dienst; automatischer Neustart (Vorlage in `TECHNIK.md`) |
| Daten | `DATA_DIR` außerhalb des Programmordners (Datenbank + Uploads) |
| Sicherung | täglich `npm run backup` (konsistente Datenbankkopie im laufenden Betrieb + Uploads), 30 Tage Aufbewahrung, zusätzlich in die Firmensicherung |
| Überwachung | `/api/status` alle 5 Minuten abfragen (Uptime-Monitor); Log-Ausgabe ins Journal |
| Updates | neue Version einspielen → `npm test` → `npm run smoke` auf der Testinstanz → Produktivinstanz neu starten. Die Datenbank migriert sich selbst. |
| Testinstanz | zweite Instanz mit Kopie der Daten (z. B. Port 5181) für Schulungen und Tests größerer Änderungen |

### 9.2 Rollen und Rechte

| Rolle | Darf |
|---|---|
| Verwaltung | alles inkl. Benutzer, Einstellungen |
| Produktmanagement | Produkte bearbeiten, freigeben, importieren, Medien, Vorgänge, Protokoll |
| Vertrieb/Innendienst | Vorgänge, Kunden anlegen/ändern, Medien |
| Nur ansehen | Vorgänge lesen |

Die Rechte sind in `server/lib/auth.js` (`ROLES`) hinterlegt. Für das Vier-Augen-Prinzip wird „freigabe“ aus der Rolle Produktmanagement herausgenommen und eine Rolle „Produktfreigabe“ ergänzt (wenige Zeilen).

### 9.3 Datenschutz und Sicherheit

- **Personenbezogene Daten:** Kunden-Stammdaten (Firma, Ansprechpartner, Kontakt), Gast-Anfragen (mit Einwilligung), Mitarbeiter-Konten, Protokoll. **Keine Tracking-Cookies**, nur ein technisch notwendiges Sitzungs-Cookie.
- **Erforderlich vor Livegang:** Eintrag ins Verarbeitungsverzeichnis, Datenschutzhinweis im Konfigurator (Text liegt bei Gast-Anfrage vor), Löschkonzept (Vorschlag: Gast-Anfragen ohne Auftrag nach 24 Monaten löschen; archivierte Vorgänge nach den Aufbewahrungsfristen), ggf. Auftragsverarbeitungsvertrag mit dem Hoster.
- **Technik:** scrypt-Passwort-Hashes, Sperre nach Fehlversuchen, Sitzungen serverseitig, CSRF-Schutz, Content-Security-Policy ohne `eval`, Upload-Prüfung (Dateityp, GLB-Signatur, keine Skripte in SVG), Rollenprüfung bei jedem Aufruf, Protokoll aller Änderungen.
- **Vor Livegang:** Demo-Zugänge entfernen (`data/seed/demo-zugaenge.json` leeren, Datenbank neu anlegen), eigene Admin-Konten anlegen, Penetrationstest durch die IT-Sicherheit.

---

## 10. Einführungsplan

| Phase | Dauer | Inhalt | Ergebnis / Abnahme |
|---|---|---|---|
| **0 · Prüfung** | 2 Wochen | Fachbereiche prüfen Produkte, Regeln, Texte, Preise; Widersprüche aus `ANALYSE-PRODUKTE.md` Kap. 6 klären; Entscheidungen Kap. 13 | Freigabeliste je Produkt |
| **1 · Pilot intern** | 4 Wochen | Testinstanz; 3–5 Kolleginnen und Kollegen aus Vertrieb und Produktmanagement; Schulung (Kap. 11); SAP-Export mit echten Angeboten erproben | Feedback eingearbeitet; Export von SAP akzeptiert |
| **2 · Pilotkunden** | 6 Wochen | 10–20 Bestandskunden mit Zugangscode; Produkte AST31, FS, MS Betrieb; E-Mail-Benachrichtigung; Datenschutz/IT-Sicherheit abgenommen | Kennzahlen Kap. 14 erreicht |
| **3 · Rollout** | 4 Wochen | alle Live-Produkte, Verlinkung auf Website und Shop, Gast-Anfragen offen; SAP Stufe 2 (automatischer Dateiaustausch) | Regelbetrieb |
| **4 · Ausbau** | laufend | Büro-Container, Lochbleche, Projekte/Raumplaner, SSO, SAP Stufe 3 nach Nutzen | Quartalsweise Planung |

---

## 11. Schulung und Akzeptanz – auch für erfahrene Kolleginnen und Kollegen

Die Plattform ist für Menschen gebaut, die nicht täglich mit Software arbeiten:
- **Große Schrift** per Haken, hohe Kontraste, große Schaltflächen, keine Symbole ohne Beschriftung.
- **Klartext statt Fachbegriffen** („Auswahlmöglichkeit“ statt „Merkmal“, SAP-Begriff steht klein daneben).
- **Assistenten** für alles Seltene (Neues Produkt, SAP-Import, Kunde anlegen).
- **Nichts kann kaputtgehen:** Entwurf, Vorschau, Versionen, Rückgängig.
- **Hilfe im Programm** mit Schritt-für-Schritt-Anleitungen und Suchfeld; ausführlich in `HANDBUCH-MITARBEITER.md`.

**Schulungsplan**
| Termin | Dauer | Inhalt | Für |
|---|---|---|---|
| 1 | 90 Min. | Vorgänge bearbeiten, Kunde anlegen, Export nach SAP | Vertrieb/Innendienst |
| 2 | 90 Min. | Preis ändern, Wert hinzufügen, Vorschau, Freigabe, Version zurückholen | Produktmanagement |
| 3 | 90 Min. | SAP-Import, neues Produkt (Kopie und SAP-Liste), Bilder/3D | Produktmanagement |
| danach | 2× 30 Min. | Sprechstunde mit echten Fällen | alle |

Bewährt: **Tandems** (eine erfahrene Kollegin, ein digital-affiner Kollege) und ein **einseitiger Spickzettel** je Rolle (aus dem Handbuch ausdrucken). Übungen finden in der Testinstanz statt, mit den Beispieldateien unter `/vorlagen/`.

---

## 12. Risiken und Gegenmaßnahmen

| Risiko | Wirkung | Gegenmaßnahme |
|---|---|---|
| Datenqualität (doppelte/fehlende Nummern, Preise aus verschiedenen Quellen) | falsche Angebote | Prüfbericht vor Freigabe; Bereinigung Kap. 6 der Analyse; eine Preisquelle (SAP-Preisliste) |
| Regeln unvollständig | Kunde konfiguriert Unmögliches | Artikeltabelle sperrt nicht Lieferbares automatisch; Fachbereichsprüfung; Vorgang wird vor dem Angebot geprüft |
| Akzeptanz bei Mitarbeitenden | Tool wird nicht genutzt | Schulung, Tandems, Hilfe, große Schrift; Pilotgruppe gestaltet mit |
| SAP-Abstimmung dauert | manueller Übertrag länger nötig | Stufe 1 (Datei) funktioniert sofort; Stufe 2/3 parallel planen |
| 3D-Darstellung auf alten Rechnern | langsame Darstellung | einfachere Qualitätsstufe auf kleinen Geräten, Produktbild ohne WebGL; Konfiguration funktioniert auch ohne 3D; Ausbau: automatische Leistungsmessung |
| Einzelner Server fällt aus | kein Zugriff | Überwachung, tägliche Sicherung, Wiederherstellung in < 1 Std. (Ablauf in `TECHNIK.md`) |
| Abhängigkeit von Einzelpersonen | Wissen geht verloren | Dokumentation (`docs/`), keine Fremdpakete, Tests; zwei benannte technische Betreuer |

---

## 13. Offene Entscheidungen

1. **Preisquelle und Preisanzeige:** Listenpreis netto aus SAP (empfohlen) vs. Shop-Preise; Anzeige für Gäste ja/nein.
2. **AST31-Portalstruktur** in SAP (komplette Portale vs. Einzelteile) – siehe Analyse 6.5.
3. **Endproduktnummer in SAP:** nur als Positionstext/Merkmal (empfohlen) oder als eigenes Material je Zusammenstellung.
4. **Wer gibt frei?** Vier-Augen-Prinzip ja/nein, benannte Personen.
5. **Gast-Anfragen** von Anfang an offen oder erst nach dem Kundenpilot.
6. **Hosting** intern oder extern; Domain.
7. **Kunden-SSO** über den SCHÄFER Shop oder eigenes Konto.

---

## 14. Kennzahlen für den Erfolg

| Kennzahl | Ziel nach Pilot |
|---|---|
| Anteil Anfragen mit vollständiger, lieferbarer Stückliste | > 95 % |
| Zeit von Anfrage bis Angebot | −50 % gegenüber heute |
| Rückfragen wegen unklarer Ausstattung | −60 % |
| Produktänderungen durch Fachbereich ohne IT | 100 % (außer neue Bauformen) |
| Zufriedenheit Mitarbeitende (Kurzumfrage, 1–5) | ≥ 4 |
| Verfügbarkeit | ≥ 99,5 % |

---

## 15. Weitere Dokumente

- `ANALYSE-PRODUKTE.md` – Produkt- und Kombinationsanalyse, Datenbefunde
- `HANDBUCH-MITARBEITER.md` – Bedienung für Vertrieb und Produktmanagement (Schritt für Schritt)
- `HANDBUCH-KUNDEN.md` – Bedienung für Kundinnen und Kunden
- `TECHNIK.md` – Aufbau, Datenmodell, Produktdefinition, Regelsprache, Schnittstellen, Betrieb
