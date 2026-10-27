/* =====================================================================
   Toleranter Rückimport gezielter Modelländerungen
   Inhalt
     1. Antwortform und eindeutige Schreib-/Einheitenvarianten normalisieren
     2. Einzelne Regeln anhand ihrer Kennung ergänzen, übrige Daten erhalten
     3. Alle Reparaturen offenlegen und den strengen Modellvertrag weiter anwenden
   ===================================================================== */
import { readAiJson } from './ai-json.js';
import { exportModelSection, replaceModelSection, sectionModel, MODEL_SECTIONS } from './model-rule-sections.js';
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const fold = x => String(x).trim().toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s_-]/g, '');
const newId = x => x.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
const aliases = {
  movements: ['bewegungen'], animations: ['animationen', 'clips'], buttons: ['knopfe', 'buttons', 'knoepfe'], assemblies: ['baugruppen'],
  materials: ['materialien'], dimensions: ['masse', 'abmessungen'], transforms: ['transformationen'], repetitions: ['wiederholungen'],
  label: ['bezeichnung', 'titel'], assembly: ['baugruppe'], ref: ['referenz'], refs: ['referenzen'], originRef: ['ursprungsreferenz'],
  parent: ['eltern', 'übergeordnet'], target: ['ziel'], axis: ['achse'], type: ['typ'], from: ['von'], to: ['bis'], pivot: ['drehpunkt'],
  animation: ['bewegung'], position: ['position'], menu: ['imMenu'], colorFrom: ['farbe', 'color'], nodeRef: ['bauteilreferenz'],
  width: ['breite'], height: ['höhe'], depth: ['tiefe'], rotation: ['drehung'], scale: ['skalierung'], count: ['anzahl'], step: ['abstand'],
};
const fields = {
  movements: ['id', 'label', 'assembly', 'ref', 'name', 'target', 'kind', 'type', 'axis', 'from', 'to', 'pivot', 'menu'],
  animations: ['id', 'label', 'clip', 'kind', 'menu'], buttons: ['id', 'label', 'animation', 'assembly', 'ref', 'name', 'target', 'position', 'normal'],
  assemblies: ['id', 'label', 'refs', 'parent', 'originRef'], materials: ['name', 'nodeRef', 'colorFrom', 'texture'],
  dimensions: ['width', 'height', 'depth'], transforms: ['ref', 'name', 'position', 'rotation', 'scale'], repetitions: ['ref', 'name', 'axis', 'count', 'step'],
  texture: ['projection', 'rotation', 'repeatX', 'repeatY', 'offsetX', 'offsetY'],
};

