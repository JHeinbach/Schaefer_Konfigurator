/* =====================================================================
   SCHÄFER Konfigurator – Konfigurations-Engine
   Läuft unverändert im Browser (Konfigurator) und auf dem Server (Neuberechnung bei jeder Anfrage –
   dem Browser wird nichts geglaubt). Nennt für nicht lieferbare Kombinationen den genauen Grund (tableReason).

   Begriffe (angelehnt an SAP-Variantenkonfiguration):
   • Produktdefinition  – alles, was ein Produkt ausmacht (Merkmale, Regeln, Artikel)
   • Merkmal            – eine Auswahl, z. B. „Breite“ (SAP: Merkmal)
   • Wert               – eine Möglichkeit, z. B. „1.055 mm“ (SAP: Merkmalswert)
   • Regel              – „Wenn … dann …“ (SAP: Beziehung / Vorbedingung / Auswahlbedingung)
   • Position           – eine Zeile der Stückliste mit Artikeltabelle (SAP: Material/Stücklistenposition)
   • Endproduktnummer   – eindeutige Nummer genau dieser Zusammenstellung
   ---------------------------------------------------------------------
   Inhalt
     1. Hilfsfunktionen (Merkmal, Wert, Voreinstellung, Platzhalter, sichere Rechnung)
     2. Bedingungen und lesbare Beschreibungen (describeRule)
     3. Artikeltabellen
     4. evaluate(): Regeln und Tabelle durchsetzen, Anpassungen mit Begründung
     5. tableReason(): genaue Begründung, welche Auswahl einen Wert blockiert
     6. Stückliste und Preise
     7. Nummern: Typenschlüssel, Endproduktnummer (Crockford-Base32 + Prüfzeichen), SHA-256
     8. Prüfung einer Produktdefinition (validateDefinition)
     9. Zusammenfassung für Anfragen (summarize)
   ===================================================================== */

/* ---------------------------------------------------------------------
   Hilfsfunktionen
   --------------------------------------------------------------------- */
/* Aufgerufen von: app/konfigurator/app.js (Auswertung bei jeder Auswahl), gemeinsam/auswahl.js, gemeinsam/paket.js (Prüfung),
   server/api.js, server/anfragen.js, server/produkte.js (Neuberechnung, Codes), app/admin/*.js (Vorschau, Prüfbericht).
   Darf deshalb nur reines JavaScript ohne Browser- oder Node-Bibliotheken nutzen. Das Datenformat (def) beschreibt docs/PRODUKTPAKET.md. */
const isNum = v => typeof v === 'number' && Number.isFinite(v);
// undefined/null → '', sonst Text
const str = v => (v === undefined || v === null) ? '' : String(v);
// Tiefe Kopie über JSON (nur für reine Daten)
const clone = o => JSON.parse(JSON.stringify(o));

// Merkmal zur Kennung oder null
export function charById(def, id) { return (def.characteristics || []).find(c => c.id === id) || null; }
// Wert eines Merkmals zur Wert-ID (als Text verglichen) oder null
export function valueOf(char, id) { return char && char.values ? char.values.find(v => String(v.id) === String(id)) || null : null; }

/** Startwert, wenn die Eingabe für ein Auswahl-Merkmal fehlt oder ungültig ist: zuerst „defaultWhen“ (Liste von
    { when: [Bedingungen auf die übrigen Eingaben], value }) – z. B. ältere Stände ohne neues Merkmal übernehmen –, sonst defaultOf() */
function defaultFor(char, input = {}) {
  for (const d of Array.isArray(char && char.defaultWhen) ? char.defaultWhen : []) {
    if (d && Array.isArray(d.when) && d.when.length && condsHold(d.when, input || {}) && valueOf(char, d.value)) return String(d.value);
  }
  return defaultOf(char);
}
/** Standardwert eines Merkmals (für Mengen eine Zahl, sonst die Wert-ID als Text) */
export function defaultOf(char) {
  if (!char) return '';
  if (char.type === 'quantity') return isNum(char.default) ? char.default : (isNum(char.min) ? char.min : 0);
  if (char.type === 'text') return str(char.default);
  const vs = char.values || [];
  if (char.default !== undefined && vs.some(v => String(v.id) === String(char.default))) return String(char.default);
  const flagged = vs.find(v => v.default);
  return flagged ? String(flagged.id) : (vs[0] ? String(vs[0].id) : '');
}
/** Wert, den ein ausgeblendetes Merkmal annimmt (z. B. „ohne“) */
function neutralOf(char) {
  if (!char) return '';
  if (char.neutral !== undefined && (char.type === 'quantity' || valueOf(char, char.neutral))) return char.type === 'quantity' ? Number(char.neutral) : String(char.neutral);
  return defaultOf(char);
}

/** Platzhalter auflösen: {breite} → Wert-ID, {farbe.sap} → Attribut des gewählten Werts, {farbe.name} → Anzeigename */
function renderTemplate(tpl, def, values) {
  if (tpl === undefined || tpl === null) return '';
  return String(tpl).replace(/\{([a-zA-Z0-9_\-]+)(?:\.([a-zA-Z0-9_\-]+))?\}/g, (m, cid, attr) => {
    const ch = charById(def, cid);
    const raw = values[cid];
    if (!ch) return '';
    if (!attr) return str(raw);
    if (ch.type === 'quantity' || ch.type === 'text') return attr === 'name' ? str(raw) : '';
    const v = valueOf(ch, raw);
    if (!v) return '';
    if (attr === 'name') return str(v.name ?? v.id);
    return str(v[attr] ?? (v.attrs ? v.attrs[attr] : ''));
  });
}

/** Sichere Rechnung ohne Codeausführung: Zahlen, + - * /, Klammern (z. B. „4 + 2“, „3 * (1 + 1)“). Ungültig → NaN */
// Rekursiver Abstieg: sum → prod → factor → num. Division durch 0 ergibt NaN, damit eine kaputte Menge nicht unendlich wird.
function calc(expr) {
  const s = String(expr).replace(/\s+/g, '').replace(/,/g, '.');
  let i = 0;
  const num = () => { const m = /^-?\d+(\.\d+)?/.exec(s.slice(i)); if (!m) return NaN; i += m[0].length; return Number(m[0]); };
  const factor = () => { if (s[i] === '(') { i++; const v = sum(); if (s[i] !== ')') return NaN; i++; return v; } if (s[i] === '-' && s[i + 1] === '(') { i++; return -factor(); } return num(); };
  const prod = () => { let v = factor(); while (s[i] === '*' || s[i] === '/') { const op = s[i++]; const r = factor(); v = op === '*' ? v * r : (r === 0 ? NaN : v / r); } return v; };
  // Summe aus Produkten (+, −); factor() ruft sie für Klammern wieder auf (rekursiver Abstieg)
  function sum() { let v = prod(); while (s[i] === '+' || s[i] === '-') { const op = s[i++]; const r = prod(); v = op === '+' ? v + r : v - r; } return v; }
  if (!s) return NaN;
  const v = sum();
  return i === s.length && Number.isFinite(v) ? v : NaN;
}
/** Menge einer Position: Zahl, Platzhalter „{merkmal}“ oder kleine Rechnung „{a} * 2“ */
function evalQty(q, def, values) {
  if (isNum(q)) return q;
  // Keine Angabe = 1 Stück; nicht rechenbar = 0 (Position entfällt dann in computeBom)
  if (q === undefined || q === null || q === '') return 1;
  const v = calc(renderTemplate(q, def, values));
  return Number.isFinite(v) ? v : 0;
}

