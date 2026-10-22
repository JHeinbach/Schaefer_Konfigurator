/* =====================================================================
   Mitarbeiterbereich – KI-Import (Produktdaten mit ChatGPT, Claude, Gemini … erstellen)
   ---------------------------------------------------------------------
   Inhalt
     1. Schritt 1: fertigen Prompt holen (immer passend zu den aktuellen 3D-Baukästen) – kopieren oder speichern
     2. Schritt 2: Antwort der KI einfügen oder Datei ablegen (.json, .txt, .md)
     3. Schritt 3: Prüfbericht – sofort im Browser (shared/ai-import.js), verbindlich auf dem Server;
        Korrektur-Prompt für die KI; als Entwurf übernehmen (neues Produkt oder Entwurf ersetzen)

   Übernommen wird immer nur ein ENTWURF. Für Kunden sichtbar wird das Produkt erst nach Prüfung und
   „Veröffentlichen“ im Produkt-Assistenten.
   ===================================================================== */
import { go, pageHead, helpBox, fail, esc, icon, api, toast, $, $$ } from './app.js';
import { confirmDialog, fmtNum } from '../ui.js';
import { extractJson, normalizeImport, analyzeImport, correctionPrompt } from '/shared/ai-import.js';

import { isProductPackage, packageIssues, packageReferences, packageCaseIssues, appendImportIssues } from '/shared/product-package.js';
import { uploadFile, checkUploadFile } from './upload.js';

const LEVEL = { fehler: ['rot', 'Fehler'], warnung: ['gelb', 'Warnung'], hinweis: ['grau', 'Hinweis'] };
const AREAS_STEP = { 'Grunddaten': 'grunddaten', 'Darstellung': 'darstellung', 'Auswahlmöglichkeiten': 'auswahl', 'Regeln': 'regeln', 'Artikelnummern & Preise': 'artikel' };

