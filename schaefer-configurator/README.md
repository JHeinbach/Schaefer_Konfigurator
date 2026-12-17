# SCHÄFER Konfigurator

Produktauswahl, 3D-Konfigurator und Admin-Bereich in einem Ordner. Vorgesehene Adresse: `configurator.schaefer-werke.de`; bis dahin läuft er als Vorschau hinter dem Entwicklerpasswort unter `konfig.hnbdev.de` (Vercel).

**Grundidee:** Die Software kennt kein Produkt. Jedes Produkt ist ein Ordner (Daten, 3D-Modelle, Fotos, 3D-Aufbau), der im Admin-Bereich hochgeladen wird. Neue Produkte und Änderungen brauchen weder Build noch Deployment noch Neustart.

## Starten

Node.js 24 oder neuer.

```bash
npm ci
```

```bash
npm start
```

Dann `http://localhost:5200`. Beim ersten Start steht in der Konsole ein Link, mit dem sich das erste Admin-Konto einrichten lässt. Alle weiteren Konten entstehen per Einladung im Admin-Bereich.

## Adressen

| Adresse | Was |
|---|---|
| `/`, `/produkte` | Produktauswahl |
| `/<adresse>`, z. B. `/kl26` | Konfigurator eines Produkts (Groß-/Kleinschreibung egal) – dorthin verlinkt die Website |
| `/admin` | Produkte hochladen und veröffentlichen, Anfragen, Team |
| `/api/status` | Überwachung |

## Betrieb auf einem Server

Ein einzelner Node-Prozess hinter einem Proxy mit HTTPS (nginx, Traefik, Caddy). `Dockerfile` liegt bei:

```bash
docker build -t schaefer-configurator .
```

```bash
docker run -d -p 5200:5200 -v konfigurator-daten:/daten -e ADRESSE=https://configurator.schaefer-werke.de -e HINTER_PROXY=1 schaefer-configurator
```

- **Einstellungen:** `.env` nach Vorlage `.env.example` (Adresse, SMTP, Proxy, optional eigene PostgreSQL-Datenbank).
- **Dauerhafter Speicher ist Pflicht:** Der Ordner `DATEN` enthält Datenbank, hochgeladene Produktpakete und den Schlüssel der Zwei-Faktor-Daten. **Diesen Ordner sichern** (für die eingebaute Datenbank den Dienst kurz anhalten; mit `DATABASE_URL` die Datenbank zusätzlich per `pg_dump`).
- **Genau ein Prozess** je `DATEN`-Ordner.
- **Proxy:** Uploads bis 150 MB je Datei zulassen (nginx: `client_max_body_size 160m;`), `X-Forwarded-For` setzen, `Host` unverändert weitergeben, `HINTER_PROXY=1`. Mehr in `docs/SICHERHEIT.md`.
- **E-Mail:** Zugangsdaten eines SMTP-Dienstes (z. B. Brevo) im Admin-Bereich unter „Team & Einstellungen“ eintragen; sie gelten sofort und gehen `SMTP_…`/`MAIL_VON` aus der Umgebung vor. Ohne beides landen E-Mails als Dateien in `DATEN/postausgang`.
- **Entwicklerpasswort:** `ZUGANG_PASSWORT` schaltet die Zugangsseite ein und ist das Startpasswort; ändern im Admin-Bereich.
- **Neue Softwareversion:** Ordner ersetzen, `npm ci`, neu starten. `DATEN` bleibt, das Datenbankschema ergänzt sich selbst.

## Betrieb auf Vercel (z. B. zum Testen)

Vercel hat keinen dauerhaften Ordner. Deshalb liegen dort die Dateien in **Vercel Blob** und die Daten in einer eigenen **PostgreSQL-Datenbank** (z. B. Supabase, eigenes Schema und eigene Rolle). `vercel.json` und `api/index.js` liegen bei; Root-Verzeichnis des Projekts ist dieser Ordner.

