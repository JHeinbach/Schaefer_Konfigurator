# CLAUDE.md – SCHÄFER Konfigurator Live

Für Claude Code gelten dieselben Regeln wie für alle Agenten. Die vollständige, verbindliche Fassung steht in `AGENTS.md` und wird hier eingebunden:

@AGENTS.md

Kurzfassung der wichtigsten Regeln:

- SQL nur in `server/lib/data/` (Service-Layer) und `server/lib/db.js`. Routen und Oberfläche rufen nur Dienste bzw. `/api/*` auf.
- Geld nie als Gleitkommazahl: `NUMERIC(12,2)` in der Datenbank, ganze Cent in der Engine.
- Angebote nur über `quoteService.save()` → `save_quote_atomic` speichern; `quote_items` nie ändern.
- `sap_material_nr`, `sap_debitor_id`, `sap_sales_person_code`, `sapName` bei Katalog-, Kunden- und Teamänderungen mitpflegen.
- Schema nur über neue Dateien in `supabase/migrations/`; danach `database.types.d.ts` anpassen.
- Vor der Übergabe: `npm test`, `npm run typecheck`, `npm run check`, `npm run build`.

Details zu Datenbank, JSONB, Regel-Engine und SAP: `docs/DATABASE_AND_SAP_ARCHITECTURE.md`.
