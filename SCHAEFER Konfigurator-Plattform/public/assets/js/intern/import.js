/* =====================================================================
   SAP-Import-Assistent: Datei hochladen → Spalten zuordnen → Vorschau → Übernehmen
   Alles landet im ENTWURF des Produkts (außer der zentralen Preisliste) und
   geht erst nach „Freigeben“ live.
   ===================================================================== */
import { app, can, go, pageHead, helpBox, $, $$, esc, icon, api, toast } from './app.js';
import { fmtDateTime, relTime, fmtEUR, confirmDialog } from '../ui.js';

const MODES = [
  { id: 'neu', icon: 'plus', name: 'Neues Produkt aus Materialliste', text: 'Jede Zeile ist ein Material mit seinen Merkmalen (Breite, Höhe, Farbe …). Daraus entstehen Auswahlmöglichkeiten und die Artikeltabelle.', example: 'Beispiel_Materialliste_Werkzeugschrank.xlsx' },
  { id: 'preisliste', icon: 'euro', name: 'Preise aktualisieren (alle Produkte)', text: 'Liste mit Materialnummer und Preis. Gilt sofort für alle Produkte, in denen die Nummer vorkommt – z. B. für die jährliche Preisrunde.', example: 'Beispiel_Preisliste_2027.csv' },
  { id: 'ergaenzen', icon: 'layers', name: 'Bestehendes Produkt ergänzen', text: 'Neue Varianten (z. B. eine neue Breite oder Farbe) zu einem Produkt hinzufügen. Vorhandene Zeilen werden aktualisiert, nichts wird gelöscht.', example: 'Beispiel_Materialliste_Werkzeugschrank.xlsx' },
  { id: 'ersetzen', icon: 'rotate', name: 'Artikeltabelle komplett ersetzen', text: 'Die Artikeltabelle des Produkts wird durch die Liste ersetzt. Für große Sortimentsbereinigungen.', example: 'Beispiel_Materialliste_Werkzeugschrank.xlsx' },
  { id: 'preise', icon: 'euro', name: 'Preise eines Produkts', text: 'Nur Preise der Artikeltabelle eines Produkts aktualisieren – nach Materialnummer.', example: 'Beispiel_Preisliste_2027.csv' },
  { id: 'merkmale', icon: 'table', name: 'Merkmalsliste (Merkmal; Wert; Bezeichnung)', text: 'Auswahlmöglichkeiten und Werte aus einem SAP-Merkmalsauszug (CT04) ergänzen.', example: 'Beispiel_Merkmalsliste.csv' },
];
const ROLE_NAMES = { material: 'Artikelnummer (SAP-Material)', shop: 'Shop-Artikelnummer', text: 'Bezeichnung / Kurztext', price: 'Preis (netto)', merkmal: 'Auswahlmöglichkeit (Merkmal)', weight: 'Gewicht (kg)', ignore: '– nicht verwenden –' };
const FAM = { betrieb: 'Betriebseinrichtung', buero: 'Büroeinrichtung', it: 'IT-Infrastruktur', blech: 'Lochbleche' };
const S = {};

export async function render(el) {
  const [prods, hist] = await Promise.all([api('/api/intern/produkte'), api('/api/intern/import/verlauf')]);
  Object.assign(S, { el, step: 1, modus: app.params.query.get('modus') || 'neu', productId: app.params.query.get('produkt') || '', file: null, an: null, mapping: null, meta: { name: '', family: 'betrieb', category: '', builder: '' }, prods: prods.items.filter(p => p.modelType !== 'external'), hist, result: null, ersetzen: false, mcols: null });
  paint();
}
function paint() {
  const steps = ['Was möchten Sie tun?', 'Datei hochladen', 'Spalten zuordnen', 'Prüfen & übernehmen'];
  S.el.innerHTML = `${pageHead({ title: 'SAP-Liste importieren', lead: 'Übernehmen Sie Materiallisten, Preise und Merkmale aus SAP – als Excel (XLSX) oder CSV. Sie sehen vor dem Übernehmen genau, was passiert. Produktänderungen landen im Entwurf.' })}
    <div class="wizard-steps">${steps.map((s, i) => `<span class="${S.step === i + 1 ? 'on' : S.step > i + 1 ? 'done' : ''}">${S.step > i + 1 ? '✓ ' : (i + 1) + '. '}${s}</span>`).join('')}</div>
    <div id="body">${[step1, step2, step3, step4][S.step - 1]()}</div>
    ${S.step === 1 ? history() : ''}`;
  bind();
}

