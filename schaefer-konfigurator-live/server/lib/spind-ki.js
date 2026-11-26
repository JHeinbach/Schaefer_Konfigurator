/* =====================================================================
   SCHÄFER Konfigurator Live – Kleiderspind BA26 per KI aus Zeichnung, Foto oder Text (Vertriebsansicht)
   ---------------------------------------------------------------------
   Sparsam und genau: Die KI bekommt den Ausgangsstand als kurzen Spind-Code und antwortet NUR mit den Änderungen
   (alle Felder optional). „Neu“ = Ausgangsstand ist das Grundmodell, „Ändern“ = der aktuelle Spind; Unerwähntes bleibt.
   Zusammengeführt, geprüft und bereinigt wird hier ohne KI (Produktdefinition, Regel-Engine, shared/spind-innen.js);
   was nicht umsetzbar ist, steht in offen.
   Inhalt
     1. Spind-Code (Ausgangsstand für die KI)  2. Antwortschema (nur Änderungen)  3. Anweisung
     4. Änderungen anwenden  5. spindAuswerten({ modus, text, bild, werte, innen }, def)
   Kein SQL, keine Speicherung: Bild und Text gehen nur an die Gemini API (server/lib/gemini.js) und werden danach verworfen.
   ===================================================================== */
import { HttpError } from './http.js';
import { geminiJson, kiEingerichtet } from './gemini.js';
import { evaluate } from '../../shared/engine.js';
import { INNEN, RAL, standardInnen, innenBereinigen, innenAusKurz, istStandard } from '../../shared/spind-innen.js';
import { COLORS } from '../../shared/surface-library.js';

const MERKMALE = ['abteilbreite', 'anzahl-abteile', 'unterbau', 'fachhoehe', 'gehaeusefarbe', 'tuerfarbe'];
const werteVon = (/** @type {any} */ def, /** @type {string} */ c) => ((def?.characteristics || []).find((/** @type {any} */ x) => x.id === c)?.values || []).map((/** @type {any} */ v) => String(v.id));

/* 1. Spind-Code: eine Zeile Grunddaten, je Abteil eine Zeile (T1/T2 Türen, B/S Höhe, * = fester Trennboden, W von-bis, F Türfarben unten,oben) */
/** @param {Record<string, string>} w @param {any} innen */
export function spindCode(w, innen) {
  const kopf = `breite=${w.abteilbreite} anzahl=${w['anzahl-abteile']} unterbau=${w.unterbau} korpus=${innen.korpus || w.gehaeusefarbe} tuer=${innen.tuerfarbe || w.tuerfarbe} sockel=${innen.sockel || '-'} dach=${innen.dach ? 'ja' : 'nein'}`;
  const abteile = innen.abteile.map((/** @type {any} */ a, /** @type {number} */ i) => [`A${i + 1}: T${a.tuer === 'zwei' ? 2 : 1}`,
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
      breite: e('abteilbreite'), anzahl: e('anzahl-abteile'), unterbau: e('unterbau'),
      korpus: { type: 'string', description: 'RAL, 4 Ziffern' }, tuer: { type: 'string', description: 'RAL für alle Türen' },
      sockel: { type: 'string', description: 'RAL für Sockel/Füße/Bankgestell, "" = wie Korpus' }, dach: { type: 'boolean' },
      abteile: { type: 'array', items: { type: 'object', properties: {
        nr: { type: 'integer', description: '1 = links, 0 = alle Abteile' },
        tueren: { type: 'string', enum: ['eine', 'zwei'] },
        einbau: { type: 'string', description: 'ersetzt alle Böden/Stangen, z. B. "B1370 S1300", "" = leer' },
        wand: { type: 'string', description: 'Trennwand "von-bis" mm, "" = keine' },
        farben: { type: 'string', description: 'Türfarben "unten,oben" bzw. eine RAL, "" = wie alle Türen' },
      }, required: ['nr'] } },
      info: { type: 'string', description: 'ein kurzer Satz: was geändert wurde' },
      offen: { type: 'array', items: { type: 'string' }, description: 'kurz: nicht umsetzbar oder geschätzt' },
    },
    required: ['ok', 'info', 'offen'],
  };
}