async function copyText(text, what) {
  try { await navigator.clipboard.writeText(text); toast(`${what} kopiert – jetzt im KI-Werkzeug einfügen.`, { kind: 'ok' }); }
  catch {
    const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
    try { document.execCommand('copy'); toast(`${what} kopiert.`, { kind: 'ok' }); } catch { toast('Kopieren nicht möglich – bitte „Als Datei speichern“ nutzen.', { kind: 'err' }); }
    t.remove();
  }
}
function saveFile(text, name, type = 'text/markdown') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` })); a.download = name;
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

export async function render(el) {
  const products = (await api('/api/intern/produkte')).items || [];
  el.innerHTML = pageHead({ title: 'Produkt mit KI importieren', crumbs: '<a href="/intern/produkte">Produkte</a> ›',
    lead: 'Originalmodelle und Produktvorgaben an ein KI-Werkzeug geben. Hier ausschließlich dessen fertige Ausgabe übernehmen: Produktdaten, GLB-Dateien, Maße, Farben, Varianten und Bewegungen – für jeden Hersteller.' })
    + helpBox('So geht es', '1. Prompt kopieren und im KI-Werkzeug (ChatGPT, Claude, Gemini, Copilot …) einfügen. 2. Dort Unterlagen und Originalmodelle anhängen; die KI braucht Werkzeuge für den tatsächlichen 3D-Export. 3. Das fertige Paket entpacken, als Ordner oder zusammengehörige Dateien auswählen und prüfen. 4. Gefundene Punkte mit dem Korrektur-Prompt von der KI beheben lassen. 5. Als Entwurf übernehmen – veröffentlicht wird erst nach Ihrer Freigabe im Produkt-Assistenten.')
    + `<div class="ki-steps">
      <section class="card box"><h2><span class="ki-n">1</span> Prompt für Ihr KI-Werkzeug</h2>
        <div class="grid2"><div class="field"><label for="kn">Produktname (optional)</label><input id="kn" placeholder="z. B. Werkstattschrank FS Serie 2"></div>
          <div class="field"><label for="kh">Hinweise an die KI (optional)</label><input id="kh" placeholder="z. B. nur Breiten 545 und 1.055 mm, Preise aus Liste 2027"></div></div>
        <div class="ki-acts"><button class="btn primary" id="cp">${icon('copy', 's')} Prompt kopieren</button><button class="btn ghost" id="dl">${icon('download', 's')} Als Datei speichern</button><span class="small muted" id="pinfo"></span></div>
      </section>
      <section class="card box"><h2><span class="ki-n">2</span> Antwort der KI einfügen</h2>
        <div class="field"><label for="ans">produkt.json oder bisherige KI-Antwort</label><textarea id="ans" class="mono ki-ans" spellcheck="false" placeholder="Hier die vollständige Antwort der KI einfügen – oder die Dateien des entpackten Produktpakets hierher ziehen."></textarea>
          <div class="help">Text vor oder nach dem JSON-Block stört nicht. <label class="lnk"><input type="file" id="file" accept=".json,.txt,.md,.glb,.png,.jpg,.jpeg,.webp" multiple hidden>Dateien auswählen …</label> · <label class="lnk"><input type="file" id="folder" webkitdirectory multiple hidden>Paketordner auswählen …</label></div></div>
        <p class="small muted" id="files-info" role="status" aria-live="polite">Noch keine Modelldateien ausgewählt. ZIP-Dateien vorher entpacken.</p><div class="ki-acts"><button class="btn primary" id="chk">${icon('check', 's')} Prüfen</button></div>
      </section>
      <section class="card box" id="rep" hidden></section>
    </div>`;

  /* 1. Prompt */
  const promptUrl = () => `/api/intern/ki-import/vorlage?produktname=${encodeURIComponent($('#kn').value.trim())}&hinweise=${encodeURIComponent($('#kh').value.trim())}`;
  const getPrompt = async () => (await api(promptUrl())).prompt;
  $('#cp').onclick = async () => { try { const p = await getPrompt(); await copyText(p, 'Prompt'); $('#pinfo').textContent = `${fmtNum(p.length)} Zeichen · aktuell zu allen 3D-Baukästen`; } catch (e) { fail(e); } };
  $('#dl').onclick = async () => { try { saveFile(await getPrompt(), `SCHAEFER_Produkt-Prompt_${new Date().toISOString().slice(0, 10)}.md`); } catch (e) { fail(e); } };

  /* 2. Antwort */
  const ans = $('#ans'), filesInfo = $('#files-info');
  let selectedFiles = [], checkId = 0;
  const uploaded = new Map();
  const invalidate = () => { checkId++; $('#rep').hidden = true; };
  ans.addEventListener('input', invalidate);
  const loadFiles = async list => {
    const files = [...list]; if (!files.length) return;
    if (files.length > 100) { toast('Bitte einen Paketordner mit höchstens 100 Dateien auswählen.', { kind: 'err' }); return; }
    const manifests = files.filter(f => /(^|\/)produkt\.json$/i.test(f.name));
    const textFiles = manifests.length ? manifests : files.filter(f => /\.(json|txt|md)$/i.test(f.name) && !/^readme\./i.test(f.name));
    if (textFiles.length !== 1) { toast('Bitte genau eine produkt.json zusammen mit den zugehörigen Dateien auswählen.', { kind: 'err' }); return; }
    if (textFiles[0].size > 5 * 1024 * 1024) { toast('Die Produktdefinition ist größer als 5 MB.', { kind: 'err' }); return; }
    invalidate(); selectedFiles = files; uploaded.clear();
    ans.value = await textFiles[0].text();
    filesInfo.textContent = `${files.length} Dateien ausgewählt. Beim Prüfen werden benötigte Medien hochgeladen und mit dem Produkt verknüpft.`;
    await check();
  };
  $('#file').onchange = e => loadFiles(e.target.files).catch(fail);
  $('#folder').onchange = e => loadFiles(e.target.files).catch(fail);
  ans.addEventListener('dragover', e => { e.preventDefault(); ans.classList.add('drop'); });
  ans.addEventListener('dragleave', () => ans.classList.remove('drop'));
  ans.addEventListener('drop', e => { e.preventDefault(); ans.classList.remove('drop'); loadFiles(e.dataTransfer.files).catch(fail); });
  $('#chk').onclick = () => check();

  /* 3. Prüfen: lokale Vollständigkeit, SHA-256, bestehender Medienupload, verbindliche Serverprüfung. */
  async function check() {
    const attempt = ++checkId, text = ans.value, rep = $('#rep'); rep.hidden = false;
    let local, parsed;
    const chosen = new Map();
    try {
      parsed = extractJson(text);
      const n = normalizeImport(parsed);
      local = { definition: n.definition, notes: n.notes, offeneFragen: n.openQuestions, bericht: analyzeImport(n.definition), paket: isProductPackage(parsed) };
      if (local.paket) {
        for (const ref of packageReferences(parsed)) {
          const exact = selectedFiles.filter(f => f.webkitRelativePath ? f.webkitRelativePath.split('/').slice(1).join('/') === ref.path : f.name === ref.path);
          const candidates = exact.length ? exact : selectedFiles.filter(f => !f.webkitRelativePath && f.name === ref.path.split('/').pop());
          if (candidates.length === 1) chosen.set(ref.path, candidates[0]);
        }
        appendImportIssues(local.bericht, [...packageIssues(parsed, chosen.keys()), ...packageCaseIssues(parsed, n.definition)]);
      }
    } catch (e) { rep.innerHTML = `<h2><span class="ki-n">3</span> Prüfbericht</h2><div class="note err">${icon('warn')}<div><b>${esc(e.message)}</b>${e.hint ? `<br>${esc(e.hint)}` : ''}</div></div>`; return; }
    if (local.paket && !local.bericht.ok) { local.korrekturPrompt = correctionPrompt(local.bericht); paint(local, false); return; }
    paint(local, true);
    const request = { text, dateien: {} };
    try {
      if (local.paket) {
        // Erst alle Prüfsummen prüfen; ein beschädigtes Paket lädt keine Medien hoch.
        for (const f of parsed.dateien) {
          const file = chosen.get(f.pfad); checkUploadFile(file);
          const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))].map(n => n.toString(16).padStart(2, '0')).join('');
          if (attempt !== checkId) return;
          if (hash !== f.sha256) throw new Error(`Prüfsumme von „${f.pfad}“ stimmt nicht. Die KI muss die endgültige Datei und deren SHA-256 erneut liefern.`);
        }
        for (const f of parsed.dateien) {
          const file = chosen.get(f.pfad);
          let asset = uploaded.get(file);
          if (!asset) {
            filesInfo.textContent = `Datei wird verarbeitet: ${f.pfad}`;
            asset = (await uploadFile(file, { onProgress: p => { if (attempt === checkId) filesInfo.textContent = `${f.pfad}: ${Math.round(p * 100)} % hochgeladen`; }, onPhase: phase => { if (attempt === checkId && phase === 'verarbeiten') filesInfo.textContent = `${f.pfad}: 3D-/Bildprüfung und Optimierung …`; } })).item;
            uploaded.set(file, asset);
          }
          if (attempt !== checkId) return;
          request.dateien[f.pfad] = asset.id;
        }
      }
      const result = await api('/api/intern/ki-import/pruefen', { method: 'POST', body: request });
      if (attempt !== checkId) return;
      filesInfo.textContent = local.paket ? `${chosen.size} Dateien geprüft und verknüpft. ${parsed.prueffaelle.length} Konfigurationsfälle durch die Regel-Engine geprüft. Geometrie und Mechanik im 3D-Entwurf kontrollieren.` : 'Produktdefinition geprüft.';
      paint(result, false, request);
    } catch (e) { if (attempt === checkId) { filesInfo.textContent = e.message; fail(e); } }
  }

  function paint(x, preliminary, request = null) {
    const rep = $('#rep'), b = x.bericht, s = b.stats, d = x.definition;
    const groups = ['fehler', 'warnung', 'hinweis'].map(l => [l, b.issues.filter(i => i.level === l)]).filter(([, l]) => l.length);
    rep.innerHTML = `<h2><span class="ki-n">3</span> Prüfbericht ${preliminary ? '<span class="small muted">(vorläufig – Server prüft …)</span>' : ''}</h2>
      <div class="ki-head"><div><b class="ki-title">${esc(d.name || '(ohne Namen)')}</b><br><span class="small muted mono">${esc(d.id || '')}</span> · <span class="small">${esc(d.category || '')}</span></div>
        <div class="ki-badges">${b.ok ? `<span class="badge gruen">${icon('check', 's')} keine Fehler</span>` : `<span class="badge rot">${b.counts.fehler} Fehler</span>`}${b.counts.warnungen ? `<span class="badge gelb">${b.counts.warnungen} Warnungen</span>` : ''}${b.counts.hinweise ? `<span class="badge grau">${b.counts.hinweise} Hinweise</span>` : ''}</div></div>
      <div class="ki-stats">${[['Merkmale', s.merkmale], ['Werte', s.werte], ['Regeln', s.regeln], ['Positionen', s.positionen], ['Tabellenzeilen', s.tabellenzeilen], ['Kombinationen', s.kombinationen], ['Vorlagen', s.vorlagen], ['Stichprobe ohne Artikel', `${s.ohneArtikel} von 200`]].map(([k, v]) => `<div><b>${esc(typeof v === 'number' ? fmtNum(v) : v)}</b><span>${k}</span></div>`).join('')}</div>
      <div class="small muted" style="margin:6px 0 14px">3D: ${esc(d.model ? (d.model.type === 'builder' ? `Baukasten „${d.model.builder}“` : d.model.type === 'glb' ? 'eigenes GLB-Modell' : d.model.type) : 'keine')}</div>
      ${x.offeneFragen && x.offeneFragen.length ? `<div class="note warn">${icon('info')}<div><b>Offene Fragen der KI</b><ul>${x.offeneFragen.map(q => `<li>${esc(q)}</li>`).join('')}</ul></div></div>` : ''}
      ${x.notes && x.notes.length ? `<details class="ki-notes"><summary>${x.notes.length} automatische Vereinheitlichung(en)</summary><ul>${x.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></details>` : ''}
      ${groups.map(([l, list]) => `<h3 class="ki-h3">${LEVEL[l][1]}${list.length > 1 ? (l === 'hinweis' ? 'e' : '') : ''} (${list.length})</h3><ul class="ki-issues">${list.map(i => `<li><span class="badge ${LEVEL[l][0]}">${esc(i.area || '')}</span><div><b>${esc(i.message)}</b>${i.hint ? `<br><span class="small">${esc(i.hint)}</span>` : ''}${i.path ? `<br><span class="small muted mono">${esc(i.path)}</span>` : ''}</div></li>`).join('')}</ul>`).join('')}
      <div class="ki-final">
        ${b.counts.fehler || b.counts.warnungen ? `<button class="btn ghost" id="fix">${icon('copy', 's')} Korrektur-Prompt kopieren</button>` : ''}
        <div class="field" style="margin:0"><label for="ziel">Übernehmen als</label><select id="ziel"><option value="neu">Neues Produkt (Entwurf)</option>${products.map(p => `<option value="${esc(p.id)}" data-rev="${p.revision}">Entwurf von „${esc(p.name)}“ ersetzen</option>`).join('')}</select></div>
        <button class="btn primary" id="take" ${preliminary || !request || x.paket && !b.ok ? 'disabled' : ''}>${icon('wand', 's')} Als Entwurf anlegen</button>
      </div>`;
    if (preliminary) return;
    $('#fix') && ($('#fix').onclick = () => copyText(x.korrekturPrompt, 'Korrektur-Prompt'));
    $('#take').onclick = async () => {
      if (!request || request.text !== ans.value) { toast('Die Antwort wurde geändert. Bitte erneut prüfen.', { kind: 'err' }); return; }
      const sel = $('#ziel'), ziel = sel.value, rev = sel.selectedOptions[0].dataset.rev;
      if (ziel !== 'neu' && !(await confirmDialog({ title: 'Entwurf ersetzen?', text: `Der aktuelle Entwurf von „${sel.selectedOptions[0].textContent.replace(/^Entwurf von „|“ ersetzen$/g, '')}“ wird durch die importierten Daten ersetzt. Die veröffentlichte Version bleibt unverändert, frühere Versionen lassen sich zurückholen.`, ok: 'Ersetzen', danger: true }))) return;
      let trotz = false;
      if (!b.ok) { trotz = await confirmDialog({ title: `Trotz ${b.counts.fehler} Fehler anlegen?`, text: 'Der Entwurf wird angelegt, kann aber erst veröffentlicht werden, wenn alle Fehler behoben sind. Besser: Korrektur-Prompt an die KI geben und neu prüfen.', ok: 'Trotzdem anlegen' }); if (!trotz) return; }
      try {
        const r = await api('/api/intern/ki-import/uebernehmen', { method: 'POST', body: { ...request, ziel, expectedRevision: ziel === 'neu' ? undefined : Number(rev), trotzFehlern: trotz } });
        toast(`Entwurf ${r.neu ? 'angelegt' : 'ersetzt'}: ${r.id}. Jetzt im Produkt-Assistenten prüfen und veröffentlichen.`, { kind: 'ok', ms: 7000 });
        go(`/intern/produkte/${encodeURIComponent(r.id)}`);
      } catch (e) { fail(e); }
    };
    // Klick auf einen Befund: Bereich im Assistenten nach der Übernahme
    $$('.ki-issues li', rep).forEach(li => li.title = AREAS_STEP[li.querySelector('.badge').textContent] ? 'Nach der Übernahme im Produkt-Assistenten im passenden Schritt korrigierbar' : '');
  }
}
