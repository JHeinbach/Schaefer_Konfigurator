/* =====================================================================
   Produkteditor – Baugruppen, Buttons und gezielte KI-Abschnitte
   Inhalt
     1. Kompakte, aufklappbare Gruppen und Untergruppen
     2. Animation und lokal verankerten Button ohne Programmierung zuordnen
     3. Benannte KI-Austauschstellen im Editor anbieten
   ===================================================================== */
import { MODEL_SECTIONS } from '/shared/model-rule-sections.js';
export function groupCards(model, path, getCatalog, { card, fld, sel, btn, esc, fold }) {
  const groups = model.assemblies || [];
  return card('Bewegliche Baugruppen', 'Türblatt, Schloss und Klinke gemeinsam bewegen. Eine Untergruppe kann zusätzlich ihre eigene Bewegung erhalten. Die CAD-Datei und die Dateimontage bleiben dabei erhalten.',
    `<p class="help">Bauteile in der Vorschau auswählen → „Als Baugruppe zusammenfassen“. Alternativ hier anlegen und Bauteile aus der Liste zuordnen. Als Bezug den Scharnierknoten wählen oder den Scharnierpunkt relativ zum Dateiursprung bei der Bewegung in Millimetern eintragen.</p>` + groups.map((g, i) => {
      const gp = `${path}.assemblies.${i}`;
      return fold(gp, g.label || g.id, `${g.refs?.length || 0} Bauteile${g.parent ? ' · Untergruppe' : ''}`, () => { const catalog = getCatalog(); return `<div class="grid2">${fld('Bezeichnung', gp + '.label')}<div class="field"><label>Übergeordnete Baugruppe</label>${sel(gp + '.parent', groups.filter(x => x.id !== g.id).map(x => [x.id, x.label]), g.parent, { empty: '– eigenständig –', rerender: false })}</div><div class="field"><label>Bezugspunkt / Scharnier</label>${sel(gp + '.originRef', catalog.map(n => [n.ref, n.label || n.name || n.ref]), g.originRef, { empty: '– GLB-Dateiursprung –', rerender: false })}<div class="help">Der Bezug folgt parametrischen CAD-Versätzen. Mit einem Scharnier als Bezug bleibt der Bewegungsdrehpunkt meist [0,0,0].</div></div></div><div class="field"><label>Enthaltene CAD-Bauteile (Mehrfachauswahl)</label><select multiple size="6" data-assembly-refs="${esc(gp)}" data-edit aria-label="Bauteile der Baugruppe">${catalog.map(n => `<option value="${esc(n.ref)}" ${g.refs?.includes(n.ref) ? 'selected' : ''}>${esc(n.label || n.name || n.ref)}</option>`).join('')}${(g.refs || []).filter(r => !catalog.some(n => n.ref === r)).map(r => `<option selected value="${esc(r)}">Nicht gefunden: ${esc(r)}</option>`).join('')}</select></div><p class="help">Jedes Teil nur einer Gruppe zuordnen. Für eine unabhängig bewegliche Klinke eine Untergruppe „Klinke“ anlegen und hier die Tür als übergeordnete Gruppe wählen.</p><div class="toolbar">${btn('selectAssembly', `${path}|${g.id}`, 'In Vorschau auswählen', 'ghost sm', 'target')}${btn('assemblyMovement', `${path}|${g.id}`, 'Bewegung hinzufügen', 'ghost sm', 'plus')}${btn('assemblyButton', `${path}|${g.id}`, 'Animationsbutton hinzufügen', 'ghost sm', 'plus')}${btn('deleteAssembly', `${path}|${g.id}`, 'Baugruppe entfernen', 'danger sm', 'trash')}</div>`; });
    }).join('') + btn('newAssembly', path, 'Baugruppe anlegen', 'ghost sm', 'plus'));
}
export function buttonCards(model, path, targetSelect, { card, fld, sel, btn, esc, fold }) {
  const functions = [...(model.movements || []), ...(model.animations || [])];
  return card('Buttons am Modell', 'Ein Button öffnet oder schließt seine Animation und bleibt am gewählten Bauteil oder an der Baugruppe. Ohne feste Position wird er automatisch an der Vorderseite platziert.',
    (model.buttons || []).map((b, i) => {
      const bp = `${path}.buttons.${i}`;
      return fold(bp, b.label || b.id, functions.find(a => a.id === b.animation)?.label || 'Animation wählen', () => `<div class="grid2">${fld('Buttonbeschriftung', bp + '.label')}<div class="field"><label>Animation</label>${sel(bp + '.animation', functions.map(a => [a.id, a.label || a.id]), b.animation, { empty: '– Animation –', rerender: false })}</div><div class="field"><label>Anheften an</label>${targetSelect(b, bp)}</div><div class="field"><label>Position</label><select data-button-position="${esc(bp)}" data-edit><option value="auto" ${b.position ? '' : 'selected'}>Automatisch an der Vorderseite</option><option value="manual" ${b.position ? 'selected' : ''}>Lokal in Millimetern</option></select></div></div>${b.position ? `<div class="grid3">${['X', 'Y', 'Z'].map((a, k) => fld(`Position ${a} (mm)`, `${bp}.position.${k}`, { type: 'num', value: b.position[k] })).join('')}</div>` : ''}<div class="toolbar">${btn('placeButton', `${path}|${i}`, 'Position in Vorschau anklicken', 'ghost sm', 'target')}${btn('delItem', `${path}.buttons|${i}`, 'Button entfernen', 'danger sm', 'trash')}</div>`);
    }).join('') + btn('newModelButton', path, 'Animationsbutton hinzufügen', 'ghost sm', 'plus'));
}
export function sectionCard(path, { card, btn }) {
  return card('Gezielt mit KI ändern', 'Bereich wählen, Änderung beschreiben und den kurzen Prompt mit aktuellem Stand an die KI geben. Das GLB kann separat mitgeschickt werden. Antwort prüfen, übernehmen und als Entwurf speichern.', `<div class="toolbar">${Object.entries(MODEL_SECTIONS).map(([id, s]) => btn('modelSection', `${path}|${id}`, s.label, 'ghost sm')).join('')}</div>`);
}