/* ---------------------------------------------------------------------
   Bedingungen
   Eine Bedingung: { c: 'merkmal', in: [...] } | { c, notIn: [...] } | { c, min: n } | { c, max: n } | { c, filled: true }
   Eine Liste von Bedingungen gilt, wenn ALLE erfüllt sind („und“).
   --------------------------------------------------------------------- */
// true, wenn eine einzelne Bedingung auf die Werte zutrifft (Werte als Text verglichen, min/max als Zahl)
function condHolds(cond, values) {
  if (!cond || !cond.c) return true;
  const v = values[cond.c];
  if (Array.isArray(cond.in) && !cond.in.map(String).includes(String(v))) return false;
  if (Array.isArray(cond.notIn) && cond.notIn.map(String).includes(String(v))) return false;
  if (cond.min !== undefined && !(Number(v) >= Number(cond.min))) return false;
  if (cond.max !== undefined && !(Number(v) <= Number(cond.max))) return false;
  if (cond.filled === true && !str(v).trim()) return false;
  return true;
}
// Alle Bedingungen erfüllt (leere Liste = immer)
export function condsHold(conds, values) { return (conds || []).every(c => condHolds(c, values)); }

/** Lesbare Beschreibung einer Bedingung (für den Prüfbericht) */
export function describeCond(def, cond) {
  const ch = charById(def, cond.c); const n = ch ? ch.name : cond.c;
  const names = ids => ids.map(id => { const v = valueOf(ch, id); return '„' + (v ? v.name : id) + '“'; }).join(' oder ');
  if (cond.in) return `${n} ist ${names(cond.in)}`;
  if (cond.notIn) return `${n} ist nicht ${names(cond.notIn)}`;
  if (cond.min !== undefined && cond.max !== undefined) return `${n} zwischen ${cond.min} und ${cond.max}`;
  if (cond.min !== undefined) return `${n} mindestens ${cond.min}`;
  if (cond.max !== undefined) return `${n} höchstens ${cond.max}`;
  if (cond.filled) return `${n} ist ausgefüllt`;
  return n;
}
// Lesbare Beschreibung einer Wirkung („Breite: nur „400 mm““)
function describeEffect(def, eff) {
  const ch = charById(def, eff.c); const n = ch ? ch.name : eff.c;
  const names = ids => ids.map(id => { const v = valueOf(ch, id); return '„' + (v ? v.name : id) + '“'; }).join(', ');
  if (eff.only) return `${n}: nur ${names(eff.only)}`;
  if (eff.not) return `${n}: nicht ${names(eff.not)}`;
  if (eff.set !== undefined) { const v = valueOf(ch, eff.set); return `${n} wird „${v ? v.name : eff.set}“`; }
  if (eff.hide) return `${n} wird ausgeblendet`;
  if (eff.max !== undefined && eff.min !== undefined) return `${n}: ${eff.min} bis ${eff.max}`;
  if (eff.max !== undefined) return `${n}: höchstens ${eff.max}`;
  if (eff.min !== undefined) return `${n}: mindestens ${eff.min}`;
  return n;
}
// Ganze Regel als Satz („Wenn …, dann …“); Text, wenn die Regel keine eigene message hat
export function describeRule(def, rule) {
  const w = (rule.when || []).map(c => describeCond(def, c)).join(' und ');
  const t = effectsOf(rule).map(e => describeEffect(def, e)).join('; ');
  return (w ? `Wenn ${w}, dann ${t}` : `Immer: ${t}`);
}
// „then“ darf eine Wirkung oder eine Liste sein
const effectsOf = rule => Array.isArray(rule.then) ? rule.then : (rule.then ? [rule.then] : []);

/* ---------------------------------------------------------------------
   Artikeltabellen (Positionen)
   --------------------------------------------------------------------- */
// Passt eine Tabellenzeile zu den Werten? „*“, leer oder fehlend = beliebig; ignoreKey wird übersprungen
function rowMatches(row, values, ignoreKey) {
  const v = row.v || {};
  for (const k of Object.keys(v)) {
    if (k === ignoreKey) continue;
    const want = v[k];
    if (want === '*' || want === undefined || want === null || want === '') continue;
    const cur = String(values[k]);
    if (Array.isArray(want) ? !want.map(String).includes(cur) : String(want) !== cur) return false;
  }
  return true;
}
// Erlaubt die Zeile für Merkmal key den Wert val?
function rowAllows(row, key, val) {
  const want = (row.v || {})[key];
  if (want === '*' || want === undefined || want === null || want === '') return true;
  return Array.isArray(want) ? want.map(String).includes(String(val)) : String(want) === String(val);
}
// Erste passende Zeile einer Position oder null
function findRow(pos, values) { return (pos.rows || []).find(r => rowMatches(r, values)) || null; }
// Hauptposition (role 'main', der Grundartikel)
const mainPosition = def => (def.positions || []).find(p => p.role === 'main') || null;

/* ---------------------------------------------------------------------
   Auswertung
   evaluate(def, eingabe, { pinned: ['merkmal'], priceList: {sap: preis}, discount: 0.1 })
   → { values, state, adjustments, valid, problems, bom, numbers }
   --------------------------------------------------------------------- */
/* opts.pinned: Merkmale, die die Person gerade gewählt hat; sie bleiben, stattdessen weichen andere (breakCondition).
   opts.priceList: Preise je SAP-Nummer (gehen vor row.price). opts.discount: Rabatt als Anteil (0.1 = 10 %).
   Nebenwirkung: keine. Gleiche Eingabe → gleiches Ergebnis in Browser und Server. */
