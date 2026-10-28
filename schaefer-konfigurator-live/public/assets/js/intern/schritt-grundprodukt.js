/* =====================================================================
   Mitarbeiterbereich – Produkt-Assistent: Schritte „Grundprodukt“ (CAD) und „Einbauten“
   ---------------------------------------------------------------------
   Inhalt
     1. Vermessen: Grundprodukt ohne Einbauten und ohne erzeugte Dehnung bauen, Bauteile, Rollen, Fächer
     2. Schritt „Grundprodukt“: Leitfaden (was ist zu tun), CAD-Datei, erkannte Bauteile,
        „Wie wächst das Produkt?“ (Dehnzonen → model.transforms), Lochraster
     3. Schritt „Einbauten“: Fachböden, Schubladen, Kleiderstangen, eigene CAD-Teile in Fächer setzen
     4. Eingaben (data-hook) und Aktionen; Philipps Einstellungen (Datei, Ausrichtung, Baugruppen,
        Bewegungen, Oberflächen, Sichtbarkeit) bleiben unverändert unter „Datei und weitere 3D-Einstellungen“
   ===================================================================== */
import { ROLES, recognizeRoles, boundsOf } from '/shared/model-roles.js';
import { zonesFor } from '/shared/model-zones.js';
import { applyStretch, suggestStretch } from '/shared/model-stretch.js';
import { FORMS, HEIGHT_MODES, FIT_X, FIT_Z } from '/shared/model-inserts.js';
import { evaluate } from '/shared/engine.js';

const AXIS = { x: ['Breite', 0], y: ['Höhe', 1], z: ['Tiefe', 2] };
const RASTER_PRESETS = [25, 26.5, 32, 38, 50, 44.45];
const fmt = v => Math.round(Number(v)).toLocaleString('de-DE');
const fmt1 = v => (Math.round(Number(v) * 100) / 100).toLocaleString('de-DE');

/**
 * @param {{ E: any, card: Function, fld: Function, sel: Function, btn: Function, esc: Function, icon: Function, itemFold: Function, chips: Function,
 *   changed: Function, paintStep: Function, toast: Function, glbCards: Function, assetReport: Function, attrsOf: Function, uniqueId: Function, getPath: Function, setPath: Function }} ctx
 */
