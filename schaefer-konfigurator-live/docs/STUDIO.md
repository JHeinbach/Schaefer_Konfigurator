# Konfigurations-Studio

Eigener Bereich im Mitarbeiterbereich (`/intern/studio`), um Konfigurationen und ihre 3D-Regeln zu bauen: Bauteile anklicken, ziehen, einrasten lassen, Beziehungen setzen, Ausführungen durchspielen – getrennt vom Konfigurator und mit vollständigem Entwurfsverlauf. Für Kunden ist nichts sichtbar, bis ein übernommener Entwurf im Produkt-Assistenten veröffentlicht wird.

## Inhalt

1. Bedienung
2. Wie Maße und Beziehungen funktionieren
3. Raster, Bewegungen, Regeln, Oberflächen
4. Entwurfsverlauf
5. KI und Code
6. In ein Produkt übernehmen
7. Technik (Dateien, Format, Datenbank, Prüfungen)

## 1. Bedienung

**Starten:** Übersicht → „Neues Projekt“ (Vorlage Kleiderschrank, Regal, Spind mit Abteilen oder leer) oder „Produkt klonen“. Beim Klonen bleibt das Produkt unberührt. Schränke (Baukasten „Schrank“) und Spinde werden dabei automatisch in Studio-Bauteile zerlegt; die Merkmale (Breite, Höhe …) bleiben verknüpft. Für andere 3D-Modelle (GLB, übrige Baukästen) erkennt „Bauteile aus dem 3D-Modell erkennen“ Platten, Stangen, Türen, Schubladen und setzt Beziehungen an berührenden Flächen. Das Original bleibt erhalten und lässt sich mit „Original“ halbdurchsichtig einblenden. Aus dem Produkt-Assistenten führt bei Studio-Modellen „Im Studio bearbeiten“ hierher.

**Editor:**

- **Links:** *Bauteile* (automatisch nach Art erkannt und gruppiert, mit Anzahl, Beziehungen, Bewegung, Regel; Auge = ausblenden), *Bibliothek* (Bauteile in die 3D-Ansicht ziehen), *Größen* (Stellschrauben und Merkmale), *Prüfen*.
- **Mitte:** 3D-Ansicht. Klicken wählt, Ziehen am gewählten Bauteil verschiebt, Ziehen an den weißen Griffen ändert die Größe. Beim Ziehen rastet es an Flächen und Mitten anderer Bauteile ein (Hilfslinie und Text zeigen woran). Umschalt = nur eine Achse, Alt = ohne Einrasten bzw. nur dieses Bauteil. Werkzeugleiste: Einrasten, Raster (frei, 1, 5, 10, 50 mm), Ansichten, Türen öffnen, ausgeblendete Teile zeigen, Original einblenden. Unten **Konfiguration testen**: alle verwendeten Merkmale umschalten und zusehen, wie alles mitwächst.
- **Rechts:** Inspektor des gewählten Bauteils (Maße & Lage je Achse mit Beziehungen, Raster, Bewegung, „Sichtbar wenn …“, Oberfläche & Form, Art & Kennung) oder ohne Auswahl eine Übersicht mit Kurzanleitung.
- **Tastenkürzel:** Entf löschen, ⌘D duplizieren, ⌘Z / ⌘⇧Z rückgängig/wiederholen, ⌘S Stand sichern, Pfeile 1 mm (⇧ 10 mm), Bild↑/↓ Höhe, F heranfahren, H ausblenden, Esc Auswahl aufheben.

**Speichern:** Jede Änderung wird nach kurzer Pause automatisch gespeichert („Gespeichert“ oben). „Stand sichern“ legt sofort einen benannten Stand im Verlauf an.

## 2. Maße und Beziehungen

Koordinaten in mm, Ursprung links unten hinten: x = Breite nach rechts, y = Höhe nach oben, z = Tiefe nach vorne.

Jedes Bauteil legt je Achse **genau zwei Angaben** fest: Seiten (links + rechts), links + Maß, rechts + Maß oder Mitte + Maß. Jede Angabe ist eine Zahl oder eine kleine Rechnung aus:

- **Größen** (`breite`, `staerke` …) – fester Wert, aus einem Merkmal (`merkmal`, optional `attr`) oder als Formel (`abteile * abteilbreite + (abteile + 1) * staerke`)
- **Bauteilseiten**: `seite_l.max` (rechte Fläche der linken Seitenwand), `.min`, `.center`, `.size`; andere Achse mit `teil.y.max`
- **Merkmale** direkt: `{abteile}`, `{variante.w}`
- `+ − * /`, Klammern, `min()`, `max()`, `abs()`, `round()`, `floor()`, `ceil()`, `clamp()` – sicher gerechnet, nie als Code ausgeführt

