/* =====================================================================
   Mitarbeiterbereich IT Systems – ANTEROS-Import (Produkte, Zubehör-Beziehungen, Produktreihen)
   ---------------------------------------------------------------------
   Inhalt
     1. Datei wählen (XLSX, CSV, XML), Typ (automatisch), Modus (Teilimport/vollständig), Produktreihe und Art
     2. Vorschau: erkannte Datensätze, neu/aktualisiert/unverändert/fehlerhaft, Meldungen – es wird nichts geschrieben
     3. Importieren und Importverlauf
   Die Datei geht roh an /api/intern/pim/pruefen bzw. /importieren; der Server prüft alles selbst.
   ===================================================================== */
import { pageHead, helpBox, noteBox, fail, esc, api, toast, $ } from './app.js';
import { fmtDateTime } from '../ui.js';

const TYPEN = { produkte: 'Produkte', relationen: 'Zubehör-Beziehungen', reihe: 'Produktreihe' };
const STUFE = { fehler: 'Fehler', warnung: 'Warnung', hinweis: 'Hinweis' };

export async function render(el) {
  el.innerHTML = pageHead({ title: 'ANTEROS-Import', lead: 'Exporte aus ANTEROS (Excel, CSV, XML) einlesen. Erst prüfen, dann importieren. Bestehende 3D-Modelle und Regeln bleiben unberührt.' })
    + helpBox('So geht es', '1. In ANTEROS den Export erzeugen (Produkte, Zubehör-Beziehungen oder Produktreihe). 2. Datei wählen und „Prüfen“. 3. Ergebnis ansehen, dann „Importieren“. Ein vollständiger Export deaktiviert nur Einträge, die darin fehlen – gelöscht wird nie. Nach einem Teilimport bleibt alles andere unverändert.')
    + `<section class="card box"><div class="grid2">
        <div class="field"><label for="pf">Datei</label><input type="file" id="pf" accept=".xlsx,.csv,.xml"></div>
        <div class="field"><label for="pt">Art der Datei</label><select id="pt"><option value="">automatisch erkennen</option><option value="produkte">Produkte (Stammdaten)</option><option value="relationen">Zubehör-Beziehungen</option><option value="reihe">Produktreihe</option></select></div>
        <div class="field"><label for="pm">Umfang</label><select id="pm"><option value="delta">Teilimport – nichts wird deaktiviert</option><option value="voll">Vollständiger Export – Fehlendes wird deaktiviert</option></select></div>
        <div class="field"><label for="pr">Produktreihe (Code)</label><input id="pr" placeholder="z. B. is-1_serverracks" autocomplete="off"></div>
        <div class="field"><label for="pa">Art der Artikel</label><select id="pa"><option value="">wie bisher / Standard</option><option value="schrank">Schränke (Hauptprodukte)</option><option value="zubehoer">Zubehör</option></select></div>
        <div class="field"><label for="pk">Kategorie (optional)</label><input id="pk" placeholder="Betriebseinrichtungen/Serverschränke/IS-1 Racks"></div>
      </div>
      <div class="acts"><button class="btn ghost" id="check">Prüfen</button><button class="btn primary" id="run" disabled>Importieren</button></div>
      <div id="out" role="status" aria-live="polite"></div></section>
    <h2>Importverlauf</h2><div class="card" id="hist"></div>`;
  const val = id => $(id).value.trim();
  const query = f => `name=${encodeURIComponent(f.name)}&typ=${encodeURIComponent(val('#pt'))}&modus=${val('#pm')}&reihe=${encodeURIComponent(val('#pr'))}&produktart=${val('#pa')}&kategorie=${encodeURIComponent(val('#pk'))}`;
  const datei = () => { const f = $('#pf').files[0]; if (!f) { toast('Bitte zuerst eine Datei wählen.', { kind: 'err' }); return null; } return f; };
  const zeigen = r => {
    const z = r.zaehler;
    $('#out').innerHTML = `<h3>${r.vorschau ? 'Vorschau' : 'Import abgeschlossen'}: ${esc(TYPEN[r.typ] || r.typ)} (${esc(r.format)})</h3>
      <p>${z.zeilen} Zeilen · <b>${z.neu}</b> neu · <b>${z.aktualisiert}</b> aktualisiert · <b>${z.unveraendert}</b> unverändert · <b>${z.fehlerhaft}</b> fehlerhaft${z.deaktiviert ? ` · <b>${z.deaktiviert}</b> deaktiviert` : ''}${z.unvollstaendig ? ` · <b>${z.unvollstaendig}</b> nur als Referenz` : ''}${z.doppelt ? ` · ${z.doppelt} doppelt` : ''}</p>`
      + (r.meldungen.length ? `<table class="vtable"><thead><tr><th>Stufe</th><th>Zeile</th><th>Code</th><th>Meldung</th></tr></thead><tbody>${r.meldungen.map(m => `<tr><td>${STUFE[m.stufe] || ''}</td><td>${m.zeile || ''}</td><td>${esc(m.code || '')}</td><td>${esc(m.text)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Keine Meldungen.</p>');
  };
  const verlauf = async () => {
    const r = await api('/api/intern/pim/importe');
    $('#hist').innerHTML = r.items.length ? `<table class="vtable" style="margin:0"><thead><tr><th style="padding-left:18px">Zeit</th><th>Datei</th><th>Art</th><th>Umfang</th><th>Ergebnis</th><th>Von</th></tr></thead><tbody>${r.items.map(i => `<tr><td style="padding-left:18px">${esc(fmtDateTime(i.am))}</td><td>${esc(i.datei)}</td><td>${esc(TYPEN[i.typ] || i.typ)}</td><td>${i.modus === 'voll' ? 'vollständig' : 'Teilimport'}${i.reihe ? ` · ${esc(i.reihe)}` : ''}</td><td>${esc(i.status.replace('_', ' '))}: ${i.zaehler.neu || 0} neu, ${i.zaehler.aktualisiert || 0} geändert, ${i.zaehler.fehlerhaft || 0} fehlerhaft</td><td>${esc(i.von)}</td></tr>`).join('')}</tbody></table>`
      : noteBox('info', 'Noch kein Import', 'Sobald eine Datei importiert wurde, erscheint sie hier.');
  };
  $('#pf').onchange = () => { $('#run').disabled = true; $('#out').innerHTML = ''; };
  $('#check').onclick = async () => {
    const f = datei(); if (!f) return;
    try { zeigen(await api(`/api/intern/pim/pruefen?${query(f)}`, { method: 'POST', raw: await f.arrayBuffer(), headers: { 'Content-Type': 'application/octet-stream' } })); $('#run').disabled = false; }
    catch (e) { fail(e); }
  };
  $('#run').onclick = async () => {
    const f = datei(); if (!f) return;
    try { zeigen(await api(`/api/intern/pim/importieren?${query(f)}`, { method: 'POST', raw: await f.arrayBuffer(), headers: { 'Content-Type': 'application/octet-stream' } })); $('#run').disabled = true; toast('Import abgeschlossen.', { kind: 'ok' }); await verlauf(); }
    catch (e) { fail(e); }
  };
  await verlauf();
}
