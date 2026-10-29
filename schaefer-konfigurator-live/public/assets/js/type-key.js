/* =====================================================================
   SAP-Typenbezeichnung im Dialog „Konfigurationscode“ (Betriebseinrichtung und IT-Racks)
   Inhalt
     1. Vorläufige Schemata je Produkt (Demo – das endgültige Schema legt SCHÄFER noch fest)
     2. Bezeichnung Stelle für Stelle: Kürzel, darunter klein das Merkmal
     3. Eingeklappte Übersicht: mögliche Kürzel je Stelle, gewähltes hervorgehoben
   ---------------------------------------------------------------------
   Eine Stelle: { code, label, value, options: [{ code, name }] }. Leerer Options-Code = „entfällt“.
   Gespeicherte Typenschlüssel (numbers.typeKey, SAP-Export) bleiben davon unberührt.
   ===================================================================== */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- 1. Schemata Betriebseinrichtung ---------- */
const nameIn = (def, cid, vid) => { const c = (def.characteristics || []).find(x => x.id === cid); const v = c && (c.values || []).find(x => String(x.id) === String(vid)); return v ? v.name || String(v.id) : String(vid ?? ''); };
const optsOf = (def, cid, codeOf) => { const c = (def.characteristics || []).find(x => x.id === cid); return c ? (c.values || []).map(v => ({ code: codeOf(v.id), name: v.name || String(v.id) })) : []; };
const SCHEMES = {
  // Kleiderspind: KL 3A 300 HB 7035 SB ZY – Typ, Abteile, Abteilbreite, Hutboden, Farbe (Korpus/Tür, wenn verschieden), Unterbau, Verschluss
  spind: (def, v) => {
    const UNTERBAU = { sockel: 'SO', sitzbank: 'SB' }, LOCK = { zylinder: 'ZY', sicherheitsdrehriegel: 'SD', drehriegel: 'DR' };
    const farbe = String(v.korpus) === String(v.tuer) ? String(v.korpus) : `${v.korpus}/${v.tuer}`;
    return [
      { code: 'KL', label: 'Kleiderspind', value: def.name || 'Kleiderspind', options: [] },
      { code: `${v.abteile}A`, label: 'Abteile', value: nameIn(def, 'abteile', v.abteile), options: optsOf(def, 'abteile', id => `${id}A`) },
      { code: String(v.abteilbreite), label: 'Breite', value: nameIn(def, 'abteilbreite', v.abteilbreite), options: optsOf(def, 'abteilbreite', String) },
      { code: 'HB', label: 'Hutboden', value: 'Hutboden mit Kleiderstange', options: [] },
      { code: farbe, label: 'Farbe', value: `Korpus ${nameIn(def, 'korpus', v.korpus)}, Türen ${nameIn(def, 'tuer', v.tuer)}`,
        options: [...optsOf(def, 'korpus', String), { code: 'K/T', name: 'Korpus/Tür, wenn verschieden (z. B. 7035/5010)' }] },
      { code: UNTERBAU[v.unterbau] || String(v.unterbau), label: v.unterbau === 'sitzbank' ? 'Sitzbank' : 'Sockel', value: nameIn(def, 'unterbau', v.unterbau), options: optsOf(def, 'unterbau', id => UNTERBAU[id] || id) },
      { code: LOCK[v.verschluss] || String(v.verschluss), label: 'Schloss', value: nameIn(def, 'verschluss', v.verschluss), options: optsOf(def, 'verschluss', id => LOCK[id] || id) },
    ];
  },
};
/** Stellen der SAP-Typenbezeichnung; ohne eigenes Schema die Stellen des Typenschlüssels (fallback) */
export function sapParts(def, values, fallback = []) {
  const scheme = def && SCHEMES[def.id];
  return scheme ? scheme(def, values || {}) : fallback;
}

/* ---------- 2./3. Anzeige ---------- */
/** HTML-Block für den Code-Dialog; note = kleine Zeile darunter (z. B. Bestellnummer des Schranks) */
export function typeKeyBlock(parts = [], { title = 'SAP-Typenbezeichnung', note = '' } = {}) {
  if (!parts.length) return '';
  const text = parts.map(p => p.code).join(' ');
  const chips = parts.map(p => `<span class="tk-p" title="${esc(p.value)}"><b>${esc(p.code)}</b><small>${esc(p.label)}</small></span>`).join('');
  const rows = parts.filter(p => p.options && p.options.length > 1).map(p => {
    const opts = p.options.map(o => `<span class="tk-o${o.code === p.code ? ' on' : ''}"><b>${o.code ? esc(o.code) : '–'}</b> ${esc(o.name)}</span>`).join('');
    return `<tr><th scope="row">${esc(p.label)}</th><td>${opts}</td></tr>`;
  }).join('');
  return `<div class="tk">
    <div class="tk-h">${esc(title)}</div>
    <div class="tk-row" role="group" aria-label="${esc(title)}: ${esc(text)}">${chips}</div>
    ${note ? `<div class="tk-note">${esc(note)}</div>` : ''}
    ${rows ? `<details class="tk-more"><summary>Mögliche Kürzel je Stelle</summary><table class="tk-tab"><tbody>${rows}</tbody></table></details>` : ''}
  </div>`;
}
