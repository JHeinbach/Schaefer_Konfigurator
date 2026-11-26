/* =====================================================================
   SCHÄFER Konfigurator Live – Kleiderspind BA26 per KI aus Zeichnung, Foto oder Text
   ---------------------------------------------------------------------
   Die KI liest den Wunsch der Person und bildet ihn auf das Grundmodell ab: Merkmale nur mit Werten aus der
   veröffentlichten Produktdefinition, Innenleben nur mit Teilen des Bausatzes (Fachboden, Kleiderstange, eine oder
   zwei Türen je Abteil). Bereinigt wird danach ohne KI (shared/spind-innen.js); was nicht passt, steht in hinweise.
   Inhalt
     1. Antwortschema aus der Produktdefinition  2. Anweisung  3. spindAuswerten({ text, bild, werte }, def)
   Kein SQL, keine Speicherung: Bild und Text gehen nur an die Gemini API (server/lib/gemini.js) und werden danach verworfen.
   ===================================================================== */
import { HttpError } from './http.js';
import { geminiJson, kiEingerichtet } from './gemini.js';
import { INNEN, innenBereinigen } from '../../shared/spind-innen.js';

const OFFEN = 'offen';
const MERKMALE = ['abteilbreite', 'anzahl-abteile', 'unterbau', 'fachhoehe', 'gehaeusefarbe', 'tuerfarbe'];
const feld = (/** @type {string} */ c) => c.replace(/-/g, '_');

/* 1. Schema: je Merkmal die Werte des Produkts (plus „offen“, wenn der Wunsch dazu nichts sagt) */
/** @param {any} def */
export function spindSchema(def) {
  /** @type {Record<string, any>} */
  const merkmale = {};
  for (const c of MERKMALE) {
    const ch = (def?.characteristics || []).find((/** @type {any} */ x) => x.id === c); if (!ch) continue;
    merkmale[feld(c)] = { type: 'string', enum: [...ch.values.map((/** @type {any} */ v) => String(v.id)), OFFEN] };
  }
  const teil = { type: 'object', properties: { art: { type: 'string', enum: ['fachboden', 'kleiderstange'] }, hoehe_mm: { type: 'number' } }, required: ['art', 'hoehe_mm'] };
  const abteil = { type: 'object', properties: { tueren: { type: 'string', enum: ['eine', 'zwei'] }, teile: { type: 'array', items: teil } }, required: ['tueren', 'teile'] };
  return {
    type: 'object',
    properties: {
      erkannt: { type: 'boolean', description: 'true, wenn ein Spind, Schrank oder dessen Einteilung beschrieben oder gezeichnet ist' },
      ...merkmale,
      innenleben_angegeben: { type: 'boolean', description: 'true, wenn Böden, Stangen oder Türen je Abteil vorgegeben sind' },
      gleiche_abteile: { type: 'boolean', description: 'true: das erste Abteil gilt für alle' },
      abteile: { type: 'array', items: abteil, description: 'von links nach rechts' },
      zusammenfassung: { type: 'string', description: 'ein Satz auf Deutsch, was gebaut wurde' },
      hinweise: { type: 'array', items: { type: 'string' }, description: 'kurz auf Deutsch: was nicht ging oder geschätzt ist' },
    },
    required: ['erkannt', ...Object.keys(merkmale), 'innenleben_angegeben', 'gleiche_abteile', 'abteile', 'zusammenfassung', 'hinweise'],
  };
}

