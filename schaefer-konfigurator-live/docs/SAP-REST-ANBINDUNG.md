# SAP-Anbindung über REST – wie das funktioniert und was vorbereitet ist

Stand: 12.11.2026 · Code: `server/lib/sap-rest.js` · Standard: **aus**

Kurz: Der Konfigurator kann einen bestellten Vorgang direkt in SAP als **Kundenauftrag** (oder Angebot) anlegen und bekommt die SAP-Belegnummer zurück. Dafür nutzt er die Standard-Schnittstellen, die SAP S/4HANA mitliefert. Alles ist eingebaut und getestet, sendet aber erst etwas, wenn die SAP-Seite eingerichtet ist und `SAP_MODUS=aktiv` gesetzt wird.

---

## 1. Wie so eine Anbindung funktioniert

### REST und OData in einem Satz

SAP stellt seine Geschäftsobjekte (Kundenauftrag, Angebot, Material, Geschäftspartner) als **Web-Adressen** bereit. Man spricht sie wie eine Webseite an, nur dass statt HTML **JSON** hin- und hergeht. SAP nennt das **OData**; das ist REST mit festen Regeln für Adressen, Filter und verschachtelte Daten.

Beispiel: Alle Kundenaufträge liegen unter

```
https://<sap-server>/sap/opu/odata/sap/API_SALES_ORDER_SRV/A_SalesOrder
```

- `GET` auf diese Adresse **liest** Aufträge.
- `POST` auf diese Adresse mit einem JSON-Körper **legt einen neuen Auftrag an**.

### Der Ablauf eines Auftrags vom Konfigurator nach SAP

```mermaid
sequenceDiagram
  participant M as Mitarbeiter
  participant K as Konfigurator (eigener Server)
  participant S as SAP Gateway
  M->>K: Vorgang steht auf „bestellt“ → „An SAP senden“
  K->>K: Exportpaket aus den gespeicherten Positionen bauen, prüfen
  K->>S: 1. GET …/API_SALES_ORDER_SRV/ (x-csrf-token: Fetch, Anmeldung)
  S-->>K: Token + Sitzungs-Cookie
  K->>S: 2. POST …/A_SalesOrder (Token, Cookie, JSON mit Kopf + Positionen)
  S-->>K: 201 Created, SalesOrder = 0000012345
  K->>K: Vorgang: SAP-Status „übertragen“, Belegnummer speichern, Verlauf
```

1. **Anmelden.** Entweder mit einem technischen SAP-Benutzer (Benutzer + Passwort, „Basic“) oder mit OAuth (Client-ID + Geheimnis, üblich bei S/4HANA Cloud oder über SAP BTP).
2. **CSRF-Token holen.** SAP verlangt vor jedem Schreiben ein Einmal-Token. Man fragt es mit einem `GET` und der Kopfzeile `x-csrf-token: Fetch` ab und bekommt dazu ein Sitzungs-Cookie. Beides muss beim folgenden `POST` mitgeschickt werden.
3. **Beleg anlegen („Deep Insert“).** Ein einziger `POST` enthält Kopf (Kunde, Verkaufsbereich, Belegart), alle Positionen (Material, Menge) und Texte. SAP legt alles in einem Rutsch an oder gar nichts.
4. **Antwort auswerten.** Bei Erfolg steht die neue Belegnummer in der Antwort. Bei Fehler schickt SAP eine Meldung wie „Material 4711 ist für Verkaufsorganisation 1000 nicht angelegt“. Die zeigt der Konfigurator wörtlich an und speichert sie am Vorgang.

### Was der Konfigurator schickt (Beispiel, gekürzt)