export function evaluate(def, input = {}, opts = {}) {
  const chars = def.characteristics || [];
  const pinned = new Set(opts.pinned || []);
  const values = {};
  for (const ch of chars) {
    let v = input[ch.id];
    if (ch.type === 'quantity') {
      v = (v === undefined || v === null || v === '' || !isFinite(Number(v))) ? defaultOf(ch) : Number(v);
      if (isNum(ch.min)) v = Math.max(ch.min, v);
      if (isNum(ch.max)) v = Math.min(ch.max, v);
      const step = isNum(ch.step) && ch.step > 0 ? ch.step : 1; v = Math.round(v / step) * step;
    } else if (ch.type === 'text') {
      // Freitext höchstens maxLength Zeichen (Standard 200, je Merkmal in produkt.json einstellbar)
      v = str(v ?? defaultOf(ch)).slice(0, ch.maxLength || 200);
    } else {
      v = (v !== undefined && valueOf(ch, v)) ? String(v) : defaultFor(ch, input);
    }
    values[ch.id] = v;
  }
  const original = { ...values };
  const adjustments = [];
  const rules = compileRules(def);
  let state = null;
  // Merkmale, die in Regelbedingungen vorkommen („treibende“ Merkmale), sollen bei Tabellenkonflikten möglichst stehen bleiben
  const drivers = new Set();
  for (const r of rules) for (const c of (r.when || r._show || [])) drivers.add(c.c);
  // Fixpunkt-Iteration: 1. Regeln (inkl. Ausblenden) durchsetzen, 2. Artikeltabelle (nächstgelegene lieferbare Zeile)
  // Höchstens 16 Durchgänge: reicht für Ketten von Regeln, die sich gegenseitig auslösen. Endet die Schleife ohne Ruhe, gilt der letzte
  // Stand; validateDefinition() deckt solche Kreisläufe meist auf. Mehr Durchgänge kosten bei jeder Auswahl Rechenzeit.
  for (let pass = 0; pass < 16; pass++) {
    state = computeState(def, rules, values);
    let changed = false;
    for (const ch of chars) {
      const st = state[ch.id];
      const cur = values[ch.id];
      let next = cur;
      if (st.hidden) {
        const n = neutralOf(ch);
        if (String(cur) !== String(n) && st.allowedHas(n)) next = n;
      } else {
        const rule = st.set !== undefined && String(st.set) !== String(cur) ? (ruleFor(st, cur) || st.bySet || true) : (!st.allowedHas(cur) ? ruleFor(st, cur) : null);
        if (rule) {
          if (pinned.has(ch.id)) {
            // Die Auswahl der Person hat Vorrang: stattdessen die auslösende Bedingung lösen
            const fixed = breakCondition(def, rules, values, ch.id, cur, pinned, state);
            if (fixed) { adjustments.push(fixed.adj); values[fixed.adj.c] = fixed.adj.to; changed = true; continue; }
          }
          next = st.set !== undefined ? st.set : pickAllowed(ch, st, cur);
        }
        // nur durch die Artikeltabelle ausgeschlossen → wird unten über die nächstgelegene Tabellenzeile gelöst
      }
      if (ch.type === 'quantity' && !st.hidden) {
        if (isNum(st.max) && next > st.max) next = st.max;
        if (isNum(st.min) && next < st.min) next = st.min;
      }
      if (String(next) !== String(cur)) {
        adjustments.push({ c: ch.id, from: cur, to: next, reason: st.hidden ? (st.reasonFor(cur) || 'entfällt (ausgeblendet)') : st.reasonFor(cur), hidden: !!st.hidden });
        values[ch.id] = next; changed = true;
      }
    }
    if (changed) continue;
    // Artikeltabelle der Hauptposition: gültige Kombination sicherstellen (nächstgelegene Zeile)
    const tableAdj = fixMainTable(def, values, pinned, state, drivers);
    if (tableAdj.length) { adjustments.push(...tableAdj); continue; }
    break;
  }
  state = computeState(def, rules, values);
  const bom = computeBom(def, values, state, opts);
  const problems = [];
  if (bom.mainMissing) problems.push({ level: 'fehler', message: 'Für diese Kombination ist kein Grundartikel hinterlegt.' });
  const numbers = computeNumbers(def, values, state, bom);
  // Zusammenfassen: mehrfach angepasste Merkmale nur einmal melden (erster Ausgangswert → letzter Wert)
  const adjMap = new Map();
  for (const a of adjustments) { const prev = adjMap.get(a.c); adjMap.set(a.c, prev ? { ...a, from: prev.from } : a); }
  const adj = [...adjMap.values()].filter(a => String(a.from) !== String(a.to) && String(original[a.c]) !== String(values[a.c]));
  return { values, state: publicState(state), adjustments: adj, valid: !problems.some(p => p.level === 'fehler'), problems, bom, numbers };
}

// Aktive Regeln (enabled !== false) plus eine Ausblende-Regel je Merkmal mit showIf
function compileRules(def) {
  const out = [];
  for (const r of def.rules || []) if (r && r.enabled !== false) out.push(r);
  // Kurzform am Merkmal: showIf = Bedingungen, unter denen das Merkmal sichtbar ist
  for (const ch of def.characteristics || []) {
    if (Array.isArray(ch.showIf) && ch.showIf.length) out.push({ id: '_show_' + ch.id, _show: ch.showIf, then: { c: ch.id, hide: true }, message: ch.showIfMessage || '' });
  }
  return out;
}
// Gilt die Regel für die jetzigen Werte?
function ruleActive(rule, values) {
  if (rule._show) return !condsHold(rule._show, values);   // ausblenden, wenn Sichtbarkeitsbedingung NICHT erfüllt
  return condsHold(rule.when, values);
}

/* Zustand je Merkmal aus Regeln und Artikeltabelle: allowed (erlaubte Wert-IDs, bei Mengen null), reasons (Begründung je
   gesperrtem Wert), hidden, set (erzwungener Wert), min/max (Mengen), by… (auslösende Regel). Nebenwirkung: keine. */
function computeState(def, rules, values) {
  const state = {};
  for (const ch of def.characteristics || []) {
    const all = ch.type === 'choice' || !ch.type ? (ch.values || []).map(v => String(v.id)) : null;
    state[ch.id] = { allowed: all ? new Set(all) : null, reasons: {}, hidden: false, set: undefined, min: ch.type === 'quantity' ? ch.min : undefined, max: ch.type === 'quantity' ? ch.max : undefined, by: {} };
  }
  for (const rule of rules) {
    if (!ruleActive(rule, values)) continue;
    for (const eff of effectsOf(rule)) {
      const st = state[eff.c]; if (!st) continue;
      const msg = rule.message || describeRule(def, rule);
      if (eff.hide) { st.hidden = true; continue; }
      if (st.allowed) {
        if (Array.isArray(eff.only)) { const keep = new Set(eff.only.map(String)); for (const v of [...st.allowed]) if (!keep.has(v)) { st.allowed.delete(v); st.reasons[v] = st.reasons[v] || msg; st.by[v] = st.by[v] || rule; } }
        if (Array.isArray(eff.not)) for (const v0 of eff.not) { const v = String(v0); if (st.allowed.has(v)) { st.allowed.delete(v); st.reasons[v] = st.reasons[v] || msg; st.by[v] = st.by[v] || rule; } }
        if (eff.set !== undefined) { const s = String(eff.set); for (const v of [...st.allowed]) if (v !== s) { st.allowed.delete(v); st.reasons[v] = st.reasons[v] || msg; st.by[v] = st.by[v] || rule; } if (st.allowed.has(s)) st.set = s; st.locked = msg; }
      } else {
        if (eff.max !== undefined) { st.max = Math.min(isNum(st.max) ? st.max : Infinity, Number(eff.max)); st.reasons.max = msg; st.byMax = rule; }
        if (eff.min !== undefined) { st.min = Math.max(isNum(st.min) ? st.min : -Infinity, Number(eff.min)); st.reasons.min = msg; st.byMin = rule; }
        if (eff.set !== undefined) { st.set = Number(eff.set); st.locked = msg; st.bySet = rule; }
      }
    }
  }
  // Artikeltabelle: nur Werte, zu denen es (mit den übrigen Merkmalen) einen Grundartikel gibt
  const main = mainPosition(def);
  if (main && main.restrict !== false && condsHold(main.when, values)) {
    for (const k of main.keys || []) {
      const st = state[k]; if (!st || !st.allowed) continue;
      const rows = (main.rows || []).filter(r => rowMatches(r, values, k));
      for (const v of [...st.allowed]) {
        if (!rows.some(r => rowAllows(r, k, v))) { st.allowed.delete(v); st.reasons[v] = st.reasons[v] || main.missingMessage || tableReason(def, main, values, k, v); st.tableOnly = true; }
      }
    }
  }
  for (const id of Object.keys(state)) {
    const st = state[id];
    st.allowedHas = v => st.allowed ? st.allowed.has(String(v)) : (!isNum(st.max) || Number(v) <= st.max) && (!isNum(st.min) || Number(v) >= st.min);
    st.reasonFor = v => st.reasons[String(v)] || (st.allowed ? '' : (isNum(st.max) && Number(v) > st.max ? st.reasons.max : isNum(st.min) && Number(v) < st.min ? st.reasons.min : ''));
  }
  return state;
}