/* 2. Anweisung */
/** @param {any} def @param {Record<string, string>} werte */
function anweisung(def, werte) {
  const merkmale = MERKMALE.map(c => (def?.characteristics || []).find((/** @type {any} */ x) => x.id === c)).filter(Boolean)
    .map((/** @type {any} */ ch) => `- ${feld(ch.id)} (${ch.name}): ${ch.values.map((/** @type {any} */ v) => `${v.id} = ${v.name}`).join('; ')}. Jetzt gewählt: ${werte[ch.id] ?? '–'}`).join('\n');
  const regeln = (def?.rules || []).map((/** @type {any} */ r) => r.message && r.message.length > 14 ? `- ${r.message}` : '').filter(Boolean);
  return `Du stellst einen SCHÄFER Kleiderspind BA26 nach dem Wunsch einer Person zusammen. Der Wunsch kommt als Text, Skizze, Zeichnung, Foto oder PDF. Bilde ihn so genau wie möglich auf das Grundmodell ab – nur mit den Bauteilen unten. Die Person bearbeitet das Ergebnis danach selbst weiter.

Grundmodell: Stahlspind, Korpushöhe 1750 mm, Tiefe 500 mm, 2 bis 4 Abteile nebeneinander, je Abteil eine Tür oder zwei Türen übereinander.
Merkmale (Wert-ID = Bedeutung). Nimm genau eine Wert-ID; sagt der Wunsch nichts dazu, nimm „${OFFEN}“ (dann bleibt die jetzige Wahl):
${merkmale}
- Bei 400 mm Abteilbreite gibt es nur 2 oder 3 Abteile.${regeln.length ? '\n' + regeln.join('\n') : ''}
Farben: nimm die nächstliegende RAL-Farbe aus der Liste (z. B. „blau“ → Enzianblau, „anthrazit“ → 7016, „weiß“ → 9016). Mehr als 4 Abteile: 4 nehmen und in hinweise sagen, dass dafür zwei Spinde nebeneinander nötig sind. Breiten über 300 mm je Abteil → 400.

Innenleben je Abteil (nur wenn der Wunsch Böden, Stangen, Fächer oder Türen vorgibt, sonst innenleben_angegeben=false und abteile leer):
- Höhen in mm von der Oberkante des Innenbodens bis zur MITTE des Teils; lichte Innenhöhe ${INNEN.hoehe} mm. Erlaubt ${INNEN.min} bis ${INNEN.max} mm.
- art „fachboden“ = Boden (Hutboden, Ablage, Fach), „kleiderstange“ = Stange mit Garderobenhaken.
- Standard eine Tür: Hutboden ${INNEN.hutboden} mm, Kleiderstange ${INNEN.stange} mm. Standard zwei Türen: Trennboden ${INNEN.trenn} mm (entsteht automatisch, NICHT angeben), Stangen ${INNEN.stangeUnten} mm und ${INNEN.stangeOben} mm.
- Eine Kleiderstange sitzt etwa ${INNEN.stangeAbstand + INNEN.dicke / 2} mm unter der Mitte des Bodens darüber. Lange Jacken brauchen rund 1000 mm unter der Stange, kurze 760 mm; Helm- oder Schuhfächer etwa 250–350 mm.
- Stehen in einer Zeichnung keine Maße, schätze die Höhen aus den Proportionen zur ganzen Innenhöhe. Stehen Maße da, nimm sie (Angaben in cm in mm umrechnen).
- Sind alle Abteile gleich, gleiche_abteile=true und nur ein Abteil angeben. Sonst jedes Abteil von links nach rechts.
Nichts erfinden, was nicht verlangt ist. Was nicht mit dem Grundmodell geht (z. B. Schubladen, Glastüren, Spiegel, andere Höhen oder Tiefen), kurz in hinweise nennen – das prüft der Vertrieb als Sonderwunsch.
Ist kein Spind- oder Schrankwunsch zu erkennen: erkannt=false.`;
}

/* 3. Auswerten */
const ARTEN = new Set(['image/jpeg', 'image/png', 'image/webp']);
const selbst = 'Bitte erneut versuchen oder den Spind selbst zusammenstellen.';
/**
 * @param {{ text?: unknown, bild?: unknown, werte?: unknown }} eingabe  bild = Daten-URL (der Browser wandelt PDF vorher in ein Bild)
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
  /** @type {Record<string, string>} */
  const jetzt = {};
  const w = /** @type {Record<string, unknown>} */ (eingabe?.werte && typeof eingabe.werte === 'object' ? eingabe.werte : {});
  for (const c of MERKMALE) if (typeof w[c] === 'string') jetzt[c] = String(w[c]).slice(0, 20);

  const teile = [{ text: anweisung(def, jetzt) }];
  if (m) teile.push(/** @type {any} */ ({ inlineData: { mimeType: m[1], data: m[2] } }));
  teile.push({ text: text ? `Wunsch der Person:\n„${text}“` : 'Die Person hat nur die Datei geschickt – lies den Wunsch daraus.' });
  const a = await geminiJson(teile, spindSchema(def), { zweck: 'Spind-KI', selbst });
  if (!a || a.erkannt === false) throw new HttpError(422, 'Daraus ließ sich kein Spind ablesen.', { hinweis: 'Bitte genauer beschreiben, z. B. „3 Abteile, je zwei Fachböden oben und eine Kleiderstange“, oder eine deutlichere Zeichnung wählen.', code: 'ki_kein_spind' });

  // Merkmale: nur gültige Werte, „offen“ = jetzige Wahl behalten
  /** @type {Record<string, string>} */
  const werte = {};
  for (const c of MERKMALE) {
    const v = String(a[feld(c)] ?? OFFEN), ch = (def?.characteristics || []).find((/** @type {any} */ x) => x.id === c);
    if (v !== OFFEN && ch?.values.some((/** @type {any} */ x) => String(x.id) === v)) werte[c] = v;
  }
  const anzahl = Math.min(4, Math.max(2, Number(werte['anzahl-abteile'] || jetzt['anzahl-abteile']) || 3));
  const liste = Array.isArray(a.abteile) ? a.abteile.slice(0, 8) : [];
  let innen = null;
  if (a.innenleben_angegeben && liste.length) {
    const abteile = (a.gleiche_abteile ? [liste[0]] : liste).map((/** @type {any} */ x) => ({
      tuer: x?.tueren === 'zwei' ? 'zwei' : 'eine',
      teile: (Array.isArray(x?.teile) ? x.teile : []).map((/** @type {any} */ t) => ({ art: t?.art === 'kleiderstange' ? 'stange' : 'boden', h: Number(t?.hoehe_mm) })),
    }));
    // gleiche Abteile oder zu wenige angegeben: das letzte gilt für die übrigen
    innen = innenBereinigen({ abteile }, anzahl);
  }
  const hinweise = (Array.isArray(a.hinweise) ? a.hinweise : []).map((/** @type {unknown} */ h) => String(h).trim().slice(0, 240)).filter(Boolean).slice(0, 6);
  return { werte, innen, zusammenfassung: String(a.zusammenfassung || '').trim().slice(0, 300), hinweise };
}
