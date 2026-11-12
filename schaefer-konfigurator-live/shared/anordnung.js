/* =====================================================================
   Anordnung – wie ein Produkt im Konfigurator gegliedert und beschriftet ist
   ---------------------------------------------------------------------
   Die Anordnung gehört zur Produktdefinition (definition.anordnung) und wird wie alles andere über
   Entwurf → Veröffentlichen freigegeben. Sie ändert nur die Darstellung der Auswahl: Reihenfolge,
   Bezeichnungen, Ausblenden, Bilder, Hinweise. Regeln, Artikel und Preise bleiben unberührt.

   {
     v: 1,
     produktbild: '/media/<id>/bild',                    Bild des Produkts (Modellkarte, Produktübersicht); nur eigene Adressen
     reihenfolge: ['size', 'model', …],                 Abschnitte (nicht genannte folgen an ihrer Grundposition)
     abschnitte: { [abschnitt]: {
       titel, aus,                                       eigene Überschrift, ausgeblendet
       reihenfolge: ['Breite', 'b:h1', …],               Gruppen und eigene Hinweise („b:<Kennung>“)
       gruppen: { [gruppe]: { titel, aus, mehr, hinweis, reihenfolge: […], optionen: { [option]: { titel, aus, bild, text } } } },
       bausteine: { [kennung]: { titel, text } },        eigene Hinweise
     } },
   }

   Inhalt
     1. anordnungBereinigen(roh): nur bekannte Felder, Längen und Mengen begrenzt (Browser und Server)
     2. ordne(grund, wunsch): Wunschreihenfolge über die Grundreihenfolge legen; Neues bleibt bei seinen Nachbarn
     3. optionSchluessel(liste): stabiler Schlüssel je Option aus ihrer Auswahl (data-set)
     4. planAbschnitte, planGruppen, planOptionen: was wird in welcher Reihenfolge gezeigt
     5. Ändern (für den Bearbeiten-Modus): gruppeVon(), optionVon(), aufraeumen()
   Läuft unverändert im Browser und auf dem Server; kein DOM, kein SQL.
   ===================================================================== */

const MAX = { abschnitte: 40, gruppen: 120, optionen: 300, bausteine: 20, schluessel: 160, titel: 90, hinweis: 600, text: 2000 };
const BILD = /^\/(?:media\/[A-Za-z0-9_-]{1,64}\/bild|(?:rack\/)?assets\/[A-Za-z0-9_./-]{1,200})$/;
const istObjekt = v => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max);
const schluesselOk = k => typeof k === 'string' && k.length > 0 && k.length <= MAX.schluessel && !/[\u0000-\u001f]/.test(k) && !['__proto__', 'constructor', 'prototype'].includes(k);
const liste = (v, max) => (Array.isArray(v) ? [...new Set(v.filter(schluesselOk))].slice(0, max) : []);
const leer = o => !Object.keys(o).length;
export const BAUSTEIN = 'b:';
export const bildErlaubt = url => typeof url === 'string' && BILD.test(url) && !url.includes('..');

/* ---------- 1. Bereinigen ---------- */
/** Eintrag ohne leere Felder; null, wenn nichts übrig bleibt */
function kurz(o) { for (const k of Object.keys(o)) { const v = o[k]; if (v === undefined || v === '' || v === false && k !== 'mehr' || Array.isArray(v) && !v.length || istObjekt(v) && leer(v)) delete o[k]; } return leer(o) ? null : o; }
function option(r) {
  if (!istObjekt(r)) return null;
  return kurz({ titel: text(r.titel, MAX.titel), aus: r.aus === true, bild: bildErlaubt(r.bild) ? r.bild : '', text: text(r.text, MAX.text) });
}
function gruppe(r) {
  if (!istObjekt(r)) return null;
  const optionen = {};
  for (const [k, v] of Object.entries(istObjekt(r.optionen) ? r.optionen : {}).slice(0, MAX.optionen)) { const o = schluesselOk(k) && option(v); if (o) optionen[k] = o; }
  return kurz({ titel: text(r.titel, MAX.titel), aus: r.aus === true, mehr: typeof r.mehr === 'boolean' ? r.mehr : undefined, hinweis: text(r.hinweis, MAX.hinweis), reihenfolge: liste(r.reihenfolge, MAX.optionen), optionen });
}
function abschnitt(r) {
  if (!istObjekt(r)) return null;
  const gruppen = {}, bausteine = {};
  for (const [k, v] of Object.entries(istObjekt(r.gruppen) ? r.gruppen : {}).slice(0, MAX.gruppen)) { const g = schluesselOk(k) && gruppe(v); if (g) gruppen[k] = g; }
  for (const [k, v] of Object.entries(istObjekt(r.bausteine) ? r.bausteine : {}).slice(0, MAX.bausteine)) {
    if (!/^[a-z0-9]{1,24}$/.test(k) || !istObjekt(v)) continue;
    const b = kurz({ titel: text(v.titel, MAX.titel), text: text(v.text, MAX.text) }); if (b) bausteine[k] = b;
  }
  // Hinweise ohne Inhalt gibt es nicht: ihre Plätze in der Reihenfolge entfallen
  const reihenfolge = liste(r.reihenfolge, MAX.gruppen).filter(k => !k.startsWith(BAUSTEIN) || bausteine[k.slice(BAUSTEIN.length)]);
  return kurz({ titel: text(r.titel, MAX.titel), aus: r.aus === true, reihenfolge, gruppen, bausteine });
}
/** Anordnung aus beliebiger Eingabe: unbekannte Felder fallen weg, Texte und Mengen sind begrenzt. Leer = null.
    @param {unknown} roh @returns {Record<string, any> | null} */