/** Begründung, warum ein Wert laut Artikeltabelle nicht lieferbar ist: nennt die Auswahl, die ihn blockiert.
    Beispiel: „400 mm“ gibt es nicht zusammen mit Anzahl Abteile „4“. */
function tableReason(def, main, values, key, val) {
  const ch = charById(def, key), vName = '„' + nameOf(ch, val) + '“';
  const candidates = (main.rows || []).filter(r => rowAllows(r, key, val));
  if (!candidates.length) return `${vName} ist derzeit nicht im Lieferprogramm.`;
  let best = null;
  for (const r of candidates) {
    const blocking = (main.keys || []).filter(k => k !== key && !rowAllows(r, k, values[k]));
    if (!best || blocking.length < best.length) best = blocking;
  }
  if (!best.length) return `${vName} ist derzeit nicht im Lieferprogramm.`;
  const parts = best.slice(0, 3).map(k => { const c = charById(def, k); return `${c ? c.name : k} „${nameOf(c, values[k])}“`; });
  return `${vName} gibt es laut Lieferprogramm nicht zusammen mit ${parts.join(' und ')}.`;
}

// Ersatzwert, wenn der jetzige gesperrt ist: Voreinstellung, sonst der in der Liste nächstgelegene erlaubte Wert
function pickAllowed(ch, st, cur) {
  if (ch.type === 'quantity') {
    let v = Number(cur);
    if (isNum(st.max) && v > st.max) v = st.max;
    if (isNum(st.min) && v < st.min) v = st.min;
    return v;
  }
  const vals = (ch.values || []).map(v => String(v.id)).filter(v => st.allowed.has(v));
  if (!vals.length) return cur;   // keine Alternative – Konflikt bleibt sichtbar
  const d = defaultOf(ch);
  if (vals.includes(d)) return d;
  // nächstgelegener Wert in der Reihenfolge der Liste (z. B. nächste Breite)
  const order = (ch.values || []).map(v => String(v.id)); const i = order.indexOf(String(cur));
  let best = vals[0], bd = Infinity;
  for (const v of vals) { const dd = Math.abs(order.indexOf(v) - i); if (dd < bd) { bd = dd; best = v; } }
  return best;
}

/** Fester Wert (von der Person gewählt) verletzt eine Regel → eine Bedingung dieser Regel durch Ändern eines anderen Merkmals aufheben */
// Die Regel, die den Wert cur sperrt oder erzwingt (für Begründung und breakCondition), sonst null
function ruleFor(st, cur) {
  if (st.by[String(cur)]) return st.by[String(cur)];
  if (st.allowed) return null;
  if (st.bySet && Number(cur) !== Number(st.set)) return st.bySet;
  if (isNum(st.max) && Number(cur) > st.max) return st.byMax || null;
  if (isNum(st.min) && Number(cur) < st.min) return st.byMin || null;
  return null;
}
// Ändert das erste nicht festgehaltene Merkmal in der Bedingung der sperrenden Regel so, dass die Regel nicht mehr greift
function breakCondition(def, rules, values, cid, cur, pinned, state) {
  const rule = ruleFor(state[cid], cur);
  if (!rule || rule._show) return null;
  for (const cond of rule.when || []) {
    if (pinned.has(cond.c)) continue;
    const ch = charById(def, cond.c); if (!ch || ch.type === 'quantity' || ch.type === 'text') continue;
    const st = state[cond.c];
    const candidates = (ch.values || []).map(v => String(v.id)).filter(v => !condHolds(cond, { ...values, [cond.c]: v }) && (!st.allowed || st.allowed.has(v)));
    if (!candidates.length) continue;
    const d = defaultOf(ch);
    const to = candidates.includes(d) ? d : candidates[0];
    return { adj: { c: cond.c, from: values[cond.c], to, reason: rule.message || describeRule(def, rule) } };
  }
  return null;
}

/** Hauptartikel-Tabelle: passt die Kombination nicht, die nächstgelegene gültige Zeile wählen (feste Werte bleiben) */
/* Bewertung je Zeile: jedes abweichende Merkmal kostet 10, ein Merkmal aus Regelbedingungen 100 (soll stehen bleiben),
   ein ausgeblendetes 5 mehr; dazu der Abstand in der Werteliste / 100 als Feinsortierung. Festgehaltene Merkmale dürfen nicht abweichen.
   Die Gewichte sind Rangfolgen, keine Mengen: nur ihr Verhältnis zählt. */
function fixMainTable(def, values, pinned, state, drivers = new Set()) {
  const main = mainPosition(def);
  if (!main || main.restrict === false || !condsHold(main.when, values) || !(main.rows || []).length) return [];
  if (findRow(main, values)) return [];
  const keys = main.keys || [];
  let best = null, bestScore = Infinity;
  for (const row of main.rows) {
    let score = 0, ok = true;
    for (const k of keys) {
      if (rowAllows(row, k, values[k])) continue;
      if (pinned.has(k)) { ok = false; break; }
      const ch = charById(def, k); const order = ch && ch.values ? ch.values.map(v => String(v.id)) : [];
      const want = (row.v || {})[k]; const target = Array.isArray(want) ? want[0] : want;
      score += (drivers.has(k) ? 100 : 10) + Math.abs(order.indexOf(String(target)) - order.indexOf(String(values[k]))) / 100;
      if (state[k] && state[k].hidden) score += 5;
    }
    if (ok && score < bestScore) { best = row; bestScore = score; }
  }
  if (!best) return [];
  const adj = [];
  for (const k of keys) {
    if (rowAllows(best, k, values[k])) continue;
    const want = best.v[k]; const to = String(Array.isArray(want) ? want[0] : want);
    const chk = charById(def, k);
    adj.push({ c: k, from: values[k], to, reason: main.missingMessage || `Mit der übrigen Auswahl ist „${nameOf(chk, values[k])}“ nicht lieferbar – nächstliegende lieferbare Ausführung gewählt.` });
    values[k] = to;
  }
  return adj;
}

// Zustand ohne Funktionen und Regelobjekte (für Oberfläche und JSON)
function publicState(state) {
  const out = {};
  for (const [id, st] of Object.entries(state)) {
    out[id] = { hidden: st.hidden, locked: st.locked || '', allowed: st.allowed ? [...st.allowed] : null, reasons: { ...st.reasons }, min: st.min, max: st.max };
  }
  return out;
}

