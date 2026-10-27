/* =====================================================================
   Produkteditor – Baugruppen, Buttons und gezielte KI-Abschnitte
   Inhalt
     1. Kompakte, aufklappbare Gruppen und Untergruppen
     2. Animation und lokal verankerten Button ohne Programmierung zuordnen
     3. Benannte KI-Austauschstellen im Editor anbieten
     4. Übersicht „Was gehört wozu“: Baugruppe → Bauteile → Bewegungen → Gesamtanimation → Button
     5. Gesamtanimationen: mehrere Bewegungen gleichzeitig oder nacheinander über einen Button
   ===================================================================== */
import { MODEL_SECTIONS } from '/shared/model-rule-sections.js';
import { timingLabel, comboMode } from '/shared/model-combos.js';
export function groupCards(model, path, getCatalog, { card, fld, sel, btn, esc, fold }) {
  const groups = model.assemblies || [];
  return card('Bewegliche Baugruppen', 'Türblatt, Schloss und Klinke gemeinsam bewegen. Eine Untergruppe kann zusätzlich ihre eigene Bewegung erhalten. Die CAD-Datei und die Dateimontage bleiben dabei erhalten.',
    `<p class="help">Bauteile in der Vorschau auswählen → „Als Baugruppe zusammenfassen“. Alternativ hier anlegen und Bauteile aus der Liste zuordnen. Als Bezug den Scharnierknoten wählen oder den Scharnierpunkt relativ zum Dateiursprung bei der Bewegung in Millimetern eintragen.</p>` + groups.map((g, i) => {
      const gp = `${path}.assemblies.${i}`;
      return fold(gp, g.label || g.id, `${g.refs?.length || 0} Bauteile${g.parent ? ' · Untergruppe' : ''}`, () => { const catalog = getCatalog(); return `<div class="grid2">${fld('Bezeichnung', gp + '.label')}<div class="field"><label>Übergeordnete Baugruppe</label>${sel(gp + '.parent', groups.filter(x => x.id !== g.id).map(x => [x.id, x.label]), g.parent, { empty: '– eigenständig –', rerender: false })}</div><div class="field"><label>Bezugspunkt / Scharnier</label>${sel(gp + '.originRef', catalog.map(n => [n.ref, n.label || n.name || n.ref]), g.originRef, { empty: '– GLB-Dateiursprung –', rerender: false })}<div class="help">Der Bezug folgt parametrischen CAD-Versätzen. Mit einem Scharnier als Bezug bleibt der Bewegungsdrehpunkt meist [0,0,0].</div></div></div><div class="field"><label>Enthaltene CAD-Bauteile (Mehrfachauswahl)</label><select multiple size="6" data-assembly-refs="${esc(gp)}" data-edit aria-label="Bauteile der Baugruppe">${catalog.map(n => `<option value="${esc(n.ref)}" ${g.refs?.includes(n.ref) ? 'selected' : ''}>${esc(n.label || n.name || n.ref)}</option>`).join('')}${(g.refs || []).filter(r => !catalog.some(n => n.ref === r)).map(r => `<option selected value="${esc(r)}">Nicht gefunden: ${esc(r)}</option>`).join('')}</select></div><p class="help">Jedes Teil nur einer Gruppe zuordnen. Für eine unabhängig bewegliche Klinke eine Untergruppe „Klinke“ anlegen und hier die Tür als übergeordnete Gruppe wählen.</p><div class="toolbar">${btn('selectAssembly', `${path}|${g.id}`, 'In Vorschau auswählen', 'ghost sm', 'target')}${btn('assemblyMovement', `${path}|${g.id}`, 'Bewegung hinzufügen', 'ghost sm', 'plus')}${btn('assemblyButton', `${path}|${g.id}`, 'Animationsbutton hinzufügen', 'ghost sm', 'plus')}${btn('newCombo', `${path}|${g.id}`, 'Gesamtanimation mit Untergruppen', 'ghost sm', 'plus')}${btn('deleteAssembly', `${path}|${g.id}`, 'Baugruppe entfernen', 'danger sm', 'trash')}</div>`; });
    }).join('') + btn('newAssembly', path, 'Baugruppe anlegen', 'ghost sm', 'plus'));
}
export function buttonCards(model, path, targetSelect, { card, fld, sel, btn, esc, fold }) {
  const functions = [...(model.combos || []).map(c => ({ id: c.id, label: 'Gesamtanimation: ' + (c.label || c.id) })), ...(model.movements || []), ...(model.animations || [])];
  return card('Buttons am Modell', 'Ein Button öffnet oder schließt seine Animation oder Gesamtanimation und bleibt am gewählten Bauteil oder an der Baugruppe. Ohne feste Position wird er automatisch an der Vorderseite platziert.',
    (model.buttons || []).map((b, i) => {
      const bp = `${path}.buttons.${i}`;
      return fold(bp, b.label || b.id, functions.find(a => a.id === b.animation)?.label || 'Animation wählen', () => `<div class="grid2">${fld('Buttonbeschriftung', bp + '.label')}<div class="field"><label>Animation</label>${sel(bp + '.animation', functions.map(a => [a.id, a.label || a.id]), b.animation, { empty: '– Animation –', rerender: false })}</div><div class="field"><label>Anheften an</label>${targetSelect(b, bp)}</div><div class="field"><label>Position</label><select data-button-position="${esc(bp)}" data-edit><option value="auto" ${b.position ? '' : 'selected'}>Automatisch an der Vorderseite</option><option value="manual" ${b.position ? 'selected' : ''}>Lokal in Millimetern</option></select></div></div>${b.position ? `<div class="grid3">${['X', 'Y', 'Z'].map((a, k) => fld(`Position ${a} (mm)`, `${bp}.position.${k}`, { type: 'num', value: b.position[k] })).join('')}</div>` : ''}<div class="toolbar">${btn('placeButton', `${path}|${i}`, 'Position in Vorschau anklicken', 'ghost sm', 'target')}${btn('delItem', `${path}.buttons|${i}`, 'Button entfernen', 'danger sm', 'trash')}</div>`);
    }).join('') + btn('newModelButton', path, 'Animationsbutton hinzufügen', 'ghost sm', 'plus'));
}
export function sectionCard(path, { card, btn }) {
  return card('Gezielt mit KI ändern', 'Einen Abschnitt mit Modellkontext an die externe KI geben, ihre Antwort prüfen und nur diesen Abschnitt übernehmen. Danach den Entwurf wie gewohnt ausdrücklich speichern.', `<div class="toolbar">${Object.entries(MODEL_SECTIONS).map(([id, s]) => btn('modelSection', `${path}|${id}`, s.label, 'ghost sm')).join('')}</div>`);
}