/* 3. Anweisung */
const ANWEISUNG = `Du übersetzt Kundenwünsche (Text, Skizze, Foto, PDF) in Änderungen an einem SCHÄFER Kleiderspind BA26.
Gib NUR Felder aus, die sich gegenüber dem AUSGANGSSTAND ändern. Alles Unerwähnte bleibt, wie es ist – nichts erfinden.

Spind-Code: breite = Abteilbreite mm, anzahl = Abteile nebeneinander, korpus/tuer/sockel = RAL, dach = Schrägdach.
Je Abteil (A1 = links): T1/T2 = eine Tür oder zwei Türen übereinander; B = Fachboden, S = Kleiderstange (Höhe der Mitte in mm über dem Innenboden, 0–${INNEN.hoehe}); B${INNEN.trenn}* = fester Trennboden bei T2 (entsteht automatisch, nie angeben); W = Trennwand mittig von-bis; F = Türfarben unten,oben.

Wissen (so ist es üblich):
- T1: Hutboden B${INNEN.hutboden}, Kleiderstange S${INNEN.stange} darunter. T2: Stangen S${INNEN.stangeUnten} und S${INNEN.stangeOben}.
- Stange ca. 70 mm unter dem Boden darüber. Lange Jacken brauchen 800 mm unter der Stange, kurze 700.
- Fächer für Helm, Handschuhe, Wäsche: 250–350 mm Abstand; Schuhfach unten etwa 350 mm.
- Schwarz-Weiß-Trennung (Straßen- und Arbeitskleidung) = Trennwand mittig, meist vom Boden bis unter den Hutboden (W0-1340).
- Schrägdach: verhindert Ablagen auf dem Spind. 400 mm Abteilbreite nur mit 2 oder 3 Abteilen.
- Farben (RAL): ${Object.entries(COLORS).map(([c, x]) => `${c} ${x.name}`).join(', ')}. Nächstliegende nehmen (blau → 5010, rot → 3020, gelb → 1023, grün → 6024, weiß → 9016, schwarz → 9005, anthrazit → 7016).
- Skizze ohne Maße: Höhen aus den Proportionen zur Korpushöhe (außen 1750 mm) schätzen. Maße in cm in mm umrechnen.
- einbau ersetzt die Einbauten des Abteils vollständig – gib alle gewünschten Böden und Stangen an. nr 0 = gilt für alle Abteile.
Nicht mit dem Bausatz machbar (Schubladen, Glastüren, Spiegel, andere Maße, mehr als 4 Abteile …): kurz in offen nennen; der Vertrieb prüft das.`;

