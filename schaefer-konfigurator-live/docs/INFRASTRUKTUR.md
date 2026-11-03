# Infrastruktur – SCHÄFER Konfigurator Live

Stand: 14.10.2026

## Inhalt

1. [Auf einen Blick](#1-auf-einen-blick)
2. [Systeme und wofür sie da sind](#2-systeme-und-wofür-sie-da-sind)
3. [Ablauf einer Anfrage](#3-ablauf-einer-anfrage)
4. [Vom Code zur Veröffentlichung](#4-vom-code-zur-veröffentlichung)
5. [Software im Projekt](#5-software-im-projekt)
6. [Ordnerstruktur](#6-ordnerstruktur)
7. [Umgebungen](#7-umgebungen)
8. [Daten: was liegt wo](#8-daten-was-liegt-wo)
9. [Kosten und Pläne](#9-kosten-und-pläne)

## 1. Auf einen Blick

```mermaid
flowchart LR
  subgraph Nutzer
    K[Kunde<br/>Browser]
    V[Vertrieb / Produkt / Verwaltung<br/>Browser]
  end
  subgraph Vercel["Vercel (Region Frankfurt)"]
    MW[Routing Middleware<br/>Entwickler-Zugangsschutz]
    CDN[CDN<br/>Seiten, Skripte, 3D-Baukästen]
    FN[Vercel Function api/index.js<br/>Node 24: Anmeldung, Rechte,<br/>Regel-Engine, GLB-Optimierung]
  end
  DB[(Supabase PostgreSQL – West EU/Irland<br/>Konten, Kunden, Angebote,<br/>Katalog, SAP-Sichten)]
  BL[(Vercel Blob – privat<br/>Bilder, GLB-Varianten)]
  GH[GitHub JHeinbach/Schaefer_Konfigurator<br/>Code + Actions]
  K --> MW
  V --> MW
  MW --> CDN
  MW --> FN
  FN --> DB
  FN --> BL
  V -. Upload direkt .-> BL
  GH -- "main: automatisch Produktion · Branches: Vorschau (Git-Integration)" --> Vercel
```

**Adresse:** `https://konfig.hnbdev.de` (Domain `hnbdev.de` liegt bereits im Vercel-Team „chilloball's projects“ mit Vercel-DNS).

> **Stand 03.11.2026:** Produktion läuft im Vercel-Projekt `konfigurator-betriebseinrichtungen` (Team „jheinbach-7102's projects“), verbunden mit GitHub: `main` geht automatisch live, Branches und Pull-Requests bekommen eine Vorschau. Datenbank: Supabase-Projekt `ptjyuuzmysfyryaprtop`, Schema bis 0016.

## 2. Systeme und wofür sie da sind

| System | Aufgabe | Wer verwaltet | Zugang |
|---|---|---|---|
| **GitHub** – Repository `JHeinbach/Schaefer_Konfigurator` (privat) | Quellcode, Änderungsverlauf, automatische Prüfung, Veröffentlichen per Knopf | Jakob (Besitzer), Philipp (Mitarbeiter) | GitHub-Konten |
| **GitHub Actions** – Workflow „Konfigurator Live“ | Prüft jede Änderung (Format, Tests, Sicherheitslücken); veröffentlicht zusätzlich auf Knopfdruck | automatisch | Actions-Tab im Repository |
| **Vercel** – Team „jheinbach-7102's projects“, Projekt `konfigurator-betriebseinrichtungen` (Git-Integration: `main` → Produktion) | Hosting: CDN für Seiten, Serverfunktion für Schnittstellen, Middleware für den Zugangsschutz, Domain | Jakob | vercel.com |
| **Supabase** (nur PostgreSQL) – Projekt `ptjyuuzmysfyryaprtop`, Region West EU (Irland), Postgres 17 | Datenbank: Konten, Kunden, Angebote mit Belegpositionen, Katalog, Protokoll, SAP-Sichten – Schema siehe [DATABASE_AND_SAP_ARCHITECTURE.md](DATABASE_AND_SAP_ARCHITECTURE.md). Supabase Auth und Daten-API werden **nicht** genutzt. | Jakob | supabase.com |
| **Vercel Blob (privat)** | Dateien: Produktbilder, optimierte 3D-Modelle (web/ultra), Originale | über Vercel | Vercel → Storage |
| **AgentHub + Obsidian** (lokal auf Jakobs Mac) | Abstimmung der KI-Agenten, Projektnotiz, automatische private Code-Sicherung auf GitHub | Jakob | lokal |

Bewusst **nicht** genutzt: externe Skript-CDNs (alles liegt im Projekt), Analyse-/Tracking-Dienste, E-Mail-Versand (Links werden angezeigt und von Mitarbeitern weitergegeben).

## 3. Ablauf einer Anfrage

1. Der Browser ruft `konfig.hnbdev.de/...` auf.
2. **Middleware** prüft das Zugangs-Cookie (Entwicklungsphase). Ohne Cookie → Zugangsseite.
3. Seiten, Skripte, Schriften und 3D-Baukästen kommen direkt vom **CDN**.
4. `/api/...` und `/media/...` gehen an die **Funktion** `api/index.js` → `server/app.js`:
   Zugangs-Cookie (zweite Prüfung) → Herkunftsprüfung (CSRF) → Anmeldung aus dem Sitzungs-Cookie → Rechte → Fachlogik.
5. Die Fachlogik (Service-Layer `server/lib/data/`) liest/schreibt **Postgres** und **Blob**. Stücklisten und Preise berechnet die **Regel-Engine** (`shared/engine.js`) – dieselbe Datei läuft im Browser für die sofortige Anzeige; beim Speichern rechnet die Datenbank die Beträge (`save_quote_atomic`).
6. Große Uploads (GLB bis 150 MB) gehen vom Browser **direkt** in den privaten Blob-Speicher; danach optimiert die Funktion das Modell (glTF-Transform, meshoptimizer, sharp) und legt `web` und `ultra` ab.

## 4. Vom Code zur Veröffentlichung

```mermaid
sequenceDiagram
  participant E as Entwickler (Jakob/Philipp)
  participant G as GitHub
  participant A as GitHub Actions
  participant V as Vercel
  E->>G: git push (Branch) + Pull-Request
  G->>A: Workflow „Konfigurator Live“: npm ci · Format · Typen · Tests · npm audit
  G->>V: Git-Integration: Vorschau-Deployment des Branches
  E->>G: Merge nach main (erst, wenn die Prüfung grün ist)
  G->>V: Git-Integration: Produktion konfig.hnbdev.de (wartet nicht auf die Prüfung)
  G->>A: Prüfung auf main erneut
  opt zusätzlich, auf Knopfdruck
    E->>A: Actions → Run workflow → Ziel: vorschau | produktion
    A->>V: vercel pull · vercel build · vercel deploy --prebuilt
  end
```

- **Merge nach `main` = Veröffentlichung für Kunden** (Git-Integration, nach 2–4 Minuten). Migrationen laufen beim ersten Aufruf der neuen Version.

- **vorschau**: eigene Vercel-Adresse je Veröffentlichung (zum Ausprobieren, ebenfalls passwortgeschützt).
- **produktion**: `konfig.hnbdev.de`.
- Zurück auf einen früheren Stand: in Vercel unter *Deployments* „Promote to Production“ (oder älteren Commit erneut veröffentlichen).
- Welcher Stand läuft, steht im Mitarbeiterbereich links unten (Commit, Build-Zeit, Umgebung).

## 5. Software im Projekt

| Paket | Version | Wofür | Läuft |
|---|---|---|---|
| Node.js | 24 | Laufzeit für Server, Build, Tests | Vercel, lokal, CI |
| three.js | r169 (im Projekt unter `public/vendor`) | 3D-Darstellung | Browser |
| meshoptimizer-Decoder | aus three r169 | entpackt optimierte GLB-Modelle | Browser |
| `pg` | 8.23.0 | Verbindung zu Postgres | Server |
| `@electric-sql/pglite` | 0.5.8 | Postgres im Prozess für lokal und Tests | lokal, CI |
| `@vercel/blob` | 2.8.0 | privater Dateispeicher, Direkt-Upload | Server + Browser (gebündelt) |
| `@vercel/functions` | 3.9.9 | Middleware-Hilfen, Verbindungs-Pool | Vercel |
| `@gltf-transform/*` | 4.5.1 | GLB lesen, aufräumen, komprimieren | Server |
| `meshoptimizer` | 1.3.0 | verlustfreie Geometrie-Kompression | Server |
| `draco3dgltf` | 1.5.7 | Draco-komprimierte Uploads entpacken | Server |
| `sharp` | 0.35.5 | Bilder/Texturen neu kodieren (WebP) | Server |
| `gltf-validator` | 2.0.0-dev.3.10 | Khronos-Prüfung von GLB | Server |
| `esbuild` | 0.28.2 | bündelt den Blob-Upload für den Browser | Build |
| Vercel CLI | 60.1.3 | Veröffentlichen aus GitHub Actions | CI |

Eigene Bausteine ohne Fremdbibliothek: HTTP-Router, CSV/XLSX-Export, Regel-Engine, Prüfziffern der Endproduktnummer.

## 6. Ordnerstruktur

```
schaefer-konfigurator-live/
├─ api/index.js              Vercel-Funktion (Einstieg für /api und /media)
├─ middleware.js             Entwickler-Zugangsschutz (Vercel Routing Middleware)
├─ vercel.json               Hosting: Build, Umleitungen, Sicherheits-Kopfzeilen, Region
├─ server/
│  ├─ app.js                 Anfrageverarbeitung (gemeinsam für lokal und Vercel)
│  ├─ local.js               lokaler Server (npm start)
│  ├─ api/                   Schnittstellen: auth.js, public.js (Katalog, Kundenportal), staff.js (Mitarbeiter)
│  └─ lib/                   config, db (Postgres/PGlite-Treiber + Migrationen), auth, permissions,
│     │                      assets, storage (lokal/Blob), glb-optimize, glb-inspect, exporters, tables, http
│     └─ data/               Service-Layer (einziger Ort für SQL): catalog-, quote-, customer-, profile-,
│                            ruleEngine-, security-, assetService, system, codes, legacyUpgrade + Typen (*.d.ts)
├─ supabase/                 migrations/0001_initial_schema.sql + 0002_security_hardening.sql, seed.sql (erzeugt), legacy/ (Upgrade v1)
├─ shared/                   läuft in Browser UND Server: engine.js, product-check.js, gate-token.js, builders-meta.js
├─ konfigurator/             Quelltexte des Konfigurators (werden zu public/konfigurator.html gebaut)
├─ public/                   alles, was das CDN ausliefert
│  ├─ konfigurator.html      (erzeugt) Konfigurator
│  ├─ portal.html            Kundenportal
│  ├─ intern/index.html      Mitarbeiterbereich (Seiten in assets/js/intern/)
│  ├─ zugang.html            Zugangsseite der Entwicklungsphase
│  ├─ assets/                CSS, Oberflächen-Skripte, 3D-Baukästen, Bilder
│  └─ vendor/                three.js, Schriften, (erzeugt) blob-client.js
├─ data/seed/products/       Produktdefinitionen (Quelle der Erstbefüllung und von seed.sql)
├─ tools/                    build, check-format, admin, migrate, optimize-glb, build-konfigurator,
│                            catalog/import-plattform, db/build-seed-sql
├─ tests/                    Tests (node --test)
└─ docs/                     diese Dokumentation
```

## 7. Umgebungen

| Umgebung | Datenbank | Dateien | Zugangsschutz | Start |
|---|---|---|---|---|
| **lokal** | PGlite in `data/pglite` | `data/uploads` | nur wenn `ZUGANG_PASSWORT` in `.env.local` | `npm start` → http://localhost:5190 |
| **Test** (automatisch) | PGlite im Arbeitsspeicher | Temp-Ordner | an (Testpasswort) | `npm test` |
| **Vorschau** (Vercel) | eigenes Supabase-Projekt oder -Branch empfohlen (darf `seed.sql`-Testdaten enthalten) | Blob | immer an | Workflow mit Ziel „vorschau“ |
| **Produktion** (Vercel) | Supabase (ohne Testdaten) | Blob | an, bis bewusst `ZUGANG_AKTIV=0` | Workflow mit Ziel „produktion“ |

Die bisherige große Plattform (`archiv/SCHAEFER Konfigurator-Plattform`, SQLite, Port 5180) und der Rack-Konfigurator bleiben unverändert daneben bestehen.

## 8. Daten: was liegt wo

| Daten | Ort | Sicherung |
|---|---|---|
| Konten (Mitarbeiter `profiles`, Kunden `customers`), Sitzungen, Einmal-Links | Postgres | Supabase-Backups/PITR + `pg_dump` |
| Angebote: Kopf `quotes`, Positionen `quote_items`, Merkmalsbewertung, Verlauf | Postgres | Supabase-Backups/PITR + `pg_dump` |
| Produkte, Entwürfe, Versionen, Katalog-Projektion, Endproduktnummern | Postgres | Supabase-Backups/PITR + `pg_dump` |
| Protokoll | Postgres | Supabase-Backups/PITR |
| Bilder, GLB (Original, web, ultra) | Vercel Blob (privat) | Originale bleiben erhalten (Neu-Optimierung möglich) |
| Geheimnisse | Vercel Environment Variables | – (bei Verlust neu erzeugen) |
| Code | GitHub (+ AgentHub-Sicherungszweige) | Git-Verlauf |

## 9. Kosten und Pläne

- **Vercel Hobby** (aktuell): kostenlos, laut Vercel nur für **nicht-kommerzielle** Nutzung. Für den Betrieb im Auftrag von SCHÄFER ist **Vercel Pro** (pro Mitglied und Monat) vorgesehen; dort sind auch längere Funktionslaufzeiten und Team-Funktionen enthalten.
- **Supabase**: kostenloser Einstieg (pausiert bei Inaktivität, tägliche Sicherung nur in bezahlten Tarifen); für den Betrieb **Pro** mit täglichen Backups, optional PITR.
- **Vercel Blob**: nach Speicher und Datenübertragung; 3D-Modelle sind nach der Optimierung typischerweise 0,5–5 MB.
- **GitHub**: privates Repository, Actions-Minuten im kostenlosen Kontingent ausreichend (ein Lauf ≈ 2–4 Minuten).
