/* =====================================================================
   Gemeinsame Rack-Produktprüfung für Browser und Server
   Inhalt: Ausführungen, Katalogkombinationen, Vorlagen, Preise, 3D-Punkte.
   ===================================================================== */
export const rackIssueStep = step => ({ ausfuehrungen: 'auswahl', vorlagen: 'pruefen', preise: 'artikel' }[step] || step || 'grunddaten');
export function checkRackProductData(def, catalog) {
  /** @type {Array<{level:'fehler'|'hinweis',message:string,step:string,hint:string}>} */
  const out = [];
  const add = (step, message, hint = '', level = 'fehler') => out.push({ level: /** @type {'fehler'|'hinweis'} */ (level), step, message, hint });
  if (!String(def.name || '').trim()) add('grunddaten', 'Der Produktname fehlt.', 'Bitte einen Produktnamen eingeben.');
  const r = def.rack || {}, m = catalog?.models?.find(m => m.id === r.model);
  if (!m) { add('grunddaten', 'Das Grundmodell fehlt oder ist unbekannt.', 'Ein Produkt auf Basis eines Katalog-Grundmodells anlegen.'); return out; }
  const a = r.allowed || {};
  for (const key of ['widths', 'hes', 'depths', 'colors', 'ntVariants']) {
    if (a[key] != null && !Array.isArray(a[key])) { add('ausfuehrungen', 'Ungültige Ausführungen: ' + key); continue; }
    const allowed = (m[key] || []).map(v => typeof v === 'object' ? v.id : v);
    if ((a[key] || []).some(v => !allowed.includes(v))) add('ausfuehrungen', 'Ein gewählter Wert gehört nicht zum Katalog: ' + key, 'Bitte nur angezeigte Katalogwerte auswählen.');
  }
  if (r.model !== 'nt' && !(catalog.entries || []).some(e => e.m === r.model && ['widths', 'hes', 'depths'].every((key, i) => !Array.isArray(a[key]) || !a[key].length || a[key].includes(e[['w', 'he', 'd'][i]])))) add('ausfuehrungen', `Mit den gewählten Breiten, Höhen und Tiefen gibt es keinen Katalogschrank „${m.name}“.`, 'Mindestens eine lieferbare Kombination aus Breite, Höhe und Tiefe zulassen.');
  const ids = new Set();
  for (const p of r.presets || []) {
    if (!p?.id || !/^[A-Za-z][A-Za-z0-9_-]{1,40}$/.test(p.id)) add('vorlagen', `Vorlage „${p?.name || '?'}“: Kennung fehlt oder enthält Sonderzeichen.`);
    else if (ids.has(p.id)) add('vorlagen', `Die Vorlagen-Kennung „${p.id}“ ist doppelt vergeben.`);
    ids.add(p?.id);
    if (!String(p?.name || '').trim()) add('vorlagen', `Vorlage „${p?.id}“ hat keinen Namen.`);
    if (!p?.state || typeof p.state !== 'object' || Array.isArray(p.state) || p.state.model && p.state.model !== r.model) add('vorlagen', 'Die Vorlage gehört nicht zum Grundmodell dieses Produkts.');
  }
  if (!(r.presets || []).length) add('vorlagen', 'Noch keine Vorlage – Kunden starten dann mit der Standardausführung.', 'Eine Vorlage aus dem Konfigurator oder einem Vorgang übernehmen.', 'hinweis');
  for (const [k, v] of Object.entries(r.prices || {})) {
    if (!/^[A-Z0-9]{5,20}$/i.test(k)) add('preise', `Ungültige Bestellnummer „${k}“ in der Preisliste.`);
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || Math.abs(v * 100 - Math.round(v * 100)) > 1e-6) add('preise', `Preis für ${k} ist keine gültige Zahl mit höchstens zwei Nachkommastellen.`);
  }
  for (const [side, b] of Object.entries(def.model?.rackButtons || {})) {
    if (!['front', 'rear'].includes(side) || !b || typeof b !== 'object') { add('darstellung', 'Ungültiger Animationspunkt.'); continue; }
    if (b.offset && (!Array.isArray(b.offset) || b.offset.length !== 3 || b.offset.some(v => !Number.isFinite(v)))) add('darstellung', 'Die Position eines Animationspunkts braucht drei gültige Zahlen.', 'Versatz X, Y und Z in Metern eingeben.');
    if (b.enabled != null && typeof b.enabled !== 'boolean') add('darstellung', 'Die Sichtbarkeit eines Animationspunkts muss Ja oder Nein sein.');
  }
  return out;
}