**Beziehung** = Angabe, die sich auf ein anderes Bauteil bezieht. Beispiel Kleiderstange: `x: { min: 'seite_l.max', max: 'seite_r.min' }` – rücken die Seitenwände auseinander, wird die Stange länger. Im Inspektor erscheint dazu „an Seitenwand links (rechts)“ mit „lösen“ (feste Zahl an der jetzigen Stelle) und „einrasten an …“ (Liste aller Flächen).

Beim Ziehen bleibt die Beziehung erhalten, wo es geht:

- Seite mit Bezug (`tuer.max - 40`) → nur der Abstand ändert sich (`tuer.max - 55`)
- Seite aus einer Größe (`breite`) → die Größe ändert sich; ist sie ein Merkmal mit festen Werten, springt die Testauswahl auf den nächsten Wert, und ein neuer Wert („1350 mm als neuen Wert anlegen“) ist ein Klick
- beide Seiten eingerastet → Achse gesperrt (gelber Griff, Hinweis „eingerastet“); Lage und Größe folgen den Nachbarn

Kreise (a hängt an b, b an a) werden erkannt und mit der Kette gemeldet; Einrastziele bieten nur Bauteile an, die keinen Kreis erzeugen. Löschen ersetzt Bezüge abhängiger Teile durch feste Maße – nichts verrutscht. Umbenennen einer Kennung passt alle Bezüge an.

**Bibliothek:** Bauteile rasten beim Ablegen automatisch ein – Boden/Fachboden zwischen den Seiten und von der Rückwand bis kurz vor die Vorderkante, Kleiderstange von Wand zu Wand, hängend unter dem nächsten Bauteil darüber, mittig in der Tiefe; Rückwand hinten im Fach; Türen und Schubladen vor die Öffnung; Griffe auf die Tür (bewegen sich mit, bei Raster je Tür).

**Beziehungen erkennen:** Feste Zahlen, die genau an der Gegenseite eines Nachbarn liegen, werden auf Wunsch zu Beziehungen (Bauteile → „Beziehungen automatisch erkennen“).

## 3. Raster, Bewegungen, Regeln, Oberflächen

- **Raster:** *gleichmäßig verteilen* (z. B. Fachböden zwischen `boden.max` und `deckel.min`, Anzahl aus einem Merkmal), *in Felder teilen* (Türen, Hutböden je Abteil, optional Spalt), *fester Abstand*. „Wiederholt sich wie“ übernimmt das Raster eines anderen Teils (ein Griff je Tür).
- **Bewegung:** Tür (Band links/rechts/oben/unten, Winkel), Klappe, Schublade (Auszug in mm). „Bewegt sich mit“ hängt Griffe an die Tür. Im Konfigurator erscheinen die Bewegungen wie bei den Baukästen (Klickpunkt, Knopf „Türen“).
- **Sichtbar wenn …:** Bedingungen auf Merkmale (Wert ist einer von … bzw. Zahl ab …), z. B. Kleiderstange nur „mit Kleiderstange“.
- **Oberfläche:** pulverbeschichtet (RAL), Holz/Dekor, verzinkt, Edelstahl, Chrom, Aluminium, Glas, Kunststoff, Gummi, Lochblech; Farbe fest oder aus einem Merkmal (`{korpus}`, `{farbe.korpus}`).
- **Merkmal anlegen** (Größen): z. B. „Breite“ mit Werten 800, 1000, 1200 – auf Wunsch gleich als Größe verknüpft. Artikelnummern, Preise und Regeln zwischen Merkmalen pflegt danach der Produkt-Assistent.

**Prüfen:** Live die aktuelle Ausführung; „Alle Ausführungen durchrechnen“ rechnet jede Kombination der Merkmale, die Maße oder Sichtbarkeit beeinflussen (Farben nicht), mit der echten Regel-Engine – negative Maße, Kreise, neue Überschneidungen. „Zeigen“ schaltet die betroffene Ausführung ein.

## 4. Entwurfsverlauf

Jeder gesicherte Stand liegt vollständig und unveränderlich in der Datenbank (`studio_versions`): angelegt, geklont, gesichert (mit Notiz), Zwischenstand (automatisch höchstens alle 15 Minuten bei Änderungen), KI, Code, wiederhergestellt, ins Produkt übernommen. Der Verlauf ist nach Tagen gruppiert und zeigt Person, Maße und geänderte Bauteile. Je Stand: **Ansehen** (in der 3D-Ansicht, nur lesen), **Vergleichen** (neue/geänderte/entfernte Bauteile, Größen, Außenmaße), **Wiederherstellen** – der aktuelle Arbeitsstand wird vorher gesichert, der alte Stand wird als neuer Stand übernommen. Arbeitet eine zweite Person weiter, wird der Arbeitsstand der ersten zuerst gesichert; gleichzeitige Änderungen werden erkannt (Revision) statt still überschrieben.