export function prepareModelSection(def, input, { modelId = 'base', section, metadata } = {}) {
  const original = exportModelSection(def, modelId, section), model = sectionModel(def, modelId), spec = MODEL_SECTIONS[section];
  const parsed = typeof input === 'string' ? readAiJson(input) : { data: structuredClone(input), repairs: [] };
  const repairs = [...parsed.repairs], note = text => { if (!repairs.includes(text)) repairs.push(text); };
  let groupPool = model.assemblies || [];
  function keys(object, allowed) {
    if (!record(object)) throw new Error('Hier wird ein JSON-Objekt erwartet.');
    const out = {};
    for (const [raw, value] of Object.entries(object)) {
      const key = allowed.find(k => fold(k) === fold(raw) || aliases[k]?.some(a => fold(a) === fold(raw)));
      if (!key) throw new Error(`Unbekanntes Feld „${raw}“. Erlaubt: ${allowed.join(', ')}.`);
      if (Object.hasOwn(out, key)) throw new Error(`Das Feld „${key}“ ist mehrfach angegeben.`);
      out[key] = value; if (raw !== key) note(`Feld „${raw}“ als „${key}“ erkannt.`);
    }
    return out;
  }
  function resolve(value, list, label, props = ['id', 'label']) {
    if (typeof value !== 'string') throw new Error(`${label}: bitte einen Namen oder eine Kennung angeben.`);
    const exact = list.filter(x => x[props[0]] === value.trim());
    const matches = exact.length ? exact : list.filter(x => props.some(p => x[p] !== undefined && fold(x[p]) === fold(value)));
    if (matches.length !== 1) throw new Error(`${label} „${value}“ ${matches.length ? 'ist mehrdeutig' : 'wurde nicht gefunden'}. Bitte die eindeutige Kennung/Referenz verwenden.`);
    const result = matches[0][props[0]]; if (result !== value) note(`${label} „${value}“ → „${result}“.`); return result;
  }
  function number(value, unit = '') {
    if (typeof value !== 'string') { if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Bitte eine gültige Zahl angeben.'); return value; }
    if (!value.trim()) throw new Error('Bitte eine Zahl statt eines leeren Werts angeben.');
    const s = value.trim(), match = /^([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?)\s*(mm|cm|m|°|deg|grad|rad)?$/i.exec(s);
    if (!match) return value;
    const suffix = (match[2] || '').toLowerCase();
    if (suffix && !(unit === 'mm' && ['mm', 'cm', 'm'].includes(suffix)) && !(unit === 'deg' && ['°', 'deg', 'grad', 'rad'].includes(suffix))) throw new Error(`Einheit „${suffix}“ passt hier nicht (${unit || 'einheitenlos'}).`);
    const factor = suffix === 'cm' ? 10 : suffix === 'm' ? 1000 : suffix === 'rad' ? 180 / Math.PI : 1;
    const result = Number(match[1].replace(',', '.')) * factor;
    if (!Number.isFinite(result)) throw new Error('Die Zahl ist zu groß.');
    note(`Zahlen/Einheiten vereinheitlicht${unit ? ` (${unit === 'deg' ? 'Grad' : unit})` : ''}.`); return result;
  }
  function vector(value, unit, previous) {
    if (record(value)) {
      const xyz = keys(value, ['x', 'y', 'z']);
      value = ['x', 'y', 'z'].map((key, i) => Object.hasOwn(xyz, key) ? xyz[key] : previous?.[i]);
      if (value.some(v => v === undefined)) throw new Error('Der Vektor benötigt x, y und z.');
      note('XYZ-Objekt als Koordinatenliste übernommen; fehlende Achsen aus dem bisherigen Stand erhalten.');
    }
    if (!Array.isArray(value) || value.length !== 3) throw new Error('Bitte genau drei Koordinaten angeben.');
    return value.map(v => number(v, unit));
  }
  function entry(raw, key, oldList) {
    const item = keys(raw, fields[key]);
    let old;
    if (fields[key].includes('id')) {
      if (item.id !== undefined) {
        const exact = oldList.filter(x => x.id === item.id), matches = exact.length ? exact : oldList.filter(x => fold(x.id) === fold(item.id));
        if (matches.length > 1) throw new Error('Die Kennung ist nicht eindeutig.');
        old = matches[0];
        if (old && item.id !== old.id) { note(`Kennung „${item.id}“ → „${old.id}“.`); item.id = old.id; }
      } else if (item.label) {
        const matches = oldList.filter(x => fold(x.label) === fold(item.label));
        if (matches.length > 1) throw new Error(`Bitte für „${item.label}“ eine eindeutige id angeben.`);
        old = matches[0]; item.id = old?.id || item.label; note('Kennung aus der eindeutigen Bezeichnung ergänzt.');
      } else throw new Error('Bitte bei jeder geänderten Regel die id angeben.');
      if (!old && typeof item.id === 'string') {
        const id = newId(item.id);
        if (id !== item.id) note(`Neue Kennung „${item.id}“ → „${id}“.`); item.id = id;
      }
    }
    const groups = groupPool;
    if (item.target !== undefined) {
      if (['assembly', 'ref', 'name'].some(k => Object.hasOwn(item, k))) throw new Error('target nicht zusätzlich zu assembly/ref/name angeben.');
      const matches = [...groups.map(g => ({ key: 'assembly', value: g.id, labels: [g.id, g.label] })), ...(metadata?.nodes || []).map(n => ({ key: 'ref', value: n.ref, labels: [n.ref, n.name] }))].filter(x => x.labels.some(s => s && fold(s) === fold(item.target)));
      if (matches.length !== 1) throw new Error(`Ziel „${item.target}“ fehlt oder ist mehrdeutig. Bitte assembly oder ref angeben.`);
      item[matches[0].key] = matches[0].value; delete item.target; note('Ziel eindeutig als Baugruppe/Bauteil zugeordnet.');
    }
    if (item.assembly !== undefined) item.assembly = resolve(item.assembly, groups, 'Baugruppe');
    if (item.parent) item.parent = resolve(item.parent, groups, 'Übergeordnete Baugruppe');
    const node = v => metadata ? resolve(v, metadata.nodes, 'Bauteil', ['ref', 'name']) : v;
    for (const field of ['ref', 'originRef', 'nodeRef']) if (item[field]) item[field] = node(item[field]);
    if (item.refs !== undefined) {
      if (typeof item.refs === 'string') { item.refs = [item.refs]; note('Einzelne Bauteilreferenz als Liste übernommen.'); }
      if (!Array.isArray(item.refs)) throw new Error('refs benötigt eine Liste von Bauteilreferenzen.');
      const refs = item.refs.map(node); item.refs = [...new Set(refs)]; if (item.refs.length !== refs.length) note('Doppelte Bauteilreferenzen innerhalb derselben Baugruppe entfernt.');
    }
    if (item.name && metadata) item.name = resolve(item.name, key === 'materials' ? metadata.materials : metadata.nodes, key === 'materials' ? 'Material' : 'Bauteil', ['name']);
    if (item.clip && metadata) item.clip = resolve(item.clip, metadata.animations, 'GLB-Clip', ['name']);
    if (!fields[key].includes('id')) {
      const matches = oldList.filter(x => key === 'materials' ? x.name === item.name && (x.nodeRef || '') === (item.nodeRef || '') : item.ref ? x.ref === item.ref || metadata?.nodes.some(n => n.ref === item.ref && n.name === x.name) : item.name && x.name === item.name);
      if (matches.length > 1) throw new Error('Die geänderte Regel ist nicht eindeutig zugeordnet.'); old = matches[0];
    }
    // Ein ausdrücklich neues Ziel ersetzt das bisherige Ziel, nicht dessen Nachbarn.
    const result = { ...old, ...item };
    if (['assembly', 'ref', 'name'].some(k => Object.hasOwn(item, k)) && ['movements', 'buttons', 'transforms', 'repetitions'].includes(key)) {
      const selected = ['assembly', 'ref', 'name'].filter(k => Object.hasOwn(item, k));
      if (selected.length > 1) throw new Error('Bitte genau ein Ziel angeben: assembly, ref oder name.');
      for (const k of ['assembly', 'ref', 'name']) if (!selected.includes(k)) delete result[k];
    }
    const enums = { type: { rotation: 'rotate', drehen: 'rotate', translation: 'translate', verschieben: 'translate' }, kind: { tuer: 'door', schieben: 'slide', hoehe: 'height', benutzerdefiniert: 'custom' } };
    for (const field of ['axis', 'type', 'kind']) if (item[field] !== undefined) {
      const normalized = enums[field]?.[fold(item[field])] || String(item[field]).trim().toLowerCase();
      if (item[field] !== normalized) note(`„${field}“ vereinheitlicht.`); result[field] = normalized;
    }
    if (item.menu !== undefined && typeof item.menu !== 'boolean') {
      const v = fold(item.menu); if (!['true', 'false', 'ja', 'nein', '1', '0'].includes(v)) throw new Error('menu benötigt true/false oder ja/nein.');
      result.menu = ['true', 'ja', '1'].includes(v); note('Menüanzeige in ja/nein umgewandelt.');
    }
    for (const field of ['from', 'to', 'step', 'count']) if (item[field] !== undefined) result[field] = number(item[field], field === 'count' ? '' : field === 'step' || result.type === 'translate' ? 'mm' : 'deg');
    for (const field of ['pivot', 'position', 'rotation', 'scale', 'normal']) if (item[field] !== undefined) result[field] = vector(item[field], field === 'rotation' ? 'deg' : ['pivot', 'position'].includes(field) ? 'mm' : '', old?.[field]);
    if (item.texture !== undefined) {
      const texture = keys(item.texture, fields.texture); result.texture = { ...old?.texture, ...texture };
      for (const field of fields.texture.filter(k => k !== 'projection')) if (texture[field] !== undefined) result.texture[field] = number(texture[field], field === 'rotation' ? 'deg' : '');
      if (texture.projection !== undefined) { result.texture.projection = String(texture.projection).trim().toLowerCase(); if (texture.projection !== result.texture.projection) note('Texturprojektion vereinheitlicht.'); }
    }
    return { result, old };
  }
  let reply = parsed.data;
  if (record(reply) && Object.hasOwn(reply, 'abschnitt')) { if (Object.keys(reply).length !== 1) throw new Error('Bitte nur abschnitt oder die geänderten Felder liefern.'); reply = reply.abschnitt; note('Abschnitt aus der Antwort ausgepackt.'); }
  if (Array.isArray(reply)) {
    const possible = spec.keys.filter(key => key !== 'dimensions' && reply.length && reply.every(x => record(x) && Object.keys(x).some(k => fields[key].includes(k)) && Object.keys(x).every(k => fields[key].includes(k))));
    if (possible.length !== 1) throw new Error(`Bitte die Liste benennen: ${spec.keys.join(', ')}.`);
    reply = { [possible[0]]: reply }; note('Unbenannte Liste eindeutig zugeordnet.');
  }
  if (!record(reply)) throw new Error('Bitte ein JSON-Objekt mit den geänderten Feldern liefern.');
  const envelopeKeys = ['format', 'version', 'produktId', 'modelId', 'modelSource', 'section'];
  for (const key of envelopeKeys) if (Object.hasOwn(reply, key) && (key === 'version' ? Number(reply[key]) !== original[key] : reply[key] !== original[key])) throw new Error(`„${key}“ passt nicht zum geöffneten Produktabschnitt. Bitte die richtige Antwort verwenden.`);
  const mode = reply.mode ?? 'merge'; if (!['merge', 'replace'].includes(mode)) throw new Error('mode darf merge oder replace sein.');
  const removal = reply.remove === undefined ? {} : keys(reply.remove, spec.keys.filter(k => k !== 'dimensions'));
  let data;
  if (Object.hasOwn(reply, 'data')) {
    const extras = Object.keys(reply).filter(k => ![...envelopeKeys, 'data', 'remove', 'mode'].includes(k));
    if (extras.length) throw new Error(`Zusätzliche Felder außerhalb von data: ${extras.join(', ')}.`); data = keys(reply.data, spec.keys);
  } else data = keys(Object.fromEntries(Object.entries(reply).filter(([k]) => ![...envelopeKeys, 'remove', 'mode'].includes(k))), spec.keys);
  if (!Object.keys(data).length && !Object.keys(removal).length) throw new Error('Die Antwort enthält keine Änderungen für diesen Abschnitt.');
  if (Array.isArray(data.assemblies)) {
    const pool = new Map(groupPool.map(g => [g.id, g]));
    for (const raw of data.assemblies) {
      const g = keys(raw, fields.assemblies), sourceId = g.id || g.label;
      if (typeof sourceId === 'string') { g.id = groupPool.find(x => fold(x.id) === fold(sourceId) || !g.id && fold(x.label) === fold(sourceId))?.id || newId(sourceId); pool.set(g.id, { ...pool.get(g.id), ...g }); }
    }
    groupPool = [...pool.values()];
  }
  if (!Object.hasOwn(reply, 'format')) note('Produkt- und Modellzuordnung aus dem geöffneten Abschnitt ergänzt.');
  const merged = {};
  for (const key of new Set([...Object.keys(data), ...Object.keys(removal)])) {
    if (key === 'dimensions') { const dimensions = keys(data[key], fields.dimensions); merged[key] = { ...model.dimensions, ...Object.fromEntries(Object.entries(dimensions).map(([k, v]) => [k, number(v, 'mm')])) }; continue; }
    const oldList = model[key] || [];
    let supplied = Object.hasOwn(data, key) ? data[key] : [];
    if (record(supplied)) { supplied = [supplied]; note(`„${key}“: einzelnen Eintrag als Liste übernommen.`); }
    if (!Array.isArray(supplied)) throw new Error(`„${key}“ benötigt eine Liste.`);
    let list = mode === 'replace' && Object.hasOwn(data, key) ? [] : structuredClone(oldList), changed = new Set();
    for (const raw of supplied) {
      const { result, old } = entry(raw, key, oldList), identity = result.id || `${result.ref || result.name}:${result.nodeRef || ''}`;
      if (changed.has(identity)) throw new Error(`„${identity}“ wird mehrfach geändert.`); changed.add(identity);
      const index = old ? list.findIndex(x => fields[key].includes('id') ? x.id === old.id : JSON.stringify(x) === JSON.stringify(old)) : -1;
      if (index >= 0) list[index] = result; else list.push(result);
    }
    if (removal[key] !== undefined) {
      if (!Array.isArray(removal[key])) throw new Error('remove benötigt je Feld eine Liste eindeutiger Kennungen/Referenzen.');
      for (const value of removal[key]) {
        const candidates = list.filter(x => (fields[key].includes('id') ? x.id : x.ref || x.name) === value);
        if (candidates.length !== 1) throw new Error(`Zu entfernender Eintrag „${value}“ fehlt oder ist mehrdeutig.`);
        list = list.filter(x => x !== candidates[0]); note(`„${key}“: „${value}“ wird ausdrücklich entfernt.`);
      }
    }
    if (mode === 'merge' && oldList.some(x => !changed.has(x.id || `${x.ref || x.name}:${x.nodeRef || ''}`))) note('Nicht gelieferte Listeneinträge bleiben erhalten.');
    if (mode === 'replace' && Object.hasOwn(data, key)) note(`„${key}“ wird ausdrücklich vollständig ersetzt.`);
    merged[key] = list;
  }
  // Neue Buttons können auch auf eine im selben Antwortobjekt neu angelegte Bewegung zeigen.
  if (merged.buttons) for (const b of merged.buttons) b.animation = resolve(b.animation, [...(merged.movements || model.movements || []), ...(merged.animations || model.animations || [])], 'Animation');
  const patch = { ...original, data: merged };
  return { definition: replaceModelSection(def, patch, metadata), patch, repairs };
}
