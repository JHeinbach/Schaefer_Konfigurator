# Stellschrauben des Konfigurators

Hier stehen alle Werte, die man gezielt einstellt, nach Thema geordnet. Jeder Eintrag verweist auf die Stelle im Code, an der der Wert steht. Dort erklärt ein Kommentar, was passiert, wenn man ihn erhöht oder senkt, und welcher Bereich sinnvoll ist.

- **Woher kommt ein Wert?** Steht in der Spalte „Wirkung“ nichts anderes, ist der Wert fest im Code. `.env` bedeutet: Er wird über eine Umgebungsvariable eingestellt (Vorlage `.env.example`). „Paket“ bedeutet: Ein Produktpaket kann ihn in `produkt.json` oder `aufbau.js` überschreiben.
- **Zeilennummern** gelten für den Stand, mit dem diese Datei entstanden ist. Nach Änderungen im Code findet man die Stelle über den Namen in der ersten Spalte.
- **Einheiten:** Die Oberfläche rechnet in Metern (three.js), Produktpakete und Texte in Millimetern. Zeiten sind in Millisekunden angegeben, wenn nichts anderes dabeisteht.

## Aussehen und Licht

| Wert | Stelle | Einheit | Wirkung |
|---|---|---|---|
| Tonwertabbildung `NeutralToneMapping` | [product-stage.js:61](../app/buehne/product-stage.js#L61) | – | Farben bleiben nahe an RAL, Lichter laufen weich aus |
| Belichtung `toneMappingExposure` | [product-stage.js:62](../app/buehne/product-stage.js#L62) | Faktor | Nur Startwert. Wirksam ist `exposure` je Raum (siehe unten) |
| Hintergrund je Raum `BG` | [product-stage.js:76](../app/buehne/product-stage.js#L76) | Hex | Studio `#ECEEF0` muss zum Studioboden in szenen.js passen. Paket: `raeume[].farbe` |
| Lichtraum der Spiegelungen (`soft(…)`) | [product-stage.js:108](../app/buehne/product-stage.js#L108) | m, Stärke-Faktor | Hellere Flächen ergeben hellere Glanzlichter und mehr Grundlicht |
| Unschärfe der Umgebung | [product-stage.js:116](../app/buehne/product-stage.js#L116) | sigma | Größer = weichere Spiegelungen |
| Startwerte der Lichter hemi/key/rim/fill | [product-stage.js:136](../app/buehne/product-stage.js#L136)–147 | Intensität | Gelten nur bis zum ersten `setEnvironment()` |
| **Licht je Raum** (`env`, `hemi`, `key`, `tint`, `rim`, `exposure`) | [product-stage.js:1099](../app/buehne/product-stage.js#L1099) | Intensität, Hex, Faktor | Die wirksamen Werte. `fill` = 25 % von `key`. Paket: `raeume[].licht` (wird nicht geprüft) |
| Kantenlicht `rim` | [product-stage.js:1109](../app/buehne/product-stage.js#L1109) | Intensität | Raum 0,42, Studio 0,35 |
| Richtung des Hauptlichts `SUN` | [product-stage.js:584](../app/buehne/product-stage.js#L584), [1107](../app/buehne/product-stage.js#L1107) | m (Vektor) | Bestimmt Schattenrichtung und -länge; Raum (−3 \| 8 \| 5) |
| Schattenkarte | [product-stage.js:142](../app/buehne/product-stage.js#L142), [236](../app/buehne/product-stage.js#L236) | px, m | 1024/2048/4096 je Qualität; bias −0,00025, normalBias 0,015, radius 6 |
| Schattenausschnitt | [product-stage.js:590](../app/buehne/product-stage.js#L590) | m | 1,5 × Kameraabstand, mindestens 0,45 m |
| Bodenschatten `opacity` | [product-stage.js:151](../app/buehne/product-stage.js#L151) | 0–1 | 0,2. Höher = dunkler |
| Umgebungsverdeckung (GTAO) | [product-stage.js:179](../app/buehne/product-stage.js#L179), [181](../app/buehne/product-stage.js#L181), [205](../app/buehne/product-stage.js#L205) | m, Anzahl, 0–1 | Radius 4,5 % des Abstands (0,012–0,12 m); Stärke `blendIntensity` 0,55 |
| Pixeldichte live/Standbild | [product-stage.js:232](../app/buehne/product-stage.js#L232) | Faktor | standard 1/1, high ≤ 1,25/≤ 2, ultra ≤ 1,5/≤ 3 |
| Durchläufe des Standbilds `accSamples` | [product-stage.js:649](../app/buehne/product-stage.js#L649) | Anzahl | 4/20/32. Mehr = glatter, mehr GPU-Last |
| Ruhezeit bis zum Standbild `REST_MS`, `FADE` | [product-stage.js:646](../app/buehne/product-stage.js#L646) | ms, Durchläufe | 140 ms, Überblendung über 6 Durchläufe |
| Adaptive Auflösung | [product-stage.js:745](../app/buehne/product-stage.js#L745) | ms je Bild | Senken ab 24 ms, Heben unter 18,5 ms; Untergrenze 0,6 |
| Qualität Standard | [app.js:156](../app/konfigurator/app.js#L156) | standard/high/ultra | `high`. Wird im Browser gemerkt (`ks-qualitaet`, nur mit Einwilligung) |
| Licht freigestellter Bilder (editorial) | [product-stage.js:920](../app/buehne/product-stage.js#L920) | Intensität | Unabhängig vom Raum |
| Pulverbeschichtung | [kit.js:62](../app/buehne/kit.js#L62), [98](../app/buehne/kit.js#L98) | 1/m, 0–1 | Körnung 650/m (metallic 900), Rauheit 0,48 (matt 0,62), Klarlack 0,28 |
| Feste Materialien (Zink, Chrom …) | [kit.js:108](../app/buehne/kit.js#L108) | Hex, 0–1 | Gelten für alle Produkte |
| Holzdekore | [farben.js:32](../gemeinsam/farben.js#L32), [kit.js:181](../app/buehne/kit.js#L181) | RGB, Faktoren | Ringe, Poren, Holzstrahlen, Verzug, Rauheit |
| RAL-Farben | [farben.js:14](../gemeinsam/farben.js#L14) | Hex | Neue Farbe hier ergänzen; sie erscheint dann in allen Produkten als Farbfeld |
| Markenfarben der Oberfläche | [konfigurator.css:26](../app/konfigurator/konfigurator.css#L26) | Hex, px, s | `--brand` usw. Das Blau steht auch in den Mails, im PDF und in kit/app.js |
| Vorschaublase | [vorschau.js:21](../app/konfigurator/vorschau.js#L21) | px, Anzahl | 520 × 390 px, 80 Bilder gemerkt |
| Admin-Vorschau (eigenes Licht) | [admin/vorschau.js:53](../app/admin/vorschau.js#L53) | Faktor | ACES mit Belichtung 1,14, also anders als die Bühne |

## Kamera

| Wert | Stelle | Einheit | Wirkung |
|---|---|---|---|
| Öffnungswinkel, near/far, Start | [product-stage.js:83](../app/buehne/product-stage.js#L83) | Grad, m | 28°. Größer = mehr im Bild, stärkere Perspektive |
| Abstand, Polwinkel, Empfindlichkeit | [product-stage.js:88](../app/buehne/product-stage.js#L88) | m, rad, Faktor | min 0,08 m, max 40 m (danach je Modell ≥ 3,5 m, [1065](../app/buehne/product-stage.js#L1065)) |
| Nahbereich (near mit dem Abstand) | [product-stage.js:728](../app/buehne/product-stage.js#L728) | m | near = 1,2 % des Abstands (0,0015–0,05 m) |
| Blickrichtungen `VIEWS` | [product-stage.js:337](../app/buehne/product-stage.js#L337) | Vektor | Paket: eigene Ansichten über `b.fertig({ ansichten })` |
| Ansichten der Bilder `BASE_SHOTS` | [product-stage.js:796](../app/buehne/product-stage.js#L796) | Vektor, Faktor | `pad` = Luft um das Produkt |
| Kamerafahrt | [product-stage.js:340](../app/buehne/product-stage.js#L340), [872](../app/buehne/product-stage.js#L872) | ms | 900 ms; automatisch 480–1050 ms |
| Zoom je Mausrad | [product-stage.js:497](../app/buehne/product-stage.js#L497) | Faktor je px | 100 px = 5 % |
| Rückführung beim Herauszoomen `FIT_PAD` | [product-stage.js:1037](../app/buehne/product-stage.js#L1037) | Faktor | 24 % Luft |
| Nebel | [product-stage.js:1080](../app/buehne/product-stage.js#L1080) | m | Beginnt hinter der weitesten Kameraposition |
| Automatische Drehung | [product-stage.js:1302](../app/buehne/product-stage.js#L1302), [product-controls.js:29](../app/buehne/product-controls.js#L29) | rad/s | 0,5 → 3°/s |
| Dämpfung der Eingaben | [product-controls.js:68](../app/buehne/product-controls.js#L68), [camera-framing.js:19](../app/buehne/camera-framing.js#L19) | 1/s | 65 (Drehen), 32 (Rad). Höher = weniger Nachlauf |
| Weiches Ende beim Herauszoomen | [product-controls.js:51](../app/buehne/product-controls.js#L51) | Anteil | Ab 62 % der Höchstweite |
| Türfeder | [product-stage.js:279](../app/buehne/product-stage.js#L279) | 1/s² | Steifigkeit 34, Dämpfung 0,9 × kritisch |
| Ränder des Bildausschnitts | [app.js:227](../app/konfigurator/app.js#L227), [rahmen.js:57](../app/konfigurator/rahmen.js#L57) | px, Anteil | 5,5 % der kürzeren Seite (≥ 16 px); Standard 6 % |
| Eigener Zoom rastet ein | [app.js:264](../app/konfigurator/app.js#L264) | Anteil | Unter 8 % Abweichung zurück auf die Einpassung |
| Prüfung der Klickpunkte | [model-buttons.js:56](../app/buehne/model-buttons.js#L56) | ms | Höchstens alle 150 ms |
| Telefon-Grenze | [fenster.js:18](../app/konfigurator/fenster.js#L18) | px | 759 px, gleich wie in konfigurator-mobil.css |

## Räume

| Wert | Stelle | Einheit | Wirkung |
|---|---|---|---|
| Eingebaute Räume | [szenen.js:25](../app/konfigurator/szenen.js#L25) | Namen | Gleiche Liste: `RAEUME` in [paket.js](../gemeinsam/paket.js), `BG` und `light` in product-stage.js. Paket: `umgebungen`, `raeume`, `umgebung` |
| Ein- und Ausblenden | [szenen.js:27](../app/konfigurator/szenen.js#L27) | ms | 240 |
| Spiegelungen im Raum | [szenen.js:54](../app/konfigurator/szenen.js#L54) | 0–1 | Höchstens 0,55 |
| Raummaße und Abstände | [szenen.js:69](../app/konfigurator/szenen.js#L69) | m | Standardwerte; das Raummodell überschreibt sie mit extras |
| Studioboden | [szenen.js:83](../app/konfigurator/szenen.js#L83) | m, Hex | 200 × 200 m, `#ECEEF0` |
| Rückwand hinter dem Produkt | [szenen.js:100](../app/konfigurator/szenen.js#L100) | m | 3 cm |
| Verdeckung durch Möbel | [szenen.js:206](../app/konfigurator/szenen.js#L206), [178](../app/konfigurator/szenen.js#L178) | Anteil, m | Aus ab 28 % bzw. 40 % Verdeckung; flach < 0,1 m, niedrig < 1,2 m |
| Textur-Kachel | [szenen.js:231](../app/konfigurator/szenen.js#L231) | m | 2 × 2 |
| Räume vorladen | [app.js:200](../app/konfigurator/app.js#L200) | ms | 2500 nach dem ersten Bild; nicht im Datensparmodus |
| Höhere Qualität nachschalten | [app.js:212](../app/konfigurator/app.js#L212) | ms | 2500, ohne Eingabe seit 1500 ms |

## Bilder und Downloads

| Wert | Stelle | Einheit | Wirkung |
|---|---|---|---|
| 4K/8K | [app.js:575](../app/konfigurator/app.js#L575) | px, Durchläufe | 3840 × 2160 mit 48, 7680 × 4320 mit 32 |
| Großes Rendering | [product-stage.js:1161](../app/buehne/product-stage.js#L1161), [1186](../app/buehne/product-stage.js#L1186) | Durchläufe, px | 64 je Kachel, Kacheln höchstens 2048 px |
| Galerie der Zusammenfassung | [app.js:799](../app/konfigurator/app.js#L799), [892](../app/konfigurator/app.js#L892) | Seitenverhältnis, px | 1680 bzw. 1120 px breit, 14 Durchläufe |
| Produktfoto im Speichern-Dialog | [app.js:958](../app/konfigurator/app.js#L958) | px, Grad | 2100 × 1500 px, Brennweite 18° |
| Bild im Warenkorb | [app.js:1204](../app/konfigurator/app.js#L1204) | px, Zeichen | 640 × 480, höchstens 70 000 Zeichen |
| Bilder der Anfrage | [app.js:1321](../app/konfigurator/app.js#L1321) | px, Zeichen | 1200 × 900 (≤ 390 000), Zusatzansichten 900 × 900 (≤ 220 000) |
| Meldungen | [app.js:81](../app/konfigurator/app.js#L81) | ms | 3400, Fehler 6500 |
| Merkliste, Rückgängig | [extras.js:25](../app/konfigurator/extras.js#L25), [17](../app/konfigurator/extras.js#L17) | Anzahl | 24 Einträge, 60 Schritte |

## Anfragen und Mail

| Wert | Stelle | Einheit | Wirkung |
|---|---|---|---|
| SMTP (Host, Port, Login, Absender) | [einstellungen.js:50](../server/einstellungen.js#L50) | – | `.env` (SMTP_…, MAIL_VON). Werte im Admin-Bereich haben Vorrang |
| Erlaubte Ports | [mail.js:24](../server/mail.js#L24) | Port | 465, 587, 2525; gleiche Liste im Admin-Formular (admin.js) |
| Zeitgrenzen SMTP | [mail.js:55](../server/mail.js#L55) | ms | 10 000 / 10 000 / 30 000. Die Anfrage wartet auf den Versand |
| Positionen je Anfrage | [anfragen.js:22](../server/anfragen.js#L22) | Stück | 12; gleich in [warenkorb.js (Server)](../server/warenkorb.js#L19) und [warenkorb.js (Oberfläche)](../app/konfigurator/warenkorb.js#L25) |
| Bildgrößen der Anfrage | [anfragen.js:57](../server/anfragen.js#L57) | Zeichen | Positionsbild 400 000, Zusatzbilder 300 000 |
| Admin-Liste der Anfragen | [anfragen.js:114](../server/anfragen.js#L114) | Anzahl | 1000 neueste |
| Geschäftsbereiche (Standard) | [bereiche.js:17](../server/bereiche.js#L17) | – | Telefon und Empfänger; im Admin-Bereich pflegen. Paket: `bereich` |
| Plattform (Name, Logo im PDF) | [bereiche.js:15](../server/bereiche.js#L15) | Pfad | – |
| Mailfarben, Ränder | [mail-vorlagen.js:29](../server/vorlagen/mail-vorlagen.js#L29), [50](../server/vorlagen/mail-vorlagen.js#L50) | Hex, px | Karte höchstens 640 px |
| PDF: Farben, Seitenränder | [pdf-angebot.js:158](../server/vorlagen/pdf-angebot.js#L158), [205](../server/vorlagen/pdf-angebot.js#L205) | Hex, pt | Rand 50 pt |
| Zusage „zwei Werktage“ | [mail-vorlagen.js](../server/vorlagen/mail-vorlagen.js), [pdf-angebot.js:350](../server/vorlagen/pdf-angebot.js#L350), [texte.js:15](../app/konfigurator/texte.js#L15) | Text | Steht an drei Stellen |

## Sicherheit und Grenzen

| Wert | Stelle | Einheit | Wirkung |
|---|---|---|---|
| Tagesgrenzen Anfragen/Mails | [einstellungen.js:49](../server/einstellungen.js#L49) | Stück je 24 h | `.env` ANFRAGEN_PRO_TAG (500), MAILS_PRO_TAG (600); je Kunden-Adresse fest 5 |
| Vorfilter je Netz | [vorfilter.js:25](../server/vorfilter.js#L25), [27](../server/vorfilter.js#L27) | Aufrufe/min | Lesen 600, Schreiben 120; 50 000 Netze im Speicher |
| Drosseln Anmeldung und Codes | [konten.js:130](../server/konten.js#L130), [136](../server/konten.js#L136) | Versuche/15 min | IP 30, E-Mail 10, Code 5 (Tag 30) |
| Drosseln öffentlich | [api.js:56](../server/api.js#L56)–[82](../server/api.js#L82), [133](../server/api.js#L133) | Versuche/15 min | Nummer 200, Code-Suche 60, Warenkorb 20/120, falsche Schlüssel 30, Anfrage 6 (Tag 30, je E-Mail 8), Einladung 30, Mail 30 |
| Drossel Zugangspasswort | [zugang.js:40](../server/zugang.js#L40) | Versuche/15 min | 20 je IP |
| Sitzung | [konten.js:25](../server/konten.js#L25) | Tage, Stunden | Höchstens 7 Tage, 12 h ohne Aktivität |
| Einladung | [konten.js:70](../server/konten.js#L70) | Tage | 7, einmal gültig |
| Passwortlängen | [konten.js:92](../server/konten.js#L92), [zugang.js:48](../server/zugang.js#L48) | Zeichen | Konto ≥ 12, Entwicklerpasswort ≥ 8 |
| scrypt | [konten.js:29](../server/konten.js#L29) | – | N 32768, r 8. Eine Änderung braucht eine Übergangsregel |
| Aufräumen der Drosseltabelle | [konten.js:55](../server/konten.js#L55) | Anteil | Bei 1 % der Aufrufe |
| Zugangscookie (Vorschauschutz) | [einstellungen.js:47](../server/einstellungen.js#L47) | Tage | `.env` ZUGANG_PASSWORT, ZUGANG_TAGE (3, 1–90) |
| Warenkorb-Schlüssel | [warenkorb.js:23](../server/warenkorb.js#L23), [73](../server/warenkorb.js#L73) | Zeichen | Mindeststufen; Bild ≤ 160 000 Zeichen |
| Größe je Aufruf | [api.js:75](../server/api.js#L75) und daneben | Byte | Anfrage 4 MB, Warenkorb 2,5 MB, Admin meist 8–64 KB |
| Upload-Teil `TEIL` | [api.js:102](../server/api.js#L102), [admin/paket.js:49](../app/admin/paket.js#L49) | Byte | 4 MB an beiden Stellen; unter der 4,5-MB-Grenze von Vercel |
| Paketgrenzen `MAX` | [paket.js:22](../gemeinsam/paket.js#L22) | Stück, Byte | 300 Dateien, 150 MB je Datei, 400 MB zusammen (Meldungstexte nennen die Zahlen fest) |
| Hinweis „großes Modell“ | [paket.js:64](../gemeinsam/paket.js#L64) | MB | Ab 12 MB |
| Teileverwaltung | [server/teile.js:60](../server/teile.js#L60), [142](../server/teile.js#L142), [modell.js:178](../server/modell.js#L178) | px, Stück, %, mm | Bild ≤ 64 MP, ≤ 60 Varianten, Größe 1–1000 %, Versatz ±10 000 mm |
| Achsen der Teileregeln | [regeln.js:21](../gemeinsam/regeln.js#L21) | %, mm, Grad | Wie oben; Drehung ±360° |
| Engine | [engine.js:223](../gemeinsam/engine.js#L223), [741](../gemeinsam/engine.js#L741), [485](../gemeinsam/engine.js#L485) | Anzahl, Anteil | 16 Durchgänge, 300 Stichproben, MwSt. 0,19 (Paket: `pricing.vat`) |

## Server und Umgebung

| Wert | Stelle | Einheit | Wirkung |
|---|---|---|---|
| PORT, ADRESSE, HINTER_PROXY | [einstellungen.js:42](../server/einstellungen.js#L42) | Port, URL | `.env`. https in ADRESSE schaltet sichere Cookies und HSTS ein |
| DATEN, DATABASE_URL | [einstellungen.js:43](../server/einstellungen.js#L43) | Pfad, URL | `.env`. Ohne DATABASE_URL wird PGlite im Ordner DATEN genutzt |
| GEHEIMNIS, BLOB_READ_WRITE_TOKEN | [einstellungen.js](../server/einstellungen.js), [.env.example](../.env.example) | Text | Auf Vercel Pflicht (server/start.js prüft beim Start) |
| Zeitgrenzen des HTTP-Servers | [start.js:117](../server/start.js#L117) | ms | Anfrage 10 min, Kopfzeilen 30 s (Vercel: `maxDuration` 300 s in vercel.json) |
| Zwischenspeicher der Paketdateien | [start.js:59](../server/start.js#L59) | s | 1 Jahr (Adresse enthält die Prüfsumme) |
| Statische Dateien | [http.js:162](../server/http.js#L162) | s | Code: jedes Mal prüfen, sonst 1 Tag |
| HSTS | [http.js:108](../server/http.js#L108) | s | 1 Jahr, nur bei https |
| Kurzspeicher für Gäste | [kurzspeicher.js:13](../server/kurzspeicher.js#L13), [21](../server/kurzspeicher.js#L21) | Anzahl, ms | 500 Schlüssel, 20 s |
| Datenbank-Verbindungen | [db.js:26](../server/db.js#L26) | Anzahl, ms | Vercel 4, sonst 10; freie nach 10 s schließen |

## Produktpaket KL26 (Beispiele für Paketwerte)

| Wert | Stelle | Einheit | Wirkung |
|---|---|---|---|
| Innenmaße, Grenzen der Sonderausführung | [spind-innen.js:23](../produkte/kl26/spind-innen.js#L23) | mm, Stück | Hutboden, Stange, 1–6 Abteile, Wunschtext ≤ 400 Zeichen |
| Einhängeschlitze | [spind-innen.js:46](../produkte/kl26/spind-innen.js#L46) | mm | 13 Schlitze aus dem CAD |
| Fachböden je Abteil | [spind-innen.js:74](../produkte/kl26/spind-innen.js#L74) | Stück | 5 |
| Türwinkel | [spind-innen.js:66](../produkte/kl26/spind-innen.js#L66) | Grad | 100, gegenläufige Paare 90 |
| Zubehör je Teil | [spind-zubehoer.js:31](../produkte/kl26/spind-zubehoer.js#L31) | Stück | 99 |
| Geschätzte Maße (Dach, Fuge, Lasche, Scharnier, Zylinderschloss) | [bausatz.js:314](../produkte/kl26/bausatz.js#L314)–[443](../produkte/kl26/bausatz.js#L443) | m | Annahmen ohne Zeichnung, im Code als GESCHÄTZT markiert |
| Standardwerte des Baukastens für alle Pakete | [baukasten.js:115](../app/konfigurator/baukasten.js#L115)–121 | Grad, mm | Tür 100°, Auszug/Hub 400 mm, Lochfeld Ø 5 mm in 8 mm Teilung |

## Sonstiges

| Wert | Stelle | Einheit | Wirkung |
|---|---|---|---|
| Wechsel der Startseiten-Kacheln | [start.js:16](../app/start/start.js#L16) | ms | 3600 |
| Kategorien ab | [start.js:52](../app/start/start.js#L52) | Stück | 5 Produkte aus mindestens 2 Kategorien |
| Beratungsnummer bei Fehlern | [start.js:66](../app/start/start.js#L66) | Text | Fest im Code (wie der Standard in bereiche.js) |
| Datenschutz-Link | [app.js:36](../app/konfigurator/app.js#L36), [einwilligung.js](../app/einwilligung.js) | URL | An zwei Stellen |
| Ecke des Einwilligungsfensters | [einwilligung.js:44](../app/einwilligung.js#L44) | left/right | – |
