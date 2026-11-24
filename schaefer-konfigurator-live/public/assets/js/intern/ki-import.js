/* =====================================================================
   Mitarbeiterbereich – KI-Import (Produktdaten mit ChatGPT, Claude, Gemini … erstellen)
   ---------------------------------------------------------------------
   Inhalt
     1. Schritt 1: GLB hochladen/auswählen, modellbezogenen Prompt holen (alternativ vollständiges Paket) – kopieren oder speichern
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
  const library = (await api('/api/intern/medien?art=modell')).items || [];
  el.innerHTML = pageHead({ title: 'Produkt mit KI importieren', crumbs: '<a href="/intern/produkte">Produkte</a> ›',
    lead: 'GLB hier hochladen, dasselbe Modell und Ihre Vorgaben an die KI geben. Die KI liefert eine Textdatei mit Auswahlmöglichkeiten, Regeln, Maßen, Farben und Bewegungen.' })
    + helpBox('Wie funktioniert der KI-Import?', '1. GLB hochladen oder auswählen. 2. Modellbezogenen Prompt kopieren und zusammen mit dem Modell und Ihren Vorgaben an die KI geben. 3. Deren JSON-Antwort hier einfügen oder als Datei auswählen. 4. Prüfen und als Entwurf anlegen. Bewegliche Teile müssen im GLB getrennt vorliegen. Zusätzliche Formen benötigen zusätzliche Modelle; vorhandene Teile können vervielfältigt werden.')
    + `<div class="ki-steps">
      <section class="card box"><h2><span class="ki-n">1</span> Modell und Prompt für Ihr KI-Werkzeug</h2>
        <div class="field"><label for="workflow">Ablauf</label><select id="workflow"><option value="regeln">Eigenes GLB + Regeldatei der KI</option><option value="paket">Vollständiges KI-Paket oder vorhandener Baukasten</option></select></div>
        <div id="model-setup">
          <div class="grid2"><div class="field"><label for="model-upload">GLB hochladen (auch mehrere)</label><input type="file" id="model-upload" accept=".glb" multiple></div>
          <div class="field"><label for="model-library">Bereits hochgeladenes Modell</label><select id="model-library"></select><button class="btn ghost" id="model-add">Modell hinzufügen</button></div></div>
          <div id="models-list"></div><p class="small muted" id="models-info" role="status" aria-live="polite">Noch kein GLB ausgewählt. Die KI erhält im Prompt dessen Bauteilstruktur und genaue Dateizuordnung.</p>
        </div>
        <div class="grid2"><div class="field"><label for="kn">Produktname (optional)</label><input id="kn" placeholder="z. B. Werkstattschrank FS Serie 2"></div>
          <div class="field"><label for="kh">Hinweise an die KI (optional)</label><input id="kh" placeholder="z. B. nur Breiten 545 und 1.055 mm, Preise aus Liste 2027"></div></div>
        <div class="ki-acts"><button class="btn primary" id="cp">${icon('copy', 's')} Prompt kopieren</button><button class="btn ghost" id="dl">${icon('download', 's')} Als Datei speichern</button><span class="small muted" id="pinfo"></span></div>
        <div id="anlagen" class="ki-anlagen" hidden></div>
        <details class="ki-how"><summary>So geben Sie den Auftrag an die KI</summary><ul>
          <li><b>Chat (ChatGPT, Claude, Gemini):</b> Prompt einfügen, das GLB bzw. Ihre Unterlagen anhängen – und, falls angeboten, die Bauteilliste. Die KI antwortet mit einem JSON-Codeblock.</li>
          <li><b>Agent mit Dateizugriff (Codex, Claude Code, Antigravity):</b> Prompt als Datei speichern und zusammen mit GLB, Unterlagen und Bauteilliste in einen Ordner legen. Die KI schreibt <code>produkt.json</code>.</li>
          <li>Die Antwort (Text oder Datei) unten bei Schritt 2 einfügen bzw. ablegen.</li></ul></details>
      </section>
      <section class="card box"><h2><span class="ki-n">2</span> Antwort der KI einfügen</h2>
        <div class="field"><label for="ans">Regeldatei (produkt.json) oder vollständige KI-Antwort</label><textarea id="ans" class="mono ki-ans" spellcheck="false" placeholder="Hier die vollständige Antwort der KI einfügen – oder die Dateien des entpackten Produktpakets hierher ziehen."></textarea>
          <div class="help">Text vor oder nach dem JSON-Block stört nicht. <label class="lnk"><input type="file" id="file" accept=".json,.txt,.md,.glb,.png,.jpg,.jpeg,.webp" multiple hidden>Dateien auswählen …</label> · <label class="lnk"><input type="file" id="folder" webkitdirectory multiple hidden>Paketordner auswählen …</label></div></div>
        <p class="small muted" id="files-info" role="status" aria-live="polite">Hier genügt die Textantwort der KI. Vollständige ZIP-Pakete vorher entpacken.</p><div class="ki-acts"><button class="btn primary" id="chk">${icon('check', 's')} Prüfen</button></div>
      </section>
      <section class="card box" id="rep" hidden></section>
    </div>`;

  /* 1. GLBs zuerst bereitstellen; Prompt und Import verwenden dieselben serverseitigen Zuordnungen. */
  const models = new Map();
  let boundFiles = new Map(), modelBusy = false;
  const rulesMode = () => $('#workflow').value === 'regeln';
  const refreshModels = () => {
    $('#model-library').innerHTML = '<option value="">Modell auswählen …</option>' + library.filter(a => !models.has(a.id)).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');
    $('#models-list').innerHTML = [...models.values()].map(a => `<div class="ki-acts"><span>${esc(a.name)} · ${fmtNum(a.report?.bauteilMetadaten?.length || a.report?.bauteile?.length || 0)} Bauteile/Gruppen</span><button class="btn ghost" data-remove-model="${esc(a.id)}" aria-label="${esc(a.name)} entfernen">Entfernen</button></div>`).join('');
    $$('[data-remove-model]').forEach(btn => btn.onclick = () => { models.delete(btn.dataset.removeModel); boundFiles.clear(); invalidate(); refreshModels(); });
    $('#model-setup').hidden = !rulesMode();
    for (const id of ['cp', 'dl']) $('#' + id).disabled = modelBusy || rulesMode() && !models.size;
    $('#chk').disabled = modelBusy;
    $('#model-upload').disabled = modelBusy; $('#model-add').disabled = modelBusy;
    $('#models-info').textContent = modelBusy ? 'Modell wird hochgeladen und geprüft …' : models.size ? `${models.size} Modell(e) ausgewählt. Jetzt Prompt kopieren und zusammen mit dem GLB/CAD und den fachlichen Vorgaben an die KI geben.` : 'Noch kein GLB ausgewählt. Zuerst hochladen oder aus der Medienbibliothek hinzufügen.';
  };
  const promptUrl = () => `/api/intern/ki-import/vorlage?produktname=${encodeURIComponent($('#kn').value.trim())}&hinweise=${encodeURIComponent($('#kh').value.trim())}${rulesMode() ? '&modelle=' + encodeURIComponent([...models.keys()].join(',')) : ''}`;
  let anlagen = [];
  const showAnlagen = () => {
    const box = $('#anlagen'); box.hidden = !anlagen.length;
    box.innerHTML = anlagen.length ? `<p class="small"><b>Großes Modell:</b> Die Bauteilliste steht nicht im Prompt, sondern als eigene Datei. Geben Sie sie der KI zusammen mit dem Prompt.</p><div class="ki-acts">${anlagen.map((a, i) => `<button class="btn ghost sm" data-anlage="${i}">${icon('download', 's')} ${esc(a.name)} <span class="muted">(${fmtNum(a.text.split('\n').length)} Zeilen)</span></button>`).join('')}</div>` : '';
    $$('[data-anlage]', box).forEach(b => { b.onclick = () => { const a = anlagen[+b.dataset.anlage]; if (a) saveFile(a.text, a.name, 'text/plain'); }; });
  };
  const getPrompt = async () => {
    if (rulesMode() && !models.size) throw new Error('Bitte zuerst ein GLB hochladen oder aus der Medienbibliothek auswählen.');
    const key = promptUrl(), result = await api(key);
    if (key !== promptUrl()) throw new Error('Die Modellauswahl wurde geändert. Bitte erneut versuchen.');
    boundFiles = new Map((result.dateien || []).map(f => [f.pfad, f]));
    anlagen = result.anlagen || []; showAnlagen();
    $('#pinfo').textContent = `${fmtNum(result.prompt.length)} Zeichen${anlagen.length ? ` + ${anlagen.length} Bauteilliste${anlagen.length === 1 ? '' : 'n'} als Datei` : ''}`;
    return result.prompt;
  };
  $('#cp').onclick = async () => { try { await copyText(await getPrompt(), 'Prompt'); } catch (e) { fail(e); } };
  $('#dl').onclick = async () => { try { saveFile(await getPrompt(), `KI-Auftrag_${new Date().toISOString().slice(0, 10)}.md`); } catch (e) { fail(e); } };
  $('#workflow').onchange = () => { boundFiles.clear(); anlagen = []; showAnlagen(); invalidate(); refreshModels(); $('#pinfo').textContent = ''; };
  $('#model-add').onclick = () => {
    const asset = library.find(a => a.id === $('#model-library').value); if (!asset) return;
    if (models.size >= 40) { toast('Bitte höchstens 40 Modelle auswählen.', { kind: 'err' }); return; }
    models.set(asset.id, asset); boundFiles.clear(); invalidate(); refreshModels();
  };
  $('#model-upload').onchange = async e => {
    const files = [...e.target.files]; if (!files.length) return;
    try {
      if (files.length + models.size > 40) throw new Error('Bitte höchstens 40 Modelle auswählen.');
      for (const file of files) { if (!/\.glb$/i.test(file.name)) throw new Error('Bitte ein GLB wählen. CAD-Dateien vorher als GLB mit getrennten Bauteilen exportieren.'); checkUploadFile(file); }
      modelBusy = true; invalidate(); refreshModels();
      for (const file of files) {
        const asset = (await uploadFile(file, { onProgress: p => { $('#models-info').textContent = `${file.name}: ${Math.round(p * 100)} % hochgeladen`; }, onPhase: phase => { if (phase === 'verarbeiten') $('#models-info').textContent = `${file.name}: Modell prüfen und für die Vorschau vorbereiten …`; } })).item;
        models.set(asset.id, asset); if (!library.some(a => a.id === asset.id)) library.unshift(asset);
      }
    } catch (error) { fail(error); }
    finally { modelBusy = false; boundFiles.clear(); e.target.value = ''; refreshModels(); }
  };

  /* 2. Antwort */
  const ans = $('#ans'), filesInfo = $('#files-info');
  let selectedFiles = [], checkId = 0;
  const uploaded = new Map();
  const invalidate = () => { checkId++; $('#rep').hidden = true; };
  refreshModels();
  ans.addEventListener('input', invalidate);
  const loadFiles = async list => {
    const files = [...list]; if (!files.length) return;
    if (files.length > 100) { toast('Bitte einen Paketordner mit höchstens 100 Dateien auswählen.', { kind: 'err' }); return; }
    const manifests = files.filter(f => /(^|\/)produkt\.json$/i.test(f.name));
    const textFiles = manifests.length ? manifests : files.filter(f => /\.(json|txt|md)$/i.test(f.name) && !/^readme\./i.test(f.name));
    if (textFiles.length !== 1) { toast('Bitte genau eine Regeldatei (.json, .txt oder .md) auswählen, bei einem vollständigen Paket zusammen mit dessen Medien.', { kind: 'err' }); return; }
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
    rep.innerHTML = '<h2><span class="ki-n">3</span> Prüfbericht</h2><p role="status">Modelle und Regeldatei werden geprüft …</p>';
    let local, parsed;
    const chosen = new Map();
    try {
      if (modelBusy) throw new Error('Bitte warten, bis die Modelle vollständig hochgeladen wurden.');
      if (rulesMode()) await getPrompt();
      if (attempt !== checkId) return;
      parsed = extractJson(text);
      if (rulesMode() && !isProductPackage(parsed)) throw new Error('Die Regeldatei muss das Format „konfigurator-produktpaket“ aus dem Prompt verwenden. Für bisherige Baukasten-Antworten den anderen Ablauf wählen.');
      const n = normalizeImport(parsed);
      local = { definition: n.definition, notes: n.notes, offeneFragen: n.openQuestions, bericht: analyzeImport(n.definition), paket: isProductPackage(parsed) };
      if (local.paket) {
        for (const ref of packageReferences(parsed)) {
          const exact = selectedFiles.filter(f => f.webkitRelativePath ? f.webkitRelativePath.split('/').slice(1).join('/') === ref.path : f.name === ref.path);
          const candidates = exact.length ? exact : selectedFiles.filter(f => !f.webkitRelativePath && f.name === ref.path.split('/').pop());
          if (candidates.length === 1) chosen.set(ref.path, candidates[0]);
        }
        appendImportIssues(local.bericht, [...packageIssues(parsed, [...chosen.keys(), ...boundFiles.keys()]), ...packageCaseIssues(parsed, n.definition)]);
      }
    } catch (e) { if (attempt !== checkId) return; rep.innerHTML = `<h2><span class="ki-n">3</span> Prüfbericht</h2><div class="note err">${icon('warn')}<div><b>${esc(e.message)}</b>${e.hint ? `<br>${esc(e.hint)}` : ''}</div></div>`; return; }
    if (local.paket && !local.bericht.ok) { local.korrekturPrompt = correctionPrompt(local.bericht); paint(local, false); return; }
    paint(local, true);
    const request = { text, dateien: {} };
    try {
      if (local.paket) {
        // Erst alle Prüfsummen prüfen; ein beschädigtes Paket lädt keine Medien hoch.
        for (const f of parsed.dateien) {
          const file = chosen.get(f.pfad);
          if (!file) {
            const bound = boundFiles.get(f.pfad);
            if (!bound || bound.sha256 !== f.sha256) throw new Error(`Die Regeldatei passt nicht zum ausgewählten Modell „${f.pfad}“. Den Prompt mit der aktuellen Modellauswahl neu erstellen.`);
            request.dateien[f.pfad] = bound.assetId; continue;
          }
          checkUploadFile(file);
          const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))].map(n => n.toString(16).padStart(2, '0')).join('');
          if (attempt !== checkId) return;
          if (hash !== f.sha256) throw new Error(`Prüfsumme von „${f.pfad}“ stimmt nicht. Die KI muss die endgültige Datei und deren SHA-256 erneut liefern.`);
        }
        for (const f of parsed.dateien) {
          const file = chosen.get(f.pfad);
          if (!file) continue;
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
      filesInfo.textContent = local.paket ? `${parsed.dateien.length} Dateien geprüft und verknüpft. ${parsed.prueffaelle.length} Konfigurationsfälle durch die Regel-Engine geprüft. Geometrie und Mechanik im 3D-Entwurf kontrollieren.` : 'Produktdefinition geprüft.';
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
