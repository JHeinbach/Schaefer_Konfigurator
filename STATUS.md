# STATUS – SCHÄFER Konfigurator

Kurzer Stand für den nächsten Agenten oder das andere Gerät. Neue Einträge oben, höchstens fünf; ältere wandern nach `archiv/STATUS-verlauf-*.md`. Maßgeblich ist der Code und `git log`.

## Aktueller Stand (28.10.2026)

- Live: `schaefer-konfigurator-live/` auf Vercel (`konfig.hnbdev.de`), Datenbank Supabase. Rack-Bereich unter `/rack`.
- Offene Pull Requests: #51 → #52 → #53 → #54 Produktanlage (aufeinander aufbauend, Reihenfolge einhalten), #50 Konfigurations-Studio, #41 Gesamtanimationen, #32 KI-Import (Codex), #14 Live-Zusammenarbeit, #13 alter STATUS-Stand.
- Vollständiger Verlauf bis 28.10.2026: [`archiv/STATUS-verlauf-bis-2026-10-28.md`](archiv/STATUS-verlauf-bis-2026-10-28.md).

## Letzte Einträge

<!-- claude:zugang-bereiche-20261027:start -->
### Entwicklerpasswort alle 3 Tage, Mitarbeiter nach Bereichen – 27.10.2026, 18:55 (Europe/Berlin), Claude Code