export function anordnungBereinigen(roh) {
  if (!istObjekt(roh)) return null;
  const r = /** @type {Record<string, any>} */ (roh), abschnitte = {};
  for (const [k, v] of Object.entries(istObjekt(r.abschnitte) ? r.abschnitte : {}).slice(0, MAX.abschnitte)) { const a = schluesselOk(k) && abschnitt(v); if (a) abschnitte[k] = a; }
  const out = kurz({ produktbild: bildErlaubt(r.produktbild) ? r.produktbild : '', reihenfolge: liste(r.reihenfolge, MAX.abschnitte), abschnitte });
  return out ? { v: 1, ...out } : null;
}

/* ---------- 2. Reihenfolge ---------- */
/** Wunschreihenfolge über die Grundreihenfolge legen. Schlüssel, die der Wunsch nicht kennt (z. B. neue Optionen aus dem
    Katalog), bleiben hinter ihrem bisherigen Vorgänger; Schlüssel, die es nicht mehr gibt, entfallen.
    @param {string[]} grund @param {string[] | undefined} [wunsch] @returns {string[]} */
export function ordne(grund, wunsch) {
  if (!wunsch || !wunsch.length) return [...grund];
  const da = new Set(grund), out = wunsch.filter((k, i) => da.has(k) && wunsch.indexOf(k) === i), drin = new Set(out);
  grund.forEach((k, i) => {
    if (drin.has(k)) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j--) { const p = out.indexOf(grund[j]); if (p >= 0) { at = p + 1; break; } }
    out.splice(at, 0, k); drin.add(k);
  });
  return out;
}

/* ---------- 3. Schlüssel einer Option ---------- */
function flach(o, vor = '', out = {}) {
  for (const [k, v] of Object.entries(o || {})) { if (istObjekt(v)) flach(v, vor + k + '.', out); else out[vor + k] = Array.isArray(v) ? JSON.stringify(v) : String(v); }
  return out;
}
/** Stabiler Schlüssel je Option einer Gruppe. Grundlage ist die Auswahl, die ein Klick setzt:
    { width: 800 } → „width=800“; Schalter (An/Aus) → nur der Name, weil ihr Wert mit dem Zustand wechselt;
    verschachtelte Auswahl ({ pdu: { cls, count, id } }) → nur die Felder, in denen sich die Optionen unterscheiden.
    @param {{ patch: Record<string, any>, schalter?: boolean }[]} optionen @returns {string[]} */
export function optionSchluessel(optionen) {
  /** @type {{ fest?: string, tief?: Record<string, string> }[]} */
  const roh = optionen.map(({ patch, schalter }) => {
    const e = Object.entries(patch || {});
    if (schalter) return { fest: e.map(([k]) => k).sort().join('+') };
    const einfach = e.filter(([, v]) => v === null || typeof v !== 'object');
    return einfach.length ? { fest: einfach.map(([k, v]) => `${k}=${v}`).sort().join('|') } : { tief: flach(patch) };
  });
  const tief = /** @type {Record<string, string>[]} */ (roh.map(r => r.tief).filter(Boolean)), alle = [...new Set(tief.flatMap(t => Object.keys(t)))];
  const verschieden = alle.filter(k => new Set(tief.map(t => t[k])).size > 1), nutze = verschieden.length ? verschieden : alle;
  const gesehen = new Map();
  return roh.map(r => {
    const t = r.tief || {};
    const k = (r.fest ?? nutze.filter(f => f in t).sort().map(f => `${f}=${t[f]}`).join('|')).slice(0, MAX.schluessel - 6) || '?';
    const n = gesehen.get(k) || 0; gesehen.set(k, n + 1);
    return n ? `${k}#${n + 1}` : k;
  });
}