/* ---------------------------------------------------------------------
   Stückliste und Preise
   --------------------------------------------------------------------- */
/* Geld rechnet die Engine in ganzen Cent (keine Gleitkomma-Rundungsfehler). Rabatt und MwSt.
   als Basispunkte (1 % = 100). Rundung kaufmännisch: Nettoeinzelpreis = round(Liste × (10000 − Rabatt) / 10000).
   Preise bleiben auf dem Server; im Browser sind sie leer („auf Anfrage“). */
// Euro → Cent (gerundet). toBasisPoints: Anteil → Basispunkte (0,19 → 1900)
const toCents = v => Math.round(Number(v) * 100);
// Anteil → Basispunkte (0,19 → 1900)
const toBasisPoints = fraction => Math.round(Number(fraction || 0) * 10000);
/** cents × (10000 − bp) / 10000, kaufmännisch gerundet, exakt mit Ganzzahlen (negative bp = Aufschlag, z. B. MwSt.) */
function applyBasisPoints(cents, bp) { const n = cents * (10000 - bp); return n >= 0 ? Math.floor((n + 5000) / 10000) : -Math.floor((-n + 5000) / 10000); }

/* Stückliste: je Position mit erfüllter Bedingung und Menge > 0 eine Zeile (Artikelnummer, Text, Menge, Preise in Cent).
   Fehlt bei der Hauptposition die Zeile, ist mainMissing true (Kombination nicht lieferbar). */
function computeBom(def, values, state, opts = {}) {
  const lines = [];
  let mainMissing = false;
  const priceList = opts.priceList || {};
  const discountBp = toBasisPoints(opts.discount);
  for (const pos of def.positions || []) {
    if (!condsHold(pos.when, values)) continue;
    const qty = evalQty(pos.qty, def, values);
    if (!(qty > 0)) continue;
    const row = (pos.rows && pos.rows.length) ? findRow(pos, values) : (pos.sap || pos.text ? pos : null);
    if (!row) {
      if (pos.role === 'main') mainMissing = true;
      if (pos.missing === 'ignore') continue;
      lines.push({ pos: pos.id, role: pos.role || 'option', group: pos.group || (pos.role === 'main' ? 'Grundartikel' : 'Ausstattung'), sap: '', shop: '', text: renderTemplate(pos.name || pos.id, def, values), qty,
        unit: null, total: null, listUnit: null, listUnitCents: null, unitCents: null, totalCents: null, missing: true });
      continue;
    }
    const sap = renderTemplate(row.sap ?? pos.sap ?? '', def, values);
    const shop = renderTemplate(row.shop ?? pos.shop ?? '', def, values);
    const text = renderTemplate(row.text ?? pos.text ?? pos.name ?? '', def, values);
    const list = (sap && priceList[sap] !== undefined) ? priceList[sap] : (isNum(row.price) ? row.price : null);
    const listUnitCents = list === null || !Number.isFinite(Number(list)) ? null : toCents(list);
    const unitCents = listUnitCents === null ? null : applyBasisPoints(listUnitCents, discountBp);
    const totalCents = unitCents === null ? null : Math.round(unitCents * qty);
    lines.push({ pos: pos.id, role: pos.role || 'option', group: pos.group || (pos.role === 'main' ? 'Grundartikel' : 'Ausstattung'), sap, shop, text, qty,
      unit: unitCents === null ? null : unitCents / 100, total: totalCents === null ? null : totalCents / 100,
      listUnit: listUnitCents === null ? null : listUnitCents / 100, listUnitCents, unitCents, totalCents,
      weight: isNum(row.weight) ? row.weight : null, variant: row.v || null });
  }
  const priced = lines.filter(l => l.totalCents !== null);
  const netCents = priced.reduce((s, l) => s + (l.totalCents || 0), 0);
  const complete = lines.length > 0 && priced.length === lines.length;
  // MwSt. als Anteil, Standard 0,19 (19 %); je Produkt über pricing.vat in produkt.json
  const vat = isNum(def.pricing && def.pricing.vat) ? def.pricing.vat : 0.19;
  const grossCents = applyBasisPoints(netCents, -toBasisPoints(vat));
  return { lines, net: netCents / 100, netCents, complete, gross: grossCents / 100, grossCents, vat, currency: (def.pricing && def.pricing.currency) || 'EUR', mainMissing, discount: opts.discount || 0 };
}

/**
 * Angebotszahlen für eine Menge:
 * Positionsmenge = Menge je Einheit × Stückzahl, Zeilensumme = Nettoeinzelpreis × Positionsmenge,
 * Listenpreis-, Rabatt-, Netto- und Bruttosumme über alle Positionen; Brutto = round(Netto × (1 + MwSt.)).
 * Unvollständig (Preis auf Anfrage oder kein Artikel) → Summen null.
 */
export function bomTotals(bom, quantity = 1) {
  // Stückzahl 1–9999 (die Anfrage begrenzt selbst auf 999). Positionsnummern in Zehnerschritten wie in SAP.
  const q = Math.max(1, Math.min(9999, Math.round(Number(quantity) || 1)));
  const lines = bom.lines.map((l, i) => {
    const qty = Math.round(l.qty * q);
    return { ...l, position: (i + 1) * 10, qtyPerUnit: l.qty, qtyTotal: qty,
      lineListCents: l.listUnitCents === null ? null : l.listUnitCents * qty,
      lineTotalCents: l.unitCents === null ? null : l.unitCents * qty };
  });
  const complete = bom.complete && lines.every(l => l.lineTotalCents !== null && !l.missing);
  const listCents = complete ? lines.reduce((s, l) => s + l.lineListCents, 0) : null;
  const netCents = complete ? lines.reduce((s, l) => s + l.lineTotalCents, 0) : null;
  const grossCents = netCents === null ? null : applyBasisPoints(netCents, -toBasisPoints(bom.vat));
  return { quantity: q, lines, complete, listCents, discountCents: complete ? listCents - netCents : null, netCents,
    vatCents: grossCents === null ? null : grossCents - netCents, grossCents, vat: bom.vat, discount: bom.discount, currency: bom.currency };
}

/* ---------------------------------------------------------------------
   Nummern: Typenschlüssel, Basisartikel, Endproduktnummer
   --------------------------------------------------------------------- */
/** Merkmale, die in die Konfigurationsnummer eingehen (sichtbar, nicht nur Darstellung, Freitext nur auf Wunsch) */
// Nach Kennung sortiert, damit die Reihenfolge in produkt.json den Code nicht verändert
function numberChars(def, state) {
  return [...(def.characteristics || [])].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    .filter(ch => !(state && state[ch.id] && state[ch.id].hidden) && !(ch.type === 'text' && !ch.affectsNumber) && ch.affectsNumber !== false && !ch.scene);
}
// Eindeutiger Text der Auswahl, z. B. „kl26|abteile=3;breite=400“; Grundlage von Code und Datenbankschlüssel (nummern.kanonisch)
function canonicalString(def, values, state) {
  return (def.id || 'produkt') + '|' + numberChars(def, state).map(ch => ch.id + '=' + str(values[ch.id])).join(';');
}
/* Katalogartikel nur, wenn die Artikelzeile die Auswahl eindeutig festlegt: Jedes nummernwirksame Merkmal mit mehr als
   einem Wert steht mit genau einem Wert in der Zeile. Passt eine Zeile auf mehrere Ausführungen (z. B. ein einziger
   Grundartikel für alle Breiten und Farben), bekommt jede Ausführung ihre eigene Konfigurationsnummer. */
