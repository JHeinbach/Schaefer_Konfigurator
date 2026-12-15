/* Konfigurator und Teile – gemeinsame Regeln für Editor und Paketprüfung.
   Inhalt: Bedingungen, Wirkungen, Verweise auf Bauteile und Oberflächen. */
import { charById, valueOf } from './engine.js';
import { COLORS, TEXTURES } from './farben.js';

export const wirkungen = r => Array.isArray(r.then) ? r.then : r.then ? [r.then] : [];
export const istOberflaeche = id => Object.hasOwn(COLORS, id) || Object.hasOwn(TEXTURES, id) || /^#[0-9a-f]{6}$/i.test(id);
export const farbmerkmal = c => c?.values?.length && c.values.every(v => istOberflaeche(v.id));
export const achsen = {
  skalierung: { titel: 'Skalierung', einheit: '%', start: 100, min: 1, max: 1000 },
  versatz: { titel: 'Versatz', einheit: 'mm', start: 0, min: -10000, max: 10000 },
  drehung: { titel: 'Drehung', einheit: '°', start: 0, min: -360, max: 360 },
};
const zahl = Number.isFinite;
const liste = x => Array.isArray(x) && x.length > 0;
const vorhanden = (c, x) => c.type === 'quantity' ? (typeof x === 'string' && x.trim() !== '' && zahl(Number(x))) || zahl(x) : c.type === 'text' ? typeof x === 'string' : !!valueOf(c, x);

/** Fehler vor der Auswertung melden. Eine leere Bedingung darf nicht unbemerkt für alle gelten. */
export function regelnPruefen(d, fehler) {
  function eintrag(x, dann, wo) {
    const c = charById(d, x?.c);
    if (!c) return fehler(wo + ' – unbekanntes Merkmal „' + (x?.c || '') + '“.');
    const falsch = text => fehler(wo + ' – ' + c.name + ': ' + text);
    const felder = dann ? ['only', 'not', 'set', 'hide', 'min', 'max'] : ['in', 'notIn', 'min', 'max', 'filled'];
    if (!felder.some(k => Object.hasOwn(x, k))) falsch('Die Angabe ist unvollständig.');
    for (const k of dann ? ['only', 'not'] : ['in', 'notIn']) {
      if (x[k] === undefined) continue;
      if (!liste(x[k]) || !x[k].every(v => vorhanden(c, v))) falsch('Bitte gültige Werte auswählen.');
      if (dann && (c.type === 'quantity' || c.type === 'text')) falsch('Diese Wirkung braucht ein Auswahlmerkmal.');
      if (k === 'not' && Array.isArray(x.not) && c.values?.every(v => x.not.map(String).includes(String(v.id)))) falsch('Mindestens ein Wert muss wählbar bleiben.');
    }
    if (x.set !== undefined && !vorhanden(c, x.set)) falsch('Der festgelegte Wert ist ungültig.');
    if ((x.hide !== undefined && x.hide !== true) || (x.filled !== undefined && x.filled !== true) || (x.min !== undefined && !zahl(x.min)) || (x.max !== undefined && !zahl(x.max)) || x.min > x.max)
      falsch('Bitte die Grenzen und die Bedingung prüfen.');
    if (dann && (x.min !== undefined || x.max !== undefined) && c.type !== 'quantity') falsch('Grenzen gelten nur für Zahlen.');
    if (dann && c.type === 'quantity' && [x.min, x.max, x.set].some(v => v !== undefined && (v < c.min || v > c.max))) falsch('Die Angabe liegt außerhalb des Wertebereichs.');
  }
  function wenn(l, wo) {
    if (l === undefined) return;
    if (!Array.isArray(l)) return fehler(wo + ' – Bedingungen bitte als Liste angeben.');
    for (const x of l) eintrag(x, false, wo);
  }
  if (!Array.isArray(d.rules)) return fehler('„rules“ muss eine Liste sein.');
  d.rules.forEach((r, i) => {
    const wo = 'Regel ' + (i + 1);
    if (!r || typeof r.message !== 'string' || !r.message.trim()) fehler(wo + ' hat keine Begründung („message“) für Kunden.');
    if (!r) return;
    wenn(r.when, wo);
    if (!wirkungen(r).length) fehler(wo + ' – bitte eine Wirkung angeben.');
    for (const x of wirkungen(r)) eintrag(x, true, wo);
  });
  for (const c of d.characteristics || []) {
    wenn(c.showIf, 'Sichtbarkeit von ' + c.name);
    if (c.type === 'quantity' && ((c.step !== undefined && (!zahl(c.step) || c.step <= 0)) ||
        (c.default !== undefined && (!zahl(c.default) || c.default < c.min || c.default > c.max))))
      fehler('„' + c.name + '“ – bitte Standardwert und Schrittweite prüfen.');
  }
  if (d.teilregeln === undefined) return;
  if (!Array.isArray(d.teilregeln)) return fehler('„teilregeln“ muss eine Liste sein.');
  d.teilregeln.forEach((r, i) => {
    const wo = 'Teileregel ' + (i + 1);
    if (!r || typeof r.pfad !== 'string' || !(r.nr === null || (Number.isInteger(r.nr) && r.nr >= 0 && typeof r.name === 'string')))
      return fehler(wo + ' – bitte ein Modell oder ein Teil wählen.');
    wenn(r.when, wo);
    if (!r.oberflaeche && !Object.keys(achsen).some(k => r[k])) fehler(wo + ' – bitte eine Änderung festlegen.');
    for (const [k, a] of Object.entries(achsen)) {
      if (r[k] !== undefined && (!Array.isArray(r[k]) || r[k].length !== 3 || !r[k].every(x => zahl(x) && x >= a.min && x <= a.max)))
        fehler(wo + ' – ' + a.titel + ' braucht drei Zahlen von ' + a.min + ' bis ' + a.max + ' ' + a.einheit + '.');
    }
    const o = r.oberflaeche;
    if (o !== undefined && (!o || [o.wert, o.merkmal, o.bild].filter(x => x !== undefined).length !== 1 ||
        !(typeof o.wert === 'string' && istOberflaeche(o.wert) || typeof o.merkmal === 'string' && farbmerkmal(charById(d, o.merkmal)) || typeof o.bild === 'string' && /\.(webp|png|jpe?g)$/i.test(o.bild))))
      fehler(wo + ' – bitte eine gültige Farbe, Textur oder ein Farbmerkmal wählen.');
  });
}