export function createProductSteps(ctx) {
  const { E, card, sel, btn, esc, icon, itemFold, chips } = ctx;
  const model = () => E.def.model;
  const chars = () => E.def.characteristics || [];

  /* ---------- 1. Vermessen ---------- */
  const baseKey = m => JSON.stringify([m.url, m.scale, m.upAxis, m.rotateX, m.rotateY, m.rotateZ, (m.components || []).map(c => [c.id, c.model?.url, c.mount]), ownTransforms(m), m.roles]);
  const ownTransforms = m => (m.transforms || []).filter(t => !(m.stretchRefs || []).includes(t.ref));
  async function measure() {
    const m = model(); if (m.type !== 'glb' || (!m.url && !m.components?.length)) { E.base = null; return; }
    const key = baseKey(m); if (E.base?.key === key || E.measuring === key) return;
    E.measuring = key;
    try {
      const [{ buildModel }, { stretchNodes, partBoxes }, THREE, { disposeOwned }, kit] = await Promise.all([import('../builders/index.js'), import('../builders/model-stretch-scene.js'), import('three'), import('../stage.js'), import('../kit.js')]);
      if (!kit.M.plastic) kit.defineMaterials();   // Baukasten-Materialien, falls noch keine 3D-Bühne offen war
      const def = structuredClone(E.def); def.model = { ...def.model, inserts: [], stretch: [], transforms: ownTransforms(def.model) }; delete def.model.stretchRefs;
      const root = await buildModel(def, evaluate(def, {}).values);
      if (!root || E.measuring !== key) return;
      const nodes = stretchNodes(THREE, root), parts = partBoxes(nodes);
      disposeOwned?.(root);
      const roles = recognizeRoles(parts, m.roles), byRef = new Map(nodes.map(n => [n.ref, n]));
      const withRoles = roles.map(r => ({ ...r, ...byRef.get(r.ref) }));
      E.base = { key, nodes, parts: withRoles, bounds: boundsOf(parts), zones: zonesFor(withRoles) };
      if (m.stretch?.length) recompile(false);
      if (['darstellung', 'einbauten'].includes(E.step)) ctx.paintStep();
    } catch (e) { E.base = { key, error: e instanceof Error ? e.message : String(e) }; if (['darstellung', 'einbauten'].includes(E.step)) ctx.paintStep(); }
    finally { if (E.measuring === key) E.measuring = null; }
  }
  /** Erzeugte Dehnungsregeln neu berechnen (Grundlage: Vermessung im Ausgangszustand) */
  function recompile(mark = true) {
    const m = model(); if (!E.base?.nodes) return;
    const { model: next, issues } = applyStretch(m, E.base.nodes);
    if (next.transforms) m.transforms = next.transforms; else delete m.transforms;
    if (next.stretchRefs) m.stretchRefs = next.stretchRefs; else delete m.stretchRefs;
    E.stretchIssues = issues;
    if (mark) ctx.changed({ rerender: true });
  }
  const sizeText = b => b ? `${fmt(b.max[0] - b.min[0])} × ${fmt(b.max[1] - b.min[1])} × ${fmt(b.max[2] - b.min[2])} mm` : '';
  const stateIcon = done => done ? `<span class="guide-st ok">${icon('check', 's')}</span>` : '<span class="guide-st"></span>';

  /* ---------- 2. Schritt „Grundprodukt“ ---------- */
  function grundprodukt() {
    const m = model(); measure();
    const a = ctx.assetReport(m), rep = a?.report;
    const hasFile = !!(m.url || m.components?.length), measured = !!E.base?.nodes;
    const stretched = !!m.stretch?.length, raster = !!m.raster?.pitch;
    const guide = `<section class="card ed-card guide"><h3>So legen Sie das Grundprodukt an</h3><ol class="guide-list">
      <li>${stateIcon(hasFile)}<span><b>CAD-Datei des Grundprodukts</b> hochladen (Korpus ohne Einbauten, als GLB).</span></li>
      <li>${stateIcon(measured)}<span><b>Bauteile prüfen</b> – Seitenwände, Boden, Deckel, Rückwand werden automatisch erkannt. Daraus entstehen die Fächer.</span></li>
      <li>${stateIcon(stretched)}<span><b>Maße verknüpfen</b> – welches Merkmal ändert Breite, Höhe, Tiefe oder Sockel. Das Modell wächst dann mit.</span></li>
      <li>${stateIcon(raster)}<span><b>Lochraster</b> bestätigen – daran rasten Fachböden ein.</span></li>
      <li><span class="guide-st"></span><span>Weiter mit <b>Einbauten</b>: Fachböden, Schubladen und Teile in die Fächer setzen.</span></li></ol></section>`;
    if (!hasFile) return guide + ctx.glbCards();
    const file = card(`${icon('upload', 's')} CAD-Datei`, '', `<p class="lead-line"><b>${esc(a?.name || 'GLB-Datei')}</b>${E.base?.bounds ? ` · ${sizeText(E.base.bounds)}` : rep?.masse ? ` · ${fmt(rep.masse.breiteMm)} × ${fmt(rep.masse.hoeheMm)} × ${fmt(rep.masse.tiefeMm)} mm` : ''}</p>`
      + itemFold('model.grundprodukt.datei', 'Datei und weitere 3D-Einstellungen', 'Datei, Ausrichtung, Baugruppen, Bewegungen, Oberflächen, Sichtbarkeit', () => ctx.glbCards()));
    return guide + file + partsCard() + stretchCard() + rasterCard(rep);
  }
  function partsCard() {
    if (E.base?.error) return card('Bauteile', '', `<div class="note err">${icon('warn')}<span>Das Modell konnte nicht vermessen werden: ${esc(E.base.error)}</span></div>`);
    if (!E.base?.nodes) return card('Bauteile', '', '<p class="muted" role="status"><span class="spinner"></span> Modell wird vermessen …</p>');
    const main = E.base.parts.filter(p => !['sonstiges', 'platte', 'griff', 'fuss'].includes(p.role) || p.set), rest = E.base.parts.length - main.length;
    const roleOpts = Object.entries(ROLES).map(([k, r]) => [k, r.name]);
    const row = p => `<tr><td><b>${esc(p.name || p.ref)}</b><div class="small muted">${sizeText(p)}</div></td><td>${p.sure ? '' : '<span class="badge grau" title="An Form und Lage erkannt">erkannt</span>'}</td><td><select data-hook="role" data-ref="${esc(p.ref)}" data-edit aria-label="Bauteilart von ${esc(p.name || p.ref)}">${roleOpts.map(([k, n]) => `<option value="${k}" ${k === p.role ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></td></tr>`;
    const zones = E.base.zones.length ? `<p class="small"><b>Erkannte Fächer:</b> ${E.base.zones.map(z => `<span class="zone-chip">${esc(z.name)} · ${sizeText(z)}</span>`).join(' ')}</p>` : '<div class="note warn">' + icon('info') + '<span>Noch kein Fach erkannt. Bitte Seitenwände, Boden und Deckel zuordnen.</span></div>';
    return card('Bauteile des Grundprodukts', 'Automatisch am CAD-Namen bzw. an Form und Lage erkannt. Falsch erkannt? Art in der Liste ändern.', zones
      + `<div class="table-wrap"><table class="vtable role-table"><thead><tr><th>Bauteil</th><th></th><th>Art</th></tr></thead><tbody>${main.map(row).join('')}</tbody></table></div>`
      + (rest ? itemFold('model.grundprodukt.kleinteile', `${rest} weitere Teile`, 'Griffe, Füße, Kleinteile', () => `<div class="table-wrap"><table class="vtable role-table"><tbody>${E.base.parts.filter(p => !main.includes(p)).slice(0, 300).map(row).join('')}</tbody></table></div>`) : ''));
  }
  const numChars = () => chars().filter(c => c.type === 'quantity' || (c.type || 'choice') === 'choice' && (c.values || []).length);
  /** Zahl-Quellen eines Merkmals: Kennung selbst oder ein Zahlenattribut je Wert */
  const attrOptions = c => !c ? [] : c.type === 'quantity' ? [['', 'Zahl']] : [['', 'Kennung des Werts'], ...ctx.attrsOf(c).filter(k => (c.values || []).every(v => Number.isFinite(Number(v[k])))).map(k => [k, `Attribut „${k}“`])];
  function stretchCard() {
    const m = model(), list = m.stretch || [], B = E.base?.bounds;
    const rows = list.map((z, i) => {
      const [label, k] = AXIS[z.axis] || ['?', 0], c = chars().find(x => x.id === z.merkmal), lo = B ? B.min[k] : 0;
      return `<div class="stretch-row" data-fold-key="stretch-${i}"><div class="stretch-head"><b>${esc(z.label || label)}</b><span class="small muted">${label} (${z.axis.toUpperCase()})</span>${btn('delStretch', String(i), 'Entfernen', 'ghost sm', 'trash')}</div>
        <div class="grid3"><div class="field"><label>Merkmal</label><select data-hook="stretch" data-i="${i}" data-key="merkmal" data-edit>${numChars().map(x => `<option value="${esc(x.id)}" ${x.id === z.merkmal ? 'selected' : ''}>${esc(x.name || x.id)}</option>`).join('')}</select></div>
        <div class="field"><label>Zahl in mm aus</label><select data-hook="stretch" data-i="${i}" data-key="attr" data-edit>${attrOptions(c).map(([v, n]) => `<option value="${esc(v)}" ${String(z.attr || '') === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
        <div class="field"><label>Maß im CAD (mm)</label><input data-hook="stretch" data-i="${i}" data-key="base" inputmode="decimal" value="${esc(fmt1(z.base))}"><div class="help">Wert des Merkmals, zu dem die Datei passt.</div></div></div>
        <div class="grid2"><div class="field"><label>Dehnbereich von (mm ab ${z.axis === 'x' ? 'links' : z.axis === 'y' ? 'Boden' : 'hinten'})</label><input data-hook="stretch" data-i="${i}" data-key="zone0" inputmode="decimal" value="${esc(fmt1(z.zone[0] - lo))}"></div>
        <div class="field"><label>bis (mm)</label><input data-hook="stretch" data-i="${i}" data-key="zone1" inputmode="decimal" value="${esc(fmt1(z.zone[1] - lo))}"></div></div>
        <p class="help">Teile ${z.axis === 'x' ? 'links' : z.axis === 'y' ? 'unterhalb' : 'hinter'} von ${fmt1(z.zone[0] - lo)} mm bleiben, Teile ${z.axis === 'x' ? 'rechts' : z.axis === 'y' ? 'oberhalb' : 'vor'} von ${fmt1(z.zone[1] - lo)} mm rücken mit, alles dazwischen wird gedehnt. Wandstärken bleiben so erhalten.</p></div>`;
    }).join('');
    const free = ['x', 'y', 'z'].filter(a => !list.some(z => z.axis === a && !/sockel/i.test(z.label || '')));
    const add = `<div class="toolbar">${free.map(a => btn('addStretch', a, `${AXIS[a][0]} verknüpfen`, 'ghost sm', 'plus')).join('')}${btn('addStretch', 'sockel', 'Sockelhöhe verknüpfen', 'ghost sm', 'plus')}</div>`;
    const issues = (E.stretchIssues || []).map(i => `<div class="note ${i.level === 'fehler' ? 'err' : 'warn'}">${icon('info')}<span>${esc(i.message)}</span></div>`).join('');
    return card('Wie wächst das Produkt?', 'Verknüpfen Sie Breite, Höhe, Tiefe oder Sockel mit einem Merkmal. In der Kundenansicht rechts das Merkmal umschalten und zusehen, wie das Modell mitwächst.',
      (!E.base?.nodes ? '<p class="muted">Erst nach dem Vermessen möglich.</p>' : rows || '<p class="muted">Noch nichts verknüpft – das Modell hat dann immer die Maße der CAD-Datei.</p>') + issues + (E.base?.nodes && numChars().length ? add : E.base?.nodes ? '<div class="note warn">' + icon('info') + '<span>Zuerst im Schritt „Auswahl“ ein Merkmal wie „Breite“ mit Werten in mm anlegen.</span></div>' : ''));
  }
  function rasterCard(rep) {
    const m = model(), found = (rep?.raster || []).filter(r => r.achse === 'y' || r.he);
    const list = found.length ? `<ul class="raster-found">${found.map((r, i) => `<li><b>${esc(r.name || r.ref)}</b>: ${fmt1(r.raster)} mm${r.he ? ' (19"-Teilung, 1 HE)' : ''}, Loch ${r.loch.map(fmt1).join(' × ')} mm, ${r.anzahl} Löcher, ab ${fmt1(r.versatz)} mm <span class="badge ${r.sicherheit === 'hoch' ? 'gruen' : 'gelb'}">${r.sicherheit === 'hoch' ? 'sicher erkannt' : 'unsicher'}</span> ${btn('useRaster', String(i), 'Übernehmen', 'ghost sm')}</li>`).join('')}</ul>`
      : '<p class="small muted">Im CAD wurden keine modellierten Löcher gefunden (z. B. nur als Textur). Bitte das Raster hier angeben.</p>';
    return card('Lochraster', 'Fachböden und Einbauten rasten in diesem Abstand ein, gemessen ab dem Fachboden.', list
      + `<div class="grid2"><div class="field"><label>Raster (mm)</label><input data-hook="raster" data-key="pitch" inputmode="decimal" value="${esc(m.raster?.pitch ? fmt1(m.raster.pitch) : '')}" placeholder="z. B. 25"></div><div class="field"><label>Erstes Loch über dem Fachboden (mm)</label><input data-hook="raster" data-key="offset" inputmode="decimal" value="${esc(m.raster?.offset !== undefined ? fmt1(m.raster.offset) : '')}" placeholder="= Raster"></div></div>
      <div class="toolbar"><span class="small muted">Schnellwahl:</span>${RASTER_PRESETS.map(p => btn('rasterPreset', String(p), `${fmt1(p)} mm${p === 44.45 ? ' (HE)' : ''}`, 'ghost sm')).join('')}${m.raster ? btn('rasterPreset', '', 'Kein Raster', 'ghost sm') : ''}</div>`);
  }

  /* ---------- 3. Schritt „Einbauten“ ---------- */
  function einbauten() {
    const m = model();
    if (m.type !== 'glb') return card('Einbauten', '', `<div class="note">${icon('info')}<span>Einbauten setzen Sie hier für Grundprodukte aus einer CAD-Datei. Beim SCHÄFER-Baukasten werden Fachböden, Schubladen und Abteile über die Einstellgrößen im Schritt „Grundprodukt“ gesteuert.</span></div>`);
    measure();
    const zones = E.base?.zones || [];
    const list = m.inserts ||= [];
    const add = `<div class="insert-add">${Object.entries(FORMS).map(([k, f]) => btn('addInsert', k, f.name, 'ghost sm', 'plus')).join('')}${btn('addInsert', 'cad', 'Eigenes CAD-Teil', 'primary sm', 'upload')}</div>`;
    const zoneInfo = !E.base?.nodes ? '<p class="muted" role="status"><span class="spinner"></span> Fächer werden berechnet …</p>' : zones.length ? `<p class="small"><b>Fächer:</b> ${zones.map(z => `<span class="zone-chip">${esc(z.name)} · ${sizeText(z)}</span>`).join(' ')}</p>` : `<div class="note warn">${icon('info')}<span>Im Grundprodukt wurde noch kein Fach erkannt. Bitte im Schritt „Grundprodukt“ Seitenwände, Boden und Deckel zuordnen.</span></div>`;
    checkInserts();
    return card('Einbauten in die Fächer setzen', 'Jeder Einbau sitzt in einem Fach und wächst mit, wenn sich das Grundprodukt ändert. Lage und Anzahl einstellen, rechts sofort sehen.', zoneInfo + `<div id="insertIssues" aria-live="polite">${insertIssuesHtml()}</div>` + list.map((x, i) => insertItem(x, i, zones)).join('') + add);
  }
  const insertIssuesHtml = () => (E.insertCheck?.issues || []).map(i => `<div class="note warn">${icon('info')}<span>${esc(i.message)} <span class="small muted">(Standardauswahl)</span></span></div>`).join('');
  /** Einbauten mit der Standardauswahl probeweise bauen und Befunde anzeigen (nichts verschwindet unbemerkt) */
  let checkTimer = 0;
  function checkInserts() {
    clearTimeout(checkTimer);
    checkTimer = setTimeout(async () => {
      const m = model(); if (m.type !== 'glb' || !m.inserts?.length) { E.insertCheck = null; return; }
      const key = JSON.stringify([baseKey(m), m.inserts, m.stretch, m.raster, chars()]);
      if (E.insertCheck?.key === key) return;
      try {
        const [{ buildModel }, { disposeOwned }, kit] = await Promise.all([import('../builders/index.js'), import('../stage.js'), import('../kit.js')]);
        if (!kit.M.plastic) kit.defineMaterials();
        const def = structuredClone(E.def), root = await buildModel(def, evaluate(def, {}).values);
        E.insertCheck = { key, issues: root?.userData.insertIssues || [] }; if (root) disposeOwned?.(root);
      } catch (e) { E.insertCheck = { key, issues: [{ message: 'Probeaufbau nicht möglich: ' + (e instanceof Error ? e.message : String(e)) }] }; }
      const box = document.getElementById('insertIssues'); if (box) box.innerHTML = insertIssuesHtml();
    }, 400);
  }
  function insertItem(x, i, zones) {
    const p = `model.inserts.${i}`, form = FORMS[x.form || ''];
    const zoneOpts = [['alle', 'Alle Fächer'], ...[...new Set(zones.map(z => z.column))].flatMap(c => { const col = zones.filter(z => z.column === c); return col.length > 1 ? [[`fach:${c}`, `Fach ${c} (alle Ebenen)`], ...col.map(z => [z.id, z.name])] : col.map(z => [z.id, z.name]); })];
    if (x.zone && !zoneOpts.some(([v]) => v === x.zone)) zoneOpts.push([x.zone, `${x.zone} (nicht gefunden)`]);
    const countChar = typeof x.count === 'string' && /^\{([a-zA-Z0-9_-]+)\}$/.exec(x.count)?.[1];
    const mode = x.height?.mode || form?.height || 'verteilen';
    const sub = `${(zones.find(z => z.id === x.zone)?.name) || (x.zone === 'alle' || !x.zone ? 'alle Fächer' : x.zone)} · ${countChar ? `Anzahl aus „${chars().find(c => c.id === countChar)?.name || countChar}“` : `${x.count ?? 1}×`}${x.when?.length ? ' · mit Bedingung' : ''}`;
    return itemFold(p, x.label || form?.name || 'Einbau', sub, () => `
      <div class="grid3"><div class="field"><label>Bezeichnung</label><input data-path="${p}.label" value="${esc(x.label || '')}"></div>
      <div class="field"><label>Fach</label>${sel(`${p}.zone`, zoneOpts, x.zone || 'alle', { rerender: false })}</div>
      <div class="field"><label>Anzahl</label><div class="inline-pair"><select data-hook="countMode" data-i="${i}" data-edit><option value="fest" ${countChar ? '' : 'selected'}>fest</option><option value="merkmal" ${countChar ? 'selected' : ''}>aus Merkmal</option></select>${countChar ? `<select data-hook="countChar" data-i="${i}" data-edit>${chars().filter(c => c.type === 'quantity' || (c.values || []).every(v => Number.isFinite(Number(v.id)))).map(c => `<option value="${esc(c.id)}" ${c.id === countChar ? 'selected' : ''}>${esc(c.name || c.id)}</option>`).join('')}</select>` : `<input data-path="${p}.count" data-t="num" value="${esc(x.count ?? 1)}">`}</div>${countChar ? '' : btn('insertCountChar', String(i), 'Kunde wählt die Anzahl', 'quiet sm', 'plus')}</div></div>
      ${x.form ? '' : `<div class="field"><label>CAD-Teil</label>${x.model?.url ? `<p class="small"><b>GLB zugeordnet</b> ${btn('clearInsertCad', String(i), 'Andere Datei', 'ghost sm')}</p>` : `<label class="dropzone" style="display:block" data-edit>${icon('upload')}<br>GLB-Datei des Einbaus hierher ziehen oder klicken<input type="file" accept=".glb" data-upload="modell" data-upload-path="${p}.model" hidden></label><div id="upProg-${(p + '.model').replace(/[^a-z0-9]/gi, '-')}"></div>`}</div>`}
      <div class="grid3"><div class="field"><label>Höhenlage</label>${sel(`${p}.height.mode`, HEIGHT_MODES, mode)}</div>
      ${mode === 'raster' ? `<div class="field"><label>Rasterpositionen</label><input data-hook="positions" data-i="${i}" value="${esc((x.height?.positions || []).join(', '))}" placeholder="z. B. 4, 12, 20"><div class="help">Loch-Nummer ab Fachboden${model().raster?.pitch ? ` (Raster ${fmt1(model().raster.pitch)} mm)` : ' – Raster im Schritt „Grundprodukt“ festlegen'}.</div></div>` : ['stapeln', 'unten', 'oben'].includes(mode) ? `<div class="field"><label>Abstand (mm)</label><input data-path="${p}.height.gap" data-t="num" value="${esc(x.height?.gap ?? 2)}"></div>` : '<div></div>'}
      ${form && form.size[1] !== null ? `<div class="field"><label>${form.shape === 'rod' ? 'Durchmesser' : 'Höhe / Stärke'} (mm)</label><input data-hook="size" data-i="${i}" data-k="1" inputmode="decimal" value="${esc(x.size?.[1] ?? form.size[1])}"></div>` : '<div></div>'}</div>
      <div class="grid3"><div class="field"><label>Breite</label>${sel(`${p}.fit.x`, FIT_X, x.fit?.x || form?.fit?.x || 'fill', { rerender: false })}</div><div class="field"><label>Tiefe</label>${sel(`${p}.fit.z`, FIT_Z, x.fit?.z || form?.fit?.z || 'fill', { rerender: false })}</div>
      ${x.form ? `<div class="field"><label>Farbe</label>${sel(`${p}.color`, colorOptions(), x.color || '{farbe.korpus}', { rerender: false })}</div>` : '<div></div>'}</div>
      ${itemFold(p + '.mehr', 'Bedingung und Grenzen', x.when?.length || x.limits ? 'eingestellt' : 'optional', () => conditionAndLimits(x, i, p))}
      <div class="toolbar">${btn('delItem', `model.inserts|${i}`, 'Einbau entfernen', 'danger sm', 'trash')}</div>`);
  }
  const colorOptions = () => {
    const out = [['{farbe.korpus}', 'wie Korpus (Merkmal Farbe)'], ['7035', 'Lichtgrau RAL 7035'], ['9006', 'Weißaluminium RAL 9006'], ['9016', 'Verkehrsweiß RAL 9016'], ['9005', 'Tiefschwarz RAL 9005'], ['#b0b3b5', 'verzinkt']];
    for (const c of chars()) { out.push([`{${c.id}}`, `${c.name} (Wert)`]); for (const a of ctx.attrsOf(c)) out.push([`{${c.id}.${a}}`, `${c.name} → ${a}`]); }
    return out;
  };
  function conditionAndLimits(x, i, p) {
    const w = (x.when || [])[0];
    const cond = w ? `<div class="grid2"><div class="field"><label>Nur wenn</label>${sel(`${p}.when.0.c`, chars().filter(c => (c.type || 'choice') === 'choice').map(c => [c.id, c.name || c.id]), w.c, { empty: '– Merkmal –' })}</div><div class="field"><label>einen dieser Werte hat</label>${chips(`${p}.when.0.in`, w.c, w.in)}</div></div>${btn('insertWhen', `${i}|weg`, 'Bedingung entfernen', 'ghost sm', 'trash')}`
      : btn('insertWhen', `${i}|neu`, 'Nur bei bestimmter Auswahl', 'ghost sm', 'plus');
    return `${cond}<div class="grid2" style="margin-top:12px"><div class="field"><label>Fachbreite mindestens (mm)</label><input data-path="${p}.limits.minWidth" data-t="num" value="${esc(x.limits?.minWidth ?? '')}"></div><div class="field"><label>Fachbreite höchstens (mm)</label><input data-path="${p}.limits.maxWidth" data-t="num" value="${esc(x.limits?.maxWidth ?? '')}"></div></div><p class="help">Passt der Einbau in einer Ausführung nicht, zeigt der Assistent das an; er wird nicht unbemerkt weggelassen.</p>`;
  }

  /* ---------- 4. Eingaben und Aktionen ---------- */
  const number = v => { const n = Number(String(v).trim().replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
  function input(t) {
    const m = model(), hook = t.dataset.hook, i = Number(t.dataset.i);
    if (hook === 'role') {
      const roles = (m.roles || []).filter(r => r.ref !== t.dataset.ref); roles.push({ ref: t.dataset.ref, role: t.value }); m.roles = roles;
      E.base = null; ctx.changed({ rerender: true }); return;
    }
    if (hook === 'stretch') {
      const z = m.stretch[i], k = t.dataset.key, lo = E.base?.bounds ? E.base.bounds.min[AXIS[z.axis][1]] : 0;
      if (k === 'merkmal') { z.merkmal = t.value; const c = chars().find(x => x.id === t.value); const attr = attrOptions(c).find(([v]) => v)?.[0]; if (attr) z.attr = attr; else delete z.attr; }
      else if (k === 'attr') { if (t.value) z.attr = t.value; else delete z.attr; }
      else { const n = number(t.value); if (Number.isNaN(n)) { ctx.toast('Bitte eine Zahl eingeben.', { kind: 'err' }); return; } if (k === 'base') z.base = n; else z.zone[k === 'zone0' ? 0 : 1] = n + lo; }
      recompile(); return;
    }
    if (hook === 'raster') {
      const n = number(t.value); if (t.value.trim() === '') { if (t.dataset.key === 'pitch') delete m.raster; else if (m.raster) delete m.raster.offset; ctx.changed({ rerender: true }); return; }
      if (Number.isNaN(n) || n <= 0 && t.dataset.key === 'pitch') { ctx.toast('Bitte eine Zahl größer 0 eingeben.', { kind: 'err' }); return; }
      m.raster = { ...(m.raster || { pitch: 25 }), [t.dataset.key]: n }; ctx.changed({ rerender: true }); return;
    }
    const x = m.inserts?.[i]; if (!x) return;
    if (hook === 'positions') { x.height = { ...(x.height || {}), positions: t.value.split(/[,;\s]+/).map(Number).filter(n => Number.isInteger(n) && n > 0) }; ctx.changed(); return; }
    if (hook === 'size') { const n = number(t.value); if (!(n > 0)) { ctx.toast('Bitte eine Zahl größer 0 eingeben.', { kind: 'err' }); return; } x.size = [null, null, null].map((v, k) => k === Number(t.dataset.k) ? n : x.size?.[k] ?? null); ctx.changed(); return; }
    if (hook === 'countMode') { const c = chars().find(c => c.type === 'quantity'); x.count = t.value === 'merkmal' ? (c ? `{${c.id}}` : 1) : 1; if (t.value === 'merkmal' && !c) ctx.toast('Es gibt noch kein Mengen-Merkmal. Mit „Kunde wählt die Anzahl“ wird eines angelegt.'); ctx.changed({ rerender: true }); return; }
    if (hook === 'countChar') { x.count = `{${t.value}}`; ctx.changed(); }
  }
  const actions = {
    addStretch: axis => {
      const m = model(); if (!E.base?.nodes) { ctx.toast('Das Modell wird noch vermessen.'); return; }
      const sockel = axis === 'sockel', a = sockel ? 'y' : axis, [label, k] = AXIS[a], B = E.base.bounds;
      const guess = numChars().find(c => new RegExp(sockel ? 'sockel' : label, 'i').test(c.name || c.id)) || numChars()[0];
      const attr = attrOptions(guess).find(([v]) => v)?.[0];
      const plinth = E.base.parts.filter(p => p.role === 'sockel');
      const zone = sockel ? (plinth.length ? [B.min[1] + 5, Math.max(...plinth.map(p => p.max[1])) - 5] : [B.min[1] + 10, B.min[1] + 60])
        : suggestStretch(E.base.parts, { [a]: { merkmal: guess?.id || '', base: B.max[k] - B.min[k] } })[0]?.zone || [B.min[k] + (B.max[k] - B.min[k]) * 0.1, B.max[k] - (B.max[k] - B.min[k]) * 0.1];
      const base = sockel ? (plinth.length ? Math.max(...plinth.map(p => p.max[1])) - B.min[1] : 100) : B.max[k] - B.min[k];
      (m.stretch ||= []).push({ axis: a, merkmal: guess?.id || '', ...(attr ? { attr } : {}), base: Math.round(base * 10) / 10, zone, label: sockel ? 'Sockelhöhe' : label });
      recompile();
    },
    delStretch: i => { const m = model(); m.stretch.splice(Number(i), 1); if (!m.stretch.length) delete m.stretch; recompile(); },
    useRaster: i => {
      const m = model(), a = ctx.assetReport(m), r = (a?.report?.raster || []).filter(r => r.achse === 'y' || r.he)[Number(i)]; if (!r) return;
      // Erstes Loch über dem Fachboden: Lochlage der Platte (ab ihrer Unterkante) auf den Boden des untersten Fachs umrechnen
      const panel = E.base?.nodes?.find(n => n.ref === r.ref), floor = E.base?.zones?.length ? Math.min(...E.base.zones.map(z => z.min[1])) : null;
      let offset = r.raster;
      if (panel && floor !== null && m.upAxis !== 'z' && m.upAxis !== 'x' && m.upAxis !== '-z' && m.upAxis !== '-x') { offset = ((panel.min[1] + r.versatz - floor) % r.raster + r.raster) % r.raster; if (offset < 1) offset += r.raster; }
      m.raster = { pitch: r.raster, offset: Math.round(offset * 100) / 100 };
      ctx.toast(`Raster ${fmt1(r.raster)} mm übernommen, erstes Loch ${fmt1(m.raster.offset)} mm über dem Fachboden.`, { kind: 'ok' }); ctx.changed({ rerender: true });
    },
    rasterPreset: p => { const m = model(); if (!p) delete m.raster; else m.raster = { pitch: Number(p), offset: Number(p) }; ctx.changed({ rerender: true }); },
    addInsert: kind => {
      const m = model(), list = m.inserts ||= [], form = FORMS[kind];
      const zone = E.base?.zones?.[0]?.id || 'alle';
      const x = { id: ctx.uniqueId(form?.name || 'teil', list), label: form?.name || 'Eigenes Teil', zone, count: kind === 'fachboden' ? 2 : 1 };
      if (form) Object.assign(x, { form: kind, color: '{farbe.korpus}' }); else x.model = { type: 'glb', scale: 1, upAxis: 'y' };
      list.push(x); E.openFolds.add(`model.inserts.${list.length - 1}`); ctx.changed({ rerender: true });
    },
    clearInsertCad: i => { const x = model().inserts[Number(i)]; x.model = { type: 'glb', scale: 1, upAxis: 'y' }; ctx.changed({ rerender: true }); },
    insertWhen: arg => { const [i, what] = arg.split('|'), x = model().inserts[Number(i)]; if (what === 'weg') delete x.when; else x.when = [{ c: chars().find(c => (c.type || 'choice') === 'choice')?.id || '', in: [] }]; E.openFolds.add(`model.inserts.${i}.mehr`); ctx.changed({ rerender: true }); },
    insertCountChar: i => {
      const x = model().inserts[Number(i)], name = `Anzahl ${x.label || 'Einbauten'}`;
      const id = ctx.uniqueId(name, chars());
      chars().push({ id, name, type: 'quantity', min: 0, max: 6, step: 1, default: Number(x.count) || 1, group: E.def.groups?.[0]?.id, sapName: '' });
      x.count = `{${id}}`; ctx.toast(`Merkmal „${name}“ (0–6) angelegt. Grenzen und Preise im Schritt „Auswahl“ bzw. „Artikel & Preise“ anpassen.`, { kind: 'ok', ms: 7000 }); ctx.changed({ rerender: true });
    }
  };
  /** Grundprodukt im Ausgangszustand (ohne erzeugte Dehnung, ohne Einbauten) – Rahmen wie die Vermessung */
  function baseDefinition() { const def = structuredClone(E.def); def.model = { ...def.model, inserts: [], stretch: [], transforms: ownTransforms(def.model) }; delete def.model.stretchRefs; return def; }
  /** Dehnbereich aus dem 3D-Ziehen übernehmen */
  function setZone(i, a, b) { const z = model().stretch?.[i]; if (!z) return; z.zone = [Math.round(a * 10) / 10, Math.round(b * 10) / 10]; recompile(); }
  return { grundprodukt, einbauten, input, actions, measure, checkInserts, baseDefinition, setZone };
}
