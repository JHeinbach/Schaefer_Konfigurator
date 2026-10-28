/* =====================================================================
   Produkt-Assistent – Darstellungsarten und Aktionsrechte
   Inhalt
     1. Darstellungsart wechseln; inaktive Einstellungen im Produkt erhalten
     2. Statusaktionen von Bearbeitungsrechten und Archiv-Schreibschutz trennen
   ===================================================================== */
// 'studio' wird im Konfigurations-Studio gepflegt – beim Wechsel bleibt es wie die anderen Arten erhalten
const TYPES = ['builder', 'glb', 'images', 'none', 'studio'];
export function switchModel(def, type) {
  if (!TYPES.includes(type) || def.model?.type === type) return false;
  def.modelAlternatives ||= {};
  if (TYPES.includes(def.model?.type)) def.modelAlternatives[def.model.type] = structuredClone(def.model);
  const saved = Object.hasOwn(def.modelAlternatives, type) ? def.modelAlternatives[type] : null;
  def.model = saved ? structuredClone(saved) : type === 'builder' ? { type, builder: 'locker', params: {} }
    : type === 'glb' ? { type, url: '', urlUltra: '', assetId: '', scale: 1, upAxis: 'y', rotateX: 0, rotateY: 0, rotateZ: 0, nodes: [], materials: [], movements: [] }
    : type === 'studio' ? { type, version: 1, params: [{ id: 'breite', name: 'Breite', value: 1000, unit: 'mm' }, { id: 'hoehe', name: 'Höhe', value: 1800, unit: 'mm' }, { id: 'tiefe', name: 'Tiefe', value: 500, unit: 'mm' }, { id: 'staerke', name: 'Materialstärke', value: 19, unit: 'mm' }], parts: [] } : { type };
  delete def.modelAlternatives[type];
  return !saved;
}
export function editorActionAllowed(action, { canEdit, canPublish, archived }, argument) {
  if (['goStep', 'runTest', 'testMove', 'retryAssetReport', 'editComponent', 'modelTab', 'selectAssembly', 'previewWorkspace', 'valueDetails'].includes(action)) return true;
  if (action === 'setStatus') return canPublish && (!archived || argument === 'entwurf');
  if (action === 'publish') return canPublish && !archived;
  return canEdit;
}
