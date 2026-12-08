# Kleiderspind KL26 – Typen und Nummernsystem

Stand 07.12.2026. Grundlage sind die **Typenübersicht von SCHÄFER** („KL-Typen_Übersicht.xlsx“, 16 Grundtypen) und die **Tabelle der Möglichkeiten von Detlef Schilling** (E-Mail „Spind Konfigurator“). Früherer Name: Kleiderspind BA26. Die Produkt-ID in der Datenbank bleibt `kleiderspind-ba26`, damit Vorgänge, Konfigurationscodes und geteilte Links gültig bleiben.

## 1. Typenschlüssel (Typ)

Jede Grundausführung hat einen eindeutigen Typenschlüssel. Er steht im Konfigurator (Zusammenfassung, Warenkorb, Anfrage), in beiden Anfrage-E-Mails, im PDF und in der Bildermappe.

```
KL26-G 3/2 400 L ZS SBU G7016 T5010
│      │ │ │   │ │  │   │     └─ Frontoptik (Türfarbe):  T + RAL
│      │ │ │   │ │  │   └─ Gehäuseoptik:                G + RAL
│      │ │ │   │ │  └─ Bodenausführung:  0 bodenstehend · F Füße · S Sockel · SBU Sitzbank
│      │ │ │   │ └─ Schloss:            DV Drehverschluss · ZS Zylinderschloss
│      │ │ │   └─ Türausführung:        K Kiemenprägung · S S-Lochung · L Lochung durchgehend
│      │ │ └─ Breite je Abteil in mm:   300 · 400
│      │ └─ Höhen (Türen übereinander): 1 · 2 (folgt aus der Produktgruppe)
│      └─ Abteile nebeneinander:        2 · 3 · 4
└─ Produktgruppe:  KL26 · KL26-G · KL26-SW · KL26-W4FB · KL26-W8FB
```

Ältere Stände ohne Produktgruppe (Links, Merklisten, Warenkörbe, Raumplaner-Projekte, Codes `KLEID-…`) ordnet die Engine selbst zu: Das Merkmal „Produktgruppe“ hat `defaultWhen` – fehlt die Gruppe und ist die Fachhöhe „halb“, gilt KL26-G, sonst KL26. Das wirkt im Browser und auf dem Server gleich.

Gebaut wird er in der Regel-Engine aus der Vorlage `numbering.typeKey` des Produkts (`data/seed/products/11-kleiderspind-ba26.json`), aus den Codes der gewählten Werte. Codes und Reihenfolge der Stellen folgen der Tabelle von Detlef Schilling.

**Konfigurationscode** (z. B. `KL26-S067JZSD-W`): zusätzlich je Konfiguration, mit Prüfzeichen; er deckt auch Sonderausführungen ab (Innenausstattung, Sonderfarben, Wünsche), die der Typenschlüssel nicht abbildet. Codes von vor KL26 (`KLEID-…`) bleiben gültig.

## 2. Produktgruppen

| Gruppe | Aufbau | Größen |
|---|---|---|
| KL26 | je Abteil eine durchgehende Tür, Hutboden, Kleiderstange, 3 Haken | 300 mm: 2–4 Abteile · 400 mm: 2–3 Abteile |
| KL26-G | je Abteil zwei Türen übereinander, Trennboden, je Fach eine Kleiderstange | wie KL26 |
| KL26-SW | Doppel-Abteile (2 × 300 mm): links Straßen-, rechts Arbeitskleidung, je Hutboden und Kleiderstange | 2 oder 4 Abteile à 300 mm |
| KL26-W4FB | Doppel-Abteile: links Hutboden und Kleiderstange, rechts 4 Fachböden | 2 oder 4 Abteile à 300 mm |
| KL26-W8FB | Doppel-Abteile: links und rechts je 4 Fachböden | 2 oder 4 Abteile à 300 mm |

Regeln im Produkt: G ⇒ Höhen 2, alle anderen ⇒ Höhen 1; Doppel-Abteile nur 300 mm und 2 oder 4 Abteile; 400 mm höchstens 3 Abteile. Alle 17.280 erlaubten Kombinationen haben verschiedene Typenschlüssel (Test `tests/kl26-typen.test.mjs`, prüft auch alle 16 Typen der Excel-Liste wörtlich).

Zwei Schreibfehler der Excel-Liste sind berichtigt: Zeile 13 „KL26-SW 4/1 300 **SW** K …“ (doppeltes SW) und Zeile 15 „KL26-**4FB** 4/1 …“ (gemeint KL26-W4FB).

## 3. 3D

