/* =====================================================================
   Konfigurations-Studio – Dialoge
   ---------------------------------------------------------------------
   Inhalt
     1. openHistory: Entwurfsverlauf (seitlich) – Stände nach Tagen gruppiert, Art/Notiz/Person/Maße/geänderte
        Bauteile; ansehen (in der 3D-Ansicht), vergleichen, wiederherstellen (legt einen neuen Stand an)
     2. openAi: „KI & Code“ – vorgefertigter Prompt (Wunsch + Schnellvorschläge, kopieren), Antwort einfügen
        oder JSON-Code bearbeiten → prüfen → Unterschiede ansehen → übernehmen (als Stand „KI“ bzw. „Code“)
     3. openTransfer: In ein Produkt übernehmen – neues Produkt oder bestehendes (nur 3D-Modell oder alles),
        immer als Entwurf; danach Sprung in den Produkt-Assistenten oder in die Kundenansicht
     4. openRelations: Beziehungen automatisch erkennen (berührende Flächen) und ausgewählte übernehmen
     5. openCharacteristic: Merkmal anlegen (Auswahl mit Zahlenwerten oder Zahl) – auf Wunsch gleich als Größe
   ===================================================================== */
import { esc, icon, api, toast, fail, go, $, $$ } from './app.js';
import { openDialog, openSheet, confirmDialog, relTime, fmtDateTime, errHtml } from '../ui.js';
import { suggestRelations, applyRelations, uniqueId } from '/shared/studio-model.js';
import { studioPrompt, readStudioAnswer, diffModels } from '/shared/studio-prompt.js';

const KIND = { angelegt: ['Angelegt', 'grau'], geklont: ['Geklont', 'blau'], manuell: ['Gesichert', 'gruen'], automatisch: ['Zwischenstand', 'grau'], ki: ['KI', 'blau'], code: ['Code', 'blau'], wiederhergestellt: ['Wiederhergestellt', 'gelb'], uebernommen: ['Ins Produkt übernommen', 'gruen'] };
const dayLabel = iso => { const d = new Date(iso), t = new Date(); const days = Math.floor((new Date(t.toDateString()) - new Date(d.toDateString())) / 864e5); return days === 0 ? 'Heute' : days === 1 ? 'Gestern' : days < 7 ? 'Diese Woche' : days < 31 ? 'Diesen Monat' : d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }); };
const diffHtml = d => `<div class="st-diff">${d.added.length ? `<span class="add">+ ${esc(d.added.join(', '))}</span>` : ''}${d.changed.length ? `<span class="chg">~ ${esc(d.changed.join(', '))}</span>` : ''}${d.removed.length ? `<span class="del">− ${esc(d.removed.join(', '))}</span>` : ''}${d.params.length ? `<span class="chg">Größen: ${esc(d.params.join(', '))}</span>` : ''}${!d.added.length && !d.changed.length && !d.removed.length && !d.params.length ? '<span class="small muted">keine Unterschiede am 3D-Modell</span>' : ''}${d.dims ? `<span class="small muted">${d.dims.before.w}×${d.dims.before.h}×${d.dims.before.d} → ${d.dims.after.w}×${d.dims.after.h}×${d.dims.after.d} mm</span>` : ''}</div>`;

/* ---------------------------------------------------------------------
   1. Verlauf
   --------------------------------------------------------------------- */
