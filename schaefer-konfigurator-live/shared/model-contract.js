/* =====================================================================
   Modellvertrag für hochgeladene GLB-Modelle
   ---------------------------------------------------------------------
   Inhalt
     1. modelIssues(model, metadata): Zuordnungen prüfen (Bauteile, Materialien,
        Bewegungen, Animationen) – Zuordnungen sind Daten, niemals ausführbarer Code
     2. motionValue: Bewegungsweg aus Fortschritt 0…1 (mm bzw. Grad)
   ===================================================================== */
export function modelIssues(model, metadata) {
  if (!model || model.type !== 'glb') return [];
  const issues = [], add = message => issues.push({ level: 'fehler', area: 'Darstellung', message });
  if (!model.url) add('Bitte ein 3D-Modell hochladen oder aus der Medienbibliothek wählen.');
  if (model.scale !== undefined && (!Number.isFinite(Number(model.scale)) || Number(model.scale) <= 0 || Number(model.scale) > 1000)) add('Der Modellmaßstab muss größer als 0 und höchstens 1.000 sein.');
  if (model.upAxis !== undefined && !['x', 'y', 'z', '-x', '-y', '-z'].includes(model.upAxis)) add('Bitte eine gültige Modellachse für oben auswählen.');
  for (const axis of ['X', 'Y', 'Z']) if (model['rotate' + axis] !== undefined && !Number.isFinite(Number(model['rotate' + axis]))) add(`Die Drehung um ${axis} muss eine gültige Gradzahl sein.`);
  for (const key of ['nodes','materials','movements','animations']) {
    if (model[key] !== undefined && (!Array.isArray(model[key]) || model[key].some(x => !x || typeof x !== 'object'))) add('Ungültige Liste für Modellzuordnungen: ' + key);
  }
  if (issues.some(i => i.message.startsWith('Ungültige Liste'))) return issues;
  const seen = new Set(), moved = new Set();
  for (const m of model.movements || []) {
    if (!m.id || !/^[a-z][a-z0-9_-]{0,50}$/.test(m.id) || seen.has(m.id)) add('Jede Modellfunktion benötigt eine eindeutige Kennung.');
    seen.add(m.id);
    if (m.kind !== undefined && !['door','slide','height','custom'].includes(m.kind)) add('Bitte eine gültige Funktionsart auswählen.');
    if (!m.name || moved.has(m.name)) add('Für jede Bewegungsfunktion ein eigenes Bauteil auswählen.');
    moved.add(m.name);
    if (!['rotate','translate'].includes(m.type) || !['x','y','z'].includes(m.axis)) add('Bitte Bewegungsart und Achse der Modellfunktion auswählen.');
    if (![m.from ?? 0,m.to].every(v => Number.isFinite(Number(v))) || [m.from ?? 0,m.to].some(v => Math.abs(Number(v)) > (m.type === 'rotate' ? 360 : 10000))) add('Die Bewegung benötigt gültige Grenzen (maximal 360° oder 10.000 mm).');
    if ((m.pivot || []).length !== 3 || !(m.pivot || []).every(v => Number.isFinite(Number(v)))) add('Der Drehpunkt benötigt drei gültige Koordinaten in Millimetern.');
  }
  for (const a of model.animations || []) {
    if (!a.clip || !a.id || seen.has(a.id)) add('Jede Animation benötigt einen vorhandenen Clip und eine eindeutige Kennung.');
    seen.add(a.id);
  }
  if (metadata) {
    const check = (list,name,kind) => { const n = list.filter(x => x.name === name).length; if (n !== 1) add(`${kind} „${name}“ ${n ? 'ist nicht eindeutig' : 'fehlt im Modell'}. Bitte Zuordnung prüfen.`); };
    for (const n of [...(model.nodes || []),...(model.movements || [])]) check(metadata.nodes,n.name,'Bauteil');
    for (const m of model.materials || []) check(metadata.materials,m.name,'Material');
    for (const a of model.animations || []) check(metadata.animations,a.clip,'Animation');
  }
  return issues;
}
export const motionValue = (movement, progress) => {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  return Number(movement.from || 0) + (Number(movement.to) - Number(movement.from || 0)) * p;
};