/* 4. Änderungen anwenden */
/** "B1370 S1300" → Teile */
const einbauLesen = (/** @type {string} */ s) => String(s || '').toUpperCase().match(/[BS]\s*\d{2,4}/g)?.map(t => ({ art: t[0] === 'B' ? 'boden' : 'stange', h: Number(t.slice(1).trim()) })) || [];
const ral = (/** @type {unknown} */ v) => { const c = String(v ?? '').replace(/^RAL\s*/i, '').trim(); return RAL.includes(c) ? c : null; };
/** @param {any} d Antwort der KI @param {{ werte: Record<string, string>, innen: any }} aus Ausgangsstand @param {any} def */
export function aenderungenAnwenden(d, aus, def) {
  const offen = (Array.isArray(d?.offen) ? d.offen : []).map((/** @type {unknown} */ h) => String(h).trim().slice(0, 240)).filter(Boolean);
  /** @type {Record<string, string>} */
  const w = { ...aus.werte };
  for (const [feld, c] of [['breite', 'abteilbreite'], ['anzahl', 'anzahl-abteile'], ['unterbau', 'unterbau']]) if (d?.[feld] && werteVon(def, c).includes(String(d[feld]))) w[c] = String(d[feld]);
  const innen = structuredClone(aus.innen);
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
  // Regeln des Produkts (z. B. 400 mm nur 2–3 Abteile) gelten auch hier; muss die Anzahl weichen, die nächstgelegene erlaubte
  const pins = Object.keys(w).filter(k => w[k] !== aus.werte[k]);
  let ev = evaluate(def, w, { pinned: pins });
  const erlaubt = ev.state?.['anzahl-abteile']?.allowed, wunsch = Number(w['anzahl-abteile']);
  if (Array.isArray(erlaubt) && erlaubt.length && !erlaubt.map(String).includes(String(wunsch))) {
    const best = [...erlaubt].map(Number).sort((a, b) => Math.abs(a - wunsch) - Math.abs(b - wunsch) || b - a)[0];
    ev = evaluate(def, { ...w, 'anzahl-abteile': String(best) }, { pinned: [...pins, 'anzahl-abteile'] });
    offen.push(`${wunsch} Abteile gehen mit dieser Breite nicht – es sind ${best} geworden.`);
  }
  const werte = /** @type {Record<string, string>} */ (Object.fromEntries(MERKMALE.filter(c => ev.values[c] !== undefined).map(c => [c, String(ev.values[c])])));
  const anzahl = Number(werte['anzahl-abteile']) || innen.abteile.length;
  let ab = innenBereinigen(innen, anzahl).abteile;
  for (const x of Array.isArray(d?.abteile) ? d.abteile.slice(0, 10) : []) {
    const nr = Number(x?.nr), ziele = nr === 0 ? ab.map((_, i) => i) : nr >= 1 && nr <= anzahl ? [nr - 1] : [];
    if (!ziele.length) { offen.push(`Abteil ${x?.nr} gibt es bei ${anzahl} Abteilen nicht.`); continue; }
    for (const i of ziele) {
      const a = ab[i];
      if (x.tueren === 'eine' || x.tueren === 'zwei') a.tuer = x.tueren;
      if (typeof x.einbau === 'string') a.teile = einbauLesen(x.einbau);
      if (typeof x.wand === 'string') { const m = /(\d{1,4})\s*-\s*(\d{1,4})/.exec(x.wand); a.wand = m ? { von: Number(m[1]), bis: Number(m[2]) } : null; }
      if (typeof x.farben === 'string') a.farben = x.farben.split(/[,;/ ]+/).filter(Boolean).map(c => ral(c) || '');
    }
  }
  const fertig = innenBereinigen({ ...innen, abteile: ab }, anzahl);
  // Türen aller Abteile gleich → Merkmal „Fachhöhe“ passend
  const t = new Set(fertig.abteile.map(a => a.tuer));
  if (t.size === 1 && werteVon(def, 'fachhoehe').includes(t.has('zwei') ? 'halb' : 'durchgehend')) werte.fachhoehe = t.has('zwei') ? 'halb' : 'durchgehend';
  return { werte, innen: istStandard(fertig, werte.fachhoehe) ? null : fertig, offen: offen.slice(0, 6) };
}

/* 5. Auswerten */
const ARTEN = new Set(['image/jpeg', 'image/png', 'image/webp']);
const selbst = 'Bitte erneut versuchen oder den Spind selbst zusammenstellen.';
/**
 * @param {{ modus?: unknown, text?: unknown, bild?: unknown, werte?: unknown, innen?: unknown }} eingabe  modus 'neu' | 'aendern'; innen = Kurzform (shared/spind-innen.js)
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
  const innen = (!neu && innenAusKurz(String(eingabe?.innen || ''), anzahl)) || innenBereinigen(standardInnen(anzahl, werte.fachhoehe), anzahl);
  const aus = { werte, innen };

  const teile = [{ text: `${ANWEISUNG}\n\nAUSGANGSSTAND (${neu ? 'Grundmodell – der Kunde will einen neuen Spind' : 'aktueller Spind – nur ändern, was verlangt ist'}):\n${spindCode(werte, innen)}` }];
  if (m) teile.push(/** @type {any} */ ({ inlineData: { mimeType: m[1], data: m[2] } }));
  teile.push({ text: text ? `WUNSCH:\n${text}` : 'WUNSCH: siehe Datei.' });
  const d = await geminiJson(teile, spindSchema(def), { zweck: 'Spind-KI', selbst });
  if (!d || d.ok === false) throw new HttpError(422, 'Daraus ließ sich kein Spindwunsch ablesen.', { hinweis: 'Bitte genauer beschreiben, z. B. „3 Abteile, je zwei Fachböden oben und eine Kleiderstange“, oder eine deutlichere Zeichnung wählen.', code: 'ki_kein_spind' });
  const r = aenderungenAnwenden(d, aus, def);
  return { ...r, zusammenfassung: String(d.info || '').trim().slice(0, 300), hinweise: r.offen };
}
