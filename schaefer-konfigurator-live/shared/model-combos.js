/* =====================================================================
   Gesamtanimationen – mehrere Bewegungen über einen Button
   Inhalt
     1. Datenformat: model.combos [{ id, label, kind, menu, steps: [{ animation, start, end }] }]
        start/end in Prozent der Gesamtdauer (Standard 0–100 = gleichzeitig)
     2. comboIssues: Kennungen, Schritte, Zeiträume und Doppelbelegungen prüfen
     3. stepProgress / combineAnimations: Teilbewegungen zur Laufzeit gemeinsam steuern;
        Schließen läuft automatisch in umgekehrter Reihenfolge zurück
     4. Hilfen für den Assistenten: Ablauf gleichzeitig/nacheinander, Zeitraum benennen
   ===================================================================== */
const ID = /^[a-z][a-z0-9_-]{0,50}$/;
export const COMBO_LIMIT = 100, STEP_LIMIT = 20;
const KINDS = ['door', 'slide', 'height', 'custom'];
const record = x => x && typeof x === 'object' && !Array.isArray(x);
const percent = (v, fallback) => v === undefined ? fallback : v;

/* 2. Prüfung (Fehler verhindern Speichern/Veröffentlichen wie bei Bewegungen) */
export function comboIssues(model) {
  const out = [], add = message => out.push({ level: 'fehler', area: 'Darstellung', message });
  if (model?.combos === undefined) return out;
  if (!Array.isArray(model.combos) || model.combos.some(c => !record(c))) { add('Ungültige Liste der Gesamtanimationen.'); return out; }
  if (model.combos.length > COMBO_LIMIT) add(`Bitte höchstens ${COMBO_LIMIT} Gesamtanimationen anlegen.`);
  const functions = new Set([...(model.movements || []), ...(model.animations || [])].map(f => f?.id).filter(Boolean));
  const ids = new Set(), owner = new Map();
  for (const c of model.combos) {
    const name = c.label || c.id || 'Gesamtanimation';
    if (!ID.test(c.id) || ids.has(c.id) || functions.has(c.id)) add(`Gesamtanimation „${name}“ benötigt eine eigene Kennung, die keine Bewegung bereits nutzt.`);
    ids.add(c.id);
    if (typeof c.label !== 'string' || !c.label.trim() || c.label.length > 160) add('Bitte jede Gesamtanimation kurz benennen.');
    if (c.kind !== undefined && !KINDS.includes(c.kind)) add(`Gesamtanimation „${name}“: bitte eine gültige Art wählen.`);
    if (c.menu !== undefined && typeof c.menu !== 'boolean') add(`Gesamtanimation „${name}“: die Menüanzeige muss ja oder nein sein.`);
    if (!Array.isArray(c.steps) || !c.steps.length || c.steps.length > STEP_LIMIT || c.steps.some(s => !record(s))) { add(`Gesamtanimation „${name}“ benötigt 1 bis ${STEP_LIMIT} Bewegungen.`); continue; }
    const used = new Set();
    for (const s of c.steps) {
      if (!functions.has(s.animation)) add(`Gesamtanimation „${name}“: eine enthaltene Bewegung fehlt. Bitte neu auswählen.`);
      else if (used.has(s.animation)) add(`Gesamtanimation „${name}“ enthält dieselbe Bewegung mehrfach.`);
      else if (owner.has(s.animation) && owner.get(s.animation) !== c) add(`Die Bewegung „${s.animation}“ steckt in „${owner.get(s.animation).label}“ und „${name}“. Jede Bewegung bitte nur einer Gesamtanimation zuordnen.`);
      used.add(s.animation); if (!owner.has(s.animation)) owner.set(s.animation, c);
      const start = percent(s.start, 0), end = percent(s.end, 100);
      if (![start, end].every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100) || start >= end) add(`Gesamtanimation „${name}“: der Zeitraum jeder Bewegung muss zwischen 0 und 100 % liegen und vor seinem Ende beginnen.`);
    }
  }
  return out;
}

/* 3. Laufzeit: Fortschritt der Gesamtanimation (0…1) auf den Schritt abbilden */
export function stepProgress(step, value) {
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const start = percent(step.start, 0) / 100, end = percent(step.end, 100) / 100;
  return end <= start ? (v >= end ? 1 : 0) : Math.max(0, Math.min(1, (v - start) / (end - start)));
}
// anims: { id: { label, value, set(v), assembly?, … } } eines Modells – wird ergänzt (Gesamtanimationen zuletzt,
// damit beim Neuaufbau zuerst die Teile in Ruhelage und danach die Gesamtanimation ihren Stand setzt).
export function combineAnimations(anims, model) {
  for (const combo of Array.isArray(model?.combos) ? model.combos : []) {
    const parts = (combo.steps || []).map(step => [step, anims[step.animation]]).filter(([, a]) => a && typeof a.set === 'function');
    if (!parts.length || anims[combo.id]) continue;
    // Teilbewegungen gehören jetzt zur Gesamtanimation: nicht mehr einzeln im Menü und nicht beim „Alle Türen öffnen“.
    for (const [, a] of parts) Object.assign(a, { menu: false, door: false, openWithView: false, partOf: combo.id });
    const door = ['door', 'slide'].includes(combo.kind || 'door'), first = parts[0][1];
    anims[combo.id] = {
      label: combo.label || combo.id, kind: combo.kind || 'door', menu: combo.menu !== false, door, openWithView: door, value: 0, combo: true,
      ...(first.assembly ? { assembly: first.assembly, assemblyLabel: first.assemblyLabel } : {}),
      set: value => { for (const [step, a] of parts) { const p = stepProgress(step, value); a.value = p; a.set(p); } },
    };
  }
  return anims;
}

/* 4. Hilfen für den Assistenten */
export function comboFunctionIds(model) { return new Set((model?.combos || []).flatMap(c => (c.steps || []).map(s => s.animation))); }
export function arrangeSteps(steps, mode) {
  const n = steps.length;
  return steps.map((s, i) => mode === 'sequence' && n > 1 ? { animation: s.animation, start: Math.round(i * 100 / n), end: Math.round((i + 1) * 100 / n) } : { animation: s.animation });
}
export const comboMode = combo => (combo.steps || []).every(s => (s.start ?? 0) === 0 && (s.end ?? 100) === 100) ? 'together' : 'custom';
export function timingLabel(step) {
  const start = percent(step.start, 0), end = percent(step.end, 100);
  if (start === 0 && end === 100) return 'gleichzeitig, ganze Dauer';
  if (start === 0) return `zu Beginn (bis ${end} %)`;
  if (end === 100) return `zum Schluss (ab ${start} %)`;
  return `von ${start} bis ${end} %`;
}