```json
{
  "SalesOrderType": "TA",
  "SalesOrganization": "1000", "DistributionChannel": "10", "OrganizationDivision": "00",
  "SoldToParty": "4711000",
  "PurchaseOrderByCustomer": "K26-00042",
  "TransactionCurrency": "EUR",
  "to_Item": [
    { "SalesOrderItem": "10", "Material": "842132101020", "RequestedQuantity": "2", "RequestedQuantityUnit": "ST",
      "to_Text": [{ "Language": "DE", "LongTextID": "0001",
                    "LongText": "Konfigurator-Vorgang K26-00042\nEndproduktnummer 137044 / KS 3A 300 …\nABTEILE = 3A (3 Abteile)\n…" }] },
    { "SalesOrderItem": "20", "Material": "842132109999", "RequestedQuantity": "8", "RequestedQuantityUnit": "ST" }
  ],
  "to_Partner": [{ "PartnerFunction": "VE", "Personnel": "00001234" }]
}
```

| Feld | Kommt aus dem Konfigurator |
|---|---|
| `SoldToParty` (Auftraggeber) | Kunde → Kundennummer (`customers.sap_debitor_id`) |
| `PurchaseOrderByCustomer` | Vorgangsnummer (K26-…). So findet man den Beleg in SAP wieder, und SAP kann doppelte Bestellnummern melden. |
| `Material`, `RequestedQuantity` | gespeicherte Positionen (`quote_items`, SAP-Materialnummer) |
| Positionstext | Endproduktnummer und Merkmalsbewertung (ABTEILE = 3A …) |
| `to_Partner` VE | SAP-Vertriebscode des Bearbeiters (`profiles.sap_sales_person_code`) |
| Preise | **standardmäßig nicht**: SAP rechnet mit seinen eigenen Konditionen und Kundenrabatten. Mit `SAP_PREISKONDITION` (z. B. `ZPR0`) wird der Nettopreis aus dem Konfigurator mitgegeben. |

Die Vorschau im Mitarbeiterbereich zeigt genau diese Nutzlast für jeden Vorgang an, ohne etwas zu senden.

---

## 2. Welche SAP-Version? Das entscheidet den Weg

| SAP bei SCHÄFER | Weg | Aufwand auf SAP-Seite |
|---|---|---|
| **S/4HANA (on-premise oder Private Cloud)** | Standard-APIs `API_SALES_ORDER_SRV` / `API_SALES_QUOTATION_SRV` im SAP Gateway aktivieren (Transaktion `/IWFND/MAINT_SERVICE`), technischen Benutzer mit passender Rolle anlegen | gering, **genau das ist vorbereitet** |
| **S/4HANA Cloud (Public)** | Kommunikationsvereinbarung (Szenario für Verkaufsbelege) anlegen, OAuth oder Benutzer | gering; OAuth wird unterstützt |
| **SAP ECC 6.0 (älter)** | Keine fertigen REST-APIs. Möglich: eigener OData-Dienst im SAP Gateway (Transaktion `SEGW`, ruft z. B. `BAPI_SALESDOCUMENT_CREATE`), oder IDoc ORDERS05 über SAP PO/Integration Suite | mittel; der IDoc-Export ist schon fertig (Vorgang → Export → SAP-IDoc) |

**Netzwerk:** Ziel ist, den Konfigurator auf einem **eigenen SCHÄFER-Server** zu betreiben statt bei Vercel. Für SAP ist das der einfachste Weg:

| Betrieb | Weg zu SAP |
|---|---|
| **Eigener Server (Ziel)** | Der Server steht in der DMZ oder im Firmennetz. Die Firewall erlaubt **nur** diesem Server den Zugriff auf das SAP Gateway (HTTPS, meist Port 443xx). SAP muss nicht ins Internet. |
| Vercel (heute) | SAP müsste aus dem Internet erreichbar sein: SAP Web Dispatcher / Reverse Proxy mit Freigabe nur für diese Dienste, SAP BTP Cloud Connector, oder eine Firmen-Middleware. Aufwendiger und heikler. |

