/* =====================================================================
   SCHÄFER Konfigurator Live – Kleiderspind BA26 per KI aus Zeichnung, Foto oder Text (Vertriebsansicht)
   ---------------------------------------------------------------------
   Sparsam und genau: Die KI bekommt den Ausgangsstand als kurzen Spind-Code und antwortet NUR mit den Änderungen
   (alle Felder optional). „Neu“ = Ausgangsstand ist das Grundmodell, „Ändern“ = der aktuelle Spind; Unerwähntes bleibt.
   Freizügig wie eine Anfrage beim Vertrieb: Was das Standardprogramm nicht hat, aber auf Anfrage geht (1–6 Abteile, 400 mm bei
   vier Abteilen, gemischte Breiten, andere Schlösser), wird zur Sonderausführung statt abgelehnt; was der Bausatz nicht zeigen
   kann (Schubladen, Spiegel, andere Höhe …), landet als Wunsch in der Anfrage an den Vertrieb. offen nur für Unklares.
   Zusammengeführt, geprüft und bereinigt wird hier ohne KI (Produktdefinition, Regel-Engine, betriebseinrichtung/gemeinsam/spind-innen.js);
   was nicht umsetzbar ist, steht in offen.
   Inhalt
     1. Spind-Code (Ausgangsstand für die KI)  2. Antwortschema (nur Änderungen)  3. Anweisung
     4. Änderungen anwenden  5. spindAuswerten({ modus, text, bild, werte, innen }, def)
   Kein SQL, keine Speicherung: Bild und Text gehen nur an die Gemini API (server/lib/gemini.js) und werden danach verworfen.
   ===================================================================== */
import { HttpError } from '../../server/lib/http.js';
import { geminiJson, kiEingerichtet } from '../../server/lib/gemini.js';
import { evaluate } from '../../shared/engine.js';
import { INNEN, RAL, BREITEN, SCHLOESSER, abteileZahl, tuerenWechseln, standardInnen, innenBereinigen, innenAusKurz, istStandard } from '../gemeinsam/spind-innen.js';
import { COLORS } from '../../shared/surface-library.js';

const MERKMALE = ['abteilbreite', 'anzahl-abteile', 'unterbau', 'fachhoehe', 'gehaeusefarbe', 'tuerfarbe'];
const werteVon = (/** @type {any} */ def, /** @type {string} */ c) => ((def?.characteristics || []).find((/** @type {any} */ x) => x.id === c)?.values || []).map((/** @type {any} */ v) => String(v.id));

/* 1. Spind-Code: eine Zeile Grunddaten, je Abteil eine Zeile (T1/T2 Türen, N Breite, B/S Höhe, * = fester Trennboden, W von-bis, F Türfarben unten,oben) */
/** @param {Record<string, string>} w @param {any} innen */
export function spindCode(w, innen) {
  const kopf = `breite=${w.abteilbreite} anzahl=${innen.abteile.length} unterbau=${w.unterbau} korpus=${innen.korpus || w.gehaeusefarbe} tuer=${innen.tuerfarbe || w.tuerfarbe} sockel=${innen.sockel || '-'} dach=${innen.dach ? 'ja' : 'nein'}${innen.schloss ? ' schloss=' + innen.schloss : ''}`
    + (innen.wunsch ? `\nwunsch=${innen.wunsch}` : '');
  const abteile = innen.abteile.map((/** @type {any} */ a, /** @type {number} */ i) => [`A${i + 1}: T${a.tuer === 'zwei' ? 2 : 1}${a.breite ? ' N' + a.breite : ''}`,
    a.teile.map((/** @type {any} */ t) => (t.art === 'boden' ? 'B' : 'S') + t.h + (t.fest ? '*' : '')).join(' ') || 'leer',
    ...(a.wand ? [`W${a.wand.von}-${a.wand.bis}`] : []), ...(a.farben.some(Boolean) ? ['F' + a.farben.map((/** @type {string} */ c) => c || '-').join(',')] : [])].join(' | '));
  return [kopf, ...abteile].join('\n');
}