/* 4. Übersicht: was gehört wozu (nur Lesen, mit Testen und Sprung zur Einstellung) */
const AXES = { x: 'X (quer)', y: 'Y (hoch)', z: 'Z (Tiefe)' };
export function describeMotion(m) {
  if (!m || m.clip !== undefined) return 'Clip aus der GLB-Datei';
  const way = Number(m.to ?? 0) - Number(m.from ?? 0);
  return m.type === 'translate' ? `schiebt ${way.toLocaleString('de-DE')} mm entlang ${AXES[m.axis] || m.axis}` : `dreht ${way.toLocaleString('de-DE')}° um ${AXES[m.axis] || m.axis}`;
}
export function functionsOf(model) { return [...(model.movements || []), ...(model.animations || [])]; }
export function targetLabel(model, x, catalog = []) {
  if (!x) return '';
  if (x.assembly) { const g = (model.assemblies || []).find(a => a.id === x.assembly); return g ? `Baugruppe „${g.label}“` : 'Baugruppe fehlt'; }
  const node = x.ref ? catalog.find(n => n.ref === x.ref) : null;
  return x.ref ? `Bauteil „${node?.label || node?.name || x.ref}“` : x.name ? `Bauteil „${x.name}“` : '';
}
export function overviewCard(model, path, catalog, key, { card, btn, esc }) {
  const groups = model.assemblies || [], moves = model.movements || [], clips = model.animations || [], combos = model.combos || [], buttons = model.buttons || [];
  const comboOf = id => combos.find(c => (c.steps || []).some(s => s.animation === id));
  const fnLabel = id => { const f = functionsOf(model).find(x => x.id === id) || combos.find(c => c.id === id); return f ? f.label || f.id : id; };
  const test = id => btn('testMove', key(id), 'Testen', 'ghost xs', 'play');
  const moveRow = m => { const c = comboOf(m.id); return `<li class="at-move"><span>↻ <b>${esc(m.label || m.id)}</b> <small>${esc(describeMotion(m))}</small>${c ? ` <em class="at-tag">Teil von „${esc(c.label || c.id)}“</em>` : ''}</span>${test(m.id)}</li>`; };
  const groupRow = g => {
    const own = moves.filter(m => m.assembly === g.id), children = groups.filter(c => c.parent === g.id);
    return `<li><span class="at-group">▣ <b>${esc(g.label || g.id)}</b> <small>${g.refs?.length === 1 ? '1 Bauteil' : `${g.refs?.length || 0} Bauteile`}${g.parent ? ' · bewegt sich mit der übergeordneten Gruppe' : ''}</small></span><ul>${own.map(moveRow).join('') || `<li class="at-empty"><span>Noch keine eigene Bewegung</span>${btn('assemblyMovement', `${path}|${g.id}`, 'Bewegung anlegen', 'ghost xs', 'plus')}</li>`}${children.map(groupRow).join('')}</ul></li>`;
  };
  const loose = moves.filter(m => !m.assembly), roots = groups.filter(g => !g.parent || !groups.some(p => p.id === g.parent));
  const tree = roots.map(groupRow).join('') + (loose.length ? `<li><span class="at-group">Einzelne Bauteile</span><ul>${loose.map(moveRow).join('')}</ul></li>` : '') + (clips.length ? `<li><span class="at-group">Clips aus der GLB-Datei</span><ul>${clips.map(moveRow).join('')}</ul></li>` : '');
  const controlled = new Set(buttons.map(b => b.animation));
  const use = [...buttons.map(b => {
    const combo = combos.find(c => c.id === b.animation);
    const what = combo ? `Gesamtanimation „${esc(combo.label || combo.id)}“: ${(combo.steps || []).map(s => `${esc(fnLabel(s.animation))} <small>(${esc(timingLabel(s))})</small>`).join(' + ')}` : `Bewegung „${esc(fnLabel(b.animation))}“`;
    return `<li class="at-move"><span>● Button <b>„${esc(b.label || b.id)}“</b> → ${what} <small>· sitzt an ${esc(targetLabel(model, b, catalog))}</small></span>${test(b.animation)}</li>`;
  }), ...combos.filter(c => !controlled.has(c.id)).map(c => `<li class="at-move"><span>Gesamtanimation <b>„${esc(c.label || c.id)}“</b> ohne Button${c.menu === false ? ' und ohne Menü – für Kunden nicht bedienbar' : ' – nur im Animationsmenü'}</span>${btn('comboButton', `${path}|${c.id}`, 'Button anlegen', 'ghost xs', 'plus')}</li>`)].join('');
  const done = [groups.length || moves.some(m => !m.assembly), moves.length || clips.length, combos.length, buttons.length];
  const steps = [['Baugruppen bilden', 'Teile, die sich gemeinsam bewegen', btn('modelTab', `${path}|baugruppen`, 'Zu den Baugruppen', 'ghost xs')], ['Bewegungen einstellen', 'Achse, Weg, Drehpunkt – mit „Testen“ prüfen', ''], ['Zusammenfassen (optional)', 'mehrere Bewegungen für einen Button', btn('newCombo', path, 'Gesamtanimation anlegen', 'ghost xs', 'plus')], ['Button setzen', 'am Modell, öffnet und schließt', '']];
  return card('So hängt alles zusammen', 'Baugruppe → Bauteile → Bewegungen → Gesamtanimation → Button. „Testen“ spielt die Bewegung in der Vorschau ab; ein zweiter Klick läuft zurück.',
    `<ol class="anim-steps">${steps.map(([t, h, a], i) => `<li class="${done[i] ? 'done' : ''}"><b>${done[i] ? '✓' : i + 1}</b><span>${t}<small>${h}</small></span>${a}</li>`).join('')}</ol>` +
    (tree ? `<h4 class="at-h">Was bewegt sich?</h4><ul class="anim-tree">${tree}</ul>` : '<p class="help">Noch keine Bewegungen. Zuerst unter „Baugruppen“ Teile zusammenfassen oder unten eine Bewegung anlegen.</p>') +
    (use ? `<h4 class="at-h">Was bedient der Kunde?</h4><ul class="anim-tree">${use}</ul>` : ''));
}

