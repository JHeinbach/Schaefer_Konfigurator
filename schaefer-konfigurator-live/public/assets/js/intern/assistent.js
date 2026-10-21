/* =====================================================================
   Mitarbeiterbereich – Produkt-Assistent (neue Produkte anlegen und pflegen)
   ---------------------------------------------------------------------
   Inhalt
     1. Zustand, Laden, Rechte
     2. Speichern: automatisch nach jeder Änderung, mit Konfliktschutz (Revision)
     3. Prüfung: sofort im Browser (shared/product-check.js) + Modellprüfung vom Server
     4. Rahmen: Schrittleiste mit Fehlerzählern, Speicherstand, Befunde des Schritts
     5. Schritt 1 Grunddaten       – Name, Texte, Kennwerte, Produktbilder
     6. Schritt 2 3D-Darstellung   – Baukasten (Einstellgrößen ↔ Merkmale) oder GLB
                                     (Upload → Optimierung → Bericht → Zuordnungen) oder Bilder
     7. Schritt 3 Auswahl          – Kategorien, Merkmale, Werte (IDs entstehen automatisch)
     8. Schritt 4 Regeln           – „Wenn … dann …“ mit Pflicht-Begründung für Kunden
     9. Schritt 5 Artikel & Preise – Grundartikel-Tabelle (alle Kombinationen erzeugen,
                                     aus Excel einfügen, Preise gesammelt setzen), Aufpreise
    10. Schritt 6 Prüfen & Veröffentlichen – Befundliste mit „Beheben“, Stichprobe,
                                     Vorlagen, Vorschau, Veröffentlichen, Versionen, Status
    11. Aktionen (Klicks) und Datenbindung (Eingaben)
    12. 3D-Vorschau

   Grundsätze: Kurzbezeichnungen (IDs) werden aus dem Namen erzeugt und danach
   nicht mehr geändert – so können Umbenennungen nichts kaputt machen. Beim
   Löschen von Merkmalen/Werten werden alle Verweise mit entfernt und vorher
   angezeigt. Jeder Befund nennt den Lösungsweg.
   ===================================================================== */
import { app, go, pageHead, helpBox, noteBox, fail, esc, icon, api, toast, $, $$ } from './app.js';
import { openDialog, confirmDialog, promptDialog, relTime, fmtDateTime, fmtEUR, errHtml, debounce } from '../ui.js';
import { checkProduct, STEPS } from '/shared/product-check.js';
import { evaluate, describeRule, renderTemplate, charById, valueOf, nameOf, combinationCount } from '/shared/engine.js';
import { BUILDERS, builderById } from '/shared/builders-meta.js';
import { COMPONENT_LIMIT } from '/shared/model-assembly.js';
