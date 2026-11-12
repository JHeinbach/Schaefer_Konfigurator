/* =====================================================================
   SCHÄFER Konfigurator Live – ANTEROS-Daten von der Kommandozeile verwalten (auch für KI-Agenten)
   ---------------------------------------------------------------------
   Inhalt
     1. Aufruf (Ausgabe immer JSON; gegen die Cloud-Datenbank: DATABASE_URL=… npm run anteros -- …)
          npm run anteros -- stand                                  Produktgruppen und Zubehör-Überblick
          npm run anteros -- einspielen <Datei …> [--reihe code] [--name "Name"] [--modell id] [--teil] [--pruefen]
          npm run anteros -- gruppe <reihe> [--name "Name"] [--modell id|auto] [--preise an|aus] [--auto an|aus]
          npm run anteros -- abgleichen [reihe]
          npm run anteros -- zubehoer [--reihe code] [--offen]
          npm run anteros -- zuordnen <code> <kategorie> <Untergruppe>   oder   zuordnen --datei zuordnung.json
          npm run anteros -- ausblenden <code> · einblenden <code> · zuruecksetzen <code>
          npm run anteros -- medien [--kopieren]                     Bilder/Dokumente aus BMEcat: Stand; --kopieren lädt offene Bilder
     2. Dieselben Dienste wie die Importverwaltung (server/lib/data/pimService.js) – kein eigenes SQL.
        einspielen: vollständiger Stand (Fehlendes wird entfernt), außer mit --teil; --pruefen schreibt nichts.
        Dateien werden in der Reihenfolge Reihe → Produkte → Zubehör verarbeitet; --name richtet eine neue Produktgruppe ein.
        zuordnung.json: [{ "code": "B7719300", "cat": "cooling", "sub": "Luftkühlung" }, { "code": "…", "ausblenden": true }]
        Von einer KI gesetzte Zuordnungen mit --ki kennzeichnen (Quelle „KI“ in der Verwaltung).
        BMEcat-Dateien (.xml) bringen Bilder und Dokumente mit; einspielen kopiert die Bilder danach gleich in den eigenen Speicher.
   Lokal ohne DATABASE_URL: PGlite in data/pglite – der lokale Server darf dabei nicht laufen.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { openDb, closeDb } from '../server/lib/db.js';
import { ensureSeed } from '../server/lib/data/catalogService.js';
import * as pim from '../server/lib/data/pimService.js';
import { leseAnterosDatei } from '../server/lib/import/anteros-lesen.js';
import { medienKopieren } from '../server/lib/pim-medien.js';

const args = process.argv.slice(2), befehl = args.shift() || '';
const MIT_WERT = new Set(['reihe', 'name', 'modell', 'preise', 'auto', 'datei']);
/** @type {Record<string, string>} */
const opt = {};
const rest = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (!a.startsWith('--')) { rest.push(a); continue; }
  const k = a.slice(2);
  opt[k] = MIT_WERT.has(k) ? String(args[++i] ?? '') : '1';
}
const actor = { name: 'Kommandozeile', email: opt.ki ? 'ki@kommandozeile' : 'kommandozeile' };
const an = v => (v === undefined ? undefined : /^(an|1|ja|true)$/i.test(v));
const ende = (code, text) => { console.error(text); process.exitCode = code; };