function rowFixesSelection(def, values, state) {
  const pos = mainPosition(def), row = pos ? findRow(pos, values) : null;
  if (!row) return false;
  const v = row.v || {};
  const fixed = k => { const w = v[k]; return w !== undefined && w !== null && w !== '' && w !== '*' && (!Array.isArray(w) || w.length === 1); };
  return numberChars(def, state).every(ch => fixed(ch.id) || (ch.type === 'choice' || !ch.type ? (ch.values || []).length <= 1 : false));
}
/* Rückgabe: canonical, base (Artikelnummer des Grundartikels), typeKey, endNumber (Katalognummer oder Konfigurationscode),
   configuredNumber (immer der Code), isCatalogItem. Code: <Präfix bis 6 Zeichen>-<8 Zeichen>-<Prüfzeichen>.
   Achtung: Änderungen hier ändern alle Codes; gespeicherte Codes in der Tabelle nummern blieben dann ohne Gegenstück. */
function computeNumbers(def, values, state, bom) {
  const canonical = canonicalString(def, values, state);
  const main = bom.lines.find(l => l.role === 'main') || null;
  const base = main ? (main.sap || main.shop || '') : '';
  const prefix = ((def.numbering && def.numbering.prefix) || def.id || 'P').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'P';
  const onlyMain = bom.lines.length === 1 && main && main.qty === 1 && !bom.lines[0].missing && rowFixesSelection(def, values, state);
  const h = sha256Bytes(canonical);
  // 40 Bit → 8 Zeichen Crockford-Base32 + Prüfzeichen (Damm-Verfahren, nur Buchstaben/Ziffern – SAP- und telefontauglich)
  let n = 0n; for (let i = 0; i < 5; i++) n = (n << 8n) | BigInt(h[i]);
  const body = toBase32(n, 8);
  const check = checkChar(body);
  const configured = `${prefix}-${body}-${check}`;
  const typeKey = buildTypeKey(def, values, state, base);
  return { canonical, base, typeKey, endNumber: onlyMain && base ? base : configured, configuredNumber: configured, isCatalogItem: !!(onlyMain && base) };
}
/** Längere Nummer für den seltenen Fall, dass zwei Auswahlen denselben Code ergeben (siehe nummerFuer() in server/produkte.js).
    Katalog-Materialnummern bleiben davon unberührt eigene Felder der Stückliste. */
// bytes: Länge des Hash-Anteils in Byte (Vielfaches von 5, damit bytes·8/5 Zeichen ganzzahlig sind)
export function extendedNumber(prefix, canonical, bytes = 10) {
  const hash = sha256Bytes(canonical); let number = 0n;
  for (let i=0;i<bytes;i++) number = (number << 8n) | BigInt(hash[i]);
  const body = toBase32(number, bytes * 8 / 5);
  return `${prefix}-${body}-${checkChar(body)}`;
}
// Typenschlüssel: freie Vorlage numbering.typeKey oder die Codes aus typeKeyParts() mit Leerzeichen
function buildTypeKey(def, values, state, base) {
  const tpl = def.numbering && def.numbering.typeKey;
  if (tpl) return renderTemplate(tpl, def, values).replace(/\s+/g, ' ').trim();
  return typeKeyParts(def, values, state).map(p => p.code).join(' ').trim();
}
/**
 * Typenschlüssel Stelle für Stelle (SAP-Typenbezeichnung, z. B. „KS 2A 300 SO ZY K7035 T7035“):
 * je Stelle Code, Merkmal, gewählter Wert und alle möglichen Codes an dieser Stelle.
 * Leere Codes (z. B. „ohne“) erscheinen nicht im Schlüssel, bleiben aber als Möglichkeit sichtbar.
 * Bei freier Vorlage (numbering.typeKey) gibt es keine Stellen → leere Liste.
 */
function typeKeyParts(def, values, state) {
  if (def.numbering && def.numbering.typeKey) return [];
  const prefix = def.numbering && def.numbering.typeKeyPrefix !== undefined ? def.numbering.typeKeyPrefix : ((def.numbering && def.numbering.prefix) || def.id || '').toUpperCase();
  /** @type {{ id: string, code: string, label: string, value: string, options: { code: string, name: string }[] }[]} */
  const parts = prefix ? [{ id: '', code: String(prefix), label: 'Produkt', value: def.name || '', options: [] }] : [];
  const order = (def.numbering && def.numbering.typeKeyOrder) || [];
  const chs = [...(def.characteristics || [])].sort((a, b) => (order.includes(a.id) ? order.indexOf(a.id) : 999) - (order.includes(b.id) ? order.indexOf(b.id) : 999));
  const codeOf = v => v.code !== undefined && v.code !== null ? String(v.code) : String(v.id);
  for (const ch of chs) {
    if (state && state[ch.id] && state[ch.id].hidden) continue;
    if (ch.type === 'text' || ch.scene || ch.affectsNumber === false) continue;
    const val = values[ch.id], label = ch.name || ch.id;
    if (ch.type === 'quantity') {
      const k = ch.code || ch.id.slice(0, 3).toUpperCase();
      if (Number(val) !== Number(defaultOf(ch)) && Number(val)) parts.push({ id: ch.id, code: k + val, label, value: String(val), options: [{ code: `${k}1 … ${k}n`, name: 'Anzahl' }] });
      continue;
    }
    const v = valueOf(ch, val); if (!v) continue;
    if (v.code === '' || v.code === null) continue;
    parts.push({ id: ch.id, code: codeOf(v), label, value: v.name || String(v.id),
      options: (ch.values || []).map(o => ({ code: o.code === '' || o.code === null ? '' : codeOf(o), name: o.name || String(o.id) })) });
  }
  return parts;
}

/* Crockford-Base32 (ohne I, L, O, U – am Telefon eindeutig) */
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
// Die unteren len·5 Bit von n als Crockford-Base32, vorne mit 0 aufgefüllt
function toBase32(n, len) { let s = ''; for (let i = 0; i < len; i++) { s = B32[Number(n & 31n)] + s; n >>= 5n; } return s; }
/** Prüfzeichen nach dem Damm-Verfahren über GF(32): x∘y = 2·x ⊕ y ist eine total antisymmetrische Quasigruppe
    → jeder einzelne Tippfehler und jeder Zahlendreher benachbarter Zeichen wird erkannt; Ergebnis nur Buchstaben/Ziffern. */
const gfMul2 = v => ((v << 1) ^ (v & 16 ? 0x25 : 0)) & 31; // Multiplikation mit x modulo x⁵ + x² + 1
// Prüfzeichen über alle Zeichen des Rumpfs
function checkChar(body) { let x = 0; for (const ch of body) x = gfMul2(x) ^ B32.indexOf(ch); return B32[gfMul2(x)]; }