/* 5. Gesamtanimationen */
export function comboCards(model, path, catalog, key, { card, fld, sel, btn, esc, fold }) {
  const combos = model.combos || [], fns = functionsOf(model), taken = new Set(combos.flatMap(c => (c.steps || []).map(s => s.animation)));
  return card('Gesamtanimationen', 'Mehrere Bewegungen mit einem Button ausführen – z. B. Tür schwenken und dabei das Schloss drehen. Schließen läuft automatisch rückwärts.',
    combos.map((c, i) => {
      const cp = `${path}.combos.${i}`, steps = c.steps || [], mode = comboMode(c), button = (model.buttons || []).find(b => b.animation === c.id);
      return fold(cp, c.label || c.id, `${steps.length} Bewegungen · ${mode === 'together' ? 'gleichzeitig' : 'eigener Ablauf'}${button ? ` · Button „${button.label}“` : ' · ohne Button'}`, () => `<div class="grid3">${fld('Bezeichnung', cp + '.label', { help: 'Am Button ergänzt um „öffnen/schließen“, z. B. „Tür“.' })}<div class="field"><label>Art</label>${sel(cp + '.kind', [['door', 'Tür/Klappe (öffnen/schließen)'], ['slide', 'Schublade/Auszug'], ['height', 'Höhenverstellung'], ['custom', 'Weitere Funktion']], c.kind || 'door', { rerender: false })}</div><div class="field"><label>Im Animationsmenü anzeigen</label>${sel(cp + '.menu', [['true', 'Ja'], ['false', 'Nein – nur über Button']], c.menu !== false, { t: 'bool', rerender: false })}</div></div>
        <div class="field"><label>Ablauf</label><div class="toolbar combo-mode">${btn('comboArrange', `${path}|${i}|together`, 'Alle gleichzeitig', mode === 'together' ? 'ghost sm on' : 'ghost sm')}${btn('comboArrange', `${path}|${i}|sequence`, 'Nacheinander (in Listenreihenfolge)', mode === 'together' ? 'ghost sm' : 'ghost sm on')}</div><div class="help">Feinabstimmung je Bewegung in Prozent der Gesamtdauer: 0–100 läuft die ganze Zeit mit.</div></div>
        <ol class="combo-steps">${steps.map((s, k) => { const f = fns.find(x => x.id === s.animation); return `<li><div class="combo-step-name"><b>${esc(f?.label || s.animation)}</b><small>${f ? `${esc(targetLabel(model, f, catalog))} · ${esc(describeMotion(f))}` : 'Bewegung fehlt – bitte entfernen'}</small></div><div class="combo-step-time">${fld('von %', `${cp}.steps.${k}.start`, { type: 'num', value: s.start ?? 0 })}${fld('bis %', `${cp}.steps.${k}.end`, { type: 'num', value: s.end ?? 100 })}</div><div class="combo-step-acts">${btn('comboStep', `${path}|${i}|${k}|up`, '↑', 'ghost xs')}${btn('comboStep', `${path}|${i}|${k}|down`, '↓', 'ghost xs')}${btn('comboStep', `${path}|${i}|${k}|remove`, 'Entfernen', 'ghost xs')}</div></li>`; }).join('')}</ol>
        ${fns.some(f => !taken.has(f.id)) ? `<div class="field"><label>Weitere Bewegung dazunehmen</label><div class="toolbar">${fns.filter(f => !taken.has(f.id)).map(f => btn('comboStep', `${path}|${i}|${f.id}|add`, '+ ' + esc(f.label || f.id), 'ghost xs')).join('')}</div></div>` : ''}
        <div class="toolbar">${btn('testMove', key(c.id), 'Testen (öffnen / schließen)', 'primary sm', 'play')}${button ? '' : btn('comboButton', `${path}|${c.id}`, 'Button am Modell anlegen', 'ghost sm', 'plus')}${btn('deleteCombo', `${path}|${i}`, 'Gesamtanimation auflösen', 'danger sm', 'trash')}</div>`);
    }).join('') + (fns.length ? btn('newCombo', path, 'Gesamtanimation anlegen', 'ghost sm', 'plus') : '<p class="help">Zuerst Bewegungen anlegen, dann hier zusammenfassen.</p>'));
}
