# CLAUDE.md – SCHÄFER IT-Systems Konfigurator (eigenständig)

Eigener Ordner im Stil von `schaefer-configurator/` (Stand Dezember 2026), nur für die Produkte der IT-Systems. Er darf auf nichts außerhalb verweisen. Alle 3D-Modelle sind neu aus Katalogmaßen aufgebaut; Modelle aus den alten Konfiguratoren nicht übernehmen.

- **Nie direkt in `produkte/` ändern.** Der Inhalt wird erzeugt: `npm run produkte [-- id …]` aus `werkzeug/pakete/<id>/` (Merkmale, Regeln, Artikelnummern) und `werkzeug/bau/` (Bauteile).
- **Maße** stehen in `werkzeug/bau/masse.js`, jedes mit Klasse (K Katalog, N Norm, Z Zeichnung, F Foto, A Annahme, O offen) und Beleg. Kein Hauptmaß ohne Beleg eintragen, nichts schätzen und als belegt ausgeben. Danach `npm run register`.
- **Ein Bauteil** ist eine Konstruktion (Blech mit Umkantungen, Kantprofil, Drehteil) aus `werkzeug/bau/kern.js`. Daraus entstehen 3D-Ansicht, STEP und DXF-Abwicklung. Kein Bauteil nur für die Ansicht zeichnen, außer `still`, `beiwerk`, Rohr und Schild.
- **Zukaufteile** (Griffe, Scharniere, Verschluss, Füße, Kleinteile) sind CAD-Körper aus `werkzeug/cad/*.py`. Nach Änderungen `npm run cad [-- elock …]` (braucht FreeCAD), danach `npm run produkte`. Die Dateien in `werkzeug/bau/koerper/` und `werkzeug/cad/step/` nie von Hand ändern.
- **Prüfen:** `npm run modelle [-- id]` (baut alle Grundausführungen und Zufallsauswahlen), `npm run paket -- pruefen produkte/<id>`, `npm test`.
- **IS-1 Rack:** ein Produkt für alle Schrankarten (`werkzeug/pakete/is1.mjs`, `werkzeug/bau/is1.js`, `rack.js`). Nach Änderungen `npm run is1` (alle Kombinationen; `-- --teil=1/6` teilt auf mehrere Prozesse auf). Maße nicht nach Augenmaß ändern, sondern wie in `docs/IS1-VERMESSUNG.md` beschrieben.
- **Planung** (Bestückung, Kabel, Serverraum): `docs/PLANUNG.md`. IT-Technik in `technik.js` bleibt neutral, ohne Marken, und nie im Lieferumfang.
- **Startbilder:** `npm run startbilder` rendert sie aus den Modellen, danach `npm run produkte`.
- Logo: nur das vollständige SCHÄFER-Werke-Logo, keine Schriftzüge auf den Modellen. Ausnahme (Jakob, 22.12.2026): der Aufdruck „SCHÄFER IT-SYSTEMS“ auf dem Türgriff, wie auf den Originalfotos (`griff()` in `werkzeug/bau/is1.js`).
- **Programm ändern** nur, wenn es für alle Produkte gilt. Nichts Produktspezifisches in `app/`, `server/`, `gemeinsam/`. Kein Build-Schritt. Vertrag zwischen Oberfläche und Paket: `app/konfigurator/produkt.js`; er darf wachsen, aber nie brechen.
- Datenbank: `server/schema.sql` ist wiederholbar und wird nur ergänzt.
- Deutsch, einfache Sprache, wenig Text in der Oberfläche. Vor der Übergabe `npm test`.
