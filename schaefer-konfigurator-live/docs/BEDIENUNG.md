# Bedienung – SCHÄFER Konfigurator Live

## Inhalt

1. [Für Kunden](#1-für-kunden)
2. [Für den Vertrieb](#2-für-den-vertrieb)
3. [Für das Produktmanagement: neues Produkt anlegen](#3-für-das-produktmanagement-neues-produkt-anlegen)
4. [Für die Verwaltung](#4-für-die-verwaltung)
5. [Gemeinsam an einer Konfiguration arbeiten](#5-gemeinsam-an-einer-konfiguration-arbeiten)
6. [Darstellungsqualität (Standard, Hoch, Ultra)](#6-darstellungsqualität-standard-hoch-ultra)
9. [Zwei-Faktor-Anmeldung für Mitarbeiter](#9-zwei-faktor-anmeldung-für-mitarbeiter)
10. [Schneller arbeiten im Mitarbeiterbereich](#10-schneller-arbeiten-im-mitarbeiterbereich)
11. [Papierkorb – nichts geht verloren](#11-papierkorb--nichts-geht-verloren)
12. [Rack-Konfigurator (interner Bereich)](#12-rack-konfigurator-interner-bereich)
13. [Auf dem iPhone und anderen Telefonen](#13-auf-dem-iphone-und-anderen-telefonen)
14. [Überarbeitung 27.10.2026: Kundenweg, 3D-Bedienung, Produktpflege, KI](#14-überarbeitung-27102026-kundenweg-3d-bedienung-produktpflege-ki)
15. [Kundensicht 29.10.2026: Produktwelt, Preise, Anfrage-E-Mails](#15-kundensicht-29102026-produktwelt-preise-anfrage-e-mails)
18. [Kleiderspind: Kunden- und Vertriebsansicht, Sonderausführung, Spind per KI](#18-kleiderspind-kunden--und-vertriebsansicht-sonderausführung-spind-per-ki-26112026)

## 1. Für Kunden

- `konfig.hnbdev.de` öffnen – Kunden landen **direkt im Konfigurator**: mit dem Produkt aus dem Link (`?p=…`), sonst mit dem zuletzt geöffneten bzw. dem ersten Produkt der Übersicht. Ein anderes Produkt wählen sie über „Produkte“; die Übersicht zeigt je Kachel nur Bild, Name und Preis. Der Weg steht oben: 1 Produkt wählen → 2 Ausstattung zusammenstellen → 3 Zusammenfassung prüfen → 4 Unverbindlich anfragen. IT-Racks erscheinen dort als eigene Kachel, sobald der Rack-Bereich für den Besucher freigegeben ist.
- **3D-Ansicht:** Ziehen dreht zunächst um das Produkt. Mausrad oder Trackpad zoomen direkt zum Produktpunkt unter dem Zeiger; dieser Punkt bleibt an seiner Bildschirmposition und wird anschließend zum Drehpunkt. Rechte Maustaste oder Shift + Ziehen verschieben die Ansicht. Herauszoomen führt den Ausschnitt schrittweise und weich zum Produktzentrum zurück. Ein kleiner Zoomimpuls löst keine zusätzliche Kamerafahrt aus. Bewegungen werden einmal je Bildschirmbild verarbeitet und klingen kurz aus. Eigene Eingaben stoppen automatische Ansichtswechsel. Das Szenenmenü öffnet sich bei gleichbleibender Breite. Auf Touch-Geräten dreht waagrechtes Ziehen; senkrechtes Wischen lässt die Seite scrollen.
- Jede Option zeigt vorher, ob sie passt. Passt sie nicht, erklärt ein Dialog **warum** (z. B. „„4 Abteile“ gibt es laut Lieferprogramm nicht zusammen mit Abteilbreite „400 mm““) und welche Anpassung nötig wäre.
- **Ohne Konto**: „Unverbindlich anfragen“ – Name und E-Mail genügen.
- **Mit Konto** (oben rechts „Anmelden“ → „Kundenkonto anlegen“ oder Einladung der Ansprechperson): speichern, später weiterbearbeiten, an SCHÄFER senden, Nachrichten im **Kundenportal** (`/portal`).
- **Konto anlegen:** Passwort zweimal eingeben (die Seite zeigt sofort, ob beide gleich sind) → die E-Mail enthält einen **6-stelligen Code** → den Code direkt auf der Seite eingeben. Erst dann gibt es das Konto; man ist danach angemeldet und bleibt, wo man begonnen hat (die Auswahl im Konfigurator bleibt erhalten). Seite inzwischen geschlossen? Unter „Anmelden“ → **„Code aus E-Mail eingeben“**. Keine E-Mail? Spam-Ordner prüfen oder „Erneut senden“ – es gilt immer nur der neueste Code (24 Stunden).
- **E-Mails enthalten keine Links** (seit 20.10.2026): Firmen-Mailsysteme wie Microsoft 365 schreiben Links um oder sortieren solche E-Mails aus. Jede E-Mail nennt nur die Seite als Text (z. B. konfig.hnbdev.de/portal) und – wo nötig – den Code. Ein Code gilt nur zusammen mit der E-Mail-Adresse; nach 5 falschen Eingaben ist er verbraucht (dann neu anfordern).
- **Passwort vergessen?** Beim Anmelden auf „Passwort vergessen?“ klicken, E-Mail-Adresse eingeben → im selben Fenster den Code aus der E-Mail (gilt 1 Stunde) und das neue Passwort zweimal eingeben. Nach jeder Passwortänderung kommt zur Sicherheit eine kurze Bestätigung per E-Mail.
- Vom Vertrieb freigegebene Konfigurationen erscheinen im Portal mit „von … freigegeben“.

## 2. Für den Vertrieb

1. Konto beantragen: `/intern` → „Konto beantragen“ (dienstliche E-Mail, Passwort zweimal) → Code aus der Bestätigungs-E-Mail auf der Seite eingeben. Die Verwaltung wird benachrichtigt; nach der Freischaltung kommt eine E-Mail, dann anmelden. Passwort vergessen? „Passwort vergessen?“ unter dem Passwortfeld. Mit Zwei-Faktor folgt nach dem Passwort der Code aus der Authenticator-App (siehe [Abschnitt 9](#9-zwei-faktor-anmeldung-für-mitarbeiter)).
2. **Kunden** → „Neuer Kunde“ (Firma, Ansprechperson, E-Mail).
3. **Konfiguration erstellen**: „Neue Konfiguration“ öffnet den Konfigurator; oben rechts „Speichern“ → Kunde wählen.
4. **An Kunden senden**: Konfiguration öffnen → „An Kunden senden“. Hat der Kunde noch kein Konto, entsteht ein **Einladungscode** (6 Ziffern, 14 Tage, einmalig) und der Server schickt ihn dem Kunden per E-Mail. Der Kunde öffnet das Kundenportal, wählt „Code aus E-Mail eingeben“ und legt mit E-Mail-Adresse und Code sein Passwort fest. Der Code wird Ihnen zusätzlich angezeigt (zum Weitergeben, z. B. am Telefon, falls die E-Mail nicht ankommt). Registriert sich ein angelegter Kunde selbst mit derselben E-Mail, wird sein bestehendes Kundenkonto aktiviert – kein Doppel.
5. **Eingang**: neue Anfragen ohne Konto und selbst registrierte Kunden. „Übernehmen“ macht Sie zur Ansprechperson.
6. **Status** setzen (In Prüfung, Rückfrage, Angebot erstellt …). Ab „Angebot erstellt“ ist die Konfiguration festgeschrieben; Änderungen über „Kopie“.
7. Nachrichten an den Kunden oder **interne Notizen** (sieht der Kunde nie).
8. Export: Excel-Stückliste, SAP-CSV, JSON.

## 3. Für das Produktmanagement: neues Produkt anlegen

**Produkte** → „Neues Produkt“ → Name eingeben → Startpunkt wählen (empfohlen: *Spind (Baukasten)* oder *Eigenes 3D-Modell (GLB)*) → „Als Entwurf speichern“. Erst dieser Klick legt das Produkt an und öffnet den Assistenten.

Der Assistent hat sechs Schritte. Links steht an jedem Schritt, wie viele Punkte noch offen sind (rot = muss behoben werden). Änderungen bleiben zunächst ungespeichert, auch beim Wechsel zwischen Schritten und bei der Stichprobe. Mit **„Als Entwurf speichern“** sichern Sie den aktuellen Stand. Bearbeitet jemand anderes gleichzeitig, wird nichts überschrieben, sondern ein Hinweis angezeigt.

**Bearbeitung verlassen:** Bei ungespeicherten Änderungen erscheint innerhalb des Mitarbeiterbereichs **„Entwurf speichern?“**. **Ja** speichert und verlässt die Bearbeitung nach erfolgreicher Bestätigung; **Nein** verwirft die ungespeicherten Änderungen. Ein bereits gespeicherter Entwurf bleibt bei Nein erhalten. Schließen Sie die Rückfrage über das Kreuz oder Escape, bleiben Sie im Editor. Beim direkten Schließen oder Neuladen des Browser-Tabs erscheint die eigene Warnung des Browsers; dabei wird nicht automatisch gespeichert.

**Entwurf löschen:** Links im Assistenten **„Entwurf löschen“** wählen und bestätigen. Bei einem bereits veröffentlichten Produkt wird nur der Entwurf entfernt und die veröffentlichte Version wieder geladen. Bei einem noch nie veröffentlichten Produkt wird das Produkt samt Entwurf entfernt und im Papierkorb gesichert; hochgeladene Medien bleiben erhalten. Verweisen gespeicherte Vorgänge oder Endproduktnummern darauf, wird das Löschen verhindert – dann das Produkt archivieren.

**Veröffentlichen und Vorschau:** Zuerst ausdrücklich als Entwurf speichern. Die Stichprobe prüft auch ungespeicherte Eingaben. Im Schritt „Darstellung“ zeigt die **Kundenansicht** den aktuellen, auch ungespeicherten Entwurf mit der echten Konfigurator-Bühne und ihren originalen Animationsbuttons. Dabei wird nichts gespeichert. Der separate Link **„Gespeicherten Stand ansehen“** öffnet weiterhin den gespeicherten Produktstand. Das Laden einer früheren Version zur Bearbeitung speichert ebenfalls noch nichts.

| Schritt | Was tun | Typische Hinweise |
|---|---|---|
| 1 Grunddaten | Name, Kurzbeschreibung, Beschreibung, Kennwerte, Produktbilder | „Eine kurze Beschreibung hilft …“ |
| 2 3D-Darstellung | *Baukasten*: Einstellgrößen fest oder „aus Auswahl“ (Knopf „Aus Merkmalsnamen vorschlagen“). *GLB*: Datei hochladen → wird geprüft und optimiert (Bericht mit Größe, Maßen, Texturen) → Bauteile ein-/ausblenden, Farben auf Materialien, Türen/Schubladen als Bewegungen. Live-Vorschau rechts. | „Bauteil … fehlt im Modell“ nach Austausch der Datei |
| 3 Auswahlmöglichkeiten | Kategorien, Merkmale (z. B. Abteilbreite) mit Werten. Die Kurzbezeichnung entsteht automatisch und bleibt fest. Farbfelder: Name mit „RAL 7035“ → ID 7035. | „… hat nur einen Wert“ |
| 4 Regeln & Begründungen | „Wenn Abteile ist 4, dann Abteilbreite nur 300 mm“ + **Begründung für Kunden (Pflicht)**. | „Regel 1 hat keine Begründung“, „… ist unvollständig“ |
| 5 Artikel & Preise | Merkmale wählen, die die Artikelnummer bestimmen → **„Zeilen für alle Kombinationen erzeugen“** (mit Muster wie `KS-{abteile.code}{abteilbreite.code}` und Startpreis) → nicht lieferbare Zeilen löschen. Alternativ „Aus Excel einfügen“, „Preise gesammelt setzen“. Aufpreise für Zubehör. | „Es ist noch keine Artikelnummer hinterlegt“ |
| 6 Prüfen & Veröffentlichen | Befundliste mit „Beheben“, Stichprobe (500 zufällige Auswahlen), Vorlagen, Vorschau im Konfigurator, **Jetzt veröffentlichen**, Versionen, offline/archivieren | – |

**GLB ausrichten:** Nach dem Upload unter **„Modellinformationen & Ausrichtung“** → „Welche Modellachse zeigt nach oben?“ die Hochachse der Quelldatei wählen, z. B. **+Z** für ein Modell mit Z als Hochachse. Auch negative Achsen sind möglich. Anschließend bei Bedarf zusätzliche Drehungen um X, Y und Z in Grad eingeben; sie werden in dieser Reihenfolge nach der Hochachsenausrichtung angewendet. Die Vorschau aktualisiert sich automatisch. Die Maße im Optimierungsbericht beschreiben weiterhin die Quelldatei.

**Texturen am GLB:** Unter „Farben und Texturen auf Materialien“ eine Textur zuordnen. Bei Modellen ohne nutzbare Texturkoordinaten erzeugt die Darstellung automatisch eine Projektion pro Fläche. Unter **Texturausrichtung** lässt sich eine feste Projektion (Vorderseite XY, Oberseite XZ oder Seite YZ), Drehung in Grad, waagerechte/senkrechte Kachelung und Versatz einstellen. Diese Werte gelten nur für die jeweilige Produktzuordnung; das Texturbild in der Bibliothek bleibt unverändert.

**Direkt in der Vorschau auswählen:** Zunächst von „Ansehen“ auf **„Bearbeiten“** wechseln. Aktionen wie „In Vorschau auswählen“ öffnen diesen Modus auch automatisch. Mit dem Mausrad bzw. zwei Fingern zoomen, durch Ziehen drehen. „Material auswählen“ aktivieren und eine Fläche anklicken, um die Farb-/Texturzuordnung für dieses einzelne Teil zu öffnen. Unter „Gilt für“ lässt sich der Bereich bei Bedarf auf eine Baugruppe oder alle Teile mit diesem Material erweitern.

Mit **„Bauteile auswählen“** einzelne Körper anklicken. Auch wenn mehrere Teile „Volumenkörper 1“ heißen, markiert ein Klick nur den getroffenen Körper. Die Zuordnung verwendet dessen eindeutige Position im CAD-Modellbaum, nicht seinen Namen. Beschriftungen zeigen den Hierarchiepfad und eine Positionsnummer. **„Baugruppe auswählen“** aktiviert die Gruppenauswahl: eine Fläche anklicken, anschließend die gewünschte übergeordnete Baugruppe aus den angezeigten Modellbaum-Einträgen wählen. Alle enthaltenen Teile werden markiert. Gibt es keine CAD-Baugruppe, wird dies angezeigt.

Mehrere Körper oder Baugruppen auswählen und **„Auswahl als Regel übernehmen“** anklicken, um eine gemeinsame Sichtbarkeitsregel anzulegen. Bei bestehenden Regeln öffnet „Bauteile in Vorschau auswählen“ die bisherige Auswahl; Teile können einzeln hinzugefügt oder abgewählt werden. Übernehmen ersetzt dann die Teileauswahl dieser Regel, ihre Bedingung bleibt erhalten. Alternativ mehrere Einträge in der Bauteilliste markieren. Eine gemeinsame Regel gilt innerhalb derselben GLB-Datei; weitere Dateien einer Montage werden getrennt zugeordnet. Die Änderungen anschließend mit „Als Entwurf speichern“ sichern. Bereits vorhandene Namenszuordnungen bleiben bis zur bewussten Bearbeitung erhalten. Bei Ersatz einer GLB-Datei die Zuordnungen prüfen, da sich deren Modellbaum ändern kann.


**Darstellungsart wechseln:** Ein Wechsel zwischen Baukasten, eigenem GLB-Modell, Bildern und „Ohne Darstellung“ erhält die bisherige Konfiguration jeder Art. Beim Zurückwechseln werden Upload, Ausrichtung, Materialien, Bewegungen und andere Zuordnungen wiederhergestellt. Die Einstellungen bleiben nach Speichern und Neuladen erhalten.

**Aufgeräumte Modellpflege:** Zuerst zwischen „Dateien & Montage“, „Baugruppen“ und „Animationen & Buttons“ wählen. Unter **„Weitere Einstellungen“** liegen Farben/Texturen, Maße/Anordnung und Sichtbarkeit. Dateiaustausch, Optimierungsbericht/Ausrichtung, zusätzliche GLB-Dateien/Montage sowie „Gezielt mit KI ändern“ werden erst auf Wunsch aufgeklappt. Einzelne Gruppen, Bewegungen, Clips und Oberflächen sind ebenfalls einzeln aufklappbar; ihre Eingabefelder entstehen erst dabei. Lange Tabellen scrollen in ihrer eigenen Fläche.

**Geführte Produktpflege:** Die sechs Schritte und „Als Entwurf speichern“ bleiben gut erreichbar. Prüfpunkte lassen sich pro Schritt öffnen. Marke, Nummerierung und Kennwerte stehen unter „Weitere Produktdetails“. Bei Auswahlmerkmalen erscheinen zunächst Namen und Voreinstellung; **„Codes & weitere Eigenschaften“** blendet die technischen Spalten ein. Kategorien werden separat verwaltet. Beim Ein-/Ausblenden bleiben Eingaben und geöffnete Merkmale erhalten. Der Mitarbeiterbereich ist bewusst dunkel, die echte Produktvorschau und der Kundenkonfigurator bleiben hell.

**Bewegliche Baugruppe erstellen:** In der Vorschau „Bauteile auswählen“ wählen, z. B. Türblatt und Schloss anklicken und **„Als Baugruppe zusammenfassen“** wählen. Namen vergeben. Unter „Baugruppen“ lassen sich weitere Teile zuordnen und Untergruppen anlegen. Für eine unabhängig bewegliche Klinke eine zweite Gruppe anlegen und als deren übergeordnete Gruppe die Tür wählen. Jedes Teil nur einmal zuordnen. Bereits vorhandene CAD-Baugruppen und die Montage mehrerer Dateien bleiben verfügbar.

**Bewegung und Öffnen-Button:** Bei der Baugruppe **„Bewegung hinzufügen“** oder direkt **„Animationsbutton hinzufügen“** wählen. Ein neuer Button legt bei Bedarf eine Türbewegung mit 90° an; Achse und Scharnierpunkt anschließend passend zum Modell einstellen. Mit „Bezugspunkt / Scharnier“ folgt die Gruppe auch parametrischen CAD-Versätzen; der Drehpunkt gilt dann relativ zu diesem Bezug (am Scharnier meist [0,0,0]), sonst relativ zum GLB-Dateiursprung in physischen Millimetern. Der Button sitzt zunächst automatisch an der Vorderseite seines Ziels. Unter „Animationen & Buttons“ Position in Millimetern eingeben oder **„Position in Vorschau anklicken“** wählen und eine Fläche des Ziels anklicken. Er folgt beim Öffnen der gesamten Baugruppe. Eine Unterbewegung kann mit „Im Animationsmenü anzeigen → Nein“ aus dem Menü genommen und weiterhin durch einen Button bedient werden.

**Gezielte KI-Korrektur:** Unter „Gezielt mit KI ändern“ den Abschnitt, z. B. „Animationen & Buttons“, öffnen. Prompt kopieren, von der KI nur diesen Abschnitt ändern lassen, Antwort einfügen, **„Abschnitt prüfen“** und **„Geprüften Abschnitt übernehmen“** wählen. Andere Produktbereiche bleiben erhalten. Änderungen anschließend ausdrücklich als Entwurf speichern. Ausführliches Format: [KI-Import](KI-IMPORT.md).

**GLB-Maße und Farben:** Unter „Außenmaße“ Breite, Höhe und Tiefe in Millimetern fest vorgeben oder „aus Auswahl“ mit einem Merkmal bzw. einem Zahlenattribut verbinden. Ein leeres Feld lässt das Originalmaß bestehen. Die gesamte Geometrie wird nach Ausrichtung und Vervielfältigung gestreckt, einschließlich Materialstärken und Abständen. Farben lassen sich als feste RAL-Farbe oder aus einem Merkmal zuordnen; ohne Zuordnung bleibt die Originalfarbe erhalten.

**Bauteile vervielfältigen:** Ein eindeutig benanntes Bauteil wählen, Anzahl und Abstand in Millimetern festlegen oder mit Merkmalen verbinden und die Rasterachse auswählen. Die Anzahl enthält das Original: 1 erzeugt keine Kopie, 0 blendet es aus, maximal 100 sind erlaubt. Beispiel Fachböden: Bauteil „Boden“, Anzahl aus „Fachböden“, Achse Y, Abstand 300 mm. Das Raster verwendet die Achsen des übergeordneten Bauteils vor Ausrichtung und Außenmaßanpassung. Farb-, Sichtbarkeits- und selbst definierte Bewegungszuordnungen gelten auch für die Kopien. Übergeordnete und untergeordnete Bauteile dürfen nicht gleichzeitig vervielfältigt werden; Bauteile mit Skelettanimation müssen im 3D-Programm vervielfältigt werden.

**Mehrere GLB-Dateien als Baugruppe:** Unter „GLB-Bauteile & Varianten“ mehrere Dateien gemeinsam auswählen oder einzeln Bauteile anlegen. Jede Datei wird separat geprüft und optimiert. Über „Vorhandene GLB-Datei wählen“ können Sie Dateien aus der Medienbibliothek erneut verwenden. Das Grundmodell ist optional: Gehäuse, Türen, Unterbau und Zubehör lassen sich auch vollständig aus der Bauteilliste zusammensetzen. Beim Abbruch einer Uploadserie bleiben bereits erfolgreich zugeordnete Dateien erhalten.

- **Varianten:** Dateien, die sich gegenseitig ersetzen sollen, bekommen dieselbe Variantengruppe, beispielsweise „Tür“. Je Datei Bedingungen ergänzen, etwa „Lochung = rund“ bzw. „Lochung = eckig“. Alle Bedingungen einer Datei müssen passen. Die Freigabeprüfung verhindert überlappende Bedingungen innerhalb einer Variantengruppe. Passt keine Variante, wird keine dieser Dateien eingesetzt; ein vorhandenes Originalteil bleibt sichtbar.
- **Zusätzliche Teile:** Variantengruppe leer lassen, beispielsweise für Haken, Böden oder Zubehör. Eine optionale Artikel-/Teilproduktposition verbindet die Darstellung mit einer Stücklistenposition: Die Datei erscheint nur, wenn die Position in dieser Konfiguration tatsächlich vorhanden ist. Artikelnummern und Preise werden weiterhin unter „Artikel & Preise“ gepflegt.
- **Montageziel:** Produktursprung, Grundmodell oder ein anderes GLB-Bauteil wählen. Ein Teil erscheint nur, wenn auch sein Montageziel vorhanden ist. Kreisförmige Verknüpfungen sind unzulässig.
- **Verbindungspunkte:** In CAD/Blender eindeutig benannte Leerobjekte oder Bauteile vorbereiten und als Zielpunkt und eigenen Verbindungspunkt auswählen. Beide Punkte werden samt Ausrichtung verbunden. Montagepunkte müssen eindeutig bleiben und dürfen nicht innerhalb eines Bauteilrasters vervielfältigt werden. Ohne eigenen Punkt dient wahlweise der originale Dateiursprung oder die untere Mitte des ausgerichteten Modells als Bezug.
- **Versatz und Drehung:** X/Y/Z-Versatz in Millimetern und Montagedrehungen in Grad gelten relativ zu den Achsen des Zielpunkts. Der Montageskalierungsfaktor 1 erhält die Größe; der Dateimaßstab regelt separat die Umrechnung der GLB-Einheiten (z. B. 0,001 für Millimeterdateien). Ein angebautes Teil folgt Bewegungen seines Montageziels.
- **Originalteile ersetzen:** Wenn das Grundmodell bereits eine Standardtür enthält, deren Namen unter „Originalbauteil am Montageziel ausblenden“ auswählen. Der Ziel-Verbindungspunkt muss außerhalb dieses ausgeblendeten Bauteils liegen, beispielsweise ein separates Leerobjekt am Scharnier. Ohne aktive Variante bleibt die Originaltür sichtbar.

Beispiel: Grundmodell „Gehäuse“ mit Verbindungspunkt „Türanschluss“. Die Dateien „Tür_rund.glb“ und „Tür_eckig.glb“ erhalten die Gruppe „Tür“, passende Lochungsbedingungen, Montageziel „Grundmodell“, Zielpunkt „Türanschluss“ und jeweils den eigenen Punkt „Scharnier“. Für einen Unterbau entsprechend eine zweite Variantengruppe anlegen. Zubehör mit leerer Gruppe und eigener Bedingung an Gehäuse oder Unterbau montieren. Jede Datei behält ihre eigenen Farb-, Maß-, Bewegungs- und Vervielfältigungseinstellungen. Die fertige Baugruppe wird als Ganzes zentriert und auf den Boden gestellt; die Montageabstände der Teile bleiben dabei erhalten. Maximal 40 GLB-Bauteile je Produkt.

**Archivierte Produkte zurückholen:** Produkt öffnen → „Prüfen & Veröffentlichen“ → „Aus dem Archiv holen“. Die Aktion steht Produktmanagement und Verwaltung zur Verfügung. Das Produkt wird wieder bearbeitbar und bleibt offline. Erst eine ausdrückliche Freigabe macht es wieder für Kunden sichtbar.

**Produkt mit KI und eigenem GLB:** **Produkte → „Mit KI importieren“** → GLB hochladen oder aus vorhandenen Modellen auswählen → modellbezogenen Prompt kopieren → denselben Prompt zusammen mit GLB/CAD und Fachvorgaben an die KI geben. Die KI liefert ausschließlich Text/JSON. Antwort einfügen oder als Datei auswählen → **Prüfen** → **Als Entwurf anlegen**. Die Website verbindet die Regeln über geprüfte Dateiidentität und Bauteilreferenzen mit Ihrem GLB. Möglich sind Maßänderungen einzelner Teile, Farben, Sichtbarkeit, Kopien und Tür-/Schubladenbewegungen. Neue Formen benötigen zusätzliche GLBs; verschmolzene Teile müssen vorab getrennt werden. Im Entwurf die Prüffälle und Mechanik kontrollieren. Alternativ bietet der Ablaufwähler weiterhin vollständige KI-Pakete und bestehende Baukästen an. [Anleitung](KI-IMPORT.md).

Nicht lieferbare Kombinationen müssen nicht als Regel angelegt werden: Fehlt eine Zeile in der Artikeltabelle, erklärt der Konfigurator Kunden automatisch, welche Auswahl nicht zusammenpasst. Regeln braucht es, wenn der Grund genauer erklärt oder eine Auswahl automatisch gesetzt werden soll.

## 4. Für die Verwaltung

**Farben & Texturen** öffnet die zentrale Oberflächenbibliothek. Die bekannten RAL-Farben und Holzarten sind bereits vorhanden. Über **Neu anlegen** eigene Farben oder Texturen ergänzen, über **Bearbeiten** Namen und Werte ändern. Kennungen bleiben fest, damit Produktzuordnungen erhalten bleiben.

- **Farben:** Rot, Grün und Blau jeweils von 0 bis 255; bei Bedarf „Metallische Oberfläche“ aktivieren. Die Liste zeigt RGB, Hexwert und ein Farbmuster.
- **Texturen:** Holzmaserung mit Grund- und Maserungsfarbe (RGB), Jahresringen, Poren, Holzstrahlen, Verzug und Rauheit einstellen. Alternativ ein eigenes Texturbild (JPG, PNG oder WebP) hochladen und Kachelung sowie Rauheit festlegen. Die Holzvorschau ist schematisch, die genaue Maserung erscheint am 3D-Modell.
- **Verwenden:** Im Produkt-Assistenten bei festen Farbparametern eine Farbe oder Textur wählen. Bei GLB-Modellen unter „Farben auf Materialien“ direkt eine Oberfläche oder ein Merkmal zuordnen; dessen Wert kann die Kennung der Oberfläche enthalten.
- **Löschen:** Entfernt den Eintrag aus der Auswahl. Bestehende Produkte behalten ihre Darstellung. Mit „Gelöschte zeigen“ und „Wieder aktivieren“ rückgängig machen. Änderungen an aktiven Oberflächen gelten nach erneutem Laden auch für bestehende Produkte und werden protokolliert. Gleichzeitige Änderungen werden nicht überschrieben.


- **Team & Freischaltung**: Reiter „Team“ (alle Konten), „Freischaltung“ (wartende Anfragen, mit Zahl) und „Rollen & Bereiche“. Unter „Freischaltung“ erscheinen nur Anfragen mit bestätigter E-Mail-Adresse; die Verwaltung bekommt zu jeder eine E-Mail. Anfragen prüfen (ist die Person bei SCHÄFER? dienstliche E-Mail?), Rolle und **Bereich** wählen, freischalten – die Person erhält dann automatisch eine E-Mail. Sperren beendet alle Sitzungen sofort. Vergessene Passwörter setzt jede Person selbst über „Passwort vergessen?“ zurück; das Schlüssel-Symbol schickt zusätzlich einen Code zum Passwort-Neusetzen per E-Mail (2 Tage gültig; Eingabe unter „Code aus E-Mail eingeben“). Spalte **Bereich** legt fest, für welchen Konfigurator die Person arbeitet: **Betriebseinrichtungen**, **IT Systems** oder **beide Konfiguratoren**. Wer nur einen Bereich hat, sieht nur dessen Produkte und Konfigurationen und wird beim Aufruf des anderen Mitarbeiterbereichs automatisch umgeleitet; die Änderung wirkt sofort. Die Verwaltung hat immer beide. Spalte **2FA** zeigt, wer die Zwei-Faktor-Anmeldung eingerichtet hat; **„2FA zurücksetzen“** hilft bei verlorenem Handy (vorher per Rückruf sicherstellen, dass die Anfrage echt ist – die Person wird abgemeldet, der Vorgang protokolliert).
- **Zugangscodes**: „Code erstellen“ → für wen, Zugangsdauer (Standard 1 Stunde), einlösbar innerhalb von, Anzahl. Code oder Link sofort kopieren bzw. per E-Mail öffnen – er wird nur dieses eine Mal angezeigt. Die Person öffnet den Link und klickt „Vorschau starten“; unten links sieht sie die Restzeit. In der Liste sehen Sie, wann, von welcher Adresse und mit welchem Gerät eingelöst wurde. „Zugang beenden“/„Widerrufen“ sperrt sofort. „Neuer Code“ erstellt einen weiteren Code für dieselbe Person.
- **Zugänge mit Entwicklerpasswort** (auf derselben Seite): Wer in den letzten 30 Tagen das Entwicklerpasswort eingegeben hat – Zeitpunkt, Netzadresse, Gerät, gültig bis – sowie Fehlversuche. Ein Browser bleibt nach der Eingabe **3 Tage** drin, dann wird das Passwort erneut abgefragt. Bei unbekannten Einträgen das Passwort in Vercel ändern und `ZUGANG_SCHLUESSEL` neu setzen (beendet alle Zugänge sofort).
- **Konten aus Zugangscodes** (Reiter „Konten“ auf derselben Seite; weitere Reiter: „Entwicklerpasswort“ und „Verlauf“): Wer sich während der Vorschau als Kunde registriert oder ein Mitarbeiterkonto beantragt, erscheint hier – öffnen, sperren/entsperren, Code zum Passwort-Neusetzen senden oder endgültig löschen. In Kunden- und Teamlisten sind diese Konten mit „über Zugangscode“ markiert.
- **Kunden** → Betreuung neu zuordnen; Kunde endgültig löschen (Konfigurationen bleiben ohne Kundenbezug erhalten).
- **Team** → Konten auch endgültig löschen (betreute Kunden landen im Eingang); zum vorübergehenden Ausschließen besser sperren.
- **Protokoll**: Anmeldungen, Fehlversuche, Freigaben, Veröffentlichungen, Wiederherstellungen.
- **Papierkorb**: alles, was gelöscht wurde – mit einem Klick wiederherstellen (siehe Abschnitt 11).

## 5. Gemeinsam an einer Konfiguration arbeiten

- Vertrieb und Kunde sehen **denselben Stand**. Wer speichert, erzeugt eine neue Revision; der Verlauf zeigt, wer was geändert hat („Abteilbreite: 300 mm → 400 mm“).
- Hat die andere Seite inzwischen gespeichert, erscheint „Inzwischen geändert“ mit zwei Wegen: **Neuen Stand laden** oder **Als Kopie speichern**. Der fremde Stand wird nicht überschrieben; lokale Änderungen können als Kopie gesichert werden.
- Der Kunde kann ändern, solange der Status „In Arbeit“ oder „Rückfrage“ ist; der Vertrieb zusätzlich bei „Angefragt“ und „In Prüfung“.

## 6. Darstellungsqualität (Standard, Hoch, Ultra)

Im Menü des Konfigurators → „Darstellungsqualität“:

| Stufe | Pixeldichte | Schatten | Glättung | GLB-Modelle |
|---|---|---|---|---|
| Standard | 1-fach | 1024 px | 4 Durchläufe | Web-Variante (Texturen ≤ 2048 px) |
| Hoch | bis 1,5-fach live, 2-fach im Standbild | 2048 px | 12 | Web-Variante |
| Ultra | bis 2-fach live, **3-fach im Standbild** | 4096 px | 32 | **Ultra-Variante** (Texturen ≤ 4096 px, anisotrope Filterung maximal) |

Die Geometrie ist in allen Stufen identisch und exakt (keine Rundung, keine Vereinfachung).


## 7. Vorlagen, Stückzahlen und lokale Entwürfe (17.10.2026)

- Vorlagen stehen als aufrechte Produktkarten nebeneinander. Auf schmalen Flächen seitlich wischen oder mit Tab zur nächsten Karte gehen. Bild, Ausstattung und Preis beziehen sich auf dieselbe vollständige Werksvorlage; die Übernahme ersetzt die Produktauswahl.
- Der Seitenauftakt blendet den geladenen Inhalt kurz gestaffelt ein; das fertige 3D-Bild erhält einen eigenen sanften Übergang. Bei reduzierter Bewegung bleibt die Darstellung unmittelbar.
- Die Kopfzeile zeigt den Preis je Stück. Änderungen zählen kurz vom sichtbaren zum neuen Betrag; schnelle Folgeänderungen übernehmen den aktuellen Zählerstand. Der Endpreis ist für assistive Technik sofort verfügbar, und Angebote verwenden immer den exakten berechneten Betrag. Die Abschlussübersicht zeigt eine bearbeitbare Stückzahl und den Gesamtpreis für diese Menge. Stückliste, Vollbild-Zusammenfassung, JSON und PDF verwenden dieselben Angebotsdaten.
- Im Mitarbeiter-Speicherdialog geänderte Bezeichnung und Menge werden in die laufende Konfiguration übernommen. „Änderungen speichern“ bedeutet, dass die angezeigte Auswahl vom gespeicherten Vorgang abweicht.
- Lokale Änderungen werden zusätzlich im Browser gesichert, auch unmittelbar vor dem Verlassen. Beim Neuladen desselben Vorgangs werden sie wiederhergestellt, sofern seine Serverrevision unverändert und der Vorgang bearbeitbar ist.
- Bei inzwischen geändertem oder gesperrtem Vorgang bleibt der Serverstand sichtbar. Ein dauerhafter Hinweis bietet den lokalen Entwurf als neue Konfiguration an; der bestehende Vorgang wird dabei nicht überschrieben. Das ist keine Sicherung außerhalb dieses Browsers. Ist Browser-Speicher gesperrt oder voll, die Auswahl über Teilen/JSON sichern; die Anwendung zeigt eine Warnung.

## 8. Upload und konkrete Fehlerbehebung (17.10.2026)

Genau eine Datei im passenden Bild-/Modellbereich auswählen oder ablegen. Ein Bild gehört in Grunddaten, ein GLB in 3D-Darstellung. Während Übertragung und Verarbeitung zeigt der Bereich den Fortschritt; „Abbrechen“ erhält die bisherige Darstellung. Ein Abbruch kann eine bereits auf dem Server fertig verarbeitete Datei nicht rückwirkend löschen, übernimmt sie aber nicht automatisch in das Produkt.

Der Produkteditor speichert nur nach ausdrücklichem Klick. Eingaben während eines laufenden Speichervorgangs bleiben als weitere ungespeicherte Änderungen erhalten. Ungültige Zahlen werden markiert und nicht stillschweigend durch den alten Wert ersetzt. Bei Fehlern bleibt „Nicht gespeichert“ mit Hinweis und „Erneut als Entwurf speichern“ sichtbar. Es gibt keinen automatischen Wiederholungsversuch. Bei fremder Produktrevision den eigenen Stand zunächst als Datei sichern, dann den neuen Stand laden. Hochgeladene Dateien werden separat in der Medienbibliothek abgelegt; ihre Zuordnung zum Produkt muss als Entwurf gespeichert werden.

| Fehlercode | Bedeutung und nächster Schritt |
|---|---|
| `modell_defekt` | Dateiaufbau/GLB-Prüfung fehlgeschlagen. Den konkreten Befund korrigieren und als GLB mit eingebetteten Bildern neu exportieren. |
| `modell_dekodieren` | Geometrie oder Textur kann nicht gelesen werden. Im 3D-Programm prüfen; testweise ohne Draco/Meshopt exportieren. |
| `modell_werkzeuge` | Server-Werkzeuge/Decoder konnten nicht geladen werden. Später erneut versuchen; Entwicklungsteam prüft Serverinstallation und Vercel-Paket. Kein Nachweis einer defekten Datei. |
| `modell_verarbeitung` | Unerwarteter Serverfehler bei der Optimierung. Uhrzeit, Code und angezeigte Referenz an das Entwicklungsteam geben. |
| `datei_zuordnung`, `dateityp`, `leer`, `zu_gross` | Passenden Uploadbereich und erlaubten Typ wählen; Datei gegebenenfalls erneut exportieren/verkleinern. |
| `zeitueberschreitung`, `upload_zeit`, `verbindung`, `upload_verbindung` | Verbindung bzw. aktuellen Medien-/Vorgangsstand prüfen. Eine fehlende Antwort beweist nicht, dass der Server nichts gespeichert hat; vor Wiederholen den aktuellen Stand laden. |
| `antwort_unlesbar` | Keine lesbare Serverbestätigung. Vor Wiederholen prüfen, ob die Aktion bereits übernommen wurde. |
| `modell_aufbau` | Die Bühne zeigt noch die vorige Auswahl. Verbindung prüfen und „3D-Ansicht erneut laden“ wählen. |
| `grafik_kontext` | Browser hat die Grafikausgabe beendet. Automatische Wiederherstellung abwarten oder die 3D-Ansicht neu starten; bei Wiederholung Browser/Hardwarebeschleunigung prüfen. |

Dialoge behalten den Tastaturfokus. Escape schließt die aktive Überlagerung, Tab bleibt im Dialog und der Fokus kehrt anschließend zur auslösenden Schaltfläche zurück. In offenen Dialogen verändern 3D-Tastenkürzel keine Auswahl im Hintergrund.

## 9. Zwei-Faktor-Anmeldung für Mitarbeiter

Zusätzlich zum Passwort fragt die Anmeldung einen 6-stelligen Code aus einer Authenticator-App ab (Microsoft Authenticator, Google Authenticator, 1Password …). Wer nur das Passwort kennt, kommt nicht hinein.

- **Einrichten:** Im Mitarbeiterbereich unten links „Zwei-Faktor“ → „Jetzt einrichten“ → QR-Code mit der App scannen (geht das nicht: „QR-Code lässt sich nicht scannen?“ zeigt den Schlüssel zum Abtippen) → angezeigten Code eingeben. Ist Zwei-Faktor für Ihre Rolle Pflicht, erscheint dieser Schritt direkt nach dem Passwort.
- **Wiederherstellungscodes:** Nach der Einrichtung zeigt der Mitarbeiterbereich 10 Codes – **nur dieses eine Mal**. Kopieren oder als Datei sichern und an einem sicheren Ort ablegen (Passwortmanager). Jeder Code ersetzt einmal die App. Unter „Zwei-Faktor“ sehen Sie, wie viele noch übrig sind, und erzeugen mit einem aktuellen App-Code neue (die alten werden ungültig).
- **Anmelden:** E-Mail und Passwort → Code aus der App (wechselt alle 30 Sekunden, jeder gilt nur einmal). Kein Handy zur Hand: „Wiederherstellungscode verwenden“.
- **Neues oder verlorenes Handy:** Mit einem Wiederherstellungscode anmelden, dann „Zwei-Faktor“ → abschalten und neu einrichten. Ist Zwei-Faktor Pflicht oder sind keine Codes mehr da: die Verwaltung setzt die Zwei-Faktor-Anmeldung unter *Team* zurück; danach neu einrichten.
- **Zu viele falsche Codes:** Nach 6 Fehlversuchen ist die Anmeldung 15 Minuten gesperrt. Häufigste Ursache: falsche Uhrzeit am Handy – automatische Uhrzeit einschalten.

Für die Einrichtung auf dem Server (Vercel): `TOTP_SCHLUESSEL` (mindestens 32 Zeichen, z. B. `openssl rand -base64 48`) setzen; Pflicht für Rollen mit `ZWEI_FAKTOR_PFLICHT=admin` (kommagetrennt, oder `alle`). Details: `docs/SICHERHEIT.md` Abschnitt 4.

## 10. Schneller arbeiten im Mitarbeiterbereich

- **Was ist zu tun** (Startseite): Der Mitarbeiterbereich sucht selbst nach Offenem und zeigt es dringend zuerst – z. B. Anfragen, die seit über 2 Tagen warten, neue Anfragen ohne Betreuung, Rückfragen ohne Antwort seit 5 Tagen, Bestellungen ohne SAP-Kundennummer, Preise „auf Anfrage“, Kunden ohne Betreuung, Einladungen, die nicht angenommen wurden, wartende Freischaltungen, Produktentwürfe, Auffälligkeiten im Materialstamm, viele Fehlanmeldungen, Konten ohne Zwei-Faktor. Jede Zeile hat einen Knopf, der direkt zur passenden, schon gefilterten Liste führt. Jede Rolle sieht nur, was sie auch erledigen darf.
- **Suche** („Suchen …“ links oben anklicken): Kunden, Konfigurationsnummern, Produkte und Teammitglieder finden, zu jeder Seite springen und Aktionen starten (Neuer Kunde, Neues Produkt, Zugangscode, SAP-Export, Zwei-Faktor, Passwort, Abmelden). Ohne Eingabe stehen dort die zuletzt geöffneten Seiten. Tastenkürzel gibt es bewusst nicht (seit 13.11.2026).
- **Angefangene Nachricht** an einen Kunden bleibt erhalten, wenn man zwischendurch eine andere Seite öffnet.
- **Konto-Menü** (unten links auf den eigenen Namen klicken): Passwort, Zwei-Faktor, Darstellung (hell/dunkel/System), Konfigurator, Bereichswechsel, Abmelden und der laufende Stand.
- **Produkte → Reiter „Datenqualität“** (mit Zahl der Auffälligkeiten): doppelte SAP-/Shop-Nummern und uneinheitliche Preise, die vor der SAP-Anbindung geklärt werden sollten.
- Erklärungen sind zugeklappt (ⓘ-Zeilen) – ein Klick zeigt den vollen Text.

## 11. Papierkorb – nichts geht verloren

- Löschen funktioniert wie gewohnt (Kunde, Teammitglied, Zugangscode; Kunden löschen eigene Entwürfe im Portal). Die Datenbank legt dabei **vorher** eine vollständige Kopie ab.
- **Verwaltung → Papierkorb**: Liste mit Art, Bezeichnung, Zeitpunkt und wer gelöscht hat. „Wiederherstellen“ holt den Eintrag mit allen Angaben zurück – bei Kunden samt ihren Konfigurationen, bei Teammitgliedern samt betreuten Kunden, bei Konfigurationen samt Positionen und Verlauf. Danach führt „Öffnen“ direkt dorthin.
- Nicht zurück kommen aus Sicherheitsgründen: Sitzungen, alte Einladungs-/Passwort-Codes und die Zwei-Faktor-Anmeldung (bei Bedarf neuen Code senden bzw. neu einrichten).
- Ist eine E-Mail-Adresse oder Kundennummer inzwischen anders vergeben, erklärt eine Meldung, was zu tun ist.
- Der Papierkorb wird nie geleert; Wiederherstellungen stehen im Protokoll.
- **Lokale Arbeit** (`npm start`): Die lokale Datenbank wird beim Start nicht mehr ersetzt. Den Online-Stand holt nur `npm run daten:holen` – der bisherige lokale Stand bleibt als Sicherung unter `data/pglite-sicherungen/` liegen.

## 12. Rack-Konfigurator (interner Bereich)

Zwei Bereiche, eine Infrastruktur: **Betriebseinrichtung** (Spinde usw., `/` und `/intern`) und **IT-Racks** (`/rack` und `/rack/intern`). Ihre Anmeldung gilt für beide Bereiche – als Mitarbeiter wie als Kunde.

**Rack-Konfigurator (`/rack`)**

- Erreichbar über das Konto-Menü im Mitarbeiterbereich („Rack-Konfigurator (intern)“) oder die Adresse. Ohne Anmeldung erscheint eine Anmeldeseite (Kundenkonto oder Mitarbeiter).
- Die 3D-Ansicht ist immer frei drehbar. Die Bilder unten fahren die Kamera zu festen Ansichten (Front, Innenraum, Griff …).
- **Speichern** oben links: Kunden speichern in „Meine Konfigurationen“ (auch im Kundenportal), Mitarbeiter speichern einen Vorgang für einen Kunden. Preise, Stückliste und Endproduktnummer berechnet der Server.
- **Unverbindlich anfragen**: Kunden senden die Konfiguration an SCHÄFER (Status „Angefragt“).
- Mitarbeiter: Konto-Menü → „Als Vorlage für dieses Produkt speichern“ legt die aktuelle Ausführung als Vorlage in den Entwurf des Produkts.

**Mitarbeiterbereich IT-Racks (`/rack/intern`)**

- Gleicher Aufbau wie `/intern`, aber nur mit Rack-Produkten und Rack-Konfigurationen. Kunden, Team, Zugangscodes, Protokoll und Papierkorb sind gemeinsam. Wechsel über das Konto-Menü unten links („Zum Bereich …“) – nur sichtbar, wenn Ihr Konto für beide Bereiche freigeschaltet ist (Team & Freischaltung → Bereich).
- **Rack-Produkte**: „Neues Produkt“ → Grundmodell wählen (Serverrack, Netzwerkrack, Colocation-Rack, Schutzschrank IP54, PX Rack, NT Box) oder ein Produkt kopieren. Danach in fünf Schritten:
  1. Grunddaten (Name, Kurzbeschreibung, Beschreibung, Preishinweis)
  2. Ausführungen (erlaubte Breiten, Höhen, Tiefen, Farben; NT Box: Varianten)
  3. Vorlagen (umbenennen, sortieren, löschen; neu aus dem Konfigurator oder aus einem gespeicherten Vorgang)
  4. Artikel & Preise (Komplettschränke und Zubehör mit Bestellnummer; leer = „auf Anfrage“; Shop-Preis mit einem Klick übernehmen)
  5. Prüfen & Veröffentlichen (offene Punkte mit „Beheben“, Versionen, online/offline)
- „Als Entwurf speichern“ sichert, „Veröffentlichen“ macht die neue Version für Kunden sichtbar. „Im Konfigurator testen“ zeigt den Entwurf, bevor Kunden ihn sehen.

## Rack-Produkte und gemeinsame 3D-Bedienung

Unter `/rack/intern/produkte` öffnet sich derselbe Produkt-Assistent wie bei Betriebseinrichtung. Beim Anlegen wählen Sie ein Rack-Grundmodell oder eine Kopie. Grunddaten, Bilder, Speicherung, Versionen und Freigabe funktionieren in beiden Bereichen gleich. Rack-Ausführungen und Bestellnummern erscheinen in den entsprechenden Schritten; Vorlagen stehen unter „Prüfen & Veröffentlichen“.

Unter „3D-Darstellung“ zeigt „Ansehen“ die Kundenansicht Ihres aktuellen, auch ungespeicherten Entwurfs. „Bearbeiten“ öffnet die 3D-Bühne. Mit den Punkten am Modell öffnen Sie einzelne Türen. Für Front- und Rücktür lassen sich Beschriftung, Sichtbarkeit und Versatz des Punkts einstellen.

Die Kameraführung gilt für Racks und Spinde: Scrollen zu einem anderen Merkmal führt die Kamera dorthin. Wenn Sie selbst zoomen, drehen oder verschieben, bleibt dieser Ausschnitt bei Änderungen desselben Merkmals erhalten. Erst beim Wechsel zu einem anderen Merkmal übernimmt die automatische Führung wieder. Die Ansichtsleiste bleibt jederzeit manuell bedienbar.

## 13. Auf dem iPhone und anderen Telefonen

Gilt für den Konfigurator und den Rack-Konfigurator auf Bildschirmen bis 920 px Breite (Telefon, kleines Tablet, schmales Fenster).

- **Schwebende 3D-Ansicht:** Sobald Sie in die Ausstattung scrollen, bleibt die 3D-Ansicht als schwebendes Fenster oben sichtbar – so breit wie die Karten darunter, nur flacher. Jede Änderung sehen Sie sofort; die Kamera fährt wie gewohnt zum gewählten Merkmal.
- **Im Fenster bedienen:** Wie in der großen Ansicht – mit einem Finger drehen, mit zwei Fingern zoomen und verschieben, Punkte am Modell öffnen Türen.
- **Verschieben:** Am grauen Griff oben ziehen. Das Fenster rastet oben unter der Leiste oder unten am Bildschirmrand ein; die Lage bleibt auf dem Gerät gespeichert.
- **An den Rand legen:** Am Griff zur Seite schnippen oder den Pfeil oben rechts antippen. Am Rand bleibt eine Lasche mit Pfeil; Antippen holt das Fenster zurück. Geparkt bleibt geparkt: Beim Hochscrollen erscheint die 3D-Ansicht erst wieder ganz oben als normaler Teil der Seite.
- **Großansicht:** Symbol oben links im Fenster (oder Vollbild-Symbol in der Werkzeugleiste). „Zur Auswahl“ oder die Zurück-Geste führt genau an die Stelle der Ausstattung zurück.
- **In der Seite:** Steht die 3D-Ansicht oben in der Seite, dreht waagrechtes Ziehen das Modell und senkrechtes Wischen scrollt die Seite.
- Bühne, Fenster, Karten und Dialogblätter haben denselben Eckenradius; Dialoge erscheinen als Blatt von unten, Eingabefelder vergrößern die Seite beim Antippen nicht mehr. Ränder an Notch und Home-Leiste werden freigehalten.

## 14. Überarbeitung 27.10.2026: Kundenweg, 3D-Bedienung, Produktpflege, KI

**3D-Ansicht (Kunden und Vorschau)**
- Türen, Klappen und Schubladen lassen sich **direkt anklicken** – genauso wie ihr Drückpunkt. Das gilt für Racks, Baukästen und eigene GLB-Modelle, für Einzelteile wie für Baugruppen.
- Drückpunkte zeigen nur an, dass sich etwas bewegen lässt. Türen haben einen Punkt außen und – sobald sie offen sind – einen auf der Innenseite. Punkte hinter dem Korpus werden verdeckt und scheinen nicht mehr durch das Modell.
- Einzelteile und Baugruppen bewegen sich gleich (gleiche Achsen, echte Millimeter, gleiche Federbewegung in Editor und Kundenansicht).
- **Racks:** „Szene anpassen“ → **Beispielbestückung** anzeigen/ausblenden (Server, Switches, USV als Platzhalter samt Verkabelung). SCHÄFER-Zubehör mit Artikelnummer und Systemteile bleiben sichtbar; Stückliste und Angebot ändern sich nicht. Taste **B** schaltet um.
- **Renderings 4K/8K** (Download-Menü): aktueller Blickwinkel, auf das Bildformat eingerahmt, immer mit höchster Detailstufe, 4096er-Schatten und Umgebungsverdeckung. 8K gibt es jetzt auch im Betriebs-Konfigurator; auf iPhone/iPad wird automatisch in 4K gerendert (Speichergrenze der Geräte).

**Produktübersicht (Bilder)**
- Kachelbilder werden nicht mehr abgeschnitten. Automatische Titelbilder warten auf das fertig aufgebaute Modell, sind passend eingerahmt und bis 1.600 px groß. Ältere automatische Bilder werden beim Öffnen der Produktliste automatisch neu erstellt; selbst gewählte Ansichten bleiben.

**Produktpflege im Mitarbeiterbereich**
- **Produktliste:** Suche (Taste `/`), Filter nach Stand und „Mit Fehlern“, Gruppen je Kategorie, Sortierung, Kachel- oder Listenansicht. Jede Kachel zeigt offene Fehler; ein Klick darauf öffnet direkt die Prüfung.
- **Offene Punkte** stehen immer sichtbar in der Schrittleiste. Ein Klick öffnet die Liste; **„Zur Stelle“** springt in den richtigen Schritt, öffnet Reiter und Eintrag (z. B. die Bewegung „Tür links“), hebt ihn hervor und setzt den Cursor ins betroffene Feld. Fehlerhafte Einträge sind im Schritt rot markiert.
- **Regeln** sind eingeklappt mit Nummer und Klartext; Suche und Filter nach Merkmal, alle auf-/zuklappen. **Merkmale** lassen sich nach Name oder Wert durchsuchen. Lange Bauteillisten haben ein eigenes Suchfeld.

**KI-Prompts**
- Der Prompt sagt der KI nur, *was* in *welcher Form* zu liefern ist (rund 8.000 Zeichen statt bis zu 2 MB). Das GLB geben Sie der KI separat.
- Die Bauteilliste ist kompakt (eine Zeile je Bauteil). Bei großen Modellen steht sie als eigene Datei `bauteile-<modell>.txt` zum Herunterladen bereit.
- Funktioniert im Chat (Antwort = ein JSON-Codeblock) und mit Agenten wie Codex, Claude Code oder Antigravity (die KI schreibt `produkt.json`). „Gezielt mit KI ändern“ hat ein Feld für den Änderungswunsch.

**Nachbesserung (27.10.2026, Nachmittag)**
- Werkzeugleiste und „Szene anpassen“ mit einheitlichen, ineinander passenden Ecken; beschriftete Knöpfe ohne zusätzlichen Browser-Tooltip.
- Racks: **Bestückung** und **Zubehör** starten eingeklappt (eigene Auswahl bleibt gespeichert). Zubehör-Untergruppen sind eingeklappt, die Höheneinheiten-Spalte scrollt in sich, die Gerätepalette ist zweispaltig. In der Betriebseinrichtung starten Abschnitte wie „Zubehör“ oder „Extras“ eingeklappt.
- Vorlagenbilder der Racks sind auf das Produkt beschnitten und füllen die Karte.
- Handy: Die **Großansicht** funktioniert wieder. Ein geparktes 3D-Fenster kommt an dieselbe Stelle zurück (oben oder unten). Die Türstellung bleibt beim Wechsel in die Großansicht erhalten.
- Betriebseinrichtung: Fest eingestellter Beispielinhalt lässt sich unter „Szene anpassen“ ausblenden, sofern er nicht schon als Merkmal wählbar ist.
- **Drehpunkt setzen** (Produkt-Assistent → Darstellung → Animationen, bei Drehbewegungen):
  - Schnellwahl „Mitte“ oder „Kante links/rechts/oben/unten“; bei Kanten wird die passende Achse gleich mitgesetzt.
  - „Im 3D wählen …“ zeigt nur dieses Bauteil, den aktuellen Drehpunkt als roten Punkt, und übernimmt den angeklickten Punkt. Kanten, Flächen und Mitte rasten dabei ein.
  - Gilt für alle eigenen GLB-Produkte, also Racks und Betriebseinrichtung.

## 15. Kundensicht 29.10.2026: Produktwelt, Preise, Anfrage-E-Mails

**Produkte wählen (beide Konfiguratoren)**
- **„Produkte“ oben links** blendet alle Produkte von links ein: echte SCHÄFER-Fotos, beim Überfahren eine zweite Perspektive (geschlossen → offen bzw. Foto → 3D-Ansicht), Kategorien zum Filtern, Beratung und Rechtliches unten. Ersetzt das frühere „Menü“, die ganzseitige Produktübersicht und den Dialog „Grundmodell wechseln“. Die Übersichtsseite erscheint nur noch, wenn kein Produkt veröffentlicht ist.
- Konto-Funktionen stehen nur noch im Kontomenü rechts (jeder Eintrag mit Hover), die **Darstellungsqualität** unter „Szene anpassen“.
- Fotos: `public/assets/img/fotos/` (von schaefer-betriebseinrichtungen.com und schaefer-it-systems.de, freigestellt). Zuordnung über Grundmodell (Racks) bzw. Name/Kategorie in `public/assets/js/product-drawer.js`; ohne passendes Foto bleibt das 3D-Titelbild.

**Ausstattung ruhiger**
- Kennwert-Tabellen (Endproduktnummer, Außenmaß, Traglast, Türdetails …) stehen nicht mehr zwischen den Auswahlen, sondern in Zusammenfassung, PDF und „Technische Daten“.
- Fortgeschrittenes (19"-Ebene, Anreihung, Wärmelast, PDU-Modell, Sensoren, Gangeinhausung) liegt unter **„Weitere Optionen“**. Betriebseinrichtung: ab vier Merkmalen je Abschnitt bleiben die ersten drei offen; ein Merkmal mit `"advanced": true` steht immer dort.
- Lange Maßreihen (ab fünf Werten mit gleicher Einheit, z. B. 19"-Ebene) sind ein **einrastender Schieberegler**: ziehen, Pfeiltasten oder Klick auf einen Rastpunkt. Beim Ziehen ändert sich das 3D-Modell sofort mit; der ganze Zug ist ein Schritt für „Rückgängig“.
- **Vorlagen** zeigen beim Überfahren eine zweite Perspektive (andere Seite, geöffnet).

**Racks: nichts Überfülltes mehr**
- Die **Beispielbestückung** (Platzhalter ohne SCHÄFER-Artikelnummer) ist nur Anschauung und zählt für keine Prüfung – auch nicht beim Modellwechsel.
- Eine Auswahl, die einen **neuen Fehler im Prüfbericht** erzeugen würde (zu tief, Strom überlastet, Traglast), ist ausgegraut. Ein Klick zeigt die nötige Anpassung oder erklärt, warum es nicht geht.
- **Gerät einbauen** nimmt nur freien Platz (verdrängt keine vorhandenen Geräte). Passt es nur mit Anpassung (z. B. „Tiefe 1.200 mm wählen“), fragt ein Dialog nach; ohne Lösung wird nichts eingebaut. Gleiches beim **Modellwechsel**.
- **Bestückung:** Gerät greifen und auf ein anderes Gerät ziehen = Plätze tauschen; auf eine freie HE = verschieben (Maus und Touch).

**Preise (Mitarbeiterbereich → Produkte → Reiter „Kundensicht“)**
- Der Reiter hat drei Karten: Preise im Konfigurator, Datenquelle (echte oder generierte Daten), Postfach für Anfragen. Jede Änderung wird sofort gespeichert; die Karte leuchtet kurz auf.
- Schalter **„Preise im Konfigurator anzeigen“**: Standard **aus** – überall „Auf Anfrage“. **„Je Produkt festlegen“**: je Produkt „Wie global“, „Preise zeigen“ oder „Auf Anfrage“. Wirkt sofort, ohne neue Version; ändern darf, wer Produkte freigeben darf. Ohne Freigabe verlassen Preise den Server nicht (auch nicht im Quelltext). Gespeicherte Vorgänge rechnet der Server weiter mit echten Preisen.

**Anfrage absenden**
- Der Kunde erhält sofort eine **Eingangsbestätigung** mit „So geht es weiter“ und den **Angebotsunterlagen als PDF** (Rendering, Auswahl, Positionen, Summe oder „auf Anfrage“).
- Der Vertrieb erhält die Anfrage mit PDF und Excel-Stückliste – an das **Postfach für Anfragen** (Mitarbeiterbereich → Produkte → Postfach) und an die zuständige Person des Kunden.
- Voraussetzung online: E-Mail-Versand eingerichtet (`SMTP_*`, siehe `docs/VEROEFFENTLICHEN.md`). Lokal landen die E-Mails samt Anhängen im Postausgang (`/api/dev/postausgang`).

## 16. Raumplaner (`/raum`, Kundensicht)

Räume und ganze Grundrisse planen – gemeinsam mit dem Vertrieb. Einstieg: **Raumplaner** in der Kopfzeile des Kleiderspinds, dort in der Zusammenfassung **„Im Raum aufstellen“** (übernimmt die gewählte Ausführung) oder direkt `/raum`. Eine neue Planung fragt zuerst: Grundriss hochladen oder mit einer Form beginnen.

**Ablauf (vier Schritte rechts):**

1. **Grundriss** – Plan zum Bearbeiten, auf breiten Bildschirmen daneben der 3D-Raum. Werkzeuge links im Plan: Auswählen, Wand (Zwischenwand massiv, Trockenbau, Glas, halbhoch; Dicke wählbar), Tür (Dreh-, Doppel-, Schiebetür, Tor), Fenster, Durchgang, Pfeiler, Einbauten (Treppe, Aufzug, Heizkörper, Waschtisch, WC, Dusche, Tisch, Bank, Verteiler, freizuhaltende Fläche), Messen. Alles lässt sich anklicken und ziehen; rechts stehen die genauen Maße (bei Türen Breite, Höhe, Abstand links/rechts, Anschlag, Öffnungsrichtung). Außenwände ziehen nimmt anschließende Zwischenwände mit, Türen bleiben an ihrem Ort. Abgeschlossene Bereiche werden als Räume mit Fläche erkannt und lassen sich benennen; Boden je Raum, Wandfarbe für alle.
   **Grundriss hochladen:** PDF (mit Seitenwahl), Foto, Scan oder Skizze. Mit `GEMINI_API_KEY` liest Gemini (`RAUM_KI_MODELL`, Standard `gemini-4-hydrogen`, Ersatz `gemini-3.8-flash`, `gemini-3.5-flash-lite`; wenig Denken und begrenzte Ausgabe, rund 4 Cent je Plan, also etwa 10 € im Monat bei 10 Plänen täglich; Verbrauch je Plan steht im Protokoll als „Grundriss-KI: … ein … aus …“) Außenkontur, Zwischenwände, Öffnungen, Maße, Raumnamen und Einbauten. Gerechnet wird danach ohne KI (`shared/grundriss-ki.js`): Maßstab aus allen Maßangaben, Schräglage, rechte Winkel und Fluchten, Wandanschlüsse; gelesene Maße gelten genau, widersprüchliche fallen heraus. Ergebnis als Plan und über dem Original prüfen, Wandlänge berichtigen, „Erneut lesen“ mit Hinweis oder „Selbst nachzeichnen“. Das Bild geht zum Lesen an Google und wird nicht gespeichert; auf dem Gerät bleibt eine verkleinerte Vorlage unter dem Plan (Regler). Gedrosselt: 12 Auswertungen in 15 Minuten je Netzadresse. Ohne Schlüssel bleibt das Nachzeichnen.
   **3D:** Wände ganz, halb oder flach; Türen offen/zu; „Raum betreten“ stellt die Kamera auf Augenhöhe in einen Raum.
2. **Spinde** – Spindarten (Kennbuchstabe A, B, C …) mit Abteilen, Abteilbreite, Unterbau (Sockel/Sitzbank), Verschluss und Farben – Auswahl und Regeln wie im Produkt „spind“. Ändern sich Maße, rücken die Reihen automatisch zusammen bzw. auseinander; was nicht mehr passt, wird rot markiert. Karten lassen sich direkt in die Ansicht ziehen.
3. **Aufstellen** – Wand füllen (Wand anklicken; ab Wandanfang, mittig oder bis Wandende; Türen bleiben frei), Doppelreihe Rücken an Rücken, einzelnes Produkt, Raum automatisch füllen (bei mehreren Räumen wird gefragt, in welchem; auch beide Seiten der Zwischenwände). Tabelle „Was passt an die längste Wand?“ vergleicht 300 und 400 mm.
4. **Übersicht** – Spinde und Abteile je Spindart, Prüfung (Überschneidung, Wand, Pfeiler, Tür, Raumhöhe, freier Gang vor der Front; Richtwert 0,90/1,20/1,50 m), Variantenvergleich, „Mit 400-mm-Abteilen ausprobieren“ (neue Variante, Reihen neu gepackt, Überzähliges entfällt bzw. Platz wird aufgefüllt), Weitergeben: Plan drucken/PDF (A4 quer, Maßstab automatisch, Schriftfeld, Stückliste), Zeichnung als SVG, 3D-Bild, Projekt als Datei.

**Bedienung in allen Ansichten** (3D, Seite in vier Richtungen, Grundriss, Beides nebeneinander): Klick wählt, Shift-Klick wählt mehrere, Rahmen ziehen wählt einen Bereich (in 3D mit Shift), Doppelklick wählt die ganze Reihe. Ziehen verschiebt – auch mehrere zugleich; Spinde rasten mit dem Rücken an Wänden ein (drehen sich dabei automatisch), Seite an Seite an Nachbarn und Rücken an Rücken. Drehen, Reihe verlängern und Entfernen über die Leiste am gewählten Produkt, Rückgängig/Wiederholen über die Pfeile oben. Hover zeigt Spindart, Farben, Verschluss und Abteilnummern. Der Grundriss bemaßt Wände, Reihen (Länge · Abteile), Abstände der Auswahl zu den Wänden und freie Gänge.

**Wo wird gescrollt? (seit 02.11.2026)** Die Seite selbst scrollt nie – auch nicht auf Tablet und Handy. Oben bzw. links ist die Bühne (dort bewegt man den Raum: drehen, zoomen, ziehen), rechts bzw. unten die Planungsspalte; nur deren Inhalt scrollt. Darunter stehen immer sichtbar **Zurück** und **Weiter: …** (im letzten Schritt „Unverbindlich anfragen“). Die Schritt-Reiter zeigen einen Haken, sobald dort etwas erledigt ist. Der runde **?**-Knopf unten rechts auf der Bühne erklärt die Bedienung der gerade aktiven Ansicht bzw. des Modus (beim ersten Besuch auf großen Bildschirmen offen, auf dem Handy nur auf Antippen). „Wand füllen“: Ein Klick knapp neben die Wand nimmt die nächste Wand, statt den Modus zu beenden. „Produkt wählen“ zeigt Produkte mit Bild; Produkte ohne 3D-Modell sind sichtbar, aber nicht wählbar („Ohne 3D-Modell – nicht im Raum planbar“). Konfigurator und Rack bieten „Im Raum aufstellen“ nur für Produkte mit Baukasten oder GLB an; der Produkt-Assistent weist bei Produkten nur mit Bildern darauf hin.

**Projekte und Varianten:** Ein Projekt ist ein Raum, jede Variante eine eigene Aufstellung darin (Leiste unten: wechseln, Doppelklick benennt um, „+ Variante“ kopiert die aktuelle). Preise werden im Raumplaner bewusst nicht gezeigt.

**Im Kundenkonto speichern:** Ohne Anmeldung bleiben Projekte im Browser (als Datei sicherbar). Angemeldet (Kopfzeile „Anmelden“: Kundenkonto; Mitarbeiter über `/intern?weiter=/raum`) speichert der Raumplaner jede Änderung nach kurzer Pause automatisch im Konto – Anzeige am Projektnamen („Im Konto gespeichert“ / „Nur auf diesem Gerät“). Die Projektliste trennt „In Ihrem Kundenkonto“ und „Auf diesem Gerät“ (Knopf „Ins Konto übernehmen“). Hat jemand anderes (z. B. der Vertrieb) das Projekt inzwischen gespeichert, wird nichts überschrieben: Hinweis mit „Aktuellen Stand laden“. Mitarbeiter sehen Raumprojekte wie Konfigurationen (eigene, betreute Kunden, Eingang; Verwaltung alle). Gelöschte Raumprojekte liegen im Papierkorb. Im Kundenportal stehen sie unter „Raumplanungen“ (mit „Öffnen“ und „Raum planen“).

**Unverbindlich anfragen** (Kopfzeile oder Übersicht): Variante wählen, Zusammenfassung je Spindart, Hinweis auf offene Prüfpunkte, Nachricht; Gäste geben Kontakt und Einwilligung an. Der Server legt **je Spindart einen regulären Vorgang** an (Kleiderspind × Stückzahl, `quoteService.save` → Preise, Positionen, SAP-Merkmale wie immer; Titel „Projekt · Spind A“, Notiz mit Raumangaben), vermerkt die Vorgänge am Raumprojekt und sendet **eine** Eingangsbestätigung an den Kunden und **eine** Nachricht an das Anfrage-Postfach bzw. die betreuende Person – mit Angebotsunterlagen je Spindart. Im Mitarbeiterbereich zeigt jeder dieser Vorgänge „Raumplanung → Raumplan öffnen“. Mitarbeiter legen über denselben Knopf die Vorgänge als Entwurf für den Kunden des Raums an (ohne E-Mail). Anfragen sind je Netzadresse gedrosselt (6 in 15 Minuten).
Datenbank: Tabelle `room_projects` (Migration 0013 – 0012 ist für das Konfigurations-Studio vergeben), Dienst `server/lib/data/roomService.js`, Anfrage `server/lib/raum-anfrage.js`, Tests `tests/raumprojekte.test.mjs`.

**Technik:** Seite `public/raum.html`, Module `public/assets/js/raum/` (`app.js` Steuerung, `szene3d.js` 3D-Bühne mit Instanzen je Spindart aus dem echten Baukasten `builders/locker.js`, `bau3d.js` Wände/Türen/Fenster/Einbauten in 3D, `plan2d.js` Grundriss und Druckplan, `werkzeuge2d.js` Zeichenwerkzeuge, `panel-raum.js` Spalte und Startauswahl, `speicher.js`, `ki.js`), Geometrie/Fangen/Prüfungen in `shared/raumplan.js`, Bearbeiten `shared/raum-bearbeiten.js`, Raumerkennung `shared/raum-raeume.js`, Einbauten und Beläge `shared/raum-einbauten.js`, KI-Umrechnung `shared/grundriss-ki.js` (Tests `tests/raumplan.test.mjs`, `tests/grundriss-ki.test.mjs`), Schnittstelle `server/api/raum.js` + `server/lib/raum-ki.js`; PDF im Browser mit pdf.js (`public/vendor/pdfjs/`).

## 17. Konfigurator direkt bearbeiten (IT-Racks seit 12.11.2026, Betriebseinrichtung seit 13.11.2026)

Abschnitte, Gruppen und Optionen richten Mitarbeiter dort ein, wo Kunden sie sehen – ohne eigene Pflegemaske.

Das gilt für **beide Konfiguratoren**: IT-Racks (`/rack`) und Betriebseinrichtung (`/konfigurator`). Was nur IT-Racks betrifft (Zubehör aus ANTEROS, eigene Kategorien, echte Daten), ist unten so gekennzeichnet.

**Einstieg** (Recht „produkte“ und Freischaltung für den Bereich): im Konfigurator unten rechts **Konfigurator bearbeiten** oder im Konto-Menü. Direkt über die Adresse: `/rack?p=<Produkt>&bearbeiten=1` bzw. `/konfigurator?p=<Produkt>&bearbeiten=1`; bei IT-Racks auch aus der Produktpflege (Schritt „Auswahlmöglichkeiten“ → „Im Konfigurator bearbeiten“). Oben erscheint die dunkle Bearbeiten-Leiste; violette Rahmen gehören zum Werkzeug, nicht zur Kundenansicht.

| Was | Wie |
|---|---|
| Auswählen | anklicken (Telefon: antippen). Am Element erscheint eine kleine Werkzeugleiste. |
| Verschieben | ziehen: Abschnitt am Kopf, Gruppe an ihrer Überschrift, Option direkt. Beim Ziehen klappt alles ein, die Nachbarn rücken zur Seite. Telefon: lange drücken, dann ziehen.  |
| Umbenennen | Doppelklick auf den Text oder Stift (Enter). Leer lassen = wieder die Standardbezeichnung. |
| Ausblenden | Auge. Ausgeblendetes bleibt beim Bearbeiten sichtbar (grau, „ausgeblendet“) und lässt sich wieder einblenden. |
| „Weitere Optionen“ | Gruppe hinein- oder herausziehen bzw. Pfeil in der Werkzeugleiste. |
| Hinweise | je Gruppe ein Hinweis unter den Optionen (Sprechblase); eigene Hinweis-Kästen über „Hinweis hinzufügen“ am Ende eines Abschnitts – verschiebbar wie Gruppen. |
| Bild und Beschreibung | bei Optionen mit Bild (Kacheln): eigenes Bild hochladen, eigener Text für das Info-Blatt (i). |
| Ausprobieren | Haken in der Werkzeugleiste wählt eine Option wie ein Kunde; „Vorschau“ in der Leiste zeigt die reine Kundenansicht des Entwurfs. |
| Zurücksetzen | Pfeil am Element (nur dieses) oder „Mehr → Alles auf Standard zurücksetzen“. „Rückgängig“ in der Leiste macht Schritte rückgängig. |

**Speichern und Veröffentlichen:** Jede Änderung landet sofort im **Entwurf** des Produkts (Anzeige in der Leiste). Kunden sehen sie erst nach **Veröffentlichen** (Recht „freigabe“) – dabei geht der ganze Entwurf als neue Version live, also auch offene Änderungen aus der Produktpflege. „Fertig“ beendet das Bearbeiten; ein offener Entwurf bleibt gespeichert. „Mehr → Entwurf verwerfen“ kehrt zum veröffentlichten Stand zurück. Solange ein Entwurf offen ist, überspringt der ANTEROS-Abgleich dieses Produkt (wie bisher).

**Regeln, die immer gelten:** mindestens ein Abschnitt und eine Option je Gruppe bleiben sichtbar; eine ausgeblendete Option sieht ein Kunde weiter, solange sie in seiner Konfiguration gewählt ist. Ausblenden ändert nur das Angebot in der Auswahl – Regeln, Artikel und Preise bleiben unberührt (welche Breiten, Höhen, Tiefen und Farben es gibt, legt weiterhin „Ausführungen“ in der Produktpflege fest).

**Zubehör (nur IT-Racks):** Artikel im Abschnitt Zubehör lassen sich auf eine andere Gruppe ziehen, über „Verschieben nach“ einordnen (auch in eine neue Untergruppe) oder ausblenden; ausgeblendete stehen am Abschnitt unter „Ausgeblendetes Zubehör“. Das ist dieselbe Zuordnung wie unter ANTEROS-Daten → „Zubehör zuordnen“: Sie gilt **sofort und für alle Racks** (nicht Teil des Entwurfs) und braucht das Recht „freigabe“. Die Gruppen selbst lassen sich wie alle Gruppen umsortieren, umbenennen und ausblenden – das gehört zum Produkt.

**Bilder** (Leiste → „Bilder“): Links öffnet sich die Bildergalerie. Bilder hineinziehen oder auswählen – einzelne Dateien, eine ZIP-Datei oder ein ganzer Ordner (JPG, PNG, WebP); sie landen in der Medienbibliothek und erscheinen sofort in der Galerie. Zuordnen: Bild auf eine Option mit Bild (z. B. Sockel, Lüfter) oder auf einen Zubehörartikel ziehen – oder erst das Element anklicken und dann das Bild. „Bild ändern“ in der Werkzeugleiste zeigt dieselbe Galerie mit Suche. Das **Produktbild** (Bild in der Modellkarte, auch in der Produktübersicht) wird genauso gesetzt: Bild auf die Modellkarte ziehen oder das Bild anklicken → „Bild ändern“. Bilder von Optionen und das Produktbild gehören zum Entwurf (sichtbar nach „Veröffentlichen“); Bilder von Zubehör gelten sofort für alle Racks („Bild aus ANTEROS“ stellt das ANTEROS-Bild wieder her). In der Betriebseinrichtung gibt es keine Modellkarte für Kunden: Beim Bearbeiten steht dafür oben im ersten Abschnitt die Karte **Produktbild** (nur für Mitarbeiter sichtbar); das Bild erscheint in der Produktübersicht und in der Produktwelt.

**Eigene Kategorien** (nur IT-Racks, Leiste → „Kategorie“): Name eingeben (z. B. „Dach“) und die Möglichkeiten zeilenweise; „Ohne“ steht auf Wunsch vorn. Die Kategorie erscheint als eigener Abschnitt vor dem Zubehör. Je Möglichkeit: Bild aus der Galerie (darauf ziehen oder „Bild ändern“), **Artikel aus dem Zubehör zuordnen** (Werkzeug „Liste“, Suche nach Name oder Nummer) – der Artikel steht dann bei dieser Möglichkeit in der Stückliste und nicht mehr doppelt im Zubehör. „+ Möglichkeit hinzufügen“ am Ende der Kategorie, „Möglichkeit löschen“ bzw. „Kategorie löschen“ in der Werkzeugleiste; alles mit Rückgängig. Gespeichert wird im Entwurf (eigene Merkmale und Stücklistenpositionen der Produktdefinition), sichtbar nach „Veröffentlichen“. Regeln (z. B. nur bei bestimmten Maßen) folgen später in der Produktpflege → „Regeln“.

**Echte Daten (ANTEROS, nur IT-Racks):** Beim Produkt aus echten Daten bietet der Konfigurator nur an, was ANTEROS für den gewählten Schrank führt: Maße und Farben laut Artikeln, Seitenwände so, wie es sie als Artikel gibt, und Auswahlen des Grundmodells nur, wenn ihr Artikel als Zubehör des Schranks im Export steht (z. B. Sockel, Lenkrollen, Aktivlüfter, Anreihung). Abschnitte ohne solche Auswahl entfallen.

**Eigene Bereiche** (Leiste → „Mehr“): 3D-Darstellung, Ausführungen und eigene Merkmale, Artikel/Preise/Vorlagen und die ANTEROS-Daten bleiben in der Produktpflege – sie lassen sich nicht sinnvoll in der Kundenansicht einstellen. In der Betriebseinrichtung führt „Mehr“ in den Produkt-Assistenten: 3D-Darstellung, Auswahlmöglichkeiten (Merkmale und Werte anlegen), Regeln und Begründungen, Artikel und Preise. Einzelwerte eines Schiebereglers (viele gleichmäßige Maße) lassen sich nicht einzeln verschieben oder ausblenden – die Gruppe schon.

**Technik:** Die Anordnung ist ein Feld der Produktdefinition (`definition.anordnung`, Aufbau und Regeln in `shared/anordnung.js`; der Server bereinigt sie beim Speichern, der ANTEROS-Abgleich übernimmt sie in die neue Version). `public/assets/js/anordnung.js` legt sie über das fertige Markup eines Abschnitts. Der Bearbeiten-Modus (`public/assets/js/bearbeiten/editor.js`, `ziehen.js`, `public/assets/css/bearbeiten.css`) wird nur für Mitarbeiter nachgeladen; die Verbindung steht je Konfigurator in `rack/src/76-bearbeiten.js` bzw. `konfigurator/76-bearbeiten.js` (dort ohne Zubehör und eigene Kategorien: `host.zubehoer` fehlt, `host.kategorien: false`). In der Betriebseinrichtung wendet `renderAcc()` (`konfigurator/70-ui-core.js`) die Anordnung über `syncSections()`/`sectionView()` (`konfigurator/74-ui-options.js`) an; auch die Ausstattungssuche findet nur, was Kunden sehen. Tests: `tests/anordnung.test.mjs` (auch für ein Produkt der Betriebseinrichtung).

## 18. Kleiderspind: Kunden- und Vertriebsansicht, Sonderausführung, Spind per KI (26.11.2026)

> **Stand 07.12.2026 – Kleiderspind KL26** (früher BA26): Der erste Schritt ist die **Produktgruppe** (KL26, KL26-G zwei Türen übereinander, KL26-SW Schwarz-Weiß-Trennung, KL26-W4FB Kleidung und 4 Fachböden, KL26-W8FB 8 Fachböden). Danach folgen Abteile & Breite, Tür, Schloss & Boden, Farben – in der Reihenfolge des Typenschlüssels. Zusammenfassung, Warenkorb und Anfrage zeigen den **Typ** (z. B. „KL26-G 3/2 400 L ZS SBU G7016 T5010“) und den Konfigurationscode. Aufbau des Schlüssels, Regeln und offene Punkte: `docs/KL26-TYPEN.md`.

> **Stand 01.12.2026:** Die Seite hat nur noch die Kundenansicht und „Schritt für Schritt“. Vertriebsansicht, Sonderausführung, Spind per KI und der Weg in den Raumplaner sind ausgebaut; die folgenden Absätze dazu beschreiben den früheren Stand.

**Kunden- oder Vertriebsansicht** (Fuß der Seite, „Arbeitsweise“; gemerkt im Browser, Standard: Kundenansicht). Die **Kundenansicht** ist die schlanke Auswahl: Abteile & Maße, Ausstattung, Farben, Zusammenfassung, Anfrage. Die **Vertriebsansicht** ergänzt den Schritt **„Sonderausführung“** und **„Spind mit KI“**. Eine Sonderausführung aus einem geteilten Link bleibt auch in der Kundenansicht sichtbar; dort lässt sie sich in der Zusammenfassung auf „Standard“ zurücksetzen. Die **KI** nutzen nur angemeldete Mitarbeiter (sie kostet je Aufruf; ohne Anmeldung steht dort nur ein Hinweis). In der Kundenansicht gibt es keinen Raumplaner und keine Links zu anderen Bereichen. Sicherheit: `docs/SICHERHEIT-BETRIEBSEINRICHTUNG.md`.

**Sonderausführung → Frei einteilen** (Türen öffnen sich dabei von selbst):
- je Abteil: eine oder zwei Türen (bei zwei Türen gehört ein fester Trennboden auf 813 mm dazu), **jede Tür in eigener Farbe**, beliebig viele Fachböden und Kleiderstangen, **Trennwand mittig** über einen Bereich (von–bis, z. B. Schwarz-Weiß-Trennung vom Boden bis unter den Hutboden; Kleiderstangen werden an ihr geteilt);
- ganzer Spind: **Schrägdach** (fällt nach vorn ab, +200 mm), **Sonderfarben** für Korpus und alle Türen (alle 26 RAL der Farbkarte, auch außerhalb der Produktliste), **Farbe für Sockel, Füße und Bankgestell**.
- **Auf Anfrage geht mehr als im Standardprogramm** (Stand 26.11.2026): **1–6 Abteile** (Zähler unter „Ganzer Spind“), **Breite je Abteil** 300 oder 400 mm (auch gemischt, 400 mm auch bei vier und mehr Abteilen), **Schlossart** (Zylinder, Vorhängeschloss-Überfalle, Zahlen-, Münzpfand-, Elektronikschloss) und **weitere Wünsche** als freier Text für den Vertrieb (Schubladen, Spiegel, Namensschild, andere Höhe …). Geht die Anzahl auch ohne Anfrage, folgt das Merkmal „Anzahl Abteile“; sonst bleibt es beim nächsten erlaubten Wert, und „Abteile & Maße“ zeigt einen Hinweis auf die Sonderausführung. Ist der Spind länger, als eine Sitzbank reicht, stehen mehrere Bänke nebeneinander; Füße kommen bei langen Spinden etwa alle 80 cm dazu.
- Höhen gelten für die Mitte des Teils über dem Innenboden (lichte Innenhöhe 1.627 mm); in der Abteil-Zeichnung ziehen (Raster 25 mm, mit Umschalttaste 5 mm) oder eintragen. „Dieses Abteil auf alle übertragen“ kopiert ein Abteil.
- Zurück auf **Standard** und wieder **Frei einteilen** holt die letzte eigene Einteilung zurück (auch nach Neuladen).
- Die Beispielbestückung plant je Fach: Jacke an jede Stange mit genug Platz (bei Trennwand je Seite eine schmale, links Straße, rechts Arbeit), Schuhe unten (nie über 900 mm), Helm und Handschuhe auf freie Ablagen – nichts ragt in Jacken oder Böden.

**Spind mit KI** (Karte im ersten Schritt und in der Sonderausführung): **„Neuen Spind erstellen“** geht vom Grundmodell aus, **„Aktuellen ändern“** nimmt den jetzigen Spind und ändert nur, was genannt wird – alles andere bleibt. Eingabe: Beschreibung und/oder Skizze, Foto, Scan, PDF (erste Seite). Die KI bekommt den Ausgangsstand als knappen Spind-Code und antwortet nur mit Änderungen; zusammengeführt und geprüft wird auf dem Server (Produktwerte, Regeln, Bausatz). Die KI ist so freizügig wie eine Anfrage beim Vertrieb: mehr Abteile, gemischte Breiten und andere Schlösser setzt sie als Sonderausführung um; was der Bausatz nicht zeigen kann (Schubladen, Spiegel …), schreibt sie unter „Weitere Wünsche“ in die Anfrage. Als Hinweis bleibt nur Unklares oder Geschätztes. Kosten gemessen mit `gemini-4-hydrogen`: rund 0,5–0,6 Cent je Auswertung (Text), mit Bild etwa 1 Cent. Auf Wunsch geht die hochgeladene Datei verkleinert mit der Anfrage an den Vertrieb.

**Türlüftung und Unterbau** (01.12.2026): Im Schritt „Ausstattung“ wählt man das Türmotiv – die drei, die SCHÄFER zeigt: S-Lochung (Lochfeld oben und unten, Standard), Lüftungskiemen (je drei oben und unten) und gelocht (senkrechter Lochstreifen). Alle Löcher sind rund. Füße (konisch, nur an den vier Ecken, 100 mm), Sitzbankgestell und Sockel (geschlossen, bündig) sind schwarz wie auf den SCHÄFER-Fotos.

**Warenkorb – mehrere Spinde in einer Anfrage** (01.12.2026): In der Zusammenfassung und im Schritt „Anfrage“ legt **„In den Warenkorb“** die aktuelle Ausführung samt Bild ab; danach mit **„Weiteren Spind konfigurieren“** den nächsten zusammenstellen. Der Knopf mit dem Wagen oben rechts zeigt die Anzahl und führt zum Warenkorb im Schritt „Anfrage“: je Position Bild, Kurzbeschreibung, Konfigurationscode, **Stückzahl**, **Bearbeiten** (lädt die Ausführung in den Konfigurator; danach „Änderungen übernehmen“ oder „Als neue Position“) und **Entfernen**. Montage, Nachricht und Kontakt gelten für alle Positionen. Höchstens 12 Ausführungen je Anfrage; der Warenkorb liegt nur in diesem Browser (wie die Merkliste) und ist nach dem Absenden leer. Der Server legt **je Position einen Vorgang** an (alle oder keiner, Kommentar „Warenkorb-Anfrage: Position 2 von 3“); Kunde und Vertrieb erhalten **je eine** E-Mail mit allen Positionen und den Unterlagen (PDF, beim Vertrieb zusätzlich Excel) je Position.

**Verbesserungen 03.12.2026** (ohne Vertriebsansicht, ohne „Alles untereinander“, ohne vorkonfigurierte Vorlagen):
- **Ein Faden durch die Schritte:** Abteile & Maße → Ausstattung → Farben → **Innenausstattung** (mit Sonderausführung je Abteil) → **Zubehör** → Zusammenfassung → Anfrage. Erst der Spind selbst (alles in 3D), am Ende das Zubehör zum Dazukaufen. Wenig Text, keine Vorteils-Listen.
- **Innenausstattung und Sonderausführung je Abteil** (ein Schritt, 03.12.2026): oben „Alle gleich“ oder Abteil 1, 2, 3 … wählen (auch durch Klick auf das Abteil in 3D). Je Abteil **eine oder zwei Türen**, **Fachböden** nur in den 13 Einhängeschlitzen der Seiten- und Mittelwände (aus dem CAD: 197 … 1424 mm über dem Innenboden, ungleichmäßig), Ziehen springt von Schlitz zu Schlitz; eine **Kleiderstange** hängt immer unter einem Boden oder dem Deckel und wandert mit ihm; die **Trennwand transluzent** (1210 mm) hängt an der obersten Kleiderstange. Einen Schuhboden gibt es nicht. Danach die **Türfarbe** des Abteils (bei zwei Türen unten/oben). Für den ganzen Spind: **Schrägdach**, **Schloss** und **weitere Wünsche**; Korpusfarbe und Türfarbe für alle stehen im Schritt „Farben“. Was nicht zusammenpasst, ist in beide Richtungen ausgegraut: bei 400 mm gibt es keine 4 Abteile, bei 4 Abteilen keine 400 mm (das „i“ sagt, was zuerst zu ändern ist). Allgemein ist ein Wert grau, wenn er sonst still eine andere Wahl im selben Schritt umstellen würde.
- **Zubehör = Teile zum Dazukaufen, nicht im 3D-Fenster:** Schuhschale, Handtuchhalter, Handtuch- und Duschgelhalter, Schuh- und Badelatschenhalter, Handtuchbügel, zwei Kleiderbügel, Spindverbindungs-Set und **Handy-Ladeanschluss** (noch ohne Foto). Je Teil Foto (Schäfer Shop, `public/assets/img/zubehoer/`) und **+**; Teile „je Abteil“ starten mit der Abteilzahl, danach −/+. Geht als **Wunsch mit der Anfrage** an den Vertrieb (mit Shop-Artikelnummer, „Passung zum BA26 prüfen“), nicht als Produktmerkmal.
- **Warenkorb als Seitenleiste:** öffnet sich über den Wagen oben rechts und nach „In den Warenkorb“ (die neue Position leuchtet kurz auf); dort Stückzahl, Bearbeiten, Entfernen, „Weiteren Spind konfigurieren“ und „Unverbindlich anfragen“. **Einmal hineingelegt, bleibt ein Spind, wie er ist.** Nach „Bearbeiten“ steht über jedem Schritt „Spind n bearbeiten“ mit **Ersetzen** und **Als neuen Spind** (beides erst nach einer Änderung); × beendet das Bearbeiten ohne Speichern.
- **Szenen im echten Maßstab:** Umkleide, Werkhalle, Personalraum und Sichtbeton sind gestaltete Räume (`ba26-raum-*.glb`): ruhige Farben, Designerstücke statt fotorealistischer Fundstücke, die gestaltete Ecke direkt neben dem Spind. Ausstattung links und rechts rückt mit der Spindbreite mit. Keine Vergleichsperson (Jakob, 03.12.2026).
- **Räume (08.12.2026):** Die Seite startet beim ersten Besuch in der Umkleide statt im leeren Studio. Dreht man so, dass eine Wand oder die Decke aus der Kamera nicht zu sehen ist, blendet weich aus, was daran hängt (Tür, Fenster, Gardinen, Paneele, Logo, Leuchten, Unterzug); auf dem Boden Stehendes bleibt, außer es verdeckt den Spind stark. Boden, Wände und Decke sind genau so groß wie der Raum. In jedem Raum hängt das SCHÄFER-Logo in 3D – meist im Original-Blau, im Personalraum die Coils in Edelstahl. Pflanzen stehen in modernen Töpfen mit Erde bzw. direkt in der Erde der Pflanztröge.
- **Zusammenfassung (08.12.2026):** Die 3D-Ansicht bleibt; rechts daneben Titel, Typ, SCHÄFER-Code, „Preis auf Anfrage“ und die nächsten Schritte (Anfragen, Warenkorb, Speichern, Bilder). Der Pfeil „Bilder und Ihre Ausstattung“ führt nach unten: vier Renderings in der gewählten Umgebung (Studio → Umkleide; einmal je Ausführung berechnet, das 3D-Fenster steht solange still; per Klick groß, mit Blättern per Pfeil, Tastatur oder Wischen) und die gewählte Ausstattung in der Reihenfolge der Schritte mit Bild und „Ändern“.
- **Speichern:** Knopf in der Kopfleiste und in der Zusammenfassung. Großes Produktfoto des Spinds auf einem Grund, der sich nach der Türfarbe richtet – gerechnet wie im Katalog: lange Brennweite aus Augenhöhe (senkrechte Kanten bleiben senkrecht), Studiolicht und echter Bodenschatten an Füßen, Sockel bzw. Sitzbank; „Auf diesem Gerät merken“ (Merkliste) oder „SCHÄFER-Code kopieren“ bzw. „Konfigurationslink kopieren“.
- **Typ und Code kopieren:** In der Zusammenfassung steht neben Typenschlüssel und SCHÄFER-Code je ein Knopf „Kopieren“ (zeigt kurz „Kopiert“).
- **Nahaufnahmen beim Zeigen:** Fährt die Maus über eine Türausführung, zeigt die Vorschaublase den oberen Teil der Tür mit Prägung bzw. Lochung; beim Schloss das Schloss formatfüllend (Drehverschluss mit Knauf, Zylinderschloss mit Schlüssel), jeweils mit Streiflicht.
- **Sonderwunsch** (früher „Innenausstattung“): Einteilung und Ausführung je Abteil; oben der Hinweis, dass Sonderwünsche erst ab einer bestimmten Stückzahl umgesetzt werden und die Machbarkeit geprüft wird.
- **Telefon:** Die beiden Kopfleisten scrollen mit weg; das 3D-Fenster schwebt oben ohne weißen Rand, der Inhalt läuft darunter durch. Die Werkzeugleiste der 3D-Ansicht (Szene, Ansichten, Türen, Vollbild) steht hochkant am linken Rand – das Fenster ist niedriger, der Spind trotzdem größer, darunter bleibt mehr Platz für die Auswahl. In der Großansicht liegt sie wie am Rechner unten.
- **Fenster schmaler oder breiter ziehen:** Das Bild wird in derselben Bildschirmaktualisierung neu gezeichnet – kein Flackern; das ruhende, fein geglättete Bild folgt, sobald das Ziehen endet.
- **Doppel-Abteile:** Die linke Tür hat innen eine Anschlaglasche, die hinter die rechte greift; sie geht erst auf, wenn die rechte offen ist (`docs/KL26-3D-PLAN.md` Abschnitt 5).
- **Türstopper:** je Tür zwei Gummipuffer am Korpus (schließseitig oben und unten); die Tür dreht wie am echten Scharnier um die Vorderkante ihrer Bandseite (bündig im Rahmen, schwenkt nicht in den Rahmen) und öffnet bis 100°.
- Innenausstattung/Sonderausführung (`innen=`; ein altes `u250` für den früheren Schuhboden wird ignoriert) und Zubehör (`zub=`, z. B. `s3-v1` = 3 Schuhschalen, 1 Verbindungs-Set) reisen in Adresse, Merkliste, Rückgängig und Warenkorb; der Konfigurationscode deckt nur die Merkmale ab („Gilt für die Grundausführung“).

**Anfrage und Vertrieb:** Titel „Sonderausführung“, am Anfang der Nachricht die Einteilung je Abteil samt Trennwand und Türfarben sowie die Extras im Klartext; die Bilder zeigen die Ausführung. Der Konfigurationscode deckt nur die Merkmale ab – die Sonderausführung steckt im geteilten Link (`innen=`), in Merkliste und Rückgängig.

**Technik:** Datenform `betriebseinrichtung/gemeinsam/spind-innen.js` (Kurzform z. B. `e-a400-s1300-b1370-w0.1340-f5010_z-b325!d!s9005!lz!nSchubladen%20unten`; `a` = eigene Abteilbreite, `!l` = Schloss, `!n` = Wunsch; die Zahl der Abteile in der Kurzform zählt), 3D in `spind/bausatz.js` (Trennwand, geteilte Stange, Schrägdach, Türfarben, Bestückungsplaner), Bedienung `spind/innen-ui.js`, KI im Browser `spind/ki.js`, auf dem Server `betriebseinrichtung/server/ki.js` (Spind-Code, Schema nur mit Änderungen, `aenderungenAnwenden`) + `server/api/spind.js`, Gemini-Zugang `server/lib/gemini.js`. Arbeitsschuhe der Beispielbestückung: Modell von Antigravity, eingesetzt mit `node tools/ba26-schuhe-tauschen.mjs <schuhe.glb>`.
