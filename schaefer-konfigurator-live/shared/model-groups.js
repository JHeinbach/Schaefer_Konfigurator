/* =====================================================================
   Bewegliche Baugruppen und verankerte Bedienknöpfe
   Inhalt
     1. Logische Gruppen unabhängig von CAD-Namen und Dateimontage prüfen
     2. Untergruppen und Menüzugehörigkeit eindeutig auflösen
     3. Buttons und Bewegungsziele gegen dieselben Modellreferenzen prüfen
   ===================================================================== */
import { validNodeRef, refContains, modelNodeMatches } from './model-node-refs.js';
const ID = /^[a-z][a-z0-9_-]{0,50}$/;
const record = x => x && typeof x === 'object' && !Array.isArray(x);
const vector = (v, max) => Array.isArray(v) && v.length === 3 && v.every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= max);
export const GROUP_LIMIT = 100;
export function groupForTarget(model, target, catalog = []) {
  const groups = model.assemblies || [];
  if (target.assembly) return groups.find(g => g.id === target.assembly);
  const ref = target.ref || catalog.find(n => modelNodeMatches(target, n))?.ref;
  return ref && groups.filter(g => g.refs?.some(r => refContains(r, ref))).sort((a, b) => Math.max(...b.refs.map(r => r.length)) - Math.max(...a.refs.map(r => r.length)))[0];
}
export function rootGroup(model, group) {
  const seen = new Set();
  while (group?.parent && !seen.has(group.id)) { seen.add(group.id); group = model.assemblies.find(g => g.id === group.parent); }
  return group;
}
export function groupIssues(model, metadata) {
  // at = aktuelle Stelle (z. B. assemblies.2), damit der Assistent direkt zur Gruppe bzw. zum Button springt
  let at = '';
  const out = [], add = message => out.push({ level: 'fehler', area: 'Darstellung', message, ...(at ? { path: at } : {}) });
  for (const key of ['assemblies', 'buttons']) if (model[key] !== undefined && (!Array.isArray(model[key]) || model[key].some(x => !record(x)))) add(`Ungültige Liste für ${key === 'assemblies' ? 'Baugruppen' : 'Animationsbuttons'}.`);
  if (out.length) return out;
  const groups = model.assemblies || [], buttons = model.buttons || [], ids = new Set();
  const knownRefs = metadata ? new Set(metadata.nodes.map(n => n.ref)) : null;
  if (groups.length > GROUP_LIMIT) add(`Bitte höchstens ${GROUP_LIMIT} bewegliche Baugruppen anlegen.`);
  const ancestor = (a, b) => { const seen = new Set(); while (b?.parent && !seen.has(b.id)) { seen.add(b.id); if (b.parent === a.id) return true; b = groups.find(g => g.id === b.parent); } return false; };
  const checkRef = ref => { if (knownRefs && !knownRefs.has(ref)) add(`Die Baugruppen-/Button-Referenz „${ref}“ fehlt im Modell.`); };
  for (const [gi, g] of groups.entries()) {
    at = `assemblies.${gi}`;
    if (!ID.test(g.id) || ids.has(g.id)) add('Jede bewegliche Baugruppe benötigt eine eindeutige Kennung.');
    ids.add(g.id);
    if (g.originRef !== undefined && g.originRef !== '') { if (!validNodeRef(g.originRef)) add('Bitte einen gültigen Bezugspunkt für die Baugruppe wählen.'); else checkRef(g.originRef); }
    if (typeof g.label !== 'string' || !g.label.trim() || g.label.length > 160) add('Bitte jede bewegliche Baugruppe kurz benennen.');
    if (!Array.isArray(g.refs) || g.refs.some(r => !validNodeRef(r)) || !g.refs.length && !groups.some(child => child.parent === g.id)) { add(`Baugruppe „${g.label || g.id}“ benötigt Bauteile oder Untergruppen.`); continue; }
    if (g.parent !== undefined && g.parent !== '' && (!groups.some(p => p.id === g.parent) || g.parent === g.id || ancestor(g, g))) add(`Baugruppe „${g.label || g.id}“: übergeordnete Gruppe fehlt oder enthält einen Kreis.`);
    g.refs.forEach(checkRef);
    if (g.originRef) for (const r of model.repetitions || []) {
      const ref = r.ref || metadata?.nodes.find(n => modelNodeMatches(r, n))?.ref;
      if (ref && refContains(ref, g.originRef) && r.count !== undefined && r.count !== 1 && r.count !== 0) add(`Baugruppe „${g.label}“: der Bezugspunkt darf nicht in einem vervielfältigten Bauteil liegen.`);
    }
  }
  at = 'assemblies';
  // Bei großen CAD-Dateien nur vorhandene Präfixe nachschlagen, keine quadratischen Bauteilpaare bilden.
  const owners = new Map(), reported = new Set();
  const conflict = (a, b) => {
    const key = [a.id, b.id].sort().join('|'); if (reported.has(key)) return; reported.add(key);
    add(a === b ? `Baugruppe „${a.label}“ enthält ein Bauteil mehrfach oder zusammen mit seinem CAD-Elternteil.` : `Bauteile von „${a.label}“ und „${b.label}“ überschneiden sich. Untergruppen über „Übergeordnete Baugruppe“ verbinden und jedes Bauteil nur einmal zuordnen.`);
  };
  for (const g of groups) for (const ref of Array.isArray(g.refs) ? g.refs.filter(validNodeRef) : []) {
    const previous = owners.get(ref) || []; previous.forEach(other => conflict(other, g));
    owners.set(ref, [...previous, g]);
  }
  for (const [ref, children] of owners) {
    const parts = ref.split('/');
    for (let i = 1; i < parts.length; i++) for (const parent of owners.get(parts.slice(0, i).join('/')) || []) for (const child of children) {
      if (parent === child || !ancestor(parent, child)) conflict(parent, child);
    }
  }
  const target = (x, label) => {
    if (x.assembly !== undefined) {
      if (!ids.has(x.assembly) || x.ref !== undefined || x.name !== undefined) add(`${label}: bitte genau eine vorhandene Baugruppe als Ziel wählen.`);
    } else if (x.ref !== undefined) { if (!validNodeRef(x.ref) || x.name !== undefined) add(`${label}: ungültige Bauteilreferenz.`); else checkRef(x.ref); }
    else if (typeof x.name !== 'string' || !x.name.trim()) add(`${label}: Baugruppe oder Bauteil fehlt.`);
    else if (metadata && metadata.nodes.filter(n => n.name === x.name).length !== 1) add(`${label}: Bauteilname fehlt oder ist nicht eindeutig.`);
  };
  for (const [mi, m] of (model.movements || []).entries()) { at = `movements.${mi}`; if (m.assembly !== undefined) target(m, `Bewegung „${m.label || m.id}“`); if (m.menu !== undefined && typeof m.menu !== 'boolean') add('Die Menüanzeige einer Bewegung muss ja oder nein sein.'); }
  at = '';
  for (const a of model.animations || []) if (a.menu !== undefined && typeof a.menu !== 'boolean') add('Die Menüanzeige einer Animation muss ja oder nein sein.');
  if (buttons.length > 100) add('Bitte höchstens 100 Animationsbuttons anlegen.');
  const buttonIds = new Set(), functions = [...(model.movements || []), ...(model.animations || [])];
  for (const [bi, b] of buttons.entries()) {
    at = `buttons.${bi}`;
    if (!ID.test(b.id) || buttonIds.has(b.id)) add('Jeder Animationsbutton benötigt eine eindeutige Kennung.');
    buttonIds.add(b.id);
    if (typeof b.label !== 'string' || !b.label.trim() || b.label.length > 160) add('Bitte jeden Animationsbutton kurz benennen.');
    if (!functions.some(m => m.id === b.animation)) add(`Button „${b.label || b.id}“: die verknüpfte Animation fehlt.`);
    target(b, `Button „${b.label || b.id}“`);
    if (b.position !== undefined && !vector(b.position, 100000)) add('Die Buttonposition benötigt drei gültige Millimeterwerte.');
    if (b.normal !== undefined && (!vector(b.normal, 1) || !b.normal.some(n => n !== 0))) add('Die Buttonrichtung benötigt einen gültigen Richtungsvektor.');
  }
  return out;
}