- **Auftrag (Jakob, Prompt #492117):** Entwicklerpasswort im Browser etwa alle 3 Tage neu eingeben, damit nicht dauerhaft jeder ohne reinkommt und kontrolliert wird, wer reinkommt. Mitarbeiter auf die Konfiguratoren Betriebseinrichtungen und IT Systems aufteilen; Verwaltung greift auf beide zu.
- **Umsetzung:** Zugang mit Entwicklerpasswort gilt 3 Tage (`ZUGANG_TAGE`, 1–7); länger gültige Alt-Cookies lehnen Middleware und Server sofort ab. Eingaben (erteilt, Fehlversuch, Sperre) mit Netzadresse und Gerät protokolliert, Liste der letzten 30 Tage unter „Zugangscodes“ (nur Verwaltung). Migration 0011 `profiles.staff_area` (betrieb | rack | beide, Bestand = beide); Auswahl „Bereich“ in Team & Freischaltung; Verwaltung immer beide. Server prüft Bereich bei Listen, Kennzahlen, Suche, Aufgaben, Vorgängen (`staffScope`), Produkten und `/rack`; Mitarbeiterbereich leitet in den eigenen Bereich um.
- **Prüfungen (lokal, Worktree `.claude/worktrees/zugang-bereiche`):** 275/275 Tests (neu `tests/bereiche.test.mjs`), Typen, Format, Build ohne Befunde. Browser mit lokaler Testdatenbank: Zugangsseite „3 Tage“, IT-Konto wird von `/intern` nach `/rack/intern` umgeleitet, Team-Seite mit Bereichsauswahl (Speichern geprüft), Zugangscodes-Seite mit Passwort-Zugängen. Nicht geprüft: Online-Datenbank, Vercel-Variable `ZUGANG_TAGE` (Projekt über die Vercel-Verbindung nicht erreichbar).
- **GitHub:** Branch `feat/zugang-bereiche`, PR offen. Nicht gemergt, kein Deployment.
<!-- claude:zugang-bereiche-20261027:end -->

<!-- claude:direktstart-20261027:start -->
### Direkt in den Konfigurator, ruhige Produktübersicht – 27.10.2026, 15:55 (Europe/Berlin), Claude Code

- **Auftrag (Jakob):** Beim Aufruf nicht erst „Konfiguration wird geladen“ und dann Sprung in die Produktübersicht, sondern immer direkt in den Konfigurator (meist von einer Produktseite verlinkt); Produkt bleibt nachträglich wechselbar. Produktübersicht ohne Beschreibungen („Baukasten aus 2 Höhen …“), zu unruhig.
- **Umsetzung:** Ohne `?p=` öffnet der Konfigurator das zuletzt geöffnete veröffentlichte Produkt, sonst das erste der Übersicht (gleiche Reihenfolge, ohne Entwürfe und externe Kacheln); die Adresse erhält `?p=…`. Übersicht nur noch, wenn kein Produkt veröffentlicht ist oder das Produkt nicht geladen werden kann. Kacheln: Bild, Kategorie, Name, Preis, „Konfigurieren“. `docs/BEDIENUNG.md` angepasst.
- **Prüfungen (lokal):** 270/270 Tests, Format, Build. Browser: `/` → direkt Kleiderspind (`/?p=spind`); mit Test-Katalog (Entwurf + externe Kachel vorn, weiteres Produkt hinten) wird das erste veröffentlichte gewählt; zuletzt geöffnetes Produkt hat Vorrang; Kacheln ohne Beschreibung. Nicht mit echter Online-Datenbank (lokal nur ein Produkt veröffentlicht).
- **GitHub:** Branch `fix/direkt-in-konfigurator`, PR offen, nicht gemergt.
<!-- claude:direktstart-20261027:end -->

<!-- claude:branding-20261027:start -->
### Offizielles SCHÄFER-Logo überall – 27.10.2026, 15:25 (Europe/Berlin), Claude Code

- **Auftrag (Prompt #489878):** Statt der Text-Schriftzüge überall das SCHÄFER-Logo, auch bei der Anmeldung – offiziell gebrandet.
- **Umsetzung:** Wortmarke mit Schleife aus dem offiziellen `schaefer-it-systems-logo.png` (Unterzeile entfernt) als `public/assets/img/schaefer-logo.png`; Bereich darunter als Text. Eingesetzt in Konfigurator und Rack (Kopf, Ladeanzeige, Fußzeile, Fehlerseite, Druck, Anmeldung), Kundenportal, Mitarbeiterbereich (Seitenleiste, Anmeldung), Zugangsseite (eingebettet), E-Mails (eingebettetes Bild per `cid:`), Favicon/Apple-Touch-Icon aus der Schleife.
- **Prüfungen (lokal, Worktree `.claude/worktrees/branding`):** 270/270 Tests, Typen, Format, Build ohne Befunde; Browser: Konfigurator 1440/375 px, Anmeldedialog, Portal, Mitarbeiter-Anmeldung, Rack-Anmeldung, Zugangsseite. Nicht geprüft: Seitenleiste angemeldet, echter SMTP-Versand.
- **GitHub:** [PR #46](https://github.com/JHeinbach/Schaefer_Konfigurator/pull/46) gemergt (9a1e34e) und auf Vercel Production veröffentlicht.
- **Nachbesserung 27.10.2026, 15:40:** Jakob: Logo muss wie das Original aussehen (Schleife über beide Zeilen, Bereich darunter). Jetzt überall die vollständigen Logos: `schaefer-it-systems-logo.png` (Original) für Racks und `schaefer-betriebseinrichtungen-logo.png` (gleicher Aufbau; Unterzeile in Open Sans Bold, an Original-Unterzeilen kalibriert: gleiche Versalhöhe 41 px, gleiche Ober-/Unterkante, bündig von S bis R, Laufweite enger, damit das längere Wort passt), je mit `-dunkel`-Fassung (helle Unterzeile) für dunkles Design. Wortmarke ohne Unterzeile entfernt. 270/270 Tests; Prüfung mit Chrome (hell/dunkel, 1440 px) und Handy-Ansicht. Branch `fix/schaefer-logo-lockup`.
- **Offen:** Eine echte Logo-Datei „SCHÄFER Betriebseinrichtungen“ aus dem Marketing wäre die sicherste Quelle; die Seite der Firma war von hier nicht erreichbar.
<!-- claude:branding-20261027:end -->