| Variable | Wert |
|---|---|
| `BLOB_READ_WRITE_TOKEN` | entsteht beim Verbinden eines Blob-Speichers (Zugriff **public**: Modelle und Fotos lädt der Browser direkt von dort) |
| `DATABASE_URL` | Verbindungsadresse (bei Supabase: Transaction pooler, Port 6543) |
| `GEHEIMNIS` | mindestens 32 zufällige Zeichen; verschlüsselt die Zwei-Faktor-Daten, darf sich nicht ändern |
| `ADRESSE` | öffentliche Adresse |
| `SMTP_…`, `MAIL_VON`, `ZUGANG_PASSWORT` | wie oben; ohne SMTP werden keine E-Mails versendet. `SMTP_BENUTZER` und `MAIL_ABSENDER` gehen auch |

`vercel.json` leitet außerdem Adressen des früheren Konfigurators weiter (`/kleiderspind`, `/intern`, geteilte Links mit `?abteilbreite=` oder `?code=`).

## Aufbau

Jede Code-Datei beginnt mit einem Kopfkommentar: wofür sie da ist und welche Abschnitte sie hat.

```text
schaefer-configurator/
├── server/                  Node-Server, ohne Web-Framework
│   ├── start.js             Einstieg: Einstellungen, Datenbank, Routen, Port
│   ├── einstellungen.js     liest die Umgebung (.env, Vorlage .env.example)
│   ├── http.js              Router, Sicherheits-Kopfzeilen, statische Dateien
│   ├── api.js               alle Schnittstellen unter /api/…
│   ├── db.js, schema.sql    PostgreSQL oder eingebaute Datenbank; Schema ergänzt sich selbst
│   ├── ablage.js            Dateien der Produktpakete: Ordner DATEN oder Vercel Blob
│   ├── produkte.js          Pakete hochladen, prüfen, Versionen veröffentlichen
│   ├── teile.js, modell.js  Teileverwaltung: Dateien und GLB-Teile einzeln austauschen
│   ├── anfragen.js          Kundenanfragen mit E-Mail und PDF
│   ├── warenkorb.js         geteilter Warenkorb ohne Konto
│   ├── konten.js, totp.js   Admin-Konten, Einladung, Zwei-Faktor
│   ├── zugang.js            Entwicklerpasswort vor der ganzen Seite (Vorschau)
│   ├── vorfilter.js         bremst Anfragefluten vor der Datenbank
│   ├── bereiche.js          Geschäftsbereiche und ihre Kontaktadressen
│   ├── kurzspeicher.js      hält öffentliche Antworten kurz im Speicher
│   ├── ki-anleitung.js      Anleitung für KI-Werkzeuge (aus docs/ zusammengesetzt)
│   ├── mail.js, vorlagen/   E-Mail-Versand, E-Mail- und PDF-Vorlagen
│   └── …                    Schrift und Logo für PDF/E-Mail, Tabellen-Export, Zertifikat der Datenbank
├── gemeinsam/               läuft in Browser und Server gleich
│   ├── engine.js            Regeln, Auswahl, Typenschlüssel
│   ├── paket.js, regeln.js  Prüfregeln für Produktpakete und ihre Teileregeln
│   ├── farben.js            Farben und Holz (für Pakete: konfigurator/farben)
│   ├── auswahl.js           welcher Wert gerade wählbar ist
│   └── html.js              HTML maskieren
├── app/                     Oberfläche, ohne Build-Schritt
│   ├── start.html, start/   Produktauswahl (/)
│   ├── konfigurator.html    Konfigurator (/<produkt>)
│   ├── konfigurator/        Ablauf, Warenkorb, Vorschau, Räume; produkt.js ist der Vertrag mit den Paketen
│   ├── buehne/              3D-Bühne (Three.js): Licht, Kamera, Bedienung; kit.js laden Pakete als konfigurator/kit
│   ├── raeume/              Umkleide, Werkhalle, Personalraum und Sichtbeton (GLB, Einrichtung und Licht)
│   ├── admin.html, admin/   Admin-Bereich (/admin)
│   ├── zugang.html, zugang/ Seite für das Entwicklerpasswort
│   ├── bilder/              Logo, Zeichen, Bild der Produktauswahl
│   └── vendor/              Three.js und Open Sans, unverändert mit Lizenz
├── produkte/kl26/           mitgeliefertes Produkt; jeder neue Stand kommt mit dem Deploy als neue Version (live nur, solange live keine Version aus dem Admin-Bereich ist)
├── beispiele/               Vorlagen für neue Produkte (Schrank, Tisch, Rollcontainer, Serverschrank)
├── werkzeug/paket.mjs       npm run paket: Paket anlegen, prüfen, packen
├── docs/PRODUKTPAKET.md     Aufbau eines Produktordners
├── docs/KI-AUFTRAG.md       Auftrag für KI-Werkzeuge, die ein Produkt bauen
├── docs/EINSTELLUNGEN.md    Übersicht aller Stellschrauben (Licht, Kamera, Räume, Mail, Grenzen, Umgebung)
├── tests/                   npm test: gesamter Ablauf über den echten Server
├── api/index.js, vercel.json   nur für den Betrieb auf Vercel
└── Dockerfile               nur für den Betrieb im Container
```