/* SHA-256 (synchron, für Browser und Server identisch) */
const K256 = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
// SHA-256 eines Textes (UTF-8) als 32 Bytes. Eigene Umsetzung, weil crypto.subtle im Browser nur asynchron ist.
function sha256Bytes(text) {
  const msg = new TextEncoder().encode(text);
  const l = msg.length, bitLen = l * 8;
  const withPad = ((l + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(withPad); buf.set(msg); buf[l] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(withPad - 4, bitLen >>> 0); dv.setUint32(withPad - 8, Math.floor(bitLen / 2 ** 32));
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const W = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < withPad; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) { const s0 = rotr(W[i-15], 7) ^ rotr(W[i-15], 18) ^ (W[i-15] >>> 3), s1 = rotr(W[i-2], 17) ^ rotr(W[i-2], 19) ^ (W[i-2] >>> 10); W[i] = (W[i-16] + s0 + W[i-7] + s1) >>> 0; }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K256[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0; H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  const out = new Uint8Array(32); const ov = new DataView(out.buffer); H.forEach((x, i) => ov.setUint32(i * 4, x)); return out;
}
// Anzeigename eines Werts (Mengen mit Einheit)
export function nameOf(ch, v) {
  if (!ch) return str(v);
  if (ch.type === 'quantity') return `${v}${ch.unit ? ' ' + ch.unit : ''}`;
  if (ch.type === 'text') return str(v);
  const vv = valueOf(ch, v); return vv ? str(vv.name ?? vv.id) : str(v);
}

/* ---------------------------------------------------------------------
   Prüfung einer Produktdefinition („Prüfen vor dem Livegang“)
   Ergebnis: Liste { level: 'fehler'|'warnung'|'hinweis', area, message }
   --------------------------------------------------------------------- */
// opts.catalogBase: Katalogartikel ohne Merkmale erlauben; opts.priceList: wie bei evaluate(). Nebenwirkung: keine (rechnet nur).
export function validateDefinition(def, opts = {}) {
  const out = [];
  const add = (level, area, message, ref) => out.push({ level, area, message, ref });
  if (!def || typeof def !== 'object') return [{ level: 'fehler', area: 'Grunddaten', message: 'Keine Produktdefinition vorhanden.' }];
  if (!def.id || !/^[a-z0-9][a-z0-9\-]{1,40}$/.test(def.id)) add('fehler', 'Grunddaten', 'Die Kurzbezeichnung (ID) fehlt oder enthält ungültige Zeichen (erlaubt: a–z, 0–9, Bindestrich).');
  if (!def.name || !String(def.name).trim()) add('fehler', 'Grunddaten', 'Der Produktname fehlt.');
  if (!def.description) add('hinweis', 'Grunddaten', 'Eine kurze Beschreibung hilft Kundinnen und Kunden bei der Auswahl.');
  if (def.externalUrl) { if (!/^(\/|https:\/\/)/.test(def.externalUrl)) add('fehler', 'Grunddaten', 'Die Adresse des externen Konfigurators muss mit / oder https:// beginnen.'); return out; }
  const chars = def.characteristics || [];
  if (!chars.length && !opts.catalogBase) add('fehler', 'Auswahlmöglichkeiten', 'Es ist noch keine Auswahlmöglichkeit (Merkmal) angelegt.');
  const ids = new Set();
  const groups = new Set((def.groups || []).map(g => g.id));
  for (const ch of chars) {
    if (!ch.id) { add('fehler', 'Auswahlmöglichkeiten', `Ein Merkmal hat keine Kurzbezeichnung („${ch.name || '?'}“).`); continue; }
    if (ids.has(ch.id)) add('fehler', 'Auswahlmöglichkeiten', `Die Kurzbezeichnung „${ch.id}“ ist doppelt vergeben.`, ch.id);
    ids.add(ch.id);
    if (!ch.name) add('warnung', 'Auswahlmöglichkeiten', `Das Merkmal „${ch.id}“ hat keinen Anzeigenamen.`, ch.id);
    if (ch.group && groups.size && !groups.has(ch.group)) add('warnung', 'Auswahlmöglichkeiten', `„${ch.name}“ ist der unbekannten Kategorie „${ch.group}“ zugeordnet.`, ch.id);
    if ((ch.type || 'choice') === 'choice') {
      const vs = ch.values || [];
      if (!vs.length) add('fehler', 'Auswahlmöglichkeiten', `„${ch.name || ch.id}“ hat keine Werte zur Auswahl.`, ch.id);
      const vids = new Set();
      for (const v of vs) {
        if (v.id === undefined || v.id === '') add('fehler', 'Auswahlmöglichkeiten', `Ein Wert von „${ch.name}“ hat keine Kurzbezeichnung.`, ch.id);
        if (vids.has(String(v.id))) add('fehler', 'Auswahlmöglichkeiten', `Der Wert „${v.id}“ ist bei „${ch.name}“ doppelt.`, ch.id);
        vids.add(String(v.id));
        if (!v.name) add('warnung', 'Auswahlmöglichkeiten', `Der Wert „${v.id}“ bei „${ch.name}“ hat keinen Anzeigenamen.`, ch.id);
      }
      if (ch.default !== undefined && ch.default !== '' && !vids.has(String(ch.default))) add('fehler', 'Auswahlmöglichkeiten', `Die Voreinstellung von „${ch.name}“ („${ch.default}“) ist kein vorhandener Wert.`, ch.id);
    }
    if (ch.type === 'quantity' && isNum(ch.min) && isNum(ch.max) && ch.min > ch.max) add('fehler', 'Auswahlmöglichkeiten', `Bei „${ch.name}“ ist das Minimum größer als das Maximum.`, ch.id);
  }
  const checkCond = (c, where) => {
    const ch = charById(def, c.c);
    if (!ch) { add('fehler', 'Regeln', `${where}: unbekanntes Merkmal „${c.c}“.`); return; }
    for (const list of [c.in, c.notIn, c.only, c.not]) if (Array.isArray(list)) for (const v of list) if (ch.type !== 'quantity' && ch.type !== 'text' && !valueOf(ch, v)) add('fehler', 'Regeln', `${where}: „${ch.name}“ hat keinen Wert „${v}“.`);
    if (c.set !== undefined && ch.type !== 'quantity' && !valueOf(ch, c.set)) add('fehler', 'Regeln', `${where}: „${ch.name}“ hat keinen Wert „${c.set}“.`);
  };
  (def.rules || []).forEach((r, i) => {
    const where = `Regel ${i + 1}${r.message ? ' („' + r.message.slice(0, 50) + '“)' : ''}`;
    (r.when || []).forEach(c => checkCond(c, where));
    const effs = effectsOf(r);
    if (!effs.length) add('fehler', 'Regeln', `${where}: Es fehlt, was passieren soll („dann …“).`);
    effs.forEach(e => checkCond(e, where));
    if (!r.message) add('hinweis', 'Regeln', `${where}: Eine kurze Begründung wird Kundinnen und Kunden angezeigt – bitte ergänzen.`);
    for (const c of r.when || []) for (const e of effs) if (c.c === e.c) add('warnung', 'Regeln', `${where}: Bedingung und Wirkung betreffen dasselbe Merkmal „${e.c}“.`);
  });
  const positions = def.positions || [];
  const mains = positions.filter(p => p.role === 'main');
  if (!mains.length && !opts.catalogBase) add('fehler', 'Artikelnummern & Preise', 'Es ist kein Grundartikel (Hauptposition) angelegt.');
  if (mains.length > 1) add('fehler', 'Artikelnummern & Preise', 'Es darf nur einen Grundartikel geben.');
  for (const p of positions) {
    const pn = p.name || p.id;
    (p.keys || []).forEach(k => { if (!charById(def, k)) add('fehler', 'Artikelnummern & Preise', `„${pn}“: Spalte „${k}“ ist kein Merkmal.`); });
    (p.when || []).forEach(c => checkCond(c, `„${pn}“ (Bedingung)`));
    let noPrice = 0, noSap = 0, onlyShop = 0;
    (p.rows || []).forEach((r, i) => {
      for (const [k, v] of Object.entries(r.v || {})) {
        const ch = charById(def, k);
        if (!ch) { add('fehler', 'Artikelnummern & Preise', `„${pn}“, Zeile ${i + 1}: unbekanntes Merkmal „${k}“.`); continue; }
        const list = Array.isArray(v) ? v : [v];
        for (const x of list) if (x !== '*' && ch.type !== 'quantity' && !valueOf(ch, x)) add('fehler', 'Artikelnummern & Preise', `„${pn}“, Zeile ${i + 1}: „${ch.name}“ hat keinen Wert „${x}“.`);
      }
      if (!r.sap && !p.sap) { if (r.shop || p.shop) onlyShop++; else noSap++; }
      if (!isNum(r.price) && !(opts.priceList && opts.priceList[renderTemplate(r.sap, def, {})])) noPrice++;
    });
    if (noSap) add('warnung', 'Artikelnummern & Preise', `„${pn}“: ${noSap} Zeile(n) ohne Artikelnummer.`);
    if (onlyShop) add('hinweis', 'Artikelnummern & Preise', `„${pn}“: ${onlyShop} Zeile(n) nur mit Shop-Artikelnummer – SAP-Materialnummer per Import ergänzen.`);
    if (noPrice) add('hinweis', 'Artikelnummern & Preise', `„${pn}“: ${noPrice} Zeile(n) ohne Preis – erscheinen als „Preis auf Anfrage“.`);
  }
  (def.presets || []).forEach(pr => {
    for (const k of Object.keys(pr.values || {})) if (!charById(def, k)) add('warnung', 'Vorlagen', `Vorlage „${pr.name}“: unbekanntes Merkmal „${k}“.`);
  });
  // Simulation: Voreinstellung und Stichproben müssen einen Grundartikel ergeben
  if (!out.some(x => x.level === 'fehler')) {
    try {
      const konflikte = new Set();
      const pruefeWerte = e => {
        for (const ch of chars) {
          const st = e.state[ch.id];
          if (st.allowed?.length === 0 || st.min > st.max) konflikte.add(ch.name || ch.id);
        }
      };
      const ev = evaluate(def, {});
      pruefeWerte(ev);
      if (ev.bom.mainMissing) add('fehler', 'Prüfung', 'Mit den Voreinstellungen entsteht keine lieferbare Kombination (kein Grundartikel).');
      const realAdj = ev.adjustments.filter(a => !a.hidden);
      if (realAdj.length) add('warnung', 'Prüfung', `Die Voreinstellungen widersprechen den Regeln (${realAdj.map(a => (charById(def, a.c) || {}).name || a.c).join(', ')} wird automatisch angepasst).`);
      let bad = 0, rnd = mulberry(7);
      const choiceChars = chars.filter(c => (c.type || 'choice') === 'choice' && (c.values || []).length);
      // 300 zufällige Auswahlen (fester Startwert 7, damit der Bericht bei gleicher Definition gleich bleibt).
      // Mehr Stichproben finden seltene Lücken eher, verlängern aber die Prüfung beim Hochladen.
      for (let i = 0; i < 300; i++) {
        const inp = {}; for (const c of choiceChars) inp[c.id] = c.values[Math.floor(rnd() * c.values.length)].id;
        const e2 = evaluate(def, inp);
        pruefeWerte(e2);
        if (e2.bom.mainMissing) bad++;
      }
      for (const name of konflikte) add('fehler', 'Regeln', `Für „${name}“ bleibt bei mindestens einer Kombination kein zulässiger Wert. Bitte Regeln und Artikeltabelle prüfen.`);
      if (bad) add('fehler', 'Prüfung', `${bad} von 300 zufälligen Konfigurationen führen zu keinem Grundartikel. Bitte Artikeltabelle oder Regeln ergänzen.`);
      for (const pr of def.presets || []) {
        const e3 = evaluate(def, pr.values || {});
        const adj3 = e3.adjustments.filter(a => !a.hidden);
        if (adj3.length) add('warnung', 'Vorlagen', `Vorlage „${pr.name}“ passt nicht zu den Regeln (${adj3.map(a => (charById(def, a.c) || {}).name || a.c).join(', ')}).`);
        if (e3.bom.mainMissing) add('fehler', 'Vorlagen', `Vorlage „${pr.name}“ ergibt keinen Grundartikel.`);
      }
    } catch (err) { add('fehler', 'Prüfung', 'Die Auswertung ist fehlgeschlagen: ' + (err instanceof Error ? err.message : String(err))); }
  }
  return out;
}
// Kleiner Zufallsgenerator mit Startwert (Mulberry32): gleiche Folge bei gleichem Startwert
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Zusammenfassung für Listen, Export und E-Mail */
// Zeilen { group, c, name, value, valueName, sapName, code } in der Reihenfolge der Gruppen; ausgeblendete, interne und Szenen-Merkmale fehlen
export function summarize(def, ev) {
  const rows = [];
  for (const g of def.groups && def.groups.length ? def.groups : [{ id: undefined, name: '' }]) {
    for (const ch of (def.characteristics || []).filter(c => g.id === undefined || c.group === g.id)) {
      if (ev.state[ch.id] && ev.state[ch.id].hidden) continue;
      if (ch.internal || ch.scene) continue;
      rows.push({ group: g.name || '', c: ch.id, name: ch.name, value: ev.values[ch.id], valueName: nameOf(ch, ev.values[ch.id]), sapName: ch.sapName || '', code: (valueOf(ch, ev.values[ch.id]) || {}).code ?? '' });
    }
  }
  // Merkmale ohne Gruppe
  for (const ch of (def.characteristics || []).filter(c => def.groups && def.groups.length && !def.groups.some(g => g.id === c.group))) {
    if ((ev.state[ch.id] && ev.state[ch.id].hidden) || ch.scene || ch.internal) continue;
    rows.push({ group: '', c: ch.id, name: ch.name, value: ev.values[ch.id], valueName: nameOf(ch, ev.values[ch.id]), sapName: ch.sapName || '', code: (valueOf(ch, ev.values[ch.id]) || {}).code ?? '' });
  }
  return rows;
}