/* 2. Schema: nur Änderungen; Pflicht sind nur ok, info, offen */
/** @param {any} def */
export function spindSchema(def) {
  const e = (/** @type {string} */ c) => ({ type: 'string', enum: werteVon(def, c) });
  return {
    type: 'object',
    properties: {
      ok: { type: 'boolean', description: 'false, wenn kein Spindwunsch erkennbar ist' },
      breite: { type: 'string', enum: BREITEN.map(String), description: 'Abteilbreite für alle Abteile' },
      anzahl: { type: 'integer', description: `Abteile nebeneinander, ${INNEN.abteileMin}–${INNEN.abteileMax}` }, unterbau: e('unterbau'),
      korpus: { type: 'string', description: 'RAL, 4 Ziffern' }, tuer: { type: 'string', description: 'RAL für alle Türen' },
      sockel: { type: 'string', description: 'RAL für Sockel/Füße/Bankgestell, "" = wie Korpus' }, dach: { type: 'boolean' },
      schloss: { type: 'string', enum: ['', ...Object.keys(SCHLOESSER)], description: '"" = Standard (Drehriegel)' },
      wunsch: { type: 'string', description: 'GANZER neuer Text der weiteren Wünsche für den Vertrieb (nicht darstellbar), "" = keine' },
      abteile: { type: 'array', items: { type: 'object', properties: {
        nr: { type: 'integer', description: '1 = links, 0 = alle Abteile' },
        tueren: { type: 'string', enum: ['eine', 'zwei'] },
        breite: { type: 'string', enum: BREITEN.map(String), description: 'Breite nur dieses Abteils' },
        einbau: { type: 'string', description: 'ersetzt alle Böden/Stangen, z. B. "B1370 S1300", "" = leer' },
        wand: { type: 'string', description: 'Trennwand: eine Höhe im gewünschten Fach in mm, z. B. "0" = unterstes Fach; "" = keine' },
        farben: { type: 'string', description: 'Türfarben "unten,oben" bzw. eine RAL, "" = wie alle Türen' },
      }, required: ['nr'] } },
      info: { type: 'string', description: 'ein kurzer Satz: was geändert wurde' },
      offen: { type: 'array', items: { type: 'string' }, description: 'kurz: unklar, geschätzt oder sicher unmöglich' },
    },
    required: ['ok', 'info', 'offen'],
  };
}

/* 3. Anweisung */
const ANWEISUNG = `Du übersetzt Kundenwünsche (Text, Skizze, Foto, PDF) in Änderungen an einem SCHÄFER Kleiderspind BA26.
Gib NUR Felder aus, die sich gegenüber dem AUSGANGSSTAND ändern. Alles Unerwähnte bleibt, wie es ist – nichts erfinden.

Spind-Code: breite = Abteilbreite mm, anzahl = Abteile nebeneinander, korpus/tuer/sockel = RAL, dach = Schrägdach, schloss = Schlossart (fehlt = Standard), wunsch = weitere Wünsche.
Je Abteil (A1 = links): T1/T2 = eine Tür oder zwei Türen übereinander; N = eigene Breite des Abteils (fehlt = breite); B = Fachboden, S = Kleiderstange (Höhe der Mitte in mm über dem Innenboden, 0–${INNEN.hoehe}); B${INNEN.trenn}* = fester Trennboden bei T2 (entsteht automatisch, nie angeben); W = Trennwand mittig (füllt immer genau ein Fach: vom Boden bzw. Fachboden bis unter den nächsten Fachboden); F = Türfarben unten,oben.

Wissen (so ist es üblich):
- T1: Hutboden B${INNEN.hutboden}, Kleiderstange S${INNEN.stange} darunter. T2: Stangen S${INNEN.stangeUnten} und S${INNEN.stangeOben}.
- Stange ca. 70 mm unter dem Boden darüber. Lange Jacken brauchen 800 mm unter der Stange, kurze 700.
- Fächer für Helm, Handschuhe, Wäsche: 250–350 mm Abstand; Schuhfach unten etwa 350 mm.
- Schwarz-Weiß-Trennung (Straßen- und Arbeitskleidung) = Trennwand mittig im untersten Fach bis unter den Hutboden (wand "0"). Eine Trennwand geht nie durch einen Fachboden.
- Schrägdach: verhindert Ablagen auf dem Spind.
- Auf Anfrage geht mehr als im Standardprogramm – setze es um, statt es abzulehnen: ${INNEN.abteileMin}–${INNEN.abteileMax} Abteile, 400 mm auch bei 4 und mehr Abteilen, Abteile verschieden breit (300/400 je Abteil), Schloss: ${Object.entries(SCHLOESSER).map(([k, t]) => `${k} = ${t}`).join(', ')}.
- Farben (RAL): ${Object.entries(COLORS).map(([c, x]) => `${c} ${x.name}`).join(', ')}. Nächstliegende nehmen (blau → 5010, rot → 3020, gelb → 1023, grün → 6024, weiß → 9016, schwarz → 9005, anthrazit → 7016).
- Skizze ohne Maße: Höhen aus den Proportionen zur Korpushöhe (außen 1750 mm) schätzen. Maße in cm in mm umrechnen.
- einbau ersetzt die Einbauten des Abteils vollständig – gib alle gewünschten Böden und Stangen an. nr 0 = gilt für alle Abteile.
- Was der Konfigurator nicht zeigen kann, der Vertrieb aber oft möglich macht (Schubladen, Glastüren, Spiegel, Namensschilder, Lüftungsschlitze, andere Höhe oder Tiefe, drei Türen übereinander, Breiten außer 300/400 …): kurz und sachlich in wunsch schreiben (ganzer Text; bisherige Wünsche behalten, wenn sie weiter gelten). Nicht in offen.
- wunsch und offen liest der Kunde und der Vertrieb: Abteile als „Abteil 1“ usw. benennen (1 = links), nie die Kürzel des Spind-Codes (A1, T2, B1370 …).
- offen nur für Unklares oder Geschätztes (z. B. „Höhen aus der Skizze geschätzt“).`;

