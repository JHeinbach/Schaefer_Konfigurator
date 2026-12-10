# SCHÄFER Konfigurator

Produktauswahl, 3D-Konfigurator und Admin-Bereich in einem Ordner. Vorgesehene Adresse: `configurator.schaefer-werke.de`.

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
- **Proxy:** Uploads bis 150 MB je Datei zulassen (nginx: `client_max_body_size 160m;`), `X-Forwarded-For` setzen, `HINTER_PROXY=1`.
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

| Ordner | Inhalt |
|---|---|
| `server/` | HTTP, Datenbank (`schema.sql`), Produkte und Pakete, Anfragen mit E-Mail und PDF, Konten |
| `gemeinsam/` | läuft in Browser und Server: Regel-Engine, RAL-Farben, Paketprüfung |
| `app/` | Oberfläche ohne Build-Schritt: `start/`, `konfigurator/`, `admin/`, `buehne/` (3D, Three.js), `raeume/`, `vendor/` |
| `produkte/` | mitgelieferte Produkte; werden beim ersten Start einmalig angelegt, danach gilt der Admin-Bereich |
| `beispiele/` | Vorlage für neue Produkte und zum Ausprobieren des Uploads |
| `werkzeug/` | `npm run paket`: 3D-Modell ansehen, Paket prüfen, packen |
| `docs/PRODUKTPAKET.md` | Aufbau eines Produktordners |
| `tests/` | `npm test`: gesamter Ablauf über den echten Server |

## Sicherheit

- Produktpakete enthalten JavaScript (`aufbau.js`), das bei Besuchern läuft, und zwar unter derselben Adresse wie der Admin-Bereich. Die Prüfung beim Hochladen findet Versehen, sie ist keine Sandbox. **Hochladen dürfen nur Admin-Konten; nur Pakete aus vertrauter Quelle verwenden und Zwei-Faktor einschalten.**
- Strenge Content-Security-Policy: keine fremden Skripte, Verbindungen nur zum eigenen Server.
- Passwörter mit scrypt; Sitzungen, Einladungen und Warenkorb-Schlüssel nur als Hash; Drosselung je Anschluss und Konto.
- Auswahl, Regeln und Codes rechnet der Server bei jeder Anfrage neu. Preise verlassen den Server nicht.