Auf dem eigenen Server läuft die App mit `npm start` (Node 24) hinter einem Reverse-Proxy mit HTTPS; die `SAP_*`-Werte stehen dann in `.env.local` bzw. in der Dienst-Konfiguration statt in Vercel. Umzug von Datenbank und Dateien: `DATABASE_AND_SAP_ARCHITECTURE.md` Abschnitt 12.

**Firmenzertifikat:** Interne SAP-Systeme haben oft ein Zertifikat der eigenen Firmen-CA, dem Node nicht von sich aus vertraut. Dann das Stammzertifikat (PEM) beim Start mitgeben: `NODE_EXTRA_CA_CERTS=/pfad/firmen-ca.pem`. Die Prüfung des Zertifikats abschalten ist keine Lösung.

---

## 3. Was eingebaut ist

| Teil | Wo | Was es tut |
|---|---|---|
| Einstellungen | `.env.example` (Abschnitt SAP), `server/lib/config.js` → `config.sap` | Alle Werte aus Umgebungsvariablen; Zugangsdaten nie im Code |
| Nutzlast bauen | `buildSapPayload()` in `server/lib/sap-rest.js` | Exportpaket (gespeicherte Positionen) → SAP-JSON; meldet **Probleme** (blockieren) und **Hinweise** |
| Verbindung | `createSapClient()` | Basic oder OAuth, CSRF-Token + Cookie, Mandant (`sap-client`), Zeitlimit, SAP-Fehlermeldungen verständlich |
| Status | `quoteService.beginSapTransfer()` / `setSapResult()` | Sperre gegen doppeltes Senden; danach `SYNCED` + Belegnummer oder `SYNC_ERROR` + Meldung, Eintrag im internen Verlauf und Protokoll |
| Schnittstellen | `server/api/staff.js` | siehe unten |
| Tests | `tests/sap-rest.test.mjs`, `tests/sap-rest-api.test.mjs` | gegen einen nachgebauten SAP-Gateway (CSRF, Cookie, Fehler) und die echte Datenbank (PGlite) |

### Schnittstellen im Mitarbeiterbereich

| Aufruf | Recht | Zweck |
|---|---|---|
| `GET /api/intern/sap` | Konfigurationen | Modus, Ziel-Server (ohne Zugangsdaten), Belegart, fehlende Einrichtung |
| `POST /api/intern/sap/verbindung` | Verwaltung (Protokoll) | Anmeldung + Dienst prüfen, legt nichts an |
| `GET /api/intern/konfigurationen/:nr/sap` | Konfigurationen | **Vorschau**: was würde gesendet, was fehlt noch |
| `POST /api/intern/konfigurationen/:nr/sap` | Konfigurationen | Beleg in SAP anlegen – nur bei `SAP_MODUS=aktiv`, nur für Vorgänge „bereit für SAP“ (bestellt) oder nach einem Fehler |

Eine Schaltfläche in der Oberfläche gibt es noch nicht; sie ist der nächste Schritt, sobald die SAP-Seite steht.

### Die drei Modi

| `SAP_MODUS` | Verhalten |
|---|---|
| `aus` (Standard) | Nichts wird gesendet. Die Vorschau funktioniert trotzdem. |
| `probe` | Vorschau und Verbindungstest. Senden wird mit Erklärung abgelehnt. |
| `aktiv` | Belege werden angelegt. |

### Sicherheit

- Nur `https`; Zugangsdaten werden nie an den Browser zurückgegeben (Test prüft das).
- Doppelversand: Ein laufender Versuch sperrt den Vorgang 5 Minuten; übertragene Vorgänge (`SYNCED`) gehen nie ein zweites Mal raus. Zusätzlich trägt jeder Beleg die Vorgangsnummer als Bestellnummer; SAP kann so Dubletten melden (in SAP einschaltbar).
- Antwortet SAP nicht rechtzeitig, steht der Vorgang auf „Fehler“. Vor dem erneuten Senden in SAP nach der Vorgangsnummer suchen, falls der Beleg doch angelegt wurde.

---

## 4. Einrichten, wenn es so weit ist