/* 4. Änderungen anwenden */
/** "B1370 S1300" → Teile */
const einbauLesen = (/** @type {string} */ s) => String(s || '').toUpperCase().match(/[BS]\s*\d{2,4}/g)?.map(t => ({ art: t[0] === 'B' ? 'boden' : 'stange', h: Number(t.slice(1).trim()) })) || [];
/** Kürzel des Spind-Codes in Klartext (falls die KI sie doch benutzt): „A1 und A6“ → „Abteil 1 und Abteil 6“ */
export const klartext = (/** @type {unknown} */ t) => String(t ?? '').replace(/(?<!DIN\s?)\bA([1-9])\b/g, 'Abteil $1');
const ral = (/** @type {unknown} */ v) => { const c = String(v ?? '').replace(/^RAL\s*/i, '').trim(); return RAL.includes(c) ? c : null; };
/** @param {any} d Antwort der KI @param {{ werte: Record<string, string>, innen: any }} aus Ausgangsstand @param {any} def */
export function aenderungenAnwenden(d, aus, def) {
  const offen = (Array.isArray(d?.offen) ? d.offen : []).map((/** @type {unknown} */ h) => klartext(h).trim().slice(0, 240)).filter(Boolean);
  /** @type {Record<string, string>} */
  const w = { ...aus.werte };
  for (const [feld, c] of [['breite', 'abteilbreite'], ['anzahl', 'anzahl-abteile'], ['unterbau', 'unterbau']]) if (d?.[feld] && werteVon(def, c).includes(String(d[feld]))) w[c] = String(d[feld]);
  const innen = structuredClone(aus.innen);
  // Anzahl auf Anfrage (1–6) zählt in der Einteilung; neue Breite für alle gilt für alle Abteile
  const wunschAnzahl = d?.anzahl !== undefined && Number.isFinite(Number(d.anzahl)) ? abteileZahl(d.anzahl) : innen.abteile.length;
  if (d?.anzahl !== undefined && Number(d.anzahl) !== wunschAnzahl) offen.push(`Mehr als ${INNEN.abteileMax} Abteile bitte direkt mit dem Vertrieb klären – es sind ${wunschAnzahl} geworden.`);
  if (d?.breite && BREITEN.includes(Number(d.breite))) innen.abteile.forEach((/** @type {any} */ a) => { a.breite = 0; });
  if (wunschAnzahl !== innen.abteile.length) innen.abteile = innenBereinigen(innen, wunschAnzahl).abteile;
  // Farben: aus der Produktliste als Merkmal, sonst als Sonderfarbe
  for (const [feld, c, sonder] of [['korpus', 'gehaeusefarbe', 'korpus'], ['tuer', 'tuerfarbe', 'tuerfarbe']]) {
    if (d?.[feld] === undefined) continue;
    const r = ral(d[feld]);
    if (!r) { offen.push(`Farbe ${d[feld]} gibt es nicht in der Farbkarte – bitte mit dem Vertrieb klären.`); continue; }
    if (werteVon(def, c).includes(r)) { w[c] = r; innen[sonder] = ''; } else innen[sonder] = r;
    if (feld === 'tuer') innen.abteile.forEach((/** @type {any} */ a) => { a.farben = []; });
  }
  if (d?.sockel !== undefined) innen.sockel = ral(d.sockel) || '';
  if (typeof d?.dach === 'boolean') innen.dach = d.dach;
  if (typeof d?.schloss === 'string') innen.schloss = SCHLOESSER[d.schloss] ? d.schloss : '';
  if (typeof d?.wunsch === 'string') innen.wunsch = klartext(d.wunsch);
  // Merkmale: die Regeln des Produkts gelten (z. B. 400 mm nur 2–3 Abteile). Geht die Anzahl ohne Anfrage nicht, bleibt das
  // Merkmal bei der nächstgelegenen erlaubten – der Spind selbst behält seine Abteile als Sonderausführung.
  if (werteVon(def, 'anzahl-abteile').includes(String(wunschAnzahl))) w['anzahl-abteile'] = String(wunschAnzahl);
  const pins = Object.keys(w).filter(k => w[k] !== aus.werte[k]);
  let ev = evaluate(def, w, { pinned: pins });
  const erlaubt = (ev.state?.['anzahl-abteile']?.allowed || werteVon(def, 'anzahl-abteile')).map(Number);
  const ziel = erlaubt.includes(wunschAnzahl) || !erlaubt.length ? wunschAnzahl : [...erlaubt].sort((a, b) => Math.abs(a - wunschAnzahl) - Math.abs(b - wunschAnzahl) || b - a)[0];
  if (erlaubt.includes(ziel) && String(ev.values['anzahl-abteile']) !== String(ziel)) ev = evaluate(def, { ...w, 'anzahl-abteile': String(ziel) }, { pinned: [...pins, 'anzahl-abteile'] });
  const werte = /** @type {Record<string, string>} */ (Object.fromEntries(MERKMALE.filter(c => ev.values[c] !== undefined).map(c => [c, String(ev.values[c])])));
  const anzahl = wunschAnzahl;
  let ab = innenBereinigen(innen, anzahl).abteile;
  // Gewünschte Breite für alle, die das Merkmal nicht abbilden darf: als Breite je Abteil
  if (d?.breite && BREITEN.includes(Number(d.breite)) && werte.abteilbreite !== String(d.breite)) ab.forEach(a => { a.breite = Number(d.breite); });
  for (const x of Array.isArray(d?.abteile) ? d.abteile.slice(0, 10) : []) {
    const nr = Number(x?.nr), ziele = nr === 0 ? ab.map((_, i) => i) : nr >= 1 && nr <= anzahl ? [nr - 1] : [];
    if (!ziele.length) { offen.push(`Abteil ${x?.nr} gibt es bei ${anzahl} Abteilen nicht.`); continue; }
    for (const i of ziele) {
      const a = ab[i];
      // andere Türzahl: übliche Einteilung dafür, solange das Abteil keine eigene hat (einbau unten ersetzt sie ohnehin)
      if (x.tueren === 'eine' || x.tueren === 'zwei') tuerenWechseln(a, x.tueren);
      if (x.breite && BREITEN.includes(Number(x.breite))) a.breite = Number(x.breite);
      if (typeof x.einbau === 'string') a.teile = einbauLesen(x.einbau);
      // eine Höhe (oder „von-bis“) im gewünschten Fach genügt; das Fach bestimmt bereinigen (Trennwand bis zum Fachboden)
      if (typeof x.wand === 'string') { const m = /(\d{1,4})/.exec(x.wand); a.wand = m ? { von: Number(m[1]), bis: Number(m[1]) } : null; }
      if (typeof x.farben === 'string') a.farben = x.farben.split(/[,;/ ]+/).filter(Boolean).map(c => ral(c) || '');
    }
  }
  const fertig = innenBereinigen({ ...innen, abteile: ab }, anzahl);
  fertig.abteile.forEach(a => { if (a.breite === Number(werte.abteilbreite)) a.breite = 0; });   // gleich dem Merkmal = keine eigene Breite
  // Türen aller Abteile gleich → Merkmal „Fachhöhe“ passend
  const t = new Set(fertig.abteile.map(a => a.tuer));
  if (t.size === 1 && werteVon(def, 'fachhoehe').includes(t.has('zwei') ? 'halb' : 'durchgehend')) werte.fachhoehe = t.has('zwei') ? 'halb' : 'durchgehend';
  return { werte, innen: istStandard(fertig, werte.fachhoehe, werte['anzahl-abteile']) ? null : fertig, offen: offen.slice(0, 6) };
}