export function openHistory(E, { restore = null } = {}) {
  const S = E.S;
  let kind = '';
  const sh = openSheet({ title: 'Entwurfsverlauf', sub: 'Jeder gesicherte Stand bleibt dauerhaft erhalten – auch Wochen später lässt er sich ansehen und wiederherstellen. Wiederherstellen legt einen neuen Stand an; nichts wird überschrieben.',
    body: `<div class="chipsel" id="hk" style="margin-bottom:12px">${[['', 'Alle'], ['manuell', 'Gesichert'], ['automatisch', 'Zwischenstände'], ['ki', 'KI/Code'], ['uebernommen', 'Übernommen']].map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === kind}">${t}</button>`).join('')}</div><div id="hl"></div>` });
  const paint = () => {
    const list = S.versions.filter(v => !kind || v.art === kind || (kind === 'ki' && v.art === 'code'));
    let day = '';
    sh.$('#hl').innerHTML = list.map(v => {
      const head = dayLabel(v.am) !== day ? `<h4 class="st-hday">${esc(day = dayLabel(v.am))}</h4>` : '';
      const [kn, kc] = KIND[v.art] || [v.art, 'grau'];
      return `${head}<div class="st-ver" data-v="${v.version}"><div class="st-ver-h"><b>Stand ${v.version}</b><span class="badge ${kc}">${esc(kn)}</span><span class="small muted" title="${esc(fmtDateTime(v.am))}">${relTime(v.am)} · ${esc(v.von || '')}</span></div>
        ${v.notiz ? `<p>${esc(v.notiz)}</p>` : ''}<p class="small muted">${v.kurz?.parts ?? 0} Bauteile${v.kurz?.dims ? ` · ${v.kurz.dims.w} × ${v.kurz.dims.h} × ${v.kurz.dims.d} mm` : ''}${v.kurz?.changed?.length ? ` · geändert: ${esc(v.kurz.changed.join(', '))}` : ''}</p>
        <div class="st-ver-acts"><button class="btn ghost sm" data-a="show">${icon('eye', 's')} Ansehen</button><button class="btn quiet sm" data-a="diff">Vergleichen</button>${S.canEdit ? `<button class="btn quiet sm" data-a="restore">${icon('undo', 's')} Wiederherstellen</button>` : ''}</div><div class="st-ver-diff"></div></div>`;
    }).join('') || '<p class="small muted">Keine Stände in dieser Auswahl.</p>';
  };
  sh.$('#hk').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; kind = b.dataset.k; $$('#hk button', sh.el).forEach(x => x.setAttribute('aria-pressed', String(x === b))); paint(); };
  const load = v => api(`/api/intern/studio/${encodeURIComponent(S.id)}/stand/${v}`).then(r => r.definition);
  sh.$('#hl').onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const v = Number(b.closest('[data-v]').dataset.v);
    try {
      if (b.dataset.a === 'show') { const def = await load(v); sh.close(); E.showVersion(v, def); }
      if (b.dataset.a === 'diff') { const def = await load(v); b.closest('[data-v]').querySelector('.st-ver-diff').innerHTML = `<p class="small muted">Gegenüber dem aktuellen Stand:</p>${diffHtml(diffModels(def.model, S.def.model))}`; }
      if (b.dataset.a === 'restore') { sh.close(); await restoreVersion(E, v); }
    } catch (x) { fail(x); }
  };
  paint();
  if (restore) { sh.close(); restoreVersion(E, restore); }
}
async function restoreVersion(E, v) {
  const S = E.S;
  if (!(await confirmDialog({ title: `Stand ${v} wiederherstellen?`, text: 'Der aktuelle Arbeitsstand wird vorher im Verlauf gesichert. Danach ist Stand ' + v + ' wieder der aktuelle Stand – als neuer Eintrag im Verlauf.', ok: 'Wiederherstellen' }))) return;
  if (S.dirty) await E.save({ stand: 'automatisch' });
  try {
    const r = await api(`/api/intern/studio/${encodeURIComponent(S.id)}/wiederherstellen`, { method: 'POST', body: { version: v, expectedRevision: S.revision } });
    S.def = r.definition; S.revision = r.revision; S.versions = r.versionen; S.undo = []; S.redo = []; S.viewVersion = null; S.dirty = false; S.sel = null;
    E.refresh(); toast(`Stand ${v} wiederhergestellt (jetzt Stand ${r.stand}).`, { kind: 'ok' });
  } catch (x) { fail(x); }
}

/* ---------------------------------------------------------------------
   2. KI & Code
   --------------------------------------------------------------------- */
const QUICK = ['Fachböden als Raster einsetzen, Anzahl über ein neues Merkmal „Fachböden“ (1–8)', 'Kleiderstange zwischen den Seitenwänden einsetzen, 60 mm unter dem Hutboden',
  'Zwei Türen mit Griffen ergänzen (links und rechts angeschlagen)', 'Alle festen Zahlen, die an Nachbarteilen liegen, durch Beziehungen ersetzen', 'Drei Schubladen unten einsetzen, Höhe je 150 mm',
  'Breite über ein Merkmal 800/1000/1200 mm steuerbar machen', 'Sockel 100 mm ergänzen und Korpus darauf stellen'];
export function openAi(E) {
  const S = E.S;
  let tab = 'prompt', checked = null;
  const sel = S.sel ? [S.def.model.parts.find(p => p.id === S.sel.id)?.name || S.sel.id] : [];
  const d = openDialog({ title: 'KI & Code', cls: 'wide', sub: 'Mit einer KI (ChatGPT, Claude, Gemini …) oder direkt als JSON-Code. Übernommen wird erst nach Prüfung – als eigener Stand im Verlauf, jederzeit rückgängig.',
    body: `<div class="chipsel" id="at">${[['prompt', `${icon('wand', 's')} 1 · Prompt erstellen`], ['antwort', `${icon('chat', 's')} 2 · Antwort einfügen`], ['code', `${icon('file', 's')} Code bearbeiten`]].map(([k, t]) => `<button type="button" data-t="${k}" aria-pressed="${k === tab}">${t}</button>`).join('')}</div>
      <div id="ab" style="margin-top:14px"></div>`,
    foot: `<span class="small muted" id="af"></span><button class="btn ghost" data-close>Schließen</button><button class="btn primary" id="ago" hidden>${icon('check', 's')} Übernehmen</button>` });
  const paint = () => {
    $$('#at button', d.el).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === tab)));
    d.$('#ago').hidden = !checked?.ok || tab === 'prompt';
    if (tab === 'prompt') d.$('#ab').innerHTML = `<div class="field"><label for="aw">Was soll die KI tun?</label><textarea id="aw" class="input" rows="3" placeholder="z. B. Kleiderstange einsetzen, die mit der Breite mitwächst">${esc(d.wish || '')}</textarea></div>
      <div class="st-quick">${QUICK.map(q => `<button type="button" class="btn quiet sm" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      ${sel.length ? `<label class="small" style="display:flex;gap:6px;align-items:center;margin:8px 0"><input type="checkbox" id="asel" checked> Ausgewähltes Bauteil hervorheben (${esc(sel[0])})</label>` : ''}
      <div class="field"><label for="ap">Prompt – kopieren und in die KI einfügen</label><textarea id="ap" class="input mono" rows="12" readonly></textarea></div>
      <div class="ki-acts"><button class="btn primary" id="acp">${icon('copy', 's')} Prompt kopieren</button><span class="small muted">Enthält Format, Regeln, Merkmale und das aktuelle Modell. Danach die Antwort unter „2 · Antwort einfügen“ einfügen.</span></div>`;
    else d.$('#ab').innerHTML = `<div class="field"><label for="aa">${tab === 'code' ? 'Studio-Modell als JSON (bearbeiten oder ersetzen)' : 'Vollständige Antwort der KI einfügen'}</label><textarea id="aa" class="input mono" rows="14" spellcheck="false">${esc(tab === 'code' ? (d.code ?? JSON.stringify({ format: 'konfigurator-studio', version: 1, model: S.def.model }, null, 2)) : (d.answer || ''))}</textarea></div>
      <div class="ki-acts"><button class="btn primary" id="achk">${icon('rules', 's')} Prüfen</button>${tab === 'code' ? `<button class="btn ghost" id="acc">${icon('copy', 's')} Kopieren</button><button class="btn ghost" id="adl">${icon('download', 's')} Als Datei</button>` : ''}</div><div id="ares"></div>`;
    if (tab === 'prompt') {
      const build = () => { d.wish = d.$('#aw').value; d.$('#ap').value = studioPrompt({ definition: S.def, wish: d.wish, selection: d.$('#asel')?.checked ? sel : [] }); };
      d.$('#aw').oninput = build; if (d.$('#asel')) d.$('#asel').onchange = build;
      $$('[data-q]', d.el).forEach(b => b.onclick = () => { const w = d.$('#aw'); w.value = w.value.trim() ? `${w.value.trim()}\n${b.dataset.q}` : b.dataset.q; build(); });
      d.$('#acp').onclick = async () => { build(); try { await navigator.clipboard.writeText(d.$('#ap').value); toast('Prompt kopiert – jetzt in die KI einfügen.', { kind: 'ok' }); } catch { d.$('#ap').select(); toast('Bitte mit ⌘C/Strg+C kopieren.'); } };
      build();
    } else {
      d.$('#aa').oninput = e => { if (tab === 'code') d.code = e.target.value; else d.answer = e.target.value; checked = null; d.$('#ago').hidden = true; };
      d.$('#achk').onclick = () => check();
      d.$('#acc')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(d.$('#aa').value); toast('Code kopiert.', { kind: 'ok' }); } catch { d.$('#aa').select(); } });
      d.$('#adl')?.addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([d.$('#aa').value], { type: 'application/json' })); a.download = `${S.id}-studio.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
      if (checked) showResult();
    }
  };
  const check = () => {
    try { checked = readStudioAnswer(d.$('#aa').value, S.def); checked.diff = diffModels(S.def.model, checked.model); }
    catch (e) { checked = { error: e.message }; }
    showResult(); d.$('#ago').hidden = !checked?.ok;
  };
  const showResult = () => {
    const r = checked, el = d.$('#ares'); if (!el || !r) return;
    if (r.error) { el.innerHTML = `<div class="note err" style="margin-top:12px">${icon('warn')}<span>${esc(r.error)}</span></div>`; return; }
    const errs = r.issues.filter(i => i.level === 'fehler');
    el.innerHTML = `<div class="note ${r.ok ? 'ok' : 'err'}" style="margin-top:12px">${icon(r.ok ? 'check' : 'warn')}<span>${r.ok ? `Gültig: ${r.model.parts.length} Bauteile, ${r.model.params.length} Größen.` : `${errs.length} Fehler – so nicht übernehmbar. Die Meldungen an die KI zurückgeben.`}</span></div>
      ${errs.length ? `<ul class="small st-errlist">${errs.slice(0, 20).map(i => `<li>${esc(i.message)}</li>`).join('')}</ul>` : ''}
      ${r.hints.length ? `<p class="small"><b>Hinweise der KI:</b> ${esc(r.hints.join(' · '))}</p>` : ''}${r.notes.length ? `<p class="small muted">${esc(r.notes.join(' · '))}</p>` : ''}
      ${r.characteristics.length ? `<p class="small"><b>Neue Merkmale:</b> ${esc(r.characteristics.map(c => c.name || c.id).join(', '))}</p>` : ''}
      <p class="small"><b>Änderungen:</b></p>${diffHtml(r.diff)}`;
    d.$('#af').textContent = r.ok ? 'Übernehmen legt einen neuen Stand im Verlauf an.' : '';
  };
  d.$('#at').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; checked = null; paint(); };
  d.$('#ago').onclick = () => {
    if (!checked?.ok) return;
    const def = JSON.parse(JSON.stringify(S.def));
    def.characteristics = [...(def.characteristics || []), ...checked.characteristics];
    if (def.model?.type && def.model.type !== 'studio') def.modelAlternatives = { ...(def.modelAlternatives || {}), [def.model.type]: def.model };
    def.model = checked.model;
    E.applyDefinition(def, tab === 'code' ? 'Code übernommen' : 'KI-Vorschlag übernommen', tab === 'code' ? 'code' : 'ki', tab === 'code' ? 'Code eingefügt' : (d.wish || 'KI-Vorschlag').slice(0, 200));
    d.close(); toast(`${tab === 'code' ? 'Code' : 'KI-Vorschlag'} übernommen – ⌘Z macht es rückgängig, der Verlauf hat den Stand.`, { kind: 'ok' });
  };
  paint();
}

/* ---------------------------------------------------------------------
   3. In Produkt übernehmen
   --------------------------------------------------------------------- */
export async function openTransfer(E) {
  const S = E.S;
  if (S.issues.some(i => i.level === 'fehler') && !(await confirmDialog({ title: 'Es gibt noch Fehler', text: `${S.issues.filter(i => i.level === 'fehler').length} Fehler im Studio-Modell. Übernehmen geht trotzdem (als Entwurf), veröffentlicht werden kann erst ohne Fehler.`, ok: 'Trotzdem übernehmen' }))) return;
  if (S.dirty) await E.save({ stand: 'automatisch' });
  let list = []; try { list = (await api('/api/intern/studio')).produkte.filter(p => p.status !== 'archiviert'); } catch (e) { fail(e); return; }
  const pre = S.projekt.ziel || S.projekt.quelle || '';
  let ziel = pre && list.some(p => p.id === pre) ? pre : 'neu', umfang = 'modell';
  const d = openDialog({ title: 'In Produkt übernehmen', cls: 'wide', sub: 'Immer als <b>Entwurf</b>: Für Kunden ändert sich erst etwas, wenn der Entwurf im Produkt-Assistenten veröffentlicht wird. Das bisherige 3D-Modell des Produkts bleibt umschaltbar erhalten.',
    body: `<div class="big-choice" id="tz"><button type="button" data-z="neu" aria-pressed="${ziel === 'neu'}">${icon('plus')}<b>Neues Produkt</b><span>Merkmale, Größen, Bauteile und Grundartikel aus dem Studio. Preise danach im Assistenten.</span></button>
      <button type="button" data-z="bestehend" aria-pressed="${ziel !== 'neu'}">${icon('box')}<b>Bestehendes Produkt</b><span>${pre ? `Vorgeschlagen: „${esc(list.find(p => p.id === pre)?.name || pre)}“` : 'Produkt auswählen'}</span></button></div>
      <div id="tb" style="margin-top:14px"></div><div class="note err" id="te" hidden>${icon('warn')}<span></span></div>`,
    foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="tgo">${icon('send', 's')} Als Entwurf übernehmen</button>` });
  const paint = () => {
    $$('#tz button', d.el).forEach(b => b.setAttribute('aria-pressed', String((b.dataset.z === 'neu') === (ziel === 'neu'))));
    d.$('#tb').innerHTML = ziel === 'neu' ? `<div class="field"><label for="tn">Produktname</label><input id="tn" value="${esc(S.def.name || S.projekt.name)}"></div>`
      : `<div class="field"><label for="tp">Produkt</label><select id="tp">${list.map(p => `<option value="${esc(p.id)}" ${p.id === ziel ? 'selected' : ''}>${esc(p.name)} (${esc(p.modelType)})</option>`).join('')}</select></div>
        <div class="label" style="margin:10px 0 6px">Was übernehmen?</div><div class="chipsel" id="tu"><button type="button" data-u="modell" aria-pressed="${umfang === 'modell'}">Nur 3D-Modell</button><button type="button" data-u="alles" aria-pressed="${umfang === 'alles'}">Alles (Merkmale, Regeln, Artikel)</button></div>
        <p class="small muted" style="margin-top:8px">${umfang === 'modell' ? 'Merkmale, Regeln, Artikelnummern und Preise des Produkts bleiben. Das Studio-Modell nutzt Merkmale über ihre Kennung – fehlen welche im Produkt, wird es gemeldet.' : 'Ersetzt den Entwurf des Produkts vollständig durch den Stand im Studio. Der veröffentlichte Stand bleibt unberührt.'}</p>`;
    d.$('#tp')?.addEventListener('change', e => { ziel = e.target.value; });
    $$('#tu button', d.el).forEach(b => b.onclick = () => { umfang = b.dataset.u; paint(); });
  };
  $$('#tz button', d.el).forEach(b => b.onclick = () => { ziel = b.dataset.z === 'neu' ? 'neu' : (pre && list.some(p => p.id === pre) ? pre : list[0]?.id || 'neu'); paint(); });
  paint();
  d.$('#tgo').onclick = async () => {
    const btn = d.$('#tgo'), err = d.$('#te'); if (btn.disabled) return; btn.disabled = true; err.hidden = true;
    try {
      const target = ziel === 'neu' ? 'neu' : d.$('#tp').value, prod = list.find(p => p.id === target);
      const r = await api(`/api/intern/studio/${encodeURIComponent(S.id)}/uebernehmen`, { method: 'POST', body: { ziel: target, umfang, name: d.$('#tn')?.value || '', ...(prod ? { produktRevision: prod.revision } : {}) } });
      d.close(); S.projekt.ziel = r.produkt;
      try { const g = await api(`/api/intern/studio/${encodeURIComponent(S.id)}`); S.versions = g.versionen; S.revision = g.revision; E.refresh(); } catch { /* Verlauf lädt beim nächsten Öffnen */ }
      const errs = (r.befunde || []).filter(i => i.level === 'fehler');
      const ok = openDialog({ title: 'Als Entwurf übernommen', cls: 'narrow', body: `<div class="note ${errs.length ? 'warn' : 'ok'}">${icon(errs.length ? 'warn' : 'check')}<span>${r.neu ? 'Neues Produkt angelegt' : 'Entwurf des Produkts aktualisiert'} – noch nicht veröffentlicht.${errs.length ? ` ${errs.length} Punkt(e) offen: ${esc(errs.slice(0, 3).map(i => i.message).join(' · '))}` : ''}</span></div>`,
        foot: `<a class="btn ghost" href="/konfigurator?p=${encodeURIComponent(r.produkt)}&entwurf=1" target="_blank" rel="noopener">${icon('eye', 's')} Kundenansicht ↗</a><button class="btn primary" id="toA">${icon('box', 's')} Im Produkt-Assistenten öffnen</button>` });
      ok.$('#toA').onclick = () => { ok.close(); go(`/intern/produkte/${encodeURIComponent(r.produkt)}`); };
    } catch (e) { err.hidden = false; $('span', err).innerHTML = errHtml(e); }
    finally { if (btn.isConnected) btn.disabled = false; }
  };
}