async function lauf() {
  switch (befehl) {
    case 'stand': {
      const z = await pim.zubehoerGruppen();
      /** @type {Record<string, number>} */
      const jeGruppe = {};
      for (const i of z.items) jeGruppe[`${i.cat}/${i.sub}`] = (jeGruppe[`${i.cat}/${i.sub}`] || 0) + 1;
      return { ...(await pim.gruppen()), zubehoer: { anzahl: z.anzahl, offen: z.offen, kategorien: z.kategorien, jeGruppe } };
    }
    case 'einspielen': {
      if (!rest.length) return ende(2, 'Aufruf: npm run anteros -- einspielen <Datei …> [--reihe code] [--name "Name"] [--modell id] [--teil] [--pruefen]');
      const FOLGE = { reihe: 0, produkte: 1, relationen: 2 };
      const dateien = rest.map(f => { const buf = fs.readFileSync(f); let typ = ''; try { typ = leseAnterosDatei(buf, f).typ; } catch { /* z. B. SAP-Liste: der Import erkennt sie selbst */ } return { f, buf, typ }; })
        .sort((a, b) => (FOLGE[/** @type {'reihe'} */ (a.typ)] ?? 9) - (FOLGE[/** @type {'reihe'} */ (b.typ)] ?? 9));
      const reihe = opt.reihe || (opt.name ? pim.reiheCodeAus(opt.name) : '');
      const out = [];
      for (const d of dateien) {
        out.push({ datei: path.basename(d.f), ...(await pim.importieren({ buf: d.buf, dateiname: path.basename(d.f), modus: opt.teil ? 'delta' : 'voll', reihe, reiheName: opt.name, modell: opt.modell,
          gruppe: !!(opt.name || opt.reihe), vorschau: !!opt.pruefen, von: actor.email, quelle: 'verzeichnis', actor })) });
      }
      if (!opt.pruefen && out.some(o => o.zaehler?.bilder)) {
        const medien = await medienKopieren({ actor, budgetMs: 30 * 60_000 });
        return { dateien: out, medien, abgleich: medien.kopiert ? await pim.abgleichen(actor) : [] };
      }
      return out;
    }
    case 'medien': {
      if (!opt.kopieren) return pim.medienStand();
      const medien = await medienKopieren({ actor, budgetMs: 30 * 60_000 });
      return { medien, abgleich: medien.kopiert ? await pim.abgleichen(actor) : [], stand: await pim.medienStand() };
    }
    case 'gruppe': {
      if (!rest[0]) return ende(2, 'Aufruf: npm run anteros -- gruppe <reihe> [--name "Name"] [--modell id|auto] [--preise an|aus] [--auto an|aus]');
      return pim.gruppeSetzen(rest[0], { name: opt.name, modell: opt.modell === undefined ? undefined : opt.modell === 'auto' ? '' : opt.modell, preise: an(opt.preise), autoAbgleich: an(opt.auto) }, actor);
    }
    case 'abgleichen': return rest[0] ? pim.gruppeAbgleichen(rest[0], actor) : pim.abgleichen(actor);
    case 'zubehoer': return pim.zubehoerGruppen({ reihe: opt.reihe, nurOffen: !!opt.offen });
    case 'zuordnen': {
      const liste = opt.datei ? JSON.parse(fs.readFileSync(opt.datei, 'utf8')) : rest.length >= 3 ? [{ code: rest[0], cat: rest[1], sub: rest.slice(2).join(' ') }] : null;
      if (!liste) return ende(2, 'Aufruf: npm run anteros -- zuordnen <code> <kategorie> <Untergruppe>   oder   zuordnen --datei zuordnung.json [--ki]');
      return pim.zubehoerGruppenSetzen(liste, actor.email, opt.ki ? 'ki' : 'manuell');
    }
    case 'ausblenden': case 'einblenden': case 'zuruecksetzen': {
      if (!rest.length) return ende(2, `Aufruf: npm run anteros -- ${befehl} <code …>`);
      return pim.zubehoerGruppenSetzen(rest.map(code => (befehl === 'zuruecksetzen' ? { code, zuruecksetzen: true } : { code, ausblenden: befehl === 'ausblenden' })), actor.email, opt.ki ? 'ki' : 'manuell');
    }
    default: return ende(2, 'Befehle: stand, einspielen, gruppe, abgleichen, zubehoer, zuordnen, ausblenden, einblenden, zuruecksetzen, medien – Beschreibung im Kopf von tools/anteros.mjs und in docs/ANTEROS-IMPORT.md');
  }
}

await openDb();
try {
  await ensureSeed();
  const out = await lauf();
  if (out !== undefined) console.log(JSON.stringify(out, null, 1));
} catch (e) {
  const f = /** @type {any} */ (e);
  console.error(JSON.stringify({ fehler: f.message, hinweis: f.hinweis || f.details?.hinweis || '' }));
  process.exitCode = 1;
} finally { await closeDb(); }