/* 5. Auswerten */
const ARTEN = new Set(['image/jpeg', 'image/png', 'image/webp']);
const selbst = 'Bitte erneut versuchen oder den Spind selbst zusammenstellen.';
/**
 * @param {{ modus?: unknown, text?: unknown, bild?: unknown, werte?: unknown, innen?: unknown }} eingabe  modus 'neu' | 'aendern'; innen = Kurzform (betriebseinrichtung/gemeinsam/spind-innen.js)
 * @param {any} def veröffentlichte Produktdefinition „kleiderspind-ba26“
 */
export async function spindAuswerten(eingabe, def) {
  if (!kiEingerichtet()) throw new HttpError(503, 'Die KI ist auf diesem Server nicht eingerichtet.', { hinweis: 'Stellen Sie den Spind bitte selbst zusammen – das Innenleben lässt sich frei einteilen.', code: 'ki_nicht_eingerichtet' });
  const text = String(eingabe?.text ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, 2000);
  const roh = String(eingabe?.bild || '');
  const m = roh ? /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(roh) : null;
  if (roh && (!m || !ARTEN.has(m[1]))) throw new HttpError(400, 'Die Datei konnte nicht gelesen werden.', { hinweis: 'Bitte ein Bild (JPG, PNG, WebP) oder ein PDF wählen.', code: 'bild_ungueltig' });
  if (m && m[2].length > 4_200_000) throw new HttpError(413, 'Die Datei ist zu groß.', { hinweis: 'Bitte ein kleineres Bild (unter 3 MB) wählen.', code: 'bild_zu_gross' });
  if (!text && !m) throw new HttpError(400, 'Bitte beschreiben Sie Ihren Wunsch oder laden Sie eine Zeichnung hoch.', { code: 'eingabe_fehlt' });

  // Ausgangsstand: Grundmodell (neu) oder der aktuelle Spind (ändern), immer über die Regel-Engine
  const neu = eingabe?.modus !== 'aendern';
  const w = /** @type {Record<string, unknown>} */ (eingabe?.werte && typeof eingabe.werte === 'object' ? eingabe.werte : {});
  /** @type {Record<string, string>} */
  const roheWerte = {};
  if (!neu) for (const c of MERKMALE) if (typeof w[c] === 'string') roheWerte[c] = String(w[c]).slice(0, 20);
  const ev = evaluate(def, neu ? { 'anzahl-abteile': '3' } : roheWerte);
  const werte = /** @type {Record<string, string>} */ (Object.fromEntries(MERKMALE.filter(c => ev.values[c] !== undefined).map(c => [c, String(ev.values[c])])));
  const anzahl = Number(werte['anzahl-abteile']) || 3;
  const innen = (!neu && innenAusKurz(String(eingabe?.innen || '').slice(0, 2400))) || innenBereinigen(standardInnen(anzahl, werte.fachhoehe), anzahl);
  const aus = { werte, innen };

  const teile = [{ text: `${ANWEISUNG}\n\nAUSGANGSSTAND (${neu ? 'Grundmodell – der Kunde will einen neuen Spind' : 'aktueller Spind – nur ändern, was verlangt ist'}):\n${spindCode(werte, innen)}` }];
  if (m) teile.push(/** @type {any} */ ({ inlineData: { mimeType: m[1], data: m[2] } }));
  teile.push({ text: text ? `WUNSCH:\n${text}` : 'WUNSCH: siehe Datei.' });
  const d = await geminiJson(teile, spindSchema(def), { zweck: 'Spind-KI', selbst });
  if (!d || d.ok === false) throw new HttpError(422, 'Daraus ließ sich kein Spindwunsch ablesen.', { hinweis: 'Bitte genauer beschreiben, z. B. „3 Abteile, je zwei Fachböden oben und eine Kleiderstange“, oder eine deutlichere Zeichnung wählen.', code: 'ki_kein_spind' });
  const r = aenderungenAnwenden(d, aus, def);
  return { ...r, zusammenfassung: klartext(d.info).trim().slice(0, 300), hinweise: r.offen };
}