/* ---------------------------------------------------------------------
   4. Beziehungen erkennen
   --------------------------------------------------------------------- */
export function openRelations(E) {
  const S = E.S, list = suggestRelations(S.def.model, S.solved);
  if (!list.length) { toast('Keine neuen Beziehungen gefunden – berührende Seiten sind schon verbunden.', { kind: 'ok' }); return; }
  const d = openDialog({ title: 'Beziehungen erkennen', cls: 'wide', sub: `${list.length} feste Seiten liegen genau an einem Nachbarteil. Als Beziehung folgen sie ihm künftig automatisch (z. B. wenn die Breite wächst).`,
    body: `<div class="st-rels">${list.map((r, i) => `<label><input type="checkbox" data-i="${i}" checked> ${esc(r.text)} <code>${esc(r.expr)}</code></label>`).join('')}</div>`,
    foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="rgo">${icon('link', 's')} Ausgewählte verbinden</button>` });
  d.$('#rgo').onclick = () => {
    const pick = $$('[data-i]', d.el).filter(x => x.checked).map(x => list[Number(x.dataset.i)]);
    let n = 0; E.change(m => { n = applyRelations(m, pick); }, 'Beziehungen erkannt');
    d.close(); toast(`${n} Beziehung${n === 1 ? '' : 'en'} gesetzt.`, { kind: 'ok' });
  };
}

/* ---------------------------------------------------------------------
   5. Merkmal anlegen
   --------------------------------------------------------------------- */
export function openCharacteristic(E) {
  const S = E.S;
  const d = openDialog({ title: 'Merkmal anlegen', sub: 'Merkmale sind die Auswahlmöglichkeiten im Konfigurator (z. B. Breite). Mit Zahlenwerten lassen sie sich direkt als Größe verwenden.',
    body: `<div class="field"><label for="cn">Name</label><input id="cn" placeholder="z. B. Breite" autofocus></div>
      <div class="chipsel" id="ct" style="margin-bottom:12px"><button type="button" data-t="choice" aria-pressed="true">Auswahl</button><button type="button" data-t="quantity" aria-pressed="false">Zahl (von–bis)</button></div>
      <div id="cb"></div>
      <label class="small" style="display:flex;gap:6px;align-items:center;margin-top:10px"><input type="checkbox" id="cp" checked> Gleich als Größe anlegen (für Maße und Raster)</label>
      <div class="note err" id="ce" hidden>${icon('warn')}<span></span></div>`,
    foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="cgo">${icon('plus', 's')} Anlegen</button>` });
  let type = 'choice';
  const paint = () => { d.$('#cb').innerHTML = type === 'choice' ? `<div class="field"><label for="cv">Werte (mit Komma getrennt)</label><input id="cv" placeholder="800, 1000, 1200"><div class="help">Zahlen werden zu Werten wie „1000 mm“. Texte (z. B. „ja, nein“) gehen auch.</div></div>`
    : `<div class="cols" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px"><div class="field"><label for="cmin">von</label><input id="cmin" value="1"></div><div class="field"><label for="cmax">bis</label><input id="cmax" value="8"></div><div class="field"><label for="cdef">Standard</label><input id="cdef" value="4"></div></div>`; };
  $$('#ct button', d.el).forEach(b => b.onclick = () => { type = b.dataset.t; $$('#ct button', d.el).forEach(x => x.setAttribute('aria-pressed', String(x === b))); paint(); });
  paint();
  d.$('#cgo').onclick = () => {
    const err = d.$('#ce'); err.hidden = true;
    try {
      const name = d.$('#cn').value.trim(); if (!name) throw new Error('Bitte einen Namen eingeben.');
      const id = uniqueId({ parts: [], params: (S.def.characteristics || []).map(c => ({ id: c.id })) }, name);
      let ch;
      if (type === 'choice') {
        const vals = d.$('#cv').value.split(',').map(x => x.trim()).filter(Boolean); if (!vals.length) throw new Error('Bitte mindestens einen Wert eingeben.');
        const numeric = vals.every(v => /^-?\d+([.,]\d+)?$/.test(v));
        ch = { id, name, group: 'masse', type: 'choice', display: 'buttons', default: numeric ? vals[0].replace(',', '.') : uniqueId({ parts: [], params: [] }, vals[0]), values: vals.map(v => numeric ? { id: v.replace(',', '.'), name: `${v} mm`, code: v.replace(/\D/g, '').slice(0, 4) } : { id: uniqueId({ parts: [], params: [] }, v), name: v, code: v.slice(0, 3).toUpperCase() }) };
      } else {
        const min = Number(d.$('#cmin').value.replace(',', '.')), max = Number(d.$('#cmax').value.replace(',', '.')), def = Number(d.$('#cdef').value.replace(',', '.'));
        if (![min, max, def].every(Number.isFinite) || min > max) throw new Error('Bitte gültige Grenzen eingeben.');
        ch = { id, name, group: 'ausstattung', type: 'quantity', min, max, step: 1, default: Math.min(max, Math.max(min, def)) };
      }
      const asParam = d.$('#cp').checked && (type === 'quantity' || ch.values.every(v => Number.isFinite(Number(v.id))));
      E.change((m, def) => {
        def.characteristics = [...(def.characteristics || []), ch];
        if (asParam && m?.params) { const pid = m.params.some(p => p.id === id) || m.parts.some(p => p.id === id) ? uniqueId(m, id) : id; m.params.push({ id: pid, name, value: Number(ch.default), unit: type === 'quantity' ? '' : 'mm', merkmal: id }); }
      }, `Merkmal ${name}`);
      d.close(); toast(`Merkmal „${name}“ angelegt${asParam ? ' und als Größe verknüpft' : ''}. Unten unter „Konfiguration testen“ durchschalten.`, { kind: 'ok' });
    } catch (e) { err.hidden = false; $('span', err).textContent = e.message; }
  };
}