1. **Mit der SAP-Basis klären** (Fragenliste in Abschnitt 5).
2. Werte auf dem Server (`.env.local` bzw. Dienst-Konfiguration; solange noch Vercel: Environment Variables, zuerst nur **Preview**) eintragen: `SAP_MODUS=probe`, `SAP_URL`, `SAP_MANDANT`, `SAP_VKORG`, `SAP_VTWEG`, `SAP_SPARTE`, Anmeldung.
3. `GET /api/intern/sap` → keine Probleme. `POST /api/intern/sap/verbindung` → `ok: true`.
4. Für einige bestellte Vorgänge die Vorschau ansehen und mit der SAP-Vertriebsabteilung durchgehen. Fehlende SAP-Materialnummern und Kundennummern im Katalog/bei Kunden nachtragen.
5. Gegen ein **SAP-Testsystem** (Qualitätssystem) `SAP_MODUS=aktiv` setzen und Testaufträge anlegen.
6. Erst danach die Produktion umstellen.

**Datenlage heute (Startdaten):** Der Standard-Spind hat in der Hauptposition noch **keine SAP-Materialnummer**. Die Vorschau blockiert solche Vorgänge mit einem klaren Hinweis. Siehe auch die bekannten Doppelzuordnungen in `DATABASE_AND_SAP_ARCHITECTURE.md` Abschnitt 9.

---

## 5. Fragen an die SAP-Basis / den SAP-Vertrieb

1. Welche SAP-Version läuft (ECC 6.0, S/4HANA on-premise, S/4HANA Cloud)? Welches Release?
2. Sollen aus dem Konfigurator **Kundenaufträge** (TA) oder **Angebote** (AG) entstehen? Welche Verkaufsbelegart genau?
3. Verkaufsorganisation, Vertriebsweg, Sparte für Konfigurator-Belege?
4. Ist `API_SALES_ORDER_SRV` bzw. `API_SALES_QUOTATION_SRV` aktiv bzw. aktivierbar? Firewall-Freigabe vom eigenen Konfigurator-Server (DMZ/Firmennetz) zum SAP Gateway: Adresse, Port, HTTPS-Zertifikat (Firmen-CA?).
5. Technischer Benutzer oder OAuth? Welche Rolle bekommt er (nur Verkaufsbelege anlegen und lesen)?
6. Sind die Spinde in SAP **konfigurierbare Materialien** (KMAT, Variantenkonfiguration)? Wenn ja: Merkmalsbewertung per API übergeben (je nach Release über eigene Konfigurations-Endpunkte) oder wie bisher per IDoc ORDERS05 mit E1CUCFG/E1CUVAL? Bis das geklärt ist, gehen die Merkmale als Positionstext mit. Benennungsvorschlag für den IS-1 (Klasse `SIT_IS1_SERVER`, Merkmale `SIT_…`) und Stufenplan: [`SAP-KONFIGURATOR-GRUNDLAGE.md`](SAP-KONFIGURATOR-GRUNDLAGE.md); die Vorschau zeigt diese Bewertung schon im Feld `variantenkonfiguration`.
7. Preise: rechnet SAP selbst (empfohlen) oder soll der Konfigurator-Preis als Kondition (z. B. `ZPR0`) mitgehen?
8. Interne Codes: Mengeneinheit für Stück (`ST`/`PC`), Partnerrolle Vertriebsbeauftragter (`VE`/`ER`), Text-ID für den Positionstext. Die API erwartet je nach System den internen oder den sprachabhängigen Code; alles ist per Umgebungsvariable umstellbar.
9. Soll später auch **gelesen** werden (z. B. Lieferstatus, Verfügbarkeit, Kundenstamm über `API_BUSINESS_PARTNER`, Materialstamm über `API_PRODUCT_SRV`)? Anmeldung und Fehlerbehandlung des Clients lassen sich dafür wiederverwenden; die Lesefunktionen selbst kämen dazu.