/** Materialrollen eines Teils einschließlich untergeordneter Netze. */
export function materialien(modell, nr) {
  if (!modell) return [];
  if (nr === null) return modell.werkstoffe;
  const i = modell.baum.findIndex(n => n.nr === nr);
  if (i < 0) return [];
  const rollen = new Set(modell.baum[i].materialien);
  for (let k = i + 1; k < modell.baum.length && modell.baum[k].tiefe > modell.baum[i].tiefe; k++)
    for (const name of modell.baum[k].materialien) rollen.add(name);
  return [...rollen];
}

/** Dateipfad und Knotennummer unterscheiden auch gleichnamige Teile. Der Name schützt vor vertauschten Knoten beim Neuimport. */
export function teilzielePruefen(d, modelle, dateien, fehler) {
  if (!Array.isArray(d.teilregeln)) return;
  d.teilregeln.forEach((r, i) => {
    if (!r) return;
    const m = modelle.find(x => x.datei === r.pfad), wo = 'Teileregel ' + (i + 1);
    if (!m || (r.nr !== null && !m.baum?.some(n => n.nr === r.nr && n.name === r.name)))
      fehler(wo + ' – das Modell oder Teil „' + (r.name || r.pfad) + '“ fehlt oder hat sich geändert.');
    if (r.oberflaeche?.bild && !dateien.has(r.oberflaeche.bild)) fehler(wo + ' – das Texturbild fehlt im Paket.');
    if (r.oberflaeche?.material && !materialien(m, r.nr).includes(r.oberflaeche.material)) fehler(wo + ' – das Material fehlt am gewählten Teil.');
  });
}