Alle einstellbaren Werte stehen mit Datei, Zeile, Einheit und Wirkung in [`docs/EINSTELLUNGEN.md`](docs/EINSTELLUNGEN.md). Jede Code-Datei beginnt mit einem Kopfkommentar (Zweck, Abschnitte, Aufrufer).

## Eingebaute Räume anpassen

Zu jedem Modell in `app/raeume/` gehört ein gleichnamiges JS-Modul. Es ergänzt die GLB beim Laden einmalig. Die Maße in `ausbau.js` und den vier Modulen beziehen sich auf Meter bei 0,90 m Produktbreite. `konfigurator/szenen.js` verschiebt die Gruppen `links` und `rechts` mit der Produktbreite. Deko und Möbel gehören in dieselbe Gruppe, damit die Kamera sie zusammen ausblendet. `licht.js` berechnet die Lichtverläufe auf Boden und Wand. Nach einem Modelltausch die Namen von Bauteilen und Werkstoffen mit `node --test tests/raeume.test.mjs` prüfen. Räume aus Produktpaketen brauchen nur ihre eigene GLB.

## Ordner weitergeben

Weitergegeben wird nur, was in Git steht. Nie mitgeben: `.env` und alle `.env.*` außer `.env.example` (Zugangsdaten), `daten/` (Datenbank, Kundenanfragen), `produktordner/` (lokale Arbeitsordner), `node_modules/`. Am sichersten packt man den committeten Stand im Hauptordner des Repositories (eine Ebene über diesem Ordner):

```bash
git archive --format=zip --prefix=schaefer-configurator/ -o ~/Desktop/schaefer-configurator.zip HEAD:schaefer-configurator
```

## Sicherheit

Ausführlich für Prüfung und Betrieb: [`docs/SICHERHEIT.md`](docs/SICHERHEIT.md).

- Admin-Bereich nur mit Konto (Einladung) und Zwei-Faktor-Anmeldung; jede Admin-Schnittstelle verlangt Sitzung und Admin-Schlüssel des Tabs.
- Produktpakete enthalten JavaScript (`aufbau.js`), das unter derselben Adresse wie der Admin-Bereich läuft. Die Prüfung beim Hochladen lehnt Netz-, Speicher- und Navigationszugriffe ab, ist aber keine Sandbox. **Nur Pakete aus vertrauter Quelle hochladen.**
- Strenge Content-Security-Policy: keine fremden Skripte, Verbindungen nur zum eigenen Server.
- Passwörter mit scrypt; Sitzungen, Einladungen und Warenkorb-Schlüssel nur als Hash; Drosselung je Netz und Konto, Tagesgrenzen für Anfragen und E-Mails.
- Auswahl, Regeln und Codes rechnet der Server bei jeder Anfrage neu. Preise verlassen den Server nicht.