## 5. KI und Code

„KI & Code“ → **Prompt erstellen**: Wunsch eintragen (oder Schnellvorschlag anklicken), Prompt kopieren und in eine beliebige KI einfügen. Der Prompt enthält Antwortformat, Regeln, Bauteilarten, vorhandene Merkmale und das aktuelle Modell (`shared/studio-prompt.js`). **Antwort einfügen**: die vollständige Antwort einfügen → „Prüfen“ zeigt Fehler, Hinweise der KI, neue Merkmale und die Unterschiede → „Übernehmen“ (als Stand „KI“, ⌘Z möglich). **Code bearbeiten**: das Modell als JSON ansehen, kopieren, herunterladen, ändern oder ersetzen – gleiche Prüfung, Stand „Code“.

Antwortformat:

```json
{ "format": "konfigurator-studio", "version": 1,
  "model": { "type": "studio", "version": 1, "params": [ … ], "parts": [ … ] },
  "merkmale": [ … nur neue Merkmale … ], "hinweise": [ "…" ] }
```

Akzeptiert werden auch nur das Modell oder nur eine Bauteilliste. Neue Merkmale werden nur ergänzt, vorhandene nie überschrieben.

## 6. In ein Produkt übernehmen

„In Produkt übernehmen“ schreibt **immer einen Entwurf**:

- **Neues Produkt:** Merkmale, Größen, Bauteile und ein Grundartikel „auf Anfrage“ aus dem Studio; Artikelnummern und Preise danach im Assistenten.
- **Bestehendes Produkt, nur 3D-Modell:** Merkmale, Regeln, Artikel und Preise des Produkts bleiben; das bisherige Modell bleibt unter „Darstellung“ umschaltbar (`modelAlternatives`). Fehlen Merkmale, auf die sich das Studio-Modell stützt, wird es gemeldet.
- **Bestehendes Produkt, alles:** ersetzt den Entwurf vollständig; der veröffentlichte Stand bleibt unberührt.

Danach: „Kundenansicht“ (Entwurfsvorschau im echten Konfigurator) oder „Im Produkt-Assistenten öffnen“ → prüfen → veröffentlichen. Der Verlauf vermerkt die Übernahme.

## 7. Technik

| Teil | Datei |
|---|---|
| Modellformat, Rechenwerk, Prüfung, smarte Helfer | `shared/studio-model.js` |
| Bibliothek, smartes Einsetzen, Vorlagen, Nachbau Schrank/Spind | `shared/studio-library.js` |
| KI-Prompt, Antwort lesen, Unterschiede | `shared/studio-prompt.js` |
| 3D-Darstellung (Konfigurator und Editor) | `public/assets/js/builders/studio.js` (eingebunden in `builders/index.js`, Modellart `studio`) |
| Übersicht, Editor, 3D-Bedienung, Dialoge, Original | `public/assets/js/intern/studio*.js`, `public/assets/css/studio.css` |
| Schnittstellen | `server/api/studio.js` (`/api/intern/studio…`) |
| Dienst (einziger Ort für SQL) | `server/lib/data/studioService.js` |
| Datenbank | `supabase/migrations/0012_studio.sql`: `studio_projects`, `studio_versions` (unveränderlich, kein Leeren, Papierkorb, RLS) |
| Tests | `tests/studio-model.test.mjs`, `tests/studio-api.test.mjs` |

Rechte: Lesen alle Mitarbeitenden, Ändern mit Recht `produkte`. Nur Bereich Betriebseinrichtung. Produktprüfung (`modelIssues`) prüft Studio-Modelle mit demselben Rechenwerk; Veröffentlichen bleibt wie bisher an den Produkt-Assistenten gebunden.

Grenzen: Das Studio baut aus einfachen Formen (Quader/Platte, Stange/Rohr, Bügelgriff). Feinheiten der Baukästen (Lochung, Schlösser, Typenschild) gibt es im Studio-Nachbau nicht; das Original bleibt dafür erhalten. Die Erkennung aus GLB/Baukasten liefert einen Nachbau zum Weiterbearbeiten, keine Fertigungsdaten.

Lokal testen ohne die eigene Datenbank: Startkonfiguration `live-studio-test` in `.claude/launch.json` (eigene Datenbank unter `data/test-studio`, Zugangsschutz aus); Verwaltungskonto dafür mit `DATA_DIR=data/test-studio npm run admin -- --email … --datei …`.
