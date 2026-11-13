/* =====================================================================
   Mitarbeiterbereich – Papierkorb (nur Verwaltung)
   ---------------------------------------------------------------------
   Inhalt
     1. Liste aller gelöschten Einträge: Kunden, Teammitglieder, Konfigurationen, Zugangscodes,
        Produkte, Produktversionen, Dateien – mit Zeitpunkt und wer gelöscht hat
     2. Wiederherstellen mit einem Klick (samt früherer Verknüpfungen, soweit noch frei)
     3. Suche

   Die Datenbank legt die Kopie selbst an, bevor sie etwas löscht (Migration 0006); der Papierkorb
   wird nie geleert. Wiederherstellungen stehen zusätzlich im Protokoll.
   ===================================================================== */
import { go, pageHead, helpBox, fail, esc, icon, api, toast, $, $$ } from './app.js';
import { fmtDateTime, relTime, confirmDialog } from '../ui.js';

const ICON = { customers: 'users', profiles: 'user', quotes: 'inbox', access_codes: 'key', products: 'box', product_versions: 'layers', assets: 'image', room_projects: 'layers' };
const TARGET = { customers: id => `/intern/kunden/${id}`, quotes: id => `/intern/konfigurationen/${encodeURIComponent(id)}`, profiles: () => '/intern/team', access_codes: () => '/intern/zugangscodes', products: id => `/intern/produkte/${encodeURIComponent(id)}`, room_projects: id => `/raum?projekt=${encodeURIComponent(id)}` };
const detailText = d => Object.entries(d || {}).filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => `${k}: ${v}`).join(' · ');

export async function render(el) {
  el.innerHTML = pageHead({ title: 'Papierkorb', lead: 'Gelöschtes bleibt hier erhalten und lässt sich wiederherstellen.' })
    + helpBox('Wie sicher ist der Papierkorb?', 'Bevor die Datenbank einen Kunden, ein Teammitglied, eine Konfiguration, einen Zugangscode, ein Produkt oder eine Datei löscht, legt sie selbst eine vollständige Kopie ab – egal, von wo gelöscht wurde. Der Papierkorb wird nie geleert und kann nicht verändert werden. Beim Wiederherstellen werden frühere Verknüpfungen (z. B. Konfigurationen eines Kunden) wieder hergestellt, soweit sie noch frei sind. Sitzungen, Einladungslinks und Zwei-Faktor-Daten kommen aus Sicherheitsgründen nicht zurück.')
    + `<div class="toolbar"><div class="chipsel" id="tabs"><button data-f="offen" aria-pressed="true">Im Papierkorb</button><button data-f="alle" aria-pressed="false">Alle (inkl. wiederhergestellt)</button></div><div class="search">${icon('search')}<input class="input" id="q" placeholder="Name, Firma, Nummer, gelöscht von"></div></div><div class="card" id="list"></div>`;
  let filter = 'offen', suche = '';
  const load = async () => {
    const r = await api('/api/intern/papierkorb?suche=' + encodeURIComponent(suche));
    const items = filter === 'offen' ? r.items.filter(x => !x.wiederhergestelltAm) : r.items;
    $('#list').innerHTML = items.length ? `<div class="tscroll"><table class="vtable"><thead><tr><th>Art</th><th>Eintrag</th><th>Gelöscht</th><th>Von</th><th></th></tr></thead><tbody>${items.map(x => `<tr class="${x.wiederhergestelltAm ? 'trash-restored' : ''}">
        <td style="white-space:nowrap"><span style="display:inline-flex;gap:8px;align-items:center">${icon(ICON[x.art] || 'file', 's')} ${esc(x.typ)}</span></td>
        <td><b>${esc(x.bezeichnung || x.objekt)}</b><br><span class="small muted">${esc(detailText(x.details))}</span></td>
        <td style="white-space:nowrap" title="${esc(fmtDateTime(x.geloeschtAm))}">${relTime(x.geloeschtAm)}</td><td class="small">${esc(x.geloeschtVon)}</td>
        <td style="text-align:right;white-space:nowrap">${x.wiederhergestelltAm ? `<span class="badge gruen" title="${esc(fmtDateTime(x.wiederhergestelltAm))} von ${esc(x.wiederhergestelltVon || '')}">wiederhergestellt</span>` : `<button class="btn ghost sm" data-restore="${x.id}">${icon('undo', 's')} Wiederherstellen</button>`}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="empty-state">${icon('trash', 'xl')}<h3>${suche ? 'Nichts gefunden' : 'Der Papierkorb ist leer'}</h3><p>Gelöschte Kunden, Konten, Konfigurationen und Codes erscheinen hier.</p></div>`;
    $$('[data-restore]').forEach(b => b.onclick = async () => {
      const x = items.find(i => String(i.id) === b.dataset.restore);
      if (!(await confirmDialog({ title: `${x.typ} wiederherstellen?`, text: `„${esc(x.bezeichnung || x.objekt)}“ kommt mit allen gespeicherten Angaben zurück.`, ok: 'Wiederherstellen' }))) return;
      b.disabled = true;
      try {
        const res = await api(`/api/intern/papierkorb/${x.id}/wiederherstellen`, { method: 'POST' });
        const target = TARGET[res.art] ? TARGET[res.art](res.objekt) : null;
        toast(`${x.typ} wiederhergestellt.${res.hinweis ? ' ' + res.hinweis : ''}`, { kind: 'ok', ms: 9000, ...(target ? { action: 'Öffnen', onAction: () => (target.startsWith('/intern') ? go(target) : location.assign(target)) } : {}) });
        load().catch(fail);
      } catch (e) { b.disabled = false; fail(e); }
    });
  };
  $$('#tabs button').forEach(b => b.onclick = () => { filter = b.dataset.f; $$('#tabs button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); load().catch(fail); });
  let t; $('#q').oninput = e => { clearTimeout(t); t = setTimeout(() => { suche = e.target.value.trim(); load().catch(fail); }, 250); };
  await load();
}