/* ---------- 4. Planen ---------- */
/** Abschnitte in Reihenfolge. Ausgeblendete fehlen – außer im Bearbeiten-Modus (dort gekennzeichnet).
    @param {Record<string, any> | null | undefined} a @param {string[]} ids @param {boolean} [bearbeiten] @returns {{ id: string, aus: boolean }[]} */
export function planAbschnitte(a, ids, bearbeiten = false) {
  const alle = ordne(ids, a?.reihenfolge).map(id => ({ id, aus: !!a?.abschnitte?.[id]?.aus }));
  const sichtbar = alle.filter(x => !x.aus);
  // Ein Konfigurator ohne Abschnitte hilft niemandem: dann gilt wieder alles
  return bearbeiten ? alle : sichtbar.length ? sichtbar : alle.map(x => ({ ...x, aus: false }));
}
/** Gruppen eines Abschnitts samt eigenen Hinweisen, getrennt nach Hauptbereich und „Weitere Optionen“.
    @param {Record<string, any> | undefined} A Abschnitt der Anordnung @param {{ key: string, mehr: boolean }[]} gruppen Grundzustand
    @param {boolean} [bearbeiten] */
export function planGruppen(A, gruppen, bearbeiten = false) {
  const bausteine = Object.keys(A?.bausteine || {}).map(id => BAUSTEIN + id);
  // Eigene Hinweise stehen ohne festen Platz am Ende des Hauptbereichs
  const haupt = gruppen.filter(g => !g.mehr).map(g => g.key), grund = [...haupt, ...bausteine, ...gruppen.filter(g => g.mehr).map(g => g.key)];
  const nat = new Map(gruppen.map(g => [g.key, g]));
  const out = { haupt: /** @type {Record<string, any>[]} */ ([]), mehr: /** @type {Record<string, any>[]} */ ([]) };
  for (const key of ordne(grund, A?.reihenfolge)) {
    if (key.startsWith(BAUSTEIN) && !nat.has(key)) { const id = key.slice(BAUSTEIN.length), b = A?.bausteine?.[id] || {}; out.haupt.push({ key, baustein: { id, titel: b.titel || '', text: b.text || '' } }); continue; }
    const g = A?.gruppen?.[key] || {}, grundMehr = !!nat.get(key)?.mehr, mehr = typeof g.mehr === 'boolean' ? g.mehr : grundMehr;
    if (g.aus && !bearbeiten) continue;
    (mehr ? out.mehr : out.haupt).push({ key, titel: g.titel || '', hinweis: g.hinweis || '', aus: !!g.aus, mehr, grundMehr });
  }
  return out;
}
/** Optionen einer Gruppe. Eine ausgeblendete Option bleibt für den Kunden sichtbar, solange sie gewählt ist –
    niemand verliert seine Auswahl aus den Augen. Bleibt nichts übrig, gilt wieder alles.
    @param {Record<string, any> | undefined} G Gruppe der Anordnung @param {{ key: string, gewaehlt?: boolean }[]} optionen @param {boolean} [bearbeiten] */
export function planOptionen(G, optionen, bearbeiten = false) {
  const nat = new Map(optionen.map(o => [o.key, o]));
  const alle = ordne(optionen.map(o => o.key), G?.reihenfolge).map(key => { const o = G?.optionen?.[key] || {}; return { key, titel: o.titel || '', bild: o.bild || '', text: o.text || '', aus: !!o.aus }; });
  if (bearbeiten) return alle;
  const sichtbar = alle.filter(o => !o.aus || nat.get(o.key)?.gewaehlt);
  return (sichtbar.length ? sichtbar : alle).map(o => ({ ...o, aus: false }));
}

/* ---------- 5. Ändern ---------- */
/** Eintrag eines Abschnitts (wird bei Bedarf angelegt) @param {Record<string, any>} a @param {string} sec */
export function abschnittVon(a, sec) { a.abschnitte ||= {}; return (a.abschnitte[sec] ||= {}); }
/** @param {Record<string, any>} a @param {string} sec @param {string} grp */
export function gruppeVon(a, sec, grp) { const A = abschnittVon(a, sec); A.gruppen ||= {}; return (A.gruppen[grp] ||= {}); }
/** @param {Record<string, any>} a @param {string} sec @param {string} grp @param {string} opt */
export function optionVon(a, sec, grp, opt) { const G = gruppeVon(a, sec, grp); G.optionen ||= {}; return (G.optionen[opt] ||= {}); }
/** Leere Einträge entfernen; liefert die bereinigte Anordnung oder null @param {Record<string, any> | null} a */
export const aufraeumen = a => anordnungBereinigen(a);