- KL26, KL26-G: echte CAD-Teile (unverändert).
- Doppel-Abteile: zwei Abteile, die Türen schlagen zueinander und treffen sich mit 3 mm Fuge ohne Steg (wie Schäfer Shop Select „Kleiderspind, 4 Türen“; Mittelwand im Paar zurückgesetzt). Die rechte Tür trägt das **einzige Schloss** an der Fuge, die linke ist gespiegelt **ohne Schloss und Schlossloch**. Hängen zwei gegenläufige Türen an derselben Mittelwand (4/1: Tür 2 und 3), öffnen sie höchstens 90°, sonst 100°. Bauplan mit Quellen: `docs/KL26-3D-PLAN.md`.
- 4 Fachböden: in den CAD-Einhängeschlitzen 308 / 643 / 978 / 1369 mm (Mitte über Innenboden); der oberste fluchtet mit dem Hutboden wie bei Select und in der Skizze der Typenübersicht → fünf Fächer mit 296 / 310 / 310 / 366 / 246 mm lichter Höhe.
- Drehverschluss (DV): CAD-Teil. Zylinderschloss (ZS): **geschätzt** (Rosette Ø 23 mm, Kern Ø 17 mm, im selben Türloch), bis CAD vorliegt.

## 4. Offene Punkte (mit Detlef Schilling klären)

1. In seiner Tabelle stehen auch **1 Abteil** und **600 mm** Breite je Abteil – in der Excel-Liste kommen sie nicht vor. Sind das eigene Typen (z. B. KL26 1/1 600)? Dafür fehlen CAD-Türen; bis zur Klärung nicht wählbar.
2. **Doppel-Abteile**: So gebaut wie bei allen Vergleichsherstellern (ein Schloss rechts, linke Tür ohne Schloss). Offen: wie die linke Tür innen gehalten wird (Lasche, Überschlag); ein Foto oder CAD-Export reicht.
3. **Zylinderschloss**: CAD-Teil oder Datenblatt des verwendeten Schlosses.
4. **SAP**: Materialnummern je Typ (bisher ein Grundartikel `B84000022235` für alle Ausführungen).

## 5. Live schalten

Geht **automatisch**: Beim ersten Aufruf nach dem Deployment stellt die App das veröffentlichte Produkt selbst um (`catalogService.seedUmstellen()`, ausgelöst von „_umstellung“ in der Startdatei). Sie übernimmt Name, Gruppen, Merkmale, Regeln und Nummernkreis als neue Produktversion (Notiz „Umstellung auf KL26 …“, veröffentlicht von „Umstellung kl26“). 3D-Modell, Artikelnummern, Bilder und Anordnung bleiben, wie im Mitarbeiterbereich gepflegt.

- Läuft genau einmal (Kennung `umstellung: "kl26"` in der Version); spätere Änderungen im Mitarbeiterbereich werden nicht überschrieben.
- Gibt es gerade einen offenen Entwurf, wartet die Umstellung bis zum nächsten Start nach dem Veröffentlichen oder Verwerfen.
- Ein Fehler lässt die Seite nie ausfallen (nur Eintrag im Funktionsprotokoll).
- Zurück: Mitarbeiterbereich → Produkt → Versionen → vorige Version als Entwurf holen und veröffentlichen.
- Von Hand ansehen oder auslösen: `DATABASE_URL="…" npm run kl26` bzw. `… -- --ausfuehren`.

## 6. Sichtprüfung (07.12.2026, Chrome auf dem Heim-PC)

| | |
|---|---|
| ![Einstieg](bilder/kl26/01-start.png) Einstieg mit Produktgruppen | ![KL26](bilder/kl26/10-kl26-3x300-offen.png) KL26 3/1 300, offen |
| ![KL26-G](bilder/kl26/11-kl26g-3x400-sitzbank-offen.png) KL26-G 3/2 400, Sitzbank | ![KL26-SW](bilder/kl26/12-sw-4x300-offen.png) KL26-SW 4/1 300: Straße links, Arbeit rechts |
| ![KL26-W4FB](bilder/kl26/13-w4fb-4x300-offen.png) KL26-W4FB 4/1 300 | ![KL26-W8FB](bilder/kl26/22-w8fb-offen.png) KL26-W8FB 4/1 300 |
| ![ZS](bilder/kl26/24-zs-makro.png) Zylinderschloss (geschätzt) | ![DV](bilder/kl26/25-dv-makro.png) Drehverschluss (CAD) |
| ![Typ](bilder/kl26/27-zus-typ-unten.png) Zusammenfassung mit Typ | ![W8FB ZS](bilder/kl26/14-w8fb-2x300-zs-zu.png) KL26-W8FB 2/1 300 ZS, geschlossen |