/* 1 – Modus */
function step1() {
  const m = MODES.find(x => x.id === S.modus);
  const needsProduct = ['ergaenzen', 'ersetzen', 'preise', 'merkmale'].includes(S.modus);
  return `<div class="card box"><h2>Was möchten Sie tun?</h2><div class="big-choice">${MODES.map(x => `<button data-modus="${x.id}" aria-pressed="${S.modus === x.id}">${icon(x.icon, 'l')}<b>${esc(x.name)}</b><span>${esc(x.text)}</span></button>`).join('')}</div>
    ${needsProduct ? `<div class="field" style="margin-top:18px;max-width:520px"><label for="prod">Welches Produkt?</label><select id="prod" class="input">${S.prods.map(p => `<option value="${esc(p.id)}" ${S.productId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>` : ''}
    <p class="small muted" style="margin-top:14px">${icon('download', 's')} Beispieldatei zum Ausprobieren: <a href="/vorlagen/${esc(m.example)}" download>${esc(m.example)}</a></p>
    <div style="margin-top:18px"><button class="btn dark lg" id="next1">Weiter ${icon('arrowR', 's')}</button></div></div>`;
}
function history() {
  const pl = S.hist.preisliste || {};
  return `<div class="cols" style="margin-top:20px">
    <div class="card box"><h2>Zentrale Preisliste</h2>${pl.count ? `<dl class="kv"><dt>Artikel</dt><dd>${Number(pl.count).toLocaleString('de-DE')}</dd><dt>Datei</dt><dd>${esc(pl.file || '–')}</dd><dt>Stand</dt><dd>${esc(fmtDateTime(pl.updatedAt))} von ${esc(pl.updatedBy || '')}</dd></dl><p class="small muted" style="margin:10px 0">Preise aus dieser Liste haben Vorrang vor den Preisen in den Produkten.</p><button class="btn danger sm" id="clearPl">${icon('trash', 's')} Preisliste leeren</button>` : '<p class="muted">Keine zentrale Preisliste geladen – es gelten die Preise in den Produkten.</p>'}</div>
    <div class="card box"><h2>Letzte Importe</h2>${S.hist.items.length ? S.hist.items.slice(0, 8).map(h => `<div class="row-item" style="grid-template-columns:1fr auto"><span><span class="t">${esc(h.filename)}</span><br><span class="s">${esc((MODES.find(m => m.id === h.kind) || {}).name || h.kind)} · ${h.rows} Zeilen · ${esc(h.by)} · ${esc(relTime(h.at))}</span></span>${h.result && h.result.productId ? `<a class="btn quiet sm" href="/intern/produkte/${esc(h.result.productId)}">Produkt</a>` : ''}</div>`).join('') : '<p class="muted">Noch keine Importe.</p>'}</div></div>`;
}

/* 2 – Datei */
function step2() {
  return `<div class="card box"><h2>Datei hochladen</h2><p class="muted" style="margin-bottom:14px">Exportieren Sie die Liste in SAP (z. B. über „Tabellenkalkulation“ oder „Lokale Datei“) und laden Sie sie hier hoch. Erlaubt: <b>.xlsx</b> und <b>.csv</b> (Semikolon oder Tabulator), max. 20 MB.</p>
    <label class="dropzone" id="dz" style="display:block;padding:48px">${icon('upload', 'xl')}<div style="margin-top:10px;font-size:1.1rem"><b>Datei hierher ziehen</b> oder klicken zum Auswählen</div><input type="file" id="file" accept=".xlsx,.csv,.txt" hidden></label>
    <div id="upState" style="margin-top:14px"></div>
    <div style="margin-top:18px;display:flex;gap:10px"><button class="btn ghost lg" data-back>${icon('arrowL', 's')} Zurück</button></div></div>`;
}
async function upload(file) {
  const st = $('#upState'); st.innerHTML = `<span class="spinner"></span> „${esc(file.name)}“ wird gelesen …`;
  try {
    const r = await api(`/api/intern/import/analyse?name=${encodeURIComponent(file.name)}`, { method: 'POST', raw: file, headers: { 'Content-Type': 'application/octet-stream' } });
    S.file = file.name; S.an = r;
    S.mapping = { headerRow: r.analysis.headerRow, columns: r.analysis.columns.map(c => ({ ...c, label: '' })) };
    if (S.modus === 'preisliste' || S.modus === 'preise') S.mapping.columns.forEach(c => { if (!['material', 'price'].includes(c.role)) c.role = 'ignore'; });
    if (S.modus === 'merkmale') { const h = r.analysis.columns; const find = re => (h.find(c => re.test(c.header.toLowerCase())) || {}).index; S.mcols = { headerRow: r.analysis.headerRow, merkmal: find(/^merkmal$|merkmal(name)?$|atnam|characteristic/) ?? 0, wert: find(/wert|value|atwrt/) ?? 1, bezeichnung: find(/bezeichnung|text|atwtb/) ?? 2 }; }
    if (S.modus === 'neu') S.meta.name = S.meta.name || file.name.replace(/\.(xlsx|csv|txt)$/i, '').replace(/^Beispiel_Materialliste_/, '').replace(/[_-]+/g, ' ');
    S.step = 3; paint();
  } catch (e) { st.innerHTML = `<div class="note err">${icon('warn')}<span>${esc(e.message)}</span></div>`; }
}

/* 3 – Zuordnung */
function step3() {
  const a = S.an.analysis;
  if (S.modus === 'merkmale') {
    const o = sel => a.columns.map(c => `<option value="${c.index}" ${S.mcols[sel] === c.index ? 'selected' : ''}>${esc(c.header)}</option>`).join('');
    return `<div class="card box"><h2>Welche Spalte ist was?</h2><p class="muted" style="margin-bottom:14px">Datei „${esc(S.file)}“ · ${a.rowCount} Zeilen.</p>
      <div class="grid3"><div class="field"><label>Merkmal (z. B. FARBE)</label><select class="input" data-mc="merkmal">${o('merkmal')}</select></div><div class="field"><label>Wert (z. B. 7035)</label><select class="input" data-mc="wert">${o('wert')}</select></div><div class="field"><label>Bezeichnung (z. B. Lichtgrau)</label><select class="input" data-mc="bezeichnung">${o('bezeichnung')}</select></div></div>
      ${previewTable(a)}${nav3()}</div>`;
  }
  const allowed = S.modus === 'preisliste' || S.modus === 'preise' ? ['material', 'price', 'ignore'] : Object.keys(ROLE_NAMES);
  const problems = mappingProblems();
  return `<div class="card box"><h2>Welche Spalte ist was?</h2><p class="muted" style="margin-bottom:14px">Datei „${esc(S.file)}“ · ${a.rowCount} Zeilen · Kopfzeile in Zeile ${a.headerRow + 1}. Das System hat die Spalten bereits vorsortiert – bitte kurz prüfen.</p>
    <div class="colmap">${S.mapping.columns.map((c, i) => `<div class="cm"><div><b>${esc(c.header)}</b><div class="smp">${c.distinct} verschiedene Werte${c.numeric ? ' · Zahlen' : ''}</div></div>
      <select class="input" data-role="${i}">${allowed.map(r => `<option value="${r}" ${c.role === r ? 'selected' : ''}>${esc(ROLE_NAMES[r])}</option>`).join('')}</select>
      <div>${c.role === 'merkmal' ? `<input class="input" data-label="${i}" value="${esc(c.label)}" placeholder="Name für Kunden: ${esc(c.header.replace(/\s*[[(][^\])]*[\])]/g, ''))}">` : ''}<div class="smp" title="${esc(c.samples.join(', '))}">z. B. ${esc(c.samples.slice(0, 5).join(' · ') || '–')}</div></div></div>`).join('')}</div>
    ${S.modus === 'neu' ? `<h3 style="margin:22px 0 10px">Angaben zum neuen Produkt</h3><div class="grid2">
      <div class="field"><label for="mName">Produktname *</label><input id="mName" value="${esc(S.meta.name)}"></div>
      <div class="field"><label for="mFam">Bereich</label><select id="mFam" class="input">${Object.entries(FAM).map(([k, n]) => `<option value="${k}" ${S.meta.family === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="field"><label for="mCat">Kategorie</label><input id="mCat" value="${esc(S.meta.category)}" placeholder="z. B. Werkstatt- & Materialschränke"></div>
      <div class="field"><label for="mB">3D-Darstellung</label><select id="mB" class="input"><option value="">später festlegen</option>${(S.builders || []).map(b => `<option value="${b.id}" ${S.meta.builder === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select><div class="help">Der Baukasten wird automatisch mit Breite, Höhe, Tiefe und Farbe verbunden.</div></div></div>` : ''}
    ${S.modus === 'preisliste' ? `<label class="check" style="margin-top:14px"><input type="checkbox" id="plRepl" ${S.ersetzen ? 'checked' : ''}> Bisherige Preisliste vollständig ersetzen (sonst: ergänzen und überschreiben)</label>` : ''}
    ${problems.length ? `<div class="note warn" style="margin-top:16px">${icon('warn')}<span>${problems.map(esc).join('<br>')}</span></div>` : ''}
    ${previewTable(a)}${nav3(problems.length > 0)}</div>`;
}
function previewTable(a) {
  return `<h3 style="margin:22px 0 10px">Vorschau der ersten Zeilen</h3><div class="table-wrap" style="max-height:300px"><table class="table"><thead><tr>${a.columns.map(c => `<th>${esc(c.header)}</th>`).join('')}</tr></thead><tbody>${a.preview.map(r => `<tr>${a.columns.map(c => `<td class="small">${esc(r[c.index] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const nav3 = (blocked) => `<div style="margin-top:18px;display:flex;gap:10px"><button class="btn ghost lg" data-back>${icon('arrowL', 's')} Andere Datei</button><button class="btn dark lg" id="next3" ${blocked ? 'disabled' : ''}>Weiter zur Prüfung ${icon('arrowR', 's')}</button></div>`;
function mappingProblems() {
  const cols = S.mapping.columns; const has = r => cols.some(c => c.role === r); const out = [];
  if (!has('material')) out.push('Bitte eine Spalte als „Artikelnummer (SAP-Material)“ festlegen.');
  if ((S.modus === 'preisliste' || S.modus === 'preise') && !has('price')) out.push('Bitte die Spalte mit dem Preis festlegen.');
  if (['neu', 'ergaenzen', 'ersetzen'].includes(S.modus) && !has('merkmal')) out.push('Bitte mindestens eine Spalte als „Auswahlmöglichkeit (Merkmal)“ festlegen – z. B. Breite oder Farbe.');
  for (const r of ['material', 'price', 'text', 'shop']) if (cols.filter(c => c.role === r).length > 1) out.push(`„${ROLE_NAMES[r]}“ ist mehreren Spalten zugeordnet – bitte nur eine wählen.`);
  return out;
}

/* 4 – Prüfen */
function step4() {
  if (S.result) {
    return `<div class="card box"><div class="note ok" style="margin-bottom:16px">${icon('ok')}<span><b>Import abgeschlossen.</b></span></div><ul style="padding-left:18px;display:grid;gap:4px">${S.result.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      <div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap">${S.result.productId ? `<a class="btn primary lg" href="/intern/produkte/${esc(S.result.productId)}">${icon('edit', 's')} Produkt im Editor öffnen</a><a class="btn ghost lg" target="_blank" href="/konfigurator?p=${esc(S.result.productId)}&entwurf=1">${icon('eye', 's')} Vorschau</a>` : ''}<button class="btn ghost lg" id="again">${icon('upload', 's')} Weitere Datei importieren</button></div>
      ${S.result.productId ? `<div class="helpbox" style="margin-top:20px">${icon('info')}<div><b>Wie geht es weiter?</b>Die Änderungen sind im <b>Entwurf</b>. Prüfen Sie im Editor Namen, Bilder und 3D-Darstellung, öffnen Sie die Vorschau und klicken Sie dann auf „Freigeben“.</div></div>` : ''}</div>`;
  }
  const m = MODES.find(x => x.id === S.modus); const cols = S.mapping.columns;
  const prod = S.prods.find(p => p.id === S.productId);
  const merk = cols.filter(c => c.role === 'merkmal');
  const lines = [`Aktion: <b>${esc(m.name)}</b>`, `Datei: ${esc(S.file)} (${S.an.analysis.rowCount} Zeilen)`];
  if (prod) lines.push(`Produkt: <b>${esc(prod.name)}</b> – Änderungen landen im Entwurf`);
  if (S.modus === 'neu') lines.push(`Neues Produkt: <b>${esc(S.meta.name)}</b> (${esc(FAM[S.meta.family])}) – wird als Entwurf angelegt`);
  if (merk.length) lines.push(`Auswahlmöglichkeiten: ${merk.map(c => `<b>${esc(c.label || c.header.replace(/\s*[[(][^\])]*[\])]/g, ''))}</b> (${c.distinct} Werte)`).join(', ')}`);
  if (S.modus === 'preisliste') lines.push(S.ersetzen ? '<b>Die bisherige Preisliste wird ersetzt.</b>' : 'Die Preise werden zur bestehenden Preisliste hinzugefügt bzw. überschreiben gleiche Nummern.', 'Wirkt <b>sofort</b> auf alle Produkte (kein Entwurf).');
  if (S.modus === 'ersetzen') lines.push('<b>Achtung:</b> Die bisherige Artikeltabelle wird vollständig ersetzt (im Entwurf – vor der Freigabe rückgängig machbar).');
  return `<div class="card box"><h2>Bitte prüfen</h2><ul style="padding-left:18px;display:grid;gap:6px;margin:10px 0 18px">${lines.map(l => `<li>${l}</li>`).join('')}</ul>
    <div class="note err" id="err4" hidden>${icon('warn')}<span></span></div>
    <div style="display:flex;gap:10px"><button class="btn ghost lg" data-back>${icon('arrowL', 's')} Zurück</button><button class="btn primary lg" id="apply">${icon('ok', 's')} Jetzt übernehmen</button></div></div>`;
}

/* Ereignisse */
function bind() {
  $$('[data-modus]').forEach(b => b.onclick = () => { S.modus = b.dataset.modus; if (!S.productId && S.prods[0]) S.productId = S.prods[0].id; paint(); });
  const pr = $('#prod'); if (pr) pr.onchange = () => { S.productId = pr.value; };
  const n1 = $('#next1'); if (n1) n1.onclick = async () => { if (pr) S.productId = pr.value; if (!S.builders) S.builders = (await api('/api/intern/produkte')).builders || []; S.step = 2; paint(); };
  $$('[data-back]').forEach(b => b.onclick = () => { S.step = Math.max(1, S.step - 1); paint(); });
  const dz = $('#dz'), f = $('#file');
  if (dz) {
    f.onchange = () => f.files[0] && upload(f.files[0]);
    dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
    dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]); };
  }
  $$('[data-role]').forEach(s => s.onchange = () => { S.mapping.columns[+s.dataset.role].role = s.value; saveMeta(); paint(); });
  $$('[data-label]').forEach(i => i.oninput = () => { S.mapping.columns[+i.dataset.label].label = i.value; });
  $$('[data-mc]').forEach(s => s.onchange = () => { S.mcols[s.dataset.mc] = Number(s.value); });
  const n3 = $('#next3'); if (n3) n3.onclick = () => { saveMeta(); if (S.modus === 'neu' && !S.meta.name.trim()) { toast('Bitte einen Produktnamen eingeben.', { kind: 'err' }); return; } S.step = 4; paint(); };
  const ap = $('#apply'); if (ap) ap.onclick = apply;
  const ag = $('#again'); if (ag) ag.onclick = () => render(S.el);
  const cl = $('#clearPl'); if (cl) cl.onclick = async () => { if (!(await confirmDialog({ title: 'Preisliste leeren?', text: 'Danach gelten wieder die Preise, die in den Produkten hinterlegt sind.', ok: 'Leeren', danger: true }))) return; await api('/api/intern/preisliste', { method: 'DELETE' }); toast('Preisliste geleert.', { kind: 'ok' }); render(S.el); };
}
function saveMeta() {
  const g = id => $('#' + id); if (g('mName')) S.meta = { name: g('mName').value, family: g('mFam').value, category: g('mCat').value, builder: g('mB').value };
  if (g('plRepl')) S.ersetzen = g('plRepl').checked;
}
async function apply() {
  const b = $('#apply'); b.disabled = true; b.innerHTML = '<span class="spinner"></span> Wird übernommen …';
  try {
    const body = { token: S.an.token, modus: S.modus, mapping: S.mapping, productId: S.productId, ersetzen: S.ersetzen, merkmalSpalten: S.mcols };
    if (S.modus === 'neu') body.meta = { name: S.meta.name.trim(), family: S.meta.family, category: S.meta.category, model: S.meta.builder ? { type: 'builder', builder: S.meta.builder, params: guessParams(S.meta.builder) } : undefined };
    S.result = await api('/api/intern/import/anwenden', { method: 'POST', body });
    paint();
  } catch (e) { b.disabled = false; b.innerHTML = `${icon('ok', 's')} Jetzt übernehmen`; const er = $('#err4'); er.hidden = false; $('span', er).textContent = e.message; }
}
/** Spaltennamen → Einstellungen des 3D-Baukastens (Breite → width …) */
function guessParams(builder) {
  const out = {}; const merk = S.mapping.columns.filter(c => c.role === 'merkmal');
  const slug = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/\s*[[(][^\])]*[\])]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const id = c => slug(c.label || c.header);
  const find = re => merk.find(c => re.test(c.label || c.header));
  const map = { width: /breite/i, height: /h(ö|oe)he/i, depth: /tiefe/i, bodyColor: /farbe|ral|korpus/i, frontColor: /farbe|ral|t(ü|ue)r|front/i, shelves: /b(ö|oe)den/i, drawers: /schublade/i };
  const b = (S.builders || []).find(x => x.id === builder);
  for (const p of (b ? b.params : [])) { const re = map[p.id]; const c = re && find(re); if (c) out[p.id] = `{${id(c)}}`; }
  return out;
}
